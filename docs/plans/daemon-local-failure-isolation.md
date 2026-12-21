# Canonical Implementation Plan: 共享 daemon 的局部故障隔离

> Status: verified
>
> Revision: R13
>
> Approved revision: R13
>
> Audit mode: full-scope
>
> Requirement source: 当前会话的断连报告、范围确认及 GOAL（verified-implementation-and-commit）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-22

唯一实施依据。固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`，后续所有复核、红测和预算均相对此 HEAD。工作区其他已暂存计划、Mermaid/Bun 变更不在提交范围。只在隔离临时目录/内存做实验，不复制工作树，不操作现有 daemon、用户仓库和实际快照。首次只读问答的限制随后由用户的分阶段 GOAL 更新：方案获批才能实施，验证审计获批才能按路径提交。

## 1. Verbatim Requirement

需要你完成后去检查一下，看一下当前到底怎么回事。我发现我的 OpenTTio 这个 OpenCore，现在开始长期地发生高频性质的断连。也就是在最近十分钟之内，大概断连了五六次，然后被杀掉了五六次，看到底怎么回事，以及怎样有效去解决这些东西。不要给我一个模棱两可的或者防御性的一些结论，说不能证明或者不能表明什么东西。我要有清晰的结论，你可以去完整阅读什么 log 信息啊等等各种内容，去分析到底怎么回事。

按照我的理解，你的处理机制不应该影响用户的功能或者降级到根本发不出消息等等的场景，不应该将程序的负担交给用户；
同时检查其他相关内容的类似的这种逃逸机制，看看还有没有这类意外把daemon杀死的行为

我已经说得很清楚了，按照我的理解，应该是这样一套逻辑流程机制。所有的东西能够自己去处理的，就应该让它自己有效去处理。就比如说旧的 lock，就清掉，怎么怎么样就怎么怎么样，不要在这地方去做一些什么，一会儿又往上报错，一会儿又怎么怎么样。那用户本身不关心这些事情，用户需求就是说用这个东西，能够稳定地去用，不要搞出什么降级啊的那些操作。这种操作是很垃圾的用户交互体验。

按照我的理解，它在任何情况下都不应该有这种垃圾交互体验。就换一种方式，用户就在这个仓库里面使用一个 Open Code，本身他也想去用这个 Open Code 去做一些调研，结果刚发一消息，嘣，发出去了，可能又它执行个代码，OK，程序闪退出去了。第一点，它就不该闪退；第二点，它甚至什么消息都没有，直接就是一个退出了，用户根本就不知道发生了什么，用户只是说想让它去完成任务。所以按照我的理解，第一，就是它根本就不应该 DAEMON 结束；第二个，它即使有错误，DAEMON 也应该正常运行，也应该正常发一些消息，不应该说让消息什么发不出去啊，又怎么怎么样卡在哪个地方。按照我的理解，像是这种 Git 锁的这种东西，能安全地纠正的，就安全地纠正；不能安全地纠正的，就有风险地去把它纠正。就比如说这个锁，OK，我等一段，不行，那就把这个锁直接扔掉。就按照我理解就可能是这样，即便有风险也应该这样做，要不然你这本身是在给用户增加相应的交互负担。用户本身不关心这些业务层和程序层面的东西，用户只想去做这么一些操作。当前这种退化机制属于严重的退化。

不要告诉我一些什么中间的我不关心的一些细节信息。我不关心的细节信息指的是，比如你一会儿又再去描述现象，说哪个地方怎么怎么样，又怎么怎么样。我关心的是怎么样修改、调整、解决，比如说修改哪一些文件，把这个流程机制从什么变到什么，能够解决这么一些问题。就我说这些问题。而不是说你在这方面去给我描述各种现象，描述各种问题。我知道问题，或者说我也清晰地感受到了当前的问题，但是你要做的是解决这个问题。必要的时候你可以在缓存区去测试测试，但你不应该去复制工作Tree啊那些操作。

我再说一遍，验收的标准是能自动恢复的处理应当由程序处理，不能恢复的程序也应当处理。就我再说一遍，就比如说 lock 这种东西，不行就给我清掉，就给我删掉，我已经说得很清楚了，或者就跳过这个东西。

不允许在任何情况下将相应的程序自身流程的负担转，这个复杂度转交给用户，不应当让程序自身的问题导致用户无法正常运行并且完成他所需要的东西。也就是在任何情况下都不应当让某个机制成为整套逻辑流程机制的护栏或者阻拦索。

我的理解是你这些东西的修改太重了。我的期望是修改的生产代码，生产代码的修改行数不超过1600行，修改的生产代码文件数不超过16个文件。
我不要求你完全自动恢复，我只是希望相应的内容不要因为一些短暂性的或者偶发性的这种简单的小故障就把整个逻辑内容去阻塞掉，或者说完全地去结束它的生命周期。按理来讲，生命周期应该是自处理，不应该是把生命周期交给各种各样的一些统一层去做处理，交给统一层做处理反倒是一个错误的解法。

什么叫全局知名异常处理本次原则上不修改？为什么不修改？这个是什么东西？会在什么情况下，会在什么情况下触发以及影响到用户的行为。

我不觉得应该做这么一件操作。我反倒觉得，在这种未捕获的情况下，应该看一下有没有什么方式能够更好地去做一些相应的处理，而不应该说全部都停下。同时，我希望尽可能，如果你决定去保留 uncaught exception，那你应当尽可能小地缩小这个 uncaught 的范围，而避免仍然存在各类风险去击穿这个 uncaught exception。

后续用户原文与问答：

[guard] 仅修复本次修改引入的违规或测试失败。

原定 3 轮实现审计已用完。是否允许仅修复这次引入的三项撤销回归，并追加 1 轮独立全量实现审计？

追加 1 轮 (Recommended)

我请你保持高效，出问题的就开始收敛复杂度，不要打补丁

我再说一遍，请你降低复杂度。降低流程和架构复杂度；

生产代码的修改行数不超过1600行

使用 ponytail，自己去重复检查一下你的代码。我觉得你的代码可能修改了，过多地修改了一些东西。你是在为了修改而修改，而没有检查以及分析哪些内容是公用的，在公用的地方去做修改。

你可以将你的修改内容撤回到暂存区或者撤回到工作区中，重新检查分析之后再进行提交。

后续两条用户消息（范围与预算修正）：

你这次的修改量是不是比上一次还要多呢？我怎么发现你又比之前还要更多？这不是很抽象吗？怎么之前是1400多行，你现在又变成1486行。按照我的理解，你当前不应该是1400行以内吗？你怎么又做这么多额外操作呢？少改代码，少改代码，听不懂吗？我要求你现在这个代码增删行数限制在1400行以内。将你之前的修改撤回到工作区。

同时你要注意一点，你要真正分清楚当前工作区中到底使用的什么路线，到底是 V1 还是 V2，各种东西。你按理来讲不是生产所用到的一些东西内容，你不需要去大幅度调整和修改。就比如说只用 V2，那你就修改 V2 就好了，V1 就不用过分管，最多做一下兼容性就 OK 了。就像是用 V1，那你 V2 就不用大改。

当前 GOAL 续接要求 verified-implementation-and-commit。两次本地提交已退回工作区；完成新版全范围审计后按任务清单提交。最终预算以 1400 行、16 个生产文件为准。

最新用户消息（替代总量及文件数量上限）：

要求生产代码修改行数不超过1200行。我当前发现你仍然是在过度实现、过度修改、过度实现。多余的请全部给我撤掉。包括像现在工作区，我看你修改了34个文件，我不认为这是可行的。按照我的理解，生产文件修改数不应该超过16个文件，测试文件修改数不应该超过12个文件。

## 2. Explicit Non-Goals

沿用用户最后收窄的要求。不做跨进程任务续跑、投递重构、重放有副作用的请求、替用户重发、全局异常分派器、全局错误码放行、全面自动恢复、服务守护进程、依赖/配置/协议/迁移变更。保留用户主动停机、空闲退出、启动失败和真正无归属的主线程致命缺陷的受控清理。只处理下列有生产入口的局部故障。真实用户仓库的锁和其他活动进程的索引永远不删。

只处理普通本地 TUI 共享故障路径。回环服务在 O/cli/tui/worker.ts:627 启动，不依赖 mDNS、DigitalOcean 登录或通知插件。三项扩展及其测试回到基线。保留真实 daemon 大输入断管覆盖，不再另加一份 AppProcess 同案；V2 私有锁碰撞改用临时仓验证，撤回相应新增测试文件改动。V2 仅保留共享索引兼容与其必需的写回前置约束。

## 3. Repository Context

|来源|约束|
|---|---|
|AGENTS.md，packages/opencode/{AGENTS.md,test/AGENTS.md,test/server/AGENTS.md,src/server/routes/instance/httpapi/AGENTS.md}|包内 Bun、Effect v4、scoped fixture、现有路由和分层；不变更 HttpApi|
|CONTEXT.md，docs/adr/README.md、0001|保留输入接纳、执行与工具结算职责；唯一 ADR 为分诊，无冲突|
|.opencode/policy/first-principles-engineering.md、templates/canonical-plan.md|单路径，门禁、逐轮完整审计、代码与测试对照固定基线|

## 4. Files and Evidence Read

下文 C=packages/core/src，O=packages/opencode/src，T=packages/tui/src；测试目录换 src 为 test。行号为基线。§15、§16 列表也是本表组成部分。

|证据|用途|类别|
|---|---|---|
|本机 opencode.log 与 daemon-native 生命周期 17:54:17 至 18:04:57；§18 独立探针|五次同一 Nikon 快照 index.lock、exit 128、EPIPE、uncaughtException 和退出；主动停机另计|observed|
|O/cli/tui/{worker,server-lock}.ts、cli/cmd/tui.ts，C/{process,cross-spawn-spawner,windows-shell-output}.ts，node_modules/@effect/platform-node-shared/dist/NodeSink.js:62-75、effect/src/internal/effect.ts:3579 及 Effect 参考树 NodeSink.ts|启动、读写管道、超时和回收所有权|observed|
|O/snapshot/index.ts、session/{processor,tools,prompt,revert,run-state}.ts；C/{git,snapshot,fs-util,effect/keyed-mutex,session/revert,session/runner/llm}.ts|索引、锁、工具、取消、撤销，V1/V2 共同目录|reachable|
|O/tool/{shell,truncate}.ts、plugin/{openai/ws,openai/ws-pool,openai/codex,digitalocean,index}.ts、effect/bridge.ts、server/{server,mdns}.ts、bus/global.ts，C/{event,util/node-http}.ts，bonjour-service/dist/{index,lib/mdns-server}.js、multicast-dns/index.js|异步事件存活期、已有错误通道、订阅者边界|reachable|
|T/context/{sync,sdk}.tsx、util/connection-error.ts、routes/session/index.tsx、component/prompt/index.tsx，O/server/routes/instance/httpapi/handlers/{session,event,global}.ts，C/session.ts|bootstrap、主动停止、重连和 prompt_async 接收语义|contracted|
|T/context/project.tsx、SDK v2 gen/client/client.gen.ts:90、O/cli/{maintenance,tui/server-lock}.ts、C/session/{projector,execution/local}.ts、location-services.ts、NodeStream.js:211、O test/lib/llm-server.ts|错误信封、恢复门禁、提交、延迟调用和真实消息探针|reachable|

## 5. Current Behavior

当前终端正常输入走 V1。T/component/prompt/index.tsx:1335 调 SDK v2 的 promptAsync，packages/sdk/js/src/v2/gen/sdk.gen.ts:4478 请求 /session/{sessionID}/prompt_async；O/server/routes/instance/httpapi/handlers/session.ts:489,543 交给 V1 SessionPrompt、SessionRevert；O/session/prompt.ts:358 → O/session/processor.ts。另一个入口 packages/protocol/src/groups/session.ts:236 是 /api/session/:sessionID/prompt。两套路由在 O/server/routes/instance/httpapi/server.ts:321–326 同时挂载，使用同一私有 Git 对象目录。SDK 世代不决定请求走哪套执行器。

复核已交付的 7278148eadd：原始 EPIPE 的共同入口为 C/cross-spawn-spawner.ts:34,186,223,260，保留已有管道修复。C/git.ts:783-832 与 O/snapshot/index.ts:396-428,491-506 各实现了一遍分批、查树和写入，且 Core 对每批立即写入。C/session.ts:528,538 → C/session/revert.ts:95,118 → C/snapshot.ts:217 → Git.tree.restore；O/session/revert.ts:44,138 → Snapshot.revert/restore。正常重做时 V1 先查询缺失凭据，再重复查询同一组目标。另查 V1 与 V2 的采集、TUI 连接及后台资源：V1 包含 info/exclude、目录与 literal 路径处理；TUI bootstrap 和页面问题请求已共享退避函数、分开取消。保留接口差异，不把独立生命周期强行合并。

TUI 的 promptAsync 在 V1 后台 fork 后返回，用户消息保存后进入处理器。副作用工具经 tools.ts:308 → processor.ts:375 的缓存基线 → Snapshot.track → Git.add → AppProcess.run → NodeSink。Git 在读取完大输入前退出，Bun 写端先 finish 后 error，此时 NodeSink 已撤监听；daemon 的进程回调在 worker.ts:429 全局停机。UI 在 dispose 事件上请求已失效端口，sync.tsx:1491 直接退出。正常 SSE 和已保存会话可重新同步。V2 的输入先持久化，捕获和收尾在 runner。两代使用相同的 snapshot/<project>/<worktree hash>，索引与锁管理却独立。V1 部分失败被当成空 hash 或旧树，写目录 defect 可阻塞执行，finalizer 再次等 patch。V2 capture 只处理 typed failure。其他 callback 边界见下表。

## 6. Supported Input Domain and Reachability

|输入|生产者和上游保证|路径和 owner|证据|
|---|---|---|---|
|提前关闭的子进程、迟到 error|Git、管道、additionalFds；exit 不保证 stream 已关闭|AppProcess → spawner|observed；附加 fd 共用 NodeSink|
|残留/活动 index.lock、大目录、Git 失败或不返回|两代 snapshot 用私有仓库，按工作树和目录过滤|Git index → tree → 工具记录|observed / reachable|
|读写错误、收尾、撤销|已有 Session scope、取消、工具归属过滤|两代 Session 和 Snapshot|reachable|
|长命令输出溢出或最终归档失败|Truncate.write 可以 die；追加流独立于命令|ShellTool|reachable，写失败注入|
|WS 完成后空闲期、握手交接|pool 保留 OPEN，活动监听被摘|openai/ws → pool|observed 隔离帧解析错误|
|维护线程回调 throw|空 listener 阻止 error/exit|维护线程 → 父级 releaseSupervisor|observed 同构 Worker|
|已有本机 TUI 启动/刷新瞬断|SSE 自有重连，首次 connected 不一定重发 bootstrap|SyncProvider|observed|

## 7. Required Invariants

|ID|验收|基线证据与既有覆盖|
|---|---|---|
|I1|局部错误不进入 daemon fatal；同 PID 健康、原 exit/stderr、下一次操作可用|§18；daemon.test.ts:1037/1058 只测进程策略|
|I2|私有索引与锁隔离，V1 辅助失败不能阻断工具和消息，V2 仅读写兼容|§5 两代共用目录|
|I3|V1 工具及文件撤销不误改、不假成功；共享 Git 写回前检查所有批次|两代现有 Git 与 V1 撤销用例|
|I4|Shell 归档、空闲连接及维护线程故障分别结算|§6 真实 TUI 入口|
|I5|瞬断保持 UI 与草稿，恢复数据；显式停机仍退出；取消不冒充成功|sync.tsx:910/1483、sdk-reconnect|
|I6|生产文件 ≤16、增删合计 ≤1200；测试文件 ≤12；不增加全局管理层，尊重提交范围|用户最新指示，固定基线 numstat|
|I7|同一套 Git 批处理，后批查树失败时前批未写，纯重做不重复查一次原树|§5、§18 真实对照|
|I8|按实际调用区分 V1 与 V2；收窄非终端路径的修改|§5 路由、§15 文件与 §18 真实会话|

## 8. First Divergence and Root Cause

|ID|首次偏离|owner 和证据|
|---|---|---|
|I1|把 pull 完成当成写端物理关闭|C/cross-spawn-spawner.ts:200,242；Bun 1.4.4 Windows 的 finish→error 无 listener；进程级日志不能结算悬空回调|
|I2/3|共享可遗留锁的写索引；失败未中止建树；无限等辅助操作；把缺失基线或查询错误用于恢复|O/snapshot:146,243,352,443，C/git:429,534；§18|
|I4|资源实际寿命大于 error listener；线程空处理器吞事故|§6 对应生产者|
|I5|可恢复连接错误与配置等致命错误共用 bootstrap 退出|T/context/sync:1483，sdk:119/183 已有 URL 发现|

## 9. Responsibility and Seam

|责任|所属接口、原因和边界|
|---|---|
|管道与连接|创建者能确认 close、原始退出与当前 socket；进程回调没有这些信息|
|快照|两代快照共用磁盘对象，只有此处能限定私有索引和有效结果；通用 Git 不能接管用户锁|
|消费|processor 和 revert 分别知道哪些元数据可缺失、哪些文件操作必须停止；权限、工具本体不吞错|
|事件与 UI|重取初始数据由 Sync 管理，SDK 继续拥有 SSE 与端口|

## 10. Single Approved Primary-Path Design

1. **P 管道**：在现有 spawner 创建输入 Sink 时给 stdin 及附加输入流安装随流至 close 的本地 error listener，独立于 NodeSink 的临时监听；主动写入仍由 NodeSink 报 typed error，迟到错误只属于已关闭的管道，子进程真实非零结果和 stderr 保持；输出 tap 同样在订阅前和销毁期间保留 error 接收者，保留 NodeStream 的错误传播。避免对每次 write 叠加 listener。进程 exit 和 output drain 的时序、特殊 Windows host 不变。禁止按错误字符串在 process 上忽略异常。 输出 tap 在源已有 errored 时也须中继；用每个 tap 的失败信号与消费绑定（含已失败再订阅），或在既有 NodeStream 订阅边界同步检查和交付已发生的 errored；保证失败先到或订阅先到均为有界 typed failure，不能只加空监听。
2. **G 索引**：在 C/git.ts 内与现有 preview 机制相邻提供两代复用的快照索引作用域，以已有 C/util/flock.ts:327-374 Flock 对同一私有 gitdir 的同级专用锁目录、固定用途 key（含 gitdir basename）串行两代及独立 run/debug 进程（O/cli/cmd/run.ts:944、debug/snapshot.ts:13）。从仓库初始化、当前代读取、共享 exclude 写入到发布、实际写回、GC 与退役均持有同一租约；只在最外层获取一次，内部 Git 原有锁不递归获取 Flock。复用心跳、stale 回收和令牌释放，显式短获取预算（至多 5s，避免不可中断 acquire 耗尽操作预算），用 scoped acquireRelease 保证退出释放，释放错误诊断不得覆盖已完成写回。竞争超时仅本次操作失败，禁止并发绕过。每次操作用 UUID 临时 GIT_INDEX_FILE；在初始化种子准备好后复制上一次成功的私有索引缓存，首次使用原 snapshot/index 为种子，空仓允许缺失。用 Effect 显式作用域提供目录限定的索引环境，仅同一快照 gitdir 命令读取；源仓 check-ignore、普通 Git 和已有 preview 自身的临时索引不受覆盖。每代索引用 UUID 命名，快照目录中一个 current 文件仅存 UUID（严格校验再拼固定前后缀路径；缺失才读旧种子）。同一提交原语以临时标识文件原子 rename 到 current；在互斥内，更新、发布标志与清理不可被取消分割。仅对瞬态共享冲突在短期限内重试同一次 rename（参见 server-lock:269），不重做文件操作。采集、比较成功后才切换；显式 restore/revert/checkout 在任何文件修改前先发布同内容副本作为活动索引，随后 Git 直接在此代上原生更新，写回后无二次发布。发布失败时仍是旧索引且尚未改用户文件。操作终结先等进程退出，再清本次未发布代、临时标识和伴生锁；提交成功仅退役自己读到的前一个 UUID 代（保留旧 index，绝不删未知锁），清理失败仅诊断，不影响权威指针。仅跳过不属于本次的旧锁，不扫描删除其他文件。复用原对象库、范围、literal 路径、排除规则、2 MiB 限制、已有树 ID；不复制工作树。只读 diffFull 无需临时索引；定时 gc 在同一互斥下明确以权威缓存（未发布时旧种子）设置 GIT_INDEX_FILE，保护当前对象。已跟踪大文件的恢复状态随 Git 自身成功提交，后续从该代继承。V1 track/patch/diff/revert/restore 与 V2 capture/preview 中 capture 部分/restore/checkout 走此路径；普通 Git.index.refresh/用户仓库走原语义。
3. **G 失败处理**：V1 检查列表、check-ignore、drop、stage、write-tree、patch/diff 状态，check-ignore 允许 0/1；V2 同样不把 ignore 查询失败视为全放行。任何失败在发布索引前中止。可选 capture/patch/diff/diffFull、V2 files、预览、gc 及文件恢复的等锁阶段各设 30s 操作预算（覆盖大目录正常耗时，已有现场工具 18s）；在可中断的子操作内执行，即使上层 cleanup 不可中断也能超时；Git 取消复用 spawn scope，设置有限 forceKillAfter，避免常驻子进程。明确保留外部中断。采集失败仅日志和现有“无快照”结果；不输出有效哈希、伪造 patch 或替代成功；V1 公有 patch 无可选返回时沿用空文件列表，失败不提交 patch。显式文件写回/恢复持锁后每个 Git 也有进程预算，互斥限时从排队开始，不能因排队在写到一半时给整个批次做超时；V1 diff 的超时和失败均在辅助边界内结算，保留恢复清单并释放 reverting，失败向原调用链报告，不能用自动重做覆盖用户改动。无需主动重放工具。 V1 取消 Git 执行错误合成 code=1；改用可区分的执行失败，只有真正退出 1 的 check-ignore 能表示无忽略项。V2 refresh 复用既有 ignored 的 0/1 判断；失败终止。V2 只接入共用私有索引：保留原 V2 仓库发现、作用域、比较及 checkout 业务，操作在同一 Git.snapshotLock 范围内，先初始化仓库再绑定私有索引，使用共享 Git 分批实现，不额外改通用 Git 的 discover 或公共运行器。保留 V1 既有 Git 超时；V2 由操作限时和私有索引命令范围负责，不给非快照 Git 添加环境开关。
4. **S 任务**：在 V1 仅对有效基线标记 active；收尾采集失败清 active 与失效基线避免跨步归因及 cleanup 重复等；错误流跳过 step-finish 仍可 rescue；不包裹权限、实际工具或持久化。V2 保留现有 cached、publication 内部串行及 authority 顺序，等待由 G 在源处限时并结算，不增加另一个并发写入口。V1 用户撤销真要改文件时若无法保存原始快照，停止本次文件撤销并归还原 guard，不执行破坏性动作或伪造成功；恢复失败不清撤销标记；只有 ls-tree 成功证实缺失才能删除，使用 literal 与 NUL 输出处理批量路径；单文件、批量一致。原接口 typed failure 或 Effect defect 由既有请求边界结算，不新增 HTTP 合同。 V1 写回前验证原始树；成功写回后 snap.diff 只是可选信息，失败省略 diff，保留 snapshot 和 revertedPaths 并持久化，不让辅助索引发布失败抹掉恢复依据。
- C/session/revert.ts 在存在真实文件写回时，采集原树不可用或预览失败均不得写入；复用 snapshot.preview 的可选基线和既有范围，传递已撤销路径，核对新路径缺失是否真实缺失。先取得准确的路径和差异再 restore，之后直接保存 Staged，无事后采集窗口。clear 使用原有文件集。C/git.ts 保留 prepareRestore 与 verifyMissing 共用，V2 不再改调度、权限或存储协议。
- V2 预览使用 Git index 的原生语义：ls-tree 返回 040000 的目录本身不作为 cacheinfo 文件，子路径按已有顺序处理，文件与目录互换使用 update-index --add --replace。只写临时预览索引，不另建恢复算法。
- V1 直接在原 step-finish 的发布点核对基线，与异常收尾共用 pendingSnapshot；成功或失败均消费本步 active，纯模型步骤不覆盖前一步有效基线。

V1 精确恢复收敛为一次计算、一次写回。SessionRevert 只提供本轮已授权 Patch 和原始 snapshot、上次 revertedPaths，消费返回的恢复 ID。首次按原有 track 获取原树，失败在写入前终止；旧记录无路径字段时保留目录 checkout 兼容，明确空列表不写。Snapshot.revert 内部接收原记录所需字段，返回可恢复的 Git 对象 ID；restore 复用相同操作，等价于目标 Patch 为空。直接只传 Patch 的调用仍使用本来的逐路径撤销语义。

- 在同一现有互斥内，用一份按路径去重的最终文件表代替先还原上一次、再跑本轮。新目标取最早被授权的 Patch；仅上轮涉及的路径指向原始树。验证本轮及既有记录的全部相关树条目、准备各批操作后才开始写文件，不逐批边查边写。沿用 literal、NUL、相邻同树且无父子冲突、每批 100 条和原来的取消/错误出口。目录兼容的 checkout 也在本轮检查通过之后执行。不同路径不增加第二套执行器。恢复失败保留原记录和原有会话释放逻辑。
- C/git.ts 的 prepareRestore 是两代唯一的分批、literal 查树与有序写回实现。接收相对路径到树的只读映射，以及调用者已有的 Git 执行、删除操作；按上述规则先读完各批，返回缺失路径和延迟写回的 Effect，不在检查中写文件。V2 在原 locked 中预检后执行一次；保留原 repositoryOperation、OperationError、recursive 删除语义。V1 仍由原 checked 带 core.longpaths/symlinks 和工作目录、普通文件 remove、原有互斥与撤销凭据负责。V1 原树只准备一次：纯重做直接消费核对过缺项的原树结果，切换边界才另查合并后的目标。旧记录目录 checkout 仍只在完成必要预检之后运行。禁止第二份查询/写回实现、跨请求缓存、额外锁与补偿性重做。预检仅保证查树失败时不产生先前批次的磁盘写入，不承诺多文件 checkout 具备文件系统事务性。
- O/snapshot/index.ts 在 Git 输出转绝对路径、恢复相对路径时及 O/session/revert.ts 在声明路径比较时只转换 path.sep。Git 已返回的 POSIX 反斜杠是文件名，不作分隔符。Git 查询、checkout 保留 literal。
- 原始树缺项只说明未收录。首次涉及的缺项用 lstat 检查路径本身，只有 ENOENT 是实际缺失，其他结果在写入前中止；上次已经撤销的路径必须按已保存的原始状态判断。仅当确有删除需重做时，使用快照私有对象库中的原生 Git commit-tree 将排序后的缺失相对路径列表（单一 JSON 数组，经 stdin）绑定到原树，仍仅保存 Git ID，命令局部指定身份，不建 ref、不改用户 Git 或配置。无缺项沿用原树。读取时，只对上次路径中树缺项核对原对象的缺失记录，按整个集合匹配，旧 tree 无此依据则在首次写回前停止，保留撤销标志；不通过 diff、忽略规则或当前磁盘反推。更新撤销范围只保留本次范围的事实，复用不变的凭据。私有对象和快照共用原 GC 期限。对原路径集合的校验不依赖读取次序。正常重做不重放工具。

5. **A 输出**：ShellTool 的首写、追加、最终归档共用同一归档状态。追加创建起到 close 保持错误监听；异常停止该归档、清路径、释放资源，继续有界窗口收集和命令，不能再将部分输出冒充完整文件或反复首写。成功保留现有内容、退出码和提示；失败仍按实际截断标记，记录本地诊断，不重跑命令、不吞命令失败或中断。
6. **W 连接**：OpenAI WebSocket 从创建起持有一个全寿命错误处理，失效即关闭该 socket，池按现有 OPEN 检查弃用；连接/请求临时监听仍负责当前请求结算、失败计数与取消。移除重复的空 listener，不能破坏注入 socket 的终止处理。成功连接仍复用。无新增 HTTP 回退。
7. **E 线程**：维护 Worker 移除空未捕获处理器，让真实线程错误落入已有父级 error/exit 释放预约、租约和任务；主进程只在资源闭包可用时注册真实 handler，补充错误 code、stack 并保留 rejection 非致命与真实未知异常受控关闭，避免空处理器窗口。保留 Heap 启动和用户主动停机。 真实启动恢复在 runMaintenance 的 ready 前拒绝时，等本次线程 exit、父侧 gate.releaseSupervisor、已有 token 限定的 lease 清理和 reconcile 全部结束后再判断；保存对应清理结果，不能用日志后的 fulfilled 判断成功。仅已完成清理且任务记录复查为 interrupted/terminal 的普通任务失败允许继续启动，保留本地诊断；主库打开、busy/lease/validation、记录损坏/冲突、清理失败及无法确定所有权仍按原启动门禁。正常首次 ready 无需等任务全结束，控制端手动 start/resume 保持原始失败反馈。
8. **U 界面**：SyncProvider 对本地 daemon 可恢复的传输错误保留现有 UI，利用 SDK 的 SSE 发现、重绑和 server.connected 重取；仅当 bootstrap 仍失败且 SSE 未重发时安排一个可取消的重试（1 秒起，退避到 5 秒，成功/新连接/卸载/主动停机撤销；避免旧失败重排或旧成功取消新失败）。覆盖首启、dispose 刷新与重连，保留非连接错误、显式 fatal:false、主动 daemon-stop 的语义。只重取只读状态，不重发 prompt/command；现有发送错误保留草稿。 本地以 SDKProvider 是否收到 reconnect 回调区分，显式暴露布尔能力，不猜 URL。所有参与本地 bootstrap 的关键权威读取（项目、路径、会话列表、状态、待审批/提问、命令及各工具元数据）在写 store 前对 SDK 的传输错误信封和 rejection 做同样识别，不能提交空表；包括当前会话 scoped question 及子会话，重试走原有版本与 live 变更合并。项目 workspace 辅助读取同样保留旧值，其他调用方不引入未处理拒绝。原可选功能的非传输失败、attach 行为不改。 scoped 的 refreshQuestionRequests 自己捕获传输错误并单独退避重取同一 sessionID，不依赖 bootstrap 失败或新的 SSE。复用既有 version/route 守卫，换页、更新请求、成功、卸载、主动停机作废旧重试，保持全局和当前问题桶归属。

## 11. Secondary and Replacement Path Inventory

|路径|类型|成功语义/占比|处置|
|---|---|---|---|
|P/G/S/A/W/E/U 各自资源操作|primary-contract branch|各接口 100%|保留唯一 owner；G 替换固定索引|
|无可用快照、不可用归档、本次授权失败、瞬断后重取|同一契约的失败/生命周期分支|不产生替代成功，0%|资源失败有界结算，业务本身必须真正完成|
|既有 preview、用户 Git、取消与显式停机、未知主线程 fatal、WS 既有 HTTP 分支|现有兼容/透传|无新增成功路径|保持|
|日志、测试注入|diagnostic|新增诊断预计 1/20 以内（5%，低于 10%）|不得驱动恢复判断|
|全局吞异常、复制工作树、双写消息、删其他进程锁|forbidden fallback|0%|拒绝|

## 12. Workaround Deletion and Replacement

|旧处理|原因|删除/替换|
|---|---|---|
|固定可写 index、V1 单独锁|缓存扫描|G 以私有事务和共同互斥替换，保留旧种子只读|
|空异常处理器、等收尾再装归档 listener|避免无处理异常|P/E/A 让资源承担整个生命周期|
|忽略失败后继续建树、断连退出|假定辅助资源始终可用|G/S/U 明确失败状态并只恢复所属工作|

## 13. Forward Traceability

|要求|生产路径/文件组（§15）|行为验证（§16）|
|---|---|---|
|I1|Git → P → E worker|P，E，独立 daemon 对照|
|I2|两代 snapshot G → S|G 锁和后续成功、S 工具/新消息|
|I3|G 共享 Git 写回、S V1 撤销|G restore、V1 缺失依据不写回|
|I4|A、W、E|归档、连接和维护注入|
|I5|U + 已有 SDK 与 prompt|U 初始/刷新与既有 reconnect、发送测试|
|I6|全部|§18 路径、numstat、独立审计|
|I7|C/git.ts 与 O/snapshot/index.ts|§18 真实坏树、重做跟踪及原两代恢复测试|
|I8|O/session/processor.ts 原收尾位置，C/snapshot.ts 共享索引兼容|V1 工具竞争和 daemon 两轮消息，V2 Git、快照及会话回归|
|I3/7|两代新路径缺项、V1 路径转换|§18 重建文件与 POSIX 对照|

## 14. Reverse Traceability

|概念|依据|现有能力缺口|
|---|---|---|
|P 伴随流的 listener|I1 late error|NodeSink 监听随 pull 而非 close 结束|
|G 共用锁、独立索引、成功缓存和有界操作|I2/3|现有 preview 仅处理预览，固定索引可阻断两代，原进程锁不能协调 CLI 与 daemon，单次 Git 无总期限|
|共同的 Git 预检与按序写回|I3/7|原两代执行时机已出现差异；直接复用 V2 的删除权限会扩大 V1 删除范围。|
|V1 原树缺项判断及 path.sep|I3/7|树缺项不能证明删除，POSIX 合法名称不能折叠到兄弟文件|
|S 基线有效性和撤销前置条件|I2/3|缺失基线继续变更会失去恢复依据|
|V2 私有索引兼容|I3/8|独立入口仍共享物理目录，不另行改变 V2 会话语义|
|V1 同一份写回清单、真实缺项凭据|I3；实现 B-09/12/13|先还原会提前改变文件；相同树可同时代表缺失或被忽略，旧记录无权删除。只用快照私有 Git 对象，不新建持久层。|
|A 归档失败态|I4|仅空路径会误重试和宣传残缺文件|
|W 生命周期、E 线程退出|I1/4|资源寿命超出请求、线程退出需要归还许可|
|U 单轮重试|I5|SSE 可持续健康但独立 bootstrap GET 失败|

## 15. File-Level Change Plan

|组|生产文件（除标明新增均修改）|职责|预计增删|
|---|---|---|---|
|P|C/cross-spawn-spawner.ts|输入及 tap 寿命|64|
|G|C/git.ts、C/snapshot.ts|共享锁与索引、写回和兼容入口|240+46|
|G|O/snapshot/index.ts|V1 事务、失败、超时、准确恢复|399|
|S|O/session/processor.ts|步骤和终态|16|
|S|O/session/revert.ts、C/session/revert.ts|两代写回前核对恢复依据|45|
|A|O/tool/shell.ts|归档|95|
|W|O/plugin/openai/ws.ts|连接寿命|23|
|E|O/cli/tui/worker.ts|维护线程与主进程区分|68|
|U|T/context/{sync,sdk,project}.tsx|传输错误恢复、SDK 能力、状态提交|199|

## 16. TDD Behavior Slices

按组逐项先红后绿；公开入口，不验证私有结构。基线已绿的行为只做已有回归/临时验证，不添加仅对中间方案变红的断言。既有 test fixture 可补足事件注入。以下为包内 test 路径。

|序|公开入口/测试文件|基线红 → 绿及保护|
|---|---|---|
|P|O/cli/tui/daemon.test.ts 与原有 C/process/process.test.ts|大 stdin 子进程早退；同 PID 继续服务、保留 128 和 stderr。撤回额外进程测试，使用真实 daemon 用例覆盖同一场景。|
|P|C/effect/cross-spawn-spawner.test.ts|通过隔离的真实 stream 注入订阅前错误，读取应失败而非超时，可再执行命令|
|G|C/snapshot.test.ts（原有回归）、O/snapshot/snapshot.test.ts|真实隔离快照锁前后变更、patch 与恢复、不可写或 Git 故障、下一次有效；验证用户索引隔离，C/git.test.ts 回归|
|G|C/git.test.ts|同一次调用中后批树无效，第一文件保留用户改动。|
|G/S|O/snapshot/snapshot.test.ts 真实 patch → revert|§18 POSIX 路径隔离|
|G|同上及 C/git.test.ts|GC 时仅新索引持有的 blob 仍可用；模拟 check-ignore 启动失败和真实 1；通过受控 AppProcess/Effect 时钟或真实超时验证持锁 Git 不返回、等待者超时、取消后可再取得锁与正确捕获|
|G/S|两代快照和撤销用例|已跟踪大文件删除→新快照→恢复→再采集仍可见，先在隔离实验验证基线正常行为；V1 故障注入 diff 不返回，超时后保留恢复依据并验证 Session guard 释放、下一消息可接收| 发布失败、瞬态后恢复以及正常跟踪属于隔离对照，避免新增仅测试中间方案的断言。
|S|O/session/{processor-effect,snapshot-tool-race,revert-compact}.test.ts，C/{session-revert,session-runner}.test.ts|故障期间工具终态、后续输入与发布、缺失基线不执行文件撤销；正常 race、取消、恢复不丢|
|S|O/session/revert-compact.test.ts、O/snapshot/snapshot.test.ts|真实删除的 redo 精确恢复及兄弟文件不变；旧记录、连续撤销及链接检查按 §18 对照|
|S|§18 同 daemon 消息脚本，C/session-revert.test.ts、session-projector.test.ts|V1 可选 diff 不可用可恢复；真实 V2 stage/clear 验证恢复清单及写后 capture 缺失，更新两处既有替身|
|A|O/tool/shell.test.ts|隔离归档失败，命令仍返回真实输出和退出码且无虚假路径；迟到错误用隔离进程注入|
|W|O/plugin/openai-ws.test.ts|本地 WS 响应完成后出错，旧池裸露 → 下一请求新连接|
|E|O/cli/tui/daemon.test.ts:561 的维护 worker 注入缝|隔离临时 DB、interrupted 任务，实际 worker 的首次 checkpoint 前在 FS 注入失败和异步抛错，等待 supervisor 回收再对同 daemon 发会话请求；已有成功握手与 lease 冲突测试保持|
|U|T/cli/cmd/tui/sync.test.tsx 和 sync-fixture.tsx（需要时）、context/sdk-reconnect.test.tsx 回归|一次真实连接错误无退出，后续读取能 complete，显式停机保持|
|U|同上，fixture 传 reconnect 能力|实际 SDK 未抛出的 permission.list 断连不清旧审批，下一轮可见新审批；session.list、全局读取成功但单个子会话提问失败后无需 SSE 自动恢复；显式停止覆盖|

## 17. Comments

仅解释 Bun finish 后写错、快照目录所有权、必要的异步取消/外部库约束；使用中文，不写任务历史。

## 18. Verification

Windows Bun 1.4.4 / Git 2.56.1。阶段一执行的内存脚本 `bun -e`（packages/opencode，临时根 D:\Temp\opencode）使用与 cli/tui/daemon.test.ts:332 相同的隔离环境和 worker import，等待真实端口 /global/health 200 后通过 stdin 触发 AppProcess.run，临时 git init、空 .git/index.lock，给 git add --all --sparse --pathspec-from-file=- --pathspec-file-nul 写入 65536 个 NUL 结尾的 :(top,literal)probe.txt（1572864 B），再运行 git --version 并 ping。基线从 200 到 ECONNREFUSED、EPIPE、uncaughtException、exit 1；仅实验进程创建时给 stdin 加至 close 的 listener 后 200→200、128/锁错误、后续 0。保留同一脚本复验，P 测试提供持久入口。

其余隔离对照：旧索引持续锁定 128 时两个 GIT_INDEX_FILE 用 update-index + write-tree 得到同一有效树；4MiB stdin 对照 6/6 逃逸→0/6；Effect.callback 全局吞错不能释放 permit、局部结算可释放；有 message listener 的内存 Worker 丢空监听后父级收到 error、exit 1 并继续；有空监听 400ms 后仍无终态。对照不代表成品测试。现场和上文为复现范围，不向真实用户会话注入故障。 验证显式 GIT_INDEX_FILE 下 gc --prune=now 后 cat-file blob 与 write-tree 均成功。下面同进程真实 HTTP 消息脚本（packages/opencode；仅新建临时小型 git 仓库，所有写入限于夹具）在基线第一轮 MessageAbortedError、tool 未完成、下一请求 ECONNRESET、EPIPE、模型请求 1 次；无锁对照及只在隔离 daemon 设置私有索引种子路径、旧锁保留的对照均 tool completed、第二轮 stop/next ok、健康 true、模型请求 3 次。曾尝试进程内替换 spawn 参数的探针，在建会话前 500，已弃用；该方案不进入产品。此脚本为独立原始验收入口，另由 daemon.test.ts 复验 P。 在缓存夹具用 2100000 字节已跟踪文件生成树后删除，复制当前索引，第一次 marker rename 到不存在的父目录返回 ENOENT，旧标识仍为 1 且文件未写；随后成功发布 2，单次 checkout，再复制代 3 得到 ls-files=large、树与原树相同、文件长度 2100000。此为提交顺序验证，不将 ENOENT 纳入重试。 两个真实 Bun 进程使用同一临时目录、同 key Flock，持有时第二个 500ms 等待超时（探针退出 7），释放后同一命令成功退出 0。实现后用 C/Snapshot 隔离夹具复验两个进程竞争及再次可用。

```powershell
if (-not (Test-Path -LiteralPath "D:\Temp\opencode")) { throw "missing scratch" }
$env:TEMP="D:\Temp\opencode"
$env:TMP=$env:TEMP
bun -e 'import {tmpdir} from "../core/test/fixture/tmpdir";
import path from "node:path";
import {pathToFileURL} from "node:url";
await using temp=await tmpdir();
const dir=temp.path;
const lock=path.join(dir,"tui-server.json");
const env={...process.env,OPENCODE_DB:path.join(dir,"opencode.db"),OPENCODE_PURE:"1",OPENCODE_DISABLE_AUTOUPDATE:"1",OPENCODE_DISABLE_MODELS_FETCH:"1",OPENCODE_DAEMON_LAUNCHER_PID:"",OPENCODE_PROCESS_ROLE:"worker",OPENCODE_DAEMON_STARTUP_IDLE_TIMEOUT_MS:"60000",OPENCODE_LOCK_PATH:lock,OPENCODE_EXTERNAL_NETWORK:"",OPENCODE_SERVER_USERNAME:"probe",OPENCODE_SERVER_PASSWORD:"probe",OPENCODE_TEST_HOME:path.join(dir,"home"),...Object.fromEntries(["DATA","CACHE","CONFIG","STATE"].map(x=>["XDG_"+x+"_HOME",path.join(dir,x)]))};
delete env.OPENCODE_CONFIG;
delete env.OPENCODE_CONFIG_DIR;
delete env.OPENCODE_CONFIG_CONTENT;

