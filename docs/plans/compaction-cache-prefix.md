# Canonical Implementation Plan: Compaction 缓存前缀复用

> Status: verified
>
> Revision: R11
>
> Approved revision: R11
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户的立项指令及随后“仅实现Compaction的缓存命中”的限定，原文见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-01
>
> Fixed baseline: `4a160bef087afeb8261a0369ae1acee1215e9c68`

本文件是本项目唯一方案。旧 `cached-context-compaction` PR 和其他模板、归档方案不属于本项目。当前目标先发送包含tail的完整正常历史，仅遇上下文超限时去掉现有tail重试一次；手动入口整体传递当前模型及variant。保留已实施的正常system/tools、结构化历史、原摘要收尾和成本修复。初始固定基线不变；本轮增量从 `d906df6dd191baf681611e38ed0dc96038d17106` 计数，手写生产文件不超过10个，生成文件单列，所有本轮生产增删合计不超过140行。批准前只修改方案或运行TEMP隔离候选。

## 1. Verbatim Requirement

用户最初提出的行为：

> 下面我们发现这个对于让模型或者Agent赋予它进行Compaction的能力其实不是特别好，也就是不能让模型进行自主的这个Content的压缩，所以不应该去给它暴露一个工具专门负责压缩的这个逻辑，也就是Status啊Candidate啊这种逻辑不应该交给模型来处理，应该是由我们Harness来处理。所以按理来说这个PR可能就会有一点点不太需要，或者说它实现的逻辑有点过重了。那下面呢，你可以检查一下上游2.X的那一套分支，它里面其实做了一个非常简单的操作，把对应的Compaction的这个命令从System Prompt改成追加的形式，你可以看一下。也就是说现在我希望做一个操作，就是说，呃，做最小的修改，大概可能就一两个文件，或者说极个别的几个文件。然后修改的行数也可能尽量的短。然后按理来说就是之前所有内容都不变，然后只是在进行Compaction的时候，把对应的消息尾部去附加需要Compaction的这个模板啊等等一些逻辑，让它立即输出即可。所以你可以看一下，上游有对应的实现，你看一下我们本地如果要实现的话，大概要修改多少文件。

用户的立项和预算要求：

> OK，下面请你按照我们的逻辑进行立项。我限定你的修改生产代码行数控制在400行以内，同时大致的整体要求与之前一致，不要实现任何用户没有要求你增加的各种各样的分支逻辑，请注意这点。保持整体的实现改动克制，克制再克制，任何不在用户需求要求内的原文的内容，就比如说你可能想修改一个接线，但按理来说，比如说你想修改一个接线以及判断，判断在某些情况下怎么怎么样，但是用户没有说这件事情，那你就不得修改，请注意这点。

用户随后收紧范围，优先于此前讨论：

> 仅实现Compaction的缓存命中，也就是将Compaction的时候，原有的逻辑是System Prompt是一大段压缩的提示词。为了缓存命中，我们现在准备将这段提示词迁移到，在压缩的时候附加在整个Messages的末尾进行请求。当然，这个消息它不需要去落库，也不需要去怎么样，它本身仍然是符合以及保留成之前那一套逻辑，也就是之前是以System Prompt的形式去进行附加，现在我们是以追加消息的形式去附加。当然在compaction之后按理来讲这一段消息也自然会消失。当然最终的测试文件你不需要去约束什么什么消失啊什么什么怎么样。按理来说这些内容是自然而然的，是本来就是这样的。不要实现与此无关的任何用户没有要求的逻辑。

用户在 R2 提交后明确纠正了完整前缀的范围：

> ？有病吧，这部分要做啊，也就是要求一组messages在进行compaction的时候，前缀全部都是保持的

> 当然你不需要额外新建变量来储存，让compaction的组装逻辑遵从正常的messages组装逻辑即可

> 撤回commit，说的很清楚了，要求compaction逻辑下不要进行这种裁切

> 保持前缀命中

> 当然用户更换了agent和模型咋补要求

> 则不要求

用户随后用明确的切点例子说明范围：

> 就按理来说，本来就是我压多少东西，就是我要压缩哪些信息，那就把哪些信息去进行一个这个，作为前缀，然后去加一个 system，就加一个这个相应的 prompt，在后面不就 OK 了吗？就比如说，我有 A、B、C、D、E、F、G，然后我发现要压 F 及其之前的，那就把 F 后面追加对应的 prompt 不就 OK 了吗？G 留着嘛，不是本来 G 就是留着吗？就比如说 ABCDEFG、H、I、J、K、L、M、N，那我也可以比如说 B 前面的东西去给，也就是 A、B 再加上 prompt，然后压完之后把，压完之后按理来说 tail 的 start 就是 C 这个地方嘛。

> 这不是本来就是要求吗？前缀命中啊，我再说一遍，以前的消息是如何的？比如说 ABCDEFG，G的可能超50%，那就有这个东西啊，没有问题啊。什么叫已经是最后一步，请给出最终答复，这什么意思？什么叫请给？这这是，这是哪来的临时提醒？那如果有的话，按理来说要命中啊。假设你没有的话，那本身那你怎么去命中呢？你就命中不到了呀，就会有问题了呀。也就是 A 到 F 之间所有的原本的消息。就比如说，这样，我给你换一种方式讲。上一次，也就是上一个 message 的时候，我们进行了各种各样的一些消息。那下一个 session 要触发压缩了，OK，它不是先按照逻辑流程会先选 tail 的 start ID，选完 tail start ID 之后，那这个 tail start ID 之前的所有消息都要包含，后面再包含一个对应的压缩的一个提示内容。这样不就 OK 了吗？我已经说得很清晰了，走正常 message 的组装逻辑，走正常 message 的组装逻辑。你常规比如说用户发一条消息是怎么组装的，这个就怎么组装。

最新量化验收原文：

> 这个逻辑流程的测试其实很简单，按理来讲，就比如说，在测试的时候有一个完整的一个 session。那 session就正常去把它去消息追加追加追加追加，追加到，追加满的时候，按理来说它会触发 compaction。我要求 compaction的时候和 compaction 上一次之间的缓存命中率，或者命中量，或者说这个缓存的这条消息的这个缓存率不低于百分之八十。当然我指的是，比如600K的一个上下文。

> 或者说百分之八十五。

用户对验收口径的选择：

> 请求前缀可复用比例

该选项原文：

> 线上模拟约600K会话并自然触发压缩，对比实际组装的两次请求，要求至少85%的压缩输入属于一致的前缀，不调用付费模型。

本轮按请求前缀可复用比例 85% 验收：同一个 Session 经正常入口持续追加模拟消息，积累至约 600K tokens 后自然触发自动压缩，agent/model 保持不变。在既有测试入口捕获上一轮工作请求和本次压缩请求，以两者从开头连续一致的输入前缀占本次压缩总输入的比例衡量，门槛为 0.85。分母包含实际发送的选定前缀和压缩提示；原 tail 保留在会话中，未发送部分不计入。该项在线上 CI 运行，本地只运行已有小规模回归。验收使用捕获到的请求数据，不读取或伪造供应商缓存命中用量，不要求真实模型凭据。

上述选界前缀与模拟验收是历史授权。最新要求改为完整历史优先、超限后才去tail；保留同一正常组装、临时提示和原留尾收尾。最新真实验证不再把模拟共同前缀比例表述为供应商实际缓存命中率。用户更换agent/model时不要求缓存命中，不新建上一请求副本或缓存状态。

用户已在追加实现复审问题中选择“允许追加一轮 (Recommended)”，允许修正后再进行一次全范围实现复审，400 行和不新增测试的约束保持。

用户随后在“追加方案审计”问题中选择：

> 允许追加1轮 (Recommended)

所选项说明为“审计R7完整方案，通过后继续实施；保留400行上限、不新增测试用例和文件、线上600K/85%验收。”因此允许第七轮完整方案审计；原有追加一轮实现复审授权保持。

实施期用户补充原文：

> 断言数量保持克制，整体测试数量增加不得超过9个测试。

当时实施仍按已批准的既有用例范围进行，目标新增0个用例，未使用放宽额度；后续成本验证和最新模型传递的测试授权见下文。

用户明确最终执行顺序：

> Preflight我已经说过很清楚了，你要使用Push，我再说一遍，Push才能触发Preflight。

> 先审计，审计完没问题，Commit Commit完之后进行HTTP测试以及Push，也就是先Push，Push的同时它会进行preflight，同时在本地进行HTTP加API测试就OK了。

R8独立实现审计通过后，本次提交被权限检查以先前单次授权已使用为由拒绝；未执行提交。随后用户对以下操作明确选择“授权本轮提交与推送 (Recommended)”：

> 是否授权提交当前已审计的 R8 改动，并普通 Push 触发 preflight，同时运行本地完整 HTTP/API？若 preflight 通过，再普通 Push 发布同一候选；全过程保留 hooks，不 force push。

该授权只覆盖当前本任务7个改动文件及同一候选的上述推送流程，其他人的暂存内容保持。

提交门禁报告 `prompt.ts` 净增 106 行超过单文件 100 行后，用户选择“允许现有规模例外 (Recommended)”。授权仅使用已有 `Guard-Allow-Large` 提交说明，保留已审计的生产增删 398 行；Guard 规则及 hooks 保持。

线上发现两处实际失败后，用户选择“追加两项复审 (Recommended)”，授权再进行一轮完整方案审计和一轮完整实现审计；当时400行、测试新增不超过9个、Guard和性能阈值保持不变。新增方案审计额度已用于R8第八轮，实现复审额度已用于R8第五轮；最新生产上限420见后续原话。

用户随后强调：

> 有个问题，如果有退化的话，那说明你的问题，而不是基线的问题。所以如果是你新引入的问题，你应当检查并且调整。如果不是你引入的问题，那按理来说它不会发生退化。

用户选择“手动也保持完整前缀”，随后更新预算与证明要求：

> 最多一共给你420行的预算。我认为当前进行compaction的时候应该很清晰很简单呐，就是直接复用system那条路线不就OK了吗？你非得去搞那么麻烦干什么？当然，如果这个东西它真的有退化，那我能够去接受必要的退化。但我不是能够特别接受那种，你没有考虑详细清楚，但是就引入了一些额外的不该有的这种退化。我觉得你应该是把逻辑搞复杂了。按照正确的逻辑的话，我不认为当前会有这么大的一个问题。

> 然后与此同时冷启动的话，我能够理解说整体的这个system的加载会造成退化。但你如果说这部分加载会造成退化，那请你证明，去掉对应的依赖之后，你的所设计的各类东西是没有任何的退化。否则我仍然只能认为你所引入的逻辑产生了退化。

因此先做基线/候选与冷依赖/已加载依赖的匹配对照，区分必要初始化成本和新增组装成本。该归因实验不授权移除生产依赖、跳过引用、修改 Guard、修改性能阈值或跳过 push hook。手动和自动的完整前缀要求保持。

本轮 GOAL 原文还明确最终交付：

> **目标终态**：<verified-implementation-and-commit>

按最新顺序，先完成独立实现审计，通过后只提交本项目路径；Commit 后 Push 触发现有 preflight，同时本地运行完整 HTTP/API。全部验收通过后才标记 verified/complete。保留无关 index/worktree 内容，不 amend、不跳过 hook。

本地提交 `5238b8bbb42f860b5de00bffe233f26c3b876aaf` 已按用户要求通过 soft reset 撤回至固定基线，全部文件改动保留，其他 agent 的暂存 blob 未改变。

沿用的验证限制：

> 只允许在现有基础上改动，不允许新增测试和测试文件，可以改基线

此前已明确、且本次“整体要求与之前一致”沿用的两项验证要求：

> 你怎么都不在本地跑完完整的http测试验证就推送呢？每次都这样

> 你自己去量一下，你自己去检查一下行数，每一行的这个长度。行数长度的平均值，新的平均值，也就新增内容的平均值不得超过旧内容平均值的1.2倍。旧内容指的是旧文件状态的每一行长度的平均值。注意这个每一行长度平均值包括空行，包括任何注释等等内容，也就是整个文件字符数除以行数。

| ID | 本次需求及原文锚点 |
| --- | --- |
| R1 | Harness 触发和控制压缩，模型仅输出摘要：“Status啊Candidate啊这种逻辑不应该交给模型来处理”。 |
| R2 | 只修请求组装以复用缓存前缀：“仅实现Compaction的缓存命中”“附加在整个Messages的末尾进行请求”。 |
| R3 | 其余既有行为保持：“之前所有内容都不变”“保留成之前那一套逻辑”。 |
| R4 | 临时请求消息自然结束：“这个消息它不需要去落库”“测试文件你不需要去约束什么什么消失”。 |
| R5 | 生产增删合计 <=420，最新原话：“最多一共给你420行的预算”。 |
| R6 | 禁止附加策略：“不要实现任何用户没有要求你增加的各种各样的分支逻辑”。 |
| R7 | 优先沿用既有测试；最新上限为“整体测试数量增加不得超过9个测试”，断言保持克制。 |
| R8 | 完整 messages 前缀保留：“一组messages在进行compaction的时候，前缀全部都是保持的”“compaction逻辑下不要进行这种裁切”。 |
| R9 | 复用正常组装，无新存储：“不需要额外新建变量来储存，让compaction的组装逻辑遵从正常的messages组装逻辑即可”。 |
| R10 | 用户更换 agent/model 时不要求缓存命中：“当然用户更换了agent和模型咋补要求”“则不要求”。 |
| R11 | 沿用选定边界，仅上传其前缀：“选完 tail start ID 之后，那这个 tail start ID 之前的所有消息都要包含”。 |
| R12 | 约 600K 模拟会话自然触发自动压缩，请求前缀可复用比例 >=85%：“或者说百分之八十五”；用户明确选择“请求前缀可复用比例”。 |
| R13 | 手动也保持完整前缀；修复自己引入的多余成本，并用依赖已加载的对照证明剩余逻辑没有未解释退化。原话：“去掉对应的依赖之后，你的所设计的各类东西是没有任何的退化”。 |

### 最新两项核心需求与预算

> 最近这个N条消息给它附加上去。然后这个条数的话，你直接根据tail一推断就OK。就是那个提示词里面可以看一下说我们最近这个N条消息将会被附加在你的compaction之后组成新的上下文。

> 对，就这么简短一句话。然后同时这个我指的这个提示词指的是说这个我们在compaction那一段的时候，然后有这么一段。然后如果第一次加上这个tail，它请求overflow了呀，或者什么什么样。按照逻辑来讲，第一次降级应该是先把tail摘除掉去进行请求。请注意这个逻辑。同时按理来讲，如果compaction的时候不包括对应的这个tail的内容的话，那就不需要附加我刚刚说的那段提示词，也就是相应的提示词逻辑跟刚刚一样。

> 自动压缩是复用上一条，这个就是压缩之前的最后一条。最后一条消息的对应的模型以及模型的变体。如果我们手动压缩的话，那就使用当前用户所选择的模型以及模型变体。

> 用户配的那就按照用户的来呗！你非要自己去移除掉一些我没有说的逻辑干什么？当然，如果compaction agent默认是有值的，那就不要让它这么做。就是默认情况下，如果compaction agent用户没有手动配置，那就不需要去完全覆盖。

> 有继承，那你甚至就不如直接让相应的继承上一个。反正你自己看哪个修改最简短，哪个修改最具鲁棒性且能复用当前的逻辑方向。

> 你要传就一块直接传完就OK了。

> OK，那我的限定是，你的生产代码修改数不得超过10个文件，生产代码增删行数不得超过120行，测试代码修改文件不得超过4个。如果即使要去做测试的增加，那你增加的测试数量也不得超过3个。同时按照相应的Workflow流程继走。仍然要保持你对应的行长啊等等各种各样的一些东西。同时你应该更多关注于代码质量，并避免引入用户不需要的各种各样的一些逻辑。

确认当前没有压缩失败后继续前移tail的既有实现后，用户明确继续：

> 那没有问题，那没事，这个我就不管，就正常context overflow error就OK。继续完成相应的任务。就是这一块东西你不需要去碰，只需要去让我们当前的逻辑在当前的层，或者在Compact业务层里面，让它去具有一次自动前移并重试的，就是自动裁切掉tail并重试的这套逻辑。同时应当为后面可能引入的这种tail的前移创造业务的构建空间，就是说你不要把你的业务层直接重试逻辑直接包裹在一个非常之后难扩展的一套逻辑下，所以请你注意这点。然后相应的生产行数的修改限制我给你上调到140行。修改测试代码，就是生产代码的修改文件数不得超过10个。继续进行完整任务。当然你不需要去实现对应的超限之后的自动迁移，或者说等等，为它去创造任何新的接口。你只需要去避免你的业务之后完全跟它相冲突即可。

用户在明确说明“9个手写生产文件、2个生成SDK文件；生产增删仍全部计入140行”的计数问题中选择：

> 生成文件单列

> 我再重新复一遍，用户的需求就那核心的两个，不要去扩张用户不需要的一些逻辑内容，请注意这点，不要引入用户没有告诉你的具体的一些细节，不要把你自己所引入的细节当成用户的要求，那既然有一些东西不是用户的要求，你就不需要去做。

R9审计后，用户对“是否允许本轮再做最多2轮方案复审和2轮实现审计；生产仍限10个手写文件、140行，测试仍限4个文件、3个新增用例”选择：

> 允许继续审计 (Recommended)

第十、十一轮已用完追加方案复审；第六轮完整实现审计已用第一轮追加额度，尚余1轮实现复审。旧轮次记录全部保留。

> 按理来讲，APP与web层不是完全的生产分支，所以你应当保持最小修改，兼容对应逻辑即可。避免交代修改，我再重复一遍，避免過度修改。

App/Web仅保留当前模型引用的交付及原可选参数合同；不修改其共享同步、公共Native协议、响应兼容或模型选择状态管理。

用户对“SDK自动生成的两行平均行长为旧生成文件的1.344倍，是否允许生成代码按原生成器格式验收；6行仍全部计入140行”选择：

> 保持生成器格式 (Recommended)

生成产物按原生成器格式验收；手写生产与测试继续遵守1.2倍均长限制。此项仅确认生成排版口径，生成命令及产物不变。

R11通过独立实现审计后，提交调用被权限预检拦下，尚未执行git或hooks。用户对“提交本次审核通过的17个文件，并将当前dev1-smark分支推送到origin，按约定运行preflight和完整HTTP/API验证；其他未提交暂存内容保持原状”明确选择：

> 授权本轮提交与推送 (Recommended)

| ID | 当前生效的补充要求 |
| --- | --- |
| R14 | 正常压缩先带完整tail，在原模板末尾追加一句N条消息保留说明；仅上下文超限时去tail重试一次，不带该句；第二次失败保持现有错误出口。此项替代R11的“首发只上传head”，并明确授权这一个业务内恢复分支。 |
| R15 | 自动沿用触发压缩的工作请求模型及variant；手动整体传入用户当前选择；保留用户显式compaction模型配置，默认agent没有模型或variant。 |
| R16 | 本轮增量生产增删不超过140行，手写生产文件不超过10个，生成文件单列但行数计入；修改测试文件不超过4个，新增用例不超过3个；手写生产与测试新增行均长<=旧文件1.2倍，生成产物按用户确认的原生成格式验收。 |
| R17 | 私有尝试函数接受本次请求或tail参数，现有业务层决定是否调用第二次；不新增未来接口、状态机、多级缩减、兼容分支或缓存。 |

## 2. Explicit Non-Goals

- 不恢复旧 PR 的压缩工具、status/candidate/propose、历史检索工具及其协议。
- 不改触发阈值、留尾预算、摘要输出章节、滚动更新规则、用户模型配置、权限规则或错误分类。正常上传已有的模型适配、媒体处理和工具输出边界继续由原owner处理；删除摘要上传中的再次裁短和历史压平。
- 除R14明确要求的一次去tail重试，不添加摘要格式门禁、补交摘要、多级缩减、文本化降级、备用模型或兼容开关。
- 不为临时指令分配持久消息 ID、写数据库、发布业务事件、注册清理或建立跨请求状态。
- 不新增“消息消失”、落库、清理、取消、OAuth、异常输入等测试要求或断言；原有无关断言保留。
- 不修改Guard判定规则、现有预算数值、CI workflow、存储Schema或插件hook Schema。HTTP/SDK仅复用已有完整模型引用的字段，补齐手动入口的传输；原冷/暖基准保留，不新增基准。
- 不改普通工作请求的业务判断，不顺带清理邻近代码，不以改写排版、加长代码行来降低行数。
- 不保存 lastRequest/lastMessages，不增加缓存槽、跨请求数组或用于模型/agent 切换的判断开关。切换例外约束验收范围，不形成新运行时分支。

