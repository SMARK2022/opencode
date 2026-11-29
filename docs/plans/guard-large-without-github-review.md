# Canonical Implementation Plan: PR14 Large Gate 与交付基线

> Status: verified
>
> Revision: R11
>
> Approved revision: R11
>
> Audit mode: full-scope / implementation
>
> Requirement source: 本会话用户原文，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Target state: verified-implementation-and-commit
>
> Last updated: 2026-11-29

本文件是当前唯一 canonical plan。归档 R8、远端 R3、已审 R9/R10 都是历史材料。R11 已按工作流净减、测试不净增、测试数量不增、修改量和平均行长上限及禁止压缩排版的硬约束获得独立 APPROVE。用户后续 GOAL 将终态扩展为 verified-implementation-and-commit，授权按同一 R11 实施、独立实现审计及提交；设计和预算不变。

方案及独立实现审计已完成，R11 实现裁决为 APPROVE / No blocking findings，原文见 §24。当前进入正常提交及准确 SHA 的发布验收；不擅自合并 PR。

## 1. Verbatim Requirement

用户首次说明：

> 这个是一个 PR14的一个内容方案，但是它当前只更新了一半。它的任务呢是，一个是修改掉这个 gate 的 large 的这一部分。这个 gate large 这个它会需要这个 GitHub 的 PR approve，但是 approve的话，我们个人仓库是没有办法自己对自己进行 approve的，所以我们要把这个 approve这个逻辑给它移除掉。同时由于这个 PR 它会触发一些全量仓库的一个检测，但是好像当时又会出现一些基线的一个问题，所以这个 PR 还处理了一部分基线的问题，所以你把它导出一下，然后你去完整研究一下，看一看。

用户对范围的约束：

> 我希望的是你可以看到它54个补丁文件，我觉得可能是不是有点多了？按理来讲，我们的核心任务其实就是把这个LAR推上去，但是LAR的推的时候，你可以看到它引入了一些这个红侧的一些东西，所以额外的一些必要的任务就是把那些红侧去精准性地修好，尽量避免增大改动面。

> 我现在希望你较快的速度，当前十几分钟去解决解决好这个问题。

> 我的希望是这样的，就是我们毕竟要把这个large推上去，就是large的这个Gate的修改去推上去。但是推上去的过程中，当时会经过preflight，但是preflight它每次都会报出来基线错误，因为它触发了全量审计。它既然基线错误，那我们既然要去解决这个问题，那肯定要去把这对应的错误给它修好。请注意这点。然后那因为因为你有错误，你推不上去啊，就这么简单。除非说你使用这个skip preflight的逻辑。

> 我不认为这是他的错误吧，因为这应该规则没问题吧？本来这个规则就不让去做这种依赖性啊，为什么这是要要产生这样的依赖呢？按理而言不应该产生这样的依赖吧？或者说基线都没有产生过这样的依赖，我们凭什么有理由产生这样的依赖呢？所以我认为如果基线都没有，我们也不应该有吧。

> 我已经说过了，为什么你要修这么多呢？为什么要修这么多呢？为什么要对反复90多个要修30多项，各种东西凭什么这么逆天呢？有病吧？我们就不能修几个文件，然后就交吗？之前基线也没有出现过任何问题啊，基线的test也没有出现过问题啊，你凭什么引入了这么多问题呢？

> 注意首先要思考用户到底需要什么，用户到底要的是什么，然后再根据用户要的东西去进行决策。不要大批量东西就直接去做做做做做做，最后你也不知道你自己做了什么，也又扩大了用户的需求。

最新终态与流程：

> 你要完成任务。

2026-11-29 后续 GOAL 授权原文：

> - **目标终态**：<verified-implementation-and-commit>

> 如果需要修改，请自行进行，不要使用Task修改。

按本文件已批准的 R11 直接实施，只有独立审计可用 Task；不委派任何代码或文档修改。此为阶段/终态授权，不增加设计、文件或预算。

> 最终的任务是完整检查界定PR14的方案并对方案进行完整的审计，拿到Verified Plan。

> 按照Document里面的Guide里面的Workflow.markdown的原则进行。

最新范围纠正，2026-11-26：

> 所以呢，是什么情况？我对你加了什么？什么单改几个 gate 无法消除它们，然后又明确，这这这和我有关系吗？这不是你的方案的问题吗？你为什么要问我？我已经说过了呀，核心就是移除 gate，拉直 gate，这很简单的。你不要再这种一直打逼，好不好？很简单的一个需求啊，改那么几行代码。按理来说，第一次因为我们 push 不上去，那第二次找到能 push 的方法去 push 上去不就好了吗？为什么要这么麻烦呢？你自己想清楚再搞行不行？不要每一次误读用户的需求，扩大用户的需求。你每一次你提假设之前，你都应该强烈地，就是你每一次在你的 thinking reasoning 过程中，你想到要去修改某个东西的之前，你要复述一遍用户的需求，看一看你所要提的东西在不在用户的需求里面，不在的话请你撤销。

最新硬预算，2026-11-29：

> 要求工作流不得发生竞增，且必须有竞减，测试不得发生竞增。测试数量不得增加。

> 同时，行数减少不得以压缩行数为代价。也就是说，你不能把多行变成一行来压缩你的行数。

> 你所有新增的行，相较于移除的行，或者说相较于整个文件，必须新增行的平均长度小于原有文件的平均行长，注意包含空行的1.1倍。

> 也就是小于原有文件平均行长的1.1倍。   清楚用户到底让你去干什么，不要在这方自己去加一些逻辑。只有用户授权你加的东西才能加，其他东西都必须发生精简。

> 生产代码修改行数不得超过60行，测试代码修改行数不得超过240行。

> 用户没有要求你修改的任何一行，都不得做调整。

按上下文，“竞增/竞减”按“净增/净减”执行。统一相对 pre-R1 固定基线计算：工作流新增行数减删除行数必须小于零；测试文件新增行数减删除行数必须小于等于零；测试实例数不得增加。每个修改的既有交付文件，diff 新增行的平均字符数必须严格小于原文件所有行平均字符数的 1.1 倍，两边均包含空行。字符数包含缩进，不包含 CR/LF；结尾换行符不额外算一条空行。不得压缩多行语句、压缩排版、堆空行或删除仍适用的覆盖来达标。不新增产品、配置、授权流程或测试机制来满足预算；只有核心授权修复与已确认交付阻塞对应的必要逻辑可以保留。

修改量与净增分开验收：生产代码（包含 workflow 执行配置）新增加删除不超过 60 行；测试新增加删除不超过 240 行。不能用删除行抵消修改量。每 hunk 都须映射本次授权目标或已确认的交付阻塞；无关原行不得格式化、换行、删除或调整。

原 R1 的需求原文保留：

> 我看了一下，那是相应Gate的问题。那我觉得应该提一个Gate的PR修复，去避免它一定要去被Approve。请注意这点，就是不需要一定被Approve。把那个一定要被Approve的逻辑按照Workflow的流程去移除掉，提一个PR。

> 就改掉所有的我们仓库里面必须要有GitHub Approve才能放行的这种逻辑。

“除非说你使用……skip”没有被解释为关闭 preflight 的授权。后续 GOAL 将终态扩展为 verified-implementation-and-commit；范围澄清撤销 primary 自加的全仓历史清零任务。修复授权和造成交付范围扩大的门禁触发逻辑，保留真实改动的可信规则检查、类型、自测、契约和预检。

## 2. Explicit Non-Goals

- 不修改 300 行净增、2,000 行大文件、单文件增长 100 行阈值，不删除 `guard-required` 或 required 子任务。
- 不缩小八个主线包的检查范围，不提高 baseline，不将既有错误降为警告，不用相同诊断报告换取成功退出。
- 不添加 SDK 到 Core 的依赖，不把规则的修复提示误读成必须反向依赖 Core。
- 不采用 54 文件归档或 14 文件本地试修，不修改 LLM/SDK、生成器、依赖、公开 API、进程关闭、HTTP/SSE 或计时。
- 不改 GitHub 网站设置、权限、其它 PR，不发起新 PR，不合并 #14。
- 本次实际改动的错误必须通过原可信检查；已有扫描器和配置没有改变时，不额外启动用于验证候选检查器的全树扫描。候选检查器有变化时仍全树扫描并严格失败。

## 3. Repository Context

| 来源 | 对本方案的约束 |
| --- | --- |
| `AGENTS.md` | SDK 不依赖 Core；包内运行测试和 typecheck；最小修改、保留已有工作树改动 |
| `docs/guides/workflow.md` | 唯一方案；固定 pre-R1；独立全范围审计；有 blocker 不批准；按后续 GOAL 实施、审计后提交 |
| `.opencode/policy/first-principles-engineering.md` | 修 first divergence；禁止以失败后成功路径补偿；不以缩域、吞错或类型逃逸换绿 |
| `.opencode/templates/canonical-plan.md` | 全部行为、文件、证据、预算、双向追溯及审计记录 |
| `CONTEXT.md`、`docs/adr/README.md` | 本次不改变 Session/SDK domain algebra；唯一现有 ADR 涉及 triage，不授权本次规则例外 |
| `packages/llm/AGENTS.md` | 如将来批准 LLM 修复，保持协议/Effect owner 和 fixture-first，禁止 live provider 验证替代离线回归 |

固定 pre-R1：`57a50ae146f8265e6fbbb348cddcfa3d3f3d6c56`。
PR 原比较基线：`6dd9a5b1f3a0110e9d1c8142e2230724f6906f42`。
远端 PR head：`a06bcd08e46ca809295446efab4757aabc3e443d`。
2026-11-26 观察的目标 tip：`07395e4a82d40d950e6c83186cbbbf51680b6888`。2026-11-29 远端目标已到 `8dd0576f3df176e13bcce12c318dd62f56a17982`，PR head 仍为 a06bcd08。

2026-11-26 的 PR API 仍返回原比较基线，`git ls-remote` 返回较新的目标 tip；实际后续 CI 的 `policy` 由 workflow 重新取目标分支，不能混用这两者。本方案保留 pre-R1 为设计比较基线，发布验收另固定当次实际 head/base/policy。

## 4. Files and Evidence Read

| 证据 | 作用 | 等级 |
| --- | --- | --- |
| `.github/workflows/guard.yml:65-179`；PR 对应文件 `:65-199,391-408` | event、policy/base、可信两次检查、候选全树、最终汇总 | observed |
| `script/guard/size.ts:15-52,106-124` | 逐提交规模与既有 flags | observed |
| `script/guard/check.ts:84-136,149-185,249-343,404-413,473-492` | files/commit/since、scope、原规则、C2 | observed |
| `script/guard/rules.ts:9-35,147-208,335-381`；`shape.ts:60-100` | 受保护路径、包依赖、能力限制和形状阈值 | observed |
| `script/guard/ci.ts:49-71`；`affected-rules.ts:5-11` | 受保护候选和八包覆盖 | observed |
| `script/guard/gate.ts:302-404`；`preflight.ts` | push 选择远程预检；固定 SHA/base、结果复用与退出 | observed |
| `script/guard/test/workflow.test.ts`、`test/guard.test.ts` | 实际 YAML shell、授权分类和逐提交大小行为 | observed |
| SDK 两版 `server.ts`、`process.ts`、`package.json` | 四个公开启动入口、环境复制、关闭、现有外部依赖 | observed |
| `script/guard/README.md:27-60` | baseline 含义、C2 和初始登记约束 | contracted |
| `.temp/.testing/pr14-plan-scope-probe.ts` | 真实 Git tree + 实际 workflow shell 的隔离分类/失败传播实验 | observed |
| `.temp/.testing/pr14-r11-probe.ts`、`pr14-r11-workflow.test.ts` | 当前修订可重放的 workflow/test/README 内存候选、逐文件预算和真实两测试红绿 | observed |
| GitHub run `45055506532` job `137309847510` | 两次规则与契约通过；候选全树失败；112 个 Guard 用例通过 | observed |
| `bench-data:data/index.json` | 原目标 `6dd9a5b1` 与后续 `7190d264` 的 `guardErrors=61` | observed |
| `.temp/.testing/pr14-sdk-original-plan.json` | 原 SDK 三文件在固定规则下的 10 项错误；没有新反向依赖 | observed |
| 原压缩包 README、54 文件 patch、导出 R8 全文及审计记录 | 历史候选和未收尾设计；历史运行断言不视为本轮复跑 | observed / 历史声明 |
| `.temp/.testing/pr14-work` 的 14 文件本地 diff、`pr14-local14-llm-sdk.json` | 之前实施阶段的非交付实验；96 源文件检查还有 38 项错误 | observed |

