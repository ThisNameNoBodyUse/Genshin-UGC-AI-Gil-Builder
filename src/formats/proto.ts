import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import protobuf from 'protobufjs'

/**
 * Local proto loader.
 * The project copies proto files into ./proto so runtime does not depend on sibling repositories.
 */
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const giaProtoPath = resolveUpwardFile(__dirname, 'proto/UgcGiaArchiveInfoBin.proto')
const gilProtoPath = resolveUpwardFile(__dirname, 'proto/UgcGilArchiveInfoBin.proto')

let giaRootPromise: Promise<protobuf.Root> | undefined
let gilRootPromise: Promise<protobuf.Root> | undefined

export async function loadGiaRoot(): Promise<protobuf.Root> {
  giaRootPromise ??= protobuf.load(giaProtoPath)
  return giaRootPromise
}

export async function loadGilRoot(): Promise<protobuf.Root> {
  gilRootPromise ??= protobuf.load(gilProtoPath)
  return gilRootPromise
}

export async function decodeGiaPayload(payload: Uint8Array): Promise<Record<string, unknown>> {
  const root = await loadGiaRoot()
  const type = root.lookupType('gia.UgcGiaArchiveInfoBin')
  return type.toObject(type.decode(payload), {
    longs: Number,
    enums: Number,
    bytes: String,
    defaults: false
  }) as Record<string, unknown>
}

export async function decodeGilPayload(payload: Uint8Array): Promise<Record<string, unknown>> {
  const root = await loadGilRoot()
  const type = root.lookupType('gil.UgcGilArchiveInfoBin')
  return type.toObject(type.decode(payload), {
    longs: Number,
    enums: Number,
    bytes: String,
    defaults: false
  }) as Record<string, unknown>
}

export async function encodeGiaPayload(message: Record<string, unknown>): Promise<Uint8Array> {
  const root = await loadGiaRoot()
  const type = root.lookupType('gia.UgcGiaArchiveInfoBin')
  return type.encode(type.fromObject(message)).finish()
}

export async function encodeGilPayload(message: Record<string, unknown>): Promise<Uint8Array> {
  const root = await loadGilRoot()
  const type = root.lookupType('gil.UgcGilArchiveInfoBin')
  return type.encode(type.fromObject(message)).finish()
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
  return path.resolve(startDir, '../../', relativeFile)
}
