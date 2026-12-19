# Canonical Implementation Plan: Astra Persistent in OpenCode TUI

> Status: verified
>
> Revision: R7
>
> Approved revision: R7
>
> Audit mode: full-scope
>
> Requirement source: 本会话 GOAL generation 1、随后用户范围更正及验收选择（§1）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-19

唯一实施规格。固定基线（首次实现前 HEAD）`a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`；终态 `verified-implementation-and-commit`。审计、复议、实施、按路径提交和完成条件按本次 GOAL 原文及 `.opencode/policy/first-principles-engineering.md`。

## 1. Verbatim Requirement

> 我请问一点，当前我们工作区是否能够有效地配置相应的 GPT 6.3 ASTRA 的 Persistent 模式，也就是那个 Reasoning Effort 等于 Disabled。然后你同时你看一下这个 Disabled 它到底代表什么意思。就按照我的理解它很奇怪，它 Persistent 到底是算是一个非常高的档，还是说它永远都不会停下，还是是什么意思。
>
> 以及同时你也可以去 Open Code 以及 Codex 的上游去看一下相应的这个模式下是否又做了一些额外的适配等等操作。
>
> 让我理解，既然上游已经调整了这么多东西，你可以将上游这些各类内容进行精准的回移。我希望你修改的文件数量请你保持克制，然后同时避免自己去完全造轮子。能抄的一些代码你可以去抄，比如像是提示词等等这种东西，你尽量避免自己去写每一套完整的东西，能抄的东西就抄。请你注意这个原则，下面你可以进行一下一个调整内容。
>
> 请注意一点，按照我的理解，当前的用户所使用的过程中，他是使用TUI的，所以他不会涉及到过多的一些什么V1、V2都要实现啊等一些东西。同时按照我的理解，相应的生产代码的修改好，数量尽量克制，保持在8个或者说16个以内。修改行数尽量保持克制，比如在1600行或者2400行以内。

验收问题：「按 TUI 使用场景，是否以这三处公开行为作为测试入口：模型列表看变体能否选到，真实 SessionPrompt 的离线请求看档位切换、时间提醒和压缩续接，TaskTool 看子任务隔离？这些能验证本地行为，不会触发付费请求。」用户选择「按这三处验收 (Recommended)」。

用户后续授权（本会话 R6 后 question）：是否授权本次 GOAL 将独立方案审计上限从 6 轮增至 9 轮，以修正 B-14 新输入交接和 B-15 错误重复通知，并继续到原定的验证、审计及提交终态？用户选择「追加 3 轮 (Recommended)」。

## 2. Explicit Non-Goals

交付 OpenCode TUI 选择 Persistent 后的行为。无需给 `/api` V2、其它语言实现、独立 SDK 增开入口；不移植上游另一个协议 #70449（显式 experimental.persistentReasoning + 托管 clock 且省略 effort，与 TUI 的 disabled 互斥）。不把 Codex 的 `/goal`、sleep 或自动采样器嫁接到本项目；沿用本地 Goal/取消/权限/超时、Session 调度及 TUI variant picker。无用户配置修改、默认切档、付费请求、服务器能力猜测或对其他模型开放 disabled。共享模板选择仍由 Core 单源提供。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| CONTEXT.md:7-68,90-137,244-252 | 稳定 baseline、按序更新、Context Epoch 换代、请求选项与协议分工 |
| AGENTS.md，packages/opencode/{AGENTS.md,src/session/llm/AGENTS.md,test/AGENTS.md}，packages/llm/AGENTS.md | Session 选路，adapter 降级到协议格式；不移动编排；包内 bun test/typecheck；测试真实实现 |
| docs/adr/README.md、0001 | 只有分诊决议，无关联协议决议 |
| .opencode/policy/first-principles-engineering.md、templates/canonical-plan.md、first-principles-planning、tdd、effect | 单路径、受影响接口、分片验证、中文注释；effect-smol packages/effect/src/Schema.ts:1767,2319,4850 |

## 4. Files and Evidence Read

路径缩写 O = `packages/opencode/src`，T = `packages/opencode/test`，C = `packages/core/src`，L = `packages/llm/src`。上游均用 gh api 读取固定 commit。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| anomalyco/opencode `ea1d0b186973887baede40756d9fb5138d93b05b` packages/core/src/plugin/provider/openai.ts:249-364,419-438,486-503；test/plugin/provider-openai.test.ts:483-759 | #70452/#70814/#70824 变体、持久指令、根会话提醒、切出、回放、续期 | observed |
| 同 SHA plugin/optimize.ts:29-41，plugin/system-prompt/gpt-astra-6.3.txt；session/runner/to-llm-message.ts:333-349；tool/plugin/subagent.ts:154-156，session/context.ts:152；packages/ai/src/effort-updates.ts、protocols/{open-responses.ts:622,696-701,openai-responses.ts:182-200,345-383} | #70836 模板、子任务隔离、冻结首档并发送 configuration_update，公开 Beta 是另一路 | observed |
| openai/codex `f5a2ea15a858a37d3c31a9430cebd580b4164969` codex-rs/{protocol/src/openai_models/reasoning_effort.rs:36-37,models-manager/models.json:87,124-128,core/src/session/{time_reminder.rs:404-436,step_context.rs:86-92},core/src/context/world_state/persistent_mode.rs} | 选择和线上值不同；86400s、43200s，root，按步检查 | observed |
| packages/tui/src/{context/local.tsx:439-475,component/prompt/index.tsx:1331}；.opencode/opencode.jsonc:3、用户 opencode.json:1909,2236-2330、state 的 model.json；C/v1/config/provider.ts:85-95 | 变体字符串、配置覆盖；smark-codex-aff 用 @ai-sdk/openai + xhigh 默认、xhigh-fast 已选 | observed |
| O/provider/{provider.ts:413,541,1662,1947-58,2176-87,2290-96,2377,transform.ts:1065,1414,1445}、O/plugin/openai/{codex.ts,ws.ts:307} | 最终 catalog 合并、small 选项、Responses SDK、WS 转发 | reachable |
| O/session/{prompt.ts:509-604,638-722,1101-1152,1603-1671,1727-1783,1877-1896,2042,2120,2180-2400,2457-2475,system.ts:31,124-180,context-epoch.ts,compaction.ts:384-525,569-692,summary.ts,tools.ts:144}，O/tool/{task.ts:257-386,tool.ts:49} | 真实请求、技术消息 lineage、日期事务、undo、压缩、父子权限/通知 | reachable |
| C/system-context/{prompts.ts,prompt/gpt-astra.txt,builtins.ts}；O/session/{llm.ts:114,264,366-413,llm/{request.ts:58-164,native-runtime.ts:56-125,native-request.ts:108-126,175-205,freeform.ts}} | 静态模板共享、工具说明已有 producer；两种 V1 adapter | reachable |
| patches/@ai-sdk%2Fopenai@3.0.88.patch，bun.lock:1087，安装的 @ai-sdk/openai/dist/index.{js:2992-3044,5375,mjs:3087}；L/{protocols/{openai-responses.ts:79-108,164,398-415,516-564,utils/openai-options.ts:5-8,60},schema/messages.ts:185-218} | SDK 字符串 effort、system→developer，缺配置更新；原生把 system 前移且忽略 disabled | observed |
| T/{session/{prompt.test.ts:455,810-946,2026,6089,system.test.ts:401-451,llm.test.ts:1998,2431,llm-native.test.ts:87},lib/llm-server.ts:335,691-728,tool/task.test.ts:70,251,1402,provider/openai.test.ts} | 本地 Responses SSE、时钟、临时实例、父子会话断言 | observed |

## 5. Current Behavior

`local.model.variant → promptAsync → SessionPrompt.createUserMessage → runLoop/latest → sys.environment + blocks → processor → LLMRequestPrep → OpenAI SDK/实验原生 → Responses`。变体持久在 user.model，assistant 记录选择；仅切换 UI 而未提交不会发请求。SDK 合并顺序 base、模型、agent、variant、chat.params。标题 small 不取 user.variant，但 smallOptions 会取第一个变体。自动压缩 prepare 重用原 user、system、工具及上下文更新，marker/continue/replay 用 goalTurnID 继承原用户。Goal 两处分支重新提交 model 时漏 variant。TaskTool 读取父 assistant.variant 分派并写 resumed child，背景完成再通知父。epoch 私有 JSON 现只管日期与 Git；同 Session 串行，事务中重读，重试共用 prepared 历史。新行为不创建异步任务、暴露消息、改变工具或回收语义。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 官方、别名、显示 ID 自定义 | catalog/config | 最终 api.npm、api.id；disabled 布尔在合并后过滤 | TUI variant 列表 | Provider | observed |
| 显式档、默认、同名覆盖、切模型、技术续接 | TUI/agent/Goal | variant 是开放字符串，不能只比较名称；最后一次已提交 user 生效 | loop | Prompt | reachable |
| 新用户、工具后、重启、压缩/undo | Session History | canonical ID + boundary；技术压缩沿用 goalTurnID | environment | epoch | reachable |
| 普通、OAuth、实验 native | V1 LLM.run | 实验路径只接纳有限 provider；自定义走 SDK | 两 adapter | Responses | reachable |
| 子任务、标题、摘要 | TaskTool、title、compaction | 两个任务入口、small、压缩专用准备 | 各自请求 | 各 producer | reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 仅 @ai-sdk/openai 的确切 API ID gpt-6.3-astra 自动提供 persistent，含 smark 别名；不覆盖配置，不默认启用 | #70452 与本地配置 | provider 变体已有；无 Astra 档 |
| I2 | 6.3+ Astra 模板按上游实际 ID 路由，保留本地工具、安全指引；未选中时无模式指令 | #70836 | system.test.ts 旧族 |
| I3 | 模式开发者指令按序启停；根任务 24h、12h 续、间隔至少 1s 的时钟；同会话恢复、压缩换代后同一任务保持原截止时间 | #70814/#70824 | 现只有日期更新 |
| I4 | 发出 disabled、auto 和 encrypted include；涉及模式的同模型切档保留前缀与初始 effort，有序 configuration_update；不能把用户文本当控制 | #70452 | llm.test.ts 只有固定档 |
| I5 | 子任务不隐式继承；标题和压缩摘要不启用；父会话技术续接不意外退出或复活模式 | TaskTool/Goal/compaction 真实调用 | task.test.ts 对 xhigh |
| I6 | TUI 主链单实现、复用上游，保留权限、取消、计费、无关变体及压缩行为 | 用户更正、AGENTS | 现有回归 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1,I2 | catalog 无专属变体；宽泛 GPT-6 分派先命中 | Provider、SessionPrompts | §4、§18 |
| I3 | environment 未得到本步模式；epoch 无该来源，调用端无时间更新 | prompt → context-epoch | 只存 date/git |
| I4 | 选项直接覆盖前缀；SDK 无更新 item；native 提升 system 且枚举过滤 | request、Responses 编码 | §18 |
| I5 | 父 variant 未区分技术请求；Goal 又遗漏显式选择 | task、compaction、prompt、smallOptions | §5 |

新增功能，非故障修补；上述为 origin，现有转发是 propagation，TUI 缺项与 wire 缺失是 manifestation。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why here | Why not elsewhere |
| --- | --- | --- | --- | --- |
| 档位与模板 | Provider / SessionPrompts | 实际模型决定能力和正文 | 最终模型已解析 | TUI 不知道别名 API |
| 计时与切换 | SessionContextEpoch | 可恢复、按锚点投影 | 已有私有事务 | 不建进程缓存/表 |
| 请求/协议 | LLMRequestPrep + 两 Responses 编码器 | 语义选项与线上格式分离 | 最终有效 effort / message | 不在 fetch 解析 JSON |
| 继承 | TaskTool、prompt、compaction | 区分父、子、辅助调用 | 拥有调用原因 | 不按提示词猜测 |

## 10. Single Approved Primary-Path Design

1. 在 ProviderTransform.variants 自动候选生成处和 fromModelsDevModel 的目录来源加入上游 `{reasoningEffort:"disabled",reasoningSummary:"auto",include:["reasoning.encrypted_content"]}`，先于配置及继承；@ai-sdk/openai 与 API ID 精确命中。保留已计算集合（含空集合），禁止最终目录补档。显式 config.reasoning_options 替换自动候选，若明确包含 persistent，按上游映射；variants 覆盖及 disabled 布尔过滤沿旧优先级。换 SDK 按既有重建规则。复用同 npm 的已有 variants 时，若实际 api.id 改变且跨越 Astra 能力边界，只调整该自动候选：旧为 Astra 且映射 disabled 则去除，新为 Astra 则补入缺失候选；不改同 api.id 的继承集合和本次显式配置。将能力识别和已选模式判定放 ProviderTransform，只有匹配且该变体映射 disabled 才激活。smallOptions 不拿该模式当首个候选。直接取上游 6.3 txt 及 optimize.ts 的版本匹配（含前缀、连写、后缀、latest），略去本地已有 toolUsage 占位及本地不支持的产品提示，沿用现有工作区保护和权限规则，不复制整套旧模板。普通旧族不变。
2. SessionContextEpoch 的原有日期 prepare 负责换代与锚点失效（同时清掉 Astra 的旧 timeline，压缩同 lineage 留预算；undo 不留）。在同一私有 Stored 上增加可选 Astra 快照（旧库无需迁移），包含 provider/model、有效 effort、是否已启用、可选根任务预算/上次时间及本代控制更新。换 provider/model 不外泄旧控制或冻结，离开目标模型即退休；辅助压缩准备只使用日期。主请求由 prompt 提供窄的有序消息准备回调，沿 processor 已有 spread → LLM.StreamInput → LLMRequestPrep，在 chat.params 之后用最终 options 每次请求准备调用一次（processor 重试会重新进入）：不在 environment 预猜配置，不重复插件。用已有 epoch 锚点、Clock/DateTime 和 DB，在 SessionContextEpoch 新增推进该来源的操作；于同一私有行 immediate 事务内读取最新值，只在有变化时写回，不重复计算日期/Git。正常非目标请求仍走原有日期投影。Astra 按完整 canonical 块投影更新，复用原有 projectMessages/placeUpdates（实际名 projectUpdates）和已算出的 chunks；把近溢出与 max step 尾项原序保留。预估以最终 prepared 为准，decide 预选计入可见历史提醒；无独立计时器。

   仅当该变体选中且有效档是 disabled 时启用。按同 provider/model、根会话和 goalTurnID ?? id 对账。内容只取上游常量和 UTC。切入发 PERSISTENT_INSTRUCTIONS，切出发失效和撤销预算通知，普通请求不重复。换代同一任务重发当前指令及预算，保留截止；满 43200000ms 后于下个请求以 now+86400000 续期；首次及新任务发完整 PERSISTENT_BUDGET 与截止时间，续期只替换截止时间；仅 root 有预算，时钟同上游 full 或间隔 >=1000ms。保留原 Git/date、并发胜者、time_updated。
