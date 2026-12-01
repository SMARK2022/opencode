# Canonical Plan: Guard Per-File Baseline And HttpApi Coverage

> Status: verified
>
> Revision: R5
>
> Approved revision: R5
>
> Target: verified-implementation-commit-and-push (latest user request)
>
> Audit mode: full-scope
>
> Implementation allowed: no further material changes without revision or rework
>
> Fixed source baseline: 9d9fb9d0d90bdf42b38ab4ca5727db173c8c07b6
>
> Workflow: docs/guides/workflow.md

> Requirement source: current user conversation, message IDs below
>
> Last updated: 2026-12-02

本文件是唯一规范 Plan，正式路径为 `docs/plans/guard-baseline-httpapi.md`。R5 的方案和实际实现均已获第一轮全范围独立审计批准。
原本地提交 c0a0e9619bdb896cf3a57e0d0a1522bc1f935791 按用户最新要求撤回，代码与暂存内容保留；本 Plan、原 13 个实现文件和用户已有的 `.opencode/plugins/guard.ts` 改动一起重新提交，随后验证 Preflight 和 HTTP API，再推送。
历史隔离候选、预算及原始验证日志仍位于 `D:/Temp/opencode/guard-baseline-httpapi-r1/`。后文实验文件的简写均相对此目录；审计原文中的旧 Plan 路径作为历史记录保留，当前权威文档只使用本仓库路径。
原 R5 实现手写差异为 +248/-70，共 318 行，13 个文件包含生成基线。用户追加纳入的插件现有文案为 +1/-1；完整 Plan 按最新要求另列，因此交付总数为 15 文件，不能继续把原 13 文件/318 行统计称为整个新提交的统计。
用户已明确耗时验收口径为同时跑、不串行累加，该并发行为已通过真实 gate 验证。
R5 沿用 proposal-r4.patch 的完整候选代码；本次修订更新已澄清的需求、验收结论及已验证的首次上线链路，没有另起实现方案。
此前摘要中的 approved-plan-only 与当前 GOAL 不一致，以当前 GOAL 为终态；任何阶段的部分通过都不构成完成。

## 1. Verbatim Requirements

> 如上四个内容，都应当是超出基线就阻断。
>
> 不需要这个环境变量，就直接默认值都是这样就OK了，不需要去单独打开
>
> 当然插件反馈没有问题，软提示没有问题，就正常提示嘛，因为这个东西它肯定会阻断到最后的commit
>
> 让我们三个模式的这个涉及到的范围能够去兼容到那个覆盖图里面，然后按照覆盖图进行选测。
>
> 我限定你修改的代码数量不得超过300行，修改文件数不得超过14个文件
>
> 你不要把这个什么基线的数量去硬编码代码里面，按照正常的这个基线的一个计算逻辑去进行
>
> 它只能是单调递减的，而且每一次按理来说，这个基线这些东西应该是跟随发布流程的
>
> 有的时候我们会进行force push，去把对应的基线调整回来。
>
> 你新增的行内容，不得让其平均行长度大于原文件的包含空行平均长度的1.1倍
>
> 调收紧按理来讲是按照文件来收的。譬如说上一次改动了A文件，那A这个就不能再新增任何防御逻辑。
>
> 构建相应的完整Plan去进行，按照Document里面的Guide里面的Workflow dot Markdown。

最新原文更新如下，覆盖旧的 300 行及逐文件自动收紧要求。

> 没事，这样的话我觉得我们的行数给你限制是320行，同时不需要去包含逐文件的这个单调递减，只需要保证逐文件不大于基线即可，也就是说所涉及到的文件不大于基线即可。

来源：`msg_2324fa844001ZdD7mAaQYMQnnN`。

> 你现在正在将旧的信息丧失掉，比如说新增的什么什么什么什么超过基线，提交怎么怎么样或实现检查，你现在直接把它缩句了，你不能去丢失任何已有的，或者说旧的这种任何有用的信息，我再说一遍。

> 同时你的修改不应该去增大，或者说延长我们GUARD的时间。也就是你引入的什么HTTP测试，按理来讲应该是在一块的。或者说甚至是并行都可以。就是在那个 Matrix 里面并行。

> 既有的任何信息，如果你没有打算，如果旧的内容、旧的代码、旧的信息没有任何问题，你不得试图通过缩句呀等等一些方法来获取相应的行数，尤其是这种Prompt的等等的东西。当然部分冗余的代码你可以进行适当的调整。

> （unneeded-guards 会精确判定）  东西不应该包含。

来源依次为 `msg_232519629001d1LJJVPXom3pqV`、`msg_2325216cf001YXvt7xTnl2rbdC`、`msg_232541d69001QdpkkW7vr5mw92`、`msg_232546a95001QTpfjyJOPVEE1n`。

在“同时运行、不串行累加”与“最终等待时间完全不增加”的明确二选一中，用户最新答复为：

> 同时跑，不串行累加

这是 I14 的当前验收口径。保留旧耗时原文与实验记录，但不再把总等待时间完全不增长解释为用户要求。

用户已选择为现存 unneeded-guards 登记初始基线；自动生成的数据单独列账。320 行包含手写实现、测试、文档的新增与删除，文件总数仍包含生成基线。
审计 N-01 的来源补录：以下两项从本会话持久化记录只读恢复，内容为原提问与用户原答，不改变已批准范围。

原提问：当前仓库已经有 v3 基线，只缺 `unneeded-guards` 的存量记录；`--no-verify` 不会跳过线上基线检查。这项新规则首次上线时，你希望采用哪种方式？

> 登记现有存量（推荐）

来源：消息 `msg_2322b0cd3001YB54VZFlptVx8C` 的 question 结果 `prt_2322b5c7d001iv6C45HmjRhEol`。

原提问：初始基线会自动生成约 164 行 JSON 数据。是否将这份生成数据单独列账，300 行限制用于实现、测试和文档的增删总数？文件总数仍控制在 14 个以内。

> 生成数据单独列账

来源：消息 `msg_232321adf001NoG9Z9bevYfpii` 的 question 结果 `prt_23232a703001YYqwJTzKUFrPa3`；后续 `msg_2324fa844001ZdD7mAaQYMQnnN` 将手写上限改为 320 行。

设计和实施由主线程承担。Task 仅用于必要的只读独立审计，不委派设计或实施。

### Delivery Update

用户最新原文：

> 按理来说你应该进行 preflight，或者说你应该直接进行 push，push 的同时你自己去运行一遍 HTTP API 看有没有问题。然后如果 preflight 通过的话，那你就继续进行 push 就 OK 了。

> 不对呀，我突然发现一个问题，你的 plan 为什么是在这个地方的？plan 应该是在工作区和你的 commit 一块提交啊，这有问题的呀。撤回你刚刚的 commit，把这个 play放到工作区的那个对应的位置，按照用户的，也就是仓库约定去重命名。然后进行提交commit，commit之后进行push。

> 同时你的本次提交应该和GUARD.TS一块提交。