## 3. Repository Context

| Source | 对本项目的约束 |
| --- | --- |
| `AGENTS.md` | 最小修改，优先已有函数；包目录运行测试/typecheck；Core 与 V1 各自拥有运行流程。 |
| `CONTEXT.md:7-32,99-107,130-135` | System Context、Session History、Context Epoch 是不同数据；只改变发给模型的请求组装。 |
| `docs/agents/domain.md`、`docs/adr/README.md` | 共用根域模型；ADR 索引没有额外的压缩策略要求。 |
| `packages/opencode/AGENTS.md`、`packages/opencode/test/AGENTS.md` | Effect 服务和原测试夹具风格；不重建测试基础设施。 |
| `packages/opencode/src/session/llm/AGENTS.md` | provider 编码由现有 LLM 适配器处理，本项目不下沉到协议层。 |
| `.opencode/policy/first-principles-engineering.md` | 用户原文优先；无证据不加边界；未获当前版本独立审计批准不得实施。 |

固定基线为实施 R1 前的 `4a160bef087afeb8261a0369ae1acee1215e9c68`。本轮计算包括此前保留的本项目改动，不随共享分支后续提交移动基线。现有暂存的 `.opencode/plugins/guard.ts`、其他计划和工作区配置不属于本项目。

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `core/src/session/compaction.ts:171-194,233-255` | 历史中间候选证据：原 selector 计算 head/recent，曾上传完整 request.messages；当前已有 retained 边界。下文包路径均以 `packages/` 为前缀。 | observed |
| `core/src/session/runner/llm.ts:226-235,343-416,819-864` | 历史中间候选证据：手动曾传空 notice；当前已共用正常 system 准备。 | reachable |
| `core/src/session/runner/to-llm-message.ts:152-240,281-315` | 正常消息转换的唯一实现，包括工具结果、媒体、原摘要与当前正常 decide 选择。压缩复用该结果，不再选择第二遍。 | reachable |
| `opencode/src/session/compaction.ts:289-309,352-398,496-623,625-704,855-884` | V1 选窗、插件、摘要模型、processor 和 run/process 两层入参。 | reachable |
| `opencode/src/session/prompt.ts:1602-1619,2134-2296,2359-2369` | 两处生产 run 调用；普通请求已经持有工作 agent、system、工具与消息块。 | reachable |
| `opencode/src/session/llm.ts:35-58,110-117`、`llm/request.ts:58-124,223-225` | agent.prompt 进入 system；工具表还经过原权限过滤和排序。 | reachable |
| `opencode/src/agent/agent.ts:318-331`、`agent/prompt/compaction.txt` | V1 专用压缩指令和原 compaction 配置。 | reachable |
| `opencode/src/session/tools.ts:89-118`、`processor.ts:713-715,1186-1198` | processor 的 execute 包装先进入原 summary 检查，再调用原执行器；本项目不另加拦截。 | reachable |
| `opencode/src/session/system.ts`、`core/src/session/context-epoch.ts` | 现有 System Context producer；不新增另一套基线或持久状态。 | reachable |
| `core/test/session-compaction.test.ts:15-45`、`core/test/session-runner.test.ts:2730-2833` | 已有模板、手动压缩与自动压缩用例。 | observed |
| `opencode/test/session/compaction.test.ts:2417-2483,2575-2641` | 原用例明确要求把历史压平为一条 user，需要同步目标请求结构。 | observed |
| `opencode/test/session/prompt.test.ts:1883-1922,1976-2025` | 已有真实 SessionPrompt 入口和 HTTP LLM server 夹具；承接生产准备路径的前缀验证。 | observed |
| 两包 `package.json` | 原脚本均已有 30 秒测试时限和 typecheck；无需修改。 | observed |
| 上游 `8fc93e6ee4056f04e2d0b102a4abe299f4c18760` | 去掉专用 compaction system 并复用上下文；4 个生产文件 +236/-176，还包含本项目不采用的策略。 | observed |
| 上游 `1417976257a793df07a1b6b0e4d946f58845c5e4` | 在请求准备后追加 user 指令；生产 +9/-9，仅借鉴追加位置。 | observed |
| `opencode/src/session/prompt.ts:2108-2127,2157-2167,2221-2343` | 当前正常消息装饰、插件、转换块缓存、Context Epoch 更新与最后一步消息的生产位置。 | reachable |
| `opencode/src/session/reminders.ts:13-104`、`context-epoch.ts:96-122` | 复用正常提醒和更新位置，不能只转换 raw history 而漏掉正常请求内容。 | reachable |
| `core/src/session/runner/to-llm-message.ts:138-172`、`runner/images.ts:19-35` | assistant 首块已有源 ID，tool result 随其后；system 转换漏了已有源 ID；图片归一化保留消息身份及条数。 | reachable |
| 隔离 preload probe | 在已有 Core 手动入口用例内临时比较正常消息前缀，实际 1 fail；没有修改仓库测试。 | observed |
| `opencode/src/session/prompt.ts:1719-1788,2194-2230,2303-2378,2455-2460` | 消息装饰、完整转换块、日期更新和末尾附加内容；本轮恢复普通装饰路径的原位置和 dirty boundary。 | reachable |
| `opencode/test/lib/llm-server.ts:671-719,743-753` | 已有匹配回复及完整 HTTP 请求捕获，不需要新测试服务器。 | observed |
| `D:/Temp/opencode/compaction-r6-probe.ts`、`compaction-v1-probe.ts` | 仅临时脚本/内存投影；R7_PROBE 仅为临时脚本开关，Git 实测本轮候选 399 行。小规模前缀对照及插件插入问题的 red/green 见第 18 节。 | observed |
| `opencode/src/session/session.ts:523-526`、`core/src/session/info.ts:22-190` | `get` 默认投影请求用量；新手动 prepare 只消费基础 Session 信息，已有 `request:false` 能避免无用的统计查询。 | observed |
| `opencode/src/session/message-v2.ts:1726-1799`、`core/src/session/compaction-boundary.ts` | manual 只消费 proof.boundary，完整 proof 还读取并压缩全部窗口行；改用相同 `CompactionBoundary.latest` 和相同 JSON 编码。 | reachable |
| `core/test/session-runner-message.test.ts:258-332` | 线上失败为既有完整 system 消息断言缺少现在保留的 ID；单例已实际 red。 | observed |
| `script/guard/bench/harness.ts:188-240`、`opencode.ts:323-335,431-491`、`budgets.ts:18-41` | 原 A/B 各样本启动新进程；添加单独暖机样本前准备步骤，不改变冷样本采样或任何预算数值。 | observed |
| `D:/Temp/opencode/compaction-causal-probe.ts`、`compaction-r8-probe.ts` | 复用既有真实手动入口做匹配诊断；R8 候选及计量夹具仅在 TEMP 内存验证。 | observed |
| 上游 `v2.4.3` / `4e517ca4987fd57daffef1b47dd16c31c165b114` 的 `packages/core/src/session/compaction.ts:481-580,648-736` | 完整历史先发以复用缓存，keepID独立保留tail；这里只采纳用户明确要求的一次去tail，不搬入上游文本化/多级缩减。 | observed |
| `D:/Temp/opencode/decorlights-routed-*`、`decorlights-full-prefix-*` | 同一真实历史和OAuth路径的完整请求捕获；裁尾方案缓存16,128/234,755，取消发送前裁尾后246,656/251,353。 | observed |
| `opencode/src/server/routes/instance/httpapi/groups/session.ts:106-110`、`handlers/session.ts:439-446`、`tui/src/routes/session/index.tsx:1190-1195` | 手动variant未进入现有schema及请求映射；UI选择并不必然已持久化到Session。 | observed |
| `opencode/src/acp/service.ts:518,576-582`、`app/src/pages/session/use-session-commands.tsx:324-327`、`app/src/utils/server-compat.ts:277-283` | 其他已存在的手动入口；同步传递当前完整模型引用，不新增兼容路由。 | reachable |
| `schema/src/v1/session.ts:388-392`、`sdk/js/src/v2/gen/sdk.gen.ts:4389-4411` | 已有User.model含variant，SDK发送有字段白名单，需正常生成同步。 | observed |
| `opencode/src/agent/agent.ts:318-332,383-384` | compaction默认没有model/variant，用户显式模型覆盖须保留。 | observed |
| `app/src/utils/server-compat.ts:86-90`、App已发布Client的`session.switchModel/compact`；`protocol/src/groups/session.ts:220-233,257-269` | Native压缩API从持久Session取模型；现有switchModel接口已支持整个引用，不需给compact新增请求体或兼容路径。 | reachable |
| `core/src/session.ts:490-509`、`core/src/session/runner/llm.ts:823-834,868` | switchModel通过原事件更新Session，manual runner复用其当前model/variant解析。 | observed |

## 5. Current Behavior

```text
Harness 触发 -> 正常 system/tools/messages -> 发送前按原tail切片
            -> LLM 输出文本 -> 原摘要、留尾与收尾
```

固定基线的Core摘要请求没有继承工作system/tools，V1使用专用compaction system；两代都把原历史压平成文本并再次截短工具结果。已提交版本恢复了正常结构化历史与system/tools，但首发仍去掉tail；当前改为完整历史先发，并仅在明确超限后复用该切片。

固定基线自动压缩隔离用例只有1个估算token的共同前缀；结构化投影已经修复该问题。真实DecorLights会话暴露了共同前缀与供应商缓存用量的差异，已完成只改变发送范围的配对验证。手动准备已使用 `request:false` 和同源boundary查询，保留这些减少无用工作的修复；冷启动的正常system/引用服务初始化仍有此前已记录的性能失败。

临时模型请求本来就不是用户消息入箱入口。原 marker、摘要、用量、memento、file evidence、Context Epoch 和失败处理保持其既有 owner。

## 6. Supported Input Domain and Reachability

| Input | Producer / path | 已有保证与 owner | Classification |
| --- | --- | --- | --- |
| Core 自动/overflow | runner 交付 request -> compaction | 请求已按所选 agent/model 准备；已有选窗与重试负责边界。 | reachable |
| Core 手动 | `SessionV2.compact` -> runner maintenance | 已有独占维护入口；从现有会话数据准备参数，不能进入普通执行循环。 | reachable |
| V1 自动/overflow | prompt handle 返回 compact -> compaction.run | 同一作用域已有普通请求字段和工作消息块。 | reachable |
| V1 手动 | `SessionPrompt.compact` -> compaction.run | 保留原 exclusive 边界，在原准备位置使用现有 model/agent/system/tools producer。 | reachable |
| 前次摘要、插件提示 | 既有 history 与 compacting hook | 保留原 hook 协议及替换/追加含义；指令正文仅进入末条消息。 | reachable |

支持域增加用户明确要求的“首个摘要请求上下文超限”和“手动选择variant”。网络故障、取消、第二次超限和原留尾收尾仍由原有路径负责。

## 7. Required Invariants

| ID | Behavioral invariant | Requirement | Existing test |
| --- | --- | --- | --- |
| I1 | 压缩仍由 Harness 发起，结果仍是原文本摘要。 | R1/R3 | 两包已有 compaction 用例 |
| I2 | 首个摘要请求使用完整正常消息，再追加末条指令和tail数量说明；原system/tools、角色、顺序、正文、媒体及正常更新保持。 | R2/R8/R9/R14 | 既有入口完整前缀比较、真实缓存捕获 |
| I3 | 原selector负责留尾及降级切点；首发上下文超限后去tail再发送一次，不带数量说明；第二次超限沿原失败出口，网络故障不触发切片。 | R3/R14/R17 | 既有manual/overflow用例及原错误回归 |
| I4 | 仅请求局部构造和一次明确授权的业务重试；无新持久化、缓存、格式门禁或未来接口。 | R4/R6/R17 | 差异审阅；不新增生命周期断言 |
| I5 | 本轮生产增删<=140、手写文件<=10，生成文件单列；修改测试文件<=4、新增用例<=3；新增行均长<=旧完整文件1.2倍。 | R16 | 固定基线全量差异及本轮增量分别统计 |
| I6 | 用户切换 agent/model 后沿用正常请求的新组装结果，不保存旧请求以强行命中。 | R9/R10 | 原切换用例继续验证正常行为，不新增跨模型命中断言 |
| I7 | 同一 Session 正常追加至约 600K tokens 并自动压缩，压缩请求与紧邻的上一轮实际工作请求具有至少 85% 的连续共同输入前缀；按输入规模计量，分母包含末尾压缩指令。 | R12 | 改造既有自动压缩集成用例，在线上 CI 验收 |
| I8 | 不增加准备阶段不消费的查询；依赖已加载后的剩余成本须用同机、同输入条件的 A/B 数据核对，原冷启动结果继续报告。 | R13 | 线上 compact 与 compactWarm；暖机完成后才采样的单个确定性夹具测试 |
| I9 | 自动沿用本turn已选定的model/variant；手动把客户端当前模型引用整体交付；用户显式compaction模型覆盖保持。 | R15 | 原自动variant用例、App两协议序列化用例和TEMP完整HTTP证据 |

## 8. First Divergence and Root Cause

| Invariant | First divergence / origin | Owner | Proof |
| --- | --- | --- | --- |
| I2 | Core 在 `.stream(LLM.request(...))` 重建摘要请求，丢掉工作 system/tools。 | Core compaction | `compaction.ts:303-310` |
| I2 | V1 使用 compaction agent 的 system 和空工具表。 | V1 compaction 请求组装 | `compaction.ts:599-605`；`llm/request.ts:68-75` |
| I2/I3 | 当前首发固定去tail；截短请求未复用此前完整输入的缓存。该切片应仅在首发超限后使用，持久留尾仍由原selector确定。 | 两处compaction | 真实6.87%/98.13%对照；当前两代在摘要超限响应后均未执行所要求的重试。 |
| I2 | 固定基线 V1 在选定 head 上使用专用 transform/serialize/truncate，改变正常请求表示。 | V1 compaction 与 prompt 准备边界 | 固定基线自动压缩请求共同前缀比率 0.0027%；正常路径与摘要的消息生产者不同。 |
| I2 | Core 手动 system 使用空 notice；V1 手动使用 marker 的 tools/格式，未继承真实工作用户的格式准备。 | runner/prompt 请求 producer | Core `runner/llm.ts:832-836`；V1 `prompt.ts:1621-1663`；既有手动 HTTP 用例的格式夹具实际缺 StructuredOutput 定义。 |
| I8 | 新手动 callback 调用默认 `sessions.get` 生成未使用的请求账本投影；只取 boundary 却构建整个窗口 proof。 | V1 新增 manual prepare | `session.ts:523-526`、`message-v2.ts:1726-1799`；TEMP 分段计时把约44ms 定位到 Session.get，改用已有基础读取后约0.6ms。 |
| I9 | 手动SDK字段白名单、HTTP字段和handler未交付variant。自动工作引用已完整，不另建查找或继承链。 | 现有手动调用链 | TEMP SDK/HTTP用例在当前代码中variant/effort均undefined，候选均为low。 |
| I9 | App Native分流直接调用不接收model的compact方法，客户端当前选择未进入Session。 | App现有协议适配入口 | 新App公开入口用例只观察到compact请求，缺少当前model/variant交付；复用switchModel后通过。 |

用户已授权真实请求捕获，配对证据保留；本轮只运行小规模隔离模拟，不重复调用真实供应商。正常消息组装和网络重试继续复用。

## 9. Responsibility and Seam

| Concern | Owner | 本次处理 |
| --- | --- | --- |
| 触发、选界、留尾与摘要收尾 | 现有Harness/compaction | 保留原预算、选界及收尾；完整首发和一次去tail重试由本业务层安排。 |
| 完整模型消息 | 现有正常消息组装 owner | 复用正常转换、提醒、插件与更新投影；Compaction 不建立第二种表示。 |
| 工作 system 和工具定义 | 现有 runner/prompt 与其 producer | 复用已有值或已有准备函数，不保存上一请求，不造缓存状态。 |
| 临时摘要指令 | 两处 compaction 请求组装 | 构造最后一条 user 消息。 |
| 协议编码、摘要收尾 | 现有 LLM/processor/event owner | 沿用原路径。 |
| 请求统计与边界读取 | 现有 Session.get / CompactionBoundary | 新手动调用只读其消费的数据，复用既有接口，不改变数据来源和写入。 |
| 冷/暖配对与指标计量 | 既有 benchmark Target/runOnce 和场景夹具 | 增加受控暖机样本；应用不承担测量、预热或缓存责任。 |
| 模型引用传递 | 现有客户端选择、User.model与HTTP入口 | 复用完整模型结构整体传递；用户覆盖保持，不新增继承状态。 |

## 10. Single Approved Primary-Path Design

本节描述待审计目标；元数据批准前不可实施。

```text
原 selector 选界 + 正常消息组装 -> 原 system/tools + 完整 messages + 摘要指令/保留N条说明
            -> 成功：原摘要收尾
            -> 上下文超限：按原tail去尾 + 摘要指令，不带保留说明 -> 原摘要收尾/失败出口
```

### 10.1 共用指令

`buildPrompt` 只生成末尾的压缩消息，保留现有章节和首次/更新规则，不再新建 conversation 文本来替换前缀。既有 previousSummary 合并材料仍放入该末条消息，并保留原 prior-summary 包装及更新指令；只将对 conversation 标签的引用改为上方正常消息。普通 decide 窗口本来可能省略旧 checkpoint，因此不假定前缀必然包含旧摘要，也不新增“是否重复”的检测或分支。

Core的旧合并材料包含前次checkpoint.summary与checkpoint.recent；沿用末条消息中的这些材料。V1沿用previousSummary材料。两代共用一句 `The last N messages will be retained verbatim after this summary to form the next context.`，N取既有保留源消息数量，0条不附加。自定义压缩提示保持原义，带tail时同样追加此句；不要求模型定位ID或摘录，不修改模板章节。

### 10.2 Core

`select` 维持基线的文本估量和切点计算，在本次局部计算中保留源消息 ID，并将原 retained 部分的 ID 随原 head/recent 一起交付。原序列化仅服务选界及 recent 结果；摘要上传不读取该序列化文本。撤回中间候选对该结果序列化的改动，保留原 tail 预算与表示。

首发在完整 `input.request.messages` 后追加模板与数量说明。已有head请求构造保留为唯一的超限重试候选：在第一个retained源ID前截断，不拆工具调用/结果块，不附加数量说明。原最小head预算检查保持，无法容纳head时仍按原结果结束。已保留的system源ID及正常decide选择继续使用。

原stream及网络重试归入私有 `attempt(request)`，完整请求调用一次；仅 `isContextOverflowFailure` 且确有tail时，以head请求再调用同一attempt。第二次错误向原外围处理传播，不再次匹配同一恢复分支。函数只接受本次请求值，不保存上一请求、不固定未来的tail策略、不新增公共接口。

请求继承工作system、工具定义、providerOptions和会话身份，保留原摘要输出额度。原head可用预算及正常Tool Registry的输出边界保持，不读取另一份原始输出。完整首发的供应商超限由新增的一次业务重试处理。

手动入口从当前 entries 走原 `toLLMMessages/toDecideMessages`、`buildReminders` 和 `normalizeImages`；共用 `requestSystem` 生成工作 system。普通路径已有的 disabled-tool notice 生成段归入该共用函数，由两个调用方提供各自当前 context 和真实工具名称，不新增权限判断。沿用当前调用局部值，不保存上一请求，不进入普通执行循环或提升 inbox。

### 10.3 V1

私有prepare继续接收完整正常来源与本次要排除的tail ID列表。selector只执行一次；实际tail由 `visibleHistory.slice(selected.head.length)` 加原overflow已移出的消息构成，本次临时marker沿已有withoutMarker排除。私有 `attempt(cut)` 首发传空cut，正常builder保留完整窗口；首发返回compact且存在tail时，再传原tail调用一次。数量说明只在首发带tail时存在，第二次仍返回compact则执行原ContextOverflowError出口。

