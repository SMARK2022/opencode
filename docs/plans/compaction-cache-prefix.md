# Canonical Implementation Plan: Compaction 缓存前缀复用

> Status: approved
>
> Revision: R8
>
> Approved revision: R8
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

本文件是本项目唯一方案。旧 `cached-context-compaction` PR 和其他模板、归档方案不属于本项目。当前 R8 保留完整前缀方案，只修新增手动准备的多余查询、同步既有投影断言，并增加用户要求的线上依赖已加载对照；批准前不可修改仓库实现。生产代码新增行数与删除行数之和相对固定基线不得超过最新授权的 420。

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

目标是正常组装结果中 tail_start_id 之前的完整前缀，随后仅追加压缩提示；尾部沿用原保留逻辑。位于这个前缀内的已有提醒同样原样保留，不按“临时提醒”另设排除规则，也不把 tail 强行纳入摘要。用户更换 agent/model 时不要求缓存命中，不新建上一请求副本或缓存状态。

用户已在追加实现复审问题中选择“允许追加一轮 (Recommended)”，允许修正后再进行一次全范围实现复审，400 行和不新增测试的约束保持。

用户随后在“追加方案审计”问题中选择：

> 允许追加1轮 (Recommended)

所选项说明为“审计R7完整方案，通过后继续实施；保留400行上限、不新增测试用例和文件、线上600K/85%验收。”因此允许第七轮完整方案审计；原有追加一轮实现复审授权保持。

实施期用户补充原文：

> 断言数量保持克制，整体测试数量增加不得超过9个测试。

当前实施仍按已批准的既有用例范围进行，目标新增 0 个用例，未使用放宽额度；只保留必要的前缀比例、Auto 模式及原有行为断言，不扩展测试文件或生产设计。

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

## 2. Explicit Non-Goals

- 不恢复旧 PR 的压缩工具、status/candidate/propose、历史检索工具及其协议。
- 不改触发阈值、留尾预算、摘要输出章节、滚动更新规则、模型配置、权限规则或错误分类。正常上传已有的模型适配、媒体处理和工具输出边界继续由原 owner 处理；删除摘要上传中的再次裁短和历史压平。
- 不添加摘要格式门禁、补交摘要、重试次数、缩窗重试、兼容开关或新成功出口。
- 不为临时指令分配持久消息 ID、写数据库、发布业务事件、注册清理或建立跨请求状态。
- 不新增“消息消失”、落库、清理、取消、OAuth、异常输入等测试要求或断言；原有无关断言保留。
- 不修改 Guard 判定规则、现有预算数值、CI workflow、SDK、HTTP、存储 Schema、插件 hook Schema。只为 R13 在既有基准夹具增加同预算暖机对照；原冷启动场景和失败判定保留。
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

## 5. Current Behavior

```text
Harness 触发 -> 私有文本序列化/摘要请求重建
            -> LLM 输出文本 -> 原摘要、留尾与收尾
```

固定基线的 Core 摘要请求没有继承工作 system/tools，V1 使用专用 compaction system；两代都把原历史压平成文本并再次截短上传工具结果。已提交候选使用正常结构化前缀和原选界，并恢复正常 system/tools 字段；本轮保留这些行为。

固定基线的自动压缩隔离用例经正常 SessionPrompt 连续追加，工作请求估算输入为 55,478；摘要输入与之仅有 1 个估算 token 的共同前缀。曾出现的整窗上传及手动字段遗漏已经修正，证据保留于审计记录。当前新手动准备额外读取了不消费的请求统计和完整窗口 proof；TEMP 实测请求统计查询约44ms，已有基础信息读取约0.6ms。冷启动的正常 system/引用服务初始化另外存在，不能将全部性能差额归于这一项。

临时模型请求本来就不是用户消息入箱入口。原 marker、摘要、用量、memento、file evidence、Context Epoch 和失败处理保持其既有 owner。

