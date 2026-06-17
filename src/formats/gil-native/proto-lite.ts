import { readVarint } from '../../utils/bytes.js'

/**
 * Lightweight protobuf wire tree utilities used by native GIL assembly.
 *
 * Reference:
 *   genshin-ts-ai-ecs/src/level/proto_lite.ts
 */
export type ProtoLiteNode =
  | { field: number; wire: 0; value: number }
  | { field: number; wire: 1; bytes: Uint8Array }
  | { field: number; wire: 2; children: ProtoLiteNode[]; raw?: Uint8Array }
  | { field: number; wire: 5; bytes: Uint8Array }

function encodeVarint(value: number): Uint8Array {
  const out: number[] = []
  let x = value >>> 0
  while (x >= 0x80) {
    out.push((x & 0x7f) | 0x80)
    x >>>= 7
  }
  out.push(x)
  return Uint8Array.from(out)
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

function tryParseChildren(bytes: Uint8Array): ProtoLiteNode[] | null {
  try {
    return parseProtoLite(bytes)
  } catch {
    return null
  }
}

export function parseProtoLite(bytes: Uint8Array): ProtoLiteNode[] {
  const out: ProtoLiteNode[] = []
  let off = 0
  while (off < bytes.length) {
    const key = readVarint(bytes, off)
    if (!key) throw new Error('invalid protobuf key')
    off = key.next
    const field = key.value >> 3
    const wire = key.value & 7

    if (wire === 0) {
      const value = readVarint(bytes, off)
      if (!value) throw new Error('invalid protobuf varint value')
      out.push({ field, wire, value: value.value })
      off = value.next
      continue
    }

    if (wire === 1) {
      if (off + 8 > bytes.length) throw new Error('invalid protobuf fixed64')
      out.push({ field, wire, bytes: bytes.slice(off, off + 8) })
      off += 8
      continue
    }

    if (wire === 2) {
      const len = readVarint(bytes, off)
      if (!len) throw new Error('invalid protobuf length')
      const dataStart = len.next
      const dataEnd = dataStart + len.value
      if (dataEnd > bytes.length) throw new Error('invalid protobuf bytes length')
      const raw = bytes.slice(dataStart, dataEnd)
      const children = tryParseChildren(raw)
      out.push({ field, wire, children: children ?? [], raw })
      off = dataEnd
      continue
    }

    if (wire === 5) {
      if (off + 4 > bytes.length) throw new Error('invalid protobuf fixed32')
      out.push({ field, wire, bytes: bytes.slice(off, off + 4) })
      off += 4
      continue
    }

    throw new Error(`unsupported protobuf wire type ${wire}`)
  }
  return out
}

export function encodeProtoLite(nodes: ProtoLiteNode[]): Uint8Array {
  const parts: Uint8Array[] = []
  for (const node of nodes) {
    const key = encodeVarint((node.field << 3) | node.wire)
    if (node.wire === 0) {
      parts.push(key, encodeVarint(node.value))
      continue
    }
    if (node.wire === 1) {
      parts.push(key, node.bytes)
      continue
    }
    if (node.wire === 2) {
      const payload =
        node.children.length > 0 ? encodeProtoLite(node.children) : (node.raw ?? new Uint8Array())
      parts.push(key, encodeVarint(payload.length), payload)
      continue
    }
    parts.push(key, node.bytes)
  }
  return concatBytes(parts)
}

export function encodeUtf8(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, 'utf8'))
}

export function encodeFloat32LE(value: number): Uint8Array {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setFloat32(0, value, true)
  return bytes
}
