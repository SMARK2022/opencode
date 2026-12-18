# Canonical Implementation Plan: 子代理模型选择

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: 用户的 OpenCode DEV 移植需求及附带的 v2.6.3 参考
>
> Implementation allowed: yes
>
> Last updated: 2026-12-18

## 1. Verbatim Requirement

“将相应的上游2.X的版本中的一些各种修改内容，适当的精准去移植以及实现在我们的Open Code DEV的这个主线里面。当然，你需要去构建独立的分支PR，不要去推到主分支里面。按照Document里面的Guide里面的Workflow点Markdown去进行。那我希望整体避免实现过度冗余。然后同时按照我的理解，修改的核心内容就两方面，一方面是暴露一个模型这个工具，这个工具是只在Code Mode里面去调用即可，也就是它Code Mode Only。然后与此同时，相应的这个Subagent，按照我的理解也是做对应的类似的操作即可，就是调用的时候模型可以去选择对应的模型，然后同时能够支持用户去配置那个YAML的时候，它解析的时候能够解析最对应的那个模型。避免过度冗余实现，然后同时可以进行精准的有效的实现，按照Workflow流程去进行。然后最终验收标准是我们推上C，就是最终是推到PR PR，而且要求PR的内容通过，如果不通过需要去进行返工或者进行重试。如果是返工的话，就需要返工，也就是撤回对应的Commit到工作区，然后进行调整，调整完之后Force提交。”

用户补充：“所有功能尽量复用；确需新增时，尽量采用已固定的上游方法逻辑，不自行造轮子。” 独立 PR 以 Guard 通过为验收，不合并。

## 2. Explicit Non-Goals

目标是 fork 日常 CLI 的现有 task/execute 路径。原生 V2 builtins 当前没有 Code Mode（core/src/tool/builtins.ts 明列后续工作），不移植整套 V2 runtime/插件和非聊天模型商店。不改 CLI 全局模型字符串、SDK/HTTP、模型权限策略、订阅凭据、调度、后台作业生命周期。独立分支，不合并。

## 3. Repository Context

基线 94326a224577f5e4360674d9ebd523a260e65b9c，dev1-smark，干净克隆后建立 subagent-model-selection。适用 AGENTS.md 根/packages/opencode/test 与包级，CONTEXT.md V1 Session/Agent/Provider 分工、docs/adr/README.md（唯一 ADR 为 triage）、workflow、first-principles-planning、first-principles-engineering、canonical-plan 与 tdd。使用包内 bun test、正常 hooks、中文 conventional commit。

## 4. Files and Evidence Read

参考固定 anomalyco/opencode v2.6.3 的 schema/src/model.ts Ref.parse、core/src/model.ts resolveRef、core/src/tool/plugin/{subagent,opencode}.ts。它们提供引用分隔、override 优先、同代理继续已有选择、注册表和分页的语义；保留 fork 已有工具名、配置键和命名空间。fork packages/opencode/src 下的 config/{agent,markdown}.ts、agent/agent.ts、provider/provider.ts、tool/{task,tool,registry,code-mode,selection}.ts、session/{session,prompt,tools}.ts、session/llm/request.ts、cli/cmd/{models,debug/agent.handler}.ts、server/routes/instance/httpapi/handlers/experimental.ts；core/src/{model,tool/builtins,v1/config/agent}.ts、schema/src/model.ts；test/{tool/task,session/execute,config/config}.test.ts、test/fake/provider.ts（均为 observed）。临时 Bun 1.4.4 执行基线 ModelV2.parse("gateway/vendor/model#high") 得 modelID "vendor/model#high"；目标是 ID "vendor/model" 与独立 variant "high"。tool/task.ts 实际 schema 没有 model。

## 5. Current Behavior

Markdown → ConfigAgentV1.Info → Agent 合并时 Provider.parseModel 不拆 #。TaskTool 取得 parent assistant；next.model 优先，否则用 parent 模型/variant；显式覆盖无槽位。恢复写入、首轮和 nudge 分别重建模型选择；SessionPrompt 在省略 variant 且 agent/model 相同时有默认值补全。SessionTools 读 registry.tools 建 inventory，经 ToolSelection.filter 后生成 Execute catalog 和 direct schemas；真实嵌套调用重读权限与可用成员。原先无只在 Execute 使用的模型目录。

