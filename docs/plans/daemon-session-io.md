# Canonical Implementation Plan: Daemon 会话读写收敛

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope
>
> Requirement source: 当前用户 GOAL，原始性能会话及后续收敛指令（§1）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

本文件为唯一实施依据。固定基线 423a3d84d859792568248538c57a5508dfd938ab（B，原始需求实施前 HEAD），整合基点 925fe0b1d1b82767f5481d2b6991304f3cabdd9c（H）。git reflog 及 git diff --stat B..H 证实 rebase 纳入 6ab376e02、925fe0b1d。B→H 的 21 个上游路径不是本任务改动；任务触及的 cold-store.ts 中上游只改了 partRelation 的块连接；messages-pagination.test.ts 有上游证据测试变化。两者原样保留。全量验收看 B 到目标的行为，提交只取 H 之上的本任务差异。规划时已有本会话的 14 文件未提交中间结果，不能以它代替 B 或作为授权。

## 1. Verbatim Requirement

我希望你结合相应的内容进行完整的调整，同时我也希望你适当的将当前部分在Session呐，或者说等等的一些逻辑层中进行的部分的调整以及修改，让它能够在一些通用的关键的一些逻辑中进行实现通用的优化，避免大幅度或者调整过多一些业务层，或者说一些其他层的一些逻辑内容。我希望相应的逻辑内容能够有普适性的优秀的收益，同时尽量避免进行部分过多业务层之间接口的一些调整、修改等等内容。即使要修改对应的接口，我也希望是极个别文件。当前你可以看到十几个文件的修改，我觉得这可能不能符合，是除了通用逻辑之外的其他内容较小修改的一个原则，所以你可以进行相应一个检查以及分析，以及进行相应的调整。- **目标终态**：<verified-implementation-and-commit>
- **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

原对话的补充范围（同一用户）：

> 我要求的是流畅度提高，阻塞程度下降。请你撤回你之前对于Heart Beat以及相关这些逻辑的调整以及修改。

> 你要注意一点，因为有的时候我的这个卡顿是差不多能卡个几秒钟左右。

> 我不希望你过度地去在消息队列上去加一些什么及时响应什么东西，因为更应该解决的是它前一个响应处理得很慢的这种问题，也就是说把相应的这个队列消耗速度提高，而不是说把队列扩大，或者说把队列的这个增多。

> 当然你也不需要去花大部分的这个CPU运行时去判断有没有必要去写。你检查一下，按照我的理解应该有能够更加通用性有效性地去实现一些收益的一些东西。然后同时可能也有一些部分分支，它绕过了这个通用性底层的东西，你也可以去检查是否需要让它去接入到通用逻辑中，而避免让它自己再去维护一套这个读取写入套操作。

> 你可以结合如上你所说的P0、P1的完整内容进行相应的调整。

> 同时你可以rebase一下，将当前的分支更新到远端最新分支，更新到远端最新的节点。然后同时你相应的修改以及调整要满足相应的Gate。

> 就是我想的是说，你看一看当前的逻辑能否适当收敛一些，像修改的Hunk数量，Hunk数量减少一点，修改的行数等等，去适当减少一些逻辑。

> 像是一些不需要修改的逻辑，请你恢复一下。

> 实验的话，你我的建议是说你不要再把它打成二进制，然后再去种种测试等等东西。然后同时也不要影响现在正在运行的Daemon。

> 我希望的就是说，让这个offline以及这个阻塞时间变短。就比如说发一条消息啊，各种东西，它不应该有这么长时间的阻塞。而且你必须以优化后端的形式来实现，前端我觉得你没有必要进行过多的实现。

> 请问一点，当前的TUI生产路径真的会走V2路径吗？

来源：本次 GOAL 第一段原文及终态；原会话 msg_27d826dae0012LcZGCVyUNd1Ah、msg_27d95efaf001lgSIit5RjYk1af、msg_27d973172001rWswvzTd8P0dcy、msg_27d9f266e001PgOM038v5EbOM1、msg_27d9ff1e2001rUiILDXO2IisvT、msg_27db7735b001ielh4igtGzEJ69 及后续引用。P0 指消息查询临时写、热 owner 索引重复写；P1 指旧行复用、工具/摘要去重、减少无用中间状态。用户指定真实后端读取 50 条与发送 Prompt、数据库读写负载为验收面，并委托自主实验。

## 2. Explicit Non-Goals

不改 TUI、heartbeat、超时、队列、持久化等级、数据库结构、配置、鉴权、公共协议或生成代码；不打包、不重启或替换 Daemon、不对线上库做维护、迁移或流量回放。保留既有 V1/V2 事件契约和逐事件事务，用户未要求前一轮讨论的 P2 跨事件合批。禁止改 .opencode/tool 用户文件；配置已随 rebase 与上游相同。只提交，不推送。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| CONTEXT.md:104,165-195，SMARK Module map、v2 transition，docs/agents/domain.md | Session History、持久回放和实时增量分开，完整终态、恢复与时序保留。 |
| docs/adr/README.md、0001-triage-labels-and-team-assignment-coexist.md | 唯一 ADR 为 triage，与本项无冲突。 |
| AGENTS.md:35-47,155-175，packages/opencode/AGENTS.md、test/AGENTS.md | 复用 Effect v4、testEffect 和真实夹具；包内 bun test、bun typecheck，遵循模块方向。 |
| packages/opencode/src/server/routes/instance/httpapi/AGENTS.md、test/server/AGENTS.md | 既有 HTTP handler 和 server 测试面不变。 |
| .opencode/policy/first-principles-engineering.md、templates/canonical-plan.md，script/guard/README.md | 原始基线、单路径、独立全量审计、无任务历史注释、Gate；全量按现有策略走 Preflight。 |

## 4. Files and Evidence Read

以下除特别注明均相对 packages/，行号为规划时定位，符号优先。C=core/src，O=opencode/src，T=opencode/test。已核对 git diff H 涵盖全部中间 hunk、B/H 重叠差异与下列调用方。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| tui/src/component/prompt/{index,move}.tsx、dialog-workspace-create.tsx，context/{sdk,sync,data}.tsx、routes/session/index.tsx；sdk/js/src/v2/gen/sdk.gen.ts:4032,4478,6227；protocol/src/groups/session.ts:236 | 普通 session.promptAsync 与显式 v2.session.prompt 路由不同；viewer 上限 300。 | Reachable |
| O/server/routes/instance/httpapi/{groups/session,handlers/session,server}.ts；O/session/{prompt,stale-turn,message-v2}.ts；O/effect/runtime-flags.ts | V1 /session 生产入口；取消也能直接发布；插件、后台任务和可见性归属不改。 | Reachable |
| tui/src/feature-plugins/sidebar/context.tsx:128-161，O/server/routes/instance/httpapi/handlers/{session:473-499,589-606,tui:111-120}.ts，O/server/shared/tui-endpoint-status.ts:50-139，T/server/{httpapi-promptasync-worker.ts,tui-provider-endpoint-status.test.ts} | 真实异步接收、绕过 Processor 的 Part 更新、状态查询和隔离 HTTP。 | Reachable |
| C/github-copilot/responses/openai-responses-language-model.ts:963-980,1118-1135,1227-1258；O/provider/provider.ts:421,553；llm/src/schema/events.ts；script/guard/{check,gate,size}.ts | 同一推理 item 能有多个活动 summary index；本地提交规模检查要求提交信息。 | Reachable |
| schema/src/{v1/session,durable-event-manifest}.ts；O/event-v2-bridge.ts；C/{event,event/sql,session,session/sql,session/projector,session/request-usage}.ts；effect-drizzle-sqlite/src/effect-sqlite/session.ts；C/database/{database,sqlite.bun,sqlite.node}.ts | 实时、持久和重放、提交钩子、序号、索引、同步连接与 savepoint。 | Contracted |
| C/storage/{cold-storage,cold-store,cold-codec}.ts；O/cli/cmd/stats-data.ts:920 | 物理行、归档、引用计数、统计消费；DEFAULT_BATCH_SIZE=2000。 | Reachable |
| O/plugin/index.ts:444-456、O/tool/read.ts:711-736、O/session/processor.ts:59-75,372-394 | 异步 hook 期间可有其他写者；普通 read 的结算从 Part 取 input。 | Reachable |
| O/session/{processor,session,tools,summary,summary-cache,revert}.ts；O/permission/reviewer/service.ts；O/tool/{shell,progress}.ts | 工具互斥、插件、进度、终态、摘要 claim/CAS、镜像、审查重试和清理。 | Reachable |
| T/session/{processor-effect,tools,prompt,execute,messages-pagination,summary-tool-diff,stale-turn}.test.ts；T/storage/{cold,cold-v3}.test.ts；T/permission/reviewer-service.test.ts；T/server/session-messages.test.ts；T/tool/shell.test.ts；core/test/{event,session-projector,session-history,session-info-selection,session-tool-progress}.test.ts | 已有行为约束及回归集，测试命令见 §18。 | Contracted |
| core 和 opencode 的 bunfig.toml、test/preload.ts；T/lib/{effect,llm-server}.ts、T/fixture/{fixture,plugin}.ts；本地 effect-smol Effect.ts 的 gen/fn/yieldNow/ensuring | 包内隔离、TestLLMServer、临时实例和作用域释放。 | Reachable |
| opencode/.artifacts/wal-profile.md:38-64,89,164-195、wal-profile.cjs、wal-repro.test.ts（本地忽略文件）；§18 新跑内存与临时库探针 | 外部存量样本及本轮独立复现。对话或旧报告不作为实施放行。 | Observed |

## 5. Current Behavior

~~~text
TUI session.promptAsync → POST /session/:id/prompt_async → SessionPrompt.prompt:1530
  → createUserMessage:1524 → Session.updateMessage/updatePart；loop → Processor → tools/plugin/permission
  → EventV2Bridge → EventV2.publishEvent:390 → commitDurableEvent:211
  → immediate { 序号、编码和唯一性检查 → projector → local commit → event_sequence + event } → afterCommit/notify
TUI sync:1601 / reviewer:187 → MessageV2.page:985 → hydrate:553 → ColdStore.inspectMessageAndPartRows:1588 → visitPartRows
summary.summarize → prepareDelta → targetWithAssistantChildren → user summaryOnly → commit → 变更时 counters/mirror/Diff
~~~

默认不是 SessionV2.prompt 的 session_input/wake。EventV2 公共引擎也消费 V1；PartDelta 和 PartProgress 无 durable，PartUpdated、MessageUpdated 有。publishAssistant 附同事务账本，stale-turn 与 prompt 中有直发者，回放还有 owner/seq 与相同 ID 判定。事件层不能以某个投影恰好相同为由丢掉事件。B 的写热点出现在创建无效快照、重复读写 owner 以及 SELECT 排序。线上既往 638 次提交中含事件的事务 7433/7463 帧，工具生命周期 5121 帧，页号重复并非业务重复；不能据此推算可删比例。最初 350 秒只覆盖活跃窗口。Bun 连接按许可串行，同步 SQL 执行时会阻塞主线程；NFS 可放大延迟，读取产生的临时文件不进 WAL。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 有界 viewer/普通页、冷热同页、父子隐藏、跨批交错 ID | HTTP、审查、摘要 | Message 行已按时间/ID 定位；Part ID 不按父级连续 | hydrate → inspect → visit | ColdStore | Observed |
| sessionIDs+types / 空 partMessages | stats-data、request-usage:381 | 仅统计过滤或只要消息 | 同一访问器 | ColdStore | Reachable |
| V1 完整 Message/Part；新建、热、冷包、归档提升 | Session、取消直发、回放 | 事件数据由 schema 编码；projector 在同连接事务内 | EventV2 → projector → replace | ColdStorage | Observed |
| 进度和真实调用、SDK 声明/回声、先到 delta、插件改参、拒绝、取消、迟到结果 | processor / tools / code mode | 同轮按 callID 管理；provider 输入可为非对象，已有归一化；插件可原地改 args 或在等待期间交错写入；PATCH 匹配身份和父可见性后也能直接提交 pending/running，绕过 toolPermit | 工具登记、进度和结算 | Processor + tools hook | Reachable |
| 发送与查询状态 | TUI prompt、侧栏 3000ms 等待 | 204 为接收、状态另经 HEAD 和缓存 | V1 promptAsync、providerEndpointStatus | HTTP 调度所共享主线程 | Observed |
| reasoning/text 正常、交错 ID、缺 end、中断；无持久化的纯判定 | 主会话和 reviewer SDK 事件流 | start 建可见 Part，增量按流交付，决策走独立核验 | Session 增量与各自退出 | Session / reviewer | Reachable |
| 同一摘要、变化 patch、新游标、并发失效和首次初始化 | summarize、Session.diff、Summary.diff | closed 时间元组和可见性；cursor 可能为空；首次镜像只作已有导入 | prepare/commit/load | SummaryCache | Observed |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 发送确认、正文可见、状态请求及 50 条读取可在批次中完成；分页 ID、顺序、隐藏、冷热、跨批及统计兼容，消除无用临时写。 | Contracted 用户原话；Observed P/Burst | messages-pagination、session-messages、cold-v3 |
| I2 | 热更新保留历史和数据同时减少引用读写；冷提升、校验、回滚、FK、ref_count、usage/summary 失效原子。 | Contracted C/session/sql:264、event:326；Observed W | core session-projector、event、cold |
| I3 | 真实执行前可见正确参数和工作区归因；不重复同态，不以终态覆盖新信息；流式 raw、终态收尾、插件、权限和失败链保留。 | Contracted processor/tools；Observed Burst/Child | processor-effect、execute、tools、stale-turn |
| I4 | 增量实时可见且不逐片写全文；最终及中断时已经接收的文本和决定可恢复。 | Contracted schema；Observed Review | prompt、reviewer-service |
| I5 | 相同摘要刷新无持久变更；真实 patch 变化必达；保持 CAS、初始化、错误、历史镜像兼容。 | Observed Summary；Contracted cold | cold、summary-tool-diff |
| I6 | 聚焦公共优化，缩小业务改动与跨层接口，不改公开 schema/HTTP、TUI 或健康逻辑；保留 H 和用户修改。 | Contracted GOAL | diff、类型、Gate |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1 | 多父级 SELECT 完整行却要求全局 Part.id 排序（origin）→ SQLite 临时 B 树（propagation）→ 同步读期间产生 MB 级写入（manifestation） | visitPartRows | P，原 SQL 单独复现，按复合索引后消失 |
| I2 | 已掌握旧 owner 又按 ID 查引用，热行仍 SET 已空的索引列，冷替换后再次清空（origin）→ 索引页与同步查询（propagation）→ WAL 和等待（manifestation） | projector/replace | W；相同 100 次业务变更少 100 帧 |
| I3/I1 | 完整参数仍先写空 pending，执行器和 SDK 分两次读写相同记录，进度空操作（origin）→ 串行 SQL 占用同一执行栈（propagation）→ 已排入的 viewer、发送、侧栏在整批后才返回（manifestation） | processor 工具变更入口 | Burst，去掉调度点对照，Direct，Child |
| I4 | reviewer 把每段增量当作完整快照（origin）→ Event + Part 双写（propagation）→ 流越长写量越大（manifestation） | Session 文本增量 | Review |
| I5 | 用户摘要无条件重发、游标原值写回、读取重建镜像、初始化全行扫描（origin）→ 派生数据重复更新（propagation）→ SQLite 与文件开销（manifestation） | SummaryCache、summary、Session.diff | Summary、B 查询路径 |
| I6 | 中间版本 ensure/update 两套已登记工具逻辑，测试直接查表和监听内部调用，业务层承担过多区分 | 工具状态入口、验证接口 | H 工作区 14 个文件，58 hunk，+341/-172；§18 对照 |

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 消除无效提交 | Processor / SessionSummary | 依据已读取的状态决定是否发布 | 此时能识别重复登记、插件后实际参数与最新记录的差异、派生差异 | EventV2 已承诺每个独立事件的 seq/重放与钩子 |
| 增量 | Session | 追加正文、携带 metadata、发布 delta | 两种流输入相同 | SDK 和 TUI 不掌握存储生命周期 |
| 减少单笔读写 | Projector + ColdStorage | 同事务可复用旧行，先替换再释放 | 只有此处同时知道物理 owner 和冷字段 | SQLite 无法猜测冷引用状态 |
| 查询与游标 | ColdStore、SummaryCache | 索引有序、增量上界与 CAS | 排序和快照由查询掌握 | 前端不处理 SQL |

