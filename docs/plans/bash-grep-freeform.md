# Canonical Implementation Plan: Bash、Grep 自由文本输入与字符串数组文法

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户「第一批 Bash、Grep」及后续原话，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-18

这是此任务唯一实施规范。R1 实施前固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c`。全部设计、对比和验收相对此基线。

## 1. Verbatim Requirement

> 第一批	Bash、Grep	经常涉及多层转义，实际调用频率高
>
> 现在需要对这一些内容进行相应的处理。然后同时按照我的理解，这两个工具的修改，我当前不考虑 Write，也不考虑 Task，这些工具不是很常用，不是很需要常用转译，所以你可以结合这两个工具进行相应的一个支持。然后同时，对于你所说的那些签名兼容性等等一些东西，可以进行相应的一个支持。也就是在公共文法生成器中增加相应的一些支持。按照我的理解，相应的修改生产文件数量不超过六个文件。同时相应的测试修改行数大概不超过240行左右。生产文件的修改行数按照我的理解新增不超过120行。
>
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>
>
> 同时新建一个 plan，进行相应的逻辑流程。也就是在一个全新的 plan 里面去进行。

用户在测试边界选择中答「这是你应当考虑的事情。」随后补充「我去睡觉了，你自行进行，不要 question 我。」按本次 GOAL 合同分阶段独立审计、TDD、验证并仅提交目标文件，不推送。

F1 Bash command、F2 Grep pattern 走现有 Freeform/CFG；F3 公共文法支持简单字符串数组及其与字符串的联合；F4 限定范围、预算及交付。

## 2. Explicit Non-Goals

不扩展 Write、Task、MCP、Core V2 工具集、Chat Completions、模型清单、配置或权限。不是通用 JSON Schema 编译器，不处理任意联合、嵌套数组或对象。Execute 内嵌子调用仍是结构化 JS 参数。不承诺节省某个比例的 token；不改超时策略、Shell 执行、搜索或持久化。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `CONTEXT.md` 48–68、123–137 与 V1/V2 模块图 | Provider Turn、模型选项、原生续接元数据与执行授权分属不同层。 |
| `docs/adr/README.md`、`0001-triage-labels-and-team-assignment-coexist.md` | 唯一 ADR 限 issue 分派；无相关架构冲突。无 GLOSSARY.md。 |
| 根、`packages/{llm,opencode}`、`packages/opencode/{test,src/session/llm}` 的 AGENTS.md | 包内 Bun 测试与 typecheck、Effect Schema、实例 fixture、SDK/native 分层、不动 SDK 生成物。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md`、first-principles-planning、effect、tdd（含 tests、mocking） | 一条主路径、基线敏感断言、独立审计、中文必要注释。 |

## 4. Files and Evidence Read

下文 O=`packages/opencode`，L=`packages/llm`，C=`packages/core`。未特别标明的源码位于各包 `src`。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| O `tool/{shell.ts,shell/id.ts,shell/prompt.ts,shell/shell.txt,grep.ts,grep.txt}` | `bash` 覆盖实际 Shell；原生脚本、正则、过滤和参数限制，ask 在执行前。 | observed |
| C `shell.ts:436–471`、`tool/bash.ts:36,165–168`，O `session/system.ts:149` | 共享指导同时给会话与工具，当前无条件声称 JSON 解码一次。 | observed |
| O `tool/{tool.ts,registry.ts,json-schema.ts,code-mode.ts,apply_patch.ts}`、`session/tools.ts:320–328,624–670`、`provider/transform.ts:1516–1560,1599–1621` | 注册与 hook、schema 投影、权限过滤、目录与 direct 分流、发往模型的真实签名。 | observed |
| O `session/llm.ts:321`、`session/llm/{freeform,native-request,native-runtime}.ts` | 能力选择、SDK 请求投影与完成帧、native tool 定义与调用。 | observed |
| L `schema/{ids,messages}.ts`、`protocols/{openai-freeform,openai-responses}.ts` | 公开 JSON Schema、必填正文字段、选项文法、输入回放及流式传递。 | contracted |
| O `session/llm/request.ts:103–145`、`provider/transform.ts:1445–1502`、`session/llm.ts:366,403`、已装 `@ai-sdk/openai/src/responses/openai-responses-{language-model,options,prepare-tools}.ts`、SDK 离线请求 | allowedTools 由 options/plugin 到 openai 命名空间，SDK 对名单固定发 function。 | observed |
| L `test/provider/{openai-freeform,openai-responses}.test.ts`；O `test/session/{tools,llm,llm-native}.test.ts` | 真实协议、模型选择、原文及非法头、命令参数还原和 dispatch 既有回归。 | observed |
| O `test/tool/{registry,shell-prompt,shell,grep}.test.ts` | Registry fixture、原 JSON 字段描述、Shell 授权与搜索过滤。 | observed |
| §18 Bun + llguidance 探针，Effect 参考 `packages/effect/src/Schema.ts`；上游 `baa341e9b2eeeffc4dbe654f698d693bc50f88ab` 的 `packages/{ai/src/protocols/openai-freeform.ts,core/src/codemode/tool.ts,core/src/tool/plugin/patch.ts}` | 现有声明约定；上游未提供 Grep 联合类型实现，本地投影实测是 anyOf。 | observed |

## 5. Current Behavior

`ShellTool/GrepTool → Tool.init → ToolRegistry.tools → SessionTools.resolve → 模型可见 direct tool → SDK adapter.prepare 或 native-request → OpenAIFreeform.resolve → Responses`

O `tool/tool.ts:79–80,159–211` 保持原参数 decoder。Registry 对展示参数应用插件 hook，保留原生声明；同名外部工具不会由名称自动获得声明。模型可见工具按权限、用户和 Execute-only 筛选，direct 入口使用 ProviderTransform 后的 schema，内嵌 catalog 保持原签名。`FreeformTools.selected` 看模型、供应商、认证及配置；SDK 限 `.responses`，native 使用同一 resolver。格式不可用时原先就是 function。

