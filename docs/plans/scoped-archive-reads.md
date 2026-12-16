# Canonical Implementation Plan: 会话归档范围与连续读取

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话调研原文及 GOAL generation 1，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

固定基线：925fe0b1d1b82767f5481d2b6991304f3cabdd9c（实施 R1 前 HEAD）。本文件是唯一实施规格。基线已有 reviewer 按消息限块，保留原状。

## 1. Verbatim Requirement

按时间顺序，最后的 GOAL 授权实施并提交，取代此前仅调研的阶段限制。

> 下面检查一下我们当前工作区中，除了我们发现这一个地方有这个问题，你看一下其他地方是否还有这种读取归档块的时候还有这种类似这种重复解压这些问题。你去完整检查检查，而且是那种生产常用一些环节，比如说当前这个像的是一个 pre-flight，它的这个逻辑确实会有这个问题，但是你看一看其他的逻辑中是否会有这些问题，都去检查一下，完整去分析分析，以及必要的时候你可以进行结合我们当前归档的数据，就是结合我们当前这个十二个G的数据库做一下读的一个检测，看一看，相应的 profile 一下，去测一测相应的速度等等的。我指的是这个生产的时候大量，或者说经常会使用的一些功能，一些内容，去看一看相应的情况。
>
> OK，像是当前的 P0 这种东西，我觉得就是非常好的逻辑。但其实你要注意一点，我觉得是这样的，既然它 Archive Bind 会将普通自动替换成什么联合查询，就非要这样吗？还是说这个东西能，算了，没事儿。如果你看一下，保持兼容性的修改是怎么样，就是按照我的理解，能不能让它默认不进行冷表的查询？这样不就解决这些问题，并且解决其他的问题吗？当然，如果关于这个查询的问题只有这一处的话，那当然可以去将这个查询精准地去替换成热表查询。但是你现在可以不需要去修改，你现在只是在调研阶段。然后关于 P1，这个地方也是。你看一看有没有更加根本性的一些。就是按照我的理解，P0、P1可能是同属于同一套逻辑内容。如果他们都能够有效地去从一个根源点去进行普适性的修改的话，那这是最好的。如果再不行的话，你就可以看一下他们是否使用一些公共的函数等等内容，将公共函数的默认行为去进行调整。如果最后还是不行，他们自己是实现了自己的冷存储的一个阅读规则的话，那你可以将相应的冷存储阅读规则的参数进行调整。但我认为你一点一点地修改总没有普适性修改修改得来得快，和来得广泛。所以我认为你可以看一看有没有什么普适性修改。 然后关于P，就是P1这个 session fork 重复扫描整个归档，我不知道这一块到底是第二阶段指的是哪一阶段存在问题，是 clone prefix 这个阶段吗？每两千个 ID 查询一次原始行，是这个逻辑吗？解压了四十二次是什么意思？是解压了四十二遍，还是说怎么样？还是说这些解压本身是不必要的，还是说怎么样？对，你可以看到它们一样的重复解压机制。我认为这些东西按照我的理解来讲，它们是一套公共的体系，没有做好，没有做完善，一些本来不应该去反复解压的一些逻辑和反复解压的一些这个基础函数发生了反复解压，所以我认为你应该看一下这个。 从基础函数上能不能把默认不传参的这种逻辑去优化成相应的内容，然后只有一些所必要进行这种怎么怎么样解压的一些内容，才去做相应的一个调整。对，仍然是根本性修改，看一看这些内容能不能得到这种根本性以及有效性的修改。我不觉得说你修改很多条下游逻辑是一个非常优秀的行为。所以P0、P1这两个我都真实认为这是必要的一些修改操作，修改的内容方向，或者说目标，但是你看一下这个目标需要修改的切入面儿，你可以看一看。然后关于6，6这一块我也确实认为认同你这个东西，你也可以看一看相应的情况。关于7，如果没有观察到，那就没有问题。也就是P2这个就不需要去调整了。 对,就是P0、P1这些内容，你可以再去完整去看一看相应的情况，以及检查是否需要有必要去进行调整以及分析。
>
> OK，没有问题，下面你可以逐步地对当前仓库的各种内容进行相应的检查以及进行相应的精准调整。那我们的目标就是去解决之前如上的P0、P1的两类问题。
>
>
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>
>
> ## GOAL 合同
>
> - 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
> - skills 和文档按阶段即时加载，禁止开局一次性读取全部内容。
> - 审计材料只由 `adversarial-auditor` subagent 加载；primary agent 不预读、但要自查。
> - 阶段加载的 policy、skill、template、仓库指令和 canonical plan 是权威依据。
> - 门禁未满足时，主动执行最小检查、隔离实验或方案修订；满足后推进下一阶段，避免停在“证据不足”或重复取证。
> - 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞在两个连续 eligible GOAL turns 中保持不变且无法继续推进时，才在第二次标记 `blocked`。
>
> ## 第一性门禁
>
> - “完整”覆盖证据证明受影响的 interface、producer、consumer、调用链和行为映射，不等于扫描整个仓库。无法绕过的上游保证不得在下游重复实现，speculative 边界不得驱动代码或 blocking finding。
> - 默认修复 primary path 的 first divergence。禁止 A -> B -> B1/B2/B3、平行实现、catch-and-success 和临时 fallback。只有用户原文明确要求时才允许精确 rollback，且不得成为失败后的备用成功路径。
> - 必要增强可由 invariant、仓库规则、真实 compatibility、reachable safety risk 或 threat model 证明，无需逐字对应用户原句，但须归属正确 owner、保持必要范围并具备行为验证。speculative defense-in-depth 禁止。
> - 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构。采用仓库最自然、内聚且足以承载需求和必要安全性的设计。
> - 每个 production concept 必须映射到用户需求、既有 invariant、仓库规则或真实安全/兼容证据，并说明现有逻辑为何无法承载。diff 大小不能替代完整性判断。
> - 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> - Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
> - 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。
>
> ## 阶段 1：构建 Canonical Plan
>
> ### 此时加载
>
> - `first-principles-planning`，并按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 和适用的 `AGENTS.md`。
> - bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`。
> - 仅在设计 test seam 和 behavior slice 时加载 `tdd`。
> - 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。
>
> ### 产物和门禁
>
> - 从当前仓库重新调查，不把旧方案或旧审计当作已确认事实。仓库内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；在用户许可范围内，可用临时脚本或内存副本进行隔离验证。
> - bug 类任务必须建立并实际运行能够捕获用户原始症状的 red-capable feedback loop。没有该信号时不得仅靠源码阅读猜根因，应继续构建信号或记录真实环境阻塞。
> - 送审前验证方案的关键假设和用户明确的方案验收要求；需要执行才能确认的内容应完成隔离实验，在 plan 中记录结果与验证范围。
> - 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
> - forward mapping：requirement/invariant -> owner/path/file/test。reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为没有 executable path、行为测试或明确 unverifiable reason 时不得提交；引用位置、估算和重复证据不构成映射缺失。
> - 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。
>
> ## 阶段 2：独立方案审计
>
> ### Primary Agent
>
> - 只调用 `adversarial-auditor`、发送 handoff、接收并原样记录 verdict。
> - 不加载 `adversarial-audit`，不发送自评、问题猜测、设计辩护、建议审计范围或“已经检查过”的声明。
> - handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。
>
> ### Auditor Subagent
>
> - 本轮开始时自行加载 `adversarial-audit`、policy 和必要仓库证据。
> - 按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。
>
> ### Blocker 复议
>
> - 收到 blocker 后，先核对其对应的用户需求、必须保持的行为和具体后果，再决定是否修正，不要上来就认为是自己的问题。
> - 若问题由候选设计引出，先评估设计是否是用户要求的，简化或直接改进现有路径能否解决，避免为了保留候选方案逐层追加修补。
> - 若问题本质上是审计员的过度边界审计，复用同一 `task_id`，引用 plan 与仓库证据请 auditor 复查，保留原结论直至复查完成。
> - 对 reachable 但不在用户提及内的问题，若改动不比 baseline 差时，请复议并给出改动前 baseline 的行为，让 auditor 按 policy 改判为 `Follow-up`，记入 plan 的 Follow-up 表，不进入 invariant，也不顺手修复。
> - 复议消息提供事实和引用，auditor 的复查结果作为本轮最终 verdict。
> - 用户明确更新需求时，将原文与来源同步到 plan；若方案实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。
>
> ### 放行
>
> - 经 policy 证实的 blocking finding 要求修订同一 plan、递增 revision、填写 Revision Delta、清空 approval，并按原始需求和完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或触发重审。
> - 最多 6 轮，每轮使用同一材料性标准，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续调用失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽后 blockers 仍保持 blocking，并作为开放决定交给用户。
> - exact revision 仅在获得 `No blocking findings` 和 `APPROVE` 后，才原样记录 verdict，设置 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
> - `approved-plan-only` 在完成逐项终态审计后标记 GOAL `complete`，不得实施代码。
>
> ## 阶段 3：按批准 Revision 实施
>
> ### 此时加载
>
> - 仅在目标包含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续执行 `tdd`。
> - bug 类任务继续使用既有 `diagnosing-bugs` feedback loop。
>
> ### TDD 和修改边界
>
> - 实施前重读批准范围；相关 interface、producer/consumer、invariant、owner、tests 或 file plan 漂移时停止并重审，不覆盖、不回退、不夹带无关 worktree 修改。
> - 建议由主 agent 自行实施；若通过 Task 委派 subagent 编辑，主 agent 必须在编辑完成后检查代码质量和风格。
> - 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；只执行 approved repair/rollback，保持既有质量和安全约束并删除淘汰 workaround。
> - 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。
>
> ### 注释和验证
>
> - 注释按 policy 的 Comment Rule：只在读者无法从命名、类型或测试得知原因处写中文注释；不写复述代码和任务历史（issue/PR 号、revision、INV 编号、日期、事故），不用注释为被禁止的写法辩护。
> - 从最窄测试扩展到适用的 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，并记录命令、目录、结果和修正。
>
> ## 阶段 4：独立实现审计
>
> - implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项。设置 `Status: implementation-audit-required`，未经 revision 不再 material change。
> - primary agent 只发送原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发送实现辩护、自评、怀疑点或缩减范围。
> - auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及其直接行为路径；触碰文件不等于整个文件进入范围，也不得接受 primary 缩小实际 diff。
> - 复议后仍保留的 blocker 必须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽仍有 blocker 时标记 `blocked`，不得 `complete`。
> - 只有实际 diff 获得 `No blocking findings` 和 `APPROVE`，且测试、验证、责任边界和 workaround 删除全部通过，才能原样记录 verdict 并设置 `Status: verified`。
>
> ## 可选 Commit
>
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
>
> 1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
> 2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
> 3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
> 4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
> 5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。
>
> ## 最终证据
>
> - 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单内容、全部审计轮次、剩余风险/未验证项及每个改动的必要性。
> - token budget、turn 结束、部分成果或总结文本都不能证明完成。仍有 required work 时保持 GOAL active。

2026-12-17 用户补充（当前会话）：

> 我希望相应的修改内容保持适当的清洁性与必要性，避免过度去在底层各种各样的一些业务层的逻辑去进行大幅度的接口调整啊等等东西。你可以适当进行必要的个别文件的一些调整、界限、操作，但更多的操作应当放在基础层去实现相应的收益，且实现相应的通用化收益。也就是在不影响业务层以及应用层的调度形式的情况下，或者说尽量少影响的情况下，去通用性的获得相应的收益。

## 2. Explicit Non-Goals

K 的接口约束：业务层仅提供范围和遍历生命周期，页大小、调度和公开接口不变；数据判定和复用策略只在存储层。

目标为 P0 正文，P1 完整历史（含压缩、导出、Provider 的共同读取）、Fork、工具失败检测。保留既有 reviewer、显式分页与缓存合同。P2 跨请求、Event、预热或不同阶段间共享不做。无 schema、索引、协议、SDK、用户配置、额外 worker、后台任务或真实库写入。保留普通 PartTable 完整逻辑行，预先缺失目标不产生新成功分支。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| AGENTS.md、packages/opencode/{,test/,test/server/,src/server/routes/instance/httpapi/}AGENTS.md | 包内 bun test、bun typecheck；Effect 和真实隔离 fixture，保留流式响应；无公开 API 变动 |
| CONTEXT.md、docs/adr/README.md、ADR 0001 | Session History 与当前模型窗口各有范围；唯一 ADR 属于 triage |
| .opencode/policy/first-principles-engineering.md、canonical-plan 模板 | 唯一计划、逐项红绿、独立放行、无 fallback |

## 4. Files and Evidence Read

相对 packages/，实现位于各包 src/；基线行号。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| core/database/database.ts:27-37,97；core/session/sql.ts；core/storage/cold-store.ts:2899-2911,3037,3194-3295 | 同步和 Effect 绑定；生产者只归档已完成 assistant 的 reasoning、step-start、特定终态 tool；块、成员目录与物理热行 | Observed |
| core/session/search.ts:35、core/storage/cold-storage.ts:508、opencode/session/session.ts:564,989,1077 | title/roots 已跳过；子会话 Text 的冷字段需按包匹配 | Observed |
| opencode/session/session.ts:733-757,857-878；core/session/projector.ts:446-460；cold-storage.ts:328-503 | Fork 生成映射、事件投影、校验共享包、计费、写入 | Observed |
| opencode/session/processor.ts:656-669、message-v2.ts:1374-1424 | 错误窗口、SQL 过滤和 thaw | Observed |
| message-v2.ts:536-577,985-1053,1144-1234,1561-1588,1693；opencode/session/{compaction.ts:774,prompt.ts:1842-1874,revert.ts:182}、cli/cmd/export.ts:285、server/routes/instance/httpapi/handlers/session.ts:207-246 | 全量、后缀、HTTP 正反向、单页与隐藏语义 | Observed |
| core/storage/{cold-store.ts:1493-1627,3238-3263,cold-codec.ts:795-949,1101-1156,1343,1496-1586}；core/session/request-usage.ts:381、opencode/cli/cmd/stats-data.ts:920 | 读取复用位置、恢复、Worker 传输与校验、非连续调用方 | Observed |
| core/test/{database-migration,session-projector}.test.ts；opencode/test/{session/messages-pagination,storage/cold,server/session-messages,session/compaction}.test.ts；两包 package.json | 既有归档生命周期、消息分页、工具排序、冷引用、回归入口、typecheck | Contracted |
| §8 只读回路及 §18 实验 | 成本、结果摘要、跨页分布 | Observed |

## 5. Current Behavior

压缩先把大字段移入 cold_storage，再可将非 Text 原始行装块。Drizzle 对裸 PartTable FROM/JOIN 合并热行与有效归档行；raw SQL 与 physicalParts 读取物理表。隐藏过滤、引用和校验不能由缓存猜测。历史每页在预留连接短事务选成员和载荷，事务外由已有 Worker 恢复；HTTP 未指定 limit 按 through 前进，limit=0 和内部 Session.messages 走 stream；有限页维持独立读取。

## 6. Supported Input Domain and Reachability

| Input | Producer | Guarantee | Path | Owner | Class |
| --- | --- | --- | --- | --- | --- |
| 系统/子会话搜索 | list/scan | token、scope 已组成，roots/title 短路 | matchColdText | storage | Observed |
| 全部/前缀、重放、空集合、大映射 | Forked | 生成时已按时间、ID 和 hidden 筛选，重放时须独立校验 | rawForkRows → clonePrefix | Session + storage | Reachable |
| 稀疏/并列/隐藏/多工具 | processor | 只需 before 之前的非 pending 项，limit 通常 3 | previousAssistantToolTail | MessageV2 | Contracted |
| 相邻页同一块、包、换代或损坏 | 归档、删除、提升、重编码 | 页间让出执行；相同 b/hash 不能证明内容和当前成员 | hydrate → inspectMessageAndPartRows | storage | Reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| S | 正文定位不访问不含文本的块；保留冷文本、作用域、hidden、ignored、synthetic 和大小写语义 | Observed §8 | cold、session-list |
| F | 映射只访问目标消息范围；复制依源会话和映射 Part 精确限块，每块一次；保留事务、计数、共享与必要恢复、顺序映射 | Observed §8 | session-projector、cold |
| T | 近期足够时不扫旧块，稀疏跨批同块按 H 复用；按持久时间/ID/Part ID、父子可见性、非 pending，限额后仅 thaw 选中项 | Contracted processor | messages-pagination:1019 |
| H | 同次连续读取中预算内相邻重复的未变化载荷复用；不跨请求、不弱化快照、顺序、错误或取消，不泄漏可变对象 | Observed §8 | messages-pagination、session-messages |
| K | 默认冷热兼容，当前成员、父子范围、冷键、owner 数、统计、内容校验和错误路径不退化 | Contracted 存储读写链 | database-migration、cold、session-projector |

## 8. First Divergence and Root Cause

| Inv | Origin → propagation → manifestation | Owner | Proof |
| --- | --- | --- | --- |
| S | 已知 type=text 却请求逻辑全表 → 外层 join 无法限块 → 搜索全库解压 | matchColdText | B 搜索 18793 块，18.757 s，16 命中 |
| F | 身份查询未传消息范围；复制把读取按 2000 个 Part 切分且缺少块约束 → 每批重扫 → 6×7 | rawForkRows / clonePrefix / PartScope | B 12114 个 Part，映射 6 块，复制 42 次 15517222 B，含包校验到首次插入前 1490 ms |
| T | 在决定候选消息前 join 整个会话 → 排序后 LIMIT → 3 项读 15 块 | previousAssistantToolTail | B 1190460 B，47 ms |
| H | 整次操作的去重状态在每次 hydrate 结束时丢失 → 重建块、重发 worker → 连续读取放大 | storage + 两个分页循环 | B 73 帧 39347214 B、303 包 219838403 B，3797 ms，3271 行，SHA256 前缀 afedd44be5012d2c |

B：packages/opencode 执行 bun -e 内存 harness，SQLite 3.53.4，12.73 GiB。Database.layerFromPath(filename,{readonly:true}) 和 query_only=on。对当前项目按 time_updated,id 倒序首 50 个会话匹配 sqlite；按 id 排序根会话选消息数 3418 及 919。前者 M.rawForkRows，C.clonePrefix 恒等映射，代理首次写入前中止；后者以最新 Assistant 调 M.previousAssistantToolTail(limit=3)，只读连接在 thaw 处拒写（故只计选择，另用隔离库验写）；前者 M.stream 全量 JSON 按返回顺序逐条更新 SHA256。通过包装实际 archive_decode、Bun.zstdDecompressSync 输出字节、Worker.postMessage decode 输入 raw_bytes 计量。搜索触块、复制超过 6、尾部扫满 15、历史仍达 73 或 303 任一使进程退出 1；实跑 red=4。最小化见 §16；计数用于性能探针，回归不锁定内部调用次数。

## 9. Responsibility and Seam

| Concern | Owner | Promise | Why here | Why not elsewhere |
| --- | --- | --- | --- | --- |
| 可达数据 | storage | 精确合并热表、有效成员 | 已有 Archive.parts 与 physicalParts | bind 无法从任意 SQL 可靠推断业务意图 |
| 消息范围 | MessageV2 | 时间、可见性、游标、目标 | 知道停止条件 | 存储不懂工具业务 |
| 解码生命周期 | 冷存储 + 消息遍历 | 当前快照内选择、连续页局部复用 | 只有遍历知道生命周期，存储知道数据身份 | Worker 不知道成员与调用者，不能全局保留 |

## 10. Single Approved Primary-Path Design

1. S：只将 matchColdText 的 Part 来源换成 Archive.physicalParts。原 scope、join、条件、冷包解码和 Native 分支保留；复用已有物理关系，不复制归档资格清单。保留 bind 默认行为。
2. F：复用 Archive.parts。给内部 PartScope 增加 partIDs；partWhere 用已有 JSON memberList 限制物理与最终行，partRelation 通过 part_loc 的 id 集合选块、与已有范围取交集；存在此限制也用已有块优先 CROSS JOIN，显式限定源 sid 防跨会话触块。保留 loc/link 校验。clonePrefix 将整个 partMap 的 sourceID 一次传入，选完整类型化行，空列表直接空；拒绝重复 ID 映射（保留原数量/一致性校验），不按写批切读取。Message 分批、后续 owner 检查和写批、重放不动。rawForkRows 的逻辑表改为按本次已选消息 ID 限块；保留原 join、顺序、hidden 和精确前缀条件，限制在同一读快照避免拆读期间的新增消息。
3. T：Database.withSync 中的 deferred 短读事务内沿用持久游标（缺行用传入时间）及 older，逆序每批 16 个可见 assistant id/time（对照 goalChronology 批规模和 §18），调用 visitPartRows({sessionIDs:[id],messageIDs,types:[tool]})，跨候选批传递 §10.5 的同一 frame 读状态。复用当前成员校验，保留分块内 link 约束（按 b、message_id 确定归档父集，避免其他父消息已退役的行），保持热/归档相同范围。按原 SQL 的 hidden 路径缺失、非 pending 且有 status 筛工具，按候选顺序和 Part ID UTF-8 降序选剩余数量，末候选严格前移，满额或耗尽停。读事务结束后保留原 thaw、reverse 和 limit<=0。稀疏窗口跨候选批的同一块按 H 的相邻预算复用，单次吞吐与内存界限同 H。
4. H：在 cold-store 以内部的短期读状态（由 cold-storage 透出创建入口或类型）分别持有上一页的 Part frame、冷字段解码结果。MessageV2.stream 每次 Effect 执行新建，未限量 HTTP 的 forwardPage 循环每次流遍历新建（Stream.suspend 或等价局部作用域），作为可选内部参数沿 page/forwardPage → hydrate → inspectMessageAndPartRows 传递；保持现有游标、50 条粒度、单页与 viewer、空页和取消/错误合同。无需在独立请求、单页或 worker 建立缓存。
5. 每页新建下一页集合，成功才替换旧集合，过程结束/失败即由局部引用释放。按 raw_bytes 各限 1 MiB frame、4 MiB 包（按 §18 命中分布，非 JS 堆上限）；按遍历顺序仅保留放得下的项，大项照常解码且不保留。仅复用解码，重读 SQL 载荷与成员；frame 按 b 匹配且 raw_bytes、完整压缩字节相同才复用 decodeArchive 的行，visitPartRows 仍按当前父集、partReader、hidden 过滤。包仍运行 prepareDecodeJobs 的全套当前验证，hash 对应 owner、kind、codec、raw_bytes、compressed_bytes 和完整 payload 字节都相同才复用结果，否则正常送原 decodeColdPayloads，保留单包和 legacy 兼容、错误传播与原还原检查。比较字节不依赖 data_version 或可复用 rowid；不要复用最终业务对象，保留值与交付方以结构化复制隔离（仅有跨页状态时）。不跨页持锁或保留连接。只把可复用的解码工作留在遍历内，不改变 worker/压缩算法。

## 11. Secondary and Replacement Path Inventory

| Path | Current/proposed | Class | Success | Share | Decision |
| --- | --- | --- | --- | --- | --- |
| 物理 Text、限块、候选前移 | 改 | primary-contract branch | yes | ~45% | 精确选择 |
| 同字节复用或首次/变化/超预算解码 | 新 | primary-contract branch | yes | ~55% | 同一解码语义 |
| 普通查询、legacy、显式页、空结果 | 已有 | existing compatibility | yes | 无新增分支预算 | 保留 |
| 新诊断、失败重试、猜测成功 | 无 | forbidden fallback（失败重试） | no | 0% | 禁止 |

## 12. Workaround Deletion and Replacement

| Existing | Why | Replacement | Where |
| --- | --- | --- | --- |
| 裸联合文本查询、Fork 按写批重扫、工具全表排序 | 透明读取、变量限制、全局 LIMIT | 物理或范围化查询 | S/F/T |
| 页末全部丢弃 | 无跨页载荷身份 | 只保留一页受限结果 | H |

## 13. Forward Traceability

| Req | Path | Change | Test |
| --- | --- | --- | --- |
| S/K | searchCondition→matchColdText | cold-storage | S + cold、session-list |
| F/K | Session.fork→rawForkRows→Forked→clonePrefix | message-v2、cold-store、cold-storage | F + projector、cold |
| T/K | processor→previousAssistantToolTail | message-v2、cold-store | T + archived/physical doom-loop + 稀疏探针 |
| H/K | 压缩、导出、后缀、HTTP→hydrate→inspectMessageAndPartRows | handler、message-v2、cold-store、cold-storage | H、B、HTTP、compaction、分页 |

K 清洁性：通过包类型检查、HTTP/分页回归与实际 diff 核对，调度调用者不管理载荷或预算。

## 14. Reverse Traceability

| Concept | Inv | Evidence | Reuse limit |
| --- | --- | --- | --- |
| 物理来源 | S | producer 不归档 Text | 自动绑定不识别类型 |
| partIDs、会话限定、批外去重 | F | Forked 映射、42 次 | 仅 messageIDs 不能精确表达映射 |
| 消息游标批、短事务 | F/T | 映射一致性、15 块 | 已有范围查询不负责先选消息，不能分批漂移；T 复用 visitor 的类型和帧选择以消除跨批解压 |
| 上一页两类有界结果、精确身份、隔离和作用域参数 | H | §8、§18；worker 复制、并发提升 | 原函数只去重本页，缓存最终行会绕开当前成员及完整性 |

## 15. File-Level Change Plan

| File | Action | Responsibility | Delta estimate |
| --- | --- | --- | --- |
| packages/core/src/storage/cold-store.ts | modify | F/T/H | +100/-12 |
| packages/core/src/storage/cold-storage.ts | modify | S/F、H 透出 | +12/-15 |
| packages/opencode/src/session/message-v2.ts | modify | F/T/H | +60/-46 |
| packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts | modify | H 连续流生命周期 | +10/-4 |
| packages/opencode/test/session/messages-pagination.test.ts | modify | 真实归档回归 | +140 |
| 本文 | add | 合同和证据 | <800 |

## 16. TDD Behavior Slices

按原需求确认的公开读取路径逐个 red→green。测试用真实独立数据库、已有 session fixture 和 archiveSession；只在测试库设置未选中损坏帧，所选载荷须正常。性能预算用真实解压字节（测试作用域包装 Bun 原始解码并在 finally/Effect.ensuring 还原，按特定 fixture 或独立库隔离），不断言函数次数、SQL 字符串或时间。只保留基线可红的新断言，等价性、变更/损坏等额外控制用既有测试和隔离实验。

| Order | Seam + red | Why red | Minimal green | Protected |
| --- | --- | --- | --- | --- |
| S | matchColdText，在归档损坏但物理正文查询可满足时返回正确匹配 | 无效解压失败 | §10.1 | 冷文本不扫块 |
| F | rawForkRows 前缀/clonePrefix 精确映射，未要求的旧块损坏或真实多批预算，断言可完整读取目标 | 按会话重扫 | §10.2 | 对照实际 Fork 结果、共享引用 |
| T | 最近工具足够，远端块损坏，仍返回最近有效尾部 | 全扫描先报错 | §10.3 | 跨批复用（另作隔离实验）、隐藏、顺序与 thaw |
| H | stream 中一个真实帧跨 50 条页，比较累计解压字节与单帧原始大小；同一行为也覆盖 forward 循环（HTTP 用原测试和隔离探针），B 实测包负载 | 页内去重不能覆盖第二页 | §10.4-5 | 完整返回、不改分页 |

## 17. Comments

仅说明 Text 可直接用物理表的生产条件、读批与写批差异、前移边界或跨页字节身份和预算等非显然理由，中文。

## 18. Verification

| Command | cwd | Evidence |
| --- | --- | --- |
| bun -e 内存脚本 B（下附，真实库只读） | packages/opencode | §8 四项转绿，核对 3271 行及摘要，检查冷文本命中；真实写入仅 fixture |
| bun test --timeout 30000 ./test/session/messages-pagination.test.ts -t '归档读取' | packages/opencode | 按 slice 加窄 pattern 记录红绿 |
| bun test --timeout 30000 ./test/session/messages-pagination.test.ts ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/session/compaction.test.ts ./test/server/session-messages.test.ts ./test/server/session-list.test.ts | packages/opencode | 消息、存储、压缩、HTTP 和搜索 |
| bun test --timeout 30000 ./test/session-projector.test.ts ./test/database-migration.test.ts | packages/core | 投影和只读归档 |
| bun typecheck | 两包各自目录 | 类型；均无 lint script |
| git diff --check | 根 | 差异、提交前后检查；仅目标文件中文多行 commit，执行 hooks |

基线内存对照（同目录 bun -e）：只替换文本来源仍 16 命中，0 块，976 ms；同源 ID JSON 集合限定消息、part_loc 限块试验均 12114 行、6 块；919 消息样本最近 16 个候选 17 个工具只需 1 块。实际 3418 会话的逐页读取轨迹在 1/4 MiB 各预算下可复用 65/73 帧、183/303 包，节约原始 36179914/129307998 B；轨迹为容量依据，非延迟保证。额外隔离对照：同页/相邻页载荷变化、冷字段错误、前缀、跨批、跨越 16 个无工具消息、连续正序与倒序和有限页内容；不向测试添仅针对中间版本的回归。

隔离验证（packages/opencode, bun -e）：encodeArchive 生成 48 个不同助手的 step-start 同一真实块，三批 16 个父集，逐批 Buffer.from 取同一载荷，比较 raw_bytes 及 bytes 后沿用上批解码；0 个工具，2848 B 对 8544 B。实施后用同类稀疏 fixture 验真实 T。基线 B 的 tail 异常 Cause 实测为 SQLiteError: attempt to write a readonly database，现要求相同只读拒写并另测成功结果。

B 在 PowerShell 用 bun -e 加单引号 here-string 运行以下内容（从本机数据目录读取；只输出指标）。

```js
import {Database} from '@opencode-ai/core/database/database';
import {MessageV2 as M} from './src/session/message-v2.ts';
import {Effect} from 'effect';
import {ColdStorage as C} from '@opencode-ai/core/storage/cold-storage';
import {Archive as A} from '@opencode-ai/core/storage/cold-store';
import {decodeArchive} from '@opencode-ai/core/storage/cold-codec';
import {MessageTable as MT,PartTable as PT,SessionTable as ST} from '@opencode-ai/core/session/sql';
import {and,eq,desc,asc,inArray,sql,or,lt,isNotNull} from 'drizzle-orm';
const filename=require('node:path').join(require('node:os').homedir(),'.local/share/opencode/opencode.db'),dir=require('node:path').resolve('../..').replaceAll(String.fromCharCode(92),'/'),here='lower(rtrim(replace(directory,char(92),char(47)),char(47)))=lower(?)';
const log=x=>console.log(JSON.stringify(x));
 const main=Effect.gen(function*(){const svc=yield* Database.Service, db=svc.sync,nat=db.$client;
nat.exec('pragma query_only=on');
 const q=nat.query.bind(nat),pp=nat.prepare.bind(nat),all=(s,...p)=>q(s).all(...p),one=(s,...p)=>q(s).get(...p);
const roots=all('select id, (select count(*) from message where session_id=s.id) n, (select count(*) from part_block where sid=s.id) b from session s where parent_id is null and '+here+' order by s.id',dir).filter(r=>r.n>0);
const long=roots.find(r=>r.n===3418),example=roots.find(r=>r.n===919);
const {Worker}=require('node:worker_threads');
let blocks=0,inflate=0,cold=0,t=0,frames=0,packs=0;
const reset=()=>{blocks=inflate=cold=frames=packs=0;
t=performance.now()};
const post=Worker.prototype.postMessage;
Worker.prototype.postMessage=function(job,...rest){if(job.op==='decode'){packs++;
cold+=job.input.payload.raw_bytes}return post.call(this,job,...rest)};
const z=Bun.zstdDecompressSync;
Bun.zstdDecompressSync=function(...args){const out=z(...args);
inflate+=out.byteLength;
frames++;
return out};
nat.function('archive_decode',{deterministic:true},(buf,size,kind)=>{blocks++;
return decodeArchive(buf,size,kind).raw});
const metric=(n,extra={})=>log({n,blocks,inflate,frames,cold,packs,ms:Math.round(performance.now()-t),...extra});
let red=0;
const id=long.id;
const keys=all('select id from session where '+here+' order by time_updated desc,id desc limit 50',dir).map(x=>x.id);
reset();
let hits=C.matchColdText(db,['sqlite'],inArray(ST.id,keys));
metric('search',{hits:hits[0].length});
if(blocks)red++;
reset();
const raw=M.rawForkRows(db,{sessionID:id});
metric('forkMap',{parts:raw.parts.length});
const stop=new Error('stop');
const proxy=new Proxy(db,{get(obj,k){if(['insert','update','delete','run'].includes(k))return ()=>{throw stop};
return Reflect.get(obj,k)}});
reset();
try{C.clonePrefix(proxy,{sourceSessionID:id,sessionID:id,messageMap:raw.messages.map(x=>({sourceID:x.id,targetID:x.id})),partMap:raw.parts.map(x=>({sourceID:x.id,targetID:x.id}))})}catch(e){if(e!==stop)throw e}metric('clonePrefix');
if(blocks>6)red++;
const b=one("select id,time_created time from message where session_id=? and json_extract(data,'$.role')='assistant' order by time_created desc,id desc limit 1",example.id);
reset();
const exit=yield* Effect.exit(M.previousAssistantToolTail({sessionID:example.id,before:b,limit:3}));
if(exit._tag!=='Failure'||!String(exit.cause).includes('attempt to write a readonly database'))throw Error('unexpected tail selection exit');
metric('tail',{readonly:exit._tag});
if(frames>=example.b)red++;
reset();
const msgs=yield* M.stream(id);
const digest=new Bun.CryptoHasher('sha256');
for(const msg of msgs)digest.update(JSON.stringify(msg));
metric('stream',{nrows:msgs.length,hash:digest.digest('hex').slice(0,16)});
if(frames>=73||packs>=303)red++;
log({red});
if(red)process.exitCode=1;
});
try{await Effect.runPromise(main.pipe(Effect.provide(Database.layerFromPath(filename,{readonly:true}))))}catch(e){console.error(String(e).split('\n')[0].slice(0,160));
process.exitCode=1}process.exit(process.exitCode??0)
```

## 19. Diff Budget

| Metric | Estimate | Why |
| --- | --- | --- |
| add / modify / delete | 1/5/0 | §15 |
| production / test / generated | +182/-77、+140、0 | 共享选择、连续读和回归；无协议或迁移 |

## 20. Real Risks and Open Decisions

读写分段和页间变更见 H；预算为原始字节，实际堆占用与对象形状有关。参数集合用 JSON 避免 SQLite 变量上限。真实库只读，端到端时延不作跨机器保证。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline | Round |
| --- | --- | --- | --- |
| P2 独立翻页、Event、预热 | 用户明确排除 | 各操作独立 | R1 |
| FU-01 子会话 Fork 到根会话 | cold-storage.ts:410,460 | 冷正文校验与恢复两次解包 | plan 1 |

### Rejected Speculation

全局改变 bind 使旧 Part 对隐式调用不可见；不做 SQL 文本推断、全局缓存或新索引。

## 21. Audit Contract

The independent auditor must:

- Read this exact file and the original requirement.
- Reconstruct behavior from repository evidence.
- Treat builder summaries as untrusted.
- Audit the complete original scope on every round, applying the policy's
  Re-audit Rounds rule from the second round onward.
- Plan audit: return `BLOCK` if the plan omits any design or work detail required
  to get from the pre-R1 baseline to the target, or provides only a partial summary.
- Implementation audit: review the full task diff against the same baseline.
  If any previously implemented detail goes beyond the approved plan, return
  `BLOCK` and require its removal.
- Require evidence for every blocking finding.
- Check both under-design and over-design.
- Check root-cause repair, fallback, ownership, tests, and code quality.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Findings and resolution | Invariants, states, concepts or files changed |
| --- | --- | --- | --- |
| R1 | 初稿 | 无 | §15 |
| R2 | 1、2、13、18 | 首审前用户补充清洁性要求，记录现场脚本环境参数 | 已有 K 限定接口，不增加行为或文件 |
| R3 | 7、10、13–16、18、20 | B-01：T 使用 H 的相邻帧复用。N-01 增强探针、N-02 增加 cold-v3。FU-01 按基线列入后续 | T 增加候选跨批复用，替换限定 SQL 为既有 visitor，无新文件 |

| Round | Revision | Full scope | Blocking | Non-blocking | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B-01 | N-01 N-02 FU-01 | BLOCK | ses_d7ffd0c51ffesAOsNHkOTiTKNo |

```text
## Blocking findings