## 10. Single Approved Primary-Path Design

~~~text
已准备好的事实 → 在拥有旧值的更新入口决定是否发布 → 既有 EventV2 事务投影
→ 同事务一次取旧 owner → 只维护必要字段 → SQLite → 既有提交后通知
~~~

1. C/storage/cold-store：消息范围沿 part_message_id_id_idx 以 (message_id,id) 获取整行，下一批使用严格大于末行的对应二元组；sessionIDs 统计仍按单 id 游标。已有 physicalParts、scope 过滤、同一 deferred 读快照、批长 2000、冷块目录 live 校验不变。先取块目录，空时不准备 reader/块查询；visitPartRows 内部返回是否存在归档块，inspectMessageAndPartRows 仅混合时按原 BINARY 合并排序，然后按原可见性和解码流程返回。统计调用不消费返回值。空范围不能变全表。
2. C/session/projector 与 C/storage/cold-storage：MessageUpdated 用旧行，PartUpdated 在原投影事务里先 Archive.promote 再从 Archive.physicalParts 按 id 读取（partForUpdate），只此一次 owner 快照供原摘要失效、inspect、用量及替换。两处 replace 带同事务旧行或明确缺失，不传跨事务状态。共享 clearColdFields，按 row 自身列决定是否需要清冷键及统计；新建仍显式 NULL；完全热行冲突更新仅 data 与原 Drizzle 时间语义。原生 replaceSessionMessage 使用同一规则，不碰原生调度。引用存在时替换成功再调用原 release 精确核对并扣减一次，删除路径仍用 releaseReference；旧 owner 失效判据、外键和失败回滚不变。不能仅凭空字符串或投影占位猜测冷热。
3. O/session/processor：用一个私有工具更新入口承接原 ensureToolCall 与 updateToolCall。公开 Handle.updateToolCall 的 string/回调/返回约定不扩展。内部只有带名称的登记请求允许缺失时构造初始 Part（可选 executeParent），普通字符串 ID 缺失仍返回 undefined。保留原工作区策略，先记录归因并按需捕获，toolPermit 内从 includeHidden 最新 Part 读、应用一次不可变变换、保留 worktree，选择原实时或持久通道，复用同一 ID 与 done。原对象即无改动，重复登记才比较已有非 pending 快照（共享未变字段，不逐 tick 克隆或计算全对象散列）。真实进度正常广播/提交；注册回声要合并 providerExecuted/providerMetadata 并保留 server-owned worktree、终态。首次已有参数的 direct/child 一次写 running；真实 start/delta 仍建立 pending，delta-before-start、raw 增量、未关闭时 cleanup 的 partial raw 保留，input-end 在同一许可回填原文。无 end 直接收到完整 call 时只提交完整态，成功再清缓冲。结果回声和 cleanup 仍读取最新持久状态，保留原许可内的结算核验，不以本地登记或 done 代替；其余取消、重试、审批、失败和附件处理保持。保留 readToolCall 的单个协作点，放在同步 I/O 之前；不增加等待时长、队列或逐正文 token 调度。允许复用局部纯函数拆开新建和比较以满足 Guard；不增加第二套变更入口。保留无业务影响的显式 undefined 以满足 consistent-return。
4. O/session/tools：原执行前 worktree 标记、execute 父记录、plugin.trigger 以及权限顺序保持 B。只有 execution 子调用在 tool.execute.before 后通过既有 updateToolCall 读取最新 Part；在该回调中仅比较 part.state.input 与实际 args（isDeepStrictEqual）。相同返回原对象，由统一入口免写；不同按原逻辑从最新记录合并 input 再提交。插件前记录只保留身份，不用作跨异步边界的状态依据。不缓存、不额外加锁；与 B 一样不接管公开 PATCH。
5. O/session/session.ts 提供普通与审查共用 appendTextDelta：保持 text 累积、providerMetadata、PartDelta 发布；无换行、截断或内容重解码。O/session/processor.ts 和 O/permission/reviewer/service.ts 只接入这一个接口，仍各自负责开始和结束，审查纯判定与 JSON 回退、工具 raw/decision 保持 B。审查每次 attempt 按类型和流事件 ID 分别记录活动 Part。合并 text/reasoning 的 start、delta、end 处理，start 保存新壳，delta 定向追加，end 保留最新元数据并写终态后移除对应 ID。共用 finishPart 写结束时间与完整快照，把未闭合文本逐一收尾移入该 attempt 的 ensuring（含错误、取消、超时），不重复提交已 end 部分，保留原 open tool 清理和失败语义。普通流在已有时序记录点后追加正文，cleanup 保持。
6. O/session/summary-cache：共用可见 closed 条件，用有序增量末行取上界；空增量有旧游标仍以同一 through 上界查最新 closed，初始化只按 time_created,id 倒序取一个 ID；对丢失或超前游标仍失败。未变游标提交重用 materialized 校验，load 同一事务已有旧状态时跳过推进，游标变化保留 CAS。将整组文件差异比较归入已有 SummaryCache（复用 sameDiff，仅导出序列判等，比较顺序、文件、patch、增删、状态，未初始化和空数组不同）。O/session/summary.ts 只向已加载的 user 发布真实 diff 变化，aggregate commit 保持原位置和失败语义。Session.diff 与 Summary.diff 都只取权威结果，去掉 Session.diff 读取时的重复文件写入；首次兼容导入、真实变更、撤回的镜像写保留。
7. 保留一处持久回归面 T/session/processor-effect.test.ts：在原提供者和真实并发模型夹具通过公开 EventV2Bridge 的提交事件、MessageV2.page 展示行为验证。其余中间测试还原至 H，避免引入重复 SQL 解释器、私有调用次数或只测中间结构；保留其性能证据为隔离诊断，并跑现有回归。本轮从未发布的候选清理，不回滚已发布语义。既有测试不得删弱。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| messageIDs 复合、sessionIDs 单键、冷热与空集 | 修改 | primary-contract branch | 是 | I1 | 保留 |
| 热替换、冷提升、引用释放、缺失插入 | 修改 | primary-contract branch | 是 | I2 | 保留 |
| 字符串仅更新、具名登记、实际进度、终态与取消 | 合并 | primary-contract branch | 是 | I3 | 保留 |
| 相同快照/相同游标 | 修改 | pass-through | 是 | I3/I5 | 只在事实未变时复用 |
| 审查纯判断、既有协议重试、历史镜像首次导入、归档 | 已有 | existing compatibility | 是 | I2/I4/I5 | 不扩展 |
| 新诊断与新替代成功路径 | 不引入 | diagnostic / forbidden fallback | 否 | 各 0% | 禁止 |

所有修改的生产决策均服务主合同（含既有输入分支及无变化直通）；无新增运行期日志、持久缓存、重试、超时开关或失败转成功。精确产品回滚不适用；只清理本次未提交改动。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 全局排序加 JS 再排 | 通用扫描同时服务统计 | 按真实查询粒度选择索引并严格续页 | ColdStore |
| 重取冷引用、热行 SET NULL、替换后再清一次 | 替换需要旧引用 | 已有同一写事务，能交接 owner | ColdStorage / Projector |
| 两套工具读改写、空 pending 后立即 running、插件无条件更新 | 入口分别登记和推进 | 单许可内一次转换，插件后在最新值上去重，终态按库核验 | Processor / tools |
| 流中写整份文本、摘要重复提交、读取重写镜像 | 让界面实时可见、保持派生文件 | 既有 live 事件，写端维护镜像 | reviewer / Session / SummaryCache |
| 中间候选的测试 SQL、prepare/写方法 spy、附带正常状态断言 | 实验性观测 | 观测放在独立探针；提交测试只验证用户可见进度和历史 | T 的 5 个中间差异 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| I1 发送、状态、读延迟、写入 | promptAsync、providerEndpointStatus、page、hydrate、stats | cold-store / processor | HTTP、P、Burst、messages-pagination、session-messages |
| I2 WAL/复用 | EventV2 → 投影 | projector / cold-storage | W，core event、session-projector 归档、cold、cold-v3 |
| I3 工具和权限 | Processor.process/runChild → updateToolCall | processor / tools | Direct、Burst、Child、插件交错实验；execute、tools、shell、stale-turn、prompt |
| I4 流和中断 | appendTextDelta、reviewer attempt | session / processor / reviewer | Review，prompt 及 reviewer-service 的超时重试、取消、关闭 |
| I5 摘要 | summarize、diff、load/commit | summary、session、summary-cache | Summary、cold 的回绕/撤回/竞态、summary-tool-diff |
| I6 范围和提交 | 保留单一来源、精简 H 差异 | §15 全集 | 统计、类型、Gate、原 Daemon 与 Git 状态 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 复合游标、块存在结果、延后块语句、条件排序 | I1 | Observed P | 单 id 翻页与索引不符，调用方不知道是否追加归档 |
| partForUpdate、传旧 owner、共享冷字段选择器、直接 release | I2 | Observed W；Contracted 冷引用 | 旧 SELECT 混合物理与归档，替换须看到提升后的旧值，删除用的清理会多写一次 |
| 一个更新入口及局部新建/判等、按登记上下文保留同一身份 | I3 | Observed Direct/Child/Burst | 原 ensure 到 update 间释放许可，已发布无意义快照；存储层分不出重放 |
| 工具查询前一个协作点，保留真实状态核验 | I1/I3 | Observed Burst、HTTP 和外部重开 | 只少写仍整批阻塞，公开 PATCH 不受工具锁约束 |
| 子调用 updater 内比较当前入参 | I3 | Observed Child 与插件交错实验 | 只有插件后读出的最新 Part 能反映外部改写，B 无条件构造新对象，无法使用公共原对象直通 |
| 共享增量、按类型与 ID 管理活动文本、统一正常/异常收尾 | I4 | Observed Review；Reachable 缺 end | 旧 reviewer 无增量，单引用或直接删除写入会丢交错及中断内容 |
| 可见 closed 条件及上界、CAS 无变更确认、整组 diff 比较、只读镜像消费 | I5 | Observed Summary；Contracted 边界 | 仅按游标跳过会遗漏独立的 user 摘要或失效，只有调用方持有真实旧值 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| C/storage/cold-store.ts | modify | §10.1，保留上游 cross join | +22/-11 |
| C/storage/cold-storage.ts | modify | §10.2，共享字段选择、物理旧行、替换与释放 | +26/-13 |
| C/session/projector.ts | modify | §10.2，传旧值的两个调用点、Part 更新读取 | +3/-3 |
| O/session/processor.ts | modify | §10.3/5，工具原子转换与增量接线 | 约 +60/-125 |
| O/session/tools.ts | modify | §10.4，仅插件后按最新参数返回原对象或合并，无新接口 | 约 +7/-2 |
| O/session/session.ts | modify | §10.5/6，共享文本与去镜像写 | +19/-5 |
| O/permission/reviewer/service.ts | modify | §10.5，增量接入与异常收尾 | 约 +36/-65 |
| O/session/summary-cache.ts | modify | §10.6，比较、上界、初始化及确认 | 约 +26/-40 |
| O/session/summary.ts | modify | §10.6，使用比较结果 | 约 +3/-2 |
| T/session/processor-effect.test.ts | modify | §10.7，事件与真实并发读取 | 约 +55 |
| T/session/{execute,messages-pagination,prompt}.test.ts、T/storage/cold.test.ts | H 无净差异 | 撤回仅本会话引入的中间测试/spy，保留 H 原断言与上游改动；各自仍跑 | 0 |
| docs/plans/daemon-session-io.md | add | 本计划与完整证据 | 含实验和审计约 1150 行 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | P 读 50/120 条产生文件写 | 完整 Part 临时排序 | 同索引次序、跨批游标、混合时排序 | 原实际 page 顺序/冷热可见性 |
| 2 | W 相同事务数产生额外帧 | 热引用重写 | 复用投影旧行，清真实冷字段 | 归档晚到替换、错误回滚 |
| 3 | Direct 首个完整参数前有假 pending；Burst/HTTP 批末才返回且重复终态 | 同事件多个入口 | 单次许可推进；只看公开提交事件的 callID/状态及 viewer 相对完成顺序，不使用墙钟阈值 | 拒绝、取消、断流、并发、元数据及插件期间同一 Part 被改写 |
| 4 | Review 逐片存全文无增量 | 绕开共用增量 | 共用正文增量，结尾/中断保存 | 文本完整、审批协议不变 |
| 5 | Summary 热刷新仍写 | 上界、游标、摘要和 mirror | 已有状态做有界变更判断 | 首次初始化与真实变更 |

使用用户已要求的真实模块和存储成本验证。按片在 B 的内存覆盖中先红、目标绿，再扩大。持久测试以 testEffect、现成 Provider/LLMServer 和公开 EventV2Bridge 提交通知或 Session 输出为准；不把探针中的 SQL、内部调用次数、实现字符串写进断言；仅保留 B 真正能检出的新增断言。中间候选的后端改动已有的部分也在 B/H 重新执行验证。

## 17. Comments

仅对读写许可与取消唤醒、归档提升必须先于旧行快照、SQLite 对空索引列的维护、复合游标与统计顺序、缺少 end 时的收尾、无变化 CAS 和测试相对进度写必要中文说明。不增加历史编号、任务记录或防御说明。保留未触及的历史注释。

## 18. Verification

### 规划期实测及反馈方法

Linux / Bun 1.4.4。命令工作目录 packages/opencode，bun -e 以动态 import 加载真实服务。B 侧先用 Bun.plugin 的 onLoad 限定 §15 九个生产文件，内容来自 git show 423a3d84d859792568248538c57a5508dfd938ab:<path>（loader ts），其余使用 H 依赖；B/H 重叠只有 partRelation 连接顺序，B 的 cold-store 使用 B 整份文件。H 无覆盖，试验候选只在内存替换更新入口。故为 B 受影响生产实现对照，并非整个历史工作树或线上二进制。无线上变更，探针仅用 :memory: 和 mkdtempDisposable 临时 WAL，W 操作前核验连接 filename。测试配置在临时 XDG 目录，合成内容与本地 TestLLMServer，不请求真实 Provider。

