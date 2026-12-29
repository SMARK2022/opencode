# V1 后台 Task、Bash 与中断回执

> Status: verified
> Revision: R64
> Approved revision: R64
> Audit mode: full-scope
> Requirement source: 导出记录《复用上游代码，审计验证后提交.md》、本会话原始附件及授权、GOAL generation 2、主线提交后的取消/CLI 反馈及重提指令。
> Implementation allowed: no further material changes without revision or rework
> Last updated: 2026-12-29

唯一实施方案。固定基线为 `9905fda24c4e9f74b1bccccd703cc39e93dd8135`，方案起点 HEAD 为 `56b17ec2645892225e3647aeb2274b7e53c4c87b`（两者之间的独立提交未改动目标路径）。中间提交 `d818b8ccbc052f2e533039770288dbf576732a80` 只作为漏报和归属对照。双击 Esc 和取消消息属于原始需求。

## 1. Verbatim Requirement
> 下面，下面需要你完整检查一下。 你稍微容我看一下。你需要完整给我看一下，对应的Open Code上游2.X版本，它对于后台Task以及1.X的版本的Task的后台处理有什么升级？以及它的后台除了Task，还有有的时候有会有Shell工具的后台运行之外，还有什么吗？以及它如何有效的让Agent对于后台所运行的Task以及Shell进行管理呢？就比如说，按照我的理解，这是一个异步的操作，它如何让主线程能够有效的介入，以及和后台程序和后台线程相通信？它是如何暴露的工具？就比如说从工具调用签名，或者说工具调用Schema上。
> 那假设用户双击ESC触发interrupt，后台会被关掉吗？同时，模型会被，模型会知道这些事情吗？就比如说用户interrupt并且输了一段消息，那模型知道它会关了，然后重新要开吗？
> 你不小姐 又会没人问你要钱不要给铁轨菜单。同时我再问一点问题那主agent能结束吗？结束后台 agent吗？
> 什么叫做full code mode？也就是上游没有对所有的工具都使用code mode吗？还是只有MCP吗？还是说什么意思？同时Full Code Mode还增加了什么额外的功能？然后同时就是我问一点，像是这个主Agent和背后运行的这个Task，还有这个Shell，它们的交互逻辑是如何的？就是都给它暴露了这个，就是你你比如说你看一下，它暴露的工具相较于我们1.19.19的SmaRK分支，它都额外暴露了哪些工具？哪些逻辑内容使得它能够去？就是你看一下上游都暴露了哪些控制接口吧。以及你再看一下，比如说像是Question呐等等这种东西是否做了异步？像是Question、Permission的那些东西。也就是如果触发了一些等待用户输入的Question，或者说等待用户输入的Permission的权限处理，这个是否有做异步？也就是说直接给模型一个回调，然后让模型继续去处理其他东西。然后你要把完整的这个上游相较于我们，就是2.6点，我不知道当前是6.1了还是六点几了，反正应该很很很很多了。然后你看一下上游相对于我们1:19:19的这个增加的一些内容，比如说什么Shell实时日志。你说它通过文件支持，那请你注意一点，我不知道这个通过文件支持指的是说Open Code会主动维持一个维护一个文件，还是说什么意思。如果它不主动维护，而是说模型自己去写的到一个log里面，那这个时候你就说它不支持，你就应该写它只能让模型自己处理。不过确实，你所增加的这几个看起来很，Span or Steer这几个签名看起来还可以，就是Status、Output、Wait、Cancel，但是我希望更看一看上游原生的都是什么。然后同时你也可以去检查一下Code X，它们是如何的。
> 当前我去睡觉了，下面请你按照如上的这套逻辑内容，去针对我们仓库进行完整的检查，以及分析以及进行调整。我希望最终能够实现相应的内容在工作区内。那用户去睡觉了，然后请你按照Long time support、Long time service的原则，能直接去抄写上游代码，直接去复用的就去复用，不要自己去实现，不要自己去实现，不要自己去实现，不要增加我们和上游都不存在的任何逻辑内容，不要去增加我们和上游逻辑中不存在的任何的Gate、IF-ELSE判断等等一些逻辑，或者说断言，或者说测试等等任何内容。我再说一遍，不要去增加我们和上游不存在的任何测试或者额外的断言内容。
> 那当前用户去睡觉了，你可以自行进行相应的内容，然后避免进行question，用户睡觉了，用户相信你可以有效的完成这些东西，以最小的以，或者说以较小的改动去完成这些相应的内容的完整的一个支持，也就是让相应的后台运行命令啊，以及后台运行Task啊等等，以及相关的消息协议机制都能够有效的去支持。然后同时我们当前的生产应该使用是V1的路径，而没有启用对应的V2，你不需要将对应的V2的路径完整去支持。
> 我想问一点，你回放的是依据于哪个commit回放的？还是说依据于现在上游2.X直接去进行回放的？还是说怎么样回放的？同时我请问双击ESC能直接去全部都执行掉吗？全部都停止掉吗？还是说什么情况？同时双击ESC之后，它停掉了，它会被附加消息给这个主模型。就是给主模型增加一个消息的一个一一一一一个，就是收尾这种消息，就比如说什么什么什么消息已经被停止，怎么怎么样的这种逻辑吗？就按理来讲，因为你Task被终止了，它肯定会有一个这个对应的一个附加消息吧？按照我的理解。
> 我认为当前类似于Bash以及子Agent被中断的时候，应当去增加Cancel机制，也就是Cancel消息的机制。请你检查一下。所以按照我的理解，你当前的这个修改的Commit现在是有问题的。你可以把它你的Commit内容撤回到暂存区中，然后你继续进行检查以及调整，同时降低一些不必要的一些复杂度啊等等逻辑。不要在这地方一直声称什么，你认为真正缺少什么。你的需求不是用户的需求，你不要在这地方给我胡扯一些你的一些逻辑内容。建议你妈建议！这是我建议的，这不是你建议的。总是想把把用户的需求转化为你自己的需求，并且为用户的需求进行扩增，你完全就是一种逆天行为。
> 代码修改行数不超过1200行。
> 继续，完整清晰仔细思考，同时你的修改不应该过度地去调整一些什么Helper啊什么各种一些逻辑，我希望你的整体的调整的逻辑保持尽可能地对。我们的既有接口啊等等逻辑保持较小的修改性，同时尽量避免过大的增加逻辑，而是说考虑旧与既有的逻辑能否复用，能否复用就使用。然后同理，如果旧的接口按理来讲已经不适用，且需要的内容生产也可以去完整替代成你的东西，那你可以直接做替换并且做接线即可。按照Polly Tail的原则，不应该让里面，也不应该让一些东西里面存在两种执行相近功能的这种行为模块。不应该增加用户没有要求或者说严格声称的一些任何Gate，或者任何断言，任何使得我们内容无法享受到持久性收益的东西，或者泛化性收益的东西。就比如说用户说的是你看看这个东西能不能增加一个什么，或者说调整修改一下既有的机制，然后你只在A上去做了一个修改，你没有在B、C、D上都泛化性的、根源性的进行修改，也就是你只断言了A，这是错误的逻辑，不应该判断A、B、C、D任何一个逻辑，而应该让A、B、C、D天然地享受到相应的收益。
> 我不知道你在改什么，按照我的理解，最初的时候就问过，所以它应该是R1。如果你当前又做到 r 七了 r 是在我给你说完之后，那我认为你的方案是完全有问题的，完全过度防御性的。你应当完整重写你的方案，从R1开始，不要再写什么R2、R3、R4，就是不要再第一次再写这些东西。同时你应当检查你工作区，或者说你自己的所实现的一些超越你的方案计划的任何内容。当然部分内容可能是其他Agent的，但是如果是你之前曾弄的东西，而且不在方案内的话，请你完全撤回掉对应的Hunk，不得出现任何不在方案内的任何Hunk内容。
来源：E:/Users/Lenovo/Downloads/复用上游代码，审计验证后提交.md 第 13、179、1796、2457、3097、3580、4166 行及原计划所存附件原文。本轮用户补充：
> 目前按照我的理解，你应该已经可以进行工作了。注意，你之前可能增加了很多的过分的复杂度。所以按照我的理解，那些复杂都很可能是能够被有效的去移除掉、去撤销掉的。你可以分析当前用户，其实用户他已经给了你很多的一些feedback。用户的feedback里面存在着很多的一些约束等内容。但是同时用户也没有对整个项目进行过多的这个风险啊、约束啊等等一些东西。所以你要注意这么一些内容。所以你如果你自己去额外增加了一些用户没有要求的一些验收标准，或者说test断言啊等等一些东西。我觉得你应该考虑说把那些东西撤回掉，因为用户其实本身不关心那些东西。而且用户非常怀疑你的那些用户没有要求的feature等等一些东西，反倒导致了你的复杂度偏向臃肿。
> 继续任务，有效进行
> 同时注意你的完整修改中的内容要满足GUARD或者GATE。
> 不要过分扩大你的修改范围、修改内容。
> 清晰有效的完成任务。如果部分内容难住了你，你可以降低复杂度。同时用户授权你，你可以在现在就写入，说本次，或者说本任务的这个审计上限呢，是可以反复6轮往上加，譬如12 18 24；但我对你的希望是，你在6轮以内完成相应的任务。我去睡觉了，无论如何，你的任务是完成任务，而不是卡在那个地方，因为一个Gate，因为一个什么东西。不要question我了，我要睡觉了。
来源：本会话原始交付消息 msg_2b48c866a001quwrbxPUVvkAsr；本次用户补充（GOAL generation 2 前一条工作指令，撤回由另一位 Agent 执行）：

> 现在整体是这样的，你既然已经修改了这么多东西，但是现在我们的GUARD以及Gate进行了更一步的要，新一步的一些要求。它的要求是说你尽量降低你不必要的一些复杂度，并且降低用户原文中没有出现的一些这个验收标准的一些，或者说你故意加的一些门槛等等东西。所以你现在需要做的就是将你的Commit撤回到暂存区，然后再次进行检查、调整、验收以及进行Commit出去。你可以将其精准撤出来，但是按照我的理解，当前工作区的除了修改那个Prompt等等的一些东西，那其他的这些东西呢，就是就是其他的这些修改案例来讲，它都会被撤出来，所以我看了一下，当前是5个提交，你可以把5个提交都撤回到这个暂存区，因为它们本身都是需要去调整的，就是，当然你只需要调整你的部分，然后我会让另外一个调整他那部分，你就直接把5个Commit都撤回到暂存区即可。
>
>
> 如上的内容我是给另外一个Agent说的，他等一下就会把它撤出来。然后撤出来之后的话呢，你就你你就可以去自己去轮询，看看这个Git数是否已经撤回到最前面。然后如果到了的话，你就可以对你的东西进行相应的调整调整，然后最后进行相应的Commit。也就是完整再按照之前的Workflow进行。

本轮执行合同原文（GOAL generation 2；轮次按下方最新用户确认）：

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

本会话用户在提交阶段追加（2026-12-28）：
> 应当满足GUARD，你可以再测一下。

本会话用户在门禁复测后确认（2026-12-28）：
> 我没允许你增加审计轮次吗？有一些内容反复出现问题，你就应该考虑精简，移除掉不需要的逻辑，或移除掉用户没有要求的逻辑和条件
> 继续，你可以复用相应的内容以及task，请保持有效、高效。如果某些东西你反复做，做不好，你应该首先想一想，去收敛相应的逻辑，避免增加很多的补丁。因为一个好的架构往往比一个好的补丁更加重要。一个好的架构能够天然地杜绝很多的一些bug或者问题，也就是某一些逻辑流程，你就天生的、天然的不让它去见到对应的对应的位置，其实是很好的。

轮次例外：按用户本任务可反复追加 6 轮的原文及确认，承接编号，本合同方案上限从 18 增至 24，实现从 6 增至 12（历史各 20 和 5 轮另计）。标准相同，够用即止。

本会话用户在方案批准后续发：
> 继续完整有效完成任务。

来源：本会话用户在 R30 实施期间追问权限并明确撤销方法（2026-12-28，按发送顺序）：
> mode: 0o600   这是你加的逻辑吗？用户有要求吗？
> 还有哪些逻辑是你是自己加的这种权限呐等等各种内容。
> 包括但不限于权限、IF-ELSE判断、收集等等各种内容。
> 最后一个打错了，是收紧。
> 自行扩大的全部给我撤销掉，全部给我删掉，复杂度增加多的全部给我移除掉，过多的用户没有要求的逻辑。
> 不得自行给我实现任何一个用户没有要求的任何收紧
> 在任何情况下都不许。
> 相应的内容写入审计的，或者说写入原始文档，要求审计员在任何情况下，主Agent都不得自行实现任何用户没有要求的额外的判断、收紧等等任何内容。
> 要求撤销的方法是将对应的hunk，或者如果那个文件只有对应的hunk，请你将对应的文件直接撤销掉。

来源：同一会话用户在发起审计后中止该次调用并进一步明确顺序和边界：
> 审你妈，现在把对应的代码给我撤掉。撤掉完之后再去审，也就是你的方案审计，审的方案的时候，不得出现超出方案的任何实现内容。
> 什么叫16个文件和当前HEAD完全一致？我说的是撤回你多加的东西，其他的东西保持不变继续。

来源：本会话用户转发撤销后的实际 Guard 输出：
> [guard] 仅修复本次修改引入的违规或测试失败。
>
> [gate] … 选测试  静态依赖图 · 13 个文件
> [gate] … 规则检查  本会话 13 个文件
> [gate] ✓ 选测试  静态依赖图 · 13 个文件  20.2s
> [gate] ✗ 规则检查  本会话 13 个文件  3m47s
>
> ━━ 规则检查  本会话 13 个文件 ━━━━━━━━━━━━
> 原始输出（完整）
> ℹ packages/opencode/src/tool/cancel.ts:26  unknown 解码归边界  类型为 unknown
> ℹ packages/opencode/src/tool/shell.ts:922  unknown 解码归边界  类型为 unknown
>
> ✗ boundary-only-validation  (2)
>   修复方向：业务层禁止重新解码 unknown。把原始输入解码放回实际边界，向消费者提供明确领域类型。
>   packages/opencode/src/tool/cancel.ts:26  1 > 允许 0
>   packages/opencode/src/tool/shell.ts:922  1 > 允许 0
>
> ✗ lint/typescript-eslint(no-unsafe-type-assertion)  (2)
>   修复方向：
>   packages/opencode/src/tool/cancel.ts:26  1 > 允许 0
>   packages/opencode/src/tool/shell.ts:922  1 > 允许 0
>
> [guard] files · 11 个文件 · 4 个错误 · 0 个提示
> 完整日志：.git/guard/logs/规则检查-本会话-13-个文件-1.log
> [gate] ✗ 未通过（1 个步骤）  3m48s

来源：本会话用户在方案重审前继续确认：
> 继续相应的完整任务流程，不要加入一些用户本身没有要求的收紧等的各种内容。我当前去睡觉了，不要question我，你自行完成今天的任务流程。

本会话用户在实施终审及复核时继续要求：
> 高效进行，同时避免过度运行test，你可以复用task
> 继续
> 继续任务
> 继续，高效进行，同时避免过度运行test

