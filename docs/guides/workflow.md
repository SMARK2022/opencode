# Session GOAL

## 参数

- **原始需求**：<逐字需求，或稳定 issue / specification 路径>
- **目标终态**：<approved-plan-only | verified-implementation | verified-implementation-and-commit>
- **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

## GOAL 合同

- 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
- skills 和文档按阶段即时加载，禁止开局一次性读取全部内容。
- 审计材料只由 `adversarial-auditor` subagent 加载；primary agent 不预读、但要自查。
- 阶段加载的 policy、skill、template、仓库指令和 canonical plan 是权威依据。
- 门禁未满足时，主动执行最小检查、隔离实验或方案修订；满足后推进下一阶段，避免停在“证据不足”或重复取证。
- 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞连续两个 eligible GOAL turns 保持不变且无法推进时，才在第二次标记 `blocked`。

## 第一性门禁

- “完整”指证据证明受影响的 interface、producer、consumer、调用链与行为映射，不等于扫描全仓。不可绕过的上游保证不得在下游重复，speculative 边界不得驱动代码或 blocking finding。
- 默认修复 primary path 的 first divergence；禁止 A->B->B1/B2/B3、平行实现、catch-and-success 和临时 fallback。仅用户原文明确要求时允许精确 rollback，且不得作失败后的备用成功路径。
- 仅用户逐字需求、既定仓库规则/契约、相对 pre-R1 baseline 新引入回归或 strict-class 底线（crash/hang/数据丢失/持久化损坏/权限或安全弱化）可授权新增生产逻辑、状态或接口，须归属正确 owner、最小范围并有行为验证；其余自发现 reachable 风险只记 Follow-up，不得扩增需求、状态机或防御层。禁止 speculative defense-in-depth。
- 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构；采用仓库最自然、内聚且满足需求与必要安全性的设计。
- 每个 production concept 须映射到上述授权依据或既有 invariant/真实兼容证据，并说明现有逻辑为何无法承载；diff 大小不替代完整性判断。
- 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
- Plan 须以原始需求 R1 实施前 HEAD 为固定基线，完整覆盖到目标的设计、改动、实验结果、验收标准与验证步骤（含已实施仍保留部分），不得遗漏或仅写最近中间版本增量。
- 新增回归断言须能检出该基线既有问题；中间方案修改或撤回时同步改写或撤回其依赖断言，不得为基线不存在、仅中间方案引入的问题保留断言。

## 阶段 1：构建 Canonical Plan

### 此时加载

- `first-principles-planning`，按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 及适用 `AGENTS.md`。
- bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`；仅设计 test seam 和 behavior slice 时加载 `tdd`。
- 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。

### 产物和门禁

- 从当前仓库重查，不以旧方案/旧审计为既定事实。仓内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；用户许可内可用临时脚本或内存副本隔离验证。
- bug 任务须建立并实际运行捕获用户原始症状的 red-capable feedback loop；无该信号不得仅读源码猜根因，应继续构建信号或记录真实环境阻塞。
- 送审前验证关键假设与用户明确的方案验收要求；需执行确认的做隔离实验，在 plan 记录结果与验证范围。
- 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
- forward mapping：requirement/invariant -> owner/path/file/test；reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为缺 executable path、行为测试或明确 unverifiable reason 不得提交；引用位置/估算/重复证据不算缺失。
- 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。

## 阶段 2：独立方案审计

### Primary Agent

- 只调用 `adversarial-auditor`、发 handoff、原样记录 verdict；不加载 `adversarial-audit`，不发自评、问题猜测、设计辩护、建议范围或“已检查”声明。
- handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。

### Auditor Subagent

- 每轮自行加载 `adversarial-audit`、policy 与必要仓库证据，按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。

### Blocker 复议

- 收到 blocker 先核对用户需求、必保行为与具体后果再决定修正，不要见到缺陷就默认是自己问题。
- 若由候选设计引出，先评估是否用户要求、能否简化或直接改进现有路径解决，避免为保候选方案层层补丁。
- 若属过度边界审计，复用同 `task_id` 引用 plan 与仓库证据请 auditor 复查，复查完成前保留原结论。
- 对 reachable 但不在用户逐字提及内的问题，若改动不比 baseline 差时，附 baseline 行为要求复议，由 auditor 按 policy 改判 `Follow-up` 并记入 Follow-up 表，不入 invariant、不能顺手修复。
- 复议消息提供事实和引用，auditor 复查结果作本轮最终 verdict。
- 用户明确更新需求时同步原文与来源到 plan；若方案实施代码实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。

### 放行

- 经 policy 证实的 blocker 须修订同 plan、递增 revision、填 Revision Delta、清空 approval，按原始需求与完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或重审。
- 最多 6 轮且标准材料一致，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续失败 3 次记 `independent-audit-unavailable`，不得 self-review。轮尽后 blocker 仍保持 blocking，交用户决策。
- exact revision 获 `No blocking findings` 与 `APPROVE` 后方可原样记录 verdict，并设 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
- `approved-plan-only` 完成逐项终态审计后标记 GOAL `complete`，不得实施代码。

## 阶段 3：按批准 Revision 实施

### 此时加载

- 仅目标含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续 `tdd`；bug 任务继续使用既有 `diagnosing-bugs` feedback loop。

### TDD 和修改边界

- 实施前重读批准范围；相关 interface/producer/consumer/invariant/owner/tests/file plan 漂移时停止并重审，不覆盖、回退或夹带无关 worktree 修改。
- 建议主 agent 自行实施；若经 Task 委派 subagent 编辑，完成后主 agent 须检查代码质量与风格。
- 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；仅做 approved repair/rollback，保持既有质量与安全约束并删除淘汰 workaround。
- 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。

### 注释和验证

- 注释按 policy Comment Rule：仅在命名、类型或测试无法说明原因处写中文注释；不写复述代码与任务历史（issue/PR、revision、INV、日期、事故），不用注释为禁止写法辩护。
- 从最窄测试扩展到适用 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，记录命令、目录、结果和修正。

## 阶段 4：独立实现审计

- implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项；设 `Status: implementation-audit-required`，未经 revision 不再 material change。
- primary agent 只发原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发辩护、自评、怀疑点或缩减范围。
- auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及直接行为路径；触碰文件≠全文件入范围，也不得接受 primary 缩小实际 diff。
- 复议后仍保留的 blocker 须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次记 `independent-audit-unavailable`，不得 self-review。轮尽仍有 blocker 标记 `blocked`，不得 `complete`。
- 仅实际 diff 获 `No blocking findings` 与 `APPROVE`，且测试、验证、责任边界和 workaround 删除全通过，方可原样记录 verdict 并设 `Status: verified`。

## 可选 Commit

仅当终态是 `verified-implementation-and-commit` 且状态已 verified：

1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
2. 列出本 GOAL 完整路径（包括 plan）；工作区或 index 有无关内容时，先对相关 untracked files 单独 `git add -- <paths>`，再用 `git commit --only -- <paths>` 提交，无关 staged/unstaged 内容保持原样；同路径混有无关修改则停止并报告。
3. 中文多行提交信息：`type(scope): 简短中文说明`（type 取 `fix|feat|refactor|test|chore`，scope 为受影响模块），后接 1–2 段说明原因、行为边界与避免的回归。
4. 不得 amend、`--no-verify` 或跳过 hook；hook 拒绝时修复原因并建新 commit（不得 amend 失败尝试）。成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。

## 最终证据

- 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单、全部审计轮次、剩余风险/未验证项及各改动必要性。
- token budget、turn 结束、部分成果或总结文本均不能证明完成；仍有 required work 时保持 GOAL active并继续工作。
