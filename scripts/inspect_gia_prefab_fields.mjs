import fs from 'node:fs'

const sample = JSON.parse(fs.readFileSync(new URL('../test/real_sample.gia.json', import.meta.url), 'utf8'))

const rows = sample.entities.slice(0, 5).map((entity) => {
  const raw = entity.raw ?? {}
  const edit = raw.editObj?.data ?? raw.attachArchetype?.data ?? {}
  return {
    name: entity.name,
    prefab_id: entity.prefab_id,
    top_name: raw.name,
    top_type: raw.BHCDDDAGMBK,
    guid: raw.guid,
    edit_guid: edit.guid,
    fnelaekjjih: edit.FNELAEKJJIH,
    prefab: edit.JEFBEHBIGCL,
    edit_meta_a: raw.editObj?.NLEBIIIGGBK,
    edit_meta_b: raw.editObj?.DHDIDFHDDAH
  }
})

console.log(JSON.stringify(rows, null, 2))
