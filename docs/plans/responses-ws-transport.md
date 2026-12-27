# Canonical Implementation Plan: Responses WS 会话增量续接（Feature B）

> Status: verified
>
> Revision: R15
>
> Approved revision: R15
>
> Audit mode: full-scope
>
> Requirement source: msg_2af3f08ed001Ju5cq2ndyYgkc5、msg_2af44f4a3001G8QobWwvn2NAQg 及 §1 后续更新
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-28

唯一实施依据。固定基线 `56b17ec2645892225e3647aeb2274b7e53c4c87b`，即 `beace635893` 直接父提交。软撤后的新任务使用同一固定基线；历史批准不授权本轮实施。
用户已授权退回那一个未发布提交；已执行一次 soft reset，旧内容在 index。本次按从父提交起的全部差异审计、验收和提交。
## 1. Verbatim Requirement
> msg_2af187e5105e03pmI53f4BsinR
> 就是你增量续接接了几个呢？就是因为我现在担心的是这样，比如说compaction结束了，OK，它就写缓存了。但是在结束之前，如果你增量续接，那其实本质上它不会有什么问题。或者说这个本身缓存大概率会两个分支都会命中的，因为两个分支这时候都没有写缓存。所以我在担心的是一个结束了，另外一个会不会受影响？
>
> msg_2af18be380010CIQ1ykgxs5Z9E
> 当前我们Feature A的相关内容已经实现完了，我们目前应该考虑Feature B的相关内容。你可以完整去Read Only看一下。生产大概修改多少个文件，测大概修改多少生产行，也就是增删合计。然后这个测试大概修改多少个文件，修改多少行。同时你要注意按照Pony Tail的原则。就是能LTS的，能Long Time Serv- Long Time Support的就Long Time，避免说让一些东西你过度加一些各种门禁啊，等一些东西，适当保持部分的泛化性，也就是一些东西本身能从根源处让它享受到普适性的收益，就避免局限性的去压在部分的一些Provider压在部分的一些这个什么什么一些东西啊，就是避免去增加我们基线不具有的一些这种一些门禁Gate断言，或者说这种什么额外的这种过度的逻辑判断。
>
> msg_2af3f08ed001Ju5cq2ndyYgkc5
> 你可以验证，然后验证完之后，针对于你所说的什么Response WebSocket通用化，我不知道你到底如何实现，是说把这个判断逻辑移除掉是吗？还是说怎么样？反正我的理解是，我没有必要完全说只限定在Openai Provider上去进行，然后我们也不应该再去进行过度的额外的什么试探呐、嗅探呐等等这种逻辑。按照我的理解，我希望针对于问题一这个东西，以10行以内的生产代码修改，就能够解决这样这些东西，而且能够稳定解决。不应该说我新增一个东西，我还要再去搞很多逻辑内容才能去得到收益。而且还不能说让它去产生一些问题，就比如说不能说让我们每次请求，假设它去协商，如果协商失败，它不应该说直接报错，而是说按理来讲，它应该有自动降级到HTTP的逻辑。
>
> msg_2af44f4a3001G8QobWwvn2NAQg（最初工作流及旧预算，已由本轮合同及后续预算替代）
> 要求生产代码修改文件数量不超过5个文件，增删行数不超过300行。测试代码修改文件数不超过两，3个文件，增删行数不超过320行。
>
> msg_2b19b8204001vAo4fil3wI8MgH
> 继续，完整清晰仔细思考，同时你的修改不应该过度地去调整一些什么Helper啊什么各种一些逻辑，我希望你的整体的调整的逻辑保持尽可能地对。我们的既有接口啊等等逻辑保持较小的修改性，同时尽量避免过大的增加逻辑，而是说考虑旧与既有的逻辑能否复用，能否复用就使用。然后同理，如果旧的接口按理来讲已经不适用，且需要的内容生产也可以去完整替代成你的东西，那你可以直接做替换并且做接线即可。按照Polly Tail的原则，不应该让里面，也不应该让一些东西里面存在两种执行相近功能的这种行为模块。不应该增加用户没有要求或者说严格声称的一些任何Gate，或者任何断言，任何使得我们内容无法享受到持久性收益的东西，或者泛化性收益的东西。就比如说用户说的是你看看这个东西能不能增加一个什么，或者说调整修改一下既有的机制，然后你只在A上去做了一个修改，你没有在B、C、D上都泛化性的、根源性的进行修改，也就是你只断言了A，这是错误的逻辑，不应该判断A、B、C、D任何一个逻辑，而应该让A、B、C、D天然地享受到相应的收益。
>
> msg_2b2941ca1001DZvRorJoR35GLo
> 你可能要重新提交，我们重放了rebase的工作树
>
> msg_2b3d55664001XCiTl56Dfuv17O
> OK，我有一个问题，你当前实现这一套逻辑是，就是能有什么作用呢？就是帮助我们的，就比如说你当前这套逻辑直接，比如说我们之后编译，那它针对于我们当前已经部署的SmaRK这个Provider，它能够去使用对应的WS这个逻辑吗？然后同时使用一些压缩啊等等一些逻辑吗？就是同时是复用那个什么那个previous ID这种逻辑。我指的压缩是请求体压缩，也就是WS里面自动压缩传输。同时回答字数不要超过1000字。
>
> msg_2b3defc7e001ZWljuCCMWKJKCj
> 为什么你不实现呢？我请问我们最开始的需求是什么呢？不就是完成Feature B吗？我当时明明选择的是落到仓库，我没有说后面的东西，所以是你自己把你的选项狭窄化了，我并没有看到你选项中的其他你所生成的内容。那当然，那既然这样的话，我请问你现在的上一次的这个生产代码大概修改了多少行？按照我的理解是10行以内，对吗？
>
> msg_2b3e28244001d022sADNVDU95g
> 我请问Open Code的上游到底是如何实现的这个WS？上游有没有实现WS？同时上游有没有实现这个Previous ID？
>
> 我再说一遍， Upstream，不要看其他的分支。
>
> msg_2b3ed2311001wUWKWn1l3bvSpA
> 不要告诉我相应的内容是否存在重构和替换关系，不能简单相加。我不管，我就要问，上游的这些Commit移植到我们这本地，需要修改多少个生产代码？大概以及需要去大概修改是多少个删除代码。哦，说错了，需要大概修改多少的生产以及多少个测试。以及多少个文件生产，以及多少个文件的测试。不要告诉我什么架构不一样，那你就签到对应的架构，就是完整一致。不要自己加额外的实现，不要自己加额外的界限。给我看一下行数，不要告诉我什么最值得参考，我不管，我不要。
>
> msg_2b4a2c3570015IaUl1Q6feEvx3
> OK，我的理解是你当前。
> beace635893
> Responses WS
> （Prod +81/-37，Plan 1,859 行，R1→R5）	用户原话（见
> responses-ws-transport.md:22–29
> ）：去掉只限定 OpenAI Provider 的判断、不要嗅探/不要加未要求的限定，约 10 行解决。
> 实际结果：被审计员 B-01~B-11 打了 5 轮，硬逼出 Node AsyncLocalStorage（
> ws-pool.ts:8–11
> ）、mode: "session" | "codex" 双轨分叉、Hash.sha256([url, headers]) 握手指纹校验（
> ws-pool.ts:255
> ）、session/llm.ts 直接耦合插件内部（
> llm.ts:36
> ）、provider.ts 遍历插件列表做 isCodexAuthPlugin 私有方法嗅探（
> provider.ts:2328–2333
> ）。
>
> 你可以看到你的部分改动呢，其实本身也是过度了，或者说没有必要了。然后同时我的希望是说没有问题，之前我跟你说的那个尝试移植的那些东西呢，你也可以参与考虑上。然后同时请注意你的这个整个移植过程呢，要符合GUARD以及GATE的相关逻辑流程。也就是我授权你对生产代码的修改数量为20个文件，测试代码的修改数量为10个文件。修改生产代码的修改行数呢，不大于1600行，测试代码呢，不大于1600行修改。我希望呢，有一些逻辑按理来讲，它们是很冗余，或者说不应该去再去做额外的过度的一些调整以及添加的。所以我希望你也可以考虑说，按理来讲，很多内容其实可以被有效的优化掉，以及避免去提高复杂度的。你尤其像是测试中的一些东西。保持测试，各个测试之间的这个，这个相对独立，或者说不是相对独立性，就是他们之间是有各自的这个使命的，不要过度去耦合。然后像是生产代码，我觉得你当前可能也实现的过重，其实没有必要实现这么多的。而且大部分的内容可以抄代码的就去抄上游的这个状态机制，不要过度进行自我的实现。那我当前去睡觉了，我希望你自行有效的完成这样的任务。我认为当前的任务是很好完成且可以有效完成的。你可以把你的那个commit去撤回到工作区，然后去进行完整的一个修改调整。你可以避免使用question进行ask我。因为我在睡觉，我希望你稳步有效的推进，这不是什么不可以，或者说完全推进不了的任务。所以你不应该去参与到block。如果部分逻辑你发现它实现起来问题很多，那我认为你应当优先考虑说，把那些逻辑去精简优化掉，或者说去调整优化掉，因为它本身不是用户所关心的东西。然后现在按理来讲，你的plan啊什么东西都应该是完全重写的。所以之前那个plan如果你想去要的话就可以要，不要的话就是被废弃了。或者也是要的，你可以把之前那个plan去改个名字，然后或者说移除掉，然后你重写下来那完整的plan内容。要求你的修改内容满足GATE。
>
> msg_2b4a3f0a5001a4N63RrHTmagW3
> 清晰有效的完成任务。如果部分内容难住了你，你可以降低复杂度。同时用户授权你，你可以在现在就写入，说本次，或者说本任务的这个审计上限呢，是可以反复6轮往上加，譬如12 18 24；但我对你的希望是，你在6轮以内完成相应的任务。
>
> msg_2b4a4237a001mGYYLwbicDTvOc
> 我去睡觉了，无论如何，你的任务是完成任务，而不是卡在那个地方，因为一个Gate，因为一个什么东西。
>
> msg_2b4a44fb1001UbqpUKBhgvLurv
> 不要question我了，我要睡觉了。
>
> msg_2b6f6ebcf001A3NKi5YED7xAp4
> 现在整体是这样的，你既然已经修改了这么多东西，但是现在我们的GUARD以及Gate进行了更一步的要，新一步的一些要求。它的要求是说你尽量降低你不必要的一些复杂度，并且降低用户原文中没有出现的一些这个验收标准的一些，或者说你故意加的一些门槛等等东西。所以你现在需要做的就是将你的Commit撤回到暂存区，然后再次进行检查、调整、验收以及进行Commit出去。你可以将其精准撤出来，但是按照我的理解，当前工作区的除了修改那个Prompt等等的一些东西，那其他的这些东西呢，就是就是其他的这些修改案例来讲，它都会被撤出来，所以我看了一下，当前是5个提交，你可以把5个提交都撤回到这个暂存区，因为它们本身都是需要去调整的，就是，当然你只需要调整你的部分，然后我会让另外一个调整他那部分，你就直接把5个Commit都撤回到暂存区即可。

