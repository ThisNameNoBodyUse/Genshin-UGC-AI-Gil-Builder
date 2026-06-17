import type { Scene } from '../types/scene.js'
import { writeWrappedFile } from './wrapper.js'
import protobuf from 'protobufjs'

/**
 * GIACollection standalone export currently targets the same "safe visible block"
 * template set used by UGC-File-Generate-Utils.
 *
 * These prefabs are known to work in that standalone asset path.
 * Other prefab ids may parse correctly but fail to resolve in the target importer.
 *
 * Reference:
 *   UGC-File-Generate-Utils/config/block_config.py
 */
const supportedStandaloneGiaPrefabIds = new Set<number>([
  20001224,
  20001034,
  20001237,
  20001238,
  20001239,
  20001869,
  20001870,
  20001872,
  20001874,
  20001875,
  20001876,
  20001877,
  20001878,
  20001879,
  20001082,
  20001096,
  20001097,
  20001100,
  20002146,
  20002121,
  10005014
])

/**
 * Export minimal importable GIACollection structure compatible with
 * UGC-File-Generate-Utils generated assets.
 */
const giaCollectionSchema = `
syntax = "proto3";
package game.gia;

message GIACollection {
  repeated Asset Assets = 1;
}

message Asset {
  AssetMeta meta = 1;
  string name = 3;
  AssetType type = 5;
  Entity entity_data = 12;
}

message AssetMeta {
  int32 field_2 = 2;
  AssetMetaType meta_type = 3;
  int32 asset_id = 4;
}

enum AssetMetaType {
  CAMERA_META = 0;
  PLAYER_TEMPLATE_META = 1;
  ENTITY_META = 2;
  PROFESSION_TEMPLATE_META = 3;
  TERRAIN_META = 5;
  LAYOUT_META = 8;
  PRESET_POINT_META = 9;
  UNIT_TAG_META = 23;
  ENVIRONMENT_CONFIGURATION_META = 49;
}

enum AssetType {
  UNKNOWN = 0;
  ENTITY = 3;
}

message Entity {
  EntityData data = 1;
  int32 field_2 = 2;
  int32 template_id = 4;
}

message EntityData {
  int32 entity_id = 1;
  TemplateReference template = 2;
  repeated Property properties = 5;
  repeated Component components = 6;
  int32 template_id_ref = 8;
}

message TemplateReference {
  int32 template_id = 1;
  int32 field_2 = 2;
}

message Property {
  PropertyType property_type = 1;
  NameProperty name = 11;
}

enum PropertyType {
  UNKNOWN_PROPERTY = 0;
  NAME = 1;
}

message NameProperty {
  string name = 1;
  StaticBlock static_block = 2;
}

enum StaticBlock {
  DYNAMIC = 0;
  STATIC = 1;
}

message Component {
  ComponentType component_type = 1;
  TransformComponent transform = 11;
}

enum ComponentType {
  UNKNOWN_COMPONENT = 0;
  TRANSFORM = 1;
}

message TransformComponent {
  Position position = 1;
  Rotation rotation = 2;
  Scale scale = 3;
  uint32 field_501 = 501;
}

message Position {
  float x = 1;
  float y = 2;
  float z = 3;
}

message Rotation {
  float x = 1;
  float y = 2;
  float z = 3;
}

message Scale {
  float x = 1;
  float y = 2;
  float z = 3;
}
`

let rootPromise: Promise<protobuf.Root> | undefined

async function loadRoot(): Promise<protobuf.Root> {
  rootPromise ??= Promise.resolve(protobuf.parse(giaCollectionSchema).root)
  return await rootPromise
}

export async function exportGiaCollection(scene: Scene, outputPath: string): Promise<void> {
  const unsupported = scene.entities.filter((entity) => !supportedStandaloneGiaPrefabIds.has(entity.prefab_id))
  if (unsupported.length > 0) {
    const sample = unsupported
      .slice(0, 5)
      .map((entity) => `${entity.prefab_id}${entity.name ? `(${entity.name})` : ''}`)
      .join(', ')
    throw new Error(
      `Standalone GIA export only supports validated block prefabs. ` +
      `Unsupported prefab ids: ${sample}${unsupported.length > 5 ? ', ...' : ''}`
    )
  }

  const root = await loadRoot()
  const type = root.lookupType('game.gia.GIACollection')

  let nextEntityId = 1078000000
  const payload = {
    Assets: scene.entities.map((entity) => {
      const entityId = entity.entity_id ?? nextEntityId++
      return {
        meta: {
          field2: 1,
          metaType: 2,
          assetId: entityId
        },
        name: entity.name ?? `Entity_${entityId}`,
        type: 3,
        entityData: {
          data: {
            entityId: entityId,
            template: {
              templateId: entity.prefab_id,
              field2: 1
            },
            properties: entity.name
              ? [
                  {
                    propertyType: 1,
                    name: {
                      name: entity.name,
                      staticBlock: 1
                    }
                  }
                ]
              : [],
            components: [
              {
                componentType: 1,
                transform: {
                  position: entity.position,
                  rotation: entity.rotation,
                  scale: entity.scale,
                  field501: 4294967295
                }
              }
            ],
            templateIdRef: entity.prefab_id
          },
          field2: 0,
          templateId: entity.prefab_id
        }
      }
    })
  }

  const message = type.fromObject(payload)
  const encoded = type.encode(message).finish()
  writeWrappedFile(outputPath, encoded, {
    schema: 1,
    headTag: 0x0326,
    fileType: 3,
    tailTag: 0x0679
  })
}

export function isSupportedStandaloneGiaPrefab(prefabId: number): boolean {
  return supportedStandaloneGiaPrefabIds.has(prefabId)
}
