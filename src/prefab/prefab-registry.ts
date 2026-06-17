import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Prefab } from '../types/prefab.js'

/**
 * Prefab registry and query system.
 *
 * Input:
 *   prefab id or text query
 *
 * Output:
 *   matched Prefab records
 *
 * Reference:
 *   genshin-ts/src/definitions/prefabs.ts
 */
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const prefabFilePath = resolveUpwardFile(__dirname, 'src/prefab/prefabs.generated.json')

const prefabList = JSON.parse(
  fs.readFileSync(prefabFilePath, 'utf8')
) as Prefab[]

const byId = new Map(prefabList.map((item) => [item.prefab_id, item]))

export function getPrefab(prefabId: number): Prefab | undefined {
  return byId.get(prefabId)
}

export function getName(prefabId: number): string | undefined {
  return byId.get(prefabId)?.name
}

export function searchPrefab(name: string): Prefab[] {
  const query = normalizeText(name)
  return prefabList.filter((item) => exactOrAliasMatch(item, query))
}

export function fuzzySearch(query: string): Prefab[] {
  const normalized = normalizeText(query)
  return prefabList
    .filter((item) => fuzzyMatch(item, normalized))
    .sort((left, right) => score(right, normalized) - score(left, normalized))
    .slice(0, 50)
}

export function classify(name: string): string | undefined {
  const rules: Array<[RegExp, string]> = [
    [/柱/, 'pillar'],
    [/墙/, 'wall'],
    [/地板|平台|台座|桥面/, 'floor'],
    [/楼梯|台阶/, 'stair'],
    [/门/, 'gate'],
    [/屋|房|棚|塔/, 'building']
  ]
  return rules.find(([pattern]) => pattern.test(name))?.[1]
}

export function addAlias(prefabId: number, alias: string): Prefab {
  const prefab = byId.get(prefabId)
  if (!prefab) {
    throw new Error(`Prefab ${prefabId} not found`)
  }
  const aliases = new Set(prefab.aliases ?? [])
  aliases.add(alias)
  prefab.aliases = [...aliases]
  return prefab
}

function exactOrAliasMatch(item: Prefab, query: string): boolean {
  if (normalizeText(item.name) === query) {
    return true
  }
  return (item.aliases ?? []).some((alias) => normalizeText(alias) === query)
}

function fuzzyMatch(item: Prefab, query: string): boolean {
  const candidates = [item.name, ...(item.aliases ?? []), ...(item.tags ?? []), item.category ?? '']
  return candidates.some((candidate) => normalizeText(candidate).includes(query))
}

function score(item: Prefab, query: string): number {
  let result = 0
  const values = [item.name, ...(item.aliases ?? []), ...(item.tags ?? []), item.category ?? '']
  for (const value of values) {
    const normalized = normalizeText(value)
    if (normalized === query) {
      result += 100
    } else if (normalized.startsWith(query)) {
      result += 50
    } else if (normalized.includes(query)) {
      result += 10
    }
  }
  return result
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase()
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