当前用户 GOAL 合同（generation 3，替代原流程）：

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

以上是会话中的原始要求、合同与实质更新。最终目标覆盖前面的只读估算、仅接入 WS 的解释、旧预算和回答长度。
本次生产最多 20 文件、测试最多 10 文件，各自增删和 ≤1,600 行，包含保留的旧 WS 工作。授权包含审计、验证和提交，禁止询问。

> 来源：本会话 R9 送审中止后用户连续三条原文，依次优先于旧范围。
>
> 不要去给我搞什么东西，我已经说得很清楚，这是工具工具background搞什么权限风险？他妈机器人就有东西，你不要去动，不要去修改。用户没有说的任何的风险内容，你都不得把它视为验收标准，也不得加test用例，不得修改test用例。
>
> 你自己实现的垃圾逻辑，自己实现的垃圾的一些要求断言，你自己给用户创造的需求，请你全部给我移掉。
>
> 而且你的任务明明是WS相关内容，谁让你去处理工具和Background的呢？没人让你去做这些东西啊，你在干什么呀？我完成任务，说的很清楚了，不要去搞什么垃圾的逻辑。网络层网络层网络层不要去调整其他东西。
## 2. Explicit Non-Goals
只调整 Responses 的网络收发。工具、后台任务、权限、压缩工作流、投影、模型、提示词、持久化和 LLM 业务错误分类均沿用父树。旧轮次提出的非用户风险不作为验收条件或测试依据。无新增用例。由本任务引入的业务逻辑、额外断言与专门测试全部撤回。只保留两处已存在且由明确网络需求直接改变的线缆预期与导入迁移。保留其他人 staged/unstaged 内容，不部署、不推送、不访问线上业务数据。

## 3. Repository Context
- 根、O、O/test、O/src/session/llm、L 的 AGENTS.md，CONTEXT.md 及 docs/adr/{README,0001-triage-labels-and-team-assignment-coexist}.md：Core 不能反向依赖 O；包内测试和类型检查；会话 ID 由现有请求头提供。分诊 ADR 不定义运输。
- `.opencode/{policy/first-principles-engineering.md,templates/canonical-plan.md,skills/first-principles-planning/SKILL.md}`，`script/guard/{README.md,rules,structural,shape,syntax,semantic,size,check,gate,affected-rules}`、`.husky/{pre-commit,commit-msg}`。当前 Guard 及规划文件由其他任务维护。

## 4. Files and Evidence Read
O = packages/opencode，C = packages/core，L = packages/llm。默认包内 src、ts。固定父树和隔离候选相同路径。历史审计只作记录。
| 来源 | 证据与用途 | 类别 |
| --- | --- | --- |
| O `provider/{provider:298–380,1747–1796,2028–2085,2277–2298,2528,alias,error}`，`plugin/{index,openai/{codex:280–376,447–469,595–602,ws,ws-pool,README.md}}` | 默认 SDK、自有 fetch、认证、代理、池与失败处理 | observed |
| O `session/{llm:36,125–130,277–303,382,llm/{request:203–227,native-runtime:130–202,native-request,ai-sdk},message-v2:1787–1825}` | 已有出站头、两类运输注入与原错误消费，迁移既有网络头和标题网络标记 | observed |
| C `effect/{app-node-platform,app-node}`, `network-proxy`, `session/runner/{model,llm:393–403,850–858}`, `util/record`，C/O package.json、bun.lock | 会话头、模型 fetch 和应用 scope、原代理路由、ws 依赖 | observed |
| L `protocols/openai-responses`, `route/{client,executor,transport/{http,websocket}}`, `provider-error`；`node_modules/{effect/src/unstable/http/{FetchHttpClient,HttpClient},@types/ws/index.d.ts,@ai-sdk/provider/dist/index.d.ts}` | 上游框架提供请求、SSE 和错误入口；无需并列实现 | contracted |
| §18 套件及各包 preload，§8 D 临时回放，§12 比对文件 | 线缆断言、隔离副本、撤销边界 | observed |
| 官方 upstream `https://github.com/anomalyco/opencode.git` refs/heads/dev 固定对象 `4d7244e6c1836c933968f602838a8d38457bc293`，`packages/ai/src/{protocols/{open-responses-continuation:88–175,201–270,open-responses-channel:44–146},route/transport/websocket-pool:320–410,419–545}` | 请求可比项、完成 ID、拒绝后重发原请求；只按此 SHA 取证 | observed |

## 5. Current Behavior
原始父树 O 的通用 SDK 用 timeoutFetch，WS 入口只在 Codex loader 内。Native/Catalog 用模型 RequestExecutor 的 HTTP 客户端。现有插件池能复用连接，却在每轮发送全部 input，握手失败也先消耗流内重试。已撤回的旧实现混入业务归属和错误分类；只保留网络语义。

## 6. Supported Input Domain and Reachability
| 输入 | 生产者、上游保证、路径及 owner | 分类 |
| --- | --- | --- |
| 已有会话的流式 POST /responses | SDK 传字符串，Native/Core 传字节；网络入口识别 URL/方法、stream 和现成头 | observed |
| 普通调用、另有用途、无可用会话、标题或忙碌 | 已有 x-opencode-session-id、x-session-affinity、session-id 和内部用途/标题头；请求本地标题位与原直接调用头 | contracted |
| 模型完整历史、追加、变更、显式父 ID/会话 | 既有模型准备负责完整请求，WS 根据真实连接上的完成帧编码后缀 | observed |
| 升级、连接复用、进度、服务拒绝和取消 | ws + Fetch/AbortSignal；池承担协商，原 Provider 控制期限、代理 | contracted |

## 7. Required Invariants
仅下列用户要求及原网络接口约束。本表覆盖所有当前验收条件。
| ID | 行为 | 来源与验证 |
| --- | --- | --- |
| I1 | SmaRK 等兼容 Responses 的默认调用无需提供方白名单或探测；WS 握手失败当次自动 HTTP，同会话同用途后续免重复握手 | §1；T1、T2 |
| I2 | 初次全量；符合协议的后续轮次自动带上一完成 ID 和新增输入。主线和已有不同用途分别续接。压缩帧由运行时和上游协商 | §1；T2、T3 |
| I3 | 保留网络自身的鉴权、期限、路由、流式交付和既有清理。只调整网络，不增加其他业务规则和用例，按预算验证后只提交本任务 | §1；原套件、§18–19 |

## 8. First Divergence and Root Cause
- I1：O provider 的缺省请求及 C 模型客户端没有通用入口，且插件池混用了升级失败与发送后断流。I2：原低层 attach 总发全部历史，池没有上一完成 ID。I3：上一方案在网络以外另建身份传递及错误规则，按最新原文移除。
- D=`D:/Temp/opencode/ws-lts-56b17ec`。`ws-transport-r8` 为本轮沿用的独立固定父树 worktree，依赖与两个子模块按锁安装。`D/transport8` 本轮更新为首笔网络修复；`D/rev8` 及独立 worktree 更新为目标网络差异。只用隔离 DB、合成请求和现有回放。旧 baseline loader 在插件迁移后找不到 `./ws`，改用 wireBase10 映射两份父树文件。本次复现是行为失败，非导入错误。
- 在隔离树 O `bun test --config=D/wireBase10.toml --timeout 30000 test/plugin/openai-ws.test.ts test/session/llm.test.ts -t "red loop|continues custom Responses|replays the full request"`（D 展开绝对路径）5 红：第二轮 759,027 B，previous undefined，自定义 SDK 走 HTTP。`-t "uses HTTP immediately"` 401 红。相同回放 `network10.toml` 5 绿，首轮 758,994 B、第二轮 112 B 带 r1，含真实自定义 SDK 和用途交叉。首笔 D/transport8 同一 401 预期及其 WS 文件 35 绿。仅复用已有网络回放，未加风险样例。
- 旧实现按新版 Guard 有 10 错误，涉及重复收尾、跨回调状态、间接转出及累计复杂度。独立树本版真实 `bun <主树>/script/guard/check.ts . --files <FILES>` 10 文件 0 错，整批 TS 1,318 行（初次候选）有一次规模提示；两笔按 §19 分开验证。O 首组 154 绿、C 20 绿；§12 撤回清单对父树 quiet=0。用 `mid8check.ts`、`szb8.ts`、`szc8.ts` 核对首笔结构及两笔新增行均长。正式验收另行记录。
- 用户授权的 SmaRK 实验 `D:/Temp/opencode/responses-fork-live/smark-ws-checked-2026-12-25T22-11-27-255Z.json`：198,954 token，758,914 B。两分支各首发全量；8 个显式 ID 后续请求 845–921 B，10 个标记正确。摘要期间主线走两轮，结束后交叉继续，最低热命中 99.8515%。同目录 `probe-smark-codex-{sol-retest-1226,default}.json:340–376` 均先发 codex.rate_limits 和 codex.response.metadata 再嵌套 previous_response_not_found；前者 382–567 全量成功，4–6 有 permessage-deflate，Bun 1.4.4 也在回环协商。仅证明对端能力。
- 对端支持 WS、`previous_response_id` 和 permessage-deflate；字节为 JSON，非线上压缩后流量。