3. 对同模型涉及 Persistent 的切档，在更新上携带 previous/target；从首个切换开始追踪后续有效变动，避免退出再换普通档时旧 marker 生效；同档不发。projectUpdates 保留标记，prompt 把模式消息投影为有专用 providerOptions 的 system，仅切档无正文时只输出配置 item，日期仍为 user 包装，估算/裁剪与投影同源。LLMRequestPrep 在最终选项处按上游 resolveEffortUpdates 冻结首档；最后 marker 与实际请求不一致时不应用旧切档，默认未指定按上游更新值 medium；pro 不发更新。冻结只跨协议可表述的档位：V1 以既有 flags + LLMNativeRuntime.status 判断是否实际走原生，原生 max 仍让原生协议原样拒绝，但不作为历史有效档位或切档目标；既有 SDK 支持 max，仍可冻结。未识别的自定义值不冻结，沿原适配器直传；不捕获失败重试。上游默认缺省 effort 在切回时使用 medium，未切过时维持省略。SDK 现有 patch 仅在 Responses 的 system 分支消费该结构化标记、先插入 configuration_update 再按原路径发 developer 正文，JS/MJS 同步，不检查文本、不改 Chat。原生 V1 同样保留带标记的 system 在原位，通过 Message.native 传给 Responses，schema/lowering 接受 developer 和 configuration_update，支持 Astra disabled，普通 system 和 Chat 合同不动。沿用原有 HTTP/WS 封装，不更换 runtime。两 Responses 编码器均复用上游 open-responses.ts:695-702 的规则：最终输入如上一项也是 configuration_update，先弹出旧项再 push 当前，保证裁剪/空块后只留相邻最后值，不改变冻结首档。
4. 两处 Goal 技术 continuation 保持已选模式（新 eligible turn），不改变 Goal 终态或许可。摘要准备过滤模式更新并移除该模式 variant，账本与摘要助手同步；marker/replay/continue 保留原选择和 lineage。标题已有 small 隔离，只排除误选首档。TaskTool 从真实父模型判断，普通调用已有 extra.model，handleSubtask 在写入使用 taskModel 的 assistant 前按真实父 model 去掉继承的 Persistent，并把实际 taskModel 交给 TaskTool；TaskTool 用目标模型再决定同名变体是否会隐式启用模式（两处防止不同方向的语义误转），保持普通同名自定义变体，显式子模型/agent 仍按原规则。新建、resume 写回、重试共用去继承后的选择；后台回传给父不使用子档，避免覆盖父已切走的模式。

5. 压缩续接只解决所选**模型档位和预算来源**，保持 Session 工作身份和消息顺序。createMarker、continue、overflow replay（包括二次缩尾）保持原生产、原内容、附件与 lineage；不改 agent、原始用户、权限、计费、消息顺序、尾部或助手 parentID。每次 runLoop 在 MessageV2.latest 后，对带 goalTurnID 的技术 user，统一从 Session.findMessage 按持久时间+ID 取不晚于它的最近一次独立用户选择（定位使用热字段，命中会 hydrate 消息及 Parts；HotInfo.role=user、无 goalTurnID、无 hidden；以该来源为截至技术消息的最后一次提交，当前可见性仍由正常窗口决定；含已被折入 memento 的来源，不要求 B 仍单独可见）。若任一侧涉及 persistent 且模型选择或来源冲突，本次请求仅将技术 user 的 model 及预算用的 turn 身份绑定该更新来源。保留当前技术用户 id、agent、tools、system、正文等其余字段，绝不替换或移动 canonical 消息。无冲突沿用原技术用户；普通子任务汇总同来源时不变。由此 A 期间 B 在 marker 前、后或先取时间戳晚入库均可在实际工作请求被选中；连续 overflow 即便重放旧 A、B 离开窗口，仍以同一独立用户查询取回 B 的模式选择。所有后续请求与再压缩同一历史顺序，普通场景不扫描全历史，权限及任务检查依然与选中技术用户相同。

   decide 也保持工作 agent。对涉及 Persistent 的压缩技术续接，若本地 decide 最小候选会丢失实际来源，则从该来源（仍在可见窗口时）或承载交接的 marker（正文已折叠）开始，将至续接的完整区间作为最小候选，保持已有消毒与真实 overflow 检查。使用已有 compaction_continue 元数据或压缩历史与实际来源冲突，不把普通 Task 汇总当作新压缩。 在此项新增的必需交接窗口上，以工作模型实际 prepared 预检和服务端 overflow 为准：在既有 Handle.process 入参（与 history 并列）传达该窗口不能再被压缩。唯一错误 owner 是 processor：本地预检沿用 preflightCompaction 退出信号并在 processor 结算为 ContextOverflowError；服务端在 halt 已解析为 ContextOverflowError 时保留该原始错误。二者共用终态分支，设置 assistant.error、finish=error、发布一次 Session.Event.Error，cleanup 沿既有 publishAssistant 落库，禁止重复压缩或重复通知。该 decide 为无工具请求；正常完成只因用量水位达到阈值时保留答复，不再触发相同交接的 compact。仅此次必需交接条件生效，不改变其它路径。prompt 对此已结算 overflow 与正常完成都沿原 continue 回到下一轮 latest/normalCompletion：同 parent 的 finish=error 经现有判断结束且不进入 Goal 错误续跑，有更新 B 则执行 B 并独立结算。没有新增 break、idle 或事件发布者。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| TUI → variant → epoch → request → SDK/native | proposed | primary-contract branch | yes | 约 90% | implement |
| 非目标、显式覆盖、辅助调用、历史失效 | both | pass-through / primary-contract branch | yes | 约 10% | preserve |
| 原有 native unsupported→SDK、overflow 压缩 | current | existing compatibility | yes | 新增 0 | preserve |
| 必需交接超限终态 | proposed | diagnostic | no | 约 2/35（< 6%） | processor 单次错误、保留失败 |
| 第二计时器、拒绝后切 max、公开 Beta 重试 | proposed | forbidden fallback | no | 0 | reject |

新增诊断约 6%，新增备用成功路径 0。无 rollback。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why superseded | Delete or collapse location |
| --- | --- | --- | --- |
| 无已有 Persistent workaround | 仅通用变体 | 不需要手工配置或附加插件 | 不删除用户配置；收拢 task 三处继承判断 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| I1 | 最终 catalog → picker | F1-2 | A |
| I2 | ID → 模板 → 主请求 | F3 | B |
| I3 | loop → durable epoch → 经锚点投影 | F4-6 | C、D |
| I4 | variant → 选项 → wire | F1-2、F4-9 | C、E、H |
| I5 | Goal、摘要、标题、task | F2、F5、F10-12 | D、F、G、J、K |
| I6 | 全路径 | §15 | §18 回归、diff、审计 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| catalog 注入、实际能力判断、小模型选择 | I1,I5 | §4 #70452 | 通用 effort 同名映射且首档可误选 |
| 模板和匹配 | I2 | #70836 | GPT-6 共享旧模板 |
| 模式快照、锚点、计时与切出 | I3 | #70814/824 | date 只有每日比较，不存预算 |
| 结构化切档、前缀冻结、两现有编码器 | I4 | #70452、§18 | 仅顶层 effort 会改缓存前缀，native 丢值 |
| 继承/辅助提示过滤、技术续接 | I5 | §5 | 同一模型下不同调用的选择语义不同 |
| 插件后推进、原生可表示性、自动压缩交接、跨模型选择 | I3-I5 | O/session/processor.ts:1188；packages/plugin/src/index.ts:244-256；O/session/llm/native-runtime.ts:52；T/session/prompt.test.ts:3886-3948；O/session/prompt.ts:2608-2643 | 旧选项早于可写插件；原生排除 max；marker 与最新用户可不同；command 可换模型 |
| 必需交接不能再压缩时终结本次请求 | I5,I6 | O/session/processor.ts:1091-1101,1209-1215,1286，prompt.ts:1940-1956、2482，T/session/prompt.test.ts:1664,3886、packages/tui/src/app.tsx:1202 | 通用 compact 无法识别工作模型装不下必需窗口；prompt 不知道溢出来源，不能承担错误通知 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility | Expected line delta |
| --- | --- | --- | --- |
| F1 O/provider/provider.ts | M | fromModelsDevModel 目录来源与跨 API ID 继承 | +8 |
| F2 O/provider/transform.ts | M | 模型与变体判断、small | +18 |
| F3 C/system-context/prompts.ts、prompt/gpt-astra-6.3.txt | M/A | 上游版本匹配和模板 | +80 |
| F4 O/session/context-epoch.ts | M | 可选快照、按步对账、回放 | +120 |
| F5 O/session/prompt.ts | M | 选中档、投影、Goal/压缩和任务入口 | +45 |
| F6 O/session/llm/request.ts、O/session/llm.ts | M | 最终 effort 与 V1 路由判定、可选上下文回调、切档冻结 | +45 |
| F7 patches/@ai-sdk%2Fopenai@3.0.88.patch | M | 现有两构建产物的专用标记 | +26 |
| F8 O/session/llm/native-request.ts | M | 保留专用更新顺序 | +10 |
| F9 L/protocols/openai-responses.ts | M | 原生 V1 Responses 编解码 | +30 |
| F10 O/session/compaction.ts | M | 摘要请求和元数据隔离，自动续接交接 | +10 |
| F11 O/tool/task.ts | M | 去隐式继承和父回传 | +12 |
| F12 O/session/processor.ts | M | 必需交接本地/远端溢出及完成结算 | +24 |
| T/session/{prompt,system,llm-native}.test.ts、T/tool/task.test.ts | M | 下表三处入口及其请求/时钟合同 | +240 |
| docs/plans/astra-persistent.md | A | 唯一证据与审计记录 | 按实 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| A | 实例 Provider 取自定义 Astra 列表并验证选项 | 无 persistent | 追加上游设置 | 旧型号、配置禁用/覆盖和标题小模型 |
| B | SystemPrompt.provider 实际 ID 分派 | 通用模板 | 取 #70836 | 实际请求及版本边界 |
| C | SessionPrompt + TestLLMServer 抓 Persistent 首次与普通切入切出 | 无指令和配置更新 | §10 时间、锚点、冻结与 SDK patch | 根会话、恢复、普通档、切换和重复请求 |
| D | 同一 session context 用 TestClock 跨步、12h、换代及真实压缩续接 | 无预算 | §10 同 lineage 续、摘要隔离 | 明确 UTC、新任务、退出、同秒去重 |
| E | V1 原生 prepared 请求含原位更新 | system 前移、disabled 丢失 | 现有 adapter + 协议 | 原生和 SDK 一致 |
| F | TaskTool.execute 父选 persistent，child 收到的请求和 resume 选择 | 透传父档 | 统一 child variant | 父通知、既有 xhigh |
| G | Goal 续接的真实请求保持模式 | 丢 variant | 两 producer 续接 | 既有 Goal 上限和终止 |
| H | 用 makeHttp 插件入口将前一档 high 改 low 后切 persistent，另跑原生 max→persistent→high | 无切档与有效首档保留 | 插件后决策，仅可表示档位冻结 | 原生 max 原有拒绝、后续独立请求 |
| J | SessionPrompt 接受 A 期间提交 B，A 自动压缩后工作请求 | 旧档覆盖更新 | 技术 user 绑定实际最后模型选择 | 两方向启停，摘要期间提交、marker 前落库、连续 overflow 缩尾后 A replay/B 选择、下一档前缀稳定；decide 不能裁掉 B/memento。既有 slash 测试只覆盖技术续接存在与任务终态，父身份/授权不修改；另用工作 8000、摘要 100000、tail_turns:0，超长原文留在 memento 使必需交接超限，断言明确 ContextOverflowError 且无重复压缩（基线会丢失正文并正常发送）。另在提供方返回 413 前提交 B，核对该失败仅一个 session.error、B 响应及账本终态；验证成功达到水位不重做。 |
| K | slash subtask 普通同名档切到 Astra 目标模型 | 原样继承字符串 | 按实际目标去除隐式激活 | 不影响普通档与显式配置 |

A 同时给出自动候选与显式空/限定 reasoning_options 的父子 extends 及模型别名列表对照和不同实际 API ID 的显示别名交叉，保留配置覆盖。C/E 在裁剪或同位置输出多个切档时验证配置项合并且首档不变。对基线已正确的单独行为做现有回归或隔离实验。

每次一个行为先红再绿。同场景组合可观察结果，只有检测基线缺口的断言入库；其余边界用现有回归或临时隔离探针。无源码字符串、计数桩或私有方法断言。

## 17. Comments

