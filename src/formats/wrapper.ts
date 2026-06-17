import fs from 'node:fs'

import { concatBytes, writeUint32BE, readUint32BE } from '../utils/bytes.js'

/**
 * Shared GIA / GIL file wrapper.
 *
 * Input:
 *   wrapped *.gia / *.gil file
 *
 * Output:
 *   raw protobuf payload and wrapper metadata
 *
 * Reference:
 *   genshin-ts-ai-ecs/src/level/native_gil_assembler.ts
 */
export interface WrappedFile {
  bytes: Uint8Array
  payload: Uint8Array
  header: {
    schema: number
    headTag: number
    fileType: number
    tailTag: number
  }
}

export function readWrappedFile(filePath: string): WrappedFile {
  const bytes = new Uint8Array(fs.readFileSync(filePath))
  const header = {
    schema: readUint32BE(bytes, 4),
    headTag: readUint32BE(bytes, 8),
    fileType: readUint32BE(bytes, 12),
    tailTag: readUint32BE(bytes, bytes.length - 4)
  }

  if (header.headTag !== 0x0326 || header.tailTag !== 0x0679) {
    throw new Error(`Invalid wrapped file header tags: ${filePath}`)
  }

  return {
    bytes,
    payload: bytes.slice(20, -4),
    header
  }
}

export function writeWrappedFile(
  filePath: string,
  payload: Uint8Array,
  header: WrappedFile['header']
): Uint8Array {
  const wrapped = concatBytes([
    writeUint32BE(payload.length + 20),
    writeUint32BE(header.schema),
    writeUint32BE(header.headTag),
    writeUint32BE(header.fileType),
    writeUint32BE(payload.length),
    payload,
    writeUint32BE(header.tailTag)
  ])
  fs.writeFileSync(filePath, wrapped)
  return wrapped
}
