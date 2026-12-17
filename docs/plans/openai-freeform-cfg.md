# Canonical Implementation Plan: OpenAI Responses Freeform 与 CFG

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 当前对话原文（§1）及本次 GOAL 合同（docs/guides/workflow.md，终态 verified-implementation-and-commit）
>
> Implementation allowed: no further material changes
>
> Last updated: 2026-12-18

唯一实施合同，固定 R1 基线 09b5e6ee559e0f8a228805d842bb50fff666d44b。路径相对仓库根目录。

## 1. Verbatim Requirement

> OK 下面你来完整进行相应的CFG 的完整检查 ，其中Input Blocks相关内容我已经让另外一个Agent去进行负责了。看看大概在现有架构上如何以更为精准的架构和合理的兼容性（以后的部分工具都能泛化的接受到收益而无需过多声明）
>
> 然后同时我希望的是这样，就是比如说像是 prompts，或者说一些接口、模式、类型、形式，你可以去结合着上游，因为按照我的理解，OpenCode 的上游，它是经过了反复多轮改版，像是 Codex，或者说 OpenCode 的上游 upstream 最新版本，它已经经过大量的工程验证了。我们如果要去接入的话，我们尽量避免把各种内容自己去实现一套架构，应该去适当地去贴合他们以及我们的实际的 schema 的内容去进行一个调整。比如说他们的 prompt叙述力度或者怎么怎么样。这样的话就能够更加有效以及清晰地去进行下一个处理。要不然的话，你如果完全自己去实现，或者完全自己去实现一套路径接口，我认为你可能实现的最终会发现你实现的内容可能存在各种各样的一些 bug 的内容。当然上游的架构可能与我们不一样，但是我的意思是说你可以去适当借鉴以及参考，或者说部分内容都可以直接去抄，就是不要造轮子，直接去抄原生代码这种逻辑。你可以再看下一个情况。
>
> OK，你下面可以去进行相应的调整以及实现。然后同时请注意一点，我希望你的调整保持精准，不要去过度地进行各种那一些侵入性的、破坏性的一些修改以及调整。然后预计新增的话呢，我是这样想的，生产代码的调整的数量呢，我希望说你的修改的，或者说你说错了，你新增的行数呢，尽量避免去超过一千行。然后你的修改量呢，尽量避免超过一千，就是生产代码的修改量避免超过一千六百行。同时测试代码的修改量呢也避免超过一千六百行。现在文件数呢，我认为生产代码应当克制地保持在大概二十个文件以内。然后测试代码呢，就是刚刚生产测试代码呢尽量保持在十二个文件以内的相应的调整。然后重叠不重叠倒没有关系，最后反正只要你的 hunk 能分开，或者说即便分不开，应该也能清楚地行动，所以你不需要去 care 到另外一个 agent 的操作，所以请注意这点，不需要把你的精力放在一些关心与我们任务之外的一些事情上。然后下面你可以进行一下实现。你可以去按照 workflow 进行。
>
> 请注意一点，我的理解是这样的，尽管上游可能提出这个东西就发了一个 commit，或者几个别的 commit，但是它后面可能有陆陆续续的有一些调整。所以我希望，或者说我建议是说，你可以适地，针对于一些具体的一些情况，你也可以去结合当前现有的上游的最新版的一个文件，或者说最新版的这些源码文件进行分析即可。

目标终态：verified-implementation-and-commit。

## 2. Explicit Non-Goals

F1 通用 Freeform / CFG，按仓库与上游调查选定的 Execute、apply_patch 与两条本地 Responses 路径落地。F2 通用兼容与历史，F3 上游同形、克制及交付。Input Blocks 由另一个 Agent 负责，正文按原文传递。无解释器改写、V2 新工具、权限/插件 API、数据库、HttpApi、SDK 补丁、Chat custom 协议或全量目录升级。Chat 保持 JSON。无业务数据或远程模型调用。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| AGENTS.md、packages/opencode/{AGENTS.md,test/AGENTS.md,src/session/llm/AGENTS.md} | 包内 bun test/typecheck，V1 选择运行时，适配层不持有 Session 权限；测试使用夹具 |
| packages/llm/AGENTS.md、CONTEXT.md:48,67,135-137 | 协议负责 wire；只重放兼容 Native Continuation Metadata；每轮一个请求；Effect Schema |
| docs/adr/README.md、0001 | 唯一 ADR 涉及分诊，无协议约束。无 GLOSSARY.md |
| .opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md、docs/guides/workflow.md | 按用户合同独立双审，先批准后 TDD，轮次上限 6/3，连续调用失败最多3次；仅核准变更可提交 |

## 4. Files and Evidence Read

下文 O=packages/opencode/src，L=packages/llm/src，C=packages/core/src，T/P/K 分别为 packages/{opencode,llm,core}/test。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| O/tool/{code-mode,apply_patch,tool,registry}.ts，O/patch/index.ts，O/session/{tools,processor,message-v2}.ts | 原始 decoder、插件覆盖、子工具、参数对象与历史投影 | observed |
| O/session/llm.ts、O/session/llm/{request,ai-sdk,native-runtime,native-request}.ts、O/effect/runtime-flags.ts | 最终工具集、两条 stream 与执行时序 | observed |
| O/provider/{provider,alias,transform}.ts、O/plugin/openai/{codex,ws,ws-pool}.ts、C/{provider,models-dev}.ts、C/v1/config/{config,provider,migrate}.ts | 模型配置、SDK 和 native 路由、URL、store、OAuth/WS | observed |
| L/{index,tool,tool-runtime}.ts、L/schema/{ids,options,messages,index}.ts、L/route/{protocol,client}.ts、L/protocols/{openai-responses,openai-chat,shared,utils/tool-stream}.ts、C/util/token.ts | native schema、流结算和计量 | observed |
| C/tool/builtins.ts、O 与 L 所属 package.json、根 package.json、已安装 @ai-sdk/openai/dist/index.mjs:2428,3329,4077,5141,6354 | V2 未注册 Execute；V1 SDK 3.0.88、ai 6.0.168 | observed |
| T/session/{tools,llm,llm-native,execute,message-v2}.test.ts、T/tool/{apply_patch,registry}.test.ts、P/provider/openai-responses.test.ts、K/util-token.test.ts，effect-smol Schema.ts | 既有行为入口、HTTP/WS fixture、Codec 约束 | reachable |
| anomalyco/opencode upstream/dev e5d6b2769452a1043975da2828190c829e465f56 的 packages/schema/src/tool.ts, ai/src/{schema/tools,protocols/openai-freeform,protocols/open-responses}.ts, ai/test/{openai-freeform,provider/freeform-tools}.test.ts, core/src/{codemode/tool.ts,tool/patch-grammar.txt,tool/plugin/patch.ts} | 按当前文件移植而非最初提交。首行顺序/格式、最终输入优先、重放、能力缺省及格式变化 | contracted |
| models.opencode.ai 的 /api.json 与 /experimental/v2.0/api.json?type=chat,decision,image,video,realtime,embedding,transcription,speech&include=openai-codex,openai-chatgpt；Kimi 与 DeepSeek 官方 Responses 文档 | 本地旧表没有 freeform；新表 OpenAI Responses 34 个、订阅 9 个；两家仅限特定 patch custom | observed |

## 5. Current Behavior

Tool.define → registry.tools（插件可改展示字段）→ SessionTools.resolve 按权限筛选，独立生成脚本目录、直接工具和闭包 → processor 包装 execute → request.prepare 再过滤、strict:false → SDK streamText/wrapLanguageModel 或 experimentalNativeLlm 的 nativeTools/toDefinitions/LLMClient。现有 SDK 工具是 function。native 只编码 function。session 可能先执行后收到 tool-call，processor:723 非对象包装 value，message-v2:787/825 保存调用对象、过滤嵌套工具、同模型保留 providerMeta。不能在这里才修字符串。WS 转发原帧，native HTTP/WS 共用 protocol。无新增调度、后台流或取消所有权。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 注册工具、hook 后 schema、权限禁用和同名覆盖 | V1 registry | 原 decoder 独立 | tools→prepared | 声明和请求 | reachable |
| 可选 text/lark/regex、代理、旧模型 | catalog/config/auth | 有 npm、api.id、URL，旧表无自由文本标记；C/v1/config/provider-options.ts:53、C/config/plugin/provider.ts:218、K/config/provider.test.ts 显示 V2 显式及延迟配置汇合到同一下沉过程 | LLM.run | V1 模型选择 | observed |
| header + 正文、无 header、错误 JSON、并发分片、终态 | provider | SDK 终态为 JSON 引用字符串，需 completed 状态；native 原文支持有/无 status、仅 done，成功 response.completed 结算仍打开或仅 output 中交付的 custom，按 item 去重；内容不可信 | SDK middleware 或协议 step | OpenAIFreeform | observed |
| 历史、切模型、禁用、修改参数、旧 ID | Session History | O/session/prompt.ts:2293 插件可改历史参数，同源 metadata 可用，stateless 已去 ID | 两协议的请求构造 | protocol | reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 只有主动声明、可表达且获准广告的工具可改变编码，原参数验证、审批与执行保持 | F1，tools:621-666 | execute.test.ts，新增 A |
| I2 | 真实支持的 Responses 才发 custom；模型可关闭或选择格式；其余保持 JSON | F2、§4 | llm*.test.ts，新增 B |
| I3 | 原始正文及其他参数无损；文法与提示由最终 schema 派生；非法头不执行 | F1/F3、上游 | 新增 C |
| I4 | SDK/native 流和本地调用都得到规范对象，混合调用互不串号，错误不降级重试 | F1/F2 | llm-native.test.ts，新增 D/E |
| I5 | 历史按本轮格式一致回放，匹配 call_id，变更格式去除不兼容 ID，统计归类正确 | F2、CONTEXT.md | message-v2、util-token，新增 D/E/F |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1/3 | 定义只携带 JSON schema，无法表达原文 | Tool.Def、ToolDefinition | 两个原生声明、registry 显式构造丢扩展 |
| I2 | 旧目录与模型选择无格式信号 | V1 模型到 LLM 的适配 | §18 目录比对 |
| I4/5 | SDK 需 provider tool 且返回字符串；native schemas/step 只有 function | SDK v3 middleware、Responses protocol | §18 控制组；传播到 processor/重放及 token 可观察 |

这是新增能力。根因在入口声明与协议编码，而非 JS 解释器。无旧修复需回滚。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why here | Why not elsewhere |
| --- | --- | --- | --- | --- |
| 工具意图 | 原生 Tool.Def | 选择正文和格式 | 懂语义与文法 | 不靠工具名猜 |
| 路由 | V1 llm | 当前 model/provider/auth + SDK 决定支持范围 | 请求已选中 | L 无目录依赖 |
| 字段/文法/提示/编解码 | L 的 OpenAIFreeform | 对象↔原文、头和 metadata | 两适配器共享 | 业务工具无需拼装 |
| 运输前后的协议形态 | SDK 中间件、native Responses | model I/O 到标准事件 | SDK 与 native API 不同 | WS 不解业务语法 |

