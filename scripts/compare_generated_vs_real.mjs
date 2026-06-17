import fs from 'node:fs'
import protobuf from 'protobufjs'

function header(path) {
  const b = fs.readFileSync(path)
  return {
    path,
    size: b.length,
    first24: [...b.subarray(0, 24)].map((x) => x.toString(16).padStart(2, '0')).join(' ')
  }
}

function decode(path, protoPath, typeName) {
  const b = fs.readFileSync(path)
  const payload = b.subarray(20, b.length - 4)
  const root = protobuf.loadSync(protoPath)
  const type = root.lookupType(typeName)
  const obj = type.toObject(type.decode(payload), {
    longs: Number,
    enums: Number,
    bytes: String,
    defaults: false
  })
  return {
    path,
    keys: Object.keys(obj)
  }
}

console.log(JSON.stringify({
  headers: [
    header('E:/Genshin-TS/UgcSdkServer-main/input/花间的钢琴.gia'),
    header('E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gia'),
    header('E:/Genshin-TS/UgcSdkServer-main/input/官方教程-导出.gil'),
    header('E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gil')
  ],
  decoded: [
    decode(
      'E:/Genshin-TS/UgcSdkServer-main/input/花间的钢琴.gia',
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/proto/UgcGiaArchiveInfoBin.proto',
      'gia.UgcGiaArchiveInfoBin'
    ),
    decode(
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gia',
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/proto/UgcGiaArchiveInfoBin.proto',
      'gia.UgcGiaArchiveInfoBin'
    ),
    decode(
      'E:/Genshin-TS/UgcSdkServer-main/input/官方教程-导出.gil',
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/proto/UgcGilArchiveInfoBin.proto',
      'gil.UgcGilArchiveInfoBin'
    ),
    decode(
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gil',
      'E:/Genshin-TS/Genshin-AI-Gil-Builder/proto/UgcGilArchiveInfoBin.proto',
      'gil.UgcGilArchiveInfoBin'
    )
  ]
}, null, 2))