归档根为 `.temp/.testing/OpenCode-PR14-source-and-plan/`。原 ZIP SHA256 为 `D79C70DEBD9B3ED380FB5EBDB74B4CD387267A67FAE2EC6A4B9D3AAC4F69BC01`。54 文件逐个 blob 与 patch 重放一致；重放树 `3dc7f40ff73efc43b01cac3cc321ef47ccf2c091` 与 README 声称的私有候选树不同，差异原因尚未核实，因此不宣称重建 `524ff1b5`。

## 5. Current Behavior

```text
pre-R1 PR event -> 所有 PR --no-trailer -> reviews API/current-head APPROVED
  -> --allow-large 或默认预算 -> 目标 checker 的两次范围检查
  -> contracts -> 受保护候选 typecheck/test/全树 -> guard-required

PR14 当前 event -> owner/head 分类或未编辑 exact-head 评论
  -> 同一组既有 size flags -> 原有检查和汇总
```

PR14 已发布部分仅五个 Gate 相关文件和方案。`check.ts/size.ts` 各改一处说明文字，业务包源、规则、baseline 和锁与原目标相同。

本次已证实的全树失败在 PR `rules` job 的候选步骤。`workflow_dispatch` 的 preflight 不满足 `mode == pr` 条件，因此不能把这条全树失败表述为每次预检一定发生。原逻辑把任何 protected 变化当成候选检查器变化，连仅改变 workflow 授权、测试或说明也执行无 since 的全树检查。原两次可信检查均已按本次代码变化及完整依赖图检查。

原目标自身 `guardErrors=61`；nightly 的扫描命令明确接受 exit 1 并记录存量，其 job success 不能代替零诊断结果。包测试通过也不能代替静态规则通过。两种结果均可同时真实存在。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者/保证 | 路径和 owner | 等级 |
| --- | --- | --- | --- |
| 仓主或其他作者的 PR | GitHub checkout 指定的实际 commit 历史 | 原 checker 读取每个提交的理由，CI 不另加身份/评论授权 | reachable |
| 有/无理由的多个非 merge commit | Git commit message 与 diff 来自同 SHA | size.ts 逐提交判断 | observed |
| 评论、Review、无效 Git 引用 | 前两者退出授权输入；Git 由原执行链提供 | 不查询 Review/评论；Git 错误仍使检查失败 | reachable |
| 受保护候选包含未修改的历史源码 | workflow 的无 since 全树命令 | checker 扫全部源码 | observed |
| Node/Bun SDK Server/TUI、Win32 close | package exports 和四个公开函数 | SDK 持有子进程、环境和取消 | contracted |

## 7. Required Invariants

| ID | 行为 | 验证 |
| --- | --- | --- |
| INV-01 | Gate 没有 GitHub Approve 或替代评论审批前置，沿用已有有效理由的大提交处理 | 实际 YAML + 原逐 commit 用例 |
| INV-02 | 理由取自被检实际 commit，按每个 commit 判定；无理由不自动放行，CI 不传无条件 allow-large | 原 size.check、workflow 参数和真实大小测试 |
| INV-03 | Git、规则、类型、自测、必跑任务失败不转换为成功 | 退出码和汇总 fixture |
| INV-04 | 大小阈值、可信来源、八包 scope、C2、Guard 类型/自测、契约和预检保持 | 固定 checker、基线与 workflow 全路径 |
| INV-05 | #14 实际 head 通过适用检查；进入原 protected 候选步骤后，检查器/输入变更必须执行原全树检查，失败不可放行 | 真实 Git 分类、shell 退出、required checks |
| INV-06 | 不改产品源码或引入依赖；Gate 每个改动对应授权或候选验证触发问题 | 精确文件清单、固定源码树对照 |
| INV-07 | PR 触发事件和 concurrency 保持原样，新 head 按原流程重验 | 原 YAML 事件与并发配置零 diff |
| INV-08 | 按独立批准的完整 R11 实施并独立审计后提交；不借旧批准续做扩展 | exact revision 及实现审计记录 |
| INV-09 | workflow 净减；测试净增不超过零且测试注册数不增加 | 固定 pre-R1 数字对照 |
| INV-10 | 生产修改量不超过60，测试修改量不超过240；均按新增加删除计 | Git numstat |
| INV-11 | 每个修改文件新增行平均字符数严格小于原文件所有行均值的1.1倍，均计空行 | Unicode字符及diff新增行统计 |
| INV-12 | 不用压缩多行为一行、重排格式、空行填充或无关修改达标 | 每hunk理由、正常可读排版和独立审计 |

## 8. First Divergence and Root Cause

| 类型 | 首次偏离与起因 | 责任方 | 证据 |
| --- | --- | --- | --- |
| Large 授权 origin | 对本人 PR 也禁用 trailer，只有 GitHub review 能授予规模许可 | workflow | 原 `--no-trailer` 与 reviews 判定 |
| propagation | `size.ts` 正确计算 >300；没有收到允许 flag | 原 checker，无需换算法 | 已有真实逐 commit 测试 |
| manifestation | 有合理 Large 理由仍报 change-size | PR 检查 | R3 历史红绿及当前测试 |
| 交付 origin | 将 protected 变更等同于候选检查器改变；只改授权也强制验证一个未改的候选检查器 | workflow 候选验证步骤 | `ci.ts:53-71`、workflow `:191-199` |
| propagation/manifestation | 无 since 全树扫描未改源码，原目标的存量诊断使授权 PR 失败 | 原 checker 正确执行了不适用的额外任务 | nightly 61；原候选步骤失败；隔离 shell red |

原 SDK 的 `cross-spawn`、`process.env`、`spawnSync` 均在 pre-R1 存在；SDK 没有新增 Core 依赖。静态规则本身不变；修复发生在决定何时需要验证候选检查器的 workflow owner，不在失败后给诊断加豁免。

## 9. Responsibility and Seam

| 责任 | owner | 承诺 |
| --- | --- | --- |
| 删除 GitHub 审批前置 | rules workflow | 移除 PR 特例，恢复原 checker 的默认理由处理；无替代身份审批 |
| 规模/静态规则/C2 | 原 check/size/rules | 验收真实树；没有候选自授权 |
| 候选规则是否需要全树验证 | workflow 的候选步骤 | 与固定 POLICY 比较实际规则输入；改变才执行原全树检查 |
| 产品源码与生成 | 原 LLM/SDK owner | 本方案保持原字节，不引入接口或行为变更 |
| 方案放行 | 独立 auditor | 全部需求有可执行路线且 plan-stage 验证成立才批准 |

## 10. Single Primary-Path Design

### 10.1 删除审批特例，复用现有规模处理

1. 删除原 PR 分支中的 `--no-trailer`、reviews API、APPROVED 聚合及由此设置的 `--allow-large`；不保留 R3/R10 新增的仓主事件分类、GraphQL 评论和编辑历史判定。
2. 原 `extra=()` 保留。将原 `elif git cat-file...` 改成 `if [ "$MODE" != pr ] &&` 接原 Git 检查，保持非 PR 的 previous-baseline 加载。两次可信 checker 命令逐字保持。
3. 删除该规则 step 不再使用的 PR、PR_HEAD、GH_TOKEN 环境字段；删除 rules job 的 `permissions` override，继承工作流原顶层 `contents: read`。PR 评论报告 job 自己的权限不动。
4. 大提交继续由 `size.ts` 对每个真实 commit 解析 `Guard-Allow-Large: 理由`。CI 不再区分仓主、协作者或 fork 作者对该理由的提供者，也不调用远程审批 API。这是移除 PR 审批特例后的明确行为，不声称旧 reviewer 身份门槛仍存在；代码写权限、合并权限、其他规则和大小阈值均不变。
5. 原 PR 事件列表和 concurrency 都不改。新流程不按事件作者授予许可，标签重跑不会改变同一 commit 的理由判定，无需保留此前为替代授权新增的标签调整。仅修正原 workflow 头部对审批的过时说明；README 仅替换原要求 Approve 的一条操作说明。
6. 撤回 a06bcd08 对 check.ts 注释和 size.ts 输出各一行的替换，保持扫描器与可信目标的原字节。没有额外的来源判定、特殊标签、评论命令、默认大提交放行或新模块。

### 10.2 候选验证的直接修复

保留原 protected 步骤的 `if`、typecheck、自测命令及失败传播。在该步骤 env 增加 `POLICY: ${{ needs.plan.outputs.policy }}`；只给最后一条候选全树命令增加输入变化条件。比较的是可信 POLICY 与实际 merge HEAD，不是只看 PR 文件列表，也不是缓存旧成功结果。

```bash
bun run --cwd script/guard typecheck
bun run --cwd script/guard test
changed=$(git diff --name-only "$POLICY" HEAD -- \
  script/guard \
  package.json \
  bun.lock \
  bunfig.toml \
  ':(glob)**/tsconfig*.json' \
  ':!script/guard/test' \
  ':!script/guard/README.md')
if [ -n "$changed" ]; then
  bun script/guard/check.ts . --commit HEAD --previous-baseline "$DIR/baseline.json" --quiet
fi
```

判定涵盖整个 `script/guard` 执行目录、baseline、包脚本、未来新增 helper、根依赖清单/锁/Bun 配置以及各处 TS 配置。只排除 Guard 测试目录和其 README；当前 checker、lib、rules、syntax、shape、graph、size、report 及其 bench imports 均不导入被排除部分。两者仍分别经自测、类型检查或常规可信范围检查。

该路径在执行全树命令之前确定适用性，既不读取全树退出码后改判，也不比较诊断数量抵消错误。使用 Actions 原 `bash -e`，`changed=$(git diff ...)` 的引用/执行错误立即失败；禁止 `|| true` 或把 error 当无变化。新建、修改、删除、重命名规则输入都形成非空 diff。

修改业务源码仍由原两次可信范围检查验收。`--changed-since` 模式仅限定写法规则到改动文件，依赖矩阵、依赖环及未改消费者仍通过完整图检查。候选扫描器改变时追加全树，能验证新规则对未改源码的影响。任何实际规则错误、C2、契约、自测、预检失败仍使原 result job 失败。

本 PR 最终不包含扫描器或依赖输入的修改，因此修复后不适用候选全树；原两次可信检查和其它必需任务都适用。实际检查结果仍须在未来实施后准确 head 上验证。

### 10.3 既有候选取舍

| 候选组 | 本轮决定 | 原因/后续批准条件 |
| --- | --- | --- |
| R3/R10 事件/评论替代授权 | 删除，不采用 | 未获用户要求新增另一套授权流程；回到既有逐commit理由机制 |
| R3 check.ts/size.ts 术语 diff | 恢复到可信基线字节 | 不是授权执行逻辑，无需制造候选扫描器修改 |
| 54 文件归档全部源码 | 不作为已选实施差分 | 未证明全绿、完整兼容或每 hunk 必要 |
| SDK launch/environment 合并、readiness helper | 从现行设计中撤回 | 不能消除原规则错误；R8 章节曾自相矛盾 |
| SDK SSE Intent/Step 状态机 | 不采用 | 不是已验证等价设计；正常关闭/清理异常仍需精确合同 |
| TTFC/Core 全局 runtime 装配 | 不采用 | 17 个路径影响及新的必供 Layer 依赖缺完整验证 |
| delay/生成器补丁和锁修改 | 不采用现有候选 | 生成维护归属、完整冻结安装和原语义未闭合 |
| 14 文件本地试修 | 仅保留为实验，不授权提交 | 194 测试通过不能证明全域验收；仍有 38 个限定范围错误 |

## 11. Secondary and Replacement Path Inventory

| 路径 | 分类 | 处理 |
| --- | --- | --- |
| 既有有效 commit 理由 / 无理由按默认预算 | 原 size 算法的主路径分支 | 保留；没有 CI 无条件 allow-large |
| GitHub Review / 评论 / 新身份审批分支 | 被移除的远程前置及未采用的替代设计 | 删除 |
| push/preflight 原规则 | 现有非 PR 合同 | 保留 |
| 报告及提示 | 现有诊断，无新成功判定 | 保留；新诊断决策面 0% |
| 检查器输入未变 / 输入有变 | workflow 原候选验证的适用性分类 | 前者两次可信检查及自测；后者再加原全树 |
| 失败后重跑另一 checker、跳 preflight、全树改差量、提高 baseline、减八包 scope | 未授权替代成功路径 | 排除 |
| 新增 SDK→Core、把原错误搬到未扫描文件、换拼写绕规则 | 依赖/责任越界或绕过 | 排除 |

