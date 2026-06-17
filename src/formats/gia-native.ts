import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Scene } from '../types/scene.js'
import { decodeGiaPayload, encodeGiaPayload } from './proto.js'
import { readWrappedFile, writeWrappedFile } from './wrapper.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const nativeShellPath = resolveUpwardFile(__dirname, 'src/formats/assets/native_minimal_shell.gia')

/**
 * Export GIA by cloning real sample entity records from a native shell.
 *
 * Input:
 *   Scene
 *
 * Output:
 *   *.gia
 *
 * Reference:
 *   UgcSdkServer-main
 *   genshin-ts-ai-ecs
 */
export async function exportNativeGia(scene: Scene, outputPath: string): Promise<void> {
  const container = scene.source?.format === 'gia' && scene.source.rawPayloadBase64
    ? {
        header: scene.source.wrapperHeader,
        payload: Uint8Array.from(Buffer.from(scene.source.rawPayloadBase64, 'base64'))
      }
    : readWrappedFile(nativeShellPath)
  const decoded = scene.source?.format === 'gia' && scene.source.formatData
    ? structuredClone(scene.source.formatData)
    : await decodeGiaPayload(container.payload)
  const shellEntities = Array.isArray(decoded.GEPMDHKAFNN) ? decoded.GEPMDHKAFNN : []
  const shellStatics = Array.isArray(decoded.MFMMCBMCBPG) ? decoded.MFMMCBMCBPG : []
  const seed = findSeedRecord(shellEntities) ?? findSeedRecord(shellStatics)
  if (!seed) {
    throw new Error('native gia shell missing cloneable entity seed')
  }

  let nextEntityId = 1078000000
  const entitiesById = new Map<number, Scene['entities'][number]>()
  const newEntities: Scene['entities'] = []

  for (const entity of scene.entities) {
    if (entity.entity_id !== undefined) {
      entitiesById.set(entity.entity_id, entity)
      continue
    }
    newEntities.push(entity)
  }

  patchGiaTree(decoded, entitiesById)

  const appendedEntities = [
    ...entitiesById.values(),
    ...newEntities
  ].map((entity) => {
    const entityId = entity.entity_id ?? nextEntityId++
    return patchGiaSeed(structuredClone(seed), entity, entityId)
  })

  if (Array.isArray(decoded.GEPMDHKAFNN)) {
    decoded.GEPMDHKAFNN = [...decoded.GEPMDHKAFNN, ...appendedEntities]
  } else {
    decoded.GEPMDHKAFNN = appendedEntities
  }
  decoded.GOOOPCDEJKB = scene.name ?? decoded.GOOOPCDEJKB
  if (!Array.isArray(decoded.MFMMCBMCBPG)) {
    decoded.MFMMCBMCBPG = shellStatics
  }

  const payload = await encodeGiaPayload(decoded)
  writeWrappedFile(outputPath, payload, container.header)
}

function findSeedRecord(records: unknown[]): Record<string, unknown> | undefined {
  for (const record of records) {
    if (!isRecord(record)) continue
    const data = resolveGiaEditableData(record)
    if (!data) continue
    return record
  }
  return undefined
}

function patchGiaSeed(
  seed: Record<string, unknown>,
  entity: Scene['entities'][number],
  entityId: number
): Record<string, unknown> {
  const guidRecord = isRecord(seed.guid) ? seed.guid : undefined
  if (guidRecord) {
    guidRecord.IHBCGEECGKD = entityId
  }
  seed.name = entity.name ?? `Entity_${entityId}`

  const editData = resolveGiaEditableData(seed)
  if (!editData) {
    throw new Error('gia seed missing edit data')
  }

  editData.guid = entityId
  editData.FNELAEKJJIH = entity.prefab_id

  const editObj = isRecord(seed.editObj) ? seed.editObj : undefined
  if (editObj) {
    editObj.DHDIDFHDDAH = entity.prefab_id
  }

  const prefab = isRecord(editData.JEFBEHBIGCL) ? editData.JEFBEHBIGCL : undefined
  if (prefab) {
    prefab.FNHPJCHECDJ = entity.prefab_id
    prefab.KPIFMMACGMH = true
  }

  for (const property of asArray(editData.FIKACKOJHGJ)) {
    if (!isRecord(property)) continue
    const basicInfoProperty = isRecord(property.basicInfoProperty) ? property.basicInfoProperty : undefined
    if (basicInfoProperty) {
      basicInfoProperty.IHMAGAMKIPP = seed.name
    }
  }

  for (const property of asArray(editData.OCGGCNIEKMJ)) {
    if (!isRecord(property)) continue
    const deploymentProperty = isRecord(property.deploymentProperty) ? property.deploymentProperty : undefined
    if (!deploymentProperty) continue
    deploymentProperty.pos = {
      x: entity.position.x,
      y: entity.position.y,
      z: entity.position.z
    }
    deploymentProperty.rot = {
      x: entity.rotation.x,
      y: entity.rotation.y,
      z: entity.rotation.z
    }
    deploymentProperty.GNOFNBODIOJ = {
      x: entity.scale.x,
      y: entity.scale.y,
      z: entity.scale.z
    }
    deploymentProperty.MOIGKBEHADF = 4294967295
  }

  return seed
}

/**
 * Patch every cloneable native GIA record in-place by entity_id.
 *
 * Input:
 *   Decoded native GIA root object plus pending Scene entity map
 *
 * Output:
 *   Root object mutated in place; matched entity ids removed from map
 *
 * Special fields:
 *   This preserves nested attachArchetype /挂件 trees that are not represented
 *   as flat top-level GEPMDHKAFNN records.
 */
function patchGiaTree(root: Record<string, unknown>, entitiesById: Map<number, Scene['entities'][number]>): void {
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

    const entityId = getGiaEntityId(value)
    if (entityId !== undefined) {
      const patch = entitiesById.get(entityId)
      if (patch) {
        patchGiaSeed(value, patch, entityId)
        entitiesById.delete(entityId)
      }
    }

    for (const child of Object.values(value)) {
      walk(child)
    }
  }

  walk(root)
}

function getGiaEntityId(record: Record<string, unknown>): number | undefined {
  if (typeof record.id === 'number') {
    return record.id
  }
  const guidRecord = isRecord(record.guid) ? record.guid : undefined
  if (guidRecord && typeof guidRecord.IHBCGEECGKD === 'number') {
    return guidRecord.IHBCGEECGKD
  }
  const editData = resolveGiaEditableData(record)
  if (editData && typeof editData.guid === 'number') {
    return editData.guid
  }
  return undefined
}

function resolveGiaEditableData(record: Record<string, unknown>): Record<string, unknown> | undefined {
  if (isRecord(record.editObj) && isRecord(record.editObj.data)) {
    return record.editObj.data
  }
  if (isRecord(record.attachArchetype) && isRecord(record.attachArchetype.data)) {
    return record.attachArchetype.data
  }
  return undefined
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function resolveUpwardFile(startDir: string, relativeFile: string): string {
  let current = startDir
  for (let i = 0; i < 6; i += 1) {
    const candidate = path.join(current, relativeFile)
    if (fs.existsSync(candidate)) {
      return candidate
    }
    current = path.dirname(current)
  }
  return path.resolve(startDir, '../../../', relativeFile)
}
