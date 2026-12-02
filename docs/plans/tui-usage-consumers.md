# Canonical Implementation Plan: TUI 用量消费收敛（D 组）

> Status: verified
>
> Revision: R1
>
> Approved revision: R1
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户 D 组实施请求及其前一轮业务保持、测试和复用要求；GOAL generation 2
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-02
>
> Fixed baseline: `2543d81617140c42c576c33724fb898b2d3193e3`
>
> Target: verified-implementation-and-commit

本文件是本任务唯一实施依据。全部设计和验证范围相对上述 R1 实施前基线；聊天分组和此前 inspect 不构成批准。当前按已批准 R1 实施。

## 1. Verbatim Requirement

用户本轮原文的任务和终态：

> 下面将会由你来完成对应的D组的完整部分。避免引入新的防御性逻辑和业务层的依赖关系,保持修改的整体精准和克制。
>
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

用户前一轮原文的行为、测试和复用要求：

> 这样的话，你的并行的多个会话将分别负责不同的Part。你们之间的冲突性将会大大降低，同时又能够去在不影响外部的体感的这种业务和实际行为逻辑的情况下，同时对内部的这种大规模的防御性等等逻辑去进行相应的调整以及优化。
>
> 那按理来讲，你的这些东西Prompt或者说模给返回给模型的东西应该不会被修改。
>
> 按照我的理解，你应该是不需要去新增测试的，而且即使要去新增的话，我觉得你测试的也不应该说是为了这个防御性逻辑再去测一次，因为这这就会显得很奇怪，因为防御性逻辑本身是由契约层所约束的，所以你要去调整测试层的话，那按照我的理解，你最多就是把测试层中类似的这种防御性的这种问题，或者说这种重复计算啊、重复引用啊等等这种东西去给它做约束、做调整，让生产代码让生产和测试使用的逻辑整体归，呃，整体一致，且避免说使用两套不同逻辑，或者说引用不同的东西。
>
> 比如上游引入了某一些这个接口啊、分支啊、逻辑啊，那我们就去做复用，然后去做扩展。就比如说你说两套逻辑重叠了，OK，那我们就把我们所实现这套逻辑的各种接口啊、Schema等等内容，去扩展到对应的内容上，同时避免再度引入新的一些各种接口啊、函数啊、业务啊等内容。

D 组指此前分组中的 TUI 用量消费：三个视图复用现有统计入口，去掉重复助手定位、尾部读取和死参数；完整处理六个生产文件及实际受影响的测试调用。

本轮用户 GOAL 合同全部阶段继续适用：先 canonical plan、独立方案审计，exact revision 获得 `No blocking findings` 与 `APPROVE` 才实施；加载 approved-plan-implementation 后执行反馈、回归、类型检查，独立实现审计通过后记录 verified 并提交。审计技能只由 auditor 加载。生产概念须有来源、禁止新 fallback、固定原始基线、保持完整范围。最多 6 轮方案审计及 3 轮实现审计，失败调用连续最多 3 次。记录 verdict 原文，材料性变更递增 revision 并清空 approval。无关工作树和 index 保持不动；中文多行 commit，不 amend、不跳 hook、不 push。

## 2. Explicit Non-Goals

- A/B/C 组生产文件、Core token 算法、协议/Schema/生成 SDK、Guard/Gate/Actions 均不修改。
- Prompt、模型回执、Agent Loop、Task nudge、模型选择恢复、重试时钟、50ms 发布节奏、token 箭头均保持。
- 不新建 UI controller、hook、store、缓存、共享 helper、测试框架或业务依赖。
- 不改 `projectAccounting` 的运行时选路和计算，不清理未受影响的历史分支或注释。
- 不新增永久回归断言；保留既有独立数值、交互和请求行为断言，只同步废弃的调用参数。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `AGENTS.md` | 复用现有模块；不加单次 helper；包内运行测试及 `bun typecheck`；保留 V1/V2 和依赖方向 |
| `CONTEXT.md:73-81,139-147,378-411` | Session/Client/Model Tool Output 词义；TUI 是界面 owner，Core 拥有运行时 |
| `docs/adr/README.md` | 当前 ADR 仅有 triage 标签决策，无本任务相关领域 ADR |
| `.opencode/policy/first-principles-engineering.md` | 固定基线、primary-path repair、证据分类、双向映射、独立审计和提交门禁 |
| `.opencode/templates/canonical-plan.md` | 本计划 24 节结构 |
| `packages/tui/package.json`, `bunfig.toml`, `tsconfig.json` | TS/TSX、Solid preload、现有包内测试及类型检查 |
| `package.json:7` | 仓库声明 `bun@1.4.4`；当前 shell 默认 1.4.5 与其不同 |
| `packages/opencode/AGENTS.md`, `test/AGENTS.md` | 仅同步两处既有测试参数；按既有 Effect fixture 运行 |

