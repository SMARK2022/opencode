# Canonical Implementation Plan: 共享 daemon 的 Kettu Server 接入与待办同步

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原文，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-25

本文是唯一实施规格。固定基线为本 GOAL 实施前 HEAD `c24f44d870a697231714f4e7457e8f7fbb6f1604`。它没有 Kettu Server 代码，
本次完整变更包含会话内先于 GOAL 写入的接入代码。此前 Server 工作在 `eef5142e3ba` 一带已存在于工作区；
并行任务提交的非本任务改动不纳入本次变更。复现原始错位以同一 HEAD 上的未提交现场为输入（§4），
不能把“HEAD 没有入口”当成待办的红测。目标 verified-implementation-and-commit，禁止推送。

## 1. Verbatim Requirement

当前整体而言没有什么大问题，然后这个Flex我也看了一下，确实是这样，应该是模型的问题，而不是这个tire的问题。所以现在的话，我看你好像是创建了一个这个脚本，但是按照我的理解，这一套是不是说注册成一个SDK更好呢？包括我看你也修改了一些什么package.json等等一些东西。然后我希望你的修改内容满足GUARD。也就是按照Pony Tail啊等等一些原则逻辑，按照Guard的一些逻辑内容去检查一下，看一看，看看位置什么的是否需要进行迁移。功功能面的话，整体没有什么大问题。但同时我看你创建了一个Bun的Cache文件夹，导致它在跟踪。所以我说你看一看是不是这个创建的文件夹有问题？如果有问题的话，你可以把这个文件夹给它移除掉，或者说放进回收站里。

与此同时，我现在又观察到对应的这么一个会话，它现在给我显示说有什么等待我处理什么的。但你其实可以看到它当前并不是这样的，并没有人等着我待办。就是这个EXA里面，按理来讲它不应该等着我待办，没有东西当前，而且会话状态也是显示正在运行的，但是你可以看到它这个KETTU就没显示在运行，它就显示在等待我处理，但事实上没有任何东西等待我处理。

是这样的，在工作区恢复Stash之前，就是Stash被吐出来给你恢复现状之前，你可以轮询着，当前没有其他的问题，只是有一个Agent它在提交Push，你们的修改需要被Rebase，仅此而已。然后我当前我去睡觉了，我希望你自己去完整做完相应的完整内容。

- **目标终态**：< verified-implementation-and-commit>
## 可选 Commit
仅当终态是 `verified-implementation-and-commit` 且状态已 verified：

1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径(包括plan)；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。

延续用户约束：“我不希望调整KETTU。”“OK，那现在请你结合相关的逻辑内容进行按照Server模式的迁移，或者说支持，以Pony tail的模式，以最小修改去进行支持。需要完整支持其相关的Feature的展示啊等等一些东西。”
保留前述共享 daemon、固定程序名、原生交互、删除不伤后端和有界历史的选择。截图显示同一时刻侧栏报一个授权，Pulse 待处理而菜单无命令审批。

## 2. Explicit Non-Goals

不改 Kettu、Pulse、用户设置、模型档位、数据库、正式二进制、远端服务或其他 Agent 的文件/索引/stash；
不升级 OpenCode，不恢复旧 ACP 接入，不用伪答复修改授权或主动结束会话。不承诺重写离线客户端缓存。

## 3. Repository Context

|Source|约束|
|---|---|
|AGENTS.md、packages/opencode/{AGENTS.md,test/AGENTS.md}、src/server/routes/instance/httpapi/AGENTS.md|包内测试、复用 SDK、Effect 测试资源自动清理、不改公共 HttpApi 或生成物|
|CONTEXT.md:125,166,259；docs/adr/README.md、0001|权限归发起方；流无重放保证；ADR 仅分诊|
|.opencode/policy/first-principles-engineering.md、templates/canonical-plan.md；script/guard/{README.md,rules.ts,shape.ts,syntax.ts,size.ts,gate.ts,affected-rules.ts}|唯一计划、先审后改、真实行为验证、运行时代码受门禁。|

## 4. Files and Evidence Read

以下为其他 Agent 恢复的现场，git hash-object 与 `0d4814bfefe^3` 的五个新文件和 `0d4814bfefe` 的清单一致。
审计必须看从 HEAD 起的全部六个文件，包括未跟踪文件。清单仅增一行导出。
```
packages/opencode/script/kettu.ts ba810957af1b9bcd9454f699be03687f4c0df166
packages/opencode/src/cli/kettu/server.ts 0c44452fd83fb08699ff05343181493c1d7de5bb
packages/opencode/src/cli/kettu/view.ts 8a1b4c6ec5014e985cdd8affe621d2e86fe7a940
packages/opencode/src/cli/kettu/events.ts 9a219015df25728b7aa3d00b1cdef1990d8d3d5c
packages/opencode/test/cli/kettu.test.ts 220be856eff2ea18f7426962058ad91cfb89b795
packages/tui/package.json 8d817f5ce8fbe07f0773c489241583411405b651
```

|证据|意义|分类|
|---|---|---|
|上述六文件、packages/opencode/{package.json,tsconfig.json,script/build.ts,src/server/auth.ts,src/tool/shell/id.ts,src/session/schema.ts}、packages/core/src/{network-proxy.ts,installation/version.ts}、根 package.json/.gitignore|进程、鉴权、命名、依赖、构建|observed|
|packages/sdk/js/{package.json,src/v2/client.ts,src/error-interceptor.ts,src/v2/gen/{types.gen.ts,sdk.gen.ts}}|SDK v2 是 daemon 客户端；throwOnError 用 cause 保存 HTTP 状态；question 支持 sessionID、permission 列表按目录|contracted|
|packages/opencode/src/{permission/index.ts:293–315,396–465,question/index.ts:87–157,session/status.ts:29–44,session/tools.ts:143–173,session/processor.ts,tool/question.ts:25–28,server/routes/instance/httpapi/handlers/{question,permission}.ts}|发起绑定 messageID/callID，先入 pending 再发 Asked；回复移除并发布；中断 finalizer 只删除，不保证 Replied|observed|
|packages/tui/src/{component/prompt/index.tsx,util/parse-goal-slash.ts}、test/cli/cmd/tui/parse-goal-slash.test.ts；opencode/test/cli/acp/helpers.ts、test/lib/llm-server.ts、test/fixture/fixture.ts|命令解析与测试环境|contracted|
|KettuAI/Kettu v0.1.105 src/agent-host/opencode/{connection.ts:1351–1389,2327–2446,2456–2572,2780–2790,2895–3026,protocol.ts:279–307,options.ts:52–100}，sessions.ts:37787,38287,38374–38413,38532,46645；light-model.ts、outline-titles.ts|GET 恢复与实时事件并行；请求按 ID 保存一个 AbortController；宿主每次建不同卡；默认模型和后台选模分开|observed|
|用户截图、Kettu state/island-snapshot.json 与 threads.db 仅对照状态、daemon status/permission/question/children 查询|事后同名本机主会话已 idle、权限/问题/子授权全零；当时其他在等的 ID 不同，不能把另一台设备的卡当作原图。未抓到原始事件次序|observed|

## 5. Current Behavior

HEAD 原生 CLI/ACP 不提供这个共享会话的 Kettu Server 入口。工作区入口由 Kettu 启动，SDK 将同一 daemon 的 HTTP + global SSE 映射到 Kettu。
`resumeSession/attach/resync → waiting → GET permission/form` 与 `permission.asked/form.created → ask/fill` 两路汇入 `session.requests`。
Kettu 只对先 SSE 后 GET 去重；GET 先显示后，迟到的 SSE 无条件再次 ask，覆盖同 ID 的撤回句柄。
`answered/withdraw` 只能撤回 map 中最后一张。宿主未撤回的权限使 waitingForUser 优先于运行。
工具中断还能在运行中移除后台待办而不发 reply；当前适配器只增补列表，直到 idle 才撤回。

## 6. Supported Input Domain and Reachability

|条件|生产者|保证|到达路径|Owner|分类|
|---|---|---|---|---|---|
|同一请求先 GET 或先 SSE、多个实例|pending 与事件发布、异步传输|请求 ID 唯一；跨通道无顺序保证|GET、global.event|Turn|reachable|
|答复、问题拒绝、列表成功缺项、工具终态、会话 idle|SDK/工具生命周期|列表是当前目录或会话快照，ID 关联工具可选；同一轮可并行|Events.waiting/receive|Turn|observed/contracted|
|GET 在途收到新增、已解决、idle 或失败|并发 SSE、SDK reject|旧快照不保证最新|join 后读列表|Events|reachable|
|启动、浏览、模型、普通消息和命令、授权和文件修改|Kettu 原生驱动|localhost Basic，Kettu 私有进程、共享会话|script → SDK|CLI adapter|observed|

## 7. Required Invariants

|ID|行为|证据|现测|
|---|---|---|---|
|I1|复用既有 TUI 会话与 SDK，进程独立、删除仅忘客户端、输入输出及真实错误可见|§1 背景、§4|kettu.test.ts 现场九例|
|I2|同一连接中同会话同一等待最多只有一个有效句柄；真实待办可查看/答复，不能吞掉另一个会话或并发请求|截图、consumer|重连有测试，竞态未覆盖|
|I3|已结束等待不再遮挡运行；等待撤回不结束执行、不授权、不驳回；真实结束照常上报|截图、生产者清理|已有 interrupt，缺持续运行|
|I4|运行时进入 Guard、单一 Goal 语法、无缓存产品污染，保留其他并行改动|§1|Guard、git、TUI 测试|

## 8. First Divergence and Root Cause

|不变量|首次偏离|Owner|证明|
|---|---|---|---|
|I1/I4|原没有共享 Server；原试制运行时代码放 script，缺少 src 门禁；SDK 错误被当 500|CLI 进程与映射|曾用缺失会话测试得到 500，按 SDK cause 修复后 404；旧导出缺失时解析 TS2307|
|I2|GET 已登记后 interaction 对同 ID 仍 emit；上游本来要并行提供事件和真实列表|连接内 Turn|A|
|I3|等待集合只增不减且丢掉来源；pending 的无回复释放无法向 Kettu 投影|Events/Turn|B/C|

原始反馈：在 packages/opencode 运行 `bun -e`，内存加载现场 view/Events 与 Kettu connection.ts:2901–2904 的 answered。
用 ReadableStream 输送 SDK global.event，server.connected 作顺序栅栏；模拟 Kettu 每次 ask 注册独立 abort 卡，GET 仅对未登记 ID ask。
busy → GET 同一权限 → A 再送 asked，reply；B 只送空列表重读；C 只送同 message+call 的工具 error（模拟取消）。
A 得 announced=2/remaining=1，B/C =1/1，三者 daemon=0、active=running，进程断言均 exit 1。内存候选按 §10 后三者 1/0，exit 0。
这里定位的是投影错误；实际权限决策归 daemon，取消不等于拒绝，在权限域补发虚假裁决会污染其他客户端。
上游 Kettu 按请求 ID 覆盖句柄的消费方式不可修改。未断言唯一还原历史截图。

## 9. Responsibility and Seam

|责任|Owner|承诺|原因|其他层|
|---|---|---|---|---|
|选择、路由、生命周期与展示|opencode CLI 下 Kettu 模块|原生接口消费既有 SDK|客户端须启动子进程、接受输入和 SSE|SDK 无权依赖 TUI、启动本机 CLI 或改客户端 UI|
|Pending 真值/权限作用域|daemon|保持决策与列表|多个客户端共享|适配器只发界面撤回事件|
|GET 和 SSE 合并|Events 每订阅的 Turn|同请求身份一致，连接清理释放|只有此处同时知道已投影、会话和工具|Kettu 无法撤销被覆盖的旧句柄|

## 10. Single Approved Primary-Path Design

从 HEAD 保留 §4 精确现场内容，除以下待办修改和必要的中文注释整理，不重写已通过的展示链路：

1. `script/kettu.ts` 是单独 Bun 进程入口，--version 报接口版本 2.3.2+kettu；只处理 serve --stdio 与 api get /api/session，其余转发 opencode。启动时消费并移除 OPENCODE_PASSWORD，校验 daemon start --json --launcher-pid 的 loopback 响应、NO_PROXY、单独 ServerAuth.headers，createOpencodeClient。临时监听仅 127.0.0.1、端口 0，stdin EOF 停止本服务。Windows/Linux 构建名 opencode-kettu.exe/opencode-kettu，不替换主程序。
2. `server.ts` 负责认证、Zod 解码、SDK 调用和响应：/api/info、目录级 agent/skill/command/model/default、SSE、活跃、会话创建、根会话分页；单会话元数据、仅内存清除、指令项、model/agent、promptAsync 含附件与 variant、空 inbox、command（共享 parseGoalSlashInput 及裸命令查询/start/continue/pause/resume/clear/目标设置，裸 Goal 显示摘要）、interrupt、move、compact、fork、revert/unrevert（仅消息回退 409）、permission/form 列表和答复/拒绝；viewer 读取单消息和以回退点为界的历史（升序 600、普通最多 300 默认 40）。保留错误状态，禁止 catch 后替代成功，CLI 错误退出非零。
3. `view.ts` 投影用户附件、助手模型用量与错误、压缩去内部标记、原生表单、权限、基于真实补丁的 Diff、Read、Execute、Goal、Shell/Auto 与 task 子会话。复用同一 messageID:callID，供 `events.ts` 关联工具，避免字符串二次拼接。
4. `events.ts` 保留每流每会话 Turn、执行/重试/步骤/压缩/文本/工具/子会话和元数据事件；过滤内部 reviewer 创建，重入用两次状态检查及最新消息恢复进行中的工具和子任务，中断和退出清理。避免在循环内等待每个子会话。新增规则只改变待办合并。
5. 对已挂接运行中的 Turn，分权限/问答，记录请求 ID 与可选工具标识。GET 与实时共用登记，交付遵循下文唯一出口，待办数据由 daemon 列表与真实事件提供。真实 reply/reject 按 ID 移除并传递，已关闭 ID 防止迟到列表/事件复活，工具状态随 Turn 释放，等待身份随客户端绑定释放。GET 读取前记录当时 Turn 与同类已知 ID；成功后仅撤回此前已有而列表消失的 ID，不能把 in-flight 新请求删掉。过期 Turn 的列表不可污染新一轮；失败传播不作空列表。目录权限仍先按 sessionID 过滤，问题由 SDK 按会话查询。一个进程一个驱动；不能因一条断开的 SSE 写入已关闭 controller。
6. 工具 completed/error 时只撤回同一工具未决项。无工具的等真实答复、列表缺失或 idle；同流关闭后不重复撤回，换流补撤回遵循下文规则。沿用 permission.replied (reply=cancelled) / form.cancelled 的原有客户端消息，idle 同路清理；绝不由此调用 daemon 的写操作或发出执行结束。无需 timer、额外轮询、缓存文件、客户端修补或额外 API。
7. 只保留 TUI 清单中已有纯函数导出。已核实误放的 .bun-cache 仅有未跟踪 Linux Bun 交叉编译缓存，已按授权送回收站；不增加忽略规则，不将工具链写入工作树。

### 合并与执行细则