本次交付调整保留全部原始信息和审计原文，迁移 canonical 文档，并纳入用户先前已暂存的插件文案；原 13 个已批准实现文件不改动。新增的完整计划文档和用户原有改动分别列账，不通过删减内容、压行或改写实现来伪造原预算。

## 2. Explicit Non-Goals

- 阶段 1 不修改工作区产品、测试、CI、基线数据，不提交或推送；实验仅写 D 盘。
- 不拆分 225 个 HTTP 场景，不引入按场景调度器。
- 不通过超时放宽、跳过测试、额外 fallback 或压行满足约束。
- 不修改四项规则以外的存量豁免，不把 B 文件的减少抵消 A 文件的增加。
- 不处理其他会话的 npm、ACP、配置和文档改动。
- 不实施自动收紧、Git notes、发布后更新上限或按祖先查找上限。按最新需求沿用仓库静态逐文件基线。

## 3. Repository Context

遵守根 AGENTS.md、packages/opencode/AGENTS.md、test/AGENTS.md、test/server/AGENTS.md。
CONTEXT.md 将 HttpApi 定义为公开契约来源；现有 ADR 没有另行规定此门禁。
workflow.md 要求：完整规范计划、方案验收、独立全范围审计、批准后才能实施。
原 R5 实现的 320 行、14 文件及行均长约束已验收；本轮按用户后续明确要求将完整 Plan 与既有插件文案纳入同一提交，总交付为 15 文件，终态扩展为提交并在验证后推送。原实现的信息保留与并行约束继续生效。
根仓库 HEAD 已由其他工作推进至 ce5b3e2a39c9769b858a6a43caf78600a23e6921；方案差异仍固定相对原始 9d9fb9d0d9，实施前必须核对相关路径漂移。

## 4. Evidence

| Evidence | Established behavior | Class |
| --- | --- | --- |
| script/guard/rules.ts:274,347 | history-comment 是 error；defensive/fallback 是 warn | observed |
| script/guard/check.ts:249 | 当前计数只与静态 baseline.json 比较 | observed |
| script/guard/check.ts:205,284 | 显式写基线；C2 只阻止数据文件的允许量增加 | observed |
| script/guard/gate.ts:116,412 | 类型检查与统一基线分离，commit 不调用它 | observed |
| .husky/commit-msg:3 | hook 已经传播 gate commit 的失败 | observed |
| .opencode/plugins/guard.ts:57 | error 分支已经明确要求修复，反馈方式可保留 | observed |
| affected.ts, select-tests.ts, gate.ts | 普通文件发现、LCOV、行选择及进程执行链 | observed |
| guard.yml:119-177,314-387 | PR 使用基准规则；push 使用候选规则；现有平台 Matrix 和必需结果汇总 | observed |
| guard-nightly.yml:47,65 | 覆盖图由 CI 建图并发布 release | observed |
| build-opencode.yml:20,521 | 二进制 Release 是另一条构建链，不负责门禁基线 | observed |
| httpapi-exercise/index.ts:2006,2052 | 运行、清理、路由清单及 process.exit 耦合 | observed |
| baseline.json; git ls-files --stage | 当前规则基线已经在仓库跟踪，3167 行 | observed |
| script/guard/test/{guard,selection,execution,workflow}.test.ts | 真实 Git、覆盖率、进程失败、并发及工作流汇总行为 | observed |
| D 盘 validate-plan.ts、gate-proof.json、budget-r4.json | 隔离验收入口、真实 gate 的并发/失败传播、准确差异统计 | observed |
| D 盘 effect-trace-original.log、effect-trace-candidate.log | 原始和候选 CLI 都在完整 Effect 模式中出现长时间运行 | observed |
| docs/plans/guard-runtime-npm-audit-stall.md | 另一任务的运行时安装耗时调查；仅用于定位验证环境，未并入本任务 | observed |

## 5. Current Producer-To-Consumer Flow

现状：源码 → check 计数 → 仓库静态上限 → 退出码 → commit-msg/CI。
减少只改变源码，不会自动降低静态上限。最新需求允许同一文件在原有上限内变化。
类型检查单独执行，默认降为提示；独立 HTTP CLI 不进入普通测试发现。
规则基线和测试覆盖图是两种数据，不能用覆盖图替代规则上限。

## 6. Supported Domain

| Input | Producer | Owner |
| --- | --- | --- |
| 工作区、暂存区、指定提交的文件 | 编辑工具、Git | check |
| v2/v3 基线，counts 缺少 unneeded-guards | 已发布的仓库数据 | check 的首次规则登记 |
| 含 unneeded-guards 的基线及后续修改 | 规则引入、维护者调整 | check 的既有 C2 比较 |
| 仓库快照中的配置/源码与已安装依赖 | Git exportIndex/exportCommit、工作区安装 | 类型扫描器的 CompilerHost |
| 无效 Git 引用、解析/子进程失败 | Git、TypeScript 扫描器 | 原样执行失败，不转换成通过 |
| 普通测试、HTTP 三模式及旧覆盖图 | 仓库和 nightly | affected/select-tests/gate |

测试模式固定为 coverage/auth/effect；普通 TS/JS 测试发现已是支持域。用户暂存与工作区不一致是已有 fixture 可达条件。

## 7. Required Invariants

| ID | Invariant |
| --- | --- |
| I1 | 四项规则均为 error，commit 默认执行，无 GUARD_UNNEEDED 降级开关 |
| I2 | 计数键是规则 ID＋文件路径，每个键独立比较 |
| I3 | 当前文件实际数量不超过仓库基线；B 减少不能抵消 A 超出上限 |
| I4 | 不因日常检查或发布自动改写、降低或提高逐文件上限 |
| I5 | 初次引入新规则可登记旧存量；后续 C2 禁止提高或移除初始化标记后重建 |
| I6 | Git 中的 baseline.json 随代码版本生效；不存在额外 latest/notes 权威源 |
| I7 | 初始数值由指定前置提交的源码计算，不硬编码，不以当前违规候选自建豁免 |
| I8 | 暂存区检查使用暂存内容；未暂存修复不能掩盖违规 |
| I9 | HTTP 三模式独立建图、选测、执行，缺场景/skip/失败保持失败 |
| I10 | coverage 模式保留完整路由清单对账；新增未映射代码转既有静态选择 |
| I11 | 原 R5 实现的手写增删≤320、文件≤14、均长≤1.1；本轮追加交付按第 19 节单独完整列账 |
| I12 | 禁止用额外空行、拆移文件、语句拼接或压缩长字符串规避预算 |
| I13 | 原有有效诊断、注释、Prompt、失败语义保留；只删除明确指定的精确判定括号及失效开关说明 |
| I14 | HTTP 测试进入现有 Preflight Matrix 的并行任务池，与原测试同时跑，不串行累加；以真实重叠执行验收 |
| I15 | 完整 Plan 和用户已有 Guard 插件改动与实现同提交；新 SHA 的 Preflight 与 HTTP API 验证通过后再推送 |

计数规则仍按现有检测器定义；本任务不引入语义相似代码指纹。同一规则/文件的数量超出已登记基线即失败。

## 8. First Divergence And Root Cause