import {Effect} from "effect";
import {TestLLMServer} from "./test/lib/llm-server";
import {Hash} from "@opencode-ai/core/util/hash";
import {spawnSync} from "node:child_process";

const repo=path.join(dir,"work");
const git=(args,cwd=dir,input)=>{const r=spawnSync("git",args,{cwd,env,input,windowsHide:true,encoding:"utf8"});
if(r.status!==0)throw Error(r.stderr.slice(0,180));
return r.stdout.trim()};
git(["init","-q",repo]);
git(["-c","user.name=test","-c","user.email=test@example.org","commit","-q","--allow-empty","-m","init"],repo);

const check=async(llm)=>{env.OPENCODE_CONFIG_CONTENT=JSON.stringify({model:"test/test-model",small_model:"test/test-model",enabled_providers:["test"],permission:"allow",provider:{test:{name:"Test",id:"test",env:[],npm:"@ai-sdk/openai-compatible",models:{"test-model":{id:"test-model",name:"Test Model",attachment:false,reasoning:false,temperature:false,tool_call:true,release_date:"2025-01-01",limit:{context:100000,output:10000},cost:{input:0,output:0},options:{}}},options:{apiKey:"test-key",baseURL:llm.url}}}});

const script=`await import(${JSON.stringify(pathToFileURL(path.resolve("src/cli/tui/worker.ts")).href)});
console.log("READY")`;

const p=Bun.spawn([process.execPath,"-e",script],{env,stdin:"pipe",stdout:"pipe",stderr:"pipe",windowsHide:true});
let out="";
const reader=(async()=>{for await(const t of p.stdout.pipeThrough(new TextDecoderStream()))out+=t})();
const err=new Response(p.stderr).text();
try{for(let n=0;
n<300&&p.exitCode===null&&!out.includes("READY");
n++)await Bun.sleep(100);
const owner=await Bun.file(lock).json();
if(owner.pid!==p.pid)throw Error("wrong owner");
const http=async(route,body)=>{const res=await fetch("http://127.0.0.1:"+owner.port+route+"?directory="+encodeURIComponent(repo),{headers:{authorization:"Basic "+btoa("probe:probe"),"content-type":"application/json"},method:body?"POST":"GET",body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(36000)});
const str=await res.text();
if(!res.ok)throw Error(res.status+" "+str.slice(0,220));
return str?JSON.parse(str):null};
const session=await http("/session",{title:"probe",permission:[{permission:"*",pattern:"*",action:"allow"}]});
const project=await http("/project/current");
const idx=path.join(env.XDG_DATA_HOME,"opencode","snapshot",project.id,Hash.fast(project.worktree));
console.log("repo",session.directory===repo,project.worktree===repo,session.projectID===project.id);
git(["init","--bare","-q",idx]);
const blob=git(["--git-dir",idx,"hash-object","-w","--stdin"],repo,"probe");
git(["--git-dir",idx,"--work-tree",repo,"update-index","--index-info"],repo,Array.from({length:1600},(_,i)=>"100644 "+blob+"\t"+"d".repeat(112)+i+".txt\n").join(""));
await Bun.write(path.join(idx,"index.lock"),"");
const msg=text=>http("/session/"+session.id+"/message",{agent:"build",model:{providerID:"test",modelID:"test-model"},parts:[{type:"text",text}]});
const r1=await msg("create the file");
console.log("first",r1.info?.finish,r1.info?.error?.name,r1.parts.map(x=>x.type));
const r2=await msg("next");
const all=await http("/session/"+session.id+"/message");
const tool=all.flatMap(m=>m.parts).find(p=>p.type==="tool");
console.log("result",tool?.state?.status,r2.info?.finish,(await http("/global/health")).healthy,all.length);
if(tool?.state?.status!=="completed"||!r2.parts.some(t=>t.text==="next ok")||await Bun.file(path.join(repo,"probe.txt")).text()!=="done")process.exitCode=2} catch(e){console.log(e.message.slice(0,200));
process.exitCode=1}finally{await Bun.sleep(200);
if(p.exitCode===null)p.kill();
await p.exited;
await reader;
console.log("trace",out.split("\n").filter(x=>/uncaughtException|EPIPE|exception|fatal/.test(x)).slice(-6),(await err).slice(-300))}};

await Effect.runPromise(Effect.gen(function*(){const llm=yield* TestLLMServer;
yield* llm.tool("write",{filePath:path.join(repo,"probe.txt"),content:"done"});
yield* llm.text("finished");
yield* llm.text("next ok");
yield* Effect.promise(()=>check(llm));
console.log("hits",yield* llm.calls)}).pipe(Effect.provide(TestLLMServer.layer)))'
```

|工作目录|命令|验收|
|---|---|---|
|packages/core|`bun test ./test/process/process.test.ts ./test/effect/cross-spawn-spawner.test.ts`；`bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts`|P/G/S|
|packages/opencode|`bun test ./test/cli/tui/daemon.test.ts`；`bun test ./test/snapshot/snapshot.test.ts ./test/session/snapshot-tool-race.test.ts ./test/session/processor-effect.test.ts ./test/session/revert-compact.test.ts`|P/E/G/S|
|packages/opencode|`bun test ./test/tool/shell.test.ts`；`bun test ./test/plugin/openai-ws.test.ts`；`bun test ./test/plugin/trigger.test.ts`|A/W/E，独立进程|
|packages/tui|`bun test ./test/cli/cmd/tui/sync.test.tsx ./test/context/sdk-reconnect.test.tsx ./test/cli/cmd/tui/prompt-submit-transport.test.tsx`|U 与发送|
|三包各自|`bun typecheck`|类型|
|根目录|`git diff --check 81b6d24d7b5efd7af7afb1d033dc833832ab9552 -- <任务路径>`、`git diff --numstat 81b6d24d7b5efd7af7afb1d033dc833832ab9552 -- <生产路径>`（包括新文件）|I6|

### V1 恢复依据对照（2026-12-21）

同一个临时仓的 a.txt 在文件缺失、存在但忽略、指向空目标且忽略时，write-tree 均为 004a633450a096ac3aae6da35a093c23313105a3。仅用树 ID 和绝对路径无法区分这三种状态。私有临时仓验证 Git commit-tree、ls-tree、diff --cached、log --no-walk -1 --format=%B 和再次从 ^{tree} 取原树，原树相同，非 ASCII 文件名精确保留。V1 的 snapshot 在 O/session/session.ts:156、C/v1/session.ts:68、packages/schema/src/revert.ts:16 都是 opaque string，使用方为 O/session/revert.ts 的再次撤销与 unrevert；TUI 的 redo 根据消息边界会走任一入口。保留同一 Git tree-ish、表结构和路径字段，避免引入独立文件或跨存储同步。

隔离 Bun 夹具复用 O/test/session/revert-compact.test.ts 的真实服务与临时仓。旧树缺项且文件存在，R5 redo 返回成功并误删；先撤 b、再撤被忽略的 a，R5 拒绝时 b 已从 b0 改回 after；第二批无效树时 a 已被写回。原生 Windows Bun 此轮对失效链接实际拒绝并保留了链接；跨平台的 access 会跟随链接，改用路径条目语义。复验以上情况及真实删除、连续删除撤销及重做，确认无额外文件写回，旧记录失败仍保留。仅中间实现回归的测试不进仓。原选择性删除断言移到实际 V1 撤销和重做入口，按固定基线先红再绿。

### 共享恢复路径对照

在 packages/core 使用 D:/Temp/opencode 作为 TEMP/TMP，`bun test D:/Temp/opencode/ponytail-297a-git.test.ts --timeout 90000`，以及 `bun --config=D:/Temp/opencode/ponytail-297a-base.toml test D:/Temp/opencode/ponytail-297a-git.test.ts --timeout 90000`。后者沿用 §23 的固定 R1 内存源码加载器。真实 Git 仓第一个目标有效、第二个目标指向不存在的树，两版各跑两次均 exit 1：Git 返回 restore 失败，但首文件期望 user edit、实际 before。验证后把这个断言保留在 C/test/git.test.ts；验收是错误可见且文件未改。在 packages/opencode 执行 `bun test D:/Temp/opencode/ponytail-297a-redo.test.ts --timeout 90000 -t "^deleted$"`，临时仓 GIT_TRACE2_EVENT 记录同一重做两次 ls-tree，两次均复现。目标一次并保持删除及兄弟文件的内容断言，调用次数不进永久测试。复跑原 §18/§23 两代 Git、会话、文件目录互换、工具与 daemon 场景，以及类型、Guard 和路径预算。

packages/core 下 bun test D:/Temp/opencode/ponytail-297a-v2.test.ts --timeout 90000：真实 Session、Git、内存投影，文件由工具删除，用户同名重建并忽略，历史提交 7278148eadd stage + clear 两次复现 present false，固定 R1 内存加载器 present true。本次兼容要求写前失败、文件保留，无错误的撤销记录；另验真实删除及连续边界切换。仅本次中间回归不入库。WSL Ubuntu 执行 wsl --exec python3 /mnt/d/Temp/opencode/ponytail-297a-path.py，真实 Git -z 返回 dir\\file.txt，旧转换指向另一文件 dir/file.txt；literal 恢复对照得到 before / sibling。Windows 无原生该文件名，另用 path.posix/win32 比较。

B-16 以 O/test/snapshot/snapshot.test.ts 现有非 Windows 真实临时仓为准：在同一仓同时创建字面名 dir\\file.txt 和子目录 dir/file.txt，capture 后只改前者，调用 Snapshot.patch，再对后者写入独立用户编辑，Snapshot.revert(patch)。直接断言字面名出现在 patch 且唯一、原内容已恢复、后者仍为用户编辑，期望路径不用 fwd。固定 R1 的非 NUL 输出无法正确保留反斜杠，当前提交则折叠成斜杠。包内执行 bun test ./test/snapshot/snapshot.test.ts -t "literal backslash"。Windows 无法创建此文件名且 WSL 没有 Bun；平台用例如实记为未执行，并在 Windows 追加隔离对照：对真实 V1 Snapshot.patch 和 revert 仅提供 POSIX 风格的路径环境与可观测 Git 文件输入，验证前后转换均保留字面名。WSL 原生 Git 验证仅是辅助，不替代生产入口。

packages/core 下 `bun test D:/Temp/opencode/scope-298fc-v2.test.ts --timeout 90000`：真实临时仓两次产生 foo、foo/bar，R1 通过，候选旧预览误报 appears as both a file and as a directory。在同一夹具前置 --preload D:/Temp/opencode/scope-298fc-v2-preload.ts 仅内存替换目录条目处理及 --replace，真实 stage → 再次 stage → clear 两项内容断言通过。修正后直接复验，隔离脚本不进入仓库。

### 当前路由及精简验收

以 §5 调用链与 §18 原始消息探针共同验证。隔离脚本本次得到 write completed、第二轮 stop、3 次请求、空异常追踪；在 packages/opencode 运行 `bun test ./test/cli/tui/daemon.test.ts -t "daemon serves the next request after Git rejects a large pathspec" --timeout 90000` 得 1 通过、3 断言。packages/core 的后批坏树临时测试在 R1 内存源码复现 expected user edit / received before，当前 2 断言通过。按 §18 包目录命令执行八组、三包类型、Guard 和 git diff --check。最终以 git diff --numstat 81b6d24d7b5efd7af7afb1d033dc833832ab9552 -- <§15 生产路径> 累加前两列；先核对 HEAD 到原基线的任务路径差异为空，确认旧提交撤回且无关暂存对象不动。

## 19. Diff Budget

按固定 R1 基线，预计 13 个生产文件 1195 行增删、12 个测试，并仅保留一份方案。硬限生产 1200 行、16 文件，测试 12 文件。保留测试：packages/core/test/effect/cross-spawn-spawner.test.ts、packages/core/test/git.test.ts、packages/core/test/session-projector.test.ts、packages/core/test/session-revert.test.ts、packages/opencode/test/cli/tui/daemon.test.ts、packages/opencode/test/plugin/openai-ws.test.ts、packages/opencode/test/session/revert-compact.test.ts、packages/opencode/test/session/snapshot-tool-race.test.ts、packages/opencode/test/snapshot/snapshot.test.ts、packages/opencode/test/tool/shell.test.ts、packages/tui/test/cli/cmd/tui/sync-fixture.tsx、packages/tui/test/cli/cmd/tui/sync.test.tsx。其他被撤回路径须无差异；不用移动测试规避计数。

## 20. Real Risks and Open Decisions

超时会缺少本次可选快照，绝不能误标已取得或重做有副作用操作；工作树恢复本来就可能部分成功，不扩大删除范围。同目录跨进程保护遵循已用 Flock 的 heartbeat/stale 租约约定；不承诺暂停超过 stale 时间的进程或不共享文件系统的主机仍互斥。不能由主进程对未知 uncaught 事后推断归属（异步上下文实测为发射者），不全局放行。独立实验不能代替平台实测。

### Open Decisions Requiring the User

历史开放项与后续用户授权如下。原三项已由 §24 后续复审解决，当前没有待决定事项。

|编号|行为|放行条件|
|---|---|---|
|B-09|旧会话的恢复树缺失路径时，精确重做会误删被忽略的文件。|区分已确认的真实删除和未收录路径；旧记录不能仅凭快照缺项删除文件。|
|B-12|连续撤销时先还原上一次的文件，再发现本轮恢复依据不完整。|在第一次写回前完成本轮前置校验；失败时文件和会话均保持上次撤销的状态。|
|B-13|存在性检查跟随符号链接，目标缺失时可能覆盖链接本身。|按路径条目本身校验，不能将失效链接视为原本不存在。|

用户问答（R6 实施返工授权）：第四轮确认前三项都已修复。新增的一处回归也已用同一用例核实：目录变文件再变回目录后，原版能撤销，当前版本会误拒绝。能否按已批准的 R6 合并两套路径分批逻辑，并追加 1 轮独立实现审计？

合并并复审 (Recommended)

### Follow-up

|事项|证据和基线|轮次|
|---|---|---|
|非真实 socket 上人工注入错误|C/util/node-http.ts，原生 HTTP 另有监听，未证实本机真实连接存在同一路径；不替换 HTTP 实现|R1|
|工具元数据对反斜杠的原有归一化|C/session/tool-diffs.ts:20；不同于本次修正的 V1 Git 原始路径|R8|
|外部 mDNS、通知插件及 OAuth 回调|与本次回环消息故障无直接关系，撤回，原实验仅作历史记录|最新范围|
|独立会话强制同步的 status 信封|T/context/sync.tsx，非 bootstrap 读取，基线已有，本次未改|实现审计 1|

### Rejected Speculation

未见实际业务路径支撑统一监督器、借 AsyncLocalStorage 反查并终止会话或改数据库；不做。

## 21. Audit Contract

对照原始需求、固定 HEAD、所有受影响接口与调用方，全范围独立审查根因、单路径、取消与权限、预算、测试和回归，按 policy 区分 blocker 和 Follow-up。方案全量通过才可实施；实现逐 hunk 验证，未授权内容必须移除。每轮不缩小范围。

## 22. Revision Delta and Plan Audit Record

|Revision|Sections changed|Prior findings and resolution|Invariants, states, concepts, or files added or removed|
|---|---|---|---|
|R2|4、10、11、15、16、18、19|B-01 维护任务回收门禁；B-02/N-01 本地能力和信封；B-03 延迟准备；B-04 GC；B-05 迟订阅；B-06 退出状态；B-07 预览后恢复；B-08 真实消息和超时验证；N-02 诊断比例|I1–6 不变。索引边界归入 Git，复用 V2 现有 publication 串行避免取消竞态，补 SDK、Project。|
|R3|10、16、18、19|B-07 有界等锁与 diff，B-09 保留恢复索引跟踪，B-10 scoped 自主重试，B-11 预览夹具兼容，N-03 预算修正|不变更生产文件清单；纳入 C/session-projector.test.ts|
|R4|10、16、18|B-09 单一代标识原子发布，写回前切换，避免写回后发布错误|仍由 Git 索引 owner 负责；没有新增生产文件|
|R5|10、14、18、20|B-12 改用现有跨进程 Flock 保护整段索引使用|替换仅进程内互斥，不增加文件或恢复层|
|R6|1、10、14、16、18、19、20|实现 B-09/12/13：一次准备和写回，区分已确认删除与未收录，验证文件条目|仍归 O/session/revert 与 O/snapshot；无新增文件、表或公共协议。用户授权实现复审第 4 轮。|
|R7|1、5、7、10、13–16、18、19|用户在上一任务已放行提交后提出新的 ponytail 复核、精简与提交要求；I7 合并真实公共路径|同一文档沿用原基线和全部历史，原审计已结案。新需求独立审计，仍按完整范围。|
|R8|10、13–16、18、19|B-15 两代共用恢复缺项判断；B-16 遵循实际平台分隔符；N-06 按完整基线核算|复用现有文件，未增服务和状态|
|R9|16、18、19|B-17 补真实 patch/revert 的双路径断言|使用既有快照测试文件，生产设计不变。|
|R10|1、5、7、10、13–15、18–20|用户将生产预算降至 1400 并要求按实际入口缩小范围；撤回两次提交后按 GOAL 重新验收|I8；不新增任务文件。保留旧轮次，新要求按完整范围独立送审。|
|R11|1、2、7、10、13–16、18–20|用户中断 R10 送审后重新指定范围，撤回 V2 会话改造和两项非主线附加功能，使用完整范围新审计|硬限 1200 行、16 生产和 12 测试文件；新增 0 文件（除方案）|
|R12|2、7–10、14–16、18–20|B-19 保留写回前恢复保护，N-07、N-08 区分历史对照与实测|去除通知改动，减少 V2 的非必要改动及重复用例|
|R13|10、18|B-20 预览不写入目录条目，复用 Git 文件与目录互换|无新增文件|

|Round|Audited revision|Full scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|压缩 3|R13|yes|none|N-08,N-09|APPROVE|ses_d66fec9eeffeAc3R1OcBg8mglI|

### R13 方案审计原文

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-08：生产代码预算仍需落实。** R13 预计修改 1195 行、13 个生产文件、12 个测试文件。当前拟保留的 13 个生产文件实际增删 **1299 行**，实施阶段至少还需减少 99 行。
- **N-09：清理过期验收映射。** `docs/plans/daemon-local-failure-isolation.md:198` 仍包含已撤回的通知插件验收项，第 428 行也遗漏了上一轮的非阻断记录。仅需修正文档。

## Follow-up

外部 mDNS、DigitalOcean OAuth 和通知插件保持基线。无需扩大生产修改范围。

## Rejected speculation

无需新增全局异常监督器、消息重放、第二套文件恢复算法或用户仓库锁清理机制。

## Requirement and traceability coverage

已重新核对完整 R13、固定基线、生产调用链、测试及隔离实验夹具。

| 验收项 | 结论 |
|---|---|
| I1 断管与 daemon 存活 | 通过。五组原始日志均对应 EPIPE、异常停机和快照锁错误，共用管道修复覆盖根因。 |
| I2 快照故障隔离 | 通过。保留私有索引隔离和有界失败结算。 |
| I3、I7 文件恢复与公共批处理 | 通过。B-19、B-20 均已在方案中解决。 |
| I4 归档、连接及维护线程 | 通过。各资源承担自身故障处理。 |
| I5 TUI 瞬断恢复 | 通过。保留草稿、只读状态恢复和主动停机语义。 |
| I6 修改预算 | 方案估算符合限制，实际修改量留待实施门禁核算。 |
| I8 V1、V2 范围 | 通过。普通 TUI 使用 V1 执行链，V2 保留共享索引兼容及必要的撤销保护。 |

**B-20 复核通过。** R13 第 158、364 行明确排除 `040000` 目录条目的 `cacheinfo` 写入，并使用 Git 原生文件与目录互换语义。已检查隔离夹具及其内存替换内容，覆盖目录变文件、再次变回目录、连续撤销和重做。

## Primary-path and fallback verdict

各项修复维持单一责任路径。B-20 的调整仅作用于临时预览索引，复用已有 Git 能力，没有新增恢复算法、生产文件或全局管理层。

## Release verdict

**APPROVE — R13 全范围方案审计通过。**

本次放行仅适用于 R13 方案。实施仍须满足生产增删不超过 1200 行、生产文件不超过 16 个、测试文件不超过 12 个的硬限制。

本轮为只读独立审计，未运行隔离测试、修改文件或提交代码。实现验收及提交仍须经过独立实施审计。

|压缩 2|R12|yes|B-20|N-08,N-09|BLOCK|ses_d66fec9eeffeAc3R1OcBg8mglI|

### R12 方案审计原文

## Blocking findings

### B-20 R12 恢复的 V2 预览会误拒绝目录与文件互换后的正常撤销

- **Violated invariant:** I3、I7、I8，保留既有文件恢复能力及父子路径语义。
- **Evidence class:** reachable
- **Producer and execution path:** V2 Bash 工具先将 `foo/bar` 替换为文件 `foo`，下一轮再恢复为包含 `foo/bar` 的目录。两轮均产生父子路径记录。撤销至第一轮时，R12 要求先调用 `snapshot.preview`，该预览把原树的目录条目当作普通索引条目写入。
- **Source evidence:** `packages/core/src/tool/bash.ts:178`、`packages/core/src/session/runner/llm.ts:683-690`、`packages/core/src/session/revert.ts:58-67,89-100`、`packages/core/src/git.ts:773-790,811-835`。本机 Git 2.56.1 的 `git-update-index.html:623-630` 明确规定：索引已有 `path/file` 时，默认拒绝添加 `path`。
- **Canonical-plan evidence:** `docs/plans/daemon-local-failure-isolation.md:157,162-163,248,420`。
- **Responsibility owner:** `packages/core/src/git.ts` 的 `Git.tree.preview`。
- **Concrete behavioral consequence:** 预览先通过 `read-tree` 装入 `foo/bar`，随后尝试以 `update-index --add --cacheinfo` 注册父目录 `foo`，触发索引路径冲突。正常撤销在写回之前被拒绝。已合并的恢复分批逻辑无法解决预览阶段的这次冲突。
- **Pre-R1 baseline behavior on the same path:** 基线 `packages/core/src/session/revert.ts:81-90` 直接执行恢复，`packages/core/src/git.ts:690-728` 将父子路径分批交给 Git checkout，支持目录恢复，不经过上述预览索引写入。
- **Round basis (later rounds):** introduced by delta；strict class，既有行为回归。
- **Minimal correction direction:** 让 V2 写前预览与共享恢复逻辑使用一致的目录和文件语义，沿用已有父子路径临时夹具，在真实 V2 `stage → clear` 入口验证，不增加第二套恢复算法。

## Non-blocking findings

- **N-09：** §13 第 197 行仍将通知插件列为 I4 验收项，§2、§7、§15、§16 已撤回该修改。删除过期映射即可。
- **N-08 复核：** R12 预计生产增删 1195 行，13 个生产文件、12 个测试文件。当前拟保留的生产路径实际为 **740 行新增、559 行删除，合计 1299 行**，实施阶段仍须至少减少 99 行。

## Follow-up

外部 mDNS、DigitalOcean OAuth 和通知插件维持基线，符合本次压缩范围的要求。

## Rejected speculation

无需扩展 V2 调度、权限、存储协议或全局异常管理。也不要求新增通用文件系统事务、重放工具或复制工作树。

## Requirement and traceability coverage

| 验收项 | R12 复核结果 |
|---|---|
| I1 断管与 daemon 存活 | 通过，保留管道所有者的生命周期修复。 |
| I2 快照失败不阻塞消息 | 通过，保留共享索引与本地故障结算。 |
| I3、I7 文件恢复及公共批处理 | B-20 阻断。 |
| I4 归档、连接及维护线程 | 通过，撤回外围通知扩展后仍覆盖主线。 |
| I5 TUI 瞬断恢复 | 通过，保留只读状态恢复及主动停机语义。 |
| I6 修改预算 | 方案估算符合限制，实际实施尚待压缩。 |
| I8 V1、V2 范围 | 普通 TUI 的 V1 主线判断正确，V2 仅保留共享兼容约束的方向正确。 |

**上一轮 B-19 已解决。** R12 在写回前要求原始快照可用，并将恢复清单和差异计算提前，消除了新增锁超时造成的恢复依据丢失窗口。

## Primary-path and fallback verdict

保留 B-19 的写前约束有必要。B-20 应在已有预览与恢复路径的语义差异处收敛，避免继续增加补偿分支。

## Release verdict

**BLOCK — R12 全范围方案复审剩余一项阻断，B-20。**

本轮已复核完整方案、固定基线、受影响调用链、测试及 Git 索引契约。B-20 属于静态可达性结论，尚未执行独立 V2 复现测试。审计期间未修改工作区或提交代码。

|压缩 1|R11|yes|B-19|N-07,N-08|BLOCK|ses_d66fec9eeffeAc3R1OcBg8mglI|

### R11 方案审计原文

## Blocking findings

### B-19 R11 撤回 V2 撤销保护后，新增的快照超时可能导致文件无法重做

- **Violated invariant:** I2、I8，以及已有文件恢复能力不得因本次修改而退化。
- **Evidence class:** reachable
- **Producer and execution path:** V2 客户端调用 `session.revert.stage`，先采集当前文件状态，再执行文件恢复，最后保存撤销记录。R11 引入的共享锁允许采集等待超时，此时 `capture()` 返回 `undefined`；随后锁被释放，文件恢复仍能成功执行。
- **Source evidence:** `packages/server/src/handlers/session.ts:257-260`；固定基线 `81b6d24d7b5` 的 `packages/core/src/session/revert.ts:78-101,109-118`、`packages/core/src/snapshot.ts:130-144`；工作区保留的共享锁实现 `packages/core/src/git.ts:28-40`、`packages/core/src/util/flock.ts:296-323`。
- **Canonical-plan evidence:** `docs/plans/daemon-local-failure-isolation.md:77,155-157,246-248,420`。R11 同时要求新增共享锁超时、撤回 V2 会话保护，并恢复原撤销流程。
- **Responsibility owner:** V2 `SessionRevert.stage`，负责决定是否具备执行文件撤销的恢复依据。
- **Concrete behavioral consequence:** 两个会话同时使用同一快照仓库，一个操作持锁超过 5 秒，另一个会话采集原始状态超时。锁释放后，后者仍覆盖用户文件，并保存缺少原始快照和恢复路径的撤销记录。随后执行 `clear` 会清除记录，无法恢复原文件。写回后的比较阶段也存在新增超时导致文件已变更、撤销记录未发布的窗口。
- **Pre-R1 baseline behavior on the same path:** 基线 `packages/core/src/git.ts:180-182,534-547,690-694` 使用进程内 `KeyedMutex` 顺序等待；`packages/core/src/effect/keyed-mutex.ts:23-39` 没有新增的 5 秒等待期限。同一进程内正常的有限竞争结束后，原始采集可以完成。R11 使这种正常竞争产生新的失败结果。
- **Round basis (later rounds):** introduced by delta；strict class，已有行为退化及文件恢复依据丢失。
- **Minimal correction direction:** 仅保留 V2 共享索引兼容所必需的撤销约束，确保新增的锁或采集失败发生在破坏性写回之前，并用真实 `stage → clear` 对照验证，不恢复整套 V2 扩展。

## Non-blocking findings

- **N-07：方案中的 V2 验收记录需要同步收窄。** §18 第 360 行仍要求 V2 在写入前拒绝特定撤销，而 §2、§10 和 §22 已撤回对应业务修改。应将上一版本的实验结论明确列为历史记录，避免与 R11 实际验收混用。
- **N-08：1192 行是目标估算。** 相对固定基线，当前工作区全部任务生产修改为 **1397 行**；仅计算 R11 拟保留的 13 个生产文件，仍为 **1284 行**。新版仍有明确的删除空间，实施验收须按实际增删总和计算。

## Follow-up

独立 V2 初始化、外部 mDNS、DigitalOcean OAuth 的既有问题可以留在本次范围之外。B-19 单独保留，因为共享锁修改直接改变了既有撤销流程能够收到的失败结果。

## Rejected speculation

- 不要求统一异常监督器、全局忽略 EPIPE、自动重放消息或工具。
- 不要求删除用户仓库的 Git 锁。私有快照索引隔离已经能够绕开遗留锁，符合用户允许跳过故障的要求。
- 不要求重新引入完整的 V2 撤销预览扩展。

## Requirement and traceability coverage

已独立核对原始日志、固定基线、R11 全部计划修改区域、生产调用方及对应测试入口。

| 范围 | 审计结果 |
|---|---|
| I1 管道与 daemon 存活 | 通过。实际 `opencode.log` 中五次 EPIPE 均紧接 `uncaughtException` 停机，同组快照 Git 操作退出码为 128。管道生命周期修复针对首次错误。 |
| I2 快照故障隔离 | V1 路线合理；V2 兼容受 B-19 阻断。 |
| I3、I7 文件恢复与公共批处理 | 共享预检、按序写回、V1 缺失凭据和父子路径分批具有实际依据。 |
| I4 其他异常逃逸 | Shell 归档、WebSocket、插件通知和维护线程均有明确的资源所有者及故障入口。 |
| I5 TUI 瞬断恢复 | 本地重连、审批和提问恢复、显式停机及草稿保留的验收路径完整。 |
| I6 修改预算 | 计划目标为 13 个生产文件、1192 行、12 个测试文件；实际实施尚待收敛。 |
| I8 实际生产路线 | 已确认普通 TUI 使用 SDK v2 调用 V1 `prompt_async`。收窄 V2 修改合理，但共享索引不能引入 B-19 的回归。 |

## Primary-path and fallback verdict

管道、本地快照、归档和 TUI 恢复均应继续由各自所有者处理。保留真正无归属异常的受控退出符合用户允许缩小 `uncaughtException` 范围的要求。

B-19 的问题在于把辅助采集允许缺失的结果直接交给必须具备恢复依据的文件撤销。修正这个交界即可，无须增加新的恢复架构。

## Release verdict

**BLOCK — R11 全范围方案审计未通过。**

仅保留 B-19 一项阻断。下一版应继续执行 **生产增删不超过 1200 行、生产文件不超过 16 个、测试文件不超过 12 个** 的硬限制，完成全范围复审后才能放行实施。

本轮为只读方案审计，未修改工作区、运行测试或创建提交。

|复核 3|R9|yes|none|none|APPROVE|ses_d68525c16ffeJkQyWpPO9FMXle|

### Ponytail plan audit 3 — R9 (ses_d68525c16ffeJkQyWpPO9FMXle)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断项。

## Follow-up

保留既有的工具元数据路径归一化、独立会话状态读取及 HTTP 适配器事项，不扩大本次生产修改范围。

## Rejected speculation

- 无需新增全局异常管理器、统一恢复调度器或额外重试层。
- 无需删除用户仓库的 Git 锁或复制工作树。
- 无需为跨平台路径验证增加生产代码。

## Requirement and traceability coverage

已对照原始需求、固定基线 `81b6d24d7b5`、当前提交 `7278148eadd` 和完整 R9 方案复核全部受影响的生产文件、测试及调用关系。

| 验收项 | 审计结果 |
|---|---|
| I1 管道故障局部处理，daemon 持续运行 | 通过 |
| I2 快照锁隔离，工具和后续消息正常执行 | 通过 |
| I3 撤销准确性、恢复依据和资源释放 | 通过 |
| I4 其他异步资源故障隔离 | 通过 |
| I5 TUI 瞬断恢复、审批及草稿保留 | 通过 |
| I6 生产代码规模及职责边界 | 通过，预计 16 文件、1437 行 |
| I7 两代 Git 公共恢复逻辑 | 通过 |

**此前三项阻断均已解决：**

- **B-15：** 两代共用原始快照缺项检查，避免将未收录文件误判为真实删除。
- **B-16：** 只转换平台实际路径分隔符，保留 POSIX 文件名中的反斜杠。
- **B-17：** R9 第 348 行明确通过真实 `Snapshot.patch → Snapshot.revert` 验证路径归属、目标文件恢复及兄弟文件用户编辑保留。该验证能识别固定基线和当前实现中的错误转换，满足行为敏感性要求。

本轮修订仅补充验证方案，生产设计和复杂度保持不变。

## Primary-path and fallback verdict

通过。

两代快照共用 Git 分批、查树、缺项检查和有序写回逻辑，各自保留必要的执行环境及删除权限。管道、连接、归档和后台任务继续由各自资源管理生命周期。

未发现新增的备用成功路径、全局吞错机制或重复恢复架构。

## Release verdict

**APPROVE — `docs/plans/daemon-local-failure-isolation.md` R9。**

批准该版本进入实施阶段。无需继续扩展方案或增加生产代码范围。

本轮为只读方案审计。R9 新增的真实 POSIX 用例及 Windows 隔离对照仍需在实施阶段按计划验证，最终生产代码增删总量须保持在 1600 行以内。

|复核 2|R8|yes|B-17|无新增|BLOCK|ses_d68525c16ffeJkQyWpPO9FMXle|

### Ponytail plan audit 2 — R8 (ses_d68525c16ffeJkQyWpPO9FMXle)

## Blocking findings

**R8 审计结论：BLOCK。** 上轮两项生产设计问题均已修正，剩下一项验证缺口。只需调整验证方案，无需继续扩大生产代码范围。

### B-17 POSIX 路径隔离验证绕过了实际快照实现

- **Violated invariant:** I3、I7。撤销只能修改授权路径，验证必须能识别实际实现中的路径转换错误。
- **Evidence class:** observed
- **Producer and execution path:** Git 返回包含反斜杠的原始文件名，经 V1 `Snapshot.patch` 转为绝对路径，再经 `Snapshot.revert` 转回相对路径并写回。R8 指定的 Python 探针直接将 Git 返回的原始名称交给 `git checkout`，跳过了这两个生产转换点。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:375-390,430,481-505`；`D:/Temp/opencode/ponytail-297a-path.py:16-22`；`AGENTS.md:155-158` 明确要求测试实际实现。
- **Canonical-plan evidence:** `docs/plans/daemon-local-failure-isolation.md:148,186,227,346`。
- **Responsibility owner:** V1 Snapshot 的公开行为验证。
- **Concrete behavioral consequence:** 即使生产代码继续将 `dir\file.txt` 错误转换为 `dir/file.txt`，现有 Python 探针仍然通过，无法发现 B-16 的实际回归。
- **Pre-R1 baseline behavior on the same path:** 固定基线的非 NUL 输出同样无法正确恢复该特殊文件。通过真实 `patch → revert` 验证目标文件恢复且兄弟文件不变，可以覆盖固定基线和本次回归。
- **Round basis (later rounds):** introduced by delta。R8 新增的验证路径缺少行为敏感性。
- **Minimal correction direction:** 复用 `packages/opencode/test/snapshot/snapshot.test.ts:26,124-135,494-525` 的非 Windows 测试入口，在真实临时仓库调用 `snapshot.patch` 和 `snapshot.revert`，分别断言目标文件恢复、兄弟文件内容不变。预期路径直接使用实际文件路径，避免复用第 31 行同样会折叠反斜杠的 `fwd`。