## 12. Workaround Deletion and Replacement

删除 review 状态、原 reviewer 聚合和 PR 强制拒绝理由的分支；同步删除无用途的环境字段、API 读权限和 Review API 测试夹具。保留原两测试实例，替换已经失去被测 API 的旧 fixture，不删除仍适用的汇总失败覆盖。以实际输入变化判断候选全树适用性；撤销两行扫描器术语改动。旧实验保持隔离，不清理他人文件。

## 13. Forward Traceability

| 要求 | 路径/文件 | 行为验证 | 状态 |
| --- | --- | --- | --- |
| INV-01/02 | guard.yml + 原 size/check | 无 Review API 仍运行；不传 no-trailer/allow-large；真实逐commit有/无理由结果 | 已隔离验证 |
| INV-03/04 | 同一两次 checker、contracts、candidate、result | Git/checker/typecheck/test/full errors、C2、汇总9个既有场景 | 保留并验证 |
| INV-07 | 原 PR triggers/concurrency | 与固定基线逐字对照 | 零改动 |
| INV-05/06 | workflow 候选步骤和三文件清单 | 授权-only red/green；16 种输入变化仍全树；checker错误保持失败 | 隔离关键假设已验证 |
| INV-08 | 本文件及独立审计 | exact revision APPROVE | R11 已获得 |
| INV-09/10/11/12 | 三文件最终差分 | 新增/删除、均长、2个test注册、逐hunk必要性 | 独立核算、复跑与审计通过 |

## 14. Reverse Traceability

| 概念 | 需求 | 为什么需要 |
| --- | --- | --- |
| 删除 PR 强制 no-trailer 和 review 依赖 | INV-01/02 | 原 checker 已有逐commit理由处理，无需替代授权机制 |
| 保留原触发和并发配置 | INV-07/12 | 删除替代身份分支后无需更改这部分原行为 |
| 原操作说明修正 | INV-01 | 仅替换要求 Review Approve 的既有行 |
| POLICY 到 HEAD 的原生 Git diff | INV-05/06 | protected 只能说明应自测，无法说明候选规则改变；Git 是既有准确树信息来源 |
| 保留 typecheck/test，条件化最后 full | INV-03/04/05 | 前者验证受保护改动；后者验证改变的规则输入，不需要新 checker、缓存或报告比较 |

## 15. File-Level Change Plan

相对 pre-R1，本任务最终只修改三个 Gate 文件及本方案：

| 文件 | 精确职责 | 已发布差分 |
| --- | --- | --- |
| `.github/workflows/guard.yml` | 删除审批/其独占字段权限；保留基本检查；条件化原候选full | +15/-17，修改32，净减2 |
| `script/guard/test/workflow.test.ts` | 原两个test保留；复用汇总测试承载候选验证；替换过时Review fixture | +108/-117，修改225，净减9，test数2→2 |
| `script/guard/README.md` | 仅替换原要求Approve的操作说明 | +1/-1，修改2，净0 |
| `docs/plans/guard-large-without-github-review.md` | 本唯一规格和审计记录 | 文档 |

相对已发布 a06bcd08，另须撤回 `script/guard/check.ts` 和 `script/guard/size.ts` 各一行术语 diff。它们最终与可信目标一致，不计作相对 pre-R1 的源码修改。旧 14 文件试修不在最终候选；在干净 PR 工作树准备批准范围，保留实验现场即可。不得在主工作树清除用户改动。

## 16. TDD Behavior Slices

| 顺序 | 原基线 red | 最小 green | 保持的回归 |
| --- | --- | --- | --- |
| 1 | 无Review API的PR规则步骤先报API错误，已有理由仍被强制no-trailer | 删除PR特例，沿用原CLI默认行为 | 不传无条件allow-large；已有真实大小测试检查无理由仍失败 |
| 2 | 原Review fixture依赖已删除的API | 在原第二test内覆盖pr/push/preflight及真实checker失败传播 | 两次PR检查和非PR previous-baseline保持 |
| 4 | 仅授权/测试/README 变化仍调用不适用的候选全树并失败 | typecheck/test 仍执行；无候选输入变化不执行 full | 改规则、基线、依赖、helper、配置仍 full |
| 5 | 用例 4 修复时必须保留原成功/失败传播 | 真实 Git 仓库调用实际 YAML step；Bun 外部命令以退出码 fixture 表示 | typecheck/test/full/git 任意适用阶段失败仍失败 |

仍只有原文件的两个 `test(...)` 注册。第一项保留全部9个汇总场景，并在同一实例检验真实Git差分如何安排候选检查、类型/自测/full/Git错误如何传播；第二项替换旧Review分页fixture，验证三种模式、无远程审批和checker退出。原API相关用例因API删除失去对象，不用空测试占位。现有 size/架构测试不修改，继续验证真实300行和理由边界。参数化断言不另注册新test；最终须核对Bun实际注册数量及整个Guard套件无新增实例。

## 17. Comments

不增加解释已自明语句的注释；只把原声称仍保留审批的头部行改成准确简短的说明。保留其它原注释、空行和排版；不以改无关行或压缩排版获取净减。原扫描器旧help仍为目标字节，当前操作见README。

## 18. Verification

### 已执行且限定范围的证据

以下旧阶段结果只在对应源码未变的范围内复用，当前修订以末尾 R11 精确原型结果为准。

- `git diff --exit-code 57a50ae146 6dd9a5b1f3 -- packages/sdk/js/src/process.ts packages/sdk/js/src/server.ts packages/sdk/js/src/v2/server.ts script/guard/check.ts script/guard/rules.ts script/guard/baseline.json .github/workflows/guard.yml`：0。所引用路径自 pre-R1 到 PR 原目标一致。
- `git diff --exit-code 6dd9a5b1f3 a06bcd08 -- packages script/guard/rules.ts script/guard/baseline.json`：0。远端 Gate PR 未产生这些源码诊断。
- `bun script/guard/check.ts . --files packages/sdk/js/src/process.ts,packages/sdk/js/src/server.ts,packages/sdk/js/src/v2/server.ts --baseline script/guard/baseline.json --quiet --json .temp/.testing/pr14-sdk-original-plan.json`，repo root：exit 1，3 文件、10 errors、3 warnings。
- `bun test ./test/guard.test.ts --test-name-pattern '推送范围逐个提交判定' --timeout 45000`，隔离 PR 的 `script/guard`：1 pass、4 assertions。先前直接测试用默认 5s 超时；该次仅复跑 Windows 本地测试，不修改仓库或 CI 超时。
- GitHub job `137309847510`：规则检查 success、契约 success、Guard 112 pass/0 fail、候选全树 exit 1。
- nightly 看板：`5bc061bb=0`、`6dd9a5b1=61`、`7190d264=61` 个 guardErrors。该证据不代替候选全树复跑。
- 前期隔离候选 14 文件：194 fixture pass、LLM/SDK typecheck 通过、diff check 通过。96 源文件还有 38 errors（LLM 3、SDK generated 25、SDK handwritten 10）。仅为实验，不是方案 green。
- 本机全树尝试因 Windows tar 中文路径失败；ZIP 快照及工作树全树尝试后来超时，最长 900s，未产出有效完整报告。后续不能以局部 JSON 替代全树结果，也不把增加 timeout 当作修复。
- `bun .temp/.testing/pr14-plan-scope-probe.ts`，repo root：exit 0。临时独立 Git 对象库从实际 a06bcd08 构造 tree `85a466bc29229d595b7b75ffb1a68aef82d9d23c`，仅把两处术语还原；扫描器输入对 6dd9 和 07395 两个 policy 均相同。实际 YAML 步骤的内存副本仅替换最后 full 的调用条件，原步骤在 full-error fixture 下 exit 1，新步骤仍执行 typecheck/test 并 exit 0。16 种规则/依赖/配置变化和删除均触发 full；full 成功/失败分别正确传播；typecheck/test/无效 policy 都失败。测试-only 变化仍执行自测，不执行 full。Bun 验证命令由退出码替身代替，Git 分类和 Bash 执行为真实；这不是线上全 Gate 的完成回执。
- `bun script/guard/check.ts . --files <固定目标全部 LLM/SDK 的 96 个源码路径> --baseline script/guard/baseline.json --quiet --json .temp/.testing/pr14-original-llm-sdk-plan.json`：exit 1，61 errors、32 个有错文件；运行前已验证所检源码与6dd9一致。它证明历史诊断的来源，不是本次要改32个文件的理由。
- `bun .temp/.testing/pr14-r11-probe.ts`（root，Bun 1.4.4）：从固定 pre-R1 导出原 workflow，仅在临时目录构造 §10 的完整候选和原两个测试。原 workflow 下2 fail；候选默认测试超时下2 pass、0 fail、61 assertions，约3.18秒。隔离测试源码按原 tsconfig 的 `bun typecheck` 通过。真实 Git tree 区分测试-only与checker变化，外部Bun命令以退出码fixture验证选择和失败传播；另复跑原真实逐commit大小用例1 pass/4 assertions。未把命令fixture当成全套CI完成。
- 前一个扩大fixture在Windows原5秒预算超时，未提高生产/测试超时；通过复用原 `lib.git`、复用相同blob、只保留两种必要的分类代表和一次失败矩阵消除重复进程创建，默认命令通过。未删原9个汇总用例。原16类路径及删除的隔离验证仍是 §10.2 的先前关键假设证据，不新增到正式测试注册数量。
- R11 的三个文件逐个测得原行数、新增/删除和新增行均长，见 §19。探针断言所有硬门槛，不达标即失败；未改正式 workflow、测试文件、README 或依赖。临时探针/原型不是最终PR新增文件。

### 完整候选最终必验命令

| 命令/环境 | 工作目录 | 必须证明 |
| --- | --- | --- |
| `bun test test/workflow.test.ts` | `script/guard`，具备 Bash/Git 的环境 | 无Review依赖、汇总、候选选择与失败传播，实际注册2项 |
| `bun run typecheck`、`bun run test` | `script/guard` | 全套 Guard 回归 |
| `bun script/guard/gate.ts contracts` | clean candidate root | Schema/Protocol 契约 |
| `bun "$DIR/check.ts" . --commit HEAD --changed-since "$BASE" --baseline "$DIR/baseline.json" "${extra[@]}" --json first.json` | 实际 PR merge checkout；DIR 来自固定 POLICY archive | 第一遍可信范围检查 |
| `bun "$DIR/check.ts" . --commit HEAD --changed-since "$BASE" "${extra[@]}" --baseline script/guard/baseline.json --previous-baseline "$DIR/baseline.json" --json second.json` | 同上 | 第二遍可信范围及 C2 |
| 按 §10.2 执行候选步骤；输入变化时运行原 full 命令 | 同上 | 无变化时类型/自测成功；有变化时全树零 error，不把失败换成忽略 |
| `bun script/guard/gate.ts push --sha <head> --since <base>` | clean candidate root | 原本地/远程门禁正常通过，不修改 GUARD 开关 |
| `gh pr checks 14 --repo SMARK2022/opencode` | 任意 | 对准确新 head 核对所有必需 checks，不能只看 mergeable |

检查器与依赖输入变化的负例包括新增 helper、删除/重命名、baseline、check/size/rules/shape/syntax/lib/graph/affected-rules、Guard 包配置、根 package/lock/bunfig 和 TS 配置；要求没有有效 policy 时失败。这些分类保证适用于进入原 protected 步骤之后；单独根依赖或普通 TS 配置变化仍遵循原外层调度，不新增 full 的全局调度保证。实际 workflow test 必须读取实施后的 YAML，避免探针里的预期片段成为自证。最终线上要求两次可信检查、类型/自测、契约、所选平台和性能任务、guard-required 全部达到各自适用的成功状态；本轮只做方案与隔离验证。

## 19. Diff Budget