- Kettu 每个 handler 一个客户端，一条 SSE（connection.ts:2283–2338）。`Events` 维护已访问/创建的会话的目录（含挂接子会话，删除时释放）。`active()` 按这些目录去重查询 session.status，以 daemon 非 idle 状态为准；新流没有 Turn 不等于后端空闲。仍运行时 Kettu 依据 active 调用 waiting，join 用最新消息恢复进度。
- 针对 connection.ts:2389 的 epoch 提前返回，旧流结束保留此客户端曾处理的等待 ID、种类及其当前/已关闭身份；未关闭项保留可选工具来源，已关闭项只留 ID 与种类。不留 controller、emit 或历史。由新流自己在 server.connected 生命周期对账，在继续处理排队中的业务事件前，按已知目录和原种类重读这些未决请求，只撤回确认消失的项；仍有效的身份保留供后续 reply、工具终态或 idle 处理。对账失败传播并保留未核实的待办，不能由列表失败伪造撤回。不是定时查询或用户手动触发，不以客户端一定继续 waiting 为前提。流已取消时不可写入其 controller。新流只对账旧未决，不向没有挂接确认的目标重发历史 Asked。
- 此专属 adapter 进程的 Events 为每个已访问会话保存统一 Pending 身份，不在断流或 idle 时丢失已关闭 ID。关闭请求仍记录种类和 ID（删除其源数据），直到 Kettu 对会话 DELETE/本进程退出才释放，且不留 emit/Controller/历史消息/卡片正文。不以已 enqueue 当作 UI 已消费。新流在 server.connected 后业务事件之前补发所有已关闭 ID 的纯界面取消；重复取消在客户端是空操作，决不重演真实裁决。仍可能在 UI 的未决项读取对应 daemon 列表，消失则进入关闭记录并发撤回；真实待办保持身份，显式 GET 重挂接后按既定单 SSE 出口恢复。如果这一补发本身再丢失，下次流仍能补发，无定时器、磁盘缓存或 ACK 接口。记录只随当前专属客户端所访问会话的请求数增长，由 DELETE 和进程结束清理，这是无消费 ACK 的协议所需身份，不是共享全局缓存。
- 一个活跃订阅只有一个建卡出口。Kettu 0.1.105 connection.ts:797–800 先等待 stream，:1351–1389 在装载/恢复时调用 waiting，:2431–44 读两列表仅用来补建卡。其 HTTP 和 SSE 没有共同 ACK。只要有该客户端的在线流，就用同一 Pending 登记与 SSE 事件呈现：实时与显式 GET 快照都走 `permission.asked` 或 `form.created`，实时重复不再发，显式重新挂接见下。GET 仍触发真实查询和撤回，但交给 UI 的额外建卡列表 `data: []`，不再由 HTTP 二次建卡。没有订阅的独立 HTTP 查询保留真实列表、相同字段与作用域，不从流失败切换交付路径。读开始时固定订阅，旧流退出/旧轮结束后不再投递旧结果。协议适用范围是此 Kettu 专用进程，不改 daemon 的 GET，不对外承诺通用 Server SDK。真实的 live 时序、问答应答、授权选择不变，不由 GET 发审批决定。只对显式请求的本会话做展示，绝不因为恢复 task 在父挂接阶段重发未注册子会话请求。
- 实时 Asked 只登记一次，显式 GET 是对本会话本类等待重新挂接的请求，不能认为旧流写出过就已有 UI。即使已见同一 ID，也须重新递交。对快照中仍有效、读取前已登记的 ID，按同一 SSE 顺序先发仅撤回旧句柄的 `permission.replied(cancelled)` 或 `form.cancelled`，再发真实 Asked/Created。对未登记的新 ID 只发创建；在途新 live 避免重复。旧句柄不存在时 `answered` 是空操作；存在时 abort 删除原句柄，不会 POST 拒绝。GET 仍不另给建卡数据，所以两帧之间无论插入多少 HTTP 结果均不能建卡，毋需假设分块原子。若两帧中断，待办仍归 daemon，下一次挂接按同一真实快照恢复；客户端已消费或未消费旧事件均可恢复。可能刷新一次 UI，但必须始终只有一个有效句柄。只对明确读取该会话的客户端这样做，不向新创建的子目标盲推。
- 换流时由 adapter 记录断前正在跟踪的会话身份（无 controller、无正文），在新流收到重复 busy 时不能给持续执行的旧轮再送 started 导致 Kettu resync 跳过 waiting；恢复断前仍在运行的会话跟踪或区分真正新开轮次。idle 清理，未知新会话照常发 started。断流遗留取消在 server.connected 对账时完成，不依赖客户端再读。已知是否 busy 以 daemon 读取和后续实时事件为准，不把流丢失本身当作 idle。
- 两种列表分别读取，不等另一请求，不引入共享 Promise 或互相代登记。请求 ID、可选的工具标识与终态由 pending.ts 统一。按开始时同类已知登记差分，不删除在途新增；已经确认消失、已答复或当前轮次已完成/失败的工具（复用 view.callID）不从快照再建卡，包括第一次 GET 在途时已见工具终态。SDK 失败传播，不能当空快照；另一种真实请求仍由 SSE 正常到达。过期的 GET 结果不能驱动新一轮。当前工具表随轮次释放；为恢复丢失撤回，已关闭 ID 按下面的绑定生命期保存。
- 子会话保留真实 task 的 session.created、progress、递归 join、实时请求和子会话自己的 GET/答复归属。仅父挂接时不主动把已存在的子待办推送给未知是否已 register 的子目标，更不把子授权放进父列表。依据 connection.ts:1671–86,2609–26,2906–14,2969–79，sessions.ts:13334–50,13598–13611,13689–13701，恢复已有 task_id 时目标建立可晚于 created；Kettu 在无 target 下会主动拒绝，Server 协议没有目标就绪 ACK。不能根据固定时延、推送顺序或目录推测就绪。保留现场可支持的安全交付边界，父层自动代展历史子卡见 Follow-up。
- `promptAsync` 前标记该会话的待启动提交，HTTP 失败释放并传播；busy/idle 接手释放。若 `session.error` 先于 busy，只有该提交未被接手且无活动 Turn 时发一次 `session.execution.failed` 并释放，不为已运行会话制造提前结束，已在执行时沿用原错误→idle。重复错误不会二次结算。依据 session/prompt.ts:1127–1136,1556–1595、httpapi/handlers/session.ts:477–503 及 Kettu connection.ts:1799–1854。
- 新控制逻辑归 `events.ts`，`server.ts` 传入位置和 prompt 的起止、await 活动状态；待办登记与快照差分归同目录 `pending.ts`，不创建新的 SDK 或通用管理层。验收保持触发真实写操作必须对应用户回答；GET/事件撤回不改变 daemon。

## 11. Secondary and Replacement Path Inventory

|路径|现状|分类|成功|占比|处置|
|---|---|---|---|---|---|
|SDK GET/SSE、映射、控制与真实撤回|现有+调整|主契约不同输入|是|主体|保留统一语义|
|--version、api get、其他 CLI 参数|已有|客户端兼容、透传|按原结果|少量|保留|
|授权失败、无效输入、SDK 错误、回退不支持|已有|协议失败|否|少量|显式错误|
|猜测超时、强行清缓存、失败后改走 ACP、新 SDK|不引入|禁止的替代|否|0|拒绝|

以上均为契约内分支。新替代成功路径 0，独立诊断分支 0%。

## 12. Workaround Deletion and Replacement

|旧路径|原因|取代方式|位置|
|---|---|---|---|
|script/kettu-{view,server}.ts 试制位置|快速编译|保留单进程启动入口，逻辑由 src 承载|旧文件不提交|
|仅累加的等待 Set 和两份 idle 循环|只能末尾撤回|共用唯一登记和撤回|events.ts|
|独立 ACP 试制与缓存|先前调试|不恢复、不并存|既有 stash 不动|

## 13. Forward Traceability

|需求|路径|改动|验收|
|---|---|---|---|
|I1|启动→SDK→原生服务|入口、server/view/events、清单|现场九例、§18|
|I2|等待快照+创建|events/view|A、并发与问答|
|I3|reply、缺项、终态、idle|events|B/C、interrupt、活动态不变|
|I4|tsconfig/包导出/构建|清单、CLI 目录|Guard、两包检查、缓存验证|
|I1–I3|active → waiting → 断流恢复及提交错误|events/server|切片4–7|
|I1|所有原生兼容路由|原文件|切片8|

## 14. Reverse Traceability

|概念|ID|证据|复用不足|
|---|---|---|---|
|专属进程、认证、版本握手与 HTTP 兼容|I1|Kettu connection.ts|现有 daemon 与 stdio Server 信封和生命周期不同|
|命令、选择、指令、删除保护、历史分页|I1|用户共享后端约束、原生客户端调用|直通删除会伤后端；客户端状态不属于 daemon 持久配置|
|事件、历史投影与恢复|I1/I2|§4 原生协议|SDK 数据结构和订阅缺少呈现及回放|
|待办来源及合并、已撤回记忆|I2/I3|A/B/C|旧 Set 无来源，不能标识过期与终态|
|Goal 子路径导出|I4|TUI 语法与测试|避免第二套解析或跨包相对导入|
|活跃目录与未决身份|I2/I3|断流后首查 active|旧流对象释放，不能用空集合判空闲|
|在线仅 SSE 发布|I2|Kettu Promise.all、单句柄|两个请求到达时间独立，单边成功不证明 UI 收到|
|提交接手标识|I1/I3|promptAsync fork|先于 busy 的错误不属于存活 Turn|

## 15. File-Level Change Plan

|路径|类别（对 HEAD）|责任|预计行|
|---|---|---|---|
|packages/opencode/script/kettu.ts|新增|§10.1|60–70|
|packages/opencode/src/cli/kettu/server.ts|新增|§10.2|350–410|
|packages/opencode/src/cli/kettu/view.ts|新增|§10.3|210–230|
|packages/opencode/src/cli/kettu/events.ts|新增|§10.4–6|390–550|
|packages/opencode/src/cli/kettu/pending.ts|新增|§10.5–6，待办归属及客户端绑定生命周期|80–175|
|packages/opencode/test/cli/kettu.test.ts|新增|现场九例与下列回归|620–850|
|packages/tui/package.json|修改|§10.7|+1|
|docs/plans/kettu-server.md|新增|唯一计划和验证记录|约 300|

## 16. TDD Behavior Slices

已约定接入面：现有 HTTP handler、真实 SDK 及 SSE 出口。用受控 SDK HTTP 流在固定帧栅栏核对客户端事件和响应，不直接访问 Turn，不以等待超时证明无重复。每片先红再绿。

|顺序|红态|基线失败原因|最小绿态|保留|
|---|---|---|---|---|
|0|接入前无此接口，缺失会话 500|无适配、SDK 错误错读|§10 已恢复部分|真实进程内 daemon 九例覆盖问答、授权、生命周期、历史、子会话、压缩、Goal、删除、Diff、工具|
|1|A：待办 GET 后实时再创建|重复 emit|仅一个有效句柄|问答/权限；独立 GET 列表、在线 SSE 唯一展示和在线晚挂接应答|
|2|B：后台已消失，运行中仍待办；答复遇旧快照|累加、无过期标识|同类成功快照差分、旧数据不复活|并行在途有效等待不误撤|
|3|C：工具终态无 reply|无归属|只撤回命中工具|并行工具与运行态|
|4|先查 active 才决定是否读待办|空流当空闲，旧请求脱离流|已知目录真值与断流身份对账|重连时 active、到达与已撤销请求|
|5|首次列表落后于工具终态，另一种类失败|空集无来源、组合失败丢卡|终态检查、仅已挂接流投递一次，不依赖另一 GET|同 ID 迟到、失败后真实请求|
|6|断流期间移除权限，重连同时 busy|Kettu 跳过 waiting|连接生命周期自行对账|已失效撤回、有效保留；子目标未就绪不重放历史授权|
|7|提交后无 busy 即错误|临时 Turn 丢失|单次失败帧|其他活动不提前结束|
|8|旧流撤回未消费即断开，daemon 持续 busy|已关闭身份遗忘|保留关闭 ID 至绑定释放，重连纯 UI 取消|权限和问答、无裁决/中断写操作|
|9|HEAD 没有 Server 路由和入口|无接入|现场完整路径实际验证|详见 §18|

以上行为并入原文件，使用 `createOpencodeClient` 的 fetch 注入或隔离 loopback SDK HTTP/SSE 驱动，断言真实 HTTP/SSE 而非私有字段；现有真实 fixture 保留。新增永久断言需能检测 HEAD 的功能缺失或现场的偏离，单纯用于反驳中间版的检查只做隔离验证。

## 17. Comments

非显然处（两套鉴权/服务生命周期、删除归属、协议数据差异、迟到快照）用中文。删除复述代码的注释。保留行为，不写故障历史。

## 18. Verification

|命令|目录|证据|
|---|---|---|
|`bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts` 加 `-t` 选单片再完整执行|packages/opencode|按序红绿、原始三种反馈及真实 daemon 回归|
|`bun typecheck`|packages/opencode、packages/tui 分别运行|类型|
|`bun test --dots test/cli/cmd/tui/parse-goal-slash.test.ts`|packages/tui|共享语法|
|`bun script/guard/gate.ts stop --files packages/opencode/script/kettu.ts,packages/opencode/src/cli/kettu/server.ts,packages/opencode/src/cli/kettu/view.ts,packages/opencode/src/cli/kettu/events.ts,packages/opencode/test/cli/kettu.test.ts,packages/tui/package.json,packages/opencode/src/cli/kettu/pending.ts`|根|工作区与选测；TUI 全量按 gate 交给 preflight|
|`bun build script/kettu.ts --compile --no-compile-autoload-bunfig --no-compile-autoload-dotenv --define 'OPENCODE_VERSION="1.19.19-smark"' --outfile dist/opencode-kettu.exe`，`./dist/opencode-kettu.exe --version`|packages/opencode|Windows 包和接口版本；不覆盖正式程序|
|`git status --short --untracked-files=all`、`git diff --check`、`git diff --cached --check`|根|限定路径、缓存、并行修改|

补充验证（packages/opencode）：用 `bun -e` 在隔离 loopback 或内存调用 handler，供给受控 SDK 数据。补充撤回丢帧反馈（packages/opencode，`bun -e`）：permission.asked 已消费，permission.replied 在 adapter 处理后旧流结束，刻意不交付给 Kettu；新流的 server.connected 为栅栏，现场输出 `after lost withdrawal 1 daemon waits 0`、exit 1。内存保留关闭 ID 并新流补撤回后输出 `after lost withdrawal 0 daemon waits 0`、exit 0，后台一直 busy，未调用审批/拒绝/中断。永久测试同样覆盖问答，并加真实客户端 bind/forget 清理验收。补充计数：独立网络块间消费 GET 的实验，先撤再新建产生累计 2、同时峰值 2、最终残留 1。单出口候选分别为 1、1、0，daemon 0、active=running；正常 GET 先到、另一 GET 失败、读空、工具终态均 1/1/0。独立分帧后按实际 HTTP 与事件分别核验。现有在线 GET 有内容断言改为检查同一原生 SSE 创建及响应能力；用独立无流 handler 保留列表原值断言，不取消任何真实 daemon 操作或可见结果断言。本机编译产物需用 `serve --stdio`、随机进程级测试密码、隔离 XDG 数据和配置、stdin EOF 测启动/401/认证 info/退出及后端继续可用，结束仅自建实例。可用隔离 CLI 测试进程模拟 daemon start 指向回环服务，不操作日用 daemon。
验收覆盖选择与 variant、文本和文件、/goal 与一般命令、编辑权限用真实 ID 应答、问答回复和拒绝、interrupt、撤回与恢复（含 files:false 错误）、fork/移动/压缩、指令删除与会话保护、活跃/重连、目录和列表、历史升序 600/普通限 300 默认 40 及分页、错误返回。现有集成用例未覆盖的兼容分支用隔离 SDK 传输检查，不发起付费请求。
附加隔离结果：`bun -e` 运行现场 handler，先挂接再断流重开，daemon 保持 busy，active 却为 0；Events 受控输入，工具 error 先于首个 GET 完成时返回 1 个已失效等待，按工具投影 ID 检查候选为 0；Kettu 配对 GET 一侧失败时单边登记的候选漏发真实请求，SSE 单出口后，问答查询失败与正常 GET 均只展示一张有效卡；父恢复有真实子权限时现场子卡为 0；busy 前 error 现场失败信号为 0。补测同 ID 先到全局流，假设 Kettu 尚未打开（或未消费旧帧），单纯抑制使累计创建 0。按显式 GET 重挂接，未消费时累计 1、峰值 1、答复剩余 0；已消费时累计 2、峰值 1、答复剩余 0。GET 穿插分帧仍为 1/1/0。保留真实在线接入、恢复字段与回答端到端测试。验证晚挂接、旧流写出未消费和已消费后重连三个场景。上述均以事件栅栏测，不依赖 wall time。重连真值来源见 src/session/status.ts:29–44 与 handlers/session.ts:137，SDK client 不自建 session 列表；子展示依据 connection.ts:2609–26 和 src/tool/task.ts；终态清理可见 test/session/execute.test.ts 的中断用例。

现场预验：缺失会话测试 500→404，隔离 loopback 分别实测 401/200/400/400/404，Guard stop 43 pass，TUI 解析 8 pass、两包 typecheck、Windows --version 均通过。新修改须重跑。
提交授权以 §20 条件为准。提交前审核§15 的本任务路径。整套 Server 从 HEAD 加入超过 300 行，按 guard/rules.ts、size.ts 的正式 `Guard-Allow-Large: 理由` 声明整体契约和验证；不改规则、不跳过 hook。仅在完整独立实现批准后用中文 conventional commit，限定路径，不推送。

## 19. Diff Budget

|项目|估计|理由|
|---|---|---|
|新增|7|六代码/测试+计划|
|修改|1|清单|
|删除|0|无已跟踪文件待删|
|生产|约 1050–1450|相对 HEAD 含完整已运行适配；待办合并、跨流恢复、提交接手和中文注释|
|测试|约 620–850|含 505 行既有|
|生成|0|不改变协议或生成客户端|

## 20. Real Risks and Open Decisions

### Open Decisions Requiring the User

不做生产部署。Git 提交是有条件步骤：主会话用户 GOAL generation 1 的 `goal(read)` 返回 §1 所录目标及可选 Commit 原文；子任务没有继承该 GOAL。只能在主会话再次核对原始目标确为 `verified-implementation-and-commit`、实施审计放行、无路径混杂和所需 hook 授权通过时创建本地提交。不能从“另一个 Agent 提交”推出授权，缺任一前置则不提交，按未满足项报告。

### Follow-up

|问题|证据|基线|轮次|
|---|---|---|---|
|旧进程已遗失句柄、客户端完全离线或 HTTP 已交给客户端后，其等待与另一 GET 在客户端拼接发生竞争|connection.ts:2431–44,2937|服务端无法回溯取回客户端已覆盖的句柄或控制未发请求的 UI；不改 Kettu|初始|
|未做真实三端 GUI 场景重放|截图无事件序列|验证限定协议与本机隔离服务|初始|
|私有 MCP 挂载|connection.ts:1222–71|现场未实现，涉及共享 daemon 跨会话作用域，不扩大|1 F-01|
|父挂接时尚未注册目标的历史子请求|connection.ts:2609–26,2906–14,2969–79，无子注册 ACK|现场仅恢复子进度，子自身 GET、实时和答复可用。重放可能导致真实拒绝，不扩大行为。|R1 B-04、R2 B-08 复议|

### Rejected Speculation

不把命令审批菜单为空当作权限必无，不能由模型名、Pulse ID 或相似标题推断请求类型；不按机型、模型或项目定制。