必要时仅解释技术用户与压缩预算关系、按序控制不可上移，中文；模板为上游英文产品文本。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun test test/session/prompt.test.ts -t 'session context: real requests'` | packages/opencode | 计划期已跑，1 pass/9 assertions，真实 SSE fixture 可用 |
| `bun -e` 内存实验（下述） | packages/opencode | 计划期已跑，验证 SDK seam 和 baseline |
| `bun test <对应测试路径> -t 'Astra ...'` | packages/opencode | 每片红绿，实际命令记 §23 |
| `bun install --frozen-lockfile --ignore-scripts` | root | 应用已有 SDK patch，核对未改 lock/清单 |
| `bun test test/session/prompt.test.ts test/session/system.test.ts test/session/llm-native.test.ts test/tool/task.test.ts test/session/compaction.test.ts test/provider/openai.test.ts test/session/llm.test.ts` | packages/opencode | 上述用户路径及相邻回归；必要时分文件隔离 |
| `bun test test/provider/openai-responses.test.ts` | packages/llm | Responses 原有合同 |
| `bun typecheck` | packages/opencode、packages/llm、packages/core 各自 | 类型验证 |
| `git diff --check`、`git diff --cached --check -- <本次路径>`、`git status`、`git diff`、`git diff --cached`、`git log --oneline -10` | root | 仅本任务，按 GOAL commit --only，复核 HEAD 和 index |

内存实验：`ProviderTransform.variants` 用 smark-codex-aff、@ai-sdk/openai、gpt-6.3-astra、空发布日期返回 low/medium/high；`ProviderTransform.providerOptions` + createOpenAI.languageModel.doStream 自定义离线 fetch 抓 `/responses`：显式 disabled、auto、encrypted include 原样发出，user 后 system 成为 developer。`streamText` + wrapLanguageModel 探针：system 的 providerOptions.openai.effortUpdate 保留至 middleware，安装版本线上只有 developer 没有 configuration_update，ProviderTransform.message 同样保留元信息。原生 `LLMClient.prepare` 对 xhigh 保留、disabled 仅剩 summary。上游合约及实际安装版本已核对。无付费服务端推理质量、缓存命中率和真实跨天运行验证。

复现 SDK seam（packages/opencode，PowerShell）：

```powershell
bun -e 'import {createOpenAI} from "@ai-sdk/openai"; const stop=Error("offline"); const sdk=createOpenAI({name:"smark-codex-aff",apiKey:"offline",fetch:async(url,init)=>{console.log(await new Request(url,init).json());throw stop}}); await sdk.languageModel("gpt-6.3-astra").doStream({prompt:[{role:"user",content:[{type:"text",text:"test"}]},{role:"system",content:"notice",providerOptions:{openai:{effortUpdate:"disabled"}}}],providerOptions:{openai:{reasoningEffort:"disabled",reasoningSummary:"auto",include:["reasoning.encrypted_content"]}}}).catch(err=>{if(err!==stop)throw err})'
```

补充内存探针：LLMRequestPrep.prepare 的 chat.params 将 high 改成 low，观察到最终 high→low、persistent→disabled，证实不能在 environment 预取冻结档位。T/session/prompt.test.ts:478-515 可注入此钩子，TestLLMServer 支持 hold 和 Responses usage。验收报告分别解释固定强度和持续工作停止条件。 同包 `bun -e` 调用 session/overflow.ts 的 usable 和 isOverflow，reserved=0、input=8000/100000、context=input+5000、output=5000，8750 输入实际分别返回 {8000,true}、{100000,false}。processor.ts:1091-1101,1209-1215,1286 两种超限都返回 compact，prompt.ts:2423-2430 已可发布终态后结束。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 2 | 模板、plan |
| Files modified | 17 | 13 个生产/补丁、4 个现有测试；两现有 adapter 需要各自编码，生产合计 14，低于 16 |
| Files deleted | 0 | 无废弃文件 |
| Production lines | 约 400 | 复用 epoch、模板、SDK 补丁，低于 1600 |
| Test lines | 约 240 | 已确认入口 |
| Generated lines | 0 | 不改 HttpApi/Protocol/SDK generated |

## 20. Real Risks and Open Decisions

服务端是否接受 disabled/配置更新由提供方决定，拒绝沿既有错误通道，不降档。仅在重新安装依赖和重启客户端后新 patch 生效。保留原有 staged 文件。

### Open Decisions Requiring the User

追加 3 轮已由用户决定，见 §1。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通变体在并发技术消息交接时也可能沿用较早选择 | prompt.ts:2461、compaction.ts:569 | 基线已存在，无关的 Session 排队机制不重构 | Plan 1 |

### Rejected Speculation

未假设代理重写或自动续费，未按服务商名称硬编码，不增加定时任务或切换服务商。

## 21. Audit Contract

按 policy 独立重建完整影响面，每轮从固定基线审所有涉及行为和路径，检查完整性、责任、复用、无 fallback、测试与代码质量。任何 blocker 附行为后果与证据。复审按 Re-audit Rounds；本次用户授权方案最多九轮，实现最多三轮，连续调用失败三次记录 independent-audit-unavailable。仅准确 revision 的 No blocking findings + APPROVE 可放行。变更设计先清空批准并递增 revision，审批记录不混改设计。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R5 | 10、15-16 | B-01 直接在技术请求解析实际模型与预算来源，连续 overflow 同源；B-09 不换 agent，decide 保持必要交接上下文；B-12 撤掉重排，沿原顺序；N-04/N-05 校准测试与文件记录 | 无新增文件或 invariant；删除技术 ID/授权/agent 替换与工作副本重排，沿用现有 Session.findMessage 热查询。J 验证目标相应调整 |
| R6 | 10、16、18 | B-13 工作模型不能容纳必要交接时沿用明确 overflow 终态；N-06 命中 hydrate 成本已注明 | 无新增文件；I6 补充异构窗口终止验证，去掉相同交接无界再压缩可能 |
| R7 | 1、10-11、13-16、19-21 | B-14 不退出整个 runner，返回已有下一轮检查；B-15 沿用 processor 并区分错误来源；N-07 计入诊断比例 | 用户追加三轮；新增 F12，删除 prompt 二次错误和 break；J 补充事件和账本 |
| R4 | 10、16 | B-01 依据可见最新独立用户与 lineage 而非 marker 时间，B-08/B-09 以同一选中用户授权并保留窗口，B-11 无实际冲突不切换计费身份；B-10 在继承点按实际 API 约束 | 不增文件或 invariant；收窄交接分歧、工作副本排序，补 A/J 条件 |
| R3 | 10、15-16 | B-04 改在自动候选生成点补档，保留继承；B-01、B-06 保留 replay，在工作选择点按 chronology 选择；B-07 按上游在最终编码合并连续配置；N-03 每次准备 | 无新增文件及 invariant；移除写前复核和跳过技术消息方案，增加 A/C/E/J 场景 |
| R2 | 10、13-16、18-20 | B-01 最新用户交接；B-02 原生不可表示 effort 不冻结；B-03 交接两端模型；B-04 限定 reasoning_options；B-05 插件后记录；N-01 补探针，N-02 交付说明 | 不增 invariant；新增 llm.ts 传递最终请求选项回调，调整 epoch 推进时点与自动续接，增加 H/J/K |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 7 | R7 | yes | No blocking findings | 见原文 | APPROVE | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R7 · plan 7 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-07：已解决。** `docs/plans/astra-persistent.md:127-130` 已将必需交接超限终态纳入诊断路径，估计占比约 6%，低于 10% 上限。实际比例留待实施 diff 审计确认。
- **N-08：建议补充 processor 既有回归命令。** R7 新增 F12，但 §18 的测试清单尚未列出 `packages/opencode/test/session/processor-effect.test.ts`。其中 `:835-886` 和 `:1314-1352` 分别验证普通用量超限和服务端上下文超限的原有行为。J 已安排新增行为验证，此项属于相邻回归覆盖建议，不阻塞计划放行。

## Follow-up

普通变体在并发技术消息交接时可能沿用较早选择，维持此前的 Follow-up 分类，不纳入本次实施范围。

## Rejected speculation

- 不要求增加 V2 独立实现、常驻计时器、备用压缩算法或失败后降档。
- 不要求统一工作模型与压缩模型的上下文窗口。
- 不以付费推理质量、实际缓存命中率或真实跨天运行作为离线验收的放行条件。
- 不将现有 SDK/native 双适配器视为重复实现。二者均有实际 TUI Session 请求路径。

## Requirement and traceability coverage

已通过只读查询核验父会话的原始 question 回执，确认用户明确选择「追加 3 轮 (Recommended)」。本轮为授权后的第 **7/9** 轮计划审计。

已核对固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R7 全文、此前六轮审计记录、实际 Revision Delta、全部计划生产区域及其直接关联的调用路径和测试。

| 范围 | 审计结论 |
|---|---|
| 原始需求 | TUI 使用范围、三个验收入口、上游复用和克制改动要求完整保留。 |
| I1 模型列表 | 自动候选、实际 API ID、显式配置、继承与禁用优先级已有对应路径。 |
| I2 模板 | 共享 Core 模板分派和本地工具、安全指引保持一致。 |
| I3 时间与恢复 | 模式启停、24 小时预算、12 小时刷新、按步时钟、根会话限制及压缩后的来源解析均有验证映射。 |
| I4 请求协议 | 插件后的有效 effort、前缀冻结、配置更新合并、SDK/native 编码和不可表示档位均有明确责任边界。 |
| I5 子任务与压缩 | 父子模型隔离、技术消息、标题、摘要、Goal 和连续 overflow 均有对应处理及验收场景。 |
| I6 权限与结算 | R7 将必需交接错误收回 processor，保留正常工作循环、取消及请求账本路径。 |
| 范围预算 | 预计 14 个生产文件、约 400 行生产改动，符合用户给出的上限。 |

**B-14 已解决。** `docs/plans/astra-persistent.md:118` 明确要求已结算的交接请求返回现有循环，重新执行最新用户判断。`packages/opencode/src/session/prompt.ts:1940-1956` 以助手父身份判断当前请求是否已经结束；新用户的 ID 不同，可以进入自己的执行路径。新增 J 场景同时核对新用户响应及账本终态。

**B-15 已解决。** `packages/opencode/src/session/processor.ts:1091-1101,1209-1215,1251-1254` 分别持有服务端超限与预检超限的原始来源。R7 将二者统一交给 processor 结算，保留服务端原始错误，并取消 prompt 的二次错误发布。现有 `publishAssistant` 在 `processor.ts:100-108` 负责同步账本，J 场景验证单次事件。

**Revision Delta 评价：** 新增 F12 有直接必要性。processor 掌握错误来源和执行终态，prompt 掌握哪些交接窗口必须保留。通过现有 `Handle.process` 传递这一约束，比在 prompt 重建错误、重新判断失败来源及提前退出 Runner 更简单，也避免恢复 R6 的两项回归。

本轮完成的是只读计划审计，尚未执行实施阶段的红绿测试、类型检查或构建验证。

## Primary-path and fallback verdict

通过。

R7 保留一条权威语义路径：Provider 生成候选，SessionPrompt 确定工作选择，SessionContextEpoch 管理持久状态，LLMRequestPrep 使用最终选项，两种既有 Responses 编码器负责协议转换，SessionProcessor 负责执行结算。

没有新增失败后替代成功路径、隐式降档或第二套调度机制。必需交接超限产生明确失败，正常请求继续遵循原有压缩合同。

## Release verdict

**APPROVE — R7，计划审计第 7/9 轮，全范围。**

- B-01 至 B-15 均已解决。
- N-01 至 N-07 均已解决。
- N-08 为非阻塞回归建议。

允许主流程将本次审计结果原文记录到 canonical plan，并进行以下行政状态转换：

```text
Status: approved
Revision: R7
Approved revision: R7
Implementation allowed: yes
```

本批准仅适用于当前审计的 R7 方案。实施完成后仍须针对实际 diff 执行独立全范围实施审计，方可进入验证完成及提交终态。

</details>
| 6 | R6 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R6 · plan 6 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-14 新增的 `break` 会遗留已经接收的用户请求及其运行中账本

- **Violated invariant:** I5、I6；终止当前压缩交接时，必须保留其他已经接收的用户请求及其正常结算路径。
- **Evidence class:** reachable
- **Producer and execution path:** Persistent 的 decide 必需交接请求 A 正在等待提供方响应。此时用户切换档位并提交新请求 B。TUI 允许在运行期间提交，B 的消息和 RequestUsage 已落库，随后通过 `ensureRunning` 加入 A 所在的 Runner。若提供方对 A 返回上下文超限，R6 要求发布错误后直接 `break`。Runner 随即完成，所有加入者共享 A 的返回结果。B 比返回助手的父消息更新，`prompt.ts:1579` 因而直接返回，B 既未执行，也未获得终态。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:351`；`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:477-503`；`packages/opencode/src/session/prompt.ts:1535-1544,1569-1586,1789-1803,2482-2492,2515`；`packages/opencode/src/effect/runner.ts:75-86,122-145`；`packages/opencode/src/session/run-state.ts:77-96,163-178`；`packages/opencode/test/session/prompt.test.ts:3886-3948,5543-5629`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:82-83,114-116,187,259`，§7、§10.5、§16 J、Revision Delta。
- **Responsibility owner:** SessionPrompt 的当前请求终止与同一 Session 后续输入交接。
- **Concrete behavioral consequence:** TUI 已确认接收 B，但会话进入 idle，B 没有得到回答，其请求账本仍为 `running`。用户必须再次触发会话才能继续处理。
- **Pre-R1 baseline behavior on the same path:** 自动压缩开启时，提供方超限进入原有 `compaction.run`。若 B 已在 marker 前落库且存在更早的用户历史，overflow replay 会选择 B，成功压缩后继续执行。现在的直接 `break` 新增了跳过该交接的路径。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 仅终止已经失败或完成的必需交接请求，沿现有正常结束判断重新检查更新输入，验证等待提供方响应期间提交的 B 能获得自己的回答和账本终态。

### B-15 提供方超限会重复发布同一次请求的 `session.error`

- **Violated invariant:** I6；保留现有错误通道及责任边界，避免重复产生同一失败的公共通知。
- **Evidence class:** reachable
- **Producer and execution path:** `SessionProcessor.halt` 收到提供方 `ContextOverflowError` 后，在自动压缩开启的路径上已经设置 `needsCompaction` 并发布 `Session.Event.Error`，随后返回 `"compact"`。R6 又要求在 prompt 的 compact 分支构造 `ContextOverflowError` 并发布 `Session.Event.Error`。两次事件来自同一提供方失败，中间没有新的模型尝试。预检超限则没有第一次发布，两种来源当前并不等价。
- **Source evidence:** `packages/opencode/src/session/processor.ts:1091-1101,1208-1215,1251-1254,1286`；`packages/opencode/src/session/message-v2.ts:2020-2027`；`packages/schema/src/v1/session.ts:734-740`；`packages/tui/src/app.tsx:1202-1213`；`packages/opencode/src/cli/cmd/run/session-data.ts:1114-1125`；`packages/opencode/test/session/processor-effect.test.ts:1314-1352`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:116,165,187,219`，§10.5、§15、§16 J、§18。
- **Responsibility owner:** SessionProcessor 的提供方错误发布与 SessionPrompt 的最终请求结算边界。
- **Concrete behavioral consequence:** 一次提供方超限产生两次公共错误事件。TUI 会重复调用错误提示，逐事件消费的客户端则会记录两条错误。第二次构造的错误还可能用通用描述替换提供方原有的诊断信息。
- **Pre-R1 baseline behavior on the same path:** 同一次提供方失败由 processor 发布一次错误，随后交由压缩处理。只有后续另一次请求失败才会产生对应的新错误。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 让提供方超限和预检超限分别沿已有错误来源完成一次终态发布与结算，并在真实事件监听入口验证单次失败只产生一次对应错误。

## Non-blocking findings

- **N-06：已解决。** R6 `docs/plans/astra-persistent.md:114` 已准确说明 `Session.findMessage` 的定位阶段使用热字段，命中后仍需 hydrate 消息及 Parts。
- **N-07：诊断路径记录需要同步。** `docs/plans/astra-persistent.md:127` 仍称新增诊断为 0%。R6 增加了必需交接超限的明确错误终态，应同步说明该路径的分类和估计占比。目前无法证明其超过 10% 上限，记录差异本身不构成额外阻塞。

## Follow-up

普通变体在并发技术消息交接时可能沿用旧选择，继续作为基线已有问题记录。

B-14 仅涉及 R6 新增终止分支对已经接收的新请求造成的回归，不要求重构 Runner 或通用排队机制。

## Rejected speculation

- 不要求另建压缩算法、调度器、常驻定时器或持久化表。
- 不要求统一工作模型与摘要模型的上下文窗口。
- 不要求移植独立 V2 执行体系或托管 clock 协议。
- 不把提供方实际缓存命中率、推理质量和付费跨天运行作为本次离线放行条件。

## Requirement and traceability coverage

本轮重新检查了固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R6 完整规格、前五轮记录及实际 Revision Delta，并复核全部计划生产区域及其直接关联的消费者与测试。

| 范围 | R6 审计结论 |
|---|---|
| 用户原始需求 | TUI 主链、三个验收入口、复用上游及克制改动的要求保持完整。 |
| I1 模型列表 | 自动候选、配置覆盖、继承及跨实际 API ID 限制保持有效。 |
| I2 模板 | 共享 Core 模板及本地工具、安全约束保持有效。 |
| I3 时间和恢复 | 24 小时预算、12 小时刷新、根会话提醒和技术续接来源已有对应路径。 |
| I4 切档与协议 | 最终有效 effort、历史冻结、相邻更新合并及两种 Responses 编码路径保持有效。 |
| I5 子任务与压缩 | 原有子任务隔离、技术请求身份及稳定历史顺序保持有效。R6 明确阻止对同一必需窗口反复压缩，解决 B-13。 |
| I6 权限、计费与终止 | 新终止分支存在 B-14、B-15，尚未满足完整交接及错误发布合同。 |
| 验证 | 新增异构窗口测试可暴露 B-13。尚缺提供方超限期间的新用户交接、公共错误事件次数及正常答复达到用量水位后的行为验证。 |
| 改动预算 | 预计 13 个生产文件、约 400 行，仍符合用户给出的范围。 |

**Revision Delta 评价：** R6 针对不可容纳的必需交接窗口设置明确终态，有直接的循环证据支持，撤销该处理会恢复 B-13。更简单的修订方向是沿用现有请求终态和下一轮用户判断，让失败只结束当前请求，同时复用 processor 已发布的提供方错误。无须增加新的恢复或重试体系。

