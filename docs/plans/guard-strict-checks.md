# Canonical Implementation Plan: Guard/Gate 严格检查

> Status: complete
>
> Revision: R12
>
> Approved revision: R12
>
> Audit mode: full-scope
>
> Requirement source: §1原18项及后续本地反馈归属、职责和累计预算纠正
>
> Implementation allowed: no further material changes without revision or rework
>
> Target: verified-implementation-and-commit
>
> Fixed baseline: 4ea9d335e86c92f9baee97ce7060a1900d65197e
>
> Last updated: 2026-12-13

本文件是本任务的唯一 canonical plan。旧 `guard-defensive-hard-gates.md` 记录已经交付的 d622a48509。设计与审计以实施前的固定基线为准，本次实际提交基准和推送要求见文末。

## 1. Verbatim Requirement

用户提供的最终目标原文，保留原编号：

```text
1. 将 await-in-loop 从 warn 改为 error。 保留现有检测逻辑，新增命中直接阻断，存量沿用差分规则。本项不夹带全面禁用 for await 或 Effect yield*。
2. 把根 lint 接入正式门禁。 提交检查、Preflight 使用同一入口、对应源码快照和可信规则来源；涉及 lint 配置的修改，同时执行候选配置检查。
3. 清理 lint 的软规则与重复配置。 保留的正式规则统一设为 error，执行入口拒绝 warning；合并重复的 typeAware 配置，不能配置了规则却从不运行。
4. 统一能力识别。 raw-process、env-read、fork-detach、sync-blocking 等复用现有导入与绑定解析；模块级状态用 AST 判断。相同能力换一种导入方式，仍然必须命中，普通同名方法不能被误拦。
5. 修复复杂度额度跨文件抵消。 原位函数按“文件＋函数身份”比较；完整搬移通过一对一实现匹配继承额度。一个函数变简单，不能抵消另一个函数变复杂。
6. 修复解构后的必要判空误报。 数组解构、索引签名对象解构要追踪取值来源；必填字段、非空元组和已有默认值仍然正常检查，不能统一豁免所有解构。
7. 修复不可达分支分析。 解构默认值中的调用、赋值等副作用必须使旧条件失效，避免把真实可达分支判成重复防御。
8. 补齐 Effect fallback 判定。 识别仓库实际使用的成功构造器、导入的恢复函数，以及管道最终成功或失败的结果；保留已有 yield* Effect.fail 等合法失败传播。
9. 补齐类型分析的环境声明。 加载对应快照中的项目 .d.ts，报告范围仍只针对受检文件，不恢复整仓语义扫描。
18. 修复旧覆盖率图漏选。 静态选中但尚未入图的测试必须保留，全量义务不能被旧图降级。继续保留已有的失败记录 null 标记、失败测试重新入选和真实路径处理。
16 删除不可靠的成功缓存，未执行的必需检查不能冒充通过；不新增一套状态管理。
19 复用现有计划，消除重复执行和软放行，不新造任务登记、调度系统。
20. 统一性能基准的可信来源。 PR、Preflight、push 使用同一个 policy 中的采样器、预算和汇总器；候选基准代码另做自测，不能自行决定本次性能检查是否通过。
21. 补齐性能触发输入，并删除结果强制变绿的逻辑。 运行时依赖、锁文件和配置变化进入公共计划；计划负责决定是否采样，采样完成后保留实际退化结论。
22 在现有结果校验函数里检查必测项，缺项就失败，不新增结果类型或协议。
23 修正基准实际测量的数值，不扩建看板、报告或历史状态。
25 只清除直接吞掉失败的现有逻辑，例如清理命令的 || true；日志保持现状。
26. 通过真实入口验收整套修改。 从真实 commit-msg、Gate、Preflight 到 Agent 完成路径验证：违规必须拦，必需任务没执行必须拦，合法行为通过。新增硬检查先拿存量完整试跑；最终仍按你的要求，完成后合为一个完整 commit。
```

范围纠正原文：

> 我再说一遍，你要做的是针对于我们的GUARD或者GATE去做强硬的调整，没有让你去调整具体的生产的什么防御性内容，也就是我没有让你本次我的任务是要求你调整相应的防御检测算法，还有这个防御性的一些拦截文件逻辑，没有人让你去移除相应的防御性逻辑，那个任务是在你做完本次操作之后去做的。所以针对于如上26个去选择你要去处理的编号。

> 跳过了就是，就就你不需要去区分，不需要去增加状态机，已经很清楚了，你要么跳过，要么不跳过。跳过了就是正常，不跳过就正常跑。

> 我不要分支，我不要新的状态机。要么严禁，要么就不用，不要在这地方给我搞垃圾东西。

> 你有毛病吧？自动重跑了，重跑就重跑呗，什么叫失败原样失败？你有病，17给我扔掉。你这等于说把你这等于说把原来能通过的东西，能稳，能，可能能稳定通过的东西，你给我改成啊直接让它去失败，你这完全就是有病，你在增加模型的心智负担。

解释规则：第17项完全排除；既有自动重跑的条件、次数、步骤名称匹配保持不变。第24项完全排除；Nightly 的跳过与正常执行保持原样。第25项仅删除实际吞错，不扩展报告、日志或错误分类。第26项沿已经确认的边界验证被 Agent 调用的 Gate 及返回值，不重新纳入已经排除的第14/15项，不修改 SessionPrompt/Runner 或增加完成前 hook。

后续实施授权及预算原文：

> 避免引入新的用户叙述之外的防御性逻辑和业务层的依赖关系,保持修改的整体精准和克制。
>
> 目标终态：verified-implementation-and-commit
>
> 同时我希望你生产文件的修改数量不超过16个，测试文件的修改数量不超过12个。整体代码行数净增量，生产行数净增量不超过800行。如果有任何代码或者原逻辑的代码中，存在了一些冗余等等内容，你可以将其进行精准的完整的替换，而不要说，留一套新的，留一套旧的，然后又怎么怎么样，怎么怎么样。然后或者说又要去完全做各种各样的一些什么兼容，或者说怎么怎么样。我希望你的整体流程逻辑是一套的，或者说不是一套的，是一个精准的，不要过实现一大组各种各样的一些用户没有要求的套件。

实施中的追加原文：

> 所有的修改只允许我给你提供的完整的修改的原文的内容，你不得实现其他任何与用户所要求的内容无关的任何改动。实现的话请你撤回，不得存在这种改动。
>
> 验收标准是你不能给我引入一些什么新的各种各样的一些红色测试。我要求当前的基线推上去不会爆红。
>
> 我不认为在我们简单的实施阶段应该去做这件事情。这种重型 task，或者说重型 test，将会持续大概半个小时到一个小时，这非常浪费时间，应当精准测试，比如测试一两个，可能在两三分钟或者五分钟之内就能完成的一些事情，最终可能去验证，就是最终可能在提交或者说在什么之前再去做的那件事情。

执行约束：中间只运行当前行为的精准用例，完整回归集中到最终提交前。新增规则按同policy双快照继承当前基线，不通过生产整改或提高基线放行。compress仅在证明确实阻塞时按用户授权隔离，其他已有改动保持。固定基线已有的依赖预热测试保留，撤回本任务额外增加的report取值约束和runner硬件一致性检查；性能统计方法及阈值未改，不增加整套A/A统计实验。

用户在预算问题中选择“生产净增不超过 800”，随后补充原文：

> 测试的净增也是不要超过800，也就是两者是独立的，各800。

本次生产与测试分别计算，净增和增删总量遵守本节末尾最新范围，文档另计。中间用一两个定向用例，完整回归留到最终提交前。

用户再次锁定上述18项，并要求原文：

> 不得实施修改与我的实施要求的原文以外的任何内容。我的原文当时已经给的很清楚了。
>
> 你只能修改如上的这些条目，超出所有的，超出这些的所有任何内容都应当得到撤回，不得修改除了如上内容之外的任何一个文件，任何一个接线。
>
> 不要在这地方给我做其他的东西。写了什么需要做什么，撤回其他的任何修改。不要在这地方给我无数次去看Git status、 Git diff，照做，保持efficient，能串行的工具全部串行起来，尽量少的工具调用，不要在这地方做无意义的一些操作。

用户在上一次交付之后进一步说明（本会话原文）：

> 这个精准体现在说，不应该把 Guard 自己的问题去交给 Agent 去自己去解决，因为它没有权限，也没有能力去解决这么一个失败的东西。而且这个 Guard 本身对于 Agent 的一个行为操作约束，就是说要让这个 Agent 把 Agent 自己的这个任务代码去写得足够好，写得足够优化。
>
> 你应当保持足够精准的修改，并且撤回掉那些本身是过度不应该的一些这种修改。然后你去检查一下，按理来讲可能还有一些问题是漏了的，或者说有一些修改是修改错了的，你也可以进行一定的调整。
>
> 我再说一遍，我说得很清楚，你不要只想着加逻辑。我再说一遍，你当前我觉得你相对于之前的内容仍然是在加逻辑。我希望的是这样，我记得我们之前按理来讲整个方案是有定过整个方案的一个逻辑量的。你不能说把不同的内容去耦合在一块儿，补补补补补。按理来讲不同的业务应该是有清晰的区分的，有清晰的划分的，比如 Gateway 负责什么，然后那个相应的一些其他各种文件去负责什么。你不能说让一个文件去负责各种接口、各种东西。然后也不要去修改过多的文件，请注意这一点。
>
> 我现在要求你原方案限制16个文件修改，测试文件12个文件修改，生产测试各净增800行，同时修改量是在1500行以内，就是生产和测试修改量各1500行以内。因此我已经说得很清楚了，将上一次提交撤回，也就是你之前那么一个GOARD的项目提交的内容去撤回，然后去进行下次修改，撤回指的是撤到工作区里。
>
> 是这样的，我对你的文件限制是，生产文件的限制最多，呃是这样吧，生产文件最多是18个文件修改。
>
> 我再说一遍，我再说一遍，不要过犹不及，不要过犹，不要矫枉过正，不要矫枉过正，不要为了说修掉一个什么 agent等等的一些东西，然后你又去做了过度的一些修改，请注意保持克制，保持克制，保持精准。不要去反复调调调调调调调调，没有完没有了。

## 2. Explicit Non-Goals

以下保留用户此前对工具链实验和委托审查的原话，文件额度以第1节最后指令为准：

> 可以，我授权你做这些内容，同时用户现在已经不在这里，因此请你之后避免进行 question。你可以，如果需要去询问用户内容，你可以先自己去尝试，如果说就是不在用户的授权内去看一看能不能去做一些有效的事情。如果实在做不了的话，你最终可以交给一个 sub-agent 做审计。如果 sub-agent 认为是可以的话，那你就可以直接去做，就相当于用户授权了，是这件事情。

隔离实验已否决升级依赖：Oxlint 1.97.0/tsgolint 7.0.2009在完整根域仍产生不一致诊断。保留仓库现有1.60.0/0.21.0/TypeScript 5.8.2，不改bun.lock。原工具链仅固定原生子进程的GOMAXPROCS=1。

- 不修改 `packages/**` 产品实现、配置默认值、生产循环、重试、进程和资源生命周期。发现生产违规用于验证检测，不在本轮清理。
- 插件只处理编辑和回合结束时已有检查的结果归属；不增加自动续跑、完成前hook、touched状态或产品公共接口。
- 不修改 `preflight.ts` 的自动重跑逻辑，不修改基准既有复测流程，不增加重试，也不提高轮数、超时或性能预算。
- 不扩大八个主线包与 schema/protocol 契约范围，不新增 Windows Preflight，不配置远端分支保护。
- 不新增任务登记系统、执行状态机、结果协议、持久缓存、看板状态、原始数据报表或自定义豁免表。
- 不修改 `guard-nightly.yml` 的跳过/执行/发布逻辑，不清历史数据；手工历史基准的已发布兼容格式保持不变。
- 不把 `await-in-loop` 扩为 `for await`/普通 Effect `yield*` 禁令，也不采用前轮 41/50 的实验性组合规则替换它。
- 不重置或覆盖已有暂存内容。当前9个无关路径包括 `script/guard/lib.ts` 的 Unicode tar 修正和 `script/guard/config.json`；本计划不撤销、不归入本轮交付。
- 方案批准后按TDD实施，完整实现审计通过后形成一个完整commit。推送按文末用户最新要求执行。

