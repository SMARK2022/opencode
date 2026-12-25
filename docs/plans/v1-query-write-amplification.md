# Canonical Implementation Plan: V1 查询写放大

> Status: verified
>
> Revision: R1
>
> Approved revision: R1
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户需求，逐字见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Target terminal state: verified-implementation-and-commit
>
> Baseline HEAD: 5e9dbf2b81c87d7399f32c863ca823b91a41c1ba
>
> Last updated: 2026-12-25

本文件是本任务唯一 canonical plan。固定基线为实施前 HEAD；现有后台压缩、
Kettu 修改属于其他任务，既不回退，也不计入本任务修改或审计 diff。

## 1. Verbatim Requirement

```text
P0	修正自动权限审查 SQL 的连接顺序	每次减少约 14～15 MB 写入	1 个文件，约 5～15 行
P0	调整摘要计算与助手完成的时序	避免部分 76 MB 级全量重建	1～2 个文件，约 15～40 行
P1	优化摘要查询字段与排序	单次重建临时写入从 76 MB 降至接近零	1 个文件，约 20～50 行

下面针对这些内容进行检查分析，看一看如何有效进行高效调整，按照ponytail的原则继续进行

按照我的理解呢，ponytail的原则，核心原则是能少改代码就少改代码，能少改接口就少改接口。然后同时能移除掉错误的垃圾的逻辑，并且使得代码出现精简，就这样做，避免再往上面再继续叠状态机状态机状态机。你如果想弄的话，我的建议是说你直接看到底之前哪些内容是要的，哪些内容不要的。你直接进行小幅度的一些改动，直接去加这个结构的一些流程替换即可。就比如说我觉得你可以看到当前的流程机制，一、二、三、四、五、六、七、八、九、十，一个小东西可能就10个，就巴拉巴拉各种大东西，可能我觉得很多流程都是可以被删掉，或者说是被移除掉的。所以你自己去看一下，结合这些内容。然后我的希望是或者说我的要求是你的生产代码，就是结合你的P0、P0以及第三行的P1。针对这3个呢，生产文件的修改上限为4个文件，而生产代码的这个改动的数量呢，限定在160行以内。测试代码的修改文件数呢，也是4个文件，或者说6个文件吧，测试代码修改行数也限定在240行以内。请你按照Pony Tail的原则去进行，高效进行。你要注意以及知道我们的这个主要的生产逻辑，我们主要的生产逻辑是TUI应该接入的是V1的生态体系。
```

用户附带 GOAL 合同要求：先按本仓库 policy/template 完成方案和独立方案审计，
批准 exact revision 后执行 TDD、独立实现审计，最终 verified 后创建中文多行提交。
不得加载审计 skill 到 primary；不得跳过 hooks；不得夹带其他任务修改。
预算按新增行加删除行保守计算，plan 不计入代码预算。

提交归属补充，用户选择原文：

```text
隔离提交本任务 hunks
```

该选项的完整说明是“允许使用临时 Git index 仅提交本任务改动，保持其他
staged/unstaged 内容原样；覆盖本轮‘同路径混有无关修改则停止’的默认约束”。
授权仅用于本任务最终提交，不授权提交、回退或重写后台压缩及 Kettu 改动。

需求编号：REQ-1 审查查询；REQ-2 完成/摘要时序；REQ-3 摘要投影/排序；
REQ-4 Ponytail、预算和接口稳定；REQ-5 TUI/V1；REQ-6 完整审计、验证、隔离提交。

## 2. Explicit Non-Goals

- 不修改 V2 Session runner、HTTP、SDK、提示词、权限策略、Schema 或 migration。
- 不关闭 WAL、不降低 durability、不全局设置 temp_store=MEMORY。
- 不修改 persisted 工具 input/output 或 metadata.output 的双存储合同。
- 不删除合法历史失效、CAS、冷包损坏校验或 opaque legacy seed。
- 不加入缓存、状态机、配置、新服务、依赖、重试或备用成功路径。
- Prompt Window Proof 的排序、日志轮转及常规 WAL 事件合并留作后续任务。
- 不修改运行中的 daemon 或真实业务数据库；只读 Profile 与内存实验允许。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| 根 AGENTS.md | 复用依赖、最小修改、无 import alias/any、package-local test/typecheck |
| packages/opencode/AGENTS.md | Effect 模块约定；DB schema/migration 属于 core |
| packages/opencode/test/AGENTS.md | 真实实现、testEffect、Published readiness，不能以 sleep 猜并发 |
| CONTEXT.md | Session/Message/Part、durable history 与 derived projection 的职责 |
| docs/adr/README.md | 现有 ADR 无本次 SQL/摘要时序的额外产品决定 |
| first-principles-engineering.md | 单一 primary repair、双向映射、独立全范围审计 |
| effect、tdd、diagnosing-bugs、ponytail skills | 按现有 Effect 生命周期与公开 seam 做最小红绿修复 |