## 6. Supported Input Domain and Reachability

| Input | Producer / path | 已有保证与 owner | Classification |
| --- | --- | --- | --- |
| Core 自动/overflow | runner 交付 request -> compaction | 请求已按所选 agent/model 准备；已有选窗与重试负责边界。 | reachable |
| Core 手动 | `SessionV2.compact` -> runner maintenance | 已有独占维护入口；从现有会话数据准备参数，不能进入普通执行循环。 | reachable |
| V1 自动/overflow | prompt handle 返回 compact -> compaction.run | 同一作用域已有普通请求字段和工作消息块。 | reachable |
| V1 手动 | `SessionPrompt.compact` -> compaction.run | 保留原 exclusive 边界，在原准备位置使用现有 model/agent/system/tools producer。 | reachable |
| 前次摘要、插件提示 | 既有 history 与 compacting hook | 保留原 hook 协议及替换/追加含义；指令正文仅进入末条消息。 | reachable |

不引入新的输入域、拒绝条件或“特例时怎么办”规则。

## 7. Required Invariants

| ID | Behavioral invariant | Requirement | Existing test |
| --- | --- | --- | --- |
| I1 | 压缩仍由 Harness 发起，结果仍是原文本摘要。 | R1/R3 | 两包已有 compaction 用例 |
| I2 | 同一 agent/model 下，摘要输入是正常组装结果中原选界之前的完整连续前缀，再追加末条压缩指令。前缀内的角色、顺序、正文、工具调用/结果、媒体和已有更新保持；工作 system/tools 同样复用。 | R2/R8/R9/R11 | 既有入口比较选定的完整前缀及长工具输出 |
| I3 | 沿用原 selector 的预算、选界、留尾表示、收尾、失败和取消路径。选界决定上传范围；禁止对该范围内的正常消息再次压平、裁短工具结果或替换媒体。 | R3/R8/R11 | 原自动、手动及重复压缩用例 |
| I4 | 新行为仅为请求值的构造；无新增持久化、清理、格式检查和恢复分支。 | R4/R6 | 差异审阅；不新增生命周期断言 |
| I5 | 生产增删 <=420；每个改动意图及改动断言都能对应第 1 节原话。 | R5/R6/R7 | diff 统计和逐 hunk 对照 |
| I6 | 用户切换 agent/model 后沿用正常请求的新组装结果，不保存旧请求以强行命中。 | R9/R10 | 原切换用例继续验证正常行为，不新增跨模型命中断言 |
| I7 | 同一 Session 正常追加至约 600K tokens 并自动压缩，压缩请求与紧邻的上一轮实际工作请求具有至少 85% 的连续共同输入前缀；按输入规模计量，分母包含末尾压缩指令。 | R12 | 改造既有自动压缩集成用例，在线上 CI 验收 |
| I8 | 不增加准备阶段不消费的查询；依赖已加载后的剩余成本须用同机、同输入条件的 A/B 数据核对，原冷启动结果继续报告。 | R13 | 线上 compact 与 compactWarm；暖机完成后才采样的单个确定性夹具测试 |

## 8. First Divergence and Root Cause