- 复用原有回放，无新建测试。隔离树 O 目录 `bun test --config=D/netIn10.toml --timeout 30000 test/plugin/openai-ws.test.ts test/session/llm.test.ts -t "replays the full request"`，D/cand7 既有通知→拒绝→恢复流，4 绿（上一个候选及本次均已执行）。D/existingNet11.toml 同命令过滤 "isolation owns title"，原 D/actual 里的通用请求路径首轮 1 红 1 绿，移回既有标题头后 2 绿；常规和降级均符合网络行为。D/network10.toml 原 5 条再次通过。O §18 首组 154、provider.test.ts 119 绿。主树 Guard 对修订的三路径 0 错误，TS 预检 0 诊断。O 既有 WS 套件包含 remove，O Plugin 与 Provider 都使用同一 EventV2Bridge（plugin/index:405–414，event-v2-bridge，C event:135,425、plugin/models-dev:180 及 schema/src/v1/session:659–666）。
- O provider/provider:475–503,1171–1230,2215–2293、provider/claudecode:192–244：自有 fetch 和独立客户端都可以绕过池，provider.options.fetch 不足以识别。原 SDK 在 O/node_modules/@ai-sdk/openai/dist/index.mjs:6073–6087 原样交给 fetch 本次 signal，Effect FetchHttpClient 展开 RequestInit。沿原请求携带本地标题位后，D 既有标题回放 2、网络回放 5、通知恢复 4 绿。O 首组 154 绿，原始新分支写法 CC 增量改为只给 SDK 标题复制 signal、Native 直接提供 RequestInit。当前工作树 Guard 隔离全 TS 10 文件 0 错误，整批规模提示 1348 行，两包候选 TS 0 错。
- C ws:129–149 恢复请求返回非成功 Response 时，原有 SDK 错误会带上 status/headers/body，Effect HttpClientResponse:318–329 只交给 transport 一个 DecodeError.cause；故改在这一次网络交接中保留 Response。D 隔离树 C 包执行 `bun test --config=D/httpWire14-core.toml --timeout 20000 test/session-runner-model.test.ts -t "notified delta"`，使用 D/cand7 原样现有网络回放，完整重发取得 400 的两例从 Transport 变为既有 InvalidRequest，2 红转 2 绿；回放覆盖相同 Response 交付，不代表线上发生过失败。只用原回放，不改或新增测试。L 原 HTTP/Responses 86 绿，L typecheck 与 O/C 临时类型通过。临时 Stream.catch 触发 fallback，改 tapError 严格保留错误通道；Effect.asVoid 统一回调返回。首次只选 4 模块少了调用者而报 owned-cc，完整 TS 12 模块 0 错，L 最后两模块重查 0 错。§8 主回放、通知和标题 5+4+2 绿，修正 O 出站装配的单笔新增行均长 55.83→46.00。
- C 目录 Bun 本地网络实测：第一次 WS 得 r1，追加请求收通知后 ID 被拒，第二次 upgrade 得 426，实际只发 1 次 HTTP POST，返回 400。SDK 错误状态和 cause 的原 Response 状态均 400、正文同为 400 body。§8 的已存 400 回放 2 绿、通知后拒绝 4 绿。最终候选 O/C 临时类型与当前完整 TS Guard 通过（12 模块 0 错、1 条整批规模提示）；L 未再改动。仅确认实际网络交付，未新增风险测试。
## 9. Responsibility and Seam
O Provider 负责默认 SDK fetch，Codex 保留已有鉴权重写；C app-node-platform 仅为模型请求提供默认 fetch。WS 池知道连接、请求和实际响应，负责复用和续接。调用者仍提交完整请求，原 SSE 消费与会话编排不动。回环直接读取实际发出的帧。

## 10. Single Approved Primary-Path Design
1. 将旧插件 ws、ws-pool 移到 C provider/openai，复用原 ws 库、NetworkProxy 和 APICallError。原位置移除。将 Codex 已有标题头替换为仅请求本地的 Symbol 布尔属性，直接调用仍认原 TITLE_HEADER。O 同一网络装配点设置标题位，Native 用 FetchHttpClient.RequestInit，SDK 仅标题在原 transformParams 内以 AbortSignal.any 复制本次 signal 并附位，timeoutFetch 合并期限前将此位带到 init。池在占用前读该位，私有位不写出站头，也不要求自有 fetch 消费。PURPOSE_HEADER 既有逻辑原样保留。Core 依赖清单与锁声明已有 ws 和类型。WS 断流沿用可重试错误语义，Core provider/error 的 ResponseStreamError 以 APICallError 构造 message/cause 和 isRetryable，不传请求体，URL 为空。O 原错误模块原样保留。
2. 现有 app-node-platform 以 acquireRelease 管理池，RequestExecutor 在原 HttpClient 的合并上下文接入缺省 Fetch，调用级覆盖优先。SDK key 算完后、timeoutFetch 之前只补缺省 fetch；保留自带 fetch、代理、原始信号与超时。删除 Codex WeakSet、私有方法识别和无凭据特例，auth.loader 沿用凭据路径。内置 Codex 启用 WS 时按插件复用一池；OAuth 的 URL/token/账户与 residency 改写后进入同一工厂，复用插件清理。O Provider 的共享 WS 注入点通过原 EventV2Bridge 订阅既有 SessionV1.Event.Deleted 复用同一 remove；订阅跟随服务作用域。沿用原有网络头和连接回收职责，不引入新的业务状态。
3. 仅按已有头、用途和 URL 定位连接。一次构建 Headers，先读归属再清内部头。标题、无会话、已降级、忙碌直通原 HTTP，不预先解码大正文。仅目标 POST、流式 JSON 尝试 WS；字符串或 Uint8Array。复用 OPEN 连接比较已有年龄和实际握手头（Effect 改变 b3、traceparent，不参与复用比较），换连清掉旧快照。
4. 原代理和 beta 头不变；用 node:events.once 和原 timeout/AbortSignal 等待握手。非取消的升级失败直接发原 HTTP 请求一次并记住；取消照传。沿用原空闲和最大年龄、streamRetries、1009 及连接上限策略。WS 事件属性接收帧，取消与中止共用清理，完成、断流及取消共用 release，移除重复状态写入。
5. 复用官方可比投影：比较除 type、input、父 ID 外的字段，max_output_tokens 比有无；函数实参按 JSON 值、自定义调用按原输入、推理按摘要和密文、assistant 按正文和 phase，其他用 isDeepStrictEqual。显式会话、显式 ID 或非数组沿用调用者。终帧默认取 output，缺项时以 output_item.done 重建，同 ID 推理用已交付的 done。已流出但无法还原的输出不作前缀。只保留最近成功完成的有效 ID、可比前缀及参数；严格追加才发 ID 和后缀。
6. 每个原始帧仍按 SSE 交付进度，池将 done 交作 completed，低层原样，保留 [DONE]。自动增量在输出前遭上游明确拒绝（父 ID 失效、连接限额或无明确码的 400 invalid_request_error，沿用现有超限识别）时用同一发送入口换连，完整体只提交一次。首帧前沿用首事件 Promise；已发通知则在同一个流衔接新正文。保留取消，HTTP 或流错误按原网络接口交付，不扩展到业务分类。
7. 对通知已交付后完整重送取得的失败 Response，在既有 APICallError 的 cause 保留这份 Response，用 Promise.allSettled 读取 clone 的可选 SDK 正文，仅履约时附正文；原失败 Response 始终在 cause 中，无法读取的正文不能盖过已知状态，仍抛同一 APICallError，普通 WS 错误、首次握手降级和初始 HTTP 错误不改。L 仅改网络交接：导出既有 executor.statusError，transport/http 在原 mapError 前用 Stream.tapError 识别 DecodeError 的 Error.cause 为 Web Response，用 HttpClientResponse.fromWeb 和原请求、当前脱敏配置调用同一 statusError。其余错误原样进入 mapError，不改分类、权限或重试，不捕获为成功，不引入新协议解析或状态。
8. 使用 §12 清单撤掉本任务越界工作。其他任务文件从始至终不进入补丁。无新增业务状态、协议开关或测试用例。

## 11. Secondary and Replacement Path Inventory
| 路径 | 分类、成功、决策面估计 | 处置 |
| --- | --- | --- |
| WS 全量/增量 | primary contract，实际响应，65% | 同一路径两种编码 |
| 自有 fetch、非目标、标题、忙碌 | 原 pass-through，取原结果，10% | 保留 |
| 升级失败 | 用户明确要求 HTTP，真实结果，5% | 同会话记忆 |
| 自动增量未输出即拒绝 | 协议内重发原请求，取实际结果，10% | 只一次 |
| 既有连接失败、取消及释放 | 原 compatibility，10% | 沿原流内重试预算与失败处理 |
| 探测、预热、竞速、诊断成功 | forbidden，0% | 不引入 |

## 12. Workaround Deletion and Replacement
- `bb65d95ce9e9` 上的五笔已按授权一次软撤，HEAD 回 `56b17ec2645`，前后 write-tree `3add99b098dfd5c0001efad59869d92eedb2205e`、未暂存 patch-id `daac8507c9d7c8870766a7a943758f3de0aee195` 相同。仅 `d9927d655ce2`、`c301a8b618b7` 是本任务，另三笔及其他人工作不动。
- 对已核实内容等于撤回两笔、且无别人修改的下列 10 条路径，精确恢复原父树内容及索引：C `src/{permission/reviewer,session/compaction,session/projector}.ts`、`test/session-runner-model.test.ts`；O `src/{permission/reviewer/service,provider/error}.ts`、`test/{permission/reviewer-service,session/processor-effect}.test.ts`；L `src/protocols/openai-responses.ts`、`test/provider/openai-responses.test.ts`。不实施旧 R9。恢复仅撤本任务，不提交这些空差异。
- O session/llm 去掉旧方案额外的会话、用途元数据，避免业务身份接线。只为既有标题分流替换网络标记。移除旧 Codex 私有识别、冗余多池和手写头归一化。WS 不加自设的 trigger、握手删除控制器、错误补序号。撤掉原先新增的用例，原流内重试测试逐字还原，既有网络测试只留 §15 的网络协议差异。

## 13. Forward Traceability
| 要求 | 路径及文件 | 验证 |
| --- | --- | --- |
| I1 | O provider、codex、C app-node-platform → ws-pool → ws | T1、T2、header-timeout |
| I2 | 原网络头 → ws-pool → ws 比较及完成观察 | T2、T3、原 WS 用途测试 |
| I3 | §12、§15 全路径、NetworkProxy、原 SDK、L 原 HTTP 入口 | T1–3、§8 原网络回放、§18–19 |

## 14. Reverse Traceability
| 概念 | 删除后缺口 |
| --- | --- |
| 共享池及网络路径迁移、作用域和导入 | I1，Core 无法引用 O，单改插件到不了通用 SDK 和 Native |
| 头、URL、期限和释放 | I1/3，WS 连接只在握手发鉴权头，不能跨端点或凭据复用；沿原 Fetch 信号清理 |
| 完成快照、协议投影、拒绝恢复 | I2，单靠 OPEN 不能知道服务收到的历史；直接传旧 ID 无法恢复被拒的追加 |
| 流桥与可重试 APICallError | I3，WS 只给事件，调用者读取 HTTP/SSE；Core 不能反向导入 O 错误类，复用已支持的 SDK 错误入口 |
| 标题位 | I1/3，通用 WS 复用原标题直通，不能让无关网络客户端带上私有头；独立 SDK 可绕开池，故只能在请求本地交付。 |
| 已打开流的 HTTP Response 交接 | I1/3，握手拒绝回到 HTTP 时已发进度的流不能换响应；SDK 读取正文会消耗它。复用原网络错误处理才能传递与普通 HTTP 相同的状态，避免重复发包。 |
| HTTP 记忆、免重复解码 | I1，原握手失败先抛错且后续反复协商，已选 HTTP 不需检查大 JSON |