来源：本会话主线合入授权、用户最新反馈（msg_2bb35c4c6001sHzrOSR7XjtlwF）及紧随的两次同文提交指令：
> 你可以进行，如果你需要进行commit的话，你可以进行，东西都已经弄完了。
> 高（2 处实缺）：① 取消通知 append() 插在旧 User 消息上造成时间线倒置 + 失效 Prompt Cache；② 非交互 opencode run 完全不等待后台工作；③ 后台 bash 缺端到端与双击 Esc 测试    这一块有问题的，按照我的理解，它一旦取消的话，就是比如用户按下，按按按按下这个双击Esc那这个interrupt之后，那按理来讲，大不了我们就在这个当前消息的末尾增加两条这个system reminder，然后说啊，这个这个工具这个工具怎么怎么样被停掉了，或者怎么怎么样不就OK了吗？没必要说再往前再回溯着去修改之前的缓存过的东西。
> 这一块可能需要你将这个Commit撤回回来，撤回到暂存区中，然后进行调整，再进行Commit。
> 这一块可能需要你将这个Commit撤回回来，撤回到暂存区中，然后进行调整，再进行Commit。
> 继续

来源：本会话用户在进度回顾后重发 §1 的 GOAL 合同，目标仍为 verified-implementation-and-commit。

## 2. Explicit Non-Goals
只改 V1，保留同步、提升、续发、短 ID、提示、模型继承、审批、已读摘要及前台超时。不移植 V2、持久 Inbox、重启接管、后台整段 Code Mode、媒体、Automation、Codex stdin、异步 Question/Permission。不加模型参数、新开关、查询工具、轮询、重试或备用路径。按原文补后台 Bash、双 Esc 与 CLI；移植用例须有上游出处，保留基线断言。

## 3. Repository Context
CONTEXT.md:269,338、docs/adr/{README,0001-triage-labels-and-team-assignment-coexist}.md：RunState 执行，Status 展示，ADR 仅分诊。
根、packages/opencode、T、T/server、P/session/llm、P/server/routes/instance/httpapi、packages/{schema,codemode,core/src/tool} 的 AGENTS.md：包内 Bun、InstanceState、Effect、单一服务图。
.opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md：固定基线和独立审计；script/guard/{check,core/{policy,compare,snapshot},rules/{complexity,size},gate}.ts 与独立导出的原规则 约束层次、复杂度和规模。
P=packages/opencode/src，T=packages/opencode/test，C=packages/core/src，UI=packages/tui。
U 是上游 v2.6.7 `e78283a2217c8c7501c5b45a4687ab1781f8e8c2`，L 是 v1.19.6 `f4e363c8295fa90a03dddc451882fffe8fbce357`；均为 D:/Temp/opencode 下已核对的独立副本，不作为本仓基线。

## 4. Files and Evidence Read
| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| §15 各文件及 C/background-job:120–357、P/background/job、P/session/{prompt:384–444,1557–1616,run-state:131–161,237–269,session:677–695}（集成父版） | 作业等待、作用域、实际取消树、普通合成消息与 noReply 原入口 | observed |
| P/tool/{task:301–535,shell:517–691,truncate:69–74,tool:162–197,registry}，P/session/tools:133–175,329,365，T/tool/shell:2892–2919 | 脚本和直接执行共用解析、权限、归档、进程及工具上下文，现有归档失败不阻止执行 | contracted |
| U core/src/{tool/plugin/{subagent:129,cancel:16–115,shell:573–588},shell/{capture:236,result:93–105},tool-output:95,session/{background,subagent-completion:55–106}} | 原生接口、报告和直接子会话范围；日志 0600 仅见于捕获路径。上游差异不授权添加文件权限或限制 V1 旧入口 | observed |
| UI/src/routes/session/index、P/{cli/cmd/run,cli/kettu/view:186–211,control-plane/workspace:584,server/routes/instance/httpapi/handlers/{session:373–380,experimental:161–173}}、C/storage/cold-storage、P/session/{compaction,message-v2,revert}、schema/src/v1/session、SDK | 确认旧方案影响非后台调用、撤回和存储；消费端已有 source/childID/shellID/state。撤销清单见 §12 | reachable |
| U core/test/{tool-shell:3017,3647,subagent-idle-e2e:482–528,tool-cancel:131–153}、T 与 §18 实跑，Effect 源 Effect.ts:8591 及本库相同调用 | 已有行为切片、作业作用域和真实调用 | observed |

保留 `ddd8119055ef81daac20293e71019b7ac75c8e46`（Core 作业及 V1 适配）与其父 `3114366f5d155f04ce88558e44509840c340ae08`。仅将 `63c5315255de546b511e15ffa668b219e6c68e56` soft reset 到父版；22 个暂存文件与撤回快照一致。保留其他任务的 Kettu EventV2Bridge/onCancel、档位、用量、工具及测试改动；processor 只读；Runner 仅改接纳和取消。
- 作业：C/background-job:18–105,121–307,345–399、C/tool/task:189、P/background/{job,result}、T/{background/job,tool/task,session/prompt:1904–1968}、packages/core/test/background-job、U core/src/session/{background,execution/subagent-report,synthetic}。settle 会先结算已返回的错误；token/scope 标识工作，追加沿原作业；Core 也直接传 Effect。 P/server/routes/instance/httpapi/handlers/session:374–383 和 P/session/{run-state:143–169,session:675–704}：按持久目录进入 abort，按活动 ID 递查子树。 P/session/session:695–713,1024–1039、T/{server/httpapi-session:529–534,tool/task:1522–1597} 要求删除前清理原关联工作，缺失会话 abort 仍成功。 P/background/result:73–120、P/session/run-state:242–250：独立答复可再启动命令。T/effect/runner:206–243、T/session/prompt:6430–6498：idle 可早于旧清理结束，允许替换。
- 消息：C/session/{projector,sql,compaction-boundary,part-view}、P/session/{context-epoch,system,prompt,message-v2,compaction,session,revert}、T/session/{system,message-v2,compaction}、App、session-ui、Kettu view、CLI replay。普通输入提交撤回，压缩重排保尾，取消不得改原正文。
- 执行：P/effect/runner:94–151,195–227、P/session/{run-state:86–109,155–302,prompt:398–470,1590–1660,message-v2:1704,processor:113–143}、C/session/request-usage:181–249、packages/plugin/src/index:234。ShellThenRun 共享 done；取消可早于首个助手。T/session/prompt:2229,4107,4804,5020,5981,6104、T/tool/task:1598–1682、T/effect/runner、C/effect/keyed-mutex、Effect-smol 的 Scope、Latch、FiberSet 约束执行及等待。 T/session/execute:275–285,333–375、T/session/prompt:6433、P/effect/runner:198–213、固定 P/session/prompt:400–440、P/tool/task:461：原取消等待真实清理，idle 先于 Fiber.interruptAs 结束。 P/session/tools:269–279,367、P/effect/bridge:57–82、packages/codemode/src/interpreter/runtime:3622–3638：超时传递 abort 并等原宿主清理。
- 终态：P/session/session:715–735、C/event:120–126,243–369,381–455、C/session/projector:465,547，P/{event-v2-bridge:42–114,plugin/index:405–413,cli/cmd/github.handler:832}。消息头与正文是两个 durable 事件；typed/all、短桥接与普通 listener 有不同执行点。P/agent/agent:233–275、P/session/{prompt:1179–1232,1543,1610–1638,2407,tools:165} 证明模型工具由真实输入的 Agent 决定。
- 传输：P/cli/cmd/run:457–494,654–874、P/server/routes/instance/httpapi/{handlers/{session:94–100,473–510,552–560,event:36–84,permission:16–38},middleware/{workspace-routing:160–234,instance-context}}、P/{control-plane/workspace:395–428,629–642,event-v2-bridge:26–51,permission/index:85–108,292–324,409–465}。/event 直连，全局流转发并重放；代理清除宿主目录。InstanceState 按目录缓存，Effect ScopedCache:776–821 只列已加载值。App context/{permission:298–338,permission-auto-respond:40–59} 以事件目录判自动批准。T/server/httpapi-{event,workspace,workspace-routing,session}、T/permission/next、SDK/v2/{client,gen/{sdk.gen:1350,3159,core/serverSentEvents.gen}} 验证实际接入。
- T/lib/{cli-process,cli-build,llm-server,effect}、script/smoke-opentui-artifact、UI/test/prompt/prompt-interrupt，U cli/src/run/noninteractive:194–223,268–285 和 U cli/test/run/noninteractive:643–697 用于真实终端、子进程和派生工作验收。 P/{tool/task:381–447,background/result:53–81,session/prompt:1613–1624,2013,2412}：追加段可再启后台 Task，执行与首段报告的请求不同。

## 5. Current Behavior
V1 SessionTools→ToolRegistry→Tool.wrap，execute.runChild 共用工具和权限。输入框无补全 5 秒内双 Esc 调 session.abort（shell 模式先退出）。原树取消缺回执，改后按树停、后继可见；模型 cancel 同步返回。
L task.ts:43,98,256,317,336,366：task(description,prompt,subagent_type,task_id?,command?,background?)，开关控制后台，支持追加、提升和通知，Shell 前台。SMARK 另有 inspected_files?、短 ID、父权限和模型继承，默认隐藏后台。Bash(command,description?,workdir?,timeout?,compress_output?)，超预算才归档。
U core/src/tool/plugin/{subagent:33,83,cancel:16,92,shell:62}：subagent(agent,description,prompt,model?,sessionID?) 总后台、按 ID 续发。shell(command,workdir?,timeout?,background?) 可超时转后台，shell/capture:225 主动写实时日志。codemode/tool:153,267、tool:630、tool/runtime:410：普通模式按声明，不限 MCP；脚本 tools.shell 无后台参数，Full 整段 execute 有 timeout/background、path 和 Bun，question、subagent 仍可直调，cancel 在 U 仅 Full 开启时注册；本仓 V1 直接注册 cancel。V1 只移植显式命令后台（含脚本）、报告和取消。
U schema/src/config/flag:7–9,22–28、core/src/tool/plugin/shell:95–108,570–578,671,936–957、core/src/session/subagent-completion:92：subagent_join 独立于 codemode_shell_timeout。启用时直接和脚本 Shell 另可传 persistent（后台且无命令超时），子任务首报不列 outstanding 或报 running。仅上游对照。
U codemode/agents:245、job/list:38、form:159、permission:369：agent.start 与 worker ask/jobs/stop/close，另有脚本、图片、视频 Job；问题和权限阻塞调用者，独立任务继续。Codex rust-v0.180.0 tools/handlers/{unified_exec,unified_exec/write_stdin}.rs：exec_command 的 session_id 可由 write_stdin 送 chars、按 yield_time_ms 等待。均仅对照。
U TUI prompt/index:438,595，protocol/groups/session:850，session/execution:313,351：双 Esc 调 session.interrupt({sessionID,resume:true}) 仅停本进程该会话执行；空闲 false，续 steer 和前置控制，普通队列等待。独立命令和子会话可继续，后报真实结果，无全停清单。直接断子可报取消（subagent-report:276）。模型 opencode.session.interrupt({sessionID}) 递归清作业；cancel({ids}) 限自身与直属，抑制重复。
U protocol/groups/{job:39,shell:11,session:532} 客户端 experimental.job.list 按会话、后代、类型列活动/未消费工作，experimental.job.cancel 有 quiet；shell.list/create/get/output/remove 管状态、退出码和按字节读合并日志；experimental.session.wait 等本进程会话空闲，后台另查。
撤回提交中 append 逆找最后 User，把已发生的工具停止写在启动之前。原 run 前台首次 session.status idle 即停止消费，attach 跳过 finish；后台仍有 job、待投递和后续答复。U 的任务列表和等待端点在本仓 V1 不可用。

## 6. Supported Input Domain and Reachability
- observed：V1 模型工具及 execute 以既有 host 的 sessionID、promptOps、权限和作业服务进入。Task 的 task_id、追加、提升、原无效 ID 和同步分支仍由 Task 处理。Bash 后台为显式布尔，timeout 按原 PositiveInt 解码。
- contracted：后台命令由宿主维护输出文件。前台默认超时和用户显式超时、Task 变体与既有权限继续有效。结束、出错、被停止以真实 Job 为准。
- reachable：用户双 Esc → HTTP abort → 原 prompt.cancel → RunState.cancel、cancelBackgroundJobs 和活动子树；模型 cancel 只操作调用会话的作业与活动子任务。后台 Task 能启动后代并继续执行；清理时父子都可接纳新输入。 删除仍先取消所属工作（含非直属恢复的独立答复）再删除会话行。
- observed：非交互本地及 --attach 的 prompt/command、直接或迁入的 Workspace、复用与追加子会话、直接 Bash 结果、接纳前后中断、准备中插入 Shell 或普通输入、在直接 Shell 或手动压缩后恢复、独占被拒、等待及插件准备时切换 Agent、消息头监听中断、加入既有执行、Goal 续跑、权限与断流；普通请求协议照旧。同一 Task 的结果完成时原工作仍在运行；CLI 可加入不同目录已恢复的子会话。 远端代理、独立同步断开及后续审批见 workload56，跨目录授权见 cross57。 已实测跨请求追加后派生 Task 迟到的审批。

## 7. Required Invariants
| ID | 行为 | 来源及验证 |
| --- | --- | --- |
| INV-1 | 保留同步、追加、提升和原 task_id 续发，默认能显式后台运行 Task | §1 原文及本轮撤销，T/tool/{task,registry} 与 S3 |
| INV-2 | Bash 先按原规则执行；后台交回 ID、PID，实时输出可用时返回路径。归档故障沿用原命令行为 | §1 实时文件与撤销指令，S2、原 shell.test、§18 观察 |
| INV-3 | 作业真实结束时通过原消息入口通知。子任务给出仍在运行的命令，命令结束后再给父任务结果 | §1 后台通信，U subagent-idle-e2e，S3 |
| INV-4 | 用户停止原任务树，取消消息供后续对话看到；模型按 ID 停止所属工作，返回状态；重叠取消等原执行收尾，保留替换执行；删除前清理在途工作并保留缺失会话中断契约 | §1 Esc/Cancel，S4 与 §4 删除、取消契约 |
| INV-5 | 对照 §12 删除本次自加判断、收紧、状态及连带断言；只撤对应 hunk，整文件均为该内容则直接还原 | §1 最新原文、§18 行为与文件核验 |
| INV-6 | 停止说明位于当前可保留历史末端，旧请求前缀不因取消而变化，下一次输入前可见被停 ID | §1 ①③，S5、§18 |
| INV-7 | 非交互 run 保持输出与权限事件消费，等本次后台工作和它唤起的模型答复后退出 | §1 ②③，S6、§18 |