`custom_tool_call → parse → SDK/native 原工具调用 → invoke → 原 decoder → ctx.ask → run/ripgrep.search`。流片段用于展示，完成值负责执行，历史由 `toRaw` 按当前输入、旧 header 和当前工具重投影；无重复解析或手工转义。Shell 原命令经解析、授权后执行；Grep 先校验、授权，再传 path、pattern、include、exclude 和 timeout。格式切换没有新异步任务或资源，取消、截断、进程清理、续接和错误行为保持原属主。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| `command`，可选 description、workdir、timeout、compress_output | ShellPrompt.parameterSchema | 必填字符串、其余是简单标量 | 所有由 ID bash 暴露的 Shell | ShellTool | observed |
| `pattern`，可选 path、include、exclude、timeout | Grep.Parameters | 两个过滤条件各为 string 或 string[]，允许空数组；pattern 不能为空由执行层保证 | direct grep | GrepTool | observed |
| `type:array,items:{type:string}`，或任一顺序的双分支 string 与该数组 anyOf | L ToolDefinition、投影后的 Grep | JsonSchema 为 Record，子项 unknown；工具仍有原始 decoder | resolve、args、description、parse、toRaw | 公共 Freeform | contracted |
| 格式未启用、只有 text、text+lark、其他不支持签名 | 选项和工具定义 | 由 selected/resolve 在请求前选择；无授权绕行 | 两条 Responses 适配 | 原适配器 | reachable |
| 选项头、原始反斜杠、换行、无效输入、已有 JSON 历史 | 模型和历史记录 | 保留 `// @options:` 首行协议，不改变原文；原始参数类型仍由工具校验 | 完成帧及历史投影 | 公共编解码和工具 decoder | reachable |
| 正文自身以 `// @options:` 起始，无其他参数 | 搜索协议字面量等 | JSON 原可直接传递；前缀在裸正文被排除 | 模型生成和历史 | 公共编解码 | observed |
| SDK `openai.allowedTools.toolNames` | 模型选项、chat.params | SDK 将名单条目固定标为 function，覆盖 toolChoice | Responses 请求 | SDK 适配器 | observed |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 支持格式时 Bash 和 Grep 正文各为未包装的原命令/正则，选项互不混入正文，指引与格式相符。 | F1/F2、§4 | registry、shell-prompt 仅覆盖原声明/参数 |
| I2 | 数组与联合按原类型生成选项、格式说明和合法示例；保留空数组、顺序、转义；不部分接受不可表示的联合。 | F3、§6 | openai-freeform 原标量和不可用签名 |
| I3 | 可用格式由模型和最终签名确定；历史和真实工具接收等价对象；保留 JSON、text-only、运行时拒绝和原权限。 | §5、§6 | 两组协议和工具回归 |
| I4 | 只新增这两个内置支持，预算内完成审计、验证与单次精准提交。 | F4 | Git 范围和门禁 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1 | 两个初始化器未声明正文，resolver 在能力选择后缺少入口；原共享指导假设脚本始终来自 JSON。 | O shell:843、grep:53；C shell:440 | §18 声明前无 custom，Bash 仅需声明即可产生 Lark。 |
| I2 | 即使给 Grep 加声明，`valueRule` 对 anyOf 和数组返回 undefined，`rules.length` 不匹配。`describe/sample` 也只能按标量给类型和示例。 | L openai-freeform:33–34,72–84,92–114 | §18 完整 Grep 签名不匹配；删除过滤字段无授权且丢能力。 |
| I1/I3 | 裸正文排除前缀，ff_line 最少一对，toRaw 无选项直接返回正文 | L lineGrammar、describe、toRaw | §18 P，切到 custom 后将丢失无选项的保留前缀输入 |
| I3 | SDK 请求选项声明 function 子集时，原 prepare 仍把名单内已声明 Freeform 的工具转为 custom | O FreeformTools.adapter.prepare | §18 S，基线两工具原来均为 function |
| I4 | 当前约束须保留，非独立缺陷。 | 现有 owner | §5 |

这是新增能力。缺声明/缺参数类型为 origin，Registry 与两条协议是传播，最终仅发 JSON 为表现。不会改 Shell 的转义算法或在 Grep 收到参数后推断模型意图。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 选择正文 | 两个 Tool 定义 | 既有 freeform 可选元数据 | 唯一知道哪个字符串为正文 | provider 不猜工具名 |
| 选项语法与展示 | L OpenAIFreeform | 给可表示的 schema 发匹配的参数头、说明和样例 | 两个 runtime 都走这里 | 插件、工具和 Session 无需新 codec |
| Shell 通用文字 | C Shell.guidance | 系统及工具均说明正确引用 | 两者共享这一句 | 参数 schema 的 JSON 说明本就只在结构化接口可见 |
| 执行及校验 | 既有 Tool、权限及执行层 | 处理实际对象 | 已包含上限、权限、报错 | 文法只约束形状 |
| SDK 白名单的引用类型 | FreeformTools.adapter.prepare | 以最终 SDK 选项选择匹配的声明与历史投影 | 在建立 custom 集合前决定 | 不改依赖、原生协议或工具本身 |

## 10. Single Approved Primary-Path Design

