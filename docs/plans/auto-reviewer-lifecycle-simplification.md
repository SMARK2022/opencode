# Canonical Implementation Plan: Auto Reviewer 局部解耦与等待修复

> Status: verified
>
> Revision: R1
>
> Approved revision: R1
>
> Audit mode: full-scope
>
> Requirement source: 本文件第 1 节引用的当前用户请求
>
> Implementation allowed: no
>
> Last updated: 2026-11-30

本文件是本任务唯一实施规格。用户已授权按批准的 R1 实施、完成独立实现审计并提交。
固定基线为 `4a160bef087afeb8261a0369ae1acee1215e9c68`。工作树已有 guard、compaction、配置和其他计划的修改，它们不属于本任务，必须保留。

## 1. Verbatim Requirement

> 所以针对这个逻辑流程你可以看一下，当前这整体的这个叠加路径里面，哪一些东西是可以被解偶拆分的，然后甚至能够把这个复杂度降下来的。我觉得当前可能是由于这个流程过多，复杂度过乱导致的，所以你可以看一下。嗯，我希望的是，就是整体，比如说我们引入了过多的一些复杂度啊，一些判断逻辑，按理来说能够通过更少的代码，更加抽象的逻辑，或者这个架构进行一个拆分，但要同时避免触碰，或者说避免完全地去修改、改动其他的，就是不是我们所构建的这套 Auto Reviewer 逻辑。对，所以你看一下，我整体的希望是你尽量去避免去增加新的复杂度，而是说把旧的这些复杂度去做一个整理，做一个适当的一个抽象啊，去修正，然后使得这个具体的这套逻辑能有更加清晰的这个逻辑体系。你看一下，按理来说应该怎么样进行克制且精准的这种调整，使得产生非常大的收益。

承接的明确约束是保留取证的线程隔离，避免把重扫描和冷数据解码重新搬回主线程。本任务承接已复现的 Auto Reviewer 等待故障，用户没有要求回滚功能。

2026-11-30 实施授权与预算补充原文：

> OK，那就这样，生产侧的我对你的限制是修改行数限制在220行以内，净增目标不超过，就是净增行数不超过30行。
>
> 保持逻辑精准精简，同时避免去新增很多逻辑。按理来讲，就是大部分内容就是去做替换，做相应的一些修改。然后避免去又引入各种各样的一些新的各种各样的一些状态机啊、逻辑事件啊等等一些东西。因为这样的话会把我们的这套逻辑生态搞得非常复杂。按理来讲，这些内容应该是有比较好的方案去直接让它去适配的，所以请注意这些内容。
>
> 既然当前的方案已经通过，那本身你现在已经通过了实质性审计的第一，就是第一和第二阶段，你按理来讲可以进入到实施阶段，因为你之前你自己都已经审计过了。
>
> - **目标终态**：<verified-implementation-and-commit>

该补充授权进入实施并设定与原路线兼容的硬预算，不改变 R1 的行为、接口、文件范围或修复路径。完整终态按本轮用户 GOAL 合同执行：独立实现审计通过、验证完成、仅提交本任务路径。

安装与锁文件要求补充原文：

> 我授权你为了本次内容进行的安装。同时 BUN lock 你尽量避免去完全依赖于手动改动，因为按照我的理解，BUN lock 是根据 packages 去生成的，所以你要让现在内容持久的话，你就去修改 packages。要不然的话，你在 BUN lock 里面如果改动的话，我觉得它可能放到远端之后它就会有 bug。而且你加了注释，本身我们 pre-push 什么也会报错，就是你在对应的本地在 BUN lock 里面去。

依赖修复通过根 package.json 已声明的 patchedDependencies 持久化；只运行 Bun 安装流程，未手改 bun.lock 或向其中添加注释。

## 2. Explicit Non-Goals

- 不重写 SessionProcessor、Session、EventV2、存储、Daemon、TUI 或通用工具执行。
- 不合并 V1 与 Core V2 Reviewer，不迁移其协议或持久化格式。
- 不增加 Reviewer 状态枚举、配置、后台协调器、队列、缓存、服务层或消息表。
- 不移除取证 Worker，不调整 0..2 容量、单槽并发 1 或 30 秒 TTL，不引入每次请求新建线程的替代路径。
- 不改变权限分类、授权证据、模型选择、provider hooks、OAuth、解析兼容、三次尝试及人工回退策略。
- 不把决策工具 completed 当作整个 review 成功，不提前截断模型流。
- 不通过增加总超时、轮询、重试、强制放行或 fire-and-forget 写入处理池故障。
- 不修改线上进程、数据库或发布安装。

