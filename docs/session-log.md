# Session Log

## 2026-06-17

### 已完成

- 创建独立项目 `Genshin-AI-Gil-Builder`
- 复制本地 `GIA/GIL` proto 资源到项目内
- 建立统一 `Scene` / `SceneEntity` 类型
- 完成 `GIA` 包装解析与导出
- 完成 `GIL` 包装解析与导出
- 建立 `Prefab Registry`
- 建立 `Scene Builder`
- 建立 CLI
- 验证 `GIA` 样例 `花间的钢琴.gia`，最终成功解析 111 个实体并回写
- 验证 `GIL` 样例 `官方教程-导出.gil`，最终成功解析 327 个实体并回写
- 验证 `Prefab` 查询 `20001839 -> 木质柱子2`
- 验证 `test/sample-scene.json -> roundtrip.gil -> roundtrip.gil.json`，成功回读 10 个实体
- 验证自建实体的 `position / rotation / scale` 在 round-trip 后保持
- 创建项目文档：
  - `README.md`
  - `docs/progress-roadmap.md`
  - `docs/session-log.md`
- 创建本地 skill `project-doc-sync`
- 根据目标导入验证结果，移除纯 `Scene -> GIA` 新建导出能力，只保留 `真实 GIA -> JSON -> GIA` 回写
- 恢复 `build-gil` 的独立导出路径，确保“创建实体并生成 `.gil`”继续可用
- 修复 `GIL` 导出路径拆分错误，恢复 `exportStandaloneGil` 与 `exportNativeGil` 的并行职责
- 验证 `真实 GIL JSON -> GIL` 已恢复可导出并保持 `327 -> 327`
- 验证 `build-gil` 自建样例仍可导出并回读 10 个实体
- 修复 `parseGil()` 的实体去重逻辑，按 `entity_id` 折叠 round-trip 后重复识别的原生对象路径
- 调整 `GIA` 原生回写策略，从“整段重建 `GEPMDHKAFNN`”改为“优先按原始 `entity_id` 就地补丁，未触及记录原样保留”
- 为 `GIA` 解析补充 `attachArchetype.data` 识别，避免挂件类记录在统一提取阶段完全漏掉
- 为 `GIA` prefab 提取补充挂件字段 `DHDIDFHDDAH`
- 调整 `parseGia()` 为“顶层实体 + 递归发现”联合提取
- 调整 `exportNativeGia()` 为递归按 `entity_id` 补丁整棵原始对象树
- 重新验证 `花间的钢琴.gia -> json -> gia -> json` 现为 `111 -> 111`
- 目标环境验证 `test/real_sample.roundtrip.gia` 已可导入，钢琴正常显示
- 同步补充 v2+ 规划路线，面向后续 AI 地形编辑
- 新增 `.gitignore`，忽略 `node_modules/dist/log/tmp` 等不应提交的本地产物
- 更新 `README.md` 参考来源，补充公开项目链接

### 进行中

- 目标环境导入验收
- 更多 `test` 样例补充

### 备注

- `UgcSdkServer-main` 的核心思路是 wrapper 解包后直接做 proto 反序列化，本项目在此基础上增加了统一 `Scene` 提取层。
- `GIL` 最终验证：
  - 原始样例解析：327 个实体
  - 回写后再解析：327 个实体
  - builder 样例回写后再解析：10 个实体
- `GIA` 最终验证：
  - 原始样例解析：111 个实体
  - 回写后再解析：111 个实体
- 目标环境额外验证：
  - `test/roundtrip.gil` 可导入
  - `test/real_sample.roundtrip.gil` 可导入
  - `test/real_sample.roundtrip.gia` 可导入，钢琴已显示
- `Scene JSON -> GIA` 新建导出已明确禁用，不在当前交付范围内。
- 下一阶段核心目标已确定为：
  `AI -> Scene API -> Builder -> Export`