## 15. File-Level Change Plan
固定父树至终态，§12 恢复为零的路径不计。默认 Git -M 识别为新增和删除，均按全额。
| 文件 | 操作及职责 | + / - |
| --- | --- | --- |
| O `src/plugin/openai/{ws,ws-pool}.ts` | 退出旧网络入口，功能移入 C | 0/379、0/279 |
| C `src/provider/openai/{ws,ws-pool}.ts` | 帧及完成 ID；共用连接、增量与降级 | 332/0、236/0 |
| C `src/provider/error.ts` | WS 可重试 SDK 错误 | 15/0 |
| C `src/effect/app-node-platform.ts` | 模型传输服务和 scope | 16/3 |
| O `src/plugin/openai/codex.ts`、`src/provider/provider.ts` | 认证后接入、默认 fetch | 9/34、21/10 |
| O `src/session/llm.ts` | 网络头导入、标题自有请求位（SDK/Native） | 14/4 |
| L `src/route/{executor,transport/http}.ts` | 原 HTTP 状态入口和传输边界，保持 HTTP 响应 | 1/1、13/2 |
| O `src/plugin/openai/README.md` | 替换旧 WS 不支持续接说明 | 4/29 |
| `packages/core/package.json`、`bun.lock` | 迁移 ws 既有依赖和类型 | 各 2/0 |
| O `test/plugin/{openai-ws,codex}.test.ts` | 导入迁移；仅保留原 401 用例的当次 HTTP 预期 | 7/7、1/1 |
| O `test/session/llm.test.ts` | 仅保留已上线缆的 response.create 与 stream 还原比对 | 4/2 |
| 唯一计划 | 固定父树新增，本轮替换过期设计 | ≤1200 行及 ≤75000 字符 |

## 16. TDD Behavior Slices
| Slice | Red → 最小修复 → Green |
| --- | --- |
| T1 | 父树拒绝升级抛 401 → 修复池协商 → 同会话 3 次 HTTP、1 次握手 |
| T2 | 自定义 SDK 未升级、Native 原线缆不是 create → 既有模型 Fetch 接入 → 原会话测试及自定义回放绿 |
| T3 | 父树重传 759,027 B → 真实完成 ID 和后缀 → §8 同一回放 112 B，拒绝重建。只用已有临时回放 |

## 17. Comments
只解释网络层通知、Effect 追踪头等非显然约束。删除过期标题头说明，不留任务历史。

## 18. Verification
D 与 §8 同。隔离 OPENCODE_DB=:memory:、禁模型拉取、清 OPENCODE_DISABLE_PROJECT_CONFIG/OPENCODE_CONFIG_CONTENT、XDG 数据目录在 D/runtime-*。O/C 是相应包目录。
- O `bun test --timeout 30000 test/plugin/openai-ws.test.ts test/plugin/codex.test.ts test/provider/header-timeout.test.ts test/session/llm.test.ts`，先单独执行 401 及 WS 文件，再执行完整组合。C `bun test --timeout 30000 test/session-runner-model.test.ts test/network-proxy.test.ts`。L `bun test --timeout 30000 test/provider/openai-responses.test.ts test/executor.test.ts`。O、C、L 各 `bun typecheck`。复跑 §8 既有网络回放。
- 根 `bun install --frozen-lockfile --dry-run --offline`，`git diff --check 56b17ec2645 -- <PATHS>`、`git diff -M --numstat 56b17ec2645 -- <PATHS>`，`bun script/guard/check.ts . --files <FILES>` 和 `bun script/guard/gate.ts stop --files <FILES>`。PATHS 为 §15 全路径含计划，FILES 为除计划外用逗号连接的 17 路径。共享环境有无关工作，固定父树 D 独立树用主树当前脚本执行并核对相同 Git patch-id、逐文件增删。检查 §12 路径无本任务差异。同步出现 4db45bd14c 他人 token 提交，其 processor-effect 测试已于我方撤回后单独提交；其他任务同时移出部分暂存，我方新增文件按路径重新 add。固定父树及当前 HEAD 在本任务 17 路径相同。两笔均走真实 hooks。
- 仅 verified 后，先看 status、diff、diff --cached 与 log --oneline -10。精确路径 `git commit --only`、中文多行说明，检查 HEAD、无关暂存对象与工作树，不推送。

## 19. Diff Budget
固定父树到最终：生产 TS 新 3、删 2、改 6，+657/-712；含清单、锁和说明共 14 文件 +665/-741 合计 1406。测试 3 文件 +12/-10 合计 22，新增用例 0。生成仅锁文件 +2。均在 20/10 文件和各 1600 行以内。每笔生产 TS ≤12 文件、净增 ≤300、增删 ≤650。
1. 原 O 插件网络修复：ws、ws-pool、原 openai-ws 测试，及 C 清单和 bun.lock（pre-commit 要求先包含依赖差异）。TS +189/-412，仅在原网络入口处理握手、头与流释放，原 O 错误类型、原连接上限逻辑；无增量前先独立交付 T1。D/transport8 校验。
2. 共用网络层及上一 ID：迁移上述实现、接入默认 fetch 和增量，含 §15 除清单锁外所有路径及唯一计划。移动相对首笔 +115/-6、+79/-55，加其余 TS 合计 +283/-115。首笔旧路径与同一测试在 verified 后仅按已审内容暂置、提交；次笔撤下本任务旧位置、恢复已审测试终稿。两笔合计以固定父树核对，不合入其他任务。

## 20. Real Risks and Open Decisions
无待用户决定。仅验证网络回环，线上部署及缓存表现不在范围。
### Follow-up
B-11 经复议改判 Follow-up：相同无序号 SSE 沿父树交付，不增加业务分类；历史 F-01、F-02 及 N-05 保持原记录。用户最新原文已排除非 WS 内容，不转化为验收要求。
### Rejected Speculation
不加未经要求的探测、白名单、业务防御、额外风险断言。
## 21. Audit Contract
本次更新实质改变设计，按 §1 最新原文新建审计，后续复审复用对应任务。全范围审核，取得 No blocking findings 和 APPROVE 才放行。历史审批不授权本次。完整保留独立轮次。
## 22. Revision Delta and Plan Audit Record
历史记录保留原始 finding、ID、分类及各项 verdict；按模板合并旧版的行号引用和重复覆盖表至 §4、§8、§13–16。独立任务 ID 及轮次可核对原报告。
| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 全文 | 从固定基线重新建立本任务方案 | §7–19 |
| R2 | 4、6–10、13–16、18–20、22 | B-01 只接可回放输出，B-02 复用溢出分类，B-03 尊重显式会话，B-04 子 ID，B-05 删除投影，B-06 标准终帧；N-01 精确官方来源；F-01 登记 | 用一个共享模型服务取代旧目录池和通用 Fetch 改动；新增 C permission/reviewer、session/projector 两个接线点；原四个测试文件内更新序列 |
| R3 | 4、8、10、14–16、19、22 | B-01 同一集合覆盖已开始的工具项；B-02 沿用 WS 的 HTTP 状态，保留明确超限 | 沿现有观察、拒绝与测试边界补全 Freeform 与 413，不增加文件或服务 |
| R4 | 4、7–19、22–23 | 实现 B-01 通知不抢占交付，B-02 L 读取嵌套错误，B-03 V1 审查传真实归属；N-01 删除旧注释，N-02 完善并限定夹具证据 | 协议与单次通道同在 ws.ts，撤下中间 continuation.ts 和重复 received；增 L 协议、V1 审查和各自测试。T4/T6 延伸，新增 T7/T8。按两个可独立验证的提交交付，§8、§23 合并重复实测记录 |
| R5 | 2–22 | B-07 分开原帧进度和模型交付，T4 等取到 Response 才发拒绝；B-08 清单及锁随首笔协议修复提交 | 既有池续接同一响应流，取消覆盖重连；无新增计时器或文件。共享错误沿用 Error 构造器，精简重复证据 |
| R6 | 1、4、8、10、13–19、22 | B-09 原 executor 与 HTTP 流共享既有状态分类，真实客户端验证通知后恢复遇到两类 400 | 增 L 现有 executor、transport/http 两个生产路径，C T9 在原文件；§1 工作流按原消息引用，保留产品原话和全部原始裁决 |
| R7 | 4、8、10、13–16、18–19、21–24 | 实现第 2 轮 B-04 共享 WS 在 SSE 边界补缺省序号，N-04 定位嵌套 utils；增加原 Processor 测试文件 T10 | 无新服务、协议或执行分支。按原授权继续全范围审计，合并旧引用和重复证据 |
| R8 | 1、4、7–24 | msg_2b6f6ebcf001A3NKi5YED7xAp4，撤回旧提交并按当前规则重验，原独立审计均为历史 | 使用原生握手与事件，合并释放，HTTP 直通先于解析；去错误转出、无本地生产者的 compaction_trigger 特判及样例，保留真实裁剪和历史替换。独立运输修复先于共享迁移。 |
| R9 | 8、10、13–17、19、22 | B-10 以权限服务真实复现为据，限制原去参协商只在无文字和工具裁决时执行。N-05 记录断流诊断字段差别，重试语义保持。 | 同一 Core reviewer 文件和测试入口用两项已有值，不增状态或新文件。 |
| R10 | 1–24 | R9 复审已由用户中断，无裁决。按三条最新原文移除非 WS 工作。 | 撤销 B-10 所依赖的 L 错误重分类及越界方案，原权限文件与所有业务入口恢复父树。不再要求非网络验收，删除新增测试和断言。 |
| R11 | 4、8、10、12、15、19、20、22 | R10 复议解除 B-11；B-12/13 迁移原网络标记及清理；B-14 补既有回放结果。 | 只动同一网络入口；原网络逻辑移位，不新增用例、业务状态或非用户风险条件。 |
| R12 | 8、10、15、19、22 | B-15 维持自有 fetch 入参，标题沿各自网络标记出口。 | 复用 provider.options.fetch 的缺省选择及原插件标题头，不引入协议或 Provider 限制，不调整用例。 |
| R13 | 4、6、8、10、12、14、15、19、22 | B-15 不再把内部标记写成出站头。 | 只保留一个请求本地标题位，去掉对 fetch 实现的推断。不改其他业务和测试。 |
| R14 | 8–10、12–16、18–19、22–24 | B-05 同轮复议撤销一般 WS 错误判断，仅处理自动恢复的 HTTP 响应交接。 | C 流错误保留原 Response，L 网络层复用已有 statusError；不动业务分类和测试。O 仅符号直接导入和续行。 |
| R15 | 8、10、15、19、22 | B-16 原始 Response 独立于 SDK 读取诊断正文的结果。 | 仅改变 ws.ts 交接时读取正文的方式，无新业务判断或测试。 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01–06 | N-01、F-01 | BLOCK | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 2 | R2 | yes | B-01、B-02 | F-01 | BLOCK | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 3 | R3 | yes | 无 | F-01 | APPROVE | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 4 | R4 | yes | B-07、B-08 | N-01/02 已修、F-01 | BLOCK | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 5 | R5 | yes | B-09 | B-07/08 已修、F-01 | BLOCK | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 6 | R6 | yes | 无 | N-03、F-01 | APPROVE | ses_d4b1dc247ffeckEPc6MgT1FWxZ |
| 7 | R7 | yes | 无 | N-03/04 已修、F-01/02 | APPROVE | ses_d4b1dc247ffeckEPc6MgT1FWxZ |