## Non-blocking findings

无新增非阻断项。上轮 N-06 已解决，§15 逐组预算合计与 §19 的 **1437 行**一致。

## Follow-up

`packages/core/src/session/tool-diffs.ts:20` 的既有工具元数据聚合仍会统一转换反斜杠。该行为在固定基线已存在，保留为独立后续事项，不要求本次增加生产文件。

## Rejected speculation

- 不需要为 B-15 建立新的持久化恢复系统。
- 不需要为 B-16 增加跨平台路径适配层。
- 不需要进一步扩大 daemon 全局异常处理范围。
- 不要求为了验证 POSIX 路径复制工作树。

## Requirement and traceability coverage

已按原始需求、R8 完整方案及固定基线复核全部 16 个生产文件、17 个现有测试文件和新增验证夹具。

| 验收项 | 本轮结论 |
|---|---|
| I1 管道故障局部结算、daemon 存活 | 通过设计审查 |
| I2 私有索引、锁隔离及消息继续执行 | 通过设计审查 |
| I3 撤销准确性 | 生产设计通过，B-17 验证待补 |
| I4 其他异步资源故障隔离 | 通过设计审查 |
| I5 TUI 瞬断恢复和显式停机 | 通过设计审查 |
| I6 生产代码规模 | 预计 16 文件、1437 行，符合上限 |
| I7 两代 Git 公共恢复逻辑 | 设计通过，B-17 验证待补 |

上轮阻断项复核：

- **B-15：已解决。** R8 §10 第 147 行将两代原树缺项判断归入公共 Git 路径，并区分首次纳入与此前已撤销的路径。已核查临时 V2 夹具确实经过真实 Session、Git 和投影入口。
- **B-16：生产设计已解决。** R8 §10 第 148 行限定只转换平台实际分隔符，消除了原来的路径折叠。实际行为验证由 B-17 单独跟踪。

## Primary-path and fallback verdict

共享 `prepareRestore`、统一原树缺项判断、保留两代各自执行环境和删除权限，这条设计可以保留。

R8 新增的生产逻辑都有明确的行为依据。继续压缩时应优先消除重复实现，保留文件恢复前置检查。未发现需要新增的备用成功路径或全局管理机制。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R8。**

仅需补齐 B-17 的真实生产入口验证方案，再进行全范围复审。生产设计无需因此增加文件、分支或架构层次。

本轮为只读方案审计，未修改工作区，未执行额外 Bun 或 WSL 命令。

|复核 1|R7|yes|B-15,B-16|N-06|BLOCK|ses_d68525c16ffeJkQyWpPO9FMXle|

### Ponytail plan audit 1 — R7 (ses_d68525c16ffeJkQyWpPO9FMXle)

## Blocking findings

**R7 审计结论：BLOCK。** 共享 Git 恢复逻辑的方向正确，但完整方案仍有两条会误改用户文件的路径。两项都能在现有快照模块内收敛，无需增加新的管理层。

### B-15 V2 重做会误删因忽略规则而未被快照收录的文件

- **Violated invariant:** I3。撤销和重做必须保留准确的恢复依据。
- **Evidence class:** reachable
- **Producer and execution path:** 工具删除 `a.txt`，该路径进入助手的快照记录。之后用户重新创建 `a.txt`，并将其加入 `.gitignore`。撤销时，原始快照未收录该文件，但预览仍将其列入恢复清单。执行重做时，Git 恢复逻辑把原始树中的缺项直接解释为删除。
- **Source evidence:** `packages/core/src/git.ts:539-579,746-777,803-825`；`packages/core/src/session/revert.ts:78-105,113-125`；`packages/core/src/session/projector.ts:670-687`。
- **Canonical-plan evidence:** §10-S、§16-G/S，`docs/plans/daemon-local-failure-isolation.md:141-147,224-228`。方案为 V1 明确区分了真实删除与未收录路径，V2 仍缺少这一约束。
- **Responsibility owner:** V2 的快照恢复依据准备阶段。
- **Concrete behavioral consequence:** 即使用户重新创建的文件内容恰好与工具操作前相同，撤销、重做之后，文件仍会被删除，撤销记录随之清除。
- **Pre-R1 baseline behavior on the same path:** `81b6d24d7b5` 的 `packages/core/src/session/revert.ts:87-91` 在写回后计算差异，`packages/core/src/snapshot.ts:162-175` 按当前忽略规则过滤恢复清单。在上述忽略规则保持不变的场景中，重做不会删除该文件。
- **Round basis (later rounds):** strict class，存在相对固定基线新增的文件误删路径。
- **Minimal correction direction:** 在已有共享恢复准备路径中区分原始树未收录与磁盘真实缺失，缺少可靠恢复依据时在首次写回前结束本次文件撤销，并用真实 Git 夹具验证文件保留。

### B-16 V1 的路径转换会把合法文件名映射到另一份文件

