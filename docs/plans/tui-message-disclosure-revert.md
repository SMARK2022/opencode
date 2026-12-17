# Canonical Implementation Plan: TUI 消息折叠与模型消息撤回

> Status: verified
>
> Revision: R5
>
> Approved revision: R5
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原话（§1，按时间顺序）与 active GOAL generation 1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

唯一实施规格。固定实施前 HEAD：b8eeb4eaad3ac87e63dceea0be89aba30f5292cd。从此基线覆盖全部目标；不把对话推论、旧计划或审计当作授权。

## 1. Verbatim Requirement

> 下面类似的，我希望额外有，看能不能有一个操作，就是让对应的用户发的消息，他有的时候用户发的消息会很长，很长，很长，很长，所以想看一看能不能把用户就发这种非常长的长消息，看一看有没有什么方式能够以一个更好的交互方式进行一个折叠。当然你也可以看到当前用户发的消息，他点一下，就会弹出来对应的这个 message action，然后点击左键右键都会弹出来这个东西，所以你看一看有没有什么方法能够有效地去处理。按照我的理解，呃，每一个消息右键应该是能够进行一些这种额外的菜单处理，所以你可以看一下，要不然我们把这个对应的左键去改成一个这个展开或者收缩逻辑，然后默认情况下，这样就会很好，就是任何的这种交互你去点右键就 OK 了。你觉得呢？Inspect only，Read only。然后我如果这能实现的话，我甚至还希望进行一个操作，就是按理来讲，它当前右键 Shell 命令，右键 Shell 的这个工具，它会显示这个工具 Return to Model 的这个行为。当然这个没有什么问题。我想的是说还能不能有一个操作，就是比如用户点了一下模型的一个消息，那这个消息具体怎么判定呢？我觉得是这样的，就是他点了这个消息承载框的这个空余部分。就比如说，这个按理来讲消息不是一个大容器吗，大容器里面可能有这个 reasoning 部分，就是 thinking 部分，还有这个工具调用部分，但是他可能点中间一个小空隙，反而或者说点了一些这个思考等等一些部分。思考我不知道右键有没有触发机制，但是我想就是说能点击一下右键，然后能选择把这条消息标为隐藏的这么一个机制。
>
> 呃，我觉得是这样的，用户的消息行可能很重要，所以我觉得用户的消息行，要不然我们最多去显示20行，或者15行，然后超过17行会触发。注意我说这个 hidden，hidden 不是这个意思，哦哦，OK。对，确实，hidden 就是说那个直接把它做成 hidden 字段，就去发那个相应内容。我觉得就是说应该去做这个，相当于我人为去编辑模型的这个上下文。请注意一点，我要的就是说它影响上下文，然后同时确实可以去做那个点击 click to reveal 的那个操作，所以你可以看一下。
>
> 这个修改起来大概要多少个文件呢？就是如上我所说的这些内容。
>
> 为什么大概要修改这么多呢？隐藏消息读取啊什么这些东西直接去复用不行吗？按照我的理解，我们当前不是有这种 rewind，也就是撤回消息的这种操作，以及相应的撤回的这种操作吗？为什么要修改这么多，难道不能直接去做复用吗？像是 Session 服务、HTTP API这种东西难道不能直接去做复用吗？当然，如果当前逻辑指的是它直接是把当前消息及之后的所有消息都进行一个撤回，那我也允许啊。就比如说它就是按照当前怎么自然，就是当前撤回的逻辑怎么自然怎么来呗，就是右键直接去把这一条直接到以后的去撤回，这都没有问题，或者说当前消息撤回都没有问题。什么 SDK 自动生成，按照我的理解应该不至于这么多吧？按照我的理解直接去修改 TUI 消息交互还有对应的 schema，排除，不需要去增加原因，不需要去增加这个东西。然后像是什么最多是 Session 或者说哪个地方去做一个什么指示撤回啊这么一些操作不就 OK 了吗？甚至我感觉我们只需要在 TUI 上做个操作不就行了吗？然后主要是用就是展示那一块TUI上可能做一点处理。
>
> 按照我的理解，你想你想回退文件就回退，不想回退就不回退，你看哪个不用改代码就怎么用。
>
> 那我有个问题，他如果要去撤回的话，他是以什么形式去撤回的？按照我的理解，当前的这个快照保存逻辑不就是两个用户消息之间去进行保存吗？那假如说我撤回到中间，那到底是撤回一半呢，还是说直接整个快照就撤没了。
>
> OK，没有问题。但我们依然，但是这个东西可能实现起来就更复杂一点，所以目前我们准备去启用相应的 workflow 模式，那你可以当前按照现在的逻辑流程，我们已经讨论过的逻辑内容去进行相应的处理操作。- **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

> 以下为首次送审后用户补充（同会话）：
> 我觉得你可以给我说一下，你准备把这个用户消息展开收缩这个逻辑，卡片显示成什么样子，是显示成我们类似于 reasoning那部分的样子，还是说显示成一个工具卡片这个 click to expand这种格式，还是说怎么样。
>
> 可以的话适当简单字符画一下。
>
> 注意一点，你不需要去考虑撤回等等这个恢复不恢复的逻辑。这个确实你有的时候无法避免，但这个本身不是我们这个卡片需要考虑的事情。那个逻辑应当交给后面，它是一个已知风险，但并不是我们所引入的风险。而且要注意一点哦，不过纯文本回复确实这个东西可以去调整，调整到对应的逻辑里面，就是任何情况下这个纯文本的一个回复都不会触发对应的一个这个这个筛选的一个回复。

本轮以 GOAL 启用 workflow 取代调查期的只读要求。终态 verified-implementation-and-commit。按用户后续许可选原生 Revert 整条含后续，文件语义完全从现有服务；仅在原生暂撤期支持原位只读查看。用户正文选择 15/17。保留已讨论的用户复制、专属动作、选区、撤回提示与 Redo。

验证界面：已讨论并获准的真实 Session 点击、可见帧和 SDK 请求/同步回包覆盖 TUI；隔离 SessionRevert + 临时 Git 实验验证同一用户轮内文件边界，无线上数据、已有同轮服务能力仅作实验；新暴露的纯文本安全缺陷另有真实 Git 红绿用例。

## 2. Explicit Non-Goals

除空文件范围不创建文件恢复点外不改服务；不修改SDK、Schema、权限、配置、生成物、快照引擎、全局剪贴板、压缩、导出、工作区或先前工具卡片提交。不开辟单条挖空/保留后续消息、永久查看已清理记录、独立恢复、文件回退开关、自动终止运行或重发。与“从此条起撤回”不相容的最初设想已被用户明确放宽。普通折叠与暂撤查看仅改展示，影响模型上下文的操作只走真实 Revert。

## 3. Repository Context

|来源|约束|
|---|---|
|AGENTS.md；packages/opencode/{,test/}AGENTS.md|Bun 包内测试、typecheck；无 any/强转或重造算法；隔离实验用临时实例。docs 与 TUI 无更近 AGENTS。|
|CONTEXT.md:255–282,333–355；docs/adr/README.md、0001|Session 由消息与 Part 组成，Snapshot 经 Patch 回退文件。唯一 ADR 涉及分诊。|
|.opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md、first-principles-planning、tdd/tests/mocking；GOAL|方案先审、批准修订后垂直红绿、单一主路径、独立实现审计后限定提交。|

## 4. Files and Evidence Read

下文 T=packages/tui，O=packages/opencode，I=T/src/routes/session/index.tsx，D=同目录 dialog-message.tsx，S=T/test/cli/cmd/tui/session-message-render.test.tsx，G=T/test/routes/session/goal-continuation-card.test.tsx。位置基于固定 HEAD。

|证据|用途|类别|
|---|---|---|
|I:253,388–418,574–938,1209–1275,1499–1531,1749–1956,2043–2451,2462–2533,2898–3022,3197,3387,3494；同目录 layout.ts、goal-continuation.ts、dialog-timeline.tsx、D|根、布局、选区、交互状态、菜单两个入口、子级动作、原生撤回/Redo|reachable|
|T/src/util/{collapse-tool-output,selection}.ts，app.tsx:1229，ui/{dialog,dialog-confirm,dialog-select,toast}.tsx，context/{sdk,sync}.tsx:1037–1100；node_modules/@opentui/core/{index-b5dpwnes.js:1258,9299–9332,renderer.d.ts,Renderable.d.ts}|按键、选区复制、冒泡、真实换行测量、弹窗替换及错误反馈、同步|reachable|
|packages/sdk/js/src/v2/gen/sdk.gen.ts:4600,4641，O/src/server/routes/instance/httpapi/{groups,handlers}/session.ts，O/src/session/{session.ts:857,revert.ts:43–248,prompt.ts:1534,message-v2.ts:599,1013,1452,processor.ts:365,937}，O/src/snapshot/index.ts:394–439|传参、服务忙拒绝、顺序、文件与上下文边界|reachable|
|T、O 的 package.json、bunfig.toml，S:75–141,189–251，test/cli/cmd/tui/sync-fixture.tsx，G:132–169；T/test/{routes/session/{auto-review-render,dialog-message-fork-capture,block-tool-collapse},cli/tui/inline-tool-wrap-snapshot}.test.tsx；O/test/session/revert-compact.test.ts:26–149,958；script/guard/gate.ts:453|真实头部组件、已有测试依赖、案例及命令|contracted|
|§18 临时 OpenTUI 与 Git 探针、基线回归|当前帧、操作和快照边界|observed|
|script/guard/{syntax.ts:447–457,shape.ts:44–96}、node_modules/@opentui/core/renderer.d.ts:142,165；首次 stop 输出|模块可变状态与复杂度硬门禁；鼠标事件公开字段 number，按钮常量为枚举|observed|
|T/src/component/{prompt/index.tsx:151,679–728,dialog-session-list.tsx:657}、app.tsx:396,1253、context/prompt.tsx、prompt/history.tsx、component/prompt/index.tsx:797–871,1635，T/src/context/route.tsx|Prompt 暂存跨 Session 重挂载，普通新输入不会经撤回回填入口|reachable|
|O/test/session/prompt.test.ts:1792–1831、O/src/session/{processor.ts:1265,message-v2.ts:575,session.ts:157}、packages/schema/src/revert.ts:24、O/test/session/revert-compact.test.ts:1232、T/src/component/prompt/index.tsx:679–695|空 Part 中断、旧空路径合同、输入回填与清理|reachable|

## 5. Current Behavior

Session.For → message.id → UserMessage 全文 + 独立附件/徽章等；不分按钮的 up → Session 选区检查 → D（普通四项、Goal 仅撤回），Timeline 另传用户 ID。AssistantMessage 的根框按 message.id 包含内部空行、reasoning、正文、工具及 footer，外部 margin 不属于消息。根不处理右键，ReasoningRun/InlineTool 未区分按钮；审查行优先导航且停止冒泡；BlockTool 只对专有右键消费（完成 Shell 切换模型输出），其他右键可冒泡。选择复制有正常 up 及禁自动复制时右键 down 清空选区两种时序。

/session/:id/revert → 忙拒绝或 SessionRevert 以 messageID（无 partID）包含式读取有 Part 的目标起至末尾，按持久时间顺序，处理符合归属的 Patch，记录 session.revert；TUI session.updated → 按本地顺序隐藏后缀，缺失边界保守隐藏。Redo 朝下一用户边界前进或 unrevert；下次 prompt 先 cleanup，含边界的后缀变成 hidden:undo、移除 TUI 数据、Provider 过滤。已有已清理历史不可由 TUI 重新获取。普通 /undo 从用户消息开始并回填输入，不等于本次按模型 ID 调用。

## 6. Supported Input Domain and Reachability

|输入|生产者|上游保证|可达链|owner|分类|
|---|---|---|---|---|---|
|换行长文本、Goal、附件和排队|同步 Part、goalContinuation|按既有筛选得到 content，终端宽度随侧栏/滚动条变化|用户根与驻留正文|I|observed|
|左右键、拖选、复制|OpenTUI|子先父后，按键及选区可读；父级复制可能已清选区|工具/思考→消息→会话→App|I、原专属处理器|reachable|
|同轮多个有 Part 的模型消息、仅工具无文本、无 Part 但有中断 footer|processor|独立 ID，父用户相同；role 来自 SDK|根→D→SDK|I/D|reachable|
|已撤、重做、错误、会话中断|Session 服务与事件|服务已串行保护、分页可能缺边界，TUI 无新信任入口|session.updated、message.updated、拒绝响应→视图|既有服务、I/D|reachable|

## 7. Required Invariants

|ID|行为|证据|既有测试|
|---|---|---|---|
|U|≤17 视觉行全显，>17 默认前15；只折正文，左键切换、短消息不操作、原文不截断，滚动不吞首行，重排与驻留保持选择|§1、layout、§18|S resize/释放，inline-tool-wrap-snapshot 窄屏|
|M|用户右键保留原菜单和 Goal 子集；模型消息含空白/思考/普通工具右键针对本条；选区、左键、Shell/审查专属优先|§1、I、App|G，auto-review-render，S shell/selection|
|A|模型仅 Revert，明确范围、仅目标 ID，后端拒绝或未建立目标边界有反馈；不回填、不清用户草稿|§1、SDK、文件副作用|dialog-message-fork-capture；§18|
|R|撤回按后缀影响上下文；提示准确；暂撤时查看不恢复，恢复交原 Redo，清理后消失|§1、revert.ts|auto-review-render chronology、§18|
|F|新建纯文本等无可回退文件的后缀仍能撤消息、不启动文件恢复；实际有文件的后缀行为不变|用户补充、实测|revert-compact 部分覆盖|

## 8. First Divergence and Root Cause

|约束|首次分歧及后果|责任|证据|
|---|---|---|---|
|U/M|用户正文无收放，up 丢按钮→两键同菜单；模型无根入口，子组件先执行其他动作|I UserMessage、AssistantMessage 和既有子处理器|§18 首行/按键；I:2119,2357,2511,3197|
|A|菜单对 Goal 以外默认用户操作及回填，无法直接给助手使用|D|D:46–148|
|A|revert 依赖目标 Part，空消息原样成功返回；redo 末跳无条件清输入（助手从未回填）|D、I|revert.ts:64–86、I:1267|
|F|空 revertedFiles 仍 track 并保存 snapshot → 无 paths 被解释为旧版整目录 → 后续写入丢失|SessionRevert 新恢复点生产处|§18 第二个 Git 案例|
|R|仅统计用户会给纯助手后缀报 0，边界卡仅支持恢复|I:1759,1860|auto-review-render 与服务探针|