## 10. Single Approved Primary-Path Design

1. 沿用上游 Freeform union（text、regex+pattern、lark+grammar，field 可选），把它从 Tool.Def 经 registry 和最终 direct AI tool 携带（结构化额外属性，随 spread，读取用 Schema，不向 JSON Schema/请求泄漏）。只在 Execute 声明 text/field=code，patch 声明 lark 和适配本地的上游文法：更新正文的每组变更先有 @@ 上下文才允许 change_line，允许纯 Move to 或 Move 加变更，不允许无移动的空更新。脚本内 catalog、工具选择、权限和原始 decoder 不动。同名替换未声明者不继承；按 hook 后实际广告的 schema 解析。无其他参数时才自动识别唯一必填字符串。涉及多字段必须明确 field 且为必填 string。
2. V1 使用已有 provider.<id>.models.<id>.options.freeform 作为可选格式数组（[] 关闭，非法值不启用），从模型 options 中分离，避免传给 OpenAI body。共享 V1 配置也经 V2 即时/延迟 OpenAI lowerer，C/v1/config/provider-options.ts openai.request 在构建请求 body 时同样排除此内部字段，保留其余既有转换。只适用 @ai-sdk/openai 的 Responses，SDK 取 language.provider 的 .responses；native 取实际选中协议。默认只给官方 OpenAI provider、官方 baseURL（非空 options.baseURL 优先，否则 model.api.url）与核实过的 api.id，OAuth Codex 用订阅名单；按 §4 目录当前 Responses 明确支持列表精确匹配，无宽泛模型正则。无显式能力的代理/别名、Chat、DeepSeek、Kimi、未知仍为原生 JSON。可按模型显式允许兼容的 Responses 代理。没有额外网络获取。L.ModelCompatibility 可选格式，L.ToolDefinition 可选 freeform，V1 native 构造最终广告时传入；其它调用者保持缺省。
3. 从 §4 当前上游移植 freeformField、resolve、lineGrammar、valueRule、describe、grammar、parse、toRaw 及 metadata 契约；用本地 Effect Schema 和 ProviderShared。只在生效时加原始代码提示、动态参数示例与说明；Execute 使用本地 environmentID、timeout、无 background。按上游文法支持首行 // @options: 加 JSON 对象，额外字段可乱序；text-only 也能传参数头。不能表示的额外参数继续原合同。只读首行（有换行且有 options），正文覆盖同名键；非法头按错误拒绝，不执行正文。原文不解析 Input Blocks，不去 trim；模型调用流分片转 JSON 参数片段，终态以 provider 给出的最终值为准（头剥离只在终态），保存兼容 header 与 custom 标记。保留原始 call_id，已有 header 的语义没变才原样回放；无正文的旧失败输入按上游 JSON 文字表达。已隐藏工具按当前 JSON 调用/结果配对。stateless 沿用去 ID；SDK store:true 对本地 custom 本轮或上轮为 custom 的 tool-call 均移除历史投影 itemId，既防错型又防 item_reference 覆盖插件已改的当前正文/选项，不影响 call_id、其他工具、reasoning 或持久记录。native 本就回放显式调用，不复用工具 ID。业务 validation 仍为权威。
4. SDK 在现有 transformParams 中、ProviderTransform 后、onRequestPrepared 前将最终参与的 function 定义降成 openai.custom 对应 LanguageModelV3 provider 工具，投影历史（不改持久对象）；原始 SDK tools/execute 仍是 JSON。wrapStream 对相同请求的已选工具按 call id 转换增量、终态、providerMetadata，再进入 SDK 校验和执行；保持已有取消与流背压。工具选择和 Custom 输出由已装 SDK 实现；无需补丁、网络代理或重复处理 SSE。native 在同一协议 body/stream.initial 用同一解析规则，扩充 custom schema、named choice、历史配对、added/delta/output_item.done 与 finish。复用 ToolStream 按 item id 累积、结束和原有 JSON 解析；native 的 response.completed（不含错误/中断）按上游 open-responses.ts:1511-1520 结算未终止 custom、output 仅交付的 custom，已由 done 完成的不能重发；最终文本存在时优先，无最终文本时用累积分片，按原生工具事件非 hosted 进入 dispatch。未知或不合法的 custom 不制造可执行参数。两侧沿用现有失败通道，未终结的流不触发工具。计量只扩充原工具桶的类型识别。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 格式协商→两种 runtime 的同一合同 | proposed | primary-contract branch | yes | 约85% | implement |
| 预选 JSON、非目标工具、旧历史、已有 native gate/invalid | current | pass-through / existing compatibility | 仅按既有规则 | 约10% | preserve |
| 非法输入/流错误 | proposed | diagnostic | no | 约5% | 走原失败通道 |
| 失败后换 JSON 再发、改解释器或重放执行 | proposed | forbidden fallback | no | 0 | reject |

## 12. Workaround Deletion and Replacement

无现存 custom workaround。保留 function 编码作为独立支持域，拒绝 fetch 层 body 二次改写或另一套工具执行器。

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| F1/I1 | 工具→广告 | A | 注册、过滤、覆盖 |
| F2/I2 | model→协议 | B | 官方、OAuth、关闭、代理、兼容路由 |
| F1/F3/I3 | schema→wire→object | C | 固定文法/原文/错误 |
| F1/F2/I4/I5 | request→stream→replay | D/E/F | 双 runtime、回放、计量 |
| F3 | 上游比对及预算 | 全部 | §18/19 |

## 14. Reverse Traceability

| Concept | Requirement | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| A 声明和 Patch 文法 | I1 | tool.definition 可改变展示形态 | 仅 schema 不表达意图 |
| B 格式、显式开关、共用配置到请求体隔离与官方精确集合 | I2 | §4 旧表、SDK Chat 丢工具 | toolcall 布尔值无法判定；既有 snake 保留内部字段 |
| C 首行规则、字段校验、提示、增量及 metadata 编解码 | I3/4/5 | 上游测试及 §18 | SDK 只传单字符串 |
| D wire 投影及流转换 | I4/5 | SDK 真实离线探针 | 只改 execute 无法同步事件 |
| E 声明传递、native body、按项解析和重放 | I4/5 | native 控制组 | 只有 function 路径 |
| F 计量 | I5 | C/util/token:192 | custom 将归错桶 |

## 15. File-Level Change Plan

| File | Add / modify | Responsibility | Expected line delta |
| --- | --- | --- | --- |
| A O/tool/{tool,registry,code-mode,apply_patch}.ts、O/session/tools.ts | M | 声明透传和两处使用 | +20 |
| A O/tool/patch-grammar.txt | A | 上游文法 | +19 |
| B O/session/llm/{request,native-request}.ts、L/schema/options.ts | M | 分离模型选项、传递实际能力 | +25 |
| B C/v1/config/provider-options.ts、K/config/provider.test.ts | M | OpenAI 配置隔离及即时/延迟配置到最终 body 验证 | +1/+60 |
| B/D O/session/llm/freeform.ts | A | 选路、SDK adapter | +170 |
| C L/schema/messages.ts、L/index.ts | M | 声明类型、共享入口 | +30 |
| C L/protocols/openai-freeform.ts | A | 上游共享编解码、CFG 与提示 | +230 |
| D O/session/llm.ts | M | request/流接入 | +20 |
| E O/session/llm/native-runtime.ts、L/protocols/openai-responses.ts | M | 广告、双运输协议流和历史 | +155 |
| F C/util/token.ts | M | 类型归类 | +3 |
| T/session/{tools,llm,llm-native}.test.ts、T/tool/registry.test.ts | M | A/B/D/E 实际服务/选择与声明 | +330 |
| P/provider/openai-freeform.test.ts | A | C 上游行为对照 | +215 |
| P/provider/openai-responses.test.ts、K/util-token.test.ts | M | E/F 协议与计量 | +200 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline fails | Minimal green | Regression protected |
| --- | --- | --- | --- | --- |
| C | 公开 Freeform resolve→grammar/description→parse/toRaw；上游固定首行、CRLF、顺序、枚举、必填、regex、text/grammar 组合与不可用域 | 缺编解码 | 按增量移植示例与实现 | 头变更不复用旧值、非法输入失败 |
| A | LLGuidance 校验更新头与移动并交叉对照 Patch.parsePatch；真实注册表、SessionTools 导出 opt-in，普通/过滤/同名工具对照 | 声明缺失 | 原定义透传 | 不改变闭包及脚本目录 |
| B/D | K 共享配置到 OpenAI 最终请求，原本透传 freeform；V1 LLM stream 和真实 SDK 对离线 HTTP fixture 的请求/回放，模型、头、混合调用与错误 | 仅 function，custom 无对象 | 选择器、middleware | store:true 已变更正文/头不被旧引用替代、隐藏/换格式、原始参数、ID、失败不执行 |
| E | LLMClient.prepare、stream 和 V1 native，HTTP/WS，交错事件、最终值、错误、输出、finish | custom 无事件 | 协议投影/结算 | 保留 function、hosted、取消、权限与配对 |
| F | Token 公开分类 | custom 未归类 | 扩充识别 | 正确计量 |

每次一个对外行为，先红再绿。兼容对照与新增能力同一行为用例，不新增只能捕获中间版本的断言。既有集成回归覆盖取消和权限，无权威 live 服务端判定，不能以夹具声称在线成功。

## 17. Comments

仅解释首行重放、SDK 输入的编码差异和固定能力来源等不明显约束，中文。

## 18. Verification

计划阶段：git rev-parse HEAD、git ls-remote upstream refs/heads/dev，按 SHA 从 raw.githubusercontent.com 核对 §4 文件。最新 Freeform、文法与单测和此前 297acbc9 同文。对上述两个目录 fetch 取 api.responses.capabilities.tools.freeform，按 API id 而非品牌。packages/opencode 下 bun -e 用 ToolJsonSchema.fromTool 和 Parameters 得 code 必填、timeout integer exclusiveMinimum 0、environmentID 可选。createOpenAI 注入离线 fetch → streamText 两轮 added/delta/output_item.done(status completed) 夹具，裸 SDK 得字符串；中间件实验恢复 code、environmentID=env_old、timeout=5000、patchText，store:false 回放两种 raw 和两个 custom_tool_call_output。Chat 发同样 provider tool 得 unsupported。packages/llm 下 bun -e 对 protocol.stream.initial/step 同一 added/done：function 输出 step-start、tool-input-start/end、tool-call；custom 两帧均 []。新增功能的可复现门禁由以下测试固化。

| Command | Working directory | Evidence |
| --- | --- | --- |
| bun test test/provider/openai-freeform.test.ts test/provider/openai-responses.test.ts test/provider/openai-chat.test.ts | packages/llm | C/E 与 JSON 对照 |
| bun test test/session/tools.test.ts test/session/llm.test.ts test/session/llm-native.test.ts test/tool/registry.test.ts | packages/opencode | A/B/D/E |
| bun test test/session/execute.test.ts test/tool/apply_patch.test.ts test/session/message-v2.test.ts test/plugin/openai-ws.test.ts | packages/opencode | 权限、执行、历史与透传 |
| bun test test/util-token.test.ts test/config/provider.test.ts | packages/core | F、B |
| bun typecheck | 上述三个包分别 | 类型 |
| git diff --check、git diff --numstat（目标路径及新增文件） | 根目录 | diff、预算 |