## 21. Audit Contract

独立 auditor 读原文与此完整规格，从固定 HEAD 和工作区重建全部路径与 diff；按 policy 核查需求、证据、首次偏离、owner、替代路径、范围、测试与质量。遗漏从基线到目标必要工作或超出批准范围须 BLOCK。修订后每轮 full-scope，原样记录判定，方案最多六轮、实现最多三轮。只有精确修订 `No blocking findings` 且 `APPROVE` 才放行。

## 22. Revision Delta and Plan Audit Record

|Revision|Sections changed|Prior findings and resolution|Invariants, states, concepts, or files added or removed|
|---|---|---|---|
|R2|1,4–10,13–16,18–20|核对 R1 B-01..07；补充原始提交授权与 N-03；详见下面原文|活动真值、在途快照、子挂接、提交接手、完整验收|
|R3|6–20|B-01 重连主动对账、B-03 读写交付分开、B-07 主目标条件、B-08 移除子历史推送；N-04/05 清单与行数|pending.ts；子请求仅保留原生安全边界|
|R4|7、10、14、16、18|B-09 去掉两帧移交；N-06 区分累计/峰值/剩余；B-04 复议归 Follow-up，B-08 关闭|在线以原生 SSE 单出口投递，独立 HTTP 仍返回真实列表|
|R5|10、16、18|B-10 旧流无消费确认；N-07 保留在线恢复验证|按显式 GET 顺序替换 UI 句柄，在线不双投；重连不重复发送旧轮开始|
|R6|6–10、14–19|B-11 保留已关闭身份，补发遗失撤回；N-07 保持在线恢复测试|Pending 生命周期延长到本地会话绑定释放，不持有旧流或正文|

|Round|Audited revision|Full scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|1|R1|yes|B-01、B-02、B-03、B-04、B-05、B-06、B-07|N-01、N-02、N-03、F-01|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|
|2|R2|yes|B-01、B-03、B-07、B-08|N-04、N-05、F-01|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|
|3|R3|yes|B-09|N-06、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|
|4|R4|yes|B-10|N-06、N-07、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|
|5|R5|yes|B-11|N-07、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|

|6|R6|yes|No blocking findings|N-08、F-01、F-02|APPROVE|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>R1 独立审计原文</summary>

## Blocking findings

**R1 暂不放行。** 复用现有 SDK、保留独立 Server 入口、将协议适配迁入 `src/cli/kettu/` 的方向合理。当前计划仍有几条真实可达的路径，会让 Kettu 显示错误的运行状态、保留已经失效的待办，或漏掉真实待办。

### B-01 断流重连后，仍在运行的会话会被判定为结束

- **Violated invariant:** I1、I2、I3。
- **Evidence class:** reachable。
- **Producer and execution path:** daemon 中的会话持续运行 → SSE 断开 → Kettu 重新连接 → `resync()` 查询 `/api/session/active` → 根据返回结果决定是否恢复待办。
- **Source evidence:** `packages/opencode/src/cli/kettu/events.ts:259–263,289–307,331–348`；`packages/opencode/src/cli/kettu/server.ts:325–327`；Kettu v0.1.105 `src/agent-host/opencode/connection.ts:2328–2337,2360–2364,2390–2415`；其 `connection.test.ts:2610–2628` 已明确测试重连后重新展示运行中会话的权限。
- **Canonical-plan evidence:** §5、§10.4–5、§16。
- **Responsibility owner:** Server 适配器的活动状态查询和订阅恢复。
- **Concrete behavioral consequence:** 新 SSE 创建的是空 `turns`。此时 `/active` 只读取这个空集合，Kettu 判定会话已经结束，直接调用 `ended()`，也就不会进入能够恢复状态的 `waiting()`。真实运行和待办都可能从界面消失。旧流断开期间已经解决的待办同样缺少可靠的对账依据。
- **Pre-R1 baseline behavior on the same path:** HEAD 无此入口；恢复的现场版本存在上述循环依赖，R1 明确保留了它。现有测试通过直接调用 `/form` 触发恢复，绕过了真实客户端的判断顺序。
- **Minimal correction direction:** 让活动查询以 daemon 的真实运行状态为依据，验证按 Kettu 实际重连顺序恢复仍在执行的会话、仍有效的待办及已经消失的待办。

### B-02 工具先结束、旧列表后返回，失效待办仍会重新出现

- **Violated invariant:** I3。
- **Evidence class:** reachable。
- **Producer and execution path:** 新连接挂接正在等待的工具 → GET 已读取该请求，但结果尚未返回 → 工具中断且没有 reply → 收到工具终态 → 旧 GET 返回请求。
- **Source evidence:** `packages/opencode/src/question/index.ts:103–110`、`permission/index.ts:308–314`、`session/processor.ts:560–573,614–632`、`cli/kettu/events.ts:59–80,132–145,272–285`。`packages/opencode/test/session/execute.test.ts:2063–2109` 已覆盖未回答的问题被清理、对应工具进入 error 的真实路径。
- **Canonical-plan evidence:** §6、§10.5–6、§16 的 B/C。
- **Responsibility owner:** `Events.waiting` 与 `Turn` 的工具生命周期合并。
- **Concrete behavioral consequence:** 此时请求 ID 尚未登记，工具终态找不到可撤回项，也无法把该请求 ID 加入已关闭集合。旧 GET 返回后仍可登记并展示它。后端待办为零、会话继续运行，用户看到的依然是等待处理。
- **Pre-R1 baseline behavior on the same path:** 现场版本直接累加列表；R1 对已知请求增加终态撤回，但没有覆盖首次登记发生在工具终态之后的情况。
- **Minimal correction direction:** 在现有工具身份与终态记录上完成快照合并，补一条“首次 GET 在途、工具先结束、旧响应后到”的行为测试，要求运行态保持且待办为空。

### B-03 GET 登记成功不保证客户端实际建立了待办

- **Violated invariant:** I2。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 并行查询权限和表单 → 权限 GET 成功并在适配器登记 → 表单 GET 失败 → 客户端整组查询失败 → 随后收到同一权限的实时 Asked。
- **Source evidence:** Kettu `src/agent-host/opencode/connection.ts:2431–2452,2560–2565,2936–2947`；`packages/opencode/src/cli/kettu/events.ts:184–203,272–285`。
- **Canonical-plan evidence:** §6 明确支持 GET 失败；§10.5 要求 GET 与实时共用登记、已登记 ID 抑制创建事件。
- **Responsibility owner:** 适配器的待办发布与去重。
- **Concrete behavioral consequence:** Kettu 使用 `Promise.all()`，任一路失败都不会消费另一条成功列表。R1 却已经把成功列表中的请求视作展示过，迟到的实时创建事件也会被抑制，真实权限可能无人可答。
- **Pre-R1 baseline behavior on the same path:** 现场版本仍会发送实时 `permission.asked`，在此路径上能够展示真实待办。R1 新增的抑制规则会引入回归。
- **Minimal correction direction:** 以实际客户端消费契约校准登记与去重，验证一类列表失败时另一类真实待办仍能正常展示和答复。

### B-04 恢复父会话时，已经存在的子会话待办会丢失

- **Violated invariant:** I1、I2。
- **Evidence class:** reachable。
- **Producer and execution path:** 父会话执行 Task → 子会话发起权限请求 → Kettu 此后才打开父会话 → `join(parent)` 恢复工具并递归 `join(child)`。
- **Source evidence:** `packages/opencode/src/tool/task.ts:254–260,289–301,335–345`、`packages/opencode/test/tool/task.test.ts:364–369`、`packages/opencode/src/cli/kettu/events.ts:82–89,132–145,272–307`；Kettu `connection.ts:2431–2445,2609–2626`。
- **Canonical-plan evidence:** §10.3–5、§13、§16。
- **Responsibility owner:** Server 适配器的父子会话挂接和等待恢复。
- **Concrete behavioral consequence:** 递归 `join(child)` 只恢复执行状态与最新消息。父会话查询的权限又明确过滤掉了子会话 ID；Kettu 的 `created()` 也只创建子会话显示对象，不主动读取其待办。子会话可能一直卡在真实授权上，界面只能看到运行中的子任务。
- **Pre-R1 baseline behavior on the same path:** 现场版本存在该缺口。现有 `packages/opencode/test/cli/kettu.test.ts:275–345` 使用的是等待释放的正常模型响应，未覆盖子会话已经等待授权的情况。
- **Minimal correction direction:** 在现有子会话挂接路径恢复真实待办，验证迟到订阅者可以看到并答复子会话的权限，同时保持父子请求归属。

### B-05 异步提交在进入 busy 前失败，Kettu 的轮次可能永久悬挂

- **Violated invariant:** I1、I3。
- **Evidence class:** reachable。
- **Producer and execution path:** 已保存会话引用不再可用的 Agent → Kettu 发出 prompt → `promptAsync` 后台启动 → `createUserMessage()` 抛错并发布 `session.error` → 尚未创建运行中的 Turn。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1127–1136,1556–1562,1595,2577`；`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:477–503`；`packages/opencode/src/cli/kettu/events.ts:176–178,237–246`；`server.ts:102–125,225–230`；Kettu `connection.ts:1799–1807,1823–1854`。
- **Canonical-plan evidence:** §7 I1、§10.2、§10.4。
- **Responsibility owner:** Server 适配器的异步提交与执行生命周期。
- **Concrete behavioral consequence:** HTTP 已正常接受请求，错误发生在进入执行循环之前。`receive()` 把错误写入临时 `Turn` 后丢弃，此后没有对应的 busy/idle 可以触发 `finish()`。Kettu 已创建的 prompt 等待得不到结果，也看不到真实错误。
- **Pre-R1 baseline behavior on the same path:** HEAD 原生 daemon 有明确的错误事件；新增适配器丢失了这个事件的有效消费路径，R1 保留该行为。
- **Minimal correction direction:** 在提交和执行生命周期的责任边界处理进入 busy 前的真实失败，补一条验证客户端收到失败并结束本次等待的测试，不影响已有运行中的其他轮次。

### B-06 功能验收范围大于九条现有测试实际覆盖的范围

- **Violated invariant:** I1、I2，以及完整行为验证门禁。
- **Evidence class:** contracted。
- **Producer and execution path:** Kettu 原生客户端调用鉴权启动、权限答复、表单拒绝、文件回退、历史分页等接口。
- **Source evidence:** `packages/opencode/script/kettu.ts:23–61`；`packages/opencode/src/cli/kettu/server.ts:39–82,204–210,243–254,267–300`；`packages/opencode/test/cli/kettu.test.ts:18–32,73–224,229–505`；`.opencode/policy/first-principles-engineering.md:323–337,529–539`。
- **Canonical-plan evidence:** §10、§13、§16、§18。
- **Responsibility owner:** 计划的行为切片与验收设计。
- **Concrete behavioral consequence:** 九例覆盖了表单正常答复和权限中断，但没有实际调用权限答复、表单拒绝、回退与恢复等关键分支。测试直接创建 handler，构建验证只执行 `--version`，也无法证明本次交付的 `serve --stdio` 入口、鉴权和 EOF 生命周期可用。按现有验收表，即使这些能力失效仍可能全部通过。
- **Pre-R1 baseline behavior on the same path:** HEAD 缺少整个入口；上述能力均属于从固定基线新增的生产行为，不能只依据试制版本已经存在而视为完成验证。
- **Minimal correction direction:** 为已承诺且有真实调用方的功能补齐能观察结果的最小验证，复用现有集成夹具；无法自动验证的部分明确记录原因与验收方式。

### B-07 计划将其他 Agent 的提交描述解释为本任务的提交授权

- **Violated invariant:** I4、用户授权边界。
- **Evidence class:** contracted。
- **Producer and execution path:** 计划通过实现审核后，按 §18 执行带 `Guard-Allow-Large` 声明的提交。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:623–624`；`script/guard/rules.ts:374–382`；`script/guard/README.md:139,201–217`。
- **Canonical-plan evidence:** §1、计划第 20 行、§18 第 206 行、§20 第 223 行。
- **Responsibility owner:** 任务编排与发布阶段。
- **Concrete behavioral consequence:** 交付给本轮审计的用户原文说明另一个 Agent 正在提交和 Push，并要求完成工作、处理 Rebase。原文没有明确要求本任务创建提交。当前计划却直接写入“用户授权完成并提交”，会把尚未确认的 Git 操作纳入自动执行。
- **Pre-R1 baseline behavior on the same path:** 当前工作区仍保持未提交状态，且存在其他 Agent 的修改。
- **Minimal correction direction:** 移除未经原文支持的自动提交授权；如确有独立的明确授权，须将其原文纳入可审计的需求来源。

## Non-blocking findings

### N-01 SDK 与代码位置选择合理

`packages/opencode/package.json:107–109` 已依赖 SDK 和 TUI。当前适配器需要启动本地进程、消费 daemon SDK、提供 Kettu 私有协议，保留在 CLI 包符合责任边界。

`packages/tui/package.json:43` 的实际修改只有一条纯函数子路径导出，可以避免复制 Goal 语法。无需再注册一个独立 SDK 包。

### N-02 Bun 缓存当前没有进入变更集

检查了工作区状态和根目录，当前未发现 `.bun-cache`，也未发现它进入 Git 变更集。没有理由新增 `.gitignore` 规则。

计划所述“已经送入回收站”属于历史操作，本轮只能确认当前工作树状态。

### N-03 Goal 的状态命令描述应消除歧义

`packages/tui/src/util/parse-goal-slash.ts:35–67` 中，裸 `/goal` 是查看入口，`/goal status` 会按普通目标文本解析。

§10.2 的 `status/start/...` 表述容易被理解为支持独立的 `status` 子命令。保持现有语法即可，修正计划描述。

## Follow-up

### F-01 Kettu 的动态 MCP 挂载尚未接入

Kettu `src/agent-host/opencode/connection.ts:823–825,1222–1271` 声明并调用 HTTP、stdio MCP 挂载，`connection.test.ts:936–956` 也有真实契约测试。

当前 `packages/opencode/src/cli/kettu/server.ts:317–338` 未提供对应路由，客户端会记录挂载失败。将 Kettu 私有 MCP 直接注入共享 daemon 还涉及其他会话的作用域，因此本轮不要求顺手扩大接入范围，但交付说明应准确描述支持边界。

## Rejected speculation

- 无法从 EXA 的名称、模型档位或审批菜单为空推断历史事件的唯一发生顺序。
- 不需要为了这个问题调整 Kettu、Pulse、模型配置或权限决策规则。
- 不需要增加定时轮询、超时清卡、第二套 ACP 通道或独立 SDK。
- 不把当前工作树中其他 Agent 的 `prompt.test.ts` 和 `background-compaction.md` 当作本任务的清理对象。

## Requirement and traceability coverage

核实了固定基线 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。计划 §4 列出的六个现场文件均与工作区 Git 对象哈希一致。本轮覆盖完整 Server 接入范围，包括入口、三个运行时模块、测试及 TUI 包导出。

| 要求 | 审计结论 |
|---|---|
| 不修改 Kettu，使用 Server 接入 | 架构方向通过 |
| 复用 SDK、最小修改、合理迁移位置 | 通过 |
| 运行状态与实际会话一致 | B-01、B-05 |
| 失效待办及时撤回 | B-01、B-02 |
| 真实待办可见、可答复 | B-03、B-04 |
| 原生功能与完整验收 | B-06 |
| GUARD、缓存、并行工作区及提交边界 | 缓存和目录通过；B-07 待修正 |

计划定位的 GET 先登记、实时事件再次建卡、撤回句柄被覆盖这一条根因，有实际客户端源码支持。它能够解释用户反馈，但现有回归切片尚未覆盖上述其他可达路径。

## Primary-path and fallback verdict

**保留当前主路径。**

```text
Kettu 原生 Server 客户端
    → 独立 CLI 进程
    → 现有 OpenCode SDK
    → 共享 daemon
```

待办真值继续归 daemon，适配器只承担协议转换、当前状态恢复和展示生命周期。保留该边界，集中修正 `Events` 的状态恢复和合并语义即可，无需扩展为新的 SDK 或额外后台服务。

当前计划没有引入 ACP 回退或超时伪造成功的方案，这一点符合 Guard 和 Ponytail 的要求。

## Release verdict

**BLOCK — R1，首次全范围计划审计。**

共 7 项阻塞发现。当前修订不允许进入实施阶段。修订后需记录 Revision Delta，并重新进行全范围独立审计。

本轮为只读计划审计，未修改代码、计划、缓存、索引或 stash，也未重新执行构建和测试。当前最直接的风险是重连状态失真，以及工具已经结束后旧列表重新制造待办。

</details>

<details><summary>R2 独立审计原文</summary>

## Blocking findings

**R2 仍需修订。** 本轮重新核对了完整计划、六个现场文件、daemon 的事件生产路径，以及 Kettu v0.1.105 的实际消费逻辑。上一轮的工具终态、异步提交失败和验收覆盖问题已有针对性修正，但重连与待办同步仍存在可达缺口。

### B-01 重连期间收到 busy，可能跳过整个待办对账

