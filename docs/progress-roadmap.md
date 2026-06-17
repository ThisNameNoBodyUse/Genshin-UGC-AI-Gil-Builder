# Progress Roadmap

## MVP 路线

| 模块 | 状态 | 说明 |
|---|---|---|
| GIA -> JSON | done | 已解析样例 `花间的钢琴.gia`，当前得到 111 个实体，包含挂件/子模型记录 |
| JSON -> GIA | done | 已支持真实 GIA JSON 回写，验证 `111 -> 111` 一致；纯 Scene 新建导出已禁用 |
| GIL -> JSON | done | 已解析 `官方教程-导出.gil`，当前得到 327 个实体 |
| JSON -> GIL | done | builder 样例可回读 10 个实体；真实 GIL JSON 回写已验证 `327 -> 327` 一致 |
| 自动生成 GIL | done | 已有 `Scene Builder` 与 `build-gil` CLI，自建实体可导出 |
| Prefab 查询系统 | done | 已支持 `getName/search/fuzzy/classify/addAlias` |
| 地图注入验证 | in_progress | `GIA` 新建导出已取消；`GIL` builder 路径与真实回写路径继续按目标环境验证 |

## 当前结论

- 已完成用户最初需求中的主体功能。
- 当前唯一明确未做的是：
  `任意 Scene JSON -> GIA` 新建导出
- 若后续需要恢复该能力，应单独重开任务，不建议混入当前已稳定的 round-trip 链路。
- 真实导入环境已追加验证：
  - `test/roundtrip.gil` 可导入
  - `test/real_sample.roundtrip.gil` 可导入
  - `test/real_sample.roundtrip.gia` 可导入，钢琴已显示

## v2+ 路线

1. `pending` `v2 Scene API`
   - 可行性：高
   - 难度：中
   - 目标：统一 `loadScene/saveScene/createEntity/removeEntity/moveEntity/rotateEntity/scaleEntity/cloneEntity`
2. `pending` `v3 Layout Builder`
   - 可行性：高
   - 难度：中
   - 目标：提供 `grid/line/circle/mirror/stack/scatter`
3. `pending` `v4 Scene Analyzer`
   - 可行性：高
   - 难度：中
   - 目标：输出 `entityCount/bbox/center/height/rotationStats/scaleStats`
4. `pending` `v5 Pattern Extractor`
   - 可行性：中
   - 难度：中到高
   - 目标：识别 `grid/line/mirror/repeat/cluster`
5. `pending` `v6 Template System`
   - 可行性：高
   - 难度：中
   - 目标：提取模板并实例化
6. `pending` `v7 AI Orchestrator`
   - 可行性：中到高
   - 难度：高
   - 目标：让 AI 通过 `Prefab Registry + Scene API + Builder + Template + Export` 完成地形编辑
7. `pending` 若后续需要，再单独重开“通用 GIA 新建导出”任务。

## 路线建议

- 你提供的总体方向合理。
- 如果目标是尽快进入“AI 能帮忙做地形编辑”，推荐先走：
  `Scene API -> Builder -> Template -> AI(规则驱动)`
- `Pattern Extractor` 很有价值，但更适合作为第二阶段增强，而不是最早阻塞项。
