# Canonical Implementation Plan: Guard 防御性实现硬门禁

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: 第1节原始需求、第27节审查要求、第32节真实Gate失败与修复要求、第36节单提交要求；最新要求优先
>
> Implementation allowed: no further material changes without revision or rework
>
> Fixed baseline: 2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc
>
> Target: verified-implementation-and-commit
>
> Last updated: 2026-12-03

本文件是本任务唯一实施规格。所有 revision 都描述固定基线到目标的完整改动。
第 22 节之后的旧审计和实施记录按其标题所属版本归档；当前实施合同为本修订第 2 至 21 节。

## 1. Verbatim Requirement

用户原文中的任务指令：

> 下面需要针对如下两个内容进行相应的workflow完整立项，同时除文档以及自动生成的文件数修改数限制在32个文件以内。

> 我再重复一遍我的问题，我要求你检查的是防御性逻辑，过分防御性逻辑，不要在这地方给我检查我的系统漏洞或者各种各样的一些东西。你如果检查东西这些东西，你本身也是在陷入防御性的陷阱。请注意这一点。我已经说的很清楚了，防御性逻辑不是指的是那种关闭了残留的那种逻辑，那种不是防御性，防御性你要知道是什么意思，也就是一次实现中，GPT它过分的实现了一些各种各样的一些校验、细节、判断、分支、错误处理等等逻辑，但事实上这些东西是不必要的复杂度，不必要的内容，即使它可能有问题，但用户也没有做强烈的要求说要实现这种东西，它可能去实现一些无意义的一些，或者说过分考虑后果的一些这种逻辑，或者有一些逻辑它根本就是在下游去处理一些错误，而没有在根本上就消除，或者在抽象逻辑上就去消除这条错误的产生逻辑机制。

> 所以你结合一下我们的preflight逻辑中的规则检测模式看一下，假设对于当前代码去施加这种规则检测，使得它能够泛化性地去识别到更多的这种防御性逻辑内容应该如何去做。而且我要的是这种硬Gate，就是不要告诉我说什么建议怎么怎么样，这种东西不太好，我要的就是直接去拦下来，就不得允许那样写的。

> 按照如上这种思想，直接禁用模禁用我们的Agent模型，去使用一些代码模式，同时约束降低，强制降低它的这种重复或者防御性逻辑。

> 注意一点，当前我们需要去做的是基于 ARD的相应的这一套逻辑的修改，不需要去直接修改对应的生产的业务代码。也就是说，违反这些东西的东西，你违反这些规则的东西，你不需要去立马去调整，因为按理来说，我们是按照白名单或者说这种极限的逻辑去允许的。与此同时，如果需要进行这样一个修改以及调整，请你尽量自行完成，避免把一些复杂的逻辑交给Task去进行处理，避免让Task完成任何实时的修改操作。

> 换言之，像是什么 token，等等这种业务层的东西，你不需要去动。按理来讲，我们需要去调整已修改的是 GUARD 以及 GATE，等等相关逻辑，也就是把这个门禁以及审计这套逻辑做好。

用户同时指定完整 workflow：从当前仓库研究、建立 red-capable loop、唯一 canonical plan、最多 6 轮独立方案审计、exact revision 批准后 TDD、最多 3 轮独立实现审计、通过后中文多行提交；审计只由只读 adversarial-auditor 执行；原有 staged/unstaged 修改保留；提交仅含本任务路径。

用户提供的两组讨论材料是待核实输入：源码中重复保证、语义往返、自动补偿、多重状态；以及 D1-D9 的机械化可行性、逐身份比较、可信规则来源、规则改动需人工确认。演讲中的人数、PR 数量和第三方工具行为不参与代码验收。

范围确认原问：

> 本次是否同时修改 GitHub 的 dev1-smark 分支规则，强制 guard-required 通过？这会影响所有直推者；当前查询结果是未配置分支保护。仓库内 Guard/Gate、测试和审计流程会继续推进。

用户回答：

> 只改仓库内门禁（推荐）

后续用户明确指令：

> 保留 Auto 审批

> 用户没要求的可以不进行，就像是这种auto审批，基线怎样就怎样

> 同时请注意，用户现在不在这里，不要再进行question

保留当前 Auto/precheck/reviewer 行为，后续自主推进。不增加人工专属审批保证，不修改 approvals_reviewer；Guard-Change 沿用已有 Guard-Allow-Large 的权限入口语义。

### Workflow 原文归档

<details>
<summary>用户 GOAL 合同原文</summary>

- **目标终态**：<verified-implementation-and-commit>
- **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

## GOAL 合同

- 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
- skills 和文档按阶段即时加载，禁止开局一次性读取全部内容。
- 审计材料只由 `adversarial-auditor` subagent 加载；primary agent 不预读、但要自查。
- 阶段加载的 policy、skill、template、仓库指令和 canonical plan 是权威依据。
- 门禁未满足时，主动执行最小检查、隔离实验或方案修订；满足后推进下一阶段，避免停在“证据不足”或重复取证。
- 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞在两个连续 eligible GOAL turns 中保持不变且无法继续推进时，才在第二次标记 `blocked`。

## 第一性门禁

- “完整”覆盖证据证明受影响的 interface、producer、consumer、调用链和行为映射，不等于扫描整个仓库。无法绕过的上游保证不得在下游重复实现，speculative 边界不得驱动代码或 blocking finding。
- 默认修复 primary path 的 first divergence。禁止 A -> B -> B1/B2/B3、平行实现、catch-and-success 和临时 fallback。只有用户原文明确要求时才允许精确 rollback，且不得成为失败后的备用成功路径。
- 必要增强可由 invariant、仓库规则、真实 compatibility、reachable safety risk 或 threat model 证明，无需逐字对应用户原句，但须归属正确 owner、保持必要范围并具备行为验证。speculative defense-in-depth 禁止。
- 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构。采用仓库最自然、内聚且足以承载需求和必要安全性的设计。
- 每个 production concept 必须映射到用户需求、既有 invariant、仓库规则或真实安全/兼容证据，并说明现有逻辑为何无法承载。diff 大小不能替代完整性判断。
- 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
- Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
- 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。

## 阶段 1：构建 Canonical Plan

### 此时加载

- `first-principles-planning`，并按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 和适用的 `AGENTS.md`。
- bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`。
- 仅在设计 test seam 和 behavior slice 时加载 `tdd`。
- 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。

### 产物和门禁

- 从当前仓库重新调查，不把旧方案或旧审计当作已确认事实。仓库内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；在用户许可范围内，可用临时脚本或内存副本进行隔离验证。
- bug 类任务必须建立并实际运行能够捕获用户原始症状的 red-capable feedback loop。没有该信号时不得仅靠源码阅读猜根因，应继续构建信号或记录真实环境阻塞。
- 送审前验证方案的关键假设和用户明确的方案验收要求；需要执行才能确认的内容应完成隔离实验，在 plan 中记录结果与验证范围。
- 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
- forward mapping：requirement/invariant -> owner/path/file/test。reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为没有 executable path、行为测试或明确 unverifiable reason 时不得提交；引用位置、估算和重复证据不构成映射缺失。
- 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。

## 阶段 2：独立方案审计

### Primary Agent

- 只调用 `adversarial-auditor`、发送 handoff、接收并原样记录 verdict。
- 不加载 `adversarial-audit`，不发送自评、问题猜测、设计辩护、建议审计范围或“已经检查过”的声明。
- handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。

### Auditor Subagent

- 本轮开始时自行加载 `adversarial-audit`、policy 和必要仓库证据。
- 按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。

### Blocker 复议

- 收到 blocker 后，先核对其对应的用户需求、必须保持的行为和具体后果，再决定是否修正，不要上来就认为是自己的问题。
- 若问题由候选设计引出，先评估设计是否是用户要求的，简化或直接改进现有路径能否解决，避免为了保留候选方案逐层追加修补。
- 若问题本质上是审计员的过度边界审计，复用同一 `task_id`，引用 plan 与仓库证据请 auditor 复查，保留原结论直至复查完成。
- 对 reachable 但不在用户提及内的问题，若改动不比 baseline 差时，请复议并给出改动前 baseline 的行为，让 auditor 按 policy 改判为 `Follow-up`，记入 plan 的 Follow-up 表，不进入 invariant，也不顺手修复。
- 复议消息提供事实和引用，auditor 的复查结果作为本轮最终 verdict。
- 用户明确更新需求时，将原文与来源同步到 plan；若方案实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。

### 放行

- 经 policy 证实的 blocking finding 要求修订同一 plan、递增 revision、填写 Revision Delta、清空 approval，并按原始需求和完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或触发重审。
- 最多 6 轮，每轮使用同一材料性标准，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续调用失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽后 blockers 仍保持 blocking，并作为开放决定交给用户。
- exact revision 仅在获得 `No blocking findings` 和 `APPROVE` 后，才原样记录 verdict，设置 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
- `approved-plan-only` 在完成逐项终态审计后标记 GOAL `complete`，不得实施代码。

## 阶段 3：按批准 Revision 实施

### 此时加载

- 仅在目标包含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续执行 `tdd`。
- bug 类任务继续使用既有 `diagnosing-bugs` feedback loop。

### TDD 和修改边界

- 实施前重读批准范围；相关 interface、producer/consumer、invariant、owner、tests 或 file plan 漂移时停止并重审，不覆盖、不回退、不夹带无关 worktree 修改。
- 建议由主 agent 自行实施；若通过 Task 委派 subagent 编辑，主 agent 必须在编辑完成后检查代码质量和风格。
- 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；只执行 approved repair/rollback，保持既有质量和安全约束并删除淘汰 workaround。
- 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。

### 注释和验证

- 注释按 policy 的 Comment Rule：只在读者无法从命名、类型或测试得知原因处写中文注释；不写复述代码和任务历史（issue/PR 号、revision、INV 编号、日期、事故），不用注释为被禁止的写法辩护。
- 从最窄测试扩展到适用的 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，并记录命令、目录、结果和修正。

## 阶段 4：独立实现审计

- implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项。设置 `Status: implementation-audit-required`，未经 revision 不再 material change。
- primary agent 只发送原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发送实现辩护、自评、怀疑点或缩减范围。
- auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及其直接行为路径；触碰文件不等于整个文件进入范围，也不得接受 primary 缩小实际 diff。
- 复议后仍保留的 blocker 必须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽仍有 blocker 时标记 `blocked`，不得 `complete`。
- 只有实际 diff 获得 `No blocking findings` 和 `APPROVE`，且测试、验证、责任边界和 workaround 删除全部通过，才能原样记录 verdict 并设置 `Status: verified`。

## 可选 Commit

仅当终态是 `verified-implementation-and-commit` 且状态已 verified：

1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。

## 最终证据

- 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单内容、全部审计轮次、剩余风险/未验证项及每个改动的必要性。
- token budget、turn 结束、部分成果或总结文本都不能证明完成。仍有 required work 时保持 GOAL active。

</details>


## 2. Explicit Non-Goals

- `packages/**` 的生产、测试、配置、模型/token、Goal、Read、Task、TUI 业务重构全部在范围外。
- 存量违规保留；不使用新规则迫使本任务清理业务代码。
- 不实现通用抽象解释器、任意纯函数等价证明、语义状态所有权推导或 LLM 审查服务。
- D6 任意重复计算、D7 多重领域状态不做未经证明的语法硬禁；D9 不禁正常拆函数，改为逐函数防止超额互抵。
- 不一律禁注释；保留既有 history-comment，禁止解释文字作为豁免渠道。
- 远端 ruleset、分支保护、push/PR/工作流 dispatch 不在本次授权内。
- 已存在的 `script/guard/config.json`、`packages/opencode/config.json` 与其他计划文档不修改、不暂存、不提交。
- 不增加错误类继承分析、任意生成器成功性推断、常驻缓存、并发调度器、超时放宽或自动豁免。
- 不提高已有30秒测试预算，不为EBUSY增加重试，不重写测试进度显示，不修改当前其他会话的业务与归档改动。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| 根 AGENTS.md | 最小内聚改动；具名导入；包内执行测试和 `bun typecheck`；提交 conventional commit |
| CONTEXT.md 的 System Context、Model Tool Output、领域所有权约定 | 业务事实由 producer/owner 负责；本任务只管静态约束 |
| docs/adr/README.md、ADR 索引 | 唯一现存 ADR 讨论 triage，与本门禁不冲突 |
| .opencode/policy/first-principles-engineering.md | primary path、证据、双向映射、评论、独立审计和终态 |
| .opencode/templates/canonical-plan.md | 本文件完整章节和审计记录 |
| script/guard/package.json、tsconfig.json | Guard 自有测试和类型检查入口；已有 TypeScript 依赖无需新依赖 |
| .opencode/opencode.jsonc、plugins/guard.ts | 既有权限审批机制和禁止关闭 hook 的执行边界 |

`script/` 无嵌套 AGENTS.md，仓库无 GLOSSARY.md。阶段 skills 已按需加载 planning、diagnosing-bugs、tdd；配置修改遵循 customize-opencode。

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| packages/opencode/src/tool/grep.ts:148-200 | 已排除空数组后 map/slice 又判空；实际样本，不改此文件 | reachable |
| packages/core/src/tool/read-presentation.ts:61-104,167-201 | 内部区间文本解析；参数来源跨调用时不能凭字符串语法证明往返 | reachable |
| packages/core/src/session/goal-progress.ts:10,87-111,135-246 | unknown metadata 在下游转换、判定；D2 的政策对象 | reachable |
| script/guard/check.ts:126-209,273-288,308-371,502-521 | index/commit 快照、类型子进程、逐文件计数和 C2 | observed |
| script/guard/rules.ts | 当前三个防御规则已为 error；BUSINESS/RUNTIME、受保护路径、规模豁免 | observed |
| script/guard/syntax.ts | 绑定、别名、解构、转发来源；现有解析器可复用 | observed |
| script/guard/shape.ts | cc/depth 逐函数计算后按文件汇总；fallback 依赖文本名称 | observed |
| script/guard/unneeded-guards.ts | 类型 Program 读取快照，只有 nullish 检测；下标保护 | observed |
| script/guard/lib.ts、graph.ts | 真实 Git 快照、包 exports/tsconfig、依赖图与临时目录生命周期 | observed |
| script/guard/gate.ts:323-449、preflight.ts、ci.ts | commit/stop/push/suites；固定 SHA/base；目前本地候选脚本入口 | observed |
| .github/workflows/guard.yml:90-178,314-387 | PR 才加载 policy；平台选测仍用候选；guard-required 汇总硬失败 | observed |
| .husky/commit-msg、pre-push | commit-msg 调 gate，pre-push 提供待推送 SHA | observed |
| script/guard/test/{guard,architecture,workflow,execution}.test.ts | CLI fixture、真实 shell workflow、preflight 的现有 seam | observed |
| script/guard/README.md、affected-rules.ts、bunfig.toml | 现有命令和基线协议；测试选择尊重包脚本；根目录禁止跑测试 | contracted |
| D:/Temp/opencode/guard-defensive-probe.ts | 实际 CLI 的互抵复现、typeof 漏检、别名恢复漏检 | observed |
| D:/Temp/opencode/guard-types-probe.ts | TS 类型谓词、readonly array、索引与真实属性差异 | observed |
| D:/Temp/opencode/guard-inventory-profile.ts | 全量扫描执行前提：快照工具、绑定建图、Windows 参数运输 | observed |
| gh api rulesets / branch protection | rulesets=[]；branch protection 404；用户决定只改仓库 | observed |
| check.ts:153-215,479-485、graph.ts:7-55、插件:57-86 | feedback 导出全仓、双份读取、双图、反向闭包、idle 包含 guard | observed |
| 本机 feedback CLI 原始报告 guard-review-{prompt,collapse}-before.json | prompt 220.24 秒/499 文件；collapse 53.57 秒/38 文件 | observed |
| 局部图与 Git batch 隔离实验 | 元数据+单文件读取173.8ms、局部图215.1ms/72边；精确读取HEAD的140217字节，整体1473.7ms；整仓archive为172380160字节 | observed |
| semantic/syntax 导出分析器的内存样本 | catch unknown、instanceof 和 yield* failure 误报；日志改动改变fallback身份 | observed |
| 用户yield递归的一行内存替换实验 | fail/new XxxError/direct fail命中0；yield succeed/普通返回0命中1，无类继承分析 | observed |
| baseline.json 两版本相同 blob、真实消费路径 | 2897条死计数；保留175条架构计数及41个forwarder | observed |
| 用户真实Gate日志 `.git/guard/logs/测试-script-guard-7-个文件-静态依赖图-1.log` | 118 pass、25 fail、13 errors；多数5000ms超时，另有Windows workflow失败 | observed |
| affected.ts:81-105、gate.ts:304-338、package.json | 主线包读取脚本参数；Guard特例硬编码bun test，丢失本任务新增的--timeout 30000 | observed |
| test/workflow.test.ts与本机Shell实验 | System32 bash进入WSL，MODE丢失且找不到Windows Bun；同脚本改用Git bin/bash.exe后exit0，无PATH覆盖 | observed |

## 5. Current Behavior

```text
edit -> 插件 check --files
commit-msg -> gate commit -> check --staged -> 导出 index
pre-push -> gate push -> preflight SHA/base -> guard.yml plan/rules/matrix/result
check -> syntax/shape/类型子进程 -> 每 rule/file 总数 -> baseline 允许总数 -> exit
```

固定基线的 defensive-check/fallback/unneeded-guards 已经 error，先前材料的 warn 判断失效。问题起点是分析结果只携带行号/计数，丢失违规表达式与函数身份；下游 baseline 比较只能按数量放行。类型筛选还依赖 defensive-check 有命中，漏过独立转换或断言。CI 的 policy SHA 已计算好，但只有 PR 分支真正使用。

当前待替换提交为 `c43cf14332`。它引入了双份整仓 sourceView、反向消费者闭包、历史 Guard-Change 检查和重复基线检查。
这部分中间实现按第 27 节用户要求撤回。保留同规则双快照、逐身份/逐函数比较和可信 policy，修复其执行范围与分类。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| TS/TSX 与已纳管 JS 源码 | tracked/worktree/index/commit | Git tree、TS parser | check -> scanner | Guard | observed |
| 内部已知类型重复判断 | TypeChecker | strict 类型、真实库声明 | semantic analyzer | Guard | observed |
| unknown 收窄、断言 | 内部 metadata/工具/业务接口 | 输入明确为 unknown | 业务范围 -> consumer | rules.ts 政策 + semantic | reachable |
| 可选配置默认值 | config/schema 属性声明 | 属性符号来源 | consumer -> ??/\|\| literal | semantic | reachable |
| 同条件提前退出后重判 | 同函数直线语句 | 同符号、无可能改写 | local control-flow | semantic | reachable |
| 格式化结果再解析 | 内部 const/函数返回值 | 可追踪 formatter 来源 | parser consumer | semantic | observed |
| 失败返回成功形状 | catch / Promise / Effect | 有捕获和返回路径 | syntax/shape | Guard | observed |
| 提交改动规则/白名单 | index/commit range | 既有保护路径 | commit/CI | Gate | observed |
| any、泛型或无法确定类型 | TypeScript | 不具备充分类型事实 | semantic | Guard | contracted |

最后一项不被当成“确定冗余”；已存在 type-escape 继续约束 any/双重断言。不伪造全仓 typecheck 的零错误要求。配置缺失/损坏、语法失败和分析器异常必须 exit 2。

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| R1/INV-01 | 所有已支持的新增禁用模式必须硬失败；合法类型判断继续可用 | 用户需求、类型实验 | guard/architecture tests |
| R2/INV-02 | 不同违规身份不能互抵；同身份跨受检文件搬移允许，复制仍失败；不同函数路径的复杂度超额不能互抵 | 原始需求及最新第5项 | 身份、搬移、复制和函数测试 |
| R3/INV-03 | 存量按固定比较快照豁免；新规则上线无需改业务或抬基线 | 用户范围 | 新增双快照测试 |
| R4/INV-04 | index/commit 类型和源码来自同一快照；局部受检集合只含指定改动文件，反馈不导出整仓，未指定范围的全量命令保留 | 最新第1项及原局部图合同 | CLI files、staged、commit与实际耗时 |
| R5/INV-05 | PR/push/preflight 使用可信 policy；仅 commit-msg 对实际门禁路径要求 Guard-Change；历史提交与普通 prompt/skill 编辑不要求该声明 | 最新第4项；既有 Auto 保留 | workflow/Gate/trailer tests |
| R6/INV-06 | 诊断失败不当通过；保留 C2/forwarder/依赖/规模约束 | 当前接口 | 现有回归 |
| R7/INV-07 | 仅 Guard/Gate 等工程约束；非文档非生成文件 <=32；完整独立审计后只提交本任务 | 用户明确范围 | git diff/status 路径检查 |
| R8/INV-08 | catch变量窄化、instanceof错误分派、yield*失败传播可用；显式yield*成功恢复仍拦截 | 最新第2、3项 | 小样本及真实分析器输出 |
| R9/INV-09 | 基线只持久化架构允许项和forwarder；候选更紧约束生效，可信允许数不可抬高 | 最新第6、7项 | C2及严格候选基线回归 |
| R10/INV-10 | 使用仓库printWidth=120；按第36节合并为一个提交；删除空登记表、重复policy模块及AST规则占位pattern | 第27节第8至12项及第36节最新交付要求 | formatter、引用检查和Git路径清单 |
| R11/INV-11 | Guard选测与包级验证继承同一脚本预算，Windows workflow使用原生Git Bash，实际Gate通过；不依赖手动PATH覆盖 | 第32节真实故障与最小复现 | 选测计划、workflow实际shell、真实gate stop |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-02 | hit/measure 丢弃表达式/函数身份，再比较 file count | check、syntax、shape | timer 替换 actual exit 0；complexity old=2,next=2 |
| INV-01 | nullable-only 检测加 defensive-check 前置筛选 | unneeded-guards、check | string typeof 的 unneeded-guards current=0 |
| INV-01 | 恢复识别依赖 Effect 文本名 | shape | Fx.orElseSucceed fallback=0 |
| INV-05 | MODE=pr 才应用已计算的 policy | workflow/Gate | 三个 mode 的 shell 路径可直接执行测试 |
| INV-04 | sourceView在确定局部范围前加载全仓，再构建反向闭包 | check/main/sourceView | 单文件反馈返回499/38文件；完整archive为172380160字节 |
| INV-08 | unknown分类将catch变量和instanceof送入解码规则；返回分类未进入yield操作数 | semantic.validation、syntax.returnsSuccess | 两类实际小样本误报 |
| INV-02 | fallback/swallow用整个catch/call token作身份；比较器把file纳入key | identity、syntax、check | 日志文案改动改变身份；移文件丢失额度 |
| INV-05/09 | trailer枚举历史；C2/基线检查分进程重复执行；已不用的字段仍持久化 | check、gate、workflow | 真实历史范围与2897条死数据 |
| INV-11 | 包脚本新增30秒预算，但Guard特例继续产生无参数bun test；测试直接把bash解析成WSL启动器 | affected的命令生产者、workflow测试的shell调用点 | 裸选测5000ms失败；WSL MODE为空/无Bun，Git Bash同脚本成功 |

已运行 `bun D:/Temp/opencode/guard-defensive-probe.ts`（工作目录 script/guard）：timer 替换期望 1、实际 0；类型重复判断期望 1、实际 0。该脚本在临时 Git 仓库调用真实 check，退出码和规则报告构成 red-capable loop。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 政策范围/允许边界 | rules.ts | 公开、可审阅的 hard rule | 已有唯一规则表 | 不允许注释或业务文件自行豁免 |
| 类型事实和局部表达式来源 | semantic analyzer / unneeded CLI | 只报告有静态依据的违规 | 已有完整 TS Program | 不由文本 regex 猜类型 |
| 命中身份 | scanner 产生，check 比较 | 规范化语义片段 + 重数 | 产生处仍持有节点 | reporter 不重建身份 |
| 可信脚本快照 | lib.exportCommit + Gate/workflow | 每轮固定比较 base/policy；支持选择归档路径 | 复用已有 Git export | 删除重复policy模块 |
| 规则变更确认 | check trailer + OpenCode permission | 拒绝无理由变更，带理由进入既有审批策略 | 沿用 Guard-Allow-Large seam | trailer 不承担签名认证 |
| 验证 | CLI、workflow shell、TS 项目夹具 | 用真实 parser/Git/退出码 | 已存在公共执行 seam | 不 mock 分析算法 |

## 10. Single Approved Primary-Path Design

```text
固定 policy + base/candidate 快照
 -> 现有包图与 AST/TS 分析
 -> occurrence multiset / function metrics
 -> 同分析器双快照差分
 -> 新增 error / 执行异常
 -> gate、preflight、guard-required 保持失败
```

### 10.1 逐身份与逐函数

- syntax 命中与 regex/shape 命中在产生处保留节点或精确范围；表达式规范化 AST token，移除无关空白、注释、位置。比较 key 为规则与身份，文件仅作诊断位置。同身份在受检集合内按重数比较，搬移允许，复制或不同身份新增失败。
- fallback/swallow采用函数路径加该规则在函数内的发生序号，日志文案不参与身份。identity.ts承接shape已有函数命名及父容器路径逻辑，供shape和syntax复用，不另造命名系统。
- 多文件同身份超额报告先保留同文件原有额度，再分配可搬移额度；每条诊断的file和lines来自同一个文件，避免把多个文件的行号装进第一文件。
- 当规则检测的对象就是注释或指令内容（history-comment、type-escape 的 ts-ignore/lint-disable 等），保留该完整违规注释的内容为 identity，只规范化换行和边缘空白。语法命中和内容命中使用同一记录结构，由生产者选择规范化方式；不得把被规则检测的注释丢弃。旧历史注释改成另一条历史注释必须失败。
- cc/depth 用具名函数/方法/变量/回调在父容器中的路径分组，每个函数分别比较 excess。跨文件搬移同一路径的函数允许；不同函数不能兑换额度。匿名兄弟用确定性序号区分，改名按新函数处理。
- release 路径（staged、files、changed-since、commit）从 base 实时扫描当前规则下的存量 identity；base 默认 staged/files=HEAD，commit 无显式 since 时用父提交；空仓库使用空集合。给定无效 ref 是执行失败。
- 普通完整工作区命令用于完整扫描，亦以 HEAD 为比较快照；独立的新仓库没有 HEAD 时按空集合。`--write-baseline` 继续生成结构化依赖/forwarder 等已发布基线；发生类约束不再使用文件计数放行。新增 `--inventory` 只输出全量原始发现供人工抽样，明确标注 inventory，不能作为 Gate 的成功凭据；Gate 固定调用差分模式。
- baseline v2/v3只持久化B*/F1架构允许项、B10结构化边、forwarders及其targets。删除2897条发生类旧计数、defensive-check过滤和unneeded-guards的C2初始化特判；读取历史文件时忽略非架构字段，写入不再产生它们。报表直接合并当前和previous findings的规则集合，保留清零项目。
- `--files`、staged、changed-since的受检源码就是改动文件。删除反向闭包和guard代码变化自动全仓升级；包定义/tsconfig/bunfig元数据变化沿用固定基线既有全图检查，未指定文件和inventory仍全量。
- sourceView先确定语义选区和架构图范围。feedback、files/stop、普通staged/commit-msg使用局部图；changed-since的push/CI及全量/元数据检查保留固定基线的完整current依赖图供B10。旧视图仅为同语义选区提供命中，不额外计算旧依赖环。index/commit沿用真实完整Git快照供TypeScript读取依赖；局部路径不读取全仓源码。
- feedback通过Git tree对象ID和`git cat-file --batch`批量读取HEAD的选中文本；按字节长度解析Git输出，缺失的新文件没有旧记录。文件名通过NUL分隔元数据传递；不创建整仓临时目录。当前包配置用于轻量局部解析，正式提交仍从快照读取配置与类型。
- 绑定分析需要的本地转发源码按需加载，不扩展受检集合。graph拆出既有模块解析操作供syntax复用，syntax只在解析被引用符号时读取该提供方；避免提前遍历所有传递依赖。所有规则仍只报告受检文件，旧文本读HEAD或旧快照，当前文本读当前视图。
- check 向 unneeded-guards 子进程发送文件列表时固定使用 JSON stdin（`--stdin`），不把整个包的路径展开到 argv。已有独立 CLI 的逐文件参数用法保留为输入接口；两种输入均进入同一 Program/analyzer，没有失败后切换运输方式。stdin 列表由内部调用方生成，无新增临时文件、批次、配置或重复 Program。
- syntax 的单文件绑定 Program 明确设置 `types: []`，与既有 noResolve/noLib 和只暴露当前 source 的 host 一致，停止逐文件查找不会载入的 ambient @types。完整 semantic Program 继续读取真实 tsconfig 和依赖，保持类型事实来源。
- full scanner fixture 调整：fixture 的起始提交只放包定义，待检查 source 写入工作树；需要存量的测试显式提交 base。保留既有断言内容，避免“违规已在 HEAD”把正例误当存量。