新交互功能，不涉及旧工具卡片故障修复。测量点为实际消息根高度、点击后菜单、服务返回边界及文件内容；下游 SDK 已有能力。

## 9. Responsibility and Seam

|关注|owner|接口|归属|其他层|
|---|---|---|---|---|
|可视行、手势、暂撤查看|I|每消息根+会话交互状态|拥有实际宽度、ID 与事件顺序|传输层不持 UI 状态|
|菜单与选择结果|D|现有 DialogSelect + SDK|拥有角色、选项和副作用|消息组件不复制 SDK 逻辑|
|输入回填生命周期|T/src/context/prompt.tsx|持有当下 PromptRef、跨页面有效|同一应用内关联原始回填|Session 组件负责判断角色和发起动作，不承担模块状态|
|快照与历史|SessionRevert|现有 revert/unrevert|服务独占|TUI 不写 hidden 或计算文件|
|文件集为空|O/src/session/revert.ts|决定是否创建恢复点|持有过滤后的实际集合|卡片不能通过正文或 tool 名字判断|

## 10. Single Approved Primary-Path Design

1. U：UserMessage 在 mounted 正文使用 withToolRows、renderer.widthMethod 和用户实际宽度（ctx.width + 1：用户左内距 2，公共正文 3；按现有宽度最小一列），word 换行测量，随 content/宽度重算。用会话 useInteraction 按用户消息 ID 留存展开意愿。仅 >17 时在正文后、附件前使用原卡片灰色提示 Click to expand/collapse，折叠外框裁到 15，内部 text 保持自然高度 flexShrink=0。继续使用原正文、metadata、冻结高度、导航和 Session 销毁逻辑；不套用 Tool 的字符上限。
2. M：用户消息根左键限长文，右键走原 subtype 回调；模型根只接未消费右键，使用 Session 的 dialog.replace 挂载同一 D，传真实 sessionID/messageID，助手不传 setPrompt/submit。可共用一个 Session 打开函数，保留 Timeline。现有取选区优先，Session 在右键按下记录当次有选区，覆盖 App 在 down 即复制并清空后 up 误开菜单，下一次按下重新取值。ReasoningRun 与 InlineTool 的一般动作仅左键（review 行原有优先保留）；BlockTool 专属右键已有 stopPropagation，其他右键到最近消息。消息间外部空白不猜归属。
3. A：D 依消息 role 决定菜单。普通用户四项（含现有 Copy）、Goal 仅 Revert、模型仅 Revert，不扩展复制能力。保持原用户回填、Timeline、Retry/Fork。共享同一 Revert handler，模型选择后用 DialogConfirm.show 明示包含此条及后续和文件变更，取消/关闭不提交，先取准目标会话及消息身份。确认只调用既有 SDK session.revert({sessionID,messageID})，throwOnError + toast；助手响应若 data.revert?.messageID 与请求不同，提示未能撤回（空 Part 可触发），不伪造成功、不自动 abort。沿原同步展示，不用模型文本回填，不在异步后关闭其他对话框。
4. R：按现有 revertMessageIndex，提示从边界起的实际消息数（包含助手；保留原 message reverted 提示识别及 diff/Redo）。边界卡独立于后缀可见开关；在卡内增设左键 Click to reveal / Click to hide，明确暂撤范围，独立消费该点击，原恢复入口继续走确认及 session.redo。用一个属于当前暂撤边界的会话级显示状态，边界变更、清除或切换会话失效。查看时仅放行原 For 内同一渲染路径，消息根仍为直接子项，不改变 messagesBeforeRevert、补取历史、写请求、Prompt 或恢复文件；暂撤区内禁用消息动作菜单，保留局部查看交互。缺边界继续保守隐藏。清理后依赖既有服务同步。
5. A：只约束 TUI 清理输入的权限，不改变 Redo 选界/恢复调用。I 统一用户回填入口（/undo、用户菜单、Timeline 的现有 setPrompt，Retry 保持原提交）。应用级 PromptRefProvider 现有 init 闭包增加单个可选 {sessionID,input}，通过内部方法回填并记录实际用户输入，在恢复结束或从助手推进时释放归属。末跳只对本会话有真实回填且文本仍匹配的 user 边界执行旧清空。助手 Revert 不回填；Redo 从助手推进到下一 user 前或直接末跳均解除清理权、不清空内容。Prompt 换实例不失去记录，无模块可变状态、不存附件、不依赖 parts 身份。不修改输入持久化。
6. F：仅在已有 filteredPatches 算出的 revertedFiles 非空时为新 rev 赋 snapshot（照旧复用旧快照或 track）及执行该范围的文件回退；空集合不创建文件恢复点，不发起空文件处理，仍完整 setRevert。前一非空范围若存在，其原先的恢复逻辑不受影响。以整段后缀为准，首条文本但后续有编辑仍回退；不按消息类型猜测，不影响历史快照缺路径的兼容，也不改 Snapshot.restore。
7. 同一实现满足 Guard：前次范围恢复保留在新文件分支前。新快照赋值、文件操作、diff 和 revertedPaths 仅在同一个非空分支内完成。I 通过公开 number 类型的按键比较小函数复用 MouseButton 常量，保留原有工具专属动作；现有 inline 测试的真实代码抽取列表同步载入比较函数。按角色用 Solid Match 回调收窄消息；无撤回状态显式返回 undefined，计数提示 Selected message reverted · N total 保持既有提示识别。将用户正文高度/提示计算收敛到响应式读取，保留按钮行为与预览样式。

## 11. Secondary and Replacement Path Inventory

|路径|现/拟|分类|成功|决策占比估计|处置|
|---|---|---|---|---|---|
|视觉行及左右键、菜单、暂撤状态|拟|primary-contract branch|是|约 75%|按域分流|
|选区、审查、Shell、Timeline、Redo、服务|现|pass-through|原语义|约 20%|保留|
|拒绝提示|拟|diagnostic|否|约 5%|显示失败|
|自行补写 hidden、失败后假装本地撤回|未采用|forbidden fallback|否|0|禁止|

单一操作路径。业务动作名 Revert 不表示工程策略回滚。无新替代成功路径。

## 12. Workaround Deletion and Replacement

|旧处理|原因|替换|位置|
|---|---|---|---|
|不分按钮、用户专属计数和模板绑死回调/选项谓词|旧入口只面向用户|按钮和角色路由、后缀计数、真实菜单测试|I,D,G→S|

## 13. Forward Traceability

|需求|路径|文件|行为验证|
|---|---|---|---|
|U|用户→布局和 interaction|I|S1、S2|
|M|消息/子级→D|I,D|S1–S4；专属兼容既有回归|
|A|菜单→确认→SDK、错误提示和草稿保护|D,I,context/prompt.tsx|S3–S7，§18 服务实验|
|R|事件→边界提示→原 Session 列表、Redo|I|S6、S7、chronology、§18|
|F|已过滤文件→是否建立文件恢复点|O/src/session/revert.ts|S0 + §18 Git 探针|

## 14. Reverse Traceability

|生产概念|ID|证据|为何不能直接沿用|
|---|---|---|---|
|用户行测量、提示、交互键和外框|U|§18；I:2127|原 text 全显，工具以字符及行数共同判断|
|按钮、复制手势记录、助手根回调、子事件限左|M|App:1229、I:2511/3197|旧回调漏按钮，up 时选区可能已清|
|角色过滤、确认、失败提示、隔离 prompt、无效边界提示、Redo 草稿归属|A|D、revert.ts|用户重试/回填不适用于模型，真实文件风险，原 fire-and-forget 无失败展示且 Redo 假定有回填|
|PromptRefProvider 作用域保存一个回填来源，设置/释放方法，I 发出 UI 动作|A|App:396、Prompt:710–728,870,1639、§18|页面重挂、数组重建，服务与原生输入不能判断回填来源，模块级缓存违反 Guard|
|按键比较、角色收窄、响应式高度/提示、单次文件范围判断|M/U/F|Guard 13 条、现有 snapshot 编译名单|消除枚举混用、断言及分支上升；不加替代路径|
|新撤回不为空范围创建快照|F|第二个 Git 探针|旧记录无路径有兼容语义，必须在新记录生成处区分|
|边界显示状态、计数、查看标识、查看期菜单限制|R|I:1759/1860|Redo 写服务，不能用作预览，撤回内容不应成为新消息写入口|

## 15. File-Level Change Plan

|文件|动作|责任|预计增删|
|---|---|---|---|
|packages/tui/src/routes/session/index.tsx|modify|消息、子事件、撤回区|+80/-26|
|packages/tui/src/context/prompt.tsx|modify|应用实例内关联真实回填与清理权|+15|
|packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx|modify|既有内联生产源码编译名单包含新按键比较，所有原断言保留|+1|
|packages/tui/src/routes/session/dialog-message.tsx|modify|同一菜单动作按角色|+32/-8|
|packages/tui/test/cli/cmd/tui/session-message-render.test.tsx|modify|真实鼠标、帧、剪贴板与请求测试；工具滚动历史改多条 ≤17 行以保持两张工具定位和实际滚动；同文件其它依赖长用户全文的夹具按原测试目的保留足量短消息，不减弱断言|+175/-3|
|packages/tui/test/routes/session/goal-continuation-card.test.tsx|modify|移除被等效行为测试接管的旧菜单/回调源码匹配，保留无关约束|+0/-17|
|packages/opencode/src/session/revert.ts|modify|空范围不建文件恢复点|+9/-5|
|packages/opencode/test/session/revert-compact.test.ts|modify|临时 Git 下纯文本后缀撤回后编辑无关文件，验证恢复安全|+35|
|docs/plans/tui-message-disclosure-revert.md|add|唯一合同、证据、审计记录|随审计更新|

## 16. TDD Behavior Slices

单个场景先红后绿。测试调用真实 Session，使用合成数据及外部传输与剪贴板边界；测试期望用可见字面量和独立 payload。每个新增场景在基线缺少关键行为，兼容行为由相同操作链检验，不留只对中间设计敏感的独立用例。

|顺序|Red|基线原因|Green|保护|
|---|---|---|---|---|
|S0|同轮先 edit 再纯文本，撤文本后手工改文件再 unrevert|恢复把新文本改回|F 只在非空范围存快照|已有文件回退及二次 Revert 套件|
|S1|普通 Message Actions 与 Goal Continuation 标题正确；短文左键无菜单，右键四项，Goal 右键仅 Revert；选区优先，含右键按下与释放间显式清选区模拟全局复制|左键误弹|用户按键 + 原 subtype|迁移 G 耦合断言|
|S2|17/18，软换行、左键往返、宽度变化及首行|无折叠|15 行外裁|附件/选区/滚动及驻留|
|S3|模型正文右键仅 Revert，多消息非末条|无菜单|根→D 角色动作|禁用户命令、原 Shell 右键|
|S4|内部空行/思考/普通工具右键仅弹菜单|无根菜单，误折叠|左键局部动作|审查、选择、思考及工具交互|
|S5|模型撤回确认、取消、准确请求、错误响应与 200 无目标边界|无入口|共享 Revert + toast|不重发或填模型文本|
|S6|助手边界零用户计数、查看往返、Redo/边界切换、清理，真实 Prompt 草稿文本及附件随 Redo 保留|报 0，无查看|同一后缀控制|原缺界语义及恢复|
|S7|带文字及附件 Prompt：助手撤回→Redo 推进到下一 user→切会话返回→末次 Redo；同一行为组检验普通 Undo 回填清理|基线实际末次清空无关草稿|仅认真实回填|S 用实际 RouteProvider + keyed Session + Prompt 挂载，外部测试传输提供另一会话及同步边界|

## 17. Comments

只解释用户宽度差、复制按下与释放时序、暂撤查看和恢复分离等无法由代码看出的原因，中文；不新增历史标记。

## 18. Verification

|命令|目录|证据|
|---|---|---|
|bun test --timeout 30000 D:/Temp/opencode/tui-revert-28063.compiled.test.ts|T|临时复制 S 的 Session harness，Babel Solid 编译入口，file URL 导入真实仓库；80×42 下 1208 个 a，自然宽71，根高20（18+2），模型右键 menu=false，用户左键 menu=true；预期 [true,false]，基线 1 fail。隔离修正：先独立断言左键无菜单再右键，基线仍红 Expected false / Received true；原样复跑修正探针。|
|bun test --timeout 30000 D:/Temp/opencode/tui-revert-28063.prompt.test.ts|T|临时真实 Prompt/Session：Undo 调用后推进 5 帧，同 prompt、不同 parts，原文 user body 在；draft @a 带文件暂存、卸载再挂载后文本与 1 附件、上下文弱键读取均保持，1 pass/5 expect。裸 store 仅 set/unwrap 实验无法反映原生事件，不用作设计依据。|
|bun test --timeout 60000 D:/Temp/opencode/tui-revert-28063.probe.test.ts|O|临时使用 revert-compact.test.ts:1–149 fixture，真实 tmp git + 3 个同 parent 助手各 edit 同文件 zero→one→two→three，含 declared/patch。第二条为边界→one；unrevert→three；再撤+cleanup→公开仅 user+第一条、第三条审计为 undo。初始 1 pass/5 expect。追加 text suffix preserves unrelated edits：同一用户首助手编辑 x、第二条仅文本，撤第二条后编辑 other.txt，再 unrevert，期望 user-edited，实得 before。基线 1 pass/1 fail，单独 -t "text suffix" 同样红。早期外置探针 bare 模块未解析，编译 UI、用绝对路径解决；探针不提交。|
|bun test --timeout 60000 --only-failures test/session/revert-compact.test.ts；bun typecheck|O|服务文件边界与包内类型|
|bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'message actions'|T|各场景用追加的唯一标题细分；记录实跑|
|bun test --timeout 30000 --only-failures test/cli/cmd/tui/session-message-render.test.tsx test/routes/session/goal-continuation-card.test.tsx test/routes/session/dialog-message-fork-capture.test.tsx test/routes/session/auto-review-render.test.tsx test/cli/tui/inline-tool-wrap-snapshot.test.tsx test/routes/session/block-tool-collapse.test.tsx|T|基线 168 pass、8 snapshots；一次既有异步 tmp KV mkdir EEXIST 输出，退出0。实施复跑|
|bun typecheck|T|类型|
|git diff --check；bun script/guard/gate.ts stop --files packages/tui/src/routes/session/index.tsx,packages/tui/src/routes/session/dialog-message.tsx,packages/tui/test/cli/cmd/tui/session-message-render.test.tsx,packages/tui/test/routes/session/goal-continuation-card.test.tsx,docs/plans/tui-message-disclosure-revert.md,packages/opencode/src/session/revert.ts,packages/opencode/test/session/revert-compact.test.ts,packages/tui/src/context/prompt.tsx,packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx|根|仅本轮路径，规则、受影响选测及提交钩子|

