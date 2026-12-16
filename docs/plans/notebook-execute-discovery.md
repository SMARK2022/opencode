# Canonical Implementation Plan: V1 Notebook 按需发现

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 本次会话原文（§1），终态 verified-implementation-and-commit
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

唯一实施依据。固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`（原始需求 R1 前 HEAD），下文路径前缀 O = `packages/opencode`，C = `packages/codemode`，K = `packages/core`。

## 1. Verbatim Requirement

初次调查：

> 下面需要你完整给我看一下，OpenAI COD上游如何有效去解决的这个，或者说上游也就是2点多版本，它是如何去让相应的工具能够，就是除了 Code Mode 之外，它有没有 MCP的一个延迟加载啊等等这种机制。当然，我现在希望进行的操作其实是这样的，本质上，我发现我的 VS Code 的这个 Notebook 这些工具，它当前在我们的这个常驻工具里面，我觉得不是特别有利于具体的使用。因为常驻工具的话，它会带来大量的 token 消耗，但是80%以上的任务其实都不会用到这些 Notebook 工具，所以希望它在这个 Execute 工具里面去暴露。Read only去完成检查以及Inspect。

提示决策：

> 没事没事没事，我觉得你那个提示是可以的，正好去提醒他我们当前有 VS Code 的工具，防止他再去做一些其他操作。就是在 Execute 工具里面去提一句嘛，不就是。常驻提示就是在那个，你指的常驻提示是在工具的链接里吗，还是说在哪里。

用户在确认 V1 Execute 动态目录、六个工具不内联、仅可用时一条提示后授权实施：

> 你可以按照这相应的逻辑进行下的调整。我希望你保持精准调整，一些可能被弃用的一些东西，你可以进行精准的移除。然后同时呢，我不建议你说过度地修改一些接线。如果有一些内容是需要修改接线的话，我认为可能你的修改逻辑是过度侵入性的修改。然后你可以进行一下你的调整。- **目标终态**：<verified-implementation-and-commit>

## 2. Explicit Non-Goals

上游对照与只读检查已完成。仅调整已接入 Execute 的 V1 模型展示，不变更独立 V2 Session、MCP 启动、Bridge、UI、权限、运行预算、配置、协议、注册或连接。无新的搜索工具、依赖或模型专属分支。无精确计费承诺。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `CONTEXT.md`、`docs/adr/README.md` 和 ADR 0001 | Session 调用工具，权限与结果由原链路持有；V1/V2 分立。唯一 ADR 处理 triage，无工具约定；无 GLOSSARY。 |
| `AGENTS.md`、O/AGENTS.md、O/test/AGENTS.md、C/AGENTS.md | 包目录测试及 bun typecheck；复用真实 Effect fixture、临时实例和宿主。通用库仅管执行和目录，不识别业务名或授权。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md`、本次 GOAL | 固定基线、独立审计、按批准切片实施及限路径提交。 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| O/src/plugin/{index,vscode-bridge,vscode-bridge-descriptions}.ts，K/src/tool/notebook-descriptions.ts | 内置插件注册 summary/source/edit/run/output/env，子调用返回 program；共享说明键枚举操作。 | reachable |
| O/src/{effect/runtime-flags,agent/agent,tool/registry,tool/selection,session/tools}.ts，K/src/{v1/config/config,tool/selection}.ts | 默认插件、配置、权限和用户筛选，MCP 合并，直接定义和真实调用。 | reachable |
| O/src/{tool/code-mode,session/prompt,session/llm/request,session/llm,cli/cmd/debug/agent.handler}.ts | 两处 prompt、普通/OAuth、debug 共用 resolve；SDK/native 从准备的工具取值。 | reachable |
| C/src/{index,codemode,tool,tool-runtime}.ts、C/src/code-mode.txt | 规范路径、priority、预算、完整性、搜索索引的唯一 producer。 | reachable |
| K/src/{tool/builtins,tool/notebook,tool/registry,session/runner/llm}.ts | V2 直接物化，与 V1 运行路径分立。 | reachable |
| O/test/{session/execute,plugin/vscode-bridge,tool/code-mode,tool/code-mode-integration}.test.ts、C/test/codemode.test.ts | 真实请求准备、权限/开关矩阵、桥接结果、目录完整性及可执行搜索。 | contracted |
| O/bunfig.toml、O/test/preload.ts、两包 package.json，`.opencode/references/effect-smol/packages/effect/src/Effect.ts` | 测试隔离、检查入口和 Effect API。 | contracted |
| §18 临时探针、基线测试和当前会话的 `search({ query: "vscode_notebook" })` | 顶层、签名、提示和调用各自可观测。 | observed |
| O/src/tool/tool.ts:155-209、O/src/tool/registry.ts:143-157,224-228,295,362、packages/web/src/content/docs/custom-tools.mdx:82-103 | 同名自定义优先；内置 execute 提供 runtimeParameters，普通 fromPlugin 无原生合同。 | reachable |
| K/src/mcp/{connection,catalog}.ts、下列发布源码和主线 | MCP 启动/注册与模型曝光分别核对。 | observed |