## 8. First Divergence and Root Cause
1. Task 的开关缺省隐藏后台能力；Shell 仅等待 run 结束才返回、输出超过阈值才建文件。偏差发生在工具入口和创建命令处，见 S2、S3。
2. 原 Task 等待只投递完成与错误；Shell 无后台作业，原取消已经能停止树却没有取消消息，模型也没有 cancel 工具。修复位置是工具交还控制权和原 Job 终态，不是另建会话调度。
3. 自行扩大源于将后台通知当作新的持久消息协议、把单个命令的需求施加给所有文件及会话、把上游不同场景的条件当作 V1 必须执行的限制。中间版 35 个业务文件 +941/-258。普通归档写入参数变更、续发拒绝及日志失败阻止启动均有直接对照。按 §1 最新原文撤销源头和全部配套改动。

4. 持久父子关系不随恢复改变，元数据只到上一层。Runner 按 Session 共享，Job 按目录管理。只查本地漏异地命令和空闲中间会话；删除后遗留进程，后续 abort 访问已删接收者而报 500。只查 Job 又漏两次命令间的独立答复。实际 owners 与持久子树可能重合：先停答复再按子 ID 重查会误停替换；传播命令 sessionId 又会牵连无关工作。
5. 追加若捕获新调用者，原报告会错投；只通知最近一层会漏主会话。动态字段强转导致 Guard 两处错误。
6. append 回写 User，停止先于启动；另建 User 改变 parentID，改助手正文污染复制与回放。普通 prompt 会提交撤回。关闭后写回晚于即时续发，日期换代可能丢保留区的提醒，末行也可能是摘要或草稿。
7. run 首次空闲退出，attach 跳过消费。jobs.wait 早于通知和续答；懒连接断线不重放。按历史会话审批会代答，按旧 Fiber 会漏排队、加入、续跑及提升。追加者负责审批，首段负责报告。 若派发整体切到首段请求，追加方只等上层 Job，派生任务的延迟审批将失去应答者。
8. 迁入会话的持久目录可不同于 Workspace 默认目录。恢复 C 的 Task 在调用者目录 B 运行，CLI 从 A 加入，按 A 订阅会漏掉输出、审批和 idle。全局流重复转发与回放，可独立丢 idle；代理剥离宿主目录。把 B 的待答和 Asked 转到 A 会让 A 的自动批准作用于 B，always 也会写错实例。
9. 不同来源在同一子 Runner 内 join，共用末答。中途交付会误报工具步骤、旧作业仍能停新执行。只协调有父任务的输入会漏直接 Bash，写入后再排队会把已取消的工作留给 ShellThenRun。提前写权限或读取身份会影响旧工作或覆盖用户选择；仅看是否登记会把独占失败后留下的空闲 Runner 当作忙碌。回调整会话取消会停别人的命令。见 §18。 相同 notify 也不能在异步准备之前判定合并；原执行可在插件返回前结束或取消，普通 loop 随后新启却没有 finish 或取消归属。
10. 准备期间可启动其他输入。先写再加入让旧 Runner 看到尚不可独立取消的消息；单独删除排队工作又会漏掉父通知。取消选择时复制动作会在交接后停错对象。沿子会话同名 ID 扩展可能停错别人的命令。已完成的输出不能随待唤醒工作丢弃，零助手请求的中断可能早于首步身份冻结。
11. 普通输入能在插件准备期间改变 Agent/模型；仅更新发布时间会令旧身份重新生效。结果发布时在头事件的普通同步回调被中断，会只留下头而没有正文。
12. Task 直接停止 Job，done 和 idle 都早于子模型清理。若中断绕开原 cancelFlights，外部取消会提前返回，甚至重选刚提交的普通输入。只缓存旧动作仍会扫描替换 Runner。必须在停原执行前按原入口登记。 若登记只覆盖单项停止，随后加入的整会话中断会漏掉正在执行的独立孙会话。 同步 Task 的 abort 若只按根 ID 停 Job，子任务已独立运行，会在 Execute 超时后继续。 等后代清理再停 Job，子 Runner 先退，已中止的助手会经 BackgroundResult.text 和 settle 结为 error，错误报告会重启父模型。

## 9. Responsibility and Seam
Task 和 Bash 复用 Job，BackgroundResult 负责投递及登记请求等待。SessionPrompt 管输入、停止登记与锚点；Job 汇合活动工作，RunState 管接纳，Runner 交出执行权。Session 清理后删除。SystemPrompt 与 ContextEpoch 投影。EventV2 管监听时序，CLI/HTTP 管等待和消费，Permission 按执行实例应答。

## 10. Single Approved Primary-Path Design
> 自行扩大的全部给我撤销掉，全部给我删掉，复杂度增加多的全部给我移除掉，过多的用户没有要求的逻辑。
> 要求撤销的方法是将对应的hunk，或者如果那个文件只有对应的hunk，请你将对应的文件直接撤销掉。

本次无条件以 §12 指定的原行为替换中间方案，同时保留下列从固定基线到目标的全部功能。每项撤销立刻对原入口生效；不保留切换条件。可见差异及验证见 §12、§18；仅用户明确再要求才重新考虑已撤销内容。

1. 复用专用 Task 后台开关，缺省 true，显式 false 关闭；未传 background 仍同步。保留原查找、短 ID、无效提示、已读摘要、权限、模型、重试和结果预算。启动和追加共用 runTask、实际执行中断收尾和 running 回执；提升仍由 ctx.metadata 展示，由原调用者持有通知。
2. Bash 在授权后用同一份原命令参数选择原 run 或后台交接，后者也只执行此 run。前台默认超时照旧，后台仅显式超时才终止。实际进程交给 Job，sh_ ID，title 为命令，metadata 用 sessionId、parentSessionId、background。前台沿原 abort；启动握手复用 C/process:97–114 的 AppProcess.waitForAbort，把工具 abort 转为 Effect.interrupt，仍走 jobs.cancel；启动前失败或中断解除等待；发布 PID 后由 Job 信号控制，工具返回不杀进程。沿原编码、清理和 archive/sink，后台开头归档空串以便实时追加，写失败沿 failArchive，无路径不显示。文本、metadata 和脚本值返回 shellID、pid、fullOutputPath、path。
3. Task、Shell 在原 scope 经 SessionActivity、一次 jobs.wait 交付完成或错误。复用 synthetic text、background-result、source、childID 或 shellID、state。Task 沿原正文、错误与 32,000 字符预算；首报列调用者尚未完成的作业且标 running。子 prompt 和 nudge 接收实际报告，工具及 handleSubtask 按当前输入传递。保留父 Agent、variant 及组合 persistent 档位；按接收者当前身份投递。
4. 首答由 Task 的 runTask 在原 prompt 返回后取正文、必要时沿原 nudge，再交 Job 结算；由结果独立唤起的答复沿 BackgroundResult.resume 的 finish 在实际执行退出时交付。成功或错误通过原父 dispatch，中断立即记停止，只由实际执行报告一次。工具续跑、结束和错误只有原 runLoop 判定，绝不在换输入时合成成功。
5. Task 启动、追加及所有后台完成或错误通知（含直接 Bash）共用 SessionPrompt 提供的 TaskPromptOps.turn。先登记可停工作，同一来源也等接收会话空闲，复用 KeyedMutex 和 Runner 接纳。每个结果独立受理；派发在独立 Fiber，原 Task 不等其后报。接纳后 Task 才写原派生权限、Agent 与模型，通知才读接收者及撤回状态；普通输入照旧。owners 按实际调用由近到远构造，命令 sessionId 指执行会话，parentSessionId 指任务调用者。
6. 复用 Core 作业表、token、scope。report 随作业，extend 递增 pending 时用原 ExtendResult 携带首段报告，沿 tail、token、序号、scope 串行；参数、执行和审批仍属追加者。原直接传 Effect 仍有效。终态释放 report。
   将原独立答复 Set 从 RunState 移入作业实例，track 在原答复作用域登记及移除同一对象。running 是惰性读取：返回独立工作引用和活动 Job 的快照，统一为 Work（ID、owners、取消动作及作业可用的 type、metadata）。Job 按原 token 取消，答复执行时取当前动作。V1 用 ScopedCache.values 汇合已加载实例；原 list/get/start/extend/wait/promote/cancel 仍按目录，不将答复伪作 Job。
7. Esc 沿 cancelSession、active 和 Session.children 选活动子树，回到逐个子会话清理。active、cancel、cancelWork 和有实例时的 Session.remove 同用 running。中断按实际调用链或自身 ID 选择；无调用链按原元数据递推。删除沿 owners、作业 ID 和原 sessionId、parentSessionId 匹配，执行绑定动作，再递归删除持久子会话和原行。无实例语义照旧。
   作业中断把 Reply.cancel 交私有 cancelSession。首发沿原 cancelFlights、Deferred、Exit 共享清理，固定子会话、消息、Runner 及活动工作。单项只停本工作；整会话首发或加入标记 whole。Prompt 把每个活动子会话的 cancelSession 动作交给 RunState.cancel，依次将原作业中断、子会话动作和本级 Runner 或 idle 放入原 Set，用原 Effect.all 并发执行，最后按原消息快照结算。Job 在关闭 scope 前发布 cancelled，递归经过原取消登记；不等一方清理完才发起另一方。外部等原 Exit，内部不等自己。
   RunState.reply 在准备前只等忙碌 Runner 的 onIdle。Task 由 Job 持有；独立答复登记等待 Fiber。Runner.ensureRunning 在原锁内接纳：忙时锁外等 idle，空闲时把当前 Runner.cancel 交给工作。等待不提交消息，不占 ShellThenRun。允许普通输入、直接 Shell 和维护插入。
8. Task、Shell 的 inject 交给 Job。在唯一 running → cancelled 转换、done 结算后直接通知，ensuring 关闭 scope。wait 只投递完成、错误。BackgroundResult.deliver 对取消通知全部实际 owners，待 Undo 的正常报告只通知直接接收者，均走 TaskPromptOps.remind；其余走原 prompt。已完成或失败的通知在等待接收时被中断，原文作为系统提醒交给直接接收者，有父任务则报告后续答复被停。SessionPrompt 只读 Session.messages，通常从 CompactionBoundary.latest 的 tailStartID 或 markerID 取窗口，Undo 可跨压缩，保留撤回前缀及部分撤回的边界行。用 MessageV2.filterCompacted 选末条，排除临时摘要并识别 retained tail。含真实 ID 和状态的提醒在完整块后交付，不创建输入或触发推理。
9. V1 注册 cancel({ids})。模型与同步 Task 的 abort 共用 cancelWork，按调用者在 owners 的位置和目标 ID 从 running 选组，直接接收者仍能按 sh_ ID 停命令。空组不操作，历史 get 只区分 finished/missing。原生 abort 和 Effect 释放共用本次 Effect.cached 取消，避免重新选择。普通 busy 和历史不赋予取消权。
10. P/session/{tools,prompt} 已注入 promptOps，声明 Tool.Context.extra 与 Shell 的 PromptContext，沿 Task 现有缺失检查。无 unknown 断言。Shell 测试和评估装配 Session、Job，两个直接评估点用 Effect.scoped；同步参数快照、目录及 TUI 默认值。
11. 在原 context_epoch 的 Stored.updates 追加消息级更新。未初始化时 SystemPrompt 复用事务外 Git 采集和原 generation、CompactionBoundary.latest。immediate 事务内重读胜者、沿 write 且保持 time_updated。lifetime: "message" 随消息存续，换代仅延续可见锚点的此类提醒；日期与 Astra 规则不变。沿 projectUpdates、projectMessages 在缓存块转换之后输出 <system-reminder>，不改消息、Part、SDK、复制和回放。 换代和日期判断共用同一可见锚点条件。
12. CLI 订阅和审批用 x-opencode-run-session 按根会话沿原 WorkspaceRouting 选执行端，保留原代理。原 /event 仍按目录和 Workspace 过滤；CLI 同一订阅也接收根 sessionID 的事件及 metadata.opencodeRun 匹配本连接的子级审批。server.connected ID 经 x-opencode-run 交同步 prompt/command，仅此请求提供 Run（ID、FiberSet）。Permission.requestUser 在实际执行实例登记和发布，Asked 带连接标识；该次 pending 条目以 Context.pick 只保留原 InstanceRef、WorkspaceRef 和连接 ID，随原待答释放。CLI 只答本连接，原 once/reject 带同一 ID。HTTP 传给 Permission.reply，带连接的调用从已有 ScopedCache.values 按审批 ID 和连接查待答，在原位置执行同一 reply，缺失仍报原 NotFound。普通应答沿原实例，原授权、always、拒答联动和执行位置不变。
13. startPrompt 创建请求作用域并保留原清理、代理解析、文件与插件准备。prompt 统一发布消息和原用量记录。独立工作取得 Runner 才发布，按实际发布时间写入并在该次 work 内执行原 runLoop；普通输入沿原先发布后 loop，noReply 只发布。两路共用同一执行循环。工具或 Run 的 Origin 在可见前按 MessageID 绑定，退出释放；仅独立输入仍 running 且零助手时按该 ID 结算 aborted。每轮按 goalTurnID 或 user.id 取来源，工具与 subtask、两处 Goal 续跑沿用同一来源；公开 loop 不带私有参数。
   实际完成及错误通知的本条 Turn 标记 receipt。发布时重取接收者当前 Agent 与 currentModel，同一 info 用于历史、请求和工具选择。后续只继承 scope、Run 和父报告。EventV2.withDeferredListeners 只包住这组结果写入；以临时 Context.Service 保存本次 durable 事件的普通回调。原 projector、实时流与 finalizerSafe 照常按事件送达；头与各 Part 写完才恢复可中断状态，依次执行普通回调。失败照常退出，不包住模型执行。
14. Report 持有调用链、接收函数和派发。后代沿用根 dispatch，仅通知工作绑定原报告请求，在原工具 scope 派发一次。observe 从派发调用处取实际执行请求，与报告请求按对象去重，各自的 FiberSet 只登记同一 Fiber.await。无请求无等待，工作仍归原作用域。显式后台、提升均在交还前登记，追加者仍观察原 job.wait，不另报结果；派生工作在上段退出前登记。同步 handler 等 action 和集合清空。
15. 沿 EventV2 在请求期监听根会话已发的最近 idle ID，随作用域退订。结束条件是 14，idle 只定位消费进度。用 x-opencode-run-end 返回该位置，prompt/command 共用收尾：已读到或无位置则关闭订阅，否则读到指定 ID。共享会话其他 idle 不会提前退出。SDK 用 sseMaxRetryAttempts: 1，断流沿同一 signal 结束等待并报非零；无重连、重放、轮询或新增时限。

## 11. Secondary and Replacement Path Inventory
> 不得自行给我实现任何一个用户没有要求的任何收紧
> 在任何情况下都不许。
> 要求撤销的方法是将对应的hunk，或者如果那个文件只有对应的hunk，请你将对应的文件直接撤销掉。

- §12 整体为明确撤销，覆盖所列变化的全部入口，替换生效而非失败后启用。同步/后台、命令/任务、终态和取消是主合同分支；脚本是原透传；原归档失败语义与无效 task_id 处理是既有行为。 extend 兼容原 Effect 和按原作业构造的工作，二者均进入同一个 fork，按输入类型直接执行，无失败后换路。
- 新增替代成功路径和独立诊断分支均 0。CLI 等待为主合同，FiberSet 只观察。原本地/代理分派，直连执行端，不转交宿主目录。Task 与结果在原接收路径协调；中断和删除同用已有工作，排除补偿队列、轮询及失败换路。