两个callback继续执行已有SessionReminders、disabledToolNotice、插件transform、visible、decide和正常消息转换。首发空cut不匹配任何源ID；降级仍正向定位tail，保留边界前的所有正常投影，包括插件新消息，不增加第二次选界、文本化或媒体占位。

共享 `projectMessages` 处理正常 Context Epoch 的 before/after/end 投影，并接受本次请求的源消息前缀长度。更新仍先按完整正常窗口定位；保留 head 的完整块及其前后更新，以及位于首个 tail 块之前的更新。只有边界到达窗口末尾时才纳入 end 更新和原末尾附加消息。该操作只执行按位置截取，不按提醒种类排除内容。

普通请求保持原 SessionReminders/disabled-tool notice 的调用位置和 dirty boundary，撤回中间引入的 `workingMessages` 包装。压缩准备直接调用同一现有 producer，不复制提示规则或另建缓存。普通转换块缓存仍由原 owner 管理。

自动 callback 复用当前已有 system/tools/user/agent；当前工作请求的 near-overflow/MAX_STEPS 消息从已有 `modelMsgs` 的正常末尾交付，原转换块数量及原更新数量给出该末尾位置。MAX_STEPS 的原追加移到当前 `modelMsgs`，发送内容不变，不增加快照变量或跨请求状态。压缩对其使用相同位置规则；手动没有进行中的工作轮，不重建过去轮次的临时状态。

手动 callback 仍在原 exclusive 内使用原 SessionTools、environment、instruction、skills/MCP producer；从真实工作 user 交付其 tools/system/format。Session 基础信息通过已有 `sessions.get(sessionID, { request:false })` 读取，消费者只使用 id/permission 等原字段，不查询或发布请求用量。边界使用同一数据库上的 `JSON.stringify(CompactionBoundary.latest(sync, sessionID) ?? null)`，与原 proof.boundary 同源同编码；messageIDs 继续取当前 request.messages。已有 json_schema 分支继续使用 `createStructuredOutputTool` 及原 system 指令；摘要执行仍归原 processor，不增加新的工具执行、格式校验或重试。

上传专用serialize、truncate、400/2000字符常量和媒体占位路径继续保持删除。正常消息直接交给原摘要processor；同一个handle支持两次process并重置原attempt状态。marker、memento、replay、留尾及结果收尾保持原路径；只在最终结果处执行既有收尾。

请求按工作agent的正常参数准备，持久摘要身份仍为compaction。保留已有 `agent.model` 用户覆盖；默认compaction agent没有model/variant。自动入口原样传入 `lastUser.model`，不改其选择。手动沿现有TUI、ACP、Web入口传递完整 `User.model`；SummarizePayload复用该schema的fields，handler仅取出auto后整体交付model。V1各内部model类型复用 `SessionV1.User["model"]`，不新增继承判断。协议编码继续归原适配器，SDK仅按原构建脚本生成。

Web既有协议适配入口分别消费当前模型引用：V1原样交给summarize；Native有当前选择时先调用已有switchModel，再调用已有compact。CompatibleSessionApi必须继续兼容共享ServerApi原有的可选model合同，未传选择的调用直接沿原compact使用Session当前模型。App手动生产者已经必传当前选择，因此这条路径总会交付选择。原Native协议/Server/Core、错误传播和协议检测保持，其他方法仍使用原引用。

工具表交给原 processor，不改写 execute、不增加拦截。现有 execute 包装在调用执行器前先进入 `startToolCall` 的 summary 检查（`processor.ts:713-715,1186-1198`），原限制继续生效；Core 定义与执行本来分离。

保留 compacting hook 的 prompt 替换及 context 追加含义，内容与原 compaction agent.prompt 均放在末条 user；原历史前缀不受 hook 的压缩指令替换影响。

### 10.4 临时消息

只构造新的请求数组；不走 session.updateMessage、Prompt admission 或事件发布。没有需要实现的“消失”步骤，也没有相应测试任务。

### 10.5 成本归因对照

应用仍走同一正常 system/tools 准备路径，不修改共享 SystemPrompt、LocationServiceMap、插件或 Reference 生命周期，不使用配置为空的捷径。完整保留原 cold `compact` 基准、现有阈值和所有其他场景。

既有基准增加一个 `compactWarm` 对照，直接复用 `compact` 场景和同一个预算数组。每一侧仍从原相同种子启动独立进程；在计时及 CPU/RSS 初值采集前，先在对应长会话完成同一条普通模拟模型请求，再调用原 summarize。两侧都多出相同的一轮历史，不能把冷暖绝对差额直接等同于唯一 system 成本；线上暖机 A/B 用于检查新组装逻辑的剩余退化，源头分段计时用于归因。

测量器只增加可选 `Target.warm(base)` 准备步骤，位于原 waitHealthy 后、场景采样前。只有新增对照提供该步骤，原冷场景保持原路径。步骤使用已有普通 prompt 和回复检查，不删除依赖，不冻结生产请求，也不修改原失败出口。新增一个确定性单元用例，以虚拟 CPU 计数验证预备步骤发生在初值采样之前；只增加一个对象断言，不断言机器耗时。冷场景失败仍会使原 preflight 失败，不通过暖机场景替换它。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Disposition |
| --- | --- | --- |
| 既有手动、自动、overflow入口 | primary-contract branch | 原触发和最终错误结果保留，完整历史先发。 |
| 首次摘要超限后去tail重试一次 | explicit user contract，R14 | 仅由compaction业务层调用同一attempt；第二次失败保持原出口，不新增成功语义。 |
| 原 provider 重试、空摘要处理、失败/取消收尾 | existing compatibility / primary-contract branch | 不修改。 |
| 额外 compactWarm 基准 | diagnostic，测试夹具 | 只产出独立测量，原冷失败保持；不进入应用成功或失败路径。 |
| 旧参数缺失回退、第二个摘要模型路径、新裁剪/补交/格式门禁 | forbidden fallback | 不引入。 |

新增应用恢复分支仅R14授权的一次去tail；结果仍是原文本摘要和原留尾。应用诊断决策面0。暖机分支只在基准夹具中，本轮不新增。

## 12. Workaround Deletion and Replacement

替换独立摘要请求重建：移除上传前历史压平、工具二次裁短与媒体占位。Core近期收尾serializer只服务原选界和结果；V1上传serializer保持删除。首发去tail切片移到唯一的超限重试；保留原recent表示和普通消息装饰位置。手动模型字段的重复类型与逐字段交付改为现有User.model结构。原失败出口、agent配置和普通工具输出管理保持。

## 13. Forward Traceability

| Requirement | Production path / change | Behavioral verification |
| --- | --- | --- |
| R1 | 两处原宿主压缩入口；无工具注册 | 既有摘要成功结果 |
| R2/R8/R14 | 完整正常历史 + 末尾user模板，超限才使用原head | 既有入口比较完整前缀、长正文及原system/tools，随后一次去tail恢复 |
| R3 | 原 selector、模型选项、输出额度、消费与收尾 | 沿用既有结果断言及相关回归 |
| R4 | 请求数组局部构造 | diff 确认无额外持久化/清理；不新增测试断言 |
| R5 | 第 15/19 节文件及总差异 | 相对固定基线统计新增+删除 |
| R6 | 仅第 10 节数据传递和投影 | 每 hunk、每改动断言对照原话 |
| R7/R16 | 沿用现有文件；保留原计量用例和暖机场景，本轮新增两种协议的参数化用例 | 本轮修改4个既有测试文件、新增2例；总量仍在历史授权内 |
| R9 | 共享正常组装 owner，当前调用的 prepare | diff 检查无新 lastRequest/缓存状态，原正常请求回归保持 |
| R10 | 原当前 agent/model 选择 | 缓存对照固定相同选择；原切换用例保留，不增加切换检测 |
| R11/R14 | 原selector继续决定持久tail及重试head；首发包含完整历史 | 原留尾结果保持，首发和重试分别观察含tail/去tail |
| R12 | 同一 Session 正常追加 -> 自动压缩 -> 既有 HTTP 捕获 | 约 600K 输入，按连续相同输入前缀的规模断言比例 >=0.85 |
| R13 | 新手动 prepare 的基础 Session/边界读取；既有基准的冷暖匹配对照 | 精确回复和留尾回归；线上冷/暖 A/B 与其他原场景原样报告 |
| R14/R17 | 两处compaction私有attempt及一句保留数量说明 | 原manual/overflow用例改为首发超限后成功；既有最终失败回归保持 |
| R15 | V1当前选择→SDK/HTTP完整model→原prepare；Native当前选择→原switchModel→compact；自动传递不变 | 两协议真实客户端序列化观察完整当前引用；原Core选模及自动variant用例继续运行，TEMP完整HTTP证据保留 |
| R16 | 第15/19节本轮增量统计 | 9手写生产文件预计114行，正常生成6行全部计入；每文件均长检查 |

## 14. Reverse Traceability

| Proposed concept | 原话 / ID | 必要性 |
| --- | --- | --- |
| 末条临时 user 指令 | “附加在整个Messages的末尾” / R2 | 当前模板与历史合为新请求，V1 还有专用 system。 |
| 工作 system/tools 复用 | “仅实现Compaction的缓存命中” / R2 | 专用 system 和空工具表会破坏这一部分缓存前缀。 |
| V1 prepare 私有必填参数 | “在压缩的时候附加” / R2 | 组装消费者需要已有工作上下文；无新状态、模式或缺省回退。 |
| messages/tail交付及共享正常投影 | “遵从正常的messages组装逻辑”“第一次降级应该是先把tail摘除掉” / R8/R9/R14 | prepare接收完整来源，首次空cut保留整窗，重试消费原retained/replay边界；插件新消息继续保留。 |
| buildPrompt 只生成末尾压缩消息 | “附加在整个Messages的末尾”“保留成之前那一套逻辑” / R2/R3/R8 | 原 history 字符串导致重建前缀；旧滚动摘要材料继续位于末条消息，不能因正常窗口省略 checkpoint 而丢失。 |
| Core system 消息保留已有源 ID | “tail start ID 之前的所有消息都要包含” / R11 | 其他有内容的首转换块已有 ID，system 是当前缺口；保留原 ID 以映射既有边界，不新增状态或协议字段。 |
| 复用已有 notice/format 准备规则 | “遵从正常的messages组装逻辑” / R9 | 当前手动候选遗漏真实正常 producer 的输出；仅复用该规则，不创建第二个权限或格式策略。 |
| 只读所需 Session 字段与边界 | “额外的不该有的这种退化” / R13 | 当前调用额外生成未消费的账本投影和消息 proof；已有 get 选项和边界 owner 足够，不新增数据源。 |
| 单独的暖机 A/B 及采样前 hook | “去掉对应的依赖之后” / R13 | 原基准每次新起进程，只能观察冷启动；增加对照而非覆盖原冷结果，复用同一场景、数据种子、阈值与统计方法。 |
| 一句保留N条说明 | “最近这个N条消息将会被附加在你的compaction之后组成新的上下文” / R14 | N直接来自现有tail数量，仅在本次上传tail时追加；不用ID摘录、独立模板或新状态。 |
| 私有attempt(request/cut)及一次超限恢复 | “自动裁切掉tail并重试”“不需要……创造任何新的接口” / R14/R17 | 复用同一stream/processor及网络重试，调用者传入本次请求或cut，保留业务层对tail的控制。 |
| 完整User.model的端到端交付 | “你要传就一块直接传完” / R15 | 当前schema和SDK白名单丢variant，客户端当前选择可能尚未写入会话；复用已有类型及字段，不另查历史。 |
| Native入口先交付当前模型引用 | “有继承，那你甚至就不如直接让相应的继承上一个”“复用当前的逻辑方向” / R15 | 原compact无model请求体，现有switchModel已是完整引用的owner；按其正常协议选择后，原runner自然继承。不新增Native公共接口。 |
| 保留App共享API可省略model合同 | “之前所有内容都不变” / R3 | `server-sync.tsx:227,233,494`把CompatibleApi交给现有ServerApi消费者；原compact参数只有SessionID。当前选择存在时交付，原无选择调用保持原行为，不新增拒绝或缺省模型。 |

除此之外的接线、判断、配置、状态、校验或测试要求都没有本项目授权，不能以“顺便”“审计要求”加入。

## 15. File-Level Change Plan

本轮增量基准为 `d906df6dd191baf681611e38ed0dc96038d17106`；初始固定基线到该提交的正常组装与成本修复继续纳入完整审计。

| File | 本轮改动及保留行为 | 候选新增/删除 |
| --- | --- | --- |
| `packages/core/src/session/compaction.ts` | 保留正常system/tools、原head/recent及合并材料；完整首发、共用数量说明和一次去tail | 15/2 |
| `packages/opencode/src/session/compaction.ts` | 保留正常prepare、原选界和收尾；完整首发、一次去tail及完整模型类型 | 22/15 |
| `packages/opencode/src/session/prompt.ts` | 保留正常投影、手动准备及基础查询；内部model复用User.model | 1/1 |
| `packages/opencode/src/server/routes/instance/httpapi/groups/session.ts` | 原扁平payload复用User.model.fields | 1/2 |
| `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts` | 整体转交payload中的model | 3/5 |
| `packages/tui/src/routes/session/index.tsx` | 当前model及variant一起交付 | 2/2 |
| `packages/opencode/src/acp/service.ts` | 复用已选出的model与variant | 2/2 |
| `packages/app/src/pages/session/use-session-commands.tsx` | 当前模型对象包含当前variant | 5/1 |
| `packages/app/src/utils/server-compat.ts` | 原桥接复用UserMessage.model；V1整体转交；Native交付已提供的选择后compact，保留原可选合同 | 28/5 |
| `packages/sdk/js/src/v2/gen/sdk.gen.ts`、`types.gen.ts` | 正常生成summarize参数及body白名单 | 正式生成后计入140 |
| `packages/sdk/openapi.json` | 正常生成同一payload字段 | 正式生成后计入140 |
| `packages/core/test/session-runner.test.ts` | 原manual完整前缀及原overflow恢复用例，自动variant观察保持 | 既有用例 |
| `packages/opencode/test/session/prompt.test.ts` | 原manual增加一次摘要overflow与去tail观察；原600K/85%保留 | 既有用例 |
| `packages/opencode/test/session/compaction.test.ts` | 同步首发完整历史预期；原失败和重复压缩结果保留 | 既有用例 |
| `packages/app/src/utils/server-compat.test.ts` | 两协议实际客户端序列化当前model/variant，Native选择后压缩 | 参数化新增2例，每例1对象断言 |

上述9个手写生产文件实测79新增、35删除，合计114行。SDK正式生成已成功，仅SDK runtime新增2行、types新增1行、OpenAPI新增3行，全部计入后120行。下列初始固定基线后已实施且仍保留的8个文件，本轮不再编辑但属于全范围审计：

| File | 保留的改动 |
| --- | --- |
| `packages/core/src/session/runner/llm.ts` | 手动正常转换及system/tools，共用原notice |
| `packages/core/src/session/runner/to-llm-message.ts` | system首块保留已有消息ID |
| `packages/core/test/session-compaction.test.ts` | 末尾模板、原summary/recent合并和原recent表示 |
| `packages/core/test/session-runner-message.test.ts` | 同步既有完整system投影的源ID |
| `script/guard/bench/harness.ts` | 采样前的可选暖机准备 |
| `script/guard/bench/opencode.ts` | 复用原场景的暖机对照 |
| `script/guard/bench/budgets.ts` | 新对照引用原compact预算数组 |
| `script/guard/test/benchmark.test.ts` | 单对象断言验证采样边界 |

## 16. TDD Behavior Slices

使用已有公开 service/runner seam 和现有 LLM 捕获夹具；实施批准前不改测试。

| Order | Existing seam | Red / green observation |
| --- | --- | --- |
| 1 | Core 既有模板用例 | 原版把历史放进模板；目标只生成末尾压缩消息，原章节及 summary/recent 合并材料保持。原 recent 序列化断言恢复基线。 |
| 2 | Core `SessionV2.compact`、原overflow用例 | 固定agent/model，比较完整正常前缀；首发摘要超限后原head恢复，基线压平及缺少业务重试均失败。 |
| 3 | V1 service 原捕获用例 | 原版丢角色、媒体并截短工具输出；改为正常模型消息与末条指令，保留原摘要/留尾结果断言。 |
| 4 | V1 `prompt.test.ts` 既有 manual/auto compaction 用例 | 手动夹具承接 json_schema 和插件前插消息，沿用原 system/tools/正常前缀断言；自动用例经正常追加验证约 600K/85%，保留结果与留尾观察。 |
| 5 | Core 既有 top-level message 投影用例 | 线上及本地已因缺 system.id 而 red；只同步同一个完整对象预期，TEMP 下14个原投影用例通过。 |
| 6 | 导出的 runOnce 计量入口 | TEMP 下不提供 warm 支持时 prepared=0，单个对象断言 red；支持采样前 warm 后，全文件18个用例通过。 |
| 7 | V1原manual及compaction service | 首发含tail和数量说明；模拟一次真实HTTP 413后，去tail且去说明，原摘要/留尾结果保持。原第二次超限和网络错误回归继续运行。 |
| 8 | App既有createCompatibleApi与真实两代客户端 | 参数化新增2例：V1实际summarize body包含当前model/variant；Native实际请求先交付完整model-b/low，再compact。旧路径分别丢variant和整个选择，均变红。 |

原service用例继续观察长正文和媒体，重复压缩保留summary/recent合并材料。将“首发排除tail”的旧断言改为完整首发；原输出、留尾、恢复和错误断言保留。数量说明与两次实际请求的内容放在原manual用例中观察。自动variant继续由原用例验证，不再新增对应用例。

本轮修改4个既有测试文件、新增2个参数化App用例，不新增文件或生命周期断言。原TEMP SDK/HTTP完整回归仍保留为方案实验，不另修改第五个测试文件。前6片已实施的测试变化仍属于初始固定基线的完整范围；本轮既有用例调整与第8片计入本轮预算。

### 600K 前缀验收

复用 `packages/opencode/test/session/prompt.test.ts` 现有 `auto compaction resumes without compacting retained old tail usage again` 用例和 `TestLLMServer`，更新其夹具与断言；用例数、测试文件数和测试服务器均保持。

1. 创建一个 Session，固定 agent/model，经 `SessionPrompt.prompt` 逐轮追加模拟正文并正常接收夹具回复。使用该用例自己的模型容量配置，将自动压缩触发点放在约 600K 输入规模。
2. 由实际请求内容增长触发原自动压缩流程。捕获请求中的正文确实达到约 600K tokens；不能只在短会话的 usage 字段写一个大数来代替输入增长。模拟回复仍由已有 HTTP 夹具提供，usage 与夹具输入规模相称。
3. 从 HTTP 捕获中取本次压缩请求及紧邻的上一轮实际工作请求。保留完整 system、工具定义、消息角色、正文和工具调用/结果字段；不使用只保留 role/content 的解码结果来统计比例。
4. 从请求输入的开头比较连续相同的前缀，遇到首个差异即停止。按同一估算 token 口径计算共同前缀规模和本次压缩总输入规模，断言 `共同前缀 / 压缩总输入 >= 0.85`。完整分母包括压缩提示；不按消息条数计量，不把散落在后面的相同内容累加为前缀。
5. 沿用该用例现有的压缩成功、tail 保留、恢复普通工作及旧 tail 用量不重复触发压缩的观察。测试体根据既有 `CI` 环境选择 600K；本地同一用例使用 60K，数据规模之外的路径与 85% 门槛一致。

采用既有 OpenAI-compatible HTTP 夹具，将完整 tools 和 messages（含 system）按固定字段顺序序列化，比较连续共同字符前缀，用同一 `Token.estimate` 口径加权；不按消息条数统计。模拟回复 usage 从该次实际请求经 `Token.estimateRequest` 得到，回复正文也真实追加到 Session。达到原输入+输出水位后自然触发压缩，最终保留的原助手仍携带高用量，继续观察其不导致重复压缩。输出四个值：压缩前工作输入、共同前缀、压缩总输入和比例。不生成供应商 cache_read 成绩，不增加生产日志、计量接口或模型凭据要求。