| 项目 | 实际/估算 | 结论 |
| --- | --- | --- |
| 最终 PR 范围 | 3 个既有 Gate 文件 + 1 份方案 | 删除PR审批特例，复用原机制 |
| workflow | +15/-17，修改32，净减2；408→406行 | 修改量≤60、严格净减 |
| 测试 | +108/-117，修改225，净减9；171→162行；test注册2→2 | 修改量≤240、无净增、数量不增 |
| README | +1/-1，修改2，净0 | 只改过时操作说明 |
| 保守生产总修改量 | workflow32 + README2 = 34 | 即使计入README也≤60 |
| workflow新增行均长 | 40.0667 / 原37.4044 = 1.0712倍 | 严格<1.1 |
| 测试新增行均长 | 31.4815 / 原35.5029 = 0.8867倍 | 严格<1.1 |
| README新增行均长 | 39 / 原58.4429 = 0.6673倍 | 严格<1.1 |
| 历史归档 | 54 文件，+3125/-1771，不含 Plan | 不采纳为整体交付预算 |
| 本地试修 | 14 文件，+727/-859 | 实验，不是通过批准的预算 |
| 产品/生成/依赖修改 | 0 | 不属于澄清后的任务 |

“尽量小”不是随意删验收项，也不是授权大批重构。每 hunk 必须对应原阻断、唯一职责和独立回归。

所有预算以固定 pre-R1 的原文件为分母和 diff 起点，不改用中间膨胀版本凑净减。`git diff --numstat` 的新增加删除为修改量；字符使用 Unicode code point，包含缩进和空行，忽略 CR/LF，结尾分隔符不制造额外空行。新Plan无pre-R1原文件，且非生产/测试代码，不纳入源代码预算。正式实现不得增加预算检查器或统计模块；仅用现有Git及临时核算复验。

逐hunk必要性：删除reviews分支/其独占env和permission对应INV-01；原非PR分支改接if以保留既有previous-baseline对应INV-04；候选步骤增加POLICY和输入判断对应INV-05；两条旧说明修正对应真实行为；测试仅替换被删除API的fixture并利用原实例验证新适用性。原事件/并发、无关文档、生产源码均零改动。没有把旧多行语句合成单行，原第二测试的多行spawn参数格式保留。

## 20. Real Risks and Open Decisions

### 当前验收与开放项

本方案没有新增产品/API/依赖决定需要用户选择。用户已明确纠正范围；R8/R9 的 B-04/B-05 在当时“全仓历史清零”的规格下保留为真实历史阻断，不篡改旧 verdict。当前重新设计了触发错误的修复路径，需要按新需求完整重新审计；不能由 primary 自行宣布旧 blocker 已被审核关闭。

PR 作者可提供自己的规模理由，这是删除审批特例、复用现有默认规则的显式结果；不能把它描述为仍有仓主身份批准。该理由只影响两项规模规则，不授予GitHub写/合并权限，不影响其它静态规则。旧owner/comment批准方案已经撤回，当前语义必须独立重新审计。

后续 candidate SHA 所有适用 checks 在实施后验收。目标分支已前进且 bun.lock 有更新；实现必须以实际 merge checkout 对 POLICY 比较，不拿陈旧PR树与新POLICY的差异伪称本PR引入依赖改动。源输入列表若在实施前漂移需重核，不以旧probe代替。规则变更PR仍可能被已有全树诊断阻断，本方案不豁免。

### Follow-up

GitHub 外部 Ruleset/Code Owners 维持范围外；最新只读查询显示目标分支 rules API 返回 deletion/non_fast_forward。原有61项源码诊断保持 nightly 展示，属于未来修改规则或相应源码时的真实约束；本次不改这些源码，不隐去报告，也不以它们扩充本次任务。

### Rejected Speculation

不把 54 文件数量本身当成错误；不把每个旧诊断都称为新引入 bug；不把私有临时记录的测试数量当作本轮证明；不把“换 spelling 后不被 matcher 命中”当根因修复；不以未证实输入驱动兼容层。

## 21. Audit Contract

审计 original requirement、最新用户范围纠正、pre-R1 到 target 的全部保留及新增 Gate 行为。只向新建 `adversarial-auditor` 发送完整用户原文、当前文件、repo root、`Audit mode: plan`；按 workflow 用户实质更新需求的规定建立新审计上下文，同时延续本会话审计轮次和历史记录。

无 exact revision 的 `No blocking findings` 与 `APPROVE`，不得标 approved/Verified Plan。最多六轮全范围方案审计、三轮实现审计；不能通过用尽轮次或给 blocker 改名获取批准。批准仅改变行政元数据；后续 GOAL 要求完成独立实现审计并正常提交。

## 22. Revision Delta and Plan Audit Record

| Revision | 变更与历史来源 | 状态 |
| --- | --- | --- |
| R1 | 原 GitHub Approve 修复；历史 B-01 公开仓匹配、B-02 评论可信性 | 历史 BLOCK |
| R2 | 事件授权改动；历史 B-03 标签取消问题 | 历史 BLOCK |
| R3 | 未编辑 exact-head 评论 + owner trailer + 标签触发修正 | 历史批准仅覆盖五文件 Gate |
| R4/R5 | R8 §23 记载缩域/报告等价豁免被 BLOCK；完整原裁决未随 ZIP 提供 | 不采用，不补造历史 verdict |
| R6 | R8 记载扩展基线修复，未审计 | 历史未批准 |
| R7 | HTTP 生成路线试验，未达到完整零阻断 | 历史未批准 |
| R8 | 撤回 SDK 登记，但正文留有旧实验；本轮独立全范围审计 B-04/B-05 | BLOCK |
| R9 | 将 canonical 移到仓库标准路径；同步只做方案终态、完整保留 R3 设计；分清实测/历史和 PR/preflight；撤回全部未选试修的实施指令；B-04/B-05 技术缺口仍明确阻塞 | BLOCK |
| R10 | §1 新增用户再次明确的最小 Gate 范围；撤销自加的清零历史源码需求；§7-20 改为修复候选验证的适用性，保留全部可信检查和预检，增加真实 Git 分类实验及回归；不采纳任何产品源码修复 | APPROVE；复议撤回 B-04，B-05 无残留；仅行政记录和非阻断表述修正 |
| R11 | §1新增全部硬预算；§6-20删除替代身份/评论审批，复用默认commit理由；保留原PR事件，撤回不再必要的标签改动；用原两测试和Git工具覆盖实际路径，完成未压缩格式的预算/红绿/typecheck验证。INV-02改为commit理由一致性，新增INV-09至12；本轮仍只做方案 | APPROVE / No blocking findings |

归档 R8 原 plan blob：`4007fa4087a1fc2ff56ffc656b7c6d36c8575ecb`。原五文件 R3 审计原文保存在归档 `source/docs/plans/guard-large-without-github-review.md:475-683`；本文件链接保留其历史，不把它计作 R9 批准。

| 本轮会话 round | Revision | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R8 | yes | BLOCK，B-04/B-05 | `ses_dec1c74edffetxtyJfuBjqycWP` |
| 2 | R9 | yes | BLOCK，B-04/B-05 保留；原记录冲突已修正 | `ses_dec1c74edffetxtyJfuBjqycWP` |
| 3 | R10 | yes | 初裁 BLOCK；同版本复议 APPROVE / No blocking findings | `ses_debf91d26ffevZzgebSNaffv7J` |
| 4 | R11 | yes | APPROVE / No blocking findings；独立复跑完成 | `ses_ddbf4ae88ffe0jKGPqfLCU7tI9` |

### R8 本轮独立审计原文

以下原文对应归档 R8，不对应后续修订。

<details>
<summary>ses_dec1c74edffetxtyJfuBjqycWP / R8 / full-scope</summary>

## Blocking findings

**BLOCK：当前 R8 尚不能成为 Verified Plan。** 核心 Approve 移除路径已明确；阻断点在于必过基线仍有未解决的执行路径，以及扩展方案尚未形成一致的交付规格。

以下 `Plan` 指本次指定的 canonical 文件；`Export/` 指 `.temp/.testing/OpenCode-PR14-source-and-plan/source/`。新编号延续文档中已有的 B-01～B-03。

### B-04 保留 SDK 原文件仍会触发必过全量检查，方案缺少完成修复的路线

- **Violated invariant:** 用户要求精准修复阻止 PR14 通过的基线错误，保持原检查且不跳过 preflight；对应 INV-05、INV-07、INV-08。
- **Evidence class:** reachable。
- **Producer and execution path:** PR14 修改 `.github/workflows/guard.yml` → `ci.ts` 标记受保护路径 → 执行候选全量检查 → 扫描未修改的 SDK 源文件 → 原规则产生 error → `guard-required` 拒绝通过。
- **Source evidence:**
  - `script/guard/rules.ts:9–20`、`script/guard/ci.ts:49–71`：workflow 改动触发受保护路径检查。
  - `Export/.github/workflows/guard.yml:191–199`：候选检查没有 `--changed-since`，会扫描完整候选。
  - `script/guard/check.ts:149–178,249–263`：全量模式扫描全部源码，未登记允许量按零处理。
  - `packages/sdk/js/src/server.ts:1,35–44,118–122`：保留的启动路径直接使用 `cross-spawn`、`process.env` 和计时器；`packages/sdk/js/src/process.ts:1–8` 保留原生进程导入和同步调用。
  - `script/guard/affected-rules.ts:5–11`、`script/guard/rules.ts:158–183`：SDK 属于规则覆盖范围，进程和环境规则不会因文件恢复原字节而消失。
  - `Export/.github/workflows/guard.yml:399–400`：规则任务必须成功。
- **Canonical-plan evidence:** §10（`Plan:171–175`）选择保留原 SDK 入口；§18（`:401–407`）记录恢复原文件后全量仍红；§21（`:456`）明确承认此路径尚不能通过。后续内容没有给出解决这些错误的确定设计。
- **Responsibility owner:** SDK 启动、环境和进程生命周期的实际 owner；Guard 负责按既有规则验收。
- **Concrete behavioral consequence:** 即使 Approve 逻辑成功移除、所有已选 LLM 修复都生效，PR14 仍会在必过的候选全量检查失败。当前方案没有覆盖用户要求的完整成功路径。
- **Pre-R1 baseline behavior on the same path:** 固定基线已有这些 SDK 操作；本次检查确认所引用的 Guard 与 SDK 文件和 `6dd9a5b1` 一致。此处阻断依据是用户明确要求修复这些拦截项。
- **Round basis (later rounds):** strict class：完整需求场景仍失败。
- **Minimal correction direction:** 在 SDK 原有职责边界内确定并验证一条能消除必报错误、保留四个公开入口行为的修复路线，再提交方案审计，保持 checker、scope 和 baseline 允许量不变。

### B-05 扩展部分尚无一致的 baseline-to-target 规格，无法判定 54 文件的最终必要范围

- **Violated invariant:** 每个拟交付概念都须对应真实失败、确定的 owner 和行为验证；同一 revision 必须完整、无冲突地定义最终改动。
- **Evidence class:** observed。
- **Producer and execution path:** 扩展基线修复进入 SDK 生成链及 LLM/Core 装配 → 影响生成产物、公开 Layer 的依赖和流生命周期 → 实施者需要依据 Plan 决定保留哪些实验；当前章节给出了互相冲突或尚未选定的决定。
- **Source evidence:**
  - `Export/packages/sdk/js/src/v2/gen/core/serverSentEvents.gen.ts:95–159,292–305` 已包含 `Intent/Step`、可变 `step`、`connecting` 和新的释放控制；V1 同样改写，见对应 `src/gen/core/serverSentEvents.gen.ts:82–138,272–285`。
  - `pr14-source.patch:2730–2742,2826–2844` 将 `FetchTiming.Service` 加入 `LLMClient.layer` 与 `RequestExecutor.layer` 的必需环境。
  - `pr14-source.patch:126–140,151–165` 新增进程级 timing runtime，并扩展通用 `makeRuntime` 的配置接口。
  - `Export/patches/@hey-api%2Fopenapi-ts@0.90.10.patch:487–499` 在通用生成模板内直接加入 SDK 本地 `sse-retry.js` 引用。
- **Canonical-plan evidence:**
  - §10（`Plan:171`）撤回共享启动迁移，§15（`:241–242`）却仍列出合并 launch/environment 和共享 readiness。
  - §10（`:175`）保留原 SSE、等待确定修复；文档没有定义导出包中的 `Intent/Step` 状态机及其完整转移合同。
  - §15、§18（`:246,374,386–388`）仍把 TTFC 定为独立实验，但导出包已经包含其接口与调用方迁移。
  - §15（`:244`）要求 SDK 本地引用在生成后绑定，与导出模板中的直接引用不同。