1. 两个 V1 原生工具在 `parameters` 旁分别声明 `freeform: { type: "text", field: "command" }` 和 `field: "pattern"`。C `Shell.guidance` 将 JSON 解码一次的说明限定为 JSON 参数，保留原生引号、换行和多行指导。正文提示由已有 custom `args` 追加；不要向 JSON 模型追加协议选项。`command.description` 是原 JSON/目录签名，保留。
2. 沿用 `freeformField` 必填字符串、`resolve` 全字段可表示才启用。L 的私有选项形状识别仅新增简单字符串数组与精确双成员 `anyOf`（string、string[]，不依赖顺序）。用现有 record 守卫/Schema 检查子结构，不以仅命中其中一支代替整组支持。不递归扩展对象、任意 union 或 type 数组。原 enum、标量规则保持。
3. 复用原 JSON string token 构造 Lark 数组：`"[" " "* (S (" "* "," " "* S)* " "*)? "]"`，S 代表原字符串 token；联合以括号包住字符串或该数组，避免破坏 ff_pair 的优先级。类型名 `string[]` 和 `string | string[]` 与样例（字符串数组）共享同一判定，避免 `undefined` 或数字样例；其余示例与描述保持原行为。必要时将格式化逻辑放进相邻私有函数。无公开接口扩展、依赖或配置。
4. `// @options:` 仍是首行协议保留前缀；正文按现有规则原样传递，不 trim、不二次 unescape、不将数组转为字符串，原 JSON decoder 处理选项。对带选项且所有选项均可省的 text 正文，ff_line 允许空对象（把原 pair 列表设为可选）；说明正文以保留前缀起始且无参数时使用 `// @options: {}` 首行。`toRaw` 仅在有此选项协议且正文碰前缀时不提前返回无选项裸值，让原 header 匹配/生成逻辑保留或产生空对象头。原 parse 已能解空对象。不改变必填选项、纯单字段/patch 或非 text 文法。保留 metadata.header、执行权限与原始 schema。
5. 在 SDK `adapter.prepare` 已有 `.responses` 分支读最终 `params.providerOptions.openai.allowedTools.toolNames`，仅名单引用的 function 在建立 custom map 前保留原类型；不按工具名写死，不修改选项或取消名单，未被点名工具仍按原能力处理。复用现有 map 同步历史、增量、完成值。仅 `@ai-sdk/openai` 可被 selected 启用，其他供应商和 native 不新增选项处理。无模型能力或签名不匹配仍预选 JSON；仅 text 走无 Lark 的既有文本协议。无重试、无替代解析、无额外执行。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 声明、数组及联合语法/展示、共享提示、保留前缀空选项头 | 新 | primary-contract branch | yes | 约 90% 新决策 | 实施 |
| SDK 明确限定 function 引用时保留对应类型 | 新 | pass-through | yes | 约 10% | 实施 |
| 原标量、text-only、HTTP/WS、SDK/native、历史 | 已有 | primary-contract branch | yes | 原分支 | 保留 |
| 未启用/不可表示走 JSON，内嵌 JS 原对象 | 已有 | pass-through | yes | 无新增 | 保留 |
| 非法头、参数错误和权限拒绝 | 已有 | diagnostic | no | 新增 0% | 保留 |
| 静默删过滤条件、失败后改发 JSON、重写正则 | 未采用 | forbidden fallback | 不允许 | 0% | 拒绝 |

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 无旧备用实现 | JSON 是受支持入口 | 新增声明，不废弃 JSON | 仅提取复用原字符串 token；替换过宽的 JSON 指引 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| F1/I1/I3 | bash 注册 → Responses 参数 → 原命令 | O shell.ts、C shell.ts | A、Shell/SDK/native 回归 |
| F2/I1/I3 | grep 注册 → pattern + filters → 原对象 | O grep.ts、L openai-freeform.ts | D、grep/两条协议回归 |
| F3/I2/I3 | 签名 → 文法/说明 → 编解码与回放 | L openai-freeform.ts | B、C、§18 正反 matcher，原不支持签名测试 |
| I1/I3 | 无选项前缀原文、SDK function 白名单 | L openai-freeform.ts、O session/llm/freeform.ts | E、F、D、§18 P/S |
| F4/I4 | 限定声明、单提交 | §15 | Git numstat、diff、审计、提交前后状态 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| `command` / `pattern` 声明 | F1/F2 | §8 | 自动识别仅单字段，且声明为 opt-in |
| 共用提示明确 JSON 适用条件 | F1/I1 | §4、§9 | 现有通用文字与原文模式冲突，改参数说明触达不到 custom |
| 字符串 token 复用、数组及联合判定和规则 | F3/I2 | §18 | 旧规则只支持标量；任一字段失败即无法发送 custom |
| 同形说明及示例 | F3/I2 | describe、sample | anyOf 无 type，旧示例收到非标量会按数字生成 |
| 空参数头的可生成性、说明、回放 | F2/I1/I3 | P | 原有无选项语法无法表示前缀字面量；不能强加其他参数 |
| 名单引用类型相容 | F1/F2/I3 | S | SDK 固定发送 function，必须在选型时处理 |

## 15. File-Level Change Plan

| File | Change | Responsibility | Expected delta |
| --- | --- | --- | --- |
| O `src/tool/shell.ts` | modify | command 声明 | +1 |
| C `src/shell.ts` | modify | 限定共享 JSON 说明 | +1/-1 |
| O `src/tool/grep.ts` | modify | pattern 声明 | +1 |
| L `src/protocols/openai-freeform.ts` | modify | §10 公共规则、签名说明和保留前缀 | +35–68/-5–13 |
| O `src/session/llm/freeform.ts` | modify | SDK 声明类型与名单保持一致 | +3–8 |
| L `test/provider/openai-freeform.test.ts` | modify | B/C/E | +45–85/-2 |
| O `test/tool/registry.test.ts` | modify | A/D | +40–85 |
| O `test/session/llm.test.ts` | modify | F | +25–45 |
| `docs/plans/bash-grep-freeform.md` | add | 本计划与审计记录 | 文档 |

## 16. TDD Behavior Slices

用户委托选择公开 seam。Registry 用现有 `withCodeMode.instance` 取 `ToolRegistry.tools`、`ToolJsonSchema.fromTool` + 公开 `OpenAIFreeform.resolve/args/parse/toRaw` 验证真实定义，具体 OpenAI 最终投影另按 §18 运行。L 复用现有公开工具 fixture，独立字面量预期；不测试私有方法，不手写第二份编译器。

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| E | 可选参数 text 的前缀正文可用空头生成、按原值回放 | 现有 toRaw 丢空头，Lark 和提示均不支持 | §10.4，更新原有精确文法和说明预期，保留全量断言 | 无选项不加假参数 |
| F | 公开 adapter + 真实 `createOpenAI().responses().doStream` 离线 fetch，传带声明的 bash、grep 及未列名的 execute，核对实际 tools 和 required tool_choice | 直接提供已声明 fixture 即在基线产生不匹配 | §10.5 | 原名单语义、混合格式 |
| A | Bash 暴露 Lark 参数头，说明对 JSON 有条件，原生命令 CRLF、引号、反斜杠及可选元数据还原 | 无声明且指导无条件 | Bash 声明与共用指引 | 参数头不进命令 |
| B | 非工具名特判的 string[] 选项，文法、正确描述与示例、空/多字符串回放 | 不支持数组 | 字符串数组规则和展示 | 保留转义/顺序 |
| C | string 与 string[] 的 anyOf，两种顺序、类型说明、字符串/数组选项往返 | 不支持联合 | 精确识别与组合 | 单值不变数组，非法成员通过离线实验检查 |
| D | Grep 真实模式、组合过滤和原始正则投影，带/不带参数头，包括无选项前缀字面量 | 无声明且签名不支持 | Grep 声明 | 反斜杠、数组、旧内容回放 |

每个切片在前一个转绿后单独开始。§18 离线补足仅格式变化、拒绝边界等对照，不为仅中间实现引入的故障新增断言。

## 17. Comments

默认无新注释；仅不可由命名和测试说明的必要原因用中文。

## 18. Verification