本轮为只读计划审计。未独立执行安装、测试或动态复现实验；上述两项由可达执行路径和现有接口合同证明。工作树及 Git 索引未修改。

## Primary-path and fallback verdict

R6 继续复用 Provider、SessionContextEpoch、LLMRequestPrep、现有 Responses 编码器及 SessionCompaction。未发现新增降档、失败后备用请求或其他替代成功路径。

新增错误终态仍存在两个责任问题：直接结束整个 Runner 会影响其他已接收请求，重复发布提供方错误会使同一次失败拥有两个通知生产者。当前尚未满足单一权威路径要求。

## Release verdict

**BLOCK — R6，计划审计第 6/6 轮，全范围。**

- 先前阻塞项 B-01 至 B-13 均已解决。
- Revision Delta 新增阻塞：**B-14、B-15**。
- 非阻塞记录修正：N-07。

**已达到计划审计轮次上限。** 按仓库政策，B-14、B-15 保留为阻塞性用户待决事项，当前计划不得进入实施、验证完成或提交阶段。

继续修订并复审需要用户明确授权增加计划审计轮次。

</details>
| 5 | R5 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R5 · plan 5 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-13 `decide` 强制保留完整压缩交接区间可能形成无限压缩循环

- **Violated invariant:** I3、I5、I6；Persistent 的压缩续接必须能够继续正常工作或明确终止，不能反复生成无法进入工作模型的相同上下文。
- **Evidence class:** reachable
- **Producer and execution path:** V1 允许工作模型与 compaction 代理使用不同的输入窗口。考虑以下合法配置及输入：

  1. Astra 工作模型使用 `decide` 和 Persistent，可用输入为 8,000 tokens；压缩模型可用输入为 100,000 tokens，`tail_turns: 0`。
  2. 首条用户请求包含 70,000 个普通 ASCII 字符。TUI 支持展开粘贴正文，`TextPartInput` 没有长度上限。工作请求预检超限，进入自动压缩。
  3. 压缩模型的 memento 预算按其自身窗口的 20% 计算，上限 20,000 tokens。该正文约占 17,500 tokens，可以完整保留。首次请求没有更早的独立用户，因此生成带 `compaction_continue` 的技术续接。
  4. R5 要求从承载原始正文的 marker 到续接消息作为 decide 最小候选。仅 memento 正文即使按现有估算器允许的最大每 token 8 字符计算，也至少需要 8,750 tokens，必然再次触发工作请求预检压缩。
  5. 再次压缩时，原始用户仍在完整持久历史中。压缩流程重新收集相同的 memento，并 replay 上一次 continue，保留其 metadata 与 lineage。下一次工作请求再次强制纳入同一份超限正文。只要压缩模型继续成功返回摘要，这条路径就可以重复运行。

- **Source evidence:** `packages/schema/src/v1/session.ts:442-455`；`packages/tui/src/prompt/part.ts:24-30`；`packages/opencode/src/agent/agent.ts:383-394`；`packages/opencode/src/session/compaction.ts:47-48,103-131,272-273,398-419,437-451,569-598,623-648,769-778`；`packages/core/src/session/compaction-memento.ts:20-48`；`packages/core/src/util/token.ts:17,36,121-146,283-284`；`packages/opencode/src/session/processor.ts:1208-1215,1251-1254,1286`；`packages/opencode/src/session/prompt.ts:1681-1724,2457-2478`。现有 `packages/opencode/test/session/compaction.test.ts:1793-1855` 已明确验证 memento 过大会导致压缩后立即再次溢出。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:80-83,114-116,187,258`，§7、§10.5、§16 J、Revision Delta。
- **Responsibility owner:** SessionPrompt 的 decide 交接窗口选择，以及工作模型与摘要模型之间的上下文预算边界。
- **Concrete behavioral consequence:** 工作模型始终无法发出正常请求，压缩模型却持续生成摘要并产生费用。用户必须主动取消，或等待外部错误终止。现有 Goal 续跑计数并不限制这条压缩循环。
- **Pre-R1 baseline behavior on the same path:** 基线的 decide 窗口排除 compaction marker，仅选择后续技术用户作为候选。在其余系统内容可以容纳时，工作请求能够继续发出，不会因强制重新加入这份超限 memento 而循环。
- **Round basis (later rounds):** introduced by delta；同时属于 hang 的 strict class。
- **Minimal correction direction:** 让必要交接内容服从实际工作模型的可用预算，无法容纳时沿既有明确溢出终态结束，并用大小窗口不同的离线 SessionPrompt 场景验证不会重复压缩。

## Non-blocking findings

- **N-04：已解决。** `docs/plans/astra-persistent.md:187` 已准确限定既有 slash 测试的实际覆盖范围，并修正验收表格。
- **N-05：已解决。** `docs/plans/astra-persistent.md:161` 已补充跨 API ID 的变体继承责任。
- **N-06：查询成本描述需校准。** `docs/plans/astra-persistent.md:258` 将 `Session.findMessage` 描述为热查询。其定位谓词确实只读取 `HotInfo`，但命中后仍会完整 hydrate 消息和 Parts，见 `packages/opencode/src/session/message-v2.ts:536-574,1057-1089`。当前没有测量证明该成本达到阻塞程度。

## Follow-up

普通变体在并发技术消息交接时可能沿用旧选择，继续作为基线已有问题记录。

本轮 B-13 只针对 R5 新增的强制交接窗口，不要求修复全部既有压缩策略或重构 Session 调度。

## Rejected speculation

- 不要求增加永久计时器、独立重试计数器或另一套压缩算法。
- 不要求所有模型使用相同的上下文窗口。现有 compaction 代理明确允许独立模型配置，应保留该能力。
- 不要求付费调用验证模型质量、实际缓存收益或 24 小时持续运行效果。
- 不要求增加 V2 执行支持、托管 clock 或其他协议入口。

## Requirement and traceability coverage

本轮检查了固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R5 全文及历史审计记录、实际 Revision Delta，并重新核对了全部生产变更涉及的调用路径和测试。

| 范围 | R5 审计结论 |
|---|---|
| 原始需求与 TUI 验收 | 原始范围、三个验收入口及克制改动要求均保留。 |
| I1 模型列表 | 自动候选、显式限定、禁用覆盖、同模型继承和跨 API ID 判定保持完整。 |
| I2 模板 | 共享模板路由与本地工具、安全约束保持有效。 |
| I3 时间及恢复 | 技术请求从持久历史解析实际模型和预算来源，解决 B-01 的连续 overflow 选择问题。 |
| I4 协议与前缀 | 插件后决策、原生可表示性和相邻更新合并保持有效；撤销临时重排解决 B-12。 |
| I5 TaskTool 与压缩 | 保留技术用户及授权身份，既有 B-03、B-08、B-11 保持解决；交接窗口覆盖 B-09 的正文丢失路径，但引入 B-13。 |
| I6 范围与质量 | 生产文件估计仍为 13 个。无需另建执行体系。新增无界压缩后果阻止放行。 |
| 验证 | A–K 已列出的行为切片覆盖此前发现；J 仍需验证工作模型与压缩模型窗口不一致时的终止行为。 |

**Revision Delta 评价：** R5 删除了技术用户重绑定、权限来源替换和临时消息重排，只解析实际模型档位及预算来源。这一简化解决了此前多项相互关联的回归，应当保留。当前需要收敛的是 decide 的强制最小候选，避免为保留正文而绕过工作模型的实际容量限制。

本轮为只读计划审计。上述循环是根据实际配置合同、估算器及执行路径证明的可达结果，尚未运行动态复现实验。未修改文件或 Git 索引。

## Primary-path and fallback verdict

R5 保留了现有 Provider、SessionContextEpoch、LLMRequestPrep、SDK/native Responses 与 SessionCompaction 主路径。未发现新增降档、备用模型请求或失败后替代成功路径。

剩余阻塞来自新增窗口约束与现有自动压缩之间的循环。修正方向应继续使用已有预算和溢出处理能力。

## Release verdict

**BLOCK — R5，计划审计第 5/6 轮，全范围。**

- 先前阻塞项 B-01 至 B-12 均已解决。
- Revision Delta 新增阻塞：**B-13**。

保持 `Approved revision: none`、`Implementation allowed: no`。按当前审计轮次合同，下一轮为第 6/6 轮；若仍有阻塞项，须保留为用户待决事项，不能降低放行标准。

</details>
| 4 | R4 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R4 · plan 4 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-09 新用户在 marker 前落库时，`decide` 仍可能丢失其全部任务正文

- **Violated invariant:** I3、I5、I6；压缩后采用新用户的模式和代理时，必须同时保留该用户的任务内容。
- **Evidence class:** reachable
- **Producer and execution path:** A 使用 build 执行期间，用户切换到 `decide` 和 Persistent 并提交 B，B 在自动压缩 marker 创建前已落库。R4 让正常 continue 继承 B 的代理、模型和 lineage。配置 `tail_turns: 0` 时，压缩后的完整窗口为 marker、摘要助手、continue，B 的正文由 marker 中的 memento 保存。由于 continue 的来源就是 B，R4 不进入冲突处理分支。现有 `selectDecideMessages` 排除 compaction marker，只剩 continue 一个候选，因此裁掉 marker 及摘要。
- **Source evidence:** `packages/opencode/src/session/compaction.ts:272-273,437-456,623-648,676-692`；`packages/opencode/src/session/message-v2.ts:702-715,1562-1572`；`packages/opencode/src/session/prompt.ts:1692-1724,2322-2326,2374-2394`；`packages/opencode/test/session/compaction.test.ts:1733-1785`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:80-83,114-116,187`，§7、§10.5、§16 J。
- **Responsibility owner:** SessionPrompt 的压缩后工作输入选择与 decide 窗口投影。
- **Concrete behavioral consequence:** 模型收到新选中的 Persistent 模式及泛化的继续指令，却收不到 B 的实际任务，甚至收不到压缩摘要。B 仍可能随技术请求完成而结束等待。
- **Pre-R1 baseline behavior on the same path:** 原有自动续接沿用 A 的 build 代理，完整窗口会将 marker 内的 B 正文和摘要一起交给模型。R4 改用 B 的 decide 代理后，这些内容会被裁掉。
- **Round basis (later rounds):** unresolved prior。R4 已覆盖大 replay 与 B 同时可见的情形，尚未解决同源 continue 且正文只保留在压缩交接中的情形。
- **Minimal correction direction:** 让压缩后首次 decide 请求保留实际承载当前任务的交接内容，并验证 marker 前提交 B、无保留尾部时的真实请求正文。

### B-01 再次发生 overflow 时，旧 replay 仍会恢复已经切出的模式

- **Violated invariant:** I3、I5；已经确定的当前任务及档位必须在再次压缩后保持一致。
- **Evidence class:** reachable
- **Producer and execution path:** A 使用 Persistent 触发 overflow，摘要期间用户提交普通档 B。第一次压缩产生迟到的 A replay，R4 能在工作副本中将其放到 B 之前，并选中 B。若 B 的工作请求再次触发 overflow，`SessionCompaction.run` 会重新读取持久化历史。由于工作副本的顺序未写回，marker 前最新的非 compaction 用户仍是 A replay。`processCompaction` 将再次选择该 replay，并直接复制其旧 `model` 和 `goalTurnID`。在 `tail_turns: 0` 下，B 随新边界退出当前窗口，无法再次满足 R4 的可见性条件。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1842-1877,2374-2394,2457-2478`；`packages/opencode/src/session/processor.ts:1091-1101,1208-1215,1286`；`packages/opencode/src/session/session.ts:871-893`；`packages/opencode/src/session/compaction.ts:398-414,569-598,769-778`；`packages/opencode/src/session/message-v2.ts:1562-1572`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:82,112-116,170,187`，§7、§10.4–5、§15、§16 J。
- **Responsibility owner:** SessionCompaction 的 replay 来源选择及 SessionPrompt 的再次压缩交接。
- **Concrete behavioral consequence:** 用户已经切出 Persistent，第一次交接也正确选择了 B，但第二次压缩后仍可能重新收到 A 的 `disabled`、持续工作指令和时间预算。修改第二个 marker 的模型无法改变独立复制 `original.model` 的 replay 路径。
- **Pre-R1 baseline behavior on the same path:** 基线会按持久化历史选择较晚的旧 replay；本次新增模式使此前的错误来源继续产生用户没有选择的 Persistent 控制行为。
- **Round basis (later rounds):** unresolved prior。R4 解决了第一次工作选择，尚未将该选择贯彻到再次 overflow 的 replay 生产者。
- **Minimal correction direction:** 再次压缩时让 replay 的实际任务来源与已经确认的工作选择一致，并以同一 Session 连续两次 overflow 验证原任务内容和新档位同时保留。

### B-12 仅在冲突当轮重排消息会破坏后续切档的请求前缀

- **Violated invariant:** I4；涉及 Persistent 的同模型切档应保持已经发送的历史前缀和初始 effort。
- **Evidence class:** reachable
- **Producer and execution path:** A 为普通档，压缩期间提交的 B 选择 Persistent，随后 A replay 落库。首次工作请求按 R4 将顺序调整为 `A replay → B`。B 完成后，用户再提交同模型普通档 D。此时 `MessageV2.latest` 返回不带 lineage 的 D，R4 不再执行冲突重排；原始 canonical 顺序仍是 `B → A replay`。稳定块缓存只保存每条消息的转换结果，不会保存上一次工作副本的顺序。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1858-1897,2178-2197,2302,2325-2350`；`packages/opencode/src/session/message-v2.ts:1461-1494,1702-1718`；`packages/opencode/src/session/context-epoch.ts:108-121`；`packages/opencode/test/session/prompt.test.ts:6746-6749`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:81,108-116,181,187`，§7、§10.2–5、§16 C/J。
- **Responsibility owner:** SessionPrompt 的按序历史投影。
- **Concrete behavioral consequence:** 即使顶层 effort 已冻结，下一次请求仍会交换两个已经发送过的用户消息，改变历史顺序及其相对于控制更新的位置。冻结 effort 无法保住这一段请求前缀。
- **Pre-R1 baseline behavior on the same path:** 基线按照持久化历史顺序重复投影，不会因当前用户身份改变而交换此前两条消息。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 让同一压缩代内已经确定的局部历史顺序能在后续请求中稳定重现，并比较交接请求与下一次普通切档请求的实际历史前缀。

## Non-blocking findings

- **N-04：J 的验证记录需校准。** `docs/plans/astra-persistent.md:187` 在表格最后一个单元格之外追加了验收条件，并称沿用已有普通 slash 计费回归。当前 `packages/opencode/test/session/prompt.test.ts:2340-2403` 验证了技术续接存在及任务终态，没有断言该续接的 `parentID` 与使用量归属。R4 已从设计上排除同来源的普通 Task summary，B-11 的原行为回归已解决；测试记录仍应准确描述覆盖范围。
- **N-05：文件责任表遗漏新增继承调整。** §10.1 已明确跨 API ID 的处理位置，但 `docs/plans/astra-persistent.md:161` 的 F1 仍只列 `fromModelsDevModel`。实际继承判断位于 `packages/opencode/src/provider/provider.ts:1947-1958`。属于同一计划文件内的记录修正。

## Follow-up