## 17. Comments

预计不新增注释，不为原 processor 已拥有的限制添加说明性防御代码。

## 18. Verification

已重建两代生产者、原selector、正常转换、提醒、Context Epoch及调用方。当前工作树已落地R11，可选参数修正的正式包内检查已通过；历史隔离脚本位于 `D:/Temp/opencode/`，没有复制工作区或创建Junction。

### 当前需求的隔离证据

脚本 `D:/Temp/opencode/compaction-r9-probe.ts` 仅在进程内转换9个生产文件、SDK白名单和既有测试内容。`R9_RED=1`只加载测试变化；`R9_RED=0`同时加载候选。额外设置 `R10_PROBE=1` 启用Native选择交付和App两协议用例。表中隔离结果取得时尚未正式生成SDK；R10实施阶段现已正常生成，详见§15及§23。

| 命令（包目录） | Red | Green |
| --- | --- | --- |
| `bun test --preload D:/Temp/opencode/compaction-r9-probe.ts test/session-runner.test.ts -t 'manual compaction stops after summarizing retained tool tail\|forces one compaction and retries after provider context overflow'`（core） | 完整前缀不符；摘要超限未重试 | 2 pass、0 fail、35 expect、3.77s |
| `bun test --preload D:/Temp/opencode/compaction-r9-probe.ts test/session/prompt.test.ts -t 'manual compaction stops after summarizing retained tool tail'`（opencode） | 首发超限后缺少第二次摘要请求 | 1 pass、0 fail、10 expect、5.74s |
| `bun test --preload D:/Temp/opencode/compaction-r9-probe.ts test/server/httpapi-sdk.test.ts -t 'passes the selected compaction variant through SDK and HTTP'`（opencode） | 摘要variant和模型effort均undefined | 1 pass、0 fail、1 expect、5.81s |
| `bun D:/Temp/opencode/compaction-r9-probe.ts`（根目录） | 不适用 | 9手写文件、61新增/34删除；均长比最大1.151334，全部<=1.2 |
| `R10_PROBE=1`，`bun test --preload D:/Temp/opencode/compaction-r9-probe.ts src/utils/server-compat.test.ts -t 'uses the current model and variant'`（app） | 0 pass、2 fail；V1丢variant、Native缺少选择请求 | 去掉名称过滤后全文件12 pass、0 fail、31 expect、311ms |
| `R10_PROBE=1`，上述metrics命令 | 不适用 | 9手写文件、80新增/36删除，共116行，均长比最大仍1.151334；产物`compaction-r10-candidate.patch` |
| `R11_PROBE=1`，`bun test --preload D:/Temp/opencode/compaction-r9-probe.ts src/utils/server-compat.test.ts`（app） | 实际R10 `bun typecheck`报3处共享API参数合同错误 | 可选参数候选全文件12 pass、0 fail、31 expect；正式包类型检查待批准后执行 |

TEMP TypeScript compiler-host诊断 `bun D:/Temp/opencode/compaction-r11-types.ts` 被用户中止，未取得结果，不作为通过证据，也不再重跑。V1、TUI和SDK的正式包内 `bun typecheck` 已通过；App批准后沿用正常包内检查，不修改同步层来适配收紧类型。

用户授权的真实会话只读配对捕获已完成：原裁尾请求输入234,755、缓存读取16,128（6.8701%）；TEMP完整前缀请求输入251,353、缓存读取246,656（98.1313%）。后者保留上一请求全部753个input项，system和tools逐字相同。JSON及SSE保存在 `D:/Temp/opencode/decorlights-{routed,full-prefix}-*`，没有保存凭据。该实验验证发送范围的实际缓存效果；一次超限恢复和variant传递由上表的模拟行为验证。本轮不再调用真实模型。

### 已完成的原始基线验证

| 隔离命令 | 工作目录 | 实际结果 |
| --- | --- | --- |
| `bun run test --preload D:/Temp/opencode/compaction-prefix-probe.ts test/session-runner.test.ts -t 'manual compaction stops after summarizing retained tool tail'` | `packages/core` | 当前候选 0 pass / 1 fail，2.22s；原选界只选第一条用户消息，却多上传五条 tail 消息 |
| `bun run test --preload D:/Temp/opencode/compaction-r6-probe.ts --preload D:/Temp/opencode/compaction-prefix-probe.ts test/session-runner.test.ts -t 'manual compaction stops after summarizing retained tool tail'` | `packages/core` | 1 pass / 0 fail，28 expect；3.13s |
| `bun run test --preload D:/Temp/opencode/compaction-v1-probe.ts test/session/prompt.test.ts -t 'manual compaction stops after summarizing retained tool tail'` | `packages/opencode` | 0 pass / 1 fail；当前手动准备缺少 StructuredOutput 工具定义 |
| 同上加 `--preload D:/Temp/opencode/compaction-r6-probe.ts` | `packages/opencode` | 1 pass / 0 fail，9 expect；4.64s |
| `bun run test --preload D:/Temp/opencode/compaction-r6-probe.ts test/session/prompt.test.ts -t 'session context:|decide sends no tools|decide starts context'` | `packages/opencode` | 5 pass / 0 fail，29 expect；7.45s |
| `bun run test --preload D:/Temp/opencode/compaction-r6-probe.ts --preload D:/Temp/opencode/compaction-v1-probe.ts test/session/prompt.test.ts -t 'auto compaction resumes without compacting retained old tail usage again'`，进程环境 `R6_PROBE_BASELINE=true`、非 CI | `packages/opencode` | 固定基线 0 pass / 1 fail；工作输入 55,478，共同前缀 1，摘要输入 36,935，比例 0.0000270746，低于 0.85 |
| 上述自动用例，去掉 `R6_PROBE_BASELINE`，仍为非 CI 小规模 | `packages/opencode` | 1 pass / 0 fail，13 expect；输入 55,478，共同前缀 55,441，摘要输入 56,260，比例 0.985442588；4.47s |
| `bun D:/Temp/opencode/compaction-r6-probe.ts --git-metrics` | 仓库根 | 相对固定基线 Git 增删 400 行；五文件新增行均长比 1.068、1.076、0.727、1.003、1.168，均低于 1.2 |

自动用例的 summary 匹配使用两版共有的 `## Objective` 模板，以同一个断言识别原始基线缺陷；没有依赖新提示的位置让基线提前失败。初次 preload 过滤器和格式夹具错误已修正，表中结果均来自修正后的实际请求。没有在本地执行 600K 数据规模。

追加的本轮隔离结果：以既有手动 HTTP 用例和真实 `Plugin.Service.list()` 注册方式加入前插消息的 hook，仍使用原前缀对照断言。设置临时进程环境 `R7_PLUGIN_PROBE=true`，沿用上述双 preload 的手动命令，R6 为 0 pass / 1 fail，实际丢掉插件消息和 Earlier question；再设置 `R7_PROBE=true` 使用正向 tail 定位，结果 1 pass / 0 fail、9 expect、4.86s。没有新增仓库用例或仅验证中间错误的断言。

设置临时环境 `R7_PROBE=true` 后执行上述 `--git-metrics`，结果新增 240、删除 159，共 399 行；均长比分别为 1.068、1.076、0.727、1.015、1.163。旧 R6 的 `.before/.after` 副本保留，本轮副本使用 `D:/Temp/opencode/r7-...` 命名。

R7 的同一小规模自动用例也已重跑：1 pass / 0 fail、13 expect、4.08s；工作输入 55,478，共同前缀 55,441，摘要输入 56,260，比例仍为 0.985442588。

| Command / check | Working directory | Evidence |
| --- | --- | --- |
| `bun run test test/session-compaction.test.ts` | `packages/core` | 原模板用例的 red/green |
| `bun run test test/session-runner.test.ts -t 'manual compaction stops after summarizing retained tool tail|automatically compacts into a completed summary and retained recent turn'` | `packages/core` | 完整消息前缀、长工具正文与原摘要结果 |
| `bun run test test/session/compaction.test.ts` | `packages/opencode` | V1 原有相关回归；不跑包全量 |
| `bun run test test/session/prompt.test.ts -t 'manual compaction stops after summarizing retained tool tail'` | `packages/opencode`，本地 | 真实 prompt、compaction 与 LLMRequestPrep 的小规模前缀回归 |
| `bun run test test/session/prompt.test.ts -t 'auto compaction resumes without compacting retained old tail usage again'` | `packages/opencode`，线上 CI | 约 600K 正常会话自动压缩；共同请求前缀 >=85%，并保留原留尾与恢复断言 |
| `bun typecheck` | 分别在 `packages/core`、`packages/opencode`、`packages/tui`、`packages/app`、`packages/sdk/js` | 类型与本轮全部调用点 |
| `bun run test test/server/httpapi-sdk.test.ts` | `packages/opencode` | SDK/HTTP完整模型引用及原接口回归 |
| `bun test src/utils/server-compat.test.ts` | `packages/app` | 两协议真实客户端和原适配行为 |
| `bun script/generate.ts` | 仓库根目录 | 依次运行SDK、Client和OpenAPI的既有生成入口；只接收本轮字段差异 |
| `bun run script/httpapi-exercise.ts --mode effect --fail-on-missing --fail-on-skip` | `packages/opencode` | 按最新顺序在 Commit 后与 Push/preflight 并行，原摘要成功断言保持 |
| `git diff --check`、`git diff --numstat 4a160bef087afeb8261a0369ae1acee1215e9c68 -- <任务路径>`、`git diff --numstat d906df6dd191baf681611e38ed0dc96038d17106 -- <本轮生产路径>` | 仓库根目录 | 原始范围与本轮增量分别记录，生成行数计入140 |
| `bun test --timeout 30000 --only-failures test/benchmark.test.ts` | `script/guard` | 原计量、失败判定与新增暖机采样边界 |
| `bun run test test/session-runner-message.test.ts` | `packages/core` | 同步原 system 完整对象预期，其他投影用例保持 |
| `git push origin dev1-smark` | 仓库根目录 | 原pre-push启动线上A/B；保留cold、增加compactWarm并复用同一预算，其他场景保持 |
| 逐 hunk / 改动断言对照第 1 节 | 差异审阅 | 无用户原话依据的增量删除 |

全量、重型门禁与600K验收交给现有线上preflight。先独立实现审计、Commit，随后Push触发preflight，并行本地完整HTTP/API；Windows沿用 `TMPDIR=D:/Temp/opencode`。真实供应商实验保留为已完成证据，自动化沿用既有模拟夹具。当前HEAD另含无关plugin提交 `93249e59c0`，与本轮路径不重叠；不把其变化计入任务，也不覆盖其他agent工作。

## 19. Diff Budget

| Metric | Budget |
| --- | --- |
| 新增/删除生产文件 | 0 / 0 |
| 本轮修改生产文件 | 手写<=10，候选9；生成文件单列 |
| 本轮生产总差异 | 新增+删除<=140，含生成文件、空行、注释、import、移动及格式调整 |
| 本轮测试 | 修改<=4个既有文件，新增<=3例；候选参数化新增2例 |
| 生成文件 | SDK runtime/types及OpenAPI，正常生成；行数计入140 |
| 配置、迁移、依赖 | 0 |
| 文档 | 仅本 canonical plan |

初始固定基线到最终候选的全量差异继续列出并接受独立审计。本轮140行从已提交的 `d906df6dd1` 统计，不能拆提交规避；此前408行及420行授权是已完成增量的历史记录。最终生产120行；手写生产和测试均长全部通过，最大1.186。生成SDK均长比1.344按用户明确授权保留生成器格式；其行数全计。空行和注释均计入统计。

## 20. Real Risks and Open Decisions

没有新产品规则。当前单例计时只用于定位多余工作，不能证明统计上的“无任何退化”。本轮仍须取得线上同机配对冷/暖结果和其他原场景结果，完整报告原始数值；任何未解释的剩余退化继续返工。用户有条件接受必要的 system 冷加载成本，不等于已经接受具体结果，也不授权改变原性能阈值或绕过 hook。

用户已明确追加最多2轮方案复审及2轮实现审计；复用第九轮审计上下文并保留全部旧轮次记录。N-03确定的顺序保持。原冷场景若仍触发gate，原样保留失败并报告具体成本；不得修改规则或绕过hook。

首发完整历史加模板可能超限，R14的一次去tail正是该可达输入的处理；第二次超限保持原出口。原head预算、网络重试、协议编码和缓存标记位置保持。暂不需要新的产品决定；正式生成差异及最终验证仍待实施。

### Follow-up

本项目不立附带事项。旧模板质量、归档、多级tail缩减与其他既有问题不合并处理；模拟600K/85%和用户指定的真实配对捕获属于本项目，真实捕获已完成。

### Rejected Speculation

不因猜测模型漏调/乱答而增加格式验证、额外重试或新工具；不因临时消息“可能留下”而增加保存、清理、状态或断言。不扩展未来tail策略接口，不追加供应商缓存断点或完整请求缓存。

## 21. Audit Contract

独立审计只接收用户原文、本文路径、仓库根目录和 plan 模式，完整重建当前路径。每个阻断意见必须说明对应原话、实际源代码、基线行为和本方案引入的具体后果。用户没有要求的新业务规则、边界判断和生命周期测试不能借审计进入范围。

审计覆盖初始固定基线起的全部保留改动及本轮增量；本轮只增加完整首发/一次去tail和模型variant整体交付。按140行、10手写生产文件、4测试文件、3新增例及1.2倍均长验收，生成文件单列但行数全计。用户明确授权的这一次重试优先于Workflow的默认禁止备用路径；其余业务限制仍逐项对应原话。原冷基准、数值预算、失败判定及最终错误出口不变。无原话依据的限制、处理或断言应要求移除。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Findings / resolution |
| --- | --- | --- |
| R1 | 首次立项 | 以用户最后的“仅缓存命中”限定为准。 |
| R2 | §1、4-16、18-19、22 | B-01/B-02：取消 project/普通历史转换/改动 selector 返回值，保留原选窗、serializer、媒体和截断；仅拆分原拼接并复用 system/tools。B-03：修改已有真实 prompt HTTP 用例，增加 1 个已有测试文件的修改范围，不新增用例。N-01：补列历史用户原话。N-02：删除去 execute 投影，核对原 processor 包装。生产文件仍为 4 个，预算不变。 |
| R3 | §1-19、22-24 | 用户明确完整 messages 前缀、禁止 Compaction 二次裁短、复用正常组装且不保存上一请求；更换 agent/model 不要求命中。撤回 `5238b8bbb4` 保留改动，取消 R2 将目标收窄为 system/tools 的设计。旧审计仅作为历史记录，R3 须重新全范围审计。 |
| R4 | §8、10、14、16、22-24 | B-01：保留原 previousSummary 合并材料于末条压缩消息，不检查其是否已在前缀。N-01：明确 V1 请求历史必须来自 overflow replay 切片之前，既有 replay/留尾切片不再决定上传。无新增状态、分支或文件。 |
| R5 | §10、16、22-24 | B-02：明确 Core 原合并材料同时包含 checkpoint.summary 与 checkpoint.recent；两者只移至末条压缩消息，不新增字段、历史源或存在性检查。原重复压缩断言继续覆盖两份材料。 |
| R6 | §1、3-20、22-24 | 纳入原选界前缀及模拟 600K/85% 验收；取消整窗上传，恢复 Core 原 recent 表示及 V1 普通装饰位置，移除 workingMessages 包装。Core 在现有 system 字段保留源 ID；V1 prepare 交付原 head。B-01 共用原 notice；B-02 按正常位置交付当前末尾消息；B-03 复用真实工作 user 的 tools/system/format。隔离候选生产增删 400 行，小规模原始症状已 red/green；600K 留在线上。追加一轮实现复审已获授权。 |
| R7 | §4、10、14-16、18、20、22-23 | B-04：撤掉非 head ID 判界，改为原 retained/replay ID 的正向定位；插件前插消息在正常前缀中自然保留。原选择、投影和收尾不变，无兼容分支。既有手动用例原前缀断言已隔离 red/green；生产候选 399 行。N-03 的候选提交/线上验收顺序等待流程授权。 |
| R8 | §1-21、23 | 用户要求手动完整前缀、上限420行及排除依赖冷加载后的性能证明。新手动准备改用已有基础 Session 读取和原边界 owner，同步既有 system.id 断言；原冷基准之外增加同预算暖机对照和一个计量用例。应用398行，含基准执行代码保守408行；原Guard判定与数值预算保持。 |
| R9 | §1-21、23 | 用户改为完整历史首发、一次去tail重试及当前模型variant整体交付，允许生成文件单列。本轮增量9手写生产文件95行，真实完整前缀缓存98.13%；两代恢复和SDK/HTTP三组TEMP red/green通过。原始固定基线及保留范围不变，清空旧批准，等待完整方案审计。 |
| R10 | §1、4、8、10、13-16、18-20、23 | B-05：Web Native在原适配入口先调用已有switchModel再compact；不扩展Native接口。测试预算中的SDK文件换为App现有双协议夹具，参数化新增2例；TEMP已红绿。9手写生产文件116行，用户追加2轮方案/2轮实现审计。 |
| R11 | §10、14-15、23 | 实施时App类型检查发现共享ServerApi消费者依赖compact的原可选model合同；撤回必填类型收紧，有选择时才交付switchModel，未传选择保留原compact行为。9手写文件预计114行，正式生成6行，共120行；其他已批准设计保持，暂停实施等待最后一轮已授权方案复审。 |

| Round | Audited revision | Full scope? | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | Blocking: B-01、B-02、B-03；Non-blocking: N-01、N-02 | BLOCK | `ses_dd7406033ffea6IDenFcARWPrp` |
| 2 | R2 | yes | No blocking findings；Non-blocking: N-01、N-02（原文见下） | APPROVE | `ses_dd7406033ffea6IDenFcARWPrp` |

首轮 finding 标题与发布结论原文：

- B-01 Core 的 `decide` 投影会再次选窗，丢掉前次摘要
- B-02 普通消息投影会撤掉既有摘要上传的媒体占位和输出截断
- B-03 V1 的验证计划绕过了本次新增的生产请求准备路径
- N-01 — 需求来源记录有越界归因。
- N-02 — 工具执行时序论据不完整。

> **BLOCK — `docs/plans/compaction-cache-prefix.md`，R1。**

> B-01、B-02、B-03 解决后，需要对新 canonical revision 再做全范围审计。当前版本不具备实施放行条件。

第二轮独立审计原文：

> No blocking findings.

> **N-01：来源补录已记录。** R2 §1 补入了 HTTP 验证和平均行宽的引文。本轮行为验收范围仍以首次交接的四段原文为锚点；补录内容不构成新增生产行为授权。

> **N-02：已解决。** R2 删除了 `execute` 去除投影，沿用 processor 的既有检查。源码确认 `startToolCall` 的 summary 检查先于执行器调用，见 `packages/opencode/src/session/processor.ts:715,1195-1197`。

> **APPROVE — `docs/plans/compaction-cache-prefix.md`，R2，全范围方案审计通过。**

审计绑定的正文 Git blob 为 `3f941c76b6a219d14d24babc0024d8da064ab2e2`；记录前已通过 `git hash-object docs/plans/compaction-cache-prefix.md` 核对一致。本次仅记录结论和批准元数据，正文未改动。

> 这是方案放行。实施阶段仍须完成既有用例的 red/green、类型检查、差异预算检查及独立实现审计；开始实施仍按计划等待用户指令。

第三轮（R3）独立方案审计，Invocation `ses_dd54adccdffekpn1YTTWBbcR2R`，full-scope：

> B-01 正常 `decide` 投影不保证包含前次摘要，R3 删除独立摘要输入会丢失滚动合并信息

> N-01 V1 overflow 的完整历史来源需要补清楚

> 无新增 Follow-up。未将普通 decide 窗口策略、provider 缓存命中率 Benchmark 或既有 overflow 恢复策略扩入本次修复。

> **BLOCK — `docs/plans/compaction-cache-prefix.md`，R3，全范围方案审计。**

审计绑定 plan blob `5d971a7fca524a40afcdc6681c9f65a495bb5a46`；B-01 为 Blocking，N-01 为 Non-blocking。本次只保留已存在的摘要材料并补清完整历史的来源，不新增运行时边界策略。