### B-01 工具尾部查询按 16 条消息分批，会在同一次读取中重复解压同一归档块

- Violated invariant: 用户要求从基础层消除不必要的重复解压；T 要求在保持完整工具窗口语义的同时缩小读取范围。
- Evidence class: reachable
- Producer and execution path: `SessionProcessor` 写入 `step-start`，助手完成后这些 Part 可以归档。归档器按会话和字节大小组块，同一个块可以包含几十条不同助手消息。后续工具失败触发 `previousAssistantToolTail`，当最近 16 条可见助手消息不足以凑满工具窗口时，R2 会继续按下一批消息执行独立的 `Archive.parts` 查询。相邻批次可以命中同一个块。
- Source evidence: `packages/opencode/src/session/processor.ts:656-670,835-869,1124-1129`；`packages/core/src/storage/cold-store.ts:2899-2911,2950-2964,2991-3003,3051-3058,3203-3227,3274-3280`；`packages/core/src/session/sql.ts:83-89`；`packages/opencode/src/session/message-v2.ts:1374-1424`。
- Canonical-plan evidence: §6、§7 T、§10.3、§16 T、§18，尤其是 `docs/plans/scoped-archive-reads.md:221-223,280,298`。
- Responsibility owner: `MessageV2.previousAssistantToolTail` 拥有候选消息和停止条件；归档读取层拥有块解码和复用。
- Concrete behavioral consequence: 例如同一块中有 48 条已完成助手消息的 `step-start`，这些消息都没有有效工具，目标工具位于更早的历史中。R2 的三批候选各自通过 `part_link` 选中该块，至少解压三次。`CROSS JOIN` 只约束一次 SQL 内的连接顺序，不能消除批次之间的解压。§10.4-5 的复用状态只覆盖 `hydrate` 路径，T 不经过该路径。现有实验中最近 16 条已有 17 个工具，覆盖不到这一情形。
- Pre-R1 baseline behavior on the same path: 基线一次联表查询完成整个尾部选择，不存在每 16 条候选重新发起一次解码查询的放大机制。基线的全会话扫描确有问题，但 R2 在工具稀疏时引入了新的跨批重复解压。
- Round basis (later rounds): 首次独立方案审计。
- Minimal correction direction: 将 T 的连续候选扫描纳入同一次存储读取的块复用范围，保留原有排序、可见性、停止和最终 thaw 语义；用同一真实归档块跨越多批无工具助手的隔离实验验证解压成本，同时保留能够检出基线全扫描问题的回归断言。