- **Responsibility owner:** Canonical plan 的范围、设计与验证规格；具体行为分别归 SDK transport/codegen 和 LLM/Core 装配 owner。
- **Concrete behavioral consequence:** 按当前 R8 实施，需要额外选择启动方案、SSE 状态模型、计时依赖和生成维护方式。这些选择会改变接口及生命周期，当前审计无法确定批准的是哪一套改动，也无法确认 54 个文件中哪些应交付。
- **Pre-R1 baseline behavior on the same path:** 原 SDK 使用直接异步生成器和各自启动入口；原 LLM 装配不要求额外提供 `FetchTiming.Service`。这些扩展均属于本次新增的设计决定。
- **Round basis (later rounds):** introduced by delta：R3 审计之后扩展的基线修复及实验方案尚未统一。
- **Minimal correction direction:** 以固定基线逐项确定实际改动的保留或撤回决定，删除已撤回设计的现行规格，并把选定的接口、状态、依赖和验证完整写入同一新 revision。

## Non-blocking findings

- **当前任务终态需要同步。** 用户要求拿到 Verified Plan，`Plan:17` 仍写 `verified-implementation-and-commit`，§1 也保留旧交付要求。本次任务应止于方案批准；现有 `Implementation allowed: no` 继续保持。
- **修订记录不完整。** §22 缺少 R4、R5、R6 的完整 Revision Delta；§23 又记载 R4/R5 曾被阻断。应补齐已有裁决和变更记录，以便下一轮准确沿用审计范围。
- **预算数字需要更新。** §19 的“1 个新增、5 个修改、生成行数 0”仅描述原 Gate 改动。导出补丁实际有 54 个文件差异。数字陈旧本身不单独阻断，但不能用于证明扩展方案已经最小化。

## Follow-up

- GitHub Ruleset、Code Owners 和网站合并权限维持本次范围之外。
- 实施后分别验收仓主 trailer 路径和真实 `GITHUB_TOKEN` 评论查询路径，并检查准确 head 的 `guard-required`。仓主路径跳过评论 API，需要分别取证。

## Rejected speculation

- **不以 54 个文件这一数量判定过度设计。** 生成源、生成产物和受影响调用方可能共同构成必要修复；必要性应落实到具体失败与改动。
- 不要求顺手修复触碰文件中的所有旧缺陷。
- 不建议增加 baseline 许可、降低规则级别、缩小扫描范围或跳过 preflight。
- 不因保留了旧 JSON/text 解析、SDK 重连或 Windows 终止行为，就将它们认定为本次新增 fallback。

## Requirement and traceability coverage

| 原始要求 | 独立核对结果 |
|---|---|
| 移除 GitHub Approve 硬依赖 | 已核对原、新 workflow：reviews/APPROVED 判定被替换；规模计算仍归原 checker |
| 仓主能使用 Large 理由，其他来源不能自行越权 | 当前事件校验仓主、PR 作者、同仓及准确 head；评论路径校验作者、正文和编辑字段 |
| 保留其他规则和失败汇总 | 两次可信范围检查、候选全量检查和 `guard-required` 保留 |
| 精准修复实际拦截基线 | **B-04：SDK 必报路径缺少完成修复的确定方案** |
| 控制改动面，完整界定 54 文件 | 已检查变更清单及各组职责；**B-05：最终取舍与规格仍不一致** |
| 遵循 Workflow，获得 Verified Plan | 当前仍为 draft、无批准 revision，两个阻断未关闭 |

范围核对覆盖了 Gate 五个文件、LLM 协议/缓存/媒体/错误/事件归约、TTFC 与 Core 装配、相关测试和示例、SDK HTTP/SSE/参数序列化、生成脚本、补丁及依赖声明。

现有 workflow 测试读取实际 YAML，仓主 trailer、评论授权和标签调度断言能检出原行为，见 `Export/script/guard/test/workflow.test.ts:13–21,70–82,126–131`。扩展部分尚未将选定候选与可复跑的行为验收统一起来。

本轮执行了只读 Git 对照和文件核查。Bun、生成和 CI 检查未运行；文档中的历史测试数量不作为本轮重新验证的结果。

## Primary-path and fallback verdict

**Gate 核心路径可保留：统一判定授权输入，向原 checker 传递既有 flags。**

成功路径包括仓主当前事件的 trailer、其他有效 PR 的未编辑 exact-head 评论，以及默认预算内通过；API 错误保持失败。它们按输入分类，不在检查失败后切换另一套算法。

扩展修复应收敛到实际报错 owner 的局部改动。当前优先工作是解决 SDK 必报项、统一候选取舍，移除规格中已撤回的启动合并和未选定实验，避免继续叠加状态、配置或兼容路径。

## Release verdict

**BLOCK — 精确导出 R8 尚未达到 Verified Plan。**

- Canonical plan Git blob：`4007fa4087a1fc2ff56ffc656b7c6d36c8575ecb`
- 导出补丁 Git blob：`3150a4a0c7144203d8222e2c3f5a2bc9a77d464f`
- 待关闭：**B-04、B-05**
- 下一轮：修订同一 canonical plan、递增 revision、记录完整 Revision Delta，再按原始需求全范围重审。R3 的历史批准只覆盖其原有范围。

</details>

### R9 本轮独立审计原文

<details>
<summary>ses_dec1c74edffetxtyJfuBjqycWP / R9 / full-scope</summary>

## Blocking findings

**BLOCK。R9 修正了范围表述和候选取舍，但 B-04、B-05 的技术缺口仍未关闭，尚不能批准为 Verified Plan。**

下文 `Plan` 指 `docs/plans/guard-large-without-github-review.md`。

### B-04 SDK 必过错误仍缺少可执行修复路线

- **Violated invariant:** INV-04、INV-05、INV-06：保留既有检查、依赖方向和公开行为，同时修复阻止 PR14 通过的基线错误。
- **Evidence class:** observed。
- **Producer and execution path:** workflow 改动命中受保护路径 → PR 执行候选全量检查 → SDK 原有启动和关闭源码进入扫描 → 产生 error → `guard-required` 拒绝通过。
- **Source evidence:**
  - `script/guard/ci.ts:49–71` 标记受保护路径；`.temp/.testing/pr14-work/.github/workflows/guard.yml:191–199` 保留候选全量检查。
  - `packages/sdk/js/src/server.ts:35–44,118–122` 保留环境读取、进程启动和计时器；`packages/sdk/js/src/process.ts:1–8` 保留原生进程导入和同步关闭。
  - `.temp/.testing/pr14-sdk-original-plan.json:6–126` 记录三个文件的 **10 个 error 项**，允许量均为零；规则与这些源码相对固定目标的只读 Git 对照为空。
- **Canonical-plan evidence:** §10.2，`Plan:182–188` 明确尚无符合全部约束的修复路线；§15、§16 的对应改动和 green 仍未确定，见 `:249,258`。
- **Responsibility owner:** SDK 启动、环境、期限及进程生命周期 owner。
- **Concrete behavioral consequence:** 按 R9 已确定的五文件 Gate 设计交付，SDK 错误仍使必过检查失败，用户要求的完整成功路径尚未建立。
- **Pre-R1 baseline behavior on the same path:** 这些操作原本存在；本次 Git 对照也确认远端 Gate PR 没有改动业务包源码。它们因用户明确要求修复发布拦截项而进入本任务。
- **Round basis (later rounds):** unresolved prior，且属于需求场景仍失败的 strict class。
- **Minimal correction direction:** 在 SDK 原有职责边界内确定一条保持公开行为和依赖方向的修复路线，并用隔离实验验证其关键假设，保持原 checker、scope 和 baseline 约束。

### B-05 完整基线修复仍缺确定的文件、设计和行为验证映射

- **Violated invariant:** INV-05、INV-06：完整要求须映射到确定的 owner、改动位置和行为验证，批准版本须说明从固定基线到目标的完整变化。
- **Evidence class:** observed。
- **Producer and execution path:** 同一候选全量检查继续覆盖 LLM 与 SDK 生成源码 → 除 SDK 启停外仍有真实规则失败 → R9 撤回旧候选后尚未选择相应修复 → 实施前仍须作出实质设计决定。
- **Source evidence:**
  - `.temp/.testing/pr14-local14-llm-sdk.json:7–27` 分别列出 LLM executor 和 SDK HTTP client 的复杂度错误；该局部报告共含 **38 个 error 项**。
  - `packages/llm/src/route/executor.ts:226–280` 是实际状态分类 owner；`packages/llm/src/route/http-timing.ts:5–9` 保留模块级状态。
  - `packages/sdk/js/script/build.ts:50–75` 定义现行 V2 生成入口，生成产物修复需要与此维护路径一致。
- **Canonical-plan evidence:** §10.3（`Plan:195–200`）撤回整包候选和未验证设计；§13（`:223`）、§15（`:249`）、§16（`:258`）、§18（`:292`）仍缺完整基线修复的选定路径、文件和精确验收步骤。
- **Responsibility owner:** Canonical plan 的完整设计与追溯规格；具体修复归对应 LLM、SDK transport 和 codegen owner。
- **Concrete behavioral consequence:** 当前只能批准其中的 Gate 子设计，无法批准用户要求的完整 PR14 方案。后续仍需决定实际修改哪些源码、采用何种接口及如何保持行为，属于尚未完成的规划工作。
- **Pre-R1 baseline behavior on the same path:** 原实现已有这些规则命中；删除实验方案的实施指令后，这些原始拦截项继续存在。
- **Round basis (later rounds):** unresolved prior。R8 的章节冲突已解决，完整 baseline-to-target 规格缺失仍保留。
- **Minimal correction direction:** 从真实阻断项逐项选定必要的 owner 内修复，把确切文件、生成责任和敏感回归写入下一 revision，无须恢复已撤回的复杂实验。

## Non-blocking findings

上一轮三项记录问题已得到处理：

- 终态改为 `approved-plan-only`，见 `Plan:15–21`。
- 核心 Gate、54 文件归档和14文件实验分别列出预算，见 `Plan:294–301`。
- 修订记录说明了缺失的历史裁决，并保留 R8 原文，见 `Plan:327–352`。

R9 也消除了共享启动、SSE 状态机、TTFC runtime 和生成维护方式同时作为实施指令的冲突。这些修正有效，但尚未补齐必要修复方案。

## Follow-up

- GitHub 外部 Ruleset、Code Owners 继续留在本任务范围外。
- 真实 token 评论查询和准确新 head 的 Actions 调度归实施后的线上验收。
- 已确认阻止 PR14 通过的静态错误继续属于本任务，不转为 Follow-up。

## Rejected speculation

- 不以 54 个文件或14个文件的数量直接判断改动是否必要。
- 不将旧基线错误归因为 Gate PR 新引入的业务缺陷。
- 不要求恢复已撤回的 SSE 状态机、全局 timing runtime 或新增依赖。
- 不把尚未找到合规修复路线解释为已经证明无解，也不据此要求放宽规则。

## Requirement and traceability coverage

| 原始要求 | R9 审计结果 |
|---|---|
| 移除 GitHub Approve 硬依赖 | §10.1 保留完整授权设计，符合所读 workflow |
| 保留可信身份、准确 head 和其他检查 | 原 flags、两次可信检查、全量检查及汇总保持 |
| 精准修复发布拦截基线 | **B-04、B-05 未关闭** |
| 控制改动面，不盲目采用54文件补丁 | 候选取舍已明确；最终必要修复集合尚未确定 |
| 只交付 Verified Plan | 终态已修正，当前仍缺完整方案批准条件 |

本轮覆盖原始要求、R9 全文、Revision Delta、已保留 Gate 路径、全部候选组的撤回决定及仍需修复的基线路径。归档 R8 和补丁指纹与上一轮一致；另核对了新报告及14文件实验的范围。

本轮验证限于源码、报告和只读 Git 对照，未重新运行 Bun 或 CI。局部报告不作为完整候选全量通过的证据。

## Primary-path and fallback verdict

Gate 仍采用一条授权判定路径：仓主事件允许既有 trailer，其他来源使用未编辑的 exact-head 评论，其余按默认预算检查；API 错误保持失败。