## 12. Workaround Deletion and Replacement
| 撤销对象与原因 | 还原后行为及边界 |
| --- | --- |
| C/background-job.ts、C/storage/cold-storage.ts | 已整文件撤回提升回调顺序与分叉回执 ID。仅前者按 §10.6、8 添加真实作业身份与取消通知，保持原提升、结算、按 ID 操作和存储行为 |
| P/cli/cmd/run.ts、T/cli/run/run-process.test.ts | 撤回CLI 额外状态监听、失败重判、自动拒答、权限追溯、全局订阅、按帧传目录和审批移位及配套断言。用户明确要求的真实等待仅用 §10.12–15 和 S5/6 |
| P/session/{prompt,session,revert,tools,message-v2,compaction}.ts | 整文件撤回普通输入等待、取消来源/子集合、同来源提前合并、特殊接纳、重取上下文、账本改写、撤回清队、脚本证据、回执查询和重放；Session 仅对齐 §10.7 删除前清理，prompt 加 §10 作用域内的输入归属、私有执行参数、零助手结算、子 ID 选择和系统更新入口，原公开入口不变 |
| P/session/run-state.ts | 撤回 inbox、旧返回结构、排队定向取消和 closingJobID。去独立 replies 表与 linked 分组，active 仍是字符串数组，执行权由原 Runner 交接 |
| packages/schema/src/v1/session.ts、packages/sdk/{js/src/v2/gen/types.gen.ts,openapi.json}、UI/src/routes/session/index.tsx | 删除本任务旧修改；删 backgroundReceipt、receiptIDs 及 Undo/Redo 特判，UI 仍读原消息；不编辑生成物或撤掉其他已提交字段 |
| P/tool/{tool,truncate}.ts | 撤销旧的额外接线和公共文件权限；truncate 已恢复则不重复写。Tool.Context 仅加 §10.10 已有字段的编译期声明以消除真实 Guard 命中 |
| P/tool/{shell,task,cancel,registry}.ts、P/background/result.ts | 按 hunk 撤销抽出的 abort 监听、额外阻断、日志打开等待、直属恢复限制、取消等待、旧报告拼接、额外最少 ID 数、重复指令。删除 BackgroundResult 服务及装配、waiting/pending 两表、接管和上下文复制。此文件同时承载 §10 用户要求的真实通知，保留无状态正文和投递 |
| §15 的测试、提示和工具目录 | 移除非直属拒绝用例、收件箱专用替身/依赖和已撤销门槛对应的快照。基线已有断言保留 |

## 13. Forward Traceability
| 要求 | 路径与文件 | 验证 |
| --- | --- | --- |
| INV-1 | RuntimeFlags → Registry → Task + UI/context-usage；同步取消见 INV-4 | task、registry、context-usage，原 task_id 及 §18 ownership47 等待时权限、Agent 和 post50 实际助手，entry48/owner48 请求终态，nested54、审批见 INV-7 |
| INV-2 | tool/shell/prompt → Shell.run → Job/Truncate、C/process → 直接与 execute | S2、shell、parameters、归档故障观察、原 tool.shell abort |
| INV-3 | Task/Shell wait → P/background/result → TaskPromptOps → P/session/prompt 、C/event 的发布与执行 | S3、原追加/提升、快速完成、原调用者、§18 连续交接、两种工具续跑、首次作业结算、直接 Bash 独立答复、entry48/owner48 续发、admit61/regular49 交接、post50、listen50、same55、multi-output55、Core event、nested-approval64 |
| INV-4 | Task、Shell → C/background-job、P/background/job、P/background/result → P/session/{run-state,prompt,session}、P/effect/runner、P/tool/cancel、C/event → 原活动工作与保留区系统提醒 | S4、父停/子停、跨调用、跨会话追加、真实嵌套及中间层空闲后两种取消消息的模型续发、替换 Job/Runner、普通输入、Undo 续发、排队、等待、实际执行及交接中的取消、active47、entry48/owner48、admit61、post50、T/effect/runner、T/session/execute 四种清理和 prompt 重叠取消、§18 replacement52、tree53、nested54、same55、esc55、cross-job58、cross-parent58、other58、delete59、deep-delete60、independent61、direct61、replacement62、parent62、cancel-state63、job-replacement63 与 §4 原删除和缺失中断用例 |
| INV-5 | §12 每项 → 原调用者 | 两项撤销实验、原包测试、逐项 Git 文件及 hunk 对照 |
| INV-6 | UI Prompt → HTTP abort/模型 cancel → C/background-job → P/background/result → P/session/{prompt,system,context-epoch}、C/session/compaction-boundary → 原模型块投影 | S5、§18 模型取消、手动压缩保尾及未完成摘要清理、旧日期撤回、跨会话、嵌套及跨目录取消 |
| INV-7 | P/cli/cmd/run → HTTP middleware/workspace-routing、handlers/{session,event,permission} → P/{session/prompt,tool/task,background/result,permission/index} → 执行端 SSE、权限答复和 stdout | S6、§18 新建和迁入 Workspace、复用、目录、排队、加入、两种追加、直接进入子会话、空闲 Runner、Goal 续跑、cross55、workload56、cross57（App）、permission/next、p42、断流、提升、嵌套、--command、nested-approval64、origin-approval64 |

## 14. Reverse Traceability
| 保留概念 | 依据 | 既有逻辑缺口 |
| --- | --- | --- |
| Task 默认广告及 UI 同步、一次执行和追加共用中断 | 1/4，原 Task 及追加观察 | 关态缺省不可见，原 extend 未接续发的中断收尾 |
| 首次通知与实际会话链随作业存续、追加时绑定工作 | 1/3/4，C/tool/task、原 extend 测试与 §18 CROSS | 只传已构造的 Effect 会把后续工具和取消都交给追加者；只传 ID 无法复用原实际报告回调。用既有 SessionSchema.ID 表达会话，原消费者仍传 Effect。沿用原 ExtendResult，不新增接收表或重复查询 |
| Bash ID、Job、PID 握手和实时归档 | 2/4，U shell 与 S2 | 旧工具只返回已结束结果，超限才落盘；交回 PID 前需响应原 abort，复用现有进程等待，不重复监听实现 |
| 等待、活动登记、报告标签与子会话新答复 | 3/4，U 通知和原 Task 等待路径，S3 | 原 wait 回调没有命令、取消或首报之后的工作，独立命令可跨原步骤 |
| cancelWork、调用者和同步取消复用 | 1/4，U cancel、S4、§18 nested54 | 普通用户输入没有任务来源；只有活跃操作及调用者可选中工作，历史只供展示，不拿忙闲判断权限。只停单个 ID 漏独立后代，两个退出入口重新选择会取到不同工作 |
| 终态 notify、deliver 与 TaskPromptOps.remind | 4/5/6，Job.cancel 及 §18 | 进程关闭后异步补写会晚于下一请求；只有真实取消 owner 能在释放前选准原通知。普通 prompt 会清理撤回，改历史 Part 会破坏前缀和正文 |
| turn、原 keyed mutex、独立接纳和真实 Exit | 1/3/4/7，§18 same55、esc55、multi-output55、ownership47 | 准备前 join 既可能只拿到整轮末答，也可能实际新启。所有后台结果登记后再等接收，首答与后报各归自身，普通输入仍可合并 |
| Reply、onIdle、Work 与 track | 1/3/4/7，§18 independent61、admit61 | 只读 Job 漏后报，单独维护两组选择会漏删除。移用原作用域登记，保留同一对象至执行结束，独立答复不另建 Job |
| 独立输入在原 Runner 内发布、按发布时刻排序 | 1/3/4/6，§18 admit49、regular49、entry48 | 异步准备前不能决定稍后的执行归属。持久化后才排队或加入会把已取消任务交给其他执行，按准备时间排序会插入旧前缀。锁内只决定归属，后续等待和模型调用均在锁外 |
| 终态保留与按输入结算 | 1/3/4/6，§18 entry48、owner48 | 取消模型工作不能抹掉已完成的结果；首次助手前还没有处理者掌握该请求，精确交给原输入的作用域 |
| running、Running、原 token 和 V1 实例接线 | 4/6/7，C/background-job、§18 替换和跨目录 | list 只有本地快照，既不绑定目标又漏别处活动，删除仅用直接元数据又会漏掉实际调用链。按原 token 执行，用现有实例缓存发现活动工作，无第二份登记 |
| cancelFlights 的 stop/whole、同批子会话动作 | 1/3/4/6，原 Execute、§18 replacement52、tree53、ownership47、四条父级中断 | 只等单项会漏后代；按 ID 迟到重选会误停替换；等待子树后才停 Job 会报失败。复用原 Exit 和并发动作集合，由 Prompt 选子树，RunState 协调执行 |
| 实际接收者身份与撤回期间追加 | 1/3/4/5，原 Task 身份、U synthetic、§18 | 旧身份覆盖后来的用户选择；普通输入会先提交撤回，待撤回区随续发隐藏，只在现有保留尾部追加 |
| receipt、原用户发布与短时延迟普通监听 | 1/3/4，§18 post50、listen50 | 准备时选定的身份可过期。单事件不可中断不覆盖头和正文之间的监听，整段屏蔽中断会挂住退出；finalizer 独用会丢普通监听。仅结果组推迟可阻塞回调，沿已有身份查询和写入 |
| Tool.Context 的 promptOps 及 Shell 夹具装配 | 2/4/5，§1 Guard 及类型输出 | 动态字段是 unknown；只补已有宿主类型。原测试装配缺 Session 和 Scope |
| 原 epoch 写入及消息级寿命 | 4/6，S5、§18 旧日期撤回对照 | 原更新有日期和 Astra 寿命，无消息所属标识，换代全部淘汰。给新提醒标明寿命，沿原锚点判断；复用 system 的 Git 和数据库，原冷启动场景还没有 epoch |
| SSE 首包、请求内原 idle 监听与断流终止 | 7，S6、§18 共享会话、代理断流 | SDK 惰性读取；返回已发布位置可对齐异步消费，断流不能再等旧事件。原 SessionStatus 不知道谁在等待或 join |
| Run、observe 与 dispatch | 1/3/7，U CLI、§18 提升及追加后审批 | 全局计数混入无关会话。只等 Job 漏答复，只等首段派发又漏执行方审批。原请求集合按各自身份等待同一次派发，沿原接收者报告 |
| 原 MessageID 到 Origin、forTurn | 1/3/7，§18 加入、排队、自动续跑 | join 不执行后来者的 work；Run 和 Report 必须同时由真实采纳的输入决定 |
| 执行端订阅和连接应答 | 1/7，§18 cross55、ws45、workload56、cross57 | 只看订阅目录漏 join，转用全局流会重复且独立断开。审批 URL 缺会话；持久目录不能定位实际待答。用原 pending 定位执行实例，不改 App 或登记新表 |
| 有效历史末端 | 6，§18 已完成和未完成压缩、Undo | 原热扫描只给持久顺序，复用原可见历史和压缩投影，既不改原始消息也不创建第二套摘要识别 |

## 15. File-Level Change Plan
| 文件 | 动作 | 用途 | 预计行数 |
| --- | --- | --- | --- |
| packages/core/src/background-job.ts | 修改 | 统一活动工作，作业按 token 取消并随终态释放报告 | +46/-7 |
| packages/core/src/event.ts | 修改 | 结果正文写完再执行普通监听，保留原事件顺序和短监听 | +16/-1 |
| packages/opencode/src/background/job.ts | 修改 | 按实例登记独立工作，汇合已加载实例 | +7/-1 |
| packages/opencode/src/background/result.ts | 新增 | 共享结果、作业报告与通知执行；执行方和接收方共用一次派发 | +124/-0 |
| packages/opencode/src/cli/cmd/run.ts | 修改 | 订阅执行端，按会话和连接应答，读到实际结束位置，断流报错退出 | +34/-27 |
| packages/opencode/src/effect/runner.ts | 修改 | 独立工作在原锁内接纳并绑定取消，复用原状态和中断 | +8/-3 |
| packages/opencode/src/effect/runtime-flags.ts | 修改 | 后台 Task 参数默认可用，复用专用开关 | +2/-1 |
| packages/opencode/src/permission/index.ts | 修改 | 待答保留执行位置；在原实例应答 | +17/-5 |
| packages/opencode/src/server/routes/instance/httpapi/handlers/event.ts | 修改 | 同一订阅接收会话事件和连接审批 | +8/-2 |
| packages/opencode/src/server/routes/instance/httpapi/handlers/permission.ts | 修改 | 将应答连接 ID 传给原服务 | +4/-1 |
| packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts | 修改 | 等派生工作，返回已发布位置 | +27/-5 |
| packages/opencode/src/server/routes/instance/httpapi/middleware/workspace-routing.ts | 修改 | 按根会话定位订阅与审批的执行端 | +5/-1 |
| packages/opencode/src/session/context-epoch.ts | 修改 | 事务追加系统更新；换代时只延续仍有锚点的消息提醒 | +27/-4 |
| packages/opencode/src/session/prompt.ts | 修改 | 统一接纳后按当前身份发布与结算，按原登记共享取消范围并投影提醒 | +103/-29 |
| packages/opencode/src/session/run-state.ts | 修改 | 固定本轮工作并协调子树清理，按忙闲交接 | +48/-32 |
| packages/opencode/src/session/session.ts | 修改 | 删除前按原关联和实际调用链清理活动作业 | +3/-3 |
| packages/opencode/src/session/system.ts | 修改 | 复用当前数据库和环境采集提供系统提醒写入口 | +8/-1 |
| packages/opencode/src/tool/cancel.ts | 新增 | 模型与 Task 共用按调用者和 ID 的取消，已结束记录只决定文字 | +42/-0 |
| packages/opencode/src/tool/registry.ts | 修改 | 登记 cancel，复用现有 Job 依赖 | +4/-0 |
| packages/opencode/src/tool/shell.ts | 修改 | 原参数交给 run，后台等待 PID 和归档后交还 | +100/-15 |
| packages/opencode/src/tool/shell/prompt.ts | 修改 | 公开 background、如实说明前后台超时和通知 | +8/-4 |
| packages/opencode/src/tool/task.ts | 修改 | 接纳时写恢复权限，追加继承报告；追加调用等该工作，原调用者处理后续通知和提升，abort 绑定本次调用 | +49/-112 |
| packages/opencode/src/tool/tool.ts | 修改 | 声明原 promptOps 和使用它的工具宿主类型 | +4/-1 |
| packages/opencode/test/cli/run/run-process.test.ts | 修改 | 后台 Bash 子进程、真实双 Esc 和续发 | +110/-0 |
| packages/opencode/test/eval-shell-intent.ts | 修改 | Shell 评估装配复用 Job 与 Session，两个直接执行点用 Effect.scoped | +5/-3 |
| packages/opencode/test/session/execute.test.ts | 修改 | 脚本命令 ID、PID 和实时日志；补现有工具上下文装配 | +24/-0 |
| packages/opencode/test/session/prompt.test.ts | 修改 | 共用装配与真实子任务，验证运行及完成报告、取消后命令停止 | +61/-0 |
| packages/opencode/test/tool/__snapshots__/parameters.test.ts.snap | 修改 | 同步 Bash 参数快照 | +5/-1 |
| packages/opencode/test/tool/registry.test.ts | 修改 | 原关闭开关测试显式关闭 | +5/-1 |
| packages/opencode/test/tool/shell-prompt.test.ts | 修改 | 保留既有参数清单检查，补 background | +1/-0 |
| packages/opencode/test/tool/shell.test.ts | 修改 | Shell 两个夹具装配原 Job 和 Session | +6/-0 |
| packages/opencode/test/tool/task.test.ts | 修改 | 显式关闭及默认启动；补工具上下文，撤销额外断言 | +12/-3 |
| packages/tui/src/util/context-usage.ts | 修改 | 显示时读取和工具相同的开关默认值 | +4/-2 |
| packages/tui/src/util/tool-definition-catalog.json | 修改 | 同步命令及取消工具说明、参数 | +5/-1 |
| packages/tui/test/context-usage.test.ts | 修改 | 原环境组合的默认值与实际行为一致 | +1/-1 |