唯一必要的通用改动是现有 Effect 依赖补丁中的资源归还通知修复。它只修复已复现的资源所有者错误，不修改 Pool 接口、伸缩策略或取消屏蔽语义。仓库生产代码中目前只有 Reviewer EvidenceReader 直接使用 `Pool.makeWithTTL/get/invalidate`。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| 根 `AGENTS.md` | 少量深接口、复用现有实现、包目录运行测试和 typecheck；不扩大共享运行时职责 |
| `packages/opencode/AGENTS.md` | Effect 服务、显式依赖注入、保留模块自身导出方式 |
| `packages/opencode/test/AGENTS.md` | `testEffect`、真实持久化夹具、显式就绪信号和 scoped 清理 |
| `CONTEXT.md:259-270,338` | Permission、Session 执行状态和界面 Status 是不同职责 |
| `docs/adr/README.md` | 当前 ADR 索引没有约束 Reviewer 的额外架构决策 |
| `.opencode/policy/first-principles-engineering.md` | 修复原因所在模块；零新增备用成功路径；前向和反向追踪 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `packages/opencode/src/permission/reviewer/service.ts` 全部相关编排、流事件及关闭函数 | 本轮重构的主要范围 | observed |
| `packages/opencode/src/session/message-v2.ts:543-599,635-689,1095-1163,1295-1365,1537-1556` | Worker 池、消息窗口、精确读取与解码的差异 | observed |
| `node_modules/effect/src/Pool.ts:429-487,562-638,688-703` 及对应 `dist/Pool.js` | 归还遗漏通知；扩容提前退出；使用率 TTL 无法自行解除等待 | observed |
| `patches/effect@4.0.0-beta.83.patch`、根 `package.json` | 已存在依赖补丁机制；当前补丁没有修改 Pool | observed |
| `packages/core/src/storage/cold-codec.ts:667-728` | pending/running Tool 不可归档，只有 terminal Tool 外移字段 | contracted |
| `packages/core/src/storage/cold-storage.ts:213-232` | Part replacement 清理 cold_ref/key/stats | contracted |
| `packages/core/src/storage/cold-store.ts:1613-1665` | 冷恢复接口、批量 Worker 解码与 hot row 直通 | observed |
| `packages/core/src/database/database.ts:86-99` | 同步短预约与只读连接的所属关系 | contracted |
| `packages/core/src/session/sql.ts:196-250`、`projector.ts:462-484,544-575` | Part/Message 身份、可见性、upsert 与 cold-aware replacement | observed |
| `packages/opencode/src/session/session.ts:644-664,677-700` | 状态写入继续经 Session/Event 投影；不直接写 SQL | observed |
| `packages/core/src/permission/auto.ts:93-137` | review 返回才进入权限策略验证；显示记录不授予权限 | contracted |
| `packages/opencode/src/permission/index.ts:175-246` | auto 路由、事件、缓存消费者 | observed |
| `packages/opencode/src/session/tools.ts:166-180`、`processor.ts:1044-1128` | 取消传播与两秒显示收尾；不改这些共享模块 | observed |
| `packages/core/src/permission/reviewer.ts` | V2 独立实现，作为不扩大本轮范围的证据 | observed |
| `packages/core/src/config/auto-review.ts`、Reviewer prompt/schema/transcript | 既有超时、策略与证据合同 | contracted |
| `packages/opencode/test/permission/reviewer-service.test.ts`、`reviewer-prompt.test.ts` | 基线 55 项通过；已覆盖 completed winner、取消、写失败、provider 协议 | observed |
| `packages/opencode/test/session/prompt.test.ts` 中 Auto Reviewer 测试 | 真实调用方的重试、回退与取消合同；只运行，不修改 | contracted |
| 当前对话中的隔离实验，详见第 18 节 | 公共接口红测、候选修复对照、定点读取成本 | observed |
| 前序 SSH 只读取证 | 远端运行构建含同一 Pool 实现；历史请求与取消时序相符；未取得历史 fiber 内存快照 | observed |

## 5. Current Behavior

```text
PermissionAuto.evaluate
  -> Reviewer.review
  -> 创建/复用审计子会话
  -> updateToolAutoReview：读取最近 50 条消息找一个已知 Tool
  -> EvidenceReader：Pool.get -> Worker 取证 -> 归还槽位
  -> 近期消息窗口 / prompt
  -> runReviewerAttempt：记录请求
  -> runReviewerAgent：创建和结束助手消息
  -> runReviewerStream：provider 请求、协议解析和流记录
  -> 父工具状态更新 -> ReviewDecision -> 权限策略校验
```

协议重试隐藏从最近 100 条子会话消息中重新搜索本次 request/assistant。两个身份实际都在本次 attempt 中创建并被持有。

流退出存在 `onInterrupt`、`tapError`、`ensuring` 和成功后的显式清理，并维护 `streamInterrupted`。底层关闭动作已经统一到 `closeOpenReviewerTools`；不需要再造一套状态机。外层助手关闭与内层每个 provider stream 的关闭时机不同，不能直接合并掉。

Worker 只承担证据读取；共享审计子会话不是独立执行代理。网络等待不占用主线程执行时间；同步重扫描、解压和大对象恢复才是本轮需要避免扩大的工作。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 两条同父会话并发送审 | 并行工具调用 | 独立 reviewID，共享子会话可用 | EvidenceReader -> Pool | Effect Pool | observed |
| A 归还先于 B 的扩容执行 | Effect 默认调度器 | acquisition 和归还均正常结束 | Pool.get 的资源等待 | Effect Pool | observed |
| 父消息被 50 条新消息挤出窗口 | 长时间评审期间的消息追加 | binding 已携带 sessionID/messageID/callID | updateToolAutoReview | Reviewer | reachable，夹具 observed |
| 同一父消息有冷的 sibling Parts | 存储归档 / 已有历史 | 目标 pending/running Tool 本身为 hot | 当前窗口 hydrate 后才选择 Tool | Reviewer 选择范围 | reachable |
| 失败 attempt 被 100 条新消息挤出窗口 | 共享子会话的并发请求 | 本 attempt 持有 request 和 assistant 身份 | hideReviewerProtocolAttempt | Reviewer attempt | reachable |
| 请求隐藏、移除或 parent 绑定失效 | 既有撤回 / 取消 / 删除 | 普通可见性规则与 terminal guards | 展示更新、隐藏记录 | Reviewer | contracted |
| first terminal write 失败 | 已有失败注入测试 | 原失败不能变成允许 | stream/assistant 关闭 | Reviewer | observed |
| provider 错误、协议错误、超时、取消 | 模型边界和用户中断 | 原有分类与重试合同 | Reviewer attempt/stream | Reviewer | contracted |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | 可用槽位归还后，等待者能够取得它，不依赖额外请求或计时器 | 已复现的等待 | 第 18.1 节红测 |
| INV-02 | 取证继续在线程外，容量、TTL、失败淘汰和只读数据库语义不变 | 用户要求、EvidenceReader | 文件库 Worker 实验；补充池公共接口回归 |
| INV-03 | 展示更新只读取绑定的可见 Tool；其存在性不受近期历史窗口长度影响 | ReviewInput binding、用户降复杂度要求 | 新增超过 50 条消息行为回归 |
| INV-04 | 当前 attempt 只隐藏自己拥有的可见 request/assistant，保留最新 usage/error/completed | 已有协议重试合同 | 现有协议测试；新增超过 100 条消息回归 |
| INV-05 | completed/error Tool 不被 cleanup 降级；首次写失败仍有原有再次清理机会 | 现有终态关闭合同 | reviewer-service 的 closure/timeout/write-fail 测试 |
| INV-06 | stream 关闭先于重发，助手终态写入先闭 open tools；取消不能授予权限 | 既有流和助手的两个生命周期 | reviewer-service 与 prompt 的取消/重试测试 |
| INV-07 | 权限、模型、证据、持久化 schema、UI metadata 和既有兼容语义不变 | 用户限制改动范围 | reviewer/service/prompt 全套相关测试 |
| INV-08 | 不新增业务状态、调度器或通用框架；不修改共享 Session/Event/Storage/Processor 实现 | 当前用户原话 | 实施 diff 全范围审查 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | 归还将 item 放入 available，却未打开 availableLatch；异步 resize 随后发现 active >= target 直接返回 | Effect Pool 的 lease return | 基线 100/100 停住；同位置补通知后 100/100 返回 |
| INV-03 | 明确身份被转换成最近 50 条历史查询；再从已截断结果找目标 | updateToolAutoReview | 60 条新消息夹具中恢复 50 条、100 万字符，目标仍丢失 |
| INV-04 | 已拥有的 request/assistant 被丢到历史窗口中重新发现 | runReviewerAttempt/runReviewerAgent/hideReviewerProtocolAttempt | 源码中的身份生产点与 100 条查询消费点 |
| INV-08 | 同一 stream 的退出原因通过三个 handler 和可变标志重复表达 | runReviewerStream | 多个调用都落到同一 closeOpenReviewerTools，存在可消除的分派重复 |