计划阶段已在 O 执行内存 `bun -e`：`ShellPrompt.render("pwsh","win32",… ).parameters` / Grep `Parameters` → `ToolJsonSchema.fromSchema` → `ProviderTransform.schema`（openai/gpt-6.1-sol，@ai-sdk/openai）→ `OpenAIFreeform.resolve`，formats text+lark。两者无声明时 undefined；模拟声明 Bash 得 Lark，Grep 仍 undefined，include/exclude 实测为 §6 的 anyOf。无修改仓库、业务数据或依赖清单。

隔离文法探针 P：O 下 `bun -e '<上述投影，逐行输出 JSON {name,g: F.grammar(entry).definition,raw}>' | uv run --no-project --with llguidance==1.10.1 python -c '<以下匹配步骤>'`。计划阶段仅对尚不可生成的 Grep 联合在内存中将两个过滤选项暂投影为 string，从生成文法取原 S，将两处 S 替换为 §10 `(S | 数组)`，其余不动。Bash 直接用真实生成结果。验证时必须使用两者真实输出，不替换规则或 schema。LLTokenizer(TokenizerWrapper) 以 bytes 0–255 为词表，256 为 EOS；LLMatcher.grammar_from_lark 编译，校验 `validate_tokens(utf8字节+[256])` 等于完整长度才算接受。与字面量对象对照 `parse` 和保留头的 `toRaw`，`Schema.is(parameters)` 检查原始输入和超时。

| 输入矩阵 | 预期及已观察 |
| --- | --- |
| 各工具无头 `\w+\b`、timeout 10、完整参数（Bash 绝对路径/description/false、双引号 CRLF 脚本；Grep 路径和两种过滤、`\badd\s*\(`）；非法浮点 timeout、未知键 | 两者 3 接受/2 拒绝，完整输入可无损往返 |
| Bash 压缩项为字符串 `"false"` | 拒绝，共 3/3 |
| Grep 空数组有无空格、include 单值 + exclude 数组含转义引号/反斜杠、多项数组；include 是 null、混入数字、布尔、对象、嵌套、尾逗号、前逗号、数字数组 | 共 7 接受/10 拒绝 |

首次探针以为 CFG 会拒绝 0 和 -1，实测会接受；`sanitizeOpenAISchema` 已在投影时去掉整数范围，真实参数 schema 均拒绝两者。故分别检查文法形状和原 decoder 数值边界，不在下游重建约束。验收再核实不支持的联合不启用，数组单独签名、反序联合和 text-only/关闭行为。

P 追加实测：`// @options: {}` 换行后正文 `// @options:` 在原 ff_line 被拒绝。只在内存中将 pair 列表改为可选后，Bash 4 正 3 反、Grep 8 正 10 反全部符合。实施后用真实输出重跑。

S：O `bun -e` 使用 `ProviderTransform.providerOptions`、`FreeformTools.adapter.prepare` 和真实 `createOpenAI({fetch}).responses("gpt-5.4").doStream`，仅 HTTP 边界返回本地 SSE。输入均带 text 声明的 bash、grep、execute，`allowedTools:{mode:"required",toolNames:["bash","grep"]}`。实测原声明三者 custom，引用却固定为两个 function；模拟在选型时保留名单工具后声明为 function/function/custom 且引用不变。实施用 F 覆盖。

| Command | Working directory | Evidence |
| --- | --- | --- |
| `bun test test/tool/registry.test.ts -t Freeform` | O | A、D |
| `bun test test/provider/openai-freeform.test.ts` | L | E、B、C 及旧格式 |
| `bun test test/session/llm.test.ts -t Freeform` | O | F/S 及原 SDK |
| P（上文，实际 schema 和文法） | O | 真实 OpenAI 投影和 grammar |
| `bun test test/provider/openai-freeform.test.ts test/provider/openai-responses.test.ts test/provider/openai-chat.test.ts` | L | 编解码、HTTP/WS 完成/错误、JSON 路径 |
| `bun test test/tool/registry.test.ts test/tool/shell-prompt.test.ts test/tool/grep.test.ts test/tool/shell.test.ts` | O | 真实工具、Shell 授权与搜索 |
| `bun test test/session/tools.test.ts test/session/llm.test.ts test/session/llm-native.test.ts test/session/system.test.ts test/session/execute.test.ts` | O | 目录与 direct、SDK/native、系统提示和嵌套调用 |
| `bun test test/shell.test.ts test/tool-bash.test.ts` | C | 共用指导与 V2 原行为 |
| `bun typecheck` | O、L、C 各自目录 | 类型 |
| `git diff --check 94326a224577f5e4360674d9ebd523a260e65b9c -- <§15 路径>`、`git diff --numstat` 同范围；常规提交 hook | 根 | 范围、空白、预算及规则；未追踪文档提交前单独 add |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added / modified / deleted | 1 文档 / 8 / 0 | 5 生产、3 测试 |
| Production lines | 新增 41–79，删除 6–14 | ≤6 文件、≤120 新增 |
| Test lines | 112–217 | 含增删控制约 240 内 |
| Generated lines | 0 | 无公共 HttpApi/协议生成变化 |

## 20. Real Risks and Open Decisions

真实服务端文法接受范围、推理质量和计费不作在线验证。现有 `// @options:` 是保留首行，正文以它开头时需显式选项头；此能力不重定义协议。文法不代替工具 validator，尤其 timeout。

### Open Decisions Requiring the User

无。用户委托自行确定测试与执行。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| FU-01：原生 Responses 路径尚未映射 SDK 的 `allowedTools` 选项。 | O native-runtime.ts:118–123、L openai-responses.ts:515–557 | 仅依据 request.toolChoice 生成 tool_choice；原有工具权限过滤仍然生效 | implementation 1 |

### Rejected Speculation

没有证据支持为任意 JSON Schema、未知未来工具或其他 API 设计新语法，不引入通用递归编译器或新的模型选项。

## 21. Audit Contract

独立 auditor 按 policy 和用户原文逐轮重建完整影响范围，检查基线至终态的全部适用设计、每个实际 diff hunk、可达性、责任、双向映射、质量、回归和替代路径。缺失必需实施细节或实现超出批准范围则 BLOCK。复审按 Re-audit Rounds 规则。仅原样记录精确版本的 No blocking findings 和 APPROVE 才放行。方案最多 6 轮，实现最多 3 轮，连续调用失败 3 次记 independent-audit-unavailable，不自代审。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | §4、6、8–11、13–16、18、19 | B-01 SDK 白名单保留 function；B-02 无选项保留前缀用空对象头，P/S 均已隔离验证 | I1/I3 不变；新增上述两处协议选择及 E/F，增加 O src/session/llm/freeform.ts、test/session/llm.test.ts；无新状态 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02 | 无 | BLOCK | ses_d79c42f10ffeRbxknccoeLGws1 |
| 2 | R2 | yes | No blocking findings | 无 | APPROVE | ses_d79c42f10ffeRbxknccoeLGws1 |