### 10.2 有界且明确的硬规则

全部规则 level=error，不增加可选 warn 环境开关。

| Rule | 判定 | 合法控制/边界 |
| --- | --- | --- |
| unneeded-guards (D1) | 保留 ?.、??、null/undefined；增加已确定 primitive 的 typeof；已确定数组的 Array.isArray；string->String / number->Number；required 属性的 in；源/目标完全同一类型的非 const 断言 | 跳过 any/unknown/未具体化泛型、never、可空接收者、下标/索引签名；不把 assignable 当 identical；不拦合法联合判别和改变推导的 as const；内建调用确认真实符号，处理别名与同名 shadow |
| boundary-only-validation (D2) | core/opencode 的 session/tool/permission 及 tui/src 范围，对 unknown 执行 typeof/in、类型谓词调用、Schema.is/decode、as T | 删除instanceof分派；剥离括号后按符号声明识别catch变量并跳过。其他业务unknown保持规则。删除空DEFENSIVE_OWNERS及两个查询点，存量仍继承 |
| no-impossible-branch (D3) | 同函数同一控制块，先 if(P) return/throw，再出现同符号同 P，之间无写入、调用、await/yield、控制合流 | 不传播 map/slice 长度，不模拟函数副作用；可能改变事实的语句终止该事实；保留合法可变状态复查 |
| no-presentation-roundtrip (D4) | JSON.parse(JSON.stringify(x))；可追溯到内部模板 formatter/const 的 split/map(Number)、Number(split()[i])、match/parse 消费 | 通过 const/本包函数返回模板的来源追踪；外部原始字符串正常解析可用。持久化/跨进程文本来源不猜测，不宣称覆盖 Goal/TUI 全链 |
| fallback (D5) | JS catch/Promise.catch返回成功；Effect恢复能力按现有绑定追踪，识别orElseSucceed、catch/catchTag等handler中的succeed/void；别名/解构/re-export继续有效 | returnsSuccess遇yield表达式按用户给出的递归进入Effect-only结果分类；fail/die与new XError不报，succeed仍报。不推断未知迭代器或新增类继承分析；throw/reject/纯诊断保持可用 |
| normalization-owner-only (D8) | 可选字段符号来自 config/schema 文件（含 package/schema），consumer 在 owner 外对该字段 ??/\|\| 字面默认值 | 局部业务可选值不命中；配置/Schema owner 可以定义默认值；符号别名/直接解构保留来源；不递归追踪任意数据流 |

删除按语法数量封锁合法判空的 defensive-check，由 D1 的有依据规则承接。`shape.ts` 不再用文本名称重复实现 Effect fallback；沿用一个绑定分析实现。保留复杂度、同步阻塞、poll-loop 等既有约束。

检测器必须明确覆盖范围。D2的unknown边界是用户选择的架构政策，catch错误分派属于合法行为。空登记表不承担正常分类；确需改变规则范围时直接修改所属规则。
RATCHETS的pattern为可选字段：有pattern执行regex，无pattern消费syntax命中。移除所有AST规则的死pattern以及无剩余消费者的SYNTAX_RULES重复列表，不添加配置断言。

### 10.3 可信规则与确认

- workflow 的 plan、rules、contracts、suites 在 PR/push/preflight 都从已计算的 POLICY 导出 script/guard。base 仍用于比较，PR policy 仍为目标分支 tip，二者不混用。
- 可信规则检查一次，同时读取候选与可信baseline，架构允许数取二者较小值，C2仍阻断抬高/降版/forwarder约束删除。删除Gate和CI第二次“基线检查”；保留受保护改动的候选规则检查及CI候选typecheck/tests。既有workflow汇总保持拒绝skipped/failed。
- 本地 Gate 的 commit/stop 使用 HEAD policy，push 使用固定 since policy；导出的脚本使用宿主 node_modules 中 TypeScript，但仓库源码映射到被检查快照。首次无 policy 的全新仓库明确失败或仅走首次安装已有约定，不能静默回落到候选；本仓库基线已具备 policy。
- Guard-Change只在staged且提供message的commit-msg入口执行，删除range历史检查。声明范围为script/guard/、精确.opencode/plugins/guard.ts、.github/workflows/guard*.yml和.husky/。使用声明专属匹配器，保留PROTECTED_PATHS其他CI分类语义；Guard-Allow-Large保持原行为。
- `.opencode/opencode.jsonc`保留Guard-Change ask及-F/--file ask；插件对声明路径提示，对package源码执行局部syntax反馈；idle只收集packages文件，排除guard文件。结束/commit/push对选区执行类型检查，反馈不充当release凭据。
- lib.exportCommit增加可选路径列表，Gate传script/guard并在返回根目录下定位脚本，删除policy.ts。临时目录清理合并到同一出口，失败仍抛出，不增加重试或备用导出。
- ask 的决定继续由宿主权限 seam 承担，Auto 模式保留 precheck/reviewer；trailer 只记录理由，不声明人工专属批准。用户明确选择保留该边界。本任务不建立防御任意重写 hook/启动参数的本机安全系统。配置变更需要重启 OpenCode 后生效。

### 10.4 验证和存量盘点

上线前对当前固定 baseline 全量执行新增 analyzer inventory，记录每条规则总数、代表例、正负控制和实际运行时间。抽查按输入来源、合法判别、数组下标、外部解析、失败传播几个已存在的类别进行，不以“全部都是真冗余”宣称准确率。发现规则覆盖误差先修判定，仍保留硬错误等级。

现有Guard测试包含多次真实Git/CLI fixture，已证实默认5秒不足。包脚本保持`bun test --timeout 30000 ./test`，不再提高预算。选测与包级执行必须使用同一预算：从affected已有主线包命令解析中提取一个私有复用函数，仍只接受bun test及已有--timeout/--only-failures参数；支持并去除明确的末尾`./test`选择器，由Gate已有文件列表决定选区。主线包和Guard都调用它，Guard从自身package.json读取脚本，删除硬编码命令。保持文件选测、泄漏preload、退出码和失败摘要。
Windows workflow测试直接选择`git --exec-path`所属安装的`bin/bash.exe`启动器；其他平台沿用bash。实测该启动器提供Git工具路径并保留Windows环境/Bun，不需要修改PATH或增加回退探测。只调整现有workflow测试中的四个调用点，原断言和清理保留。
验收必须在普通启动环境运行真实gate stop；单独bun run test的成功不能代替这条执行链。此前把预算缺口列为Follow-up的决定被用户实际故障证据覆盖。

全量扫描的隔离实验：系统 bsdtar 3.8.8 对基线中中文文档路径解包报 Invalid empty pathname；使用本机已安装 Git 工具链的 GNU tar 后，固定提交导出 21.24 秒、含清理 23.83 秒。验证命令前置 `D:/Program Files/Git/usr/bin` 与 `D:/Program Files/Git/bin` 到该进程 PATH，沿用 hook 的 Git 工具环境，不修改快照实现或增加 fallback。

同一实验中，3617 个源码文件、22825 条 import 边；图构造约 26.4 秒。单文件 Program 的独立对照各建 20 次：基线默认 types 触发 20 次目录枚举，4419.4 ms；types=[] 触发 0 次，29.2 ms。库文件读取原本就由单源 host 排除，删除的是未被消费的发现工作。