- **Violated invariant:** I3、I7。恢复操作只能修改实际授权的路径，并保持 Git literal 路径语义。
- **Evidence class:** reachable
- **Producer and execution path:** 在 Linux 等 POSIX 系统中，`dir\file.txt` 和 `dir/file.txt` 是两个不同的文件。Shell 工具只修改前者，新增的 `git diff --name-only -z` 返回原始文件名，随后无条件执行 `replaceAll("\\", "/")`，将它转换成后者。ambient 工具的授权清单直接接纳这个转换后的路径。
- **Source evidence:** `packages/opencode/src/tool/shell.ts:864`；`packages/opencode/src/session/processor.ts:714-730`；`packages/opencode/src/snapshot/index.ts:375-390,430,481-505`；`packages/opencode/src/session/revert.ts:109-139`。Git 的 [diff -z](https://git-scm.com/docs/git-diff) 和 [core.quotePath](https://git-scm.com/docs/git-config) 契约确认了这两种输出方式的差异。
- **Canonical-plan evidence:** §10-G/S、§14、§16，`docs/plans/daemon-local-failure-isolation.md:139-146,191-193,221-226`。
- **Responsibility owner:** V1 Snapshot 的 Git 路径与工作树路径转换边界。
- **Concrete behavioral consequence:** 撤销可能覆盖另一份文件的用户修改，真正由工具修改的文件却保持原样。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `packages/opencode/src/snapshot/index.ts:366-388` 使用非 NUL 输出。Git 对包含反斜杠的文件名保留引号及转义，即使关闭 `core.quotePath` 也是如此。旧逻辑无法正确恢复该特殊文件，但不会把它直接认成上述普通目录中的文件。此次改用原始 NUL 路径后，错误映射成为实际可达路径。
- **Round basis (later rounds):** strict class，相对基线新增的误写和授权范围扩大。
- **Minimal correction direction:** 在现有路径转换处只转换操作系统实际使用的路径分隔符，保持 POSIX 文件名中的反斜杠原样，并用两个同名形态文件验证撤销隔离。

## Non-blocking findings

**N-06：统一预算记录。** §15 的逐文件估算仍沿用早期设计，§19 和 §23 已有更新后的总计。建议在下一次记录实际结果时统一口径，便于直接核对精简效果。

## Follow-up

保留 §20 已登记的独立会话状态读取和通用 HTTP 适配器事项，不扩大本次生产修改范围。

## Rejected speculation

- 无需引入全局异常监督器，也无需增加按错误字符串放行的进程级处理。
- 无需删除用户仓库的 `index.lock`。现有私有索引机制已经能绕开该阻塞。
- 无需为了减少代码量，将快照采集、TUI 重试和后台资源合并到统一生命周期管理器。
- 两项阻断均不要求新增数据库字段、持久化清单文件或补偿性重做机制。

## Requirement and traceability coverage

已对照固定基线 `81b6d24d7b5`、已交付提交 `7278148eadd` 和当前 R7 的 Revision Delta，核查生产入口、消费者及对应测试。

| 验收项 | 审计结果 |
|---|---|
| I1 管道错误局部处理，daemon 继续服务 | 通过设计审查。修复位于共享 spawner，保留原始退出码及 stderr |
| I2 快照锁隔离，故障不阻塞后续消息 | 通过设计审查。两代使用同一私有索引和互斥入口 |
| I3 撤销准确性及恢复依据 | **阻断：B-15、B-16** |
| I4 Shell、WS、插件、维护线程、可选服务 | 通过设计审查。各资源继续自行处理故障 |
| I5 TUI 瞬断、审批和提问恢复 | 通过设计审查。保留显式停机和禁止重发请求的边界 |
| I6 生产代码规模 | 当前已交付版本为 **16 文件，+801/-613，合计 1414 行**，符合限制 |
| I7 合并两代 Git 恢复逻辑 | 合并方向通过，路径准确性受 B-16 阻断 |

R7 的新增坏树测试能够命中固定基线的真实行为：后批查询失败时，前批已经改写文件。该测试值得保留。

现有 `packages/core/test/session-revert.test.ts:24-92` 覆盖忽略规则变化后仍持有有效恢复内容的情况；`packages/opencode/test/session/revert-compact.test.ts:882-905` 覆盖 V1 未收录文件保护。B-15 对应的 V2 场景仍需单独核实。

## Primary-path and fallback verdict

**保留 R7 的共享 `prepareRestore` 方案。**

`packages/core/src/git.ts:783-832` 和 `packages/opencode/src/snapshot/index.ts:396-428,491-506` 确实存在重复的分批、查树和写回逻辑。合并这部分符合用户要求，也能消除 Core 边查边写的问题。

最小调整范围是：

1. 共用分批、查树、写回及恢复依据检查。
2. 保留两代各自的 Git 执行环境、删除权限和会话授权语义。
3. 修正 V1 路径转换，避免错误路径进入共享恢复模块。

不需要增加第二套执行器、重试链或全局兜底。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R7。**

修正 B-15、B-16 后，按原始完整范围重新审计。继续执行生产代码最多 16 个文件、增删合计最多 1600 行的硬限制。

本轮为只读方案审计，未修改仓库或重新运行 Bun 测试。两项阻断均来自可达的生产调用链，尚需隔离夹具执行验证。

|6|R6|yes|none|N-05|APPROVE|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 6 — R6 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

No blocking findings.

## Non-blocking findings

**N-05：补齐三项撤销故障的隔离复验命令。** `docs/plans/daemon-local-failure-isolation.md:318-322` 已记录夹具、故障条件、基线结果和预期行为。实施复验时应保留对应的临时探针命令及实际结果，方便独立核查，无需为已经淘汰的中间方案增加永久测试。

## Follow-up

保留 §20 已记录的通用 HTTP 适配器及独立会话状态刷新事项，不增加本次生产修改范围。

## Rejected speculation

- 无需新增数据库字段、独立恢复清单文件或后台清理服务。
- 无需引入第二套撤销执行器或全局恢复管理层。
- 无需从当前忽略规则、文件内容或历史 diff 猜测旧快照缺项的含义。

## Requirement and traceability coverage

已对照固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`，完成 R6 全范围方案审计，并检查当前工作区保留的生产修改、测试及其直接消费路径。

### 上一轮实施审计阻断项复核

| 编号 | R6 修正机制 | 方案结论 |
|---|---|---|
| B-09 旧撤销记录误删文件 | 区分未收录路径与已确认删除，通过快照私有 Git 对象保存真实缺失依据；旧记录缺少依据时停止写回 | 已覆盖 |
| B-12 连续撤销提前修改文件 | 合并上次恢复和本次撤销的目标路径，全部验证完成后统一写回 | 已覆盖 |
| B-13 失效符号链接误判 | 使用 `lstat` 检查文件系统条目本身，仅接受 `ENOENT` 作为实际缺失 | 已覆盖 |

关键依据：

- `packages/opencode/src/session/revert.ts:124-155,159-175`：连续撤销、重做和 Session 占用释放。
- `packages/opencode/src/snapshot/index.ts:385-467`：现有选择性恢复、缺失检查和文件写回边界。
- `packages/schema/src/revert.ts:17-27`、`packages/core/src/v1/session.ts:68-77`：既有快照标识及精确恢复路径的持久化契约。
- `packages/opencode/test/session/revert-compact.test.ts:856-943,945-1135`：忽略文件、恢复依据和连续撤销的既有行为。
- `packages/opencode/test/snapshot/snapshot.test.ts:1145-1222,1402-1416`：路径顺序、批处理和选择性恢复约束。

### 原始需求覆盖

| 验收项 | 方案审计结果 |
|---|---|
| I1 管道错误局部处理、daemon 持续运行 | 通过 |
| I2 私有快照索引、锁竞争和有界等待 | 通过 |
| I3 撤销准确性、恢复依据及资源释放 | 通过 |
| I4 Shell、WebSocket、通知、维护及可选服务隔离 | 通过 |
| I5 TUI 瞬断恢复及正常消息交互 | 通过 |
| I6 生产规模及职责边界 | 通过 |

独立 Git 核算，当前工作区任务相关生产修改为 **16 个文件，新增 684 行、删除 565 行，合计 1249 行**。R6 预计合计 1330 行，仍在 1600 行限制内。任务路径 `git diff --check` 通过。

## Primary-path and fallback verdict

**通过。**

R6 将原来分两次执行的恢复和撤销收敛成一份最终文件清单，在首次修改文件前完成验证。该调整直接消除了连续撤销的提前写回窗口。

真实缺失依据具有明确必要性：同一棵 Git 树无法单独区分文件原本不存在、被忽略或者失效链接未收录。R6 复用已有快照对象库和持久化的快照标识，避免增加独立存储及跨存储同步机制。

原有管道、索引、归档、连接和 TUI 的局部故障处理方向保持不变。方案没有新增全局异常放行或替代成功路径。

代码质量方面，R6 的职责划分与简化方向通过方案阶段审查。现有工作区仍是 R5 返工后的实现，本轮未执行 Bun 实验或类型检查，三项修正的实际行为仍须由实施审计验证。

## Release verdict

**APPROVE — `docs/plans/daemon-local-failure-isolation.md` R6**

第 6 轮全范围方案审计：**0 项阻断发现，1 项非阻断记录说明。**

批准范围仅限当前 R6 方案。该批准不代替实施审计，也不解除现有 R5 实现的 B-09、B-12、B-13 阻断状态。

|5|R5|yes|none|N-04|APPROVE|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 5 — R5 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

No blocking findings.

## Non-blocking findings

**N-04：锁获取预算的表述可以更精确。** `packages/core/src/util/flock.ts:291-324` 在尝试获取失败后检查期限，并使用带随机抖动的退避等待。因此，5 秒是配置的竞争等待预算，实际返回时间可能超过该值。现有机制仍能有界结束竞争，不影响本轮方案批准。

## Follow-up

保留既有通用 HTTP 适配器事项。无需将跨主机事务、任务续跑或额外的进程监督机制纳入本次修改。

## Rejected speculation

- 不要求新增锁管理服务、第二套索引存储或后台清理系统。
- 不要求全局吞掉未知 `uncaughtException`。
- 不要求通过自动重发消息、重放工具或删除其他活动进程的锁实现恢复。

## Requirement and traceability coverage

已完成 R5 全范围复核，固定基线为 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`。

**B-12 已解决。** R5 使用仓库现有的 `Flock` 替换仅进程内有效的互斥机制，让 daemon 和独立 CLI 在操作同一快照目录时共享租约。保护范围覆盖初始化、读取、发布、文件写回、GC 和索引退役，竞争超时不会绕过互斥。

核查依据：

- `packages/core/src/util/flock.ts:148-203,225-281,327-374`：互斥获取、心跳、过期回收及令牌限定释放。
- `packages/core/test/util/flock.test.ts:150-249`：多进程互斥、健康持有者竞争超时及崩溃后恢复。
- `docs/plans/daemon-local-failure-isolation.md:118-120,212,304,331`：完整租约范围、隔离实验、适用边界及 R5 修订记录。

| 验收项 | 方案审计结果 |
|---|---|
| I1 管道错误局部结算、daemon 持续运行 | 通过 |
| I2 快照锁隔离、有效建树及跨进程使用权 | 通过 |
| I3 撤销准确性、取消及资源释放 | 通过 |
| I4 Shell、WebSocket、插件、维护及可选服务隔离 | 通过 |
| I5 TUI 状态、草稿、审批及提问恢复 | 通过 |
| I6 生产代码预算和职责边界 | 通过，预计 16 个文件、1251 行增删 |

历轮 B-01 至 B-12 的阻断问题在当前方案中均已解决。原始故障反馈回路、真实消息与工具执行验收、包内测试及类型检查计划均已保留。

## Primary-path and fallback verdict

**通过。** R5 保持每项职责只有一条权威执行路径，局部故障由资源自身结算，未引入全局异常放行、备用执行算法或消息重放机制。

跨进程互斥直接复用现有能力，替换原先不足的进程内保护，具有明确的生产依据。方案预计新增诊断决策面为 5%，符合 10% 上限。

代码质量的方案阶段约束符合仓库要求。具体实现、实际生产代码增删量、测试结果和类型检查仍须在实施审计中验证。

## Release verdict

**APPROVE — `docs/plans/daemon-local-failure-isolation.md` R5**

第 5 轮全范围方案审计：**0 项阻断发现，1 项非阻断记录说明。**

仅批准当前 R5。主代理可以记录本轮独立审计结果，并按仓库政策将该修订标记为 `approved`，随后进入实施阶段。本轮批准不代替最终实现审计。

|4|R4|yes|B-12|none|BLOCK|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 4 — R4 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

### B-12 新增的索引代际清理可能删除其他进程正在使用的索引

- **Violated invariant:** I2、I3，以及 §2 明确规定的“其他活动进程的索引永远不删”。
- **Evidence class:** reachable
- **Producer and execution path:** daemon 执行撤销，先将 `current` 切换到索引 A，再使用 A 执行 Git 写回。此时用户在同一仓库运行独立的 `opencode run` 或 `opencode debug snapshot track`。第二个进程读取 A、复制并发布 B，随后按照 R4 的规则退役自己此前读取的 A。两个进程各自拥有独立的内存 `KeyedMutex`，无法阻止这一交错。
- **Source evidence:**
  - `packages/core/src/effect/keyed-mutex.ts:10-31`：互斥状态保存在进程内的 `Map`。
  - `packages/opencode/src/cli/cmd/run.ts:939-957`：非 attach 模式直接运行进程内服务器。
  - `packages/opencode/src/cli/cmd/debug/snapshot.ts:13-19`、`packages/opencode/src/cli/effect-cmd.ts:75-94`：独立 CLI 进程直接调用 Snapshot 服务。
  - `packages/opencode/src/snapshot/index.ts:66-75,417-439`、`packages/core/src/snapshot.ts:95-99`：两个进程按照项目和工作树定位同一个快照目录。
- **Canonical-plan evidence:** §2、§10-G、§20，`docs/plans/daemon-local-failure-isolation.md:45,118,304`。R4 规定恢复前发布活动代，同时允许下一次成功提交退役此前读取的 UUID 代。
- **Responsibility owner:** 快照索引的发布及资源生命周期边界。
- **Concrete behavioral consequence:** 仍在执行恢复的进程可能失去自己的活动索引。即使 Git 最终写回文件成功，其跟踪状态也可能落到已经退出权威位置的索引中，再次出现 B-09 所描述的大文件跟踪丢失。
- **Pre-R1 baseline behavior on the same path:** 原有 Git 通过固定索引及原生写锁协调更新，不存在自定义代际清理主动删除其他进程当前索引的操作。
- **Round basis:** introduced by delta — R4 新增的恢复前发布和前代退役组合产生了该竞争窗口。
- **Minimal correction direction:** 在快照目录 owner 内建立有界的跨进程使用权保护，覆盖读取当前代、发布、实际写回和退役；优先复用仓库已有的 `Flock` 能力（`packages/core/src/util/flock.ts:327-374`），并以两个隔离进程验证活动索引不会被提前退役。

## Non-blocking findings

本轮没有新增非阻断发现。

## Follow-up

保留已记录的通用 HTTP 适配器事项。跨进程任务续跑、消息重放和数据库架构调整继续留在本次范围之外。

## Rejected speculation

- 无需为索引增加数据库、常驻监督器、全目录扫描或新的后台清理服务。
- 不要求自动删除其他进程持有的原生 Git 锁。
- 不将一般性的跨进程事务一致性扩大为新需求。B-12 仅针对 R4 新增的活动索引退役行为。

## Requirement and traceability coverage

本轮核对了固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`、原始需求、R4 完整方案、Revision Delta、全部生产文件组、直接调用方及相关测试。

**B-09 的原始发布失败窗口已解决。** R4 将发布顺序移到文件修改之前，发布失败时工作树仍未改变；正常恢复后 Git 直接更新活动索引。这条路径符合原有跟踪契约。新增的代际退役机制则产生了 B-12。

| 验收项 | 审计结论 |
|---|---|
| I1 管道错误隔离及 daemon 存活 | 方案覆盖 |
| I2 锁隔离与有效快照 | B-12 |
| I3 撤销准确性和资源释放 | B-12 |
| I4 Shell、WS、插件、维护及可选服务 | 方案覆盖 |
| I5 TUI 状态恢复、提问恢复和正常发送 | 方案覆盖 |
| I6 生产代码预算 | 估算 16 个文件、1251 行增删，符合上限 |

前几轮已解决的有界等待、维护线程监督、SDK 错误信封、迟订阅错误交付、提问独立恢复和测试夹具兼容，在 R4 中均有保留。

本轮仅执行只读审计，未独立运行 Bun 实验。

## Primary-path and fallback verdict

R4 保持了单一快照索引提交路径，没有引入第二套消息投递机制或全局异常放行规则。

剩余修订应继续局限于快照索引 owner。**优先复用已有的有界文件互斥能力，避免继续叠加代际状态和清理分支。** 快照操作获取不到使用权时，仍按原方案规定的局部失败语义结算，不能阻止正常工具与消息执行。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R4**

第 4 轮全范围方案审计：**1 项阻断发现（B-12），无新增非阻断发现。**

当前修订不得进入实施。R5 需解决活动索引的跨进程使用权问题，维持生产代码不超过 16 个文件、1600 行增删，记录 Revision Delta 后重新接受全范围审计。

|3|R3|yes|B-09|none|BLOCK|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 3 — R3 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

### B-09 恢复后的索引发布失败，仍会导致已跟踪大文件从后续快照消失

- **Violated invariant:** I2、I3。成功恢复必须保留原有文件跟踪语义，后续采集不能发布缺失已恢复文件的快照。
- **Evidence class:** reachable
- **Producer and execution path:** 快照 A 包含一个已跟踪、超过 2 MiB 的文件。工具删除该文件后产生快照 B。恢复 A 时文件写回成功，但临时索引的 `rename` 遇到一次文件共享冲突。R3 明确规定记录日志、保留旧缓存 B、清理临时索引。下一次采集从 B 开始，已恢复的文件被识别为 untracked，随后命中 2 MiB 过滤规则。即使文件系统已经恢复正常，常规重新扫描仍会继续排除该文件。
- **Source evidence:** `packages/core/src/snapshot.ts:77-82,130-140`、`packages/core/src/git.ts:439-486,705-744`、`packages/opencode/src/snapshot/index.ts:285-309,434-439`。Windows 文件发布时的临时共享冲突已有仓库依据：`packages/opencode/src/cli/tui/server-lock.ts:272-298`。
- **Canonical-plan evidence:** §10-G、§16-G/S，`docs/plans/daemon-local-failure-isolation.md:118,192`。R3 的“保留最后成功缓存，后续采集正常刷新”在该路径上无法恢复跟踪集合；新增验证仅覆盖正常发布。
- **Responsibility owner:** 两代快照共享的索引提交边界。
- **Concrete behavioral consequence:** 用户看到文件恢复成功，后续快照却继续遗漏该文件，影响之后的差异计算与撤销能力。一次短暂的缓存发布故障变成持续性的功能缺失。
- **Pre-R1 baseline behavior on the same path:** 原有 Git checkout 和 read-tree 直接更新实际快照索引，成功完成后保留恢复文件的跟踪状态。新增的二次缓存发布步骤引入了这一分离窗口。
- **Round basis:** unresolved prior / introduced by delta — R3 已修复 B-09 的正常恢复路径，但新增的 `rename` 失败分支仍会产生相同后果。
- **Minimal correction direction:** 将恢复所需的权威跟踪状态纳入实际写回的成功条件，避免写回后丢弃唯一正确的索引；用隔离实验验证一次发布失败后的再次采集，保留原有撤销记录且不重放文件操作。

## Non-blocking findings

N-03 已解决。§15 和 §19 的估算已统一为 **16 个生产文件、1251 行增删**。

本轮没有新增非阻断发现。

## Follow-up

保留既有通用 HTTP 适配器事项，不纳入本次生产修改。

## Rejected speculation

- 不要求新增全局异常监督器或自动消息重放机制。
- 不要求强制删除其他进程持有的 Git 锁。
- 不要求为 B-09 增加第二套索引数据库、长期恢复队列或新的后台服务。应优先简化现有索引提交顺序。

## Requirement and traceability coverage

已对照固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`，复核原始需求、R3 完整方案、Revision Delta、全部生产文件组及直接受影响的调用链和测试。

### R2 阻断项复核

| 发现 | R3 复核结论 |
|---|---|
| B-07 撤销后的辅助操作无限等待 | **已解决。** 补齐 diff、GC、预览和恢复等锁预算，并明确超时后保留恢复依据、释放 Session 占用。 |
| B-09 已恢复大文件丢失跟踪 | **部分解决。** 正常发布路径已修复，发布失败路径仍有缺口。 |
| B-10 当前会话提问恢复 | **已解决。** `refreshQuestionRequests()` 独立处理传输失败，不依赖 bootstrap 或下一次 SSE 重连。 |
| B-11 撤销投影测试失效 | **已解决。** 两个 Snapshot 替身均纳入调整，并补充 `session-projector.test.ts` 验证命令。 |

### 全范围验收

| 验收项 | 结论 |
|---|---|
| I1 管道错误隔离、共享 daemon 存活 | 方案覆盖 |
| I2 快照锁隔离、有效建树 | B-09 |
| I3 撤销准确性、取消和释放 | B-09 |
| I4 Shell、WS、插件、维护及可选服务 | 方案覆盖 |
| I5 TUI 保持、提问恢复、正常发送 | 方案覆盖 |
| I6 生产代码预算 | 计划估算通过 |

R1 已解决的管道迟订阅、Git 退出状态区分、V2 延迟初始化、GC 对象保留、维护线程隔离和真实消息反馈回路，在 R3 中均有保留。

本轮为只读方案审计，未运行需要额外授权的 Bun 实验。

## Primary-path and fallback verdict

管道、快照、归档、连接、通知和界面继续由各自资源管理生命周期，整体方向符合原始需求。

R3 新增的等锁预算和 scoped 提问重试均有明确的生产入口与职责依据，无需撤回这些调整。当前唯一需要修订的生产决策是 **B-09 的索引发布失败处理**：该索引承载文件跟踪语义，不能在丢失这些语义后仍按普通派生缓存处理。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R3**

第 3 轮全范围方案审计：**1 项阻断发现（B-09），无新增非阻断发现。**

当前修订不得进入实施。R4 应在现有快照 owner 内解决剩余索引提交问题，保持 16 个生产文件、1600 行增删的硬限制，记录 Revision Delta 后重新进行全范围审计。

|2|R2|yes|B-07,B-09,B-10,B-11|N-03|BLOCK|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 2 — R2 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

### B-07 撤销后的辅助 diff 仍可能阻塞消息发送

- **Violated invariant:** I2、I3。辅助快照操作必须有界结算，撤销结束后必须释放 Session 占用。
- **Evidence class:** reachable
- **Producer and execution path:** V1 `SessionRevert.revert()` 取得 `reverting` 标志，完成文件写回后继续等待 `snap.diff()`。该方法需要取得快照互斥锁，并重新执行 `add()` 和 Git diff。定时 GC 也持有同一把锁。R2 明确规定了 capture、patch、V2 files 的预算及显式写回的进程预算，遗漏了 V1 辅助 diff 和显式恢复操作的等锁期限。
- **Source evidence:** `packages/opencode/src/session/revert.ts:128-155,158-175`、`packages/opencode/src/snapshot/index.ts:312-327,394-406,547-569`、`packages/opencode/src/session/run-state.ts:111-128`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:485-489`。
- **Canonical-plan evidence:** §10-G/S、§16-G/S，`docs/plans/daemon-local-failure-isolation.md:118-120,191-193`。
- **Responsibility owner:** V1 Snapshot 操作边界和 SessionRevert 的占用生命周期。
- **Concrete behavioral consequence:** 文件已经完成撤销，但辅助 Git 操作不返回，撤销记录无法提交，`reverting` 标志一直保留；后续 `prompt_async` 会在接收消息前被拒绝。
- **Pre-R1 baseline behavior on the same path:** 当前代码会无限等待。R2 已处理明确失败后的恢复记录，但没有覆盖操作始终不返回的情况。
- **Round basis:** unresolved prior / strict class — B-07 的 V1 写回后结算仍不完整，且直接导致用户无法发送消息。
- **Minimal correction direction:** 让 V1 可选 diff 和恢复操作的等锁阶段也受现有有界操作策略约束，验证超时后恢复记录正确、占用释放、下一条消息能够接收。

### B-09 恢复后丢弃临时索引，会让已跟踪的大文件从后续快照消失

- **Violated invariant:** I2、I3。保留现有文件跟踪语义、2 MiB 限制和 `Snapshot.checkout()` 的公开契约。
- **Evidence class:** contracted
- **Producer and execution path:** 已跟踪的文件超过 2 MiB，快照 A 包含该文件。工具删除它后，快照 B 发布不含该文件的索引。随后恢复 A，R2 只在临时索引执行 checkout，完成后丢弃该索引。下一次采集从 B 开始，恢复的文件被归为 untracked，命中大文件过滤。
- **Source evidence:** `packages/core/src/snapshot.ts:77-82,130-140`、`packages/core/src/git.ts:439-486,690-744`、`packages/opencode/src/snapshot/index.ts:285-309,434-439`、`packages/opencode/test/snapshot/snapshot.test.ts:214-225`。
- **Canonical-plan evidence:** §10-G，`docs/plans/daemon-local-failure-isolation.md:118`，明确规定“实际文件恢复使用临时索引，完成后只清理不发布”。
- **Responsibility owner:** 两代快照共享索引的成功提交语义。
- **Concrete behavioral consequence:** 工作树里的文件已经恢复，后续快照却仍然认为它不存在。V2 `checkout()` 明确承诺替换快照索引，该行为也会破坏此契约。
- **Pre-R1 baseline behavior on the same path:** `checkout` 和 `read-tree` 更新实际快照索引，恢复的文件继续按 tracked 文件处理，不受仅针对 untracked 文件的大小限制。
- **Round basis:** introduced by delta — R2 为解决 B-07 新增了恢复后丢弃索引的规则。
- **Minimal correction direction:** 保留成功恢复后的索引跟踪语义，同时避免缓存提交失败抹掉恢复记录，验证已跟踪大文件删除、恢复、再次采集后的内容一致。

### B-10 当前会话的提问恢复没有接入实际重试触发点

- **Violated invariant:** I5。短暂连接故障结束后，用户仍能看到并回答正在等待的提问。
- **Evidence class:** reachable
- **Producer and execution path:** Session 页面打开或重连时，独立调用 `sync.question.sync(sessionID)`。父会话及直接子会话的请求失败后，页面只显示错误。全局 `bootstrap()` 使用另一条 `refreshBootstrapQuestions()` 路径，并明确禁止覆盖当前页面的 scoped 数据。此时全局 bootstrap 可以成功，SSE 也可以持续健康。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:470-485,528-532`、`packages/tui/src/context/sync.tsx:1344-1387,1472-1481`、`packages/opencode/src/question/index.ts:96-110`、`packages/tui/test/cli/cmd/tui/sync.test.tsx:1080-1085`。
- **Canonical-plan evidence:** §10-U、§16-U，`docs/plans/daemon-local-failure-isolation.md:125,199-200`。R2 将 scoped question 纳入恢复范围，同时仍规定仅在 bootstrap 失败时安排重试。
- **Responsibility owner:** `SyncProvider` 的 `refreshQuestionRequests()` 与现有页面作用域。
- **Concrete behavioral consequence:** 单独一次父会话或子会话提问读取失败，就可能使审批入口持续缺失；服务端工具继续等待回答，用户只能主动重新打开页面。
- **Pre-R1 baseline behavior on the same path:** 当前页面恢复失败后只能等待下一次页面打开或 SSE 重连。现有测试也需要显式调用 scoped 恢复入口。
- **Round basis:** introduced by delta / strict class — R2 新增的 scoped 恢复要求没有对应实际失败触发路径。
- **Minimal correction direction:** 在现有 scoped 读取 owner 内明确其独立传输失败如何触发恢复，并验证全局 bootstrap 成功、SSE 持续正常时仍能自动恢复待回答问题。

### B-11 V2 改用 preview 后会破坏现有撤销投影测试

- **Violated invariant:** I3，以及既有行为测试不得因方案改变而失效的验证门禁。
- **Evidence class:** contracted
- **Producer and execution path:** R2 将 `SessionRevert.stage()` 的差异计算从 `snapshot.diff()` 改为 `snapshot.preview()`。现有 `session-projector.test.ts` 直接执行真实 `stage()`，其 `Layer.mock(Snapshot.Service)` 仅提供 `capture`、`restore` 和 `diff`，调用缺失的 `preview` 会产生 `UnimplementedError`。
- **Source evidence:** `packages/core/test/session-projector.test.ts:1240-1299`、`packages/core/test/session-revert.test.ts:38-42,81-93`、`node_modules/effect/src/Layer.ts:4001-4020`。
- **Canonical-plan evidence:** §10-S、§16-S、§18，`docs/plans/daemon-local-failure-isolation.md:120,192-193,289`。测试清单和验证命令均遗漏 `session-projector.test.ts`。
- **Responsibility owner:** V2 SessionRevert 的现有测试夹具及验证清单。
- **Concrete behavioral consequence:** 即使新实现符合预期，现有投影测试仍会因缺失方法而失败，涉及文件归属、重复撤销、数据库记录和 clear 恢复的回归验证也无法完成。
- **Pre-R1 baseline behavior on the same path:** 当前 `stage()` 使用夹具已经提供的 `diff()`，能够执行既有断言。
- **Round basis:** introduced by delta — R2 改变了撤销服务所调用的接口。
- **Minimal correction direction:** 同步更新两个直接使用 Snapshot 替身的测试夹具，将 `session-projector.test.ts` 纳入 Core 验证命令，保留原有行为断言。

## Non-blocking findings

- **N-03：生产代码估算存在小幅差异。** §15 逐项相加为 **1251 行、16 个文件**，§19 写为约 1290 行。两者均在用户要求的上限内，最终仍以实际增删量为准。
- **N-01、N-02 已解决。** R2 使用 SDK 的 `reconnect` 能力判断本地 daemon，并将新增诊断决策面估算调整为 5%。

## Follow-up

保留 R1 已记录的通用 HTTP 适配器事项。本轮没有发现需要因此增加生产代码的证据。

## Rejected speculation

- 不要求把所有 `uncaughtException` 改为全局忽略。局部资源自行结算、真正未知异常保留受控退出，符合用户最后明确的要求。
- 不要求增加跨进程自动续跑、自动重发、统一异常监督器或主动删除其他进程持有的锁。
- 不要求为了缩短快照等待而改变 V2 的 publication 串行和 authority 顺序。R2 保留现有顺序、在采集源头限定预算，比 R1 的并发调整更简单。

## Requirement and traceability coverage

本轮按固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552` 重新审查 R2 全部方案、原始需求、生产入口、消费路径、测试和 Revision Delta。

### R1 阻断项复核

| 原发现 | R2 复核结果 |
|---|---|
| B-01 维护线程失败终止启动 | 已解决。明确等待线程退出、监督预约释放及任务状态确认，保留数据库所有权门禁。 |
| B-02 SDK 错误信封 | 已解决原审批列表问题。新增 scoped 提问恢复路径见 B-10。 |
| B-03 V2 提前构建快照 | 已解决。专属 Git 探测和路径准备移入有界操作。 |
| B-04 GC 对象保留 | 已解决。GC 显式使用权威索引，并加入对象存活验证。 |
| B-05 输出流迟订阅 | 已解决。明确交付已发生的错误，不依赖未来事件。 |
| B-06 执行失败与退出码 1 混淆 | 已解决。保留真实执行失败身份。 |
| B-07 文件写回后的结算 | 部分解决。V2 预览消除了同树替代成功；V1 无界等待仍需修订。 |
| B-08 原始故障反馈回路 | 已解决方案层面的缺口。新增隔离 daemon、真实 HTTP 消息、工具完成、下一轮消息和超时测试入口。 |

### 全范围覆盖

| 验收项 | 结论 |
|---|---|
| I1 管道错误和 daemon 存活 | 方案覆盖 |
| I2 有效快照及锁隔离 | B-09 |
| I3 撤销准确性和释放 | B-07、B-09、B-11 |
| I4 Shell、WS、通知、维护及可选服务 | 方案覆盖 |
| I5 TUI 恢复与正常交互 | B-10 |
| I6 生产代码预算 | 计划估算通过，已用满 16 个文件额度 |

R2 将新增的快照索引模块合并回现有 Git owner，移除 V2 runner 的额外并发修改，这两项简化合理。SDK 和 Project 的修改有实际错误信封及数据提交路径支撑。B-09 说明恢复后直接丢弃索引的简化超出了既有行为允许的范围。

本轮仅执行只读审计。已核查新增实验脚本及其调用契约，未独立执行 Bun 实验或测试。

## Primary-path and fallback verdict

**保留现有局部故障隔离方向。** 管道、快照、归档、WebSocket、通知、维护和 TUI 各自管理自己的失败，符合用户对生命周期自处理的要求。

R2 消除了两条明确的错误成功路径：Git 执行错误合成退出码 1，以及撤销后采集失败使用原树代替目标树。新增诊断决策面预计 5%，符合方案阶段限制。

剩余修订应集中在已有 owner 内完成：补齐有界等待、保留恢复后的索引语义、接通 scoped 提问恢复，以及修正受影响的测试夹具。无需再引入新的生产模块或全局恢复层。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R2**

第 2 轮全范围方案审计：**4 项阻断发现（B-07、B-09、B-10、B-11），1 项非阻断记录修正（N-03）。**

当前修订不得进入实施。R3 需记录 Revision Delta，保持生产代码不超过 16 个文件、1600 行增删，并重新接受全范围审计。

|1|R1|yes|B-01..B-08|N-01,N-02|BLOCK|ses_d6c4917e4ffext56oLtVVVNzcb|

### Plan audit 1 — R1 (ses_d6c4917e4ffext56oLtVVVNzcb)

## Blocking findings

### B-01 维护线程的局部故障仍能终止整个 daemon

- **Violated invariant:** I1、I4。维护任务失败应由维护任务自身结算，不能阻止正常会话启动。
- **Evidence class:** reachable
- **Producer and execution path:** 存在 `interrupted` 维护记录时，daemon 启动会等待恢复。维护线程在首次 `ready` 前发生临时文件操作失败，父线程的 `accepted` Promise 被拒绝，异常直接进入启动失败分支，执行 `gracefulShutdown(1, "startup-failed")`。
- **Source evidence:** `packages/opencode/src/cli/maintenance.ts:69-84`、`packages/opencode/src/cli/tui/worker.ts:222-258,336-342,730-736,764-766`、`packages/opencode/src/cli/tui/server-lock.ts:440-462`。
- **Canonical-plan evidence:** §2、§10-E、§16-E，`docs/plans/daemon-local-failure-isolation.md:45,122,192`。
- **Responsibility owner:** `worker.ts` 的维护任务监督和启动恢复流程。
- **Concrete behavioral consequence:** 即使主数据库和 HTTP 监听已经正常建立，一次维护任务的临时故障仍能导致 daemon 退出；残留任务还会在下一次启动时再次触发恢复。
- **Pre-R1 baseline behavior on the same path:** 已报告的维护失败会终止启动；空异常监听还可能使线程一直没有终态。R1 只解决了后者。
- **Minimal correction direction:** 在维护恢复 owner 内区分已经安全结算的任务失败与真正无法建立数据库所有权的启动失败，并通过真实维护线程验证失败后 daemon 仍能处理会话。

### B-02 TUI 重试遗漏 SDK 返回错误信封的路径，仍会让任务卡在审批阶段

- **Violated invariant:** I5，以及用户要求的偶发故障不能阻止任务继续。
- **Evidence class:** reachable
- **Producer and execution path:** SSE 中断期间工具发出审批请求，重连后 `bootstrap()` 拉取 `permission.list()`。该请求没有启用 `throwOnError`，网络故障会得到 `{ error, data: undefined }`，随后被 `response.data ?? []` 当作权威空列表提交。`bootstrap()` 仍能进入 `complete`，计划中的失败重试不会启动。
- **Source evidence:** `packages/sdk/js/src/v2/gen/client/client.gen.ts:90-115`、`packages/tui/src/context/sync.tsx:929-937,1337-1354,1461-1483`、`packages/tui/src/routes/session/index.tsx:340-351,1994-2003`、`packages/opencode/src/permission/index.ts:292-315`。
- **Canonical-plan evidence:** §10-U、§13-I5、§16-U，`docs/plans/daemon-local-failure-isolation.md:124,152,194`。
- **Responsibility owner:** `SyncProvider` 的状态读取及提交边界。
- **Concrete behavioral consequence:** 用户看不到待审批操作，服务端仍在等待 `Deferred`。即使连接已经恢复，任务也无法继续。`session.list()` 同样存在把传输失败提交为空列表的问题。
- **Pre-R1 baseline behavior on the same path:** 当前代码已经会丢失这类恢复数据；R1 仅处理进入 `.catch()` 的失败，遗漏了实际 SDK 的另一种失败返回。
- **Minimal correction direction:** 让必要的状态读取在提交前识别真实传输失败，保留原状态并进入同一个恢复流程，增加审批列表单次断连后恢复的行为测试。

### B-03 V2 快照在执行预算建立前就能阻塞整个 Session

- **Violated invariant:** I2、I3。辅助快照失败或超时不得阻止正常消息执行。
- **Evidence class:** reachable
- **Producer and execution path:** V2 接纳输入后，`SessionExecutionLocal` 构建 Location 服务图；该图直接包含 `Snapshot.node`。快照 Layer 初始化期间就执行 `git.repo.discover()` 和 `fs.realPath(...).pipe(Effect.orDie)`，此时尚未进入 `capture()`，也没有进入计划规定的 30 秒预算。
- **Source evidence:** `packages/core/src/session/execution/local.ts:18-30`、`packages/core/src/location-services.ts:46-84`、`packages/core/src/snapshot.ts:87-100,125-145`、`packages/core/src/git.ts:184-203,973-998`。
- **Canonical-plan evidence:** §6、§10-G、§10-S、§16-G/S，`docs/plans/daemon-local-failure-isolation.md:76-77,117-119,188-189`。
- **Responsibility owner:** `packages/core/src/snapshot.ts` 的快照资源初始化。
- **Concrete behavioral consequence:** 快照自身的 Git 探测不返回，或者工作树规范化遇到临时 I/O 错误，都会使已接纳的消息无法进入 runner。纯读取任务也会经过这条路径。
- **Pre-R1 baseline behavior on the same path:** 快照初始化直接参与整个 Location 的构建，失败能够阻断 drain；R1 的采集预算尚未覆盖首次偏离点。
- **Minimal correction direction:** 把快照专属的仓库探测和路径准备纳入快照自身的可失败、有界操作，并验证该准备阶段失败时正常 Session 仍能执行。

### B-04 新索引缓存与现有 Git GC 的对象保留规则冲突

- **Violated invariant:** I2、I3。成功发布的索引必须持续引用有效对象，既有快照不能因新缓存设计失效。
- **Evidence class:** contracted
- **Producer and execution path:** R1 将最新成功索引发布到独立缓存，原 `index` 永远保持只读。现有定时清理执行 `git gc --prune=7.days`。Git 默认以 `$GIT_DIR/index` 为索引，并保护该索引引用的对象；独立缓存文件不会自动获得相同的对象保留语义。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:23,312-327,791-796`、`packages/opencode/src/project/bootstrap.ts:27,40`；Git 官方 [git-gc](https://git-scm.com/docs/git-gc) 和 [GIT_INDEX_FILE](https://git-scm.com/docs/git) 契约。
- **Canonical-plan evidence:** §10-G、§11、§12，`docs/plans/daemon-local-failure-isolation.md:117,130-140`，其中把 GC 与无索引操作归在一起。
- **Responsibility owner:** 两代快照共享的索引所有者及现有 `Snapshot.cleanup()`。
- **Concrete behavioral consequence:** 仅由新缓存引用、未进入用户仓库的快照对象，在超过清理期限后可能被回收。后续采集继续复用该缓存时，将引用缺失对象，影响建树和恢复。
- **Pre-R1 baseline behavior on the same path:** 最近一次成功更新写入默认快照索引，GC 能看到它引用的对象。R1 改变了这一条件。
- **Minimal correction direction:** 让定时 GC 使用同一权威成功索引作为对象保留依据，并验证清理后未变化文件仍可正常建树和恢复。

### B-05 输出流提前报错后，迟订阅消费者可能永久等待

- **Violated invariant:** I1。局部管道错误必须完成所属操作的失败结算。
- **Evidence class:** reachable
- **Producer and execution path:** 输出源报错后，spawner 执行 `tap.destroy(error)`。如果错误发生在 `NodeStream` 订阅之前，常驻监听能接收该错误，但后续 `NodeStream.fromReadable` 只检查 `readableEnded`，随后等待未来的 `readable/error/end`，不会读取已经发生的错误。
- **Source evidence:** `packages/core/src/cross-spawn-spawner.ts:213-219,263-300`、`node_modules/@effect/platform-node-shared/dist/NodeStream.js:211-239`、`packages/core/src/windows-shell-output.ts:504-511,569-586`。迟订阅和根进程退出后的输出失败分别已有测试契约：`packages/core/test/effect/cross-spawn-spawner.test.ts:324-340`、`packages/core/test/process/windows-shell-output.test.ts:132-149`。
- **Canonical-plan evidence:** §10-P、§16-P、§18，`docs/plans/daemon-local-failure-isolation.md:116,187,208`。
- **Responsibility owner:** `cross-spawn-spawner.ts` 的输出流适配边界。
- **Concrete behavioral consequence:** daemon 可以存活，但调用者仍可能等不到输出终态，命令无法完成，正好违反用户对局部失败自行处理的要求。
- **Pre-R1 baseline behavior on the same path:** 提前发生的裸露 `error` 可以逃逸；R1 只写明常驻监听，尚未规定如何向迟订阅者交付已发生的失败。
- **Minimal correction direction:** 在现有输出适配边界保留并交付真实失败终态，验证先报错、后订阅时消费者有界失败且其他命令正常。

### B-06 V1 的 `check-ignore` 仍无法区分真实退出码和进程执行失败

- **Violated invariant:** I2。忽略规则查询失败不能被解释成所有候选文件都允许进入快照。
- **Evidence class:** reachable
- **Producer and execution path:** `AppProcess.run` 出现启动、传输等执行错误时，V1 的 `git()` 包装器合成 `code: 1, text: ""`。而 `git check-ignore` 的真实退出码 1 恰好表示没有文件被忽略。R1 规定接受 0/1，未规定消除这两个结果之间的混淆。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:81-129,271-309`、`packages/core/src/process.ts:189-202`、`packages/core/src/git.ts:491-528`；Git 官方 [check-ignore 退出码契约](https://git-scm.com/docs/git-check-ignore)。
- **Canonical-plan evidence:** §10-G、§12、§16-G，`docs/plans/daemon-local-failure-isolation.md:118,142,188`。
- **Responsibility owner:** V1 Snapshot 的 Git 调用边界。
- **Concrete behavioral consequence:** 一次偶发查询故障后，后续 Git 命令恢复正常时，仍可能把未经有效忽略规则检查的文件写入快照并发布为成功。
- **Pre-R1 baseline behavior on the same path:** 已存在执行失败伪装为退出码 1 的行为，属于 R1 明确承诺修复的失败处理范围。
- **Minimal correction direction:** 保留进程执行失败与真实 Git 退出结果的区别，仅接受实际运行得到的 0/1，并分别验证两种结果。

### B-07 撤销已经修改文件后，后续快照失败的结算规则缺失

- **Violated invariant:** I3。不能把真实文件变更记录为无变化，也不能因辅助操作失败丢失恢复依据。
- **Evidence class:** reachable
- **Producer and execution path:** V2 `SessionRevert.stage()` 先执行 `snapshot.restore()`，之后再次 `capture()`；当前代码在第二次采集失败时使用 `?? original`，把原树与自身比较。V1 同样先写回文件，再执行 `snap.diff()`，最后才持久化撤销记录。R1 还引入了实际写回完成后的独立索引缓存发布步骤。
- **Source evidence:** `packages/core/src/session/revert.ts:78-105,109-121`、`packages/core/src/session/projector.ts:670-684`、`packages/opencode/src/session/revert.ts:128-152`、`packages/opencode/src/snapshot/index.ts:547-569`。
- **Canonical-plan evidence:** §10-G/S、§16-S、§20，`docs/plans/daemon-local-failure-isolation.md:117-119,189,221`。
- **Responsibility owner:** 两代 `SessionRevert` 的写回和撤销记录提交边界。
- **Concrete behavioral consequence:** 文件已发生真实变化，随后一次超时可能发布虚假的空 diff；新缓存发布失败若直接中止调用，还可能让已经完成的文件写回缺少对应恢复记录。
- **Pre-R1 baseline behavior on the same path:** V2 已有 `?? original` 的替代成功路径。R1 新增采集超时和缓存发布失败，使这个问题在更多情况下可达。
- **Minimal correction direction:** 明确文件写回后的恢复记录如何保留，消除同树替代成功，并验证写回后采集或缓存发布失败仍能正确恢复文件。

### B-08 现有验证方案不足以验收原始断连场景和超时隔离

- **Violated invariant:** I1–I5，以及仓库要求的原始故障反馈回路和行为敏感测试。
- **Evidence class:** contracted
- **Producer and execution path:** §18 的 daemon 探针直接调用 `AppProcess.run`，后续操作是 `git --version` 和健康检查。§16 将真实快照、工具结算、后续输入拆成不同测试，未规定通过同一个运行中的 daemon 验证真实消息链。30 秒预算也缺少 Git 不返回、等待互斥锁超时、取消后再次成功的明确测试。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:220-245,325-328,529-539`、`.opencode/templates/canonical-plan.md:89,156-168,175-182`、`packages/opencode/test/cli/tui/daemon.test.ts:332-375`、`packages/opencode/test/session/snapshot-tool-race.test.ts:130-195`、`packages/core/test/process/process.test.ts:188-210`。
- **Canonical-plan evidence:** §16、§18，`docs/plans/daemon-local-failure-isolation.md:183-194,202-213`。
- **Responsibility owner:** 方案的行为验收和实验记录。
- **Concrete behavioral consequence:** 即使所有列出的探针分别通过，仍可能出现 PID 存活但原消息未完成、后续消息不能执行、超时后锁未释放。记录中的 `bun -e` 也缺少可直接复验的完整脚本或稳定入口。
- **Pre-R1 baseline behavior on the same path:** 现场的真实失败是有活跃会话时共享 daemon 退出。现有进程超时测试还明确排除了 Windows。
- **Minimal correction direction:** 补齐可重复的隔离实验入口，明确同一 daemon 上的真实工具消息、终态、下一条消息和超时释放验收，并让维护线程测试经过实际生产入口。

## Non-blocking findings

- **N-01：本地 daemon 的识别条件需要写清。** `packages/tui/src/context/sdk.tsx:215-227` 没有向 SyncProvider 暴露 `reconnect` 能力，而 `packages/opencode/src/cli/cmd/tui.ts:642-659` 允许本地 daemon 使用外部 URL。修订时应明确本地恢复策略的适用范围，避免仅凭主机名改变 attach 行为。
- **N-02：诊断占比记录不准确。** §11 将诊断分支统一估为 0%，但 §10-E 包含新增异常诊断。按照 `.opencode/policy/first-principles-engineering.md:283-288`，当前尚未证明超过 10% 上限，作为记录修正处理。

## Follow-up

- 保留现有通用 HTTP 适配器。当前方案没有改变它的资源契约，人工构造的 socket 异常不足以要求新增 HTTP 恢复层。
- 跨进程任务续跑、消息重放和持久化投递改造不纳入本次修复。用户已经明确不要求全面自动恢复。

## Rejected speculation

- 不要求全局忽略 `EPIPE`、`ECONNRESET` 或所有 `uncaughtException`。进程级回调无法可靠结算已经中断的业务操作。
- 不要求删除真实用户仓库的 Git 锁。用户明确允许跳过锁，独立快照索引符合这一授权。
- 不要求增加统一监督器、第二套 Git 实现、备用消息发送通道或新的恢复配置。

## Requirement and traceability coverage

**现场根因已确认。** 直接核对本机 `opencode.log`，17:54:17 至 18:04:57 的五次异常停机均对应同一个私有快照 `index.lock`、Git 退出码 128、写管道 `EPIPE` 和 `uncaughtException`。另一次为主动 `daemon-stop`。

对应日志行分别为：

- `opencode.log:8337982-8337995`
- `opencode.log:8338456-8338467`
- `opencode.log:8339439-8339455`
- `opencode.log:8340024-8340059`
- `opencode.log:8340397-8340401`

检查了原始需求全文、固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`、R1 全部生产文件组及其直接生产者、消费者和测试。

| 要求 | 审计结果 | 结论 |
|---|---|---|
| I1 资源错误局部结算、daemon 持续运行 | B-01、B-05、B-08 | 未通过 |
| I2 快照锁隔离、有效建树、后续消息 | B-03、B-04、B-06 | 未通过 |
| I3 撤销准确性、取消和释放 | B-04、B-07、B-08 | 未通过 |
| I4 Shell、WS、插件、维护及可选服务隔离 | Shell、WS、通知 hook、mDNS 的责任归属合理；维护恢复仍有退出路径 | 部分通过 |
| I5 TUI 恢复、草稿和主动停机 | B-02；既有草稿保留路径可复用 | 未通过 |
| I6 生产代码预算 | 计划合计 16 个文件、约 1015 行增删 | 计划估算通过 |

此次为 R1 首轮全范围方案审计。未执行非 Git 命令，未修改文件，方案中的运行实验仍需按 B-08 补齐可复验证据。

## Primary-path and fallback verdict

**主修复方向成立，完整方案尚未通过。**

应保留的核心方向：

1. 创建管道的 spawner 管理完整流生命周期。
2. 快照模块独立管理自己的索引，跳过遗留锁。
3. 各资源自行结算失败，避免把错误交给统一进程层。
4. TUI 恢复只读状态，不自动重放有副作用的请求。

最简单的修订方向是继续强化这些现有 owner，优先消除阻塞、错误成功和恢复记录丢失，不增加新的全局协调层。尤其需要处理 B-06、B-07 中仍然存在的替代成功语义。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R1**

本轮共 **8 项阻断发现、2 项非阻断记录修正**。

当前修订不得进入实施。下一修订需保持原始需求、固定基线及 **16 个生产文件、1600 行增删**的硬限制，记录 Revision Delta，并重新接受全范围独立审计。


## 23. Implementation Evidence

### Actual Files and Diff

基准 81b6d24d7b5efd7af7afb1d033dc833832ab9552。生产 16 个文件 +513/-501 共 1014；测试 17 个文件 +459/-7（含新增 digitalocean.test.ts）。具体路径及各文件用途见 §15–16，实际 numstat：

```text
32	32	packages/core/src/cross-spawn-spawner.ts
91	16	packages/core/src/git.ts
5	4	packages/core/src/session/revert.ts
77	97	packages/core/src/snapshot.ts
32	30	packages/opencode/src/cli/tui/worker.ts
18	10	packages/opencode/src/plugin/digitalocean.ts
6	2	packages/opencode/src/plugin/index.ts
4	3	packages/opencode/src/plugin/openai/ws.ts
23	19	packages/opencode/src/server/mdns.ts
3	2	packages/opencode/src/session/processor.ts
2	1	packages/opencode/src/session/revert.ts
84	183	packages/opencode/src/snapshot/index.ts
33	45	packages/opencode/src/tool/shell.ts
11	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
83	51	packages/tui/src/context/sync.tsx
27	0	packages/core/test/effect/cross-spawn-spawner.test.ts
17	0	packages/core/test/git.test.ts
12	0	packages/core/test/process/process.test.ts
1	1	packages/core/test/session-projector.test.ts
11	1	packages/core/test/session-revert.test.ts
29	0	packages/core/test/snapshot.test.ts
73	2	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
3	1	packages/opencode/test/plugin/trigger.test.ts
15	0	packages/opencode/test/server/httpapi-mdns.test.ts
29	0	packages/opencode/test/session/revert-compact.test.ts
33	0	packages/opencode/test/session/snapshot-tool-race.test.ts
73	0	packages/opencode/test/snapshot/snapshot.test.ts
24	0	packages/opencode/test/tool/shell.test.ts
2	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
64	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
26	0	packages/opencode/test/plugin/digitalocean.test.ts
```

### Red-Green Test Evidence

- P：核心早退 stdin 原 EPIPE，daemon 真实 Git 探针 ping 原 unreachable；输出订阅前注入 pipe lost 原逃逸及超时。修复后 128、stderr、下一命令和同 PID ping 均完好，迟订阅报原始错误。
- G/S：原 V1 旧锁得到空 hash、V2 undefined；check-ignore 故障原发布树/返回 skipped:[]，坏树原误删，V1 缺失基线真实文件从 after 改回 before、V2 调用了 restore，处理器无起始树却发出结束树。现在有效树与撤销按原归属，真实失败不发布，guard 释放。原 diff 写 exclude 遇 EISDIR 失败，现可连续调用。空 patches 回归首次失败（空仓发布标识），修复为无文件时不启动事务。V2 超时注入曾暴露 TimeoutError.message 为空导致 Schema 构造失败，按实际 cause 转字符串后重验。
- A/W：首写故障原中断，追加路径 ENOENT 对照使用不存在的目录（Bun 对空追加到目录可能不实际写），现真实 exit/输出可见且不宣传路径；WS 成功后非法帧原抛 invalid UTF-8，现失效后下一次正常。
- E/N：真实插件加载后坏 hook 原切断后续收件，现同步交付且异步失败独立处理。维护线程 checkpoint 前抛错原无终态，普通失败原退出；初次 mkdir 注入属 busy 门禁，改为在 checkpoint rename 注入普通故障，均复验真实 GET /session 200。mDNS 原 EADDRINUSE、OAuth null 原 TypeError，现健康/400 和授权失败。修正测试构建期间的重复注入、类型与语法错误。
- U：原审批读失败丢请求，子提问超时；现不需第二次 SSE，旧状态保留并恢复响应。另覆盖初始 bootstrap 独立瞬断。未在真实用户状态做破坏性试验。

### Verification Commands and Results

执行 §18 包内命令，长 Git 组设 --timeout 90000。Bun 1.4.4 Windows。最终 758 pass、5 skip、0 fail。仓库测试原有 Windows 平台/条件跳过，未新增跳过。TUI 旧夹具打印缺少临时 KV 文件警告。三包 bun typecheck 均成功，git diff --check 通过。按组：

- core: `bun test ./test/process/process.test.ts ./test/effect/cross-spawn-spawner.test.ts` — 61 pass
- core: `bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts --timeout 90000` — 138 pass
- opencode: `bun test ./test/cli/tui/daemon.test.ts` — 50 / 2 skip pass
- opencode: `bun test ./test/snapshot/snapshot.test.ts ./test/session/snapshot-tool-race.test.ts ./test/session/processor-effect.test.ts ./test/session/revert-compact.test.ts --timeout 90000` — 124 / 3 skip pass
- opencode: `bun test ./test/tool/shell.test.ts` — 265 pass
- opencode: `bun test ./test/plugin/openai-ws.test.ts` — 34 pass
- opencode: `bun test ./test/plugin/trigger.test.ts` — 2 pass
- opencode: `bun test ./test/server/httpapi-mdns.test.ts` — 4 pass
- opencode: `bun test ./test/plugin/digitalocean.test.ts` — 1 pass
- tui: `bun test ./test/cli/cmd/tui/sync.test.tsx ./test/context/sdk-reconnect.test.tsx ./test/cli/cmd/tui/prompt-submit-transport.test.tsx` — 79 pass

独立缓存探针：启动时注入 Git discover 永不返回，V2 layer 仍可构造；用真实阻塞子进程替换 write-tree，取消与 30s 超时均回收 PID 且下一次成功，包括不可中断调用方（31.3–31.4s）。两个进程同目录锁竞争约 7s 有界返回、释放后正常；真实 2100000 B 已跟踪文件删除、恢复、大文件重采、GC 后可用，注入一次 EBUSY 同样成功。

### Original Feedback-Loop Result

§18 两种真实隔离 daemon 均重跑：1,572,864 字节 Git pathspec 拒绝时 health 200→200，无进程级异常，退出码 128、后续 0。真实 Session+TestLLMServer：旧锁保持，第一轮 write completed、probe.txt=done、第二轮 next ok、health=true、模型 3 次，未杀用户进程。额外在同一脚本中对撤销后的 git diff --cached 注入阻塞子进程：31.1s 后原树和路径存在、撤销文件缺失符合预期、unrevert 后恢复，下一条完成。初版 mock 捕获动态 import 绑定导致建会话超时，改为捕获原 spawn.bind 后验证注入标记。

### Actual Secondary and Replacement Path Inventory

同 §11。用活动索引世代代替固定 index 写入；保留旧种子只读，显式文件写回前发布，采集完成后发布，GC 看活动代。去掉无效退出码合成、V2 同树替代、V1 树查询失败当作缺失、空 Worker 监听与只在收尾监听归档。SDK 只重取只读状态，未增加备用成功、统一调度或错误码放行。保留用户 stop、真正未知 fatal、既有 provider 兼容。

### Remaining Unverified Items

未在其他 OS、用户实际目录或已安装二进制上注入故障；未做跨主机、进程崩溃自动续跑和真实外网验证。Follow-up 见 §20。

### R5 实现返工与复验（第二轮提交，2026-12-21）

用户增量约束：“[guard] 仅修复本次修改引入的违规或测试失败。”。只处理本次新增的检查违规与原审计要求；既有夹具保留顺序，不动 Guard 规则、基线或用户文件。

- B-01/08：授权范围和目标来自已归属的工具变更，V2 真实树预览与写回使用同一份路径；不在预览后用写回前工作树的忽略规则二次过滤。常规 capture/files/diff 的 ignore 契约不变。新增实际 Git、内存 Session 表、投影、stage/clear 测试，模拟两次操作（写文件，再改忽略规则）与写回后 capture 不可用；红测缺少 a.txt，修正后两个文件均进入持久记录，内容和 patch 校验通过。
- B-02/03：V1 精确 restore 复用同一选择性 revert，空路径不写回，原未指定路径按目录。删除文件的 redo 基线失败，现只删除已查证缺失的目标。V2 在写前按批先查树，存在者只 checkout 一次；真正失败不再转逐文件重试。
- B-04：V2 用 SnapshotCommand 限定整个 Git 准备与收尾的子进程强杀期限，和私有索引环境独立；V1 补齐 cat-file。普通 Git 不启用。B-06：启动维护任务失败时复查锁目录实际不存在，记录不可读或目录残留不予放行；真实线程注入验证故障日志、可再取得租约及 GET /session。N-01/02 已处理。
- B-05/07：独立列表断连原拒绝并影响后续交互，现在保留数据，交给该 Provider 既有读重试，独立刷新仍可结束。非本地或非传输错误的 workspace 列表维持既有提交约定。独立重连全量 sync 的另一处 status 旧行为为 Follow-up。
- 首轮 758 通过为历史记录；本轮复跑相同整组命令（§23 目录、参数）：Core 管道 61、Core Git/快照/会话 139、Daemon 50、V1 快照/会话 125、Shell 265、WS 34、事件 2、mDNS 4、OAuth 1、TUI 80；合计 761 pass / 5 skip / 0 fail。三包 bun typecheck、git diff --check、根目录 bun script/guard/check.ts . --files <下列33个文件逗号分隔> 均通过，0 个 guard 错误/提示。初次检查中原有 mock、swallow 因插入用例而变化，已将新用例独立并对外部依赖用局部 fixture；未修改存量业务或校验逻辑。真实隔离 daemon 的 §18 两探针再验仍为 200→200、RESULT 128 true 0、write completed、两轮 stop、后续 next ok、3 hits。路径分类和未验项仍如上。生产 16 文件 +647/-558=1205；测试 17 文件 +589/-5。返工后 numstat：

```text
32	32	packages/core/src/cross-spawn-spawner.ts
120	31	packages/core/src/git.ts
6	6	packages/core/src/session/revert.ts
75	97	packages/core/src/snapshot.ts
39	29	packages/opencode/src/cli/tui/worker.ts
33	13	packages/opencode/src/plugin/digitalocean.ts
6	2	packages/opencode/src/plugin/index.ts
12	11	packages/opencode/src/plugin/openai/ws.ts
26	18	packages/opencode/src/server/mdns.ts
21	20	packages/opencode/src/session/processor.ts
2	1	packages/opencode/src/session/revert.ts
88	191	packages/opencode/src/snapshot/index.ts
51	44	packages/opencode/src/tool/shell.ts
15	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
112	57	packages/tui/src/context/sync.tsx
27	0	packages/core/test/effect/cross-spawn-spawner.test.ts
17	0	packages/core/test/git.test.ts
12	0	packages/core/test/process/process.test.ts
1	1	packages/core/test/session-projector.test.ts
86	1	packages/core/test/session-revert.test.ts
29	0	packages/core/test/snapshot.test.ts
89	0	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
3	1	packages/opencode/test/plugin/trigger.test.ts
17	0	packages/opencode/test/server/httpapi-mdns.test.ts
29	0	packages/opencode/test/session/revert-compact.test.ts
34	0	packages/opencode/test/session/snapshot-tool-race.test.ts
89	0	packages/opencode/test/snapshot/snapshot.test.ts
24	0	packages/opencode/test/tool/shell.test.ts
2	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
83	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
27	0	packages/opencode/test/plugin/digitalocean.test.ts
```

### R5 实现返工与复验（第三轮提交，2026-12-21）

- 实现 B-09：V1 对有文件的撤销在同一快照互斥内先按授权路径校验原始树；存在于磁盘但未纳入恢复树的路径视为未取得恢复依据，此次文件撤销在写回之前失败，归还会话资格。真实夹具原先覆盖了该忽略文件，修正后文件仍为 after、撤销标志未发布，可继续使用会话。
- 实现 B-10：两代共用的索引准备在 restore 缺少种子时由同一 AppProcess 调 Git read-tree --empty，在发布前建立有效索引。缓存内真实 V2 新建空仓、首次 restore 空文件表、写入后 capture 的对照从复制 ENOENT / undefined 变为有效树 e63dbadbaba014ad3ffba9e477a2316a9ff2ee68；此为中间实现回归的隔离复验，不将临时方案特有断言加入测试。
- 实现 B-11：V1 可选 diff 在会话边界省略空值；真实保存的记录原为 ""，修正后 undefined，原树和恢复路径仍存在，unrevert 可恢复内容。
- 最终复验 §23 相同参数：V1 快照会话 127 通过、3 跳过，Core Git 与会话 139 通过，daemon 50 通过、2 跳过。其余组沿用上轮同版通过结果。合计 763 通过、5 原有条件跳过、0 失败。三包类型检查、33 文件完整 guard（0 错误/0 提示）及 git diff --check 全通过。两种真实隔离 daemon 路径仍为 write completed 后下一轮 next ok (hits=3)，128/后续0，health 200→200。没有新增备用成功路径，未验项和 Follow-up 仍同上。
- 最终生产 16 个文件 +684/-565=1249 行；测试 17 文件 +649/-6。基线未变。最终 numstat：

```text
32	32	packages/core/src/cross-spawn-spawner.ts
130	31	packages/core/src/git.ts
6	6	packages/core/src/session/revert.ts
78	98	packages/core/src/snapshot.ts
39	29	packages/opencode/src/cli/tui/worker.ts
33	13	packages/opencode/src/plugin/digitalocean.ts
6	2	packages/opencode/src/plugin/index.ts
12	11	packages/opencode/src/plugin/openai/ws.ts
26	18	packages/opencode/src/server/mdns.ts
21	20	packages/opencode/src/session/processor.ts
3	2	packages/opencode/src/session/revert.ts
111	196	packages/opencode/src/snapshot/index.ts
51	44	packages/opencode/src/tool/shell.ts
15	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
112	57	packages/tui/src/context/sync.tsx
27	0	packages/core/test/effect/cross-spawn-spawner.test.ts
17	0	packages/core/test/git.test.ts
12	0	packages/core/test/process/process.test.ts
1	1	packages/core/test/session-projector.test.ts
86	1	packages/core/test/session-revert.test.ts
29	0	packages/core/test/snapshot.test.ts
89	0	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
3	1	packages/opencode/test/plugin/trigger.test.ts
17	0	packages/opencode/test/server/httpapi-mdns.test.ts
89	1	packages/opencode/test/session/revert-compact.test.ts
34	0	packages/opencode/test/session/snapshot-tool-race.test.ts
89	0	packages/opencode/test/snapshot/snapshot.test.ts
24	0	packages/opencode/test/tool/shell.test.ts
2	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
83	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
27	0	packages/opencode/test/plugin/digitalocean.test.ts
```

### R6 实施与复验（独立实现审计第 4 轮，用户追加 1 轮）

与 R5 相比仅修改 O/snapshot/index.ts、O/session/revert.ts 和对应的两个测试文件。去掉先恢复上次文件再撤销本轮的双写流程，恢复、撤销和重做共用一份按路径选择的最终清单。私有快照仅为实际删除绑定原树和缺失集合。旧记录无确切依据、失效链接或后续批次查树失败时，首次文件写回前即停止。I1–I6 的其余路径及 §23 未验证项不变。

命令在 packages/opencode 下执行，临时文件位于 D:/Temp/opencode，不复制工作树。第一个命令通过 Bun preload 仅读取固定提交中任务源码到内存，保留实际测试夹具。先前把 --config 放在 test 之后未装载基线，已按下列命令纠正并核实原版 session/revert.ts 及 snapshot/index.ts 都已加载。第二个命令使用实际服务及隔离临时 Git 仓库，覆盖 §18 的三项（方案 N-05）、真实删除、连续删除和后批次无效树。

```powershell
if (-not (Test-Path -LiteralPath 'D:\Temp\opencode')) {throw 'missing temp'}
$env:TEMP='D:\Temp\opencode'
$env:TMP='D:\Temp\opencode'
bun --config=D:/Temp/opencode/isolation-293ae3d9d001-bunfig.toml test ./test/session/revert-compact.test.ts --timeout 90000 -t 'selective redo'
bun test D:/Temp/opencode/isolation-293ae3d9d001-revert.test.ts --timeout 90000
```

- R1 对选择性重做的真实会话断言报 Expected false / Received true，目标仍存在。R6 定向 5 通过，目标删除且无关内容保留。缓存对照从 R5 的 3 通过 3 失败变为 6 通过、0 失败，21 项断言。旧记录从成功误删改为保留文件与边界；连续撤销失败 b 保持 b0，后批次坏树时 a 保持 after；失效链接实际保留。临时断言不进入仓库。
- R6 复跑同组 V1 快照/会话 127 通过 3 跳过，daemon 50 通过 2 跳过；未变组沿用 §23 最新记录，合计 763 通过 5 原有条件跳过 0 失败。三包 bun typecheck、根目录 33 文件完整 Guard（0 错误 0 提示）、git diff --check 通过。§18 两种隔离消息及 daemon 探针：write completed、下一轮 stop、3 hits；Git 128 后命令 0，同进程 health 200→200、无 fatal。
- 生产 16 个文件 +750/-611，共 1361 行；测试 17 个 +658/-6。工作分支新提交 a3085182247dc938af18c781ab7a1f7516538032 涉及 Mermaid 等 6 个无关文件，固定 R1 基线至当前 HEAD 在本次路径上差异为空。固定基线 numstat：

```text
32	32	packages/core/src/cross-spawn-spawner.ts
130	31	packages/core/src/git.ts
6	6	packages/core/src/session/revert.ts
78	98	packages/core/src/snapshot.ts
39	29	packages/opencode/src/cli/tui/worker.ts
33	13	packages/opencode/src/plugin/digitalocean.ts
6	2	packages/opencode/src/plugin/index.ts
12	11	packages/opencode/src/plugin/openai/ws.ts
26	18	packages/opencode/src/server/mdns.ts
21	20	packages/opencode/src/session/processor.ts
12	8	packages/opencode/src/session/revert.ts
168	236	packages/opencode/src/snapshot/index.ts
51	44	packages/opencode/src/tool/shell.ts
15	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
112	57	packages/tui/src/context/sync.tsx
27	0	packages/core/test/effect/cross-spawn-spawner.test.ts
17	0	packages/core/test/git.test.ts
12	0	packages/core/test/process/process.test.ts
1	1	packages/core/test/session-projector.test.ts
86	1	packages/core/test/session-revert.test.ts
29	0	packages/core/test/snapshot.test.ts
89	0	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
3	1	packages/opencode/test/plugin/trigger.test.ts
17	0	packages/opencode/test/server/httpapi-mdns.test.ts
115	1	packages/opencode/test/session/revert-compact.test.ts
34	0	packages/opencode/test/session/snapshot-tool-race.test.ts
72	0	packages/opencode/test/snapshot/snapshot.test.ts
24	0	packages/opencode/test/tool/shell.test.ts
2	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
83	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
27	0	packages/opencode/test/plugin/digitalocean.test.ts
```

### R6 父子路径核对

同一个隔离仓依次把 foo/bar 变为文件 foo、再变回目录 foo/bar。两次均由真实 Snapshot.patch 生成父子路径，并经工具和会话持久化。执行以下命令分别得到：R6 误报 File missing from recovery snapshot: foo；固定 R1 源码能完成撤销与重做。对应 §10 已要求复用的父子分批规则，仅作为中间回归的临时验证。

```powershell
if (-not (Test-Path -LiteralPath 'D:\Temp\opencode')) {throw 'missing temp'}
$env:TEMP='D:\Temp\opencode'
$env:TMP='D:\Temp\opencode'
bun test D:/Temp/opencode/isolation-293ae3d9d001-parent.test.ts --timeout 90000
bun --config=D:/Temp/opencode/isolation-293ae3d9d001-bunfig.toml test D:/Temp/opencode/isolation-293ae3d9d001-parent.test.ts --timeout 90000
```

### R6 第五轮实现复验

第四轮后仅修改 O/snapshot/index.ts，去掉恢复依据检查自行按 100 条切分的循环。原树、目标树均通过同一 prepare 按顺序、同树、父子路径不相交和每批上限分批；写前拿到完整的恢复与缺失集合。仍以固定 R1 为基线。审计时生产 16 文件 +745/-613=1358 行，测试 17 文件 +658/-6；与上一轮相比只有此生产文件的计数变为 163 / 238（新增 / 删除）。

- 在 packages/opencode 复跑上段父子路径对照，原回归从误拒绝变为 1 通过、5 断言。再执行 `bun test D:/Temp/opencode/isolation-293ae3d9d001-steps.test.ts --timeout 90000`（同上环境），连续撤销切换边界并重做，1 通过、7 断言；同一临时夹具用上段固定基线加载器也通过。第四轮的 6 个隔离场景再次通过，共 21 个断言。
- V1 快照与会话组 127 通过、3 个原有条件跳过。其余采用同版结果，合计 763 通过、5 跳过、0 失败。修改包 bun typecheck、全 33 文件 Guard（0 错误、0 提示）、git diff --check 通过。两个真实隔离探针均再次通过：Git 128 后命令 0，同 PID 健康检查 200→200，无 fatal；文件写入完成并能答复下一条消息，3 次模型请求。

### 提交门禁的排版调整

首次提交时，暂存区检查在 10 个文件报 added-line-length。仅对命中的新增行换行、缩进，插件测试继续使用按行拼接的原有夹具。复核生产代码仅有空白变动；测试逻辑及断言、Guard 规则和基线不变。按 §23 的 10 组包内测试与三包类型检查全部重跑，763 通过、5 条件跳过、0 失败，全部 exit 0。git diff --check 通过。

用户再次确认“生产代码的修改行数不超过1600行”。最终按固定基线计算，生产 16 文件 +801/-613，合计 **1414 / 1600**；测试 17 文件 +711/-6。审计原文中的 1358 是排版前的计数。

### R9 公共路径复核与验证

用户新要求的对照点为 7278148eadd，累计仍按固定 R1 的实现前提交。两代共用 C/git.ts:106、125 的目录项判断与批量恢复，删除了 V1/V2 各自的查树和按批写入循环；C/session/revert.ts、C/snapshot.ts 传递限于新纳入路径的原树校验范围，O/snapshot/index.ts 重做复用同一份原树结果，O/session/revert.ts 与快照生产者使用平台路径分隔符。Git 命令上下文、删除权限、旧记录与撤销凭据仍在原模块，没有备用成功路径。未扩展协议、依赖、用户配置和线上数据。工具元数据聚合对反斜杠的旧处理（C/session/tool-diffs.ts:20）另列后续；§20 两个独立事项保持原范围。

- §18 后批坏树的 core 测试对固定基线和 7278148eadd 两次均红，实际 user edit 被还原成 before。落入 C/test/git.test.ts 后先红再绿；最终两个断言通过。V1 同一删除重做 Git trace 从两次 ls-tree 到一次，保留兄弟文件。两代查询后才写入，不保证 checkout 自身失败时存在事务回滚。
- 在 packages/core 运行 §18 ponytail-297a-v2.test.ts，重建后忽略场景从 stage Success present false 到 stage Failure present true。另运行 bun test D:/Temp/opencode/ponytail-297a-v2-delete.test.ts --timeout 90000，真实删除及连续 stage/clear 通过。packages/opencode 下复跑 §18 的 ponytail-297a-redo.test.ts（不传 -t），以及 §23 的 parent、steps 三项夹具，分别为 6/1/1 通过，21/5/7 个断言。
- O/test/snapshot/snapshot.test.ts 增加真实 POSIX 字面反斜杠路径的 patch/revert 用例，本机 Windows 条件跳过。packages/opencode 下执行 bun --config=D:/Temp/opencode/ponytail-297a-posix.toml test D:/Temp/opencode/ponytail-297a-posix.test.ts --timeout 90000，缓存夹具仅提供 POSIX 路径与 Git 文件输入，调用实际服务，选出的 checkout 路径从错误的目录形式转为保留反斜杠，两项断言通过。WSL 原生 Git 对照通过，未执行 Linux 原生 Bun 全链路。
- 同一批十个测试组共 764 通过、6 条件跳过（含本次 POSIX）、0 失败。三包各自 bun typecheck、33 文件完整 Guard、固定基线 git diff --check 通过。§18 隔离 daemon 连续消息探针、Git 128→后续 0 且同 PID 可用的 daemon 用例再次通过。最终固定基线 16 个生产文件 +842/-644=1486 行、17 个测试文件 +760/-6；相对 7278148eadd 实际生产 +132/-122，测试 +49/-0。比上次净增 10 行，减少的是执行分支和 Git 调用，额外代码用于防止漏收路径误删。

```text
84	48	packages/core/src/git.ts
7	2	packages/core/src/session/revert.ts
10	1	packages/core/src/snapshot.ts
26	0	packages/core/test/git.test.ts
1	1	packages/opencode/src/session/revert.ts
30	70	packages/opencode/src/snapshot/index.ts
23	0	packages/opencode/test/snapshot/snapshot.test.ts
packages/core: bun test ./test/process/process.test.ts ./test/effect/cross-spawn-spawner.test.ts
exit 0
 61 pass
 0 fail
 133 expect() calls
Ran 61 tests across 2 files. [20.52s]
packages/core: bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts --timeout 90000
exit 0
 140 pass
 0 fail
 1636 expect() calls
Ran 140 tests across 5 files. [193.07s]
packages/opencode: bun test ./test/cli/tui/daemon.test.ts
exit 0
 50 pass
 2 skip
 0 fail
 215 expect() calls
Ran 52 tests across 1 file. [183.44s]
packages/opencode: bun test ./test/snapshot/snapshot.test.ts ./test/session/snapshot-tool-race.test.ts ./test/session/processor-effect.test.ts ./test/session/revert-compact.test.ts --timeout 90000
exit 0
 127 pass
 4 skip
 0 fail
 1116 expect() calls
Ran 131 tests across 4 files. [626.98s]
packages/opencode: bun test ./test/tool/shell.test.ts
exit 0
 265 pass
 0 fail
 949 expect() calls
Ran 265 tests across 1 file. [249.10s]
packages/opencode: bun test ./test/plugin/openai-ws.test.ts
exit 0
 34 pass
 0 fail
 151 expect() calls
Ran 34 tests across 1 file. [4.82s]
packages/opencode: bun test ./test/plugin/trigger.test.ts
exit 0
 2 pass
 0 fail
 3 expect() calls
Ran 2 tests across 1 file. [2.95s]
packages/opencode: bun test ./test/server/httpapi-mdns.test.ts
exit 0
 4 pass
 0 fail
 11 expect() calls
Ran 4 tests across 1 file. [4.70s]
packages/opencode: bun test ./test/plugin/digitalocean.test.ts
exit 0
 1 pass
 0 fail
 2 expect() calls
packages/tui: bun test ./test/cli/cmd/tui/sync.test.tsx ./test/context/sdk-reconnect.test.tsx ./test/cli/cmd/tui/prompt-submit-transport.test.tsx
exit 0
 80 pass
 0 fail
 270 expect() calls
Ran 80 tests across 3 files. [13.66s]
core exit 0
$ tsgo --noEmit
opencode exit 0
$ tsgo --noEmit
tui exit 0
$ tsgo --noEmit
guard exit 0
[guard] files · 33 个文件 · 0 个错误 · 0 个提示
two-message daemon exit 0
repo true true true
first stop undefined [ "step-start", "text", "step-finish" ]
result completed stop true 5
trace []
hits 3
```

### R13 初次送审范围及验证

以固定基线 81b6d24d7b5efd7af7afb1d033dc833832ab9552 为准。已撤回 mDNS、DigitalOcean OAuth、通知插件及对应测试，另撤回额外的 process、V2 snapshot 测试增量；未迁移断言。25 个代码路径和本方案是全部交付。生产 13 文件 +683/-510=1193，测试 12 文件 +655/-5。§15 为估算，以下为实际 numstat。历史审计的旧范围和结果不适用于本次计数。

普通 TUI 使用 V1 prompt_async；两代共用 Git 的私有索引和恢复预检。V2 只保留索引操作接入和防止缺失原件导致误写的前置约束，通用 Git 路径不依赖 SnapshotCommand。V2 预览在无效目录条目上由失败转为真实 stage/clear 通过；旧树缺少原件时保护重建文件。未增加备用路径。已按 §20 告知边界，不更换安装版程序。Linux 原生 Bun 的 POSIX 用例仍是条件跳过。

八组测试合计 757 通过、6 项条件跳过、0 失败，三包类型检查和 25 路径 Guard 均通过。首次 core 类型检查发现删行残留，纠正后通过；首次完整 Guard 的 restore 返回不一致已在原方法改为显式 return，随后重跑受影响的 Core Git 与会话组、类型及完整 Guard。轻量 syntax-only 的存量 mock 报告由完整 git 对照复核。§18 的故障复验依然为 Git 128、后续命令 0、同一进程可用和真实写入、下一条消息成功；两项 exit 0。临时仓的额外核查在 packages/core 下执行，TEMP/TMP 均指向 D:/Temp/opencode。以下摘录退出码和原始输出。

```text
32	32	packages/core/src/cross-spawn-spawner.ts
183	59	packages/core/src/git.ts
9	5	packages/core/src/session/revert.ts
38	13	packages/core/src/snapshot.ts
39	29	packages/opencode/src/cli/tui/worker.ts
12	11	packages/opencode/src/plugin/openai/ws.ts
11	5	packages/opencode/src/session/processor.ts
13	9	packages/opencode/src/session/revert.ts
159	240	packages/opencode/src/snapshot/index.ts
51	44	packages/opencode/src/tool/shell.ts
15	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
112	57	packages/tui/src/context/sync.tsx
39	0	packages/core/test/effect/cross-spawn-spawner.test.ts
43	0	packages/core/test/git.test.ts
1	1	packages/core/test/session-projector.test.ts
86	1	packages/core/test/session-revert.test.ts
96	0	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
115	1	packages/opencode/test/session/revert-compact.test.ts
34	0	packages/opencode/test/session/snapshot-tool-race.test.ts
95	0	packages/opencode/test/snapshot/snapshot.test.ts
30	0	packages/opencode/test/tool/shell.test.ts
13	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
83	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
packages/core bun test ./test/process/process.test.ts ./test/effect/cross-spawn-spawner.test.ts
exit 0
 60 pass
 0 fail
 131 expect() calls
Ran 60 tests across 2 files. [25.64s]
packages/core bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts --timeout 90000
exit 0
 139 pass
 0 fail
 1633 expect() calls
Ran 139 tests across 5 files. [235.99s]
packages/opencode bun test ./test/cli/tui/daemon.test.ts
exit 0
 50 pass
 2 skip
 0 fail
 215 expect() calls
Ran 52 tests across 1 file. [231.29s]
packages/opencode bun test ./test/snapshot/snapshot.test.ts ./test/session/snapshot-tool-race.test.ts ./test/session/processor-effect.test.ts ./test/session/revert-compact.test.ts --timeout 90000
exit 0
 127 pass
 4 skip
 0 fail
 1116 expect() calls
Ran 131 tests across 4 files. [727.58s]
packages/opencode bun test ./test/tool/shell.test.ts
exit 0
 265 pass
 0 fail
 949 expect() calls
Ran 265 tests across 1 file. [314.98s]
packages/opencode bun test ./test/plugin/openai-ws.test.ts
exit 0
 34 pass
 0 fail
 151 expect() calls
Ran 34 tests across 1 file. [4.38s]
packages/opencode bun test ./test/plugin/trigger.test.ts
exit 0
 2 pass
 0 fail
 3 expect() calls
Ran 2 tests across 1 file. [4.05s]
packages/tui bun test ./test/cli/cmd/tui/sync.test.tsx ./test/context/sdk-reconnect.test.tsx ./test/cli/cmd/tui/prompt-submit-transport.test.tsx
exit 0
 80 pass
 0 fail
 270 expect() calls
Ran 80 tests across 3 files. [15.45s]
packages/core bun typecheck exit 0
$ tsgo --noEmit
packages/opencode bun typecheck exit 0
$ tsgo --noEmit
packages/tui bun typecheck exit 0
$ tsgo --noEmit
bun script/guard/check.ts . --files packages/core/src/cross-spawn-spawner.ts,packages/core/src/git.ts,packages/core/src/session/revert.ts,packages/core/src/snapshot.ts,packages/opencode/src/cli/tui/worker.ts,packages/opencode/src/plugin/openai/ws.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/revert.ts,packages/opencode/src/snapshot/index.ts,packages/opencode/src/tool/shell.ts,packages/tui/src/context/project.tsx,packages/tui/src/context/sdk.tsx,packages/tui/src/context/sync.tsx,packages/core/test/effect/cross-spawn-spawner.test.ts,packages/core/test/git.test.ts,packages/core/test/session-projector.test.ts,packages/core/test/session-revert.test.ts,packages/opencode/test/cli/tui/daemon.test.ts,packages/opencode/test/plugin/openai-ws.test.ts,packages/opencode/test/session/revert-compact.test.ts,packages/opencode/test/session/snapshot-tool-race.test.ts,packages/opencode/test/snapshot/snapshot.test.ts,packages/opencode/test/tool/shell.test.ts,packages/tui/test/cli/cmd/tui/sync-fixture.tsx,packages/tui/test/cli/cmd/tui/sync.test.tsx exit 0
[guard] files · 25 个文件 · 0 个错误 · 0 个提示
packages/opencode §18 daemon exit 0
repo true true true
first stop undefined [ "step-start", "text", "step-finish" ]
result completed stop true 5
trace []
hits 3
bun test D:/Temp/opencode/scope-298fc-lock.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

 1 pass
 0 fail
 3 expect() calls
Ran 1 test across 1 file. [14.74s]
bun test D:/Temp/opencode/scope-298fc-v2.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

D:\Temp\opencode\scope-298fc-v2.test.ts:
deltas [
  [ "foo", "foo/bar" ], [ "foo", "foo/bar" ]
]

 1 pass
 0 fail
 2 expect() calls
Ran 1 test across 1 file. [24.24s]
bun test D:/Temp/opencode/ponytail-297a-v2-delete.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

 1 pass
 0 fail
 2 expect() calls
Ran 1 test across 1 file. [18.93s]
bun test D:/Temp/opencode/ponytail-297a-v2.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)
stage Failure present true

D:\Temp\opencode\ponytail-297a-v2.test.ts:

 1 pass
 0 fail
 2 expect() calls
Ran 1 test across 1 file. [13.15s]
```

### R13 第二轮送审实测

首轮实现审计后只在 C/git.ts 返工。B-21：复用已有快照作用域，持锁即限定子进程的回收时间。只有同一目录已选定索引文件时才注入 GIT_INDEX_FILE；检查忽略规则、临时预览查询也有强制回收期限，普通 Git 命令保持原行为。B-22：lstat 返回 ENOTDIR 时逐级查明普通文件祖先；路径条目本身存在、祖先为失效链接或出现其他错误仍拒绝。Windows 原生场景和模拟 POSIX 错误的隔离场景分别覆盖目录变文件后的首次撤销及重做。未在原生 Linux Bun 运行。

以此节覆盖本节之前的中间统计。相对固定基线生产 13 个文件，+690/-510，共 1200 行。测试 12 个文件，+655/-5。共 25 个代码路径及本方案，未增加生产或测试文件。原始消息探针实际使用 V1 /message；普通终端使用 /prompt_async，两者汇入 SessionPrompt。真实 Git 大输入后同一 daemon 仍可用，连续消息与文件写入通过。复验受影响 Core Git、会话、V2 锁和目录切换，三包类型检查、25 文件完整 Guard 和 git diff --check 通过。既有八组结果合计 757 通过，6 条件跳过，0 失败。缓存命令沿用 D:/Temp/opencode 作为 TEMP/TMP。

```text
32	32	packages/core/src/cross-spawn-spawner.ts
190	59	packages/core/src/git.ts
9	5	packages/core/src/session/revert.ts
38	13	packages/core/src/snapshot.ts
39	0	packages/core/test/effect/cross-spawn-spawner.test.ts
43	0	packages/core/test/git.test.ts
1	1	packages/core/test/session-projector.test.ts
86	1	packages/core/test/session-revert.test.ts
39	29	packages/opencode/src/cli/tui/worker.ts
12	11	packages/opencode/src/plugin/openai/ws.ts
11	5	packages/opencode/src/session/processor.ts
13	9	packages/opencode/src/session/revert.ts
159	240	packages/opencode/src/snapshot/index.ts
51	44	packages/opencode/src/tool/shell.ts
96	0	packages/opencode/test/cli/tui/daemon.test.ts
20	0	packages/opencode/test/plugin/openai-ws.test.ts
115	1	packages/opencode/test/session/revert-compact.test.ts
34	0	packages/opencode/test/session/snapshot-tool-race.test.ts
95	0	packages/opencode/test/snapshot/snapshot.test.ts
30	0	packages/opencode/test/tool/shell.test.ts
15	6	packages/tui/src/context/project.tsx
9	0	packages/tui/src/context/sdk.tsx
112	57	packages/tui/src/context/sync.tsx
13	2	packages/tui/test/cli/cmd/tui/sync-fixture.tsx
83	0	packages/tui/test/cli/cmd/tui/sync.test.tsx
packages/core bun test D:/Temp/opencode/scope-298fc-git-deadlines.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

D:\Temp\opencode\scope-298fc-git-deadlines.test.ts:
forceKillAfter (plain, ignore, preview) [ undefined ] [ "1 second", "1 second", "1 second" ] [ "1 second", "1 second", "1 second" ]

 1 pass
 0 fail
 13 expect() calls
Ran 1 test across 1 file. [8.90s]
packages/opencode bun test D:/Temp/opencode/scope-298fc-parent-missing.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

D:\Temp\opencode\scope-298fc-parent-missing.test.ts:
PATCH [ "foo", "foo\\bar" ]
simulated ENOTDIR for child

 1 pass
 0 fail
 4 expect() calls
Ran 1 test across 1 file. [11.88s]
packages/core bun test D:/Temp/opencode/scope-298fc-v2.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)
deltas [
  [ "foo", "foo/bar" ], [ "foo", "foo/bar" ]
]