TUI 虽导入 SDK 路径 `@opencode-ai/sdk/v2`，其实际请求进入 instance HttpApi
Session handler，依赖 `@/session/prompt`、`@/session/session`、
`@/session/summary` 和 `@opencode-ai/core/v1/session`。不能把 SDK 路径的 v2
当成 SessionV2 执行引擎。本任务改动上述当前 V1 生产 owner。

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| packages/tui/src/context/sdk.tsx:1-90 | SDK/事件消费入口 | reachable |
| packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:1-50 | V1 Session/Prompt/Summary 服务注入 | reachable |
| packages/opencode/src/session/message-v2.ts:345-415 | reviewerEvidence 分页、过滤、cold inspect、预算/顺序 | observed |
| packages/opencode/src/permission/reviewer/service.ts:138-218 | 每次 review 准备 evidence 和近期窗口 | reachable |
| packages/opencode/src/session/processor.ts:895-975,1025-1356 | step-finish、cleanup、abort/retry、Scope 和摘要发起点 | observed |
| packages/opencode/src/session/prompt.ts:2358-2393 | step=1 初始摘要保留；调用真实 Processor | reachable |
| packages/opencode/src/session/summary.ts:45-110 | prepare、目标回合、CAS commit、mirror/事件 | observed |
| packages/opencode/src/session/summary-cache.ts:140-229,524-673 | hot/cold rows、增量/全量、排序/游标 | observed |
| packages/core/src/storage/cold-store.ts:1500-1600,3225-3244 | inspect 完整性与 archive scoped union | contracted |
| packages/core/src/storage/cold-storage.ts:42-156 | 已覆盖 closed history 变化使摘要失效 | contracted |
| packages/core/src/session/projector.ts:465-577 | Message closed 及 completed Tool 变化驱动失效 | contracted |
| packages/core/src/session/tool-diffs.ts:1-122 | 差异只消费 metadata 的 files/filediff/diff 等字段 | contracted |
| packages/opencode/test/permission/reviewer-service.test.ts:1751-2100 | 真实证据、hidden、QA、冷存储与预算回归 | observed |
| packages/opencode/test/session/processor-effect.test.ts:1-370,485-710 | V1 fixture、LLM seam、真实持久化、summary replacement | observed |
| packages/opencode/test/storage/cold.test.ts:1-116,2420-2545 | summary fixture、cold/opaque seed/tuple 顺序语义 | observed |
| packages/opencode/test/session/messages-pagination.test.ts:395-435 | 仓库既有 EXPLAIN 工作量回归模式 | observed |
| D:/Temp/opencode/oc-write-one.out、oc-write-two.out | 两轮实时 Profile 的计数与 WAL 归因 | observed |
| D:/Temp/opencode/io-hotspot-feedback.ps1 | 本轮实际运行的只读成本反馈，退出 1 | observed |
| D:/Temp/opencode 下的隔离 Bun plugin/内存实验 | 候选查询及当前时序的执行证据，不修改仓库代码 | observed |

旧 `opencode-disk-write-hotspots.md` 是已完成的 shell/progress 任务，非本任务
canonical；未继承它的审批、scope override 或实现许可。

## 5. Current Behavior

审查：V1 Tool permission -> reviewer service -> reviewerEvidence -> 每页 32 条
Message -> Archive.parts 热/冷 union -> inner join Message -> SQLite automatic
covering index 搬运大 Part 正文 -> 业务筛选 -> 排序 -> inspect -> 40 条/24K 字符预算。

摘要：step-finish 先 fork summarize -> prepareDeltaState 可能选择后来追加的 user
为 cursor -> cleanup 才写较早 assistant.time.completed -> projector 正确识别
covered history 变化而 invalidates -> 下一次全量计算。

全量/增量都经 loadToolDiffMessages；读取完整 input/output，再在 SQL 对整行排序，
inspect 后最终只消费 completed Tool metadata。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 多页用户文本/answered question | persisted V1 Message/Part | Schema/projector 与 hidden 合同 | reviewerEvidence | message-v2.ts | observed |
| 热、legacy cold、packed/archived Part | ColdStorage maintain/import | 原有 inspect 校验 | scoped Archive.parts | cold owner；consumer 定投影 | contracted |
| 执行中追加用户消息 | 当前 prompt producer | created tuple 定义顺序 | step-finish -> cleanup | processor | observed |
| 成功、tool-call 续轮、retry、取消、error | LLM/用户取消 | 当前 process 统一 cleanup | process lifecycle | processor | reachable |
| PartID 回绕/导入、同毫秒消息 | persisted IDs | Message 按 time/id，Part 按 BINARY id | summary rebuild | summary-cache | contracted |
| 外部修改已完成历史 | undo/edit/maintenance | projector invalidation | SummaryCache.load | 现有 cold owner | contracted |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-1 | 权限证据内容、顺序、hidden/QA/预算一致；范围已限的读取不为无关工具正文建自动索引 | REQ-1；真实 SQL Profile | reviewer-service |
| INV-2 | 常规成功 provider turn 在 assistant 和工具终态落库后再发起派生摘要；取消/错误不因优化获得新副作用路径 | REQ-2；step/cleanup 持久顺序 | processor-effect |
| INV-3 | 完整/增量摘要不搬运热工具无关 input/output 到 consumer，也不按大正文建 SQL 排序树 | REQ-3；76MB 反馈 | cold/summary tests |
| INV-4 | 文件归因、BINARY Part 顺序、Message tuple、cold integrity/refs、opaque seed、原地历史失效保持 | 已有 persistence 合同 | cold.test、summary-tool-diff |
| INV-5 | 现有 TUI/V1 路由、公共接口、配置和 durable 恢复保持 | REQ-4/5 | V1 Processor；相关 HTTP 测试 |
| INV-6 | 生产 <=4 文件/160 增删，测试 <=6 文件/240 增删；仅提交本任务 hunks | REQ-4/6 | git diff --numstat/隔离 index |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-1 | scoped union 连接顺序允许 Message 侧驱动自动覆盖索引，筛选前搬运大正文 | reviewerEvidence 的 join | EXPLAIN AUTOMATIC PARTIAL COVERING INDEX；14,848,000 B |
| INV-2 | 生产 owner 在 closed 状态前 fork 派生摘要；新 user 可使 cursor 越过 open assistant | step-finish 调度 | 内存对照：无 steer 保留 ref；有 steer 清 ref/cursor、next fromScratch=true |
| INV-3 | consumer select 大字段且在 union 外做 SQL ORDER BY | loadToolDiffMessages | 峰值边界 6,559 rows，76,196,079 B 临时写入 |