| Invariant | First divergence / origin | Owner | Proof |
| --- | --- | --- | --- |
| I2 | Core 在 `.stream(LLM.request(...))` 重建摘要请求，丢掉工作 system/tools。 | Core compaction | `compaction.ts:303-310` |
| I2 | V1 使用 compaction agent 的 system 和空工具表。 | V1 compaction 请求组装 | `compaction.ts:599-605`；`llm/request.ts:68-75` |
| I2/I3 | 中间整窗候选曾在追加模板时忽略已有选界，把保留 tail 一起上传；目标必须消费原 retained/replay 边界。 | 两处 compaction | Core `compaction.ts:233-255`、V1 `compaction.ts:495-499,545-558`；Core 真实手动入口隔离检查已红。 |
| I2 | 固定基线 V1 在选定 head 上使用专用 transform/serialize/truncate，改变正常请求表示。 | V1 compaction 与 prompt 准备边界 | 固定基线自动压缩请求共同前缀比率 0.0027%；正常路径与摘要的消息生产者不同。 |
| I2 | Core 手动 system 使用空 notice；V1 手动使用 marker 的 tools/格式，未继承真实工作用户的格式准备。 | runner/prompt 请求 producer | Core `runner/llm.ts:832-836`；V1 `prompt.ts:1621-1663`；既有手动 HTTP 用例的格式夹具实际缺 StructuredOutput 定义。 |
| I8 | 新手动 callback 调用默认 `sessions.get` 生成未使用的请求账本投影；只取 boundary 却构建整个窗口 proof。 | V1 新增 manual prepare | `session.ts:523-526`、`message-v2.ts:1726-1799`；TEMP 分段计时把约44ms 定位到 Session.get，改用已有基础读取后约0.6ms。 |

本轮已经执行 red-capable 的真实入口隔离 probe；没有运行真实付费模型或 Benchmark。先修复 messages 的生产和交付，再复用原适配器发送，不在协议层补偿被裁掉的正文。

## 9. Responsibility and Seam

| Concern | Owner | 本次处理 |
| --- | --- | --- |
| 触发、选界、留尾与摘要收尾 | 现有 Harness/compaction | 保留原预算、选界及收尾，交付既有边界对应的正常消息前缀。 |
| 完整模型消息 | 现有正常消息组装 owner | 复用正常转换、提醒、插件与更新投影；Compaction 不建立第二种表示。 |
| 工作 system 和工具定义 | 现有 runner/prompt 与其 producer | 复用已有值或已有准备函数，不保存上一请求，不造缓存状态。 |
| 临时摘要指令 | 两处 compaction 请求组装 | 构造最后一条 user 消息。 |
| 协议编码、摘要收尾 | 现有 LLM/processor/event owner | 沿用原路径。 |
| 请求统计与边界读取 | 现有 Session.get / CompactionBoundary | 新手动调用只读其消费的数据，复用既有接口，不改变数据来源和写入。 |
| 冷/暖配对与指标计量 | 既有 benchmark Target/runOnce 和场景夹具 | 增加受控暖机样本；应用不承担测量、预热或缓存责任。 |

## 10. Single Approved Primary-Path Design

本节描述待审计目标；元数据批准前不可实施。

```text
原 selector 选界 + 正常消息组装 -> 原 system/tools + 选定边界前的连续 messages
            -> [...prefix, user(既有摘要指令及模板)]
            -> 原文本摘要消费与收尾
```

### 10.1 共用指令

`buildPrompt` 只生成末尾的压缩消息，保留现有章节和首次/更新规则，不再新建 conversation 文本来替换前缀。既有 previousSummary 合并材料仍放入该末条消息，并保留原 prior-summary 包装及更新指令；只将对 conversation 标签的引用改为上方正常消息。普通 decide 窗口本来可能省略旧 checkpoint，因此不假定前缀必然包含旧摘要，也不新增“是否重复”的检测或分支。

Core 的旧合并材料明确包含两个已有字段：前次 checkpoint.summary 和 checkpoint.recent。原 buildPrompt 调用的 context 中移除当前 selected.head，但保留原 previousSummary.recent，随 summary 一起进入末条压缩消息；正常前缀保持原样。V1 没有该独立 recent 字符串字段，沿用其已有 previousSummary 材料。只传递原先已经读取的字段，不查询第二份历史、不检测 checkpoint 是否已出现在前缀。

### 10.2 Core

`select` 维持基线的文本估量和切点计算，在本次局部计算中保留源消息 ID，并将原 retained 部分的 ID 随原 head/recent 一起交付。原序列化仅服务选界及 recent 结果；摘要上传不读取该序列化文本。撤回中间候选对该结果序列化的改动，保留原 tail 预算与表示。