已执行的中间验证（固定基线以来仍适用）：S0 至 S7 均有红绿；UI 探针转绿，Git 探针两项通过；T 套件 180、O 撤回 20 通过，两个包类型通过。首次 7 路径 Guard 阻断：cc-excess 3、consistent-return 1、no-unsafe-enum-comparison 6、no-unsafe-type-assertion 2、module-state 1。保持同一批行为测试，重新执行红绿相关检查、两包验证与扩大后的 stop。

## 19. Diff Budget

|指标|估计|依据|
|---|---|---|
|新增/修改/删除文件|1/8/0|文档/上表|
|生产、测试、生成|+155/-80、+265/-25、0|包括消息 JSX 缩进、输入所有权与真实跨会话 fixture|

## 20. Real Risks and Open Decisions

右键和复制/子行为冲突、长文重排、确认后撤回范围随时序变化，按 §10 与 §16 处理。

### Open Decisions Requiring the User

无。暂撤检查只限原有待清理窗口，后续继续会话即沿用既有清理语义。

### Follow-up

|关注|证据|基线|提出|
|---|---|---|---|
|快照按文件而非行，手工后续修改可能覆盖；历史记录无 revertedPaths 的 restore 使用目录|O/src/snapshot/index.ts:403,436|既有 Revert/Redo；用户接受原行为|计划前|
|工具本身在禁用自动复制时的右键选区时序|App:1229、I:3387|原生工具仍可能切视图，新增菜单不得额外打开|P1|
|Timeline 用户入口|dialog-timeline.tsx:25|独立于暂撤查看，不改造|P1|
|临时目录 KV EEXIST|§18|套件通过时出现一次|计划前|

### Rejected Speculation

未要求永久审计浏览、改变服务授权、撤单个工具、配置折叠阈值，不设计这些路径。

## 21. Audit Contract

独立 auditor 从原文、当前唯一规格和仓库重建完整路径；覆盖相对固定基线全部差异和必要映射，验证责任、源头、备用路径、回归、代码质量。每轮按 policy Re-audit Rounds；证据充分的 blocker 必须修订，清空批准并全范围复审。独立审计失败连续三次不得自批；方案最多六轮、实现最多三轮。只有 exact revision 获 No blocking findings + APPROVE 才可进入实现；实现审计同样通过才允许 verified 与限定路径中文提交，禁跳钩子。

## 22. Revision Delta and Plan Audit Record

|Revision|Sections changed|Prior findings and resolution|Invariants, states, concepts, or files added or removed|
|---|---|---|---|

|R2|§1–20|用户补充纯文本处理，B-01→F，B-02→Redo 草稿，B-03→核对边界，B-04→短历史，B-05→去掉新增助手复制，N-01/02→独立点击与标题|增加 F、服务与真实 Git 用例；新增助手受限的撤回结果及草稿保护；保留此前审计|
|R3|§4,10,14,16,18|B-02 依据正向回填归属，N-03 加入按下/释放间清选区|移除 Redo 链标记，采用随真实输入的弱关联，增加跨会话场景，文件不变|
|R4|§4,10,13,14,18|B-06、N-04：真实输入事件证实数组会更新，修正回填清理身份，正向补 S7|改用应用 PromptRefProvider 上下文，去掉数组身份依赖；文件不变|
|R5|§4,9,10,13–15,18,19|实现期 Guard 要求实例内存储及数字键比较，沿用 S0–7 证据与设计，保留此前已实施的其他全部目标|以 PromptRefProvider 自有状态替代 WeakMap；新增 T/src/context/prompt.tsx 和 inline-tool-wrap-snapshot.test.tsx；无新用户动作|

|Round|Audited revision|Full scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|1|R1|yes|B-01…05|N-01/02、Follow-up 见原文|BLOCK|ses_d7f939209ffeQQ5HLKoKlcfoe3|

#### plan R1 · 1 · ses_d7f939209ffeQQ5HLKoKlcfoe3

## Blocking findings

### B-01 撤回纯文本模型消息后，Redo 可能覆盖无关文件

- **Violated invariant:** R；撤回范围应与选中的消息及其后缀一致，不能扩大到无关文件。
- **Evidence class:** reachable
- **Producer and execution path:** 同一用户轮中，助手 A1 修改了文件 `x`，助手 A2 仅回复文本。右键撤回 A2 时没有可回退的文件，但服务仍保存快照。随后用户编辑文件 `y`，再执行 Redo，恢复逻辑会对整个目录执行 checkout。
- **Source evidence:** `packages/opencode/src/session/revert.ts:128–141,163–167`；`packages/opencode/src/snapshot/index.ts:330–356,394–406`；`packages/opencode/test/session/revert-compact.test.ts:1232–1239`。
- **Canonical-plan evidence:** §10.3–10.4、§18、§20 Follow-up。
- **Responsibility owner:** `SessionRevert` 的快照记录与恢复调用。
- **Concrete behavioral consequence:** 用户只撤回一条纯文本回复，恢复时却可能丢失撤回之后对无关文件所做的修改。二次 Revert 也存在同一恢复路径。
- **Pre-R1 baseline behavior on the same path:** 原 TUI 只能从用户消息撤回。上述场景从用户消息撤回时，文件集合包含 `x`，恢复限定于 `x`。新增助手边界使同一轮的纯文本后缀首次能够单独进入空文件集合恢复路径。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 由现有撤回服务保证本次没有实际回退文件时，后续恢复不会扩大为全目录 checkout，并用真实临时 Git 仓库验证无关文件保持不变。

用户允许沿用原生文件回退行为。这里的阻断原因是**新增助手边界让原本限定文件的操作变成了全目录恢复**。§18 的三个助手均有文件修改，尚未覆盖这个场景。

### B-02 助手消息撤回后执行 Redo 会清空用户草稿

- **Violated invariant:** A、R；模型消息操作不应破坏用户输入。
- **Evidence class:** reachable
- **Producer and execution path:** 用户输入尚未发送的草稿 → 右键撤回最后一条助手消息 → 草稿按计划保留 → 点击恢复或执行 `/redo` → `session.redo` 调用 `unrevert` 后立即清空 Prompt。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:550–557,1254–1273,1866–1874`；`packages/tui/src/component/prompt/index.tsx:688–695`。
- **Canonical-plan evidence:** §7 A、R；§10.3–10.4；§16 S5、S6。
- **Responsibility owner:** Session 的 `session.redo` 命令。
- **Concrete behavioral consequence:** 用户撤回并恢复模型消息后，原草稿正文及附件消失。请求失败时也会清空，因为当前清空操作没有等待请求结果。
- **Pre-R1 baseline behavior on the same path:** 原用户撤回会将被撤回的用户输入填回 Prompt，Redo 清理该回填内容。新增助手撤回明确不回填，因此同一清理逻辑现在会删除与撤回无关的草稿。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 在既有 Redo 入口区分助手撤回与用户回填语义，增加带已有正文和附件的真实 Prompt 往返测试。

### B-03 可见但没有 Part 的助手消息，确认撤回后会静默无效

- **Violated invariant:** A；撤回必须针对选中消息生效，失败有明确反馈。
- **Evidence class:** reachable
- **Producer and execution path:** 助手首次持久化后、首个流事件前发生取消 → 已保存的助手消息获得 `MessageAbortedError`，但没有 Part → TUI 仍显示 `interrupted` footer → 右键确认 Revert → 服务遍历空 Part 数组，直接返回原 Session。
- **Source evidence:** `packages/opencode/src/session/processor.ts:110–127,1265–1275`；`packages/opencode/test/session/prompt.test.ts:1792–1831`；`packages/opencode/src/session/message-v2.ts:575–579`；`packages/opencode/src/session/revert.ts:64–86`；`packages/tui/src/routes/session/index.tsx:2269–2274,2423–2448`。
- **Canonical-plan evidence:** §5、§6、§10.2–10.3、§16 S5。
- **Responsibility owner:** `DialogMessage` 的助手操作及结果判定。
- **Concrete behavioral consequence:** 用户看到助手消息并确认撤回，但消息仍在，上下文边界也不变。SDK 请求可以正常返回，计划中的异常捕获和 `response.error` 检查无法发现这一结果。
- **Pre-R1 baseline behavior on the same path:** 此类中断消息已经可以显示，但原 TUI 不提供助手撤回入口。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 明确处理原生服务无法建立目标边界的结果，在现有菜单路径给出准确反馈，并覆盖 HTTP 成功但目标边界未建立的场景。

### B-04 新折叠行为会破坏现有工具滚动回归测试

- **Violated invariant:** U；新用户折叠不能使已有工具滚动保护失效，验证计划必须可执行。
- **Evidence class:** reachable
- **Producer and execution path:** 现有测试用 60 行用户消息制造可滚动历史，再放置两个折叠工具卡片；测试按全屏内容查找两个 `Click to expand`，并点击第一个匹配项。R1 会将历史用户消息也折叠并增加同名提示。
- **Source evidence:** `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:245–250,613–640`；`packages/tui/src/routes/session/index.tsx:3332–3334,3423–3441`。
- **Canonical-plan evidence:** §10.1、§15、§16 S2、§18。
- **Responsibility owner:** `session-message-render.test.tsx` 的滚动测试场景。
- **Concrete behavioral consequence:** 80×60 的测试视口中，历史消息从 60 多行缩减到约 18 行，原有滚动空间及全屏提示数量假设失效。测试可能等待错误数量的提示、点击用户消息，或无法证明滚轮移动了会话。
- **Pre-R1 baseline behavior on the same path:** 用户历史消息完整显示，仅两张工具卡片提供该提示，原测试能够验证工具预览首行与滚动行为。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 在文件计划中明确调整该测试的历史数据与工具定位方式，保留实际滚动、预览首行和展开往返断言。

### B-05 新增任意模型消息 Copy 缺少原始需求依据

- **Violated invariant:** 反向追踪与最小范围约束；新增生产行为必须对应已确认需求。
- **Evidence class:** contracted
- **Producer and execution path:** 新助手右键菜单 → 新增面向任意助手消息的正文提取、分隔、空文本处理及剪贴板写入。
- **Source evidence:** `packages/tui/src/routes/session/dialog-message.tsx:95–114`；`packages/tui/src/routes/session/index.tsx:1499–1536`；`.opencode/policy/first-principles-engineering.md:308–337,531`。
- **Canonical-plan evidence:** §1 第 36 行、§7 A、§10.3、§14、§16 S3。
- **Responsibility owner:** 计划的需求范围及 `DialogMessage` 选项。
- **Concrete behavioral consequence:** 原计划额外引入任意助手消息复制、正文拼接和空复制语义，扩大菜单及测试范围。原始需求明确提出助手右键撤回、用户消息折叠和保留工具专属操作，未提出新增任意助手消息复制。
- **Pre-R1 baseline behavior on the same path:** 用户消息菜单已有 Copy；助手复制命令仅处理最后一条助手消息。现有能力可以原样保留。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 移除未经原始需求确认的助手 Copy 扩展，保留现有复制入口，将助手消息菜单聚焦于撤回。

## Non-blocking findings

- **N-01：原始 UI 探针应隔离两次点击。** `D:/Temp/opencode/tui-revert-28063.compiled.test.ts:313–323` 连续操作助手右键和用户左键，第一次点击在目标实现中会打开弹窗，第二次点击可能只是在关闭弹窗。`packages/tui/src/ui/dialog.tsx:28–49` 证明了该行为。§16 S1、S3 已规划独立的真实点击测试，可以承担主要验收。
- **N-02：Goal 菜单测试迁移要保留标题契约。** `packages/tui/test/routes/session/goal-continuation-card.test.tsx:137–152` 同时检查标题及选项。替换为真实行为测试时，应核对 `Goal Continuation` 和普通 `Message Actions` 两个标题，避免只验证选项数量。

## Follow-up

- 现有工具专属右键与禁用自动复制时的选区处理存在事件顺序问题。`packages/tui/src/app.tsx:1229–1236` 在按下时复制并清空选区，`packages/tui/src/routes/session/index.tsx:3387–3396` 在释放时读取选区。该工具自身行为在基线已经存在，本轮只需保证新增根菜单不会重复消费这次操作。
- `DialogTimeline` 直接读取用户消息列表并打开原有动作菜单，见 `packages/tui/src/routes/session/dialog-timeline.tsx:25–42`。暂撤查看保持该既有入口不变，当前无需扩大到时间线重构。

## Rejected speculation

- **必须新增 hidden 字段、HTTP API 或重新生成 SDK：驳回。** 现有 API 已支持传入助手 `messageID`，原生撤回和 cleanup 可以承担上下文修改。
- **同一用户轮内无法按助手消息撤回文件：驳回。** `packages/opencode/src/session/revert.ts:54–78,96–134` 支持按消息边界收集并过滤 Patch。真实生效范围取决于该后缀的文件归属。
- **必须永久浏览清理后的历史：驳回。** 用户已允许沿用原生撤回语义，暂撤期间提供只读查看符合后续要求。
- **必须新增折叠配置、独立缓存或第三方依赖：驳回。** 现有布局测量和交互状态已经提供所需能力。

## Requirement and traceability coverage

| 需求 | 审计结果 | 依据 |
|---|---|---|
| U：超过 17 个视觉行时显示前 15 行 | 设计可行，验证需修订 | `layout.ts:12–25`、`collapse-tool-output.ts:28–41`；B-04 |
| M：用户左键折叠、右键菜单 | 覆盖 | `index.tsx:1930–1941,2111–2127`，S1–S2 |
| M：模型空隙、正文、思考右键 | 覆盖 | `index.tsx:2357–2383,2511–2516,3197–3205`，S3–S4 |
| M：Shell、审查行专属交互 | 覆盖 | `index.tsx:2946–2962,3387–3396,3494–3496` |
| A：准确撤回选中模型消息 | 部分覆盖 | B-03 |
| A：保持用户草稿 | 部分覆盖 | B-02 |
| R：撤回后缀影响模型上下文 | 主路径成立 | `revert.ts:177–247`、`prompt.ts:1533–1535`、`message-v2.ts:1451–1454` |
| R：暂撤查看、恢复及文件范围 | 部分覆盖 | B-01、B-02 |
| 最小修改范围 | 需收窄 | B-05 |

已核对固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`、R1 全文、计划涉及的生产入口、测试、现有服务和两个临时探针源码。本轮为只读计划审计，未独立执行 Bun 测试或临时 Git 实验。