隔离验证：packages/opencode 下 bun -e 复现 store:true 带 ctc_1 返回 item_reference，去 ID 后发当前 input；ConfigProviderOptionsV1.get("@ai-sdk/openai").request({freeform:[]}) 在基线透传字段。Patch.parsePatch 解析 -old/+new 无 @@ 为零 chunks，加 @@ 得正确 old/new。根目录 python -c 在 D:/Temp/opencode/cfg-09b5e6ee559 的 llguidance 1.10.1 字节 tokenizer + LLMatcher.grammar_from_lark 验证 §10 适配文法：无 @@ 39/62 字节拒绝，有 @@、纯移动、带上下文 EOF 均接受。实施后同法核对实际文法和执行解析行为，无仓库依赖。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added / modified / deleted | 4 / 22 / 0，另方案 | 18生产、8测试 |
| Production lines | 约 +673/-70；目标新增≤1000、总变更≤1600、文件≤20 | §15 |
| Test lines | 约+805，总变更≤1600、文件≤12 | §16 |
| Generated | 0 | 不改 HttpApi、依赖或持久 schema |

## 20. Real Risks and Open Decisions

SDK 仍受其 completed 要求限制，不在运输层补造事件。旧模型表需要维护已证实的官方 ID。非兼容终端显式强开可能被拒，正常暴露错误。实际供应商文法编译与计费不由本地夹具证明。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| F-01 Core V2 已有 `apply_patch` 工具仍保持 JSON | C/tool/builtins.ts:38 | V2 独立工具定义使用 JSON | plan 1 |

### Rejected Speculation

不把所有 OpenAI-compatible 或自称 GPT 的代理视为支持 custom；不为 Chat 另写 SDK；无需 WS、DB、沙箱的第二套解析。

## 21. Audit Contract

按 policy 独立复核原始需求、完整基线到目标、每个实际改动和可达后果，按 Re-audit Rounds 复审。遗漏必要工作或实施超出批准范围则 BLOCK。每轮最多一次原样记录，按 workflow 限制审计轮次和调用重试；不自行放行。仅精确 revision 获得 No blocking findings + APPROVE 后行政授权，独立实现审计同样条件通过且验证完成后方可 verified；核对工作区并仅提交目标路径。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | 2/4/6/10/14–20 | B-01 使用当前正文；B-02 隔离配置；B-03 收窄更新文法；N-01/02 记录支持域及范围来源 | I2/I3/I5 细化；加入 C/v1/config/provider-options.ts、K/config/provider.test.ts 及 native 完成事件兼容 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02、B-03 | N-01、N-02、F-01 | BLOCK | ses_d7b25b437ffeDXrZi2OLF7QwyF |
| 2 | R2 | yes | No blocking findings | N-03、F-01 | APPROVE | ses_d7b25b437ffeDXrZi2OLF7QwyF |

Invocation reference: ses_d7b25b437ffeDXrZi2OLF7QwyF

~~~~text
## Blocking findings

### B-01 `store:true` 时，SDK 会用旧调用引用覆盖已经改写的 custom 输入