自动与 overflow 从已经正常准备的 `input.request.messages` 开头取到第一个 retained 源 ID 之前，随后用 `LLM.updateRequest` 追加摘要 user。正常 assistant 首块携带源 ID，后续 tool-result 跟在该块后；截在首块前，保持工具调用和结果整块。`toLLMMessage` 的 system 分支用现有 `Message.id` 字段保留其已有源 ID，日期更新也能定位；不生成新 ID、不向模型提供选点工具、不改协议 Schema。decide 已选出的当前请求不重选，不恢复被其正常窗口排除的消息。

请求继承工作 system、工具定义、providerOptions 和会话身份，保留原摘要输出额度。原预算检查读取实际发送的 system/messages/tools，阈值和超限结果保持。正常 Tool Registry 的 Model Tool Output 边界保持，不读取另一份原始输出。

手动入口从当前 entries 走原 `toLLMMessages/toDecideMessages`、`buildReminders` 和 `normalizeImages`；共用 `requestSystem` 生成工作 system。普通路径已有的 disabled-tool notice 生成段归入该共用函数，由两个调用方提供各自当前 context 和真实工具名称，不新增权限判断。沿用当前调用局部值，不保存上一请求，不进入普通执行循环或提升 inbox。

### 10.3 V1

`run/process` 的私有必填 prepare 接收完整正常组装来源 `messages`，以及原 retained/replay 消息的 ID 列表 `tail`。正常来源沿用排除本次 marker 和 `filterCompacted` 的规则。tail 来源是 `visibleHistory.slice(selected.head.length)`，再加原 overflow 已移出的 `input.messages.slice(messages.length)`；这里只在同一原始消息数组中交付原分界，不把该长度当成模型消息条数。该字段不增加第二次选界或缺参回退。

两个 callback 都由 `prompt.ts` 准备正常模型消息。对完整正常来源执行既有 `SessionReminders.apply`、`disabledToolNotice`、插件 transform、visible、decide 和 `toModelMessageChunksEffect`，再定位首个属于原 tail ID 列表的源消息。其之前的全部正常投影都保留，包括插件插入的新消息；不以“ID 不属于原 head”作为拒绝条件。按源消息块取连续前缀，刚完成的回复仍由原边界决定是否上传。

共享 `projectMessages` 处理正常 Context Epoch 的 before/after/end 投影，并接受本次请求的源消息前缀长度。更新仍先按完整正常窗口定位；保留 head 的完整块及其前后更新，以及位于首个 tail 块之前的更新。只有边界到达窗口末尾时才纳入 end 更新和原末尾附加消息。该操作只执行按位置截取，不按提醒种类排除内容。

普通请求保持原 SessionReminders/disabled-tool notice 的调用位置和 dirty boundary，撤回中间引入的 `workingMessages` 包装。压缩准备直接调用同一现有 producer，不复制提示规则或另建缓存。普通转换块缓存仍由原 owner 管理。

自动 callback 复用当前已有 system/tools/user/agent；当前工作请求的 near-overflow/MAX_STEPS 消息从已有 `modelMsgs` 的正常末尾交付，原转换块数量及原更新数量给出该末尾位置。MAX_STEPS 的原追加移到当前 `modelMsgs`，发送内容不变，不增加快照变量或跨请求状态。压缩对其使用相同位置规则；手动没有进行中的工作轮，不重建过去轮次的临时状态。

手动 callback 仍在原 exclusive 内使用原 SessionTools、environment、instruction、skills/MCP producer；从真实工作 user 交付其 tools/system/format。Session 基础信息通过已有 `sessions.get(sessionID, { request:false })` 读取，消费者只使用 id/permission 等原字段，不查询或发布请求用量。边界使用同一数据库上的 `JSON.stringify(CompactionBoundary.latest(sync, sessionID) ?? null)`，与原 proof.boundary 同源同编码；messageIDs 继续取当前 request.messages。已有 json_schema 分支继续使用 `createStructuredOutputTool` 及原 system 指令；摘要执行仍归原 processor，不增加新的工具执行、格式校验或重试。

