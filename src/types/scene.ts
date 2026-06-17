/**
 * Core scene data shared by GIA, GIL and builder workflows.
 *
 * Input:
 *   Parsed GIA / GIL payloads or manually authored scene JSON
 *
 * Output:
 *   Unified Scene structure
 *
 * Reference:
 *   UgcSdkServer-main
 *   genshin-ts-ai-ecs
 */
export interface Vec3 {
  x: number
  y: number
  z: number
}

/**
 * Unified entity model used by JSON editing and GIL scene generation.
 */
export interface SceneEntity {
  entity_id?: number
  prefab_id: number
  name?: string
  position: Vec3
  rotation: Vec3
  scale: Vec3
  /**
   * Raw format-specific entity snapshot.
   * This field keeps known decoded content for diagnostics and format patching.
   */
  raw?: Record<string, unknown>
}

/**
 * Scene source metadata.
 * rawPayloadBase64 allows exact payload preservation when the caller wants a no-op export.
 */
export interface SceneSourceSnapshot {
  format: 'gia' | 'gil'
  rawPayloadBase64: string
  wrapperHeader: {
    schema: number
    headTag: number
    fileType: number
    tailTag: number
  }
  formatData?: Record<string, unknown>
}

export interface Scene {
  name?: string
  guid?: number
  entities: SceneEntity[]
  unknown?: Record<string, unknown>
  source?: SceneSourceSnapshot
}

export interface ParseResult {
  scene: Scene
  diagnostics: string[]
}