链条均为 origin（查询/调度）-> propagation（SQLite 自动索引/排序或合法
invalidation）-> manifestation（进程高写入）。不改下游 WAL 参数或失效语义。

实际红灯命令，cwd packages/opencode：

```powershell
pwsh -NoProfile -File D:/Temp/opencode/io-hotspot-feedback.ps1
```

本轮运行：review wrote=14,848,000/calls=3,625；summary wrote=76,196,079/
calls=18,604，exit=1（任一超过 1MB）。只读生产连接，temp_store 不强制内存，
主连接 cache_size=-64000。测量原生 GetProcessIoCounters，结果为逻辑写入，
不把它直接宣称为 SSD NAND 写入。

候选执行实验：连接改为 scoped Part CROSS JOIN Message + 原关联谓词，16 页
同值同序，automatic index=0，14.848MB -> 0B，234ms -> 89ms。
摘要投影/排序候选：同一峰值边界 6,559 rows，0B 写入，519ms；候选仅内存
替换 module 内容，真实库保持 readonly。未把小样本等同生产全负载降幅。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 审查 SQL 工作量/证据 | reviewerEvidence | 返回同一 ReviewerEvidence | producer 决定选集与 join | 不让权限 service 猜 SQLite 执行策略 |
| 摘要启动时机 | Processor.process | 持久化完成后返回续轮结果 | 已有 cleanup 完成 assistant | 不让 SummaryCache 重建 Processor 状态机 |
| 数据投影及顺序 | loadToolDiffMessages | ToolDiffMessage 与 cursor | 只有此 consumer 不用正文 | 不修改通用 Part/Archive 接口 |
| cold 校验与历史失效 | ColdStorage/projector | 引用及恢复一致 | 既有 owner 已完整 | 保留并复用，不重写 |

## 10. Single Approved Primary-Path Design

### 审查

使用已安装 Drizzle SQLite 的 `.crossJoin(MessageTable)`；原
`eq(PartTable.message_id, MessageTable.id)` 移入同一 where。其余查询、排序、
预算、cold inspect 原样。仍是同一个 scoped Part -> Message 关系。

### 摘要时序

删除 step-finish 中提前 fork 的 summarize。把同一调用移到 process 的
ensuring(cleanup()) 及 toolAbort 收尾成功之后、结果分类之前。沿用
Effect.ignore/Effect.forkIn(scope)，不新增任务状态/队列/锁。
只在 `assistantMessage.finish` 已存在且 `assistantMessage.error` 不存在时调度；
现有异常/取消传播不因新位置吞掉或变成成功。初始 prompt step=1 摘要、
独立 Session.diff 以及真实历史变更的失效/重建保持原合同。

### 摘要查询

热行 select 的 data 使用 json_remove 移除
`$.state.input`、`$.state.output`、`$.state.metadata.output`，保留全部差异证据。
有 cold_ref 的行使用原始 data，不改变 legacy/pack 骨架和 integrity 校验。
保持全部定位字段、cold_ref/key/stats 和现有 inspect；删除 SQL 的整行 ORDER BY。
恢复后按 PartID 的 UTF-8 字节顺序排序再放入已按 Message tuple 排列的 byMessage。
不以 JS localeCompare 替代 BINARY，不改变持久行或对外 Part。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| scoped hot/cold Archive + inspect | current | primary-contract branch | yes | unchanged | preserve |
| hot-only small data / cold full skeleton | proposed | primary-contract branch | yes | projection condition only | preserve cold responsibility |
| process normal/error/interrupt | current | primary-contract branch | only normal | existing lifecycle | preserve |
| error-free finished-turn summary eligibility | proposed | primary-contract branch | derived work only | one existing-state condition | preserve failure semantics |
| fallback/config/cache/retry/diagnostic success | absent | forbidden fallback | no | 0% | reject |

新增诊断 surface 0%，新 alternate success path 0。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 提前 step-finish 摘要调度 | 早更新 UI | 常规完成后调用消除 open history 竞态 | processor.ts 旧 block |
| SQL 全行排序 | 保持 Part 顺序 | consumer byte-sort 不建大临时树 | summary-cache.ts orderBy |
| consumer 不使用的热正文投影 | 复用通用整行读取 | 在既有 select 缩窄，不另建读路径 | summary-cache.ts data |

真实历史变更重建、CAS 和 cold integrity 属于必要语义，均不删除。

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| REQ-1/INV-1 | reviewerEvidence | message-v2 join | 大 tool output + 小用户文本/QA；原值且实际 query plan 无自动覆盖索引 |
| REQ-2/INV-2 | Processor.process | processor 调度 | V1 模拟 tool 中途追加 user；摘要观察到已持久化 completed assistant 和完整 tool |
| REQ-3/INV-3 | sessions.diff/Summary | summary-cache projection/sort | 公共 diff、真实 SQL 传输数据量不随无关热 input/output 增长 |
| INV-4 | inspect + byMessage | 同一 summary query | 冷/热现有回归、回绕顺序、opaque seed 与 corruption |
| REQ-4/INV-6 | git diff | 3 production + <=3 tests | 增删预算、未添加 API/依赖/配置 |
| REQ-5/INV-5 | V1 TUI pipeline | 无路由变化 | RuntimeFlags experimentalEventSystem=false fixture |
| REQ-6 | policy lifecycle | 本 plan/隔离 index | 审计 verdict、验证、hooks、commit/status |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| CROSS JOIN + where 关联 | REQ-1 | 自动索引成本实测 | innerJoin 可被 SQLite 反向规划 |
| 完成后发起同一摘要 | REQ-2 | open -> cursor -> closed 复现 | 原调用点早于持久完成 |
| 热 consumer 小投影 | REQ-3 | ToolDiffs 从不读 input/output | 现有完整 select 搬运不需要的内容 |
| consumer BINARY byte-sort | REQ-3/INV-4 | SQL sort spill；独立同序对照 | union 外 ORDER BY 排序整行，不能复用 Part 的物理索引顺序 |