## Non-blocking findings

### N-01 只读性能探针应区分预期的 thaw 写入失败和选择阶段失败

`docs/plans/scoped-archive-reads.md:349-353` 使用 `Effect.exit` 后仅通过解压数量判定 T 是否改善。若选择阶段提前失败，零解压也会通过这个判定。现有工具窗口行为测试可以独立检出结果错误，因此本项不阻塞方案。记录性能结果时应确认失败确实发生在预期的只读写入边界。

### N-02 现有冷存储回归还有一组直接覆盖本次接口的测试

`packages/opencode/test/storage/cold-v3.test.ts:470-508,988-1091` 已覆盖异步读取快照、冷子正文搜索、子会话 Fork 到根会话后可搜索等行为。建议纳入 §18 的包内回归命令，补强 S、F、H 的兼容性验证。

## Follow-up

### FU-01 子会话 Fork 到根会话时，冷正文包仍可能解码两次

`packages/core/src/storage/cold-storage.ts:410-427,454-465` 先对源包调用 `decodePack` 完成完整性校验，再为根会话复制冷正文调用 `inspectPartRows`。后者在 `packages/core/src/storage/cold-store.ts:1574-1585` 再次解码相同包。生产可达性由 `packages/opencode/test/storage/cold-v3.test.ts:1069-1087` 的真实子会话 Fork 场景支持。

