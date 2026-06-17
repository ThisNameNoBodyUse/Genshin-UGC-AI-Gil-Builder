const fs = require('fs')
const path = require('path')

const sourcePath = path.resolve(__dirname, '../../genshin-ts/src/definitions/prefabs.ts')
const outputPath = path.resolve(__dirname, '../src/prefab/prefabs.generated.json')
const text = fs.readFileSync(sourcePath, 'utf8')

const sections = [
  { name: 'DynamicPrefabZh', category: 'dynamic' },
  { name: 'StaticPrefabZh', category: 'static' },
  { name: 'CreationPrefab', category: 'creation' },
  { name: 'CharacterPrefab', category: 'character' }
]

/** 
 * Generate local prefab registry snapshot.
 *
 * Input:
 *   genshin-ts/src/definitions/prefabs.ts
 *
 * Output:
 *   src/prefab/prefabs.generated.json
 *
 * Reference:
 *   genshin-ts
 */
let current = null
const result = []

for (const rawLine of text.split(/\r?\n/u)) {
  const line = rawLine.trim()
  const section = sections.find((item) => line === `export const ${item.name} = {`)
  if (section) {
    current = section
    continue
  }
  if (current && line === '}') {
    current = null
    continue
  }
  if (!current || !line || line.startsWith('//')) {
    continue
  }
  const match = line.match(/^([^:]+):\s*(\d+),?$/u)
  if (!match) {
    continue
  }

  result.push({
    prefab_id: Number(match[2]),
    name: match[1].trim(),
    category: current.category,
    tags: [current.category],
    aliases: []
  })
}

fs.writeFileSync(outputPath, JSON.stringify(result, null, 2), 'utf8')
console.log(`generated ${result.length} prefab records`)