Core 类型子进程试跑包含 420 文件、36891 参数字符，实际抛出 `ENAMETOOLONG: name too long, uv_spawn`。文件列表必须经 stdin；实施验证保留跨平台的大列表行为测试，不添加机器负载敏感的耗时断言。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 基础类型、未知类型、合法边界分派 | proposed | primary-contract branch | yes | 主路径 | preserve |
| stock identity 在 base 中已存在 | proposed | primary-contract branch | yes | 主路径 | preserve |
| 同步扫描异常 exit 2 | current/proposed | diagnostic | no | <10%，沿用现有异常出口 | preserve |
| inventory / 编辑后轻量反馈 | proposed | diagnostic | 无 release 成功凭据 | <10%，与正式检查共用 analyzer | preserve |
| v2/v3 依赖/forwarder 基线 | current | existing compatibility | yes | 既有 C2 | preserve |
| candidate 失败改跑旧分析结果当通过 | hypothetical | forbidden fallback | yes | 0 | reject |
| 无法推导时猜测违规或自动添加白名单 | hypothetical | forbidden fallback | yes | 0 | reject |

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| defensive-check 全量语法计数 | 先用数量代理复杂度 | D1 有实际类型事实 | rules、shape、check |
| unneeded 以 defensive-check 计数为前置 | 缩少 Program 启动 | 新类型规则不都产生该语法 | check |
| file count 互抵 | 命中数据只留行号 | identity/multiset | check |
| cc/depth file sum 豁免 | shape 汇总报表 | 函数 metric identity | shape/check |
| Effect fallback 文本名称判定 | 缺少来源信息 | 复用 syntax 绑定 | shape/syntax |
| 仅 PR 可信来源分支 | 早期 CI 限定 | 统一 POLICY | guard.yml/Gate |
| 双份整仓文本/图与反向闭包 | 中间方案扩大选区 | 精确受检集合、局部图、按需绑定 | check/graph/syntax |
| feedback整仓导出 | 比较旧源码 | Git batch对象读取 | main/lib |
| 历史trailer扫描、第二次基线检查 | 中间方案扩大声明和重复C2 | commit-msg声明、一次可信基线比较 | check/gate/guard.yml |
| 死baseline数据、空owner表、AST占位pattern | 中间方案保留旧表示 | 只持久化架构项、分类修正、descriptor分派 | baseline/rules/check/semantic |
| policy.ts复制exportCommit | 独立导出器 | 复用可选路径参数 | lib/gate；删除policy.ts |
| Guard选测固定bun test、Windows测试依赖手工PATH | 命令特例与宿主Shell选择未与验证环境对齐 | 复用包脚本解析，明确原生Git Bash | affected、workflow.test |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 | check -> semantic/syntax | semantic、unneeded、rules、syntax | 有效类型/unknown 边界/同条件/内部往返/别名恢复/配置默认值正负例 |
| INV-02/03 | base/candidate -> occurrences/functions | check、identity、shape | 删除新增互抵、复制、格式变动、stock、函数互抵 |
| INV-04 | 精确选区 -> 局部图/按需绑定 -> scanner | check、lib、graph、syntax、plugin | files=1、未改consumer不扫描、staged/worktree隔离、批量HEAD文本 |
| INV-05 | Gate/workflow policy -> check | lib、gate、workflow、rules、config/plugin | 三种mode、旧规则拦候选、仅本地trailer、候选自测失败 |
| INV-06 | CLI exit -> gate result | check/gate/workflow | 既有 C2、forwarder、syntax error、false green 回归 |
| INV-07 | plan/auditor/git | 本文、README、提交路径清单 | 独立 verdict、文件数、git status/cached 不相关内容保留 |
| INV-08 | validation/returnsSuccess | semantic、syntax | catch/instanceof合法；yield失败与成功正负控制 |
| INV-09/10 | baseline持久化、C2、描述符与发布 | check、baseline、rules、lib、格式化、Git | 只保存架构项、候选收紧、生效顺序、分离文档 |
| INV-11 | planAffected -> TestPlan.command -> Gate.testJobs；workflow shell | affected、selection.test、workflow.test | 配置预算进入选测argv；无PATH覆盖的workflow及真实gate stop |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 节点/token identity 和函数 identity | R2/3 | 复现 count 互抵 | 行号/文件计数丢失必要信息 |
| 按包 TS semantic analyzer | R1/4 | typeof 漏检、类型实验 | nullable-only 不覆盖目标模式 |
| JSON stdin 文件列表 | R1/4/6 | 420 文件实际 uv_spawn ENAMETOOLONG | argv 无法运输已支持的完整包；不能拆包重复建 Program |
| syntax 禁用 ambient 类型发现 | R1/6 | 20 次未消费目录枚举、4419.4 ms 对 29.2 ms | noLib/noResolve 不会阻止默认 types 目录发现 |
| 按需提供方读取和局部解析 | R4 | 绑定别名/转发仍需读取定义，但无需检查间接消费者 | 复用graph解析与syntax.context；选区和依赖素材分开 |
| Git batch旧文本读取 | R4 | 用户明确反馈不应导出172MB仓库；已有Git对象就是旧文本 | 给现有Git/快照模块增加一个批量读取操作 |
| exportCommit可选路径 | R5/10 | 可信规则只需script/guard | 复用已有导出器，删除重复模块 |
| Guard-Change trailer/ask | R5 | 规则放宽可在下一提交生效 | Guard-Allow-Large 只承载规模授权 |
| inventory/轻量反馈 mode | R1/3/4 | 全量盘点需求、完整 Program 成本 | release 状态不能代替 raw inventory/每次编辑反馈 |
| 包级测试 30 秒 | R6 | 5 秒截断真实 fixture，完整 13.96 秒通过 | 当前包缺少适合多进程集成测试的运行预算 |
| 复用测试命令解析 | R11 | Guard特例丢失包脚本参数，真实选测被5000ms中断 | 主线已有相同解析能力，提取后共用，不新增命令框架 |
| Windows Git Bash明确选择 | R11 | 同一workflow在WSL丢失环境并失败，在Git bin/bash.exe成功 | bash名称有两个不同宿主；从已要求的Git安装定位，不增加配置或重试 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| script/guard/check.ts | modify | 局部视图、跨文件身份比较、架构C2合并、仅本地trailer、inventory | 控制净增 |
| script/guard/rules.ts | modify | error 规则、边界、Guard-Change | +60/-10 |
| script/guard/syntax.ts | modify | 精确命中、fallback 来源复用、单源 Program 不发现 ambient types | +71/-10 |
| script/guard/shape.ts | modify | 函数 metric、命中位置、去重复策略 | +40/-40 |
| script/guard/unneeded-guards.ts | modify | snapshot Program、JSON stdin 文件列表与既有 CLI 共用 semantic、诊断失败 | +60/-55 |
| script/guard/semantic.ts | add | D1/D2/D3/D4/D8 受限的类型/局部数据流分析 | +350..550 |
| script/guard/identity.ts | add | 统一命中类型、token/function identity | +60..100 |
| script/guard/lib.ts | modify | Git batch读取、exportCommit可选路径与清理复用 | +40..80 |
| script/guard/graph.ts | modify | 复用模块解析，局部图只解析选中文件，发布路径保留完整B10图 | +0..40 |
| script/guard/baseline.json | modify | 纯删除2897条不再消费的记录，架构和forwarder不变 | 大幅删除数据 |
| script/guard/policy.ts | delete intermediate | 固定基线没有此文件；从中间提交删除，不进入最终实现 | 0相对固定基线 |
| script/guard/gate.ts | modify | 固定 policy checker、候选检查和输出 | +60/-20 |
| script/guard/package.json | modify | 统一集成测试预算 | 1 line |
| script/guard/test/guard.test.ts | modify | CLI fixture 的 base、删除计数代理断言、identity/trailer 回归 | +100/-30 |
| script/guard/test/architecture.test.ts | modify | fixture快照、alias/yield恢复与局部分析范围 | 替换闭包预期 |
| script/guard/test/semantic.test.ts | add | 类型项目中正负行为测试和扫描 seam | +250..350 |
| script/guard/test/workflow.test.ts | modify | 真实 shell 的 PR/push/preflight policy、候选检查传播 | +100/-20 |
| script/guard/affected.ts | modify | 主线与Guard复用现有命令解析，保留脚本预算并交由Gate选择文件 | 约+10 |
| script/guard/test/selection.test.ts | modify | 原Guard选测用例提供真实package脚本并验证参数传递 | 约+3 |
| script/guard/test/execution.test.ts | modify | Gate policy 入口和检查失败传播 | +60 |
| .github/workflows/guard.yml | modify | 所有 mode 使用 policy、候选自测覆盖全部 mode | +35/-25 |
| .opencode/opencode.jsonc | modify | Guard-Change ask | +1 |
| .opencode/plugins/guard.ts | modify | 轻量反馈、保护路径提示 | +5/-3 |
| script/guard/README.md | modify | 规则边界、存量策略、各模式、确认/重启、验证限制 | 文档 |
| docs/plans/guard-defensive-hard-gates.md | add | 唯一计划、证据和审计 | 文档 |

允许以内聚拆分调整测试在上述测试文件间的分布；当前相对固定基线计划22个非文档文件，低于32。所有手写调整使用既有文件；按第36节连同计划合为一个提交。baseline属于受控配置删除，单列其数据缩减，不能拿其删除额度掩盖生产TS增长。

## 16. TDD Behavior Slices

正式 seam 为 check CLI JSON/exit、TS 项目分析输出、Gate CLI、workflow 实际 shell。按用户已委托的 workflow 在批准计划中确定 seam。

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 同文件旧违规换新违规必须失败，含历史注释/类型禁用注释替换；stock/格式变化通过 | CLI 实测错误通过，注释规则同样按文件计数 | 精确命中和双快照 multiset | 副作用范围与旧存量 |
| 2 | A 函数减少不能抵消 B 增加 | shape 只有 file sum | function metric | 正常拆分仍允许 |
| 3 | 类型重复校验失败、合法索引/联合通过 | 只检查 nullable | D1 | shadow/const/assertion 语义 |
| 4 | unknown 下游校验、新增默认值失败 | 当前无规则 | D2/D8 | 外部 owner 与业务状态判断 |
| 5 | 重复 return guard、内部 formatter 回读失败 | 当前无规则 | 窄版 D3/D4 | 可变状态、外部输入解析 |
| 6 | alias/转发恢复返回成功失败 | Fx 识别为零 | syntax fallback | fail/rethrow/诊断保留 |
| 7 | 选中文件的新违规阻断，未选consumer不进入结果；实际单文件feedback不扩大范围 | 保留固定基线局部合同，撤回中间闭包 | 选区先于读取/图；HEAD batch | index/worktree隔离与本地转发识别 |
| 7a | 完整包长文件列表仍报告末尾文件的违规 | Windows argv 实际 ENAMETOOLONG，原 CLI 没有 stdin 入口 | JSON stdin 一次传输、一份 Program | 不按文件分批重复类型计算 |
| 8 | 非PR候选放宽不能放行；本地门禁提交缺声明失败，历史/prompt/skill无需声明 | 固定基线无可信非PR与声明 | 一次可信检查+C2、候选检查；窄声明 | 规模授权独立、失败传播 |
| 9 | 全量 inventory 可重复、当前仅 Guard 改动通过 | 新政策初始上线 | stock 双扫描 + 完整回归 | 不改业务 |

只保留能检出固定 baseline 缺陷或保护既有接口的断言；不留仅针对中间错误设计的测试。
沿用已有测试覆盖合法错误分派与yield失败；先用临时/内存样本复现中间误报，避免保留只为中间错误设计搭建的新测试体系。
替换unneeded-guards基线初始化断言为架构持久化，替换closure和历史trailer断言为用户要求的合同。
同函数日志编辑、跨文件移动/复制、min(candidate,trusted)从check CLI验证；整合现有fixture，不新增测试框架或时间上限断言。
现有两文件依赖环用例改从changed-since发布入口验证：未改a->b、只改b->a仍必须命中B10；不以完整扫描替代发布入口覆盖。
扩展原Guard选测测试，使用非默认预算验证包脚本参数进入实际命令，避免硬编码30000。workflow已有真实shell断言保持，用普通PATH复现失败并修复；真实Gate运行验证七个自测文件、契约和泄漏检查，不能用设置GUARD_*或临时PATH代替。

## 17. Comments