## 3. Repository Context
AGENTS.md、CONTEXT.md及docs/adr/唯一分诊ADR：在包内执行测试和类型检查，不让产品层承载工程规则。.opencode/policy/first-principles-engineering.md和canonical模板要求固定基线、唯一实施路径、独立审批。累计对照最初HEAD。
## 4. Files and Evidence Read
对照第15节所有文件及直接调用者 .husky/commit-msg、lib.ts、graph.ts、identity.ts、affected.ts、ci.ts、preflight.ts、bench/harness.ts、budgets.ts、tui.ts、OpenTUI renderer与已安装Oxlint及Effect。逐项证据、受影响调用和测试见下表及第18节。
## 5. Current Behavior
固定基线：编辑后check --syntax-only，session.idle执行gate stop；commit-msg调用gate commit；push、PR及Preflight按policy执行规则、契约和选测。根lint独立、软规则存在，错误可被错误归因，采样与汇总仅PR固定来源。上一次交付已撤到工作区，当前修订从原始基线完整覆盖所有保留项。
## 6. Supported Input Domain and Reachability
真实Git工作区/index/commit、完整及局部仓库、已初始化子模块、workspace与同名vendor、原生源码诊断和工具执行异常均有现有生产者。类型声明、导入处理器、同名函数、旧图、null、跨平台选择、离线模型及真实FRAME见测试及实验。不推测恶意输入、未知外部函数和任意反射语义。
## 7. Required Invariants
I01=1原await判据硬拦；I02=2/3同policy根lint双快照和候选自测；I03=4能力按来源；I04=5逐函数额度；I05=6/7/9解构、条件副作用、声明；I06=8最终恢复通道；I07=16正式履约；I08=18保留static full、新消费者与失败记录；I09=19主线计划唯一、执行去重；I10=20/21可信采样与直接输入；I11=22缺项拒绝；I12=23真实帧成本；I13=25清理失败不吞；I14=26实际入口验收；I15=预算；I16=本地反馈只向Agent报告需整改的问题。
## 8. First Divergence and Root Cause
规则等级非阻断、源域缺失、按名字猜能力、跨文件汇总函数额度、丢失绑定及声明、只看管道初值在判定点产生错误。静态计划被旧图替代、Linux自测被两个入口派发、未履约写成功缓存及插件将所有非零派给Agent在执行侧造成错误。采样来源分叉、计划漏直读输入、采样后清绿、merge只看场景名、用帧间隔代替成本及cleanup吞错在各自源头修正。
## 9. Responsibility and Seam
插件只决定消息去向。Gate调度、消费子进程结果，check选区与差分，lint独占原生适配。syntax只做有来源的语法行为，shape度量函数，semantic与unneeded-guards消费快照类型。affected-rules定公共计划，select-tests只用图优化可裁剪部分。预算、测量、汇总在现有owner各做一次。
## 10. Single Approved Primary-Path Design
### 10.1 同一check执行lint
根 `lint` 改为调用现有 `bun script/guard/check.ts .`。提交hook保持现有调用；Gate和CI的可信check自动包含lint，不新加平行lint job。反馈 `--syntax-only` 仍只做轻量检查，不运行lint/完整类型进程。 将 `.oxlintrc.json` 的重复options合为一份。保留当前off列表；当前启用的correctness/suspicious类别和显式warn规则设为error。不要用CLI的 `-D suspicious` 覆盖off。调用固定安装版本Oxlint，显式 `--deny-warnings --disable-nested-config --format json --config <policy config>`；不启用新的typeCheck模式。 可信check从自身policy根定位根lint配置，不从被检查源码树取候选配置。仅Gate的ruleCheck导出及CI规则job归档增加 `.oxlintrc.json`；plan、基准采样和suites不消费此配置，保留原归档路径。候选检查从候选policy根取配置；`.oxlintrc.json` 加入现有候选diff触发列表。两次调用各自用同一配置分析base和candidate，不能拿旧配置的诊断与新配置的诊断相减。 lint文件域保持原根Oxlint的默认文件发现和现有ignore配置，不复用RUNTIME_SOURCE/isSrcFile作为lint排除条件；测试、Guard工程代码、sdks及其他原本受检文件仍受lint约束。八主线与两契约仅约束测试调度，生产语义规则继续保持原scope。 根lint/inventory不传八包目录限制，让同一Oxlint入口发现其原本支持的文件。普通提交在这个文件域内只分析旧/新所选路径，包含删除文件在旧方的内容；文档等非lint文件由工具原生忽略。传显式路径时使用 `--no-error-on-unmatched-pattern`，只接受完整JSON的空诊断结果，不能把引擎错误解作空范围；准备源码后按实际存在的文件或目录构造输入，空集合直接不spawn，不能误变为无参数全仓运行。 lint配置、ignore配置、根/包tsconfig、manifest/lock等lint输入变化时，仅在lint通道按原根文件域完整重放两侧；不扩大其他规则的语义scope，不恢复反向消费者闭包。scope与规则配置在两侧一致，不因测试目录、工程目录或不属于主线包而漏掉新增lint违规。 原生调用、快照子仓/依赖投影及诊断转换统一到script/guard/lint.ts。check.ts删去该段实现，只在正式检查调用lint(repo, root, scope, ref)。没有额外CLI、兜底或第二个分析器。诊断沿用Finding与现有发生差分，规则为lint/<code>，有文件位置的无码parser记为lint/parser，执行故障非零。 仅解码实际使用字段：diagnostics数组、可选code、文件和定位span。exit1的有效源码诊断进入差分；exit0空诊断才是干净执行。工具无法启动、非0/1、混合或非JSON输出、缺配置/后端、无源码定位的执行故障、tsconfig-error、exit1却无有效诊断，均沿现有异常出口返回2，不能catch成空数组。无需验证未被消费的线程数/计时字段，不另建大型JSON schema。 定位先把UTF-8 byte offset转换为同一源码的UTF-16位置，再用已有token identity。anchor为包含诊断的最小语句/声明，加诊断所覆盖token的相对位置；不以单个标识符、绝对行号、snapshot路径或诊断文案作唯一身份。这样换行/搬移继承，复制增加，另一语句的同名变量不能消费额度。 诊断按文件分组，每文件读取一次并创建一个Buffer和SourceFile。每条诊断同一次遍历记录最小语句/声明和最小匹配节点，调用既有identify；删除第二次从文件根搜索的小节点遍历。syntax无适用AST规则时仍在语法诊断后结束遍历。 原生lint子进程固定GOMAXPROCS为1，使同一源码使用单个Go类型检查器。该设置仅属于第2项的同快照可重复分析；保持Oxlint线程默认值、现有版本、规则、输入范围和失败出口。不能增加补偿重跑、忽略不稳定诊断、抬基线或以多次结果并集/交集放行。
### 10.2 CLI类型分析的物理快照
Oxlint不支持当前自定义TS host。不要仅把整个工作区node_modules链接到快照：实测那会让workspace导入回到脏源码并漏报。 在已有exportIndex/exportCommit生成的临时树中，由lint适配器补齐实际输入并准备临时node_modules投影；不修改工作区，不安装依赖，不产生持久缓存： - 原生根lint会发现已初始化子模块源码，而主仓archive/checkout-index不包含Gitlink内容。读取相应Git树或index的160000记录，保留第一个tab后的完整路径；只物化当前checkout已经初始化的子仓。没有子仓.git的目录仍保持原生空文件域，避免Git向父仓查找并错误归档父仓。 - base/commit使用该ref中的Gitlink SHA，staged使用index的SHA，工作区沿其实际子仓checkout。调用已有exportCommit(subrepo, SHA)，复制到该临时源树内并立即cleanup子临时树；主临时树仍由原cleanup释放。不fetch子仓、不恢复历史构建环境，不改原有子模块校验。 - main保留比较reference供lint使用；physical prior仍从物理树读取，不因保留reference再重复Git batch。原生lint开始前先准备源码，随后按实际存在的文件或目录形成PATH输入；Gitlink目录可作为普通PATH，删除文件只在旧方存在。已知空scope直接结束，不误变为无参数全仓运行。 - root及项目真实存在的包级node_modules分别投影；项目目录来自快照中包含隐藏目录的package.json发现，root不依赖是否存在根package.json。不能只准备八个主线包而令其他原lint输入读错源码。 - 每个安装项先取realpath。目标位于repo之外或包含node_modules段时保留已安装外部目标；其他repo内源码重定向为该snapshot的同一相对路径，包含已经物化的Gitlink源码。包名相同不能把vendor包替换成workspace。scope目录逐项执行同一映射，避免把混合namespace整体链接回工作区。 - 工具的Oxlint、TypeScript与平台tsgolint由现有GUARD_TYPESCRIPT/安装位置解析为固定绝对路径；测试与隔离实验也固定同一工具链，不读取临时目录的另一套安装。 - 两侧统一复用当前锁定安装的外部依赖，与现有semantic checker相同；不承诺恢复每个旧提交的历史node_modules。缺依赖或缺少必须读取的Git对象按执行错误失败，不临时安装或回落到脏源码。 - 只对临时树写入。root就是工作区时直接使用其现有依赖，不重写链接。不增加工作区私有index、第二套源码快照生成器或源域排除。 main为正式lint保证必要的旧物理快照，配置单独改动也不能落到只读Git batch而令旧lint读工作区。编辑反馈保留原batch快路径。无需改动lib已有导出实现及其无关暂存补丁。
### 10.3 规则硬化和能力来源
await-in-loop只改level与修复提示，现有AST条件/身份不变；不增加循环类型，也不自动并行化生产代码。删除测试中刻意过滤await-in-loop的例外，合法样例不能靠忽略这条规则变绿。 把raw-process、env-read、fork-detach从regex迁入syntax；sync-blocking从shape按名称判断迁入同一来源表；module-state以顶层变量声明AST判断。移除原占位/重复pattern，规则id、适用目录和既有owner排除保持。 来源域：Bun.spawn/spawnSync、全局process.kill/on、Worker；node:child_process/child_process及cross-spawn运行时入口；process.env（含计算成员、解构和本地别名）；effect/Effect.forkDetach；node:fs/fs已列同步方法、child_process同步调用、Bun.spawnSync、Atomics.wait。扩充现有moduleName/global识别，不新建第二套模块图。导入/require/动态导入、导出转发、别名、解构及字面计算成员均用现有resolver；type-only导入不赋运行时能力。 同一能力按真实使用点报告，未调用但已取得或转交的受禁能力保留绑定命中。按绑定声明消除同一使用带来的重复取得记录，真实两次调用仍两次；require/import直接解构或成员访问由消费点判定。单次遍历内保留节点关系，不另建持久索引。
### 10.4 逐函数额度与完整搬移
shape在已有单次遍历中同时产出所有函数的目录，不只产出超额函数。目录记录file、现有函数路径/序号及规范化完整函数token；模块根也记录。无注释/空白/CRLF差异；完整token包括函数名和实现，不凭名字认定搬移。 check先按file+函数身份配对两侧仍存在的函数，逐函数比较cc/depth超额。原位配对后，无论下降多少都不贡献其他函数额度。再只对旧方消失、新方出现的函数，按完整token一对一匹配并消费一次旧额度。源函数仍存在属于复制，不能转移。目的地原有函数被改写仍归原位比较，不能因内容等于另一个被删函数而接管其额度。 这条专用比较仅作用cc-excess/depth-excess。其他表达式、fallback/swallow的现有发生重数与跨文件搬移策略保持。两规则可复用同一函数对应关系，不做两个匹配算法，不新增持久身份库。
### 10.5 解构、条件事实与环境声明
indexLike扩展BindingElement及别名来源。数组/可变长部分、可选tuple槽位、索引签名不存在的属性归下标来源；必填tuple位置和对象显式必填字段保持definite。解构有默认值时，以默认后类型判断，默认已消除空值不豁免；默认仍nullable则原nullable判断保留。支持重命名、嵌套模式，保留直接下标/泛型的现有规则，不把全部BindingElement跳过。 条件事实在变量声明之后仅当initializer和binding pattern全部stable才保留。递归检查解构默认值、计算属性名和嵌套模式，调用/赋值/update等令事实清空；纯字面默认值不影响事实。复用现有stable，不引入跨函数副作用推理。 unneeded-guards解析同一snapshot的tsconfig目录列表与声明；CompilerHost的readDirectory也走snapshot路径，而不只替换readFile。Program根为目标文件加该配置包含的项目 `.d.ts`，依赖lib/types沿现有安装复用；findings仍只对targets输出。不得把cfg.fileNames中的所有普通源码都当受检文件，不扩大语义诊断范围。
### 10.6 Effect恢复最终通道
沿syntax已有绑定/本地模块解析定位导入handler。补齐导出函数的解析，使同一节点解析复用于origin和returnsSuccess，不复制import图。 判定限定为现有可观察语法：succeed/void、sync、try、promise/tryPromise、async属于可成功；锁定Effect中的log、logFatal/Error/Warning/Info/Debug/Trace以及curried logWithLevel都返回可成功的Effect<void>，按同一来源识别。fail/die/interrupt及yieldable error属于失败传播；suspend递归分析其返回Effect；gen检查可达return和此前无条件的已知失败yield。未知外部实现不靠函数名推测，不构造通用Effect解释器。 pipe按组合器应用顺序而非只看接收者：map/as/asVoid/mapError不把失败转成功；flatMap/andThen/tap仅在前段可成功且后段可成功时继续保留成功通道；失败前缀不能被纯map/as变绿。curried和data-first使用同一来源匹配，条件表达式任一可成功分支即为恢复。已知错误yield后不可达return不能把gen判成成功。成功恢复命中error，继续失败不命中；保留当前throw/reject/yield* fail用例。 仓库已有 `Effect.logWarning(...).pipe(Effect.as(undefined))` 应判可成功恢复；同一起点随后 `Effect.andThen(Effect.fail(...))` 应判继续失败。只检测新出现的相同表达式，存量产品日志保留原样；不把所有带log的方法凭文本视为Effect。 普通Promise catch和swallow沿用基线；只分析有已知来源的Effect。gen中块按顺序判明确出口，if两侧都失败才判无成功，局部无条件失败yield截断后续语句；sync回调返回never不算恢复。对已复现的fail/ignore、fail/flip和die/flip按类型化失败与缺陷的区别判定。复用已有TS checker及同一管道分析，不模拟任意外部调用。每段只消费前一段分析结果，移除回读初始构造器。类型化失败能被flip恢复，die/中断/never不能，未知保持未知。 块级return与表达式返回传递同一结果，直到形成最终违规才转为布尔。 用两个可共存的位表示成功和类型化失败，缺陷不占这两位；块内各可达return与条件出口取并，生成器的yield失败也保留真实通道，最终只判成功位。不再保留generatorExit、单独的effectStage或用末次return覆盖已有分支。
### 10.7 删除绿色缓存，未履约不成功
删除localCache/stamp的提前返回与写入；不清理用户旧缓存文件，不引入新版key或缓存。 本地stop只接收当前阶段的义务；正式push/suites沿用waiting、deferred和failures。删除本地绿色stamp；延期、关闭、执行异常不能证明提交已通过。无新状态或报告协议。 - commit只检查index。Gate的可信规则和候选规则用同一调用构造器，.oxlintrc.json由既有PROTECTED_PATHS覆盖。候选脚本只归档script/guard及根lint配置，暂存树由git write-tree取得；受检源码仍由check.ts导出。 - stop静态模式直接执行规则；普通模式只跑局部测试和stop契约，全量维持原转交Preflight动作，不把正常延期判为本地代码错误。规则违规和实际失败退出1；检查器异常或选测执行失败退出2。插件在编辑和idle均沿用现有toast通知用户，退出2不追加修复提示也不调用session.prompt。退出1且确有stdout报告才送Agent；真实启动失败只有stderr，不做消息文本解析。 - suites不丢弃testJobs返回的deferred；CI已有语义会执行full，不受本地开关影响。 - push默认remote路由继续调用现有preflight。运行中/既有自动重跑维持waiting；已通过的适用远端结果可满足该提交义务。gh不可用不能把既定远端验证改成未执行也成功。 - 正式push测试关闭且范围非空仍有固定契约，直接交给Preflight，不为已关闭的本地测试建图；Preflight也关闭或必需结果缺失时仍阻断。 - 沿用当前preflight.ts状态识别、重跑条件/次数与名字前缀；完全不改该文件。仅gate对未履约结果不返回成功。普通错误/输出/日志方式不扩展。
### 10.8 覆盖率图保留有效优化
修复记录归属，而不是把所有静态测试无条件并回去而废掉覆盖率优化： 1. staticPlan若已full，不调用覆盖率去降级它。 2. selectTests在restrict前保留map.commit到当前的变化记录。Gate直接传入已选测试，不再重复发现全包；单独的select CLI没有上游计划，仍自行发现。 3. 对传入清单，缺记录或历史后已变更的测试按已有null语义重新入选；真正的建图失败null照常入选。HTTPAPI模式按实际宿主文件确定是否变更。其他会话无关新测试不因同包被补入。 4. 之后才按本次restrict决定需匹配覆盖行的源码集合。有效且未改动的旧测试继续允许按覆盖行缩小；unmapped时保留现有静态并集。 5. 始终保留always-run；覆盖率full可以升级static files，不能反向降级。 不改CoverageMap格式、版本或null约定，不新建测试登记表；失效/缺图继续沿原有可选输入合同使用静态计划。
### 10.9 公共计划、policy与触发
保留guardPlan八主线、两契约、platforms/full/sensitive；不重建taskmanifest。test.yml仅删除upstream-extra-warning的llm重复矩阵行，原环境表达式和其他矩阵项保持。不把整个上游兼容性矩阵升为本轮必过，正式主线义务仍由Guard计划硬执行；Windows shards/OpenTUI/HttpApi/VSCode既有独立测试不改。 保留既有suites及其资源检查、步骤名和重跑语义；只在原规则任务里依据已有tests及matrix判断是否已经计划Linux，且BASE至HEAD实际改变script/guard时去掉重复的bun run --cwd script/guard test。其余受保护路径和非Linux计划仍自测，候选类型检查与候选规则始终保留。 guard.yml准备基准脚本取消PR-only条件，三入口均archive已选policy的script/guard，采样调用无candidate fallback。汇总checkout始终选policy，但对比head仍传原GITHUB_SHA，不能误用checkout后HEAD。candidate Guard typecheck和完整自测继续验证基准修改，不拿候选脚本替代本次可信判定。 guardPlan.bench复用根global及主线包根配置判据：package.json、bun.lock、bunfig.toml、tsconfig*.json、turbo.json与主线包根package/bunfig/tsconfig；保留源代码、基准目录及影响主线的patch触发。嵌套sdk/js按既有main列表正确处理；test/fixture/package.json不升级基准。两个正式直读输入 packages/tui/test/fixture/tui-runtime.ts 和 packages/opencode/test/tool/fixtures/models-api.json 精确纳入，不扩展到其他夹具。 删除sampler采样后按路径清regressed的整段逻辑与无用import。计划决定是否执行，执行后测量结论原样生效；崩溃硬失败、默认15轮及现有追加一批复测保持。
### 10.10 正式基准完整性
在现有benchError/merge内仅补必测项缺失检查，输入仍是原BenchResult，必测定义来自SCENARIO_BUDGETS，不新建类型、协议或状态。 - 正常测量场景缺少预算指标或原有crashed指标即失败。保留原有verdict有限性及执行错误处理，不新增数值范围、轮数、pairs、未知项或重复指标拒绝。 - 原有judge已将崩溃表示为regressed的crashed verdict；保留该失败结果并令正式合并非零，不额外验证崩溃计数的整数、范围或字段一致性。 - merge保留原head/base/rounds/runner一致与场景去重；仅将全部必测场景的存在检查落在measured场景中。unavailable不满足必测场景存在要求。 - benchError仍可处理采样分组的部分场景；完整场景义务由正式merge检查。手工历史publish、Nightly、isCompleteBench及历史投影不变。 新正式结果、正式合并结果均调用同一现有校验；远端复用仍依赖同SHA/base/platforms及成功必需job，这些job成功必须经过上述可信校验。无新缓存身份字段或结果签名机制。
### 10.11 TUI帧工作测量
只改bench资产。测试renderer启用gatherStats，scroll/stream共用实际完成帧收集器。已核对pinned renderer：FRAME emit、collectStatSample及rendering复位处于同一同步调用栈，后续帧由定时调度。在FRAME内用queueMicrotask读取刚追加的getStats().frameTimes末项并计入目标数组；调用renderOnce未完成FRAME时不产生样本。 收集器留在现有driver模板，bench/tui.ts和原runTui集成入口不变。复用renderer提供的时序保证，不增加pending错误状态、帧编号/数值校验或模拟统计缺失的测试。真实server/renderer测试用实际统计值核对输出，原生帧间隔设置成独立值以捕获旧测量错误。 driver滚动仍先装listener再触发命令，并保留viewport确实上移、次数、截止时间与stream节奏；流式采样捕获窗口内自动/主动完成的帧。首屏、就绪、输入可见延迟仍按wallclock。不要把FRAME同步回调内的旧末项读作当前值，也不把nativeFrameCount当frameId数组下标。
### 10.12 仅删除实际吞错
guard.yml cleanup的DELETE命令删除尾随 `|| true`。删除失败直接令该job/整次run失败；不新加“已不存在”特殊分支、重试或日志协议。现有preflight overall-success要求自然不接受失败run。 可选comment artifact下载、coverage map可选输入、Nightly接受退化但记录的原合同不顺手改成必需任务。既有日志、摘要、上传资产保持。
## 11. Secondary and Replacement Path Inventory
双快照、原生parser、已初始化Gitlink、真实依赖路径、契约与候选自测属于主路径；无子仓时保持原生空域，缺覆盖图按原约定回静态，手工历史unavailable不满足正式合并。保留已有重跑和复测。新增备用成功路径0。仅编辑及idle两处异常通知属诊断，占本次决策面低于10%，正式退出始终非零。
## 12. Workaround Deletion and Replacement
删除重复配置、重复能力正则和同步方法名判断、额外整仓候选导出、同平台重复自测、全包补选、local stamp、采样后清绿和cleanup吞错。删除仅中间实现需要的断言，裸runTui键名用外部集成验证，仓库保留能检出旧测量错误的真实帧样例和基线全部契约。
## 13. Forward Traceability
| User item | Executable path | Files | Test |
| --- | --- | --- | --- |
| 1 | shape -> ruleInfo -> occurrence -> exit1 | rules、guard.test | 新await、旧await、复制、合法同步 |
| 2,3 | hook/Gate/CI -> policy check -> 原根lint文件域两快照 -> delta | check/lint、root config/script、gate/workflow | index/dirty、vendor、parser、Gitlink、config及故障 |
| 4 | syntax binding/member/capability -> ratchets | syntax/rules/shape | 别名、解构、转发、遮蔽、多个顶层声明 |
| 5 | shape函数目录 -> check对应关系 -> excess | shape/check，identity保持 | 同名互抵red，搬移/复制 |
| 6,7,9 | snapshot TS Program -> semantic -> findings | semantic/unneeded | 数组/tuple/default、binding副作用、env快照 |
| 8 | handler解析 -> 最终Effect成功通道 -> fallback | syntax | sync/gen/pipe/import handler、日志后成功/失败正负 |
| 16 | stop局部职责和正式push履约，删除stamp | gate/execution.test | off、dirty、延期、空计划 |
| 18 | 既有静态清单及测试Git版本 -> map -> gate | select-tests/gate/selection.test | 旧图新消费者、不补无关改动、full不降 |
| 19 | 同一guardPlan + CI消费 | gate、guard.yml、affected-rules、test.yml、selection/workflow.test | 八包/两契约范围，llm和Linux自测去重 |
| 20,21 | plan -> policy sampler/merge -> verdict | affected-rules、guard.yml、opencode、tests | 三模式policy与根/包配置trigger |
| 22 | benchError/merge -> formal非零 | report/benchmark.test | 缺预算指标/场景、完整结果及原有崩溃结果 |
| 23 | native FRAME -> 完成cost -> 既有metric | driver模板/benchmark.test，runTui保持 | real renderer，不用计时阈值断言 |
| 25 | workflow DELETE -> job/run failure | guard.yml/workflow.test | DELETE exit7、成功exit0 |
| 26 | actual CLI/shell -> 用户可见Gate结果 | 既有7个自测、README | hook、stop、suites、push/CI脚本与不改产品边界 |
| 本地反馈 | 编辑与idle事件按退出码归属 | .opencode/plugins/guard.ts、gate.ts | 插件同输入0/1/2原始结果对照 |
## 14. Reverse Traceability
| Proposed concept | Requirement / why reuse insufficient |
| --- | --- |
| 唯一原生lint模块 | 2,3及职责收敛；Git子仓和依赖投影、Oxlint字节定位不是通用规则比较逻辑，不另建CLI、策略或配置 |
| 原插件消费点 | I16；只有插件可决定toast与会话消息，Gate不拥有Agent会话，实际测得基线向模型派自身故障 |
| Gitlink物化及按realpath投影 | 2,3；原生Root实际读取子仓与vendor，单纯archive与同名替换会制造假新增；复用exportCommit与原cleanup |
| parser Finding与逐文件转换 | 2,3；原生parser有定位而无code，诊断行重复引用同文件；同一解码/转换中修正，不增加豁免或缓存 |
| 原生子进程单个Go类型检查器 | 2；相同路径、源码和配置在原多检查器执行下产生不同诊断；隔离全域重复及双快照对照通过，不升级依赖、不重跑放行 |
| snapshot临时依赖投影 | 2；CLI没有TS host接口，普通root symlink实测读脏workspace；已有导出/cleanup继续使用 |
| 函数目录/完整token对应 | 5；现有仅违规finding缺少“源函数仍存在”事实，不能识别复制 |
| BindingElement/stable递归 | 6,7；原函数缺少语言中真实执行部分，沿现有算法补足 |
| .d.ts项目roots | 9；targets不包括声明生产者，普通依赖递归不引入wildcard ambient |
| handler/pipe分析补足 | 8；现有binding和returnsSuccess已经负责，但漏最终组合语义 |
| frame收集器在已有driver模板 | 23；现有两种取值都不是正确帧成本，scroll/stream真实复用，runTui集成验收不增加产品能力 |
| 现有校验加强 | 22；字段/预算表都已有，无新结果概念 |
| warning/缓存/吞错删除 | 1,3,16,19,25；删除错误放行，不加另一套机制 |
## 15. File-Level Change Plan
| File | Action / responsibility | Estimated net lines |
| --- | --- | --- |
| .oxlintrc.json | modify：单options、保留off、正式规则error | -5 |
| package.json | modify：根lint委托现有check | 0 |
| script/guard/check.ts | modify：正式检查编排、双快照、逐函数比较；移出原生执行和投影 | +30..55 |
| script/guard/lint.ts | add：唯一原生快照适配、诊断到Finding；同policy被前后两份源码复用 | +135..165 |
| .opencode/plugins/guard.ts | modify：已有编辑和idle回调仅对真实失败派整改 | +4..12 |
| script/guard/shape.ts | modify：完整函数目录，删除sync猜测；await逻辑不变 | -20..0 |
| script/guard/syntax.ts | modify：统一能力来源、实际使用计数、Effect终态 | +140..175 |
| script/guard/rules.ts | modify：await error、迁移pattern和sync descriptor适用范围 | -15..0 |
| script/guard/semantic.ts | modify：解构来源/默认值、副作用 | +25..35 |
| script/guard/unneeded-guards.ts | modify：snapshot readDirectory与env roots | 0..10 |
| script/guard/gate.ts | modify：lint配置archive、full/计划履约、删stamp | -10..+10 |
| script/guard/select-tests.ts | modify：直接消费静态清单，按覆盖图和未裁剪的测试版本选择 | +5..18 |
| script/guard/affected-rules.ts | modify：公共配置判据与两个基准直读输入 | +3..8 |
| script/guard/bench/opencode.ts | modify：删除结果重写，不动复测 | -12 |
| script/guard/report.ts | modify：仅增加必测项缺失校验；原格式不变 | +8..18 |
| script/guard/bench/tui-driver.tsx.txt | modify：模板内共用完成帧采样，保持场景节奏；不改tui.ts | +5..12 |
| .github/workflows/guard.yml | modify：lint config archive/candidate、Linux自测去重、benchmark policy、cleanup | -5..+10 |
| .github/workflows/test.yml | modify：仅删除llm重复矩阵行，其余环境不变 | -4 |
| script/guard/test/guard.test.ts | modify：规则CLI、复杂度对应、lint真实输入域与存量 | +100..160 |
| script/guard/test/architecture.test.ts | modify：来源等价、handler、index快照 | +55..75 |
| script/guard/test/semantic.test.ts | modify：项目与解构行为 | +20..30 |
| script/guard/test/selection.test.ts | modify：旧图、同包无关改动、触发域 | +20..40 |
| script/guard/test/execution.test.ts | modify：故障与违规分离、正式非零与缓存删除、不改retry | +25..60 |
| script/guard/test/workflow.test.ts | modify：真实shell三模式、cleanup、lint policy | +20..30 |
| script/guard/test/benchmark.test.ts | modify：真实驱动帧工作统计、merge必测项；裸runTui键名校验移出回归 | +190..225 |
| script/guard/README.md | modify：正式入口、去缓存/软放行文案；日志和重跑不改 | 文档 |
| docs/plans/guard-strict-checks.md | add：本轮唯一计划 | 文档 |
共18个非测试工程文件、7个测试文件、1份既有README。新增模块仅lint.ts；不改产品、lib.ts、identity.ts、bench/tui.ts、preflight.ts、ci.ts或Nightly。累计生产、测试各净增≤800、各增删≤1500。无关暂存不参与。
## 16. TDD Behavior Slices
使用既有公共CLI、analyzer、workflow shell、native renderer接口，用户已委托按这些验收。每片先red再最小green；下列全部能检出固定基线的行为或缺失能力。
| Order | Red on fixed baseline | Minimal green / protected regression |
| --- | --- | --- |
| 1 | 新await CLI返回0 | level error使exit1；旧await和直接yield控制保持 |
| 2 | fs同步别名漏，普通同名对象误中，计算env/Bun漏 | 同来源一致，同名合法；owner exclude保持 |
| 3 | old excess13+4 -> new0+14返回0 | B函数增长被拦，完整搬移通过，复制/覆盖不转移 |
| 4 | 数组/索引签名解构必要??被报 | 必要case无命中，必填/default后的??仍命中 |
| 5 | binding默认赋值之后被判重复条件 | 副作用清事实，纯声明之后重复仍报 |
| 6 | sync/gen、日志后替代成功漏报，succeed.pipe(flatMap fail)误报 | 最终通道、import handler、log/as成功与log/andThen失败、yield错误正负控制 |
| 7 | ambient资源导入退为any而漏 | 仅snapshot环境声明生效，未选普通文件不报告 |
| 8 | 正式check没有lint；错误workspace链接隐藏Promise | CLI正确发现类型诊断；反向dirty值不影响index/commit；同名vendor保持真实目标，workspace正例仍拦 |
| 9 | config-only不候选lint；重复warning允许；正式check漏测试和工程lint | 同policy双边、候选配置触发；测试/工程/sdks及初始化Gitlink新增受检；parser存量继承、复制阻断，engine故障非零 |
| 10 | 旧图漏掉故意失败的新消费者，gate0 | 真正运行新测试且gate1；full不降，null/realpath/有效pruning保持 |
| 11 | off和localstamp可表示成功 | 不履约exit1，重复调用重新检查；全部完成exit0；自动重跑原断言保持 |
| 12 | 依赖/config bench=false，push采样candidate | trigger正确；三模式实际shell执行policy标记脚本 |
| 13 | 测完可清regression；merge缺预算指标/必测场景仍接受 | 缺项非零；完整结果通过；原有crash结果仍退化 |
| 14 | native间隔受等待污染，同步FRAME取旧sample | 用真实驱动+renderer核对统计；原runTui集成在隔离项目执行，不把基线已通过的键名断言作为新回归 |
| 15 | DELETE exit7被true吞 | workflow shell返回7，原成功0；不加404豁免 |
| 16 | 检查器故障退出2经旧Gate变1，插件写入整改指令 | CLI坏基线返回2，真实插件同输入只通知人，返回1仍写会话 |
测试新lint模块不用mock全局。用真实已安装Oxlint、临时Git项目和真实workspace链接。既有fixture集中补自己的policy配置及依赖，避免每项重造setup。不得用“配置中不启用本规则”掩盖该规则的正/负测试。不能用source正则替代实际退出码；基准collector用真实renderer消费真实帧，不能复制其实现到测试。
## 17. Comments
只解释UTF-8字节定位、单Go检查器、帧统计时序及跨job分工等非显然约束。
## 18. Verification
临时脚本位于预批准 `D:/Temp/opencode`，不在工作区；其fixture均是独立临时项目，未运行真实仓库的提交/推送。
| Command / cwd | Observed result | Coverage |
| --- | --- | --- |
| `bun D:/Temp/opencode/guard-strict-plan-probe.ts` / repo | 复杂度13+4变0+14：check exit0，应1；新增await exit0，应1；数组/索引解构和binding副作用误报；sync/gen漏报，pipe终失败误报；root/包配置bench=false | I01、I03–06、I08、I10的baseline red |
| 同脚本真实gate stop / 独立fixture | static选a+new，旧图只选a；new测试故意失败但gate0 | 直接捕获I08原始漏测，不仅查源码 |
| 在同fixture改select-tests副本后原gate命令 | 新/无记录测试实际运行，must-run-new失败，gate1 | 原路修复的可行性；工作区源码未改 |
| `bun D:/Temp/opencode/guard-lint-snapshot-probe.ts` / repo | snapshot仅链接host node_modules时0诊断；workspace重定向后no-floating-promises且exit1；host仍exit0 | I02快照关键假设，非脏工作区混入 |
| 同脚本真实HEAD归档与依赖投影 | 1453个链接耗时1180ms；真实core源码type-aware lint exit0 | 无安装/无持久cache的路线可执行 |
| 固定HEAD归档8个src目录严格lint / 临时tree | 1181文件，1942普通诊断，25.228s，exit1；26个no-floating-promises，无执行异常 | 新硬lint先盘库存，不能直接当1942个新增 |
| 同快照脚本改为完整HEAD归档及原生无路径root lint | 3696文件，6416诊断，48.225s，exit1；测试2338、工程124、sdks21条诊断，不可用八包src代替 | B-01根lint真实文件域；不是扩大测试调度 |
| root lint临时测试/工程样例 | core/test和script/example的debugger均命中；显式Markdown路径在原生忽略模式输出合法JSON、0文件 | 根文件域与非源码提交行为可执行 |
| 日志恢复的内存syntax样例 | logWarning.pipe(as(undefined))命中0，要求1；logWarning.pipe(andThen(fail))命中0且应保持 | B-02实际构造器的baseline-red配对 |
| `bun D:/Temp/opencode/guard-bench-complete-probe.ts` / repo | 10场景各仅1指标且pairs1/rounds5仍接受；9个unavailable也接受 | I11的baseline red |
| 同脚本资源声明对照 | 无env根0发现，有env根1个unneeded-guards | I05环境声明遗漏 |
| installed createTestRenderer内存probe | FRAME内样本数0/1，microtask后1/2；第二帧间隔36.829ms、实际work0.0633ms | I12对象和时序证据，不是性能通过声明 |
| `bun run test --test-name-pattern '同一提交与基准通过一次后\|只有门禁那一步之外的失败'` / script/guard | 2 pass、7 assertions、3.52s | 现有错误缓存行为及重跑合同核对；前者实施时替换预期，后者原样保留 |
| `bun test --timeout 30000 D:/Temp/opencode/guard-run-tui-probe.test.ts` / 隔离HEAD的packages/tui | 两次真实server+原runTui+renderer完整执行，16.59s/15.94s；30次翻页、stream及输入全部完成 | 不改tui.ts、不提取helper的真实验收路径可行；此实验未判定旧帧值正确 |
| `bun D:/Temp/opencode/guard-parser-diagnostic.ts` / repo | HEAD文件归档与实际工作区都返回同一有filename/span、无code的octal parser错误 | 有定位的原生parser属于源码诊断，不能解作引擎故障或强迫产品整改 |
| `bun test D:/Temp/opencode/guard-r6-contracts.test.ts --test-name-pattern 'located native parser\|dependency identity'` / script/guard，原检查器 | 2 fail，23.44s：旧parser返回2；同名vendor被换为workspace，返回1 | I02两种真实首偏差；fixture未修改真实安装 |
| 同命令，隔离修正副本 | 2 pass，4 assertions，9.87s：parser存量0/复制1；vendor0/workspace1 | 同一原生Oxlint 1.60.0、tsgolint 0.21.0、TS 5.8.2 |
| `bun test D:/Temp/opencode/guard-r6-contracts.test.ts --test-name-pattern 'initialized gitlinks'` / script/guard | 原检查器漏新增返回0；隔离副本1 pass/3 assertions/5.64s，存量0、新版本1、未初始化0 | 不增加fetch、构建或状态分类，逐版本使用Gitlink源码 |
| `bun D:/Temp/opencode/guard-r5-profile.ts` / repo，固定真实工具链、隔离修正副本 | 原根lint域两侧实际执行，137.438s，内部check exit0；guard-r6-prototype.json的violations为空，231条floating存量两侧相同 | 保留整个原生根域和已初始化子库；未改生产源码、未提高baseline |
上述1942及其分类计数只对应八个src目录子集。完整根文件域库存为6416；这两组均是同policy重放的旧记录，不新增baseline.json白名单。根库存中的测试/工程违规不得通过目录排除消除。
原生模块最初用require.resolve遇到import-only export不支持；改从已安装公开import入口运行成功。覆盖率临时副本首轮文本定位遇CRLF未匹配，规范化临时文本后实验成功；均不对应生产修复分支。
隔离脚本最初在临时目录解析到另一套工具，code前缀与实际安装不同；这些早期比较不作为放行证据。后续所有隔离子进程固定已有GUARD_TYPESCRIPT为真实仓库5.8.2的位置。文件分组修正还消除了逐诊断并发读文件产生的EMFILE；固定工具链后，单边诊断转换约5秒。单文件对照曾在三个视图产生相同诊断，故保留真实批量输入作为该误报的反馈场景，不把单文件相同当作整批通过。
本次收敛的隔离验证在 `D:/Temp/opencode/guard-r9`，真实工作区源码尚未执行本轮拆分。临时副本使用固定基线lib.ts及真实安装的TypeScript、Oxlint与tsgolint；临时fixture的require.resolve初次找不到TS，随后仅在临时副本使用项目安装路径。
- `plugin-probe.ts` 直接驱动原版与拟交付的插件回调，注入相同Shell结果及内存client。退出2：基线会话提示1、编辑要求修复1，目标均0、用户error toast；退出1：目标写回1；退出0：无消息。原始输出 integration-probe.json。
- `bun test --timeout 30000 ./test/execution.test.ts --test-name-pattern "静态回合区分新增违规|本地回合只验收"` 在隔离项目内走真实Gate CLI：2 pass/8 assertions。固定基线丢失执行异常退出码，临时修改前的延期返回1及异常返回1均已复现；目标局部验收0、正式未履约1、异常2。旧图样例原工作区多选两个无关测试，改用静态清单后仅选两项；真实选择器1 pass，见同一记录。
- `adapter-probe.json` 的首次lint测试通过；`contract-probe.json` 中真实候选staged与脏工作区区分、Gitlink与有位置parser均通过。`effect-probe.ts` 对比7种表达式的实际Effect运行结果和syntax判定，两个等价if失败均不报、纯throw不报、ignore与flip的成功命中、die和最终失败不报。该对照只在隔离目录保留。
- 原始基线对照继续采用上表命令与固定基线对象；只为相对固定基线确有问题的行为保留新回归。只对中间方案失败的候选加载、双失败分支、原始runTui键名等在外部核验，删掉重复启动服务的一组仓库测试，保留真实renderer计时与固定基线原用例。
- 审计原始记录与工程实施证据分开登记，前次已交付的结论不放行当前版本。
### 后续实施必须执行
| Command | Cwd | Required evidence |
| --- | --- | --- |
| `bun run test --test-name-pattern '<当片行为>'` | script/guard | 每片red/green，保留完整断言 |
| `bun run test` | script/guard | 最终提交前七文件完整回归，保留30秒预算，不提高；实施中不反复跑全量 |
| `bun typecheck` | script/guard | 工程TS类型检查 |
| `bun run lint -- --files <实际候选路径> --json <temp>/rules.json` | repo | 真实提交scope进入同一check；本次包含lint配置/manifest，所以lint通道必须原根全域重放，测试/工程/sdks/已初始化子库均保留 |
| `bun script/guard/check.ts . --inventory --json <temp>/inventory.json` | repo | 未来候选规则全存量盘点，按已定义边界抽查；inventory不是发布成功 |
| `bun script/guard/check.ts . --staged --message <temp-message>` | 隔离Git fixture | index与dirty双向对照；config-only双配置由gate.ts commit或真实commit-msg验收 |
| 正常 `git commit --only ...` 经过commit-msg | 隔离Git fixture；最终实施才用真实仓库 | 违规拒绝、合法通过；不跳hook |
| `bun script/guard/gate.ts stop --files <fixture-source>` | 隔离fixture | 违规和测试失败1、检查器异常2，正常延期及静态清洁0 |
| `bun script/guard/gate.ts suites --since <base>` | 隔离fixture/CI | 计划选区、full、coverage与HTTP模式 |
| `bun script/guard/gate.ts push --sha <sha> --since <base>` | 隔离fixture | 无本地绿cache；关闭执行不冒充履约；远端绿仍按原合同 |
| 既有workflow测试真实bash | script/guard | PR/preflight/push的policy、aggregate与cleanup |
| 可信基准CLI及merge CLI、真实runTui；既有judge退化用例 | 隔离fixture/script/guard | 必测项缺失失败、完整结果及真实完成帧；统计方法、轮数和原有追加采样不变 |
| Prettier检查本任务文件，`git diff --check` | repo | 标准120列、无人工折行/空白噪音 |
本地核验原插件Hook消费、Gate、真实Git与Preflight workflow脚本；不新增宿主结束否决。审计通过后将计划与实现合为一个提交，按最新要求验证远端 Preflight。
- 隔离probe11.ts 验证表达式和块级suspend→die→flip，原先后者误报，传递通道后12组对照全部通过（r11-cases.json）。实际workflow shell的Linux及非Linux分派、候选配置和失败传播通过，36断言（r11-workflow.json）。
- D:/Temp/opencode/guard-r9/actual-red.json：缺依赖启动两个入口均exit1且只有stderr；succeed→andThen(fail)→flip实际成功却漏报。start.ts真实Bun Shell驱动插件两回调：无整改消息，仅两个用户通知。effect-probe.ts真实运行十组与检查器一致，含连续flip及die。记录 r10-cases.json 和 r10-verified.json。
- dispatch-red.json：两项直读输入漏触发，静态计划含7个Guard测试，rules同时执行，原命令附加可信preload后定向用例通过；实际guardPlan修正后两项true、普通夹具false。候选workflow实际shell 1 pass/33 assertions，见r10-workflow.json。最终再跑带preload的包内完整回归、配置单改真实Gate、插件与候选入口及正常hook。
- `D:/Temp/opencode/guard-r9/probe12.ts`：同一回调可能fail或die，经flip后原分析漏报；改后15组运行时对照一致，含gen缺陷传播，两个既有行为用例通过，原始结果r12-confirmed.json。
## 19. Diff Budget
累计从固定基线git diff --numstat：工程18个以内（含插件、workflow、配置及新增文件），测试12个以内，分别新增减删除≤800、分别新增加删除≤1500；计划25/30，README及过程文档单列。不计无关暂存。不靠折行制造通过。
## 20. Real Risks and Open Decisions
正式全域lint成本及历史外部依赖复用见第18节；远端未授权，不冒认通过。无待决范围。Follow-up：产品整改、Agent完成前hook、Windows扩展、分支保护、Nightly历史、统计方法调整保持排除；不推演反射和未知外部函数，不增加兼容或调度系统。
## 21. Audit Contract
完整审计沿用原18项、追加职责及各版本差分。历史8/3已交付；用户更新后的审计限6/3，累计次数见§22、§26的逐次原始记录。批准只覆盖当前准确版本。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior finding resolution | Concepts added/removed |
| --- | --- | --- | --- |
| R1 | 全部 | 初稿，以当前固定HEAD及隔离实验重建 | 不新增状态机；一个lint执行适配器 |
| R2 | 9、10.1/10.2/10.6、13、16、18、20、22 | B-01：lint保留原根文件域而非八包src；新增测试/工程验收，原生工具忽略非lint文件。B-02：纳入已观察日志Effect构造与最终失败配对 | 无新增文件、配置模式或状态；仍一个lint适配器；保留测试调度八包边界 |
| R3 | 1、2、7、15、18–24 | 用户更新终态与文件/行数预算；完整R2行为设计保留，源码15、测试7、配置4，整体代码净增上限800 | 无新增行为、依赖或状态；增加实施及单commit验收义务 |
| R4 | 9、10.1/10.11、13–16、18–19、22 | B-03：全部非测试工程文件计入16上限，lint内聚check、identity原API复用、collector留driver且runTui真实集成验收。N-01：同步收敛逐文件估算 | 删除lint新模块及两个额外文件修改；无新增状态、flags、业务依赖或备用实现 |
| R5 | 1、10.10、18、22 | 用户要求只做原文、基线不新增红测、中间精准测试。保留完整原功能；完整回归留到提交前；撤回无关依赖预热测试及额外report取值/硬件约束 | 不增加全套A/A任务或产品修复；沿原完整性校验、真实TUI及既有统计用例验收 |
| R6 | 1、6、8、10.1/10.2、11–16、18–20、23 | 用户确认生产/测试独立各800；实际原生域补齐parser、已初始化Gitlink和真实安装目标的语义；逐文件转换；保留其余完整18项 | 同一check/原生lint/物理树；不加新模块、工作区私有index、依赖安装、源码域排除或备用执行 |
| R7 | 1、10.1/10.9–10.11、20、22、23及对应测试 | 恢复B-04基线预热测试；按用户18项原文撤回轮数/pairs/数值范围及未知/重复项新增校验、帧错误状态/缺失模拟、无消费方归档和其他矩阵环境改动 | 已获用户追加1轮授权；保留完整18项、原自动重跑及既有正常行为，等待第7轮审计 |
| R8 | 2、10、14、18、25 | 原生后端漂移隔离；B-05同轮补齐原始退出记录 | 不升级依赖；原生类型子进程固定一个Go worker |
| R9 | 1–2、6–16、18–22、26 | 已交付R8无遗留阻塞；用户追加本地责任和累计上限，撤回34d3ff3c22到工作区并核对9项原有暂存 | 插件消费原退出码、Gate定义本地阶段、拆出唯一lint.ts、静态清单复用、收敛能力计数和明确Effect出口；去掉仅中间方案需要的回归断言 |
| R10 | 1、3–21 | B-06启动异常归属、07连续管道、08直读输入、09同平台去重；N-03验收入口、04分母 | 只收敛现有职责，预算18/12，各800净增、1500总改；授权复核ses_d964ce917ffe2zOSB2SvX4xmi0 |
| R11 | 10、18、22 | B-10 块级返回保留通道；B-11 将去重放回rules，保留原门禁步骤及重跑；N-05重复标题删除 | 无新增文件或新职责；委托裁定同一任务必要复审，第3/6轮，历史累计11轮 |
| R12 | 10、18、21、22 | B-12 在同一扫描中合并可达出口，生成器不再提前布尔化；N-06 轮次统一按审计记录 | 只替换原分析，不增加语法域、配置或文件 |