## 6. Supported Input Domain and Reachability

用户传 task.model 或 Markdown 前置 model；格式 provider/model 或 provider/vendor/model#variant，provider 取首个 / 前，# 后非空且唯一。显式 variant 必须可用。Agent 独立 variant 字段仍可用，二者同给时独立字段优先。没有指定时继承 fork 现有角色或父模型。查询仅投影 V1 已启用可聊天模型；同名模型来自不同提供者则使用完整复合 ID。Code Mode 的关闭、keep_tools、配置拒绝、同名插件取代原生 execute 都是已发布入口。

## 7–9. Invariants, first divergence and responsibility

|ID|约束|首处缺口/owner|已有行为|
|---|---|---|---|
|C|models 仅存在于原生 Execute 的目录，可按需调用、分页与筛选；不泄露 provider options|SessionTools 建 catalog 时未提供此叶；Provider.list 已提供就绪数据|execute.test.ts 有真实模式矩阵、同名自定义工具、会话限制|
|R|配置与 task 参数消费同一完整引用，保留 provider/model/variant|schema Model.Ref 已表示三元组但未提供上游 parser；Agent 使用不拆 variant 的旧接口|agent/config 已支持 Markdown 和单独 variant|
|T|显式覆盖 > agent 配置 > 父消息；同 agent resume 无 override 保留 child 已选模型，指定则切换|Task 参数无 model，选择晚于 create，resume/nudge 各自投影|task.test.ts 已有 resume/xhigh 和 nudge、权限用例|

## 10. Single Approved Primary Path

1. 移入上游纯 Model.Ref.parse 到 packages/schema/src/model.ts；沿用现有 ID brands；Agent 的 model 分支经它得到 modelID/providerID，加合并的 variant。仅新引用入口采用；全局 Provider.parseModel 和其它调用者保持原语义。无 model 的既有 variant-only 配置保持现状。
2. 在共用 BaseParameterFields 增加可选 model / 描述（仅用户指定时覆盖）；新建和恢复均先解析显式引用，经现有 Provider.getModel 检查 provider/model、可聊天输出与指定 variant；无效覆盖在任何 child 写入前报错。仅在选择角色配置时，Task 调用共享的 Agent.modelVariant(agent, model, provider)：把原 createUserMessage 内的“配置 provider/model 一致、Provider.getModel、ModelNotFoundError 视为无选项、当前 variants 中有此 key 才采用”的原逻辑提取到 agent/agent.ts。普通 Prompt 同样调用该函数，Task 将经其解析的结果一次性持久化并传入精确提示路径；角色缺省、配置档已禁用时得到 undefined。父消息取已执行的 provider/model/variant。将 currentModel 既有的存储→提示映射原样移入 session/session.ts 的 Session.promptModel；当前提示和 Task 读取已存 child 共享此函数：id→modelID、providerID 复用、存储 "default" 或缺省→消息无 variant，其余真实档原样。目录保留真实命名档 `default`，显式 #default 按与其它真实档相同的 Provider 校验。仅 Task 恢复已保存 child 的 "default" 时，还从现有 Session.findMessage 取这个 child 最近一条 user 消息（不向前搜索某个匹配型号的老消息）；若其 providerID/modelID 都与当前保存选择相同且其消息内 variant 正是 "default"，复用该真实档。否则采用 Session.promptModel 的通常解码。普通 Prompt 读取路径维持旧合同；不改 ACP、DB schema 或全局哨兵。反向写入用所选 variant ?? "default"；对齐已有 Session 持久化约定。将一次决定的 {providerID,modelID,variant} 交给 sessions.create 或 setAgentModel、两轮 ops.prompt 和原有元数据投影。resume 同角色沿用持久的 child 选择；若无 child 选择则回到已有 agent/父规则；换角色用该角色的配置，未配置时依从上游已有 child 模型；父任务后台完成通知仍用父消息 variant。TaskPromptOps 的 prompt 函数传入完整 model 时，私有 prompt(input, exactModel=true) 把该判定交给 createUserMessage；普通调用和无 model 的父通知仍用默认 false。仅在 !exactModel 时应用现有 Agent 默认档回填。传入 variant 保持原值，包括 undefined；消息的默认档为 undefined，Session 库继续使用已有 "default" 哨兵。不开辟公开 flag 或新模型类型。
3. 在 SessionTools 现有 catalog owner 中为原生、已启用的 Execute 添加 models 叶，只有混合/纯 Code Mode 能呈现；不在 ToolRegistry 普通列表添加 builtin，因此 debug direct、HTTP 普通工具和替代 execute 不获得新工具。在 catalog 建立和动态调用时复用 inventory 过滤、权限获批、runChild 与 availability 检查；对 host 自产叶使用原生 execute 当时有效的身份/模式，禁止回落到 direct，保持已有同名用户工具的正常优先级。不绕过 ctx.ask 或权限开关。
4. 模型工具的参数与投影放在 tool/models.ts：读取当前 Provider.list 的启用项，使用 registry keys（不是 api.id）与 variant 名，筛聊天输出；支持 query/provider/offset/limit（默认20，最多100）及 all（默认浏览仅各 provider/family 最新日期，搜索或 all 展开）。当前 provider 优先，其后 ID、发布日期、确定性 ID；按页返回 total/next/providers，组内只暴露完整 id、name、variants、可用的 cost/status/release 字段。无 provider/模型敏感 options、密钥或连接配置；outputSchema 与 program.value 对应，走宿主已有解码与工具记录。调用名沿 fork tools.$opencode.models。