仅在 snapshot host 的 node_modules 与 workspace realpath、下标类型保证不足、局部重复条件的副作用终止处写必要中文注释。其余用命名和测试；不写任务历史。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun D:/Temp/opencode/guard-defensive-probe.ts` | script/guard | 已运行，原始漏检 loop；实施后重跑 |
| `bun D:/Temp/opencode/guard-types-probe.ts` | script/guard | 已运行，primitive/array/predicate/index TypeChecker 事实 |
| `bun D:/Temp/opencode/guard-inventory-profile.ts --binding` | script/guard | 已运行，20 次 ambient 发现对照；实施后复核 |
| `bun D:/Temp/opencode/guard-inventory-profile.ts --types` | script/guard | 已运行，420 文件 argv 抛 ENAMETOOLONG；最终 stdin 测试覆盖相同列表量级 |
| `bun test ./test/guard.test.ts` | script/guard | 基线 33 pass、3 timeout；5 秒后派生错误不能作为产品错误 |
| `bun test ./test/guard.test.ts --test-name-pattern '只有一个导入方的小新文件' --timeout 30000` | script/guard | 诊断实验 1 pass，13.96 秒；未更改任何仓库文件 |
| `bun typecheck` | script/guard | 基线通过；实施后必须通过 |
| `bun run test --test-name-pattern <当前切片>` | script/guard | 每轮 red/green，选用脚本的统一预算 |
| `bun run test` | script/guard | 全部规则/架构/选择/执行/工作流回归 |
| `bun check.ts ../.. --commit 2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc --inventory --json <临时路径>` | script/guard | 新规则上线前全量 stock 命中与抽样；inventory 不作为 release |
| `bun check.ts ../.. --changed-since 2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc --json <临时路径>` | script/guard | 最终实际任务变更，新增规则的 stock 继承 |
| `git diff --check`、status、diff、cached、log | repo root | 内容、文件数、无关修改隔离、提交前检查 |
| `bun check.ts ../.. --files packages/opencode/src/session/prompt.ts --syntax-only --json D:/Temp/opencode/guard-review-prompt-after.json --quiet` | script/guard | 与220.24秒/499文件对照；受检数应为1 |
| 同命令替换文件为packages/tui/src/util/collapse-tool-output.ts | script/guard | 与53.57秒/38文件对照；受检数应为1 |
| `bunx --no-install prettier --check <本任务代码/配置文件>` | repo root | 仓库120列标准格式，无手工JSON/YAML折行 |
| `bun test ./test/guard.test.ts --test-name-pattern '保护路径提交'` | script/guard | 已复现裸选测5000ms超时；生产修复落在选测命令而非改变Bun全局默认 |
| `bun run test --test-name-pattern 'Guard 改动选择'` | script/guard | 选测计划必须继承包脚本参数，red/green |
| `bun run test --test-name-pattern '固定 policy|工作流汇总|规则检查复用'` | script/guard | 不覆盖PATH，实际workflow执行与失败传播 |
| `bun script/guard/gate.ts stop --files script/guard/affected.ts,script/guard/test/selection.test.ts,script/guard/test/workflow.test.ts` | repo root | 原生启动环境下真实Gate执行七个自测文件，不绕过泄漏preload或契约 |

测试不从 repo root 启动，不运行 tsc。生产业务不变，无 SDK/codegen 生成需求。无需执行产品全量测试；受影响的工程工具测试、包类型检查和真实 workflow shell 是本任务验收路径。远端 Actions 运行在本次不推送授权下记作未执行。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 3 code/test + 1 plan | semantic、identity、semantic tests；plan纳入同一提交 |
| Files modified | 19 code/config/test + README | 复用lib/graph/affected并清理baseline |
| Files deleted | policy.ts仅在中间版本存在 | 不删除业务或未知文件 |
| Non-document/generated | 22 / 32 | tests/config计数 |
| Production/tool lines | 净增上限950，死baseline数据删除单列 | 有界规则与比较；不写通用引擎 |
| Test lines | 净增上限650 | 合并现有fixture、真实CLI/TS/workflow seam |
| Generated lines | 0 | 不生成新基线，不引入迁移工具 |

最新第10项要求优先：遵循已有Prettier printWidth=120，撤回为满足平均行长而作的人工折行，不通过空行/重排无关内容凑指标。
此前§25的1.1统计归档保留，遇标准格式冲突以用户本轮明确修正为准；不新增平均行长门禁。

## 20. Real Risks and Open Decisions

- 类型 Program 需要真实依赖与 tsconfig；按包子进程和 snapshot host 限定内存和来源，记录全量耗时。类型未知保持明确覆盖边界，不自动降级为文本猜测。
- 同违规变量改名仍产生新token身份；同身份在受检集合内搬移允许。fallback/swallow只按函数路径和序号比较，按用户要求放弃正文文本敏感性。
- D2 是架构政策，会要求未来业务新增原始输入处理移到真实 boundary 或经既有审批策略确认；本次不改存量业务。
- 现有一组 Windows Git/CLI 用例超过默认 5 秒；包级统一 30 秒已经通过隔离实验，最终仍要跑全部断言。
- 第36节覆盖原A/B/C分拆交付。将三个尚未推送的本任务提交soft reset到2c5ff8b1a6，保留index与工作区，将全部已审实现、R6修复和计划合并提交；其他会话的core/opencode归档改动保持原样。
- 父提交的旧C2要求counts含unneeded-guards字段，因此只保留空对象作为既有格式初始化标记。162条旧记录仍全部删除，全部2897条失效记录不恢复；空对象提供零允许额度。当前检查器和--write-baseline无需新增逻辑，后者仍只输出架构数据。正常hooks验证旧policy和候选policy；不使用候选规则替代可信检查。
- 旧分拆补丁属于历史产物，最终交付以单提交为准；本次不推送、不跳过hooks、不修改审批策略。

### Open Decisions Requiring the User

无。远端范围和保留 Auto 审批均已确认；工程实现由主 agent 自行执行，Task 只审计；不再发起 question。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| GitHub 分支强制 guard-required | API rulesets=[]、保护 404；用户选只改仓库 | 远端不阻止直接 push | planning |
| Grep/Read/Goal/Token/Task/TUI 存量重构 | 用户材料和本轮源码实例 | 存量允许 | planning |
| 跨进程 formatter、任意重复计算/状态多副本 | 类型/AST 无法证明需求语义 | 未作普遍禁止 | planning |

### Rejected Speculation

任意数组操作非空推导、通用纯函数列表、靠布尔数量判断状态冗余、全部注释有害、任意 catch 都应删除、将模型版本本身作为违规依据，均不进入实现。

## 21. Audit Contract

审计遵循 policy，对原始需求和固定 baseline 到当前 revision 完整检查；只读审计员自行加载审计 skill。Primary handoff 只含原始需求、plan 路径、repository root、mode（实现审计另含文件与 diff）；最多方案 6 轮、实现 3 轮。没有 exact revision 的 No blocking findings / APPROVE 就不实施；没有实现批准和验证就不提交。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 全部 | 初稿 | 固定 baseline 的完整任务 |
| R2 | 1、3、7、9、10、16、20、22 | B-01：用户明确保留 Auto 审批，INV-05 改为既有审批策略并删除人工专属声明；B-02：内容类命中保留被检测的注释文本，加替换回归 | 无新增文件/状态；修正 identity 的内容模式，更新审批验收合同 |
| R3 | 4、10、14、15、16、18、22 | 全量试跑的实测执行前提：修复 Windows 文件列表运输和无用 ambient 发现；NB-01 已补定义原文，workflow 仍摘要归档；NB-02 已更正；Guard 选测预算保留 Follow-up | 无新增文件/持久状态；新增 stdin 输入形式，单源绑定显式 types=[]；既有 R2 实施内容全部保留 |
| R4 | 1、2、4至20、22、27 | 用户12项实测反馈：恢复局部范围、修正catch/yield、窄化声明、稳定身份、合并基线检查与纯删除死数据、标准格式和拆分交付 | 删除closure、空owner表、policy模块、历史trailer、AST死pattern；复用lib/graph；保留有效原始硬规则 |
| R5 | 10、15、16、22、28 | B-03：将语义选区与架构图范围区分，保留push/CI已有完整B10图；现有成环断言改走发布入口 | 无新增文件、概念或算法；局部路径提速和删除语义反向闭包保持 |
| R6 | 2、4、7至20、22、32 | 用户实际Gate故障：此前30秒包脚本未接到选测，手动PATH掩盖Windows Shell差异 | 预算Follow-up纳入INV-11；增加affected/selection修改，复用原解析和Git安装；不加预算、配置或重试 |
| R6交付调整 | 7、15、19、20、22、34、36及README | 用户明确要求单提交；保留旧C2需要的空初始化标记，删除全部旧允许记录 | 不改生产/测试源码、规则或预算；实际兼容字段零允许额度 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02 | 无 | BLOCK | ses_dccbec256ffe3edZN4t2Cl6Hyw |
| 2 | R2 | yes | No blocking findings | NB-01、NB-02；选测预算 Follow-up | APPROVE | ses_dccb6ac3effeYGmZ730Ag0g2EW |
| 3 | R3 | yes | No blocking findings | NB-01、NB-03；既有 Follow-up | APPROVE | ses_dccb6ac3effeYGmZ730Ag0g2EW |
| 4 | R4 | yes | B-03 | 无；既有Follow-up | BLOCK | ses_dc87a14fcffeTWDuc5yUhTArBs |
| 5 | R5 | yes | No blocking findings | 无；既有Follow-up | APPROVE | ses_dc87a14fcffeTWDuc5yUhTArBs |
| 6 | R6 | yes | No blocking findings | 无新增 | APPROVE | ses_dc6297c1cffeVkLLH1n0TP7m45 |

### Round 1 Verbatim Verdict

## Blocking findings

### B-01 `ask` 规则无法保证规则变更经过人工确认

- **Violated invariant:** INV-05：受保护规则变更必须同时具有 `Guard-Change` 理由和人工权限确认。
- **Evidence class:** reachable
- **Producer and execution path:** Agent 执行带 `Guard-Change` 的 `git commit` → Bash 权限检查 → 命中新配置的 `ask` → Auto 会话将其提升为 `auto` → reviewer 可以返回 `allow` → commit-msg 检查 trailer 后允许提交。整个路径可以不产生人工确认。
- **Source evidence:** `packages/core/src/tool/bash.ts:275` 将命令提交给权限模块；`packages/core/src/permission.ts:199` 将 Auto 上下文中的 `ask` 提升为 `auto`，`:233` 才根据 `approvals_reviewer === "user"` 停用 reviewer；`packages/core/src/permission/auto.ts:121` 接受有效的 reviewer 放行结果。`script/guard/README.md:109` 也明确记载这一行为。
- **Canonical-plan evidence:** §7 INV-05，`docs/plans/guard-defensive-hard-gates.md:130`；§10.3，`:199–201`；文件计划只增加一条 `ask`，`:276`。
- **Responsibility owner:** 仓库配置与宿主权限确认接口。trailer 检查只负责确认理由存在。
- **Concrete behavioral consequence:** Agent 可以经自动 reviewer 提交规则放宽；下一次提交将该版本作为 HEAD policy 使用。计划声称解决的“候选规则下一提交自行放宽”仍然可达，而且不需要关闭 hook、重写启动参数或控制恶意宿主。
- **Pre-R1 baseline behavior on the same path:** 既有 `Guard-Allow-Large` 的 `ask` 同样会进入 Auto reviewer；基线没有 `Guard-Change` 专属人工门禁。新增字符串匹配沿用了该行为，无法提供计划新增的人工保证。
- **Round basis (later rounds):** 首轮，全范围审计。
- **Minimal correction direction:** 在仓库内现有权限配置接口落实真实的人工确认条件，并通过 Auto 模式的实际权限路径验证；保持业务权限实现不变。

### B-02 统一删除注释会丢失注释规则自身的违规身份

- **Violated invariant:** INV-02：删除旧违规不能抵消新增违规；同时保持既有 `history-comment` 硬规则。
- **Evidence class:** reachable
- **Producer and execution path:** 同一源文件删除旧历史注释、添加内容不同的新历史注释 → `history-comment` 正则命中 → §10.1 将命中范围统一转成去除注释的 AST token → 两个命中得到相同的空内容身份 → multiset 数量相等 → 新违规继承存量额度。
- **Source evidence:** `script/guard/rules.ts:275–279` 的规则直接检测注释内容；`script/guard/check.ts:502–520` 将正则命中送入比较；`:273–288` 是现有计数互抵位置。真实存量见 `packages/core/src/session/goal-progress.ts:12` 和 `script/guard/baseline.json:1449`；现有测试只覆盖新增注释，见 `script/guard/test/guard.test.ts:112–115`。
- **Canonical-plan evidence:** §10.1，`docs/plans/guard-defensive-hard-gates.md:169` 明确让 syntax、regex、shape 共用“移除空白、注释、位置”的 token identity；§2 `:55` 保留 `history-comment`；§7 `:127` 禁止删除与新增互抵。
- **Responsibility owner:** 命中生产者及 `identity.ts` 的规范化接口。
- **Concrete behavioral consequence:** 例如将一个已有 `// #517 …` 换成内容不同的 `// #518 …`，按当前规格两者都被规范化为空，新增历史注释仍获放行。身份机制在这条实际存在的规则上退回了文件计数语义。
- **Pre-R1 baseline behavior on the same path:** 基线按文件计数，等量替换本就通过；这是本计划承诺修复的互抵问题，当前身份定义仍保留该缺口。
- **Round basis (later rounds):** 首轮，全范围审计。
- **Minimal correction direction:** 让统一身份接口保留各规则判定所依赖的内容，仅删除该规则无关的格式信息，并增加旧注释换新注释的 CLI 回归断言。

## Non-blocking findings

无独立的非阻塞发现。

## Follow-up

维持计划已列出的任务边界：

- 远端分支保护由用户明确排除，本轮不要求修改。
- Grep、Read、Goal、Token、Task、TUI 的存量业务重构继续独立处理。
- 跨进程 formatter、任意重复计算和多份领域状态的普遍识别继续作为后续研究，不追加到本轮 invariant。

## Rejected speculation

以下事项不作为 blocker：

- 假设本机用户任意关闭 hook、替换启动参数或伪造整个执行宿主。
- 要求证明任意函数纯度、任意数组操作保持非空或跨进程字符串来源。
- 未经测量便认定双快照、完整 TypeScript Program 必然过慢。
- 因为触碰 Guard 文件，就要求修复其中所有既有 fallback、风格问题或其他存量缺陷。

B-01 使用的是仓库现有 Auto 权限正常路径，不依赖上述恶意宿主假设。

## Requirement and traceability coverage

本轮覆盖了 **R1 全部章节、20 个计划路径及其直接生产者和消费者**。已核对固定基线为 `2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`；相关 Guard、插件、配置、workflow、hook 的受跟踪源码相对该基线没有实施改动。

| 要求／不变量 | 审计结果 |
|---|---|
| 泛化识别并硬阻断防御性模式 | 已追踪 syntax、shape、类型子进程、规则表及退出码；D1/D2/D3/D4/D5/D8 有明确计划与测试映射 |
| 身份比较、函数间不得互抵 | 函数 metric 和 multiset 方向对应现有信息丢失点；注释类身份存在 B-02 |
| 保留存量，不修改业务代码 | 双快照继承与限定文件清单符合范围 |
| staged／commit 快照及未修改消费者 | 已核对快照导出、依赖图、TS host 与现有快照测试；计划包含反向消费者扩展 |
| 可信 policy、规则变更确认 | CI 三种 mode 和本地 Gate 均有映射；人工确认保证存在 B-01 |
| 保留 C2、forwarder、依赖与失败传播 | 已检查对应实现和测试，计划明确保留 |
| 非文档、非生成文件不超过 32 个 | 计划为 18 个，符合限制 |
| 独立审计、验证后提交 | 当前 `audit-required / R1 / Implementation allowed: no` 一致 |

**验证记录：**本轮执行了只读 `git status`、`git log`、`git diff`，并直接读取两份临时 probe 的源码。Bun 测试及 probe 未独立重跑；计划中的通过数和耗时仍属于待复核记录。本轮两项 blocker 均由当前源码路径与计划规定直接证明。

## Primary-path and fallback verdict

计划总体沿正确 owner 修复：

- 在命中生产处保留身份，替换下游文件计数互抵。
- 在现有类型分析路径扩展规则，删除 `defensive-check` 前置筛选。
- 复用绑定来源分析，替换 Effect fallback 的文本名称判断。
- 固定 policy 来源，再检查 candidate，维持检查失败。

已审查 staged、files、changed-since、commit、完整扫描、inventory、baseline 写入，以及 Gate 的 commit／stop／push 和 CI 的 PR／push／preflight 路径。未发现计划引入失败后切换另一实现求成功的 fallback。库存继承属于显式比较契约；inventory 和编辑反馈被限定为非发布诊断。

代码质量在本轮按计划层面审查：文件职责集中于 Guard/Gate，没有新增运行时依赖或业务改动。实际代码质量、诊断决策占比和验证结果留待实现 diff 审计。

## Release verdict

**BLOCK — `docs/plans/guard-defensive-hard-gates.md`，Revision R1。**

B-01、B-02 未解决，当前 revision 不获实施授权。修订应继续沿现有权限配置和统一身份接口处理，无需扩展业务代码或增加平行门禁体系；修订后须再次进行全范围方案审计。

### Round 2 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 原始需求归档仍有缺项

`docs/plans/guard-defensive-hard-gates.md:23–39` 未逐字收录用户关于“过分防御性逻辑”的完整定义及“不要检查系统漏洞”的范围说明；workflow 原文也主要以摘要保存。

当前设计、非目标和文件清单仍覆盖这些要求，本轮依据 handoff 中的完整原文审计，未发现因此缩小实施范围。这属于原文归档更正，不要求新增设计、文件或不变量。

### NB-02 一处审批措辞仍沿用人工专属表述

`docs/plans/guard-defensive-hard-gates.md:349` 的“经人批准登记”与当前 §1、§10.3 保留既有 ask／Auto 策略的规定不一致。

当前可执行合同由 `:51–57`、`:210–212` 明确界定，且文件计划没有修改权限业务实现。这处文字应统一为“经既有审批策略确认”。

## Follow-up

- **Guard 选测仍使用固定测试命令。** `script/guard/affected.ts:94–105` 为 Guard 构造的命令是 `["bun", "test"]`；`script/guard/gate.ts:269–275` 直接执行该命令。因此，计划 `:218` 修改包脚本后，候选自测的 `bun run test` 会获得新预算，现有选测路径不会自动继承。该路径在固定基线中已经如此，本轮未证明新增回归，故按后续事项记录；“选测继续读取包脚本”的表述应据此校准，不增加本任务不变量。
- 远端分支保护、存量业务重构，以及任意重复计算、跨进程格式化往返和多份领域状态的通用识别，继续保持计划既定范围。

## Rejected speculation

以下事项不作为阻塞依据：

- 假设本机用户任意替换 hook、启动参数或整个执行宿主。
- 要求静态分析证明任意函数纯度、数组操作非空性或跨进程字符串来源。
- 未经测量便认定双快照、完整 TypeScript Program 必然超出运行预算。
- 因本次触碰 Guard 文件而要求清理其中所有既有 fallback、风格问题或权限业务缺陷。

## Requirement and traceability coverage

本轮按第二轮全范围审计执行，覆盖 **R2 全部章节、20 个计划路径及其直接生产者和消费者**。固定基线确认为：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

已检查的 Guard、配置、插件、workflow 和 hook 受跟踪源码相对该基线没有实施改动。计划目前仍为 `audit-required / R2 / Implementation allowed: no`。

| 要求／不变量 | 审计结果 |
|---|---|
| 泛化识别并硬阻断过度防御模式 | D1/D2/D3/D4/D5/D8 有明确适用边界、owner、正负控制和测试映射；保留合法收窄、索引访问及真实边界处理 |
| 禁止删除旧违规抵消新增违规 | 命中身份在生产处保留；multiset 与逐函数 excess 对应当前信息丢失点，见 `script/guard/check.ts:144–146`、`:273–288`、`script/guard/shape.ts:93–100` |
| 存量继承，不修改业务代码 | 双快照比较与文件清单符合要求；没有要求清理 Grep、Read、Goal、Token 等业务存量 |
| 快照一致及未修改消费者覆盖 | 已核对 Git 快照、依赖图、类型 host 和现有快照测试；计划包含 base／candidate 反向消费者闭包 |
| 可信 policy 与规则变更审批 | PR／push／preflight 和本地 Gate 均有映射；Auto、precheck、reviewer 保持基线策略 |
| 保留既有门禁与失败传播 | C2、forwarder、依赖边界、规模检查及 workflow 汇总均有保留决策和回归路径 |
| 文件限制与完整 workflow | 18 个非文档、非生成文件，低于 32；实施审计、验证及提交仍保留为后续必需阶段 |

**前轮发现复核：**

- **B-01 已解除。** 初始 handoff 明确包含用户“保留 Auto 审批”“基线怎样就怎样”的指令。R2 将合同改为既有审批策略，与 `packages/core/src/permission.ts:196–200`、`:233–267` 和 `packages/core/src/permission/auto.ts:69–80`、`:121–134` 的真实路径一致。
- **B-02 已解决。** R2 在计划 `:180` 明确保留内容类违规的完整注释文本，并在 `:300` 增加旧注释换新注释的回归。当前 `history-comment` 确实直接检测注释内容，见 `script/guard/rules.ts:275–279`；该断言能检出固定基线的文件计数互抵问题。

R2 的修订集中于审批合同和内容型身份，没有增加平行实现、额外状态或文件。

**验证边界：**本轮执行了只读 Git 核对，并直接读取源码、测试及两份 probe。Bun 测试、probe 和耗时记录未独立重跑；计划中的运行结果不计为本轮实测。实现阶段仍须完成既定 red-green、全量 Guard 测试、类型检查和 inventory 验收。

## Primary-path and fallback verdict

计划沿现有 owner 修复第一处分歧：

1. 在 scanner 产生命中时保留身份，替换下游文件计数互抵。
2. 扩展现有类型分析，删除 `defensive-check` 数量代理及前置筛选。
3. 复用绑定来源分析，替换 Effect fallback 的文本名称判断。
4. 固定 policy 来源，要求可信检查与候选验证同时通过。

已审查 staged、files、changed-since、commit、完整扫描、inventory、baseline 写入，以及 Gate commit／stop／push 和 CI 三种 mode。存量继承属于显式比较合同；inventory 和编辑反馈限定为诊断。未发现新增的失败后备用成功路径。

**计划层面的代码质量结论：通过。** 新模块分别承担语义分析、命中身份和 policy 生命周期，职责有证据支持；没有新增运行时依赖或业务改动。实际代码风格、诊断决策占比与验证结果由实现 diff 审计确认。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R2。**

本次批准仅适用于当前 R2。记录本轮原样 verdict 后，可设置：

```text
Status: approved
Revision: R2
Approved revision: R2
Implementation allowed: yes
```

最终目标仍为 `verified-implementation-and-commit`；实施、验证、独立实现审计和提交继续按完整 workflow 执行。

### Round 3 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 workflow 原文归档尚未补齐

用户对过度防御逻辑的完整定义已补入 `docs/plans/guard-defensive-hard-gates.md:29`；workflow 要求在 `:39` 仍以摘要保存。因此，前轮 NB-01 属于部分完成，`:395` 的“记录更正已完成”表述过满。

当前设计、范围和终态仍覆盖完整要求，维持记录性非阻塞分类。

### NB-03 实现审计占位行仍指向 R2

`docs/plans/guard-defensive-hard-gates.md:611` 的待审 revision 仍为 R2，当前计划已是 R3。该行尚无批准或完成声明，属于待同步的记录项。

前轮 **NB-02 已解决**：`:365` 已统一为“经既有审批策略确认”。

## Follow-up

维持前轮分类：

- Guard 选测仍由 `script/guard/affected.ts:94–105` 固定构造 `bun test`，不会继承包脚本的新 timeout。R3 已在计划 `:223`、`:379` 如实记录，未为此扩大设计。
- 远端分支保护、存量业务重构、任意重复计算及跨进程格式化往返的通用识别继续保持范围外。