- **Violated invariant:** I3、I5。历史投影应保留本轮实际参数，参数变化后重新生成相应的原文。
- **Evidence class:** reachable
- **Producer and execution path:** 同一模型成功完成 custom 调用，下一轮 `experimental.chat.messages.transform` 改写历史调用的 `code`、`timeout` 或 `environmentID`，保留原有 provider metadata。历史投影进入 SDK middleware，随后由 OpenAI SDK 序列化。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:2181-2186,2291-2298,2338-2341` 允许插件改写历史并重新转换；`packages/opencode/src/session/message-v2.ts:821-829` 同时传递当前输入和原调用 metadata；`packages/opencode/src/provider/transform.ts:558-572` 在 `store:true` 保留 itemId；`packages/opencode/node_modules/@ai-sdk/openai/dist/index.mjs:3232,3272-3276,3329-3337` 对有 ID 的 custom 调用优先发送 `item_reference`，直接跳过原文编码。
- **Canonical-plan evidence:** §6 历史修改参数；§10.3、§10.4 仅在 custom 身份变化时清理不兼容 ID，参数变更集中在 `toRaw`；§16 C、D；§18 SDK 实验使用 `store:false`。
- **Responsibility owner:** V1 SDK 历史投影适配器。
- **Concrete behavioral consequence:** 即使 `toRaw` 正确生成了新的参数头和正文，最终请求仍引用旧输入；当历史投影已经改变时，模型看到的调用与本轮实际投影不一致。
- **Pre-R1 baseline behavior on the same path:** 普通本地 function 不满足 SDK 的 `isProviderDefinedToolCall`，`store:true` 下仍通过 `serializeToolCallArguments2(part.input)` 发送当前参数。切换为 custom 后新增旧引用优先的行为。
- **Minimal correction direction:** 在 SDK 历史投影这一处保证本地 custom 调用使用当前输入，避免旧 item 引用遮蔽它，并通过真实 SDK 的 `store:true` 请求体验证同类型调用参数改写后的结果，优先采用无需新增持久状态的方案。

### B-02 新增模型能力选项会经共享配置路径进入 V2 OpenAI 请求正文

- **Violated invariant:** I2；`CONTEXT.md:136-137` 的模型能力、协议选项和兼容正文分离约束。
- **Evidence class:** reachable
- **Producer and execution path:** 用户按方案设置 `provider.openai.models.<id>.options.freeform`，同一份配置还会由 Core 的 V1 配置读取与转换路径消费。显式 npm 时直接转换，继承 npm 时在 Catalog 确定 API 后转换，两条路径最终都进入 OpenAI 的 request body。
- **Source evidence:** `packages/core/src/config.ts:170-171`；`packages/core/src/v1/config/migrate.ts:217-228,273-275`；`packages/core/src/v1/config/provider-options.ts:53-68,185-192` 的 `snake(options)` 保留 `freeform`；`packages/core/src/config/plugin/provider.ts:218-236` 处理延期转换；`packages/core/src/session/runner/model.ts:134-155,222-226` 将剩余字段交给 `http.body`；`packages/llm/src/route/transport/http.ts:132-146` 将其合入实际请求。
- **Canonical-plan evidence:** §10.2 明确承诺模型能力选项与 OpenAI body 分离；§15 B 仅修改 V1 请求适配和 LLM schema；§16、§18 缺少共享配置消费者的验证。
- **Responsibility owner:** 模型能力配置的摄取与协议选项分离边界。
- **Concrete behavioral consequence:** 用户使用新声明的开关，包括 `freeform: []` 关闭功能时，Core 的 Responses 请求仍会携带内部 `freeform` 字段。该字段超出了 Responses 请求合同，破坏同配置在两个运行时中的兼容性。
- **Pre-R1 baseline behavior on the same path:** 基线将未知模型选项作为兼容正文透传，尚未把 `freeform` 定义为本地能力控制项。R1 首次赋予该字段本地控制语义并推荐用户配置，却只在其中一个消费者分离它。
- **Minimal correction direction:** 重新评估能力开关的承载位置，使其在所有实际消费同一声明的入口都与供应商正文隔离，并用共享配置到最终请求的行为测试证明；无需为此扩展 V2 工具执行范围。

### B-03 上游 Patch 文法允许生成本地解析器静默丢弃的更新内容

- **Violated invariant:** F1、F3、I3。用户要求 CFG 适配本地实际 schema 和工具行为。
- **Evidence class:** reachable
- **Producer and execution path:** 模型依据拟直接移植的 Lark 文法产生 `*** Update File: a.txt` 后直接跟 `-old`、`+new` 的更新块。custom 解码将完整 `patchText` 交给现有工具，V1 解析器跳过不以 `@@` 开始的行。
- **Source evidence:** 上游 `e5d6b276` 的 `packages/core/src/tool/patch-grammar.txt:8,14-16` 允许 `change_line` 先于任意 `change_context`；本地 `packages/opencode/src/patch/index.ts:107-158,231-238` 仅在 `@@` 分支收集更新行，其他行递增索引跳过；`packages/opencode/src/tool/apply_patch.ts:99-119,303-315,373,455` 继续构造并执行更新，形成成功回执；`packages/core/src/patch.ts:135-153,180-189` 对空 chunks 不产生目标替换。
- **Canonical-plan evidence:** §10.1 直接采用上游文法；§15 A；§16 C；§18 仅验证 SDK 还原 `patchText`，未验证该文法与本地更新块解析合同的交集。
- **Responsibility owner:** `apply_patch` 的 CFG 声明及其本地适配。
- **Concrete behavioral consequence:** 新提供的约束文法把以下输入认定为可生成的有效更新，实际替换却不会发生：

  ```text
  *** Begin Patch
  *** Update File: a.txt
  -old
  +new
  *** End Patch
  ```

  在权限通过、目标文件存在时，工具仍可报告更新成功。
- **Pre-R1 baseline behavior on the same path:** 旧 JSON 工具接收同样的手写文本时也存在宽松解析；基线尚未提供将这种更新明确列入允许生成范围的 CFG。此次阻塞针对新增文法与现有执行合同不匹配，旧解析器本身的全面修复不在本次要求内。
- **Minimal correction direction:** 在移植文法时按本地更新块要求约束含实际改动的分支，并验证广告文法和真实 Patch 消费行为的一致性，保留已有合法的移动等操作，不新增解析器。

## Non-blocking findings

### N-01 SDK 与 native 的流式支持域应分别记录

安装版 `@ai-sdk/openai/dist/index.mjs:4072-4077,4365-4368,6354-6374` 要求 custom `output_item.done` 带 `status:"completed"` 才产生规范工具事件。上游 `packages/ai/test/provider/freeform-tools.test.ts:158-179,201-216,429-439` 还覆盖省略 status、仅 done、仅 completed 收尾的输入。

§18 已明确 SDK 实验使用 completed 状态。建议在 §6、§20 分别记录 SDK 实际保证和 native 计划支持的事件域，避免将 native 的兼容性结论扩展到 SDK 已经丢弃的帧。保留现有 SDK 边界即可。

### N-02 方案中的范围来源表述应准确

§2 的“按对话确认的 Execute、apply_patch 与两条本地 Responses 路径”超出了 §1 所引原文的明确表述。可将其记录为基于仓库和上游调查得出的实施范围。该记录修正不改变所选工具的合理性。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 工具仍保持 JSON

`packages/core/src/tool/builtins.ts:38` 已注册 `ApplyPatchTool`，`packages/core/src/tool/apply-patch.ts:22-26,121-124` 有独立输入合同，`packages/core/src/session/runner/llm.ts:216,393-416,511` 使用独立的工具物化和请求路径。基线在该入口使用 JSON，R1 拟维持原行为。

V2 已注册的工具是否也应主动声明 Freeform，可独立决定；本轮无需为此迁移 V2 工具体系。共享配置泄漏问题仍按 B-02 处理。

## Rejected speculation

- 不要求所有 OpenAI-compatible 代理凭型号自动启用 custom；模型目录和实际协议能力足以支持保守选择。
- 不要求为 Chat、SDK 未提供的原始事件或 WebSocket 另建解析路径。
- 不要求再次实现原业务 decoder、权限检查、执行器或 Input Blocks 解释。
- 仅凭潜在性能开销、预计文件数量或未来工具需求，不要求新增缓存、注册中心或抽象层。

## Requirement and traceability coverage

本轮以 `09b5e6ee559e0f8a228805d842bb50fff666d44b` 为固定基线，覆盖 `docs/plans/openai-freeform-cfg.md` R1 全部设计、拟改区域与直接生产消费链。

| 范围 | 审计结论 |
|---|---|
| F1/I1 声明、权限筛选、同名覆盖、原 decoder | `Tool.Def → registry → SessionTools → request.prepare` 路径可承载，原执行权限边界可保留 |
| F2/I2 能力协商、官方模型和代理 | 当前上游目录支持按能力和 API ID 选择；共享配置消费者缺口见 B-02 |
| F1/F3/I3 通用首行、参数、提示、文法 | 上游共享编解码路径适用；Patch 文法与本地执行合同存在 B-03 |
| I4 SDK/native 流与执行 | SDK 在执行前转换、native 在协议状态机结算的归属正确；支持域记录见 N-01 |
| I5 历史、调用配对和计量 | `call_id`、当前格式回放和计量归类有明确入口；SDK 保存模式缺口见 B-01 |
| 克制修改与验证 | 预计 17 个生产文件、7 个测试文件，预算符合原文目标；新增能力可通过现有 HTTP、WS、Session 夹具建立基线敏感测试 |

复核上游共享 Freeform 编解码、Patch 文法和 provider 测试，并比对现行模型目录。原生声明、共享编解码、协议适配和计量均有实际需求来源。B-01 至 B-03 需要补齐相应设计、行为验证和文件映射。

## Primary-path and fallback verdict

工具主动声明、模型能力协商、共享编解码、协议各自投影的整体方向可保留。JSON 预选分支有明确已有消费者，原生 runtime gate 也有既有兼容合同。方案没有提出失败后换协议重发或第二套执行器。

当前主要缺口位于 SDK 历史投影、配置语义分离和 Patch 文法三个直接责任边界。应在各自入口修正，避免下游补偿。

## Release verdict

**BLOCK — R1，plan audit，第 1 轮，full scope。**

Blocking findings: B-01、B-02、B-03。

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，记录 Revision Delta 后进行下一轮完整审计。
~~~~

Invocation reference: ses_d7b25b437ffeDXrZi2OLF7QwyF

~~~~text
## Blocking findings

No blocking findings.

## Non-blocking findings

### N-03 原生完成事件的兼容范围比上游实现稍宽

`docs/plans/openai-freeform-cfg.md:69,106` 将仅通过 `response.completed.response.output` 交付的 custom 调用纳入完成结算。

上游 `e5d6b276` 的 `packages/ai/src/protocols/open-responses.ts:1500-1525` 对工具调用只补齐已有 pending 项；`packages/ai/test/provider/freeform-tools.test.ts:429-439` 也使用 added、delta、completed 的组合。

OpenAI 的 `ResponseCompletedEvent.response` 和 `Response.output` 合同允许终态携带完整 custom 调用。本地 `packages/llm/src/protocols/openai-responses.ts:220-230` 可以承载这一输入。因此 R2 的扩展有协议依据，属于同一原生结算路径。记录时应将仅 output 交付明确归为本地兼容适配，避免误述为上游直接移植的行为。该记录修正不影响放行。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 工具仍保持 JSON

沿用第一轮分类。`packages/core/src/tool/builtins.ts:38` 和 `packages/core/src/session/runner/llm.ts:393-416` 使用独立的工具注册与请求物化路径。R2 保持该入口的既有行为，已在方案 §20 记录。无需在本次实施中扩展 V2 工具协议。

## Rejected speculation

- 不要求为安装版 SDK 已过滤的事件额外实现 SSE 解码器。
- 不要求对所有 OpenAI-compatible 服务自动开启 custom。
- 不要求复制业务 decoder、权限判断、Input Blocks 解析或工具执行器。
- 不要求为已经存在的 Patch 解析器其他宽松行为扩大本次修复范围。
- 当前并行工作的 `code-mode.ts` 修改位于实际程序准备和执行区域，尚未改变本方案引用的参数定义及工具声明边界。

## Requirement and traceability coverage

本轮对 `docs/plans/openai-freeform-cfg.md` **R2** 进行完整范围复审，固定基线为 `09b5e6ee559e0f8a228805d842bb50fff666d44b`。复核原始需求、全部拟改区域、生产消费链、当前上游源码、安装版 SDK、测试入口及 Revision Delta。

### 第一轮阻塞项复核

| Finding | R2 处理及独立核验 | Verdict |
|---|---|---|
| B-01 | §10.3 在 SDK 历史投影中排除当前或原先为 custom 的本地调用 itemId，保留当前输入及 call_id。对应安装版 `@ai-sdk/openai/dist/index.mjs:3272-3276,3329-3337` 的引用优先行为。§16、§18 已纳入 `store:true` 参数改写验证。 | Resolved |
| B-02 | §10.2、§15 将共享配置隔离归到 `packages/core/src/v1/config/provider-options.ts:53-68`。显式配置和延期配置分别经 `migrate.ts:228`、`config/plugin/provider.ts:227-236` 汇入该 lowerer。§16、§18 已安排最终请求体验证。 | Resolved |
| B-03 | §10.1 将实际更新行约束到 `@@` 上下文之后，保留合法移动。与 `packages/opencode/src/patch/index.ts:107-158` 的更新解析入口一致。§18 已记录文法及真实解析器交叉实验，§16 纳入对应验证。 | Resolved |

新增的共享配置隔离直接解决真实配置消费者问题；Patch 文法调整限定在工具声明；SDK 历史修正无需新增持久状态。三项均归属直接责任边界。N-01、N-02 已在 §2、§6、§20 修正。

### 全范围行为映射

| 范围 | 审计结论 |
|---|---|
| F1/I1 声明、过滤、工具覆盖 | `Tool.Def → registry → SessionTools → request.prepare` 可携带声明，保留实际 decoder、权限和嵌套工具边界。 |
| F2/I2 格式协商及配置 | 默认目录、显式格式、关闭能力、Chat 和未知代理的行为有明确选择入口；共享配置消费者已覆盖。 |
| F1/F3/I3 文法、提示和参数 | 上游共享 Freeform 规则与本地 Execute 参数及 Patch 文法适配有明确实现和验证入口。 |
| I4 SDK/native 流结算 | SDK 在执行前规范化，native 由协议和既有 ToolStream 结算；成功终态、交错调用、错误及未完成流均有行为约束。 |
| I5 历史及计量 | 当前格式重放、旧身份清理、参数变化、调用结果配对和 token 分类均有对应 owner 与测试切片。 |
| 规模及验证 | 预计 18 个生产文件、8 个测试文件，生产代码约 +673/-70，测试约 +805，符合用户控制目标。包内测试和类型检查目录正确。 |

新能力测试可通过基线缺少声明、custom 编解码、协议事件和正确计量捕获缺口；共享配置测试可直接检出基线透传内部字段的行为。文法和历史兼容对照均依附于新增的真实能力路径。

## Primary-path and fallback verdict

**PASS。**

R2 保持一条语义主路径：工具声明 → 当前模型与协议能力选择 → 共享编解码 → SDK 或 native 协议投影 → 既有校验和执行。

JSON 预选属于已支持输入域，错误通过现有失败通道退出。原生完成事件与正常流式事件使用统一调用结算语义，并明确要求按项去重。没有新增失败后换协议重试、备用解释器、第二套执行器或临时兼容配置。

## Release verdict

**APPROVE — R2，plan audit，第 2 轮，full scope。**

本次放行仅适用于上述 canonical plan 的精确 R2。允许记录以下行政状态：

```text
Status: approved
Revision: R2
Approved revision: R2
Implementation allowed: yes
```

实施阶段仍须按批准范围完成 TDD、包内验证和独立实现审计。
~~~~

## 23. Implementation Evidence

### Actual Files and Diff

对照固定 R1 基线分离并行提交 7b41f1576f2ff83dd09188d463bfa810787fdcfa（只涉及 Input Blocks；重叠 code-mode.ts 的本任务差异仅 freeform 声明）。§15 的 18 个生产文件 +607/-86、8 个测试文件 +740/-1，无生成文件。

提交阶段用户要求「请你将其精准地撤回到本地工作区，合成一个 commit 再提交」，随后允许「每一个 commit 都不会引入新的一些红色测试」时分拆，且「不应该超过三个」。下列验证覆盖完整版本，故共享合同、native 协议及计量、V1 接入、测试与方案合为一次提交，按仓库的大提交审批流程处理。Input Blocks 保持独立。

- packages/opencode/src/tool/tool.ts +2/-0
- packages/opencode/src/tool/registry.ts +1/-0
- packages/opencode/src/tool/code-mode.ts +1/-0
- packages/opencode/src/tool/apply_patch.ts +2/-0
- packages/opencode/src/session/tools.ts +1/-0
- packages/opencode/src/tool/patch-grammar.txt +19/-0
- packages/opencode/src/session/llm/request.ts +2/-1
- packages/opencode/src/session/llm/native-request.ts +8/-2
- packages/llm/src/schema/options.ts +5/-0
- packages/core/src/v1/config/provider-options.ts +1/-0
- packages/opencode/src/session/llm/freeform.ts +128/-0
- packages/llm/src/schema/messages.ts +31/-0
- packages/llm/src/index.ts +3/-0
- packages/llm/src/protocols/openai-freeform.ts +190/-0
- packages/opencode/src/session/llm.ts +13/-0
- packages/opencode/src/session/llm/native-runtime.ts +9/-5
- packages/llm/src/protocols/openai-responses.ts +184/-76
- packages/core/src/util/token.ts +7/-2
- packages/opencode/test/session/tools.test.ts +9/-0
- packages/opencode/test/session/llm.test.ts +180/-0
- packages/opencode/test/session/llm-native.test.ts +128/-0
- packages/opencode/test/tool/registry.test.ts +18/-0
- packages/llm/test/provider/openai-freeform.test.ts +183/-0
- packages/llm/test/provider/openai-responses.test.ts +164/-1
- packages/core/test/util-token.test.ts +10/-0
- packages/core/test/config/provider.test.ts +48/-0

### Red-Green Test Evidence

按 §16 的包目录试验。C 的 bun test test/provider/openai-freeform.test.ts 先缺公开导出、再无参数文法、无 parse，逐项实现后 11 项通过。A bun test test/tool/registry.test.ts -t Freeform 先缺声明；bun test test/session/tools.test.ts 先缺传递；均已转绿。B Core bun test test/config/provider.test.ts -t Freeform 先看到 freeform 出现在 HTTP 正文，改后显式/延迟均隔离。D bun test test/session/llm.test.ts -t Freeform 初始只发 function，随后 store:true 仍有旧 item_reference，增量为裸文本，依次转绿；bun test test/session/llm-native.test.ts -t Freeform 先缺官方能力、native 自定义工具未声明，现通过。E bun test test/provider/openai-responses.test.ts -t Freeform 基线只有 JSON，初次无自定义调用、缺完成帧补结算，逐项转绿；F bun test test/util-token.test.ts -t Freeform 从归类为 0 转绿。修正了开发期 fixture 的 resultType、Effect Record API 和类型检查，未降低已有断言。

首轮实现复审前的返工（R2 原有 I1–5）：B-01 无效最终项先错误地执行 draft，新增真实最终项与无正文对照后均拒绝无效输入；B-02 added + delta + custom_tool_call_input.done + completed 从 partial 修为 complete，仍只由原完成路径派发。B-03 复用 native-request 原有定义构造入口，共用编解码接受结构投影，去除 SDK 与 native-runtime 两处重复构造。B-04 同名 SQL 工具从附带 JS 提示改为保留原语义，语言归现有 Execute 定义；多参数 text 仅追加通用正文格式提示。B-05 原成功切片扩为同轮 custom、普通 function、非法 header，收到的实际参数分别为一份成功脚本参数、一份查询，错误正文未进入执行。N-01/N-02 已删复述注释、补足实际覆盖记录。用户补充强调降低模型负担与避免为缩减函数牺牲功能。

第二轮后返工 B-01：同流中的 incomplete 且缺身份、无文本 added、缺调用身份的 done 在红测中额外下发 draft/空字符串/draft；按 item 先封闭明确终态，只有真实正文可从未结算分片完成，重测仅剩合法的 call d。无正文 added 接 done 的边界也从错误执行空串转为拒绝。N-03 仅为完成值覆盖旧预览时的展示差异，不参与执行，不另建缓存。

追加轮（用户授权见 §24）B-06：bun test test/provider/openai-responses.test.ts -t Freeform 先观察到 input.done 明确空串仍遗漏调用。沿用每项终态，将原关闭集合改为按 item ID 区分未交付、完整字符串和已关闭，分片仍只保留在 ToolStream；input.done 不再覆盖预览累积值。相同正文经 output_item.done 和 input.done（含不同分片、无重复 output）得到一致工具调用及 tool-calls 结束，缺正文仍 stop。

### Verification Commands and Results

§18 四组 bun test 按表顺序最终 102、85、258、19 项全过，共464。三个包 bun typecheck 通过。根目录 bun script/guard/check.ts . --files <§15 的25个TS文件逗号连接>，初次报圈复杂度、重复校验、模块可变状态和 lint；改为统一工具结算、按模型预选、已知类型透传和静态清单，共用结算、配置和工具定义不重复构造，最终0错误，1条单次提交规模提示。git diff --check HEAD -- <目标路径> 通过；全仓含原暂存文档的空白提示，未修改。git diff --numstat 与新文件 git diff --no-index 及逐 hunk 计数一致。

### Original Feedback-Loop Result

新功能，基线 SDK 与 native 探针已转成上述行为测试。LLGuidance 字节 matcher 校验实际 Patch 与 §18 相同，真实 Execute 参数 Schema 派生的文法接受直接正文和 timeout + environmentID，拒绝负 timeout 和未知字段。N-03：仅 response.output 的结算为本地协议适配，非上游原实现。

### Actual Secondary and Replacement Path Inventory

§11 所列分支均保留其 owner，未增加备用算法或重发。仅协议错误走诊断（如未声明的 custom），低于10%。原函数工具结算与 custom 使用同一 ToolStream，未遗留重复结算或 workaround。

### Remaining Unverified Items

未调用在线模型或计费端点；实际服务商接受范围和缓存命中率未验证。SDK 的 completed 要求及 F-01 见 §20。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B-01、B-02、B-03、B-04、B-05 | N-01、N-02、F-01 | BLOCK | ses_d7aec4cbbffegiGPAitH4dITzh |
| 2 | R2 | yes | B-01 | B-02 至 B-05、N-01、N-02 已解决；N-03、F-01 | BLOCK | ses_d7aec4cbbffegiGPAitH4dITzh |
| 3 | R2 | yes | B-06 | B-01 至 B-05 已解决；N-03、F-01 | BLOCK | ses_d7aec4cbbffegiGPAitH4dITzh |
| 4（用户授权追加） | R2 | yes | No blocking findings | B-01 至 B-06、N-01 至 N-03 全部解决；F-01 | APPROVE | ses_d7aec4cbbffegiGPAitH4dITzh |

Invocation reference: ses_d7aec4cbbffegiGPAitH4dITzh

~~~~text
## Blocking findings

**R2 实现审计结果：BLOCK。** 当前实现有两处原生流结算问题、两处职责边界偏差，以及一处已批准测试切片缺失。

### B-01 原生协议会把无效的最终调用重新结算为可执行参数

- **Violated invariant:** I3、I4；未知或不合法的 custom 调用不得产生可执行参数，失败不得转成成功。
- **Evidence class:** reachable
- **Producer and execution path:** Responses HTTP/WS 帧 → `OpenAIResponsesEvent` → `onCompleted` → `settleTool` → `ToolStream.finishWithInput` → `ToolRuntime.dispatch`。
- **Source evidence:** `packages/llm/src/protocols/openai-responses.ts:203-225,239-256,870-896,998-1018`；`packages/llm/src/protocols/utils/tool-stream.ts:182-193`；`packages/opencode/src/session/llm/native-runtime.ts:159-170`。
- **Canonical-plan evidence:** §6、§7 I3/I4、§10.4、§11。
- **Responsibility owner:** OpenAI Responses 原生协议对完成事件的解析和结算。
- **Concrete behavioral consequence:** `response.output` 经 `Schema.Unknown` 进入协议，随后 `output.filter(Schema.is(OpenAIResponsesStreamItem))` 会静默删除不合法的最终项。例如已收到一个合法的 `execute` added 和部分正文，完成事件中同一 `id` 的最终项却含有非字符串 `input`，该最终项会被过滤，接着第 1006–1009 行又用 pending 状态生成调用，第 885 行采用累积正文，最终进入本地执行。另一个直接可达的情形是仅有 done、没有 `input` 和任何已累积分片，当前实现会制造空字符串正文。公开的原生事件解码边界没有其他上游校验阻止这些输入。
- **Pre-R1 baseline behavior on the same path:** 基线不识别 custom 调用，也不会把这些无效调用变成可执行工具事件。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 在原生协议的唯一结算入口区分真正缺少最终项与已经提供但无效的最终项，后者走原有错误通道，不能再从 pending 数据生成成功调用。

### B-02 原生协议遗漏 `response.custom_tool_call_input.done` 的完整输入

- **Violated invariant:** I3、I4；提供方已经给出完整最终文本时，最终文本优先于增量。
- **Evidence class:** contracted
- **Producer and execution path:** Responses `response.custom_tool_call_input.done` → 原生事件 Schema → `step` → `response.completed` 对 pending 调用的结算。
- **Source evidence:** OpenAI 官方 [ResponseCustomToolCallInputDoneEvent](https://github.com/openai/openai-node/blob/main/src/resources/responses/responses.ts#L5383-L5408) 明确规定该事件的 `input` 是完整调用输入，并提供 `item_id`；本地 `packages/llm/src/protocols/openai-responses.ts:239-260,998-1018,1039-1047`；`packages/llm/test/provider/openai-responses.test.ts:79-118`。
- **Canonical-plan evidence:** §6 明确支持成功完成时仍然打开的 custom 调用；§10.3、§10.4 明确要求最终文本优先。
- **Responsibility owner:** OpenAI Responses 原生流式协议。
- **Concrete behavioral consequence:** R2 支持缺少 `output_item.done`、由 `response.completed` 收尾的兼容路径。该路径如果依次收到 added、部分 delta、含完整正文的 `custom_tool_call_input.done`、未重复提供该项的 completed，当前事件 Schema 没有保留顶层 `input`，`step` 也忽略该事件，最后执行的是部分 delta。已有测试只覆盖 `output_item.done` 提供最终值和完全没有最终文本两种情况。
- **Pre-R1 baseline behavior on the same path:** 基线不产生该 custom 调用；当前实现新增的 pending 结算使部分正文进入执行成为可达行为。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 让原生协议在既有 pending 调用中接收该事件的权威输入，继续由同一完成路径结算，保持未完成流不执行及每项只结算一次。

### B-03 SDK 和 native 执行适配器重复构造 canonical `ToolDefinition`

- **Violated invariant:** 仓库明确规定的请求构造责任边界，以及单一语义来源。
- **Evidence class:** contracted
- **Producer and execution path:** 最终 AI SDK 工具 → `FreeformTools.adapter.prepare`；原生工具 → `nativeTools` → `toDefinitions` → 再次 `ToolDefinition.make`。
- **Source evidence:** `packages/opencode/src/session/llm/AGENTS.md:25-32` 明确指定 `native-request.ts` 是这一目录中唯一构造 `ToolDefinition` 等 canonical 请求对象的适配器；`packages/opencode/src/session/llm/freeform.ts:69-75`、`packages/opencode/src/session/llm/native-runtime.ts:125-136` 新增了两处直接构造；已有构造入口在 `packages/opencode/src/session/llm/native-request.ts:134-141`。
- **Canonical-plan evidence:** §3、§9、§10.2、§10.4、§14 B/D/E。
- **Responsibility owner:** V1 请求适配边界和共享 Freeform 编解码接口。
- **Concrete behavioral consequence:** 同一工具定义现在由三个适配位置分别物化。native 已经通过 `toDefinitions` 得到 canonical definition，却再次挑选属性重新构造；SDK 仅为解析字段和格式也需要重新创建 canonical 对象。这直接违反包内边界，增加了用户要求控制的重复逻辑，并且 `LLMNative.request` 自身的工具构造入口仍然无法保留这一声明。
- **Pre-R1 baseline behavior on the same path:** 基线使用原有请求构造入口和 `toDefinitions`，这两处新增的显式构造均不存在。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 收回两处新增的重复构造，复用规定的 canonical 请求构造边界，让共享编解码只消费其实际需要的工具定义信息。

### B-04 通用协议按工具名称强制注入 JavaScript 提示

- **Violated invariant:** F1、F3、I1、I3；工具自行声明语义，通用协议根据实际声明和 schema 工作。
- **Evidence class:** reachable
- **Producer and execution path:** `LLM.request` 公开工具定义 → `OpenAIFreeform.resolve` → `OpenAIFreeform.args` → Responses 工具广告。
- **Source evidence:** `packages/llm/src/llm.ts:53-69`；`packages/llm/src/schema/messages.ts:241-269`；`packages/llm/src/protocols/openai-freeform.ts:174-178`；`packages/opencode/src/tool/code-mode.ts:246-251`。核对的上游 `e5d6b2769452a1043975da2828190c829e465f56` 将该 JavaScript 提示放在 `packages/core/src/codemode/tool.ts:237-243`，通用 `packages/ai/src/protocols/openai-freeform.ts` 没有这个名称判断。
- **Canonical-plan evidence:** §9 工具意图归原生工具定义且“不靠工具名猜”；§10.1、§10.3。
- **Responsibility owner:** Execute 自身拥有 JavaScript 语言语义；共享协议拥有 Freeform 格式语义。
- **Concrete behavioral consequence:** 公开 `ToolDefinition` 允许名为 `execute`、必填字段为 `query`、声明 text 的 SQL 工具。此合法定义会被追加 `Send plain JavaScript exactly as written`，直接与工具原有说明冲突。名称没有被公开 schema 保留给 Code Mode。
- **Pre-R1 baseline behavior on the same path:** 普通工具广告保留声明者提供的描述，不按 `execute` 名称添加 JavaScript 语义。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 让 Execute 声明持有专属提示，移除通用协议中按名称推断语言的分支，同时维持 R2 对 Freeform 生效范围的约束。

### B-05 已批准的 SDK 混合调用及错误行为尚未得到验证

- **Violated invariant:** I3、I4 及批准的行为验证门禁。
- **Evidence class:** contracted
- **Producer and execution path:** SDK `openai.custom` 与普通 function 的同轮流 → `FreeformTools.adapter.stream` → SDK 参数解析、既有 repair 和本地执行。
- **Source evidence:** `packages/opencode/src/session/llm/freeform.ts:103-125`；`packages/opencode/src/session/llm.ts:346-362,388-405`；`packages/opencode/test/session/llm.test.ts:2148-2307`；`packages/llm/test/provider/openai-responses.test.ts:79-127`。
- **Canonical-plan evidence:** §13、§16 B/D 明确列出 SDK 的混合调用与错误、失败不执行；§23 的实施验证记录。
- **Responsibility owner:** SDK 流转换与执行前校验的集成测试入口。
- **Concrete behavioral consequence:** 新 SDK 测试同时广告 `execute` 和 `lookup`，但返回流只包含一个成功的 `execute`，没有普通 function 的实际输入分片和结算，也没有非法参数头。原生协议的错误测试不能验证 SDK 独有的 `experimental_repairToolCall` 和本地执行时序。当前测试即使把普通 function 的分片错误转换，或在非法 Freeform 输入时错误执行正文，也无法检出。
- **Pre-R1 baseline behavior on the same path:** 基线缺少 SDK Freeform 定义和执行前对象还原，统一的成功 custom、普通 function 和非法调用行为切片能够检出原始能力缺口。
- **Round basis (later rounds):** 首轮 implementation audit。
- **Minimal correction direction:** 在已批准的真实 SDK 离线 fixture 中补齐 custom 与普通 function 的混合调用、非法参数头及实际执行次数验证，沿用同一个基线敏感行为切片。

## Non-blocking findings

### N-01 测试中的说明性注释可删除

`packages/llm/test/provider/openai-freeform.test.ts:25` 的 `Naming the only field changes nothing.` 重述紧随其后的断言，且使用英文。按 Comment Rule 归为非阻塞记录修正。

### N-02 实施验证记录应区分已有断言与实际覆盖

方案 §23 记录了包内测试、类型检查和 guard 结果。当前测试源码能够支持其中的成功声明、回放、原生调用和计量结论；SDK 混合调用及错误分支的行为覆盖缺口按 B-05 处理。复审时应同步更新对应验证记录。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 仍保持 JSON

维持方案审计阶段的分类。`packages/core/src/tool/builtins.ts:38` 使用独立工具定义路径，本次没有改变其既有编码行为，不扩展到本轮实现。

## Rejected speculation

- 不要求修改 Input Blocks、Code Mode 解释器、权限系统或持久化 schema。
- 不要求给 Chat、未知代理或所有 OpenAI-compatible 服务自动开启 Freeform。
- 不要求在 SDK 外另建 SSE 解码器处理安装版 SDK 已过滤的事件。
- 不将 Patch 解析器已有的其他宽松行为列为此次新增问题。
- `output_item.done` 的最终正文与已流式输出的预览不同，原生实现保留未闭合预览并以最终正文结算，与核对的上游 `openai-freeform.ts:223-257` 一致，不单独要求强行闭合错误预览。
- 不要求用本地 fixture 证明在线计费、真实模型输出质量或服务端缓存命中率。

## Requirement and traceability coverage

审计对象为 `docs/plans/openai-freeform-cfg.md` 的 **R2**，批准版本与当前版本一致。固定基线为 `09b5e6ee559e0f8a228805d842bb50fff666d44b`。已对照中间提交 `7b41f1576f2ff83dd09188d463bfa810787fdcfa`，其 Input Blocks 修改与本次 `code-mode.ts` 的声明修改可以分离。

| 范围 | 复核结果 |
|---|---|
| A：`Tool.Def`、registry、SessionTools、Execute、Patch | 声明随最终工具传递，沿用原有权限筛选和 decoder；Patch 更新文法要求 `@@`，保留移动。 |
| B：模型能力、配置隔离、协议选择 | 独立核对当前模型目录，官方 34 个和订阅 9 个 ID 及三种格式与实现一致；显式配置和 OpenAI lowerer 有对应测试。 |
| C：共享 Freeform Schema、CFG、首行和回放 | 主要编解码与当前上游同形；专属提示的职责偏差见 B-04。 |
| D：SDK 请求投影、流转换、历史 | 已覆盖 `store:true` 当前参数与隐藏工具回放，存在 B-03、B-05。 |
| E：native 请求、HTTP/WS、结算与执行 | 普通完成、交错 custom、最终值优先、输出补结算及去重有对应实现；存在 B-01、B-02、B-03。 |
| F：token 归类 | custom 输入和输出复用既有工具桶，具备公开接口测试。 |
| 规模 | 生产 18 个文件，+575/-76；测试 8 个文件，+624/-1，均在用户给出的目标以内。 |

核对了全部任务相关生产与测试改动、四个新增文件以及 canonical plan。`git diff --check HEAD -- packages` 通过。方案记录的 459 项测试和三个包的类型检查，本轮未独立重新运行；本次只读审计依据实际源码、测试、协议合同和 Git 对照作出判断。

## Primary-path and fallback verdict

**FAIL。**

工具声明 → 能力选择 → 共享编解码 → SDK/native → 既有工具执行器这一主路径整体合理。JSON 在协商阶段保留，属于支持域分支。未发现新增换协议重发、备用解释器或第二套工具执行器。

B-01 中无效最终项经过过滤后再次由 pending 状态获得成功结果，违反禁止失败后恢复为成功的门禁。B-02 中已收到的完整输入也没有进入这一唯一结算路径。

## Code quality verdict

**FAIL。**

主要问题集中在 B-03、B-04：canonical 定义重复物化，以及通用协议持有具体工具语言语义。两处均有明确的既有责任入口，修正方向应以收回重复构造和名称判断为主，避免继续扩张接口与分支。

其余改动保持了既有 Effect Schema、ToolStream、ToolRuntime 和原生/SDK 运行时选择结构；未发现此次新增的 `any`、类型抑制、权限绕过、无关依赖或生成文件修改。

## Release verdict

**BLOCK — R2，implementation audit，第 1 轮，full scope。**

阻塞项：**B-01、B-02、B-03、B-04、B-05**。

当前实际 diff 尚不能设置为 `verified`，不能进入提交阶段。修订或返工后应按原始需求和完整受影响接口重新审计；涉及实质性设计、接口或批准范围的变化须先完成相应 revision 的方案审批。
~~~~

Invocation reference: ses_d7aec4cbbffegiGPAitH4dITzh

~~~~text
## Blocking findings

**R2 实现复审结果：BLOCK。** 首轮五项阻塞中，B-02 至 B-05 已解决；B-01 的无效调用结算问题仍有一条可达路径。

### B-01 无效的 `output_item.done` 仍可能由 pending 状态重新结算

- **Violated invariant:** I3、I4；不合法的 custom 调用不得产生可执行参数，未完成的调用不得进入执行。
- **Evidence class:** reachable
- **Producer and execution path:** Responses HTTP/WS → 原生事件解码 → `onOutputItemAdded` → `onOutputItemDone` → `onCompleted` → `settleTool` → `ToolRuntime.dispatch`。
- **Source evidence:** `packages/llm/src/protocols/openai-responses.ts:203-214,737-747,881-896,906-913,1000-1030`；`packages/llm/src/protocols/utils/tool-stream.ts:105-109,182-193`；`packages/opencode/src/session/llm/native-runtime.ts:151-161`；`packages/llm/src/tool-runtime.ts:23-41`。
- **Canonical-plan evidence:** §6；§7 I3/I4；§10.4；§11；§23 首轮返工记录。
- **Responsibility owner:** OpenAI Responses 原生协议的调用终态识别及结算。
- **Concrete behavioral consequence:** 本轮新增的 `completedItems` 已经修复首轮指出的 `response.output` 非字符串输入问题，`settleTool` 也能拒绝没有 pending 的无正文 done。但同一调用的独立 `output_item.done` 仍存在以下路径：

  1. 收到合法的 custom added，随后收到部分正文，例如 `return 1`。
  2. 收到同一 `item.id` 的 `custom_tool_call` done，状态为 `incomplete`，缺少 `call_id` 或 `name`。
  3. 第 908 行先因缺少身份字段返回，尚未进入第 909–911 行的未完成状态处理。
  4. 随后的成功 `response.completed` 没有重复提供该项。第 1019–1021 行从仍然存在的 pending 状态重新生成调用，原来的 `incomplete` 状态丢失。
  5. 第 886 行采用已累积正文，最终产生可执行的 `tool-call`。

  原生事件 Schema 将 `call_id`、`name` 和 `status` 都定义为可选字段，`packages/llm/src/route/client.ts:231-237,279-294` 没有在此前建立更强的保证。该路径属于实际公开的供应商输入边界。另一个同源情形是仅收到不带正文的 added、没有任何正文分片便进入 completed，`ToolStream.start` 的内部空串初值仍会被当成实际输入。

- **Pre-R1 baseline behavior on the same path:** 基线不产生 custom 工具调用，不会将上述未完成输入交给本地执行器。
- **Round basis (later rounds):** unresolved prior。首轮 B-01 的无效终态通过 pending 状态重新获得执行资格这一后果仍然存在。
- **Minimal correction direction:** 在原生协议的既有结算路径中，让明确的未完成或无效终态终止对应 pending 调用，并保证无最终文本时只结算实际收到的正文，不把内部初始化值当作供应商输入；无需增加模型侧错误流程或第二套解析器。

## Non-blocking findings

### N-01、N-02 已解决

原有英文复述注释已经删除。方案 §23 更新了 SDK 混合调用与错误路径的实际覆盖记录。

### N-03 `custom_tool_call_input.done` 后的预览可能提前闭合

`packages/llm/src/protocols/openai-responses.ts:1033-1040` 使用完整输入更新 pending，随后第 890 行比较的两个值可能都已是最终正文。此前向消费者发送的 delta 仍是旧片段。

例如新增测试 `packages/llm/test/provider/openai-responses.test.ts:151-164` 的 `partial` → `complete` 场景，最终调用参数正确，但已发出的预览可能形成完整的 `{"code":"partial"}`。核对的上游 `openai-freeform.ts:223-257` 在最终正文与分片不一致时保留未闭合预览。

当前 `packages/opencode/src/session/processor.ts:713-735,790-824` 使用最终 `tool-call.input` 驱动运行状态，没有发现使用该预览替代最终执行参数的路径。本项记为非阻塞，不要求为此增加独立缓存或另一套状态机。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 仍保持 JSON

维持此前分类。`packages/core/src/tool/builtins.ts:38` 属于独立的 V2 注册路径，本次实现保持其基线行为。

## Rejected speculation

- 不要求增加应用层通用输入修复器、重复业务参数校验或模型侧重试提示。
- 不要求给 SDK 自建 SSE 解析器或补造其未交付的调用事件。
- 不要求自动为所有 OpenAI-compatible 服务开启 custom。
- 不扩大到 Input Blocks、解释器、数据库、权限系统及 Patch 解析器其他既有行为。
- 本轮原生事件分派中对 reasoning delta 类型判断的等价归并没有改变已识别事件集合，不单列为行为缺陷。

## Requirement and traceability coverage

本轮按 `docs/plans/openai-freeform-cfg.md` 的精确 **R2** 复审，固定基线为 `09b5e6ee559e0f8a228805d842bb50fff666d44b`。核对了全部 26 个生产及测试文件的实际 Git blob，均与本轮提交的 diff 一致。中间提交 `7b41f1576f2ff83dd09188d463bfa810787fdcfa` 的 Input Blocks 工作已独立区分。

### 首轮实现阻塞项复核

| Finding | 本轮独立核验 | Verdict |
|---|---|---|
| B-01 | 新增最终项校验及无正文 done 拒绝，修复了首轮示例；独立 done 被提前忽略后仍可通过 pending 结算。 | **Unresolved** |
| B-02 | 事件 Schema 保留顶层 `input`，`onCustomInputDone` 更新对应调用，最终执行采用完整正文；新增 `partial` → `complete` 测试。 | Resolved |
| B-03 | SDK 使用结构化投影；native 复用 `native-request.ts:135-143` 构造 canonical definition，删除执行适配器中的重复物化；直接请求入口有测试。 | Resolved |
| B-04 | 共享协议已移除按 `execute` 名称注入 JavaScript 的逻辑；同名 SQL 工具保留自身语义，原生 Execute 继续拥有语言说明。 | Resolved |
| B-05 | SDK fixture 已加入普通 function 分片与完成、成功 custom 及非法参数头，并通过实际执行参数数组验证调用次数。 | Resolved |

### 完整范围映射

| 范围 | 复审结论 |
|---|---|
| A：工具声明、注册、选择及 Patch 文法 | opt-in 声明随最终工具传递，权限筛选、脚本目录和原始 decoder 保留。 |
| B：模型能力及配置隔离 | 官方能力选择、OAuth、代理、禁用和非目标协议保持批准范围；共享配置隔离仍有最终请求体测试。 |
| C：共享 Freeform 编解码 | 复用上游字段推导、参数头、文法、提示和回放逻辑；已消除名称推断。 |
| D：SDK 适配 | 保留调用与结果配对、`store:true` 当前输入回放及执行前对象还原；混合调用和错误验证已补足。 |
| E：原生协议 | HTTP/WS 共享同一协议，权威输入和正常完成去重已覆盖；B-01 尚未关闭。 |
| F：计量 | custom 输入与输出继续使用既有工具桶。 |

### 规模与验证

| 指标 | 本轮实际结果 |
|---|---:|
| 生产文件 | 18 |
| 生产新增 / 删除 | +603 / -86 |
| 生产总变更 | 689 |
| 测试文件 | 8 |
| 测试新增 / 删除 | +698 / -1 |
| 测试总变更 | 699 |

均在原始需求给出的目标以内。相较首轮，生产新增增加 28 行，删除增加 10 行，主要用于终态处理和请求构造归位。B-02 的完整输入兼容有官方事件合同依据；B-03 的重复构造删除符合降低复杂度的目标。剩余 B-01 应直接收敛现有结算逻辑，避免继续扩展兼容分支。

`git diff --check 7b41f1576f2ff83dd09188d463bfa810787fdcfa -- packages` 通过。方案 §23 记录四组测试共 462 项通过、三个包 typecheck 通过、guard 零错误；本轮只读审计未独立重跑这些命令。新增断言已按公开行为入口核对。

## Primary-path and fallback verdict

**FAIL。**

工具声明、能力协商、共享编解码和原有执行器构成的主路径保持完整。预选 JSON 属于既有支持域，未发现新增换协议重发或替代执行器。

B-01 的问题在于明确终态没有终止对应 pending 调用，成功完成事件随后又能恢复其执行资格。该行为仍不符合唯一权威结算路径的要求。

## Code quality verdict

**FAIL。**

首轮的重复 canonical 定义构造、按名称猜测语言及 SDK 集成测试缺失均已修正。其余改动保持既有模块边界、Effect Schema、ToolStream 与 ToolRuntime，未发现新增未经授权的依赖、权限规则或持久化变更。

当前未通过项为 B-01 对工具终态有效性的处理。

## Release verdict

**BLOCK — R2，implementation audit，第 2 轮，full scope。**

- 未解决阻塞：**B-01**。
- 已解决阻塞：B-02、B-03、B-04、B-05。
- 非阻塞：N-03。
- 延续 Follow-up：F-01。

当前实际 diff 尚不能设置为 `verified` 或进入提交阶段。返工后须按完整原始需求和全部实际改动进行下一轮独立实现审计。
~~~~

Invocation reference: ses_d7aec4cbbffegiGPAitH4dITzh

~~~~text
## Blocking findings

### B-06 原生协议将明确提供的空字符串终态当成缺失输入

- **Violated invariant:** I3、I4；已提供的最终正文应无损传递，合法调用应按相同语义结算。
- **Evidence class:** contracted
- **Producer and execution path:** 原生 Responses `response.custom_tool_call_input.done` → `onCustomInputDone` → pending → `response.completed` → `onCompleted` → 工具事件与 finish。
- **Source evidence:** `packages/llm/src/protocols/openai-responses.ts:241,589,882-890,1018-1026,1034-1041`；`packages/llm/src/protocols/utils/tool-stream.ts:105-109`；`packages/llm/src/protocols/openai-freeform.ts:26-34,151-157`；`packages/opencode/test/session/llm-native.test.ts:916-931`；`packages/llm/test/provider/openai-responses.test.ts:152-164`。
- **Canonical-plan evidence:** §6；§7 I3/I4；§10.3–10.4；§16 E。
- **Responsibility owner:** 原生 Responses 终态输入与流式累积输入的区分。
- **Concrete behavioral consequence:** 本轮为解决 B-01，将 `streamed` 改为 `tool.input || undefined`，并在 `onCompleted` 中增加 `tool?.input` 真值判断。这两处判断同时排除了明确提供的空字符串。

  现有公开 `LLM.request` 接口支持单必填字符串字段的 text 工具，字段没有 `minLength` 限制。OpenAI 官方 [ResponseCustomToolCallInputDoneEvent](https://github.com/openai/openai-node/blob/main/src/resources/responses/responses.ts#L5383-L5408) 将 `input` 定义为完整输入字符串，本地事件 Schema 同样接收空字符串。

  在 R2 已支持的缺少 `output_item.done` 路径上，以下事件能够进入当前协议：

  1. 已声明的 text 工具收到合法 added。
  2. `response.custom_tool_call_input.done` 明确提供 `input: ""`。
  3. `response.completed` 不重复交付该项。

  第 1040 行将明确提供的空字符串存入 pending，第 1021 行却将其排除，最终没有 `tool-call`；若无其他调用，第 589 行给出 `stop`。同一个空字符串通过 `output_item.done.input` 交付时，第 886 行使用 `??` 保留字符串，能够正常生成参数。两种已支持的终态交付形式产生不同结果。

- **Pre-R1 baseline behavior on the same path:** 原始基线没有 Freeform 支持。上一轮实现能够保留上述显式空字符串；本轮区分无正文 pending 的改动新引入了该差异。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 在原生协议既有输入结算路径中区分供应商明确提供的最终字符串与内部累积器的空串初值，保留合法空字符串，同时继续排除从未收到正文的 pending 调用。

## Non-blocking findings

### N-01、N-02 已解决

首轮的注释及验证记录问题维持已解决分类。

### N-03 流式预览与完整终态正文可能不一致

维持第二轮的非阻塞分类。`packages/llm/src/protocols/openai-responses.ts:890,1040` 的预览差异仍存在，实际执行由规范化的最终 `tool-call.input` 驱动。无需为展示差异另建缓存或执行路径。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 仍保持 JSON

维持原有 Follow-up。`packages/core/src/tool/builtins.ts:38` 的独立 V2 工具注册路径保持基线行为。

## Rejected speculation

- 不要求增加第二套 SSE 解码、业务参数修复器、模型重试机制或错误提示流程。
- 不要求扩展到 Input Blocks、解释器、权限系统、持久化 schema 或全部兼容代理。
- 不要求对已明确取消或缺少真实正文的调用补造参数。
- 不要求为 N-03 的展示差异增加额外状态。
- 不以在线模型质量、计费或缓存命中率作为本次离线协议实现的额外放行条件。

## Requirement and traceability coverage

审计对象为 `docs/plans/openai-freeform-cfg.md` 的精确 **R2**，固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b`。本轮核对全部 26 个生产及测试文件的实际 Git blob，与提供的 diff 一致。并行的 Input Blocks 提交 `7b41f1576f2ff83dd09188d463bfa810787fdcfa` 已独立区分。