D:\Temp\opencode\scope-298fc-v2.test.ts:

 1 pass
 0 fail
 2 expect() calls
Ran 1 test across 1 file. [22.14s]
packages/core bun test D:/Temp/opencode/scope-298fc-lock.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

 1 pass
 0 fail
 3 expect() calls
Ran 1 test across 1 file. [12.84s]
bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts --timeout 90000 exit 0
bun test v1.4.4 (38afee6c8)

 139 pass
 0 fail
 1633 expect() calls
Ran 139 tests across 5 files. [133.43s]
core bun typecheck exit 0
$ tsgo --noEmit
opencode bun typecheck exit 0
$ tsgo --noEmit
tui bun typecheck exit 0
$ tsgo --noEmit
guard --files (25) exit 0
[guard] files · 25 个文件 · 0 个错误 · 0 个提示
daemon /message exit 0
repo true true true
first stop undefined [ "step-start", "text", "step-finish" ]
result completed stop true 5
trace []
hits 3
daemon git pathspec exit 0
bun test v1.4.4 (38afee6c8)
{"event":"test-cli-build","directory":"D:\\Temp\\opencode-test-data-24780\\cache\\opencode\\test-cli","seconds":22.189824899999998}

test\cli\tui\daemon.test.ts:

 1 pass
 51 filtered out
 0 fail
 3 expect() calls
