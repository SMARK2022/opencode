# Canonical Implementation Plan: V1 会话续接和提示缓存前缀

> Status: verified
>
> Revision: R12
>
> Approved revision: R12
>
> Audit mode: full-scope
>
> Requirement source: 2026-12-29 用户原始需求、简化要求、硬性上限与 verified-implementation-and-commit 合同，原文见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-30

固定基线 `ddd8119055ef81daac20293e71019b7ac75c8e46`（`dev1-smark`）。本文件是这一组需求的唯一方案。文件清单见 §15，验证见 §18。

**结论：** 达到 85% 后保留原消息位置；切到别的模型只切换可见内容。Persistent 退出只追加一句话；摘要保持用户的实际模型和档位，包含 Persistent，并复用工作请求的首档冻结。自动续接从上一次有效用户输入取得同一组模型、档位和附加指令。项目规则沿用 Skills 的目录实例生命周期。

## 1. Verbatim Requirement

> 批零这个可以参与修改方案，就是不要改历史，如果退就是 persist 的，这个指令按理来讲就是发出去的那个时候它会附加。那不发用户直接只是在切切切切切，那按理来讲它不会发出这个 system 那个 reminder 或者说一个这种消息，然后如果切到 persistent 然后发出去了，然后又退出来又发了一条，那按理来讲应该是再发一条结束退出的消息就 OK 了。格式还有这个 prompt 的风格和之前类似，就是不要让这个 prompt 的意思显示成什么就又要降低质量什么的，然后同时也不需要过长，按照我的理解就一句话。p0的第二个丢失了这个 system 的，你说那个 input 巴拉巴拉的那个东西，那个那按照这样的逻辑，那就也留存就 ok 了。那 goal 的自动续报丢失 system 的话，也是类似的逻辑吧，按照我的理解它应该和自动压缩那个应该一致对吧，但是我很奇怪一点，按照我的理解 goal 它不应该参与到 system 的组装。Goal 本身它的业务应该和 system 层隔离，不应该说 a 管 bb 也管 a，这是错误的逻辑，应该是 goal 只是负责去。触发一次这个重启，这个 system 就是 agent loop 的一个启动以及附加一条消息就这么简单，然后普通档位这一块的话，按照我的理解，它应该是复用上一个模型，复用上一个档位。就是上一条用户消息的 Agents 的动态重读这一块是有问题的，我认为 agents 应该是类似于 Skills 列表啊等等的。那种呃不能动态重读，而是说那它可以动态，但是按照我的理解，它是 session，它是随着 session。进行加载的，就是它是绘画级别的啊，当然不是绘画级持久，而是说一次 daemn 运行启动，它会自动缓存，它的缓存周期是伴随着。Daemon 和 Session 的生命周期就是比如用户关掉 Daemon 再启动一次，它生命周期又这，这就是它的生命周期就刷新了，所以 Agents 也刷新了。或者说在对应的这个压缩压完之后，他要想刷新也可以刷，但是我我不知道这个 skills 那一块是如何处理的，如果 skills 那一块是完全按照 daemon 的这个生命周期，那我们也可以这样做。大不了用户就直接再结束掉，重新开启一下，你不要做很多套逻辑，请你按照 Pony 原则 这是这几条，那 agents.md 的重读这一块哦，说错了。嗯，那个游标的那一块就是85%那一块，我记得我之前你可以看到，应该仓库里面有一个文档。或者说 Devsmark 是一个文档，我们当时的逻辑就是85%，这个游标呢，就是根据模型的这个。就是他当前估算假设说已经达到了85%，OK，我们就在这个消息的这里面，我去触发附加一条消息。但当时的时候是 compaction 的时候，这个消息就不可见了，那现在呢是这样的。那现在的话呢，就是我觉得这个85%，因为既然要保证这个缓存。那我觉得就可能说是。85%的这个消息呢，嗯，你看是否要去持久化留存到我们的这个 session 历史中，也就是直接作为一条用户消息或者怎么样？就有点类似于 persistent 的那种，你可以看一下 persistent 有没有持久化留存到这个数据库里面，如果持久化了的话，那我们可能85%也要持久化一下，但是这个85%的这个。嗯，提示可能要改一下，就是嗯，提醒上快满了，然后怎么怎么样适当剪辑，但是也也不能让它这个影响我们最终的压缩的一个留存度啊等等一些东西。就反正你看一下吧，然后再你看一下一定要修改哪些文，针对于如上这几条都要修改哪些，那就是都要修改，按照抛泥退的原则都要修改哪几个文件。然后整体的生命业务周期不要过度耦合，不要过度耦合，不要过度耦合。包括这个85%如何实现，因为85%我们当时的逻辑思想就是比如说呃最开始第一个使用6.3astraok，那到85%的时候它就会触发一次，那切换模型了，那可能这个比例又变了，比例它如果没有到85%OK，那那我们就换。换掉或者怎么样，就是把这个关掉或者怎么样，然后如果要换回来的话，我我们我我记得是有一个缓存吧，或者什么机制。这就不能说我切 a，再切回来 b，然后 b 的这个游标又变位置了

用户追加约束与当前 GOAL（原文）：