第四轮（R4）独立方案审计，Invocation `ses_dd54adccdffekpn1YTTWBbcR2R`，full-scope：

> B-02 Core 的滚动合并仍缺少前次 checkpoint 的 `recent` 材料

> 上轮 B-01 已解决。

> 上轮 N-01 已解决。

> 无其他新增非阻断发现。

> 无新增 Follow-up。普通 decide 窗口策略、provider 缓存 Benchmark 和既有恢复策略继续留在本次范围之外。

> **BLOCK — `docs/plans/compaction-cache-prefix.md`，R4，全范围方案审计。**

审计绑定 plan blob `87aadef6ade0bdb3ff63034fedcf8c82c9b1477f`，B-02 为 Blocking。

第五轮（R5）独立方案审计，Invocation `ses_dd54adccdffekpn1YTTWBbcR2R`，full-scope：

> No blocking findings.

> 无新增非阻断发现。此前发现均已在方案中解决：

> B-01：已解决。

> B-02：已解决。

> N-01：已解决。

> 无新增 Follow-up。

> **APPROVE — `docs/plans/compaction-cache-prefix.md`，R5，第五轮全范围方案审计通过。**

> 放行仅绑定：
>
> - 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
> - Canonical plan blob：`0ee6e921c3bfbd778f1aa25315be68c567a8846e`

> 本次为方案放行。实施完成仍须取得既有用例 red/green、完整 HTTP、两包 typecheck、预算检查及独立实现审计结果。

记录前已核对 plan blob 一致，本次仅记录批准元数据与原文结论。

第六轮（R6）独立方案审计，Invocation `ses_dd3ce4f52ffejecw4JFtld0TBX`，full-scope，原文如下：

> ## Blocking findings
>
> ### B-04 V1 会把插件插入的消息误判为 tail 起点，截掉应摘要的前缀
>
> - **Violated invariant:** I2、I3；用户要求保留正常组装结果中既有选界之前的完整前缀，并保持其他行为。
> - **Evidence class:** reachable。
> - **Producer and execution path:** `experimental.chat.messages.transform` 接收可修改的消息数组，接口允许插件插入合法消息，上游没有“只能修改已有 ID”的约束。设原消息为 `[A,B,C]`，选定 head 为 `[A,B]`，tail 从 C 开始；插件在正常组装时前插 P，得到 `[P,A,B,C]`。R6 隔离候选通过 `findIndex(message => !head.some(...))` 定位边界，因此在 P 处得到 `0`，随后丢弃整个应上传前缀。
> - **Source evidence:** 插件接口见 `packages/plugin/src/index.ts:282-290`；直接调用插件并返回修改结果见 `packages/opencode/src/plugin/index.ts:444-456`；普通请求接受该投影见 `packages/opencode/src/session/prompt.ts:2277-2336`。计划引用的隔离候选明确执行上述判断，见 `D:/Temp/opencode/r6-packages_opencode_src_session_prompt.ts.after:1766-1782`。
> - **Canonical-plan evidence:** §10.3，`docs/plans/compaction-cache-prefix.md:246-250`，规定先 transform，再定位首个不在 head 中的消息；§18 将该隔离候选作为方案可行性和预算证据。
> - **Responsibility owner:** V1 `prompt.ts` 的正常消息投影及 compaction 边界映射。
> - **Concrete behavioral consequence:** 摘要请求漏掉 P、A、B，破坏请求前缀复用，也无法摘要选定内容。若摘要返回普通非空文本，现有收尾仍会保存 C 这一 tail 边界，使 A、B 离开后续模型可见历史。边界提交见 `packages/opencode/src/session/compaction.ts:586-598`，后续窗口消费见 `packages/opencode/src/session/message-v2.ts:1567-1634`。
> - **Pre-R1 baseline behavior on the same path:** 固定基线先克隆 `selected.head`，执行插件，再序列化全部可见结果，因此上述路径会上传 P、A、B。见固定基线 `packages/opencode/src/session/compaction.ts:547-558`；已核对对应基线副本和 Git diff。
> - **Round basis (later rounds):** introduced by delta。R6 新增 head 成员资格切点；R5 没有该判断。后果同时属于需求场景失败及相对基线的行为回归。
> - **Minimal correction direction:** 由正常消息组装 owner 交付原选界对应的连续前缀，撤掉“非 head ID 即 tail 起点”的判断，保留边界前的插件投影，不增加插件兼容分支或第二套组装。
>
> ## Non-blocking findings
>
> ### N-03 线上验收与提交的执行顺序需要补清楚
>
> §18 已要求线上 preflight，但 `docs/plans/compaction-cache-prefix.md:390` 又将“最终验证与独立审计通过”放在提交之前。现有 preflight 接受提交 SHA，并据此推送临时分支，见 `script/guard/preflight.ts:108-129`。
>
> 应记录候选提交、已授权推送触发 preflight、回收对应 SHA 的 CI 结果以及最终验收的顺序。既有线上执行路径已经存在，这项按记录修正处理。
>
> ## Follow-up
>
> 无新增 Follow-up。普通窗口策略、归档、供应商缓存 Benchmark 和既有恢复策略继续留在本次范围之外。
>
> ## Rejected speculation
>
> - 不要求新增摘要格式校验、补交、重试或缩窗策略。
> - 不要求保存上一请求或为 agent/model 切换添加运行时分支。
> - 未发现需要增加工具执行拦截的依据：摘要 processor 的包装先调用 `startToolCall`，其 summary 检查发生在实际执行器之前，见 `packages/opencode/src/session/processor.ts:713-715,1186-1198`。
>
> ## Requirement and traceability coverage
>
> 本轮覆盖原始要求、完整 R6、五个计划生产文件、四个既有测试文件及直接生产者和消费者；核对了索引中的 R5 正文与 R6 Revision Delta。
>
> | 范围 | 审计结论 |
> |---|---|
> | Harness 控制压缩、末尾追加原模板 | 已映射到两代原压缩入口；保留文本摘要消费路径。 |
> | 正常 system/tools、选定消息前缀 | Core 的源 ID 与 retained 边界传递有明确依据；V1 受 B-04 阻断。 |
> | 原 selector、留尾、滚动摘要材料 | R6 恢复 Core 原 recent 表示，保留 previousSummary.summary/recent；手动、自动、overflow 路径均已检查。 |
> | 请求临时性及克制范围 | 方案没有新增提示持久化、清理步骤、配置、Schema 或跨请求缓存。 |
> | 400 行预算 | 对隔离候选独立运行 Git 统计：**新增 241、删除 159，合计 400 行**。最终实现仍须重新核对行数和 1.2 倍均长限制。 |
> | 既有测试与原始缺陷敏感性 | 方案明确撤回整窗上传及 recent 表示变化所依赖的断言；结构化前缀对照能区分固定基线的专用 system 和历史压平。 |
> | 600K / 85% 验收 | 已指定真实 SessionPrompt 追加、完整 HTTP 请求捕获和连续前缀计量；大规模结果仍待线上 CI。现有 CI 会运行该测试文件。 |
>
> 本轮执行了只读 Git 核查，未重新执行测试。§18 的小规模通过数字仍属于待复核的实验记录，不能充当最终实现验收结果。
>
> ## Primary-path and fallback verdict
>
> 方案保持“正常组装 → 原选界前缀 → 末尾压缩指令 → 原摘要收尾”这一条主路径；新增替代成功路径为 0，新增诊断分支为 0。
>
> 计划级代码质量审查未发现其他需要扩展生产设计的事项。B-04 应通过修正现有投影边界解决，无需新增状态、兼容层或恢复算法。
>
> ## Release verdict
>
> **BLOCK — `docs/plans/compaction-cache-prefix.md`，R6，第六轮全范围方案审计。**
>
> 结论绑定：
>
> - 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
> - 当前方案 blob：`3e77a41953804847bba1bdc3514e1284fbbcf679`
>
> B-04 保持阻断。方案审计已达到六轮上限；修订后继续方案审计需要用户明确授权追加轮次。现有“追加一轮实现复审”授权适用于实现审计。

第七轮（R7）独立方案审计，Invocation `ses_dd3ce4f52ffejecw4JFtld0TBX`，full-scope，原文如下：

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> **B-04 已解决。** R7 改为正向定位原 retained/replay 消息 ID。此前的 `[P,A,B,C]` 场景中，tail 从 C 开始，正常投影中的 P、A、B 均会保留。
>
> 已直接核对：
> - 选界来源：`packages/opencode/src/session/compaction.ts:310-355`。
> - 候选交付：`D:/Temp/opencode/r7-packages_opencode_src_session_compaction.ts.after:546-550`。
> - 候选消费：`D:/Temp/opencode/r7-packages_opencode_src_session_prompt.ts.after:1766-1782`。
> - Canonical 定义：`docs/plans/compaction-cache-prefix.md:252-256`。
>
> **N-03 保持非阻断。** §20 已记录 preflight 需要候选提交 SHA；候选提交、推送触发 preflight、回收对应 SHA 验证结果的顺序，仍需在执行前落实。线上 600K/85% 和 preflight 通过要求保持有效。
>
> 无其他新增非阻断发现。
>
> ## Follow-up
>
> 无新增 Follow-up。普通窗口策略、归档、供应商缓存 Benchmark 和既有恢复策略继续留在本项目之外。
>
> ## Rejected speculation
>
> - 不增加摘要格式门禁、补交、缩窗重试或备用模型路径。
> - 不增加上一请求副本、跨请求缓存或 agent/model 切换检测。
> - 现有 processor 已在实际执行器之前检查 summary 工具调用，继续复用原限制。
>
> ## Requirement and traceability coverage
>
> 本轮覆盖完整 R7、首次 handoff 的全部要求、五个计划生产文件、四个既有测试文件，以及手动、自动、overflow 的直接生产者和消费者。
>
> | 范围 | 结论 |
> |---|---|
> | Harness 控制压缩、末尾追加模板 | 保留原入口和文本摘要消费路径。 |
> | 正常 system/tools 与选定前缀 | 两代均有明确组装 owner；V1 插件前插消息的边界缺陷已修正。 |
> | 原 selector、留尾和滚动摘要 | 原预算与收尾保持；Core 的前次 summary/recent 材料继续保留。 |
> | 临时消息与范围约束 | 请求局部构造；未增加持久化、清理、配置、Schema 或恢复分支。 |
> | 测试敏感性 | 继续修改既有用例；前缀断言能检出固定基线的专用 system 和历史压平问题。插件夹具沿用同一前缀断言。 |
> | 600K / 85% | 使用正常 SessionPrompt 追加及完整 HTTP 捕获，按连续共同前缀计量；线上验收仍待实施阶段完成。 |
> | 生产差异预算 | 独立 Git 统计为 **新增 240、删除 159，合计 399 行**。最终实现仍须核对 400 行及 1.2 倍均长限制。 |
>
> 已逐文件比较 R6/R7 隔离候选：三个 Core 文件一致；V1 增量限于 head 参数改为 retained/replay ID，以及对应边界定位。修订没有增加新的状态、配置或成功出口。
>
> 本轮完成源码、实验脚本和只读 Git 核查，未重新运行测试；计划中的小规模实验结果不能替代最终实现验证。
>
> ## Primary-path and fallback verdict
>
> 主路径保持：
>
> **正常组装 → 原选界对应的连续前缀 → 末尾压缩指令 → 原摘要收尾。**
>
> 新增替代成功路径为 0，新增诊断分支为 0。
>
> 计划级代码质量检查通过。R7 用原边界数据修正投影，生产差异比 R6 减少一行；没有为解决 B-04 扩展兼容层或恢复算法。
>
> ## Release verdict
>
> **APPROVE — `docs/plans/compaction-cache-prefix.md`，R7，第七轮全范围方案审计通过。**
>
> 放行仅绑定：
>
> - 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
> - Canonical plan blob：`e357c25f00b262ec88eea1c3ef937330eb54d58f`
>
> 本次为方案放行。实施完成仍须取得当前候选的既有用例 red/green、完整 HTTP、两包 typecheck、差异与均长检查、线上 600K/85% 和 preflight 结果，并通过已授权的全范围实现复审。

记录前已核对上述 plan blob 一致；本次只记录审计结论及批准元数据，不修改设计。

### 第八轮完整方案审计

Audited revision: R8。Full scope: yes。Invocation: `ses_dd2b69774ffebHSN9WXWuP0qV4`。本轮使用用户追加的方案审计额度，实现复审额度尚未使用。审计原文如下。

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

**N-04：部分证据描述仍停留在中间版本。**
`docs/plans/compaction-cache-prefix.md:171-172` 仍写着“尚未应用边界”“手动当前传空 notice”。当前源码已包含 retained 边界和共用 system 准备，见 `packages/core/src/session/compaction.ts:262-267`、`packages/core/src/session/runner/llm.ts:836-840`。这些记录宜标为历史状态；R8 正文的目标和修改位置已经明确，此项不影响实施放行。

此前的插件前插消息、手动 system/格式准备、末尾提醒交付问题保持已解决。R8 没有撤回这些修复。

## Follow-up

无新增 Follow-up。

**R8 的性能验收仍属于本项目必需工作。** 已直接读取原始 benchmark artifact：R7 的 compact 场景确有 CPU **640 → 1020ms**、compactMs **325 → 537.4ms** 的退化。R8 的方案放行不将这项失败记为已解决；修复后的冷／暖配对结果仍按计划验收。

## Rejected speculation

- 不增加摘要格式门禁、补交、缩窗重试、备用模型或跨请求缓存。
- 不增加临时提示落库、消失及清理断言。
- 不增加摘要工具执行拦截：原 processor 在执行器调用前已有 summary 检查，见 `packages/opencode/src/session/processor.ts:715,1195-1197`。
- 不将一般化的并发、异常输入或未来插件行为扩展为新修复要求。

## Requirement and traceability coverage

本轮覆盖完整 R8、原始需求、相对固定基线保留的全部改动，以及手动、自动、overflow、重复压缩和新增基准路径；同时核对了历史审计记录与 R8 Revision Delta。

| 要求 | 审计结论 |
|---|---|
| Harness 控制压缩，末尾追加模板 | 两代均保留原摘要入口、文本消费与收尾。 |
| 正常 system/tools 和完整选定前缀 | Core 使用正常 request；V1 通过正常转换及原 tail ID 定位连续前缀。上传专用压平和二次裁短被删除。 |
| 原选界、留尾和滚动摘要 | 原 selector、预算及结果 owner 保持；前次 summary/recent 材料继续交付。 |
| 手动准备减少无用查询 | `Session.get` 已有 `request:false` 接口；该路径消费者使用基础字段。见 `packages/opencode/src/session/session.ts:523-526`。 |
| 边界读取保持语义 | 原 proof 的 boundary 就是 `JSON.stringify(CompactionBoundary.latest(...) ?? null)`；R8 直接复用同一 owner 和编码。见 `packages/opencode/src/session/message-v2.ts:1726-1730`。 |
| 冷／暖性能归因 | 新暖机步骤位于采样前，复用原 compact 场景和预算；原冷场景、失败判定与清理路径保留。 |
| 600K／85% 与测试敏感性 | 既有真实 SessionPrompt 用例按请求正文增长触发压缩，比较完整 HTTP 输入的连续前缀；能检出固定基线的历史压平问题。 |
| 修改预算与测试数量 | 独立 Git 统计隔离候选：应用 **398 行**，基准执行代码 **10 行**，合计 **408/420 行**。计划新增一个计量用例及一个暖机场景，低于九项上限。 |

本轮完成源码、隔离候选、原始性能 artifact 和只读 Git 核查；未重新执行测试。计划中的 R8 测试通过数字仍需在实际实现审计时核对，最终差异也须重新检查平均行长限制。

## Primary-path and fallback verdict

主路径保持：

**正常请求组装 → 原选界对应的连续前缀 → 末条压缩指令 → 原摘要消费与收尾。**

新增替代成功路径为 **0**，应用诊断决策面为 **0**。暖机逻辑只承担测试计量，不参与应用成功判定。

计划级代码质量检查通过。R8 使用已有基础查询和边界接口删除未消费的工作，没有引入新的生产缓存、配置或恢复策略。新增测量能力对应用户明确要求的性能归因，原性能门禁保持有效。

## Release verdict

**APPROVE — R8，第八轮全范围方案审计通过。**

放行仅绑定：

- Canonical plan：`docs/plans/compaction-cache-prefix.md`
- Plan blob：`828f12e42703ec051dfa9e33699baef448185eb1`
- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`

本次放行允许实施该方案。最终完成仍须取得当前候选的独立实现审计、必要测试与类型检查、差异／均长核查，以及用户指定顺序下的 HTTP/API、线上 600K／85% 和冷／暖 preflight 结果。
```

### 第九轮方案审计（R9）

Invocation: `ses_dceec67bcffeBV5lvaPuKB4c7W`。以下为独立审计原文：

## Blocking findings

### B-05 Native 手动压缩链路仍会丢掉用户当前选择的 model/variant

- **Violated invariant:** R15 / I9。用户要求“如果我们手动压缩的话，那就使用当前用户所选择的模型以及模型变体”。
- **Evidence class:** reachable。
- **Producer and execution path:** Web 用户切换模型或 variant → `local.model` 保存本地选择 → `useSessionCommands.compact` 传入模型对象 → `createCompatibleApi` 在 Native 服务上选择 `input.current` → Native Client 序列化请求 → Server 调用 `SessionV2.compact` → Core runner 从持久 Session 解析模型。R9 只补齐了 V1 `summarize` 分支，Native 分支仍丢弃传入对象。
- **Source evidence:**
  - 本地选择写入：`packages/app/src/context/local.tsx:264-275,301-315,344-357`。
  - 手动压缩生产者：`packages/app/src/pages/session/use-session-commands.tsx:311-327`。
  - 实际协议分流：`packages/app/src/utils/server-compat.ts:86-90`。
  - App 使用的 Client 来源：`packages/app/package.json:57`；其实际序列化器仅发送 `id`：`packages/app/node_modules/@opencode-ai/client/dist/promise/generated/client.js:332-339`。
  - 当前仓库 Native Client 同样没有模型请求体：`packages/client/src/generated/client.ts:431-441`。
  - Native 合同与 handler：`packages/protocol/src/groups/session.ts:257-269`、`packages/server/src/handlers/session.ts:217-229`。
  - Core 最终读取持久 Session：`packages/core/src/session/runner/llm.ts:823-834,868`。
- **Canonical-plan evidence:** §6 包含 Core 手动入口；§7 I9 要求交付客户端当前模型引用；§10.3、§15 的模型传递修改仅覆盖 V1；§16 新增测试调用的是 `sdk.session.summarize`，没有经过 Native `compact` 分支。见 `docs/plans/compaction-cache-prefix.md:262,281,354,433-447,475`。
- **Responsibility owner:** 实际 Native 手动压缩的模型交付链路及 Core 模型选择入口。
- **Concrete behavioral consequence:** 已有 Native Session 使用模型 A/high，用户在 Web 选择 B/low 后直接压缩，R9 仍会让 Core 使用持久 Session 中的 A/high；即使只切换 variant，也会继续使用旧值。
- **Pre-R1 baseline behavior on the same path:** 固定基线同样存在该遗漏；上述 App、Protocol、Server 和 Core admission 文件相对固定基线无差异。本轮明确要求修复手动模型选择，因此该路径属于需求覆盖缺口。
- **Round basis (later rounds):** strict class：R9 新增的明确需求场景仍失败。
- **Minimal correction direction:** 在实际 Native 手动入口完成同一个当前 model/variant 的交付和消费，复用现有模型解析，并将该路径纳入既有预算和行为验证。

## Non-blocking findings

无新增代码类非阻断发现。

**审计轮次存在待决事项。** 计划已记录八轮方案审计，并在 §1 明确前次追加额度已经使用；§20 的“新建独立审计任务”不提供额外轮次授权。B-05 保留为阻断开放项，继续返工复审前须取得用户明确的追加授权。依据：`.opencode/policy/first-principles-engineering.md:591-600`、`docs/plans/compaction-cache-prefix.md:101,572`。

## Follow-up

无新增范围外修复事项。