`packages/tui` 无额外 AGENTS；`docs/plans` 是既有计划目录。工作树已有的工具文件删除/disabled、opencode config、`linux-slow-tail-optimization.md` 均不属于本任务。

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `packages/tui/src/component/prompt/index.tsx:290-354` | 当前请求参数、重复过滤、零值/费用/节流展示 | reachable |
| `packages/tui/src/routes/session/subagent-footer.tsx:64-126` | 子会话相同重复工作，保留独立 session | reachable |
| `packages/tui/src/feature-plugins/sidebar/context.tsx:37-87` | 侧栏相同重复工作和请求累计展示 | reachable |
| `packages/tui/src/util/token-accounting.ts:64-421` | Projection 类型、共享 owner、尾部测量、请求选路、数值输出 | reachable |
| `packages/tui/src/context/sync.tsx:230-263,1538-1544` | 按消息响应式测量、shareAccounting 注册和历史请求入口 | reachable |
| `packages/tui/src/util/context-usage.ts:1106-1138` | 旧记录按模型选 last、死 parts 参数 | reachable |
| `packages/tui/src/plugin/adapters.tsx:119-138` | sidebar session.get 直通 Sync 同一对象 | reachable |
| `packages/tui/src/util/token-estimate.ts`, `util/locale.ts` | 原有数值和格式器；实验直接调用生产实现 | reachable |
| `packages/opencode/src/token/accounting.ts` | 既有 re-export，必须同步跨包测试，生产文件不改 | reachable |
| `packages/tui/test/util/token-accounting.test.ts` | prepared/zero/缺页/确认/密度/旧历史的独立预期 | observed |
| `packages/tui/test/context-usage.test.ts`, `test/util/presentation.test.ts` | 上下文分类、展示与历史计算回归 | observed |
| `packages/tui/test/cli/cmd/tui/sync.test.tsx:1913-1954` | 真实 Sync 重建后旧统计入口和持久累计保持 | observed |
| `packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx` | 真实组件提交及 retry/UI 回归 | observed |
| `packages/tui/test/routes/session/subagent-footer-retry.test.tsx` | 子会话隔离、原错误详情、运行中零用量 | observed |
| `packages/opencode/test/token/accounting.test.ts:120-127` | re-export 的持久累计断言 | observed |
| `packages/opencode/test/session/processor-effect.test.ts:893-947` | 真 HTTP fixture 的无 usage 输出与统计 | reachable |
| `/tmp/opencode/tui-usage-loop.ts` | 抽取实际 memo 函数体、测量重复工作并比较 24 个显示快照 | observed |

## 5. Current Behavior

```text
Session request/tokens + message/part events
 -> Sync per-message measureMessage -> summarizeAccounting
 -> shareAccounting(session, accessor)
 -> Prompt / child footer / sidebar memo
 -> tokenAccounting -> projectAccounting -> rendered usage
```

三个 memo 到达 `tokenAccounting` 时已有有效 `session.request`，没有传历史 requestID。`projectAccounting` 因而用 request.assistantID 在共享 summary.byID 中选助手，从 item.tail 取得已测尾部。三个 memo 仍先 filter assistant、filter request assistant、at(-1)、读取 lastParts，再把这些不会参与当前选路的参数传进去。

`Projection.parts` 全实现无读取者。`Projection.last` 在没有 active request 的旧历史/显式投影中仍使用，尤其 context-usage 按模型选定 last；Sync 的历史入口也保留它。`getParts` 仍服务没有共享 owner 的正常计算，继续保留。

移除这些读取不移除实际更新来源：Sync 的 per-message memo 继续订阅 message/part；tokenAccounting 消费 shared accessor，视图仍订阅 request、持久 totals 和 summary。sidebar adapter 返回同一 Sync Session。无需新订阅或缓存。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 当前助手在可见页中 | Sync message/part | Session.request 携带身份 | 三个 usage memo | projectAccounting | observed |
| 当前助手缺页或尚未出现 | 服务端 request/prepared | request 可独立于 visible history | 三个 memo/统计测试 | projectAccounting | observed |
| prepared 为零、确认值为零 | 服务端 usage | 零是合法值 | 空页/零值测试 | 既有估算模块 | observed |
| idle/busy/retry、首次快照缺失 | Session status/同步 | 既有 UI 分支决定隐藏或零值 | Prompt/footer/sidebar | 各视图 | observed |
| 无 request 的旧历史 | 保留历史/测试 | 必须保留显式 last 及 getParts | context-usage/Sync/accounting | 原兼容路径 | observed |
| 显式历史 requestID | Sync.accounting 调用者 | 历史身份优先，不能借 active | projectAccounting | 原历史路径 | observed |
| 模型输入或 Agent Loop | 本次改动没有写入路径 | 只计算显示值 | 不可从本次路径修改 | 既有运行时 | contracted |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | 当前请求消费端不重新定位共享 owner 已选的助手或读取无消费者的尾部参数 | 三个 memo 与 projectAccounting 路径；临时红绿实验 | 性能反馈环，不新增永久调用次数测试 |
| INV-02 | step/request/session 数值、费用、百分比、prepared/zero/缺页结果保持 | 用户行为保持要求与原统计语义 | token-accounting/context-usage/presentation |
| INV-03 | 旧历史和显式请求继续按既有 last/requestID/getParts 选路 | projectAccounting:279-284、context-usage:1129 | accounting 两包测试、Sync 恢复测试 |
| INV-04 | UI 继续更新；子会话隔离、零值显示、50ms 节流及交互保持 | Sync owner 和既有真实组件路径 | sync/prompt-submit/subagent-footer |
| INV-05 | 仅六个 TUI 生产文件，无新依赖/状态/helper/模型输入或运行时行为变化 | 用户 D 组范围 | diff、包内类型检查及组合回归 |
| INV-06 | 既有测试继续用实际生产实现，独立预期不变，全部旧调用完成同步 | re-export 和四个测试文件 | 两包选测和类型检查 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | 三个 memo 在调用 accounting 前重新 filter/查 Part；Projection 仍强制死字段 | TUI 调用方和内部 Projection 参数 | 真实函数体实验，100 条消息每视图 2 次过滤、150 次谓词、1 次无用 Part 查询 |