| Probe（bun -e 内存 harness） | 可重现构造与拒绝信号 | 本轮实际结果（基线 → 候选） |
| --- | --- | --- |
| P | 复用 .artifacts/wal-repro.test.ts 的 sizes 和填充，真实 Database.layerFromPath(:memory:)，120 消息、1460 文本，MessageV2.page(limit=50,120,300 viewer) 前后读 /proc/thread-self/io，wchar 非零退出 7；同夹具交错追加 1460 行跨批，比较最终 ID 顺序 | B 退出7，2011136/6946816/6946816 B → 0；跨批原 SQL 19214336 B，目标真实 page 为 0 且 ID 一致。 |
| W | core/test/session-projector.test.ts 的 AppNodeBuilder.build(group(Database, EventV2, SessionProjector), [[Database.node, Database.layerFromPath(fn)]])，global 项目及 session，先建 user、text 各一行，关闭实验库自动 checkpoint；分别 truncate 实验 WAL 后用 events.publish 更新同 ID 50 次 agent 或 text，passive 读 log/busy，记录额外 cold_ref 单列读取（诊断并非提交测试） | B 409 + 361 帧、额外查询 50+50，退出7 → 359 + 311 帧、额外 0，busy 0；要求比 B 少帧，不断言固定硬件时延。 |
| Burst | 使用 T/session/processor-effect.test.ts 的 boot、parallelToolCalls、provideTmpdirServer、真实 Processor.process。16 路独立 read，在第一次执行回调的 setImmediate 排入 page(limit:50, viewer)，若整批已全部启动或工具缺失即退出7。4 路最小持久测试同理。 | B 16/16 后读完，等待420 ms，总512 ms，32 个 completed，退出7；4 路 4/4、114 ms、8 completed。中间版 1/16、11 ms；仅去掉协作点时 16/16、342 ms。统一入口内存试验 1/16、9 ms、226 ms、16 completed；单次时长仅参考。 |
| Direct / Child | 本地 LLM 流 stepStart、toolCall、toolResult、stepFinish、finish；无输入流的完整调用不应暴露空壳；另用真实 SessionTools.resolve → execute，从临时目录连续读取合成 note.txt 六次，按公开事件和 executeParent 取子调用状态 | Direct B pending/running/completed → running/completed。Child B 6 pending+18 running+6 completed → 6 running+6 completed；只恢复 H tools.ts 则 12 running+6 completed，退出7，证明探针对插件重复写入敏感。 |
| Review | 同 prompt.test.ts「auto permission reviewer persists real reasoning and decision tool parts」的权限图和本地拒绝响应；发送两段 reasoning、两段 text，再合法 decision。只观察公开事件和子会话 | B 两个 Part 各4个持久快照，0 delta，退出7 → 各2快照，4 delta。退出另用原超时重试场景首轮先发 partial review 再挂起，验证打断后仍有原文。 |
| Summary | T/storage/cold.test.ts 中 addCompletedSummaryEdit 建 +first 变更，真实 SessionSummary.summarize 预热后移除临时镜像，4轮 summarize / statsOnly diff / Session.diff，检查 total_changes 及镜像 | B +24 行且重建文件，退出7 → 0 行且不重建；同统计改为 +other 两侧都读回新 patch。 |

| HTTP（同线程 Burst） | 首个 read 排入 setImmediate 时起计，经过 SDK 及 HttpApiApp.webHandler 的 promptAsync(noReply)，另取已用本地 HEAD 预热的 /tui/provider-endpoint-status；204 后继续通过 SDK 读回正文。两个 HTTP 请求和 viewer 必须在 16 个工具全部开始前完成，且同负载下三项耗时应低于 B。 | 两轮 B → 候选：确认/状态 470→45、459→40 ms，消息可读 599→118、512→106 ms，viewer 490→10、476→11 ms。第二轮两项 HTTP 和消息可见时 16→4 个已启动。 |

HTTP 的工作负载和 handler 共享主线程，使用各自的隔离服务图；noReply 分离接收与模型等待。未模拟生产网络、真实磁盘竞争或证明长期线上 3000 ms 超时消失。另做两项隔离兼容性实验（仅作验收，不新增仅区分中间版的回归断言）：

- 在 Review 的 fullStream 输入边界把 reasoning 事件替换为 start(A)、delta(A,first)、start(B)、delta(B,second)、end(A)、end(B)，另一次去掉两个 end。单引用丢 first；按类型和 ID 两轮都读回 first、second、Review complete.；首次真实超时的 partial review 也可取回。原始 Review 下 B 的三段快照数 2/4/4，0 delta；目标 2/2/2，5 delta。
- Direct 的公开 PartUpdated 监听者在 completed 后通过 Session.updatePart 把同一 Part 改为 running（与 PATCH 下游相同），读回最终状态 B 和保留全核验的候选均 error，跳读版为 running。删除跳读后单独 Burst 1/16、10 ms，总233 ms，仍只有 16 个 completed。

- 插件交错实验：§18 Child 夹具在 resolveTools 上按 T/session/execute.test.ts:2061 的 Effect.provideService 替换 Plugin.trigger。每次 tool.execute.before 且 tool=read 时，按 sessionID/callID 从 sessions.messages 找出 running 子 Part，用 Session.updatePart（与 PATCH 同一下游）将其 input 改为 {filePath:'different.txt'}，保留 output.args 实际调用 note.txt。真实 execute 完成后从 sessions.messages 取六个 read 的最终 input，并核对执行返回 hello execute。B 和内存候选均为 6 次 note.txt；拿插件前旧值比较会变成 6 次 different.txt。仅做兼容性实验，不增加只区分中间实现的断言。正常 Child 仍为 12 次公开提交；接受每次子调用保留 B 插件后的那次必要读取。

### 独立可复跑入口

在 packages/opencode 先以 SOURCE=B 执行以下命令，再以 SOURCE=target 执行同一命令（前缀环境变量）。分别要求七个子进程全部返回 7、全部返回 0，异常或缺失均失败。保留成本边界的重复验证，P 同时比较按插入父级得到的每个 Part ID，W 使用本机夹具低于 400/350 帧、busy=0、102 条历史及末值；诊断 SQL 仅供本地实验，不绑定到产品测试。Child 复用 T/session/execute.test.ts:55-98,414-471 的实际工具图和解析，两个版本执行完全相同的输入；插件改参另跑 execute/tools。HTTP 兼作 Burst。无需任何未跟踪文件。

~~~bash
SOURCE=B bun -e 'const md=await Bun.file("../../docs/plans/daemon-session-io.md").text()
const code=md.split("~~~ts session-io\n")[1].split("\n~~~")[0]
for(const name of ["P","W","Direct","Child","Review","Summary","HTTP"]){
 const r=Bun.spawnSync(["bun","-e",code],{env:{...process.env,CASE:name},timeout:90000})
 const wanted=process.env.SOURCE==="B"?7:0
 console.log(name,r.exitCode,r.stdout.toString().split("PROBE").at(-1).slice(-550))
 if(r.exitCode!==wanted){console.error(r.stderr.toString().slice(-450));process.exit(1)}
}'
~~~

<details><summary>可执行隔离探针，B 使用 Git 固定源，target 使用工作树</summary>