冷／暖性能验收继续属于本任务的未完成工作，按计划保留原门禁和结果报告；本轮方案审计不关闭此前性能失败。

## Rejected speculation

- 一次去 tail 重试已有用户明确授权，归 compaction 业务层处理；无需另建恢复框架。
- 不要求多级缩减、备用模型、摘要格式门禁或额外兼容分支。
- 不要求保存上一请求，也不要求临时提示的落库、消失或清理测试。
- 原 selector、网络重试及最终错误出口继续由现有 owner 管理，不追加无需求依据的判断。

## Requirement and traceability coverage

本轮核对了完整 R9、Revision Delta、固定基线后的全部保留改动、九个本轮手写生产文件候选，以及直接相关的生产者、消费者和测试。

| 范围 | 审计结果 |
|---|---|
| 完整正常历史首发、末尾追加模板 | 两代方案均沿正常请求表示组装，保留 system/tools 与原摘要材料。 |
| tail 数量短句、超限后去 tail 一次 | 已映射到两处 compaction；第二次失败沿原出口，网络重试继续复用原策略。 |
| 自动模型及 variant | 当前 turn 的模型引用已有传递路径，方案保留该路径。 |
| 手动当前模型及 variant | V1 的 TUI、ACP、Web→SDK→HTTP 链路有修改映射；Native 分支受 B-05 阻断。 |
| 原留尾、滚动摘要、插件投影与收尾 | 保留既有 owner；此前插件前插消息及手动 system/tools 修复未被撤回。 |
| 测试与缓存证据 | 已读取测试和隔离候选；原始 usage artifact 确认裁尾请求为 `16,128 / 234,755`，完整请求为 `246,656 / 251,353`。这些数据支持完整首发方向。 |
| 文件、行数、测试和均长预算 | 计划规定了计数范围；正式生成后的完整增删及均长仍须执行核查。 |

本轮执行了只读 Git 检查，未重新运行测试、生成或类型检查。计划中的 R9 red/green 数字保留为实验记录，最终实现仍须按指定命令验证。

## Primary-path and fallback verdict

压缩主路径清晰：

**正常请求组装 → 完整历史与末尾指令 → 原摘要收尾；首次上下文超限时，按原 tail 边界调用同一 attempt 一次。**

该重试对应用户明确要求，未扩展成多套成功算法。新增应用诊断决策面为 0。

计划级代码质量检查未发现需要增加生产防御逻辑的理由。B-05 应通过补齐实际入口的数据交付解决；无需新增缓存、兼容开关或未来策略接口。

## Release verdict

**BLOCK — `docs/plans/compaction-cache-prefix.md`，R9。**

结论绑定：

- Plan blob：`1f56944c63bc10c2b66b166fd6e5dc21dc635830`
- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
- 本轮增量基准：`d906df6dd191baf681611e38ed0dc96038d17106`

B-05 解决并取得后续复审授权前，当前修订保持禁止实施。

### 第十轮方案审计（R10）

Invocation: `ses_dceec67bcffeBV5lvaPuKB4c7W`。记录前 `git hash-object` 已核对批准正文为 `5f20cd88edb41fe74f96a47074fb7f9bccc6bb1e`。以下为独立审计原文：

```markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

**B-05 已解决。** R10 在现有 App 协议适配入口，将 Native 手动压缩改为先等待 `switchModel` 完成，再调用原 `compact`，完整交付当前 provider、model 和 variant。

已直接核对调用链：

- 候选交付：`D:/Temp/opencode/compaction-r10-candidate.patch:338-359`。
- Native handler 原样交付模型引用：`packages/server/src/handlers/session.ts:164-178`。
- 原 `switchModel` 发布事件，projector 更新完整模型引用：`packages/core/src/session.ts:490-503`、`packages/core/src/session/projector.ts:584-593`。
- 手动 runner 随后读取 Session 并解析该选择：`packages/core/src/session/runner/llm.ts:823-834,868`。
- 既有测试覆盖模型选择持久化及 variant 解析：`packages/core/test/session-create.test.ts:494-510`、`packages/core/test/session-runner-model.test.ts:175-215`。

该修复复用现有接口，没有增加缺省回退或重复模型解析。

**审计额度已补齐。** Canonical §1 已记录用户追加最多两轮方案复审和两轮实现审计的授权。本轮使用其中第一轮方案复审额度。

## Follow-up

**F-01：既有 Native compact 响应合同仍不一致。** App 固定版本 Client 的 `compact` 期望 HTTP 200 和 `data`，当前 Native Server 返回 HTTP 204，见：

- `packages/app/node_modules/@opencode-ai/client/dist/promise/generated/client.js:332-339`
- `packages/server/src/handlers/session.ts:217-229`

固定基线已有这一差异，R10 仍原样转交压缩响应；本轮新增 App 用例验证的是请求序列化。此项单列为范围外后续事项，不要求本次增加兼容分支或修改响应合同。

## Rejected speculation

- 不增加模型选择锁、缺参检查、旧客户端兼容或额外错误恢复。
- 不增加多级 tail 缩减、备用模型、摘要格式门禁。
- 不增加上一请求缓存或临时提示的生命周期测试。
- Native 使用现有选择接口后继承 Session 模型，已有 owner 足以承担该行为，无需扩展 `compact` 公共接口。

## Requirement and traceability coverage

本轮保持完整范围：原始需求、R10 全文、Revision Delta、固定基线后的保留改动、九个本轮生产文件候选及直接受影响的调用链和测试。

| 范围 | 审计结论 |
|---|---|
| 完整历史首发、末尾追加模板 | 两代继续复用正常请求表示，保留 system/tools、历史角色及原摘要材料。 |
| tail 数量短句和一次去 tail 重试 | 与 R9 相同；仅上下文超限触发，第二次失败及网络错误保持原 owner。 |
| 自动模型及 variant | 保留当前 turn 已采样的选择。 |
| 手动模型及 variant | V1 整体交付；Native 通过现有 `switchModel` 完成交付，B-05 已解除。 |
| 原留尾、插件投影和摘要收尾 | 原路径保持；此前修复未被撤回。 |
| 测试敏感性 | 新 App 参数化用例使用真实两代客户端，分别检出 V1 丢 variant、Native 丢整个选择；对应代码见隔离脚本 `compaction-r9-probe.ts:247-270`。 |
| 修改预算 | 候选记录为九个手写生产文件、116 行；修改四个测试文件、参数化新增两例。正式生成后的全部生产增删和均长仍须重新核查。 |
| 缓存及性能验收 | 600K／85%、原冷／暖性能门禁及 Commit 后 HTTP/API、Push/preflight 顺序保持。 |

本轮读取了源码、测试、完整候选补丁，并比较了 R9／R10 候选差异；未重新执行测试、生成或类型检查。计划中的执行结果不替代最终实现验证。

## Primary-path and fallback verdict

主路径保持：

**正常请求组装 → 完整历史与末尾压缩指令 → 原摘要收尾；首次上下文超限时，按原 tail 边界调用同一 attempt 一次。**

Native 新增的模型选择交付发生在压缩之前，属于现有模型选择合同的正常调用。唯一新增恢复分支仍是用户明确要求的一次去 tail 重试，应用诊断决策面为 0。

计划级代码质量检查通过。R10 的增量集中在原适配入口，其他方法保持原引用；没有增加运行时检查、错误吞并、缓存或未来策略接口。

## Release verdict

**APPROVE — R10，第十轮全范围方案审计通过。**

放行仅绑定：

- Canonical plan：`docs/plans/compaction-cache-prefix.md`
- Plan blob：`5f20cd88edb41fe74f96a47074fb7f9bccc6bb1e`
- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
- 本轮增量基准：`d906df6dd191baf681611e38ed0dc96038d17106`

记录本次批准后，可实施该精确修订。最终完成仍须通过生成与预算核查、规定测试和类型检查、独立实现审计，以及用户指定顺序下的 HTTP/API 和线上 preflight。
```

### 第十一轮方案审计（R11）

Invocation: `ses_dceec67bcffeBV5lvaPuKB4c7W`。记录前已核对正文blob `f0e06ef81536311830b32acdf5884984b2f425f8`。以下为独立审计原文：

```markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

**R11 的修正方向成立，B-05 保持已解决。**

R10 将 `compact.model` 收紧为必填，破坏了现有共享 API 的类型合同。已直接核对三个消费者：

- `packages/app/src/context/server-sync.tsx:227,233,494`
- `packages/app/src/context/server-session.ts:196-200`
- `packages/app/src/context/global-sync/bootstrap.ts:330-344`

R11 恢复原可选参数，仅在提供当前选择时调用 `switchModel`。App 手动入口仍明确传入完整模型对象，因此当前模型及 variant 的交付保持有效。候选修正见 `D:/Temp/opencode/compaction-r9-probe.ts:275-283`。

**一处记录可同步：** `docs/plans/compaction-cache-prefix.md:520` 仍写着 SDK 尚待正式生成，而 §15 已记录生成完成。当前 Git diff 确认三个生成文件共新增六行；这属于非阻断的历史状态说明修正。

## Follow-up

**F-01 保持原分类。** App 固定版本 Native Client 的 `compact` 响应预期与当前 Server 的 HTTP 204 合同仍有既有差异。R11 未改变该路径，本次继续不修响应兼容、不增加旁路。

## Rejected speculation

- 不要求修改 App 同步层来适配本次类型收紧。
- 不要求新增缺参拒绝、默认模型推断、模型选择锁或错误恢复。
- 不要求扩展 Native 公共协议、增加响应兼容层或未来 tail 策略接口。
- 不增加临时提示的持久化、消失或清理测试。

## Requirement and traceability coverage

本轮覆盖原始需求、最新 App/Web 最小修改要求、完整 R11、Revision Delta、固定基线后的保留改动，以及当前全部任务相关生产、生成和测试差异。

| 范围 | 审计结论 |
|---|---|
| 完整历史首发、末尾压缩指令 | 两代主路径保持正常 system/tools/messages 组装。 |
| tail 短句及一次去 tail 重试 | 保留已批准设计；网络重试和最终错误仍归原 owner。 |
| 自动模型及 variant | 继续沿用当前 turn 的选择。 |
| 手动当前模型及 variant | V1 整体交付；Native 有选择时先完成原 `switchModel`，随后压缩。 |
| App/Web 最小修改 | R11 只撤回必填类型收紧并保留原可选合同；共享同步层、状态管理和公共 Native 协议保持。 |
| 原摘要、留尾及插件投影 | 既有行为和此前修复继续保留。 |
| 预算 | 当前 R10 实际为九个手写生产文件、116 行，加生成六行共122行；R11目标预计120行。测试仍为四个文件、新增两个参数化用例。 |
| 验证 | 既有前缀、重试、模型交付及600K／85%验收映射保持；正式 App 类型检查和扩大回归仍待完成。 |

本轮执行了只读 Git 核查，当前任务差异的 `git diff --check` 通过。未重新执行测试或类型检查。被用户中止的 compiler-host 诊断继续记为未取得结果。

## Primary-path and fallback verdict

主路径保持：

**正常请求组装 → 完整历史与末尾指令 → 原摘要收尾；首次上下文超限时，按原 tail 边界重试一次。**

Native 未提供 `model` 时直接调用原 `compact`，属于原接口合同的 **pass-through**。提供选择时先交付完整引用，选择失败继续向调用方传播。该修正没有建立失败后的替代成功路径。

计划级代码质量检查通过。恢复原参数合同能解决当前类型接线问题，改动集中在原适配入口，符合最新的最小修改要求。实际实现仍须通过包内类型检查及最终均长核查。

## Release verdict

**APPROVE — R11，第十一轮全范围方案审计通过。**

放行仅绑定：

- Canonical plan：`docs/plans/compaction-cache-prefix.md`
- Plan blob：`f0e06ef81536311830b32acdf5884984b2f425f8`
- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
- 本轮增量基准：`d906df6dd191baf681611e38ed0dc96038d17106`

本轮使用最后一轮已授权方案复审额度，尚余两轮实现审计额度。记录批准后可实施该精确修订；完成状态仍取决于规定测试、类型检查、预算核查、独立实现审计，以及指定顺序下的 HTTP/API 和线上 preflight。
```

## 23. Implementation Evidence

### 当前修订状态

R11本地实现及独立实现审计已通过，可进入用户指定的提交/Push/HTTP顺序；最终线上验证仍待完成。任务增量为17个文件：9手写生产、3生成、4既有测试、本文档；生产增删120/140，新增2个参数化用例，无新测试文件。原始固定基线24个代码路径的完整diff为 `D:/Temp/opencode/compaction-r11-full.patch`（blob `72fa450f6bfb2f949dabeea81691911ddc9aa8f0`）；本轮增量为 `compaction-r11-increment.patch`（blob `b9703846c405c7940f1abe34db33b4582dc49b47`）。完整patch含TUI的6行既有视口修改，归属无关提交d50ece36e8，不计入本任务增量或放行。其余agent暂存内容保持原状。

| 最终命令/范围 | 工作目录 | 结果 |
| --- | --- | --- |
| `bun run test test/session-runner.test.ts` | core | 105 pass、0 fail、1191 expect；43.46s |
| `bun run test test/session-compaction.test.ts test/session-runner-message.test.ts test/session-runner-model.test.ts test/session-create.test.ts` | core | 53 pass、0 fail、290 expect |
| `bun run test test/session/compaction.test.ts` | opencode | 76 pass、1既有skip、0 fail、336 expect；100.06s |
| `bun run test test/session/prompt.test.ts -t 'manual compaction stops after summarizing retained tool tail\|auto compaction resumes without compacting retained old tail usage again\|session context:\|decide sends no tools\|decide starts context'` | opencode | 7 pass、0 fail、50 expect；14.47s |
| `bun run test test/server/httpapi-sdk.test.ts` | opencode | 18 pass、0 fail、35 expect；47.49s |
| `bun test src/utils/server-compat.test.ts` | app | 12 pass、0 fail、31 expect；365ms |
| `bun test --timeout 30000 --only-failures test/benchmark.test.ts` | script/guard | 18 pass、0 fail、106 expect |
| `bun typecheck` | core、opencode、tui、app、sdk/js，各包目录 | 五包均exit 0；App正式检查替代已中止的TEMP compiler-host诊断 |
| `bun script/generate.ts` | 根目录 | exit 0；SDK、Client、OpenAPI按既有脚本生成，语义diff仅3文件6行 |
| `bun script/guard/check.ts . --files <本轮16个代码/生成路径>` | 根目录 | 0错误，3条非阻断提示；没有修改规则或基线 |
| `git diff --check` | 根目录 | exit 0 |
| `bun D:/Temp/opencode/compaction-change-metrics.ts d906df6dd191baf681611e38ed0dc96038d17106 140 D:/Temp/opencode/compaction-r11-increment.patch` | 根目录 | exit 0；生产120行，所有手写文件均长<=1.2 |

Auto模拟本地60K夹具的每轮输出原来仍为线上600K的12K，完整首发纳入刚完成输出后比例81.18%。现将payload随target等比例缩小，线上600K的payload仍为原6000次重复，85%断言和请求比较逻辑不变。本地最终working=59,867、shared=59,754、total=61,895，比例96.5409%；工作与压缩均auto。用户授权的真实完整前缀缓存实验98.1313%继续作为原始症状证据。

旧排除tail的断言已按完整首发同步，保留所有留尾结果、重复压缩、最终错误和网络错误回归。Core readonly数组的Bun断言类型已改为展开预期值。新增生产恢复分支仅一次去tail；Native无model继续原pass-through，传入model则先交付现有选择接口；没有新缓存或未来接口。

最终排版后又运行Core三个相关用例（3 pass/124 expect）、V1三个相关用例（3 pass/31 expect）和App全文件（12 pass/31 expect）。独立实现审计、提交、完整HTTP/API、线上600K和原冷/暖preflight仍待按既定顺序完成。F-01保留为范围外既有Native响应合同差异。

### 实施期间的失败与修正

R10已按批准候选实施到工作树，生产9手写文件116行，正常生成6行，合计122行。Core定点先2 fail，实施后2 pass/35 expect；V1定点先2 fail，实施后2 pass/22 expect；App两协议先2 fail，实施后全文件12 pass/31 expect。Core模板/投影/模型/Session四文件53 pass；生成成功，Client产物无语义差异。未提交。

扩大回归后Core runner为104 pass/1 fail、V1 compaction为74 pass/1 skip/2 fail，均是此前“首发排除tail”的旧断言，按已批准完整首发要求同步。Core类型检查还发现readonly消息数组与Bun expect可变数组类型不兼容，预期值展开为新数组即可。

App `bun typecheck` 在 `server-sync.tsx:227,233,494` 报TS2345/TS2322：R10收紧后的CompatibleApi不能交给原ServerApi消费者。R11撤回该类型收紧并保持原无选择调用；当前仓库仍停在R10，方案阶段用TEMP `R11_PROBE=1`验证，批准后再修改。其他已批准行为不变。旧test/build最终成功，旧guard冷compact性能失败仍待本轮原门禁验收。

### Post-Commit Verification and Repair Investigation

R7 已隔离提交为 `6c70a33070f4776b399b3eeb02e6fdf1bf6c119f`，仅包含本项目十个路径。普通 `git push origin dev1-smark` 经原 hooks 启动 preflight：<https://github.com/SMARK2022/opencode/actions/runs/46436461676>。preflight 未通过，远端 `dev1-smark` 仍为 `b532a24593275efb55850856375e51121ebc7215`；当前本地领先一个提交，未绕过门禁推送。

- 提交后完整 HTTP/API：`D:/Temp/opencode/compaction-r7-postcommit-http.stdout.log:4037-4038`，225 pass、0 fail、0 skip、missing=0、extra=0、`HTTPAPI_EXIT=0`；stderr 为空。
- 线上 opencode 全量通过，包含当前 CI 600K/85% 自动压缩用例；成功套件的原始数值未随失败日志 artifact 导出，不虚填比例。
- 线上 Core 全量：1283 pass、9 skip、1 fail。`test/session-runner-message.test.ts:318` 仍预期不带 ID 的 `Message.system(...)`；当前正常 system 投影按 R7 保留 `id: msg_system`。本地只运行该既有用例已复现同一 red，0 pass、1 fail、899ms。修正应同步这一既有完整对象断言，不新增用例、文件或断言。
- 性能 artifact：`D:/Temp/opencode/compaction-r7-bench/bench.json`，仅 compact 场景退化；30 对样本，CPU 中位数 640 -> 1020ms，compactMs 325 -> 537.4ms，p=9.313225746154785e-10。这是本次新增代码路径的成本，不调整比较基线、阈值或 Guard。
- benchmark 走重启后的 `/session/{sessionID}/summarize` 手动入口。线上 extended 原始日志 `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_22cdd0298001fO2hXRB3BJpg5m:10881-10906` 显示新请求在 processor 前启动 shell、watcher、project-copy refresh 和 Location 服务；processor 本身约59ms，旧请求约64ms。额外耗时位于新加入的正常请求准备。

TEMP 单个既有用例诊断脚本：`D:/Temp/opencode/compaction-preparation-probe.ts`。仅内存加载改造现有 retained-window 用例，先直接写入原 seed，再调用真实手动入口，以对应重启后第一次压缩；未运行本地全量或重型 Benchmark。仓库生产和测试仍为已提交 R7。

执行命令（cwd `packages/opencode`）：`bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-preparation-probe.ts test/session/prompt.test.ts -t 'rebuilds a retained window after Compaction and its undo'`。冷调用正常准备约3932ms，进程 CPU user 907000us / system 2031000us；其中 references 初始化约2655ms。热调用约79ms。另一轮细分：LayerNode hoist/compile 约1.6ms，Location layer build 约3120ms；因此没有把代价归因于图编译。

已核对的链路是新手动 prepare -> `SystemPrompt.environment` -> `Reference.Service.list` 的 `locations.get` -> 完整 Location graph 构造。`location-services.ts` 的 group 包含 ProjectCopy.refresh、Watcher、Runner 等；`Reference.list` 实际只读取已物化信息。Reference 同时接受配置和插件 transform，不能为性能直接跳过 reference 内容或另建未经验证的数据源。