### 方案审计 1 · R1

~~~~markdown
## Blocking findings
### B-01 缺少完整输出时仍建立续接快照，导致历史重复
### B-02 按无错误码的 `invalid_request_error` 重投，会截走上下文溢出
### B-03 自动注入父 ID 与 SDK 已支持的 `conversation` 冲突
### B-04 V2 权限审查子会话会占用主会话的续接状态
### B-05 应用级池遗漏会话删除，状态寿命超过会话
### B-06 `response.done` 在连接池和 Core 消费者之间具有不同的成功语义
## Release verdict
**BLOCK — R1，方案审计第 1 轮，全范围。**
B-01 至 B-06 未解决。保持 `Approved revision: none`、`Implementation allowed: no`，修订同一 canonical plan 并记录 Revision Delta 后重新全范围审计。
本轮为只读方案审计，核查了仓库源码、测试、官方提交对象、临时实验代码及已有回放记录；未执行 Bun 测试、类型检查或 Gate。
~~~~

### 方案审计 2 · R2

~~~~markdown
## Blocking findings
### B-01 快照完整性仍依赖 delta，遗漏可独立结算的工具输出
### B-02 已有明确状态分类的超限错误仍可能触发全量重投
## Release verdict
**BLOCK — R2，方案审计第 2 轮，全范围。**
- 保留阻塞：B-01、B-02。
- 已解决：B-03、B-04、B-05、B-06、N-01。
- Follow-up：F-01。
保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，记录 R3 Delta 后进行全范围复审。
本轮核查了源码、现有测试、官方提交对象、隔离候选及跨版本差异。未执行 Bun 测试、类型检查或 Gate。
~~~~

### 方案审计 3 · R3

~~~~markdown
## Blocking findings
No blocking findings.
## Release verdict
**APPROVE — `docs/plans/responses-ws-transport.md` R3，方案审计第 3 轮，全范围。**
B-01 至 B-06、N-01 均已解决。F-01 保留为非阻塞 Follow-up。
允许原样记录本次 verdict，并将该精确版本更新为：
```text
Status: approved
Revision: R3
Approved revision: R3
Implementation allowed: yes
```
本次批准仅覆盖 R3 方案。正式实施仍须完成批准范围内的红绿验证、包内检查、Guard/Gate 和独立实现审计。本轮为只读审计，未自行执行 Bun 测试或修改工作树。
~~~~

### 方案审计 4 · R4

~~~~markdown
## Blocking findings
### B-07 等待首个业务帧会把正常传输进度误判为超时
### B-08 首笔仅提交 L 协议的顺序无法通过现有 pre-commit
## Release verdict
**BLOCK — `docs/plans/responses-ws-transport.md` R4，方案审计第 4 轮，全范围。**
- 新增阻塞：B-07、B-08。
- R3 实现首审 B-01、B-02、B-03 的原始缺口均已有对应修订。
- 实现首审 N-01、N-02 已解决。
- Follow-up：F-01。
保持 `Approved revision: none`、`Implementation allowed: no`，修订同一计划并记录 R5 Delta 后重新全范围审计。
本轮为只读方案审计，核对了真实时间序列、候选差异、仓库合同及 Git 依赖检查。未执行 Bun 测试、Gate 或提交，未修改工作树。
~~~~

### 方案审计 5 · R5

~~~~markdown
## Blocking findings
### B-09 已交付通知后的恢复错误会在 Core 丢失 HTTP 分类
## Release verdict
**BLOCK — R5，方案审计第 5 轮。**
B-07、B-08 已关闭，剩余 **B-09**。修订同一 canonical plan、记录 Revision Delta 后进行第 6 轮完整复审。当前不批准实施 R5，也不批准提交。
~~~~

### 方案审计 6 · R6

~~~~markdown
## Blocking findings
No blocking findings.
## Release verdict
**APPROVE — `docs/plans/responses-ws-transport.md` R6，方案审计第 6 轮，全范围。**
- Blocking：无。
- Non-blocking：N-03，历史记录行尾空格。
- Follow-up：F-01，前台手动压缩用途。
- 上轮 B-09：已解决。
本次批准仅适用于 R6 的完整方案。记录裁决并完成批准状态转换后，可按该 revision 继续实施。正式测试、Guard/Gate、独立实现复审及 verified 后的提交仍须按原合同完成。
~~~~

### 方案审计 7 · R7

~~~~markdown
## Blocking findings
No blocking findings.
## Release verdict
**APPROVE — `docs/plans/responses-ws-transport.md` R7，方案审计第 7 轮，全范围。**
- Blocking：无。
- 已解决：实现审计 B-04、N-04，方案审计 N-03。
- Follow-up：F-01、F-02。
本轮适用原始需求 `msg_2b4a3f0a5001a4N63RrHTmagW3` 明确授权的扩展审计上限。批准仅适用于 R7。记录本轮裁决并完成批准状态转换后，可继续实施 T10、正式回归和独立实现第 3 轮复审。
~~~~

### 原 R8–13 方案审计记录


#### R8 · full-scope · ses_d48aa8cf2ffeGNNBsm91vosb9M

~~~~markdown
## Blocking findings
### B-10 Core 审查可能把失败请求的授权结果带入下一次请求
## Non-blocking findings
**N-05：WS 断流错误的诊断字段发生变化。** R8 隔离候选 `packages/core/src/provider/error.ts:1–15` 改用 `APICallError`。固定基线 `packages/opencode/src/session/message-v2.ts:1787–1797` 会附带 `metadata.code = ProviderResponseStreamError`，新路径经过 `packages/opencode/src/provider/error.ts:172–192` 时空 URL 不生成这份 metadata。现有重试消费者仍可获得错误消息和可重试标志，未发现依赖该特定诊断字段的生产消费者。建议在验收记录中准确限定兼容范围，无须增加新的兼容实现。
## Follow-up
- **F-01 保留。** V1 前台压缩仍共用普通请求用途，后台摘要拥有独立用途。`packages/opencode/src/session/compaction.ts:513–518,796–843` 与固定基线保持一致。
- **F-02 保留。** 无序号 `response.failed/server_error` 的 SDK 兼容性仍受 `packages/opencode/node_modules/@ai-sdk/openai/dist/index.mjs:3874–3881,4369–4376` 限制。沿用原有后续事项，不扩大本轮实现。
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R8，本次新合同方案审计第 1 轮，全范围。**

- Blocking：B-10。
- Non-blocking：N-05。
- Follow-up：F-01、F-02。
- 既往方案 B-01 至 B-09 的已解决行为未发现需要重新开启的证据。

修订范围应集中于 Core 审查已有的协商边界及相应行为验证。修订同一 canonical plan、递增 revision 并记录 Revision Delta 后，按完整原始需求重新审计。当前 R8 不得进入实施阶段。
~~~~

#### R10 初审 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings
### B-11 新接入 WS 的请求会丢失上游明确返回的错误
### B-12 自定义 Responses Provider 的标题请求仍会占用主线连接
### B-13 应用级连接池失去了既有会话删除清理
### B-14 当前回放未覆盖 SmaRK 已观察到的通知后拒绝恢复
## Non-blocking findings
- **N-05 保留。** 新的 `ResponseStreamError` 通过 `APICallError` 进入既有消费者，保留可重试标志，但不再产生原 `ProviderResponseStreamError` 诊断字段。见 R10 候选 `packages/core/src/provider/error.ts:3–13`、`packages/opencode/src/session/message-v2.ts:1787–1822`。未发现依赖该字段的生产消费者，无须补兼容层。
- **历史 B-10 已解除。** R10 撤回流内 HTTP 错误重分类后，原先触发该问题的新增转换路径已经消失。无需修改权限审查、工具或后台任务。
## Follow-up
- **F-01 保留。** 前台手动摘要仍沿用原会话用途。固定基线行为相同，用户关心的并发后台摘要已有独立用途，见 `packages/opencode/src/session/compaction.ts:513–517,794–840`。
- **F-02 保留。** 旧 Codex WS 对无序号 `response.failed/server_error` 的兼容问题维持原分类。B-11 针对新接入路径相对原 HTTP 行为的回归，不要求全面修复旧协议兼容问题。
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R10，全范围方案审计。**

阻塞项：B-11、B-12、B-13、B-14。历史 B-10 已解除。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan 并递增 revision 后重新全范围审计。修正应集中于既有网络适配和资源生命周期，复用现成回放，不扩大到工具、权限或后台业务。

本轮为只读审计，核查了源码、测试、Git 历史、官方上游对象、隔离候选及已有实验记录，未自行执行 Bun 测试、类型检查或 Gate。
~~~~

#### R10 复议 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings
### B-12 自定义标题请求可使原本使用 WS 的主请求退回 HTTP
### B-13 配置或环境密钥路径失去原有会话级连接清理
### B-14 通知后恢复的回放已具备，当前方案仍缺少该回放的执行记录
## Non-blocking findings
- **N-05 保留。** 断流错误的诊断字段差异不影响已有可重试语义。
- **B-10 维持解除。** 无需恢复权限审查相关修改。
## Follow-up
- **B-11 改判为 Follow-up。** 重新比对后，原判使用的 HTTP 400 与无状态、无序号 SSE 错误属于不同输入。固定基线 `packages/opencode/src/plugin/openai/ws.ts:218–262,340–343` 已原样转发该类 WS 帧；`packages/llm/src/protocols/openai-responses.ts:1009–1036` 的相同输入解析也未改变。当前 SDK 的序号要求见 `packages/opencode/node_modules/@ai-sdk/openai/dist/index.mjs:3813–3829,4369–4375`。官方上游样例证明该帧存在，但现有证据不足以证明同一输入相对父树发生退化。撤销本轮补序号、修改业务错误分类及相关测试的要求。
- **F-01、F-02 保留。** 均不进入本任务验收条件。
## Rejected speculation
## Release verdict

**BLOCK — R10，同轮全范围复议最终裁决。**

- **改判 Follow-up：** B-11。
- **保留 Blocking：** B-12、B-13。
- **部分解决：** B-14，回放本身已满足覆盖要求，尚缺 canonical 执行记录。

维持 `Approved revision: none`、`Implementation allowed: no`。本次复议不要求增加任何仓库测试用例，也不要求修改网络层以外的业务逻辑。

本轮直接核对了固定父树、R10 隔离候选、当前方案及 `netIn10` 回放文件；未自行执行 Bun 命令。
~~~~

