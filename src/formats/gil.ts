import { decodeGilPayload } from './proto.js'
import { readWrappedFile } from './wrapper.js'
import { exportNativeGil, exportStandaloneGil } from './gil-native/standalone.js'
import type { ParseResult, Scene, SceneEntity, Vec3 } from '../types/scene.js'

/**
 * Parse GIL wrapper into unified Scene.
 *
 * Input:
 *   *.gil
 *
 * Output:
 *   Scene
 *
 * Reference:
 *   UgcSdkServer-main
 *   genshin-ts-ai-ecs
 */
export async function parseGil(filePath: string): Promise<ParseResult> {
  const wrapped = readWrappedFile(filePath)
  const decoded = await decodeGilPayload(wrapped.payload)
  const scene = sceneFromGil(decoded, wrapped)
  return {
    scene,
    diagnostics: [
      `Parsed GIL entities: ${scene.entities.length}`,
      'Unknown top-level fields are preserved in source.formatData for format-aware export.'
    ]
  }
}

/**
 * Export Scene back into GIL.
 *
 * Input:
 *   Scene
 *
 * Output:
 *   *.gil
 *
 * Special fields:
 *   scene.source.formatData stores decoded top-level message used for patching.
 */
export async function exportGil(scene: Scene, outputPath: string): Promise<void> {
  if (scene.source?.format !== 'gil') {
    exportStandaloneGil(scene, outputPath)
    return
  }

  await exportNativeGil(scene, outputPath)
}

function sceneFromGil(
  decoded: Record<string, unknown>,
  wrapped: ReturnType<typeof readWrappedFile>
): Scene {
  const topLevelEntities = asArray(decoded.GPAJMGCEBPE).filter(isRecord)
  const rawEntities = topLevelEntities.length > 0 ? topLevelEntities : discoverEntityRecords(decoded)
  const entities = dedupeGilEntities(
    rawEntities.map(extractGilEntity).filter((entity): entity is SceneEntity => entity !== null)
  )

  return {
    name: asString(decoded.name),
    guid: asNumber(decoded.guid),
    entities,
    unknown: {},
    source: {
      format: 'gil',
      rawPayloadBase64: Buffer.from(wrapped.payload).toString('base64'),
      wrapperHeader: wrapped.header,
      formatData: decoded
    }
  }
}

function extractGilEntity(rawEntity: unknown): SceneEntity | null {
  if (!isRecord(rawEntity)) {
    return null
  }

  const editData = resolveGilEntityData(rawEntity)
  const transformComp = findGilTransformComponent(rawEntity)
  const entityId =
    asNumber(rawEntity.id) ??
    asNumber(editData?.guid) ??
    asNumber((rawEntity.guid as Record<string, unknown> | undefined)?.IHBCGEECGKD)
  const prefabId =
    asNumber(rawEntity.FNHPJCHECDJ) ??
    asNumber((rawEntity.MHEFALFDNMP as Record<string, unknown> | undefined)?.FNHPJCHECDJ) ??
    asNumber((editData?.JEFBEHBIGCL as Record<string, unknown> | undefined)?.FNHPJCHECDJ) ??
    asNumber(editData?.FNELAEKJJIH)

  if (!prefabId || entityId === undefined || entityId < 1077936128) {
    return null
  }

  return {
    entity_id: entityId,
    prefab_id: prefabId,
    name: findGilName(rawEntity, editData),
    position: transformComp?.position ?? zeroVec3(),
    rotation: transformComp?.rotation ?? zeroVec3(),
    scale: transformComp?.scale ?? oneVec3(),
    raw: rawEntity
  }
}

function findGilTransformComponent(rawEntity: Record<string, unknown>):
  | { position: Vec3; rotation: Vec3; scale: Vec3 }
  | undefined {
  const editData = resolveGilEntityData(rawEntity)
  const components = [
    ...asArray(rawEntity.OFHMMCDBKEJ),
    ...asArray(rawEntity.MCGHLCGKPLO),
    ...asArray(rawEntity.KLLPJKFHPLP),
    ...asArray(editData?.OCGGCNIEKMJ)
  ]

  for (const component of components) {
    if (!isRecord(component)) {
      continue
    }
    const transform = isRecord(component.transformComp)
      ? component.transformComp
      : isRecord(component.AKHNFHHLNOB)
        ? component.AKHNFHHLNOB
        : undefined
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
      position: parseVec3(transform.position ?? transform.EKNJNGPIEDC) ?? zeroVec3(),
      rotation: parseVec3(transform.rotation ?? transform.BOENMCPNDOM) ?? zeroVec3(),
      scale: parseVec3(transform.scale ?? transform.HFACBBAPDBF) ?? oneVec3()
    }
  }
  return undefined
}

function findGilName(
  rawEntity: Record<string, unknown>,
  editData: Record<string, unknown> | undefined
): string | undefined {
  if (asString(rawEntity.name) ?? asString(rawEntity.MBNAHJBPEDI)) {
    return asString(rawEntity.name) ?? asString(rawEntity.MBNAHJBPEDI)
  }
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

function parseVec3(value: unknown): Vec3 | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  return {
    x: asNumber(value.x) ?? asNumber(value.OFIIFJPAPJE) ?? 0,
    y: asNumber(value.y) ?? asNumber(value.id) ?? 0,
    z: asNumber(value.z) ?? asNumber(value.HKJPDKLCDMC) ?? 0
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

/**
 * Deduplicate parsed GIL entities by entity_id.
 *
 * Input:
 *   Parsed SceneEntity[]
 *
 * Output:
 *   SceneEntity[] with first-seen entity_id preserved
 *
 * Special fields:
 *   Some native GIL payloads expose the same logical entity through multiple
 *   object paths after round-trip export, so parseGil() must collapse them.
 */
function dedupeGilEntities(entities: SceneEntity[]): SceneEntity[] {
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

    if (resolveGilEntityData(value)) {
      out.push(value)
    }

    for (const child of Object.values(value)) {
      walk(child)
    }
  }

  walk(root)
  return out
}

function resolveGilEntityData(value: Record<string, unknown>): Record<string, unknown> | undefined {
  if (isRecord(value.editObj) && isRecord(value.editObj.data)) {
    const editData = value.editObj.data
    if (isRecord(editData.JEFBEHBIGCL) || Array.isArray(editData.OCGGCNIEKMJ)) {
      return editData
    }
  }

  if (isRecord(value.JEFBEHBIGCL) || Array.isArray(value.OCGGCNIEKMJ)) {
    return value
  }

  return undefined
}
