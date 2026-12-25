# Canonical Implementation Plan: Kettu Transport Follow-up

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话后续用户原文，见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Baseline: `5e9dbf2b81c87d7399f32c863ca823b91a41c1ba`
>
> Target: verified-implementation-and-commit
>
> Last updated: 2026-12-25

本文是已交付接入之后新增需求的唯一 canonical。`docs/plans/kettu-server.md` 的 R6 和提交 5e9dbf2b81c 保留为已完成基线，不撤回、不重复实施。固定基线包含原 SDK 接入、共享 daemon、权限/问题、原生工具、子会话、Goal、有界历史及删除保护。本次完整增量包括送审前已经存在的四个工作区文件；并行的 f5d9ca1df80 和后台压缩任务不纳入本任务提交。

## 1. Verbatim Requirement

> 下面还有一个问题，我当前有的时候发现KETTU它有的时候在创建一个新会话之后， KETTU这边显示的是那个什么新会话， blah blah这个名字。但实际上Open Code那边已经进行了这个会话的RENAME， 但RENAME的东西没有被更新过来，导致这边还显示的是旧的内容。然后同时好像最近的一两个小时内，呃，这个KETTU发生了这个DAEMON的一个，我不知道重启还是说怎么样，还是断点还是怎么样，你都可以看一下当前我们部署的三个客户端的一些日志啊，等等一些，他发现我发现有的有有，有一些他出现了断链接或者啥的，反正就是它的任务进度一会显示有，一会显示没有，一会显示有，一会显示没有，就这种，我没有做任何的额外操作。

> 还有这种问题，你可以看到它给我显示说什么，上一轮这个压缩过程中，我手动压缩它一会给我显示一个超时或者什么错误，但其实我的DAEMON上面没有什么错误。

> 与此同时，我也这边也经常观察到它，一个会话一结束，它就给我显示上次意外退出。

Goal 报错的撤销要求：
> 这个没问题这个没问题这个没问题，这是本来就应该这样的，当我什么都没给你发。

> 然后同时可能还有一点小问题，就是说它直接给我显示什么插入的消息不能被撤回，请撤回当前这一轮的开头。但是其实按理来讲，我们的Open Code其实支持撤回任意一条消息的，所以我觉得这一块你看一下，可能也需要让其去优化以支持上。

> 我的倾向是，你可以看一下TUI和DAEMON的连接逻辑规则是大概多久。
> 因为TUI本身也会具有这个DAEMON的这个重启啊、保活啊等等机制。

> 同时检查一下，看一看Open Code和这个KETTU的交互逻辑。比如我KETTU在这个Open Code在运行过程中，我发一个steer的消息，那这个消息是会直接让DAEMON去interrupt，然后再去发一个新消息，还是说会进入队列？因为有的时候我发现它会被interrupt掉，有的时候会正常进入队列，我不知道这到底是怎么回事。

> 同时我也很好奇这个插入、立即发送、排队，到底是都是什么样的？因为觉得就很奇怪，像是排队，按照我的理解就是当前轮整个用户轮次、交互轮次结束之后，它才会发。但是你像插入和立即发送这一块，我就觉得会有一点奇怪。就比如说，如果我想更多的触发相应的插入，而不是这个interrupt掉去立即发送，你看一下，我是应该按快捷键的话是怎么按？ 然后同时，像是这个TUI这一块，你都自己都看到了，连续90秒没收到事件才重连。那所以我觉得我们也是连续90秒。那所以你看一下，按照我的理解，我们就是呃连续30秒钟补这个的时候，补发一次保活帧。然后就是一共最多补发两次。对，这样的话就相当于最多这个最多相当于是60嘛，60再加上40，也就是105秒，这样正好能跨过那个90秒消息。

> 然后与此同时，像是这个压缩消息那一块，我也发现有一点奇怪的。就是按照我的理解，我们当前Compaction的压缩，它其实会附加上最后的那个完整的一个压缩的一个结，就是完整的那个之前运行命令啊等这些东西去进行回放。但是我们现在这个KETTU上看到这个压缩，压出来的东西，它就没有包含那个自动自动化补全的那个表格等那些内容。

本轮检查与提交授权：
> 下面需求是这样的，将你之前的commit撤回回来，然后去进行相应的一个，或者说不撤回，你就把当前的内容去按照workflow的原则进行继续检查审查以及提交。

关于并行计划：
> 这块是这样的，我的另外一个Agent的修改，就是关于压缩的一个修改处理。你可以去观察它的那个修改的Plan的
>     Markdown文档，它里面列出了详细的计划内容，你可以去检查一下。如果，我的我的希望是说你可以去看一下。因为
>     那里面其实是反映了我们的一些这个  些这个修改的思想，就是异步Compaction的机制。

> 与此同时，我也已经将相应的内容同步给他了。那他可能也会考虑说是不是要去结合你的内容去做精准的一些简单的调整和修正。但是在此之前，但是你不应该寄希望于他给你相应的一些内容，或者说你去左右他的一些东西。

延续约束：Ponytail；不修改 Kettu；复用当前 SDK 和共享 daemon；固定程序名；不变更其他 Agent 的工作；本次只提交，禁止 push 和正式部署。

## 2. Explicit Non-Goals

不撤回 5e9dbf2b81c，不修改 Goal 限制、Kettu 设置、客户端、数据库 schema、后台压缩调度、水位、缓存身份、证据格式、生成模型、重试或 V2 runtime。不等待或要求另一 Agent 修改其 R9 方案。现有自动压缩、同步调用及取消/互斥继续使用同一压缩 owner；摘要成功终态对齐现有完整提交点。正式三端不重启、不替换。

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| 根、opencode、test 和 HttpApi 的 AGENTS.md | 包内测试/typecheck；HttpApi 正常 handler；错误显式传播；保护共享工作区 |
| CONTEXT.md、docs/adr/README.md | 当前 V1 路径；安全边界采样；SSE 无持久回放保证；无相关新 ADR |
| docs/guides/workflow.md、policy、canonical template | 新任务基线固定；先审后改；完整独立审计及限定提交 |
| docs/plans/background-compaction.md R9 §10.1-10.4 | ready 是生成完成，finish 仅 join；成功直接提交；手动 compact 保留独占；该任务不改变 HTTP API |
| script/guard/{rules,syntax,gate}.ts | 无裸定时器；Effect 生命周期；现有行数、类型和测试门禁不放宽 |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| script/kettu.ts、src/cli/kettu/{events,server,view,pending}.ts | SDK、认证、响应、投影、状态及退出链 | observed |
| src/session/{prompt,compaction,run-state,title,processor,revert}.ts、effect/runner.ts | 原生运行、独占、生成、提交、取消、错误和回退 | observed |
| src/server/routes/instance/httpapi/{handlers/session,groups/session}.ts | summarize 等待全程；prompt_async 已有 server-scope fork |
| SDK v2 sdk.gen.ts、error-interceptor、HttpApiEndpoint.Handler | SDK 支持 headers；错误含 status/body；handler 可返回自定义 HttpServerResponse，现有 success 仍 Boolean/200 | observed |
| packages/tui/src/context/{sdk,sync}.tsx、opencode CLI discover/worker | 10 秒心跳、90 秒无事件重连、1-30 秒退避、主动 daemon-stop 退出 | observed |
| test/cli/kettu.test.ts、test/session/file-evidence.test.ts、test/context/sdk-reconnect.test.tsx | 原始 HTTP/SSE、真实模型运输及表格脱敏 seam | observed |
| Kettu v0.1.105 opencode/{server,connection,mapper}.ts、sessions.ts、shared/rewind.ts、renderer composer/queue | 45 秒静默、60 秒 HTTP、标题保护、steer/sendNow 差异和插入消息编辑禁用 | observed |
| 三端日志、进程时间及只读 DB 对照 | Windows 占位名被本地化为 written；手动压缩 88.654 秒且成功；停机、静默及重连 | observed |
| D:/Temp/opencode/kettu-review-manual-busy.ts | 同一会话另一手动压缩的迟到 marker 可使真实 409 被变为 202，已执行 0 pass / 1 fail | observed |
| 现有 Runner.startShell 隔离执行 | work 内可发本次受理信号；生成未完成时竞争 work 保持拒绝，已执行 PASS | observed |
| D:/Temp/opencode/kettu-review-compaction-reconnect.ts | 模型完成后重连、追加证据、提交、idle，预期完整 ended，实得空数组；0 pass / 1 fail，2.86 秒 | observed |
| processor.ts:110–145,1113–1118、compaction.ts:450,569–686、core/session/request-usage.ts:253–365 | 模型收尾先 completed，证据随后才写；已有 ownAssistant 覆盖异常归属，publishAssistant 原子更新费用快照，可在原提交点复用 | observed |

