# Canonical Implementation Plan: 子代理模型选择

> Status: verified
>
> Revision: R14
>
> Approved revision: R14
>
> Audit mode: full-scope
>
> Requirement source: 用户的 OpenCode DEV 移植需求及附带的 v2.6.3 参考
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-24

## 1. Verbatim Requirement

“将相应的上游2.X的版本中的一些各种修改内容，适当的精准去移植以及实现在我们的Open Code DEV的这个主线里面。当然，你需要去构建独立的分支PR，不要去推到主分支里面。按照Document里面的Guide里面的Workflow点Markdown去进行。那我希望整体避免实现过度冗余。然后同时按照我的理解，修改的核心内容就两方面，一方面是暴露一个模型这个工具，这个工具是只在Code Mode里面去调用即可，也就是它Code Mode Only。然后与此同时，相应的这个Subagent，按照我的理解也是做对应的类似的操作即可，就是调用的时候模型可以去选择对应的模型，然后同时能够支持用户去配置那个YAML的时候，它解析的时候能够解析最对应的那个模型。避免过度冗余实现，然后同时可以进行精准的有效的实现，按照Workflow流程去进行。然后最终验收标准是我们推上C，就是最终是推到PR PR，而且要求PR的内容通过，如果不通过需要去进行返工或者进行重试。如果是返工的话，就需要返工，也就是撤回对应的Commit到工作区，然后进行调整，调整完之后Force提交。”

用户补充：“所有功能尽量复用；确需新增时，尽量采用已固定的上游方法逻辑，不自行造轮子。” 独立 PR 以 Guard 通过为验收，不合并。

2026-12-22 用户修订（继续 PR #19）： “你不得新增新的属性定义。而且按照我的理解，像是Notebook这种工具，它不就是单独的吗？它是怎么注入的呢？” “没有人让你彻底隐藏。” “本身就是应当和Notebook工具使用同样的逻辑内容。可以的话，请你适当，必要的话你也可以适当检查一下Notebook工具那个名字能不能改成is execute tool，就是或者execute prefer什么tool。这样的话就直接去复用它，然后去让它的逻辑，就是说让它去显示什么什么，就是显示X，就是做统一注入，不要去给我加很多逻辑。按照我的理解，你这样的话你只需要去修改两三行，就比如说你把Notebook这个名字改成execute或者什么什么的一些名字，然后你下面最多就在它注册的工具列表里面再去加一行就OK，你这样两行就结束。” “请你按照Pony Tail的原则进行修改。也就是你可以在你的工作区里面，将相应的Commit撤回到本地的暂存区，然后去进行调整、调整、修改，然后再次重启，就是按照完整按照Workflow进行，然后再次重新进行，把你的那个com-把你那个PR的对应的Commit去覆盖，Force提交，或者说Force的Push，Push到你自己的那个分支里面，不要Push到新的分支，而是Push到你PR的既有分支里面，然后去更新对应的PR。” “先撤回旧提交，然后再去更新调整审计。”

2026-12-22 21:19 用户再次确认发布方式：“请你将你的分支rebase到新的上面。” R9–R11 的发布父节点更新为最新 DEV，原分支与 PR 不变。

2026-12-22 当时行为是与 Notebook 同一模式分流（当时 OFF 允许直接 models）；2026-12-24 的后续原文覆盖 OFF 的产品行为，ON 的原统一选择过滤规则、权限和替代 Execute 继续生效。

2026-12-24 用户原文（Dot 会话 13:56:21 JST）：

> OK，1的话你可以进行相应的调整。2的话呢，我的理解是你不需要调整，因为Default本身反正我不觉得说你应该调整2这个。然后对于3这个，我认为是关闭Code Mode之后，它就可以把这个参数隐藏了。以及这些说明都隐藏了，也就是说这个字段，这个Prompt对应的这个提示字段，它本身就是一个可插入式的。如果Code Mode是打开的，它就插入。Code Mode是关闭的，那就关闭这个模型选择的功能。你可以进行完整的这个PR的工作树的拉取，拉取到你本地之后，我的理解是这样的，你刚刚说它符合Polytail，但是我的理解Polytail Polytail不只是你说的那些东西，它还有说希望说有一些东西的修改，在尽量在根源处修改，不要在下游泛化处这个影影响泛化的地方去进行修改。然后同时相应的这个修改应当降低它应用这个优化呀，一些修改的这个门槛，而避免说非得在某些非常非常极其特别的一些情况下才能享受到一些收益，享受到一些内容。对，差不多是这种思路。所以现在需要你做一件事情，就是说把那个工作树拉下来，然后同时去进行调整。然后如果有一些内容你认为是那些内容引入了一些问题，那你可以将其修改撤回到共同基线的那个一些Hunk段。对，也就是最终，如果你觉得某一些逻辑不合适，那你应该考虑的是说把这个其实让在你的新的commit里面，把那个内容撤回到共同基线段，而不是说又改成一个其他的版，又改成一个其他的这个和原来的相似，但又不完全一样的版本。我这个意思不是说你相对于共同基线不能改，而是说你这个内容，你如果觉得它本身共同基线更好，那你就直接把它去那个对应的Hunk还原成共同基线，而不是说你想还原，但你还原了一半，然后又又又又创造了一些新的Diff。对，反正我们的核心目标就是说以尽量小，尽量不是尽量小，就是相对于共同基线，尽量少的这个Hunk改动，以及更加精简泛化的这种改动来使获得这些收益。同时避免去增加过多的一些这个参数传递以及这种不必要的中间变量持有，还有创造这种不必要的内存开销

2026-12-24 用户原文（Dot 会话 13:57:18 JST）：

> 按照完整的Workflow来走，然后最终提交，最终你的内容，就是你拉取，然后去按照Workflow走完之后你进行分支的更新以及Commit，然后就是Commit到那个对应的那个PR的分支里面，这样PR就会更新。不要创建新的PR。或者新的分支。不需要合并到主线，只操作对应的Commit的PR。

2026-12-24 用户原文（Dot 会话 14:02:26 JST）：

> 哦，是这样的，我发现这个对应的这个Commit内容，它好像有Conflict，所以你可以去进行Rebase一下。

2026-12-24 用户原文（Dot 会话 14:02:49 JST）：

> Rebase的话，你可以这样，就是把之前的Commit去，就是把整个机，就是把整个Commit或者整个PR都去Rebase到对应的一个最新版，然后再去把这个Commit回放出来，然后再去构建你的Commit，然后这样两个Commit，最后你Force提交就OK。

最新目标：Mode OFF 时关闭原生 models 查询以及 Task 显式调用选模（参数和字段说明均不展示，显式传参拒绝）；普通 Task、YAML 角色模型及已有 child 选择不受影响。Mode ON 保持批准的 Notebook 式统一分流（原生 Execute 可用时优先 Execute；既有 keep_tools、权限与同名扩展规则不变）。用户明确放弃本轮对具名 default 并发续调问题的额外调整；现有 default 逻辑及串行回归原样保留。确认第一性修复聊天模型分类、精简共同基线 diff 并验证目录工作量。目标终态 verified-implementation-and-commit，旧提交纯 rebase 到最新 DEV，第二个 commit 修订，精确 force-with-lease 更新原 PR 分支，不新建分支/PR，不合并主线。

## 2. Explicit Non-Goals

目标是 fork 日常 CLI 的现有 task/execute 路径。原生 V2 builtins 当前没有 Code Mode（core/src/tool/builtins.ts 明列后续工作），不移植整套 V2 runtime/插件和非聊天模型商店。不改 CLI 全局模型字符串、整个 Provider.list/getModel 的兼容合同、SDK/HTTP 端点实现（统一 Registry 列表仅在 Mode ON 含原生 models）、模型权限策略、订阅凭据、调度、后台作业生命周期；不新增属性、开关、依赖、状态表或修改已被用户暂缓的 default 恢复逻辑。独立分支，不合并。

## 3. Repository Context

基线 94326a224577f5e4360674d9ebd523a260e65b9c，dev1-smark，干净克隆后建立 subagent-model-selection。R9 保留该原始需求固定基线，发布父提交更新为 DEV 已有 tip `661e14932026785a6feb33b569f20d9116534164`；同一远程 PR 分支、单提交，用户旧提交只撤回一次，独立当前检出用于在上游现有内容之上验证。适用 AGENTS.md 根/packages/opencode/test 与包级，CONTEXT.md V1 Session/Agent/Provider 分工、docs/adr/README.md（唯一 ADR 为 triage）、workflow、first-principles-planning、first-principles-engineering、canonical-plan 与 tdd。使用包内 bun test、正常 hooks、中文 conventional commit。

当前发布共同基线为远端 DEV `0bef02f5688b73f60c1b1c6c9096bc7805514caf`；原始固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 不变。原 PR 头 `a8221a8c23d766bf047d281697de5c6281b61980` 与 DEV 的 merge-base 为 `661e149`；已实际 fetch，干净 detached 工作树执行 `git rebase --onto 0bef02f 661e149 HEAD`，唯一冲突 execute.test.ts 的夹具同时保留 DEV echo/Config/Database 与 PR Provider.node/providerLayer：echo 仍为第六个参数，providerLayer 第七个参数、仅目录测试传入；其余变动自动回放，纯提交 `2f497ea55789903d244a7f31bf2b97c755dbf869`。git range-diff 确认唯一实质回放变化为该夹具合并；真实 Execute 测试 91 pass/0 fail/1006 assertions（22.40s）。此提交不带本轮修改；工作树无其他用户改动。最新 user 指示采用两提交并 force-with-lease，推送前重核远端 head/base。适用 repo AGENTS、opencode/test/schema AGENTS、CONTEXT、唯一 ADR、Workflow、first-principles-planning、policy、template；本 checkout 的 .opencode/skills 缺 diagnosing-bugs 与 tdd，环境已列技能也无二者，按 policy 的同等 red-green 条款执行并如实记录。

## 4. Files and Evidence Read

参考固定 anomalyco/opencode v2.6.3 的 schema/src/model.ts Ref.parse、core/src/model.ts resolveRef、core/src/tool/plugin/{subagent,opencode}.ts。它们提供引用分隔、override 优先、同代理继续已有选择、注册表和分页的语义；保留 fork 已有工具名、配置键和命名空间。fork packages/opencode/src 下的 config/{agent,markdown}.ts、agent/agent.ts、provider/provider.ts、tool/{task,tool,registry,code-mode,selection}.ts、session/{session,prompt,tools}.ts、session/llm/request.ts、cli/cmd/{models,debug/agent.handler}.ts、server/routes/instance/httpapi/handlers/experimental.ts；core/src/{model,tool/builtins,v1/config/agent}.ts、schema/src/model.ts；test/{tool/task,session/execute,config/config}.test.ts、test/fake/provider.ts（均为 observed）。临时 Bun 1.4.4 执行基线 ModelV2.parse("gateway/vendor/model#high") 得 modelID "vendor/model#high"；目标是 ID "vendor/model" 与独立 variant "high"。tool/task.ts 实际 schema 没有 model。

R7 增补证据：`plugin/index.ts` 内置 `VscodeBridgePlugin` → `plugin/vscode-bridge.ts` 六个 tool → `tool/registry.ts` plugin.list/fromPlugin 以及原生 Tool.init + builtin → `session/tools.ts` inventory/eligible/catalog/executeOnly → `tool/code-mode.ts` searchOnly → `packages/codemode/src/tool-runtime.ts` prepare/searchIndex；原生 `runtimeParameters` 来自 `tool/tool.ts` 的原始 Decoder，插件 wrapper 不提供；`cli/cmd/debug/agent.handler.ts` 和 `server/routes/instance/httpapi/handlers/experimental.ts` 均正常读 registry；`session/tools.ts` 的 context.extra 已携带本轮 model；`util/record.ts` 为既有 type guard。R6 精确 head e31905b 已在隔离工作区按用户授权 reset --soft 到固定 R1 基线 94326a2，所有原改动保留。Ponytail 原则：删除重复注册、调用和临时装配，复用既有共享谓词与测试，不增属性和配置。

本轮新增当前源码证据：`core/src/models-dev.ts:73–122`、`core/src/v1/config/provider.ts:24–96` 与 V1 `provider/provider.ts:1424–1438,1615–1667,1820–1948,2156–2209,2332–2355` 均无用途型字段；实际 API id/family 与输入/输出模态已有明确来源，config alias 真实 API id 独立于 registry key。`test/tool/fixtures/models-api.json` 5634 条记录、159 provider；67 条明确 Embedding/Reranking 的条目文本模态，另 18 条经官方模型合同确认的检索记录被目录描述误写为通用助手（Voyage 10、BGE 7、NV-EmbedCode 1）；22 条输出文本却无文本输入（音频/视频）。`tool/task.ts:69–99,120–134,157–175,577–585`、`tool/tool.ts:160–193`、`tool/registry.ts:240–387`、`tool/code-mode.ts:12–20,117–123`、`session/tools.ts:635–685`、`tool/json-schema.ts:24–26`、`config/config.ts:700–736`、V1 ShellTool init 及 core Task background schema omit 是共享 config 和运行守卫证据；HTTP/debug/内部 named Task 路径已检查。测试源 `test/session/execute.test.ts` 目录/模式/自定义覆盖 fixture，`test/tool/task.test.ts` 实际 YAML/显式/active child fixtures，`test/provider/provider.test.ts` 真实配置 alias，`test/fake/provider.ts`，`test/preload.ts`，parameters 快照都读到。R12 隔离验证见 §18；原始固定基线历史证据保留在 §22–24。

## 5. Current Behavior

Markdown → ConfigAgentV1.Info → Agent 合并时 Provider.parseModel 不拆 #。TaskTool 取得 parent assistant；next.model 优先，否则用 parent 模型/variant；显式覆盖无槽位。恢复写入、首轮和 nudge 分别重建模型选择；SessionPrompt 在省略 variant 且 agent/model 相同时有默认值补全。SessionTools 读 registry.tools 建 inventory，经 ToolSelection.filter 后生成 Execute catalog 和 direct schemas；真实嵌套调用重读权限与可用成员。原始基线无模型目录。R6 中 models 在 SessionTools 的 installModelCatalog 额外挂入 inventory，又用 localAvailable 绕开 registry.ids；现按用户新要求移除两处，收敛到已存在的 Notebook 注册与可见性分流。