## Rejected speculation

以下事项不构成阻塞：

- 为内部生成的 stdin 文件列表增加额外配置、分批执行、临时文件或多套解析恢复路径。
- 将 `types: []` 推广到完整 semantic Program。R3 明确限定于单源 syntax Program，完整类型分析继续使用真实 tsconfig。
- 因本机 tar 环境差异增加快照实现 fallback。R3 只记录验证进程的工具环境前提。
- 未经实际结果证明便要求进一步增加缓存、并发调度或通用性能框架。

## Requirement and traceability coverage

本轮按第三轮全范围审计执行，覆盖原始完整需求、R3 全文、全部计划路径，以及相对固定基线的现有任务代码差异。固定 HEAD 仍为：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

当前保留的任务代码为 **8 个受跟踪修改文件、3 个新增文件**，均落在计划清单内；目标清单仍为 **18 个非文档、非生成文件**。

| 范围 | 审计结论 |
|---|---|
| D1/D2/D3/D4/D5/D8 硬规则及合法输入边界 | R2 的完整设计和正负控制保留 |
| occurrence 身份、逐函数指标、存量继承 | 根因、owner、比较合同和回归映射保留；注释内容身份修复未撤回 |
| 快照一致、反向消费者覆盖 | 原有 Git／依赖图／类型 host 路径保留，R3 修改集中于输入运输 |
| 可信 policy、Guard-Change、Auto 审批 | 原有设计保留，未增加人工专属保证或权限业务修改 |
| C2、forwarder、依赖、规模与失败传播 | 保留决策和验证路径完整 |
| 完整 workflow 与提交终态 | 仍要求实施验证、独立实现审计和提交；没有缩小终态 |

**R3 Revision Delta 复核：**

1. **JSON stdin 文件列表有明确调用者和 owner。** 当前 `script/guard/check.ts:452–464` 将整包路径展开进 argv，`script/guard/unneeded-guards.ts:9` 消费该列表。R3 在计划 `:189` 固定改为内部 stdin 运输，并让既有逐文件 CLI 共用同一 Program。计划 `:320` 的长列表测试覆盖末尾文件发现，未引入按文件重复建 Program 的补偿机制。
2. **关闭单源 Program 的 ambient 发现有源码依据。** `script/guard/syntax.ts:18–43` 已使用 noResolve／noLib，并只向 host 暴露当前 source。TypeScript 仍独立执行自动类型发现，见 `node_modules/typescript/lib/typescript.js:126086`；显式 `types: []` 会在 `:44312–44315` 直接返回空集合，避开目录枚举。该修改清除未消费的发现工作，保持完整 semantic Program 的类型来源。
3. **设计增长保持局部。** 新增内容是一个输入形式和一个既有 Program 选项，没有增加文件、持久状态、批处理框架或备用成功算法。前轮非阻塞发现没有推动额外生产设计。

**验证边界：**本轮执行了只读 Git 核对，并读取当前源码、测试、profile 脚本及 TypeScript 实现。Bun 实验和耗时未独立重跑；计划中的性能数值仍为待执行验证复核的记录。

## Primary-path and fallback verdict

R3 延续同一主路径：

```text
固定 policy 与 base/candidate
→ 同一分析器扫描
→ occurrence／逐函数差分
→ 新增违规或执行异常保持失败
→ Gate／CI 汇总
```

stdin 与逐文件参数是进入同一分析器的显式输入接口；没有失败后切换运输方式的 fallback。`types: []` 直接消除单源绑定路径中的无用工作，没有关闭语义规则。

**计划层面的代码质量结论：通过。** 两项新增概念均放在已有 owner，具备直接调用链依据。当前中间实现及尚未落地的 policy／Gate／workflow 工作仍须完成，并接受独立实现审计；本轮不授予现有 diff 的实现放行。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R3。**

批准仅适用于当前 R3。原样记录本轮 verdict 后，可设置：

```text
Status: approved
Revision: R3
Approved revision: R3
Implementation allowed: yes
```

最终目标继续保持 `verified-implementation-and-commit`。

## 23. R3 Implementation Evidence（历史）

R3 的完整实施证据已提交于 `08b3751200:docs/plans/guard-defensive-hard-gates.md` 第23节。
当前合同保留全部仍适用的设计；当前修订的验证证据另列。

## 24. R3 Implementation Audit Record（历史）

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01、B-02 | NB-01；既有 Follow-up | BLOCK | ses_dcc5ec4d6ffeg2xlZKFMU9bFFV |
| 2 | R3 | yes | No blocking findings | 无新增；NB-01 已解决；既有 Follow-up | APPROVE | ses_dcc5ec4d6ffeg2xlZKFMU9bFFV |

R3 各轮完整 finding、分类、返工与原样 verdict 见同一提交第24节；第三轮记录仍在第26节。

## 25. R3 行长、规模与重新提交补充（历史）

### 后续用户原文

> 你今天的文件修改，为什么新建了好几个文件？这都是必要的吗？因为我发现你新建了三个 TS 文件，这是干什么的？同时我对你有一个要求：你在代码中修改的每一个文件都应该满足你的新增行平均长度必须小于等于原整个文件的平均行长度乘上 1.1 倍。注意包含空行。如果是新增文件，那就需要按照你所有修改的文件，或者说修改的生产代码文件，或者说修改的代码文件来进行给出。就比如说你修改的是，你新增了一个测试文件，那你就应该按照你所有修改过的测试文件的旧的平均行长。你如果新增了一个生产文件，那你就应该按照新增，按照这个所有的你修改过的生产文件来计算。

> 按理来讲是这样的，你刚刚提交的东西如果是有问题的话，那你应该把之前的东西撤回来再重新去提交。

> 同时仍然需要满足行数上限。

> 现在可以继续。

### 统计合同与修改范围

仍使用固定基线 `2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`，覆盖原任务全部 20 个文件。
已有文件以 Git 新增行平均长度比较旧全文平均长度；新增文件使用同类已修改旧文件的总字符数除以总行数。
字符数按 Unicode code point 计算，含缩进；空行计一行、长度为零，换行符不计字符。
文件末尾终止换行不额外生成空行。生产 TS、测试、配置和文档分别归类。
新增生产文件基准为 `80194 / 2132 = 37.614446529`，上限 `41.375891182`。
新增测试文件基准为 `51493 / 1213 = 42.450948063`，上限 `46.696042869`。

本次将第 19 节估算上沿作为提交预算：生产/工具（含配置）净增最多 950 行，测试最多 650 行。
非文档、非生成文件最多 32 个；既有 Gate 的规模规则继续执行。
R3 的生产行为、接口、文件范围和比较主路径保持原样，调整已有改动区域的排版。
三个新增生产模块的职责与必要性见第 9、14、15 节；`policy.ts` 只有 Gate 一个调用方，独立成文件是可选拆分。

### 超时对照与测试隔离

最初的全量复跑为 139 pass、1 timeout；小模块用例在原 30 秒预算下单独运行也超时。
从 `5f1ec147ef` 导出的排版前快照复现同样超时，完成四个断言后达到 30 秒。
该用例在三个独立 Git fixture 中执行七次 Guard，分别覆盖导入方数量、入口转出和目录登记。
将三个独立场景拆成三条测试，保留输入、五个断言、真实 CLI 调用及原 30 秒预算。
隔离后的三条测试为 3 pass、0 fail、5 assertions，20.75 秒。

### 当前验证

| 检查 | 结果 |
| --- | --- |
| 生产/工具净增 | 876 / 950 行 |
| 测试净增 | 579 / 650 行 |
| 非文档、非生成文件 | 18 / 32 个 |
| 新增行平均长度 | 20 / 20 个文件通过 |
| 生产 TS 结构、JSON 值、工作流命令 | 与排版前等价 |
| `bun run test`，`script/guard` | 两次均为 142 pass、0 fail、515 assertions，298.13 / 236.15 秒 |
| `bun typecheck`，`script/guard` | exit 0 |

最新原始输出：

- `D:/Temp/opencode/guard-defensive-tests-replacement.log`
- `D:/Temp/opencode/guard-defensive-typecheck-replacement.log`

重新执行完整实现审计后，用 soft reset 撤回 `5f1ec147ef`，保留 index 和工作区。
随后仅提交本任务路径，保留其他暂存及未暂存内容，执行全部提交 hook。

## 26. R3 第三轮实现审计原文（历史）

### 证据补齐前

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-02 计划中的实现统计和章节引用需要同步

- `docs/plans/guard-defensive-hard-gates.md:799` 仍记载排版前的新文件行数；当前 `policy.ts`、`semantic.ts`、`test/semantic.test.ts` 分别为 **27、448、237 行**。
- `docs/plans/guard-defensive-hard-gates.md:1129` 将三个模块的职责指向 §17；对应说明实际位于 §9、§14、§15。

这些属于记录更正，当前实际差异仍满足文件数、净增行数和平均行长约束。

## Follow-up

维持既有范围：

该次补证前的重复静态审计细节归档于 `c43cf14332:docs/plans/guard-defensive-hard-gates.md` 第26节。
发现分类及后续补证批准原文保留在本节，当前有效实施证据见第30节。

## Release verdict

**BLOCK — 当前版本的必需验证证据尚未闭合。**

本轮静态审计未发现需要返工的阻塞缺陷。请补充排版及测试拆分后 `bun run test` 和 `bun typecheck` 的原始工具输出路径；补齐后继续本轮核验，无需为此修改设计或新增不变量。

当前不能记录为完整实现批准，也不能据此进入撤回旧提交并重新提交的阶段。

### 补充核验后的最终原文

## Blocking findings

No blocking findings.

## Non-blocking findings

无未解决的非阻塞发现。

前次 **NB-02 已解决**：

- 新文件行数已同步，见 `docs/plans/guard-defensive-hard-gates.md:799–800`。
- 模块职责引用已更正为 §9、§14、§15，见 `docs/plans/guard-defensive-hard-gates.md:1130`。
- 前次完整 verdict 已保留在 §26，并标记为“证据补齐前”。

## Follow-up

维持既有分类：

- Guard 选测仍使用固定 `bun test`，不继承包脚本的 30 秒预算；固定基线已有此行为。
- 远端 Actions 尚未运行，分支保护不在本任务授权范围。
- 配置与插件调整需要重启 OpenCode 后应用。
- 存量业务重构、任意重复计算、多份领域状态和跨进程文本来源的通用识别继续独立处理。

## Rejected speculation

以下事项继续不作为阻塞依据：

- 要求 Auto 审批提供人工专属保证。
- 假设执行宿主任意替换 hook、环境或启动参数。
- 要求静态分析证明任意函数纯度、数组长度传播或跨进程字符串来源。
- 仅凭本地扫描耗时断言远端 CI 必然超时。
- 因文件被修改而要求清理其中全部历史问题。

## Requirement and traceability coverage

本次完成**第三轮全范围实现审计及其补充核验**。范围保持为原始需求、R3、§25 后续约束，以及相对固定基线的全部任务差异：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

重新读取完整任务 diff 后确认：**除 canonical plan 的记录更新外，其余 19 个任务文件与本轮先前审查版本一致**。

### 前轮阻塞项

| Finding | 最终复核结果 |
|---|---|
| B-01 条件表达式中的成功恢复漏检 | 已解决。`script/guard/syntax.ts:283–287` 分析两条返回分支；`script/guard/test/architecture.test.ts:78–94` 保留混合成功／失败和全失败控制。 |
| B-02 一般重复条件分支漏检 | 已解决。`script/guard/semantic.ts:35–47` 分离重复条件报告与退出事实建立；`script/guard/test/semantic.test.ts:198–215` 覆盖普通分支、第三次重判和 else。 |

### 完整需求与后续约束

| 要求 | 审计结果 |
|---|---|
| D1/D2/D3/D4/D5/D8 硬规则 | 分析路径、error 等级、合法边界及正负测试对应 |
| 违规身份、出现重数、逐函数额度 | 生产者保留身份，双快照比较；替换、复制、函数间互抵有回归 |
| 存量继承，不修改业务代码 | 任务差异限定于 Guard/Gate、配置、工作流、测试和文档 |
| 快照一致及未修改消费者 | Git 快照、反向消费者闭包和类型 host 对应 |
| 可信 policy、Guard-Change、Auto | 本地入口和三种 CI 模式对应，Auto 保持既有策略 |
| C2、forwarder、依赖及失败传播 | 既有执行路径与断言保留 |
| 新增行平均长度 | **20／20 个文件通过**；更新后的计划文档平均为 45.42，上限为 63.36 |
| 生产／工具含配置净增 | **876／950 行** |
| 测试净增 | **579／650 行** |
| 非文档、非生成文件 | **18／32 个** |

本轮排版与测试拆分没有增加生产概念。三个新增生产模块分别承载语义分析、共用身份生成和可信 policy 快照生命周期；`policy.ts` 的独立文件形式属于可选组织方式，其行为有明确调用者和职责依据。

### 执行验证

已直接读取最新原始日志，并核对其中的预期失败子测试：

| 检查 | 核验结果 |
|---|---|
| `bun run test`，工作目录 `script/guard` | **142 pass、0 fail、515 assertions**；7 个测试文件，236.15 秒，exit 0 |
| `bun typecheck`，工作目录 `script/guard` | 执行 `tsgo --noEmit`，exit 0 |
| 最终双快照扫描 | 已审报告为 3617 个文件，`violations=[]`、`notes=[]`；本次补证期间实现未变 |
| 本次 `git diff --check` | exit 0 |

直接证据：

- `D:/Temp/opencode/guard-defensive-tests-replacement.log:67–73`
- `D:/Temp/opencode/guard-defensive-typecheck-replacement.log:1–7`
- `D:/Temp/opencode/guard-defensive-final-check.json:1–5`

日志中的失败子测试由 `script/guard/test/selection.test.ts:198–221`、`:282–305` 主动构造，用于验证失败覆盖记录的处理；顶层测试结果为零失败。本次通过读取原始执行记录完成核验，未在审计进程重复执行 Bun。

## Primary-path and fallback verdict

**通过。**

唯一主路径保持为：

```text
可信 policy + base/candidate 快照
→ 同一 scanner／类型分析
→ occurrence 与逐函数差分
→ 新增违规或执行异常
→ Gate／CI 保持失败
```

覆盖 staged、files、changed-since、commit、完整扫描、inventory、baseline 写入，以及 Gate commit／stop／push 和 CI PR／push／preflight。

存量继承属于明确比较合同；inventory、syntax-only 属于诊断；v2/v3 保留既有依赖、forwarder、C2 合同。未发现新增的失败后备用成功路径或责任外移。

## Code quality verdict

**通过。**

- 新模块和接口有对应需求、owner 和行为测试。
- 数量代理、类型扫描前置筛选、文件总量互抵及重复 Effect 文本检测已被替代。
- 三个独立 fixture 的拆分保留输入、五个断言、真实 CLI 调用和原 30 秒预算。
- 本轮所需测试、类型检查、差异检查及行长／规模约束均已核验。
- 补证期间仅更新计划记录，生产和测试差异保持不变。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R3，以及 §25 后续约束下本轮实际实现 diff。**

本次批准仅适用于相对固定基线的当前已审版本。原样记录本轮最终 verdict 后，可设置 `Status: verified`，随后按用户既定授权撤回 `5f1ec147ef` 并重新提交本任务路径，保留无关暂存与工作区内容，执行全部提交 hook。

提交仍是 `verified-implementation-and-commit` 终态的剩余步骤。

## 27. 当前修订的用户审查原文

我把整个补丁应用到了一个临时工作区，在一台 2 核沙箱里实测了耗时，又用小样本实际跑了新规则。结论：语义规则这条方向是对的，但补丁有三类问题必须先改。一是每次编辑、每回合结束都会扫描整个仓库两遍，速度慢了一个数量级。二是两条新规则有确定的误报。三是 Guard-Change 会在下次 rebase 上游时整片报错。此外有约 2,900 条没人再读的基线数据和若干不必要的新增内容。

## 一、必须改

**1. 性能大幅退化，每次编辑都要等**

先对比实测耗时：

| 场景 | 改前 | 改后 |
|---|---|---|
| Agent 编辑 `session/prompt.ts` 后的检查（`--syntax-only`） | 4.5 s | 58 s，检查范围扩到 499 个文件 |
| 编辑一个几乎没人引用的文件（`tui/src/util/collapse-tool-output.ts`） | — | 18 s |
| 回合结束 / commit 跑一次 `check.ts` | — | 75 s |
| 提交改到了 `script/guard` | 10.5 s | 193 s |

插件里这一步是 `await` 的，所以 Agent 每次编辑都要等这么久。`gate.ts` 里新加的 `ruleCheck` 一次 commit 或回合结束最多连跑 3 遍 check，乘上去就是好几分钟。插件回合结束时现在也会把门禁文件送进检查，于是 Agent 改一次 guard 文件，回合结束就会触发这个 193 s 的完整检查。

原因有两层：

- **范围被放大。** `closure(reverse, only)` 把改动文件的所有间接使用方都拉进检查范围。我把这一行改成 `new Set(only)` 试了一下，编辑后检查从 58 s 降到 14.7 s，回合结束从 75 s 降到 19 s。
- **固定开销。** 剩下的 14 s 来自三件事：
  - `main()` 每次都把比较提交整仓打包导出（178 MB）；
  - `sourceView` 对新旧两份快照各读一遍所有 packages 源码；
  - 依赖图也要建两遍。

  PR #9 原来的"只建局部依赖图"被绕过了。

改法：

- 去掉反向闭包，检查范围就是改动的文件。
- 编辑后检查（feedback 模式）不导出整仓快照，只用 `git cat-file --batch` 读这几个文件在 HEAD 的旧内容，再用局部依赖图比较。
- commit / 回合结束需要旧快照做类型分析，可以保留整仓导出，但读源码和建图都只做选中的文件。

这样能回到大约 5 s 的量级。

**2. `boundary-only-validation` 把 catch 里的错误判断当成违规**

实测在 `session/` 下面，这两种写法都报 error：

- `catch (e) { if (e instanceof Error) … }`
- `err instanceof Error ? err.message : String(err)`