因果链：Pool 归还漏通知（origin）-> B 卡在 Pool.get（propagation）-> 尚无评审输入，父工具持续 reviewing（manifestation）。超时或 UI 兜底不是该原因的修复。

结构问题的原因分别是重新发现已知身份、重复退出分派；本轮直接删除这些工作。保留确有独立语义的两个 cleanup 边界，不把它们误当重复实现。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 池可用资源唤醒 | Effect Pool | get 能在资源可用时继续 | 归还与等待同属资源池 | Reviewer 轮询或重试会遮盖所有者错误 |
| 取证隔离 | 现有 EvidenceReader | Session ID -> 完整证据或失败 | 已封装 Worker、只读连接与 scoped 租约 | Reviewer 不再新增线程管理 |
| 父工具展示选择 | Reviewer.updateToolAutoReview | 只更新本次 binding | 输入和更新政策由 Reviewer 持有 | 不需要扩张 Session 通用接口 |
| 协议重试隐藏 | runReviewerAgent 所属 attempt | 只处理本次拥有的消息 | 两个消息对象都在此产生 | 不需要从共享历史重建关联 |
| stream 内关闭 | runReviewerStream | 每次 provider incarnation 都关闭自己的 open tools | provider 重试可能复用助手消息 | 不能仅在整个助手结束时关闭 |
| 助手终态 | runReviewerAgent | 助手结束前完成原工具关闭保障 | 跨多次 stream/协商的消息生命周期 | 不能随每次内部重试提前结束 |
| 决策授权 | 原 PermissionAuto | schema 与语义检查后的决定 | 权限策略唯一所有者 | 审计/UI 完成不是替代授权通道 |

## 10. Single Approved Primary-Path Design

本节定义待审路线；只有页首批准字段记录独立批准后才允许实施。

### 10.1 修复资源归还通知

在现有 `patches/effect@4.0.0-beta.83.patch` 添加对 `src/Pool.ts` 和 `dist/Pool.js` 的对应小 hunk：正常 lease finalizer 将 item 加入 available 后，立即调用 `availableLatch.openUnsafe()`，然后执行既有 semaphore.release。

保持 invalidated 分支、容量计算、resize、TTL、acquire/release 顺序、屏蔽取消区域和公开接口不变。不增加 timer、第二个 semaphore 或 Reviewer 局部补偿。更新锁文件中既有 patched dependency 的校验信息，保持 Effect 版本不变。

### 10.2 父工具展示直接选择目标 Part

`updateToolAutoReview` 不再调用 `session.messages(limit: 50)`。在该函数中复用已捕获的 Database，执行一次短 `Database.withSync`：

1. 使用 PartTable 与 MessageTable 的热行，限定 `sessionID`、`messageID`、tool type 和 `callID`，检查 parent 和 Part 均可见。
2. 按 Part ID 排序，取第一个匹配项。**先选第一个，再检查 pending/running**，保持原 `.find()` 后检查状态的顺序，不新增 duplicate-callID 语义。
3. terminal 项直接返回。仅对已捕获的 pending/running 行调用现有 `MessageV2.decodePartRow(sync, row)`；不再次查库，不读取 sibling Parts。
4. 退出短数据库预约，再沿原 `session.updatePart` 发布。保留原 input 优先级、metadata 合并、start time、迟到 aborted 保护与 best-effort catches。

使用与现有正常可见性一致的空 hidden 判定；不打开 includeHidden，不重建隐藏行。查询只读取 target Part 和 parent 的身份/可见性，不恢复 parent Message 正文。

open Tool 为 hot 是存储生产者的既有保证；不为这个内部保证增加新的冷态兜底或损坏恢复。原始 getter `MessageV2.get` 会同步恢复冷 sibling，不能作为此优化的替代实现。

此项的有意行为修复是：仍存在且可见的旧绑定不再受 50 条窗口限制。其余写入合同保持。

### 10.3 失败 attempt 使用已经拥有的身份

`recordReviewerRequest` 返回的 User 与 `runReviewerAgent` 持有的最新 Assistant 构成该 attempt 的记录身份。

- 将私有 `runReviewerAgent` 的 `parentID` 入参改为已有 request 对象，并传递已有的 `hideProtocolFailure` 选择。它仍由 runReviewerAttempt 决定，不新增业务标志。
- 把协议错误隐藏调用放到 agent 的现有 `tapError` 关闭流程中：先 closeMessageTools，再写 assistant error/completed，随后按原协议谓词与初次尝试规则隐藏。
- `hideReviewerProtocolAttempt` 接收当前 request/assistant 对象。只做一次这两个 ID 的热行存在性、session 和可见性检查，随后按原顺序 update request、update assistant，使用同一个 hidden 时间和 reason。
- 使用 stream 完成错误处理后的 assistant 对象，保留原地更新的 usage、cost、error、finish 和 completed。已经删除或隐藏的记录跳过，避免 upsert 重新生成它们。
- 保留原 `Effect.ignore` 语义，不新增错误转成功，不扩大 defect 吞并。
- 删除原 `sessions.messages(limit: 100)`、request/parentID 历史查找，以及 runReviewerAttempt 外层重复的隐藏分派。

