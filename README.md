# Genshin-AI-Gil-Builder

用于解析、编辑、生成原神千星奇域相关地图文件的独立 TypeScript 项目。

## 能力范围

- `GIA -> JSON`
- `真实 GIA JSON -> GIA`
- `GIL -> JSON`
- `真实 GIL JSON -> GIL`
- `Scene Builder -> GIL`
- `Prefab Registry`

## 当前状态

- `花间的钢琴.gia -> JSON` 已验证，当前提取 `111` 个实体，包含挂件/子模型记录。
- `花间的钢琴.gia -> JSON -> GIA -> JSON` 已验证，当前保持 `111 -> 111` 一致。
- `官方教程-导出.gil -> JSON` 已验证，当前提取 `327` 个实体。
- `官方教程-导出.gil -> JSON -> GIL -> JSON` 已验证，当前保持 `327 -> 327` 一致。
- `test/sample-scene.json -> GIL -> JSON` 已验证，当前保持 `10 -> 10` 一致。
- `GIL` 自建实体支持 `position / rotation / scale`。
- `Prefab` 查询已验证，`20001839 -> 木质柱子2`。

## 限制

- `Scene JSON -> GIA` 新建导出仍禁用。
- 当前支持的 `GIA` 写路径只有：
  `真实 GIA -> JSON -> GIA`
- `GIL` Builder 已可用，但若后续遇到更多特殊样例，实体识别规则仍可能继续细化。

## 后续规划

核心目标是最终支持 `AI -> Scene 操作 -> Builder -> 导出地图`，用于地形编辑和场景生成。

建议开发顺序：

1. `v2 Scene API`
   - 可行性：高
   - 难度：中
   - 目标：不要直接改 JSON，统一改为 `scene.add()/move()/clone()/save()`
   - 说明：这是后续 Builder、Analyzer、AI 调用的稳定中间层，优先级最高
2. `v3 Layout Builder`
   - 可行性：高
   - 难度：中
   - 目标：提供 `grid/line/circle/mirror/stack/scatter`
   - 说明：这一步开始把“手写坐标”提升为“结构化布局生成”
3. `v4 Scene Analyzer`
   - 可行性：高
   - 难度：中
   - 目标：分析实体数量、包围盒、中心点、高度、旋转与缩放分布
   - 说明：Analyzer 既能做调试，也能给后续 Pattern / AI 提供约束信息
4. `v5 Pattern Extractor`
   - 可行性：中
   - 难度：中到高
   - 目标：从现有地图识别 `grid/line/mirror/repeat/cluster`
   - 说明：思路合理，但应先做规则版，不建议一开始就追求“自动学会所有摆放规律”
5. `v6 Template System`
   - 可行性：高
   - 难度：中
   - 目标：把已有地图或子结构提取成模板并实例化
   - 说明：这一层建议建立在 Scene API + Builder + Pattern 的稳定结果之上
6. `v7 AI Orchestrator`
   - 可行性：中到高
   - 难度：高
   - 目标：让 LLM 调用 `Prefab Registry + Scene API + Builder + Template + Export`
   - 说明：AI 不应直接操作底层 proto 或 JSON，只应操作高层 Scene 能力

`Template` 在工程上通常比 `Pattern Extractor` 更容易先落地。如果目标是尽快让 AI 有可用产出，可以采用两阶段路线：

1. `Scene API -> Builder -> Template -> AI(规则驱动)`
2. `Analyzer -> Pattern Extractor -> AI(更强自动化)`

## 测试文件

- [test/sample-scene.json](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/sample-scene.json)
- [test/roundtrip.gil](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gil)
- [test/roundtrip.gil.json](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/roundtrip.gil.json)
- [test/real_sample.gia.json](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/real_sample.gia.json)
- [test/real_sample.roundtrip.gia](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/real_sample.roundtrip.gia)
- [test/real_sample.gil.json](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/real_sample.gil.json)
- [test/real_sample.roundtrip.gil](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/real_sample.roundtrip.gil)
- [test/real_sample.roundtrip.gil.json](/E:/Genshin-TS/Genshin-AI-Gil-Builder/test/real_sample.roundtrip.gil.json)

## 主要文件

- [src/formats/gia.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/formats/gia.ts)
- [src/formats/gia-native.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/formats/gia-native.ts)
- [src/formats/gil.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/formats/gil.ts)
- [src/formats/gil-native/standalone.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/formats/gil-native/standalone.ts)
- [src/scene/scene-builder.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/scene/scene-builder.ts)
- [src/prefab/prefab-registry.ts](/E:/Genshin-TS/Genshin-AI-Gil-Builder/src/prefab/prefab-registry.ts)

## 安装

```bash
npm install
node .\node_modules\typescript\bin\tsc -p tsconfig.json
```

## CLI

```bash
node .\dist\src\cli\index.js parse <input.gia|input.gil> <output.json>
node .\dist\src\cli\index.js export <scene.json> <output.gia|output.gil>
node .\dist\src\cli\index.js build-gil <builder.json> <output.gil>
node .\dist\src\cli\index.js prefab name 20001839
node .\dist\src\cli\index.js prefab fuzzy 木柱
node .\dist\src\cli\index.js validate <sample.gia|sample.gil>
```

## 参考

本项目几乎全程依靠AI Coding，参考项目来源：

- `UGC-File-Generate-Utils`
  https://github.com/luern0313/UGC-File-Generate-Utils
- `UgcSdkServer`
  https://github.com/HongchengQ/UgcSdkServer
- `genshin-ts`
  https://github.com/josStorer/genshin-ts
- `genshin-ts-ai-ecs`
  参考其本地实现思路与结构设计

项目运行时不依赖这些仓库。
