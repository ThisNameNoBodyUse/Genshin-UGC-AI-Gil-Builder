/**
 * Prefab registry item for user-facing lookup.
 *
 * Input:
 *   prefab id or user-entered name
 *
 * Output:
 *   Prefab metadata
 *
 * Reference:
 *   genshin-ts definitions/prefabs.ts
 */
export interface Prefab {
  prefab_id: number
  name: string
  category?: string
  tags?: string[]
  aliases?: string[]
}
