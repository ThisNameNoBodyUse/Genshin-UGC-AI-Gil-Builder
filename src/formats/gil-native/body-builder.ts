import { encodeFloat32LE, encodeProtoLite, encodeUtf8, type ProtoLiteNode } from './proto-lite.js'
import type { SceneEntity } from '../../types/scene.js'

/**
 * Build native static entity body for standalone/importable GIL.
 *
 * Reference:
 *   genshin-ts-ai-ecs/src/level/static_entity_body_builder.ts
 */
function buildVec3Node(
  field: number,
  value: { x: number; y: number; z: number },
  options?: { sparseZero?: boolean; keepEmptyMessage?: boolean }
): ProtoLiteNode {
  const children: ProtoLiteNode[] = []
  const values: Array<[number, number]> = [
    [1, value.x],
    [2, value.y],
    [3, value.z]
  ]

  for (const [axisField, axisValue] of values) {
    if (options?.sparseZero && axisValue === 0) {
      continue
    }
    children.push({
      field: axisField,
      wire: 5,
      bytes: encodeFloat32LE(axisValue)
    })
  }

  return {
    field,
    wire: 2,
    children,
    raw: children.length === 0 && options?.keepEmptyMessage ? new Uint8Array() : undefined
  }
}

function buildNameBlock(name: string | undefined): ProtoLiteNode[] {
  if (!name) {
    return []
  }

  return [
    {
      field: 5,
      wire: 2,
      children: [
        { field: 1, wire: 0, value: 1 },
        {
          field: 11,
          wire: 2,
          children: [],
          raw: encodeProtoLite([
            {
              field: 1,
              wire: 2,
              children: [],
              raw: encodeUtf8(name)
            }
          ])
        }
      ]
    }
  ]
}

export function buildNativeGilEntityBody(entity: SceneEntity, entityId: number): Uint8Array {
  const payloadChildren: ProtoLiteNode[] = [
    buildVec3Node(1, entity.position, { sparseZero: true }),
    buildVec3Node(2, entity.rotation, { sparseZero: true, keepEmptyMessage: true }),
    buildVec3Node(3, entity.scale),
    { field: 501, wire: 0, value: 4294967295 }
  ]

  const root: ProtoLiteNode[] = [
    { field: 1, wire: 0, value: entityId },
    {
      field: 2,
      wire: 2,
      children: [
        { field: 1, wire: 0, value: entity.prefab_id },
        { field: 2, wire: 0, value: 1 }
      ]
    },
    ...buildNameBlock(entity.name),
    {
      field: 6,
      wire: 2,
      children: [
        { field: 1, wire: 0, value: 1 },
        {
          field: 11,
          wire: 2,
          children: payloadChildren
        }
      ]
    },
    { field: 8, wire: 0, value: entity.prefab_id }
  ]

  return encodeProtoLite(root)
}