不把 retry 成功记录隐藏，不改变 timeout/provider/cancel 的可见性；不把 shared child 最后一个助手当成当前 attempt。

### 10.4 只合并 stream 的退出分派

保留 `runReviewerStream` 与 `runReviewerAgent` 两个现有层次，在原文件内完成，不增加生产模块。

- 删除 `streamInterrupted` 可变标志。
- 将 Stream.runForEach 上的 `onInterrupt`、`tapError`、`ensuring` 合成一个 `Effect.onExit`，从该次 `Exit` 的 interrupt cause 选择 aborted/incomplete 文案及 marker。
- 成功 Exit 执行原第一遍 `safeFinalize`，成功流后原显式第二遍清理继续保留在原位置。
- 失败 Exit 执行 `safeFinalize` 并用 ensuring 保留第二遍清理机会；defect 退出也走这个统一失败分派。它只重试关闭，不重试评审或生成授权。
- `runReviewerAgent` 的最终工具关闭保障保持，不提早关闭助手；保留 known IDs 与 durable IDs 的并集、逐 Part 重读和 terminal winner。
- 保留 abort-before-iterator.return 的顺序，provider retry 与 tool-choice 协商继续位于原边界。

该项减少的是分派与标志，不声称减少所有扫描。当前 durable scan 会捕获异常后返回空集，因此不能把“函数返回”视为完整清理成功，再贸然删除恢复遍数。本轮不改这个既有合同，也不新增 cleanup-success 缓存。

### 10.5 调整后的主线

```text
review(request)
  -> 既有取证接口（Worker 池正确交付）
  -> 既有 attempt 编排
  -> stream 执行与协议解析
  -> 明确的 stream 关闭 / assistant 关闭
  -> 按已知身份更新审计与父 Tool
  -> 原权限决定返回
```

新业务状态、配置、运行时服务、备用成功路径和生产文件数均为零。V1/V2 共享化、流记录拆成通用框架和异步持久化均不在此路线中。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 正常模型决定 | current | primary-contract branch | yes | 主路径 | preserve |
| 无 session 的非持久化评审 | current | primary-contract branch | yes | 原有 | preserve |
| JSON 文本决定兼容 | current | existing compatibility | yes，仍校验 | 原有 | preserve |
| tool_choice 窄 400 协商、provider retry | current | existing compatibility | yes | 原有 | preserve |
| 协议/超时最多三次尝试 | current | primary-contract branch | yes | 原有 | preserve |
| 失败转 user/deny | current | existing compatibility | 不伪造模型允许 | 原有 | preserve |
| memory DB / 已有事务本地取证 | current | primary-contract branch | yes | 原有 | preserve |
| stale/hidden/terminal 展示 no-op | current | contracted pass-through | 不产生授权 | 原有 | preserve |
| cleanup 日志与第二遍关闭 | current | diagnostic / existing compatibility | no | 不增加新的诊断出口 | preserve |
| Pool 卡住后轮询/换池/强制放行 | rejected | forbidden fallback | yes | 0 | reject |

新增备用成功路径为 0；新增生产诊断路径为 0%，原有关闭日志保持原 owner。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 最近 50 条消息定位一个已知 Tool | 复用 Session.messages 并隐藏 DB 依赖 | Reviewer 本就持有 Database，身份完整且 open Tool 保持 hot | updateToolAutoReview |
| 最近 100 条消息定位本次 request/assistant | 从持久化历史找回父子关联 | attempt 已持有两者身份与完整最新对象 | hideReviewerProtocolAttempt 及外层调用 |
| streamInterrupted + 多重退出原因选择 | 分次补充取消/失败/成功关闭 | Exit 直接表达相同原因 | runReviewerStream 退出管道 |
| stream 与 assistant 的双关闭边界 | 保证重发前、助手终态前均完成关闭 | 两者职责仍不同 | preserve，不伪装成可删重复 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 | Pool lease return | 现有依赖补丁一处逻辑、src/dist 同步 | 归还抢在扩容之前，B 必须返回 |
| INV-02 | EvidenceReader + hot parent lookup | 池策略不变；仅选择 hot target | 容量/取消/TTL；冷 sibling 不参与展示读取 |
| INV-03 | 父 Tool 展示 | service.ts 定点读取 | 超过 50 条后仍更新；隐私/终态 guards 保持 |
| INV-04 | 协议失败隐藏 | service.ts attempt-owned pair | 超过 100 条仍只隐藏自己的 pair |
| INV-05/06 | 两层关闭 | service.ts Exit 分派 | 现有 pending/completed/timeout/write-failure 回归 |
| INV-07 | 原审核主线与策略 | 不改配置/协议/证据 | 现有 55 项 + prompt 集成回归 |
| INV-08 | 局部职责整理 | 生产不新增文件/状态；共享模块不改 | 文件清单与实现 diff 审查 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 归还时资源可用通知 | INV-01 | 100 次公共接口红测 | 当前只释放另一个 semaphore |
| 单 Tool 热行选择 | INV-02/03 | 50 条窗口遗漏且恢复 100 万字符 | 窗口不能表达已知精确身份；get 会同步解码 sibling |
| attempt-owned pair 的隐藏调用 | INV-04 | request/assistant 已由本次创建 | 历史窗口有截断且无须重新发现身份 |
| 一处 Exit 分派 | INV-05/06/08 | 原 handlers 都调用同一关闭实现 | 当前独立可变标志重复表达退出原因 |