> OK，请问我们目前是有几个内容需要去参与填的修改，也就是一共有几个fix，然后以及每个fix要改几，大概几个生产文件，以及最终一共要改多少个生产文件，多少个测试文件，以及大概生产文件修改的行数是多少？测试修改行数大概多少？请你按照ponytail的原则。然后同时不合适的过一些旧的内容，请你按照我的理解是直接移除掉的，或者直接被替换掉的，你不能说让它存在两套逻辑，然后又怎么样，又怎么样。同时当前逻辑用户已经说的很清楚了，你不要在这地方给我去添加A添加B添加C添加D，不要给我添加过多的Gate，或者说一些判断逻辑，用户已经说的很清晰了。
>
> OK，既然如此的话，我们现在限定需要将5个fix，也就是6个行为问题都进行修正。同时最终的修改生产文件上限为6个，修改行数上限为240行，不得添加任何用户没有要求的if else判断逻辑，或者限定或者说过滤筛选等等逻辑。同时测试代码修改的文件上限为3个，180行。我再说一遍，不得添加任何用户没有要求的任何筛选过滤等等任何逻辑，不得添加。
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
> - 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞连续两个 eligible GOAL turns 保持不变且无法推进时，才在第二次标记 `blocked`。
>
> ## 第一性门禁
>
> - “完整”指证据证明受影响的 interface、producer、consumer、调用链与行为映射，不等于扫描全仓。不可绕过的上游保证不得在下游重复，speculative 边界不得驱动代码或 blocking finding。
> - 默认修复 primary path 的 first divergence；禁止 A->B->B1/B2/B3、平行实现、catch-and-success 和临时 fallback。仅用户原文明确要求时允许精确 rollback，且不得作失败后的备用成功路径。
> - 仅用户逐字需求、既定仓库规则/契约、相对 pre-R1 baseline 新引入回归或 strict-class 底线（crash/hang/数据丢失/持久化损坏/权限或安全弱化）可授权新增生产逻辑、状态或接口，须归属正确 owner、最小范围并有行为验证；其余自发现 reachable 风险只记 Follow-up，不得扩增需求、状态机或防御层。禁止 speculative defense-in-depth。
> - 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构；采用仓库最自然、内聚且满足需求与必要安全性的设计。
> - 每个 production concept 须映射到上述授权依据或既有 invariant/真实兼容证据，并说明现有逻辑为何无法承载；diff 大小不替代完整性判断。
> - 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> - Plan 须以原始需求 R1 实施前 HEAD 为固定基线，完整覆盖到目标的设计、改动、实验结果、验收标准与验证步骤（含已实施仍保留部分），不得遗漏或仅写最近中间版本增量。
> - 新增回归断言须能检出该基线既有问题；中间方案修改或撤回时同步改写或撤回其依赖断言，不得为基线不存在、仅中间方案引入的问题保留断言。
>
> ## 阶段 1：构建 Canonical Plan
>
> ### 此时加载
>
> - `first-principles-planning`，按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 及适用 `AGENTS.md`。
> - bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`；仅设计 test seam 和 behavior slice 时加载 `tdd`。
> - 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。
>
> ### 产物和门禁
>
> - 从当前仓库重查，不以旧方案/旧审计为既定事实。仓内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；用户许可内可用临时脚本或内存副本隔离验证。
> - bug 任务须建立并实际运行捕获用户原始症状的 red-capable feedback loop；无该信号不得仅读源码猜根因，应继续构建信号或记录真实环境阻塞。
> - 送审前验证关键假设与用户明确的方案验收要求；需执行确认的做隔离实验，在 plan 记录结果与验证范围。
> - 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
> - forward mapping：requirement/invariant -> owner/path/file/test；reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为缺 executable path、行为测试或明确 unverifiable reason 不得提交；引用位置/估算/重复证据不算缺失。
> - 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。
>
> ## 阶段 2：独立方案审计
>
> ### Primary Agent
>
> - 只调用 `adversarial-auditor`、发 handoff、原样记录 verdict；不加载 `adversarial-audit`，不发自评、问题猜测、设计辩护、建议范围或“已检查”声明。
> - handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。
>
> ### Auditor Subagent
>
> - 每轮自行加载 `adversarial-audit`、policy 与必要仓库证据，按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。
>
> ### Blocker 复议
>
> - 收到 blocker 先核对用户需求、必保行为与具体后果再决定修正，不要见到缺陷就默认是自己问题。
> - 若由候选设计引出，先评估是否用户要求、能否简化或直接改进现有路径解决，避免为保候选方案层层补丁。
> - 若属过度边界审计，复用同 `task_id` 引用 plan 与仓库证据请 auditor 复查，复查完成前保留原结论。
> - 对 reachable 但不在用户逐字提及内的问题，若改动不比 baseline 差时，附 baseline 行为要求复议，由 auditor 按 policy 改判 `Follow-up` 并记入 Follow-up 表，不入 invariant、不能顺手修复。
> - 复议消息提供事实和引用，auditor 复查结果作本轮最终 verdict。
> - 用户明确更新需求时同步原文与来源到 plan；若方案实施代码实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。
>
> ### 放行
>
> - 经 policy 证实的 blocker 须修订同 plan、递增 revision、填 Revision Delta、清空 approval，按原始需求与完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或重审。
> - 最多 6 轮且标准材料一致，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续失败 3 次记 `independent-audit-unavailable`，不得 self-review。轮尽后 blocker 仍保持 blocking，交用户决策。
> - exact revision 获 `No blocking findings` 与 `APPROVE` 后方可原样记录 verdict，并设 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
> - `approved-plan-only` 完成逐项终态审计后标记 GOAL `complete`，不得实施代码。
>
> ## 阶段 3：按批准 Revision 实施
>
> ### 此时加载
>
> - 仅目标含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续 `tdd`；bug 任务继续使用既有 `diagnosing-bugs` feedback loop。
>
> ### TDD 和修改边界
>
> - 实施前重读批准范围；相关 interface/producer/consumer/invariant/owner/tests/file plan 漂移时停止并重审，不覆盖、回退或夹带无关 worktree 修改。
> - 建议主 agent 自行实施；若经 Task 委派 subagent 编辑，完成后主 agent 须检查代码质量与风格。
> - 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；仅做 approved repair/rollback，保持既有质量与安全约束并删除淘汰 workaround。
> - 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。
>
> ### 注释和验证
>
> - 注释按 policy Comment Rule：仅在命名、类型或测试无法说明原因处写中文注释；不写复述代码与任务历史（issue/PR、revision、INV、日期、事故），不用注释为禁止写法辩护。
> - 从最窄测试扩展到适用 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，记录命令、目录、结果和修正。
>
> ## 阶段 4：独立实现审计
>
> - implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项；设 `Status: implementation-audit-required`，未经 revision 不再 material change。
> - primary agent 只发原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发辩护、自评、怀疑点或缩减范围。
> - auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及直接行为路径；触碰文件≠全文件入范围，也不得接受 primary 缩小实际 diff。
> - 复议后仍保留的 blocker 须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次记 `independent-audit-unavailable`，不得 self-review。轮尽仍有 blocker 标记 `blocked`，不得 `complete`。
> - 仅实际 diff 获 `No blocking findings` 与 `APPROVE`，且测试、验证、责任边界和 workaround 删除全通过，方可原样记录 verdict 并设 `Status: verified`。
>
> ## 可选 Commit
>
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
>
> 1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
> 2. 列出本 GOAL 完整路径（包括 plan）；工作区或 index 有无关内容时，先对相关 untracked files 单独 `git add -- <paths>`，再用 `git commit --only -- <paths>` 提交，无关 staged/unstaged 内容保持原样；同路径混有无关修改则停止并报告。
> 3. 中文多行提交信息：`type(scope): 简短中文说明`（type 取 `fix|feat|refactor|test|chore`，scope 为受影响模块），后接 1–2 段说明原因、行为边界与避免的回归。
> 4. 不得 amend、`--no-verify` 或跳过 hook；hook 拒绝时修复原因并建新 commit（不得 amend 失败尝试）。成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。
>
> ## 最终证据
>
> - 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单、全部审计轮次、剩余风险/未验证项及各改动必要性。
> - token budget、turn 结束、部分成果或总结文本均不能证明完成；仍有 required work 时保持 GOAL active并继续工作。

用户对压缩重试、过滤和截断的范围澄清，2026-12-29，本会话 `msg_2c203eb41001pFjJRL1qEiJQu1`、`msg_2c2044781001B0Cq70jZZy6DnB`（原文）：

> 而且我要求过增加这种过滤或者额外的处理截断吗？如果没有的话不得修改

> 你能修改的只有前面六个或者五个修改，不得引入其他任何hunk

本会话 question「五项修复的放行边界」，2026-12-29：

> 第 6 轮独立审计和复议仍未放行。生产和测试改动均为 0。按你的范围，能否明确接受这一项极端风险，并允许再做一次完整方案审计？风险是：如果附加指令本身就大到工作模型装不下、但摘要模型装得下，完整保留指令后可能反复压缩并产生费用。另一个问题（SDK 历史 max 导致 native 拒绝当前 high）只在原摘要修复内处理，保留文件和行数上限。

用户原答：

> 第一个接受，第二个问题听不懂

用户补充，2026-12-29，本会话 `msg_2c21bdc2f0017k46eWELwOHN5t`、`msg_2c21cefda001j8BRV1Zu2n6Tko`：

> 听不懂你说的那个什么历史啥的，按照我的理解，我之前用什么现在就用什么，你考虑的极端情况不存在，或者考虑是无意义的，譬如你即使考虑这个，那我请问假设断网了或者openai关闭了这个模型，这是你可控的吗？这并不可控，所以按照我的理解，之前是什么model+variant现在就是什么就ok，出问题用户会自己切换模型来进行重新做的，而且重启之后不会自动触发，只要能进行续跑就能说明用户启动了daemon并且手动发了一条消息

> 不要给我写额外的判断和报错

本会话 question「追加方案复审授权」，2026-12-29：

> 上一轮确认摘要选档已解决，但我把「切回模型时恢复 85% 提醒位置」扩大成了「连旧档位也恢复」。这会让你手选 high 后仍发出旧 max。我会撤回这部分，沿用仓库原来的切换规则，只保留 85% 提醒位置，不加判断或报错。你授权的审计次数已用完，是否允许按原五项继续修订并独立复审？

用户原答：

> 允许复审至通过 (Recommended)

前文两个 P0 分别指摘要删除 Astra 历史、自动压缩后的工作请求漏掉 `user.system`。后者是 daemon 组装提示时使用的一段可选指令，不是全部 System。

本次共五项修复、六个行为：① Persistent 切换与单句退出；② 摘要前缀；③ 压缩续接、Goal 续跑共同继承；④ AGENTS.md；⑤ 85% 锚点。上限用本任务最终 Git numstat 新增与删除之和（替换算两行，含注释和空行）。只交付这五项和已有测试的必要变更。

用户在同路径变更询问中的最新指示（2026-12-30，原文）：

> 不影响，最终提交的时候进行commit对应的hunk即可。

据此只隔离、核验和提交本任务已保存的 hunk；共享工作区其他任务的修改原样保留，不扩大生产范围。

用户针对已提交版本追加的要求（2026-12-30，原文）：

> 这一块我看了一下，可能这个persistent也能够，就是这个compaction也要去进行命中，就是也要去保留对应的档位，就是无论是任何档位啊，任何模型啊，它都要去都要去保留，就是跟我们之前正常进行这个continuation啊，或者是等等类似，就即使persistent也要保留，没有问题的。就请你注意这一点，你给我看一下。可以的话，你可以把对应的Commit撤回到工作区，撤回到暂存区，然后调整之后再继续提交。按照我的理解，这个compaction的这个命中可能就几行就解决了。

针对“实际运行模型/档位都沿用”还是“只冻结顶层、实际仍 xhigh”的澄清，用户选择原文：

> 实际模型和档位都沿用

因此摘要保留上一条用户的选择，包含 Persistent；原先独立的摘要模型覆盖和临时退出不再是目标。上述全部六行为、生产6文件240行及测试3文件180行上限继续保持；只重建用户指定的 `10628cc1d0`，保留其他 staged/unstaged hunk。

用户再次收紧增量（2026-12-30，原文）：

> 再说一遍，刚刚只是让你改了几个别行，你不要给我增加增加增加增加增加。如果我们之前的修改上限是120行，那最多修改上限是140行。如果之前是100行，那最多是120行。你不要给我再增加，相对于之前的那个暂存的再给我增加几十行，我不允许。

相对原暂存版本的总修改量，生产不增加，测试增长最多20行；原6/240、3/180上限仍保留。当前生产239行（原240），测试172行（原153，增加19），没有增加生产或测试文件。该限制收紧规模，未改变R12已批准行为。
## 2. Explicit Non-Goals

只处理本次讨论的 V1 daemon 会话。保留 95% 后台压缩、硬上限、用量估算和结算、压缩选择和留存算法、Goal 结束条件、权限与子任务隔离。用户明确提交新设置、撤回、换模型造成的必然差异不在修复目标内。无 MCP 断线策略、后台作业调度改造、V2 移植、公开协议、数据库迁移或客户端改动。不保证服务端缓存命中率。

用户补充限制优先（policy Precedence）。每个生产、测试 diff hunk 都必须直接对应上述六个行为。禁止因额外构造的超长指令修改 `requiredHandoff`、预检判据、413、压缩终止、历史筛选、重试或截断策略，也不为这些策略增设断言。按原要求保留附加指令，不裁掉它。§20 如实记录由此保留的边界。 续跑只继承来源，不新设档位可用性判断、异常或降级，不在重启时触发。

## 3. Repository Context

| 来源 | 约束 |
| --- | --- |
| `CONTEXT.md` 的 System Context、Session History、Context Epoch、Provider Turn | 区分不可变前缀、带消息位置的更新和下一次压缩后的新窗口。 |
| `docs/adr/README.md`；当前仅有 0001 分诊标签 ADR | 无冲突的会话决策。 |
| `AGENTS.md`、`packages/opencode/{AGENTS.md,test/AGENTS.md,src/session/llm/AGENTS.md,src/server/routes/instance/httpapi/AGENTS.md}`、`packages/llm/AGENTS.md` | 保持 V1 请求准备与传输分工，使用包目录、既有 Effect 夹具和本地模拟服务。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md` | 仅计划本次必要责任，基线固定，未审不得实施。 |

## 4. Files and Evidence Read

以下 `S/` 指 `packages/opencode/src/session/`，`O/` 指 `packages/opencode/src/`，`T/` 指 `packages/opencode/test/`，`C/` 指 `packages/core/src/`。原始基线不变。其后独立的后台作业提交 `93b6f038d6`、`d69815f8fd`、`b3ea208e71` 已合入当前开发分支；两基点间目标路径有 +199/-34 的非本任务差异。经 git diff 对照，原布尔标志、摘要过滤、goalVariant、提前写库与规则重读都还在；原工作树的消息期通知和 turn.origin 现在已提交，须保留。行号以勘查位置为导航（当前 prompt.ts 在 startPrompt 附近较初查前移四行），以函数名和实测为准。

| 证据 | 作用 | 类别 |
| --- | --- | --- |
| `dev-smark@26061b595b:docs/p1-near-overflow-85-plan.md:29–52`、`docs/plans/p1-near-overflow-85-plan.md`、旧分支 `prompt.ts:2606,3244–3264`、`context-epoch.ts:80` | 旧设计记录一次性提醒并在低水位复位；日期才保留锚点。 | Observed |
| `docs/plans/{astra-persistent,compaction-cache-prefix,session-git-date-context-persistence}.md` | 保持有效档位更新、预算续接、压缩窗口、单请求前缀和日期回放约定；本次明确修改旧摘要隔离手段。 | Contracted |
| `O/cli/kettu/server.ts:108–125,276–280,325–333`、`O/server/routes/instance/httpapi/handlers/session.ts:447,504–527`、`S/{prompt.ts:1191–1245,1616–1645,1906–1912,2180–2207,2259–2279,session.ts:984,message-v2.ts:1460–1527,1704–1720,goal.ts}` | 选择和提交分离；实际用户、技术消息、Goal 续跑、按时间找来源。 | Reachable |
| `S/{compaction.ts:207–215,417–545,560–682,698–738,829–848,prompt.ts:1720–1776,1846–1904,2287–2342,2473–2599}` | 手动、异步、同步与缩尾路径，摘要模型选择、续接来源和时间顺序。 | Reachable |
| `S/{system.ts:131–193,context-epoch.ts:18–85,114–152,183–287}`、`C/session/sql.ts:195`、`C/database/migration/20260911173121_session_context_epoch.ts` | V1 的私有 JSON、日期、消息锚点与预算。只读查询本机 `session.context_epoch`，发现有已持久化的模式正文和预算，未找到旧 85% 正文。 | Observed |
| `S/{llm.ts:41–59,121–135,281–296,409–433,487–495,llm/request.ts:22–28,73–80,97–148,234–244,processor.ts:1246–1276,1294–1321,llm/native-request.ts:108–133,llm/native-runtime.ts:110–140}`、`O/provider/transform.ts:838–851` | 插件后实际选项、SDK 和 native 送出前的共同检查点、重试及档位隔离。 | Reachable |
| `patches/@ai-sdk%2Fopenai@3.0.88.patch:85–91,166–172`、`packages/llm/src/{protocols/openai-responses.ts:512–552,protocols/utils/openai-options.ts:5–8,60–63,route/client.ts:374–380}`、`C/provider/openai/ws.ts:284–294` | 现有协议可发送配置更新与 developer 文本；普通 WebSocket 增量要求旧输入输出完全匹配。 | Observed |
| `O/{token/estimate.ts:49–66,effect/instance-state.ts:26–53,skill/index.ts:259–317,tool/read.ts:495}`、`S/{instruction.ts:60–169,179–223,overflow.ts:7–28}`、`C/{v1/session/overflow.ts,util/token.ts:149–295}` | 有效用量的出处、目录实例的作用域与释放、局部规则和实际发送预算。 | Reachable |
| `O/background/result.ts:87–106`、`C/session/runner/llm.ts:387–392`、`C/session/context-epoch.ts` | 区分后台作业回执、V2 及本次的 V1 自动续接。 | Reachable |
| `T/session/{prompt.test.ts:877–1305,2463–2542,system.test.ts:401–484,instruction.test.ts:115–317,compaction.test.ts:63–80,445–450,1615,llm-native.test.ts:916–947,processor-effect.test.ts:912,1391}`、`T/{lib/effect.ts,lib/llm-server.ts,preload.ts}`、`packages/opencode/bunfig.toml` | 本地真实请求、时钟、实例、压缩、重试及测试隔离证据。 | Observed |
| `T/provider/openai.test.ts`、`T/storage/session-context-migration.test.ts`、`C/v1/session/overflow.ts`、`script/guard/rules/size.ts`、`docs/guides/workflow.md`、`.husky/{pre-commit,commit-msg}` | 传输截获、旧值读取、分母与改动计量、提交边界。 | Observed |