已排除的 TEMP 候选：将新手动准备中的工具、skills、environment、instructions、MCP 并行。现有用例仍通过，但冷准备约6832ms，CPU user 1500000us / system 2875000us，未减少产生的工作，因此不进入生产方案。该候选仅由临时环境 `COMPACTION_PREP_PARALLEL=1` 启用，没有仓库开关。

R8 修复限定为新手动准备的多余统计/proof 查询，不更改共享初始化。原样保留正常 system/tools 和冷基准；再以独立暖机对照确认剩余成本。以下是已执行的隔离证据，最终仍须由同一候选线上 A/B 和完整原测试给出结论。

### R8 Isolated Evidence

`D:/Temp/opencode/compaction-causal-probe.ts` 在既有 retained-window/undo 用例中只改变临时夹具：相同8轮、每轮16K字符，种子预置相同Git上下文。`CAUSAL_SIDE=base` 从线上比较基线 `b532a24593275efb55850856375e51121ebc7215` 以内存方式加载本任务五个生产源；head 为已提交候选。warm 在独立会话完成同一条普通请求，只用于排除冷初始化；没有在仓库中缓存请求。诊断命令是包目录的 `bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-causal-probe.ts test/session/prompt.test.ts -t 'rebuilds a retained window after Compaction and its undo'`。

| Diagnostic | Wall / CPU ms | Scope |
| --- | --- | --- |
| base / cold | 876.2 / 1172 | 同一已持久历史，直接手动压缩 |
| head / cold | 4141.7 / 3797 | 新正常准备首次初始化，不能据此认定全部差额必要 |
| base / warm | 87.3 / 93；84.2 / 78；88.3 / 110 | 原流程、相同匹配夹具；单次结果波动如实保留 |
| head / warm | 162.2 / 171；153.7 / 172 | 排除冷启动后仍有新增开销，否定“只有冷加载退化”的解释 |
| head / 冻结依赖输出 | 153.2 / 203 | 仅TEMP在测量前保存真实正常system/tools输出，仍慢，故继续定位新增逻辑 |
| request:false / warm | 109.5 / 110；99.3 / 94 | 唯一manual锚点改成已有基础读取；Session.get由约44ms降至0.6-1.7ms |
| request:false / 冻结依赖输出 | 110.4 / 78 | 不足以宣称统计上的全部无退化；线上同机配对仍是必要证据 |

最初一次metadata原型替换命中了另一处get调用，不能用作修复样本；已收紧到唯一manual锚点后得到表中修复结果。单独改boundary的暖机测量170.6/188未消除主要差额，完整proof约1.5-4ms；删除它是去掉未消费的工作，不宣称它解决全部性能问题。

原线上artifact已重新逐场景解析：list/open/stream/abort/continue/tools/revert/tui各15对样本，无regressed指标且无执行错误；compact的30对样本仍是CPU和compactMs退化。不能用其他场景通过代替本轮新增暖机对照。

最终隔离候选为 `D:/Temp/opencode/compaction-r8-probe.ts`。它只在内存改变第15节对应增量；原冷基准、预算数值和CI workflow均保持。

| Command | Directory | Observed result |
| --- | --- | --- |
| `R8_WARM_BASELINE=1` 下 `bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-r8-probe.ts test/benchmark.test.ts -t 'dependency warmup completes before scenario CPU sampling'` | `script/guard` | 0 pass / 1 fail；prepared预期1000、实际0，CPU断言仍为10 |
| `bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-r8-probe.ts test/benchmark.test.ts` | `script/guard` | 18 pass、0 fail、106 expect，3.14s；暖机计量用例只1个对象断言 |
| `bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-r8-probe.ts test/session-runner-message.test.ts` | `packages/core` | 14 pass、0 fail、96 expect，1.13s；用例和断言数不增加 |
| `bun test --timeout 30000 --only-failures --preload D:/Temp/opencode/compaction-r8-probe.ts test/session/prompt.test.ts -t 'session context:|decide sends|decide starts|manual compaction stops|auto compaction resumes|rebuilds a retained window after Compaction and its undo'` | `packages/opencode` | 8 pass、0 fail、55 expect；Auto/Auto输入55478、共享55441、总56260、比例0.9854425879843584 |
| `bun D:/Temp/opencode/compaction-r8-probe.ts` | 仓库根 | 固定基线下应用398行、基准执行代码10行、保守合计408/420；最大新增行均长比1.176 |

上述单例计时不替代线上性能判定。本地不运行A/B Benchmark套件；本轮Commit后由普通Push触发原preflight，extended自动包含新增暖机对照，仍比较原远端基线及同一候选。实际工作区实施后再跑相同定点测试、两包typecheck、Guard必要静态检查和独立完整实现审计。

### Current R8 Implementation

已按批准范围落地，与审计隔离候选逐文件字节对照一致。R8相对已提交R7仅6个代码文件，43新增/6删除；相对固定基线的完整14文件diff位于 `D:/Temp/opencode/compaction-r8-implementation.patch`，blob为 `e67dbe834f0594c2681ae60da132921b18a406f3`。应用仍398行，含基准执行代码共408/420；全部14文件新增行均长比低于1.2，最大1.176。没有新增生产缓存、条件回退、配置、Schema或共享初始化；未触碰他人暂存内容。

现有Core system映射用例先由原工作树复现red，改同一预期后全文件green。新增计量用例已在实际工作树先red：prepared预期1000、实际0；随后添加已批准的采样前warm步骤，全文件green。总新增1个Bun用例、1个基准场景，新增1个expect对象断言及暖机沿用的正常回复检查。N-04的两处历史证据描述已更正，无设计变化。

| Actual command | Directory | Result |
| --- | --- | --- |
| `bun test --timeout 30000 --only-failures test/benchmark.test.ts -t 'dependency warmup completes before scenario CPU sampling'` | `script/guard` | 实施warm前0 pass、1 fail，单断言检出prepared=0 |
| `bun test --timeout 30000 --only-failures test/benchmark.test.ts` | `script/guard` | 18 pass、0 fail、106 expect，4.96s |
| `bun run test test/session-compaction.test.ts test/session-runner.test.ts test/session-runner-message.test.ts` | `packages/core` | 124 pass、0 fail、1343 expect，76.04s |
| `bun run test test/session/compaction.test.ts` | `packages/opencode` | 76 pass、1个既有skip、0 fail、336 expect，119.64s |
| `bun run test test/session/prompt.test.ts -t 'session context:|decide sends|decide starts|manual compaction stops|auto compaction resumes|rebuilds a retained window after Compaction and its undo'` | `packages/opencode` | 8 pass、0 fail、55 expect，22.25s；Auto/Auto共享55440/总56259=98.5442% |
| `bun typecheck` | `packages/core`、`packages/opencode` 分别运行 | 均exit 0 |
| `bun run lint packages/core/src/session/compaction.ts packages/core/src/session/runner/llm.ts packages/core/src/session/runner/to-llm-message.ts packages/opencode/src/session/compaction.ts packages/opencode/src/session/prompt.ts packages/core/test/session-compaction.test.ts packages/core/test/session-runner.test.ts packages/core/test/session-runner-message.test.ts packages/opencode/test/session/compaction.test.ts packages/opencode/test/session/prompt.test.ts script/guard/bench/harness.ts script/guard/bench/opencode.ts script/guard/bench/budgets.ts script/guard/test/benchmark.test.ts` | 仓库根 | 14文件、156 warnings、0 errors；原始输出 `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_22d55e0a1001SSZjCDpkpDLsXo` |
| `bun script/guard/check.ts . --files packages/core/src/session/compaction.ts,packages/core/src/session/runner/llm.ts,packages/core/src/session/runner/to-llm-message.ts,packages/opencode/src/session/compaction.ts,packages/opencode/src/session/prompt.ts,packages/core/test/session-compaction.test.ts,packages/core/test/session-runner.test.ts,packages/core/test/session-runner-message.test.ts,packages/opencode/test/session/compaction.test.ts,packages/opencode/test/session/prompt.test.ts,script/guard/bench/harness.ts,script/guard/bench/opencode.ts,script/guard/bench/budgets.ts,script/guard/test/benchmark.test.ts` | 仓库根 | 规则器检查10个package文件，0 errors、2个defensive-check提示；基准夹具由上列测试/lint验证 |
| `$env:R8_ACTUAL='1'; bun D:/Temp/opencode/compaction-r8-probe.ts` | 仓库根 | 逐文件与批准隔离候选一致；398+10=408行，均长全部通过 |
| `git diff --check` | 仓库根 | 通过；审计记录中的Markdown行尾双空格已去掉 |

原始线上性能反馈仍未关闭。按用户顺序，完整实现审计后先Commit，再Push触发原preflight，并行完整HTTP/API；新候选的600K、冷/暖配对及其他场景结果尚未产生。R7的线上失败保持原样，不以本地功能测试或计量夹具通过替代性能证明。

### Previous R7 Implementation

当前候选包含第 15 节五个生产文件、四个既有测试文件。相对固定基线新增生产 239 行、删除 159 行，合计 **398 行**。测试用例新增 0 个，三个 Core 用例仅改用原夹具的不同配置；测试文件新增 0 个。四个测试文件的 expect 调用静态净增 13，包含原比较的调整；未增加消息生命周期等额外断言。

| File | Added | Deleted | 新增行均长 / 旧文件均长 |
| --- | --- | --- | --- |
| `packages/core/src/session/compaction.ts` | 24 | 19 | 1.068 |
| `packages/core/src/session/runner/llm.ts` | 46 | 19 | 1.099 |
| `packages/core/src/session/runner/to-llm-message.ts` | 3 | 1 | 0.727 |
| `packages/opencode/src/session/compaction.ts` | 34 | 94 | 1.015 |
| `packages/opencode/src/session/prompt.ts` | 132 | 26 | 1.163 |
| `packages/core/test/session-compaction.test.ts` | 11 | 10 | 0.831 |
| `packages/core/test/session-runner.test.ts` | 46 | 19 | 0.976 |
| `packages/opencode/test/session/compaction.test.ts` | 246 | 62 | 0.798 |
| `packages/opencode/test/session/prompt.test.ts` | 125 | 43 | 1.132 |

完整候选代码 diff 导出到 `D:/Temp/opencode/compaction-cache-r7-implementation.patch`，以固定基线生成。第 18 节原始基线前缀比例 red 与 TEMP 隔离实验继续有效。实际 Core 手动选定前缀先红，修复后同一用例 1 pass / 28 expect；实际 V1 手动格式夹具先因缺少 StructuredOutput 工具定义失败，修复后与自动用例一起通过。后续仅同步已在 TEMP 验证的留尾夹具和既有预期，合并两条同类留尾断言修复类型错误。

| Command / check | Working directory | Current result |
| --- | --- | --- |
| `bun run test test/session-compaction.test.ts test/session-runner.test.ts` | `packages/core` | 110 pass、0 fail、1247 expect；46.24s |
| `bun run test test/session/compaction.test.ts` | `packages/opencode` | 76 pass、1 既有 skip、0 fail、336 expect；81.89s |
| `bun run test test/session/prompt.test.ts -t 'session context:|decide sends|decide starts|manual compaction stops|auto compaction resumes|compaction cache'` | `packages/opencode` | 7 pass、0 fail、49 expect；13.64s |
| `bun run test test/session/prompt.test.ts -t 'rebuilds a retained window after Compaction and its undo'` | `packages/opencode` | 1 pass、0 fail、6 expect；15.83s |
| `bun typecheck` | 分别在 `packages/core`、`packages/opencode` | 通过；V1 留尾断言类型错误修复后重跑通过 |
| 九代码文件 `bun run lint` | 仓库根 | 0 errors、132 warnings |
| 九代码文件 `bun script/guard/check.ts . --files ...` | 仓库根 | 0 errors；2 个 defensive-check 和 1 个 file-lines 非阻断提示 |
| 固定基线 `git diff --check` | 仓库根 | 通过 |
| `bun D:/Temp/opencode/compaction-change-metrics.ts` | 仓库根 | 生产 398/400；九文件新增行均长比均低于 1.2；新增用例 0 |

当前自动用例捕获的 workingMode 和 compactionMode 均为 `auto`。本地约 60K 夹具最新回归：工作输入 55,477，共同前缀 55,440，压缩总输入 56,259，比率 **0.985442329**。先前 TEMP 及独立定点运行的数值为 55,478 / 55,441 / 56,260，比例 0.985442588，差异来自夹具标识长度。600K 和多端 preflight 仍待 Commit 后通过 Push 触发；这些待验收项不记为已通过。

完整 HTTP 曾在用户更新顺序前启动，当前日志位于 `D:/Temp/opencode/compaction-r7-http.stdout.log` 与 `.stderr.log`；截至送审仍在运行，不记通过。按最新顺序，Commit 后的本地 HTTP/API 与 Push/preflight 同时执行。新增替代成功路径和诊断分支均为 0；原模型预算、结果 serializer、tail 选择、收尾和失败 owner 保持。

### Historical R5 Evidence

以下 395 行统计与日志绑定旧 R5 候选。该轮独立实现审计指出 B-01/B-02/B-03 三处正常请求准备遗漏；当前 R7 已实施对应批准方案，仍须本轮完整实现审计，旧日志不用于标记完成。

### Current Planning Evidence

- 最新用户已选择“请求前缀可复用比例”，600K/85% 验收不依赖真实供应商调用。既有 `TestLLMServer.hits` 保留完整请求体，现有自动压缩用例可承接正常追加流程；尚未执行大上下文验收。
- 当前方案阶段证据以第 18 节为准：原始症状的前缀比例 red/green、B-04 的真实插件 red/green，以及本轮 Git 增删 399 行。以下旧 R5 统计和日志只记录历史工作区候选，不是本轮实施结果。
- 小规模选定前缀 probe：`bun run test --preload D:/Temp/opencode/compaction-prefix-probe.ts test/session-runner.test.ts -t 'manual compaction stops after summarizing retained tool tail'`，cwd `packages/core`。在内存中将既有前缀断言改为原手动选界对应的第一条用户消息，结果 0 pass / 1 fail，2.22 秒；当前候选多上传了 Earlier answer、Keep recent tool turn、工具调用/结果和 Done，共五条 tail 消息。确认根因仍在摘要请求未应用既有选界。仓库生产与测试文件均未因此修改。
- 历史上已执行 git reset --soft 4a160bef087afeb8261a0369ae1acee1215e9c68，撤回本地 5238b8bbb4，文件改动和其他 agent 暂存内容保留；不据此声称当前共享分支 HEAD 仍等于该基线。
- 旧版 compaction-prefix-probe 曾观察到结构化消息变成两条 user；当前同名临时脚本已更新为选定前缀对照，重跑命令及结果见第 18 节。
- 正常组装及其直接消费者已核对；agent/model 切换例外来自用户原文，本轮不新增用于该例外的状态或条件分支。

### Actual Diff and Width

相对固定基线，生产代码新增 220 行、删除 175 行，合计 **395 行**；四个生产文件和四个既有测试文件，无新增测试用例或测试文件。统计按 Unicode 字符与 LF 换行计数，空行和注释均包含；旧均长取旧完整文件，新均长取新增行。

| File | Added | Deleted | 新增均长 / 旧均长 | Ratio |
| --- | --- | --- | --- | --- |
| `packages/core/src/session/compaction.ts` | 17 | 25 | 55.00 / 47.85 | 1.149 |
| `packages/core/src/session/runner/llm.ts` | 35 | 12 | 57.77 / 57.50 | 1.005 |
| `packages/opencode/src/session/compaction.ts` | 31 | 94 | 37.94 / 38.93 | 0.974 |
| `packages/opencode/src/session/prompt.ts` | 137 | 44 | 48.71 / 45.33 | 1.075 |
| `packages/core/test/session-compaction.test.ts` | 13 | 13 | 45.38 / 57.10 | 0.795 |
| `packages/core/test/session-runner.test.ts` | 48 | 21 | 49.90 / 51.03 | 0.978 |
| `packages/opencode/test/session/compaction.test.ts` | 250 | 69 | 33.36 / 41.25 | 0.809 |
| `packages/opencode/test/session/prompt.test.ts` | 41 | 21 | 47.54 / 42.38 | 1.122 |

完整代码 diff：`D:/Temp/opencode/compaction-cache-r5-implementation.patch`，Git blob `142607f8fd12b985afce2423c134a8937386a94e`。统计脚本 `D:/Temp/opencode/compaction-change-metrics.ts` 仅读 Git blob/diff，不修改仓库文件。

### Hunk and Assertion Mapping

| 改动意图 | 用户原话 | 实现与既有断言 |
| --- | --- | --- |
| 原请求数组末尾追加压缩消息 | “前缀全部都是保持的”“附加在整个Messages的末尾” | Core 保留 input.request.messages；V1 使用正常 prepare.messages，原完整前缀对照变绿。 |
| 去掉工具再次裁短及上传历史压平 | “compaction逻辑下不要进行这种裁切” | Core 移除工具/shell 裁短，V1 删除上传 serializer；原长正文及媒体用例改为验证完整正常内容。 |
| 手动及自动共用正常 producer | “让compaction的组装逻辑遵从正常的messages组装逻辑即可” | Core 直接调用原转换器、提醒和图片归一化；V1 共用消息装饰与更新插入，原缓存仍归普通入口。 |
| 保留原模板和滚动合并材料 | “保留成之前那一套逻辑” | 原模板和更新规则正文保留；首句将 conversation 引用指向上方消息及已有 recent 材料。原 summary/recent 断言继续验证末条消息。 |
| prepare 来源在 replay 切片之前 | “一组messages在进行compaction的时候，前缀全部都是保持的” | 复用原排除本次 marker 的规则；replay/留尾仍用原输入，完整上传使用正常活动窗口。 |
| 调整原假模型容量和观察位置 | “可以改基线”“不允许新增测试和测试文件” | Core 使用 20,000 context / 19,000 buffer，仍是 1,000 触发余量；18,000 字符原大消息继续超过原留尾/memento 预算。预算对照夹具改用实际请求正文，保留原预算与结果断言。 |
| 插件可见性与估算用例接回 prepare | “遵从正常的messages组装逻辑” | 既有用例通过明确提供的原插件 Layer 准备可见消息；估算、首事件屏障和账本断言保留。 |
| 原归档/附录用例区分输入位置 | “前缀全部都是保持的”“保留成之前那一套逻辑” | 正常前缀含已有 memento/附录；末条 prior-summary 仍不复制确定性附录，旧 raw head 不作为原始会话轮重复上传。 |

该旧候选没有新缓存、上一请求副本、切换检测、恢复分支或持久 Schema。本项目尚未重新 commit/push；共享分支后续其他提交不改变固定比较基线。

### Red-Green and Regression Evidence

- Core 既有模板/长正文三个用例先红（3 fail），随后原文件 5 pass；原手动入口完整前缀断言先红，修正后通过。
- V1 既有结构化历史用例先红：预期 tool 角色，实际只有两个 user；修正后 1 pass / 9 expect，并验证超过旧 400/2000 裁短阈值的正文。
- 两个现有 V1 真实 HTTP 入口在消息接线前失败；接线后完整前缀、原 system/tools、当前回复和末条指令均通过。
- Core 重复压缩夹具原 10,000 窗口容纳不了完整输入，原 Started 屏障超时；隔离 probe 维持 1,000 触发余量并扩大窗口后通过，随后仅调整原假模型基线。生产阈值和错误策略未改。
- V1 原预估屏障用例在准备责任迁移后超时；在其现有 prepare 中提供同一个测试插件 Layer 后恢复，原可见性、估算和账本断言保留。

以下原始日志位于 `D:/Temp/opencode/`，stdout/stderr 分别捕获。表列验证退出码为 0。

| 验证 | 原始日志 | 结果 |
| --- | --- | --- |
| Core 两个既有文件 | `compaction-r5-core-tests.stderr.log` | 110 pass、0 fail、1247 expect |
| V1 compaction 既有文件 | `compaction-r5-v1-tests.stderr.log` | 76 pass、1 既有 skip、0 fail、336 expect |
| V1 正常组装及压缩既有用例 | `compaction-r5-prompt-tests.stderr.log` | 8 pass、0 fail、57 expect；含日期/窗口、decide、手动与自动压缩 |
| 两包 bun typecheck | `compaction-r5-core-typecheck.*.log`、`compaction-r5-opencode-typecheck.*.log` | 通过 |
| 八文件 lint | `compaction-r5-lint.*.log` | 0 errors、129 warnings |
| 八文件 scoped 静态 Guard | `compaction-r5-guard.*.log` | 0 errors、1 非阻断 defensive-check 提示 |
| 固定基线 git diff --check | 终端执行 | 通过 |
| 完整 Effect HttpApi | `compaction-r5-http-final.stdout.log`、`compaction-r5-http-final.stderr.log` | 225 pass、0 fail、0 skip、missing=0、extra=0；HTTPAPI_EXIT=0，stderr 为空 |