### R1 / Round 1

> ## Blocking findings
>
> ### B-01 SDK 的 `allowedTools` 与新增 custom 工具声明不一致
>
> - Violated invariant: I3，已有工具选择配置与最终发送的工具签名必须兼容。
> - Evidence class: reachable
> - Producer and execution path: 用户模型选项或 `chat.params` 插件可提供 `allowedTools: { toolNames: ["bash", "grep"], mode: "required" }`。该选项经请求合并、`ProviderTransform.providerOptions` 到达 SDK。R1 将两个工具转换为 custom，但当前 SDK 将白名单中的工具固定编码为 function。
> - Source evidence: `packages/opencode/src/session/llm/request.ts:103–104,127–145`；`packages/opencode/src/session/llm.ts:366,403`；`packages/opencode/src/session/llm/freeform.ts:61–81`；`packages/opencode/node_modules/@ai-sdk/openai/src/responses/openai-responses-options.ts:363–378`、`openai-responses-prepare-tools.ts:288–301,332–344`；实际运行产物 `dist/index.mjs:5179–5195`。[OpenAI 工具选择合同](https://developers.openai.com/api/docs/guides/function-calling)要求 `allowed_tools` 引用已声明的工具子集。
> - Canonical-plan evidence: §5、§7 I3、§10、§11、§15、§18。
> - Responsibility owner: SDK Responses 请求适配层 `FreeformTools.adapter.prepare`，该层同时拥有最终工具声明和请求选项。
> - Concrete behavioral consequence: 请求声明 `{type:"custom",name:"bash"}`，同时限制模型只能选择 `{type:"function",name:"bash"}`；Grep 同理。原有白名单引用的工具类型从请求中消失，尤其在 `required` 下没有匹配的已声明工具。
> - Pre-R1 baseline behavior on the same path: Bash、Grep 均没有 Freeform 声明，保持 function，与 SDK 白名单完全匹配。
> - Round basis (later rounds): 首轮全范围审计。
> - Minimal correction direction: 在 SDK 声明转换的现有决策点保持白名单引用与实际工具类型一致，并使用包含受限和非受限工具的真实请求投影验证，禁止删除白名单或失败后重新请求。
>
> ### B-02 Grep 无选项调用无法表达以保留前缀开头的原始正则
>
> - Violated invariant: I1、I3，原始正则和原有可选参数组合应能等价表达。
> - Evidence class: observed
> - Producer and execution path: 合法调用 `grep({ pattern: "// @options:" })` 可用于搜索本仓库的协议实现及测试。独立调用现有 Grep 得到 28 个匹配、`partial: true`、`timedOut: false`。R1 启用 Lark 后，裸正文由 `ff_plain` 排除这个前缀，显式选项头又至少要求一个 `ff_pair`。
> - Source evidence: `packages/opencode/src/tool/grep.ts:27–44,76–92,129–135`；`packages/llm/src/protocols/openai-freeform.ts:57–65,118–124,134–145,151–158`；`packages/llm/test/provider/openai-freeform.test.ts:93,160–168`。
> - Canonical-plan evidence: §6、§7 I1/I3、§10 第 4 项、§16 D、§18、§20。
> - Responsibility owner: 公共 Freeform 的首行文法、说明与回放投影。
> - Concrete behavioral consequence: `// @options:` 不能作为无头输入生成，`// @options: {}\n// @options:` 又因空对象不含 `ff_pair` 被文法拒绝。为通过文法强加 `path`、过滤器或 `timeout` 会改变原参数对象及授权元数据；现有 `toRaw` 还会在选项为空时直接返回正文。§20 所述显式选项头无法完整解决该场景。
> - Pre-R1 baseline behavior on the same path: Grep 的 JSON function 签名可以直接传递该非空正则，仅 `pattern` 必填，其他参数均可省略。
> - Round basis (later rounds): 首轮全范围审计。
> - Minimal correction direction: 在既有首行协议内为无选项的保留前缀正文提供无歧义的合法表示，使文法、说明和回放一致，并通过真实 Grep 签名及 matcher 验证。
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> 无独立于上述阻塞项的新增事项。
>
> ## Rejected speculation
>
> - 不要求扩展任意 JSON Schema 联合、嵌套数组、Write、Task 或其他工具。
> - 不要求在公共文法重复实现 `sanitizeOpenAISchema` 已移除的数值范围；真实工具 decoder 仍拥有运行时校验。
> - SDK 已对 `custom_tool_call` 完成帧限定 `status: "completed"`，native 有对应的完成和取消处理，无需增加第二套完成帧判断。
> - 不将线上模型效果、具体 token 节省比例或未经证实的服务端文法限制列为放行条件。
>
> ## Requirement and traceability coverage
>
> 已按固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 全范围审计 R1。
>
> | 范围 | 结论 |
> |---|---|
> | F1 Bash | 初始化声明和共享 Shell 指引归属正确；受 B-01 影响。 |
> | F2 Grep | 原始 pattern、过滤器及运行时 decoder 链路明确；受 B-01、B-02 影响。 |
> | F3 公共文法 | 实际签名为字符串与字符串数组联合，扩展 `valueRule`、类型说明和示例具有直接依据。 |
> | F4 范围及预算 | 计划中的 4 个生产文件、2 个测试文件及预估行数符合用户预算；修订后需重新核对。 |
> | TDD 与验证 | A–D 能检出基线缺失的能力；当前验证矩阵遗漏上述两条兼容路径。 |
>
> ## Primary-path and fallback verdict
>
> 工具声明、公共文法、SDK/native 协议适配和原工具执行构成合理的单一主路径。R1 未引入失败后切换 JSON、重复解析、权限绕行或其他备用成功路径。两项阻塞都应在现有职责边界内处理。
>
> ## Release verdict
>
> **BLOCK — R1，Plan audit，第 1 轮，full-scope。**
>
> 保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，记录 B-01、B-02 的处理及验证结果，递增 revision 后重新进行全范围审计。

### R2 / Round 2

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> 无。
>
> ## Rejected speculation
>
> - 不扩展任意 JSON Schema 联合、嵌套数组、Write、Task 或其他工具。
> - 不在公共文法重复实现运行时 decoder 已承担的数值范围校验。
> - 不为 SDK 白名单增加重试、备用请求或新的配置项。
> - 不将线上推理质量、计费和未经证实的服务端文法限制纳入本次放行条件。
>
> ## Requirement and traceability coverage
>
> 已按固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 对 `docs/plans/bash-grep-freeform.md` R2 完成全范围复审。
>
> | 范围 | 审计结论 |
> |---|---|
> | F1 Bash | `packages/opencode/src/tool/shell.ts:841–844` 声明正文，`packages/core/src/shell.ts:436–440` 调整共享指引，原参数校验、授权及执行路径保留。 |
> | F2 Grep | `packages/opencode/src/tool/grep.ts:24–53` 的完整签名得到支持，保留过滤器单值、数组及省略语义。 |
> | F3 公共文法 | `packages/llm/src/protocols/openai-freeform.ts:26–114` 是签名识别、文法和说明的正确归属。数组及精确双成员联合共享现有 JSON 字符串语义。 |
> | F4 范围与预算 | 5 个生产文件，预计新增 41–79 行；3 个测试文件，预计修改 112–217 行。符合原始预算，实施阶段以实际 diff 复核。 |
> | 测试与验证 | E、F、A–D 均有基线可检出的行为差异。§18 的 P/S 探针、包内回归及类型检查覆盖新增能力与兼容路径。 |
>
> **上一轮阻塞项复核：**
>
> - **B-01：已解决。** §10.5 在 SDK `prepare` 建立 custom 集合之前保留白名单所引用的 function 类型。该决策与已安装 SDK `openai-responses-prepare-tools.ts:332–344` 的实际编码一致，未列名工具继续独立选型。F 使用真实 SDK 请求投影验证混合声明。
> - **B-02：已解决。** §10.4 在全部选项可省略的 text 协议中允许空对象头，同步调整说明和回放；现有 `parse` 已支持空对象。E、D、P 分别覆盖公共接口、真实 Grep 签名和文法接受性。必填选项、纯单字段及非 text 文法保持原合同。
>
> R2 的两项增量均用于避免直接启用 Bash、Grep Freeform 后相对基线产生的兼容回归。撤回任一增量都会重新引入对应问题；当前设计直接修改既有决策点，没有增加独立状态或替代实现。
>
> ## Primary-path and fallback verdict
>
> 通过。工具声明、最终签名投影、公共 Freeform 编解码、SDK/native 适配和原工具执行保持单一权威路径。白名单类型选择属于请求发送前的合同分支；空对象头属于既有首行协议的可表示性扩展。两者均不构成失败后的 fallback。
>
> 新增诊断决策占比为 0%。无权限绕行、重复解析、过滤参数删除或新增执行路径。
>
> ## Release verdict
>
> **APPROVE — R2，Plan audit，第 2 轮，full-scope。**
>
> 仅批准 `docs/plans/bash-grep-freeform.md` 的精确 R2。可原样记录本轮 verdict，并设置 `Status: approved`、`Approved revision: R2`、`Implementation allowed: yes`。本结论仅放行方案，实际实现仍须独立审计。

## 23. Implementation Evidence

### Actual Files and Diff

相对 `94326a224577f5e4360674d9ebd523a260e65b9c`：

| 路径（相对 packages） | 增/删 | 对应行为 |
| --- | --- | --- |
| `core/src/shell.ts` | +1/-1 | 共享指导把一次解码限定在 JSON 参数 |
| `llm/src/protocols/openai-freeform.ts` | +44/-14 | 构建选项签名、数组及联合文法、示例，消除首行歧义 |
| `opencode/src/session/llm/freeform.ts` | +7/-1 | 保持 SDK 名单与声明同型 |
| `opencode/src/tool/shell.ts`、`opencode/src/tool/grep.ts` | +4/-0、+1/-0 | 原生工具声明 |
| `llm/test/provider/openai-freeform.test.ts` | +44/-1 | E、B、C |
| `opencode/test/session/llm.test.ts` | +36/-0 | F |
| `opencode/test/tool/registry.test.ts` | +65/-0 | A、D |

生产 5 文件 +57/-16，测试 3 文件 +145/-1。仅另加此文档，无生成物、依赖变更或历史迁移。原有 6 个暂存文件与本次无关。

### Red-Green Test Evidence

按 §18 的窄测命令，依次进行，每次绿后再开始下一项：

| 切片 | 红测 | 最小实现后 |
| --- | --- | --- |
| E | 无选项时丢头，原 ff_line 不允许空头，10 过 2 失败 | 适用 text 声明中空头可表达、指引与回放一致，12 过 |
| F | SDK 实际请求中名单引用的两个 function 均被转成 custom，1 过 1 失败 | 仅引用项保留 function，2 过 |
| A | Expected Freeform bash，1 过 1 失败 | 声明和指引后 2 过 |
| B | 数组选项触发 Expected custom tool，12 过 1 失败 | 复用原字符串规则及数组类型描述、示例后 13 过 |
| C | 联合触发 Expected custom tool，13 过 1 失败 | 两种分支顺序均可表示，14 过 |
| D | Expected Freeform grep，2 过 1 失败 | 声明后 3 过 |

### Verification Commands and Results

§18 四组包内回归（按表中顺序）L 105 过，O 工具 327 过，O 会话 181 过，C 35 过 1 跳过，共 648 过、0 失败。C `bun test test/shell.test.ts -t "preserves native script and startup behavior" --verbose` 复核 1 过 1 跳过，既有 `skipIf(!file)` 对应本机缺 zsh。`bun typecheck` 在 L、C 直接通过，O 首次报测试 HTTP 替身缺 Bun preconnect 和 JSONSchema7 缺索引签名；按现有测试提供 preconnect 并按 SDK 做 schema 对象展开后 O 通过，O 会话整组及 `bun test test/tool/registry.test.ts`（22 过）已在修正后运行。根目录对八文件执行 §18 diff --check 通过、--numstat 见上；新文档用 `git diff --no-index --check` 为新增差异返回 1，无空白问题，暂存后再核验。

第一次实现放行后在根目录常规 `git commit --only` 被 commit-msg 拒绝，未生成提交。SDK 适配器、Shell 声明和 registry 测试的新增行平均长度过大，改用分行表达；`listOption` 明确返回 undefined；`toRaw` 提前返回无选项协议的正文，沿用 `decodeLine` 统一判断历史头是否为字符串，降低圈复杂度。属同一 R2 路径的质量修正。修正后重新执行 §18 四组测试（105、327、181、35 通过，既有 zsh 跳过 1，0 失败）、三个包 typecheck、P 的 25 个正反样本和目标路径 diff --check，均符合预期。实际 diff 重新送完整实现审计。

### Original Feedback-Loop Result

新增能力。§18 P 直接使用当前两工具实际 ProviderTransform 投影和 `F.grammar` 输出，无规则替换。llguidance：Bash 4 正 3 反、Grep 8 正 10 反全部符合，包括空选项头后紧接保留前缀，原工具 schema 接受完整对象，均拒绝 0、负 timeout。附加矩阵：单独 string[] 和正反两种 anyOf 各用 matcher 核验空数组、字符串数组、标量可用性与数字元素拒绝；不支持的三成员联合、string 或 object、嵌套数组仍不转换。text-only 的选项无文法且可回放，空能力不转换。§18 S 已落入 F 的真实 SDK 请求测试。

### Actual Secondary and Replacement Path Inventory

§11 新增决策全部归可表示签名及提示、前缀正文和 SDK 名单选择，原有 JSON 与其他协议保留；新增诊断 0%，替代成功路径 0。原 JSON 字符串 token 已统一复用，旧无条件解码措辞已替换；未引入工具内转义、重试或新权限路径。

### Remaining Unverified Items

未调用付费模型，未测线上采样、服务端约束或实际成本；本机 zsh 启动行为未跑。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | No blocking findings | 无；FU-01 (Follow-up) | APPROVE | ses_d79ade075ffeyj34sW1ME3EfkB |
| 2 | R2 | yes | No blocking findings | 无；FU-01 (Follow-up) | APPROVE | ses_d79ade075ffeyj34sW1ME3EfkB |

### R2 / Round 1

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> **FU-01：原生 Responses 路径尚未映射 SDK 的 `allowedTools` 选项。**
>
> - Evidence class: reachable。
> - `packages/opencode/src/session/llm/native-runtime.ts:118–123` 分别传递 `toolChoice` 和 `providerOptions`，`packages/llm/src/protocols/openai-responses.ts:515–557` 仅依据 `request.toolChoice` 生成 `tool_choice`。
> - 基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 在同一路径已有此行为，相关文件与基线一致。本次 SDK 声明兼容修改未扩大该问题，原有工具权限过滤仍然生效。
> - 该事项超出本次 Bash、Grep Freeform 支持范围，记录为 Follow-up，不进入本次 invariant 或实施范围。
>
> ## Rejected speculation
>
> - 不要求为任意 JSON Schema 联合、嵌套数组或未来工具增加通用文法编译器。
> - 不要求文法重复实现原工具 decoder 负责的 timeout 数值范围校验。
> - 不要求增加 SDK 重试、备用请求、第二套解析器或新的模型配置。
> - 不将未实测的线上采样效果、计费变化和服务端文法限制作为此次放行条件。
>
> ## Requirement and traceability coverage
>
> 已对 `docs/plans/bash-grep-freeform.md` 精确 R2、固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 至当前工作区的全部任务相关 diff hunk 完成全范围实现审计。
>
> | 范围 | 审计结果 |
> |---|---|
> | F1 / I1 Bash | `packages/opencode/src/tool/shell.ts:844` 声明 `command` 正文；`packages/core/src/shell.ts:440` 修正共享指引。原参数解析、权限检查、进程执行与清理保持原路径。A 覆盖多行、CRLF、反斜杠和全部可选参数。 |
> | F2 / I1 Grep | `packages/opencode/src/tool/grep.ts:54` 声明 `pattern` 正文。原过滤器类型、授权元数据、搜索参数及超时执行语义保持。D 覆盖裸正则、组合过滤和保留前缀。 |
> | F3 / I2 公共文法 | `packages/llm/src/protocols/openai-freeform.ts:57–141` 复用原 JSON 字符串规则，支持字符串数组和双成员联合，类型说明及示例使用同一判定。B、C 覆盖两种分支顺序、数组顺序、空数组和转义。 |
> | I3 格式与历史兼容 | 公共解析、历史回放、SDK 和 native 完成帧继续使用原有接口。模型能力关闭、不可表示签名和 Execute 内嵌调用保留原合同。 |
> | I4 范围与预算 | Git 实测生产 5 文件、+45/-10；测试 3 文件、+133/-1；另新增 canonical plan。符合用户预算，Write、Task 未扩展。 |
>
> **R2 增量复核：**
>
> - **方案 B-01：已解决。** `packages/opencode/src/session/llm/freeform.ts:62–86` 在建立 custom 映射之前保留白名单引用的 function 声明。已核对安装 SDK 的 `openai-responses-prepare-tools.ts:332–344` 和实际运行产物 `dist/index.mjs:5179–5195`，名单确实固定编码为 function。F 使用真实 SDK 请求投影验证混合声明。
> - **方案 B-02：已解决。** `packages/llm/src/protocols/openai-freeform.ts:57–70,112–123,163–176` 对全部选项可省略的 text 协议统一处理空对象头、说明和回放。E、D 覆盖正文保留前缀及历史还原。必填选项和非 text 文法保持原行为。
>
> 撤回上述任一增量都会重新引入对应的兼容回归。两项均直接修正既有决策点，未引入新状态。
>
> **验证证据：** A–F 的实际测试与基线差异相符，能够检出基线缺失的能力。计划 §23 记录四组回归共 648 通过、0 失败、1 项既有 zsh 环境跳过，三个包的 `bun typecheck` 均通过。独立审计执行的 `git diff --check` 通过，并从实际源码提取字符串和数组规则进行隔离词法验证，6 个合法输入和 9 个非法输入均符合预期。本轮审计未重新运行 Bun 套件或完整 llguidance matcher；对应运行结果引用 §23。线上模型及 zsh 启动行为仍属明确未验证项。
>
> ## Primary-path and fallback verdict
>
> 通过。
>
> 工具声明 → Registry → SessionTools → 最终签名投影 → 公共 Freeform 编解码 → SDK/native Responses → 原工具 decoder、授权和执行，保持单一权威语义路径。
>
> 白名单保留 function 属于发送前的协议兼容选择；空对象头属于既有首行协议的可表示性扩展。新增诊断决策占比为 0%，新增备用成功路径为 0。
>
> 原 JSON 字符串规则已统一复用，过宽的共享 JSON 指引已替换。无待删除的旧替代实现，未引入失败后改发 JSON、重复解码、过滤参数删除或权限绕行。
>
> ## Code quality verdict
>
> 通过。
>
> 实际生产及测试改动均能映射至批准的 R2 §10、§15、§16。新增私有判定由文法、说明或示例复用；SDK 兼容逻辑位于对应适配器。新增中文注释准确说明外部协议约束。
>
> 未发现新增不安全类型断言、错误吞没、无关重构、依赖扩张、配置变更、生成物或迁移。既有精确文法与说明断言保留完整性。工作区另有 6 个与本任务无关的暂存文件，不属于此次放行范围。
>
> ## Release verdict
>
> **APPROVE — R2，Implementation audit，第 1 轮，full-scope。**
>
> 仅放行本次审计的精确 R2 及其实际任务相关 diff。FU-01 保持 Follow-up 分类。可将本轮 verdict 原样记入 canonical plan §24，并按合同更新为 `Status: verified`。

### R2 / Round 2

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> **FU-01：原生 Responses 路径尚未映射 SDK 的 `allowedTools` 选项。**
>
> 保留第 1 轮的 Follow-up 分类。`packages/opencode/src/session/llm/native-runtime.ts:118–123` 和 `packages/llm/src/protocols/openai-responses.ts:515–557` 与固定基线一致。原生路径仍依据 `request.toolChoice` 生成 `tool_choice`，现有权限过滤继续生效。本轮修改未扩大该问题，无需纳入当前实施范围。
>
> ## Rejected speculation
>
> - 不扩展任意 JSON Schema 联合、嵌套数组、Write、Task 或其他工具。
> - 不在公共文法重复实现工具 decoder 已承担的数值范围校验。
> - 不为历史头增加第二套解析器，也不为 SDK 兼容性增加重试或备用请求。
> - 不将未实测的线上采样效果、计费及服务端文法限制作为放行条件。
>
> ## Requirement and traceability coverage
>
> 已对 `docs/plans/bash-grep-freeform.md` 精确 R2、固定基线 `94326a224577f5e4360674d9ebd523a260e65b9c` 至当前实际工作区的全部任务相关 diff hunk 完成第 2 轮全范围实现审计。
>
> | 范围 | 审计结果 |
> |---|---|
> | F1 / I1 Bash | `packages/opencode/src/tool/shell.ts:844–847` 声明 command 正文，`packages/core/src/shell.ts:440` 限定 JSON 指引。A 覆盖原生命令、CRLF、反斜杠和可选参数。原解析、授权及执行路径保持。 |
> | F2 / I1 Grep | `packages/opencode/src/tool/grep.ts:54` 声明 pattern 正文。D 覆盖原始正则、字符串与数组过滤、裸正文及保留前缀。搜索与授权继续使用原参数对象。 |
> | F3 / I2 公共文法 | `packages/llm/src/protocols/openai-freeform.ts:57–141` 复用字符串 token，支持简单字符串数组及两种顺序的精确双成员联合。B、C 验证文法、类型说明、示例和往返。 |
> | I3 格式及历史兼容 | 公共编解码、SDK/native 声明、历史和完成帧路径保持一致。E 覆盖保留前缀，F 验证真实 SDK 混合声明及白名单投影。 |
> | I4 范围及预算 | Git 实测生产 5 文件、+57/-16；测试 3 文件、+145/-1；另新增 canonical plan。符合用户预算，未扩展 Write、Task。 |
>
> **本轮实现增量复核：**
>
> - `packages/llm/src/protocols/openai-freeform.ts:83–90` 将联合判定改为显式提前返回，仍要求两个成员分别满足字符串数组和字符串类型，接受范围不变。
> - `packages/llm/src/protocols/openai-freeform.ts:163–190` 将无选项协议的正文提前返回，并将历史头的字符串判断移入原 `decodeLine`。无选项协议、普通正文、保留前缀、匹配及不匹配历史头的语义均与上轮批准行为一致。没有新增解析策略。
> - SDK 适配器、Shell 声明及 registry 测试的分行调整保持原行为和断言。实际修改与 §23 记录一致，未扩展 R2 的责任、接口或测试范围。
> - 前述调整针对仓库机械质量门禁。撤回这些调整不会改善功能覆盖，并会恢复上次提交尝试所遇到的质量问题。当前改动未增加独立状态、替代实现或额外生产概念。
>
> **验证证据：** A–F 仍能检出固定基线中的能力缺失。§23 记录质量修正后重新运行四组回归，共 648 通过、0 失败、1 项既有 zsh 环境跳过；三个包 typecheck 通过，P 的 25 个正反样本符合预期。
>
> 独立审计执行的目标路径 `git diff --check` 通过，核对了实际新增行数、仓库平均行长与复杂度规则，并确认字符串及数组 token 与上一轮一致。隔离词法验证的 6 个合法输入和 9 个非法输入全部符合预期。本轮未独立重跑 Bun 套件、完整 llguidance matcher 或提交 hook。线上模型效果和本机 zsh 启动行为仍属明确未验证项。
>
> ## Primary-path and fallback verdict
>
> 通过。
>
> 工具声明 → Registry → SessionTools → 最终签名投影 → 公共 Freeform 编解码 → SDK/native Responses → 原工具 decoder、授权及执行，保持单一权威语义路径。
>
> 方案 B-01 的 SDK 白名单引用同型处理和 B-02 的保留前缀空对象头处理均继续成立。`decodeLine` 的调整复用原 JSON decoder，非字符串历史元数据沿用原先不复用历史头的语义。
>
> 新增诊断决策占比为 0%，新增备用成功路径为 0%。原字符串 token 已复用，过宽的共享 JSON 指引已替换，无遗留的待删除 workaround。
>
> ## Code quality verdict
>
> 通过。
>
> 本轮修改保持 R2 批准范围，未发现新增不安全类型断言、重复实现、错误吞没、权限绕行或无关重构。已有精确文法及说明断言完整保留，测试预期独立于生产逻辑。
>
> 仓库质量规则及 hook 本身没有修改。首次提交拒绝已记录，当前 HEAD 仍是固定基线。正常提交 hook 的实际通过结果须在本轮放行后的提交阶段确认。工作区另有 6 个无关暂存文件，不属于此次放行范围。
>
> ## Release verdict
>
> **APPROVE — R2，Implementation audit，第 2 轮，full-scope。**
>
> 仅放行本轮审计的精确 R2 及其当前实际 diff。FU-01 保持 Follow-up 分类。可将本轮 verdict 原样记入 canonical plan §24，设置 `Status: verified`，随后按用户合同执行限定路径的正常提交。