- 门禁：级别与检查入口先分叉，导致提交没有统一处理四项结果。
- 类型计数：原扫描器只输出诊断和全局退出码，没有进入 check 的逐文件计数/基线比较。
- 初始化：旧 baseline 没有新规则；原 C2 将首次登记也视为提高，因此引入时需要明确的新规则登记边界。
- HTTP：CLI 无可发现测试入口，process.exit 又抢先结束覆盖率输出。

原始症状由 guard.test 的默认退出码断言、暂存类型变化，以及 selection.test 的三模式发现/LCOV/选测断言检出。
当前候选对应测试已通过；原实现将两项计为 warn、不会产生 unneeded-guards 计数、也不能发现三模式 ID。
直接 CLI 的覆盖率实验退出 0 却没有 LCOV；Bun 测试等待共享 Promise 后能生成 LCOV，定位到入口退出职责而非覆盖率解析器。

## 9. Responsibility And Seams

| Responsibility | Owner | Reused seam |
| --- | --- | --- |
| 当前计数、比较、诊断 | check.ts | 原 Counts、Violation、退出码 |
| 类型计数 | unneeded-guards.ts | 原 TypeScript program 和检测器 |
| 基线初始化、逐文件比较及 C2 | check.ts、baseline.json | 既有写基线和 previous-baseline 接口 |
| 覆盖图发布 | 原 guard-nightly.yml | 既有 guard-coverage-map release |
| 选择与运行测试 | affected/select-tests/gate | 既有图及 step/failures |
| HTTP 场景语义 | 现有 exerciser | 共享 run(args) |

## 10. Primary-Path Design

### 10.1 四项统一门禁

保留类型扫描脚本进程，输出 file/line/message 给 check；check 统一比较并返回 error，notes 保留原表达式和推断类型诊断。
删除 gate 的独立降级判断。插件沿用现有 error 反馈分支，hook 不重复实现比较。
类型扫描读取同一待检快照，只扫描存在相关语法的文件，不能因语法数量未变而漏掉类型变化。

### 10.2 基线来源与比较

沿用已跟踪的 `script/guard/baseline.json` v3。每个 rule/file 独立比较，新文件默认 0；不增加跨文件抵扣、重命名豁免或自动收紧。
规则基线随仓库代码分发。CI 读取并验证它；nightly 发布的 guard-coverage-map 仅负责测试覆盖关系。
`counts` 总是保留 `unneeded-guards: {}`，空对象也是初始化标记。只有 previous.counts 中整个新规则键缺失时允许首次登记；之后 C2 继续按键禁止提高，并拒绝删除整个规则键。
其余规则、structured、forwarderTargets 和版本约束保持原样。

### 10.3 初始化与首次上线

以固定引入前提交 9d9fb9d0d9 的源码运行原类型判定算法。已测得 162 个文件、654 项；数值只存在生成的 JSON 数据中，运行时代码没有这些常量。
`measure-baseline.ts` 是 D 盘隔离生成/验收脚本，读取固定快照并调用候选扫描器，只合并新规则计数；其余既有基线数据保持原值。
初次数据可通过 `check.ts <repo> --commit <前置SHA> --write-baseline --baseline <D盘输出>` 产生候选，再只合并新规则计数；禁止用当前待检查的新增违规自建豁免。
生成数据差异为 +165/-1，包含 generatedAt 更新。阶段 1 一次 180 秒重测只完成 cli/core/llm/opencode；阶段 3 已用实际实现完整重算 8 个包，并逐键验证与登记数据相等，见第 23 节。
首次上线必须考虑规则来源。PR 的第二次检查仍使用目标分支旧 check，它会把新规则的首次计数当作 C2 提高；不能假定新候选的迁移分支能改变旧规则。
当前实际分支为 dev1-smark，跟踪 origin/dev1-smark；gate.push 默认固定待推送 SHA 发起既有预检，workflow_dispatch/push 使用候选 check。
因此首次把新规则和生成基线放在同一提交，沿用现有提交、预检、推送链路完成初始化，不新增上线步骤或降低 PR 的旧规则保护。本轮用户已明确授权 Preflight 通过后推送。
`--no-verify` 仅绕过本地 hook，不会让 CI 跳过 C2；本 GOAL 的提交流程也禁止 --no-verify。

### 10.4 快照与类型判定

check 复用已有源码/形状计数，仅为存在 defensive-check 语法的运行时 TS/TSX 文件创建类型扫描进程，按所属包分组。不能仅依据语法数量是否增加来跳过类型变化。
CompilerHost 将仓库内源码、配置及目录查询映射到同一个 index/commit 快照；node_modules 与仓库外依赖仍从已安装位置读取。缺少配置或扫描失败返回执行失败。
判定算法、unknown/any/type parameter、下标和索引签名的既有处理保持原样；check 把结果交给现有 hit、allowances、报告和退出码链路。

### 10.5 HTTP 覆盖图