## 5. Current Behavior

固定基线：Kettu 启动独立适配器，SDK 连接共享 daemon。metadata、消息和 global SSE 映射为客户端原生记录。普通 session.updated 每次都发送 renamed，包括占位名；标题可能被 Kettu 本地化锁定。压缩端点等待完整 summarize，超过 Kettu 的 60 秒限制。实时卡片在 assistant.time.completed 就结束，后到证据被漏掉。上游心跳只转发，没有独立限量保活。

送审现场的四文件候选保留了标题、限量保活及附录修复，但用同 Session 的手动 marker 推断当前请求已受理。该推断无法表达请求所有权，不能作为最终提交设计。已有 HTTP/SSE 绿色结果不覆盖被上述隔离实验检出的旧手动 marker。

## 6. Supported Input Domain and Reachability

| Input | Producer / guarantees | Path and owner | Class |
| --- | --- | --- | --- |
| 占位名、正式标题、迟到 GET、重开/换流 | Session.title；Kettu 单卡及 own title 规则 | view + Events | observed |
| 30/60 秒静默，真实数据恢复，断流/取消 | daemon/独立适配器/Kettu 45 秒 watchdog | SSE transport | contracted |
| 手动压缩、忙拒绝、错误、取消 | 原 HTTP summarize + Runner 独占 | HttpApi/SessionPrompt；适配器仅映射 | observed |
| 长手动压缩和同 Session 多发起者 | 同一 daemon 可由 TUI/多个适配器访问；marker 更新没有请求 token | 请求自己的受理信号 | observed |
| 模型正文后追加 synthetic 证据 | 同一 processCompaction 成功提交段 | session.compacted -> 完整卡片 | observed |
| 运行中 queue/steer/sendNow、插入消息回退 | Kettu 队列和当前 V1 Runner | 已有 SDK prompt/abort/revert | observed |

## 7. Required Invariants

| ID | Behavioral invariant |
| --- | --- |
| I1 | 默认占位名不抢占正式标题；同一客户端每次正式改名只呈现一次；恢复时补齐，迟到读取不覆盖实时值 |
| I2 | 每段连续静默只在 30、60 秒各补一条 SSE 注释；之后停止，真实业务帧重置；结束/取消释放 worker；不伪造 connected 或推进回放时标 |
| I3 | 手动压缩由 daemon 确认本次独占已取得后返回受理，早期真实错误保留原状态；别人的压缩事件不能让失败请求成功 |
| I4 | 后台和手动继续共用原生成/提交；ready/finish/close、busy、费用、取消和同步 summarize 语义保留；受理不等于成功 |
| I5 | 实时和历史摘要包含同一份完整正文与附录；仅 session.compacted 表示成功提交；错误不报告成功 |
| I6 | 原有工具、Goal、Question、权限、子会话、删除保护、有界历史及插入不中断保持；不修改 Kettu 强行解禁客户端撤回 |
| I7 | 本任务提交独立、hooks 正常；不混入或改变其他 Agent 的改动，不依赖其未完成工作才能交付 |
| I8 | 交付说明列出当前版本三种发送方式、实际键位及设置条件，解释何时 cancel；保留 Kettu 原有行为 |

## 8. First Divergence and Root Cause

| Invariant | Origin -> propagation -> manifestation | Owner and proof |
| --- | --- | --- |
| I1 | 通用更新输出占位 renamed -> Kettu 翻译并写 written -> 真实改名被保护逻辑拒绝 | sessionTitle/Events；真实 SDK 标题回归先红后绿 |
| I2 | 适配器只转发堵塞的 daemon 心跳 -> 45 秒没有字节 -> 重连/进度波动 | 独立 SSE 边界；模拟时钟和 105 秒真实 HTTP 已执行 |
| I3 | 同步 summarize 请求等待生成全程 -> 60 秒 client abort -> daemon 最终成功却显示失败 | HTTP 响应生命周期；88.654 秒持久摘要无 error，后接 timeout notice |
| I3 | 现场候选凭 Session marker 提前回执 -> 另一手动任务事件被当前请求认领 -> HTTP 409 变 202 | 受理必须由该调用自己的独占 work 发出；隔离 probe 已复现 |
| I5 | processor 提前持久化摘要 completed -> evidence 尚未写入而历史已报告完成 -> 断流恢复跳过摘要，随后提交无卡片可结束 | processor/compaction 原终态 owner；隔离重连 probe 已红，复用原 publishAssistant 闭合摘要及费用 |

日志检查结论保留：Windows 18:23:53 为明确 daemon-stop，18:25:15 Kettu 重新启动；SuperPod 两次静默约 55/57 秒且原 daemon PID 保留；Smartmore 为正常 idle stop。Kettu 意外退出通知由遗留运行标记产生，日志不能确定退出发起者。不得用自动重启覆盖主动停机。

## 9. Responsibility and Seam

| Concern | Owner / boundary |
| --- | --- |
| 占位和完整摘要 wire 投影 | 现有 view 与 Turn，不复制 core 的标题或证据算法 |
| 本连接限量保活 | Events.response 内的 Effect worker，绑定组合 AbortSignal |
| 本次压缩独占受理 | SessionPrompt.compact 的既有 exclusive work；复用 Deferred |
| 异步 HTTP 生命周期 | 既有 summarize handler；复用 layer 的 server scope、Fiber 和 SDK headers |
| 生成、提交、错误与取消 | 原 compaction/processor/runner；生成完成不冒充受理；不新建执行后端 |
| 摘要持久化完成与恢复 | processor 将成功摘要的终态交还 compaction 提交；Events 从原消息 API 有界恢复最新摘要，使用原 ID |

## 10. Single Approved Primary-Path Design

1. 保留候选 `sessionTitle`，复用 `isDefaultTitle`。Session 列表、创建、读取及 renamed 一致过滤占位名。Events 按 emit 保存已发送标题，实际 live 更新取代旧值，GET 恢复只补该次连接尚未收到的标题；attach 重置同步边界。
2. 保留候选标准 SSE 注释保活。每段静默 30 秒、60 秒各发一次；两次后用 Latch 挂起等待真实帧。真实输出重置截止时间和预算。Effect worker 绑定同一 AbortSignal，listen 完成或失败也取消 worker。禁止新建无限保活、合成 connected 或另加轮询。
3. 在既有 `SessionPrompt.compact` 内部参数增加可选 `accepted: Deferred<void>`。仅在 `state.startExclusive` 的 work 真正开始、busy 检查成功之后完成信号；该参数省略时完全保持当前同步调用。生成、清理、计量及后台 start/ready/finish/close 不变。
4. summarize 支持标准 `Prefer: respond-async`。默认调用继续等待完整结果；异步调用在已有 server scope 运行同一个 compact，通过本次 Deferred 或原 fiber 的早期失败竞争，只有真实受理才返回现有 Boolean/200 和 Preference-Applied。fiber 结束时用 Deferred.isDone 确认受理先后：受理前失败保留原 HTTP 错误，受理后快速失败仍由业务事件结束，避免响应调度顺序改变接纳事实。busy、404 等早期失败照常传递；HTTP schema/路径/SDK 参数不新增。异步 work 的非中断异常在独占 work 内、idle 之前通过既有 Session.Error 传递安全错误；不是新日志/重试体系。
5. 适配器仅使用 SDK 的 headers 请求该语义，await daemon 的直接响应后返回 202。移除 `Events.compacting`、Session marker 竞争及额外 busy 缓存。manualCompact 仅用于把可见压缩终态正确投影，不能裁决请求成功。
6. 摘要成功的持久完成态由原 compaction 提交点拥有。processor 的 cleanup 仍结算所有 token/cost 并发布快照，但成功 summary 不提前写 time.completed；普通助手、失败、中断和 overflow 的原完成行为保留。compaction 在正文、证据、marker/重放持久化完成后、发布 Compacted 前设置 time.completed，调用同一 publishAssistant，费用快照幂等覆盖、不再计费。已有 ownAssistant 在准备、追加证据或提交失败/取消时负责 error/aborted 终态；hideIncomplete 继续隐藏本次 scratch，对其自行补齐的未完成摘要使用同一 publishAssistant，避免账本停留 running。后台 ready/finish/close、生成顺序及提交位置保持。
7. 按 Part ID 聚合正文和 synthetic 证据，在线成功在 session.compacted 结束。恢复读取原 session.messages 最近 300 条，与既有普通恢复预算一致；恢复最新可见摘要及未完成普通助手，已提交摘要以原 ID 立即补 started/ended，进行中摘要继续累积并等 Compacted。idle 快照也可恢复最新已提交摘要，覆盖断流期间已完成及完成态与提交通知之间的小窗口；不把恢复历史当新执行。已有 epoch/stream 身份检查保留，恢复不创建第二份摘要、持久缓存或全量加载。历史继续用原 completed 字段，此时字段已代表完整持久摘要。
8. 队列、Steer、Send Now 及客户端禁用编辑保留原语义；交付必须包含第 10.1 节。真实 daemon 回归保留插入不终止工具、按插入 messageID 回退及 unrevert 恢复完整历史。