无其他新增生产概念。存在性检查来自已有可见性/不重建删除记录的合同，不扩展成通用防御框架。

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility | Expected line delta |
| --- | --- | --- | --- |
| `patches/effect@4.0.0-beta.83.patch` | modify | src/dist 正常归还时补可用通知 | 补丁文本约 +20；实际执行语句各 +1 |
| `bun.lock` | modify | 既有补丁校验信息，保持版本 | 机械变更约 1-4 行 |
| `packages/opencode/src/permission/reviewer/service.ts` | modify | 两处定点身份处理；退出分派收敛 | 总改动约 100-180 行，目标净减少或持平 |
| `packages/opencode/test/permission/reviewer-pool.test.ts` | add | Pool 公共接口回归及 Reviewer 所用策略约束 | 约 100-160 行 |
| `packages/opencode/test/permission/reviewer-service.test.ts` | modify | 精确身份、visibility、协议隐藏行为；更新依赖真实查询的夹具 | 约 +150-230 行 |

不修改 `message-v2.ts`、Session/Processor/Event/ColdStorage、Core V2 Reviewer、TUI、配置及生成文件。不为满足估算而删除必要测试；超过预算先解释实际原因，不顺势增加职责。

## 16. TDD Behavior Slices

测试接口是现有 `Pool.get`/scoped lease 与 `PermissionReviewer.Service.review`；持久记录通过 Session 查询观察。后续实施按本方案批准的接口逐片推进。

| Order | Red behavior | Why baseline fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | A 归还先于 B resize 时 B 正常返回 | return 没发 available 通知 | 只补原归还位置通知 | 活性、容量、取消、回收 |
| 2 | 父消息之外追加超过 50 条仍记录该 Tool 的 review 结果 | 原窗口丢失目标 | 定点选择目标 hot Part | metadata/input/start-time 不变 |
| 3 | 协议失败前共享 child 追加超过 100 条消息，仍只隐藏本 attempt | 原窗口找不到 request/assistant | 使用拥有的消息对象与可见 ID 检查 | 协议重试与并发关联 |
| 4 | 收敛退出分派 | 行为保持型重构，不人为制造红测 | 现有 closure/timeout/write-failure 测试持续通过 | 原双边界与再次关闭保障 |

第 2/3 片使用已有真实 Session/projector/SQLite fixture，仅替换模型运输或需要控制的发布时序。保留当前 pending command、structured input、completed winner、first-error-write 等独立字面断言。不能为了适配直接读取而弱化旧断言或把真实查询重新 mock 成固定返回。

已有正确行为的 hidden/missing/wrong-session、取消、terminal guards 作为已有断言或本片回归夹具条件验证，不凭它们增加新的生产防御。池测试只观察 borrower 完成和资源使用，不断言私有集合；显式关闭 pool owner scope 后收齐 fiber，避免红测自身挂住。

## 17. Comments

- Pool 补丁解释归还时也必须通知，不能只依赖异步扩容。
- 定点选择解释 open Tool 保持 hot，以及 first-match 后检查状态的顺序。
- Exit 合并处保留“stream 重发前”和“助手终态前”两个关闭时机的理由。

其余逻辑使用函数名和测试表达。不向未修改代码添加历史说明，不记录本任务编号。

## 18. Verification

### 18.1 已执行的公共接口红测

工作目录 `packages/core`，PowerShell 命令如下；只用内存对象，退出前通过公开 scope 关闭池，不访问其私有状态。

```powershell
$probe = @'
import assert from "node:assert/strict"
import { Effect, Exit, Fiber, Pool, Scope } from "effect"
import { TestClock } from "effect/testing"
await Effect.runPromise(Effect.gen(function* () {
  const owner = yield* Scope.make()
  const pool = yield* Pool.makeWithTTL({ min: 0, max: 2, concurrency: 1, timeToLive: "30 seconds", acquire: Effect.succeed({}) }).pipe(Scope.provide(owner))
  const lease = yield* Scope.make()
  yield* Pool.get(pool).pipe(Scope.provide(lease))
  yield* Effect.yieldNow
  let completed = false
  const waiting = yield* Effect.scoped(Pool.get(pool)).pipe(Effect.tap(() => Effect.sync(() => { completed = true })), Effect.forkDetach({ startImmediately: true }))
  yield* Scope.close(lease, Exit.void)
  yield* Effect.yieldNow
  yield* Effect.yieldNow
  const observed = completed
  yield* Scope.close(owner, Exit.void)
  yield* Fiber.await(waiting)
  console.log(JSON.stringify({ borrower_completed_after_return: observed }))
  assert.equal(observed, true, "waiting borrower must receive the returned slot")
}).pipe(Effect.scoped, Effect.provide(TestClock.layer())))
'@
bun --no-env-file --no-install -e $probe
```

基线结果：`borrower_completed_after_return: false`，断言失败，exit 1。这是产品缺陷红测，不是缺依赖或测试超时。

### 18.2 方案阶段对照

- 通过专用 Read 工具取得当前 `dist/Pool.js`，在内存副本的正常归还分支增加一条 `availableLatch.openUnsafe()`，重定位 imports 后以 data URL 执行；没有修改 node_modules 或生产文件。
- 相同公共接口交错运行各 100 次：baseline `second_completed=0`；candidate `second_completed=100`；测试未读写私有池状态。
- 候选容量 2、第三个等待者取消、31 秒测试时钟后的 TTL 释放和重新借用全部通过。
- 上述实验执行入口为 `bun --no-env-file --no-install -e $probe`，源码为当前 Pool 模块加上述唯一语义变化；调用记录环境 `env_22b0b0c14001aa77qqqlLhhTbw`。第一版长命令遇到 Windows 命令长度限制；压缩副本后完成。测试中误读 Fiber.interrupt 返回值的问题已改为 Fiber.await，重新通过。
- 真实内存数据库中播种旧父 Tool 和 60 条后续消息，每条后续正文 20,000 字符。当前 page(50) 返回 50 条、1,000,000 正文字符，父目标不存在；候选热行查询返回 1 个目标 Part，metadata 保留，未选择冷 payload。这是工作量测量，不外推成生产耗时倍数。
- 当前 `bun test --timeout 30000 ./test/permission/reviewer-service.test.ts ./test/permission/reviewer-prompt.test.ts`：55 pass，0 fail，264 assertions。输出中的 HTTP 400 是既有运输夹具，不是真实网络请求。
- 退出分派为保持行为的重构，以现有真实生命周期回归作为实施门槛，不声称已执行尚未写入的完整重构。