Core 初次三例 red 原始输出：`C:/Users/Lenovo/.local/share/opencode/tool-output/tool_22ac2eb83001XbmAz7U9KtWXum`。V1 原预期不适应完整上传的失败输出：`C:/Users/Lenovo/.local/share/opencode/tool-output/tool_22ae4b5f7001tOpI3wXZQkRSwL`。

### HTTP Execution and Audit Status

完整 HTTP 首两次被 300/480 秒终端时限终止。脚本在所有场景结束后才统一打印 PASS/FAIL；已有 --progress/--trace 确认逐项推进。最后由 `D:/Temp/opencode/compaction-r5-verify-http.ts` 包装同一完整命令，保留严格 missing/skip 开关并等待结束；`compaction-r5-http-final.stdout.log:4037-4038` 记录 225 pass 和 HTTPAPI_EXIT=0。TMPDIR 仅对该进程设为既有绝对目录。没有改测试超时、场景、HTTP 代码或 CI。

首轮候选的必需本地检查完成，独立实现审计为 BLOCK；代码 diff 指纹与上表一致。修正后需复核完整要求并再次进行全范围实现审计。累计已有三轮实现审计，用户已选择“允许追加一轮 (Recommended)”，追加复审尚未使用。

### Historical Evidence

R2 原始执行日志保留在 D:/Temp/opencode/compaction-r2-*.log，旧代码差异在 D:/Temp/opencode/compaction-cache-r2-implementation.patch。它们仅说明旧候选当时通过其测试，不能代替本轮完整消息前缀验收。

## 24. Implementation Audit Record

### 第六轮完整实现审计（R11）

Invocation: `ses_dceec67bcffeBV5lvaPuKB4c7W`。静态审阅后在同一轮继续独立执行验证；记录前核对canonical blob为 `5d3366636bd1fdb9fbb522a5387a0cbba193e5f4`。以下为最终结论原文：

```markdown
## Blocking findings

No blocking findings.

## Non-blocking findings

此前的执行证据缺口已解除。本轮独立复跑了获准的定点测试、五包类型检查、静态 Guard 和预算检查，全部通过；验证前后实现差异指纹一致。

**差异归属说明：** 完整补丁中，`packages/tui/src/routes/session/index.tsx:1822-1827` 的六行视口布局修改来自已提交的 `d50ece36e8`，与本次压缩任务无关。本轮增量预算已排除这些修改，放行范围不扩展到该既有改动。

## Follow-up

**F-01 保持原分类。** App 固定版本 Native Client 的 `compact` 响应预期与当前 Server 的 HTTP 204 合同仍有既有差异。本次模型交付修改没有扩大该问题，继续留作范围外后续事项。

原冷／暖性能验收仍属于本任务必需工作，按用户指定顺序在 Commit 后通过 Push/preflight 验收。

## Rejected speculation

- 不增加摘要格式门禁、多级缩减、备用模型或跨请求缓存。
- 不增加临时提示落库、消失及清理断言。
- Native 未提供模型时保留原接口行为；不新增缺参拒绝或默认模型推断。
- 不扩展 App 同步层、Native 公共协议或响应兼容逻辑。

## Requirement and traceability coverage

已核对完整24个代码路径、全部任务相关 diff hunk、批准的 R11，以及直接相关的生产者和消费者。

| 要求 | 实现审计结论 |
|---|---|
| 完整正常历史首发，末尾追加压缩指令 | 两代均保留正常 system/tools/messages；上传专用历史压平和二次裁短保持删除。 |
| 一句 tail 数量说明 | 来自现有 tail 数量；去 tail 重试时移除该句。 |
| 首次超限去 tail 重试一次 | 由 compaction 业务层调用同一 attempt；网络重试和最终错误保持原 owner。 |
| 自动模型及 variant | 继续使用当前 turn 已采样的选择。 |
| 手动当前模型及 variant | V1 整体交付；Native 使用现有 `switchModel` 后调用原 `compact`。 |
| 原留尾、滚动摘要、插件投影与收尾 | 相关回归通过，B-05 保持已解决。 |
| 测试敏感性 | 当前测试观察真实请求前缀、超限恢复及客户端序列化；旧“首发排除 tail”预期按新要求调整。 |
| 本地前缀验收 | 工作请求和压缩请求均为 `auto`；连续共同前缀比例 **96.54%**，通过85%门槛。 |

本次实际捕获：工作输入 **59,867**，共同前缀 **59,754**，压缩总输入 **61,896**。本地仍采用约60K规模，线上600K验收保持待执行。

## Primary-path and fallback verdict

主路径符合批准设计：

**正常请求组装 → 完整历史与末尾指令 → 原摘要收尾；首次上下文超限时，按原 tail 边界重试一次。**

唯一新增恢复分支对应用户明确授权。Native 可选模型参数保留原合同的 pass-through；模型选择失败继续传播，没有新增替代模型或吞错成功路径。应用诊断决策面为0。

## Code quality verdict

**本阶段代码质量与执行验证通过。**

| 独立复跑项 | 结果 |
|---|---|
| Core runner | 105 pass，0 fail |
| Core 模板、投影、模型、Session 四文件 | 53 pass，0 fail |
| V1 compaction | 76 pass，1个既有 skip，0 fail |
| V1 定点 prompt 回归 | 8 pass，0 fail |
| SDK／HTTP 集成文件 | 18 pass，0 fail |
| App 两协议适配测试 | 12 pass，0 fail |
| benchmark 计量单元测试 | 18 pass，0 fail；未运行重型 benchmark |
| 五包 `bun typecheck` | 全部退出码0 |
| 静态 Guard | 0错误，4条非阻断提示 |
| `git diff --check` | 通过 |

合计 **290 pass、1个既有 skip、0 fail，2045次断言**。

本轮生产增删为 **120/140行**：九个手写生产文件，加三个生成文件的六行。修改四个既有测试文件，新增两个参数化用例。手写生产和测试的新增行均长均满足1.2倍限制；生成 SDK 的 **1.344倍** 按用户明确授权保留生成器格式，行数全部计入预算。

## Release verdict

**APPROVE — R11 当前实现通过本轮完整独立实现审计，可进入用户指定的提交及后续验证流程。**

结论绑定：

- 当前 canonical blob：`5d3366636bd1fdb9fbb522a5387a0cbba193e5f4`
- 完整实现 diff：`72fa450f6bfb2f949dabeea81691911ddc9aa8f0`
- 本轮增量 diff：`b9703846c405c7940f1abe34db33b4582dc49b47`
- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`

验证结束后，两份实现 diff 指纹均与送审值一致。本轮使用追加授权中的第一轮实现审计额度。

最终完成仍须取得用户指定顺序下的完整 HTTP/API、线上600K／85%及原冷／暖 preflight 通过结果。
```

### 第五轮完整实现审计（R8）

Invocation: `ses_dd2b69774ffebHSN9WXWuP0qV4`。Full original scope: yes。使用用户追加的一轮实现复审额度；独立执行核验在同轮完成。记录前已核对plan与diff指纹。依用户指定顺序，当前候选获准Commit，最终verified仍待提交后的HTTP/API与线上结果。原文如下。

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻断发现。此前的执行证据缺口已解除：本轮获准的七项独立检查全部完成，退出码均为 **0**。

验证前后，十四个代码文件、canonical plan 和完整 diff 的指纹一致。本结论继续属于同一轮完整实现审计。

## Follow-up

无新增 Follow-up。

冷／暖性能证明仍是本项目的最终验收项，按用户规定在 Commit 后由 Push 触发线上 preflight 完成。

## Rejected speculation

- 不增加摘要格式门禁、补交、缩窗重试、备用模型或跨请求缓存。
- 不增加临时提示落库、消失及清理测试。
- 不增加工具执行拦截：现有 summary processor 已在调用实际执行器前检查，见 `packages/opencode/src/session/processor.ts:715,1195-1197`。
- 不将与当前改动无关的既有问题扩展为本轮修复要求。

## Requirement and traceability coverage

审计覆盖原始需求、完整 R8、相对固定基线的十四文件 diff，以及手动、自动、overflow、重复压缩和新增暖机计量路径。

| 要求 | 审计结果 |
|---|---|
| Harness 控制压缩，正常前缀后追加指令 | 两代保留原入口和摘要收尾；请求组装符合批准方案。见 `packages/core/src/session/compaction.ts:256-268`、`packages/opencode/src/session/compaction.ts:546-561`。 |
| 正常 system/tools、原选界及完整消息块 | 保留正常转换结果，通过原 retained/replay ID 定位连续前缀；上传专用压平和二次裁短已删除。 |
| 手动准备减少无用工作 | 使用已有 `request:false` 基础查询和同源边界读取，没有新数据源或缓存。见 `packages/opencode/src/session/prompt.ts:1616-1620`。 |
| 原留尾、滚动摘要及错误语义 | 原 selector、summary/recent 材料、消费和失败路径保持。 |
| 依赖已加载的性能对照 | 暖机发生在 CPU/RSS 和场景采样之前；复用原 compact 场景及预算，保留冷场景判定。见 `script/guard/bench/harness.ts:201-205`、`script/guard/bench/opencode.ts:337-338,437-439`。 |
| Auto/Auto 前缀复用 | 本地同一路径实测 **98.5443%**，超过 85%。600K 规模留在线上验收。 |
| 改动与测试数量 | 应用 **398 行**，计入基准执行代码后 **408/420 行**；新增一个 Bun 用例和一个基准场景，低于九项上限。 |

已核对测试对原始缺陷的敏感性：真实请求前缀断言能够检出基线的专用 system 和历史压平；新增计量断言能够检出暖机未执行或被计入场景 CPU 的错误。

## Primary-path and fallback verdict

主路径保持：

**正常请求组装 → 原选界对应的连续前缀 → 末条压缩指令 → 原摘要消费与收尾。**

新增替代成功路径为 **0**，应用诊断决策面为 **0**。暖机仅用于测试计量，不参与应用成功判定。完整实现未发现超出 R8 的生产概念或额外恢复策略。

## Code quality verdict

**通过本阶段代码质量与执行验证门禁。**

| 独立核验项 | 结果 |
|---|---|
| Core 三个相关测试文件 | 124 pass、0 fail、1343 expect |
| V1 compaction 测试 | 76 pass、1 个既有 skip、0 fail、336 expect |
| V1 八个指定 prompt 回归 | 8 pass、0 fail、55 expect |
| Benchmark 计量夹具 | 18 pass、0 fail、106 expect |
| Core `bun typecheck` | 通过 |
| Opencode `bun typecheck` | 通过 |
| 静态 Guard | 0 errors、2 个非阻断提示 |
| 完整任务 `git diff --check` | 通过 |
| 独立差异及平均行长计算 | 408/420 行；十四文件均通过，最大均长比 **1.176226 < 1.2** |

此前已直接核对十四文件 lint 原始输出：**156 warnings、0 errors**。

本轮实际捕获的前缀数据：

- 上一轮工作输入：**55,478**
- 连续共同前缀：**55,441**
- 压缩总输入：**56,260**
- 两次请求模式：**auto / auto**
- 比例：**0.9854425879843584**

## Release verdict

**APPROVE — 当前 R8 实现通过本轮完整实现审计，可进入用户指定的 Commit 后验证流程。**

放行仅绑定：

- 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
- 当前 canonical plan blob：`9ce4bd76b23be0a81d4d584d86f4cfbf09e2c795`
- 完整实现 diff blob：`e67dbe834f0594c2681ae60da132921b18a406f3`

**最终完成状态仍待验收。** 按用户规定，后续由 Push 触发原 preflight，并行执行完整 HTTP/API；必须取得当前候选的线上 600K／85%、冷／暖配对及其他原场景结果。R7 已观察到的性能退化继续保持未关闭状态，直到这些结果完成核验。
```

前两轮属于 R2 历史候选；第三轮绑定 R5 首轮实现，旧 APPROVE 不适用于当前返工。

| Round | Plan revision | Full scope? | Findings | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | Blocking: B-01、B-02 | BLOCK | `ses_dd6c8e6daffeNsPbY0oQ4725Pj` |
| 2 | R2 | yes | No blocking findings；无新增非阻断发现及 Follow-up | APPROVE | `ses_dd6c8e6daffeNsPbY0oQ4725Pj` |
| 3 | R5 | yes | Blocking: B-01、B-02、B-03；无其他非阻断代码发现和新增 Follow-up | BLOCK | `ses_dd4c9cf06ffeK0pbu1oqgkVC0K` |
| 4 | R7 | yes | No blocking findings；无新增 Follow-up；执行证据核对后同轮放行 | APPROVE | `ses_dd34e1991ffeitOJeMFMIL9Mg7` |

第四轮 R7 独立实现审计原文如下。该轮首次因未核对当前执行证据暂停；原候选保持不变，审计员获准独立复跑既有小规模命令后完成同轮审计。

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 上一条结论中的执行证据缺口已解除。本轮独立复跑了获准的全部小规模验证，命令退出码均为 **0**。
>
> 此前 B-01、B-02、B-03 保持已解决；本次继续同一轮完整实现审计，验证前后计划、完整代码 diff 和工作树状态一致。
>
> ## Follow-up
>
> 无新增 Follow-up。
>
> ## Rejected speculation
>
> 继续排除额外的摘要格式门禁、缩窗重试、备用模型、跨请求缓存和临时消息生命周期测试。现有 summary processor 已在实际工具执行前检查工具调用，无需新增拦截。
>
> ## Requirement and traceability coverage
>
> 审计范围保持为原始需求、完整 R7、五个生产文件、四个既有测试文件，以及手动、自动、overflow、重复压缩的直接调用路径。
>
> | 要求 | 审计结果 |
> |---|---|
> | 正常前缀后追加压缩指令 | Core 复用现有请求；V1 复用正常投影后追加末条 user。见 `packages/core/src/session/compaction.ts:256-268`、`packages/opencode/src/session/compaction.ts:546-561`。 |
> | 原选界、留尾及滚动摘要保持 | retained/replay ID 映射既有边界；原预算、summary/recent 材料和结果收尾保持。 |
> | 手动准备与正常请求一致 | 共用 Core system producer；V1 继承工作 user 的 system、tools 和格式准备。见 `packages/core/src/session/runner/llm.ts:836`、`packages/opencode/src/session/prompt.ts:1621-1671`。 |
> | 插件前插消息保持 | 使用原 tail ID 正向定位，保留边界前的正常插件投影。见 `packages/opencode/src/session/prompt.ts:1776-1782`。 |
> | Auto 模式及前缀比例 | 本地60K夹具实测两次请求均为 `auto`，连续共同输入前缀比例 **98.5443%**，通过85%门槛。 |
> | 修改与测试数量约束 | 生产增删合计 **398/400行**；新增测试用例 **0个**；九个文件新增行均长比均低于1.2。 |
>
> 本次捕获的前缀计量：
>
> - 上一轮工作输入：**55,478**
> - 连续共同前缀：**55,441**
> - 压缩总输入：**56,260**
> - 比例：**0.9854425879843584**
>
> ## Primary-path and fallback verdict
>
> 主路径保持为：
>
> **正常请求组装 → 原选界对应的连续前缀 → 末条压缩指令 → 原摘要消费与收尾。**
>
> 新增替代成功路径和诊断分支均为0。未发现越出已批准方案的生产概念。
>
> ## Code quality verdict
>
> **通过本阶段代码质量与验证门禁。**
>
> | 独立复跑项 | 结果 |
> |---|---|
> | Core 两个既有测试文件 | 110 pass，0 fail，1247 expect |
> | V1 compaction 测试文件 | 76 pass，1个既有 skip，0 fail，336 expect |
> | V1 指定 prompt 回归 | 8 pass，0 fail，55 expect |
> | Core `bun typecheck` | 通过，退出码0 |
> | V1 `bun typecheck` | 通过，退出码0 |
> | 差异与均长统计 | 生产398行；九文件均长比最大 **1.163**；新增用例0 |
> | `git diff --check` | 通过 |
>
> 此前直接读取的九文件 lint 原始结果为132 warnings、0 errors。当前实现未发现阻断性风格、类型、错误处理或模块职责问题。
>
> ## Release verdict
>
> **APPROVE — R7 当前实现通过本轮完整实现审计，可进入用户指定的 Commit 后验证流程。**
>
> 放行仅绑定：
>
> - 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
> - Plan blob：`a1e62c0017a8480e2baf23eef72c0418f16a2cc1`
> - 完整实现 diff blob：`6155c187a48d9b98748e0a1a1f5d7103751edd35`
>
> 验证结束后已重新计算当前完整 diff，指纹与送审补丁一致。
>
> 按用户原文，完整 HTTP/API、线上600K/85%和 Push 触发的 preflight 在 Commit 后执行；这些终态验收项仍待完成。

记录前再次核对上述 plan 和 diff blob 一致。本次只记录审计原文和阶段状态；代码未变。按第 1 节最新顺序进入 Commit、Push/preflight 与本地 HTTP/API；终态仍待完成。

第三轮 R5 独立实现审计原文结论：

> B-01 Core 手动压缩省略了正常 system 中的工具不可用提醒

> B-02 V1 压缩消息组装漏掉普通请求最后追加的消息

> B-03 V1 手动压缩没有继承结构化输出请求的 system/tools 前缀

> 无其他非阻断代码发现。

> 无新增 Follow-up；普通窗口选择、归档、provider 缓存命中率 Benchmark 和既有恢复策略继续留在本次范围之外。

> **BLOCK — R5 当前实现 diff。**

审计绑定方案 blob `b4bd7e2a8c6bfd34bc3c0370f33df09a9968d0a7`、实现 patch blob `142607f8fd12b985afce2423c134a8937386a94e`。三项分别定位于 Core 手动 system 准备、V1 最终临时消息组装、V1 工作 user 的格式准备；修正方向均为复用已有正常逻辑，不增加新策略。

首轮独立实现审计结论原文：

> B-01 V1 手动压缩仍会丢掉工作请求的自定义 system

> B-02 四个测试文件的新增行平均长度超过用户的 1.2 倍上限

> 无其他非阻断代码发现。

> 无新增 Follow-up；本轮没有将无关的既有问题纳入修复范围。

> **BLOCK — canonical R2 的当前实现 diff。**

> 结论绑定固定基线 `4a160bef087afeb8261a0369ae1acee1215e9c68`、本轮八个代码文件，以及当前 canonical plan blob `41a1f1b6bdc9f494f004ccc7e8467bc5720ea2ea`。

> 修复 B-01、B-02 并补齐验证证据后，需再次进行全范围实现审计。

返工保持 R2 的工作 system 复用与原有入口：补齐现有工作 user 的 system 字段，保留 marker 身份；只更新已有测试输入并正常展开新增测试内容。后续统计覆盖全部八个代码文件，复跑保存命令原始输出供审计核对。

第二轮独立实现审计原文：

> No blocking findings.

> 无新增非阻断发现。

> 无新增 Follow-up。

> **APPROVE — R2，第二轮全范围实现审计通过。**

> 放行仅绑定以下候选：
>
> - 固定基线：`4a160bef087afeb8261a0369ae1acee1215e9c68`
> - Canonical plan blob：`2b30ec562beed7b02151dec7e704df87c2efe709`
> - 完整代码 diff blob：`15dc6cb1cb7db50a21eb2cf1242568666036f165`

> 已核对导出 patch 与当前完整代码 diff 一致。正式 commit hook 仍在后续提交阶段执行。

记录前已再次核对两项 blob 与审计绑定值一致。本次只更新 verified 元数据及审计记录，生产、测试和 R2 设计均未改变。方案审计共两轮，实现审计共两轮；最终完整范围均获批准。