统计数值本来正确；本次原始症状是多余的消费端工作，不虚构数值错误。源头是集中统计后仍保留旧调用约定；修复只删调用方冗余与死参数，不改变统计算法。

已运行的红绿反馈命令（cwd `packages/tui`）：

```sh
bun /tmp/opencode/tui-usage-loop.ts baseline
bun /tmp/opencode/tui-usage-loop.ts candidate
```

实验从固定 baseline 的实际三处 memo 提取函数体，用生产 tokenAccounting、shareAccounting、getContextLimit、Locale 运行。candidate 仅在内存删除四个无用声明和调用参数。8 类输入乘 3 视图，比较完整返回快照；100 条消息场景另计过滤谓词与 Part 查询。不是另写一套统计公式，也不对最终代码做源码形状断言。

结果：baseline 24 快照等价，但冗余操作合计 45，断言 exit 1；candidate 24 快照一致，冗余操作 0，exit 0。正常 visible 场景每视图从 2 filters/150 visits/1 part lookup 降为 0/0/0。初版实验有函数作用域命名冲突，修正 harness 后才取得上述红绿信号；这不是产品失败。

本次是已定位的小型冗余修复，跳过随机多假设/bisect：直接测量已确认路径，并用删除候选反证其输出作用。该临时探针只作为诊断，不提交为长期实现细节测试。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 测量与汇总 | Sync/accounting | 一次消息贡献、正确身份和数值 | 已有实际 owner | 视图没有新增计算责任 |
| 当前用量呈现 | 三个视图 memo | 显示值、状态、格式 | 保留现有 UI 分支 | 不交给新 controller |
| 历史 last | context-usage/Sync 的原调用 | 保留旧记录选择 | 有真实兼容路径 | 本次不删全局 last |
| Projection 参数 | token-accounting 私有类型 | 接收真正被读取的输入 | 无外部公开 package subpath | 不改 SDK/Schema |

## 10. Single Approved Primary-Path Design

1. 在 Projection 中删除 `parts`；`last` 改为可省略，保留当前值类型和运行时选路。
2. 三个视图删除 `assistants`、`requestAssistants`、`last`、`lastParts`，改传 `{ session }` 或 `{ session: session() }`。去掉不再使用的 AssistantMessage 类型 import，移除仅解释被删定位的失效注释；不改其他 UI 表达式。
3. Sync.accounting 和 computeContextData 只删除调用对象的 `parts`，保留既有 last 选择、原顺序和其它逻辑。
4. 四个现有测试文件同步删除 Projection.parts。当前请求用例可采用 `{ session }`；需要旧历史 last 的用例保持。测试预期、fixture 业务数据和模型行为断言不改。
5. 复跑原反馈环 current 模式、原行为测试、回归、两包 typecheck，完成独立实现审计后提交。

```text
原 Sync owner -> 原 tokenAccounting/projectAccounting -> 原 UI 格式/节流
```

无新生产函数、接口方法、运行时分支、恢复路径或依赖。参数放宽只让已由 active request 确定身份的调用省去无用 last；原有无 request 调用继续传自己的 last。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| Sync 共享贡献读取 | current | primary-contract branch | yes | 运行时决策不改 | preserve |
| 没有共享 owner 时通过 getParts 测量 | current | existing compatibility | yes | 不扩展 | preserve |
| 无 active request 时 last/显式 requestID | current | existing compatibility | yes | 不改 | preserve |
| 各视图原零值/隐藏分支 | current | primary-contract branch | yes | 不改 | preserve |
| 新 guard/retry/cache/fallback | proposed: none | forbidden fallback | no | 0% | reject |

新增诊断决策面 0%，新增备用成功路径 0。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 三处助手过滤链及 lastParts | 原调用方定位职责残留 | active request 已在 summary.byID 定位 | 三个视图 |
| Projection.parts | 原尾部交接字段 | 尾部已在 measureMessage/item.tail；无读取者 | 类型及全部调用 |
| 强制传 last | 内部参数旧形状 | 当前请求不消费；旧历史仍可显式传 | last 可省略 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 | 三个 memo -> accounting | 删除四个声明和无用参数 | 原反馈 current 模式 |
| INV-02 | projectAccounting -> formatted usage | 计算和格式不改 | 24 快照对照；49 个统计/context/presentation 基线用例 |
| INV-03 | 旧历史/context/Sync requestID | 两处只去 parts、保留 last | 两包 accounting；Sync interrupted restore |
| INV-04 | SDK events -> Sync -> memo -> UI | 保留 owner/节流/状态/交互 | 71 个 Sync/Prompt/footer 基线用例 |
| INV-05 | 六个生产文件 | 无新模块/依赖/运行时概念 | diff 审计、TUI typecheck |
| INV-06 | re-export -> 跨包测试 | 四个测试文件参数同步 | OpenCode accounting/processor 选测、两包 typecheck |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| Projection 去 parts、last 可省略 | INV-01/03/06 | 无 parts 读取、active request 不用 last | 旧参数类型强制提供死字段；只精简类型 |
| 三个视图直接传 session | INV-01/02/04 | shared owner 已有贡献与请求身份 | 直接复用现有实现，无新概念 |
| Sync/context 的死参数删除 | INV-03/06 | 同一个 Projection | 让现有调用匹配缩小后的内部输入 |