本路线不改变后台压缩 R9 的任何阈值、提交点、工作帧或 Provider lane，也不把其 ready 当作 HTTP 接纳。原生异步受理只改变调用方等待时长，同一生成算法继续执行。

### 10.1 发送方式与操作验收

已只读核实 Windows Kettu 0.1.105 设置 `sendKey: "enter"`、`runningSend: "queue"`，本次保持设置。源码依据为该版本 composer.tsx:1342–1345,2577–2597,2846–2878,2899–2908、queue-send.ts:70–107、sessions.ts:28629–28643,28903–28942。

| 操作（上述设置） | Kettu 路径及结果 |
| --- | --- |
| 输入有文字，Enter | queue；普通运行期等当前轮结束，waitingBackground 等已有调度条件可插入 |
| 输入有文字，Ctrl+Enter | queue 后 steer；可插入则用 SDK prompt_async，暂不可插入则保留队列，不主动 cancel |
| 输入为空，Ctrl+Enter；或点击队列发送箭头 | sendNow；先尝试插入，compaction/不可跳审批/未准备好时可能 cancel 当前轮，再发送队首；有待切模型/Provider 时也可能直接 cancel |

优先插入的操作说明是“输入文字后按 Ctrl+Enter”；空输入框再次按相同快捷键会进入 sendNow。若用户更改 sendKey/runningSend，键位解释须随设置调整。本任务不改客户端键位。日志同一 item 在 19:01:48.196 steer，19:01:49.830 sendNow，随后 .859 cancel/.880 completed，解释了观察到的不同结果。OpenCode prompt_async 保存新 user 并 join 原 run，到下一 provider-turn 读取；显式 interrupt 走 sdk.session.abort。Kettu steer 可收起阻塞 Question，卡片取消另有客户端含义。

验收为最终说明包含上述三行、实际设置条件、推荐操作及 sendNow 的 cancel 条件；不以仅通过 backend 测试替代解释性交付。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Success / disposition |
| --- | --- | --- |
| 同步 summarize 与显式 Prefer 异步响应 | 同一 primary contract 的两种调用方等待方式 | 同一 owner；保留 |
| 正常数据、两次注释、停止补发 | 用户明确规定的 transport domain branches | 注释不代表任务成功；保留 |
| 早期 HTTP 错误、受理后业务失败及中断 | primary error outcomes | 不替代成功；保留 |
| marker 竞争提前 202 | 未证明请求身份的替代成功路径 | 删除 |
| 标题读取补缺、实时更新 | 已证实的外部 wire 兼容 | 不读第二数据源；保留 |
| daemon 停机后另行拉起、定时 polling、另一摘要生成器 | 无本轮授权 | 不新增 |

新增 alternate success path 为 0，纯诊断决策面为 0；受理后的错误事件属于必要主结果。

## 12. Workaround Deletion and Replacement

删除凭手动 marker 确认请求受理的 Map、race 方法及相应门禁。候选中仅针对该中间设计的测试改为真实 HTTP 受理/失败行为，不能为已淘汰状态保留专属断言。保留占位过滤、标题投影记忆、标准注释和完整摘要聚合；它们分别实现本轮明确需求。

## 13. Forward Traceability

| Requirement / invariant | Path and file | Behavioral check |
| --- | --- | --- |
| I1 | view、server.info、Events.rename | SDK 更新 metadata 后再改名；重开/换流；迟到读取不覆盖 |
| I2 | Events.response | 假时钟 29,999/30,000/60,000/105,000、重置、取消；真实 HTTP 两注释 |
| I3/I4 | SessionPrompt.compact + summarize handler + adapter | 模型挂起时本次受理先返回；并发压缩保留 409；拒绝和晚失败不成功；同步调用仍等待 |
| I5 | processor/compaction 完成态 + Events.join/Turn.resume/compacted + summaryText | 真 echo -> compact -> 完整表；证据写入前快照 running；写入后历史 completed；断流恢复和离线完成同 ID 结束；失败/取消费用不悬挂 |
| I6 | 既有 SDK/runner/回退 seam | Question 中 steer 保持工具；明确 interrupt；仅撤回后条消息；unrevert |
| I7 | scoped Git 提交和不重启正式程序 | 提交前后 other staged/unstaged 精确核对；正常 hook；固定名产物 |
| I8 | 第 10.1 节和最终交付 | 三种发送方式、键位、设置与 cancel 条件逐项对照源码和实查设置 |

## 14. Reverse Traceability

| Concept | Invariant / why reuse is insufficient |
| --- | --- |
| sessionTitle | I1；复用原默认名判定，旧 wire 仍把占位当真实标题 |
| emit -> title WeakMap | I1；GET 与实时在不同时间到达，需记该连接已有值；不持久化缓存 |
| 两帧预算和 Effect worker | I2；现有上游心跳不能覆盖 daemon event-loop 停顿；用户指定有限扩展 |
| 内部 accepted Deferred | I3；后台 ready 是生成完成，SSE marker 没有请求身份；现有 exclusive work 是唯一可信起点，isDone 保留快速失败前的接纳事实 |
| HTTP Prefer/server-scope fiber | I3/I4；已有 summarize 等全程，Kettu 60 秒时限固定；复用原服务和 scope |
| manualCompact 和 Part Map | I5；业务成功以提交事件为准；多个 text Part 需保留完整附录和失败 |
| summaryText | I5；实时/历史两个真实调用方需一致组装；不重新计算证据 |
| 摘要终态移交与 publishAssistant 复用 | I5/I4；源头过早持久完成无法由客户端可靠区分；原费用快照幂等，无新增状态/schema |
| 最近 300 条及最新摘要恢复 | I5/I6；单条末消息会漏掉后台摘要/插入新 user；300 是已确认普通恢复预算；复用原消息 API 和身份校验 |

## 15. File-Level Change Plan

| File | Change | Responsibility / estimated delta |
| --- | --- | --- |
| src/cli/kettu/events.ts | modify | 标题、限量保活、完整压缩终态；删 marker ACK；约 +90/-25 |
| src/cli/kettu/server.ts | modify | 占位投影、恢复标题、Prefer 请求和回执；约 +10/-20 |
| src/cli/kettu/view.ts | modify | 两个共享纯投影；约 +12/-2 |
| src/session/prompt.ts | modify | 可选受理信号及受理后异常交付；独立小段，不改后台调度；约 +10 |
| src/session/processor.ts | modify | 成功 summary 的完成态交还提交 owner，普通/error/aborted 不变；约 +3/-1 |
| src/session/compaction.ts | modify | 原提交点闭合 completed 与费用，取消隐藏复用原发布；约 +8/-1 |
| src/server/routes/instance/httpapi/handlers/session.ts | modify | 同一 summarize 的响应等待方式；约 +25/-5 |
| test/cli/kettu.test.ts | modify | HTTP/SSE 集成、时钟和取消、同步/异步及竞态；约 +180 |
| test/session/compaction.test.ts | modify | 既有公开 compaction/Session/usage seam，冻结 evidence 写入检验 running/提交/错误/取消，约 +80 |
| 本 canonical | add | 原始要求、证据、审批与实现记录 |