## 5. Current Behavior

1. 切档只改变待用选择。准备发送时，`LLMRequestPrep.prepare` 合并模型、agent、variant 和插件参数，调用 `advanceAstra`。现在该调用先写库，处理器随后才可能因本地超限而不发请求。
2. 同模型正常退出已有配置更新，但根会话另发两条退出文字。摘要先删除全部 Astra 更新；发生在历史开头的差异会使后续对话无法形成同一段连续前缀。
3. 摘要生成和摘要完成后的续接是两次不同的请求。摘要可带原来的附加指令，而新 marker 或 continue 没有 `system`。`workingUser` 只在涉及 Persistent 时校正模型，且不补指令。Goal 两处又单独挑档位。
4. 85% 标志只属于一次 `runLoop`。循环中提醒下一步消失，另启循环又可能在更靠后的位置重复插入。`windowInput` 对跨模型或换摘要窗口返回无有效前驱，数值 0 不是一次真实低水位采样。
5. Skills 按 daemon 内的目录实例加载。`Instruction.system()` 每步重新查找并读取项目规则；`claims` 仅给工具按消息去重。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者 | 已有保证 | 可达路径 | 责任方 | 类别 |
| --- | --- | --- | --- | --- | --- |
| 选择、仅排队、真正请求 | 选择接口、V1 prompt | UI 选择不构造请求；`noReply` 只收消息 | 普通发送、继续、重试、本地超限 | SessionPrompt / Processor | Observed |
| Astra 普通档、Persistent、插件修订 | 模型配置与 `chat.params` | 现有 Astra 能力、`includes("persistent")`、有效 `disabled`、`freeze` 判断 | SDK、native、根会话及子会话 | 请求准备、Context Epoch | Contracted |
| 摘要、重试及自动续接 | `compaction.run/start` | 既有同一 Session、可见窗口、压缩标记和尾部 ID | 正常全量、超限缩尾、压缩中有新输入 | Compaction / SessionPrompt | Reachable |
| Goal 新轮与恢复 | Goal 控制流 | 续跑条件已满足，合成文本和来源已知 | 两处 `system_continue` | SessionPrompt | Observed |
| 同目录多会话、修改规则、实例重建 | Instruction / Skill | 目录来自现有 Instance；项目配置开关仍有效 | 全局/项目 `AGENTS.md`、子目录 `read` | Instruction | Observed |
| 模型 A/B 的有效输入、缺样本、压缩或撤回 | `windowInput`、`usable`、可见消息 ID | 区分无样本、低水位和锚点离开有效窗口 | 85% 触发、重入和恢复 | Context Epoch | Observed |

## 7. Required Invariants

| ID | 可见行为 | 依据 | 现有覆盖 |
| --- | --- | --- | --- |
| I1 | 不发或仅排队不追加模式，拒发不记新正文、预算或提醒；用户改选导致旧工作首档失效沿用基线时点。同模型发出后不改原文，退出只有一句。 | 用户、§18 B/L/M | `prompt.test.ts:936,1055,1167` |
| I2 | 摘要沿用有效用户的实际 provider/model/variant，包含 Persistent；公共历史及顶层首档保持一致，恢复后主任务继续原预算。 | 用户 + 原摘要隔离语义 | `prompt.test.ts:965,1191` |
| I3 | 压缩技术续接及 Goal 继承最近已提交用户的 `system`、provider、model、variant；新真实输入可替换或清空。Goal 不组装系统提示。 | 用户 + §18 | `prompt.test.ts:1038,1080` |
| I4 | 同一目录实例内系统级 AGENTS 固定，实例失效后重新读取。子目录工具提示仍按原方式处理。 | 用户、Skills 生命周期 | `instruction.test.ts:136,149,274` |
| I5 | 每个有效窗口中，每个模型的 85% 提醒最多一个位置；换档、切回、重启不漂移。低于阈值隐藏，成功换代清理；不形成用户轮次。 | 用户 + §18 | `system.test.ts:435–484` 仅覆盖已有锚点 |
| I6 | 不扩大压缩/权限范围；不丢并发更新，不复活已撤回信息，不让旧摘要影响新任务。 | 原执行、持久化与测试约定 | `prompt.test.ts:1191,1259,1305,2463` |
| I7 | 实际生产 ≤6 文件且 ≤240 行，测试 ≤3 文件且 ≤180 行。删除被替换的旧分支，不能添加需求外的条件、过滤、限制或门禁。 | 用户硬约束 | §19 Git 复核与独立审计 |
| I6 的交接边界 | 保留现有压缩和重试策略；恢复冻结不能重新执行历史 disabled；临时 ID 不成为锚点，旧模式可正确退出。 | 用户补充范围、原档位与锚点契约及 §18 F、G | T1、T3、T4、T6 |

## 8. First Divergence and Root Cause

| 约束 | 起点 → 传播 → 表现 | 责任位置 | 证据 |
| --- | --- | --- | --- |
| I1 | 组装时写入 → 本地硬上限拦截 → 未发主请求已处于 active；退出正文拆成两条 | `context-epoch.ts:183–221`、`processor.ts:1268` | §18 实验 A、B |
| I2 | 摘要模型覆盖与 Persistent 档位清除；过滤历史或丢弃控制 → 模型、档位及公共前缀改变 | `compaction.ts:429–433,725`、`prompt.ts:1871,1905–1912` | §18 A、C；§23 R11 实际请求 |
| I3 | 技术消息未携带来源字段、`goalVariant` 只认 Persistent → 默认值重选 → 首条 developer 或档位改变 | `prompt.ts:192–202,1906–1912,2180,2259` | §18 A |
| I4 | 每步查路径并读文件 → 新文件正文进入原固定段 | `instruction.ts:110–168` | §18 A、D |
| I5 | 只记录是否提醒、没有消息位置 → 每步重建输入和跨循环复位 → 同一提醒消失或后移 | `prompt.ts:1953,2532–2547` | §18 A、D |
| I6 | 无独立新缺陷；限制上述改动不得改变窗口选取、已有钩子与执行身份 | `compaction.ts:419–545`、`context-epoch.ts:54–85` | §18 E |
| I7 | 设计及交付约束，无独立运行时缺陷 | 整个任务 diff | §15、§19 |

## 9. Responsibility and Seam

| 事项 | 责任方 | 接口承诺 | 归属理由 | 不向外扩散 |
| --- | --- | --- | --- | --- |
| 续接身份 | SessionPrompt | 解析有效用户、构造下一次请求 | 已有 `workingUser`、`startPrompt` 及时间顺序 | Goal 只决定是否继续、追加什么文字；不读取 System |
| 历史和位置 | SessionContextEpoch | 生成、保存、投影会话内的更新 | 已有私有 JSON 和消息锚点 | 不写消息表，不新建游标服务 |
| 发送许可 | SessionProcessor | 完成本地预检后才交付 | 这里才知道是否超限 | 只执行已有回调，不读模式或百分比 |
| 摘要分支 | SessionCompaction + SessionPrompt | 前者拥有摘要任务和缩尾，后者投影请求 | 已有 `Prepare` 和插件后 `astra` 回调 | 不在 SDK、原生协议或 Goal 复制规则 |
| 固定规则 | Instruction | 按目录实例提供稳定系统级规则 | 唯一同时掌握查找和读取的模块 | 不让 Skills、压缩或 daemon 增加失效处理 |

## 10. Single Approved Primary-Path Design

### 10.1 继承上一条实际输入

在 `SessionPrompt` 内复用现有 `workingUser` 来源查找。以同一会话、不晚于技术消息、未隐藏、没有 `goalTurnID` 的最近独立用户为准，按 `MessageV2.compareChronology` 排序。保留原先压缩中有新输入时的选择时序。用户直接发送仍走原逻辑，包括本次未带 `system` 的情况；禁止倒找最近一个非空 `system`。

- 对 marker、自动继续、溢出 replay 和已有带来源的技术消息，在有效用户视图一次取同一来源的完整 `model` 与 `system`。保留技术消息 ID、正文、agent、原有权限、格式和计费关系，不改历史行。保留现有预算来源语义。比较 `decide` 是否真有交接时用来源 ID/模型变化和原有继续标记，不能因仅补 `system` 产生新对象而误触发。
- 两处 Goal 续跑走同一个 SessionPrompt 内部续接入口，只提交已解析的当前用户上下文与原有合成消息、`turn.origin`。由 SessionPrompt 把 `agent`、`providerID`、`modelID`、完整 `variant` 和 `system` 交给现有 `startPrompt`；在用户消息、插件和使用记录形成前就选对档。普通档不经 `goalVariant`，缺省仍为原缺省。继续使用 `noReply` 和原循环；保留独立 Goal 轮次，不伪造 `goalTurnID`，不新开并行循环。
- 手动摘要取上一条有效用户的模型、档位和附加指令；同步和异步摘要继续复用本轮有效用户的选择。工作请求和摘要都继承完整 provider/model/variant，包括 Persistent，摘要 agent 不再覆盖模型。用户真实发送是最新选择，保持已有错误传播和手动改选行为。`llm/request.ts:73–83` 仍是 System 的唯一拼装处。

以下只约束原有的档位、锚点和已持久化的模式更新。

- **档位（I1/I2，T1/T3）**：保持工作请求的现有 `effortChange`、首档冻结与 `withoutEffort` 规则，跟随实际发送的选择，包括显式切换到不能冻结的档位。不延长失效控制的寿命。摘要复用这些配置以保持同一首档，见 §10.3。
- **持久锚点（I5，T6）**：容量提醒直接使用原 Astra 路径取用的 `canonical[canonical.length - 1].info.id`。插件临时消息只参与当前投影，不参与持久化选点；缺席锚点由 projectUpdates 处理，不能改存储位置。
- **已有配置记录（I2，T3）**：首档来自真实投影中的既有配置更新，模式正文始终原样保留；不再从文字还原额外模式状态。

### 10.2 发送边界与 Persistent

选择接口保持原样。只在真正准备一次模型调用时，使用 `LLMRequestPrep` 在 `chat.params` 后交出的 `active/effort/freeze`。保持已上线的 `includes` 匹配、根会话 24 小时预算、12 小时续期、时间提醒及子任务隔离。

