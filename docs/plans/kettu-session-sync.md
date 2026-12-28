# Canonical Implementation Plan: Kettu Server 会话恢复与事件一致性

> Status: verified
>
> Revision: R27
>
> Approved revision: R27
>
> Audit mode: full-scope
>
> Requirement source: 本会话 GOAL、九项清单、用户重写要求和 R4 后的验收授权，见 §1（末条为准）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-28

唯一实施规格。R1 前固定 HEAD：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`。所有增删与回归相对此 SHA 计算。终态为 verified-implementation-and-commit；已实施部分与本轮待审修改一并验收。
## 1. Verbatim Requirement
> OK，下面你的任务就是修改前八项以及第十项。按照你所声称的，控制在4个生产文件以及1个测试文件中进行相应的调整。调整的行数，生产代码修改行数不超过800行，测试代码修改行数不超过800行
> - **目标终态**：<approved-plan-only>
用户直接引用的前一条答复清单（保留原编号、原文和范围）：
> 1. Compaction 恢复异常 | 避免重复压缩记录，同时补齐断线期间完成的压缩
> 2. 重连初期丢失事件 | 修复文本、工具及错误事件丢失，避免失败显示为成功
> 3. Question、Permission 重复通知 | 避免同一待办反复创建、取消及重新弹出
> 4. 消息编号不一致 | 统一实时消息与历史回放的编号，改善缓存同步及 Fork
> 5. 历史分页报错 | 兼容 Kettu 自生成的游标，解决模型请求历史翻页 400
> 6. 重复查询历史及状态 | 合并并发请求，消除多会话重连时的平方级查询
> 7. 模型选择竞态 | 避免旧请求覆盖用户新选择的模型
> 8. 后台任务回传 | 支持最新的 BackgroundResult，解决空消息及子智能体状态异常
> 10. 待办记录积累 | 避免已结束的待办无限积累、反复重发
此前明确的窗口要求：“普通历史请求上限是什么意思？我能不能把这个600300都改成1200？断线重连恢复也是600600。这个Open TUI不改变，原生客户端主动请求改成160条每页，向前翻页默认加载120条。可以进行这样精准的调整。”
约束来源：同一 GOAL 合同第一性门禁、阶段 1、2 和最终证据。本会话用户原文：
> 我不希望调整KETTU。
> OK，就按照这个Pony Tail的逻辑进行修改。
> 。同时你要注意按照Pony Tail的原则。就是能LTS的，能Long Time Serv- Long Time Support的就Long Time，避免说让一些东西你过度加一些各种门禁啊，等一些东西，适当保持部分的泛化性，也就是一些东西本身能从根源处让它享受到普适性的收益，就避免局限性的去压在部分的一些Provider压在部分的一些这个什么什么一些东西啊，就是避免去增加我们基线不具有的一些这种一些门禁Gate断言，或者说这种什么额外的这种过度的逻辑判断。
用户追加约束（本会话 2026-12-27，依次为设计要求、对文件职责的澄清及重写指令）：
> 避免过度改改改改改，同时相应的文件，每一个文件应当有具体清晰的职责功能，不应该不同文件，或者说不同代码之间的生产的职责、生命周期过度相关，或者说过度耦合。请你注意这些内容。
> 不要在这方给我说什么复现几种情况怎么怎么样。我问得很清楚，当前你的这几个生产文件的职责分别是什么？不同的生命周期的传递应该是如何？我希望不同文件的生命周期的传递尽可能的少，尽可能的小。不要A传给B， B再传给A， C再传给A，然后怎么怎么样，就很麻烦。
> 要求按照这套逻辑进行相应的调整以及相应的修改。你可以将你的方案进行完全重写，以R1进行。同时你应当撤回你所实现的一些与之无关的相应的逻辑内容，降低复杂度降低复杂度，出问题就降低复杂度出问题就降低复杂度。每次出问题你不应该考虑加补丁，我再说一遍，每次出问题，优先想着如何调整现有结构，删代码，不要去加代码。每次的问题都应当通过代码改动的精简来解决，不应当通过在竞增。
历史审计索引和批准原文见 §22；本次按下方用户裁决与 §19 计量。
用户体验取舍（本会话新 R1 复议后的追问及授权原文）：
> 你觉得什么方向更适合用户的使用体验呢？就是不增大复杂度的情况下，你觉得用户在哪方面会在意这件事情？他在意还是不在意？如果不在意的话，一般的较好的就是不是说较好的，一般这种简单的解法是怎么样？
> 你自行分析用户的需求即可。
验收范围更新（本会话 R4 草稿后，question 提问、用户选择及所选项说明原文）：
> 是否授权本次按适配器能直接保证的行为验收？九项都保留，客户端跨连接误判、漏收与重弹冲突、嵌套等待归属列入上游清单，明确记录未解决，不作为本次方案的放行条件。
> 按适配器验收 (Recommended)
> 不改 Kettu。按真实事件与历史结果、待办身份、后台回传正确交付验收，仍要求无新增回归，完成独立方案审批。
按协议出口核对用户收到的真实数据。三项下游消费问题见 §20，保留对照和基线保护。
追加授权（本组第六轮后，question 原文、用户所选项原文）：
> 约定的 6 轮已用完。复核确认还剩三处：请求账本停在 running 会让会话挂住、首条回复前的失败没写入最新页、并发新增消息会把第 160 条压缩挤出恢复范围。是否授权再修订方案并追加最多 2 轮独立复审？仍只审方案，保留九项、4+1 文件和两类各 800 行上限。
> 追加最多两轮 (Recommended)
用户随后追加：
> 降低复杂度降低复杂度降低复杂度。
本次删去无限账本观察、160/440 分流判定和跨 HTTP/SSE 确认。终态只有一个转换规则，状态只信 daemon。断线补漏单次最多读取 600 行，首次加载及普通分页仍使用各自的原窗口。
用户对 R8 的追问及随后指令原文：
> 怎么又统一读取最多600条了呢？不是首次加载1200条了，每次读取是多少多少多少多少吗？这啥意思啊？什么是报明确报结果不可确认并结束运行状态？啥意思啊？这干啥的呀？ Daemon怎么会需要这种逻辑呢？
> 继续完整完成相应的任务，不要自己去增加一些用户所不需要的复杂度。
R9 保留所有原窗口：首次 1200、普通最高 1200、原生最新页 160、向前缺省 120、断流补漏 600、TUI 300。删除按“结果不可确认”生成失败的规则；运行状态由 daemon 决定，执行结果只投影真实事件和持久结果，不补造业务结果。
用户对剩余限制的明确裁决（本会话原文）：
> 我请问一点，生成重复卡又怎么了？什么叫生成重复卡？那没有问题啊，你改不了就不改嘛。你非要在这地方问我问我问我，然后又说啊这个地方没有办法做保证，那没办法做保证就不改嘛，这就明确的限制嘛，你非要去搞这些东西干嘛？
按这条裁决保留 Kettu 跨轮重复消费所产生的重复卡，不再为此增加去重协议、延迟或补偿路径。daemon 缺少结果时仍只提供真实忙闲及已有结果，不把缺失信息变成失败。其余九项按适配器真实协议交付验收。
R11 最后一次全范围审查的追加授权，提问和用户所选项原文：
> 技术问题已修正，审查员也已确认。现在只差 R11 的最终全范围审查，但原先授权的 8 轮已用完。是否授权再审一次？不增加功能、文件或设计分支。
> 完成最后一次审查 (Recommended)
仅将本组审查上限从八轮增加至九轮，范围、设计、文件数及改动预算保持不变。
后续用户授权（本会话 Session GOAL，2026-12-27）：
> - **目标终态**：<verified-implementation-and-commit>
> 你的文档长度有问题，超出上限了。
> 降低复杂度降低复杂度降低复杂度。
仅执行原始九项、既定契约、固定基线新回归和防止崩溃、挂起、数据丢失、持久化损坏、权限或安全弱化所需的最小修复。其他现存风险记入 §20。按模板只保留历次裁决和修订索引，删去已撤回的设计论证。
本会话用户追加裁决（2026-12-27，question 原文与所选项）：
> 生产的总行数上限最多调整成1000。
> 生产总增删按你刚定的 1,000 行，测试仍为 800 行。R11 另有一条“生产和测试分别不净增”，是我把精简要求写成的验收条件。保留它就意味着生产最多新增 500 行、测试最多新增 400 行，且必须删掉至少同样多的基线代码。是否按总增删上限验收，取消这条额外限制？
> 只限总增删 (Recommended)
> 生产 ≤1,000，测试 ≤800。保留九项、4+1 文件及全部质量检查，按新口径独立复审。
用户后续直接指令，原始会话 `ses_d58a058faffeB5iUBgNJXmR7ZA`、用户消息 `msg_2b76dba6c001x5ab7HGsDygveb`，晚于问答选项（原文，全文 102 字）：
> 我再说一遍，优先减少复杂度，优先减少复杂度，优先减少复杂度。我认为你当前已增加了过多用户所不需要的什么回归的检测。用户都没有，从来都没有对你要求过任何的回归必须完成。你自己给自己加的套，你自己给自己解绑。
按上述最终指令和 policy:28–39，保留九项行为验证、仓库质量检查和独立审计。上方“保留九项、4+1 文件及全部质量检查”为此前选项说明；新增的扩大回归要求以此后用户原话为准。先前计划自行追加的全套 prompt/task/shell、runner、compaction、processor-effect、实机及交错枚举不作额外放行前提。已有测试及其断言照常保留。
本会话用户在第三轮实施审计后的原始授权：
> 是否授权继续修正并追加独立实现审计？保留生产总增删 1,000 行、测试 800 行、4+1 文件和九项范围。优先删除从历史推断成败的逻辑，复用已有执行结果与完整摘要，不增加整套回归或额外状态层。
> 追加两轮 (Recommended)
> 最多再做两轮实现审计，获批即停止并限定提交。
原始授权：`msg_2b7e23216001bRJRXcJkAyWbka / prt_2b7e25df4001GM1H0F61Nn12hl`。仅把本次独立实现审计总上限从 3 轮调整到 5 轮。
本会话第五轮后用户的 question 及所选项（`msg_2b8344b31001WIRAE4gNY2cInn / prt_2b8345917001c7mqEA32tRWT4o`）：
> 五轮授权已用完。最后一轮有五个问题已复现：重连时失败或手动取消被报成成功，旧快照卡住新一轮，子任务结束后重新显示运行或挂接时漏显示。是否授权继续精简 `events.ts` 并追加独立实现复审？仍按生产 1,000、测试 800 行和原九项范围验收，获批才提交。
> 追加一轮 (Recommended)
> 统一执行收尾和摘要识别，分开历史补显、状态读取与父链发现；复验上述场景后再审一次。
用户随后强调：
> 有问题就简化调整逻辑，不要再反复地去增加。已经说得很清楚了，很多问题来源于你的架构设计是完全错误的，完全复杂冗余的。你非要像是一个树一样生长生长生长生长，但其实它不是树，它不应该成树。
本会话第六轮实现审查后的 question 及所选项原文（msg_2b878e9c6001CqQnn5WMBYnYbL / prt_2b879077200137ajLMGSUumUfS）：
> 第六轮未放行。我复现了两类错位：历史晚到时，已结束的任务可能重新显示运行、漏结束或把其他客户端的失败报成成功；挂接过程中，也会漏报主会话启动或误报子任务运行。六轮授权已用完，当前改动未提交。是否继续？
> 精简后再审一轮 (Recommended)
> 在原九项和 1,000/800 行内调整事件归属：历史只补内容，执行只在一个入口收尾；主、子会话共用同一份最新状态。复验后再审一次，获批才提交。
最新设计约束，用户原文（本会话 msg_2b8838499001pWJPi4XdEoFp7L / prt_2b88384b4001gtnPEXhHbOAB3m）：
> 一、三组需求在各自范围内，什么才是“好的修改”
> 1. D 组 kettu-session-sync（最典型的“防御过度 + 切片洗白”）
> 用户的真实需求（来自 kettu-session-sync.md）：
>
> 断线重连后能把当前会话的状态恢复到 Kettu UI（包括进行中的流、待处理的 permission / question 表单）；
> 正确同步子会话关系与标题，结束后正确关闭流；
> Plan 中用户明确接受过局限（例如极端竞态下偶发重复卡片可接受，不要求做一套分布式强一致状态机）。
> 当前为什么差：
>
> events.ts:401–415 的 Binding 塞进了 13 个可变字段（titles / starting / unfinished / delivered 4 个嵌套容器 + pending + joining + epoch + mode + running + seen + after）。
> pending.ts:6–108 为“拉快照期间并发来事件”专门造了一套 reads: Set<Observation> + WeakSet + [Symbol.dispose] + closed 600 条 LRU 撤回队列。
> events.ts:803–846 又在 server.heartbeat 里挂了全量 settle() 轮询，并把原本简单的 for await 裹成了 Effect.runPromise(Stream.fromAsyncIterable(...).pipe(Stream.runForEach(() => Effect.promise(...))))。
> 为了把 cc-excess 压到 0，把单类拆出 20 个新增方法（8 个正好卡在 CC=10） 互相网状调用。
> 好的修改应该怎么做：
>
> 删掉本地副本，回源拉快照作为唯一事实源：重连或 join 时直接调用一次 SDK 拉会话当前消息 + 当前 pending permissions/questions，把 UI 渲染到快照即可；后续增量走 SSE 事件流。
> 把 Binding 压回 3–4 个字段：{ sessionID, directory, relation, epoch }。删掉 starting、unfinished、delivered 双写表，删掉 server → events 之间的 admit / reject 握手和心跳 settle() 轮询。
> Pending 只留当前活跃的 questions / permissions 两个 Set（或直接从事件透传）：删掉 Observation / reads / WeakSet / [Symbol.dispose] 对账器。
> Events.listen 用原生 for await (const { payload } of source.stream)：配合一个纯分发函数 handlePayload(turns, payload, emit, signal)，不再套 Effect.runPromise(Stream...) 壳。
> 预期体量：events.ts 可从 862 行 / 301 分支压回约 620 行 / ~190 分支，逻辑单向清晰。
最新用户指令（本会话，2026-12-28）：
> 继续继续，你可以复用相应的内容以及task，请保持有效、高效。如果某些东西你反复做，做不好，你应该首先想一想，去收敛相应的逻辑，避免增加很多的补丁。因为一个好的架构往往比一个好的补丁更加重要。一个好的架构能够天然地杜绝很多的一些bug或者问题，也就是某一些逻辑流程，你就天生的、天然的不让它去见到对应的对应的位置，其实是很好的。
本会话用户追加（2026-12-28，msg_2b8b26e2b001YpW34QgK7ndF0V / prt_2b8b277a3001nzPf11qPh3qh26，答复关于首条回复前其他客户端取消的问题）：
> 这个我允许你对DAE MON的个别文件进行限制调整，但调整的幅度不应该超过32行，生产代码不应该超过32行的修改。然后同时我当天也发现一些问题，就是在整个会话结束之后， KETTU这边会显示成取消。我指的是当前我正在已经部署的这个KETTU的那个EXE，它会显示成就是会话被取消，但事实上它是已经正常结束了。如果你当前的内容已经解决了的话，那你不需要去参与。如果没解决的话，你也可以顺带地去看一眼。
>
> 有效完整进行任务
本会话用户继续授权（msg_2b8c41a4b001ITiod6reZ6xFqk / prt_2b8c4489e001se4cM79R4rhzz7）：
> 真实取消由 `runner.ts` 和 `session/run-state.ts` 共同确认，直接在这里通知可同时覆盖主会话、子任务和手动压缩。`run-state.ts` 有另一位 Agent 未提交的后台任务改动。你之前要求同文件混改时停止并报告；是否允许我只提交自己的差异？daemon 仍限 32 行。
> 隔离提交自己的改动 (Recommended)
> 保留对方的工作区和暂存内容，用独立索引只提交本次差异，正常执行 hooks，提交前后核对不夹带。
本会话最新 question 授权（msg_2b8cc4f04001pkOjnslvvjkAXu / prt_2b8cc6c22001cv4d43XKB1UWz0）：
> 六轮方案审查只剩一个问题：生成中取消时，Processor 已发过取消通知，Runner 再发一次会让其他客户端重复提醒。是否授权在 daemon 总增删 32 行内统一取消来源，追加至多两轮方案复审？已授权的最后一次实现审查仍留给最终代码。
> 授权，同时增删行数调整到48行的上限。但你应当适当避免对DAE MN做处理。
本会话最新授权（msg_2b8dcafbf001NambYRtpXpiFE9 / prt_2b8dcb8360016A03nkYQf2SgqN）：
> 两轮追加方案审查已用完。取消重复通知的问题通过了，最后发现后台压缩的 413 错误仍要交给原逻辑裁剪重试。是否允许只收紧通知出口，保留现有错误分类，再做方案复审？
> 授权继续至放行 (Recommended)
> 后续同一范围自动修订及必要复审，不再逐轮请求授权。仍限 daemon 总增删 48 行，适配器 1,000 行、测试 800 行，通过独立实现审查才提交。
本会话用户最新约束（2026-12-28，讨论收紧和扩面后对本任务的直接指令）：
> 类似于这样，不得施加任何一个用户没有要求的，你擅自收紧的，抛出错误啊等等一些东西。
本会话执行指令（msg_2b96fe902001PdYaUyyUACmqFD、msg_2b9f8fe8c001pNXSf7We7q7ldf、msg_2ba05b8d0001cFT1XYjUXaugFV）：
> 继续相应的完整任务流程，不要加入一些用户本身没有要求的收紧等的各种内容。我当前去睡觉了，不要question我，你自行完成今天的任务流程。
> 高效进行，同时避免过度运行test，你可以复用task
> 继续，高效进行，同时避免过度运行test

## 2. Explicit Non-Goals
本次处理 §1 九项、窗口和新约束，不增加 Guard、额外审查角色或其他任务的服务接线。协议为 Kettu 原生 OpenCode Server。既有 ACP、TUI 的 300 条内存窗口、除 §10.5 取消事实外的 daemon、模型执行/自动审查、公共协议/SDK、Kettu 源码和安装配置均不是改动点。自动建议/标题生成的临时会话、第 9、11 项见 §20。保留真实 Fork 的排他边界和 DELETE 仅解绑。只在现有可观察证据范围内恢复；不承诺进程退出后重建全部瞬时事件。
## 3. Repository Context
| 来源 | 约束 |
| --- | --- |
| `CONTEXT.md`，`docs/adr/README.md`、`0001-triage-labels-and-team-assignment-coexist.md` | Session 持有持久历史；本次只投影，不能改模型使用的 Session History、Context Epoch 或计费。该 ADR 约束分类标签，与本协议无交叉。 |
| 根 `AGENTS.md`、`packages/opencode/{AGENTS.md,test/AGENTS.md}`、`src/server/routes/instance/httpapi/AGENTS.md` | 遵循依赖方向、按需具名导入、包内 Bun、现有公开 seam 和可控 barrier；HTTP API、generated 文件不变。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md`、`docs/guides/workflow.md`、本轮 GOAL | 只修首次偏离点；按固定基线验红、统计所有保留的 diff；计划与实施分离。审计规则、变更权限以本轮合同为准。 |
| `docs/plans/kettu-server.md:135–150`、`docs/plans/kettu-transport-followup.md` | 作为既有使用约束的线索：一次驱动独立绑定、显式挂接、流丢失撤回、两次保活、改名和附录。实际行为已对代码和客户端重新核对。 |
## 4. Files and Evidence Read
路径缩写：O=`packages/opencode`，S=`O/src`，D=`S/cli/kettu`，H=`S/server/routes/instance/httpapi/handlers`，T=`O/test/cli/kettu.test.ts`。下表行号为调查时工作树（包含 §15 列明的预存改动）；重放旧行为用 §1 前的完整 SHA。K 为 [KettuAI/Kettu v0.1.109 的 src/agent-host](https://github.com/KettuAI/Kettu/tree/v0.1.109/src/agent-host)，C=`K/opencode/connection.ts`，M=`K/opencode/mapper.ts`。升级前检查过 v0.1.108，同名消费点已用 v0.1.109 逐文件复查。
| 证据 | 证明的事实 | 类别 |
| --- | --- | --- |
| E1 `O/script/kettu.ts:15–63`、`D/server.ts:10–90,110–132,212–378`、`D/view.ts:13–51,116–229` | 独立鉴权 handler 接同一个 SDK；目录定位、选项、消息窗口、投影、错误与解绑入口 | observed |
| E2 `D/events.ts:14–207,209–314,329–458,460–565`、`D/pending.ts:7–91`，四文件 `git show` 与暂存差异 | 每流订阅和 Turn、跨流 binding、读写共享状态、压缩、撤回、恢复和回收 | observed |
| E3 `S/session/{status.ts:24–48,run-state.ts:82–98,session.ts:514–526,721–749,958–986,prompt.ts:1145–1221,1590–1602,1995–2005}`、`H/{session.ts:137–138,493–519,global.ts:1–137}`、`packages/server/src/handlers/event.ts:1–65` | status 返回进程活跃表；每步都可 busy，idle 退出；prompt 异步失败；消息、Part、delta 和移除是分立事件 | observed |
| E4 `S/session/{processor.ts:308–324,747–799,962–1021,1118–1128,compaction.ts:491–512,546–578,648–691,753–789}` | 开始时存空 Part；重试移除；成功先附证据再提交完成时间和 Compacted；取消会隐藏 | observed |
| E5 `S/session/{schema.ts:9–23,message-v2.ts:109–132,988–1057,1148–1173,1430–1448}`、`S/id/id.ts:1–80`、`H/session.ts:196–284`、`packages/core/src/storage/cold-store.ts:1599–1610` | 单条读隔离 session/hidden，分页按时间与 ID 排序，Part 按 ID，Fork 排他。游标解码不查 ID 对应时间 | observed |
| E6 `S/{question/index.ts:90–150,permission/index.ts:292–314,403–455}`、`H/{question,permission}.ts`、`packages/schema/src/v1/{session,question,permission}.ts`、`packages/sdk/js/src/v2/gen/sdk.gen.ts:3041–3116,3785,4032–4164` | SDK 参数、列表作用域、真实待办身份、先改集合后通知，可能无显式回复；授权由 daemon 判定 | contracted |
| E7 `S/background/result.ts:14–32,66–83`、`S/tool/task.ts:370–385`、`S/tool/shell.ts:941–964`、`S/session/prompt.ts:1589`（并行工作树）| 用户消息由真实 synthetic Part 构成，子任务用 childID、命令用 shellID。仅 cancelled 走 noReply。本次只投影，不接线或提交生产者。| observed |
| E8 C:125–135,530–543,854–878,1342–1509,1534–1590,2034–2045,2150–2456 | 重连并发读 recent、active、inbox，活动时 waiting；原生选择、分页、回退、Fork | observed |
| E9 C:2467–2691,2726–3067、K/session-updates.ts:750–787、K/sessions.ts:11273–11289,19324–19350 | 宿主挂接、排队、eventEpoch、回流、子目标与中断 | observed |
| E10 K/opencode/protocol.ts:156–254,270–283、M:181–193,504–606,641–665,760–854,1003–1018,1135–1179、K/model-requests/opencode.ts:37–45,269–316 | idle、synthetic、回放键、ordinal 和方向游标 | contracted |
| E11 T、O/test/session/messages-pagination.test.ts、script/guard/leak-preload.ts | 真实 handler/SDK、可控流、双客户端、daemon 和分页验证 | observed |
| E12 固定树和 §18 内存覆盖、桌面 0.1.109.0 | 实测症状及回归范围 | observed |
| E13 S/effect/runner.ts:76–107,191–205、S/session/{run-state.ts:87–96,150–168,processor.ts:1116–1161,1328–1340,prompt.ts:439–536}，O/test/effect/runner.test.ts:491–516 | 取消先 idle；正常先助手；异端可误报成功 | observed |
| E14 packages/llm/src/protocols/openai-responses.ts:784–841、O/test/session/processor-effect.test.ts:1010–1038 | 同助手多推理槽与重试移除均可达 | observed |
| E15 S/tool/task.ts:145–151,228–232,288–332,411–473、S/session/session.ts:803–839、O/test/{tool/task.test.ts,session/prompt.test.ts,lib/llm-server.ts}、packages/sdk/js/src/v2/gen/types.gen.ts:184–213 | 父工具已结，子仍可活动；工具元数据不足以证明父关系 | observed |
| E16 S/session/compaction.ts:97–117,594–623、packages/schema/src/v1/session.ts、K/sessions/round-breaks.ts:73–99,142–154 | 技术重放保留 goalTurnID 与报告，唤醒会再次切轮 | reachable |
| E17 C:1568–1629,2281–2340，K/sessions.ts:27312–27324,45572–45589，K/opencode/driver.ts:1–10 | 关闭不保证 DELETE；重连归驱动 | observed |
| E18 H/session.ts:425–450、S/session/{prompt.ts:1682–1696,2377–2381,processor.ts:249,1328–1340,compaction.ts:486–512,700–848}、T:1576–1704 | 手动独占 shell，摘要 parentID 对应 auto:false 标记；后台可延后提交标记 | observed |
| E19 C:109,2287–2295,2330–2339,2374–2392，K/sessions.ts:11047–11058,29247–29267,29357–29372，K/session-updates.ts:626–644,777–802 | 两秒重叠水位，跨 scope 同 ID 可能重新分配 | observed |
| E20 S/effect/runtime-flags.ts:45–46、S/session/status.ts:32–45、O/test/{session/session,tool/task}.test.ts、C:2621–2639,2726–2829 | 活跃表不列 idle 祖先 | observed |
| E21–23 C:2281–2456,2471–2618，K/opencode/server.ts:156–225，K/network.ts:158–163，M:492–606,777–1021，K/session-updates.ts:621–802，K/replay-pace.ts:60–105 | active 无目录归属，HTTP 与 SSE 独立，无消费屏障。新行追加，按键原位更新 | observed |
| E24–26 C:799–801,1327–1443,2281–2417、K/sessions.ts:19341–19348,24102–24171、K/session-updates.ts:725–775、M:865–991,1148–1177 | limit=100 主动读正文，connected 触发重连；已闭卡不复用 | observed |
| E27–28 E7、H/global.ts:62–88，O/test/session/messages-pagination.test.ts:194–245、C:124,2281–2340,2411–2429 | cancelled 不开轮。冷块读失败可使整页失败；流退出才重连 | observed |
| E29–31 D/server.ts:110–132,271–306，S/session/prompt.ts、packages/core/src/{session/projector,storage/cold-storage,background-job}.ts，C:1341–1391,1459–1484,2281–2456,2593–2618，K/{acp/hidden-sessions,sessions/side-questions,side-chat,next-message}.ts | Fork 重写消息 ID 保留时间；隐藏收集和普通重放不同，noReply 可晚到；new/fork 不保证 waiting，scope 可换 | observed |
| E32–33 D 四文件、node_modules/effect/dist/Stream.d.ts、E25、§18 | 基线回调登记和旧状态重叠；有序流与 HTTP 无跨通道排序 | observed |
| E34–35 C:2330–2456,2483–2506,2670–2690,2770–2852,2915–3038、M:777–860、K/sessions.ts:37823–37840,37951–37976,38334,38459、K/sessions/past-requests.ts:15–39 | waiting 检查 requests.has；新流不清句柄；inboxID 触发 roundResumed；空 ended 不删除旧行 | observed |
| E36–37 KettuAI/Kettu C 的 v0.1.109 对象 f72a48d01c21 和调查时 dev 对象 692f23cbfbf3 的 2407–2460,2622–2691；K/opencode/background.ts:189–218；H/session.ts:196–261 | 缺 idle 时宿主可自行判成功；宿主在根等待，报告在直接父接纳 | observed |
| E38–40 S/session/prompt.ts:1608–1687,2004–2057、S/effect/runner.ts:64–94,193–205、H/session.ts:493–519,637–645、packages/core/src/session/request-usage.ts:237–252、C:2287–2398,2621–2639,2770–2831 | 已存 user 后才 busy。首助手前异常可先 idle 后 session.error；外部取消的账本可晚于 idle。子 created 会登记为运行中 | reachable |
| E41–42 E15、C:2622–2652、S/session/prompt.ts:1944–1969,2004–2047、H/session.ts:472–519 | 创建需真实直接父；未冻结请求身份时可没有可观察终态 | reachable |
| E43–44 E7、bb65d95ce9e9、E16、C:2346–2398,2484–2491 | 旧 jobID 可见；当前按 Part 元数据和真实取消状态判断是否可唤醒。包内无 backgroundReceipt 写入方 | observed |
| E45–46 D 四文件、T:212–779,799–1094、C:1341–1391,1437–1455,2281–2455,2507–2618,2670–2691,2793–2805 | 旧执行和关闭记录让历史重启；同一 SDK 接收现场帧与快照 | observed |
E47：TUI src/component/prompt/index.tsx:507–511 与 D/server.ts:292–295 都走 H/session.ts:373–383。S/session/prompt.ts:469–481 先取消执行，后按原 ID 闭合；S/effect/runner.ts:191–200 先 idle 再中断。packages/core/src/session/request-usage.ts:237–252,432–450 的 list 按创建时间及 requestID 倒序，get 按确切身份读取。TUI app.tsx:1202–1206 已识别 MessageAbortedError。适用 H 上级 AGENTS.md 已核实。均为 observed。
E48 S/effect/runner.ts:44–93,98–121,185–220、S/session/run-state.ts:80–102,150–170,191–225、S/event-v2-bridge.ts:20–51、S/tool/cancel.ts:27–44、S/session/prompt.ts:429–436,446–485,1697–1708、O/test/effect/runner.test.ts:438–498。真实取消共享一次 Running/Shell/ShellThenRun 到 Idle 的转换，正常退出不走取消路径。直接子会话取消、递归和压缩还没有 marker 时都可达此处。
E49 S/session/processor.ts:1135–1163,1330–1342，O/test/session/processor-effect.test.ts:1688–1761，packages/app/src/context/notification.tsx:305–315,366–409：处理器直接中断需要发错；已由 runner 通知的取消若再走 halt 会重复提醒。Effect v4 Fiber.interruptAs 支持 annotations，Effect.onErrorIf(Cause.hasInterrupts) 观察同一个中断 Cause。验证见 §18。
E50 S/session/prompt.ts:2355–2359,2697、compaction.ts:513–518,560–563,832–851、processor.ts:249–250,1135–1163,1330–1342 与 O/test/session/prompt.test.ts:8309–8375。后台摘要单独 fork，主请求正常退出也会关闭它；input.background 已经明确其不拥有会话状态。实测共享工作树的真实请求见 §18。
E51：S/session/schema.ts:10、message-v2.ts:109–132、H/session.ts:196–209、packages/sdk/js/src/v2/gen/client/client.gen.ts:91–115,201–233。MessageID 接受 msg 前缀；time 已有非负有限数契约。SDK 缺省返回 data/error，直接读取用既有 throwOnError。§18 含对照。
E52：S/cli/cmd/import.ts:82–95、S/session/message-v2.ts:109–132,531–532,1020–1055、S/session/revert.ts:76–94，持久化同毫秒按 UTF-8 BINARY；S/session/compaction.ts:566–576,684–692 先发正文和附录 Part 再发 Compacted；C:1346–1365,1568–1619,2433–2447,2477–2482，同一 SSE 上也可关闭本地会话后重新挂接。§18 实验可复现。
## 5. Current Behavior
固定基线按 status 创建或丢弃 Turn，导致连接初期丢上下文、idle 误判，给挂接者重发最后一个完成摘要。两个待办列表分别触发相同历史读取，刷新会撤掉现有卡再创建，答复的 ID 保存至解绑。模型选项在 await 后不分版本删除。合批后台文本在历史中成为空用户。§18 原始信号 13 红。
实施审计树 ee58777ecf 已删除心跳轮询和关闭记录；其余问题见 §24 第八轮及 E51。直接把补查、旧快照或整会话状态当成主请求的前提，导致原本成功的操作失败、已关闭的执行重启或漏掉真实待办。
## 6. Supported Input Domain and Reachability
| 条件 | 生产者 | 上游保证 | 可执行路径 | owner | 类型 |
| --- | --- | --- | --- | --- | --- |
| 首次打开、同时挂接、丢流、挂起中取消、目录变更、解绑 | E1–4,E45 | HTTP 快照与 SSE 没有共同事务；同一流有序 | GET session/event/form/permission、active、move、DELETE | events/server | observed |
| 提前文本、推理、工具和审批、空闲、早错、手动取消、自动压缩、附录 | E3–6,E30,E45 | Part 和 message 独立；步骤完成先于最终附录 | global.event、消息页与单条 | events/view | observed |
| 本地游标、旧游标、隐藏、撤回、升序和限量查询 | E5,E8 | 客户端可构造方向游标，daemon 按时间和 ID | GET message、fork before | server/events | observed |
| 同时选模型和 agent，prompt 成功或失败 | E1,E8 | 用户能在 await 间修改 | POST model/agent/prompt | server | observed |
| 后台和嵌套子任务，审查员，静默通知 | E7,E16,E41,E44,E46 | 有真实父 ID；childID/shellID，既有 jobID | 子创建、运行、报告、历史 | events/view | observed |
| 非法请求、认证失败、SDK 读失败、流关闭 | E1,E21,E28 | handler 校验，SDK 可报错，断流由客户端重连 | 原 HTTP 状态、流错误和清理 | server/events | reachable |
## 7. Required Invariants
| ID | 行为 | 证据 | 既有验证 |
| --- | --- | --- | --- |
| I1 | 当前压缩显示一次，已开卡恢复真实正文及附录，历史保留原位置 | E4,E45 | T 压缩及双流 |
| I2 | 快照只恢复当前状态，现场流交付增量与真实错误，idle 收尾，结束清理；标题和中断可用 | E3,E45 | T early idle、title、真实取消 |
| I3 | 每次挂接内每个活跃问题或审批只创建一次，回答、消失、工具结束和 idle 关闭；不代答 | E6,E45 | T 竞态与真实审批 |
| I4 | 同一助手每类可见 Part 以相同顺序从零编号，工具按消息限定身份 | E4,E8 | T 编号和原生工具 |
| I5 | 两种游标均按同一排他位置读取，不越过撤回边界；保持窗口 | E5,E8 | T bounds、分页 |
| I6 | 每次挂接同目标的在途快照共享，不按目录重复取全局状态；实时变化优先 | E3,E45 | T coalesces、首次挂接 |
| I7 | 较早写入或发送的完成不得消费较晚选择 | E1,E8 | T consumes |
| I8 | 只投影真实后台内容、关系、标题和活跃子任务；历史已结报告不启动新执行 | E7,E16,E41,E46 | T batched、原生子任务 |
| I10 | Pending 只有两类当前未决集合。关闭即删除，重连不保留已答 ID | §1 最新原文 | T 的旧撤回契约由 B3 替换 |
| S | 会话绑定最多四字段，无历史执行副本、提交握手、心跳扫描与 Effect 流桥 | §1 最新原文、E45 | §18 直接探针和差异核对 |
| S2 | 不增加用户未要求的限制、错误出口或公共副作用 | §1 末条、E5、E51 | §18 与固定基线直接对照 |
## 8. First Divergence and Root Cause
| ID | 起点 → 传播 → 用户症状 | 所有者 | 证据 |
| --- | --- | --- | --- |
| S/I1/I2 | 用过去某次执行的临时状态解释当前快照 → 将历史当新事件或丢掉流首事件 → 重开旧任务、错判结果和压缩位置 | Events 接流与恢复，Turn 收尾 | E2,E45、§18 |
| I3/I10 | Pending 记住答复并重演 → 每次读撤建或重送 → 重复通知 | Pending | 两次换流均收到撤回 |
| I4 | 序号统计不区分助手或前序已缺 → 块错位 | Turn | 0,1,2,3 |
| I5 | 仅接受原生时间游标，忽略客户端窗口 | server 消息读取 | 400，600/40/100 |
| I6/I8 | 按调用方重扫所有状态并把关系发现当活动证明 → 多次读、漏登或误登 | Events.status/join | 2 次历史、4 次状态、81 次并发读 |
| I7 | await 之后无条件删除选择 | server | A 后仍为 A |
| I8 | 先过滤 synthetic 再取正文 → 丢报告；完成报告重发 inbox 会开轮 | view、实时 Part | 空 user、无通知；E45 |
| S2 | 局部 ID 正则误用于旧游标，附加查询错误抛给主请求 | server/events | E51、§18 |
## 9. Responsibility and Seam
| 事项 | owner | 承诺 | 原因 | 其他模块边界 |
| --- | --- | --- | --- | --- |
| HTTP | server.ts | 鉴权、参数、窗口、选择消费、直接 SDK 提交 | 拥有请求和响应 | 不向流登记提交 |
| 快照和增量 | events.ts | 订阅、共同读取、挂接、标题、当前显示及收尾 | 唯一拥有 SSE 连接、SDK 观察范围 | 不管理客户端缓存和持久执行 |
| 待办 | pending.ts | 两个活跃集合的增删和原生通知 | 掌握活跃 ID 与来源工具 | 不持有读、订阅、历史或执行 |
| 投影 | view.ts | 可见性、工具、报告、错误、摘要和消息纯映射 | 两种出口共用字段语义 | 不访问 SDK 或保存生命周期 |
| 实际取消 | S/effect/runner.ts、S/session/run-state.ts、S/session/processor.ts | 真实取消时先发一次既有 MessageAbortedError，随后 idle | runner 独占取消判定，run-state 知道 session 和事件服务 | 不改 API、账本和其他消费者 |
## 10. Single Approved Primary-Path Design
1. 挂接或重连读当前快照，增量从 SDK 全局流进入每流每会话的 Turn。原生 for await、handlePayload 与 finally 有序处理；异步生成器按序交给响应写端，流关闭解除订阅，读取失败按原传输层结束。heartbeat 只透传，保留两次 30 秒注释保活。K 的 recent/active/inbox 读已结历史，适配器不把它变成新执行或报告。
2. sessionID 作键，Binding 仅 directory、relation、epoch、一个未闭合的摘要 ID（窗口外需要点读），不存正文、已投递或执行副本。断流时间只筛离线新摘要。标题、助手、Part 槽、当前工具和子关联归 Turn。结束释放执行内容，换流释放 Turn，解绑清绑定及未决，旧读不覆盖新绑定。实时改名优先于 GET 的标题补缺。
3. 同次挂接共享在途消息、questions 和 permissions，各一次，完毕即释放。单个列表失败由该请求承担；先给本会话执行开始，再交付等待项。全局 status 按批共享；先确认真实父链，再用最新活动状态决定挂接。每次消息恢复最多 600。慢页不阻塞现场流。已有 epoch 及绑定身份用于区分实时变化，idle 使旧活动失效，不使已提交的摘要失效。消息页到达和全部状态确认是两件事。
4. Pending 只保留两类活跃集合，按当前挂接和请求 ID 去重，记录 sessionID 和既有工具键。GET session 标明新挂接，复用 Turn 的恢复进度。到该次首次 waiting 才解除本地旧句柄并按真实列表交付一次，这覆盖收到元数据但本地对象尚未建立的间隙。并发请求共享同一次交接，普通读不重复，原生新建会话不触发重挂接；不向 daemon 代答。真实答复、消失、对应工具终态及 idle 立即退休。换流只交接仍活跃的句柄，不补发已答 ID。历史工具不触发现场终态，现场工具 A 结束只关闭 A；快照用当前工具槽排除 A，不丢 B。在线只由 SSE 建卡，HTTP 返回空数组；无订阅者直接返回列表。原审批和答复接口保持，不代答。
5. 首条消息、Part、delta、工具、错误均走同一 Turn。首次挂接重新展示已开始的助手步骤和运行工具；快照只补缺，不覆盖现场已完成的助手。按本轮真实请求或最后相关助手收尾，不越过手动压缩标记选历史错误。真实错误和取消优先，普通步骤结束不等于执行结束。idle 早于助手或已开的手动摘要时等真实完成；已结束的迟到助手不写下一轮。新 prompt 进入原定位入口、user 或新 busy 释放已结显示标志，GET 不释放。早错发一次，后错不被无依据的成功屏蔽。
   - 零助手仅按实际 user ID 取一次 requestUsage：最新无游标页，或当前任务含直接子任务在 idle 且无直接错误时。error/aborted/completed 对应 failed/interrupted/succeeded。running、无结果不发结论、不轮询。恢复页还未给出请求身份时，不把 busy→idle 猜成成功；现场已有真实完成，或确实没有请求的裸 busy→idle 按协议结束。idle 后的首个真实错误仍交付。静默尾注不抢结算。历史已结报告只走历史。
   - POST interrupt 只发原 abort。Runner 真实取消非 Idle 且原 idleIfCurrent 有效时，先执行可选 onCancel 再原 onIdle，随后中断、清理。保持 replacement 与等待者顺序，正常结束及空闲停止不发取消。SessionRunState 经 EventV2Bridge 发布一次既有 Session.Event.Error/SessionV1.AbortedError，覆盖直接、递归子、Shell 和压缩标记前。仅真实通知过的中断用 Fiber.interruptAs 和当前 fiberId 携带 Cause 注解。Processor 仍停工具、等 Execute、保留已有错误；已通知则 parse 后沿原 cleanup 落盘，其他独立前台中断仍走 halt。后台自动摘要仅限制本不属于它的 error/idle 通知，不动错误分类、重试或落盘；413 仍可触发 needsCompaction、保留尾部并重试。手动压缩保留真实失败。无新 API、配置、持久字段、权限、拒绝条件或取消等待。
6. 同助手的可见文本、推理分别从零编号，移除或隐藏不占位，工具用 messageID 与 callID 联合定位。首帧缺身份/顺序时只按 ID 补一次 viewer，真实信息已足够时不因补查失败丢帧。压缩卡用 assistant.id；仅父标记 auto:false 决定手动，后台不接管执行。现场沿用基线 Turn 当前打开摘要的 text Part（按 ID 合并，含 synthetic 附录）。session.compacted 即解除手动等待，不再点查 HTTP。该流当前卡片若还有已在途的本次恢复，内容投影在其结束时收一次卡，不阻塞 SSE 或执行收尾。即使已 idle，旧页也只给同一打开卡补缺失 Part；按真实 Part ID 排列正文和附录，已提交快照按完整内容收卡。始终以已收到的实际内容和已确认的结果为准；读取失败不拦住真实完成，失败照原请求传播；已收卡不重发，后继卡不受影响。正文只属于本流的打开卡，收卡或断流即释放。首次挂接不发已结旧摘要；已开卡和断线期间新完成的摘要按原位置投影，已开卡在 600 外单查该 ID。两流共享页，已结卡不因旧未完成快照重启。
7. 活跃后代按真实 parentID 追到挂接目标，包含空闲中间关系，排除 permission-reviewer。先挂真实关系再采样，先注册仍活动的子再发工具进度。历史工具只补工具内容，不依据旧元数据发 created。实时创建和任务关联服务当前子目标。按原 ID 把 BackgroundResult 合批正文、子任务 childID、命令 shellID 和已存在的 jobID 投影为 synthetic；混合用户输入仍为 user。实际 completed/error 报告以相同顶层 inboxID 连发 enqueued、delivered；按实际取消报告和 goalTurnID 排除静默通知和重放。
8. 升序/Fork 1200、普通上限 1200、原生无游标 100 取 160、其他默认 120；目录 100/600；TUI 300。沿用 viewer；时间游标不附加直接消息路由的 ID 正则，原值可直接传回；方向游标按 id/order=desc/direction=next 解出 ID，以目标会话读时间。按创建时间、UTF-8 字节序 ID 取排他位置与 revert 较早边界；普通下一页取响应头，升序 next=null。原鉴权、非法参数 400、Fork before、DELETE 仅解绑照旧。选择和发送均在异步读取前固定身份，model、agent 分别按版本写入和成功消费。
9. 直接请求和必要历史边界仍按原 SDK 处理失败，不引入新的前置条件。新增补查（其他活跃目标关系、快照标题、已开卡、前序定位、请求用量）消费 SDK 正常数据分支，缺数据只缺该投影；不把错误转成成功结论，不猜替代身份、不改权限。其他目标或补查失败不拒绝已成功的本会话请求。无手工 throw、额外权限校验、全局等待或持久补偿。
## 11. Secondary and Replacement Path Inventory
| 路径 | 来源 | 分类 | 成功 | 占比估计 | 处置 |
| --- | --- | --- | --- | --- | --- |
| SDK 快照＋现场 SSE | §1 | 主路径 | 真实行为 | 主体 | 同源，不按失败切换 |
| 单条消息、撤回、页外开卡、旧游标、真实请求记录 | E5、E8、E30 | 同一契约的输入分支 | 仅真实 SDK 结果 | 约 15% | 按真实身份读取 |
| 既有错误、权限和 keepalive | E1、E28 | 透传 | 否 | <10% | 保留 |
| 旧关闭补发、提交握手与心跳观察 | 最新用户原文“删掉 server → events 之间的 admit / reject 握手和心跳 settle() 轮询”“Pending 只留当前活跃的 questions / permissions 两个 Set（或直接从事件透传）” | 用户明确撤回 | 否 | 0 | events/pending 无条件删除，B2、B3 观察。失去已关闭 ID 跨流重放能力，仅协议变化或新需求才重议 |
| 延迟补偿、另建事件表、轮询、失败后尝试另一成功实现 | 无 | 禁止 | 0 | 0 | 无此路径 |
## 12. Workaround Deletion and Replacement
| 删除 | 原因 | 取代方式 | 位置 |
| --- | --- | --- | --- |
| starting、admit/reject/submit、settle、流转换壳 | 猜接纳与结果 | SDK 提交和原生 for await；真实当前状态与 HTTP 结果 | server/events |
| unfinished/delivered、时间水位、跨读结局推理 | 猜客户端消费范围 | 当前快照和原 ID 投影，不另存历史 | events |
| 已结队列、reads/Observation/WeakSet/dispose 和 Pending.tools | 补历史撤回和重建 | 两活跃集合，工具只在现场 | pending |
| 逐目录 active、重复 join、慢写覆盖、只懂一种游标 | 缺少调用归属 | 同批共享、选择按字段、排他定位 | events/server |
## 13. Forward Traceability
| 要求 | 路径 | 修改 | 行为验证 |
| --- | --- | --- | --- |
| S/I1/I2 | join、event、GET message、HTTP abort | events、server、view、Runner、SessionRunState、Processor | B1、B2、§18 |
| I3/I10 | waiting、asked、replied | pending、events | B3 |
| I4/I5 | Part、messages、fork | events、view、server | B4、B5 |
| I6 | active、并发挂接 | events | B6 |
| I7 | model、agent、prompt | server | B7 |
| I8 | session.created、tool、报告、标题 | events、view | B8 |
| S2 | GET message、form、permission、SSE | server、events、view | §18 E51 |
## 14. Reverse Traceability
| 概念 | 依据 | 证据 | 不能直接复用的原因 |
| --- | --- | --- | --- |
| 流内当前显示、关联与开卡 ID | S/I1/I2/I4 | E2、E45、T:911–970 | 旧跨流表过度；普通窗口不能定位仍打开的页外摘要，单个 ID 足够 |
| 活跃集合和来源键 | I3/I10 | E6、E45 | 直接重复转发会建多卡；完成 ID 无须持有 |
| 合并在途读、状态有效性、直接父链 | I6/I8 | E3、E41 | 原 status 按目录；后台父工具结束后仍有子任务 |
| 最新结果、真实游标及可见边界 | I2/I5 | E5、E8、E30 | 只有接入端理解客户端游标和消息类型 |
| 选择版本 | I7 | E1 | 旧写可能晚于新写完成 |
| 报告映射和原生投递 | I8 | E16、E44、E46 | 原 synthetic 排除丢内容，纯历史重放会重新开轮 |
| 取消来源 | I1/I2/I8、48 行授权 | E47–49 | HTTP 请求不覆盖子任务和标记前压缩；只有执行者能区分真实取消和空闲停止；原因注解使现有中断处理知道本次事实已发布；E50 中后台摘要只有消息级错误责任 |
| 流内当前摘要、挂接去重、字节序 | I1、I3、I5、S2 | E52 | 复用原流内 Part，完成事件不依赖新查询；SSE 连接不能代表本地会话存续；JS UTF-16 与持久化次序不同 |
| 主请求与补充投影各读自己的 SDK 结果 | S2、I2、I5 | E51 | 原有主请求要保留 HTTP 状态，选配数据不应改变其成败 |
## 15. File-Level Change Plan
| 文件 | 操作 | 职责 | 相对固定基线预计增删 |
| --- | --- | --- | --- |
| D/events.ts | 修改 | 现场流、快照、压缩、子关系及标题 | 约 768 |
| D/pending.ts | 修改 | 仅活跃项 | 约 89 |
| D/server.ts | 修改 | 提交、选择、窗口和读请求 | 约 83 |
| D/view.ts | 修改 | 映射 | 约 57 |
| S/effect/runner.ts、S/session/run-state.ts、S/session/processor.ts | 修改 | 区分真实取消、仅在会话边界通知一次、保留现场记录 | 预计 24＋10＋14，daemon 单独 ≤48 |
| T | 修改 | 原 SDK/handler 边界 | 659 |
## 16. TDD Behavior Slices
| 顺序 | 红信号 | 固定基线起因 | 最小绿行为 | 保护 |
| --- | --- | --- | --- | --- |
| B1 | 挂接重开旧摘要、断流漏已开摘要 | 固定取最后一张 | 回源已开卡、运行中快照和附录 | 原有双流、窗口外、手动取消、历史 |
| B2 | busy 前丢文本，失败变成功 | 临时 Turn | 有序保留到真实收尾；心跳只透传 | 早错、真实中断、SDK 失败、标题 |
| B3 | 重复撤建与重发已结 ID | 关闭日志和重复 show | 同次挂接只建一次；回复后换流不再重播 | 保留活跃消失关闭和真实答复 |
| B4 | 不同助手编号累加 | 忽略消息 ID | 分别为 0，移除后新序正确 | 文本和推理 |
| B5 | 方向游标 400，普通窗口错误 | 只接受时间格式 | 两格式排他，原窗口值 | revert、无消息、非法参数与 Fork |
| B6 | 多次并发 active 和列表请求 | 逐目录/入口重复查询 | 并发共享，旧响应不重启 | 不依赖时钟的屏障 |
| B7 | A 晚返回消费 B | 旧选择整体清空 | 后一请求用 B | 变体、agent、失败 |
| B8 | 空 user、漏子关系 | 跳过合批 synthetic 和活跃后代 | 当前子注册、现场 inbox、历史 synthetic | 真实子任务、取消和标题 |
原有“已答复后丢失撤回再重发”与当前用户明确删除关闭日志直接冲突。把这两个用例改验现场撤回一次、下一流不重播，同样验证无代答和真实挂接。删去中间设计的 600 关闭额断言和四种 heartbeat 账本测试；保留最新页已知失败与中断的行为断言。其他旧用例只依据当前真实顺序设置读取屏障；不得去掉真实审批、中断、未结卡消失和跨流当前状态断言。只把固定基线能检出的问题纳入永久新增断言。
## 17. Comments
必要时仅中文说明附录提交时机、窗口语义、在线建卡归属。清掉过时注释，遵守仓库注释预算。
## 18. Verification
在 O 运行下方 JS 及同夹具变体（内存装载候选，无仓内生产写入）。固定 SHA 13 项红。旧实现对 I10 两项红：真实回答后下一流依旧收到两种撤回。先取 SDK 订阅、提交 U、发 busy/idle/heartbeat，再各发一项 asked/replied，断开后打开新流并发两列表 GET；统计请求路径，旧稿 1 次账本、两种过期撤回、两种待办各 2 读。内存简化原型：0 账本、0 过期撤回、消息与两类待办各 1 读，13 项有对照的信号全部通过，双流开卡均得到完整 ended。
独立交错用可控 SDK 异步响应验证：正在运行的外部请求恢复失败助手后 idle 得 failed；idle 先于恢复页时，原生 recent 首行为 failed 的 idle，没有 SSE 误成功；已结束后台报告只见历史 synthetic，真实结束之后无 inbox 唤醒；父关系读取中结束的子目标无 created，active 在途时挂接的新根收到 started。该实验只证明协议出口。原型未通过完整 Guard，实际实现须精简重复判断和集中读取，按下表实跑。未运行实机和部署。
额外验证（同一 O 内存入口）：直接子会话发 user、busy、idle，真实 user ID 账本为 error；断流后生成有正文、附录的摘要，后接 160 行，重连；两次 POST prompt 都在返回前连发两次早错。原型改前依次为 succeeded、空、[failed,空]，按 §10 验证后为 failed、正文及附录、每次各一个 failed，心跳账本次数仍为 0。真实调用依据 S/tool/task.ts:331–344,375–406、session/prompt.ts:1184–1193,1917–1931、H/session.ts:493–519、T:463–477，C:1437–1443,2362–2398。点查只复用实际消息 ID，不读取用户数据库。B1、B2 行为切片涵盖上述三项；中间方案引入的断言不进 T。
实际取消顺序见 S/effect/runner.ts:187–200、session/prompt.ts:469–481,1917–1931、S/session/status.ts:32–45、H/session.ts:505–516。O 使用同一夹具发布同一 user/忙/闲，点查 running。两次读同样只有 user。下一步分别改为 aborted（没有 SSE）或发送 session.error。原工作树两次都早发 succeeded 且漏后错。采用 §10 单一规则：现场退出忙，后错发 failed；无 SSE 的外部取消只能在请求确实更新之后从最新页恢复 interrupted。没有合法的请求身份或新事件能在两条轨迹分叉前区别它们；见 §20。
B2 补充：内存 SDK 发布正常助手 completed → interrupt HTTP 回 true → idle；未改基线和当前工作树均误报 interrupted。移除预设标记后该例 succeeded，零助手收到真实 AbortedError 得 interrupted，延迟错误得 failed，三者各一次。O 内存装载真实 Runner，Effect.scoped 内用 Deferred 阻塞运行。在无助手、独占 Shell 和 ShellThenRun 下取消，原先只有 idle；候选三者均是 MessageAbortedError 后 idle。正常执行后 abort 仅 idle，空闲取消无事件。无真实 EXE 进程可据此归因用户那一轮；只复现代码可达路径。实施时重跑相同探针、T 的原生取消和 test/effect/runner.test.ts 和 test/server/session-actions.test.ts 的 abort route，新增正常完成交错的基线红断言，验证 daemon 与适配器总增删分别计量。
B-07 验证：在 O 内存装载 Runner 的候选实际代码，用真实 Effect scoped、Deferred、Fiber 与子 work 的中断 Cause 检查。未通知的独立中断和已通知的取消分别读到 false、true；Running、Shell 和 ShellThenRun 各一次 MessageAbortedError 后 idle，正常结束仅 idle、空闲取消无事件。执行阶段须跑真实流/重试直接中断和 Kettu 取消；另以临时 EventV2 观察核查同一主会话的错误数量、完成状态；不向 T 增加只针对中间实现的重复测试。探针内嵌 E7 实际输出的 Part，避免依赖其他任务中的临时生产者。

E50 实测：在 O/test 用 bun test --preload <临时内存探针> --preload "@opentui/solid/preload" --preload "./preload.ts" ./session/prompt.test.ts -t "kettu source control"。Bun.plugin 复用真实 backgroundTurn 和 EventV2Bridge，保持摘要生成，分别放行主回答和执行真实 prompt.cancel。原业务代码正常收尾出现 1 个 MessageAbortedError，取消出现 2 个；三个候选文件内存替换后分别为 0、1，idle 均为 1（2/2 通过）。原始对照含并行后台生产者，不提交该生产者。实施后仍从同一入口测实际文件；另在 O 执行 bun test test/session/processor-effect.test.ts -t "records aborted errors during" 和 bun test test/session/prompt.test.ts -t "background compaction failure leaves"。

同夹具补一轮历史并设 tail_turns:1，后台首个摘要返回 HTTP 413，下一次为正常摘要，实测摘要请求 2 次且出现已提交压缩记录。与 E50 两项合跑 3/3、12 断言。第一次未设置有效尾部不能触发重试；修正夹具数据和 hits 读取后通过。生产者依据 S/session/compaction.ts:521–563、processor.ts:1130–1163,1353–1355；B1 保护原有完整历史到缩短历史分支，不更改模型行为。

直接复验（O，下面同一 setup、Bun.plugin 内存替换与 Promise 屏障，bun -）。E51 以 msg-prior.1、time=1000 的合法时间游标与同 ID 的方向游标取页；最新 user 补查 request_usage 和另一个活跃会话 GET 分别返回 503；第一帧已知助手的补查 503；直接请求 /question 回 503。固定基线旧游标/历史/审批均 200，直接请求 503。实施树 ee58777ecf 依次变成 400/500/500，流中断；内存精简版两种游标均 200，保留真实 user、无假 idle，permission.asked、text.ended 与正常完成仍送达，直接请求 503。没有新增权限、访问限制、持久字段或失败出口。当前并行背景实现 E7 为 Effect 返回 Part 数组，实跑取 [0] 与下方固定输入一致；已移除只有旧并行实现生产的 backgroundReceipt 判断，不提交其他任务代码。
重用同一 SDK 入口按 §24 第七、八轮反例做隔离对照。B-25 取消→晚到助手→新成功从连续两次 interrupted 变为 interrupted/succeeded；手动标记到达、有无摘要时均不继承上一错误。B-26/34 并行 A 历史或现场结束，均保留 B 审批。B-27/33 延迟恢复响应，已结束卡不重开，先到 idle 仍补已提交卡。B-28 在确认子状态前发 idle 或只给历史 running 工具，均无假 created。B-29 恢复中 busy、零助手、idle 后真实错误，页先后两种均仅 failed；无结论不等心跳。B-30 首条 delta、首次挂接、早于元数据的步骤均可见 started。B-32 现场完成先到、旧未完成助手晚到，仍正常结束。以上旧树均有对应红信号，精简原型复验通过，只用于核对实施返工，不把中间问题加入 T。固定 13 红信号与实际后台生产者各重跑转绿；其余见下。
E52：O 中用如下 SDK setup 和 bun - 验证。收到手动摘要 body 与 proof 后令该 ID 点查 503，再发 Compacted、idle，原候选只有 started；复用流内 Part 后正文和附录完整、一次 ended/succeeded，无完成后点读。原连接发未决审批、GET 同会话重新挂接再连读两次，原候选漏卡，修正后仅一次 asked。12 毫秒时同组 msg_Ａ 作为 cursor、msg_😀 作 revert，fixture 对 URL path 正确解码后原候选重复选择后者，改用 Buffer.compare 后传前者，与 MessageV2 和原时间游标一致。当前预算约 768+89+83+57=997，T 659，daemon 48。
E53：O 同一 SDK 实跑，GET session 的响应生成后、消费前依次独立注入 permission 或 question，先消费不到该帧，再发首次及重复 waiting。交接前两者都漏，按首次读交接后首次各一张、重复零张。断线前已开摘要，正文存在于延迟恢复页，连接先收到附录、Compacted、idle；释放页前心跳可读，原型由仅 proof 变为 answer 加 proof 且只收卡一次。原 E52 三项和 §18 其余输入同时通过。
### 可重复的原始信号
下段为独立诊断输入，不是拟加入 T 的测试文件。在 O 将代码块作为单个参数交给 `bun -e`（PowerShell 用单引号 here-string）；原命令返回 1 并输出 `RED` 列表；实施后仅移除 `Bun.plugin` 和 `loaded.size` 的 Git 覆盖，原样跑同一输入应为 0。探针只用 SDK 边界诊断请求量和游标被真实 decoder 接受，排序与可见性另由 B5 和实际分页套件验证。

```js
const path=require("node:path")
const ref="15431bf1ddb51a8ff80f55f659bd19e3fd88787b"
const loaded=new Set()
Bun.plugin({name:"read-git-base",setup(b){b.onLoad({filter:/[\\/]cli[\\/]kettu[\\/](events|pending|server|view)\.ts$/},({path:p})=>{const f=path.basename(p);loaded.add(f);const g=Bun.spawnSync(["git","show",ref+":packages/opencode/src/cli/kettu/"+f]); if(g.exitCode!==0)throw Error("git read failed");return {loader:"ts",contents:g.stdout.toString()}})}})
const {handler,errorResponse}=await import("./src/cli/kettu/server")
const {createOpencodeClient}=await import("@opencode-ai/sdk/v2")
const {MessageV2}=await import("./src/session/message-v2")
if(loaded.size!==4)throw Error("not the target")
const sid="ses_demo",url="session/"+sid,basePath="/session/"+sid
const failures=[]
function check(k,pass,actual){console.log(k,JSON.stringify(actual));if(!pass)failures.push(k)}
async function setup(){
 const stored=new Map(),data=[],forms=[],perms=[],routes=new Map(),bodies=[],calls=[],wire=new Set()
 const enc=(type,properties)=>new TextEncoder().encode("data: "+JSON.stringify({directory:"/a",payload:{type,properties}})+"\n\n")
 const env={active:true,model:"A"}
 const sdk=createOpencodeClient({baseUrl:"http://fixture",fetch:async req=>{
   const u=new URL(req.url),p=u.pathname
   calls.push(p)
   if(routes.has(p))return routes.get(p)(req)
   if(p==="/global/event")return new Response(new ReadableStream({start(c){
      wire.add(c);c.enqueue(enc("server.connected",{}))
      req.signal.addEventListener("abort",()=>{wire.delete(c);c.close()},{once:true})
   }}))
   if(p==="/question")return Response.json(forms)
   if(p==="/permission")return Response.json(perms)
   if(p==="/session/status")return Response.json(env.active?{[sid]:{type:"busy"}}:{})
   if(p===basePath+"/message"){
     const before=u.searchParams.get("before")
     try {if(before)MessageV2.cursor.decode(before)} catch{return Response.json({name:"BadRequest"},{status:400})}
     return Response.json(data.slice(-Number(u.searchParams.get("limit"))))
   }
   if(p.startsWith(basePath+"/message/")){const row=stored.get(p.split("/").at(-1))??data.find(m=>p.endsWith("/"+m.info.id));return row?Response.json(row):Response.json({name:"NotFoundError"},{status:404})}
   if(p===basePath+"/prompt_async"){bodies.push(await req.json());return new Response(null,{status:204})}
   const id=p.split("/").at(-1)
   return Response.json({id,directory:id===sid?"/a":"/"+id,model:{providerID:"test",id:env.model},time:{created:1,updated:2}})
 }})
 const h=handler(sdk,"Basic test")
 const req=(path,body)=>h(new Request("http://local/api/"+path,{method:body?"POST":"GET",headers:{authorization:"Basic test"},body:body?JSON.stringify(body):undefined})).catch(errorResponse)
 const read=async(path,body)=>(await req(path,body)).json()
 const push=(type,v={})=>{for(const c of wire)c.enqueue(enc(type,{sessionID:sid,...v}))}
 async function open(){
   const r=(await req("event")).body.pipeThrough(new TextDecoderStream()).getReader()
   const take=async stop=>{const events=[];for(;;){
    const {value,done}=await r.read()
    if(done)throw Error("EOF")
    for(const s of value.trim().split("\n\n")){
      if(!s.startsWith("data: "))continue
      const e=JSON.parse(s.slice(6))
      if(e.type===stop)return events
      events.push(e)
    }
   }}
   return {initial:await take("server.connected"),flush:()=>{push("server.heartbeat");return take("server.heartbeat")},close:()=>r.cancel()}
 }
 const c=await open()
 await read(url)
 const wait=()=>Promise.all([read(url+"/form"),read(url+"/permission")])
 return {stored,c,open,env,calls,push,read,req,data,forms,perms,routes,bodies,wait}
}
const asst=id=>({id,sessionID:sid,role:"assistant",modelID:"A",providerID:"test",time:{created:1000}})
const text=(id,mid,type="text",s="answer")=>({id,sessionID:sid,messageID:mid,type,text:s,time:{start:1100,end:1200}})
const events=x=>x.map(a=>a.type.replace(/^session\./,""))
const busy=x=>x.push("session.status",{status:{type:"busy"}})
const send=(x,info,parts)=>{x.stored.set(info.id,{info,parts});x.push("message.updated",{info});for(const part of parts)x.push("message.part.updated",{part,time:1200})}
const onlyComp=x=>events(x).filter(t=>t.startsWith("compaction."))
{
 const x=await setup(),info={...asst("msg_1"),summary:true},p=text("prt_A",info.id)
 x.data.push({info:{...info,time:{created:1000,completed:2000}},parts:[p]})
 await x.wait()
 const initial=onlyComp(await x.c.flush())
 check("1-old",initial.length===0,initial)
 await x.c.close()
}
{
 const x=await setup(),info={...asst("msg_2"),summary:true},body=text("prt_A",info.id)
 busy(x);send(x,info,[body]);await x.c.flush();await x.c.close()
 info.time.completed=68000
 x.data.push({info,parts:[body,{...text("prt_B",info.id,"text","proof"),synthetic:true}]})
 x.env.active=false
 const y=await x.open()
 const [h,a]=await Promise.all([x.read(url+"/message?limit=100"),x.read("session/active"),x.read(url+"/inbox")])
 if(a.data[sid])await x.wait()
 const seen=y.initial.concat(await y.flush())
 check("1-idle",seen.some(z=>z.type==="session.compaction.ended"&&z.data.text==="answer\n\nproof"),[onlyComp(seen),h.data[0]?.time.created])
 await y.close()
}
{
 const x=await setup();busy(x);await x.c.flush();await x.c.close()
 const r=await x.open(),i=asst("msg_live")
 x.data.push({info:i,parts:[text("prt_t",i.id)]})
 send(x,i,[text("prt_t",i.id),{id:"prt_tool",messageID:i.id,sessionID:sid,type:"tool",tool:"read",callID:"call_1",state:{status:"running",input:{filePath:"test"},time:{start:2}}}])
 x.push("session.error",{error:{name:"UnknownError",data:{message:"error"}}})
 x.push("session.status",{status:{type:"idle"}})
 const a=events(await r.flush())
 check("2",a.includes("text.ended")&&a.includes("tool.called")&&a.at(-1)==="execution.failed",a)
 await r.close()
}
for(const kind of ["question","permission"]){
 const x=await setup(),isQ=kind==="question"
 const p={id:"req_1",sessionID:sid,...(isQ?{questions:[{question:"Q",header:"Q",options:[]}]}:{permission:"edit",patterns:["file"],always:[],metadata:{}})}
 const entered=Promise.withResolvers(),release=Promise.withResolvers()
 x.routes.set(basePath+"/message",async()=>{entered.resolve();await release.promise;return Response.json([])})
 const reading=x.wait();await entered.promise
 ;(isQ?x.forms:x.perms).push(p);x.push(kind+".asked",p)
 const a=await x.c.flush()
 release.resolve();await reading;await x.wait()
 const seq=events(a.concat(await x.c.flush())).filter(k=>k.startsWith(isQ?"form":"permission"))
 check("3-"+kind,seq.length===1,seq)
 x.push(kind+".replied",{requestID:p.id,reply:"once",answers:[]})
 ;(isQ?x.forms:x.perms).length=0
 await x.c.flush();await x.c.close()
 const r1=await x.open()
 await Promise.all([x.read(url+"/inbox"),x.read("session/active"),x.read(url+"/message?limit=100")]);await x.wait();r1.initial.push(...await r1.flush());await r1.close()
 const r2=await x.open()
 r2.initial.push(...await r2.flush());const m=[r1,r2].map(r=>events(r.initial).filter(t=>t===(isQ?"form.cancelled":"permission.replied")))
 check("10-"+kind,m[0].length===0&&m[1].length===0,m)
 await r2.close()
}
{
 const x=await setup();busy(x)
 for(const id of ["msg_A","msg_B"])send(x,asst(id),[text("p"+id,id,"reasoning"),text("t"+id,id)])
 const seq=(await x.c.flush()).filter(f=>f.type.endsWith(".ended")).map(f=>f.data.ordinal)
 check("4",seq.join()==="0,0,0,0",seq);await x.c.close()
}
{
 const x=await setup()
 for(let i=0;i<1201;i++)x.data.push({info:{id:"msg_"+i,role:"user",time:{created:i}},parts:[]})
 const anchor=x.data[100].info
 const cursor=Buffer.from(JSON.stringify({id:anchor.id,order:"desc",direction:"next"})).toString("base64url")
 const status=(await x.req(url+"/message?cursor="+cursor)).status
 check("5",status===200,status)
 const widths=[]
 for(const q of ["?order=asc&limit=100","","?limit=100","?limit=1200"])widths.push((await x.read(url+"/message"+q)).data?.length)
 check("W",widths.join()==="1200,120,160,1200",widths)
 await x.c.close()
}
{
 const x=await setup();await x.wait()
 const count=p=>x.calls.filter(c=>c===p).length
 const hist=count(basePath+"/message"),status=count("/session/status")
 for(let i=0;i<8;i++)await x.read("session/ses_"+i)
 x.calls.length=0
 await Promise.all(Array.from({length:9},()=>x.read("session/active")))
 const n=count("/session/status")
 check("6",hist===1&&n===1,{hist,status,n});await x.c.close()
}
{
 const x=await setup(),entered=Promise.withResolvers(),release=Promise.withResolvers()
 x.routes.set(basePath+"/prompt_async",async req=>{x.bodies.push(await req.json());entered.resolve();await release.promise;return new Response(null,{status:204})})
 await x.read(url+"/model",{model:{id:"A",providerID:"test"}})
 const pending=x.req(url+"/prompt",{text:"one"});await entered.promise
 await x.read(url+"/model",{model:{id:"B",providerID:"test"}})
 release.resolve();await pending;await x.req(url+"/prompt",{text:"two"})
 const picks=x.bodies.map(b=>b.model.modelID);check("7",picks.join()==="A,B",picks)
 await x.c.close()
}
{
 const x=await setup(),u={id:"msg_bg",sessionID:sid,role:"user",time:{created:1}}
 const bg={id:"prt_bg",sessionID:sid,messageID:u.id,...{"type":"text","synthetic":true,"text":"<background-result kind=\"subagent\" sessionID=\"ses_child\" state=\"completed\" description=\"task\">\nBackground task completed: task\nresult\n</background-result>","metadata":{"source":"subagent","childID":"ses_child","state":"completed"}}}
 x.data.push({info:u,parts:[bg]});busy(x);send(x,u,[bg])
 const live=events(await x.c.flush()),page=(await x.read(url+"/message")).data
 check("8",page[0].type==="synthetic"&&live.includes("inbox.delivered"),[page[0].type,live])
 await x.c.close()
}
console.log("RED",failures.join(","));if(failures.length)process.exitCode=1
```

### 实施阶段检查
对照 §1 最后一次指令，直接验证九项变化并执行仓库门禁。真实分页联合检查覆盖同毫秒、隐藏和排他边界。保留已有独立验证结果与入口，不重复扩大测试集。

仅在测试进程清空 `OPENCODE_DISABLE_PROJECT_CONFIG` 与 `OPENCODE_CONFIG_CONTENT`，让真实 fixture 读取项目模型配置。
| 命令 | 工作目录 | 判定 |
| --- | --- | --- |
| `bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts test/session/messages-pagination.test.ts` | `packages/opencode` | 历史排序、边界与适配器无回退 |
| `bun typecheck` | `packages/opencode` | 消息联合、SDK 类型、Effect、测试均通过 |
| `bun x --no-install prettier --check packages/opencode/src/cli/kettu/events.ts packages/opencode/src/cli/kettu/pending.ts packages/opencode/src/cli/kettu/server.ts packages/opencode/src/cli/kettu/view.ts packages/opencode/test/cli/kettu.test.ts packages/opencode/src/effect/runner.ts packages/opencode/src/session/run-state.ts packages/opencode/src/session/processor.ts` | 仓库根 | 格式 |
| `bun script/guard/gate.ts stop --files packages/opencode/src/cli/kettu/events.ts,packages/opencode/src/cli/kettu/pending.ts,packages/opencode/src/cli/kettu/server.ts,packages/opencode/src/cli/kettu/view.ts,packages/opencode/test/cli/kettu.test.ts,packages/opencode/src/effect/runner.ts,packages/opencode/src/session/run-state.ts,packages/opencode/src/session/processor.ts` | 仓库根 | 原规则及静态依赖测试通过；不改 guard |
| `git diff --numstat 15431bf1ddb51a8ff80f55f659bd19e3fd88787b -- packages/opencode/src/cli/kettu packages/opencode/test/cli/kettu.test.ts` | 仓库根 | 逐文件累计增加和删除，包含已暂存和未暂存 |
| `git diff --check 15431bf1ddb51a8ff80f55f659bd19e3fd88787b -- packages/opencode/src/cli/kettu packages/opencode/test/cli/kettu.test.ts`、`git status --short` | 仓库根 | 无格式错误、额外仅 runner.ts、run-state.ts、processor.ts，单独执行相同 diff 检查；区分无关并发改动 |

## 19. Diff Budget
固定 SHA 适配器总增删生产 ≤1000、测试 ≤800，适配器生产 4 路径、测试 1；用户另授权 daemon 生产合计 ≤48 行，限 S/effect/runner.ts、S/session/run-state.ts 和 S/session/processor.ts，以本次授权前 HEAD 9085fe1aff 与独立暂存差异的完整增删为准，排除已提交或并行的别项改动；九项仍按原 R1 固定基线检查，另列 daemon 文件相对 R1 的全差异并说明归属，文档另计。预期 events 约 620 行、约 190 分支为精简目标，不作为新机械阈值。基于原型的早期估计约 650 行，继续按职责删除。不得挪逻辑、弱断言、改格式或 Guard 腾额度。
## 20. Real Risks and Open Decisions
主动删除已结 ID 补偿后，若关闭帧在传输中丢失，旧句柄只能由客户端正常结束或刷新释放。当前快照不能恢复所有离线瞬时通知或隐藏收集器的逐字历史；历史已结报告不再触发 roundResumed。接受第 1 节原话中的竞态限制。恢复只按现有权限和身份读取，不保留已结记录。
### Open Decisions Requiring the User
B-08 经真实 413 重试验证。用户授权同范围必要复审至放行，当前无待用户决策项。
### Follow-up
| 范围外问题 | 证据 | 基线行为 | 提出轮次 |
| --- | --- | --- | --- |
| 上游 B-01：跨连接误判，未解决 | E34,36，§18，C:2362–2417 | 基线及新版消费端都可能把未结旧页和空 active 合为成功。接收方须按本轮明确终态结算；适配器仍须先交付真实结局 | 新 R1，R5 授权 |
| 上游 B-03：跨流漏收与重弹冲突，未解决 | E34–35，C:2433–2447,2914–2917 | 基线每次读都撤建。保留真实换流时一次接手以补漏，已收者仍可能重弹；只有客户端知道原句柄是否还在及列表等待时哪个 ID 已关 | 新 R1，R5 授权 |
| 上游 B-08：嵌套等待归属，未解决 | E37，C:2670–2691,2793–2813 | 基线无报告帧。嵌套时 K 在根 P 等 B，收到 A 接纳的 B 报告却跳过。上游需按同一归属清 B，适配器按原会话交付，不伪造根轮次 | 新 R3，R5 授权 |
| 客户端跨轮重复卡，按用户裁决保留 | E19，R9 B-18 的同次恢复反例及用户原话 | 同一真实 ID 经过 HTTP 和 SSE 后，Kettu 跨 scope 可能分配新的卡片键。适配器保留真实历史和补漏，不以删数据、改时间或追加确认协议解决 | R10 用户明确裁决 |
| 源端缺少终态信息，按协议能力保留 | E38、E40、E42，R9 B-13 及用户原话 | 状态可能先 idle，账本后来才有结果，或源端没有广播错误。实际取消由 runner 通知，其余确无结果时不合成失败、不持续轮询 | R10 验收边界 |
| 自动建议、标题辅助会话的无持久化旁路 | E1，C:1459–1484、删除路径 | 整会话 Fork `{}` 与普通操作的首个 HTTP 请求没有独立用途字段，DELETE 只解绑；不根据正文分类或删原会话 | R1 范围界定 |
| 超过 1200 条的 Fork 与重复文本 | E8 C:1490–1509 | 窗外 ID 无法由当前客户端直接发送，客户端会按文本出现序号回找 | R1 范围界定 |
| 第 9 项普通命令超时、第 11 项项目配置隔离、动态 MCP | E1 的既有 command/catalog，K `opencode/driver.ts:1–10` | 原命令请求生命周期、驱动配置作用域与工具发现照旧 | R1 范围界定 |
| 客户端撤销后无对应块的旧行清理 | E34、§18 `oldB@1` | 基线同样残留且新块还错排到 2；本次新块为 0，协议没有删除旧行的事件 | 新 R1 B-04 同轮复议 |
### Rejected Speculation
未发现必须新增 daemon 端点、持久全量索引、以供应商或正文特判、扩大 TUI 缓存、强制升级 SDK 才能解决本轮问题的契约。仅 `GET inbox` 并非确认信号（C:2034–2045、2733–2746），也不依赖固定重试间隔猜测客户端状态。
## 21. Audit Contract
按最新用户原文进行全范围新方案审查，历史轮次见 §22、§24。当前版本方案只在独立 No blocking findings 和 APPROVE 后批准。用户更新了源端实施范围，新建独立方案审查，前组 R16–19 共四轮保留，第八轮后用户授权同范围必要复审至放行，原轮次连续记录，审查固定 SHA 至实际工作树所有相关改动；仅验证通过和独立批准后限定提交。
## 22. Revision Delta and Plan Audit Record
### 按用户指令重写，2026-12-27
| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | §1–22 整体重写 | 原 B-01–17 统一投递、身份、父链、编号和结果；保留 SDK 反例 | 删除双读确认、补卡、篡改时间、握手及 Pending 对工具/压缩的管理，保留九项与 4+1 |
| R2 | §1,4,6–7,10–14,16,18,20,22 | B-01–05 复验真实执行、600 恢复、交接和统一报告 | 去读时退休与重复撤建；外部旧行进 §20 |
| R3 草稿 | §4,7,10–14,16,18,20,22 | B-01、03、06–08 核实客户端交错 | 取消普通页触发恢复和 HTTP 重发 |
| R4 草稿 | §4,10,14,16,18,20,22 | B-07 核对 12 个游标边界；B-08 实测嵌套两序；保留 B-01、03 | 保留真父链、原窗口和授权范围 |
| R5 | §1,6–16,18,20–22 | B-01、03、08 按授权划分适配与客户端；保留 B-07 | 恢复真实接手，三项客户端问题列 §20 |
| R6 | §1,4,6–8,10,12–14,16–18,20,22 | B-09–12 顺序恢复离线摘要及活跃后代 | 取消连接等待和模拟祖先结算 |
| R7 | §4,6–8,10,12–14,16,18,20,22 | B-10、13、14 实际请求 ID、完整历史、真父 ID | 去发送键裁剪和祖先替换 |
| R8 | §1,4,7,10–14,16,18,20–22 | B-15–17 共用结果、恢复单次 600 | 删除轮询、假忙、160/440 和跨读选路；本稿审查中断 |
| R9 | §1,10,16,18,20–22 | 按用户指令投影真实请求结果与忙闲 | 删除未知转失败、重试计数；窗口不变 |
| R10 | §1,10.2,10.6,16,18,20–22 | B-19、20 保留运行中摘要、按字段消费 | 去整对象判断；B-13、18 按用户裁决进 §20 |
| R11 | §10.1,22 | B-21 澄清 idle 结算，B-22 复议保留写序规则 | 第九轮全审批准，未加机制 |
| R12 | §1,4,10,13,15,18–24 | E43 记录生产者变化，按总增删计量 | 简化读、选择和父关系 |
| R13 | §1,4,10,13–15,18–24 | B-01–04 复用 E44 处理通知和交接；N-01–03 更正表格、预算和脚本 | 按用户要求撤自加回归门槛 |
| R14 | §10.4,15,18,19,22 | B-02 挂接已提交目标；B-04 保留分页联测 | 复用原绑定来源，不加待办跟踪 |
| R15 | §1,18,22 | B-04 补原始授权顺序 | 仅记录修正，全审批准 |
| R16 | §1、4–21、23 | 新需求替代旧设计。B-17 删除历史重启；B-20/22 按真实流与当前页收尾；B-23/24 按当前活动事实挂接 | 删跨请求与跨流补偿和专属断言，原 4+1 和总量不变 |
| R17 | §10、18、22 | B-01 实际零助手 idle 按 user 读一次；B-02 用断点选本次摘要；B-03 真实早错每轮一次；N-01 旧摘录标明缺口并引表 | 沿用原有快照、执行收尾和请求定位，单个断开时刻只筛选压缩。 |
| R18 | §10、18、22 | B-04 真实 idle 且无任何回答时释放现场交互；N-02 统一离线摘要范围 | 不新增状态或查询 |
| R19 | §1、10、18、20、22 | B-05 删除未知结果转取消；B-04 无新事件时客户端仍可能等待，列明协议边界 | 结果只用已知事实，不新增任何生产状态 |
| R20 | §1–5、9、10、13–20、22 | B-04 用户允许额外修改 daemon；正常结束误取消红信号 | 原 HTTP abort 在真实取消后通知；删除客户端的意图标记。 |
| R21 | §1–4、9–10、13–21 | B-04、B-06 删除路由推断，改由真实取消出口统一通知。N-01 增列门禁、N-02 延续轮次 | daemon 只动两个文件。run-state 同路径原有改动按用户授权用独立索引隔离；未授权其他路径。 |
| R22 | §1、4、9、10、13–15、18–22 | B-07 取消只由已取得来源的执行者发布；N-03 区分共享生产者与独立测试 | 用中断原因自身标识替代二次广播，daemon 三文件合计 ≤48 |
| R23 | §4、10、14–15、18、22 | B-07 真实后台摘要作用域实测；按已有 input.background 将后台错误局限于自身 | 没有新状态或文件。正常结束和一次实际取消分别发 0/1 个会话级错误 |
| R24 | §1、10、18、20–22 | B-08 仅限定后台错误通知，保留原溢出分类和裁剪，真实 413 后重试成功 | 无额外文件和状态 |
| R25 | §1–21、23–24 | 按用户末条撤回额外收紧；B-25/29/30/32 以实际执行为准，B-26/34 按工具身份，B-27/33 分开活动与内容，B-28 按真实父链与活动注册，B-31 有序原生流。N-03 保留旧格式记录 | 删除旧游标额外正则、补充查询抛错、未投产字段依赖。不新增生产文件、权限或存储 |
| R26 | §4、7、10、14–16、18–19、22 | B-09 用已收 Part 收卡，B-10 按挂接去重，B-11 对齐 UTF-8；N-01 重算 | 撤销完成后额外 HTTP，沿用基线的流内摘要和挂接入口，不增加接口、判断门槛或持久状态 |
| R27 | §7、10、15、18、22 | B-10 在首次 waiting 接手；B-12 复用本次在途读，按 ID 补齐打开摘要 | 无新调用、持久状态或额外执行等待 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02, B-03, B-04, B-05 | 规模为预算，实施时复核 | BLOCK | `ses_d4c82c523ffeju72Eue2NdNy0k / msg_2b3846a0e001BdAW7xni7x2Rhk` |
| 1 复议 | R1 | yes | B-01, B-02, B-03, B-05 | B-04 → Follow-up | BLOCK | `ses_d4c82c523ffeju72Eue2NdNy0k / msg_2b38d3d9b001kTysWKPuWVR4ms` |
| 2 | R2 | yes | B-01, B-03, B-06 | B-04 Follow-up | BLOCK | `ses_d4c82c523ffeju72Eue2NdNy0k / msg_2b3af0e91001LmkAqlU3m5YQEB` |
| 3 | R3 | yes | B-01, B-03, B-07, B-08 | B-06 已解除；B-04 Follow-up | BLOCK | `ses_d4c487c24ffeNJLl53ZfsgflF1 / msg_2b3be25da001RdhxyLcUXLK1On` |
| 4 | R5 | yes | B-09, B-10, B-11, B-12 | 预算待实施核算；补录原话 | BLOCK | `ses_d4c059329ffeTNmsH625nGEK8C / msg_2b4015a250016Pn36vrvExghqH` |
| 5 | R6 | yes | B-13, B-10, B-14 | B-09、B-11 已解除；预算待实施核算 | BLOCK | `ses_d4c059329ffeTNmsH625nGEK8C / msg_2b4142fbb001Gih90H3Ef4CxfY` |
| 6 | R7 | yes | B-15, B-16, B-17 | B-13、B-10、B-14 已修正；预算待实施核算 | BLOCK | `ses_d4c059329ffeTNmsH625nGEK8C / msg_2b41ef67f001iMWKx3O05jn8MM` |
| 7 执行中断 | R8 | 未取得最终裁决 | — | 隔离进程退出；不计为完成的全审 | INCOMPLETE | `ses_d4c059329ffeTNmsH625nGEK8C` |
| 7 完整审查 | R9 | yes | B-13, B-18, B-19, B-20 | 预算待实施核算；清理旧措辞 | BLOCK | `ses_d4bcf90d6fferxE2fF32SIAUN2 / msg_2b437f5830015QwJAEFHjc0WhC` |
| 8 | R10 | yes | B-21, B-22 | 预算待实施核算 | BLOCK | `ses_d4bc06b1dffeRLgfeJ1UNyC0Pf / msg_2b4461e58001FTAygBImV3Esfy` |
| 8 复议 | R10 | yes | B-21 | B-22 改为 Non-blocking | BLOCK | `ses_d4bc06b1dffeRLgfeJ1UNyC0Pf / msg_2b4483bfd001M4ym1bzppp64nM` |
| 放行检查 | R11 | no | 需额外全审授权 | B-21 技术修正已确认；B-22 非阻塞 | BLOCK | `ses_d4bc06b1dffeRLgfeJ1UNyC0Pf / msg_2b44b8e81001lukApH0DvzU37w` |
| 9 | R11 | yes | No blocking findings | B-21 已关闭；B-22 非阻塞 | APPROVE | `ses_d4bc06b1dffeRLgfeJ1UNyC0Pf / msg_2b45d0828001gAA69x79v6sT5x` |
| 新预算 1 | R12 | yes | B-01–04 | N-01–03 | BLOCK | `ses_d489f18e4ffe6QUyOYkr9TLKiF` |
| 新预算 2 | R13 | yes | B-02、04 | B-01、03 与 N-01–03 已关闭 | BLOCK | `ses_d489f18e4ffe6QUyOYkr9TLKiF` |
| 新预算 3 和复议 | R14 | yes | B-04 | B-01、02、03 已关闭；撤回生产者内部变化强制全量复跑依据 | BLOCK | `ses_d489f18e4ffe6QUyOYkr9TLKiF` |
| 新预算 4 和复议 | R15 | yes | No blocking findings | B-01–04 全部关闭 | APPROVE | `ses_d489f18e4ffe6QUyOYkr9TLKiF` |
| 精简 1 | R16 | yes | B-01–03 | N-01 | BLOCK | `ses_d476cec48ffeNaOSU72ww0fD13` |
| 精简 2 | R17 | yes | B-04 | N-02 | BLOCK | `ses_d476cec48ffeNaOSU72ww0fD13` |
| 精简 3 | R18 | yes | B-05 | B-04、N-02 关闭 | BLOCK | `ses_d476cec48ffeNaOSU72ww0fD13` |
| 精简 4 | R19 | yes | B-04 | B-05 关闭 | BLOCK | `ses_d476cec48ffeNaOSU72ww0fD13` |
| 精简 5 | R20 | yes | B-04、B-06 | N-01、N-02 | BLOCK | `ses_d4746824bffeYSELXMzOLrUgIT` |
| 精简 6 | R21 | yes | B-07 | N-03 | BLOCK | `ses_d4746824bffeYSELXMzOLrUgIT` |
| 精简 7 | R22 | yes | B-07 | N-03 关闭 | BLOCK | `ses_d4746824bffeYSELXMzOLrUgIT` |
| 精简 8 | R23 | yes | B-08 | B-07 关闭 | BLOCK | `ses_d4746824bffeYSELXMzOLrUgIT` |
| 精简 9 | R24 | yes | No blocking findings | B-08 关闭 | APPROVE | `ses_d4746824bffeYSELXMzOLrUgIT` |
| 精简 10 | R25 | yes | B-09、B-10、B-11 | N-01 | BLOCK | `ses_d46acf17bffePFWbPjnTiF0CgY` |
| 精简 11 | R26 | yes | B-10、B-12 | N-01 已关闭 | BLOCK | `ses_d46acf17bffePFWbPjnTiF0CgY` |
| 精简 12 | R27 | yes | No blocking findings | B-10、B-12 关闭 | APPROVE | `ses_d46acf17bffePFWbPjnTiF0CgY` |

#### 历轮放行裁决原文（按上表顺序，含复议）
**BLOCK — R1 全范围计划审计，方案 Git blob `2b1716b9a1a833474d3ec4f01ff47fb3b070a3a2`。**
**BLOCK — 同一 R1 的复议后结论。** 阻塞项为 [原摘录至此；完整编号见表中 R1 复议，B-01、02、03、05]。
**BLOCK — R2 全范围计划审计，Git blob `ce07abeedfacf609db6203c132b9eff599fceb4f`。**
**BLOCK — R3 全范围计划审计，Git blob `b8444a66390452131b5f31b3f85445e5cd9b51e8`。**
**BLOCK — `docs/plans/kettu-session-sync.md` R5 全范围计划审计，Git blob `a0b8722d2d2ff9ac059d1e90167909b996201cb9`。**
**BLOCK — `docs/plans/kettu-session-sync.md` R6 全范围计划审计，Git blob `3277657ffbe374dfb4a2f4739ece875e9b3f25a7`。**
**BLOCK — `docs/plans/kettu-session-sync.md` R7，全范围审计，Git blob `9c482de0788df067aa3082d8d8cd078f667b6e6a`。** 保持 `Approved revision: none`、`Implementation allowed: no`。
**BLOCK — `docs/plans/kettu-session-sync.md` R9，全范围计划审计。**
**BLOCK — `docs/plans/kettu-session-sync.md` R10，全范围计划审计。**
**BLOCK — `docs/plans/kettu-session-sync.md` R10，同轮全范围复议。** Git 确认当前稿 `f97314afa9af3ed93ef4603e5966f7b6d8212afd` 相对原审稿只追加了审计记录。现行设计仅剩 [原摘录至此；完整编号见表中 R10 复议，B-21]。
**BLOCK — `docs/plans/kettu-session-sync.md` R11，`b8b64b0e3aa8e2872f069e72fc8216d34c67895a`。** 当前缺的是授权范围内的独立全审，不是进一步的设计补丁。保持 `Approved revision: none`、`Implementation allowed: no`。
#### R11 最终全范围批准 · 7e0ce7650b65fba1368f3f3c00c4c24344f174d0

No blocking findings.

## Release verdict

**APPROVE — `docs/plans/kettu-session-sync.md` R11，第 9 轮独立全范围方案审计。** 批准仅适用于 Git blob `7e0ce7650b65fba1368f3f3c00c4c24344f174d0`。本次止于方案批准，实施须另行授权。

### 前一组方案历史（保留原裁决，不属于当前设计）
前组末次送审对象 `2a2eb2d17a4d4c53515384ac1dea0e9512538eec`。第六轮后追加授权原文：
> R6 已用完 6 轮审计。是否授权再修订方案并追加最多 2 轮全范围独立审计，解决“结束标记早于正文”和“已完成工具重复显示”？仍限 4 个生产文件、1 个测试文件，各类增删不超过 800 行，只审方案。
>
> 追加最多两轮 (Recommended)
| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1–5 | R1–5 | yes | 1: B-01–06；2: B-01、07、08；3–4: B-09；5: B-10 | Follow-up 见原文 | BLOCK | `ses_d4d92472fffeiunj1rBWYvTv4n` |
| 6 | R6 | yes | B-11, B-12 | — | BLOCK | `ses_d4d92472fffeiunj1rBWYvTv4n / msg_2b2be9c4b002NOz4lfBtKJPdY1` |
| 7–8 | R7–8 | yes | 7: B-11、13–15；8: B-11、16、17 | 7: N-01 | BLOCK | `ses_d4d92472fffeiunj1rBWYvTv4n` |
#### 前组放行裁决原文
**BLOCK — R1，计划审计第 1/6 轮，全范围。**
**BLOCK — R2，计划审计第 2/6 轮，全范围。**
**BLOCK — R3，计划审计第 3/6 轮，全范围。**
**BLOCK — R4，计划审计第 4/6 轮，全范围。**
**BLOCK — R5，计划审计第 5/6 轮，全范围。**
**BLOCK — R6，计划审计第 6/6 轮，全范围。**
**BLOCK — R7，全范围计划审计第 7/8 轮。**
**BLOCK — R8，全范围计划审计第 8/8 轮。**
**BLOCK — `docs/plans/kettu-session-sync.md` R12，全范围独立方案审计。**
**BLOCK — `docs/plans/kettu-session-sync.md` R13，全范围独立方案复审。**
**BLOCK — `docs/plans/kettu-session-sync.md` R14，全范围独立方案复审。**
**BLOCK — R14 同轮全范围复议，保留 B-04 的验收合同问题。**
**BLOCK — R15，暂保留 B-04 授权核验问题。**
No blocking findings.
B-04 同轮复议关闭。依据 §1 的 msg_2b76dba6c001x5ab7HGsDygveb，交付边界按 §20，实际增删按 §19。
## Release verdict

**APPROVE — `docs/plans/kettu-session-sync.md` R15，同轮复议后的最终独立全范围方案裁决。**

- 审计对象 Git blob：`4e3849e1b5fa16f27867b06ce476fcf6433a9656`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- B-01、B-02、B-03、B-04：全部关闭。
- 新增阻塞发现：无。

已确认当前稿相对首次送审 R15 仅追加审计记录，实质方案保持一致。可以按政策记录 R15 批准并进入实施阶段。

本次批准仅适用于 R15 **方案**。实际差异预算、最终质量检查及独立实现审计仍须在实施阶段通过后，方可标记 `verified` 并提交。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R16，独立全范围方案审计。**

- 审计对象 Git blob：`c21c2d637ca79f3efa4cc67c776315bb338d8ffd`
- 阻塞发现：B-01、B-02、B-03。
- 非阻塞记录：N-01。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为方案审计，未执行实现阶段测试或 Guard。修订后需再次进行全范围方案审计；用户授权的最后一次实现审查仍保留给批准后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R17，独立全范围方案复审。**

- 审计对象 Git blob：`91c2c200347d635a8acb408b801c63d2c35a995e`
- 已关闭：B-01、B-02、B-03、N-01。
- 新增阻塞：B-04。
- 非阻塞记录：N-02。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案复审，未执行实现阶段测试或 Guard。用户授权的最后一次实现审查仍保留给批准后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R18，独立全范围方案复审。**

- 审计对象 Git blob：`b2ced8785b180d996c1a078c46965612f7b0fa60`
- 已关闭：B-04、N-02。
- 新增阻塞：B-05。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未执行实现阶段测试或 Guard。用户授权的最后一次实现审查仍保留给批准后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R19，独立全范围方案复审。**

- 审计对象 Git blob：`f43938e8c057806c2bf5c806acddc69f2457ed8f`
- 已关闭：B-05。
- 重新打开：B-04。
- 新增其他阻塞：无。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

建议把 B-04 保留为阻塞性的 **Open decision**，明确现有协议与文件范围之间的取舍，避免继续在 R17 和 R18 两种行为之间往返。

本轮为只读方案审计，未执行实现阶段测试或 Guard。用户授权的最后一次实现审查仍保留给批准后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R20，独立全范围方案复审。**

- 审计对象 Git blob：`a5e3e09d7d794a6f27fc36dc150e2aa98d8149a6`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 保留阻塞：**B-04**
- 新增阻塞：**B-06**
- 非阻塞记录：N-01、N-02
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未运行实施阶段测试或 Guard。修订后须进行全范围复审，用户授权的最后一次实现审计仍保留给获批后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R21，独立全范围方案复审第 6/6 轮。**

- 审计对象 Git blob：`6332493fd2e89cc2999de6bd05951e07ebbe5fa6`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 已关闭：B-04、B-06、N-01、N-02。
- 新增阻塞：**B-07**。
- 非阻塞记录：N-03。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未执行实施阶段测试或 Guard。

**本组方案审计额度已用完。** 按 `.opencode/policy/first-principles-engineering.md:597–606`，B-07 保留为阻塞性的 **Open decision**。继续修订并复审须取得用户明确追加授权。原有最后一次实现审计额度仍保留。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R22，独立全范围方案复审第 7/8 轮。**

- 审计对象 Git blob：`9d5f5cecc9383d6d759240f77d23d0d0c0e3fe3b`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 保留阻塞：**B-07**
- 已关闭：N-03。
- 新增独立阻塞：无。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未执行实施阶段测试或 Guard。尚余 **1 轮方案复审**，已授权的最后一次实现审计仍保留给获批后的实际差异。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R23，独立全范围方案复审第 8/8 轮。**

- 审计对象 Git blob：`66d473e5d044fe5d818758f535e0911261f32174`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 已关闭：**B-07**。
- 新增阻塞：**B-08**。
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未执行实施阶段测试或 Guard。

**授权的方案复审轮次已用完。** 按 `.opencode/policy/first-principles-engineering.md:597–606`，B-08 保留为阻塞性的 **Open decision**。继续修订并复审须取得用户明确追加授权。最后一次实现审计额度仍保留。
## Blocking findings

No blocking findings.
## Release verdict

**APPROVE — `docs/plans/kettu-session-sync.md` R24，独立全范围方案复审。**

- 审计对象 Git blob：`9c7a191942fe7acf3761b29a8df50e8115c288da`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 已关闭：**B-08**。
- 剩余阻塞：无。

可以按工程策略记录以下审批状态：

```text
Status: approved
Revision: R24
Approved revision: R24
Implementation allowed: yes
```

本次批准仅适用于上述精确的 **R24 方案**。实施后的实际差异、行数预算、行为验证、类型检查、格式检查、Guard 和独立实现审计仍须通过，方可标记为 `verified` 并限定提交。
### B-09 手动压缩已经完成，正文补查失败仍可能卡住会话
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R25，独立全范围方案复审。**

- 审计对象 Git blob：`ef71a6262ace2a03c56c82246eff43ad5c467156`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 新增阻塞：**B-09、B-10、B-11**
- 非阻塞记录：N-01
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案审计，未运行实施阶段测试或 Guard。按用户已有授权，修订后可继续同范围独立复审。
## Release verdict

**BLOCK — `docs/plans/kettu-session-sync.md` R26，独立全范围方案复审。**

- 审计对象 Git blob：`de043462c8632cb3556e79a415c9b18ba9165cbd`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 已关闭：**B-09、B-11、N-01**
- 保留阻塞：**B-10**
- 新增阻塞：**B-12**
- 保持 `Approved revision: none`、`Implementation allowed: no`。

本轮为只读方案复审，未执行实施阶段测试或 Guard。
### 精简方案全审 R27 · ses_d46acf17bffePFWbPjnTiF0CgY
No blocking findings.
## Release verdict

**APPROVE — `docs/plans/kettu-session-sync.md` R27，独立全范围方案复审。**

- 审计对象 Git blob：`f78162ff67af2ff7be6db6b85f62094494148030`
- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 本轮关闭：**B-10、B-12**
- 剩余阻塞：无。

可以按工程策略记录以下审批状态：

```text
Status: approved
Revision: R27
Approved revision: R27
Implementation allowed: yes
```

本次批准仅适用于上述精确的 **R27 方案**。实际增删预算、行为验证、质量检查及独立实现审计通过后，方可标记为 `verified` 并限定提交。

## 23. Implementation Evidence
### Actual Files and Diff
R27，隔离索引代码树 3688aa1734aef78282c83039a7ff44a6990b5673（相对 bf2cd679d45c7cc050cf08942fb3ad119d3d23a9，测后仅补本文）。固定 R1：D/events +461/−324、pending +25/−56、server +40/−29、view +62/−3，合计 1000；T +477/−182，合计 659。相对 9085fe1aff：Runner +15/−9、run-state +9/−1、processor +10/−4，共 48。相对 R1 三者全差异 +26/−26、+10/−10、+15/−7，前置其他提交各 +11/−17、+2/−10、+5/−3，重叠按 Git 计。仅另含本计划。
### Red-Green Test Evidence
§16、§18 同一 SDK＋handler 在 O 用 bun - 控制响应顺序，固定基线 13 红，现 13 绿。第 1–8 轮见 E51–53、ee58777ecf 的 §23。以下为 §24 各树的失败与返工复验，未给中间方案加永久断言。
- 9–12：旧页不重开、idle 后真错误只报失败。答 A 保留 B，旧 asked 不挡新流；子页 404 时父审批仍为 200。换流和追加 B 恢复 A 步骤与工具、由 B 收尾；按原父 ID 注册。DELETE/重挂接后旧回调零帧。K v0.1.109 mapper:579–603,1003–1021、session-updates:621–644,777–802 内存回放分别完成两卡，正文和附录各一次。
- 13–15：断流发生在写端关闭、别的查询阻塞、connected 前或页中，曾丢首次断点。AbortSignal 释放 Turn，按会话交接断点与活动待办，有效快照才消费。后续 165 条前仍补一张 answer＋proof，再连零张。Map 定值类型修复 TS2339。
- 16–18：双流换页时旧页先回、后回或 503 曾多收或漏收 X。投递归原 Turn，重叠读取共享本次摘要收尾；单查 Part 交给打开卡，先到附录或元数据都只交一次完整 X，单查分别 1/0 次，后继 Y 独立。待办变化只归本次列表，消失项撤回一次。夹具先放公共响应再等两读，消除相互等待。
- 19–20：二次 status 先后失败曾丢正文。挂接确定接收者，页到即交摘要，状态只确认活动。四序一次 answer＋proof，原 form/permission 各 503。
- 21–22：旧摘要挡住零助手请求 U 导致误成功；只认普通执行又让手动压缩继承上轮取消。O 的同一 SDK 延迟二次状态，注入 busy、手动标记与成功摘要后 idle：原实现确认前后和只有标记时均误取消；只判断消息集合的原型在已恢复旧助手或只点查到父标记时也误取消。现按真实手动标记认定本轮，提交即停止等待、idle 释放身份，五序均成功且零账本查询；摘要后 U 失败两序各查一次真实 U，仅报 failed。
- 23：Runner.finishShell 直接移交排队 U，中间无 idle（S/effect/runner.ts:103–115，O/test/session/prompt.test.ts:5701–5778）。O 用 §18 SDK 发送手动标记、摘要、U、compacted、busy、idle、error；另以页恢复 U、完成后发 U、直接助手失败。原四序全误报成功，现以标记的真实时间和 ID 限定旧结果，四序仅报 failed，前三序各查一次 U、助手失败零查询。B-25 五序和页在途时正常压缩均成功。
- 24：O/test/session/prompt.test.ts:5783–5842 给出先写手动标记、再保存排队请求、最后创建摘要的顺序。O 的同一 SDK 复现漏查请求而误报成功；历史和现场共用 isExecution，标记截止旧结果，摘要独立显示。重连后只查排队请求一次并报 failed。只删助手特例会误查标记，故命中标记时普通请求为空；标记随摘要交付，状态确认前 idle 后收到取消也只报 interrupted。
### Verification Commands and Results
§18 命令、目录。隔离索引复用现有依赖，旧预载与 script/guard/testing/leak-preload.ts 相同。O 在 ec9d27b2 联测 129/129、523 断言（审批超时隔离 1/1；压缩 128/129 修正匹配后通过）。同预载在 16eed2a8 跑 bun test test/cli/kettu.test.ts 60/60、317 断言。f386ac58 跑收尾 5/5、12 断言。c760e466 定向 9/9、24 断言。265b18c8 收尾 6/6、14 断言及 B-32、35–38；B-41、43–49 沿用前轮。当前树 O 跑 bun test test/cli/kettu.test.ts -t "late manual compaction cancellation|merges live summary parts|idle compaction" 5/5、14 断言及 §18、B-25、29。
O 另跑 bun test test/effect/runner.test.ts test/server/session-actions.test.ts 30/30，含 processor-effect 的取消、重试和溢出 8/8，prompt 后台失败及零助手 2/2。E50 初测并发未达屏障，隔离 3/3、12 断言：正常/取消分别 0/1 次 Aborted，各一次 idle，413 后重试成功。
共享 O 增量 llm TS7022/2456，禁用增量仅并行 shell TS2345；隔离映射双 plugin TS2322。解除 Join 自引用后，O 的 bun typecheck --preserveSymlinks --incremental false 全包通过。Prettier 六文件通过，N-03：run-state.ts、processor.ts 既有整文件格式偏差。根目录 diff --check 通过。新 HEAD Guard 的复杂度、状态、行长、Promise 和返回类型已修正，§18 受信 stop 通过，全包转 preflight；按 §19 授权声明规模，暂存规模检查通过。
### Original Feedback-Loop Result
旧时间及方向游标 200，同毫秒 UTF-8 先取 msg_Ａ。补查 503 保留 user、真实审批、正文；直接 /question 仍 503。首次 waiting 各一张，重复零张，已结不跨流重放。手动完成后点读 0 次。
### Actual Secondary and Replacement Path Inventory
§11–12：原生 SSE 和快照共用 Turn；删除提交握手、心跳结算、关闭 ID 补偿、跨读执行副本。真实取消来自 Runner，后台保留错误分类和裁剪。审批、直接失败、保活透传，无替代成功路径。
### Remaining Unverified Items
未部署或复核历史实机轮次，未触发远端 preflight；§20 保留。N-04：新 BackgroundResult 只验消费，生产者在并行工作树。
## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R11 | yes | B-01–15 | N-01、N-02 | BLOCK | `ses_d4936d9b7ffevW52UWbcHlBZxk` |
| 2–4 | R15 | yes | 2: B-03、04、07、08、14、16–19；3: B-03、04、07、08、18、20、21；4: B-03、04、08、16、18、21 | 依次关闭 N-01、02；B-16、17、19；B-07、20 | BLOCK | `ses_d4936d9b7ffevW52UWbcHlBZxk` |
| 5–6 | R15 | yes | 5: B-04、16、18、22、23；6: B-17、20、22–24 | 依次关闭 B-03、08、21；B-04、16、18 | BLOCK | `ses_d4936d9b7ffevW52UWbcHlBZxk` |
| 7–8 | R24 | yes | 7: B-25–31；8: B-25、28–30、32–34 | N-03 | BLOCK | `ses_d46e4d168ffePj5BnZ4QCT84wD` |
| 9–12 | R27 | yes | 9: B-29、32、35–38；10: B-38–41；11: B-38、42、43；12: B-38、44 | N-03、N-04 | BLOCK | `ses_d466e1ee9ffeCFxN9qXQimwED7` |
| 13–16 | R27 | yes | 13–14: B-45；15: B-46；16: B-43 | N-03、N-04；13 候选 Guard 属并行工作；16 关闭 B-46 | BLOCK | `ses_d466e1ee9ffeCFxN9qXQimwED7` |
| 17–20 | R27 | yes | 17: B-47；18: B-48；19–20: B-49 | N-03、N-04；依次关闭 B-43、46；47；48；20 保持关闭 | BLOCK | `ses_d466e1ee9ffeCFxN9qXQimwED7` |
| 21–24 | R27 | yes | 21: B-29；22: B-25；23–24: B-29 | N-03、N-04；依次关闭 B-49；29；25；24 保持 B-25 关闭 | BLOCK | `ses_d466e1ee9ffeCFxN9qXQimwED7` |
| 25 | R27 | yes | No blocking findings | B-29 关闭；N-03 保留、N-04 已补齐 | APPROVE | `ses_d466e1ee9ffeCFxN9qXQimwED7` |
历轮裁决原文按表中顺序排列，第二轮含同轮复议；行号及授权余量对应当时的送审稿。
## Release verdict

**BLOCK — R11，独立全范围实现审计第 1/3 轮。**

审计范围为固定基线 `15431bf1ddb51a8ff80f55f659bd19e3fd88787b` 至当前工作树的指定差异，当前 HEAD 为 `bb65d95ce9e909d541adfde834260867a1392517`。

阻塞发现：**B-01 至 B-15**。非阻塞记录：N-01、N-02。

当前实现不得标记为 `verified`，不得提交。返工后须按原始九项、原有文件与行数约束重新进行完整实现审计。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 2/3 轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`56b17ec2645892225e3647aeb2274b7e53c4c87b`
- 保留阻塞：B-03、B-04、B-07、B-08、B-14。
- 新增阻塞：B-16、B-17、B-18、B-19。
- 非阻塞记录：N-01、N-02 已关闭。

当前差异不得标记为 `verified` 或提交。剩余一次常规实现全范围复审。

本会话 `ses_d58a058faffeB5iUBgNJXmR7ZA` 的两次 question 原始答复依次为 `msg_2b715e0c4001mrffnBa50ikMHb / prt_2b716364e001ZcPn6h3yGCYCK7` 和 `msg_2b745da650012PueUVVc9uo5tu / prt_2b74617b3001IGD6eevCY3lh4R`。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 2/3 轮，同轮复议最终裁决。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`56b17ec2645892225e3647aeb2274b7e53c4c87b`
- 本次复议关闭：**B-14**。
- 最终保留阻塞：**B-03、B-04、B-07、B-08、B-16、B-17、B-18、B-19**。
- 非阻塞记录：N-01、N-02 已关闭。
- 新增阻塞发现：无。

本次同轮复议不占用新的审计轮次。剩余一次常规实现全范围复审，当前实现仍不得标记为 `verified` 或提交。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 3/3 轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`56b17ec2645892225e3647aeb2274b7e53c4c87b`
- 保留阻塞：**B-03、B-04、B-07、B-08、B-18**。
- 新增阻塞：**B-20、B-21**。
- 本轮关闭：B-16、B-17、B-19。
- B-14、N-01、N-02 维持关闭。

**三轮常规实现审计额度已用完。** 根据 `.opencode/policy/first-principles-engineering.md:597–606`，上述七项保留为阻塞性的 **Open decisions**，由用户决定是否继续授权。当前不得标记为 `verified`、`complete` 或提交。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 4/5 轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`4db45bd14cc6261c8396a5b2b33d8d1a60e8b0ef`
- 保留阻塞：**B-03、B-04、B-08、B-18、B-21**。
- 因本轮修改重新打开：**B-16**。
- 本轮关闭：B-07、B-20。
- 全新编号的阻塞发现：无。

**剩余一次已授权的独立实现复审。** 当前实施差异不得标记为 `verified`、`complete` 或提交。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 5/5 轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`13df3939aa3604477703fa1c82bb5c3a62589d31`
- 保留阻塞：**B-04、B-16、B-18**。
- 新增阻塞：**B-22、B-23**。
- 本轮关闭：B-03、B-08、B-21。
- 文件与预算：通过。

**已授权的五轮实现审计全部用完。** 根据 `.opencode/policy/first-principles-engineering.md:597–606`，剩余五项保留为阻塞性的 **Open decisions**，由用户决定是否继续授权。当前实施差异不得标记为 `verified`、`complete` 或提交。
## Release verdict

**BLOCK — R15，独立全范围实现审计第 6/6 轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 当前 HEAD：`9085fe1aff962f11be26725135b94e3195747a74`
- 保留阻塞：**B-22、B-23**。
- 重新打开：**B-17、B-20**。
- 新增阻塞：**B-24**。
- 本轮关闭：B-04、B-16、B-18。
- 文件与预算：通过。

**六轮已授权的独立实现审计全部用完。** 根据 `.opencode/policy/first-principles-engineering.md:597–606`，剩余五项保留为阻塞性的 Open decisions，等待用户裁决。

当前实施差异不得标记为 `verified`、`complete` 或提交。
- **N-03：验证记录存在基线格式问题。** `P:1019–1021` 记录了旧增量缓存异常、替代的无缓存类型检查结果，以及 `run-state.ts`、`processor.ts` 两个文件的历史格式问题。不能据此要求顺手格式化整份 daemon 文件。此次明确阻断的机械错误已有独立 Guard 日志，见 B-31。
## Release verdict

**BLOCK — R24，独立全范围实现审计。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `f5fa57f1ed508d778321fea7ae1f8f08ff7c9c9e`
- 阻塞发现：**B-25、B-26、B-27、B-28、B-29、B-30、B-31**
- 非阻塞记录：N-03
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。修正后按已授权范围进行完整独立复审。

## Release verdict

**BLOCK — R24，独立全范围实现复审。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `ee58777ecf756811ffd91a5c1ce1abcb39eaac6e`
- 保留阻塞：**B-25、B-28、B-29、B-30**
- 新增阻塞：**B-32、B-33、B-34**
- 原路径关闭：B-26、B-27、B-31
- 非阻塞记录：N-03
- 文件与预算：通过

当前实施树不得标记为 `verified` 或提交。
- **N-04：后台回传的集成证据依赖并行工作树。** 送审树 `S/tool/task.ts:382–411` 仍生成不含新元数据的 synthetic Part，`S/background/result.ts` 尚未进入该 Git 树。工作树中的新生产者 `S/background/result.ts:15–31,68–80` 与 `T:554–592` 的输入匹配。按 §4 E7 的适配器验收范围，本轮确认新格式的消费能力，不能据此宣称隔离提交本身已接通新生产者。
## Release verdict

**BLOCK — R27，独立全范围实现审计第九轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `afa662c9f11b4073cbd220c4769dd937082dc6a3`
- 保留阻塞后果：**B-29、B-32**
- 新增阻塞：**B-35、B-36、B-37、B-38**
- 原路径关闭：B-25、B-28、B-30、B-33、B-34
- 非阻塞记录：N-03、N-04
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。按用户已有授权，在同一范围和预算内精简返工后进行完整独立复审。
- **N-04 记录已补齐。** `P:1008` 已明确新 BackgroundResult 生产者属于并行工作树，隔离提交只包含其适配能力。送审树 `S/tool/task.ts:382–411` 与该说明一致。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `9d43ec50920cab52bd10dda1449b35f30664e4b8`
- 原路径关闭：**B-29、B-32、B-35、B-36、B-37**
- 换流问题仍有阻塞后果：**B-38**
- 新增阻塞：**B-39、B-40、B-41**
- 非阻塞记录：N-03 保留，N-04 记录已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。按已有授权继续同范围精简返工及独立复审。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十一轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `7cae37ee274ef921e6fb1a3be3984c0fb25be0a6`
- 原路径关闭：**B-39、B-40、B-41**
- 保留阻塞：**B-38**
- 新增阻塞：**B-42、B-43**
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。按已有授权继续同范围精简返工及独立复审。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十二轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `36d822c06a3252270f0a7bf0d11939997647f622`
- 原路径关闭：**B-42、B-43**
- 保留阻塞：**B-38**
- 新增阻塞：**B-44**
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。按已有授权继续同范围精简返工及独立复审。
- `P:950` 记录的候选 Guard 报错不作为本次正式门禁失败：已直接核对 `script/guard/README.md:101–104` 和 `script/guard/gate.ts:80–104`，正式检查使用可信基线规则。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十三轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `1dec02996455485a9ff29dd4b269a93731e3e1ed`
- 本轮关闭：**B-38、B-44**
- 新增阻塞：**B-45**
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。按已有授权，在同一范围内修正这处共享状态归属后复审。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十四轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `99c6c0092e8a4a6bec456d4204a750dc253fe8ec`
- 保留阻塞：**B-45**
- 新增阻塞编号：无
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续只需针对现有连接失效边界返工，复用未变化范围的验证证据。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十五轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`7de71f06a2c1e11c07fb896f4941fa92528ce2fb` → `0a4963e16af25b499d80186d6fdd27d6b1644769`
- 本轮关闭：**B-45**
- 新增阻塞：**B-46**
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续返工应继续收敛现有恢复边界，复用其他未变化范围的验证证据。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十六轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `6d762c391422b46bd665ee284e6d8394a0d96466`
- 本轮关闭：**B-46**
- 重新打开：**B-43，双流恢复任务交接路径**
- 新增阻塞编号：无
- 非阻塞记录：N-03 保留，N-04 维持已补齐
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续应优先消除失效读取继续收卡的路径，复用其他已验证范围。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十七轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `17d3b89ca4c575faa11cc7517da7bf74462d55c9`
- 当前计划 blob：`4267a76ff45c4fd3bf72f3bfa16be3a7320e7fb5`
- 本轮关闭：**B-43**
- 保持关闭：**B-46**
- 新增阻塞：**B-47，共享读取替换导致现场完成事件丢失**
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。下一轮应优先精简摘要完成权与共享读取的耦合，复用其他未变化范围的验证结果。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十八轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `03aad66f905a63d3d5b776d29e8e2c79b03f8fdb`
- 当前计划 blob：`14d7426e97a2019b815150db37440455e230e57d`
- 本轮关闭：**B-47**
- 保持关闭：**B-43、B-46**
- 新增阻塞：**B-48，旧读取失败抢先提交残缺摘要**
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续应优先复用已经取得的摘要正文，避免继续增加跨查询协调状态。
## Release verdict

**BLOCK — R27，独立全范围实现审计第十九轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `fdc40f1ed2c08514ed6a642d721da664dae28c24`
- 当前计划 blob：`f3d23325428b1bc74ccee7a2c8aa693f7bb5a0e8`
- 本轮关闭：**B-48 原路径**
- 保持关闭：**B-43、B-46、B-47**
- 新增阻塞：**B-49，消息页成功结果仍依赖后续状态查询**
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续应优先解除消息内容与状态确认的生命周期耦合，保持现有查询数量和授权范围。
## Release verdict

**BLOCK — R27，独立全范围实现审计第二十轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `7d49f2ab6b28fddcbc957af58d497e5ca44b9fb2`
- 当前计划 blob：`7ac1654937066e740162d46e6450ebaa9f4daf10`
- 保留阻塞：**B-49，状态失败先完成清理时仍丢失已读取的正文**
- 保持关闭：**B-43、B-46、B-47、B-48**
- 新增阻塞编号：无
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。剩余修正应集中在现有打开卡片的内容归属，避免继续增加跨查询协调逻辑。
## Release verdict

**BLOCK — R27，独立全范围实现审计第二十一轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `9baa5d0562e2c43e0f6db9493ccb8ead571ca935`
- 当前计划 blob：`97fd21adc02b7ed71cdb3a4d721e338516e1e18f`
- 本轮关闭：**B-49**
- 重新打开：**B-29，摘要恢复使零助手请求失败误报成功**
- 保持关闭：**B-43、B-46、B-47、B-48**
- 新增阻塞编号：无
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。后续修正应集中于执行身份的统一判断，保持本轮已完成的摘要生命周期收敛。
## Release verdict

**BLOCK — R27，独立全范围实现审计第二十二轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `4c27e1c3ef7ab802674952c88d7b17385696672d`
- 当前计划 blob：`46ef47e4ac60de3b628b77b6de90cbf462de5b0c`
- 本轮关闭：**B-29**
- 重新打开：**B-25，手动压缩成功继承历史取消结果**
- 保持关闭：**B-43、B-46、B-47、B-48、B-49**
- 新增阻塞编号：无
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。剩余修正应集中于已有执行边界的统一使用，避免继续增加状态和判断分支。
## Release verdict

**BLOCK — R27，独立全范围实现审计第二十三轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `1b5fcb4e05fa16d9386ca664429d3a9ed3d5e48e`
- 当前计划 blob：`1755290875f8f6e621e6ea7a78502288df8d56bc`
- 本轮关闭：**B-25**
- 重新打开：**B-29，手动压缩无 idle 移交后，排队请求失败误报成功**
- 保持关闭：**B-43、B-46、B-47、B-48、B-49**
- 新增阻塞编号：无
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。剩余修正应统一手动压缩边界与后续真实请求的身份选择，避免继续增加独立状态。
## Release verdict

**BLOCK — R27，独立全范围实现审计第二十四轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `c6030f86800f5be6ceb4af2418c6dc7aac102a70`
- 当前计划 blob：`af08b8e7d7efe18fbc279a222cc6cff55a3c2c12`
- 保留阻塞：**B-29，历史恢复遗漏标记与摘要之间的排队请求**
- 保持关闭：**B-25、B-43、B-46、B-47、B-48、B-49**
- 新增阻塞编号：无
- 文件及增删预算：通过

当前实现不得标记为 `verified` 或提交。剩余修正集中在 `view.recovery` 的执行身份选择，无需增加新的状态或查询路径。

### 第 25 轮 R27 独立实现批准

No blocking findings.
## Release verdict

**APPROVE — R27，独立全范围实现审计第二十五轮。**

- 固定基线：`15431bf1ddb51a8ff80f55f659bd19e3fd88787b`
- 审计差异：`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` → `8a9e925f46746af9abef43d2ec1209ec6afe52fb`
- 当前计划 blob：`1fce3b489613c85a348cc4091276836e5b09da23`
- 本轮关闭：**B-29**
- 保持关闭：**B-25、B-43、B-46、B-47、B-48、B-49**
- 剩余阻塞：**无**
- 文件及增删预算：**通过**

本次批准仅适用于上述精确送审差异。主代理可按工程策略记录本轮独立批准结果、更新为 `verified`，并按照用户授权隔离提交本次差异，保留其他并行工作区及暂存内容，正常执行 hooks。