这是基线已有的字段包恢复成本，独立于本次确认的 `clonePrefix` 按 2000 个 Part ID 重扫归档块问题。R2 保留原恢复逻辑，未扩大该成本。记录为 Follow-up，不加入本次 invariant 或顺手修改。

## Rejected speculation

- 全局将 `Archive.bind` 改成默认只读热表会破坏依赖逻辑完整行的现有读取，包括 `MessageV2.parts` 和 `Session.getPart`。保留透明绑定、在已有明确范围的接口选择数据源符合兼容性要求。
- 无需引入进程级缓存、跨请求共享解码状态、额外索引或新的数据库迁移。
- 无需在 Fork 的映射阶段和事件投影阶段之间共享已解码对象。这两个阶段存在独立事务及重放边界，不能依赖前一阶段的可变读取结果。
- 不要求为尚未确认的 P2 路径增加生产逻辑。

## Requirement and traceability coverage

已按固定基线 `925fe0b1d1b82767f5481d2b6991304f3cabdd9c` 审计 `docs/plans/scoped-archive-reads.md` 的完整 R2，包括用户补充的基础层通用性和业务接口清洁性要求。

| 范围 | 审计结论 |
|---|---|
| S：正文搜索 | 通过。归档生产条件排除 Text，物理表保留冷正文定位字段，原搜索和 Native 语义可以继续复用。 |
| F：Fork 映射与复制 | 通过。按消息范围生成映射、按 Part ID 集合选择归档块，直接修复按写入批次反复读取的问题。现有 owner、引用计数、映射、事务和恢复责任保持明确。 |
| T：工具失败窗口 | **阻塞，见 B-01。** 当前设计只解决工具密集时的全扫描，稀疏窗口的跨批块复用尚未解决。 |
| H：连续历史读取 | 通过。正向 HTTP 和逆向内部遍历均有明确生命周期；存储层按当前成员和完整载荷身份复用解码，不跨请求或数据库预约持有状态。 |
| K：兼容性与清洁性 | 通过。范围选择和解码机制集中在存储层，业务调用方只提供自身已知的消息范围、遍历生命周期和停止条件。 |
| TDD 与验证 | S、F、H 的计划回归具备基线失败信号。T 需要补充 B-01 对应的隔离验证，避免保留只能检出中间设计缺陷的回归断言。 |