## Primary-path and fallback verdict

**复用原生 Revert 的总体方向成立。**

用户消息折叠属于展示行为；模型右键撤回通过现有 SDK 进入 SessionRevert；暂撤查看与 Redo 使用不同的交互入口。这三项职责划分合理，未发现新增替代成功路径。

R1 的问题集中在新增助手边界与既有恢复语义的组合，以及一个缺乏需求依据的扩展。修订应优先收窄这些问题，继续复用现有 Session、HTTP API 和 SDK，不需要另建隐藏消息系统。

## Release verdict

**BLOCK — R1，计划审计第 1/6 轮，全范围。**

阻断项：**B-01、B-02、B-03、B-04、B-05**。

当前修订不得进入实施。修订后需更新 Revision Delta、保持批准状态为空，并重新提交完整范围的独立计划审计。

|2|R2|yes|B-02|N-03、Follow-up 见原文|BLOCK|ses_d7f85dd4cffe2fakaB8fT0K6vo|

#### plan R2 · 2 · ses_d7f85dd4cffe2fakaB8fT0K6vo

## Blocking findings

### B-02 助手撤回经过多次 Redo 和会话切换后，仍可能清空用户草稿

- **Violated invariant:** A、R；助手消息撤回及其恢复过程不得清除未由撤回操作回填的草稿。
- **Evidence class:** reachable
- **Producer and execution path:** 会话中依次存在 `U1 → A1 → U2 → A2`。用户保留尚未发送的草稿，右键撤回 A1，第一次 Redo 将边界推进到 U2。用户通过会话列表切换到另一会话再返回，Prompt 恢复原草稿，但 R2 明确要求换会话时清除“未回填”标记。此时执行最后一次 Redo，边界是用户消息 U2，现有逻辑将清空 Prompt。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:1254–1273,1991–2010`；`packages/tui/src/app.tsx:689–697,1252–1255`；`packages/tui/src/component/dialog-session-list.tsx:657–663`；`packages/tui/src/component/prompt/index.tsx:151,688–695,710–728`；`packages/tui/src/context/sync.tsx:1595–1648`。
- **Canonical-plan evidence:** §7 A、R；§10.5；§16 S6；§22 R2 Revision Delta。
- **Responsibility owner:** Session 的 `session.redo` 命令及其对 Prompt 回填归属的判断。
- **Concrete behavioral consequence:** 未发送的正文和附件在最后一次 Redo 时丢失。即使切换期间没有编辑草稿，仍能触发。Prompt 的暂存生命周期跨越 Session 组件，而计划中的保护状态在切换时销毁。
- **Pre-R1 baseline behavior on the same path:** 原 TUI 没有右键撤回 A1 的入口。普通用户 Undo 会回填用户输入，之后的 Redo 按原语义清理回填内容。新增助手撤回允许保留独立草稿并将边界推进至用户消息，首次引入上述组合。
- **Round basis (later rounds):** unresolved prior；introduced by delta；strict class（未发送内容丢失）。
- **Minimal correction direction:** 让现有 Redo 入口依据实际用户回填归属决定是否清空 Prompt，并增加助手撤回、推进至用户边界、切换会话再返回、最后一次 Redo 的草稿与附件保留测试。

这个问题局限在 TUI 的输入清理权，不需要改造后端恢复逻辑、增加持久化字段或设计新的撤回机制。

## Non-blocking findings

### N-03 选区优先测试需要覆盖右键按下时清空选区的顺序

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:101–125` 的现有测试装配直接挂载 Session，未经过 `packages/tui/src/app.tsx:1229–1241` 的全局鼠标复制处理器。

R2 已经识别了这个事件顺序，并在 §10.2 提出按下时记录选区。建议 S1/S4 在真实鼠标事件之间覆盖以下顺序，确保测试能检出这条保护逻辑失效：

```text
已有选区 → 右键按下 → 复制并清空选区 → 右键释放
                                              └─ 不弹菜单
```

这是对既定测试范围的补充说明，不要求扩大生产文件范围。

## Follow-up

- 历史快照缺少 `revertedPaths` 时的整目录恢复语义继续由既有服务承担。R2 对新建空文件范围的处理已经解决本次新增入口带来的问题。见 `packages/opencode/src/snapshot/index.ts:394–406`。
- Shell 自身在禁用自动复制时可能遇到已有的选区事件顺序问题。保留原有专属行为即可，本次只约束新增消息菜单不重复触发。
- Timeline 独立读取用户消息并打开动作菜单，见 `packages/tui/src/routes/session/dialog-timeline.tsx:25–42`。维持本轮既定范围。

## Rejected speculation

- **需要新增隐藏字段、HTTP API 或重新生成 SDK：驳回。** 现有接口能直接接收助手消息 ID。
- **需要重新设计文件快照和恢复机制：驳回。** 用户已接受原生恢复语义，空文件范围在现有 SessionRevert 内有明确的处理位置。
- **需要对纯文本、工具、思考分别建立文件回退规则：驳回。** 现有 `filteredPatches` 和 `revertedFiles` 已经表达实际文件范围。
- **需要为本轮草稿问题建立独立持久化系统：驳回。** 问题发生在已有 Redo 对输入框的清理决策。
- **需要增加助手 Copy、折叠配置或永久历史浏览：驳回。** 当前用户要求和既有接口均不需要这些扩展。

## Requirement and traceability coverage

已对照固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`、R2 全文、R1 审计记录、生产调用链、测试夹具及两个临时探针源码进行全范围复审。

### 上轮问题复核

| 编号 | R2 状态 | 复核结果 |
|---|---|---|
| B-01 | 已解决 | 空文件范围不创建新恢复快照，保留已有非空范围的恢复入口；S0 覆盖无关文件修改 |
| B-02 | **未完全解决** | 当前会话内的直接恢复和连续推进已有设计，跨会话后保护状态丢失 |
| B-03 | 已解决 | 检查返回的 `revert.messageID`，覆盖空 Part 导致的 HTTP 成功但撤回无效 |
| B-04 | 已解决 | 明确调整长历史夹具，保留工具定位、滚动及首行保护 |
| B-05 | 已解决 | 删除新增的任意助手 Copy，保留原有复制能力 |
| N-01 | 已解决 | 临时探针先独立验证左键，再验证助手右键 |
| N-02 | 已解决 | S1 明确验证两个菜单标题及对应选项 |

### 原始需求覆盖

| 需求 | 审计结果 | 主要依据 |
|---|---|---|
| U：超过 17 个视觉行，默认显示前 15 行 | 覆盖 | `layout.ts:12–25`、`collapse-tool-output.ts:28–41`、S2 |
| U：展开、收缩、重排、附件及驻留 | 覆盖 | `index.tsx:588–604,2043–2177`、S2 |
| M：用户左键折叠、右键菜单 | 覆盖 | S1、S2 |
| M：模型正文、内部空隙、思考、普通工具右键 | 覆盖 | `index.tsx:2357–2383,2511–2516,3197–3205`、S3、S4 |
| M：Shell 和审查行专属操作 | 覆盖 | `index.tsx:2946–2962,3387–3396,3494–3495` |
| A：正确目标、确认、取消和错误反馈 | 覆盖 | `dialog-message.tsx:46–64`、`revert.ts:64–86`、S5 |
| A：独立草稿安全 | **部分覆盖** | B-02 |
| R：撤回后缀影响模型上下文 | 覆盖 | `revert.ts:177–247`、`prompt.ts:1534`、`message-v2.ts:1451–1454` |
| R：暂撤查看与实际恢复分离 | 覆盖 | §10.4、S6 |
| F：空文件范围不启动文件恢复 | 覆盖 | `revert.ts:124–141,163–167`、S0 |

### 用户卡片展示

R2 选择的交互形式符合用户要求：沿用现有用户消息卡片，使用工具卡片式的灰色展开提示，保留用户身份色和附件区域。

```text
折叠

┃  用户消息第一行
┃  第二行
┃  …
┃  第十五行
┃  Click to expand
┃
┃  File  example.ts
```

```text
展开

┃  用户消息第一行
┃  第二行
┃  …
┃  第十五行
┃  第十六行
┃  …
┃  最后一行
┃  Click to collapse
┃
┃  File  example.ts
```

左键点击长消息卡片切换状态，短消息保持原样，右键打开原有菜单。这个设计可以保留。

### 修改范围与验证

R2 预计涉及 **3 个生产文件、3 个测试文件、1 份计划文档**。新增的 SessionRevert 修改及服务回归测试有实际文件安全依据，范围合理。助手复制扩展已经移除。

本轮为只读计划审计。已直接检查临时探针源码和仓库测试，未独立执行 Bun 测试、类型检查或临时 Git 实验。

## Primary-path and fallback verdict

**原生 Revert 作为唯一上下文修改路径的设计成立。**

用户消息折叠和暂撤查看均由 TUI 负责；实际撤回经现有 SDK、HTTP API 和 SessionRevert 完成；文件范围由现有 Patch 归属逻辑确定。

R2 新增的空文件范围判断属于同一服务路径的输入分支，撤回结果检查属于失败诊断。未发现新增替代成功路径、隐藏降级或竞争性实现。

草稿保护仍需修订。建议简化清理权判断，避免继续围绕“未回填标记”添加跨会话补偿分支。

## Release verdict

**BLOCK — R2，计划审计第 2/6 轮，全范围。**

剩余阻断项：**B-02**。

其余四项上轮阻断问题已经解决。当前修订仍不得进入实施；下一修订应更新 Revision Delta、保持批准状态为空，并重新进行完整范围的独立计划审计。

|3|R3|yes|B-06|N-04 S7 应补入正向追踪表|BLOCK|ses_d7f85dd4cffe2fakaB8fT0K6vo|

#### plan R3 · 3 · ses_d7f85dd4cffe2fakaB8fT0K6vo

## Blocking findings

### B-06 R3 使用 `parts` 数组身份识别回填，普通 Undo 的 Redo 清理会失效

- **Violated invariant:** A、R；保护独立草稿，同时保留普通用户 Undo 回填后的原有清理行为。
- **Evidence class:** reachable
- **Producer and execution path:** 普通用户 Undo 调用 `Prompt.set()` 回填 → `input.setText()` 触发 OpenTUI 原生 `content-changed` 事件 → 事件通过 `queueMicrotask` 异步送达 → Prompt 的 `onContentChange` 调用 `syncExtmarksWithPromptParts()` → 无条件创建并替换 `parts` 数组 → R3 以原数组为键的弱映射失去关联 → 最后一次 Redo 无法识别仍未编辑的回填内容。
- **Source evidence:**
  - `packages/tui/src/routes/session/index.tsx:1230–1242,1262–1268`：普通 Undo 回填与末次 Redo 清理。
  - `packages/tui/src/component/prompt/index.tsx:688–695,710–728,797–805,868–871,1635–1640`：程序化设置输入、暂存恢复、重建并替换数组。
  - `thirdparty/opentui/packages/core/src/zig/edit-buffer.zig:553–560`：`setTextFromMemId` 发出内容变化事件。
  - `thirdparty/opentui/packages/core/src/zig.ts:2699–2707`：原生事件通过微任务分发。
  - `thirdparty/opentui/packages/core/src/renderables/EditBufferRenderable.ts:184–190`：事件进入 `onContentChange`。
  - `thirdparty/opentui/packages/core/src/edit-buffer.test.ts:997–1010`：已有测试明确验证 `setText` 会触发内容变化事件。
  - `node_modules/solid-js/store/dist/store.js:200–203`：数组替换使用新值。
- **Canonical-plan evidence:** §10.5、§14、§16 S7、§18 第 202 行、§22 R3 Revision Delta。
- **Responsibility owner:** Session 的回填归属判断及其与真实 Prompt 更新生命周期之间的接口。
- **Concrete behavioral consequence:** 用户执行普通 Undo，等待界面更新后直接 Redo，即使没有编辑任何内容，原回填文本也可能残留在输入框中。切换会话后恢复 Prompt 同样会调用 `input.setText()`，因此跨会话的原回填识别也会失效。用户可能在恢复历史后误发已经恢复的内容。
- **Pre-R1 baseline behavior on the same path:** 普通用户 Undo 回填输入，末次 Redo 清空该输入。原行为不依赖 `parts` 数组身份。
- **Round basis (later rounds):** introduced by delta；strict class（已有行为回归）。
- **Minimal correction direction:** 在既有用户回填路径判断输入归属，避免依赖 Prompt 会异步重建的数组身份，并使用真实 Prompt 等待内容事件处理完成后验证普通 Undo/Redo 和跨会话恢复。

R3 的实验遗漏了关键一步。§18 仅验证 Solid Store 的赋值和 `unwrap`，真实 Prompt 还包含 OpenTUI 的异步内容事件：

```text
Prompt.set()
    ├─ 同步写入 parts A
    ├─ WeakMap 标记 A
    └─ 异步 content-changed
           └─ syncExtmarksWithPromptParts()
                  └─ 替换为 parts B