1. `SystemPrompt.environment` 透传本次读出的快照。Context Epoch 在原 `advanceAstra` 计算本次进入、退出和时钟等候选。工作请求准备时用它投影；只在原硬上限检查通过、传输之前，复用 `LLM.StreamInput.onRequestPrepared` 提交。这个放行点与服务端是否成功无关。模式正文、预算及 85% 只有这一处提交，不新增错误分支。
2. 每请求保留已放行值和候选。每次重新准备从已放行状态计算，成功提交才推进引用，重试不重复进入或创建提醒。原 `Database.withSync` 的短事务内重读并保留 `remind` 追加的尾部；追加基准用本次候选之前的持久数组，不能用过滤后的投影长度。无变化不写库，保留 time_updated 与原有错误传播。
3. 主请求中已生效的 Persistent 转普通档，在新输入后用现有 `effortUpdate` 和一条 developer 文本一起退出。只合并退出文字，保留已有进入提示和预算。建议文案：`Persistent mode is off; its time budget and deadline no longer apply.` 未进入或已退出不再发。只切选项、最后仍按原档发送时不生成中间切换记录。
4. 工作首档的有效期完全沿用基线。`reconcile` 的换模型 `retire` 保持原处、原条件、原时点；手动压缩在已有 marker 来源处继承工作选择。相同模型在 `advanceAstra` 收到不可冻结的选择时，保留原 `withoutEffort` 于编译前清除失效控制的语义，只使既有冻结元数据失效（旧 freeze、effort 和配置更新），保留先前的模式正文、active、预算与容量提醒。没有旧冻结无需写。其后即便编译拒绝，也不把已失效的首档带到用户下一次改选；新请求自身的进入/退出、预算和提醒均未提交。沿用同一持久化操作，无新字段、错误类型、选路或可用性判断。摘要始终只读。

### 10.3 摘要沿用实际模型、档位和公共历史

手动、前台和后台继续共享 `SessionCompaction` 与 `compactionMessages`。摘要使用上一条有效用户输入的完整 provider/model/variant，包括 Persistent；压缩 agent 保留摘要任务、prompt、工具和权限职责，不再另选模型或抹掉 Persistent 档位。

- `createMarker` 在已有最新 user 查询及 role 条件中一并继承 `model`，保留原 `goalTurnID`。无来源的空会话保留已有 `input.model`。既有 marker 或直接 process 使用其已保存选择；marker 之后的新输入仍按原时间边界交给后续工作，不回写摘要快照。
- `processCompaction` 直接解析 `userMessage.model.providerID/modelID`、直接使用 `userMessage.model.variant`，删除 compaction agent 的模型覆盖分支、此调用点的 `inheritedVariant` 及无用 import，不改其他子任务选档。
- 已放行快照与当前用户选择可能不同，例如用户切档当步触发后台压缩。因此 Astra 摘要保留原历史，统一在原摘要任务前追加一次本次选择的模式正文与配置更新；正文复用正常请求的 Persistent 指令／单句退出常量，不识别旧文字、不比较历史模式、不新增状态。Persistent 目标重申 active，高等普通档重申 off；这些只属于摘要请求，不写回主会话。
- 顶层首档仍由原 `LLMRequestPrep` 处理。摘要回调提供同模型快照原有配置序列，并以本次目标配置结尾；没有旧配置时，以同模型已冻结的首档或当前选择初始化其 previous。这样历史末端的旧 disabled/high 都不会覆盖当前目标，顶层又保留原首档。不可冻结档位沿用 `withoutEffort` 的只读投影，不发送 effort 控制。非 Astra 模型继续原参数路径。
- 删除不再需要的 `Control.active`、模式文字识别、末模式追踪和 `astraMessage` 包装。保留 `Stored.astra.active`、工作请求的单句退出、发送放行边界和 85% 记录。共享正文常量只是既有文本的同一来源；没有新指令含义或新判断。
- 摘要不调用 `advanceAstra/commit`、不分配或续期主任务预算；已有预算与截止时间仍在原位置，成功换代后的工作请求继续原任务预算。`compaction.ts` 仍只追加一次原摘要任务。
- 后台使用 prepare 闭包创建时捕获的已放行快照，同步使用本轮已放行值。缩尾从同一快照重新投影，再重申本次目标，不在前一次结果上叠加。保留原 Deferred、取消、预检、413 和 memento/tail 选择算法。
### 10.4 85% 提醒

只复用 `session.context_epoch.updates`。位置为首次触发时持久化 canonical 窗口末条消息的 `after_message_id`，提醒使用现有 `system-reminder` 投影。它不是真实用户输入，不新增消息行、账单、Goal 轮次或摘要素材。文案只指导接下来的读和搜：

> Context is approaching the model's limit; keep new reads and searches focused while preserving all details needed to finish the task.

在现有更新中增加可选的模型归属与容量提醒标记；用同一条记录保存锚点与可见状态。同一 Session、同一压缩窗口、同一 provider/model 最多一条，不按 variant 分裂，不另建游标缓存。只切模型不发送不改变状态。历史文字与锚点固定，隐藏仅改变有效视图。

| 发送或窗口事件 | 行为 |
| --- | --- |
| A 首次达到 `floor(usable × 0.85)` | 本次末尾追加，放行后保存一次。之后按原位置重放，不在末尾重复提示。 |
| A 有效用量降至阈值以下 | 隐藏 A 提醒，保留位置；同窗口再次达到时恢复原位置。 |
| A → B，B 未达阈值 | B 不显示 A 的提醒；A 的锚点不动。 |
| B 达到阈值，切回 A，再回 B | 两者分别恢复自己的位置；已有消息增加只改变数组下标，不改变所依附的消息 ID。 |
| 换模型首步缺可比前驱 | `windowInput` 的无前驱状态不等于测得 0。沿用目标模型自己的可见状态；没有记录则等该模型首个有效样本，不借另一模型的用量。 |
| 同窗口恢复、daemon 重启 | 从原 JSON 重放，不因 `runLoop` 重建而重新触发。 |
| 摘要生成中 | 保留公共历史中已发出的同模型提醒，不新增提醒。它不进入 `collectRecentUserMessages`，不改变 tail、memento、附件和文件证据的选择。 |
| 压缩真正成功、撤回隐藏锚点 | 按现有有效窗口清理；不跨新窗口补发旧提醒。失败或取消未切换窗口时原记录保留。新窗口首次达到阈值才建新锚点。 |

沿用当前 `TokenEstimate.windowInput` 的同窗口、同模型可比输入（确认用量优先，已有估算其次），以及 `usable`、`decide`、最后一步和无上限约束。此项变更是位置与寿命修复，不在发送前再造一套全量估算，仍以处理器现有最终估算判硬上限。容量提醒和模式更新共用 §10.2 的放行点；新出现的提醒排序与后续回放必须一致。

### 10.5 存储及目录生命周期

- 继续用 V1 私有 JSON，只有容量提醒有按 provider/model 独立保留的锚点、显示位。提醒本身不带 `astra`，不使用后台通知跨窗口的 `lifetime`。按模型只选取可见提醒用于工作、摘要和 decide 的已有视图。上下文换代和撤回清理由既有边界负责；保留原同任务预算，不做数组迁移。
- `Instruction` 使用与 `Skill` 相同的 `InstanceState.make`，第一次使用时固定系统级全局和项目 AGENTS.md 的选择、路径和正文。`systemPaths`、`system`、`resolve` 都用同一份选择，保持原有路径顺序、去重、配置开关和查找优先级。目录实例释放、重载或 daemon 重启重新加载；同目录新会话与压缩不是刷新点。不持久化规则正文，不引入 TTL、文件监听或额外会话缓存。保留显式其他本地指令和 URL 的加载方式、子目录 `read` 提示与消息级 `claims`。 沿用原全局/项目自动规则文件的选择顺序；将自动发现与路径、正文共用一个目录实例结果，配置显式附加的其余文件和 URL 仍走原路径。

## 11. Secondary and Replacement Path Inventory

| 路径 | 时点 | 分类 | 能否独立产生成功 | 决策占比 | 处理 |
| --- | --- | --- | --- | --- | --- |
| 真实请求、内部续接、摘要只读分支、按模型选择可见更新 | 新旧共用 | primary-contract branch | 同一主路径 | 约 95% | 保留明确所有者 |
| 既有 Astra 配置及私有 JSON | 已发布数据 | existing compatibility | 否 | 约 5% | 原配置和文本保留，Schema 忽略淘汰属性 |
| 模型不支持的控制、未设置额外指令 | 既有 | pass-through | 否 | 计入主路径 | 保持已有能力与显式空值 |
| 新诊断、失败后另发普通请求、重建历史、第二套缓存 | 未引入 | diagnostic / forbidden fallback | 否 | 0% | 拒绝 |

## 12. Workaround Deletion and Replacement

| 删除或收拢 | 原因 | 替代 | 位置 |
| --- | --- | --- | --- |
| `goalVariant` 与两个调用点的独立选择 | 只照顾 Persistent | SessionPrompt 统一取已提交上下文 | `prompt.ts:200,2185,2264` |
| `adoptUserVariant` 的名称门槛 | 忽略普通档和附加指令 | `workingUser` 对技术消息使用已核实来源 | `prompt.ts:192–198,1906` |
| 全删 Astra、两条退出文本、准备即写库 | 历史被改写或未发已生效 | 摘要沿用工作选择和原位历史，放行后再写主请求 | `prompt.ts:1871`、`context-epoch.ts:183–221` |
| 摘要独立模型覆盖、Persistent 档位清除、临时退出和 `Control.active` | 与当前继承目标相反 | 既有用户模型/档位与只读配置投影，删除文字解析和专用出口 | `compaction.ts:429–433,725`、`prompt.ts:1837–1912`、`context-epoch.ts` |
| `nearOverflowNotified`、三处复位、临时 `push` | 生命周期只覆盖循环 | 既有更新锚点和窗口换代 | `prompt.ts:1948–1953,2295,2534–2547,2656` |
| 每步读取相同系统规则 | `claims` 只处理工具 | 目录实例固定系统 AGENTS | `instruction.ts:110–169` |

保留现有首档失效逻辑；只将本次要发的模式、预算、容量提醒推迟到实际放行。不保留候选与原版两套推进路径。

## 13. Forward Traceability

| 需求 | 路径 | 生产文件 | 验证 |
| --- | --- | --- | --- |
| I1 | 插件最终设置 → 候选 → 本地放行 | `prompt`、`context-epoch`、`processor` | T1、T2 |
| I2 | 有效用户选择 → 已放行快照 → 原位历史 → 同档摘要 | `prompt`、`system`、`context-epoch`、`compaction` | T3 |
| I3 | 原用户 → 技术请求 → 最终 System | `prompt` | T4 |
| I4 | 目录实例 → 系统指令路径和正文 | `instruction` | T5 |
| I5 | 现有用量 → 模型归属 → 锚点重放 | `prompt`、`context-epoch`、`system`、`processor` | T6 |
| I6 | 并发、缩尾、重试、隐藏、换代 | 同一放行和历史投影路径 | T2、T3、T4、T6 及原测试 |
| I7 | 实施前后对照 → 单次精确提交 | §15 列出的文件与本计划 | §19 核算、审计与提交后核验 |

## 14. Reverse Traceability

| 概念 | 约束 | 依据 | 不做会怎样 |
| --- | --- | --- | --- |
| 技术续接共享有效输入 | I3 | A | 默认值覆盖上一条选择，附加指令丢失 |
| 候选与放行提交分离，复用现有回调 | I1、I6 | B | 本地拒发仍然写入模式 |
| 摘要沿用模型/档位、复用首档配置 | I2 | A、K、R11 反馈 | 模型覆盖、抹去 Persistent 或忽略配置会改变摘要选择 |
| 85% 提醒的模型和可见状态 | I5 | A、D、L | 只用循环变量会漂移或串模型；沿用工作档位的寿命会丢锚点 |
| `InstanceState` 复用系统级规则 | I4 | A、D | 文件变化直接改写提示开头 |
| 摘要末端重申本次模式与配置 | I1、I2 | R12 后台双向切档实红 | 用户选择可能先于工作请求放行，旧快照的末配置不能替代本次目标；不改历史 |
| 保留原首档失效时点 | I1、I6 | B、L、M | 将失效也推迟会导致拒发后用户改选仍发旧首档；不得提前记录未发出的新模式 |