- **Violated invariant:** I2、I3。
- **Evidence class:** reachable。
- **Producer and execution path:** 原连接存在待办 → 断流期间其他客户端解决待办 → daemon 继续执行 → Kettu 重连并开始 `resync()` → 查询期间收到新的 busy → 新流发布 `session.execution.started`。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1873–1874` 每轮循环发布 busy；`session/status.ts:36–44` 发布状态事件；`cli/kettu/events.ts:237–246` 对新流的首次 busy 发布 started。Kettu `src/agent-host/opencode/connection.ts:2344–2347,2389–2396,2498–2501,2757–2777`。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:141,212,237`。
- **Responsibility owner:** `Events` 的换流恢复与待办对账。
- **Concrete behavioral consequence:** Kettu 收到 started 后递增 `eventEpoch`，正在执行的 `resync()` 因此提前返回，跳过 `waiting()`。`started()` 本身也不撤回旧授权。即使 `/active` 已正确返回 running，原来的失效待办仍能遮挡运行状态。
- **Pre-R1 baseline behavior on the same path:** 现场版本也可能跳过恢复。R2 修复了空 Map 被误判为空闲的情况，但对账仍依赖客户端随后调用 `waiting()`。
- **Round basis:** unresolved prior。
- **Minimal correction direction:** 将断流遗留待办的对账落实到适配器实际控制的重连生命周期，验证 active 查询在途收到 busy 时仍能清除失效等待、保留真实等待。

### B-03 共享在途读取无法保证两个 HTTP 请求共同成功

- **Violated invariant:** I2。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 并发请求 `/permission` 和 `/form` → 两个请求各自执行会话查询 → 第一条请求先完成组合读取并登记两类待办 → 第二条请求未共享到这个已经结束的读取，随后失败 → 实时 Asked 到达。
- **Source evidence:** `packages/opencode/src/cli/kettu/server.ts:218–227,241–242`；Kettu `connection.ts:2431–2446,2560–2571`。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:142,187,213,237`。
- **Responsibility owner:** 等待列表与实时创建事件的合并规则。
- **Concrete behavioral consequence:** 两个 HTTP 请求存在各自的 `api.get()`，客户端并发发起不保证它们同时抵达共享读取逻辑。第一个请求完成即清除在途对象后，第二个请求可以另行失败。例如 `/form` 成功并登记了权限 P，`/permission` 在会话查询阶段失败；Kettu 丢弃整组结果，适配器随后却抑制 P 的实时事件。
- **Pre-R1 baseline behavior on the same path:** 现场版本仍会发布实时 Asked。R2 的登记抑制规则在这一时序下会吞掉真实请求。
- **Round basis:** unresolved prior，且 R2 引入的配对读取没有覆盖独立 HTTP 请求的完整生命周期。
- **Minimal correction direction:** 简化登记条件，避免把尚未通过对应接口交付的另一类请求预先视作已展示，并补充两个 HTTP 请求错开抵达、其中一个失败的验证。

### B-08 子会话恢复可能触发无人操作的真实拒绝

- **Violated invariant:** I2、I3，以及不由展示恢复改变权限决策的约束。
- **Evidence class:** reachable。
- **Producer and execution path:** 已保存的子会话从活跃内存卸载 → daemon 通过 `task_id` 恢复同一子会话并等待授权 → Kettu 重新挂接父会话 → R2 发布子会话创建和恢复的 Asked → Kettu 尚在异步读取子会话历史。
- **Source evidence:**
  - `packages/opencode/src/tool/task.ts:192–213,289–301` 支持恢复既有子会话。
  - Kettu `src/agent-host/sessions.ts:13334–13350,13598–13611,13689–13701` 显示已保存的子会话可以卸载，重新挂接时须等待 `readThread()`。
  - Kettu `connection.ts:2609–2626,2906–2914,2969–2979` 显示没有目标对象时，权限会直接发送 reject，表单会直接发送 DELETE。
  - `packages/opencode/src/cli/kettu/server.ts:243–254` 将这些请求转发给 daemon；`permission/index.ts:414–430` 还会拒绝同会话其他待处理授权。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:143,145,214`。
- **Responsibility owner:** 新增的子会话待办恢复发布路径。
- **Concrete behavioral consequence:** 发布 `session.created` 只保证客户端开始建立子会话，无法保证目标已经注册。恢复的待办事件可以抢先到达，触发客户端真实拒绝，改变共享 daemon 中的运行结果，甚至波及同一子会话的其他待办。
- **Pre-R1 baseline behavior on the same path:** 现场版本只恢复子会话执行状态，没有主动重发已经存在的子权限。R2 引入的恢复发布使此路径新增了真实拒绝的可能。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 重新核实子会话待办恢复的安全交付边界，在不修改 Kettu 的约束下验证历史子会话尚未完成挂接时不会产生任何未经用户操作的拒绝。

### B-07 提交授权仍缺少可独立核验的原始来源

- **Violated invariant:** I4、用户授权边界。
- **Evidence class:** contracted。
- **Producer and execution path:** 实现得到批准后，执行计划中的自动 Git 提交。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:623–624`；`docs/guides/workflow.md:6,67,105–111`。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:30–38,240,257,279`。
- **Responsibility owner:** 任务编排与发布阶段。
- **Concrete behavioral consequence:** R2 已补入 `verified-implementation-and-commit` 和提交步骤，但初始审计交接中的原始需求没有这部分内容，当前审计会话也没有可读取的 GOAL。仓库工作流模板可以核实提交规则，无法核实本任务是否实际选择了该终态。
- **Pre-R1 baseline behavior on the same path:** 工作区尚未执行本任务提交。
- **Round basis:** unresolved prior。
- **Minimal correction direction:** 引用能够独立核验的原始 GOAL 授权来源；在来源确认之前，将提交保持为有条件的执行步骤。

## Non-blocking findings

### N-04 可选的 `pending.ts` 未纳入 Guard 命令

计划第 145、197 行允许拆分 `pending.ts`，第 231 行的 `gate.ts stop --files` 却仍列出固定六个文件。

`script/guard/gate.ts:454–457` 按传入清单执行检查。若最终确实拆分文件，验证命令必须包含该文件。若现有模块足以承载逻辑，保持原有文件数量更符合 Ponytail。

### N-05 文件规模说明需要同步

计划第 249 行仍写着“相对现场仅待办和注释”，但 R2 已新增活动目录查询、跨流状态、提交接手和子会话恢复。这属于记录修正，不单独阻塞审批。

上一轮 N-03 的 Goal 语法描述已经修正。

## Follow-up

**F-01 保持原分类。** Kettu 私有 MCP 挂载涉及共享 daemon 的跨会话作用域，R2 已在第 265 行明确记录。本轮不要求扩展该功能。

真实多端 GUI 历史场景仍未完整重放，协议级验证范围应在最终交付时如实保留。

## Rejected speculation

- 不要求新建独立 SDK 包，现有 SDK 和 CLI 责任边界适合这次迁移。
- 不要求通过定时器、重复轮询或额外缓存弥补事件时序。
- 不根据 EXA 的名称或 Flex 模型判断待办来源。
- 不要求修改 Kettu、Pulse 或 daemon 的授权决策。
- 当前根目录未发现 `.bun-cache`，无需新增忽略规则或清理其他目录。

## Requirement and traceability coverage

固定基线仍是 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。本轮重新读取的六个现场文件与上一轮一致，Kettu v0.1.105 对应消费源码及测试也一致。并行任务新增的 Session 文件修改不属于本次交付范围。

| 上轮发现 | R2 复审结果 | 判断 |
|---|---|---|
| B-01 | 部分解决 | 活跃状态真值已修正，重连期间的待办对账仍可能跳过 |
| B-02 | 已解决，计划阶段 | 已明确用工具终态过滤首次迟到的快照 |
| B-03 | 部分解决 | 组合 SDK 读取仍无法覆盖独立 HTTP 请求错开的情况 |
| B-04 | 原缺口已有修正方向 | 新增恢复路径引入 B-08 |
| B-05 | 已解决，计划阶段 | 已指定 busy 前错误的所属提交与单次失败结算 |
| B-06 | 已解决，计划阶段 | 已补充原生接口、进程启动、认证及退出验证 |
| B-07 | 未解决 | 新增授权文字缺少独立来源 |
| B-08 | 本轮新增 | 子会话恢复可能触发真实拒绝 |

R2 增加的工具终态关联、活动状态查询和提交接手标识都有直接行为依据。配对读取与子会话重发则需要重新检查其复杂度和责任边界，避免为了补齐展示而改变真实操作结果。

## Primary-path and fallback verdict

继续保留单一接入路径：

```text
Kettu Server 客户端
    → 独立 CLI 入口
    → 现有 SDK
    → 共享 daemon
```

`script/kettu.ts` 保持薄入口，运行时逻辑归 `src/cli/kettu/`，TUI 只导出既有 Goal 解析函数。这个结构符合最小修改方向。

R2 没有引入 ACP 回退或第二套 SDK。下一轮应优先简化待办发布和重连对账，保证真实权限的存在、消失和答复始终由 daemon 决定。

## Release verdict

**BLOCK — R2，第二轮全范围计划审计。**

阻塞项：**B-01、B-03、B-07、B-08**。

当前最重要的是 B-08：展示恢复存在触发真实权限拒绝的路径。修订后需要记录 Revision Delta，再进行全范围审计。

本轮仅执行只读审计，未修改工作区、索引或 stash，也未执行构建、测试及提交。

</details>

<details><summary>R3 独立审计原文</summary>

## Blocking findings

**R3 复议结论：撤销 R1 B-04 的阻塞分类，R2 B-08 已解决。** 保留子会话原有的安全交付边界，符合不修改 Kettu、最小改动的要求。

完整复审后，R3 新增的待办移交机制仍有一项直接影响原始问题的阻塞发现。

### B-09 两个连续的 SSE 帧无法保证待办句柄的原子移交

- **Violated invariant:** I2、I3。
- **Evidence class:** reachable。
- **Producer and execution path:** 权限 GET 已取得请求 P，表单 GET 尚未完成 → 适配器收到 P 的首次实时 Asked → 按 R3 依次发送撤回和重新创建两帧 → Kettu 在处理两帧之间完成两个 GET 的消费。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:309–315`：每次 emit 独立写入 SSE。
  - Kettu `src/agent-host/opencode/server.ts:55–68,198–220`：按网络分块解析事件，每次 `reader.read()` 之间存在异步边界。
  - Kettu `server.test.ts:14–45`：明确验证 SSE 帧可以分布于不同网络块。
  - Kettu `connection.ts:2431–2445,2560–2571,2901–2904,2936–2947`：GET 检查已有请求，实时 Asked 直接建立新句柄。
  - Kettu `sessions.ts:38287,38374–38412,38530–38532,46645–46649`：每次授权建立独立的宿主请求，撤回按对应句柄清理。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:100–101,135,143,211,215,239`。
- **Responsibility owner:** 适配器的快照与实时待办发布逻辑。
- **Concrete behavioral consequence:** 以下顺序符合当前 HTTP 和 SSE 消费契约：

| 顺序 | Kettu 收到的内容 | 有效宿主待办 |
|---|---|---:|
| 1 | 撤回 P，此时尚未登记 | 0 |
| 2 | 两个 GET 完成，建立句柄 A | 1 |
| 3 | 实时 Asked P，建立句柄 B，覆盖 A | 2 |
| 4 | daemon 真实答复 P，撤回 B | 1 |

最终 daemon 待办为零、会话继续运行，Kettu 仍然显示等待处理。该结果与原始用户反馈一致。

- **Pre-R1 baseline behavior on the same path:** 现场版本在 GET 先建卡、实时事件随后到达时会遗失旧句柄。R3 增加了前置撤回，但在上述顺序中仍然遗失句柄。
- **Round basis:** introduced by delta，同时属于原始需求场景仍失败的 strict class。
- **Minimal correction direction:** 在适配器发布边界消除对两个 SSE 帧原子性的依赖，用独立分块和受控 GET 完成顺序验证上述时序，同时保留单侧查询失败时真实待办仍可展示的能力。

§20 对客户端已经接收数据后的时序限制可以保留。不过本项涉及 R3 主动新增的两帧移交协议，直接关系到它承诺的单句柄不变量，需要在放行前解决。

## Non-blocking findings

### N-06 实验结果应区分累计创建次数与同时有效的句柄数

计划第 115、239 行都使用 `announced=1` 描述候选结果。R3 允许旧卡撤回后重新展示，因此累计创建次数与同时有效的句柄数量已经是两个指标。

建议验收记录分别保留创建总数、有效句柄峰值、最终残留数及 daemon 状态，避免一个计数同时表达两种语义。

上一轮 N-04、N-05 已修正，`pending.ts` 已明确进入文件清单和 Guard 检查命令。

## Follow-up

### F-01 私有 MCP 挂载

维持原分类。共享 daemon 下的动态 MCP 作用域不在本轮待办修复中扩展。

### F-02 仅挂接父会话时，历史子待办的自动展示

**R1 B-04 降级为 Follow-up，R2 B-08 关闭。**

重新核对了以下执行链：

- 现场 `events.ts:289–307` 只恢复子会话执行进度，未主动重发历史子请求。
- Kettu `connection.ts:1671–1687,2609–2626` 将创建子会话与注册交互目标分开。
- Kettu `sessions.ts:13334–13350,13598–13611` 证明历史子会话可能需要异步读取后才能完成注册。
- Kettu `connection.ts:2906–2914,2969–2979` 在交互目标缺失时会发出真实拒绝或取消。
- R3 `docs/plans/kettu-server.md:144,268` 已删除 R2 新增的主动重发行为，保留子会话自身的 GET、实时事件和回答路径。

原始需求要求完整支持相关展示，同时明确不调整 Kettu。当前协议没有提供可供适配器确认子目标就绪的信号。现场已有的历史子卡自动展示限制没有因 R3 加重，也没有必要为了补齐该限制引入猜测时延或未经确认的授权操作。

因此，这项限制应保留在交付说明中，不再作为本次实施的新增不变量。

## Rejected speculation

- 不要求修改 Kettu 以增加子会话注册确认接口。
- 不要求增加定时重发、轮询、独立 SDK 或第二套 ACP 接入。
- 不把普通网络分块视为异常输入。Kettu 自身的 SSE 解析器及测试已明确支持分块。
- 当前根目录仍未发现 `.bun-cache`，无需追加忽略规则或扩大清理范围。
- 其他 Agent 对 Session、插件及测试文件的修改不属于本次交付。

## Requirement and traceability coverage

固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。本轮重新读取了完整 R3、工程策略、现场六个文件、相关生产者与消费者、Guard 规则，以及 Kettu 原生连接与事件解析测试。

| 发现 | R3 复审结果 |
|---|---|
| B-01 重连状态与待办对账 | 已解决，计划阶段；新流主动对账，不再依赖客户端一定调用 waiting |
| B-02 首次旧快照晚于工具终态 | 保持已解决 |
| B-03 单侧 GET 失败吞掉实时请求 | 原失败路径已处理；新增移交路径见 B-09 |
| B-04 历史子会话待办恢复 | 复议降级为 F-02 |
| B-05 busy 前错误丢失 | 保持已解决 |
| B-06 功能验证不完整 | 保持已解决，实际结果留待实施审计 |
| B-07 提交授权 | 已转为有条件步骤，不再阻塞计划 |
| B-08 子会话恢复触发真实拒绝 | 已解决，删除新增的不安全重发 |
| B-09 双帧移交竞争 | 新增阻塞 |

B-07 的关闭依据是 R3 第 259 行新增的执行前置条件：主会话必须再次核实原始 GOAL 授权，条件缺失时不得提交。本轮审计不自行授予提交权限。

## Primary-path and fallback verdict

主路径继续保留：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 SDK
    → 共享 daemon