| Round | Revision | Full scope | Blocking | Non-blocking | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01、B-02 | 无 | BLOCK | ses_d9bd94d6effeTjgm8p0NfpIwQv |
| 2 | R2 | yes | 无 | 无 | APPROVE | ses_d9bd94d6effeTjgm8p0NfpIwQv |
| 3 | R3 | yes | B-03 | N-01 | BLOCK | ses_d9adfebdaffeKPM2L4dLdKg9H3 |
| 4 | R4 | yes | 无 | 无 | APPROVE | ses_d9adfebdaffeKPM2L4dLdKg9H3 |
| 5 | R5 | yes | 无 | N-02，记录已修正 | APPROVE | ses_d9a92137fffeiG4BIf3gkjwaVO |
| 6 | R6 | yes | B-04 | 无新增 | BLOCK，轮次已用尽 | ses_d99e98c00ffe21JY9Tmj2W4c6O |
| 7 | R7 | yes，用户授权追加 | 无 | 无新增；B-04已解决 | APPROVE | ses_d99e98c00ffe21JY9Tmj2W4c6O |
| 8 | R8 | yes，用户授权追加 | B-05同轮解决 | 轮次记录 | APPROVE | ses_d98cf4e63ffefDq9g8ALDQbkXI |

### Round 1 Verbatim Verdict

## Blocking findings

### B-01 根 lint 接入方案缩小了既有检查范围

- **Violated invariant:** 第2、3项要求把根 lint 接入正式门禁并执行保留的规则；接入过程应保留原入口的文件覆盖范围。
- **Evidence class:** reachable
- **Producer and execution path:** 仓库源码或测试变更 → 根 `bun run lint` → 原来的无路径限制 `oxlint`。方案将入口替换为 `check.ts`，随后用 `RUNTIME_SOURCE` 和 `isSrcFile` 筛选 lint 输入，主线包测试、Guard 自身及其他原本受检的文件因此不再进入 Oxlint。
- **Source evidence:** `package.json:16` 的入口是裸 `oxlint`；`.oxlintrc.json:50` 没有排除测试或 Guard；`script/guard/affected-rules.ts:5–11` 将 `RUNTIME_SOURCE` 限于八个包的 `src/`；`script/guard/lib.ts:227–230` 明确把测试文件排除在 `isSrcFile` 外。仓库实际存在这些测试输入，例如 `packages/core/test/util-token.test.ts:1–7`。
- **Canonical-plan evidence:** §10.1，`docs/plans/guard-strict-checks.md:201–207`，规定替换根入口，并让 lint 范围复用上述两个筛选条件；§16 没有保护原 lint 文件域的测试。
- **Responsibility owner:** lint 适配器及 `check.ts` 的 lint 目标文件选择。
- **Concrete behavioral consequence:** 即使在主线包测试文件中新增启用规则的违规，新的根 lint 和正式门禁也不会执行对应 lint 检查。八包测试调度边界被错误地复用为根 lint 的覆盖边界。
- **Pre-R1 baseline behavior on the same path:** 根 Oxlint 会检查这些未被忽略的文件并产生诊断；方案会直接省略它们。原要求没有授权这一范围回退。
- **Minimal correction direction:** 在同一个 lint 适配与差分入口中保留根 lint 既有文件域，将 lint 目标选择与八包测试调度、生产语义分析范围分开，并补充测试文件和工程文件的新增违规验收。

### B-02 Effect 成功通道清单遗漏仓库现有的日志后替代成功表达式

- **Violated invariant:** 第8项及 I06 要求识别仓库实际使用的成功构造器，并按管道最终通道判断恢复结果。
- **Evidence class:** reachable
- **Producer and execution path:** `Effect.catch` 的恢复函数 → `Effect.logWarning(...).pipe(Effect.as(undefined))` → `syntax.returnsSuccess(..., true)` → fallback Finding → 差分及退出码。这个恢复函数执行日志后，以 `undefined` 成功完成。
- **Source evidence:** 仓库现有实例在 `packages/core/src/filesystem/search.ts:144–155`。锁定依赖将 `logWarning` 声明为 `Effect<void>`，见 `node_modules/effect/src/Effect.ts:22264`；其实现最终返回成功的 `void_`，见 `node_modules/effect/src/internal/effect.ts:6101–6120`。当前分析器在 `script/guard/syntax.ts:277–285` 只识别部分成功构造和 pipe 初值，恢复调用入口位于 `script/guard/syntax.ts:352–359`。
- **Canonical-plan evidence:** §10.6，`docs/plans/guard-strict-checks.md:260–262` 的成功构造清单没有日志 Effect，同时规定 `as` 仅保留前段成功通道；§16 第6片只覆盖 sync、gen 和终失败 pipe。
- **Responsibility owner:** `syntax.ts` 现有 Effect 来源解析与最终成功通道分析。
- **Concrete behavioral consequence:** 按方案列出的判据，上述已观察到的恢复表达式仍会从未知初值开始，经过 `as(undefined)` 后继续判为不成功；新增同类恢复因此继续漏报。第8项要求修复的检测缺口仍然存在。
- **Pre-R1 baseline behavior on the same path:** 当前分析器同样漏报。该缺口直接属于第8项的明确修复范围，因此属于阻塞项。
- **Minimal correction direction:** 根据锁定 Effect 实现补齐已有成功表达式的判定，并增加“日志后替代成功命中、随后明确失败不命中”的 baseline-red 配对测试，保持产品日志代码原样。

## Non-blocking findings

无额外记录性问题。

## Follow-up

以下边界继续保持原状，不纳入本次修正：

- Agent 完成前否决与宿主调用链调整，对应已排除的第14/15项；当前插件在 idle 后报告 Gate 失败，见 `.opencode/plugins/guard.ts:73–106`。
- 存量产品防御逻辑、生产循环和生命周期整改。
- Nightly 结果状态、Windows Preflight 扩展及分支保护。

## Rejected speculation

- 不要求通用 Effect 解释器、任意动态代码推断或历史依赖环境重建。
- 不要求新增缓存身份、结果协议、任务登记或调度系统。
- 保留现有 Preflight 自动重跑和基准追加采样；本轮没有据此提出阻塞。
- 本轮依据源码、测试和只读 Git 检查形成结论；计划登记的临时实验未在本轮独立复跑，也未作为独立观察结果引用。

## Requirement and traceability coverage

已审阅 R1 全文及全部保留编号的直接行为路径。

| 要求 | 方案路径及审计结果 |
|---|---|
| 1 | level 硬化并保留发生差分，原 await 判据保持；映射完整。 |
| 2、3 | 可信配置、候选配置、双快照及 warning 拒绝均有设计；文件覆盖存在 **B-01**。 |
| 4 | 能力归入现有绑定解析、模块状态归 AST；设计方向与现有 owner 一致。 |
| 5 | 原位逐函数比较与完整搬移一对一消费，能修复当前跨文件求和问题。 |
| 6、7、9 | 解构来源、模式副作用和快照声明根分别落在现有 semantic/TS host；正负例有映射。 |
| 8 | 导入 handler 与最终 pipe 通道有设计；实际成功表达式覆盖存在 **B-02**。 |
| 16 | 删除 local stamp，使用已有计划、deferred/waiting 和退出码处理未履约。 |
| 18 | 保留 static full，补当前测试库存及失效记录；null、失败重选和 realpath 合同得到保留。 |
| 19 | 复用 `guardPlan`，删除 llm 重复软任务；没有新增任务系统。 |
| 20、21 | 三入口使用 policy sampler/预算/汇总器，触发输入补齐，删除采样后清绿。 |
| 22 | 在现有 `benchError/merge` 加强必测内容检查，保留合法崩溃的失败结论。 |
| 23 | FRAME 后读取该帧工作统计的设计与已读 renderer 时序一致；仍需实施阶段真实验证。 |
| 25 | cleanup 吞错删除位于现有 workflow owner，日志和可选输入保持。 |
| 26 | hook、Gate、Preflight 和既有 Agent 报告链均有验收安排；实施阶段仍须提供真实入口证据。 |

反向检查中，新增 lint 适配器、临时依赖投影、函数目录和帧收集器都有对应要求及既有接口缺口；未发现需要新增状态机或备用执行路径的理由。

## Primary-path and fallback verdict

同 policy 双快照差分、公共计划和可信基准链可以构成单一权威路径。删除绿色缓存、未履约放行和采样后清绿的方向符合要求。

当前路径仍受 **B-01、B-02** 阻塞。两项都可以在既有文件选择和 Effect 分析 owner 内直接修正，无需增加入口、状态或 fallback。

方案阶段的代码质量方向符合复用现有 resolver、计划和校验函数的要求；实际代码质量及测试通过情况留待实现审计判定。

## Release verdict

**BLOCK — `docs/plans/guard-strict-checks.md`，R1。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

修订需处理 B-01、B-02，递增 revision、记录 Revision Delta，并重新进行全范围方案审计。当前 R1 不获实施批准。

### Round 2 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。

## Follow-up

继续保留原范围边界：生产防御逻辑清理、Agent 完成前宿主拦截、Nightly 结果状态、Windows Preflight 扩展及远端分支保护均留在本轮之外。既有自动重跑和基准追加采样保持原合同。

## Rejected speculation

- 不要求通用 Effect 解释器、任意动态代码推断或历史依赖环境重建。
- 不要求增加任务登记、执行状态机、结果协议或替代缓存。
- 不以尚未编写的实现可能出错为由要求额外设计；实施阶段按既定行为测试和硬门禁验收。

## Requirement and traceability coverage

本轮审阅了 **R2 全文、原始18项保留要求及完整受影响路径**，并按 Re-audit Rounds 规则核对 Revision Delta。只读 Git 检查确认，相关实现相对固定基线仍只有此前已声明的无关 `lib.ts/config.json` 变化。

上轮阻塞的处理结果：

| Finding | 独立核对结果 |
|---|---|
| **B-01 已解决** | §10.1 明确保留根 Oxlint 原有文件域，取消 `RUNTIME_SOURCE/isSrcFile` 对 lint 的筛选；覆盖测试、工程和 sdks，并规定空输入不能误触发无参数全仓扫描。见 `docs/plans/guard-strict-checks.md:207–211`。对应验收已加入 §16、§18，见同文件 `:449`、`:496`。 |
| **B-02 已解决** | §10.6 纳入锁定 Effect 的日志成功构造，并明确日志后 `as(undefined)` 成功、随后 `andThen(fail)` 失败的配对判定。见同文件 `:264–268`。这与此前直接读取的 `packages/core/src/filesystem/search.ts:144–155` 及锁定 Effect 实现一致；对应 baseline-red 测试已加入同文件 `:446`。 |

完整覆盖结论：

| 要求 | Owner、路径及验证映射 |
|---|---|
| 1 | 保留 await 判据，仅硬化等级；新增、存量、复制及合法控制均有验收。 |
| 2、3 | 同一 check 入口、可信配置、候选配置、正确双快照、完整 lint 文件域及执行异常处理均已映射。 |
| 4 | 复用 syntax 绑定解析识别能力，AST 判断模块状态；保留来源等价和同名负例。 |
| 5 | 原位逐函数比较，完整搬移一对一消费额度；复制及覆盖不继承。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效及快照 `.d.ts` 根均落在现有 semantic/TS host。 |
| 8 | 导入 handler、成功构造和最终管道通道有明确判据，保留合法失败传播。 |
| 16 | 删除 local stamp；计划内未执行义务沿现有退出码阻断。 |
| 18 | static full 不降级；补当前测试库存，保留 null、失败重选和真实路径行为。 |
| 19 | 继续复用公共计划，删除 llm 重复软任务，测试调度范围保持。 |
| 20、21 | 三入口统一 policy 基准链，补触发输入，删除采样后清绿。 |
| 22 | 在现有校验函数检查必测内容，保留合法崩溃的失败结论。 |
| 23 | 采集完成 FRAME 对应的工作统计，保留真实 renderer 验证。 |
| 25 | 仅删除 cleanup 的直接吞错，日志及可选输入合同保持。 |
| 26 | 真实 hook、Gate、Preflight 和既有 Agent 报告链均有实施阶段验收安排。 |

新增 lint 适配器、临时依赖投影、函数目录和帧收集器均有需求及现有接口缺口支撑。R2 的修订没有增加文件、状态或备用执行机制；恢复根 lint 文件域及补齐现有成功表达式是解决两项阻塞的直接路径。

本轮依据直接读取的源码、测试、计划及只读 Git 检查形成结论；计划登记的隔离实验没有在本轮独立复跑。

## Primary-path and fallback verdict

**通过方案阶段审查。**

同 policy 双快照差分、公共测试计划和可信基准链各自保持一个权威路径。空 lint 输入属于明确的非适用输入处理；工具错误仍失败。删除绿色缓存、未履约放行及采样后清绿，没有引入替代成功路径。

## Code quality verdict

方案继续复用既有 resolver、快照、计划、校验函数和退出码，新增模块及辅助逻辑的职责有明确依据。R2 没有通过扩大产品职责或增加状态管理解决问题。

实际代码质量、red/green、完整自测、类型检查、lint 和真实入口结果仍由实施阶段及独立实现审计验收。

## Release verdict

**APPROVE — `docs/plans/guard-strict-checks.md`，R2。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

批准仅适用于本次审阅的 R2 方案。本轮终态保持 **verified-plan only**；实施、提交及远端执行仍须后续授权。

### Round 3 Verbatim Verdict

## Blocking findings

### B-03 R3 将生产文件上限缩窄为源码计数，既定清单实际包含19个非测试工程文件