普通变体在并发技术消息交接中的基线问题继续保留为 Follow-up。

本轮 B-01、B-09 仅要求新增的 Persistent 工作选择在后续真实请求中完整生效。B-12 针对 R4 新增的临时消息重排，不要求重构通用 Session 历史、缓存或排队机制。

## Rejected speculation

- 无须新增 V2 实现、独立时钟服务、数据库表或另一套消息调度。
- 不要求移植使用托管 clock 的实验协议。
- 不以实际缓存命中率、第三方服务商接受度或付费推理质量作为离线审计门槛。B-12 可直接比较本地请求内容，无须推断服务端表现。
- 不扩大原生 Responses 的 max 支持范围，也不要求失败后切换档位。

## Requirement and traceability coverage

本轮检查了固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R4 全文、前三轮记录、实际 Revision Delta，以及全部计划生产区域和直接受影响的请求路径。

| 范围 | R4 审计结论 |
|---|---|
| 原始需求与验收范围 | TUI 主链、三处离线验收及克制生产改动的要求均保留。 |
| I1 模型列表 | 自动候选生成、显式配置覆盖、继承集合及不同 API ID 的处理已有明确决策。B-04、B-10 已解决。 |
| I2 模板 | 共享 Core 模板与实际 API ID 分派方案保持有效。 |
| I3 时间、恢复与压缩 | 预算、续期、重启及首次交接有对应路径；再次 overflow 的身份传播仍有 B-01。 |
| I4 切档及请求协议 | B-02、B-05、B-07 的修订保持有效。R4 临时重排引入 B-12。 |
| I5 子任务与技术续接 | B-03、B-06 保持解决；统一工作用户授权来源解决 B-08，同源不改请求身份解决 B-11。decide 的同源压缩交接仍有 B-09。 |
| I6 范围与质量 | 预计 13 个生产文件，符合用户上限。未发现需要扩大至另一代 Session 的依据。 |
| 验证 | A、C、E、H、J、K 均具备可执行的行为测试入口。J 仍缺少再次 overflow、无尾部的 decide 续接及交接后的下一次切档。 |

**Revision Delta 评价：** 跨模型候选约束、按来源识别真实冲突、统一工作用户的权限与计费身份均有必要。R4 的工作副本重排解决了当轮顺序问题，但产生了后续请求与再次压缩使用不同历史的问题。应优先收敛现有历史投影与压缩来源选择，避免继续为每次交接增加独立判断。

本轮为只读计划审计，未执行安装、测试或类型检查，未修改工作区和索引。

## Primary-path and fallback verdict

Provider、SessionContextEpoch、LLMRequestPrep 及两个既有 Responses 编码路径仍具备单一职责依据。未发现新增降档、失败后替代成功或额外模型请求。

当前阻塞集中在压缩交接：工作副本、下一次请求及再次压缩尚未持续使用一致的有效历史和任务来源。

## Release verdict

**BLOCK — R4，计划审计第 4/6 轮，全范围。**

- 保持解决：B-02、B-03、B-04、B-05、B-06、B-07。
- 本轮解决：B-08、B-10、B-11。
- 仍未解决：B-01、B-09。
- Revision Delta 新增阻塞：B-12。

保持 `Approved revision: none`、`Implementation allowed: no`。下一版需记录 Revision Delta，并重新进行全范围审计。

</details>
| 3 | R3 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R3 · plan 3 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-08 压缩后选中的用户与 TaskTool 的授权来源可能不一致

- **Violated invariant:** I5、I6；技术续接必须遵循当前用户选择，并保持原有权限边界。
- **Evidence class:** reachable
- **Producer and execution path:** 请求 A 包含 TUI 产生的 agent part，发生 overflow 后进入 replay。摘要期间用户提交不含 agent part 的 B，并切换主代理。R3 将 B 选为工作的 `lastUser`，但保留排在 B 后面的 A replay。现有 `prompt.ts` 另外通过 `msgs.findLast` 获取最后一条 user，并据其 agent part 决定 `bypassAgentCheck`。此时工作代理、模型和工具配置来自 B，任务授权判断却来自 A。
- **Source evidence:** `packages/tui/src/component/prompt/autocomplete.tsx:410-425`；`packages/opencode/src/session/prompt.ts:1440-1455,2168,2227-2259`；`packages/opencode/src/session/compaction.ts:570-598`；`packages/opencode/src/session/tools.ts:137-145`；`packages/opencode/src/tool/task.ts:167-177`；`packages/opencode/test/tool/task.test.ts:395-428`；`packages/opencode/test/permission-task.test.ts:115-125`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:82-83,112-114,163,185`，§7、§10.4–5、§15、§16 J。
- **Responsibility owner:** SessionPrompt 当前工作用户选择与 SessionTools 调用上下文。
- **Concrete behavioral consequence:** 后续任务调用可能沿用另一条消息的用户授权信号，当前代理原本需要执行的任务权限判断可能被跳过。
- **Pre-R1 baseline behavior on the same path:** 工作用户与授权信号都来自最后的 replay；基线存在选择过旧的问题，但不会在新选择的 B 代理上使用 A 的授权信号。
- **Round basis (later rounds):** introduced by delta；同时属于权限弱化的 strict class。
- **Minimal correction direction:** 让当前工作用户的身份、工具选择与任务授权判断使用同一条已选消息，并通过带有不同 agent part 的压缩交接验证权限行为。

### B-09 `decide` 裁剪可能移除已经被选为当前请求的新用户正文

- **Violated invariant:** I3、I5、I6；实际执行的工作请求必须包含选中用户的输入。
- **Evidence class:** reachable
- **Producer and execution path:** A 触发 overflow，摘要期间用户使用 `decide` 提交 B，随后 A 被 replay 到 B 之后。R3 选择 B 作为 `lastUser`，但不调整原有消息块。`selectDecideMessages` 从最后一个非 compaction 用户开始选取窗口，因此首先选择 A replay。只要该候选占用达到可用输入的 60%，便直接返回，不再向前扩展到 B。
- **Source evidence:** `packages/opencode/src/agent/agent.ts:221-231`；`packages/opencode/src/session/prompt.ts:81-84,1687-1719,2200-2206,2321-2326,2374-2394`；`packages/opencode/src/session/compaction.ts:570-598`；`packages/opencode/test/session/prompt.test.ts:1395-1442`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:108,114,185`，§10.2、§10.5、§16 J。
- **Responsibility owner:** SessionPrompt 工作用户选择与 decide 请求窗口投影。
- **Concrete behavioral consequence:** 助手记录显示正在回答 B，实际模型请求却只包含较早任务 A 的 replay 和相应提醒。B 的正文可能从未发送，随后又因助手已关联 B 而被视为完成。
- **Pre-R1 baseline behavior on the same path:** 若 A 使用普通 build 代理，基线继续按 A 的代理准备完整窗口，不会因改用 B 的 decide 裁剪而删除 B，同时把答案关联到 B。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 将实际选中用户作为请求窗口必须保留的输入，验证压缩后较大的 replay 不会挤掉新提交的 decide 用户正文。

### B-01 marker 之前取得时间戳、之后才落库的新用户仍会被旧模式覆盖

- **Violated invariant:** I3、I5；对当前可见历史，应以最新提交的独立用户选择决定工作模式。
- **Evidence class:** reachable
- **Producer and execution path:** A 使用 Persistent 运行期间，用户切至 high 并提交 B。B 在 `createUserMessage` 中先取得创建时间，随后等待附件解析或异步 `chat.message`。压缩 marker 在 B 落库前读取到 A，并生成更晚的时间戳。若压缩保留了 A 所在的尾部，B 在摘要期间完成落库后仍会进入下一轮 canonical 历史，但按 `compareChronology` 排在 marker 之前。R3 只搜索 marker 之后的独立用户，因此遗漏 B，继续采用 A 的技术续接。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1122-1133,1181,1461-1475,1524-1527,1842-1877`；`packages/opencode/src/session/compaction.ts:272-311,676-692`；`packages/opencode/src/session/message-v2.ts:115-122,1461-1485,1517-1524,1562-1572,1702-1718`；`packages/core/src/session/projector.ts:462-484`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:69,108-114,185,256`，§6、§10.5、§16 J、Revision Delta。
- **Responsibility owner:** SessionPrompt 压缩后的有效工作用户选择。
- **Concrete behavioral consequence:** B 已经落库，并且正文仍在可见请求窗口中，模型却继续收到 A 的 Persistent 档位、开发者指令及预算。反向切入也可能失效。
- **Pre-R1 baseline behavior on the same path:** 普通技术消息原本可能使用旧选择；本次新增的模式指令与预算会使该错误成为用户明确要求验证的 Persistent 切档失效。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 根据技术续接所引用的原任务与当前可见的独立用户判断是否存在更新输入，避免将 marker 的创建时间当作提交边界。

### B-10 同 SDK、不同实际 API ID 的模型可能继承错误的 Persistent 候选

- **Violated invariant:** I1、I6；自动 Persistent 仅适用于确切的 `gpt-6.3-astra` API ID。
- **Evidence class:** reachable
- **Producer and execution path:** R3 将自动候选提前到模型生成阶段。现有配置解析通过 `parsed.models[model.id ?? modelID]` 查找继承来源，但实际 `api.id` 优先使用配置的 `model.id`；之后仅根据 npm 是否相同决定是否复用已有变体。例如，同一 OpenAI SDK provider 先定义显示键 `gpt-6-sol` 指向 `gpt-6.3-astra`，再定义 `sol` 指向实际 API ID `gpt-6-sol`。第二项会找到第一项并复用其已生成的变体。
- **Source evidence:** `packages/core/src/v1/config/provider.ts:24-35,80-95`；`packages/opencode/src/provider/provider.ts:1865-1889,1947-1959,2176-2187`；`packages/opencode/src/session/llm/request.ts:92-104`；`packages/opencode/src/provider/transform.ts:1445-1454`；`packages/tui/src/context/local.tsx:457-464`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:33,68,78,107,159-160,177,188`，§2、§6、§7、§10.1、§15、§16 A。
- **Responsibility owner:** Provider 模型继承和自动变体生成边界。
- **Concrete behavioral consequence:** 非 Astra 模型可以在 TUI 列出并选中自动产生的 Persistent。即使模式指令判定另行检查 API ID，现有请求选项合并仍会传入该变体的 `reasoningEffort: "disabled"`。
- **Pre-R1 baseline behavior on the same path:** 已有普通变体集合可能复用，但没有新增的 Persistent 候选或自动产生的 `disabled` 请求。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 在复用已计算变体的边界保持实际 API ID 对自动 Persistent 能力的约束，同时保留同一实际模型的显式限定集合，并验证跨 API ID 的显示别名。

### B-11 `goalTurnID` 加旧压缩边界会误认正常 Task summary，改变请求计费归属

- **Violated invariant:** I5、I6；保持无关子任务续接和请求计费行为。
- **Evidence class:** reachable
- **Producer and execution path:** 会话曾完成压缩，随后正常执行一次 slash subtask。`handleSubtask` 在任务结束时写入带 `goalTurnID` 的技术用户 S，要求模型汇总子任务结果。S 晚于已有的压缩 marker，满足 R3 的技术续接判定条件。按新规则会重新选择更早的独立命令用户 U，导致本次汇总助手的 `parentID` 和请求账本归属从 S 变成 U。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:798-800,845-865,1877,2146-2163,2199-2214`；`packages/opencode/src/session/processor.ts:100-107`；`packages/core/src/session/request-usage.ts:286-298,312-317,337-370`；`packages/opencode/test/session/prompt.test.ts:2340-2403`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:82-83,112-114,141-142,185`，§7、§10.4–5、§13、§16。
- **Responsibility owner:** SessionPrompt 对技术用户来源的识别及工作请求归属。
- **Concrete behavioral consequence:** 相同的普通 slash command 仅因会话历史上存在压缩，就会改变后续汇总助手的持久化父消息和按请求查询的用量归属。该行为不需要任何 Persistent 档位即可触发。
- **Pre-R1 baseline behavior on the same path:** `MessageV2.latest` 选中 S，汇总助手归属于 S；旧压缩边界不会改变之后独立子任务的请求身份。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 仅在压缩续接确实与更新的独立输入发生冲突时改变工作选择，避免将共享的 `goalTurnID` 当作压缩消息类型。

## Non-blocking findings

- **N-03：已解决。** R3 在 `docs/plans/astra-persistent.md:108` 明确回调按每次请求准备调用，processor 重试会重新进入，符合当前执行路径。
- N-01、N-02 的既有修订仍然有效。

## Follow-up

原有普通变体的并发交接问题继续保留为 Follow-up。B-01 的范围限于已进入当前可见历史的新用户与新增 Persistent 控制之间的冲突。

本轮发现的 B-08、B-09、B-11 均由 R3 改变工作用户选择、同时保留其他消费者原有选择方式所引入，不要求重构通用 Session 调度或计费体系。

## Rejected speculation

- 不要求新增消息类型、数据库迁移、独立调度器或第二套历史索引。
- 不要求验证服务端实际缓存收益、推理质量或真实连续运行 24 小时。
- 不要求扩展 V2 或改变原生 max 的既有拒绝合同。
- 不因使用两个现有 Responses 编码器或共享 Core 模板而判定重复实现。

## Requirement and traceability coverage

全范围复核了固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R3 完整规格、R2 审计记录、实际 Revision Delta，以及各受影响生产者和消费者。

| 范围 | R3 审计结论 |
|---|---|
| 原始需求与 TUI 验收 | 用户范围和三处验收入口保持完整。 |
| I1 模型列表 | 提前生成候选解决了 B-04 的显式空集合与继承问题；不同实际 API ID 的集合复用产生 B-10。 |
| I2 上游模板 | 共享模板选择和本地保护约束仍有明确映射。 |
| I3 时间与恢复 | 预算、续期和重放方案保留；延迟落库交接仍有 B-01。 |
| I4 协议及切档 | B-02、B-05 既有修订有效。R3 明确复用上游最终编码的相邻更新合并规则，解决 B-07。 |
| I5 TaskTool 与压缩 | B-03 保持解决。保留 overflow replay 解决 B-06；工作用户选择的下游一致性存在 B-08、B-09、B-11。 |
| I6 范围、权限、计费 | 生产文件估计仍为 13 个。新增工作用户选择可能影响权限和账本归属，需修订。 |
| 验证 | 新增的继承对照、相邻更新合并及缩尾 replay 场景均具有行为依据。现有 J/K 尚未覆盖本轮发现的交接后果。 |

**Revision Delta 评价：** 将自动变体提前至配置继承之前、直接移植上游相邻更新合并、保留 replay 内容，均有明确依据。工作用户选择的调整仍过于宽泛。更简单的修订方向是限定真正发生来源冲突的压缩交接，让同一个有效用户决定请求内容、权限和归属，不再额外建立相互竞争的用户选择规则。

本轮为只读计划审计，未运行安装、测试或类型检查，未修改文件或 Git 索引。

## Primary-path and fallback verdict

R3 已删除 R2 的写前复核及跳过技术消息方案，避免了原先的 replay 内容丢失。协议编码继续使用现有 SDK/native 路径，未发现新增失败后替代成功或降档行为。

当前主要缺口在于用户身份的权威来源：R3 修改了 `lastUser`，但权限判断、decide 裁剪和技术消息分类仍各自采用不同依据。该部分尚未满足单一权威语义路径要求。

## Release verdict

**BLOCK — R3，计划审计第 3/6 轮，全范围。**

- 保持解决：B-02、B-03、B-05。
- 本轮解决：B-04、B-06、B-07。
- 仍未解决：B-01。
- Revision Delta 新增阻塞：B-08、B-09、B-10、B-11。

保持 `Approved revision: none`、`Implementation allowed: no`。下一版需记录 Revision Delta 并重新进行全范围审计。

</details>
| 2 | R2 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R2 · plan 2 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-06 跳过 overflow replay 会让尚未处理的用户请求从压缩后上下文消失

- **Violated invariant:** I5、I6；压缩续接必须保留原任务内容，同时尊重新提交的用户选择。
- **Evidence class:** reachable
- **Producer and execution path:** 会话已有历史，用户请求 A 触发 overflow，压缩逻辑将 A 单独留给 replay，并从用于生成 memento 和选择保留尾部的历史中移除 A。如果完整摘要请求也超限，第二次 `attempt(tail)` 会从摘要输入中裁掉 A。此时用户在摘要期间提交 B，R2 §10.5 要求跳过旧技术续接。在合法的 `tail_turns: 0` 配置下，下一轮历史直接从压缩 marker 开始，A 既未进入成功摘要，也未进入 memento、保留尾部或 replay。
- **Source evidence:** `packages/opencode/src/session/compaction.ts:398-414,437-456,502-526,569-599`；`packages/opencode/src/session/prompt.ts:1776-1782,2457-2475`；`packages/opencode/src/session/message-v2.ts:1562-1572`；`packages/core/src/v1/config/config.ts:181-185`；`packages/opencode/test/session/compaction.test.ts:2189-2224`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:82-83,112-114,168,185`，§7、§10.4–5、§15、§16 J。
- **Responsibility owner:** SessionCompaction 的 overflow replay 与压缩后历史交接。
- **Concrete behavioral consequence:** 当 B 是“继续，同时改用 high”之类的补充指令时，模型可能完全看不到 A 的原始任务。保留下来的数据库原件也无法通过正常压缩窗口进入下一次请求。
- **Pre-R1 baseline behavior on the same path:** 成功压缩后仍会写入 A 的 replay，保留其正文和可重放附件信息；旧选择覆盖新选择的问题存在，但不会因跳过 replay 丢失这份内容。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 区分仅用于唤起下一轮的 continue 与承载原始用户内容的 replay，保留后者的交接语义，并验证摘要缩尾期间提交 B 后原任务仍可见且 B 的选择生效。