```

R3 删除了 R2 的强制配对读取和历史子请求主动推送。这两处简化都有明确依据，符合 Ponytail。

`pending.ts` 的职责可以限定为待办身份和生命周期管理。剩余问题集中在快照与实时创建的交接机制，下一轮应优先解决这一处，避免继续增加外围状态和补偿逻辑。

## Release verdict

**BLOCK — R3，第三轮全范围计划审计。**

唯一阻塞项：**B-09**。

R1 B-04 已降级为 Follow-up，R2 B-08 已关闭。下一轮无需恢复子会话历史授权主动推送。

本轮为只读计划审计，未修改代码、计划、索引或 stash，未执行构建和测试。当前仍需验证的是两个 SSE 帧之间穿插 GET 消费时，原始虚假待办是否能够彻底消除。

</details>

<details><summary>R4 独立审计原文</summary>

## Blocking findings

**R4 已解决 B-09 的双帧竞争，但新的 SSE 单出口方案存在一项真实待办丢失的风险。**

### B-10 将已发送事件视为已展示，导致迟到挂接和断流恢复漏掉真实待办

- **Violated invariant:** I1、I2。
- **Evidence class:** reachable。
- **Producer and execution path:** 共享 daemon 的会话正在运行 → Kettu 的全局 SSE 收到权限请求 → 客户端尚未挂接该会话，或者事件在断流前尚未被消费 → 此后 Kettu 挂接或重连并查询真实待办 → R4 根据已有 ID 抑制重复 SSE，同时在线 GET 返回空数组。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:230–246,331–349`：全局事件可以建立会话 Turn，现有处理链没有以 Kettu 已注册会话为前置条件。
  - `packages/opencode/src/cli/kettu/events.ts:272–285,309–321`：现场 GET 返回真实请求，SSE 写入通过 `controller.enqueue()` 完成。
  - Kettu `src/agent-host/opencode/connection.ts:1344–1363,2475–2479,2609–2612`：已有会话通过 `existing()` 打开；尚不存在于 `sessions` 的根会话事件会被直接忽略。
  - Kettu `connection.ts:2328–2337,2390–2396,2431–2445`：重连后读取列表，并根据客户端实际拥有的 `session.requests` 补建遗漏的请求。
  - Kettu `server.ts:187–220`：网络读取和事件消费发生在服务端写入之后。
  - Kettu `connection.test.ts:2610–2628`：已有明确契约测试，要求断流期间遗漏的真实权限能够恢复展示。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:135,141–145,189,212–217,238`。
- **Responsibility owner:** `Events` 与 `pending.ts` 的交付身份、挂接和跨流恢复逻辑。
- **Concrete behavioral consequence:** R4 没有建立能够区分以下两种状态的依据：

| 状态 | 服务端记录 | Kettu 实际拥有的句柄 |
|---|---|---|
| 请求正常送达，随后断流 | P 已登记 | 1 |
| 发送 P 后、客户端消费前断流 | P 已登记 | 0 |

两种情况下 daemon 都仍然保留 P。

如果新流沿用旧身份抑制重新展示，第二种情况就会漏掉真实待办；如果直接重新发送，第一种情况又可能产生重复句柄。R4 同时取消在线 HTTP 列表的真实返回，使客户端既有的 `requests.has()` 无法参与恢复判断。

迟到挂接已有 TUI 会话也存在相同的交付问题：全局事件被服务端看到时，Kettu 可能尚未打开对应根会话。

- **Pre-R1 baseline behavior on the same path:** HEAD 没有本任务的专用入口；恢复的现场实现会返回真实待办列表，Kettu 能够利用自己实际持有的请求 ID 补建遗漏卡片。R4 取消该行为后引入回归。
- **Round basis:** introduced by delta，同时影响用户要求的真实待办展示。
- **Minimal correction direction:** 保留在线实时事件的单一创建逻辑，但区分实时发布与跨订阅恢复的责任，利用客户端既有的请求身份判断恢复真实等待，避免用服务端曾经发送过事件的记录替代客户端消费事实。

至少应验证以下三条行为：

1. 已有 TUI 会话先发起授权，Kettu 打开该会话后能看到并答复。
2. 权限事件已写入旧流但尚未被客户端消费，重连后能够恢复。
3. 权限已经被客户端消费，重连后仍只有一个有效句柄，真实回答后全部清理。

## Non-blocking findings

### N-06 已解决

R4 第 238 行已区分累计创建次数、同时有效句柄峰值和最终剩余数量。原来的统计歧义已经消除。

### N-07 在线 GET 测试调整应保留原有行为的验证价值

`packages/opencode/test/cli/kettu.test.ts:113–119,202–212` 原有断言验证的是已经连接 SSE 时仍能恢复真实权限和问题。

R4 可以调整具体传输形式，但单独使用无流 handler 检查列表原值，无法覆盖实际在线恢复行为。B-10 的回归测试应保留这一层验证价值。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类，不扩大共享 daemon 的配置作用域。
- **F-02：父会话挂接时尚未注册目标的历史子请求。** 保持原分类，继续禁止主动向未知是否就绪的子目标重发授权。

R4 没有重新引入 R2 的不安全子会话恢复方案。

## Rejected speculation

- 不要求引入新 SDK、额外后台服务或定时轮询。
- 不要求为此修改 Kettu、Pulse 或权限裁决模块。
- 不要求改变 Flex 或模型档位。
- 当前仓库根目录仍未发现 `.bun-cache`，无需扩大忽略规则或清理范围。
- 不将其他 Agent 正在修改的 Session、模型连接和测试文件纳入本任务。

## Requirement and traceability coverage

本轮重新检查了完整 R4、固定基线 `c24f44d870a697231714f4e7457e8f7fbb6f1604`、六个现场文件、相关 daemon 路径、SDK 契约、Kettu v0.1.105 消费逻辑及测试。现场六个文件与上一轮一致。

| 审计项 | R4 结果 |
|---|---|
| SDK 复用与 CLI 目录归属 | 通过 |
| GUARD、文件范围与缓存 | 计划层面通过 |
| B-01 重连活动状态与失效等待对账 | 保持已解决 |
| B-02 工具终态早于首次快照 | 保持已解决 |
| B-03 任一 GET 失败吞掉实时事件 | R4 删除跨类型配对，原故障路径已处理 |
| B-04、B-08 子目标安全交付 | 保持 F-02，未重新引入不安全重发 |
| B-05 busy 前提交错误 | 保持已解决 |
| B-06 功能验收范围 | 保持原计划验收要求 |
| B-07 Git 提交条件 | 保持有条件执行 |
| B-09 双 SSE 帧非原子移交 | 已解决 |
| B-10 真实待办在迟到挂接或断流后丢失 | **新增阻塞** |

## Primary-path and fallback verdict

保留现有架构：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 OpenCode SDK
    → 共享 daemon
```

R4 删除了先撤回、再创建的双帧方案，这一简化是正确的。实时事件与快照使用共同的待办身份也合理。

剩余问题在于在线 GET 一律返回空数组，失去了原生客户端根据已持有句柄进行恢复的能力。下一轮应优先利用现有协议的恢复语义，避免继续增加状态机、确认协议或替代通道。

## Release verdict

**BLOCK — R4，第四轮全范围计划审计。**

唯一阻塞项：**B-10**。B-09 和 N-06 已关闭。

本轮仅进行了只读审计，未调整 Kettu、工作区、索引或 stash，未执行构建、测试和提交。当前需要解决的是既能消除虚假待办，又能保证断流或迟到挂接后真实待办不会消失。

</details>

<details><summary>R5 独立审计原文</summary>

## Blocking findings

**R5 已解决 B-10 的真实待办恢复问题，但换流时仍可能遗留已经结束的待办。**

### B-11 已关闭请求在换流时被遗忘，丢失的撤回事件无法恢复

- **Violated invariant:** I3：已结束的等待不再遮挡运行，撤回展示不改变 daemon 决策。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 已展示权限 P → 其他客户端回答 P → 适配器处理答复、移除待办并向旧流发送撤回 → Kettu 消费撤回前连接断开 → daemon 继续运行 → 新流恢复并读取空待办列表。
- **Source evidence:**
  - `packages/opencode/src/permission/index.ts:402–412,435–436`：回答会移除请求并发布 Replied，随后继续执行。
  - `packages/opencode/src/question/index.ts:118–131`：问题回答具有相同生命周期。
  - `packages/opencode/src/cli/kettu/events.ts:190–202,309–321`：适配器先从等待集合移除身份，再写入 SSE；写入不包含客户端消费确认。
  - Kettu v0.1.105 `src/agent-host/opencode/server.ts:198–220`：事件由后续网络读取消费。
  - Kettu `connection.ts:2431–2445,2563–2571,2901–2904`：列表读取只补建卡片；撤回依赖收到对应事件并找到请求句柄。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:135,142–146,219,242`。第 142 行明确规定换流只移交“仍待办”的 ID，不保留已关闭 ID。
- **Responsibility owner:** `Events` 与 `pending.ts` 的跨流身份保留及展示撤回。

- **Concrete behavioral consequence:**

| 阶段 | daemon | 适配器 | Kettu |
|---|---|---|---|
| P 正在等待 | 有 P | 有 P | 有 P 卡片 |
| 其他客户端回答 | 无 P，继续运行 | 删除 P，发送撤回 | 尚未消费撤回 |
| 连接断开 | 无 P，继续运行 | 换流丢弃已关闭身份 | 仍保留 P |
| 新流查询 | 返回空列表 | 没有可用于差分的 P | 仍显示等待处理 |

R5 的重新挂接只重新交付快照中**仍有效**的请求，因此无法修复这条已失效请求的路径。最终仍会出现用户描述的“后端运行、没有待办、Kettu 等待处理”。

- **Pre-R1 baseline behavior on the same path:** 现场版本同样不能恢复丢失的撤回。该问题属于原始待办同步要求覆盖的路径，不能仅因基线也存在而列为 Follow-up。
- **Round basis:** strict class。跨流丢弃已关闭身份的限制沿用自较早修订，本项按“原始需求场景仍失败”阻塞，不归为 R5 新增回归。
- **Minimal correction direction:** 让换流对账覆盖仍可能留在客户端的已关闭请求身份，复用现有 ID 记录补发纯界面撤回，并验证上述撤回失帧顺序。

验证应保持同一 daemon 会话持续 busy，确保测试不会依赖最终 idle 顺带清卡；同时断言没有新增授权、拒绝或中断操作。

## Non-blocking findings

**N-07 已解决，计划阶段。** R5 第 242 行明确保留真实在线恢复、晚挂接和回答的端到端验证。

B-10 对应的三条路径已有完整设计映射：

- 全局事件早于会话挂接；
- 旧流写出创建事件但客户端未消费；
- 客户端已经消费创建事件后重连。

在线 GET 不再同时建卡，显式重挂接沿同一 SSE 顺序替换句柄，因此 R3 的 HTTP 穿插双建卡问题也没有重新出现。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类，不扩大共享 daemon 的配置作用域。
- **F-02：仅挂接父会话时，尚未注册目标的历史子请求。** 保持原分类，不主动向未知是否就绪的子目标重发授权。

## Rejected speculation

- 不要求修改 Kettu、Pulse、模型档位或 daemon 的权限裁决。
- 不要求增加 SDK 包、确认接口、定时轮询或磁盘缓存。
- 本项不涉及旧进程已经遗失全部身份的离线客户端；它发生在同一适配器进程仍掌握请求处理记录的换流过程中。
- 当前根目录仍未发现 `.bun-cache`。
- 并行 Agent 的 Session、模型连接及测试修改继续排除在本任务之外。

## Requirement and traceability coverage

本轮为**第五轮全范围计划审计**。重新读取了完整 R5、工程策略、六个现场文件、相关 daemon 生产路径、Kettu 消费代码及测试。固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`，现场六个文件与上一轮一致。

| 审计项 | R5 结果 |
|---|---|
| SDK 复用、CLI 目录与薄入口 | 通过 |
| GUARD 文件范围、缓存与并行工作区边界 | 计划层面通过 |
| B-01 活动状态及换流恢复 | 保持已有修正；已关闭请求另见 B-11 |
| B-02 工具终态过滤旧快照 | 保持已解决 |
| B-03 单侧 GET 失败吞掉实时请求 | 保持已解决 |
| B-04、B-08 子目标安全交付 | 保持 F-02 |
| B-05 busy 前提交失败 | 保持已解决 |
| B-06 验收范围 | 保持完整验证要求 |
| B-07 提交授权 | 保持执行前核实条件 |
| B-09 双帧与 HTTP 竞争 | 保持已解决 |
| B-10 已发送创建事件被误作已展示 | **已解决，计划阶段** |
| B-11 撤回失帧后遗留虚假待办 | **阻塞** |

## Primary-path and fallback verdict

继续保留单一接入路径：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 OpenCode SDK
    → 共享 daemon
```

R5 为显式重新挂接增加的顺序替换有直接消费者依据。下一轮只需补齐现有待办身份在换流中的撤回责任，不需要继续增加外围服务或替代通道。

## Release verdict

**BLOCK — R5，第五轮全范围计划审计。**

唯一阻塞项：**B-11**。B-10 与 N-07 已关闭。

本轮仅执行只读审计，未修改代码、计划、索引或 stash，未运行构建、测试和提交。剩余风险是撤回事件未被消费时断流，已经结束的等待仍可能长期遮挡运行状态。

</details>

<details><summary>R6 独立审计原文</summary>

## Blocking findings

No blocking findings.

**R6 已解决 B-11，计划审计通过。**

`docs/plans/kettu-server.md:142–147` 已将两种生命周期分开：

- 工具状态随执行轮次释放。
- 已关闭请求仅保留种类和 ID，直到客户端解绑或进程退出。
- 新流先补发纯界面撤回，再处理业务事件；补发再次丢失时，后续连接仍能重试撤回。

这与 Kettu 的消费行为一致：`connection.ts:2901–2904` 对不存在的句柄执行空操作；`2936–2949、3007–3027` 的 abort 路径不会发送授权或拒绝。该方案能够补齐上一轮发现的“daemon 已处理答复，但客户端未收到撤回”的路径。

计划第 222、242 行也已加入持续 busy、撤回失帧、权限与问答、无额外写操作及解绑清理的验证要求。

## Non-blocking findings

### N-08 生命周期概述需要文字同步

`docs/plans/kettu-server.md:135–136` 仍保留“生命周期随 Turn 释放”“已关闭项不再重复撤回”的旧概述。

实施应遵循第 143、147 行已经明确的规则：**工具状态随轮次释放，关闭身份随客户端绑定释放；同流去重，换流允许重复补撤回。** 此项属于概述同步，完整设计已经明确，不阻塞放行。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类，不扩大共享 daemon 的配置作用域。
- **F-02：父会话挂接时尚未注册目标的历史子请求。** 保持原分类，继续禁止向未知是否就绪的子目标主动重发授权。
- 原有离线客户端遗失句柄和真实多端 GUI 重放限制继续保留在交付说明中。

## Rejected speculation

- 无需新增 SDK 包、ACK 接口、后台服务、定时轮询或磁盘缓存。
- 无需修改 Kettu、Pulse、模型档位或 daemon 的权限裁决。
- 当前根目录未发现 `.bun-cache`，无需扩大忽略规则或清理范围。
- 并行 Agent 的 Session、连接和测试修改继续排除在本任务之外。

## Requirement and traceability coverage

本轮为**第六轮全范围计划审计**，覆盖完整 R6、现场六个文件、相关生产者和消费者、SDK 契约、Guard 规则及测试设计。固定基线仍为：

`c24f44d870a697231714f4e7457e8f7fbb6f1604`

| 要求或发现 | R6 结论 |
|---|---|
| SDK 复用、薄入口、运行时代码迁入 CLI | 通过 |
| 运行状态以 daemon 为真值 | 保持已解决 |
| GET、实时事件及首次旧快照竞争 | 保持已解决 |
| 晚挂接、创建失帧及显式恢复 | 保持已解决 |
| 撤回失帧后遗留虚假待办，B-11 | **已解决，计划阶段** |
| busy 前提交失败 | 保持已解决 |
| 子会话安全边界 | 保持 F-02，B-08 已关闭 |
| 验证范围、Guard 清单及缓存边界 | 计划层面通过 |
| Git 提交 | 保留原始授权核实及 verified 前置条件 |

R6 新增的关闭身份保留直接对应 B-11。恢复该路径必须保留请求身份；保留控制器、历史正文或真实裁决记录均无必要，计划也已排除这些内容。

## Primary-path and fallback verdict

**通过。** 保留单一接入路径：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 OpenCode SDK
    → 共享 daemon
```

`pending.ts` 统一承担身份、去重及展示撤回；daemon 继续拥有真实待办和权限决策。没有新增替代成功路径，也没有恢复 ACP 或建立另一套 SDK。

## Code quality verdict

**计划层面通过。**

文件职责、依赖方向、纯函数复用和变更范围符合当前仓库约束。实际代码仍须通过计划列出的行为测试、两包类型检查、Guard、编译及进程生命周期验证，再接受独立实现审计。

## Release verdict

**APPROVE — R6，第六轮全范围计划审计。**

本结论仅放行以下精确计划版本：

- 路径：`docs/plans/kettu-server.md`
- Revision：`R6`
- 审计时 Git blob：`7b68b4e93dab7597116bc512a910884cf47bc1f2`

本轮为只读计划审计，未重跑构建和测试。实现验证、独立实现审计及提交前授权条件仍需按计划完成。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。并行 Agent 完成 rebase/push 后 HEAD 为
`c34ee30881c7508e37ac1650bcde320db748670c`。比较两个提交的本任务七代码路径以及 SDK、权限、问答、会话状态、
Task、Goal 和相关 HttpApi 文件，没有内容差异。固定基线不移动；不纳入并行修改。
相对基线新增入口、四个运行时文件、测试和此计划，仅修改 TUI 清单的一行导出；无 SDK 或主 CLI 包清单改动、无新依赖、无生成文件。
源码实际行数：入口 63，server 371，view 219，events 494，pending 89，测试 1287。测试超过早期估算，覆盖的仍是 §16/18 既定行为，文件未扩大。
七代码文件 blob：
```
packages/opencode/script/kettu.ts a51aef72bcdc95a38346176c681a1fc9e6133554
packages/opencode/src/cli/kettu/server.ts f150cd46d7b45d2c810612c758ddba921acee51e
packages/opencode/src/cli/kettu/view.ts 706b64af73f3bf066aa4b986bc889fca6c0fd8d8
packages/opencode/src/cli/kettu/events.ts 7d875225b6daa1fa4b80ce9ef58cb105413ac8b1
packages/opencode/test/cli/kettu.test.ts d5e6c0b46ab59c0e839b33ba15e8dfb3d79cebc5
packages/tui/package.json 8d817f5ce8fbe07f0773c489241583411405b651
packages/opencode/src/cli/kettu/pending.ts 266b11b2e0150ee0471972b39a80822a232a5da7
```

原始 `.bun-cache` 及 Linux 编译再次产生的同一缓存已按授权移入回收站。最终 Linux 从 `D:/Temp/opencode` 调用绝对入口和
`--tsconfig-override`，仍写入 `dist/opencode-kettu`。`Test-Path packages/opencode/.bun-cache` 为 False，未改忽略规则。
`script/kettu.ts` 对 daemon launcher 显式传递消费客户端密码后的环境；这是原计划 §10.1 的口令隔离，独立进程实测修正前失败、修正后通过。

### Red-Green Test Evidence