- **Violated invariant:** 用户新增要求规定“生产文件的修改数量不超过16个，测试文件的修改数量不超过12个”。该要求没有豁免配置、manifest 或 workflow。
- **Evidence class:** contracted
- **Producer and execution path:** §15实施清单 → 修改15个工程实现文件及4个配置/执行文件 → 真实 lint、hook、CI 和基准入口。第一处分歧在清单汇总：方案将用户的“生产文件”改写为“生产源码”，把另外4个实际参与执行的文件单独计数。
- **Source evidence:** `package.json:16` 定义根 lint 入口；`.oxlintrc.json:3–10` 配置实际执行的类型分析和规则等级；`.github/workflows/guard.yml:124–164`、`:195–243` 执行可信检查、候选自测和基准汇总；`.github/workflows/test.yml:532–578` 定义本次要删除的重复测试任务及条件。这4个文件都直接实现本任务行为。
- **Canonical-plan evidence:** `docs/plans/guard-strict-checks.md:412–430` 列出19个非测试工程文件；`:441` 将其拆为“生产源码15个、配置/manifest/workflow共4个”，据此宣称符合16个文件限制；§19同样只约束“生产源码”，见`:521–525`。用户原文位于`:69–75`。
- **Responsibility owner:** canonical plan 的文件级实施范围及预算。
- **Concrete behavioral consequence:** 按当前完整清单实施，会修改19个非测试工程文件，超过用户限定的16个；当前计数方式会让超额交付仍被记录为符合预算。
- **Pre-R1 baseline behavior on the same path:** 固定基线尚无本任务修改；R2已经计划这些路径，R3接入新增硬限制时仍保留全部路径，并通过缩窄计数口径宣称满足限制。
- **Round basis (later rounds):** introduced by delta — R3新增预算合同及其不一致的执行口径。
- **Minimal correction direction:** 将直接实现 Guard/Gate 行为的配置、manifest 和 workflow 一并计入16个文件上限，在既有 owner 内精简文件铺开，同时保留全部18项要求及原有模块职责。

## Non-blocking findings

### N-01 文件级行数估算与800行目标尚未收敛

按§15逐项相加，非测试工程文件预计净增 **406–801行**，测试预计净增 **405–620行**，整体预计净增 **811–1421行**；§19则规定生产及整体代码净增均不超过800行。

这是计划估算的一致性问题。当前尚无实现 diff，不能据此断言最终代码必然超限；后续修订应使估算与硬上限一致，实施审计再按实际 diff 验收。参见 `docs/plans/guard-strict-checks.md:412–437`、`:525–530`。

## Follow-up

以下事项继续保持既定范围：

- 产品防御逻辑、生产循环和资源生命周期整改。
- Agent完成前宿主拦截及V2覆盖。
- Nightly结果分类、Windows Preflight扩展及分支保护。
- 既有Preflight自动重跑和基准追加采样保持原合同。

## Rejected speculation

- 不因实现尚未编写，就推定快照投影、函数匹配或帧收集器必然出错。
- 不要求通用Effect解释器、任意动态代码推断或历史依赖环境重建。
- 不要求新增任务登记、状态机、结果协议、替代缓存或恶意候选代码沙箱。
- 本轮依据直接读取的计划、源码、测试及只读Git检查形成结论；计划登记的隔离实验未在本轮独立复跑。

## Requirement and traceability coverage

已审阅 **R3全文、原始18项要求、全部计划修改区域及直接受影响调用链**，并按 Re-audit Rounds 规则核对修订记录。

此前两项阻塞继续保持已解决：

- **B-01：** §10.1保留根Oxlint原有文件域，覆盖测试、工程代码及sdks，并处理空输入与配置变更重放。
- **B-02：** §10.6补入日志Effect成功构造及最终失败配对；与 `packages/core/src/filesystem/search.ts:144–155` 和锁定Effect实现一致。

| 要求 | 本轮覆盖结论 |
|---|---|
| 1 | await判据保持，仅升级等级；新增、存量及复制均有验证映射。 |
| 2、3 | 同一check入口、可信与候选配置、双快照、完整lint文件域和执行异常均已映射。 |
| 4 | 能力归入现有绑定解析，模块状态归AST；包含来源等价与同名负例。 |
| 5 | 原位逐函数比较、完整搬移一对一消费，保留复制及覆盖不继承。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效及快照声明根落在现有semantic/TS host。 |
| 8 | 导入handler、实际成功构造和最终管道通道有判据，保留失败传播。 |
| 16 | 删除绿色stamp，使用既有计划、deferred/waiting及退出码拒绝未履约。 |
| 18 | static full不降级，补当前测试库存及失效记录，保留null和realpath合同。 |
| 19 | 复用公共计划，删除llm重复软任务，保留既有调度范围。 |
| 20、21 | 三入口统一policy基准链，补配置/依赖触发，删除采样后清绿。 |
| 22 | 在现有校验函数检查必测内容，保留合法崩溃的失败结论。 |
| 23 | 完成FRAME后读取对应工作统计，与已安装renderer的事件及统计写入顺序一致。 |
| 25 | 仅删除cleanup直接吞错，保留日志和可选输入合同。 |
| 26 | 真实hook、Gate、Preflight及既有Agent报告链均有验收安排，终态包含实现审计和正常hook提交。 |
| R3新增预算 | **B-03阻塞**；行数估算另有N-01记录性问题。 |

反向检查中，lint适配器、临时依赖投影、函数目录和帧收集器均有明确需求及现有接口缺口支撑。R3未增加新的运行时行为概念；其新增问题集中在文件预算的执行口径。

## Primary-path and fallback verdict

同policy双快照差分、公共测试计划和可信基准链各自保持一个权威路径。删除绿色缓存、未履约放行和采样后清绿符合原要求；既有可选覆盖率输入及自动重跑保留明确合同。

本轮未发现新增备用成功路径。文件范围仍须按 **B-03** 收敛。

## Code quality verdict

方案继续复用既有resolver、快照、计划、校验函数和退出码，职责方向合理。精简应优先减少跨文件铺开和重复实现，保留清晰的现有owner。

实际代码质量、red/green、完整自测、类型检查、lint、真实入口结果及实际行数，仍由实施阶段和独立实现审计验收。

## Release verdict

**BLOCK — `docs/plans/guard-strict-checks.md`，R3。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

修订需解决 **B-03**，同步校准预算估算，递增revision并重新进行全范围方案审计。当前R3不获实施批准。

### Round 4 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。上轮 **B-03、N-01均已解决**：

| 项目 | 本轮独立核对结果 |
|---|---|
| B-03 文件数量 | §15现有清单包含 **16个非测试工程文件、7个测试文件**，配置、manifest和workflow全部计入。通过取消新增lint模块、复用identity现有API、将帧收集器保留在driver模板，实际减少了3个修改路径。 |
| N-01 行数估算 | 逐项重算：非测试工程文件预计净增 **255–450行**，测试预计净增 **225–310行**，整体 **480–760行**，估算上沿符合800行限制。实际净增仍须按实现diff验收。 |

依据：`docs/plans/guard-strict-checks.md:412–438`、`:519–528`。

## Follow-up

继续保留原范围边界：

- 产品防御逻辑、生产循环及资源生命周期整改。
- Agent完成前宿主拦截及V2覆盖。
- Nightly结果分类、Windows Preflight扩展及分支保护。

既有Preflight自动重跑和基准追加采样保持原合同。

## Rejected speculation

- 不因估算收紧，就推定尚未编写的实现必然超限或遗漏行为。
- 不要求为测试导出私有帧收集器、增加生产开关或新增辅助模块。
- 不要求通用Effect解释器、历史依赖环境重建、状态机、结果协议或替代缓存。
- 本轮复用了前轮直接读取且经Git状态确认未变的源码证据；R4新增runTui实验脚本已直接读取，登记的执行结果未在本轮独立复跑。

## Requirement and traceability coverage

本轮审阅了 **R4全文、原始18项要求、全部计划修改区域及直接受影响调用链**，并核对了Revision Delta。

| 要求 | 覆盖结论 |
|---|---|
| 1 | 保留await判据，升级等级；新增、存量、复制及合法控制均有验证映射。 |
| 2、3 | 同一check入口、可信与候选配置、双快照、根lint完整文件域及执行错误处理保持完整。 |
| 4 | 能力继续归入现有绑定解析，模块状态归AST；来源等价与同名负例保留。 |
| 5 | 原位逐函数比较和完整搬移一对一消费保持；现有identity API能提供所需身份与token，无须修改该文件。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效及快照声明根继续由semantic/TS host负责。 |
| 8 | 导入handler、实际成功构造及最终管道通道判定保持，合法失败传播继续受保护。 |
| 16 | 删除绿色stamp，使用现有计划、deferred/waiting及退出码拒绝未履约。 |
| 18 | static full不降级，补当前测试库存及失效记录，保留null和realpath合同。 |
| 19 | 复用公共计划，删除llm重复软任务，保留既有调度范围。 |
| 20、21 | 三入口统一policy基准链，补配置/依赖触发，删除采样后清绿。 |
| 22 | 在现有校验函数检查必测内容，保留合法崩溃的失败结论。 |
| 23 | 收集器保留在真实driver模板，scroll/stream共用；通过现有runTui执行完整链路，FRAME后读取对应工作统计的判据保持。 |
| 25 | 仅删除cleanup直接吞错，日志和可选输入合同保持。 |
| 26 | 真实hook、Gate、Preflight及既有Agent报告链均有验收安排，终态包含独立实现审计和正常hook提交。 |
| 新增预算 | 16个非测试文件、7个测试文件，整体预计净增上沿760行，符合当前计划阶段限制。 |

R4的收敛落在既有owner内：lint适配内聚于check，token身份复用原API，帧收集器保留在已有driver。相关设计及正反例仍完整，见 `docs/plans/guard-strict-checks.md:196–225`、`:254–258`、`:328–334`、`:446–462`。

## Primary-path and fallback verdict

**通过方案阶段审查。**

同policy双快照差分、公共测试计划和可信基准链各自保持一个权威路径。R4减少文件和辅助接口，没有新增备用成功路径；绿色缓存、未履约放行及采样后清绿仍按计划删除。

此前B-01、B-02的修复设计保持完整。

## Code quality verdict

R4通过复用既有接口和保留局部实现收敛范围，符合精准替换、减少重复及保持职责边界的要求。新增测试仍使用真实CLI、workflow shell和runTui执行链。

实际代码质量、red/green、完整自测、类型检查、lint、真实入口结果及实际文件/行数，留待实施阶段和独立实现审计验收。

## Release verdict

**APPROVE — `docs/plans/guard-strict-checks.md`，R4。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

批准仅适用于本次审阅的R4方案。记录本轮完整清洁verdict并完成审批字段转换后，可按R4实施；全部验证及独立实现审计通过后，形成一个经过正常hook的完整commit。

### Round 5 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-02 仓库现状描述仍停留在实施前

`docs/plans/guard-strict-checks.md:103` 仍写“当前Guard源码与该提交相同，只有已有暂存lib补丁不同”。本轮只读 Git 检查确认，工作区已经包含本任务的实现修改。

建议将该句限定为“R1研究时的状态”。固定基线、完整设计及验收范围仍然清楚，这属于记录修正，不阻塞方案批准。

## Follow-up

继续保持原范围：

- 产品防御逻辑、生产循环和资源生命周期整改。
- Agent完成前宿主拦截及V2覆盖。
- Nightly结果分类、Windows平台扩展及远端分支保护。
- 长期统计误报率与多重比较校正。

既有Preflight自动重跑、基准追加采样和平台选择保持原合同。

## Rejected speculation

- 不要求增加整套A/A实验、runner硬件一致性检查或额外结果协议。
- 不要求通用Effect解释器、任意动态代码推断或历史依赖环境重建。
- 不因800行预算接近上限，就推定最终交付必然超限。
- 本轮未复跑计划登记的实验和测试；其执行结果未作为本轮独立观察结果引用。

## Requirement and traceability coverage

本轮为累计**第5轮方案审计**，覆盖R5全文、原始18项要求、全部计划修改区域及直接受影响调用链，并核对Revision Delta。

| 要求 | 独立核对结果 |
|---|---|
| 1 | 保留原await判据，仅升级等级；存量、新增和复制均有差分验收。 |
| 2、3 | 同一check入口、可信与候选配置、完整根lint文件域、双快照及执行异常处理均有明确路径，见方案`:217–250`。 |
| 4 | 能力识别归入现有绑定解析，模块状态归AST；来源等价、遮蔽和普通同名方法均有正负例。 |
| 5 | 原位逐函数比较，完整搬移一对一消费；复制和目的地原有函数不借用额度，见方案`:262–268`。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效和快照声明根分别落在现有semantic/TS host。 |
| 8 | 保留导入handler、实际成功构造及最终管道通道分析；日志后成功与随后失败的配对仍完整。 |
| 16 | 删除绿色stamp，沿现有计划、deferred/waiting和退出码拒绝未履约，见方案`:290–301`。 |
| 18 | static full不降级；补当前测试库存及失效记录，保留null、失败重选、realpath和有效覆盖率裁剪。 |
| 19 | 继续复用公共计划，仅删除llm重复软任务；八主线与两契约范围保持。 |
| 20、21 | 三入口统一policy采样器、预算和汇总器；补运行时输入触发，删除采样后强制清绿。 |
| 22、23 | 在现有校验函数检查完整性；帧工作统计的读取时序与锁定renderer一致，见`node_modules/@opentui/core/index-b5dpwnes.js:10007–10015`。 |
| 25 | cleanup直接吞错删除；日志及可选输入合同保持。 |
| 26 | 真实hook、Gate、Preflight及既有Agent报告链均有验收安排，见方案`:505–523`。 |
| 最新追加要求 | 中间精准测试、完整回归集中到提交前；撤回无关验证扩张，产品实现及其他已有改动保持，见方案`:68–76`、`:583`。 |

此前 **B-01、B-02、B-03** 的修复设计均得到保留。R5没有为解决非严格类问题新增状态、文件或替代执行机制；撤回无关验证扩张仍满足原要求。

文件预算已独立重算：计划包含**16个非测试工程文件、7个测试文件**。当前任务相关diff净增为工程代码354行、测试439行，合计**793行**；无关的`lib.ts/config.json`修改单列。最终预算仍须按交付diff验收。

## Primary-path and fallback verdict

**通过方案阶段审查。**

同policy双快照差分、公共测试计划和可信基准链各自保留一个权威路径。新增lint适配、临时依赖投影、函数目录及帧收集器都有明确要求和既有接口缺口支撑。

绿色缓存、未履约放行及采样后清绿按计划删除。可选覆盖率输入、既有自动重跑及历史发布路径保留明确合同；新增备用成功路径为零。

## Code quality verdict

R5继续复用现有resolver、快照、计划、校验函数和退出码，文件铺开及职责边界符合精准修改要求。只读diff确认，Preflight重跑、Nightly、插件完成逻辑、统计方法和预算文件保持原样。

实际代码质量、red/green、完整回归、类型检查、lint和真实入口结果，由后续独立实现审计验收。

## Release verdict

**APPROVE — `docs/plans/guard-strict-checks.md`，R5。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

批准仅适用于本次审阅的R5方案。记录本轮完整verdict并完成审批字段转换后，可按R5继续实施；全部验证及独立实现审计通过后，形成一个经过正常hook的完整commit。推送与远端dispatch继续需要单独授权。

### Round 6 Verbatim Verdict

## Blocking findings

### B-04 将固定基线已有的预热回归测试误作新增内容删除

- **Violated invariant:** 用户要求撤回原文范围之外的改动；仓库政策同时禁止削弱已有测试保障。对应 I15。
- **Evidence class:** observed
- **Producer and execution path:** 基准入口为 `compactWarm` 设置 `target.warm` → `runOnce` 等待预热完成 → 读取 CPU 起点 → 执行场景。固定基线已有测试专门验证这个顺序；当前方案将“依赖预热测试”列为撤回内容，工作区也已删除该测试。
- **Source evidence:** 固定基线 `4ea9d335e8:script/guard/test/benchmark.test.ts:388–409` 包含 `dependency warmup completes before scenario CPU sampling`，断言场景看到预热结果 `1000`，CPU 只计场景增量 `10`。`git blame` 确认它来自已提交的 `d906df6dd19`。实际生产路径位于 `script/guard/bench/opencode.ts:434–438`、`script/guard/bench/harness.ts:201–205`。当前 diff 删除该测试，并在 `script/guard/test/benchmark.test.ts:463` 开始放入 TUI 测试。
- **Canonical-plan evidence:** §1 执行约束，`docs/plans/guard-strict-checks.md:76`；§22 R5 Delta，同文件 `:610`；§23，同文件 `:1050`，均将依赖预热测试归为已撤回内容。固定基线定义位于 `:17`。
- **Responsibility owner:** canonical plan 的保留／撤回范围，以及 `benchmark.test.ts` 的既有测量回归保障。
- **Concrete behavioral consequence:** 交付会包含一项原文未要求的既有测试删除，并丢失对“预热完成后才开始 CPU 计量”的直接验证。新增 TUI 测试检查帧统计，未替代这项预热顺序和 CPU 差值断言。
- **Pre-R1 baseline behavior on the same path:** 该测试已经存在，使用真实 `runOnce` 验证预热完成及 CPU 计量边界；它属于本轮应保留的基线。
- **Round basis (later rounds):** strict class — 违反“原文之外的改动撤回”的明确范围合同，并削弱固定基线已有测试保障。
- **Minimal correction direction:** 保留固定基线的预热测试，仅撤回本任务实际新增且无需求依据的验证扩张，修正计划中对此测试的撤回记录。

## Non-blocking findings

无新增记录性问题。此前 N-02 已修正为“R1研究时”的状态描述。

## Follow-up

继续保持既定边界：

- 产品防御逻辑、生产循环及资源生命周期整改。
- Agent 完成前宿主拦截及 V2 覆盖。
- Nightly 结果分类、平台扩展、分支保护及长期统计误报率。

既有 Preflight 自动重跑、基准追加采样和平台选择保持原合同。

## Rejected speculation

- 不要求通用 Effect 解释器、历史依赖重建、任务登记系统或替代缓存。
- 不因预算接近上限，推定最终实现必然超限。
- parser、Gitlink 和安装目标归属修正均有真实输入及现有 owner 支撑，不据此要求沙箱、安装依赖或扩大产品职责。
- 本轮依据直接读取的计划、源码、测试、实验脚本、结果文件及只读 Git 检查形成结论；登记的测试执行结果未独立复跑。

## Requirement and traceability coverage

本轮为累计**第6轮方案审计**，覆盖 R6 全文、全部18项保留要求、所有计划修改区域及直接受影响路径。

| 要求 | 覆盖结论 |
|---|---|
| 1 | await 判据保持，仅升级等级；新增、存量及复制有验证映射。 |
| 2、3 | 同一 check 入口、可信／候选配置、根 lint 文件域、双快照及执行故障处理均有明确路径。 |
| 4 | 能力识别归入现有绑定解析，模块状态归 AST，保留来源等价及同名负例。 |
| 5 | 原位逐函数比较、完整搬移一对一消费，复制及目的地原有函数不借用额度。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效及快照声明根落在现有 semantic／TS host。 |
| 8 | 导入 handler、实际成功构造与最终管道通道均有判据，保留合法失败传播。 |
| 16、18、19 | 删除绿色缓存、阻断未履约、保留 static full、补旧图遗漏，并继续复用公共计划。 |
| 20、21 | 三入口使用选定 policy 的基准链；补运行时输入触发，删除采样后清绿。 |
| 22、23 | 完整性检查沿用现有校验；完成帧统计与 renderer 的 FRAME／统计写入顺序相符。 |
| 25 | 仅删除 cleanup 的直接吞错，保留日志及可选输入合同。 |
| 26 | hook、Gate、Preflight 与既有 Agent 报告链均有验收安排；最终实现验证仍待完成。 |
| 范围与基线保留 | **B-04 阻塞**：错误删除固定基线已有测试。 |

此前 **B-01、B-02、B-03** 的修复设计继续保留。

R6 的主要增量仍内聚于同一 lint 适配路径：有定位 parser 诊断、已初始化 Gitlink 物化、按安装目标 realpath 投影，以及逐文件诊断转换。直接读取的 fixture 和原型结果支持这些输入确实可达；无需新增模块或备用执行。

计划包含 **16个非测试工程文件、7个测试文件**。当前任务相关 diff 净增为工程 **352行**、测试 **441行**，分别处于800行限制内；保留上述基线测试也不会突破限制。

## Primary-path and fallback verdict

同 policy 双快照差分、公共测试计划和可信基准链各自保持一个权威路径。绿色缓存、未履约放行及采样后清绿按计划删除；可选覆盖率、既有重跑和历史发布保留明确合同。

未发现新增备用成功路径。当前阻塞集中在基线测试的错误撤回。

## Code quality verdict

方案继续复用现有 resolver、快照、计划、校验函数和退出码，R6 没有扩大产品模块职责。

**B-04 违反既有测试保留要求。** 实际实现的完整回归、类型检查、lint、真实 hook 和独立实现审计仍须按计划完成；§23 已将这些未完成项明确保留。

## Release verdict

**BLOCK — `docs/plans/guard-strict-checks.md`，R6。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

第6轮方案审计已达上限。**B-04 保留为阻塞性 Open decision**；修正后继续方案审计，需要用户明确授权增加轮次。当前 R6 不获实施批准。

### Round 7 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。

**B-04 已解决。** 固定基线已有的 `dependency warmup completes before scenario CPU sampling` 已恢复，预热结果与 CPU 增量断言完整保留，见 `script/guard/test/benchmark.test.ts:444–465`。canonical §1、§22、§23也已修正撤回记录。

## Follow-up

继续保持既定范围边界：

- 产品防御逻辑、生产循环和资源生命周期整改。
- Agent 完成前宿主拦截及 V2 覆盖。
- Nightly 结果分类、平台扩展、分支保护和长期统计方法调整。

既有自动重跑、基准追加采样及平台选择保持原合同。

## Rejected speculation

- 不要求恢复轮数、pairs、数值范围、未知／重复指标等额外校验。
- 不要求增加帧错误状态或模拟统计缺失。已读取 renderer 的执行顺序，FRAME 后追加统计并复位 rendering，支持当前微任务采样路径。
- 不要求新增状态机、任务登记、替代缓存或历史依赖重建。
- 本轮复用前轮直接读取且仍适用的证据，并核对 R7 修改区域；登记的测试结果未独立复跑。

## Requirement and traceability coverage

本轮是用户授权追加的**第7轮完整方案审计**，覆盖原始18项要求、当前 R7 全文及全部受影响路径。

| 要求 | 审计结论 |
|---|---|
| 1 | 保留 await 检测条件，仅硬化等级；存量、新增及复制有差分验收。 |
| 2、3 | 同一 check 入口、可信／候选配置、双快照、完整根 lint 文件域和执行异常处理均有映射。 |
| 4 | 复用绑定解析识别能力，模块状态归 AST；来源等价、遮蔽及普通同名方法有正负例。 |
| 5 | 原位逐函数比较，完整搬移一对一消费；复制及目的地已有函数不借用额度。 |
| 6、7、9 | 解构来源、默认值、副作用事实失效及快照声明根继续由现有 semantic／TS host 负责。 |
| 8 | 导入 handler、实际成功构造和最终管道通道均有判据，保留合法失败传播。 |
| 16、18、19 | 删除绿色缓存，阻断未履约；保留 static full、补旧图遗漏，继续复用公共计划。 |
| 20、21 | 三入口使用选定 policy 的基准链；补触发输入，删除采样后清绿。 |
| 22 | 在现有校验函数补必测指标及 measured 场景缺失检查，保留合法崩溃的非零结果。 |
| 23 | scroll／stream 共用完成帧统计采样，保留真实 renderer 和原 runTui 验收。 |
| 25 | 仅删除 cleanup 直接吞错，日志及可选输入合同保持。 |
| 26 | hook、Gate、Preflight 和既有 Agent 报告链均有真实入口验收安排。 |

R7 的收敛仍满足原要求：撤回额外结果校验、帧错误状态、无消费方配置归档及其他矩阵环境改动；保留必测项缺失拦截、正确帧测量和可信执行入口。

文件计划仍为 **16个非测试工程文件、7个测试文件**；生产、测试分别执行800行净增上限。最终实际计数按交付 diff 验收，无关暂存内容继续单列。

此前 **B-01、B-02、B-03** 的修复设计保持完整。

## Primary-path and fallback verdict

**通过方案阶段审查。**

同 policy 双快照差分、公共测试计划和可信基准链各自保持一个权威路径。新增 lint 适配、依赖投影、函数目录及帧收集器均有原始要求和现有接口缺口支撑。

绿色缓存、未履约放行和采样后清绿按计划删除；新增备用成功路径为零。

## Code quality verdict