当前纯 rebase 复现 two root causes：Provider 模态是通用能力字段，两个新消费者都把 output.text 当聊天分类，真实 retrieval API id 及输入能力没有用于用途判断；所有 mode 中 Task 静态 model schema/运行分支均存在，Registry.all 仅在 OFF 过滤 execute，不过滤原生 models。模式 OFF 的不正确表面来自动参与入口的 owner，非 prompt/chat 展示层。models 当前 flatMap 每个 provider 的全部匹配行、重复复制 providerID/name、默认 family 对每行 find、分页时再按 provider 重分组，实际成本集中在此投影。

## 6. Supported Input Domain and Reachability

用户传 task.model 或 Markdown 前置 model；格式 provider/model 或 provider/vendor/model#variant，provider 取首个 / 前，# 后非空且唯一。显式 variant 必须可用。Agent 独立 variant 字段仍可用，二者同给时独立字段优先。没有指定时继承 fork 现有角色或父模型。查询仅投影 V1 已启用可聊天模型；同名模型来自不同提供者则使用完整复合 ID。Code Mode 的关闭、keep_tools、配置拒绝、同名插件取代原生 execute 都是已发布入口。Code Mode OFF 仍可由用户/内部 Task 入口送入完整参数，故 Task owner 拒绝显式 model；默认及后台功能维持。普通 YAML 与已存选择仍受原 parser 和 Provider 档位规则约束。聊天模型分类型输入为 Provider 已启用 Model，文本 prompt 要求 input.text 和 output.text，真实 api.id/family 的 retrieval token 来自目录；不从用户可任意起名的 registry alias 猜用途。

## 7–9. Invariants, first divergence and responsibility

|ID|约束|首处缺口/owner|已有行为|
|---|---|---|---|
|C|原生 models 与 Notebook 共享 Execute 优先分流，可搜索、调用、分页与筛选；模式关闭不公开原生 models；保持同名扩展既有覆盖；不泄露 provider options|原始基线 Registry 未注册 models；R6 SessionTools 特设私有注入，偏离正常入口；Provider.list 已提供就绪数据|execute.test.ts 的真实模式矩阵、同名自定义工具、会话限制与真实 search|
|R|配置与 task 参数消费同一完整引用，保留 provider/model/variant|schema Model.Ref 已表示三元组但未提供上游 parser；Agent 使用不拆 variant 的旧接口|agent/config 已支持 Markdown 和单独 variant|
|T|Mode ON 显式覆盖 > agent 配置 > 父消息；同 agent resume 无 override 保留 child 已选模型，ON 指定则切换|Task 参数无 model，选择晚于 create，resume/nudge 各自投影|task.test.ts 已有 resume/xhigh 和 nudge、权限用例|

|M|目录和显式选模共用准确到现有目录证据的聊天模型分类：支持文本输入+输出且排除真实 retrieval 模型|Provider owner 未提供判定；两个消费者的 output.text 同时误收 85 已确认 retrieval、22 音视频专用目录条目|隔离真实 Execute catalog 红，Task 无效模型真实入口与 Provider alias fixture|
|D|关闭 Code Mode 时原生目录不可发现，Task 无 model 提示，明确传入 model 在写会话前失败；开启模式保持原行为，background 独立开关不变|Task schema 和 run owner 均忽略 mode，Registry.all 仅过滤 execute；OFF 实际测试中 model 属性存在且调用成功|真实 execute 配置矩阵、Task OFF 显式调用红、四格 schema probe|
|L|目录按已排序 provider、最新 family 日期和分页合同返回相同值，避免持有完整跨 provider 行表/重复查找|models.ts flatMap 全局 matching、每行 find/按页重复分组；实际 155935 比较/5466 text rows，最大 provider 617|实测 960 对照参数输出字节相同；详见 §18|
|P|纯 rebase 历史提交 + 一个独立修订 commit，远端仅原分支, hooks/Guard/CI, 不合并|当前 PR base 已移动，实际 merge-tree conflict|已独立纯回放，91 Execute 测试绿，git range-diff 核对|

## 10. Single Approved Primary Path

1. 移入上游纯 Model.Ref.parse 到 packages/schema/src/model.ts；沿用现有 ID brands；Agent 的 model 分支经它得到 modelID/providerID 和独立 variant 优先级；保留纯回放中 `applyConfiguredModel` 的完整原 helper 和调用 hunk（直接按当前纯回放 HEAD 精确还原，不创造替换版本）。实际 Guard 证明内联扩大 Agent.state 的 cc-excess 14→17，已用相同 shape.measure 隔离验证精确还原后回到14；该 helper 是 Guard 要求的必要局部职责分解。保留共享 Agent.modelVariant。仅新引用入口采用；全局 Provider.parseModel 和其它调用者保持原语义。无 model 的既有 variant-only 配置保持现状。
2. 在共用 BaseParameterFields 增加可选 model / 描述（仅用户指定时覆盖）；TaskTool 与 V1 ShellTool 一样在实例内 init thunk 解码已有 `codeMode.configuration(cfg.codemode)`（包含 JSON 和 env override），无需新 cfg 字段、传参或独立读取 env；字段裁剪沿既有 background wire schema 同一机制，用 `Parameters.mapFields(Struct.omit(omitted))` 一次去除 OFF 的 model、background 不启用的 background（有隐藏字段时 ToolJsonSchema.fromSchema，四格已验证，保留 full runtime decoder 供显式报错）。删除仅为旧 background 展示而存在的 BaseParameters；Task.run 取得现有 cfg 后，将已存在的 background 开关校验和新增 OFF model 校验合并为同一 Task owner 内的私有 `validateEnabledOptions(params, cfg.codemode)`（Effect.fnUntraced，捕获已有 flags/codeMode），在访问会话、审批、Provider 之前调用。仅在 params.model 已提供时解码共享 configuration；background 仍且仅 true 时拒绝未启用。无新增配置读取、公开参数、状态或 fallback；Guard 真实 cc-excess 25>23，同一 shape.measure 实验将大 run 降至21，保持原错误语义和入口。原外层 TaskPrompt.description 无模型查询文字，只有 model 字段描述，裁剪即隐藏。新建和恢复均先解析 ON 显式引用，经现有 Provider.getModel 检查 provider/model、共享 Provider.isChatModel 与指定 variant；无效覆盖在任何 child 写入前报错。仅在选择角色配置时，Task 调用共享的 Agent.modelVariant(agent, model, provider)：把原 createUserMessage 内的“配置 provider/model 一致、Provider.getModel、ModelNotFoundError 视为无选项、当前 variants 中有此 key 才采用”的原逻辑提取到 agent/agent.ts。普通 Prompt 同样调用该函数，Task 将经其解析的结果一次性持久化并传入精确提示路径；角色缺省、配置档已禁用时得到 undefined。父消息取已执行的 provider/model/variant；仅当没有明确选择、已存 child 选择或角色配置时，复用当前 DEV `ProviderTransform.inheritedVariant(ctx.extra?.model, variant)` 过滤父 Astra Persistent 隐式继承。显式和已存 child 档按本节已定义的选择保持不变。将 currentModel 既有的存储→提示映射原样移入 session/session.ts 的 Session.promptModel；当前提示和 Task 读取已存 child 共享此函数：id→modelID、providerID 复用、存储 "default" 或缺省→消息无 variant，其余真实档原样。目录保留真实命名档 `default`，显式 #default 按与其它真实档相同的 Provider 校验。本轮用户明确暂缓具名 default 并发队列的已知问题，不修改下文既有选择/恢复、消息/存储或队列实现；原有所有串行测试保留。仅 Task 恢复已保存 child 的 "default" 时，还从现有 Session.findMessage 取这个 child 最近一条 user 消息（不向前搜索某个匹配型号的老消息）；若其 providerID/modelID 都与当前保存选择相同且其消息内 variant 正是 "default"，复用该真实档。否则采用 Session.promptModel 的通常解码。普通 Prompt 读取路径维持旧合同；不改 ACP、DB schema 或全局哨兵。反向写入由当前消息模型 `User.model.variant` 的声明 owner `packages/schema/src/v1/session.ts` 承担：把普通 Prompt 已有的 `id: model.modelID, providerID: model.providerID, variant: model.variant ?? "default"` 存储投影原样提取为纯 `storedModel(model: User["model"])` export。普通 Prompt 写入与 Task 预写/恢复直接从现有 `@opencode-ai/schema/session-v1` 导入并共享它；只在从消息模型到 Session 存储的投影中补哨兵，原本允许缺省的 Session V1 API 和其他写入者保持原样。将一次决定的 {providerID,modelID,variant} 交给 sessions.create 或 setAgentModel、两轮 ops.prompt 和原有元数据投影。resume 同角色沿用持久的 child 选择；若无 child 选择则回到已有 agent/父规则；换角色用该角色的配置，未配置时依从上游已有 child 模型；父任务后台完成通知保留当前 DEV 原样的父档位公式 `variant === "persistent" || currentParent.model?.variant === "persistent" ? currentParent.model?.variant : variant`。TaskPromptOps 的 prompt 函数传入完整 model 时，私有 prompt(input, exactModel=true) 把该判定交给 createUserMessage；普通调用和无 model 的父通知仍用默认 false。仅在 !exactModel 时应用现有 Agent 默认档回填。传入 variant 保持原值，包括 undefined；消息的默认档为 undefined，Session 库继续使用已有 "default" 哨兵。不开辟公开 flag 或新模型类型。
3. R7：models 转为普通原生 `ModelsTool = Tool.define("models", ...)`；在 `tool/registry.ts` 与 task/read 等同一 `Effect.all` + `builtin` 表登记。Registry 已依赖 Provider.node 和 Agent，`Tool.init` 与现有插件覆盖顺序均复用；`all/ids/tools` 无新增接口或特殊列表。`SessionTools.resolve` 恢复 R1 前的统一 inventory 初始化和 `(yield* registry.ids()).includes(id)`，删除 installModelCatalog、localAvailable、hostedModels 以及两处 SessionPrompt 因临时 Tool.init 而新增的 Agent/Provider 装配，`test/session/tools.test.ts` 同样删除对应两个临时 mock（该文件回到基线）。保留 `allowed`/`selected` 原权限过滤、runChild、ctx.ask 和 MCP 查询。`tool/code-mode.ts` 保留 Notebook ID 来源和既有 `isNotebookTool` 为私有谓词（Notebook 专属提示仅在 Notebook 存在才出现）；将唯一共用分流谓词命名 `isExecutePreferredTool`，使用 `isNotebookTool(entry) || (entry.id === "models" && !!entry.runtimeParameters)`；runtimeParameters 只由原生 Tool.init 捕获、MCP/custom 不提供，删除重复 mcpStructured 判断，Notebook 原谓词保持。后半项复用已有原生来源识别，避免把同名自定义/MCP 工具误归类；不新建 Tool.Def/CatalogEntry 属性、配置、权限或注入函数。现有 `describeCatalog` 的 `searchOnly` 和 `SessionTools` 的 `hasExecute && isExecutePreferredTool` 都调用此谓词，保持 Notebook 逻辑和专属提示。原生 models 在 Execute 开启的混合/纯模式下不在模型顶层 schema 或首轮内联签名，真实 search 索引包含它。在 Registry.all 的现有 mode.enabled 过滤中同时排除 OFF 原生 models（以 id 和 runtimeParameters 识别原生，不删同名 plugin/MCP，原 execute 过滤原样保留），让 ids、tools、debug 与 HTTP 同一源列表一致。Mode ON 时若原生 Execute 被权限拒绝或被同名自定义工具替代，严格沿用 Notebook 既有模式规则（混合/保留直接入口时 models 可直调；纯 Execute 既有规则不变）。不再向 OFF 模型工具列表、提示和目录注册原生 models。用户同名 models 扩展仍以 registry 最后注册项覆盖；混合模式保留原直接入口。原生查询的排序复用 Task 的当前助手消息读取路径：使用已经持久化的 `ctx.sessionID`、`ctx.messageID` 调用 `MessageV2.get`，取 `info.role === "assistant"` 时的类型明确的 `info.providerID`；Registry 已有 Database 依赖，Models 捕获现有 `Database.Service`。普通 SessionTools 与 debug agent 均先保存当前助手消息，真实上下文无需新属性、额外注入或 unknown 解码。此变更只将 R6 自建叶移回工具 owner，未引入第二种查询实现。
4. 分类放在 V1 Provider owner，导出纯 `isChatModel(model: Model)`：`input.text && output.text` 且真实 API id 或 family 不命中检索用途 token `/(?:^|[/._-])(?:embeddings?|embed(?:code)?|rerank(?:er|ing)?|e5|bge|voyage)(?:$|[/._-])/i`。目录/Task 都调用这一 owner，拒绝把用户别名当真实模型 ID；无统一类型字段，因此只根据源已有能力和已验证真实 retrieval token，当前模型分类证据范围仅检索、输入/输出文本能力，其他不具备明确用途合同的模型保留现有 Provider 合同，不改变 Provider.list/getModel 的通用消费行为。工具参数和分页投影在 tool/models.ts：读取当前 Provider.list 的启用项，使用 registry keys（不是 api.id）与 variant 名，调用 Provider.isChatModel；支持 query/provider/offset/limit（默认20，最多100）及 all；limit、offset 缺省值20、0移到两者已有 Schema 解码所有者 `Schema.withDecodingDefault(Effect.succeed(...))`，沿现有 WebFetch format 模式；工具消费已解码值，删除生成器中两处 ?? 默认，不改 wire optional、验证范围和返回字段。实际 Schema/ToolJsonSchema 隔离探针验证缺省、显式 100/3、0/101/-1 拒绝，wire 无 required；Guard 同一 shape.measure 由2降至0（默认浏览仅各 provider/family 最新日期，搜索或 all 展开）。有当前 provider 上下文则其优先，其后 ID、发布日期、确定性 ID；按已经排序的 provider 逐组过滤、按日期/id排序；默认浏览时以临时 family→最新日期 Map 对已排序行单次筛选（同日版本保留，与无 family、query/all 原语义一致）。仅持有当个 provider 的候选行和实际页结果；按此前累计 total 计算该组 slice 起止边界，累加总数，非空页组直接投影。保留原 total/next/providers，组内只暴露完整 id、name、variants、可用的 cost/status/release 字段；删除 flatMap 全局 matching、每行重复 find、页内 Map+重复 filter 及候选 row 的 providerID/name 复制。所有 query/provider/all/offset/limit 行为不变；实际页仍按模型条数计数（不是 provider）。无 provider/模型敏感 options、密钥或连接配置；outputSchema 与 program.value 对应，走宿主已有解码与工具记录。调用名沿 fork tools.$opencode.models。