### 18.3 实施验收命令

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun test --timeout 30000 ./test/permission/reviewer-pool.test.ts` | `packages/opencode` | 唤醒、容量、取消、TTL 的公共合同 |
| `bun test --timeout 30000 ./test/permission/reviewer-service.test.ts ./test/permission/reviewer-prompt.test.ts` | `packages/opencode` | 55 项基线与新增定点行为、关闭合同 |
| `bun test --timeout 30000 ./test/session/prompt.test.ts -t "auto permission reviewer"` | `packages/opencode` | 原工具/权限消费者集成 |
| `bun test --timeout 30000 ./test/permission.test.ts` | `packages/core` | 未修改的 V2 权限行为 |
| `bun typecheck` | `packages/opencode` | 私有入参和夹具依赖闭合 |
| `bun install --lockfile-only --ignore-scripts` | repo root | 只在依赖补丁实际变更后更新锁信息；检查只有预期 patch hash 变化 |
| `git diff --check` | repo root | 修改无空白错误 |

依赖补丁的实际应用需按现有 Bun patchedDependencies 流程验证，不能只修改 node_modules 后声称交付。`--ignore-scripts` 仅用于锁文件机械更新，不绕过提交 hooks 或验收。用户工作树存在无关改动，测试失败先按路径归因，不擅自修复或撤销它们。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 测试；本计划文档另计 | 零新增生产模块 |
| Files modified | 4 | Reviewer service/test、已有依赖 patch、锁文件 |
| Files deleted | 0 | 不为重构制造清理范围 |
| Production lines | 约 100-180 行接触，净增目标不大于 20 | 身份定位与 handler 调整；Pool src/dist 各加一句 |
| Test lines | 约 250-390 | 公共池行为与真实持久化回归 |
| Generated lines | 0；锁信息约 1-4 行 | 不改协议或 SDK |

高收益指标是删除 50/100 条窗口依赖、消除实际等待故障和删除可变退出标志。代码行数是约束信号，不以减少行数替代行为正确性。

实施硬门槛：相对固定基线，`service.ts`、Effect 补丁文本与 `bun.lock` 的 `git diff --numstat` 增删合计必须不超过 220 行，新增减删除必须不超过 30 行。测试、计划文档不计生产侧；不通过移动代码或改变计数口径规避预算。

## 20. Real Risks and Open Decisions

- 通用 Pool 依赖补丁是唯一共享行为修复，必须验证源码与实际 dist 一致，且不改变已存在的补丁内容。
- open Tool 热态保证只用于目标选择后的 decoder；不能把冷 sibling 或 terminal Tool 混入同步解码。
- 消息隐藏仍有既有读取与写入之间的并发窗口；本轮不引入新锁、CAS 或 Event 协议。
- 两层 cleanup 与 bounded second chance 是当前合同，收敛分派时必须保持。

### Open Decisions Requiring the User

没有不可约的产品选择。本计划采用最小依赖修复和 Reviewer 内部调整；用户已在预算补充中明确授权实施及验证后的提交。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| TUI 找不到 reviewID 时滚到底部 | session/index.tsx:1029-1037 | 可能展示另一次已完成评审；本轮不改 UI | R1 |
| V1/V2 Reviewer 重复实现 | 两个 service | 分别维护协议/投影，全面合并超出本轮 | R1 |
| 展示事件发布长等待 | Session.updatePart -> EventV2 inline listeners | 已有等待；这次根因是 Pool，不新建异步写队列 | R1 |
| 完整 review 的期限范围 | service.ts 超时只包 attempt | 保持当前合同，不用超时掩盖源头错误 | R1 |

### Rejected Speculation

- 为两条 Worker 创建另一套队列、scheduler 或后台 watchdog。
- 因为存在两个 cleanup 时机就认定其中一个能删除。
- 用 `MessageV2.get` 替换窗口而忽视同步冷恢复。
- 复用父工具过往 allowed、数据库已完成 decision 或另一 reviewID 的决定作为新的成功来源。
- 修改底层 Pool 全部取消/伸缩语义，或升级整个 Effect 依赖图。

## 21. Audit Contract

审查必须读取本文件、用户原话和当前代码，覆盖完整范围，不以本文件的实验总结代替复核。检查修复所有者、主线程隔离、两层关闭、身份/可见性、权限守卫、文件范围及收益是否真实。所有 Blocking 需要明确生产路径、基线差异和最小修正。修订后按政策全范围复审。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 初始方案 | 无 | 0 新业务状态，0 新生产模块 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings. | N-01 集成测试过滤器漏掉已列入范围的取消用例 | APPROVE | `ses_dd4e02202ffe3NnylVli0mZALZ` |

以下为独立审查的分类、发现和发布结论原文。记录批准不改变本轮仅交付方案的任务范围。

### Blocking findings

No blocking findings.

### N-01 集成测试过滤器漏掉已列入范围的取消用例

计划第 18.3 节使用 `-t "auto permission reviewer"`，该过滤器不会选中 `cancel aborts an in-flight shell auto review`。

- 计划位置：`docs/plans/auto-reviewer-lifecycle-simplification.md:345`。
- 用例位置：`packages/opencode/test/session/prompt.test.ts:3124`。
- 该用例实际检查父工具 aborted 状态、子助手完成，以及取消后迟到的 allow 决定未落盘，见同文件 `:3204-3251`。
- 建议在验收记录中补列这条现有测试的执行命令，工作目录为 `packages/opencode`：

```powershell
bun test --timeout 30000 ./test/session/prompt.test.ts -t "cancel aborts an in-flight shell auto review"
```

这是现有验证映射的命令修正。计划已经明确保留取消合同，service 测试也覆盖中断和首次终态写失败，故归为非阻断记录修正。

### Follow-up

本轮没有新增 Follow-up。

计划保留的展示更新“读取后再发布”并发窗口，在基线中已经存在：`packages/opencode/src/permission/reviewer/service.ts:1088-1128`。当前路线缩小读取范围，保留既有发布接口；无需为此新增锁、CAS 或异步写入队列。

### Release verdict

**APPROVE — 仅批准 `docs/plans/auto-reviewer-lifecycle-simplification.md` 的 R1 计划。**

批准范围为上述固定基线到 R1 所定义的完整改动。实施后的补丁应用、red/green、类型检查和全范围实现审查仍须分别完成。

本轮独立验证采用源码、测试夹具和只读 git 检查，未执行测试或实验命令；第 18 节的运行次数和通过数量未作为本轮独立执行结果。

## 23. Implementation Evidence

R1 已实施，以下证据覆盖本任务实际 diff。独立实现审计已通过，生产修改保持冻结，进入用户授权的提交阶段。

### Actual Files and Diff

| 文件 | 实际变化 | 必要性 |
| --- | --- | --- |
| `packages/opencode/src/permission/reviewer/service.ts` | +40/-65，净 -25 | 精确父 Tool 读取、attempt-owned 隐藏、Exit 分派收敛 |
| `patches/effect@4.0.0-beta.83.patch` | +24/-0 | 正常归还补通知，源码和 dist 同步；保留所有原补丁 |
| `packages/opencode/test/permission/reviewer-service.test.ts` | +135/-92，净 +43 | 迁移父 Tool 夹具到真实持久化，增加长窗口与可见性回归 |
| `packages/opencode/test/permission/reviewer-pool.test.ts` | 新增 56 行 | 公共借还接口红测及容量/取消/TTL 合同 |
| 本计划文档 | 要求、审计和实施证据 | 唯一规格与验收记录 |

生产侧按固定基线统计：**新增 64，删除 65，增删合计 129，净增 -1**；满足 220/30 硬限制。无新增生产文件、状态、事件、配置或框架。`bun.lock` 经安装后没有产生 diff，根 package.json 原有补丁声明无需修改。

未修改的范围包括 Session/Processor/EventV2/ColdStorage/TUI/Core V2 Reviewer。其他会话已有 staged/unstaged 修改不进入本任务 diff 或提交。

### Red-Green Test Evidence

| 切片 | 红测 | 最小修改后绿测 |
| --- | --- | --- |
| Pool 归还早于异步扩容 | reviewer-pool：1 pass/1 fail；waiting.pollUnsafe 为 undefined，推进三小时也未完成 | 经 Bun 应用真实补丁后 2 pass；覆盖率模式再次 2 pass |
| 父工具超过 50 条窗口 | 精确父工具用例缺少 autoReview；同轮两个迁移后的原有输入测试通过 | 三项定点/输入测试全部通过 |
| 失败 attempt 超过 100 条窗口 | request.hidden.reason 为 undefined | 精确 pair 隐藏通过；可见、已删除、已隐藏 request 三种情况共 3 项通过 |
| 退出分派收敛 | 行为保持型重构，继续已有回归，不制造中间方案专属红测 | pending/completed winner、drain、timeout、首次写失败及取消集成均通过 |

夹具迁移时先遇到旧 fake Part ID 的 Schema 错误，改为合法 `prt` 身份后才记录目标红测。新增隐藏夹具的数据库依赖最初引起类型错误，显式提供已存在 Database 并保持失败传播后，类型检查重新通过；两者均不是产品缺陷证据。

用户报告的 guard 失败日志发生于补丁安装之前（日志 06:46:39 UTC，安装文件时间 14:47:36 UTC+8）。安装后以原断言及 coverage 模式重跑成功，没有跳过或弱化测试。

### Verification Commands and Results

| 命令 | 工作目录 | 结果 |
| --- | --- | --- |
| `bun install --offline --ignore-scripts` | repo root | 用户明确授权后成功，安装 2 packages；补丁应用到 src/dist，锁文件未变 |
| `bun install --offline --frozen-lockfile --ignore-scripts` | repo root | 2888 installs / 2730 packages 检查通过，no changes |
| `bun test --timeout 30000 --coverage ./test/permission/reviewer-pool.test.ts` | packages/opencode | 2 pass，0 fail |
| `bun test --timeout 30000 ./test/permission/reviewer-pool.test.ts ./test/permission/reviewer-service.test.ts ./test/permission/reviewer-prompt.test.ts` | packages/opencode | 61 pass，0 fail，291 assertions |
| `bun test --timeout 30000 ./test/session/prompt.test.ts -t "auto permission reviewer\|cancel aborts an in-flight shell auto review"` | packages/opencode | 10 pass，0 fail，54 assertions；已包含方案审查 N-01 指定取消用例 |
| `bun test --timeout 30000 ./test/permission.test.ts` | packages/core | 18 pass，0 fail，349 assertions |
| `bun typecheck` | packages/opencode | 最终 exit 0 |
| `bun script/guard/check.ts . --files packages/opencode/src/permission/reviewer/service.ts,packages/opencode/test/permission/reviewer-service.test.ts,packages/opencode/test/permission/reviewer-pool.test.ts` | repo root | 3 files，0 errors，0 warnings |
| `git diff --check -- packages/opencode/src/permission/reviewer/service.ts packages/opencode/test/permission/reviewer-service.test.ts patches/effect@4.0.0-beta.83.patch` | repo root | exit 0 |
| `git diff --numstat 4a160bef087afeb8261a0369ae1acee1215e9c68 -- packages/opencode/src/permission/reviewer/service.ts patches/effect@4.0.0-beta.83.patch bun.lock` | repo root | 40/65 + 24/0，无 lock diff |

测试输出中的 400/503 是既有假 provider 的失败场景。没有真实模型网络请求。pre-commit 和 commit-msg hooks 将在最终提交时正常执行，尚未以禁用 hooks 的方式运行任何 Git 操作。

### Original Feedback-Loop Result

安装后的实际依赖运行原默认调度交错 100 次，输出：

```json
{"installed_dependency":true,"rounds":100,"completed":100,"private_state_access":false}
```

使用现有 `Pool.makeWithTTL/get`、显式 lease/owner Scope、有限 acquisition；没有读取私有集合或注入唤醒。前序内存候选实验已由真实安装的执行结果替代。

### Actual Secondary and Replacement Path Inventory

第 11 节原有路径保持：JSON 兼容、tool_choice 协商、provider retry、三次尝试、人工回退、memory/事务本地取证均未扩张。新增备用成功路径 0，新增生产诊断路径 0。删除了 50/100 条历史身份重找和 streamInterrupted，保留两个有独立语义的关闭边界。

### Remaining Unverified Items

本地实现与独立验收已完成。Git 提交沿正常 hooks 执行，其结果和 commit ID 记录于最终会话回执。未构建发布包、未部署到 smartmore；这些不是本次本地 verified-implementation-and-commit 的终态要求。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1（执行证据核验待补齐） | R1 | yes | B-01 必需验证尚缺可独立核查的执行证据 | 无新增代码层非阻断发现 | BLOCK — 验收证据待核实。 | `ses_dd4b411f4ffeB5tyv4wSrRrKCb` |
| 2（证据核验完成） | R1 | yes | No blocking findings. | 无新增非阻断发现。 | APPROVE | `ses_dd4b411f4ffeB5tyv4wSrRrKCb` |

### B-01 必需验证尚缺可独立核查的执行证据

- **Violated invariant:** 实现发布前，必须核实原始缺陷的 red/green、相关回归、类型检查和补丁交付结果。
- **Evidence class:** contracted
- **Producer and execution path:** 本次改动影响 `Permission.ask → PermissionAuto.evaluate → Reviewer.review → EvidenceReader/Pool → stream cleanup → 持久化及权限结果`；这些路径的验收结果目前仅见于计划中的汇总。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:574-577,610-621` 要求核查机械验证结果；新增行为测试位于 `packages/opencode/test/permission/reviewer-pool.test.ts:6-56`、`packages/opencode/test/permission/reviewer-service.test.ts:1798-1857`。
- **Canonical-plan evidence:** 第 18.3 节规定验收命令；第 23 节 `Red-Green Test Evidence`、`Verification Commands and Results`、`Original Feedback-Loop Result` 记录了通过汇总，但未关联可读取的原始执行输出。
- **Responsibility owner:** 实施方的验收证据交付。
- **Concrete behavioral consequence:** 当前审计无法确认这些测试实际通过、三个修复切片确实经历目标红测，以及最终类型检查成功；发布门槛尚未闭合。这里没有认定测试失败。
- **Pre-R1 baseline behavior on the same path:** 基线源码确有归还槽位漏通知、50/100 条历史窗口重新寻找已知身份的路径；测试具备暴露这些缺陷的敏感性，但本轮尚未核实红测执行记录。
- **Minimal correction direction:** 提供对应原始工具输出及退出码，并授权审计运行必需验证；此项不要求修改生产实现。