## Primary-path and fallback verdict

S、F、H 的方案沿用现有读取、校验与恢复主路径，未发现新增失败后备用成功路径。按载荷身份决定复用或执行原解码器属于同一主路径的正常分支。

T 的问题发生在新引入的候选批次边界，应在该读取路径修正。无需调整处理器调度、公开接口或增加第二套工具窗口算法。

## Release verdict

**BLOCK — R2，首次 full-scope plan audit。**

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，解决 B-01、记录 Revision Delta 和隔离实验结果后，再提交完整范围复审。
```

| 2 | R3 | yes | No blocking findings | FU-01 | APPROVE | ses_d7ffd0c51ffesAOsNHkOTiTKNo |

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

上轮两项均已处理：

- **N-01**：`docs/plans/scoped-archive-reads.md:353-356` 已要求只读探针确认预期的 SQLite 拒写错误，选择阶段提前失败无法再凭零解压通过。
- **N-02**：`docs/plans/scoped-archive-reads.md:293` 已将 `cold-v3.test.ts` 纳入回归，覆盖冷读取快照、子会话正文搜索与 Fork 恢复。

本轮无新增非阻塞发现。

## Follow-up

- **FU-01**：子会话 Fork 到根会话时，冷正文包在完整性校验和正文恢复阶段仍可能分别解码一次。基线证据为 `packages/core/src/storage/cold-storage.ts:410-427,454-465` 和 `packages/core/src/storage/cold-store.ts:1574-1585`。R3 已在 §20 保留该项，维持原分类，不纳入本次实施。
- P2 独立翻页、Event、预热及跨阶段共享继续维持原范围。

## Rejected speculation

- 不要求全局关闭 `Archive.bind` 的透明冷热合并。现有 `MessageV2.parts` 和 `Session.getPart` 等消费者需要完整逻辑行。
- 不要求引入跨请求缓存、全局解码状态或额外数据库索引。
- 不要求将有界相邻页复用扩展为任意距离、任意容量的永久缓存。
- 不要求在 Fork 映射和事件投影之间共享解码结果，二者具有独立事务和重放边界。

## Requirement and traceability coverage

审计对象：`docs/plans/scoped-archive-reads.md`，**R3，第二轮 full-scope plan audit**。

固定基线：`925fe0b1d1b82767f5481d2b6991304f3cabdd9c`。当前 HEAD 与该基线一致。

| 范围 | 审计结论 |
|---|---|
| S：正文搜索 | 通过。归档资格排除 Text，物理表仍保存冷正文定位字段。原搜索范围、可见性、关键词及 Native 分支均保留。 |
| F：Fork 映射与复制 | 通过。映射按消息范围限块，复制按完整 Part ID 集合定位归档块，消除按 2000 个 ID 切分读取造成的重复扫描。原写批次、引用计数、映射校验及事务责任保留。 |
| T：工具失败窗口 | 通过。R3 已解决 B-01，见下文。 |
| H：连续历史读取 | 通过。内部逆向读取与 HTTP 正向遍历均有独立生命周期；复用限定于相邻页、预算内且内容一致的解码结果。 |
| K：兼容性与清洁性 | 通过。存储层管理成员、载荷身份和复用预算，业务层保留范围、顺序及停止条件，未扩大公开接口或改变处理器调度。 |
| TDD 与验证 | 通过。S、F、T、H 的计划回归均有基线失败信号。针对 R2 引入的跨批问题采用隔离实验，不增加仅能检出中间设计缺陷的持久断言。 |

**B-01 已解决。**

R3 §10.3 将工具尾部扫描由每批独立执行 `Archive.parts` 改为复用现有 `visitPartRows`，跨候选批传递与 H 相同的短期帧读取状态。`packages/core/src/storage/cold-store.ts:3229-3262` 已提供按消息、会话、类型选择归档块与当前成员的基础能力。R3 同时保留原逻辑关系的块内父消息约束、工具状态过滤、持久时间顺序和最终选中行 thaw。

§18 记录了 48 个助手共用一个真实归档块、分三批读取的隔离实验，累计解压量由 8544 B 降至 2848 B。该实验支持跨批复用的方案假设；实施阶段仍须按计划通过真实 `previousAssistantToolTail` 入口验证。

本次 Revision Delta 复用了已有 visitor 和原定 H 的帧状态，没有增加独立缓存体系或额外生产文件。撤回这项调整会重新引入上轮已确认的跨批重复解压，因此保留该调整具有必要性。

## Primary-path and fallback verdict

通过。

S、F、T、H 均在各自首次发生范围或解码生命周期偏差的位置修复。范围选择、当前成员复核及载荷恢复保持单一权威路径。内容变化、首次读取和超预算时继续执行原有解码器，属于正常读取合同。

原有不必要的裸联合搜索、Fork 按写批重扫、工具全会话排序和连续页无条件丢弃解码结果均有明确替换安排。未发现新增备用成功路径、错误吞没或未经授权的降级行为。

## Release verdict

**APPROVE — R3，第二轮 full-scope plan audit。**

本次批准仅适用于当前 canonical plan R3。可原样记录本轮 verdict，并设置：

```text
Status: approved
Revision: R3
Approved revision: R3
Implementation allowed: yes
```

实施后的实际 diff、红绿测试、真实库只读回路及包内验证仍须经过独立实现审计。
```