## 11–12. Secondary path and workaround

保留原生/替换 Execute、直接工具和 MCP 查找既有合同；Mode OFF 正常直接工具与同名扩展仍可用，仅新的原生 models 与调用时模型 override 明确关闭（用户要求的模式分支，不是失败后替代）。无新 alternate success path，诊断分支比率 0%。task 的 invalid task_id、后台、nudge 均经过同一次模型选择。不增加 fallback、第二个 YAML loader、模型缓存、环境开关或备用 Provider。删三处重复的 next.model ? undefined : variant 分支。R7 沿统一 registry 去掉额外宿主安装和 availability 分支及其服务补装；删除 models 全局候选表和重复分组、重复分类条件和 BaseParameters；applyConfiguredModel 由于实际 Guard 约束完整恢复纯回放版，不保留中间内联。没有额外回退路径。

## 13–15. Traceability and file plan

|需求/概念|目标文件及职责|外部观察|
|---|---|---|
|C 登记/可见性/字段投影|packages/opencode/src/tool/{models,registry,code-mode}.ts 与 src/session/tools.ts：原生登记、共享 Execute 优先谓词、原 inventory 与 registry.ids 检查；prompt.ts 清除临时装配|test/session/execute.test.ts：真正 search 结果含 models、首轮签名不含、混合和纯模式顶层隐藏、模式关闭不出现原生 models、权限拒绝过滤、同名扩展按既有规则；查询字段及分页不变|
|R/实例和调用复用上游解析|packages/schema/src/model.ts，packages/opencode/src/agent/agent.ts|test/tool/task.test.ts 读真实 Markdown，子 prompt 得到具名渠道与档位|
|T/存储投影|packages/opencode/src/session/session.ts 提取原 currentModel 的读取投影；prompt.ts 与 task.ts 共用|同一 child 无档首轮及恢复的实际消息，两次无档；Session 仍 default|
|T/动态优先、更新已有选择及后续两轮|packages/opencode/src/tool/task.ts；处理明确无档位，在 src/session/prompt.ts 的内部 task prompt 边界映射，不添加公共选项|test/tool/task.test.ts 覆盖选择、无效值无新会话、同会话覆盖/沿用与 nudge；在现有 test/session/prompt.test.ts 验证实际消息|
|T/公开工具请求协议|既有 `packages/opencode/test/tool/__snapshots__/parameters.test.ts.snap` 的 `task` JSON Schema 快照项目|`test/tool/parameters.test.ts` 通过 `ToolJsonSchema.fromSchema(Parameters)` 检查模型接收的工具 schema；`properties.model` 为可选字符串，`required` 和其余项目保持原值|
|M/共同 Provider 分类|packages/opencode/src/provider/provider.ts 纯 isChatModel；tool/models.ts 与 task.ts 调用；无分类字段或 Provider 通用列表修改|实际 Provider alias 和真实目录数据来源；真实 Execute 搜索/默认页排除 retrieval 与转录，普通多模态保留；Task 显式真实 retrieval/alias/转录拒绝无 child 写入|
|D/Code Mode 模型能力开关|tool/registry.ts 原 all 出口；task.ts init thunk 共享 mode 解码、单次 schema 裁剪、run 复用 cfg 并在原信任入口拒绝 OFF model|execute.test.ts 模式矩阵含 JSON/env/keepTools、schema model 属性/说明和 registry.ids/实际工具，兼顾 background on/off；task.test.ts 实际 YAML/no override 与 OFF 显式新建/恢复无副作用|
|L/分页工作量|tool/models.ts 同一查询 owner 直接逐组分页及 latest Map；旧输出语义不变|跨 provider 页边界、all/default/query、同日并列、空页；当前真实 fixture 960 对照探针及工作量|
|验收过程|本文件；既有 branch、两个 commit 与 PR|两道独立审计、真实本地 Guard/typecheck/tests 与远端 CI、精确 lease|

## 16–17. TDD and comments

每条 slice 在改对应 production 之前跑红：① YAML provider/nested-id#variant 的实际 task 提示与存储；②调用时 model 覆盖 YAML、无效 variant 拒绝、新建→继续→显式换档、nudge；③真实 Execute 脚本实际返回预期 provider-qualified ID/variant、provider/query 筛选与分页的 total/next/空页，混合/仅 Execute/关闭/禁用入口/替换 Execute 既有契约用已有夹具联查；无网络模型请求。按仓库规则不留仅验证中间实现的断言。只为确有必要的 variant default/已有原生身份识别写简短中文原因注释。模式矩阵以 ON 存在/可搜索、OFF 隐藏原生工具和 Task 字段作为同一正反用例；删掉中间 R7 本身引入的 OFF 直调断言及实际执行，保留 base 对普通工具、Notebook、custom execute/models 与权限的原断言补足 ON/OFF，新增 background 矩阵沿已有 fixture 原样。Task 的新 ON 模型选择测试新增 retrieval/alias/转录（真实数据/配置项，包括 voyage/voyage-4-lite、workers-ai/@cf/baai/bge-m3，以及 family=gemma 的 bge-multilingual-gemma2 和 family 缺失的 nv-embedcode-7b-v1），明确拒绝无 child；OFF 复用 YAML fixture 但只验证正常 YAML、提供显式 model 的新建和恢复失败且无持久化变更，结合 ON 行为为完整回归（原始固定基线没有任何调用时选模和目录，因此 ON 即 red；OFF 为原 baseline 应保留的联查）。目录新增跨 provider/页边界以及同日版本保留，覆盖原始基线根本不存在的功能；不为已撤回的中间实现保留断言。单用 model status/成本/variants 现有快照及业务测试保持。

## 18. Verification

实际 Bun 1.4.4 及冻结依赖 2389 packages 已安装。正式 red/green，packages/opencode 运行 `bun test --timeout 30000 test/session/execute.test.ts test/tool/task.test.ts test/provider/provider.test.ts`，先选择专项行为、扩至完整三文件，再运行 R11 原10文件全量回归（含 provider 测试共11文件），schema `bun test ./test`；两包 `bun run typecheck`（opencode 可按 repo 原已验证完整单线程配置）。根目录 `git diff --check`、真实 `bun script/guard/gate.ts commit --message <commit-msg>`，正常 Git hooks，独立实现审计后创建第二 commit。实际旧 commit 2f497ea 已回放；当前远端 head a8221a8 与 base 0bef02f，推送前重查真实 ref；使用明确授权的 `git push --force-with-lease=refs/heads/subagent-model-selection:a8221a8c23d766bf047d281697de5c6281b61980 origin HEAD:refs/heads/subagent-model-selection`，若本地无 git auth，GitHub 已授权用户 SMARK2022 的 connector 可将实际已验证两提交树上传为 blobs/tree/commit，校验每个树 SHA 与 local commit 完全一致，保留两提交的先后关系与内容，通过 expected_sha=旧 HEAD 的 ref 更新（前提满足、明确拒绝时不替换工具规避）；远端 commit SHA 可因作者元数据变化，记录本地与远端真实 SHA。只有两提交准确、PR no conflict、真实 required jobs 通过才完成。若 CI transient 按授权重试；确定性当前回归修订同计划重新验收，保留旧回放提交，不合并、不建新分支/PR。

当前实际隔离反馈：复制 HEAD 测试到 /tmp/pr19-plan-probe（相对 import 转绝对、依赖链接），正常 package bun test 指定该文件 `-t 'Execute browses and pages|execute display switches'`：5 pass/4 fail/94 assertions，目录包含 openai/text-embedding-3-small、三个 OFF 场景实际 model=true。实际 Task fixture 只读副本指定 codemode:false，`-t 'selects the child model from Markdown'`：0 pass/1 fail/1 assertion，OFF 的有效 #low 实际成功（Expected true/isFailure, received false）。候选 schema 独立运行真实 `ToolJsonSchema.fromSchema(Parameters.mapFields(Struct.omit(omitted)))`，四格 model/background 恰与对应 enabled 一致，三个 required 键不变；无正式生产测试改动。真实 models dataset 5634：67 个明确描述 retrieval 记录全部命中；完整扫描还识别 18 个误标描述：10 个 Voyage、7 个 BGE（含 family=gemma 模型）、1 个 NV-EmbedCode（无 family）；共85条。实际目录 ID/family 扫描命中85条，四个实际反例均由扩展后的单一 regex 排除，未按通用描述、tool_call 或其他泛化 token 误杀普通聊天模型。主要一手合同：Voyage https://docs.voyageai.com/docs/embeddings 与 https://docs.voyageai.com/docs/choose-a-model；BGE https://developers.cloudflare.com/workers-ai/models/bge-m3/ 与 https://huggingface.co/BAAI/bge-multilingual-gemma2；NVIDIA https://huggingface.co/nvidia/NV-EmbedCode-7b-v1。22 条音频/视频专用确无文本输入。R13 用 /tmp/pr19-plan-probe/pagination.mjs 重跑同一分类、相同 provider 排序及 query/provider/all/offset/limit 960 组合字节一致；实际5359 个可聊天候选，最大 provider 617，原跨供应商持有完整候选表，候选逐组最多持有617个行（不计输入本已有目录）；同一机器50轮查询计算 5.34ms→3.30ms；family 计算探针此前 155935 次比较降为每行一次访问。这不是端到端 CI 性能声明。原始固定基线缺失 models/Task model/YAML #variant，保留此前真实红/绿记录；纯 rebase 91/0 是独立旧提交验证。

隔离实验：在独立临时副本运行现有 test/session/prompt.test.ts 角色 xhigh 场景，追加一次真实 taskOps.prompt（同模型、无档、noReply），检查生成 user 消息及 Session.get。基线 message=xhigh、session=xhigh，断言失败；应用 §10 私有 exactModel 后 message=null（无档）、session=default，原有普通 prompt 断言与新增断言均过（1 测试/6 断言）。生产工作树此前仅 plan 变动。

扩展隔离验证：实际角色配置与真实 Provider 下，两个角色分别使用启用的 xhigh、已禁用的 unavailable；上面共享校验交给 taskOps.prompt 后读用户消息与 Session.get，分别为 xhigh/xhigh、无档/default，显式无档仍是无档/default，普通 prompt 断言保留。10 断言通过。依此在 Task 场景同时验证有效与禁用的角色默认档。

再对同一会话从 Session.get 的 default 读回，经共享投影进入 taskOps.prompt 继续一轮：首轮 message 无档/session default；恢复后仍无档/default；保留有效角色 xhigh/xhigh、禁用角色 无档/default。该次实际消息及持久化回归共 12 断言通过。R5 又在 Provider 配置真实 `default: {reasoningEffort:"low"}`，同一会话先显式选 default 再无覆盖继续两轮，随后显式选无档再无覆盖继续；Session 四轮都是相同哨兵，现有最新 user 消息使恢复分别保持命名 default 和无档。本轮 18 断言通过。正式 TDD 在 Task 场景核实真实 task_id 的沿用和覆盖，把首次到继续的状态相连；nudge 共享首轮 prompt selection，父通知独立保留原档位。

|调用|显式选模|无显式选模、角色与已存状态|选择输入|
|---|---|---|---|
|新建/非法 task_id 新建|有|任意|仅显式完整引用，含无档默认|
|新建|无|角色配置模型/无模型|角色（校验角色 variant）/父消息（沿用 DEV inheritedVariant 过滤 Astra Persistent 隐式继承）|
|恢复|有|同/不同角色|切换到显式完整选择|
|恢复|无|同角色且有存储模型|读取保存模型，解码 default|
|恢复|无|新角色有配置|角色模型，验证该角色的档位|
|恢复|无|新角色无配置，或旧会话无模型|有存储模型时沿用并解码；没有时按新建规则|
|nudge/子后台|任意|同一已选任务|沿用同一份选择；父完成通知依旧用父 variant|

R7 独立验证（2026-12-22，Bun 1.4.4，工作目录 packages/opencode）：原 R6 的 `bun test --timeout 30000 test/session/execute.test.ts -t 'execute display switches|execute catalog reaches final system'` 实际 9 pass / 260 断言。原测试确认旧 models 在关闭模式时仍隐藏、registry.ids 无 models。使用 /tmp 只读源文件副本调整这两个预期，保持其真实 fixture，`bun test --timeout 30000 /tmp/pr19-catalog-plan-probe/execute.test.ts -t 'execute display switches'` 实际 0 pass / 8 fail；关闭模式失败为 expected true received false，启用模式失败为 registry.ids 缺 models。没有修改工作树生产或测试，除用户指定的 reset --soft 外仅变更本计划。R7 正式实施将先改现有真实测试并跑 red，再最小生产变更 green；不扩展原有任务改动。

## 19–20. Budget, risks, follow-up

纯回放相对最新共同基线 15 文件；生产 10 文件 +244/-64=+180 行。新调整的生产范围仅 5 个实质位置：Provider 分类（新增文件进 diff 是 provider.ts，既有文件）、Task 参数及调用入口、Registry.all 现有过滤、models 查询投影、Agent 恢复纯回放 helper（本轮无新增 diff）、code-mode 删除重复条件。估算实际 production 总净增小于 215 行，以行为及 hunk 为准；不为净行数弱化完整性，当前 Guard 真实要求的必要职责拆分以相同 shape 测量复核、正式 staged Guard 再跑。测试预计新增或调整 execute.test.ts、task.test.ts、provider.test.ts，schema 静态 ON 快照及其余既有测试保持。不增加不必要参数或状态；新增 Provider owner 判定与 Task 私有 feature 校验分别承担共享域分类和真实执行门禁，分页默认规范化进原 schema 不需新 helper。无其他生成物、锁文件、工作流、外部组件。精确预算验证 `git diff --numstat 0bef02f HEAD/工作树`，与纯回放同基线比较生产 hunk、增删行、净增及被还原 hunk。用户选定本轮不改 default，并发队列中两个 default 语义映射同值但消息稍后出现是已确认 follow-up；原 R11 串行语义及测试保持。其他 follow-up：原生 V2 Code Mode 未实现；上游无类型字段的第三方任意 ID 用途无法全量判断，现有已验证规则不声称覆盖不可识别 provider。真实风险：配置 alias 与 API id 不同、同日排序、关闭模式但元素由 custom/plugin 替代；上面有实测/真实测试 seam。不增无证据 fallback、配置、缓存或权限例外，无新诊断决策。

