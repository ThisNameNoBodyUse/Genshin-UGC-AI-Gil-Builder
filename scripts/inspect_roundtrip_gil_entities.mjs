import fs from 'node:fs'

const scene = JSON.parse(fs.readFileSync(new URL('../test/roundtrip.gil.json', import.meta.url), 'utf8'))

console.log(JSON.stringify(
  scene.entities.map((entity) => ({
    entity_id: entity.entity_id,
    prefab_id: entity.prefab_id,
    name: entity.name
  })),
  null,
  2
))