### 历轮阻塞项复核

| Finding | 本轮结果 | Verdict |
|---|---|---|
| B-01 | 第 907–913 行先封闭 custom 项，再处理未完成状态及身份缺失；缺少真实正文的 pending 不再补结算。新增同轮四项对照覆盖第二轮所列路径。 | Resolved |
| B-02 | 完整输入事件进入原生 pending，正常非空终态按完整值执行。 | Resolved |
| B-03 | canonical 工具定义继续由 `native-request.ts` 构造，SDK 和执行适配器没有恢复重复构造。 | Resolved |
| B-04 | 共享协议没有按工具名称注入 JavaScript 语义；同名 SQL 工具对照仍保留。 | Resolved |
| B-05 | SDK 混合调用、非法参数头、实际执行次数及历史回放测试均保留。 | Resolved |
| B-06 | 本轮新增的真值判断丢失 `custom_tool_call_input.done` 明确交付的空字符串。 | **Open decision** |

### 完整范围复核

| 范围 | 结论 |
|---|---|
| A：声明、registry、SessionTools、Patch 文法 | 保持 opt-in、最终展示 Schema、原 decoder 和权限筛选。 |
| B：模型能力及配置隔离 | 能力选择、OAuth、关闭选项、代理和非目标协议符合批准范围。 |
| C：共享 Freeform 编解码 | 字段推导、CFG、参数首行、原文回放及通用提示保持批准路线。 |
| D：SDK 适配 | 执行前规范化、普通 function 保留和 `store:true` 当前参数回放均有行为验证。 |
| E：native 协议 | 原有无效调用恢复问题已解决；新增终态空字符串差异见 B-06。 |
| F：计量 | custom 调用和结果继续复用工具输入、输出桶。 |