## 16. TDD Behavior Slices
S2 从 execute 读取日志、ID、PID，S3/S4 真实 Task→Bash 观察首答、后报和按 ID 停止。沿 §4 上游用例，§18 已红。显式关闭用 false。保留原断言。中间方案只在临时目录控制交接：原清理闸门、跨目录 idle 后中断或删除、非直属恢复后删除，含两次命令间模型尚在运行的情况、旧答复退出时发新输入及嵌套 Task 终态。
S5 先跑真实双 Esc：复用 T/lib/cli-process、原 TUI 的 attach 命令、core/pty 和 @xterm/headless（本仓 smoke）、U tool-shell:3572–3654 及用户明确要求。真实 HTTP 发出后台 Bash，下一轮流保持打开。见确认栏后按第二次，观察 interrupted，验证 PID 已停，续发后原 provider messages 为前缀，末尾能看到对应 ID 的停止提醒和新输入。原始基线命令不交接，撤回提交改写旧前缀。
S6 本地与 attach 用 U cli/test/run/noninteractive:643–664 和原 CLI 子进程夹具。真实命令模拟延迟计算，只有模型收到实际计算输出才提供最终答复。旧实现两端都缺该答复。子任务、命令入口及撤回用 §18 隔离验证，不为过渡设计加断言。 远程用独立服务、真实迁入、后台审批和切断同步流，与普通执行对照。 跨目录时用 App 原函数判断真实事件。 两条 attach 向同一任务追加，派生子会话延后请求原审批，观察原接收者的最终输出。

## 17. Comments
仅补充 C/event 延迟监听是为了避免中断后留下空消息头。

## 18. Verification
D=D:/Temp/opencode。除注明外工作目录 packages/opencode。命令前采用包内测试环境 OPENCODE_DISABLE_PROJECT_CONFIG=false，清除外部 OPENCODE_CONFIG_CONTENT。临时替换仅在方案实验中使用。 D/v1bg40- 后的花括号列出实际传入的各个文件。

- 固定起点 `bun test --config=D/v1job31red.toml ./test/session/execute.test.ts ./test/session/prompt.test.ts -t "returns the shell id|reports immediately with running|cancels a reported subagent"` 用 git show 9905fda24c4e 原始生产文件和既有模块路径映射，仅加入保留用例。0/3，原命令未返回（30 秒超时）、缺 cancel、默认禁后台。撤销前 `bun test --config=D/v1job31old.toml ./test/tool/shell.test.ts ./test/tool/task.test.ts -t "observe job archive|observe original task resume"` 0/2，Shell output archive unavailable 和 not a child；撤销后原调用 2/2，ARCHIVE true completed true undefined、RESUME true true。仅在夹具内模拟归档 disk full、用真实已有非直属会话。
- 63c5315255 §18、23：快速报告、Undo、非直属恢复、旧动作与替换、深层停止、跨会话追加均通过。
- `bun test D/v1bg40-flow.test.ts` 在撤回树 0/3。真实后台 bash 已完成交接；调用 HTTP abort 后 3 条消息中回执写在第 1 条。旧 provider messages 长 28580，索引 27997 已变化，cancelled 在 28139，启动答复在 28840。两种 run 都在 2 次模型请求后以 0 退出，只输出前台或空白。测的是实际 HTTP 请求前缀，未假设远程服务计费或命中率。
- 固定生产 TS 对照：`bun --preload D/v1bg40-r1.ts D/v1bg40-build.ts D/v1bg40-pre-build`，OPENCODE_TEST_BUILD_DIR 指向此目录，`bun test D/v1bg40-flow-d.test.ts` 0/3。沿现装依赖和原模块映射，Bash 不返回 ID，本地只得 Started，attach 无后续。撤回树单跑双 Esc，PID 已停但改写前缀。测试服务用编译版，TUI 编译版报 Effect.tryPromise，改用本仓开发入口 Bun 源码 attach、真实 PTY 确认中断。
- 临时目录对照和原命令见 6663217bc6f9、4590c874e187 §18。独立 User 改变 parentID，原撤回、审批和 Workspace 会挂起或错投。按实际输入交接后，admit49 等 26/26；post50 身份变化和监听中断 0/2，实际发布统一后与 listen50 等 13/13。
- 集成 f8f2c095890afe0b5c23626f5b4c62d114183c54 对 3114366f5d；D/v1bg40-projection64.ts 从 f0fd511a6282 增量投影为 ddc78707f3e7903b7f7a4365b5a197e8972834d7 对 9905fda24c4e。增删逐项相同，两份 diff --check、三组 compareSize 与结构通过。根目录 GIT_INDEX_FILE=D/v1bg40-a64-complete.index 下 `bun script/guard/check.ts . --staged` 33 项 0 错 0 提示。
- 同路径历史 f16f9a517f26、82beb9650166、6663217bc6f9 §18/23 含完整命令与结果。原 replacement52 误停替换、tree53 漏孙会话、nested54 超时漏后代、same55 漏通知或额外推理，沿 §10 交接后通过。跨目录 cross55 漏审批和 idle；全局流在 workload56 重复输出、审批 404 或断同步挂起，审批移位会使跨目录错误授权。直连原执行端和原待答后通过。
- cross-job58、cross-parent58 三条中断原来都漏 PID；delete59 清理后 abort 曾返回 500。复用 running 后 5/5。deep-delete60、independent61 删除原调用者后仍能发命令，统一 owners 和活动登记后已停。replacement62、parent62、job-replacement63、cancel-state63 在旧清理期间误停父子替换或将取消记为 error 并重启模型，同批中断后 4/4，两层均 cancelled、父模型仍 2 次调用。
- §23 环境。OPENCODE_TEST_BUILD_DIR 指向 final63-build，`bun test D/v1bg40-nested-approval64.test.ts`：两条 attach，原 A 启动 C，B 追加，C 再启 G。第 9 次请求后放行 G 的 Bash。B 已退出 0，1 个审批滞留，6s 内 A 无结果。构建加 --preload D/v1bg40-a64.ts，指向 a64-build，原例与仅 B 自动批准的 origin-approval64 均为零待答、两端退出 0，A 独得 FINAL-CONFIRMED。下列并发组 15/15。
- 正式 `bun D/v1bg40-build.ts D/v1bg40-final64-build`，指向该产物，去掉预加载。复跑 `bun test D/v1bg40-{nested-approval64,origin-approval64}.test.ts` 和 `bun test D/v1bg40-adopt44.test.ts D/v1bg40-join43.test.ts D/v1bg40-append-nested.test.ts D/v1bg40-p42.test.ts D/v1bg40-owner.test.ts D/v1bg40-b.test.ts -t "automatic active goal|enters active child|concurrent append|run joins ordinary|queued run|reused child|dropped stream|nested work|resume and wait|promotion|unrelated idle|run waits for a shell postscript false"`。
- `bun test D/v1bg40-flow.test.ts`、`bun test ./test/cli/run/run-process.test.ts`、`bun test D/v1bg40-{replacement62,parent62,job-replacement63,cancel-state63}.test.ts -t "interrupt parent"`、`bun test D/v1bg40-{cross-job58,cross-parent58,other58,delete59}.test.ts`、`bun typecheck --incremental --tsBuildInfoFile "./node_modules/.cache/tsgo-v1bg64.tsbuildinfo"`。仅 P/background/result 派发接线改变，沿用 §23 已通过的 Core 类型与测试、消息、撤回、工具、取消、权限和远端专项。
- 根目录 `bun script/guard/gate.ts stop --files <§15 全部 35 文件以逗号展开>`、精确索引 `bun script/guard/check.ts . --staged`、两份差异 `git diff --check`，核对主线、固定投影、其他任务哈希及提交前后索引。

## 19. Diff Budget
主线和固定投影均新增 2、修改 33；生产含目录 +703/-258，测试含快照 +230/-9，共 +933/-267=1200，业务上限 1200。方案单计。保留 ddd8119055，余 34 项业务按每提交 ≤12 个生产源码、增删 ≤650、净增 ≤300 分组：Core 作业与事件、P/background/job、P/effect/runner 及 P/session/{context-epoch,system,run-state,session}（8 项 +176/-81）；V1 工具、报告、提示、目录和测试 20 项（10 个生产源码 +440/-164）；CLI、审批、HTTP handlers、workspace-routing、run-process 和本文（6 个生产源码 +95/-41）。每组执行正常钩子。

## 20. Real Risks and Open Decisions
仅对可保留的历史追加。跨压缩撤回可能读取更早历史。远程两端需相同 V1 能力；CLI 应答按当前已加载权限实例查找，普通应答不扫描。取消读取已加载的作业实例，生命周期仍归各目录。未验证远端缓存计费或真实托管环境，不承诺重启恢复。

### Open Decisions Requiring the User
无。按本会话最新原文执行。

### Follow-up
| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| F-01 其他 V1 消息生产者的接纳交接 | P/session/prompt 的非后台入口仍用原 Runner | 原始并发写入和 join 语义相同 | 历史实现 4/5 |
| F-02 非交互 CLI 的其他跨目录恢复策略 | 本次等待按根会话直连执行端 | 已纳入会挂起的目录和 Workspace 对齐，其他恢复策略照旧 | 实现 4/5、12、13，方案 38、53 |

### Rejected Speculation
额外日志权限、额外参数或会话限制、强制历史跨窗口恰好一次投递及专门的 CLI 恢复策略均已明确撤回。进程重启恢复、备用执行器、额外 API 和查询工具不进入本次修改。

## 21. Audit Contract
本任务的最新用户原文优先。方案审计和实现审计都须逐项核对：在任何情况下，主 Agent 都不得自行实现用户没有要求的额外判断、收紧或其他扩展。上游有同类做法、原方案批准、旧审计意见、预防性理由、通过测试或 Guard 均不能代替用户授权。对照实施前基线，逐项指出越界 hunk，要求撤销；若文件只有这些 hunk，直接撤销该文件。不得转移到别处、换名重做、保留配套断言或以新补丁补回。核查基线已有行为和用户直接要求的行为有无遗漏。

本次重提的编号承接历史。依 §1 用户“本任务的这个审计上限呢，是可以反复6轮往上加，譬如12 18 24”及“我没允许你增加审计轮次吗？”的明确确认，方案 38–61 后按同一授权再增 6 轮至 67，实施 12–14 后再增 6 轮至 20，标准不变。两种模式均由 adversarial-auditor 按原始需求独立审计固定 R1 到目标的完整执行路径与差异。仅 exact revision 的 No blocking findings 和 APPROVE 可放行对应阶段。

补充顺序：按最新原文先撤销，再审计。送审时工作区本任务的每个实际 hunk 必须在本方案内；逐项检查原有功能和其他任务内容未被撤销。主 Agent 不得借审计重新加入任何用户未要求的收紧。

## 22. Revision Delta and Plan Audit Record
同路径历史原稿 4e676568a249、bb65d95ce9e9、396f23c40d05、46fd1b94e180、a17f6ee37c8c、be76e03bf9e0、152a20e82a80、4590c874e187、71d0269aae2b、fbab708778b1、f16f9a517f26。按模板压缩过期分析，保留发现编号、分类、Release verdict 原文。历史裁决不授权本轮，Follow-up 见 §20。
以下逐轮均为全范围审计，调用引用：方案 21–28 ses_d48e05acaffef8n1wNjMqL4BXQ；29–37 ses_d46c0081fffe58nK2XZqgHyKqf；38–61 ses_d425bd270ffeQZ1x4wMxStMCmv。
方案全审 38–41、43–47 的阻塞项 Evidence class: reachable。Round basis (later rounds): introduced by delta / strict class，例外为 strict class（40 B-54、44 B-64）、introduced by delta（43 B-61、46 B-68）、unresolved prior / strict class（44 B-58、45 B-64、46 B-59）、unresolved prior / introduced by delta（45 B-59）。
R1 重写；ses_d4ccb7e15ffeHNU0E3FWTQ9N16 三次失败 independent-audit-unavailable：Unknown agent type: adversarial-auditor is not a valid agent type。R2 ses_d4b6329ceffe09OD4gA3nDXPmN：Execution timed out after 1200000ms. 无技术裁决。其后全审 ses_d4b3368deffeDT5yQnkYE82r6z。
R2–3(1,3–24)撤 Runner 和自创用例，共用树/桥；R4–6(5,8–22)B01–05 取消交接、版本对照、主错误及摘要。R7(4,7–24)实现 B01–03 回执、账本、权限。R8–12(4,8–19,22–23)B06–08 先后撤文本、runner、ID 集合、commit，改 V1 User/SDK。R13–18 同范围 B09–14 加 compaction，依次校正重放、切片、确认、去重、迟到和并行摘要。
R19(4,8–19,22–24)实现 B14–16 撤扩尾和复制，改读原行、恢复先判空，分三组。R20 同范围 B17 去时间推算，加实际助手引用，合并 work。R21(4,8–10,13–15,18–19,22) B18：原 fork owner 增三行映射确认 ID，INV 不变。按授权续审；合并重复说明。
R22(4、8–10、13–15、18、19、21–24) 实现 B19：提升登记前置，进度持久化留在工具调用。新增 C/background-job.ts，INV 不变。按授权续审。

R23（§1、3–24）：用户重定来源，核实三次提交撤回。去重复判定、命令终态镜像和自定义门槛，保留原功能。

````markdown
方案 1 · R3
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R3**，固定基线 `9905fda24c4e`。修订同一计划并按原始全范围重审；R3 不放行实施。
方案 2 · R4
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R4**，固定基线 `9905fda24c4e`。B-02、B-04 尚未解决；B-05 由本轮修订引入。R4 不放行实施。
方案 3 · R5
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R5**，固定基线 `9905fda24c4e`。B-02、B-05 尚未解决；R5 不放行实施。
方案 4 · R6
## Release verdict