新增 production concept 数为零；上表记录既有输入与调用的收缩。

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| `packages/tui/src/component/prompt/index.tsx` | modify | 删助手定位/尾部参数/失效注释与类型 import | 净减约 8-14 |
| `packages/tui/src/routes/session/subagent-footer.tsx` | modify | 同上，保留子会话和显示 | 净减约 6-10 |
| `packages/tui/src/feature-plugins/sidebar/context.tsx` | modify | 同上，保留 sidebar 数值范围 | 净减约 6-10 |
| `packages/tui/src/util/token-accounting.ts` | modify | 精简 Projection 和 Part import；运行时不改 | 净减约 1 |
| `packages/tui/src/context/sync.tsx` | modify | 删除 parts: [] | 一行替换 |
| `packages/tui/src/util/context-usage.ts` | modify | 删除调用对象 parts；保留 last 选择 | 一行替换 |
| `packages/tui/test/util/token-accounting.test.ts` | modify | 既有调用参数同步，预期不改 | 约 4 行替换 |
| `packages/tui/test/cli/cmd/tui/sync.test.tsx` | modify | 既有恢复测试调用参数同步 | 1 行替换 |
| `packages/opencode/test/token/accounting.test.ts` | modify | re-export 既有调用参数同步 | 1 行替换 |
| `packages/opencode/test/session/processor-effect.test.ts` | modify | 既有 HTTP fixture 统计调用参数同步 | 1 行替换 |
| `docs/plans/tui-usage-consumers.md` | add | 唯一计划和审计/验证记录 | 本文 |

两处 OpenCode 测试是实际消费关系，不扩展 D 组生产职责。并行会话如果改动同一路径，先核对是否冲突；不得覆盖。计划不要求触及任何 A/B/C 组生产文件。

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 实际 memo 的重复过滤/尾部获取成本 | baseline 原函数体操作计数 45 > 0 | 删除无效消费路径并精简输入 | 24 个返回快照保持，原统计数值测试 |
| 2 | 内部类型收缩后的旧调用必须同步 | 旧 parts 对象不符合新 Projection | 只同步现有调用参数 | 两包 typecheck、原测试断言 |

用户要求优先复用现有测试。本次不新增永久测试或源码扫描/调用次数断言。slice 1 是临时诊断红绿，不将 slice 2 的迁移编译错误冒称基线产品缺陷。已有数值与真实组件测试在重构前后均应为绿。

## 17. Comments