没有新生产模块、public API、helper、cache、setting 或依赖。

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| packages/opencode/src/session/message-v2.ts | modify | reviewer join 顺序及关联谓词 | 5-10 增删 |
| packages/opencode/src/session/processor.ts | modify | 移除早调用，完成后发起 | 18-30 增删 |
| packages/opencode/src/session/summary-cache.ts | modify | 热字段投影，删除 SQL sort，byte-sort | 12-25 增删 |
| packages/opencode/test/permission/reviewer-service.test.ts | modify | 原证据 fixture 增加原生 query-plan 成本回归 | 25-55 增删 |
| packages/opencode/test/session/processor-effect.test.ts | modify | V1 closed-summary 时序回归 | 65-100 增删 |
| packages/opencode/test/storage/cold.test.ts | modify | 真实摘要投影字节成本和顺序/结果回归 | 35-65 增删 |
| docs/plans/v1-query-write-amplification.md | add | 唯一 canonical plan 及审计记录 | documentation |

不得夹带当前同文件的后台压缩修改，实施前保存 index/tree/diff 作为归属基线。

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 真实 reviewerEvidence 选集正确且 SQL 不构建大自动索引 | 原 join 计划自动覆盖大正文 | crossJoin + same predicate | hidden/QA/预算/冷数据 |
| 2 | V1 Processor 完成后摘要观察同一 assistant 已 closed，工具/steer 均保存 | baseline 摘要早于 cleanup | 同一调用后移 | async scope、error/abort、工具终态 |
| 3 | public sessions.diff 的查询不把热 input/output 搬运到 JS，顺序和 diff 一致 | baseline select 全字段 | 投影/byte-sort | id 回绕、冷 inspect、累计语义 |

测试 seam 为现有 ReviewerEvidence、Processor.process、sessions.diff；不导出 private
函数，不写 source-text 测试，不以调用次数证明优化。性能断言采用现有 fixture 中的原生
SQLite query-plan/实际 returned-row 字节计量，spy 只观察真实语句，保持原生执行及结果。
Plan approval 同时确立上述 test seams。使用 Deferred/公开持久化完成信号，无时序 sleep。
每片先 red 再只实施对应行为；新增断言须在固定 baseline 可失败。

## 17. Comments

必要时以中文简述 CROSS JOIN 防止大自动索引、热投影不破坏冷骨架、BINARY sort
保证 Part 顺序，以及 completed 之后才能启动摘要。无历史号或复述代码注释。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| pwsh -NoProfile -File D:/Temp/opencode/io-hotspot-feedback.ps1 | packages/opencode | 原始成本反馈 red -> green；真实库 readonly |
| bun test test/permission/reviewer-service.test.ts --timeout 30000 | packages/opencode | 真实证据、QA、hidden、模型审查与成本 |
| bun test test/session/processor-effect.test.ts --timeout 30000 | packages/opencode | 正常、error、retry、abort、V1 时序 |
| bun test test/storage/cold.test.ts test/session/summary-tool-diff.test.ts --timeout 30000 | packages/opencode | cold/summary 全范围 |
| bun test test/session/messages-pagination.test.ts test/session/snapshot-tool-race.test.ts --timeout 30000 | packages/opencode | 直接消息读取及 snapshot/task 生命周期 |
| bun typecheck | packages/opencode | 包内类型检查 |
| bun run script/guard/check.ts --help；按当前入口选 changed/staged files | root | 仓库机械规则，正常 hooks 仍执行 |
| git diff --check；git diff --numstat；git diff --cached；git log --oneline -10 | root | 预算、归属与最终提交准备 |

执行期间若共享文件漂移，重读并按材料性决定是否重审；不得丢弃其他任务改动。
若全量检查存在无关基线失败，记录原失败并做隔离复核，不修改不相关路径。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 plan / 0 production | 复用既有 owner |
| Files modified | 3 production / 3 tests | 上限 4 / 6 |
| Files deleted | 0 | 删除旧 block，不新增文件层 |
| Production lines | 35-65 增删，硬上限 160 | 移调用、换 join、窄投影 |
| Test lines | 125-220 增删，硬上限 240 | 复用 fixture |
| Generated lines | 0 | 无公开协议变更 |

## 20. Real Risks and Open Decisions

- SQL planner 可能随数据形态变化；保留固定 workload 回归及真实库原始反馈。
- 冷包恢复需要原始 skeleton，不能把热投影应用到 cold_ref 行。
- Byte 顺序和 message chronology 分别由不同 owner 保证，避免 localeCompare。
- 后移调度必须处于原 Scope 且不在取消/error 后启动新的任务。
- 共享 dirty 文件提交已获得临时 index 精确 hunk 授权；不包含其他任务代码。

### Open Decisions Requiring the User