测试 seam 为真实 handler、SDK HTTP/SSE 与隔离真实 daemon HttpApi，没有访问 Pending/Turn 私有字段。
当前 `test/cli/kettu.test.ts` 31 例，原九例保留并扩展真实授权答复、拒绝、问答拒绝、文件回退/恢复。
在线 GET 改为验证原生 SSE 显示及应答，独立无 SSE handler 继续验证真实待办列表，没有删除原字段/工具结果断言。

|行为切片|红态|绿态|
|---|---|---|
|GET 与首次实时同请求|建卡总数 2，预期 1|1|
|运行中待办消失|没有取消事件|取消旧卡，active 仍 running，所有 SDK 请求为 GET|
|首次旧列表晚于工具终态|发出已失效 permission.asked|无旧卡，active 保持|
|新 SSE 首查 active|空对象|真实 daemon busy|
|权限/问答的撤回丢帧|新流无可补取消|补取消，无裁决/中断写操作|
|换流期间已解决，busy 先于新 GET|残留请求|server.connected 阶段完成对账，重复 busy 不造新轮次|
|busy 前 promptAsync 出错|无失败帧|一次失败，重复 error 不重结算|
|旧创建已消费/未消费，重新挂接|已发送身份不足以恢复|累计按场景可为 2；同时有效峰值 1，真实答复后 0|
|读列表时新增/答复、一类查询失败|旧列表重新带回、没有 UI 创建|新项不误撤、旧项不复活、另一类失败不吞权限|
|本地解绑后重新导入现有 TUI 等待|active 仍包含已忘记的绑定|不删除 daemon、不发裁决；重新挂接可答复|

基线敏感性验证：临时 preload `D:/Temp/opencode/kettu-baseline.ts` 用本计划 §4 固定 blob 的 server/events 内容加载原试制实现。
第一次实验正则未命中，误跑当前实现得到绿；修正并出现 `pre-R1 server loaded`/`pre-R1 events loaded` 后，
最终命令下 **0 pass / 9 fail / 17 filtered out**（7.11s），失败均为目标断言，没有超时。之后运行正常源码，门禁 **60 pass**。
命令（cwd `packages/opencode`）：
```
bun test --dots --preload ../../script/guard/leak-preload.ts test/cli/kettu.test.ts --preload D:/Temp/opencode/kettu-baseline.ts -t "in-flight requests|terminal tool|snapshot races|fresh connection|lost .* withdrawal|fails before busy|concurrent form query|forgets only"
```

真实回退/恢复验证曾因复用 BunFile 的缓存尺寸观察到空串；用每次新建 Bun.file(filePath) 读取实际文件后通过，
未修改 daemon 的回退语义，也未改变断言期望值。
首轮 Guard 报测试夹具显式 undefined body 和 Bun expect.rejects 的 await-thenable，改为条件 body 与 Promise.allSettled 验证分别成功/失败，再完整重跑。

### Verification Commands and Results

|命令/目录|结果|
|---|---|
|§18 的七路径 `gate.ts stop --files ...` / 根|exit 0；规则通过，静态依赖选中 opencode 两文件 **60 pass**，无失败；TUI 全量按现有 gate 交 preflight|
|`bun typecheck` / packages/opencode|exit 0|
|`bun typecheck` / packages/tui|exit 0|
|`bun test --dots test/cli/cmd/tui/parse-goal-slash.test.ts` / packages/tui|8 pass，26 expect|
|`bun x --no-install prettier --check` / 根，本任务六 TS 文件|exit 0|
|`git diff --check -- packages/tui/package.json` / 根|exit 0|
|§18 Windows compile、`dist/opencode-kettu.exe --version` / packages/opencode|exit 0，接口 2.3.2+kettu，主 daemon 保持 1.19.19-smark|
|绝对入口 Linux compile + `--tsconfig-override`，cwd D:/Temp/opencode|exit 0；`llvm-readobj --file-headers` 证明 x86_64 ELF64 SystemV；无工作区 .bun-cache|
|`bun D:/Temp/opencode/kettu-process-check.ts <绝对 dist/opencode-kettu.exe>` / packages/opencode|exit 0：stdio 握手、回环 Basic 401/200、真实 SDK 转发、客户端与 daemon 两密码隔离、EOF 子进程退出而后端仍在线、api get、普通 CLI 转发、缺密码拒绝|

最后一项测试在独立临时目录编译最小 `opencode.exe` launcher，指向同测试进程的回环 SDK 服务，实际启动本次 Windows 可执行文件。
使用随机测试密码、隔离 XDG，末尾只清理自建目录/子进程。没有访问、替换或停止日用 daemon。
启动器构建和检查完全位于临时目录。早期同步 records 子进程阻塞了测试进程内 HTTP 服务，改用异步 spawn 后通过；测试工具问题未转化成生产补丁。

构建产物 SHA-256：
- Windows `30010DD142E91DB7CF1D4537B10F3DB3AD2B7222FCBA07B064B4FD21C27B04DE`
- Linux `085EEC5CFA889DBE98B61C34B2CF82F166DDB7AFEB5A7AB7652A8888ADF18022`

### Original Feedback-Loop Result

原有 A/B/C 和撤回失帧症状由当前 HTTP/SSE 回归覆盖。正常/失帧/并发各路径最终有效等待为 0，
真实等待时为 1，同时 daemon 在测试中保持 busy。没有用 idle、人工拒绝、定时器或直接写 Kettu 缓存清除提示。
截图当时没有原始事件日志，仍不宣称唯一还原该时刻时序。

### Actual Secondary and Replacement Path Inventory

与 §11 一致：SDK 转发、在线 SSE 呈现和独立 HTTP 读取分别是现有客户端契约分支；关闭身份与补撤回归 Pending；
错误直接传播或显式失败，无替代成功。没有新增独立诊断分支（0%）、额外 SDK、ACP 回退、后台服务、轮询、磁盘缓存或配置选项。
旧的每流等待 Set 与末尾两套清理循环已移除，未将试制 script/kettu-{server,view}.ts 再纳入交付。
N-08 概述修正遵循已批准 §10 细则，不改变方案。

### Remaining Unverified Items

真实 Kettu/Pulse GUI 与三端离线历史没有自动实机重放；Linux 产物完成交叉编译和 ELF 检查，未在 Ubuntu 主机执行。
F-01 私有 MCP 注入、F-02 父挂接时未注册子目标的历史待办仍按 Follow-up，不擅自拒绝或推送。
正式 Windows/Linux 程序未替换，当前运行中的客户端不因构建自动升级。
提交只在实现审计通过后，按 §20 再核对用户 GOAL、路径、索引与 hook 授权；本次没有推送授权。

### Implementation Audit Rework

实现审计第 1 轮 B-12/B-13 原文记录在 §24；返工保持批准的 R6 责任边界：
- 状态查询统一校准已绑定会话的 running，确认 idle 时释放旧 Turn/工具状态。查询捕获 epoch，实时状态和新提交推进 epoch，旧快照不覆盖较新事件；不把 HTTP 查询当作额外执行或审批。
- 等待交付在开始时固定物理订阅集合，包含尚未有 Turn 的在线会话；列表与 live 共用同一 Pending，在线保持一个 SSE 建卡出口，独立无流的列表继续正常返回。
- 两条新增回归先运行，分别得到缺失失败帧和不应出现的 HTTP 建卡数据（2 fail）；实现后 2 pass。加载原现场 blob 同样 0 pass / 2 fail，均为目标断言。
- 隔离实际 SDK/handler 实验先挂起 idle 状态查询，送达新 busy，再放行旧 idle 快照，随后模拟运行中提交出错：没有提前 failed，真实 idle 才结算一次失败。输出 `PASS: stale idle snapshot cannot override a newer busy event; running turn fails only on real idle`。
- 返工后的七文件 Guard exit 0，规则通过，静态依赖两测试文件 **62 pass**；包内 typecheck 和 Prettier exit 0。原 28 例单文件回归 28 pass / 159 expect，加入两条返工断言后全在该通过门禁内运行。
- 两端产物已从返工源码重新编译；Windows 隔离进程验收再次 exit 0；工作区 `.bun-cache` 仍为 False。没有替换正式程序，没有触碰无关修改。
### Final Implementation Rework

第 2 轮 B-14/B-15 返工仍在批准的 Events 生命周期边界：
- `running` 保存 daemon 的观测事实，`announced` 独立标记是否发出本轮开始。HTTP 读到 busy 不再冒充已发布 started；实时开始和恢复路径只由获胜者发布一次。
- `join()` 在读历史前捕获 epoch，在最后一次权威状态读取后检查同一绑定、当前 running 和 epoch，再建立 Turn；不再由旧 raw busy 快照反向写入 running。真实 idle 和其他较新的状态均优先。
- 持久回归验证“旧 busy 晚于真实 idle”在返工前失败，在原现场 preload 下也失败，最终通过。该断言检出基线已有的错误重开。
- “HTTP busy 先于实时 busy”是返工中引入的问题，只用隔离 SDK/handler 实验校验，没有为仅中间方案引入的问题保留永久断言。实测输出 started 0→1；修复后 `PASS: first real busy still emits exactly one start when HTTP busy preceded it`。反向旧 idle 晚于实时 busy 的原有隔离实验仍通过。
- 最终七文件 Guard exit 0，规则通过、静态依赖两文件 **63 pass**。单文件回归 **29 pass / 162 expect**，两包 typecheck、Prettier、TUI Goal 8 例全部通过。
- 最终 Windows/Linux 均重编译；Windows 完整隔离进程验证再次通过，Linux ELF x86-64 检查通过，工作区 `.bun-cache` 仍不存在。产物仅在 dist，正式安装未变。
## 24. Implementation Audit Record

|Round|Plan revision|Full original scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|1|R6|yes|B-12、B-13|N-08、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 1 轮原文</summary>

## Blocking findings

**当前实现暂不放行。** 已核对全部八个任务路径及其调用链，发现两处偏离 R6 的可达行为缺口。

### B-12 断流期间漏掉 idle 后，旧 running 标志会吞掉下一次提交失败

- **Violated invariant:** I1、I3：真实错误可见，执行状态与 daemon 一致，提交必须得到结算。
- **Evidence class:** reachable。
- **Producer and execution path:** 会话 busy → SSE 断开 → daemon 在断流期间进入 idle → 重连查询 `/active` → 提交一个在进入 busy 前失败的 prompt。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:251–260,287–298,330–340,345–353`：已有 `entry.running` 被保留；活动查询只返回快照，恢复和 idle 分支均未校准它。
  - `events.ts:280–284,399–412`：旧 `running=true` 会阻止发送提交失败；只有收到实时状态事件才更新该标志。
  - `packages/opencode/src/session/prompt.ts:1127–1135,1556–1561`：不存在的 Agent 可以在进入执行循环前发布错误。
  - `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:477–503`：该错误发生在异步接受请求之后。
  - Kettu `connection.ts:1799–1807,1823–1854`：HTTP 接受后，客户端等待执行生命周期结算。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:146,149,220–221`。
- **Responsibility owner:** `Events` 的权威状态恢复与提交生命周期。
- **Concrete behavioral consequence:** daemon 和 Kettu 已通过活动查询确认空闲，适配器内部仍认为旧执行正在运行。下一次提交的早期错误被 `fail()` 忽略，随后写入一个没有保存的临时 Turn；没有新的 busy/idle 负责收尾，客户端等待可以永久悬挂。
- **Pre-R1 baseline behavior on the same path:** 现场版本也缺少可靠的早期错误结算；R6 已明确要求修复该行为。当前实现只覆盖了初始 `running=false` 的情况。
- **Minimal correction direction:** 在恢复责任模块中让权威状态查询校准运行身份，同时保留并发实时状态的先后关系，补测“漏掉 idle 后再次提交并在 busy 前失败”的完整路径。

现有 `test/cli/kettu.test.ts:312–325` 从全新的状态开始，无法暴露这条路径。

### B-13 在线但尚无 Turn 时返回 HTTP 列表，重新打开双重建卡路径

- **Violated invariant:** I2、I3，以及 R6 的在线单一建卡出口。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 挂接一个当前 idle 的共享会话 → 在线查询待办 → `join()` 读到 idle，未建立 Turn → 另一客户端启动同一会话并产生权限 P → HTTP 列表与实时 Asked 分别到达 Kettu。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:308–321,345–353`：交付方式依据捕获到的 Turn 数量，而非物理订阅是否在线；没有 Turn 时直接返回真实列表。
  - `events.ts:183–196`、`pending.ts:16–26`：这条 HTTP 返回路径没有登记 P，后续实时事件仍会创建卡片。
  - `packages/opencode/src/permission/index.ts:307–309`：请求先进入列表，再发布 Asked。
  - Kettu `connection.ts:1354–1363,2431–2445,2560–2565,2936–2947`：恢复会无条件查询待办；HTTP 可以先建卡，实时 Asked 随后再次建立并覆盖同 ID 的句柄。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:144–147,215,219`。
- **Responsibility owner:** `Events.waiting()` 的订阅交付边界。
- **Concrete behavioral consequence:** HTTP 先被消费时建立句柄 A，迟到的 SSE 再建立句柄 B。真实答复只能撤回 B，A 留下，重新出现“daemon 无待办、Kettu 仍等待处理”。
- **Pre-R1 baseline behavior on the same path:** 现场版本已有双通道重复问题，正是本次要求修复的行为。当前实现只在 GET 开始时已有 Turn 的条件下修复了它。
- **Minimal correction direction:** 按已批准的物理订阅边界固定交付方式，确保在线但尚未建立 Turn 的查询也与后续实时事件共用一次建卡路径。

现有受控夹具在 `test/cli/kettu.test.ts:63` 固定返回 busy，未覆盖 idle → busy 的转换窗口。

## Non-blocking findings

- **N-08 已修正。** 计划概述已同步为工具状态随 Turn 释放、等待身份随绑定释放。
- 测试实际 1116 行，超过早期估算，但内容仍对应批准的行为范围，不因行数估算差异单独阻塞。
- 七个代码文件的 Git blob 与计划 §23 清单一致；TUI 清单的实际差异只有纯函数子路径导出。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：父挂接时尚未注册目标的历史子请求。** 保持原分类；当前实现没有增加历史授权盲推。
- Linux 产物运行和真实多端 GUI 重放仍按计划保留为未验证事项。

## Rejected speculation

- 不要求修改 Kettu、Pulse、模型配置或 daemon 的权限裁决。
- 不要求增加 SDK 包、后台服务、ACK 接口或定时轮询。
- 当前根目录未发现 `.bun-cache`，无需扩大清理范围。
- 并行任务的 Session、模型连接和测试修改不纳入本次审计。
- 现存旧 Guard 错误日志对应修正前代码，本轮不据此判定当前检查失败。

## Requirement and traceability coverage

本轮是 **R6 的第一次完整实现审计**。

已读取新增入口、四个运行时文件、完整测试、计划，以及 TUI 清单的实际 diff；并核对相关 SDK、daemon 生产者及 Kettu 消费路径。

固定基线保持为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。当前 HEAD 为 `c34ee30881c7508e37ac1650bcde320db748670c`；已检查相关已提交路径的差异，未将并行提交误计入本任务。

| 要求 | 实现结论 |
|---|---|
| SDK 复用、薄入口、目录迁移 | 符合批准方向 |
| 真实授权、问答、历史和工具展示 | 已有实现及对应测试 |
| 工具终态清理、关闭身份保留和补撤回 | 符合 R6 主要设计 |
| 换流后的运行身份与早期失败结算 | **B-12** |
| 在线 GET 与实时事件唯一建卡 | **B-13** |
| 删除只释放客户端绑定 | 已实现 |
| 缓存及无关工作区边界 | 符合当前范围 |

## Primary-path and fallback verdict

架构继续保持一条主路径：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 SDK
    → 共享 daemon
```

两个阻塞都集中在现有 `Events` 的状态与交付边界，可以在批准的责任模块内修正。无需新增替代通道或扩大方案。

## Code quality verdict

**尚不满足发布门禁。** B-12、B-13 是行为缺陷，现有测试没有覆盖相应状态转换。

本轮已请求独立复跑许可，许可尚未收到，因此没有执行测试、类型检查、Guard 或构建。计划记载的通过结果尚未由本轮独立复跑确认。

## Release verdict

**BLOCK — R6，第一次全范围实现审计。**

阻塞项：**B-12、B-13**。

当前实现不能标记为 `verified` 或进入提交阶段。修正后需对完整任务 diff 再做实现审计。

本轮未修改代码、计划、索引或 stash。剩余风险分别是漏掉 idle 后提交挂起，以及 idle → busy 窗口重新产生无法撤回的重复待办。

</details>

|2|R6|yes|B-14、B-15|B-12/B-13 closed、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 2 轮原文</summary>

## Blocking findings

**B-12、B-13 的原始失败路径已修复；本轮发现状态校准与执行事件之间仍有两处竞争，当前实现继续 BLOCK。**

### B-14 状态查询提前设置 running，可能吞掉首次执行开始事件

- **Violated invariant:** I1、I3：运行状态正确展示，执行生命周期不能丢失。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 挂接正在启动的共享会话 → `join()` 的 HTTP 状态查询先读到 busy → 实时 busy 随后到达 → `join()` 继续恢复。
- **Source evidence:** `packages/opencode/src/cli/kettu/events.ts:224–234,289–302,364–382,420–434`；Kettu `connection.ts:1354–1363,2498–2501,2757–2777`。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:134,141,146`，以及返工记录第 1135 行。
- **Responsibility owner:** `Events` 的状态校准与开始事件发布。