## 23. Implementation Evidence

### Actual Files and Diff

相对固定基线：packages/core/src/storage/cold-storage.ts +8/-15；packages/core/src/storage/cold-store.ts +92/-12；packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts +17/-13；packages/opencode/src/session/message-v2.ts +76/-75；packages/opencode/test/session/messages-pagination.test.ts +84/-1。另加本计划。生产 +193/-115，测试 +84/-1。相对估算主要为事务/流闭包缩进；调度、协议及页大小不变。

### Red-Green Test Evidence

packages/opencode 的 §18 窄命令 -t 分别 归档读取：搜索、归档读取：Fork、归档读取：近期、归档读取：跨页。前三个在各自修复前真实 zstd InvalidZstdData，S/F 各 1 通过，T 连同 bounds doom-loop 共 3 通过；H 初测原生 Uint8Array 无 equals，改 Buffer.compare 后实际 736 对 368 B 红，修复后 -t 归档读取 共 4 通过、8 assertions。新断言均能击中基线。测试库损坏帧和计量器均在作用域结束恢复。

### Verification Commands and Results

§18 原命令：packages/core 42 pass / 427 assertions；packages/opencode 257 pass / 1249 assertions、1 个既有 skip (compaction.test.ts:775 disabled v2 projector)，均 0 fail。两包 bun typecheck 及根 git diff --check 通过。