None。共享提交归属已经明确授权，产品行为维持既有合同。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| Prompt Window Proof 大字段 SQL 排序 | 调查只读 replay | 长窗口可能仍有临时写入 | before R1 |
| 正常 Event/Part WAL 写放大 | 两分钟 41.43MB WAL | 原有索引/事件持久化 | before R1 |
| 显式历史变更或外部读取提前推进 cursor | 现有 SummaryCache.load/失效路径 | 合法重建仍可能发生；本任务消除常规 Processor 的提前调度 | before R1 |

### Rejected Speculation

不为未来未知 caller 新建 Snapshot/summary scheduler；不以日志历史大小解释当前峰值；
不以未观察的恶意内部 Part 作为新增 guard 理由。已有 corruption 合同继续验证。

## 21. Audit Contract

独立 adversarial-auditor 自行加载 skill/policy，以本文件和固定 HEAD 为证据，
每轮覆盖全部原始三项需求、接口/producer/consumer/实际差异，不接受 builder 自评。
最多 6 轮方案审计、3 轮实现审计；阻塞修订同一 plan 并清空 approval。
无 clean exact-revision plan verdict 不实施，无 clean implementation verdict 不提交。

## 22. Revision Delta and Plan Audit Record

R1 为首次完整方案，未实施本任务 production/tests。

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | none | none | APPROVE | ses_d530cb8c3ffe4HcGPPxnZfWEbV |

独立方案审计原文：

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

保留计划第 20 节已有边界：显式历史修改、外部读取提前推进 cursor，以及其他 WAL 写放大。本次只调整常规 Processor 的摘要启动时机；这些路径在固定 baseline 中已存在，不扩成本轮新增要求。

## Rejected speculation

- 不要求新增摘要调度器、锁、缓存或状态机。现有 Processor cleanup 已拥有工具终态和助手完成态的持久化顺序。
- 不要求修改通用 Archive/Part 接口。摘要消费者可以在自己的查询中缩窄热行投影，同时保留冷行完整性检查。
- 不把 SDK 导入路径中的 `v2` 当作 SessionV2 执行引擎。当前 HTTP handler 实际调用 V1 SessionPrompt、SessionSummary 和 Session 服务。

## Requirement and traceability coverage

| 需求 | 独立核对结果 |
|---|---|
| **P0：审查 SQL 连接顺序** | 当前查询从 scoped Archive relation 与 Message 做 inner join；计划改为 CROSS JOIN，并把相同关联条件移入 where，保留证据筛选、排序、分页和预算。直接修复查询 owner，未改变权限语义。见 `packages/opencode/src/session/message-v2.ts:373`、`:394`、`:397`。 |
| **P0：摘要与助手完成时序** | 当前摘要在 step-finish 发起，工具收尾及助手 completed 提交发生在之后的 cleanup。计划把原调用移到 cleanup 成功之后，修复首次错误调度点。见 `packages/opencode/src/session/processor.ts:958`、`:1088`、`:1119`、`:1339`。 |
| **P1：摘要字段和排序** | 当前查询返回完整 Part data，并在 SQL 中排序；归并消费者只需要 completed Tool metadata。计划删去无关热字段、保留冷骨架和 inspect，并按 UTF-8 字节排序恢复 Part 顺序。见 `packages/opencode/src/session/summary-cache.ts:187`、`:203`、`:206`、`:216`，`packages/core/src/session/tool-diffs.ts:16`。 |
| **冷数据及历史失效合同** | 计划保留 cold_ref/key/stats、inspect、CAS、opaque seed 和历史失效。冷行完整性检查与完成态失效均有实际 owner。见 `packages/core/src/storage/cold-store.ts:1517`、`:1575`，`packages/core/src/session/projector.ts:475`、`:489`。 |
| **Ponytail、接口及预算** | 计划限定 3 个生产文件、3 个测试文件；估算低于生产 160 行、测试 240 行上限。没有新增公共接口、配置、依赖或服务；实际预算留待实现 diff 核验。 |
| **TUI/V1 与验证流程** | 已核对 TUI SDK、HTTP handler、V1 Processor 测试装配。三个 TDD slice 分别覆盖真实查询工作量、持久化完成顺序和返回行字节成本，均针对固定 baseline 的原始行为。见 `packages/tui/src/context/sdk.tsx:45`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:13`、`packages/opencode/test/session/processor-effect.test.ts:237`。 |

固定 baseline 已由只读 Git 检查确认：

`5e9dbf2b81c87d7399f32c863ca823b91a41c1ba`

当前共享工作树中的后台压缩和 Kettu 修改与本任务的预定改动分开处理；本轮未把它们当作本任务已实施内容。

## Primary-path and fallback verdict

**通过。** 三项调整分别落在现有查询、Processor 生命周期和摘要消费者这三个责任 owner 内。热/冷分支继续遵守同一数据合同；原有 inspect、失效和 CAS 保留，没有新增备用成功路径。

设计符合最小改动方向：移动原调用、替换连接形式、缩窄现有 select 并移除大行 SQL 排序。无需增加流程层或跨模块协调机制。

## Release verdict

**APPROVE — 仅适用于 `docs/plans/v1-query-write-amplification.md` 的 R1。**

这是完整原始范围的方案审批。primary 可仅记录本次 verdict，并按 policy 将 R1 标为 approved；任何实质性设计变更均须递增 revision 后重审。

本轮执行限于只读 Git 检查及直接源码、测试、脚本和已有记录审阅；性能数字未独立重跑。实现放行仍须完成 baseline red/green、原成本反馈复测、包内检查、独立实现审计及正常 hooks。
```