Redo 查询 B → 找不到 A 的标记
```

即使是没有附件的纯文本输入，重建函数也会创建新的空数组。这个问题不依赖特殊附件或异常输入。

## Non-blocking findings

### N-04 S7 应补入正向追踪表

R3 在 §16 增加了 S7，但 §13 中 A 的验证范围仍写作 S3–S6，R 的验证范围也未列出 S7。

实际行为已经写入测试计划，属于记录遗漏，不单独阻断审批。修订 B-06 时一并更新即可。

## Follow-up

- 历史快照缺少 `revertedPaths` 时的目录恢复语义继续交给已有服务，符合用户明确接受的范围。
- Shell 专属右键与禁用自动复制之间的既有事件顺序问题继续保留为独立事项。
- Timeline 现有用户消息入口继续复用，不需要扩展到新的历史查看或恢复系统。

## Rejected speculation

- **需要修改 SDK、HTTP API 或增加 `hidden` 字段：驳回。** 现有接口已支持按助手消息 ID 撤回。
- **需要增加新的草稿持久化协议：驳回。** 当前阻断点是 TUI 对原有输入生命周期的错误假设。
- **需要为纯文本消息单独解析工具类型和快照：驳回。** 已过滤的实际文件集合足以承担判断。
- **需要扩展助手菜单的复制、重试或 Fork：驳回。** 保持仅 Revert 的范围即可。
- **需要重新设计后端恢复行为：驳回。** 本轮发现的问题发生在 TUI 输入框清理路径。

## Requirement and traceability coverage

已按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 对 R3 完整复审，覆盖原始需求、历次审计记录、所有计划修改区域及其直接生产者和消费者。

### 历轮问题复核

| 编号 | R3 状态 | 复核结果 |
|---|---|---|
| B-01 | 已解决 | 空文件范围不创建新的恢复快照 |
| B-02 | 原问题已解决 | 独立草稿默认保留，且不再依赖 Redo 链标记；替代设计引入 B-06 |
| B-03 | 已解决 | 检查返回的实际撤回边界 |
| B-04 | 已解决 | 调整长历史测试夹具，保留工具滚动验证 |
| B-05 | 已解决 | 移除新增助手 Copy |
| N-01、N-02 | 已解决 | 点击探针独立，菜单标题纳入行为测试 |
| N-03 | 已解决 | S1 明确覆盖右键按下与释放之间清空选区 |

### 原始行为覆盖

| 需求 | 结论 | 依据 |
|---|---|---|
| 超过 17 个视觉行，默认显示前 15 行 | 覆盖 | `layout.ts:12–25`、`collapse-tool-output.ts:28–41`、S2 |
| 用户左键展开收缩、右键原菜单 | 覆盖 | S1、S2 |
| 附件、Goal、时间戳、排队标识保留 | 覆盖 | `index.tsx:2043–2177` |
| 模型正文、内部空隙、思考及普通工具右键 | 覆盖 | S3、S4 |
| Shell 和审查行专属操作优先 | 覆盖 | `index.tsx:2946–2962,3387–3396,3494–3495` |
| 选区复制优先 | 覆盖 | `app.tsx:1229–1241`、S1 |
| 模型撤回确认、取消及错误反馈 | 覆盖 | S5 |
| 撤回后缀影响模型上下文 | 覆盖 | `revert.ts:177–247`、`prompt.ts:1534`、`message-v2.ts:1451–1454` |
| 暂撤查看与恢复操作分离 | 覆盖 | §10.4、S6 |
| 独立草稿保留及普通回填清理 | **部分覆盖** | B-06 |
| 纯文本等空文件范围的恢复安全 | 覆盖 | `revert.ts:124–141,163–167`、S0 |

### Revision Delta 与复杂度

R3 移除了 R2 的下一目标 ID 标记，改为模块级弱映射，记录回填数组、会话 ID、文本和附件数量。

保护独立草稿有明确依据，但数组身份缺乏稳定性。**建议放弃这项身份假设，保留正向识别真实回填的方向。** 无需在弱映射外继续增加微任务补记、数组迁移或多轮匹配逻辑。

其余修改范围仍然合理：3 个生产文件、3 个测试文件、1 份计划文档。用户卡片继续沿用原有外观和灰色 `Click to expand / collapse` 提示。

本轮为只读计划审计。已直接检查仓库源码、已安装的 OpenTUI 实现及其原生事件测试，未独立运行 Bun 测试或类型检查。

## Primary-path and fallback verdict

原生 Revert 主路径成立。用户折叠及暂撤查看属于展示操作，模型上下文修改统一进入 SessionRevert，文件范围由既有 Patch 归属逻辑确定。

未发现新增替代成功路径或隐藏降级。

R3 的阻断点集中在回填识别：当前方案将易变的渲染输入数组当成稳定的操作身份。§18 的独立 Store 实验无法验证真实 Prompt 的事件生命周期，必须通过实际输入组件验证这一关键假设。

## Release verdict

**BLOCK — R3，计划审计第 3/6 轮，全范围。**

阻断项：**B-06**。

R2 的跨会话草稿丢失问题已有针对性处理，但 R3 的替代设计会破坏普通用户 Undo/Redo 的既有清理行为。修订后应更新 Revision Delta、保持批准状态为空，并重新进行完整范围的独立计划审计。

|4|R4|yes|No blocking findings|N-05、Follow-up 见原文|APPROVE|ses_d7f85dd4cffe2fakaB8fT0K6vo|

#### plan R4 · 4 · ses_d7f85dd4cffe2fakaB8fT0K6vo

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-05 审计记录表中的 R3 非阻断项标题被截断

`docs/plans/tui-message-disclosure-revert.md:513` 的 R3 审计记录表中，非阻断项显示为 `### N-04 S7 应补入正向追`。

第 554–560 行已保留完整原文，R4 也已修正对应的正向追踪表。该问题仅影响记录展示，不影响审批。

## Follow-up

- 历史快照缺少 `revertedPaths` 时继续沿用既有目录恢复语义。
- Shell 专属右键与禁用自动复制之间的已有事件顺序问题维持独立事项。
- Timeline 继续使用现有用户消息入口，不扩大本次改造范围。

## Rejected speculation

- **新增隐藏字段、HTTP API 或 SDK 生成：** 现有 Revert 接口能直接处理助手消息 ID。
- **新增草稿持久化机制：** 应用级 PromptRefProvider 已提供跨 Session 重挂载的稳定上下文。
- **继续追踪 `parts` 数组身份：** 实际 Prompt 内容事件会重建数组，R4 已删除该依赖。
- **重新设计文件恢复机制：** 用户明确接受现有行为，空文件范围的处理由现有 SessionRevert 负责即可。

## Requirement and traceability coverage

已对照固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 完成 R4 全范围复审，覆盖原始需求、完整计划、历轮审计记录、计划修改区域、生产调用链及相关测试。

### 历轮问题复核

| 编号 | R4 状态 | 复核结果 |
|---|---|---|
| B-01 | 已解决 | 空文件范围不创建新的恢复快照 |
| B-02 | 已解决 | 助手 Redo 解除旧清理授权，跨会话后不会凭用户边界取得清理权 |
| B-03 | 已解决 | 检查实际返回的撤回边界 |
| B-04 | 已解决 | 调整滚动历史夹具，保留原工具回归断言 |
| B-05 | 已解决 | 移除额外的助手 Copy |
| B-06 | 已解决 | 改用稳定的 Provider 上下文，避开异步更新的数组身份 |
| N-01～N-04 | 已解决 | 独立点击、菜单标题、选区时序及 S7 追踪均已纳入计划 |

### R4 核心修订

R4 的回填归属判断有直接的源码依据：

- `packages/tui/src/app.tsx:396–407,1252–1255`：PromptRefProvider 位于 keyed Session 外层，切换会话时保持存在。
- `packages/tui/src/context/helper.tsx:11–23`、`packages/tui/src/context/prompt.tsx:4–18`：Provider 提供稳定的上下文对象，内部更新当前 Prompt 引用。
- `packages/tui/src/component/prompt/index.tsx:688–728,797–871,1635–1640`：输入暂存和恢复会经过原生内容事件，`parts` 数组可以变化，但 Provider 上下文不随之替换。
- `packages/tui/src/routes/session/index.tsx:1215–1274`：现有 Undo 与 Redo 分别拥有回填和清理入口，能够在原位置完成授权判断。

已检查新增真实 Prompt 生命周期探针 `D:/Temp/opencode/tui-revert-28063.prompt.test.ts:314–322`。其验证范围包括普通 Undo 回填、附件草稿、组件卸载重挂以及稳定上下文读取。完整跨会话 Redo 行为由 S7 在实施阶段验证。

R4 删除了 R3 的数组身份依赖和附件数量判断，保留一次实际回填的会话与文本信息。该调整有明确的行为依据，复杂度可接受。

### 原始需求覆盖

| 需求 | 结论 | 验证路径 |
|---|---|---|
| 超过 17 个视觉行默认显示前 15 行 | 覆盖 | S2 |
| 用户左键展开收缩、右键原菜单 | 覆盖 | S1、S2 |
| 附件、Goal、排队标识和重排 | 覆盖 | S1、S2、既有窄屏测试 |
| 模型正文、内部空隙、思考、普通工具右键 | 覆盖 | S3、S4 |
| Shell、审查行和选区优先 | 覆盖 | S1、S4、既有交互测试 |
| 准确撤回目标、确认取消与失败反馈 | 覆盖 | S5 |
| 撤回影响后续模型上下文 | 覆盖 | S6、SessionRevert 服务实验 |
| 暂撤查看与实际恢复分离 | 覆盖 | S6 |
| 助手草稿保护与普通用户回填清理 | 覆盖 | S6、S7 |
| 纯文本等空文件范围不启动文件恢复 | 覆盖 | S0、真实 Git 实验 |

### 卡片及修改范围

用户消息沿用原卡片，在正文下方显示灰色展开提示：

```text
┃  用户消息第一行
┃  第二行
┃  …
┃  第十五行
┃  Click to expand
┃
┃  File  example.ts
```

展开后显示完整正文，提示切换为 `Click to collapse`。短消息不增加提示。

文件范围保持 **3 个生产文件、3 个测试文件、1 份计划文档**，共 7 个文件，没有新增生成物或公共接口。

## Primary-path and fallback verdict

**通过。**

- 用户消息折叠和暂撤查看由 TUI 负责。
- 模型消息撤回统一复用既有 SDK、HTTP API 和 SessionRevert。
- 文件回退范围由已有 Patch 归属和过滤结果决定。
- Prompt 清理权由现有回填与 Redo 入口判断。
- 异常响应及未建立目标边界只产生诊断反馈。

未发现新增替代成功路径、隐藏降级或缺乏需求依据的生产概念。计划中的职责划分、测试安排及代码质量约束符合当前阶段要求。

本轮为只读计划审计，独立核对了源码、测试和实验脚本。实际红绿测试、类型检查、仓库检查及最终代码质量仍须在实施阶段完成验证。

## Release verdict

**APPROVE — R4，计划审计第 4/6 轮，全范围。**

批准范围仅限：

- Canonical plan：`docs/plans/tui-message-disclosure-revert.md`
- Revision：`R4`
- Baseline：`b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`

当前没有剩余阻断项。主流程可以按仓库规定登记 R4 的正式批准状态，随后进入实施阶段。任何实质性方案变更均须重新审计。

|5|R5|yes|No blocking findings|N-06、Follow-up 见原文|APPROVE|ses_d7f85dd4cffe2fakaB8fT0K6vo|