代码路径均相对 packages/opencode。无新增生产/测试文件、无清单/依赖/生成物。内部 headers 不改变 HttpApi 定义和 SDK 参数；如实际实现需改公开定义，必须修订本计划并执行仓库 codegen。

## 16. TDD Behavior Slices

| Order | Red / baseline reason | Minimal green and regression |
| --- | --- | --- |
| 1 | baseline 给占位发送 renamed；真实 SDK 更新已复现 | 原判定过滤；标题新值/恢复 |
| 2 | baseline 无独立注释；假时钟已复现 | 两次预算；结束/取消清理 |
| 3 | baseline 同步请求无法在模型挂起时返回受理 | 原生 exclusive 内发本次信号；Prefer 异步；默认同步不变 |
| 4 | candidate 的另一 manual marker 可把 409 变 202；baseline 本来保留 409 | 删除推断，用真实响应，和早期受理组合检验，删中间状态专属断言 |
| 5 | baseline 模型完成时已持久 completed，证据尚未追加；已有 session 替换 seam 可冻结证据 updatePart | 原 processor/compaction 提交 owner 闭合完成；成功/失败/取消的 usage 快照幂等且无 running 残留 |
| 6 | baseline 附录遗漏，候选断流 ended 缺失；隔离重连 probe 已红 | pending 摘要重连后包含正文/附录且一张卡；离线完成、提交/通知窗口、idle、后台摘要后新消息的恢复 |
| 7 | 行为保持和完整回归 | 原始 Question/Steer/interrupt/revert/文件恢复及生成错误；最终说明验收第 10.1 节 |

seam 是真实 SDK + HTTP/SSE、既有 Runner 及 TestLLMServer；不测私有字段。先红再绿，当前四文件只作为待审候选，未经批准不继续修改。

## 17. Comments

只解释占位名被 Kettu 固定、注释不推进业务回放时标、受理信号在独占后、证据晚于模型完成及为何错误先于 idle。其余由命名、类型、测试表达。

## 18. Verification

| Command | Cwd | Result / purpose |
| --- | --- | --- |
| bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts -t pattern | packages/opencode | 每片先红后绿 |
| bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts | packages/opencode | 原始 HTTP/SSE/daemon 完整链 |
| bun test --dots test/session/file-evidence.test.ts | packages/opencode | 原表格和脱敏不变 |
| bun test --dots --preload ../../script/guard/leak-preload.ts test/session/compaction.test.ts test/session/processor-effect.test.ts | packages/opencode | 原生生成、费用、成功提交及失败/取消归属 |
| bun test --dots test/context/sdk-reconnect.test.tsx | packages/tui | TUI 90 秒与重绑定的既有测试 |
| bun typecheck | packages/opencode | 公开及内部类型 |
| bun x --no-install prettier --check 本任务 TS 路径 | 根 | 格式 |
| bun script/guard/gate.ts stop --files 本任务代码路径逗号分隔 | 根 | 规则和受影响测试，不全包扩展 |
| bun build script/kettu.ts --compile --no-compile-autoload-bunfig --no-compile-autoload-dotenv --define 'OPENCODE_VERSION="1.19.19-smark"' --outfile dist/opencode-kettu.exe | packages/opencode | Windows 适配器 |
| 同绝对入口、--tsconfig-override、--target=bun-linux-x64-baseline、绝对 outfile | D:/Temp/opencode | Ubuntu ELF，缓存不进仓库 |
| bun D:/Temp/opencode/kettu-process-check.ts 绝对exe | packages/opencode | 鉴权、双口令、EOF 所有权、SDK/CLI 透传 |

送审前已执行：候选 36 pass / 198 expect、Guard 70 pass、类型/格式、两端适配器构建和 Windows 隔离进程均成功；真实 HTTP 心跳为 30.003/60.004 秒，105.005 秒模拟 Kettu timeout。它们不能替代本次原生受理修改后的复跑。受理竞态 probe 为 409 expected / 202 received；Runner 隔离证明独占内信号可早于完成且竞争请求拒绝。

无需重跑真实付费模型或修改生产 DB。新受理能力要求部署包含该修复的 daemon；本轮仅构建，不覆盖正式程序。

## 19. Diff Budget

| Metric | Estimate / reason |
| --- | --- |
| 新文件 | 唯一 canonical；零生产/测试新文件 |
| 修改文件 | 七生产、两测试；必要 owner 对齐受理与完整提交，不在适配器猜测 |
| 生产增删 | 约 230，优先删掉候选推断；无新执行后端 |
| 测试增删 | 约 280-360，复用真实集成 fixture |
| generated、dependencies | 0 |

## 20. Real Risks and Open Decisions

- 不凭静默/心跳认定业务成功，也不自动重启明确停止的 daemon。
- 已被 Kettu 固定为 written 的历史标题保留原记录，本次不直接改用户数据库。
- Kettu 插入消息编辑在 renderer/host 双重禁用；0.1.105、0.1.108、main 均如此。旧接口可回退目标 messageID，不能靠改 Server 解禁灰色按钮。
- 同一文件存在并行 hunk 时必须机械区分并保留。提交不得包含对方后台压缩或其他修改；若仍有混合路径则先报告并依用户授权隔离，不通过全量 stash/reset 覆盖。
- 未做真实多端 GUI 重放或 Ubuntu 主机执行。TUI 全量仍按 Guard 交 preflight；全量和推送不属于本地提交的替代授权。

### Follow-up

私有 MCP 动态挂载、未注册子目标历史授权沿用已完成任务的 F-01/F-02；长期停顿的具体 CPU/IO 来源及 Kettu 历史退出原因尚未定位，本轮不改其行为。没有把这些跟踪项转换成新运行时门禁。

### Rejected Speculation

不为任意 malformed event、未知未来 Provider 或客户端私有数据重建增加防御分支，不新增另一套摘要、审批、轮询或缓存。

## 21. Audit Contract

独立 auditor 自行加载 audit skill 和 policy；从固定基线检查完整新增需求、全部实际四文件候选、拟移除路径及原生 owner 的必要变化。不能因多数测试通过而忽略竞态，不能只审核最近修正。Plan 至多 6 轮、implementation 至多 3 轮；原样记录分类、revision、full-scope 和 invocation。批准后实施，完整 No blocking findings/APPROVE 后才 verified 并提交。

## 22. Revision Delta and Plan Audit Record

R1 为已完成接入之后的后续任务。先前 R6 的六轮方案/五轮实现记录仍保存在原 canonical，不重置或改写。本文后续轮次独立计数，只覆盖本次新增要求及保留行为的实际影响。

| Round | Revision | Full scope | Blocking | Non-blocking | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02 | 无其他独立项 | BLOCK | ses_d52bd00e2fferHQlvOvFGbasnK；首次调用中止后同任务恢复，计一轮 |
| 2 | R2 | yes | No blocking findings | 无新增 | APPROVE | ses_d52bd00e2fferHQlvOvFGbasnK |
| 3 | R3 | yes | No blocking findings | N-01 实施记录更正 | APPROVE | ses_d52bd00e2fferHQlvOvFGbasnK |

R2 Revision Delta：B-01 从摘要提前持久完成处修复，沿用同一提交、错误/费用 owner；恢复最新摘要覆盖进行中、已完成、idle 和后台摘要之后的新消息，补充原生终态与重连验收。B-02 增加第 10.1 节明确操作表及最终交付验收。并行后台 R9 已在 5384ff6fa98 提交，作为当前仓库保留行为，不纳入本任务 diff；本任务固定基线仍为 5e9dbf2b81c。R2 等待完整重审，批准为空。