### 规模与验证

| 指标 | 实际结果 |
|---|---:|
| 生产文件 | 18 |
| 生产新增 / 删除 | +604 / -86 |
| 生产总变更 | 690 |
| 测试文件 | 8 |
| 测试新增 / 删除 | +718 / -1 |
| 测试总变更 | 719 |

均在原始需求给出的规模目标内。相较第二轮，生产净增 1 行，测试增加 20 行。本轮提前记录明确终态的调整直接解决 B-01，不应整体撤回。

`git diff --check 7b41f1576f2ff83dd09188d463bfa810787fdcfa -- packages` 通过。方案 §23 记录四组测试共 463 项通过、三个包 typecheck 通过、guard 零错误。本轮只读审计未独立重新运行这些命令。现有终态测试覆盖非空完整输入、缺失输入、无效输入和未完成调用，尚未覆盖 B-06 的显式空字符串对照。

## Primary-path and fallback verdict

**FAIL。**

工具声明、能力协商、共享编解码和原有执行器保持单一语义主路径。B-01 的 pending 恢复执行路径已经关闭，未发现新增换协议重发或备用执行器。

B-06 使同一合法终态值在不同交付形式下得到不同结算结果，仍需由原生协议自身解决。

## Code quality verdict

**FAIL。**

已解决的职责边界、重复定义构造和测试覆盖问题没有回退。当前未通过项集中在终态输入的存在性判断，修正方向应保持在现有协议边界内，不扩张通用工具声明、配置或模型侧错误流程。