#### plan R5 · 5 · ses_d7f85dd4cffe2fakaB8fT0K6vo

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-06 S6 的现有测试应区分恢复和清理

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:430–460` 的中间实现已经验证暂撤查看、再次隐藏、边界变更和 Redo，但最后通过清除撤回边界重新显示消息，验证的是恢复路径。

实际清理还会收到带有 `hidden` 的 `message.updated` 事件，随后释放消息，见 `packages/tui/src/context/sync.tsx:1085–1093`。

R5 §16 S6 已明确包含清理场景，服务实验和现有同步测试也分别覆盖了该行为。实施阶段应按计划补齐暂撤查看期间收到清理事件的界面验证，无需扩大生产文件范围。

## Follow-up

- 历史快照缺少 `revertedPaths` 时的目录恢复行为继续由原有服务承担。
- Shell 专属右键在禁用自动复制时的既有选区时序问题维持独立事项。
- Timeline 保持现有用户消息入口和操作范围。

## Rejected speculation

- **必须新增 SDK、HTTP API 或隐藏字段：** 现有 Revert 已支持目标助手消息 ID。
- **必须保留模块级 WeakMap：** PromptRefProvider 的实例生命周期足以承载本次回填归属。
- **必须新增独立的按键抽象模块：** 局部复用现有 MouseButton 常量可以满足类型约束。
- **必须改造快照引擎：** 空文件集合的判断归属现有 SessionRevert，原快照接口可以保持不变。

## Requirement and traceability coverage

已对照固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 完成 R5 全范围复审，包括完整计划、R4 批准记录、Revision Delta、当前任务相关中间代码差异、既有测试和新增 Guard 约束。

### R5 修订复核

| 修订内容 | 审计结论 | 直接依据 |
|---|---|---|
| 回填归属迁入 PromptRefProvider | 通过 | `context/prompt.tsx:4–18`、`context/helper.tsx:11–23`、`app.tsx:396–407` |
| 移除模块级 WeakMap | 通过 | `script/guard/syntax.ts:447–457` 明确识别模块级可变集合 |
| 鼠标按键比较收敛 | 通过 | `@opentui/core/renderer.d.ts:140–170` 中事件按键为 number，MouseButton 为枚举 |
| 更新内联生产代码编译名单 | 通过 | `inline-tool-wrap-snapshot.test.tsx:333–437` 直接抽取并编译生产函数 |
| 消除角色强转、统一返回值 | 通过 | 现有消息角色判别及 Solid Match 可承担收窄 |
| 合并非空文件范围分支 | 通过 | `revert.ts:124–142`、`snapshot/index.ts:394–406` |
| 保留前次撤回范围恢复顺序 | 通过 | 新旧快照选择和前次恢复职责保持一致 |
| 修正 N-05 审计记录 | 通过 | Canonical plan §22，第 522 行 |

R5 增加的两个文件均有实际用途。将回填状态放入已有应用实例，能够消除模块级可变状态，同时保留跨会话重挂载所需的生命周期。直接删除该状态会重新引入此前的草稿清理问题，当前调整合理。

### 原始需求覆盖

| 需求 | 结论 | 验证路径 |
|---|---|---|
| 超过 17 个视觉行默认显示前 15 行 | 覆盖 | S2 |
| 左键展开收缩、右键用户菜单 | 覆盖 | S1、S2 |
| 附件、Goal、排队标识和重排 | 覆盖 | S1、S2、既有窄屏测试 |
| 模型正文、内部空隙、思考及普通工具右键 | 覆盖 | S3、S4 |
| Shell、审查行和选区优先 | 覆盖 | S1、S4、既有交互测试 |
| 撤回选中模型消息及后续，确认与错误反馈 | 覆盖 | S5 |
| 实际影响模型上下文 | 覆盖 | SessionRevert、cleanup、Provider 过滤 |
| 暂撤查看与恢复分离 | 覆盖 | S6，实施验证见 N-06 |
| 独立草稿及附件保留、普通 Undo 回填清理 | 覆盖 | S6、S7 |
| 纯文本等空文件范围不启动文件恢复 | 覆盖 | S0、真实 Git 实验 |

历轮 B-01 至 B-06 均已在当前设计中解决。

### 文件范围与验证状态

R5 计划范围为 **4 个生产文件、4 个测试文件、1 份计划文档，共 9 个文件**。

相比 R4 增加：

- `packages/tui/src/context/prompt.tsx`
- `packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx`

当前工作树仍保留 R4 的中间实现，包括模块级 WeakMap 和尚未合并的文件范围判断。R5 已明确记录这些待替换内容。

本轮独立检查了实际 Git 差异、源码、测试和 Guard 规则。计划记录的中间测试结果未由本轮独立执行复验，最终 Guard、两包类型检查及行为回归仍属于实施阶段验收项。

## Primary-path and fallback verdict

**通过。**

用户消息折叠和暂撤查看继续由 TUI 负责；撤回统一调用现有 SessionRevert；文件处理依据过滤后的实际文件集合；输入回填归属由已有 PromptRefProvider 实例持有。

新增按键比较函数和角色收窄用于满足真实类型及仓库检查约束。内联测试编译名单同步更新已有生产函数依赖，保留原有断言。

未发现新增替代成功路径、隐藏降级、重复恢复机制或缺乏需求依据的生产概念。R5 针对现有 Guard 失败提出了对应的源头修正，没有通过关闭规则或降低测试标准规避检查。

## Release verdict

**APPROVE — R5，计划审计第 5/6 轮，全范围。**

批准范围：

- Canonical plan：`docs/plans/tui-message-disclosure-revert.md`
- Revision：`R5`
- Baseline：`b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`

可以登记 R5 的正式批准状态并继续实施。此次批准仅针对 R5 计划，当前中间代码仍须完成计划中的 Guard 修正、验证及独立实现审计。

## 23. Implementation Evidence

### Actual Files and Diff

对照 b8eeb4eaad3ac87e63dceea0be89aba30f5292cd，8 个生产/测试文件 + 唯一方案（本文件）。git diff --numstat：

```text
9	5	packages/opencode/src/session/revert.ts
38	0	packages/opencode/test/session/revert-compact.test.ts
18	1	packages/tui/src/context/prompt.tsx
26	11	packages/tui/src/routes/session/dialog-message.tsx
94	65	packages/tui/src/routes/session/index.tsx
262	9	packages/tui/test/cli/cmd/tui/session-message-render.test.tsx
1	0	packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx
1	20	packages/tui/test/routes/session/goal-continuation-card.test.tsx
```

I：正文外裁/宽度、角色和鼠标分派、后缀与查看、Redo 授权。D：同一菜单、确认及失败反馈。context/prompt：实例内回填设置与释放。O/revert：有文件才创建这次恢复点。S：真实输入、选择、按键、菜单、查看与同步；G 两处过时的源码合同改用 S1 真实可见动作断言；inline 注入生产比较函数；O/revert-compact 验证真实 Git。并行期间 HEAD 前进到 174d34e7987（Notebook 目录），未触碰本目标文件；并行语音工作等不属于本次差异。

### Red-Green Test Evidence

- O：bun test --timeout 60000 --only-failures test/session/revert-compact.test.ts -t 'text-only assistant suffix' 预期 user edit 实际 before → 1 pass。原同文件恢复和无归属变更 2 pass。合并文件分支后再次 1 pass。
- T：bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'message actions: …'，依次使用 user（2 个短文左键开菜单→2 通过）、user preview（前15行实际出现17个长文本行及末字符→1通过）、assistant（未弹菜单→1通过）、right click（思考尾行、inline 错误被展开→含 gap 3 通过）、confirm（无范围确认→4 通过含取消、busy、无边界）、reveal（计数不含助手→1 通过，补验证清理事件）、redo keeps（末次清空 draft @a→含附件保留与普通 Undo 清理通过）。合跑 -t 'message actions' 13 pass。
- 中间修正：鼠标 pressDown API 和按钮类型、JSX 闭合及 keyed 回调，确认按钮按最后匹配点选，代理草稿按实际文本与附件 URL 观察。旧 chronology redo 依赖 message reverted 字样，改为 Selected message reverted · N total 后 6/6。原工具滚动用多个短用户消息留足滚动距离。

### Verification Commands and Results

- §18 最终 bun test --timeout 30000 --only-failures test/cli/cmd/tui/session-message-render.test.tsx test/routes/session/goal-continuation-card.test.tsx test/routes/session/dialog-message-fork-capture.test.tsx test/routes/session/auto-review-render.test.tsx test/cli/tui/inline-tool-wrap-snapshot.test.tsx test/routes/session/block-tool-collapse.test.tsx（T）：180 pass，0 fail，8 snapshots。bun test --timeout 60000 --only-failures test/session/revert-compact.test.ts（O）20 pass，0 fail。两包 bun typecheck 通过（早期 UI 按钮与 keyed 回调类型已纠正）。
- R4 Gate 13 条见 §18；R5 scoped check 另报旧 prompt 引用未用及解构 use 方法，移除旧引用、通过 context.use() 调用保留导出。根 bun script/guard/gate.ts stop --files packages/tui/src/routes/session/index.tsx,packages/tui/src/routes/session/dialog-message.tsx,packages/tui/test/cli/cmd/tui/session-message-render.test.tsx,packages/tui/test/routes/session/goal-continuation-card.test.tsx,docs/plans/tui-message-disclosure-revert.md,packages/opencode/src/session/revert.ts,packages/opencode/test/session/revert-compact.test.ts,packages/tui/src/context/prompt.tsx,packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx：退出 0，静态选测与规则通过，TUI 25 文件 272 pass；O 全量按工具策略转交 preflight。git diff --check 限本次路径通过。

### Original Feedback-Loop Result

§18 两个临时探针复跑：真实 TUI 80×42 宽71，用户根高19，用户左键 menu=false、模型右键 context=true，1 pass；临时 Git 原同轮撤回及无关编辑均保留，2 pass/7 expect。探针在 D:/Temp/opencode，未进入仓库。

### Actual Secondary and Replacement Path Inventory

唯一链路：消息与按键选择→原 DialogMessage→确认后原 Revert→原事件；查看不调用恢复；真实文件集合控制快照。用户折叠、角色、选区、专属操作、空文件均为输入域分支；保留用户/Timeline/审查/Shell/Redo 及旧记录兼容。失败与未建立边界两项诊断约 2/25（<10%），无新成功备用路径。删除模块状态、重复本地 prompt 引用、无差别 up 和旧单角色模板匹配。无新增依赖、开关、协议或生成物。

### Remaining Unverified Items

未跑 O 全量 preflight、人工终端及生产会话；交互以真实 headless 帧和外部测试传输验证，服务走临时 Git。§20 后续事项保持。

### Implementation rework after round 1

在同一 R5 的 M 选区优先、A 原用户 Retry/草稿归属合同内返工，未新增生产功能、接口、路径或文件。恢复 I 页面内 Prompt 绑定以限定异步回填和提交的生命周期，context/prompt 对释放操作也以 sessionID 校验；有选区时查看入口允许冒泡且父层不执行恢复。旧 #545 说明移回对应测试，移除计划 8 处尾空格，git diff --no-index --check 计划仅报新文件有差异，未列出空白违规。

T 目录 bun test --timeout 30000 D:/Temp/opencode/tui-revert-28063.session.test.ts，外部临时编译同一 Session 测试装配（非仓库测试）。B-01 等待 Retry 时切页：中间实现实际投递到 B 或把 draft B 写成 private A text，修复两条绿；B-02 A 回填→B Redo→A Redo，末次残留 A fill，修复后清空；B-03 拖选至 reveal/hide，根 up 未收到文本，修复后两个入口都收到选区而不触发操作。完整 5 pass。中间回归用外部探针，不为仅中间版本的问题添加永久断言。

复测 §18 T 套件 180 pass、8 snapshots；原 UI 探针 1 pass；T/O typecheck 和同一 9 路径 stop 退出 0，TUI 272 pass，O 全量仍由 preflight 负责。O 本轮仅移动测试注释，前次 20 pass 和 2 个独立快照实验仍适用。原列 8 项新增行修正为下方实际结果，原单处页面 prompt 引用已恢复用于约束异步提交。授权归属及复制优先均为主路径分支，不增加诊断或备用成功路径。

```text
9	5	packages/opencode/src/session/revert.ts
38	0	packages/opencode/test/session/revert-compact.test.ts
19	1	packages/tui/src/context/prompt.tsx
26	11	packages/tui/src/routes/session/dialog-message.tsx
101	64	packages/tui/src/routes/session/index.tsx
262	9	packages/tui/test/cli/cmd/tui/session-message-render.test.tsx
1	0	packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx
1	20	packages/tui/test/routes/session/goal-continuation-card.test.tsx
```

### R5 执行原始记录（实现第 2 轮要求）

执行工具直接返回值；按工作目录列命令与退出码，清掉行尾空格。仓库 F:/ML/PythonAIProject/Claude-Code/opencode/，执行时 HEAD 174d34e79872ba1898da2da727c96ad250f9ccab，固定比较基线仍为 b8eeb4eaad3ac87e63dceea0be89aba30f5292cd。

```text
$ git hash-object -- packages/tui/src/routes/session/index.tsx packages/tui/src/routes/session/dialog-message.tsx packages/tui/test/cli/cmd/tui/session-message-render.test.tsx packages/tui/test/routes/session/goal-continuation-card.test.tsx packages/opencode/src/session/revert.ts packages/opencode/test/session/revert-compact.test.ts packages/tui/src/context/prompt.tsx packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx
51c8f87691dcaceb2a1207072f441490f6771196
64adb59e22e12be609088f751900bb221dbe32bf
96db84266080a751a0ba30d976d006c52a6f2159
fd256d9bf02ded70b830e7541b3002c9584eb8de
92cbd308991cf09a193b8a0951462a6ccb8ed4e6
4963880ab4b5d110c71516c145ce5f9706e9b140
816b39e9942e4afa9ad33490297854161632c25a
6dd46298aae831c6db47c5a38770dd9da4977e74
exit=0
cwd=packages/opencode/
$ bun test --timeout 60000 --only-failures test/session/revert-compact.test.ts
bun test v1.4.4 (38afee6c8)

 20 pass
 0 fail
 131 expect() calls
Ran 20 tests across 1 file. [117.48s]
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 D:/Temp/opencode/tui-revert-28063.session.test.ts
bun test v1.4.4 (38afee6c8)
retry true [ "/session/ses_residency/revert" ]

D:\Temp\opencode\tui-revert-28063.session.test.ts:
retry false [ "/session/ses_residency/revert" ] draft B

 5 pass
 0 fail
 16 expect() calls
Ran 5 tests across 1 file. [3.58s]
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 D:/Temp/opencode/tui-revert-28063.compiled.test.ts
bun test v1.4.4 (38afee6c8)
width + user layout 71 19

D:\Temp\opencode\tui-revert-28063.compiled.test.ts:
{
  context: true,
  menu: false,
}

 1 pass
 0 fail
 2 expect() calls
Ran 1 test across 1 file. [2.96s]
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 --only-failures test/cli/cmd/tui/session-message-render.test.tsx test/routes/session/goal-continuation-card.test.tsx test/routes/session/dialog-message-fork-capture.test.tsx test/routes/session/auto-review-render.test.tsx test/cli/tui/inline-tool-wrap-snapshot.test.tsx test/routes/session/block-tool-collapse.test.tsx
bun test v1.4.4 (38afee6c8)

 180 pass
 0 fail
 8 snapshots, 1416 expect() calls
Ran 180 tests across 6 files. [37.20s]
exit=0
cwd=packages/tui/
$ bun typecheck
$ tsgo --noEmit
exit=0
cwd=packages/opencode/
$ bun typecheck
$ tsgo --noEmit
exit=0
cwd=.
$ bun script/guard/gate.ts stop --files packages/tui/src/routes/session/index.tsx,packages/tui/src/routes/session/dialog-message.tsx,packages/tui/test/cli/cmd/tui/session-message-render.test.tsx,packages/tui/test/routes/session/goal-continuation-card.test.tsx,docs/plans/tui-message-disclosure-revert.md,packages/opencode/src/session/revert.ts,packages/opencode/test/session/revert-compact.test.ts,packages/tui/src/context/prompt.tsx,packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx
[gate] … 选测试  静态依赖图 · 9 个文件
[gate] … 规则检查  本会话 9 个文件
[gate] ✓ 选测试  静态依赖图 · 9 个文件  26.6s
[gate] ✓ 规则检查  本会话 9 个文件  2m23s
[gate] – 测试  packages/opencode · 全量  本地不跑全量，转交 preflight
[gate] … 测试  packages/tui · 25 个文件 · 静态依赖图
       测试 193 个用例  30.0s
