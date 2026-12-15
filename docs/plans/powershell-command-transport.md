# Canonical Implementation Plan: Windows PowerShell 长命令传输与错误摘要

> Status: draft
>
> Revision: R14
>
> Approved revision: none
>
> Audit mode: full-scope
>
> Requirement source: 用户要求撤回提交，并撤销 Linux/macOS 的全部长命令处理
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-15

当前工作区只保留 Windows PowerShell 的长命令 stdin 传输与内部编码参数错误摘要。Linux/macOS 恢复原生 `-c` 直传，移除长度预算、临时脚本、专用读取器和相应测试。下方为 R12 方案与审计历史，其中 P2 已撤销，历史批准仅针对当时版本。

唯一实施规格。原始 R1 实施前固定基线：`37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。以本任务完整路径相对此基线的变化为准，不纳入并发工作区改动。

## 1. Verbatim Requirement

```text
优先级	修改内容	预估核心改动量
P0	Windows PowerShell 超长命令自动切换到 stdin	15-25 行
P1	内部 Base64 启动参数的错误摘要	3-8 行
P2	Linux/macOS 超长 shell 参数的独立处理	单独评估 - **目标终态**：<verified-implementation-and-commit>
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
- token budget、turn 结束、部分成果或总结文本都不能证明完成。仍有 required work 时保持 GOAL active。 限制修改生产代码行数，生产文件修改行数不超过128行，测试文件修改行数不超过240行。。应当有效解决这个问题，避免去新增模型提示词啊等等各种内容，同时要求通过GUARD。
```

本会话最新追加授权（question）：

```text
实测一个原生文件入口差异：当 SSH_CLIENT 存在且 SHLVL=0 时，bash -c 会读取 .bashrc，而 bash 脚本文件按非交互文件模式启动。若仅在 .bashrc 设置 pipefail，false | true 可能从退出 1 变成 0。超长 POSIX 命令是否接受文件模式本身的启动规则？
用户回答：接受原生文件语义 (Recommended)
保留完整脚本和解释器真实退出码；接受文件模式的启动配置、$0、$- 等差异，记录 SSH 场景。短命令仍用 -c，不手工加载配置或改写结果。
```

```text
是否允许继续修正首字符丢失，并为此追加审计轮次和原文记录空间？生产 128 行、测试 240 行上限保持不变。
用户回答：追加审计并保留原文 (Recommended)
方案、实现审计各追加 2 轮，上限分别为 12、7 轮；仅将本任务计划文档上限放宽到 2600 行，保留全部审计原文。
```

```text
已实测：读取 stdin 的启动配置会让脚本消失并错误返回 0，独立管道能保留配置输出和脚本的退出码 7。是否同意将 Unix PowerShell 长命令从 stdin 改为独立输入管道 fd3？Windows PowerShell 仍用 stdin。
用户回答：改用独立管道 (Recommended)
Unix pwsh 保留启动配置和原 stdin 的 EOF，正文不落盘、不重试，保持 128/240 行上限。
```

此前临时文件及轮次授权（Unix PowerShell 输入方式以上述最新回答为准）：

```text
是否授权在 P0、P1、P2 范围和 128/240 行限制内，追加方案及实现审计各 2 轮，修复 Bash 退出码回归后再提交？
用户回答：各追加 2 轮 (Recommended)
方案累计上限 10 轮，实现累计上限 5 轮；保留退出状态要求，复测、全审通过后提交。

Linux/macOS 的超长 POSIX 脚本，是否允许用私有临时文件作为解释器的原生脚本入口？Windows 和 Unix PowerShell 继续走 stdin。
用户回答：允许私有临时文件 (Recommended)
仅超长 POSIX 命令使用。脚本仅当前用户能读，作用域结束时清理。$0 变为脚本路径；进程被强杀时可能残留。
```

本会话追加授权（question）：

```text
第 6 轮仍有 Unix pwsh 的表格输出和 stderr 换行两项阻断。是否授权在原 128/240 行上限内继续修订并全审？
用户回答：追加 2 轮 (Recommended)
保持 P0、P1、P2 完整范围，方案审计上限增至 8 轮，继续修正 Unix pwsh。

本机没有 pwsh，先前下载被权限检查拒绝。是否授权从微软官方源下载 Linux PowerShell 到隔离临时目录，核对校验值后仅在该目录解包运行测试？这会运行外部二进制，不安装到系统，也不改项目依赖。
用户回答：授权临时验证 (Recommended)
```

用户在本会话补充（范围确认来自 question 回答；提交要求再次确认）：

```text
优先级	修改内容	预估核心改动量
P0	Windows PowerShell 超长命令自动切换到 stdin	15-25 行
P1	内部 Base64 启动参数的错误摘要	3-8 行
P2	Linux/macOS 超长 shell 参数的独立处理	单独评估 -     以及请注意修改需求是包括P0、P1、P2的。

P2 交付范围确认：评估后也实现

生产文件修改行数不超过128行，测试文件修改行数不超过240行。

注意一点，如果你要调整的话，你应当将相应的Commit撤回到暂存区，然后重新调整修改，再去进行Commit。
```

现场：两行、15,139 字符，pwsh.EXE -EncodedCommand，`shell capture host failed at execute: Error: ENAMETOOLONG: name too long, uv_spawn`，hostPID=75716、rootPID=undefined；正文含嵌入 SQL 源码的 bun -e。先前只读调查未改代码。当前目标授权在批准后实施并提交。

最初只读调研用户原文（范围依据，当前实施及提交授权以上述 GOAL 为准）：

> 可以看到我们当前暴露了一个问题，就是说我们在Bash命令运行的时候，尤其是在Windows上，它可能会存在一些这种命令过长啊等等一些情况。看一看这些东西有没有有一些有效的方法去能够去进行调整以及优化。按理来讲，社区中应该存在大量的一些插件，或者说一些一些项目能够有效的去解决这种东西。就是以较小的，比如说只修改十几行、二十行，就能让我们的Harness精准的把这种模型的这个所给的一些运行的命令啊，去把它优化掉，使其能够去有效的准确的执行。Read only，你可以做各种各样的一些检查，我授权你进行任何文件的任何位置的只读调研。

提交后用户追加的逐文件验收条件及同会话 question 确认（实现排版复验，不改变 R12 的行为、范围、接口或测试合同）：

$$
新增行平均长度 \leq 1.15 \times \max
\begin{cases}
本次删除行平均长度\\
修改前整个文件平均行长\\
项目同类型文件平均行长
\end{cases}
$$

```text
这条公式要用于哪里？
用户回答：调整本次提交 (Recommended)
按之前的要求，将当前等价提交 85e36a6f6 退回暂存区，调整 3 个超限文件，维持 128/240 行预算，复验并重新提交。
```

## 2. Explicit Non-Goals

P0 针对 Windows Bash Tool 选中的 pwsh / powershell，P1 针对其内部编码启动参数，P2 独立评估并实现 Linux/macOS 模型工具的超长参数传输。保留 Tool schema、模型文字、命令原文、解释器选择、权限规则、工作目录、环境优先级、输出和归档。无持久化、协议 SDK、配置、依赖、CI 变更。仅超预算 POSIX 入口使用用户授权的私有临时脚本，其他域不落盘。不改写 bun -e 等内层程序、直接会话 shell、PTY、cmd 或 Git Bash，不开启外部交互输入。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| CONTEXT.md:54-58,125,247-270,361-411 | Tool、Permission、Model Tool Output 责任分离，V1 与 V2 分别核查，保持 Windows 编码兼容 |
| docs/adr/README.md、0001-triage-labels-and-team-assignment-coexist.md | 唯一 ADR 处理分诊，不定义进程传输 |
| AGENTS.md、packages/core/src/tool/AGENTS.md、packages/opencode/{,test/}AGENTS.md | 包内运行测试及 bun typecheck，Effect 具名服务、现有 live fixture；权限及副作用由 leaf 排序，保留中断 |
| .opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md | 单一主路径、基线敏感断言、诊断预算、原样审计记录 |

## 4. Files and Evidence Read

下文 Core 路径相对 packages/core，V1 相对 packages/opencode。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| 用户错误、TUI packages/tui/src/routes/session/index.tsx 的 inputValue | 两行摘要使用 JS length；启动前失败，完整 Base64 出现在错误 | observed |
| Core src/shell.ts:80-166,180-255,420-464，src/tool/bash.ts:35,208-291,341-355,416-442 | shell 解析、权限、包装脚本及最终构造，typed 失败投影 | observed |
| V1 src/tool/shell.ts:303-363,501-510,644-687,823-890，src/tool/shell/prompt.ts，src/session/prompt.ts:948，src/cli/cmd/tui.ts:236,294，src/index.ts:2-4 | V1 的审批、env、执行、终止、独立入口及编译 host 分发 | observed |
| V1 src/tool/registry.ts:118,235,261、src/tool/shell/id.ts:16、src/session/tools.ts:322、src/tool/code-mode.ts:273-275、test/session/execute.test.ts:1488-1511；packages/tui/src/component/prompt/index.tsx:1252-1262，V1 src/session/prompt.ts:946-1007,2525-2577、src/config/markdown.ts:6-13 | 模型直调与 execute 共用注册执行器；用户直接输入和模板执行走独立的既有入口 | observed |
| script/guard/syntax.ts:447-457、node_modules/effect/src/unstable/process/ChildProcess.ts:528-538 | 模块可变集合受限；StandardCommand 是每次创建的可扩展对象 | observed |
| script/guard/lint.ts:57-95，.oxlintrc.json、node_modules/effect/src/unstable/process/ChildProcess.ts:32-73，.git/guard/logs/规则检查-本会话-10-个文件-1.log | 实测 GUARD 对改动后的生成器按新语法身份计入 consistent-return；Command 仅两种成员 | observed |
| Core src/windows-shell-output.ts:91-100,280-348,429-621,624-801，src/util/opencode-process.ts | marker、Job、IPC、双流、EOF、host 失败或丢失 | observed |
| Core src/cross-spawn-spawner.ts:33-166,226-242,301-339,435-553,597-637，src/process.ts:8-94,148-251，src/util/process.ts | 进程运行、两处描述构造、无关的另一套未标记入口 | observed |
| node_modules/cross-spawn/lib/parse.js:27-62；Effect v4 ChildProcess.ts、ChildProcessSpawner.ts、platform-node-shared NodeSink.ts:72-116、NodeChildProcessSpawner.ts，effect/src/PlatformError.ts:127-130 | exe 走显式 argv；Sink 等待 drain 和 end；错误拼接 pathOrDescriptor 与 description | observed |
| Core test/shell.test.ts:120-139、test/tool-bash.test.ts:78-98,290-420,496-619,827-861、test/process/{process,windows-shell-output}.test.ts、test/effect/cross-spawn-spawner.test.ts、test/stress/windows-shell-output-stress.test.ts、test/{preload,fixture/tmpdir,lib/effect}.ts | 现有 shell 保真、真实 AppProcess、错误身份及生命周期 fixture | observed |
| V1 test/tool/shell.test.ts:152-168,199-216,3669-3748，test/cli/tui/shell-capture-compiled.test.ts | 双版本矩阵、原生退出、固定旧 wire 测试 | observed |
| 两包 package.json/tsconfig.json，根 package.json、script/guard/{README.md,gate.ts,rules.ts,shape.ts,affected-rules.ts}、.husky/{pre-commit,commit-msg} | 测试与检查入口、形状/规则和提交约束 | contracted |
| [CreateProcessW](https://learn.microsoft.com/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw)、[libuv argv](https://github.com/libuv/libuv/blob/v1.x/src/win/process.c#L433-L502)、[PowerShell 参数](https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_pwsh) | 32,767 含 NUL，普通 exe 名有空格/tab 时加引号，编码要求 UTF-16LE，-Command - 会逐条解析 | contracted |
| [ScriptBlock.Create](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/lang/scriptblock.cs#L106)、[exit](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/runtime/CompiledScriptBlock.cs#L2388-L2394)、[ConsoleHost](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L2046)、[.NET 标准输入](https://github.com/dotnet/runtime/blob/main/src/libraries/System.Console/src/System/ConsolePal.Windows.cs#L28-L32) | 解析完整字符串、非文件 ScriptBlock 传递 exit、固定命令不用 $input，显式读取标准字节流 | observed |
| §8、§18 的 Bun 1.4.4 / Linux x64 实验及 §20 的内核来源 | 红灯、Host 假设、平台分界 | observed |
| Core src/shell.ts:17-27,128-168、src/config.ts:35、src/util/opencode-process.ts；V1 src/tool/shell.ts:349-362,501-513,868-891 | 可配置 shell，两代实际环境；插件值在 V1 最后合并，关闭二次继承 | observed |
| Core src/cross-spawn-spawner.ts:120-134,149-251,475-496；Effect ChildProcess.ts:339-355,430-471；Core test/tool-bash.test.ts:646-677，V1 test/tool/shell.test.ts:218-237,512-528 | additionalFds 输入 Stream 接入已有 scoped Sink，测试复用真实工具入口 | observed |
| [ConsoleHost 7.4.19:1947-1961,2068-2105](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1947-L1961)，Core src/cross-spawn-spawner.ts:149-208 | 启动配置先运行，可能读取 fd0；现有 fd3 input 用 scoped Stream.run 加 endOnDone 写入，不占用标准输入 | observed |
| Core src/fs-util.ts:31-49,200-221，src/ripgrep/binary.ts:56；Effect FileSystem.ts:169,351-356,684-690，NodeFileSystem.ts:132-175,596-612，Core test/lib/effect.ts | 两 leaf 已持 FSUtil；Node mkdtemp 原子建私有目录，acquireRelease 注册递归删除；writeFileString 透传 wx、0600 和取消；live scoped fixture | observed |
| [Linux 单项](https://github.com/torvalds/linux/blob/master/include/uapi/linux/binfmts.h#L15)、[总预算](https://github.com/torvalds/linux/blob/master/fs/exec.c#L405-L439) 及同文件 1930-1934；[XNU 预算](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/syslimits.h#L70-L85)、[XNU 计量](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_exec.c#L6025-L6234) 及 440-470 | Linux 按页、栈及字符串字节，macOS 用 OSX 构建定义和 argv/env 总量；复查 xnu-7195.81.3、10063.121.3、11215.81.4 定义 | observed |

## 5. Current Behavior

V1 的 ShellTool 和 V2 的 BashTool 均接收已解码字符串，按实际 shell 解析，权限看原始命令；通过后 Shell.cmd 产生显式 argv。V1 直接交给 spawner，V2 经 AppProcess.run（未传 RunOptions.stdin，保留对象身份）。两者对 WinPS 的最终 StandardCommand 调用 mark，stdin ignore，shell false，保持 cwd/env、500ms 终止宽限。execute 转调工具走同一入口。

marked -> openRemote -> ready 后 IPC run(file,args,cwd,env,kill) -> runHost 校验并在 Job 中 mark 本地子进程 -> CrossSpawnSpawner 用两个原生输出 fd 启动一次。started 后按流 credit 转发、root-exit、end、completed/accepted。父端失败既可出现在 ready 前，也可在流读取中；失败 message 含 stage 与执行身份。宿主和父进程均可能调用 toPlatformError；AppProcess 还在执行前构造 description，失败和 requireSuccess 复用。V1 记录固定日志并传播错误，V2 优先透传 typed capture 详情。取消或超时关闭 scope，host 通过 AbortController 和 Job 回收。没有脚本持久化、配置或生成链路。

Linux/macOS 当前也经这两个 leaf，Shell.cmd 对已知 POSIX 与 PowerShell 均把完整原文放在 -c 后的单个参数中。env 包含过滤运行身份后的宿主环境及编码覆盖，V1 还合并 shell.env。两代都用 extendEnv:false、stdin:ignore；普通 spawn 经已存在的 setupFds/setupStdin、输出和退出 scope，不走 Win32 IPC。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 超长 WinPS 多行、中文、引号 | 两代工具任意 command 字符串 | 已按原文授权，长度未限，文件可带空格 | §5 至 CreateProcessW | Shell.cmd | observed |
| 短 WinPS 与非 PS | 相同入口、shell 配置 | PS 才生成固定编码参数 | 短命令保留编码；其余不标记 | Shell.cmd | contracted |
| IPC 里不带脚本 | 短命令、旧 marked 测试和编译包 fixture | marker 绑定最终对象；父端拒绝自带 stdin、fd、shell wrapper | WireCommand -> runHost | WindowsShellOutput | observed |
| 写入阻塞、取消、启动失败 | 子进程、超时、host 终止 | 只有 host 能创建本地 capture；现有 Scope 有 kill owner | 双流、stdin、exit 和失败消息 | host / spawner | reachable |
| 错误携带内部 Base64 | marked 标准命令及其 host 副本 | 选项均固定，最后两个参数为编码开关与正文 | PlatformError、AppProcessError | 进程描述格式化 | observed |
| Linux/macOS 的多字节长脚本、环境挤占预算 | 两代 Tool、配置或平台默认 bash、dash、ksh、sh、zsh、pwsh/powershell | 原文授权，最终 env 已知 | -c 单参数 -> execve | Shell.prepare、两 leaf | observed / reachable |
| 临时目录、写入错误、并发或中断 | 两个授权后入口 | 仅已知且超预算的 POSIX；可执行文件不改 | 原进程作用域 | Shell.prepare、FSUtil、Effect Scope | contracted / reachable |
| 非目标平台、未知方言及内嵌 NUL | 配置、自定义可执行文件、Schema.String | 不能假定方言；NUL 原生被拒 | 原 argv | Shell.cmd | contracted pass-through |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 超长 WinPS 在 OS 限制内启动一次，完整脚本按原始字符与换行执行；可容纳时保持旧 argv | P0，用户故障，Win32 契约 | shell.test.ts 的 20k 只解码，缺少尺寸和启动验证 |
| I2 | 审批原文、cwd/env、所选原生入口的输出双流、状态、背压、取消及失败保持，禁止丢输入后报告成功 | 两代 leaf 和 host 协议 | tool-bash、V1 shell、process/windows-shell-output、cross-spawn-spawner |
| I3 | 所有内部编码启动描述均摘要，仍有执行文件、选项、大小、失败原因和原有身份；普通命令描述保真 | P1 和报错 | process 描述、tool-bash typed failure；缺少真实泄露断言 |
| I4 | 不新增提示或配置，控制行数、通过 GUARD 和审计，指定路径提交 | 用户合同 | 原有 guidance 和 POSIX、下列验证 |
| I5 | Linux/macOS 外层 shell 因脚本过长不能启动时，按各自字节预算一次传递脚本；保留解释器、原文审批、Unix pwsh 启动配置、业务 stdin 的 EOF 及所选原生模式的输出和退出状态，预算安全时仍用原参数 | P2、§8 的 E2BIG、§18 read 对照 | shell.test.ts 短参数精确断言、两代工具真实测试，缺长参数 |
| I6 | POSIX 超预算脚本按用户确认采用原生文件模式的启动配置，保持原生顶层 EXIT 的管道状态、stdin EOF 和零位置参数；每次用独立私有脚本，作用域结束清理，$0 为脚本路径 | 追加授权、§18 对照 | T7、T8、T9、§18 SSH 对照与隔离权限和清理验证 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1 | origin: Shell.cmd 无条件构造全部 UTF-16LE Base64 argv；传播: IPC 原样传递，host stdin 和 capture fd0 固定 ignore；表现: uv_spawn ENAMETOOLONG | Shell.cmd 决定传输，host 落实 | 下方实测；更改输出压缩和超时均不影响启动长度 |
| I3 | origin: AppProcess.describeCommand 及 toPlatformError 各自 join 实参；传播: inner failure 与外层描述嵌套；表现: TUI 大段 Base64 | 共享 spawner 参数描述 | 真实失败两层均含完整 payload，渲染端摘要太迟 |
| I4 | 必需的 capture fd0 改动落在原先无 default 的两成员 switch；Oxlint 将可能走到函数末尾计为错误，GUARD 以整个生成器的语法身份比较 | cross-spawn-spawner.ts 的 spawnCommand | §18 GUARD 红灯和相同规则的隔离对照 |
| I5 | origin: Shell.cmd 直接把任意大小的原文当作 -c 的一个参数；传播: 两代 spawner 原样提交；表现: 内核在解释器启动前报 E2BIG | Shell.prepare 选择，两个调用者传入最终环境并应用选定输入 | 同一 payload 直接 spawn 和真实 AppProcess 均失败；去掉环境或缩短一个字节即可改变边界 |
| I2/I5 | Unix PowerShell profile 在初始命令前可读 fd0，原本的 EOF 被用作内部传输后会丢失输入且错误成功 | Shell.prepare、两代 leaf | §18 临时 HOME 实测；Windows 已有 -NoProfile，维持 Windows stdin 合同 |
| I2/I5 | 固定 UTF-16LE 流的首字符是正文，StreamReader 的前导匹配和自动检测会剥掉或改解码 | Shell.prepare 的 Unix PowerShell 读取器 | §18 的 U+FEFF 使退出码从 7 变为 0 |
| I6 | 把本应顶层执行的正文放进 eval 会让内建命令返回时重置 PIPESTATUS，EXIT trap 进而把失败当成功 | Shell.prepare，不能在工具层修退出码 | §18 真实 Bash 比较、Bash execute_cmd.c:4647 |

红灯命令：在 packages/core 用 `bun --no-install --no-env-file -e '<以下 JS，按 shell 引用>'` 执行。Linux 用等宽路径对真实 Shell.cmd 的 win32 分支检查 Win32 硬上限；非 Windows 源码 host 不进入 runHost，故真实启动失败指标是 host lost，用户 Windows 现场提供 uv_spawn 结果。只使用无害注释，不重放用户源码。

```js
import {Shell} from './src/shell';
import {AppProcess} from './src/process';
import {WindowsShellOutput} from './src/windows-shell-output';
import {LayerNode} from './src/effect/layer-node';
import {Effect} from 'effect';
import {ChildProcess} from 'effect/unstable/process';
const exe=String.raw`C:\Program Files\PowerShell\7\pwsh.EXE`;
const file='C:/Program Filesxxxx/PowerShell/7/pwsh';
for(const n of [11749,11750,15139,65537]){const body='#'.repeat(n);
const a=Shell.cmd(file,body,'win32');
const i=Shell.cmd(file,body,'win32');
const quoted=x=>/[ \t]/.test(x)?'"'+x+'"':x;
const cost=[exe,...a.args].map(quoted).join(' ').length+1;
const size=[file,...i.args].map(quoted).join(' ').length+1;
console.log({n,exeEstimate:cost,portable:size});
if(n>=11750&&(cost>32767||!i.script?.includes(body)))process.exitCode=1}const a=Shell.cmd('pwsh','Write-Output 42','win32');
const c=WindowsShellOutput.mark(ChildProcess.make('pwsh',a.args,{stdin:'ignore',shell:false}));
const e=await Effect.runPromise(Effect.gen(function*(){const p=yield* AppProcess.Service;
return yield* Effect.flip(p.run(c))}).pipe(Effect.provide(LayerNode.compile(AppProcess.node)),Effect.timeout('8 seconds')));
const payload=a.args.at(-1);
console.log({len:e.message.length,outer:e.command.includes(payload),inner:e.cause.message.includes(payload),method:e.cause.reason.method,host:e.cause.reason.description?.slice(0,36)});
if(e.message.includes(payload)||!e.message.includes('executionID='))process.exitCode=1;