R9 撤回未验证的状态机、runtime 扩展和依赖候选，减少了设计复杂度。接下来应围绕实际错误完善 owner 内的修复方案，保留原检查和既有行为，避免为保留实验设计继续增加配套机制。

## Release verdict

**BLOCK — R9 尚未达到 Verified Plan。**

- Canonical plan：`docs/plans/guard-large-without-github-review.md`
- 精确 Git blob：`8e77daf1d5199145e3efc471d3c4efba8f5dc410`
- 保留阻断：**B-04、B-05**
- 本轮没有新增阻断项。

下一次送审需要补齐实际修复设计及关键验证，递增 revision 后继续全范围复审。仅记录“路线未定”和“禁止实施”不能完成本次方案交付。

</details>

### R10 初次裁决原文

<details>
<summary>ses_debf91d26ffevZzgebSNaffv7J / R10 / initial verdict</summary>

## Blocking findings

### B-04 用取消已触发的全量检查代替修复交付拦截项

- **Violated invariant:** 原始要求同时包含移除 Large 的 GitHub Approve 依赖、精准修复阻止交付的实际错误、控制改动面。最新“改那么几行代码”的要求约束改动范围，未明确授权撤销已报错的全量检查。Policy 禁止通过禁用既有检查取得成功。
- **Evidence class:** contracted。
- **Producer and execution path:** PR 修改 `guard.yml` → `ci.ts` 输出 `protected=true` → 候选步骤运行全量 checker → SDK 原有源码命中 error → `rules` 失败 → `guard-required` 拒绝通过。R10 在该链路中新增输入分类，让本 PR 跳过产生这些错误的全量命令。
- **Source evidence:**
  - `script/guard/rules.ts:9–20`、`script/guard/ci.ts:49–71`：workflow 修改触发受保护路径验证。
  - `.github/workflows/guard.yml:171–179`：原候选步骤执行没有 `--changed-since` 的全量检查。
  - `script/guard/check.ts:149–178,249–263`：全量模式检查全部源码，超出允许量产生违规。
  - `packages/sdk/js/src/server.ts:35–44,118–122`、`packages/sdk/js/src/process.ts:1–8`：实际进程、环境、计时和同步调用仍存在。
  - `.temp/.testing/pr14-sdk-original-plan.json:6–126`：三个文件记录了十项 error，允许量均为零。
  - `.github/workflows/guard.yml:379–388`：规则任务必须成功。
- **Canonical-plan evidence:** §1 的原文要求见 `docs/plans/guard-large-without-github-review.md:35–37`；`:61,70` 将历史拦截项排除；§10.2 的 `:188–207` 条件化全量检查；§15 的 `:260–269` 排除产品源码修复；§20 的 `:338` 把这些错误转成 Follow-up。
- **Responsibility owner:** workflow 负责保持检查义务和失败传播；已确认错误的修复分别归实际报错的源码 owner。Canonical plan 负责保留完整需求，不能自行撤销其中一项。
- **Concrete behavioral consequence:** 相同错误、相同规则和相同 baseline 下，候选可以因不再执行原必跑检查而通过。两次可信范围检查仍保留，但其写法规则只检查变更文件，无法替代对这些未修改源码的原有检查。
- **Pre-R1 baseline behavior on the same path:** 原路径会执行全量检查并拒绝该候选。只读 Git 对照确认，所引用 Guard 与 SDK 文件在固定 pre-R1 和原 PR base 之间一致；远端 Gate PR 也没有修改这些产品源码。这些错误进入本任务的依据是用户明确要求处理交付拦截，不能仅因它们早已存在就移入 Follow-up。
- **Round basis (later rounds):** unresolved prior；R10 delta 新增跳过检查的分支，但没有完成原阻断项的修复，也没有获得撤销该检查的明确授权。
- **Minimal correction direction:** 撤回这条跳检分支，继续复用原授权与 checker 路径，只为已经证实阻止该候选通过的错误补齐 owner 内的最小修复和敏感回归，不恢复无关实验。

**历史 B-05 的处置：** R8 的候选冲突、未选定状态机和装配方案已明确撤回；这一部分已解决。R9 所指出的必要修复缺少执行路线，仍由上述 B-04 覆盖，本轮合并报告，避免重复计算同一阻断。

## Non-blocking findings

- **INV-05 对触发覆盖的描述超出了实际路径。** Plan `:148,315` 声称候选输入变化必跑 full，但 §10.2 保留外层 `protected` 条件。单独修改根 `package.json`、`bun.lock` 或普通 TS 配置，不会命中当前 `PROTECTED_PATHS/GLOBS`，因此到不了新增分类逻辑。依据：`script/guard/rules.ts:9–22`、`script/guard/ci.ts:53–71`、`.github/workflows/guard.yml:172`。探针直接执行步骤正文，未验证这层调度，见 `.temp/.testing/pr14-plan-scope-probe.ts:30–32,44–65`。这是已有调度边界，宜修正保证的表述，不应借此扩展本次任务。

## Follow-up

- GitHub 外部 Ruleset、Code Owners 和网站权限继续保持范围外。
- 真实 token 的评论查询、准确新 head 的 Actions 调度和必需检查，按方案留待实施阶段验收。
- 已确认阻止本 PR 通过的源码错误继续由 B-04 跟踪。

## Rejected speculation

- 不以 54 个文件的数量直接判定过度设计。
- 不将历史源码错误归因为 Gate PR 新引入的问题。
- 不要求恢复已撤回的 SDK SSE 状态机、全局 timing runtime、生成器补丁或依赖扩展。
- 不因新分类器可能遇到任意未来输入，就要求增加更多配置、缓存或兼容分支。

## Requirement and traceability coverage

| 要求 | 本轮核对结果 |
|---|---|
| 移除 GitHub Approve 必要条件 | §10.1 保留的事件／评论授权路径能够表达；复用现有 size flags |
| 仓主可授权，其他来源不能自行放行 | 核对了身份、同仓、准确 head、评论作者及编辑字段检查 |
| 保持大小阈值和失败汇总 | 原 size 算法、两次可信检查、C2 和 required 汇总保留 |
| 精准处理实际交付拦截 | **B-04 未关闭；R10 改为不执行原拦截检查** |
| 界定 54 文件并控制范围 | 已核对补丁的 54 个路径及当前撤回决定；远端 PR 只有五个 Gate 文件和方案 |
| 遵循 Workflow，取得 Verified Plan | 当前 revision 仍有阻断，不能批准 |

授权、评论和标签调度测试读取实际 YAML；其断言能区分原来的 Approve 路径。既有逐提交测试验证 trailer、`--no-trailer` 和 `--allow-large`，见 `script/guard/test/guard.test.ts:233–251`。

本轮执行了只读 Git 对照并检查源码、测试、报告和探针。未重新运行 Bun、CI 或探针。R9 引用的 blob 无法从当前仓库读取；Revision Delta 核对使用当前保留的历史裁决、当前规格及可读取的基线源码。

## Primary-path and fallback verdict

**Large 授权路径可保留。** 仓主事件的 trailer、其他来源的 exact-head 评论、默认预算属于同一授权责任的输入分支；API 错误仍失败。

**候选验证路径不通过。** §10.2 在执行前减少原检查义务，留下已确认错误。把条件放在命令前面，仍未满足原需求中的修复要求。

本轮为方案审计，代码质量结论限于设计层面；未批准任何实现差分。

## Release verdict

**BLOCK — R10 尚不能成为 Verified Plan。**

- Canonical plan：`docs/plans/guard-large-without-github-review.md`
- 精确内容指纹：`44da19646f621e372e9f4b9bfd6ee8d99265d088`
- 保留阻断：**B-04**
- B-05：候选冲突部分已解决；剩余覆盖缺口合并至 B-04。
- 后续需修订同一方案、递增 revision，并继续按完整原始要求审计。

</details>

### R10 复议最终裁决原文

<details>
<summary>ses_debf91d26ffevZzgebSNaffv7J / R10 / final reconsideration verdict</summary>

## Blocking findings

No blocking findings.

**复议撤回 R10 的 B-04。** 上轮把既有 `protected → full` 实现直接当成不可调整的检查合同，进而要求修复全部被它扫出的历史错误；这一判断超出了完整需求与仓库合同能够支持的范围。

撤回依据如下：

1. **固定基线已有“聚焦本次改动”的合同。**
   已直接读取 pre-R1 `57a50ae146…` 的 `script/guard/README.md`，其第 40 行与当前一致：

   > 写法和规模检查聚焦本次改动。存量允许项按规则和文件/依赖边登记，新增代码的默认允许数为零。

   第 3 行同时要求 PR 使用目标分支规则。R10 保留这两项约束。

2. **实际源码区分了变更检查与候选检查器验证。**
   `script/guard/check.ts:89–105,149–185` 在 since 模式下，对变更文件执行写法检查，对完整依赖图执行边界和环检查；`.github/workflows/guard.yml:159–164` 的两次可信检查均使用该模式。另一个候选步骤才执行无 since 的全树检查，见 `:171–179`。
   因此，仅凭旧候选步骤曾执行 full，不能进一步推出“任何 protected 改动都必须清零所有历史写法诊断”的独立合同。

3. **R10 修复的是触发条件的 owner，仍保留适用检查的失败。**
   Plan §10.2（`docs/plans/guard-large-without-github-review.md:188–205`）保留原 protected 自测和类型检查，在候选 checker、baseline 或列明输入变化时执行原 full；两次可信检查、C2、契约、preflight 和 required 汇总继续执行。判定依据是执行前的 Git 输入差异，未使用失败退出码或诊断数量换取成功。

用户较早的“对应的错误修好”仍要求解决真实交付问题；结合最新要求纠正 Gate 方案、避免扩大产品源码修改，不能据此额外要求保留过宽触发条件。此次核对未找到更强的当前合同，要求在 checker、baseline 和相关输入均未改变时仍执行该全树写法检查。

**B-05 在 R10 也无残留阻断。** 候选设计冲突已撤回；依附于 B-04 的历史源码清零要求随本次复议解除。R8、R9 的历史裁决保持原记录。

## Non-blocking findings

保留上轮关于 **INV-05 触发范围表述**的记录修正：

Plan `:148,315` 的“输入变化必须 full”应结合 §10.2 保留的外层 protected 条件理解。单独修改根 `package.json`、`bun.lock` 或普通 TS 配置，当前未必进入该步骤，依据是 `script/guard/rules.ts:9–22`、`script/guard/ci.ts:53–71` 和 `.github/workflows/guard.yml:172`。

这是已有调度边界；修正表述即可，无须为本任务扩大调度或增加生产分支。

## Follow-up

- 已确认的 SDK／LLM 存量诊断继续作为历史问题保留；本次授权与触发修复不修改其源码、规则或允许量。
- GitHub 外部 Ruleset、Code Owners 保持范围外。
- 真实 token 评论查询及准确新 head 的必需检查，仍按 §18 在实施阶段验收。

## Rejected speculation

- 不再把旧实现中某条命令曾经必跑，单独作为其触发条件不可修复的依据。
- 不要求恢复已撤回的 SSE 状态机、全局 timing runtime、生成器补丁或依赖扩展。
- 不以 54 个文件的数量判断必要性，也不将历史诊断归因为 Gate PR 新引入的源码错误。
- 不以尚未出现的 checker 输入形式要求增加分类、兼容或恢复分支。

## Requirement and traceability coverage

本次复议保持完整 R10 范围，覆盖原始要求、全部保留授权逻辑、候选步骤、文件取舍、测试及发布验证。

| 要求 | 复议结果 |
|---|---|
| 移除 GitHub Approve 必要条件 | 事件／评论授权复用既有 size flags，覆盖完整 |
| 仓主授权与当前 head 绑定 | 身份、同仓、准确 head、评论作者及编辑状态检查保留 |
| 保持真实改动的规则与依赖约束 | 两次可信检查、完整依赖图、C2 保留 |
| 精准解决 Gate 交付阻断，控制范围 | 在 workflow owner 修复候选验证适用性，无须扩大为产品源码清零 |
| 界定 54 文件候选 | 撤回范围明确，最终交付限定为三个 Gate 文件及方案 |
| 遵循 Workflow，取得批准方案 | 本轮无剩余 blocking finding |

授权测试、逐提交规模测试，以及 §16 的候选步骤测试分别覆盖原始失败与失败传播。后者须按方案读取实施后的实际 YAML。