一个 `script/guard/httpapi.test.js` 用 Bun test.each 声明三模式；每次进程按准确测试名只跑一个模式。
图中固定键为文件＋模式，归入 opencode，继续复用 LCOV 及变更行选择。
exerciser 提供共享 run(args)，CLI 保留原退出码，Bun 测试等待返回再写覆盖率。
覆盖图保持 v2。已发布图缺少新增的模式键时，以原有 null 记录语义补齐，使这些模式必选，随后 nightly 用真实模式 LCOV 替换；无效图仍沿用既有 stale/静态计划。
虚拟键的存在检查统一对应真实入口文件；全量选择返回图中的测试键。HTTP 包级升级不会只执行普通 bun test 而遗漏模式。
JavaScript 入口沿用已有 JS 测试支持，保持 Guard 自身 TypeScript 工程边界；把该适配器写成 TS 会把 opencode 的 @/* 源码错误地拉入 Guard tsconfig。
完整模式保留 fail-on-missing/fail-on-skip、路由清单对账、原始错误文本和失败码；场景的 30 秒超时不变。模式测试上限沿用正式 HTTP job 的 30 分钟边界。

### 10.6 并行与耗时

复用现有平台 Matrix，每个 runner 的 gate.testJobs 将普通套件和三个选中的 HTTP 模式各交给既有 parallel 池；不新增串行阶段、不修改 LIMIT、不增加新的 Matrix 配置轴。
HTTP 进程在 script/guard 目录运行，隔离 opencode 全局测试 preload；入口只加载既需的 Solid preload 和共享 exerciser。
删除 gate stop/push/suites 的重复类型调用，统一由 check 执行；CI rules 已执行一次，平台 suites 不再重复。
真实 gate 的双向屏障实验已证明普通测试与 coverage 同时运行；auth 故意失败使 gate 返回 1，日志保留。
真实并发行为已经验证，符合用户明确选择的验收口径。完整总耗时 A/B 尚未完成，不宣称总等待时间完全不增长。

## 11. Secondary-Path Inventory

| Path | Classification | Produces success? | Disposition |
| --- | --- | --- | --- |
| 旧基线缺新规则时首次登记 | 已发布数据迁移，primary-contract branch | 仅正确首次数据可通过 | 保留 |
| 缺模式的 v2 图新增 null 键 | 已发布覆盖图完整性迁移，primary-contract branch | 选择必跑测试，不豁免失败 | 保留 |
| 无效/缺失覆盖图保留静态计划 | existing compatibility | 仍须运行实际测试 | 保留 |
| CLI 的打印、exit(1)，Bun 测试的 rejected Promise | diagnostic | 否 | 保留原错误语义 |
| GUARD_UNNEEDED 提示路径 | 旧降级路径 | 允许超限通过 | 删除 |
| 网络失败后自建基线、吞掉测试失败、跨文件抵扣 | forbidden fallback | 是 | 禁止 |

新替代成功路径 0；新增独立诊断分支 0。原 scanner 的诊断随结构化结果送入既有 notes，既有 CLI 错误仍打印并抛出，新增诊断决策比例为 0%。

## 12. Workaround Removal

删除 gate 中独立的 unneededGuards 函数、GUARD_UNNEEDED 开关、重复调用和 README 中已失效的开关说明。
HTTP 共享执行器不再直接 process.exit；退出留在原 CLI adapter，测试等待真实 Promise；不引入 process.exit spy。
R1/R2 旧 patch、旧三文件 HTTP 草案和 notes/单调性实验仅保存在 D 盘历史资料，不进入实施 diff。

## 13. Forward Traceability

| Requirements | Production path / files | Behavioral test |
| --- | --- | --- |
| I1/I8 | hook → gate commit → check → unneeded；rules.ts | 默认错误退出、暂存类型变更与未暂存修复相冲突仍阻断 |
| I2/I3/I4/I6 | check 的原有 allowances/counts → baseline.json | 原有逐键基线回归；固定基线内通过、超出失败，无自动写入 |
| I5/I7 | check 写基线与 C2、生成 baseline.json | 首次缺键登记、后续提高及删除标记失败；固定源码扫描 |
| I9/I10 | affected → select-tests → gate → httpapi.test.js → run(args) | 三模式发现/LCOV/按行选择、null 补齐、全量及失败 gate 退出 |
| I11/I12 | 完整 proposal-r4.patch → validate-plan budget | +248/-70、13 文件、逐已有文件均长比≤1.1 |
| I13 | rules 修复方向、scanner message、CLI catch、原测试说明 | 暂存回归断言保留表达式和推断类型；HTTP 原文本与退出语义 |
| I14 | 原平台 Matrix → testJobs → parallel | gate 双向屏障通过；普通测试等待 HTTP、HTTP 等待普通测试，只有重叠运行才能通过 |
| I15 | docs/plans/guard-baseline-httpapi.md、.opencode/plugins/guard.ts、现有 Git/Preflight 链路 | 提交文件清单、同 SHA 的 Actions 结果与 HTTP API 输出、远端 SHA 核对 |

## 14. Reverse Traceability

| Concept | Requirement | Evidence / why reuse needs this change |
| --- | --- | --- |
| 扫描器 file/line/message 结果 | I1/I2/I13 | 原退出码只有总量，无法逐文件比较；保留原类型诊断 |
| 初始化规则键及 C2 首次缺键边界 | I5/I7 | 原已发布 baseline v3 没有新规则；既有 C2 对新键默认 0 |
| 参数化 HTTP 入口和共享 run | I9 | 直接 CLI 退出导致 LCOV 缺失；使用原场景执行器 |
| 三个覆盖图 ID、物理路径存在检查 | I9/I10 | 原图以测试文件为键，一个物理适配器需要三个独立覆盖集合 |
| 缺少新增模式时按 null 记录必选 | I9/I10 | 已发布 v2 图是真实消费者数据，原选择器会遗漏新模式 |
| 快照 CompilerHost | I8 | Git 快照不包含安装依赖；直接使用工作区源码会混入未暂存修复 |
| 沿用 parallel 的 HTTP jobs | I14 | 原普通 bun test 命令不能表达模式过滤和独立 preload 环境 |

## 15. File-Level Plan

已审计的 R5 实现候选为 13 个文件：新增 1 个、修改 12 个、删除 0 个；hook、workflow 保持既有职责。其具体改动如下。

| File | Responsibility | Add / delete |
| --- | --- | --- |
| script/guard/rules.ts | 两项级别改 error，登记 typed 规则，移除指定括号 | +7/-3 |
| script/guard/unneeded-guards.ts | 原算法、完整诊断、快照输入和结构化输出 | +28/-9 |
| script/guard/check.ts | 统一计数/比较、首次登记、保留诊断 | +32/-3 |
| script/guard/gate.ts | 删除重复类型检查和降级，HTTP jobs 进入现有并行池 | +21/-29 |
| script/guard/affected.ts | 入口与三个模式的静态依赖、包归属和输入范围 | +19/-3 |
| script/guard/select-tests.ts | 三模式 LCOV、v2 图补齐、物理存在检查和选择 | +40/-11 |
| packages/opencode/test/server/httpapi-exercise/index.ts | 可等待的共享运行函数；错误原样打印并抛出 | +9/-5 |
| packages/opencode/script/httpapi-exercise.ts | CLI 保留 0/1 退出职责 | +5/-1 |
| script/guard/httpapi.test.js（新增） | 7 行参数化三模式适配器 | +7/-0 |
| script/guard/test/guard.test.ts | 默认 error、首次登记、暂存快照及完整类型诊断 | +44/-5 |
| script/guard/test/selection.test.ts | 发现、真实建图、失败记录必选和变更行选择 | +32/-0 |
| script/guard/README.md | 四项默认门禁和 HTTP 并行说明；删除失效开关 | +4/-1 |
| script/guard/baseline.json（生成数据） | 只登记新规则的固定前置源码计数 | +165/-1，单列 |

用户追加要求的交付文件：

| File | Responsibility | Add / delete |
| --- | --- | --- |
| .opencode/plugins/guard.ts | 纳入用户已有的 idle 失败提示文案，不改检测或调度逻辑 | +1/-1 |
| docs/plans/guard-baseline-httpapi.md | 将完整 canonical Plan 及审计记录纳入版本控制 | 完整文档单列，以最终 Git 统计为准 |

## 16. TDD Slices

1. 既有 defensive-check/fallback 反例由退出 0 变为 1；history-comment 原有错误行为保留。
2. 新规则进入统一逐文件基线；旧存量登记、同键提高和删除初始化键分别验证。
3. 保持 ?. 语法数量为 1，只将参数类型从 nullable 改为非空；暂存检查返回 unneeded-guards，并保留表达式和类型信息。
4. 真实临时仓库包含一个 JS 参数化入口；静态发现三个模式，实际 LCOV 两个成功、auth 故意失败记 null。
5. 修改被覆盖源行后选中对应模式；旧图缺失新模式时必选这些模式，保留原普通测试的行选择回归。
6. 在真实 gate suites 接口用普通测试/HTTP 测试互相等待的屏障证明并发；故意失败的模式使最终 gate 返回 1。
7. 真实 HTTP coverage/auth 完整模式和 effect 完整模式验证；已有未完成的 effect 运行与原 CLI 作对照，不能写作全绿。

测试继续使用真实 Git fixture 和真实扫描器；不以源码字符串检查替代运行行为。

## 17. Comments

只更新既有 gate 层级用法说明，使它反映统一类型检查的职责。原 scanner 的索引访问约束说明保留。无新的任务历史注释或 Prompt 改写。

## 18. Verification

公共 seam 为 check CLI、planAffected/buildCoverageMap/selectTests、gate suites 和共享 HTTP CLI；不测试私有方法。
所有实验使用 D:/Temp/opencode，BUN_RUNTIME_TRANSPILER_CACHE_PATH=0；Windows workflow 测试 PATH 优先 D:/Program Files/Git/bin。

| Command / cwd | Current evidence |
| --- | --- |
| `bun validate-plan.ts budget` / 本文件目录 | 318 行、13 文件、全部已有文件均长比通过；导出准确 patch |
| `bun validate-plan.ts gate` / 本文件目录 | 真 gate 返回 pass=0、fail=1；普通/coverage 屏障同时进入，约 2.66/2.68 秒 |
| `bun typecheck` / D 盘干净验证副本 script/guard | 通过；JS 入口不会把 opencode 别名错误拉入 Guard TS 工程 |
| `bun test ./test/guard.test.ts ./test/selection.test.ts ./test/execution.test.ts ./test/workflow.test.ts --timeout 30000` / 最终干净副本 script/guard | 74 pass、0 fail、290 assertions、126.26 秒；先前较重夹具为 159.78 秒；仅诊断运行使用该超时，未改正式脚本 |
| `bun test ./test/guard.test.ts` / 原始固定快照与最终候选的 script/guard，顺序运行 | 原版 28 pass/5 timeout（76.08 秒）；候选 32 pass/4 timeout（101.96 秒）；候选四个超时全部在原版复现，默认命令仍未通过 |
| `bun test ./test/guard.test.ts --test-name-pattern '暂存区的类型变化'` / 候选 script/guard | 移除本测试无关的写基线扫描后 1 pass、4.82 秒；最终夹具不加载无关标准库，默认整套运行中新测试通过 |
| `bun test ./test/workflow.test.ts --timeout 30000` / 候选 script/guard | Git Bash 下 2 pass、61 assertions；之前 WSL bash 运行失败属于测试环境入口错误 |
| `bun test ./httpapi.test.ts --test-name-pattern '^auth$'` / 候选 script/guard，JS 改名前同内容 | 225 pass、0 fail/skip/missing/extra，77.52 秒 |
| coverage 完整模式及 LCOV 实验 / 候选 script/guard | 225 场景通过，204 路由清单齐全，LCOV 已生成 |
| `bun test ./httpapi.test.js --test-name-pattern '^effect$'` / 候选 script/guard | 600 秒外部诊断期限内未完成，不算通过 |
| `bun validate-plan.ts trace original` 与 `trace candidate` / 本文件目录 | 同环境下两者 90 秒均停在 config.providers 的 use done 后；原 CLI 同样可复现 |
| `NPM_CONFIG_AUDIT=false` 后 `trace candidate` | 能继续到 project.current，90 秒仍未跑完全模式；没有据此宣称整体耗时解决 |
| 原始与候选 CLI 的 `--mode effect --include config.providers --trace`，NPM_CONFIG_AUDIT=false | 两者均完整通过 1 个真实场景并清理退出；完整批量长运行的原因尚未确认 |
| `bun typecheck` / D 盘 packages/opencode | 补齐固定版本 package.json、tsconfig 和需要的 TUI 源码后通过；先前缺少这些验证输入导致的失败已解决 |
| `git apply --check proposal-r4.patch` / 真实仓库 | 通过，未应用；与当前其他工作产生的 HEAD/暂存改动兼容 |

最终实施前/后必须按正式默认命令再次跑全部 Guard 测试、所属包 typecheck、真实三模式和 CLI 失败退出；保留并发屏障验收。
阶段 1 的完整 Effect 限时实验记录保留；阶段 3 的完整通过结果见第 23 节。不能借诊断命令的 30 秒超时宣称默认 CI 全绿。

## 19. Diff Budget And Hard Gate

原 R5 验收上限：手写实现＋测试＋运行说明新增/删除总计≤320，文件≤14。本轮追加的完整 canonical Plan 是用户最新明确要求的交付内容，另列其真实行数，交付文件总数为 15。
自动生成的基线数据单独列账，但不可把代码伪装成生成数据。
每个已有文件：新增行平均 Unicode 字符数≤修改前全文件均值×1.1；空行计入分母。
不得添加无意义空行，也不得把删除后重加的旧代码当作填充。新增文件使用同用途已有文件的均长作保守参考。

实际手写 +248/-70，总量 318，净增 178。生成数据 +165/-1，总量 166 单列。总文件数 13，包含生成数据和新入口。
已有文件最大均长比 1.084558（gate.ts），其次 1.077872（select-tests.ts）；逐文件值见 budget-r4.json。
新文件为 7 行 JavaScript 测试适配器；以同用途现有 HTTP CLI 的原均长 53 字符为参考，未增加长行填充。
fallback 规则和 getParsedCommandLineOfConfigFile 调用保留原文件已有单行布局，只修改必要字段；没有把原本多行的产品逻辑压成单行。
完整 Plan 本轮随实现进入提交；D 盘实验脚本、原始日志与旧草案继续作为历史验证材料保留，不夹带进提交。用户原有插件文案单列 +1/-1；原 R5 实现的 318 行保持不变。任何后续生产代码修订仍须重新核算。

## 20. Real Risks And Open Decisions

### Verification Limits

完整 Effect 模式在实际实现上已完成，225 场景通过，约 19 分 38 秒。保持原场景、清理和错误语义，没有加入超时放宽、跳过或恢复逻辑。
正式默认 Guard 全套命令为 111 pass、6 项 5 秒超时；这 6 项都已在固定原版本复现，诊断超时下 117 项全部通过。正式脚本不放宽，也不宣称默认 CI 全绿。
两包类型检查、实际并发屏障、完整 HTTP 三模式、CLI 失败退出、基线全量重算与差异预算验证均已通过。默认测试超时保留为明确的原有验证限制。

### Open Decisions Requiring The User

首次升级沿用当前分支已有的自动预检链路，不需要用户选择流程名词。用户对前次流程选择题表示不理解，未授予任何额外推送或绕过规则权限。
用户已选择“同时跑，不串行累加”，并发验收通过。方案和实现均获批准；本轮又明确要求撤回原提交，将 Plan 与插件一起重新提交，并在 Preflight 通过后推送。

### Defined Boundaries

- 基线数据跟随 Git；检查默认不改写它。覆盖图仍由既有 nightly release 发布。
- 原运行时/HTTP 场景的耗时问题不通过本任务增加重试、跳过或替代成功路径处理。
- 当前主工作树包含其他人的已暂存改动，实施和提交必须按已批准的文件范围隔离。

### Follow-up

| Concern | Evidence | Baseline behavior |
| --- | --- | --- |
| 本机完整 HTTP Effect 长运行 | original/candidate trace；httpapi-workspace-effect.log | 完整实现运行最终通过，仍较慢；本任务不另行修改原场景或运行时安装逻辑 |
| 原有 Guard 多次启动测试超时 | 原版本与候选默认 5 秒检查 | 已有超时不能用来掩盖新回归，继续逐项对照 |

### Rejected Speculation

不增加多提供方存储、自动重试、跨仓库同步、任意场景级覆盖、攻击者篡改所有 Git 权限的防御体系。

## 21. Audit Contract

严格按 workflow.md：先通过方案关键假设和预算验收，再调用 adversarial-auditor 只读全范围审计。
handoff 仅包含原始需求、本文件、仓库路径和 Audit mode: plan。
不会让 Task 设计或实施，也不会把已知预算失败的方案送成已可实施方案。

## 22. Revision And Audit Record

| Revision | Delta | Approval |
| --- | --- | --- |
| R1 | 17 文件的初始实验 | 未批准，撤回 |
| R2 | 收敛到 12 文件；仍是静态上限 | 未批准，因新增生命周期要求撤回 |
| R3 | 纳入当时要求的逐文件 CI 收紧、初始化、历史回退及行均长限制 | 未批准，自动收紧已被最新需求取消 |
| R4 | 改为静态逐文件基线；320 行；完整信息保留；复用现有平台 Matrix 并行池；统一类型检查 | 阶段 1；预算通过，耗时/默认验证/首次发布仍待完成 |
| R5 | 用户明确并行验收口径；确认当前分支已有预检上线链路；补齐最终验证、默认超时对照与两包 typecheck | 第一轮方案审计批准；第一轮实现审计批准 |

历史实验保留：monotonic-proof 证明固定上限允许 4→2→3；notes-proof 证明祖先记录查询可实现。最新需求已取消这两项机制，它们不进入当前实现或回归测试。

| Round | Audited revision | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R5 | yes | No blocking findings; APPROVE | ses_dcd502c83ffeJlsBVU4Dj3UhCd |

以下为独立审计返回的原文，行政记录不改变 R5 的设计。

```markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

**N-01：补齐需求来源记录。**
`plan.md:29–76` 保存了需求摘录，但部分表述，例如“用户已选择为现存 unneeded-guards 登记初始基线；自动生成的数据单独列账”，缺少对应原文和消息来源。建议补充完整需求来源，便于实施审计继续使用相同验收范围。本轮按 handoff 中的全部 19 项需求审查，未将这些摘要当作额外授权。

## Follow-up

1. **完整 Effect 模式仍有验证缺口。**
   原始 CLI 的记录停在 `config.providers`，候选记录能继续到 `project.current`：
   - `effect-trace-original.log:300–313`
   - `effect-trace-candidate.log:300–336`

   这些记录支持原入口也存在长时间运行的现象，但尚不足以确认完整模式完成。该问题保留为验证限制；实施验收仍需验证真实 Effect 模式、失败退出和清理行为，不能用覆盖图夹具的通过结果代替。

2. **正式默认 Guard 测试命令尚未取得全绿结果。**
   `plan.md:318–332` 明确区分了放宽超时的诊断运行与默认命令。实施阶段应保留默认命令及原版对照的原始输出，逐项确认是否出现新增失败；本轮未重新执行测试。

上述事项不要求在本任务中顺手修改既有 HTTP 场景或放宽测试超时。

## Rejected speculation

- 不要求增加 Git notes、额外基线存储或自动收紧机制。最新第 13 项需求已取消逐文件自动单调收紧，固定逐文件上限可以承载当前比较要求。
- 不将“总等待时间可能增加”列为阻塞项。第 19 项明确选择了“同时跑，不串行累加”；审查对象是调度方式。
- 不要求拆分 225 个 HTTP 场景。三个模式各自建图、选测和执行，能够满足模式级覆盖要求。
- 不将保留旧覆盖图的静态选择路径判作新增 fallback。它是既有行为；缺少新模式时补入 `null` 会要求执行这些模式，不会把失败转换为成功。

## Requirement and traceability coverage

本轮覆盖了 **R5 全文、`proposal-r4.patch` 的全部 13 个文件，以及直接影响结果的 hook、插件、CI、覆盖图和 HTTP 执行链**。

| 要求 | 独立核查结论 |
|---|---|
| 四项规则超基线默认阻断 | `defensive-check`、`fallback` 改为 error；`history-comment` 原本已是 error；类型结果进入 `check` 的统一逐文件比较。 |
| 删除 `GUARD_UNNEEDED` 开关 | 删除 gate 的独立降级函数和调用；commit-msg 继续传播统一检查的失败。 |
| 插件保持提示方式，但不再称这些违规为仅警告 | 插件既有非零退出分支会输出“违反机械规则”；指定的“精确判定”括号已删除。 |
| 逐文件上限、首次初始化、数值不硬编码 | 复用 `counts[rule][file]`；首次缺少规则键时登记，后续 C2 拒绝提高及删除初始化标记。数据生成与运行时代码分离。 |
| 暂存内容不能被未暂存修复掩盖 | `exportIndex/exportCommit → CompilerHost → scanner → check` 使用同一快照；新增测试保持语法数量不变，只改变类型，能够检出原有缺口。 |
| HTTP 三模式进入覆盖图及 Preflight | 发现、模式 ID、LCOV、旧图补齐、全量选择和进程执行均有对应改动；共享 `run(args)` 保留场景和路由检查。 |
| 并行执行 | HTTP jobs 进入现有 `parallel` 池。已读取双向屏障实验脚本及结果，普通测试与 coverage 必须重叠才能通过；故意失败的 auth 使 gate 返回 1。 |
| 文件、行数及信息保留 | 只读 Git 统计与候选一致：手写 **+248/-70，共 318 行**；生成基线 **+165/-1** 单列；共 **13 文件**。预算记录中已有文件最大新增行均长比为 **1.084558**。未发现通过删减有效 Prompt 或拼接语句规避预算。 |

原始行为敏感性也已核查：默认退出码、暂存类型变化和三模式发现测试分别针对 pre-R1 的实际缺口；未保留针对已撤回自动收紧方案的生产回归断言。

## Primary-path and fallback verdict

**通过。**

- 规则链：源码快照 → 原检测器计数 → `check` 逐文件基线比较 → 退出码 → hook／CI。
- HTTP 链：静态发现及覆盖图选择 → gate 并行任务池 → 单模式 Bun 测试 → 共享 exerciser。
- CLI 与 Bun 测试共用同一场景实现，只分别承担进程退出和等待 Promise 的入口职责。
- 新规则首次登记和旧覆盖图补齐都有真实存量数据依据；未发现新增 catch-and-success、失败后换实现或竞争性的基线权威来源。

## Code quality verdict

**方案层面通过。**

候选删除了重复类型检查路径，复用了既有计数、退出码、LCOV 和并行池；新增接口与分支均能对应本次需求。未发现需要阻断方案的无关重构、测试削弱或错误吞没。

这部分判断针对精确候选设计；正式默认测试、完整 HTTP 模式及包级检查仍须在实施阶段完成验收。

## Release verdict

**APPROVE — 仅批准本次审计的 R5 方案。**

批准范围：

- Canonical plan：`D:/Temp/opencode/guard-baseline-httpapi-r1/plan.md`
- 精确候选：同目录 `proposal-r4.patch`
- 固定基线：`9d9fb9d0d90bdf42b38ab4ca5727db173c8c07b6`

本轮是该方案的首次独立全范围审计。此结论允许按流程记录 R5 方案批准；实际实现仍需完成验证和独立实现审计。任何实质性设计变更都需递增 revision 并重新审计，提交和推送权限仍按原有授权边界处理。
```

## 23. Implementation Evidence

### Actual Files And Diff

第 15 节原 R5 的 13 个实现文件已在真实工作区实施，没有增减生产范围。每个文件的 Git 内容哈希与已批准候选一致；本轮另纳入用户指定的交付文件。
原 R5 完整实现差异：`implementation.patch`；准确预算：`implementation-budget.json`。两份文件保存在开头注明的 D 盘历史验证目录；当前仓库提交另包含本 Plan 和用户已有的插件文案。
实际手写 +248/-70，共 318 行；生成基线 +165/-1 单列。已有文件最大新增行均长比 1.084558，13 文件，均符合硬限制。
原轮次 `git diff --check` 通过，用户原有已暂存内容保持未提交。本轮仅按最新要求额外纳入 Guard 插件；其他配置、计划文档及并发修改的压缩文档继续保留。

### Red-Green Evidence

| Slice / command in script/guard | Red | Green |
| --- | --- | --- |
| `bun test ./test/guard.test.ts --test-name-pattern '新增 defensive-check\|fallback 默认\|暂存区的类型变化\|首次登记'` | 4 fail；两项旧级别退出 0，暂存类型变化无结果，首次登记被旧 C2 拒绝 | 接入统一扫描/比较后连同 history-comment 回归 5 pass、20 assertions |
| `bun test ./test/selection.test.ts --test-name-pattern 'HTTP API'` | 静态计划为空，无法找到三模式 | 1 pass、7 assertions；实际 LCOV、失败记录、旧图补齐与变更行选择均通过 |

新增 HTTP 回归在与两包 typecheck 同时运行的一次资源竞争中触及默认 5 秒；隔离重跑及随后正式全套运行均通过。没有为此增加测试超时或削弱断言。

### Verification Commands And Results

Windows 检查使用原生 Git Bash PATH；临时目录均为 D:/Temp/opencode，Bun 转译磁盘缓存关闭。以下命令均从所属包目录执行。

| Verification | Result / evidence |
| --- | --- |
| `bun typecheck` / 真实 script/guard | 通过 |
| `bun typecheck` / 真实 packages/opencode | 通过 |
| `bun test ./test` / 真实 script/guard | 111 pass、6 timeout、431 assertions；原始输出 implementation-default-guard.log |
| 固定原版默认检查与两项追加对照 | 六个超时全部可复现；baseline-default-guard.log、baseline-extra-default.log |
| `bun test ./test --timeout 30000` / 真实 script/guard | 117 pass、0 fail、443 assertions、259.25 秒；implementation-diagnostic-guard.log，仅诊断配置 |
| `bun validate-plan.ts gate-implementation` / D 盘 | 真正调用工作区 gate suites；正常 0、auth 故意失败 1；普通/HTTP 屏障重叠；gate-implementation-proof.json |
| `bun test ./httpapi.test.js --test-name-pattern '^coverage$'` / 真实 script/guard | 225 pass，0 fail/skip/missing/extra，约 13.99 秒；httpapi-workspace-coverage.log |
| `bun test ./httpapi.test.js --test-name-pattern '^auth$'` / 同上 | 225 pass，0 fail/skip/missing/extra，约 77.45 秒；httpapi-workspace-auth.log |
| `bun test ./httpapi.test.js --test-name-pattern '^effect$'` / 同上 | 225 pass，0 fail/skip/missing/extra，1178.461 秒；httpapi-workspace-effect.log |
| 三模式完整运行记录 | httpapi-workspace-status.json 为 finished，三个子进程退出码均为 0；使用现有 30 分钟模式上限，场景超时不变 |
| `bun run script/httpapi-exercise.ts --mode invalid` / 真实 packages/opencode | 保留 invalid --mode invalid 文本及退出码 1 |
| `bun measure-baseline.ts --verify` / D 盘 | 实际扫描器对固定前置源码重算全部 8 包；162 文件、654 项，逐键与真实 baseline.json 相等；baseline-generation-verify.log |
| `check.ts ../.. --files <13个批准路径> --previous-baseline <固定原版基线> --json <D盘报告>` / 真实 script/guard | 所涉及的 2 个 package 源文件 0 error/0 warn，首次新规则登记通过；implementation-rule-report.json |
| `bun validate-plan.ts implementation-budget` / D 盘 | 318 行、13 文件、均长全部通过；导出 implementation.patch |

### Original Feedback Loop

原先只警告的规则现在默认返回非零；暂存非空类型产生 unneeded-guards 超限并保留类型说明。
三模式都能被发现、分别建图并按覆盖行选择；故意失败的模式使真实 gate 返回 1；真实三模式的 675 个场景执行全部通过。
测试任务进入既有 parallel 池，保留用户明确要求的“同时跑，不串行累加”。

### Paths And Cleanup

实际路径分类与第 11 节一致：没有新增失败后换实现或 catch-and-success，删除了独立类型降级开关和重复调用。
完整 Effect 进程正常退出；临时 global 目录和 WAL/SHM 已清理，Windows 的临时 SQLite 本体仍在 D 盘，原 runner 的 best-effort 文件删除行为未改。
HTTP 测试在工作区生成了 `script/guard/config.json`（50 字节，仅 $schema，测试前不存在）。首次删除被权限规则拒绝；用户随后明确选择“删除本次测试产物”，该文件已通过 apply_patch 删除，没有暂存或纳入提交，原有配置未动。

### Remaining Verification Limits

正式默认 Guard 命令仍有上述六项原有超时；完整 HTTP Effect 验证缺口已解决。无未批准的生产代码变化。
原轮次未执行推送或远端预检。当前新提交将执行用户授权的 Preflight 与 HTTP API 复核，验证通过后推送；实际结果以对应 SHA 的 Actions 与 Git 记录为准。默认 Guard 的原有超时仍作为 Follow-up 保留。

### Commit Evidence

用户明确授权“授权本地提交”后，先重新核对当前分支、状态、差异、最近 10 个提交及 13 文件内容哈希，再执行 `git commit --only`，仅提交本任务路径。
本地提交：`c0a0e9619bdb896cf3a57e0d0a1522bc1f935791`，标题 `fix(guard): 统一逐文件基线门禁并接入 HTTP 选测`。
pre-commit 的冻结依赖安装及 lockfile 检查、commit-msg 的实际暂存区 Guard 均正常通过；规则检查约 31.7 秒，没有使用 --no-verify 或跳过 hook。
提交确认为 13 文件，+413/-71（其中生成基线 +165/-1）；手写部分仍为 +248/-70，共 318 行。
提交后本任务 13 个路径相对 HEAD 无残留差异；原有 8 个已暂存文件及其他会话的未暂存文档修改保留，未混入本次提交。测试生成的空配置文件已按授权清理。

### Authorized Replacement

上述提交记录为原轮次的真实历史，保留原文。用户随后要求撤回该未发布提交并把完整 Plan、既有 Guard 插件文案一并纳入新提交。
已执行 `git reset --soft ce5b3e2a39c9769b858a6a43caf78600a23e6921`，完整保留工作区和 index；随后快进到远端 `2543d81617140c42c576c33724fb898b2d3193e3`，保留远端新增的四个提交。远端变动与本任务路径、用户其他暂存路径没有冲突。
本次仅提交本 Plan、插件和原 13 个实现文件；其余已暂存和未暂存内容继续保留。提交后的同一 SHA 先跑 Preflight，并行复跑 HTTP API 三模式，成功后正常推送 `origin/dev1-smark`。
同步远端后，`script/guard` 与 `packages/opencode` 的 `bun typecheck` 均通过；用户已有插件文案也通过 Bun 构建检查。未修改插件检测条件、noReply 行为或调度路径。

## 24. Implementation Audit Record

| Round | Plan revision | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R5 | yes | No blocking findings; APPROVE | ses_dcd502c83ffeJlsBVU4Dj3UhCd |

同轮审计先请求补充两包 typecheck 与定向回归的原始证据，在已有测试授权下独立执行后给出以下最终原文。N-02 已在本次行政记录中修正 R5 表格状态；没有改变设计或实现。

```markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

**N-02：修正审计记录中的旧状态。**
`plan.md:405` 的 R5 行仍写着“尚未批准”，与文件头的 `Approved revision: R5` 及已记录的方案批准结论不一致。这是行政记录修正，不涉及设计或实现变更。

此前 N-01 所要求的初始化选择、生成数据单列来源，已补入 `plan.md:76–88`。

## Follow-up

**正式默认 Guard 全套仍存在六项超时。**

已直接核对以下原始日志：

- `implementation-default-guard.log`：111 pass、6 fail。
- `baseline-default-guard.log` 和 `baseline-extra-default.log`：对应六项均能在固定原版复现。
- `implementation-diagnostic-guard.log:62–65`：诊断超时配置下，117 pass、0 fail。

按既有缺陷的审计规则，这些超时保留为 **Follow-up**。当前差异没有放宽正式超时或削弱断言，也没有证据证明这六项失败由本次改动引入。默认全套检查仍应如实记录为未全绿。

方案审计时“完整 Effect 模式未完成”的验证缺口已经解决：实际实现完成全部 225 个场景，退出码为 0，见 `httpapi-workspace-effect.log:233–240`。

## Rejected speculation

- 不要求增加自动收紧、Git notes 或第二套基线权威来源。
- 不因总等待时间较长而否定并行验收；原始需求最终选择的是“同时跑，不串行累加”。
- 不将覆盖图失败记录的 `null` 状态视为失败豁免：这些记录会要求后续执行对应测试。
- 不把未改动的 HTTP 清理逻辑、其他工作树修改或既有测试超时扩展成本次修复范围。

## Requirement and traceability coverage

**全部 13 个实际文件均已核查。** 实际文件内容哈希与批准候选一致；`implementation.patch` 与 `proposal-r4.patch` 仅有 Git 哈希缩写长度差异，没有实质性偏离。

| 要求 | 实现与验证 |
|---|---|
| 四项规则默认超基线阻断 | `rules.ts:347–354` 设置默认 error；`check.ts:273–288` 按规则和文件比较；commit 入口继续传播失败。 |
| 删除类型检查软降级开关 | 独立 `unneededGuards`、`GUARD_UNNEEDED` 和重复调用已删除；插件继续使用既有非零退出反馈。 |
| 逐文件基线与首次初始化 | `check.ts:142,229–245,308–339` 保留初始化标记和后续 C2 约束；固定前置源码重算记录与登记数据一致。 |
| 暂存快照正确性 | `unneeded-guards.ts:9–28` 将源码和配置读取映射到待检快照；暂存类型变化与未暂存修复冲突的回归通过。 |
| HTTP 三模式覆盖图与选测 | `affected.ts:10–15,48–53`、`select-tests.ts:20–24,105–118` 接入模式 ID、LCOV、旧图补齐及失败记录必选；真实选测回归通过。 |
| HTTP 失败语义与原场景保留 | 共享 `run(args)` 保留场景、missing／skip 检查及抛错；CLI 保留 0／1 退出职责。三模式各 225 场景通过。 |
| 并行而不串行累加 | `gate.ts:243–285` 将 HTTP jobs 放入既有并行池；实际 gate 屏障记录证明重叠执行，故意失败的 auth 使 gate 返回 1。 |
| 预算及信息保留 | 手写 **+248/-70，共 318 行**；生成数据 **+165/-1** 单列；共 **13 文件**；最大新增行均长比 **1.084558**。未发现压行、无关删减或 Prompt 信息损失。 |

### 本轮独立执行结果

| 检查 | 结果 |
|---|---|
| `bun typecheck`，`script/guard` | 通过 |
| `bun typecheck`，`packages/opencode` | 通过 |
| 新增规则、历史注释、暂存类型变化、首次登记、HTTP 选测定向回归 | **6 pass、0 fail、27 assertions**，默认超时，17.05 秒 |
| `git diff --check` | 通过 |
| 13 文件内容哈希及验证后状态 | 与批准候选一致，验证未改变实现或实际工作树索引 |

定向测试调用真实检查器、Git 快照和覆盖率建图接口；断言能够检出 pre-R1 的软退出、缺少类型计数及无法发现 HTTP 模式等原始行为。

## Primary-path and fallback verdict

**通过。**

- 规则仍只有一条权威链：待检快照 → 检测器计数 → `check` 逐文件比较 → hook／CI 退出码。
- HTTP 模式复用同一 exerciser，CLI 和 Bun 测试只分别承担退出及等待职责。
- 首次规则登记、旧覆盖图补齐都有真实存量数据依据。
- 未发现新增失败后换实现、catch-and-success 或竞争性基线来源；旧类型降级路径已删除。

## Code quality verdict

**通过本次改动的代码质量审查。**

实现符合批准范围，复用了既有计数、报告、LCOV 和并行调度逻辑。未发现新增不必要依赖、测试专用生产分支、错误吞没、断言削弱或无关重构。两个包的类型检查及新增行为回归均已独立通过。

正式默认 Guard 全套的既有超时按上述 Follow-up 保留，不计作本次检查全绿。

## Release verdict

**APPROVE — R5 implementation，第一轮全范围实现审计通过。**

结论仅适用于：

- Canonical plan：`D:/Temp/opencode/guard-baseline-httpapi-r1/plan.md`，R5
- 精确差异：同目录 `implementation.patch`
- 固定基线：`9d9fb9d0d90bdf42b38ab4ca5727db173c8c07b6`
- 本轮核实的全部 13 个实际文件

可以按 workflow 原样记录本次实现审计结论。后续提交、推送仍须遵守既有授权及 hook／CI 门禁。
```