每个 hunk 直接服务 §1 六个行为。移除被替换的逻辑；不添加额外判断、错误或限制。

## 15. File-Level Change Plan

均位于 `packages/opencode/`。以下为预算分配参考，文件间可调整，§19 两类总上限各自独立。

| 必改文件 | 操作 | 责任 | 预计涉及行数 |
| --- | --- | --- | ---: |
| `src/session/prompt.ts` | 修改 | 共用续接来源；工作和摘要投影；删旧布尔标志；按请求交付候选 | 110 |
| `src/session/context-epoch.ts` | 修改 | 位置、模型归属、可见性、正常模式转换与写入；移除摘要专用状态 | 61 |
| `src/session/system.ts` | 修改 | 透传已经读取的上下文快照，避免二次查库 | 3 |
| `src/session/processor.ts` | 修改 | 仅把放行后的准备回调交还调用方，供模式、提醒提交 | 2 |
| `src/session/compaction.ts` | 修改 | 继承已提交选择，透传只读 Astra 回调，保留最终摘要任务 | 36 |
| `src/session/instruction.ts` | 修改 | 复用目录实例缓存，路径与正文一致 | 14 |
| `test/session/prompt.test.ts` | 修改 | 原有模拟服务验证真实出站请求、续接、压缩和预检 | 122 |
| `test/session/system.test.ts` | 修改 | 原时钟、持久化、模型往返与锚点用例 | 35 |
| `test/session/instruction.test.ts` | 修改 | 目录隔离和实例释放后的读取 | 19 |

## 16. TDD Behavior Slices

逐项先红后绿，优先扩已有夹具。只为基线缺陷增加断言，不为实现内部拆分新建单独测试。

| 顺序 | 公共行为 | 基线失败 | 最小通过条件 | 原约束 |
| --- | --- | --- | --- | --- |
| T1 | `SessionPrompt.prompt` 进入、同档、退出、再进入 | 根会话有两条退出正文 | 原输入前缀不变、一次有效配置更新、一句退出；只切选项不产生更新 | 保留预算、插件覆盖和 native 真实拒绝 |
| T2 | 巨大输入触发本地预检，冻结首个摘要响应 | 主请求未发已写入 active | 拒发不生效，下一次真正放行只出现一次进入；重试不复制更新 | 真实预检和取消仍有效 |
| T3 | Astra/普通模型、同步/异步摘要、手动摘要、缩尾与恢复 | 摘要缺历史；R10 摘要改模型并去掉 Persistent | 验证模型、有效档位、顶层首档及公共 input 一致，Persistent 不临时退出，预算不变 | 用户显式选择失败仍走原错误路径 |
| T4 | 普通档 Goal 两入口、压缩后自动续接，以及期间真实新输入 | `high→xhigh`，指令消失 | 对照非默认模型和 `high`、明确无附加指令、更新后的真实用户；续接和后续请求首段一致 | 保留 Goal 归属、`noReply`、子会话及权限 |
| T5 | `Instruction.system/systemPaths` 同实例改文件、另目录、释放重建 | 同实例立刻读到新正文 | 同实例路径正文一致，释放后允许新正文；保留子目录原行为 | 保留全局优先级、远程加载与 `clear` |
| T6 | `SessionPrompt` + `SessionContextEpoch`：阈值前后、连续工具、跨循环、A→B→A、B 也越线、重启、压缩与撤回 | 位置变化、首次切回消失 | 比较前后相邻消息 ID 和内容，不能只比较数组下标；低水位不显示，不改原位置；新窗口无旧提醒 | 保留日期和预算顺序，不新增 user、Goal、摘要留存条目 |

完整纳入上述切片：T1 覆盖 high→persistent→pro（freeze=false）→high，保留模式文字、按原规则以 high 恢复；另以 §18 L、M 核对原首档失效、拒发不写模式、改选和容量位置恢复；T3 覆盖 Persistent、普通 high、普通模型及手动未发送选项；另以 high→Persistent 验证首档与实际配置共同保留；T4 扩展 `Astra consecutive overflows`，中途提交带短 system 的 change-effort，连续两次 413 压缩交接后保留短指令与原文，工作请求最终成功；后续 switch-back 保持同一短指令以比较前缀，另验真实新输入清空；T6 在末尾追加插件临时消息后仍须跨步重放同一锚点，保留后台重叠测试对 `Context is approaching` 的原有断言。基线已正确的辅助约束仅作隔离核验或并入已有反例；不新增只检测中间实现的回归用例。

## 17. Comments

删除错误的“一次性、不持久化”注释。仅在代码无法自明时说明缺同模型前驱与低水位的区别；删除摘要退出相关说明。

## 18. Verification

以下 A–M 是固定 R1 基线至 R10 的历史实验，保留原结果；R11 当前选择规则和反馈另列于末尾，历史摘要 xhigh/临时退出结论不作为新验收标准。

规划实验只使用仓外夹具、内存副本与本机 HTTP 模拟服务，不发送用户数据。下列命令均在 `packages/opencode`。最终实施验证的完整命令、结果和回执见 §23、§24，保留本节的基线和方案实验记录。

| 编号 | 已执行实验与结果 |
| --- | --- |
| A | `bun test D:/Temp/opencode/oc-session-prefix-r1.test.ts`，复用 `testEffect`、`SessionPrompt`、`TestLLMServer`。high 带 `EXTRA_R1_728`，Goal 实收 xhigh 且缺该段；persistent→high 有两条退出。模拟 input=99000，工作/摘要/恢复的模式为 `[有,无,有]`，额外指令为 `[有,有,无]`。 |
| B | 同 A；noReply 未写模式。独立新会话发送 500000 个 x，hold 首响应并 wait(1)，只实收 xhigh 摘要，但 epoch 已 active=true、3 条 Astra 更新，尚无工作请求。 |
| C | `bun -e` 调真实 `LLMRequestPrep.prepare`、SDK `responses.doStream` 拦截 fetch 及 `LLMClient.prepare(LLMNative.request(...))`。历史起始 disabled 或 high→disabled，插件目标 low，两种运行时共 4 组；公共 input 3/3 或 5/5 相同，末尾依次配置 low、developer 退出、摘要任务。 |
| D | 同 A；reserved=10000，A/B 上限100000/200000，确认 input=81000，A,A,A,B,A 的旧提醒索引 `[-1,4,6,-1,-1]`。真实 projectUpdates 同一锚点可原位重放。AGENTS 从 ALPHA 改 BETA，原实现立即变化；InstanceState.make/get 隔离实验保持 ALPHA，实例失效后得到 BETA。 |
| E | `bun test ./test/session/prompt.test.ts ./test/session/system.test.ts ./test/session/instruction.test.ts ./test/session/llm-native.test.ts -t 'Astra\|session context:\|Instruction.system\|auto compaction resumes without compacting retained old tail'`，基线38 pass/0 fail。普通摘要公共比例96.66%，只代表夹具，未验证服务端收益。 |
| F | `bun test D:/Temp/opencode/oc-session-prefix-r2.test.ts -t 'R3 earlier release'`。high→persistent→pro→high 配置为 `[]、[disabled]、[]、[]`。旧 persistent→pro 有5条空控制的进入、预算、时钟和双退出；插件末尾临时 ID 的提醒索引 `-1、10、14`，未持久化。曾测49万字符 system、10万工作/80万摘要上限，摘要保留而恢复漏掉；按用户要求撤回此极端案例断言。 |
| G | 同一 r2 夹具 `-t 'R4 short system'`，413→摘要缩尾重试→413→二次摘要→工作成功，共7请求，第5/7条保留原文却缺 `PRESERVE_X`，断言实红。Token.estimateRequest 对10/490000字符 system 计入 instructions，charsPerToken=4，折合2.5/122500；长例超过90000可用量。依据 C/util/token.ts:249–270,294–297，S/processor.ts:1253–1276，S/prompt.ts:2583–2589。 |
| H–J | r2 的 `R5 mandatory`、`R6 mandatory`、`R6 remote` 旧实验：6万 Agent+35万附加指令、25.5万附加指令+10万正文（保留79758字符）、95000字符工作上限，均在丢 system 后成功；本会话实际附加指令4957字符。用户接受极端边界后已撤回相关候选终止逻辑和断言。原413保留：S/compaction.ts:451–481,519–545、T/session/compaction.test.ts:2771–2823证明重复压缩可缩短旧摘要。 |
| K | 同 C 的真实编码器 `bun -e`：历史顶层 max 在SDK可构造、native拒绝，native high成功。SDK/native × 历史 disabled/high/max × 摘要 low/high 共12组全部通过，公共项3/3或5/5相同，末尾有效配置、退出和任务，顶层为目标档位。只证明消息前缀；WebSocket复用还要求非input字段相同。 |
| L | r2 `-t 'R9 actual'`，真实 A:max→A:persistent→B:high→A:high，最后工作档 high、无旧模式；提醒 `[否,是,否,否]`，末项应为是，实红。固定基线 context-epoch.ts:61–63,166–167,231–235确认原失效语义。 |
| M | r2 `-t 'R10 actual'`，SDK max→persistent 后启用 native，提交同模型及另一别名 max，二者编译拒绝，high主动改选均成功，共3次出站；同模型错误提交未发出的退出。旧手动 high 摘要缺历史和临时退出。local HTTP按SDK/native分别提供合法SSE，夹具8断言通过。修复后拒发不提交退出、主动high只退出一次，跨模型原retire及手动摘要历史/临时退出通过；此兼容仅作隔离验证。 |

r2 首次将 noReply 和超大正文放在同一会话，夹具超时；改为独立会话后稳定实红。基线原始值如下，最终对照值见 §23：

```json
{"pinned":false,"goal":[["high",true],["xhigh",false]],"exit":[2,2],"prefix":true,"summary":[false,null,false,true],"positions":[-1,4,6,-1,-1],"queued":false,"rejected":[1,true,3]}
```

exit 是累计退出数；summary 依次为进入、末档更新、恢复额外指令及模式；rejected 为实收数、是否摘要、此时持久 Astra 数。临时夹具使用原 `it.instance/useServerConfig/reply.usage`，每组独立会话；拦截协议入口见 `T/session/llm-native.test.ts:916`、`T/provider/openai.test.ts:4`。最终原始红灯和退出码已提取到 §24 的只读证据文件。

## 19. Diff Budget

| 指标 | 估算 | 依据 |
| --- | --- | --- |
| 新增、删除生产文件 | 0、0 | 原有目录缓存、私有 epoch、请求回调、协议足够 |
| 修改文件 | 生产最多 6、测试最多 3 | §15，附唯一方案 |
| 生产改动量 | 隔离候选 239，硬上限 240 行 | 隔离行块计量：主循环、私有状态改造、透传、放行回调、摘要和规则，含删改 |
| 测试改动量 | 预计 176，硬上限 180 行 | 扩展原有夹具，不新建测试文件 |
| 生成代码、迁移 | 0 | V1 私有字段，不改公开 Schema |

实际按 `git diff --numstat b3ea208e71 -- packages/opencode/src/session packages/opencode/test/session` 分组相加，且对照 `git diff ddd8119055..b3ea208e71` 中非本任务改动及最终完整差异。若有后续独立提交需核实路径与归属，同文件混入无关未提交改动停止并报告。禁止靠合行、压缩格式或换路径规避额度。验证后仅对本计划单独 git add，再用 git commit --only 指定本计划和实际涉及的 §15 路径，保留钩子和其他工作树内容；提交后核验实际父树、路径、行数和状态。