## 11–12. Secondary path and workaround

保留原生/替换 Execute、直接工具和 MCP 查找既有合同；代码模式关时正常直连工具仍可用。task 的 invalid task_id、后台、nudge 均经过同一次模型选择。不增加 fallback、第二个 YAML loader、模型缓存、环境开关或备用 Provider。删三处重复的 next.model ? undefined : variant 分支。

## 13–15. Traceability and file plan

|需求/概念|目标文件及职责|外部观察|
|---|---|---|
|C 渠道/字段投影，普通列表不能承载|packages/opencode/src/tool/models.ts，src/session/tools.ts：窄的原生叶与访问面|test/session/execute.test.ts 的真实脚本能够读目录；direct schemas 不含此 builtin；拒绝后无输出|
|R/实例和调用复用上游解析|packages/schema/src/model.ts，packages/opencode/src/agent/agent.ts|test/tool/task.test.ts 读真实 Markdown，子 prompt 得到具名渠道与档位|
|T/存储投影|packages/opencode/src/session/session.ts 提取原 currentModel 的读取投影；prompt.ts 与 task.ts 共用|同一 child 无档首轮及恢复的实际消息，两次无档；Session 仍 default|
|T/动态优先、更新已有选择及后续两轮|packages/opencode/src/tool/task.ts；处理明确无档位，在 src/session/prompt.ts 的内部 task prompt 边界映射，不添加公共选项|test/tool/task.test.ts 覆盖选择、无效值无新会话、同会话覆盖/沿用与 nudge；在现有 test/session/prompt.test.ts 验证实际消息|
|T/公开工具请求协议|既有 `packages/opencode/test/tool/__snapshots__/parameters.test.ts.snap` 的 `task` JSON Schema 快照项目|`test/tool/parameters.test.ts` 通过 `ToolJsonSchema.fromSchema(Parameters)` 检查模型接收的工具 schema；`properties.model` 为可选字符串，`required` 和其余项目保持原值|
|验收过程|本文件；独立分支与 PR|两道独立审计与 CI|

## 16–17. TDD and comments