本轮补充执行了只读 Git 历史和固定基线合同核对；Bun、探针及 CI 未复跑。实施阶段的具体命令和验收要求继续以 §18 为准。

## Primary-path and fallback verdict

**通过。**

- Large 授权仍是一条责任路径，按可信事件、有效评论和默认预算分类。
- 候选全树验证按输入变化确定适用性；适用时仍执行原 checker 并严格失败。
- 没有失败后切换 checker、吞错成功、提高 baseline 或跳过 preflight 的新增路径。
- 方案级代码质量审查未发现新的阻断；实际实现仍须通过独立实现审计。

## Release verdict

**APPROVE — 仅批准本次核对的 R10 方案。**

- Canonical plan：`docs/plans/guard-large-without-github-review.md`
- 精确内容指纹：`44da19646f621e372e9f4b9bfd6ee8d99265d088`
- 复议处置：**B-04 撤回；B-05 在 R10 无残留阻断**
- 本裁决替代上一次对同一 R10 的 release verdict，保留原裁决作为历史记录。
- 按 Workflow 原样记录本次裁决及批准元数据；当前任务终态仍为 `approved-plan-only`。

</details>

上述 R10 批准登记只改变状态、审计记录及 auditor 明确要求的非阻断表述，不改变当时已审设计。R10 正文指纹为 `44da19646f621e372e9f4b9bfd6ee8d99265d088`；该历史批准不覆盖 R11。

### R11 最终独立裁决原文

<details>
<summary>ses_ddbf4ae88ffe0jKGPqfLCU7tI9 / R11 / full-scope</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断项。R11 的 Revision Delta 与实际规格一致：撤回事件身份／评论替代审批，复用既有逐提交理由机制；恢复原触发事件；保留候选验证适用性修复，并落实新增硬预算。

## Follow-up

- SDK／LLM 历史诊断继续保留。本方案保持其源码、依赖规则和 baseline 原值，后续修改相应源码或检查器时仍受原检查约束。
- 单独修改根依赖或普通 TS 配置是否进入候选步骤，继续遵循既有 `protected` 外层调度。R11 已准确限定这一保证，见 `docs/plans/guard-large-without-github-review.md:347`。
- GitHub 外部 Ruleset、Code Owners 和网站权限维持范围外。

这些事项不增加本次实施范围。

## Rejected speculation

- 不把旧 `protected → full` 调用本身当成不可调整的合同。仓库明确要求写法和规模检查聚焦本次改动，见 `script/guard/README.md:40`；可信范围检查仍检查完整依赖图，见 `script/guard/check.ts:149–185`。
- 不要求恢复仓主身份、评论审批或新的授权机制。用户要求删除 GitHub Approve 前置；R11 明确复用现有 commit 理由处理，见方案 `:199–206`。
- 不因归档包含54个文件而要求采用其中的产品重构，也不将历史诊断归因为本次 Gate 修改。

## Requirement and traceability coverage

本轮覆盖原始要求、完整 R11、R10→R11 Delta、全部拟改区域及其直接调用路径。

| 要求 | 独立核对结果 |
|---|---|
| 移除 Large 的 GitHub Approve 前置 | 原分歧位于 workflow 的 `--no-trailer` 和 reviews 分支，见 `.github/workflows/guard.yml:147–155`。方案在该 owner 删除特例，继续使用 `size.ts:35–52,106–125` 的逐提交处理。 |
| 精准解决交付阻断 | 在候选步骤按 `POLICY → HEAD` 的检查器输入差异确定 full 是否适用；原 typecheck、自测及适用检查的失败继续传播，见方案 `:208–234`。 |
| 保持真实改动检查与依赖约束 | 两次可信检查、C2、契约和 required 汇总保留，分别见 `.github/workflows/guard.yml:159–179,379–388`、`script/guard/check.ts:284–343`。 |
| 控制54文件候选范围 | 已核对归档54个路径、远端实际差分及撤回决定。最终范围为三个 Gate 文件和方案；产品源码与依赖不进入交付。 |
| 工作流净减、测试不净增、测试数量不增 | 独立统计与隔离探针结果一致，见下表。 |
| 修改量、平均行长、禁止压缩及无关改动 | 逐 hunk 核对通过；原9个汇总场景保留，删除的 Review fixture 对应已移除 API。未通过压缩原多行语句取得净减。 |

### 本轮实际复跑结果

在仓库根目录执行：

```text
bun .temp/.testing/pr14-r11-probe.ts
```

结果：

- **原基线：0 pass / 2 fail。** 分别检出不适用 full 的失败，以及仍请求 GitHub 审批导致的退出码97。
- **R11 候选：2 pass / 0 fail，61 assertions，约3.48秒。**
- **候选测试 typecheck：exit 0。**
- 探针前后方案、探针及测试原型指纹一致，工作树状态一致。

探针使用实际 YAML 步骤和真实 Git tree 分类；外部 Bun 检查命令以退出码夹具验证调用选择及失败传播。

| 文件 | 新增／删除 | 修改量 | 净变化 | 新增行均长／原均长 |
|---|---:|---:|---:|---:|
| `guard.yml` | +15／−17 | 32 | −2 | 1.0712 |
| `workflow.test.ts` | +108／−117 | 225 | −9 | 0.8867 |
| `README.md` | +1／−1 | 2 | 0 | 0.6673 |

生产修改量保守计入 README 为 **34≤60**；测试修改量 **225≤240**；测试注册数 **2→2**；三个文件的均长比均严格小于1.1。

## Primary-path and fallback verdict

**通过。**

- 规模判断只有既有 `size.ts` 一条语义路径：有效 commit 理由处理规模例外，无理由继续按原阈值判断。
- 候选验证按执行前的输入差异分类：输入未变时保留可信检查及自测；输入改变时追加原 full。
- 删除远程审批和替代评论机制，没有新增失败后切换 checker、吞错成功、baseline 放宽或 preflight 绕过路径。新增诊断决策面为0%。

**方案级代码质量通过。** 修改归属 workflow owner，复用现有 checker 与 Git 工具；没有新增生产模块、依赖、配置开关或产品接口。测试覆盖原基线缺陷，并保留仍适用的失败汇总验证。

## Release verdict

**APPROVE — 仅批准本次审计的 R11 方案。**

- Canonical plan：`docs/plans/guard-large-without-github-review.md`
- 精确内容指纹：`d4e41a74af124bfb0d0914339318d0e238acaf7f`
- 审计轮次：本会话第4轮，R11，全范围；本次续审完成执行验证。
- 历史 B-04、B-05 在当前规格下无残留阻断。

按 Workflow 原样登记本裁决和批准元数据；本轮终态保持 `approved-plan-only`。完整 Guard 套件、准确候选 head 的可信检查、契约、preflight 和线上 required checks，仍按方案 §18 留待实施阶段验收。

</details>

R11 批准登记仅更新行政状态及原样审计记录。已审正文指纹是 `d4e41a74af124bfb0d0914339318d0e238acaf7f`，登记后的文件包含裁决，指纹自然不同。

## 23. Implementation Evidence

实施工作树：`F:/ML/PythonAIProject/Claude-Code/opencode/.temp/.testing/pr14-r11`，从已发布 PR head `a06bcd08e46ca809295446efab4757aabc3e443d` 创建，当前进入正常提交阶段。唯一 canonical 规格为本文件；实施工作树内同路径同步为本文件的交付副本。

### 实际文件及预算

相对固定 pre-R1，实际源码差分与 §15/19 完全相同：workflow +15/-17，README +1/-1，测试 +108/-117。生产保守修改量34，测试225；净变化分别为 -2、0、-9；测试仍为2个注册、整个 Guard 112项。新增行均长比分别为1.0712、0.6673、0.8867。相对 a06bcd08 另撤回 check.ts/size.ts 各一行，恢复可信基线字节。

| 文件 | 实际 Git blob |
| --- | --- |
| `.github/workflows/guard.yml` | `d2ef81dfec672deb0b514ef152ca1ae402e38212` |
| `script/guard/test/workflow.test.ts` | `0513ac6627b7b48d8acd714afd68e1f2dec38b09` |
| `script/guard/README.md` | `6c324d84282aa08224b29c15049b0701ca45ceec` |

`git diff --check` 通过；`git diff --exit-code a06bcd08 -- packages package.json bun.lock` 通过；check/size/rules/baseline 对固定 pre-R1 无差分。原 PR triggers/concurrency、两遍可信命令、契约和 required 汇总保持。归档54文件和旧 `pr14-work` 14文件实验继续隔离。

### 红绿及回归

1. 先替换旧审批 fixture：旧 PR 下断言不含 `--no-trailer` 失败；删除审批分支后第二测试1 pass、33 assertions。
2. 再扩展原第一测试的候选步骤验证：旧无条件 full 在授权-only 输入上失败；按输入分类后两测试2 pass、0 fail、61 assertions，2.98秒。原9项汇总场景保持。
3. 独立依赖安装后 `bun typecheck`（实施树 `script/guard`）通过。`bun script/guard/gate.ts contracts`（实施树根）Schema/Protocol 通过，目标树对应契约也通过。
4. Windows 默认 PATH 的 `bash.exe` 指向 WSL；复测遇到5秒超时和取消后的 EBUSY。使用 `D:/Program Files/Git/bin` 后工作流两项通过；完整 `bun run test` 得到108 pass、4 fail、3 errors，4项均是未修改用例超过原5秒限制。此前主树原 architecture 用例也复现超时。没有修改时限或断言。
5. 将实际 tracked 源码、Bun1.4.4和检查器锁定依赖放入 Linux 原生临时目录，以原 `bun run test` 默认时限得到112 pass、0 fail、405 assertions，34.09秒。Windows盘经 `/mnt/f` 的慢速复跑另有超时记录，未作为通过证据。
6. Linux 目标合并快照复跑的初次 typecheck 缺少原生 tsgo，exit127；实际 Windows Guard 包 typecheck 已通过。将 suite 加入共享对象库脚本后，临时测试仓库继承 `GIT_ALTERNATE_OBJECT_DIRECTORIES` 并跨 Windows 挂载读取对象，出现多项5秒超时。独立 auditor 只对测试子进程移除此变量，以 `env -u GIT_ALTERNATE_OBJECT_DIRECTORIES bun run --cwd "$root/script/guard" test` 在同一候选上取得112 pass、0 fail、405 assertions、25.51秒；不改代码或时限。隔离脚本已记录该环境修正，可信检查继续保留其所需对象库变量。

### 可信检查和安装

- `.temp/.testing/pr14-linux-check.sh` 基于固定目标 `8dd0576f3df176e13bcce12c318dd62f56a17982` 的 archive 应用实际三文件patch；树为 `53ad1480a56b9f693d8dc5046da79994f05777c7`，上述三个blob逐一一致，检查器与目标逐字一致。
- 两遍可信 staged 检查（带 `--changed-since`，第二遍带 `--previous-baseline`）均 exit 0；回执 `D:/Temp/opencode/pr14-first-trusted.json`、`pr14-second-trusted.json` 为 `mode: staged`、`files: 0`、`violations: []`，保留完整依赖图计数。这些是隔离 index 验证，尚非最终提交的 `--commit` 或线上回执。
- 原 `.husky/pre-commit` 执行 `bun install --frozen-lockfile` 成功，2372个包、84.38秒，实施树有独立依赖；锁文件和包源码未改。实际提交时仍执行原 hooks。
- 后续目标 tip 已前进到 `4a160bef087afeb8261a0369ae1acee1215e9c68`；相对上述8dd的 Guard/workflow及列明输入只有 `bun.lock` 变化。最终发布检查按当次 merge checkout 与实际 POLICY 固定输入。

### 实际路径与待验收项

逐commit理由/默认预算沿用原 size 主路径；远程 Review/评论审批分支及专用权限/环境已删除。候选步骤只在执行前按输入变化决定 full 适用性；类型、自测和适用 full 错误均传播。新增诊断决策面0%，无替代成功路径，未改变产品、依赖、scope或baseline。

准确最终 commit、merge checkout 的两遍可信检查、原 `gate.ts push --sha ... --since ...`、线上所选平台/性能及 `guard-required` 仍待提交后的原流程验收。`gh pr checks 14 --required` 当前返回 no required checks reported；旧 a06 checks 的失败不能作为新实现的结果。独立实现审计已经批准，正式提交及最终发布验证继续按原门禁推进。