### Release verdict（核验前原文）

**BLOCK — 验收证据待核实。**

本轮源码审查未确认新增行为缺陷。结论适用于 **R1**、固定基线 `4a160bef087afeb8261a0369ae1acee1215e9c68` 与本次完整五文件范围。补齐原始验证证据和执行授权后，应在同一审计任务中继续核验并给出最终发布结论。

### 最终 Blocking findings

No blocking findings.

### 最终 Non-blocking findings

无新增非阻断发现。

### B-01 核验结果：已解决

本轮取得了独立执行证据：

| 验证 | 工作目录 | 结果 |
|---|---|---|
| Pool 公共接口测试 | `packages/opencode` | 2 pass，0 fail |
| Pool、Reviewer service、Reviewer prompt 全套 | `packages/opencode` | **61 pass，0 fail，291 assertions** |
| Auto Reviewer 集成及取消 | `packages/opencode` | **10 pass，0 fail，54 assertions** |
| Core 权限回归 | `packages/core` | 18 pass，0 fail，349 assertions |
| `bun typecheck` | `packages/opencode` | exit 0 |
| 三个相关 TypeScript 文件的 guard | 仓库根目录 | 0 errors，0 warnings |
| scoped `git diff --check` | 仓库根目录 | exit 0 |
| 安装后 Pool 原始交错 | `packages/opencode` | 100 次全部完成 |