packages/opencode 的 bun -e 隔离探针：实际 forwardPage 50 条的同一遍历 10 帧、120 包，3271 行倒序摘要一致，首 300 与有限页相同。20% 截止 2504 个 Part、映射和源行各命中 1/1 个必要块。Database.layerFromPath(':memory:') 插入 project/session、48 条 step-start 归在一个 encodeArchive 块，另有更早的一个失败工具，实际 previousAssistantToolTail(limit 1) 读 3552/3552 B、选中该工具。连续 inspectMessageAndPartRows 改交付对象不污染后页、删除 part_loc 后不可见、同号损坏帧和同 hash 替换为等长度零字节字段包分别返回 Failure。隔离探针初次缺父 project、简化 Message 不通过业务 schema、原始行误按业务对象读取 type；补齐外键并在正确存储接口核验 data.type 后通过。

### Original Feedback-Loop Result

复跑 §18 原脚本 B，red=0。搜索 0 块、16 命中、972 ms；映射 12114 行 6 块，复制 6 块、2216746 B、1303 ms；工具读取 1 个 JS 帧 152649 B、7 ms，预期只读拒写；历史 8 帧 3167300 B、120 包 90530405 B、3002 ms，行数和摘要一致。计时仅本机抽样。

### Actual Secondary and Replacement Path Inventory

S 物理文本、F 限块、T 有界候选与 H 字节一致复用均为主合同分支；取代 §12 所有无范围扫描与相邻页无条件重复解码。单页、legacy、可见性、thaw 和错误传播保留，诊断与新备用成功路径均为 0。

### Implementation rework after round 1

B-01/B-02：将块范围与字节匹配独立成 selectedBlocks、frameRowsForPage，复用既有块条件选择连接，空映射直接用 JSON 空集合（零候选），Tool 遵循必填状态，按表达式拆行。首次 Guard 6 errors：另含两处 cc-excess 和 stream 的 unbound-method。catchIf 以原 NotFoundError.isInstance 包装，首次 opencode typecheck 发现错误通道变宽，补回显式类型谓词，运行语义不变。测试新增行平均 38.42。最终生产 +211/-118，测试 +105/-1，新增主要是职责分离与缩进；范围仍为 §15。根目录 bun script/guard/check.ts . --files packages/core/src/storage/cold-store.ts,packages/core/src/storage/cold-storage.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/test/session/messages-pagination.test.ts,packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts：0 errors、0 提示。两包 typecheck、git diff --check 通过。回归 §18 同命令 core 42 pass、opencode 257 pass/1 原有 skip，修正类型谓词后再跑 bun test --timeout 30000 ./test/session/messages-pagination.test.ts 为 69 pass。稀疏、变更、前缀与正向摘要隔离探针均通过。B red=0，搜索 1155 ms、Fork 复制 1536 ms、尾部选择 11 ms、stream 3570 ms，解压量和摘要与首次绿一致；Fork 总耗时含完整冷包校验，无稳定加速结论。

### Remaining Unverified Items

生产库未执行真实写入，写路径以隔离测试验证；未测生产峰值堆占用、实时并发负载或 P2。FU-01 见 §20。

## 24. Implementation Audit Record

| Round | Revision | Full scope | Blocking | Non-blocking | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01 B-02 | 见原文 | BLOCK | ses_d7fe9275effe62ofS8W3XsFfsV |

```text
## Blocking findings

### B-01 新增的归档读取逻辑违反仓库静态检查规则

- Violated invariant: K；仓库要求新增代码满足既有质量门禁，提交时不得跳过检查。
- Evidence class: contracted
- Producer and execution path: `visitPartRows` 在原有事务回调中新增分块父集、载荷比较、预算和复制分支；`previousAssistantToolTail` 在已经判定为 Tool 的存储行上新增可选链及状态判空。两处均属于仓库 Guard 的运行时代码检查范围。
- Source evidence: `packages/core/src/storage/cold-store.ts:3306-3342`；`packages/opencode/src/session/message-v2.ts:1403-1408`；`packages/core/src/session/sql.ts:119-142`；`script/guard/shape.ts:7,44-103`；`script/guard/semantic.ts:19,62-67,92-95`；`script/guard/rules.ts:354-365`；`script/guard/check.ts:241-255,357-394`。
- Canonical-plan evidence: §7 K、§10.3-5、§18、§23。
- Responsibility owner: 归档存储读取器与工具窗口读取器。
- Concrete behavioral consequence: `visitPartRows` 的事务回调新增控制分支后超过仓库的函数复杂度限制。`StoredToolState` 的 `state` 和 `status` 均为必需字段，新增的 `part.state?.status != null` 同时属于仓库禁止的重复类型防御检查。上述规则均为 error，直接影响要求的提交终态。§23 已记录包内测试、类型检查和 diff 检查，但未提供本次实际改动通过这些静态规则的执行结果。
- Pre-R1 baseline behavior on the same path: 基线 visitor 的事务回调尚未引入新的解码复用分支，原工具选择通过 SQL 判断状态，不存在这处新增的可选链和判空。
- Round basis (later rounds): 首轮实现审计。
- Minimal correction direction: 在存储层按真实的块选择与解码复用职责简化事务回调，工具读取沿用既有类型和状态合同，随后运行仓库的针对性 Guard 检查并核实结果。

### B-02 新增回归测试超过仓库提交行长门禁

- Violated invariant: 用户要求通过仓库检查并正常提交，禁止跳过 hook。
- Evidence class: contracted
- Producer and execution path: 实际测试 diff 进入 `gate.ts commit` 的暂存区检查，`stagedSize` 按文件计算新增行平均长度。
- Source evidence: `packages/opencode/test/session/messages-pagination.test.ts:10,174-256`；`script/guard/size.ts:46-49,72-95,158-169`；`script/guard/rules.ts:386-387,401-404`；`script/guard/gate.ts:443-450`。
- Canonical-plan evidence: §15、§16、§18、§23。
- Responsibility owner: 本次回归测试的编写者。
- Concrete behavioral consequence: 当前实际新增 84 行，平均长度约 47.06 字符，删除行平均长度 32，基线文件平均长度低于项目基准 40.51。提交检查的允许值为 `ceil(40.51 × 1.15) = 47`，当前改动超过该限制。此规则明确包含测试文件，且级别为 error。
- Pre-R1 baseline behavior on the same path: 基线没有这批新增测试行。
- Round basis (later rounds): 首轮实现审计。
- Minimal correction direction: 按自然的测试表达式边界整理新增代码，保留全部行为断言，并核实提交规模检查。

## Non-blocking findings

无新增非阻塞行为问题。

## Follow-up

- **FU-01**：子会话 Fork 到根会话时，冷正文包仍可能在完整性校验和正文恢复阶段分别解码一次。见 `packages/core/src/storage/cold-storage.ts:400-418,445-456` 及 `packages/core/src/storage/cold-store.ts:1574-1586`。此项与基线一致，维持 §20 的原分类。
- P2 独立分页、Event、预热及跨阶段共享维持原范围。

## Rejected speculation

- 全局关闭 `Archive.bind` 会改变现有消费者读取完整逻辑行的合同。当前精准选择物理表及范围化关系符合兼容性要求。
- 不要求跨请求缓存或跨 Fork 事务共享解码对象。
- 不要求相邻页读取状态覆盖任意距离、任意大小的归档载荷。
- 不要求额外的数据库索引、迁移或业务调度接口。

## Requirement and traceability coverage

审计对象为 `docs/plans/scoped-archive-reads.md` R3 及其实际实现 diff，固定基线为 `925fe0b1d1b82767f5481d2b6991304f3cabdd9c`。当前 HEAD 与基线一致。已核对五个代码及测试文件的全部实际改动区域，另有该 canonical plan；六个无关暂存文件保持独立。

| 范围 | 审计结论 |
|---|---|
| S：正文搜索 | 通过。`cold-store.ts:2901-2911` 的归档资格排除 Text。`cold-storage.ts:499-535` 保留作用域、可见性及冷正文解码。 |
| F：Fork 映射及复制 | 通过。`message-v2.ts:1146-1170` 按目标消息限块，`cold-storage.ts:352-357` 使用完整 Part ID 映射，`cold-store.ts:3198-3237` 负责定位与成员过滤。原有复制、引用及事务责任保留。 |
| T：工具失败窗口 | 行为路径通过。`message-v2.ts:1375-1425` 保留持久时间顺序、可见性、限额和最终 thaw，连续候选批共用帧读取状态。代码质量受 B-01 阻塞。 |
| H：连续历史 | 行为路径通过。`cold-store.ts:1589-1628,3248-3342` 保留载荷身份和当前成员校验；`message-v2.ts:1189-1239` 与 HTTP handler `session.ts:212-235` 分别维护正逆向遍历生命周期。 |
| K：兼容性及清洁性 | 读取、校验和预算责任集中在存储层，公开协议与调度保持原状。静态检查问题见 B-01。 |
| 回归测试 | 四个新增测试均能检出基线读取问题，现有断言未弱化。提交规模检查问题见 B-02。 |

已核对计划记录的红绿场景、只读探针、包内回归命令及测试实现。独立执行的 `git diff --check` 通过。受只读审计权限限制，本轮未独立执行 Bun 测试、类型检查、Guard 或真实库探针，以上 Guard 发现依据实际 diff 与仓库明确规则，未将其表述为已经运行的 Guard 输出。

## Primary-path and fallback verdict

通过。

搜索、Fork、工具尾部和连续历史均在首次失去读取范围或解码生命周期的位置修复。载荷相同则复用、载荷变化或超预算则通过原解码器读取，属于同一读取合同。原有裸联合搜索、Fork 按写批重复读取、工具全会话排序以及连续页无条件丢弃解码结果已被替换。

未发现新增备用成功路径、异常吞没或第二套冷存储解码语义。新增诊断路径占比为 0%。

## Code quality verdict

**BLOCK。**

B-01、B-02 涉及仓库明确的 error 级机械门禁。修正应局限于当前批准的读取实现和新增测试，保留 R3 的业务语义、回归灵敏度及文件范围。复审时应提供针对实际改动的 Guard 结果。

## Release verdict

**BLOCK — R3，第一轮 full-scope implementation audit。**

当前实现不得设置 `Status: verified`。修正 B-01、B-02 并完成对应验证后，对完整实际 diff 重新进行独立实现审计。
```

