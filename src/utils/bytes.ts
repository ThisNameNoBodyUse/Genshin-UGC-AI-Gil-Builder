/**
 * Binary helpers for GIA / GIL wrapper parsing and protobuf wire inspection.
 *
 * Input:
 *   Uint8Array
 *
 * Output:
 *   Primitive decoded values
 *
 * Reference:
 *   genshin-ts-ai-ecs/src/level/gil_binary.ts
 */
export function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    (buf[offset] << 24) |
    (buf[offset + 1] << 16) |
    (buf[offset + 2] << 8) |
    buf[offset + 3]
  ) >>> 0
}

export function writeUint32BE(value: number): Uint8Array {
  return Uint8Array.from([
    (value >>> 24) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 8) & 0xff,
    value & 0xff
  ])
}

export function readVarint(
  buf: Uint8Array,
  offset: number
): { value: number; next: number } | null {
  let result = 0
  let shift = 0
  let pos = offset
  while (pos < buf.length) {
    const b = buf[pos++]
    result |= (b & 0x7f) << shift
    if ((b & 0x80) === 0) {
      return { value: result >>> 0, next: pos }
    }
    shift += 7
  }
  return null
}

export function encodeVarint(value: number): Uint8Array {
  const out: number[] = []
  let current = value >>> 0
  while (current >= 0x80) {
    out.push((current & 0x7f) | 0x80)
    current >>>= 7
  }
  out.push(current)
  return Uint8Array.from(out)
}

export function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

export function encodeLengthDelimitedField(field: number, payload: Uint8Array): Uint8Array {
  return concatBytes([encodeVarint((field << 3) | 2), encodeVarint(payload.length), payload])
}

export function encodeVarintField(field: number, value: number): Uint8Array {
  return concatBytes([encodeVarint(field << 3), encodeVarint(value)])
}

export function decodeUtf8(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('utf8')
}

export function encodeUtf8(text: string): Uint8Array {
  return Buffer.from(text, 'utf8')
}