红测敏感性也已核实：

- **Pool：**直接读取原始 guard 日志，确认失败位于 `reviewer-pool.test.ts:26`，等待者仍为 `undefined`；安装后原断言通过。
- **两个窗口修复：**通过 `git show` 只读取得固定基线的 `service.ts`，仅在内存中替换加载内容，执行当前未修改的四个测试体。两个原有输入测试通过；父 Tool 窗口测试在 `reviewer-service.test.ts:1808` 因缺少 `autoReview` 失败；attempt 窗口测试在 `:1852` 因缺少 hidden reason 失败。当前实现的完整测试全部通过。
- **补丁交付：**根 `package.json:175` 已声明持久化补丁路径，安装后的 `src/Pool.ts:455-457` 与 `dist/Pool.js:250-252` 均包含对应通知。

### 最终 Primary-path and fallback verdict

**通过。**

四项生产改动均落在原责任所有者内。50/100 条历史身份重找和 `streamInterrupted` 已删除；stream 与 assistant 的独立关闭职责保留。

新增备用成功路径为 **0**，新增生产诊断路径为 **0**。展示更新及 cleanup 不产生权限允许结果。

### 最终 Code quality verdict

**通过。**

完整差异符合 R1；原测试断言保留，真实持久化夹具覆盖新的查询路径。没有新增 `any`、类型抑制、公共接口或无关重构。类型检查、guard 和差异检查均已独立通过。

### 最终 Release verdict

**APPROVE — 批准 R1 对应的当前完整实现差异。**

批准基线为 `4a160bef087afeb8261a0369ae1acee1215e9c68`，范围为本次计划、Reviewer service、Effect 补丁及两个 Reviewer 测试文件。**B-01 已解决。**

实施方可原样记录本轮 verdict，将状态更新为 `verified`，再按原授权执行仅包含本任务文件的提交及正常提交 hooks。