#### R11 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings
### B-15 标题标记移位后进入了无关的非 Responses 请求
## Non-blocking findings
- **B-12 已解决。** 通用 Responses 标题请求在进入连接池前已有用途标记，池在取得连接前直通 HTTP。`existingNet11/packages/opencode/test/session/llm.test.ts:3253–3279` 的既有回放覆盖正常续接和升级失败两种情况。
- **B-13 已解决。** `packages/opencode/src/provider/provider.ts:1751–1756` 使用已有 `EventV2Bridge` 订阅删除事件，直接调用实际共享池的 `remove`。`packages/core/src/event.ts:390–405,418–433,552–555` 证实该事件在提交后进入对应类型的订阅流。无需恢复业务投影修改。
- **B-14 已解决。** R11 第 247 行已记录 `netIn10` 命令、执行范围及四项通过结果。复核确认实际隔离配置只替换既有测试文件，回放包含通知后拒绝、完整恢复、返回正文及后续父 ID。
- **N-05 保留。** 原诊断字段差异不阻塞。
## Follow-up
- **B-11 保持 Follow-up。** 相同无状态、无序号错误帧沿用固定基线的交付及解码行为。
- **F-01、F-02 保留。** 不进入本任务验收条件。
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R11，全范围方案复审。**

上轮 B-12、B-13、B-14 均已解决。本轮仅剩 R11 移动标题标记引入的 B-15。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一方案后重新全范围审计。

本轮为只读审计，核对了实际源码、Git 差异、依赖实现及隔离回放；未自行执行 Bun 测试或 Gate。
~~~~

#### R12 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings
### B-15 标题内部标记仍会进入未使用 WS 池的网络请求
## Non-blocking findings
- **B-15 的 ClaudeCode 路径已解决。** `provider/provider.ts:475–503` 安装的自有 fetch 能被 R12 的条件正确识别。
- **B-12、B-13、B-14 保持已解决。** 通用 Responses 标题分流、共享池删除订阅、SmaRK 通知后恢复的回放及记录均保留。
- **N-05 保留。** 断流诊断字段差异不阻塞。
## Follow-up
- **B-11 保持 Follow-up。** 同一无状态、无序号错误输入沿用原有处理。
- **F-01、F-02 保留。** 不转入本任务验收条件。
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R12，全范围方案复审。**

仅保留 **B-15**，没有新增 finding。R12 已解决原 ClaudeCode 实例，但同一内部头外发问题仍存在于已确认的独立客户端路径。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后重新全范围审计。

本轮为只读审计，核对了固定父树、候选差异、实际 SDK、现有测试及隔离回放；未自行执行 Bun 测试或 Gate。
~~~~

#### R13 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings
No blocking findings.
## Non-blocking findings
- **B-15 已解决。** R13 使用请求本地的标题标记，SDK 经现有取消信号传递，Native 经 `FetchHttpClient.RequestInit` 传递。共享池在占用连接前读取标记，ClaudeCode 和 Cloudflare Gateway 均不再收到新增的 HTTP 标题头。见隔离候选 `packages/opencode/src/session/llm.ts:117–119,307,415–420`、`packages/opencode/src/provider/provider.ts:315–319`、`packages/core/src/provider/openai/ws-pool.ts:11–12,62–67`。
- **B-12、B-13、B-14 保持已解决。** 标题直通、共享池会话删除清理及 SmaRK 通知后恢复均保留。
- **N-05 保留。** 断流错误的诊断字段差异不影响已有重试语义。
## Follow-up
- **B-11：** 无状态、无序号错误帧的分类沿用固定基线。
- **F-01：** 前台手动摘要沿用原会话用途。
- **F-02：** 旧 Codex WS 对无序号 `response.failed/server_error` 的兼容性。
## Rejected speculation
## Release verdict

**APPROVE — `docs/plans/responses-ws-transport.md` R13，全范围方案审计。**

所有已确认的方案阻塞项均已解决或按复议证据改判。允许原样记录本次裁决，并执行以下状态转换：

```text
Status: approved
Revision: R13
Approved revision: R13
Implementation allowed: yes
```

本批准仅适用于 R13。正式实现、包内验证、Guard/Gate、独立实现审计及提交仍须按后续阶段完成。本轮为只读审计，未自行执行 Bun 测试或 Gate。
~~~~

### 当前方案审计

#### R15 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-16 已解决。** R15 使用 `Promise.allSettled` 读取克隆响应的可选诊断正文。正文读取拒绝时，仍以原始 Response 和已知状态构造 `APICallError`，由既有 `statusError` 完成分类。见隔离候选 `packages/core/src/provider/openai/ws.ts:132–143`、`packages/llm/src/route/transport/http.ts:212–228`、`packages/llm/src/route/executor.ts:283–313`。
- **实现审计 B-05 的阻塞部分已解决。** 通知后的恢复请求降级至 HTTP 时，原始失败响应进入同一 HTTP 状态处理入口，保留状态、响应头及现有重试语义。
- **B-12、B-13、B-14、B-15 保持已解决。** 标题本地标记、会话删除清理、SmaRK 通知后恢复及非目标请求隔离均保留。
- **N-05 保留。** 断流错误的诊断字段差异不影响既有重试语义。

## Follow-up

- **实现审计 B-05 的普通已开流 WS 错误分类部分**保持 Follow-up。
- **B-11、F-01、F-02** 保持此前分类，不纳入本任务验收条件。

## Rejected speculation

- 不增加针对已消费或已锁定 Response 的防御分支，本次交接使用尚未消费的原始响应。
- 不要求新增风险测试、业务错误分类、权限判断、工具或后台任务修改。
- 不增加 Provider 白名单、探测、额外重试机制或备用实现。

## Requirement and traceability coverage

本轮完整核对原始需求、R15、R14 阻塞项、历史复议裁决、固定基线 `56b17ec2645892225e3647aeb2274b7e53c4c87b`、隔离候选全部 17 条变动路径及直接消费链。

| 要求 | 审计结果 |
|---|---|
| 通用 Responses WS、握手失败自动 HTTP | 通过 |
| 完成 ID、增量后缀、主线与后台摘要分流 | 通过 |
| 运行时请求帧压缩协商 | 通过 |
| 通知后拒绝恢复及 HTTP 错误交付 | 通过 |
| 鉴权、代理、期限、取消与连接清理 | 通过 |
| 非目标网络请求保持原行为 | 通过 |
| 生产及配套预算 | 14 文件，+665/-741，共 1,406 行，符合授权 |
| 测试预算 | 3 文件，+12/-10，共 22 行，新增用例 0 |

R15 相对 R14 仅调整恢复请求的诊断正文读取方式。既有回放覆盖完整错误正文及状态交接，正文读取拒绝时的行为通过实际代码及 Effect 错误契约核实。隔离候选 `git diff --check` 通过。

## Primary-path and fallback verdict

**通过。**

- 全量与增量请求共用同一 WS 发送机制。
- 握手失败自动 HTTP 符合用户明确要求。
- 增量在输出前遭明确拒绝时，沿同一发送入口恢复一次完整请求。
- 恢复请求失败由原 HTTP 分类入口处理。可选诊断正文读取失败不会产生成功结果，也不会覆盖已知 HTTP 状态。
- 未引入并行分类实现、额外业务状态或未经授权的备用成功路径。

## Release verdict

**APPROVE — `docs/plans/responses-ws-transport.md` R15，全范围方案复审。**

B-16 已解决，当前无阻塞项。允许原样记录本次裁决并执行以下状态转换：

```text
Status: approved
Revision: R15
Approved revision: R15
Implementation allowed: yes
```

批准仅适用于 R15。正式实现、包内验证、Guard/Gate、独立实现审计及提交仍须按后续阶段完成。

本轮为只读审计，核对了源码、依赖实现、隔离回放及 Git 差异，未自行执行 Bun 测试或 Gate。
~~~~

#### R14 · full-scope · ses_d48775cb4ffefn3iLqwV5e5ELy

~~~~markdown
## Blocking findings

### B-16 恢复请求已收到 HTTP 400 时，状态交付仍依赖正文成功读取

- **Violated invariant:** I3，恢复请求降级到 HTTP 后应沿用原 HTTP 错误交付语义。
- **Evidence class:** reachable
- **Producer and execution path:** 增量请求已交付通知，随后父 ID 被拒，换连握手失败，转为完整 HTTP 请求。收到 HTTP 400 后，R14 在构造 `APICallError` 前等待 `response.clone().text()`。如果响应头已经到达、正文读取期间连接中断，该 Promise 会拒绝，原 HTTP Response 尚未绑定到错误上，新增的 `Stream.tapError` 无法取得它。
- **Source evidence:** R14 隔离候选 `packages/core/src/provider/openai/ws-pool.ts:87–88,99–106,198–209`、`packages/core/src/provider/openai/ws.ts:129–150`、`packages/llm/src/route/transport/http.ts:212–228`。仓库已有响应头先于正文到达的 HTTP 400 路径，见 `packages/opencode/test/provider/header-timeout.test.ts:189–197,600–608`；真实 Fetch 正文读取期间发生连接中断的路径见 `packages/opencode/test/session/retry.test.ts:585–609`。Effect 的正文读取失败契约见 `node_modules/effect/src/unstable/http/HttpClientResponse.ts:357–372`。
- **Canonical-plan evidence:** `docs/plans/responses-ws-transport.md:249,260,293,359,755–769`。
- **Responsibility owner:** WS 恢复请求向既有 HTTP 状态处理入口的交接边界。
- **Concrete behavioral consequence:** 已经确定的 HTTP 400 再次变成可重试的 `Transport`，原请求可能被重复发送。`packages/llm/src/schema/errors.ts:34–45,122–133` 和 `packages/core/src/session/retry.ts:128–137` 分别确认两类错误的重试差异。
- **Pre-R1 baseline behavior on the same path:** 固定父树 `56b17ec2645:packages/llm/src/route/executor.ts:283–313` 允许诊断正文读取失败，仍按已收到的 HTTP 状态执行原分类；400 进入不可重试的 `InvalidRequest`。这里比较的是同一已收到状态、正文随后中断的 HTTP 响应，排除主动取消和请求超时。
- **Round basis (later rounds):** introduced by delta；strict class — R14 新的 Response 移交方式仍未完整保留固定基线的 HTTP 行为。
- **Minimal correction direction:** 让已经取得的失败 Response 独立于诊断正文的读取结果交给既有 `statusError`，保持原来的分类与重试职责，不新增业务判断或备用成功路径。

## Non-blocking findings

