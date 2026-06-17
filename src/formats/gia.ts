import { decodeGiaPayload, encodeGiaPayload } from './proto.js'
import { readWrappedFile, writeWrappedFile } from './wrapper.js'
import type { ParseResult, Scene, SceneEntity, Vec3 } from '../types/scene.js'
import { exportNativeGia } from './gia-native.js'
import protobuf from 'protobufjs'

/**
 * Parse GIA wrapper into unified Scene.
 *
 * Input:
 *   *.gia
 *
 * Output:
 *   Scene
 *
 * Reference:
 *   UgcSdkServer-main
 *   UGC-File-Generate-Utils
 */
export async function parseGia(filePath: string): Promise<ParseResult> {
  const wrapped = readWrappedFile(filePath)
  const nativeDecoded = await decodeGiaPayload(wrapped.payload)
  let scene = sceneFromGia(nativeDecoded, wrapped)
  if (scene.entities.length === 0) {
    const decoded = await tryDecodeGIACollection(wrapped.payload)
    if (decoded) {
      scene = sceneFromGIACollection(decoded, wrapped)
    }
  }
  return {
    scene,
    diagnostics: [
      `Parsed GIA entities: ${scene.entities.length}`,
      'Scene source keeps raw payload snapshot for exact no-op re-export or later format-specific patching.'
    ]
  }
}

/**
 * Export Scene back into GIA.
 *
 * Input:
 *   Scene
 *
 * Output:
 *   *.gia
 */
export async function exportGia(scene: Scene, outputPath: string): Promise<void> {
  if (scene.source?.format === 'gia') {
    await exportNativeGia(scene, outputPath)
    return
  }

  throw new Error(
    'Standalone Scene -> GIA export is disabled. ' +
    'Current supported GIA write path is parsed GIA JSON -> GIA round-trip only.'
  )
}

function sceneFromGia(
  decoded: Record<string, unknown>,
  wrapped: ReturnType<typeof readWrappedFile>
): Scene {
  const topLevelEntities = asArray(decoded.GEPMDHKAFNN).filter(isRecord)
  const staticEntities = asArray(decoded.MFMMCBMCBPG).filter(isRecord)
  const discoveredEntities = discoverEntityRecords(decoded)
  const rawEntities = [...topLevelEntities, ...staticEntities, ...discoveredEntities]
  const entities = dedupeGiaEntities(
    rawEntities.map(extractGiaEntity).filter((entity): entity is SceneEntity => entity !== null)
  )

  return {
    name: asString(decoded.GOOOPCDEJKB),
    entities,
    unknown: {},
    source: {
      format: 'gia',
      rawPayloadBase64: Buffer.from(wrapped.payload).toString('base64'),
      wrapperHeader: wrapped.header,
      formatData: decoded
    }
  }
}

function sceneFromGIACollection(
  decoded: Record<string, unknown>,
  wrapped: ReturnType<typeof readWrappedFile>
): Scene {
  const assets = asArray(decoded.Assets)
  const entities: SceneEntity[] = []
  for (const asset of assets) {
    if (!isRecord(asset)) continue
    const entityRecord =
      isRecord(asset.entity_data) ? asset.entity_data : isRecord(asset.entityData) ? asset.entityData : undefined
    const entityData =
      isRecord(entityRecord?.data) ? entityRecord.data : undefined
    if (!entityData) continue
    const template = isRecord(entityData.template) ? entityData.template : undefined
    const transform = findGiaCollectionTransform(entityData)
    const prefabId =
      asNumber(template?.template_id) ??
      asNumber(template?.templateId) ??
      asNumber(entityData.template_id_ref) ??
      asNumber(entityData.templateIdRef)
    if (!prefabId) continue
    entities.push({
      entity_id: asNumber(entityData.entity_id) ?? asNumber(entityData.entityId),
      prefab_id: prefabId,
      name: asString(asset.name) ?? findGiaCollectionName(entityData),
      position: transform?.position ?? zeroVec3(),
      rotation: transform?.rotation ?? zeroVec3(),
      scale: transform?.scale ?? oneVec3(),
      raw: asset
    })
  }

  return {
    name: asString(decoded.name),
    entities,
    unknown: {},
    source: {
      format: 'gia',
      rawPayloadBase64: Buffer.from(wrapped.payload).toString('base64'),
      wrapperHeader: wrapped.header,
      formatData: decoded
    }
  }
}