### B-01 自动压缩的最新用户复核仍存在旧模式覆盖窗口

- **Violated invariant:** I3、I5；技术续接不得覆盖已经提交的新用户选择。
- **Evidence class:** reachable
- **Producer and execution path:** R2 在生成技术消息前调用 `session.findMessage`，并预分配技术消息 ID。但真实用户 B 的 `time.created` 在解析附件、执行 `chat.message` 和实际落库之前就已取得。B 可以在摘要期间开始提交，因异步准备而未被复核查询看到，随后在下一次 loop 读取前完成落库。技术消息的 `time.created` 仍然晚于 B，`MessageV2.latest` 会选择旧技术消息。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1122-1133,1181,1461-1475,1524-1527,1877`；`packages/opencode/src/session/session.ts:661-665,929-933`；`packages/opencode/src/session/message-v2.ts:115-122,1072-1089,1702-1718`；`packages/opencode/src/session/compaction.ts:572-584,623-632`；`packages/core/src/session/projector.ts:462-484`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:69,108-114,185,256`，§6、§10.5、§16 J、Revision Delta。
- **Responsibility owner:** SessionPrompt 与 SessionCompaction 的实际工作请求选择边界。
- **Concrete behavioral consequence:** 已切到 high 的新用户消息出现在下一轮历史中，实际请求却仍使用旧 Persistent 档位及时间预算。预分配 ID 只能影响同毫秒排序，无法解决更早取得时间戳、稍后才落库的用户消息。
- **Pre-R1 baseline behavior on the same path:** 普通技术消息已有类似排序问题；新增 Persistent 后会导致模式及预算错误复活，属于原验收范围。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 在实际选择压缩后工作请求时依据技术消息的来源与当前可见用户历史确定有效选择，不将写前查询或 ID 分配当作用户提交的排序保证。

### B-07 裁剪历史后可能产生上游明确拒绝的连续 `configuration_update`