```

重复结果：exit 1。11,749 -> 32,764；最小越界 11,750 -> 32,768；15,139 -> 41,804（包装 495，Base64 41,692）；65,537 -> 176,200。没有嵌套程序、SQL、长 cwd 仍越界。短命令真实 spawn 失败 message 3,040 字符、outer/inner 均 true。另用同一 marked 入口的 shell wrapper 拒绝做隔离对照，15,139 的两次描述达 83,634 字符。

Unix 反馈：同一 Core 目录，以同一 bun -e 方式运行以下 JS。下方是实施后的调用。基线反馈用 Shell.cmd(file, command, "linux")、stdin: "ignore" 与 AppProcess.node，不需要 FSUtil；输入和结果判定相同。

```js
import {FSUtil} from './src/fs-util';import {Shell} from './src/shell';
import {AppProcess} from './src/process';
import {LayerNode} from './src/effect/layer-node';
import {Effect} from 'effect';
import {ChildProcess} from 'effect/unstable/process';
const env={PATH:'/usr/bin:/bin',LC_ALL:'C.UTF-8'};
const results=await Effect.runPromise(Effect.gen(function*(){const p=yield* AppProcess.Service;const fs=yield* FSUtil.Service;const sample=(n)=>'printf %s ok; exit 7\n#'.padEnd(n,'x');
for(const file of ['/bin/bash','/bin/zsh','/bin/sh','/bin/dash'])for(const command of [sample(131071),sample(131072),"printf %s ok; exit 7\n#"+'中'.repeat(50000)]){const inv=yield* Shell.prepare(fs,file,command,env,'linux');
const cmd=ChildProcess.make(inv.command,inv.args,{stdin:'ignore',additionalFds:inv.additionalFds,shell:inv.shell,detached:true,env,extendEnv:false});
const r=yield* Effect.exit(p.run(cmd,{timeout:6000}));const status=r._tag==='Success'?r.value.exitCode:r.cause.reasons[0].defect?.code??r.cause.reasons[0]._tag;const ok=r._tag==='Success'&&r.value.stdout.toString()==='ok'&&status===7;
console.log(file,command.length,Buffer.byteLength(command),status,ok);if(!ok)process.exitCode=1}}).pipe(Effect.scoped,Effect.provide(LayerNode.compile(LayerNode.group([AppProcess.node,FSUtil.node])))))
```

真实 Linux 上 exit 1：四个 shell 对 131071 字节均输出 ok、exit 7；131072 字节或 50022 字符的 150022 字节脚本均在启动时报 E2BIG。裸 spawnSync 最小化为冒号加空格，在相同单字节边界失败。getconf PAGESIZE=4096、ARG_MAX=6291456，单参数含 NUL 限 32 页；另在 ulimit -s 512 的子进程加 32000 字节 PAD 时，5000 字节可启动、100000 字节已 E2BIG。
## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 包装及参数长度 | Shell.cmd | 给定实际 shell 输出一次调用描述 | 已有完整脚本、路径、开关和编码 | host 不反解过长 argv；权限层不解析源码作改写 |
| 脚本附带和写入 | WindowsShellOutput.mark / openRemote / runHost | 同一对象绑定同一次执行、同一 host | 已有命令身份 marker、IPC schema、执行 scope | 不扩展通用 RunOptions.stdin，不把内部数据当外部 stdin |
| fd0 | CrossSpawnSpawner | spawn 选项与 handle.stdin 一致 | capture 独占真实 fd | 不另开 pipe、shell 或进程 |
| 参数摘要 | CrossSpawnSpawner 和复用它的 AppProcess | 给错误/结果一个可识别描述 | 两者均处理相同 StandardCommand | UI、Tool 日志不解析下游字符串 |
| Unix 预算及载体 | Shell.prepare | 给定现有 FSUtil、方言、原文、最终 env 和平台，交付作用域内可执行的描述 | Shell.cmd 是同步基元，不能持有脚本文件生命周期。共享 prepare 在授权后、启动前完成传输准备 | 两 leaf 只传已有 fs 与 env、使用返回的 additionalFds/argv；通用 spawner 不拥有脚本及权限 |

## 10. Single Approved Primary-Path Design

两代工具的原始 command 通过已有授权 -> Shell.prepare 使用同步 Shell.cmd 的原生描述，按实际 shell 与原生预算确定唯一载体 -> 两个 leaf 应用同一描述 -> 现有 spawner 启动一次。只有 WinPS 经过 marker 和 IPC。

1. 保留未命中 Unix 长域的非 WinPS 返回、WinPS 脚本数组、状态处理、文本模式和 shell:false。提取共同固定 flags。UTF-16 单元计数用 JS length；现有固定参数和 Base64 均无需引号。启动大小 = [file, ...flags, '-EncodedCommand'] 用单空格连接的长度 + 可执行路径含空格或 tab 的两引号 + 分隔空格 + 4*ceil(2*script.length/3) + NUL。仅当超过 32,767 时发送固定 -Command 引导及单独的 script 字符串，不生成正文 Base64。否则照旧生成 -EncodedCommand，保留短命令字节。
2. 固定引导为 `& ([ScriptBlock]::Create([IO.StreamReader]::new([Console]::OpenStandardInput(),[Text.Encoding]::Unicode).ReadToEnd()))`。标准输入显式 UTF-16LE，一次读到 EOF，按完整脚本执行，保留脚本内显式 exit 和已有 $?/$LASTEXITCODE 处理。禁用逐句 -Command -、插入用户文本、按行拆分、写文件和二次 spawn。
3. 两个实际 WinPS mark 调用仅加 invocation.script。用模块私有的不可变 Symbol 取代 WeakSet；mark 在传入的 StandardCommand 上用 Object.defineProperty 放不可枚举的可选脚本，原样返回命令；has 用 Object.hasOwn 检测同一个键的存在，即使值是 undefined 也保留标记。Effect 每次 make 创建独立可扩展对象。openRemote 的 StandardCommand 参数以可选 symbol 字段交叉类型读取；WireCommand 和 run 消息中增加可选 script。只有该 IPC 显式传递脚本，不进入常规枚举或环境。父端 stdin:ignore 和全部校验保持，不用 AppProcess.run 的 stdin 选项（会重建对象）。
4. runHost 创建本地命令时按 wire.script 有无用 pipe/ignore。capture 的 fd0 用已有 input(sin.stream)，fd1/2 用原 descriptors。started 和双流 forwarding 启动后，若有 script，直接 yield* Stream.run(Stream.make(Buffer.from(wire.script, 'utf16le')), handle.stdin)，再走现有 exit/forwarding 结算。Sink 自带 drain 和 endOnDone；不用不等待写入结果的自动 fork 输入。写失败走原 scope 及 failed 消息，取消沿既有 abort、kill 和 Job；不额外等待后代 EOF。无脚本不写入。
5. 在 CrossSpawnSpawner 中共享一个内部 StandardCommand 参数描述函数，供 toPlatformError 的每个 flattened command 及 AppProcess.describeCommand 的标准分支复用。只有已标记且倒数第二项为 -EncodedCommand 的内部参数，末项替换为 `<N chars>`（真实 Base64 长度），其余照旧 join；保留原可执行文件、开关、原异常和身份。宿主和父进程的本地 command 都有标记。长脚本本身不在 args。无修改 argv、用户原始输入、非 capture 命令或 stderr 内容的操作。
6. 同一 spawnCommand 的输入为 Effect 的封闭 StandardCommand 或 PipedCommand 联合。保持首个 StandardCommand 显式 case，第二个 PipedCommand 标签改为 default（仅改标签）；两支仍各自返回原 handle。静态穷尽，无新状态、失败分支或异常恢复；不新增永不可达的 guard。
7. 保留 Shell.cmd(file, command, platform) 的同步接口，作为原生启动描述构造器。新增 Shell.prepare(fs, file, command, env, platform = process.platform)，复用 cmd 返回值并默认 additionalFds:undefined。两个生产 leaf 均在原文审批后 yield* prepare，传现有 FSUtil 实例及给 ChildProcess 的同一 env，stdin 固定 ignore，additionalFds 取返回值；V2 将内联 env 提为局部变量，在执行 Effect 的错误映射前加 Effect.scoped，覆盖准备到 capture 结束；V1 原局部 cmd 转 Effect.fnUntraced，已有 execute scope 内依次准备和 spawn，仍由原超时和取消竞争覆盖。WinPS 的 marker 仍绑定最终对象。仅 Linux/darwin 的 Shell.posix 或 Shell.ps 评估 Unix 预算；NUL 仍由原生拒绝。正文不大于相应引导或临时路径字节数时不换载体；路径按 path.resolve(tmpdir(), 'opencode-XXXXXX', 'script') 计入 mkdtemp 六字符后缀。
8. Linux 用 128 KiB 作为兼顾低栈总量下界与常见 4 KiB 页单项限制的保守值，macOS 用 1 MiB。比较 UTF-8 的 file、-c、command 加三个 NUL 和三个 8 字节指针；最终环境按每个已定义 key、value 的字节及等号、NUL、指针（共另加 10）；Linux 另计可执行路径和 NUL，XNU 另计两个结束指针及最多 7 字节对齐。仅总计超过预算时换载体。此选择不查询系统、不探测启动、不重试；大栈、大页或接近边界的环境可能早于物理极限换载体。
9. 仅 POSIX 超预算时，使用 fs.makeTempDirectoryScoped({ prefix: "opencode-" })，在独立目录内以 path.resolve(dir, "script") 得绝对路径，fs.writeFileString 以 flag: "wx"、mode: 0o600 写入 UTF-8 原文，不追加换行。等待写完后把该路径作为选定解释器的唯一参数，stdin 保持 ignore，shell:false。移除 POSIX 的 fd3、cat、尾标和 eval 引导，避免覆盖管道状态。成功、写入失败、启动失败、超时和中断沿原 Effect Scope 退出清理；写入失败不启动，清理失败按平台层传播，无重试。 解释器按原生文件规则启动；不手工加载 .bashrc、强制设置 pipefail 或替用户修正退出状态。短命令保留原 -c。

10. Unix PowerShell 仍用 -c。仅 Unix PowerShell 超预算时，传 additionalFds.fd3 = {type: "input", stream: Stream.make(Buffer.from(command, "utf16le"))}；复用 setupFds。启动配置和用户 stdin 仍读到 EOF。用 SafeFileHandle 接管 3，通过 FileStream 和 StreamReader 直接读取该描述符；UnicodeEncoding(false,false) 固定小端且无前导，StreamReader 第三个参数 false 禁用标记探测，完整保留首字符；读完整段原文后 Dispose 关闭，再交给原生管道。Windows reader 仍直接读标准输入，不再作为 Unix 共享常量。单独的固定引导如下，在原 pwsh 进程用 PowerShell 的 AddScript 和 GetSteppablePipeline 执行一个独立解析单元，不向正文追加语句或分解语法。使用与 ConsoleHost 文本模式一致的 MergeMyResults(Error, Output)，让原生 stderr 保持原有下游；仅当管道创建成功才进入处理，解析失败保留原失败状态。Begin(false, $ExecutionContext) 连接到当前输出和错误管道，Process 和 End 完成无输入的处理并收尾。在同一个 return 表达式内按序执行 Begin、Process、End，用 [void] 丢弃方法返回的容器（实际输出已直接连通）。return 跳过普通表达式末尾的成功状态重置，由 ConsoleHost 自然完成格式化和退出结算，保留脚本显式 exit、Host.SetShouldExit 及普通 $? 各自的语义。引导不写退出码。不复用 Windows 包装、Job 或其 $LASTEXITCODE 策略。预算比较用实际方言引导长度。

```powershell
$__opencodeFd = [IO.FileStream]::new([Microsoft.Win32.SafeHandles.SafeFileHandle]::new([IntPtr]3, $true), [IO.FileAccess]::Read)
$__opencodeReader = [IO.StreamReader]::new($__opencodeFd,[Text.UnicodeEncoding]::new($false,$false),$false)
$__opencodePS = [PowerShell]::Create().AddScript($__opencodeReader.ReadToEnd())
$__opencodeReader.Dispose()
$__opencodePS.Commands.Commands[0].MergeMyResults('Error', 'Output')
$__opencodePipe = $__opencodePS.GetSteppablePipeline()
if ($?) { return [void]($__opencodePipe.Begin($false, $ExecutionContext), $__opencodePipe.Process(), $__opencodePipe.End()) }
```

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| WinPS 预算内编码与超长 stdin | current + proposed | primary-contract branch | 各域执行一次 | 主路径 | 保留短域，修复长域 |
| Unix 已知方言预算内 argv、超出预算的私有脚本或 PS fd3 | current + proposed | primary-contract branch | 各域一次 | 主路径 | 选择后不重试 |
| 无 script 的 marker、其他平台和方言、含 NUL 原参数、直接 shell、普通进程 | current | pass-through | 依原合同 | 原路径 | preserve |
| spawnCommand 标准/管道 | current | primary-contract branch | 依原合同 | 原有两域，未新增决定 | 穷尽两种成员，分支体不变 |
| marked 编码描述 | proposed | diagnostic | no | 预计 1/24 | 保留错误身份，不增加错误终态 |
| 失败重跑、未授权文件或环境变量绕行、二次解释 | 无 | forbidden fallback | 禁止 | 0 | reject |

以改变的行为决定及状态转移计：路径引号、编码预算、载体分派、固定引导整块解析、两个 leaf 分别传递、marker 绑定、wire 传递、host 选 pipe、fd0 选择、写入及 EOF 结算共 11；Unix 新增方言域、载体可缩短条件、平台预算、环境计量、两个 leaf 输入接线、私有文件准备及作用域释放、Unix PS 独立 fd 读取及关闭、字节流、流合并、管道创建状态与终态共 12 项；两处复用同一个摘要判定 1，无新异常恢复。诊断约 4.17%，无第二成功路径。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 无条件编码整段 / host 和 capture 双重 ignore | 短命令无输入 | 载体按预算，输入由 host 指定 | shell.ts、windows-shell-output.ts、cross-spawn-spawner.ts |
| 两处独立拼接参数 | 生成描述 | 同一摘要规则 | process.ts 与 spawner 归一；无历史重试可删 |
| 模块 WeakSet 记录身份 | 区分两种捕获 | 私有字段可直接承载脚本和标记 | windows-shell-output.ts 删除集合，按 own property 判断 |
| Unix 一律把正文传作单个 argv | 普通 -c 合同 | 仅超预算脚本脱离 argv | shell.ts 和两个 leaf；复用原 spawner |
| fd3 + eval | 让 read 不读正文 | 实测覆盖原管道状态，改用顶层原生脚本 | shell.ts、两个 leaf 删除 POSIX fd 和 input 展开 |
| Unix PS 复用 stdin | 传递大输入 | profile 会提前消费脚本 | 由两 leaf 交接额外输入，保留 WinPS stdin |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| P0/I1 | 已批准脚本 -> 单次预算选择 | shell.ts | T1，原反馈，20k 旧用例保留原文断言 |
| P0/I2 | V1/V2 -> marker -> run -> 子进程管道 | 两 leaf、windows-shell-output、cross-spawn-spawner | T2/T3，原有 host、审批、输出、终止套件，隔离并发实验 |
| P1/I3 | AppProcess + host/parent PlatformError | process、cross-spawn-spawner | T4，原反馈，原有普通描述和 typed capture 用例 |
| P2/I2/I5/I6 | 两代原文审批 -> Shell.prepare 实际字节预算 -> 私有脚本或 PS fd3 -> shell | shell.ts、两 leaf | T6/T7/T8/T9/T10、§8 和 §18（含 SSH 两种启动层级下与直接文件入口对照），Linux pwsh 实测，macOS 原生受限 |
| 限额、无提示、GUARD、审批及提交 | 任务文件集 | §15、§18-24 | numstat、diff、包检查、GUARD、verdict、commit status |
| I4 受改动函数的 lint | spawnCommand -> Standard / Piped | cross-spawn-spawner.ts 的第二标签 | 现有 cross-spawn-spawner 标准、stdin、pipeTo 用例和 GUARD |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 预测完整长度并分派 | I1 | §8 | 无条件编码超限，原始长度无法反映路径和取整 |
| 固定 reader、脚本字段 | I1/I2 | 多行引号和中文输入、PowerShell 解析合同 | 逐句输入可能提前执行，原 argv 无法独立带正文 |
| 两处 mark、命令自身的私有 Symbol 和可选 wire 字段 | I2、I4 | 两个 producer，marker 身份，现行 GUARD，旧 wire | WeakSet 仅记录身份，模块级可变映射违反规则，通用 stdin 与 IPC 合同冲突；命令私有字段不增加共享状态 |
| host pipe、等待 Sink、capture fd0 | I2 | §18 | 现有 ignore 丢输入，自动 fork 不交付失败；复用已有 sink 和 scope |
| 共用参数摘要 | I3 | §8 两层真实失败 | 短命令仍有 Base64，单点改 UI 或某一错误包装仍泄露 |
| 以第二分支穷尽 Command | I4 | §18 GUARD 和上游两成员定义 | 两个 case 对 Oxlint 存在未返回出口，修改 fd0 后诊断身份不再是存量 |
| Unix 平台、方言、env 参数和预算判定 | I5 | §8 低栈、单项及 XNU；Shell.acceptable 可配置解释器 | 只看 JS 长度、系统总量或未经插件合并的 env 都会漏判；NUL 保留真实 ERR_INVALID_ARG_VALUE，过短脚本换载体无收益 |
| Shell.prepare、私有目录、独占文件、V1/V2 作用域 | I2/I5/I6 | 追加授权；§18 read、socket、PIPESTATUS、权限、作用域释放验证 | 同步 cmd 不能注册清理；-s 消费业务输入，eval 覆盖真实退出，追加 exit 可能让不完整脚本执行。现有 FSUtil 接口足够，临时文件只有该用户可读，错误不转成功 |
| Unix PS fd3、读取并释放与两处描述符接线 | I2/I5 | 启动配置读走 stdin 的实测，禁止更改用户 profile，系统允许配置 pwsh；§18 核查原生失败在外层调用处丢失 | 共享 stdin 不能保留 EOF；现有 setupFds 足够；.NET 默认前导匹配和自动探测各自改变原文，须固定编码并分别关闭。Windows reader 的 & 调用覆盖状态。脚本后追加检查会被 return 跳过并破坏命名块语法；原生 steppable pipeline 直接接入双流，通过 return 保留终态，保持原始解析单元。按 §18 实测，缺少错误合并会丢换行，强制退出丢表格，解析失败后再执行会报额外空对象错误，主动写入退出码会覆盖脚本的决定，故复用宿主合并和自然退出策略、按创建结果进入管道 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta (增删合计) |
| --- | --- | --- | --- |
| packages/core/src/shell.ts | modify | 同步 cmd、作用域 prepare、平台预算、PS 引导和 POSIX 私有脚本 | 65 |
| packages/core/src/tool/bash.ts | modify | V2 共享最终 env，执行 scope、准备、fd3 和标记 | 15 |
| packages/opencode/src/tool/shell.ts | modify | V1 在执行 scope 内准备，传 env、fd3 和标记 | 12 |
| packages/core/src/windows-shell-output.ts | modify | 命令私有 marker、wire、宿主写入 | 19 |
| packages/core/src/cross-spawn-spawner.ts | modify | capture fd0、共享参数描述、穷尽现有两种 Command | 14 |
| packages/core/src/process.ts | modify | AppProcess 复用 | 2 |
| packages/core/test/shell.test.ts | modify | 两类预算与保真，T6/T10 实际 FSUtil + AppProcess，隔离 profile | 74 |
| packages/core/test/tool-bash.test.ts | modify | V2 原生长命令、Bash 退出处理器 | 95 |
| packages/opencode/test/tool/shell.test.ts | modify | V1 原生长命令 | 28 |
| packages/core/test/process/process.test.ts | modify | 两层错误摘要 | 22 |
| docs/plans/powershell-command-transport.md | add | 唯一规格与证据 | 文档 |

## 16. TDD Behavior Slices

用户委托按批准 seam 执行，先审计下列公开接口。每片先运行红灯，最小实现后复跑。Windows 分支进入原生套件，不新增平台分叉；Linux 记录无法触发的原生项，独立使用对应公开 seam 的可执行红绿信号。

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| T1 Shell.cmd | 两种 PS 带空格边界及 15,139 的最终 argv 须可启动、独立完整正文；既有 20k 用例按载体读回，保留两项断言 | 基线 32,768+，无可投递正文 | 预算与引导 | 以固定 worked examples 验证上限、中文、换行。等长有/无空格路径 11,761 字符分别 32,769/32,767，按一组结果比较；短侧另做隔离对照 |
| T2 V2 settleTool 实际 AppProcess | 原生两版 shell 执行超过管道大小的 Unicode 多行脚本，核对结果、stderr、原生退出 7 和同一原文审批 | 原始无法启动，T1 后若正文漏传也不产生结果 | marker、wire、host、fd0 与 V2 接线 | 原生测试放已有 win32 区块，Linux 隔离重放只验证 host 及 IPC，不能直接证明 Windows leaf 接线，分别列证据 |
| T3 V1 ShellTool.run | 原生长注释、引号和变量字面量，输出及显式 exit 9 | 基线超限，T2 后仅 V1 缺少 script | V1 接线 | 既有两个 shell 矩阵与同路径执行 |
| T4 AppProcess.run | 真实 marked 失败：临时目录中无效 pwsh.exe，校验 message 不含短命令编码体，包含大小、程序、host 故障身份 | 两层错误均含正文 | 共享描述 | 真实两层错误，Windows 内层失败由 host 转发，Linux 由源码 host 退出来触发，不用无效的权限或 wrapper 输入 |
| T5 规则与现有标准、管道行为 | GUARD 真实增量规则失败 | 基线即有生成器 missing return 诊断，因必要 fd0 变更而不再被识别为原项 | 仅调整两成员 switch 的第二标签 | 不为中间形态创建测试；同配置 Oxlint 复核此条消失，重跑现有管道和标准命令及 GUARD |
| T6 Shell.prepare | Linux 多字节及 100000 字节加 32000 字节环境，macOS 接近 1 MiB 加相同环境，覆盖 POSIX 和 Unix pwsh；检查可启动的小 argv | 基线完整正文仍在单个参数 | 独立 Unix 字节预算、私有脚本与 PS 引导，testEffect + LayerNode.compile(FSUtil.node) 实测 | 固定样本，不复制预算函数；在 §18 单独检查 Unix PS 实际 fd3 字节 |
| T7 V2 settleTool + AppProcess | 已有非 Windows 区块，真实 shell 执行超过 1 MiB 的多行 Unicode、read 后仍有脚本、零位置参数、输出、非零退出及原文审批 | 基线 E2BIG；未传准备结果仍 E2BIG 或漏正文 | V2 传同一个 env 并在执行 scope 应用准备结果 | 通过工具最终结果和权限事实验证 |
| T7 Unix PowerShell 实机 | 同一非 Windows 区块中有 pwsh 时用 withTool 配置实际路径，在超过 1 MiB 的长注释后检验输出标记及退出码：末条 & '/usr/bin/false' 及 return & '/usr/bin/false' 各 1、独立 end 块 0、失败后恢复 0、显式 exit 7、默认对象表格中含 transport-ok 且状态 0、原生 stderr 连续两行 first 和 second 且状态 0、脚本用 $Host.SetShouldExit(7) 后保留 7 | 基线均无法启动 | T6 选择原生管道，T7 实际投递 fd3 | Core：bun test --timeout 30000 test/tool-bash.test.ts -t 'long Unix PowerShell'；未安装则记录未实跑 |
| T8 V1 ShellTool.run | 已有非 Windows each/withShell，超过 1 MiB，多行字面量、输出、退出和审批原文 | 基线 E2BIG；未传准备结果仍 E2BIG | V1 传 env 并应用准备结果 | 真实 ShellTool 与 execute 共用执行器 |
| T9 V2 真实 Bash | 在现有非 Windows 区块配置实际 bash；超过 1 MiB 的注释后，EXIT trap 用 PIPESTATUS[0] 结算 false 管到 true，预期 1 | 基线 E2BIG，eval 得 0 | 首先跑此红灯，再把 T6 迁移到 scoped prepare、接通 V2，最后复现 T8 的 E2BIG 并接通 V1。T1-T5 保留 | 保护原生顶层结算，临时资源仅做下文隔离验证，不新增对实现细节的断言 |
| T10 Core 公开 Shell.prepare + AppProcess | 现有 shell.test.ts 的 live 层组合 FSUtil 和 AppProcess；有 Unix pwsh 时，以 scoped 私有 HOME、XDG_CONFIG_HOME 和独立 profile 写入加载标记并读取 Console.In，超 1 MiB 用户命令以 U+FEFF 紧接 exit 0 开始，下一行输出标记并 exit 7，校验两个标记和退出码，不修改父进程环境 | 固定基线 E2BIG，复用 stdin 时空输出且退出 0，剥掉首字符也会提前 exit 0 | 先验证红灯，再切换输入所有权，两个 leaf 同时传递 additionalFds | 启用临时 pwsh，复跑 T6/T7/T10、原生对照及全套回归 |

## 17. Comments

仅说明 Win32 长度的分隔符、NUL、引号和编码取整，及 host 必须先接入双流再等待写入关闭的原因。Unix 说明预算组成、原生 NUL 拒绝、临时路径和原生顶层收尾、profile 和脚本输入隔离、首字符必须保留及管道自然收尾。更新旧的单载体测试注释；无任务历史注释。

## 18. Verification

下列隔离验证与反馈已执行；正式测试、类型及门禁在实施后按表复跑，临时副本在 /tmp/opencode-ps-cEGrSYOq，未修改工作区实现。Core 为 packages/core，V1 为 packages/opencode。

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| §8 反馈命令 | Core | 基线红，实施后复跑 |
| §8 Unix JS、同命令改从临时 unix-shell.ts 导入；子进程再用 ulimit -s 512、PAD 32000 与 100000 字节脚本 | Core | 基线 8 个 E2BIG、4 个成功；隔离候选常规 12 项、低栈 12 项均 ok、exit 7 |
| bun --no-install --no-env-file -e，spawnSync 及真实 Effect，bash、sh、dash、zsh | Core | -s 时 bash/sh 的 read 吃下一行；-s 加引号仍改变 $-。直接 source /dev/fd/3 在 Bun socket 报 No such device or address。NUL 原生 ERR_INVALID_ARG_VALUE。Shell.parse 完整解析 150060 和 1048641 字节，4 个 command |
| Core 运行 bun --no-install --no-env-file -e，§8 的 AppProcess 及 FSUtil 层；Core 测试用 bun test --timeout 30000 test/tool-bash.test.ts -t 'Bash pipeline status' | Core | PAD 32000，100000 字节注释加 `trap 'exit "${PIPESTATUS[0]}"' EXIT`、`false \| true`：bash -c 退出 1，eval 得 0；150000 注释原生 E2BIG，eval 得 0。末尾加 exit 使 `printf one &&` 从语法失败变为执行。隔离 prepare 实测 bash、sh、zsh 对三种尺寸 100000/150000/1050000 的首项失败均为 1；四种 shell 的 darwin 选择器超长 read 均输出 [0:]、退出 7。并发 4，13 组原文完全一致，目录 0700、文件 0600；另测 scoped 中断及缺失解释器失败，15 个目录均唯一且之后不存在。实施后复跑 |
| Core，bun --no-install --no-env-file -e，真实 AppProcess，独立 HOME 的 .bashrc 打印 rc 后 set -o pipefail，SSH_CLIENT、PAD 32000，脚本为注释加 false 管到 true | Core | Linux Bash 5.1.16 下，SHLVL=0 时短 200 与 -c 同为 rc、1；100000 在 -c 下为 rc、1，150000 原 argv 为 E2BIG，两个超预算调用均与直接执行相同脚本文件一致：无输出、0。SHLVL=1 时短域和两个文件域均无输出、0，150000 原 argv 仍 E2BIG。Bash shell.c:1100-1129 对命令字符串和 SSH 检测决定读取 .bashrc。按用户明确授权接受此差异 |
| 同上，候选传入 linux 100000、darwin 1018000 / 1049000 字节级多字节脚本及 32000 字节 PAD，在 Linux 启动 | Core | 四种 shell 共 12 项均输出 [0::$HOME]、stderr err、exit 7，read 看到 EOF；三个 Unix pwsh 输入流验证 UTF-16LE 原文传输，最终状态另见下行。此组仅模拟 darwin 并读回 pwsh 输入 |
| bun --no-install --no-env-file -e，隔离 Shell 准备和传输、Stream.runHead、Shell.parse、实际 AppProcess；Linux PowerShell 7.4.19 | Core | 约 1050000 字节注释加 T7 末句，linux/darwin 选择器原文校验；594 字符固定引导通过语法检查。Linux 用真实 AppProcess、pwsh、原 stdin 写入：9 项得到 1/1/0/0/7/0/0/7/0，表格含 transport-ok，stderr 为 first 和 second 各带 LF。另在常规栈用 100000 字节注释及 PAD 32000 同输入比较新载体和直接 -c，11 项退出码、stdout 末 290 字符及 stderr 前 500 字符一致（含 Write-Error、throw）；随后去除截取，按两个完整 Buffer.equals 及退出状态复跑 11 项，均一致。另行调用 Host.SetShouldExit 的对照将脚本设 7 改为 0、设 0 后原生失败改为 1；让宿主自然结算后分别保留 7、0。强制 exit 且未设错误合并的隔离对照只输出空行、stderr 为 firstsecond。另试 1+ 和未闭合引号：直接 -c 退出 1 且无 stderr，长域仍退出 1 并提供原生解析异常；仅在创建成功后运行管道可消除后续空对象错误 |
| Core，§8 真实 AppProcess、Linux pwsh 7.4.19，附加环境 PAD 32000，原生 -c 与 fd3 比较 | Core | U+FEFF 接 exit 0，下一行 exit 7，末尾 100000 字节注释：原生 7，自动解码 0。修正后 8 组 U+FEFF/U+FFFE 输入在 100000 及 1050000 字节级注释时与原生较短同内容命令退出及完整双流均一致。复跑 9 组大脚本、11 组原生对照、2 组 profile，均通过。[StreamReader.cs:168-175,549-575,631-640](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/IO/StreamReader.cs#L168-L175)、[UnicodeEncoding.cs:24,1746-1750](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/Text/UnicodeEncoding.cs#L1746-L1750) 分别确认两种机制。Windows 正文以固定包装起始，无此首字节变换 |
| Core 启用临时 pwsh，bun test --timeout 30000 test/shell.test.ts -t 'startup profile'；隔离试验同 §8 使用 AppProcess、32000 PAD、独立 HOME | Core | profile.ps1 设加载标记并用 Console.In.ReadToEnd() 读 stdin，100000 字节注释时原生 -c 输出 loaded、transport-ok 及 7，1050000 字节注释时原生 E2BIG。共享 stdin 两次均空输出和 0。独立 fd3 候选两次均保留 loaded、transport-ok 和 7，9 组真实大脚本及 11 组双流完整字节、退出逐项一致，T6 预算及私有脚本释放实验通过 |
| Core 测试命令前将 /tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7 加到 PATH，POWERSHELL_TELEMETRY_OPTOUT=1、POWERSHELL_UPDATECHECK=Off | Core | 经用户授权，取微软 Debian 12 prod 官方 Packages 中相应 amd64 deb，sha256sum 对照 bbd6fdb8e97bd7533b21cb01d7ca876a084bf485fb46f26fd3f70e775f089fc2 通过，dpkg-deb --extract 仅在隔离目录解包。Windows 模式 selector 配合 Linux pwsh：短脚本及 15139、65537、524289 级中文脚本输出正确、exit 7；非 Windows 系统调用证据 |
| bun test --timeout 30000 test/session/execute.test.ts -t 'computed workdir is created by an earlier shell' | V1 | 复验 execute 嵌套入口 |
| bun --no-env-file -e（Shell.cmd：路径与不同长度，Schema roundtrip + 字节比较） | Core | 60 项预测与实际 Base64 一致；独立候选 44 项边界及大输入与原包装字节全等。Shell.parse 解析引导与多行样本均无语法错误 |
| bun --no-install --no-env-file /tmp/opencode-ps-cEGrSYOq/verify.ts | Core | 候选副本只把 OS 专属 Job/输出 FD 改为 Linux 管道并启用源码 host，用 Node 子进程替代 PS。实际 Effect、IPC、scope、双流，3 次并发输入 15,139/65,537/524,289 字符，分别输出 256KiB stdout 和 stderr 后读取 stdin，SHA-256、EOF、exit 7 均通过。另触发不存在的 exe，父/子和 AppProcess 三个描述均为 <1360 chars>，保留 ENOENT、executionID/hostPID/rootPID |
| bun --no-env-file -e（实际 ChildProcess.make，mark 绑定；另用 script/guard/syntax.ts 的 syntax 与 shape.ts 的 measure 对比完整源码内存副本） | Core / repo root | 标记前后同一对象、无正文的标记仍存在、相同参数的另一个对象无标记、JSON 不枚举脚本。module-state 命中仅基线 47；WeakMap 对照多出 91，Symbol 候选仅 47，三个变动模块复杂度超额未增加。上行隔离脚本已按当前设计重跑，手工传入 marker，仅验证传输，不证明两个真实 Tool 在 Windows 上运行 |
| bun --no-install --no-env-file /tmp/opencode-ps-cEGrSYOq/incident.ts | Core | 候选短脚本失败无泄露；未加扩展名的 portable 路径在 15,139 时由 41,800 降至拼接长度 219，加上引导参数的引号为 221。等宽重放见 §8 |
| bun test --timeout 30000 test/shell.test.ts test/process/process.test.ts test/process/windows-shell-output.test.ts test/effect/cross-spawn-spawner.test.ts test/tool-bash.test.ts | Core | 红绿阶段按单文件 -t 过滤，再全跑指定文件；Windows 可用时同命令覆盖原生 host |
| bun test --timeout 30000 test/tool/shell.test.ts | V1 | 真实 shell 工具回归，在 Windows 还跑 T3 |
| node node_modules/oxlint/bin/oxlint --config .oxlintrc.json --disable-nested-config --deny-warnings -- packages/core/src/cross-spawn-spawner.ts；相同配置检查 /tmp/opencode-ps-cEGrSYOq/spawner-{baseline,current,closed-union}.ts；bun --no-install --no-env-file /tmp/opencode-ps-cEGrSYOq/pipes.ts、verify.ts | repo root / 临时目录 / Core | R1 固定基线与仅完成传输和摘要的候选各 6 条存量诊断（生成器在 438/446 行）；§18 stop 报新增 1 条 consistent-return，代码 1。穷尽标签的隔离候选剩 5 条无关基线诊断，目标诊断消失，cc 超额由 10 降为 9；pipeTo 输出 ABC、退出 0，三组并发传输和失败摘要仍通过 |
| bun typecheck | Core 和 V1 分别执行 | 生产、测试类型 |
| bun script/guard/gate.ts stop --files packages/core/src/shell.ts,packages/core/src/tool/bash.ts,packages/opencode/src/tool/shell.ts,packages/core/src/windows-shell-output.ts,packages/core/src/cross-spawn-spawner.ts,packages/core/src/process.ts,packages/core/test/shell.test.ts,packages/core/test/tool-bash.test.ts,packages/opencode/test/tool/shell.test.ts,packages/core/test/process/process.test.ts | repo root | GUARD 本任务文件，按 gate.ts 报告测试选择和延期 |
| git diff --check、git diff --numstat 对固定基线加 §15 路径；git status、git diff、git diff --cached、git log --oneline -10 | repo root | 行数、修改范围、索引及提交前检查 |
| git commit --only -m ... -m ... -- §15 的完整路径；.husky/commit-msg 的 bun script/guard/gate.ts commit --message ... | repo root | verified 后仅 add 缺失跟踪路径，构建本任务独立提交，检查 git status 与提交文件。不改动无关索引。若依赖补丁导致 pre-commit 拒绝，先查真实变更及可行隔离；不得绕过 hook |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added / modified / deleted | 1 / 10 / 0 | 仅规格新增；6 生产、4 测试 |
| Production lines | 约 127，硬上限 128 | git numstat 加删合计；含两代接线、描述复用及 GUARD 所需标签 |
| Test lines | 约 204，硬上限 240 | 同口径，复用原 fixture |
| Generated lines | 0 | 不涉及公开协议或迁移 |

## 20. Real Risks and Open Decisions

当前为 Linux，无 Win32 Job/原生命名管道、PowerShell 5.1 或 Windows pwsh。Linux pwsh 临时验证见 §18。Tree-sitter 和 Linux IPC 实验不证明 Windows 原生运行，通过实际 Windows 测试代码保留验证入口；未执行的平台明确列为未验证。长脚本需要正常的 PowerShell 语言能力；不改变系统执行策略。父进程仍有原超时，输入失败不会转为成功。

PowerShell 7.4.6 [NativeCommandProcessor.cs:939-945](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/NativeCommandProcessor.cs#L939-L945) 只将原生失败记入本 pipeline；[MiscOps.cs:521-534](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/runtime/Operations/MiscOps.cs#L521-L534) 结束调用后重写 $?，[LocalPipeline.cs:1345-1356](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/hostifaces/LocalPipeline.cs#L1345-L1356) 限制跨层传播；[ConsoleHost.cs:1548-1565](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1548-L1565) 在未显式退出时以最终 $? 决定 0/1。故应在外层接管前读出脚本本身的最终状态。

核对同版本 engine：parser/Compiler.cs:2559-2574,5556-5609 的 return 跳到语句列表之后，parser/Parser.cs:1682-1693,1748-1786 遇命名块后追加普通语句会报 MissingNamedBlocks。[PowerShell.cs:3924,3971-4017](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/hostifaces/PowerShell.cs#L3971-L4017) 在当前 runspace 按原生 Command 创建处理器，匹配 hostifaces/Command.cs:455-508 的原文解析、命名块和语言模式。v7.0、7.2、7.5、7.6 也提供此方法。[scriptblock.cs:1095-1288](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/lang/scriptblock.cs#L1095-L1288)、pipeline.cs:796-838,956-972,1252-1325 把双流直接连接到当前管道并按 Begin/Process/End 处理，End 负责 Dispose。compiler 第 3255-3304、6505-6515 行表明数组元素依序求值，表达式语句后的成功状态覆盖发生在取值之后；CompiledScriptBlock.cs:2388-2394 和 runtime/Operations/MiscOps.cs:2102-2117 保留此类调用的显式 exit 控制流。return 表达式直接跳到返回标签，保留宿主最后可见的状态。[ConsoleHost 7.4.19](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1598-L1615) 优先采用脚本已写入的退出码，其余按 $? 结算。可观察结果见 §18。

本机缺 macOS、ksh。Unix 保守预算可能提前换载体。用户接受超预算 POSIX 的原生文件语义：$0 为脚本路径，SSH 下可能跳过 .bashrc，若只有该文件设置 pipefail，管道的结果可能从 1 变为 0（§18）；文件模式的 $-、脚本路径、错误位置等解释器自省随之变化。私有临时目录需可写且空间足够，宿主被强杀可能残留脚本；作用域正常释放、取消及错误均须清理。Unix pwsh 的脚本解析异常可能包含引导位置。环境或可执行路径自身超限仍传播原生错误。

### Open Decisions Requiring the User

用户已授权继续修正首字符丢失并追加审计，兼容范围及代码行数要求不变，无待决产品选择。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 内层原生程序 argv、cmd.exe | 各次启动的命令行各有限制 | 不自动改写命令 | 规划评估 |
| 用户手工 ! 及模板 shell 展开 | V1 src/session/prompt.ts:946-1007,2552-2577 | Shell.args -Command 或 Process.text({shell}) 直接传命令，超限仍可能启动失败；与模型工具传输独立，保持原行为 | 方案 1 复议 B-02 |

### Rejected Speculation

缺少额外持久化、解压器、额外 shell、公共 stdin、成功重试、扩大权限、插件或配置项的需求依据；不加入设计。不推定任意外部命令的 Base64 也是内部启动参数。

## 21. Audit Contract

按第一性 policy 和 §1 原文独立重建完整受影响路径，方案从固定基线到目标，实施审全部实际 hunk。缺设计、路径、验证或超授权的实现按 policy 判定；核查 owner、first divergence、回归、质量、逆向映射和 fallback。后续轮次按 Re-audit Rounds 全范围复查。依 §1 追加授权，最多方案 12 轮、实现 7 轮，本文档上限 2600 行；连续调用失败 3 次记录 independent-audit-unavailable。仅精确版本的 No blocking findings 和 APPROVE 允许行政放行。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |

| R2 | §1、4、9、10、12、14-16、18-20 | B-01 删除模块级映射，命令自持脚本并实测 guard；B-02 复议后列 Follow-up；N-01 分开记录隔离与原生结果 | marker 存储由私有字段承担；无新增 invariant、文件或成功路径 |
| R3 | §4、8、10-11、13-16、18-19 | GUARD stop 唯一新增 consistent-return：已实施的 R2 路径全部保留；批准前只在临时副本验证第二个标签改为 default | 不新增文件、invariant、行为或测试；仅在同一生成器穷尽原两成员并复跑门禁 |
| R4 | §1-20、22-24 | 用户明确 P2 评估后也实现，调整总预算为 128/240；原 R3 提交 a6d807d43 已按要求 soft reset 到固定基线，原 11 文件进入暂存区，无关索引未变 | 保留 P0/P1，P2 从 Follow-up 转为 I5、T6-T8；不增加文件。原批准只覆盖旧范围，按新要求新建全审任务并延续轮次 |
| R5 | §10、14-20、22 | B-03：核实 pwsh 外层调用覆盖末条原生失败，补齐同作用域 0/1 状态语义和真实工具测试；原生执行受本机缺 pwsh 限制 | I2/I5、T6/T7，仍用同一引导和输入；无新文件、诊断或成功路径 |
| R6 | §10-11、14-20、22 | B-03、B-04：移除依赖脚本末尾的退出语句。统一使用 Unix PowerShell 原生管道和表达式内终态，验证未经追加的脚本字节，扩展已有 T7；修正诊断计量 | I2/I5，仍在原 11 文件内；不引入第二解释器、语法分支或失败恢复 |
| R7 | §1、10-11、13-14、16-22 | 用户授权再审 2 轮及微软临时包验证。B-05、B-06 原生复现，改为按宿主协议合并错误目标并正常结束，解析失败不再继续执行。保持完整需求，不更改行数上限 | I2/I5、T6/T7 增加表格和多行 stderr。仍用一个原生管道，未引入恢复路径 |
| R8 | §10、14、16、18、20、22 | B-07 实测重复写宿主退出码将 7 改成 0；删除该写入，改用 return 让宿主自然结束，11 组同输入对照及 9 组实际长脚本通过 | I2/I5、T7 增加脚本指定宿主退出码。保留所有原始范围、相同文件和预算 |
| R9 | §1-2、4、6-21、23 | 实现第 3 轮 B-02：用户授权私有临时脚本、接受 $0 变化及强杀残留风险，并追加两类审计各 2 轮。删除 eval 传输，保留原权限、Windows、Unix PS 方案 | I6、Shell.prepare、T6 迁移和 T9，仍为同一任务文件集。新需求全范围独立审计，轮次累计 |
| R10 | §1、4、7-20、22-23 | 用户明确 Unix pwsh 独立 fd3；实现 B-03 在临时 HOME 中从输入全丢复现至加载标记、原文输出和退出均正确。合并 §23 各阶段重复验证，保留审计原文 | I2/I5、T10，原 11 文件内。Windows stdin 及 POSIX 私有文件边界不变 |
| R11 | §1、8、10、14-18、20-22 | B-08 按固定 UTF-16LE 读取并保留首字符，真实复现及 8 组双尺寸对照；N-04 同步 §15 分项。按用户最新授权保留审计全文 | I2/I5、T10 兼验启动配置与首字符；文件和代码上限不变 |
| R12 | §1、7、10、13、18、20、22-24 | 实现 B-04 复现并交由用户决定。用户明确接受原生文件入口的启动配置与状态差异，加入 SSH 对照。第 5 轮实现原文由审计员原样重发，仅修正空行尾空格 | I2/I5/I6 按所选原生入口验收；十个代码文件和测试合同保持 R11 内容，完整差异重新审计 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |

| 1 | R1 | yes | B-01、B-02 | N-01 | BLOCK | ses_d9381fe5bffeUmwCVJ6lt5JWA2（首次调用超时，原任务恢复） |

## Blocking findings

### B-01 模块级 WeakMap 会触发 GUARD 新增违规

- Violated invariant: I4；用户明确要求通过 GUARD。
- Evidence class: contracted
- Producer and execution path: R1 将模块顶层的 `markedCommands` 从 `WeakSet` 改为 `WeakMap`。GUARD 对 Core 生产源码执行 `module-state` 检查，识别模块顶层的 `new WeakMap()`，再按照语法节点身份与 HEAD 比较新增违规。
- Source evidence: `packages/core/src/windows-shell-output.ts:91-100`；`script/guard/affected-rules.ts:5-11`；`script/guard/rules.ts:169-174`；`script/guard/syntax.ts:13-20,180-188,447-457`；`script/guard/check.ts:357-392,730-753,844`。隔离候选 `/tmp/opencode-ps-cEGrSYOq/windows-shell-output.ts:91` 也采用了这一声明。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:248,286,297,334`，§10.3、§14、§15、§18。
- Responsibility owner: `WindowsShellOutput` 的单次命令标记与脚本传递。
- Concrete behavioral consequence: 按 R1 指定设计实施会新增一条 `module-state` error，阻断 GUARD 静态检查及提交门禁。
- Pre-R1 baseline behavior on the same path: 原声明为 `new WeakSet<StandardCommand>()`，该构造器不在此规则的匹配集合中；现有违规额度也不能抵消新增语法节点。
- Round basis (later rounds): R1 首轮全范围审计。
- Minimal correction direction: 将可选脚本归入本次命令自身的私有传输数据，保留原有对象身份与 IPC 路径，去掉新增模块级可变映射，并用现行 GUARD 验证候选。