删除 `compaction.ts` 仅供上传的 serialize、truncate、400/2000 字符常量和媒体占位路径。正常准备后的选定前缀直接交给原摘要 processor，再追加最后一条 user。marker、memento、replay、留尾及结果收尾保持原路径。

请求按工作 agent 的正常参数准备，压缩专用提示只进入末尾 user；持久摘要身份仍是 compaction。沿用已有模型选择；用户更换 agent/model 时使用当前正常组装的新结果，不补缓存或旧消息。显式缓存 marker 和协议编码仍归现有适配器，本项目不修改第三方 SDK。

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
| 既有手动、自动、overflow 入口 | primary-contract branch | 原条件、触发和错误结果保留；仅参数准备变化。 |
| 原 provider 重试、空摘要处理、失败/取消收尾 | existing compatibility / primary-contract branch | 不修改。 |
| 额外 compactWarm 基准 | diagnostic，测试夹具 | 只产出独立测量，原冷失败保持；不进入应用成功或失败路径。 |
| 旧参数缺失回退、第二个摘要模型路径、新裁剪/补交/格式门禁 | forbidden fallback | 不引入。 |

新增替代成功路径0；应用诊断决策面0。新增暖机分支只在基准夹具中，测试不计入应用决策面；请求值投影不增加业务决策规则。

## 12. Workaround Deletion and Replacement

替换独立摘要请求重建：移除上传前的历史压平、工具二次裁短与媒体占位。Core 的近期收尾 serializer 保持基线，只服务原选界和结果结构；V1 仅供上传的 serializer 整体删除。撤回中间候选的整窗上传、Core recent 表示改动、普通消息装饰迁移及其包装函数。原失败出口、全局 agent 配置和普通工具输出管理不做附带清理。

## 13. Forward Traceability

| Requirement | Production path / change | Behavioral verification |
| --- | --- | --- |
| R1 | 两处原宿主压缩入口；无工具注册 | 既有摘要成功结果 |
| R2/R8 | 正常组装的选定前缀 + 末尾 user 模板 | 真实入口比较选界前的消息，包含工具调用/结果、长正文及原 system/tools |
| R3 | 原 selector、模型选项、输出额度、消费与收尾 | 沿用既有结果断言及相关回归 |
| R4 | 请求数组局部构造 | diff 确认无额外持久化/清理；不新增测试断言 |
| R5 | 第 15/19 节文件及总差异 | 相对固定基线统计新增+删除 |
| R6 | 仅第 10 节数据传递和投影 | 每 hunk、每改动断言对照原话 |
| R7 | 沿用现有文件；新增一个计量单元用例及一个暖机基准场景 | 按保守口径新增2项，低于9项；不新增文件 |
| R9 | 共享正常组装 owner，当前调用的 prepare | diff 检查无新 lastRequest/缓存状态，原正常请求回归保持 |
| R10 | 原当前 agent/model 选择 | 缓存对照固定相同选择；原切换用例保留，不增加切换检测 |
| R11 | 原 selector -> 正常消息投影中的选定前缀 -> 末尾压缩指令 | 既有留尾用例对照实际摘要请求，tail 继续按原逻辑保留 |
| R12 | 同一 Session 正常追加 -> 自动压缩 -> 既有 HTTP 捕获 | 约 600K 输入，按连续相同输入前缀的规模断言比例 >=0.85 |
| R13 | 新手动 prepare 的基础 Session/边界读取；既有基准的冷暖匹配对照 | 精确回复和留尾回归；线上冷/暖 A/B 与其他原场景原样报告 |

## 14. Reverse Traceability