R7 继续复用现有 resolver、快照、计划、校验函数和退出码。恢复基线测试及撤回额外机制，使修改范围与原文进一步一致。

最终完整回归、类型检查、lint、真实 hook 和独立实现审计仍待完成。实施阶段保持定向测试，完整验证集中到提交前。

## Release verdict

**APPROVE — `docs/plans/guard-strict-checks.md`，R7。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

批准仅适用于本次审阅的 R7 方案。记录完整清洁 verdict 并完成审批字段转换后，可按 R7 继续实施；全部验证及独立实现审计通过后，形成一个经过正常 hook 的完整 commit。推送及远端 dispatch 仍需单独授权。

## 23. Implementation Evidence

工作区已经保留批准范围内的实施修改，尚未提交。原固定HEAD未变化；无关的9个暂存路径继续单列。R7批准后，输入域修正已写入check及既有guard.test，不新增源码或测试文件。

| 已执行检查 | 结果与范围 |
| --- | --- |
| 跨文件同名函数/类方法额度定向测试 | 2 pass、4 assertions；同名不互抵、完整搬移继承、复制不继承 |
| 实际绑定能力与正则注释身份定向测试 | 2 pass、19 assertions |
| await新增硬阻断与实际policy工作流 | 2 pass、29 assertions |
| 暂存workspace与相反脏工作区类型 | 2 pass、4 assertions；覆盖两个方向 |
| 本地空计划缓存与dirty/off未履约 | 2 pass、10 assertions |
| 旧图新增/改动测试及benchmark trigger | 失败后修正fixture记录，定向通过；触发矩阵41 true/12 false |
| 正式merge及真实TUI驱动 | 4 pass、32 assertions，64.92s；15/30对样本、缺项/重复/崩溃、真实完成帧与原runTui入口 |
| 包内bun typecheck | exit0，使用恢复后的锁定依赖 |
| 已修改工程源码的真实lint差分 | 正常--files入口exit0；此项不冒认为全域Root验证 |
| 七文件提交前完整回归 | 150 pass、5 fail、702 assertions、681.94s；结果尚未达到最终放行 |
| 上述5个失败的定向复验 | 2 pass/4 assertions、2 pass/17 assertions、1 pass/6 assertions；完整复验留到最终提交前 |
| 恢复固定基线预热测试后，仅复验该用例 | `bun run test ./test/benchmark.test.ts --test-name-pattern 'dependency warmup completes before scenario CPU sampling'` / script/guard；1 pass、155 filtered、0 fail、1 assertion、425ms |
| 恢复预热测试时预算核对 | 当时仅本任务23个非文档路径：非测试16个/净增352，测试7个/净增464；随后回撤为删除，最终计数留提交前核对 |

五个失败对应：合法遮蔽样例额外存在未使用import；无根manifest的fixture缺根依赖投影；两处fixture未把可信lint配置加入初始Git提交；成功覆盖样例未属于map.commit。修正均限定在适配器或夹具，不改产品代码，不抬超时或基线。

实施中曾给fixture添加整目录node_modules链接，导致外部tsconfig测试写入真实安装。该链接已从三个fixture移除，受影响配置按锁定@tsconfig/bun 1.0.9缓存恢复；tsconfig内容哈希与缓存一致，package元数据恢复原版本。这些安装文件不进入提交。额外report取值/硬件检查已撤回。依赖预热测试属于固定基线，先前将其误作本任务新增而删除；现已按固定基线原文恢复，并通过上表单用例复验。

新适配器进入完整原生Root域后暴露的parser/同名vendor/Gitlink问题，按第18节三个精确反馈环完成修订。隔离全域lint对照为exit0；真实实现已通过下列红绿用例，最终完整回归、真实候选全域lint、hook与独立实现审计仍待完成。

用户重新锁定18项后，只取一次任务diff并在内存复用完成逐文件核对。已撤回：第22项外新增的轮数/pairs/崩溃范围和未知/重复项校验；第23项额外帧错误状态及模拟缺失用例；plan/基准/suites不消费的lint配置归档；llm矩阵行之外的环境删除；一处临时调试断言改写。相关的必测项缺失、实际帧统计和可信规则/基准入口继续保留。

定向复验：`bun test --timeout 30000 ./test/benchmark.test.ts --test-name-pattern '正式合并拒绝|真实 TUI.*native'`，script/guard，2 pass/9 assertions/17.98s；`bun test --timeout 30000 ./test/workflow.test.ts --test-name-pattern '均执行固定 policy'`，script/guard，1 pass/15 assertions/2.81s。没有运行整套测试。

R7正式输入适配的逐片红绿，cwd均为script/guard，命令为`bun test --timeout 30000 ./test/guard.test.ts --test-name-pattern '<下列模式>'`：

| 模式 | Red | Green |
| --- | --- | --- |
| 有定位的 parser | 存量返回2，应0；2.92s | 1 pass/3 assertions/4.48s，存量0、新副本1 |
| lint 按 Gitlink | 新版本返回0，应1；3.68s | 1 pass/3 assertions/7.82s，固定版本继承、新版本阻断、未初始化空范围 |
| 实际安装.*vendor.*true | vendor被同名workspace替换而误报；11.12s | 1 pass/2 assertions/9.69s，实际安装目标保留 |

只改同一适配器：保留比较reference但物理prior不重复Git读取；Gitlink按ref/index记录物化；按realpath重定向同树源码，保留外部安装；parser使用同一Finding差分。未增加工作区私有index、安装、缓存或备用读取。帧采样直接读取有时序保证的数组末项，未引入非空断言。

最终验收记录：

| 检查 | 实际结果 |
| --- | --- |
| `bun test --timeout 30000 ./test` / script/guard | 158 pass、0 fail、688 assertions、7文件、423.00s |
| `bun typecheck` / script/guard | exit0，包内tsgo --noEmit |
| 根lint真实候选路径 / repo | 同本任务24个已跟踪路径，`.oxlintrc.json`及manifest使原生lint两侧全域执行；exit0，195.007s，D:/Temp/opencode/guard-r7-final.json的violations为空 |
| 本任务diff空白 | exit0；仅Git的LF/CRLF提示，无空白错误 |
| 实际独立预算 | 实现审计返工后，非测试16文件/净增345行，测试7文件/净增482行；文档另列，均满足用户上限 |

最终回归曾为157 pass/1 fail：新增必测指标检查进入共享报告路径，改变了原有状态文案。现将该检查放在原正式merge校验循环，报告行为保持基线；只复验原报告与正式合并2个用例，2 pass/9 assertions/1.227s，再完成上表全回归。类型检查发现syntax空scope分支返回了错误对象；恢复原Map返回合同后包内类型检查通过，未为中间错误增加新断言。

Prettier检查曾提示8文件。对固定基线用同一Prettier逐文件核对，test.yml、select-tests.ts、report.ts、bench/opencode.ts、benchmark.test.ts、README.md六文件原本已有格式差异；保持这些无关格式不变。仅对本任务新增格式问题的check.ts及workflow.test.ts运行原Prettier，未改业务内容。

本次最终diff已保存于工具输出tool_266aced94001ngoEZW66eebpNT，覆盖24个已跟踪任务路径；canonical计划为本轮独立未跟踪文档。初始9个无关暂存路径保持原样；没有推送、远端dispatch或产品代码修改。正式commit-msg hook与提交结果在独立实现审计后记录。

提交前真实commit-msg入口验证：`bun D:/Temp/opencode/guard-real-hook.ts` / script/guard通过。独立Git fixture仅安装仓库未修改的commit-msg脚本，由Git实际调度；新增await-in-loop被拒绝(exit1)，合法同步修改提交成功(exit0)。fixture使用基线lib.ts，未依赖工作区中无关的lib暂存补丁。最初误指向整个.husky目录的尝试停在fixture缺少依赖安装前提的pre-commit，未作成功证据；正式仓库的全部hooks仍由最终正常commit执行。

实现审计第1轮的两个源码误报均已在既有两个architecture用例中实际复现：2 fail/32 assertions/335ms。binding只把字面计算属性作为属性名，generator失败检查复用unwrap；同命令转为2 pass/37 assertions/450ms，包内类型检查通过。未增加求值框架、规则、状态或文件。

返工后最终回归：158 pass/0 fail/689 assertions/7文件/376.94s；包内typecheck exit0；仅两处返工文件的真实lint差分exit0。此前完整原生Root域lint仍用于其余未变部分。返工后完整任务diff为tool_266c47420001v9AV9tpVBtQMrq；生产16/净增345，测试7/净增482。

## 24. Implementation Audit Record

| Round | Revision | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R7 | yes | BLOCK：B-01、B-02 | ses_d994c915fffeJva3KxyTUoRfMK |
| 2 | R7 | yes | APPROVE；同轮原始输出证据已核验 | ses_d994c915fffeJva3KxyTUoRfMK |

### Round 1 Verbatim Verdict

## Blocking findings

### B-01 计算解构把变量名当成属性名，新增环境读取误报

- **Violated invariant:** 第4项、I03 要求按真实来源识别能力，合法行为应通过。
- **Evidence class:** reachable
- **Producer and execution path:** 在 `packages/core/src/a.ts` 中加入以下合法代码，编辑反馈会进入 `check --syntax-only → syntax → binding → capability`：
  ```ts
  const env = "pid"
  const { [env]: pid } = process
  export const value = pid
  ```
  实际读取的是 `process.pid`。`binding` 将计算属性展开为标识符 `env`，随后直接取其文本 `"env"`，生成 `global/process/env` 来源。
- **Source evidence:** `script/guard/syntax.ts:134–144`、`:395`、`:439`；正式反馈入口为 `.opencode/plugins/guard.ts:61–69`；新增命中通过 `script/guard/check.ts:363–390` 转成阻断。
- **Canonical-plan evidence:** §10.3、I03，要求来源准确并支持字面计算成员。
- **Responsibility owner:** `syntax.ts` 的绑定来源解析。
- **Concrete behavioral consequence:** 只读取 PID 的合法代码被报为 `env-read`，真实编辑反馈及正式检查返回非零。
- **Pre-R1 baseline behavior on the same path:** 固定基线的计算解构不会解析成该能力，原 `process.env` 正则也不匹配此代码。
- **Minimal correction direction:** 在现有绑定解析中保留普通属性名与计算属性表达式的区别，禁止把计算表达式的标识符文本直接当成实际属性名。

### B-02 括号包裹的失败 yield 被误判为成功恢复

- **Violated invariant:** 第8项、I06 要求保留合法失败传播，已知失败后的不可达 `return` 不能产生成功通道。
- **Evidence class:** reachable
- **Producer and execution path:** 以下源码进入 `syntax → returnsSuccess → generator`：
  ```ts
  import { Effect } from "effect"

  Effect.catch(task, () =>
    Effect.gen(function* () {
      (yield* Effect.fail("x"))
      return 0
    }),
  )
  ```
  generator 扫描直接对语句表达式调用 `ts.isYieldExpression`。这里的节点是 `ParenthesizedExpression`，失败检查被跳过，随后 `return 0` 将结果判为成功。
- **Source evidence:** `script/guard/syntax.ts:280–303`，尤其 `:293–297`；成功结果在 `:481–489` 产生 `fallback`。文件已有统一解包逻辑，见 `:531–540`。
- **Canonical-plan evidence:** §10.6、I06，明确要求保留 `yield* Effect.fail`，并排除已知失败之后不可达的返回值。
- **Responsibility owner:** `syntax.ts` 的 generator 最终通道分析。
- **Concrete behavioral consequence:** 运行时必然继续失败的恢复函数被报为成功 fallback；仅添加语义透明的括号就会把合法代码变成新增阻断。
- **Pre-R1 baseline behavior on the same path:** 固定基线未把该 `Effect.gen` 判为成功恢复，此合法失败路径不会触发 fallback。
- **Minimal correction direction:** generator 的失败传播检查复用现有表达式解包路径，使括号包裹与直接书写的失败 yield 得到相同结论。

## Non-blocking findings

验证边界保持明确：

- 已直接读取实际 lint 结果 `D:/Temp/opencode/guard-r7-final.json`，其中 `violations` 为空，并包含完整 lint 通道的存量比较。
- canonical 登记的最终 **158 pass、0 fail**、类型检查和真实 hook 结果，本轮未独立复跑。
- 本轮已请求最多两个定向用例的执行授权，尚未获得回复；上述两项按源码可达证据报告。

## Follow-up

产品防御逻辑、Agent 完成前宿主拦截、Nightly、既有自动重跑及平台扩展继续留在原范围之外。

## Rejected speculation

不要求新增通用 Effect 解释器、动态属性求值框架、结果协议、缓存或调度系统。两项发现均可在现有解析路径内修正。

## Requirement and traceability coverage

已核对 R7 的原始18项要求、全部24个已跟踪任务路径的差分，以及相关生产者和消费者。

| 要求 | 审计结论 |
|---|---|
| 1 | await 检测条件保持，等级升级为 error，继续按发生差分继承存量。 |
| 2、3、9 | 同一 check、可信与候选配置、双快照依赖投影及项目声明根均有实现。 |
| 4 | 能力迁入现有 resolver，模块状态使用 AST；**B-01 阻塞**。 |
| 5 | 原位函数使用文件＋身份，完整搬移一对一消费额度。 |
| 6、7 | 解构来源和 binding 默认值副作用进入现有类型／事实分析。 |
| 8 | 成功构造器、导入 handler 和管道分析已扩充；**B-02 阻塞**。 |
| 16、18、19 | 本地绿色缓存删除；未履约返回非零；static full 保留；旧图补入新增／失效测试；llm 重复矩阵删除。 |
| 20、21、22、23 | 三入口使用 policy 基准链，补触发输入，删除采样后清绿，正式 merge 检查必测项，帧值来自完成统计。 |
| 25 | cleanup 的直接吞错已删除，日志路径保持。 |
| 26 | hook、Gate、Preflight、Agent 报告链已核对；上述合法行为误拦使验收尚未满足。 |

## Primary-path and fallback verdict

同 policy 双快照、公共测试计划、可信基准链各自保持一个权威路径。未发现新增备用成功路径。

B-01、B-02 都发生在当前主解析路径，修正应继续留在对应 owner 内。

## Code quality verdict

范围和预算通过核对：

- 非测试工程文件 **16个，净增342行**。
- 测试文件 **7个，净增481行**。
- 文档另列；实际任务差分与 R7 文件计划一致。

B-01、B-02 属于新增行为误判，当前行为质量门槛未通过。

## Release verdict

**BLOCK — R7，第1轮实现审计。**

适用基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`；适用差分：`tool_266aced94001ngoEZW66eebpNT`。

两项阻塞修正并完成定向验证后，需要再次进行完整范围实现审计。当前尚未达到 `verified-implementation-and-commit`。

### Round 2 Verbatim Final Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

上一轮两项阻塞均已解决：

- **B-01：已解决。** 计算解构保留属性表达式与普通属性名的区别，修正见 `script/guard/syntax.ts:141–145`，回归断言见 `script/guard/test/architecture.test.ts:82–84`。
- **B-02：已解决。** generator 失败传播检查复用 `unwrap`，修正见 `script/guard/syntax.ts:286–303`，回归断言见 `script/guard/test/architecture.test.ts:117–125`。

本轮请求的验证证据已补齐。直接核验原始日志及执行元数据，确认：

| 检查 | 结果 |
|---|---|
| Guard 完整回归 | **158 pass、0 fail、689 assertions，376.94s** |
| 包内 `bun typecheck` | **exit 0** |
| 执行状态 | 两项均未超时、输出完整，cwd 均为 `script/guard` |

这些材料对应既有执行，本次仅核验记录。

## Follow-up

产品防御逻辑、Agent 完成前宿主拦截、Nightly、既有自动重跑及平台扩展继续保持原定范围边界。

## Rejected speculation

两项修正继续使用现有绑定解析和表达式解包。无需增加动态求值框架、通用 Effect 解释器、状态或备用实现。

## Requirement and traceability coverage

本次完成第2轮完整范围实现审计及验证证据核验，覆盖原始18项要求、R7、全部24个已跟踪任务路径的差分和相关调用链。

| 要求 | 覆盖结论 |
|---|---|
| 1 | await 原判据、error 等级及存量差分保持一致。 |
| 2、3 | 同一 check、可信／候选配置、双快照及根 lint 文件域完整。 |
| 4 | 能力来源和模块状态 AST 路径完整，B-01 已修正。 |
| 5 | 原位逐函数比较、完整搬移一对一继承，复制不借用额度。 |
| 6、7、9 | 解构来源、副作用事实失效和快照声明根均有实现与验证。 |
| 8 | 构造器、导入 handler 和最终通道分析完整，B-02 已修正。 |
| 16、18、19 | 删除本地绿色缓存，未履约非零，保留 full 与旧图补选，复用公共计划。 |
| 20、21、22、23 | policy 基准链、触发输入、实际退化结论、必测项和完成帧统计均有覆盖。 |
| 25 | cleanup 直接吞错删除，日志范围保持。 |
| 26 | 真实入口链路、合法／违规行为和必需任务验证已覆盖。 |

## Primary-path and fallback verdict

**通过。**

同 policy 双快照、公共测试计划及可信基准链各自保持一个权威路径。返工直接修正原解析 owner，未新增替代成功路径或扩大职责。

## Code quality verdict

**通过。**

- 非测试工程文件 **16个，净增345行**。
- 测试文件 **7个，净增482行**。
- 返工限定在既有 `syntax.ts` 和 `architecture.test.ts`。
- 原正负例保留；完整回归、类型检查和返工 lint 差分均通过。
- 实际任务差分与 R7 文件计划一致。

## Release verdict

**APPROVE — R7，第2轮完整范围实现审计。**

批准仅适用于：

- 固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`
- 完整实现差分：`tool_266c47420001v9AV9tpVBtQMrq`
- 本次核验的当前源码与验证材料

可记录本轮清洁 verdict，并进入既定的正常 hook、单个完整 commit 流程。提交完成后再确认 `verified-implementation-and-commit` 终态。

### Delivery Record

最终实现提交仅包含24个已跟踪任务路径；本canonical计划保留本地工作流与审计记录，不将过程文档混入实现commit。原有9个无关暂存路径保持。待正常commit完成后记录hash及hook结果。

正常提交尚未成功。`git commit --only --file D:/Temp/opencode/guard-r7-commit.txt -- <24个任务路径>`完整执行原pre-commit，frozen install无锁文件变化；可信规则通过，候选规则在实际暂存快照上报告未改动的llm/tool-runtime.ts:63与keymap/binding-lookup.ts:255为新增，commit-msg退出1。HEAD仍为固定基线4ea9d335e86c92f9baee97ce7060a1900d65197e；原9个暂存路径保持，没有生成commit或推送。不能以此前工作区模式通过代替本次真实hook结果。

针对第2项的隔离定位没有修改仓库源码：`guard-staged-identity.ts --full --repeat --repeat-index`在同一绝对路径D:/Temp/guard-index-5onsQs、相同源码/配置/命令下连续运行原生分析器，第一次包含binding-lookup.ts:255的no-unsafe-type-assertion，第二次缺少该项。两次都保留:160的同规则诊断；不存在定位或identity换算差异。Oxlint为1.60.0、oxlint-tsgolint为0.21.0、TypeScript为5.8.2，与此前通过的工具链相同。

配置文件位置对照未解释该差异；仅Rust单线程未消除差异。进一步完全串行的隔离实验在360秒超时，结果不作为通过证据；这些实验选项未写入生产代码。超时后已确认没有遗留probe或tsgolint进程。没有重试提交来碰运气，没有改产品代码、关闭规则、增加白名单或提高baseline。

当前未达到verified-implementation-and-commit。后续需要确定原生分析器的稳定修复；若需要调整现有开发依赖/锁文件或批准路径，必须先取得用户的范围与预算授权并修订方案，不能直接加入R7。

## 25. R8 Revision Delta and Verification

用户再次要求仅实施第1节原文18项，撤回所有其他修改。R8保留从固定基线出发的上述完整设计，仅追加第2项的原生执行确定性修复，并撤回普通对象catch豁免及无关的report返回/格式修改。源文件和接线范围保持第15节的16个非测试、7个测试及README；不新增源码或修改锁文件。

- `bun test ./test/architecture.test.ts --test-name-pattern "进程、环境、同步调用和模块状态使用真实绑定|Effect 恢复按构造器和组合后的最终通道判定"`：2 pass、0 fail、36 assertions，421ms；撤回豁免后保留第4、8项正负行为。
- `bun typecheck`（script/guard）：exit0。
- 隔离升级至Oxlint 1.97.0/tsgolint 7.0.2009：两文件输入可重复，完整根域仍产生不同诊断，正式否决；仓库开发依赖与锁文件不变。
- `bun D:/Temp/opencode/guard-staged-identity.ts --go-one --full --repeat --repeat-index --candidate-only`：现有工具链、相同绝对路径/源码/配置下两次完整原生诊断集合相同，断言通过；约302秒。该模式只证明同快照重复性，未将空before数组当双快照通过。
- `bun D:/Temp/opencode/guard-staged-identity.ts --go-one --full`：真实HEAD与本任务24路径私有暂存快照均执行完整原生根域，约305秒、exit0。原失败点llm/tool-runtime.ts两侧均0条，keymap/binding-lookup.ts两侧各11条，完整身份一致。私有index仅用于隔离实验，未修改用户index。
- 非测试16文件净增328、测试7文件净增480；加上述原生子进程设置后仍低于各800行上限。无产品代码改动。

独立方案审计前仍为audit-required、approval none。批准后仅在现有lint子进程环境增加GOMAXPROCS=1；最后运行真实commit-msg及本任务完整回归。正常hook成功之前不记录已完成提交。

### R8 Plan Audit Round 8

Auditor: `ses_d98cf4e63ffefDq9g8ALDQbkXI`。本轮原始verdict如下，随后补充两份现成工具结果的原始content、exit、truncated、timedOut，不重跑重型实验：`D:/Temp/opencode/guard-r8-repeat-raw.json`、`D:/Temp/opencode/guard-r8-snapshots-raw.json`。

```text
## Blocking findings

### B-05 R8 核心确定性实验尚缺可核验的原始执行记录

- **Violated invariant:** 方案批准前必须验证关键执行假设；第2项、I02要求同一 policy 对正确快照给出可重复的诊断。
- **Evidence class:** contracted
- **Producer and execution path:** 真实 `commit-msg` → `gate commit` → 候选 `check.ts` → 旧／暂存物理快照 → Oxlint／tsgolint → 诊断身份差分。
- **Source evidence:** `script/guard/check.ts:578–658` 是原生 lint 执行 owner；`D:/Temp/opencode/guard-staged-identity.ts:11–25` 实现同快照完整诊断集合比较，`:32–45` 比较原误报点的双快照身份，`:54–65` 设置实验环境并传播退出状态。政策要求见 `.opencode/policy/first-principles-engineering.md:242–245`、`:532`。
- **Canonical-plan evidence:** §25，`docs/plans/guard-strict-checks.md:1473–1474` 登记两次关键实验通过；当前可直接读取的材料包含实验脚本和结果摘要，尚缺这两次执行的原始输出及退出、超时记录。
- **Responsibility owner:** R8 方案阶段验证证据。
- **Concrete behavioral consequence:** 当前无法完成对“单个 Go 执行配置已解决真实暂存快照误报”这一核心放行前提的独立核验。R7 的通过记录不覆盖本次新增修复。
- **Pre-R1 baseline behavior on the same path:** 固定基线尚未接入正式原生 lint；该确定性问题由本任务接入的新执行路径暴露。
- **Round basis (later rounds):** introduced by delta — R8 新增的确定性修复及其验证前提。
- **Minimal correction direction:** 提供上述两次既有执行的原始工具输出和退出、超时元数据，完成同轮核验；无需扩大设计或重复运行重型任务。

## Non-blocking findings

§20 的 Open Decisions 和 §21 的默认轮次说明仍以 R7／六轮为主，见 `docs/plans/guard-strict-checks.md:593`、`:615`。§2 已登记本次追加授权，属于记录同步问题。

已独立核对 R8 的撤回内容：普通对象 `catch` 豁免已删除，恢复固定基线行为；`report.ts` 的额外返回及格式改动已撤回，必测项检查保留。

## Follow-up

继续保持原范围：产品防御逻辑清理、Agent 完成前宿主拦截、Nightly、平台扩展及长期统计方法调整另行处理。既有自动重跑和基准追加采样保持。

## Rejected speculation

- 不要求升级依赖、关闭规则、增加诊断白名单或补偿重跑。
- 不要求通用 Effect 解释器、历史依赖重建、任务登记系统或替代缓存。
- 不因尚未实施 `GOMAXPROCS=1` 就判定方案实现有误；当前阻塞仅针对新增关键实验的证据核验。

## Requirement and traceability coverage

已审阅 R8 全文、历史审计与 Revision Delta，并核对固定基线差分、全部计划修改区域及直接调用链。

| 要求 | 覆盖结论 |
|---|---|
| 1 | await 原判据保持，仅升级等级，继续继承存量。 |
| 2、3 | 同一 check、可信／候选配置、完整根 lint 文件域及双快照路径完整；R8 新增验证受 B-05 阻塞。 |
| 4、5 | 能力复用绑定解析；复杂度按文件＋函数身份比较，完整搬移一对一消费。 |
| 6、7、9 | 解构来源、模式副作用和快照声明根均落在现有 owner。 |
| 8 | 成功构造器、导入 handler、最终管道通道及合法失败传播有对应判据与测试。 |
| 16、18、19 | 删除绿色缓存，未履约非零，保留 full、补旧图遗漏并复用公共计划。 |
| 20、21 | 三入口使用 policy 基准链，补触发输入，删除采样后清绿。 |
| 22、23 | 正式 merge 检查必测内容；帧成本来自完成后的工作统计。 |
| 25、26 | cleanup 直接吞错删除；真实入口验证安排保留，最终 hook 和完整回归仍待 R8 实施后完成。 |

R8 保留16个非测试工程文件、7个测试文件的计划；生产、测试分别执行800行净增上限。

## Primary-path and fallback verdict

设计保持同 policy 双快照、公共测试计划和可信基准链三个明确 owner。新增原生子进程环境设置内聚于 lint 执行入口，未增加备用成功路径、状态管理或产品职责。

## Code quality verdict

方案继续复用既有 resolver、快照、校验函数和退出码。R8 撤回无关改动的方向符合范围要求；实际实现、完整回归和正常 hook 结果仍由后续实现审计验收。

## Release verdict

**BLOCK — R8，等待 B-05 原始执行证据核验。**

这是验证材料阻塞，当前未发现需要扩大设计的行为缺陷。补充两次现成执行记录后，可继续本轮核验并更新独立 verdict。
```