[gate] ✓ 测试  packages/tui · 25 个文件 · 静态依赖图  272 通过  34.3s
exit=0
```

### Commit gate

首次 commit --only 被新增行平均长度拒绝（D: 48.92 > 42）。只拆开 D 的对象和过滤表达式，去空白后的字符序列与审计版本一致，平均 35.68。最终 D +41/-11，Git blob 7d25b6c056da6582ca92b2c56ae08c932ebb3d2c；其余 7 个代码与测试文件保持上表 blob。复跑 T 套件 180 通过、5 个隔离交互用例通过、T typecheck、完整 9 路径 stop（TUI 272 通过）与 git diff --check 均通过。

## 24. Implementation Audit Record

|Round|Plan revision|Full original scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|1|R5|yes|B-01、B-02、B-03|N-07、N-08、Follow-up 见原文|BLOCK|ses_d7f5b87ecffe2pUdAp69IWS8MM|

#### implementation R5 · 1 · ses_d7f5b87ecffe2pUdAp69IWS8MM

## Blocking findings

### B-01 Retry 等待期间切换会话，会把原会话的消息发送到新会话

- **Violated invariant:** A；保留原用户 Retry 行为，输入回填必须属于发起操作的会话。
- **Evidence class:** reachable
- **Producer and execution path:** 在会话 A 对用户消息选择 Retry，等待 Revert 请求期间切换到会话 B。请求完成后，原回调继续执行 `setPrompt` 和 `submit`。新增的 `refillPrompt` 读取当前路由和应用级 PromptRef，此时两者均已指向 B。
- **Source evidence:** `packages/tui/src/routes/session/dialog-message.tsx:85–107`；`packages/tui/src/routes/session/index.tsx:555–560,1133–1135,1761–1762`；`packages/tui/src/context/prompt.tsx:16–20`；`packages/tui/src/context/route.tsx:39–41,59–61`；`packages/tui/src/component/prompt/index.tsx:723–729,1156,1331–1344`。
- **Canonical-plan evidence:** R5 §7 A、§10 第 3、5 项、§14、§16 S7。
- **Responsibility owner:** Session 的回填与提交回调，以及 PromptRefProvider 的当前输入归属。
- **Concrete behavioral consequence:** B 原本为空时，A 的消息正文和附件会作为 B 的新请求提交；请求失败的回填路径也可能覆盖 B 已有的草稿。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `index.tsx:549–552,1937–1938` 使用 Session 实例内的 `prompt`。A 卸载时旧引用被清除，迟到的回填不会写入 B。虽然旧提交回调同样读取全局引用，但 B 输入为空时会在基线 `component/prompt/index.tsx:1125` 返回。此次修改使 A 的内容实际进入 B。
- **Round basis:** 实现审计首轮，新增跨会话写入及错误提交。
- **Minimal correction direction:** 让回填和自动提交共同受发起操作时的 Session 归属约束，并用挂起 Revert、切换会话后再完成请求的真实交互测试验证。

### B-02 其他会话的 Redo 会释放当前仍有效的 Undo 回填归属

- **Violated invariant:** A；普通 Undo 回填跨页面保留，恢复结束时正确清理本会话未修改的回填。
- **Evidence class:** reachable
- **Producer and execution path:** A 执行 Undo，产生非空回填；切换至已有撤回边界的 B，在 B 执行末次 Redo，随后返回 A 执行末次 Redo。`releaseRefill` 对输入清空检查了 `sessionID`，但对归属记录的删除没有检查。
- **Source evidence:** `packages/tui/src/context/prompt.tsx:16–26`；`packages/tui/src/routes/session/index.tsx:1234–1246,1264–1273`；`packages/tui/src/component/prompt/index.tsx:152,711–729`；`packages/tui/src/app.tsx:396–407,1252–1255`。
- **Canonical-plan evidence:** R5 §9 输入回填生命周期、§10 第 5 项、§16 S7。
- **Responsibility owner:** PromptRefProvider 的 `releaseRefill`。
- **Concrete behavioral consequence:** B 的 Redo 保留了 A 的文字，却删除了 A 的回填归属。返回 A 后，原用户消息已经恢复，输入框仍保留同一条回填，用户可以误将已恢复的消息再次发送。这个场景也可通过不挂载 Prompt 的子会话 B 触发。
- **Pre-R1 baseline behavior on the same path:** 基线 `index.tsx:1263–1268` 的末次 Redo 使用当前 Session 的本地 Prompt 引用清空输入。若 B 为不挂载 Prompt 的子会话，B 不影响 A 的暂存输入，返回 A 后其末次 Redo 仍能清空回填。
- **Round basis:** 实现审计首轮，R5 新增归属状态引入的普通 Undo/Redo 回归。
- **Minimal correction direction:** 释放回填归属时同样核对所属 Session，并在 S7 增加切换期间另一会话实际执行 Redo 的场景。

### B-03 在 Click to reveal / hide 上结束拖选，会阻断自动复制

- **Violated invariant:** M；选区优先，原有复制行为保持有效。
- **Evidence class:** reachable
- **Producer and execution path:** 启用自动复制时，用户从消息正文开始拖选，在新增的 `Click to reveal` 或 `Click to hide` 文本上释放鼠标。OpenTUI 将释放事件发送给鼠标所在的组件，该组件先执行 `stopPropagation()`，随后才检查选区并返回。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:1895,1909–1915`；`packages/tui/src/app.tsx:1237–1240`；`packages/tui/src/util/selection.ts:26–43`；`node_modules/@opentui/core/index-b5dpwnes.js:1258–1264,9318–9327`。现有 `packages/tui/src/ui/dialog.tsx:51–56` 也明确规定选区释放必须继续向复制处理器冒泡。
- **Canonical-plan evidence:** R5 §7 M、§10 第 2、4 项、§16 S1/S6。
- **Responsibility owner:** 撤回卡片的查看入口与父级恢复点击处理器。
- **Concrete behavioral consequence:** 释放时不会展开或恢复消息，但 App 收不到复制事件，选中的内容没有进入剪贴板。现有 S1 仅验证消息菜单与选区的互斥，未覆盖新增查看入口。
- **Pre-R1 baseline behavior on the same path:** 基线撤回卡片内部没有这层截断鼠标释放事件的处理器，释放事件可以继续传递给 App 的自动复制处理器。
- **Round basis:** 实现审计首轮，新增交互阻断既有复制路径。
- **Minimal correction direction:** 让带选区的释放事件经过撤回卡片时保持冒泡，同时禁止父级触发恢复确认；仅消费真正的查看点击。

## Non-blocking findings

### N-07 新计划文件有八处行尾空格

`docs/plans/tui-message-disclosure-revert.md:22,24,26,28,30,32,38,40` 存在行尾空格。

本轮独立执行的 Git 检查结果：

- 已跟踪的八个代码及测试文件：`git diff --check` 通过。
- 尚未跟踪的计划文件：单独执行 `git diff --no-index --check` 返回 3，报告上述八处问题。

计划 §23 的范围检查没有覆盖这个尚未跟踪的文件。提交前应清理并重新检查完整范围。

### N-08 原有测试注释与用例错位

`packages/opencode/test/session/revert-compact.test.ts:1175–1177` 的原有 `#545` 注释描述的是没有工具归属的 ambient patch 测试。插入新测试后，该注释现在紧邻纯文本撤回恢复测试，原对应测试移到了第 1214 行。

属于测试记录位置问题，不影响执行结果。

## Follow-up

以下事项维持原范围，不要求本轮扩大修改：

- 历史撤回记录缺少 `revertedPaths` 时的目录恢复语义，见 `packages/opencode/src/snapshot/index.ts:394–405`。
- 禁用自动复制时，Shell 专属右键处理与既有选区清除时序之间的冲突，见 `packages/tui/src/routes/session/index.tsx:3416–3425`。
- Timeline 继续使用原有用户消息入口及可操作范围，见 `packages/tui/src/routes/session/dialog-timeline.tsx:25–40`。

## Rejected speculation

- **必须增加 hidden 字段、HTTP API 或重新生成 SDK：** 现有 Revert 接口已经接受助手消息 ID，服务能够按该边界处理后续消息。
- **模型消息撤回只能按整个用户轮次恢复：** 无 `partID` 时，现有服务从指定 `messageID` 开始读取历史，文件恢复范围由实际 Patch 和工具归属决定。
- **需要独立的用户消息折叠组件或另一套测量算法：** 当前实现能够沿用现有用户卡片、OpenTUI 换行测量和 Session 交互状态。
- **需要改造快照引擎：** 新建空文件范围的恢复点由 SessionRevert 决定，在该责任位置处理即可。
- **必须移除应用级回填归属状态：** 跨页面保留回填身份有实际需求。B-01、B-02 针对归属的使用和释放边界，现有证据支持在该边界内修正。

## Requirement and traceability coverage

本轮按固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 核对了 R5 计划、实际 Git 差异、九个目标文件及其关联的生产者和消费者。当前计划修订与批准修订均为 R5，§22 已记录第五轮计划审计批准。

### 原始需求覆盖

| 需求 | 审计结果 | 主要证据 |
|---|---|---|
| 超过 17 个视觉行，默认展示前 15 行 | 覆盖 | `index.tsx:2102–2106,2147–2154`；S2 |
| 左键折叠、短消息左键不弹菜单 | 覆盖 | `index.tsx:2128–2132`；S1、S2 |
| 用户右键保留四项、Goal 仅保留 Revert | 覆盖 | `dialog-message.tsx:163`；S1 |
| 附件、徽章、排队标识独立展示 | 覆盖 | `index.tsx:2155–2201`；S2、原窄屏测试 |
| 助手正文、内部间隙、思考及普通工具右键 | 覆盖 | `index.tsx:2383–2387,2540–2542,3226–3229`；S3、S4 |
| Shell 与审查行专属动作 | 覆盖 | `index.tsx:2982–2991,3416–3425,3523` |
| 选区优先及复制 | **部分覆盖，B-03** | S1 覆盖消息菜单路径，查看入口仍阻断复制 |
| 助手仅 Revert、确认范围、取消和后端失败反馈 | 覆盖 | `dialog-message.tsx:54–78`；S5 |
| 撤回实际影响后续模型上下文 | 覆盖 | `revert.ts:181–225`；`session/prompt.ts:1533–1535`；`message-v2.ts:1451–1454` |
| 暂撤只读查看、边界变化及清理 | 覆盖 | `index.tsx:1767–1789,1874–1968`；S6 |
| 助手撤回保护草稿、普通回填正确释放 | **部分覆盖，B-01、B-02** | S7 覆盖正常切换，未覆盖迟到回填和其他会话 Redo |
| 纯文本后缀不建立文件恢复点 | 覆盖 | `revert.ts:129–139`；S0 |
| 有实际文件的后缀继续沿用原恢复处理 | 覆盖 | `revert.ts:94–139`；已有 Git 工作流测试 |

### 用户卡片实际展示

实现选择的是**保留原用户消息卡片，在正文下方增加工具卡片风格的灰色操作提示**。附件和状态继续显示在提示之后。

折叠状态：

```text
▌
▌  用户消息第 1 行
▌  用户消息第 2 行
▌  ...
▌  用户消息第 15 行
▌
▌  Click to expand
▌
▌  File  example.ts
▌
```

展开状态：

```text
▌
▌  用户消息第 1 行
▌  ...
▌  用户消息第 15 行
▌  用户消息第 16 行
▌  ...
▌  用户消息最后一行
▌
▌  Click to collapse
▌
▌  File  example.ts
▌
```

这部分符合原始交互需求。

### R5 修订及实际差异

实际任务范围为 **4 个生产文件、4 个测试文件和 1 份计划文档**。八个已跟踪文件相对固定基线合计 `+449/-111`，与计划 §23 的分文件统计一致。

- R5 新增的 PromptRefProvider 实例状态具有跨页面生命周期依据，仍需解决 B-01、B-02。
- 按键比较函数和内联测试编译名单相互对应，服务于现有类型及 Guard 约束。
- Goal 菜单的源码匹配测试改由真实菜单交互验证，原徽章约束保留。
- 工具滚动测试改用多条短历史消息，保留原有滚动和预览断言。
- 上轮 N-06 已处理。S6 在 `session-message-render.test.tsx:459–468` 增加了 `hidden` 消息清理事件，能够区分恢复与清理路径。
- 并行的 Notebook、语音和其他计划变更不属于本次任务差异。

## Primary-path and fallback verdict

**撤回与折叠的主路径成立，输入归属和选区事件路径仍有阻断问题。**

核心撤回链保持统一：

```text
消息右键
  → DialogMessage
  → 助手撤回确认
  → 既有 SDK session.revert
  → SessionRevert
  → 同步撤回边界
  → 后续 prompt cleanup
  → hidden: undo
```

暂撤查看仅改变本地显示状态。纯文本后缀在实际文件集合为空时跳过新恢复点，保留原有消息撤回和历史记录兼容路径。

未发现新增替代成功路径、失败后伪造本地撤回、重复消息过滤算法或新的恢复机制。失败提示和目标边界不匹配提示均属于诊断路径，未发现超过诊断预算的情况。

## Code quality verdict

**未通过。**

主要原因是三个可达行为缺陷，分别涉及异步回填生命周期、跨会话状态释放和鼠标事件传播。

本轮还核对了生产代码及测试中的新增类型、条件分支、编译依赖和服务调用。未发现新增 `any`、生产类型抑制、权限放宽或额外协议依赖。

验证状态：

| 检查 | 状态 |
|---|---|
| 固定基线及实际 Git 差异 | 已独立核对 |
| 八个已跟踪文件 Git whitespace 检查 | 通过 |
| 新增计划文件 whitespace 检查 | 发现八处，见 N-07 |
| 红绿用例及原始反馈探针源码 | 已检查 |
| TUI 180、服务 20 个测试 | §23 记录通过，本轮未独立复跑 |
| 两包 `bun typecheck` | §23 记录通过，本轮未独立复跑 |
| R5 scoped Guard | §23 记录通过，本轮未独立复跑 |

本轮审计权限限定为只读 Git 检查和源码检查，其他 Shell 命令需要另行授权。上述测试、类型及 Guard 的记录不能替代独立执行结果。

## Release verdict

**BLOCK — R5，实现审计第 1/3 轮，全范围。**