## 23. Implementation Evidence

### Actual Files and Diff

本任务补丁为 `D:/Temp/opencode/v1-query-task.patch`，仅含下列六个代码文件。
归属检查树 `92c382ab2cfe36ccc46d241d31ae921728007df9` 是开始实施前
`git write-tree` 得到的原共享 index，两个生产目标当时无 unstaged 变化。
固定原始 HEAD 仍为 `5e9dbf2b81c87d7399f32c863ca823b91a41c1ba`。
任务补丁已独立应用到该 HEAD 的临时 index，确认不依赖后台压缩或 Kettu hunks。

| File | Added | Removed | Total |
| --- | --- | --- | --- |
| src/session/message-v2.ts | 3 | 1 | 4 |
| src/session/processor.ts | 7 | 6 | 13 |
| src/session/summary-cache.ts | 7 | 5 | 12 |
| test/permission/reviewer-service.test.ts | 23 | 1 | 24 |
| test/session/processor-effect.test.ts | 59 | 1 | 60 |
| test/storage/cold.test.ts | 52 | 1 | 53 |

以上路径均相对 packages/opencode。生产 3 文件/29 行增删，测试 3 文件/137
行增删；无新增生产文件、接口、依赖、配置或 migration。文档单独计算。

### Red-Green Test Evidence

1. `bun test test/permission/reviewer-service.test.ts -t "returns full-history" --timeout 30000`：
   red 为六个 AUTOMATIC PARTIAL COVERING INDEX；原文本和 hidden 断言已通过。
   仅修改 join 后，同一测试及 answered question 回归 2 pass。
2. `bun test test/session/processor-effect.test.ts -t "summarizes V1" --timeout 30000`：
   最终有效 red 为 `completed` 收到 undefined；真实工具和 steer 已执行。
   同一调用后移后，V1 摘要观察到 completed、completed Tool、steer，green。
   与 capture/error/abort 窄回归合计 7 pass。
3. `bun test test/storage/cold.test.ts -t "summarizes hot tools" --timeout 30000`：
   red 为实际返回字符串 1,769,925 B 超过 64KiB；public diff 已为正确 literal。
   投影和排序修复后 1 pass，4 expect；原工具正文保持逐字段相同。

夹具建立时曾有 Layer replacement 缺 Session dependency 及 reply.tool 错误参数，
均在生产时序修改前修正；不把这些 setup failure 作为原始 red。
测试只脚本化 LLM 运输/观察 summary 服务，不替换 Session、工具持久化或 SQLite。
原生 prepare spy 保留 generic SQL 绑定及原生 values 执行，按实际返回字节计量。
类型检查发现 union completed 需 role narrowing、Deferred error 参数、
generic prepare 和 reduce 推断问题，已在同一测试内修正。

### Verification Commands and Results

最终 cwd 为 packages/opencode：

```text
bun typecheck
bun test test/permission/reviewer-service.test.ts test/session/processor-effect.test.ts test/storage/cold.test.ts test/session/summary-tool-diff.test.ts test/session/messages-pagination.test.ts test/session/snapshot-tool-race.test.ts --timeout 30000
```

最终结果：typecheck exit=0；205 pass、0 fail、910 expect，129.31 秒。
前一次完整回归也是 205 pass；其后测试类型/observer disposal 修正已由最终整组复跑覆盖。
reviewer 中打印的模拟 APICallError 是既有错误路径用例，测试结果为通过。

root 下 `bun run script/guard/check.ts . --files <六个完整路径逗号分隔>`：
6 文件、0 错误、0 提示。`git diff --check` 通过。
临时 index `D:/Temp/opencode/v1-query-task.index` 只含本任务六个文件和 plan；
`bun run script/guard/check.ts . --staged` 同样 0 错误、0 提示。
最初误用 guard 的 `--help` 导致全库检查超时；已改用脚本声明的 --files/--staged，
未将超时宣称为通过。首次文件 guard 报 observer 未使用和 reduce 泛型，
修正实际 observer 生命周期和数值映射后通过。正常 commit hooks 尚待最终提交执行。

实现审计第一轮读取原工具输出目录受限，按 auditor 允许的“提供原始命令输出”
路径复跑三组验证。完整未压缩 stdout/stderr 及 exit/timedOut 原值保存于
`D:/Temp/opencode/v1-query-verification.log`（直接由本次工具返回值生成）。
最新 typecheck + 六组回归为 205 pass / 0 fail / 910 expect / 143.61s；
guard 为 0 错误；原始 feedback exit=0、两样本写入均为 0。无生产或测试改动。

第一次正常提交在 commit-msg 阶段因 `added-line-length` 拒绝：
summary-cache.ts 新增行均值 68.16666666666667 > 65。pre-commit 的
frozen install 已通过，未跳过任何 hook。仅把该文件 `.mapWith` 链式调用另起一行，
SQL 和执行行为不变；生产预算由 28 变为 29。此为 R1 设计内的格式 rework，
不是新路线或 material revision。最终补丁及原始复验输出更新后送第三轮完整实现审计。
最终格式复验原始输出：`D:/Temp/opencode/v1-query-final-verification.log`。
typecheck exit=0，两个关键用例 2 pass/0 fail；完整 `--staged --message
.git/COMMIT_EDITMSG` guard 为 0 错误/0 提示，预算 29/137；成本反馈 exit=0，
review/summary 写入字节和写调用仍均为 0。全部生产行为与第二轮审计相同。

### Original Feedback-Loop Result

同一 `pwsh -NoProfile -File D:/Temp/opencode/io-hotspot-feedback.ps1`，cwd
packages/opencode，exit 从 1 变为 0：