- **实现审计 B-05 的正常正文路径已解决。** R14 复用 `RequestExecutor.statusError`，在恢复请求返回完整错误正文时能够保留状态、请求 ID、错误分类及脱敏规则。
- **回放范围已核实。** `D:/Temp/opencode/ws-lts-56b17ec/httpWire14/packages/core/test/session-runner-model.test.ts:508–570` 使用重新建立的 WS 返回带状态的错误帧，再由池构造失败 Response。该回放能够验证共用 Response 交接，不覆盖真实 HTTP 降级后的正文中断。
- **B-12、B-13、B-14、B-15 保持已解决。** 标题本地标记、共享池清理及通知后恢复路径均保留。
- **N-05 保留。** 断流诊断字段差异不阻塞。

## Follow-up

- **实现审计 B-05 中普通已开流 WS 错误的分类部分**维持 Follow-up。R14 未改变普通 WS 错误帧的既有处理。
- **B-11、F-01、F-02** 保持此前分类，不进入本任务验收条件。

## Rejected speculation

- 不要求增加普通 WS 错误分类、权限判断、工具或后台业务逻辑。
- 不要求新增风险测试用例或修改现有业务测试。
- 不要求扩展 HTTP 重试次数、增加新的错误分类器或引入其他恢复状态。

## Requirement and traceability coverage

本轮按照完整原始需求复核 R14、R13 的批准内容及后续实现审计复议记录、固定父树和隔离候选的全部 17 条变动路径。

| 要求 | 结果 |
|---|---|
| 通用 Responses WS、握手失败自动 HTTP | 通过 |
| 完成 ID、增量后缀、主线与后台摘要隔离 | 通过 |
| 运行时请求帧压缩协商 | 通过 |
| 标题分流及非目标请求行为 | 通过 |
| 鉴权、代理、取消及连接清理 | 通过 |
| 通知后完整恢复及 HTTP 错误交付 | B-16 未解决 |
| 生产及配套预算 | 14 文件，+664/-741，共 1,405 行，符合授权 |
| 测试预算 | 3 文件，+12/-10，共 22 行，新增用例 0 |

隔离候选 `git diff --check` 通过。同步出现的其他任务提交未改变本次计划涉及的 17 条路径。

## Primary-path and fallback verdict

共享 WS 发送、增量编码、明确拒绝后的完整重送、握手失败 HTTP 降级均保持原批准方向。

R14 复用现有 HTTP 状态分类入口的方向合理。`Stream.tapError` 没有将失败转为成功，也没有增加第二套分类行为。剩余问题位于进入该入口之前的 Response 交接顺序。

## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R14，全范围方案复审。**

唯一阻塞项：**B-16**。修正限于本轮新增的网络错误交付路径，无需恢复已撤回的业务修改或新增测试用例。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一方案后重新全范围审计。

本轮为只读审计，核对了源码、实际依赖、隔离回放、固定基线及 Git 差异，未自行执行 Bun 测试或 Gate。
~~~~

## 23. Implementation Evidence

历史 R13：原 §15 路径 12/3 文件，+647/-738、+12/-10，293 pass，实际回放、类型检查和 Guard/Gate 通过。差异 7306d13939cf61b4657f36c50a166ab58e671b2b。实现首轮结果见 §24。

### Actual Files and Diff
R15，§15 对固定父树 17 个网络/配套路径逐项核对，生产 14 文件 +665/-741，测试 3 文件 +12/-10，无新增用例。另计划 1。隔离 worktree `D/ws-transport-r8` 与实际树 `git diff -M --binary 56b17ec2645 -- <FILES> | git patch-id --stable` 同为 `04b217ea8c2b2991f587fd37fdd0aba0923d932c`，numstat 一致。§12 初始 12 条已还原，R15 仅重新接通 L 的 HTTP 原状态入口（两文件 +14/-3）。余十条 `git status --short -- <路径>` 空。工作树另有 4db45bd14c，未与 17 路径交叉。
### Red-Green Test Evidence
T1–3 按 §8 父树 401、缺父 ID、未升级共 6 红；原始回放见下。R13 到 R15 只在 C ws 恢复桥、L HTTP 两处及 O 导入和续行实施。C 使用 §8 原回放，`bun test --config=D/httpActual15-core.toml --timeout 20000 test/session-runner-model.test.ts -t "notified delta"`：2 红（Transport）→ 2 绿（原网络状态）；实际本地 WS 拒绝后升级失败，2 帧、1 HTTP POST，SDK 和原 Response 均保留 400 和原正文。
### Verification Commands and Results
正式树按 §18 命令与目录执行：O 单独 `test/plugin/openai-ws.test.ts` 35 绿，再跑 O 154、C 20、L 86，共 260 pass、0 fail，分步不重复计。三包 `bun typecheck`、根冻结锁 dry-run、`git diff --check` 均通过。实际当前 Guard 和 Gate 在等价独立树执行 §18：check.ts 12 模块 0 错，整批 1369 行提示（§19 两笔），gate.ts stop 17 个路径，规则与选测均通过。上述绿色命令均 exit 0。首笔网络修复另有原 WS 35 绿，首笔及次笔规模和均长已隔离比对。
### Original Feedback-Loop Result
按 §8，O `--config=D/networkActual13.toml` 只加载原临时回放，5 绿，首轮 758,994 B，次轮从父树 759,027 B 降到 112 B、r1；`--config=D/notifyActual13.toml`，同两文件 `-t "replays the full request|isolation owns title"` 6 绿，含通知后恢复、标题和 HTTP 直通。回放独立于包内 260。
### Actual Secondary and Replacement Path Inventory
§11 各路径符合实际：同一 WS 发送入口处理完整或增量，原直通与用户明确要求的握手 HTTP 降级，协议内单次恢复。网络失败不转换成成功，无新增业务分支。旧插件池、私有识别及 §12 越界改动已清除。
### Commit checks
共享工作树出现他人清单改动，使用 D/network-commit-r15 同父树独立提交。首笔已审分组单独检查时 Guard 报 consistent-return 和对回调更新后 fallback 的静态窄化判断；在该笔将同一失败决定直接随原首事件交付、显式返回 undefined，行为不变，首笔 WS 35、O typecheck 和当前 Guard 通过。首个 commit-msg 因工作树 GIT_DIR 使 git archive 查不到两个子模块提交而失败；给 Git 临时提供已核对的两个子模块实际对象目录后，正常通过真实钩子。外部 token 提交替换为 13df3939aa，同一差异在其上重新提交为 6d22352f06。未改变已审终稿代码、测试或固定比较基线。§19 分组数字按实际校正。
### Remaining Unverified Items
Gate 转交 preflight 的 cli、codemode、core、llm、opencode、sdk/js、tui 全量未在本地执行。没有部署或测正式二进制线上压缩率、命中率及延迟。正文读取中断按原 Response 交接和现有库契约核对，不另增用例。无状态无序号错误、原有普通流内错误、前台手动摘要原用途、错误诊断字段仍为历史记录，不增加验收条件。


## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01–03 | N-01/02、F-01 | BLOCK | ses_d4ac989a4ffe2Bfsr9vLWONhmW |
| 2 | R6 | yes | B-04 | N-04、F-01 | BLOCK | ses_d4ac989a4ffe2Bfsr9vLWONhmW |
| 3 | R7 | yes | 无 | N-01–04 已修、F-01/02 | APPROVE | ses_d4ac989a4ffe2Bfsr9vLWONhmW |

### 实现审计 1 · R3

~~~~markdown
## Blocking findings
### B-01 SmaRK 的前置通知会提前关闭增量拒绝恢复窗口
### B-02 Core 收到无 HTTP 状态的嵌套 WS 超限错误时丢失分类
### B-03 V1 权限审查直调 SDK 时遗漏真实子会话归属
## Non-blocking findings
- **N-01：Codex 注释描述已过期。** `O/src/plugin/openai/codex.ts:574` 仍写着保留 title 头，当前第 575–577 行已移除对应写入，标题归属改由 `O/src/session/llm.ts:127–133` 传递。这是原注释随实现调整后留下的记录偏差。
- **N-02：T5 的验证范围应准确表述。** `O/test/session/llm.test.ts:3194–3236` 使用空工具集，并在下轮手工构造工具调用及结果。其首轮 `response.created` 和 `response.completed` 也缺少当前 SDK 完整事件 schema 所需的字段，见 `O/node_modules/@ai-sdk/openai/dist/index.mjs:3851–3872,3903–3910,4371–4376`。这个用例能够证明真实 SDK 请求的发送、背景隔离和后缀编码；实际工具执行、持久化后自动回放及用量结算应由相应消费者测试作证。
## Follow-up
- **F-01 保留。** V1 前台压缩沿用普通会话用途，后台压缩独立。`O/src/session/compaction.ts:401–408,513–529,829–843`、`O/src/session/processor.ts:1243` 与基线一致。用户关注的并行后台摘要已有独立标识，前台压缩的连接寿命继续留作后续决定。
## Rejected speculation
## Primary-path and fallback verdict
## Code quality verdict
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R3，独立实现审计第 1 轮，全范围。**

- Blocking：B-01、B-02、B-03。
- Non-blocking：N-01、N-02。
- Follow-up：F-01。

B-01、B-02 需要修订现有协议交付及验证合同；B-03 涉及批准文件范围之外的真实请求生产者。按 policy 修订同一 canonical plan、记录 Revision Delta、清空原批准，并完成相应全范围复审。当前差异不得标记 `verified` 或进入提交阶段。
~~~~

### 实现审计 2 · R6

~~~~markdown
## Blocking findings
### B-04 默认 V1 SDK 会将受支持的无状态 WS 超限错误当成可重试的空完成
## Non-blocking findings
- **N-01 已解决。** `O/src/plugin/openai/codex.ts:572–577` 已移除失效标题头说明。
- **N-02 已解决。** `O/test/session/llm.test.ts:3205–3218` 补齐了模型、创建时间和用量字段；计划第 267 行准确限定了该测试验证的发送、隔离和编码行为。
- **N-03 已解决。** 独立执行目标路径的 `git diff --check 56b17ec2645` 返回 0。
- **N-04：依赖证据定位。** 计划 §4 引用根目录的 `@ai-sdk/provider-utils`。当前 OpenAI SDK 实际解析到自身嵌套的 `4.0.40`，根目录为 `4.0.51`，两个版本的响应正文错误包装行为不同。建议记录准确解析路径；本轮已依据嵌套版本核实 B-04。
## Follow-up
**F-01 保留。** V1 前台手动压缩沿用普通会话用途，后台摘要单独分流。当前工作树见 `O/src/session/compaction.ts:512–516,806,837–839`、`O/src/session/processor.ts:1243`。该职责与固定基线一致，计划第 296 行已经登记。
## Rejected speculation
## Primary-path and fallback verdict
## Code quality verdict
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R6，独立实现审计第 2 轮，全范围。**