| Proposed concept | 原话 / ID | 必要性 |
| --- | --- | --- |
| 末条临时 user 指令 | “附加在整个Messages的末尾” / R2 | 当前模板与历史合为新请求，V1 还有专用 system。 |
| 工作 system/tools 复用 | “仅实现Compaction的缓存命中” / R2 | 专用 system 和空工具表会破坏这一部分缓存前缀。 |
| V1 prepare 私有必填参数 | “在压缩的时候附加” / R2 | 组装消费者需要已有工作上下文；无新状态、模式或缺省回退。 |
| messages/tail 交付及共享正常投影 | “tail start ID 之前的所有消息都要包含”“遵从正常的messages组装逻辑” / R8/R9/R11 | prepare 需要完整正常来源保持提醒位置，同时由原 retained/replay ID 定位边界；插件新消息可以位于正常前缀中。 |
| buildPrompt 只生成末尾压缩消息 | “附加在整个Messages的末尾”“保留成之前那一套逻辑” / R2/R3/R8 | 原 history 字符串导致重建前缀；旧滚动摘要材料继续位于末条消息，不能因正常窗口省略 checkpoint 而丢失。 |
| Core system 消息保留已有源 ID | “tail start ID 之前的所有消息都要包含” / R11 | 其他有内容的首转换块已有 ID，system 是当前缺口；保留原 ID 以映射既有边界，不新增状态或协议字段。 |
| 复用已有 notice/format 准备规则 | “遵从正常的messages组装逻辑” / R9 | 当前手动候选遗漏真实正常 producer 的输出；仅复用该规则，不创建第二个权限或格式策略。 |
| 只读所需 Session 字段与边界 | “额外的不该有的这种退化” / R13 | 当前调用额外生成未消费的账本投影和消息 proof；已有 get 选项和边界 owner 足够，不新增数据源。 |
| 单独的暖机 A/B 及采样前 hook | “去掉对应的依赖之后” / R13 | 原基准每次新起进程，只能观察冷启动；增加对照而非覆盖原冷结果，复用同一场景、数据种子、阈值与统计方法。 |

除此之外的接线、判断、配置、状态、校验或测试要求都没有本项目授权，不能以“顺便”“审计要求”加入。

## 15. File-Level Change Plan

| File | Change | Expected additions + deletions |
| --- | --- | --- |
| `packages/core/src/session/compaction.ts` | 原选界交付 retained IDs，取原正常前缀后追加模板；原 recent 表示保持 | 43（隔离候选） |
| `packages/core/src/session/runner/llm.ts` | 手动正常转换及 system/tools，共用原 notice 生成 | 65（隔离候选） |
| `packages/core/src/session/runner/to-llm-message.ts` | system 首块保留已有消息 ID | 4（隔离候选） |
| `packages/opencode/src/session/compaction.ts` | prepare 交付正常来源和原 retained/replay ID；删除私有上传 serializer | 128（隔离候选） |
| `packages/opencode/src/session/prompt.ts` | 按完整正常投影定位原边界，复用工作准备；只读取手动准备实际需要的元数据和边界 | 158（隔离候选） |
| `packages/core/test/session-compaction.test.ts` | 只同步末尾模板；恢复仅因中间 recent 表示变化而改动的断言 | 仅既有用例 |
| `packages/core/test/session-runner.test.ts` | 原手动/自动用例观察选定的正常前缀及末尾指令，保留原结果 | 仅既有用例 |
| `packages/opencode/test/session/compaction.test.ts` | 原输入夹具使用正常转换；更新旧压平/占位/裁短预期，保留结果回归 | 仅既有用例 |
| `packages/opencode/test/session/prompt.test.ts` | 原手动入口核对正常 system/tools/格式，原自动入口承接 600K/85% | 仅既有用例 |
| `packages/core/test/session-runner-message.test.ts` | 同步现有完整 system 投影断言中的原消息 ID | 6；既有用例，断言数不变 |
| `script/guard/bench/harness.ts` | 可选暖机准备步骤位于正式采样之前 | 2 |
| `script/guard/bench/opencode.ts` | 同场景的暖机对照，预备一轮真实普通请求 | 5 |
| `script/guard/bench/budgets.ts` | 新对照引用原 compact 预算数组，现有数值不改 | 3 |
| `script/guard/test/benchmark.test.ts` | 验证预热在 CPU 初值采样前完成 | 23；新增1用例、1对象断言 |