**APPROVE** — `docs/plans/v1-background-jobs.md` **R6**，固定基线 `9905fda24c4e`。本裁决仅放行该版本实施，不放行现有工作区差异或提交。
方案 5 · R7 · 阻塞 B-06
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R7**，固定基线 `9905fda24c4e`。R7 新增的回执判据会回归合法 V1 prompt；修正后按原范围重审。
方案 6 · R8 · 阻塞 B-07
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R8**，固定基线 `9905fda24c4e`。B-07 阻塞放行实施。
方案 7 · R9 · 阻塞 B-08
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R9**，固定基线 `9905fda24c4e`。B-08 阻塞放行实施。
方案 8 · R10 · 阻塞 B-08
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R10**，固定基线 `9905fda24c4e`。B-08 在活跃 runner 路径仍未解决。
方案 9 · R11 · 阻塞 B-08
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R11**，固定基线 `9905fda24c4e`。B-08 的历史快照交错仍阻塞实施。
方案 10 · R12 · 阻塞 B-09
## Release verdict

**BLOCK** — [V1 后台 Task、Bash 与中断回执 R12](docs/plans/v1-background-jobs.md#L1)。B-08 已关闭；B-09 阻塞方案放行。本轮仅为方案审计，未批准实施或提交。
方案 11 · R13 · 阻塞 B-09, B-10
## Release verdict

**BLOCK** — [方案 R13](docs/plans/v1-background-jobs.md#L1)。B-09 仍有未覆盖的续发顺序，B-10 在 `decide` 路径上漏报取消。当前修订未获实施或提交放行。
方案 12 · R14 · 阻塞 B-11
## Release verdict

**BLOCK** — [方案 R14](docs/plans/v1-background-jobs.md#L1)。B-11 阻塞实施放行。
方案 13 · R15 · 阻塞 B-12
## Release verdict

**BLOCK** — [方案 R15](docs/plans/v1-background-jobs.md#L1)。B-12 阻塞实施放行。
方案 14 · R16 · 阻塞 B-13
## Release verdict

**BLOCK** — [方案 R16](docs/plans/v1-background-jobs.md#L1)。B-13 阻塞实施放行。
方案 15 · R17 · 阻塞 B-14
## Release verdict

**BLOCK** — [方案 R17](docs/plans/v1-background-jobs.md#L1)。B-14 阻塞实施放行。
方案 16 · R18
## Release verdict

**APPROVE** — 仅批准 [方案 R18](docs/plans/v1-background-jobs.md#L1) 实施。本裁决不批准现有工作区差异，也不放行提交。
方案 17 · R19 · 阻塞 B-17
## Release verdict

**BLOCK** — [方案 R19](docs/plans/v1-background-jobs.md#L1)。B-17 阻塞实施放行。
方案 18 · R20 · 阻塞 B-18
## Release verdict

**BLOCK** — [方案 R20](docs/plans/v1-background-jobs.md#L1)。B-18 阻塞实施放行。
方案 19 · R21
## Release verdict

**APPROVE** — 仅批准 [方案 R21](docs/plans/v1-background-jobs.md#L1) 实施。实际差异仍须通过独立实现审计，才能放行提交。
方案 20 · R22
## Release verdict

**APPROVE** — 仅批准 [方案 R22](docs/plans/v1-background-jobs.md#L1) 实施。实际差异仍须通过验证和独立实现审计，才能放行提交。
方案 21 · R23 · 阻塞 B-20 · 非阻塞 N-01, N-02
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R23**，固定基线 `9905fda24c4e`。B-20 阻塞方案放行。修订同一 canonical plan 后，按原始需求和完整受影响接口重新审计。
R24（§5、8、10、12–16、18、19、22）：B-20 追加沿 start 的中断；N-01/02 更正注册与默认超时，去额外测试步骤。
方案 22 · R24 · No blocking findings.
## Release verdict

**APPROVE** — 仅批准 [canonical plan R24](docs/plans/v1-background-jobs.md#L1) 实施。B-20、N-01、N-02 均已关闭。本次放行适用于该准确方案修订；实际实现差异仍须通过独立实现审计，方可进入提交阶段。
R25（§3、4、8–10、12–15、18、19、22）：双版 Guard 后简化通知与调用，保留基线 ID 分类及原测试范围。
方案 23 · R25 · No blocking findings.
没有新增非阻塞发现。R24 已关闭的 B-20、N-01、N-02 在 R25 中均保持关闭。
## Release verdict

**APPROVE** — 仅批准 [canonical plan R25](docs/plans/v1-background-jobs.md#L1) 实施。固定基线 `9905fda24c4e`，原始需求及完整受影响接口复审通过。实际实施差异仍须通过两套 Guard 检查、规定验证和独立实现审计，方可进入提交阶段。
R26（§4、7–10、12–16、18、19、22–24）：实现 6 的 B-21–23：交接取消与旧通知，排除 Undo 抢占，补三向实测。
方案 24 · R26 · 阻塞 B-24 · 非阻塞 N-03
## Release verdict

**BLOCK** — [canonical plan R26](docs/plans/v1-background-jobs.md#L1)，固定基线 `9905fda24c4e`。

B-24 阻塞方案放行。B-20、B-22、B-23 保持关闭，B-21 的原始父会话场景已修正。修订同一方案后，按原始需求和完整受影响接口重新审计。
R27（§4、8、10、12–15、18、19、22）：B-24 单停子时沿原 ID 交接，去 reported；N-03 统一说明。
方案 25 · R27 · No blocking findings. · 非阻塞 没有新增非阻塞发现。N-03 已关闭。
## Release verdict

**APPROVE** — 仅批准 [canonical plan R27](docs/plans/v1-background-jobs.md#L1) 实施。固定基线 `9905fda24c4e`，B-20 至 B-24 及 N-01 至 N-03 均已关闭。

本次方案预计修改量恰好为 **1200 行**。实际实施差异仍须满足该上限，通过规定的验证、两套 Guard 检查及独立实现审计，方可进入提交阶段。
R28（§4、8、10、13–16、18、19、22）：实现 7 的 B-25：压缩沿原来源，保留档位；N-03 补映射。
方案 26 · R28 · No blocking findings. · 非阻塞 N-03 已关闭。
## Release verdict

**APPROVE** — 仅批准 [canonical plan R28](docs/plans/v1-background-jobs.md#L1) 实施。固定基线 `9905fda24c4e`，B-20 至 B-25 及 N-01 至 N-03 均已关闭。

计划修改量为 **1200 行**。实际实施差异仍须满足该上限，完成规定验证、两套 Guard 检查及独立实现审计，方可进入提交阶段。
R29（§1、4、8、10、12–15、18–23）：新 Guard 9 项命中；撤销放行，简化命令、SDK 迭代与报告交接。
方案 27 · R29 · No blocking findings. · 非阻塞 N-04 等待者快照的迭代语义发生变化
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` 的 R29 方案实施。**

本次裁决不授予实现完成或提交许可。实际实施差异仍须满足 1200 行上限，通过规定的行为验证、类型检查、两套 Guard、实际暂存分组检查及独立实现审计。
R30（§1、4、8、10、14–16、18、19、22）：旧 Gate 命中 await，合一事件消费，S3/S4 复用；N-04 保留数组契约。
方案 28 · R30 · No blocking findings. · 非阻塞 **N-04 已关闭。**
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` 的 R30 方案实施。**

本轮方案审计通过。实际实施仍须按 §18 去除隔离替换后复验行为、类型检查、修改预算、两套 Guard 和实际暂存分组，并通过独立实现审计。方案批准不授予提交许可。
R31（§1、4–21、23）：用户要求按 hunk 撤销扩展，去 CLI 特判、持久回执、接纳和日志门槛、S1/S6 断言，重开审计。
方案 29 · R31 · 阻塞 B-26, B-27, B-28, B-29, B-30 · 非阻塞 N-05, N-06
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R31。**

B-26 至 B-30 均有当前可达调用链及行为后果。R31 不放行实施。保留用户要求的撤销结果，修订同一 canonical plan 后按完整原始需求重新审计。
R32（§1、4、6–15、18–23）：B-26–30 沿真实调用，去延后重查和普通输入回执；N-05/06 补材料，Tool.Context 补宿主类型。
方案 30 · R32 · 阻塞 B-27, B-28, B-29, B-31, B-32, B-33 · 非阻塞 N-07
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R32。**

B-26、B-30 的原始场景已关闭。B-27、B-28、B-29 尚未完全解决，B-31、B-32、B-33 阻塞本轮放行。

本轮为只读方案审计，已检查源码、Git 基线、工作区、隔离候选及测试夹具，未独立执行 Bun 测试或完整 Guard。保留已完成的精简和撤销结果，修订同一 canonical plan 后重新全范围审计。
R33（§4、6、8–16、18–23）：B-27–29、31–33 绑定真实执行，不重报 join、异步补写中断或覆盖新身份；N-07 待实际复验。
R34（§4、8、10、12–15、18、19、22）：B-27、34、35 原 ID 递推，统一选取，撤销重复取消，追加仅在保留区。
方案 31 · R33 · 阻塞 B-27, B-34, B-35 · 非阻塞 N-07
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R33。**

B-27、B-34、B-35 阻塞放行。B-28、B-29、B-31、B-32、B-33 的前轮原始场景已关闭。

本轮为只读方案审计。已独立核对候选 Git 树、实际源码、测试夹具及 Guard 材料，未独立执行 Bun 测试或完整 Guard。保留已完成的撤销和有效简化，修订同一 canonical plan 后重新全范围审计。
方案 32 · R34 · 阻塞 B-34 · 非阻塞 N-07 Guard 类型修正
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R34。**

B-27、B-35 已关闭。B-34 的重复取消路径已删除，但实际执行被替换后的错误取消仍然可达。

本轮已独立核对完整候选差异、固定基线、相关源码、测试夹具和撤销范围。未独立执行 Bun 测试或完整 Guard。保留现有精简结果，修订同一 canonical plan 后重新全范围审计。
R35（§1、8、10、12–15、18、19、21、22）：B-34 冻结实际取消动作，停止后不查同名替换；按用户授权续审。
方案 33 · R35 · No blocking findings. · 非阻塞 N-07
历史审计分析及实验证据见同路径完整树 ba4accfcfc6248d3dd06a9c42f7f06079b604927，以下放行裁决原文保留。
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` 的 R35 方案实施。**

B-34 已关闭，前轮其他阻塞项保持关闭。当前方案满足本阶段全范围放行条件。

本轮独立核对了候选 Git 树、源码、测试与隔离实验材料，并执行只读 Git 差异检查。Bun 测试和完整 Guard 未由审计员独立重跑，正式实施仍须按 §18 对实际落地差异完成原始红绿验证、回归、类型检查、Guard/Gate 及独立实现审计。方案批准仅授予该修订的实施许可。
R36（§1、4、8–10、13–16、18–19、22）：实现 9 的 B-36、37 用 RunState 当前执行，去裸 Runner 操作；N-07 沿原宿主。两次中断后取同一裁决。
方案 34 · R36 · 阻塞 B-38, B-39, B-40 · 非阻塞 N-07 已关闭，N-08 旧观察脚本 active 类型
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R36。**

B-38、B-39、B-40 阻止本轮方案放行。保留已经完成的撤销及有效修正，修订同一 canonical plan 后按完整原始需求重审。当前不能恢复实施许可、标记 `verified` 或进入提交阶段。
R37（§3–5、8–10、12–16、18–19、22）：B-38–40 用 token 和真实发起链，去旧记录授权；N-08 保持原数组。
方案 35 · R37 · 阻塞 B-41 · 非阻塞 N-09
N-07、N-08 保持关闭。R37 保留了宿主上下文类型修正，并将 `SessionRunState.active()` 恢复为原有数组返回形式。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R37。**

B-38、B-39、B-40 已关闭。B-41 涉及用户明确要求的取消消息与主模型续发，仍然阻止本轮放行。

保留已完成的简化和有效修正，修订同一 canonical plan 后全范围重审。当前不能授权实施、标记 `verified` 或进入正式提交阶段。
R38（§8、10、13–15、18–19、22）：B-41 中间空闲时仍沿全链发送中断；N-09 修正 Core 验证路径。
方案 36 · R38 · No blocking findings. · 非阻塞 N-07、N-08、N-09 均已关闭。
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` 的 R38 方案实施。**

B-41 已关闭，前轮阻塞项保持关闭。当前方案满足本阶段全范围放行条件。

本轮独立执行了只读 Git 差异检查，核对了源码、测试和隔离实验材料。Bun 测试及完整 Guard 未由审计员独立重跑。正式实施仍须按 §18 对实际落地差异完成验证，并通过独立实现审计后方可标记 `verified` 和提交。
R39（§4、8、10–11、13–16、18–19、22）：实现 10 的 B-42：追加接续原 Job 的接收者与通知，去预绑定追加者及 ExtendResult。
方案 37 · R39 · No blocking findings. · 非阻塞 N-10
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` 的 R39 方案实施。**

B-42 已关闭，前轮阻塞项保持关闭。N-10 属于验证记录修正，不影响本阶段放行。

本轮独立执行了只读 Git 检查，并核对源码、测试及隔离实验材料。Bun 测试和 Guard 未由审计员独立重跑。正式实施仍须按 §18 对实际落地差异完成验证，并通过独立实现审计后方可标记 `verified` 和提交。
R40（§1–24）：按①②③重提，新增 INV-6/7、S5/6、7 个路径和 §10.11–14，撤回写与首 idle 退出。
方案 38 · R40 · 阻塞 B-43, B-44, B-45, B-46, B-47 · 非阻塞 N-11
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R40。**

B-43、B-44、B-45、B-46、B-47 为本轮阻塞项，均由 R40 新增或改变的行为路径直接引出。N-11 为非阻塞记录修正。

当前保持 `Approved revision: none`、`Implementation allowed: no`。修订后须按原始需求进行完整范围重审。
R41（§1、4–16、18–24）：B-43–47 恢复审批、按输出位置结束、由启动方通知提升及系统更新；N-11 补条件签名。
方案 39 · R41 · 阻塞 B-48, B-49, B-50, B-51 · 非阻塞 N-11 已关闭
### N-12 验证记录中的包数量需要明确
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R41。**

前轮 B-43 至 B-47 的原始场景均已得到修正。本轮 B-48、B-49、B-50、B-51 为新增设计直接引出的阻塞项，N-11 已关闭，N-12 为非阻塞记录修正。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按原始需求及完整受影响接口复审。
R42（§4、6、8–15、18–19、22）：B-48–51 实际审批事件、排队时绑定请求、按压缩顺序投影、断流退出；N-12 分包记录。
方案 40 · R42 · 阻塞 B-52, B-53, B-54 · 非阻塞 **N-12 已关闭。** N-11 保持关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R42。**

B-48 至 B-51 的原始场景已关闭，N-12 已关闭。本轮 B-52、B-53、B-54 仍阻止放行。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按完整原始需求和全部受影响接口复审。
R43（§4、6、8–15、18–19、22）：B-52–54 追加者审批、首段报告、按消息使用工具，沿完整历史筛选。撤 Runner 和 SessionStatus 改动。
方案 41 · R43 · 阻塞 B-55, B-56 · 非阻塞 N-11、N-12 保持关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R43。**

B-52、B-53、B-54 的原始复现场景已关闭。本轮 B-55、B-56 仍有可达的行为后果，阻止放行。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按完整原始需求与全部受影响接口复审。
R44（§4、6、8–10、13–15、18–19、22）：B-55、56 按实际输入绑定 Run/Report 及续跑；去 runLoop 报告参数和 Run.scope，整理 S5/6。
方案 42 · R44 · No blocking findings. · 非阻塞 B-55、B-56、N-11、N-12 已关闭。
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` R44 方案实施。**

B-55、B-56 已关闭，前轮阻塞项保持关闭。本轮全范围方案审计通过。

可原样记录裁决并设置：

```text
Status: approved
Revision: R44
Approved revision: R44
Implementation allowed: yes
```

本轮独立执行了只读 Git 检查，并核对源码、测试及隔离实验材料。Bun 测试和 Guard 未由审计员独立重跑。正式实施仍须按 §18 对实际落地差异完成验证，并通过独立实现审计后方可标记 `verified` 和提交。
R45（§4、6、8–11、13–16、18–20、22–24）：实现 12 B-57–59 增 workspace-routing；prompt 和 run-state 交接实际输入，撤固定 owners。
方案 43 · R45 · 阻塞 B-60, B-61 · 非阻塞 B-57、B-58、B-59 原场景已修正，N-11、N-12 关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R45。**

B-57 的原始问题已关闭，B-58、B-59 的原始复现场景已修正。本轮新增 B-60、B-61 仍阻止放行。

按 `docs/plans/v1-background-jobs.md:469` 的当前记录，本批方案审计已达到第 38–43 轮的六轮上限。两项阻塞保留为 **Open decision**，不得因轮次或行数预算降级。原始需求已明确允许按六轮继续扩展审计额度，后续应按该授权记录并继续完整复审。

保持 `Approved revision: none`、`Implementation allowed: no`。
R46（§4、8、10–16、18–19、21–24）：B-60、61 撤 handover、Origin.answer 和中途成功；KeyedMutex、Reply、idle，保留原 runLoop。
方案 44 · R46 · 阻塞 B-62, B-63, B-58, B-64, B-65 · 非阻塞 B-60、B-61、B-57、B-59 原场景及 B-58 双报告已修正。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R46。**

B-60、B-61 原始问题已修正。B-58 仍有可达的错误报告路径，另有 B-62 至 B-65 阻止放行。

本轮为方案全范围审计第 **44** 轮，使用 `docs/plans/v1-background-jobs.md:474` 已记录的追加授权，当前上限为第 49 轮。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按完整原始需求重新审计。
R47（§4、6、8、10–16、18–19、22）：B-58、59、62–65 用 turn 协调 Task 和通知，忙时等，接收后读写权限和身份；撤整会话中断。
方案 45 · R47 · 阻塞 B-59, B-66, B-64, B-67 · 非阻塞 B-58、B-62、B-63、B-65、B-64 模型取消、B-59 Shell 先启动、B-57、B-60、B-61 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R47。**

B-58、B-62、B-63、B-65 已关闭。B-59、B-64 仍存在可达的行为缺口，新增 B-66、B-67 阻止本轮放行。

本轮为方案全范围审计第 **45** 轮，当前授权上限为第 49 轮，见 `docs/plans/v1-background-jobs.md:474`。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按完整原始需求及受影响执行路径重新审计。
R48（§4、6、8–16、18–19、22–24）：B-59、64、66、67 增 Runner 接纳交接，按归属取消，等待中保留结果、报告中断，Origin 结算零助手。
方案 46 · R48 · 阻塞 B-59, B-68, B-69 · 非阻塞 B-64、B-66、B-67、B-59 Task 创建 ShellThenRun、B-57、B-58、B-60 至 B-63、B-65 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R48。**

B-64、B-66、B-67 的原始问题已关闭。B-59 仍有可达的取消后执行路径，新增 B-68、B-69 阻止放行。

本轮为方案全范围审计第 **46** 轮，当前授权上限为第 49 轮，见 `docs/plans/v1-background-jobs.md:449`。

保持 `Approved revision: none`、`Implementation allowed: no`。修订后按完整原始需求及全部受影响执行路径重新审计。
R49（§4、6、8–16、18–19、22）：B-59、68、69 锁内接纳后发布，按执行时动作取消，撤定向 done 及解队分支，沿 idle 唤醒。
方案 47 · R49 · 阻塞 B-65, B-66 · 非阻塞 B-59、B-68、B-69、B-57、B-58、B-60 至 B-64、B-67 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R49。**

B-59、B-68、B-69 已关闭。B-65、B-66 在 R49 新增的接纳后发布路径上仍有可达后果，阻止本轮放行。

本轮为方案全范围审计第 **47** 轮，当前授权上限为第 49 轮，见 `docs/plans/v1-background-jobs.md:451`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R50（§4、6、8–19、22）：B-65、66 实际发布时读身份，新增 C/event 延迟结果头的普通监听至正文落库，保留短监听。原 ExtendResult 增 report。
方案 48 · R50 · No blocking findings. · 非阻塞 N-13 差异预算合计存在算术错误。B-65、B-66、B-57 至 B-64、B-67 至 B-69 已关闭。
## Release verdict

**APPROVE — 仅批准 `docs/plans/v1-background-jobs.md` R50 的方案实施。**

本轮为方案全范围审计第 **48** 轮，依据 `docs/plans/v1-background-jobs.md:456` 已记录的追加授权进行。全部既有阻塞已关闭，N-13 仅需修正预算记录。

主 Agent 可以原样记录本次裁决并设置：

```text
Status: approved
Approved revision: R50
Implementation allowed: yes
```

本次批准仅适用于上述 R50 方案及其确切候选范围。正式实施须完成规定的包内验证、Guard/Gate、差异预算复核以及独立实现审计，取得实现阶段批准后方可标记 `verified` 并提交。
R51（§4、8、10、13–16、18–19、22–23）：原 Execute 清理退化，统一 Reply 登记与 Runner 取消。
方案 49 · R51 · 阻塞 B-70 · Evidence class: reachable · Round basis: strict class · 非阻塞 N-13、B-57 至 B-69 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R51。**

R50 正式回归发现的提前返回问题已获得对应修正，B-70 的替换执行保护回归仍阻止放行。

本轮为方案全范围审计第 **49** 轮，已达到 `docs/plans/v1-background-jobs.md:457` 当前记录的追加额度。按照工程政策，B-70 保留为阻塞性的 **Open decision**。原始需求已明确授权按六轮继续扩展审计额度，可依该授权记录后续轮次并复审。

保持 `Approved revision: none`、`Implementation allowed: no`。
R52（§4、7–10、12–16、18–19、21–23）：B-70 撤重复登记和 Runner 缓存，恢复 prompt 原取消登记。
方案 50 · R52 · 阻塞 B-71 · Evidence class: reachable · Round basis: introduced by delta / strict class · 非阻塞 B-70、N-13、B-57 至 B-69 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R52。**

B-70 已关闭。新增 B-71 涉及原有会话树取消契约及用户明确要求的中断行为，阻止本轮放行。

本轮为方案全范围审计第 **50** 轮，当前授权上限为第 55 轮，见 `docs/plans/v1-background-jobs.md:458`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R53（§4、8–10、13–16、18–19、22）：B-71 RunState 冻结整批动作，整会话可加入；复用测试装配、ExtendResult 和原导出。
方案 51 · R53 · 阻塞 B-72 · Evidence class: reachable · Round basis: strict class · 非阻塞 B-71、B-70、B-64 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R53。**

B-71 已关闭。B-72 是相对固定基线可达的中断清理回归，阻止本轮放行。

本轮为方案全范围审计第 **51** 轮，当前授权上限为第 55 轮，见 `docs/plans/v1-background-jobs.md:459`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R54（§4、8、10、13–16、18–19、22）：全审 51 B-72，P/tool/{cancel,task}、P/session/prompt 共用按调用链的取消，去掉单 Job 选择和重复查找。提升仍先派发再返回原回执。权限、原时限、文件与断言不变。
方案 52 · R54 · No blocking findings. · 非阻塞 B-72、B-70、B-71、B-57 至 B-69 原场景关闭。
## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R54。**

本轮为方案全范围审计第 **52** 轮。B-72 已关闭，当前方案没有遗留阻塞项。

允许将该精确 revision 记录为：

```text
Status: approved
Approved revision: R54
Implementation allowed: yes
```

本次批准仅授权按 R54 实施。正式实现及提交仍须通过后续验证和独立实现审计。
R55（§4、6、8–16、18–20、22–24）：实现 13 B-73 去同源捷径，B-74 换 global.event，按帧目录应答。
方案 53 · R55 · 阻塞 B-75, B-76, B-77 · Evidence class: reachable · Round basis: B-75 introduced by delta / strict class, B-76 strict class, B-77 introduced by delta · 非阻塞 B-73、B-74、B-70、B-71、B-72 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R55。**

B-73、B-74 原复现场景已关闭。新增 B-75、B-76、B-77 涉及远程 Workspace 的非交互等待、审批和输出，阻止本轮放行。

本轮为方案全范围审计第 **53** 轮，当前授权上限为第 55 轮，见 `docs/plans/v1-background-jobs.md:456`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R56（§4、6、8–16、18–20、22）：B-75–77 撤全局流，按会话直连 /event，待答移到请求实例。Shell 握手复用进程等待。R55 原稿 3b9b1f05f7af。
方案 54 · R56 · 阻塞 B-78 · Evidence class: reachable · Round basis: introduced by delta / strict class · 非阻塞 B-75、B-76、B-77、B-73、B-74 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R56。**

B-75、B-76、B-77 原复现场景已关闭。新增 B-78 涉及跨目录权限归属及实际授权弱化，阻止本轮放行。

本轮为方案全范围审计第 **54** 轮，当前授权上限为第 55 轮，见 `docs/plans/v1-background-jobs.md:458`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R57（§4、6、8–16、18–20、22）：全审 54 B-78。撤销待答移位。原 pending 保留连接和审批实例，服务按本次应答定位，CLI 直连原流，新增 handlers/permission.ts 的内部接线。Shell 后台交接在原执行参数处选择；还原前台构造，调用同一 run。精简旧分析，原稿 71d0269aae2b。
方案 55 · R57 · No blocking findings. · 非阻塞 **B-78 已关闭。**
## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R57。**

本轮为方案全范围审计第 **55** 轮。B-78 已关闭，当前方案没有遗留阻塞项。

允许将该精确 revision 记录为：

```text
Status: approved
Approved revision: R57
Implementation allowed: yes
```

本次批准仅授权按 R57 实施。正式实现须完成约定验证，并接受第 14 轮独立实现审计；实际 diff 获得批准后方可标记 `verified` 并提交。
R58（§4、6、8–16、18–24）：实现 14 B-79。用现有 ScopedCache 的活动登记定位，active 与两种取消共用唯一 running 读取，删除目录局限和二次过滤。审批、工具契约、实例寿命不变。依 §1 延展审计并精简旧分析，R57 原稿 6663217bc6f9。
方案 56 · R58 · 阻塞 B-80 · Evidence class: reachable · Round basis: introduced by delta / strict class · 非阻塞 B-79、B-73 至 B-78 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R58。**

B-79 原复现场景已关闭。新增 B-80 涉及跨目录删除清理与原 HTTP 中断契约，阻止本轮放行。

本轮为方案全范围审计第 **56** 轮。根据原始用户明确授权及 `docs/plans/v1-background-jobs.md:458` 的记录，当前方案审计上限为第 61 轮，实现审计上限为第 20 轮。

保持 `Approved revision: none`、`Implementation allowed: no`。
R59（§4、6–16、18–19、22）：全审 56 B-80。P/session/session 删除前共用活动快照和 token 取消，删除状态复判；原清理范围不变。复用 Report 的 owners 类型，直接传递快照，cancelWork 沿 Effect.as 表达原结果，去一次性变量。R58 原稿 8a7f1813aea9。
方案 57 · R59 · 阻塞 B-80 · Evidence class: reachable · Round basis: unresolved prior / strict class · 非阻塞 B-80 直接跨目录场景、B-79、B-73 至 B-78 原场景关闭。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R59。**

B-80 的直接复现场景已关闭，深层非直属恢复路径仍存在相同的契约回归。没有新增独立阻塞编号。

本轮为方案全范围审计第 **57** 轮。当前授权上限为方案第 61 轮、实现第 20 轮，见 `docs/plans/v1-background-jobs.md:460`。

保持 `Approved revision: none`、`Implementation allowed: no`。
R60（§6、8、10、13–16、18–19、22）：全审 57 B-80。Session.remove 复用活动快照的实际 owners，保留原身份和存储关系。BackgroundResult.resume 简化可选报告返回式，不改变后报条件。R59 原稿 79f8a8c0f6ea。
方案 58 · R60 · No blocking findings. · 非阻塞 B-80 已关闭，B-79 及 B-57 至 B-78 原裁决不变。
## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R60。**

本轮为方案全范围审计第 **58** 轮。B-80 已关闭，当前方案没有遗留阻塞项。

允许将该精确 revision 记录为：

```text
Status: approved
Approved revision: R60
Implementation allowed: yes
```

本次批准仅授权按 R60 实施。正式实现完成约定验证后，须接受第 15 轮独立实现审计；实际 diff 获得批准后方可标记 `verified` 并提交。
R61（§4、6、8–16、18–19、22–24）：实现 15 B-80。将原作用域登记移至 BackgroundJob，按同一活动快照处理独立答复、中断与删除；撤 RunState.linked、重复选择和工具依赖。实测与历史原稿见 82beb9650166。
方案 59 · R61 · 阻塞 B-81 · Evidence class: reachable · Round basis: introduced by delta / strict class · 非阻塞 B-80、B-79 已关闭。
## Primary-path and fallback verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R61。**

B-80 已关闭。R61 新引入的 B-81 违反替换执行保护契约，阻止本轮放行。

本轮为方案全范围审计第 **59** 轮，当前授权上限为方案第 61 轮、实现第 20 轮，见 `docs/plans/v1-background-jobs.md:461`。

保持：

```text
Status: audit-required
Approved revision: none
Implementation allowed: no
```
R62（§4、6、8、10、13–16、18–19、22）：全审 59 B-81。将原有的子树清理交给 RunState.cancel 安排在同批后台动作之前，Runner 按原时机并行停止。移除末尾按子 ID 再次选择。
方案 60 · R62 · 阻塞 B-82 · Evidence class: reachable · Round basis: introduced by delta / strict class · 非阻塞 B-81、B-80、B-79 已关闭。
## Primary-path and fallback verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R62。**

B-81 原复现场景已关闭。R62 新引入的 B-82 直接影响用户要求的后台中断、取消消息和主模型停止行为，阻止本轮放行。

本轮为方案全范围审计第 **60** 轮。当前授权上限为方案第 61 轮、实现第 20 轮，见 `docs/plans/v1-background-jobs.md:462`。

保持：

```text
Status: audit-required
Approved revision: none
Implementation allowed: no
```
R63（§4、6、8、10、13–16、18–19、22）：全审 60 B-82。撤先等子树的串行步骤，递归与原作业、本级 Runner 在同批发起，保留原取消终态和替换。
方案 61 · R63 · No blocking findings. · 非阻塞 B-82 已关闭，B-81、B-80、B-79 原裁决不变。
## Primary-path and fallback verdict · **通过。**
## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R63。**

本轮为方案全范围审计第 **61** 轮。B-82 已关闭，B-81、B-80 及此前阻塞项保持关闭。当前候选满足 1200 行业务差异上限，方案阶段没有遗留阻塞项。

允许将本次精确 revision 记录为：

```text
Status: approved
Approved revision: R63
Implementation allowed: yes
```

本次批准仅授权按 R63 实施。正式实施后须执行第 18 节规定的去配置验证、包内类型检查、Guard/Gate 和差异核验，再接受第 **16** 轮独立实现审计。实际实现获得批准后方可标记 `verified` 并提交。
R64（§4、6、8–10、13–16、18–19、21–24）：实现 16 B-83。仅 P/background/result 改派发绑定位置，让实际执行请求与原接收请求等待同一次派发。沿用原观察、权限和交付路径。按用户授权续审并压缩过期实验记录。
### 方案全范围审计 62 · R64 · ses_d425bd270ffeQZ1x4wMxStMCmv
## Blocking findings

No blocking findings.

## Non-blocking findings

**B-83 已关闭。** R64 将报告的执行归属和等待归属分开，解决了跨请求追加后，派生 Task 仍需审批、追加方 CLI 却提前退出的问题。

B-80、B-81、B-82 的原复现场景保持关闭。此前跨目录控制、审批实例及 Workspace 传输的原裁决保持有效。

## Primary-path and fallback verdict

**通过。**

R64 保留单一实际作业和通知执行路径。追加请求继续负责其实际执行产生的审批，原接收请求继续负责最终报告，两者通过既有请求内工作集合观察同一次派发。

Task、Bash、取消、历史末端提醒及 CLI 等待均沿既有责任模块执行。R64 修正了等待登记的位置，没有复制通知、迁移审批权限或引入备用成功路径。

## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R64。**

本轮为方案全范围审计第 **62** 轮，依据 `docs/plans/v1-background-jobs.md:457` 已记录的用户追加授权进行。B-83 已关闭，此前阻塞项保持关闭。完整业务差异为 1200 行，满足用户上限。

允许将该精确 revision 记录为：

```text
Status: approved
Approved revision: R64
Implementation allowed: yes
```

本次批准仅授权按 R64 实施。正式实施后须完成第 18 节规定的验证、Guard/Gate 和差异核验，再接受第 **17** 轮独立实现审计。实际实现获得批准后方可标记 `verified` 并提交。
````

## 23. Implementation Evidence
- 批准稿 b1c4c2688bda，§15、19 全部 35 项 +933/-267；正式树与 §18 集成候选完全相同，原始投影逐文件增删相同。相对 R63 仅 P/background/result:57–80 +7/-5。报告仍由原接收方派发一次，实际执行请求与报告请求各自等同一 Fiber。§11–12 逐项核查通过，未加权限判断、补发、备用成功路径或新的永久断言。
- 按 §18 在 packages/opencode 构建 final64-build 并执行原命令。原 G 的 Bash 审批发生前 B 已退出、A 超时。nested-approval64 与 origin-approval64 2/2：均为 0 个遗留审批，A 和 B 退出 0，只有 A 收到 FINAL-CONFIRMED。并发组 15/15，含预期断流。flow 3/3：旧三条消息未改，前缀 28580 仅从末尾闭括号变化，启动 28611 < 停止 28757 < 输入 28905；本地与 attach 收到 481 再答、退出 0。真实 PTY 双 Esc 和 CLI 18/18，忙闲交接和嵌套取消 4/4（两层 cancelled，父仍 2 次请求），跨目录停止和删除 5/5。
- OpenCode 类型检查、根 Gate 35 项（TUI 25 文件 370 通过）、独立索引 D/v1bg40-approved-actual64.index 的 staged 检查 33 项零错误零提示及两份 diff --check 通过。Core 和 OpenCode 的全量套件由 Gate 转交 preflight，未跑远端 preflight。其他未验证见 §20。
- §18 环境，PATH 前置 Git/bin，OPENCODE_TEST_BUILD_DIR 指向对应构建目录。历史 f16f9a517f26 §18、23：两包类型、Core 50、取消 7、执行和交接 14、直接答复 1、删除 3、状态 12、registry 22、父级 4、flow 3、CLI 18、跨目录 5 均通过，消息及工具五文件 77 通过、4 条件跳过。6663217bc6f9 同节记录 Shell 16、远端 3、路由权限 126、HTTP 4 通过。63c5315255 同节记录撤 15 个纯扩展文件及混合 hunk，903 通过/15 条件跳过。

## 24. Implementation Audit Record

以下均为实现全范围审计。调用引用：1–5 ses_d4acf8197ffe3PSsn2zVifvcNK；6–8 ses_d482edbfdffe4I4rav2x7wRz1z；9–11 ses_d460f2f66ffeZIwkGfVntWFelm；12–15 ses_d411e4403ffeeRJNAS5bQYnCFF。
````markdown
实现 1 · R6 · 阻塞 B-01, B-02, B-03
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R6**，实际实现树 `455e90a1ada08beac1931a25fbd981e4cc72800c`，固定基线 `9905fda24c4e`。本差异不放行提交；返工后按完整范围重审。
实现 2 · R18 · 阻塞 B-14, B-15, B-16
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R18**，实际实现树 `93720a948ba7f261b7a9671499c37ea05230c356`，固定基线 `9905fda24c4e`。本差异不放行提交；返工后按完整范围重审。
实现 3 · R21 · 阻塞 B-19
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R21**，实现树 `f72f7868cd2e47a25e6a824eab128381c6abd754`，固定基线 `9905fda24c4e`。B-19 阻塞提交。
实现 4 · R22
## Release verdict

**APPROVE** — 仅放行 [canonical plan R22](docs/plans/v1-background-jobs.md#L1) 对应的实现树 `12e607c42cf25d9f7a3312e83fc83cca7b7c41c2`。本轮独立实现审计通过，提交仍由主代理按既定门禁执行。
实现 5 · R22
## Release verdict

**APPROVE** — 仅放行 [canonical plan R22](docs/plans/v1-background-jobs.md#L1) 对应的实现树 `dc7ab223fec894cbe8aa9ffa86a1138fd8827bf3`。提交由主代理按既定门禁执行。
实现 6 · R25 · 阻塞 B-21, B-22, B-23
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R25**，实施树 `9b238352d85dd8288f321e36ee565784c8b3af3a`，固定基线 `9905fda24c4e`。

B-21、B-22、B-23 阻塞本次实现放行。修订同一 canonical plan、完成必要返工及验证后，按原始需求和完整实际差异重新审计。当前差异不得标记为 `verified` 或提交。
实现 7 · R27 · 阻塞 B-25 · 非阻塞 N-03 三态说明残留
## Code quality verdict · **BLOCK**
## Release verdict

**BLOCK** — `docs/plans/v1-background-jobs.md` **R27**，集成实施树 `f43d71bfc392519f460249284775d4c9b55c69d4`，固定基线 `9905fda24c4e`。

B-21、B-22 原场景、B-23 和 B-24 已关闭。B-25 阻塞实施放行。当前差异不得标记为 `verified` 或提交。
实现 8 · R28 · No blocking findings. · 非阻塞 N-03 已关闭。
## Release verdict

**APPROVE** — 仅放行 `docs/plans/v1-background-jobs.md` **R28** 对应的集成实施树 `99affeebec48afdeaabed37b0fb27e84a3e69797`，固定基线 `9905fda24c4e`。

本轮全范围独立实现审计通过。B-20 至 B-25、N-01 至 N-03 均已关闭。主代理可按既定工作流记录本次裁决、设置 `verified`，并对已审计的准确差异执行提交阶段门禁。
实现 9 · R35 · 阻塞 B-36, B-37 · 非阻塞 N-07 保持关闭：原 `unknown` 强转及非空断言已由实际宿主上下文类型替代。
本次没有新增非阻塞发现。
## Release verdict

**BLOCK — B-36、B-37 保持阻塞。**

当前仍是同一份 R35 实现，尚未出现修复差异或改变上述结论的新证据。实施方应先处理这两个具体取消路径，再提交实际差异复审；当前不能标记 `verified` 或进入最终提交阶段。
实现 10 · R38 · 阻塞 B-42 · Evidence class: reachable · INV-4 · 非阻塞 **B-36、B-37 已关闭。** · N-07、N-08、N-09 保持关闭。
## Release verdict

**BLOCK — R38 对应实现树 `6fedc726a8d6` 暂不放行。**

B-36 至 B-41 保持关闭，仅保留 B-42。修正该作业归属交接并完成全范围复审前，不能标记 `verified` 或进入最终提交阶段。
实现 11 · R39 · No blocking findings. · 非阻塞 B-42、N-10 已关闭，B-36 至 B-41、N-07 至 N-09 保持关闭。
## Code quality verdict
**通过。**
## Release verdict

**APPROVE — 仅放行 `docs/plans/v1-background-jobs.md` R39 对应的实际实现树 `3928fc896bc0`，固定基线 `9905fda24c4e`。**

B-42 已关闭，前轮阻塞项保持关闭。本轮全范围独立实现审计通过。主代理可以按既定工作流记录裁决、设置 `verified`，并对已审计的准确差异执行提交阶段门禁。
实现 12 · R44 · 阻塞 B-57, B-58, B-59 · Evidence class: reachable · 非阻塞 B-55、B-56 已修正；记录差异不阻塞。
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R44，实际集成树 `d9ba18fa5f636ca30a605d523db8bb3cd1a68762`。**

B-57、B-58、B-59 阻止本轮实现放行。当前不得标记 `verified` 或提交。修正后须按原始需求和全部实际差异进行下一轮全范围独立审计。
实现 13 · R54 · 阻塞 B-73, B-74 · Evidence class: reachable · Round basis: B-73 introduced by delta / strict class, B-74 strict class · 非阻塞 B-57、B-58、B-59、B-70、B-71、B-72 原场景关闭。
## Code quality verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R54，实际集成树 `4590c874e187b6a5063898c5fcb62854ef17c631`。**

B-57、B-58、B-59 的原始复现场景已关闭。B-73、B-74 仍阻止本轮实现放行。

本轮为实现全范围审计第 **13** 轮。按照当前方案 §21 的记录，本批实现审计上限为第 14 轮。当前不得标记 `verified` 或提交，修正后须按原始需求和全部实际差异进行全范围独立复审。
实现 14 · R57 · 阻塞 B-79 · Evidence class: reachable · Round basis: strict class · 非阻塞 B-73、B-74、B-75、B-76、B-77、B-78、B-57 至 B-72 原场景关闭。
## Primary-path and fallback verdict · **BLOCK。**
## Code quality verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R57，实际集成树 `6663217bc6f99477e8fb3244deb3736f7cfd9e1b`。**

B-73、B-74 已关闭，B-75 至 B-78 保持关闭。**B-79 为 Blocking / Open decision。**

本轮为实现全范围审计第 **14** 轮，已达到当前方案 §21 记录的本批实现审计上限。按照审计规则保留未解决的阻塞项，不因轮次或行数预算降级。

当前实现不得标记 `verified` 或提交。
实现 15 · R60 · 阻塞 B-80 · Evidence class: reachable · Round basis: unresolved prior / strict class · 非阻塞 B-79、B-80 已登记场景、B-73 至 B-78 关闭。
## Primary-path and fallback verdict · **BLOCK。**
## Code quality verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R60，实际集成树 `82beb96501663b4e8adb60efb4a23c12ffc97a38`。**

B-79 已关闭。B-80 的已登记作业场景已修正，独立答复阶段仍存在可达的删除清理与中断契约回归，维持原阻塞编号。

本轮为实现全范围审计第 **15** 轮。根据原始用户的明确追加授权及 `docs/plans/v1-background-jobs.md:461`，当前实现审计上限为第 20 轮。

当前不得标记 `verified` 或提交。
### 实现全范围审计 16 · R63 · ses_d411e4403ffeeRJNAS5bQYnCFF · 阻塞 B-83 · Evidence class: reachable · Round basis: strict class · 非阻塞 B-80、B-81、B-82 已关闭。
- B-79 及此前跨目录控制、原审批实例和 Workspace 传输的既有复现场景保持关闭。
## Primary-path and fallback verdict · **BLOCK。**
## Code quality verdict · **BLOCK。**
## Release verdict

**BLOCK — `docs/plans/v1-background-jobs.md` R63。**

审计对象：

- 集成树：`f16f9a517f264c93ad8194816c9976141076ff1d`
- 固定基线投影：`e19debe486b6a96a76880c089271c2d7a83c3618`

B-80 已关闭，B-81、B-82 的原复现场景保持关闭。B-83 仍阻止放行。

本轮为第 **16** 轮实现全范围审计，当前授权上限为第 20 轮，见方案第 462 行。

当前不得标记 `verified` 或提交。
### 实现全范围审计 17 · R64 · ses_d411e4403ffeeRJNAS5bQYnCFF
## Blocking findings

No blocking findings.

## Non-blocking findings

**B-83 已关闭。** R64 将通知执行与请求等待的归属分开，修复了跨请求追加后派生 Task 的延迟审批问题。

- `packages/opencode/src/background/result.ts:57–80`：实际执行请求和原报告接收请求分别观察同一个通知 Fiber；相同请求按对象去重，通知只执行一次。
- `packages/opencode/src/tool/task.ts:381–402,424–447`：原作业追加、显式后台及前台提升均沿已有交接路径执行。
- `packages/opencode/src/permission/index.ts:310–320,472–479`：审批仍由实际执行请求负责，在原实例应答。
- `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:473–492`：两个请求各自等待已登记工作完成，追加方不会因上层 Job 先结束而提前失去审批连接。

已核对 `D:/Temp/opencode/v1bg40-nested-approval64.test.ts:24–65`、`D:/Temp/opencode/v1bg40-origin-approval64.test.ts:20–65` 及正式构建产物 `v1bg40-final64-build/chunk-j53259ck.js:284–306`。第二个场景仅允许追加方自动批准，能够区分审批归属是否正确。

B-79 至 B-82 的跨目录控制、删除清理、替换执行保护及嵌套取消终态保持关闭。
## Primary-path and fallback verdict · **通过。**
## Code quality verdict · **通过。**
## Release verdict

**APPROVE — `docs/plans/v1-background-jobs.md` R64。**

本次批准仅适用于以下精确实际差异：

- 集成树：`efe58f7ae518f543172919731471e0fc9ca44528`
- 固定基线投影：`4d4543ed387e954db2dcff74881a2fb1ccfd208d`
- 固定实施前基线：`9905fda24c4e9f74b1bccccd703cc39e93dd8135`

本轮为第 **17** 轮实现全范围审计。B-83 已关闭，既有阻塞项保持关闭，未发现新的阻塞缺陷。

允许将本次精确实现记录为：

```text
Status: verified
Approved revision: R64
```

可进入用户授权的提交阶段，保留正常 Git hooks、Guard/Gate 及无关工作区修改。任何实质性实现变化均须重新接受独立审计。
````
