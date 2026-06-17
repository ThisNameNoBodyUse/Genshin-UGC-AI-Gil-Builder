import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { readWrappedFile, writeWrappedFile } from '../wrapper.js'
import { buildNativeGilEntityBody } from './body-builder.js'
import { encodeLengthDelimitedField } from '../../utils/bytes.js'
import type { Scene } from '../../types/scene.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const nativeShellPath = resolveUpwardFile(__dirname, 'src/formats/assets/native_minimal_shell.gil')

type MessageFieldRange = {
  field: number
  wire: number
  keyStart: number
  dataStart: number
  dataEnd: number
  next: number
}

/**
 * Export GIL by rebuilding native entity field blocks inside an existing payload.
 *
 * Input:
 *   Scene without original GIL source snapshot
 *
 * Output:
 *   *.gil
 *
 * Reference:
 *   genshin-ts-ai-ecs native shell assembler path
 */
export function exportStandaloneGil(scene: Scene, outputPath: string): void {
  const container = readWrappedFile(nativeShellPath)
  const payload = composeNativeGilPayload(container.payload, scene)
  writeWrappedFile(outputPath, payload, container.header)
}

/**
 * Export GIL by rebuilding native entity field blocks inside an existing payload.
 *
 * Input:
 *   Scene with original GIL source snapshot
 *
 * Output:
 *   *.gil
 *
 * Reference:
 *   genshin-ts-ai-ecs native shell assembler path
 */
export async function exportNativeGil(scene: Scene, outputPath: string): Promise<void> {
  const container = scene.source?.format === 'gil' && scene.source.rawPayloadBase64
    ? {
        header: scene.source.wrapperHeader,
        payload: Uint8Array.from(Buffer.from(scene.source.rawPayloadBase64, 'base64'))
      }
    : readWrappedFile(nativeShellPath)
  const payload = composeNativeGilPayload(container.payload, scene)
  writeWrappedFile(outputPath, payload, container.header)
}

function composeNativeGilPayload(basePayload: Uint8Array, scene: Scene): Uint8Array {
  const topFields = scanMessageFields(basePayload)
  const field5 = topFields.find((field) => field.field === 5 && field.wire === 2)
  const field6 = topFields.find((field) => field.field === 6 && field.wire === 2)
  if (!field5 || !field6) {
    throw new Error('base gil missing field 5 or field 6')
  }

  const entityIds = assignEntityIds(scene)
  const field5Payload = concat(
    scene.entities.map((entity, index) =>
      encodeLengthDelimitedField(1, buildNativeGilEntityBody(entity, entityIds[index]))
    )
  )
  const rebuiltField5 = encodeLengthDelimitedField(5, field5Payload)
  const rebuiltField6 = rebuildRegistryField6(
    basePayload.slice(field6.dataStart, field6.dataEnd),
    entityIds
  )

  return concat([
    basePayload.slice(0, field5.keyStart),
    rebuiltField5,
    basePayload.slice(field5.next, field6.keyStart),
    rebuiltField6,
    basePayload.slice(field6.next)
  ])
}

function rebuildRegistryField6(field6Payload: Uint8Array, entityIds: number[]): Uint8Array {
  const fields = scanMessageFields(field6Payload)
  const parts: Uint8Array[] = []

  for (const field of fields) {
    if (field.field === 1 && field.wire === 2) {
      const itemBytes = field6Payload.slice(field.dataStart, field.dataEnd)
      if (getRegistryId(itemBytes) === 3) {
        parts.push(encodeLengthDelimitedField(1, rebuildRegistry3Item(itemBytes, entityIds)))
        continue
      }
    }
    parts.push(field6Payload.slice(field.keyStart, field.next))
  }

  return encodeLengthDelimitedField(6, concat(parts))
}

function rebuildRegistry3Item(itemBytes: Uint8Array, entityIds: number[]): Uint8Array {
  const fields = scanMessageFields(itemBytes)
  const parts: Uint8Array[] = []
  let entityListReplaced = false

  for (const field of fields) {
    if (field.field === 3 && field.wire === 2) {
      const listPayload = concat(entityIds.map((entityId) => encodeLengthDelimitedField(5, concat([
        Uint8Array.from([0x08, 0xc8, 0x01]),
        Uint8Array.from([0x10]),
        encodeVarintCompat(entityId)
      ]))))
      parts.push(encodeLengthDelimitedField(3, listPayload))
      entityListReplaced = true
      continue
    }
    parts.push(itemBytes.slice(field.keyStart, field.next))
  }

  if (!entityListReplaced) {
    throw new Error('registryId=3 item missing field 3 entity list')
  }

  return concat(parts)
}

function scanMessageFields(bytes: Uint8Array, start = 0, end = bytes.length): MessageFieldRange[] {
  const out: MessageFieldRange[] = []
  let offset = start
  while (offset < end) {
    const keyStart = offset
    let key = 0
    let shift = 0
    while (offset < end) {
      const current = bytes[offset]
      key |= (current & 0x7f) << shift
      offset += 1
      if ((current & 0x80) === 0) break
      shift += 7
    }

    const field = key >> 3
    const wire = key & 7

    if (wire === 0) {
      const dataStart = offset
      while (offset < end) {
        const current = bytes[offset]
        offset += 1
        if ((current & 0x80) === 0) break
      }
      out.push({ field, wire, keyStart, dataStart, dataEnd: offset, next: offset })
      continue
    }

    if (wire === 1) {
      const dataStart = offset
      offset += 8
      out.push({ field, wire, keyStart, dataStart, dataEnd: offset, next: offset })
      continue
    }

    if (wire === 5) {
      const dataStart = offset
      offset += 4
      out.push({ field, wire, keyStart, dataStart, dataEnd: offset, next: offset })
      continue
    }

    if (wire !== 2) {
      throw new Error(`unsupported wire type while scanning message: ${wire}`)
    }

    let len = 0
    let lenShift = 0
    while (offset < end) {
      const current = bytes[offset]
      len |= (current & 0x7f) << lenShift
      offset += 1
      if ((current & 0x80) === 0) break
      lenShift += 7
    }
    const dataStart = offset
    const dataEnd = offset + len
    out.push({ field, wire, keyStart, dataStart, dataEnd, next: dataEnd })
    offset = dataEnd
  }
  return out
}

function getRegistryId(itemBytes: Uint8Array): number | undefined {
  const fields = scanMessageFields(itemBytes)
  const registryIdField = fields.find((field) => field.field === 1 && field.wire === 0)
  if (!registryIdField) return undefined
  return decodeVarintRange(itemBytes, registryIdField.dataStart, registryIdField.dataEnd)
}

function assignEntityIds(scene: Scene): number[] {
  let nextEntityId = 1077936130
  return scene.entities.map((entity) => {
    if (entity.entity_id !== undefined) {
      return entity.entity_id
    }
    return nextEntityId++
  })
}

function decodeVarintRange(bytes: Uint8Array, start: number, end: number): number {
  let value = 0
  let shift = 0
  for (let i = start; i < end; i += 1) {
    const current = bytes[i]
    value |= (current & 0x7f) << shift
    if ((current & 0x80) === 0) break
    shift += 7
  }
  return value >>> 0
}

function encodeVarintCompat(value: number): Uint8Array {
  const out: number[] = []
  let current = value >>> 0
  while (current >= 0x80) {
    out.push((current & 0x7f) | 0x80)
    current >>>= 7
  }
  out.push(current)
  return Uint8Array.from(out)
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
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