catch 变量是 `unknown`，是因为 TypeScript 的 `useUnknownInCatchVariables`，并不是外部输入。规则覆盖的目录里同类写法已经有 97 处。以后 session/tool/permission/TUI 里只要新写一处错误分派就会被拦，唯一出路是把整个文件登记进 `DEFENSIVE_OWNERS`。

改法：删掉 `semantic.ts:74` 的 `InstanceOfKeyword` 那一行。instanceof 是按错误类分派，不属于解码。如果还想覆盖 catch 变量上的 `typeof`，在 `validation()` 开头加一行：当被检查的变量是 catch 子句声明的变量时直接 return。

**3. `fallback` 把 `return yield* Effect.fail(...)` 当成回退成功**

实测 `catch (e) { return yield* Effect.fail(...) }` 和 `return yield* new XxxError(...)` 都被判成 fallback。`returnsSuccess` 不认识 `yield*`，于是落到"类型不是 Never 就算成功"那个分支。仓库里这种写法有 321 处。

改法：在 `returnsSuccess` 的 `result` 分支里加一行：

```ts
if (ts.isYieldExpression(node)) return returnsSuccess(node.expression, true, visited, true)
```

改完后 `yield* Effect.fail` 和 `yield* new XError` 都不算回退，`yield* Effect.succeed(x)` 仍然会被拦。

**4. Guard-Change 逐个提交检查，下次 rebase 上游会整片报错**

push 和 CI 的 push 模式会对 `since..sha` 里每一个提交检查 `Guard-Change`。rebase 之后，旧的远端 tip 不再是新历史的祖先，检查范围就变成全部重放的 fork 提交加上新的上游提交。

- 我能看到的历史里，有 85 个提交改到了受保护路径，带这个 trailer 的是 0 个。
- 上游自己（Dax、opencode-agent[bot]）也会改 `.github/workflows/`，这些提交同样会被拦。

另外，`PROTECTED_PATHS` 包括 `.opencode/skills/`、`.opencode/agent/`、`.opencode/templates/` 和全部 workflow。也就是说，改一次 Agent 的 prompt 或 skill 也要写 trailer 并等审批，超出了"门禁文件"的范围。

改法：`changeDeclarations()` 只在 commit-msg（`staged && message`）时执行，push 和 CI 不再回头逐个检查历史提交。要求 trailer 的路径收窄到：

- `script/guard/`
- `.opencode/plugins/guard.ts`
- `guard*.yml`
- `.husky/`

## 二、会逼出不该有的改动

**5. 违规"身份"取整个语法节点的全部 token，太粗**

- 现有的一个回退 catch 块里改任何一行，比如日志文案，整个 catch 子句的身份就变了，会被记成一处新增的 fallback。
- README 写明"跨文件搬移也计为新增"。这和 `file-lines` 规则"新逻辑抽成内聚的模块"直接冲突：把代码从大文件抽到新文件，原有的 `?.`、catch、圈复杂度超额会全部变成新增。

改法：

- fallback 和 swallow 改用"函数路径 + 序号"作身份，和 cc-excess 一样。
- `identityKey` 去掉 file，在检查范围内按"规则 + 身份"整体计数。这样搬移代码时两边能相互抵消。

## 三、冗余和不必要的复杂度

**6. `ruleCheck` 最多跑 3 遍完整检查，CI 的 rules job 从 1 遍变成 2–3 遍**

每一遍都包含两份快照和两次类型分析。第二遍"基线检查"可以并进第一遍：C2 已经保证候选基线不高于可信基线，取两者较小值作为允许数就够了。

**7. baseline.json 只迁移了一半**

身份比较类的规则（全部 RATCHETS、shape 和语义规则）已经不读基线里的允许数。但 baseline 里还留着 **2,897 条**这类规则的计数，真正还在用的只有 B1–B5、B10 共 175 条，外加 41 个 forwarder。死数据里包括：

- 已删除规则 `defensive-check` 的 585 条；
- fallback 203 条；
- history-comment 380 条；
- swallow 259 条。

C2 仍在逐条检查它们"只能下降"，`--write-baseline` 也还会继续写出来。check.ts 里还留着 `rule !== "defensive-check"` 和 `unneeded-guards` 的 C2 特判。这一项应该纯删除：baseline 只保留 B*、F1、B10 和 forwarders，`--write-baseline` 也只写这些。

**8. `DEFENSIVE_OWNERS = {}` 是空登记表**

check.ts 和 semantic.ts 各查一次，README 还专门写了一段说明。不用就删；第 2 条的误报目前正靠它兜底，第 2 条修好之后它就没有用处了。

**9. `policy.ts` 新增 27 行，几乎是 `lib.exportCommit` 的复制品**

给 `exportCommit` 加一个可选的路径参数即可代替。

**10. 手工折行是纯噪音**

- `"git commit *Guard-Change*":` 后面的 `"ask",` 被折到下一行；
- `package.json` 里写成 `"scripts":` 换行再接 `{`；
- guard.yml 里一行 `git archive … | tar` 被拆成 4 行。

仓库的 printWidth 是 120，这些都不是 prettier 会生成的格式，下次格式化又会改回去。commit message 里那句"满足行长约束"指的就是这个。

**11. `docs/plans/guard-defensive-hard-gates.md` 有 1,387 行，占整个补丁新增行数的 44%**

README 已经写了规则表，计划文档不应该跟实现放在同一个提交里。

**12. rules.ts 里 fallback 的 `pattern: /\bcatch\b/g` 是占位**

语法类规则根本不用 pattern，这个正则容易让人误以为是按文本匹配 catch。

## 四、做对了、应保留的

- 用违规身份比较代替按文件计数。圈复杂度和嵌套深度按函数比较超额，改函数内部但不扩大超额就不拦，这个设计是对的。
- PR、push 和本地统一用可信的 policy 版规则检查，候选规则另跑一遍自测。
- 其余语义规则范围都窄：
  - `no-impossible-branch` 只看同一代码块内提前退出后的重复条件；
  - `no-presentation-roundtrip` 只认同包模板产生的文本；
  - `unneeded-guards` 排除了索引读取和泛型。
- syntax.ts 里的 fallback 检测比原来 shape.ts 的版本更准，能跟踪变量、`pipe` 和对象形式的 `catchTags`。只是漏了第 3 条说的 `yield*`。
- 另外两处小改进可以保留：`-z --no-renames` 处理特殊文件名，`syntax` 加了 `types: []`。

建议修改顺序：先改 1、2、3、4，这几条会让 Agent 每次编辑卡住、误拦正常写法、拦住下次 rebase。7 和 8 是纯删除，可以一并做。guard 自己的测试在我这边因为沙箱缺 typescript 包而失败，改前改后都一样，所以我没有拿测试结果做判断。

你需要结合这些内容进行调整，因此你可能需要去撤回你相应的修改到暂存区然后进行相应的调整。注意，我再重复一遍，你的整个 commit避免引入一些在用户要求之外的各种一些断言，一些无效的一些过度扩张等等一些内容。

## 28. 第四轮方案审计原文

## Blocking findings

### B-03 局部图扩展到 push／CI 后，会漏掉跨改动范围的新依赖环

- **Violated invariant:** INV-06 要求保留既有依赖约束；B10 要求 push／CI 阻断新增静态运行时依赖环。
- **Evidence class:** reachable。
- **Producer and execution path:** 已有 `a.ts → b.ts`，提交只修改 `b.ts`，新增 `b.ts → a.ts`。Gate push 与 CI 都调用 `check --commit … --changed-since …`。按 R4 的选区和建图规定，图中只有改动文件 `b.ts` 的导入，缺少未改动文件 `a.ts` 的回边，因此 B10 无法识别这个新环。
- **Source evidence:**
  - `script/guard/gate.ts:427–431`、`.github/workflows/guard.yml:139–141`：发布检查实际使用上述提交范围入口。
  - `script/guard/graph.ts:55–113`：图的边来自指定解析文件；`:162–207` 的环检测只消费这些边。
  - `script/guard/test/architecture.test.ts:302–309`：仓库已有同样的两文件成环场景，但测试调用无范围参数的完整扫描。
  - 固定基线 `2c5ff8b1a6` 中的 `script/guard/check.ts:89–105,149–167`：`--changed-since` 保持完整依赖图；基线 `script/guard/README.md:32` 明确规定 B10 在 push、CI 和全量扫描执行。
- **Canonical-plan evidence:** §10.1，`docs/plans/guard-defensive-hard-gates.md:328–331` 将 `changed-since` 同样限制为选中文件的局部图；§15，`:444` 再次规定局部图只解析选中文件。这与 §7 的 INV-06（`:275`）冲突。
- **Responsibility owner:** `check.ts` 的检查范围分派，以及 `graph.ts` 提供给 B10 的依赖图。
- **Concrete behavioral consequence:** 普通单文件提交可以引入原本会被 push／CI 拦截的依赖环。保留完整扫描命令和现有全量测试，无法补上发布路径上的漏检。
- **Pre-R1 baseline behavior on the same path:** 基线对 `--changed-since` 构建完整图，能同时看到两条边并报告 `B10-dependency-cycle`；编辑反馈、普通 staged／files 路径原本就使用局部图。
- **Round basis (later rounds):** introduced by delta，同时属于相对固定基线的行为回退。
- **Minimal correction direction:** 保留 push／CI 原有 B10 图输入完整性，将局部提速落实在编辑反馈、commit-msg 和 stop 路径，继续删除语义反向消费者闭包，无需新增图算法或补偿层。

## Non-blocking findings

无新增非阻塞发现。

## Follow-up

维持已有的 Guard 选测预算问题：`script/guard/affected.ts:94–104` 仍直接生成 `["bun", "test"]`，不会继承 Guard 包脚本的 30 秒预算。该路径与固定基线相同，继续保留为 Follow-up，不扩大本次修改。

## Rejected speculation

以下内容不进入本轮整改：

- 任意生成器成功性推断、错误类继承分析，以及 catch 变量的额外数据流防御。
- 为内部 stdin 文件列表增加校验框架、分批执行或备用运输路径。
- 恢复未改消费者的语义检查闭包。
- 将 Auto 审批改成人工专属审批，或增加远端分支保护。

## Requirement and traceability coverage

本轮按第四轮方案审计检查了原始需求、§25／§27 的用户原文、R4 当前合同、Revision Delta，以及固定基线 `2c5ff8b1a6` 到目标的完整受影响路径。

| 范围 | 结论 |
|---|---|
| D1／D2／D3／D4／D5／D8 硬规则、合法输入边界 | 保留了分析器、owner 和正负行为验证映射 |
| 身份比较、存量继承、逐函数超额 | 根因修复保留；跨文件移动和稳定 fallback 身份符合最新要求 |
| 局部反馈、HEAD 批量读取、快照类型一致性 | 提速方向合理；发布路径的 B10 输入范围存在 B-03 |
| catch／instanceof／yield 分类修正 | 修改直接落在 `validation`、`returnsSuccess`，没有引入额外分析体系 |
| Guard-Change 范围及入口收窄 | 覆盖 commit-msg，删除历史检查，保留既有 Auto 语义 |
| 合并基线检查、删除死计数 | 具有明确消费路径；A 实现、B 清理、C 计划的交付顺序记录完整 |
| 删除空登记表、重复 policy 模块和占位 pattern | 对应直接消费者，复用既有模块，未扩展业务代码 |
| 格式、文件预算、拆分提交及无关工作区内容 | 当前计划有明确约束；最终数值和实际 diff 留待实现审计核验 |

已核对 R4 相对上一已审版本的实际计划差异。新增设计主要用于撤回中间方案的范围扩大和重复工作；B-03 可以通过保留既有发布检查路径解决，无需继续增加概念。

本轮执行了只读 Git 检查，并直接读取源码、测试和已有反馈报告；Bun 测试及性能实验未在本轮重新执行。

## Primary-path and fallback verdict

同分析器双快照差分仍是唯一规则判定主路径。存量继承、显式 inventory／feedback、既有 v2/v3 基线分别有明确合同；未发现新增失败后备用成功路径。

**当前主路径仍受 B-03 阻塞。** 发布入口缺少必要图数据，完整扫描这个独立入口无法替它提供发布保证。

计划层面的代码质量方向符合要求：复用 `lib.exportCommit` 和现有模块解析，删除重复模块、空登记表、死数据与占位规则。实际代码质量和验证结果仍须通过后续实现审计。

## Release verdict

**BLOCK — `docs/plans/guard-defensive-hard-gates.md`，Revision R4。**

保留 B-03。修订当前 canonical plan、更新 Revision Delta 后，按完整原始范围重新审计；R4 当前不获得实施批准。

## 29. 第五轮方案审计原文

## Blocking findings

No blocking findings.

**B-03 已解决。** 已核对当前计划与既有调用链：

- `docs/plans/guard-defensive-hard-gates.md:329` 明确分开语义选区和架构图范围：编辑反馈、普通 commit-msg／stop 使用局部图，push／CI 保留完整 current 依赖图供 B10 使用。
- `:444` 同步了 `graph.ts` 的职责；`:483` 将现有两文件成环用例改从 `changed-since` 发布入口验证。
- 该修订保留 `script/guard/graph.ts:162–207` 的既有环检测算法，与 Gate／CI 的实际入口一致（`script/guard/gate.ts:427–431`、`.github/workflows/guard.yml:139–141`）。

原先缺失未改文件回边的问题已在计划中消除，语义反向消费者闭包继续删除。

## Non-blocking findings

无新增非阻塞发现。

## Follow-up

维持 Guard 选测预算问题：`script/guard/affected.ts:94–104` 仍固定调用 `bun test`，不会继承包脚本的 30 秒预算。该路径与固定基线相同，继续作为独立 Follow-up。

远端分支保护、存量业务重构和通用语义推导继续保持范围外。

## Rejected speculation

继续排除以下扩张：

- 为 B10 新建增量图算法、缓存或补偿层。
- 恢复未改消费者的语义检查闭包。
- 增加错误类继承分析、任意生成器成功性推断。
- 为内部 stdin 列表增加备用运输或批处理机制。
- 改变 Auto 审批语义或增加远端保护要求。

## Requirement and traceability coverage

本轮按第五轮全范围方案审计执行，覆盖 §1、§25、§27 的需求，R5 当前合同、全部计划修改区域、Revision Delta，以及固定基线 `2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc` 到目标的受影响行为。

| 范围 | 审计结论 |
|---|---|
| 防御性硬规则及合法输入边界 | 分析器、owner、正负控制和原始漏检验证映射完整 |
| 身份比较、跨文件移动、逐函数超额、存量继承 | 保留原始根因修复及最新身份合同 |
| 编辑反馈与局部检查性能 | HEAD 批量读取、局部选区、按需绑定保持；删除双份全仓处理 |
| push／CI 的依赖约束 | 完整 current 图恢复到既有职责范围，B-03 解决 |
| catch／instanceof／yield 分类 | 修正集中在现有分类函数，无额外推断体系 |
| Guard-Change、可信 policy、Auto | 本地声明入口收窄，可信检查和既有审批语义保留 |
| 基线清理、重复模块和占位规则删除 | 有直接消费者依据，交付顺序明确 |
| 文件与行数预算、格式、拆分提交、工作区隔离 | 约束完整，最终数值由实现验证核验 |

**Revision Delta 复核：** R5 的实质变化集中在图范围分派、文件职责和既有成环测试入口。它复用原有发布检查路径，没有增加文件、算法或新的防御机制。

本轮确认了相关源码与仓库合同未变，复用了前轮直接读取的证据，并重新检查完整当前计划及用户原文。Bun 测试和性能实验未在本轮重跑；R5 的实际性能与测试结果仍属于实施验收项。

## Primary-path and fallback verdict

**通过。**

规则判定继续采用同一分析器的 base／candidate 身份差分；架构约束继续由既有 current 图和受控基线承担。局部检查与发布检查按明确职责选择输入范围，没有失败后切换算法或备用成功路径。

**计划层面的代码质量通过。** 模块解析与快照导出复用既有 owner；重复 policy 模块、空登记表、死计数和 AST 占位 pattern 均有明确删除决定。R5 通过保留既有路径解决回退，没有继续扩建设计。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R5。**

批准仅适用于本次审计的 R5 方案。原样记录本轮 verdict 后，可设置：

```text
Status: approved
Revision: R5
Approved revision: R5
Implementation allowed: yes
```

当前实现 diff 的放行仍须完成 R5 的实施验证与独立实现审计。

## 30. R5 Implementation Evidence

### Actual Files and Primary Path

相对固定基线共22个路径，其中20个非文档文件。policy.ts从中间实现删除，不进入最终差分。
生产/工具净增871行，测试净增610行；baseline数据另计0新增、2957删除行，包含2897条死记录。
保留的架构数值记录175条、forwarder 41个，原有值、版本和生成时间保持不变。
实现提交A、纯基线清理B、计划提交C按第20节顺序交付；A不包含计划或基线清理。

语义受检集合只含改动文件；架构图独立分派，metadata和发布入口保持完整current图。
feedback读取Git对象，按字节批量拆分；本地转发定义第一次需要时批量读取同组选中文件的直接依赖。
没有源码需要类型分析时，旧视图也采用同一Git对象读取路径；有源码的正式检查保留完整旧快照。
复用原RATCHETS的适用范围，在绑定分析前排除当前文件不适用的schema-any查询，避免加载无关定义。
Git对象视图复用既有忽略目录规则；注释身份在产生处定位首个非空白字符并统一CRLF，保持与工作树相同身份。
未添加全局缓存、备用解析、额外规则、错误继承分析、超时放宽或生产业务改动。

### Red-Green Evidence

以下命令均在script/guard内执行，使用`bun test --timeout 30000`及对应文件/名称过滤。

| 切片 | red | green |
| --- | --- | --- |
| 业务unknown与catch/instanceof | 实际多出10、10、11行三个误报 | 原业务命中保留，合法错误分派通过 |
| catch内yield失败 | 两个fallback误报 | yield fail/new XxxError通过，yield succeed仍阻断 |
| 暂存选区 | 期望1文件，实际2 | 只检查1文件；选中消费者仍使用暂存类型 |
| 注释换行 | LF改CRLF后exit1 | 换行通过，注释内容替换仍阻断 |
| 本地声明/历史声明 | 普通skill提交及历史范围被误拦 | 两类通过，门禁本地声明仍必需 |
| 日志编辑/搬移/复制 | 日志改动exit1 | 编辑和搬移通过，复制在新增文件报告fallback/swallow |
| baseline持久化/收紧 | 空unneeded-guards仍写入；可信覆盖候选收紧 | 只存架构项，收紧立即生效，C2阻止抬高 |
| CI可信检查 | 成功时实际2次，期望1次 | 单次检查，同时带C2参数，候选检查保留 |
| metadata选区 | 期望0源码，实际3 | 0语义源码；B4越界和发布入口B10仍阻断 |