同轮原始记录续核的完整最终verdict：

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

**B-05 已解决。** 已直接读取两份原始执行记录，并与实验脚本核对：

| 检查 | 核验结果 |
|---|---|
| 同一暂存快照重复分析 | 完整诊断集合比较断言通过；`exit=0`、`truncated=false`、`timedOut=false`。 |
| HEAD／暂存双快照 | `tool-runtime.ts` 两侧均0条；`binding-lookup.ts` 两侧各11条，身份一致；`exit=0`、输出完整且未超时。 |
| 工具链 | 两次均使用仓库 TypeScript 路径、Oxlint 1.60.0、tsgolint 0.21.0。 |

证据：`D:/Temp/opencode/guard-r8-repeat-raw.json:2–7`、`D:/Temp/opencode/guard-r8-snapshots-raw.json:2–7`；完整集合比较及失败退出逻辑见 `D:/Temp/opencode/guard-staged-identity.ts:11–25`、`:32–45`、`:54–65`。

重复性实验中的空 `before` 按 `candidate-only` 模式解释；双快照结论取第二份记录。

此前指出的 §20／§21 轮次与状态描述仍属于非阻塞记录同步项。

## Follow-up

产品防御逻辑清理、Agent 完成前宿主拦截、Nightly、平台扩展及长期统计方法调整继续保持原定边界。既有自动重跑和基准追加采样保持原合同。

## Rejected speculation

- 不要求升级依赖、关闭规则、增加白名单或补偿重跑。
- 不要求新增通用 Effect 解释器、任务登记、状态管理或替代缓存。
- 两份记录已满足本轮请求的证据核验，无需为此重复运行重型实验。

## Requirement and traceability coverage

本次为**同一 R8、第8轮审计的证据续核**，沿用本轮已经完成的完整范围审阅，覆盖原始18项要求、全部计划修改区域及直接调用链。

| 要求 | 覆盖结论 |
|---|---|
| 1 | 保持 await 原判据，升级等级并继承存量。 |
| 2、3 | 同一 check、可信／候选配置、完整根 lint 文件域和双快照路径完整；R8 确定性修复的计划阶段证据已补齐。 |
| 4、5 | 能力复用绑定解析；复杂度按文件＋函数身份比较，完整搬移一对一消费。 |
| 6、7、9 | 解构来源、副作用事实失效及快照声明根由现有 owner 承担。 |
| 8 | 成功构造器、导入 handler、最终通道及合法失败传播有判据和测试映射。 |
| 16、18、19 | 删除绿色缓存，未履约非零，保留 full、补旧图遗漏并复用公共计划。 |
| 20、21、22、23 | policy 基准链、触发输入、实际退化结论、必测项及完成帧统计均有对应路径。 |
| 25、26 | cleanup 直接吞错删除；真实入口验收及最终提交前验证安排保留。 |

文件计划保持16个非测试工程文件、7个测试文件；生产、测试分别执行800行净增上限。

## Primary-path and fallback verdict

**通过方案阶段审查。**

同 policy 双快照、公共测试计划及可信基准链各自保持一个权威路径。`GOMAXPROCS=1` 内聚于原生 lint 子进程执行入口；新增备用成功路径为零。

## Code quality verdict

方案继续复用既有 resolver、快照、校验函数和退出码。R8 撤回无关改动并保持原 owner，符合精准修改要求。

实际实现、R8 完整回归、正常 hook 及独立实现审计仍按计划验收。

## Release verdict

**APPROVE — `docs/plans/guard-strict-checks.md`，R8，第8轮完整范围方案审计。**

固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。

批准仅适用于本次审阅的 R8 方案。记录本轮完整清洁 verdict 并转换审批字段后，可按 R8 实施；完成规定验证及独立实现审计后，再进入正常 hook、单个完整 commit 流程。
```

### R8 Implementation Evidence

第20/21节的R7及默认轮次描述保留为历史记录；当前为用户已授权的第8轮方案审计，R8已获完整批准。实现审计累计已使用2轮，本次提交第3轮完整审计，不重置轮次。

实际改动相对固定基线仍为第15节24个已跟踪路径：16个非测试工程文件、7个测试文件及README。非测试净增330行，测试净增480行；产品文件0个，开发依赖和bun.lock无修改。R8撤回普通对象catch豁免及其断言、report额外返回和格式改动；实际补丁仅将现有lint子进程的GOMAXPROCS固定为1并说明原因。

| 验证 | 当前结果 | 原始记录 |
|---|---|---|
| `bun typecheck`，script/guard | exit0 | D:/Temp/opencode/guard-r8-final-verification.json |
| `bun test --timeout 30000 ./test`，script/guard | 158 pass、0 fail、688 assertions；7文件，401.53s | D:/Temp/opencode/guard-r8-final-verification.json |
| `git diff --check -- <本任务24路径>` | exit0，仅既有LF/CRLF提示 | D:/Temp/opencode/guard-r8-hook-verification.json |
| `bun D:/Temp/opencode/guard-real-hook.ts`，repo | Git实际调用原commit-msg：新await违规拒绝1，合法改动接受0；exit0 | D:/Temp/opencode/guard-r8-hook-verification.json |
| 原生确定性症状与真实双快照 | 第25节已通过的现有原生反馈信号；范围、工具版本及单工作线程设置与实现一致 | guard-r8-repeat-raw.json、guard-r8-snapshots-raw.json |

完整审计差分：`C:/Users/Lenovo/.local/share/opencode/tool-output/tool_267417d3d0016aODZzX4dyfhUq`。当前HEAD仍为固定基线；9个无关暂存路径原样保留。canonical仅保留本地，最后实现commit只纳入24个已跟踪任务路径。

执行路径继续是现有policy双快照、现有计划及现有退出码；无新增补偿重跑、规则豁免、备用成功路径或持久状态。尚待最后独立实现审计、真实仓库正常hook及单commit；远端push/dispatch未授权，不以远端通过作为本轮已验证事实。

### R8 Implementation Audit Round 3

Auditor: `ses_d994c915fffeJva3KxyTUoRfMK`，R8，累计第3轮完整实现审计。原始最终verdict如下：

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

R8 增量已核对：

- `GOMAXPROCS: "1"` 仅设置在现有 lint 子进程环境中，见 `script/guard/check.ts:651–658`；原规则、输入域、诊断转换和失败出口保持。
- 普通对象 `catch` 豁免已撤回，恢复固定基线行为，见 `script/guard/syntax.ts:462–482`。
- `report.ts` 的额外返回和格式修改已撤回，必测场景、预算指标及退化检查保留，见 `script/guard/report.ts:328–358`。
- 上轮 B-01、B-02 的修正与回归断言继续保留。

已直接核验当前原始执行材料：

| 检查 | 结果 |
|---|---|
| Guard 完整回归 | **158 pass、0 fail、688 assertions，401.53s** |
| 包内 typecheck | **exit 0** |
| Git 实际调用 commit-msg 的隔离验收 | 新 await 违规拒绝 **1**；合法修改接受 **0** |
| 同一快照完整原生诊断重复比较 | 集合比较断言通过，**exit 0** |
| HEAD／暂存双快照原误报点 | 两处症状的诊断身份一致，**exit 0** |
| 差分空白检查 | **exit 0**，仅既有 LF/CRLF 提示 |

上述执行记录均标记为输出完整、未超时。

## Follow-up

普通 Promise `catch` 的既有识别继续沿用固定基线。产品防御逻辑、Agent 完成前宿主拦截、Nightly、平台扩展和长期统计方法调整保持原定范围边界。

## Rejected speculation

不要求升级依赖、关闭规则、增加白名单或补偿重跑。当前修正内聚于原生 lint 执行 owner，无需增加解释器、状态管理、替代缓存或调度系统。

## Requirement and traceability coverage

本轮为累计**第3轮完整范围实现审计**，覆盖原始18项要求、R8、全部24个已跟踪任务路径的差分及其直接调用链，并核对了相对 R7 的 Revision Delta。

| 要求 | 覆盖结论 |
|---|---|
| 1 | await 原判据保持，升级为 error，继续继承存量。 |
| 2、3 | 同一 check、可信／候选配置、双快照和根 lint 文件域完整；R8 确定性设置及对应实验已核验。 |
| 4、5 | 能力复用绑定解析；复杂度按文件＋函数身份比较，完整搬移一对一消费。 |
| 6、7、9 | 解构来源、模式副作用及快照声明根由现有 owner 承担，报告范围保持。 |
| 8 | 成功构造器、导入 handler、最终管道通道及合法失败传播均有实现与回归覆盖。 |
| 16、18、19 | 删除绿色缓存，未履约非零，保留 full、补旧图遗漏并复用公共计划。 |
| 20、21 | 三入口使用 policy 基准链，补触发输入，保留实际退化结论。 |
| 22、23 | 正式 merge 检查必测内容；帧成本取完成后的工作统计。 |
| 25、26 | cleanup 直接吞错删除；真实入口、违规拒绝、合法通过及未履约检查均有覆盖。 |

## Primary-path and fallback verdict

**通过。**

同 policy 双快照、公共测试计划和可信基准链各自保持一个权威路径。R8 在原生子进程入口修正执行条件，未增加重跑放行、诊断豁免、备用成功路径或持久状态。既有自动重跑保持原合同。

## Code quality verdict

**通过。**

实际预算核对结果：

- 非测试工程文件 **16个，净增330行**。
- 测试文件 **7个，净增480行**。
- 产品文件修改 **0个**；开发依赖和 `bun.lock` 保持。
- 实际差分与 R8 文件计划一致，新增执行设置具有对应要求和实验依据。
- 当前完整回归、类型检查及上述原始验证记录通过。

## Release verdict

**APPROVE — R8，累计第3轮完整范围实现审计。**

批准仅适用于：

- 固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`
- 完整实现差分：`tool_267417d3d0016aODZzX4dyfhUq`
- 本次审阅的当前源码与验证材料

可记录本轮清洁 verdict，进入真实仓库正常 hook 和单个完整 commit 流程。该流程完成后，再确认 `verified-implementation-and-commit` 终态。
```

### Final Delivery

正常hooks已完成，生成唯一实现提交`34d3ff3c224a9981d78f2bb71ee5b30a5e4d2906`，父提交为固定基线`4ea9d335e86c92f9baee97ce7060a1900d65197e`。原pre-commit执行frozen install，无依赖或锁文件变化；commit-msg内可信规则30.1s通过，候选规则5m12s通过，Git退出0。完整原始提交结果见`D:/Temp/opencode/guard-r8-commit-raw.json`。

提交精确包含24个已跟踪任务路径：16非测试工程文件、7测试文件及README，生产净增330、测试净增480。提交后status确认仅保留原有9个无关暂存路径及本地canonical计划；本任务已跟踪路径无剩余修改。产品逻辑、现有重跑、开发依赖和锁文件保持。未执行push或远端dispatch；Preflight执行脚本的本地契约验收通过，远端Actions未在本轮实际运行。

## 26. 当前交付审计与验证

本节只记录本轮新增的审计和实施证据。§22–25此前审计和历史交付状态按原文保留，34d3ff3c22已按用户要求撤回工作区；当前状态以页首为准。

独立授权复核 `ses_d964ce917ffe2zOSB2SvX4xmi0`：

**裁定：允许。** 依据 §2 用户明确委托，R8 已完成交付且无遗留阻塞，交付后的实质需求更新可以启动新的审计任务。

沿用同一 canonical 计划 R9，保留历史 8/3 轮记录，授权本次各开展一轮独立完整方案审计和实现审计，累计 9/4 轮。新需求仍受 6/3 轮上限约束，原 GOAL 的其他限制及全部门禁继续有效。

### R9 方案审计，第9轮 ses_d9644648cffecktRek8s3SW64o

## Blocking findings

### B-06 检查器启动失败仍可能被派给 Agent 修复

- **Violated invariant:** I16、I14，以及用户追加的 Guard 自身故障归属要求。
- **Evidence class:** reachable
- **Producer and execution path:** Agent 编辑源码后，插件启动 `check.ts`；回合结束后启动 `gate.ts stop`。两个入口都在进入 `main()` 的异常处理前加载 `lib.ts`。当 TypeScript 依赖无法解析时，Bun 可以直接以退出码 1 终止，插件随即将其识别为业务违规。
- **Source evidence:** `.opencode/plugins/guard.ts:66–73,84–107`；`script/guard/lib.ts:8`；`script/guard/check.ts:34,969–985`；`script/guard/gate.ts:21,514–520`。隔离记录 `D:/Temp/opencode/guard-r9/adapter-probe.json:9–12` 也记录了依赖解析失败返回 1 的实际情况，虽然该次运行的是测试入口。
- **Canonical-plan evidence:** §7 I16；§10.7 第342行；§16 第526行；§18 第570–571行。
- **Responsibility owner:** Guard CLI 的启动及异常出口、插件的结果消费边界。
- **Concrete behavioral consequence:** Agent 可以收到检查器自身的依赖加载错误和整改指令。现有插件实验直接注入退出码，无法验证真实启动失败时的归属。
- **Pre-R1 baseline behavior on the same path:** 固定基线将所有非零退出结果交给 Agent；R9 修复了已进入异常处理后返回 2 的情况，但该启动失败路径仍然存在。
- **Round basis (later rounds):** introduced by delta / strict class。
- **Minimal correction direction:** 在现有 CLI 启动边界统一检查器执行异常的退出语义，并通过真实启动失败验证插件只通知用户，保留真实违规的会话反馈。

### B-07 Effect 多段管道仍可能按初始构造器误判最终通道

- **Violated invariant:** I06，第8项要求按管道最终成功或失败判断恢复行为。
- **Evidence class:** reachable
- **Producer and execution path:** 受检源码包含以下恢复表达式：

  ```ts
  Effect.catch(task, () =>
    Effect.succeed(0).pipe(
      Effect.andThen(Effect.fail("x")),
      Effect.flip,
    ),
  )
  ```

  第一段成功，随后进入类型化失败，最后 `flip` 将失败转换为成功。R9 隔离实现处理最后一步时，仍从最初的 `Effect.succeed(0)` 判断失败来源，因此漏掉最终成功恢复。
- **Source evidence:** `script/guard/syntax.ts:349–378,509–516`；R9 隔离副本 `D:/Temp/opencode/guard-r9/script/guard/syntax.ts:349–378`；锁定依赖 `node_modules/effect/src/internal/effect.ts:1318–1324,1342–1349`；`script/guard/test/architecture.test.ts:113–153`。
- **Canonical-plan evidence:** §10.6 第329–333行；§16 第516行；§18 第572行。隔离实验 `effect-probe.ts:4–9` 验证了直接 `fail/flip`，没有覆盖先改变通道再 `flip` 的组合。
- **Responsibility owner:** `syntax.ts` 已有的 Effect 恢复分析。
- **Concrete behavioral consequence:** 真实成功恢复可以绕过 `fallback` 硬规则。该输入只涉及方案已经明确支持的构造器和组合器。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `syntax.ts:280–286` 根据 `succeed` 接收者判断该表达式可成功，会命中此例。R9 隔离路线在该输入上产生回退。
- **Round basis (later rounds):** introduced by delta / strict class。
- **Minimal correction direction:** 让现有管道分析逐段消费前一段的实际通道，补充连续转换及最终失败的配对验收，限定在已经确认的 Effect 语法域内。

### B-08 性能公共计划仍遗漏基准直接使用的运行时输入

- **Violated invariant:** I10，第21项要求运行时依赖和配置变化进入公共计划。
- **Evidence class:** reachable
- **Producer and execution path:** 以下两个文件均由现有正式基准直接消费：

  | 变化文件 | 实际消费路径 |
  |---|---|
  | `packages/tui/test/fixture/tui-runtime.ts` | TUI 驱动导入 `createTuiResolvedConfig`，生成被测应用的实际启动配置 |
  | `packages/opencode/test/tool/fixtures/models-api.json` | sampler 设置 `OPENCODE_MODELS_PATH`，被测服务通过 `models-dev.ts` 读取 |

  两者单独变化时，都不匹配 R9 规定的 `script/guard/bench/`、主线 `src/`、包根配置、锁文件或补丁判据。
- **Source evidence:** `script/guard/affected-rules.ts:42–48,142–151`；`script/guard/bench/tui-driver.tsx.txt:8,19–22`；`packages/tui/test/fixture/tui-runtime.ts:10–11`；`script/guard/bench/opencode.ts:230,389`；`packages/core/src/models-dev.ts:201`；`script/guard/ci.ts:57–71`。
- **Canonical-plan evidence:** §10.9 第366行；§13 第444行；§16 第522行。
- **Responsibility owner:** `affected-rules.ts` 的 `guardPlan.bench`。
- **Concrete behavioral consequence:** 基准实际启动配置或模型数据发生变化，公共计划仍可能输出 `bench=false`，PR、Preflight 和 push 都不会采样。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `affected-rules.ts:144` 同样遗漏这些输入。本项正是第21项要求修复的触发输入问题。
- **Round basis (later rounds):** strict class。
- **Minimal correction direction:** 在现有公共计划中纳入已经证实由正式基准直接读取的输入，同时保留普通测试夹具不触发基准的边界。

### B-09 Guard 自测在同一次 CI 中仍重复执行

- **Violated invariant:** I09，第19项要求复用现有计划、消除重复执行和软放行。
- **Evidence class:** reachable
- **Producer and execution path:** 以 `script/guard/check.ts` 发生变化为例：

  1. `ci.ts` 将该路径识别为受保护改动，启用候选自测。
  2. `guard.yml` 的 `rules` job 在 Ubuntu 上执行完整 `bun run --cwd script/guard test`。
  3. 同一次运行的 Linux Preflight 进入 `gate.ts suites`。
  4. `affected.ts` 再次生成 `script/guard` 全部自测清单，`testJobs` 再执行同一批测试。

- **Source evidence:** `.github/workflows/guard.yml:107,143–152,300–308,332–342`；`script/guard/ci.ts:53–70`；`script/guard/affected.ts:52,86–100`；`script/guard/gate.ts:200–203,305–325,464–474`；`script/guard/package.json:7`；`script/guard/test/selection.test.ts:98–115`。
- **Canonical-plan evidence:** §10.9 第362–364行；§12 第428行；§13 第443行。方案仅处理 `llm` 重复矩阵，同时保留了上述两个自测入口。
- **Responsibility owner:** 现有 CI workflow 与 Guard 测试计划的执行分工。
- **Concrete behavioral consequence:** 相同候选提交、相同 Linux 平台、相同 Guard 测试文件执行两次。第二条路线额外带有资源泄漏检查，该检查需要保留，但无需因此重复整套自测。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `guard.yml:152,342` 与 `affected.ts:86–100` 已经存在这条重复执行路径，属于第19项明确要求处理的行为。
- **Round basis (later rounds):** strict class。
- **Minimal correction direction:** 明确同平台 Guard 自测的唯一执行入口，继续使用已有计划，保留候选类型检查、资源泄漏检查和其他平台的既定义务。

## Non-blocking findings

### N-03 配置验收命令与实际责任入口不完全对应

§18 第585行将 config-only 候选 lint 验收列在直接调用 `check.ts --staged` 的命令下。实际导出可信及候选规则、分别调用检查器的入口是 `script/guard/gate.ts:88–124`。

已有 workflow 测试覆盖配置变更触发，见 `script/guard/test/workflow.test.ts:104–157`。建议在验收记录中明确由真实 `gate.ts commit` 或 `commit-msg` 验证两份配置的选择，避免将单次检查器执行记作双配置验收。

### N-04 文件预算汇总分母已经过期

§19 第603行写为 `25/32`。最新两个独立上限分别为18个生产文件、12个测试文件，合计上限为30。§15 的实际计划清单为18个生产文件、7个测试文件，仍满足限制。

## Follow-up

- Agent 完成前否决、SessionPrompt/Runner 接线和 V2 完成生命周期继续排除。
- 存量产品防御逻辑整改属于后续任务。
- Nightly 的既有跳过规则、自动重跑次数与步骤名称匹配、性能统计方法及阈值继续保持原状。

## Rejected speculation

以下内容不构成本次阻塞，也不应借此次修订加入：

- 新的任务登记系统、执行状态机、成功缓存或结果协议。
- 任意动态反射、通用 Effect 解释器及未知外部函数的成功性推断。
- 全部测试夹具变化都升级为性能采样。
- runner 硬件一致性、额外 report 数值约束或整套 A/A 统计实验。
- 修改产品业务代码、提高存量基线或扩大日志分类。

## Requirement and traceability coverage

本轮按固定基线 `4ea9d335e86c92f9baee97ce7060a1900d65197e` 审查 R9 完整方案，核对了仓库政策、入口调用链、既有测试、R9 隔离实验记录及历史审计结果。

| 原编号 | 审计结果 |
|---|---|
| 1 | 保留既有循环检测逻辑，等级改为 error，存量沿差分继承。 |
| 2、3 | 根 lint、可信配置、候选配置、物理快照、原生文件域及 warning 拒绝均有设计；验收入口记录见 N-03。 |
| 4 | 能力来源复用现有绑定解析，模块状态使用 AST，保留同名普通方法的负例。 |
| 5 | 文件与函数身份原位比较，完整实现一对一搬移，保留复制和覆盖限制。 |
| 6、7 | 解构来源、默认值、必填字段、元组及声明模式副作用均有对应路径和测试。 |
| 8 | **B-07 阻塞**：多段管道的最终通道仍有确定性误判。 |
| 9 | 快照声明目录和 `.d.ts` Program roots 已纳入，报告仍限定受检文件。 |
| 16 | 删除本地绿色缓存，正式未履约结果非零，本地阶段与正式义务分离。 |
| 18 | 保留静态 full、缺图测试、历史失效测试、失败记录 null 与实际路径处理。 |
| 19 | **B-09 阻塞**：删除 llm 重复矩阵后，Guard 自测仍存在同平台重复执行。 |
| 20 | 三入口沿既选 policy 获取 sampler、预算和汇总器，候选基准另做自测。 |
| 21 | **B-08 阻塞**：公共计划仍遗漏正式基准直接消费的输入；采样后清绿逻辑的删除方向正确。 |
| 22 | 沿现有 merge 校验必测场景和指标，保留崩溃结果与历史发布合同。 |
| 23 | 原生 FRAME 与统计追加时序有实际依据，完成帧成本的取值路线合理。 |
| 25 | 只删除 cleanup 的直接吞错，保留既有可选下载及日志行为。 |
| 26 | 真实 hook、Gate、Preflight 和插件验收有映射；**B-06 阻塞**真实启动失败的反馈归属。 |
| 最新归属要求 | **B-06 阻塞**。 |
| 最新预算与范围 | 文件计划符合18/12限制；生产、测试分别净增≤800、增删≤1500，实施完成后仍须按固定基线实算。 |

R9 相对前次交付增加的 lint 独立模块和插件消费点，分别有原生工具适配与反馈归属的职责依据。静态选测清单复用能够避免重复发现无关测试。保留这些职责调整无需新增调度系统或状态管理。

## Primary-path and fallback verdict

同 policy 双快照比较、既有绑定解析、静态计划与覆盖率图组合、可信性能采样及原有结果校验，均可沿现有主路径完成。

当前存在四处尚未满足的行为约束：

- 检查器启动故障仍可能进入 Agent 整改路径。
- Effect 多段管道的最终通道判断仍可能漏报。
- 基准真实输入可能被公共计划漏掉。
- Guard 自测仍有重复执行入口。

修正方向均可限定在现有职责边界内，无需新增备用成功路径。

## Release verdict

**BLOCK — R9，full-scope plan audit。**

阻塞项：**B-06、B-07、B-08、B-09**。

非阻塞记录修正：N-03、N-04。

本结论仅针对 `docs/plans/guard-strict-checks.md` 的 R9 方案。前次 R8 的通过记录不能替代当前修订的批准。当前应保持 `Implementation allowed: no`，完成修订后重新进行全范围独立审计。

### R10 方案审计，第10轮 ses_d9644648cffecktRek8s3SW64o

## Blocking findings

R10 已解决上一轮四个阻塞项的原始复现场景，但两处修正引入了新的行为回退。**本轮结论：BLOCK。**

### B-10 Effect 块级返回丢失失败类型，导致合法失败传播被拦截

- **Violated invariant:** I06，第8项要求按最终通道判断恢复行为，保留合法失败传播。
- **Evidence class:** reachable
- **Producer and execution path:** 对以下两个语义相同的恢复表达式：

  ```ts
  Effect.suspend(() => Effect.die("x")).pipe(Effect.flip)

  Effect.suspend(() => {
    return Effect.die("x")
  }).pipe(Effect.flip)
  ```

  两者都以缺陷失败，`flip` 无法将缺陷转成成功。R10 隔离实现对表达式形式保留 `null`，对块级 `return` 使用 `!!returnsSuccess(...)`，将 `null` 转成 `false`。随后 `flip` 对 `false` 取反，错误判为成功恢复。

- **Source evidence:** `D:/Temp/opencode/guard-r9/script/guard/syntax.ts:307–314,331–332,347,361–370`；实际 Effect 实现 `node_modules/effect/src/internal/effect.ts:885–890,942,1318–1324,3421–3427`。
- **Canonical-plan evidence:** §10.6 第178–181行；第360行的 R10 隔离实验。`effect-probe.ts:4` 中的十组对照覆盖直接 `die/flip` 和连续组合，缺少上述等价块级返回。
- **Responsibility owner:** `syntax.ts` 已有的返回值分析和管道结果传递。
- **Concrete behavioral consequence:** 合法失败传播仅因回调改写为块级 `return` 就可能被判为 `fallback`，触发新增硬拦截。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `syntax.ts:276–286` 未将该 `suspend` 表达式识别为成功恢复，两种形式均不会命中。
- **Round basis (later rounds):** introduced by delta / strict class。
- **Minimal correction direction:** 在现有返回值分析中保留已经识别的失败类型，避免在管道完成前将其压成布尔值；用上述等价表达式验证即可。

### B-11 Linux 自测去重改变了既有自动重跑的实际触发条件

- **Violated invariant:** I14、I15，以及明确排除第17项、保持既有自动重跑条件和步骤名称匹配的要求。
- **Evidence class:** reachable
- **Producer and execution path:** 仅修改 `script/guard/test/` 中的测试，并使其中一个断言确定性失败。默认 Preflight 平台为 Linux。

  | 路径 | 固定基线 | R10 方案 |
  |---|---|---|
  | `rules` 的候选自测 | 失败 | 失败 |
  | `规则 + 选中测试 + 契约（linux）` | 同一测试失败 | 过滤掉 Guard 自测，其他测试可通过 |
  | `environmentFailure` | 存在门禁步骤失败，不自动重跑 | 剩余失败步骤均不匹配门禁前缀，进入环境失败自动重跑 |

- **Source evidence:** `script/guard/affected.ts:86–100`；`script/guard/affected-rules.ts:129–134`；`script/guard/preflight.ts:25–35,84–92,164–168`；`script/guard/test/execution.test.ts:564–584`；R10 隔离副本 `D:/Temp/opencode/guard-r9/script/guard/gate.ts:464–476`、`.github/workflows/guard.yml:143–152,332–342`。
- **Canonical-plan evidence:** §1 第58行；§10.7 第190行；§10.9 第200行；第361行的去重实验。
- **Responsibility owner:** CI 中 Guard 自测的执行归属。
- **Concrete behavioral consequence:** 同一个确定性 Guard 测试失败，R10 会将其纳入原本不适用的环境失败自动重跑。虽然 `preflight.ts` 的代码保持不变，其消费的失败步骤集合已经改变。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `gate.ts:479–485` 执行完整选测计划，Guard 断言失败会落入既有门禁步骤，阻止该次自动重跑。
- **Round basis (later rounds):** introduced by delta / strict class。
- **Minimal correction direction:** 去重时保留已有门禁步骤对该测试失败的归属，收敛重复的候选执行入口，不修改 `preflight.ts` 的重跑规则。

## Non-blocking findings

### N-05 计划的第19节标题重复

`docs/plans/guard-strict-checks.md:359,362` 连续出现两个 `## 19. Diff Budget`。第360–361行属于验证证据，归回第18节即可。