应用生产差异为398行；把三个基准执行文件也保守计入则共408行，低于420。统计包含从固定基线保留的全部改动，不代表实施放行。所有文件已存在，不扩展业务接口、CI workflow 或共享 Location 初始化。

## 16. TDD Behavior Slices

使用已有公开 service/runner seam 和现有 LLM 捕获夹具；实施批准前不改测试。

| Order | Existing seam | Red / green observation |
| --- | --- | --- |
| 1 | Core 既有模板用例 | 原版把历史放进模板；目标只生成末尾压缩消息，原章节及 summary/recent 合并材料保持。原 recent 序列化断言恢复基线。 |
| 2 | Core `SessionV2.compact`、原自动压缩用例 | 固定 agent/model，比较选定前缀的角色与正文；基线压平、当前候选多上传 tail 均不能通过。 |
| 3 | V1 service 原捕获用例 | 原版丢角色、媒体并截短工具输出；改为正常模型消息与末条指令，保留原摘要/留尾结果断言。 |
| 4 | V1 `prompt.test.ts` 既有 manual/auto compaction 用例 | 手动夹具承接 json_schema 和插件前插消息，沿用原 system/tools/正常前缀断言；自动用例经正常追加验证约 600K/85%，保留结果与留尾观察。 |
| 5 | Core 既有 top-level message 投影用例 | 线上及本地已因缺 system.id 而 red；只同步同一个完整对象预期，TEMP 下14个原投影用例通过。 |
| 6 | 导出的 runOnce 计量入口 | TEMP 下不提供 warm 支持时 prepared=0，单个对象断言 red；支持采样前 warm 后，全文件18个用例通过。 |

第 4 片继续使用现有真实入口及完整 HTTP 请求字段。长工具正文仍在原 service 用例观察，原重复压缩用例保留 summary/recent 合并材料。撤回依赖整窗上传的断言：tail 中的最新用户、工具或刚完成回复不再被要求同时出现在摘要输入中。保留原摘要结果、留尾、重复压缩和错误语义观察；不新增 decide 专用用例。

只增加上述一个计量用例和一个明确请求的暖机基准场景；不新增测试文件，不增加“提示词不落库/消失”的断言，不将假想错误写进测试。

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

计划阶段重建了两代生产者、原 selector、正常转换、提醒、Context Epoch、调用方及既有测试。仓库生产和测试尚未应用本轮候选；隔离脚本位于 `D:/Temp/opencode/`，仅以内存 loader 验证，少量前后源码副本只供 Git 统计，无工作区复制或 Junction。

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
| `bun typecheck` | 分别在 `packages/core`、`packages/opencode` | 类型与所有调用点 |
| `bun run script/httpapi-exercise.ts --mode effect --fail-on-missing --fail-on-skip` | `packages/opencode` | 按最新顺序在 Commit 后与 Push/preflight 并行，原摘要成功断言保持 |
| `git diff --check`、固定基线的五文件 `git diff --numstat` | 仓库根目录 | 空白问题和生产增删总量 |
| `bun test --timeout 30000 --only-failures test/benchmark.test.ts` | `script/guard` | 原计量、失败判定与新增暖机采样边界 |
| `bun run test test/session-runner-message.test.ts` | `packages/core` | 同步原 system 完整对象预期，其他投影用例保持 |
| `git push origin dev1-smark` | 仓库根目录 | 原pre-push启动线上A/B；保留cold、增加compactWarm并复用同一预算，其他场景保持 |
| 逐 hunk / 改动断言对照第 1 节 | 差异审阅 | 无用户原话依据的增量删除 |