## 20. Real Risks and Open Decisions

异步摘要与主请求可重叠；配置只能取自该次实际保留的前缀，不从摘要尾部猜测。旧 JSON 的正文与配置原样投影，不再解析模式文字。目录规则在实例内固定，修改要等实例重建。工作区另有会话和后台任务修改；实施前按当时实际文件复查接口，禁止覆盖并行改动。

§1 question 原答接受了本次完整保留指令的极端风险：仅必保输入就无法容纳、摘要模型持续能成功时，可能反复压缩并产生费用。按该例外不改超限行为。模型不可用由用户手动换，不加自动判断或报错。

### Open Decisions Requiring the User

无。用户要求沿用原切换逻辑，只保留各模型容量提醒的位置。

### Follow-up

| 事项 | 证据 | 基线行为 | 轮次 |
| --- | --- | --- | --- |
| 其他后台任务的收件和取消策略 | `O/background/result.ts:87–106` 当前独立工作 | 与本次 Goal、压缩不同的作业投递路径，不接管其调度 | R1 |
| V2 提醒 | `C/session/runner/llm.ts:387–392` | 独立 Session Runner 与持久化，不在当前 V1 调用链 | R1 |

### Rejected Speculation

没有依据新增缓存开关、数据库表、按档位分叉的提醒缓存、常驻轮询，或承诺上游必然提升某个百分比。

## 21. Audit Contract

独立审计从 §1、固定基线及真实工作区重建完整调用链；每轮复核 I1–I7、压缩分叉、用户身份、写入时序、兼容、权限、可执行测试和最小性。按当前政策审核完整变更，只有有证据的阻塞项可以要求修订。审计通过前不得据此实施。 §1 两次问答授权方案独立复审至通过；实现审计按原合同。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | §1、4、7–8、10、12–15、18–19、22 | R1 未送审；用户新增目标终态和两类上限，重新验证最新基线 | I7；固定六个生产与三个测试文件上限，明确单一表示、无额外过滤与预算验证 |
| R3 | §7、10、13–16、18–19、22 | 方案轮 1 B-01 到 B-04：复用交接终止、按最后配置恢复、固定 canonical 锚点、按旧受信标记还原；N-01 保留开头，N-02 实际计量 | I6 明确原约束；不增文件、开关或额外路径 |
| R4 | §10、15、16、18、22 | 方案轮 2 B-05：删除将所有继承交接失败视为不可恢复的限定，取现有本地测量作依据；实测连续 413 | 沿用 I3、I6 与原六文件，没有新状态或额外请求 |
| R5 | §10、15、16、18、22 | 方案轮 3 B-06：按现有实际固定四项整体判断本地预检的必保前缀，补组合反例 | 仍是同一预检分支、同一计量和终态，范围及上限不变 |
| R6 | §7、10、14–16、18–19、22 | 方案轮 4 B-07：撤回分类计量，依据已经完成的 overflow 交接是否还有可压历史判定；补真实原文及服务端拒绝对照 | 复用 requiredHandoff 区分原成功后豁免与仅拒绝时终止；保留原预算及六文件边界 |
| R7 | §1–2、7、10、13–16、18–22 | 第 5 轮 B-08：完整撤回按窗口构成提前终止的改法，保持长摘要可以再压缩。用户随后明确只准五项修复，撤回所有额外超限处理和对应断言 | 删除候选 requiredHandoff 扩展和 I6 额外终止要求；§20 保留极大输入的风险。按更新后全部原文新建独立审计，轮次延续 |
| R8 | §1–2、4、7、10、14、16、18、20–22 | B-01 用户接受风险；B-09 摘要保留其原选档，直接复用已发消息，不继承工作首档；不增加额外判断和错误。N-03 标出撤回探针；N-04 统一前缀对照的指令 | 六个行为不变，删摘要冻结候选，无额外文件或状态。更新后原文新建独立审计 |
| R9 | §1、4、7、10–12、14–16、18–22 | 第 7 轮 B-10：只把提醒按模型保留。恢复原换模型和不可冻结档的失效语义，统一放行时点，保留摘要按当前目标。用户授权继续完整独立复审 | 删除多模型 Astra 数组、旧单值转换、工作首档跨切换恢复及补偿判断；无新增行为或文件 |
| R10 | §7、10、12、14、16、18、22 | 第 8 轮 B-11：原模型切换失效保留原处；不可冻结选择仍在原时点移除旧冻结控制；新增模式信息在放行时提交。M 同模型与别名实际对照 | 收回推迟旧首档失效的设计；没有额外条件、报错或持久字段 |

| R11 | §1、7–20、22–24 | 用户明确要求摘要实际沿用上一条模型和档位，包含 Persistent；替换 R8 起的独立摘要选档与临时退出。隔离反馈4红→5绿，原三文件规则通过 | 删除摘要专用 Control.active/文字识别/退出包装；marker 复用既有来源查询继承 model，保留全部其他五项行为 |

R2–R10 的完整历史 findings、分类、复议和证据已经保存在 `10628cc1d0:docs/plans/session-prefix-stability.md`。以下原样保留每次调用号、阻塞标题和 release verdict；这些是历史记录，不能替代 R11 全范围审批。

#### 第 1 轮 · R2 · ses_d3e226346ffeTFMDvBOHbfR1P5

- B-01 继承不可压缩的 `system` 后，普通工作请求可能无限重复压缩
- B-02 恢复可冻结档位时，旧 `disabled` 控制可能重新生效
- B-03 85% 提醒可能锚定插件临时消息，导致整个窗口提前换代
- B-04 旧会话缩尾后，摘要可能保留 Persistent 指令却缺少退出

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R2，方案审计第 1/6 轮。**

B-01 至 B-04 均须解决。保持 `Approved revision: none`、`Implementation allowed: no`，修订同一 canonical plan、递增 revision 并记录 Revision Delta 后进行全范围重审。

本轮为只读方案审计，已核对源码、测试、临时探针及 Git 基线差异；未执行非 Git 的 shell 命令，未修改文件。
````

#### 第 2 轮 · R3 · ses_d3e226346ffeTFMDvBOHbfR1P5

- B-05 R3 的交接终止条件会截断原本可以恢复的连续溢出

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R3，方案审计第 2/6 轮。**

保留 B-05，维持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan 并记录 Revision Delta 后，进行下一轮全范围审计。

本轮进行了只读 Git、源码、测试及实验夹具核对，未运行非 Git shell 命令，未修改文件。
````

#### 第 3 轮 · R4 · ses_d3e226346ffeTFMDvBOHbfR1P5

- B-06 R4 只计算 `instructions`，仍可能因不可压缩的固定前缀无限压缩

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R4，方案审计第 3/6 轮。**

B-05 已解决，当前保留 B-06。维持 `Approved revision: none`、`Implementation allowed: no`，修订同一 canonical plan 并记录 Revision Delta 后全范围重审。

本轮使用只读 Git、源码、测试及实验夹具核对。B-06 为可达路径证明，未执行非 Git shell 命令或修改文件。
````

#### 第 4 轮 · R5 · ses_d3e226346ffeTFMDvBOHbfR1P5

- B-07 压缩后必须重放的用户原文仍可能导致无限压缩

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R5，方案审计第 4/6 轮。**

B-06 已解决，当前保留 B-07。维持 `Approved revision: none`、`Implementation allowed: no`，修订同一 canonical plan 并记录 Revision Delta 后进行全范围重审。

本轮为只读审计。B-07 基于实际生产调用链及已有重复压缩测试的可达性证明，未执行非 Git shell 命令，未修改文件。
````

#### 第 5 轮 · R6 · ses_d3e226346ffeTFMDvBOHbfR1P5

- B-08 R6 将只剩压缩交接消息的窗口误判为无法继续缩减

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R6，方案审计第 5/6 轮。**

B-07 已解决，当前保留 B-08。维持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan 并记录 Revision Delta 后，按完整范围进行下一轮审计。

本轮为只读审计。B-08 基于实际摘要生成路径、既有重复压缩测试及实验 J 的可达性证明，未执行非 Git shell 命令，未修改文件。
````

#### 第 6 轮 · R7 · ses_d3df90399ffeckcK6rkWyNwZEK

- B-01 恢复附加指令后，普通工作请求重新出现无界压缩路径
- B-09 SDK 保存的首档可能使切换到 native 后的正常摘要被拒绝

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R7，方案审计第 6/6 轮。**

保留 **B-01、B-09** 为阻塞项及待用户裁决事项。方案审计轮次已用尽，维持 `Approved revision: none`、`Implementation allowed: no`，不得进入实施或提交阶段。

本轮为只读方案审计，执行了 Git 基线及工作树核对，未执行非 Git shell 命令，未修改任何文件。
````

#### 第 6 轮同轮复议 · R7 · ses_d3df90399ffeckcK6rkWyNwZEK

- B-01 恢复附加指令后，普通工作请求重新出现无界压缩路径
- B-09 SDK 保存的首档可能使切换到 native 后的正常摘要被拒绝

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R7，第 6/6 轮同轮复议最终结论。**

- **B-01：维持 Blocking / Open decision。**
- **B-09：维持 Blocking / Open decision。**
- **Approved revision: none**
- **Implementation allowed: no**

方案审计轮次已用尽，保留两项阻塞交由用户裁决。当前原文不足以构成对上述新增行为回归的明确放行例外。

本次为只读复议，未修改文件，未执行非 Git shell 命令，未独立复跑复议消息所述离线实验。
````

#### 第 7 轮 · R8 · ses_d3ddf71e6ffeP7ydtmY7DDqcGm

- B-10 切回原模型后，旧首档可能覆盖用户新选的工作档位

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R8，第 7 轮（用户许可追加的一轮）全范围方案审计。**

- B-01：用户已接受明确风险，解除阻塞。
- B-09：已解决。
- **B-10：Blocking / Open decision。**
- **Approved revision: none**
- **Implementation allowed: no**

追加审计轮次已用尽，保留 B-10 交由用户裁决。本轮仅执行只读代码、测试、临时夹具与 Git 证据检查，未修改文件，未运行非 Git shell 命令。
````

#### 第 8 轮 · R9 · ses_d3dd2031dffe37M7ElfPdRUk03

- B-11 本地拒发后，旧首档仍可能阻止用户手动切换到可用档位

````text
**BLOCK — `docs/plans/session-prefix-stability.md` R9，第 8 轮全范围方案审计。**

- B-01：用户明确接受风险，解除阻塞。
- B-02 至 B-10：原阻塞路径已解决、撤回或由用户明确裁决。
- **B-11：Blocking。**
- **Approved revision: none**
- **Implementation allowed: no**

用户已明确授权继续独立方案复审。修订同一 canonical plan 后，按完整范围重新审计。

本轮仅执行只读源码、测试、临时夹具和 Git 证据检查，未修改文件，未运行非 Git shell 命令。
````

#### 第 9 轮 · R10 · ses_d3dd2031dffe37M7ElfPdRUk03

````text
**APPROVE — `docs/plans/session-prefix-stability.md` R10，第 9 轮全范围独立方案审计。**

- **Audited revision: R10**
- **Full scope: yes**
- **Blocking findings: none**
- **Plan release: APPROVE**

允许由主代理原样记录本轮 verdict，并将 R10 设置为 `Status: approved`、`Approved revision: R10`、`Implementation allowed: yes`。

本次批准仅适用于 R10 方案。实际实现、红绿测试、行数上限、完整回归和提交仍须通过后续阶段的验证与独立实现审计。本轮未修改文件，未独立运行非 Git shell 命令。
````

### R11 方案审计 · ses_d3ac3553affelMhIlcvzsneOaA

````text
## Blocking findings