~~~ts session-io
{
const mode=process.env.CASE
const baseline=process.env.SOURCE==='B'
if(baseline){
 const files=[
  "packages/core/src/session/projector.ts",
  "packages/core/src/storage/cold-storage.ts",
  "packages/core/src/storage/cold-store.ts",
  "packages/opencode/src/permission/reviewer/service.ts",
  "packages/opencode/src/session/processor.ts",
  "packages/opencode/src/session/session.ts",
  "packages/opencode/src/session/summary-cache.ts",
  "packages/opencode/src/session/summary.ts",
  "packages/opencode/src/session/tools.ts"
]
 Bun.plugin({name:'baseline',setup(build){
  for(const key of files)build.onLoad({filter:new RegExp('/'+key.replaceAll('.','[.]')+'$')},()=>{
   const r=Bun.spawnSync(['git','show','423a3d84d859792568248538c57a5508dfd938ab:'+key]);if(r.exitCode)throw Error(key)
   return {contents:r.stdout.toString(),loader:'ts'}
  })
 }})
}
for (const key of Object.keys(process.env)) if (/^(OPENCODE_|OTEL_|AWS_)|_API_KEY$/.test(key)) delete process.env[key]
process.env.OPENCODE_DISABLE_MODELS_FETCH='1'
const {mkdtempDisposable}=await import('node:fs/promises');
const os=await import('node:os');
await using home=await mkdtempDisposable(os.tmpdir()+'/oc-io-');
for(const k of ['XDG_DATA_HOME','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_STATE_HOME','OPENCODE_TEST_HOME','OPENCODE_TEST_MANAGED_CONFIG_DIR'])process.env[k]=home.path+'/'+k;
process.env.OPENCODE_MODELS_PATH=process.cwd()+'/test/tool/fixtures/models-api.json';
process.env.OPENCODE_DB=':memory:';
process.env.OPENCODE_EXPERIMENTAL_EVENT_SYSTEM='true';
process.env.OPENCODE_EXPERIMENTAL_WORKSPACES='true';
const {markPluginDependenciesReady}=await import('./test/fixture/plugin');
await markPluginDependenciesReady(process.env.XDG_CONFIG_HOME+'/opencode');
if(mode==='P'||mode==='W'){
process.env.OPENCODE_DB=':memory:';
process.env.OPENCODE_TEST='1';
const {Effect}=await import('effect');
const {Database}=await import('@opencode-ai/core/database/database');
const {ProjectTable}=await import('@opencode-ai/core/project/sql');
const {SessionTable}=await import('@opencode-ai/core/session/sql');
const {SessionV1}=await import('@opencode-ai/core/v1/session');
const {MessageID,PartID}=SessionV1;
const {EventV2}=await import('@opencode-ai/core/event');
const {SessionProjector}=await import('@opencode-ai/core/session/projector');
const {LayerNode}=await import('@opencode-ai/core/effect/layer-node');
const {AppNodeBuilder}=await import('@opencode-ai/core/effect/app-node-builder');
if(mode==='P'){
const fn=':memory:'; const {MessageV2}=await import('./src/session/message-v2.ts'); const fs=await import('node:fs');const io=()=>Object.fromEntries(fs.readFileSync('/proc/thread-self/io','utf8').trim().split('\n').map(line=>{const [key,v]=line.split(': ');return [key,Number(v)]}))
const measure=(kind,start,at,extra)=>{
 const end=io();console.log('PROFILE',kind,JSON.stringify({ms:Math.round(performance.now()-at),syscw:end.syscw-start.syscw,wchar:end.wchar-start.wchar,dirty:end.write_bytes-start.write_bytes,cancel:end.cancelled_write_bytes-start.cancelled_write_bytes,...extra}))
};
const group=LayerNode.group([Database.node,EventV2.node,SessionProjector.node]);const layer=AppNodeBuilder.build(group,[[Database.node,Database.layerFromPath(fn)]]);await Effect.runPromise(Effect.gen(function*(){const db=yield* Database.Service;if(db.filename!==fn)throw Error('not isolated');const events=yield* EventV2.Service;const sync=db.sync,native=sync.$client;const sessionID='ses_12345678901234567890123456',messageID='msg_12345678901234567890123456';sync.insert(ProjectTable).values({id:'global',worktree:'/',sandboxes:[]}).onConflictDoNothing().run();sync.insert(SessionTable).values({id:sessionID,project_id:'global',directory:'/',title:'test',slug:'test',version:'test'}).run();const chat={id:sessionID}; const ids=Array.from({length:120},()=>MessageID.ascending())
 const sizes=[[364,337],[66,773],[406,1390],[127,2845],[321,5794],[115,11129],[53,21497],[8,44289]].flatMap(([n,s])=>Array(n).fill(s))
 const messages=native.query('insert into message(id,session_id,time_created,time_updated,data) values(?,?,?,?,?)')
 const parts=native.query('insert into part(id,message_id,session_id,time_created,time_updated,data) values(?,?,?,?,?,?)')
 native.transaction(()=>{
  for(const [i,id] of ids.entries())messages.run(id,chat.id,1000+i,1000+i,JSON.stringify({role:'user',agent:'test',model:{providerID:'test',modelID:'test'},time:{created:1000+i}}))
  for(let i=0;i<sizes.length;i++)parts.run(PartID.ascending(),ids[Math.floor(i*120/sizes.length)],chat.id,1000+i,1000+i,JSON.stringify({type:'text',text:'a'.repeat(sizes[(i*313)%sizes.length]-25)}))
 })()
 console.log('PROFILE fixture',native.query('select count(*) n, sum(octet_length(data)) bytes from part where session_id=?').all(chat.id),native.query('pragma temp_store').all())
 messages.finalize();parts.finalize();
let large=false;for(const limit of [50,120,300,120]){
 if(large){
 const insert=native.query('insert into part(id,message_id,session_id,time_created,time_updated,data) values(?,?,?,?,?,?)')
 native.transaction(()=>{for(let i=0;i<sizes.length;i++)insert.run(PartID.ascending(),ids[i%120],chat.id,5000+i,5000+i,JSON.stringify({type:'text',text:'b'.repeat(sizes[i]-25)}))})()
 insert.finalize()
 }
 const rows=native.query('select id,message_id from part order by message_id,id').all()
 const keep=ids.slice(-limit), expected=keep.flatMap(id=>rows.filter(r=>r.message_id===id).map(r=>r.id))
 const start=io(),at=performance.now()
 const data=yield* MessageV2.page({sessionID,limit,messageProjection:limit===300?'viewer':undefined})
 const w=io().wchar-start.wchar
 measure('page.'+limit,start,at,{rows:expected.length})
 if(data.items.map(m=>m.info.id).join()!==keep.join()||data.items.flatMap(m=>m.parts.map(p=>p.id)).join()!==expected.join())throw Error('page')
 if(w)process.exitCode=7
 if(limit===300)large=true
}
}).pipe(Effect.provide(layer)));Bun.gc(true);await Bun.sleep(100);Bun.gc(true)
}else{
const fn=home.path+'/bench.db';
const group=LayerNode.group([Database.node,EventV2.node,SessionProjector.node]);const layer=AppNodeBuilder.build(group,[[Database.node,Database.layerFromPath(fn)]]);await Effect.runPromise(Effect.gen(function*(){const db=yield* Database.Service;if(db.filename!==fn)throw Error('not isolated');const events=yield* EventV2.Service;const sync=db.sync,native=sync.$client;const sessionID='ses_12345678901234567890123456',messageID='msg_12345678901234567890123456';sync.insert(ProjectTable).values({id:'global',worktree:'/',sandboxes:[]}).onConflictDoNothing().run();sync.insert(SessionTable).values({id:sessionID,project_id:'global',directory:'/',title:'test',slug:'test',version:'test'}).run();const chat={id:sessionID};const msg=i=>events.publish(SessionV1.Event.MessageUpdated,{sessionID,info:{id:messageID,sessionID,role:'user',agent:'test'+i,time:{created:1},model:{providerID:'test',modelID:'test'}}});const part=i=>events.publish(SessionV1.Event.PartUpdated,{sessionID,time:i+1,part:{type:'text',id:'prt_12345678901234567890123456',messageID,sessionID,text:'data'+i}});yield* msg(0);yield* part(0);native.exec('pragma wal_autocheckpoint=0');const check=(mode)=>{using s=native.prepare('pragma wal_checkpoint('+mode+')');return s.all()[0]};
for(const write of [msg,part]){check('truncate');const at=performance.now();for(let i=1;i<=50;i++)yield* write(i);const r=check('passive');console.log({type:write===msg?'message':'part',ms:Math.round(performance.now()-at),log:r.log,busy:r.busy});if(r.busy||r.log<=0||r.log>=(write===msg?400:350))process.exitCode=7}
const {MessageV2}=yield* Effect.promise(()=>import('./src/session/message-v2'))
const last=yield* MessageV2.get({sessionID,messageID})
if(last.info.agent!=='test50'||last.parts[0]?.text!=='data50'||native.query('select count(*) n from event where aggregate_id=?').get(sessionID).n!==102)throw Error('history')
}).pipe(Effect.provide(layer)));Bun.gc(true);await Bun.sleep(100);Bun.gc(true)
}
}else{
const { SessionV1 }=await import("@opencode-ai/core/v1/session");
const { Database }=await import("@opencode-ai/core/database/database");
const { SessionRequestUsage }=await import("@opencode-ai/core/session/request-usage");
const { LayerNode }=await import("@opencode-ai/core/effect/layer-node");
const { LayerNodePlatform }=await import("@opencode-ai/core/effect/app-node-platform");
const { EventV2Bridge }=await import("./src/event-v2-bridge");
const { tool }=await import("ai");
const { Cause, Effect, Exit, Fiber, Layer, Schema, Scope, Stream }=await import("effect");
const path=(await import("path")).default;
const z=(await import("zod")).default;
const { Provider }=await import("./src/provider/provider");
const { Session }=await import("./src/session/session");
const { Image }=await import("./src/image/image");
const { LLM }=await import("./src/session/llm");
const { MessageV2 }=await import("./src/session/message-v2");
const { SessionProcessor }=await import("./src/session/processor");
const { SessionPrompt }=await import("./src/session/prompt");
const { MessageID, PartID, SessionID }=await import("./src/session/schema");
const { SessionStatus }=await import("./src/session/status");
const { SessionSummary }=await import("./src/session/summary");
const { CrossSpawnSpawner }=await import("@opencode-ai/core/cross-spawn-spawner");
const { provideTmpdirInstance, provideTmpdirServer }=await import("./test/fixture/fixture");
const { TestClock }=await import("effect/testing");
const { httpError, raw, reply, TestLLMServer }=await import("./test/lib/llm-server");
const { RuntimeFlags }=await import("./src/effect/runtime-flags");
const { tokenAccounting }=await import("./src/token/accounting");
const { ProviderV2 }=await import("@opencode-ai/core/provider");
const { ModelV2 }=await import("@opencode-ai/core/model");
const { SessionProjector }=await import("@opencode-ai/core/session/projector");
const { LLMClient, LLMEvent }=await import("@opencode-ai/llm");
const { Plugin }=await import("./src/plugin");
if(mode==='Summary'){
const {Storage}=await import('./src/storage/storage');const {sql}=await import('drizzle-orm');const {TestInstance,withTmpdirInstance}=await import('./test/fixture/fixture');const layer=LayerNode.compile(LayerNode.group([Session.node,MessageV2.node,SessionProjector.node,SessionSummary.node,Database.node,EventV2Bridge.node,Storage.node,CrossSpawnSpawner.node]));
const addCompletedSummaryEdit = (
  sessions: Session.Interface,
  input: {
    sessionID: SessionID
    directory: string
    file: string
    patch: string
    userID?: MessageID
    assistantID?: MessageID
    created?: number
  },
) =>
  Effect.gen(function* () {
    const userID = input.userID ?? MessageID.ascending()
    yield* sessions.updateMessage({
      id: userID,
      sessionID: input.sessionID,
      role: "user",
      time: { created: input.created ?? Date.now() },
      agent: "build",
      model: { providerID: ProviderV2.ID.make("test-provider"), modelID: ModelV2.ID.make("test-model") },
    })
    const assistantID = input.assistantID ?? MessageID.ascending()
    yield* sessions.updateMessage({
      id: assistantID,
      sessionID: input.sessionID,
      role: "assistant",
      parentID: userID,
      modelID: ModelV2.ID.make("test-model"),
      providerID: ProviderV2.ID.make("test-provider"),
      mode: "build",
      agent: "build",
      path: { cwd: input.directory, root: input.directory },
      cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      time: { created: input.created ?? Date.now(), completed: input.created ?? Date.now() },
    })
    const partID = PartID.ascending()
    const additions = input.patch.split("\n").filter((line) => line.startsWith("+")).length
    const deletions = input.patch.split("\n").filter((line) => line.startsWith("-")).length
    yield* sessions.updatePart({
      id: partID,
      sessionID: input.sessionID,
      messageID: assistantID,
      type: "tool",
      callID: partID,
      tool: "edit",
      state: {
        status: "completed",
        input: { file: input.file },
        output: "",
        title: "edit",
        metadata: {
          filediff: { file: path.join(input.directory, input.file), patch: input.patch, additions, deletions },
        },
        time: { start: Date.now(), end: Date.now() },
      },
      time: { start: Date.now() },
    })
    return { messageID: userID, partID, assistantID, userID }
  })
await Effect.runPromise(Effect.gen(function*(){
      const sessions = yield* Session.Service
      const summary = yield* SessionSummary.Service
      const storage = yield* Storage.Service
      const database = yield* Database.Service
      const session = yield* sessions.create({ title: "Repeated summary" })
      const edit = yield* addCompletedSummaryEdit(sessions, {
        sessionID: session.id, directory: session.directory, file: "example.ts", patch: "+first\n",
      })
      const input = { sessionID: session.id, messageID: edit.messageID }
      yield* summary.summarize(input)
      const expected = yield* summary.diff(input)
const key=['session_diff',session.id];yield* storage.remove(key); const count=()=>database.sync.get(sql`select total_changes() n`).n;const n=count();for(let j=0;j<4;j++){yield* summary.summarize(input);yield* summary.diff({sessionID:session.id,statsOnly:true});yield* sessions.diff(session.id)}const mirror=Exit.isSuccess(yield* Effect.exit(storage.read(key)));const changed=count()-n
      const part = yield* sessions.getPart({ sessionID: session.id, messageID: edit.assistantID, partID: edit.partID })
      if (part?.type !== "tool" || part.state.status !== "completed") throw new Error("Missing completed edit")
      yield* sessions.updatePart({ ...part, state: { ...part.state, metadata: {
        filediff: { file: "example.ts", patch: "+other\n", additions: 1, deletions: 0 },
      } } })
      yield* summary.summarize(input)
const after=(yield* summary.diff(input))[0]?.patch
console.log('PROBE',{mirror,changed,after});if(after!=='+other\n'||expected[0]?.patch!=='+first\n')throw Error('patch')
if(mirror||changed!==0)process.exitCode=7}).pipe(withTmpdirInstance(),Effect.scoped,Effect.provide(layer)));Bun.gc(true)
}else{
const summary = Layer.succeed(
  SessionSummary.Service,
  SessionSummary.Service.of({
    summarize: () => Effect.void,
    diff: () => Effect.succeed([]),
    computeDiff: () => Effect.succeed([]),
  }),
)

const ref = {
  providerID: ProviderV2.ID.make("test"),
  modelID: ModelV2.ID.make("test-model"),
}

const cfg = {
  provider: {
    test: {
      name: "Test",
      id: "test",
      env: [],
      npm: "@ai-sdk/openai-compatible",
      models: {
        "test-model": {
          id: "test-model",
          name: "Test Model",
          attachment: false,
          reasoning: false,
          temperature: false,
          tool_call: true,
          release_date: "2025-01-01",
          limit: { context: 100000, output: 10000 },
          cost: { input: 0, output: 0 },
          options: {},
        },
      },
      options: {
        apiKey: "test-key",
        baseURL: "http://localhost:1/v1",
      },
    },
  },
}

function providerCfg(url: string, options: Record<string, unknown> = {}) {
  return {
    ...cfg,
    provider: {
      ...cfg.provider,
      test: {
        ...cfg.provider.test,
        options: {
          ...cfg.provider.test.options,
          ...options,
          baseURL: url,
        },
      },
    },
  }
}

function agent(): Agent.Info {
  return {
    name: "build",
    mode: "primary",
    options: {},
    permission: [{ permission: "*", pattern: "*", action: "allow" }],
  }
}

function defer<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const user = Effect.fn("TestSession.user")(function* (sessionID: SessionID, text: string) {
  const session = yield* Session.Service
  const msg = yield* session.updateMessage({
    id: MessageID.ascending(),
    role: "user",
    sessionID,
    agent: "build",
    model: ref,
    time: { created: Date.now() },
  })
  yield* session.updatePart({
    id: PartID.ascending(),
    messageID: msg.id,
    sessionID,
    type: "text",
    text,
  })
  return msg
})

const assistant = Effect.fn("TestSession.assistant")(function* (
  sessionID: SessionID,
  parentID: MessageID,
  root: string,
) {
  const session = yield* Session.Service
  const msg: SessionV1.Assistant = {
    id: MessageID.ascending(),
    role: "assistant",
    sessionID,
    mode: "build",
    agent: "build",
    path: { cwd: root, root },
    cost: 0,
    tokens: {
      total: 0,
      input: 0,
      output: 0,
      reasoning: 0,
      cache: { read: 0, write: 0 },
    },
    modelID: ref.modelID,
    providerID: ref.providerID,
    parentID,
    time: { created: Date.now() },
  }
  yield* session.updateMessage(msg)
  return msg
})

const root = LayerNode.group([
  SessionProcessor.node,
  Session.node,
  SessionProjector.node,
  Provider.node,
  Database.node,
  EventV2Bridge.node,
  SessionStatus.node,
  CrossSpawnSpawner.node,
])
const replacements = [
  [SessionSummary.node, summary],
  [RuntimeFlags.node, RuntimeFlags.layer({ experimentalEventSystem: true })],
] as const
const env = LayerNode.compile(
  LayerNode.group([root, LayerNode.make({ service: TestLLMServer, layer: TestLLMServer.layer, deps: [] })]),
  replacements,
)
const boot = Effect.fn("test.boot")(function* () {
  const processors = yield* SessionProcessor.Service
  const session = yield* Session.Service
  const provider = yield* Provider.Service
  return { processors, session, provider }
})
function parallelToolCalls(calls: Array<{ id: string; name: string; args: string }>) {
  const head: unknown[] = [
    { id: "chatcmpl-test", object: "chat.completion.chunk", choices: [{ delta: { role: "assistant" } }] },
  ]
  for (let i = 0; i < calls.length; i++) {
    head.push(
      {
        id: "chatcmpl-test",
        object: "chat.completion.chunk",
        choices: [
          {
            delta: {
              tool_calls: [
                { index: i, id: calls[i].id, type: "function", function: { name: calls[i].name, arguments: "" } },
              ],
            },
          },
        ],
      },
      {
        id: "chatcmpl-test",
        object: "chat.completion.chunk",
        choices: [{ delta: { tool_calls: [{ index: i, function: { arguments: calls[i].args } }] } }],
      },
    )
  }
  return raw({
    head,
    tail: [
      { id: "chatcmpl-test", object: "chat.completion.chunk", choices: [{ delta: {}, finish_reason: "tool_calls" }] },
    ],
  })
}
if(mode==='Direct'){
const providerErrorLLM=Layer.succeed(LLM.Service,LLM.Service.of({stream:()=>Stream.make(LLMEvent.stepStart({index:0}),LLMEvent.toolCall({id:"a",name:"read",input:{path:"a"},providerExecuted:true}),LLMEvent.toolResult({id:"a",name:"read",result:{type:"text",value:"ok"},providerExecuted:true}),LLMEvent.stepFinish({index:0,reason:"stop"}),LLMEvent.finish({reason:"stop"}))}));const graph=LayerNode.compile(root,[...replacements,[LLM.node,providerErrorLLM]]);
await Effect.runPromise(provideTmpdirInstance(dir=>Effect.gen(function*(){
        const { processors, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const parent = yield* user(chat.id, "read files")
        const msg = yield* assistant(chat.id, parent.id, dir)
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const handle = yield* processors.create({ assistantMessage: msg, sessionID: chat.id, model })
const events=yield* EventV2Bridge.Service;const states=[];const off=yield* events.listen(evt=>Effect.sync(()=>{if(evt.type==='message.part.updated'&&evt.data.part.type==='tool')states.push(evt.data.part.state.status)}));yield* handle.process({user:parent,sessionID:chat.id,model,agent:agent(),system:[],messages:[{role:'user',content:'read'}],tools:{}});yield* off;console.log('PROBE',{states});if(states.join()!=='running,completed')process.exitCode=7}),{config:cfg}).pipe(Effect.scoped,Effect.provide(graph)));Bun.gc(true)
}else if(mode==='Child'){
const { FSUtil }=await import("@opencode-ai/core/fs-util");
const { Agent }=await import("./src/agent/agent");
const { Config }=await import("./src/config/config");
const { MCP }=await import("./src/mcp");
const { Permission }=await import("./src/permission");
const { SessionGoal }=await import("./src/session/goal");
const { SessionTools }=await import("./src/session/tools");
const { ToolRegistry }=await import("./src/tool/registry");
const { Truncate }=await import("./src/tool/truncate");
const { InstanceState }=await import("./src/effect/instance-state");
const { ProviderTest }=await import("./test/fake/provider");
const { TestConfig }=await import("./test/fixture/config");
const { TestInstance, disposeAllInstancesEffect, withTmpdirInstance }=await import("./test/fixture/fixture");
const { Question }=await import("./src/question");
const { SessionRevert }=await import("./src/session/revert");
const provider = ProviderTest.fake()
const shell = process.platform === "win32" ? Bun.which("pwsh") ?? Bun.which("powershell") : Bun.which("bash")
const layer = (flags: Partial<RuntimeFlags.Info> = {}, http?: HttpClient.HttpClient, codemode?: ConfigV1.Info["codemode"], env: Record<string, string | undefined> = {}, permission: ConfigV1.Info["permission"] = { "*": "allow" }) =>
  LayerNode.compile(
    LayerNode.group([
      ToolRegistry.node, EventV2Bridge.node,
      FSUtil.node,
      Agent.node,
      Session.node,
      SessionProcessor.node,
      SessionGoal.node,
      Plugin.node,
      Permission.node,
      MCP.node,
      Truncate.node,
      RuntimeFlags.node,
      SessionProjector.node,
      Question.node,
      SessionSummary.node,
      SessionRevert.node,
    ]),
    [
      [Provider.node, provider.layer],
      [
        Config.node,
        TestConfig.layer({
          get: () => Effect.succeed({ codemode, permission, shell: shell ?? undefined }),
          directories: () =>
            InstanceState.directory.pipe(Effect.map((directory) => [path.join(directory, ".opencode")])),
        }),
      ],
      [RuntimeFlags.node, RuntimeFlags.layer({ client: "cli", ...flags })],
      [
        MCP.node,
        Layer.mock(MCP.Service, {
          tools: () => Effect.succeed({}),
          clients: () => Effect.succeed({}),
        }),
      ],

    ],
  )
const resolveTools = Effect.fn("TestExecute.resolveTools")(function* (
  model = provider.model,
  userTools?: Record<string, boolean>,
  promptOps?: TaskPromptOps,
  sessionID?: SessionID,
) {
  const instance = yield* TestInstance
  const sessions = yield* Session.Service
  const agents = yield* Agent.Service
  const processors = yield* SessionProcessor.Service
  const goalSvc = yield* SessionGoal.Service
  const session = sessionID ? yield* sessions.get(sessionID) : yield* sessions.create()
  const agent = yield* agents.get("build")
  const user = yield* sessions.updateMessage({
    id: MessageID.ascending(),
    sessionID: session.id,
    role: "user",
    agent: "build",
    model: { modelID: model.id, providerID: model.providerID },
    time: { created: Date.now() },
  })
  const message = yield* sessions.updateMessage({
    id: MessageID.ascending(),
    sessionID: session.id,
    role: "assistant",
    parentID: user.id,
    agent: "build",
    mode: "build",
    path: { cwd: instance.directory, root: instance.directory },
    modelID: model.id,
    providerID: model.providerID,
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    time: { created: Date.now() },
  })
  const processor = yield* processors.create({ assistantMessage: message, sessionID: session.id, model })
  const tools = yield* SessionTools.resolve({
    agent,
    model,
    session,
    processor,
    goalSvc,
    userTools,
    bypassAgentCheck: false,
    messages: [],
    loadGoalTurn: Effect.succeed({ id: user.id, userInitiated: true }),
    promptOps: promptOps ?? {
      cancel: () => Effect.die("Unexpected child Session cancellation"),
      resolvePromptParts: () => Effect.die("Unexpected prompt expansion"),
      prompt: () => Effect.die("Unexpected provider turn"),
    },
  })
  return { tools: tools.tools, instructions: tools.instructions, sessions, session, processor, user, agent }
})
await Effect.runPromise(Effect.gen(function*(){
 const events=yield* EventV2Bridge.Service
 const history=new Map()
 const off=yield* events.listen(evt=>Effect.sync(()=>{
  if(evt.type!==SessionV1.Event.PartUpdated.type)return
  const p=evt.data.part
  if(p.type!=='tool'||p.metadata?.executeParent!=='execute-files')return
  history.set(p.callID,[...(history.get(p.callID)??[]),p.state.status])
 }))
 yield* Effect.addFinalizer(()=>off)
 const instance=yield* TestInstance
 yield* Effect.promise(()=>Bun.write(path.join(instance.directory,'note.txt'),'hello execute'))
 const {tools}=yield* resolveTools()
 const result=yield* Effect.promise(()=>Promise.resolve(tools.execute.execute({code:
  'const values=[];for(let i=0;i<6;i++){const item=await tools.$opencode.read({filePath:"note.txt"});values.push(item.content)}return values'
 },{toolCallId:'execute-files',abortSignal:new AbortController().signal,messages:[]})))
 const states=[...history.values()]
 console.log('PROBE',{states,success:result.output.includes('hello execute')})
 if(states.length!==6||!result.output.includes('hello execute'))throw Error('execute')
 if(states.some(x=>x.join()!=='running,completed'))process.exitCode=7
}).pipe(withTmpdirInstance(),Effect.scoped,Effect.provide(layer())))
}else if(mode==='Review'){
const {Permission}=await import('./src/permission/index');const {PermissionReviewer}=await import('./src/permission/reviewer/service');const {PermissionSessionCache}=await import('./src/permission/cache/session-cache');const {PermissionCircuitBreaker}=await import('./src/permission/reviewer/circuit-breaker');

const graph=LayerNode.compile(LayerNode.group([root,Permission.node,PermissionReviewer.node,PermissionSessionCache.node,PermissionCircuitBreaker.node,LayerNode.make({service:TestLLMServer,layer:TestLLMServer.layer,deps:[]})]),replacements);await Effect.runPromise(provideTmpdirServer(({dir,llm})=>Effect.gen(function*(){
      const permissions = yield* Permission.Service
      const sessions = yield* Session.Service
      const chat = yield* sessions.create({ title: "Reviewer stream" })
      const events = yield* EventV2Bridge.Service
      const writes: string[] = []
      const deltas: string[] = []
      const off = yield* events.listen((event) => Effect.sync(() => {
        if (event.type === SessionV1.Event.PartUpdated.type) {
          writes.push(Schema.decodeUnknownSync(SessionV1.Event.PartUpdated.data)(event.data).part.id)
        }
        if (event.type === MessageV2.Event.PartDelta.type) {
          deltas.push(Schema.decodeUnknownSync(MessageV2.Event.PartDelta.data)(event.data).delta)
        }
      }))
      yield* Effect.addFinalizer(() => off)
const command='rm "mock file with spaces.txt"';
      yield* llm.push(reply().text('partial review').hang().item())
      yield* llm.push(
        reply()
          .reason("part ")
          .reason("two")
          .text("Review ")
          .text("complete.")
          .tool("permission_review_decision", {
            outcome: "deny",
            risk_level: "high",
            user_authorization: "unknown",
            rationale: "mock rejection",
          })
          .item(),
      )

      yield* permissions
        .ask({
          sessionID: chat.id,
          permission: "bash",
          patterns: [command],
          metadata: { command, agent: "auto" },
          always: ["*"],
          ruleset: [{ permission: "bash", pattern: "*", action: "auto" }],
        })
        .pipe(Effect.flip)

      const reviewer = (yield* sessions.children(chat.id)).find((item) => item.agent === "permission-reviewer")
if(!reviewer)throw Error('absent reviewer');const msgs=yield* MessageV2.filterCompactedEffect(reviewer.id);const parts=msgs.flatMap(m=>m.info.role==='assistant'?m.parts:[]).filter(p=>p.type==='reasoning'||p.type==='text');const persisted=parts.map(p=>writes.filter(id=>id===p.id).length);console.log('PROBE',{texts:parts.map(p=>p.text),persisted,deltas:deltas.length,parts:parts.length});if(parts.map(p=>p.text).join()!=='partial review,part two,Review complete.')throw Error('history');if(persisted.some(x=>x!==2)||deltas.length!==5)process.exitCode=7}),{config:url=>({...providerCfg(url),permission:{auto_review:{timeout_ms:800}}})}).pipe(Effect.scoped,Effect.provide(graph)));Bun.gc(true)
}else if(mode==='HTTP'){
delete process.env.OPENCODE_SERVER_PASSWORD;delete process.env.OPENCODE_SERVER_USERNAME;
const {createOpencodeClient}=await import('@opencode-ai/sdk/v2');const {initProjectors}=await import('./src/server/projectors');initProjectors();const {HttpApiApp}=await import('./src/server/routes/instance/httpapi/server');const server=HttpApiApp.webHandler();const call=req=>server.handler(req,HttpApiApp.context);const http=await import('node:http');const head=http.createServer((req,res)=>{res.writeHead(204);res.end()});await new Promise(r=>head.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+head.address().port;const directory=home.path;const sdk=createOpencodeClient({baseUrl:'http://localhost',directory,fetch:req=>call(req)});const session=(await sdk.session.create({title:'load-test'})).data;if(!session)throw Error('sdk create');const status=async()=>{const r=await call(new Request('http://localhost/tui/provider-endpoint-status?url='+encodeURIComponent(url),{headers:{'x-opencode-directory':directory}}));if(r.status!==200||(await r.json()).status!=='ok')throw Error('status')};await status();
const send=async()=>{const sessionID=session.id;const p=await sdk.session.promptAsync({sessionID,agent:'build',model:{providerID:'test',modelID:'test-model'},noReply:true,parts:[{type:'text',text:'io-probe'}]});if(p.response.status!==204)throw Error('reject '+p.response.status);const ack=performance.now();for(let i=0;i<200;i++){const page=await sdk.session.messages({sessionID,limit:50});if(page.data?.some(m=>m.parts.some(p=>p.type==='text'&&p.text==='io-probe')))return [ack,performance.now()];await Bun.sleep(10)}throw Error('not visible')};
const ticket=Promise.withResolvers();let start=0,countHttp=0;const testHTTP=async()=>{const [end,[ack,visible]]=await Promise.all([status().then(()=>performance.now()),send()]);return {ack:Math.round(ack-start),visible:Math.round(visible-start),endpoint:Math.round(end-start),countHttp}};

await Effect.runPromise(provideTmpdirServer(({dir,llm})=>Effect.gen(function*(){
        const { processors, session, provider } = yield* boot()
        const chat = yield* session.create({})
        const parent = yield* user(chat.id, "read files")
        const msg = yield* assistant(chat.id, parent.id, dir)
        const model = yield* provider.getModel(ref.providerID, ref.modelID)
        const handle = yield* processors.create({ assistantMessage: msg, sessionID: chat.id, model })
        const calls = Array.from({length:16},(_,i)=>String(i)).map((path) => ({
          id: "read_" + path,
          name: "read",
          args: JSON.stringify({ path }),
        }))
        yield* llm.push(parallelToolCalls(calls))
        const {sync}=yield* Database.Service;const count=()=>sync.$client.query("select total_changes() n").get().n;const before=count();const origin=performance.now();let ready=0;let started=0
        const queued = defer<void>()
        const reader = yield* Effect.gen(function* () {
          yield* Effect.promise(() => queued.promise)
          const page = yield* MessageV2.page({ sessionID: chat.id, limit: 50, messageProjection: "viewer" })
          return { started, lag: Math.round(performance.now()-ready),ids: page.items.map((item) => item.info.id) }
        }).pipe(Effect.forkChild)
        const read = tool({
          description: "read",
          inputSchema: z.object({ path: z.string() }),
          execute: async ({ path }) => {
            started++
            countHttp=started;if(started===1){start=ready=performance.now();setImmediate(()=>{queued.resolve();ticket.resolve(testHTTP())})}
            return { output: path }
          },
        })
        yield* handle.process({
          user: parent,
          sessionID: chat.id,
          model,
          agent: agent(),
          system: [],
          messages: [{ role: "user", content: "read files" }],
          tools: { read },
        })

const page=yield* Fiber.join(reader);const parts=yield* MessageV2.parts(msg.id);const states=sync.$client.query("select data ->> '$.part.state.status' status,count(*) n from event where aggregate_id=? and data->>'$.part.type'='tool' group by 1").all(chat.id);const stats=yield* Effect.promise(()=>ticket.promise);console.log('PROBE',{...stats,totalMs:Math.round(performance.now()-origin),started,during:page.started,lag:page.lag,changes:count()-before,states});if(parts.filter(p=>p.type==="tool"&&p.state.status==="completed").length!==16||states.find(s=>s.status==="completed")?.n!==16||stats.countHttp===16||started!==16||page.started>=16||states.find(s=>s.status==='running')?.n!==16)process.exitCode=7; }),{config:url=>providerCfg(url)}).pipe(Effect.scoped,Effect.provide(env)));Bun.gc(true);head.close();await server.dispose();
}else throw Error('unknown probe')
}
}
}
process.exit(process.exitCode??0)
~~~

</details>

完整验证命令（不并发运行高负载套件与耗时基准；整包由仓库策略判断）：

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| bun test test/session/processor-effect.test.ts --timeout 30000 --only-failures -t 'preserves successful tool metadata|provider-executed error results|burst of parallel|pending tools as aborted' | packages/opencode | 公开 Tool 事件、并发、取消 |
| bun test ./.artifacts/wal-repro.test.ts --timeout 30000 | packages/opencode | 本地忽略探针，真实 page、排序对照、跨批，结合 P/W/Burst/Direct/Child/Review/Summary 各自上述独立观测 |
| bun test test/storage/cold.test.ts test/storage/cold-v3.test.ts test/session/summary-tool-diff.test.ts test/permission/reviewer-service.test.ts test/session/tools.test.ts --timeout 30000 --only-failures | packages/opencode | 冷存储、摘要、权限、插件 |
| bun test test/session/processor-effect.test.ts test/session/execute.test.ts test/session/prompt.test.ts test/session/messages-pagination.test.ts test/server/session-messages.test.ts test/tool/shell.test.ts test/session/stale-turn.test.ts --timeout 30000 --only-failures | packages/opencode | 消息、工具、传输、取消、实际调用 |
| bun test test/event.test.ts test/session-projector.test.ts test/session-history.test.ts test/session-info-selection.test.ts test/session-tool-progress.test.ts --timeout 30000 --only-failures | packages/core | 事务、重放、scope、归档、统计、进度 |
| bun typecheck | packages/core 以及 packages/opencode 分别执行 | 类型约束 |
| git diff --check；git diff --stat HEAD；git status --short --branch | 仓库根 | 范围和空白 |
| bun script/guard/gate.ts stop --files packages/core/src/session/projector.ts,packages/core/src/storage/cold-storage.ts,packages/core/src/storage/cold-store.ts,packages/opencode/src/permission/reviewer/service.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/session.ts,packages/opencode/src/session/summary-cache.ts,packages/opencode/src/session/summary.ts,packages/opencode/src/session/tools.ts,packages/opencode/test/session/processor-effect.test.ts | 仓库根 | 会话 Gate（还原到 H 的文件无净差异） |
| bun script/guard/gate.ts commit --message "$msg"（临时索引 git read-tree HEAD 后仅 git add -- 任务路径，msg 为拟提交的中文多行信息文件；包含 stagedSize） | 仓库根，仅任务文件临时索引 | 预检后再正常走实际 git commit 钩子 |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 | 唯一计划 |
| Files modified | 10 | 9 个生产文件 + 1 个公共测试文件；只改确有必要的生产者调用点，接口变化限定在存储内部、处理器私有变换和共享纯比较/增量接口 |
| Files deleted | 0 | 仅还原中间差异 |
| Production lines | 约 +200/-260 | 以替换旧分支为主，避免业务接口扩散；按 H 比较，争取总 hunk、总增删都低于中间版 58、513 |
| Test lines | 约 +55 | 复用已有服务图、回归用户行为 |
| Generated lines | 0 | 无协议、schema、生成链变化 |

## 20. Real Risks and Open Decisions

热/归档共存时必须维持排序和引用；重复声明不能覆盖实际终态或擦掉插件/审核身份；不能把应计费的事件等同于快照相同；游标不变时仍校验并发失效。测试覆盖与限制见 §16、§18。

### Open Decisions Requiring the User

无。用户已授权工作区调整、隔离实验和 verified 后限定路径提交，未授权部署或推送。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| F-01 关联事件合批与重放通知边界 | C/event.ts:246,360,401；effect-drizzle-sqlite session.ts:146 | 多个合法事件仍各自提交；直接外包事务可能在 savepoint 后提前通知 | planning |
| F-02 NFS 与长期在线归因 | 原 Profile、W 为同机隔离库 | 日常 NFS 等待、检查点及子进程写入仍可能存在，未迁库 | planning |

### Rejected Speculation

不能由相同页号推导删除索引、普遍丢事件，也不推测泄漏、驱动并发度不足或自动扩大队列；没有证据支持增加后台写回、全局内存排序、跨请求缓存和前端容错。

## 21. Audit Contract

独立 auditor 读取本文件和完整原始要求，重建调用链，按 policy 每轮全量审计 B 至目标所有实际任务 hunk（H 上游差异单列）、双向映射、职责、红灯、主路径、注释、行为、Gate 与无 fallback。任何遗漏、超出批准范围或实质性缺口按证据判定；后续轮遵守 Re-audit Rounds。方案最多 6 轮，实现最多 3 轮。连续 3 次调用失败记录 independent-audit-unavailable。仅准确 revision 获 No blocking findings 和 APPROVE 并原样登记后转阶段；实质修改递增并清空授权。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 1–21 | 首次提交 | 固定 B 起的完整范围 |
| R2 | 4、6–8、10、12–16、18–20 | B-01 按类型和 ID 跟踪活动片段；B-02 撤掉 terminal 及全部跳读；B-03 同负载 HTTP 确认、消息可见、状态对照；B-04 附独立可运行探针与判据；N-01 补 --message | I1 明确发送与侧栏，I3 保留原结算，I4 覆盖交错；无新生产或测试文件 |
| R3 | 18 | B-05 删除按版本补写的模拟调用，改用真实 SessionTools 与 execute、公开 PartUpdated；N-02 以 §23 实算 | 不变更生产设计、不变量、文件与提交测试 |
| R4 | 4、6、9–10、12–16、18 | 实施审计 B-06：插件前读值不可判定是否免写，改为在既有 updateToolCall 回调比较最新输入；验证外部更新与未变写入量 | 删去跨 hook 旧值比较，保留 B 的读取及父调用分支；I3 不变，无新接口、文件或持久断言 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02、B-03、B-04 | N-01；F-01、F-02 | BLOCK | ses_d7fca2f7affevN1lBI5Cykamr7 |
| 2 | R2 | yes | B-05 | N-02；F-01、F-02 | BLOCK | ses_d7fca2f7affevN1lBI5Cykamr7 |
| 3 | R3 | yes | No blocking findings | N-02；F-01、F-02 | APPROVE | ses_d7fca2f7affevN1lBI5Cykamr7 |
| 4 | R4 | yes | No blocking findings | F-01、F-02 | APPROVE | ses_d7fca2f7affevN1lBI5Cykamr7 |

<details><summary>R1 · 1 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

**R1 审计结论：BLOCK。** 公共存储层的优化方向合理，但当前方案存在两处可达的行为回归，且尚未建立覆盖发送消息和 `offline` 的性能验收。

### B-01 审查流切换推理片段时会丢失已接收的正文

- **Violated invariant:** I4，已经接收的推理正文在正常结束及中断后均可恢复。
- **Evidence class:** reachable
- **Producer and execution path:** Copilot Responses → AI SDK `fullStream` → `PermissionReviewer.runReviewerStream` → `Session.appendTextDelta`。同一 reasoning item 可以产生多个 summary index，后一个 `reasoning-start` 可以先于前一个 `reasoning-end` 到达。
- **Source evidence:** `packages/core/src/github-copilot/responses/openai-responses-language-model.ts:963-980,1118-1135,1227-1258`；`packages/opencode/src/provider/provider.ts:421-422,553-563`；`packages/opencode/src/permission/reviewer/service.ts:694-697,749-772,947-954`；`packages/schema/src/v1/session.ts:715-724`。
- **Canonical-plan evidence:** §7 I4、§10.5、§14、§16、§18 Review。
- **Responsibility owner:** `PermissionReviewer.runReviewerStream`，负责管理每次审查尝试中尚未结束的 Part。
- **Concrete behavioral consequence:** `start(A) → delta(A) → start(B) → delta(B) → end(A) → end(B)` 时，单个 `reasoningPart` 引用被 B 替换。A 的正文只通过实时事件发出，数据库中仍为空。正常结束或 `ensuring` 均无法找回 A，重新打开审查子会话会丢失部分推理。
- **Pre-R1 baseline behavior on the same path:** 基线 `423a3d84d` 的 `service.ts:764-768` 每次收到增量都会更新持久化 Part。虽然原有单引用处理也有局限，A 已接收的正文仍能恢复。R1 会新增正文丢失。
- **Round basis:** 首轮，全范围审计。
- **Minimal correction direction:** 在审查流生命周期入口按事件 ID 管理未结束的推理片段，复用现有增量通道，并通过多片段交错及中断后的真实历史读取验证正文完整性。

### B-02 `terminal` 标记会绕过真实状态的最终核验

- **Violated invariant:** I3，工具结算不能覆盖或遗漏较新的持久状态，助手完成时不能遗留未结算工具。
- **Evidence class:** reachable
- **Producer and execution path:** 工具执行完成 → Processor 设置 `terminal` → 已授权客户端通过公开 `PATCH /session/:sessionID/message/:messageID/part/:partID` 更新同一工具 → Processor 收到结果回声或执行 cleanup。
- **Source evidence:** `packages/opencode/src/session/processor.ts:458-493,495-553,808-823,1068-1103`；`packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:540-544`；`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:589-606`；`packages/schema/src/v1/session.ts:298-362`；`packages/opencode/test/session/stale-turn.test.ts:249-301`。
- **Canonical-plan evidence:** §6、§7 I3、§10.3、§12、§14 的 terminal 标记。
- **Responsibility owner:** `SessionProcessor` 的工具结算与 cleanup。
- **Concrete behavioral consequence:** 当前公开接口校验 Session、父消息可见性和 ID 一致性，允许提交合法的 pending/running ToolPart。该写入不经过 Processor 的 `toolPermit`，也不会更新其内存标记。若它发生在工具结算和整轮 cleanup 之间，R1 会跳过回读，使已经完成的助手记录仍挂着开放工具。后续模型历史还会将其投影为中断结果，见 `packages/opencode/src/session/message-v2.ts:877-897`。
- **Pre-R1 baseline behavior on the same path:** 基线 `processor.ts:1094-1124` 在 cleanup 中读取所有登记工具的最新状态，仍为 pending/running 的工具会被关闭。
- **Round basis:** 首轮，全范围审计。
- **Minimal correction direction:** 取消依赖跨写者内存终态标记的跳读，保留基于最新持久状态的结算判断，优先从合并登记与消除重复提交中取得收益。

### B-03 原始发送阻塞与 `offline` 场景缺少行为验收

- **Violated invariant:** 用户明确要求缩短发送阻塞和 `offline` 时间；I1、I6；工程策略要求验证原始用户可见场景。
- **Evidence class:** contracted
- **Producer and execution path:** TUI 普通发送等待 `session.promptAsync` 返回；侧栏独立请求 `/tui/provider-endpoint-status`，请求超时或返回 down 都会显示 `offline`。
- **Source evidence:** `packages/tui/src/component/prompt/index.tsx:1327-1345`；`packages/tui/src/feature-plugins/sidebar/context.tsx:128-161`；`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:473-499`；`packages/opencode/src/server/routes/instance/httpapi/handlers/tui.ts:111-120`；`packages/opencode/src/server/shared/tui-endpoint-status.ts:50-60,99-139`；`.opencode/policy/first-principles-engineering.md:224-231,238-245`。
- **Canonical-plan evidence:** §1、§5、§7、§13、§16、§18。
- **Responsibility owner:** 后端请求处理路径及本任务的性能验证。
- **Concrete behavioral consequence:** Burst 验证的是并行工具执行期间，直接调用 `MessageV2.page` 能否提前返回。它没有经过发送接口，也没有经过实际的 endpoint-status 请求。侧栏使用 3000 ms 超时，后端还包含自己的 Provider 探测及缓存逻辑。现有实验即使全部通过，用户仍可能遇到发送确认延迟和本地阻塞导致的 `offline`。
- **Pre-R1 baseline behavior on the same path:** 基线已有这两条独立生产路径。§18 记录的 420 ms 是特定工具负载下的消息读取等待，无法据此判定发送确认与侧栏状态的基线表现。
- **Round basis:** 首轮，全范围审计。
- **Minimal correction direction:** 使用现有隔离 HTTP 服务和本地可控 Provider，在相同后端负载下对照基线与目标的发送确认、消息落库和 endpoint-status 响应，记录可判定改善的指标及无法复现的线上因素。

已有可复用的真实入口夹具：

- `packages/opencode/test/server/httpapi-promptasync-worker.ts:125-193`
- `packages/opencode/test/server/tui-provider-endpoint-status.test.ts:318-397`

这项验证可以在源码环境中完成，无需打包或接触正在运行的 Daemon。

### B-04 核心性能探针缺少可执行的复验入口

- **Violated invariant:** I1、I2、I4、I5 的红绿验证，以及工程策略对完整实验记录和行为敏感验证的要求。
- **Evidence class:** observed
- **Producer and execution path:** §18 的 P、W、Review、Summary 探针 → 基线与候选对照 → 实施验收。
- **Source evidence:** `packages/opencode/.artifacts/wal-repro.test.ts:12-15,34-45,50-64`；`packages/opencode/test/session/prompt.test.ts:2490-2539,2603-2698`；`packages/opencode/test/storage/cold.test.ts:2321-2359`；`.opencode/policy/first-principles-engineering.md:242-245,325-327,351-356,529-537`。
- **Canonical-plan evidence:** §10.7、§12、§15、§16、§18。
- **Responsibility owner:** 本任务的实验与验证记录。
- **Concrete behavioral consequence:** §18 给出了探针构造说明和结果，但没有给出相应 `bun -e` harness 的完整执行命令或可访问入口。唯一列出的 `wal-repro.test.ts` 会输出 `wchar`，却没有执行计划声明的非零拒绝检查。W 的 WAL 对照也没有对应执行入口。与此同时，计划还会撤回 Review 和 Summary 的新增验证。因此，按现有命令全部执行通过，仍无法排除热更新重新产生额外 WAL、审查恢复逐片写全文、摘要恢复重复写入。
- **Pre-R1 baseline behavior on the same path:** 基线存在这些额外读写；现有多数功能回归本来就能在基线上通过，无法单独检出这些性能退化。
- **Round basis:** 首轮，全范围审计。
- **Minimal correction direction:** 保留可复跑且对基线敏感的隔离探针与判定条件，允许直接记录在计划中，不要求扩大生产代码或引入 SQL 实现细节断言。

## Non-blocking findings

### N-01 提交预检命令应明确包含提交信息

§18 的 `bun script/guard/gate.ts commit 及 stagedSize` 还不是完整的规模检查命令。

`script/guard/check.ts:661-666` 明确规定，缺少 `--message` 时跳过 stagedSize。`script/guard/gate.ts:443-449` 支持传入提交信息文件。正式提交钩子仍会执行检查，因此作为记录修正处理。

## Follow-up

- **F-01：跨事件事务合批。** `packages/core/src/event.ts:326-365,390-405` 已明确提交、投影和通知边界。基线与 R1 都维持逐事件事务，适合继续留在本次范围之外。
- **F-02：线上 NFS 与长期磁盘等待。** 既有 WAL 采样可以支撑存储优化方向。线上文件系统延迟的长期归因可单独跟踪，不要求本次迁库或部署实验。

## Rejected speculation

- 不要求修改 Heart Beat、增加消息队列容量、增加优先队列或引入后台写入服务。
- 不根据 WAL 页重复直接推导哪些业务事件可以删除。
- 不因计划仍涉及九个生产文件直接判定范围过大。应依据各修改点的职责和实际收益判断。
- 不要求将 V1 的性能修复扩展成一次完整 V2 执行架构迁移。

## Requirement and traceability coverage

**当前 TUI 普通消息发送生产路径走 V1 Session 执行链。** SDK 的 `/v2` 导入路径和公共 EventV2 引擎容易与原生 SessionV2 执行路径混淆。

| 入口 | 实际路径 | 证据 |
|---|---|---|
| TUI 普通发送 | `session.promptAsync` → `/session/{sessionID}/prompt_async` → `SessionPrompt.prompt` | `packages/tui/src/component/prompt/index.tsx:1330`；`packages/sdk/js/src/v2/gen/sdk.gen.ts:4478` |
| TUI 常规消息同步 | `session.messages` → V1 消息分页，viewer 上限 300 | `packages/tui/src/context/sync.tsx:1594-1604` |
| 原生 V2 发送 | `v2.session.prompt` → `/api/session/{sessionID}/prompt` → `SessionInput.admit` → `execution.wake` | `packages/sdk/js/src/v2/gen/sdk.gen.ts:6227`；`packages/core/src/session.ts:452-470` |
| TUI 原生数据上下文 | 存在显式 V2 Session 查询接口 | `packages/tui/src/context/data.tsx:468-505` |

全范围核对结果：

| 要求 | 审计结果 |
|---|---|
| I1 消息分页、临时写入、跨批顺序 | 复合游标方向合理；缺少原始反馈与完整复验，见 B-03、B-04 |
| I2 热行更新、冷引用、归档提升 | 同事务复用旧 owner 的职责正确；性能复验见 B-04 |
| I3 工具登记、插件、执行与终态 | 合并登记合理；终态跳读存在回归，见 B-02 |
| I4 普通及审查流增量 | 共用增量接口合理；多片段恢复存在回归，见 B-01 |
| I5 摘要、游标、镜像 | 有序上界及未变化游标确认方向合理；性能复验见 B-04 |
| I6 收敛、Heartbeat、Gate、rebase | 路径范围基本符合；Git 已确认 rebase 到本地跟踪的 `925fe0b1d`，提交预检记录见 N-01 |

已核对固定基线 `423a3d84d`、整合基点 `925fe0b1d`、现有十四个任务相关文件的中间差异，以及计划拟撤回的测试区域。两个 `.opencode/tool` 文件的工作区变化与本任务分开处理。

## Primary-path and fallback verdict

公共存储层优化值得保留：

- `ColdStore` 按已有复合索引获取消息范围内的 Part。
- `Projector` 与 `ColdStorage` 复用同事务内的旧行，减少不必要的索引维护。
- `SummaryCache` 统一管理摘要上界与游标确认。
- 工具登记和状态变换由一个处理入口负责，保留真实进度与结算。

计划没有引入新的失败后替代成功路径，新增诊断决策面为零的分类合理。

B-02 中的终态标记引入了与数据库最新状态竞争的判断依据。删除该捷径可以进一步减少状态、分支及验证负担，符合本次收敛目标。

## Release verdict

**BLOCK — `docs/plans/daemon-session-io.md`，R1，第一轮全范围计划审计。**

阻塞项：**B-01、B-02、B-03、B-04**。
非阻塞项：**N-01**。

R1 不能进入实施阶段。修订后应递增版本、记录 Revision Delta，并进行下一轮全范围审计。

本轮完成源码、契约、测试夹具和只读 Git 证据核验。计划中报告的性能数字尚未由本轮独立复跑确认。

</details>

<details><summary>R2 · 2 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

**R2 全范围复审结论：BLOCK。** 上轮四项阻塞的修订方向均已落实到计划中。本轮发现一项由新增验证脚本引入的问题，涉及工具子调用去重的实际验收。

### B-05 Child 探针自行模拟优化结果，无法验证真实调用方的去重行为

- **Violated invariant:** I3、I6。工具子调用应消除重复持久化，并通过真实生产入口验证优化收益。
- **Evidence class:** observed
- **Producer and execution path:** `SessionTools.resolve` → `invoke` → `processor.runChild` → 子工具执行前登记 → `tool.execute.before` → 参数更新 → 工具执行与结算。
- **Source evidence:** `packages/opencode/src/session/tools.ts:255-275,308-323`；`packages/opencode/test/session/execute.test.ts:414-470,794-834,2060-2105`；`packages/opencode/test/session/tools.test.ts:139-153`；`AGENTS.md:157-158`；`.opencode/policy/first-principles-engineering.md:529-538`。
- **Canonical-plan evidence:** §10.4、§13 I3、§14、§18，尤其是 `docs/plans/daemon-session-io.md:242,255,671-679`。
- **Responsibility owner:** Child 性能探针及 `SessionTools` 子调用验证入口。
- **Concrete behavioral consequence:** 探针直接调用 `handle.runChild`，随后根据 `baseline` 自行决定是否额外调用一次 `updateToolCall`：

  ```ts
  if (baseline) yield* handle.updateToolCall(id, ...)
  ```

  两组实验执行了不同的调用序列，实际负责判断插件参数是否变化的 `tools.ts` 分支没有参与实验。即使目标版本恢复原来的无条件参数写入，Child 探针仍可通过。现有 `execute` 测试能验证插件改参后的最终输入，但计划还会撤回检查重复状态写入的中间断言。因此，`6 pending + 18 running + 6 completed → 6 running + 6 completed` 这组结果无法完整验证拟保留的真实业务调用方优化。
- **Pre-R1 baseline behavior on the same path:** 基线 `423a3d84d` 的 `packages/opencode/src/session/tools.ts:307-317` 对执行子调用在插件返回后无条件提交参数更新。这个行为由生产代码产生，应通过相同输入调用真实入口得到基线与目标差异。
- **Round basis:** introduced by delta。R2 为解决 B-04 新增了可执行 Child 探针，其中引入了按版本模拟生产行为的分支。
- **Minimal correction direction:** 复用现有 `execute` 真实工具夹具，在相同输入下观察子调用公开提交事件，删除探针中依赖 `baseline` 决定是否执行参数更新的逻辑。

这一修正可以局限于验证入口，无需扩展生产接口或增加新的运行时机制。

## Non-blocking findings

### N-01 已解决：提交预检包含提交信息

R2 `docs/plans/daemon-session-io.md:796` 已补充 `commit --message "$msg"`，与 `script/guard/gate.ts:443-449` 和 `script/guard/check.ts:661-666` 的实际规模检查条件一致。

### N-02 改动规模仍需在实施阶段实算

R2 预计生产代码 `+200/-260`，测试约 `+55`，合计约 515 行变动，与中间版本的 513 行接近。

文件数量预计从 14 个收敛至 10 个。行数及 hunk 数量的收益应以最终相对 H 的实际差异为准。当前估算不构成硬性门禁失败。

## Follow-up

保留上轮两项后续事项：

- **F-01：** 跨事件合批涉及序号、提交及通知边界，维持原事务语义。
- **F-02：** NFS 与线上长期磁盘等待的独立归因，维持隔离实验范围。

## Rejected speculation

- 不要求为了复现数秒卡顿而人为扩大队列或调整 Heart Beat。
- 不要求通过真实远端 Provider、线上数据库或运行中的 Daemon 验证。
- 不要求新增跨请求缓存、后台写回服务或 V2 调度改造。
- 不将单次隔离实验的毫秒结果作为线上延迟保证。

## Requirement and traceability coverage

### 上轮阻塞项复核

| 上轮发现 | R2 修订 | 本轮判定 |
|---|---|---|
| B-01 审查推理片段丢失 | 按类型和流事件 ID 管理活动 Part，逐一收尾 | 已解决 |
| B-02 内存 terminal 绕过最新状态 | 删除终态标记及跳读，保留结果和 cleanup 的真实状态核验 | 已解决 |
| B-03 发送与 offline 缺少验收 | 增加 SDK 发送、HTTP 204、正文可读及 endpoint-status 同负载验证 | 已解决 |
| B-04 性能探针缺少复验入口 | 增加内嵌脚本、固定基线覆盖及独立退出判据 | 原问题已解决；新增 Child 验证缺陷见 B-05 |

B-01 与 B-02 的修订均有生产路径依据。前者对应 Copilot 多个活动推理片段，后者对应绕过 Processor 的公开 Part 更新接口。R2 删除终态缓存判断，也符合减少额外状态和业务复杂度的要求。

B-03 新增的 HTTP 探针覆盖了实际请求处理入口，明确区分发送接收与正文持久化。实验范围限定在主线程竞争造成的响应延迟，符合不影响在线 Daemon 的要求。

### 全范围不变量

| 不变量 | 复核结果 |
|---|---|
| I1 消息读取、发送和状态响应 | 复合游标、分页顺序、冷热合并及 HTTP 验证路径明确 |
| I2 热更新和冷引用 | 旧 owner 复用、归档提升、引用释放及事务边界合理 |
| I3 工具登记、插件及结算 | 生产设计合理；子调用去重验证受 B-05 阻塞 |
| I4 正文增量及中断恢复 | 修订后的活动片段管理与结束处理合理 |
| I5 摘要及游标 | 文件差异比较、未变化游标确认、真实 patch 更新及兼容读取路径明确 |
| I6 范围及 Gate | 保留后端优化范围，未扩展公开协议；验证缺陷见 B-05 |

### TUI 生产路径

**普通 TUI 消息发送走 V1 Session 执行路径。**

- `packages/tui/src/component/prompt/index.tsx:1330-1344` 调用 `sdk.client.session.promptAsync`。
- `packages/sdk/js/src/v2/gen/sdk.gen.ts:4478` 对应 `/session/{sessionID}/prompt_async`。
- `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:473-499` 进入 `SessionPrompt.prompt`。
- 原生 V2 发送对应 `sdk.gen.ts:6227` 的 `/api/session/{sessionID}/prompt`，由 `packages/core/src/session.ts:446-470` 负责持久接纳及执行唤醒。

TUI 另有显式 V2 查询接口。公共存储层优化可以惠及共享路径，普通发送阻塞仍应沿实际 V1 后端执行链验收。

## Primary-path and fallback verdict

R2 的生产设计符合单一主路径原则：

- 存储层统一承担分页排序、物理行替换与冷引用维护。
- Processor 统一承担工具登记及状态变化。
- Session 统一承担正文增量发布。
- SummaryCache 统一承担摘要比较与游标管理。

未发现新增运行时备用成功路径。新增诊断决策面维持零的分类合理。

修复 B-05 应优先复用已有真实调用夹具，缩减探针自行模拟的逻辑，保留本轮已经收敛的生产方案。

## Release verdict

**BLOCK — `docs/plans/daemon-session-io.md`，R2，第二轮全范围计划审计。**

- 阻塞项：**B-05**
- 已解决：**B-01、B-02、B-03、B-04、N-01**
- 非阻塞项：**N-02**
- 后续事项：**F-01、F-02**

本轮已重新核对完整计划、九个生产文件的相关路径、五个中间测试文件的保留与撤回范围、基线及 rebase 历史，并审阅新增探针。性能数值未由本轮独立执行确认。

修订 Child 验证入口后，递增至 R3 并进行下一轮全范围审计。当前无需扩大生产改动范围。

</details>

<details><summary>R3 · 3 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

No blocking findings.

**R3 全范围计划审计通过，结论为 APPROVE。**

上轮 B-05 已解决。R3 的 Child 探针通过真实 `SessionTools.resolve` 和 `execute` 连续执行六次读取，使用公开的 `PartUpdated` 事件检查各个子调用的状态序列。

核对依据：

- `docs/plans/daemon-session-io.md:671-803`：基线和目标执行相同输入，删除了按版本额外提交参数更新的模拟分支。
- `packages/opencode/src/session/tools.ts:271-275,308-323`：实际经过子调用登记、插件执行及参数更新判断。
- `packages/opencode/test/session/execute.test.ts:414-470,794-834`：现有真实工具夹具能够支撑该验证。
- `packages/opencode/test/session/execute.test.ts:2060-2105`：已有测试继续保护插件修改参数后的持久化结果。

恢复基线中的无条件参数更新会产生额外的 `running` 事件，修订后的探针能够识别该退化。

## Non-blocking findings

**N-02：改动规模留待实施阶段实算。**

R3 计划将任务相关文件从 14 个收敛至 10 个，包括九个生产文件和一个持久测试文件。最终应在 §23 记录相对整合基点 H 的实际生产代码增删、测试增删及 hunk 数量。

本轮修订仅调整验证方案及审计记录，生产设计和接口范围保持不变。

## Follow-up

保留此前两项独立后续事项：

- **F-01：** 跨事件事务合批与重放通知边界。
- **F-02：** NFS、长期磁盘等待及线上延迟归因。

两项均不阻塞本次实施。

## Rejected speculation

- 无需修改 Heart Beat、超时策略或消息队列容量。
- 无需引入跨请求缓存、后台写回服务或新的业务状态管理机制。
- 无需将性能修复扩展至原生 V2 Session 调度体系。
- 隔离实验无需打包、部署或干预正在运行的 Daemon。

## Requirement and traceability coverage

### 历次阻塞项

| 发现 | R3 状态 |
|---|---|
| B-01 审查推理片段丢失 | 已解决，按类型和事件 ID 管理活动片段 |
| B-02 内存终态标记绕过真实状态核验 | 已解决，保留持久状态回读 |
| B-03 发送与 offline 缺少实际验收 | 已解决，纳入同负载 HTTP 验证 |
| B-04 核心性能探针缺少复验入口 | 已解决，提供固定基线及可执行探针 |
| B-05 Child 探针模拟生产去重行为 | 已解决，改走真实工具调用链 |

### 完整不变量

| 不变量 | 审计结果 |
|---|---|
| I1 消息读取、发送确认、正文可见及状态响应 | 覆盖 |
| I2 热更新、冷引用、归档提升及事务完整性 | 覆盖 |
| I3 工具登记、插件改参、进度及终态结算 | 覆盖 |
| I4 正文增量、交错片段及中断恢复 | 覆盖 |
| I5 摘要、游标、真实 patch 变化及兼容读取 | 覆盖 |
| I6 后端收敛、接口范围、rebase 与 Gate | 覆盖，实际规模及 Gate 结果待实施验证 |

### TUI 生产路径

**当前 TUI 普通消息发送走 V1 Session 执行链。**

`packages/tui/src/component/prompt/index.tsx:1330` 调用 `session.promptAsync`，对应 `packages/sdk/js/src/v2/gen/sdk.gen.ts:4478` 的 `/session/{sessionID}/prompt_async`，再由 `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:485` 进入 `SessionPrompt.prompt`。

原生 V2 的 `SessionInput.admit` 和 `execution.wake` 位于 `packages/core/src/session.ts:456-470`。R3 对优化入口的选择正确。

## Primary-path and fallback verdict

通过。

公共存储层负责消除无效排序和重复引用维护；Processor 统一工具登记与状态变换；Session 统一正文增量发布；SummaryCache 统一摘要比较及游标管理。

各项生产概念均有对应的行为需求和职责归属。计划保留真实事务、权限、取消及持久化核验，未引入新的备用成功路径。新增生产诊断决策面为零。

R3 对 B-05 的修正只涉及验证入口，无需扩大生产实现，符合本次收敛要求。

## Release verdict

**APPROVE — `docs/plans/daemon-session-io.md`，R3，第三轮全范围计划审计。**

- 阻塞项：无。
- 已解决：B-01、B-02、B-03、B-04、B-05、N-01。
- 非阻塞项：N-02。
- 后续事项：F-01、F-02。

本次批准仅适用于 R3。登记独立审计结果后，可进入批准方案的实施阶段。

当前工作区仍有中间版本的实现，性能数字、红绿测试、实际 Gate 和最终提交均需在实施阶段验证。本轮批准的是计划，不是现有实现。

</details>

<details><summary>R4 · 4 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

No blocking findings.

**R4 第四轮全范围计划审计通过，结论为 APPROVE。**

上轮实施审计发现的 B-06 已在方案中解决。R4 将参数判等移至插件执行后的 `updateToolCall` 回调，使用最新持久化记录判断是否需要写入。

已独立核对以下路径：

- `packages/opencode/src/plugin/index.ts:444-456`：插件调用存在真实异步边界。
- `packages/opencode/src/session/processor.ts:372-394,577-578`：现有统一更新入口能够读取最新 Part，并对返回原对象的更新免写。
- `packages/opencode/src/session/tools.ts:308-323`：子调用参数同步位于插件之后、工具实际执行之前。
- `docs/plans/daemon-session-io.md:148,195,254`：修订明确保留必要读取，覆盖正常去重和插件期间外部改写两种情况。

该修订恢复了基线的参数核验能力，同时保留重复写入削减收益，无需新增锁、缓存或者跨层接口。

## Non-blocking findings

无新增非阻塞项。

§23 已明确标注现有实测数据属于首次实施审计，R4 返工后需要更新实际差异、性能结果和 Gate 记录。原有 N-02 可继续通过最终 Git 差异核验。

## Follow-up

- **F-01：** 跨事件合批与提交后通知边界，继续独立处理。
- **F-02：** NFS 与长期线上阻塞归因，继续保留为独立观测事项。

## Rejected speculation

- 不要求修改 Heart Beat、队列容量、超时或前端逻辑。
- 不要求维护跨插件调用的状态缓存或额外版本标记。
- 不要求通过部署二进制、访问线上数据库或重启 Daemon 验证优化。
- 不要求将 V1 性能优化扩展为原生 V2 调度改造。

## Requirement and traceability coverage

| 不变量 | R4 复核结果 |
|---|---|
| I1 消息读取、发送确认、正文可见及状态响应 | 覆盖复合索引分页和同负载 HTTP 验证 |
| I2 热更新、冷引用及事务完整性 | 保留同事务旧行复用与精确引用释放 |
| I3 工具登记、插件、权限及终态 | 已修正 B-06，保留最新状态核验 |
| I4 正文增量、交错片段及中断恢复 | 保留按类型与事件 ID 管理活动片段 |
| I5 摘要、游标及真实 patch 变化 | 保留有界查询、完整差异比较及 CAS |
| I6 后端收敛、接口范围及 Gate | 生产文件范围不变，最终结果待实施复核 |

历次阻塞项 B-01 至 B-06 均已在当前方案中解决。

**当前 TUI 普通消息发送仍走 V1 Session 执行路径。** `packages/tui/src/component/prompt/index.tsx:1330` 调用 `session.promptAsync`，对应 `/session/{sessionID}/prompt_async`。原生 V2 的持久接纳与执行唤醒由 `packages/core/src/session.ts:446-470` 负责。R4 继续针对实际生产路径优化。

## Primary-path and fallback verdict

通过。

R4 沿用公共存储层、Processor、Session 和 SummaryCache 的既有职责边界。子工具参数更新重新使用统一的读改写入口，消除了跨异步边界使用旧状态的判断。

本轮修订没有新增生产抽象、状态、配置、文件或备用成功路径。代码质量约束和诊断预算符合计划阶段要求。

## Release verdict

**APPROVE — `docs/plans/daemon-session-io.md`，R4，第四轮全范围计划审计。**

- 阻塞项：无。
- 已解决：B-01 至 B-06、N-01、N-02。
- 后续事项：F-01、F-02。

批准范围仅限 R4。登记本轮审计结果后，可以按 R4 完成返工。

当前工作区仍保留 R3 的旧快照判等实现。R4 的实际修改、隔离实验、回归测试和 Gate 需在下一轮实施审计中核验。本轮未执行非 Git 命令，也未修改工作区。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

H 上 git diff --stat HEAD -- packages 为 10 文件、42 hunk、+270/-239。生产 9 文件 +200/-239（净减 39 行），测试 1 文件 +70。比中间版本少 4 文件、16 hunk，总代码增删 513→509。计划单独新增，含两阶段审计与可运行实验。原有 4 个中间测试相对 H 已 git diff --exit-code 确认零差异，H 的归档优化和分页测试保留。

~~~text
+   -   path
3	3	packages/core/src/session/projector.ts
26	13	packages/core/src/storage/cold-storage.ts
22	11	packages/core/src/storage/cold-store.ts
33	60	packages/opencode/src/permission/reviewer/service.ts
55	103	packages/opencode/src/session/processor.ts
19	5	packages/opencode/src/session/session.ts
31	40	packages/opencode/src/session/summary-cache.ts
4	2	packages/opencode/src/session/summary.ts
7	2	packages/opencode/src/session/tools.ts
70	0	packages/opencode/test/session/processor-effect.test.ts
~~~

### Red-Green Test Evidence

- §18 独立入口在 packages/opencode 分别以 SOURCE=B / SOURCE=target 运行。R4 的 P、W、Direct、Child、Review、Summary、HTTP 七个子进程分别全部为 7 / 全部为 0。探针用同一输入，B 仅覆盖九个生产模块。对照结果见下。
- 将 processor-effect.test.ts 两个测试体和服务夹具用 bun -e + §18 的 B 覆盖执行：原生成功调用多出 pending、running，四个工具的并发读收到 4 而预期 <4。正式包内测试通过。新增用例监听公开 PartUpdated，只保留调用 ID 和状态，对比完整声明的首态、并发期间真实消息页及每个最终回执，未固化计时阈值。
- 取消用例首测未收到 raw，定位为统一入口已返回 Part 而增量仍取嵌套 part，改为读返回值本身。保留原超时后通过。此前内存候选中 108 行变更和极低 pending 数受该缺陷影响，废弃其吞吐数字；以本节完整增量复跑为准。
- Guard 报工具变换圈复杂度，收拢初始 Part 的创建条件并只登记新身份。测试 TS2345 为只读属性冲突，改用公开事件的两个标量。带 message 的首次规模检查报 summary-cache 新增行平均 54.73 > 53；仅将多项 where 条件分行后 typecheck、七探针和提交预检通过。

- B-06 返工：仅 tools.ts 变更。去掉插件前快照判等，恢复 B 工作区与父记录分支，插件后在 Processor 最新 Part 回调内复用原对象或合并参数。§18 交错实验基线 6/6 正确，返工前 6 次不同文件名、退出7，返工后 6/6 正确、退出0；正常 Child 保持 12 次提交。

### Verification Commands and Results

采用 §18 对应的完整命令和目录，以下均为本次实际运行。R4 重新跑过三组包内回归、两包类型、七项探针、Gate stop 和带 message 的临时索引提交检查。另在 packages/opencode 运行 bun test test/session/execute.test.ts --timeout 30000 --only-failures -t 'execute composes native glob and read|MCP child hooks run once'，2 通过。

| 范围 | 结果 |
| --- | --- |
| packages/opencode，聚焦 processor-effect -t、隔离 .artifacts/wal-repro.test.ts | 4 通过 / 1 通过 |
| packages/opencode，消息分页及 server/session-messages；packages/core，session-projector | 73 通过 / 22 通过，包含在以下回归中 |
| packages/opencode，§18 cold 起始五文件 | 115 通过，0 失败 |
| packages/opencode，§18 processor-effect 起始七文件 | 447 通过、1 跳过、0 失败；原有 prompt.test.ts:1975 显式跳过 V2 projector disabled 用例 |
| packages/core，§18 event 起始五文件 | 81 通过，0 失败 |
| 两个包各 bun typecheck | 通过 |
| 根目录 git diff --check、git diff --stat HEAD、git status --short --branch | 通过，用户 .opencode/tool 变动与本任务隔离；原暂存区空 |
| 根目录 §18 Gate stop --files | 10 文件规则和选测通过，TUI 11 文件 123 通过，Core/OpenCode 全量交 Preflight |
| 根目录 §18 Gate commit --message packages/opencode/.artifacts/daemon-io-commit-msg | 同一拟提交中文信息、临时 GIT_INDEX_FILE，git read-tree HEAD 后只 add §15 的 11 项，git diff --cached --check 和规则含规模通过；未跳过钩子 |

### Original Feedback-Loop Result

| 指标 | B | 最终实现 |
| --- | --- | --- |
| P：50/120/300 viewer/交错 2920 Part，主线程临时写 B | 2011136 / 6946816 / 6946816 / 19214336 | 四项均 0，ID 顺序一致 |
| W：50 Message + 50 Part 热替换，WAL 帧 | 409 + 361 | 359 + 311，少 100 帧，busy=0、102 条历史及末值正确 |
| Direct；Child 六次真实 execute 读取 | 空 pending；30 次更新 | 直接 running；12 次更新，六次均为 running/completed |
| Review：超时、重试、推理与文本 | 2/4/4 快照，0 增量 | 2/2/2 快照，5 增量，partial review 和重试正文可读 |
| Summary 四轮读和刷新 | +24、重建镜像 | +0、不重建；同统计的 +other 真实变更生效 |
| HTTP：发送 204 / 可读 / 已预热状态 / viewer 等待 ms | 459 / 511 / 459 / 476 | 40 / 91 / 40 / 10 |
| HTTP 负载：viewer 返回时已启动 / 最终完成事件 / 行变更 / 总毫秒 | 16/16、32、256、593 | 1/16、16、208、435。流式 pending 32、running 16 均保留 |

按 §18 重开工具及交错实验复核实际代码：外部 running 在完成时结算为 error。A/B 先后开始且均有正文，正常 end 和缺 end 都读回 first、second；超时重试前的 partial review 保留。

### Actual Secondary and Replacement Path Inventory

§11 分类无变化。复合或单键查询、物理热替换和归档提升、字符串更新和具名登记、审查各活动 ID 收尾均是主路径输入分支。原值直通仅在确定无变化时发生；既有镜像初始化、审核协议、取消、重放保留。删除重复查询、索引空写、独立登记路径、中间终态跳读、全量流式快照和读端重写。新增生产诊断和替代成功路径均为 0。

### Remaining Unverified Items

隔离同机验证，未部署或打包，原 PID 2135683 启动时间未变。未重放真实线上用户数据、Windows 或长期 NFS，未量化生产环境数秒断联发生率或每小时写入量。F-01、F-02 见 §20。全包远程 Preflight 未触发，无推送。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-06 | N-02 已解决；F-01、F-02 | BLOCK | ses_d7fca2f7affevN1lBI5Cykamr7 |
| 2 | R4 | yes | No blocking findings | F-01、F-02 | APPROVE | ses_d7fca2f7affevN1lBI5Cykamr7 |

<details><summary>R3 · 1 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

**R3 第一轮实施审计结论：BLOCK。** 实际改动已经达到文件和 hunk 收敛目标，但子工具执行前的参数去重存在一处可达的状态一致性回归。

### B-06 插件执行前的旧快照可能导致工具实际参数与持久化记录不一致

- **Violated invariant:** I3，真实执行前应可见正确参数，最终工具记录应保留真实执行信息。
- **Evidence class:** reachable
- **Producer and execution path:** `SessionTools.invoke` → 读取已登记的子工具 Part → 等待 `tool.execute.before` → 独立写者更新同一 Part → 使用插件执行前的快照判断是否跳过参数更新 → 实际执行及结算。
- **Source evidence:**
  - `packages/opencode/src/session/tools.ts:271-275,308-323`
  - `packages/opencode/src/plugin/index.ts:444-456`
  - `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:589-606`
  - `packages/schema/src/v1/session.ts:305-314`
  - `packages/opencode/src/session/processor.ts:59-75,372-394,454-471`
  - `packages/opencode/src/tool/read.ts:711-736`
- **Canonical-plan evidence:** §6 第 101 行、§7 I3、§10.3–10.4、§14、§23。
- **Responsibility owner:** `SessionTools` 的子调用参数同步入口，以及 Processor 已有的最新 Part 读改写入口。
- **Concrete behavioral consequence:** 当前实现使用以下条件：

  ```ts
  if (execution && !isDeepStrictEqual(recorded?.state.input, args)) {
  ```

  `recorded` 来自异步插件执行之前。以下执行顺序可以通过现有公开接口到达：

  1. 子工具登记参数为 A，执行前读取的快照也是 A。
  2. `tool.execute.before` 尚未返回时，已授权客户端通过公开 Part PATCH 将同一条 running 记录的参数更新为 B。该接口校验身份和父消息可见性，允许合法的 running ToolPart 更新。
  3. 插件返回，实际执行参数仍为 A。旧快照与 A 相等，因此跳过参数同步。
  4. 工具实际使用 A 执行，完成阶段重新读取数据库中的 B。对于普通 `read` 等未提供 `_syncInput` 或 `_formattedContent` 的工具，`resolveCompletedToolInput` 直接保留 B。

  最终历史记录可能显示读取了另一份文件，或者记录了与实际执行不一致的参数。该问题与上轮 B-02 来自相同的多写者事实：Processor 的局部状态无法证明数据库在异步边界之后仍未变化。

- **Pre-R1 baseline behavior on the same path:** `423a3d84d` 的 `tools.ts:315-317` 在子调用插件返回后进入 `updateToolCall`，由基线 `processor.ts:372-385` 重新读取最新记录并合并实际参数 A。上述执行顺序下，基线会恢复正确的执行参数。
- **Round basis:** 第一轮实施审计；相对固定基线新增的行为回归。
- **Minimal correction direction:** 将子调用参数是否需要写入的最终判断放回 Processor 已有的最新 Part 更新入口，参数相同时复用原对象，并验证插件等待期间发生合法外部更新的场景。

这一问题也涉及 R3 §10.4 的设计约束。若修订改变了批准的快照判定方式，需要重新进行计划审计。无需引入新的缓存、版本标记或跨层接口。

## Non-blocking findings

### N-02 已解决：改动规模达到收敛目标

直接核对工作区 Git 差异后，实际规模与 §23 一致。

| 指标 | 中间版本 | 当前实现 | 变化 |
|---|---:|---:|---:|
| 代码及测试文件 | 14 | 10 | -4 |
| Hunk | 58 | 42 | -16 |
| 新增行 | 341 | 267 | -74 |
| 删除行 | 172 | 240 | +68 |
| 总增删行 | 513 | 507 | -6 |

其中生产代码九个文件，`+197/-240`，**净减少 43 行**。测试仅保留 `processor-effect.test.ts`，新增 70 行。

四个中间测试文件已经恢复至整合基点 H。计划文档单独计算。

## Follow-up

- **F-01：跨事件合批。** 保留现有事务、序号、回放与提交后通知边界。
- **F-02：长期 NFS 和线上阻塞归因。** 当前隔离实验覆盖了共享主线程的读写竞争，长期在线延迟仍适合独立观测。

## Rejected speculation

- 不要求修改 Heart Beat、超时时长、消息队列容量或前端响应策略。
- 不要求为潜在并发问题引入全局锁、状态缓存或后台写回队列。
- 不要求部署二进制或操作在线数据库。
- 不根据隔离实验结果推断线上所有数秒级卡顿已经消失。

## Requirement and traceability coverage

### 全范围实施核对

已对照批准的 R3 及固定基线 `423a3d84d`，检查整合基点 `925fe0b1d` 之上的全部 42 个代码 hunk。

| 不变量 | 实际实现 | 审计结果 |
|---|---|---|
| I1 消息读取及请求响应 | 复合游标、延迟准备归档查询、条件排序、工具查询前协作点 | 符合设计 |
| I2 热更新与冷引用 | 同事务复用旧行、归档先提升、按需清理冷字段、精确释放引用 | 符合设计 |
| I3 工具生命周期及插件 | 合并登记、消除空 pending、保留真实终态核验 | **B-06 阻塞** |
| I4 正文增量与中断恢复 | 共用 `appendTextDelta`，按类型和 ID 管理活动片段，退出统一收尾 | 符合设计 |
| I5 摘要和游标 | 有序增量上界、无变化确认、完整文件差异判等、移除读端重复镜像写入 | 符合设计 |
| I6 范围与接口 | 九个生产文件、一个测试文件，未修改 TUI、Heartbeat、公共 HTTP 或数据库结构 | 符合范围 |

### 原始性能场景

`docs/plans/daemon-session-io.md:1365-1377` 记录了以下隔离实验结果：

| 指标 | 基线 | 当前实现 |
|---|---:|---:|
| 发送消息收到 204 | 459 ms | 43 ms |
| 消息正文可读 | 511 ms | 95 ms |
| 侧栏状态请求 | 459 ms | 43 ms |
| 并发工具期间消息读取 | 476 ms | 12 ms |
| 100 次热更新 WAL 帧 | 770 | 670 |

这些结果对应的探针、输入构造和观察入口已经核对。本轮未独立执行性能命令，数值属于计划记录的实验结果。

### TUI 生产路径

**当前普通 TUI 消息发送确实走 V1 Session 路径。**

`packages/tui/src/component/prompt/index.tsx:1330` 调用 `session.promptAsync`，经过 `/session/{sessionID}/prompt_async`，进入 `packages/opencode/src/session/prompt.ts:1530`。

原生 V2 的 `SessionInput.admit` 与 `execution.wake` 位于 `packages/core/src/session.ts:456-470`。本次实施选择的主要优化路径正确。

## Primary-path and fallback verdict

公共存储层、工具登记、正文增量及摘要管理均沿现有权威路径调整。未发现新增的失败后替代成功路径，生产诊断决策面符合预算。

B-06 的问题集中在异步插件边界之后的判定依据。修正应继续复用现有 Processor 更新入口，保留已经取得的重复写入削减收益。

## Code quality verdict

**暂不放行。**

代码范围、模块方向、类型约束及新增注释整体符合仓库约定。未发现新增类型抑制、公共协议扩展、生产测试捷径或无关重构。

验证情况：

- 已独立确认 `git diff --check` 通过，文件范围及实际增删符合记录。
- 已核对新增测试使用公开事件和真实分页行为，既有基线断言未被删弱。
- 已确认当前分支跟踪 `origin/dev1-smark`，本地跟踪节点与 HEAD 同为 `925fe0b1d`。
- §23 记录了测试、两个包的 typecheck、Gate stop 和带提交信息的 Gate commit 通过。本轮只执行了只读 Git 检查，尚未独立复跑这些命令。Guard 目录保留的历史失败日志不足以判定当前版本的最终执行结果。

## Release verdict

**BLOCK — `docs/plans/daemon-session-io.md`，批准版本 R3，第一轮全范围实施审计。**

- 阻塞项：**B-06**
- 已解决：B-01 至 B-05、N-01、N-02
- 后续事项：F-01、F-02

建议保留当前公共存储层和摘要优化，只修正子调用参数同步的判定位置。完成必要的计划修订、行为验证及 Gate 后，再进行全范围实施复审。当前不满足 verified 或提交条件。

</details>


<details><summary>R4 · 2 · ses_d7fca2f7affevN1lBI5Cykamr7</summary>

## Blocking findings

No blocking findings.

**R4 第二轮全范围实施审计通过，结论为 APPROVE。**

上轮 B-06 已在实际代码中解决。`packages/opencode/src/session/tools.ts:316-322` 将参数判等移至插件返回后的 `updateToolCall` 回调，使用最新持久状态判断是否需要更新。

结合 `packages/opencode/src/session/processor.ts:372-394,577-578`，当前实现能够：

- 参数相同时返回原对象，跳过重复持久化。
- 插件修改参数或其他写者在插件执行期间更新记录时，从最新 Part 合并真实执行参数。
- 保留原有工作区归因、权限检查和工具结算顺序。

返工仅涉及 `tools.ts`，未增加缓存、锁、公共接口或额外业务分支。

## Non-blocking findings

无新增非阻塞项。N-01、N-02 均已解决。

通过 Git 独立核对，最终代码差异为：

| 指标 | 初始中间版本 | R4 实现 |
|---|---:|---:|
| 修改文件 | 14 | 10 |
| Hunk | 58 | 42 |
| 新增行 | 341 | 270 |
| 删除行 | 172 | 239 |
| 总增删行 | 513 | 509 |

其中生产代码九个文件，`+200/-239`，**净减少 39 行**。测试仅保留一个文件，新增 70 行。计划文档单独计算。

文件及 hunk 数量分别减少约 29% 和 28%，总代码增删量略有下降。

## Follow-up

- **F-01：** 跨事件合批涉及事务、序号及提交后通知边界，继续独立处理。
- **F-02：** NFS、长期磁盘等待及线上数秒级阻塞的持续观测，保留为后续事项。

## Rejected speculation

- 无需修改 Heart Beat、队列容量、超时策略或前端逻辑。
- 无需增加全局缓存、后台写回服务或新的状态协调机制。
- 无需将 V1 优化扩展为原生 V2 调度改造。
- 隔离实验结果用于验证本次优化路径，线上长期断联频率仍需独立观测。

## Requirement and traceability coverage

已核对批准版本 R4、固定基线 `423a3d84d`、整合基点 `925fe0b1d` 及全部 42 个实际代码 hunk。

| 不变量 | 实际实现 | 结论 |
|---|---|---|
| I1 消息读取与响应 | 复合索引分页、条件排序、同步查询前协作调度 | 符合 |
| I2 热更新与冷引用 | 同事务旧行复用、按需清理冷字段、精确释放引用 | 符合 |
| I3 工具生命周期 | 统一登记、消除无效快照、最新参数判等、保留终态核验 | 符合 |
| I4 正文增量及恢复 | 共用增量通道、按类型和事件 ID 收尾 | 符合 |
| I5 摘要与游标 | 有界增量查询、完整差异判等、保留 CAS | 符合 |
| I6 修改范围 | 后端集中优化、保留上游变更、未修改 Heart Beat 和 TUI | 符合 |

### 性能反馈

`docs/plans/daemon-session-io.md:1446-1458` 记录的 R4 隔离实验结果如下：

| 指标 | 基线 | R4 |
|---|---:|---:|
| 发送消息收到 204 | 459 ms | 40 ms |
| 消息正文可读 | 511 ms | 91 ms |
| 侧栏状态请求 | 459 ms | 40 ms |
| 并发工具期间消息读取 | 476 ms | 10 ms |
| 100 次热更新 WAL 帧 | 770 | 670 |
| 六次子工具调用持久更新 | 30 | 12 |
| 四轮未变化摘要刷新写入 | 24 行 | 0 行 |

已核对对应的探针实现、生产调用链和验收条件。上述数值引用 R4 的实验记录，本轮未独立复跑计时实验。

### TUI 生产路径

**普通 TUI 消息发送走 V1 Session 执行链。**

`packages/tui/src/component/prompt/index.tsx:1330` 调用 `session.promptAsync`，经 `/session/{sessionID}/prompt_async` 进入 `SessionPrompt.prompt`。

原生 V2 的持久接纳与执行唤醒由 `packages/core/src/session.ts:446-470` 负责。本次优化覆盖了实际普通消息发送路径。

## Primary-path and fallback verdict

通过。

公共存储层统一处理物理行替换、引用维护和分页查询。Processor 统一工具状态变换，Session 统一正文增量，SummaryCache 统一摘要与游标管理。

B-06 的返工直接复用已有更新入口。未发现新增备用成功路径、重复状态源或未经批准的生产机制。新增生产诊断决策面为零。

## Code quality verdict

通过代码及范围核验。

- 实际修改与 R4 批准范围一致。
- 四个中间测试文件已恢复至整合基点 H。
- 新增测试通过公开事件及实际分页结果验证行为。
- 未发现新增类型抑制、无关重构或权限检查弱化。
- `git diff --check` 已独立确认通过。

R4 §23 记录了三组包内回归合计 **643 项通过、1 项原有跳过、0 项失败**，以及两包 typecheck、七项隔离探针、Gate stop 和带提交信息的 Gate commit 预检通过。本轮核对了验证记录、命令及对应源码，未独立执行非 Git 命令。

远端全包 Preflight 尚未触发，属于后续推送验收范围。

## Release verdict

**APPROVE — `docs/plans/daemon-session-io.md`，批准版本 R4，第二轮全范围实施审计。**

- 阻塞项：无。
- 已解决：B-01 至 B-06、N-01、N-02。
- 后续事项：F-01、F-02。
- 批准范围：本次核对的 R4 实际差异。

可登记本轮实施审计结果，进入 `verified` 及用户已授权的限定路径提交阶段。提交时应继续隔离现有 `.opencode/tool` 用户变动，并正常执行提交钩子。

</details>