全量、重型门禁与 600K 验收继续交给现有线上 preflight。按最新原文先独立实现审计，再 Commit，随后 Push 触发 preflight，并行本地完整 HTTP/API。Windows 完整 HTTP 测试使用已有环境入口 `TMPDIR=D:/Temp/opencode`。用户选择请求前缀可复用比例，因此沿用既有模拟 HTTP 夹具和 CI 测试命令，不新增真实模型调用、密钥配置或 CI 工作流。

## 19. Diff Budget

| Metric | Budget |
| --- | --- |
| 新增/删除生产文件 | 0 / 0 |
| 修改生产文件 | 5 个，限第 15 节；新增触碰 to-llm-message.ts 的现有 system ID 字段 |
| 生产总差异 | 新增+删除 <=420，空行、注释、import、移动及格式调整均计入 |
| 测试 | 修改已有测试文件；新增1个计量用例和1个暖机基准场景，不新增文件，合计低于9项 |
| 生成文件、配置、迁移、依赖 | 0 |
| 文档 | 仅本 canonical plan |

统计针对固定基线与最终候选，涵盖全部本项目提交及未提交差异，不能拆提交规避。超出 420 必须先缩减方案；不能扩大授权、压缩代码行或更改统计口径。沿用用户此前的行宽要求：新增内容每行平均长度不得超过旧完整文件平均长度的 1.2 倍，空行和注释计入。

## 20. Real Risks and Open Decisions

没有新产品规则。当前单例计时只用于定位多余工作，不能证明统计上的“无任何退化”。本轮仍须取得线上同机配对冷/暖结果和其他原场景结果，完整报告原始数值；任何未解释的剩余退化继续返工。用户有条件接受必要的 system 冷加载成本，不等于已经接受具体结果，也不授权改变原性能阈值或绕过 hook。

用户已追加授权一轮完整方案审计和一轮完整实现审计。N-03 已由第 1 节原文确定：先审计，审计通过后 Commit，随后 Push 触发现有 preflight，并行运行本地 HTTP/API。原冷场景若仍触发 gate，原样保留失败并报告具体成本；不得自行修改规则或绕过 hook。

原 overflow 路径是真实可达入口。完整正常前缀加模板仍受原模型输入上限约束；本方案保留原预算和失败出口，不能为凑入窗口恢复本轮明确禁止的裁短、缩窗重试或自动换模型。正常适配器的协议编码与缓存标记位置仍按原规则执行，Compaction 不增加协议层补丁。

### Follow-up

本项目不立附带事项。旧模板质量、归档、真实供应商缓存 Benchmark 和其他既有行为问题不合并处理；用户指定的模拟 600K/85% 请求前缀验收属于本项目。

### Rejected Speculation

不因猜测模型漏调/乱答而增加格式验证、重试或新工具；不因临时消息“可能留下”而增加保存、清理、状态或断言。

## 21. Audit Contract

独立审计只接收用户原文、本文路径、仓库根目录和 plan 模式，完整重建当前路径。每个阻断意见必须说明对应原话、实际源代码、基线行为和本方案引入的具体后果。用户没有要求的新业务规则、边界判断和生命周期测试不能借审计进入范围。

审计同时检查需求完整性与越界：应用只改变请求组装和直接必需的数据传递，测试夹具仅支持用户要求的成本归因；保守计算应用与基准执行代码总差异 <=420。不改变既有压缩决策，不添加摘要格式门禁、重试、切片策略或替代成功路径。原冷基准、数值预算和失败判定不变。临时消息自然不入库，不为此追加测试；无原话依据的限制、处理或断言应要求移除。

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

## 23. Implementation Evidence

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