Ran 1 test across 1 file. [33.80s]
```

### R13 最终复验（2026-12-22）

第二轮后仅 C/git.ts 改动。Git 以同一次 ls-tree -z 的文件模式识别普通文件。写回只跳过已成功检出普通文件下的子路径删除，仍保留完整缺项供撤销凭据核对。真实删除失败照常返回。共享锁用 Effect.acquireUseRelease 表达一次取得、使用和释放，V2 保留原来的锁调用结构。

固定基线 81b6d24d7b5efd7af7afb1d033dc833832ab9552 下生产 13 个文件 +691/-505，共 1196 行；测试 12 个文件 +655/-5；其余仅本方案。此前各节的数字是中间结果。撤回 3 个外围生产文件和 5 个测试文件，未移动到其他路径。

- 在 packages/opencode 运行 `bun test D:/Temp/opencode/scope-298fc-parent-write.test.ts --timeout 90000`。Windows 临时 Git 仓通过真实 V1 撤销和重做，仅在父路径确为普通文件时向 lstat 和 FSUtil.remove 注入 POSIX 的 ENOTDIR。修前 exit 1，`redo Failure cleared false remove attempts 1`；修后 exit 0，`redo Success cleared true remove attempts 0`，7 个断言通过。Windows 原生单次及连续目录切换也通过。Linux Bun 未原生运行。
- 在 packages/core 运行 `bun test D:/Temp/opencode/scope-298fc-path-controls.test.ts --timeout 90000`，真实 Git、跨 100 项批次及不同树、同前缀兄弟路径、目录及 EACCES 传播 9 个断言通过。B-20、B-21、原锁、V2 删除及重建保护、V1 重复重做与后批坏树均通过。以上故障注入只在缓存目录使用。
- 按 §18 在包目录重跑全部八组，757 通过、6 条件跳过、0 失败。三包各自 bun typecheck、完整 Guard 及 git diff --check 均 exit 0。真实 daemon Git 128 后继续服务的用例在 daemon 组中；§18 的 V1 /message 探针再次完成写入、下一条消息及健康检查。

```text
packages/core bun test ./test/process/process.test.ts ./test/effect/cross-spawn-spawner.test.ts exit 0
60 pass, 0 fail
packages/core bun test ./test/git.test.ts ./test/snapshot.test.ts ./test/session-revert.test.ts ./test/session-projector.test.ts ./test/session-runner.test.ts --timeout 90000 exit 0
139 pass, 0 fail
packages/opencode bun test ./test/cli/tui/daemon.test.ts exit 0
50 pass, 2 skip, 0 fail
packages/opencode bun test ./test/snapshot/snapshot.test.ts ./test/session/snapshot-tool-race.test.ts ./test/session/processor-effect.test.ts ./test/session/revert-compact.test.ts --timeout 90000 exit 0
127 pass, 4 skip, 0 fail
packages/opencode bun test ./test/tool/shell.test.ts exit 0
265 pass, 0 fail
packages/opencode bun test ./test/plugin/openai-ws.test.ts exit 0
34 pass, 0 fail
packages/opencode bun test ./test/plugin/trigger.test.ts exit 0
2 pass, 0 fail
packages/tui bun test ./test/cli/cmd/tui/sync.test.tsx ./test/context/sdk-reconnect.test.tsx ./test/cli/cmd/tui/prompt-submit-transport.test.tsx exit 0
80 pass, 0 fail
[guard] files · 25 个文件 · 0 个错误 · 0 个提示
repo true true true
first stop undefined [ "step-start", "text", "step-finish" ]
result completed stop true 5
trace []
hits 3
```

### R13 提交前排版核对

首次提交被 added-line-length 拒绝（O/snapshot/index.ts 新增行平均长度 51.54，限 51）。只把第 96 行 checked 的参数换行，代码词元未变，未修改规则。原审计统计为 1196 行，提交口径为固定基线生产 **+694/-505，共 1199 行、13 个文件**，测试 12 个文件，另 1 份方案。packages/opencode 重跑 bun typecheck、快照和会话组（127 通过、4 条件跳过）、§18 两轮消息探针及该文件完整规则检查，均 exit 0。

## 24. Implementation Audit Record

|Round|Plan revision|Full original scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|
|压缩 3|R13|yes|none|none|APPROVE|ses_d66d0761affeU2mCLJqOdyB4VG|

### R13 实现审计 3（ses_d66d0761affeU2mCLJqOdyB4VG）

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断项。上一轮的 B-23 已解决，B-21、B-22 的修复保持有效。

## Follow-up

此前确认的外部插件、mDNS、OAuth 等独立问题维持原范围，不需要纳入本次提交。

## Rejected speculation

无需增加全局异常监督器、统一恢复调度器、消息重放机制或额外的 Git 恢复算法。

## Requirement and traceability coverage

本轮重新核对了固定基线 `81b6d24d7b5`、R13 完整方案、25 个代码及测试文件的137个差异区块，以及受影响的生产调用链。

**B-23 复核通过。** `packages/core/src/git.ts:141-164` 复用了原有 `ls-tree` 查询，通过文件模式判断已成功恢复的普通文件，跳过其下已经不存在的子路径删除。真实删除失败仍正常传播，恢复凭据保留完整缺项。

已核查对应隔离夹具，覆盖首次撤销、重做、跨批次父子路径、同前缀兄弟文件、目录和删除权限错误。

| 验收项 | 复审结果 |
|---|---|
| I1 管道故障隔离、daemon 持续运行 | 通过 |
| I2 私有索引、锁隔离及进程有限回收 | 通过 |
| I3 撤销准确性与恢复凭据 | 通过 |
| I4 Shell 归档、WebSocket、维护线程故障隔离 | 通过 |
| I5 TUI 瞬断恢复、审批及草稿保留 | 通过 |
| I6 修改预算 | 通过 |
| I7 两代共用 Git 恢复逻辑 | 通过 |
| I8 区分 V1/V2 实际生产路线 | 通过 |

原始断连对应的 Git 锁冲突、EPIPE 和 daemon 异常退出已在资源所属模块处理。普通终端继续使用 V1，V2 仅保留共享索引及必要恢复兼容。

## Primary-path and fallback verdict

通过。两代快照复用同一套索引管理、分批预检及写回逻辑。此次返工没有引入第二套恢复路径，也没有通过全局吞异常、禁用功能或重放用户请求来规避故障。

## Code quality verdict

通过。此次返工仅调整 `packages/core/src/git.ts`，相对上一轮进一步减少了4行生产代码增删量。

| 项目 | 最终实际结果 | 用户限制 |
|---|---:|---:|
| 生产代码新增 | 691 行 | — |
| 生产代码删除 | 505 行 | — |
| **生产代码增删合计** | **1196 行** | **1200 行** |
| 生产文件 | 13 个 | 16 个 |
| 测试文件 | 12 个 | 12 个 |
| 方案文档 | 1 个 | — |

已独立核对 Git 差异及统计，`git diff --check` 通过。方案最终验证记录为八组测试 **757 通过、6 条件跳过、0 失败**，三包类型检查和完整 Guard 均通过。

本轮采用只读审计，未独立重跑 Bun 测试。POSIX 的 `ENOTDIR` 已有故障注入验证，尚未在原生 Linux Bun 环境执行。

## Release verdict

**APPROVE — R13 第三轮全范围实现审计通过。**

当前实际差异符合最新预算及批准范围，可以进入按任务清单提交阶段。仅包含本次25个代码及测试文件和方案文档，保留工作区其他无关修改及暂存内容。

|压缩 2|R13|yes|B-23|B-21 与 B-22 的预检已修正|BLOCK|ses_d66d0761affeU2mCLJqOdyB4VG|

### R13 实现审计 2（ses_d66d0761affeU2mCLJqOdyB4VG）

## Blocking findings

**R13 第二轮实现审计：BLOCK。** B-21 已解决，B-22 的预检问题已修复，但同一场景在实际写回阶段仍有一处回归。

### B-23 父路径恢复为普通文件后，仍执行子路径删除，导致撤销或重做失败

- **Violated invariant:** I3、I7。父子路径恢复应正常完成，工作树与会话撤销记录必须一致。
- **Evidence class:** reachable。
- **Producer and execution path:** Shell 将目录 `foo/bar` 替换为普通文件 `foo`，用户撤销后再重做。共享恢复逻辑先 checkout 普通文件 `foo`，随后继续删除 `foo/bar`。此时父路径已是普通文件，POSIX 的 `unlink` 返回 `ENOTDIR`。
- **Source evidence:** `packages/core/src/git.ts:143-162`、`packages/opencode/src/snapshot/index.ts:160,450-471`、`packages/opencode/src/session/revert.ts:174-175`。Effect 的 `NodeFileSystem.ts:152-164` 直接调用 `fs.rm`。Bun 1.4.4 的[原生实现](https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/runtime/node/node_fs.rs#L7829-L7844)中，非递归删除的 `force` 只豁免 `ENOENT`，其他错误仍然返回失败。
- **Canonical-plan evidence:** §10-S 第163–166行、§23 第1862行及第1902–1912行。
- **Responsibility owner:** `packages/core/src/git.ts` 的 `prepareRestore` 写回路径。
- **Concrete behavioral consequence:** 文件已经恢复为目标内容，后续无意义的子路径删除却导致整个操作失败，`sessions.clearRevert()` 无法执行。反方向转换也可能在工作树已修改后中断撤销记录的持久化。
- **Pre-R1 baseline behavior on the same path:** 原 V1 删除缺失路径时会结算删除错误，不会因这一后续删除中断整个撤销流程。当前实现将删除失败升级为 defect，新增了该回归。
- **Round basis (later rounds):** strict class，既有行为回归；此次返工修正预检后，实际写回路径重新可达。
- **Minimal correction direction:** 在共享恢复清单中消除已被普通文件祖先恢复覆盖的子路径删除，保留其他真实删除错误的正常传播。

**现有验证为什么没有发现：** `D:/Temp/opencode/scope-298fc-parent-missing.test.ts:175-189` 只模拟了 `lstat` 的 `ENOTDIR`，并在重做前恢复了原函数。实际删除仍使用 Windows 文件系统语义，因此没有覆盖 POSIX 写回阶段的错误。

## Non-blocking findings

- **B-21 已解决。** `packages/core/src/git.ts:24-36,485-494,647-654` 已将快照进程回收期限与是否绑定临时索引分开，普通 Git 调用保持原行为。
- **B-22 原预检问题已解决。** `packages/core/src/git.ts:102-125` 已识别普通文件祖先造成的子路径缺失，保留已存在文件和符号链接的保护。
- 上轮指出的同步消息探针与 TUI 异步入口区别已经补入方案记录。

## Follow-up

此前归入后续事项的外部插件、mDNS、OAuth 及独立会话状态同步保持原范围，无需纳入此次返工。

## Rejected speculation

无需增加全局异常监督器、第二套恢复算法、统一重试调度器，也无需扩大 V2 的业务改造范围。

## Requirement and traceability coverage

已重新核对固定基线、完整 R13 方案、25个代码及测试文件的137个差异区块，以及相关生产调用链。本轮相对上次审计，仅 `packages/core/src/git.ts` 的生产实现发生变化。

| 验收项 | 复审结果 |
|---|---|
| I1 管道故障隔离、daemon 持续运行 | 通过 |
| I2 私有索引及辅助操作有限回收 | 通过，B-21 已解决 |
| I3 撤销准确性及恢复依据 | **B-23 阻断** |
| I4 Shell、WebSocket、维护线程 | 通过 |
| I5 TUI 瞬断恢复与草稿保留 | 通过 |
| I6 修改预算 | 通过 |
| I7 公共恢复逻辑 | **B-23 阻断** |
| I8 V1/V2 实际生产路线 | 通过 |

## Primary-path and fallback verdict

现有共用锁、独立索引及资源局部结算的方向正确。B-21 的修复复用了已有作用域，没有引入新的全局机制。

B-23 应通过减少错误的写回操作解决，不能恢复原来的无条件吞错，也不应增加补偿性重做。

## Code quality verdict

| 项目 | 实际结果 | 限制 |
|---|---:|---:|
| 生产代码新增 | 690 行 | — |
| 生产代码删除 | 510 行 | — |
| **生产代码增删合计** | **1200 行** | **1200 行** |
| 生产文件 | 13 个 | 16 个 |
| 测试文件 | 12 个 | 12 个 |
| 任务路径 `git diff --check` | 通过 | 必须通过 |

已独立核对 Git 统计、差异及临时验证夹具。方案记录的757项测试通过、6项条件跳过、三包类型检查及 Guard 通过。本轮未重新运行 Bun 测试，POSIX 删除行为依据实际运行库源码及系统调用契约核实。

## Release verdict

**BLOCK — R13 暂不放行提交。**

只剩 **B-23**。生产代码预算已经用满，下一次返工应在现有公共恢复路径中删减、合并逻辑，保持总量不超过1200行，不增加测试文件。

|压缩 1|R13|yes|B-21,B-22|记录同步消息与 TUI 异步入口区别|BLOCK|ses_d66d0761affeU2mCLJqOdyB4VG|

### R13 实现审计 1（ses_d66d0761affeU2mCLJqOdyB4VG）

## Blocking findings

**R13 实现审计结论：BLOCK。** 原始 daemon 闪退的修复方向正确，修改量符合最新限制。仍有两处需要修正，均位于现有公共 Git 路径，无需扩大文件范围或增加管理层。

### B-21 精简后重新引入了快照 Git 进程无法按时回收的问题

- **Violated invariant:** I2、I3。辅助快照操作必须有界结束，并释放共享锁。
- **Evidence class:** reachable
- **Producer and execution path:** V2 撤销进入 `snapshot.preview`，取得共享锁后执行 Git 查询和比较。此时没有绑定 `SnapshotIndex`，因此这些命令没有强制回收期限。源仓 `check-ignore` 同样缺少期限。POSIX 下，Git 调用的外部比较程序或其后代若不响应 SIGTERM，进程清理将持续等待。
- **Source evidence:** `packages/core/src/snapshot.ts:129-134,206-228`、`packages/core/src/git.ts:479-488,636-648,784-840`、`packages/core/src/cross-spawn-spawner.ts:387-404,503-524`。现有拒绝 SIGTERM 的真实进程测试见 `packages/core/test/effect/cross-spawn-spawner.test.ts:525-553`。
- **Canonical-plan evidence:** §10-G 第155行、§16-G 第245行；历史实现审计 B-04 第2620–2631行及修复记录第2520行。
- **Responsibility owner:** Core Git 的快照命令执行边界。
- **Concrete behavioral consequence:** 外层30秒超时仍需等待进程清理结束，期间 Flock 持续更新心跳。当前操作可能永久悬挂，同一工作树的后续快照持续获取锁失败。
- **Pre-R1 baseline behavior on the same path:** 基线没有完整的强制回收机制，也没有本次新增的跨进程共享锁。此前已经通过快照命令作用域解决 B-04，此次精简撤掉了该机制。
- **Round basis (later rounds):** introduced by delta，既有阻断项回归；strict class，可能挂起。
- **Minimal correction direction:** 在现有 Git 执行边界，将快照命令的有限回收期限与临时索引是否存在解耦，保持普通 Git 命令原有行为。

### B-22 POSIX 下目录变成普通文件后，正常撤销会被拒绝

- **Violated invariant:** I3、I7。共享恢复逻辑应保留原有父子路径撤销能力。
- **Evidence class:** reachable
- **Producer and execution path:** Shell 将原有 `foo/bar` 替换为普通文件 `foo`，随后用户撤销。Git 产生 `foo` 和 `foo/bar` 两个变更路径。恢复预检发现当前树没有 `foo/bar`，调用 `lstat("foo/bar")`。POSIX 在父路径为普通文件时返回 `ENOTDIR`，当前代码只接受 `ENOENT`。
- **Source evidence:** `packages/core/src/git.ts:101-118,125-155`、`packages/opencode/src/snapshot/index.ts:418-421,450-466`、`packages/opencode/src/session/revert.ts:127-142`、`packages/core/src/git.ts:795-800`。仓库已有平台差异用例见 `packages/opencode/test/util/filesystem.test.ts:637-645`。
- **Canonical-plan evidence:** §10-S 第158、163–166行，§18 第364行及 B-20 修复记录。
- **Responsibility owner:** 两代共用的 `Git.verifyMissing` 与恢复预检。
- **Concrete behavioral consequence:** 合法的目录到文件转换无法撤销。R13 的隔离夹具执行了目录→文件→目录，最终父路径仍为目录，未覆盖停在中间普通文件状态的撤销。
- **Pre-R1 baseline behavior on the same path:** 基线直接按顺序执行 Git checkout，不会在首次写回前因附属路径的 `ENOTDIR` 拒绝整个撤销。
- **Round basis (later rounds):** strict class，既有行为回归。
- **Minimal correction direction:** 在共享恢复逻辑中统一识别由已确认普通文件祖先造成的子路径缺失，保持真实文件、未收录文件及符号链接的保护，并验证首次撤销与重做。

## Non-blocking findings

- **N-08 已解决。** 实际修改量低于最新硬限制。
- **N-09 已解决。** 当前验收映射已移除撤回的通知插件修改。
- §18 的真实消息探针使用同步 `/message` 入口，普通 TUI 使用 `/prompt_async`。两者进入同一 V1 执行路径，建议在验收记录中准确区分入口。

## Follow-up

此前记录的外部 mDNS、DigitalOcean OAuth、通知插件及独立会话状态同步问题保持原范围，不纳入本次返工。

## Rejected speculation

不要求增加全局异常监督器、自动重发消息、第二套文件恢复算法，也不要求删除用户仓库或其他活动进程的 Git 锁。

## Requirement and traceability coverage

已对照固定基线 `81b6d24d7b5`，审查全部25个代码及测试文件的差异、R13 方案、调用链和相关验证记录。

原始故障也已独立核对本机 `opencode.log`。北京时间 17:54:17、17:58:10、18:01:22、18:03:04、18:04:57 的五个不同 daemon 运行实例，均记录了同一快照锁冲突、Git 退出128、写入 EPIPE 和 `uncaughtException` 停机。

| 验收项 | 审计结果 |
|---|---|
| I1 管道故障隔离、daemon 持续运行 | 通过，修复位置覆盖原始根因 |
| I2 私有索引、辅助任务有界结算 | **B-21 阻断** |
| I3 撤销准确性与恢复依据 | **B-22 阻断** |
| I4 Shell 归档、WebSocket、维护线程 | 通过 |
| I5 TUI 瞬断恢复、审批和草稿保留 | 通过 |
| I6 修改预算 | 通过 |
| I7 公共恢复分批逻辑 | 已合并，仍受 B-22 影响 |
| I8 V1/V2 实际生产路线 | 通过，普通 TUI 确认走 V1 |

## Primary-path and fallback verdict

当前主体设计符合局部故障由资源所有者处理的要求。

- 管道错误由 spawner 处理。
- 快照通过私有索引绕开旧锁。
- TUI 仅重试只读同步，不重放用户消息和工具操作。
- 主进程保留真正未知异常的清理出口。

两项阻断均可在现有公共路径内解决，无需恢复此前撤回的大范围 V2 改造。

## Code quality verdict

| 项目 | 实际结果 | 限制 |
|---|---:|---:|
| 生产代码新增 | 683 行 | — |
| 生产代码删除 | 510 行 | — |
| **生产代码增删合计** | **1193 行** | **1200 行** |
| 生产文件 | 13 个 | 16 个 |
| 测试文件 | 12 个 | 12 个 |
| 任务路径 `git diff --check` | 通过 | 必须通过 |

方案记录的八组测试为757通过、6跳过、0失败，三包类型检查及25路径 Guard 均通过。本轮独立进行了只读 Git 检查及源码、日志、夹具核查，未重新执行 Bun 测试和类型检查；新增指出的 POSIX 路径也未在本机实跑。

## Release verdict

**BLOCK — R13 暂不放行提交。**

仅处理 **B-21、B-22**。生产代码预算仅余7行，应优先收敛现有实现、复用公共逻辑，保持1200行和12个测试文件的硬限制。返工后重新进行完整范围审计。

|精简 2|R9|yes|none|none|APPROVE|ses_d6828f7c4ffeb1tNPvQl4Cdf0u|

### Ponytail implementation audit 2 — R9 (ses_d6828f7c4ffeb1tNPvQl4Cdf0u)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断项。

## Follow-up

保留既有工具元数据路径归一化、独立会话状态读取及 HTTP 适配器事项，不扩展本次修改范围。

## Rejected speculation

无需新增全局异常管理器、统一恢复调度器、备用执行路径或额外的生产保护层。

## Requirement and traceability coverage

**B-18 已解决。** `docs/plans/daemon-local-failure-isolation.md:1527` 的行尾空格已清除。独立执行两组完整路径 `git diff --check`，均返回退出码 `0`。

本轮重新核对固定基线、上一实现提交、R9 方案及全部 33 个代码和测试文件的 127 个差异区块。生产代码和测试与上一轮审计一致。

| 验收项 | 复审结果 |
|---|---|
| I1 管道故障局部处理、daemon 持续运行 | 通过 |
| I2 快照锁隔离、工具和后续消息正常执行 | 通过 |
| I3 撤销准确性、恢复依据及资源释放 | 通过 |
| I4 其他异步资源故障隔离 | 通过 |
| I5 TUI 瞬断恢复、审批及草稿保留 | 通过 |
| I6 生产代码规模及验证门禁 | 通过 |
| I7 两代 Git 公共恢复逻辑 | 通过 |

## Primary-path and fallback verdict

**通过。**

两代快照共用 `packages/core/src/git.ts:125` 的恢复准备逻辑，统一分批、查树及写回。管道、连接、归档和维护线程分别管理自身生命周期。

未发现新增备用成功路径、全局异常吞噬或重复恢复架构。

## Code quality verdict

**通过。**

| 检查项目 | 结果 |
|---|---:|
| 生产文件 | 16 / 16 |
| 生产代码新增 | 842 行 |
| 生产代码删除 | 644 行 |
| 生产代码增删合计 | **1486 / 1600 行** |
| 相对上一实现的生产变化 | +132 / -122 |
| 固定基线完整差异检查 | 通过，exit 0 |
| 上一实现完整增量检查 | 通过，exit 0 |

R9 §23 记录的验证结果为 764 项测试通过、6 项条件跳过、0 项失败，三包类型检查和 Guard 均通过。本轮独立复审执行了只读 Git 检查，沿用相同代码版本的测试记录。

## Release verdict

**APPROVE — `docs/plans/daemon-local-failure-isolation.md` R9，独立全量实现复审通过。**

此前唯一阻断项 B-18 已解除。当前审计范围内的实现可以放行，无需继续增加生产代码或调整架构。

|精简 1|R9|yes|B-18|none|BLOCK|ses_d6828f7c4ffeb1tNPvQl4Cdf0u|

### Ponytail implementation audit 1 — R9 (ses_d6828f7c4ffeb1tNPvQl4Cdf0u)

## Blocking findings

### B-18 R9 新增的验证记录导致必需检查失败

- **Violated invariant:** I6，以及 §18、§23 要求的完整任务路径验证。
- **Evidence class:** observed。
- **Producer and execution path:** R9 将验证输出写入方案文件后，完整任务路径的 `git diff --check` 返回退出码 `2`。
- **Source evidence:** `docs/plans/daemon-local-failure-isolation.md:1527`，`trace []` 行末存在多余空格。
- **Canonical-plan evidence:** §18 第 334 行要求检查完整任务路径；§23 第 1444 行记录该检查已经通过，与当前实际结果不符。
- **Responsibility owner:** R9 方案验证记录。
- **Concrete behavioral consequence:** 当前待提交内容无法通过规定的差异检查，不能按现有验证记录放行。
- **Pre-R1 baseline behavior on the same path:** 固定基线到 `7278148eadd` 的完整任务路径检查返回 `0`。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 删除第 1527 行的行尾空格，重新执行包含方案文件的完整差异检查，无需修改生产代码。

## Non-blocking findings

无新增非阻断项。

## Follow-up

保留此前已记录的工具元数据路径归一化、独立会话状态读取及 HTTP 适配器事项，不扩展本次修改范围。

## Rejected speculation

- 无需增加全局异常管理器或统一恢复调度器。
- 无需删除用户仓库的 Git 锁。
- 无需为当前阻断项增加生产分支、兼容逻辑或测试抽象。

## Requirement and traceability coverage

已对照原始需求、固定基线 `81b6d24d7b5`、上一实现提交 `7278148eadd`、R9 方案及完整任务差异复核。

| 验收项 | 审计结果 |
|---|---|
| I1 管道故障隔离、daemon 存活 | 通过 |
| I2 快照锁隔离、后续工具与消息可用 | 通过 |
| I3 撤销准确性及恢复依据 | 通过 |
| I4 Shell、WebSocket、插件、维护线程及可选服务隔离 | 通过 |
| I5 TUI 瞬断恢复、审批与提问保留 | 通过 |
| I6 生产代码规模及验证 | 规模通过，验证受 B-18 阻断 |
| I7 两代 Git 公共恢复逻辑 | 通过 |

独立读取原始日志，确认五次断连均出现同一条故障链：快照 Git 锁冲突、子进程提前退出、写管道 `EPIPE`、`uncaughtException` 触发 daemon 停机。

对应修复已经落在 `packages/core/src/cross-spawn-spawner.ts:34,186` 的管道生命周期，以及 `packages/core/src/git.ts:28-103` 的私有索引管理处。全局异常处理仅保留真正逃逸的主线程异常出口，见 `packages/opencode/src/cli/tui/worker.ts:437-443`。

R9 此前的三个阻断项均已解决：

- **B-15：** V2 新纳入的恢复路径在写入前检查原树缺项，避免误删未收录文件。见 `packages/core/src/git.ts:106,805-809`。
- **B-16：** V1 路径转换遵循实际平台分隔符，保留 POSIX 字面反斜杠。
- **B-17：** `packages/opencode/test/snapshot/snapshot.test.ts:495` 已通过真实 `Snapshot.patch → Snapshot.revert` 入口验证目标与兄弟文件隔离。

## Primary-path and fallback verdict

**通过。**

两代快照已共用 `packages/core/src/git.ts:125` 的 `prepareRestore`，统一路径分批、查树及有序写回。V1 和 V2 各自保留原有删除权限与错误出口。

本次精简方向正确：删除重复执行逻辑，复用重做时已经取得的原树结果。未发现新增备用成功路径、全局异常吞噬或重复恢复架构。

## Code quality verdict

**生产代码审查通过，完整验证门禁未通过。**

独立核算：

| 检查 | 实际结果 |
|---|---:|
| 生产文件 | 16 / 16 |
| 生产新增 | 842 行 |
| 生产删除 | 644 行 |
| 生产增删合计 | **1486 / 1600 行** |
| 测试文件 | 17 |
| 相对上一实现的生产变化 | +132 / -122 |
| 33 个代码及测试文件 `git diff --check` | 通过，exit 0 |
| 包含方案文件的完整任务检查 | **失败，exit 2** |

§23 记录了 764 项测试通过、6 项条件跳过、三包类型检查及 Guard 通过。本轮独立审计权限限于只读 Git 检查，未重新执行 Bun 测试及类型检查；Windows 原生环境下的 POSIX 特殊文件名用例仍为条件跳过。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R9，独立全量实现审计。**

唯一阻断项是 B-18。生产代码符合本次复杂度和规模要求，当前无需继续调整架构。清除方案第 1527 行的行尾空格并重新验证完整任务差异即可处理该阻断项。

|5|R6|yes|none|复议已核实全部验证结果|APPROVE|ses_d6bea5f15ffeSwFOb0Z0qTjTg9|

### Implementation audit 5 — R6 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9) — 初审

## Blocking findings

No blocking findings.

上一轮 **B-14 已解决**。本轮没有发现新增的行为回归或需要继续修改的生产代码。

## Non-blocking findings

无新增事项。

## Follow-up

保留 R6 §20 已记录的两个既有事项，不扩大本次修改范围。

## Rejected speculation

无需增加异常管理层、独立恢复服务、额外索引缓存或新的文件恢复分支。现有分批机制已经能够承担本次修复职责。

## Requirement and traceability coverage

已确认 R6 批准记录及用户追加本轮审计的授权。实际授权问答对应 `opencode.log:8524426-8524427`。

**B-14 的修复符合用户降低复杂度的要求。**

`packages/opencode/src/snapshot/index.ts:387-407` 将原树查询和目标树查询统一到 `prepare()`，共用以下规则：

- 保持原有路径顺序。
- 只合并相邻、同树的路径。
- 父子路径分开查询，每批最多 100 条。
- 完成全部查询后才开始文件写回。

`recoveryID()` 和 `revert()` 分别在 `:414`、`:461` 使用同一实现，上一轮独立按数量切分的逻辑已经删除。

独立执行的只读 Git 对照再次确认了父子路径合并查询时只返回子项的行为。当前分批规则消除了这一错误前提。缓存中的真实父子路径撤销、连续撤销切换及重做夹具也已直接查阅。

| 验收项 | 审计结果 |
|---|---|
| I1 管道异常局部结算、daemon 持续运行 | 通过源码及测试路径复核 |
| I2 私有索引隔离、锁竞争及有界回收 | 通过 |
| I3 撤销准确性、恢复依据及资源释放 | B-14 已解决，此前修复保留 |
| I4 Shell、WebSocket、插件、维护线程及可选服务隔离 | 通过 |
| I5 TUI 瞬断恢复、审批、提问及草稿保留 | 通过本次修改范围复核 |
| I6 修改规模及职责边界 | 通过 |

## Primary-path and fallback verdict

**通过。**

本轮将两套路径分批逻辑收敛为一套，保留统一的文件目标清单和写回顺序，没有新增替代成功路径、全局异常放行或工具重放。此前 B-01 至 B-13 的修正均保留。

## Code quality verdict

独立 Git 核算结果：

| 检查项 | 实际结果 | 限制 |
|---|---:|---:|
| 生产文件 | 16 | ≤16 |
| 生产新增 | 745 行 | |
| 生产删除 | 613 行 | |
| **生产增删合计** | **1358 行** | **≤1600 行** |
| 测试文件 | 17 | |
| 测试增删 | +658 / -6 | |
| `git diff --check` | 通过 | |

相比第四轮，生产代码增删总量减少 3 行，仅 `packages/opencode/src/snapshot/index.ts` 的实现发生变化。固定基线之后的 Mermaid 提交与本任务路径没有交集。

R6 §23 记录为 763 项测试通过、5 项既有条件跳过、0 项失败，类型检查及 Guard 通过。独立日志核对确认这些验证命令已经执行，但 `packages/opencode/src/session/tools.ts:45-56` 的 `completed` 仅记录工具调用完成，不能独立确认命令退出码。原始验证结果的进一步读取受到权限限制。

## Release verdict

**BLOCK — 仅剩验证证据门禁，代码审计无阻断项。**

本轮无须继续返工。按照 `.opencode/policy/first-principles-engineering.md:574-577`，正式放行前还须核实机械检查的实际通过结果。

请提供已有测试、类型检查、Guard 和隔离探针的原始执行结果及退出码，或授权本轮审计在指定仓库及隔离缓存目录内执行对应验证。无需复制工作树，也无需增加新的代码审计轮次。

### Implementation audit 5 — R6 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9) — 同轮复议最终结论

## Blocking findings

No blocking findings.

## Non-blocking findings

**上一轮的验证证据门禁已经解除。**

本轮独立执行了全部规定测试、三个包的类型检查、完整 Guard 检查及隔离回归实验，并直接核对命令退出码。

首次执行 Shell 测试时，额外覆盖的 `TEMP/TMP` 改变了两个 Git Bash 路径测试的预期值。恢复标准包测试环境后，两个定向测试及完整的 265 项 Shell 测试全部通过。该差异与本次生产代码无关，无需修改代码或测试。

## Follow-up

保留 R6 §20 已记录的两个既有事项，不扩大本次修改范围：

- 独立会话强制同步的 status 错误信封处理。
- 通用 HTTP 适配器的人工 socket 错误注入场景。

## Rejected speculation

- 无需增加全局异常分派器或统一生命周期管理器。
- 无需建立第二套快照恢复机制、额外数据库字段或后台清理服务。
- 无需删除用户仓库的 Git 锁、重放工具或自动重发消息。
- 无需通过修改测试断言或 Guard 规则消除环境差异。

## Requirement and traceability coverage

已重新核对 R6 批准记录、原始需求、全部 33 个代码及测试文件、实际调用路径和历轮阻断项。复议期间，本任务实现 diff 与第五轮审计时保持一致。

### B-14 最终复核

`packages/opencode/src/snapshot/index.ts:387-407` 已统一恢复依据查询和实际写回的路径分批逻辑。`recoveryID()` 与 `revert()` 分别在 `:414` 和 `:461` 复用同一个 `prepare()`。

独立运行结果：

| 隔离验证 | 固定基线 | 当前实现 |
|---|---|---|
| 父子路径撤销与重做 | 通过，5 个断言 | 通过，5 个断言 |
| 连续撤销切换及重做 | 通过，7 个断言 | 通过，7 个断言 |
| 删除文件后的精确 redo | 失败，exit 1 | 通过，exit 0 |
| 旧记录、失效链接、连续撤销、后批次坏树等六项 | — | 6 通过，21 个断言 |

**B-14 已解决。此前 B-01 至 B-13 的修正均保留。**

### 原始断连场景

本轮独立执行了两个真实隔离 daemon 验证入口：

- 大量 Git 输入遭遇锁冲突：保留 Git 退出码 128 和锁错误，后续命令退出码为 0，同一 daemon 健康检查通过。定向测试 1 通过、3 个断言、exit 0。
- 真实 Session 连续消息：第一轮文件写入工具正常完成，第二轮正常回复 `next ok`，健康检查为 `true`，模型请求共 3 次，异常追踪为空，exit 0。

### 全部验收项

| 验收项 | 最终结论 |
|---|---|
| I1 管道错误局部结算、daemon 持续运行 | 通过 |
| I2 私有索引隔离、锁竞争及进程回收 | 通过 |
| I3 撤销准确性、恢复依据及资源释放 | 通过 |
| I4 Shell、WebSocket、插件、维护线程及可选服务故障隔离 | 通过 |
| I5 TUI 瞬断恢复、审批、提问及草稿保留 | 通过 |
| I6 生产代码规模及职责边界 | 通过 |

## Primary-path and fallback verdict

**通过。**

各资源在所属模块内处理自身故障。快照使用统一的私有索引和恢复路径，父子目录查询复用同一分批逻辑。主进程保留真正未知致命异常的受控退出，已确认的局部异常不再依赖全局处理器结算。

没有引入未经批准的替代成功路径、消息重放、重复文件写回或新的统一管理层。

## Code quality verdict

**通过。**

### 独立执行的测试结果

| 测试组 | 通过 | 跳过 | 失败 | Exit |
|---|---:|---:|---:|---:|
| Core 进程及管道 | 61 | 0 | 0 | 0 |
| Core Git、快照及会话 | 139 | 0 | 0 | 0 |
| Daemon 生命周期 | 50 | 2 | 0 | 0 |
| V1 快照及会话 | 127 | 3 | 0 | 0 |
| Shell | 265 | 0 | 0 | 0 |
| OpenAI WebSocket | 34 | 0 | 0 | 0 |
| 插件通知 | 2 | 0 | 0 | 0 |
| mDNS | 4 | 0 | 0 | 0 |
| DigitalOcean | 1 | 0 | 0 | 0 |
| TUI 同步、重连及发送 | 80 | 0 | 0 | 0 |
| **合计** | **763** | **5** | **0** | **0** |

### 其他硬门禁

| 检查项 | 独立验证结果 |
|---|---|
| `packages/core` 类型检查 | 通过，exit 0 |
| `packages/opencode` 类型检查 | 通过，exit 0 |
| `packages/tui` 类型检查 | 通过，exit 0 |
| 完整 Guard | 33 个文件，0 个错误，0 个提示，exit 0 |
| `git diff --check` | 通过，exit 0 |
| 生产文件数 | 16 / 16 |
| 生产代码增删 | +745 / -613，合计 **1358 / 1600** |
| 测试代码增删 | 17 个文件，+658 / -6 |

最终复核时 HEAD 为 `99d9a24f0e812b088ded26c0e61de06115603693`。已独立确认固定基线至该 HEAD 的本任务路径差异为空，其他提交不影响本次审计对象。

## Release verdict

**APPROVE — `docs/plans/daemon-local-failure-isolation.md` R6，第五轮独立全量实现审计复议通过。**

批准范围限定为固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552` 至本次实际核验的 R6 实现 diff，包括 16 个生产文件、17 个测试文件及对应方案。