## Release verdict

**BLOCK — R2，implementation audit，第 3 轮，full scope。**

- 已解决：B-01、B-02、B-03、B-04、B-05。
- 开放阻塞决定：**B-06**。
- 非阻塞：N-03。
- Follow-up：F-01。

已达到实施审计三轮上限。依据 policy 的 Iteration Limits，B-06 保持 blocking，作为开放决定交由用户处理。在用户明确授权追加审计轮次或更新验收合同之前，当前实际 diff 不得设置为 `verified`，不得进入提交阶段。
~~~~

开放决定 B-06：原生协议离线三路对照，无正文 pending → []，input.done 明示空串 → []，output_item.done 明示空串 → [{query:""}]。三轮实施审计已达上限，需用户决定是否授权追加返工与复审。

在 R2 原范围内修正、回归，并追加一轮独立全量实施审计。用户答复原文：「修正并追加一轮（推荐）」；仅在协议内部区分显式空串与未提供输入；复审通过后按原授权提交。

Invocation reference: ses_d7aec4cbbffegiGPAitH4dITzh

~~~~text
## Blocking findings

No blocking findings.

## Non-blocking findings

此前 N-01、N-02 已解决。N-03 的预览差异也随本轮终态输入处理调整得到解决：`custom_tool_call_input.done` 不再覆盖已累积的分片，最终正文与流式正文不一致时，不会将旧预览错误闭合。