- 已解决：上轮 B-01、B-02、B-03，方案 B-07、B-08、B-09。
- 当前阻塞：B-04。
- Non-blocking：N-04；N-01、N-02、N-03 已解决。
- Follow-up：F-01。

当前差异不得标记 `verified` 或进入提交阶段。修订应聚焦于已知错误形态在默认 SDK 的消费结果，保留已验证的其他路径，并按原合同完成全范围复审。
~~~~

### 实现审计 3 · R7

~~~~markdown
## Blocking findings
No blocking findings.
## Non-blocking findings
无新增项。上轮 **N-04 已解决**。计划第 144 行已准确定位 `@ai-sdk/openai@3.0.88` 及其嵌套 `@ai-sdk/provider-utils@4.0.40`，独立核对主工作树、隔离验证树和 `bun.lock:6446,7229`，版本一致。
N-01、N-02、N-03 的修正继续保留。
## Follow-up
- **F-01 保留。** V1 手动前台压缩沿用普通会话用途，并行后台摘要独立分流。`packages/opencode/src/session/compaction.ts:512–516,806,837–839`、`packages/opencode/src/session/processor.ts:1243` 与固定基线在此职责上保持一致。
- **F-02 保留。** 官方对象 `4d7244e6c183:packages/ai/test/provider/openai-responses.test.ts:1926–1927` 包含无序号的 `response.failed/server_error`。SDK 在 `packages/opencode/node_modules/@ai-sdk/openai/dist/index.mjs:3874–3881,4371–4376` 可将其识别为未知事件。原 WS 同样原样转发该帧；现有证据未证明该具体用例产生新增严格类后果。计划第 306 行已登记。
## Rejected speculation
## Primary-path and fallback verdict
**PASS。**
## Code quality verdict
**PASS。**
## Release verdict

**APPROVE — `docs/plans/responses-ws-transport.md` R7，独立实现审计第 3 轮，全范围。**

- Blocking：无。
- 已解决：实现审计 B-01、B-02、B-03、B-04；N-01 至 N-04。
- Follow-up：F-01、F-02。

本次批准仅覆盖精确 R7 及本轮核实的实际实现差异。允许原样记录本次裁决，按合同设置 `Status: verified`，随后按批准的两笔提交分组执行真实 hooks，保留无关工作树及索引内容。
~~~~


### 旧轮次实现裁决

#### R13 初审 · full-scope · ses_d4826b773ffeiecdlfK82c3gED

~~~~markdown
## Blocking findings
### B-05 通知后恢复全量请求时，Native/Core 会把明确的 HTTP 400 转为可重试的断流错误
## Non-blocking findings
- **B-12、B-13、B-14、B-15 保持已解决。** 标题请求使用本地标记，通用池订阅删除事件，通知后恢复已有真实网络回放。SDK 和 Native 的标记传递分别见 `packages/opencode/src/session/llm.ts:117–119,307,408–422`、`packages/opencode/src/provider/provider.ts:315–319`。
- **N-05 保留。** 新的断流错误通过 `APICallError` 保留可重试语义，诊断字段与原错误类存在差别，见 `packages/core/src/provider/error.ts:3–13`。
## Follow-up
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R13，当前独立实现审计，全范围。**

唯一阻塞项：**B-05**。

当前差异不得标记 `verified` 或进入提交阶段。修正应限定在网络恢复的错误交付边界；涉及批准设计实质变化时，按 policy 更新同一 canonical plan 并重新进行全范围审计。
~~~~

#### R13 同轮复议最终裁决 · full-scope · ses_d4826b773ffeiecdlfK82c3gED

~~~~markdown
## Blocking findings
### B-05 通知后恢复请求降级到 HTTP 时，明确的 HTTP 400 被转换为可重试的运输错误
## Non-blocking findings
## Follow-up
- **B-05 中普通 WS 已开流错误分类部分：** 相同流内错误沿用固定基线的 `Transport` 映射，归入 Follow-up。
- **B-11、F-01、F-02：** 保持此前分类，不纳入本任务验收。
## Rejected speculation
## Release verdict

**BLOCK — `docs/plans/responses-ws-transport.md` R13，独立实现审计第 1 轮，同轮全范围复议最终裁决。**

- 部分撤销：普通已开流 WS 错误的基线回归判断。
- 保留 Blocking：B-05，仅限新增恢复路径对真实 HTTP 降级错误的交付回归。
- 无新增阻塞项。

当前差异暂不放行。修正范围限于网络交付路径，不要求恢复已撤回的业务层改动或风险测试。
~~~~

### 当前实现审计

#### R15 · 2 · full-scope · ses_d4826b773ffeiecdlfK82c3gED

~~~~markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

- **实现审计 B-05 已解决。** 恢复请求取得失败的 HTTP Response 后，`packages/core/src/provider/openai/ws.ts:129–151` 将原始 Response 保留在 `APICallError.cause`。`packages/llm/src/route/transport/http.ts:210–229` 在通用断流映射之前复用 `packages/llm/src/route/executor.ts:283–313` 的既有状态处理入口。明确的 HTTP 400 保留原有不可重试语义。
- **方案审计 B-16 已解决。** `ws.ts:134–143` 独立读取克隆响应的可选诊断正文，读取失败仍保留原始 Response 和已知状态。与 `node_modules/effect/src/unstable/http/HttpClientResponse.ts:357–374` 的正文失败合同一致。
- **B-12、B-13、B-14、B-15 保持已解决。** 标题请求本地标记、共享池会话删除清理、通知后自动恢复和非目标请求隔离均保留。
- **N-05 保留。** 断流错误的诊断字段差异不影响既有重试资格。
- **提交环境提示：** 当前 `packages/http-recorder/package.json`、`packages/plugin/package.json`、`packages/ui/package.json` 存在其他任务的未暂存修改。`.husky/pre-commit:27–33` 会检查全仓依赖文件。正式提交前需重新核对这些外部修改，保持其他任务内容不变，正常执行 hooks。

## Follow-up

| ID | 事项 | 结论 |
|---|---|---|
| F-01 | 前台手动摘要沿用普通会话用途 | 保持原分类 |
| F-02 | 旧 Codex WS 对无序号 `response.failed/server_error` 的兼容性 | 保持原分类 |
| B-11 | 无状态、无序号 SSE 错误分类 | 保持复议后的 Follow-up |
| B-05 非阻塞部分 | 普通已开流 WS 错误的既有分类 | 保持 Follow-up |

上述事项均不增加本任务的验收条件。

## Rejected speculation

- 不增加 Provider 白名单、能力探测、额外握手指纹或复用门槛。
- 不增加针对已消费、已锁定 Response 的防御性分支；实际恢复入口交付的是尚未消费的 Response。
- 不恢复权限、工具、后台任务、压缩工作流、投影或业务错误分类方面的越界修改。
- 不增加用户未要求的风险测试或线上缓存命中率门槛。

## Requirement and traceability coverage

本轮重新核对原始需求、R15 批准记录、R13 至 R15 Revision Delta、固定基线 `56b17ec2645892225e3647aeb2274b7e53c4c87b`、全部实际任务差异、相关生产者与消费者、现有测试及隔离回放。

| 要求 | 复审结果 |
|---|---|
| 通用 Responses WS，包括兼容 SmaRK 的默认模型请求 | 通过 |
| 协商失败当次自动 HTTP、同用途后续免重复协商 | 通过 |
| 完成快照、`previous_response_id`、严格追加后缀 | 通过 |
| 主线与后台压缩独立续接 | 通过 |
| 运行时请求帧压缩协商 | 通过 |
| 通知后拒绝自动父 ID，完整恢复一次 | 通过 |
| 恢复阶段 HTTP 错误交付 | 通过 |
| 既有鉴权、代理、期限、取消和连接释放 | 通过 |
| 网络层范围及越界工作撤回 | 通过 |
| 测试独立性与修改预算 | 通过 |

独立核对固定父树至当前工作树的 Git 差异：

| 类别 | 文件数 | 新增 | 删除 | 增删合计 |
|---|---:|---:|---:|---:|
| 生产 TS | 11 | 657 | 712 | 1,369 |
| 生产含清单、锁及说明 | 14 | 665 | 741 | 1,406 |
| 测试 | 3 | 12 | 10 | 22 |
| Canonical plan | 1 | 925 | 0 | 925 |

符合用户授权的生产 20 文件、测试 10 文件、各自 1,600 行上限。新增仓库测试用例为零。

R15 计划第 781–791 行记录正式三包 **260 pass、0 fail**、三包类型检查、冻结锁、Guard/Gate 及网络回放通过。原始增量回放第二轮由 759,027 B 降至 112 B，并携带上一完成 ID。

本轮直接核对了隔离验证树与实际目标源码、测试的一致性，以及既有 `httpActual15` 回放的真实加载路径和断言。独立执行目标路径的 `git diff --check` 返回 0。只读审计未自行运行 Bun 测试或 Gate，整库 preflight、正式部署和线上性能仍按计划第 791 行限定验证范围。

## Primary-path and fallback verdict

**通过。**

完整请求准备与鉴权 → 共享运输选择 → 完整或增量编码 → SSE 交付 → 既有消费者，构成一条权威执行路径。

- 升级失败转 HTTP 符合用户明确授权。
- 非目标请求、自有 fetch、标题和忙碌用途保留既有直通语义。
- 自动增量在输出前遭明确拒绝时，沿同一发送入口恢复一次完整请求。
- 恢复失败复用既有 HTTP 状态处理入口。Effect 的错误通道继续传播失败，未产生备用成功结果。

未发现新增竞速、并行解析器、重复分类器或未经授权的备用成功路径。

## Code quality verdict

**通过。**

R13 至 R15 的实际增量集中在 WS 恢复响应交接、既有 HTTP 状态入口复用及 Session 网络标记导入调整，符合批准的 Revision Delta。

`RequestExecutor.statusError` 保持原有实现，未复制状态分类、重试策略或脱敏逻辑。`Stream.tapError` 的失败传播与 Effect 实现一致，见 `node_modules/effect/src/Channel.ts:6028–6036`、`node_modules/effect/src/internal/effect.ts:2551–2557`。

旧插件运输实现、Codex 私有识别和重复状态管理已移除。未发现新的责任泄漏、过度设计或未经批准的生产概念。

## Release verdict

**APPROVE — `docs/plans/responses-ws-transport.md` R15，独立实现审计第 2 轮，全范围。**

- Blocking：无。
- 已解决：实现审计 B-05 的阻塞部分、方案审计 B-16。
- Non-blocking：N-05、共享工作树提交环境提示。
- Follow-up：F-01、F-02、B-11、B-05 的普通已开流错误分类部分。

本次批准仅适用于精确 R15 及本轮核实的实际实现差异。允许原样记录裁决并设置 `Status: verified`，随后按批准的两笔提交范围执行正式提交和真实 hooks，保留无关工作树及索引内容。
~~~~