- **Concrete behavioral consequence:**
  1. `status()` 在第 296 行把 `entry.running` 设置为 true，此时尚未建立 Turn，也没有发布 started。
  2. 实时 busy 到达，`receive()` 因 `running=true` 跳过 started，但建立了 Turn。
  3. `join()` 恢复后发现 Turn 已存在，也跳过 started。

  最终没有任何 `session.execution.started`。Kettu 的 `session.running` 仍为 false，后端已经运行，客户端却没有进入对应运行状态。

- **Pre-R1 baseline behavior on the same path:** 固定 HEAD 没有专属入口；恢复的现场版本及上一轮实现中，HTTP 查询不会提前修改这个标志，首次实时 busy 可以正常发布 started。本轮新增的状态校准引入了该回归。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 将 daemon 运行事实的校准与“是否已经发布执行开始”分开判断，确保首次挂接的获胜路径发布开始事件，同时保留重连续跑的去重。

### B-15 版本检查只保护 status 内部赋值，join 仍能用旧快照重新开启已结束执行

- **Violated invariant:** I1、I3：真实结束后不能重新宣布不存在的执行。
- **Evidence class:** reachable。
- **Producer and execution path:** `join()` 第二次状态读取取得 busy 快照 → HTTP 结果返回前，实时 idle 已被处理 → 旧 busy 结果返回 → `join()` 使用该结果建立新 Turn。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/events.ts:289–302`：epoch 不一致时跳过内部更新，但仍返回原始 `data`。
  - `events.ts:228–230,364–382,430–434`：idle 删除 Turn；`join()` 随后直接消费原始 busy 结果，重建 Turn、设置 running 并发布 started。
  - `packages/opencode/src/session/status.ts:36–44`：daemon 发布 idle 并清除活动状态。
  - Kettu `connection.ts:2641–2650,2757–2787`：started 会建立新的客户端活动轮次。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:134,146`；返工记录第 1135、1138 行。
- **Responsibility owner:** 状态快照从读取到 `join()` 消费的完整边界。
- **Concrete behavioral consequence:** 客户端先收到真实结束，再收到虚假的 started。daemon 已空闲，没有后续事件负责结束这个新轮次，界面可能长期保持运行，适配器内部也再次留下错误的 running 状态。
- **Pre-R1 baseline behavior on the same path:** 现场两次状态读取也缺少跨通道版本约束。该路径属于本任务明确要求的执行状态展示和恢复范围；本轮新增的 epoch 校准仍未覆盖最终建立 Turn 的步骤。
- **Round basis:** strict class：真实结束后产生可达的永久活动等待；不因它在现场也存在而降级。
- **Minimal correction direction:** 让状态结果的有效性检查覆盖到建立 Turn、发布 started 的消费步骤，过期结果不得在调用方重新修改生命周期。

计划第 1138 行记录的是“旧 idle 晚于新 busy”的实验；这里需要验证相反顺序：“旧 busy 晚于真实 idle”。

## Non-blocking findings

- **B-12 原路径已修复。** 漏掉 idle 后，通过权威状态查询清除旧 running，并新增了对应提交失败回归。
- **B-13 已修复。** `waiting()` 在开始时捕获物理订阅，在线但尚无 Turn 的查询也走 SSE 单出口。
- 本轮生产代码变化集中于 `events.ts`，其余五个既有代码文件和 TUI 导出保持不变；新增测试仍在批准范围内。
- 文件哈希与计划更新后的清单一致。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：未注册子目标的历史请求展示。** 保持原分类，未重新引入授权盲推。
- Linux 实际运行及真实多端 GUI 重放继续保留为未验证事项。

## Rejected speculation

- 不要求修改 Kettu、Pulse、模型或权限裁决。
- 不要求重写 Pending、增加服务、轮询或 ACK 协议。
- 当前没有发现工作区 `.bun-cache`。
- 并行任务的 Session、模型连接和测试修改继续排除在本任务之外。

## Requirement and traceability coverage

本轮为 **R6 第二次全范围实现审计**，覆盖完整任务文件、返工差异、相关生产者与消费者，以及新增测试。固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。

| 审计项 | 本轮结论 |
|---|---|
| SDK 复用、薄入口、代码位置 | 保持通过 |
| 待办去重、终态清理、补撤回 | 保持已有实现 |
| B-12 漏掉 idle 后的早期失败 | 原路径已修复 |
| B-13 无 Turn 时双出口 | 已修复 |
| 首次开始事件的可靠发布 | **B-14** |
| 过期状态结果不能重开执行 | **B-15** |
| 范围、导出、缓存及并行工作区 | 未发现新增范围问题 |

## Primary-path and fallback verdict

主路径继续符合 R6。剩余问题集中在 `Events.status()` 与 `join()`，修正方向应保持简单：**状态查询维护事实，执行事件维护客户端生命周期，版本约束覆盖最终消费。**

无需扩大 Pending 的职责或增加替代成功路径。

## Code quality verdict

**尚不满足发布门禁。** 两处问题均有真实调用路径，当前新增测试未覆盖对应事件顺序。

本轮没有收到验证命令的执行许可，因此未独立复跑测试、类型检查、Guard 或构建。计划记载的 62 pass 等结果仍属于待独立核验的执行记录，本结论依据源码可达性。

## Release verdict

**BLOCK — R6，第二次全范围实现审计。**

阻塞项：**B-14、B-15**。B-12、B-13 关闭。

返工后需进行第三轮全范围实现审计。当前不能标记 `verified` 或进入提交阶段。

本轮未修改代码、计划、索引或 stash。剩余风险分别是漏报真实运行，以及会话结束后重新显示不存在的执行。

</details>

|3|R6|yes|B-16|B-14/B-15 closed、F-01、F-02|BLOCK / Open decision|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 3 轮原文</summary>

## Blocking findings

**B-14、B-15 已修复。当前仍有一条首次挂接路径会漏掉运行状态，暂不放行。**

### B-16 首次挂接前发出的 started 被客户端丢弃，后续同步又被 announced 抑制

- **Violated invariant:** I1、I3：复用既有 TUI 会话时，客户端应展示真实执行状态。
- **Evidence class:** reachable。
- **Producer and execution path:** Kettu 首次打开已有共享会话 → 适配器先登记会话 → HTTP 元数据返回前收到 busy → 适配器发送 started 并设置 announced → Kettu 此时尚未建立对应会话，忽略该事件 → 元数据返回后，Kettu 打开会话并读取待办 → `join()` 快速返回。
- **Source evidence:**
  - `packages/opencode/src/cli/kettu/server.ts:226–236`：返回会话元数据前执行 `feed.track(target)`。
  - `packages/opencode/src/cli/kettu/events.ts:224–239,423–438`：实时 busy 可以建立 Turn、发送 started 并设置 `announced=true`。
  - `events.ts:329–345,369–384`：后续显式读取进入 `join()`，已有 Turn 且 announced 为 true 时直接返回，不重新同步执行开始。
  - Kettu v0.1.105 `connection.ts:1344–1363`：等待 GET 返回之后才调用 `open()`，随后读取待办。
  - Kettu `connection.ts:2475–2479,2498–2501,2757–2777`：未知会话的事件被忽略；客户端的运行状态由 started 推进。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:99–101,134,141,146`，以及第 1144 行的 announced 定义。
- **Responsibility owner:** 根会话显式挂接时的执行状态同步。
- **Concrete behavioral consequence:** 服务端已经“发过 started”，客户端尚未具备消费它的会话对象。后续待办 GET 已证明根会话打开完成，但适配器不再补同步。daemon 持续运行，Kettu 的 `session.running` 仍为 false；初次连接也不会自动触发重连用的 `resync()`。
- **Pre-R1 baseline behavior on the same path:** 现场版本同样可能遗失早到的开始事件。该路径属于本次明确要求的既有 TUI 会话复用和运行状态展示，不能作为无关历史缺陷排除。
- **Round basis:** strict class：用户要求的运行状态展示仍可失败；本项不要求扩大到未注册子目标的历史授权。
- **Minimal correction direction:** 复用现有根会话显式读取路径同步真实执行状态，不再将“服务端已发送 started”直接当作首次挂接同步已经完成。

验证应将 started 的到达安排在 Kettu 完成元数据 GET、建立会话对象之前，再确认后续显式同步能够恢复 running；同时保持正常重连和待办句柄数量不变。

## Non-blocking findings

- **B-14 关闭。** `running` 与 `announced` 已分离，HTTP busy 不再直接冒充已发布开始。
- **B-15 关闭。** `join()` 在建立 Turn 前检查绑定、running 和 epoch，不再使用旧 raw busy 结果重新开启执行。`test/cli/kettu.test.ts:482–510` 已覆盖旧 busy 晚于真实 idle。
- 本轮新增状态仍位于批准的 `Events` 责任边界，没有引入新服务、SDK 或配置。
- 七个代码文件的实际 blob 与计划清单一致。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：未注册子目标的历史授权。** 保持原分类；B-16 只涉及已有根会话的运行状态同步，不要求恢复子授权盲推。
- Linux 实际运行、真实多端 GUI 重放继续保留为未验证事项。

## Rejected speculation

- 无需新增 ACK 接口、定时轮询、后台服务或磁盘缓存。
- 无需修改 Kettu、Pulse、模型档位或权限裁决。
- 当前没有发现工作区 `.bun-cache`。
- 并行 Agent 的 Session、模型连接和测试修改继续排除在本次任务之外。

## Requirement and traceability coverage

本轮为 **R6 第三次全范围实现审计**，重新覆盖全部任务文件、最终返工差异、生产者与消费者及测试。固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。

| 审计项 | 本轮结论 |
|---|---|
| SDK 复用、薄入口、代码位置 | 保持通过 |
| 待办单出口、终态清理、关闭身份与补撤回 | 保持已有实现 |
| B-12、B-13 | 保持关闭 |
| B-14、B-15 | 本轮关闭 |
| 既有根会话首次挂接的运行同步 | **B-16** |
| 范围、导出、缓存与并行工作区 | 未发现新增范围问题 |

## Primary-path and fallback verdict

继续保留现有单一接入路径。剩余修正应放在根会话挂接和执行状态同步边界，复用已经存在的显式读取时机，不扩大 Pending 或权限模块的职责。

## Code quality verdict

**尚不满足发布门禁。**

本轮核实了源码、测试及实际文件身份。验证命令的执行许可仍未确认，因此未独立复跑测试、类型检查、Guard 或构建；计划中的 63 pass 等记录尚未由本轮独立确认。

## Release verdict

**BLOCK — R6，第三次全范围实现审计。**

阻塞项：**B-16**。B-14、B-15 关闭。

已达到默认三轮实现审计上限。B-16 保留为 **Blocking / Open decision**；继续返工后的追加审计需要用户明确授权额外轮次。当前不能标记 `verified` 或进入提交阶段。

本轮未修改代码、计划、索引或 stash。剩余风险是首次打开已有会话时，后端正在执行，而客户端未恢复运行状态。

</details>

### Audit Limit and Open Decision

实现审计三轮用尽，R6 尚未 verified，禁止提交。B-16 已用隔离 SDK/handler 复现：metadata 返回前的 started 被客户端忽略，随后两类显式待办读取得到 root attach synchronization starts 0（期望 1），exit 1。该实验不修改生产或实际会话。需要用户明确授权追加实现审计轮次，才能继续返工并进行 full-scope 复审。此前最终 Guard 63 pass 与双端产物只证明已完成部分，不能替代此未通过的放行条件。

### Additional Implementation Audit Authorization

本会话 question 原文：
“目前还有一个已复现的首次挂接状态同步问题 B-16。你设定的三轮实现审计上限已到，是否授权继续修复，并追加最多两轮完整实现审计？仍只修改现有接入模块和测试，不改 Kettu、不部署正式程序。”

用户选择原文：“继续修复并追加审计 (Recommended)”。
该选项说明：“授权再加最多两轮完整实现审计，验证通过后再按原要求提交。”
之后用户继续指令：“继续”。

仅将本任务实现审计上限从三轮扩展到五轮；方案 R6、原始范围、完整审计标准、verified 与提交前置条件保持。
B-16 在既有根会话显式读取路径返工，之后按完整实际 diff 执行第 4 轮实现审计。
### Authorized Additional Rework: B-16

在用户明确授权的额外两轮范围内返工，完整范围仍为 R6：
- 元数据 GET 标记新的根会话显式挂接边界；这会重置该绑定的状态同步标记并推进 epoch，但保留真实执行事实、等待身份及审批记录。
- Events 将“已发出全局 started”和“已在显式挂接路径同步运行状态”分开。后续两类待办读取共用同一同步标记，若运行事实仍为 busy，仅补一次 started；重复读取不再重复宣布开始。未注册子目标的历史授权仍不主动推送。
- 同一次显式恢复重放未完成工具的真实输入；只移除 running/streaming 的投影记忆，保留 completed/error 对迟到待办的过滤。没有重跑工具或改变 daemon 状态。
- 新回归先得到首次同步 started 0（期望 1）；加入早到的 Read 工具后又检出缺失输入。最终恢复 started 1 和真实 filePath，后续并发读取不重复开始。加载原现场 server/events 同样失败，证明不是仅针对中间方案保留的断言。
- 独立隔离 SDK/handler 原始反馈输出由 root attach synchronization starts 0 改为 1。
- 当前单文件 **30 pass / 168 expect**；七文件完整 Guard 规则通过，静态依赖两文件 **64 pass**。两包 typecheck、TUI Goal 8 例、最终 Prettier 均通过。
- Windows/Linux 已再编译，Windows 隔离进程完整验收通过，Linux ELF64 x86-64 检查通过；工作区 .bun-cache 不存在，正式程序未替换。
- 等待授权期间并行 Agent 提交 395a83877d0；本任务七代码路径在固定基线到当前 HEAD 中仍无已提交差异。本任务未修改或暂存该并行提交。
- 原来三轮上限只按上文用户原文增加两轮，第 4 轮继续 full-scope 实现审计；不改变批准修订或验证放行标准。

|4|R6|yes|B-16 unresolved|B-12..15 closed、F-01、F-02|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 4 轮原文</summary>

## Blocking findings

**B-16 仍未完全解决。** 当前实现修复了挂接期间没有新状态事件的情况；显式同步读取期间再次收到 busy，仍可能跳过唯一的开始事件补发。

### B-16 显式挂接同步被同一次执行的 busy 更新中止

- **Violated invariant:** I1、I3：打开已有共享会话后，应显示真实运行状态。
- **Evidence class:** reachable。
- **Producer and execution path:**
  1. 元数据返回前的 started 被 Kettu 忽略，适配器保留 `announced=true、synced=false`。
  2. Kettu 完成打开，权限和表单 GET 并发进入 `join()`，各自记录 epoch 并读取历史。
  3. 同一次执行进入下一 provider step，daemon 再次发布 busy。
  4. 该 busy 推进 epoch，但因 `announced=true` 不补发 started。
  5. 两个 `join()` 均因 epoch 变化退出，随后 GET 正常返回；没有剩余路径补同步。
- **Source evidence:**
  - `packages/opencode/src/session/prompt.ts:1878–1879`：循环的每个 provider step 都发布 busy。
  - `packages/opencode/src/cli/kettu/events.ts:224–239,450–465`：重复 busy 不发布 started，但仍推进 epoch。
  - `events.ts:384–397,409–413`：epoch 变化会直接退出；补同步位于检查之后。
  - `events.ts:344–360`：`join()` 退出后仍继续读取列表并正常返回。
  - Kettu `connection.ts:1344–1363,2475–2501,2757–2777`：首次打开完成后读取待办，运行状态由 started 推进。
- **Canonical-plan evidence:** `docs/plans/kettu-server.md:134,141,146`，以及第 1474–1478 行的 B-16 返工规格。
- **Responsibility owner:** `Events` 的根会话显式挂接同步。
- **Concrete behavioral consequence:** daemon 仍在执行，两个恢复 GET 均成功，Kettu 却仍未收到可消费的 started，`session.running` 保持 false。后续普通步骤事件也不会替代该生命周期同步。
- **Pre-R1 baseline behavior on the same path:** 现场已有早到开始事件被忽略后无法恢复的缺口。本次明确要求修复已有 TUI 会话的运行展示；当前返工只解决了其中没有并发 busy 的时序。
- **Round basis:** unresolved prior。
- **Minimal correction direction:** 将历史快照失效与根会话当前运行状态同步分开处理，正常 busy 推进不得丢弃已经发起的唯一挂接同步机会。

当前 `test/cli/kettu.test.ts:482–538` 将 busy 放在恢复 GET 之前。需要把两个历史读取同时挂起，在其间发送同一次执行的 busy，再释放读取，验证最终仍补发一次 started，且不重复建卡或执行工具。

## Non-blocking findings

- 元数据 GET 建立显式挂接边界、保留等待身份、重新投影未完成工具输入的方向符合 B-16 的责任边界。
- B-12 至 B-15 保持关闭。
- 新增 `synced` 状态对应真实交付缺口，未扩展到配置、SDK 或后台服务。
- 七个代码文件的 blob 与计划清单一致，TUI 清单仍只有一条纯函数导出。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：未注册子目标的历史授权。** 保持原分类，不主动盲推。
- Linux 实际运行及真实多端 GUI 重放继续保留为未验证事项。

## Rejected speculation

- 不要求新增 ACK 协议、定时器、轮询或磁盘缓存。
- 不要求修改 Kettu、Pulse、模型或权限裁决。
- 本项使用的是 daemon 已存在的重复 busy 生产路径，不依赖异常输入。
- 当前未发现工作区 `.bun-cache`，无需扩大清理范围。
- 并行提交的后台压缩等修改不纳入本任务交付。

## Requirement and traceability coverage

本轮按新增授权执行**第四次全范围实现审计**，追加上限保持为两轮，原始要求和 R6 标准不变。

已复核完整任务文件、实际 diff、批准规格、消费者及最新生产路径。固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`；当前 HEAD 为 `395a83877d0ff84f43e0dec8dd762efaa4743803`。