上一轮 N-03 的真实配置验收入口及 N-04 的预算分母均已修正。

## Follow-up

继续保留已经确认的范围边界：产品防御逻辑整改、Agent 完成前否决、Nightly 行为、统计实验及远端保护不进入本次工作。

本轮没有新增范围外整改要求。

## Rejected speculation

以下扩展均无必要：

- 为检查器启动异常建立新的退出协议、消息解析器或状态机。
- 将 Effect 判定扩展为通用解释器。
- 将所有测试夹具纳入基准触发范围。
- 为解决 Linux 去重问题增加调度系统、任务登记或新的自动重跑分类。
- 增加生产整改、硬件一致性校验、性能阈值调整或额外统计实验。

## Requirement and traceability coverage

本轮重新核对了固定基线 `4ea9d335e86c92f9baee97ce7060a1900d65197e`、R10 完整方案、既有调用关系、测试及隔离实验原始记录。

### 上轮发现复核

| 编号 | 结论 | 核验依据 |
|---|---|---|
| B-06 | 已解决原始场景 | `actual-red.json`、`start.ts`、`r10-cases.json` 证实真实缺依赖启动时不向 Agent 派发整改消息。 |
| B-07 | 已解决原始场景 | 连续 `andThen(fail) → flip → flip` 的运行结果与隔离分析一致；新增回退见 B-10。 |
| B-08 | 已解决 | 两个直接读取的基准输入已准确纳入，普通夹具对照仍为 false。 |
| B-09 | 已解决重复执行本身 | Linux 自测已经去重，并保留可信 preload；失败归属回退见 B-11。 |
| N-03、N-04 | 已解决 | 第350、363行已修正。 |

### 原始18项覆盖

| 原编号 | 审计结果 |
|---|---|
| 1 | 原 await 判据、error 等级与存量差分保持。 |
| 2、3 | 可信 lint、候选配置、双快照、原生检查域及 warning 拒绝均有对应路径。 |
| 4 | 能力来源复用现有解析，模块状态采用 AST，保留同名合法行为。 |
| 5 | 逐函数比较及完整搬移的一对一额度继承有明确设计。 |
| 6、7、9 | 解构来源、默认值、副作用及项目声明加载均有对应验收。 |
| 8 | **B-10 阻塞**：块级返回使合法失败传播被误判。 |
| 16 | 删除绿色缓存，正式未履约结果保持非零。 |
| 18 | 静态 full、新测试、失效记录、失败 null 及真实路径处理保持。 |
| 19 | **B-11 阻塞**：去重改变现有自动重跑的实际适用范围。 |
| 20、21 | 可信基准来源、配置及直接输入触发、删除采样后清绿均有映射。 |
| 22、23 | 沿用结果校验及完成帧统计，不新增结果协议。 |
| 25 | 仅移除 cleanup 的直接吞错。 |
| 26 | 真实入口及插件反馈已有验收安排；自动重跑合同仍受 B-11 影响。 |
| 最新职责与预算 | 计划为18个生产文件、7个测试文件，分别遵守净增800、增删1500的独立预算；最终数量留待实现审计实算。 |

## Primary-path and fallback verdict

R10 的启动故障归属和两个基准直接输入修正均有实际证据，范围克制，可以保留。

剩余两项通过收敛现有逻辑即可解决：保留 Effect 返回分析已经取得的通道信息，保留 Guard 自测原有的门禁失败归属。两项都无需增加框架、状态管理或新的备用路径。

## Release verdict

**BLOCK — R10，full-scope plan audit。**

- 阻塞项：**B-10、B-11**。
- 非阻塞记录修正：N-05。
- 当前实施授权：保持 `Implementation allowed: no`。

修订范围应限定在上述两处已经证明的行为回退，其他已通过的设计保持稳定。

### R11 方案审计，第11轮 ses_d9644648cffecktRek8s3SW64o

## Blocking findings

### B-12 Effect 多出口分析仍会丢失失败通道

- **Violated invariant:** I06，第8项要求按管道最终结果判断恢复行为，并保留合法失败传播。
- **Evidence class:** reachable
- **Producer and execution path:** R11 的隔离实现对以下两种表达式仍存在相反方向的错误：

  ```ts
  Effect.suspend(() => {
    if (flag) return Effect.fail("x")
    return Effect.die("y")
  }).pipe(Effect.flip)
  ```

  `flag` 为真时，类型化失败经过 `flip` 可以成功。R11 扫描第一个返回值时得到 `false`，随后被第二个返回值的 `null` 覆盖，最终漏报成功恢复。

  ```ts
  Effect.gen(function* () {
    return yield* Effect.die("x")
  }).pipe(Effect.flip)
  ```

  此处缺陷失败经过 `flip` 仍然失败。`generatorExit` 却提前将缺陷结果转成布尔值 `false`，后续 `flip` 将其判为成功，造成误拦。

- **Source evidence:** R11 隔离副本 `D:/Temp/opencode/guard-r9/script/guard/syntax.ts:259–284,307–319,328–337,366–375`；锁定 Effect 实现 `node_modules/effect/src/internal/effect.ts:942,1085–1106,1318–1324,3421–3429`。仓库实际使用 `return yield* Effect.die(...)`，见 `packages/opencode/src/config/config.ts:316,478`。
- **Canonical-plan evidence:** `docs/plans/guard-strict-checks.md:178–181,359`。`probe11.ts:4–9` 的12组对照已覆盖单出口 `suspend`，尚未覆盖上述两种组合。
- **Responsibility owner:** `syntax.ts` 现有的返回值、生成器出口和管道分析。
- **Concrete behavioral consequence:** 一个可成功恢复的分支会被遗漏，一个合法的缺陷传播会被硬规则误拦。两者均属于方案已经明确支持的构造器和组合器。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `syntax.ts:276–286` 对第一例漏报，对第二例保持合法。R11 仍未完成第一例的要求，并在第二例引入回退。
- **Round basis (later rounds):** introduced by delta / strict class。
- **Minimal correction direction:** 在现有分析中保留各个可达出口的实际通道，直到完成后续组合器判定再合并结果；统一解决覆盖返回值和提前布尔化的问题，不增加新的解释器或独立分析路径。

## Non-blocking findings

### N-06 审计轮次记录未同步

计划第367行仍记录累计10轮方案审计，第383行已更新为累计11轮。同步记录即可，不影响行为设计。

上一轮 N-05 的重复标题已经删除。

## Follow-up

继续排除产品防御逻辑整改、Agent 完成前否决、Nightly 状态、统计方法调整及远端保护。本轮没有新增范围外整改要求。

## Rejected speculation

- 无需为 Effect 建立通用解释器、持久状态或额外规则体系。
- 无需改变插件的反馈协议或新增 Agent 完成钩子。
- 无需修改 `preflight.ts`、增加重跑次数或新增调度系统。
- 无需扩大基准触发到全部测试夹具，或增加额外性能统计实验。

## Requirement and traceability coverage

本轮复核固定基线 `4ea9d335e86c92f9baee97ce7060a1900d65197e`、R11 完整方案、相关源码、测试和隔离实验原始记录。

### 上轮发现复核

| 编号 | 结论 | 核验依据 |
|---|---|---|
| B-10 | 原始复现场景已解决 | `r11-cases.json:3–10` 记录修正前失败、修正后12组实际 Effect 对照通过。剩余通道问题见 B-12。 |
| B-11 | 已解决 | 去重回到 `rules`，保留原 `suites`、资源泄漏检查及门禁步骤名称。`r11-workflow.json` 记录36个断言通过。 |
| N-05 | 已解决 | 第19节标题仅保留一处。 |

### 原始18项覆盖

| 原编号 | 审计结果 |
|---|---|
| 1 | 保留原 await 判据，新增硬拦，存量差分继承。 |
| 2、3 | 根 lint、可信配置、候选自测、双快照及 warning 拒绝均有对应路径。 |
| 4、5 | 能力来源统一及逐函数复杂度额度设计保持。 |
| 6、7、9 | 解构来源、默认值副作用和项目声明加载均有对应验收。 |
| 8 | **B-12 阻塞**：最终通道分析仍存在漏报与误拦。 |
| 16、18 | 删除绿色缓存，保留正式履约、静态 full、新测试及失败记录。 |
| 19 | Linux 自测去重保留既有门禁步骤和重跑归属；其他平台及保护路径仍有自测。 |
| 20、21 | 可信采样器、预算及汇总器统一使用 policy，直接输入触发和实际退化结论保持。 |
| 22、23 | 复用现有结果校验及完成帧统计，不扩展结果协议。 |
| 25 | 仅删除直接吞错逻辑。 |
| 26 | 真实 hook、Gate、Preflight 及插件验收路径已映射，最终完整验证留在实施阶段。 |
| 最新职责及预算 | 18个生产文件、7个测试文件的计划满足文件额度；生产与测试各净增800、增删1500的硬限制继续有效。 |

## Primary-path and fallback verdict

R11 的 CI 去重方案可以保留。它复用现有计划的 `tests`、`matrix` 和实际改动范围，撤销了 R10 对 Linux `suites` 的额外过滤，保持原来的门禁失败归属。

Effect 分析仍需在已有返回值路径内统一处理通道信息。修正 B-12 无需增加文件、状态机或备用成功路径。

## Release verdict

**BLOCK — R11，full-scope plan audit。**

- 阻塞项：**B-12**。
- 非阻塞记录修正：N-06。
- 当前实施授权：保持 `Implementation allowed: no`。

本轮仅剩 Effect 通道分析这一项行为阻塞。其他已经通过的职责划分、CI 接线及验证边界保持稳定。

### R12 方案审计，第12轮 ses_d9644648cffecktRek8s3SW64o

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞项。上一轮 N-06 的审计轮次记录已统一。

## Follow-up

产品防御逻辑整改、Agent 完成前否决、Nightly 状态调整及性能统计方法调整继续排除，不纳入本次实施。

## Rejected speculation

无需扩展通用 Effect 解释器、增加任务调度系统、引入新的状态管理或扩大测试与性能采样范围。

## Requirement and traceability coverage

已按固定基线 `4ea9d335e86c92f9baee97ce7060a1900d65197e` 复核 R12 完整方案、相关源码、测试、历次修订及隔离实验原始记录。

**上一轮 B-12 已解决。**

- `D:/Temp/opencode/guard-r9/script/guard/syntax.ts:255–345` 使用可共存的成功位和类型化失败位，合并可达出口，保留生成器失败通道。
- `probe12.ts:4–9` 使用实际 Effect 运行结果核对分析结论。
- `r12-confirmed.json` 记录原始漏报、修正后15组运行时对照全部一致，以及2个定向测试通过、28个断言通过。
- 原有 `generatorExit` 和独立 `effectStage` 已在隔离方案中移除，避免保留两套判定逻辑。

| 原编号 | 审计结论 |
|---|---|
| 1 | 原 await 判据、error 等级及存量差分符合要求。 |
| 2、3 | 根 lint、可信配置、候选配置、双快照及 warning 拒绝均有明确执行路径。 |
| 4、5 | 能力识别复用现有解析，逐函数额度与完整搬移匹配有对应验收。 |
| 6、7、9 | 解构来源、默认值副作用、环境声明和受检范围保持正确边界。 |
| 8 | 多出口、生成器及管道最终通道的已确认问题均已解决。 |
| 16、18 | 删除绿色缓存，保留正式履约、静态 full、新测试及失败记录。 |
| 19 | Linux 自测去重保留原门禁步骤、资源检查和自动重跑语义。 |
| 20、21 | 可信基准来源统一，补齐直接输入触发，保留实际退化结论。 |
| 22、23 | 复用现有结果校验，采用实际完成帧成本，不扩展结果协议。 |
| 25 | 仅删除直接吞错逻辑。 |
| 26 | 真实入口、Agent 反馈归属、存量试跑及最终提交均有验收安排。 |

## Primary-path and fallback verdict

**通过。**

R12 保持单一规则判定路径、同 policy 双快照、公共测试计划及可信基准执行链。未发现新增备用成功路径。

Effect 的两个通道位属于现有语法分析中的局部计算，直接解决多出口信息丢失问题，不构成新的任务状态机。

职责和预算保持在授权范围内：

- 生产文件：计划 **18/18**。
- 测试文件：计划 **7/12**。
- 生产、测试分别净增不超过800行，分别增删不超过1500行，实际数量由实施审计核验。
- 不修改产品实现、SessionPrompt/Runner、自动重跑逻辑或 Nightly。

## Release verdict

**APPROVE — R12，full-scope plan audit。**

- 阻塞项：0。
- 新增非阻塞项：0。
- 上轮 B-12、N-06：均已解决。
- 审批对象：`docs/plans/guard-strict-checks.md`，准确版本 **R12**。

可以按仓库政策登记 R12 方案批准并进入实施阶段。实施期间保留定向测试策略，完整回归及独立实现审计集中在最终提交前完成。

### R12 实施证据
从固定4ea9d335e86c92f9baee97ce7060a1900d65197e到当前：第15节全部26条跟踪交付路径，生产18文件+639/-254，净增385、增删893；测试7文件+652/-99，净增553、增删751；README +13/-7。无产品修改，单一原生适配及既有反馈出口，路径清单同第11节。原始差异 C:/Users/Lenovo/.local/share/opencode/tool-output/tool_269d6ab32001AVhljC3bpGRdNw。以下原始结果在 D:/Temp/opencode/guard-r9/：
- 第18节原始red与隔离green，落地后 final-directed.json：包内bun typecheck 0，真实插件启动与原型相同，工程syntax实际Effect 15组对照通过。git diff --check通过。本轮9个格式检查文件通过；既有benchmark.test.ts全文件非标准格式保留，不做无关改动。
- 仓库根运行隔离 guard-real-hook.ts、config-hook.ts，真实commit-msg拒绝新增await=1、合法=0，配置单改的可信检查通过、暂存无效配置被候选拒绝1、有效配置0。Guard包内工作流自测核对规则、基准及去重、汇总和清理真实shell。无远端push或dispatch，未验证远端Actions。
- script/guard 内 bun run test --preload <repo>/script/guard/leak-preload.ts：159 pass，0 fail，708 assertions，466.55s，见full-regression.json。根 bun run lint -- --files <26路径> --json <temp>/formal-lint.json：exit0，54条lint规则共9458次现状命中，新增违规0；0个packages受检文件仅指自有源码规则。formal-output.json为完整命令结果。正常提交待批准。