function extractGiaEntity(rawEntity: unknown): SceneEntity | null {
  if (!isRecord(rawEntity)) {
    return null
  }

  const editData = resolveGiaEditableData(rawEntity)
  const prefab = isRecord(rawEntity.prefab)
    ? rawEntity.prefab
    : isRecord(rawEntity.IPOAIDNIEGL)
      ? rawEntity.IPOAIDNIEGL
      : isRecord(editData?.JEFBEHBIGCL)
        ? editData.JEFBEHBIGCL
        : undefined
  const prefabId =
    asNumber(rawEntity.template_id) ??
    asNumber(rawEntity.templateId) ??
    asNumber(prefab?.template_id) ??
    asNumber(prefab?.templateId) ??
    asNumber((rawEntity.attachArchetype as Record<string, unknown> | undefined)?.DHDIDFHDDAH) ??
    asNumber((editData as Record<string, unknown> | undefined)?.DHDIDFHDDAH) ??
    asNumber((rawEntity.editObj as Record<string, unknown> | undefined)?.DHDIDFHDDAH) ??
    asNumber((rawEntity.MHEFALFDNMP as Record<string, unknown> | undefined)?.FNHPJCHECDJ) ??
    asNumber(prefab?.FNHPJCHECDJ) ??
    asNumber(editData?.FNELAEKJJIH)

  if (!prefabId) {
    return null
  }

  const transform = findGiaTransform(rawEntity)

  return {
    entity_id: asNumber(rawEntity.id) ?? asNumber(editData?.guid) ?? asNumber((rawEntity.guid as Record<string, unknown> | undefined)?.IHBCGEECGKD),
    prefab_id: prefabId,
    name: asString(rawEntity.name) ?? findGiaName(editData),
    position: transform?.position ?? zeroVec3(),
    rotation: transform?.rotation ?? zeroVec3(),
    scale: transform?.scale ?? oneVec3(),
    raw: rawEntity
  }
}

function findGiaTransform(rawEntity: Record<string, unknown>):
  | { position: Vec3; rotation: Vec3; scale: Vec3 }
  | undefined {
  const editData = resolveGiaEditableData(rawEntity)
  const direct = rawEntity.transform
  if (isRecord(direct)) {
    return {
      position: parseVec3(direct.position) ?? zeroVec3(),
      rotation: parseVec3(direct.rotation) ?? zeroVec3(),
      scale: parseVec3(direct.scale) ?? oneVec3()
    }
  }

  const components = [
    ...asArray(rawEntity.components),
    ...asArray(rawEntity.OFHMMCDBKEJ),
    ...asArray(editData?.OCGGCNIEKMJ)
  ]
  for (const component of components) {
    if (!isRecord(component)) {
      continue
    }
    const transform = isRecord(component.transform) ? component.transform : isRecord(component.AKHNFHHLNOB) ? component.AKHNFHHLNOB : undefined
    if (!transform) {
      const deployment = isRecord(component.deploymentProperty) ? component.deploymentProperty : undefined
      if (deployment) {
        return {
          position: parseVec3(deployment.pos) ?? zeroVec3(),
          rotation: parseVec3(deployment.rot) ?? zeroVec3(),
          scale: parseVec3(deployment.GNOFNBODIOJ) ?? oneVec3()
        }
      }
      continue
    }
    return {
      position: parseVec3(transform.position) ?? zeroVec3(),
      rotation: parseVec3(transform.rotation) ?? zeroVec3(),
      scale: parseVec3(transform.scale) ?? oneVec3()
    }
  }
  return undefined
}

function findGiaName(editData: Record<string, unknown> | undefined): string | undefined {
  for (const property of asArray(editData?.FIKACKOJHGJ)) {
    if (!isRecord(property)) {
      continue
    }
    const basicInfoProperty = isRecord(property.basicInfoProperty) ? property.basicInfoProperty : undefined
    const name = asString(basicInfoProperty?.IHMAGAMKIPP)
    if (name) {
      return name
    }
  }
  return undefined
}

function findGiaCollectionTransform(entityData: Record<string, unknown>):
  | { position: Vec3; rotation: Vec3; scale: Vec3 }
  | undefined {
  const components = asArray(entityData.components)
  for (const component of components) {
    if (!isRecord(component)) continue
    const transform = isRecord(component.transform)
      ? component.transform
      : isRecord(component.transformComponent)
        ? component.transformComponent
        : undefined
    if (!transform) continue
    return {
      position: parseVec3(transform.position) ?? zeroVec3(),
      rotation: parseVec3(transform.rotation) ?? zeroVec3(),
      scale: parseVec3(transform.scale) ?? oneVec3()
    }
  }
  return undefined
}