| Sample | Baseline write bytes | Final write bytes | Final write calls | Baseline ms | Final ms |
| --- | --- | --- | --- | --- | --- |
| reviewerEvidence | 14,848,000 | 0 | 0 | 255 | 162 |
| peak-boundary summary, 6,559 tools | 76,196,079 | 0 | 0 | 805 | 540 |

同一数据库、只读连接、同一 cost-origin probe。没有修改真实行、SQLite 参数、
持久数据格式或运行中 daemon。观测的是原生进程逻辑 I/O，未声称真实 SSD 或所有负载归零。

### Actual Secondary and Replacement Path Inventory

与第 11 节相同。热投影/cold 原骨架是同一 consumer 合同内的分支；
error/interrupt 继续由原 process 传播并 cleanup；派生摘要沿用 ignore/forkIn。
新增 alternate success/diagnostic/config/cache/状态机均为 0。
已删除 step-finish 的早期摘要调用、consumer 无关热字段搬运和 SQL 大行排序。

### Remaining Unverified Items

全负载 daemon A/B 和 Linux 性能 Profile 未运行；不据局部样本承诺整体 SSD 降幅。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | verification-pending | 隔离 index 文档待同步 | BLOCK | ses_d530cb8c3ffe4HcGPPxnZfWEbV |
| 2 | R1 | yes | none | none | APPROVE | ses_d530cb8c3ffe4HcGPPxnZfWEbV |
| 3 | R1 | yes | none | none | APPROVE | ses_d530cb8c3ffe4HcGPPxnZfWEbV |

第一轮实现审计原文：

```text
## Blocking findings

No blocking findings.

静态审查未发现代码阻塞缺陷；执行验证门禁仍待完成核验，当前不能放行。

## Non-blocking findings

临时 task index 中的计划为 433 行，工作树 canonical plan 已更新至 494 行。最终提交前须把验证记录及本轮审计结果同步到隔离 index；六个代码文件的任务 hunks 已核对一致。

## Follow-up

沿用 R1 已记录的范围：外部读取提前推进 cursor、显式历史修改和其他 WAL 写放大。当前实现保留这些路径的原有语义。

## Rejected speculation

不要求新增调度器、锁、缓存、重试或通用 Part 接口。当前改动均在已有责任 owner 内完成。

## Requirement and traceability coverage

| 范围 | 核对结果 |
|---|---|
| 审查 SQL | `message-v2.ts:373–395` 使用 CROSS JOIN，原关联谓词移入 where；筛选、排序、预算及 cold inspect 保留。测试通过真实 SQL 的 EXPLAIN 检查自动索引，原证据断言保留。 |
| 摘要时序 | `processor.ts:1333–1343` 在 cleanup 和 toolAbort 收尾之后调度；工具终态及助手 completed 已先持久化。错误和中断沿原生命周期传播。 |
| 摘要投影和排序 | `summary-cache.ts:193–212` 只裁剪热行无关字段，保留冷骨架和完整性校验；移除 SQL Part 排序后按 UTF-8 字节排序，再归入按 Message chronology 建立的 Map。 |
| 回归测试 | 三个测试分别观察真实查询计划、V1 持久化完成态、返回字节量及原工具正文保持，未削弱已有断言。 |
| 预算和归属 | 已用只读 Git 独立确认：生产 **3 文件／28 行增删**，测试 **3 文件／137 行增删**。隔离 index 仅含六个任务代码文件和计划，未夹带后台压缩或 Kettu hunks。 |
| 计划一致性 | 当前实现对应批准的 **R1**；所有任务 diff hunks 均能映射到批准设计。 |

## Primary-path and fallback verdict

**通过静态核验。** 原提前摘要调用已删除，查询直接在原 owner 修复；没有新增备用成功路径、接口、配置或状态机。冷数据检查、历史失效和 CAS 保留。

## Code quality verdict

源码及测试差异的静态质量核验通过，`git diff --cached --check` 通过。

canonical plan 第 23 节记录了测试、typecheck、guard 和成本复测结果；本轮尚未取得这些命令的原始执行结果。执行记录目录的读取被门禁拒绝，原因是实际指向仓库外的 `F:/Opencode/opencode`。因此，当前只能确认静态部分，不能确认机械验证门禁已经满足。

## Release verdict

**BLOCK — verification-pending。**

六文件测试、`bun typecheck`、guard 及成本反馈脚本的运行授权请求仍待确认。成本脚本会只读访问 `F:/Opencode/opencode/opencode.db`；也可提供可读取的原始命令输出供核验。完成该项后才能给出完整实现放行结论。
```

第二轮实现审计原文：