| 2 | R3 | yes | No blocking findings | FU-01 | APPROVE | ses_d7fe9275effe62ofS8W3XsFfsV |

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

上轮两项阻塞均已解决：

- **B-01**：`packages/core/src/storage/cold-store.ts:3293-3358` 将候选块选择与帧身份比较分别归入 `selectedBlocks` 和 `frameRowsForPage`，保留原有读取、过滤和解码语义。`packages/opencode/src/session/message-v2.ts:1405` 已按必填 Tool 状态合同移除重复判空。§23 记录了针对五个实际改动文件的 Guard 检查结果：0 errors、0 提示。
- **B-02**：`packages/opencode/test/session/messages-pagination.test.ts:174-277` 已按自然表达式拆行，新增行平均长度降至 38.42，原有四项回归断言及清理逻辑完整保留。

本轮无新增非阻塞发现。

## Follow-up

- **FU-01**：子会话 Fork 到根会话时，冷正文包仍可能在完整性校验和正文恢复阶段分别解码一次。当前路径见 `packages/core/src/storage/cold-storage.ts:399-416,444-455`。该成本与固定基线一致，维持 §20 的原分类。
- P2 独立分页、Event、预热及跨阶段共享继续维持原范围。

## Rejected speculation

- 保留 `Archive.bind` 默认冷热合并符合现有消费者的完整逻辑行合同，无需全局改为热表读取。
- `packages/schema/src/v1/session.ts:298-363` 明确要求 Tool 的 `state` 和 `status`，CLI 导入也通过 `SessionV1.Part` 解码。无需在工具窗口重复实现输入校验。
- 不要求跨请求缓存、跨 Fork 事务共享对象、额外索引或持久化迁移。
- 读取窗口遵守已批准的相邻页和原始字节预算，无需扩展为任意容量的全历史缓存。

## Requirement and traceability coverage

审计对象为 `docs/plans/scoped-archive-reads.md` R3 及第二轮实际实现 diff。固定基线 `925fe0b1d1b82767f5481d2b6991304f3cabdd9c` 与当前 HEAD 一致。

已核对五个代码及测试文件的全部实际改动区域、canonical plan、相关生产者和消费者。实际生产代码增删为 `+211/-118`，测试为 `+105/-1`，与 §23 返工记录一致。六个无关暂存文件不属于本次改动。

| 范围 | 审计结论 |
|---|---|
| S：正文搜索 | 通过。`cold-store.ts:2901-2913` 的归档资格排除 Text；`cold-storage.ts:498-523` 使用物理表，保留原冷正文、作用域和可见性条件。 |
| F：Fork 映射及复制 | 通过。`message-v2.ts:1146-1170` 在同一快照按已选消息限块；`cold-storage.ts:352-357` 按完整 Part ID 集合读取；`cold-store.ts:3204-3237` 保留精确成员、源会话和块范围。空集合通过 JSON 空成员关系返回零候选。原映射、引用检查、事务和写入批次保留。 |
| T：工具失败窗口 | 通过。`message-v2.ts:1375-1425` 保留持久时间顺序、跨消息工具排序、隐藏和 pending 过滤、限额及最终 thaw。候选批次间复用同一帧读取状态。 |
| H：连续历史 | 通过。`cold-store.ts:1589-1628,3248-3358` 按当前成员与完整载荷身份复用解码结果；`message-v2.ts:1189-1239` 和 HTTP handler `session.ts:212-235` 分别管理逆向和正向遍历生命周期。 |
| K：兼容性与清洁性 | 通过。读取范围、解码预算和载荷判定留在存储层。业务层提供候选范围、停止条件和遍历生命周期，公开协议、页大小及应用调度不变。 |
| TDD 与验证 | 通过。四项新增回归覆盖基线实际缺陷，保留原行为断言。既有冷热工具、Fork、快照、分页、搜索与 HTTP 测试继续覆盖兼容性。 |

§23 记录返工后的 core 42 pass、opencode 257 pass/1 既有 skip、分页专项 69 pass、两包 typecheck、Guard 和原始只读探针通过。只读探针保持搜索零归档块、Fork 复制 6 块、工具选择 1 帧、历史 8 帧及 120 包，结果摘要一致。

独立执行的 Git 范围检查及 `git diff --check` 通过。本轮依照只读审计权限核查源码、测试、实际差异及 canonical verification evidence，未独立执行 Bun 命令或真实数据库探针。

## Primary-path and fallback verdict

通过。

搜索、Fork、工具窗口和连续历史均在首次丢失读取范围或解码生命周期的位置修复。返工后的块选择及帧身份比较属于同一读取算法的职责拆分。载荷变化或超预算时继续使用原解码器，当前成员和引用校验保持有效。

`message-v2.ts:1223` 的类型谓词包装仍调用原有 `NotFoundError.isInstance`，其定义见 `packages/opencode/src/storage/storage.ts:11-16`。错误匹配范围及既有空结果合同保持不变。

原有无范围正文联合查询、Fork 按写批重扫、工具全会话排序及连续页无条件丢弃解码结果已被替换。未发现新增备用成功路径、异常吞没或第二套解码语义。新增诊断路径占比 0%。

## Code quality verdict

通过。

返工集中在批准文件及既有职责范围内，消除了上轮阻塞项。新增私有辅助函数分别承载块范围选择及解码身份判断，未扩展公开协议、配置或依赖，未弱化原测试和安全检查。

提交阶段仍须按用户合同正常执行仓库 hook，并保留无关暂存内容。

## Release verdict

**APPROVE — R3，第二轮 full-scope implementation audit。**

本次批准仅适用于当前 R3 及以下实际代码对象：

- `packages/core/src/storage/cold-store.ts`：`4dcf73c8cb8`
- `packages/core/src/storage/cold-storage.ts`：`6a14ba5ef9a`
- `packages/opencode/src/session/message-v2.ts`：`5fef7324a3c`
- `packages/opencode/test/session/messages-pagination.test.ts`：`70ae2346879`
- `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts`：`663d3ab5ff3`

可将本轮 verdict 原样记录至 canonical plan，设置 `Status: verified`，随后按用户授权执行限定路径提交。
```