所有阻断项及验证证据门禁均已解除。无需继续返工，可以按仓库流程记录本次独立审计结果并进入 `verified` 状态。

|4|R6|yes|B-14|无新增|BLOCK|ses_d6bea5f15ffeSwFOb0Z0qTjTg9|

### Implementation audit 4 — R6 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9)

## Blocking findings

### B-14 恢复依据查询没有复用父子路径分批规则，正常撤销会被误拒绝

- **Violated invariant:** I3。恢复依据检查必须准确识别原树中的已有路径，并保持文件与目录相互转换时的撤销行为。
- **Evidence class:** observed
- **Producer and execution path:** 工具先将目录 `foo/bar` 替换为文件 `foo`，后续工具再将其替换为包含 `foo/bar` 的目录。撤销范围可以同时包含 `foo` 和 `foo/bar`。R6 新增的 `recoveryID()` 直接按数量切分路径，一次查询父子路径。Git 此时只返回子路径，代码将实际存在的父目录判为缺失，随后 `lstat` 发现目录存在并拒绝撤销。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:387-405,414-423,451-465`、`packages/opencode/src/session/revert.ts:109-142`。已有文件与目录互换的行为测试见 `packages/opencode/test/snapshot/snapshot.test.ts:1168-1194`。
- **Canonical-plan evidence:** §10-S，`docs/plans/daemon-local-failure-isolation.md:134-137`，要求全部恢复依据提前验证，并沿用相邻同树、无父子冲突、每批最多 100 条的规则。
- **Responsibility owner:** V1 `Snapshot.revert` 的目标清单和恢复依据查询。
- **Concrete behavioral consequence:** 原树、文件、Git 对象均正常，程序仍会报 `File missing from recovery snapshot`，导致合法的撤销或已有记录恢复无法完成。
- **Pre-R1 baseline behavior on the same path:** 基线 `snapshot/index.ts:456-472` 已将相互包含的路径拆开处理，且没有 R6 新增的恢复依据误判出口。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 恢复依据查询与实际写回共用同一份无父子冲突的分批规则，消除两套分批逻辑，并验证文件、目录互换后的连续撤销。

独立只读 Git 对照已确认该行为，使用固定基线上的真实路径：

| `git --literal-pathspecs ls-tree -z --name-only` 查询范围 | 实际返回 |
|---|---|
| `packages/opencode/src/snapshot` | `packages/opencode/src/snapshot` |
| `packages/opencode/src/snapshot/index.ts` | `packages/opencode/src/snapshot/index.ts` |
| 同时查询上述两个路径 | 仅返回 `packages/opencode/src/snapshot/index.ts` |

交换查询顺序后结果相同。单独查询父路径还能确认其对象类型为 `040000 tree`。问题来自本轮新增的查询分批方式，直接复用已有规则即可收敛复杂度。

## Non-blocking findings

上一轮方案审计 N-05 已处理。`docs/plans/daemon-local-failure-isolation.md:1113-1124` 补齐了隔离复验命令，缓存中的基线加载器和六项真实服务夹具均已直接查阅。

## Follow-up

保留 §20 已记录的独立会话强制同步状态读取，以及通用 HTTP 适配器事项。两者均未因 R6 扩大影响，不纳入本轮返工。

## Rejected speculation

- 不要求增加数据库字段、独立恢复清单文件或全局恢复管理器。
- 不要求额外清理其他进程的 Git 锁、重放消息或复制工作树。
- 不要求取消现有未知主线程致命异常的受控退出。
- 不将无关的 Mermaid 提交或既有 Guard 问题纳入当前修改范围。

## Requirement and traceability coverage

已独立核对 R6 方案批准记录、用户追加一轮的实际问答日志、固定基线和全部 33 个代码及测试文件。当前 HEAD 的 Mermaid 提交与本任务路径无交集。

### 上轮三项阻断复核

| 编号 | 结果 | 实际依据 |
|---|---|---|
| B-09 旧撤销记录误删 | 已解决原场景 | `snapshot/index.ts:397-434` 核对已保存的删除依据，旧记录缺少依据时停止写回 |
| B-12 连续撤销提前修改文件 | 已解决原场景 | `session/revert.ts:134-143` 移除先恢复上一次文件的流程；`snapshot/index.ts:437-480` 合并目标并提前检查各批次 |
| B-13 失效符号链接误判 | 已解决 | `snapshot/index.ts:414-424` 改为 `lstat`，只将 `ENOENT` 认作真实缺失 |

此前 B-01 至 B-08、B-10、B-11 的修正仍然保留。

### 原始需求覆盖

| 验收项 | 审计结果 |
|---|---|
| I1 管道错误局部处理、daemon 持续运行 | 通过 |
| I2 私有索引、锁竞争及进程回收 | 通过 |
| I3 撤销准确性、恢复依据及资源释放 | **B-14 阻断** |
| I4 Shell、WebSocket、通知插件、维护及可选服务隔离 | 通过 |
| I5 TUI 瞬断恢复、草稿及审批状态保留 | 通过本次修改范围复核 |
| I6 生产规模、职责边界 | 通过 |

原始五次断连对应的 EPIPE、快照索引锁和 daemon 停机日志已经再次核对。R6 保留了这些故障的源头修复。

## Primary-path and fallback verdict

**整体方向正确，恢复流程仍有一处阻断。**

R6 已将原先先恢复、再撤销的两次写回收敛为一份目标清单，删除依据使用现有私有 Git 对象保存，没有增加独立持久化层。

剩余问题是同一 owner 内存在两种不同的分批规则：恢复依据仅按数量切分，实际写回同时处理父子冲突。统一这两处规则即可解决 B-14，无需增加另一层保护或备用执行路径。

## Code quality verdict

独立 Git 核算通过：

| 检查项 | 实际结果 | 限制 |
|---|---:|---:|
| 生产文件 | 16 | ≤16 |
| 新增生产代码 | 750 行 | |
| 删除生产代码 | 611 行 | |
| **生产增删合计** | **1361 行** | **≤1600 行** |
| 测试文件 | 17 | |
| 测试增删 | +658 / -6 | |
| `git diff --check` | 通过 | |

生产代码剩余 **239 行增删预算**。相对上一轮，实际只调整了两个生产文件及对应的两个测试文件，符合追加授权的修改边界。

R6 §23 记录了 763 项测试通过、5 项既有条件跳过、0 项失败，以及三包类型检查和 Guard 通过。本轮已核对执行日志和隔离夹具，未独立重跑 Bun 命令。现有父子路径测试直接调用 `snapshot.revert(patches)`，没有进入新增的 `recoveryID()` 分支，因此无法识别 B-14。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R6，实施审计第 4/4 轮。**

上一轮三项阻断的原始场景均已解决。当前仅剩 B-14，属于 R6 新增恢复依据查询引入的行为回归。建议直接统一现有分批规则，减少重复逻辑。

用户追加的一轮独立审计已经用完。按照 `.opencode/policy/first-principles-engineering.md:591-600`，**B-14 保留为阻断性 Open decision**。当前版本不得标记为 verified 或提交。

|3|R5|yes|B-09,B-12,B-13|无新增|BLOCK|ses_d6bea5f15ffeSwFOb0Z0qTjTg9|

### Implementation audit 3 — R5 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9)

## Blocking findings

### B-09 旧版已保存的撤销记录仍可能触发文件误删

- **Violated invariant:** I3。恢复不能将因忽略规则缺失的快照条目直接解释为文件删除。
- **Evidence class:** reachable
- **Producer and execution path:** 基线版本允许保存包含 `revertedPaths`、但恢复树未收录对应忽略文件的撤销记录。更新程序后重新打开该会话，执行 `/redo` 或再次撤销，直接调用 `snap.restore()`。新增的 `verifyRecovery()` 只在生成新撤销记录时执行，已有记录的恢复路径未经过该检查。
- **Source evidence:** 基线 `81b6d24d7b5:packages/opencode/src/session/revert.ts:128-145`、`packages/opencode/src/snapshot/index.ts:271-282,395-414`；当前 `packages/core/src/session/sql.ts:202`、`packages/core/src/v1/session.ts:68-76`、`packages/opencode/src/session/revert.ts:132,171-172`、`packages/opencode/src/snapshot/index.ts:385-386,404-434,459-460`。
- **Canonical-plan evidence:** §10-S、§20、§23 第三轮返工记录，`docs/plans/daemon-local-failure-isolation.md:120,304,957`。
- **Responsibility owner:** V1 Snapshot 精确恢复及 SessionRevert 已持久化恢复记录的消费边界。
- **Concrete behavioral consequence:** 用户升级程序后恢复旧会话，执行 redo 仍可能删除实际存在的文件，随后清除撤销记录。
- **Pre-R1 baseline behavior on the same path:** 原 restore 对缺失的目标路径执行 checkout，失败后记录错误，不主动删除该文件。
- **Round basis (later rounds):** unresolved prior；strict class（数据丢失）。
- **Minimal correction direction:** 让精确恢复在消费已有记录时同样具备可靠的删除依据，不能依赖仅在新版创建记录时执行的验证。

### B-12 连续撤销先修改工作树，再验证本轮恢复依据

- **Violated invariant:** I3。撤销前置条件失败时，工作树与已持久化撤销边界必须保持一致。
- **Evidence class:** reachable
- **Producer and execution path:** 第一轮工具修改 `a.txt`，第二轮修改 `b.txt`。随后 `a.txt` 发生修改并进入忽略规则。先撤销第二轮，成功保存不含 `a.txt` 的恢复树，并将 `b.txt` 还原。继续撤销第一轮时，当前代码先执行上一次的 `snap.restore()`，将 `b.txt` 改回撤销前内容，随后才执行新增的 `verifyRecovery()`。此时发现 `a.txt` 缺少恢复依据，抛错结束。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:320-325,1225-1236`、`packages/opencode/src/session/revert.ts:124-155`、`packages/opencode/src/snapshot/index.ts:268-279,404-434`。连续撤销的既有行为契约见 `packages/opencode/test/session/revert-compact.test.ts:945-1040`。
- **Canonical-plan evidence:** §10-S、§13-I3、§23 第三轮返工记录，`docs/plans/daemon-local-failure-isolation.md:120,151,957`，明确要求写回前验证恢复依据。
- **Responsibility owner:** V1 `SessionRevert.revert` 的连续撤销执行顺序。
- **Concrete behavioral consequence:** 第二次撤销返回失败，数据库仍保留第一次撤销的消息边界，但 `b.txt` 已恢复到第一次撤销之前的状态。后续发送消息还会根据旧边界清理历史，造成消息状态和实际文件不一致。
- **Pre-R1 baseline behavior on the same path:** 基线同样先恢复上一次文件，但没有当前新增的 `verifyRecovery()` 拒绝出口。本轮修改使前置检查失败发生在首次实际写回之后。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 将本轮全部恢复依据的验证移到首次文件写回之前，连续撤销失败时保留上次已提交的文件状态及消息边界。

### B-13 恢复依据检查会将目标不存在的符号链接误判为路径不存在

- **Violated invariant:** I3。磁盘上实际存在但未被快照收录的文件系统条目不能作为可恢复删除处理。
- **Evidence class:** reachable
- **Producer and execution path:** 已有工具授权路径随后变为指向不存在目标的符号链接，并被忽略规则排除。`verifyRecovery()` 调用 `fs.exists()`；该实现使用 `access(F_OK)`，会跟随符号链接。目标不存在时返回 `false`，导致检查放行真实存在的链接条目，后续恢复和删除均可继续执行。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:151-153,268-279,403-411,451-460`、`packages/core/src/fs-util.ts:200-202`、`packages/core/src/effect/app-node-platform.ts:9`、`node_modules/effect/src/FileSystem.ts:770-777`、`node_modules/@effect/platform-node-shared/dist/NodeFileSystem.js:33-44`。符号链接属于既有支持范围，见 `packages/opencode/test/snapshot/snapshot.test.ts:195-204,388-428`。
- **Canonical-plan evidence:** §10-G/S、§20、§23 第三轮返工记录，`docs/plans/daemon-local-failure-isolation.md:118-120,304,957`。
- **Responsibility owner:** V1 `Snapshot.verifyRecovery` 的文件存在性判断。
- **Concrete behavioral consequence:** 未进入恢复树的符号链接仍能被覆盖，随后 redo 删除对应路径，无法恢复原始链接。
- **Pre-R1 baseline behavior on the same path:** 原有恢复检查存在不足，但精确 restore 不会因为目标树缺少路径而主动执行新增的删除操作。
- **Round basis (later rounds):** introduced by delta；strict class（数据丢失）。
- **Minimal correction direction:** 恢复依据检查应判断路径条目本身是否存在，不能通过链接目标的可访问性判断。

## Non-blocking findings

本轮没有新增非阻断事项。

## Follow-up

保留此前记录的独立会话强制同步 status 错误信封问题。该路径属于固定基线已有行为，没有因本轮修改扩大影响，不纳入当前阻断项。

## Rejected speculation

- 不要求增加全局异常分派器、统一生命周期管理器或 daemon 自动重启服务。
- 不要求删除用户仓库中的 Git 锁、扫描清理其他进程的索引或复制工作树。
- 不要求自动重发消息或重放已经执行的工具。
- 不要求修复本次变更范围外的既有 Guard 问题。

## Requirement and traceability coverage

已再次核对原始需求、R5 完整方案、前两轮实施审计记录，以及固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552` 上全部 16 个生产文件和 17 个测试文件的实际变更。

### 上一轮阻断项复核

| 编号 | 结果 | 复核依据 |
|---|---|---|
| B-09 | 部分解决，仍阻断 | 新建撤销记录已经检查普通忽略文件；旧持久化记录仍能直接进入删除路径 |
| B-10 | 已解决 | `packages/core/src/git.ts:81-95` 在无种子 restore 发布之前，通过原有 Git 执行器建立真实空索引，失败时不发布 |
| B-11 | 已解决 | `packages/opencode/src/session/revert.ts:139` 恢复空值省略；`packages/opencode/test/session/revert-compact.test.ts:882-913` 验证最终持久化及 unrevert |

第一轮 B-01 至 B-08 的原始场景未发现本轮回退。

### 原始需求覆盖

| 验收项 | 审计结果 |
|---|---|
| I1 管道错误由资源本地处理、daemon 保持运行 | 核心修复成立 |
| I2 私有 Git 索引、锁冲突及有界回收 | 本轮空索引问题已修正 |
| I3 文件恢复、撤销准确性及持久化 | **B-09、B-12、B-13 阻断** |
| I4 Shell、WebSocket、通知插件、维护及可选服务隔离 | 通过源码及行为测试路径复核 |
| I5 TUI 瞬断恢复、审批与提问恢复 | 通过本次修改范围复核 |
| I6 生产规模及职责边界 | 通过 |