### B-02 P0 遗漏两个可直接执行超长 PowerShell 命令的用户入口

- Violated invariant: P0「Windows PowerShell 超长命令自动切换到 stdin」及 I1。原始需求未限定为模型调用的 Bash Tool。
- Evidence class: reachable
- Producer and execution path:
  1. TUI 的 `!` 模式展开粘贴原文 → `session.shell` HTTP 接口 → `SessionPrompt.shellImpl` → `Shell.preferred` → `Shell.args` → `ChildProcess.make` → `CrossSpawnSpawner`。该分支将整段正文放入 `-Command` 参数，stdin 固定为 `ignore`。
  2. 用户配置的自定义命令模板及其参数 → `ConfigMarkdown.shell` → `SessionPrompt.command` → `Process.text([cmd], { shell: sh })` → `cross-spawn`。Windows 下所选解释器为 PowerShell 时，Bun 将完整正文作为 `-c` 参数传入，stdin 同样默认为 `ignore`。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1193-1201,1252-1262`；`packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:113,463-474`；`packages/opencode/src/session/prompt.ts:946-948,999-1007,2541-2577,2708-2714`；`packages/core/src/shell.ts:217-254`；`packages/opencode/src/config/markdown.ts:6-13`；`packages/core/src/util/process.ts:60-70,124-138,184-189`；`packages/web/src/content/docs/tui.mdx:52-60`、`packages/web/src/content/docs/commands.mdx:164-194`；[Bun 1.4.4 child_process.ts:1024-1038](https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/js/node/child_process.ts#L1024-L1038)。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:23,142,193,244-249,257,274-278,294-303,312-315,360`。§2 将 P0 收窄到 Bash Tool，§20 将 direct shell 列为 Follow-up，模板命令入口缺少行为映射。
- Responsibility owner: Core `Shell` 的 PowerShell 启动传输，以及 `SessionPrompt` 中消费所选 shell 的两个入口。
- Concrete behavioral consequence: 例如一条输出固定标记、随后附加 40,000 个字符注释的有效 PowerShell 命令，无须启动任何内层程序即可超过 [CreateProcessW 的 32,767 字符限制](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw)。两个公开入口均允许产生该输入，R1 实施后仍不会切换到 stdin，命令无法启动。
- Pre-R1 baseline behavior on the same path: 两个入口均通过 argv 传递完整正文，超限后无法启动。该缺陷直接属于 P0 所要求的 Windows PowerShell 长命令行为，不能仅以基线同样失败为由排除。
- Round basis (later rounds): R1 首轮全范围审计。
- Minimal correction direction: 让这两个现有 PowerShell 命令入口共用同一超限传输决策，保持各自短命令与结果合同，并补充能在固定基线上失败的入口行为验证。

## Non-blocking findings

- **N-01 — 隔离实验的验证范围需要准确记录。** `docs/plans/powershell-command-transport.md:313-314,323-332` 所列 Linux 实验中，`/tmp/opencode-ps-cEGrSYOq/verify.ts:13-19` 手工构造并标记子进程，可验证候选 IPC、字节传递和退出状态，但无法单独检出 V1/V2 生产调用点漏传脚本。实施证据应分别记录隔离实验和真实工具入口的执行结果。

## Follow-up

- **Linux/macOS 超长参数。** §20 已完成独立评估。Linux 单参数限制与 macOS 参数、环境及指针的总预算不同；直接切换 `-s` 还会改变脚本与命令输入的关系。本轮保留独立处理决定。
- **内层原生程序的 argv、cmd.exe。** 各自有独立启动限制，当前方案不改变这些行为，保留 Follow-up。

## Rejected speculation

- 未要求为任意用户传入的 Base64 参数加入统一摘要，现有内部命令标识足以界定 P1。
- 未要求引入脚本临时文件、环境变量运输、失败后重跑、公共 stdin 配置或新的模型提示词。
- V2 的直接 `session.shell` 当前明确返回 `OperationUnavailableError`，见 `packages/core/src/session.ts:475-477`；无需为尚不可执行的接口增加传输实现。

## Requirement and traceability coverage

| 要求 | 审计结果 |
|---|---|
| P0 Windows PowerShell 超长命令 | 两代 Bash Tool 的修复路径有依据；用户直接执行和命令模板入口缺失，见 B-02。 |
| P1 内部 Base64 错误摘要 | 已覆盖 `AppProcess.describeCommand` 与 `toPlatformError` 两个描述来源，且保留失败身份和普通参数语义。 |
| P2 Linux/macOS | 独立评估符合原文，不要求本轮实施跨平台替代算法。 |
| 固定基线及回归敏感性 | HEAD 确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。独立复核现有包装长度为 495，15,139 字符样本的完整启动长度为 41,804；T1–T4 的主要失败信号对应基线缺陷。 |
| 生产 64 行、测试 128 行 | 当前估算分别为 48、75 行，尚无实际 diff 可验收。修订后须重新核算。 |
| GUARD | R1 指定的模块级 WeakMap 与现行规则冲突，见 B-01。 |
| 验证及提交 | 已列出包内测试、类型检查、GUARD、隔离提交及 hook 检查。Windows 原生运行仍属明确未验证项。 |

本轮直接检查了仓库源码、测试、隔离候选、相关平台契约及只读 Git 状态。未执行非 Git shell 命令；GUARD 结论来自现行规则与候选声明的直接核对。

## Primary-path and fallback verdict

两代 Bash Tool 从原文授权到 `Shell.cmd`、最终命令标记、IPC、独立执行宿主、真实 PowerShell 过程的责任链清晰。按启动长度提前选择唯一载体，保留短命令编码和原输出采集生命周期，符合主路径修复原则。

错误摘要仅改变诊断描述，未发现替代成功路径。当前诊断预算估算约 8.3%，修订后应按实际决策重新核算。

主路径尚未覆盖 B-02 的实际命令生产者，且传输数据绑定方式存在 B-01 的门禁冲突。

## Release verdict

**BLOCK — R1，方案审计第 1/6 轮，全范围。**

保留 `Approved revision: none`、`Implementation allowed: no`。在同一 canonical plan 中处理 B-01、B-02，递增 revision 并记录 Revision Delta，随后进行全范围复审。

| 1 复议 | R1 | yes | B-01 | B-02 Follow-up、N-01 | BLOCK | ses_d9381fe5bffeUmwCVJ6lt5JWA2 |

## Blocking findings

### B-01 模块级 WeakMap 会触发 GUARD 新增违规

- Violated invariant: I4；用户明确要求通过 GUARD。
- Evidence class: contracted
- Producer and execution path: R1 将模块顶层的 `markedCommands` 从 `WeakSet` 改为 `WeakMap`，触发 Core 生产源码的 `module-state` 新增违规检查。
- Source evidence: `packages/core/src/windows-shell-output.ts:91-100`；`script/guard/affected-rules.ts:5-11`；`script/guard/rules.ts:169-174`；`script/guard/syntax.ts:180-188,447-457`；`script/guard/check.ts:357-392,730-753,844`。隔离候选 `/tmp/opencode-ps-cEGrSYOq/windows-shell-output.ts:91` 仍采用该声明。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:248,286,297,334`，§10.3、§14、§15、§18。
- Responsibility owner: `WindowsShellOutput` 的单次命令标记与脚本传递。
- Concrete behavioral consequence: 按 R1 指定设计实施会新增一条 `module-state` error，阻断 GUARD 静态检查及提交门禁。
- Pre-R1 baseline behavior on the same path: 原声明为 `new WeakSet<StandardCommand>()`，不在该规则的构造器匹配集合中。
- Round basis (later rounds): unresolved prior，R1 同版本复议。
- Minimal correction direction: 将可选脚本归入本次命令自身的私有传输数据，保留原有对象身份与 IPC 路径，去掉新增模块级可变映射，并用现行 GUARD 验证候选。

## Non-blocking findings

- **N-01 — 保留。** `/tmp/opencode-ps-cEGrSYOq/verify.ts:13-19` 手工构造并标记子进程，能够验证候选 IPC 和字节传输，但无法单独检出 V1/V2 生产调用点漏传脚本。实施证据应分开记录隔离实验与真实工具入口的结果。

## Follow-up

### B-02 复议改判为 Follow-up

重新核对 R1 和固定基线后，撤销 B-02 的 blocking 分类。

**改判依据：** R1 §1 记录的故障具有可定位的生产路径。`shell capture host failed at execute` 的错误由 `packages/core/src/windows-shell-output.ts:576-583` 生成，只有标记过的命令才进入这条独立宿主路径，见 `packages/core/src/cross-spawn-spawner.ts:447-472`。

进一步核查工具注册、嵌套调用及实际执行：

- `packages/opencode/src/tool/registry.ts:118,233-235,257-261` 注册 V1 ShellTool。
- `packages/opencode/src/session/tools.ts:235-249,270-275,320-323,624-657` 证明 `execute` 子调用和直接模型工具调用复用注册的工具执行器。
- `packages/opencode/src/tool/code-mode.ts:273-275` 与 `packages/opencode/test/session/execute.test.ts:1488-1511` 共同证明 `$opencode.bash` 的实际消费链。
- `packages/opencode/src/tool/shell.ts:349-362`、`packages/core/src/tool/bash.ts:341-355` 是两个生产环境的 `Shell.cmd` 和 PowerShell 捕获标记调用点。

此前 B-02 将其他 PowerShell 启动入口也纳入了本次模型工具传输故障的修复范围。直接核查后，两条路径的责任边界如下：

| 入口 | 固定基线行为 | R1 影响 | 分类 |
|---|---|---|---|
| 用户直接 `!` shell | `SessionPrompt.shellImpl` 使用 `Shell.args`，PowerShell 正文直接进入 `-Command`，stdin 为 `ignore`。见 `packages/opencode/src/session/prompt.ts:901-907,946-948,999-1007`、`packages/core/src/shell.ts:252-254` | 保持原样，不经过此次修复的编码包装及独立捕获宿主 | Follow-up |
| 自定义命令模板中的 shell 展开 | 模板替换后经 `Process.text` 启动，见 `packages/opencode/src/session/prompt.ts:2552-2577`、`packages/core/src/util/process.ts:60-70` | 保持原样，不消费模型 Bash Tool 的调用描述 | Follow-up |

这两个入口仍有各自的 Windows 原始 argv 长度限制。R1 没有引入、扩大或使其失败后果新增可达。依据 `.opencode/policy/first-principles-engineering.md:446-461,506-509`，将其记录为独立后续事项，不加入本次 invariant、生产修改或回归断言。

其余 Follow-up 保持：

- Linux/macOS 超长参数的独立处理，沿用 §20 的平台差异评估。
- 内层原生程序及 cmd.exe 自身的启动参数限制。

## Rejected speculation

- 仅因多个入口选择同一种 PowerShell 解释器，就要求它们共享此次模型工具的完整执行包装和捕获生命周期。
- 为任意外部命令的 Base64 参数增加摘要规则。
- 增加临时脚本文件、环境变量运输、失败重试、公共 stdin 配置或模型提示词。

## Requirement and traceability coverage

| 要求 | 复议结论 |
|---|---|
| P0 Windows PowerShell 超长命令 | 两代模型 Bash 工具及 `execute` 嵌套调用均映射到现有修复路径。B-02 改判为 Follow-up。 |
| P1 内部 Base64 启动参数摘要 | 覆盖 AppProcess 与 spawner 两处描述来源，保留错误身份。 |
| P2 Linux/macOS | 独立评估符合原始要求。 |
| 固定基线及回归敏感性 | 基线仍为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`，R1 实质设计未变。T1–T4 的主要失败信号仍对应基线问题。 |
| 行数限制 | 保留生产代码 64 行、测试代码 128 行硬上限，待修订后重新核算。 |
| GUARD | B-01 仍阻断放行。 |
| 平台验证 | Linux 隔离实验与 Windows 原生验证的证据边界保持分离。 |

## Primary-path and fallback verdict

R1 的传输选择位于模型工具原有的 `Shell.cmd` 启动边界。按完整启动长度提前选择载体，保留原始权限、脚本内容、退出状态以及独立捕获宿主，符合单一主路径要求。

直接会话 shell 和模板展开保留各自既有合同，不构成此次修复的备用成功路径。B-02 无需引入额外设计、文件或测试。

错误摘要维持诊断职责。未发现新增失败后替代成功路径。

## Release verdict

**BLOCK — R1，第 1/6 轮同版本全范围复议。**

- **B-01：Blocking，保留。**
- **B-02：Follow-up，撤销原 Blocking 分类。**
- **N-01：Non-blocking，保留。**

本次复议结论取代此前 R1 verdict。仅 B-01 需要实质性修订。保持 `Approved revision: none`、`Implementation allowed: no`，修订 canonical plan 并记录 Revision Delta 后进行下一轮全范围审计。

| 2 | R2 | yes | No blocking findings | B-01、N-01 已解决；B-02 Follow-up | APPROVE | ses_d9381fe5bffeUmwCVJ6lt5JWA2 |

## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-01 已解决。** R2 使用命令对象自身的私有 Symbol 承载脚本，删除模块级可变集合。Effect 的 `StandardCommand` 由 `Object.assign(Object.create(Proto), ...)` 独立创建，执行时将同一对象传给 spawner。该设计与现有对象生命周期一致，且不触发此前的 `module-state` 规则。依据：`node_modules/effect/src/unstable/process/ChildProcess.ts:494-501,528-538`、`script/guard/syntax.ts:447-457`、`docs/plans/powershell-command-transport.md:254,275,293,337`。
- **N-01 已解决。** R2 明确区分 Linux 隔离传输实验与 Windows 原生工具接线验证，见 `docs/plans/powershell-command-transport.md:320,336-337,357`。

无新增非阻断发现。

## Follow-up

- **B-02：维持 Follow-up。** 用户直接 `!` shell 和自定义命令模板分别经过 `Shell.args`、`Process.text`，保持原有 argv 限制，不参与此次模型工具启动传输。依据：`packages/opencode/src/session/prompt.ts:946-1007,2552-2577`。
- **Linux/macOS 超长参数。** 已按 P2 独立评估，平台字节预算和 stdin 语义差异保留为后续事项。
- **内层原生程序及 cmd.exe 的参数限制。** 保持原有行为，不随本次外层 PowerShell 传输调整。

以上事项均已记录于 `docs/plans/powershell-command-transport.md:363-369`。

## Rejected speculation

- 未发现生产调用方传入冻结命令对象或对同一命令重复绑定不同脚本，不要求为此新增防御分支。
- 不要求将任意外部 Base64 参数纳入内部启动错误摘要。
- 不引入临时文件、环境变量运输、公共 stdin 配置、失败重试或模型提示词。

## Requirement and traceability coverage

| 要求 | 审计结果 |
|---|---|
| P0 超长 PowerShell 命令 | 覆盖 V1 ShellTool、V2 BashTool 及 `execute` 嵌套调用。长度预算包含包装脚本、UTF-16LE 编码膨胀、路径引号、分隔空格和 NUL。 |
| P1 内部 Base64 错误摘要 | `AppProcess.describeCommand` 与 `toPlatformError` 共用标记命令的参数描述，保留失败原因及执行身份。 |
| P2 独立评估 | 已覆盖 Linux 单参数限制、macOS 总参数预算及 stdin 语义差异。 |
| 回归敏感性 | T1–T4 均对应固定基线中的超限启动或错误描述问题；不依赖已撤回的 WeakMap 方案。 |
| 修改预算 | 预计生产代码 52 行、测试 75 行，低于 64/128 行硬上限；实际修改量留待实施审计核验。 |
| GUARD 与提交 | 已明确包内检查、GUARD、固定基线 diff、独立路径提交及 hook 要求。 |

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。独立复核 15,139 字符样本的原启动长度为 41,804 个 UTF-16 单元。

R2 的 Revision Delta 与实际方案变化一致。私有 Symbol 同时承担标记和脚本绑定，替代原集合，未增加额外执行状态、文件或成功路径。

## Primary-path and fallback verdict

**通过。** 原文授权后由 `Shell.cmd` 在启动前选择唯一载体，沿原有命令对象、IPC 和隔离宿主执行一次。宿主先接入双流转发，再等待 stdin 写入与关闭，沿既有 scope 处理执行失败和取消。

短命令保留原编码方式；超限命令使用固定引导读取完整脚本。两者属于同一传输合同的不同输入域。未发现失败后重跑、替代解释器或吞错成功路径。

错误摘要仅承担诊断职责，计划决策面占比约 8.3%，符合当前预算。

Windows PowerShell 5.1、pwsh 和 Win32 原生捕获的实际运行仍为明确未验证项。本次审计依据源码、契约、隔离候选及只读 Git 检查，不将方案批准视为实现验证通过。

## Release verdict

**APPROVE — R2，方案审计第 2/6 轮，全范围。**

仅批准 `docs/plans/powershell-command-transport.md` 当前 R2。允许原样记录本次 verdict，并执行行政状态转换：

```text
Status: approved
Revision: R2
Approved revision: R2
Implementation allowed: yes
```

实施后仍须完成 TDD、实际行数核验、GUARD、适用的回归验证及独立实现审计。

| 3 | R3 | yes | No blocking findings | 无新增非阻断发现 | APPROVE | ses_d9381fe5bffeUmwCVJ6lt5JWA2 |
| 4 | R4 | yes | B-03 Unix PS 最终退出状态 | 无新增；原 Follow-up 保留 | BLOCK | ses_d91efef8dffebP5sLWxnhVfz3c |
| 5 | R5 | yes | B-03 return 提前返回；B-04 命名块语法 | T7 检验有效，诊断比例计量需同步 | BLOCK | ses_d91efef8dffebP5sLWxnhVfz3c |
| 6 | R6 | yes | B-05 表格缓冲收尾；B-06 stderr 行边界 | B-03/B-04 已解决，诊断计量已同步 | BLOCK | ses_d91efef8dffebP5sLWxnhVfz3c |
| 7 | R7 | yes | B-07 覆盖用户指定宿主退出码 | B-05/B-06 已解决 | BLOCK | ses_d91efef8dffebP5sLWxnhVfz3c |
| 8 | R8 | yes | No blocking findings | B-03 至 B-07 已解决；N-02 对照取样记录需精确 | APPROVE | ses_d91efef8dffebP5sLWxnhVfz3c |
| 9 | R9 | yes | No blocking findings | 实现 B-02 方案解决；N-03 区分基线和候选命令 | APPROVE | ses_d9168eaf6ffel3tNE41tpvWZ1y |
| 10 | R10 | yes | B-08 UTF-16LE 首字符 | 实现 B-03 通道冲突已解决 | BLOCK | ses_d911e5446ffek9mnld2SAg5U8R |
| 11 | R11 | yes | No blocking findings | B-08、N-04 已解决；测试以实际增删验收 | APPROVE | ses_d911e5446ffek9mnld2SAg5U8R |
| 12 | R12 | yes | No blocking findings | 实现 B-04 按用户确认的文件语义解决 | APPROVE | ses_d911e5446ffek9mnld2SAg5U8R |

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断发现。R1 的 B-01、N-01 已解决，B-02 维持复议后的 Follow-up 分类。

## Follow-up

- **Linux/macOS 超长参数**：已完成独立评估，保留平台字节预算和 stdin 语义差异。
- **内层原生程序及 cmd.exe**：各自的命令行长度限制保持原状。
- **用户手工 `!` 与模板 shell 展开**：继续使用独立的 `Shell.args` 和 `Process.text` 路径，基线行为未变化。

对应 `docs/plans/powershell-command-transport.md:371-377`。

## Rejected speculation

- Effect 当前 `Command` 为封闭的 `StandardCommand | PipedCommand` 联合。未来可能新增的第三种命令类型不构成本轮增加运行时防御分支的依据。
- 不为内部编码参数以外的任意 Base64 字符串增加摘要逻辑。
- 不引入临时文件、环境变量运输、失败重跑或模型提示词。

## Requirement and traceability coverage

| 要求 | 审计结果 |
|---|---|
| P0 超长 PowerShell 命令 | 保留 R2 的完整长度预算、单次载体选择、两代工具接线和宿主 stdin 传输。 |
| P1 内部 Base64 错误摘要 | 两处错误描述复用同一参数摘要逻辑，保留执行身份及原有错误传播。 |
| P2 Linux/macOS | 独立评估完整保留。 |
| 原始回归敏感性 | T1–T4 仍覆盖固定基线的实际缺陷；T5 复用现有标准命令与管道测试，未增加仅针对中间方案的回归断言。 |
| 修改预算 | 对固定基线独立核算，当前生产代码增删合计 52 行、测试 70 行；R3 计划的标签替换增加生产代码修改量 2 行，预计为 54/64、70/128。 |
| GUARD | 已核实本次失败记录、诊断身份规则和候选修正，正式门禁仍须在实施后重新运行。 |

固定基线仍为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。已复核当前保留的六个生产文件、四个测试文件及其全部任务相关 diff，`git diff --check` 通过。

**R3 Revision Delta 核验：** `.git/guard/logs/规则检查-本会话-10-个文件-1.log:2-6` 确认唯一报错为 `consistent-return`。`script/guard/lint.ts:59-95` 与 `script/guard/check.ts:357-392` 解释了必要的 fd0 修改为何使原诊断被识别为新增。

`node_modules/effect/src/unstable/process/ChildProcess.ts:32-73` 确认命令联合仅有两个成员。核对隔离候选后，`spawnCommand` 的业务分支体保持原样，仅将第二个标签改为 `default`。该修正直接满足 GUARD 的返回路径要求，无需扩展设计或增加测试。

## Primary-path and fallback verdict

**通过。** R3 保留从权限原文、`Shell.cmd`、命令私有标记、IPC 到 PowerShell 的唯一执行链路。

`spawnCommand` 的 `default` 分支对应剩余的 `PipedCommand` 输入域，沿用原有管道构造和返回逻辑，未引入失败后替代成功路径。依据：`packages/core/src/cross-spawn-spawner.ts:443-448,605-650`、`packages/core/test/effect/cross-spawn-spawner.test.ts:469-481,652-723`。

诊断职责及约 8.3% 的计划决策面保持不变。Windows 原生行为仍属于计划明确列出的未验证项。

## Release verdict

**APPROVE — R3，方案审计第 3/6 轮，全范围。**

仅批准 `docs/plans/powershell-command-transport.md` 当前 R3。允许原样记录本次 verdict，并执行行政状态转换：

```text
Status: approved
Revision: R3
Approved revision: R3
Implementation allowed: yes
```

本次批准涵盖保留的 R2 实施范围及 R3 指定的单一标签修正。正式 GUARD、回归验证和独立实现审计仍须完成。

### 方案第 4 轮 R4 · ses_d91efef8dffebP5sLWxnhVfz3c

## Blocking findings

### B-03 Unix PowerShell 长命令会把末条原生程序的失败报告为成功