function findGiaCollectionName(entityData: Record<string, unknown>): string | undefined {
  for (const property of asArray(entityData.properties)) {
    if (!isRecord(property)) continue
    const nameRecord = isRecord(property.name) ? property.name : undefined
    const name = nameRecord ? asString(nameRecord.name) : undefined
    if (name) return name
  }
  return undefined
}

async function tryDecodeGIACollection(payload: Uint8Array): Promise<Record<string, unknown> | null> {
  try {
    const root = protobuf.parse(`
      syntax = "proto3";
      package game.gia;
      message GIACollection { repeated Asset Assets = 1; }
      message Asset { AssetMeta meta = 1; string name = 3; int32 type = 5; Entity entity_data = 12; }
      message AssetMeta { int32 field_2 = 2; int32 meta_type = 3; int32 asset_id = 4; }
      message Entity { EntityData data = 1; int32 field_2 = 2; int32 template_id = 4; }
      message EntityData { int32 entity_id = 1; TemplateReference template = 2; repeated Property properties = 5; repeated Component components = 6; int32 template_id_ref = 8; }
      message TemplateReference { int32 template_id = 1; int32 field_2 = 2; }
      message Property { int32 property_type = 1; NameProperty name = 11; }
      message NameProperty { string name = 1; int32 static_block = 2; }
      message Component { int32 component_type = 1; TransformComponent transform = 11; }
      message TransformComponent { Position position = 1; Rotation rotation = 2; Scale scale = 3; uint32 field_501 = 501; }
      message Position { float x = 1; float y = 2; float z = 3; }
      message Rotation { float x = 1; float y = 2; float z = 3; }
      message Scale { float x = 1; float y = 2; float z = 3; }
    `).root
    const type = root.lookupType('game.gia.GIACollection')
    return type.toObject(type.decode(payload), {
      longs: Number,
      enums: Number,
      bytes: String,
      defaults: false
    }) as Record<string, unknown>
  } catch {
    return null
  }
}

function discoverEntityRecords(root: Record<string, unknown>): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  const visited = new Set<object>()

  function walk(value: unknown): void {
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item)
      }
      return
    }
    if (!isRecord(value) || visited.has(value)) {
      return
    }
    visited.add(value)

    const editData = resolveGiaEditableData(value)
    if (editData && (isRecord(editData.JEFBEHBIGCL) || Array.isArray(editData.OCGGCNIEKMJ))) {
      out.push(value)
    }

    for (const child of Object.values(value)) {
      walk(child)
    }
  }

  walk(root)
  return out
}

/**
 * Resolve editable entity payload from either top-level editObj or attached archetype.
 *
 * Input:
 *   Native GIA entity record
 *
 * Output:
 *   Editable data object when present
 *
 * Special fields:
 *   attachArchetype.data is used by挂件/子模型 style records in native GIA.
 */
function resolveGiaEditableData(record: Record<string, unknown>): Record<string, unknown> | undefined {
  if (isRecord(record.editObj) && isRecord(record.editObj.data)) {
    return record.editObj.data
  }
  if (isRecord(record.attachArchetype) && isRecord(record.attachArchetype.data)) {
    return record.attachArchetype.data
  }
  return undefined
}

/**
 * Deduplicate parsed GIA entities by entity_id.
 *
 * Input:
 *   Parsed SceneEntity[]
 *
 * Output:
 *   SceneEntity[] with first-seen entity_id preserved
 */
function dedupeGiaEntities(entities: SceneEntity[]): SceneEntity[] {
  const seen = new Set<number>()
  const out: SceneEntity[] = []

  for (const entity of entities) {
    if (entity.entity_id === undefined) {
      out.push(entity)
      continue
    }
    if (seen.has(entity.entity_id)) {
      continue
    }
    seen.add(entity.entity_id)
    out.push(entity)
  }

  return out
}

function parseVec3(value: unknown): Vec3 | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  return {
    x: asNumber(value.x) ?? 0,
    y: asNumber(value.y) ?? 0,
    z: asNumber(value.z) ?? 0
  }
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' ? value : undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function zeroVec3(): Vec3 {
  return { x: 0, y: 0, z: 0 }
}

function oneVec3(): Vec3 {
  return { x: 1, y: 1, z: 1 }
}