未增加时钟阈值断言；沿用真实Git/CLI、TypeScript项目和workflow shell seam。

### Final Verification and Scope

| 检查 | 当前结果与原始证据 |
| --- | --- |
| `bun run test` | 143 pass、0 fail、518 assertions；`D:/Temp/opencode/guard-r5-tests.log` |
| `bun typecheck` | exit0；`D:/Temp/opencode/guard-r5-typecheck.log` |
| Prettier检查 | 仓库printWidth120，19个手写代码/配置文件通过；原始输出`D:/Temp/opencode/guard-r5-format.log`；baseline保持原1空格生成格式以保证纯删除 |
| 发布差分+C2 | exit0、violations=[]、notes=[]；`D:/Temp/opencode/guard-r5-publish-check.{json,log}`；语义0文件，完整current图 |
| 全源码分析覆盖 | 实施中全语义选区曾扫描3617文件、零新增；`D:/Temp/opencode/guard-r5-full-check.{json,log}`。最终局部发布检查不再强制该范围 |
| 补丁空白检查 | git diff --check通过 |
| 旧数据清理 | 删除2897条、保留175条架构记录和41个forwarder；JSON差分为纯删除 |

### Original Feedback Loop

本机Windows同仓库实测，未模拟用户的2核Linux沙箱。原始报告位于D:/Temp/opencode。

| 命令选区 | 修改前 | 修改后 | 结果 |
| --- | --- | --- | --- |
| prompt.ts --syntax-only | 220.24秒、499文件 | 8.86秒、1文件 | exit0、无新增 |
| collapse-tool-output.ts --syntax-only | 53.57秒、38文件 | 3.35秒、1文件 | exit0、无新增 |
| prompt.ts --files，含类型 | 本机未测旧版该模式 | 91.31秒、1文件 | exit0；仍包含旧快照和TypeScript Program |
| guard/check.ts --files | 旧版被升级为完整范围 | 2.94秒、0源码文件 | exit0、无新增 |

最终实测记录：`D:/Temp/opencode/guard-r5-benchmark.json`和guard-r5各场景JSON。
时间为本机观察值，正式含类型检查的耗时仍受快照与Program成本影响；不把用户沙箱的约5秒当成本机已验证结果。

### Path and Responsibility Verdict

同分析器双视图是唯一发生类判定路径；Git batch与Git导出按输入需求选择，失败均传播，不互相重试。
架构图保留既有发布路径。空登记表、历史trailer、重复policy模块、AST占位pattern、第二次基线检查与死计数已删除。
既有Auto审批、规模规则及用户其他暂存/工作区内容保留。真实远端发布分两步，尚未执行push或Actions。
本节之后记录R5的独立实现审计；批准后才替换旧提交并导出不含计划的实现补丁。

## 31. R5 第一轮实现审计原文

## Blocking findings

No blocking findings.

本轮全范围静态审计未发现需要返工的阻塞缺陷。发布批准仍待补齐一项必需验证的原始记录，见最后两节。

## Non-blocking findings

### NB-04 README 残留旧版基线说明

`script/guard/README.md:98` 仍写着“将 AST 能力计数和成环边写入 structured”。

当前实现只将 B10 写入 `structured`，发生类规则通过双快照身份比较，见 `script/guard/check.ts:136–143`、`:259–274`、`:597–605`。

这是文档同步问题，按当前实现更正即可，不影响规则执行，也不要求修改设计。

## Follow-up

维持已有分类：

- **Guard 选测预算**：`script/guard/affected.ts:94–105` 仍返回固定 `bun test`，`script/guard/gate.ts:313–322` 直接执行该命令，不继承包脚本的 30 秒预算。固定基线已有此行为，本轮不扩展修复范围。
- 远端分支保护、存量业务重构、跨进程文本来源及通用重复计算分析，继续保持独立事项。
- 远端 Actions 尚未执行；配置与插件调整需重启 OpenCode 后应用。

## Rejected speculation

以下事项不作为阻塞依据：

- 要求恢复未修改消费者的语义扫描闭包。
- 为 `yield*` 增加错误继承分析或任意生成器成功性推断。
- 为内部 JSON stdin 文件列表添加备用运输、分批分析或重复 Program。
- 要求 Auto 审批提供人工专属保证。
- 仅凭 Windows 含类型检查的耗时，推断用户 Linux 环境或远端 CI 必然回退。
- 要求清理所有触碰文件中的历史问题。

## Requirement and traceability coverage

审计覆盖 §1、§25、§27 原始要求，R5 当前合同、历史发现及 Revision Delta，以及固定基线至当前工作区的完整任务差异：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

同时检查了中间版本 `c43cf14332` 至工作区的撤回内容，包括删除 `policy.ts`。

| 要求 | 独立核验结果 |
|---|---|
| 防御性模式硬门禁 | D1/D2/D3/D4/D5/D8 有对应规则、分析入口、error 等级和正负行为测试。 |
| 身份、复制与逐函数超额 | `check.ts:329–359` 按规则与身份比较重数；`identity.ts:16–44`、`shape.ts:47–126` 保留函数路径。替换、复制、函数间互抵有 CLI 回归。 |
| 日志编辑及跨文件搬移 | fallback/swallow 使用函数路径与序号；测试覆盖日志编辑、移动及复制后的文件定位，见 `test/guard.test.ts:262–281`。 |
| 局部反馈与快照一致 | `check.ts:147–208`、`:494–565` 将选区、依赖素材与类型输入分开；feedback 通过 Git 对象读取旧文本，正式检查使用快照。 |
| catch／instanceof／yield 分类 | `semantic.ts:20–27` 排除 catch 变量，删除 instanceof 解码分类；`syntax.ts:270–285` 保留 yield 失败传播与显式成功识别。 |
| 可信 policy 与本地声明 | Gate 和 CI 使用固定 policy；`changeDeclarations()` 仅在 `staged && message` 执行，声明路径由 `isGuardPath` 收窄。 |
| C2、forwarder 与依赖环 | 候选与可信允许数取较小值；C2 和 forwarder 锁保留；发布入口使用完整 current 图，成环测试从 `--changed-since` 验证。 |
| 删除冗余内容 | 反向语义闭包、空 owner 表、历史 trailer 扫描、重复 policy 模块、第二次基线检查及 AST 占位 pattern 已删除。 |
| 范围与预算 | 共 22 个任务路径，20 个非文档文件；生产／工具净增 **871／950 行**，测试净增 **610／650 行**。baseline 单列为 **0 新增、2957 删除行**。 |

前轮发现的条件表达式成功恢复漏检、一般重复条件分支漏检，以及 R4 发布路径缺失回边的问题，当前代码均保留了对应修复。

R5 的图范围调整复用现有架构检查路径，没有引入新算法、缓存或补偿层。其余新增接口分别对应身份生成、语义分析、按需模块解析和 Git 批量读取，能反向映射至已确认要求。

## Primary-path and fallback verdict

**通过。**

唯一发生类判定路径为：

```text
可信 policy + base/candidate 输入
→ 同一 scanner／类型分析
→ 身份重数与逐函数超额比较
→ 新增违规或执行异常
→ Gate／CI 保持失败
```

已检查 staged、files、changed-since、commit、完整扫描、inventory、baseline 写入，以及 Gate commit／stop／push 和 CI PR／push／preflight。

Git batch 与完整导出按输入需求选择，失败均传播；候选检查追加约束，不接替失败的可信检查。inventory 和编辑反馈有明确诊断标记，Gate 不以它们替代发布检查。未发现新增备用成功路径或超出职责的恢复逻辑，诊断分支未显示超过 10% 预算。

## Code quality verdict

**静态质量通过；格式化执行记录待核验。**

已直接读取并核验：

| 检查 | 结果 |
|---|---|
| `bun run test` | **143 pass、0 fail、518 assertions**，exit 0；`D:/Temp/opencode/guard-r5-tests.log:66–71` |
| `bun typecheck` | `tsgo --noEmit`，exit 0；`D:/Temp/opencode/guard-r5-typecheck.log:1–6` |
| 发布差分与 C2 | exit 0，`violations=[]`、`notes=[]`；`guard-r5-publish-check.log` 与对应 JSON |
| 本轮 `git diff --check` | 通过 |
| 编辑反馈实测记录 | prompt：8.86 秒、1 文件；collapse：3.35 秒、1 文件；`guard-r5-benchmark.json` |

测试日志中的失败子测试来自选测测试主动构造的失败样本，顶层结果为零失败。

尚缺直接可核验的 **Prettier 原始输出**。计划 §18 将该检查列为验收步骤，§30 记载“19 个手写代码／配置文件通过”，但当前提供的证据路径没有对应命令输出。本轮未获执行非 Git shell 命令的授权，因此未自行复跑。

## Release verdict

**BLOCK — 仅因必需的格式化验证记录尚待核验。**

请提供当前实现执行 `bunx --no-install prettier --check <本任务19个手写代码/配置文件>` 的原始输出路径，或授权审计员运行这一条只检查、不写入的命令。

补齐后继续本轮核验即可，无需修改方案、增加不变量或返工生产代码。当前尚不能记录为完整实现批准，也不能据此进入撤回旧提交并重新提交的阶段。

### R5 补充核验最终原文

Invocation: ses_dc80d3c9affeW3lYPEWqNVm3oU

## Blocking findings

No blocking findings.

## Non-blocking findings

无未解决的非阻塞发现。

**NB-04 已解决。** `script/guard/README.md:98` 已同步为架构允许项写入 `counts`、仅 B10 写入 `structured`、转发目标写入 `forwarderTargets`，与 `script/guard/check.ts:259–274`、`:597–605` 一致。

## Follow-up

维持已有分类：

- **Guard 选测预算**：`script/guard/affected.ts:94–105` 仍固定使用 `bun test`，不继承包脚本的 30 秒预算；该路径与固定基线相同。
- 远端分支保护、存量业务重构、跨进程文本来源及通用重复计算分析，继续独立处理。
- 远端 Actions 尚未执行；配置与插件调整需重启 OpenCode 后应用。

## Rejected speculation

以下事项继续排除：

- 恢复未修改消费者的语义扫描闭包。
- 增加错误继承分析、任意生成器成功性推断或备用文件列表运输。
- 要求 Auto 审批提供人工专属保证。
- 仅凭本机耗时推断远端 CI 必然失败。
- 因文件被触碰而要求清理全部历史问题。

## Requirement and traceability coverage

本次是 **R5 本轮全范围实现审计的补充核验及最终结论**。范围保持为 §1、§25、§27 的原始要求、R5 当前合同，以及固定基线至当前工作区的全部任务差异：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

已重新核对完整任务 diff、Git blob 标识和统计，并复用本轮已直接读取的源码、测试及调用链证据。补证期间的变化限于 README 更正、审计记录归档和验证证据链接；生产代码与测试保持已审版本。

| 要求 | 最终审计结果 |
|---|---|
| D1/D2/D3/D4/D5/D8 硬规则 | 分析入口、error 等级、合法边界和正负测试对应完整。 |
| 违规身份、重数及逐函数超额 | 身份由命中生产者保留；替换、复制、函数间互抵有 CLI 回归。 |
| 日志编辑及跨文件搬移 | fallback/swallow 使用函数路径与序号；移动保留额度，复制仍失败。 |
| 局部反馈与快照一致 | 语义选区限定于改动文件；feedback 批量读取 Git 对象，正式类型分析读取对应快照。 |
| catch／instanceof／yield 分类 | 合法错误分派与失败传播保留，显式成功恢复仍受约束。 |
| 可信 policy、Guard-Change、Auto | 固定 policy 检查、本地声明范围及既有审批语义对应原要求。 |
| C2、forwarder、依赖环 | 候选收紧立即生效；发布入口保留完整 current 图及成环回归。 |
| 冗余内容删除 | 反向语义闭包、空 owner 表、历史 trailer 扫描、重复 policy 模块、第二次基线检查、AST 占位 pattern 和死计数已删除。 |

前轮发现的条件表达式成功恢复漏检、一般重复条件分支漏检，以及发布路径缺失回边的问题，修复均保留。

独立复核的预算结果：

- 任务路径 **22 个**，非文档文件 **20／32 个**。
- 生产／工具净增 **871／950 行**。
- 测试净增 **610／650 行**。
- baseline 数据单列为 **0 新增、2957 删除行**。

新增模块与接口均能映射到身份生成、语义分析、按需解析或 Git 批量读取的确认需求。本次补证没有增加生产概念或扩大范围。

## Primary-path and fallback verdict

**通过。**

唯一发生类判定路径保持为：

```text
可信 policy + base/candidate 输入
→ 同一 scanner／类型分析
→ 身份重数与逐函数超额比较
→ 新增违规或执行异常
→ Gate／CI 保持失败
```

审计覆盖 staged、files、changed-since、commit、完整扫描、inventory、baseline 写入，以及 Gate commit／stop／push 和 CI PR／push／preflight。

Git batch 与完整导出按输入需求选择，失败均传播；候选检查追加约束。inventory 和编辑反馈有明确诊断标记，发布检查保持独立入口。未发现新增备用成功路径、责任外移或超预算诊断分支。

## Code quality verdict

**通过。必需验证证据已补齐。**

| 检查 | 核验结果 |
|---|---|
| `bun run test` | **143 pass、0 fail、518 assertions**，exit 0；`D:/Temp/opencode/guard-r5-tests.log:66–71` |
| `bun typecheck` | `tsgo --noEmit`，exit 0；`D:/Temp/opencode/guard-r5-typecheck.log:1–6` |
| Prettier | 当前 **19 个手写代码／配置文件**全部通过，exit 0；`D:/Temp/opencode/guard-r5-format.log:1–7` |
| 发布差分与 C2 | exit 0，`violations=[]`、`notes=[]`；`guard-r5-publish-check.log` 及对应 JSON |
| 本次 `git diff --check` | 通过 |
| 编辑反馈实测 | prompt：8.86 秒、1 文件；collapse：3.35 秒、1 文件；`guard-r5-benchmark.json` |

格式化日志列出了完整命令、正确工作目录和成功退出码，覆盖本轮待核验的全部文件。测试日志中的预期失败子测试已与选测测试源码核对，顶层测试结果为零失败。

本轮通过直接读取原始执行记录完成核验，未重复执行 Bun 或 Prettier。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R5，以及本轮相对固定基线的当前实际实现 diff。**

原样记录本轮最终 verdict 后，可将状态设置为 `verified`。后续按既定授权和计划 §20 的交付顺序处理：实现提交 A、纯基线清理 B、计划提交 C，保留无关暂存与工作区内容，执行全部提交 hook。

批准仅适用于本次已审版本；提交仍是 `verified-implementation-and-commit` 终态的剩余步骤。

## 32. 真实 Gate 失败与当前修复要求

用户原文：

> 这是你所引入的问题吗?如果是的话请你进行调整。

用户同时提供了实际session.idle Gate日志，完整本地证据为`.git/guard/logs/测试-script-guard-7-个文件-静态依赖图-1.log`：143项中118 pass、25 fail、13 errors；多数明确标记`this test timed out after 5000ms`，workflow另有环境与EBUSY失败。不能把超时后产生的null/undefined直接当成独立规则缺陷，也不能以先前手动30秒/PATH验证代替真实Gate结果。

当前重新执行的证据：

- 普通环境`bun test ./test/guard.test.ts --test-name-pattern '保护路径提交'`：5027.75ms后超时，exit1。
- 固定基线到实现A的package.json差分：`bun test ./test`改为`bun test --timeout 30000 ./test`；affected的Guard命令仍为`["bun","test"]`。这是本任务漏接的预算消费者。
- 普通`bash --noprofile --norc`实际进入WSL：输出`bash=/bin/bash mode=`，无Bun，exit1；Windows环境变量MODE未传入。
- 同一成功workflow汇总脚本与同一env：System32 bash exit1；从Git安装定位的`bin/bash.exe` exit0。该启动器自动提供`/usr/bin/tar`和原生Bun，未覆盖PATH。
- 不采用新bunfig预算配置：仓库已有说明指出该配置不解析timeout；现有包脚本参数解析足以承载修复，无需再建预算来源。

范围仍为固定基线2c5ff8b1a6到当前修订的完整任务，R5全部有效行为保留。Git Bash选择属于测试宿主适配，选测预算归命令生产者；不修改业务、审批、真实错误处理或当前无关归档工作。

## 33. R6 方案审计原文

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。

## Follow-up

- 远端分支保护、存量业务重构、跨进程文本来源及通用重复计算分析，继续保持既定范围外。
- 远端 Actions 尚未执行；配置与插件调整仍需重启 OpenCode 后应用。
- **Guard 选测预算已纳入本次修复范围。** §32 的真实故障及修复要求覆盖了此前的 Follow-up 分类，R6 的 INV-11 与此一致。

## Rejected speculation

以下内容不进入本次整改：

- 将超时后出现的 `null`、旧报告或缺失字段分别认定为新的规则缺陷。
- 为 EBUSY 增加重试、继续提高测试预算，或调整泄漏判定。
- 增加多套 Shell 探测、失败后切换执行器或新的预算配置来源。
- 恢复未修改消费者的语义扫描闭包，增加错误继承分析或任意生成器推断。
- 扩大到其他会话的业务修改、人工专属审批或远端保护设置。

## Requirement and traceability coverage