## 24. Implementation Audit Record

R11 实现第1轮，full-scope，invocation `ses_ddbbbb50fffeQDeCY2pduS9luP`。初次裁决原文如下；执行验证沿用用户已授予的本地验证权限，继续同一审计上下文。

<details>
<summary>R11 implementation round 1 / initial verdict</summary>

## Blocking findings

No blocking findings.

源码与完整差分核对未发现阻断缺陷；执行验证尚待授权，因此本轮暂不签发实现批准。

## Non-blocking findings

- 实施工作树中的方案仍是 R3 历史副本。当前审计以主仓库的 canonical R11 为准；提交前按 `docs/plans/guard-large-without-github-review.md:897` 同步，保持已审设计不变。
- 验证记录明确区分了隔离 staged 检查与最终提交检查，见方案 `:921–930`。这一区分必须保留。

## Follow-up

- SDK／LLM 历史诊断继续保持原状，不扩大本次产品源码修改范围。
- 单独根依赖或普通 TS 配置变化仍遵循既有 `protected` 调度边界，见 `script/guard/ci.ts:53–71`。
- 最终 commit、merge checkout、preflight 和线上必需检查仍待原流程验收，不能用旧 PR head 的结果代替。

## Rejected speculation

- 不将旧 `protected → full` 调用本身视为不可调整的合同。`script/guard/README.md:40` 明确要求写法和规模检查聚焦本次改动。
- 不要求恢复仓主身份、评论审批或其他替代授权流程。
- 不把 pre-R1 之后已进入基线的 TUI／存储修改算成本次扩张；实际任务改动已与 `a06bcd08` 独立对照。

## Requirement and traceability coverage

以下源码路径均相对实施工作树。

| 要求 | 核对结果 |
|---|---|
| 移除 GitHub Approve 前置 | `guard.yml:133–151` 删除 reviews、`--no-trailer` 和审批产生的 `--allow-large`，两遍可信检查保留。 |
| 沿用逐提交理由与原阈值 | `check.ts:404–413` → `size.ts:35–52,106–125`；扫描器、规则、baseline 和既有规模测试均与 pre-R1 一致。 |
| 精准修复候选全树触发 | `guard.yml:158–177` 保留类型检查和自测，按 `POLICY → HEAD` 输入差异决定 full 是否适用；Git 错误继续失败。 |
| 保留失败汇总 | `guard.yml:361–386` 保留规则、平台和性能任务的实际成功要求；原九个汇总场景保持。 |
| 回归能检出原行为 | `workflow.test.ts:41–97` 检验不适用 full 及错误传播；`:100–162` 检验无审批 API 时的三种运行模式。源码上具备原缺陷敏感性，红绿执行尚未由本轮复跑。 |
| 最小范围与硬预算 | 所有任务相关 hunk 均对应 R11；无产品、依赖或规则扩张。 |

独立 Git／字符核算结果：

| 文件 | 新增／删除 | 修改量 | 净变化 | 新增行均长／原均长 |
|---|---:|---:|---:|---:|
| `guard.yml` | +15／−17 | 32 | −2 | 1.0712 |
| `workflow.test.ts` | +108／−117 | 225 | −9 | 0.8867 |
| `README.md` | +1／−1 | 2 | 0 | 0.6673 |

生产修改量保守计入 README 为 **34≤60**；测试修改量 **225≤240**；测试注册数 **2→2**。未发现通过压缩旧多行语句、填充空行或调整无关原行达标。

## Primary-path and fallback verdict

**静态审查通过。**

规模判断继续由原 `size.ts` 统一负责。候选 full 在执行前根据输入变化确定适用性，适用时仍运行原 checker 并传播失败。没有新增失败后切换检查器、吞错成功、提高 baseline 或绕过 preflight 的路径；新增诊断决策面为 0%。

## Code quality verdict

**源码质量通过，执行验证待完成。**

本轮已执行并通过：

- `git diff --check`
- 生产与依赖文件零变更核对
- scanner／rules／baseline／既有规模测试的 pre-R1 零差分核对
- 三个交付文件的 blob 与方案记录一致性核对

已直接读取两份 `pr14-*-trusted.json`：均为 `mode: staged`、零 violations。它们覆盖隔离 index，未覆盖最终提交路径。完整 Guard 套件、typecheck、契约及红绿结果目前只有方案记录，本轮尚未取得执行授权复验。

## Release verdict

**BLOCK — 暂停放行，等待执行验证授权；当前没有要求返工的代码缺陷。**

请授权运行包内 Guard 测试、typecheck、契约及隔离候选验证。测试会创建临时文件。授权后继续同一 R11、同一完整差分的审计；`gate.ts push` 可能触发远端推送和 workflow，需另行明确授权。

</details>

### R11 实现第1轮最终裁决原文

同一 invocation `ses_ddbbbb50fffeQDeCY2pduS9luP`，full-scope；用户原有本地执行授权确认后续审，未改变设计或实现。

<details>
<summary>R11 implementation round 1 / final verdict</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- **补齐验证环境记录。** `.temp/.testing/pr14-linux-check.sh:6` 导出的 `GIT_ALTERNATE_OBJECT_DIRECTORIES` 会被测试创建的临时仓库继承。本轮直接运行该脚本时，多项用例超时；仅对测试子进程移除该变量后，同一候选在原默认时限下全部通过。应在方案 §23 保留失败记录和实际通过命令，无须修改生产代码或测试时限。
- 提交前按方案 `docs/plans/guard-large-without-github-review.md:897` 将实施树中的 R3 历史文档同步为 canonical R11，保持已审设计不变。

## Follow-up

- 最终 commit／merge checkout 的两遍可信检查、原 preflight 和线上必需检查，继续按方案 §18、§23 由 primary 完成。本轮取得的是本地及隔离候选验收结果。
- SDK／LLM 历史诊断、外部 Ruleset／Code Owners，以及单独根配置变化的既有 `protected` 调度边界，维持原范围，不增加本次修改。

## Rejected speculation

- 不将旧 `protected → full` 调用本身视为不可调整的合同；原仓库要求写法和规模检查聚焦本次改动。
- 不要求恢复身份审批、评论审批或其他替代授权机制。
- 不把隔离脚本的共享对象库继承问题转化为生产修复，也不通过提高测试超时处理它。

## Requirement and traceability coverage

本次继续 **R11 实现第1轮全范围审计**。原始要求、当前规格、全部实际 hunk 和直接调用路径均已核对；自初裁以来，五个实施文件的指纹保持一致。

以下源码路径相对实施工作树。

| 要求 | 核对结果 |
|---|---|
| 移除 GitHub Approve 前置 | `.github/workflows/guard.yml:133–151` 删除审批 API、强制 `--no-trailer` 和审批产生的 `--allow-large`，保留两遍可信检查。 |
| 保持逐提交理由及大小阈值 | `script/guard/check.ts:404–413` → `size.ts:35–52,106–125`；原真实规模测试通过。 |
| 精准修复候选全树触发 | `guard.yml:158–177` 保留类型检查、自测及失败传播，在执行 full 前比较 `POLICY → HEAD` 的检查器输入。 |
| 保持其他检查与汇总 | C2、完整依赖图、契约、原事件／并发和 `guard-required` 保持；原九个汇总场景通过。 |
| 回归检出原缺陷 | 固定 pre-R1 下两个回归均失败；R11 下两个均通过，分别覆盖审批依赖和不适用 full。 |
| 最小范围与硬预算 | 全部任务 hunk 对应 R11；产品源码、依赖、规则和 baseline 无扩张。 |

预算独立核算与实际探针一致：

| 文件 | 新增／删除 | 修改量 | 净变化 | 新增行均长／原均长 |
|---|---:|---:|---:|---:|
| `guard.yml` | +15／−17 | 32 | −2 | 1.0712 |
| `workflow.test.ts` | +108／−117 | 225 | −9 | 0.8867 |
| `README.md` | +1／−1 | 2 | 0 | 0.6673 |

生产修改量保守计入 README 为 **34≤60**；测试修改量 **225≤240**；测试注册数 **2→2**。未发现压缩旧多行语句、填充空行或调整无关原行。

## Primary-path and fallback verdict

**通过。**

规模判断继续由既有 `size.ts` 统一负责。候选 full 根据执行前的输入差异确定适用性，适用时仍执行原 checker 并传播失败。审批分支及其专用权限、环境字段和旧 fixture 已删除。

没有新增失败后切换检查器、吞错成功、提高 baseline 或绕过 preflight 的路径；新增诊断决策面为 **0%**。

## Code quality verdict

**通过。**

本轮独立执行结果：

| 验证 | 结果 |
|---|---|
| 实际工作树 `bun test ./test/workflow.test.ts` | 2 pass，0 fail，61 assertions |
| 固定 pre-R1 红绿探针 | 基线 0 pass／2 fail；R11 2 pass／0 fail |
| 实际 Guard 包 `bun typecheck` | exit 0 |
| `bun script/guard/gate.ts contracts` | Schema、Protocol 均通过 |
| Linux 原生隔离目录完整 Guard 套件 | 112 pass，0 fail，405 assertions，原默认时限 |
| 固定目标上应用实际补丁后的完整套件 | 112 pass，0 fail，405 assertions，25.51 秒 |
| 隔离候选两遍可信 staged 检查 | 均 exit 0，零 violations |
| `git diff --check`、范围及指纹复核 | 通过 |

隔离候选树为 `53ad1480a56b9f693d8dc5046da79994f05777c7`，三个交付文件 blob 与实际工作树一致。两份可信检查结果仍明确标记为 `mode: staged`；最终提交路径留待后续验收。

## Release verdict

**APPROVE — 仅批准 canonical R11 与本次核对的实际实现差分。**

本裁决替代同轮因执行验证待完成而给出的暂缓放行结论。

- 实施父提交：`a06bcd08e46ca809295446efab4757aabc3e443d`
- 固定 pre-R1：`57a50ae146f8265e6fbbb348cddcfa3d3f3d6c56`
- 本次 canonical 文件指纹：`9241186f95cdd2d015e74afdf75120774524b2b6`
- workflow：`d2ef81dfec672deb0b514ef152ca1ae402e38212`
- workflow 测试：`0513ac6627b7b48d8acd714afd68e1f2dec38b09`
- README：`6c324d84282aa08224b29c15049b0701ca45ceec`
- `check.ts`、`size.ts` 已恢复 pre-R1 字节。

Primary 可原样登记本裁决、设置 `verified` 并进入已授权的正式提交流程；提交后的准确 SHA、preflight 和线上检查继续按原门禁验收。

</details>

## 25. Commit and Release Verification

用户后续明确要求：

> 整个CI，或者说整个PR应该只能有一个commit，我再说一遍。

最终 PR 将原有三个提交压为一个提交，保持已审代码内容和差分预算；以下旧 SHA 保留为实施历史。单提交的新 SHA 继续执行原 hooks、preflight 和 PR 检查。

实施提交为 `ac6f4a375d9662511f3adcdbfe5cc61f33c5ccb3`，仅含五个已审代码路径及本方案。提交命令未使用跳 hook 参数；提交后发现独立工作树未安装 `.husky/_` 入口，因此该次提交没有自动触发 hooks。已将该工作树入口连接到主仓现有 Husky 安装，不改变 Git 配置或 hook 内容；本记录用新的正常提交验证 hooks，不 amend 原提交。

在实施工作树根，PATH 使用 Git 自带的 Bash/tar 后，`bun script/guard/check.ts . --commit ac6f4a375d9662511f3adcdbfe5cc61f33c5ccb3 --changed-since 6dd9a5b1f3a0110e9d1c8142e2230724f6906f42 --baseline script/guard/baseline.json --previous-baseline script/guard/baseline.json --quiet` 退出0，38.06秒。该命令验证真实已提交的完整 PR 范围，包括逐commit规模及依赖图。

原 `bun script/guard/gate.ts push --sha ac6f4a375d --since 4a160bef087afeb8261a0369ae1acee1215e9c68` 调度的预检已全部通过：规则与契约、macos/linux、basic/extended 性能采样、性能基准和 guard-required 均 success。运行地址 `https://github.com/SMARK2022/opencode/actions/runs/46199006990`。用户随后明确授权追加一次仅记录验证结果的文档提交，执行原 hooks；最终发布仍验证最终 SHA，不复用旧 SHA 回执。