### B-14 切档当步触发后台压缩时，摘要仍会执行旧档位

- **Violated invariant:** I2，以及用户明确要求的“实际模型和档位都沿用”。摘要继承的档位与历史中最后生效的配置必须一致。
- **Evidence class:** reachable。
- **Producer and execution path:**
  1. 同一 Astra 模型先发送 `high`，再发送 `persistent`，历史中形成 `configuration_update: disabled`。
  2. Persistent 请求返回约 86,000 输入 token；在可用窗口 90,000 的现有配置下，达到后台压缩的 95% 阈值。
  3. 用户下一条提交 `high`。`compaction.start` 的 marker 继承新 `high`，但摘要闭包捕获的 `frame.sent` 仍包含上次 Persistent 的 `disabled` 配置。
  4. R11 摘要回调原样重放这个配置，不追加本次 `high` 转换。`LLMRequestPrep` 发现最后配置为 `disabled`、当前选择为 `high`，不会执行首档冻结；编码器仍把历史 `disabled` 发出去。
- **Source evidence:**
  - 后台启动与快照捕获：`packages/opencode/src/session/prompt.ts:2344–2353`、`:2563–2568`。
  - R11 marker 继承最新选择：`D:/Temp/opencode/prefix-r11-verify/packages/opencode/src/session/compaction.ts:713–726`。
  - R11 原样返回旧配置：`D:/Temp/opencode/prefix-r11-verify/packages/opencode/src/session/prompt.ts:1894–1904`。
  - 首档冻结只处理末配置与本次档位一致的情况：`packages/opencode/src/session/llm/request.ts:140–147`。
  - SDK 将历史控制编码为实际配置更新：`patches/@ai-sdk%2Fopenai@3.0.88.patch:85–90`。
- **Canonical-plan evidence:** §10.3，尤其 `docs/plans/session-prefix-stability.md:300–305`。当前方案同时要求继承新档位、捕获旧已放行快照、取消摘要配置转换，这三项在上述路径冲突。
- **Responsibility owner:** `SessionPrompt` 的摘要请求准备与配置投影路径。
- **Concrete behavioral consequence:** 用户选择 `high`，摘要顶层字段虽为 `high`，历史末配置仍是 `disabled`，实际摘要继续使用旧档位，且保留未退出的 Persistent 指令。当前五项隔离探针没有断言“切档当步触发后台压缩”的摘要配置。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `ddd8119055` 的 `prompt.ts:1796` 会移除摘要中的 Astra 更新，因此没有旧 `disabled` 覆盖摘要选择的问题；它存在本任务要修复的历史丢失问题。R10 则在摘要末尾追加目标配置与退出消息。
- **Round basis (later rounds):** introduced by delta。R11 删除摘要末尾转换，同时让摘要直接继承用户选择，暴露了这条配置不一致路径。
- **Minimal correction direction:** 在现有摘要准备路径复用正常请求的档位转换语义，使继承选择与最终有效配置一致，保留原历史，并用既有切档压缩用例断言摘要请求。

## Non-blocking findings

- **N-01：预算记录小幅偏差。** §19 写隔离候选约 228 行；本轮只读 Git 计量为 **6 个生产文件、229 行**，仍在 240 行上限内。测试扩展尚未实施，最终需按实际 hunk 核算。

## Follow-up

沿用计划中的两个独立事项：其他后台任务的收件／取消策略，以及 V2 提醒。本轮没有要求把它们纳入本次修复。

## Rejected speculation

- 不增加模型可用性检查、自动降档或新报错。
- 不重新引入用户已明确拒绝的额外截断、过滤或压缩终止逻辑。
- 不因本次问题新增状态机、缓存层或备用成功路径。

B-14 使用现有 Astra 档位、正常用户切换和现有 95% 压缩入口，不依赖异常输入或外部服务故障。

## Requirement and traceability coverage

| 需求 | 核验结果 |
|---|---|
| Persistent 发送边界、保留历史、单句退出 | 已核对候选／提交分离、处理器放行回调及正常切档路径；摘要交界受 B-14 影响。 |
| 摘要保留公共历史和实际模型／档位 | 模型继承、历史重放已有明确路径；实际档位一致性被 B-14 阻塞。 |
| 压缩续接与 Goal 继承 `system`、模型、档位 | 已核对 `workingUser`、两处 Goal 入口、技术消息来源及新真实输入清空行为。 |
| AGENTS.md 生命周期 | 使用既有目录级 `InstanceState`，与 Skills 生命周期一致；路径和正文共用缓存，实例重建后刷新。 |
| 85% 锚点 | 已核对按模型记录、原位置重放、低水位隐藏、窗口换代及 canonical 消息锚点。 |
| 范围、删除旧逻辑、文件与行数上限 | 生产候选在上限内；删除摘要专用状态的方向符合简化要求。测试最终额度留待实施核算。 |

本轮覆盖完整六行为、R11 三文件增量，以及 R10 保留的六个生产文件和三个测试文件。核对了既有红绿日志；B-14 是源码可达链证明，本轮未独立执行非 Git 命令。

## Primary-path and fallback verdict

总体继续使用既有 SessionPrompt、Compaction、Context Epoch 和处理器放行路径，没有新增备用成功路径。

**当前主路径仍有一处语义分裂：摘要选档来自新用户消息，配置投影来自旧已放行快照。** 应在现有所有者内消除这处分裂。其余已审阅设计无需因此增加新层或扩大范围。

计划层面的代码质量方向符合简化要求；实际测试、机械检查和最终 diff 的放行仍属于后续实现审计。

## Release verdict

**BLOCK — `docs/plans/session-prefix-stability.md` R11，全范围方案复审。**

保留 **B-14**。当前维持：

- `Approved revision: none`
- `Implementation allowed: no`

修订同一 canonical plan、记录 Revision Delta 后，按完整六行为重新审计。
````

### R12 Revision Delta

B-14 已在隔离副本复现，Persistent→high 的摘要有效配置仍为 disabled，high→Persistent 的摘要丢失原始 high 顶层首档。保持原模型继承，改为在摘要末端统一重申当前模式与配置，同时交回原始配置序列用于首档冻结。删除旧模式解析和追踪，保留单一正文常量；不更改 95% 阈值、工作请求或持久化语义。7 项实测、类型和原三文件 Guard 通过，生产候选239行。中间候选“只允许一条配置”的临时断言随该方案撤回，当前断言覆盖原历史配置和末端重申配置。

### R12 当前方案审计

````text
## Blocking findings

No blocking findings.

**B-14 已解决。** R12 在摘要的历史投影之后追加本次目标配置与模式正文，再把配置序列交给既有首档冻结逻辑：

- 最后生效的配置对应本次选择，旧 `disabled` 不再覆盖新 `high`。
- `high → Persistent` 保留原始顶层首档，末端配置切到 `disabled`。
- 摘要只生成请求投影，不调用 `advanceAstra/commit`，不修改主会话预算或历史。

已直接核对隔离候选 `D:/Temp/opencode/prefix-r11-verify/packages/opencode/src/session/prompt.ts:1898–1914`、`packages/opencode/src/session/llm/request.ts:140–147`，以及双向切档夹具 `D:/Temp/opencode/oc-compaction-inherit-r11.test.ts:128–164`。该修正与 canonical plan §10.3、§14 的当前定义一致。

## Non-blocking findings

- **N-01 已解决：** 本轮 Git 计量为 **6 个生产文件、239 行**，与 §19 一致，处于 240 行上限内。
- **N-02 记录修正：** `docs/plans/session-prefix-stability.md:740` 仍写“待 R11 实现审计通过后”，应改为 **R12**。当前元数据和 §24 已明确要求 R12 审计，这属于行政文字修正，不改变设计或本次批准。

## Follow-up

沿用计划中的两个独立事项：

- 其他后台任务的收件与取消策略。
- V2 提醒。

本轮没有新增需要并入本任务的 Follow-up。

## Rejected speculation

继续排除额外模型可用性检查、自动降档、新报错、压缩终止条件，以及新的截断或过滤策略。用户已接受的极端输入风险维持原范围。

R12 的摘要末端配置直接修复已证明可达的切档问题，属于现有请求投影职责；无需增加模式追踪、文字解析或第二套缓存。

## Requirement and traceability coverage

| 需求 | 本轮结论 |
|---|---|
| Persistent 发送边界、保留历史、单句退出 | 候选／放行提交边界及正常切档路径保持；摘要变更不回写主会话。 |
| 摘要保留历史、实际模型和档位 | 模型继承、原位历史、末端目标配置与首档冻结形成完整路径；B-14 已解决。 |
| 压缩续接继承 `system`、模型、档位 | 继续复用有效用户来源，保留真实新输入替换或清空的语义。 |
| Goal 续跑继承相同上下文 | 两处入口仍经 SessionPrompt；Goal 不接管 System 组装。 |
| AGENTS.md 生命周期 | 沿用目录级 `InstanceState`，路径与正文同源，实例重建后刷新。 |
| 85% 锚点 | 按模型保存位置与可见状态，保留窗口换代、低水位隐藏及 canonical 锚点。 |
| 范围与额度 | 生产候选为 6 文件、239 行；测试计划为最多 3 文件、180 行，最终额度须在实施后核验。 |

本轮覆盖原始六行为、R12 Revision Delta，以及保留的全部任务相关生产与测试变更。检查了测试内容和既有验证记录；未独立复跑非 Git 命令。

## Primary-path and fallback verdict

**通过。** 摘要继续使用既有 Compaction → SessionPrompt → LLMRequestPrep 路径。目标配置在同一次请求中明确生效，没有失败后备用路径，也没有新增持久状态或错误策略。

R12 删除了摘要专用模式解析和追踪，复用既有正文与配置机制。计划层面的职责划分、复杂度和代码质量方向符合要求；最终测试、类型检查、机械规则及实际 diff 仍由实现阶段验收。

## Release verdict

**APPROVE — `docs/plans/session-prefix-stability.md` R12，全范围独立方案复审通过。**

- **Audited revision:** R12
- **Full scope:** yes
- **Blocking findings:** none
- **Plan release:** APPROVE

主代理可原样记录本轮 verdict，将 R12 设置为 `Status: approved`、`Approved revision: R12`、`Implementation allowed: yes`。

本次批准仅适用于 **R12 方案**。最终实现及待提交 hunk 仍须通过独立实现审计。
````

## 23. Implementation Evidence

R10 已实施部分继续保留：原提交 `10628cc1d0` 的生产6文件240行、测试3文件153行；Prompt 174 pass/15 skip、相关五文件235 pass/1 skip、规则和迁移53 pass、原始反馈7 pass；固定快照类型、Guard 和逐文件 blob 已核验。原始日志为 `D:/Temp/opencode/session-prefix-r10-verification.log` 与 `D:/Temp/opencode/session-prefix-r10-isolated-verification.log`，完整历史证据见原提交 §23。

R12 已应用到主工作区，并在基于 `10628cc1d0` 的固定副本 `D:/Temp/opencode/prefix-r11-verify` 验证。增量只改 prompt/compaction/context-epoch 三个生产文件和既有 prompt 测试；复用已安装依赖，保留同路径并行修改，尚未撤回或提交。

`bun test D:/Temp/opencode/oc-compaction-inherit-r11.test.ts` 在原工作区捕获4项真实失败：Astra/Persistent、Astra/high、普通模型/high、手动摘要均从用户模型切到 compaction agent 的 `gpt-5.4-mini`。同一命令在隔离候选中5 pass/0 fail/25断言，包含完整前缀、Persistent 正文、有效档位、手动未发选项和 high→Persistent 的原始首档。