| 审计项 | 结论 |
|---|---|
| SDK 复用、薄入口、代码位置 | 保持通过 |
| 待办单出口、终态清理、关闭身份与补撤回 | 保持已有实现 |
| B-12 至 B-15 | 保持关闭 |
| B-16 根会话首次同步 | **部分修复，仍阻塞** |
| 未完成工具输入恢复 | 已有对应实现和回归 |
| 范围、导出、缓存及并行工作区 | 未发现新增范围问题 |

## Primary-path and fallback verdict

现有架构和单一 SDK 主路径保持不变。

剩余修正应集中于 `join()` 的同步责任：历史读取可以因版本过期而放弃，当前根会话的运行同步仍须完成。无需扩大 Pending、增加替代通道或重设计整个适配层。

## Code quality verdict

**尚不满足发布门禁。**

本轮已完成只读源码、测试及文件身份核对。验证命令的执行许可尚未确认，因此未独立复跑测试、Guard、类型检查、构建或隔离进程脚本；计划中的通过数字仍待独立核验。

## Release verdict

**BLOCK — R6，第四次全范围实现审计。**

唯一阻塞项：**B-16，保留原编号与分类。**

追加授权还剩一次完整实现审计。当前不能标记 `verified` 或进入提交阶段。

本轮未修改代码、计划、索引或 stash。剩余风险是恢复 GET 遇到正常 busy 推进时，已有运行会话仍漏掉开始状态同步。

</details>

### User-Requested Manifest Isolation

新增用户原文：
“其中我请问一点，当前我发现这个主要是你的这个packages.json会有点影响我其他Agent在进行一些一定的操作。那我请问你现在即使不需，就是把这个package.json去暂存起来，就是说错了，去stash起来的话，会影响你的其他的一些验证等操作吗？如果不影响的话，请你自行进行stash。在你必要的最终完成任务接近或者接近完成任务的时候，你再把它弄回来。也就是说，你完成所有的内容，直到最后一步真的需要这个东西，你再把它弄回来。因为这个确实对我的其他的Agent影响较大，每一个Agent进行Commit的时候，他都会说你的这个东西导致他们不能去弄。所以每一次我都需要把你停下来，然后再怎么怎么样。所以我看看你能不能自己去收敛一下，避免把这个东西去让它长久的影响我们工作区的其他Agent的工作。”
“然后你需要继续完成相应的任务。”

该清单的一行导出是源代码的真实依赖，单独移走会产生 TS2307；因此将清单与依赖它的本任务六个新增 TS 文件一起定向隔离，保留本文、已有 dist 和日用 daemon。
执行 git stash push --keep-index --include-untracked，pathspec 仅本任务七个代码路径，创建：
`d54616f37d885409c425ef5e5b5b9bd9bd80087b`，说明 Kettu: isolate manifest until final validation。

Git 在保存并清理完成后，因 --keep-index 的未跟踪路径组合返回 pathspec 错误 128，未重复创建 stash。
随后确认：六个新增文件均已离开工作区，清单没有 diff；六个 blob 与隔离前逐项相同，清单 blob 为 `8d817f5ce8fbe07f0773c489241583411405b651`。
其他 Agent 的暂存树前后均为 `2d2f606c5fd8e38a021066c5ff9ea7074f802036`，其 11 个暂存路径保持，不回退、不提交。
隔离状态下 opencode 与 TUI 两包 `bun typecheck` 均 exit 0，没有残留缺失导入。

该 stash 的 index parent 含当时其他 Agent 的暂存快照，因此最终禁止全量 apply/pop：
只在最后需要标准验证时恢复本任务六个新增路径，并从当前清单定向补回单行导出，保留其他人的新改动和暂存状态。
恢复后以隔离前 blob 逐项核对，再运行全部最终门禁、双端构建和剩余的一轮完整实现审计；未放行前不提交。
### Last Authorized Rework and Scoped Restoration

第 4 轮保留的 B-16 已通过主路径分离处理：
- 权威状态读到 running 后，在显式读取路径立即建立当前 Turn 并同步 started。该步骤完成后才读取用于恢复工具的最近历史，历史 epoch 失效只放弃历史投影，不撤销已经完成的运行同步。
- Turn 单独记录历史恢复完成状态，防止状态已同步、历史读取失败时被快速返回永久跳过。历史读取仍传播真实失败，后续显式读取可以恢复工具输入；不增加自动重试或替代成功。
- 新回归让两类 GET 并发发起、历史读取挂起，在其中送达同一次执行的下一条 busy，再释放读取。返工前 started 为 0，返工后为 1。基线加载原 server/events 同样由目标断言失败；等待屏障接受“读历史”或“同步已返回”，避免基线不读历史时退化成超时。
- 额外隔离实际 SDK/handler 检查：第一次历史请求返回 500，失败正常上报；再次显式读取恢复真实 Read 输入，执行开始只有一次，输出 PASS: failed history read propagates; explicit retry restores tool input without duplicating execution。
- 本轮最终单文件 31 pass / 170 expect。恢复后完整七文件 Guard 规则通过，静态依赖两文件 **65 pass**；opencode 和 TUI 两包 typecheck、TUI Goal 8 例和全部 TS Prettier 检查通过。
- 最终 Windows 与 Linux 均已重新编译；Windows 隔离进程验收再次通过，Linux ELF x86-64 验证通过；.bun-cache 未在工作区重建。正式程序未替换。

按新增用户指令，之前先隔离清单和全部依赖源码，完成不依赖它们的材料及两包正常类型检查后，才在最后标准验证阶段恢复：
- 六个新增路径只从 `d54616f37d885409c425ef5e5b5b9bd9bd80087b^3` 定向恢复；清单只补回导出一行，没有全量 apply/pop。
- 恢复后七文件 blob 与隔离前逐项完全相同。其他 Agent 的 index tree 在隔离前、隔离后、恢复前、恢复后和最终 Gate 后均为 `2d2f606c5fd8e38a021066c5ff9ea7074f802036`；其暂存和随后新增的未暂存文档内容均未回退。
- 当前交付只恢复了本任务路径，其他 Agent 的 11 个暂存路径不纳入本任务提交。
- 继续按用户追加授权执行第 5 轮完整实现审计；放行和提交条件不变。该轮未通过时不得 verified 或提交。


|5|R6|yes|No blocking findings; mechanical evidence pending|F-01、F-02、Linux/GUI unverifiable|BLOCK|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 5 轮原文（机械核验前）</summary>

## Blocking findings

No blocking findings.

**B-16 已关闭，完整源码复审未发现新的阻塞缺陷。最终放行仍需完成机械验证结果核验。**

当前 `events.ts:385–417` 已先同步真实运行状态，再读取历史；历史 epoch 失效只放弃历史投影，不会撤销或跳过 started。`test/cli/kettu.test.ts:539–570` 覆盖了上一轮的“两类 GET 并发、历史挂起、期间再次 busy”路径。

新增的 `restored` 标记也保留了历史读取失败后的显式恢复机会，未增加自动重试或替代成功路径。

## Non-blocking findings

- B-12 至 B-16 均关闭，未发现回归。
- `pending.ts:68–73` 只清除未完成工具的投影记忆，保留终态过滤，符合既定恢复责任。
- 本轮变更仍在 R6 的接入模块和测试范围内，没有新增 SDK、配置或后台服务。

**清单隔离与恢复已核对：**

- stash `d54616f37d885409c425ef5e5b5b9bd9bd80087b^3` 只包含本任务六个新增源码及测试文件。
- 当前六个文件的 blob 与该快照逐项一致。
- 当前 index 与 stash 的 index parent 均对应树 `2d2f606c5fd8e38a021066c5ff9ea7074f802036`，未发现其他 Agent 的暂存内容被改变。
- `packages/tui/package.json` 当前仅恢复批准的单行导出。该导出是 `server.ts` 的真实跨包依赖，保留到最终验证阶段有明确用途。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：未注册子目标的历史授权。** 保持原分类。
- Linux 实际运行、真实多端 GUI 重放继续列为未验证事项。

## Rejected speculation

- 无需继续增加状态管理层、确认协议、定时器或轮询。
- 无需修改 Kettu、Pulse、模型或权限裁决。
- 当前未发现工作区 `.bun-cache`。
- 其他 Agent 的暂存文件和未暂存文档不纳入本任务提交。

## Requirement and traceability coverage

本轮为用户授权范围内的**第五次全范围实现审计**，覆盖完整任务 diff、最终返工、相关生产者和消费者、测试及新增的清单隔离要求。

| 要求 | 源码与证据映射结论 |
|---|---|
| 复用 SDK、薄入口、合理目录 | 通过 |
| 待办去重、终态清理和补撤回 | 通过 |
| 首次挂接及并发 busy 状态同步 | B-16 关闭 |
| 历史失败传播与显式恢复 | 通过 |
| 删除仅释放客户端绑定 | 通过 |
| 清单定向隔离、恢复及 index 保护 | 已由 Git 对象核对 |
| 测试、类型、Guard、构建执行结果 | **待独立核验** |

固定基线仍为 `c24f44d870a697231714f4e7457e8f7fbb6f1604`。当前主要源码身份为：

- `events.ts`：`7d875225b6daa1fa4b80ce9ef58cb105413ac8b1`
- `pending.ts`：`266b11b2e0150ee0471972b39a80822a232a5da7`
- `kettu.test.ts`：`d5e6c0b46ab59c0e839b33ba15e8dfb3d79cebc5`

## Primary-path and fallback verdict

**源码层面通过。**

现有 SDK 接入主路径保持单一。运行同步、历史恢复和待办身份各有明确责任；未增加隐藏降级、审批重演或失败后替代成功。

## Code quality verdict

**源码审查通过，机械验证门禁待完成。**

计划记录了 31 项单文件测试、65 项 Guard 选测、类型检查、格式检查和构建结果，但本轮尚未取得对应原始执行输出，也未收到独立复跑命令的明确许可。

按工程策略第 574–577 行，这些结果需核实后才能用于发布，不能直接把计划中的通过数字作为已验证事实。

## Release verdict

**BLOCK — R6，第五轮实现审计；代码阻塞已清除，执行结果核验尚未完成。**

当前剩余工作仅是补齐与上述代码对象对应的原始红绿测试、Guard、类型检查、格式检查及构建／隔离进程验收输出，或明确授权本审计复跑相应验证。**当前不要求继续修改实现代码。**

在该门禁完成前，保持 `implementation-audit-required`，不标记 `verified`，不提交。

本轮仅执行只读审计，未修改代码、计划、索引或 stash。

</details>

### Round 5 Mechanical Evidence Supplement

原始执行输出已从本会话已完成的工具调用逐项保留到 `D:/Temp/opencode/kettu-r6-verification.json`。该外部文件包含固定基线、七文件 Git blob、原始红测、最终 31 例单文件、65 例 Guard、两包类型检查、格式检查、双端产物、Windows 隔离进程验收及 ELF 结果对象，未把原始失败改写成成功。

`.git/guard/logs/规则检查-本会话-7-个文件-1.log` 仍是较早失败调用的历史日志，保留原样；最终成功调用的完整 Gate stdout 位于上述归档的 `final seven-file Guard` 项。此处只补交第 5 轮要求的机械执行证据，不改变 R6、源码、测试、完整审计范围或轮次上限。

原始验证授权继续有效：用户要求“我希望你的修改内容满足GUARD”“你可以自己去看，自己去检查测试分析都 OK”，以及“OK，请你进行相应的调整以及修改与处理以及测试”。审计方可按批准计划独立执行包内测试、类型、格式、Guard 和隔离构建验收；不修改源码、计划、索引、stash、正式二进制或远端服务。若复跑构建，Linux 构建工作目录使用 `D:/Temp/opencode`。

补交时该轮 Release verdict 尚未完成，状态保持 `implementation-audit-required`，尚未提交。最终判定见下文。

|5 (机械续核)|R6|yes|No blocking findings|N-09、F-01、F-02、Linux/GUI unverifiable|APPROVE|ses_d56100057ffeSO8QfCOrmsOaTH|

<details><summary>实现审计第 5 轮最终判定原文</summary>

## Blocking findings

No blocking findings.

**R6 当前实现通过独立审计。** 同一第五轮的机械核验已完成，B-16 和执行证据缺口均已关闭。

## Non-blocking findings

### N-09 一次 Guard 选测超时，保持原设置复跑后通过

首次完整 Guard 的规则检查通过，选测结果为 **64 pass、1 timeout**。超时用例是既有的：

`session HttpApi > keeps foreground Task execution and abort on the persisted Session owner`

随后保持原有 30 秒超时和全部断言：

- 聚焦复跑：**1 pass**，约 11.83 秒。
- 完整七文件 Guard 重跑：**65 pass，退出成功**。

未修改代码或降低门槛。首次失败及其日志予以保留；本轮未确定该次超时的根因。

## Follow-up

- **F-01：私有 MCP 动态挂载。** 保持原分类。
- **F-02：未注册子目标的历史授权。** 保持原分类。
- Linux 完成独立交叉编译及 ELF 检查，尚未在 Linux 主机执行。
- 真实多端 Kettu/Pulse GUI 历史场景未实机重放。
- TUI 全量测试按仓库 Guard 规则留给 preflight，本地完成了类型检查和相关 Goal 解析测试。

## Rejected speculation

- 无需继续增加 SDK、后台服务、确认协议、轮询或缓存。
- 无需调整 Kettu、Pulse、模型或权限裁决。
- 本轮没有发现新的生产代码阻塞，不要求继续返工。

## Requirement and traceability coverage

本轮继续完成**同一第五轮实现审计**，没有开启新一轮，也没有缩小原始范围。

| 核验项目 | 独立结果 |
|---|---|
| Kettu HTTP/SSE 完整回归 | **31 pass，170 assertions** |
| B-16 原始行为敏感性 | 冻结原实现 **按目标断言失败**；当前源码通过 |
| OpenCode、TUI 类型检查 | 两包均通过 |
| TUI Goal 解析 | **8 pass，26 assertions** |
| 六个 TypeScript 文件格式检查 | 通过 |
| 七文件 Guard | 规则通过；最终完整选测 **65 pass** |
| Windows 独立构建及版本 | 通过，`2.3.2+kettu` |
| Windows 隔离进程验收 | 握手、鉴权、口令隔离、SDK 转发、EOF、后端存活及 CLI 透传均通过 |
| Linux 独立构建 | 通过，ELF64 x86-64 |
| 目标 diff 空白检查 | 通过 |
| 源码、index 和工作区保护 | 核验前后保持一致 |

清单隔离要求也已核对：

- 六个新增文件与定向 stash 快照的 blob 一致。
- `packages/tui/package.json` 仅恢复批准的单行导出。
- 其他 Agent 的 index 仍与保存的树 `2d2f606c5fd8e38a021066c5ff9ea7074f802036` 一致。
- 仓库根目录和 `packages/opencode` 均未发现 `.bun-cache`。

## Primary-path and fallback verdict

**通过。**

保持唯一主路径：

```text
Kettu Server
    → 独立 CLI 入口
    → 现有 OpenCode SDK
    → 共享 daemon
```

运行状态同步、历史恢复和待办身份职责明确。未新增隐藏降级、审批重演、自动替代成功路径或额外 SDK。

## Code quality verdict

**通过当前阶段的质量门禁。**

已核对原始验证归档，并独立复跑关键检查。构建输出仅位于外部临时目录；源码、计划、索引、stash、正式程序和远端服务均未修改。

## Release verdict

**APPROVE — R6，同一第五轮全范围实现审计完成。**

本结论绑定：

- 固定基线：`c24f44d870a697231714f4e7457e8f7fbb6f1604`
- 计划审计时 blob：`0d19334f904c55dfd4708fc8cf15941fce6d95df`
- 当前七个代码文件：与 `D:/Temp/opencode/kettu-r6-verification.json` 的 `sourceObjects` 逐项一致，核验前后未变化。

主会话可以原样记录本判定并按流程进入 `verified`，之后再核实提交授权、目标路径、索引与 hook 前置条件，按原要求仅提交本任务文件。

本审计未创建提交、未推送、未部署正式程序。

</details>

### Verified Outcome

R6 同一第五轮完整实现审计及机械核验已放行。当前七代码文件与该轮 sourceObjects 逐项一致；本次仅记录最终判定和 verified 状态，不改变源码、测试、批准范围或审计轮次。

N-09 保留：一次既有 Task/abort 测试在 30 秒超时后，保持原设置和断言聚焦复跑及完整 Guard 均通过，首次失败日志保留，根因未定。F-01、F-02、Ubuntu 实机执行、真实多端 GUI 重放及 TUI 全量 preflight 继续按审计分类记录。

按用户 §1 的 verified-implementation-and-commit 授权，下一步只提交本任务八个路径。其他 Agent 的 11 个 staged 路径及未暂存文档维持原状；正式二进制与远端服务不替换。