本轮按**第六轮全范围方案审计**执行，读取了 R6 全文、§1／§25／§27／§32 的要求、历史审计记录和 Revision Delta，并核对固定基线：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`

覆盖全部计划修改区域及其直接调用链，未将审计缩小为新增的三个修复文件。

| 范围 | 审计结论 |
|---|---|
| 防御性硬规则与合法输入 | D1／D2／D3／D4／D5／D8 的规则、分析入口、适用边界和正负测试映射保留 |
| 身份、存量与函数超额 | 命中生产者保留身份；跨文件移动、复制、注释内容及逐函数比较合同完整 |
| 局部反馈与快照一致 | 语义选区、依赖素材和类型快照分别归属既有 owner；反馈使用 Git batch |
| 发布路径依赖环 | B-03 的修复保留：`check.ts:113–114,184,218` 为发布入口保留完整 current 图；测试从 `--changed-since` 验证，见 `test/architecture.test.ts:302–309` |
| 可信 policy、声明与审批 | Gate／CI 的可信检查、候选检查、本地 trailer 范围及既有 Auto 语义保留 |
| 基线清理与重复逻辑删除 | 架构允许项、forwarder、C2 保留；死计数、重复 policy 模块等有明确删除决定 |
| R6 选测预算 | 修复落在命令生产者，复用包脚本参数解析；测试使用非默认预算，能检出固定基线的硬编码缺口 |
| R6 Windows workflow | 修改集中在测试宿主的四个 Shell 调用点，保留原有断言、退出码与清理 |
| 范围与交付 | 计划为 22 个非文档文件，低于 32；新增修复提交与计划提交分开，其他工作区修改保持独立 |

**R6 的第一处分歧可以从源码直接确认：**

`script/guard/package.json:7` 声明了 30 秒预算，但 `script/guard/affected.ts:94–105` 仍生成 `["bun", "test"]`；`script/guard/gate.ts:313–322` 原样消费该命令，只追加 reporter、泄漏 preload 和测试文件。因此修复应由 `affected.ts` 承担，Gate 无需另建预算机制。

真实失败日志明确记录了 5000ms 超时及 **118 pass、25 fail、13 errors**，见 `.git/guard/logs/测试-script-guard-7-个文件-静态依赖图-1.log:6–7,424–428`。workflow 的四个调用点也确实直接使用裸 `bash`，见 `script/guard/test/workflow.test.ts:29,69,105,157`。

R6 的设计增长对应已确认故障：一个复用的命令解析函数和测试宿主选择，没有增加文件、重试、缓存或备用算法。撤回这两项修复会保留当前失败路径。

**验证边界：**本轮执行了只读 Git 检查，直接读取源码、测试、真实失败日志和既有验证记录；未重新执行 Bun 或 Shell 对照实验。R6 修复后的普通环境真实 `gate stop`、完整测试、类型检查和格式化仍属于实施验收，既有包级测试通过记录不能代替它们。

## Primary-path and fallback verdict

**通过。**

规则判定继续使用同一分析器的 base／candidate 身份差分；架构约束使用既有依赖图和受控基线。可信检查失败保持失败，候选检查只追加约束。

R6 将测试预算统一回包脚本，由选测命令生产者传给现有 Gate 执行链；Windows workflow 明确选择原生 Git Bash，其他平台继续使用 bash。二者均直接修复所属路径，没有失败后寻找另一种成功结果的 fallback。

计划层面的代码质量通过：职责集中、复用现有解析、保留测试与泄漏检查，无新增依赖或业务接口。实际实现质量及最终预算须在实施 diff 审计中核验。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md`，Revision R6。**

批准仅适用于本次审计的 R6 方案。原样记录本轮 verdict 后，可设置：

```text
Status: approved
Revision: R6
Approved revision: R6
Implementation allowed: yes
```

R6 实现仍须完成计划规定的 red-green、普通启动环境下真实 Gate 验证及独立实现审计，随后按既定范围分别提交修复与计划。

## 34. R6 实施与真实入口验证

R6实际代码差分仅affected.ts、test/selection.test.ts、test/workflow.test.ts三处，未改Gate消费者、包预算或业务代码。
affected的私有testCommand复用已有受限命令解析，去除末尾目录选择器并保留脚本参数；workflow测试按平台选择Git安装的bin/bash.exe，未修改PATH或增加执行失败回退。

| 验证 | 实际结果与原始证据 |
| --- | --- |
| 选测red/green | 非默认37000与only-failures参数原先丢失，修复后原Guard测试及主线参数测试3 pass；只扩展既有测试 |
| workflow red/green | 普通环境原测试stdout为空而失败；原断言保留，Git Bash修复后3 pass、67 assertions |
| 真实Gate | `bun script/guard/gate.ts stop --files script/guard/affected.ts,script/guard/test/selection.test.ts,script/guard/test/workflow.test.ts`，规则、候选、schema/protocol和7个Guard测试文件全通过、exit0；`D:/Temp/opencode/guard-r6-gate-stop.log` |
| 完整包测试 | 普通环境143 pass、0 fail、519 assertions，exit0；`D:/Temp/opencode/guard-r6-tests.log` |
| 类型检查 | bun typecheck，exit0；`D:/Temp/opencode/guard-r6-typecheck.log` |
| 格式与空白 | 三个修复文件Prettier通过，git diff --check通过；`D:/Temp/opencode/guard-r6-format.log` |

Gate和包级测试均未覆盖PATH或设置GUARD_*；日志记录宿主bash仍为System32入口，workflow测试自己选择正确原生宿主。
Gate的点号进度汇总不是完整用例统计，完整143项计数由Bun原始包级输出核验；本次未改进度显示。
原始失败日志另存`D:/Temp/opencode/guard-r6-original-failure.log`，避免后续失败日志覆盖证据。

相对固定基线，完整任务为24个路径、22个非文档文件；生产/工具净增870/950行，测试621/650行。
首次R6审计的baseline为纯删除2957行；第36节交付调整后为1行新增、2957行删除，数据单列且不抵消代码预算。未新增生产模块、预算来源、重试或断言体系。
无关core/opencode及文档工作保持原样；第36节最新要求将修复和计划合为一个提交。R5全部未改部分沿用已核验的审计与验证证据。

## 35. R6 实现审计原文

Invocation: ses_dc61283a5ffenzhTJbKb56y0vN

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。此前 README 基线说明已与当前实现一致。

## Follow-up

- 远端 Actions 尚未执行；分支保护继续保持用户明确排除的范围。
- 存量业务重构、跨进程文本来源和通用重复计算分析，继续作为独立事项。
- 配置与插件调整需重启 OpenCode 后应用。
- Guard 选测预算问题已由 §32 纳入本次要求，当前实现已解决，从既有 Follow-up 中关闭。

## Rejected speculation

以下内容不作为本轮整改要求：

- 将原始超时之后的 `null`、缺失报告和旧结果分别认定为独立规则缺陷。
- 为 EBUSY 添加重试、继续提高预算或另建 Shell 探测与回退机制。
- 恢复未修改消费者的语义扫描闭包，扩展错误继承或任意生成器分析。
- 扩大到其他会话的业务修改、人工专属审批或远端保护设置。

## Requirement and traceability coverage

本轮核对了 §1、§25、§27、§32 的原始要求、R6 批准记录和 Revision Delta，并审查固定基线至当前工作区的全部 **24 个任务路径及实际 diff hunk**：

`2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc → 当前工作区`

同时核对了 `08b3751200 → 工作区` 的 R6 增量。完整范围包括原有硬规则、身份比较、快照、可信 policy、基线、插件、工作流和测试。

| 要求 | 独立核验结果 |
|---|---|
| 防御性模式硬门禁 | D1/D2/D3/D4/D5/D8 有执行入口、error 等级及正负测试；类型分析入口见 `script/guard/check.ts:537`，规则实现见 `script/guard/semantic.ts:6`。 |
| 身份、存量与逐函数超额 | `script/guard/check.ts:329` 按规则与身份比较重数；函数身份由 `script/guard/identity.ts:16` 生成。替换、复制、日志编辑、搬移及函数间互抵均有 CLI 回归。 |
| 局部反馈与快照一致 | `script/guard/check.ts:147`、`:494` 分开处理选区、依赖素材和快照；feedback 使用 Git batch，正式类型分析读取对应快照。 |
| 既有架构约束 | 发布入口保留完整 current 图，B10 在 `script/guard/check.ts:218` 执行；成环测试通过 `--changed-since` 验证。 |
| 合法错误处理 | catch 变量排除见 `script/guard/semantic.ts:20`；yield 失败传播及条件成功分支分类保留在 `script/guard/syntax.ts:232`。此前相关 blocker 的修复仍在。 |
| 可信 policy、声明和审批 | `script/guard/gate.ts:81` 与 `.github/workflows/guard.yml:123` 使用固定 policy；声明仅在 commit-msg 入口检查，Auto 语义保持原要求。 |
| 基线与冗余删除 | 独立比较确认删除 **2897 条**失效记录，保留 **175 条**架构记录及 **41 个** forwarder，保留项值均未改变。 |
| R6 预算与 Windows 宿主 | `script/guard/affected.ts:96` 读取 Guard 包脚本，`:111` 与主线共用解析；`script/guard/test/workflow.test.ts:8` 明确选择原生 Git Bash，四个调用点沿用原断言。 |

**R6 的修复落在第一处分歧的 owner。**

原命令生产者丢失包脚本的预算，Gate 在 `script/guard/gate.ts:321` 原样消费该命令。当前 `affected.ts` 保留脚本参数，Gate 继续追加 reporter、泄漏 preload 和测试文件。选测测试使用非默认 `37000`，可检出固定基线的硬编码缺口，见 `script/guard/test/selection.test.ts:100–108`。

R6 新增概念限于复用命令解析和测试宿主选择，均对应真实失败。撤回这些改动会保留原失败路径；无需增加预算来源、重试或补偿层。

## Primary-path and fallback verdict

**通过。**

发生类规则继续使用同一分析器的 base/candidate 身份差分；架构约束使用既有依赖图和受控基线。

已核对 staged、files、changed-since、commit、全量扫描、inventory、基线写入，以及 Gate commit/stop/push 和 CI PR/push/preflight。可信检查失败保持失败，候选检查追加约束；inventory 与 feedback 有明确诊断标记。

R6 将预算统一回包脚本，Windows 测试直接选择确定的原生宿主。未发现新增备用成功路径、责任外移或超过 10% 的诊断决策面。

## Code quality verdict

**通过。**

本轮实际执行与直接读取的证据如下：

| 验证 | 结果 |
|---|---|
| 包内 `bun typecheck` | 本轮执行，exit 0 |
| 全部 21 个手写代码／配置文件的 Prettier 检查 | 本轮执行，全部通过 |
| 固定基线至工作区的任务 diff 空白检查 | 本轮执行，通过 |
| 当前仓库真实选测计划 | 本轮执行，选择七个 Guard 测试文件，命令为 `bun test --timeout 30000` |
| 完整包测试 | 原始日志确认 **143 pass、0 fail、519 assertions**，exit 0；`D:/Temp/opencode/guard-r6-tests.log:68–73` |
| 普通环境真实 Gate stop | 规则、候选规则、schema/protocol 契约和七个 Guard 测试文件通过，exit 0；`D:/Temp/opencode/guard-r6-gate-stop.log:5–28` |
| 原始故障 | 日志确认 **118 pass、25 fail、13 errors**，包含 5000ms 超时及 workflow 失败；`D:/Temp/opencode/guard-r6-original-failure.log:378–428` |

完整测试和 Gate 通过结果来自直接读取的执行日志，本轮未重复运行。日志中的预期失败子测试已与 `script/guard/test/selection.test.ts:206`、`:290` 核对。

首个选测探针误传相对仓库路径导致 tsconfig 解析失败；改用实际 CLI 的绝对路径输入后通过，入口约定见 `script/guard/affected.ts:119`。

预算独立核验结果：

- 非文档文件：**22／32**。
- 生产／工具净增：**870／950 行**。
- 测试净增：**621／650 行**。
- baseline 数据单列：**0 新增、2957 删除行**。

审计前后工作区与 index 状态一致。

## Release verdict

**APPROVE — `docs/plans/guard-defensive-hard-gates.md` Revision R6，以及本轮相对固定基线的完整任务实现 diff。**

批准仅适用于本次已审版本。可原样记录 verdict 并将状态更新为 `verified`；后续按既定授权将修复与计划分别提交，保留其他会话的暂存和工作区内容。

## 36. 用户最新单提交交付要求

> 说的很清晰了。你要提交的是一个 commit，你不能给我提交三个 commit。如果你每一次修改不完整，那请你将三个 commit 撤回来，撤成一个 commit进行合并提交。

本条覆盖此前分拆提交要求。当前分支比origin/dev1-smark仅领先cdb0689729、775c3ec269、08b3751200三个本任务提交，均未推送。
生产/测试源码保持第35节审定版本；交付调整只保留父提交旧C2实际读取的空初始化标记，零条违规记录、零允许额度，所有真实旧计数继续删除。
旧policy源码证据：2c5ff8b1a6的check.ts在previous-baseline比较中拒绝移除已初始化的unneeded-guards字段；该父基线原有162条记录。保留空对象使单提交兼容现有消费者，不增加规则例外或运行时迁移分支。
最终必须验证新提交的唯一父节点为2c5ff8b1a6、范围为24个任务路径，并逐项核对其他暂存和工作区内容。

## 37. 单提交交付复核原文

Invocation: ses_dc61283a5ffenzhTJbKb56y0vN，implementation第二轮。NB-05的当前文档已同步，历史审计原文保持不变。

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-05 单提交交付说明尚有旧记录需要同步

- `script/guard/README.md:77–78` 仍要求检查器更新和基线清理分两步集成，与当前 canonical §36 的单提交交付记录不一致。
- `docs/plans/guard-defensive-hard-gates.md:1773` 的“纯删除2957行”统计应注明对应上一审定版本；当前 baseline 相对固定父提交为 **1 行新增、2957 行删除**。
- §22 的 Delta 记录宜补上本轮保留空初始化标记的调整。

这些属于文档同步，不影响执行。§35 的历史审计原文应原样保留。

## Follow-up

维持原分类：远端 Actions、分支保护、存量业务重构及通用语义分析扩展仍在本次范围外。配置与插件调整仍需重启后应用。

最终单提交及其父节点、内容范围和正常 hook 结果，属于下面列出的剩余交付验证。

## Rejected speculation

- 空的 `unneeded-guards` 对象提供 **零允许额度**，不构成恢复旧违规白名单。
- 旧 C2 是固定父提交中实际存在的消费者；兼容它有明确依据，无需新增运行时迁移分支。
- 本轮无需重跑内容未变的全部类型、格式和行为测试，也无需修改其他会话的业务代码。

## Requirement and traceability coverage

本轮保持完整原始范围，重新核对固定基线至工作区的 **24 个任务路径**，并比较了上一审定版本与当前增量。生产及测试源码内容与上一轮一致；实际数据增量是：

```json
"unneeded-guards": {}
```

完整范围的结论保持如下：

| 范围 | 本轮核验 |
|---|---|
| D1/D2/D3/D4/D5/D8、合法错误处理 | 分析器、适用范围和正负测试保持已审版本 |
| 身份重数、搬移、复制、函数超额 | 比较路径保持不变 |
| 局部反馈、快照类型、发布依赖环 | 选区与完整 B10 图路径保持不变 |
| 可信 policy、声明范围、Auto | 可信检查和候选检查保持不变 |
| R6 预算与 Git Bash | 三个源码／测试文件的 diff 与上一轮一致 |
| 基线清理 | 2897 条旧记录继续删除，175 条架构记录、41 个 forwarder 保持不变 |
| 当前交付增量 | 空标记满足旧消费者的字段存在合同，新检查器继续忽略非架构字段 |

**空标记的消费者合同已直接核验：**

1. 固定父提交 `2c5ff8b1a6` 的 `script/guard/check.ts:312–314` 明确拒绝删除已初始化的 `counts["unneeded-guards"]`。
2. 父基线该字段原有 **162 条记录**；当前 `script/guard/baseline.json:93` 只保留空对象。
3. 旧检查器按具体记录读取允许数，缺项为零；空对象也通过其基线格式校验，见父版本 `check.ts:273–276`、`:412–418`。
4. 当前检查器在 `script/guard/check.ts:597–605` 过滤非架构字段，因此该标记不参与当前身份放行。

§20、§36 已记录这项交付调整。它保留既有序列化合同，没有增加检测算法、豁免额度或失败恢复机制。

## Primary-path and fallback verdict

**通过。**

原有“可信 policy → 同分析器双快照 → 身份／函数超额比较”主路径保持不变。旧 C2 继续执行，候选规则继续追加约束。

保留空标记属于对实际旧消费者的格式兼容；失败后另寻成功结果的路径仍为零。

## Code quality verdict

**通过。**

本轮验证：

- 全任务 `git diff --check` 通过。
- 对照 Git diff，确认此前审定的生产／测试源码保持一致。
- 确认存档的 trusted baseline 与固定父提交 baseline 的 Git blob 完全一致。
- 实际运行当前检查器，将修改后的 baseline 与该父基线比较，结果为 **0 错误、0 提示，exit 0**。
- 复用上一轮已核验的 **143 pass、0 fail、519 assertions**、真实 Gate stop、类型检查和格式检查证据。

文件与源码预算仍为 **22／32 个非文档文件、870／950 行生产／工具净增、621／650 行测试净增**。baseline 数据单列，不抵扣源码预算。

旧父版本 C2 的兼容性本轮通过直接读取源码核验；合并后的真实提交检查仍需在交付阶段完成。

## Release verdict

**APPROVE — 当前 R6 工件及本轮完整任务 diff，包括 `script/guard/baseline.json:93` 的空初始化标记。**

完成单提交交付前，仍须落实：

1. 同步 NB-05 的当前交付说明，原样保存历史审计记录。
2. 按 canonical §36 合并本任务提交，保留其他会话的 index 与工作区内容，并执行正常 hooks；可信父 policy 和候选检查均须通过。
3. 验证最终只有一个任务提交，其唯一父节点为：
   `2c5ff8b1a6d8cdcef79902fcaa0cfae7684339bc`。
4. 核对该提交相对父节点恰好包含已审的 **24 个任务路径**，源码与已审版本一致，baseline 仅增加上述零额度标记。
5. 核对无关暂存及工作区内容保持原样，再记录最终 commit ID 和交付验证结果。

当前本地 tracking 比较为 **0 behind／3 ahead**，尚未形成目标单提交；本轮批准的是当前实现 diff，交付终态仍待上述验证完成。