### R12 实现审计 第4轮（本轮需求1/3） ses_d961b76b6ffesDEffNxuV06KMv
以下原文按顺序分段存为JSON字符串数组，解码后以空串连接可逐字还原。
```json
[
 "## Blocking findings\n\n**R12 实施审计结论：BLOCK。** 完整核对了固定基线至当前实现的26个文件、113个差异块。发现3项检测行为缺陷、1项回归测试缺陷，以及1项正式验收证据缺口。文件和行数预算均符合要求。\n\n### B-13 动态下标读取环境变量漏检，弱于原有规则\n\n- **Violated invariant:** I03，用户第4项。相同环境读取能力应保持一致的检测结果。\n- **Evidence class:** reachable\n- **Producer and execution path:** 主线源码中的 `process.env[name]` → `syntax()` → `origin()` → `capability()` → `ratchets()`。\n- **Source evidence:** `script/guard/syntax.ts:150–158,415,466–476`；`script/guard/rules.ts:192–197`。仓库存在实际用法：`packages/core/src/config/variable.ts:37`、`packages/core/src/integration.ts:301,390`、`packages/tui/src/util/context-usage.ts:24`。\n- **Canonical-plan evidence:** §7 I03、§10.3、§13 第4项、§16 第2片。\n- **Responsibility owner:** `script/guard/syntax.ts` 的绑定来源解析及能力使用点判定。\n- **Concrete behavioral consequence:** 外层 `process.env[name]` 因下标不是字面量",
 "而无法解析完整来源；内层已经确定的 `process.env` 又因属于外层成员表达式而被跳过。最终没有 `env-read` 命中。新增同类读取可以绕过该规则。\n- **Pre-R1 baseline behavior on the same path:** 原正则 `\\bprocess\\.env\\b` 能命中上述动态下标读取。\n- **Round basis (later rounds):** strict class，已有检测能力回退，同时违反明确需求。\n- **Minimal correction direction:** 在现有成员访问解析中保留已经确认的环境读取来源，补充动态下标与局部同名对象的正负对照。\n\n### B-14 直接传入 Effect 成功构造器作为恢复函数仍然漏检\n\n- **Violated invariant:** I06，用户第8项。需要识别实际使用的成功构造器和导入恢复函数。\n- **Evidence class:** reachable\n- **Producer and execution path:** `Effect.catch(Effect.succeed)` 或 `Effect.catchDefect(Effect.succeed)` → `returnsSuccess()` → `exits()` → `reference()`。\n- **Source evidence:** `script/guard/syntax.ts:259–308,326–329,365–367,496–503`；实际仓库调用形式见 `packages/core/test/session-runner.test.ts:4606,5852,5905`、`packages/core/test/event.test.ts:436`。已安装 Effect 的契约",
 "见 `node_modules/effect/src/Effect.ts:1402,5321`、`node_modules/effect/src/internal/effect.ts:866,2472–2488`。\n- **Canonical-plan evidence:** §7 I06、§10.6、§13 第8项、§16 第6片。\n- **Responsibility owner:** `script/guard/syntax.ts` 的恢复函数出口判定。\n- **Concrete behavioral consequence:** `reference()` 可以解析出 `effect/Effect/succeed`，但 `exits()` 仅继续处理解析为本地 AST 节点的引用，丢弃已经解析成功的模块来源。相同恢复行为写成 `error => Effect.succeed(error)` 会命中，直接传入 `Effect.succeed` 却不会。主线源码采用仓库已有的这种调用形式时，新增替代成功会漏检。这里引用测试文件仅用于证明实际调用形式，不要求扩大规则适用范围。\n- **Pre-R1 baseline behavior on the same path:** 原实现同样漏检直接传入的成功构造器，属于第8项明确要求补齐的行为。\n- **Round basis (later rounds):** strict class，明确需求场景仍未实现。\n- **Minimal correction direction:** 让现有 handler 分析消费已经解析出的已知 Effect 构造器来源，并验证直接传入成功构造器与失败构造器的差异。\n\n### B-15 `Effect.never` 被误判为可成功恢复\n\n- **Violated invariant:** I0",
 "6，用户第8项。管道最终通道必须正确，永不完成的 Effect 不具有成功出口。\n- **Evidence class:** reachable\n- **Producer and execution path:** `Effect.catch(task, () => Effect.never.pipe(Effect.ignore))` → `result()` → 管道组合器判定；另一路为生成器中的 `yield* Effect.never` → `exits()`。\n- **Source evidence:** `script/guard/syntax.ts:289–299,321–331,350–355`。已安装 Effect 的 `never` 定义见 `node_modules/effect/src/Effect.ts:1659`、`node_modules/effect/src/internal/effect.ts:1082`；`ignore` 行为见 `node_modules/effect/src/internal/effect.ts:3235–3262`。仓库已有 `Effect.never` 使用见 `packages/cli/src/commands/handlers/serve.ts:24`、`packages/core/test/effect/cross-spawn-spawner.test.ts:517`。\n- **Canonical-plan evidence:** §10.6 明确规定“die/中断/never不能，未知保持未知”；§26 的 R12 实施验证。\n- **Responsibility owner:** `script/guard/syntax.ts` 的 Effect 出口及管道通道计算。\n- **Concrete behavi",
 "oral consequence:** `Effect.never` 当前得到 `undefined`，随后 `ignore` 分支把除零之外的结果统一变成成功。生成器遇到该未知结果也会继续扫描后续不可达的成功出口。这会把合法的无成功通道表达式判为 `fallback`。现有15组运行时对照没有覆盖这个已明确约定的输入。\n- **Pre-R1 baseline behavior on the same path:** 原实现无法从 `Effect.never` 推导成功，不会在上述管道上产生该误报。\n- **Round basis (later rounds):** introduced by delta / strict class，新增通道分析引入回退。\n- **Minimal correction direction:** 在现有通道计算中保留已知永不完成的语义，避免 `ignore` 把未知或不可完成的前缀直接判成成功。\n\n### B-16 新增的 `await-in-loop` 硬阻断回归测试无法检出原始缺陷\n\n- **Violated invariant:** I01、I14；仓库工程政策要求回归测试能在原始缺陷上失败。\n- **Evidence class:** observed\n- **Producer and execution path:** `script/guard/test/guard.test.ts` 的 fixture → `check.ts --syntax-only --json` → 读取违规规则名称及退出码。\n- **Source evidence:** `script/guard/test/guard.test.ts:40–55,79–87`；`script/guard/check.ts:383–391,832–845`；`scrip",
 "t/guard/rules.ts:366–369`；`.opencode/policy/first-principles-engineering.md:536`。\n- **Canonical-plan evidence:** §10.3、§16 第1片、§18。\n- **Responsibility owner:** `script/guard/test/guard.test.ts` 的新增违规断言。\n- **Concrete behavioral consequence:** 新增违规时只断言 `.rules` 包含 `await-in-loop`，没有断言返回码为1或等级为 `error`。即使将规则重新降为 `warn`，这个名为“新增循环 await 硬阻断”的回归测试仍然通过。隔离的真实 hook 记录证明当前生产等级正确，但仓库内这条新增回归测试无法保护该行为。\n- **Pre-R1 baseline behavior on the same path:** 原规则为 `warn`，同样会出现在 JSON 的 `violations` 中，退出码为0；存量继承后同样返回0。\n- **Round basis (later rounds):** strict class，明确要求的硬阻断缺少对原始缺陷敏感的仓库回归断言。\n- **Minimal correction direction:** 在现有用例第一次调用时同时断言新增违规退出1，保留存量退出0的对照。\n\n### B-17 缺少当前 R12 自有源码规则的完整存量试跑证据\n\n- **Violated invariant:** I14，用户第26项“新增硬检查先拿存量完整试跑”，以及正式验证要求。\n- **Evidence class:** contracted\n- **Producer and executi",
 "on path:** 当前 `check.ts` 的全量 inventory → `sourceView()` → `syntax()`、`measure()`、`typed()` → 完整 findings；对照当前实际候选路径 lint 验收。\n- **Source evidence:** `script/guard/check.ts:98–122,190–201,232–269,494–503`；`D:/Temp/opencode/guard-r9/formal-lint.json:2–5` 明确记录 `mode: \"files\"`、`files: 0`。已检查到的 `D:/Temp/opencode/guard-defensive-inventory.json:2–4` 对应旧提交 `2c5ff8b1…`。\n- **Canonical-plan evidence:** §18 第294行明确列出 `check.ts . --inventory --json ...`；§18 第286行明确此前交付的结论不放行当前版本；§26 第1893–1896行。\n- **Responsibility owner:** 最终实施验证及证据记录。\n- **Concrete behavioral consequence:** 当前正式 lint 原始结果可以确认54条 lint 规则共9458次现状命中、新增违规0，但这次命令没有选中任何 `packages` 源码供自有 AST、复杂度及语义规则分析。159项自测和15组 Effect 对照也不能替代当前实现的完整存量盘点，尤其无法证明此次修改后的能力识别及 Effect 判定在现有源码中的实际结果。\n- **Pre-R1 baseline behavior on the same path:** 固定基线已有 inventory ",
 "入口；旧版本盘点无法验证 R12 新增和替换的判定逻辑。\n- **Round basis (later rounds):** strict class，原始需求及已批准验收步骤尚未获得对应证据。\n- **Minimal correction direction:** 在返工完成后的最终验证阶段执行一次计划已有的完整 inventory，保留当前版本的原始结果，不修改产品逻辑或提高基线。\n\n## Non-blocking findings\n\n无新增非阻塞项。\n\n## Follow-up\n\n产品存量防御逻辑整改、Agent 完成前否决、Nightly 调整、性能统计方法与阈值调整继续排除。上述阻塞项均不需要扩大这些范围。\n\n## Rejected speculation\n\n- 不要求恢复整仓语义扫描、增加反向消费者闭包或引入第二套能力解析器。\n- 不要求新增任务登记、执行状态机、成功缓存、重试机制或基准结果协议。\n- 不把未授权的远端 push、workflow dispatch 作为本轮必须实际执行的操作。\n- 不因现有无关暂存变更扩大本轮修改范围。已核对 `script/guard/lib.ts`、`script/guard/config.json` 等变更的独立归属。\n- `formal-lint.json` 中的 `files: 0` 不构成根 lint 未执行的证据。其原始 totals 确认原生 lint 确实执行；B-17 限于自有源码规则的完整盘点。\n\n## Requirement and traceability coverage\n\n审计对象为 `docs/plans/guard-strict-checks.md`，当前修订与批准修订均为 **R12**。固定基线为 `4ea9d335e86c92f9baee97ce7060a1900d65197e`，与当前 ",
 "HEAD 一致。\n\n已逐项比对提供的原始 diff、工作区对应源码及直接调用关系。26个任务路径的113个差异块均与当前文件内容对应。\n\n| 用户编号 | 实施审计结果 |\n|---|---|\n| 1 | 生产规则已改为 error，原 await 检测条件保持；真实 hook 有拒绝与通过记录。仓库回归测试存在 B-16。 |\n| 2、3 | 根 lint 与正式 check 共用入口，可信及候选配置、双快照、原生类型分析、warning 拒绝均有实现与验证记录。 |\n| 4 | 能力检测已迁入绑定解析，模块状态改用 AST；动态环境读取存在 B-13。 |\n| 5 | 文件与函数身份原位比较、完整实现一对一搬移已实现，复制及跨文件额度抵消有测试。 |\n| 6、7、9 | 解构来源、默认值副作用、快照声明加载及限定目标报告均有对应实现与测试。 |\n| 8 | 已覆盖多种构造器、导入处理器及多段管道；仍有 B-14、B-15。 |\n| 16 | 本地成功缓存已删除，关闭执行、延期及未完成的正式检查不再直接放行。 |\n| 18 | 静态 full 保留，旧图缺失或变更测试重新入选，原 null 和路径处理保留。 |\n| 19 | 公共计划继续复用，Linux Guard 自测及 llm 重复矩阵已去重，既有步骤与资源检查保留。 |\n| 20、21 | 三种入口使用所选 policy 的基准脚本与汇总器，补齐直接输入及配置触发，删除采样后清绿逻辑。 |\n| 22 | 正式 merge 检查实际测量场景及必测指标，原崩溃退化结果保留。 |\n| 23 | 已核对 renderer 的 FRAME 发出、统计追加及回调顺序，驱动改为采集完成帧工作耗时。 |\n| 25 | cleanup 删除直接吞错的 `\\|\\| true`，未扩大日志及错误分类。 |\n| 26 | 已有真实 hoo",
 "k、Gate、插件和本地 workflow 脚本验收记录；当前完整源码规则盘点受 B-17 阻塞。 |\n| 追加反馈归属 | 插件区分实际违规及检查器异常，已有启动失败及正常退出码对照；未修改 SessionPrompt/Runner。 |\n\n**已有验证证据复核：**\n\n| 验证 | 原始记录结果 |\n|---|---|\n| Guard 包类型检查 | exit 0 |\n| Guard 完整回归，带资源检查 preload | 159 pass、0 fail、708 assertions，466.55秒 |\n| 正式根 lint | exit 0，54条规则、9458次存量命中，新增违规0 |\n| 真实 commit-msg | 新增 await 违规退出1，合法修改退出0 |\n| 仅配置修改 | 可信规则通过，无效候选配置被拒绝，有效配置通过 |\n| Effect 运行时对照 | 已记录15组对照通过，未覆盖 B-14、B-15 |\n| 插件反馈归属 | 已有0、1、2及启动失败的原始对照 |\n| 远端 Actions | 未执行，不冒认通过 |\n\n本轮依据直接读取的源码、依赖实现、Git 差异和原始运行记录审计，没有重复执行重型回归。B-13 至 B-15 为可达路径判定，未将其表述为本轮实际运行的失败测试。\n\n## Primary-path and fallback verdict\n\n**不通过。**\n\n整体职责划分已收敛：Gate 负责调度，check 负责选区和差分，lint 独占原生适配，syntax 负责来源与恢复通道，插件负责反馈归属。没有发现新增的生产备用成功路径、成功缓存或独立调度系统。\n\n剩余问题集中在原有检测入口内部：成员来源丢失、恢复函数来源丢失，以及未知通道被提升为成功。应在现有 `syntax.ts` 的对应判定点修正，无需再拆出新模块或扩大",
 "分析范围。\n\n## Code quality verdict\n\n**不通过。** B-16 违反回归测试敏感性要求，B-17 尚未满足正式验证硬门槛。\n\n累计预算已独立核算：\n\n| 类别 | 文件数 | 新增 | 删除 | 净增 | 增删总量 | 结论 |\n|---|---:|---:|---:|---:|---:|---|\n| 生产 | 18 / 18 | 639 | 254 | 385 / 800 | 893 / 1500 | 通过 |\n| 测试 | 7 / 12 | 652 | 99 | 553 / 800 | 751 / 1500 | 通过 |\n| README | 1 | 13 | 7 | 6 | 20 | 按批准口径单列 |\n\n未发现本任务修改产品实现、`preflight.ts` 的自动重跑条件、Nightly、SessionPrompt/Runner、依赖版本或锁文件。新增的 `lint.ts` 有明确职责及需求依据。\n\n## Release verdict\n\n**BLOCK — R12，full-scope implementation audit。**\n\n- 阻塞项：**B-13、B-14、B-15、B-16、B-17**。\n- 文件及行数预算：通过。\n- 当前差分尚不能标记为 `verified`，不能进入最终合并提交。\n- 返工范围可以保持在既有 `syntax.ts`、对应测试文件及最终验收步骤内。返工后须按仓库政策重新进行完整实施审计。"
]
```
返工限B-13至17，沿用现有确认的能力绑定、恢复通道、CLI退出及全量盘点，不扩文件或规则域。

### R12 返工复验
完整差异 C:/Users/Lenovo/.local/share/opencode/tool-output/tool_26a104d9d001SiUCWkdvjcKTDe。仅在原绑定访问中允许动态下标的已知接收者参与判定，已解析构造器直接复用result，never归入无出口且未知不判为成功；真实CLI的await新增用例断言退出1。B13–16红绿、类型与格式见 D:/Temp/opencode/guard-r9/rework-directed.json，返工差分lint及路径预算见final-review-evidence.json。工程18个+639/-254、净385、合893；测试7个+664/-99、净565、合763。
B17：仓库根 bun script/guard/check.ts . --inventory --json D:/Temp/opencode/guard-r9/inventory-final.json --quiet 已执行完毕，退出1，非超时，存量判定详见该文件1–4、254979–255112、256280行起及rework-inventory.json。3621个源文件，await-in-loop 224、fallback 626、env-read 280、raw-process 52、fork-detach 2、sync-blocking 26；未提高基线。script/guard 内重跑 bun run test --preload F:/ML/PythonAIProject/Claude-Code/opencode/script/guard/leak-preload.ts，Bun 1.4.4原始终端末尾如下：

test\selection.test.ts 的夹具内预期失败由外层验证通过。

    159 pass
    0 fail
    712 expect() calls
    Ran 159 tests across 7 files. [436.01s]

### R12 实现审计 第5轮（本轮需求2/3，全范围） ses_d961b76b6ffesDEffNxuV06KMv
```json
[
 "## Blocking findings\n\nNo blocking findings.\n\n## Non-blocking findings\n\n无新增非阻塞项。上一轮 B-13 至 B-17 均已解决。\n\n## Follow-up\n\n产品存量防御逻辑整改、Agent 完成前否决、Nightly 调整、性能统计方法与阈值调整继续排除，不纳入本次交付。\n\n## Rejected speculation\n\n- 不要求扩展通用 Effect 解释器或推断任意未知外部函数。\n- 不要求增加任务登记、执行状态机、成功缓存、备用分析器或额外重试机制。\n- 不要求通过修改产品源码、提高基线或扩大规则豁免范围消除存量命中。\n- 不将未授权的远端 push、workflow dispatch 列为本轮必须执行的操作。\n- 不将 inventory 的存量违规退出1认定为正式差分检查失败。两者的执行目的和判定合同不同。\n- 保留已有无关暂存改动，不将其计入本次交付或要求撤销。\n\n## Requirement and traceability coverage\n\n审计对象为 `docs/plans/guard-strict-checks.md`，当前修订与批准修订均为 **R12**。\n\n固定基线：`4ea9d335e86c92f9baee97ce7060a1900d65197e`。\n\n本轮重新核对了原始18项要求、追加范围与预算约束、完整候选差分、26个任务文件的113个差异块、直接调用关系、既有测试及返工验证记录。相对上一轮，实际返工集中在 `syntax.ts`、`architecture.test.ts`、`guard.test.ts`，没有增加交付文件。\n\n### 上轮阻塞项复核\n\n| 编号 | 复核结论 | 直接证据 |\n|---|---|---|\n| B-13 | **已解决** | ",
 "`script/guard/syntax.ts:466–476` 保留动态下标表达式中已知接收者的能力判定；`script/guard/test/architecture.test.ts:81–82` 覆盖全局及导入的 process。完整 inventory 实际记录了 `variable.ts:37` 和 `integration.ts:301,390`。 |\n| B-14 | **已解决** | `script/guard/syntax.ts:306–308` 将已经解析的模块来源交回现有结果分析；`script/guard/test/architecture.test.ts:113–121` 验证直接传入 `Effect.succeed`、`Effect.fail` 的不同结果。 |\n| B-15 | **已解决** | `script/guard/syntax.ts:322,350–355` 将 `never` 归入无成功及无类型化失败出口，未知结果在应用 `ignore` 前结束判定。返工原始记录覆盖 `never.pipe(Effect.ignore)` 及生成器不可达返回值。 |\n| B-16 | **已解决** | `script/guard/test/guard.test.ts:79–89` 同时断言新增违规规则名称、退出1和存量继承退出0。恢复旧 `warn` 等级将直接使新增违规断言失败。 |\n| B-17 | **已解决** | `D:/Temp/opencode/guard-r9/inventory-final.json:1–5,254979–255112,256280` 及 `rework-inventory.json` 确认当前实现完成3621个源码文件的存量盘点，执行未超时，完整 findings 已生成。 |\n\n上述返工均沿既有责任入口完",
 "成，未增加新的规则域、生产依赖、配置开关或调度机制。\n\n### 原始18项覆盖\n\n| 用户编号 | 实施审计结论 |\n|---|---|\n| 1 | `await-in-loop` 保持原有检测逻辑，等级改为 error；新增退出1、存量继承退出0均有敏感验证。 |\n| 2、3 | 根 lint、提交检查及 CI 复用正式 check 入口；可信配置、候选配置、双快照、原生类型分析和 warning 拒绝均有对应路径。 |\n| 4 | 能力规则复用绑定及来源解析，模块状态采用 AST；动态环境下标读取、导入别名、解构、转发和同名对象已有对照。 |\n| 5 | 原位函数按文件与函数身份独立比较，完整实现按一对一关系继承额度；复制及跨文件抵消受到约束。 |\n| 6、7、9 | 解构取值来源、默认值副作用和项目声明快照均由现有分析入口处理，语义报告限定于受检目标。 |\n| 8 | 成功构造器、导入恢复函数、直接传入构造器及管道最终通道使用统一判定；保留失败传播、缺陷、中断与永不完成的区别。 |\n| 16 | 本地成功缓存已删除，未履行的正式检查不能凭关闭、延期或执行异常放行。 |\n| 18 | 静态 full 不降级，旧图缺失或变更的已选测试保留，原失败记录 null、失败测试重新入选及真实路径处理保持。 |\n| 19 | 继续复用公共计划，删除 Linux Guard 自测和 llm 重复执行，保留原有资源检查及重跑步骤语义。 |\n| 20、21 | PR、Preflight、push 均使用选定 policy 的采样器、预算及汇总器；补齐直接输入与配置触发，删除采样后强制清绿。 |\n| 22 | 正式 merge 检查实际测量场景及必测指标，保留原崩溃退化判定，未扩展结果协议。 |\n| 23 | 真实 renderer 的 FRAME 与统计追加顺序已经核对，驱动采集实际完成",
 "帧工作耗时。 |\n| 25 | cleanup 删除直接吞错的 `\\|\\| true`，既有日志及可选资产合同保持。 |\n| 26 | 实际 hook、Gate、插件、Preflight 工作流脚本及完整存量盘点均有验收记录，最终正常提交留在实施审计通过之后执行。 |\n| 追加反馈归属 | Agent 接收实际规则违规及测试失败，检查器执行异常沿现有用户通知出口处理；未修改 SessionPrompt/Runner。 |\n\n### 验证证据复核\n\n| 验证 | 结果 |\n|---|---|\n| 返工前定向失败 | 2个用例失败，退出1，覆盖动态环境读取及直接传入恢复构造器的缺失行为 |\n| 返工后能力与 Effect 定向测试 | 2 pass、0 fail、49 assertions |\n| 返工后 await 定向测试 | 1 pass、0 fail、3 assertions |\n| 返工后类型检查及格式检查 | exit 0 |\n| 原完整 Guard 回归原始记录 | 159 pass、0 fail、708 assertions |\n| 返工后完整回归 | canonical §26 收录终端末尾：159 pass、0 fail、712 assertions，436.01秒 |\n| 正式根 lint | exit 0，54条规则、9458次存量命中，新增违规0 |\n| 返工涉及的3个文件 lint | exit 0，新增违规0 |\n| 当前完整 inventory | 3621个源码文件，正常完成存量盘点，退出1、未超时 |\n| 真实 commit-msg | 新增 await 违规退出1，合法修改退出0 |\n| 仅 lint 配置修改 | 可信规则通过，无效候选配置被拒绝，有效配置通过 |\n| 插件反馈归属 | 退出0、1、2及启动异常具有对应验证记录 |\n| 远",
 "端 Actions | 未执行，不作为已通过结果 |\n\n本轮直接检查了返工定向结果、完整 inventory、正式 lint、实际 hook 和插件验证记录。返工后的完整回归数字取自 canonical §26 收录的终端输出；本轮未重复运行重型回归。\n\n完整 inventory 中已核实的部分存量计数：\n\n| 规则 | 存量命中 |\n|---|---:|\n| `await-in-loop` | 224 |\n| `fallback` | 626 |\n| `env-read` | 280 |\n| `raw-process` | 52 |\n| `fork-detach` | 2 |\n| `sync-blocking` | 26 |\n| `unneeded-guards` | 623 |\n\n这些计数用于确认候选规则实际覆盖现有源码，未通过提高 `baseline.json` 或修改产品逻辑消除存量。\n\n## Primary-path and fallback verdict\n\n**通过。**\n\n职责划分符合 R12：\n\n- Gate 负责检查调度和履约结果。\n- check 负责受检范围、源码快照及差分判定。\n- lint 负责唯一的原生工具适配、依赖投影和诊断转换。\n- syntax 负责绑定来源、能力识别及 Effect 恢复通道。\n- shape 负责函数度量，semantic 负责类型及条件事实分析。\n- 公共计划负责选测和性能触发，基准采样与汇总沿既有职责执行。\n- 插件仅决定现有检查结果的反馈对象。\n\nB-13 至 B-15 的返工直接修正原有来源与出口判定，没有构造第二套检测算法。未发现新增备用成功路径、伪造成功结果、持久状态、异常兜底放行或职责转移。\n\n原有自动重跑、基准复测、可选覆盖率图及正常延期合同保持。新增诊断行为仍局限于既有插件反馈出口，未发现超过诊断预算",
 "的修改。\n\n## Code quality verdict\n\n**通过。**\n\n相对固定基线独立核算的累计预算如下：\n\n| 类别 | 文件数 | 新增 | 删除 | 净增 | 增删总量 | 结论 |\n|---|---:|---:|---:|---:|---:|---|\n| 生产 | 18 / 18 | 639 | 254 | 385 / 800 | 893 / 1500 | 通过 |\n| 测试 | 7 / 12 | 664 | 99 | 565 / 800 | 763 / 1500 | 通过 |\n| README | 1 | 13 | 7 | 6 | 20 | 按批准口径单列 |\n\n相对上一轮，生产文件数及生产增删总量均未增加，测试净增12行。\n\n新增 `lint.ts` 具有明确的原生适配职责。返工沿现有分析函数完成，没有增加生产模块、公共接口、依赖、额外任务系统或重复状态管理。\n\n固定基线已有的依赖预热测试仍保留。未发现本次任务修改产品实现、自动重跑条件及次数、Nightly、SessionPrompt/Runner、性能统计方法、性能阈值或锁文件。\n\n## Release verdict\n\n**APPROVE — R12，full-scope implementation audit。**\n\n- 阻塞项：**0**。\n- 新增非阻塞项：**0**。\n- 上一轮 B-13、B-14、B-15、B-16、B-17：全部解决。\n- 生产及测试文件、净增、累计增删预算：全部通过。\n- 审批版本：`docs/plans/guard-strict-checks.md`，准确版本 **R12**。\n- 审批差分：`C:/Users/Lenovo/.local/share/opencode/tool-output/tool_26a104d9d001SiUCWkdvjcKTDe`，对应",
 "本次核对的26个任务路径。\n\n可以按仓库政策原样登记本轮独立实施审计结论，进入 `verified` 及用户已授权的单一完整提交阶段。保留正常提交 hooks 和无关工作区改动，不包含远端推送或 dispatch。"
]
```
R12 方案与完整实现均已批准；累计12轮方案、5轮实现，本次更新4轮方案、2轮实现。

### 首次本地交付（已撤回）
唯一提交 16c23078fb6f3552e5ab65d2698a40b632816f28，父版本 4ea9d335e86c92f9baee97ce7060a1900d65197e。26个路径与审计对象逐一匹配，原有9项暂存对象不变。工程18文件净增385、增删893；测试7文件净增565、增删763；README另计。正常pre-commit冻结安装无变更，commit-msg可信与候选检查分别32秒、5分29秒通过。原始输出 D:/Temp/opencode/guard-r9/commit-result.json。未推送，未远端dispatch。

### 2026-12-13 交付更新

按用户要求单独暂存存储提交 `4ea9d335e8` 的全部改动，以 `origin/dev1-smark` 的 `ee6d2adabb` 为父版本，将本计划与 Guard 实现合在同一笔提交。此前关于不提交计划、不推送的记录仅描述当时的交付范围。

执行一次正常推送，等待该提交的 Preflight 结果。通过后停止；若发现问题，只针对实际失败修正后重新提交并推送。

首轮 [Preflight #48998741577](https://github.com/SMARK2022/opencode/actions/runs/48998741577) 在候选规则解析 JSON 时失败。按 [Oxlint #28155](https://github.com/oxc-project/oxc/issues/28155) 的管道截断复现，使用现有 Node 运行 Oxlint CLI。原差分用例改为 3,000 条存量诊断，验证报告能完整读取，新增的一条仍阻断提交。

第二轮 [Preflight #49001252981](https://github.com/SMARK2022/opencode/actions/runs/49001252981) 候选规则通过，macOS 上 6 个快照用例失败。用目录链接复现后，统一按真实仓库根目录定位 workspace 依赖、配置和受检文件，保留快照独有文件和外部依赖的读取方式。

第三轮 [Preflight #49004878370](https://github.com/SMARK2022/opencode/actions/runs/49004878370) 因 macOS 运行器不足触发重跑。首次已删除临时分支，重跑时重复删除返回 422。清理步骤改为查询后仅删除精确匹配的引用，查询或删除失败仍保留原退出码。