每条 slice 在改对应 production 之前跑红：① YAML provider/nested-id#variant 的实际 task 提示与存储；②调用时 model 覆盖 YAML、无效 variant 拒绝、新建→继续→显式换档、nudge；③真实 Execute 脚本实际返回预期 provider-qualified ID/variant、provider/query 筛选与分页的 total/next/空页，混合/仅 Execute/关闭/禁用入口/替换 Execute 四类已有契约用已有夹具联查；无网络模型请求。按仓库规则不留仅验证中间实现的断言。只为确有必要的 variant default/宿主私有身份写简短中文原因注释。

## 18. Verification

在 packages/opencode 运行 bun test --timeout 30000 test/tool/task.test.ts、bun test --timeout 30000 test/session/execute.test.ts，以及受影响区域 test/agent/agent.test.ts、test/config/config.test.ts、test/session/prompt.test.ts 和 bun run typecheck；schema 在其包中运行对应检查。最后 git diff --check、必要的实际仓库 commit/push hooks、远端分支向 dev1-smark 提 PR、检查该 PR 的实际 required jobs。若基础设施失败精准重试；自身回归撤回本次提交到工作区修改、复审、仅对该分支 --force-with-lease。

隔离实验：在独立临时副本运行现有 test/session/prompt.test.ts 角色 xhigh 场景，追加一次真实 taskOps.prompt（同模型、无档、noReply），检查生成 user 消息及 Session.get。基线 message=xhigh、session=xhigh，断言失败；应用 §10 私有 exactModel 后 message=null（无档）、session=default，原有普通 prompt 断言与新增断言均过（1 测试/6 断言）。生产工作树此前仅 plan 变动。

扩展隔离验证：实际角色配置与真实 Provider 下，两个角色分别使用启用的 xhigh、已禁用的 unavailable；上面共享校验交给 taskOps.prompt 后读用户消息与 Session.get，分别为 xhigh/xhigh、无档/default，显式无档仍是无档/default，普通 prompt 断言保留。10 断言通过。依此在 Task 场景同时验证有效与禁用的角色默认档。

再对同一会话从 Session.get 的 default 读回，经共享投影进入 taskOps.prompt 继续一轮：首轮 message 无档/session default；恢复后仍无档/default；保留有效角色 xhigh/xhigh、禁用角色 无档/default。该次实际消息及持久化回归共 12 断言通过。R5 又在 Provider 配置真实 `default: {reasoningEffort:"low"}`，同一会话先显式选 default 再无覆盖继续两轮，随后显式选无档再无覆盖继续；Session 四轮都是相同哨兵，现有最新 user 消息使恢复分别保持命名 default 和无档。本轮 18 断言通过。正式 TDD 在 Task 场景核实真实 task_id 的沿用和覆盖，把首次到继续的状态相连；nudge 共享首轮 prompt selection，父通知独立保留原档位。

|调用|显式选模|无显式选模、角色与已存状态|选择输入|
|---|---|---|---|
|新建/非法 task_id 新建|有|任意|仅显式完整引用，含无档默认|
|新建|无|角色配置模型/无模型|角色（校验角色 variant）/父消息|
|恢复|有|同/不同角色|切换到显式完整选择|
|恢复|无|同角色且有存储模型|读取保存模型，解码 default|
|恢复|无|新角色有配置|角色模型，验证该角色的档位|
|恢复|无|新角色无配置，或旧会话无模型|有存储模型时沿用并解码；没有时按新建规则|
|nudge/子后台|任意|同一已选任务|沿用同一份选择；父完成通知依旧用父 variant|

## 19–20. Budget, risks, follow-up

R5 已实现 7 个生产文件（含新增模型目录）与 4 个测试文件，生产净增 193 行。R6 只增加 1 个既有测试快照文件的 4 行，连同本计划共 13 个文件；锁文件、工作流、外部组件不变。实际风险为同 provider 多渠道 ID、同模型默认档被二次推断、权限与可见性泄漏，均有上述 seam。无需用户选择。Follow-up：原生 V2 独立 runtime 的 Code Mode 未实现，针对现有 fork CLI 的移植不扩展该 runtime。拒绝建立泛化模型路由、权限例外或强制真实付费调用。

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
