import type { Scene, SceneEntity, Vec3 } from '../types/scene.js'

/**
 * Scene builder utilities for AI or programmatic map generation.
 *
 * Input:
 *   Scene and entity drafts
 *
 * Output:
 *   Mutated or cloned Scene
 *
 * Reference:
 *   genshin-ts-ai-ecs
 */
export function createEntity(scene: Scene, entity: SceneEntity): SceneEntity {
  const next = normalizeEntity(entity)
  scene.entities.push(next)
  return next
}

export function removeEntity(scene: Scene, predicate: (entity: SceneEntity) => boolean): number {
  const before = scene.entities.length
  scene.entities = scene.entities.filter((entity) => !predicate(entity))
  return before - scene.entities.length
}

export function cloneEntity(scene: Scene, entityId: number, overrides?: Partial<SceneEntity>): SceneEntity {
  const source = scene.entities.find((entity) => entity.entity_id === entityId)
  if (!source) {
    throw new Error(`Entity ${entityId} not found`)
  }

  const cloned: SceneEntity = normalizeEntity({
    ...structuredClone(source),
    ...overrides,
    entity_id: overrides?.entity_id
  })
  scene.entities.push(cloned)
  return cloned
}

export function buildGil(scene: Scene): Scene {
  return {
    ...scene,
    entities: scene.entities.map(normalizeEntity)
  }
}

function normalizeVec3(value: Partial<Vec3> | undefined, fallback: Vec3): Vec3 {
  return {
    x: value?.x ?? fallback.x,
    y: value?.y ?? fallback.y,
    z: value?.z ?? fallback.z
  }
}

function normalizeEntity(entity: SceneEntity): SceneEntity {
  return {
    ...entity,
    position: normalizeVec3(entity.position, { x: 0, y: 0, z: 0 }),
    rotation: normalizeVec3(entity.rotation, { x: 0, y: 0, z: 0 }),
    scale: normalizeVec3(entity.scale, { x: 1, y: 1, z: 1 })
  }
}