## 21. Audit Contract

独立审计整个原始需求、固定基线到当前 revision 的所有路径、完整 diff；查 root cause、安全、测试和冗余；回传原始 verdict，存在 blocker 则按 workflow 修订且重审。不得自审放行。

## 22. Revision Delta and Plan Audit Record

R2：更新 §1、§10、§13–18。B-01 使用已实际验证的内部 prompt 布尔参数；增加分页验证，保持生产文件范围。

R1 第 1 轮完整原始 verdict：

## Blocking findings

### B-01 明确默认档的传递方案尚未落定

- Violated invariant: T，显式 task.model 覆盖角色配置，包含省略 `#variant` 时选择默认档。
- Evidence class: reachable。
- Producer and execution path: task 参数指定与 agent 相同的模型且省略档位 → `ops.prompt` → `SessionPrompt` 构造用户消息。
- Source evidence: `packages/opencode/src/session/prompt.ts:1112–1120` 在 `input.variant` 缺省时补入 `ag.variant`；`:1129–1133` 将所得档位写入消息；`:1143–1151` 才处理 Session 持久化的 `"default"` 标记。
- Canonical-plan evidence: §10.2 要求避免角色档位重新补入，但只提出“沿既有 default 标记约定”；§13–15 将实际处理保留为“如需处理”。
- Responsibility owner: Task 调用到 SessionPrompt 的内部提示边界。
- Concrete behavioral consequence: 传 `undefined` 会重新选择角色高档；直接传 `"default"` 会原样进入消息。当前方案尚未定义能同时满足“覆盖角色档位”和“不向提供方传伪造 variant”的确定路径。
- Pre-R1 baseline behavior on the same path: 没有显式 task.model 参数；省略 variant 时按上述路径采用角色档位。
- Minimal correction direction: 在 plan 中确定该内部边界如何表达并消耗“明确默认档”，以隔离实验验证实际生成消息和持久化选择，再纳入明确的文件与测试计划。

## Non-blocking findings

模型目录的筛选、分页和返回投影有行为描述，但 §16 的测试只明确检查 ID/variant；建议在既定 Execute 测试中一并断言分页与筛选结果，避免只验证工具可调用。

## Follow-up

原生 V2 runtime 的 Code Mode 不在本次 fork 日常 CLI 路径范围内，保留 plan 已列后续项。

## Rejected speculation

不要求新增 YAML loader、全局 Provider 字符串解析迁移、模型缓存、付费远端调用或新的权限框架。现有 Task 权限派生、后台作业、invalid task_id 行为保持原合同。

## Requirement and traceability coverage

Code Mode-only 模型目录、调用时模型覆盖、Markdown YAML 模型引用分别有 owner、文件和测试映射；独立分支、PR 与 required jobs 已列验收步骤。明确默认档的执行语义尚缺上述确定方案与验证。

## Primary-path and fallback verdict

沿现有 SessionTools catalog、Task、Agent 和 SessionPrompt 路径修改的方向符合主路径要求；未提议失败后启用的备用实现。B-01 解决前，模型选择路径尚未完成可执行设计。

## Release verdict

**BLOCK — R1，plan audit 第 1 轮，full-scope。**

R3：处理 B-02，§10/§16–18，抽取并复用已有角色档位校验，两个调用点，共用现有 agent.ts；无新增生产文件或回退路径。

R2 第 2 轮完整原始 verdict：

## Blocking findings

### B-02 Task 的精确模式绕开了已有 YAML 档位校验

- Violated invariant: R、T。现有 YAML 单独 `variant` 字段仍应使用当前模型的有效档位；Task 的消息与持久化选择应一致。
- Evidence class: reachable。
- Producer and execution path: Markdown 配置 `model: provider/model` 和单独的 `variant: high` → Provider 配置禁用 `high` → Task 无显式 `model` 覆盖 → TaskPromptOps 传入所选 `model` → R2 的 `exactModel=true`。
- Source evidence: `packages/opencode/src/agent/agent.ts:383–384` 读入配置值；`packages/opencode/src/provider/provider.ts:1944–1947` 从实际档位表移除已禁用项；`packages/opencode/src/tool/task.ts:335,354` 现有 agent 配置模型路径会省略档位；`packages/opencode/src/session/prompt.ts:1112–1133` 随后验证角色档位是否可用，再写入消息。
- Canonical-plan evidence: §10.2 规定所有携带完整模型的 TaskPromptOps 调用都绕开原校验，只为显式 `task.model` 指定了上游档位检查。其余路径一句“沿用现有验证”与新的绕过条件冲突；§16 也只列无效调用覆盖的拒绝测试。
- Responsibility owner: Task 的模型选择与 SessionPrompt 的角色档位补全边界。
- Concrete behavioral consequence: 无显式覆盖且配置档位已禁用时，按 R2 把角色档位作为精确值传递，会将不可用档位写入子会话与消息；省略该值又会让同一分支无法继承正常可用的角色档位。
- Pre-R1 baseline behavior on the same path: 不可用的角色档位不会进入用户消息，子提示使用默认档；角色档位可用时才写入。
- Round basis: introduced by delta；R2 把绕过条件设为所有携带完整模型的 TaskPromptOps 调用。
- Minimal correction direction: 将绕过条件限定到已经完成档位解析的 Task 选择，或把原有角色档位检查移到统一选择步骤；明确记录可用与禁用 YAML 档位的结果及验证方式。

## Non-blocking findings

B-01 的显式无档位场景已解决：R2 规定在内部边界保留 `undefined`，记录了基线与改动后的消息和 Session 状态。分页与筛选也已纳入测试。

## Follow-up

原生 V2 runtime 的 Code Mode 保持为既有后续事项。

## Rejected speculation

无需改全局 Provider 解析、引入新配置解析器、新权限框架、缓存或额外运行时。现有独立子任务的 command 模型规则不因本次改动扩大范围。

## Requirement and traceability coverage

Code Mode-only 模型目录、显式 Task 覆盖、YAML 引用、独立 PR 与 Guard 验收均已映射。缺口是 R2 改过的 Task 边界尚未明确保留已有角色档位校验。

## Primary-path and fallback verdict

继续复用 SessionTools、Agent、Task、SessionPrompt 与 Provider 的现有路径；无需增加备用实现。B-02 需在同一条模型选择路径中解决。

## Release verdict

**BLOCK — R2，plan audit 第 2 轮，full-scope。**

R4：处理 B-03，§10、§13–18。复用已有存储投影；增加既有 Session owner 文件和一次首发→继续的行为验证。无新增生产模块。

R3 第 3 轮完整原始 verdict：

## Blocking findings

### B-03 恢复子会话时将存储哨兵带入模型消息

- Violated invariant: T。同一子代理无覆盖地恢复时保留实际模型及档位；默认档在消息中仍是无档位。
- Evidence class: reachable。
- Producer and execution path: Task 使用 `provider/model` 显式选择默认档 → 子 Session 存储 `variant: "default"` → 同一代理用 `task_id` 继续，省略 `model` → 读取已有 `session.model` 并走精确提示路径。
- Source evidence: `packages/opencode/src/session/prompt.ts:1086–1091` 已有读取路径把存储中的 `"default"` 投影为无档位；`:1129–1133` 将收到的档位写入消息；`:1143–1151` 将消息无档位映射到存储哨兵。`packages/opencode/src/session/llm/request.ts:92–95` 把消息中任何非空档位作为真实 Provider 档位查找。
- Canonical-plan evidence: §10.2 要求对“持久化选择……保留其现值”，并把所选档位原样传入精确提示；§18 的隔离验证止于首次写入，没有从已存 `"default"` 的 Session 恢复一轮。
- Responsibility owner: Task 读取已持久化子会话模型并投影为提示输入的边界。
- Concrete behavioral consequence: 恢复消息会将 `"default"` 当作真实档位记录和查找，违反默认档的消息合同。如果 Provider 的档位表恰有名为 `default` 的真实条目，恢复还会使用首次调用没有使用的选项。
- Pre-R1 baseline behavior on the same path: Task 恢复时不会复制 child 的存储档位；常规 Prompt 读取 Session 模型时已排除哨兵。显式选默认档再恢复是本次新增路径。
- Round basis: strict class，新增的显式选择后继续流程违反已写明的默认档和恢复合同。
- Minimal correction direction: 在读取持久化 child 模型时复用已有的默认档解码语义，并验证同一任务“显式无档启动 → 无覆盖恢复”的实际消息与 Session 记录。

## Non-blocking findings

B-02 已解决。R3 让 Task 和普通 Prompt 共享现有角色档位校验，并记录有效和禁用档位的实测结果。B-01 在首次调用路径保持解决。

## Follow-up

原生 V2 runtime 的 Code Mode 保持为既有后续事项。

## Rejected speculation

无需引入第二个模型解析器、缓存、公开 Prompt 开关或独立权限框架。当前发现只要求在既有边界正确读取存储表示。

## Requirement and traceability coverage

Code Mode-only 目录、显式覆盖、YAML 引用及独立 PR 与 Guard 已映射。显式默认档首次调用已有验证；恢复路径缺少存储哨兵解码及对应验证。

## Primary-path and fallback verdict

SessionTools、Agent、Task 与 SessionPrompt 仍是适当的既有路径。B-03 在 Task 的读取边界即可解决，无需备用路径。

## Release verdict

**BLOCK — R3，plan audit 第 3 轮，full-scope。**

### Plan audit — R4 (full-scope), original verdict

## Blocking findings

### B-04 真实的 `default` 档位在恢复时丢失

- Violated invariant: T。同一子代理无覆盖地恢复时，保留上次显式选中的可用档位。
- Evidence class: reachable。
- Producer and execution path: Provider 定义可用且有独立参数的 `default` 档位 → 模型目录列出该档位 → Task 显式调用 `provider/model#default` → 首轮消息使用该档位、Session 写入 `"default"` → 用同一个 `task_id` 继续 → R4 的 Session 投影将 `"default"` 解释为无档位。
- Source evidence: `packages/core/src/v1/config/provider.ts:85–90` 接受以字符串命名的配置档位；`packages/opencode/src/provider/provider.ts:1944–1949` 合并档位并只过滤禁用项；`packages/opencode/src/acp/service.ts:915,932–934` 已确认真实的 `default` 档位与存储哨兵同名；`packages/opencode/src/session/llm/request.ts:92–104` 会按消息档位应用 Provider 参数。
- Canonical-plan evidence: §6 接受可用档位；§10.2 用 `variant ?? "default"` 写入，并规定读取 `"default"` 时一律省略档位；§10.4 列出 Provider 的档位名；§18 只覆盖省略 `#variant` 后继续的情形。
- Responsibility owner: Task 的显式引用合同与已存模型恢复边界。
- Concrete behavioral consequence: 首轮使用 `default` 条目的参数，第二轮无覆盖地恢复却使用无档位参数。`provider/model` 与 `provider/model#default` 两种可接受输入写成了同一个状态。
- Pre-R1 baseline behavior on the same path: Task 没有显式 `#variant` 输入。Provider 支持名为 `default` 的真实档位，旧 Session 投影也已存在同名哨兵。
- Round basis: strict class。新 API 接受目录列出的真实档位，随后违背了本次要求的恢复行为；R4 新接入的读取投影使两种输入明确合流。
- Minimal correction direction: 确定并验证 `#default` 的一致合同：沿用现有保留字语义时，让目录和显式入口对齐；若继续支持真实 `default` 档位，则通过现有消息选择保留它与无档位的区别。

## Non-blocking findings

B-03 已解决。省略档位时，首次和恢复消息均为无档位，Session 继续使用既有哨兵。B-01、B-02 保持解决。

## Follow-up

原生 V2 runtime 的 Code Mode 保持为既有后续事项。

## Rejected speculation

无需新增存储迁移、备用 Provider、第二套模型解析或另一套权限框架。B-04 只涉及真实可用档位与默认哨兵同名。

## Requirement and traceability coverage

Code Mode-only 目录、显式覆盖、YAML 引用及独立 PR 与 Guard 已映射。当前缺口是受支持的命名档位 `default` 从目录、首次调用到恢复的一致语义。

## Primary-path and fallback verdict

继续复用 SessionTools、Agent、Task、Provider 与 Session/Prompt 的既有路径；没有候选备用实现。B-04 须在现有选择合同内解决。

## Release verdict

**BLOCK — R4，plan audit 第 4 轮，full-scope。**

### Plan audit — R5 (full-scope), original verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

Update the §19 file-count estimate to match the file plan. The estimate does not change the approved scope.

## Follow-up

Native V2 Code Mode remains outside this fork CLI port.

## Rejected speculation

The reviewed paths do not require a new storage format, second parser, model cache, or separate permission framework. The existing message retains the distinction between a named `default` variant and an omitted variant.

## Requirement and traceability coverage

R5 covers the Code Mode-only catalog, YAML model references, explicit task overrides, and continuity on resume. `Session.findMessage` already searches newest first. The plan uses the latest child user message only to distinguish the two meanings of the stored `"default"` value, and checks that the message matches the saved provider and model. The plan records both named-default and omitted-variant round trips and includes them in Task verification. Independent PR and Guard checks remain release requirements.

## Primary-path and fallback verdict

The plan retains one Task selection path and one Execute catalog path. The latest-message lookup interprets an existing storage value; it does not retry a failed lookup through a separate model resolver. B-01 through B-04 are resolved.

## Release verdict

**APPROVE — R5, plan audit round 5, full scope.**

### R6: PR #19 的协议回归