- **Violated invariant:** I4、I6；切档更新必须按 Responses 协议有效编码，裁剪后的请求仍可执行。
- **Evidence class:** reachable
- **Producer and execution path:** 同模型依次选择 Persistent、high、medium、low，随后进入只保留最新用户窗口的 decide 请求。退出 Persistent 后的 medium 和 low 都是无正文切档。现有 `projectUpdates` 会把失去原锚点的两条更新都放到同一个保留消息之前，`projectMessages` 按顺序逐条输出。R2 新增的“仅切档无正文时只输出配置 item”因此生成相邻的两个 `configuration_update`。
- **Source evidence:** `packages/opencode/src/session/context-epoch.ts:108-122`；`packages/opencode/src/session/prompt.ts:1681-1725,1730-1743,2322-2350`；`packages/opencode/test/session/prompt.test.ts:1395-1442`；上游固定版本 `ea1d0b18` 的 [open-responses.ts:695-702](https://github.com/anomalyco/opencode/blob/ea1d0b186973887baede40756d9fb5138d93b05b/packages/ai/src/protocols/open-responses.ts#L695-L702) 明确说明连续更新会被拒绝，[effort-updates.test.ts:375-397](https://github.com/anomalyco/opencode/blob/ea1d0b186973887baede40756d9fb5138d93b05b/packages/ai/test/effort-updates.test.ts#L375-L397) 验证只保留最新更新。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:108-111,164-167,179-181`，§10.2–3、§15、§16 C/E。
- **Responsibility owner:** Responses 最终有序更新编码路径。
- **Concrete behavioral consequence:** 用户正常退出 Persistent 并继续切换普通档位后，受限上下文请求可能因连续控制项遭到提供方拒绝。
- **Pre-R1 baseline behavior on the same path:** 仅发送顶层 effort，不生成连续配置更新，现有 decide 裁剪路径可以正常请求。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 直接复用上游相邻配置更新只保留最新值的规则，验证裁剪后两条适配路径均保持有效顺序及原始冻结首档。

### B-04 仅检查当前模型配置仍会绕过继承的 `reasoning_options`

- **Violated invariant:** I1、I6；显式配置及模型继承语义必须保持有效。
- **Evidence class:** reachable
- **Producer and execution path:** 父 provider 先配置 Astra 并声明 `reasoning_options: []`，随后别名通过 `extends` 继承。Provider 从已经处理过的父目录复制模型及其空变体集合。别名自身没有重复声明 `models[modelID].reasoning_options`，因此 R2 的最终注入条件成立，继承的限定集合被重新加入 Persistent。通过现有模型 ID 派生显示别名的配置也存在同样的信息丢失。
- **Source evidence:** `packages/core/src/v1/config/provider.ts:31-35,104-106`；`packages/opencode/src/provider/provider.ts:1797,1834-1853,1865-1867,1947-1961,2176-2187`；`packages/opencode/src/provider/transform.ts:1741-1750`；`packages/opencode/test/provider/provider.test.ts:656-681,2304-2334`；`packages/tui/src/context/local.tsx:457-464`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:68,78,107,177,188,256`，§6、§7、§10.1、§16 A、Revision Delta。
- **Responsibility owner:** Provider 变体生成、继承与显式配置替换路径。
- **Concrete behavioral consequence:** 父模型明确关闭或限定的自动变体，在 TUI 的继承别名中重新出现，违背配置继承合同。
- **Pre-R1 baseline behavior on the same path:** 同 npm 的继承模型复用父模型已经计算好的空集合或限定集合，不会在最终目录阶段重新补入 Persistent。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 在仍能区分自动候选与显式限定的既有变体生成路径落实 Persistent，保留继承结果，并以父模型和继承别名的列表对照验证。

## Non-blocking findings

- **N-01：已解决。** R2 在 `docs/plans/astra-persistent.md:211-217` 补充了可复现的 SDK 探针和插件改写验证记录。
- **N-02：已解决。** R2 在 `docs/plans/astra-persistent.md:217` 明确要求交付时说明固定推理强度与持续工作的停止条件。
- **N-03：重试次数表述需要校准。** `docs/plans/astra-persistent.md:62,108` 的“一次”应明确按请求准备还是按整个 processor step 计。`packages/opencode/src/session/processor.ts:1188,1257` 与 `packages/opencode/src/session/llm.ts:431-442` 表明 processor 重试会重新进入请求准备。目前没有证据显示这一记录差异本身必然导致错误输出。

## Follow-up

普通变体在并发技术消息交接中的既有问题仍按上一轮分类处理。B-01 只要求本次 Persistent 模式在实际交接时遵循正确选择；B-06 只要求 R2 不丢失原来由 overflow replay 保留的用户内容。无需扩大为通用 Session 排队重构。

## Rejected speculation

- 不要求增加 V2 独立实现、常驻定时器或托管 clock。
- 不要求第三方代理确认服务端缓存命中率或实际模型推理质量。
- 不要求扩展原生 Responses 的 max 支持。保留其现有拒绝合同即可。
- 不因新增内部请求准备回调本身认定过度设计。实际 `chat.params` 位于原来的环境准备之后，该回调具有明确的生产者与消费者依据。

## Requirement and traceability coverage

本轮以相同的 pre-R1 基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9` 重新审查 R2 全文、全部计划生产区域及对应测试。核对了 R1 与 R2 的实际文本变化和审计记录。

| 范围 | R2 审计结论 |
|---|---|
| 原始需求及 TUI 范围 | 保持原始范围，三个验收入口均保留。 |
| I1 模型列表及配置 | 直接配置的空集合和限定列表已处理；继承模型仍有 B-04。 |
| I2 模板 | 共享 Core 模板和实际 API ID 分派方向成立。 |
| I3 时间提醒及恢复 | 24 小时预算、12 小时刷新、按步时钟、根会话限制和持久状态有对应路径；并发交接仍有 B-01。 |
| I4 档位及协议 | 插件后决策解决 B-05；原生不可表示档位的处理解决 B-02；裁剪后的相邻更新缺少上游规则，见 B-07。 |
| I5 子任务及技术请求 | 父模型与目标模型分别判定解决 B-03；自动压缩新规则存在 B-01、B-06。 |
| I6 克制、复用及兼容 | 估计 13 个生产文件，符合用户上限。无需增加额外执行体系。 |
| 验证 | A–G 及新增 H/J/K 都有基线可失败场景；尚未覆盖上述阻塞结果。 |

**Revision Delta 评价：** 新增 `llm.ts` 回调和实际原生能力判定是解决 B-02、B-05 的合理改动，回退这些改动会重新引入旧问题。跨模型子任务判定也有必要。自动压缩部分应优先简化：保留现有 replay 内容职责，在实际工作请求选择处解决档位冲突，避免通过全面抑制技术消息来解决选择问题。

本轮为只读计划审计，未运行安装、测试或类型检查。未修改工作区和索引。

## Primary-path and fallback verdict

Provider、SessionContextEpoch、LLMRequestPrep 和两种既有 Responses 适配器仍可构成一条权威语义路径。R2 的插件后决策避免了重复计算最终 effort，现有原生能力判断也可以复用。未发现新增失败后降档、备用请求或额外成功路径。

当前阻塞集中在配置继承、压缩历史交接和上游协议编码规则。均应在已有职责边界内处理，不需要扩展配置或添加备用算法。

## Release verdict

**BLOCK — R2，计划审计第 2/6 轮，全范围。**

- 已解决：B-02、B-03、B-05。
- 仍未解决：B-01、B-04。
- Revision Delta 新增阻塞：B-06、B-07。

保持 `Approved revision: none`、`Implementation allowed: no`。下一版需记录 Revision Delta，并重新进行全范围审计。

</details>
| 1 | R1 | yes | 见原文 | 见原文 | BLOCK | ses_d749d5d5fffeUXjIwMxvpaK7WA |

<details><summary>R1 · plan 1 · ses_d749d5d5fffeUXjIwMxvpaK7WA</summary>

## Blocking findings

### B-01 自动压缩续接可能重新启用用户已经切出的 Persistent

- **Violated invariant:** I3、I5；最后一次提交的用户选择生效，技术续接不得复活旧模式。
- **Evidence class:** reachable
- **Producer and execution path:** 用户以 Persistent 发起请求 A，在 A 执行期间切至 high 并提交 B。B 可以先行落库。A 正常结束但用量达到压缩阈值时，自动压缩仍使用 A 的 `lastUser.model`，而压缩 marker 从最新用户 B 获取 `goalTurnID`。随后生成的 continue 消息继承 marker 的旧模型选择，并成为下一次 `MessageV2.latest` 选中的用户消息。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1535-1569,1877,2457-2475`；`packages/opencode/src/session/processor.ts:870,917-922,1286`；`packages/opencode/src/session/compaction.ts:569-632,676-692`；`packages/opencode/src/session/message-v2.ts:1702-1718`；`packages/opencode/test/session/prompt.test.ts:3886-3948`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:69,80-82,108-110,174-175`，§6、§7、§10、§16。
- **Responsibility owner:** SessionPrompt 自动压缩交接与 SessionCompaction 技术消息生产者。
- **Concrete behavioral consequence:** 用户已提交 high，压缩后的首次正常请求仍可能携带 `disabled`、Persistent 指令和预算，并将新任务身份与旧档位绑定。反向切换同样可能丢失刚选中的 Persistent。
- **Pre-R1 baseline behavior on the same path:** 原有技术消息已经可能携带较早的普通变体；基线尚未自动提供 Persistent，也不会据此产生持久模式指令和时间预算。本次变更使这一错误选择产生新的模式控制后果，且压缩续接属于明确验收范围。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 让自动压缩后的工作请求遵循最新已提交用户的选择，仅在没有更新用户输入时沿用原任务的模式与预算，并通过真实 SessionPrompt 并发提交与压缩请求验证。

### B-02 原生 Responses 会把首次请求被拒绝的 effort 冻结到后续合法请求

- **Violated invariant:** I4、I6；冻结应保留有效请求前缀，合法档位切换应继续可用。
- **Evidence class:** reachable
- **Producer and execution path:** V1 配置允许定义 `max: { reasoningEffort: "max" }`。选择原生 OpenAI 路径时，R1 在 `sys.environment` 阶段先持久化该 effort，随后原生 Responses 编码器明确拒绝 `max`。用户再切到 Persistent，R1 从首个切档 marker 取 `previous=max` 作为顶层 effort，原生编码仍会在发送前拒绝它；后续切回 high 也会继续冻结该首档。
- **Source evidence:** `packages/core/src/v1/config/provider.ts:83-94`；`packages/opencode/src/session/prompt.ts:2302-2306,2374-2394`；`packages/opencode/src/session/llm/native-runtime.ts:60-80,110-140`；`packages/llm/src/schema/ids.ts:29`；`packages/llm/src/protocols/utils/openai-options.ts:5-8,60-63`；`packages/llm/src/protocols/openai-responses.ts:516-523`；`packages/llm/src/route/client.ts:344-351`。Codex 固定版本 `f5a2ea15` 的 `codex-rs/models-manager/models.json:64-75` 也明确列出了 Astra 的 max 和 persistent。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:81,108-109,157-162,176`，§7、§10、§15、§16。
- **Responsibility owner:** 请求准备层的 effort 冻结决策及原生 Responses 协议能力边界。
- **Concrete behavioral consequence:** 一次本地可识别的非法请求会影响后续独立的合法请求。用户在同一会话重新选择可用档位，仍然可能无法发出请求。
- **Pre-R1 baseline behavior on the same path:** 原生 max 请求失败，后续 high 请求独立编码并可正常发送。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 只让当前协议可表示的有效 effort 成为冻结前缀，并验证原生路径一次拒绝后切至 Persistent、再切至 high 仍可发送；保留原有拒绝语义。

### B-03 子任务更换模型时，同名变体可能被重新解释成 Persistent

- **Violated invariant:** I1、I5；尊重自定义变体语义，子任务不得隐式进入 Persistent。
- **Evidence class:** reachable
- **Producer and execution path:** 父模型可配置名为 `persistent`、实际映射为 high 的普通变体。TUI 将该名称提交给一个指定不同 Astra 模型、使用 `general` 子代理的 slash command。`handleSubtask` 将父变体名称写入使用 `taskModel` 的 assistant；`general` 没有固定模型，TaskTool 因此采用该 assistant 的模型。按 R1 只在真实父模型上判断模式，父档属于普通档，会被保留；子模型却将同一名称解析为新注入的 `disabled`。
- **Source evidence:** `packages/tui/src/component/prompt/index.tsx:1317-1325`；`packages/opencode/src/command/index.ts:90-100`；`packages/opencode/src/session/prompt.ts:650-673,2580-2589,2608-2641`；`packages/opencode/src/agent/agent.ts:263-276`；`packages/opencode/src/tool/task.ts:257-277,328-355`；`packages/opencode/src/session/llm/request.ts:92-104`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:69,78,82,107,110,177`，§6、§7、§10、§16。
- **Responsibility owner:** `SessionPrompt.handleSubtask` 与 TaskTool 的模型、变体继承边界。
- **Concrete behavioral consequence:** 父任务和子代理均未选择 Persistent，子请求却收到 `disabled` 和持久模式指令。仅限制根会话预算无法解决该问题。
- **Pre-R1 baseline behavior on the same path:** 同名变体字符串会透传，但目标 Astra 没有自动注入的 Persistent 映射，不会由此启用新模式。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 在实际子模型确定时保证隐式继承不会激活其 Persistent 映射，并用跨模型、同名普通变体的 slash subtask 验证，同时保留普通档继承和显式子代理配置。

### B-04 在最终 catalog 追加变体会绕过显式 `reasoning_options`

- **Violated invariant:** I1、I6；模型配置覆盖保持有效。
- **Evidence class:** contracted
- **Producer and execution path:** V1 模型配置支持 `reasoning_options: []`，也支持明确列出可接受的 effort。Provider 在构建模型时用该配置替换 catalog 变体。R1 指定在最后一次 `configVariants` 合并前追加 Persistent，此时先前的空集合或限定集合已经生成，最后一次合并只读取 `variants`，不会重新落实 `reasoning_options`。
- **Source evidence:** `packages/core/src/v1/config/provider.ts:13-35`；`packages/opencode/src/provider/provider.ts:1947-1958,2176-2187`；`packages/opencode/src/provider/transform.ts:1741-1750`；`packages/opencode/test/provider/provider.test.ts:656-681,1637-1643,1671-1679`；`packages/opencode/test/provider/transform.test.ts:4135-4137`；`packages/tui/src/context/local.tsx:457-464`。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:68,78,107,154-155,172`，§6、§7、§10、§15、§16。
- **Responsibility owner:** Provider catalog 的变体生成与配置优先级。
- **Concrete behavioral consequence:** 已明确关闭全部推理变体，或仅允许指定档位的 Astra 模型，会在 TUI 重新出现 Persistent。计划只交代了同名变体覆盖和 `disabled` 布尔过滤，缺少这条独立的配置替换合同。
- **Pre-R1 baseline behavior on the same path:** 显式空数组产生空变体集合；明确列举的档位替换 catalog 自动生成的集合。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 将 Persistent 纳入既有变体配置优先级，确保默认注入尊重显式 `reasoning_options`，在模型列表验收中覆盖空集合和限定集合。

### B-05 切档快照取得过早，不能保证冻结实际发送的首档

- **Violated invariant:** I4；同一模型切档保留实际首档与请求前缀。
- **Evidence class:** reachable
- **Producer and execution path:** `chat.params` 是公开的可写请求参数接口。插件可以只把普通请求的 high 调整为 low，保留 Persistent 请求不变。R1 在主循环构建 epoch 时记录 high，实际请求在后续插件处理中发送 low。切入 Persistent 时，最后 marker 的目标与当前 `disabled` 一致，计划中的末档一致性检查通过，顶层 effort 却被冻结为 high。
- **Source evidence:** `packages/plugin/src/index.ts:244-256`；`packages/opencode/src/plugin/index.ts:353-360,435-447`；`packages/opencode/src/session/prompt.ts:2302-2306,2374-2394`；`packages/opencode/src/session/llm.ts:103-121,267-279,363-374`；`packages/opencode/src/session/llm/request.ts:92-104,127-145,193-198`。上游固定版本 `ea1d0b18` 的 `packages/ai/src/effort-updates.ts:20-26` 只校验末档并读取首个 `previous`，不会修复错误的历史首档。
- **Canonical-plan evidence:** `docs/plans/astra-persistent.md:62,81,102,108-109,159,174`，§5、§7、§9、§10、§15、§16。
- **Responsibility owner:** LLMRequestPrep 的最终选项决议与 SessionContextEpoch 的有效 effort 记录。
- **Concrete behavioral consequence:** 切换时顶层 effort 与前一请求实际值不同，直接违反计划承诺的前缀保持行为；重新计算一遍模型、agent 和变体选项同样无法观测插件最终结果。
- **Pre-R1 baseline behavior on the same path:** 插件最终选项进入实际请求，不会由提前保存的旧选项重新覆盖。
- **Round basis (later rounds):** R1，首次全范围审计。
- **Minimal correction direction:** 让历史 effort 与冻结决策共用最终生效的请求选项来源，并在离线 SessionPrompt 请求中验证一次仅改写前一档的合法 `chat.params` hook。

## Non-blocking findings

- **N-01：计划期实验复现记录不完整。** `docs/plans/astra-persistent.md:190-199` 记录了探针输入、结果及测试范围，但 `bun -e` 缺少可直接复现的实验正文。所述 SDK 字符串 effort、developer 转换和原生过滤行为可以从现有源码独立核对，属于记录修正。
- **N-02：最终用户解释应明确区分模式与推理强度。** `docs/plans/astra-persistent.md:50-52,107-109` 已包含关键事实，建议在交付说明中直接回答用户关于最高档与无限运行的问题。Codex 的模型定义将 `max` 描述为最大推理深度，将 `persistent` 描述为持续处理长期任务。

## Follow-up

普通变体在并发技术消息交接时也可能沿用较早选择，这是基线已有的更广泛问题。B-01 仅要求保证本次新增的 Persistent 启停、预算和压缩续接语义，不要求借此重构全部 Session 排队机制。

## Rejected speculation

- 不要求同时移植 V2 Session、托管 clock 或另一套 experimental persistent reasoning 协议。用户已明确 TUI 使用场景，现有执行链足以确定本次范围。
- 不要求引入守护计时器、额外模型调用、自动重试或被拒绝后降档。上游时间提醒由已发生的 provider 步驱动。
- 不将第三方服务商是否实际接受 `disabled`、缓存命中率或推理质量作为本次离线验收的阻塞条件。
- 不因使用共享模板或保留现有 SDK/native 两个适配器而认定存在重复实现。两条路径均由当前 V1 Session 请求实际触达。

## Requirement and traceability coverage

独立核对了固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`、R1 全文、仓库策略、适用 AGENTS、Session 领域模型、已接受 ADR，以及计划引用的 OpenCode 和 Codex 固定版本源码。

| 需求 | 审计结果 |
|---|---|
| 当前配置能力及 Disabled 含义 | 基线缺少自动 Persistent 变体及配套行为。Codex `reasoning_effort.rs:36-37` 明确将本地 Persistent 映射为线上 `disabled`。 |
| 上游行为精准回移 | 已核实模式指令、24 小时预算、12 小时刷新、时钟、切出和子任务隔离。切档历史来源存在 B-02、B-05。 |
| TUI 模型列表 | 已追溯 `config.providers → Provider.list → sync.data.provider → variant.list`。配置优先级存在 B-04。 |
| 真实 SessionPrompt 离线请求 | 现有 Responses SSE fixture 可承载请求验收；压缩交接存在 B-01。 |
| TaskTool 子任务隔离 | 已覆盖普通工具、slash subtask、resume、空输出重试和后台通知路径；跨模型继承存在 B-03。 |
| 模板与本地约束 | F3 复用共享模板选择器的方向成立；应落实计划已有的工具、权限和工作区保护约束。 |
| 范围及体量 | 计划估计 12 个生产文件、约 400 行，符合用户给出的上限；无须另建 V2 编排。 |
| 验证与提交 | A–G 各片具备基线缺口，但现有映射不足以发现上述五项后果。当前为计划审计，不构成实现验证或提交批准。 |

上游依据：[OpenCode Persistent 实现](https://github.com/anomalyco/opencode/blob/ea1d0b186973887baede40756d9fb5138d93b05b/packages/core/src/plugin/provider/openai.ts#L249-L368)、[Codex effort 映射](https://github.com/openai/codex/blob/f5a2ea15a858a37d3c31a9430cebd580b4164969/codex-rs/protocol/src/openai_models/reasoning_effort.rs#L36-L37)、[Codex Astra 模型定义](https://github.com/openai/codex/blob/f5a2ea15a858a37d3c31a9430cebd580b4164969/codex-rs/models-manager/models.json#L44-L128)。

本轮未执行测试或安装命令。仓库外用户配置的读取被权限检查拒绝，因此计划中的个人默认档位及当前选择未获独立复核；不影响上述由仓库公开配置合同和执行路径证明的发现。

## Primary-path and fallback verdict

复用 Provider 变体体系、现有 SessionContextEpoch、LLMRequestPrep 和两种既有 Responses 编码器，符合单一职责方向。未发现计划主动引入新的失败后替代成功路径，新增诊断预算也未显示超限。

当前主要问题是**模式选择、实际 effort 和技术续接尚未共享一致的有效状态**。应优先修正现有生产者和协议边界，保留单一路径，不引入新的配置开关、补偿调度器或失败后重试。

## Release verdict

**BLOCK — R1，计划审计第 1/6 轮，全范围。**

阻塞项：B-01、B-02、B-03、B-04、B-05。

当前 `Approved revision: none`、`Implementation allowed: no` 应保持不变。修订后需记录 Revision Delta，并对原始需求及全部计划变更重新进行全范围审计。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

基线仍为 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`。实际生产范围为 §15 的 14 个文件（12 个 TypeScript、上游提示词文本、现有 SDK patch），4 个已有测试文件及本文档；无其它生成文件、依赖清单、锁文件、用户配置或数据库迁移。保留原有六个无关 staged 文件。

2026-12-19 `git diff --numstat`：生产 TS 净增 323 行；新提示词 64 行；SDK patch 净增 26 行；测试净增 395 行。生产总量和文件数保持用户的 16 个/1600 行上限。后续审计返工以最终 diff 为准。

守卫反馈按本次新增问题修正：保留已有 `variants` 函数身份，复用实际持久化读取边界（读取后只传 `Stored`）；将新增模型版本、模式预算、档位选择、按序协议更新和技术请求选择分别保持在本文件的所属函数；未调整规则、基线或失败处理策略。修复未使用的 `lastFinished` 及 generator 返回值不一致。辅助函数仅分解批准行为，未新增路径或配置。

### Red-Green Test Evidence

| Slice | 红灯与修正 | 绿灯证据 |
| --- | --- | --- |
| A | `bun test test/session/prompt.test.ts -t 'Astra catalog'` 返回列表只有 explicit，缺 astra 和 gpt-6-sol | 同命令 1 pass；现有 Provider/Transform 215 项及完整回归通过 |
| B | `bun test test/session/system.test.ts -t 'Astra 6.3'` 5 fail，旧模板缺上游行为 | 完整 system 回归及实际 SessionPrompt 请求通过 |
| C/H | `-t 'Astra Persistent sends'` 首请求有 disabled 但无模式 developer；插件 probe 观察 high→low，前缀以最终选项记录 | SDK 请求捕获验证三次切档、失效通知和实际插件档位；native rejected max→persistent→high 请求通过 |
| D | `-t 'Astra compression|Astra budget'` 摘要 effort 为 disabled，续接丢失正确档位 | 摘要 xhigh、续接 disabled；TestClock 验证 1s、12h 更新，换代保持原截止时间 |
| E | `-t 'Astra native'` 线上模拟对象把 system 移到 user 之前且丢 disabled | V1 原生请求原位 developer、相邻 configuration_update 合并；独立 SDK 离线探针保留末个更新 |
| F/K | `-t 'Astra Persistent'` TaskTool 四次子请求均继承 persistent；`-t 'Astra slash'` 子模型误解释成 disabled | 创建、恢复、nudge 去继承；跨模型同名档及普通 xhigh 通过 |
| G | `-t 'Astra Goal'` continuation 缺 variant | 普通/恢复入口生产者保留；真实 continuation message 和线上模拟请求为 Persistent |
| J | `-t 'Astra handoff'` 两方向后到选择被覆盖；`-t 'Astra decide'` 丢任务正文并未得到预期 overflow | 两方向选择、连续两次 overflow + 摘要缩尾、完整历史前缀保持；异构窗口明确终结；等待 413 时提交的新消息得到自己的回答和 completed 账本，只有一个 session.error；正常达到用量阈值不重复压缩 |

上述测试均使用批准的 Provider 列表、真实 SessionPrompt/TestLLMServer 与 TaskTool 入口；预算通过现有 SessionContextEpoch 持久化 API 和 TestClock 验证。功能新增不存在历史事故复现，absence/red 信号即上述功能缺口。

### Verification Commands and Results

以下均实际执行，目录为 `packages/opencode`，除特别注明：

| Command | Result |
| --- | --- |
| `bun test test/session/prompt.test.ts test/session/system.test.ts test/session/llm-native.test.ts test/tool/task.test.ts -t 'Astra|session context'` | 35 pass，110 assertions，24.61s |
| `bun run test test/session/prompt.test.ts` | 161 pass、15 平台/既有 skip、0 fail，837 assertions，516.43s；503 为测试预设 reviewer outage，测试最终通过 |
| `bun run test test/session/system.test.ts test/session/llm-native.test.ts test/tool/task.test.ts test/session/compaction.test.ts test/session/processor-effect.test.ts test/provider/openai.test.ts test/provider/provider.test.ts test/provider/transform.test.ts` | 937 pass、1 既有 skip、0 fail，2670 assertions，216.51s |
| `bun run test test/session/llm.test.ts` | 44 pass、0 fail，180 assertions，17.07s |
| `bun test test/provider/openai-responses.test.ts`（packages/llm） | 64 pass、0 fail，162 assertions |
| `bun typecheck`（packages/opencode、packages/llm、packages/core 分别） | 三包均 exit 0 |
| `bun install --frozen-lockfile --ignore-scripts`（根目录，用户单独批准） | 应用现有 SDK patch 成功；清单和锁文件未改变；JS/MJS 均有有序更新逻辑 |
| `bun script/guard/check.ts . --files <16 个实际改动 TS 文件>`（根目录，完整文件清单同实际 diff） | 原报告 21 errors；修正后 0 errors，只有 change-size 净增 323/300 的非阻断提示 |
| `git diff --check`（根目录） | exit 0；SDK patch 的 LF→CRLF 是 Git 工作树提示，无空白错误 |

曾直接用默认 `bun test` 合并运行七个 Session 文件，480 秒工具期限内未完成，exit=null；随后改用包声明的 `bun run test` 和文件隔离运行，上述完整范围全部通过，未降低测试断言或跳过失败。TypeScript 曾发现 helper 的错误 Config.Info 导入，改用领域 ConfigV1.Info 后三包通过。

首次安装命令曾被权限检查拒绝，用户通过原始 question 回执明确允许后执行；方案审计扩展至九轮的原始授权已由 auditor 从本会话对应的 question 记录独立核实。

### Original Feedback-Loop Result

用户 guard 消息原始 21 个新增违规已用原命令重现（包括 --annotate 列出隐藏的四处），同一规则与 HEAD 基线复跑为 0 errors；期间未修改 guard、baseline、Git hooks 或 lint 配置。

提交钩子的首轮完整暂存区检查额外发现 6 个 `added-line-length`：compaction.ts、llm.ts、llm/request.ts 及三个新增测试区段。提交被正常阻止，HEAD 未变；按用户要求只展开本次新增的函数参数、对象和数组，未改行为、断言或文件范围。生产 TS 净增因此为 333 行。重新执行 `bun script/guard/check.ts . --staged --message .git/COMMIT_EDITMSG`：16 个源码/测试文件、0 errors、0 warnings，用户授权的规模 trailer 生效。

六处换行后重新执行 `bun run test test/session/prompt.test.ts test/session/system.test.ts test/session/llm-native.test.ts test/tool/task.test.ts -t 'Astra|session context'`：35 pass；`bun run test test/session/llm.test.ts test/session/compaction.test.ts`：121 pass、1 skip；三个包的 `bun typecheck` 均通过。精确 diff 进入第二轮全范围实现审计，首轮结论保留用于历史记录。

### Actual Secondary and Replacement Path Inventory

与 §11 相同。SDK 与实验原生是已有 V1 运行器的正常分支；共同使用 epoch/最终参数，不新建调度或失败降档。required decide handoff 无法容纳时是单次明确错误，由 processor 统一通知和结算，后到用户沿既有循环继续。取消、普通 overflow、权限和其它变体走原分支。无被淘汰的 Persistent workaround，未修改用户手工配置。

### Remaining Unverified Items

无付费模型请求；未验证中转服务是否接受 disabled/configuration_update、实际缓存命中率、推理质量或真实持续 24h。时钟、预算与续期以 TestClock 验证；TUI 使用的服务入口和本地线上请求体已覆盖，未启动交互式 TUI 做人工视觉验收。待独立实现审计及按路径 commit；commit 大小提示需按仓库规则处理。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1（证据核验前） | R7 | yes | No blocking findings（源码）；验证证据待核验 | 无新增 | BLOCK | ses_d72d9fda7ffe32gaemYZK6BU2g |
| 1（最终） | R7 | yes | No blocking findings | 规模提示 | APPROVE | ses_d72d9fda7ffe32gaemYZK6BU2g |
| 2（最终） | R7 | yes | No blocking findings | 无新增 | APPROVE | ses_d72d9fda7ffe32gaemYZK6BU2g |

<details><summary>Implementation 1 · ses_d72d9fda7ffe32gaemYZK6BU2g · 证据核验前原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

暂无新增项。源码审查已覆盖全部变更区域；验证结果的独立核验尚待完成，见发布结论。

## Follow-up

保留计划已有的 Follow-up：普通变体在并发压缩技术消息交接时可能沿用较早选择。这条路径在固定基线中已存在，本次无需扩大修复范围。

## Rejected speculation

- 不要求新增 V2 编排、常驻计时器、失败后降档或另一套压缩算法。
- 不把付费推理质量、实际缓存命中率和真实持续 24 小时作为本次离线验收条件。
- SDK 与实验原生适配器均有实际调用者，属于现有运行时分支。

## Requirement and traceability coverage

审计对象为 **R7** 与固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9` 之间的完整任务 diff，包括两个新增文件。

| 范围 | 源码审查结果 |
|---|---|
| 模型列表 | 自动候选使用实际 API ID 与 SDK 识别，配置覆盖、禁用和继承均有对应路径。见 `packages/opencode/src/provider/transform.ts:840`、`packages/opencode/src/provider/provider.ts:1949`；测试位于 `packages/opencode/test/session/prompt.test.ts:888`。 |
| 上游复用与模板 | 已直接核对固定上游提交的模板、模式指令、预算常量及配置更新规则；本地模板保留共享工具与安全指引的现有注入路径。 |
| 模式启停与时间预算 | 状态由现有 Context Epoch 持久化，预算限根会话，压缩换代保留同任务截止时间。见 `packages/opencode/src/session/context-epoch.ts:160`、`:201`；时钟测试位于 `packages/opencode/test/session/system.test.ts:408`。 |
| 请求协议 | 最终插件选项之后推进状态，冻结初始 effort，并按历史位置发送配置更新。见 `packages/opencode/src/session/llm/request.ts:141`。已核对实际安装的包内 JS/MJS 均包含补丁。 |
| 子任务和辅助请求 | TaskTool、slash subtask、摘要、标题及 Goal continuation 分别有隔离或保留选择的处理；相关测试位于 `packages/opencode/test/tool/task.test.ts:251`、`packages/opencode/test/session/prompt.test.ts:939`、`:959`、`:987`。 |
| 压缩交接及结算 | 已追踪最新独立用户选择、连续 overflow、必需交接窗口，以及 processor 的单次错误发布和账本结算。见 `packages/opencode/src/session/prompt.ts:1819`、`:2369`、`packages/opencode/src/session/processor.ts:1089`。 |
| 改动范围 | 生产范围为 14 个文件，符合用户要求的克制方向；无关 staged 文件保持原状。 |

新增测试断言能区分基线缺失的能力；未发现削弱原测试断言或安全检查的改动。

## Primary-path and fallback verdict

**源码审查通过。**

权威路径保持为：

`TUI variant → Provider → SessionPrompt → Context Epoch → 最终请求选项 → 现有 Responses 编码器`

必需交接超限由 processor 明确失败并结算。未发现新增的失败后替代成功路径、隐式降档或第二套调度机制。

## Code quality verdict

已审查全部 diff hunk，未发现可确认的新增代码质量阻塞项。本轮独立执行的任务范围 `git diff --check` 通过。

`docs/plans/astra-persistent.md:1003` 起记录了测试、三包 typecheck 和 guard 的通过汇总，但目前尚未取得可独立核对的原始执行输出。本轮也尚未获授权执行非 Git shell 命令，因此这些机械验证仍为**待核验**。

## Release verdict

**BLOCK — 验证证据门禁待完成，暂不放行 verified 或 commit。**

源码审查已完成。请提供 §23 中测试、typecheck 和 guard 的原始工具输出可读路径；或授权我只读查询本次会话的执行记录，并在需要时独立复跑对应检查。取得并核对这些结果后，可继续完成本轮发布判定。

</details>

提交规模确认：用户明确选择「允许整体提交 (Recommended)」，授权仅为本次提交写入有理由的 Guard-Allow-Large；其它测试、规则及审计保持执行。

<details><summary>Implementation 1 · ses_d72d9fda7ffe32gaemYZK6BU2g · 完成证据核验后的最终原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

guard 的原始输出为 **16 个文件、0 个错误、1 个非阻断提示**。提示内容是生产 TypeScript 净增 `323/300` 行；后续提交按仓库的大提交规则处理，无需为消除提示扩大代码改动。

## Follow-up

保留计划已有的 Follow-up：普通变体在并发压缩技术消息交接时可能沿用较早选择。固定基线已有这条行为，本次保持原分类。

## Rejected speculation

- 不要求增加 V2 编排、常驻计时器、失败后降档或备用压缩算法。
- 不把付费推理质量、实际缓存命中率、真实持续 24 小时和 TUI 人工视觉验收加入本次约定的离线验收门槛。
- SDK 与实验原生适配器均有实际调用者，属于现有运行时分支。

## Requirement and traceability coverage

审计覆盖原始需求、批准的 **R7**、相对固定基线 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9` 的全部任务变更，以及直接相关的生产者、消费者和测试。

本次重新生成 diff，核对了全部 17 个 tracked 文件的 Git blob 标识，与前次源码审查一致；新增模板也已重新读取。计划仍为 R7，新增内容是审计记录。

| 范围 | 核验结果 |
|---|---|
| I1 模型列表 | 实际 API ID、SDK、自动候选、配置覆盖、禁用和继承路径完整；对应测试见 `packages/opencode/test/session/prompt.test.ts:888`。 |
| I2 上游模板 | 已直接核对固定上游提交；共享工具、安全和工作区指引沿现有路径注入。 |
| I3 模式与预算 | 根会话预算、按步时钟、12 小时续期及压缩后保留截止时间均有生产路径和测试；见 `packages/opencode/src/session/context-epoch.ts:160`、`packages/opencode/test/session/system.test.ts:408`。 |
| I4 请求协议 | 插件后的有效 effort、初始 effort 冻结、有序配置更新及两种编码器均已审查；已核对安装包内 JS/MJS 补丁。 |
| I5 隔离与续接 | TaskTool、slash subtask、标题、摘要、Goal、并发交接和连续 overflow 均有对应处理及验证。 |
| I6 范围与既有行为 | 生产改动保持在 14 个文件内；权限、取消、错误结算及相邻回归已覆盖。 |

新增断言已与基线源码对照，能暴露原有能力缺口；未发现削弱既有测试或安全检查的改动。

## Primary-path and fallback verdict

**通过。**

权威路径保持为：

`TUI variant → Provider → SessionPrompt → Context Epoch → 最终请求选项 → 现有 Responses 编码器`

必需交接超限由 processor 明确失败并统一结算。未发现新增的失败后替代成功路径、隐式降档或第二套调度机制。

## Code quality verdict

**通过。**

已按指定范围，只读查询父会话中匹配命令的原始 `state.output`：

| 验证 | 原始结果 |
|---|---|
| 完整 `prompt.test.ts` | 161 pass、15 skip、0 fail |
| system、native、task、compaction、processor、provider 等 8 个文件 | 937 pass、1 skip、0 fail |
| `llm.test.ts` | 44 pass、0 fail |
| LLM Responses 协议测试 | 64 pass、0 fail |
| guard | 0 errors，1 个非阻断提示 |

合计 **1206 pass、16 skip、0 fail，3849 次断言**。prompt 输出中的 503 对应 `packages/opencode/test/session/prompt.test.ts:3343` 明确设置的 reviewer outage fixture，整份测试最终通过。

此外，本轮已独立重跑 `packages/opencode`、`packages/llm`、`packages/core` 的 `bun typecheck`，三包均通过；任务范围 `git diff --check` 已通过。此前待核验的验证证据门禁现已完成。

## Release verdict

**APPROVE — R7，implementation 第 1 轮，全范围。**

此结论替换此前“验证证据待核验”的临时 `BLOCK`，仅适用于本轮核对的准确实现 diff。可以记录独立实现审计通过并进入既定的按路径提交流程；提交仍由主代理依仓库规则执行。

服务端是否接受 `disabled/configuration_update`、付费推理质量和实际缓存效果，继续保持计划中已明确的未验证范围。

</details>

<details><summary>Implementation 2 · ses_d72d9fda7ffe32gaemYZK6BU2g · 全范围最终原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。最新暂存区 guard 原始输出为 **16 个文件、0 个错误、0 个提示**；规模提示已按本次提交的 `Guard-Allow-Large` 说明处理。

## Follow-up

维持原有分类：普通变体在并发压缩技术消息交接时可能沿用较早选择。固定基线已有这条行为，本轮不扩大修复范围。

## Rejected speculation

- 不要求新增 V2 编排、常驻计时器、备用压缩算法或失败后降档。
- 不将付费推理质量、真实缓存命中率、持续运行 24 小时或 TUI 人工视觉验收加入约定的离线验收门槛。
- 不因格式调整增加新的状态、接口或验证体系。

## Requirement and traceability coverage

本轮覆盖原始需求、批准的 **R7**、全部 19 个任务文件及其直接影响路径，固定基线保持为 `a3d2c61fbf0eba3814c01dc71eb643d558b4d7e9`。

| 范围 | 审计结果 |
|---|---|
| I1 模型列表 | 实际 API ID、SDK 识别、自动候选、配置覆盖、禁用与继承路径保持完整。 |
| I2 上游模板 | 上游模板复用及本地工具、安全、工作区指引的注入路径保持一致。 |
| I3 模式与预算 | 启停、根会话预算、时钟、续期、恢复和压缩换代逻辑保持一致。 |
| I4 请求协议 | 插件后的有效 effort、初始 effort 冻结、有序配置更新及 SDK/native 编码保持一致。 |
| I5 隔离与续接 | TaskTool、slash subtask、标题、摘要、Goal、并发交接及连续 overflow 的处理和断言保持一致。 |
| I6 范围与既有行为 | 生产范围仍为 14 个文件；权限、取消、错误通知及账本结算路径保持一致。 |

**Revision Delta 已独立核验。** 通过 Git blob 对照检查六个变化文件：`compaction.ts`、`llm.ts`、`llm/request.ts` 及三个测试文件。差异仅为参数、对象、数组的换行和相应尾逗号；行为、断言、状态及接口均未改变。计划增加的是验证和审计记录，R7 的行为规格保持不变。

## Primary-path and fallback verdict

**通过。**

权威路径继续保持为：

`TUI variant → Provider → SessionPrompt → Context Epoch → 最终请求选项 → 现有 Responses 编码器`

必需交接超限仍由 processor 明确失败并统一结算。本轮未新增替代成功路径、隐式降档或第二套调度机制。

## Code quality verdict

**通过。**

已只读核对父会话中的最新原始执行输出：

| 检查 | 结果 |
|---|---|
| Astra 与 session context，4 个测试文件 | 35 pass、0 fail、110 次断言 |
| LLM 与 compaction 回归 | 121 pass、1 skip、0 fail、520 次断言 |
| opencode、llm、core 三包 typecheck | 均通过 |
| 完整暂存区 guard | 0 errors、0 warnings |

本轮独立执行的完整任务范围 `git diff --check` 通过。上轮已核验的完整回归结果继续适用：本轮差异已证实为纯格式调整，且相关测试已重新通过。

## Release verdict

**APPROVE — R7，实现审计第 2/3 轮，全范围。**

批准仅适用于本轮核对的准确任务 diff。主代理可记录本轮结果，并按既定流程仅提交本任务路径；工作区中原有的无关暂存文件继续保留。

服务端对 `disabled/configuration_update` 的实际接受情况、付费推理质量和缓存效果，仍属于计划中明确列出的未验证范围。

</details>