- Canonical plan：`docs/plans/tui-message-disclosure-revert.md`
- Approved revision：`R5`
- Baseline：`b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`
- Blocking findings：`B-01`、`B-02`、`B-03`
- Non-blocking findings：`N-07`、`N-08`

当前实现不可标记为 `verified`，不可进入提交阶段。修正三个阻断项并补充对应的行为验证后，按仓库规定重新进行全范围实现审计。

|2|R5|yes|No blocking findings；待核验运行证据|N-07/08 已解决|BLOCK|ses_d7f5b87ecffe2pUdAp69IWS8MM|

#### implementation R5 · 2 · ses_d7f5b87ecffe2pUdAp69IWS8MM

## Blocking findings

No blocking findings.

R5 本轮返工已解决上次实现审计的三个阻断项。全范围源码复审未发现新增阻断性缺陷。独立运行验证仍待完成。

### 上轮阻断项复核

| 编号 | 复核结果 | 依据 |
|---|---|---|
| B-01 Retry 跨会话错误回填和提交 | **已解决** | `packages/tui/src/routes/session/index.tsx:555–567,1140–1141,1767–1768` |
| B-02 其他会话 Redo 错误释放回填归属 | **已解决** | `packages/tui/src/context/prompt.tsx:21–26` |
| B-03 查看入口阻断自动复制 | **已解决** | `packages/tui/src/routes/session/index.tsx:1886–1888,1916–1921` |

**B-01：** 恢复页面实例内的 Prompt 引用后，旧 Session 卸载会清除该引用。迟到的 Retry 回填和提交均受原页面生命周期限制。普通消息菜单及 Timeline 使用同一组回调。

**B-02：** `releaseRefill` 在任何清空或释放操作之前检查 `sessionID`，其他会话的 Redo 无法删除原会话的回填归属。

**B-03：** 查看入口先检查选区，再决定是否停止冒泡；父级恢复处理器同样检查选区。因此拖选释放可以继续传递给 App 的复制处理器，同时避免触发恢复确认。

上述三项修正都落在原有责任位置，符合 R5 已批准的行为合同。

## Non-blocking findings

上轮两个非阻断项均已解决。

- **N-07 已解决。** 独立检查新增计划文件，原八处行尾空格已清除，Git 未报告空白违规。
- **N-08 已解决。** `packages/opencode/test/session/revert-compact.test.ts:1213–1215` 的原有注释已重新对应 ambient patch 测试。

本轮没有新增非阻断项。

## Follow-up

维持上一轮确定的范围：

- 历史快照缺少 `revertedPaths` 时的目录恢复语义。
- 禁用自动复制时，Shell 专属右键与既有选区清除时序之间的冲突。
- Timeline 既有用户消息入口和操作范围。

这些事项均沿用已有行为，不要求本轮扩大修改。

## Rejected speculation

- **新增永久隐藏字段、SDK 或 HTTP API：** 现有 Revert 已支持按助手消息 ID 指定撤回边界。
- **重新设计快照引擎：** 空文件集合的恢复点创建已在 SessionRevert 的责任范围内处理。
- **为回填归属建立应用级多会话缓存：** 当前输入框的单一归属及 Session 生命周期已能覆盖已确认场景。
- **为折叠建立独立组件体系：** 原用户卡片、视觉行测量及交互状态已经能够承载需求。
- **要求仅针对中间错误实现的永久测试：** 已检查本轮外部回归探针源码。其五个场景直接针对中间实现引入的问题，符合固定基线与临时验证的区分。

## Requirement and traceability coverage

已重新核对原始需求、R5 完整计划、上一轮实现审计记录、实际差异、相关生产者和消费者，以及所有目标测试文件。

### 原始需求覆盖

| 需求 | 复核结果 | 验证路径 |
|---|---|---|
| 超过 17 个视觉行默认展示前 15 行 | 覆盖 | S2 |
| 用户消息左键展开收缩，短消息左键无操作 | 覆盖 | S1、S2 |
| 用户右键保留原菜单，Goal 仅保留 Revert | 覆盖 | S1 |
| 附件、徽章、排队标识和宽度变化 | 覆盖 | S1、S2、既有窄屏测试 |
| 助手正文、内部空隙、思考、普通工具右键 | 覆盖 | S3、S4 |
| Shell 和审查行专属操作优先 | 覆盖 | 既有工具交互测试 |
| 选区优先及复制事件传播 | 覆盖 | S1、本轮外部探针 |
| 助手仅提供 Revert、确认范围及错误反馈 | 覆盖 | S3、S5 |
| 按选中消息及后续范围影响模型上下文 | 覆盖 | SessionRevert、cleanup、Provider 过滤 |
| 暂撤查看、重新隐藏、Redo 和清理 | 覆盖 | S6 |
| 独立草稿及附件保留、普通 Undo 回填清理 | 覆盖 | S7、本轮外部探针 |
| 纯文本等空文件范围不建立文件恢复点 | 覆盖 | S0、临时 Git 实验 |

### 本轮返工验证

直接检查了 `D:/Temp/opencode/tui-revert-28063.session.test.ts:334–359`，包含五个针对上轮问题的场景：

1. Retry 成功响应在切换会话后到达。
2. Retry 拒绝响应在切换会话后到达，保留新会话草稿。
3. A 的 Undo 回填经过 B 的 Redo，返回 A 后正确清理。
4. 拖选在 `Click to reveal` 上结束。
5. 拖选在 `Click to hide` 上结束。

探针挂载真实 Session，使用实际路由切换、模拟鼠标和外部 HTTP 传输，断言能够识别上轮报告的行为差异。

### 文件及修订范围

- 固定基线：`b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`
- 当前 HEAD：`174d34e79872ba1898da2da727c96ad250f9ccab`
- Canonical revision：R5
- Approved revision：R5
- 实际范围：4 个生产文件、4 个测试文件、1 份计划文档。
- 八个已跟踪目标文件合计：`+457/-110`，与计划 §23 返工记录一致。

本轮恢复局部 Prompt 引用、增加归属校验及调整选区事件顺序，均属于已批准合同内的实现返工。未发现需要新增行为修订的范围变化。

## Primary-path and fallback verdict

**通过。**

核心操作仍沿用单一主路径：

```text
消息右键
  → DialogMessage
  → 助手撤回确认
  → 原 SDK session.revert
  → SessionRevert
  → 同步撤回边界
  → 后续 prompt cleanup
  → hidden: undo
```

用户消息折叠和暂撤查看仅改变展示状态。文件处理继续依据既有过滤结果。迟到回填限制、会话归属检查及选区优先属于原有主路径的生命周期和输入条件。

未发现新增替代成功路径、隐藏降级、重复恢复机制或超出预算的诊断分支。

## Code quality verdict

**源码质量复审通过，独立运行验证待完成。**

本轮未发现新增不安全类型断言、权限削弱、测试断言削弱或无依据的生产抽象。

| 验证项目 | 独立核验状态 |
|---|---|
| 固定基线、实际 Git 差异及目标文件范围 | 通过 |
| 已跟踪文件 Git whitespace 检查 | 通过 |
| 新增计划文件 whitespace 检查 | 通过 |
| 上轮三个阻断项的生产路径 | 通过 |
| 五个返工回归探针源码 | 通过 |
| 五个返工探针实际执行 | §23 记录 5 pass，待独立核验 |
| TUI 回归套件 | §23 记录 180 pass、8 snapshots，待独立核验 |
| 服务撤回套件 | §23 记录 20 pass，待独立核验 |
| 两包 `bun typecheck` | §23 记录通过，待独立核验 |
| 九路径 Guard stop | §23 记录通过，待独立核验 |

按照本轮审计权限，已完成只读 Git 和源码检查。仓库内可用的 Guard 缓存记录了测试选择信息，未提供上述成功执行的完整原始结果。外部应用数据目录访问也受到权限限制。

## Release verdict

**BLOCK — R5，实现审计第 2/3 轮，全范围。仅剩独立验证门禁。**

- Blocking findings：无。
- 已解决：B-01、B-02、B-03、N-07、N-08。
- 剩余事项：核验测试、类型检查及 Guard 的实际执行结果。
- 当前无需修改生产代码或扩大 R5 设计范围。

取得上一条消息所请求的运行授权或对应原始执行证据后，即可完成剩余验证并作出正式放行判定。当前暂不进入 `verified` 和提交阶段。

|3|R5|yes|No blocking findings|无新增|APPROVE|ses_d7f5b87ecffe2pUdAp69IWS8MM|

#### implementation R5 · 3 · ses_d7f5b87ecffe2pUdAp69IWS8MM

## Blocking findings

No blocking findings.

R5 第三轮全范围实现审计通过。上一轮唯一剩余的运行验证门禁已完成核验。

## Non-blocking findings

无新增非阻断项。

此前的 B-01、B-02、B-03、N-07、N-08 均保持已解决状态。本轮相对第二轮只增加了验证证据与审计记录，八个生产及测试文件的实际差异完全一致。

## Follow-up

以下既有行为维持原范围：

- 历史快照缺少 `revertedPaths` 时的目录恢复语义。
- 禁用自动复制时，Shell 专属右键与原有选区清除时序之间的冲突。
- Timeline 原有用户消息入口和操作范围。

均不阻断本次发布。

## Rejected speculation

- 无需增加 hidden 字段、HTTP API 或重新生成 SDK。
- 无需改造快照引擎或引入独立文件恢复机制。
- 无需新增用户消息卡片体系或多会话回填缓存。
- 验证后 HEAD 前进到 `fdf70afbc0f`，属于独立的语音重试提交。已通过 Git 核实该提交没有修改本次九个目标路径，相关 Prompt 组件差异也与第二轮审计时一致。

## Requirement and traceability coverage

本轮重新核对了完整原始需求、R5 计划、固定基线、实际差异、关联生产者与消费者、行为测试和新增运行记录。

| 需求 | 结果 | 验证路径 |
|---|---|---|
| 超过 17 个视觉行默认展示前 15 行 | 通过 | S2 |
| 用户消息左键展开收缩、短消息左键无操作 | 通过 | S1、S2 |
| 用户右键保留完整菜单，Goal 仅保留 Revert | 通过 | S1 |
| 附件、徽章、排队标识及宽度重排 | 通过 | S1、S2、既有布局测试 |
| 模型正文、内部空隙、思考及普通工具右键 | 通过 | S3、S4 |
| Shell、审查行专属动作与选区复制 | 通过 | 原交互测试、返工探针 |
| 模型仅 Revert、范围确认、取消及错误反馈 | 通过 | S3、S5 |
| 撤回实际影响后续模型上下文 | 通过 | SessionRevert、cleanup、Provider 过滤 |
| 暂撤查看、重新隐藏、恢复及清理 | 通过 | S6 |
| 独立草稿保护及跨会话回填归属 | 通过 | S7、返工探针 |
| 纯文本等空文件范围不建立文件恢复点 | 通过 | S0、Git 实验 |

### 执行证据一致性

已直接读取 `docs/plans/tui-message-disclosure-revert.md:923–1004` 的原始执行记录，并独立运行只读 Git 检查。

| 文件 | 当前 Git 对象哈希前缀 | 与运行记录一致 |
|---|---|---|
| `session/index.tsx` | `51c8f87691d` | 是 |
| `dialog-message.tsx` | `64adb59e22e` | 是 |
| `session-message-render.test.tsx` | `96db8426608` | 是 |
| `goal-continuation-card.test.tsx` | `fd256d9bf02` | 是 |
| `session/revert.ts` | `92cbd308991` | 是 |
| `revert-compact.test.ts` | `4963880ab4b` | 是 |
| `context/prompt.tsx` | `816b39e9942` | 是 |
| `inline-tool-wrap-snapshot.test.tsx` | `6dd46298aae` | 是 |

八个文件均使用完整的 40 位 Git 对象哈希逐项比较，全部匹配。

实际范围保持为 **4 个生产文件、4 个测试文件、1 份计划文档**。八个已跟踪文件相对固定基线合计 `+457/-110`。

## Primary-path and fallback verdict

**通过。**

消息撤回继续使用单一权威路径：

```text
消息右键
  → DialogMessage
  → 助手撤回确认
  → 既有 SDK session.revert
  → SessionRevert
  → 同步撤回边界
  → 后续 prompt cleanup
  → hidden: undo
```

用户消息折叠和暂撤查看仅改变展示状态。文件恢复点由 SessionRevert 根据实际过滤后的文件集合决定。

未发现替代成功路径、失败后伪造本地撤回、重复恢复机制、责任外泄或超出预算的诊断分支。

## Code quality verdict

**通过。**

本轮依据新增的原始执行输出、退出码、实际测试源码和独立 Git 哈希比对完成验证。Bun 命令采用已提供的原始执行记录核验，本轮未重复执行。

| 检查 | 核验结果 |
|---|---|
| 固定基线及完整目标差异 | 通过 |
| 八个文件完整 Git 对象哈希 | 8/8 匹配 |
| Git whitespace 检查 | 通过 |
| 服务撤回测试 | 20 pass，0 fail，131 assertions |
| B-01～B-03 返工探针 | 5 pass，0 fail，16 assertions |
| 原始 TUI 交互探针 | 1 pass，0 fail |
| TUI 六文件回归套件 | 180 pass，0 fail，8 snapshots |
| `packages/tui` 类型检查 | exit 0 |
| `packages/opencode` 类型检查 | exit 0 |
| 九路径 Guard 规则检查 | 通过 |
| Guard TUI 受影响测试 | 25 个文件，272 pass |

Guard 将 `packages/opencode` 全量测试交由 preflight，符合 `script/guard/gate.ts:304–315` 的既有执行策略。

## Release verdict

**APPROVE — R5，实现审计第 3/3 轮，全范围。**

- Canonical plan：`docs/plans/tui-message-disclosure-revert.md`
- Approved revision：`R5`
- Baseline：`b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`
- Audited HEAD：`fdf70afbc0f2f606afb68888976e174cb9e3c2a3`
- Blocking findings：无。
- Non-blocking findings：无新增。
- Verification gate：通过。

批准范围仅限本次核验的 R5 实际差异。主流程可以登记本轮独立审计结果，将状态推进至 `verified`，随后按已授权的九个目标路径执行提交，保留其他并行工作的变更。