只读调查 U1：通过 GitHub API 按 ref 查阅 [OpenCode v2.5.1](https://github.com/anomalyco/opencode/tree/v2.5.1/packages/core/src)，mcp/index.ts:1242-1264,1400-1418 先恢复工具目录，异步启动启用的服务器，初连限时等待；tool/mcp.ts:82-103,269-272 枚举工具、默认 codemode，tool.ts:621-644,690-697 分流；codemode/catalog.ts:52-72 未固定签名默认内联预算 0，由 search 发现。dev 1af00716a60164ac767e76af1b596639608b3dff 的 codemode/catalog.ts:61-99 仍只展示 pinned 的完整签名，普通项可有简述。所查版本常规路径未见独立通用 tool_search。[Codex 3592297](https://github.com/openai/codex/tree/3592297eaa983c9677fb738a2a804b10612aa2f8/codex-rs) 的 core/src/tools/spec_plan.rs:430-442,1195-1200 及 handlers/tool_search_spec.rs:94-98 支持模型和策略允许时的客户端 tool_search，codex-mcp/src/{runtime.rs:83-94,connection_manager.rs:834-852} 按策略和有效缓存条件可推迟启动。本地 O/src/session/tools.ts:117 在解析请求时就取 mcp.tools，K/src/mcp/connection.ts:488-524,566,683 首取共享状态初始化已启用服务器，工具 ID 见 K/src/mcp/catalog.ts:71-73。Notebook 来自内置插件，推迟 MCP 进程不会收起它的 schema。

## 5. Current Behavior

`VscodeBridgePlugin → ToolRegistry.tools → SessionTools.resolve → ToolSelection.filter → eligible → catalog / tools → SessionPrompt → LLMRequestPrep.prepare → 普通 system 或 OAuth instructions + tools`。debug execute 也用 resolve。catalog 先于直接定义构造；插件/本地路径为 `$opencode.<id>`，MCP 取服务器名及 local，附 `mcpStructured`。宿主执行和预检从完整 catalog 建树，执行重读会话权限并检查选中项，runChild → invoke → 原插件 ask/校验/结果；并行、取消、超时、持久化及异常结算都不依赖顶层直接定义。

## 6. Supported Input Domain and Reachability

| Input | Producer | Upstream guarantees | Reachable path | Owner | Class |
| --- | --- | --- | --- | --- | --- |
| 正常/部分/零个 Notebook | 内置插件及用户工具开关 | 过滤后才入 catalog | resolve → 请求、search | SessionTools | observed |
| `enabled`、`keep_tools`、环境变量 | registry.codemode | 已解码，关模式时无 execute | 全局直接入口策略 | registry/SessionTools | contracted |
| execute 被禁；Notebook 被 deny、插件关闭 | 用户、Agent、Session、flags | 无权项已剔除 | eligible → 两个展示出口 | ToolSelection | reachable |
| 自定义 execute 胜出 | 项目工具 | 按 ID 覆盖原生，缺原生 runtimeParameters | eligible.execute 有名但无内置解释器 | SessionTools | observed |
| 其他插件、MCP 同前缀/同 ID | registry 和 mcp.tools | 实际胜出的 id，MCP 来源已标记 | catalog → 展示 | SessionTools | reachable |
| 可容纳全部或仅部分签名；无匹配路径 | CodeMode.make 的 typed discovery | 既有非负预算校验，名称经库规范化 | prepare → instructions/execute | C | contracted |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | Execute 可用时，六个获准 Notebook 只通过 Execute 发现和调用，直接定义与常驻完整签名均为零。 | §1、§18 | execute catalog reaches final（基线期望需按场景更新） |
| INV-02 | 仅当 Execute 和至少一个 Notebook 可用，动态目录提示一次 VS Code、.ipynb 和 `search({ query: "vscode_notebook" })`。未列出的工具仍计入总数；真实完整目录维持 complete。 | §1、C 目录契约 | complete/partial、priority |
| INV-03 | 保留搜索、原路径、原参数、结构化调用和逐项权限。筛除项不复活。 | §5 | plugin/vscode-bridge、execute display switches |
| INV-04 | 保持非 Notebook 直接工具、非目标签名原预算策略及显式开关语义。 | §6、用户精准调整 | execute display switches、MCP、priority |

INV-01/02/03 的 Execute 可用指最终选中的内置 Execute。自定义 execute 不提供原生入口，保持默认 Notebook 直调，不能推荐其搜索。

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owner | Proof |
| --- | --- | --- | --- |
| 01/04 | O/src/session/tools.ts:648-660 仅按全局 keepTools 跳过直接定义；默认将六项送入 schema 转换。 | SessionTools.resolve | §18 direct=6；关 Execute 仍有这六项，符合关闭态契约。 |
| 01/02 | O/src/tool/code-mode.ts:181-200 只给 priority，无按路径排除展示的表达；C/src/tool-runtime.ts:592-611 把所有签名列入候选，预算足就选中。 | describeCatalog、ToolRuntime.prepare | §18 inline=6，hint=0，完整目录。 |
| 03 | 无偏离。完整内部目录、权限与 Bridge 是有用工作。 | 原执行 owner | §18 探针在过滤后仍可调用 summary。 |
| 01/02/03 | 仅凭 eligible.execute 存在就生成目录，会向覆盖工具广告不支持的 Code Mode。 | SessionTools.resolve 的 instructions | §18 NB-OVERRIDE 真实覆盖时基线仍有两段指令。 |

起因是两个展示入口缺少选择性；prompt 和请求准备只是传递；上下文占用是结果。全局 keep_tools=false 会收起其他工具，降预算不能稳定挑选对象，过滤内部 catalog 会破坏搜索或完整性。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why here | Why not elsewhere |
| --- | --- | --- | --- | --- |
| 目标识别和一条使用指引 | O 的 Code Mode 宿主 | 当轮可用工具的展示 | 认识具体工具 ID 及 MCP 来源 | 库不认识 VS Code，静态文本不知权限 |
| 直接入口 | SessionTools.resolve | 构造 Provider tools | 已有 eligible 和完整目录 | registry 仍需提供执行能力 |
| 内联选取 | CodeMode.make → prepare | 只选择要渲染的签名 | 同时拥有计数、预算、搜索 | 宿主不重写格式化文本 |

## 10. Single Approved Primary-Path Design

1. C 的 `DiscoveryOptions` 增加可选 `searchOnly` 规范路径列表（与 priority 相同，不带 `tools.`）。沿现有 make → prepare 传入，保留原参数、默认空。选取时跳过精确命中项，即使有优先级或足够预算。总数、complete、原目录、完整索引与执行树继续从原集合生成，不裁剪索引。
2. O 的 `tool/code-mode.ts` 用共享 `VscodeNotebookDescriptions` 的六个操作键形成精确本地 id 集合，提供一个被两处复用的 `CatalogEntry` 判定，排除 MCP 来源。按最终本地工具 ID 识别，避免宽泛前缀和新注册元数据。`describeCatalog` 从同一过滤目录提取规范路径作为 searchOnly；仅列表非空时在 Execute 动态目录的搜索说明之后补一行 `For VS Code notebooks (.ipynb), use execute with search({ query: "vscode_notebook" }) for dedicated notebook tools.`，不列六个操作。可以置于目录末尾的宿主补充说明处，避免解析拼接模板内部结构。
3. O 的 session/tools.ts 在直接定义循环前复用内置工具身份：eligible.execute?.runtimeParameters 存在才是本轮 Code Mode（Tool.init 捕获真实合同，插件工具无此字段）。用同一条件控制生成动态目录与新增的 Notebook 隐藏；自定义覆盖不再广告 Code Mode 指令。按 catalog 选仅供嵌套的 id：原 mode.enabled && !mode.keepTools 选全部可嵌套项，否则仅当内置 Execute 可用，选上述 Notebook。直接定义循环按此集合跳过，保留原控制项。仍需有目录才发指令。不改变 catalog、eligible、插件、动态权限和执行链。

模式关闭时直接调用；模式开启但 execute 被筛除时维持原 keep_tools：true 保留、false 继续隐藏可嵌套项。均为请求构造时的选择，无失败重试、无 rollback。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Success? | Share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 选中项的直接定义、签名和提示 | proposed | primary-contract branch | yes | 100% 新决策 | 按 §10 |
| 非目标、关模式、显式全局开关、无权限 | current | pass-through / existing compatibility | 按原规则 | 无额外分支 | preserve |
| 自定义覆盖、MCP 胜出 | proposed | primary-contract branch | 沿原直接策略 | 已计入主路径 | 保留真实工具，去掉虚假能力提示 |
| 预检与实际执行、普通/OAuth | current | primary-contract branch | 按原结果 | 无改动 | preserve |
| 新诊断、失败后改走直接调用、回滚 | 无 | diagnostic / forbidden fallback | no | 0% | reject |

## 12. Workaround Deletion and Replacement

| Duplicate | Origin | Superseded by | Location |
| --- | --- | --- | --- |
| Notebook 重复广告 | 全局保留、按预算填充 | 直接跳过目标；不生成目标内联行 | 替换原直接循环的全局单一判断，调整 prepare 候选。无其他已废弃垫片可删。 |

## 13. Forward Traceability

| Requirement | Path | Files | Behavioral test |
| --- | --- | --- | --- |
| U1 上游调查 | §4 版本、MCP 启动和展示路径 | 本计划 §4 | 只读接口对照，未要求运行上游服务器；本地空 MCP 重现 §18 |
| INV-01 | 过滤后分流、签名选择 | O 两处 + C 两处 | S1、S2、§18 provider probe |
| INV-02 | 目录与动态指令 | O code-mode + C prepare | S1、S2 的完整/部分目录与一次提示 |
| INV-03 | 原搜索/调用/权限 | 不改原 host；C 仅控制展示 | S1、§18 子集和真实插件投影、原权限测试 |
| INV-04、精准调整 | 原模式和非目标项 | O tools、C prepare | S2、display switches、priority、MCP 回归及 diff |
| INV-01 至 04 的同名覆盖 | 真实胜出定义 → 两处展示 | O tools 和 code-mode | §18 custom execute、同 ID MCP 与真实工具共存/单独探针 |

## 14. Reverse Traceability

| Concept | Requirement | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| searchOnly 及候选跳过 | 01/02/03 | 零预算探针 | priority 只能调序；删工具会改变计数与可发现性。 |
| 共享本地工具判定、当轮嵌套 ID 选择 | 01/04 | 直接与内联同源，MCP 也有扁平 id | 全局 bool 无法按组表达；复用既有来源与说明键，避免新增接线。 |
| 一条按可用性生成的发现提示 | 02 | 用户确认 | 静态 search 文案不含 Notebook，不能识别当轮能力。 |
| 以已有原生合同判定当轮 Execute | 01/02/03 | 自定义覆盖探针 | 仅看 id 时自定义同名项也真，隐藏将丢失默认直调能力；无需新增字段。 |

## 15. File-Level Change Plan

| File | Operation | Responsibility | Delta estimate |
| --- | --- | --- | --- |
| C/src/codemode.ts | modify | discovery 可选字段及转交 | +3..8 |
| C/src/tool-runtime.ts | modify | 原候选循环跳过路径 | +2..4 |
| O/src/tool/code-mode.ts | modify | 精确识别、搜索路径及动态提示 | +8..16 |
| O/src/session/tools.ts | modify | 替换原直接入口判断 | +4..10 |
| C/test/codemode.test.ts | modify | S1 | +12..25 |
| O/test/session/execute.test.ts | modify | S2 | +15..45 |
| docs/plans/notebook-execute-discovery.md | add | 唯一方案、证据、审计记录 | 约 200 行 |

## 16. TDD Behavior Slices

延用用户确认的两个公开观察点，逐项 red → green。仅将能发现基线缺口的组合行为保留为新增测试；独立不变行为由已有测试和隔离实验验证。

| Order | Red behavior | Why baseline fails | Minimal green | Regression |
| --- | --- | --- | --- | --- |
| S1 | CodeMode.make，充足预算下指定一项仅搜索，另一项照常内联。核对实际 instructions、search 和调用的联合结果。 | 旧实现忽略路径，显示全部、误报 complete | C 两文件 | 保留完整搜索和可执行性 |
| S2 | 扩展现有最终普通/OAuth 请求用例，覆盖全量与部分 Notebook、全部筛除、禁用 Execute。观察直接工具、内联签名和单条指引；既有 complete 和无 search 签名期望保留在全部 Notebook 筛除的完整目录场景。 | 默认/部分仍重复，缺提示 | O 两文件 | 保留 read、bash、两种指令通路、原关闭态。子集执行另见探针。 |

## 17. Comments

仅当必要时用中文说明 searchOnly 只影响内联而不删索引、关闭态为何沿用全局策略。清理局部失效注释。

## 18. Verification

探针 enabled=false 专指 userTools.execute=false。当轮筛除、全局关闭与自定义覆盖分别验证。基线绝对导入由 O 包 Bun.resolveSync 解析。补齐全部目标断言后隔离探针基线 1 pass / 5 fail，只有全局关闭通过。

| Command | Working directory | Evidence |
| --- | --- | --- |
| `bun test --timeout 30000 D:/Temp/opencode/nb-28065e-probe.test.ts -t 'Notebook collision'` | O | 已跑隔离四例基线 4 pass：① TestInstance 项目工具覆盖 execute，实际胜出 description=custom execute，直接数 6，错误目录指令 2 段，目标 0 段。② 复用 O/test/session/execute.test.ts:977-1013 的真实 MCP transport，将 add 命名 summary、服务器名 vscode_notebook；保留本地 edit 或过滤掉所有本地 Notebook，两次都须保留远端 Add numbers 直调和 tools.vscode_notebook.summary( 签名；基线 edit 直接有/无、无提示，目标 edit 均隐藏且只有共存时提示。③ 全局 codemode=false 直接 6、无提示。④ keep_tools=false 直接 0、基线无提示，目标有提示。复验按目标断言，另跑原开关矩阵。 |
| `bun test --timeout 30000 D:/Temp/opencode/nb-28065e-probe.test.ts` | O | 原始 loop。仓库外临时探针使用基线 execute.test.ts:1-214,414-471 的真实 layer/resolveTools、530-558 的 prepare，绝对导入当前实现；记录每个出口 Notebook 原生数/内联数/发现提示数、read，断言启用 0/0/1、关闭 6/0/0；同时真实执行 search。两次稳定红：两出口开启均 6/6/0，直接 name+description+parameters 共 9597 字符，签名行 3060 字符，关闭均 6/0/0，read 在，search 找到六项。 |
| 同上加 `-t 'Notebook path'` | O | 临时探针另一例用 userTools 保留 6/1/0 项，外部 callBridge 返回固定数据，真实 execute 搜索并对获准 summary 调用，验证结构化结果及筛选。基线 1 pass，直接 6/1/0，提示均无；目标直接全零，提示有/有/无。复验后删除本次临时探针。 |
| `bun -e` 单工具探针（下文） | C | 真实 CodeMode.make 路径：基线指定 searchOnly 仍显示签名退出 1；仅改为 catalogBudget:0，partial=true、签名无、搜索和调用正常。证明无需变更执行器。 |
| `bun test test/codemode.test.ts -t 'search-only'`，`bun test`，`bun typecheck` | C | S1 红绿、包回归和类型；基线 `bun test test/codemode.test.ts -t 'discovery priority'` 1 pass。 |
| `bun test --timeout 30000 test/session/execute.test.ts -t 'execute catalog reaches final'` | O | S2 红绿。旧期望基线 1 pass。 |
| `bun test --timeout 30000 test/session/execute.test.ts test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/plugin/vscode-bridge.test.ts`，`bun typecheck` | O | Execute、权限与开关、MCP、插件合同、类型。基线 `bun test --timeout 30000 test/plugin/vscode-bridge.test.ts -t 'projects the fixed notebook contracts'` 1 pass。 |
| `git diff --check`，`git status --short`，`git diff`，`git diff --cached`，`git log --oneline -10` | root | 核对 §15 路径、无漂移或夹带，verified 后仅按本 GOAL 路径提交，再查状态。 |

```powershell
bun -e 'import {CodeMode,Tool} from "./src/index.ts"; import {Effect,Schema} from "effect"; const run=CodeMode.make({tools:{host:{note:Tool.make({description:"low frequency",input:Schema.String,output:Schema.String,run:Effect.succeed})}},discovery:{searchOnly:["host.note"]}}); console.log(run.instructions()); if(run.instructions().includes("tools.host.note(")) process.exit(1)'
```

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Added / modified / deleted | 1 / 6 / 0 | 仅本方案新增，见 §15 |
| Production / test / generated | 约 17-38 / 27-70 / 0 | 两个展示决策及其两处公开行为；无协议变化 |

## 20. Real Risks and Open Decisions

实际降低量取决于其他签名补位、搜索说明和 Provider 编码。禁用 Execute 后不得改变显式 keep_tools=false。通过模式矩阵和真实请求观察验证。已有无关 staged、untracked 保留原样。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 独立 V2 Session | K/src/session/runner/llm.ts:216,416 | 独立 registry 直接物化，没有本次 V1 Execute 通道。 | 初查 |
| 长运行预算 | O/src/tool/code-mode.ts:294、plugin/vscode-bridge.ts:116-122 | Execute 默认总计 600000ms，可显式设置 timeout；原 run 单 cell 上限 3000000ms。长任务需显式传足够总预算，不改变计时行为。 | 初查 |
| TUI 子调用展示 | packages/tui/src/routes/session/index.tsx 的 executeParent 与 Execute 聚合 | 沿用既有嵌套展示，未改 UI。 | 实施 1 |

### Rejected Speculation

没有证据要求新 MCP 服务器、提示词后处理器、按任务猜测是否注册 Notebook 或模型专属延迟加载。均排除。

## 21. Audit Contract

独立审计每轮按原文和固定基线重建完整影响面，核实根因、所有者、完整映射、路径、测试和质量。缺项、越界或新增替代成功路径须按 policy 分类并给证据；后续轮按 Re-audit Rounds 复核。实施审计逐 hunk 核对实际差异。最多 6/3 轮，连续调用失败 3 次记 independent-audit-unavailable，禁止自审放行。实质修订须清空批准并重审，仅原样归档同版本全范围 No blocking findings + APPROVE 才可放行。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | 4、6-8、10-11、13-14、18、22 | B-01 原生合同识别、同名覆盖验证；B-02 同 ID MCP 共存与单独验证；B-03 记录上游证据 U1；N-01 区分关闭态 | 明确 INV-01/02/03 的可用条件，新增原生判定，文件清单不变。 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02、B-03 | N-01 | BLOCK | ses_d7f93628effeHMNFNPUTkatdvy |
| 2 | R2 | yes | No blocking findings | 无新增 | APPROVE | ses_d7f93628effeHMNFNPUTkatdvy |

````markdown
## Blocking findings

### B-01 自定义工具覆盖 `execute` 时，Notebook 会失去唯一调用入口

- **Violated invariant:** INV-01、INV-02、INV-03。只有真实的 Code Mode Execute 可用时，才能收起 Notebook 直接入口并生成发现提示。
- **Evidence class:** reachable
- **Producer and execution path:** 用户定义 `.opencode/tools/execute.ts` → `ToolRegistry` 加载自定义工具 → `Object.fromEntries` 选中同名自定义定义 → `eligible.execute` 仍存在 → R1 隐藏六个 Notebook 直接入口 → 自定义工具无法执行 Code Mode 搜索。
- **Source evidence:** `packages/web/src/content/docs/custom-tools.mdx:82-103` 明确允许自定义工具覆盖内置工具；`packages/opencode/src/tool/registry.ts:208-228,291-295,352-367` 保留该优先顺序；`packages/opencode/src/session/tools.ts:183-188,320-323,620-650` 使用最终胜出的工具定义。
- **Canonical-plan evidence:** §6、§10 第 3 项，`docs/plans/notebook-execute-discovery.md:69,103-105`。
- **Responsibility owner:** `SessionTools.resolve` 的展示决策。
- **Concrete behavioral consequence:** 合法的自定义 `execute` 会触发 Notebook 隐藏，模型收到无法兑现的搜索提示，六项原本可用的能力全部失去入口。
- **Pre-R1 baseline behavior on the same path:** 默认 `keepTools=true` 时，自定义 `execute` 和六项 Notebook 直接定义同时保留，Notebook 仍可调用。
- **Minimal correction direction:** 利用已有的原生工具身份信息判断实际胜出的 Execute 是否具备 Code Mode 能力，以同一判断控制本次新增的隐藏和提示行为，并验证同名覆盖场景。`packages/opencode/src/tool/tool.ts:208-209` 已保留原始 `runtimeParameters`，无需新增注册接线。

### B-02 同 ID MCP 的保留承诺缺少能识别错误的验证

- **Violated invariant:** INV-04。非目标工具必须保持原直接入口和签名展示策略。
- **Evidence class:** contracted
- **Producer and execution path:** MCP 服务器 `vscode_notebook` 注册工具 `summary` → 生成扁平 ID `vscode_notebook_summary` → 覆盖同名本地定义 → `CatalogEntry` 标记 `mcpStructured` → R1 根据来源决定是否隐藏。
- **Source evidence:** `packages/core/src/mcp/catalog.ts:71-73`、`packages/core/src/mcp/connection.ts:672-684`、`packages/opencode/src/session/tools.ts:620-645`。现有 MCP 夹具在 `packages/opencode/test/session/execute.test.ts:977-985` 注册的是 `add` 和 `image`；现有优先级测试 `packages/opencode/test/tool/code-mode.test.ts:785-815` 使用的是另一组工具名。
- **Canonical-plan evidence:** §6、§10、§13、§16、§18，`docs/plans/notebook-execute-discovery.md:69,102,129,157-158,168-173`。
- **Responsibility owner:** OpenCode 宿主的 Notebook 判定及其行为验证。
- **Concrete behavioral consequence:** R1 明确承诺排除同 ID MCP，但现有测试、S2 和临时探针均无法识别遗漏 MCP 来源判断的实现。错误实现仍能通过全部列出的验证，同时隐藏远端工具并产生错误提示。
- **Pre-R1 baseline behavior on the same path:** MCP 胜出后，按普通 MCP 工具保留直接入口，并使用其服务器命名空间展示签名。
- **Minimal correction direction:** 在现有 S2 组合场景或隔离验证中加入同 ID MCP 与真实 Notebook 共存的情况，验证远端入口、签名和提示归属，无需增加生产机制。

### B-03 原始需求中的上游延迟加载调查缺少可审计结论

- **Violated invariant:** 原始需求第一段及仓库的计划阶段证据、正向追踪要求。
- **Evidence class:** contracted
- **Producer and execution path:** 上游 MCP 初始发现 → 工具注册 → Code Mode 分流 → 模型目录及按需搜索。
- **Source evidence:** 独立核对了本地 Git 中的上游 `v2.2.5`，提交 `9bbb8ce18c80`：
  - `packages/core/src/tool/mcp.ts:37-55`：初始发现调用 `mcp.tools()`，注册时使用 `codemode: tool.codemode !== false`。
  - `packages/core/src/mcp/index.ts:787-797`：枚举已发现的服务器和客户端工具。
  - `packages/core/src/codemode/catalog.ts:43-135`：按预算选择内联签名，保留目录总数。
  - 历史提交 `64ca9b8d775` 明确将 `deferred` 注册选项替换为 `codemode`；`b2526211ece` 处理 Execute 被拒绝后的直接展示。
- **Canonical-plan evidence:** §1、§2、§4、§13，`docs/plans/notebook-execute-discovery.md:23,35,45-56,122-129`。目前仅声称“上游对照与只读检查已完成”，未记录版本、源码依据、机制区别及调查结论。
- **Responsibility owner:** 计划阶段的上游调查与需求追踪。
- **Concrete behavioral consequence:** 用户明确要求检查 Code Mode 之外的 MCP 延迟加载机制，当前唯一实施依据无法验证这项调查，也无法解释为何本次只修改展示层。
- **Pre-R1 baseline behavior on the same path:** 本地 `packages/core/src/mcp/connection.ts:488-524,700-703` 已有延迟初始化的连接池，首次取得共享状态时会初始化启用的服务器；`packages/opencode/src/session/tools.ts:117` 在请求构造阶段取得 MCP 工具。连接初始化与模型按需发现是两个不同的行为。
- **Minimal correction direction:** 在计划中补入已核实的上游版本、注册与发现路径、MCP 初始化和模型展示的区别，以及选择本地展示层调整的依据，保持生产改动范围不变。

## Non-blocking findings

### N-01 验证记录应区分两种 Execute 关闭方式

§18 的临时 Provider 探针通过 `userTools.execute=false` 模拟当轮筛除，见 `D:/Temp/opencode/nb-28065e-probe.test.ts:295-296`。全局 `codemode.enabled=false` 由另一组开关测试覆盖，见 `packages/opencode/test/session/execute.test.ts:2228-2249`。

建议分别标记两种场景，便于实施审计准确判断验证范围。

## Follow-up

- **独立 V2 Session：** `packages/core/src/session/runner/llm.ts:216,416` 使用独立工具物化路径。本次限定 V1 合理，保留为独立议题。
- **长时间 Notebook 执行：** `packages/opencode/src/tool/code-mode.ts:294` 的默认总预算为 600000 ms；`packages/opencode/src/plugin/vscode-bridge.ts:116-122` 的单格预算上限为 3000000 ms，范围执行另有独立计时语义。R1 已记录该差异，现有 Execute 支持显式指定总预算，本轮无需修改计时器。

## Rejected speculation

- 无需引入新的 MCP 服务器、额外搜索工具或模型专属延迟加载协议。
- 无需根据任务内容预测是否注册 Notebook。
- 无需为本次调整重构 Bridge、执行树、权限、持久化或 Session 接线。
- 无需用固定 token 降低比例作为验收条件，实际消耗还受目录补位及 Provider 编码影响。

## Requirement and traceability coverage

| 需求 | 审计结果 |
|---|---|
| 上游 2.x 的 MCP 与按需发现机制调查 | 缺少规范计划中的可核实结论，B-03 |
| INV-01：移除六项常驻定义及完整签名 | 正常路径成立，同名 Execute 覆盖存在回归，B-01 |
| INV-02：仅可用时提示一次 | 动态目录位置合理，可用性判断需要修正，B-01 |
| INV-03：保留搜索、调用、参数与权限 | 正常执行链成立，B-01 所述入口失效除外 |
| INV-04：保留其他工具及显式开关 | 开关设计成立，同 ID MCP 验证不足，B-02 |
| 精准调整、避免过度接线 | 四个生产文件的调整范围合理 |
| 验证后提交 | 属于后续实施阶段，当前尚未获得实施许可 |

基线已独立确认是 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`，计划涉及的六个源码及测试文件均与该基线一致。当前会话实际执行 `search({ query: "vscode_notebook" })` 可发现全部六项工具。

临时探针源码已核对；本轮只读审计未独立运行 Bun 测试，因此计划中记录的实验次数和字符统计不作为本轮独立复现结果。

## Primary-path and fallback verdict

**主路径方向成立。**

两个直接根因均定位准确：

1. `packages/opencode/src/session/tools.ts:648-660` 只按全局开关决定直接定义。
2. `packages/codemode/src/tool-runtime.ts:592-611` 将全部签名送入预算候选集合，现有 `priority` 只能调整顺序。

由宿主识别目标工具，由通用库的 `searchOnly` 控制内联选择，同时保留完整搜索索引、目录计数及调用树，符合职责边界。现有 `packages/codemode/src/tool-runtime.ts:638-641` 已将展示结果与完整索引分开，无需另建执行路径。

R1 未引入失败后的替代成功路径，新增诊断决策占比为 0%。修正 B-01 时仍应保持请求构造阶段的单次选择，避免运行失败后再尝试直接调用。

## Release verdict

**BLOCK — R1，计划全范围审计第 1/6 轮。**

阻塞项：`B-01`、`B-02`、`B-03`。非阻塞项：`N-01`。

修订为 R2、记录 Revision Delta 并完成下一轮全范围审计后，方可决定是否允许实施。
````

````markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞项。R1 的 `N-01` 已解决，R2 §18 明确区分了当轮筛除 Execute、全局关闭 Code Mode 和自定义工具覆盖三种情况。

## Follow-up

保留原有两项独立议题，不扩大本次实施范围：

- V2 Session 的独立工具物化路径。
- 长时间 Notebook 执行与 Execute 总时间预算的差异。

## Rejected speculation

无需增加 MCP 启动策略、新搜索工具、注册元数据、模型专属分支或失败后恢复直接调用的机制。现有工具目录、搜索索引和权限链足以承载本次调整。

## Requirement and traceability coverage

### R1 阻塞项复核

| 编号 | 复核结果 | 独立核实依据 |
|---|---|---|
| B-01 | 已解决 | R2 §10 使用 `eligible.execute?.runtimeParameters` 判断内置 Execute。`packages/opencode/src/tool/tool.ts:209` 捕获原生合同，`registry.ts:136-157,362` 证明普通插件不具备该字段。覆盖探针位于 `D:/Temp/opencode/nb-28065e-probe.test.ts:328-339`。 |
| B-02 | 已解决 | 同一探针 `291-327,340-350` 使用真实 MCP 内存传输，分别验证同 ID 远端工具与本地 Notebook 共存、仅剩远端工具两种情况，断言直接入口、远端签名和提示归属。 |
| B-03 | 已解决 | R2 §4、§13 补齐上游调查 U1。本轮独立读取了 OpenCode v2.5.1、指定 dev 提交及 Codex 指定提交的源码，调查结论与源码一致。 |

### 上游机制复核

- **OpenCode v2.5.1**：恢复已保存的 MCP 工具目录，异步启动启用的服务器，首次连接限时等待；工具默认进入 Code Mode，未固定签名的默认内联预算为零。见 [MCP 初始化](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/mcp/index.ts#L1242-L1264)、[工具分流](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool.ts#L621-L644)、[目录预算](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/codemode/catalog.ts#L52-L72)。
- **OpenAI Codex**：具备独立于 Code Mode 的延迟工具曝光和客户端 `tool_search`，同时支持满足策略及缓存条件时推迟 MCP 启动。见 [工具曝光策略](https://github.com/openai/codex/blob/3592297eaa983c9677fb738a2a804b10612aa2f8/codex-rs/core/src/tools/spec_plan.rs#L430-L442)、[MCP 延迟启动条件](https://github.com/openai/codex/blob/3592297eaa983c9677fb738a2a804b10612aa2f8/codex-rs/codex-mcp/src/connection_manager.rs#L834-L852)。

本地 Notebook 由内置插件提供，R2 选择修改模型展示层，符合实际问题的归属。

### 完整需求覆盖

| 需求 | 审计结果 |
|---|---|
| INV-01：移除六项常驻定义及完整签名 | 通过 |
| INV-02：仅可用时生成一次发现提示 | 通过 |
| INV-03：保留完整搜索、调用参数、结构化结果与权限 | 通过 |
| INV-04：保持非目标工具及显式开关语义 | 通过 |
| 精准调整，限制接线变更 | 通过 |
| 实施验证及提交 | 已纳入后续执行与验收流程 |

固定基线仍为 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`。已核对原始需求、完整 R2、Revision Delta、全部计划变更区域、现有测试及临时探针源码。当前会话的实际搜索仍可发现六项 Notebook 工具。

本轮采用只读审计，未独立执行 Bun 测试。实际红绿测试及类型检查结果留待实施审计核验。

## Primary-path and fallback verdict

**通过。**

R2 保留单一主路径：

- `SessionTools.resolve` 决定直接工具展示和内置 Execute 的实际可用性。
- OpenCode 宿主识别目标工具，并生成一条动态发现提示。
- Code Mode 通用库通过 `searchOnly` 控制内联选择，保留完整目录、搜索索引和执行树。

R2 相较 R1 新增的原生身份判断有真实覆盖场景支撑，复用已有字段，未扩大生产文件范围。撤销该判断会重新引入 B-01。

新增替代成功路径为零，新增诊断决策占比为 0%。无需修改注册、Bridge、权限或执行链。

## Release verdict

**APPROVE — R2，计划全范围审计第 2/6 轮。**

- Blocking findings：无。
- Non-blocking findings：无。
- R1 的 `B-01`、`B-02`、`B-03`、`N-01` 均已解决。

批准仅适用于本次审计的 `docs/plans/notebook-execute-discovery.md` **R2**。按仓库流程记录本轮结论后，可进入实施阶段。
````

## 23. Implementation Evidence

### Actual Files and Diff

相对固定基线仅 §15 清单，新增此计划；6 个已跟踪文件 +74/-11。C/src/codemode.ts +8/-1 与 C/src/tool-runtime.ts +3/-0 传递并应用 searchOnly；O/src/tool/code-mode.ts +12/-1 识别共享操作键并提示；O/src/session/tools.ts +10/-4 复用原生合同并仅在直接入口按 ID 排除。C/test/codemode.test.ts +21/-0、O/test/session/execute.test.ts +20/-5 验证两个公开观察点。无新增注册、配置或兼容层。删去旧单一 keepTools 判断和不再成立的测试注释，保留无隐藏项时的完整目录断言。

### Red-Green Test Evidence

按 §18 工作目录和命令：S1 新例基线 1 fail（两个签名全列、complete），C 两文件后 1 pass / 5 assertions。S2 扩展真实请求用例，O 生产代码修改前 1 fail（直接列表仍为全部六项），修改后 1 pass / 150 assertions，普通与 OAuth 分别覆盖全部、剩一、全禁以及当轮筛除 Execute。编辑检查曾指出模块级可变 Set；改为冻结的只读 ID 列表后重验。

### Verification Commands and Results

- C: bun test 373 pass / 0 fail（7 文件）；bun typecheck 退出 0；§18 单项 bun -e 退出 0，partial、1 tool, none shown。
- O: §18 四文件 bun test --timeout 30000 联跑 176 pass / 0 fail（1631 assertions）；bun typecheck 退出 0。
- 根目录 git diff --check 及相对基线的两包 diff --check 通过；bun script/guard/check.ts . --files 'packages/codemode/src/codemode.ts,packages/codemode/src/tool-runtime.ts,packages/codemode/test/codemode.test.ts,packages/opencode/src/session/tools.ts,packages/opencode/src/tool/code-mode.ts,packages/opencode/test/session/execute.test.ts' 6 文件，0 错误、0 提示。

### 机械检查原始结果（实施第 1 轮后复验）

相同的六文件差异，未改测试或代码。并发采集时四文件命令出现一次 exit=1（175 pass / 1 fail，123.60s）：Execute settlement owns 200ms cleanup on error 报 leaf never entered。O/test/session/execute.test.ts:2589-2590,2621 等待 glob 的 tool.execute.before，O/test/lib/effect.ts:155 默认为两秒实时时限。未确认并发与超时的因果，未放宽时限。独立连跑该例三次均通过、再单独执行完整四文件命令通过。下列为工具采集输出，命令前标记工作目录，后附退出状态。

```text
[packages/codemode/] bun test
bun test v1.4.4 (38afee6c8)

 373 pass
 0 fail
 1362 expect() calls
Ran 373 tests across 7 files. [12.17s]
exit=0 truncated=false timedOut=false

[packages/codemode/] bun typecheck
$ tsgo --noEmit
exit=0 truncated=false timedOut=false

[packages/opencode/] bun typecheck
$ tsgo --noEmit
exit=0 truncated=false timedOut=false

[packages/opencode/] bun test --timeout 30000 D:/Temp/opencode/nb-28065e-probe.test.ts
bun test v1.4.4 (38afee6c8)

D:\Temp\opencode\nb-28065e-probe.test.ts:
NB-SUBSET 6 0 true
NB-SUBSET 1 0 true
NB-SUBSET 0 0 false
NB-OVERRIDE custom execute 0 6
NB-MCP Add numbers false true true
NB-MCP Add numbers false true false
NB-MODE false false 6 false
NB-MODE {
  keep_tools: false,
} true 0 true
NB-EXPOSURE {"enabled":true,"oauth":false,"direct":0,"chars":0,"inline":0,"inlineChars":0,"hint":1,"partial":true,"read":true}
NB-EXPOSURE {"enabled":true,"oauth":true,"direct":0,"chars":0,"inline":0,"inlineChars":0,"hint":1,"partial":true,"read":true}
NB-SEARCH Environment: env_2808a26e9001sOSYq8kAJ2ZH5E

[
  "tools.$opencode.vscode_notebook_env",
  "tools.$opencode.vscode_notebook_output",
  "tools.$opencode.vscode_notebook_run",
  "tools.$opencode.vscode_notebook_edit",
  "tools.$opencode.vscode_notebook_source",
  "tools.$opencode.vscode_notebook_summary"
]
NB-EXPOSURE {"enabled":false,"oauth":false,"direct":6,"chars":9597,"inline":0,"inlineChars":0,"hint":0,"partial":false,"read":true}
NB-EXPOSURE {"enabled":false,"oauth":true,"direct":6,"chars":9597,"inline":0,"inlineChars":0,"hint":0,"partial":false,"read":true}

 6 pass
 0 fail
 32 expect() calls
Ran 6 tests across 1 file. [12.82s]
exit=0 truncated=false timedOut=false

[.] bun script/guard/check.ts . --files 'packages/codemode/src/codemode.ts,packages/codemode/src/tool-runtime.ts,packages/codemode/test/codemode.test.ts,packages/opencode/src/session/tools.ts,packages/opencode/src/tool/code-mode.ts,packages/opencode/test/session/execute.test.ts'

[guard] files · 6 个文件 · 0 个错误 · 0 个提示
exit=0 truncated=false timedOut=false

[packages/codemode/] bun test test/codemode.test.ts -t 'search-only'
bun test v1.4.4 (38afee6c8)

 1 pass
 114 filtered out
 0 fail
 5 expect() calls
Ran 1 test across 1 file. [859.00ms]
exit=0 truncated=false timedOut=false

[packages/opencode/] bun test --timeout 30000 test/session/execute.test.ts -t 'execute catalog reaches final'
bun test v1.4.4 (38afee6c8)

 1 pass
 79 filtered out
 0 fail
 150 expect() calls
Ran 1 test across 1 file. [10.33s]
exit=0 truncated=false timedOut=false

[packages/codemode/] bun -e 'import {CodeMode,Tool} from "./src/index.ts"; import {Effect,Schema} from "effect"; const run=CodeMode.make({tools:{host:{note:Tool.make({description:"low frequency",input:Schema.String,output:Schema.String,run:Effect.succeed})}},discovery:{searchOnly:["host.note"]}}); console.log(run.instructions()); if(run.instructions().includes("tools.host.note(")) process.exit(1)'
# Code Mode

Use these paths inside `execute`. Other tools shown in the conversation can be called directly.

The catalog is partial. Use `search(...)` for unlisted tools. Each result's `path` is the complete call expression.

- search(input: { detail?: boolean; query?: string; namespace?: string; limit?: number; offset?: number }): { items: Array<{ path: string; description: string; signature: string; inputSchema?: unknown; outputSchema?: unknown; schemaUnavailable?: Array<"input" | "output"> }>; remaining: number; next: { offset: number } | null }

## Code Mode tools

- host (1 tool, none shown)
exit=0 truncated=false timedOut=false

[packages/opencode/] bun test --timeout 30000 test/session/execute.test.ts -t 'Execute settlement owns 200ms cleanup on error' --rerun-each 3
bun test v1.4.4 (38afee6c8)

test\session\execute.test.ts: (run #1)
R30_SETTLEMENT {"cleanupMs":200,"ending":"error","cleaned":true,"length":35999,"full":72480}

test\session\execute.test.ts: (run #2)
R30_SETTLEMENT {"cleanupMs":200,"ending":"error","cleaned":true,"length":35999,"full":72476}

test\session\execute.test.ts: (run #3)
R30_SETTLEMENT {"cleanupMs":200,"ending":"error","cleaned":true,"length":35999,"full":72478}

 3 pass
 237 filtered out
 0 fail
 60 expect() calls
Ran 3 tests across 1 file. [5.07s]
exit=0 truncated=false timedOut=false

[packages/opencode/] bun test --timeout 30000 test/session/execute.test.ts test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/plugin/vscode-bridge.test.ts
bun test v1.4.4 (38afee6c8)

test\session\execute.test.ts:
R30_SETTLEMENT {"cleanupMs":200,"ending":"cancel","cleaned":true,"length":35999,"full":72569}
R30_SETTLEMENT {"cleanupMs":200,"ending":"error","cleaned":true,"length":35999,"full":72478}
R30_SETTLEMENT {"cleanupMs":200,"ending":"timeout","cleaned":true,"length":35999,"full":72486}
R30_SETTLEMENT {"cleanupMs":3000,"ending":"cancel","cleaned":true,"length":35999,"full":72565}
R30_SETTLEMENT {"cleanupMs":3000,"ending":"error","cleaned":true,"length":35999,"full":72476}
R30_SETTLEMENT {"cleanupMs":3000,"ending":"timeout","cleaned":true,"length":35999,"full":72488}
R30_MIXED_CANCELLATION {"elapsed":5000,"executeCleaned":true,"ordinaryPendingAtCancel":true,"ordinarySettledAfterRelease":true,"receiptLength":35999,"fullLength":72569,"unchanged":true}

 176 pass
 0 fail
 1631 expect() calls
Ran 176 tests across 4 files. [72.58s]
exit=0 truncated=false timedOut=false
```

### Commit 门禁复验

首次 git commit --only 被 commit-msg 的 added-line-length 拒绝，未产生提交。C/test/codemode.test.ts 仅将 S1 的 Tool.make 对象按字段换行，新增 21 行均长 41.76（此前 17 行均长 50.94，上限 47）。无断言、行为和生产差异，仍按 R2；git diff --check 通过。下列为格式调整后的检查输出。

```text
[packages/codemode/] bun test test/codemode.test.ts -t 'search-only'
bun test v1.4.4 (38afee6c8)

 1 pass
 114 filtered out
 0 fail
 5 expect() calls
Ran 1 test across 1 file. [630.00ms]
exit=0 truncated=false timedOut=false

[packages/codemode/] bun test
bun test v1.4.4 (38afee6c8)

 373 pass
 0 fail
 1362 expect() calls
Ran 373 tests across 7 files. [6.51s]
exit=0 truncated=false timedOut=false

[packages/codemode/] bun typecheck
$ tsgo --noEmit
exit=0 truncated=false timedOut=false

[.] bun script/guard/check.ts . --files 'packages/codemode/src/codemode.ts,packages/codemode/src/tool-runtime.ts,packages/codemode/test/codemode.test.ts,packages/opencode/src/session/tools.ts,packages/opencode/src/tool/code-mode.ts,packages/opencode/test/session/execute.test.ts'

[guard] files · 6 个文件 · 0 个错误 · 0 个提示
exit=0 truncated=false timedOut=false
```

### Original Feedback-Loop Result

O: bun test --timeout 30000 D:/Temp/opencode/nb-28065e-probe.test.ts，目标矩阵由 1 pass / 5 fail 变为 6 pass / 0 fail（32 assertions）。普通和 OAuth 开启均 direct=0/inline=0/hint=1，read=true，partial=true；六项通过 Execute 搜索可见。按 userTools 保留 6/1/0 时直接全零、提示有/有/无，获准 summary 经执行器与受控外部应答返回正确结构。当轮筛除与全局关闭恢复六项且无提示；keep_tools=false 仍无直接入口且有提示。同名自定义 execute 胜出时六项直调、0 段 Code Mode 指令；同 ID MCP 两种场景均保留远端直调和远端签名，仅合并本地 edit 时提示。

### Actual Secondary and Replacement Path Inventory

§11 各路径与实现一致。两个展示出口共用 Notebook 判定；过滤和调用仍走原流程。新增决策全部为主合同，诊断占比 0%，替代成功路径 0，无回滚及失败重试，未保留失效垫片。

### Remaining Unverified Items

真实 VS Code 扩展、内核和外部 Provider 未启动；验证到请求准备与受控外部应答，未测真实计费或模型选择率。§20 两项独立议题保留。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | 机械验证放行条件待核实；实现阻塞缺陷：无 | 无 | BLOCK | ses_d7f7c75a2ffegnVNgsGvhEIf4W |
| 2 | R2 | yes | No blocking findings | 无 | APPROVE | ses_d7f7c75a2ffegnVNgsGvhEIf4W |
| 3 | R2 | yes | No blocking findings | 无 | APPROVE | ses_d7f7c75a2ffegnVNgsGvhEIf4W |

````markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

无。实际实现与批准的 R2 一致，未发现超出计划的生产改动、权限弱化或测试断言退化。

## Follow-up

保留 R2 已记录的两项独立议题：

- V2 Session 使用独立的工具物化路径，见 `packages/core/src/session/runner/llm.ts:373-416`。
- Execute 默认总预算为 600000 ms，Notebook 单格运行预算上限为 3000000 ms，见 `packages/opencode/src/tool/code-mode.ts:305`、`packages/opencode/src/plugin/vscode-bridge.ts:116-122`。

另外，Notebook 经 Execute 调用时，TUI 沿用既有子调用聚合展示，见 `packages/tui/src/routes/session/index.tsx:2662,3948-3978`。该展示策略在基线的嵌套调用路径中已经存在，UI 调整不纳入本次范围。

## Rejected speculation

- 无需新增 MCP 延迟连接机制、通用 `tool_search` 工具或模型专属分支。
- 无需修改 Notebook 注册、Bridge、执行树及权限接线。
- 无需增加执行失败后恢复直调的兼容路径。
- 无需承诺固定的 token 节省比例。

## Requirement and traceability coverage

已独立确认固定基线为 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`，当前计划版本和批准版本均为 R2。

实际任务差异为四个生产文件、两个测试文件，共 **+70/-11**，以及新增规范计划。全部差异均能映射到 R2 §10、§15、§16。共享工作树中其他任务的修改已排除。

| 需求 | 审计结果 | 独立核实依据 |
|---|---|---|
| U1 上游延迟加载调查 | 通过 | 已直接读取指定版本 OpenCode 和 Codex 源码 |
| INV-01 移除六项常驻定义与内联签名 | 通过源码审查 | `packages/opencode/src/session/tools.ts:648-656`、`packages/codemode/src/tool-runtime.ts:593-614` |
| INV-02 仅可用时提示一次，保留真实目录计数 | 通过源码审查 | `packages/opencode/src/tool/code-mode.ts:188-210`、`packages/codemode/src/tool-runtime.ts:613-644` |
| INV-03 保留搜索、调用、参数、结构化结果及权限 | 通过源码审查 | `packages/opencode/src/session/tools.ts:235-294`、`packages/opencode/src/tool/registry.ts:149-187`、`packages/opencode/src/permission/index.ts:398-405` |
| INV-04 保持非目标工具及显式开关语义 | 通过源码审查 | `packages/opencode/src/tool/code-mode.ts:115-119`、`packages/opencode/src/session/tools.ts:620-680` |
| 精准调整，避免过度接线 | 通过 | 四个生产文件均处于原有展示决策路径 |
| 独立核验机械检查 | 待完成 | R2 §18、§23 |

### 上游调查复核

- [OpenCode v2.5.1 MCP 初始化](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/mcp/index.ts#L1242-L1264)先恢复已保存的工具目录，再异步启动启用的服务器；[目录预算](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/codemode/catalog.ts#L52-L72)对未固定工具默认使用零内联预算。
- [Codex 工具曝光策略](https://github.com/openai/codex/blob/3592297eaa983c9677fb738a2a804b10612aa2f8/codex-rs/core/src/tools/spec_plan.rs#L430-L442)区分直接、延迟和 Code Mode 曝光；[MCP 连接管理](https://github.com/openai/codex/blob/3592297eaa983c9677fb738a2a804b10612aa2f8/codex-rs/codex-mcp/src/connection_manager.rs#L834-L852)支持满足策略和缓存条件时推迟启动。

本地 Notebook 来自内置插件。调整模型展示符合实际问题的归属。

### 测试敏感性

- S1 在 `packages/codemode/test/codemode.test.ts:1770-1785` 同时验证精确路径排除、优先级、目录计数、搜索和真实调用。基线会内联两个签名，能够触发失败。
- S2 在 `packages/opencode/test/session/execute.test.ts:528-608` 覆盖全部、部分、全部筛除及禁用 Execute 四种场景，并分别检查普通请求与 OAuth 请求。原完整目录断言保留在全部 Notebook 筛除场景。
- 已核对 R2 §18 临时探针源码及基线失败输出。基线启用时两个出口均为 `direct=6 / inline=6 / hint=0`。
- 当前审计会话实际执行 `search({ query: "vscode_notebook" })`，返回全部六项路径，`remaining=0`。这项观察仅用于确认既有搜索能力。

## Primary-path and fallback verdict

**通过。**

宿主依据过滤后的目录识别 Notebook，`SessionTools.resolve` 决定直接入口，通用库的 `searchOnly` 仅影响签名选取。搜索索引、执行树和真实权限检查继续使用完整获准目录。

R2 新增的原生 Execute 身份判断有实际依据：

- `packages/opencode/src/tool/tool.ts:209` 保留原生运行时合同。
- `packages/opencode/src/tool/registry.ts:136-157,362` 证明普通插件工具不具备该原生合同。
- `packages/opencode/src/session/tools.ts:649,672` 复用同一判断控制隐藏和提示。

同 ID MCP 通过已有的 `mcpStructured` 来源标记排除，无需新增注册字段。

新增替代成功路径为零，新增诊断决策占比为 **0%**。

## Code quality verdict

**源码质量审查通过，机械验证待独立核实。**

- 未引入新的 `any`、不受检类型断言、类型抑制、依赖或配置。
- 新增公共选项有明确需求支撑，通用库保持宿主无关。
- 已删除失效判断和测试注释。
- 本轮独立运行的 `git diff --check` 以及相对固定基线的六文件差异检查均通过。

R2 §23 记录了 Code Mode 373 项测试通过、OpenCode 176 项测试通过、临时探针 6 项通过，以及两包类型检查和 guard 通过。当前只能将这些数字列为计划记录，尚未独立核实全部绿色结果。跨会话日志检索因授权范围限制被拒绝，非 Git 命令仍待授权。

## Release verdict

**BLOCK — R2，实施全范围审计第 1/3 轮，仅剩机械验证放行条件。**

- 实现阻塞缺陷：无。
- 非阻塞发现：无。
- 尚未满足的放行条件：独立核实 R2 §18 的测试、类型检查、临时探针及 guard 结果。

请授权运行上述既定检查，或提供本次检查可直接读取的原始结果。当前无需修改生产代码、测试或 R2 设计。
````

````markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

无。上一轮待核实的机械验证条件已满足。本轮新增内容仅涉及验证证据、审计记录和既有 TUI 展示行为说明，未改变 R2 的实施方案、生产代码或测试断言。

## Follow-up

保留 R2 §20 已记录的三项独立议题：

- V2 Session 的独立工具物化路径。
- Execute 总时间预算与 Notebook 单格执行预算的差异。
- TUI 对 Execute 子调用的聚合展示。

本轮验证期间出现过一次 `leaf never entered` 超时。已核对 `packages/opencode/test/session/execute.test.ts:2589-2596,2621` 和 `packages/opencode/test/lib/effect.ts:152-162`，失败发生在等待 `glob` 进入执行钩子的两秒实时时限内。原用例独立连续运行三次通过，完整四文件回归随后通过。超时原因尚未确定，测试时限及断言保持原样，当前结果不构成本次改动的阻塞项。

## Rejected speculation

- 无需增加 MCP 延迟启动机制、通用搜索工具或模型专属分支。
- 无需修改 Notebook 注册、Bridge、权限或执行链。
- 无需增加执行失败后的直接调用路径。
- 无需为单次测试超时增加生产重试或放宽测试时限。

## Requirement and traceability coverage

固定基线已再次确认为 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd`，当前计划与批准版本均为 R2。

逐项复核实际差异，仍为四个生产文件、两个测试文件，共 **+70/-11**，以及新增规范计划。六个文件的差异与第一轮一致，共享工作树中的其他任务改动已排除。

| 需求 | 结论 | 核实依据 |
|---|---|---|
| U1 上游延迟加载机制调查 | 通过 | R2 §4、§13；上轮直接核验的 OpenCode v2.5.1、dev 和 Codex 指定提交源码 |
| INV-01 移除六项常驻定义与内联签名 | 通过 | `packages/opencode/src/session/tools.ts:648-656`、`packages/codemode/src/tool-runtime.ts:593-614` |
| INV-02 仅可用时提示一次，保留真实目录计数 | 通过 | `packages/opencode/src/tool/code-mode.ts:188-210`、`packages/codemode/src/tool-runtime.ts:613-644` |
| INV-03 保留搜索、参数、结构化调用与逐项权限 | 通过 | `packages/opencode/src/session/tools.ts:235-294`、`packages/opencode/src/permission/index.ts:398-405`、临时探针及插件合同测试 |
| INV-04 保持非目标工具及显式开关语义 | 通过 | `packages/opencode/src/tool/code-mode.ts:115-119`、`packages/opencode/src/session/tools.ts:620-680`、开关与同名覆盖探针 |
| 精准调整，避免过度接线 | 通过 | 实际差异与 R2 §10、§15、§16 一致 |
| 机械验证 | 通过 | R2 §23 原始命令输出及本轮 Git 检查 |

### 原始需求反馈验证

已直接读取 `docs/plans/notebook-execute-discovery.md:431-563` 的原始命令输出，并与临时探针源码、真实测试断言和生产调用链交叉核对。

| 场景 | Notebook 直接定义 | Notebook 内联签名 | 发现提示 |
|---|---:|---:|---:|
| 基线，普通请求 | 6 | 6 | 0 |
| 基线，OAuth 请求 | 6 | 6 | 0 |
| R2，普通请求 | 0 | 0 | 1 |
| R2，OAuth 请求 | 0 | 0 | 1 |
| R2，当轮禁用 Execute | 6 | 0 | 0 |

六项 Notebook 工具仍可通过 `search({ query: "vscode_notebook" })` 发现。保留 6、1、0 项的筛选矩阵、结构化 summary 调用、自定义 Execute 覆盖、同 ID MCP 共存与单独存在场景均符合 R2 的验收条件。

## Primary-path and fallback verdict

**通过。**

- `SessionTools.resolve` 依据实际选中的内置 Execute 决定直接入口。
- OpenCode 宿主复用同一 Notebook 判定，生成按需发现路径及单条动态提示。
- Code Mode 通用库仅通过 `searchOnly` 改变内联选择，完整目录、搜索索引和执行树保持原有职责。
- 原生工具身份和 MCP 来源均复用既有合同，未增加注册接线。

新增替代成功路径为零，新增诊断决策占比为 **0%**。本轮没有增加生产分支、配置、兼容层或回滚机制。

## Code quality verdict

**通过。**

已核对 R2 §23 保存的机械检查原始输出、命令工作目录、退出状态及对应测试源码。本轮独立执行了只读 Git 检查，Bun 结果依据上述原始输出复核。

| 检查 | 结果 |
|---|---|
| Code Mode 全包测试 | 373 pass / 0 fail |
| OpenCode 四文件回归 | 176 pass / 0 fail，1631 次断言 |
| Notebook 原始场景探针 | 6 pass / 0 fail，32 次断言 |
| S1 定向测试 | 1 pass，5 次断言 |
| S2 定向测试 | 1 pass，150 次断言 |
| 超时用例独立复验 | 3 pass / 0 fail |
| 两包 `bun typecheck` | 均以 0 退出 |
| 六文件 guard | 0 错误、0 提示 |
| `git diff --check` | 通过 |
| 相对固定基线的限路径差异检查 | 通过 |

未发现新增类型逃逸、重复实现、权限弱化、失效辅助逻辑或无关重构。

验证范围覆盖真实请求准备、Execute 搜索与调用、受控 Bridge 应答。真实 VS Code 扩展、内核、外部 Provider 和实际计费未启动或测量，与 R2 的验收范围一致。

## Release verdict

**APPROVE — R2，实施全范围审计第 2/3 轮。**

- Blocking findings：无。
- Non-blocking findings：无。
- 第一轮机械验证放行条件：已满足。
- 生产代码及测试差异：与第一轮一致。
- 无需进一步修订计划或修改实现。

本次批准仅适用于 `docs/plans/notebook-execute-discovery.md` **R2** 及本轮核实的六文件实现差异。主执行方可按仓库流程归档本轮审计结论，转入 `verified`，并按用户授权仅提交本任务的七个文件。
````

````markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

无。本轮变更仅涉及 S1 测试夹具的格式调整及规范计划中的验证记录，未改变已批准的行为、接口、测试断言或生产实现。

## Follow-up

保留 R2 §20 的三项既有独立议题：

- V2 Session 的独立工具物化路径。
- Execute 总时间预算与 Notebook 单格执行预算的差异。
- TUI 对 Execute 子调用的聚合展示。

上一轮记录的单次 `leaf never entered` 超时已经过独立用例及完整回归复验，本轮未修改其执行路径、断言或等待时限。

## Rejected speculation

- 无需因测试夹具换行而升级计划修订号。
- 无需引入 MCP 延迟连接、新搜索工具或额外注册接线。
- 无需增加运行失败后的直调回退机制。
- 无需调整或绕过提交门禁。

## Requirement and traceability coverage

已重新核对原始需求、完整 R2、历次审计记录及相对固定基线 `b8eeb4eaad3ac87e63dceea0be89aba30f5292cd` 的全部任务差异。

当前六个代码及测试文件共 **+74/-11**，另有新增规范计划。与上一轮批准差异相比，唯一代码变化是 `packages/codemode/test/codemode.test.ts:1771-1775` 的对象字段换行，增加四行。四个生产文件及 OpenCode 集成测试的 Git 内容标识均与上一轮一致。

| 需求 | 审计结果 |
|---|---|
| U1 上游 MCP 延迟加载与按需发现机制调查 | 通过 |
| INV-01 六项 Notebook 直接定义及常驻内联签名为零 | 通过 |
| INV-02 仅可用时提示一次，目录计数及完整性准确 | 通过 |
| INV-03 保留搜索、原路径、参数、结构化调用及权限 | 通过 |
| INV-04 保留非目标工具、同名 MCP、显式开关语义 | 通过 |
| 精准调整，避免侵入性接线修改 | 通过 |
| 提交门禁拒绝后的格式修正 | 通过差异及规则复核 |

原始场景验证记录与最终实现保持一致：普通请求及 OAuth 请求在启用 Execute 时均为 `direct=0 / inline=0 / hint=1`，当轮关闭 Execute 时为 `6 / 0 / 0`。全部六项 Notebook 工具仍可通过 Execute 搜索。

## Primary-path and fallback verdict

**通过。**

`SessionTools.resolve` 负责直接入口选择，OpenCode 宿主负责 Notebook 身份识别与动态提示，通用 Code Mode 库通过 `searchOnly` 控制内联签名选择。

完整搜索索引、执行树及权限链均保持原有职责。原生 Execute 身份判断与 MCP 来源识别继续复用已有合同。

本轮格式调整没有增加任何执行分支。新增替代成功路径为零，新增诊断决策占比为 **0%**。

## Code quality verdict

**通过。**

### 提交门禁复核

已直接检查：

- `script/guard/rules.ts:386-387`
- `script/guard/size.ts:46-95,157-169`
- `script/guard/check.ts:661-670`
- `.husky/commit-msg:1-3`

依据实际 Git 差异独立核算，S1 新增的 21 行平均长度为 **41.76**，低于该文件的 47 字符门限。其余五个文件的新增行均长亦满足对应规则。测试夹具的字段、返回值及五项断言均未改变。

### 验证结果

已复核 R2 §23 保存的原始命令输出，并独立执行只读 Git 差异检查。

| 检查 | 结果 |
|---|---|
| 格式调整后 S1 定向测试 | 1 pass，5 次断言 |
| 格式调整后 Code Mode 全包测试 | 373 pass / 0 fail |
| 格式调整后 Code Mode 类型检查 | 退出码 0 |
| 格式调整后六文件 guard | 0 错误、0 提示 |
| OpenCode 四文件回归 | 176 pass / 0 fail |
| OpenCode 类型检查 | 退出码 0 |
| Notebook 场景探针 | 6 pass / 0 fail |
| 本轮 `git diff --check` | 通过 |
| 相对固定基线的限路径差异检查 | 通过 |

`--files` 检查与实际 `commit-msg` 门禁使用不同入口。本轮已核实导致首次提交失败的均长条件得到修正，实际提交钩子的再次执行仍属于后续提交步骤。

## Release verdict

**APPROVE — R2，实施全范围审计第 3/3 轮。**

- Blocking findings：无。
- Non-blocking findings：无。
- 未解决的阻塞性开放决策：无。
- 首次提交失败对应的格式问题：已修正。
- 无需升级计划版本或继续修改实现。

批准仅适用于当前 R2 及本轮核实的 **七个任务文件**。主执行方可归档本轮审计结论，恢复 `verified` 状态，并按原始授权重新执行限路径提交，正常通过提交钩子后核实提交结果。
````