失败的 [Linux CI job](https://github.com/SMARK2022/opencode/actions/runs/50171670020/job/154721050733) 指向已发 PR 初始化 head `f3bd632c38b5334640f0e33a14e9785b9badaf6e` 的既有协议测试。按同一命令在本地同一生产树运行 `bun test --timeout 30000 test/tool/parameters.test.ts`，62 项通过、1 项失败，15 个快照通过、1 个失败。唯一差异为 `task` 的 `properties.model` 四行；`required` 不变。固定 pre-R1 基线仍是 `94326a224577f5e4360674d9ebd523a260e65b9c`。

R6 延续 R5 已审计的生产路线和所有测试。只更新 `packages/opencode/test/tool/__snapshots__/parameters.test.ts.snap` 中现有 `task` JSON Schema 快照的 `model` 对象，沿用实际工具描述和 `type: "string"`，保持 `required`、其他快照和所有生产源码原样。不使用整文件 snapshot 更新。先保留已复现红测，批准后核对 diff 只有这个对象，重跑完整参数合同 63 个测试和同一路径的 Task/Execute 定向行为测试，再跑确切暂存区正式 Guard、独立实现完整审计和提交 hook。CI 用已有 PR #19 的同一独立分支更新，核实修改后的 head 和所有适用检查；不合并。该补充是根据实测可达的已公开消费者修订文件计划，未新增运行时功能。

### Plan audit — R6 (full-scope), original verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

PR acceptance still requires verifying the applicable checks against the updated head after push.

## Follow-up

Native V2 Code Mode remains outside this port.

## Rejected speculation

The snapshot failure warrants no production change, CI workflow change, or bulk snapshot refresh.

## Requirement and traceability coverage

R6 retains the full R5 scope against the original `94326a2` baseline. The existing parameter test snapshots the public Task schema, and the approved production path adds the optional string `model`. R6 updates only that expected property, preserves `required` and the other snapshots, and specifies the parameter tests, focused behavior tests, staged Guard, and PR checks.

## Primary-path and fallback verdict

The Task model-selection path and Code Mode-only catalog remain unchanged. The snapshot records the intended wire contract; it creates no alternate production path.

## Release verdict

**APPROVE — R6, plan audit round 6, full scope.**

## 23. Implementation Evidence

已实现并冻结 R5 实际 diff，基线 `94326a224577f5e4360674d9ebd523a260e65b9c`。7 个生产文件：`schema/src/model.ts` 移入固定上游引用解析；`agent/agent.ts` 消费 YAML 并共享既有角色档校验；`tool/task.ts` 在子会话写入前决定一次真实选择（含恢复/催答）；`session/session.ts` 共享已有存储投影；`session/prompt.ts` 保持内部已确定的无档语义，并在两个公共会话路径提供已有服务；`session/tools.ts` 仅向原生 Execute 挂载私有叶；`tool/models.ts` 从启用的提供方投影分页目录。4 个测试文件覆盖 Task/YAML、真实 Prompt、Execute，以及 `test/session/tools.test.ts` 既有直接工具夹具新增的两行依赖注入（整包 tsgo 指出）。加本 plan 共 12 文件。删除三处重复角色/父档判断；无 DB 迁移、全局 parser 替换、额外缓存或外发模型运行。

Red → Green：实际 Markdown 委派旧模型 ID 为 `vendor/model#high`；修复后正确拆为 `vendor/model` 和 `high`，单独禁用档默认。显式 low 覆盖的基线收到角色 high；现在首轮、无输出催答、继续、改档与失败零 child 写入均有实际 Task 断言。真实 Task→Prompt 的无档旧值为两轮 xhigh；修正后两轮无档。具名 default 在原恢复得 undefined；现在两条子消息都保留命名档。Execute 的脚本首次失败为 Unknown tool '$opencode.models'；修复后查真实宿主目录，验证 query/provider/all/offset/limit 切页、混合模式、拒绝和同名扩展的行为。真实子任务取消回归暴露两个 Prompt 工具装配点缺少 Agent/Provider 注入，补全既有服务后四个取消用例及全套 Execute 通过。

本地命令/结果（Bun 1.4.4，在各包根目录；以下 test 均带 `--timeout 30000`）：

- `packages/opencode: bun test test/tool/task.test.ts test/agent/agent.test.ts test/config/config.test.ts`：207 pass，584 断言。
- `packages/opencode: bun test test/session/execute.test.ts test/session/tools.test.ts`：86 pass，961 断言。
- `packages/opencode: bun test test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/tool/registry.test.ts`：104 pass，681 断言。
- `packages/opencode: bun test test/session/prompt.test.ts`：162 pass，1 个既有 v2 projector skip，0 fail，860 断言。先前 shell 夹具的登录 Bash 没有临时 Bun PATH，以进程级 BASH_ENV 修正；并行负载下既有定时用例一次收到 101ms，串行整套通过，断言未改。
- `packages/opencode: GOMAXPROCS=1 GOMEMLIMIT=1200MiB tsgo --noEmit --singleThreaded`：0 错误，完整包检查；`packages/schema: bun test`：15 pass，55 断言；`bun run typecheck` 通过。`git diff --check` 通过。
- 真实 CLI 另行运行：临时实际 Markdown reviewer 以 `debug agent reviewer` 读回 `fixture/vendor/model#high`；`--tool execute` 脚本查询返回完整引用及 high；直接 `--tool models` 正确返回退出码 1。通过真实 `debug agent build --tool execute` 依次调用脚本中的两个 Task，本机回环 HTTP 夹具收到 `vendor/model` 与显式 `override-model`；两个任务都完成，读取本次隔离运行的子会话记录分别是 `vendor/model#high` 与 `override-model#low`。
- 范围限制：实际外部付费模型未调用；原生 V2 runtime 保留既有 Follow-up。平台 Guard/基于 PR 的检查须发布独立分支后以该 PR 的最新 SHA 验收，不合并。

第 1 轮实现审计指出具名档尚未进入 Task 回执。按 R5 §10.2 给原回执直接使用同一份 selection；新增断言基线缺少 `variant: "low"`，修正后通过，Task/Agent/Config 再跑 207 pass、585 断言。Guard 的 8 条静态发现均归于模型角色合并、叶的原生归属、以及 Task 选模三处；沿这些既有职责分别集中显式引用验证、已存模型读回、原生工具挂载/当前可用性，使用 Provider.getModel 已有的单一 typed failure（缺少模型）得到可选角色档；服务接口、行为和文件集保持相同。最终包 tsgo 0 错误；Execute/SessionTools 86 pass、961 断言；模型目录专项 Guard 3 个文件、0 errors 与 0 hints。串行运行仓库 `bun script/guard/check.ts . --files <全部变更路径>` 对 11 个源码/测试文件给出 `0 个错误 · 0 个提示`，exit 0，`git diff --check` 通过。生产净增 165 行；共 12 个文件（含本计划）。

第 2 轮已批准的快照在正常 commit-msg hook 的暂存区模式被新增行平均长度拦下（5 个文件，未生成 commit）。仅将新增的参数签名、对象字段与 fixture 展开为可读行；逐文件对比 TypeScript 语法节点种类、标识符、文字和子节点，5 个文件的 AST 与第 2 轮批准快照逐一相同。实际 commit message 的 `stagedSize` 给出零命中，文件路径和功能范围不变。使用与提交相同的信息运行仓库正式 wrapper `bun script/guard/gate.ts commit --message <提交信息>`，暂存区检查通过（1m13s，exit 0）；最终生产净增 193 行。

R6 红绿结果：同一 `test/tool/parameters.test.ts` 由 62 pass/1 fail 变为 63 pass/0 fail、16 个快照、89 断言；只在 `parameters.test.ts.snap` 增加 Task 的四行，`required` 与其余 15 个快照无 diff。代码目录、Task 模型选择、真实 Prompt 默认档的定向回归 3 pass/39 断言。相对于上一发布版本，工作树只有 canonical plan 和这份测试快照变更；7 个生产文件与上一个通过审计版本逐字一致。保持相同暂存树、命令和提交信息，以磁盘临时目录及低内存 Bun 配置完成正式暂存 Guard，exit 0（1m15s）。

## 24. Implementation Audit Record

## Blocking findings

### B-01 Task receipts omit the selected variant

- Violated invariant: T and approved R5 §10.2. The same resolved provider, model, and variant must feed child execution, storage, and the existing Task metadata projection.
- Evidence class: observed.
- Producer and execution path: An explicit or YAML-configured named variant resolves in Task → the child prompt and Session receive it → `ctx.metadata`, the Task result, and background job metadata receive only the provider and model ID.
- Source evidence: `packages/opencode/src/tool/task.ts:276–294` resolves the selection and destructures out `childVariant`; `:316–325` publishes the remaining `model` as metadata; `:362–386` passes the complete choice to child prompts. The new `packages/opencode/test/tool/task.test.ts` assertions check the prompts and Session but do not check receipt metadata.
- Canonical-plan evidence: R5 §10.2 explicitly includes the original metadata projection among the consumers of the resolved `{providerID, modelID, variant}`.
- Responsibility owner: TaskTool, which owns the resolved selection and constructs the receipt.
- Concrete behavioral consequence: Two successful calls using the same model with different variants return indistinguishable `metadata.model` values. The execution and storage records preserve the choice; the receipt does not.
- Pre-R1 baseline behavior on the same path: Metadata reported only provider and model, and Task had no explicit variant override. The approved change extends the existing receipt to reflect the newly selectable variant.
- Minimal correction direction: Use the already resolved selection in the existing metadata projection, then assert the named variant in the existing Task behavior test.

## Non-blocking findings

`git diff --check` passed. The frozen evidence records the package tests, type checks, and real CLI fixture run. PR Guard remains a post-push verification.

## Follow-up

Native V2 Code Mode remains outside this port.

## Rejected speculation

The audited change does not warrant a new storage representation, duplicate parser, or separate permission mechanism.

## Requirement and traceability coverage

The implementation covers the Code Mode-only catalog, Markdown and explicit model references, child Session persistence, continuation, and the named `default` round trip. B-01 is the remaining gap between the approved plan and the actual metadata projection.

## Primary-path and fallback verdict

The diff uses the existing Execute host and Task/Prompt path. B-01 can be corrected at the existing receipt construction without a second model selection path.

## Code quality verdict

The reviewed changes are localized to the intended owners and fixtures. The receipt projection must match the approved contract before release.

## Release verdict

**BLOCK — implementation audit round 1, full actual diff against approved R5.**

### Implementation audit — round 2 (full-scope), original verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

`git diff --check` passed on the audited diff. The plan records the local tests, type checks, CLI fixtures, and Guard results. The remote PR checks remain to be verified against the pushed SHA.

## Follow-up

Native V2 Code Mode remains outside this port.

## Rejected speculation

No additional parser, storage format, or permission system is required by the audited paths.

## Requirement and traceability coverage

Implementation B-01 is resolved. The receipt now uses the complete model selection, and the Task test asserts `variant: "low"` alongside the provider and model ID. The full diff also covers Code Mode-only discovery, YAML model references, explicit overrides, resume, and the named `default` round trip.

## Primary-path and fallback verdict

The model catalog stays within native Execute and reuses the existing permission and invocation path. Task resolves the model once and projects that same selection into the child prompt, Session, and receipt. No alternate success path was introduced.

## Code quality verdict

The rework keeps validation, resume interpretation, and catalog availability with their existing owners. It preserves the approved scope and adds a regression assertion for the corrected receipt.

## Release verdict

**APPROVE — implementation audit round 2, full actual diff against approved R5.**

### Implementation audit — round 3 (full-scope), original verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

`git diff --cached HEAD --check` passed for all 12 staged files. The plan records a passing staged Guard check. Remote PR checks remain to be verified against the pushed commit.

## Follow-up

Native V2 Code Mode remains outside this port.

## Rejected speculation

The staged changes do not require a new parser, storage format, or permission system beyond the approved plan.

## Requirement and traceability coverage

The full staged diff preserves the approved behavior: Code Mode-only model discovery, YAML model references, explicit Task overrides, model retention on resume, and accurate Task receipts. The receipt regression assertion from round 2 remains intact.

## Primary-path and fallback verdict

The catalog remains inside native Execute. Task resolves the model once and uses that selection for the child prompt, Session, and receipt. The staged formatting changes introduce no alternate execution path.

## Code quality verdict

The staged changes since round 2 preserve production and test behavior. No scope drift or weakened assertions found.

## Release verdict

**APPROVE — implementation audit round 3, full staged diff against approved R5, index tree `4b0b8e89edfee8df6272e7a696e2214d1deac769`.**

### Implementation audit — R6 (full-scope), original verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

The index matches the supplied tree, and `git diff --cached HEAD --check` passed. The updated PR head still needs remote CI verification.

## Follow-up

Native V2 Code Mode remains outside this port.

## Rejected speculation

The CI failure does not require production changes, a workflow change, or a bulk snapshot refresh.

## Requirement and traceability coverage

Compared with the previously approved implementation tree, only the canonical plan and four lines in the Task parameter snapshot changed. The snapshot now records `model` as an optional string with the approved description. The `required` list and other snapshots are unchanged. The plan records 63 passing parameter tests, all 16 snapshots passing, and three targeted behavior regressions passing.

## Primary-path and fallback verdict

The approved Code Mode-only catalog and Task model-selection paths remain unchanged. The snapshot adds no runtime behavior.

## Code quality verdict

The staged repair is limited to the existing contract test and its audit record. No assertion was weakened.

## Release verdict

**APPROVE — full staged implementation diff against approved R6, index tree `488cecd589c37131ee254f8fb7174d5ddb03cda0`.**


## R7 Revision Delta（2026-12-22）

用户显式更新目录可见性和实现方式；§1、2、4–7、10.3–4、11–20 更新。历史 R1–R6 审计/实现记录是历史，不适用于已替换的宿主叶、普通列表隐匿与临时依赖装配；Task/YAML 原设计和能力保持。新需求需全范围独立审计。

### R7 independent plan audit, round 1 (full scope)

## Blocking findings
No blocking findings.

## Non-blocking findings
N-01：分页测试的假 Provider 目前注入 `resolveTools()`，而 Registry 使用测试层预先绑定的 Provider（`test/session/execute.test.ts:59–81,482–483`）。实施时应在该用例的 Registry 测试层绑定同一份目录夹具，保留原来的分页、排序和字段断言。R7 已将该文件和这些行为纳入验收，无需另增生产分支。

## Follow-up
原生 V2 runtime 的 Code Mode 仍是独立事项；本次覆盖 fork 的现有 CLI。

## Rejected speculation
没有把同名自定义工具和原生工具混为一类的必要。`tool/tool.ts:211` 已保留原生 decoder；Registry 的插件包装器不设置这个字段，现有来源信息足以分类，无需新增属性。

## Requirement and traceability coverage
核对了固定基线 `94326a2`、已暂存的原 PR 变更及 R7 计划。`registry.ts:233–275,291–299` 是原生工具登记出口；SessionTools 现有模式和权限过滤决定模型顶层工具；`code-mode.ts:193–209` 决定初始签名和搜索目录。R7 将 `models` 接入这条链，保留 Notebook 专属提示、同名插件覆盖以及关闭 Execute 后的普通入口。Task 显式选模、YAML 引用、父子会话传递、恢复与默认档有对应 owner、调用路径和行为测试。原 PR 分支、指定 lease、Guard 和不合并均已列入验收。

## Primary-path and fallback verdict
目录只向 Registry 登记一次，两处展示决策复用同一分类；删除临时安装、成员特判和额外服务装配。模型查询仍使用 `Provider.list`，无第二个目录或失败后补装路径。

## Release verdict
APPROVE：仅放行 canonical plan R7。


## R8 Revision Delta（2026-12-22）

R7 实现复用统一登记后，实际 staged Guard 报 `packages/opencode/src/tool/models.ts:41 boundary-only-validation`（业务工具对 `ctx.extra.model` 的 unknown 收窄），所以 R7 不能提交。§10.3 的唯一修订是复用 Task 的 `MessageV2.get({sessionID: ctx.sessionID, messageID: ctx.messageID}).pipe(Effect.provideService(Database.Service, database), Effect.orDie)`。实际 `session/tools.ts:140–145` 调用上下文的 messageID 取本轮 processor.message.id；`test/session/execute.test.ts:436–449` 已保存同一助手消息；`cli/cmd/debug/agent.handler.ts:177–195` 也先更新当前助手消息再执行工具；`tool/task.ts:291–297` 已用这一明确类型的来源取 providerID/modelID，`tool/registry.ts` 依赖图包含 Database（Task 已依赖）。`MessageV2.get` 已有 owner 按 session/message identity 定位指定消息，区别于历史消息或持久化 Session 的旧模型。读取 `info.role === "assistant" ? info.providerID : undefined` 保持确定性的无 provider 排序；使用现有数据，不新加字段、服务层、API、分支注入、绕过规则或额外 fallback。真实查询页测试验证 openai 优先于按字母更早的 gateway；原 query、pagination、permission、直接调用、Notebook 与 Task/YAML 全保留。重新执行该查询矩阵、完整 10 文件回归、两包 typecheck、staged Guard；按 R8 全 scope 审计。

R7 实施证据（历史，R8 尚未改生产）：正式红 0 pass/10 fail；R7 green 12 pass/119 断言；首次全回归 620 pass/2 fail/1 skip（完整目录夹具需显式禁 models；登录 shell 找不到 Bun）；修正已有完整目录夹具、通过临时 BASH_ENV 恢复 Bun 路径后真实全回归 622 pass/1 skip/0 fail，16 snapshots，3197 assertions，144.47 秒。补齐 direct result 类型窄化后最终 12 项、295 assertions、0 fail。Schema 正常 typecheck 成功；opencode 默认并行两次被环境 SIGKILL，正常完整编译 `bun run typecheck --singleThreaded` 成功（保留所有检查）。staged Guard 的实际业务层 unknown 问题是 R8 修订理由，不能沿 R7 提交。


### R8 independent plan audit, round 1 (full scope)

## Blocking findings
No blocking findings.

## Non-blocking findings
无。R7 的 N-01 已在测试层处理：分页用例给 Registry 绑定专用 Provider，保留了真实搜索、当前提供者优先、分页和权限断言。

## Follow-up
原生 V2 runtime 的 Code Mode 仍由原计划单独跟踪。

## Rejected speculation
无需为找不到当前助手消息增加备用查询。会话工具传入本轮 processor 的消息 ID；普通会话和 debug agent 都先保存这条助手消息，再执行工具。Registry 已声明 `Database.node`。

## Requirement and traceability coverage
R8 修订限于模型目录排序的数据来源。`session/tools.ts` 提供当前会话和消息 ID，`MessageV2.get` 同时按两个 ID 定位消息，`tool/task.ts` 已使用同一接口。分页夹具让当前提供者 `openai` 排在字母序更早的 `gateway` 之前，可检出选错提供者。其余范围逐项核对：Notebook 与 models 共用搜索和顶层展示分流；插件覆盖与权限仍走 Registry；Task/YAML 引用解析、显式覆盖、恢复、后续提示与持久化均保留原映射和验证。既有 PR 分支、force-with-lease、Guard 与不合并要求不变。

## Primary-path and fallback verdict
一次注册、一个可见性谓词、一份提供者目录。R8 以当前助手消息替换 R7 对 `ctx.extra.model` 的业务层类型收窄；不新增属性、注入点或备用数据源。

## Release verdict
APPROVE：仅放行 canonical plan R8。实际实现与 Guard 结果留待实现审计。


## R9 Revision Delta（2026-12-22）

R8 专项 13 pass、297 assertions；实际正常 staged Guard 1m08s 通过。运行 R8 全回归时发现 PR 远端 `mergeable=false`、`mergeable_state=dirty`，base 分支已前移，停止旧基线剩余验证。`git fetch --no-tags origin dev1-smark` 证实新 tip `661e14932026785a6feb33b569f20d9116534164`；API 较旧的 base `4a88578b6b259e6e89d3cd09d822b1027b7d3ecc` 是其祖先；旧头 `e31905b24e1a0e4d68ffd4e439677463805fa2a1` 未变。只读 `git merge-tree 94326a2 661e149 e31905b` 显示 Task 选择与 Task 测试相邻块冲突，`git diff --name-only 94326a2 661e149` 与 R8 的交集为 `session/prompt.ts`、`tool/task.ts`、`test/session/prompt.test.ts`、`test/tool/task.test.ts`；DEV 的 72ee6b7 已引入 Astra Persistent 合同，不能用原提交覆盖。当前检出根 `opencode-pr19-current`，HEAD 固定最新 DEV 661e149；原工作区 R8 变更完整保留；新工作区规划阶段只复制、修订同一 canonical plan，尚未改生产或测试。

从固定 R1 94326a2 到完整目标的全部 R8 行为及独立审计不缩减。发布时以 661e149 作新提交的唯一父节点；所有 125 个已存在的 DEV 文件变动由 base 提供，PR 相对该父节点仍限定 R8 的 14 个路径，不把主线改动带进 PR diff。应用 R8 已审策略于新父节点，保留 DEV 在 `prompt.ts` 的 compaction/workingUser、会话模型状态与 persistent 更新代码，R8 prompt 私有 exactModel/currentModel 提取均在不同块；新 `ProviderTransform` import 与本来新增的 `Agent` helper 合并。`tool/task.ts` 现有 `inheritedTaskVariant(next,ctx.extra,variant)` 在 next.model 时返回 undefined，否则调 `ProviderTransform.inheritedVariant`；R8 选择 owner 已有已存/角色/显式分流，所以只在最终继承父选择分支使用后者，删除已被选择分流承担角色判断的 helper，保留 DEV 的父后台通知档位三元式。需求：父 Astra Persistent 不隐式传给新 child；正常父 variant 仍继承；同 child 无覆盖 resume 保留此前选择；显式 model#variant/角色配置依 Provider 校验，保持用户选择；nudge 与首轮同一选择；父后台完成通知遵守 DEV 当前档位规则。`ProviderTransform.inheritedVariant` 已在 task.ts、prompt.ts 使用，不新增解析器或针对 persistent 的重复判断。仅在 `test/tool/task.test.ts` 合并保留 DEV 的完整 “Astra Persistent is not inherited on child creation, resumption or nudge” 原测试以及 R8 的完整 YAML/显式选择测试；`test/session/prompt.test.ts` 保留 DEV 新测试与旧 R8 exact 选择回归。其余来源无冲突，仅应用原 R8 已批准差异，且用户未授权修改其它路径。

验证：新父节点 lock 版本有变化，先 frozen install；原有 Persistent 回归验证 base 行为；原 R1 缺功能的实际红记录保留。批准后应用全部 R8 修订并处理四处相交文件，通过 Persistent 现有断言检验该继承语义（禁止直接覆盖），运行该测试、新旧 R8 目录矩阵、10 文件完整回归（包含 DEV 新测试）、两包 typecheck、staged Guard；远端 PR Guard/Test/typecheck/Build 以新头为准。变更范围依然 14 个路径，旧固定基线用于需求与红信号，661e149 用于 PR 差异、合并与独立实际实施审计（两份基线对照）。原分支 CAS lease 预期 e31905b 不变；不 push 新远端分支，不合并。

R9 新父节点实际基线实验：`bun install --frozen-lockfile`（根目录）成功，2389 packages；`cd packages/opencode && bun test --timeout 30000 test/tool/task.test.ts -t 'Astra Persistent is not inherited'` 实际 1 pass、2 assertions、0 fail。当前 DEV git status 只含 canonical plan；确认待保留功能在新父节点已经存在，R9 修复要与其共同工作。


### R9 independent plan audit, round 1 (full scope)

## Blocking findings
No blocking findings.

## Non-blocking findings
N-02：当前 DEV 的 Persistent 用例覆盖父档位不隐式传入子会话；已有选模用例覆盖显式选档与恢复。实施时可在同一夹具中用显式 `#persistent` 创建子会话并恢复，直接验证只有隐式继承会过滤该档。无需增加生产逻辑。

## Follow-up
原生 V2 runtime 的 Code Mode 继续独立跟踪。

## Rejected speculation
DEV 相对原始基线改动了 125 个文件；其中仅 4 个与原 PR 路径相交。没有理由把其他 DEV 文件纳入此次修改，或再实现一套 Persistent 判定。

## Requirement and traceability coverage
核实发布父提交为 `661e14932026785a6feb33b569f20d9116534164`，原始基线仍为 `94326a2`。DEV 的 `ProviderTransform.inheritedVariant` 只过滤符合 Astra 条件的 Persistent 隐式继承；R9 保留该入口、父后台通知的当前档位规则，以及 Prompt 原有的压缩续接行为。Notebook 共用展示分流、models 登记与排序、插件覆盖、权限、Task/YAML 选模、恢复和 nudge 均保留 R8 的行为及验证。最终 PR 差异以发布父提交计，仅更新既有分支，不合并。

## Primary-path and fallback verdict
显式选择、已保存的子会话选择、角色配置和父模型继承仍由 Task 一次决定。只有最后一项调用 DEV 已有的继承过滤器；首轮和 nudge 共用结果。没有新增属性、注入点或备用成功路径。

## Release verdict
APPROVE：仅放行 canonical plan R9。


## R10 Revision Delta（2026-12-22）

R9 实际新父节点 661e149 的冲突已解决，其中 Task 只在最终继承分支调用已有 `ProviderTransform.inheritedVariant`，背景父通知保持 DEV 原公式，Prompt 的其他 DEV 持久化、压缩和 goal 行为无改动。专项 15 pass/325 assertions/0 fail；N-02 已补入 DEV 原 Persistent 测试：父档隐式不继承保持原有两项断言，显式 `test/gpt-6.3-astra#persistent` 创建和恢复（含 nudge）得到四个 persistent，实际持久化 persistent；本轮两类真实测试均通过。新父节点实际 staged Guard 返回 `packages/opencode/src/tool/task.ts:309 normalization-owner-only`，对从 Schema Ref/角色选择得到的 `childVariant ?? "default"` 业务层配置字段补值不允许。R10 只把既有 `session/prompt.ts:1161–1169` 的完整存储投影移到 `Session` owner（已有 R8 `Session.promptModel` 负责逆投影；`SessionV1.User["model"]` 是现有消息模型类型），`task.ts` 使用 `Session.storedModel(selection)`，普通 Prompt 使用 `Session.storedModel(info.model)`。移除 Task 和普通 Prompt 重复拼接 schema fields、默认值，统一写入契约，不改 Schema、配置、属性、数据库、API 或其余创建者，不做规则绕过。R9 其余全部需求、14 个文件路径、发布父节点和原始固定基线保持不变。重新跑原有真实 Task/YAML/存储/命名 default/普通 Prompt/显式无档与 Persistent 既有断言；本次 Guard 的红信号已经实际执行，随后跑正式同一 Guard、10 文件完整回归和两包 typecheck，独立审计全 scope。


### R10 independent plan audit, round 1 (full scope)

## Blocking findings

### B-01：R10 的存储投影仍触发同一条 Guard 规则

- Violated invariant：提交必须通过正常 Guard。
- Evidence class：observed。
- Producer and execution path：Task 的 `selection` 与普通 Prompt 的 `info.model` 都传入拟议的 `Session.storedModel(model: SessionV1.User["model"])`；该函数读取 `model.variant` 并补 `"default"`。
- Source evidence：`packages/schema/src/v1/session.ts:388–392` 声明可选 `variant`。`script/guard/semantic.ts:72–86` 根据**字段声明来源**和当前文件是否相同判定，移动消费代码不会改变字段来源。
- Canonical-plan evidence：§10.2、R10 Revision Delta。
- Responsibility owner：会话存储表示负责哨兵转换；Guard 同时要求可选 Schema 字段的字面默认值由声明 owner 处理。
- Concrete behavioral consequence：我将计划中的函数仅加入 TypeScript **内存源码**，使用仓库的 `semantic()` 和 `packages/opencode/tsconfig.json` 检查。真实结果是 `packages/opencode/src/session/session.ts:1165 normalization-owner-only`，命中 `variant: model.variant ?? "default"`。工作树和 index 未改。照 R10 实施仍无法通过提交门禁。
- Pre-R1 baseline behavior on the same path：普通 Prompt 原地执行这段投影，基线没有本 PR 的 Task 新写入路径；移动后的函数是新增门禁检查位置。
- Round basis：introduced by delta。
- Minimal correction direction：修订同一计划，让消息到存储的共享投影与字段默认值归属同时满足仓库规则；先用同一 Guard 对具体候选做隔离验证，再送审，不放宽规则。

## Non-blocking findings
无新增。N-02 已通过显式 `#persistent` 创建、nudge 和恢复断言落实。

## Follow-up
原生 V2 runtime 的 Code Mode 保持原范围。

## Rejected speculation
共用 Registry 和 Notebook 的展示规则与本次失败无关，无需改动注册、权限或工具属性。

## Requirement and traceability coverage
复核了模型目录、Task/YAML 选模、消息与存储档位、Persistent 继承，以及指定 PR 分支和 Guard 验收。阻塞仅在 R10 新增的存储投影与实际门禁冲突。

## Primary-path and fallback verdict
共用一次存储转换的方向保留。该问题不需要第二条写入路径或执行失败后的回退。

## Release verdict
BLOCK：R10 不放行。

## R11 Revision Delta（2026-12-22）

接受 R10 的真实 Guard blocker。保持 R9 当前实现与 R10 共享一次转换的目标，以可选字段的现有声明 owner `packages/schema/src/v1/session.ts` 为唯一存储映射位置，不在 Session 业务层创建 helper；现有 `User.model` 与 `SessionInfo.model` 同文件声明，直接复用既有类型；无需新 schema 字段、恢复路径、判断或重写 Guard。普通 Prompt、Task 均从现有模块 `@opencode-ai/schema/session-v1` 导入 `storedModel`，现有 barrel `session-v1.ts` 已 `export * from "./v1/session"` 无需变更。旧基线与 661e149 父节点不变；PR 文件范围 15 个（原 14 + 已有声明 owner 1），Δ 仅此共享投影及两个调用。先通过内存的 actual semantic 规则验证位置正确，再送审；然后继续同一实际 Guard、完整回归及独立实施审计。


R11 候选真实隔离实验（独立 auditor 的原有 Guard `semantic()`）：用 `bun -e` 在 `packages/opencode/tsconfig.json` 创建 `ts.Program`，仅在 CompilerHost.readFile 内替换 `packages/schema/src/v1/session.ts`、Task 与 Prompt 三个文件，逐文件调用仓库 `semantic(program, source, file)`。三处候选新变化的 normalization-owner-only 命中均为 0，退出码 0；Prompt 既有 `lastUser.model.variant ?? ""` 已存在于发布父提交 661e149 第 1924 行，与候选无关。未写工作树或 index；正式 staged Guard 仍须执行。


### R11 independent plan audit, round 1 (full scope)

## Blocking findings
No blocking findings.

## Non-blocking findings
无。R10 的 B-01 已解决：`storedModel` 移到 `User.model.variant` 的声明文件，Task 和 Prompt 通过已有的 `@opencode-ai/schema/session-v1` 出口共用它。独立内存实验已验证，三处候选改动对 `normalization-owner-only` 的新增命中均为 0。

## Follow-up
原生 V2 runtime 的 Code Mode 保持原范围。

## Rejected speculation
无需新增模型属性、另设存储入口或调整 Guard。现有模块出口已能提供共享投影。

## Requirement and traceability coverage
R11 保留 Notebook 与 models 的统一展示分流、权限与插件覆盖、Task/YAML 显式选模、父档位继承、恢复和 nudge。当前 DEV 的 Persistent 行为有成对断言：父档位不隐式传入，显式 `#persistent` 在创建和恢复后保留。原始需求基线仍为 `94326a2`；发布父提交为 `661e149`，只更新 PR #19 的既有分支，不合并。

## Primary-path and fallback verdict
一次选模，一处写入投影。普通 Prompt 和 Task 各自沿原调用路径使用相同的存储契约，无备用写入路径。

## Release verdict
APPROVE：仅放行 canonical plan R11。正式 staged Guard、完整回归和独立实现审计仍须通过。


## R11 implementation evidence (2026-12-22)

工作区 HEAD 是新 DEV `661e14932026785a6feb33b569f20d9116534164`，fixed original baseline `94326a224577f5e4360674d9ebd523a260e65b9c`；旧 PR 头 `e31905b24e1a0e4d68ffd4e439677463805fa2a1` 已在原本地工作区 soft-reset 并保留为 staged 内容。新的隔离检出只应用原 PR 差异，保留上游 125 路径的现有 commit history。`git diff --cached --name-only` 15 个文件（含本计划）：`packages/opencode/src/agent/agent.ts`、`session/{prompt,session,tools}.ts`、`tool/{code-mode,models,registry,task}.ts`、`test/session/{execute,prompt}.test.ts`、`test/tool/task.test.ts`、`test/tool/__snapshots__/parameters.test.ts.snap`、`packages/schema/src/{model,v1/session}.ts`。生产差异 +244/-64 = +180 lines（相对发布父节点）。`session/tools.ts` 仅共享谓词的 import 和使用两行变更；`code-mode.ts` 统一分类同时保留 Notebook 提示；`registry.ts` 常规工具登记；`models.ts` 单一 Provider.list 目录；Task/YAML 路径保留完整原需求。在新父节点上移除被显式分支取代的 inheritedTaskVariant helper，复用 ProviderTransform.inheritedVariant；后台通知保持 DEV 字节逻辑。`storedModel` 位于字段声明 owner，在两个既有调用者复用原有哨兵映射；Session.promptModel 保留原逆映射。不存在额外注入、registry 绕开、临时装配、新属性、新开关、修改的 CI 或依赖文件。

Red→Green：原始基线 Model.Ref 带 # 档位拆分不满足要求、Task 无 model、无 models；R7 正式红 0 pass /10 fail，绿 12 pass；R8 实际业务层 unknown Guard 红，换现有 MessageV2.get 后 staged Guard 通过；R9 最新 DEV 基线 Persistent 原测试 1 pass，R9 合并后 15 pass、325 assertions；R9 storage 默认值 Guard 红；R10 独立内存审计验证不满足规则；R11 声明 owner 内存验证 0 新增 normalization-owner-only；最终正式 staged Guard 已通过。原有 Named default、无效 variant 拒绝、同 child 恢复/切换、角色配置、nudge 以及真实直接/Execute 查询和分页由原行为断言覆盖；R9 额外用真实 Astra 指定档验证只有隐式继承过滤 Persistent，显式创建与恢复四次均传同一档。

最终验证（Bun 1.4.4；项目根执行 `bun install --frozen-lockfile` 2389 packages）：

- 根目录 `bun script/guard/gate.ts commit --message /tmp/pr19-r7-commit-msg` 实际通过，1m14s；未启用跳过、豁免或修改 Guard。
- `packages/opencode`: `bun test --timeout 30000 test/session/execute.test.ts test/session/tools.test.ts test/tool/registry.test.ts test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/tool/task.test.ts test/session/prompt.test.ts test/agent/agent.test.ts test/config/config.test.ts test/tool/parameters.test.ts` 实际 638 pass，1 原有 skip，0 fail，16 snapshots、3250 assertions，147.60 秒。保留上游新增测试。
- `packages/opencode`: `GOMAXPROCS=1 GOMEMLIMIT=3000MiB bun run typecheck --singleThreaded` 实际退出 0，完整 typecheck（默认并行曾环境 SIGKILL）；`packages/schema`: `bun run typecheck` 退出 0。
- `packages/schema`: `bun test ./test` 实际 15 pass、0 fail，55 assertions，6 文件，173ms。
- `git diff --cached --check` / `git diff --check` 无问题。

Path verdict：注册一次、显示一次共享谓词，两种实际模式使用同一模型工具；原生和同名扩展、直接与 Execute 调用、权限重读保持；模型引用只解析自身输入；Task 一次选择、两轮子提示和持久化记录一致；原生 V2 Code Mode 是 follow-up。后续未验证的是最终本地正常 commit hooks 以及 GitHub 新提交的真实 PR Guard/Test/typecheck/Build（必须在审计后发布且等实际检查，不合并）。


### R11 independent implementation audit, round 1 (full scope)

## Blocking findings
No blocking findings.

## Non-blocking findings
无。R10 的 B-01 已在实际代码中关闭：普通 Prompt 和 Task 都使用 `packages/schema/src/v1/session.ts:402` 的 `storedModel`，正式 staged Guard 已通过。

## Follow-up
原生 V2 runtime 的 Code Mode 不在此次移植范围。新提交的远端 PR 检查须待推送后核实。

## Rejected speculation
无需为 models 新增工具属性、独立权限或备用注册路径。原生工具、同名扩展和 MCP 的来源已有可靠区分。

## Requirement and traceability coverage
独立比对了发布父提交 `661e149` 与实际 index tree `b427c8c00319b0ffa1fd9d16f8e88ae69139b6fd` 的全部 15 个文件，并对照原始基线 `94326a2`。原生 models 常规登记一次，与 Notebook 共用 Execute 优先分流；真实搜索、调用、分页、关闭模式直调、权限撤销和同名覆盖均有行为测试。Task/YAML 选模、无效引用拒绝、恢复、nudge、名为 `default` 的真实档位，以及 Persistent 的显式选择和隐式继承均保留独立断言。

## Primary-path and fallback verdict
SessionTools 的生产差异只有分类谓词的导入和调用两处。已删除旧宿主注入与可用性特判；目录仍只读取 `Provider.list`。Task 只决定一次子模型，Prompt 与 Task 共用存储投影，保留新 DEV 的父后台通知规则。

## Code quality verdict
已核对原始日志：staged Guard 通过；10 文件回归 **638 通过、1 项原有跳过、0 失败**，16 个快照；Schema 测试 **15 通过、0 失败**。两包均执行完整类型检查，`git diff --cached --check` 无问题。未发现范围外生产修改或弱化断言。

## Release verdict
APPROVE：放行 R11 的上述实际实现树，可按既定流程提交并更新原 PR。远端 Guard 以新提交的实际结果为准。


## R12 Revision Delta（2026-12-24）

- Source：§1 四条原始 user 消息；取代 R11 的 OFF 直接模型目录及无条件 Task model。显式用户决定不调整已确认的 default 并发问题。
- Changed body：§1–20 全部仍有效的旧行为在同一完整文档保留，增加 M/D/L/P、对应所有者/入口/测试及实际反馈；删除过时 OFF 直调测试与说明；删除单用 helper 和重复查找/全局候选持有，保留原 model parser、role/default/存储、Task nudge、Notebook、原生权限和插件规则。
- Fixed R1 baseline 94326a2；当前发布共同基线 0bef02f；原 HEAD a8221a8 纯回放 2f497ea，唯一冲突的两方夹具语义保留。交付两个 commit，旧提交公开历史重放 + 新提交；仅预期旧 HEAD 精确 lease 更新原分支。纯回放 91 pass，0 fail；新方案实际 red 和隔离验证见 §18。无当前 R12 正式生产改动。
- Plan audit R12：pending, full-scope。

### R12 independent plan audit, round 1 (full scope), Dot adversarial_auditor, GPT-6.2 Astra Ultra

## Blocking findings

### B-01：两个目录中已有的向量模型仍会被当成聊天模型

- Violated invariant: M 要求目录与 Task 显式选模排除已确认的检索模型。
- Evidence class: observed
- Producer and execution path: Provider 从目录读入模型 ID、family 和模态；`ModelsTool` 与 `TaskTool.requestedModel` 都将使用计划中的 `Provider.isChatModel`。我对仓库中两条实际记录运行了 §10.4 的完整判断：`voyage/voyage-4-lite`（family `voyage`）与 `workers-ai/@cf/baai/bge-m3`（family `bge`）均为文本输入、文本输出，判断结果均为 `true`。
- Source evidence: `packages/opencode/test/tool/fixtures/models-api.json:7437–7450,76817–76830`；`packages/opencode/src/provider/provider.ts:1615–1667`；`packages/opencode/src/tool/models.ts:53–65`；`packages/opencode/src/tool/task.ts:124–135,300–320`。[Voyage 的模型文档](https://docs.voyageai.com/docs/embeddings)和 [Cloudflare 的 BGE-M3 接口](https://developers.cloudflare.com/workers-ai/models/bge-m3/)均确认这些模型返回向量。
- Canonical-plan evidence: §6、§7–9 M、§10.4、§18。§18 的 67/67 只统计描述明确标注用途的记录；上面两条的目录描述都把它们写成通用助手，故跳过了真正的反例。
- Responsibility owner: 已选定的 V1 Provider 聊天模型分类入口。
- Concrete behavioral consequence: 启用相应 provider 后，原生目录会推荐这两个模型；Task 接受显式选择并先创建或更新子会话，随后将聊天任务发往向量模型。
- Pre-R1 baseline behavior on the same path: 固定基线没有可推荐它们的原生模型目录或可显式指定它们的 Task 参数；纯回放版本仅检查文本输出，同样误收。R12 所承诺的这项修复在具体目录条目上尚未完成。
- Round basis: introduced by delta
- Minimal correction direction: 在同一个 Provider 判定里覆盖目录中已核实的检索家族，并用上述真实条目验目录和 Task 两个消费者；无需扩展 Provider 通用接口、改变默认模型或引入在线查询。

## Non-blocking findings

无。

## Follow-up

维持具名 `default` 并发续调与原生 V2 Code Mode 两项既有范围决定。无法识别的自定义模型可以保留为局限；B-01 中两个已知 API 模型有明确的提供者合同。

## Rejected speculation

未要求按 `tool_call` 淘汰不能调用工具的聊天模型，也未要求识别所有未来的第三方别名。

## Requirement and traceability coverage

已复核固定基线、纯回放后的实际改动及 R12 完整需求。`git range-diff` 显示冲突整合保留了 DEV 的 echo 测试夹具与 PR 的 Provider 测试夹具。Task 的展示协议与实际解码可分别裁剪和拒绝；Registry 共同出口覆盖 Session、HTTP 与 debug；YAML 配置、child 恢复、分页和现有权限路径均有可执行验证。仅 M 的分类实验漏掉上述有生产者证据的记录。

## Primary-path and fallback verdict

模式开关归 Task 与 Registry，分类由 Provider 统一提供，目录按 provider 分页。B-01 可在既定路径修正，无需备用成功路径。

## Release verdict

BLOCK：canonical plan R12 暂不放行。

## R13 Revision Delta（2026-12-24）

- R12 B-01 已核实：Voyage 官方文档、Cloudflare/BAAI 模型卡证实实际 API 是 embedding；全目录扫描再确认 BGE family=gemma 与 NV-EmbedCode 无 family 两个真实模型，核验官方模型卡。修订 §4/6/7–9 M、§10.4、§13–18：仅扩大同一 Provider 判定有证据的 token 为 embedcode、bge、voyage，增加上述真实记录的 tests；无新接口、属性、层、分支或机制。85 个匹配，逐组分页 960 对照再次通过。
- 旧 R12 判决保留；全部原始需求、其他 owner/路径、固定/发布基线、两提交和真实验证维持。R13 独立 plan full-scope 待审。

### R13 independent plan audit, round 2 (full scope), Dot adversarial_auditor, GPT-6.2 Astra Ultra

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

保持具名 `default` 并发续调、原生 V2 Code Mode 和无法识别用途的第三方自定义模型三项既有范围决定。

## Rejected speculation

无需扩大模型类型定义、引入用途查询服务，或以 `tool_call` 等通用能力作为聊天模型的必要条件。

## Requirement and traceability coverage

R12 B-01 已解决。独立检查目录中含 `voyage`、`bge`、`embedcode` 的 22 条实际记录，并对照 R13 的正式分类表达式逐项验证，均正确排除。包括 family 为 `gemma` 的 BGE 模型、无 family 的 NV-EmbedCode，以及前轮两个实际反例。新增识别范围有提供者合同和目录记录支撑。

完整复审保留了 Task/YAML 选模、恢复、Code Mode 开关、Notebook 共用分流、权限、分页和原分支两提交的发布合同。其余路径、验证与责任归属保持不变。

## Primary-path and fallback verdict

Provider 统一承担模型分类；Task 和 models 共用该判断。R13 只扩大经证实的分类条件，无新增接口、备用路径或额外状态。

## Release verdict

APPROVE：仅放行 canonical plan R13。正式回归、Guard 和独立实现审计仍须通过。

## R14 Revision Delta（2026-12-24）

- R13 plan audit 已放行，R13 实际行为测试 red/green：Execute catalog red 0/1（多收6条）→ 1/0、11 assertions；Task 分类 red 0/1、24 assertions → Task/Provider 2/0、34 assertions；mode red 7/5/131 → 17/0/359。正式 11 文件首次全量 768 pass/1 skip/1 fail、16 snapshots、3658 assertions，唯一失败 `coalesces direct shell progress without changing final output` 的实际输出 `opencode: line 5: bun: command not found`，是登录 shell PATH；已用 /tmp/pr19-bash-env 的 BASH_ENV 验证 bash -lc bun --version=1.4.4，任务阶段原 11 文件整套重跑，未改测试逻辑。Schema 15 pass/0 fail/55 assertions，两包完整 typecheck 均退出0。
- 实际 staged `bun script/guard/gate.ts commit --message /tmp/pr19-r13-commit-msg` 失败（56s）：cc-excess Agent.state 17>允许14、ModelsTool execute 2>允许0、TaskTool.execute 25>允许23。三项真实门禁导致停止实施，未提交。仅对已证实 Guard 错误修订既有 owner：Agent 精确恢复纯回放 HEAD 的 applyConfiguredModel 及调用；models 的 limit/offset 缺省在原 Schema decode 定义（既有 WebFetch 格式，wire/schema fail boundary 不变），Task 把前置两种 feature guard 归一私有 validator，内部只传已拥有 params/codemode，不增加配置读取，代码 owner 不变。未修改任何普通路径、功能范围、模型类型、队列或用户指定的两提交合同。
- 隔离真实 `script/guard/shape.measure` 对原文件与 /tmp/pr19-plan-probe/r14-{agent,models,task}.ts 候选执行，Agent 对应 finding 17→14；Models 2→0；Task 25→21，depth/await/poll 均0。真实 Schema 与 ToolJsonSchema 代码探针：{}→limit20/offset0；{limit100,offset3} 原值；limit0/101、offset-1 全拒绝；JSON schema 两属性仍为 optional 原约束。正式 Guard 必须实际通过，不以 shape probe 替代。
- R14 full-scope plan audit pending；本轮尚未应用这三项修订，已有 R13 源码/测试保留供修订验证。

### R14 independent plan audit, round 3 (full scope), Dot adversarial_auditor, GPT-6.2 Astra Ultra

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

保留具名 `default` 并发续调、原生 V2 Code Mode 和无法识别用途的自定义模型三项既有范围决定。

## Rejected speculation

无需调整 Guard 阈值、改变工具公开参数或新建配置读取路径。

## Requirement and traceability coverage

已复核 R14 完整方案、当前 R13 staged diff 与三个隔离候选。Agent 候选精确恢复纯回放版本；models 将分页默认值移入既有 Schema 解码声明；Task 在原执行入口统一校验两个功能开关。三项均直接对应实际 Guard 失败，保持原有行为及错误边界。

R13 的分类、模式开关、YAML、恢复、分页、权限和原 PR 两提交交付要求继续保留。

## Primary-path and fallback verdict

三项修订均保留单一主路径。新增 Task 私有校验器负责明确的前置门禁，分页默认值由 Schema owner 处理，不增加额外配置、状态或备用成功路径。

## Release verdict

APPROVE：仅放行 canonical plan R14。正式 staged Guard、完整回归和独立实现审计仍须通过。

## R14 Implementation Evidence (2026-12-24)

### Actual files and diff

Fixed pre-R1 baseline 94326a2；发布共同基线 0bef02f（完整 SHA 0bef02f5688b73f60c1b1c6c9096bc7805514caf）；原 PR a8221a8、纯回放 2f497ea55789903d244a7f31bf2b97c755dbf869。后续第二提交当前 index 9 个路径：

- `packages/opencode/src/provider/provider.ts`：共享真实 API ID/family 与 text input/output 判定。
- `packages/opencode/src/tool/models.ts`：Provider 分类、逐 provider 分类排序及分页、分页默认值 Schema owner。
- `packages/opencode/src/tool/task.ts`：显式请求复用同分类，Task owner 统一 mode/background 入口校验，实例 init 的展示 schema 裁剪；不改 YAML、resume/default、nudge、后台通知。
- `packages/opencode/src/tool/registry.ts`：现有 all 共同出口 OFF 排除原生 models，保留自定义。
- `packages/opencode/src/tool/code-mode.ts`：基于已有原生 runtimeParameters 去掉重复的 MCP 条件，保留 Notebook 原判定和两处分流。
- `packages/opencode/test/{provider/provider,session/execute,tool/task}.test.ts`：真实 config alias、目录 retrieval/转录、同日和跨 provider 分页；Code Mode 及 background 四格、custom OFF、ON Execute 查询后显式 Task、OFF 新建/恢复拒绝无副作用、YAML 和此前回归。
- 本 plan，记录真实反馈及原始审计。

Agent 的 R13 内联完整撤回到纯回放 HEAD，第二提交无 Agent hunk。未动共享 Ref parser / storedModel / SessionPrompt / Session 的原有合约、default 恢复逻辑或其他 module；无 dependency、config、generated、CI 文件改动。第二提交生产 5 文件 +78/-53=+25；总 PR 相对 0bef02f 17 文件（11 生产、5 测试/快照、本 plan），生产 +288/-83=+205；纯回放 +244/-64=+180。生产 hunk 40→48，新增由明确分类、实际 mode 能力关闭和减少全目录计算支撑。实际目录隔离 5359 可用候选，最大 provider 617；不持有跨 provider 的全量匹配行。

### Red-Green and Verification

- 纯回放原 commit，packages/opencode `bun test --timeout 30000 test/session/execute.test.ts`：91 pass、0 fail、1006 assertions，22.40s。与 DEV 夹具语义合并前唯一冲突保留两份，range-diff 核对。
- R13 实际正式 red：目录 test 0/1 6断言（多收6真实类型）；Task selection 0/1 24断言；模式/Task 7/5 131断言。正式 green：目录 1/0 11断言；Task/Provider 2/0 34断言；模式与集成 17/0 359断言。误把拒绝 Execute 的 ON 情形当 OFF 导致一个测试错误，按纯回放原断言精确恢复，未改正式语义。
- R14 专项在新增真实 Execute 选模链后 19 pass/0 fail/371 assertions；随后 Guard 报 Task helper consistent-return，移除两个 `return` 仅保留 Effect.fail 的原失败语义；正式 Guard 通过。最终 tsgo 发现类型引用 `Config.Info` 不导出，按已存在的 `ConfigV1.Info["codemode"]` 类型导入修正；无 runtime 变化，最终完整 typecheck 退出0，相同源码最终 19 pass/0 fail/371 assertions（8.31s）。
- 全量原反馈命令（工作目录 packages/opencode）：`BASH_ENV=/tmp/pr19-bash-env bun test --timeout 30000 test/session/execute.test.ts test/session/tools.test.ts test/tool/registry.test.ts test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/tool/task.test.ts test/session/prompt.test.ts test/agent/agent.test.ts test/config/config.test.ts test/tool/parameters.test.ts test/provider/provider.test.ts`。R13 首次：768 pass/1 skip/1 fail，16 snapshots/3658 assertions，唯一实际失败为登录 Shell 缺 bun；BASH_ENV 仅恢复真实工具链 PATH，单项1/0。R14 全套 769 pass/1 原有 skip/0 fail，16 snapshots/3660 assertions，154.60s；在纯 lint 修正后复跑全套 769/1/0，同16快照3660断言，157.34s（并行中发生无运行语义影响的类型导入修正；最终类型、19专项和Guard对最终实际树再次完成）。原测试 skip 为 projector disabled 已存在，未删弱化断言。
- packages/schema 最终 `bun test ./test` 15/0、55 assertions；`bun run typecheck` 退出0；packages/opencode `GOMAXPROCS=1 GOMEMLIMIT=3000MiB bun run typecheck --singleThreaded` 最终退出0。
- 根 `bun script/guard/gate.ts commit --message /tmp/pr19-r13-commit-msg`：R13 三条 cc-excess；R14 接受后的首次 consistent-return 1（helper 只 yield fail，非成功回退）；第二次55.3s通过；最终实际 type-only 修订后54.9s通过。git diff --check、git diff --cached --check 无问题。未改规则或例外。
- 真实原始反馈：catalog/search 排除5类向量/rerank真实模型及 audio-only，默认与搜索结果正确，分页同日/跨 provider、actual Execute models→Task 选模成功。OFF 的 direct provider schema 隐藏 model、native models 不登记在公开列表，手动显式新建/恢复拒绝且 child 模型和数量不变；ON 和 custom/Notebook/后台一并绿。960目录隔离对照证据与 85条名称合同记录见 §18。

### Actual secondary path / remaining verification

一套 Provider 分类、一套 Task feature gate、一个 registry 出口、一套分页输出；未增加 fallback 或其他状态。具名 default 并发恢复用户已明确暂缓；第三方未提供类型的未知用途和 native V2 Code Mode follow-up 保留。未调用真实付费模型；实际 Provider/Execute 测试使用仓库固定样本与 HTTP/LLM fixture。

发布阶段尚未完成：独立实施审计通过后正常 hook 创建第二 commit、根 pre-push typecheck/官方 Guard、精确 lease 更新原 branch，核对远端 HEAD、两个 commit、PR mergeability 和 actual CI。已查 guardPlan(`0bef02f..candidate`) bench=true/linux；现有 pre-push 官方脚本要求有凭据的 gh preflight（自动产生、清理临时 preflight/<SHA> 分支），Dot cloud gh auth status 尚未登录，用户明确不创建新分支，已向用户询问是否允许 Guard 自身的一次性临时分支。无用户确认不得创建额外远端分支；未对远端做任何修改。该发布阶段等待与本地实际实现审核分开，不能提前声明完整交付或用 API 绕过未通过的门禁。

### R14 independent implementation audit, round 1 (full scope), Dot adversarial_auditor, GPT-6.2 Astra Ultra

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

保留具名 `default` 并发续调、原生 V2 Code Mode 和用途未知的第三方自定义模型。正式 commit、远端发布门禁及 PR 检查待完成。

## Rejected speculation

无需增加独立工具注册路径、工具属性、模型用途配置或备用成功路径。

## Requirement and traceability coverage

已对照固定基线 `94326a2`、发布共同基线 `0bef02f`、批准的 R14 和实际 staged tree `3c34362c5f10e3d9e36a1ad091911f75c9ecb6cf`，复核全部 17 个变更文件及其直接调用路径。

- Code Mode 关闭时，原生 models 与 Task 的 model 参数从工具展示中移除，显式选模在会话写入前拒绝。
- Code Mode 开启时，真实 Execute 查询可直接用于 Task 选模；保留 Notebook 分流、权限和自定义工具合同。
- YAML、子会话恢复、显式档位、具名 default 及 Persistent 继承回归保留。
- Provider 统一分类，分页仅保留单 provider 候选与实际页结果。
- Agent 内联完整还原至纯回放版本；未引入中间替代实现。

## Primary-path and fallback verdict

所有生产改动均映射至批准方案。一个 Registry 出口、一套 Provider 分类、一次 Task 模型选择、一处存储投影。新增私有校验器符合 Guard 要求，保持原执行门禁和错误行为。无备用成功路径。

## Code quality verdict

独立读取实际验证日志并核对 staged diff：

- Guard 通过，54.9 秒。
- OpenCode 11 文件回归：769 通过、1 项原有跳过、0 失败，16 快照、3660 断言。
- 最终专项：19 通过、0 失败。
- Schema：15 通过、0 失败。
- 两包类型检查通过，diff 检查无问题。
- 三类原始故障均有真实红信号及对应绿色回归。

未发现未经批准的生产改动、弱化断言或新增依赖。

## Release verdict

APPROVE：放行 R14 的上述实际 staged tree，可按规定创建第二个 commit。远端发布仍须满足用户授权与仓库正式门禁，并核验原 PR 的两个提交、冲突状态及实际 CI 结果。