```text
## Blocking findings

No blocking findings.

上一轮的 `verification-pending` 已解除。本轮直接读取原始验证日志，并用 Git blob 核对确认六个代码、测试文件与上一轮一致；隔离 index 中的计划已同步到当前 canonical 内容。

## Non-blocking findings

无。上一轮文档同步项已解决，本轮未增加生产概念、分支、状态或文件。

## Follow-up

沿用 R1 已记录的外部读取提前推进 cursor、显式历史修改及其他 WAL 写放大。这些路径保持 baseline 语义，留在本任务之外。

## Rejected speculation

不要求新增调度器、锁、缓存、重试或通用 Part 接口。现有 owner 已承载三项修复，冷数据完整性检查和历史失效继续由原模块负责。

## Requirement and traceability coverage

| 需求 | 核验结果 |
|---|---|
| **P0：审查 SQL** | `packages/opencode/src/session/message-v2.ts:373–395` 固定 Part 驱动连接，保留关联条件、筛选、排序、预算和 cold inspect；对应测试保留原证据断言，并检查真实查询计划。 |
| **P0：摘要完成时序** | `packages/opencode/src/session/processor.ts:1333–1343` 在 cleanup、toolAbort 收尾后调度摘要；`test/session/processor-effect.test.ts:654–710` 通过 V1 装配观察持久化 completed、工具终态和 steer。 |
| **P1：摘要投影与排序** | `packages/opencode/src/session/summary-cache.ts:193–212` 缩窄热行投影、保留冷骨架，删除 SQL Part 排序并恢复 BINARY 等价顺序；测试核验实际传输字节量、公开 diff 和正文保持。 |
| **Ponytail、预算和接口** | 独立 Git 检查确认：生产 **3 文件／28 行增删**，测试 **3 文件／137 行增删**。未新增公共接口、配置、依赖或服务。 |
| **范围和提交归属** | 六个任务代码文件均对应批准的 R1；隔离 index 只含这六个文件及 canonical plan，未夹带后台压缩或 Kettu hunks。TUI/V1 路由保持。 |

## Primary-path and fallback verdict

**通过。** 三项修复均落在原责任 owner 内。提前摘要调用及大行 SQL 排序已删除，cold inspect、历史失效和 CAS 保留；没有新增备用成功路径或下游补偿结构。

## Code quality verdict

**通过。** 已直接核验 `D:/Temp/opencode/v1-query-verification.log`：

- CHECK 0：类型检查及六文件回归退出 **0**，未超时；**205 pass、0 fail、910 expect**。见日志第 1–6、216–219 行。
- CHECK 1：六文件 guard 退出 **0**，**0 错误、0 提示**。见第 222–227 行。
- CHECK 2：原成本反馈退出 **0**；review 与 6,559 条工具行的 summary 样本均为 **0 写入字节、0 写调用**。见第 230–234 行。
- 隔离 index 的 `git diff --cached --check` 通过。

本轮没有修改实现、测试、计划或 Git index。

## Release verdict

**APPROVE — 仅适用于批准计划 R1 和本轮核验的六文件任务 diff。**

primary 可记录本轮完整 verdict，进入 `verified`，随后执行正常 hooks 和已授权的中文多行隔离提交。提交仍是后续步骤。

本轮依据原始日志核验执行结果，未另行复跑。性能结论限于已测样本；全负载 daemon A/B 和 Linux Profile 仍未运行。
```

第三轮实现审计原文：

```text
## Blocking findings

No blocking findings.

本轮覆盖原始三项需求、六个任务代码文件及相关执行路径。Git blob 对照确认：相较第二轮，代码差异仅为 `summary-cache.ts` 的 `.mapWith(PartTable.data)` 换行；SQL 文本、执行顺序和返回语义保持一致。

## Non-blocking findings

无。canonical plan 的变化限于预算、验证及审计记录，批准设计仍为 R1；工作树计划与隔离 index 内容一致。

## Follow-up

沿用 R1 已记录的外部读取提前推进 cursor、显式历史修改及其他 WAL 写放大，未扩入本次修改。

## Rejected speculation

此次格式返工无需增加状态、分支、接口或调度机制，也无需变更 R1 的行为设计。

## Requirement and traceability coverage

| 需求 | 最终核验 |
|---|---|
| **P0：审查 SQL** | `packages/opencode/src/session/message-v2.ts:373–395` 的连接修复及证据筛选、排序、预算保持；对应测试内容与第二轮一致。 |
| **P0：摘要完成时序** | `packages/opencode/src/session/processor.ts:1333–1343` 继续在 cleanup 成功后调度摘要；错误、中断和工具收尾路径保持。 |
| **P1：摘要投影与排序** | `packages/opencode/src/session/summary-cache.ts:193–213` 保持热行窄投影、冷骨架及完整性检查，继续使用 BINARY 等价排序；本轮只调整链式调用排版。 |
| **Ponytail、预算和归属** | 独立 Git 检查确认：生产 **3 文件／29 行增删**，测试 **3 文件／137 行增删**。隔离 index 仅含六个任务代码文件及计划。 |
| **TUI/V1、接口稳定** | 原 V1 路由和测试装配保持；没有新增公共接口、配置、依赖或备用路径。 |

## Primary-path and fallback verdict

**通过。** 三项修复继续位于原责任 owner 内。提前摘要调用和大行 SQL 排序已删除；cold inspect、历史失效及 CAS 保留，没有新增备用成功路径。

## Code quality verdict

**通过。** 已直接核验最终原始日志 `D:/Temp/opencode/v1-query-final-verification.log:1–35`：

- 类型检查退出 **0**；关键回归 **2 pass、0 fail、8 expect**，未超时。
- staged guard 退出 **0**，**0 错误、0 提示**。
- 成本反馈退出 **0**；review 和 6,559 条工具行的 summary 样本仍为 **0 写入字节、0 写调用**。
- 本轮只读 Git 检查中，隔离 index 的 `git diff --cached --check` 通过。

第二轮已核验的六文件完整回归为 **205 pass、0 fail、910 expect**；本轮格式差异未改变其覆盖的行为。

## Release verdict

**APPROVE — 仅适用于批准计划 R1 和本轮核验的最终任务 diff。**

primary 可记录本轮完整 verdict，进入 `verified`，随后重新执行全部正常 hooks，并完成已授权的中文多行隔离提交。提交步骤仍待完成。

本轮依据原始日志核验执行结果，未另行复跑；性能结论限于已测样本。
```