隔离三生产文件的原 Guard 已运行，0错误/0提示。主工作区 `bun typecheck --incremental false` 通过；隔离候选 `bun typecheck --incremental false --preserveSymlinks` 通过。初始隔离目录缺少包级 SDK 链接，误用根目录 SDK，产生 ultrafast 类型差异及缺少 configuration_update 的探针失败；链接到本机同一包级依赖后5项和类型均通过，未安装依赖或更改生产源码消除环境问题。

R12 追加实验：同一外部夹具先 high 建首档，再发送 Persistent 或 high，确认 input=86000 触发原 95% 路径；在下一条反向切档时同时挂住工作和摘要响应，检查实际摘要的顶层、最后配置和模式正文。旧候选2 fail（期望 high 实收 disabled；期望原始 high 顶层实收 disabled），修订后 `bun test D:/Temp/opencode/oc-compaction-inherit-r11.test.ts` 共7 pass/0 fail/33断言。`bun typecheck --incremental false --preserveSymlinks` 和原三文件 Guard 均通过。此段记录实施前的隔离验证。

永久测试在原实现运行得到3 fail：摘要仍为xhigh，切档摘要缺少目标配置。应用R12后三项均通过，19断言。类型检查指出两处测试输入为unknown，改用既有Schema解码，未增加生产判断。

最终回归发现一个旧测试仍假定摘要使用另一个较大模型。按新的同模型要求改写该既有测试：断言摘要及工作请求均为原Astra，并保留返回角色和档位验证；没有修改预检、截断或超限处理。原system/instruction测试保留。

| 检查 | 工作目录与命令 | 结果 |
| --- | --- | --- |
| Prompt完整组 | 固定副本/packages/opencode：`bun test test/session/prompt.test.ts` | 174 pass、15原有skip、0 fail，923断言 |
| System、AGENTS、存储 | 同目录：`bun test test/session/system.test.ts test/session/instruction.test.ts test/storage/session-context-migration.test.ts` | 53 pass，170断言 |
| Compaction、native、processor、Goal、Task | 同目录：`bun test test/session/compaction.test.ts test/session/llm-native.test.ts test/session/processor-effect.test.ts test/session/goal.test.ts test/tool/task.test.ts` | 235 pass、1原有skip，1014断言 |
| 原始实际请求反馈 | 同目录：`bun test D:/Temp/opencode/oc-compaction-inherit-r11.test.ts` | 7 pass，33断言 |
| 类型 | 同目录：`bun typecheck --incremental false --preserveSymlinks`；主工作区包目录：`bun typecheck --incremental false` | 通过 |
| 规则及格式 | 固定副本根目录：`bun script/guard/check.ts . --files packages/opencode/src/session/compaction.ts,packages/opencode/src/session/context-epoch.ts,packages/opencode/src/session/instruction.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/prompt.ts,packages/opencode/src/session/system.ts,packages/opencode/test/session/instruction.test.ts,packages/opencode/test/session/prompt.test.ts,packages/opencode/test/session/system.test.ts`；`git diff --check` | 0错误、0提示；格式通过 |

共462项包内通过、16项原有跳过，另7项实际请求反馈通过。完整过程（包括红灯、旧预期失败及修正后结果）保存于 `D:/Temp/opencode/session-prefix-r12-verification.log`。本任务完整待提交diff为 `D:/Temp/opencode/session-prefix-r12-commit.patch`，不含其他任务修改。实际上游缓存收益未在线测量。

提交方案：当前 HEAD 为 `10628cc1d0`，用户允许把该提交撤回暂存区并重建。待 R12 实现审计通过后，核对 HEAD 仍为目标，再执行软撤回并仅暂存审定 hunk 与本计划；保留其他未暂存修改，不将并行的 token/LLM/processor 估算改动带入提交。不 amend、不跳过钩子、不 push。若 HEAD 已推进，先保留现状并按目标提交范围处理，不能撤回后续提交。

## 24. Implementation Audit Record

R10 的三次实现审计调用均来自 `ses_d3d74bf3fffeeFdXbGe6pgHlO1`；B-12 原始证据缺口、B-13 并行工作树身份已在固定快照解决。原文 release verdict 如下，R12 必须另作全范围实现审计。

````text
**BLOCK — R10 实现审计第 1 轮，仅 B-12 验证门禁待完成。**

请授权在 `packages/opencode` 复跑相关测试、原始反馈夹具和非增量 typecheck，并核验既有 Guard、红灯记录的原始输出。历史工具输出检索被权限审查拒绝，本轮已停止该检索路径。

当前完成了全范围静态与 Git 差异审查；测试、类型检查及 Guard 的执行结果尚未独立确认。
````

````text
**BLOCK — R10 实现审计复议。B-12 的证据缺口已补齐，B-13 阻止当前工作树放行。**

下一步应固定本任务的待交付快照，再复跑完整 Prompt 组、原始反馈、类型检查和 Guard。其他任务的改动保持原样。
````

````text
**APPROVE — R10 全范围独立实现复审通过。**

批准对象为 `D:/Temp/opencode/prefix-r10-verified` 中已核验的九个源码、测试文件差异，以及 canonical plan R10；B-12、B-13 均已解决。

主代理可以原样记录本轮 verdict，将状态推进到 `verified`，再按用户授权提交对应 hunk，并核对提交中的实际差异与本次审定内容一致。

本审计未执行提交；真实服务端缓存收益未在线测量。
````

### R12 实现审计 · ses_d3aa653dbffekXurXvyPtZzxKk

同一任务两次调用；第二次补齐完整用户原文并核对最新增量限制。两次原始 verdict 如下。

````text
## Blocking findings

No blocking findings.

R12 已解决 B-14：摘要在保留历史之后追加当前目标配置与模式正文，既有首档冻结逻辑继续生效；摘要路径不提交主会话状态或预算。

## Non-blocking findings

无新增非阻塞问题。

## Follow-up

保留 canonical plan 中的两个独立事项：
- 其他后台任务的收件与取消策略。
- V2 提醒。

两项均不纳入本次修改。

## Rejected speculation

不要求新增模型可用性检查、自动降档、压缩终止条件、截断策略或备用成功路径。用户已接受的极端输入风险保持原范围。

## Requirement and traceability coverage

已按 canonical plan §1 的完整需求，覆盖全部九个代码／测试文件的实际 diff，并对照固定基线及其后的独立变更。

| 行为 | 已核验的实现与验证 |
|---|---|
| Persistent 发送边界、历史保留、单句退出 | `context-epoch.ts:183–221` 的候选／提交分离，`processor.ts:1246–1279` 的预检后回调；真实出站请求和拒发测试 |
| 摘要沿用模型、档位及首档 | `compaction.ts:428–429`、`:520–545`；`prompt.ts:1858–1915`；包含双向切档、手动摘要及公共前缀断言 |
| 压缩续接继承附加指令 | `prompt.ts:1918–1925`；连续溢出、缩尾及期间新输入测试 |
| Goal 两处续跑继承完整选择 | `prompt.ts:2186–2193`、`:2266–2273`；普通档、附加指令清空及中断恢复测试 |
| AGENTS.md 生命周期 | `instruction.ts:109–172` 复用目录级 `InstanceState`；同实例、跨目录、实例重建测试 |
| 85% 提醒位置与生命周期 | `context-epoch.ts:223–241`、`prompt.ts:2501–2506`；模型往返、低水位隐藏和压缩换代测试 |
| 范围与额度 | 实测 **6 个生产文件、239 行；3 个测试文件、172 行**，满足两类上限 |

已直接核对原始红绿日志和最终验证输出：包内 **462 pass、16 skip、0 fail**，另有 **7 项实际请求反馈通过**；类型检查、九文件 Guard 和 `git diff --check` 通过。本轮执行只读 Git 核验，测试结果来自直接读取的原始日志，未独立复跑。

## Primary-path and fallback verdict

**通过。** 工作请求与摘要继续使用既有 SessionPrompt → LLMRequestPrep → Processor 路径。新增状态分别归属 Context Epoch 的发送提交与提醒位置职责；没有新增失败后的备用成功路径。

旧 `goalVariant`、临时 85% 布尔标志、摘要 Astra 全量过滤和准备时直接提交逻辑均已移除或替换。

## Code quality verdict

**通过。** 九个文件的 blob 与交付 patch 一致；实际变更符合 R12 的职责、范围及额度，未引入新的公开协议、依赖、迁移、类型抑制或需求外生产分支。

## Release verdict

**APPROVE — R12 全范围独立实现审计通过。**

批准对象仅为：
- `D:/Temp/opencode/prefix-r11-verify` 中已核验的九个源码／测试文件；
- `D:/Temp/opencode/session-prefix-r12-commit.patch` 对应差异；
- canonical plan `session-prefix-stability.md` 的 R12。

主代理可原样记录本轮 verdict，并将该审定版本推进至 `verified`。共享工作区中的其他修改不在本次批准范围内。
````

````text
## Blocking findings

No blocking findings.

完整原始需求已与 R12 核对。九个源码／测试文件的 blob 均与上一轮审定内容一致，补充的原文未改变本次实现的行为范围。

## Non-blocking findings

无新增项。

## Follow-up

继续保留两项独立事项：
- 其他后台任务的收件与取消策略。
- V2 提醒。

## Rejected speculation

不新增模型可用性检查、自动降档、压缩终止条件、额外截断或过滤。用户已接受的极端输入风险保持原处理边界。

## Requirement and traceability coverage

全部六个行为仍由已审阅的生产路径和测试覆盖：

| 行为 | 核验位置 |
|---|---|
| Persistent 发送后生效、保留历史、单句退出 | `context-epoch.ts:183–221`、`processor.ts:1246–1279` |
| 摘要沿用实际模型和档位，包括 Persistent | `compaction.ts:428–429`、`prompt.ts:1858–1915` |
| 压缩续接继承附加指令及选择 | `prompt.ts:1918–1925`、连续溢出与缩尾测试 |
| Goal 两处续跑继承同一上下文 | `prompt.ts:2186–2193`、`:2266–2273` |
| AGENTS.md 跟随目录实例生命周期 | `instruction.ts:109–172`、实例重建测试 |
| 85% 提醒按模型保留位置 | `context-epoch.ts:223–241`、`prompt.ts:2501–2506` |

本轮额外用 Git 核实了最新增量限制：

| 项目 | 原暂存版本对应提交 `10628cc1d0` | 当前 R12 | 变化 |
|---|---:|---:|---:|
| 生产修改量 | 240 行 | 239 行 | −1 行 |
| 测试修改量 | 153 行 | 172 行 | +19 行 |
| 生产文件数 | 6 | 6 | 不变 |
| 测试文件数 | 3 | 3 | 不变 |

满足生产不增长、测试增长最多 20 行，以及原有 **6 文件／240 行、3 文件／180 行**上限。

## Primary-path and fallback verdict

**通过。** 工作请求、摘要与自动续接继续复用既有请求准备路径；发送状态由 Context Epoch 在处理器放行后提交。没有新增备用成功路径或第二套提示缓存。

## Code quality verdict

**通过。** 当前文件与已核验的完整 patch 一致，原红绿测试及验证证据继续适用：包内 **462 pass、16 skip、0 fail**，实际请求反馈 **7 pass**，类型检查、Guard 与差异格式检查通过。本轮未重新执行测试。

## Release verdict

**APPROVE — R12 全范围独立实现复核通过。**

批准对象为 `D:/Temp/opencode/prefix-r11-verify` 中上述九个源码／测试文件、`session-prefix-r12-commit.patch` 对应差异，以及 canonical plan R12。

主代理可记录本轮 verdict，推进至 `verified`，再按原授权提交审定内容；共享工作区其他修改保持原样。
````