不新增注释。删除直接解释已删除 assistant/lastParts 定位的注释；必要的请求范围、持久统计和节流说明保留。其余未修改代码的历史注释不清理。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun /tmp/opencode/tui-usage-loop.ts baseline` | `packages/tui` | 已执行 RED，45 冗余操作；100 条消息每视图 150 谓词访问 |
| `bun /tmp/opencode/tui-usage-loop.ts candidate` | `packages/tui` | 已执行 GREEN，24 快照等价、0 冗余操作；只修改内存副本 |
| `bun /tmp/opencode/tui-usage-loop.ts current` | `packages/tui` | 实施后读取实际生产函数体复验 |
| `bun test test/util/token-accounting.test.ts test/context-usage.test.ts test/util/presentation.test.ts --timeout 30000 --only-failures` | `packages/tui` | 基线已执行 49 pass / 0 fail / 491 assertions；实施后复跑 |
| `bun test test/cli/cmd/tui/sync.test.tsx test/cli/cmd/tui/prompt-submit-transport.test.tsx test/routes/session/subagent-footer-retry.test.tsx --timeout 30000 --only-failures` | `packages/tui` | 基线 71 pass / 0 fail / 268 assertions；实施后复跑 |
| `bun test test/token/accounting.test.ts --timeout 30000 --only-failures` | `packages/opencode` | 基线 5 pass / 0 fail / 9 assertions；实施后复跑 |
| `bun test test/session/processor-effect.test.ts -t 'capture reasoning from http mock' --timeout 30000 --only-failures` | `packages/opencode` | 原有真实 HTTP/统计联动用例 |
| `bun test --timeout 30000 --only-failures` | `packages/tui` | 修改后全 TUI 回归 |
| `bun typecheck` | `packages/tui` | 基线已通过；实施后复跑 |
| `bun typecheck` | `packages/opencode` | 跨包 re-export 的编译消费验证 |
| `git diff --check` | repo root | 无空白差错 |

真实组件基线会输出 `/tmp/opencode/state/kv.json` 缺失日志，测试仍全部通过；记录该基线噪声，不在此任务修改 KV 或 fixture。

临时反馈脚本使用 TypeScript AST 定位 memo 并执行实际函数体、真实 accounting 和格式器；它不模拟 Solid 响应式调度，后者由现有真实 Sync/组件回归验证。不声明端到端速度百分比。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 plan；0 production/test | 无新模块和永久测试 |
| Files modified | 6 production + 4 tests | 完整直接调用链 |
| Files deleted | 0 | 局部删减 |
| Production lines | 总增删约 60-100，净减约 20-35 | 删除重复定位与相关失效注释；保留计算 |
| Test lines | 总增删约 12-22 | 仅参数同步 |
| Generated lines | 0 | 无公共协议变化 |

## 20. Real Risks and Open Decisions

真实需保持的路径是无 request 的历史 last 和 getParts、Sync 响应式 owner、缺页 prepared。通过不改运行时算法和已列验证保持。全部为范围内原行为，无需新增防御。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 组件测试 KV 缺失日志 | 基线真实组件测试输出 | 71 项通过，存在 ENOENT 日志 | plan preparation |
| 本机 Bun 1.4.5 / SQLite 3.54.1 无法执行 processor fixture 中 Session.get 的嵌套查询 | 当前及原始基线同失败；仓库指定 Bun 1.4.4 / SQLite 3.53.4 下当前用例完整通过 | 原始基线同报 `VIEWs and/or subqueries nested too deep`；此兼容问题保留范围外，D 组使用已指定运行时完成验证 | implementation audit 1, F-01 |

### Rejected Speculation

不为不存在的独立公共 Projection JSON 输入增加解码或防御；不增加 global cache 或新 fallback；不扩大到 Core 密度算法、A/B/C 业务。

## 21. Audit Contract

独立 auditor 自行加载 adversarial-audit 和 policy，读取原始完整用户请求、本 revision、实际调用链和全部修改。方案及实现审计都覆盖原始 D 组完整范围；以固定 baseline 检查回归，不把触碰文件扩展成整文件重构要求。primary 不加载审计技能，不发送自评或预设问题列表。判定和 findings 原文记录；材料性修改递增 revision、清空批准再全范围审计。

## 22. Revision Delta and Plan Audit Record

R1：初始完整方案，尚无历史实施。

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings | 无 | APPROVE | ses_dca4679bfffeEj5ZTFoTC52EJ0（同轮续接完成独立探针） |

### Plan Audit Verdict（原文）

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

无新增 Follow-up。范围外的既有问题继续保持原状。

## Rejected speculation

- `Projection` 是内部 TypeScript 参数，当前调用链无需新增解码、校验或缺失字段恢复逻辑。
- 删除视图中的重复读取无需增加订阅、缓存或共享 helper。现有 Sync owner 已订阅消息与 Part，并向消费者提供响应式汇总。

## Requirement and traceability coverage

本轮完整审计原始 D 组需求、R1 全文、六个生产文件的计划改动，以及四个测试文件的受影响调用；固定基线为 `2543d81617140c42c576c33724fb898b2d3193e3`。相关生产和测试文件相对该基线尚无改动。

| 覆盖项 | 独立核查结论 |
|---|---|
| INV-01：消除重复助手定位和尾部读取 | 三个视图到达统计调用前均已确认存在当前 request；`projectAccounting` 随后按 `active.assistantID` 选择贡献，当前路径不消费 `last`。见 `packages/tui/src/util/token-accounting.ts:279-284`。 |
| INV-02：保持统计和显示 | 统计算法、费用、百分比及显示分支保持原样；独立执行的候选探针通过全部 24 个显示快照对照。 |
| INV-03：保留历史路径 | `context-usage` 的模型相关 `last` 选择和 Sync 的历史 `requestID` 路径继续保留，只删除死参数。见 `packages/tui/src/util/context-usage.ts:1129-1134`、`packages/tui/src/context/sync.tsx:1539-1543`。 |
| INV-04：保持更新及交互 | Sync 的消息级测量、汇总 accessor 和 Session 绑定保持；sidebar adapter 返回同一 Sync Session。见 `packages/tui/src/context/sync.tsx:236-263`、`packages/tui/src/plugin/adapters.tsx:123-135`。三处节流、状态分支和子会话选择均保留。 |
| INV-05：范围和依赖克制 | 六个生产文件均有明确改动映射；计划只收缩参数及删除重复工作，未引入新生产概念、依赖或模型输入写入路径。 |
| INV-06：测试使用真实实现 | 已核查四处测试调用及跨包 re-export。参数同步保留既有 fixture、独立数值预期和行为断言。见 `packages/opencode/src/token/accounting.ts:4`。 |

**独立复验结果：**

- `baseline`：退出码 **1**，准确触发冗余操作断言；24 个快照完成比较，累计冗余操作为 **45**。
- `candidate`：退出码 **0**，24 个快照均与基线一致，冗余操作为 **0**。
- 100 条消息场景中，每视图从 **2 次过滤、150 次谓词访问、1 次 Part 查询**降为 **0/0/0**。

该探针对原始基线问题敏感，候选变更仅作用于内存函数体。它验证静态输出一致性和重复工作消除；Solid 调度及真实组件行为仍按 R1 第 18 节执行回归。本轮未复跑完整测试套件或类型检查。

## Primary-path and fallback verdict

通过。

权威路径保持为：

`Sync 消息贡献 → summarizeAccounting → tokenAccounting/projectAccounting → 原视图格式与节流`

第一处冗余发生在三个视图调用统计入口之前：重新过滤助手并读取无人消费的 `parts`。R1 在这些调用方及 `Projection` 参数定义处直接删除冗余，保留已有统计 owner。

无共享 owner 时的 `getParts` 测量、显式历史请求以及无 active request 的 `last` 选择均保持原合同。新增备用成功路径为 **0**，新增诊断决策面为 **0%**。

## Code quality verdict

方案级通过。计划没有新增函数、状态、分支、断言体系或业务依赖；测试只同步废弃参数，生产运行时算法保持原样。实际 diff、类型检查及代码质量仍由实现审计确认。

## Release verdict

**APPROVE — R1，full-scope。**

批准仅适用于当前 `docs/plans/tui-usage-consumers.md` 的 **R1**。记录本 verdict 后可按该精确版本实施；`verified` 和提交仍须完成计划规定的验证及独立实现审计。

## 23. Implementation Evidence

### Actual Files and Diff

已按 R1 修改第 15 节列出的六个 TUI 生产文件和四个既有测试文件，文件清单无扩张。生产 +10/-26，净减 16 行；测试 +7/-7，只有调用参数变化，没有新增测试或断言。运行时统计算法、格式、节流、历史 last、getParts 和 requestID 选路均未修改。

实际 patch 删除三个消费端各四条冗余声明，以及三条直接说明已删除 lastParts 的注释；去掉三处无用 AssistantMessage import，Projection 删除 parts 并允许省略 last，Sync/context 只删死参数。其余上下文注释保持原状。实际净减低于估算，原因是只删直接失效注释。

同工作树其他会话正在修改 Core Diff 和 VS Code Notebook 文件及其计划，全部排除于本任务 diff/提交。原有工具 disabled/config 和 linux-slow-tail 计划也排除。

### Red-Green Test Evidence

方案期：baseline RED（45 冗余操作）/candidate GREEN（0），独立方案审计员复验同结果。实施后 `bun /tmp/opencode/tui-usage-loop.ts current` exit 0：24 个完整显示快照与固定原始基线一致，冗余操作 0；visible 场景每视图 0 filters/0 visits/0 part lookups。

现有行为断言前后保持；没有将临时操作计数探针加入仓库测试。

### Verification Commands and Results

| Command | Cwd | Result |
| --- | --- | --- |
| `bun /tmp/opencode/tui-usage-loop.ts current` | packages/tui | PASS，24 snapshots identical，0 redundant operations |
| `bun test test/util/token-accounting.test.ts test/context-usage.test.ts test/util/presentation.test.ts --timeout 30000 --only-failures` | packages/tui | 49 pass / 0 fail / 491 assertions |
| `bun test test/cli/cmd/tui/sync.test.tsx test/cli/cmd/tui/prompt-submit-transport.test.tsx test/routes/session/subagent-footer-retry.test.tsx --timeout 30000 --only-failures` | packages/tui | 71 pass / 0 fail / 268 assertions；保留基线 KV 日志 |
| `bun test --timeout 30000 --only-failures` | packages/tui | 首次外层 120s 工具窗口超时；同命令以 600s 外层窗口重跑，177.60s 完成，756 pass / 2 skip / 0 fail / 8 snapshots / 3959 assertions |
| `bun typecheck` | packages/tui | PASS |
| `bun typecheck` | packages/opencode | PASS |
| `bun test test/token/accounting.test.ts --timeout 30000 --only-failures` | packages/opencode | 5 pass / 0 fail / 9 assertions |
| `bun test test/token/accounting.test.ts test/session/processor-effect.test.ts -t 'tokenAccounting\|capture reasoning from http mock\|durable session totals' --timeout 30000 --only-failures` | packages/opencode | 5 pass / 1 fail / 40 filtered；processor 的 session.get 发生 SQLite 失败 |
| `bun test test/session/processor-effect.test.ts -t 'capture reasoning from http mock' --timeout 30000 --only-failures` | packages/opencode | 同错误，0 pass / 1 fail / 40 filtered / 4 assertions；失败先于本次修改行 |
| `bun test --preload /tmp/opencode/tui-usage-baseline.ts test/session/processor-effect.test.ts -t 'capture reasoning from http mock' --timeout 30000 --only-failures` | packages/opencode | 内存加载固定基线的 processor 测试与 token-accounting，打印来源；同一 session.get:938 报相同 SQLite 错误，0 pass / 1 fail / 4 assertions |
| `/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline/bun test test/session/processor-effect.test.ts -t 'capture reasoning from http mock' --timeout 30000 --only-failures` | packages/opencode | 仓库指定 Bun 1.4.4，1 pass / 0 fail / 40 filtered / 7 assertions；完整执行原 HTTP fixture 和 accounting 断言 |
| `git diff --check` | root | PASS |

全 TUI 回归原始输出：`/home/bsunas/.local/share/opencode/tool-output/tool_235c407e1001pco2ZevMpQvFD5`。两个既有跳过为非 Windows 的 compiled voice 用例和显式 skipped 的 diff-viewer-file-tree 用例。

SQLite 验证：实际运行版本 3.54.1；尝试进程内 `Database.setCustomSQLite("/usr/lib/x86_64-linux-gnu/libsqlite3.so.0.8.6")` 返回 false，仍为 3.54.1；没有改变仓库、系统库或运行配置。基线 preload 初版 onLoad 过滤过宽而报 harness 错误，改为仅匹配目标文件后，获得上表同源失败。该临时隔离载入没有覆盖工作树文件。

本次未修复范围外 Session SQL 查询，也没有删掉/跳过/降低该测试的断言。实现审计第一轮 B-01 要求补齐 HTTP fixture；查明根 package.json 指定 bun@1.4.4，使用已存在的隔离 1.4.4 二进制完整通过，SQLite 版本为 3.53.4。仅验证执行环境恢复为仓库指定版本，生产/测试 diff、设计和批准 revision 均未变。第二轮 full-scope 审计独立复验通过，B-01 已解决，首轮 verdict 原文保留。

### Original Feedback-Loop Result

PASS。读取实际修改后的三个 memo 函数体，24 个显示输出与固定基线完全一致，重复助手筛选与 Part 查询均为零。只量运行工作，不声明端到端百分比提速。

### Actual Secondary and Replacement Path Inventory

第 11 节所有既有路径保持。无新增运行时分支、成功备用路径、诊断路径、状态、依赖或 helper；新增诊断决策面 0%。

### Remaining Unverified Items

- OpenCode processor HTTP fixture 已在仓库指定 Bun 1.4.4 完整通过；非指定 1.4.5 的 SQL 兼容问题保留 Follow-up，未修复。
- 全 TUI 原有两个 skip 保持，未声称这些平台/显式跳过用例通过。
- 独立实现审计已全范围通过；无范围内未完成验证。verified 后仅提交本任务完整路径。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01 | 无；Follow-up F-01 | BLOCK | ses_dca4679bfffeEj5ZTFoTC52EJ0 |
| 2 | R1 | yes | No blocking findings；B-01 已解决 | 无；Follow-up F-01 保留 | APPROVE | ses_dca4679bfffeEj5ZTFoTC52EJ0 |

### Implementation Audit 1 Verdict（原文）

## Blocking findings

### B-01 已批准的 HTTP 联动验证仍未通过

- **Violated invariant:** R1 第 18 节规定的 processor HTTP fixture 验证，以及原始合同“验证完整后 verified”的完成门禁。
- **Evidence class:** observed。
- **Producer and execution path:** HTTP fixture 完成模型处理与前四项断言后，执行 `Session.get`；SQLite 准备查询时报错，执行尚未到达本次修改的 `tokenAccounting` 调用及其后续断言。
- **Source evidence:** `packages/opencode/test/session/processor-effect.test.ts:933-944`；`packages/opencode/src/session/session.ts:523-526`；`packages/core/src/database/sqlite.bun.ts:74-76`。
- **Canonical-plan evidence:** 第 18 节，`docs/plans/tui-usage-consumers.md:255`；第 23 节明确记录该 fixture 完整通过仍未验证，见 `docs/plans/tui-usage-consumers.md:405`、`:417`。
- **Responsibility owner:** 实施验证流程；底层 SQL 问题由原 Session 查询与数据库实现负责。
- **Concrete behavioral consequence:** 当前无法取得已批准验证项的通过结果，HTTP 生产数据进入统计调用后的断言未执行，完整验证门禁尚未满足。
- **Pre-R1 baseline behavior on the same path:** 独立运行固定基线 preload，得到同一 `Session.get:938` 错误；当前与基线均为 **0 pass、1 fail、4 assertions**。底层缺陷按 Follow-up 处理；本项阻断的是尚未完成的必需验证。
- **Minimal correction direction:** 保持本次源码和既有断言不动，在能够执行原 HTTP fixture 的环境补齐该验证并取得通过结果，再提交实现复审。

## Non-blocking findings

无。

## Follow-up

### F-01 Session 查询触发 SQLite 嵌套深度错误

独立复现当前实现与原始基线均报：

```text
SQLiteError: VIEWs and/or subqueries nested too deep
```

失败发生于 `packages/opencode/src/session/session.ts:524` 的查询，经 `packages/core/src/database/sqlite.bun.ts:76` 准备执行。这两个 owner 文件相对固定基线均无修改，本次参数收缩也尚未执行。

该问题属于范围外既有缺陷，保留 Follow-up；D 组无需顺带修改 SQL、增加 fallback 或降低测试断言。其造成的验证缺口见 B-01。

## Rejected speculation

- 删除消费端读取无需新增响应式订阅或缓存；原 Sync owner 和共享 accessor 保持完整。
- 内部 `Projection` 参数无需新增解码、校验或恢复分支。
- 本次没有引入 Core、协议或模型执行行为变化，范围外重构没有进入修复清单。

## Requirement and traceability coverage

已完整核对原始需求、批准 R1、六个生产文件、四个测试文件的全部实际 diff，以及受影响的生产者与消费者。

| 要求 | 审计结果 |
|---|---|
| 删除三个视图的重复助手定位和尾部读取 | 三处均直接复用既有统计入口；实际 `current` 探针冗余操作为 **0**。 |
| 保持统计和显示 | **24 个显示快照**与固定基线一致；统计、context、presentation 的 **49 项测试通过**。 |
| 保留历史及显式请求路径 | `context-usage` 保留模型相关 `last`；Sync 保留 `last/requestID/confirmed`；运行时选路未改。 |
| 保持更新、子会话隔离及交互 | Sync owner、三个视图的状态分支、50ms 节流和箭头消费保持；相关 **71 项测试通过**。 |
| 限定范围、复用现有实现 | 生产改动为 **+10/-26**，仅六个文件；没有新 helper、状态、分支或依赖。 |
| 保留既有测试合同 | 四个测试文件仅同步参数，**+7/-7**；fixture 和断言未削弱。HTTP fixture 完整验证仍受 B-01 阻挡。 |

**独立执行结果：**

- 当前反馈环：通过，24 个快照一致，重复操作 0。
- TUI 统计/context/presentation：49 pass，0 fail。
- Sync/Prompt/子会话 footer：71 pass，0 fail。
- OpenCode accounting：5 pass，0 fail。
- 两包 `bun typecheck`：通过。
- `git diff --check`：通过。
- Processor HTTP fixture：当前与固定基线均失败，位置和错误一致。

另直接核查了全 TUI 回归原始输出：**756 pass、2 skip、0 fail，8 snapshots、3959 assertions**；本轮没有重复执行该全量命令。

## Primary-path and fallback verdict

通过。

第一处冗余已在三个消费端及 `Projection` 参数定义处删除。权威路径继续为：

`Sync 消息贡献 → summarizeAccounting → tokenAccounting/projectAccounting → 原视图格式与节流`

无共享 owner 的 `getParts` 路径、显式历史请求和旧历史 `last` 路径保持。新增备用成功路径及新增诊断决策面均为 **0**。

## Code quality verdict

源码质量检查通过。全部实际 hunk 均落在批准 R1 内，未引入新类型逃逸、重复算法、业务依赖或无关格式调整；测试预期保持。

**完整验证门禁尚未通过，原因仅为 B-01。**

## Release verdict

**BLOCK — R1 实现审计，第 1 轮，full-scope。**

本轮未发现实现本身的行为回归或范围偏离。已批准的 HTTP 联动验证仍缺少通过结果，当前不能据此标记 `verified` 或进入约定的提交阶段。

### Implementation Audit 2 Verdict（原文）

## Blocking findings

No blocking findings.

**B-01 已解决。** 已直接确认 `package.json:7` 指定 `bun@1.4.4`，并用该版本独立执行原 HTTP fixture：

```text
bun test v1.4.4
1 pass
0 fail
40 filtered out
7 expect() calls
```

测试完整到达 `packages/opencode/test/session/processor-effect.test.ts:939-944` 的确认状态及统计断言。源码、fixture 和断言均保持，上一轮的验证缺口已补齐。

## Non-blocking findings

无。

## Follow-up

**F-01 保留：Bun 1.4.5 下的 SQLite 查询兼容问题。**

上一轮已独立复现当前实现与原始基线在 `Session.get` 查询处同样失败；本轮确认仓库指定的 Bun 1.4.4 能完整执行原测试。该兼容问题仍属范围外事项，不阻断 D 组，也不要求加入恢复分支或修改 SQL。

## Rejected speculation

- 内部 `Projection` 参数无需新增校验、解码或恢复逻辑。
- 删除重复消费端读取无需增加订阅、缓存或 helper；原 Sync owner 继续提供响应式汇总。
- 本次验证环境调整没有引入生产 fallback、测试替代算法或断言豁免。

## Requirement and traceability coverage

本轮重新核对原始完整需求、当前 canonical plan、六个生产文件和四个测试文件的全部实际 diff。固定基线仍为 `2543d81617140c42c576c33724fb898b2d3193e3`。

**本轮变化核对：**生产和测试 diff 与上一轮一致；计划仅补充运行时依据、验证结果及审计记录，设计、范围、不变量和批准 revision 均保持 R1。

| 要求 | 全范围复审结论 |
|---|---|
| INV-01：删除重复助手定位和尾部读取 | 三个视图均直接消费现有统计入口；本轮 `current` 探针再次得到零冗余操作。 |
| INV-02：保持统计与显示 | 24 个显示快照再次与固定基线一致；统计算法、费用和百分比表达式保持。 |
| INV-03：保持历史路径 | `context-usage.ts:1129-1134` 保留模型相关 `last`；`sync.tsx:1539-1543` 保留历史请求参数。 |
| INV-04：保持更新和交互 | Sync 共享 owner、子会话身份、状态分支、50ms 节流及箭头消费均保持。 |
| INV-05：范围及依赖克制 | 六个生产文件仅作参数收缩和冗余删除；没有新增业务依赖、状态、分支或模型输入写入路径。 |
| INV-06：复用真实实现及既有测试 | 四个测试文件只同步参数，独立预期保持；HTTP 联动验证本轮完整通过。 |

验证证据：

| 检查 | 结果与来源 |
|---|---|
| 原始基线反馈环 | 方案审计独立执行：RED，45 次冗余操作 |
| 当前反馈环 | 本轮独立执行：24 个快照一致，冗余操作 0 |
| Processor HTTP fixture | 本轮独立执行：1 pass，0 fail，7 assertions |
| TUI 统计/context/presentation | 上轮独立执行：49 pass，0 fail |
| Sync/Prompt/子会话 footer | 上轮独立执行：71 pass，0 fail |
| OpenCode accounting | 上轮独立执行：5 pass，0 fail |
| 两包类型检查 | 上轮独立执行：均通过 |
| 全 TUI 回归 | 已直接核查原始输出：756 pass，2 skip，0 fail |
| `git diff --check` | 本轮通过 |

未变更代码的既有验证结果继续适用；两个原有 skip 保留。

## Primary-path and fallback verdict

通过。

权威路径保持为：

`Sync 消息贡献 → summarizeAccounting → tokenAccounting/projectAccounting → 原视图格式与节流`

第一处重复工作已在三个消费端删除。无共享 owner 的 `getParts` 测量、显式历史请求及旧历史 `last` 选择继续沿用原合同。新增备用成功路径和新增诊断决策面均为 **0**。

## Code quality verdict

通过。全部实际 hunk 均符合批准 R1：生产 **+10/-26**，测试 **+7/-7**。没有新增类型逃逸、重复算法、无用抽象、依赖或无关格式调整；测试断言未削弱。上一轮唯一的必需验证缺口已解决。

## Release verdict

**APPROVE — R1 实现审计，第 2 轮，full-scope。**

批准仅覆盖当前 D 组相对固定基线的实际 diff，以及当前 R1 canonical plan。记录本 verdict 后，可进入 `verified`，再按原定完整路径清单隔离提交；其他会话的改动与提交不在本次批准范围内。