本机日志中的五次 EPIPE、`uncaughtException` 停机及对应快照索引锁失败记录已再次核对。原始断连问题的修复方向成立，当前阻断集中在本次修改引入的文件恢复行为。

## Primary-path and fallback verdict

**不通过。**

管道、私有索引、Shell 归档、WebSocket、通知及 TUI 均维持资源自身处理的路径。新增无种子空索引初始化属于首次操作的正常分支，符合单一执行路径要求。

剩余问题集中于 V1 恢复边界：删除依据在不同入口上不一致，连续撤销的验证又晚于第一次写回。修正应限定于现有 SessionRevert 和 Snapshot owner，无需增加全局恢复层。

## Code quality verdict

**不通过。**

独立 Git 核算：

| 检查项 | 实际结果 | 限制 |
|---|---:|---:|
| 生产文件 | 16 | ≤16 |
| 生产新增 | 684 行 | |
| 生产删除 | 565 行 | |
| **生产增删合计** | **1249 行** | **≤1600 行** |
| 测试文件 | 17 | |
| 测试增删 | +649 / -6 | |
| `git diff --check` | 通过 | |

生产代码剩余 **351 行增删预算**。未发现本次任务新增依赖、协议或数据库迁移。

R5 §23 第三轮记录为 763 项测试通过、5 项原有条件跳过、0 项失败，三包类型检查和 Guard 通过。本轮只读审计未独立执行 Bun 测试及类型检查。当前新增测试覆盖单次普通文件撤销，尚未覆盖上述旧记录、连续撤销失败和失效符号链接路径。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R5，实施审计第 3/3 轮。**

原始 daemon 断连修复方向正确，生产代码规模符合要求。当前仍有三个阻断项，均涉及本次修改新增的文件恢复行为。

根据 `.opencode/policy/first-principles-engineering.md:591-600`，实施审计已达到三轮上限。**B-09、B-12、B-13 保留为阻断性 Open decisions。** 当前版本不得标记为 verified 或提交；继续返工后的独立实施审计需要用户明确授权增加轮次。

|2|R5|yes|B-09,B-10,B-11|上一轮 N-01、N-02 已处理：|BLOCK|ses_d6bea5f15ffeSwFOb0Z0qTjTg9|

### Implementation audit 2 — R5 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9)

## Blocking findings

### B-09 V1 新增的精确恢复逻辑会误删被忽略的已有文件

- **Violated invariant:** I3。恢复必须准确还原撤销前的文件状态，不能扩大删除范围。
- **Evidence class:** reachable
- **Producer and execution path:** 第一次工具修改已有的 `a.txt`，生成包含该路径的 Patch。第二次工具将 `a.txt` 改回初始内容，同时把它加入 `.gitignore`。快照更新会将该文件从索引移除，但磁盘文件仍然存在。撤销两次操作时，第一份 Patch 仍授权恢复 `a.txt`，而保存的撤销前快照已经不包含该文件。执行 redo 时，新增的 `restore → revert` 路径将其判定为应删除。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:263-280,370-382,385-386,428-443`、`packages/opencode/src/session/revert.ts:109-139,169-172`。已跟踪文件修改后进入忽略规则的行为由 `packages/opencode/test/snapshot/snapshot.test.ts:568-599` 明确覆盖。
- **Canonical-plan evidence:** §10-S、§20，`docs/plans/daemon-local-failure-isolation.md:120,304`。
- **Responsibility owner:** V1 Snapshot 的恢复依据生成与精确恢复边界。
- **Concrete behavioral consequence:** 用户执行一次 undo、redo 后，原本存在且内容未发生净变化的 `a.txt` 反而被删除，撤销记录随后清除。
- **Pre-R1 baseline behavior on the same path:** 基线 `snapshot/index.ts:395-414` 的 restore 使用 checkout，目标树缺失路径时记录失败，不会主动删除该文件。
- **Round basis (later rounds):** introduced by delta；strict class（数据丢失）。
- **Minimal correction direction:** 在生成恢复依据时区分实际不存在的文件与因忽略规则未进入快照的文件，精确恢复只删除确认属于真实缺失的路径。

### B-10 空索引首次恢复会发布不存在的索引代，导致后续快照持续失败

- **Violated invariant:** I2、I3。成功发布的索引必须有效，单次操作不得永久阻断后续快照。
- **Evidence class:** reachable
- **Producer and execution path:** 新建 Git 仓库尚未执行 `git add`，源仓库没有 `index`。V2 `Snapshot.restore({ files: new Map() })` 可以作为首次快照服务调用；服务创建私有仓库时允许缺失种子。`withSnapshotIndex()` 跳过复制，却仍在 restore 模式下发布 UUID。空恢复不执行任何 Git 写入，最终 `current` 指向一个从未创建的索引文件。下一次 capture 发现 `previous` 存在，必然尝试复制该文件并失败。
- **Source evidence:** `packages/core/src/git.ts:50-91,443-479,507-510,773-819`、`packages/core/src/snapshot.ts:112-127,130-144,193-198`。空恢复是已有 Session 消费路径，见 `packages/core/src/session/revert.ts:109-116`；新建未暂存仓库的实际夹具见 `packages/core/test/snapshot.test.ts:71-80`。
- **Canonical-plan evidence:** §10-G/S、§16-G，`docs/plans/daemon-local-failure-isolation.md:118-120,190-195`，明确允许空仓缺失种子，同时要求发布有效缓存并保留空路径语义。
- **Responsibility owner:** `packages/core/src/git.ts` 的 `withSnapshotIndex`。
- **Concrete behavioral consequence:** 后续即使用户正常创建文件，快照仍会在复制不存在的索引时返回不可用，该目录无法通过下一次正常采集自行恢复。
- **Pre-R1 baseline behavior on the same path:** 基线没有 `current` 代际指针，空恢复不会产生持久的无效索引引用，后续正常采集仍能创建索引。
- **Round basis (later rounds):** strict class（新增持久化状态损坏及功能回归）。
- **Minimal correction direction:** 保证 restore 发布前已经存在有效的等价索引，空恢复不得发布不存在的索引代，并验证无种子首次恢复后的下一次捕获。

### B-11 V1 返工重新将辅助 diff 失败持久化为有效空字符串

- **Violated invariant:** I3 及批准的可选结果契约。辅助 diff 失败应省略该字段，保留真实恢复依据。
- **Evidence class:** contracted
- **Producer and execution path:** 文件撤销完成后，`snap.diff()` 遇到超时或文件系统失败，经 `optional("")` 返回空字符串。本轮删除了上一轮消费侧的 `|| undefined`，直接将空字符串写入 `rev.diff`，随后通过 `Session.setRevert()` 持久化。
- **Source evidence:** `packages/opencode/src/snapshot/index.ts:451-464`、`packages/opencode/src/session/revert.ts:135-146`、`packages/opencode/src/session/session.ts:831-840`、`packages/core/src/v1/session.ts:68-76`、`packages/schema/src/revert.ts:17-26`。现有失败注入测试见 `packages/opencode/test/snapshot/snapshot.test.ts:1386-1397`。
- **Canonical-plan evidence:** §10-S，`docs/plans/daemon-local-failure-isolation.md:120` 明确规定“失败省略 diff，保留 snapshot 和 revertedPaths 并持久化”。
- **Responsibility owner:** V1 `SessionRevert.revert` 的可选差异消费边界。
- **Concrete behavioral consequence:** 持久化记录和对外返回结果将未成功取得的差异表达为已取得的空差异，丢失批准要求的结果区别。
- **Pre-R1 baseline behavior on the same path:** 基线对部分 Git 非零退出也会返回空字符串；文件系统缺陷则可能直接中断撤销。本次新增辅助失败隔离，批准的目标明确要求在消费边界省略失败结果。
- **Round basis (later rounds):** introduced by delta。本轮返工移除了上一轮已有的空值归一化。
- **Minimal correction direction:** 恢复消费侧对不可用 diff 的省略语义，并直接验证最终保存的撤销记录仍包含原树及恢复路径。

## Non-blocking findings

上一轮 N-01、N-02 已处理：

- 初始化注释已经改为中文。
- 维护线程测试现在核实实际故障日志、同一 daemon PID、租约重新获取及 HTTP 会话请求，见 `packages/opencode/test/cli/tui/daemon.test.ts:2911-2964`。

本轮没有新增非阻断事项。

## Follow-up

保留上一轮记录的独立会话强制同步 status 信封问题。该路径仍在 `packages/tui/src/context/sync.tsx` 的 `session.sync()` 中，属于原有行为，本次未改变其状态提交逻辑，不纳入本轮返工。

## Rejected speculation

- 不要求删除用户仓库的 Git 锁或其他进程持有的索引。
- 不要求增加全局异常吞噬、任务监督器或自动重发消息。
- 不要求扩展到跨主机锁、进程崩溃续跑或无关的既存 Guard 问题。
- 不因 Flock 原有退避抖动、测试夹具形式或个人代码风格偏好阻断实施。

## Requirement and traceability coverage

已重新核对固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`、R5 完整方案、上一轮审计记录，以及全部 16 个生产文件和 17 个测试文件的实际变更。

### 上一轮阻断项复核

| 编号 | 复核结果 | 实际依据 |
|---|---|---|
| B-01 | 已解决原场景 | V2 预览与写回使用同一授权集合，不再按写回前的忽略规则二次删减清单 |
| B-02 | 已解决原场景 | V1 精确 restore 复用选择性恢复，合法删除可以 redo；新增误删问题单列 B-09 |
| B-03 | 已解决 | V2 先查询目标树，批量写回失败直接结束，取消逐文件重做 |
| B-04 | 已解决 | `SnapshotCommand` 覆盖 discover、初始化、查询和写回；V1 `cat-file` 已补强制回收期限 |
| B-05 | 已解决 | 独立列表刷新自行处理传输错误并安排重取 |
| B-06 | 已解决 | 启动维护恢复在放行前重新确认锁目录不存在 |
| B-07 | 已解决 | workspace 状态读取分支区分本地传输失败与其他失败，保留 attach 原行为 |
| B-08 | 已解决 | 新增真实 Git、Session 表、投影、stage 和 clear 的行为测试，见 `packages/core/test/session-revert.test.ts:25-91` |

### 原始需求复核

| 验收项 | 结果 |
|---|---|
| I1 管道异常局部处理、daemon 持续运行 | 核心修复成立 |
| I2 私有索引隔离、失败后重新可用 | B-10 阻断 |
| I3 撤销与恢复准确性、取消及持久化 | B-09、B-10、B-11 阻断 |
| I4 Shell、WebSocket、通知、维护及可选服务隔离 | 通过源码及行为测试路径复核 |
| I5 TUI 瞬断恢复、审批和提问恢复、主动停机 | 通过本次变更范围复核 |
| I6 生产规模与责任边界 | 通过 |

原始事故的五次 EPIPE 与同一私有快照 `index.lock` 故障仍可在本机日志中直接对应。当前实现通过资源监听寿命和独立索引修复这条故障链，主进程保留未知致命异常的受控退出，符合用户要求的局部处理方向。

## Primary-path and fallback verdict

**部分通过。**

上一轮指出的批量 checkout 失败后逐文件重做已经移除。暂时性锁冲突仍由现有 Flock 和私有索引负责，未新增备用消息执行路径、全局错误码放行或重复工具执行。

B-09 的问题来自将快照未收录文件解释为真实删除；B-10 来自发布尚不存在的权威缓存；B-11 来自将辅助失败表达为有效空结果。这三处均应在现有 owner 内修正，无需增加新的恢复层。

## Code quality verdict

**不通过。**

独立 Git 核算结果：

| 检查项 | 实际结果 | 限制 |
|---|---:|---:|
| 生产文件 | 16 | ≤16 |
| 生产新增 | 647 行 | |
| 生产删除 | 558 行 | |
| **生产增删总量** | **1205 行** | **≤1600 行** |
| 测试文件 | 17 | |
| 测试增删 | +589 / -5 | |
| `git diff --check` | 通过 | |

本轮生产代码仍有 **395 行增删预算**。与任务无关的 Mermaid、依赖及其他计划文件已排除。

R5 §23 第二轮记录为 761 项测试通过、5 项跳过、0 项失败，三包类型检查及 Guard 通过。该记录与当前文件规模一致。本轮为只读独立审计，未独立执行 Bun 测试、类型检查及 Guard，因此不将方案中的执行记录表述为本轮独立运行结果。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R5，实施审计第 2/3 轮。**

上一轮八项阻断的原始场景均已处理。当前仍有三项阻断，优先处理 **B-09 文件误删、B-10 无效索引持久化、B-11 可选差异错误语义**。这三项均可限定在现有生产文件内修正，不需要扩大文件范围或引入统一异常管理层。

当前版本不得标记为 verified 或提交。

|1|R5|yes|B-01..B-08|N-01,N-02|BLOCK|ses_d6bea5f15ffeSwFOb0Z0qTjTg9|

### Implementation audit 1 — R5 (ses_d6bea5f15ffeSwFOb0Z0qTjTg9)

## Blocking findings

### B-01 V2 撤销可能遗漏实际改写的文件，导致 redo 无法恢复

- **Violated invariant:** I3。撤销记录必须准确覆盖实际改写的授权文件。
- **Evidence class:** reachable
- **Producer and execution path:** 第一次工具调用修改已跟踪的 `a.txt`，第二次修改 `.gitignore`，加入 `a.txt`。撤销两次操作时，`next` 包含两个文件。新实现先按撤销前的忽略规则过滤预览，再按完整的 `restore` 清单写回两个文件。最终持久化的 `revert.files` 缺少 `a.txt`。
- **Source evidence:** `packages/core/src/session/revert.ts:53-68,78-106,110-121`、`packages/core/src/snapshot.ts:178-192`、`packages/core/src/git.ts:518-530,566-602`、`packages/core/src/session/projector.ts:670-687`。`git check-ignore --no-index` 按当前工作树的忽略规则判断，包括已跟踪文件。
- **Canonical-plan evidence:** §10-S、§16-G/S，`docs/plans/daemon-local-failure-isolation.md:120,194-195`。
- **Responsibility owner:** V2 `Snapshot.preview` 与 `SessionRevert.stage` 的恢复清单生成边界。
- **Concrete behavioral consequence:** `clear()` 只恢复 `.gitignore`，丢失 `a.txt` 的撤销前内容，随后清除撤销记录。
- **Pre-R1 baseline behavior on the same path:** 基线先恢复文件，再计算差异。恢复后的 `.gitignore` 已解除对 `a.txt` 的忽略，两个文件均进入恢复清单。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 让预览、实际写回与持久化恢复清单使用一致的授权路径及目标状态，并用真实 Git 验证上述两步操作经过 stage、clear 后内容完整恢复。

### B-02 V1 删除文件后的正常 redo 被新增错误检查阻断

- **Violated invariant:** I3。正常文件撤销与恢复必须保持可用。
- **Evidence class:** reachable
- **Producer and execution path:** 工具删除已有文件，生成包含其路径的 Patch。执行 undo 时保存的原始树中已不存在该文件，随后 `snap.revert()` 将其恢复。执行 redo 时，`snap.restore()` 对原始树直接执行 `git checkout <tree> -- <file>`，缺失路径导致非零退出，新增的 `checked()` 将其转换为失败。
- **Source evidence:** `packages/opencode/src/tool/apply_patch.ts:145-154`、`packages/opencode/test/snapshot/snapshot.test.ts:183-191`、`packages/opencode/src/session/revert.ts:124-139,159-175`、`packages/opencode/src/snapshot/index.ts:90-94,383-397,433-448`、`packages/tui/src/routes/session/index.tsx:1264-1285`。Git 2.56.1 的 [checkout 实现](https://github.com/git/git/blob/v2.56.1/builtin/checkout.c#L387-L402) 跳过目标树不存在的条目，[未匹配路径返回 1](https://github.com/git/git/blob/v2.56.1/builtin/checkout.c#L641-L659)。
- **Canonical-plan evidence:** §10-S、§16-S，`docs/plans/daemon-local-failure-isolation.md:120,193-194`。
- **Responsibility owner:** V1 `Snapshot.restore` 的选择性恢复语义。
- **Concrete behavioral consequence:** `/redo` 无法恢复消息边界，后续再次 undo 同样会在恢复上一次撤销时失败。当前 TUI 调用又没有处理这次失败。
- **Pre-R1 baseline behavior on the same path:** 基线记录 checkout 失败后仍清除撤销标记，文件恢复存在旧缺陷，但消息 redo 可以完成。当前实现新增了消息恢复阻断。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 精确路径恢复复用已有的目标树存在性判断，正确处理目标树中的合法缺失，真正的 Git 查询及写回失败继续保留撤销标记。

### B-03 V2 新增写回超时会触发逐文件重做

- **Violated invariant:** I3，以及禁止失败后转入替代成功路径的硬门禁。
- **Evidence class:** reachable
- **Producer and execution path:** 同一快照中两个互不包含的文件进入批量 checkout。新增的 30 秒进程预算在 checkout 期间耗尽，`repositoryOperation` 返回 `OperationError`。现有批量分支将所有失败转换为 `false`，随后再次逐个执行 checkout 或删除。
- **Source evidence:** `packages/core/src/git.ts:407-428,765-806`、`packages/core/src/process.ts:189-202`、`packages/core/src/snapshot.ts:195-200`。真实批量入口见 `packages/core/test/git.test.ts:175-182`。
- **Canonical-plan evidence:** §10-G/S、§11，`docs/plans/daemon-local-failure-isolation.md:119-120,131-135`；`.opencode/policy/first-principles-engineering.md:251-263`。
- **Responsibility owner:** `Git.tree.restore`。
- **Concrete behavioral consequence:** 已经部分写回的操作超时后，程序可能重新覆盖文件，并将第二次执行的结果作为首次操作成功返回；耗时还会随文件数量继续增长。
- **Pre-R1 baseline behavior on the same path:** 基线已有批量失败后的逐文件处理，但没有本次新增的进程超时。原本执行超过 30 秒仍能正常完成的批量写回，现在会被中断并重新执行。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 在写回前确定目标树中的存在与缺失路径，每项文件变更只执行一次，实际 checkout 超时或失败直接结束本次恢复。

### B-04 快照的部分 Git 进程仍缺少有限强制回收时间

- **Violated invariant:** I2、I3。辅助 Git 操作必须有界结束，取消后能够释放资源和互斥。
- **Evidence class:** contracted
- **Producer and execution path:** V2 每次 capture 和 files 都会先 discover；初始化、源仓 check-ignore 和只读比较也会启动 Git。当前 `forceKillAfter` 只在 `snapshotEnv()` 返回索引时设置。这些命令没有索引环境，因而没有强制回收期限。POSIX 子进程或其进程组不响应 SIGTERM 时，外层 timeout 仍会等待子操作的 finalizer。
- **Source evidence:** `packages/core/src/snapshot.ts:105-125,146-155`、`packages/core/src/git.ts:261-273,407-416,438-460,571-578,1048-1062`、`packages/core/src/cross-spawn-spawner.ts:503-524`、`node_modules/effect/src/internal/effect.ts:1465-1488,3602-3605`。拒绝 SIGTERM 的真实进程测试见 `packages/core/test/effect/cross-spawn-spawner.test.ts:531-537,595-603`。V1 独立的 `cat-file` 调用也未设置该期限，见 `packages/opencode/src/snapshot/index.ts:530-536`。
- **Canonical-plan evidence:** §10-G、§16-G，`docs/plans/daemon-local-failure-isolation.md:119,191`。
- **Responsibility owner:** Snapshot 发起的 Git 调用及其进程作用域。
- **Concrete behavioral consequence:** 30 秒到期后仍可能等待进程退出；发生在持锁期间时，同目录其他快照持续竞争失败，V2 工具执行或最终发布仍可能停住。
- **Pre-R1 baseline behavior on the same path:** 同类等待原本没有操作预算。本次要求明确覆盖首次 discover、最终文件枚举及取消回收，当前只落实了部分命令。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 将快照所属 Git 命令的有限回收策略与是否使用临时索引解耦，覆盖准备、忽略查询、比较及批量读取，同时保持普通 Git 行为。

### B-05 TUI 的独立会话列表刷新新增未处理拒绝

- **Violated invariant:** I5。瞬断保留现有状态，不能把辅助读取错误传递给无错误处理的交互调用方。
- **Evidence class:** reachable
- **Producer and execution path:** 用户在工作区会话删除失败对话框中确认删除工作区，删除成功后执行 `sync.session.refresh()`。此时 `/session` 单次断连，新增 `.then(sdk.checked)` 将 SDK 错误信封变为拒绝；调用链没有经过 `bootstrap()` 的重试处理。对话框以 `void confirm()` 发起该操作。
- **Source evidence:** `packages/sdk/js/src/v2/gen/client/client.gen.ts:90-115`、`packages/tui/src/context/sdk.tsx:215-220`、`packages/tui/src/context/sync.tsx:850-878,1585-1587`、`packages/tui/src/component/dialog-session-list.tsx:510-529`、`packages/tui/src/component/dialog-session-delete-failed.tsx:36-45,79-82`。工作区迁移也经由同一入口，见 `packages/tui/src/component/dialog-workspace-create.tsx:155-162`。
- **Canonical-plan evidence:** §10-U、§16-U，`docs/plans/daemon-local-failure-isolation.md:125,201-202`。
- **Responsibility owner:** `SyncProvider` 的列表读取与公开刷新接口。
- **Concrete behavioral consequence:** 实际删除已经完成，后续导航、列表刷新和对话框收尾被跳过，同时产生未处理的 Promise 拒绝。
- **Pre-R1 baseline behavior on the same path:** 默认 SDK 返回错误信封，原列表读取仍完成 Promise。基线会误清列表，但不会在该处中断操作收尾。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 在列表刷新 owner 内区分受 bootstrap 管理的读取与独立刷新，独立刷新遇到断连时保留旧列表并完成自身错误结算。

### B-06 维护线程的租约清理失败仍可能被认定为已结算

- **Violated invariant:** I4。只有确认本次维护资源已经清理，才允许越过启动恢复失败。
- **Evidence class:** reachable
- **Producer and execution path:** 恢复 `interrupted` 任务时，线程已经创建维护锁目录，随后发布 `owner.json` 失败，撤销目录也失败。此时租约尚未上报，父线程收到普通文件系统错误。`reconcileMaintenanceTask()` 对原本就是 `interrupted` 的记录直接返回，不检查遗留目录。新增分支据此构造 `SettledMaintenanceError` 并允许启动。
- **Source evidence:** `packages/opencode/src/cli/tui/server-lock.ts:293-302,345-347,414-420,456-462`、`packages/opencode/src/cli/maintenance.ts:68-72`、`packages/opencode/src/cli/tui/worker.ts:85-93,217-223,240-255,338-345`。当前线程故障测试注入点位于创建目录之前或任务 checkpoint，见 `packages/opencode/test/cli/tui/daemon.test.ts:585-598,2784-2815`。
- **Canonical-plan evidence:** §10-E，`docs/plans/daemon-local-failure-isolation.md:123`，明确要求清理失败和所有权无法确定时保留启动门禁。
- **Responsibility owner:** 维护线程的租约生命周期及父线程启动恢复判定。
- **Concrete behavioral consequence:** 残留的无 owner 维护锁会使后续维护请求持续返回 busy，下一次启动恢复也可能再次失败。当前启动却已把这次操作认定为安全结算。
- **Pre-R1 baseline behavior on the same path:** 首次 ready 前的普通维护失败会拒绝启动；当前新增放行条件无法区分普通任务故障与租约清理失败。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 让启动恢复只接受已明确完成资源清理的任务失败，保留租约建立及清理失败的真实分类。

### B-07 工作区状态读取失败改变了 attach 的现有行为

- **Violated invariant:** I5 及 R5 明确保留的 attach、非传输错误语义。
- **Evidence class:** reachable
- **Producer and execution path:** `opencode attach` 不传 `reconnect`。工作区列表请求成功，独立的 status 请求失败时，新增 `if (!status?.data) return` 直接丢弃已成功取得的列表。本地 daemon 返回 HTTP 错误信封时也会进入同一分支。
- **Source evidence:** `packages/opencode/src/cli/cmd/attach.ts:130-145`、`packages/tui/src/context/project.tsx:55-72`、`packages/tui/src/context/sdk.tsx:215-220`、`packages/sdk/js/src/v2/gen/client/client.gen.ts:202-232`、`packages/tui/src/component/dialog-workspace-list.tsx:33-51,89-93`。
- **Canonical-plan evidence:** §10-U，`docs/plans/daemon-local-failure-isolation.md:125`。
- **Responsibility owner:** `ProjectProvider.syncWorkspace`。
- **Concrete behavioral consequence:** 首次连接时工作区列表可能为空，后续刷新可能继续显示已删除的工作区，用户无法使用刚刚成功读取的工作区列表。
- **Pre-R1 baseline behavior on the same path:** `81b6d24d7b5:packages/tui/src/context/project.tsx:55-68` 仍提交成功的列表，并独立处理缺失的状态结果。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 将新增加的状态保留规则限定到批准的本地传输错误路径，保留 attach 和其他失败情况下已成功读取的列表。

### B-08 V2 写回前预览缺少批准要求的行为验证

- **Violated invariant:** I3 及行为敏感测试门禁。
- **Evidence class:** contracted
- **Producer and execution path:** `SessionRevert.stage()` 新增带 `baseline` 的 preview，直接决定文件恢复记录和后续 clear。现有两处 Session 测试用替身生成预览结果，真实 Snapshot 测试只调用不带 `baseline` 的旧预览路径。
- **Source evidence:** `packages/core/test/session-revert.test.ts:38-42,82-101`、`packages/core/test/session-projector.test.ts:1264-1273,1293-1298`、`packages/core/test/snapshot.test.ts:56-63`、`packages/core/src/snapshot.ts:178-192`。
- **Canonical-plan evidence:** §16-S、§23，`docs/plans/daemon-local-failure-isolation.md:194-195,871-898`；`.opencode/policy/first-principles-engineering.md:325-328,529-538`。
- **Responsibility owner:** V2 Snapshot 与 SessionRevert 的行为测试。
- **Concrete behavioral consequence:** 当前测试即使预览使用错误的基线、过滤掉实际改写的文件，仍能通过。B-01 正是现有断言无法识别的回归。
- **Pre-R1 baseline behavior on the same path:** 基线会在写回后重新采集，并在采集失败时使用原树替代；批准的验证要求明确要求暴露该缺陷。
- **Round basis (later rounds):** 首轮实现审计。
- **Minimal correction direction:** 通过真实目标树和文件内容验证 stage、持久化差异、clear，补齐写回后采集不可用的基线红测及对应绿测。

## Non-blocking findings

- **N-01：** `packages/opencode/src/snapshot/index.ts:335` 的英文说明沿用了旧初始化逻辑中的注释，建议按仓库中文注释规则整理。
- **N-02：** `packages/opencode/test/cli/tui/daemon.test.ts:2784-2815` 的新增维护测试只断言最终服务可用。补充确认故障确实触发、租约已清理和后续维护可用，可避免测试在未来绕开维护恢复时继续通过。

## Follow-up

`packages/tui/src/context/sync.tsx:1627-1642` 的独立会话强制同步仍将 status 错误信封转换为空表。此路径由 `packages/tui/src/routes/session/index.tsx:528-532` 在重连时触发，与 bootstrap 并行。该行为在固定基线中已经存在，本次没有改动该提交路径；归为后续事项，不扩展本轮要求。

## Rejected speculation

- 不要求在全局 `uncaughtException` 中吞掉所有异常。资源 owner 才能正确结束对应操作；未知的主线程致命错误继续走受控清理符合原始需求。
- 不要求删除用户仓库的 `.git/index.lock`，也不要求清除其他活动进程的索引。私有索引隔离符合用户明确允许的跳过旧锁方案。
- 不要求自动重发消息、重放工具、复制工作树、增加监督服务或增加另一套恢复算法。
- 不将 Flock 的退避抖动导致实际等待略超过配置值单独判为阻断。现有获取路径有明确期限。

## Requirement and traceability coverage

已核对固定基线 `81b6d24d7b5efd7af7afb1d033dc833832ab9552`、R5 当前批准记录、16 个生产文件和 17 个测试文件的实际变更，包括未跟踪的 `digitalocean.test.ts`。

**原始断连根因已独立核实。** 本机 `C:\Users\Lenovo\.local\share\opencode\log\opencode.log` 中五次不同 daemon 运行实例均出现 EPIPE、`uncaughtException` 停机和同一私有快照索引锁对应的 Git 128：

| 本地时间 | 异常与停机日志行 | Git 锁错误日志行 |
|---|---:|---:|
| 17:54:17 | 8337982–8337983 | 8337995 |
| 17:58:10 | 8338456–8338457 | 8338467 |
| 18:01:22 | 8339439–8339440 | 8339455 |
| 18:03:04 | 8340058–8340059 | 8340024 |
| 18:04:57 | 8340397–8340398 | 8340401 |

`node_modules/@effect/platform-node-shared/dist/NodeSink.js:62-75` 的临时错误监听在写端生命周期结束前撤除，与实际断连链路吻合。当前 spawner 将输入错误监听保留至 close，修复位置正确。

| 验收项 | 实现审计结果 |
|---|---|
| I1 管道错误局部结算、daemon 存活 | 核心修复和同 PID 探针路径成立 |
| I2 私有锁、有效快照、辅助任务有界结束 | 部分通过，B-04 |
| I3 撤销、恢复、取消和持久化准确性 | 阻断，B-01、B-02、B-03、B-08 |
| I4 Shell、WS、插件、维护、可选服务隔离 | Shell、WS、通知、mDNS、OAuth 主路径成立；维护启动存在 B-06 |
| I5 TUI、草稿、审批、提问及重连 | bootstrap 与 scoped question 重试已接入；存在 B-05、B-07 |
| I6 生产规模、所有权与提交边界 | 通过，16 个文件，新增 513 行、删除 501 行，共 **1014 行** |

R5 相对 R4 的跨进程互斥调整已落实到 `packages/core/src/git.ts:24-89`。现有 Flock 负责竞争、心跳及令牌释放，私有索引按代发布，普通用户仓库不参与代际退役。该调整解决了仅进程内互斥无法保护独立 CLI 的问题，没有必要再增加锁管理层。

## Primary-path and fallback verdict

**不通过。**

输入管道、私有索引、Shell 归档、WebSocket 和通知插件的主要修改均落在对应资源 owner。TUI 重试只重取读取操作，未发现新增消息重放。

B-03 使现有批量 checkout 后的替代执行路径接收新增超时失败，违反单一写回路径要求。B-06 又将尚未证明清理完成的维护失败转换为启动可接受状态。两者均属于实际执行语义问题，不能按诊断分支处理。

实际 diff 未发现新增全局异常放行、备用数据源或超过诊断预算的明确证据。

## Code quality verdict

**不通过。**

- 独立执行的任务范围 `git diff --check` 通过。
- 独立核算生产代码预算为 **16/16 个文件、1014/1600 行**。
- 未发现本任务新增依赖、协议、迁移或无关生产文件。Mermaid 等已有工作区变更已排除。
- R5 §23 记录了 758 项测试通过、5 项跳过及三包类型检查通过。当前审计仅获准执行只读 Git 命令，未独立运行 Bun 测试及类型检查；这些结果保留为计划记录，不能替代 B-08 缺少的敏感验证。
- B-03、B-05、B-06 涉及错误结算及职责边界，B-08 涉及必需测试覆盖，均未通过代码质量硬门禁。

## Release verdict

**BLOCK — `docs/plans/daemon-local-failure-isolation.md` R5，实施审计第 1/3 轮。**

原始 EPIPE 断连的修复方向正确，代码规模满足要求。当前实现仍有八项阻断。优先修正文件恢复清单、删除文件后的 redo、超时后的重复写回，再处理进程回收、维护租约和 TUI 刷新边界。修正后须对完整实现重新审计，当前版本不得标记为 verified 或提交。