R3 Revision Delta：实施中已执行原生受理测试，默认同步、挂起模型提前受理和 busy 拒绝可通过；新增“受理后模型解析立即失败”检出响应调度竞态。当前安装的 Effect Latch 没有参考仓库新版的 isOpen，typecheck 已确认；不增加镜像布尔值或重复信号，使用既有 Deferred<void> 与 isDone 承载同一请求专属一次性受理。用途、owner、文件范围及外部响应合同保持。R3 等待完整重审。

### R1 Full-scope Plan Audit (Verbatim)

## Blocking findings

### B-01 等待提交事件的摘要投影未覆盖断流恢复，会留下无法结束的压缩卡片

- **Violated invariant:** I5 要求实时与历史包含完整正文、附录，并以提交为成功边界；本轮同时要求改善断流后的进度展示。
- **Evidence class:** reachable。
- **Producer and execution path:** 模型先发布 `assistant.time.completed`，随后生成证据附录，最后发布 `session.compacted`。如果连接在模型完成后、提交前断开，新连接会创建空的 Turn 集合；恢复逻辑跳过所有已有 `time.completed` 的助手消息，后续附录和提交事件因此找不到对应的压缩状态。长压缩的历史记录也会被 Kettu 的重连过滤条件跳过。
- **Source evidence:**
  - `packages/opencode/src/session/processor.ts:1113–1118`：先持久化并发布助手完成态。
  - `packages/opencode/src/session/compaction.ts:569–576,686`：之后追加证据，再发布提交事件。证据渲染包含可等待的文件操作，见 `packages/core/src/session/file-evidence.ts:83–105`。
  - `packages/opencode/src/cli/kettu/events.ts:145–146,454,546–548`：新流重建 Turn，而 `resume` 排除已完成助手。
  - `packages/opencode/src/cli/kettu/events.ts:60–69`：缺少 `this.compaction` 时直接丢弃提交终态。
  - `packages/opencode/src/cli/kettu/view.ts:212–215`：历史仍依据模型完成态输出 `completed`。
  - [Kettu v0.1.105 `connection.ts:2372–2379`](https://github.com/KettuAI/Kettu/blob/v0.1.105/src/agent-host/opencode/connection.ts#L2372-L2379)：已完成的压缩只有创建时间足够新才补放；该文件 `:109` 的时钟容差为两秒，长压缩满足跳过条件。
- **Canonical-plan evidence:** §7 I5、§8 I5、§10.6、§13 I5、§16 第五片。计划保留上述候选投影，但没有补齐模型完成至提交之间的恢复路径。
- **Responsibility owner:** 适配器现有的 `Events.join`、`Turn.resume` 与 compaction 终态投影。
- **Concrete behavioral consequence:** 正常成功的压缩在重连后可能一直显示进行中，完整附录也不会补到该卡片；历史查询本身可能过早报告完成。
- **Pre-R1 baseline behavior on the same path:** 基线在模型完成事件到达时已经发送 `session.compaction.ended`，所以在上述断点前卡片已结束，虽然附录缺失。R1 延后结束事件后引入了新的终态交接空缺。
- **Minimal correction direction:** 把现有摘要恢复边界一并对齐提交语义，补充“模型完成→断流重连→追加附录→提交→idle”的行为回归，继续复用同一份摘要及提交事件。

### B-02 排队、插入、立即发送及快捷键的解释要求没有落实为交付项

- **Violated invariant:** 原文明确要求说明三种发送方式、触发 interrupt 的条件，以及如何通过快捷键优先插入；这些确认要求需要完整的正向映射和验收。
- **Evidence class:** contracted。
- **Producer and execution path:** 用户操作由 Kettu composer/queue 进入 host 的 `queue`、`steer` 或 `sendNow`；host 再选择调用 OpenCode steering 或 cancel。仅验证适配器的 prompt 不主动 abort，无法回答用户观察到的两种结果。
- **Source evidence:**
  - [Kettu v0.1.105 `sessions.ts:28629–28643`](https://github.com/KettuAI/Kettu/blob/v0.1.105/src/agent-host/sessions.ts#L28629-L28643)：插入存在保留在队首、等待下一轮的条件。
  - [同文件 `:28903–28942`](https://github.com/KettuAI/Kettu/blob/v0.1.105/src/agent-host/sessions.ts#L28903-L28942)：立即发送可以走 steering，也可以取消当前轮。
  - `packages/opencode/src/cli/kettu/server.ts:110–136,263–273`：发送与显式中断使用不同 SDK 路径。
  - `packages/opencode/test/cli/kettu.test.ts:980–1052`：覆盖插入不中断工具及回退恢复，未覆盖用户所问的操作说明和键位。
- **Canonical-plan evidence:** §1 原文、§10.7、§13 I6、§16 第六片。计划只写“已查明兼容规则，不改变”，没有记录具体规则、实际快捷键、设置条件或最终说明的验收项。
- **Responsibility owner:** 本任务的调查结果与交付说明；键位和发送决策由 Kettu renderer/host 拥有。
- **Concrete behavioral consequence:** 即使所有计划中的代码与测试完成，仍可遗漏用户要求的操作方法及“为什么有时会中断”的解释。
- **Pre-R1 baseline behavior on the same path:** 三种发送路径已经存在；这是本轮明确要求补充的解释性交付，不要求改造其运行语义。
- **Minimal correction direction:** 在 canonical 中补齐有源码依据的发送规则、实际版本的快捷键及设置条件，并把面向用户的说明列入验收，无需扩大生产代码范围。

## Non-blocking findings

无其他独立的非阻塞发现。

## Follow-up

保留 §20 已记录的长期静默 CPU/IO 来源、历史退出发起者调查项。现有材料不足以把具体停顿归因到某个执行模块，不据此增加自动重启、轮询或新的运行时门禁。

## Rejected speculation

- 不要求适配器解析上游已验证的数据，也不增加未知事件的兼容分支。
- 不要求修改 Kettu 来解禁插入消息的撤回按钮；当前约束明确禁止修改客户端，现有 SDK 回退能力已有直接测试。
- 不把后台压缩的 `ready` 当成本次 HTTP 请求的受理凭据；两者拥有不同的生命周期含义。

## Requirement and traceability coverage

| 要求 | 审核结果 |
|---|---|
| 占位标题与正式改名同步 | 已检查默认名判定、HTTP 投影、实时改名及恢复设计；有对应行为测试计划。 |
| 30/60 秒两次保活、停止补发与清理 | 已核对 Kettu 45 秒字节静默超时和 TUI 90 秒事件超时；限量注释及生命周期设计有明确映射。 |
| 长手动压缩提前受理、保留 busy/错误 | 请求自己的独占内信号方向正确；现有 Runner、server scope 和 SDK headers 能承载该设计。 |
| 完整压缩正文与附录 | **B-01 阻塞**：连接恢复尚未覆盖新的提交边界。 |
| queue/steer/sendNow 与操作键位 | **B-02 阻塞**：缺少完整的调查结论和交付验收。 |
| Goal 撤销要求、消息回退、原有工具和待办 | 保留既有语义的范围正确；已核对相关真实 daemon 测试及回退接口。 |
| 并行后台压缩、限定提交、禁止部署和 push | 已检查并行计划及相关调用边界；R1 没有授权修改其调度或生成路径。 |

本轮覆盖完整 R1、四文件候选的全部 diff，以及拟新增受理能力的 producer-to-consumer 路径。本轮执行了只读 Git 检查和源码核对，未独立运行 Bun 测试、typecheck 或构建；计划中的既有绿色结果不作为本轮执行结果。

## Primary-path and fallback verdict

删除 Session marker 抢先返回 202 的路径是正确方向。本次请求的受理由独占 work 确认，同步与显式异步调用继续使用同一个生成、提交 owner，无需增加替代执行后端。

B-01 应在同一摘要投影和恢复路径内解决。增加另一套摘要生成器、无限心跳或失败后改走其他成功路径均无必要。

方案级职责划分总体内聚；实际代码质量及机械门禁仍需在获批 revision 的实现审计中验证。

## Release verdict

**BLOCK — `docs/plans/kettu-transport-followup.md` R1。**

本轮共 **2 项 Blocking findings：B-01、B-02**。修订后需要递增 revision，并对原始要求和完整受影响范围重新审计。

### R2 Full-scope Plan Audit (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。

## Follow-up

保留计划 §20 的既有跟踪项：长期静默的 CPU/IO 来源、历史退出发起者，以及未完成的多端 GUI 和 Ubuntu 主机验证。这些项目不扩大本轮生产改动范围。

## Rejected speculation

- 不增加自动重启、无限保活、轮询或第二套摘要生成路径。
- 不修改 Kettu 的撤回按钮、键位或用户设置。
- 不要求为超过既定历史窗口的任意场景增加全量加载或持久缓存。
- 不把后台压缩 `ready` 用作手动请求的受理信号。

## Requirement and traceability coverage

本轮为 **R2 的第二轮完整计划审计**，覆盖原始要求、全部保留候选、R2 新增修改区域及其直接影响路径，按 Re-audit Rounds 规则复核。

| 要求／原发现 | 结论 |
|---|---|
| **B-01：摘要提交与断流恢复** | 方案层面已解决。`docs/plans/kettu-transport-followup.md:148–149` 将成功摘要完成态交给原提交点，并明确恢复进行中、已完成及 idle 状态的最新摘要，保留原 ID 和连接身份校验。 |
| **B-02：发送方式与快捷键说明** | 已解决。§10.1 增加操作表、设置条件、cancel 条件及最终说明验收。已直接核对 composer、queue-send 源码，以及当前 Windows 设置中的 `sendKey: "enter"`、`runningSend: "queue"`。 |
| 标题同步 I1 | 保留默认名过滤、实时更新及恢复补缺；有对应行为验证安排。 |
| 限量保活 I2 | 保留每段静默两次注释、真实帧重置及连接结束清理，符合明确要求。 |
| 手动压缩受理 I3/I4 | 本次独占 work 发出受理信号；同步调用继续等待，早期错误保留原状态。删除 Session marker 推断路径。 |
| 完整正文、附录及费用 I5 | 新增验证覆盖证据写入前后、重连、离线完成、失败和取消。已核对 `processor.ts:110–145` 的终态归属，以及 `request-usage.ts:269–365` 的同助手快照覆盖语义。 |
| 原有能力与发送说明 I6/I8 | 工具、待办、Goal、插入和回退保持；解释性交付已有独立验收。 |
| 并行任务与提交边界 I7 | 后台压缩 R9 作为已有行为保留；限定提交、禁止 push 和正式部署的约束完整。 |

R2 增加的 processor/compaction 修改直接修复摘要过早完成的源头，并复用现有终态与费用 owner。删除这部分修改会重新留下 B-01；B-02 的修订仅增加说明和验收，没有增加运行时机制。

本轮执行了只读 Git、源码、测试及设置核对；未独立执行 Bun 测试、typecheck 或构建。当前候选实现仍须按获批方案修改并完成验证。

## Primary-path and fallback verdict

通过方案级检查。

- 受理由现有独占执行入口确认，适配器只映射 daemon 的直接响应。
- 同步和显式异步调用共用同一生成、提交路径。
- 摘要成功终态由原 compaction 提交点拥有。
- 重连恢复读取同一消息数据源，以原消息身份补齐展示，属于恢复合同的一部分。
- Session marker 抢先返回成功的候选路径明确删除。

方案保持职责集中；实际代码质量、错误传播和机械门禁由后续实现审计确认。

## Release verdict

**APPROVE — 仅批准 `docs/plans/kettu-transport-followup.md` 的 R2。**

原阻塞发现 **B-01、B-02 均在计划层面解决**。本结论允许按 R2 实施；实现完成后仍需通过完整独立实现审计，再进入限定提交阶段。

## 23. Implementation Evidence

R3 实施完成，等待完整独立实现审计。共修改七个生产、两个测试文件，另新增本 canonical；无依赖、清单、配置、数据库 schema 或 generated 修改。原始机械输出归档为 `D:/Temp/opencode/kettu-followup-verification.json`；完整任务 diff 为 `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_2ad77190c001HdyLw4d2hlF1jo`。本任务 diff 相对当前 HEAD 5384ff6fa98；并行提交 f5d9ca1df80、5384ff6fa98 的既有行为均保留，需求固定基线仍为 5e9dbf2b81c。

### Red-Green and Original Scenario

| Slice | Red | Green |
| --- | --- | --- |
| 本次受理/同步 | held 模型前响应 Expected 200 / Received undefined；0 pass / 1 fail | 同步继续等待、异步先回执、另一请求保持 409；原生受理/晚失败/完整卡片组合 4 pass / 20 expect |
| 完整摘要终态 | evidence updatePart 冻结时 Expected undefined / Received completed 时间戳；0 pass / 1 fail | commit/cancel/fail 三路径 3 pass / 25 expect，原 token/cost 快照保持、费用状态闭合 |
| 有界断流恢复 | pending/committed/idle 三场景预期原 ID 压缩卡、实得空数组；0 pass / 3 fail | 3 pass / 15 expect，摘要后有新 user 仍恢复，正文/附录一致、idle 不伪造执行开始 |
| 标题、限量保活、真实压缩 | 先前原始 daemon/HTTP 回归已记录 | 当前 Kettu 41 pass / 220 expect；真实 echo 命令附录与历史同卡一致；两次注释的原 30.003/60.004/105.005 秒测量保留，其 worker 未改 |

受理后快速失败先检出竞态；Latch.isOpen 的类型错误已通过 Deferred 修复。Guard 曾检出 catch 后成功及复杂度增量：受理改为观察原 fiber Exit 与同一 Deferred，摘要发布和恢复各按真实职责拆分；这些失败原文与当前通过结果分别保留。N-01 的实施前描述已更正。

### First-round Mechanical Verification

| Check | Cwd | Actual result |
| --- | --- | --- |
| bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts test/session/compaction.test.ts test/session/processor-effect.test.ts test/session/file-evidence.test.ts | packages/opencode | 169 pass、1 skip、0 fail、877 expect，172.39 秒 |
| 最后追加恢复去重后同一 Kettu 文件 | packages/opencode | 41 pass、0 fail、220 expect，36.59 秒 |
| bun test --dots test/context/sdk-reconnect.test.tsx | packages/tui | 3 pass、6 expect |
| bun typecheck | packages/opencode | exit 0，最终源码重复通过 |
| Gate stop --files 本任务九个 TS 路径 | 根 | 两次 exit 0，最终规则 2m41s；选测试结果为全包，依仓库规则交 preflight，未把全包标为已执行 |
| Prettier check | 根 | 三个 cli/kettu 文件及 cli 测试通过；原生文件保持既有局部风格，由九文件规则检查 |
| git diff --check | 根 | exit 0 |
| Windows/Ubuntu 接入程序编译 | 包目录 / D:/Temp/opencode | 均 exit 0；固定名称，无仓库 .bun-cache |
| 独立 Windows exe smoke | packages/opencode | stdio、loopback 鉴权、双口令隔离、SDK 转发、EOF 不停止 daemon、records、CLI 透传及缺口令拒绝全部 PASS |
| Linux ELF 检查 | packages/opencode | ELF64 x86_64 / Ubuntu glibc 目标 PASS；未在 Ubuntu 主机执行 |

首轮产物 `packages/opencode/dist/opencode-kettu.exe` SHA256 `0C7C5FC29BB07ABB0C0FCAD0C93B14EA9D0BEE976A126FEAD8DF0A3D05FB7AC3`；`packages/opencode/dist/opencode-kettu` SHA256 `2600C9B72BF2ACA8BBDEAFF49C793987779C276EFA0A7EF38E767AD864F85E21`。本轮编译的是接入程序；原生受理依赖本次 daemon 源码，正式程序均未替换或重启。

### Path and Worktree Evidence

删除 Session marker ACK 的 Map、race、重复 busy 裁决；没有新增 alternate success path。同步与显式异步共用原 compact；直接 HTTP 错误保留，受理后失败使用原 Session.Error；摘要与费用通过原 publishAssistant 提交；恢复只读同一有界消息 API。最终 staged 为空，九个任务 TS 修改及本 plan 未跟踪；没有其他任务修改混入。

### Implementation Audit Record

| Round | Revision | Full scope | Blocking | Non-blocking | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01 晚到快照覆盖实时正文 | N-01 已更正，无其他独立项 | BLOCK | ses_d52bd00e2fferHQlvOvFGbasnK |
| 2 | R3 | yes | No blocking findings | 无新增，N-01 已处理 | APPROVE | ses_d52bd00e2fferHQlvOvFGbasnK |

### Implementation Rework and Final Verification

B-01 已在原 resumeSummary 合并边界修复：进行中的快照只补齐缺少的 Part，保留已收到的实时正文；同 ID 的已提交快照拥有完整持久内容，可结束尚未收齐的实时卡片；已有较新实时摘要时，旧摘要快照不抢占当前身份。没有新增状态、缓存、重试或数据源。新增交错测试覆盖旧 Part 返回、完整提交快照返回、旧摘要与新后台摘要重叠，依次红绿。

原始红测中最终文本 Expected `Full summary`、Received `Partial`；已提交快照对照仍正常。另一个旧摘要身份场景同样先红，修复后三场景 3 pass / 9 expect。最新完整 diff 为 `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_2ad87aaee001RbISa32aNEHmYm`，机械原文及前后结果保存在 `D:/Temp/opencode/kettu-followup-rework-verification.json` 的 finalR3Rework 字段，首轮归档保留。

最终四文件回归为 **172 pass、1 skip、0 fail、886 expect**，184.98 秒；九文件 Guard exit 0，规则 2m39s，全包测试仍依仓库规则交 preflight；typecheck、四接入文件 Prettier 均 exit 0。Windows/Ubuntu 两端重编译 exit 0，Windows 完整隔离 smoke、Ubuntu ELF64 x86_64 格式检查均 PASS。TUI 3 pass / 6 expect 结果继续适用，TUI 源码未改。

实现复审时 Windows 产物 SHA256 `BA5A851C7CD73EA558C9D8713072EC76047B24D88F363E6A1DB913772B193842`；Ubuntu 产物 SHA256 `C18F6A1CC87021A04E71432A7D15CFEA7453733C1A8DF247A8855154E78BC292`。名称仍为 opencode-kettu.exe / opencode-kettu，仅编译接入程序，正式部署未执行。

### Commit Hook Formatting

首次正常 commit-msg 检出 added-line-length 三项：cli/kettu/server.ts 60.8 > 49、session/compaction.ts 54 > 47、test/session/compaction.test.ts 60.5 > 47；该次提交未成功。只将已有对象、参数和测试表达式拆行，条件、参数、断言及执行语义保持不变，未绕过 hook、未修改阈值。随后直接执行同一 stagedSize 检查得到 `{"hits":[],"notes":[]}`，包内相关接入及终态回归 47 pass / 254 expect、typecheck、四文件 Prettier 均通过。

固定名称双端接入产物再次编译成功，Windows 隔离进程 smoke 全部 PASS。提交对应最终 Windows SHA256 `1BC6B873ABCD21E7A15A28A9B1F168B80C25657D1BDF6D83AD0E0795C82B9BCA`；Ubuntu SHA256 `B8BE40D3054DF1FC02C8A7B5A23CA69D13673EEA6ADB6235DAFD0D253F0F78DE`。后续只执行原授权的限定提交和正常 hooks。

### R3 Implementation Audit Round 1 (Verbatim)

## Blocking findings

### B-01 晚到的恢复快照可以覆盖较新的实时摘要，导致成功压缩丢失正文

- **Violated invariant:** I5 要求实时与历史展示同一份完整正文及附录；恢复读取不能使已经收到的摘要内容回退。
- **Evidence class:** reachable。
- **Producer and execution path:** `Events.join` 发起历史读取后，HTTP 快照与全局 SSE 独立到达。存在以下有效时序：
  1. 历史请求取得较早的摘要 Part，例如正文仍是空串或部分文本。
  2. 请求尚未返回时，SSE 已为同一 Turn 建立摘要状态，并收到该 Part 的完整正文。
  3. 较早的 HTTP 快照返回，`resumeSummary` 将其中的旧 Part 无条件写回同一个 Map。
  4. 后续追加证据并收到 `session.compacted`，适配器使用回退后的正文结束卡片。最终助手更新只携带 Info，不会重新补回完整正文 Part。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:438–446`：历史读取完成后直接恢复；现有 epoch 校验不能识别并行的正文更新。
  - `packages/opencode/src/cli/kettu/events.ts:158–162`：`resumeSummary` 无条件重新应用快照中的全部 Part。
  - `packages/opencode/src/cli/kettu/events.ts:120–124`：同 Part ID 使用 `Map.set` 覆盖已有实时值。
  - `packages/opencode/src/cli/kettu/events.ts:60–69`：提交时直接用该 Map 组装最终正文。
  - `packages/opencode/src/cli/kettu/events.ts:513–521`：正文及助手更新不会推进用于恢复校验的 epoch。
  - `packages/opencode/src/session/compaction.ts:566–576,683–689`：正文完成后仍有异步证据追加窗口，随后发布完成态和提交事件。
- **Canonical-plan evidence:** §7 I5、§10.6–10.7、§13 I5、§16 第六片。
- **Responsibility owner:** 适配器的 `Events.join`／`Turn.resumeSummary` 快照与实时 Part 合并边界。
- **Concrete behavioral consequence:** daemon 的持久摘要可以包含完整正文及附录，而 Kettu 实时卡片只显示旧的部分正文加附录，甚至只剩附录。现有恢复测试在读取结束后才推送后续证据，未覆盖这种交错。
- **Pre-R1 baseline behavior on the same path:** 在完整正文和模型完成事件先于晚到快照的相同时序下，基线已发送包含完整正文的 `session.compaction.ended`；晚到快照不会再替换该卡片正文。当前实现把结束延后至提交，却允许中间的旧快照覆盖实时内容。
- **Minimal correction direction:** 在现有恢复合并处保留已收到的较新 Part，并增加晚到快照与实时正文、附录、提交交错的回归测试，继续使用同一摘要和提交路径。

## Non-blocking findings

此前 N-01 的实施前描述已在 §23 更正。无其他独立非阻塞发现。

## Follow-up

保留计划已有的长期静默 CPU/IO 来源、历史退出发起者、多端 GUI 和 Ubuntu 主机执行验证项目，不将这些跟踪项扩展为新的运行时机制。

## Rejected speculation

- 不要求增加持久恢复缓存、全量历史加载或另一套摘要生成器。
- 不要求适配器解析未知事件或重复上游已经承担的输入验证。
- 不要求修改 Kettu 的撤回按钮、快捷键或用户设置。

## Requirement and traceability coverage

本轮为 **R3 的第一轮完整实现审计**。已覆盖九个任务 TS 文件的全部 diff、canonical、直接相关 producer-to-consumer 路径，并核对固定基线与两个并行提交的保留关系。

| 区域／要求 | 结果 |
|---|---|
| 标题投影与恢复 | 默认名过滤、正式改名及连接内补缺已落实；真实 SDK 标题测试保留。 |
| 两次限量保活 | 30/60 秒注释预算、真实输出重置及连接结束清理已落实。 |
| 原生压缩受理 | 使用本次独占 work 的 Deferred；适配器等待 daemon 直接响应，Session marker ACK 路径已删除。 |
| 同步、busy、受理后失败 | 默认同步等待、真实 409、快速失败业务事件均有对应测试。 |
| 摘要完成态与费用 | 成功完成态移至原提交点，复用 `publishAssistant`；成功、失败、取消的费用状态有直接测试。 |
| 完整摘要与断流恢复 | **B-01 阻塞**：快照与实时正文的合并时序仍可破坏完整性。 |
| 插入、回退、Goal、工具及待办 | 原路径保留；新增插入消息回退和 unrevert 断言，没有削弱原测试。 |
| 操作说明与提交边界 | §10.1 已包含发送方式、键位、设置及 cancel 条件；工作区范围与限定提交约束一致。 |

核对到的验证记录包括：

- 相关四文件测试：**169 pass、1 skip、0 fail**。
- 最后一次 Kettu 回归：**41 pass、0 fail**。
- TUI 重连测试：**3 pass**。
- typecheck、Guard、构建及 Windows smoke 的通过记录。
- 本轮独立执行的 `git diff --check` 通过。

本轮未重新运行 Bun 测试或构建；B-01 是源码可达性发现，现有绿色结果未覆盖该交错。

## Primary-path and fallback verdict

原生受理、同步调用、生成、提交及费用结算保持同一权威路径。Session marker 抢先返回成功的候选逻辑已移除，未发现新增替代成功路径。

B-01 应在同一摘要恢复合并边界修复，无需增加缓存、重试或第二个数据源。

## Code quality verdict

新增生产概念均能映射到 R3；未发现新增依赖、schema、generated 修改、类型抑制或明显的无关重构。机械检查记录覆盖其对应范围。

**当前质量门禁仍受 B-01 的行为回归和测试缺口阻塞。**

## Release verdict

**BLOCK — 当前实现 diff 对应获批 R3。**

本轮共 **1 项 Blocking finding：B-01**。修复后需要对原始要求、完整实现 diff 和相关验证进行下一轮完整独立实现审计。

### R3 Implementation Audit Round 2 (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。此前的实施记录修正项已处理。

## Follow-up

保留计划已有的长期静默来源、历史退出发起者、多端 GUI 和 Ubuntu 主机执行验证项目。本次批准不包含正式部署。

## Rejected speculation

- 不增加持久恢复缓存、重试、第二个数据源或另一套摘要生成器。
- 不要求修改 Kettu 客户端、快捷键或用户设置。
- 不将本轮修复扩展为通用崩溃恢复或全量历史加载机制。

## Requirement and traceability coverage

本轮为 **R3 的第二轮完整实现审计**，覆盖原始要求、完整任务 diff、相关调用路径，以及上一轮以来的全部修改。

**B-01 已解决。** `packages/opencode/src/cli/kettu/events.ts:158–167` 的恢复合并现在保持三个约束：

- 进行中的快照只补缺失 Part，保留已经收到的实时正文。
- 同 ID 的已提交快照提供完整持久内容，能闭合尚未收齐的实时卡片。
- 其他摘要的旧快照不能抢占当前实时摘要身份。

`packages/opencode/test/cli/kettu.test.ts:578–648` 直接控制 HTTP 快照返回与 SSE 更新的交错，覆盖 pending、committed、previous 三种情况。已核对对应红绿记录：旧实现出现预期 `Full summary`、实际 `Partial` 的失败，修复后三场景通过。

| 要求／区域 | 复核结果 |
|---|---|
| 标题同步 | 默认名过滤、正式改名及恢复补缺保持。 |
| 两次限量保活 | 预算、真实输出重置及连接结束清理保持。 |
| 原生受理与错误 | 请求专属 Deferred、同步等待、busy 拒绝及受理后失败路径保持。 |
| 完整摘要及恢复 | 源头完成态、附录聚合、有界恢复与本次快照合并修复共同覆盖 I5。 |
| 费用、取消与隐藏 | 继续复用原提交和终态 owner，相关成功／失败／取消测试保持。 |
| 工具、待办、Goal、插入与回退 | 原路径及回归断言保留。 |
| 操作说明与提交范围 | §10.1 的交付要求完整；其他 Agent 的提交未混入本任务差异。 |

已核对最新机械记录：

- 相关四文件回归：**172 pass、1 skip、0 fail、886 expect**。
- 九文件 Guard、typecheck、四接入文件 Prettier 均通过。
- Windows／Ubuntu 接入程序重新编译通过，Windows 隔离 smoke 与 Linux ELF 检查通过。
- TUI 既有 **3 pass** 记录继续适用。
- 本轮独立执行的 `git diff --check` 通过。

本轮未重新执行 Bun 测试和构建；上述结果来自直接读取的验证记录。

## Primary-path and fallback verdict

通过。

本次修复位于原摘要恢复合并边界，只增加必要的 Part 与摘要身份判断，没有新增状态、缓存或替代成功路径。受理、生成、提交、费用及错误处理仍各自使用原权威 owner。

## Code quality verdict

通过。

完整差异符合获批 R3 及 B-01 的修复方向；未发现越出计划的生产改动、类型抑制、无用抽象、测试弱化或遗留 marker ACK 路径。最新检查记录覆盖修复后的源码。

## Release verdict

**APPROVE — 获批 R3 对应的当前完整实现 diff。**

批准范围为本次提交的完整差异记录 `tool_2ad87aaee001RbISa32aNEHmYm` 及已审 canonical。当前差异可进入原授权的限定提交流程，正常执行 hooks；不包含 push 或正式部署。后续实质修改需重新审计。

### R3 Full-scope Plan Audit (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-01 实施记录仍保留实施前的描述

`docs/plans/kettu-transport-followup.md:447–449` 仍写“除送审前已有四文件候选外，本轮尚未修改生产/测试代码”。当前工作区已包含原生 summarize handler、`SessionPrompt.compact` 和新增测试的修改，§22 也记录了实施中发现的竞态及类型问题。

这是记录修正项：应更新为当前的部分实施状态，分别记录已执行、失败及待复跑的检查。本项不影响 R3 方案本身的可执行性。

## Follow-up

保留既有的长期静默来源、历史退出发起者、多端 GUI 和 Ubuntu 主机验证项目。本轮不增加自动重启、轮询或额外运行时门禁。

## Rejected speculation

- 不要求为受理状态增加镜像布尔值、第二份信号或持久记录。
- 不把后台压缩 `ready` 当作手动请求的受理依据。
- 不增加新的 HTTP 路径、SDK 参数、摘要生成器或失败后的替代成功路径。
- 不修改 Kettu 客户端、键位和设置。

## Requirement and traceability coverage

本轮为 **R3 的第三轮完整计划审计**，复核了原始要求、完整计划、当前任务 diff、直接相关调用路径及 Revision Delta。

| 要求／修订 | 结论 |
|---|---|
| R3：请求专属受理信号 | `Deferred<void>` 继续由取得独占权后的同一 work 完成，保持 I3 的请求归属。没有增加第二套状态。 |
| R3：受理后立即失败的竞态 | §10.4 用信号完成状态判断受理先后，避免响应调度顺序把已经受理的业务失败重新变为早期 HTTP 拒绝。新增测试直接覆盖模型解析立即失败。 |
| Effect API 可用性 | 已核对本地安装的 `effect@4.0.0-beta.83`：`Deferred.make`、`Deferred.isDone`、`Deferred.succeed` 均存在，见 `node_modules/effect/src/Deferred.ts:183,1335,1416`。 |
| 原 B-01：完整摘要及恢复 | R2 的源头终态修复、同 ID 有界恢复、idle 恢复和费用验证安排完整保留。 |
| 原 B-02：发送方式及快捷键说明 | §10.1 的操作表、设置条件、cancel 条件及最终说明验收完整保留。 |
| 标题、两次保活、同步调用、busy 和错误 | 原 owner、接口及行为测试映射保持。 |
| Goal、工具、待办、插入与回退 | 保留既有语义，未扩大修改范围。 |
| 并行任务与提交限制 | 固定基线、其他 Agent 的工作、限定提交以及禁止 push／正式部署的约束保持。 |

R3 是对同一受理信号原语的替换，并补齐受理事实与响应调度的先后判断。无需增加状态、文件或依赖，修改方向符合最小方案。

本轮执行了只读 Git、源码、测试及本地依赖 API 核对；未独立运行 Bun 测试、typecheck 或构建。

## Primary-path and fallback verdict

通过方案级检查。

受理由原独占执行路径确认，适配器等待 daemon 的直接响应；生成、提交、错误和取消继续由原 owner 处理。`Deferred.isDone` 查询的是同一受理信号，不构成替代成功路径。

方案的职责边界和新增复杂度有明确依据。实际代码质量与机械门禁仍须在实现完成后审核。

## Release verdict

**APPROVE — 仅批准 `docs/plans/kettu-transport-followup.md` 的 R3。**

当前部分实现仍含旧的 `Latch.isOpen()` 调用，R3 的 Deferred 替换及后续摘要修复尚待完成。本结论批准实施方案；当前实现 diff 仍需完成测试、typecheck、构建和完整独立实现审计后，才能进入限定提交。