本轮没有新增非阻塞发现。

## Follow-up

### F-01 Core V2 已有 `apply_patch` 仍保持 JSON

维持既有分类。`packages/core/src/tool/builtins.ts:38` 使用独立的 V2 工具注册路径，本次保持基线行为，不纳入此次实施范围。

## Rejected speculation

- 不要求为 SDK 增加独立 SSE 解码器或另一套工具执行器。
- 不要求为普通 JSON 工具、Chat 或未知兼容代理默认启用 Freeform。
- 不要求在协议层重复实现业务参数校验、权限审批或 Input Blocks 解析。
- 不要求额外引入输入修复策略、模型重试提示或预览缓存。
- 在线供应商的实际文法接受范围、计费与缓存命中率继续作为明确未验证项记录。

## Requirement and traceability coverage

本轮依据 `docs/plans/openai-freeform-cfg.md:873-875` 记录的追加审计授权，完整复核批准版本 **R2**。固定基线为 `09b5e6ee559e0f8a228805d842bb50fff666d44b`。

已核对全部 26 个生产及测试文件的实际 Git blob，与本轮提供的 diff 一致。并行提交 `7b41f1576f2ff83dd09188d463bfa810787fdcfa` 的 Input Blocks 改动独立区分。

### 历轮阻塞项复核

| Finding | 本轮独立核验 | Verdict |
|---|---|---|
| B-01 | 原生协议先封闭明确终态，再处理状态与身份缺失；无正文 pending 不获得执行资格。 | Resolved |
| B-02 | `custom_tool_call_input.done` 的完整正文进入统一结算流程，优先于累积分片。 | Resolved |
| B-03 | canonical 工具定义归回 `native-request.ts`，SDK 使用共享编解码需要的结构投影。 | Resolved |
| B-04 | 通用协议不再根据 `execute` 名称注入 JavaScript 语义，同名 SQL 工具保持自身描述。 | Resolved |
| B-05 | SDK 集成测试覆盖同轮 custom、普通 function、非法参数头、执行参数及执行次数。 | Resolved |
| B-06 | 原生协议区分缺失输入、明确交付的字符串和已关闭调用，保留显式空字符串。 | Resolved |

### B-06 追加轮核验

`packages/llm/src/protocols/openai-responses.ts:265-267,909-919,1023-1029,1039-1044,1093-1096` 使用请求级 `finalInput` 替换此前的关闭集合。

| 状态 | 实际行为 |
|---|---|
| 缺少终态输入且没有有效分片 | 不补造调用，正常结束 |
| `input.done` 明确提供 `""` | 保留空字符串，进入统一结算 |
| 先有非空分片，随后收到明确空字符串 | 最终空字符串覆盖分片 |
| `output_item.done` 明确提供完整正文 | 采用该项的最终正文 |
| 已完成或已关闭项 | 不重复执行，也不允许迟到的输入重新打开 |
| 无效最终项 | 沿用协议错误通道 |

新增测试 `packages/llm/test/provider/openai-responses.test.ts:186-206` 经 `LLMClient.generate` 验证四种显式空字符串交付形式及缺失正文对照，同时检查工具调用参数和结束原因。该切片能够检出原始基线缺少 custom 调用能力的问题。

终态正文与预览分片的分离，也与核对的上游 `openai-freeform.ts:240-250` 的最终值优先语义一致。

### 完整范围复核

| 范围 | 行为与责任边界 | 结果 |
|---|---|---|
| A：工具声明与 Patch 文法 | `Tool.Def`、registry、SessionTools 透传声明；保留最终展示 Schema、原 decoder、权限过滤及脚本目录边界。 | PASS |
| B：模型能力与配置 | 精确能力选择、OAuth、显式启停、代理兼容及内部选项隔离。 | PASS |
| C：共享 Freeform 编解码 | 字段推导、首行参数、CFG、提示、原文回放及格式协商统一实现。 | PASS |
| D：SDK 适配 | 执行前对象还原、混合调用、非法输入、`store:true` 当前参数回放及结果配对。 | PASS |
| E：原生协议 | HTTP/WS 共用协议，终态优先、缺失输入、显式空串、交错调用、去重及原有执行路径。 | PASS |
| F：计量 | custom 调用和结果进入既有工具输入、输出桶。 | PASS |

### 规模与验证

| 指标 | 本轮实际结果 | 用户目标 |
|---|---:|---:|
| 生产文件 | 18 | ≤20 |
| 生产新增 | 607 | ≤1,000 |
| 生产总变更 | 693（+607/-86） | ≤1,600 |
| 测试文件 | 8 | ≤12 |
| 测试总变更 | 741（+740/-1） | ≤1,600 |

本轮相较第三轮增加 3 行生产代码及 22 行测试代码。原有关闭集合由终态映射替代，没有叠加第二套 pending 状态或新增工具声明负担。

方案 §23 记录的最终验证：

| 验证 | 记录结果 |
|---|---:|
| LLM Freeform、Responses、Chat 回归 | 102 通过 |
| OpenCode 工具、SDK、native、registry | 85 通过 |
| Execute、Patch、历史、WebSocket 回归 | 258 通过 |
| Core 配置与 token 计量 | 19 通过 |
| 合计 | **464 通过** |
| 三个包 typecheck | 通过 |
| Guard | 0 错误，1 条提交规模提示 |

本轮独立执行的 `git diff --check 7b41f1576f2ff83dd09188d463bfa810787fdcfa -- packages` 通过。已独立复核测试源码、修改范围、协议合同及实际 Git 内容；上述 Bun 测试、类型检查和 guard 结果来自 canonical implementation evidence，本轮只读审计未重新运行这些命令。

## Primary-path and fallback verdict

**PASS。**

批准的主路径保持完整：

工具声明 → 当前模型及协议能力协商 → 共享 Freeform 编解码 → SDK/native 协议适配 → 原有校验与执行器 → 历史回放及计量。

JSON 预选属于既有支持域。终态映射与 ToolStream 分别持有最终输入和累积分片，二者在同一调用结算入口汇合。未发现失败后重发 JSON、备用解释器、第二套执行器或 catch-and-success 路径。

此前的重复定义构造、按工具名称推断语言、无效终态恢复执行及空字符串丢失均已消除。

## Code quality verdict

**PASS。**

新增生产概念均可映射到批准的 I1–I5、既有适配边界或实际协议兼容需求。终态映射复用了原有按项关闭的职责，新增状态直接承担显式空字符串与缺失输入的区分，没有扩展公共配置、权限接口或持久化结构。

未发现此次改动引入未经批准的依赖、类型抑制、权限弱化、无关功能或遗留替代执行路径。代码规模符合用户目标，追加修正保持在既有协议内部。

## Release verdict

**APPROVE — R2，implementation audit，第 4 轮（授权追加轮），full scope。**

B-01 至 B-06 全部解决，N-01 至 N-03 全部解决，F-01 保留为非阻塞 Follow-up。

本次放行仅适用于当前核验的 R2 实际 diff，包括：

- `packages/llm/src/protocols/openai-responses.ts`：`57011df0ba831dcd4d834c03d36dfe87b5e0a38f`
- `packages/llm/test/provider/openai-responses.test.ts`：`e411b708fc703f0ec0e861299093498944f59d42`
- 本轮已核对的其余 24 个生产及测试文件。

允许主 agent 原样记录本轮独立审计 verdict，按 workflow 设置 `Status: verified`，并在完成提交前的工作区、索引和目标路径检查后，按照原始授权提交本任务变更。
~~~~