- Violated invariant: I2、I5。切换传输方式后必须保留原生 Shell 的退出状态及失败语义。
- Evidence class: reachable
- Producer and execution path: Linux/macOS 配置 `pwsh` 后，V1 ShellTool 和 V2 BashTool 均允许提交以 `/usr/bin/false` 结束的多行脚本。原文授权后，R4 对超预算脚本使用 `-c` 加 `& ([ScriptBlock]::Create(...))`，由新增的外层调用决定进程最终状态。两个工具随后直接消费进程退出码。
- Source evidence: `packages/core/src/shell.ts:17-27,128-168,180-185`、`packages/core/src/tool/bash.ts:35-36,275-289,341-355,373`、`packages/opencode/src/tool/shell.ts:349-362,648-655,798-815,863-891`。PowerShell 7.4.6 的 [NativeCommandProcessor.cs:939-945](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/NativeCommandProcessor.cs#L939-L945) 将非零退出记录到当前 pipeline；[MiscOps.cs:445-452,521-534](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/runtime/Operations/MiscOps.cs#L445-L534) 为每次调用创建独立 pipeline，并在结束时根据本层 `ExecutionFailed` 更新 `$?`；[LocalPipeline.cs:1345-1356](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/hostifaces/LocalPipeline.cs#L1345-L1356) 只在 steppable pipeline 条件下向外传播该失败标志；[ConsoleHost.cs:1548-1565](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1548-L1565) 在没有显式 `exit` 时依据最终 `$?` 决定进程退出码。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:222-225,298,304,313,389-391,406`。§10 第 10 项直接复用 Windows 的固定 reader，却明确不应用 Windows 脚本内的状态处理。T6 和隔离实验只检查 Unix PowerShell 的输入字节，T7/T8 的 POSIX 显式退出样本无法检出这个错误。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 长命令传输分支。两代工具应继续消费真实进程状态。
- Concrete behavioral consequence: 以长注释或长数据定义开头、最后执行 `/usr/bin/false` 的脚本，内层原生程序失败后，外层 ScriptBlock 调用仍可正常完成并将 `$?` 更新为真。工具因此收到 `exit: 0`，模型及嵌套 `execute` 调用会误判命令成功。Windows 已有包装在用户脚本所在作用域检查状态，故本项针对 R4 新增的 Unix 分支。
- Pre-R1 baseline behavior on the same path: 固定基线直接执行 `pwsh -c <原文>`。例如 Linux 常规栈、100000 字节脚本加 32000 字节环境时，单参数和实际总预算仍允许启动，末条原生程序失败使 `pwsh` 返回 1；R4 的保守预算会提前切换载体并引入上述回归。对真正超长的脚本，基线是 `E2BIG`，同样需要在修复后准确交付失败状态。
- Round basis (later rounds): introduced by delta；strict class。R4 新增 Unix PowerShell 执行路径，改变已有可启动命令的失败结果。
- Minimal correction direction: 在 Unix PowerShell 的单次执行路径内保留原 `-Command` 的最终状态语义，并用超过基线启动限制、末条原生程序失败且未显式 `exit` 的脚本验证真实退出码。

## Non-blocking findings

无新增非阻断发现。

R1 的模块级可变映射问题已通过命令自身的私有 Symbol 解决。R3 的封闭联合分派调整及实现审计中的注释修正均予以保留。

## Follow-up

- **内层原生程序及 cmd.exe 的参数限制。** 外层 Shell 启动成功后，内层程序仍受自身启动限制。固定基线同样不改写这些程序的参数。
- **用户手工 `!` 和模板 Shell 展开。** `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 仍使用独立的 `Shell.args` 和 `Process.text`，保持 R1 复议后的分类。R4 未改变这两个入口。

## Rejected speculation

- 不要求为未知 Shell 方言增加猜测性的脚本引导、临时文件或失败重试。
- 不要求为无法从真实调用链产生的冻结命令对象、重复标记或第三种 Effect Command 成员增加防御分支。
- 不扩大内部 Base64 摘要到普通外部命令，也不增加提示词、模型参数修改或配置开关。
- Linux 使用保守预算可能提前切换载体。提前切换本身可以成立；B-03 针对的是切换后已经可以证明的退出状态变化。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。已核查原始需求、R4 全文、Revision Delta、历轮记录、原 R3 提交 `a6d807d43`、十个目标代码文件及其生产和消费路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整启动长度、路径引号、编码取整、短命令保留及长脚本 stdin 分派均有对应实现和 T1。 |
| P0 / I2 传输生命周期 | 通过。两代入口、marker、IPC、宿主 fd0、并发双流、写入结算及取消责任一致，覆盖 T2/T3 和原有生命周期测试。 |
| P1 / I3 错误摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 共享摘要规则，保留普通描述和错误身份，T4 对原始泄露敏感。 |
| P2 / I5 Linux、macOS 预算 | 通过。核查了 Linux 单参数与总预算、XNU 的 macOS 总预算，以及两代入口的最终环境来源。 |
| P2 / I2、I5 POSIX 传输 | 通过。fd3 与业务 stdin 分离，现有 spawner 支持额外输入描述符，T6–T8 对基线超长启动失败具有检测能力。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-03。** 输入字节还原不足以验证最终退出语义。 |
| I4 修改范围、GUARD、提交 | 方案覆盖。现有 R3 十个代码文件与原提交一致，生产 54 行、测试 70 行；R4 总估算 103/128、142/240，最终以实施后的实际差异和门禁结果为准。 |

**Revision Delta 核验：** 原 R3 提交的父提交即固定基线，当前 HEAD 已回到该基线。R3 的十个代码文件和原计划已进入暂存区，R4 计划存在工作区增量。P2 从独立评估扩展为交付实现，符合补充需求；删除整个 P2 增量无法满足当前合同。B-03 应在新增的 Unix PowerShell 分支内修正，无需改动已成立的 Windows 传输、POSIX fd3 或两代工具的权限结构。

**验证边界：** 本轮只读 Git 检查中，目标路径 `git diff --check HEAD` 通过。已直接核查隔离候选、实验代码、Effect 输入实现及相关上游源码。未执行非 Git shell 命令。Windows 原生运行、macOS、ksh 和 Unix PowerShell 原生运行仍为明确未验证项；R3 的历史 GUARD 和测试结果保留其原有适用范围。

## Primary-path and fallback verdict

**阻断，B-03。**

原文授权后由 `Shell.cmd` 在启动前选择唯一传输载体，责任归属正确。Windows 短命令编码、长命令 stdin，Unix 普通 argv、POSIX fd3 和 PowerShell stdin 均按输入域互斥选择。未发现失败后重跑、备用解释器、脚本落盘或新增配置绕行。

共享摘要判定属于诊断路径，计划估算约 5%，符合预算。

Unix PowerShell 长命令分支仍存在失败误报成功的可达路径，违反 I2、I5 和单一主路径的失败语义约束。

## Release verdict

**BLOCK — R4，方案审计第 4/6 轮，全范围。**

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision，记录 B-03 的解决方式及验证依据后重新进行全范围审计。

### 方案第 5 轮 R5 · ses_d91efef8dffebP5sLWxnhVfz3c

## Blocking findings

### B-03 Unix PowerShell 的提前返回仍可掩盖原生程序失败

- Violated invariant: I2、I5。长命令必须保留原 `pwsh -c` 的失败状态。
- Evidence class: reachable
- Producer and execution path: Linux/macOS 上配置 `pwsh`，通过任一代 Bash 工具提交长注释、`Write-Output 'started'` 和 `return & '/usr/bin/false'` 组成的脚本。R5 将退出状态检查追加在原文之后。PowerShell 执行 `return` 的管道后直接离开当前 ScriptBlock，跳过追加的检查，外层 `&` 调用仍会重写 `$?`。
- Source evidence: `packages/core/src/tool/bash.ts:35-36,275-289,341-355,373`、`packages/opencode/src/tool/shell/prompt.ts:16-21`、`packages/opencode/src/tool/shell.ts:648-655,798-815,863-891`。PowerShell 7.4.6 的 [Parser.cs:2262-2271](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Parser.cs#L2262-L2271) 接受带管道的 `return`；[Compiler.cs:5556-5609](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Compiler.cs#L5556-L5609) 先执行管道，再跳转至[整个语句列表之后的返回标签](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Compiler.cs#L2565-L2573)。[MiscOps.cs:521-534](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/runtime/Operations/MiscOps.cs#L521-L534)、[LocalPipeline.cs:1345-1356](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/hostifaces/LocalPipeline.cs#L1345-L1356) 和 [ConsoleHost.cs:1548-1565](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1548-L1565) 共同确定外层状态及最终退出码。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:222-225,298,313,391,408,435,466`。隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:207-213` 与方案一致。新增 T7 覆盖自然执行到末尾的原生失败，未覆盖这条提前返回路径。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 传输及执行语义。
- Concrete behavioral consequence: 原生程序失败后，工具仍可能返回 `exit: 0`。模型及嵌套 `execute` 调用据此误判成功。
- Pre-R1 baseline behavior on the same path: Linux 常规栈下，约 100000 字节脚本加 32000 字节环境仍可直接启动。基线执行原文，返回管道留下的失败状态使 `pwsh` 退出 1；R5 提前选择 stdin 后丢失该状态。真正超过单参数限制时，基线启动失败，也需要由修复后的执行路径准确交付失败结果。
- Round basis (later rounds): unresolved prior；strict class。R5 修复了 B-03 的自然结束样本，但相同的外层状态覆盖仍然可达。
- Minimal correction direction: Unix PowerShell 应由原生执行边界结算完整脚本的最终状态，避免依赖用户脚本必然执行到追加语句。

### B-04 追加退出语句会破坏合法的 PowerShell 命名块脚本

- Violated invariant: I5。长命令切换载体后必须继续准确执行已获授权的原生脚本。
- Evidence class: reachable
- Producer and execution path: 两代工具均接受原生 PowerShell 字符串。以一段长注释和 `end { Write-Output 'ok' }` 组成合法脚本，R5 将其与两个普通退出语句拼接后交给 `ScriptBlock.Create`。PowerShell 一旦进入命名块语法，后续顶层内容只能继续使用命名块。
- Source evidence: `packages/core/src/config.ts:35-37`、`packages/core/src/shell.ts:163-168,180-185,427-432,545-546`、`packages/core/src/tool/bash.ts:35-36,210-217`、`packages/opencode/src/tool/shell.ts:863-889`。PowerShell 7.4.6 的 [Parser.cs:1682-1693](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Parser.cs#L1682-L1693) 区分命名块与普通语句列表；[Parser.cs:1748-1786](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Parser.cs#L1748-L1786) 对命名块后的普通语句报告 `MissingNamedBlocks`；[CompiledScriptBlock.cs:650-664](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/runtime/CompiledScriptBlock.cs#L650-L664) 遇到解析错误直接抛出异常。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:214-215,225,313,360,408`，以及隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:210-213`。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 脚本构造。
- Concrete behavioral consequence: 原脚本有效，追加 `if ($?)` 后产生语法错误，`Write-Output 'ok'` 根本不会执行。换行分隔无法解决语法类别冲突。
- Pre-R1 baseline behavior on the same path: 在上述约 100000 字节脚本及 32000 字节环境的 Linux 常规栈条件下，基线直接执行完整的 `end` 块并输出 `ok`。R5 的保守预算会提前切换载体，使原本成功的脚本失败。超过真实参数限制的同类脚本也无法通过当前设计执行。
- Round basis (later rounds): introduced by delta；strict class。R4 传输原文，R5 新增的无条件语句拼接引入此语法回归。
- Minimal correction direction: 保持 Unix PowerShell 脚本作为独立、未经追加的原生解析单元，与 B-03 一并修正执行边界，避免逐类识别和改写 PowerShell 语法。

## Non-blocking findings

R5 新增的真实 Unix PowerShell T7 用例能够检出固定基线的超长参数启动失败，也能识别 R4 在普通末条原生程序失败时的错误退出码，符合基线敏感性要求。

§11 的诊断占比仍沿用 R4 的决定数，未计入新增的状态判断。新增判断属于主路径，实际诊断比例仍在上限内，属于非阻断记录修正。

## Follow-up

- **内层原生程序及 cmd.exe 的参数限制。** 保持固定基线的处理边界。
- **用户手工 `!` 与模板 Shell 展开。** `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 继续使用独立入口，保持此前复议后的 Follow-up 分类。

## Rejected speculation

- 不要求为任意未知 Shell 方言增加兼容分支。
- 不要求针对每一种 PowerShell 关键字、返回形式或命名块增加模式匹配和特殊包装。
- 不扩展内部 Base64 摘要范围，不引入临时脚本、失败重试、备用解释器、提示词或配置项。
- 原生环境缺失本身不作为新的阻断理由。上述两项依据明确的生产入口和 PowerShell 解析、执行实现判定。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新读取完整 R5、第一性 policy、审计规则、目标生产和测试差异、调用路径及隔离候选，并核查 PowerShell 7.4.6 的原生实现。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整启动长度预算、短域编码、长域 stdin 和 T1 保持成立。 |
| P0 / I2 执行生命周期 | 通过。两代入口、marker、IPC、fd0、双流、写入结算及取消责任保持一致。 |
| P1 / I3 错误摘要 | 通过。共享描述规则覆盖 AppProcess 和内外层 PlatformError，T4 对基线泄露敏感。 |
| P2 / I5 Linux、macOS 预算 | 通过。UTF-8 字节、最终环境、Linux 单项与总量、XNU 总量均有对应依据。 |
| P2 / I2、I5 POSIX | 通过。fd3 传输、业务 stdin 隔离、完整读取与原文审批均有对应路径及验证。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-03、B-04。** 状态检查可以被跳过，且追加语句会破坏合法命名块。 |
| I4 行数、GUARD、提交 | 已规划。当前保留的 R3 代码仍为生产 54 行、测试 70 行；R5 总估算为 106/128、166/240，最终以实施后的实际结果为准。 |

**Revision Delta 核验：** R5 保留 R4 的两代接线、Unix 预算、POSIX 和 Windows 传输设计，新增 Unix PowerShell 终态语句及真实工具测试。工作区十个目标代码文件仍与原 R3 提交 `a6d807d43` 一致。直接撤销 R5 追加语句会恢复 R4 的 B-03，继续堆叠语法分类则扩大复杂度。应统一解决原生脚本解析和退出状态归属。

**验证边界：** 目标路径 `git diff --check HEAD` 通过。已直接检查新增隔离候选和 PowerShell 上游源码。本轮未执行非 Git shell 命令。Windows、macOS、ksh、Unix pwsh 原生运行仍为明确未验证项。

## Primary-path and fallback verdict

**阻断，B-03、B-04。**

按启动前预算选择一次传输方式的总体方向成立。Windows 编码与 stdin、Unix 普通 argv 与独立输入路径互斥，未引入失败后重跑或备用成功路径。

R5 新增的 Unix PowerShell 退出语句依赖两个不成立的前提：脚本一定执行到末尾，且所有合法原生脚本都允许追加普通语句。这会分别造成失败误报成功和合法脚本解析失败。

## Release verdict

**BLOCK — R5，方案审计第 5/6 轮，全范围。**

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision，记录 B-03、B-04 的解决方式及验证依据后进行第 6 轮全范围审计。

### 方案第 6 轮 R6 · ses_d91efef8dffebP5sLWxnhVfz3c

## Blocking findings

### B-05 Unix PowerShell 强制退出会丢失尚未格式化完成的输出

- Violated invariant: I2、I5。切换传输载体后必须保留原生 Shell 的输出和退出状态。
- Evidence class: reachable
- Producer and execution path: Linux/macOS 配置 `pwsh`，用户脚本由长注释和 `[pscustomobject]@{ Result = 'transport-ok' }` 组成，正常执行结束。R6 将对象输出连接到宿主的 `Out-Default`，随后由引导中的 `exit [int](...)` 强制退出。PowerShell 默认表格格式化会暂存对象，等待分组结束或格式化器完成。
- Source evidence: `packages/core/src/tool/bash.ts:35-36,341-355,416-425`、`packages/opencode/src/tool/shell.ts:349-362,644-654`。PowerShell 7.4.6 的 [Executor.cs:187-202](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/Executor.cs#L187-L202) 添加 `Out-Default`；[FormatViewManager.cs:399-436](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/FormatViewManager.cs#L399-L436) 和 [FormatViewGenerator_Table.cs:241-256](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/FormatViewGenerator_Table.cs#L241-L256) 为这类对象选择自动列宽表格；[BaseOutputtingCommand.cs:134-157](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/BaseOutputtingCommand.cs#L134-L157) 与 [OutputQueue.cs:54-108](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/OutputQueue.cs#L54-L108) 缓存分组及其数据。[Compiler.cs:5612-5624](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/parser/Compiler.cs#L5612-L5624) 将 `exit` 编译为抛出退出异常；[pipeline.cs:530-570,620-658](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/pipeline.cs#L620-L658) 按顺序完成各处理器，退出异常使后续 `Out-Default` 的完成步骤被跳过。其[正常收尾才会排空缓存](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/BaseOutputtingCommand.cs#L71-L118)，[Dispose 仅释放内部命令](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/FormatAndOutput/common/BaseOutputtingCommand.cs#L199-L207)。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:222-225,313-318,365,396,413,442`；隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:184-187,213-217`。T7 的字符串标记走即时输出路径，无法检出默认表格缓存丢失。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 引导和终态处理。
- Concrete behavioral consequence: 普通对象查询成功，工具收到 `exit: 0`，但用户和模型看不到预期的 `transport-ok` 数据行，归档也无法恢复这部分输出。
- Pre-R1 baseline behavior on the same path: Linux 常规栈下，约 100000 字节脚本加 32000 字节环境仍可直接启动。基线原文自然结束，宿主继续完成 `Out-Default` 并输出表格；R6 会提前切换载体并新增强制退出。真正超过系统限制的脚本在基线上无法启动，修复后同样要求保留完整输出。
- Round basis (later rounds): introduced by delta；strict class。R6 将终态处理移入独立引导后，强制退出仍阻断宿主正常收尾，造成已有可启动路径的输出回归。
- Minimal correction direction: 在 Unix PowerShell 的原生执行边界保留正常输出管道的完成过程，让脚本自然结束时的退出状态和缓冲输出共同结算。

### B-06 Unix PowerShell 的新管道改变了原生程序 stderr 的行边界

- Violated invariant: I2、I5。传输调整必须保留 stdout、stderr 的可观察内容，避免在进入现有捕获及归档之前改变输出。
- Evidence class: reachable
- Producer and execution path: Linux/macOS 配置 `pwsh`，模型提交长注释及 `& '/bin/sh' -c 'printf "first\nsecond\n" >&2'`。原生程序只向 stderr 写两行。R6 的 `PowerShell.Create().AddScript(...).GetSteppablePipeline()` 创建独立命令处理器，`Begin(false, $ExecutionContext)` 将其错误管道连接到外层的错误管道，未继承 ConsoleHost 为直接命令设置的错误合并语义。
- Source evidence: `packages/core/src/cross-spawn-spawner.ts:234-251,545-554`、`packages/core/src/tool/bash.ts:416-425`、`packages/opencode/src/tool/shell.ts:648-654`。PowerShell 7.4.6 的 [Executor.cs:187-202](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/Executor.cs#L187-L202) 为原始 `-Command` 设置错误合并并添加 `Out-Default`；[ScriptCommandProcessor.cs:540-547](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/ScriptCommandProcessor.cs#L540-L547) 据此确定错误目标。R6 使用的 [PowerShell.cs:3982-3997](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/hostifaces/PowerShell.cs#L3982-L3997) 和 [scriptblock.cs:1159-1175](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/lang/scriptblock.cs#L1159-L1175) 仅创建处理器并连接各自的管道。[NativeCommandProcessor.cs:1586-1604,1788-1795](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/System.Management.Automation/engine/NativeCommandProcessor.cs#L1586-L1604) 据错误管道下游决定是否重定向；重定向后使用 `BeginErrorReadLine`，[.NET AsyncStreamReader.cs:164-183](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Diagnostics.Process/src/System/Diagnostics/AsyncStreamReader.cs#L164-L183) 去除行结束符。错误记录最终由 [Executor.cs:84-100](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/Executor.cs#L84-L100) 交给 [Serialization.cs:93-111](https://github.com/PowerShell/PowerShell/blob/v7.4.6/src/Microsoft.PowerShell.ConsoleHost/host/msh/Serialization.cs#L93-L111)，其文本模式调用 `Write`，不补回换行。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:161,222-225,313-318,365,396,413,442`。方案将连接两个管道视为保留原输出行为，现有 Unix PowerShell 测试计划未覆盖原生 stderr 多行输出。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 原生管道接线。
- Concrete behavioral consequence: 原本由原生程序直接写出的 `first\nsecond\n` 可以变成连续的 `firstsecond`。诊断信息的行边界在到达 OpenCode 之前已经丢失，后续输出解码、压缩和归档无法恢复。
- Pre-R1 baseline behavior on the same path: 同样使用常规栈、约 100000 字节脚本和 32000 字节环境，基线直接运行 `pwsh -c`，独立原生程序的 stderr 下游为默认输出器，保留原始行边界。R6 的保守预算会将这条已可执行路径转入新的管道。
- Round basis (later rounds): introduced by delta；strict class。R6 新增的独立 steppable pipeline 改变了原生程序的错误输出路径。
- Minimal correction direction: 在 Unix PowerShell 的执行边界保留原 `-Command` 的错误流连接语义，以真实原生程序的多行 stderr 验证，避免在下游猜测或补写换行。

## Non-blocking findings

- **B-03 已解决。** R6 在同一表达式中依序完成管道并获取 `$?`，移除了依赖脚本自然执行到追加语句的设计。PowerShell 的 `return` 不再跳过引导负责的终态读取。
- **B-04 已解决。** R6 直接将完整原文交给 `AddScript`，命名块后不再追加普通语句。`docs/plans/powershell-command-transport.md:396` 将自然失败、提前返回、命名块、恢复成功和显式退出纳入真实工具测试。
- §11 的诊断计量已同步更新为 1/21，约 4.8%。

## Follow-up

- **内层原生程序 argv 及 cmd.exe 的长度限制。** 保留基线行为。
- **用户手工 `!` 和模板 Shell 展开。** `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 仍走独立入口，维持此前复议后的分类。

## Rejected speculation

- 不要求支持未经确认的未知 Shell 方言、冻结命令对象或假设的 Effect Command 新成员。
- 不要求为 PowerShell 的不同语法类型增加特判、改写用户脚本或增加失败后重跑。
- 不扩大内部 Base64 诊断的识别范围，不引入模型提示词、配置项或脚本落盘。
- 缺少原生 PowerShell 环境本身不构成本轮新增阻断。B-05、B-06 均依据实际调用链、上游源码和可满足的输入条件判定，分类为 `reachable`，未声称已经原生复现。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查完整 R6、Revision Delta、历轮审计记录、目标生产和测试差异、两代工具入口、实际隔离候选、进程生命周期及 PowerShell 上游执行和输出处理代码。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整启动预算、短域编码、长域 stdin、独立正文及 T1 保持成立。 |
| P0 / I2 生命周期 | 通过。marker、IPC、捕获 fd0、双流并发转发、等待写入及取消责任未漂移。 |
| P1 / I3 Base64 摘要 | 通过。AppProcess 与 spawner 共用描述规则，保留原始错误身份和普通命令描述。 |
| P2 / I5 Unix 启动预算 | 通过。Linux 单项及总预算、macOS 总量、UTF-8 字节和最终环境均有对应依据。 |
| P2 / I2、I5 POSIX | 通过。fd3 与业务 stdin 分离，原文审批、输入传递和退出状态具备验证路径。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-05、B-06。** 原有状态及语法问题已经解决，新增执行边界仍改变格式化输出和原生错误流。 |
| I4 行数、GUARD、提交 | 已规划。R6 生产估算 109/128 行、测试估算 176/240 行，最终仍须以实际差异和门禁结果为准。 |

**Revision Delta 核验：** R6 的关键变化集中在 `docs/plans/powershell-command-transport.md:313-318,365,396,413,442,474`。新设计解决了 R5 的两个阻断问题，直接恢复 R5 会重新引入这两个问题。新增 steppable pipeline 具有明确的状态及语法兼容动机，但其输出行为仍未满足 I2、I5。继续修正应围绕同一原生执行边界，保持一次启动和一次解析。

**验证边界：** 当前十个目标实现及测试文件仍与原 R3 提交 `a6d807d43` 一致，实际生产 54 行、测试 70 行。目标路径 `git diff --check HEAD` 通过。已核查 PowerShell 7.0、7.2、7.4.6、7.5、7.6 的有关 API，并直接检查 R6 隔离候选。未执行非 Git shell 命令。Windows、macOS、ksh 和 Unix pwsh 原生验证仍未完成，R3 的历史测试与 GUARD 结果仅覆盖原有范围。

## Primary-path and fallback verdict

**阻断，B-05、B-06。**

启动前确定唯一载体的总体方案成立。Windows 编码和 stdin、Unix 普通 argv 和独立输入的适用域互斥，未发现失败重跑、替代解释器、吞错恢复或新增配置绕行。

Unix PowerShell 的新增引导承担了原生命令处理、管道连接及退出结算三个职责。其中输出和错误流行为与原生直接执行存在可达差异，当前主路径尚不满足完整合同。

## Release verdict

**BLOCK — R6，方案审计第 6/6 轮，全范围。**

本轮达到方案审计上限。B-05、B-06 保持 **Blocking**，作为以下开放决定交给用户：

1. 是否授权增加方案审计轮次，继续在现有 P0、P1、P2 完整范围及 128/240 行限制内修正 Unix PowerShell 执行边界。
2. 是否明确调整 Unix PowerShell 的交付范围或兼容合同。当前原始需求及 R6 的 I2、I5 仍然有效，审计员无权自行缩减。

保持 `Approved revision: none`、`Implementation allowed: no`。当前版本不得进入实施、验证完成或提交流程。

### 方案第 7 轮 R7 · ses_d91efef8dffebP5sLWxnhVfz3c

## Blocking findings

### B-07 Unix PowerShell 引导会覆盖脚本主动设置的进程退出码

- Violated invariant: I2、I5。切换传输方式后，必须保留原生脚本的退出状态，禁止将执行失败报告为成功。
- Evidence class: reachable
- Producer and execution path: Linux/macOS 配置 `pwsh`，两代工具均能接收并授权包含 `$Host.SetShouldExit(7)` 的长脚本。这是 PowerShell 的公开宿主接口，也有实际调用方。例如 Pester 4.10.1 的 `Invoke-Pester -EnableExit` 通过该方法将失败测试数量设置为进程退出码。R7 在用户脚本执行结束后，无条件再次调用同一宿主方法，将退出码改写为依据 `$?` 计算的 0 或 1。
- Source evidence: `packages/core/src/tool/bash.ts:35-36,275-289,341-355,373`、`packages/opencode/src/tool/shell.ts:648-654,798-815,863-891`。PowerShell 7.4.19 的 [SessionState.cs:300-306](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/SessionState.cs#L300-L306) 将 `$Host` 绑定到同一个宿主对象；[InternalHost.cs:203-206](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/hostifaces/InternalHost.cs#L203-L206) 将调用直接转交给 ConsoleHost；[ConsoleHost.cs:1073-1093](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1073-L1093) 每次调用都会覆盖 `_exitCodeFromRunspace`，且正常宿主分支只设置状态，不抛出 `ExitException`；[ConsoleHost.cs:1598-1615](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1598-L1615) 优先使用该值作为最终进程退出码。真实使用场景见 [Pester.psm1:749-751,1193-1195](https://github.com/pester/Pester/blob/4.10.1/Pester.psm1#L1193-L1195) 和 [TestResults.ps1:657-659](https://github.com/pester/Pester/blob/4.10.1/Functions/TestResults.ps1#L657-L659)。
- Canonical-plan evidence: `docs/plans/powershell-command-transport.md:233-236,324-330,378,409,426,489`；隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:184-189`。新增的 `if ($?)` 检查的是管道创建是否成功；用户脚本随后在 `SetShouldExit` 的参数求值期间运行。T7 中的 `exit 7` 会抛出控制流异常，无法覆盖通过宿主方法设置退出码后正常返回的行为。
- Responsibility owner: `Shell.cmd` 的 Unix PowerShell 引导及终态处理。
- Concrete behavioral consequence: 以 `$Host.SetShouldExit(7)` 自然结束的脚本已将宿主退出码设为 7，但该方法本身执行成功，R7 随后以 `$? = true` 计算并重新写入 0。工具及嵌套 `execute` 调用会将失败的测试或构建误报为成功。该问题可由原生接口直接构造，不依赖安装 Pester。
- Pre-R1 baseline behavior on the same path: Linux 常规栈下，约 100000 字节脚本加 32000 字节环境仍可直接启动。固定基线使用 `pwsh -c <原文>`，保留宿主设置的退出码 7；R7 的保守预算会提前切换载体，覆盖原本正确的退出状态。真正超过系统限制时，基线是 `E2BIG`，修复后同样要求准确交付脚本结果。
- Round basis (later rounds): introduced by delta；strict class。R7 为解决 B-05 新增了宿主退出码写入，直接引入可达的失败误报成功路径。
- Minimal correction direction: 在 Unix PowerShell 的单次执行边界保留宿主已有的退出决定及自然收尾语义，避免由传输引导无条件重新裁定退出码，并用超过固定基线启动限制的原生脚本验证。

## Non-blocking findings

- **B-05 已解决。** R7 用 `$Host.SetShouldExit` 替代强制 `exit`，允许外层输出处理器完成正常收尾。T7 已加入默认对象表格的内容和状态断言。
- **B-06 已解决。** R7 复用 ConsoleHost 的 `MergeMyResults(Error, Output)` 语义，使原生 stderr 恢复默认下游。T7 已加入连续两行错误输出断言。
- **B-03、B-04 保持已解决。** 原文独立解析与表达式内终态读取均予以保留，未恢复追加退出语句的设计。
- 诊断计量已同步更新为 1/23，约 4.35%，符合预算。

## Follow-up

- **内层原生程序 argv 及 cmd.exe 的参数限制。** 保持固定基线行为。
- **用户手工 `!` 与模板 Shell 展开。** `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 继续走独立入口，保持此前复议后的 Follow-up 分类。

## Rejected speculation

- 不要求为 B-07 增加 Pester 专用逻辑、脚本关键词扫描、宿主私有字段探测或按命令类型分类的兼容分支。
- 不要求支持任意未知解释器、冻结命令对象或假设的第三类 Effect Command 成员。
- 不扩大内部 Base64 摘要范围，不引入模型提示词、临时脚本、备用解释器或失败重试。
- 缺少 Windows、macOS 或 ksh 原生环境本身不作为新增阻断理由。B-07 按上游公开接口、实际调用方及可达执行路径判定，未声称已经原生复现。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查完整 R7、Revision Delta、历轮记录、十个目标代码文件及其直接影响路径、隔离候选和 PowerShell 7.4.19 的宿主、解析、执行及输出实现。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整启动预算、短域编码、长域 stdin 和 T1 保持成立。 |
| P0 / I2 捕获和生命周期 | 通过。marker、IPC、fd0、双流转发、等待写入、取消及错误传播责任保持一致。 |
| P1 / I3 Base64 摘要 | 通过。AppProcess 与 spawner 共享描述规则，原有错误身份和普通命令描述得到保留。 |
| P2 / I5 Linux、macOS 启动预算 | 通过。UTF-8 字节、最终环境、Linux 单项与总量、XNU 总量均有对应依据。 |
| P2 / I2、I5 POSIX | 通过。fd3 传输与业务 stdin 分离，具备原文审批、完整读取和退出状态验证路径。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-07。** 已解决原生失败、提前返回、命名块、格式化输出和 stderr 换行问题，新增宿主退出码覆盖仍会改变原有执行结果。 |
| I4 行数、GUARD、提交 | 已规划。R7 估算生产 109/128 行、测试 176/240 行；实际实施后仍须重新核算并通过门禁。 |

**追加授权核验：** 已直接核查 `~/.local/share/opencode/log/opencode.log:853325-853326,854033-854034,854216-854217,854879-854880`，两个 question 请求均来自原始父会话，用户回答分别为追加两轮及授权临时验证。结合 `packages/opencode/src/question/index.ts:114-132` 的响应记录机制，确认本轮为第 7/8 轮，原始交付要求及行数限制保持不变。

**Revision Delta 核验：** R7 的实质变化集中于 `docs/plans/powershell-command-transport.md:324-330,344,378,409,426-427,489`。错误合并和正常结束具有明确兼容依据。直接恢复 R6 会重新引入 B-05、B-06；继续修正应聚焦原生终态归属，避免重新扩展 Shell 语法兼容逻辑。

**验证边界：** 已核查隔离目录中的 PowerShell 7.4.19 运行时及候选源码、原生对照与 AppProcess 实验的实际命令调用记录。§18 记录七项样本结果及双流比较。本轮遵守只读审计限制，未独立运行非 Git shell 命令。目标路径 `git diff --check HEAD` 通过，十个目标代码文件仍与原 R3 提交 `a6d807d43` 一致，实际生产 54 行、测试 70 行。Windows、macOS 和 ksh 原生验证仍未完成。

## Primary-path and fallback verdict

**阻断，B-07。**

按启动前预算选择唯一传输载体的整体方向成立。Windows 编码与 stdin、Unix 普通 argv 与独立输入路径互斥，未发现失败后重跑、备用解释器或新增配置绕行。

Unix PowerShell 的新引导在脚本已经通过公开宿主接口确定退出结果后，再次将其改写为布尔成功状态。该路径破坏了原生失败语义，违反 I2、I5。

## Release verdict

**BLOCK — R7，方案审计第 7/8 轮，全范围。**

保留 `Approved revision: none`、`Implementation allowed: no`。

修订同一 canonical plan，递增 revision，记录 B-07 的解决方式及原生验证依据后，进行第 8 轮全范围审计。

### 方案第 8 轮 R8 · ses_d91efef8dffebP5sLWxnhVfz3c

## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-07 已解决。** `docs/plans/powershell-command-transport.md:324-330` 删除了引导对 `$Host.SetShouldExit` 的主动写入，改为在同一 `return [void](...)` 表达式中完成原生管道，由 ConsoleHost 结算退出状态。隔离候选与该设计逐字一致。PowerShell 7.4.19 的 [Compiler.cs:5556-5609](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/parser/Compiler.cs#L5556-L5609) 和 [ConsoleHost.cs:1598-1615](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1598-L1615) 支持该行为。
- **B-03 至 B-06 保持已解决。** 独立原文解析、提前返回、普通失败状态、格式化输出自然收尾及原生 stderr 换行均有对应路径和验证。
- **N-02 验证记录精度。** §18 的 11 组同输入对照命令实际比较退出状态、stdout 末 290 字符和 stderr 前 500 字符。`docs/plans/powershell-command-transport.md:426` 的“双流字节全部一致”表述超出该比较方法直接证明的范围。建议将其修正为实际比较范围。关键状态、表格内容及 stderr 完整换行另有独立断言，本项属于非阻断记录修正。

## Follow-up

- **内层原生程序 argv 及 cmd.exe 的长度限制。** 各自仍受操作系统及解释器限制，保持固定基线行为，不改写用户命令。
- **用户手工 `!` 与模板 Shell 展开。** `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 继续使用独立的 `Shell.args` 和 `Process.text` 入口，维持此前复议后的 Follow-up 分类。

## Rejected speculation

- 不要求为未知 Shell 方言、冻结命令对象或假设的第三类 Effect Command 成员增加兼容逻辑。
- 不要求针对 PowerShell 关键字、Pester 或特定脚本类型增加扫描、重写或额外退出策略。
- 不扩大内部 Base64 摘要的识别范围，不增加模型提示词、配置项、临时脚本、替代解释器或失败重试。
- Windows、macOS 和 ksh 的原生环境限制已明确记录，保留相应验证入口，不凭缺少本机平台构造新的行为缺陷。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查完整 R8、Revision Delta、历轮审计记录、原 R3 提交 `a6d807d43`、十个目标代码文件及其受影响的生产、消费和测试路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整启动预算包含路径引号、编码取整和终止 NUL，保留短域编码，超长域使用独立正文及 stdin。 |
| P0 / I2 捕获与生命周期 | 通过。两代入口、命令标记、IPC、宿主 fd0、双流转发、写入结算、取消及失败传播责任一致。 |
| P1 / I3 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 复用同一描述规则，保留普通命令及错误身份。 |
| P2 / I5 Linux、macOS 预算 | 通过。UTF-8 字节、最终环境、Linux 单项及总量、macOS 参数及环境总量均有对应依据。 |
| P2 / I2、I5 POSIX | 通过。独立 fd3 传输、业务 stdin 隔离、尾随换行保护、原文审批及退出状态均有验证路径。 |
| P2 / I2、I5 Unix PowerShell | 通过。原生管道独立解析脚本，保留错误流连接及 ConsoleHost 的终态决定，覆盖此前 B-03 至 B-07。 |
| T1–T8 基线敏感性 | 通过。新增长命令行为用例能够检出固定基线的启动失败；T4 能检出原始编码泄露；T5 复用原有标准命令和管道行为验证。 |
| I4 行数、GUARD、提交 | 通过方案阶段审计。预计生产 109/128 行、测试 176/240 行。实施后仍须按实际差异及门禁结果验收。 |

**Revision Delta 核验：** R8 的实质修改集中于 `docs/plans/powershell-command-transport.md:324-330,378,409,426,456,490`。本轮删除了 R7 的主动退出码覆盖，保留同一解释器、同一原生管道、同一输入载体及既有错误流语义。没有新增生产文件、诊断分支或替代成功路径。该调整直接解决 B-07，并简化了终态处理。

**验证证据：**

- 已核查原始父会话的追加两轮授权及隔离验证授权记录，本轮为第 8/8 轮。
- 已核查 Linux PowerShell 7.4.19 运行时、隔离候选、实际实验调用记录和对应版本的上游源码。391 字符固定引导与 R8 规格一致。
- §18 记录的九组实际长脚本退出码为 `1/1/0/0/7/0/0/7/0`，覆盖普通失败、提前返回、命名块、恢复成功、指定退出码、表格输出、stderr 换行和宿主退出决定。
- 当前十个目标代码文件仍与原 R3 提交一致，生产增删合计 54 行、测试增删合计 70 行；目标路径 `git diff --check HEAD` 通过。
- 本轮遵守只读审计限制，未独立执行非 Git shell 命令。Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获、macOS 和 ksh 仍为明确未验证项。R3 历史测试和 GUARD 结果仅适用于当时范围。

## Primary-path and fallback verdict

**通过。**

两代工具在原文授权后由 `Shell.cmd` 按实际解释器、平台和启动预算确定唯一传输载体，沿现有 spawner 执行一次。

Windows 的短域编码与长域 stdin、Unix 的普通 argv 与长域独立输入均属于互斥的主合同分支。Unix PowerShell 的原生管道保持脚本独立解析，由宿主自然完成格式化输出和退出结算。

已核实无条件超长编码、固定忽略输入、重复参数描述及历次中间方案的脚本追加和主动退出码覆盖均有明确替换或删除决定。未发现失败重跑、备用成功路径、吞错成功或责任越界。

共享错误摘要属于诊断路径，预计占比 1/23，约 4.35%，符合预算。

## Release verdict

**APPROVE — R8，方案审计第 8/8 轮，全范围。**

批准范围仅限 `docs/plans/powershell-command-transport.md` 当前 R8 的完整设计、文件清单、行为合同、TDD 和验证要求。

允许原样记录本次 verdict，并执行行政状态转换：

```text
Status: approved
Revision: R8
Approved revision: R8
Implementation allowed: yes
```

N-02 可作为非阻断记录修正处理。任何实质性设计、范围、接口或测试合同变更仍须重新取得批准。

本次批准仅适用于方案。完整实施仍须通过固定基线红绿验证、实际行数限制、包内检查、GUARD、独立实现审计及用户指定的提交合同。

### 方案第 9 轮 R9 · ses_d9168eaf6ffel3tNE41tpvWZ1y

## Blocking findings

No blocking findings.

## Non-blocking findings

- **实现第 3 轮 B-02 已解决。** R9 删除 fd3、尾标和 `eval`，将超预算 POSIX 正文作为原生脚本交给既定解释器。Bash 的 [shell.c:684-689,749-752,811-812](https://github.com/gnu-mirror-unofficial/bash/blob/master/shell.c#L684-L689) 和 [trap.c:944-989](https://github.com/gnu-mirror-unofficial/bash/blob/master/trap.c#L944-L989) 支持该执行语义。退出处理器可以直接观察末条管道状态，避免 `eval` 返回时覆盖 `PIPESTATUS`。T9 同时能检出固定基线的 `E2BIG` 和 R8 的错误成功状态。
- **N-03：Unix 红灯命令的记录精度。** `docs/plans/powershell-command-transport.md:293-309` 展示的是 R9 的 `Shell.prepare` 调用，固定基线尚无该接口。建议明确标注基线实验使用原 `Shell.cmd(file, command, "linux")` 和 `stdin: "ignore"`，候选实验使用当前展示的调用。已核对 R8 历史快照、原始失败结果及两代工具测试，原始缺陷仍有可执行的验证路径。本项属于非阻断记录修正。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序 argv 和 `cmd.exe` 的长度限制 | 外层解释器成功启动后，内层程序仍受各自的启动限制。保持原有命令语义，不自动重写内层程序。 |
| 用户手工 `!` 和模板 Shell 展开 | `packages/opencode/src/session/prompt.ts:947-948,2569-2572` 分别使用独立的 `Shell.args` 和 `Process.text` 路径，保持基线行为，延续原复议结论。 |

两项均已记录在 `docs/plans/powershell-command-transport.md:477-482`。

## Rejected speculation

- 不要求为未知 Shell 方言、冻结的命令对象或假设的第三种 Effect Command 增加兼容分支。
- 不要求解析脚本中的 `trap`、`PIPESTATUS`、`return` 等关键字来决定传输方式。
- 不要求增加备用解释器、失败重跑、模型提示词、配置开关或额外的脚本存储机制。
- 用户已明确接受超长 POSIX 脚本的 `$0` 变化及宿主被强杀时的残留风险，见 `docs/plans/powershell-command-transport.md:145-147`。这些已授权差异不构成阻断。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮覆盖原始需求、R9 完整规格、R8 历史快照、历轮审计记录、六个生产文件、四个测试文件及其直接影响的生产和消费路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。预算覆盖完整包装、UTF-16LE 编码膨胀、路径引号、分隔符及终止 NUL。独立核算 15,139 字符样本为 41,804，边界样本为 32,767 和 32,769。 |
| P0 / I2 捕获生命周期 | 通过。两代命令对象标记、IPC、host fd0、双流并发转发、stdin 写入结算及失败传播均有明确责任。见 `packages/core/src/windows-shell-output.ts:430-455,733-793`。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 共用摘要规则，保留执行身份及普通命令描述。 |
| P2 / I5 Linux、macOS 参数预算 | 通过。已核查 Linux 单项和总体限制、XNU 参数及环境计量，以及 V1 插件环境和 V2 最终环境来源。 |
| P2 / I2、I5、I6 POSIX | 通过。授权后创建独立私有目录，独占写入 UTF-8 脚本，保持业务 stdin EOF，使用原生顶层入口，执行作用域负责释放。 |
| P2 / I2、I5 Unix PowerShell | 通过。保留独立原文解析、错误流连接及宿主自然结算，覆盖此前 B-03 至 B-07。 |
| T1–T9 基线敏感性 | 通过。新增长命令用例均能暴露基线启动能力缺失；T4 检出原始编码泄露；T5 复用原有标准命令及管道测试。 |
| I4 范围、行数、GUARD 和提交 | 通过方案阶段审计。预计生产约 124/128 行、测试约 180/240 行。实施后按固定基线实际增删总和及 GUARD 结果验收。 |

**Revision Delta 核验：**

- 已对照 R8 审计快照 `cbcc3244c` 和当前 R9。主要变化为 `Shell.prepare`、POSIX 私有脚本及资源作用域、T6 迁移和 T9，见 `docs/plans/powershell-command-transport.md:330-334,388,418-422,504`。
- 新增 I6 直接对应真实退出状态回归和用户追加授权。撤回整个 Unix 增量会遗漏 P2；恢复 R8 的 `eval` 会重现 B-02。当前选择直接复用解释器的原生脚本入口，移除了原有的命令替换、尾标和二次解释。
- `packages/core/src/fs-util.ts:31-49,200-221` 已提供所需文件系统能力。`node_modules/@effect/platform-node-shared/src/NodeFileSystem.ts:132-175,596-612` 支持私有目录创建、作用域递归释放及独占写入；`node_modules/effect/src/internal/effect.ts:3805-3814,3838-3854` 确认作用域退出和资源登记语义。无需新增文件系统服务。
- V1 的原执行作用域及超时竞争位于 `packages/opencode/src/tool/shell.ts:647-685`；V2 的执行、捕获和错误映射位于 `packages/core/src/tool/bash.ts:337-356,416-443`。R9 的准备和释放责任与这两处生命周期匹配，保留既有权限及输出归档所有权。

**验证证据：**

- 已直接核查隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:192-221`，其载体选择、私有目录、`wx`、`0600`、原文写入和原生脚本入口符合 R9。
- `docs/plans/powershell-command-transport.md:435-444` 记录了 Bash 退出状态对照、并发文件隔离、权限、原文一致性、中断和启动失败后的清理，以及 PowerShell 和 IPC 隔离实验。
- 只读 Git 检查确认原提交 `a6d807d43` 的父提交为固定基线，当前十一条任务路径的暂存内容与原提交一致。当前任务路径 `git diff --check HEAD` 通过。
- 当前工作区仍是受阻的 R8 实现，实际生产增删合计 112 行、测试 147 行。R9 尚待批准后实施。
- 本轮未独立执行非 Git shell 命令。Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获、macOS 和 ksh 仍为明确未验证项。R8 的测试和 GUARD 结果仅适用于其历史版本，R9 实施后须重新执行。

## Primary-path and fallback verdict

**通过。**

两代工具在原文授权后，按既定解释器、平台及启动预算预先确定唯一传输载体，沿现有 spawner 执行一次。

- Windows PowerShell：预算内使用原编码参数，超预算使用 stdin。
- Unix PowerShell：预算内使用原 argv，超预算使用 stdin 和原生管道。
- Unix POSIX：预算内使用原 argv，超预算使用用户授权的私有脚本。
- 其他既有输入域保持原合同。

已核查无条件超长编码、固定忽略输入、重复参数描述、模块级身份集合、POSIX `eval` 及历次 Unix PowerShell 退出码补偿方案的删除或替换决定。

未发现失败重跑、备用成功路径、吞错成功或责任越界。共享错误摘要只承担诊断职责，预计决策占比为 1/23，约 4.35%，符合预算。

## Release verdict

**APPROVE — R9，方案审计累计第 9/10 轮，全范围。**

批准对象仅限 `docs/plans/powershell-command-transport.md` 当前 R9，审计时 Git blob 为 `992f2d338ca14074dcd876728f219042862d9ff8`。

允许原样记录本次 verdict，并执行行政状态转换：

```text
Status: approved
Revision: R9
Approved revision: R9
Implementation allowed: yes
```

实施完成后仍须按固定基线执行完整差异审计、红绿验证、GUARD 和独立实现审计。实现审计累计上限为 5 轮，下一轮为第 4 轮。仅在实际实现获得批准并达到 `verified` 后，方可执行用户授权的提交。

### 方案第 10 轮 R10 · ses_d911e5446ffek9mnld2SAg5U8R

## Blocking findings

### B-08 Unix PowerShell 的固定编码读取器会丢弃正文开头的 U+FEFF，改变命令语义

- **Violated invariant:** I2、I5。长命令传输必须保留已授权的脚本原文、输出和退出状态，不能因传输方式改变而将原有失败结算为成功。
- **Evidence class:** reachable
- **Producer and execution path:** 两代工具的 `command` 均为未限制首字符的 `Schema.String`。JSON 解码后，命令可以包含开头的 U+FEFF，例如来自带有字节序标记的脚本文本。原文通过审批后，Unix PowerShell 超预算分支执行 `Buffer.from(command, "utf16le")`，通过 fd3 发送；固定引导使用 `[IO.StreamReader]::new($__opencodeFd,[Text.Encoding]::Unicode)` 读取，随后调用 `AddScript`。
- **Source evidence:** `packages/core/src/tool/bash.ts:36,203-215,275-289,339-355`、`packages/opencode/src/tool/shell/prompt.ts:17-21`、`packages/opencode/src/tool/shell.ts:349-362,864-895`、`packages/core/src/shell.ts:192-219,473-478,591-593`。已直接核查隔离候选 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:182-191,211-223`，其中的 569 字符引导与 R10 逐字一致。

  .NET 8 的 [StreamReader.cs:114-120,168-175](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/IO/StreamReader.cs#L114-L120) 显示，该构造函数默认检测编码，同时根据指定编码的 preamble 初始化独立的 `_checkPreamble`。[UnicodeEncoding.cs:23-24,1746-1750](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/Text/UnicodeEncoding.cs#L1746-L1750) 确认 `Encoding.Unicode` 的 preamble 为 `FF FE`。[StreamReader.cs:549-575,631-640](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/IO/StreamReader.cs#L549-L575) 在匹配后直接移除这两个字节。

  PowerShell 7.4.19 的 [CommandLineParameterParser.cs:1529-1539](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/CommandLineParameterParser.cs#L1529-L1539) 将 `-c` 后的参数原样组成命令字符串。[tokenizer.cs:762-794,5066-5078](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/parser/tokenizer.cs#L5066-L5078) 和 [CharTraits.cs:237-250](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/parser/CharTraits.cs#L237-L250) 表明，U+FEFF 属于 Unicode `Cf` 类，既不是此处的空白字符，也不是字母。它进入通用 token 扫描，区别于正常 `exit` 关键字的扫描路径。
- **Canonical-plan evidence:** `docs/plans/powershell-command-transport.md:192,247,256-259,340-353,403,432-437,453-455`，特别是 §10.10 第 348 行的读取器构造方式。现有字节对照检查的是发送端 UTF-16LE 内容；实际 PowerShell 对照样本以普通注释开头，未覆盖读取器对开头字节的处理。
- **Responsibility owner:** `Shell.prepare` 所拥有的 Unix PowerShell 固定传输引导及其字节解码合同。
- **Concrete behavioral consequence:** 下列是可通过现有命令接口表达的输入，其中 `\uFEFF` 表示实际的首个 Unicode 字符：

  ```js
  const command = "\uFEFFexit 0\nexit 7\n#" + "x".repeat(100_000)
  ```

  在计划已经验证可触发保守预算选择的 Linux 普通栈及 32,000 字节附加环境下，R10 的读取器会移除首字符，使第一条语句成为正常的 `exit 0`，后面的 `exit 7` 不再执行。执行结果可以从原来的失败变成成功。这里的错误发生在 fd3 完成交付之后，发送端字节相等、启动配置读到 EOF、管道状态正确都无法发现它。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `37eadd0fb` 的 `packages/core/src/shell.ts:180-184` 直接传递 `["-c", command]`；Core 和 V1 分别在 `packages/core/src/tool/bash.ts:341-349`、`packages/opencode/src/tool/shell.ts:351-357` 使用该参数及 `stdin: "ignore"`。对于上述在普通栈可以启动的输入，PowerShell 接收 U+FEFF 开头的通用命令 token，第一条语句不会被识别为 `exit 0` 关键字。在默认环境中，该命令查找失败，随后显式退出语句仍可报告 7。真正超过内核上限的同类输入在基线则为 `E2BIG`。
- **Round basis (later rounds):** strict class。R10 延续了早期 Unix PowerShell 读取器的编码行为，但该转换相对固定基线改变了可启动命令的解释及退出结果，符合 `.opencode/policy/first-principles-engineering.md:473-475,520-539` 的既有行为回归门禁。
- **Minimal correction direction:** 在现有 Unix PowerShell fd3 引导内按固定 UTF-16LE 原文字节解码，避免读取器消耗正文中的编码标记，并用同输入的原生 `-c` 对照及真正超限的命令验证；保留现有单次启动和独立管道。

本项依据公开输入合同、生产调用链及 PowerShell、.NET 的实际实现判定为可达。本轮未独立执行该非 Git 实验，故分类为 `reachable`。

## Non-blocking findings

- **实现 B-03 的原始问题已在方案层解决。** R10 将 Unix PowerShell 正文移至 fd3，维持 fd0 的 EOF 和正常 profile 加载。`packages/core/src/cross-spawn-spawner.ts:149-208,545-552` 已提供额外输入描述符、作用域写入及关闭能力；隔离候选和临时 `profile.ps1` 与本次专项实验的输入一致。该修正有明确用户授权和真实行为依据。
- **既往修正继续有效。** 模块级可变集合、标准命令和管道命令的穷尽处理、PowerShell 提前返回和命名块、表格输出、stderr 行边界、宿主退出码，以及 Bash 的 `EXIT` trap 管道状态均保留了相应设计和验证路径。
- **N-04 预算记录存在小幅差异。** §15 的生产文件分项合计为 126 行，§19 估计为 127 行；当前保留的 `windows-shell-output.ts` 相对基线实际为 13 增、6 删。当前十个代码文件仍为 R9 内容，生产 125 行、测试 170 行。尚不能据此判定 R10 必然超限，正式实施须以固定基线的实际 `git diff --numstat` 为准。
- §18 第 454 行同时记载了原 stdin 实验与当前 569 字符引导。建议行政记录时明确区分历史实验和 fd3 实验，避免将历史运行结果误读为当前读取器的独立验证。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序及 `cmd.exe` 的参数上限 | 外层 shell 成功启动后，内层程序仍受自身参数限制。此次保持原行为，不改写模型命令。 |
| 用户手工 `!` 和模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2575` 分别使用 `Shell.args` 和 `Process.text`。保持此前复议后的分类，不纳入模型工具传输修复。 |

## Rejected speculation

- 不要求防御主动访问内部 fd3 的任意恶意启动配置。现有证据证明的是正常 profile 读取标准输入与传输发生冲突，R10 已对这一实际责任边界作出修正。
- 不将任意自定义解释器推定为 POSIX 或 PowerShell，也不要求额外解释器、命令重写、启动失败后的重试。
- 不要求恢复用户已经明确接受的 POSIX 文件入口 `$0` 差异，或为进程遭强杀而引入额外持久化清理机制。
- 不将 Windows、macOS、ksh 缺少本机运行环境直接判定为设计缺陷。本轮分别核查可用的源码合同、隔离实验及保留的原生测试入口。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`，当前 HEAD 一致。已核查完整需求、R10、前轮记录、R9 实现送审快照 `5f10001f`、六个生产文件、四个测试文件及直接受影响的调用链。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 方案通过。独立核算包装长度 495，现场 15,139 字符样本由 41,804 个命令行单元降至 225。等长路径的无空格及带空格边界分别为 32,767 和 32,769。 |
| P0 / I2 宿主输入、输出及生命周期 | 方案通过。两代 leaf 标记最终命令；IPC 保持旧消息兼容；宿主先接入双流，再等待 stdin 写入和关闭，继续由原作用域、Job 和完成协议负责收尾。 |
| P1 / I3 内部 Base64 错误摘要 | 方案通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 共用描述规则，保留程序名、参数开关、长度和失败身份。 |
| P2 / I5 Linux、macOS 预算 | 方案通过。核对了 Linux 的单参数、栈及指针预算，XNU 的 macOS 参数空间和环境计量，以及两个实际生产入口的最终环境。 |
| P2 / I2、I5、I6 POSIX | 方案通过。授权后准备独占私有脚本，保留原解释器、顶层退出和 stdin EOF；`node_modules/@effect/platform-node-shared/src/NodeFileSystem.ts:132-175,596-612` 支持目录生命周期、独占写入及权限。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-08。** fd3 解决了 profile 提前读取 stdin 的问题；接收端仍存在改变原始文本的确定性解码转换。 |
| T1–T10 | T1–T4、T6–T10 的超限或泄露样本可以暴露固定基线缺陷；T5 复用已有标准及管道回归。T10 同时能检出基线 `E2BIG` 和 R9 的输入丢失。当前验证对 B-08 不敏感。 |
| I4 行数、提示词、配置、GUARD | 当前保留内容在硬上限内，计划具有具体的包内测试、类型检查、GUARD 及提交检查命令。R10 尚未实施，最终机械检查结果待验证。 |
| 审计及提交授权 | 已核对追加授权记录、撤回提交 `a6d807d43` 的父提交及十一条任务路径的暂存内容。当前仍处于方案审计阶段。 |

### Revision Delta 核验

- 相对 R9 实现送审快照，当前十个代码文件未变化；此次修改集中在 canonical plan。
- R10 的实质增量为 Unix PowerShell 独立 fd3、读取和释放、两代 leaf 的描述符接线及 T10；POSIX 私有脚本、Windows stdin 和 P1 描述规则均予保留。
- 已直接核查 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:182-229`、临时 profile、`~/.local/share/opencode/log/opencode.log:889683,889938-889944` 对应的用户回答和隔离实验调用记录。
- 恢复 R9 的 stdin 方案会重新引入实现 B-03。现有 fd3 增量具有必要性，B-08 的修正应留在读取边界，无需增加第二种传输或失败恢复机制。
- 本轮只运行了只读 Git 检查；测试执行结果来自计划中的实验记录，独立核查覆盖实际源码、实验脚本、调用参数和外部运行时合同。

## Primary-path and fallback verdict

**BLOCK，仅 B-08。**

计划保持了清晰的单次启动路径：

- Windows PowerShell：预算内编码 argv，超限时 stdin。
- Linux/macOS POSIX：预算内原生 argv，超预算时使用已授权的私有脚本。
- Linux/macOS PowerShell：预算内原生 argv，超预算时独立 fd3。
- 普通进程、其他平台及未知方言：保持原合同。
- 消息摘要：唯一共享诊断判定，不产生执行成功结果。

未发现启动失败后的替代解释器、重新执行、catch-and-success、额外配置或模型提示词。诊断决定面约为 1/24，符合预算。

B-08 位于唯一主路径本身。当前传输对不同的原始字符串可能产生相同的待执行文本，破坏了原文执行及退出状态合同。

## Release verdict

**BLOCK — R10，方案审计累计第 10/10 轮，全范围。**

审计对象：`docs/plans/powershell-command-transport.md`，Git blob `14a19f90eda6ffcdf7cf8b1e479d7b82d616bd61`。

保留以下状态：

```text
Status: audit-required
Revision: R10
Approved revision: none
Implementation allowed: no
```

B-08 保持阻断。当前授权的方案审计轮次已经用尽，该项转为需要用户决定的开放事项。继续修订和独立方案复审需要追加轮次授权；当前不得进入 R10 实施、verified 或最终提交。

### 方案第 11 轮 R11 · ses_d911e5446ffek9mnld2SAg5U8R

## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-08 已解决。** R11 在 `docs/plans/powershell-command-transport.md:351-360` 将 Unix PowerShell 读取器调整为固定小端、无前导的 `UnicodeEncoding(false, false)`，同时关闭 `StreamReader` 的自动编码探测。已核对 [.NET StreamReader.cs:119-120,168-175,540-545,631-640](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/IO/StreamReader.cs#L168-L175) 和 [UnicodeEncoding.cs:39-44,1746-1750](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/Text/UnicodeEncoding.cs#L1746-L1750)，两处设置分别消除了首字符丢失和编码误判。隔离候选的 594 字符引导与 canonical plan 逐字一致。
- **N-04 已解决。** `docs/plans/powershell-command-transport.md:416-421,483` 的生产文件分项合计为 127 行，与总估算一致。测试分项和总估算仍有差异，两者均在 240 行以内，最终以实施后的实际增删合计验收。
- **既往阻断保持解决。** Unix PowerShell 的 profile 输入冲突、末条原生失败、提前返回、命名块、表格输出、stderr 换行和宿主退出码，以及 Bash 的 `EXIT` trap 管道状态，均保留了对应的修复和验证路径。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序和 `cmd.exe` 的参数上限 | 外层解释器启动后，内层程序仍受自身参数限制。维持原有行为，不自动改写用户命令。 |
| 用户手工 `!` 和模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2575` 分别使用独立的 `Shell.args` 和 `Process.text`。此次模型工具传输修改保持这些入口的基线行为，维持此前复议结论。 |

## Rejected speculation

- 不要求增加第二种解码器、传输失败后的重试或备用解释器。固定编码合同足以解决 B-08。
- 不要求防御主动操作内部 fd3 的任意启动配置。已确认的正常 profile 读取 stdin 场景由独立输入管道解决。
- 不要求扩大到未知 shell 方言，也不增加模型提示词、配置、依赖或额外进程。
- POSIX 文件入口的 `$0` 变化和宿主遭强杀时可能残留文件，属于用户明确接受的边界。正常执行、错误、取消和超时仍须按作用域清理。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查了完整原始需求、追加授权、R11、历轮审计记录、六个生产文件、四个测试文件及直接影响的调用链。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 通过。独立核算固定包装长度 495，现场 15,139 字符样本原始启动长度为 41,804，固定引导为 225。等长路径的无空格及带空格边界分别为 32,767 和 32,769。 |
| P0 / I2 输入及捕获生命周期 | 通过。两代工具在原文授权后标记最终命令对象，宿主接收正文，启动双流转发后等待 stdin 写入和关闭。捕获、错误、取消和 Job 生命周期仍归现有 owner。见 `packages/core/src/windows-shell-output.ts:430-455,733-794`。 |
| P1 / I3 Base64 错误摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 使用同一个描述规则，保留普通命令参数、失败原因和捕获身份。 |
| P2 / I5 Linux、macOS 预算 | 通过。核对 Linux 单参数和低栈预算、XNU 参数空间及环境计量，两个生产入口均使用最终环境进行判断。 |
| P2 / I2、I5、I6 POSIX | 通过。原生顶层脚本入口保留管道退出状态和业务 stdin EOF。`node_modules/@effect/platform-node-shared/src/NodeFileSystem.ts:132-175,596-612` 支持现有方案的私有目录、独占写入、0600 权限和作用域释放。 |
| P2 / I2、I5 Unix PowerShell | 通过。fd3 由 `packages/core/src/cross-spawn-spawner.ts:149-208,545-552` 接入现有输入管道；固定编码读取器保留首字符，profile 和业务 stdin 保持原 EOF，原生管道负责输出与退出状态。 |
| T1–T10 基线敏感性 | 通过。超长启动、错误泄露及实际执行结果均有对应验证。T10 使用超过 1 MiB 的输入，能够检出固定基线的 `E2BIG`，同时覆盖 profile 消费正文和首字符丢失。T5 复用现有标准及管道行为测试。 |
| I4 行数、GUARD、提示词及提交范围 | 方案通过。生产预计 127/128 行，测试估算在 240 行内，当前计划 1,886/2,600 行。具备明确的包内测试、类型检查、GUARD、提交钩子和指定路径提交步骤。 |

### Revision Delta 核验

直接比较了 R10 的 Git blob `14a19f90eda6ffcdf7cf8b1e479d7b82d616bd61` 与 R11 的 `1fc77a16a1550ff42c9c0575ca5318a55065f1cb`。

- R11 的行为增量限于 Unix PowerShell 固定解码方式和 T10 的首字符验证；保留 R10 的独立 fd3、POSIX 私有脚本、Windows stdin 和 P1 摘要设计。
- 已核查 `/tmp/opencode-ps-cEGrSYOq/unix-shell.ts:182-229`。候选通过修改现有读取器解决首字符问题，无新增分支、状态、备用成功路径或生产文件。恢复旧读取方式会重新引入 B-08。
- 已核查 `~/.local/share/opencode/log/opencode.log:902842` 的追加授权，以及 `903122-903127` 对应的八组双尺寸首字符对照、九组长脚本、十一组原生对照、两组 profile 和语法检查调用记录。
- `docs/plans/powershell-command-transport.md:462-463` 记录修正后的退出状态和完整双流对照结果。发送端、接收端和原生 `-c` 的验证责任明确。
- 当前十个代码文件与 R9 实现送审快照 `5f10001f` 一致，仍为生产 125 行、测试 170 行。R11 的正式实施及最终机械检查尚待执行。当前任务范围的 `git diff --check` 通过。

### 验证边界

本轮仅执行只读 Git 检查。独立核查包括仓库源码、测试、隔离候选、实验调用记录及上游运行时合同。实验运行结果以 canonical plan 的记录为依据。

Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS 和 ksh 的本机运行仍为明确未验证项。计划保留了相应的原生验证入口和环境限制说明。

## Primary-path and fallback verdict

**PASS。**

各平台在原文授权后、首次启动前选择唯一载体：

- Windows PowerShell：预算内使用原编码 argv，超限使用 stdin。
- Linux/macOS POSIX：预算内使用原生 argv，超预算使用授权的私有脚本。
- Linux/macOS PowerShell：预算内使用原生 argv，超预算使用独立 fd3 和固定 UTF-16LE 解码。
- 其他平台、未知方言及普通进程：保持原有合同。

已核查无条件长参数传递、固定忽略宿主输入、模块级 WeakSet、重复参数描述、POSIX `eval` 和 Unix PowerShell 共享 stdin 的替换或删除决定。各项生产概念均有需求、既有行为或实际回归依据，职责归属与现有模块一致。

未发现失败后重新执行、备用解释器、错误转成功或新增配置绕行。唯一共享摘要判定约占决策面的 1/24，即 4.17%，符合诊断预算。

## Release verdict

**APPROVE — R11，方案审计累计第 11/12 轮，全范围。**

批准对象：`docs/plans/powershell-command-transport.md`，Git blob `1fc77a16a1550ff42c9c0575ca5318a55065f1cb`。

允许原样记录本轮 verdict，并作以下行政状态转换：

```text
Status: approved
Revision: R11
Approved revision: R11
Implementation allowed: yes
```

本次批准仅适用于上述精确方案。实施后仍须完成 TDD、原始反馈复验、128/240 行硬上限检查、GUARD、包内验证和独立实现审计。通过实现审计并记录 `verified` 后，方可执行最终提交。

### 方案第 12 轮 R12 · ses_d911e5446ffek9mnld2SAg5U8R

## Blocking findings

No blocking findings.

## Non-blocking findings

- **实现 B-04 已按用户明确确认的原生文件语义解决。** 已核查 `~/.local/share/opencode/log/opencode.log:912108,924261` 的提问与回答记录，以及 `docs/plans/powershell-command-transport.md:141-143` 的授权原文。R12 将这一确认限定在超预算 POSIX 脚本，保留预算内的 `-c`、原始脚本内容和解释器实际退出码。
- 已核查 Debian Bash 的 [config-top.h:111-113](https://sources.debian.org/src/bash/5.2.15-2/config-top.h/#L111) 和 [shell.c:1131-1162,1200-1209](https://sources.debian.org/src/bash/5.2.15-2/shell.c/#L1131)。SSH 环境下 `bash -c` 与脚本文件入口确实可能采用不同的启动配置。R12 §18、§20 已记录 `pipefail` 导致的退出状态差异，符合本次用户确认的边界。
- **方案 B-08、实现 B-03 保持解决。** `packages/core/src/shell.ts:182-191,218-223` 使用独立 fd3、无前导的小端 Unicode 编码及关闭自动探测的读取器。`packages/core/test/shell.test.ts:143-167` 保留真实 profile 和首字符联合验证。
- 此前 PowerShell 提前返回、命名块、表格输出、stderr 行边界、宿主退出码及 Bash `EXIT` trap 管道状态的修正均已保留。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序及 `cmd.exe` 的参数上限 | 外层解释器成功启动后，内层程序仍受自身参数限制。保持原行为，不自动改写模型命令。 |
| 用户手工 `!` 及模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2573` 使用独立的 `Shell.args` 和 `Process.text`，保持基线行为，维持此前复议结论。 |

SSH 下原生文件启动配置的差异已经纳入用户确认的验收合同，不再作为未解决缺陷或额外修复任务。

## Rejected speculation

- 不要求手工加载 `.bashrc`、强制启用 `pipefail` 或在工具层重新计算退出码。这些操作会改变用户已选择的原生文件模式语义。
- 不要求增加第二种脚本解释、编码探测、失败重试或备用解释器。
- 不将任意自定义 shell 推定为已知方言，不增加模型提示词、配置项、依赖或额外进程。
- 不要求为用户已接受的进程强杀残留风险增加持久化清理机制。正常完成、失败、取消和超时仍须释放作用域资源。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮核查完整需求、追加授权、R12、历轮记录、六个生产文件、四个测试文件以及直接受影响的调用链。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 通过。包装长度为 495，现场 15,139 字符样本由 41,804 降至 225 个 UTF-16 单元。路径引号边界分别为 32,767 和 32,769。 |
| P0 / I2 宿主输入及捕获生命周期 | 通过。两代工具授权后标记最终命令对象，IPC 传递正文，宿主并发转发双流并等待 stdin 写入与关闭。原有取消、Job 和完成协议保持。见 `packages/core/src/windows-shell-output.ts:430-455,733-794`。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 复用同一描述规则，保留程序名、大小、异常原因和捕获身份。 |
| P2 / I5 Linux、macOS 预算 | 通过。核查了 Linux 单参数及低栈预算、XNU 参数空间、环境与指针计量，以及两代生产入口的最终环境来源。 |
| P2 / I2、I5、I6 POSIX | 通过。`packages/core/src/shell.ts:193-229` 对超预算脚本采用私有目录、独占写入及原生文件入口，保留正文、业务 stdin EOF、顶层退出处理和作用域清理。SSH 启动差异按用户确认验收。 |
| P2 / I2、I5 Unix PowerShell | 通过。独立 fd3、固定编码、原文独立解析、错误流连接和宿主自然退出均保留。实际固定引导为 594 字符，与 R12 逐字一致。 |
| T1–T10 基线敏感性 | 通过。超限启动及错误泄露用例能检出固定基线问题；T5 复用原有管道行为测试。SSH 差异由独立原生入口对照验证，没有新增仅针对中间方案的回归断言。 |
| 生产代码硬上限 | 101 新增 + 26 删除 = **127/128 行，通过**。 |
| 测试代码硬上限 | 198 新增 + 2 删除 = **200/240 行，通过**。 |
| 计划文档硬上限 | 当前 **2,149/2,600 行，通过**。 |
| 修改范围及 GUARD | 十个代码文件及唯一计划。任务差异未新增模型提示词、配置、依赖、迁移或生成文件。计划保留包内检查、GUARD 和提交钩子验收。 |

### Revision Delta 核验

直接比较了 R11 方案送审 blob `1fc77a16a1550ff42c9c0575ca5318a55065f1cb`、R11 实现送审快照 `f3bf4310` 和当前 R12。

- R12 的实质变化位于 `docs/plans/powershell-command-transport.md:141-143,268-272,355,400,466,502,538`，涵盖用户确认、POSIX 文件模式验收边界、SSH 对照及风险记录。
- 当前十个代码文件与 R11 实现送审快照逐项一致。此次修订未新增生产分支、状态、接口、文件或辅助实现。
- 当前 HEAD 为 `6f6b2c9ae`，其父提交为固定基线。已检查中间 TUI 提交及相关 Layer 接线变化，十一条任务路径均未进入该提交。相对固定基线与当前 HEAD 的任务范围统计一致。
- 十一条任务路径的暂存内容仍与原撤回提交 `a6d807d43` 一致。

### 验证证据

- 已检查 `~/.local/share/opencode/log/opencode.log:912086,925418` 的 SSH 对照调用。实验覆盖 `SHLVL=0/1`、200/100000/150000 字节级脚本，以及原生 `-c`、直接文件和实际 `Shell.prepare` 三种调用。
- §18 记录的结果符合 Bash 启动规则：预算内短命令保持原 `-c`；超预算命令与直接文件执行结果一致。`SHLVL=0` 下仅由 `.bashrc` 设置的 `pipefail` 可以使两种入口分别返回 1 和 0。
- 已核查 T10 红绿快照、测试调用、两包类型检查、原始反馈及 GUARD 调用记录。§23 记录 Core 94 通过、7 跳过，V1 Shell 76 通过，嵌套执行 1 通过，两包类型检查通过，GUARD stop 返回 0。
- 本轮独立只读 Git 检查确认任务范围 `git diff --check` 通过。未独立执行非 Git shell 命令；测试运行结果来自 canonical plan 的实施记录，独立核查覆盖调用记录、源码、测试、快照及相关上游合同。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS、ksh 和用户现场完整命令仍为明确未验证项。

## Primary-path and fallback verdict

**PASS。**

两代工具均在原文授权后、首次启动前确定唯一载体：

- Windows PowerShell：预算内编码 argv，超限使用 stdin。
- Unix PowerShell：预算内原生 argv，超预算使用独立 fd3。
- Unix POSIX：预算内原生 `-c`，超预算使用用户确认的私有原生脚本文件。
- 其他平台、未知方言和普通进程：保持原合同。

各项生产概念均有需求、既有行为或实际回归依据。已核查无条件长参数传递、宿主与 capture 双重固定 `ignore`、模块级 WeakSet、重复参数描述、POSIX `eval`、Unix PowerShell 共享 stdin、追加退出语句及主动改写退出码的替换或删除决定。

未发现失败后重跑、备用解释器、错误转成功或新增配置绕行。共享摘要判定是唯一诊断路径，占决定面的 1/24，约 4.17%，符合预算。

## Release verdict

**APPROVE — R12，方案审计累计第 12/12 轮，全范围。**

批准对象：`docs/plans/powershell-command-transport.md`，Git blob `ab6a1ef84b1346ff7e075c354aede45cf416ec5c`。

允许原样记录本轮 verdict，并作以下行政状态转换：

```text
Status: approved
Revision: R12
Approved revision: R12
Implementation allowed: yes
```

批准仅适用于上述精确方案。当前保留的实现仍须按 R12 的完整合同接受独立实现全审，已使用实现审计 5/7 轮。通过实现审计并记录 `verified` 后，方可执行最终提交。

## 23. Implementation Evidence

### R12 逐文件行长复验

本次以用户确认的本地等价提交 85e36a6f6 为调整对象。该提交的唯一父提交为固定基线 37eadd0fb，11 个任务文件与 290c677c5 的内容完全一致。先 soft reset 到父提交，索引、工作区和未跟踪清单逐项核对。这里更新的是 I4 的实际代码排版与机械验收证据，不改变已批准的行为、文件范围、接口及测试合同。

计量使用固定基线 Git 树（git ls-tree -r -z，保留中文路径）和每个文件的 git diff --unified=0。行长按 Unicode 码点数计，含缩进和空行，不计行结束符，末尾换行不额外算空行。新增行均值与删除行均值、基线全文均值、同类文件总字符数除以总行数三者最大值的 1.15 倍比较。缺失项不参与取最大值。按项目已跟踪的 .ts 和 .md 文件分组：test 或 tests 或 __tests__ 目录及 .test.ts、.spec.ts 归测试，其余 .ts 归生产，Markdown 单列。三类基线分别为生产 2142 文件 39.9787、测试 959 文件 38.8272、Markdown 492 文件 59.1151。用未舍入值判断。

| 文件 | 调整前新增行均长 | 实际均长 | 允许上限 |
| --- | ---: | ---: | ---: |
| packages/core/src/process.ts | 114.00 | 65.50 | 111.55 |
| packages/core/test/process/process.test.ts | 58.52 | 41.09 | 44.65 |
| packages/opencode/test/tool/shell.test.ts | 50.00 | 32.59 | 44.65 |
| packages/core/src/cross-spawn-spawner.ts | 42.73 | 42.73 | 73.22 |
| packages/core/src/shell.ts | 54.51 | 54.51 | 89.13 |
| packages/core/src/tool/bash.ts | 67.25 | 67.25 | 77.38 |
| packages/core/src/windows-shell-output.ts | 56.46 | 56.46 | 67.08 |
| packages/opencode/src/tool/shell.ts | 74.43 | 74.43 | 77.97 |
| packages/core/test/shell.test.ts | 49.51 | 49.51 | 88.55 |
| packages/core/test/tool-bash.test.ts | 50.03 | 50.03 | 71.41 |

本计划为新增文档，按 Markdown 上限 67.98 复算，完整审计原文也计入。其余 R11/R12 行数是当时快照。最终生产 102 增、26 删，合计 128/128；测试 230 增、2 删，合计 232/240。变化仅限 process.ts 的同义提前返回（2 增 1 删），process.test.ts 的错误描述测试（34 增）和 V1 shell.test.ts 的两个原生用例（41 增）。保留用例名、输入、超时和全部断言。

- Core：bun test --timeout 30000 test/process/process.test.ts -t 'summarizes internal PowerShell|result includes command description'，2 通过。V1：bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long Unix|runs long PowerShell|handles commands with quotes'，Linux 2 通过。
- 按下方 R11 命令复跑 Core 五文件 94 通过、7 跳过、866 断言，V1 Shell 76 通过、281 断言，嵌套 execute 1 通过、5 断言；两包 bun typecheck 均通过。§18 的 GUARD stop 原命令退出 0，10 文件规则及 11 个 TUI 文件通过，门禁报告 123 通过。两包全量转交 preflight。
- §8 Win32 等宽长度仍为 32764/225/225/225，错误 344 字符，内外均无编码体；隔离传输 verify.ts 三项均通过。Unix 边界和 Linux pwsh 启动配置复验通过。路径分类、平台限制和 Follow-up 延续下文。

### R12 实施及验证（前次提交）

用户确认超预算 POSIX 的原生文件启动语义后，对 §15 全部十个代码文件及约束重新比对，代码和测试逐字等于 R11 已测内容，相对固定基线的完整代码 diff 相同。下方文件、红绿、完整回归、GUARD、路径分类、行数及未验证项全部适用。无新增实现分支。

- §18 SSH 对照复跑 18 组，按 SHLVL=0/1、注释 200/100000/150000 字节和 -c/直接文件/生产准备入口逐项比较。短域符合原 -c；超预算两组均与直接文件相同。SSH_CLIENT 存在且 SHLVL=0 时，.bashrc 设置的 pipefail 使可启动的 -c 样本为 1，文件入口为 0。按授权保留实际退出状态，不手工加载配置。
- Core 复跑 PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off bun test --timeout 30000 test/shell.test.ts test/tool-bash.test.ts -t 'startup profile|Bash pipeline status|long Unix|keeps Unix launches'，5 通过、40 断言。V1 复跑 bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long Unix'，1 通过、3 断言。两次复跑与下列完整套件覆盖重叠，不重复计数。
- 第 5 轮实现审计由原审计员重发，内容、轮次、结论均相同，仅去掉一个空行的两枚行尾空格。

### R11 实际文件与差异

相对固定基线 37eadd0fbbced4fee09a41f7f11528dc192ae3fe，git diff --numstat 逐文件计新增和删除。生产 101+26=127/128；测试 198+2=200/240。唯一新增文档为此计划。模型提示、依赖、配置和生成文件均未改动。

| 文件 | 新增 / 删除 | 实际行为 |
| --- | --- | --- |
| packages/core/src/shell.ts:183-270 | 61 / 4 | T1、T6、T9、T10：Shell.prepare 采用实际字节预算，POSIX 用作用域私有脚本，Unix PS 用固定编码 fd3；Shell.cmd 决定 WinPS 载体 |
| packages/core/src/tool/bash.ts:339-356,435 | 8 / 7 | T2、T7、T9：V2 在授权后按最终 env 准备和释放，传额外输入、WinPS 标记 |
| packages/opencode/src/tool/shell.ts:349-363,649 | 7 / 5 | T3、T8：V1 与 execute 共用实际环境、现有执行作用域和标记 |
| packages/core/src/windows-shell-output.ts:91-100,343,430-450,739,753-757 | 13 / 6 | T2、T3：标记绑定、IPC、宿主并发双流及脚本写入、关闭 |
| packages/core/src/cross-spawn-spawner.ts:80-94,489,605 | 11 / 3 | T4、T5：摘要、capture fd0 及原有两成员穷尽分派 |
| packages/core/src/process.ts:88 | 1 / 1 | T4：在外层进程描述复用摘要 |
| packages/core/test/shell.test.ts:125,143,169 | 67 / 2 | T1、T6、T10：Win32 边界、两类 Unix 预算、启动配置和首字符 |
| packages/core/test/tool-bash.test.ts:497,647,670,686 | 88 / 0 | T2、T7、T9：真实 V2 审批、输出和退出行为 |
| packages/opencode/test/tool/shell.test.ts:513,3685 | 22 / 0 | T3、T8：V1 传输、原文审批和退出行为 |
| packages/core/test/process/process.test.ts:33 | 21 / 0 | T4：真实启动错误摘要与身份 |

### R11 红绿与完整验证

- T1 至 T9 的原始红灯和历史见下。T10 Core：PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off bun test --timeout 30000 test/shell.test.ts -t 'startup profile'，私有 HOME 的 profile 读取 stdin 时，接入前退出 0（预期 7）；按批准方案切换到 fd3、保持 fd0 ignore 并禁止吞掉首字符后，原命令 1 通过、2 断言，退出 7 且 stdout 精确包含 loaded、transport-ok 两行。
- Core：PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off unshare --user --map-root-user bun test --timeout 30000 test/shell.test.ts test/process/process.test.ts test/process/windows-shell-output.test.ts test/effect/cross-spawn-spawner.test.ts test/tool-bash.test.ts，94 通过、7 跳过、0 失败、866 断言。V1：bun test --timeout 30000 test/tool/shell.test.ts，76 通过、281 断言；bun test --timeout 30000 test/session/execute.test.ts -t 'computed workdir is created by an earlier shell'，1 通过、5 断言。两包分别 bun typecheck 均通过。仓库根 §18 完整 GUARD stop 返回 0，10 文件规则通过，11 个 TUI 文件报告 123 通过；两包全量由门禁交 preflight。git diff --check HEAD 加 §15 路径通过。
- §8 Win32 等宽反馈：11749/11750/15139/65537 的完整启动长度分别为 32764/225/225/225。原现场 41804 降至 225。短命令失败 3040 降至 344，内外均无编码体，仍有 spawn 和 executionID。§18 verify.ts 刷新副本后，三个并发输入均 ok、exit 7，缺失程序保留 ENOENT、执行身份和三处摘要。Linux pwsh 以 Windows 参数模式运行的四组中文脚本均退出 7。
- §8 Unix 原反馈与 §18 低栈各 12 项均 ok、exit 7；平台选择和多字节 12 项、3 组 Unix PS fd3 原文字节通过。Linux PowerShell 7.4.19 和真实 AppProcess：9 组大脚本状态 1/1/0/0/7/0/0/7/0；11 组常规脚本、8 组首字符各两个长度逐项对照真实 argv 的退出码、完整 stdout/stderr 字节，均相等。独立 profile 的 100000、1050000 字节级脚本都保留两行标记和 7；长域直接启动仍可复现 E2BIG。
- §18 私有脚本校验重跑：bash、zsh、sh 三种尺寸的 EXIT 均 1，四种 shell 的 read 均读 EOF 并以 7 退出。并发 4，13 组原文及 0600/0700 均匹配；加中断、启动失败共 15 个目录互异且退出后均移除。另在真实超时 300ms 后得到 Timed out，目录不存在。

### R11 路径与验证边界

§11 一次启动前选择唯一载体：WinPS 编码或 stdin，Unix argv、POSIX 私有脚本或 Unix PS fd3。仅 Unix PowerShell 超预算才分配额外描述符；普通输入、未知方言、NUL 原生拒绝与旧 marker 合同保留。共享内部摘要为唯一诊断判定，占 1/24。删除无条件长 argv、双重 ignore、WeakSet 和重复描述拼接；中间 POSIX eval、Unix PS 追加语句、主动设置退出码、争用 stdin 的路线均已移除。无重试、备用成功路径或回滚。保留 §20 两项 Follow-up。私有脚本 $0 和强杀残留边界按用户授权处理。

本机未实跑 Windows 5.1/7、Job、原生采集 fd、Windows 取消及编译包、用户现场命令、macOS 或 ksh。Linux 原生 pwsh、平台选择和隔离 IPC 不替代上述原生验证。未执行 push 或跨平台 preflight。

### 保留的实施记录（T1 至 T9）

下面记录原始红绿信号和先前修正。R3、R8、R9 分别为生产/测试 54/70、112/147、125/170 行。前两次 Unix 方案仅作历史对照，最新完整范围见 §1-22。
- T1，Core：`bun test test/shell.test.ts -t 'keeps the Windows PowerShell launch'` 在固定基线上失败，带空格路径超限却没有可传递的脚本。实现后用 -t 'keeps the Windows PowerShell launch|preserves native Python scripts' 复跑，2 通过，93 断言。
- T2/T3：Core 的 `bun test --timeout 30000 test/tool-bash.test.ts -t 'delivers a long PowerShell script'`、V1 的 `bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long PowerShell commands'` 在 Linux 均匹配 0 项。原生红绿未执行。
- 两个输入在基线上都超过 §8 的启动上限。Linux 另在 Core 用 `bun --no-install --no-env-file /tmp/opencode-ps-cEGrSYOq/transport.ts` 验证传输，接入前 SHA-256 不符，接入后 3 并发通过，移除传入的脚本仍能复现失败。以同一命令分别运行 leaf1.ts、leaf2.ts，取对应生产 mark 调用表达式配合当时版本的宿主隔离副本和 Node 接收端：V2 66,091、V1 15,195 字符均从 ok:false 变为 ok:true。只覆盖交接与传输，未在 Linux 执行 Windows Tool 分支。
- T4，Core：`bun test test/process/process.test.ts -t 'summarizes internal PowerShell'` 红灯为消息仍含编码体；与 'result includes command description' 一起复跑，2 通过、5 断言。§8 基线及改动后再次核对两层描述。
- T5：§18 的 GUARD stop 从新增 1 条 consistent-return 变为静态通过。按 §18 单跑 Oxlint，目标生成器诊断消失；裸跑 exit 1，余下 5 条与固定基线相同（两处未使用导入、另一处 consistent-return、两处类型断言）。Core 的 `bun test --timeout 30000 test/effect/cross-spawn-spawner.test.ts -t 'pipes stdout|pipes stderr|returns exit code|allows providing standard input'` 在标签变更前后各 4 通过。
- T6 Core：bun test --timeout 30000 test/shell.test.ts -t 'keeps Unix launches' 实收 150004 字节，1 失败。实现选择后 -t 'keeps Unix launches|keeps the Windows PowerShell launch|preserves native Python scripts|builds command args'，4 通过、118 断言。
- T7 Core 启用 pwsh：bun test --timeout 30000 test/tool-bash.test.ts -t 'long Unix' 在 V2 未交付输入时 POSIX 得 1（预期 7），pwsh 得 0（预期 1）；接入后 2 通过、19 断言。扩大为 -t 'long Unix|executes a real shell|registers and returns structured'，4 通过、67 断言。
- T8 V1：bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long Unix'，接入前得 1（预期 9）；接入后 -t 'runs long Unix|handles commands with quotes'，2 通过、5 断言。
- 在 /tmp/opencode-ps-commit-7ryklQUF 对照原撤回提交 a6d807d43 的 11 个 blob 全部一致。先仅放入 T6-T8 的测试，在 Core 运行 PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off bun test --timeout 30000 test/shell.test.ts test/tool-bash.test.ts -t 'long Unix|keeps Unix launches'、V1 运行 bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long Unix'。选择器返回 150004 字节，/bin/sh、pwsh、/bin/bash 三个真实调用均 E2BIG。再应用三个生产文件增量，原命令复跑 3+1 通过、37+3 断言。此对照保留 P0/P1，Unix 入口仍是固定基线的 -c。候选十文件 git hash-object 全部对齐主树；隔离目录原冻结依赖两包 bun typecheck 通过。
- 保留 T1-T8 的初次红绿见下方历史。Core 的 bun test --timeout 30000 test/tool-bash.test.ts -t 'Bash pipeline status'：同一条超过 1 MiB 的真实 Bash 脚本，eval 返回 0，预期 1。T6 切换到作用域准备接口，接通 V2 后运行 PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off bun test --timeout 30000 test/shell.test.ts test/tool-bash.test.ts -t 'Bash pipeline status|long Unix|keeps Unix launches'，4 通过、38 断言。V1 的 bun test --timeout 30000 test/tool/shell.test.ts -t 'runs long Unix' 在切换前复现 /bin/bash E2BIG，切换后 1 通过、3 断言。
- Core 的 PATH="/tmp/opencode-ps-cEGrSYOq/linuxpwsh/opt/microsoft/powershell/7:$PATH" POWERSHELL_TELEMETRY_OPTOUT=1 POWERSHELL_UPDATECHECK=Off unshare --user --map-root-user bun test --timeout 30000 test/shell.test.ts test/process/process.test.ts test/process/windows-shell-output.test.ts test/effect/cross-spawn-spawner.test.ts test/tool-bash.test.ts：93 通过、7 跳过、864 断言。V1 的 bun test --timeout 30000 test/tool/shell.test.ts：76 通过、281 断言；bun test --timeout 30000 test/session/execute.test.ts -t 'computed workdir is created by an earlier shell'：1 通过、5 断言。两包 bun typecheck 分别通过。仓库根 §18 GUARD stop exit 0，10 文件规则通过，11 个 TUI 文件报告 123 通过，Core 和 V1 全量交 preflight。
- §8 真实 Shell.cmd 等宽反馈：11749/11750/15139/65537 的长度 32764/225/225/225，原 41804 的样本进入长域。短命令失败 3040 降至 344，两层均无编码体，保留 spawn 和 executionID。§18 verify.ts 刷新重放，三个并发输入的 SHA、EOF、双流与退出 7 均通过，缺失程序保留 ENOENT、身份和三处摘要。Linux pwsh 运行 Win32 参数模式四个长度均输出中文并退出 7。
- Core 的 §8 Unix JS 及 §18 低栈各 12 项通过；跨平台选择和 Unicode 12 项及三个 PS stdin 校验通过。生产 Shell.prepare、真实 Linux pwsh 和 AppProcess 的九项退出与双流结果对应 §18，另以相同 100000 字节注释和 PAD 32000 的 11 组对照逐一比较退出状态、完整 stdout/stderr Buffer.equals，全部一致。
- §18 的私有脚本实验用生产代码重跑：bash/sh/zsh 三种尺寸共九组 EXIT 均为 1；四个 shell 的 read 均输出 [0:]、退出 7。13 组原文和 0600/0700 检查通过；加上中断与真实 spawn 失败的 15 个目录互异且全部清理。另以 AppProcess.run 执行长注释加 exec sleep 10，timeout 300ms，返回 Timed out，作用域释放后目录不存在。
- §11 路径核对：WinPS 编码或 stdin，Unix argv、超预算私有脚本或 Unix PS stdin，均在首次启动前互斥选择；普通调用、未知方言和原生 NUL 拒绝保留。唯一诊断 1/23，无失败后重试、替代解释器或成功兜底。删除无条件长参数、固定忽略输入、WeakSet、重复参数描述和中间 fd3、尾点、cat、eval 路线。脚本按用户确认使用文件模式，$0 与强杀限制见 §20；Follow-up 保持内层原生程序、cmd.exe、手工 ! 和模板展开。
实现首轮 B-01：只修正 windows-shell-output.ts:756 的中文注释。宿主启动并发转发后写入脚本，根进程退出后才等待转发结束。N-01：§8 的等宽实验给含空格的引导参数也加上引号；基线编码串不含空格，原红灯值不变。两项均不改变 R3 行为、文件范围或测试。
- 仓库根运行 §18 的 GUARD stop：10 文件规则通过；共享工作区 TUI 118 通过、1 跳过、4 失败。另一个已暂存改动删除了 packages/tui/src/routes/session/index.tsx 基线 563 行的回调与 1818 行的 renderAfter；session-viewport-follow.test.ts:8-12 与 shell-output-spacing.test.ts:40 直接断言这两段源码。未改动这些文件。
- 在 /tmp/opencode-ps-cEGrSYOq/check 的独立本地 clone 检出固定基线，仅应用本任务十文件补丁。用 script/guard/lint.ts:117-150 的依赖链接方式复用已有依赖，workspace 包指向副本。两处 git hash-object 十个 blob 全部一致，git diff --check 通过。副本根运行 §18 完整 GUARD stop，exit 0，规则通过，静态选中 TUI 3 文件，门禁报告 89 通过。Core、V1 全量按仓库策略转交 preflight。
- 独立副本也按以上命令跑了 Core 五文件和 V1 shell 套件，结果相同。副本 Core 的 bun typecheck 通过；V1 额外检查因外链的 GitLab/Poe 插件分别解析到两份 SDK，出现 TS2322；`bun typecheck --preserveSymlinks` 按同一链接路径解析后通过。共享树原命令 `bun typecheck` 复跑通过；插件和 SDK 相对基线无源码变化。
早期 TUI 4 项失败源于并发 viewport 重构；共享树后续已按 §18 复验通过。Windows 现场与未验证范围见 §8、§20。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01 | N-01 | BLOCK | ses_d933410ecffeGe32eTsojnsC1q |

## Blocking findings

### B-01 宿主新增注释错误描述 stdin 写入与双流排空的先后关系

- **Violated invariant:** I2 的双向背压与执行生命周期合同，以及代码质量门禁对行为描述准确性的要求。
- **Evidence class:** observed
- **Producer and execution path:** 两代 Bash 工具产生超长脚本，经 IPC 进入 `runHost`。宿主创建双流转发 fiber，随后等待 stdin 写入及关闭，取得根进程退出状态后才等待双流转发完成。
- **Source evidence:** `packages/core/src/windows-shell-output.ts:747-758,769-772`；`packages/core/src/shell.ts:212-214`；`node_modules/effect/src/internal/effect.ts:5038-5051,5138-5150,5173-5179`；`.opencode/policy/first-principles-engineering.md:554-572`。
- **Canonical-plan evidence:** `docs/plans/powershell-command-transport.md:255-257,331-333`，§10.2、§10.4、§17。
- **Responsibility owner:** `WindowsShellOutput.runHost`。
- **Concrete behavioral consequence:** 第 756 行新增注释写成“先排空双流再等待写入”。实际 `Effect.forkScoped` 只安排并发转发，排空完成的等待位于第 772 行。PowerShell 引导程序要读到 stdin EOF 才执行正文，因此正常长脚本的输出排空完成不可能成为写入前置条件。当前可执行代码的顺序正确，但新增注释给出了错误的同步约束，直接违反 policy 对误述行为注释的明确阻断规则。
- **Pre-R1 baseline behavior on the same path:** 基线没有脚本 stdin 写入，也没有这条注释；原有双流转发和退出后的 `Fiber.join` 顺序已经存在。
- **Round basis:** 实现模式第 1 轮，全范围审计。
- **Minimal correction direction:** 仅修正该处中文注释，准确说明并发转发与 stdin 写入的关系，保留现有可执行顺序。

## Non-blocking findings

### N-01 长命令反馈实验的长度记录少计两个 UTF-16 单元

`docs/plans/powershell-command-transport.md:227-230,728` 的实验只为可执行路径补了引号。固定 `-Command` 引导参数自身含一个空格，libuv 也会为该参数添加一对引号。

独立核算结果：

| 场景 | 完整启动长度，含 NUL |
|---|---:|
| 11,749 字符，原编码载体 | 32,764 |
| 11,750 字符，原编码载体 | 32,768 |
| 15,139 字符，原编码载体 | 41,804 |
| 超限后固定引导载体 | 225 |

依据：[libuv process.c:433-462,562-571](https://github.com/libuv/libuv/blob/v1.x/src/win/process.c#L433-L462)。

现有 223 是实验中字符串拼接的结果。该差异不影响生产代码的编码预算判断，也不影响超限后的启动能力，属于验证记录修正。

## Follow-up

- **Linux/macOS 超长参数。** P2 已完成独立评估。Linux 单参数字节限制与 XNU 的参数、环境及指针总预算不同，保留独立处理决定。
- **内层原生程序及 cmd.exe。** 各自的参数长度限制保持基线行为。
- **用户手工 `!` 和模板 shell 展开。** `packages/opencode/src/session/prompt.ts:946-1007,2552-2577` 仍经 `Shell.args` 和 `Process.text` 执行，未进入本次模型工具的编码传输链。维持方案审计复议后的 Follow-up 分类。

## Rejected speculation

- Effect 的 `Command` 当前只有 `StandardCommand` 和 `PipedCommand` 两个成员，见 `node_modules/effect/src/unstable/process/ChildProcess.ts:32-73`。无需为假设的第三种成员新增异常分支。
- 未发现实际生产调用方冻结被标记的命令对象，或对同一对象重复绑定不同的脚本。无需增加相应防御。
- 不要求对任意用户提供的 Base64 参数进行摘要，也不要求新增临时文件、配置、模型提示词或失败重试。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。已核对 R3 批准快照、实施快照、当前 canonical plan 和全部十个任务相关代码文件的实际差异。

| 要求 | 审计结果 |
|---|---|
| P0 超长 PowerShell 命令 | 通过。`packages/core/src/shell.ts:180-222` 在编码前计算完整启动长度，保留预算内的原编码参数，超限时选择固定引导和独立脚本。 |
| V1、V2 及嵌套执行 | 通过。`packages/opencode/src/tool/shell.ts:349-362,644-687`、`packages/core/src/tool/bash.ts:341-355,416-442` 接入同一传输；`packages/opencode/src/session/tools.ts:235-275,320-323` 复用注册的执行器。 |
| 脚本传递及生命周期 | 可执行代码通过。`packages/core/src/windows-shell-output.ts:91-100,340-351,430-455,734-782` 和 `packages/core/src/cross-spawn-spawner.ts:234-250,455-496` 保留命令身份、IPC、双流及输入关闭合同。注释见 B-01。 |
| P1 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 共用参数描述规则，保留普通命令参数及错误身份。 |
| P2 独立评估 | 通过。已核对 Linux `MAX_ARG_STRLEN` 和 XNU 参数空间扣减逻辑。 |
| 回归敏感性 | T1–T4 的主要失败信号均对应固定基线的实际缺陷。原 20k 脚本保真断言仍保留；T5 复用原有管道测试。 |
| 修改预算 | 生产代码 `38 + 16 = 54/64` 行；测试代码 `68 + 2 = 70/128` 行。通过。 |
| 附加范围 | 未新增模型提示词、依赖、配置、迁移、生成文件或额外成功路径。 |
| Revision Delta | 已通过快照差异核实 R3 从保留的 R2 实现到最终实现仅增加 `cross-spawn-spawner.ts:605` 的标签替换。 |

### 验证证据

- 独立执行的只读 Git 检查确认 `git diff --check` 通过，隔离副本与当前工作树基线相同，十个任务文件的完整 Git blob ID 逐项一致。
- 已检查测试执行记录及对应源码快照，确认 T1、T2、T3、T4 的测试文件分别先于对应生产改动出现。
- 已检查 Linux 隔离实验的实际源文件及其与生产代码的差异。实验保留 Effect、IPC、输入写入与输出转发，替换 Windows 原生 Job、输出描述符及 PowerShell 接收端。该实验的证据范围与 §23 一致。
- 共享工作区 GUARD 的四项 TUI 失败可直接归因于另一组暂存的视口回调删除。基线回调位于 `packages/tui/src/routes/session/index.tsx:563,1818`，失败断言位于 `packages/tui/test/routes/session/session-viewport-follow.test.ts:8-12` 和 `packages/tui/test/routes/session/shell-output-spacing.test.ts:40`。这些失败不归入本任务返工范围。
- §23 记录隔离副本 GUARD exit 0、Core 89 通过、V1 Shell 75 通过、额外 TUI 122 通过及两包类型检查结果。审计期间遵守只读限制，未重新执行非 Git shell 命令。
- Windows PowerShell 5.1、pwsh、Win32 原生捕获、原生取消及编译产物仍属明确未验证项，不能将 Linux 隔离实验记作 Windows 原生验收。

## Primary-path and fallback verdict

**通过。**

原文授权后由 `Shell.cmd` 决定唯一载体，经最终命令对象、IPC 和原有宿主执行一次。短命令和超限命令属于同一合同下的互斥输入域。

已核实以下替换：

- 无条件构造完整 Base64 参数改为启动前预算选择。
- 宿主和 capture 的双重固定 `ignore` 改为服从本次传输选择。
- 模块级 WeakSet 改为命令自身的私有标记。
- 两处独立的参数描述归并到共享规则。

写入失败继续进入原有失败结算，未发现失败后重跑、替代解释器、重复解析或吞错成功。诊断判定占比约 8.3%，符合预算。

## Code quality verdict

**BLOCK，仅 B-01。**

生产代码的责任归属、类型使用、模块边界、测试接口和改动规模符合 R3。未发现新增 `any`、未经检查的类型断言、权限弱化、无依据的抽象或遗留替代实现。

新增宿主注释错误描述了并发同步顺序，触发 `.opencode/policy/first-principles-engineering.md:571-572` 的代码质量硬门禁。修正范围限于注释，无需改变运行逻辑或新增回归测试。

## Release verdict

**BLOCK — R3，实现审计第 1/3 轮，全范围。**

保留 `Status: implementation-audit-required`。处理 B-01 后，按同一批准设计和完整实际 diff 重新进行实现审计。N-01 可作为非阻断记录修正处理。

当前尚不允许转换为 `verified` 或执行最终提交。

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | R3 | yes | No blocking findings | B-01、N-01 已解决 | APPROVE | ses_d933410ecffeGe32eTsojnsC1q |
| 3 | R8 | yes | B-02 Bash EXIT trap 的 PIPESTATUS 被覆盖 | 实现 B-01、N-01、方案 B-03 至 B-07 及 N-02 已解决 | BLOCK | ses_d9189bc53ffe5hyqXnxcpVrexB |
| 4 | R9 | yes | B-03 Unix PowerShell 启动配置提前读取 stdin | B-02、N-03 已解决，既往修正保留 | BLOCK | ses_d915091b0ffeMXYz2kkGdejUws |
| 5 | R11 | yes | B-04 SSH 下 Bash 启动配置差异 | B-03 与方案 B-08 已解决 | BLOCK | ses_d90c49fb5ffewvBhMgMEoJzua4 |
| 6 | R12 | yes | No blocking findings | B-04 按已确认的原生文件语义解决，既往修正保留 | APPROVE | ses_d90c49fb5ffewvBhMgMEoJzua4 |
| 7 | R12 | yes | No blocking findings | N-02 已按 Git 原始路径补计 Markdown 基线 | APPROVE | ses_d90c49fb5ffewvBhMgMEoJzua4 |

## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-01 已解决。** `packages/core/src/windows-shell-output.ts:753-772` 的注释现已准确说明 stdin 写入与双流并发转发的关系。对比首轮实现快照，确认仅修改该处注释，执行顺序保持不变。
- **N-01 已解决。** `docs/plans/powershell-command-transport.md:227-229,346,729` 已计入固定引导参数的引号。独立核算确认，15,139 字符样本的完整启动长度由 41,804 降至 225 个 UTF-16 单元，包含终止 NUL。

无新增非阻断发现。

## Follow-up

- **Linux/macOS 超长参数。** P2 独立评估已完成。Linux 单参数字节限制与 macOS 参数、环境及指针总预算的差异，保留为独立处理事项。
- **内层原生程序及 cmd.exe。** 各自的命令行长度限制保持基线行为。
- **用户手工 `!` 与模板 shell 展开。** `packages/opencode/src/session/prompt.ts:946-1007,2552-2577` 继续使用独立的 `Shell.args` 和 `Process.text` 路径，维持方案审计复议后的 Follow-up 分类。

## Rejected speculation

- 不为假设的第三种 Effect Command 成员增加运行时防御分支。
- 不为缺少实际生产调用方的冻结命令对象或重复绑定场景增加兼容逻辑。
- 不扩大内部编码摘要的识别范围，不引入临时文件、环境变量传输、配置开关、失败重试或模型提示词。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查原始需求、R3 批准快照、完整 canonical plan、全部十个实际代码文件及其受影响的生产和消费路径。

| 要求 | 复审结果 |
|---|---|
| P0 超长 PowerShell 命令 | 通过。`packages/core/src/shell.ts:180-222` 按完整启动预算选择载体，保留短命令编码及完整脚本内容。 |
| V1、V2 和嵌套执行 | 通过。两代工具在原文授权后传递脚本，`execute` 子调用复用原注册执行器。 |
| stdin、输出及生命周期 | 通过。`packages/core/src/windows-shell-output.ts:430-455,734-782` 与 `packages/core/src/cross-spawn-spawner.ts:234-251,455-496` 保留身份、双流、写入结算、失败传播及取消责任。 |
| P1 内部 Base64 错误摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 复用同一描述规则，保留普通命令语义及错误身份。 |
| P2 独立评估 | 通过。平台差异、现有行为和后续处理范围均有记录。 |
| 回归敏感性 | 通过。T1–T4 对应固定基线的实际缺陷；T5 复用既有标准命令和管道测试。 |
| 生产代码预算 | **38 新增 + 16 删除 = 54/64 行。** |
| 测试代码预算 | **68 新增 + 2 删除 = 70/128 行。** |
| 修改范围 | 未新增模型提示词、依赖、配置、迁移或生成文件。 |

**返工差异核验：** 首轮至本轮的十个代码文件中，只有 `windows-shell-output.ts` 的注释发生变化。方案调整限于实验引号计数、验证记录和审计记录。没有新增 invariant、状态、执行分支或生产概念，R3 批准设计保持有效。

**验证证据：**

- 独立只读 Git 检查确认当前工作树与隔离验证副本的固定基线相同，十个目标文件的完整 blob ID 逐项一致，两处 `git diff --check` 均通过。
- 已核查返工后的反馈命令、测试调用记录、隔离实验源文件及 GUARD 调用范围。
- §23 记录返工后聚焦测试 4 通过、98 断言，反馈实验及并发传输实验 exit 0，隔离副本 GUARD stop exit 0。
- 原有 Core 89 通过、V1 Shell 75 通过、嵌套执行 1 通过、隔离 TUI 122 通过及包内类型检查结果继续适用。共享工作区的四项 TUI 失败归属于独立的视口源码变更。
- 本轮遵守只读审计限制，未重新执行非 Git shell 命令。Windows PowerShell 5.1、pwsh、Win32 Job、原生捕获、Windows 取消及编译产物仍为明确未验证项。

## Primary-path and fallback verdict

**通过。**

原文授权后，`Shell.cmd` 在启动前选择唯一载体，沿现有命令标记、IPC、捕获宿主及 PowerShell 进程执行一次。

已核实无条件正文编码、双重固定 `ignore`、模块级 WeakSet 和重复参数描述均已被对应的批准实现替换。写入失败沿原有失败链结算，未发现失败后重跑、替代解释器或吞错成功路径。

诊断判定占比约 8.3%，符合预算。`default` 分支只承接现有 `PipedCommand` 输入域。

## Code quality verdict

**通过。**

原 B-01 已消除。新增注释与实际并发行为一致，类型、模块职责、权限顺序、错误处理和测试接口符合批准合同。

未发现新增未经检查的类型断言、类型抑制、无依据的抽象、权限弱化、遗留替代路径或超范围重构。

## Release verdict

**APPROVE — R3，实现审计第 2/3 轮，全范围。**

批准范围仅限 `docs/plans/powershell-command-transport.md` 当前 R3 及本轮核实的完整实现差异。其中返工后的 `packages/core/src/windows-shell-output.ts` blob 为 `884e9dbedfab9951ae8bff1d587409bb7bf1c2a5`。

允许原样记录本次 verdict，并执行行政状态转换：

```text
Status: verified
Revision: R3
Approved revision: R3
```

后续按原始 GOAL 的提交合同隔离无关工作区变更，完成正常提交及 hook 验证。Windows 原生未验证项继续保留在最终证据中。

以上两轮为 R3 实现审计历史。

### 实现第 3 轮 R8 · ses_d9189bc53ffe5hyqXnxcpVrexB

## Blocking findings

### B-02 Bash 长脚本的 `eval` 会覆盖退出处理器依赖的管道状态

- **Violated invariant:** I2、I5。切换长命令传输方式后，必须保留原生脚本的退出状态，避免将失败报告为成功。
- **Evidence class:** reachable
- **Producer and execution path:** Linux 配置 `/bin/bash`，两代 Bash 工具均可接收包含长注释、退出处理器和末条管道的脚本。原文授权后，`Shell.cmd` 在超出保守预算时选择 fd3 输送正文，由 `posixReader` 调用 `eval` 执行。Bash 在该内建命令返回时更新 `PIPESTATUS`，随后才执行脚本注册的 `EXIT` trap。
- **Source evidence:** `packages/core/src/shell.ts:191-222`、`packages/core/src/tool/bash.ts:275-289,339-356,374`、`packages/opencode/src/tool/shell.ts:349-363,648-655,794-800,864-896`。直接核查 Bash 5.1.16 的 [jobs.c:2840-2868](https://github.com/gnu-mirror-unofficial/bash/blob/master/jobs.c#L2840-L2868) 和 [jobs.c:4164-4193](https://github.com/gnu-mirror-unofficial/bash/blob/master/jobs.c#L4164-L4193)，前者决定管道整体退出状态，后者分别保存各个进程的状态。[eval.def:47-57](https://github.com/gnu-mirror-unofficial/bash/blob/master/builtins/eval.def#L47-L57) 与 [evalstring.c:736-757](https://github.com/gnu-mirror-unofficial/bash/blob/master/builtins/evalstring.c#L736-L757) 表明 `eval` 返回内部命令的整体结果。[execute_cmd.c:4602-4647](https://github.com/gnu-mirror-unofficial/bash/blob/master/execute_cmd.c#L4602-L4647) 在内建命令返回后调用 `set_pipestatus_from_exit`，[variables.c:6350-6358](https://github.com/gnu-mirror-unofficial/bash/blob/master/variables.c#L6350-L6358) 将状态数组重置为单个元素。最后由 [shell.c:978-981](https://github.com/gnu-mirror-unofficial/bash/blob/master/shell.c#L978-L981) 和 [trap.c:944-989](https://github.com/gnu-mirror-unofficial/bash/blob/master/trap.c#L944-L989) 执行退出处理器，并允许它决定最终退出码。
- **Canonical-plan evidence:** `docs/plans/powershell-command-transport.md:233-236,315-322,377,408-410,458`。计划明确要求保留退出状态，§20 排除的是外层 argv 自省及错误行号差异。这里受影响的是调用方实际收到的退出码。
- **Responsibility owner:** `Shell.cmd` 的 POSIX 长命令执行边界。
- **Concrete behavioral consequence:** 在 Bash 默认关闭 `pipefail` 的情况下，以下有效脚本用首个管道成员的结果决定最终退出码。可在前面增加足够长的注释触发新载体。

  ```bash
  trap 'exit "${PIPESTATUS[0]}"' EXIT
  false | true
  ```

  原生执行时，末条管道留下 `[1, 0]`，退出处理器选择 `1`。当前长命令路径中，`eval` 返回管道整体状态 `0`，并将状态数组覆盖为 `[0]`。退出处理器因此选择 `0`。两代工具及嵌套 `execute` 调用都会收到成功状态。这个差异发生在结果进入 OpenCode 之前。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` 直接执行 `bash -c <原文>`。在 Linux 常规栈、约 100000 字节脚本及 32000 字节环境的可达条件下，原参数仍可启动，退出处理器能读取原管道的首项状态。R8 的保守预算会提前切换到 fd3，造成已可执行脚本从退出 `1` 变为退出 `0`。真正超过单参数上限时，基线报 `E2BIG`，修复后的执行路径同样应保留用户脚本的失败状态。
- **Round basis (later rounds):** introduced by delta；strict class。相对上次通过实现审计的 R3，新增 POSIX `eval` 执行边界引入了既有行为回归，并可将失败报告为成功。
- **Minimal correction direction:** 在 Bash 长脚本的单次执行入口保留原生顶层收尾语义，使 `EXIT` 处理器能观察用户最后一条管道的状态，避免在工具层推测或重写退出码。

本项依据可达生产路径和 Bash 上游实现判定，未独立运行上述非 Git shell 对照实验。验证时应区分可直接启动的同输入对照和超过固定基线单参数限制的回归样本，后者可以满足用户要求的基线敏感性。

## Non-blocking findings

- **实现首轮 B-01 保持已解决。** `packages/core/src/windows-shell-output.ts:753-772` 的注释准确描述了双流并发转发、stdin 写入及退出后的排空等待。该文件与原 R3 批准实现的 Git blob 一致。
- **N-01、方案 N-02 保持已解决。** Windows 固定引导的长度计算已计入引号。`docs/plans/powershell-command-transport.md:426,1210-1211` 已区分截取比较和完整字节比较，实际实验调用记录中也包含两路完整 `Buffer.equals`。
- **方案 B-03 至 B-07 的对应修正确已落实。** Unix PowerShell 当前实现保留独立解析单元、错误流连接和宿主自然结算，未恢复已撤回的追加退出语句及主动覆盖宿主退出码的写法。

无其他新增非阻断发现。

## Follow-up

- **内层原生程序 argv 及 cmd.exe 的长度限制。** 外层解释器成功启动后，内层程序仍受各自的参数限制。固定基线同样保持原始命令，不自动改写内层程序。
- **用户手工 `!` 和模板 shell 展开。** `packages/opencode/src/session/prompt.ts:946-1007,2552-2577` 继续使用独立的 `Shell.args` 和 `Process.text` 路径。当前实现保持其基线行为，维持此前方案复议后的 Follow-up 分类。

以上两项已记录在 `docs/plans/powershell-command-transport.md:464-469`。

## Rejected speculation

- 不要求为未知 Shell 方言、假设的第三种 Effect Command 成员或没有生产调用方的冻结命令对象增加兼容分支。
- 不要求扫描用户脚本中的 `trap`、`PIPESTATUS` 或其他关键字来决定执行方式。B-02 属于执行边界的语义问题。
- 不扩大 Base64 摘要到普通外部命令，不增加临时脚本、备用解释器、重试机制、模型提示词或配置开关。
- Windows、macOS 和 ksh 的原生环境限制继续作为明确未验证项。B-02 的依据是 Bash 实际执行语义，与这些环境缺失无关。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮直接核查了原始需求、R8 批准快照、当前 canonical plan、全部十个目标代码文件的实际 diff、生产调用链、测试及相关上游实现。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 超长命令 | 通过。预算包含包装脚本、UTF-16LE 编码膨胀、路径引号、分隔符及终止 NUL。独立核算 15,139 字符样本的原启动长度为 41,804；边界样本分别为 32,767 和 32,769。 |
| P0 / I2 执行生命周期 | 通过源码及合同核查。两代 leaf、命令私有标记、IPC、host fd0、并发双流与写入结算归属一致。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 共用参数描述规则，保留普通命令描述及原有错误身份。 |
| P2 / I5 Linux、macOS 预算 | 通过。已核查 Linux 单参数和总预算、XNU 参数及环境计量、两代调用者的最终环境来源。 |
| P2 / I2、I5 POSIX 执行 | **阻断，B-02。** fd3 隔离业务 stdin 的方向成立，但 `eval` 改变 Bash 退出处理器可观察的管道状态。 |
| P2 / I2、I5 Unix PowerShell | 通过当前实现及对应行为核查。独立管道、错误流连接和自然退出均与 R8 规格一致。 |
| 测试敏感性 | T1–T4、T6–T8 的新增样本能检出固定基线中的启动超限或编码泄露。T5 复用现有行为测试。现有 POSIX 长脚本测试使用显式 `exit`，无法观察 B-02。 |
| 生产代码硬上限 | **89 新增 + 23 删除 = 112/128 行，通过。** |
| 测试代码硬上限 | **145 新增 + 2 删除 = 147/240 行，通过。** |
| 修改范围 | 六个生产文件、四个测试文件及唯一计划。未发现任务新增的提示词、配置、依赖、迁移或生成文件。 |

### Revision Delta 核验

- 原 R3 提交 `a6d807d43` 的父提交确为固定基线。当前 HEAD 已恢复至该基线，十一条任务路径的暂存内容与原 R3 提交完全一致。
- 相对 R3，实际新增实现集中于 `packages/core/src/shell.ts`、`packages/core/src/tool/bash.ts`、`packages/opencode/src/tool/shell.ts` 及对应三个测试文件。其余四个代码文件保留原批准实现。
- 直接比对 R8 方案送审、批准、实施和当前快照，批准后的规格变化限于 N-02 验证记录修正、行政状态和实施证据。未发现未授权的额外实现决定。
- P2 已由用户明确要求实施，整体撤销 Unix 增量无法满足当前需求。B-02 应在新增的 POSIX 执行边界处理，保持 Windows 传输、内部摘要和 Unix PowerShell 路径的既有职责。

### 验证证据

- 独立只读 Git 检查确认目标路径 `git diff --check` 通过，当前十个目标代码文件与隔离验证目录的 Git blob ID 逐项一致。
- 已核查 T6、T7、T8 的测试及实施快照顺序，确认对应测试先于生产接线出现，并核查了聚焦测试、回归测试、两包类型检查、原始反馈及 GUARD 的调用记录。
- `docs/plans/powershell-command-transport.md:1197-1211` 记录 Core 92 通过、7 跳过，V1 Shell 76 通过，嵌套执行 1 通过，两包类型检查通过，GUARD stop exit 0。GUARD 的本地全量延期策略见 `script/guard/gate.ts:306-313,453-463`。
- 本轮遵守只读审计限制，未重新执行非 Git shell 命令。上述测试数量和退出结果属于 canonical plan 的实施记录；独立核查覆盖实际调用、代码快照、测试内容及隔离实验源文件。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译产物、macOS 和 ksh 仍为明确未验证项。详见 `docs/plans/powershell-command-transport.md:1217`。

## Primary-path and fallback verdict

**BLOCK，B-02。**

按解释器、平台和启动预算预先选择唯一载体的总体方向正确。两代工具继续在原文授权后执行，`execute` 子调用复用既有注册执行器。

已核实以下替换：

- Windows 无条件完整编码改为预算内编码、超限时 stdin。
- 宿主与 capture 的固定 `ignore` 改为服从本次传输选择。
- 模块级 WeakSet 改为本次命令对象自身的私有标记。
- 两处重复参数描述归并到共享摘要规则。
- Unix 无条件单参数传输改为按方言和预算选择载体。
- Unix PowerShell 的追加语句、强制退出及主动覆盖宿主状态均已移除。

未发现失败重跑、备用解释器、脚本落盘或新增配置绕行。共享错误摘要只承担诊断职责，实际决策占比约 4.35%，符合预算。

POSIX 长命令路径仍存在将真实失败结算为成功的可达情况，违反 I2、I5。

## Code quality verdict

**BLOCK，仅 B-02。**

生产代码的职责划分、类型使用、命令身份、权限顺序、注释及修改范围与批准设计一致。未发现新增 `any`、未经检查的类型断言、类型抑制、无依据的抽象或无关重构。

`cross-spawn-spawner.ts:605` 的 `default` 分支承接现有封闭联合中的 `PipedCommand`，符合 T5 的批准范围。

B-02 使 Bash 的失败结果发生改变，触发 `.opencode/policy/first-principles-engineering.md:463-477,520-539,554-572` 的既有行为回归及错误成功结算门禁。

## Release verdict

**BLOCK — R8，实现审计累计第 3/3 轮，全范围。**

审计对象为当前 `docs/plans/powershell-command-transport.md`，Git blob `cbcc3244cb8dca88230191db1cd003c12c56dcb1`，以及相对固定基线的完整十文件实现差异。

保留 `Status: implementation-audit-required`。当前不得转换为 `verified` 或执行最终提交。

按 `docs/plans/powershell-command-transport.md:477,1278,1384` 的累计轮次记录，方案审计和实现审计均已达到授权上限。B-02 保持 **Blocking**，作为开放决定交给用户：

1. 是否授权追加方案及实现审计轮次，在原 128/240 行限制和 P0、P1、P2 完整范围内修正 Bash 的退出语义。
2. 是否明确调整 POSIX 长命令的兼容合同。当前 I2、I5 仍然有效，审计员无权自行缩减。

### 实现第 4 轮 R9 · ses_d915091b0ffeMXYz2kkGdejUws

## Blocking findings

### B-03 Unix PowerShell 的启动配置可以在引导执行前读走完整脚本

- **Violated invariant:** I2、I5。超长命令必须完整交付给解释器，保留原始输出和退出状态，禁止丢失输入后报告成功。
- **Evidence class:** reachable
- **Producer and execution path:** Linux/macOS 配置 `pwsh`，两代工具均允许执行已授权的原生命令。`Shell.prepare` 对超预算脚本选择 `["-c", unixPSReader]`，将正文交给进程 stdin。PowerShell 在运行 `-Command` 指定的引导之前先加载当前用户及系统的启动配置。启动配置和引导读取同一个标准输入。
- **Source evidence:** `packages/core/src/shell.ts:182-190,192-219,255`、`packages/core/src/tool/bash.ts:275-289,339-355,416-428`、`packages/opencode/src/tool/shell.ts:349-362,501-513,646-656,864-895`、`packages/core/src/cross-spawn-spawner.ts:234-250`。PowerShell [官方启动配置合同](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_profiles)明确支持 Linux/macOS 的 `~/.config/powershell/profile.ps1`。PowerShell 7.4.19 的 [ConsoleHost.cs:1947-1961](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L1947-L1961) 先运行启动配置，[2068-2105](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/Microsoft.PowerShell.ConsoleHost/host/msh/ConsoleHost.cs#L2068-L2105) 随后执行初始命令。.NET 的 [ConsolePal.Unix.cs:45-49,98-111](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Console/src/System/ConsolePal.Unix.cs#L98-L111) 确认 `Console.In` 和 `OpenStandardInput()` 均读取 fd 0。`[PowerShell]::Create().AddScript()` 接受空字符串，见 [PSCommand.cs:168-180](https://github.com/PowerShell/PowerShell/blob/v7.4.19/src/System.Management.Automation/engine/hostifaces/PSCommand.cs#L168-L180)。
- **Canonical-plan evidence:** `docs/plans/powershell-command-transport.md:247,250,334-340,420,439,465`。R9 §10.10 保留原生配置加载行为，却把可被启动配置提前消费的 stdin 当作完整脚本来源。现有 T7 和隔离对照没有覆盖该输入所有权冲突。
- **Responsibility owner:** `Shell.prepare` 的 Unix PowerShell 长命令传输边界。
- **Concrete behavioral consequence:** 例如，用户的 PowerShell 启动配置包含以下合法的重定向输入读取逻辑：

  ```powershell
  if ([Console]::IsInputRedirected) {
      $startupInput = [Console]::In.ReadToEnd()
  }
  ```

  模型提交 `Write-Output 'transport-ok'; exit 7`，附加长注释触发 stdin 传输。启动配置先读取全部字节，随后固定引导的 `ReadToEnd()` 得到空字符串。原始命令没有执行，标记输出和显式退出码 7 均丢失。空脚本还能进入正常管道结算，产生错误成功结果。该情况使用公开支持的启动配置和标准输入接口，无需修改 OpenCode 或替换解释器。
- **Pre-R1 baseline behavior on the same path:** 固定基线使用 `pwsh -c <原文>` 和 `stdin: "ignore"`。Bun 1.4.4 的 [spawn_process.rs:797-798](https://github.com/oven-sh/bun/blob/bun-v1.4.4/src/spawn_sys/spawn_process.rs#L797-L798) 将忽略的标准输入连接至 `/dev/null`。在 Linux 常规栈、约 100000 字节脚本与 32000 字节环境的已验证可启动条件下，启动配置读到 EOF，原始命令仍通过 argv 执行并退出 7。当前保守预算会提前选择 stdin，使原本能够执行的同一命令丢失。真正超过原始参数上限时，基线报 `E2BIG`，修复后同样需要完整交付正文。
- **Round basis (later rounds):** strict class。该问题来自相对固定基线新增的 Unix PowerShell stdin 传输，R9 延续了该路径。它会改变已可启动命令的执行结果，并允许丢失原始输入后正常结算，符合 `.opencode/policy/first-principles-engineering.md:473-475,534-539`。
- **Minimal correction direction:** 在 Unix PowerShell 的单次启动边界确保传输引导取得完整脚本，解决启动配置提前读取 stdin 的所有权冲突，保持短命令合同，并用上述同输入对照及真实超长脚本验证。

本项通过生产调用链和 PowerShell、.NET、Bun 的上游实现判定为可达。本轮遵守只读审计限制，未独立执行该非 Git 复现实验。

## Non-blocking findings

- **实现 B-02 已解决。** `packages/core/src/shell.ts:210-225` 已删除 fd3、尾标、命令替换和 `eval`，将 POSIX 正文交给原解释器的顶层脚本入口。Bash 的 [shell.c:749-752,811](https://github.com/gnu-mirror-unofficial/bash/blob/master/shell.c#L749-L752) 和 [trap.c:952-989](https://github.com/gnu-mirror-unofficial/bash/blob/master/trap.c#L952-L989) 支持该退出语义。`packages/core/test/tool-bash.test.ts:668-682` 的 T9 同时覆盖固定基线 `E2BIG` 和 R8 的错误退出码。
- **实现 B-01、N-01 保持已解决。** 宿主的并发转发注释与实际顺序一致，Windows 引导长度已包含参数引号。
- **方案 B-03 至 B-07、N-02 保持已解决。** Unix PowerShell 独立解析、自然收尾、错误流连接和宿主退出码处理均已落实，完整字节对照与早期截取对照已有分别记录。
- **方案 N-03 已解决。** `docs/plans/powershell-command-transport.md:293` 已明确区分基线 `Shell.cmd` 与候选 `Shell.prepare` 的反馈调用。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序 argv 和 `cmd.exe` 的长度限制 | 外层解释器启动后，内层程序仍受各自的参数长度限制。保持基线行为，不自动改写原始命令。 |
| 用户手工 `!` 和模板 Shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2575` 分别经过独立的 `Shell.args` 和 `Process.text`，保持原有行为，维持此前复议后的分类。 |

两项均已记录在 `docs/plans/powershell-command-transport.md:477-482`。

## Rejected speculation

- 不要求为未知解释器、冻结的命令对象或未来可能新增的 Effect Command 成员增加防御逻辑。
- 不要求扫描用户脚本中的 `trap`、`PIPESTATUS`、`return` 等关键字。
- 不扩大内部 Base64 摘要到普通用户参数，不增加模型提示词、配置开关、备用解释器或失败重跑。
- 用户明确接受的 POSIX 脚本 `$0` 变化和进程被强杀时的残留风险，维持已授权边界。
- Windows、macOS 和 ksh 原生环境限制维持明确未验证分类。B-03 的依据是已经核查的启动及标准输入消费顺序。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮核查了完整原始需求、R9 批准快照、当前 canonical plan、历轮记录、六个生产文件、四个测试文件及其直接影响路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell | 通过。完整包装预算包含 UTF-16LE 编码膨胀、路径引号、分隔符及 NUL。独立核算现场样本基线长度为 41,804，固定引导为 225，边界分别为 32,767 和 32,769。 |
| P0 / I2 捕获生命周期 | 通过源码及合同核查。两代工具标记最终命令对象，宿主经 IPC 接收正文，启动双流转发后等待 stdin 写入和关闭。见 `packages/core/src/windows-shell-output.ts:430-455,733-794`。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-94` 复用同一摘要判定，保留普通参数描述和捕获失败身份。 |
| P2 / I5 Linux、macOS 启动预算 | 通过。核查了 Linux 单参数与栈预算、XNU 的 1 MiB 参数空间、环境与指针计量，以及两个生产入口的最终环境来源。 |
| P2 / I2、I5、I6 POSIX | 通过。私有目录、独占写入、0600、原文保真、业务 stdin EOF、零位置参数、原生顶层退出和作用域清理均有对应路径。 |
| P2 / I2、I5 Unix PowerShell | **阻断，B-03。** 现有普通脚本、状态和输出样本通过对应核查，启动阶段仍有先于传输引导消费脚本的路径。 |
| T1–T9 基线敏感性 | 已有样本能检出基线超限启动或编码泄露；T5 复用原有正常及管道行为测试。当前 Unix PowerShell 用例无法检出 B-03。 |
| 生产代码硬上限 | **97 新增 + 28 删除 = 125/128 行，通过。** |
| 测试代码硬上限 | **168 新增 + 2 删除 = 170/240 行，通过。** |
| 改动范围 | 六个生产文件、四个测试文件及唯一计划。未发现任务新增的提示词、配置、依赖、协议、迁移或生成文件。 |

### Revision Delta 核验

- 已核对原撤回提交 `a6d807d43` 的父提交及当前 HEAD，均为固定基线。十一条任务路径的暂存内容与原撤回提交一致。
- 直接比对 R8 实现审计快照 `018ef50c`、R9 送审快照 `5c1c0bff`、批准快照 `253da87b`、实施前记录修正快照 `268ea055` 和当前实施快照 `5f10001f`。R9 正式批准后的规格变化限于行政状态、N-03 记录修正和实施证据。
- 当前增量集中于 `Shell.prepare`、POSIX 私有脚本、两个工具的准备和作用域接线、T6 迁移以及 T9。其余五个代码文件保持 R8 内容。
- `node_modules/@effect/platform-node-shared/src/NodeFileSystem.ts:132-175,596-612` 与 `node_modules/effect/src/FileSystem.ts:826-838` 证明现有文件系统服务已覆盖目录取得、作用域释放、原文编码、独占写入及文件权限。此次复用符合责任归属。
- R9 的新增结构用于处理真实退出状态回归，直接恢复 R8 会重新引入实现 B-02。B-03 属于保留的 Unix PowerShell 输入路径，无需撤销 POSIX 修正。

### 验证证据

- 独立只读 Git 检查确认任务路径 `git diff --check` 通过，当前十一条路径的 blob 与实施送审快照逐项一致。
- 核查了原始父会话的追加授权记录，`~/.local/share/opencode/log/opencode.log:873186,873500,875623,878032` 对应追加审计轮次和私有临时文件授权。本轮为实现审计累计第 4/5 轮。
- 已核查 T9 测试先于生产修复出现的快照及调用顺序，以及 T6–T8 原始红绿、回归套件、两包类型检查、GUARD 和隔离实验的调用记录。
- `docs/plans/powershell-command-transport.md:1301-1309` 记录 Core 93 通过、7 跳过，V1 Shell 76 通过，嵌套执行 1 通过，两包类型检查通过，GUARD stop exit 0。GUARD 本地全量延期策略见 `script/guard/gate.ts:304-313,453-463`。
- 已直接检查隔离传输实验及其相对生产代码的替换范围。Linux 实验保留 Effect、IPC、输入写入和输出转发，替换 Windows Job、原生捕获描述符及解释器接收端。
- 本轮未独立执行非 Git shell 命令。测试数量及退出结果来自 canonical plan 的实施记录，独立核查覆盖调用记录、代码快照、测试内容和实验源码。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS 和 ksh 原生运行仍为明确未验证项。

## Primary-path and fallback verdict

**BLOCK，B-03。**

载体选择位于原文授权后的共享启动边界，按平台、解释器和预算互斥选择，沿现有 spawner 启动一次。

已核实以下替换：

- Windows 无条件完整编码改为预算内编码、超限时 stdin。
- 宿主和 capture 的固定 `ignore` 改为服从本次输入选择。
- 模块级 WeakSet 改为命令对象自身的私有标记。
- 两处参数描述归并到同一摘要规则。
- POSIX 的 fd3、尾标、`cat` 和 `eval` 已由授权的原生私有脚本入口替代。
- Unix PowerShell 的追加退出语句、强制退出和主动改写宿主退出码均已移除。

未发现失败后重跑、备用解释器或新增配置绕行。共享摘要判定只承担诊断职责，按实际决策面计约 4.35%，符合预算。

Unix PowerShell 当前允许启动配置先于固定引导读取命令正文，破坏了唯一传输路径的完整交付合同。

## Code quality verdict

**BLOCK，仅 B-03。**

生产模块职责、类型使用、权限顺序、作用域清理、测试接口及改动规模符合 R9 的批准设计。未发现新增 `any`、未经检查的类型断言、类型抑制、无依据的抽象、错误行为注释或无关重构。

`packages/core/src/cross-spawn-spawner.ts:605` 的 `default` 分支承接现有封闭联合中的 `PipedCommand`，符合 T5 批准范围。

B-03 使已有可启动命令丢失正文并可能正常结算，触发 `.opencode/policy/first-principles-engineering.md:473-475,520-539,554-572` 的既有行为回归及错误成功结算门禁。

## Release verdict

**BLOCK — R9，实现审计累计第 4/5 轮，全范围。**

审计对象为 `docs/plans/powershell-command-transport.md`，Git blob `df3388b9e203a82716988e695d04f51da9595ceb`，以及相对固定基线的完整十文件实现差异。

保留 `Status: implementation-audit-required`。当前不得转换为 `verified` 或执行最终提交。

B-03 涉及已批准的 Unix PowerShell 启动设计。若复核后仍然成立，应在同一 canonical plan 中修订并记录 Revision Delta，重新取得完整方案批准，再按原始 P0、P1、P2 需求及 128/240 行限制完成实施和全范围复审。

### 实现第 5 轮 R11 · ses_d90c49fb5ffewvBhMgMEoJzua4

## Blocking findings

### B-04 Bash 私有脚本入口改变了 SSH 环境下的启动配置，可能将管道失败报告为成功

- **Violated invariant:** I2、I5。切换长命令载体后必须保留解释器的启动配置、输出及退出状态。
- **Evidence class:** reachable
- **Producer and execution path:** Linux 上使用 Debian Bash，通过 SSH 启动 OpenCode，进程环境包含 `SSH_CLIENT`，且 `SHLVL` 为 `0` 或未设置。两代 Bash 工具均保留这些环境变量。原文审批通过后，`Shell.prepare` 对超过保守预算的脚本返回 `[script]`，将原来的 `bash -c <原文>` 改成 `bash <临时文件>`。这两种入口触发不同的 Bash 启动配置规则。
- **Source evidence:** `packages/core/src/util/opencode-process.ts:2-8`、`packages/core/src/tool/bash.ts:98-99,275-289,339-356,374`、`packages/opencode/src/tool/shell.ts:349-363,502-514,647-657,795-801,864-896`、`packages/core/src/shell.ts:193-228,231-235`。

  已直接核查以下上游实现：
  - Debian Bash 5.2.15-2 的 [config-top.h:96-113](https://sources.debian.org/src/bash/5.2.15-2/config-top.h/#L96) 明确启用 `SSH_SOURCE_BASHRC`。
  - [shell.c:519-527,692-717,1131-1162](https://sources.debian.org/src/bash/5.2.15-2/shell.c/#L1131) 表明，非交互、非登录的 Bash 在 `command_execution_string` 存在、检测到 `SSH_CLIENT` 且 `shell_level < 2` 时读取系统及用户 `.bashrc`；文件入口缺少 `command_execution_string`，转入 [shell.c:1200-1209](https://sources.debian.org/src/bash/5.2.15-2/shell.c/#L1200) 的非交互 `BASH_ENV` 路径。
  - [variables.c:851-862,896-900](https://sources.debian.org/src/bash/5.2.15-2/variables.c/#L851) 确认继承的 `SHLVL=0` 或缺省值会产生 `shell_level=1`。OpenSSH 的 [session.c:1123-1127,1666-1674](https://github.com/openssh/openssh-portable/blob/master/session.c#L1123-L1127) 设置 `SSH_CLIENT` 并通过用户 shell 的 `-c` 执行远程命令；Bash 的 [exec.def:193-210](https://sources.debian.org/src/bash/5.2.15-2/builtins/exec.def/#L193) 在直接 `exec` 前降低导出的 `SHLVL`。因此上述环境可以由正常的远程启动产生。
  - [jobs.c:653-654,2835-2859](https://sources.debian.org/src/bash/5.2.15-2/jobs.c/#L2835) 确认 `pipefail` 直接决定管道的最终状态。
- **Canonical-plan evidence:** `docs/plans/powershell-command-transport.md:159-161,261-266,347-349,443,495`。§7 I5 要求保留启动配置和退出状态；用户对私有脚本的授权明确接受 `$0` 变化及强杀残留风险。§20 列出了文件入口的自省差异，未包含启动配置缺失造成的退出码变化。
- **Responsibility owner:** `Shell.prepare` 的 Bash 长命令启动边界。
- **Concrete behavioral consequence:** 在上述环境中，用户的 `~/.bashrc` 在非交互提前返回之前启用 `set -o pipefail`，且环境未额外导出 `SHELLOPTS`、未设置 `BASH_ENV`。此时模型提交以下原生命令：

  ```js
  const command = "#".repeat(100_000) + "\nfalse | true"
  ```

  基线的 `bash -c` 加载 `.bashrc`，首个管道成员失败，最终退出码为 `1`。当前文件入口跳过该配置，默认以最后一个管道成员的状态结算，返回 `0`。两代工具及嵌套 `execute` 都会将失败报告为成功。现有 `packages/core/test/tool-bash.test.ts:668-682` 的 T9 显式通过 `EXIT` trap 读取 `PIPESTATUS[0]`，无法检出启动配置丢失。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` 的 `packages/core/src/shell.ts:180-184` 直接传递 `["-c", command]`。在计划已验证的普通 Linux 栈、约 100000 字节脚本及 32000 字节附加环境下，原命令可以启动并保留上述配置，退出 `1`。R11 的 128 KiB 保守预算会提前切换到文件入口，改变已有可启动命令的结果。真正超限的同类脚本在基线报 `E2BIG`，修复后也应保留原生退出语义。
- **Round basis (later rounds):** strict class。文件入口由 R9 引入并保留至 R11；其相对固定基线的行为回归及错误成功结算符合 `.opencode/policy/first-principles-engineering.md:463-475,520-539` 的后续轮次阻断标准。
- **Minimal correction direction:** 在 Bash 长命令的单次启动边界保留原生启动配置及顶层退出语义，使用真实 Bash 对照验证，避免在工具层手工模拟 `.bashrc` 加载规则或补偿退出码。

本项依据实际生产调用链、Debian Bash 的编译配置和执行源码判定为可达。本轮遵守只读审计限制，未独立运行上述非 Git 对照实验。

## Non-blocking findings

- **实现 B-03 已解决。** `packages/core/src/shell.ts:182-191,218-223` 将 Unix PowerShell 的正文转移至独立 fd3，两个生产入口继续使用 `stdin: "ignore"`。启动配置读取标准输入时不再抢走脚本。
- **方案 B-08 已解决。** 固定使用无前导的小端 Unicode 编码，并关闭自动编码探测。已核对 [.NET StreamReader.cs:168-175,549-575,631-640](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/IO/StreamReader.cs#L168-L175) 及 [UnicodeEncoding.cs:39-44,1746-1750](https://github.com/dotnet/runtime/blob/v8.0.0/src/libraries/System.Private.CoreLib/src/System/Text/UnicodeEncoding.cs#L1746-L1750)。T10 同时覆盖首字符和启动配置输入冲突。
- **实现 B-02 保持解决。** POSIX 私有脚本避免 `eval` 返回时覆盖 `PIPESTATUS`。B-04 针对另一条独立的启动配置行为，原 T9 仍有保留价值。
- 实现 B-01、N-01，以及既往 Unix PowerShell 提前返回、命名块、表格输出、stderr 换行和宿主退出码修正均已保留。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序 argv 及 `cmd.exe` 的长度限制 | 外层解释器启动后，内层程序仍受各自参数限制。保持原有命令语义，不自动改写用户源码。 |
| 用户手工 `!` 及模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2573` 继续通过 `Shell.args`、`Process.text` 执行，保留原有参数限制。维持此前复议后的分类。 |

以上两项已记录在 `docs/plans/powershell-command-transport.md:501-506`。

## Rejected speculation

- 不要求对主动操作内部 fd3 的任意启动配置增加防御。
- 不要求为未知解释器、冻结命令对象或未定义的 Effect Command 成员增加兼容分支。
- 不要求扫描 Bash 脚本中的 `pipefail`、`trap`、`PIPESTATUS` 等关键字来选择传输方式。B-04 的责任位于启动入口。
- 用户已明确接受 POSIX 文件入口的 `$0` 变化和宿主被强杀时的残留风险，这两项不构成阻断。
- 不扩大内部 Base64 摘要范围，不增加模型提示词、配置项、备用解释器或失败重跑。
- Windows、macOS 和 ksh 的本机运行限制继续列为未验证项。

## Requirement and traceability coverage

固定基线确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查原始需求、追加授权、R11 批准快照、当前计划、六个生产文件、四个测试文件及全部实际变更区域的直接影响路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 通过。独立核算包装长度为 495，现场 15,139 字符样本由 41,804 降至 225 个 UTF-16 单元。路径引号边界分别为 32,767 和 32,769。 |
| P0 / I2 捕获生命周期 | 通过源码及合同核查。两代入口标记最终命令对象，IPC 传递正文，宿主并发转发双流并等待 stdin 写入和关闭，保留原有取消及失败结算。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 复用同一摘要规则，保留普通命令描述和失败身份。 |
| P2 / I5 Linux、macOS 预算 | 通过。已核对 Linux 单项和栈预算、XNU 参数空间及环境计量、两个生产入口的最终环境来源。 |
| P2 / I2、I5、I6 POSIX | **阻断，B-04。** 私有目录、独占写入、0600 权限、原文交付、stdin EOF、顶层 `PIPESTATUS` 及作用域清理均有对应依据；Bash 的 SSH 启动配置存在可达的退出状态回归。 |
| P2 / I2、I5 Unix PowerShell | 通过。fd3 独立输入、固定解码、原文独立解析、错误流连接及宿主自然结算均符合 R11。 |
| T1–T10 基线敏感性 | 已有超限与泄露样本能检出固定基线问题，T5 复用现有管道行为测试；当前测试未覆盖 B-04。 |
| 生产代码硬上限 | **101 新增 + 26 删除 = 127/128 行，通过。** |
| 测试代码硬上限 | **198 新增 + 2 删除 = 200/240 行，通过。** |
| 计划文档硬上限 | **2,007/2,600 行，通过。** |
| 修改范围 | 六个生产文件、四个测试文件及唯一计划。未发现任务新增模型提示词、配置、依赖、迁移或生成文件。 |

### Revision Delta 核验

- 原撤回提交 `a6d807d43` 的父提交和当前 HEAD 均为固定基线。十一条任务路径的暂存内容与原撤回提交一致。
- 已直接比较 R9 实现快照 `5f10001f`、R11 方案送审 blob `1fc77a16a1550ff42c9c0575ca5318a55065f1cb`、批准后 blob `034d2f8ca22dbdf9c34e1d29c821b0cc49c3c882`、红灯快照 `d8d47757`、绿灯快照 `4a874b26` 和本次送审快照 `f3bf4310`。
- 相对上次实现审计，行为增量集中于 Unix PowerShell 独立 fd3、固定编码读取器、两个调用点和 T10。其余六个代码文件与 R9 审计快照一致。
- 正式批准后的方案变动限于行政状态、原样审计记录及实施证据。当前十个代码文件与绿灯快照的 Git blob ID 逐项一致。
- Unix PowerShell 独立输入具有明确用户授权和真实回归依据，恢复 R9 的 stdin 会重新引入实现 B-03。B-04 可在 POSIX 启动边界单独处理，无需撤销已经成立的 PowerShell 修正。

### 验证证据

- 独立只读 Git 检查确认目标路径 `git diff --check` 通过，十一条任务路径与送审快照一致。
- 已核查原始父会话的追加授权记录，`~/.local/share/opencode/log/opencode.log:873500,878032,889683,902842` 分别对应追加审计、私有临时文件、独立管道及最新追加轮次授权。
- 已核查 T10 红绿调用及快照顺序、两包回归测试、嵌套执行测试、类型检查、原始反馈和 GUARD 调用记录，见上述日志 `904707-904708,904922-904938,905096-905137,905233,905293,905302,905490`。
- `docs/plans/powershell-command-transport.md:1525-1537` 记录 Core 94 通过、7 跳过，V1 Shell 76 通过，嵌套执行 1 通过，两包类型检查通过，GUARD stop 返回 0。GUARD 的本地全量延期策略见 `script/guard/gate.ts:304-313,453-463`。
- 已检查 Linux 隔离传输实验源文件、实际 PowerShell 对照调用参数，以及文件权限、清理和超时验证的调用范围。
- 本轮仅执行只读 Git 检查。测试数量及退出结果来自 canonical plan 的实施记录，独立核查覆盖实际调用、代码快照、测试内容及相关上游实现。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS、ksh 和用户现场完整命令仍为明确未验证项。

## Primary-path and fallback verdict

**BLOCK，仅 B-04。**

两代工具在原文授权后，按实际解释器、平台及预算预先选择唯一载体：

- Windows PowerShell：预算内编码 argv，超限使用 stdin。
- Unix PowerShell：预算内原生 argv，超预算使用独立 fd3。
- Unix POSIX：预算内原生 argv，超预算使用授权的私有脚本。
- 未命中的其他输入域保持原合同。

已核实无条件长参数传递、宿主与 capture 双重固定 `ignore`、模块级 WeakSet、重复参数描述、POSIX `eval`、Unix PowerShell 共享 stdin、追加退出语句及主动改写退出码等路径的替换或删除。

未发现失败后重跑、备用解释器或新增配置绕行。共享摘要只承担诊断职责，按当前决定面计约 1/24，即 4.17%，符合预算。

B-04 位于唯一执行路径本身。Bash 文件入口改变启动配置的选择，进而改变脚本的实际退出结果。

## Code quality verdict

**BLOCK，仅 B-04。**

生产模块职责、命令身份、类型使用、权限顺序、中文注释、作用域资源管理及修改规模符合批准设计。未发现新增 `any`、未经检查的类型断言、类型抑制、无依据的抽象或无关重构。

`packages/core/src/cross-spawn-spawner.ts:605` 的 `default` 分支承接 Effect 当前封闭联合中的 `PipedCommand`，符合 T5 的批准范围。

B-04 将已有可启动命令的失败状态改变为成功，触发 `.opencode/policy/first-principles-engineering.md:473-475,520-539,554-572` 的既有行为回归及错误成功结算门禁。

## Release verdict

**BLOCK — R11，实现审计累计第 5/7 轮，全范围。**

审计对象为 `docs/plans/powershell-command-transport.md`，Git blob `3e76cb7b9bc1dacf5e2689d987651706441cf3c4`，以及相对固定基线的完整十文件实现差异。

保留 `Status: implementation-audit-required`。当前不得转换为 `verified` 或执行最终提交。

B-04 涉及已批准的 Bash 启动设计。复核时应分别使用普通栈下仍可直接启动的同输入对照，以及超过固定基线参数上限的真实长脚本，验证启动配置和管道退出状态。若阻断成立，修订同一 canonical plan 并记录 Revision Delta，重新取得完整方案批准后再实施和全范围复审。

当前授权剩余方案审计 1 轮、实现审计 2 轮，P0、P1、P2 完整交付范围及 128/240 行硬上限保持不变。

### 实现第 6 轮 R12 · ses_d90c49fb5ffewvBhMgMEoJzua4

## Blocking findings

No blocking findings.

## Non-blocking findings

- **实现 B-04 已按用户明确确认的原生文件语义解决。** 已独立核查 `~/.local/share/opencode/log/opencode.log:912107-912108,924261-924262`，提问和回答属于同一原始父会话、同一 question 请求，用户选择“接受原生文件语义”。`docs/plans/powershell-command-transport.md:141-143,268-272,355,466,502` 已将该确认限定在超预算 POSIX 脚本，保留预算内的 `-c`、完整脚本及解释器实际退出码。
- 已重新核查 Debian Bash 的 [config-top.h:109-113](https://sources.debian.org/src/bash/5.2.15-2/config-top.h/#L109)、[shell.c:1131-1162,1200-1209](https://sources.debian.org/src/bash/5.2.15-2/shell.c/#L1131) 和 [jobs.c:2842-2859](https://sources.debian.org/src/bash/5.2.15-2/jobs.c/#L2842)。SSH 环境下两种原生入口的启动配置及管道状态差异确实存在。当前实现直接返回文件模式的真实退出码，符合用户确认后的合同。
- **实现 B-01 至 B-03、方案 B-08 保持解决。** 宿主双流并发注释、Bash 顶层 `EXIT` 管道状态、Unix PowerShell 独立 fd3 及固定编码读取器均与此前核查的实现一致。
- 既往 PowerShell 提前返回、命名块、表格输出、stderr 行边界、宿主退出码及验证记录修正均已保留。

无新增非阻断发现。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序 argv 及 `cmd.exe` 的长度限制 | 外层解释器成功启动后，内层程序仍受各自参数限制。保持原有命令语义，不自动改写用户源码。 |
| 用户手工 `!` 及模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2573` 继续通过独立的 `Shell.args`、`Process.text` 执行，保留原有参数限制。维持此前复议后的分类。 |

以上两项已记录在 `docs/plans/powershell-command-transport.md:508-513`。

SSH 环境下的原生文件启动配置差异属于用户明确接受的行为边界，不再作为待修复事项。

## Rejected speculation

- 不要求手工加载 `.bashrc`、强制启用 `pipefail` 或在工具层重新计算退出码。
- 不要求扫描 Bash 或 PowerShell 脚本中的关键字来选择传输方式。
- 不要求防御主动操作内部 fd3 的任意启动配置，或为未知解释器增加猜测性的兼容分支。
- 不扩大内部 Base64 摘要至普通外部命令，不增加模型提示词、配置项、备用解释器或失败重试。
- 用户已接受 POSIX 文件模式的启动配置、`$0`、`$-` 差异及宿主被强杀时可能残留文件。正常完成、失败、取消和超时仍按作用域清理。
- Windows、macOS 和 ksh 的本机运行限制继续列为明确未验证项。

## Requirement and traceability coverage

固定基线为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查了完整原始需求、追加授权、R12 批准快照、当前计划、全部六个生产文件、四个测试文件及其直接影响的调用链。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 通过。`packages/core/src/shell.ts:231-270` 在编码前计算完整启动预算。包装长度为 495，现场 15,139 字符样本由 41,804 降至 225 个 UTF-16 单元，路径引号边界分别为 32,767 和 32,769。 |
| P0 / I2 捕获生命周期 | 通过。`packages/core/src/windows-shell-output.ts:91-100,340-351,430-455,733-794` 保留命令身份、IPC、并发双流、stdin 写入与关闭、取消及完成协议。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 和 `packages/core/src/process.ts:86-94` 共享摘要规则，保留可执行文件、选项、编码长度、失败原因和捕获身份。 |
| P2 / I5 Linux、macOS 启动预算 | 通过。`packages/core/src/shell.ts:193-209` 依据平台、方言、UTF-8 字节、最终环境及对应参数空间进行判断。两代入口传递实际执行环境。 |
| P2 / I2、I5、I6 POSIX | 通过。`packages/core/src/shell.ts:211-229` 使用私有目录、独占写入、0600 权限及选定解释器的原生文件入口，保留完整正文、业务 stdin EOF、零位置参数和顶层退出处理。SSH 启动差异按用户确认验收。 |
| P2 / I2、I5 Unix PowerShell | 通过。独立 fd3、固定编码、原文解析、错误流连接和宿主自然结算均符合 R12。594 字符的实际固定引导与批准规格逐字一致。 |
| 两代入口及嵌套执行 | 通过。`packages/core/src/tool/bash.ts:275-289,339-356,416-443` 和 `packages/opencode/src/tool/shell.ts:349-363,647-680,868-897` 在原文授权后应用共享传输；`packages/opencode/src/session/tools.ts:320-323` 保留原工具执行器。 |
| T1–T10 基线敏感性 | 通过。超限启动、错误泄露及实际执行结果断言对应固定基线缺陷；T5 复用原有标准命令和管道测试。SSH 行为由独立原生入口对照验证，未增加仅针对中间方案的回归断言。 |
| 生产代码硬上限 | **101 新增 + 26 删除 = 127/128 行，通过。** |
| 测试代码硬上限 | **198 新增 + 2 删除 = 200/240 行，通过。** |
| 计划文档硬上限 | **2,252/2,600 行，通过。** |
| 修改范围 | 六个生产文件、四个测试文件及唯一计划。任务差异未新增模型提示词、配置、依赖、迁移或生成文件。 |

### Revision Delta 核验

- 已直接比较 R11 实现送审快照 `f3bf4310`、R12 方案送审快照 `5d32f108`、批准后快照 `4adcc25c` 和本次实现送审快照 `d4eff51a`。
- R12 的实质变化为用户确认的 POSIX 文件模式验收边界、I2/I5/I6 调整、SSH 对照及风险记录。当前十个代码文件与 R11 实现送审快照逐项一致，未新增生产分支、状态、接口或测试合同。
- R12 方案送审 blob 为 `ab6a1ef84b1346ff7e075c354aede45cf416ec5c`，批准后 blob 为 `5cd975057ac7b0950d8bfdbca99df8f1e0210bd8`。两者之间仅有行政状态和完整方案审计记录变化。批准至实施送审期间仅新增实施证据和对应状态变化。
- 当前 HEAD 为 `6f6b2c9aef7fd26c52339b62737c5dbad4a1eeb7`，其父提交为固定基线。已核实中间 TUI 提交未包含本任务十一条路径，相关 Layer 接线及测试输入与此前完整验证快照一致。
- 原撤回提交 `a6d807d43` 的父提交为固定基线，十一条任务路径的暂存内容仍与该撤回提交一致。相对固定基线和当前 HEAD 的任务文件统计一致。

### 验证证据

- 独立只读 Git 检查确认相对固定基线及当前 HEAD 的任务范围 `git diff --check` 均通过，当前十一条任务路径的 Git blob 与本次送审快照逐项一致。
- 已核查 `~/.local/share/opencode/log/opencode.log:912086,925418,927983` 的 SSH 对照调用。实验覆盖 `SHLVL=0/1`、200/100000/150000 字节级脚本，以及 `-c`、直接文件和实际 `Shell.prepare` 三种入口，共 18 组。
- `docs/plans/powershell-command-transport.md:466,1617-1618` 记录预算内短命令符合原 `-c`，超预算调用符合直接文件入口。R12 聚焦复跑 Core 5 通过、40 断言，V1 1 通过、3 断言。实际调用见上述日志 `927995-927997`。
- 已核查 T10 红绿快照 `d8d47757`、`4a874b26` 及调用顺序，完整十文件实现从绿灯快照至当前保持一致。
- 已核查两包回归、嵌套执行、类型检查、原始反馈及 GUARD 调用记录。`docs/plans/powershell-command-transport.md:1638-1644` 记录 Core 94 通过、7 跳过、0 失败，V1 Shell 76 通过，嵌套执行 1 通过，两包类型检查通过，GUARD stop 返回 0。GUARD 本地全量延期策略见 `script/guard/gate.ts:304-313,453-463`。
- 原始反馈、短命令错误摘要、Linux 独立 IPC、Unix 多字节及低栈、PowerShell 原生对照、私有文件权限和作用域清理的验证范围均已记录。R12 聚焦复跑与既有完整套件存在重叠，不重复计数。
- 本轮仅执行只读 Git 检查。测试数量及退出结果来自 canonical plan 的实施记录，独立核查覆盖实际调用、代码快照、测试内容及相关上游实现。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS、ksh 和用户现场完整命令仍为明确未验证项。Linux 隔离验证保留其实际证据范围。

## Primary-path and fallback verdict

**PASS。**

两代工具均在原文授权后、首次启动前确定唯一传输载体：

- Windows PowerShell：预算内使用原编码 argv，超限使用 stdin。
- Unix PowerShell：预算内使用原生 argv，超预算使用独立 fd3。
- Unix POSIX：预算内使用原生 `-c`，超预算使用用户确认的私有原生脚本文件。
- 其他平台、未知方言及普通进程：保持原合同。

已核实以下替换：

- 无条件构造完整 Base64 参数改为启动前预算选择。
- 宿主和 capture 的双重固定 `ignore` 改为服从本次输入选择。
- 模块级 WeakSet 改为单次命令对象自身的私有标记。
- 两处独立的参数描述归并到共享摘要规则。
- Unix 无条件单参数传输改为按平台、方言及实际环境选择载体。
- POSIX `eval`、Unix PowerShell 共享 stdin、追加退出语句、强制退出及主动改写宿主退出码均已移除。

各项生产概念均有需求、既有行为或实际回归依据。未发现失败后重跑、备用解释器、吞错成功、手工模拟启动配置或新增配置绕行。共享摘要判定是唯一诊断路径，占决定面的 1/24，约 4.17%，符合预算。

## Code quality verdict

**PASS。**

生产模块职责、命令身份、类型使用、权限顺序、中文注释、作用域资源管理及修改规模符合 R12。

`packages/core/src/cross-spawn-spawner.ts:605` 的 `default` 分支承接 Effect 当前封闭联合中的 `PipedCommand`，与 `node_modules/effect/src/unstable/process/ChildProcess.ts:32-34` 一致。私有脚本复用现有文件系统服务和作用域，fd3 复用已有 spawner 输入机制。

未发现新增 `any`、未经检查的类型断言、类型抑制、无依据的抽象、权限弱化、遗留替代路径或超范围重构。原 B-04 的行为差异已由用户明确选择原生文件合同，当前实现遵循该合同并保留解释器实际结果。

## Release verdict

**APPROVE — R12，实现审计累计第 6/7 轮，全范围。**

批准对象仅限：

- Canonical plan：`docs/plans/powershell-command-transport.md`
- 当前计划 Git blob：`1d82063699d8ce4da044c1d2ba5c2767461ea39a`
- 已批准方案 Git blob：`ab6a1ef84b1346ff7e075c354aede45cf416ec5c`
- 实现送审快照：`d4eff51aec89f50caed04c120583e58551a65cd6`
- 相对固定基线 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` 的完整十文件实现及测试差异。

允许原样记录本轮 verdict，并执行行政状态转换：

```text
Status: verified
Revision: R12
Approved revision: R12
```

后续按原始 GOAL 的提交合同隔离无关工作区及暂存区修改，完成正常提交和 hook 验证，报告最终 commit ID 与 Git 状态。两项 Follow-up、用户接受的文件模式行为差异及平台未验证项继续保留在最终证据中。

### 实现第 7 轮 R12 · ses_d90c49fb5ffewvBhMgMEoJzua4

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-02 Markdown 同类文件统计遗漏了九个中文路径文件

`docs/plans/powershell-command-transport.md:1634,1649` 记录 Markdown 基线共 483 个文件，允许上限为 68.32。

已核查 `~/.local/share/opencode/log/opencode.log:969352` 的实际计量命令。默认 `git ls-tree` 会为部分非 ASCII 路径加引号，导致按扩展名过滤时遗漏 `docs/archive/claudecode-study/` 下的九个中文文件名。

独立核算结果：

- 固定基线实际包含 492 个 Markdown 文件。
- 遗漏的九个文件共 1,828 行、41,298 个 Unicode 码点。
- 将这些文件计入后，按原统计结果修正的上限约为 **67.98**。
- 当前完整计划共 2,422 行，新增行平均长度为 **65.71**，仍满足修正后的上限。

本项属于非阻断计量记录修正。建议记录最终 verdict 后，使用保留原始文件名的 Git 清单重新计算完整文档均长，同时核对 2,600 行上限。无需修改生产代码或测试。

此前实现 B-01 至 B-04、方案 B-08 的解决结论保持有效。

## Follow-up

| 事项 | 固定基线行为及本轮判定 |
|---|---|
| 内层原生程序 argv 及 `cmd.exe` 的长度限制 | 外层解释器启动后，内层程序仍受各自参数限制。保持原有命令语义，不自动改写用户源码。 |
| 用户手工 `!` 及模板 shell 展开 | `packages/opencode/src/session/prompt.ts:946-1007,2566-2573` 继续经过独立的 `Shell.args`、`Process.text`，保留原有参数限制。 |

两项均已记录在 `docs/plans/powershell-command-transport.md:525-530`。SSH 环境下的 POSIX 原生文件启动配置差异继续按用户确认的合同验收。

## Rejected speculation

- 不要求为满足行长公式拆分现有传输算法、提取一次性辅助函数或新增生产抽象。
- 不要求手工加载 `.bashrc`、强制启用 `pipefail` 或重新计算解释器退出码。
- 不要求为未知解释器、冻结命令对象或主动操作内部 fd3 的启动配置增加防御逻辑。
- 不扩大 Base64 摘要范围，不增加模型提示词、配置项、备用解释器或失败重试。
- 用户已接受 POSIX 文件模式的启动配置、`$0`、`$-` 差异及宿主强杀残留风险。正常完成、错误、取消和超时仍由作用域负责清理。

## Requirement and traceability coverage

固定基线及当前 HEAD 均确认为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。本轮重新核查完整原始需求、追加授权、R12 批准方案、当前 canonical plan、六个生产文件、四个测试文件及全部实际变更区域的直接影响路径。

| 要求 | 审计结果 |
|---|---|
| P0 / I1 Windows PowerShell 长命令 | 通过。`packages/core/src/shell.ts:231-270` 按完整启动预算选择载体。现场 15,139 字符样本由 41,804 降至 225 个 UTF-16 单元。 |
| P0 / I2 捕获生命周期 | 通过。`packages/core/src/windows-shell-output.ts:91-100,340-351,430-455,733-794` 保留标记身份、IPC、双流并发、输入关闭、取消及失败结算。 |
| P1 / I3 内部 Base64 摘要 | 通过。`packages/core/src/cross-spawn-spawner.ts:80-105` 与 `packages/core/src/process.ts:86-92` 共享参数描述。新增空参数提前返回保留原有行为。 |
| P2 / I5 Linux、macOS 预算 | 通过。实际平台、方言、最终环境、UTF-8 字节及参数空间计量均与批准设计一致。 |
| P2 / I2、I5、I6 POSIX | 通过。私有目录、0600 独占写入、完整正文、stdin EOF、顶层退出及作用域清理均保留。文件模式启动差异按确认合同验收。 |
| P2 / I2、I5 Unix PowerShell | 通过。独立 fd3、固定 UTF-16LE 解码、首字符保留、错误流连接及宿主自然结算均保持。 |
| 两代工具及嵌套执行 | 通过。`packages/core/src/tool/bash.ts:275-289,339-356,416-443`、`packages/opencode/src/tool/shell.ts:349-363,647-680,868-897` 继续在原文授权后执行一次。 |
| T1–T10 回归敏感性 | 通过。原始超限及泄露样本保持，未删除断言、修改预期值或放宽超时。 |
| 生产代码硬上限 | **102 新增 + 26 删除 = 128/128 行，通过。** |
| 测试代码硬上限 | **230 新增 + 2 删除 = 232/240 行，通过。** |
| 计划文档硬上限 | **2,422/2,600 行，通过。** |
| 新增行平均长度 | 十个代码文件及当前计划均通过；Markdown 分组记录见 N-02。 |
| 修改范围 | 仅十一条任务路径。未发现任务新增模型提示词、配置、依赖、迁移或生成文件。 |

### 逐文件行长复核

按固定基线的零上下文 Git 差异，独立计算每个文件新增行的 Unicode 码点均值，包含缩进及空行。

| 文件 | 当前新增行均长 | 验收上限 | 结果 |
|---|---:|---:|---|
| `packages/core/src/process.ts` | 65.50 | 111.55 | 通过 |
| `packages/core/test/process/process.test.ts` | 41.09 | 44.65 | 通过 |
| `packages/opencode/test/tool/shell.test.ts` | 32.59 | 44.65 | 通过 |
| `packages/core/src/cross-spawn-spawner.ts` | 42.73 | 73.22 | 通过 |
| `packages/core/src/shell.ts` | 54.51 | 89.13 | 通过 |
| `packages/core/src/tool/bash.ts` | 67.25 | 77.38 | 通过 |
| `packages/core/src/windows-shell-output.ts` | 56.46 | 67.08 | 通过 |
| `packages/opencode/src/tool/shell.ts` | 74.43 | 77.97 | 通过 |
| `packages/core/test/shell.test.ts` | 49.51 | 88.55 | 通过 |
| `packages/core/test/tool-bash.test.ts` | 50.03 | 71.41 | 通过 |
| `docs/plans/powershell-command-transport.md` | 65.71 | 约 67.98 | 通过 |

三个调整文件此前的新增行均长分别为 114.00、58.52、50.00。当前十个代码文件即使仅以删除行均长或原文件均长提供的相应下界验收，也均符合公式。

### Revision Delta 核验

- 已核查 `~/.local/share/opencode/log/opencode.log:961906-961907,967627-967628`，原始父会话的同一 question 请求得到用户回答“调整本次提交”。
- `85e36a6f6` 的父提交为固定基线，十一条任务路径与 `290c677c5` 完全一致。Git reflog 确认已退回父提交，当前索引与 `85e36a6f6` 一致。
- 已直接比较前次批准快照 `d4eff51a`、当前验证快照 `7b2da7b1` 及送审快照 `05c55365`。生产及测试差异仅涉及上述三个文件，其余七个代码文件逐项一致。
- `packages/core/src/process.ts:86-92` 将原三元表达式改为等价的空参数提前返回；`packages/core/test/process/process.test.ts:33-63` 改用局部 `args` 并调整排版；`packages/opencode/test/tool/shell.test.ts:513-529,3689-3710` 仅调整数组及测试调用排版。输入、授权、断言、超时及资源释放合同均保持。
- 本次调整没有改变批准方案的行为、责任、接口、文件范围、测试合同或路径分类。R12 的实施授权继续适用。

### 验证证据

- 独立只读 Git 检查确认 `git diff --check` 通过，十一条任务路径与送审快照的 Git blob 逐项一致。
- 已核查 `~/.local/share/opencode/log/opencode.log:968588-968590,968690-968691,968790-968805,968812-968814,968934-968935,969041,969123,969352` 的行长计量、聚焦测试、回归测试、类型检查、原始反馈、隔离传输及 GUARD 调用记录。
- `docs/plans/powershell-command-transport.md:1651-1653` 记录 Core 94 通过、7 跳过、866 断言；V1 Shell 76 通过、281 断言；嵌套执行 1 通过、5 断言。两包类型检查通过，GUARD stop 返回 0，TUI 报告 123 通过。两包全量按 `script/guard/gate.ts:304-313,453-463` 转交 preflight。
- 从完整回归验证快照到当前送审快照，十个任务代码文件未再变化。
- 本轮仅执行只读 Git 检查。测试结果来自 canonical plan 的实施记录，独立核查覆盖实际调用、源码、测试、快照及行长计量。
- Windows PowerShell 5.1、Windows pwsh、Win32 Job、原生捕获及取消、编译包、macOS、ksh 和现场完整命令仍为明确未验证项。

## Primary-path and fallback verdict

**PASS。**

两代工具继续在原文授权后、首次启动前确定唯一载体：

- Windows PowerShell：预算内编码 argv，超限使用 stdin。
- Unix PowerShell：预算内原生 argv，超预算使用独立 fd3。
- Unix POSIX：预算内原生 `-c`，超预算使用用户确认的私有原生脚本文件。
- 其他平台、未知方言及普通进程：保持原合同。

已复核无条件长参数传递、固定忽略宿主输入、模块级 WeakSet、重复描述拼接、POSIX `eval`、Unix PowerShell 共享 stdin、追加退出语句和主动覆盖退出码的删除或替换情况。

本轮提前返回仅调整原有描述分派的表达形式。未发现新增成功路径、失败重试、备用解释器、吞错成功或责任越界。共享摘要判定仍为唯一诊断路径，占决定面的约 4.17%，符合预算。

## Code quality verdict

**PASS。**

生产文件的提前返回符合仓库控制流风格。两个测试文件的排版调整保留原有行为验证和失败敏感性。未发现新增 `any`、未经检查的类型断言、类型抑制、无依据的抽象、权限弱化、错误行为注释或无关重构。

逐文件行长及生产、测试修改量均满足硬上限。N-02 的统计记录偏差不影响实际验收结果，按 `.opencode/policy/first-principles-engineering.md:493-501` 归为非阻断记录修正。

## Release verdict

**APPROVE — R12，实现审计累计第 7/7 轮，全范围。**

批准对象仅限：

- Canonical plan：`docs/plans/powershell-command-transport.md`
- 当前计划 Git blob：`769739a777e95555911092c7f9ce7818dce09ed3`
- 已批准方案 Git blob：`ab6a1ef84b1346ff7e075c354aede45cf416ec5c`
- 实现送审快照：`05c55365ba3444ace2f5c4b2ccaa2a0be9badd6c`
- 相对固定基线 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` 的完整十文件实现及测试差异。

允许原样记录本轮 verdict，处理 N-02 的非阻断计量记录修正，并执行行政状态转换：

```text
Status: verified
Revision: R12
Approved revision: R12
```

记录后复核最终文档的行数及平均行长，按用户指定的提交合同隔离无关工作区修改，正常执行提交及 hook 验证，报告最终 commit ID 和 Git 状态。两项 Follow-up、已接受的文件模式差异及平台未验证项继续保留在最终证据中。
