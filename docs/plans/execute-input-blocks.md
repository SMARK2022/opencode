# Canonical Implementation Plan: Execute Input Blocks

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 本会话两条 Input Blocks 要求、GOAL generation 1、R1 审计后用户补充（最新上游源码），见 §1。
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-18

唯一实施规格，固定 R1 之前的 HEAD：09b5e6ee559e0f8a228805d842bb50fff666d44b。C = packages/codemode，O = packages/opencode。聊天和旧审计不能授权实施。

## 1. Verbatim Requirement

> OK 下面你来完整进行相应的Input Blocks 的完整检查，看看大概在现有架构上如何以更为精准的架构和合理的兼容性（以后的部分工具都能泛化的接受到收益而无需过多声明）
>
> 大概修改多少文件以及大概多少行的生产和测试
>
> OK，那你现在可以去进行相应的调整。那我对你的要求是要求你新增的行数不得超，生产代码不得超过240行。然后同时相应的修改行数按照我的理解，你应当不超过320行。然后相应的生产代码修改文件数量我觉得也卡在6个以内，尽量避免去进行过度的一些调整啊，增长啊等等内容。然后测试代码的设计文件最多4个，新增行数最多320行。然后请注意，对于 prompt 层面的内容，你的修改应当保持克制，就是不要去过度地进行怎么怎么样修改。但是按照我的理解，这个 input blocks 的能力应该是非常重要的。你也可以去看上游的这 prompt 到底是如何去增加以及支持的，我们可以直接照搬他们现有的，精准是现在的。因为有的时候他们可能经过多轮迭代，他们的那个 prompt 可能会迭代得更好。所以你如果直接去提一个，就是造轮子这个东西呢，可能提的东西反倒不如上游已经经过验证的。然后你可以结合我们当前的内容去进行部分的一个调整，或者比如说有一些接口我们可能不太一样啊，怎么怎么样，就进行部分的一个精准的一个替换调整就 OK。
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>
>
> ## GOAL 合同
>
> - 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
> - skills 和文档按阶段即时加载，禁止开局一次性读取全部内容。
> - 审计材料只由 `adversarial-auditor` subagent 加载；primary agent 不预读、但要自查。
> - 阶段加载的 policy、skill、template、仓库指令和 canonical plan 是权威依据。
> - 门禁未满足时，主动执行最小检查、隔离实验或方案修订；满足后推进下一阶段，避免停在“证据不足”或重复取证。
> - 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞在两个连续 eligible GOAL turns 中保持不变且无法继续推进时，才在第二次标记 `blocked`。
>
> ## 第一性门禁
>
> - “完整”覆盖证据证明受影响的 interface、producer、consumer、调用链和行为映射，不等于扫描整个仓库。无法绕过的上游保证不得在下游重复实现，speculative 边界不得驱动代码或 blocking finding。
> - 默认修复 primary path 的 first divergence。禁止 A -> B -> B1/B2/B3、平行实现、catch-and-success 和临时 fallback。只有用户原文明确要求时才允许精确 rollback，且不得成为失败后的备用成功路径。
> - 必要增强可由 invariant、仓库规则、真实 compatibility、reachable safety risk 或 threat model 证明，无需逐字对应用户原句，但须归属正确 owner、保持必要范围并具备行为验证。speculative defense-in-depth 禁止。
> - 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构。采用仓库最自然、内聚且足以承载需求和必要安全性的设计。
> - 每个 production concept 必须映射到用户需求、既有 invariant、仓库规则或真实安全/兼容证据，并说明现有逻辑为何无法承载。diff 大小不能替代完整性判断。
> - 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> - Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
> - 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。
>
> ## 阶段 1：构建 Canonical Plan
>
> ### 此时加载
>
> - `first-principles-planning`，并按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 和适用的 `AGENTS.md`。
> - bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`。
> - 仅在设计 test seam 和 behavior slice 时加载 `tdd`。
> - 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。
>
> ### 产物和门禁
>
> - 从当前仓库重新调查，不把旧方案或旧审计当作已确认事实。仓库内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；在用户许可范围内，可用临时脚本或内存副本进行隔离验证。
> - bug 类任务必须建立并实际运行能够捕获用户原始症状的 red-capable feedback loop。没有该信号时不得仅靠源码阅读猜根因，应继续构建信号或记录真实环境阻塞。
> - 送审前验证方案的关键假设和用户明确的方案验收要求；需要执行才能确认的内容应完成隔离实验，在 plan 中记录结果与验证范围。
> - 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
> - forward mapping：requirement/invariant -> owner/path/file/test。reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为没有 executable path、行为测试或明确 unverifiable reason 时不得提交；引用位置、估算和重复证据不构成映射缺失。
> - 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。
>
> ## 阶段 2：独立方案审计
>
> ### Primary Agent
>
> - 只调用 `adversarial-auditor`、发送 handoff、接收并原样记录 verdict。
> - 不加载 `adversarial-audit`，不发送自评、问题猜测、设计辩护、建议审计范围或“已经检查过”的声明。
> - handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。
>
> ### Auditor Subagent
>
> - 本轮开始时自行加载 `adversarial-audit`、policy 和必要仓库证据。
> - 按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。
>
> ### Blocker 复议
>
> - 收到 blocker 后，先核对其对应的用户需求、必须保持的行为和具体后果，再决定是否修正，不要上来就认为是自己的问题。
> - 若问题由候选设计引出，先评估设计是否是用户要求的，简化或直接改进现有路径能否解决，避免为了保留候选方案逐层追加修补。
> - 若问题本质上是审计员的过度边界审计，复用同一 `task_id`，引用 plan 与仓库证据请 auditor 复查，保留原结论直至复查完成。
> - 对 reachable 但不在用户提及内的问题，若改动不比 baseline 差时，请复议并给出改动前 baseline 的行为，让 auditor 按 policy 改判为 `Follow-up`，记入 plan 的 Follow-up 表，不进入 invariant，也不顺手修复。
> - 复议消息提供事实和引用，auditor 的复查结果作为本轮最终 verdict。
> - 用户明确更新需求时，将原文与来源同步到 plan；若方案实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。
>
> ### 放行
>
> - 经 policy 证实的 blocking finding 要求修订同一 plan、递增 revision、填写 Revision Delta、清空 approval，并按原始需求和完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或触发重审。
> - 最多 6 轮，每轮使用同一材料性标准，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续调用失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽后 blockers 仍保持 blocking，并作为开放决定交给用户。
> - exact revision 仅在获得 `No blocking findings` 和 `APPROVE` 后，才原样记录 verdict，设置 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
> - `approved-plan-only` 在完成逐项终态审计后标记 GOAL `complete`，不得实施代码。
>
> ## 阶段 3：按批准 Revision 实施
>
> ### 此时加载
>
> - 仅在目标包含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续执行 `tdd`。
> - bug 类任务继续使用既有 `diagnosing-bugs` feedback loop。
>
> ### TDD 和修改边界
>
> - 实施前重读批准范围；相关 interface、producer/consumer、invariant、owner、tests 或 file plan 漂移时停止并重审，不覆盖、不回退、不夹带无关 worktree 修改。
> - 建议由主 agent 自行实施；若通过 Task 委派 subagent 编辑，主 agent 必须在编辑完成后检查代码质量和风格。
> - 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；只执行 approved repair/rollback，保持既有质量和安全约束并删除淘汰 workaround。
> - 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。
>
> ### 注释和验证
>
> - 注释按 policy 的 Comment Rule：只在读者无法从命名、类型或测试得知原因处写中文注释；不写复述代码和任务历史（issue/PR 号、revision、INV 编号、日期、事故），不用注释为被禁止的写法辩护。
> - 从最窄测试扩展到适用的 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，并记录命令、目录、结果和修正。
>
> ## 阶段 4：独立实现审计
>
> - implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项。设置 `Status: implementation-audit-required`，未经 revision 不再 material change。
> - primary agent 只发送原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发送实现辩护、自评、怀疑点或缩减范围。
> - auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及其直接行为路径；触碰文件不等于整个文件进入范围，也不得接受 primary 缩小实际 diff。
> - 复议后仍保留的 blocker 必须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽仍有 blocker 时标记 `blocked`，不得 `complete`。
> - 只有实际 diff 获得 `No blocking findings` 和 `APPROVE`，且测试、验证、责任边界和 workaround 删除全部通过，才能原样记录 verdict 并设置 `Status: verified`。
>
> ## 可选 Commit
>
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
>
> 1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
> 2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
> 3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
> 4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
> 5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。
>
> ## 最终证据
>
> - 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单内容、全部审计轮次、剩余风险/未验证项及每个改动的必要性。
> - token budget、turn 结束、部分成果或总结文本都不能证明完成。仍有 required work 时保持 GOAL active。

> 请注意一点，我的理解是这样的，尽管上游可能提出这个东西就发了一个 commit，或者几个别的 commit，但是它后面可能有陆陆续续的有一些调整。所以我希望，或者说我建议是说，你可以适地，针对于一些具体的一些情况，你也可以去结合当前现有的上游的最新版的一个文件，或者说最新版的这些源码文件进行分析即可。

## 2. Explicit Non-Goals

仅增加 Execute 开头原始输入块。无 Freeform/CFG、String.raw、grep 参数、逐工具开关、独立工具传输、通用全局注入、持久化或全局源码映射重写。保留已有单围栏规则；输入正文含 Markdown 围栏可用裸脚本提交，不新增嵌套外层围栏剥离。无用户要求的回滚。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| AGENTS.md、C/AGENTS.md | 包内命令、受限解释器、显式工具树、参数合同和宿主分权；无新增依赖、any、断言绕过或别名导入。 |
| O/AGENTS.md、O/test/AGENTS.md | Effect、真实临时实例、既有 harness；按包运行测试。 |
| CONTEXT.md、docs/adr/README.md、0001-triage-labels-and-team-assignment-coexist.md | 模型回执与会话状态归原 owner；唯一 ADR 管分派，无相干 ADR。 |
| .opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md、docs/guides/workflow.md | 来源、单路径、全范围独立放行、基线断言门禁。 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| C/package.json、O/package.json、C/src/index.ts、C/src/codemode.ts:51,84,171-198 | 包入口、code 为字符串，单次和复用执行都到 executeWithLimits，只有本地宿主依赖此包 | observed |
| C/src/interpreter/{runtime.ts:120-183,268-322,688-774,939-960,2329-2359,3394-3461,3483-3634,model.ts:32-64,210-219} | TS 转译、Acorn、八项 AST 缓存、快照、作用域、闭包、位置、错误和清理 | observed |
| C/src/{tool-runtime.ts:29-37,187-189,319-330,791-826,tool-schema.ts:263-288,code-mode.txt} | 描述、保留键、参数归一化和唯一解码入口 | observed |
| O/src/tool/{registry.ts:253,287,code-mode.ts:73-85,162-183,246-419,execute-environments.ts:51-101} | 同一租约串行、原始源码、审查、工具和输出 | observed |
| O/src/session/{tools.ts:212-287,621-677,message-v2.ts:891-978}、O/src/permission/{index.ts:326-403,precheck.ts}、packages/core/src/permission/precheck.ts:228-260 | 审查收到源码与实参，原工具授权、补丁删除分类及历史回放 | observed |
| C/test/codemode.test.ts:850,1890,2274-2394、O/test/tool/code-mode.test.ts:144,445,637、O/test/session/execute.test.ts:474,528,610,1379,2159 | 冷加载、位置、状态、参数、审批、公用测试入口 | observed |
| upstream/dev e5d6b2769452a1043975da2828190c829e465f56 packages/core/src/codemode/{input-blocks.ts:6-60,tool.ts:171-183,259-264,1036-1063}、src/automation/code.ts、test/{codemode.test.ts:137-252,tool-execute.test.ts:178} | 以完整当前源码、测试为准；与 297acbc9a6fc51a54fa0cf38cca8b8b9f32c52ba 上述文件逐一比对一致。真实引导、标签和换行；全行扫描与特殊键不适合本地 | observed |
| .opencode/references/effect-smol/packages/effect/src/Effect.ts、§18 Bun 探针 | 既有 Effect 成功值通道、语义与基线信号 | observed |

## 5. Current Behavior

模型 JSON 解码后的 code → 既有单层围栏规范化 → 环境租约内先发 durable ID → 预跑副本（500ms、空工具结果）→ host.begin(code, observed) → 真环境和真实叶子权限 → 收口、错误或结果回执。两次调用 CodeMode.execute；库另有 make().execute。程序未经分离就进入 TS 包装转译和 Acorn。用户变量、闭包可以跨次，Execution 只活当前根执行；取消、超时及子任务清理由原 scope 负责。父消息保留原始输入，子记录持有真实工具参数。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 有/无开头声明的源码，空块、多块、CRLF、模板、正则 | 模型或库调用方 | 字符串，非 JS 字面量 | 两个库入口及宿主 | C 源码准备 | contracted |
| 标记有效但缺结束、重复、受限名，声明行不完整 | 同上 | 不校验声明格式 | 编译前 | C 源码准备 | reachable |
| 旧脚本在模板中含标记或已有 inputs | 用户/旧闭包 | 可复用环境 | 词法查找 | C interpreter | observed |
| 预跑和真实工具、同源码不同正文 | 宿主 | 同环境租约但不同执行 | begin、invoke、工具验证 | O、C | reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 块只作字符串；多个、空、原始换行和标签按 §10；普通正文不被改写 | 输入要求及上游 | 当前无块；单次/复用等价 |
| I2 | 声明错误按原行 ParseError，块中代码不得执行；后续位置不因块被删除而前移 | §18 | TS source diagnostics |
| I3 | 本次 inputs 不隐式进入长期环境；显式保存值可复用，旧同名数据不得误传 | 两类根和闭包 | 环境保留与重声明 |
| I4 | 审查见完整原文和预跑所得参数；运行独立，不跳过权限，原工具无新增声明 | 宿主、precheck | single JS and TS fences、patch deletion |
| I5 | 依据最新版源码而非单个提交，只加上游式用法和本地有效示例；遵守文件行数和验收/提交约束 | §1 | 目录到模型测试及 Git |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1,I2 | 原始文本和程序未经区分就交给 parseProgram；注释后合法语句可执行，正则无效字符报错 | CodeMode 源码输入 | §18 直接复现 |
| I3 | 解释器没有单次数据绑定；拼接顶层 const 会写入 roots.bindings | Execution 与解释器 | 复用探针 |
| I4 | 预跑、真实调用各自直接消费 code，叶子只收 JS 求值结果 | O 宿主 | 调用路径及工具探针 |
| I5 | 唯一描述源不含块示例 | code-mode.txt | 原描述 |

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why here | Why not another module |
| --- | --- | --- | --- | --- |
| 解析和诊断 | C 输入模块 | 源码→程序及只读条目或 Failure | 第一个理解块的地方 | provider 只交付普通 code，叶子已太迟 |
| 准备并复用 | C CodeMode 与 O 宿主 | 一份准备结果供两种工具树 | C 持有语义，O 持有审批 | 不给模型暴露新参数 |
| 绑定和旧状态 | C Interpreter | 跟随本次 Execution | 旧闭包由当前执行调用 | 环境与缓存都跨次 |

## 10. Single Approved Primary-Path Design

1. 在 C 增加单一同步解析函数。对普通代码无标记快速原样通过。只扫描源码开头连续的空白行和输入块声明区，遇普通正文即结束，不扫描模板、注释正文或中途声明。以独占行 // @input: name <<'END' 开始；开头水平空白、空格松紧、双引号和无引号标签同上游，名与标签用 ASCII 标识符形态（含 $ 和 _）。声明区的 // @input: 前缀保留，格式错误、重名、isBlockedMember 所列名、无闭合统一失败。无其他前缀保留。扫描只向前；首个精确同名独立行闭合，不接受缩进或注释作为结束。保留块内 LF/CRLF、空格、反引号、插值和反斜杠；仅去掉闭合前的分隔换行，额外空行表示尾换行。空内容为普通空串。块正文中形似声明的行也只是数据。
2. 返回剥离后的源码及其首行之前去除的行数 offset（含声明区空行），只把剩余正文交给原 TS 转译。parseProgram 的 TS 报错来源行加 offset，在转译后、Acorn 解析前为 JS 前置 offset 个换行；AST 缓存键统一包含 offset 和程序正文，不含块文本。无块和内置 fetch 工厂 offset 为 0。这样不依赖 TS 保留注释或空行；只承诺相对同正文增加块行偏移，不改变普通 TS 擦除多行类型时的基线行为。纯块无正文走空代码失败。声明错误用原 Failure、ParseError、原行列、空 toolCalls，不把原文拼进程序。保留 TS 延迟导入。
3. 两个库字符串接口不变，共用该解析器，已分离结果供内部 executeWithLimits 使用；不向公开 options 开放任意 bindings。C 对宿主仅增加 CodeMode.prepare(code) 操作，成功以封装的 execute(options 去掉 code) 复用同一份解析结果与现有单次工具准备逻辑，失败直接返回 Failure。宿主在 durable 发布后、预跑前准备一次；非法块走原错误回执，不启动预跑、审批和叶子。合法时两次使用独立执行选项，原 host.begin 仍接收含块的去外围栏源码和可观察实参；不因普通探针运行错误阻断原有流程。保留真实叶子权限、hooks、原输入记录、信号和预算。
4. inputs 为当前 Execution 上可选的不可重绑 Binding，每次从私有条目构造独立无原型数据对象，按普通受限数据读取；无需宿主对象、字符串替换或跨次 globals 持有。resolveBinding 在正常词法查找未命中时解析当前 inputs；内层局部按已有 JS 遮蔽。若有块且环境已有顶层 inputs，在运行之前明确拒绝重名；在原 declare 的顶层路径显式增加有块时的 inputs 重名拒绝。无块用户 inputs 继续正常。旧函数自由引用读取本次有无 inputs，用户主动存下的值/别名遵循原规则。无跨次清理补丁。
5. 共享 description 仅加一段，取 upstream tool.ts:259 的句式，指明放在开头、行尾规则、仅免 JS 层转义，换成一个本地 tools.$opencode.grep({ pattern: inputs.pattern }) 正则示例。无额外工具声明。模型层参数仍为原 JSON。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 普通源码/已有围栏 | 已有 | pass-through / existing compatibility | 依原编译 | 主路径 | 原样 |
| 声明区→数据及占位→单次绑定→原执行 | 新 | primary-contract branch | 是 | 主路径 | 实施 |
| 格式、重复、保留名、缺结束和同名冲突 | 新 | primary-contract branch（输入/绑定拒绝） | 否 | 主路径校验 | 同一种失败出口，各自原错误合同 |
| 失败附位置 | 新 | diagnostic | 否 | 约 1/18，约 6% | 共享位置格式，无其他提示分支 |
| 失败后再跑原脚本 | 无 | forbidden fallback | 无 | 0 | 禁止 |

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why superseded | Delete or collapse location |
| --- | --- | --- | --- |
| 两次分别传源字符串 | 原来无拆分 | 主机需同源 | O/src/tool/code-mode.ts 两处换用同一 prepared execution |
| 无其他现存 workaround | 普通 JS 转义是语言合同 | 无需删除 | 不改叶子 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| I1 通用文本 | raw→prepare→JS→现有 schema | P1-3 | T1,T3,T4 |
| I2 非执行及行号 | 声明校验→行偏移→原 TS | P1-4 | T1,T2,T4 |
| I3 单元 | Execution→词法 lookup | P3 | T3,T4 |
| I4 兼容/授权 | prepare→probe→begin→invoke | P2-4 | T4,T5 |
| I5 提示/限额与合同 | description→模型 | P5 | T6、§18/19 机械核算、两轮独立门禁 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 开头扫描、标签匹配、保留换行、名称校验 | I1,I2 | 上游语法、模板探针、已有保留键 | TS 只识别 JS；全文件逐行匹配会改写字符串 |
| 显式行偏移、缓存键含偏移、共享定位失败 | I2 | §18 | 转译丢弃前导空行与部分注释，缓存中的 AST 已含位置 |
| prepare 封装、共享运行参数路径 | I1,I4 | 两个不同工具树 | make 固定工具树，不能在预跑和真实执行间共享同一源准备 |
| 当前 Binding、顶层冲突校验、每次新数据 | I3,I4 | 词法根/闭包、探针可写 | globals 和 bindings 都被保留，审查须独立 |
| 宿主接线和描述 | I4,I5 | begin 和唯一说明 | 叶子与编译器均不生成模型说明 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility | Expected line delta |
| --- | --- | --- | --- |
| P1 C/src/input-blocks.ts | add | 纯解析、校验和行号 | +45–70 |
| P2 C/src/codemode.ts | modify | 准备操作和字符串入口共用 | +12–28 |
| P3 C/src/interpreter/runtime.ts | modify | 分离源编译和当前 Binding | +18–35 |
| P4 O/src/tool/code-mode.ts | modify | 两阶段复用和原错误返回 | +4–12 |
| P5 C/src/code-mode.txt | modify | 单个本地示例 | +5–7 |
| C/test/codemode.test.ts | modify | T1-3 | +60–90 |
| O/test/tool/code-mode.test.ts | modify | T4 | +30–50 |
| O/test/session/execute.test.ts | modify | T5-6 | +20–35 |
| docs/plans/execute-input-blocks.md | add | 唯一方案和审计证据 | 文档 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why pre-R1 fails | Minimal green | Regression protected |
| --- | --- | --- | --- | --- |
| T1 | 两个库入口返回包含模板、正则、标签和 CRLF、尾换行、空块的独立期望值 | 原文交给 TS | 分离、行偏移、单次数据 | 已有工具传参、普通模板内标记 |
| T2 | 诊断集合含原始位置、无执行；TS 错误及紧接同一行 type 声明的运行错误按 3/5 行前缀分别定位，复用同正文不混位 | TS 误读正文或执行其中的操作 | 输入校验与行号 | 不执行文本、无重试 |
| T3 | 跨单元组合观察显式留存、新内容、无块状态及顶层冲突 | 无此数据源 | 词法冲突规则和执行隔离 | 原同名变量/旧 helper |
| T4 | 真实 CodeModeTool 以围栏块审查原文、拿到完整实参、两次执行各自变更输入且无污染，错误块不下发 | 宿主无块及拒绝时序 | 共用 prepare、在原回执通道失败 | 宿主 begin/invoke 和无副作用 |
| T5 | 会话实际工具用块传普通参数，验证子调用或文件结果 | 原会话无法消费 | 同一工具树，沿用 T4 路径 | 通过真实 Session 测通，现有删除预审回归 |
| T6 | 提供给模型的真实 description 有可用输入块指引 | 原描述无此内容 | 上游措辞和本地示例 | 原指引仍保留 |

T1-3 逐项先红后绿。T4 先在原基线和库变更后分别核实：若纯库支持已使正常工具转绿，仍用错误声明被提前拒绝的可观察行为做宿主红点。T5 与 T4 同一接线先在未实施的基线上验红，已被相同生产修改覆盖则只回归，不加第二条路径。新断言只保留在原始基线失败的行为；旧行为通过既有测试或结合新块的同一个结果观察，独立兼容探针不加入测试。测试只走公开入口与返回值、审批观察或实际工具效果。

## 17. Comments

仅对前导块边界、转译后恢复前缀偏移和跨预跑的可变数据隔离中不直观的原因用中文说明。

## 18. Verification

本项是新特性。以下探针在 C 经 bun -e 使用真实 CodeMode、Effect 和内存 Tool 已执行。最小反馈（C）：

    bun -e 'import {CodeMode} from "./src/index.ts"; import {Effect} from "effect"; const raw=String.raw`\bfoo\s*\(`; const r=await Effect.runPromise(CodeMode.execute({code:`// @input: pattern <<END\n${raw}\nEND\nreturn inputs.pattern`})); console.log(r); if(!r.ok||r.value!==raw) process.exitCode=1'

同一原文经 tools.test.use(inputs.pattern) 实测基线 ParseError source line 2, column 1，退出 1；合法标记工具行会实际触发 payload ran 和 missing tag 两次内存记录。传普通字符串给真实 Tool 的快照与真实两次均精确返回；三空行+return missing 报行 1，三行 // 占位在 LF/CRLF 报行 4，TS 错误也报行 4。原环境顶层 inputs 与跨次 helper 均读 23；构造键被拒；多行模板里的整段标记作为普通字符串保留。输入为已解码 code；未调用外部模型。

C 包追加隔离实验：bun -e 以内存脚本分别给 return missing;、type Note = string; return missing;、type Note = string; 后换行的 return missing;、const x = ; 传入三行 //。原运行时报告 4/1/1/4。改用与 runtime.ts 相同 TS 包装选项和 Acorn，对纯正文转译后给 JS 添加 3、5 个换行并对 TS 源码诊断单独加偏移，四组均得到 4、6。类型声明自占一行时，仅保留相对原正文偏移。真实 CodeMode 基线以 undefined 为标签、1 为正文时前三例均报 4。最新上游文件以 git ls-remote upstream refs/heads/dev 取 SHA、按 SHA 读取五文件并和前次比较；没有采用首发提交替代现状。

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| bun test test/codemode.test.ts -t 'input block' | C | T1-3；逐个缩小匹配 |
| bun test test/tool/code-mode.test.ts test/session/execute.test.ts -t 'input block\|execute catalog reaches' | O | T4-6 |
| bun test | C | 全包 |
| bun test --timeout 30000 --only-failures test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/session/execute.test.ts test/permission/execute.test.ts | O | 真实入口、预审、回执、环境和中断 |
| bun typecheck | C、O 各自 | 类型 |
| git diff --check 09b5e6ee559 -- packages/codemode packages/opencode/src/tool/code-mode.ts packages/opencode/test/tool/code-mode.test.ts packages/opencode/test/session/execute.test.ts docs/plans/execute-input-blocks.md；同路径 --numstat | 根 | 新文件显式纳入后按路径核算；核验无关 staged 条目，verified 后按 §1 提交 |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added / modified / deleted | 2 / 7 / 0 | 含一份独立方案文档 |
| Production lines | 5 文件约 +86–152 | 含 prompt；硬限 ≤6 文件，新增 ≤240，增删 ≤320 |
| Test lines | 3 文件约 +110–175 | ≤4 文件，新增 ≤320；代码整体也争取增删 ≤320 |
| Generated lines | 0 | 无协议或生成源变更 |

## 20. Real Risks and Open Decisions

首个独立标签即终止，正文须选择未出现的标签；保留区外文字按既有 JS 语义，不在正文插块。JSON 外层转义仍由原接口负责。临时环境验证不承诺真实模型采纳率。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:126-161`；实测 `type Note = string;\nreturn missing;` | 无输入块时原本就报告第 1 行，实际语句位于第 2 行。属于既有通用 TS 映射问题，保持 §2 非目标范围 | Plan R1 |

### Rejected Speculation

无独立扫描入口需要同时改变；未发现新工具需要专门 schema、注册标记、存储或协议变更。

## 21. Audit Contract

只以 §1、原始基线和当轮实际工作树为据。按 policy 全范围独立核验生产责任、权限、路径、基线可失败行为、质量和文件预算，缺失从原始基线到目标的必要设计或未经批准的实施须 BLOCK。复审遵循 Re-audit Rounds；方案至多 6 轮，实现至多 3 轮，调用连续失败 3 次记 independent-audit-unavailable。每次 verdict 原文登记，实质调整清空批准并升版。仅 exact revision 获 No blocking findings 与 APPROVE 才放行。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | §1/4/7/10/13–20 | B-01 改显式偏移，N-01 明确声明冲突，补用户最新上游依据 | 未增加文件或 invariant；删除注释占位，新增偏移维度、同正文不同位置测试 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01 | N-01 | BLOCK | ses_d7b2c8faeffel3PRrCTEv9PfOo |
| 2 | R2 | yes | 无 | 无新增 | APPROVE | ses_d7b2c8faeffel3PRrCTEv9PfOo |

## Blocking findings

### B-01 TypeScript 擦除首个类型声明时会一并丢失输入块占位行

- **Violated invariant:** I2，输入块分离后，后续程序的错误位置必须保留输入块所占的行数。
- **Evidence class:** observed
- **Producer and execution path:** 模型或库调用方提交开头包含输入块、正文以 TypeScript 类型声明开头的程序 → 输入块替换为 `//` 占位行 → `transpileModule` → Acorn → 运行时错误定位。
- **Source evidence:** `packages/codemode/src/interpreter/runtime.ts:120-161`、`packages/codemode/src/interpreter/model.ts:210-218`。通过真实 Execute 入口独立验证，三行 `//` 后接 `type Note = string; return missing;`，实际报告 `Unknown identifier 'missing'. (line 1, col 8)`；去掉类型声明，同样三行占位则正确报告第 4 行。
- **Canonical-plan evidence:** `docs/plans/execute-input-blocks.md:182,207,244,268,286`，§10.2 选择每行 `//` 作为保行机制，§18 的实验仅覆盖紧接普通可执行语句的情况。
- **Responsibility owner:** CodeMode 源码准备与转译边界。
- **Concrete behavioral consequence:** 第 4 行的运行时错误指向第 1 行输入块声明，丢失全部三行输入块偏移。即使类型声明和实际语句位于同一行，问题仍可复现。
- **Pre-R1 baseline behavior on the same path:** 原始程序 `// @input: note <<undefined\n1\nundefined\ntype Note = string; return missing;` 实测报告第 4 行；按候选方案替换前三行为注释后报告第 1 行，构成可观察回归。另以正则正文 `\bfoo\s*\(` 和普通 `END` 标签验证，原始基线在第 2 行发生 ParseError，可用于构造符合基线要求的 T2 回归断言。
- **Round basis (later rounds):** 首轮全范围审计。
- **Minimal correction direction:** 在现有源码准备与转译路径上使用不依赖 TypeScript 保留前导注释的输入块行偏移机制，验证首条类型声明被擦除时的运行错误位置，无需引入通用 source map。

## Non-blocking findings

### N-01 顶层冲突检查的措辞应当更精确

`docs/plans/execute-input-blocks.md:209` 写明“同次顶层声明 inputs 由原 declare 拒绝”。`packages/codemode/src/interpreter/runtime.ts:3394-3407` 当前仅检查 `currentScope()` 中已有的绑定，独立存放于 Execution 的绑定不会自动参与判断。§14 已明确规划顶层冲突校验，P3 和 T3 也已覆盖对应责任与行为；实施规格宜明确由现有 `declare` 路径承接该判断，避免误解为原有判断可以直接满足要求。

## Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:126-161`；实测 `type Note = string;\nreturn missing;` | 无输入块时原本就报告第 1 行，实际语句位于第 2 行。属于既有通用 TS 映射问题，保持 §2 非目标范围 | Plan R1 |

## Rejected speculation

- 无需为未来工具逐个增加 Input Blocks 声明或配置。现有参数归一化、数据复制及工具解码路径可以直接承载字符串。
- 无需照搬上游对整个程序的逐行标记扫描。现有模板字面量可以包含标记文本，限定开头声明区具有具体兼容性依据。
- 无需允许 `__proto__`、`constructor`、`prototype` 作为输入名。`packages/codemode/src/tool-runtime.ts:187-189,322-327` 和解释器成员读取已有真实限制。
- 无需增加第二套解析、碰撞后重试、通用全局注入或持久化机制。

## Requirement and traceability coverage

审计范围为 `docs/plans/execute-input-blocks.md` **R1**，固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b`，覆盖全部五个生产文件、三个测试文件及其直接调用链。

| 需求 | 审计结果 |
| --- | --- |
| I1 通用原始字符串输入、多块、空块、换行及标签 | P1–P3、T1/T3/T4 映射完整。上游语法和本地数据边界有依据。 |
| I2 非执行、声明错误、后续位置 | 声明校验路径合理；运行时保行机制存在 B-01。 |
| I3 单次绑定、环境复用、闭包及冲突 | P3、T3/T4 覆盖；旧闭包使用当前 Execution 的路径可达，见 `runtime.ts:2344-2348`。 |
| I4 预跑、审批、实际工具权限 | P2–P4、T4/T5 覆盖。`packages/opencode/src/tool/code-mode.ts:283-389` 和 `packages/opencode/src/session/tools.ts:227-282` 支持该职责划分。 |
| I5 上游提示及修改预算 | 已核对上游 `297acbc9a6fc51a54fa0cf38cca8b8b9f32c52ba` 的 `packages/core/src/codemode/tool.ts:259-264`。本地 grep 示例符合 `packages/opencode/src/tool/grep.ts:27-44`；T6 具备真实模型描述观察入口。预计生产 5 文件新增 80–142 行，测试 3 文件新增 110–175 行，处于用户预算内，实际增删留待实现审计核算。 |

回归测试应继续遵守原始基线门禁。B-01 可使用包含无法作为 JavaScript 解析的真实输入正文与同一行 TypeScript 类型声明的组合用例，直接观察第 4 行运行时错误。

## Primary-path and fallback verdict

首次偏离位于原始输入正文直接进入 TypeScript 转译的边界。共享解析、宿主一次准备、两阶段独立绑定、原工具参数与权限入口构成单一执行路径，职责分配合理。

普通程序原样通过及既有围栏处理属于兼容合同；声明错误直接失败；预跑阶段保留已有观察语义。未发现新增备用成功路径。诊断面估算未显示超出预算。

B-01 阻止当前保行设计放行。

## Release verdict

**BLOCK — Plan R1，full-scope，1 项 blocking finding（B-01），1 项 non-blocking finding（N-01）。**

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision、记录 Revision Delta，并完成保行方案的隔离验证后重新全范围送审。

### R2

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。R1 的两项发现均已解决：

- **B-01（已解决）**：`docs/plans/execute-input-blocks.md:209,246,270,290` 改为显式行偏移。TypeScript 源码诊断直接恢复偏移，运行时位置在转译后、Acorn 解析前恢复，缓存键包含偏移和程序正文。该设计消除了前导注释随类型声明被擦除的问题。
- **N-01（已解决）**：`docs/plans/execute-input-blocks.md:211` 明确在现有 `declare` 顶层路径增加重名拒绝，符合 `packages/codemode/src/interpreter/runtime.ts:3394-3407` 的实际绑定机制。

## Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:126-161`；实测 `type Note = string;\nreturn missing;` | 无输入块时原本就报告第 1 行，实际语句位于第 2 行。属于既有通用 TS 映射问题，保持 §2 非目标范围 | Plan R1 |

该项已登记在 canonical plan §20，本轮维持原分类。

## Rejected speculation

- 逐工具增加 Input Blocks 声明、配置或专用参数解码器：现有普通字符串参数路径已经足够。
- 照搬上游全文件扫描及特殊成员名支持：本地模板字面量兼容性和受限成员规则要求采用已规划的局部调整。
- 增加通用 source map、第二套解析器、标签碰撞后重试或持久化输入绑定：均超出本次必要范围。

## Requirement and traceability coverage

本轮按原始需求及完整受影响接口复审 **R2**。固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b`，相关生产和测试文件相对基线无漂移。

| 需求 | 审计结果 |
| --- | --- |
| I1 通用原始字符串输入 | 通过。P1–P3、T1/T3/T4 覆盖解析、换行、标签及普通工具参数传递。 |
| I2 非执行、错误与位置 | 通过。显式偏移直接作用于既有转译边界；Acorn 在 `node_modules/acorn/dist/acorn.mjs:5495-5504` 按换行更新位置。T2 覆盖相同程序正文、不同输入块行数及类型声明擦除。独立复现确认两种前缀的原始基线均在第 2 行解析失败，具备有效红点。 |
| I3 执行隔离及环境兼容 | 通过。当前 Execution 持有绑定，原词法查找和闭包调用路径保留，顶层冲突有明确处理。 |
| I4 宿主预跑、审查与实际授权 | 通过。P2–P4、T4/T5 保持完整源码审查、独立数据对象、原工具验证和权限入口。 |
| I5 上游提示与修改预算 | 通过。P5、T6 覆盖真实模型说明；预计生产 5 文件新增 86–152 行，测试 3 文件新增 110–175 行。实际增删在实现审计核算。 |

**最新上游核验**：独立执行 `git ls-remote upstream refs/heads/dev`，确认远端当前 HEAD 为 `e5d6b2769452a1043975da2828190c829e465f56`。核对该提交的解析器、模型提示、预编译入口、REPL 绑定与测试，并比较 R1 使用的版本，五个相关文件无差异。R2 以最新版源码为依据，保留上游提示的核心措辞并适配本地 grep 接口，符合修改克制的要求。

Revision Delta 与实际方案一致。新增的偏移及缓存键维度直接解决 B-01，未增加生产文件、独立解析路径或通用映射系统。

## Primary-path and fallback verdict

通过。原始源码在 CodeMode 输入边界统一分离，宿主一次准备，预跑与真实执行独立绑定，结果沿现有工具参数、权限和回执路径交付。

无块源码属于原样通过；已有外围栏属于真实兼容合同；非法声明直接失败。未引入备用成功路径、重复解析算法或权限绕行。诊断面估算符合预算。

## Release verdict

**APPROVE — Plan R2，full-scope，0 项 blocking findings，0 项新增 non-blocking findings。**

本次放行仅适用于 `docs/plans/execute-input-blocks.md` 的准确 R2。可原样登记本轮 verdict 并执行以下状态转换：

```text
Status: approved
Revision: R2
Approved revision: R2
Implementation allowed: yes
```

实际实现仍须通过批准范围内的 TDD、包级验证、修改预算核算和独立实现审计。

## 23. Implementation Evidence

### Actual Files and Diff

基线 09b5e6ee559e0f8a228805d842bb50fff666d44b。git diff --numstat（新文件按路径 git add --intent-to-add 后纳入）：

| 文件 | 增/删 | 必要性 |
| --- | --- | --- |
| C/src/input-blocks.ts | 48/0 | 开头声明区分离与拒绝，原始串和偏移 |
| C/src/codemode.ts | 20/5 | 统一单次、复用入口及宿主准备操作 |
| C/src/interpreter/runtime.ts | 31/16 | 隔离数据、词法重名校验、缓存键、AST 收窄和执行位置 |
| O/src/tool/code-mode.ts | 6/6 | 单次准备，复用程序，保持含块审查 |
| C/src/code-mode.txt | 6/0 | 上游式标签与换行说明，改为当地 grep 合同 |
| C/test/codemode.test.ts | 82/0 | 两入口、作用域、声明与位置 |
| O/test/tool/code-mode.test.ts | 38/0 | 审查原文、参数和隔离 |
| O/test/session/execute.test.ts | 31/0 | 实际 grep 命中、子调用输入、模型可见描述 |

生产 5 个文件 +111/-27（138），测试 3 个文件 +151/-0；代码总增删 289。另有本方案及原文审计记录，不计入代码。无生成物。未修改其他会话的暂存或未跟踪内容。

### Red-Green Test Evidence

- T5：在未改生产代码时 O 执行 bun test test/session/execute.test.ts -t 'input block regular expressions'，grep 子记录输入为 undefined；T1 后复测 1 通过，T4 后复测实际入参、1 个命中和审批均通过。
- T1：C 执行 bun test test/codemode.test.ts -t 'input blocks' 原始样本在第 2 行列 12 ParseError；加原始值拆分和执行绑定后以 'input blocks|keeps one-shot and reusable execution equivalent' 复测 2 通过。
- T2：C 同文件分别 -t 'rejects invalid declarations'（5 失败，错误种类、位置或拒绝缺失）、-t 'diagnostics retain the input prefix'（应报第 4 行、却报第 1 行）。补声明验证及 R2 位置恢复后分别以 'input blocks|TypeScript source diagnostics' 验证 11、12 通过。两类样本在原基线均被当作 JS 或先在输入行报错。
- T3：C 同文件 -t 'saved helpers see only current inputs' 顶层重名意外成功；独立旧绑定探针返回旧值 123。加现有绑定及声明路径的冲突拒绝后用 'input blocks|environment retains|new cells may redeclare|saved helpers' 验证 11 通过。未实施前输入行先发生未定义引用，无法得到新块及同名拒绝。
- T4：O 执行 bun test test/tool/code-mode.test.ts -t 'input blocks preserve review'，未闭合声明仍触发 begin；改为宿主一次准备后与 T5、原围栏和删除预审合跑 4 通过。原基线中的合法块正文不能直接作为 JS 运行。
- T6：O 执行 bun test test/session/execute.test.ts -t 'execute catalog reaches'，原模型描述缺示例；仅在公共描述源补一段和一个示例，按 §18 两个文件测试 3 通过。

### Verification Commands and Results

§18 命令已执行：C 聚焦 8 通过，bun test 全包 381 通过、0 失败；O 四个相关文件 176 通过、0 失败，覆盖预跑、MCP、原权限与中断。两包各自 bun typecheck 退出 0。根目录原基线到指定路径 git diff --check 通过（仅本地换行提示）。

### Original Feedback-Loop Result

C 原样重跑 §18 最小探针，ok=true，原样取得正则文本，退出 0。T1 和 T5 覆盖完整调用。

### Actual Secondary and Replacement Path Inventory

原样普通源码和既有围栏是合同通过路径；核心入口解析、校验、执行期绑定、预跑、审查与实际执行为同一语义路径。删除宿主两次分别送入字符串的旧接线。输入校验和同名拒绝均是主合同失败，位置格式化共用 invalid 诊断出口，约 1/18（声明扫描及校验、正文与偏移、缓存、当前数据及词法、准备和宿主准入等决策和状态转换），无替代成功、重试或回滚。

### 第一次实现审计后返工

B-01 已按原合同恢复 C/src/codemode.ts 复用入口调用时的 { ...options } 浅快照。C/README.md:442 和 R1 前基线第 197 行确认原语义。保持同一 R2 路径与预算；不为中间版本特有问题增加永久断言。C 隔离探针：

    bun -e 'import {CodeMode} from "./src/index.ts";import {Effect} from "effect";for(const code of ["const saved = 1; return saved", "// @input: x <<E\nraw\nE\nconst saved = inputs.x; return saved"]){const environment=CodeMode.createEnvironment();const options={environment,snapshotEnvironment:true};const preview=CodeMode.make(options).execute(code);options.snapshotEnvironment=false;const a=await Effect.runPromise(preview),b=await Effect.runPromise(CodeMode.execute({environment,code:"return typeof saved"}));console.log(a.value,b.value);if(!a.ok||!b.ok||b.value!=="undefined")process.exitCode=1}'

构造执行后再改变调用者选项，返工前输出 1 number、raw string（退出 1），恢复后 1 undefined、raw undefined（退出 0）。复跑 §18 最小探针通过；C 输入与单次/复用聚焦 9 通过，全包 381 通过；O 原四文件 176 通过；两包 bun typecheck 及 git diff --check 通过。

并行工作在 O/src/tool/code-mode.ts 额外加入一行 freeform 元数据（原 250 行之后），不属于本任务。首次完整回归在该行加入前完成，本次复跑包含该独立工作。§23 核算仅计本任务相对固定基线的实际改动，审计提供完整路径差异以区分归属。提交前遵守同路径冲突门禁。

### 提交门禁返工

首次隔离提交由正常 commit-msg 拒绝。script/guard/check.ts 的暂存检查在 P3 的导入和缓存变更处报告 no-unused-vars (DiagnosticKind)、no-unsafe-type-assertion (parsed as ProgramNode)。仅去除未用 type，让原有 Program 形状判断通过 TS 类型谓词向缓存及返回处传递收窄结果，不改变运行时检查、行为、接口、预算或范围。以同一 R2 进行实现复审。

在用户确认的隔离 Git 索引上执行根目录 bun script/guard/check.ts . --staged：7 个 TS 文件，0 错误、0 提示。重跑 C 的 input blocks、TypeScript source diagnostics 与单次/复用测试，14 通过；C 整包 381 通过，O 的 §18 四文件 176 通过，两个包各自 bun typecheck 均通过，最小探针及选项浅快照探针均退出 0。此次仅恢复缓存边界原判断的类型收窄并移除未使用导入，最终统计见本节开头。

### Remaining Unverified Items

未实测线上模型使用率、外部接口和全仓库所有包；范围内已用真实 CodeMode、会话测试与本地 grep。普通 TS 多行类型擦除映射维持 §20 Follow-up。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B-01 | 无新增 | BLOCK | ses_d7b177556ffe1fn7q2muaxS0q0 |
| 2 | R2 | yes | 无 | 同路径并行修改（提交门禁） | APPROVE | ses_d7b177556ffe1fn7q2muaxS0q0 |
| 3 | R2 | yes | 无 | 无新增 | APPROVE | ses_d7b177556ffe1fn7q2muaxS0q0 |

### Implementation R2 Round 1

## Blocking findings

### B-01 复用执行入口丢失调用时的选项快照，预跑可能写入真实环境

- **Violated invariant:** I3、I4，以及两个库执行入口的既有等价性。预跑只能操作环境副本，调用时确定的执行选项应保持有效。
- **Evidence class:** reachable
- **Producer and execution path:** 库调用方通过公开的 `CodeMode.make(options).execute(code)` 构造 Effect，在该 Effect 实际运行前复用并修改 `options.snapshotEnvironment`。`executeWithLimits` 延迟读取原对象中的选项，导致已经构造的预跑使用修改后的配置。该路径无需并发执行，也无需绕过类型检查。
- **Source evidence:** `packages/codemode/src/codemode.ts:52-58,79-82,209-213` 公开了可变的执行选项，本次修改移除了原来的对象展开；`packages/codemode/src/interpreter/runtime.ts:3539-3546,3644` 在 Effect 运行时读取 `snapshotEnvironment` 和 `environment`；`packages/codemode/README.md:149-157,442` 明确环境复用行为及 `CodeMode.execute({ ...options, code })` 与 `CodeMode.make(options).execute(code)` 的等价合同。
- **Canonical-plan evidence:** `docs/plans/execute-input-blocks.md:185-186,210-211,235-238`，I3、I4、§10.3–4、§13。批准方案要求保留原执行入口和预跑隔离，未授权改变执行选项的捕获时序。
- **Responsibility owner:** `packages/codemode/src/codemode.ts:212` 的复用执行入口。
- **Concrete behavioral consequence:** 下列公开调用路径中，当前实现会让预跑声明的 `saved` 留在真实环境。随后读取 `typeof saved` 得到 `"number"`。这一变化也影响完全不含 Input Blocks 的普通程序。

  ```ts
  const environment = CodeMode.createEnvironment()
  const options = { environment, snapshotEnvironment: true }
  const preview = CodeMode.make(options).execute("const saved = 1; return saved")
  options.snapshotEnvironment = false

  await Effect.runPromise(preview)
  const result = await Effect.runPromise(
    CodeMode.execute({ environment, code: "return typeof saved" }),
  )
  ```

- **Pre-R1 baseline behavior on the same path:** `09b5e6ee559:packages/codemode/src/codemode.ts:197` 通过 `{ ...options, code }` 在构造执行 Effect 时捕获顶层选项。随后修改调用方的选项不会改变已构造的预跑，真实环境中的 `typeof saved` 为 `"undefined"`。
- **Round basis (later rounds):** 实现首轮全范围审计；本次实际 diff 引入的既有行为回归。
- **Minimal correction direction:** 在复用入口保留原有的调用级选项浅快照，将已经分离的源码作为独立参数传递即可。用隔离探针核对行为，无需为原始基线中不存在的回归长期新增测试断言。

## Non-blocking findings

无其他发现。

## Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:127-164` | 原始基线中 `type Note = string;\nreturn missing;` 已存在运行位置前移。此次显式偏移正确恢复输入块占用的行数，通用源码映射仍维持原行为。 | Plan R1 |

维持 canonical plan §20 已登记的分类。

## Rejected speculation

- 为未来工具增加逐工具声明、专用参数解码器或配置开关。现有字符串、普通对象和工具 schema 路径足以承载 Input Blocks。
- 直接照搬上游全文件扫描。当前声明区限制有保护普通模板字符串的具体兼容性依据。
- 放开 `__proto__`、`constructor`、`prototype`。本地既有 `copyIn` 和解释器成员访问合同明确限制这些名称。
- 增加通用 source map、标签碰撞重试、第二套解析器或持久化输入绑定。当前需求无需这些机制。

## Requirement and traceability coverage

本轮按原始需求、完整 R2 方案、固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b` 审计了全部九个任务文件的实际变化及其直接行为路径。当前 Revision 与 Approved revision 均为 R2。

| 需求 | 审计结果 |
| --- | --- |
| I1 通用原始字符串、多块、空块、换行及标签 | 通过。`packages/codemode/src/input-blocks.ts:14-39` 统一分离原始数据，T1、T4、T5 通过普通工具参数和真实 grep 观察结果。 |
| I2 非执行、声明诊断及位置 | 通过。`packages/codemode/src/interpreter/runtime.ts:121-174` 在 TS 诊断及 Acorn 解析边界恢复偏移，缓存键包含偏移和程序正文。T2 覆盖同正文不同前缀及类型擦除。 |
| I3 单次绑定、闭包及环境兼容 | 当前输入绑定与词法查找符合 R2；复用入口的选项捕获存在 B-01。 |
| I4 宿主审查、预跑隔离、工具授权 | 宿主一次准备和两阶段独立输入对象符合 R2。`packages/opencode/src/tool/code-mode.ts:341-389` 保留含块源码审查；`packages/opencode/src/session/tools.ts:227-282` 保留实际工具授权入口。库复用路径的预跑隔离受 B-01 影响。 |
| I5 最新上游、提示克制及预算 | 通过。独立核验当前 `upstream/dev` 为 `e5d6b2769452a1043975da2828190c829e465f56`，相关五个文件与前次引用版本一致。实际提示保留上游标签和尾换行说明，适配本地 grep 接口。 |

**修改预算独立核算：**

| 类别 | 实际文件 | 新增 | 删除 | 增删合计 |
| --- | ---: | ---: | ---: | ---: |
| 生产代码（含 prompt） | 5 | 104 | 23 | 127 |
| 测试代码 | 3 | 151 | 0 | 151 |
| 合计 | 8 | 255 | 23 | 278 |

符合用户限定的生产文件数、生产新增和修改行数、测试文件数与新增行数。方案文档另计。

T1–T6 的新增行为断言均具有原始基线可失败的依据。§23 记录了 CodeMode 全包 381 项通过、OpenCode 相关回归 176 项通过、两个包 typecheck 通过。本轮独立执行的 `git diff --check` 通过；依据审计角色的命令权限，本轮未独立重跑 Bun 测试、类型检查及上述隔离探针。

## Primary-path and fallback verdict

Input Blocks 的主路径符合批准方案：

`code → 声明区解析 → 程序正文与原始字符串分离 → 当前 Execution 绑定 → 原工具参数解码 → 宿主授权与执行`。

宿主已经删除两次分别传入源码的旧接线。非法声明直接失败，普通源码原样通过，保留既有围栏处理和探针观察语义。未引入替代成功路径、重试解析、失败后回退或权限绕行。诊断决策面未发现超出预算的情况。

B-01 来自复用入口删除原有选项浅快照，与输入块解析机制无关。保留既有浅快照即可继续使用当前单一主路径。

## Code quality verdict

**未通过。** B-01 在参数传递调整中改变了已有行为，超出准确 R2 的实施授权。

其余实际 diff 的模块职责、数据复制、词法处理、缓存维度、错误传播、中文注释和测试观察入口符合仓库约束。新增的 `prepare` 有预跑与真实工具树复用源码这一具体消费者，未发现额外的配置、依赖、迁移或无依据抽象。

## Release verdict

**BLOCK — Implementation R2，full-scope，第 1 轮，1 项 blocking finding（B-01），0 项新增 non-blocking findings。**

当前实际 diff 不予放行。修正复用执行入口的既有选项捕获语义，完成相应验证后，重新提交完整实际 diff 进行全范围实现审计。当前不得设置 `Status: verified`，不得提交 commit。

### Implementation R2 Round 2

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-01（已解决）**：`packages/codemode/src/codemode.ts:212` 已恢复 `{ ...options }` 调用级浅快照。对照固定基线的 `{ ...options, code }`，执行选项的捕获时序保持一致，源码分离仍沿 R2 批准路径执行。

`docs/plans/execute-input-blocks.md:509-515` 记录了返工前后的隔离验证：普通程序和含输入块程序在预跑后读取真实环境，结果分别从 `number`、`string` 恢复为 `undefined`、`undefined`。未增加只针对中间版本缺陷的永久回归断言，符合原始基线要求。

**同路径并行修改（提交门禁）**：`packages/opencode/src/tool/code-mode.ts:251` 新出现的 `freeform: { type: "text", field: "code" }` 已核对其生产与消费路径。该声明对应独立的 `docs/plans/openai-freeform-cfg.md:21,33,146`，并由同一并行工作的 `tool.ts:80`、`registry.ts:363`、`session/tools.ts:662` 和 `test/tool/registry.test.ts:226-240` 承接，归属 Freeform/CFG 工作，不属于本次 Input Blocks 实施。

该行不构成本次实现的 blocking finding，但触发用户明确规定的同路径提交限制。**当前不得直接按整文件提交 `code-mode.ts`，不得覆盖或撤销并行修改。**

## Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:127-164` | 原始基线中 `type Note = string;\nreturn missing;` 已存在运行位置前移。此次显式偏移正确恢复输入块占用的行数，通用源码映射维持原行为。 | Plan R1 |

维持 canonical plan §20 已登记的分类，无新增 Follow-up。

## Rejected speculation

- 为未来工具逐个增加 Input Blocks 声明、配置或专用解码器。既有字符串及普通对象参数路径已经能够承载输入块。
- 照搬上游全文件扫描。开头声明区限制保护本地模板字符串的现有行为。
- 放开本地禁止的原型成员名，或增加通用全局绑定、持久化机制和标签碰撞重试。
- 为并行 Freeform 工作额外修改输入块解析器。`packages/llm/src/protocols/openai-freeform.ts:142-148` 的传输解析保留实际程序正文，输入块语义仍由 CodeMode 单独负责。

## Requirement and traceability coverage

本轮针对准确 R2、固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b` 重新审计原始需求、九个相关文件的全部实际差异、直接行为路径以及上轮返工。当前 Revision 与 Approved revision 均为 R2。

| 需求 | 审计结果 |
| --- | --- |
| I1 通用原始字符串、多块、空块及换行 | 通过。`input-blocks.ts:14-39` 统一分离原始数据，T1、T4、T5 覆盖普通工具参数、宿主及实际 grep。 |
| I2 非执行、声明诊断及位置 | 通过。`runtime.ts:121-174` 同时恢复 TS 和 Acorn 的输入块行偏移，缓存键区分不同偏移；T2 具有原始基线可失败的断言。 |
| I3 单次绑定、闭包及环境兼容 | 通过。`runtime.ts:722-724,2354,3408-3415,3448-3457,3555-3557` 保持词法及执行上下文边界；本轮恢复复用入口的选项快照。 |
| I4 宿主预跑、审查和实际授权 | 通过。`code-mode.ts:342-390` 共用一次程序准备结果，审查仍收到含块原文和预跑参数；`session/tools.ts:227-282` 与 `permission/index.ts:326-403` 保留实际权限入口。 |
| I5 最新上游、提示及预算 | 通过。再次核验 `upstream/dev` 为 `e5d6b2769452a1043975da2828190c829e465f56`。提示沿用该版本的标签及换行说明，采用符合本地接口的单个 grep 示例。 |

**实际修改预算：**

| 类别 | 文件数 | 新增 | 删除 | 增删合计 |
| --- | ---: | ---: | ---: | ---: |
| Input Blocks 生产代码（含 prompt） | 5 | 104 | 23 | 127 |
| Input Blocks 测试代码 | 3 | 151 | 0 | 151 |
| 本任务代码合计 | 8 | 255 | 23 | 278 |
| 包含并行 Freeform 声明的当前路径总计 | 8 | 256 | 23 | 279 |

符合用户规定的生产及测试预算。方案文档另计。

**验证证据：** `docs/plans/execute-input-blocks.md:488-515` 记录了 T1–T6 红绿过程、返工后聚焦测试 9 项、CodeMode 全包 381 项、OpenCode 四个相关测试文件 176 项通过，以及两包 `bun typecheck` 和原始反馈探针通过。本轮独立执行的 `git diff --check` 通过，仅有本地换行提示。依据审计角色的命令权限，本轮未独立重跑 Bun 测试、类型检查或隔离探针。

## Primary-path and fallback verdict

**通过。**

原始源码在 CodeMode 输入边界统一分离，宿主复用一次准备结果，预跑和真实执行分别创建独立数据对象，后续继续使用原有参数解码、工具授权和回执路径。

宿主两次分别传入完整源码的旧接线已删除。普通源码和既有围栏属于原有兼容合同；非法声明直接失败；同名冲突显式拒绝。未发现新增替代成功路径、失败后重试、权限绕行或超预算的诊断分支。

本轮返工仅恢复既有选项捕获语义，未引入新的解析路径、配置、接口或状态。

## Code quality verdict

**通过。**

全部 Input Blocks 生产修改均能映射到 R2 批准的职责和行为需求。新增 `prepare` 有明确的宿主消费者，执行期绑定复用既有数据边界，缓存调整直接服务于诊断位置。测试通过公开执行结果、实际调用参数、审查观察和原生 grep 验证行为。

未发现无依据的生产抽象、弱化测试、绕过类型检查、新依赖、迁移或无关重构。

## Release verdict

**APPROVE — Implementation R2，full-scope，第 2 轮，0 项 blocking findings。**

本次批准适用于 `docs/plans/execute-input-blocks.md` 准确 R2 对应的 Input Blocks 实际 diff。第一轮实现审计 B-01 已解决。可原样登记本轮 verdict 并设置 `Status: verified`。

并行 Freeform 声明不在本次批准的提交内容中。当前共享文件仍混有无关修改，须遵守用户的同路径提交门禁；在该条件解除前，不得提交整文件或将 GOAL 标记为 `complete`。

### Implementation R2 Round 3

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。实现首轮的 **B-01 已解决**，`packages/codemode/src/codemode.ts:212` 仍保留调用级选项浅快照，预跑隔离语义与原始基线一致。

本轮独立核验了隔离 Git 索引的全部差异。`packages/opencode/src/tool/code-mode.ts` 的候选对象为 `cf093e7b523160d65e652db0b241c1ee9463b925`，与工作树之间仅相差并行任务的 Freeform 声明。候选索引未包含该声明及其他无关暂存文件。

提交授权仍由主代理依据原始用户授权独立确认，本次审计仅放行准确的实现差异。

## Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 普通 TypeScript 程序中被擦除的多行类型声明导致运行时位置前移 | `packages/codemode/src/interpreter/runtime.ts:126-163` | 原始基线已存在此位置偏移。此次实现恢复输入块占用的行数，通用 TypeScript 源码映射维持原行为。 | Plan R1 |

维持 canonical plan §20 的分类，无新增 Follow-up。

## Rejected speculation

- 不要求对 Acorn 已保证的每个 AST 子节点再做一遍递归校验。`node_modules/acorn/dist/acorn.d.ts:38-40,594` 与 `acorn.mjs:823-840` 已明确返回 Program 及其正文节点。
- 不要求为未来工具增加输入块声明、独立参数解码器或配置。
- 不要求增加全文件扫描、标签碰撞重试、持久化输入绑定或通用 source map。
- 并行 Freeform/CFG 工作有独立的传输责任，无需进入本次输入块实现。

## Requirement and traceability coverage

本轮为实施第 3 轮全范围审计。已重新核对原始需求、准确 R2、固定基线 `09b5e6ee559e0f8a228805d842bb50fff666d44b`、隔离索引中的全部九个文件及其直接生产和消费路径。

| 需求 | 审计结果 |
| --- | --- |
| I1 通用原始字符串、多块、空块与换行 | 通过。统一解析器和既有工具参数边界共同承载，T1、T4、T5 覆盖。 |
| I2 非执行、错误诊断及位置 | 通过。`runtime.ts:119-178` 恢复 TS 与 Acorn 行偏移，缓存键包含偏移和正文，T2 覆盖类型擦除及缓存位置。 |
| I3 执行隔离、闭包及环境兼容 | 通过。`runtime.ts:725,2357,3412-3413,3460,3558-3559` 保证当前绑定、词法查找及独立数据对象；复用入口保留原选项快照。 |
| I4 宿主预跑、审查及真实授权 | 通过。隔离索引中的 `code-mode.ts:341-389` 共用准备结果，`session/tools.ts:227-282` 和 `permission/index.ts:326-403` 保留原审批及实际调用路径。 |
| I5 最新上游、提示与修改预算 | 通过。再次核验 `upstream/dev` 为 `e5d6b2769452a1043975da2828190c829e465f56`。共享提示仅新增六行，保留上游标签和尾换行说明，适配本地 grep 合同。 |

**实际隔离索引预算：**

| 类别 | 文件数 | 新增 | 删除 | 增删合计 |
| --- | ---: | ---: | ---: | ---: |
| 生产代码（含 prompt） | 5 | 111 | 27 | 138 |
| 测试代码 | 3 | 151 | 0 | 151 |
| 代码合计 | 8 | 262 | 27 | 289 |

全部满足用户规定的文件及行数上限。另有一份 canonical plan，不计入生产及测试代码。

**验证证据：** `docs/plans/execute-input-blocks.md:488-523` 记录了 T1–T6 红绿过程及最终返工后的验证结果：

- CodeMode 聚焦测试：14 项通过。
- CodeMode 全包：381 项通过。
- OpenCode 四个相关回归文件：176 项通过。
- 两包 `bun typecheck` 通过。
- 原始反馈探针和选项浅快照探针均退出 0。
- 隔离索引静态检查：7 个 TS 文件，0 错误、0 提示。

本轮独立执行的隔离索引 `git diff --cached --check` 通过。依据审计角色的命令权限，Bun 测试、类型检查和静态检查采用上述实施证据，本轮未独立重跑。

## Primary-path and fallback verdict

**通过。**

当前实现保留唯一语义路径：

`code → 输入块分离 → 原 TS/Acorn 编译 → 当前执行绑定 → 原工具参数解码 → 宿主审批与实际调用`。

宿主两次独立传入源码的旧接线已经删除。普通源码及原有外围栏处理保持兼容，非法声明直接失败。未发现新增备用成功路径、失败后重试、权限绕行或超预算诊断分支。

## Code quality verdict

**通过。**

本轮相对上轮的生产变化限定于 `packages/codemode/src/interpreter/runtime.ts:15-23,157-178`：

- 删除未使用的 `DiagnosticKind` 类型导入。
- 使用 `unknown` 类型标注接收解析结果。
- 将原有 Program 形状检查收拢为 `isProgram` 类型谓词，使缓存写入和返回值共享同一次类型收窄，移除两个 `as ProgramNode` 断言。

实际检查条件与原始基线一致，仍由 Acorn 产生 Program，再由原解析边界检查形状。该调整直接服务于已修改的缓存边界和仓库静态门禁，未新增行为、权限、配置、依赖或独立解析路径，符合 R2 的 P3 职责。

测试文件与上轮审计对象一致，未弱化既有断言或引入只针对中间版本的永久回归断言。

## Release verdict

**APPROVE — Implementation R2，full-scope，第 3 轮，0 项 blocking findings。**

批准范围仅限本轮独立核验的隔离索引所含 Input Blocks 实际差异。可原样记录本轮 verdict，并设置 `Status: verified`。

提交阶段仍须遵守用户授权范围，保留正常 Git hooks，排除 Freeform 声明及其他无关修改。此次实现放行不替代最终提交成功、提交内容核验及工作树状态检查。

### 提交授权

实现验收后，用户通过本会话 question 确认：

> Input Blocks 已通过 R2 实现复审。`packages/opencode/src/tool/code-mode.ts:251` 同时含另一任务的 Freeform 声明。按你的同路径规则，我已停在提交前。是否特许这次用隔离的 Git 索引按差异提交，只提交已审计的 Input Blocks，保留 Freeform 改动和其他暂存内容？
>
> 隔离提交 (Recommended)

仅改变本次 Git 提交隔离方式，保留正常钩子，排除独立 Freeform 行。
