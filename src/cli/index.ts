import fs from 'node:fs'
import path from 'node:path'

import { exportGia, parseGia } from '../formats/gia.js'
import { exportGil, parseGil } from '../formats/gil.js'
import { addAlias, classify, fuzzySearch, getName, getPrefab, searchPrefab } from '../prefab/prefab-registry.js'
import { buildGil, createEntity } from '../scene/scene-builder.js'
import type { Scene, SceneEntity } from '../types/scene.js'

/**
 * Minimal CLI for MVP acceptance:
 * parse, export, build-gil, prefab, validate
 */
async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2)

  switch (command) {
    case 'parse':
      await handleParse(args)
      return
    case 'export':
      await handleExport(args)
      return
    case 'build-gil':
      await handleBuildGil(args)
      return
    case 'prefab':
      handlePrefab(args)
      return
    case 'validate':
      await handleValidate(args)
      return
    default:
      printUsage()
  }
}

async function handleParse(args: string[]): Promise<void> {
  const [input, output] = args
  if (!input || !output) {
    throw new Error('Usage: parse <input.gia|input.gil> <output.json>')
  }

  const result = input.toLowerCase().endsWith('.gia') ? await parseGia(input) : await parseGil(input)
  fs.writeFileSync(output, JSON.stringify(result.scene, null, 2), 'utf8')
  console.log(JSON.stringify({ output, diagnostics: result.diagnostics }, null, 2))
}

async function handleExport(args: string[]): Promise<void> {
  const [input, output] = args
  if (!input || !output) {
    throw new Error('Usage: export <scene.json> <output.gia|output.gil>')
  }

  const scene = JSON.parse(fs.readFileSync(input, 'utf8')) as Scene
  if (output.toLowerCase().endsWith('.gia')) {
    await exportGia(scene, output)
  } else {
    await exportGil(scene, output)
  }
  console.log(JSON.stringify({ output }, null, 2))
}

async function handleBuildGil(args: string[]): Promise<void> {
  const [input, output] = args
  if (!input || !output) {
    throw new Error('Usage: build-gil <builder.json> <output.gil>')
  }

  const json = JSON.parse(fs.readFileSync(input, 'utf8')) as { name?: string; entities?: SceneEntity[] }
  const scene: Scene = {
    name: json.name,
    entities: []
  }
  for (const entity of json.entities ?? []) {
    createEntity(scene, entity)
  }
  await exportGil(buildGil(scene), output)
  console.log(JSON.stringify({ output, entityCount: scene.entities.length }, null, 2))
}

function handlePrefab(args: string[]): void {
  const [subCommand, valueA, valueB] = args
  if (subCommand === 'get') {
    const prefabId = Number(valueA)
    console.log(JSON.stringify(getPrefab(prefabId) ?? null, null, 2))
    return
  }
  if (subCommand === 'name') {
    console.log(getName(Number(valueA)) ?? '')
    return
  }
  if (subCommand === 'search') {
    console.log(JSON.stringify(searchPrefab(valueA ?? ''), null, 2))
    return
  }
  if (subCommand === 'fuzzy') {
    console.log(JSON.stringify(fuzzySearch(valueA ?? ''), null, 2))
    return
  }
  if (subCommand === 'classify') {
    console.log(classify(valueA ?? '') ?? '')
    return
  }
  if (subCommand === 'alias') {
    console.log(JSON.stringify(addAlias(Number(valueA), valueB ?? ''), null, 2))
    return
  }
  throw new Error('Usage: prefab <get|name|search|fuzzy|classify|alias> ...')
}

async function handleValidate(args: string[]): Promise<void> {
  const [samplePath] = args
  if (!samplePath) {
    throw new Error('Usage: validate <sample.gia|sample.gil>')
  }

  const tempJsonPath = path.join(process.cwd(), `tmp_validate_${Date.now()}.json`)
  const tempOutputPath = path.join(
    process.cwd(),
    `tmp_validate_${Date.now()}${samplePath.toLowerCase().endsWith('.gia') ? '.gia' : '.gil'}`
  )

  try {
    const result = samplePath.toLowerCase().endsWith('.gia') ? await parseGia(samplePath) : await parseGil(samplePath)
    fs.writeFileSync(tempJsonPath, JSON.stringify(result.scene, null, 2), 'utf8')
    if (samplePath.toLowerCase().endsWith('.gia')) {
      await exportGia(result.scene, tempOutputPath)
    } else {
      await exportGil(result.scene, tempOutputPath)
    }
    const stats = fs.statSync(tempOutputPath)
    console.log(
      JSON.stringify(
        {
          samplePath,
          entityCount: result.scene.entities.length,
          tempOutputPath,
          outputSize: stats.size
        },
        null,
        2
      )
    )
  } finally {
    if (fs.existsSync(tempJsonPath)) {
      fs.rmSync(tempJsonPath)
    }
    if (fs.existsSync(tempOutputPath)) {
      fs.rmSync(tempOutputPath)
    }
  }
}

function printUsage(): void {
  console.log(`Usage:
  parse <input.gia|input.gil> <output.json>
  export <scene.json> <output.gia|output.gil>
  build-gil <builder.json> <output.gil>
  prefab <get|name|search|fuzzy|classify|alias> ...
  validate <sample.gia|sample.gil>`)
}

void main()
