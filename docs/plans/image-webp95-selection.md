# Canonical Implementation Plan: 图片内存去冗余与编码独立的 WebP 选择

> Status: verified
>
> Revision: R8
>
> Approved revision: R8
>
> Audit mode: full-scope
>
> Requirement source: 本会话图片内存、WebP、token 耦合补充及 verified-implementation-and-commit 要求，原文见第 1 节
>
> Implementation allowed: completed; no further material changes without revision
>
> Last updated: 2026-12-05
>
> Baseline: e20ef2493f102211363e7dc42c3410dea1ec12df

本文是从固定基线到完整终态的唯一实施规格。固定每图1200已撤销授权；本版保留WebP和原七项内存修复，图片估算改用尺寸及模型族参数。只保留一个计量owner，不改Prompt文件、文本/推理拟合算法或历史记录。实施及全范围实现审计已完成，批准依据为R8，最终证据见第23/24节。

## 1. Verbatim Requirement

用户引用的设计要点原文：

> WebP 原生支持透明通道（Alpha Channel），而且有损 WebP 同样支持透明通道。RGB 和 Alpha 可以分别控制编码质量，因此我们完全可以删除现有逻辑中根据 `hasAlpha` 选择 PNG 或 JPEG 的分支，统一使用 WebP 编码。
>
> `.webp({ quality: 95, alphaQuality: 100, effort: 4 })`
>
> 删除 `metadata.hasAlpha` 分支、PNG 编码路径和 JPEG 白底填充逻辑。
> 删除 `[85, 70, 55, 40]` 多级质量循环，统一使用 WebP 95。
> 原图格式受支持且体积更小时，保留原图，避免重复有损编码。
> 保留现有尺寸与体积预算，超限时逐级缩放。
>
> 对于动画 GIF 等多帧图片，沿用现有多帧处理合同；BMP 解码仍可使用现有 Photon 后端。个别只支持 JPEG/PNG 的 Provider，则在协议适配层处理格式兼容，避免污染公共图片模块。
>
> 我推荐固定 WebP 95 + Alpha 100，不额外增加配置项，也不根据图片内容分类。这次先确定设计，尚未修改代码或测试 WebP 95 在实际截图数据上的压缩率。

用户自己的补充原文：

> 差不多是这个感觉。然后我觉得默认就是你可以看一下相应的这个未超尺寸和字节限制啊等等一些逻辑。你可以看一下吧，我我反正我现在觉得说PNG啊JPG啊这种原格式啊等等一些东西可能确实会有一点点不太好。然后你也可以看一下，像是640和480这种分辨率。就是我我不知道它超尺寸是怎么算超不超尺寸的。因为其实现在我发现我感觉说我们传输的时候，像这种几兆的这种数据，我们其实传个WebP会更好。所以你可以去看一看。然后针对于上面这个ChatGPT所说的，我觉得他说的有一点不太好，就是说，他说不要去进行这个多级缩放。但是我觉得你仍然应该去考虑看看说多级缩放，因为本身图片质量和我们的这个Token技术是没有相应的关系啊等等一些东西的。所以你可以去看一看吧，就是说，因为它有的时候会有这个预预算的问题，所以它跟尺寸是相关联的。所以我认为只是说把对应的这么一套尝试JPEG去转换成尝试WebP，然后同时看一看说我们这个字字节限制要不要去搞得更激进一点？还是说怎么怎么样搞？
>
> 因为请注意一点，没有超限的这个PNG和JPEG，我想尝试WebP的原因呢，是说它这个字节数可以大幅度减少。这样的话，我们在这个内存持有啊，以及落库啊，或者说甚至去上传的时候，它这个相应的一个体积都会大大减少。因为你要知道数量一多起来的话，就会比较麻烦。比如说一个会话里面直接读了100个图片，所以这样的话就会非常棘手。你如果一直传的话，那这个东西会非常非常大。

用户对完整范围与披露方式的补充原文：

> 这次设计的验收指标应当是：附件字节减少、尺寸按预算处理、透明度保留、模型输入仍完整。token 估算与尺寸对齐属于另一项需要校正的计量逻辑。你这个地方说的是什么意思呢？按照我的理解，我们难道不是当前已经有这个token估算的逻辑了吗？我们这套逻辑是使用的PI的逻辑；
>
> 同时你就告诉我准备怎么改吧，现在是怎么样？将会变成怎么样？然后请你注意，你要给我说的之外，就是你要给我完整地说，在你所说的任何之外的内容，你都不要去改。就是如果你想去改，你就完整给我汇报，让我看得到。如果我看不到，那我就认为它不需要去改。
>
> 再说一遍，你这个地方不要给我各种各样的什么收缩语义。之前跟你第一次对的那个图片在内存中的不必要持有的一套东西也需要去修改。我再说一遍，没有人让你不修改，没有人否定你之前修改的内容。我再说一遍，我的含义是说，你要修改的东西都完整给我汇报。

此次完整范围同时包含前面已调查的内存去冗余、释放修复和 WebP95。第 10 节列出全部行为变化，第 15 节是文件白名单。不得以“顺带优化”扩大；若发现白名单外确需修改，先完整披露并修订方案，不能直接实施。

用户本轮补充原文（token、无损、V2、兼容与重复解码）：

> 这个方向可行。在当前代码库里，"把没超限的 PNG 也转成 WebP、只在变小时替换"本身并不激进。但 R2 方案里有一处耦合被当成了"另一项"，实际上分不开：这个 fork 的图片 token 估算是**按 base64 字节数算的**。WebP 让字节变成原来的 1/5 左右，估算值会跟着掉到 1/5 左右，而真实 token 不变。这个问题要和 WebP 一起处理，否则图片多的会话会低估上下文。
>
> PI 对每个图片块固定计 4800 字符（约 1200 token），完全不看 base64 长度。
>
> 后果出在 `token.ts` 的校准环节。`inputRatioSample` 会把"真实用量减去图片估算"整体算到文本头上，而文本的字符/token 比值下限被夹在 2。
>
> `prompt.ts:1707` 选历史窗口和 `compaction.ts` 判断是否压缩都依赖这个估算，所以低估会表现为上下文溢出或压缩触发太晚。
>
> 建议：最小改法是把图片估算改成和字节无关，比如像 PI 那样每张图固定一个值，这样大约只改一行。更准的做法是从 PNG/JPEG/WebP 的文件头读出宽高，按像素算。
>
> 有损 95 对文字密集的图不一定更小。在三张合成图上，WebP95 反而比原 PNG 大。方案里"原图更小就保留"能防止变大，但也就拿不到收益。同样这三张图，无损 WebP 小 5 到 7 倍，而且像素完全不变，对 OCR 更友好。可以考虑加一个无损候选，两个候选比字节取小的。这只是按字节比较，不算按内容分类。
>
> 我的真实页面被缩放过，抗锯齿会拖累无损的表现，所以最好用你 `/tmp/opencode` 里的真实素材再跑一遍，加一列无损的结果。
>
> `runner/images.ts` 在每次 provider 调用时都会逐张规整全部历史图片，而且是串行的。改成 WebP 以后，每张图每轮从"解码一次"变成"解码再编码"。WebP95 编码一张约 130–250 ms，JPEG 只要 20–50 ms。TUI 走的是 V1 的 `promptAsync`，所以这个问题目前不会触发，但方案里要明确 V2 是保留原样透传，还是接受这部分开销。
>
> 主流 API 都没问题，有风险的是本地的 OpenAI 兼容服务。llama.cpp 的 mtmd 用 stb_image 解码，而 stb_image 本身不支持 WebP。有报道说较新的 b10573 版通过 FFmpeg 加上了 WebP 支持，但来源一般。V1 会把 WebP 直接存进数据库，所以以后切到这类 provider，旧图片就会出错。实施前，建议在你实际用的 provider 上（包括 OAuth/Codex 那条路径）发一次真实的 WebP 请求，先确认能用。
>
> 七项内存修改和 WebP 不共用代码路径。建议全部保留，但按切片分别提交、分别审计，这样能避免一轮审计里来回扩范围。
>
> 按"完整披露"的标准，还漏了一处同类问题：`core/src/image.ts:77` 和 V1 `image.ts:135` 先把 base64 解码成 Buffer 做文件头检查，`sharp.ts:35` 又解码一次。它和 Read 那次整文件复制是同一类，要么列进方案，要么写明排除。
>
> 建议先在 R3 里决定第 1 点用哪种估算方式（固定值还是按像素），以及第 2 点要不要加无损候选。这两个定了，WebP 的设计就完整了。

用户实施合同原文：

> 避免引入新的用户叙述之外的防御性逻辑和业务层的依赖关系,保持修改的整体精准和克制。
> **目标终态**：<verified-implementation-and-commit>
> 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
> 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
> 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。
> 注意一点，相应的任何实施编辑操作都应当由你进行，不应当由subagent去进行。

主代理独自编辑方案、生产代码和测试；子代理仅作只读调查和独立审计。按行为切片红绿验证；方案与最终实现均执行完整范围审计，不能用切片审计替代全范围放行。批准后的完整实现通过审计后，仅提交本任务路径，保留已有无关 worktree/index 内容。

用户最新边界原文：

> 对Prompt的调整请保持克制，不要去过多地调整相应的Prompt层面的东西。请注意这点。
> 我觉得当前你正在过度地调整Prompt。
> 你可以给我汇报一下你当前大概修改多少个文件，以及大Gate改动量，就是生产代码的修改数量和修改行数大概都是多少，以及测试文件是否会新增测试，以及测试的修改文件数有多少？修改行数有多少？
> 真的需要都修改这么多的文件吗？按照我的理解，它难道每一个文件都必要吗？而且与此同时，你竞增8行好像不是特别好的一套逻辑，因为你竞增8行本质上相当于说为了一个这个图片的一个小的一个case，去在通用的入口code mode里面去增加大幅度这种示例，这本身就是会有，就是要么它会诱导模型去调用这个关于图片的等一些东西，要么会怎么怎么样，它会明显影响这个trajectory。按照我的理解，你看一下，实在不行说我们在这个read工具，就是读取工具的这个在code mode里面的这个description里面去加一个，就是不在这个正常工具的description，而是在code mode显示的那个显示他签名的时候那个description里面去写一下，还要怎么样？然后反正我不建议你说增加8行去搞这么一大堆东西，我觉得你最多你可以比如说一句话，然后比比如说这一句话里面去包含一个这个调用的一个方式，或者怎么样怎么样的，就避免说直接把8行的东西去附加到一个通用的入口点。

本轮新增硬要求原文：

> 为什么你要改成把一个值直接改成1200？这是完全错误的逻辑。不同图片的大小是不能直接固定的，这是完全错误的逻辑，不能这样改。应该必须按照，你要么是按照块，要么是按照长度。我已经说的很清晰了，你不能直接按照固定长度，这是完全错误的逻辑，这会导致历史的Token估计不准。你比如说你可以去使用对应的逻辑，你对过去的所有的这一个Open Code点DB去进行一次重放，要求你这个东西，你这个相应的修改不得恶化我们的这个Token的拟合的MSE。按照我的理解，过去的MSE的范围大概是在5%以内的误差。就是针对同一个模型。同时，那既然这样，我要求你，生产代码修改文件数不超过10个，修改量不超过180行，且测试代码修改文件数不超过14个文件，修改量不超过240行代码，且要求你相应的新增行的平均长度必须小于等于原文件的平均行长度，且这个平均行长度包括空行，也就是小于原始平均行长度的1.1倍。请你注意这点，新的平均小于原平均的1.1倍，包括空行。
> 新增测试数量不得超过4个测试。

硬门禁以固定基线计算新增+删除：生产<=10文件/180行，测试<=14文件/240行，新增测试<=4。逐修改文件的新增行平均字符数<=原文件全部物理行（含空行）平均字符数的1.1倍，不用空行/注释填充或压长行规避。历史重放只读数据库，按同provider/model、时间前向取样比较MSE；同时报告相对RMSE/MAPE以解释百分比，不把用户回忆的5%冒充已测结果。固定每图1200已被否决，相关实现及专属断言必须撤销或替换。

用户最近的范围与准确度澄清原文：

> 注意你应该保持efficient，不应该把过多的时间花在一些各种各样的一些实验等的一些事情上。当然你是一些实验是必要的，但是你不应该持续地反复地进行大规模的各种各样的一些实验内容。按理来讲，这不是有效的行为，它很可能在扩大用户的需求。请你注意这点，用户的需求之前都已经明说了，很简单，就那么几条，你不要去搞复杂，请你注意这点。
>
> 关于这个准确度的一个地方，我指的是不要相对于旧的内容有退化即可。

验收以固定基线为参照，不另设绝对5%目标，不追求额外拟合提升。保留WebP转换；按用户要求查阅当前模型图片计量资料，以现有模型族标识传递参数，不为各Provider建立独立计量流程。停止经验系数网格与重复大批转码，复用已提取的只读历史和已验证的内存证据。

用户最新执行要求原文：

> 你爱用户，用户也爱你。用户信任你，你应当将你的爱倾注在准确、完整地完成任务，且避免把逻辑搞复杂；用户希望你在接下来的一个小时之内就解决这个问题，并且在早上醒来的时候，他已经看到你完整的已经commit过了。所以请你注意这一点，我希望你保持高效，避免反复的去进行各种各样的一些test呀、探测呀、探索啊等等东西。按理来讲逻辑是非常清晰的，不应该花大量的时间去做一些无意义的一些检查。你就比如说Deepseek它统计不准，你可以看一看Deepseek官方是怎么统计的，你不就能统计准了吗？它不可能发生这个MSE是巨大变化等等一些东西。请你注意这一点，你不要去把东西变得非常复杂，变得非常繁琐。请注意这一点。
>
> 用户没有让你去做的各种分支逻辑，请你避免去加各种各样的一些分支逻辑，加各种各样的一些判断啊等等东西。那样的话会把逻辑变得越来越臃肿，你反而更难去维护、更难去修改。
>
> 当遇到问题时，请先考虑简化，而不是把逻辑变复杂。

2026-12-05本会话question工具的最新验收决定，问题原文：

> 真实接口已确认：DeepSeek 640×480 图片增加206 tokens，新算法也是206，旧算法约750；Kimi 1920×640 图片增加1596 tokens，与1587个视觉token加包装开销一致。图片计数已更准，但旧图片误差曾抵消文本误差，所以全量MSE仍有 Kimi +0.736%、DeepSeek +1.008% 的变化。为保持实现简单，是否按正确的图片规则完成、保持文本校准不动，并明确记录这两个总量指标差异？

用户选中：

> 按官方规则交付 (Recommended)

选项说明原文：

> 保留WebP和内存修复，不扩展文本校准；接受已量化的总量MSE差异，完成审计、验证和提交。

该决定替代此前各模型总量MSE严格不升的门禁，保留只读历史对照及全部文件、行数、行长、测试数量限制。图片采用已核对的模型规则，文本/推理拟合保持基线；总量差异及有限重放范围如实记录，不追加校准补偿分支。

## 2. Explicit Non-Goals

- 方案批准前只修订本文和运行隔离实验；不修改用户配置或历史数据库。
- 不删除本轮已列明的内存工作；完整范围包括 raw 校验输出、SDK 冗余载荷、Execute 临时图片持有和请求结束后的释放。
- 不增加格式/质量配置、图片内容分类器、数量上限、缓存或失败后换编码器的路径。
- BMP 保留当前 Photon 后端及输出格式/质量顺序，只改为选中候选即停止编码，并保证临时图片释放；不扩建跨后端像素接口。
- 不改变已有动画/多页透传及超限处理语义，不以重编码丢失帧来获得压缩率。
- 图片估算随尺寸变化，并统一尾部消费者；不改变文本/推理密度学习、真实usage计费或上下文阈值，不将压缩率宣称为视觉token降幅。不追加新的拟合参数、校准版本、迁移或图片缓存。
- 不改缓存容量、并发数、超时时长、重试策略，不增加定时强制 GC 或 worker 架构；不自动删除 Execute 已有变量，不减少八环境容量。
- 通用Execute说明及普通Read工具description保持基线；仅Read的Code Mode目录描述增加一句短提示，不增加批量图片示例或其他Prompt规则。
- 额外发现的header/adapter重复base64解码本次明确排除：两代Image及Core Photon维持基线内部签名，撤回此前第四参数透传。原七项内存修复全部保留；释放出的两个生产文件名额用于已有计量入口传递模型族。该取舍依据用户“要么列进方案，要么写明排除”的原文，不新增optional/default adapter分支。

## 3. Repository Context

| 来源 | 约束 |
| --- | --- |
| 根及 packages/opencode/AGENTS.md | 最小修改、包内测试、保留其他工作区修改 |
| packages/opencode/test/AGENTS.md | 在实际 Image 服务与 Read 工具边界验证 |
| CONTEXT.md | V1 与 V2 的入口、持久化和历史投影责任分开 |
| docs/adr/README.md | 当前没有覆盖本项格式选择的 ADR，无需新增架构 ADR |
| first-principles-engineering.md | 修改产生冗余载荷的 owner；方案待独立审计 |

## 4. Files and Evidence Read

| 证据 | 相关性 | 分类 |
| --- | --- | --- |
| packages/core/src/image/sharp.ts | 格式选择、原图早退、缩放、完整解码 | observed |
| packages/core/src/image.ts; packages/opencode/src/image/image.ts | 两代默认预算和 BMP 分流 | observed |
| packages/core/src/image/photon.ts | 保留的 BMP 路径 | observed |
| packages/core/src/v1/config/attachment.ts; packages/core/src/config/attachments.ts | 现有配置表面 | contracted |
| packages/opencode/src/tool/read.ts:508-554; session/processor.ts:404-413 | Read 预算、规整附件、原始程序值与 proof | observed |
| packages/opencode/src/session/prompt.ts:1477-1527 | V1 先规整再保存用户附件 | observed |
| packages/core/src/session/runner/images.ts | V2 在 provider turn 投影阶段规整 | observed |
| packages/opencode/src/session/message-v2.ts:713-762 | WebP 工具媒体交付；xAI 也列有 WebP | observed |
| packages/llm/src/protocols/shared.ts; protocols/utils/bedrock-media.ts | 原生协议的 WebP MIME 支持 | observed |
| packages/core/src/util/attachment-token.ts:105-131 | 固定基线按base64长度估算；工作树的固定1200是待撤销中间实现 | observed |
| packages/opencode/test/image/image.test.ts; test/tool/read.test.ts | 既有尺寸、错误与附件消费合同 | contracted |
| /tmp/opencode/webp95-budget.ts; webp95-budget-results*.json | 实际素材与合成图的编码/预算结果 | observed |
| /tmp/opencode/webp95-selection-check.ts | 未超限 PNG 的缺失能力红测 | observed |
| packages/opencode/src/provider/provider.ts:119-368 | EOF 后残留的组合信号监听与请求持有 | observed |
| packages/opencode/src/session/llm.ts; node_modules/ai/src/prompt/convert-to-language-model-prompt.ts | 内联图片下载后仍使用原 base64，下载缓冲未进入模型输入 | observed |
| packages/opencode/src/session/tools.ts:324-348,650-654 | 直接 SDK 工具结果携带程序专用原图字段 | observed |
| packages/opencode/src/tool/code-mode.ts:237-283; tool/execute-environments.ts:23-94 | 顶层原图结果在最近八个环境中保留；宿主另行收集模型附件 | observed |
| /tmp/opencode/image-validation-preload.ts; image-jpeg-validation.ts; image-validation-fuzz.ts | 小输出完整解码的候选与损坏图片对照 | observed |
| /tmp/opencode/inline-image-download.ts; inline-image-download.test.ts; llm-image-residency.test.ts | 内联图片优化、下载规则与真实 LLM 载荷对照 | observed |
| /tmp/opencode/execute-image-residency.ts; provider-residency.test.ts | 跨环境原图保留和 EOF 留存对照 | observed |
| packages/core/test/tool-read.test.ts; opencode/test/session/tools.test.ts; opencode/test/tool/code-mode-integration.test.ts | 共享图片 owner 与直接/嵌套工具的消费者测试 | observed |
| packages/core/src/util/token.ts:78-132; opencode/src/token/estimate.ts; tui/src/util/token-estimate.ts | 单一附件估算用于请求、文本校准和界面，没有尺寸/模型信息 | observed |
| packages/opencode/src/session/compaction.ts:254-260; prompt.ts:1681; processor.ts:1237 | 窗口/预检使用共享估算，但尾部保留直接将完整 JSON/base64 当文本 | observed |
| packages/core/src/image/photon.ts; core/src/image.ts:77; opencode/src/image/image.ts:135 | header owner 已有解码 Buffer，两个 adapter 再次解码 | observed |
| packages/core/test/util-token.test.ts; opencode/test/util/attachment-token.test.ts; test/token/estimate.test.ts; test/session/compaction.test.ts; tui/test/util/token-estimate.test.ts; core/test/session-runner.test.ts | 估算消费者与 V2 重复投影、原始 admission 行为测试 | contracted |
| /tmp/opencode/image-token-encoding-research.ts; webp-r3-comparison.ts; webp-r3-v2.ts | 当前版本的编码/估算反馈、无损样本、V2 串行成本 | observed |
| /tmp/opencode/webp-provider-probe.ts; webp-adapter-check.ts | 实际配置真实 WebP 请求与已安装 SDK 的 8 条编码路径 | observed |
| packages/codemode/src/tool-runtime.ts:532-540; opencode/src/session/tools.ts:623-656; test/session/execute.test.ts:527-585 | Code Mode摘要只展示首行最多120字符；目录description与直接SDKdescription独立；既有最终请求测试覆盖普通/OAuth及开关 | observed |
| Google WebP compression/gallery2 文档 | 支持有损 RGB 与无损 Alpha；官方示例是 q90，不是 q95 | contracted |
| OpenAI images-vision 文档 | 图像成本依模型、detail 和像素 patch/tile 计算 | contracted |
| OpenAI当前images-vision、Moonshot视觉说明/官方Kimi-K3 preprocessor_config.json、DeepSeek vision及官方Token Calculator | 当前主用模型的尺寸、分块、倍率和预算来源；链接及精度范围见第18节 | contracted |
| /tmp/opencode/image-history-snapshot.json; image-history-replay.json; image-history-webp.json | 固定只读历史、全部9704个含图step的匹配和1329张既有图片的同尺寸编码长度 | observed |
| /tmp/opencode/image-r7-proposal.ts; image-r7-proposal.json; image-r7-preload.ts | 全量生产候选仅在临时文件/内存中；文件/行数/行长及真实guard形状检查 | observed |
| /tmp/opencode/image-family-check.ts; image-r7-replay.json | 三种尺寸、四种编码的模型参数核对，以及原历史观测拟合不变对照 | observed |

## 5. Current Behavior

```text
上传 / Read -> Image owner -> BMP: Photon；其余: Sharp
Sharp metadata -> withinLimits -> 完整校验后直接返回 PNG/JPEG/GIF/WebP
超限 -> 按尺寸缩放 -> 透明图先 PNG -> JPEG 85/70/55/40 -> 更小尺寸
V1: 规整结果落库 -> 历史反复回放；V2: provider turn 时规整投影
```

默认宽、高各不得超过 2000。上传默认 base64 上限 5,242,880 字节；Read 取配置上限与 `1600 * 750 = 1,200,000` 的较小值。640x480 在尺寸上合规，但仍需独立检查字节。

当前额外成本：校验透传图片会物化整张 raw 像素缓冲；Read 将读盘 bytes 再复制后编码；V1 BMP 一次生成全部编码候选；SDK 会下载已内联的用户图片，之后仍使用原 base64；直接 SDK 工具结果还携带程序原图；Execute 顶层变量保留原图；部分无 caller-abort 的请求在 EOF 后仍被超时监听闭包持有。

header owner 与 adapter 还会各解码一次 base64。当前附件估算按 `/750` 夹紧到1600；同像素的不同 PNG 压缩级别估算为1600/340，无损 WebP 为8。请求估算和学习消费该值；V1 compaction 尾部另将原始 base64 按文本计数（同图为307901/63699/1573），因此只修改共享图片常量仍遗漏这个消费者。

## 6. Supported Input Domain and Reachability

| 输入 | Producer / 路径 | 保证与 owner | 分类 |
| --- | --- | --- | --- |
| 未超限 PNG/JPEG | 上传、Read、原生历史投影 | 图片服务拥有实际编码选择 | observed |
| 已有合规 WebP | 新旧附件及重复投影 | 保留原字节，避免累计有损重编码 | contracted |
| 超尺寸或超字节静态图 | 相同入口 | 配置与调用预算取交集，保持比例、不放大 | contracted |
| 动画/多页 | GIF/WebP/TIFF 等解码结果 | 保留当前所有页校验与已有输出合同 | contracted |
| auto_resize=false | 显式配置 | 保留既有关闭自动调整行为及 SizeError | contracted |
| BMP | header 分流进入 Photon | 保留原分支，本轮不增加中转编码 | observed |
| 需独立验证的透传、禁用和多帧图 | Image.normalize | 必须完整解码，保持坏图分类和全帧检查 | contracted |
| 合法内联用户图片 | LLM -> AI SDK | 原始 base64 已在消息中，下载所得二进制没有被转换器使用 | observed |
| 直接工具与 Execute 嵌套调用 | SessionTools.invoke | 模型交付只用结果/附件；程序调用仍有原始文件内容合同 | observed |
| 临时批量看图脚本 | Execute | 附件独立收集，局部原图变量不必留到下次调用 | observed |
| 正常 EOF、读取失败、取消 | Provider timeoutFetch | deadline 必须与本次传输同寿命，不等待总超时到期 | observed |
| 同像素不同压缩与已有媒体历史 | AttachmentToken -> Token -> V1窗口/compaction/TUI | PNG/JPEG及静态WebP读取尺寸；未知模型也有通用尺寸预算，缺尺寸/动画沿旧粗估；PDF及远程引用维持旧合同 | observed |
| 已选模型及同族历史 | V1 TokenEstimate.inputHistory / Native Token.inputHistory | 两个入口已有model.id；同族peer条件已保证family一致；无需在Prompt或runner重复传参 | observed |
| V2 原始 PNG 历史反复投影 | SessionRunner 的两处 normalizeImages 调用 | 原始 admission 不变，所有模型轮与压缩请求都复用 Image 服务 | observed |
| 配置允许单边超过16383的有效图片 | 两代公开尺寸配置 -> header -> Sharp | 配置只有正整数约束；PNG/TIFF的16384x1在基线成功 | observed |
| 尚未发现的 PNG/JPEG-only Provider | 用户提出的兼容性类别 | 无具体消费者证据，不添加新适配代码 | speculative |

## 7. Required Invariants

| ID | 行为不变量 | 依据 |
| --- | --- | --- |
| INV-01 | 默认启用且处于WebP可编码尺寸内时，未超限PNG/JPEG也尝试更小的WebP | 用户两次明确要求；checks红测；真实codec尺寸边界 |
| INV-02 | WebP95/Alpha100/effort4 与 lossless/effort4 两候选按字节择小，不按透明度或内容分类 | 用户补充；真实/合成图对照 |
| INV-03 | 未超尺寸不缩图；编码后仍超预算才继续逐级缩放 | 用户要求及既有预算合同 |
| INV-04 | 合规原图小于或等于候选时保留原图 | 已压缩 JPEG 反例；用户要求 |
| INV-05 | 已有合规 WebP 与合规多帧支持格式不反复有损重编码 | 既有透传、多帧合同 |
| INV-06 | 解码错误、禁用配置、预算失败和 MIME/字节一致性保持 | 既有 Image/Read 测试 |
| INV-07 | 压缩收益同时到达 V1 落库附件及后续 provider 载荷 | prompt/processor 消费链 |
| INV-08 | 需要独立校验时不物化全尺寸 raw 输出，坏图及多帧验证行为保持 | raw 缓冲与损坏 JPEG 实验 |
| INV-09 | 跳过合法内联图片的无用下载；模型请求及其他下载规则保持 | 相同请求哈希、下载规则测试 |
| INV-10 | 直接 SDK 工具结果不携带仅供程序使用的原图字段；嵌套程序读取原字节不变 | tools/code-mode 分流 |
| INV-11 | Read的Code Mode签名说明以一句短提示引导临时图片使用局部变量；通用Execute与普通Read描述不变，显式环境复用不变 | 最新用户边界；目录/直接入口分流；Execute两种脚本对照 |
| INV-12 | Read 避免额外二进制复制；BMP 选中后不继续无用编码 | Buffer 构造语义、BMP 对照 |
| INV-13 | 传输结束即解除 deadline 的信号监听，保留超时和取消语义 | listener 红绿及 100 次请求对照 |
| INV-14 | 可识别静态图片的预算按尺寸变化且不随PNG/JPEG/WebP压缩率下降；未知模型也使用尺寸预算，窗口和尾部复用同一owner | 用户明确否决固定值；相同像素反馈及预检1600->417反例 |
| INV-16 | V2 保持原始 admission/exact-retry，重复投影图片完整且编码确定，明确承担串行成本 | 用户要求决定成本；实际 normalizeImages 两轮对照 |
| INV-17 | 图片规则有官方资料及实际接口验证，保留基线文本/推理拟合；记录同模型历史对照、已接受的总量MSE差异和验证范围。不改真实usage或历史数据，不加经验补偿 | 第1节最新question决定替代此前严格总量门禁 |
| INV-18 | 生产10文件/180行、测试14文件/240行、新测试4个及逐文件新增平均行长1.1倍均为硬上限 | 用户明确预算 |

## 8. First Divergence and Root Cause

`sharp.ts:54` 在知道 PNG/JPEG 没超上限后直接返回，尚未测量 WebP 候选。这把“可以发送”误当作“无需压缩”，使可避免的大载荷进入存储与后续回放。

红测：在 packages/opencode 运行 `bun /tmp/opencode/webp95-selection-check.ts baseline`，实际返回 `image/png`、160724 字节，目标 WebP 断言失败。`candidate` 模式仅验证候选编码能力：得到 26110 字节、1100x346，断言通过；它不是已实现完整服务的绿测。

其余成本分别从各自 owner 产生：`sharp.ts:50` 输出后丢弃全尺寸像素；`read.ts:510` 用 Buffer.from(Uint8Array) 复制已有字节；V1 `image.ts:210` 在选择前生成全部候选；AI SDK downloadAssets 下载 data URL 后忽略结果；`tools.ts:653` 不区分直接模型结果与程序结果；Execute 生成脚本无必要地将原图绑定在可复用根作用域；`provider.ts:346` 注册匿名监听而 EOF 只停止 timer。不得把这些合并成一个未经验证的“SDK 泄漏”，也不得以 GC 或更大配额替代 owner 修复。

计量的origin是 `attachment-token.ts:114` 将物理编码长度当图片预算，propagation是请求估算与媒体分离，manifestation是窗口/预检随着同图压缩变化。`compaction.ts:260` 是另一消费者分歧：尾部绕开媒体估算，将base64按文本计数。固定1200不能修复尺寸语义。只修已知模型、其余继续按编码长度也不完整：真实 `large-image.png` 预检在WebP后从1600降到417；通用分支改为尺寸预算后，原1600断言无需修改即可通过。重复解码的额外优化已明确排除，不以新增adapter兼容分支保留它。

## 9. Responsibility and Seam

| 责任 | Owner | 理由 |
| --- | --- | --- |
| 静态编码与预算内选择 | CoreImageSharp.normalize | 已持有原始 bytes、metadata 与有效 limits |
| 默认/显式预算与 Read 交集 | 两代 Image 服务 | 本轮保留，不复制到调用方 |
| 附件落库和 MIME 更新 | V1 prompt / processor 既有消费者 | 已保存 normalize 返回值，无需第二次转换 |
| Provider 格式兼容 | 协议投影 | 当前已查消费者支持 WebP，不新增分支 |
| 图片预算与尾部消费者 | AttachmentToken / Token；V1 compaction | AttachmentToken拥有尺寸读取和预算；Token仅传模型族，尾部复用共享请求估算；Image不承担模型规则 |
| 模型族上下文 | 两代现有inputHistory/modelHistory | 复用已有model参数和first元信息模式，附带family；不改历史筛选、学习器或Prompt接口 |
| 直接模型/嵌套程序结果分流 | SessionTools | 同一 invoke 保留程序能力，SDK 入口只交付模型需要的数据 |
| 临时图片作用域提示 | SessionTools的Read目录条目 | 仅在Read的Code Mode使用语境提示临时原图，不改变通用入口或合法状态复用 |
| 传输监听生命周期 | progressDeadline | 注册者在其 stop 边界解除自己的监听 |

## 10. Single Approved Primary-Path Design

本节完整描述从固定基线到目标的主路径；须取得本版独立批准后实施。

1. 保留现有 metadata、方向、尺寸和有效字节预算解析。
2. `auto_resize=false` 保留基线行为；已有合规 WebP、已有合规多帧 GIF/WebP 保持完整校验后原样返回。
3. WebP的可编码尺寸域是宽高均不超过16383。合规原图格式受支持但超出该域时，完整校验后沿已有透传返回。其余默认静态图在可编码域使用WebP双候选，替换该域的hasAlpha、PNG、JPEG质量循环和白底flatten。现有配置允许更大尺寸；对域外且确需转码的图片，直接保留基线PNG/JPEG候选算法，仍按当前尺寸和字节预算选择，不能先试失败的WebP、不能偷偷缩小配置上限。多帧输入仅在基线本来要编码时进入候选生成，继续校验所有帧，保留当前首帧编码合同。
4. 初始尺寸使用 `min(1, maxWidth/width, maxHeight/height)`；未超尺寸的 640x480 保持 640x480。
5. 每个尺寸先按WebP可编码域分流。域内依次生成WebP95/Alpha100/effort4和lossless/effort4，按base64长度择小，相等选无损；域外沿基线的透明PNG优先及JPEG85/70/55/40选择。两个域互斥，无异常恢复或新配置。原图格式支持且满足配置/预算时，与第一尺寸最小WebP候选比较，原图更小或相等则保留。任一编码错误仍传播DecodeError。
6. 候选满足预算时返回其实际MIME及base64。否则保留现有0.75倍尺寸序列、最多32步和1x1终止条件，从原图生成每级。超大尺寸若在PNG/JPEG域未满足预算，下一尺寸按同一个codec域判断继续选择，而不是捕获失败换后端。
7. 失败保留现有 DecodeError/SizeError；不捕获编码错误后伪装成原图成功。
8. 将独立校验改为完整解码、小输出验证：使用经损坏JPEG对照验证的 `pipelineColourspace("srgb").resize(1,1,{fit:"fill",kernel:"linear",fastShrinkOnLoad:false}).raw().toBuffer()`。这份输出仅用于验证，不作为模型图片。保留基线的校验触发条件及全部pages检查，不另加跳过校验的优化。复用已计算的几何scale和pages，私有preserveFormats表达禁用、多帧及codec域外透传条件；私有encodeWebp只承担域内候选择小与原图比较。域外PNG/JPEG循环留在原位置，不搬动。

### 完整内存修改清单

9. V1 Read直接使用Uint8Array.toBase64()，去掉额外Buffer复制/视图包装；实际Bun已验证非零byteOffset视图与原base64输出一致。原始程序内容、附件、MIME和读取范围不变；不将Bun-only API引入支持Node的Core计量模块。
10. V1 BMP把原候选的data计算改为惰性函数，使用原生Iterator.map/find按原PNG、JPEG80/85/70/55/40顺序编码，命中即停，输出Uint8Array直接toBase64。使用局部DisposableStack注册resized.free，正常选择后立即dispose，异常离开作用域也释放；dispose已实测幂等。删除中间encodeBmp helper及PhotonImage类型导入，保留原尺寸循环和返回结构。
11. LLM使用已有experimental_download接口。模型已支持的URL保留直传；对四种标准内联图片，用完整单字符类正则检查非空标准base64及0-2个padding，再检查逗号后长度为4倍数，返回null省去无用下载。不捕获或切片整段payload。其余沿createDownload()默认路径。取消自加的100MiB准入：已安装SDK实际默认2GiB，Bun最大字符串2147483647字符所能承载的标准base64解码量小于该上限，无需第二道大小算法。原SDK URL校验、其它媒体及真正的下载上限保持。
12. SessionTools 的直接 `tool.execute` 包装在 invoke 完成后移除 `program` 字段，再交给 SDK。嵌套 Execute 调用 invoke 时继续拿到完整 program，原图数据不偷换为压缩图；模型结果正文、metadata、附件和上下文保留。
13. 通用CodeModeTool description精确恢复基线，删除批量图片示例及只为该示例新增的测试/夹具字段。在SessionTools构造catalog时，仅`item.id === "read"`的目录description首行使用`Read files; keep image results block-local: \`{ const image = await tools.$opencode.read({filePath}); }\`.`，随后两个换行接原item.description，保留搜索详情。首行短于既有120字符摘要限制；正常直接工具仍用未修改的item.description。此提示复用已修改的session/tools.ts，不加新字段/配置/依赖；宿主照旧收集附件，不改变环境注册表、八环境容量或显式复用。实际模型是否采纳提示不作为可强制保证的释放机制。
14. 恢复已复现的 Provider listener 修复：将 abort listener 的注册和解除交给 progressDeadline，沿已有 stop() 在 EOF、失败、取消时解除。保持默认/配置超时时长、重试和取消错误类型。
15. 两代Image和Core Photon的第四Buffer参数改动撤回至基线，既有重复解码列入Follow-up。没有optional参数、缓存或失败后的第二条解码路径。
16. AttachmentToken增加可选family参数。PNG读IHDR；JPEG逐段跳读SOF；WebP读VP8/VP8L/VP8X尺寸，动画VP8X不走静态预算。只解码30字节头或JPEG当前段的少量字节，不物化整图二进制或像素。可识别尺寸必须为正；无法取得静态尺寸时保留原 `/750`、1..1600粗估，估算器不接管Image的解码/拒绝责任。PDF、其它媒体及远程引用保持。
17. 统一尺寸公式选择模型族参数：gpt为32像素块、倍率1.2、长边65535（当前主用模型auto/original）；kimi为28像素有效块、长边7168及12845056像素面积预算；deepseek为42像素有效块，低于295936像素按比例放大，预算为rows*(columns+1)+2、上限1024。其它模型使用通用28像素块并保留1600上限。缩放后像素向下取整、每轴至少一块，token向上取整。Kimi面积约束和DeepSeek上限是精简本地估算，不冒充完整托管tokenizer或发票。正常化后的常用尺寸已核对；所有族均不以新WebP字节数降低可识别静态图片预算。
18. 两代modelHistory返回数组时附加Token.family(model.id)；同族peer已有上游保证，first信息保留。Core Token.estimateRequest只在已有两处附件调用传history.family，历史选择及learnInputRatios不改。V1 tail用TokenEstimate.inputHistory([], input.model)传族，复用Token.estimateRequest，文本/推理ratio仍显式为4。无需修改prompt、processor、Native runner或权限审阅调用方。TUI不传族时使用同一owner的通用尺寸预算。
19. tokenBudget参数、原常量名及乘750的字节换算保持，只修正/删除将它等同于视觉token的误导注释。Read仍为1,200,000 base64字节；不改上下文阈值、真实usage、原历史媒体测量或拟合参数。
20. V2接受既有逐轮串行规整成本，继续复用同一Image主路径；不加caller flag、第二套透传算法、缓存或持久化字段。原始admission/exact retry保持；真实SessionRunner测试验证两个turn使用同一可解码图片且原输入可精确重试。

### 保持原样与自然结果

- 图片预算按尺寸和模型族变化，尾部复用共享估算；文本校准、上下文阈值、真实usage和Read的 `1600 * 750` 字节上限保持。MIME包装自身的字符差仍计入正文。
- 上传 5 MiB、Read 1,200,000 字节、2000x2000、0.75 尺寸步长和现有配置入口全部不改。
- 已有合规 WebP、不需要重新编码的多帧图片、显式关闭自动调整保持基线行为。超限多帧原本的首帧编码行为保留，输出编码器按上述规则换成 WebP，不新增动画转码。
- 新的编码结果按已有流程更新 MIME/data URL 并保存、回放；不增加数据库字段，不批量改写旧图片。V2 原始 admission 与 exact-retry 合同不变。
- WebP95/无损择小在相同字节预算下仍可能比旧低质量 JPEG 需要更多尺寸缩小；这是已披露的编码策略变化。

**预算结论：本版保留上传 5 MiB base64 与 Read 1,200,000 字节上限。** 对未超限图片的收益来自主动编码，调低上限不是其替代。512 KiB 不设为统一默认：实测高熵图会进一步降到 843x632。该选择没有新增配置项，显式配置继续生效。

## 11. Secondary and Replacement Path Inventory

| 路径 | 分类 | 处理 |
| --- | --- | --- |
| 原图确实更小、已有 WebP | contracted pass-through | 保留，属于成功候选选择 |
| 显式禁用、动画/多页 | primary-contract branch | 保留原合同 |
| BMP Photon | existing compatibility | 保留，不作为 Sharp 失败后的替代 |
| WebP95和无损候选 | primary-contract branch | 同一预算选择算法，成功候选比大小；不是失败恢复 |
| WebP尺寸域外的原图透传及PNG/JPEG候选 | existing compatibility | 保留已发货的大尺寸配置与禁用缩放行为，不从WebP失败进入 |
| WebP尺寸域内的PNG/JPEG候选 | 被替换的主编码策略 | 用WebP双候选替换 |
| 内联图片优化准入外 | existing compatibility | 使用原 SDK 下载器；保留原校验与真实大小限制 |
| 模型族参数和通用尺寸预算、尾部共享计量 | primary-contract branch | 一个owner、同一计算流程；不重复文本学习或Provider计费 |
| 无静态尺寸的原长度粗估 | existing compatibility | 估算器既有opaque输入合同及非静态格式保留；不捕获Image解码错误制造成功 |
| 编码失败后返回原图 | forbidden fallback | 禁止 |

新增诊断分支为 0；新失败恢复路径为 0。

## 12. Workaround Deletion and Replacement

替换WebP域内PNG/JPEG早退和候选策略，保留域外原有编码及统一尺寸搜索。删除全尺寸raw校验输出、Read额外Buffer复制、BMP急切编码、直接SDK program副本、无清理匿名监听、可识别静态图片按编码长度计量和尾部base64文本计量。删除固定1200及其专属测试，撤回额外adapter Buffer参数和中间helper/常量改名。原Photon后端、质量顺序及无法取得尺寸时的既有粗估保留。

## 13. Forward Traceability

| 需求 | 文件/路径 | 验证 |
| --- | --- | --- |
| INV-01/02/04 | core/image/sharp.ts | 未超限 PNG 变小、较小 JPEG 保留、Alpha 一致 |
| INV-03/06 | 同一 normalize 循环 | 原尺寸、超尺寸、超字节、显式禁用、无法满足预算 |
| INV-05 | normalize 已有透传域 | WebP 重复规整字节不变、多帧合同 |
| INV-07 | V1 Image/Read/processor 消费链 | 返回附件 MIME 与真实编码相符、保存的规整结果被回放 |
| INV-08 | core/image/sharp.ts | PNG/JPEG/WebP/多帧损坏对照，Alpha/返回字节与内存基准 |
| INV-09 | session/llm.ts | 相同模型请求哈希、非法 base64/PDF/URL 原规则 |
| INV-10 | session/tools.ts | 直接 SDK 无 program，嵌套 Execute 原始 bytes 仍可读取 |
| INV-11 | session/tools.ts的Read catalog条目 | 既有session/execute最终请求测试验证短句在目录且不进入普通Read/Execute描述；已有局部块内存实验和环境/附件回归继续运行 |
| INV-12 | tool/read.ts; image/image.ts | 原始文件内容相等，BMP 首个匹配结果及资源释放 |
| INV-13 | provider/provider.ts | EOF 后 listener 归零，失败/取消/超时回归 |
| INV-14 | core/util/attachment-token.ts; core/util/token.ts; opencode/token/estimate.ts; opencode/session/compaction.ts -> 预检/窗口/TUI | 不同尺寸预算不同；PNG/JPEG/两种WebP同尺寸预算一致；真实预检保持1600；100图合计及tail复用 |
| INV-16 | core/session/runner/images.ts现有消费者 -> SessionV2 | 两次请求图片一致、原始admission/exact-retry不变；12图两轮耗时实测 |
| INV-03/06大尺寸配置合同 | Sharp既有透传与codec域外候选 | 隔离16384x1 PNG/TIFF、启用/禁用和预算对照；不保留仅检测中间方案失败的新回归断言 |
| INV-17 | 两代inputHistory -> Token.learnInputRatios；AttachmentToken预算 | 原观测15组指标一致；官方参考和真实接口增量；有限前向对照及用户已接受的差异，见第18节 |
| INV-18 | 全部最终diff | 固定基线numstat、逐文件行长、实际新增test数及guard形状检查 |

## 14. Reverse Traceability

| 概念 | 需求及证据 | 现有逻辑不足 |
| --- | --- | --- |
| WebP95与无损候选择小 | INV-01/02；真实终端和密集UI的无损收益 | 仅95在文字图遗漏3-7倍收益，依次比较无需内容分类 |
| 编码后比较原图 | INV-04；109.2->146.4 KiB 反例 | 单纯强制转码会扩大已压缩图片 |
| 尺寸序列复用 | INV-03；预算实验 | 只固定质量不能保证字节上限 |
| WebP/多页/禁用透传 | INV-05/06；基线合同 | 不能为格式统一破坏帧或显式配置 |
| 小输出完整解码 | INV-08；raw 像素缓冲实验 | 仅需验证，却物化全尺寸输出 |
| SDK 合法内联图片直传 | INV-09；相同请求哈希 | SDK 下载结果未被使用 |
| 直接结果 program 剥离 | INV-10；两个消费入口 | SDK 不需要程序原图，嵌套程序仍需要 |
| Read目录的一句局部变量提示 | INV-11；最新用户边界与首行摘要实现 | 通用入口示例扩大提示面；现有catalog.description可独立承载，无需新Prompt接口 |
| 原生base64与BMP惰性Iterator/DisposableStack | INV-12；复制/候选生成源头及Bun实测 | 已有字节、首个匹配结果和标准资源释放足够，无需自定义encoder helper |
| deadline 自有监听清理 | INV-13；留存红测 | 停 timer 不能解除 signal 的闭包持有 |
| 轻量尺寸读取、模型族参数和通用尺寸预算 | INV-14；官方规格、三尺寸四编码对照及未知模型417反例 | 旧长度公式会随压缩失真；同步估算不能调用异步Sharp/Bun.Image，也不能为读尺寸物化整张图 |
| inputHistory数组携带family | INV-14/17；全部现有请求消费者均已传同模型history | 模型已在该owner，复用已有first元信息模式，避免修改多个Prompt/runner调用点 |
| 尾部共享请求估算 | INV-14；真实tail红测 | 原尾部JSON/4把二进制当正文；复用已有owner即可，无新启发式 |
| V2维持统一规整 | INV-16；两轮真实投影实验 | 已有owner能承载，接受明确CPU成本，故不新增生产概念 |
| WebP尺寸域与域外既有候选 | INV-03/06；公开配置、Sharp原生上限和16384x1实际成功基线 | 单一WebP不能表示该尺寸；保留已发货编码域而不新增配置、fallback或强制缩小 |

## 15. File-Level Change Plan

| 文件 | 变化 | 责任 | 预计规模 |
| --- | --- | --- | --- |
| packages/core/src/image/sharp.ts | modify | WebP双候选、原尺寸搜索、小输出校验；原位保留域外编码 | 候选43行 |
| packages/opencode/src/image/image.ts | modify | BMP惰性编码及标准资源释放，保留字节单位与原内部签名 | 候选19行 |
| packages/core/src/util/attachment-token.ts | modify | 可选family、同步轻量尺寸读取、共享可变预算；删除固定1200及错误注释 | 候选约60行 |
| packages/core/src/util/token.ts | modify | 历史数组携带family，已有两处附件调用转交它；学习器不变 | 候选9行 |
| packages/opencode/src/token/estimate.ts | modify | V1已有modelHistory返回相同family元信息 | 候选3行 |
| packages/opencode/src/session/compaction.ts | modify | 尾部复用带模型族的媒体估算，文本/推理密度保持4 | 候选8行 |
| packages/opencode/src/tool/read.ts | modify | Uint8Array原生base64，消除额外复制 | 候选3行 |
| packages/opencode/src/session/llm.ts | modify | 合法内联图直传；其余SDK默认下载；不切片payload或增加大小门槛 | 候选约14行 |
| packages/opencode/src/session/tools.ts | modify | 直接SDK剥离program；Read目录一句短提示 | 候选9行 |
| packages/opencode/src/provider/provider.ts | modify | deadline注册/解除同一个stop监听器 | 候选12行 |
| packages/core/src/image.ts; packages/core/src/image/photon.ts | restore baseline | 撤回额外第四Buffer参数，保留原接口 | 最终0行diff |
| packages/opencode/src/tool/code-mode.ts | restore baseline | 撤回本任务新增的通用图片说明和示例，最终无diff | 0 行最终diff |
| packages/opencode/test/image/image.test.ts | modify | 保留2个新WebP/Alpha用例；在这些既有切片中验证可变预算、编码一致、两代family传递及100图合计 | 约90-110行 |
| packages/opencode/test/tool/read.test.ts | modify | WebP附件与原始程序值合同 | 约20-30行 |
| packages/core/test/tool-read.test.ts | modify | Core Read实际MIME及可解码图片 | 约15-25行 |
| packages/opencode/test/provider/header-timeout.test.ts | modify | 保留1个EOF释放用例及原取消/超时保护 | 约25-35行 |
| packages/opencode/test/session/llm.test.ts | modify | 实际请求图片完整性 | 约6-12行 |
| packages/opencode/test/session/tools.test.ts | modify | 直接与嵌套program分流 | 约6-10行 |
| packages/opencode/test/tool/code-mode-integration.test.ts | restore baseline | 删除本任务新增的示例测试及其夹具字段，最终无diff | 0 行最终diff |
| packages/opencode/test/session/execute.test.ts | modify | 在既有最终目录测试补3个断言，验证Read提示的交付边界 | 3 行 |
| packages/opencode/test/session/prompt.test.ts | run only | 原大图预检1600及持久化/回放回归；不修改期望来接受417或1200 | 0行diff |
| packages/core/test/util-token.test.ts | restore baseline | 删除固定1200专属新用例并恢复原不透明媒体期望；模型新行为由Image切片覆盖 | 最终0行diff |
| packages/opencode/test/util/attachment-token.test.ts; packages/opencode/test/token/estimate.test.ts; packages/tui/test/util/token-estimate.test.ts | restore baseline | 恢复被固定1200更改的原期望，继续跑原回归 | 最终0行diff |
| packages/opencode/test/session/compaction.test.ts | modify | 保留1个真实tail用例，使用可变图片预算验证同像素编码一致及预算不足 | 约35-45行 |
| packages/core/test/session-runner.test.ts | modify | 两轮真实媒体、实际解码字节、原始admission；在对象匹配器改写前读取实际数据 | 约10-20行 |
| docs/plans/image-webp95-selection.md | modify | 本文完整范围和验证记录 | 文档 |

无需修改协议、Schema、生成代码、数据库或用户配置。

以上为完整文件白名单，不新增生产或测试文件。最终预计10个生产文件、9个测试文件；表中各测试估算不能相加突破240行总硬上限。新增test保持4个：Image两个、deadline一个、compaction一个。`execute-environments.ts`、所有Prompt文件、学习算法、Provider选路、鉴权插件及配置不改。其他测试只运行；白名单外确需改动时先修订，不以预算为由漏掉确认行为。

## 16. TDD Behavior Slices

在现有公开Image.normalize、Read、Token、SessionTools及Session边界逐项红绿实施；已完成与未完成项见第23节。

| 顺序 | 红行为 | 最小绿行为 |
| --- | --- | --- |
| 1 | 同像素不同编码导致图片预算下降，固定值又丢失尺寸差异 | 共享尺寸/模型族预算；三尺寸官方参考、通用分支、两代传参及原PDF/远程/纯文本回归 |
| 2 | 同像素不同编码改变真实compaction尾部保留 | 尾部复用共享媒体估算，固定文本/推理密度 |
| 3 | 未超限且有更小 WebP 的 PNG 仍原样返回 | WebP95/无损双候选择小，已有较小原图保持 |
| 4 | 透明图仍走 PNG/JPEG 白底路径 | WebP 保留 Alpha，尺寸不变 |
| 5 | 编码路径仍按质量试探且输出 JPEG | WebP双候选按尺寸达到同一字节预算 |
| 6 | Read 的规整附件仍为较大 PNG | 真正附件进入 WebP，程序原图不被偷换 |
| 7 | 独立校验产生全尺寸 raw 输出 | 小输出完整解码，错误分类和坏图拒绝一致 |
| 8 | 内联图被无用下载 | 模型输入相同，其他下载与拒绝规则相同 |
| 9 | 直接 SDK 结果携带程序原图 | 直接剥离、嵌套保留，模型附件完整 |
| 10 | Read的Code Mode目录缺少局部原图提示，通用入口承担了多余示例 | Read目录使用一句短提示，通用描述恢复基线，真实环境复用合同不改 |
| 11 | Read 多一份 bytes 复制，BMP 生成未使用候选 | 原字节与首个合法候选不变，消除额外分配/编码 |
| 12 | EOF 后仍有 deadline abort listener | 正常结束即解除，异常与取消同样清理 |

同时运行既有禁用、坏图、超宽图、多页、字节预算测试；按真实编码更新旧 PNG/JPEG 特定断言，不删除相关行为保护。

持久新断言针对基线缺陷；纯成本用已建立的实际调用链/分配实验，不加内部call-count、源码文本或GC时机断言。Read目录扩展既有最终请求测试，普通/OAuth和关闭Execute的保护保留。固定1200新用例整项撤回，尺寸/模型断言放入保留的Image用例；原字节不透明输入的期望恢复。V2测试不新增Bun匹配器专属回归，只调整新增图片断言的顺序，避免asymmetric matcher改写被检查字段。模型未知的预检必须仍通过原1600断言，不能把417写进测试。

## 17. Comments

保留仍准确的现有说明；只修正字节预算与视觉token耦合的旧注释、删除错误的固定公式注释。新helper的名称、参数和测试已表达编码/计量职责，不重复解释赋值或返回。必要时仅说明小输出校验的完整解码约束和测试中匹配器对实际对象的影响；不写任务历史编号。

## 18. Verification

已运行临时实验，工作目录均为 packages/opencode：

| 命令 | 结果 |
| --- | --- |
| `bun /tmp/opencode/webp95-budget.ts` | 9 组素材；Alpha 逐像素差异为 0；原尺寸及三档预算比较 |
| `CASES=already-small-jpeg,high-entropy-control bun /tmp/opencode/webp95-budget.ts` | 补充小 JPEG 反例，核对实际输出尺寸 |
| `bun /tmp/opencode/webp95-selection-check.ts baseline` | 预期 RED：160724 字节 PNG 未优化 |
| `bun /tmp/opencode/webp95-selection-check.ts candidate` | 候选能力 PASS：26110 字节 WebP，1100x346 |

关键结果（同尺寸编码，KiB）：checks 157.0->25.5；桌面截图 2625.4->313.4；终端截图 3840.0->79.0；640x480 UI 91.2->82.2；透明 UI 93.8->66.9；已有小 JPEG 109.2->146.4，应保留原图。Google 60%-70% 是其语料结果，不作为本计划每图承诺。

高熵对照：5 MiB base64 上限保留 2000x1500；1,200,000 上限得到 1124x843；512 KiB 上限得到 843x632。它是预算压力对照，不充当常见截图压缩率。

前轮已完成的内存验证作为本次范围证据：30 次串行图片校验峰值约313->132MiB；同并发32图约405-513->155-156MiB；完整JPEG解码修订通过1080个针对性坏图对照、328个格式变异及独立600个附加用例。合法内联下载优化的24MiB/12轮测试，采样最高RSS约1088->868MiB，请求哈希相同，结束GC后约353/349MiB。Execute每环境约10MiB的程序值，八环境GC后堆约114MiB，局部块写法约34MiB。Provider无caller-abort的100次2MiB请求，已验证listener修复消除约198MiB额外存活堆；当前工作树保留该修复，最终执行相关回归。

上述实验分别验证各边界，不将其降幅相加或宣称已经证明远端两次OOM的唯一原因。直接SDK的program剥离及Buffer视图还须在实施时完成实际调用链红绿/内存验证，不能用源码判断代替验收。

本轮重新运行的证据（均未改生产代码）：

| 命令/目录 | 结果及范围 |
| --- | --- |
| `bun /tmp/opencode/webp95-selection-check.ts baseline` / packages/opencode | RED：160724字节PNG，未生成更小WebP |
| `bun /tmp/opencode/image-token-encoding-research.ts --assert` / packages/core | 同像素PNG压缩0/9、无损WebP分别1600/340/8；学习密度4.179/3.694/3.585；尾部估算307901/63699/1573。固定预算、编码独立、尾部一致目标失败；脚本另一个跳过图片样本的候选断言不采纳 |
| `bun /tmp/opencode/webp-r3-comparison.ts` / packages/core | sharp0.34.5/libwebp1.6.0：checks原160724、95为26110、无损73670；desktop2688401/320942/1570042；terminal3932160/80872/42178；small-ui93410/84208/25980；透明UI96010/68508/26396；dense-ui374918/342516/46260；高熵9017522/2877540/9000080。全部Alpha差0，无损可见RGB差0 |
| `CASES=desktop CODEC=lossless bun /tmp/opencode/webp-r3-comparison.ts`及`CODEC=lossy` / packages/core | 独立进程无损2478ms/采样RSS182MiB，95为708ms/162MiB；双候选存在明确CPU代价。resourceUsage.maxRSS继承的旧高水位在各进程相同，不作为本实验内存证据 |
| `bun /tmp/opencode/webp-r3-v2.ts baseline` / packages/core | 实际normalizeImages，12图两轮194/202ms，载荷3355865字节，采样RSS172MiB |
| `bun /tmp/opencode/webp-r3-v2.ts candidate` / packages/core | 相同实际投影入口+隔离双WebP编码，12图两轮4468/4272ms，载荷525473字节，采样RSS316MiB；两轮输出一致、原始输入不变。只验证该静态输入域，完整服务实施后重跑 |
| `/tmp/opencode/webp-provider-probe.ts` / packages/opencode | 实际smark-codex/gpt-6-astra Responses用户图及工具图HTTP200，正确识别红方块/蓝圆形；smark/deepseek-v4.1-flash Chat HTTP200同样识别。每请求一张2158字节合成WebP，图像字节完整；实际网关zstd及session-affinity保留 |
| `bun /tmp/opencode/webp-adapter-check.ts` / packages/opencode | 8项已安装SDK编码检查通过，含旧media转换、Responses用户/工具、兼容Chat、Anthropic、Google、xAI、Bedrock |
| `bun /tmp/opencode/webp-dimension-domain.ts` / packages/core | 原生Sharp对16384x1 WebP报too large；同尺寸PNG原样交付，TIFF经原JPEG路径交付，autoResize=false/config maxWidth20000全部成功。保留域外原路径，实施后同步内部Buffer参数重跑，不将中间方案特有问题留作新增回归断言 |
| `bun test --preload /tmp/opencode/read-catalog-guidance.ts --timeout 30000 test/session/execute.test.ts --test-name-pattern "execute catalog reaches"` / packages/opencode | RED：最终目录缺少Read短句；只在内存副本加入验收断言 |
| 上一命令加`CANDIDATE=1` / packages/opencode | 在内存中恢复基线通用Execute描述并仅改Read目录，1 pass/50断言，覆盖普通与OAuth最终请求及开关；普通Read/Execute description保持原样 |

当前主机无OpenAI OAuth access/refresh、V1 auth.json和Codex auth.json，V2 credential表0条，因此官方OAuth真实调用不可验证；不请求用户再次授权，不刷新/写入凭据。三个现有Anthropic网关分别客户端准入500、无可用账号503、鉴权401，格式接收未验证。远端OOM机器不可达。以上是环境限制，不把网关成功冒充官方OAuth或远端验收；对应协议离线请求编码验证已执行。

当前计量资料（已用Tavily检索并读取正文/原始配置）：

- OpenAI：https://developers.openai.com/api/docs/guides/images-vision 。gpt-6-astra默认auto等同original，32像素块乘1.2；high的2500块预算不冒充默认行为。旧GPT型号与不同detail确有差异，本地模型族估算不是所有型号的精确账单。
- Moonshot：https://platform.moonshot.cn/docs/guide/use-kimi-vision-model.md 及 https://platform.moonshot.cn/docs/api/estimate 。托管API说明动态分辨率计数并提供计数接口；官方开源配置 https://huggingface.co/moonshotai/Kimi-K3/raw/main/preprocessor_config.json 已返回200，patch14、merge2、65536原始块、单边512块。实现参考 https://raw.githubusercontent.com/vllm-project/vllm/main/vllm/models/kimi_k3/common/mm_preprocess.py 。本地等效面积约束不复制整个processor，不将其当托管发票。
- DeepSeek：https://api-docs.deepseek.com/guides/vision 及 https://api-docs.deepseek.com/quick_start/token_usage/ 。官方计算器脚本 https://api-docs.deepseek.com/assets/js/1e0da2c4.775b897b.js 的V4.1参数为patch14/downsample3/minPixels295936/maxTokens1024；本地保留分块、行分隔和上限，超限区采用上限估计，未照搬其迭代resize器。

有限计划阶段验证：

| 命令/证据 | 目录 | 结果及范围 |
| --- | --- | --- |
| `bun /tmp/opencode/image-family-check.ts` | packages/core | 640x480、1024x1024、1920x640各4种编码、3模型族，共36个参考/编码等价断言通过；gpt分别360/1229/1440，kimi414/1369/1587，deepseek206/652/754；原不透明payload的2/1600保持 |
| `bun /tmp/opencode/image-r7-proposal.ts` | packages/core | 隔离全量生产文本：10文件、180行；逐文件新增平均长度均<=1.1倍；复用真实script/guard/shape.ts，与固定基线比较无新形状超额。最终仍以Git实际diff及完整guard为准 |
| `bun test --preload /tmp/opencode/image-r7-preload.ts --timeout 30000 test/image/image.test.ts` | packages/opencode | 9 pass，56断言；实际Image服务通过WebP、Alpha、预算及既有合同 |
| `bun test --preload /tmp/opencode/image-r7-preload.ts --timeout 30000 test/session/prompt.test.ts --test-name-pattern "preflight estimates image attachments as media tokens"` | packages/opencode | 1 pass，5断言。首次候选未知族得到417，修复通用尺寸分支后原1600期望通过；没有修改测试 |
| `bun test --preload /tmp/opencode/image-r7-preload.ts --timeout 30000 test/token/estimate.test.ts --test-name-pattern "adapts one same-model confirmation"` | packages/opencode | 1 pass，9断言；family元信息没有破坏原历史适配/同族选择合同 |
| `REPLAY_OUTPUT=/tmp/opencode/image-r7-replay.json bun --preload /tmp/opencode/image-r7-preload.ts /tmp/opencode/image-history-candidates.ts baseline` | packages/core | 只重放原观测，不运行其它候选策略；15个全量/含图分组的n、MSE、相对RMSE、MAPE与固定基线记录逐项严格相等 |
| 原生Uint8Array.toBase64及DisposableStack独立检查 | packages/opencode | 非零视图偏移输出AgM=与Buffer相同；generator中显式dispose后退出作用域，释放只执行一次 |
| Bun匹配器最小复现 | packages/core | 普通对象的data在toMatchObject(stringMatching)前为string，之后被替换为StringMatching对象；解释新增V2断言失败，不涉及生产媒体丢失 |

历史范围：唯一实际opencode.db以BEGIN/ROLLBACK只读快照提取，含57,336条message、93,128个选中part和2638个cold pack；恢复冷存储后47,752个正usage step，9704个含图step全部匹配，未匹配/歧义/旧图片预算不一致均为0。1336个唯一媒体中1329个图片，metadata错误0；V2历史表为空。已完成的同尺寸编码长度为488,253,204->198,581,292 base64字节，不重复转码。

含图分组的原观测拟合基线与本版结果相同：gpt-6-astra为9035点、MSE319989512、相对RMSE4.738%、MAPE1.183%；kimi-k3为655点、108098、0.068%、0.031%；deepseek-v4.1-flash为9点、156975484、4.756%、1.654%；gpt-6.1-sol为5点、2315197775、17.899%、8.330%。gpt-6-astra全量40083点的MSE807938422、相对RMSE11.379%、MAPE2.845%也保持。

原观测重放证明未修改的拟合路径保持原结果。完整历史HTTP wire未保存，已匹配的实际图片尺寸、请求字符测量和usage支持有限前向对照；此前统一patch/编码除数/残差拟合不作为通过证据，不保留其参数或继续网格搜索。

新增必要对照：`REPLAY_OUTPUT=/tmp/opencode/image-r7-counterfactual.json bun --preload /tmp/opencode/image-r7-preload.ts /tmp/opencode/image-history-candidates.ts model-family`（packages/core），仅比较基线和本版公式，使用已核验图片尺寸及实际usage，不重新编码、不写数据库。含图组MSE：gpt-6-astra 319989512->316113340（-1.211%），kimi-k3 108098->121547（+12.442%，相对RMSE0.068%->0.080%），deepseek-v4.1-flash 156975484->166220627（+5.890%，相对RMSE4.756%->4.894%），gpt-6.1-sol 2315197775->2281587085（-1.452%）。全量同模型MSE变化分别为-0.29164%、+0.73611%、+1.00808%、-0.01745%；其它组不变。第1节记录用户接受这两个总量差异、保持文本校准的明确决定。

误差定位：DeepSeek的首个未校准图片请求`msg_190b9e17b001oxnHHwfrUxn6aj`，实际263427，文本897389字符，原默认密度4；两图预算1504->412，总预测225851->224759，低估37576->38668。该点贡献83258448的SSE增量，全组增量83206287；已校准34点MSE降低0.721%。Kimi首次引图的`msg_09c6e64050019rDxcQxzRRBN1h`和`msg_0990bd613001uEc4fpx7V1yCxE`，原文本预测已经偏高，正确图片预算1787->3174及895->1587消除了旧低估的偶然抵消。没有据此调整文本prior、学习器或加补偿系数。

独立只读研究`ses_dbd096096ffeiRwN25tgzFoJoy`确认数字回放省略了部分生产history选择：无正usage助手对first的影响、热carrier/最新有效finish优先、100K legacy恢复预算、hidden step和canonical fallback。以上aggregate属于有限前向对照，不是完整wire重演。用实际选择规则复核上述三个关键点，DeepSeek默认4和Kimi的3.5153112029889506、3.6337804147810364保持；两处Kimi实际只恢复1个legacy点，简化harness取20点，得到相同ratio。既有DB选择器不在本轮修改范围，用户已选择记录差异，不继续扩建重放器。

真实接口确认（packages/opencode，`PROBE_SIZE=1920x640`或`640x480`运行`bun /tmp/opencode/webp-provider-probe.ts smark <model>`，相同文字另加`PROBE_TEXT_ONLY=1`）：Kimi图片input总1697，纯文字101，增量1596，对应1587视觉块及9的额外输入差额；DeepSeek图片251，纯文字45，增量206，与官方公式一致。两张合成WebP分别5176和2866字节，HTTP200，正确识别红方块/蓝圆形，上传字节一致，zstd及session-affinity保留，配置文件未改。探针首次未请求usage得到空值，补上stream_options.include_usage后取得上述结果；无需再调用。Kimi包装差额不加成图片公式中的魔数。

实施验收：packages/opencode 运行 `bun test --timeout 30000 test/image/image.test.ts test/tool/read.test.ts test/provider/header-timeout.test.ts test/session/llm.test.ts test/session/tools.test.ts test/session/execute.test.ts test/tool/code-mode-integration.test.ts test/session/prompt.test.ts test/session/compaction.test.ts test/image/attachment-migration.test.ts test/util/attachment-token.test.ts test/token/estimate.test.ts` 和 `bun typecheck`；packages/core 运行 `bun test --timeout 30000 test/tool-read.test.ts test/util-token.test.ts test/session-runner.test.ts` 和 `bun typecheck`；packages/tui 运行 `bun test test/util/token-estimate.test.ts` 和 `bun typecheck`。最终只复核受变化影响的32图校验、BMP及一次真实LLM内存/载荷反馈；V2完整性由SessionRunner回归覆盖，其它未变成本路径复用已完成证据。格式检查限定本任务修改，运行git diff --check；新断言须先在固定基线的对应路径看到RED。

内存/完整性反馈命令（packages/opencode）：`bun /tmp/opencode/image-ingress-memory.ts sharp 32 8 2000`、`bun /tmp/opencode/image-ingress-memory.ts legacy-bmp 3 1 1000`、`TIMERS=1 ABORT=0 bun test /tmp/opencode/provider-residency.test.ts`、`MODE=openai NO_GC=1 IMAGES=24 ROUNDS=12 bun test --timeout 120000 /tmp/opencode/llm-image-residency.test.ts`、`bun /tmp/opencode/image-jpeg-validation.ts`、`bun /tmp/opencode/image-validation-fuzz.ts`、`bun /tmp/opencode/execute-image-residency.ts retained`及`local`。临时脚本调用内部adapter的地方随批准签名同步，原图、计数、并发和阈值保持；不得把采样未达到峰值当绝对上限。32图校验另以autoResize=false透传对照区分新增编码成本，100张编码/载荷实验独立报告。

## 19. Diff Budget

硬上限：生产10文件/180行，测试14文件/240行，新test<=4，每个修改文件新增行平均长度<=基线1.1倍（含空行）。隔离生产草稿已达到10文件/180行并通过行长和形状检查；实施后用真实Git diff重新核算，不将草稿计数当最终放行。移除固定值专属测试及4个相应文件diff后，现有测试变动约188行，剩余52行用于可变预算断言、V2断言顺序及必要换行；最终预计9个测试文件，不能为达到预算削弱原断言。只有方案文档新增，无新依赖、配置、Schema、迁移或生成文件。

## 20. Real Risks and Open Decisions

- WebP95 仍是有损 RGB。实测 640x480 彩色小字有边缘变化；Alpha 数组保持一致，不保证模型 OCR 正确率不变。
- WebP95 未必小于既有 JPEG85；桌面图当前 Read 约 244 KiB base64，新候选约 305 KiB。固定质量的取舍应明确，不能承诺所有旧压缩结果都会更小。
- 模型族公式是本地估算，当前常用默认路径有资料和参考值；旧GPT型号/detail、Kimi托管预处理及DeepSeek超预算区可能与简化规则有差异。真实usage继续权威。原观测拟合不变不等同于新请求整体误差保证，既有文本密度仍可能吸收媒体估计误差；不据此扩建学习器或历史迁移。
- V1先规整后落库，收益进入保存附件。V2选择保留既有逐轮串行规整，接受12图约4.3秒的隔离编码成本；原始admission保留，不缩小原始入库、不增加缓存。这是明确的本轮取舍。
- Read的program.value仍交付原文件；直接SDK入口删除无用program，仅Read目录短句提示临时图片局部化。显式保存的原图仍保留，提示不能强制改变模型生成脚本。
- 两个候选串行，95约69-1040ms/张，无损约95-2372ms/张；照片上无损会输且增加CPU。保持按字节择小；复用已完成的1329图编码和原内存对照，只对变动的原生base64/资源释放/下载边界做必要最终检查，不反复跑大批实验。

### Open Decisions Requiring the User

无待用户重复授权的操作。双WebP、可变尺寸预算、原七项内存修复、无额外拟合改造及明确排除的重复解码均已披露；必须取得本版全范围审计批准，再由主代理实施、审计并提交。官方OAuth/远端的既有环境限制保留。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 更多型号/detail的精确计量及托管tokenizer差异 | 官方规则确有版本/服务差异，原观测没有完整wire参数 | 基线仅长度粗估且最高1600；当前只实现已述模型族本地预算，不改usage或学习器 | 本版资料核对 |
| 两代header/adapter共享解码Buffer | header与adapter确实各解码一次；用户允许明确排除 | 本版保持原内部签名和该成本，不新增fallback；七项原内存修复不受影响 | R7范围收敛 |
| V2规整结果复用 | 12图实际投影重复编码成本 | 每轮规整原始历史，原始admission不可改写 | 用户补充 |
| 历史图片迁移、BMP新编码接口 | 持久化/Photon既有合同 | 保留原历史和BMP格式 | 方案准备 |

原七项内存工作均在本次范围；额外的重复base64解码明确列于上表。

### Rejected Speculation

实际配置无llama.cpp入口；上游所查版本WebP取决于视频解码器及MTMD_VIDEO构建，不能凭OpenAI兼容名称推断。当前已验证网关支持WebP，因此不新增未经证实的格式兼容层。官方OAuth无本机凭据并已记录，不把缺凭据当生产代码问题。

## 21. Audit Contract

独立审计须覆盖完整用户需求、基线行为、原图比较、尺寸搜索、禁用/多帧合同、两代消费者及预算结论。不得以候选编码测试通过代替完整服务实现验证。
审计还须核对当前准确度口径、模型族与通用分支、原历史数据未被改写、全部硬预算和公开消费链；不得把15组原观测拟合一致扩大解释为未测量的新请求整体误差结论。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Reason | Scope changes |
| --- | --- | --- | --- |
| R2 | 1-20,22 | 用户明确要求保留此前全部内存工作并完整披露修改 | 纳入校验缓冲、冗余下载/程序载荷、临时作用域、BMP按需编码、Read复制与EOF释放；补全Core消费者测试，保持token与阈值不变 |
| R3 | 1-20,22 | 用户补充编码计量耦合、无损候选、V2成本与重复解码，并授权审计后实施提交 | 新增固定每图1200、尾部共享计量、无损候选、内部Buffer参数；新增4生产/6测试文件。V2接受测得的逐轮成本；保持其余全部内存工作。所有实施编辑由主代理完成 |
| R4 | 6-16,18,22 | B-01：确认WebP单边16383原生上限及公开大尺寸配置；N-01：整理切片编号 | 保留codec域外基线PNG/JPEG编码与合规原图透传，无新文件、配置或恢复路径。增加隔离边界对照，保持完整其他范围 |
| R5 | 1-3,4,7,9-10,13-16,18-20,22-23 | 用户要求克制Prompt，仅在Read的Code Mode签名description加一句，并复核文件必要性 | 通用CodeMode与示例测试恢复基线；短句移至已修改的SessionTools目录；既有session/execute测试增3行。全部图片、计量和内存修复保留，最终生产文件11降10 |
| R6 | 1-2及元数据 | 用户否决固定1200，要求历史拟合不退化及严格文件/行数/行长/新test预算 | 撤销旧批准，停留调查，未送审；已完成只读快照/匹配和候选比较，旧固定方案不再授权 |
| R7 | 1-20,22-23 | 用户要求高效收敛，准确度只相对旧版不退化；改用当前模型资料并复用原拟合路径 | INV-14改为可变尺寸预算，新增INV-17/18；INV-15重复解码明确移出本轮并恢复2个Core文件，新增2个已有计量owner的family传递；保留七项内存与双WebP；撤销固定值测试，新增test限4。生产隔离稿10文件/180行，无Prompt文件改动 |
| R8 | 1,7,13,18,22 | 用户经真实接口验证后明确接受已量化总量MSE差异，要求先简化 | 保持R7完整生产设计与硬预算、文本校准不动；更新INV-17及验收口径，记录真实usage和有限重放范围；只复核受改动影响的成本路径。待第4轮完整方案审计 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01 | N-01；精确视觉计量与V2复用为Follow-up | BLOCK | ses_dbeacedbffferkhk18NJ0DSwTM |
| 2 | R4 | yes | No blocking findings | B-01与N-01已解决；原Follow-up保留 | APPROVE | ses_dbeacedbffferkhk18NJ0DSwTM |
| 3 | R5 | yes | No blocking findings | N-02：最终命令补入既定目录测试；原Follow-up保留 | APPROVE | ses_dbe71e8d6ffetI8rDCqmLzXomw |
| 4 | R8 | yes | No blocking findings | 无新增；原Follow-up保留 | APPROVE | ses_dbb931b94ffeNCnfYWCDXzkreq |

当前实施授权来自第4轮R8完整方案批准，R3-R5裁决仅保留历史。N-02命令补齐继续保留。

### Round 1 Verbatim Verdict

## Blocking findings

### B-01 WebP 的尺寸上限会让原本合规的图片变成解码失败

- **Violated invariant:** INV-03、INV-06，以及方案保留现有尺寸配置、保证模型图片完整交付的合同。
- **Evidence class:** reachable
- **Producer and execution path:** 用户可配置 `max_width: 20000`，再上传或 Read 一张有效、字节预算内的 `16384×1` PNG。两代 Image 服务接受该配置并传入 Sharp。R3 要求先生成同尺寸 WebP 候选，再与原图比较；Sharp 在生成候选时就会拒绝该尺寸，因此原图比较和后续缩放均无法执行。
- **Source evidence:**
  - 配置宽高只要求正整数，没有 16383 上限：`packages/core/src/v1/config/attachment.ts:10`、`packages/core/src/config/attachments.ts:8`、`packages/schema/src/schema.ts:3`。
  - 两代 Image 将配置尺寸直接交给 adapter：`packages/opencode/src/image/image.ts:122`、`packages/core/src/image.ts:84`。
  - 已安装 Sharp 在 WebP 输出前检查尺寸：`node_modules/sharp/src/pipeline.cc:945`；任一边超过 **16383** 就抛错：`node_modules/sharp/src/common.cc:761`。
  - V1 Read 将图片错误转成附件省略：`packages/opencode/src/tool/read.ts:517`；直接上传会持久化省略文本：`packages/opencode/src/session/prompt.ts:1485`；V2 也会省略该图片：`packages/core/src/session/runner/images.ts:14`。
- **Canonical-plan evidence:** 第 10 节第 3–7 步要求其他静态图先生成 WebP、原尺寸比较、编码失败传播 `DecodeError`，见 `docs/plans/image-webp95-selection.md:231–235`；第 10 节同时承诺显式尺寸配置继续生效，见 `:254–259`。
- **Responsibility owner:** `CoreImageSharp.normalize` 的候选适用域与尺寸搜索。
- **Concrete behavioral consequence:** 一张符合用户配置、此前可正常发送的有效图片，会被报告为无法解码并从模型输入中移除。默认 2000 尺寸不触发此问题，但公开配置使该路径可达。
- **Pre-R1 baseline behavior on the same path:** `sharp.ts:48–54` 完整校验后直接返回合规 PNG/JPEG，不调用 WebP 编码器，因此该输入正常交付。
- **Round basis (later rounds):** 首轮全范围审计，不适用。
- **Minimal correction direction:** 在 Sharp 的候选选择和现有尺寸搜索中明确 WebP 的可编码尺寸域，保留配置内合法原图的成功路径，避免先执行必然失败的编码再处理结果。

## Non-blocking findings

- **N-01：TDD 切片编号重复。** `docs/plans/image-webp95-selection.md:357–368` 中顺序出现两组 2、3。可直接整理编号；当前行为描述仍可执行。

## Follow-up

- **模型相关的精确视觉 token 估算。** 固定 1200 能消除编码长度引起的漂移；真实视觉成本与该值的差额仍会进入现有文本校准。基线同样缺少尺寸、模型信息，方案已披露这一范围，见 `packages/core/src/util/token.ts:78–86`、计划 `:425`。本轮不要求扩建模型规则表或修改学习算法。
- **V2 规整结果复用。** 原始 admission、逐轮投影和 exact-retry 的责任边界保持清楚。R3 已选择接受重复编码成本；缓存或持久化规整结果继续作为后续工作。

## Rejected speculation

- 未将所有 OpenAI-compatible 服务都视为需要新增格式兼容层；当前审计没有建立具体不支持 WebP 的已配置消费者。
- 未要求修改 Execute 环境容量、自动清空显式保存的变量、增加强制 GC 或 worker。
- 官方 OAuth 与远端 OOM 环境的验证限制已在计划中单独披露，不据此要求新增生产防御逻辑。

## Requirement and traceability coverage

本轮按固定基线 `e20ef2493f102211363e7dc42c3410dea1ec12df` 检查了 R3 全部计划变更区域及直接消费者。

| 范围 | 审计结果 |
|---|---|
| 未超限 PNG/JPEG 主动压缩、WebP95／无损择小、原图比较 | 主路径和实验样本匹配；可编码尺寸域存在 B-01 |
| 字节预算、尺寸搜索、Alpha、已有 WebP、多帧及禁用行为 | 保留策略明确；B-01 影响显式大尺寸配置 |
| 固定图片预算、请求估算、文本校准、compaction 尾部、TUI | 已追到共享 `AttachmentToken`／`Token` 及尾部消费者，改动位置合理 |
| 七项内存工作及新增 Buffer 复用 | 均有明确 owner；直接 SDK 与嵌套程序的原图合同分开保留 |
| V1 持久化／回放、V2 两轮投影／原始 admission | 生产链和计划测试对应，未要求改写历史数据 |
| 完整披露、文件白名单、主代理实施、验证后提交 | 已纳入 canonical plan；当前仍处于禁止实施状态 |

已检查相关源码、现有测试、隔离实验脚本和落盘的 WebP 对照结果。计划中的主要红测能检出固定基线的缺失能力；本轮未重跑 Bun 实验或发送 Provider 请求。B-01 依据当前配置合同、生产调用链及已安装 Sharp 的明确尺寸检查确立。

## Primary-path and fallback verdict

除 B-01 的候选适用域遗漏外，设计保持了清楚的单一责任路径：

- 格式与预算选择集中在 Sharp；
- 两个 WebP 候选按大小选择，编码错误继续传播；
- BMP 保留既有独立格式分流；
- 图片计量集中在共享估算模块；
- 内联下载优化准入外继续使用原 SDK 下载规则；
- `program` 剥离位于直接 SDK 交付入口；
- deadline 的监听清理由注册者负责。

计划未新增运行时依赖、公开配置或跨业务层依赖。实现级代码质量与机械检查留待实际 diff 审计。

## Release verdict

**BLOCK — R3。**

阻塞项为 **B-01**。修订 Sharp 候选适用域及相应验证说明后，需要对新 revision 再做全范围方案审计；当前 R3 不予实施放行。

### Round 2 Verbatim Verdict

## Blocking findings

No blocking findings.

**B-01 已解决。** R4 在编码前按 WebP 的 16383 尺寸上限选择路径：

- 配置及字节预算内、超出 WebP 尺寸域的受支持原图，完整校验后透传。
- 域外仍需转码的图片复用基线 PNG/JPEG 算法。
- 每级尺寸重新判断适用编码域；编码错误继续传播。

这与 Sharp 的真实限制及现有配置合同一致，避免了 R3 中“有效图片因 WebP 编码失败而被省略”的回归。依据：计划 `docs/plans/image-webp95-selection.md:230–236`；`node_modules/sharp/src/common.cc:753–764`；`packages/core/src/image/sharp.ts:48–95`。

## Non-blocking findings

**N-01 已解决。** TDD 切片已连续编号为 1–12，见 `docs/plans/image-webp95-selection.md:359–372`。

本轮无新增非阻塞发现。

## Follow-up

继续保留上一轮的两项分类：

- **精确视觉 token 计量：** 固定 1200 消除编码长度引起的漂移；模型、尺寸相关误差和现有文本校准策略留待后续任务。
- **V2 规整结果复用：** 本轮接受已披露的逐轮串行编码成本，保留原始 admission 与 exact-retry 合同。

两项均不扩成本次实施要求。

## Rejected speculation

- 不因 OpenAI-compatible 名称而新增未经具体消费者证明的格式兼容层。
- 不增加 Execute 自动清空、环境容量调整、强制 GC 或 worker。
- 官方 OAuth 和远端 OOM 环境的验证限制继续明确记录，不据此新增生产恢复路径。

## Requirement and traceability coverage

本轮为**第二轮全范围方案审计**，覆盖原始需求、R4 全文、全部计划变更及其直接消费者。源码沿用上一轮直接读取的内容，并通过只读 git 检查确认任务相关生产代码、测试尚无变更。

| 范围 | 结论 |
|---|---|
| 未超限 PNG/JPEG 压缩、双 WebP 候选、原图比较 | 行为及验证映射完整 |
| 尺寸与字节预算、Alpha、多帧、禁用配置、大尺寸输入 | R4 补齐编码适用域，保留既有可达成功行为 |
| 固定图片预算、请求校准、compaction 尾部、TUI | 继续复用共享计量 owner |
| 七项内存工作与新增 Buffer 复用 | 范围完整，直接模型交付与嵌套程序原字节合同保持 |
| V1 持久化／回放、V2 投影／exact-retry | 测试与实际消费者对应 |
| 完整披露、主代理实施、验证后提交 | 保持原始终态与编辑责任约束 |

**Revision Delta 已核对：** R4 增加尺寸域判定及域外基线行为保留，补充路径清单、追踪关系和隔离边界验证，并修正切片编号；文件白名单、依赖、配置和其他工作范围保持不变。这些变化直接处理 B-01 的行为回归。

已读取新增的 `/tmp/opencode/webp-dimension-domain.ts`，核对其边界设置与实际 adapter 调用。本轮未独立重跑 Bun 实验或发送 Provider 请求；实施阶段仍须完成计划第 18 节的红绿、包级检查及内存／完整性验收。

## Primary-path and fallback verdict

**通过。**

图片选择仍集中在 Sharp。WebP 域内双候选、域外既有 PNG/JPEG、合规原图透传和 BMP 分流都有明确输入条件；路径选择发生在编码前，未增加失败后换编码器的恢复逻辑。

其他责任继续保持单一入口：共享附件计量、SDK 下载边界、直接工具结果投影、Execute 示例作用域，以及 deadline 自有监听清理。新增诊断分支与失败恢复路径均为 0。

## Code quality verdict

方案层面通过：未新增运行时依赖、公开配置、公开服务接口或跨业务层依赖；内部 Buffer 参数由现有解码 owner 提供。

实际代码风格、类型、错误处理、测试敏感性及机械检查结果，须在实现审计中按最终 diff 验收。

## Release verdict

**APPROVE — R4，full-scope。**

批准仅适用于当前 `docs/plans/image-webp95-selection.md` 的 **R4**。主代理可原样记录本轮裁决并办理批准状态转换，再由主代理实施。最终完成与提交仍须经过计划规定的验证及独立全范围实现审计。

### Round 3 Verbatim Verdict

## Blocking findings

No blocking findings.

此前 **B-01 保持已解决**：R5 保留 WebP 单边 16383 的编码域判断，域外合法原图透传、需转码图片沿基线 PNG/JPEG 路径处理。该分流与 Sharp 的实际限制一致，见 `node_modules/sharp/src/common.cc:753`、计划 `docs/plans/image-webp95-selection.md:241`。

## Non-blocking findings

**N-02：最终回归命令应补入 R5 修改的目录交付测试。**

计划 `docs/plans/image-webp95-selection.md:430` 的实施验收命令遗漏了 `test/session/execute.test.ts`。该文件已列入白名单，计划 `:425–426` 也给出了隔离红绿检查，行为覆盖仍然完整。实施阶段应将它纳入最终回归，运行落盘后的断言。

对应测试确实经过真实 registry 和最终请求准备，并覆盖普通请求、OAuth instructions 及 Execute 开关，见 `packages/opencode/test/session/execute.test.ts:527`。

## Follow-up

维持此前两项分类，不扩成本次实施要求：

- **模型相关的精确视觉计量。** 固定每图 1200 能消除编码长度引起的预算漂移；真实视觉用量与估算的差额仍进入既有文本校准。基线同样缺少模型和尺寸信息，见 `packages/core/src/util/token.ts:78`。
- **V2 规整结果复用。** 当前方案明确接受逐轮串行编码成本，保留原始 admission 和 exact-retry。两个实际调用点仍复用同一 Image 服务，见 `packages/core/src/session/runner/llm.ts:392`、`:843`。

## Rejected speculation

- 不按 OpenAI-compatible 名称推导新的格式兼容层；兼容处理继续以具体消费者为依据。
- 不要求调整 Execute 环境容量、自动删除显式保存的变量、增加强制 GC 或 worker。
- 官方 OAuth、失败网关及远端 OOM 环境的验证限制已单独记录，继续保留这些未验证范围，不据此新增恢复路径。

## Requirement and traceability coverage

本轮为**第三轮全范围方案审计**，固定基线为 `e20ef2493f102211363e7dc42c3410dea1ec12df`。审查覆盖 R5 全文、原始需求、全部计划修改区域、当前相关 diff，以及直接生产者和消费者。

| 范围 | 独立核查结果 |
|---|---|
| 未超限 PNG/JPEG 主动压缩、WebP95／无损择小、原图比较 | 基线在预算内直接返回原图；设计修复 Sharp owner 的首次分歧。双候选、原图比较和尺寸搜索映射完整。 |
| 尺寸、字节预算、Alpha、已有 WebP、多帧及禁用配置 | 输入域、成功分支与错误传播明确；大尺寸配置保留既有成功路径。 |
| 七项内存工作及 Buffer 复用 | 完整保留校验输出、Read 复制、BMP 按需编码、SDK 下载、直接结果 `program`、临时变量提示和 deadline 释放；每项均有对应 owner。 |
| 图片计量、校准、窗口、compaction 尾部和 TUI | 共享 `AttachmentToken` 承担图片预算；尾部复用 `Token.estimateRequest`；Read 的物理字节预算保持独立。 |
| V1 持久化与回放 | 上传在保存前规整，工具附件在结算时规整；既有消费者可接收新的 MIME 与载荷。见 `packages/opencode/src/session/prompt.ts:1477`、`packages/opencode/src/session/processor.ts:404`。 |
| V2 两轮投影与原始输入 | 规整仅替换请求投影，原始输入及精确重试保持。见 `packages/core/src/session/runner/images.ts:14`、`packages/core/test/session-runner.test.ts:3417`。 |
| Prompt 克制与完整披露 | R5 将提示限于 Read 的 Code Mode 目录首行，通用 Execute 和普通 Read 描述恢复／保持基线；最终计划为 10 个生产文件、14 个测试文件，无新增生产或测试文件。 |

**R5 Revision Delta 已核查：**

- 短句放入 `SessionTools` 的 catalog description，直接 SDK 工具仍使用原 `item.description`，两个出口确实独立，见 `packages/opencode/src/session/tools.ts:623`、`:650`。
- 目录和简略搜索共享首行 120 字符摘要；计划短句能完整进入该摘要，原说明继续用于详情，见 `packages/codemode/src/tool-runtime.ts:532`。
- Execute 宿主独立收集附件，局部变量提示不会改变附件交付或显式环境复用，见 `packages/opencode/src/tool/code-mode.ts:281`。
- 撤回通用批量图片示例及其专属测试，减少了提示范围和修改文件；其余图片、计量和内存设计保持完整。

新增主要行为断言能检出固定基线的缺失能力。纯成本优化继续以实际调用链和内存实验验收。已直接检查实验脚本及落盘的 WebP 对照结果；本轮未重跑 Bun 检查或发送 Provider 请求。

## Primary-path and fallback verdict

**通过。**

成功路径均有明确适用条件：

- Sharp 内统一完成候选选择、原图比较和尺寸搜索；
- WebP 域外路径及 BMP 分流保留既有格式能力；
- 透传限于接口明确支持的输入域；
- 内联下载优化准入外沿原 SDK 下载合同；
- 直接 SDK 与嵌套程序结果在各自交付入口分流；
- deadline 注册者负责解除自己的监听。

编码错误继续传播；新增失败恢复路径和诊断分支均为零。

## Code quality verdict

**方案层面通过。** 设计复用现有模块和接口，新增 Buffer 参数限于内部 adapter，未扩展配置、运行时依赖、数据库或跨业务层责任。

最终代码质量和机械检查仍由实现审计验收。计划 `docs/plans/image-webp95-selection.md:636` 已保留当前 V2 测试失败、V1 持久化／回放测试、完整回归及内存对照等未完成项。

## Release verdict

**APPROVE — R5，full-scope。**

批准仅适用于本次读取的 `docs/plans/image-webp95-selection.md` **R5**。主代理可记录本裁决并办理批准状态转换，再完成实施、验证及独立全范围实现审计。

当前工作树尚未完成 R5 收敛，本次裁决仅放行方案；`verified-implementation-and-commit` 终态继续保持。

### Plan Audit Round 4 (R8)

Auditor task: `ses_dbb931b94ffeNCnfYWCDXzkreq`。以下裁决原样记录：

## Blocking findings

No blocking findings.

此前 **B-01 保持已解决**：R8 在编码前区分 WebP 的尺寸适用域，域外合法原图透传，仍需转码时保留基线 PNG/JPEG 路径。该设计与 Sharp 的 16383 单边限制一致。依据：`docs/plans/image-webp95-selection.md:285`、`node_modules/sharp/src/common.cc:753`。

## Non-blocking findings

无新增非阻塞发现。

此前 **N-02 已解决**：最终回归命令已包含 `test/session/execute.test.ts`，见 `docs/plans/image-webp95-selection.md:510`。

## Follow-up

以下事项继续保留为后续工作：

- **header 与 adapter 共享解码 Buffer**：本版明确恢复基线接口，保留这项既有成本；原七项内存修复仍全部在范围内。见计划 `:146`、`:300`。
- **V2 规整结果复用**：接受已披露的逐轮编码成本，保留原始 admission 和 exact-retry；两个实际入口继续调用同一个图片服务。见 `packages/core/src/session/runner/llm.ts:392`、`:843`。
- **更多型号、detail 与托管预处理的精确计量**：本版实现已披露的尺寸／模型族估算，真实 usage 继续作为计费依据，见计划 `:302`、`:522`。

## Rejected speculation

- 不依据 OpenAI-compatible 名称推导新的格式兼容层。
- 不要求增加图片缓存、编码失败后的替代路径、强制 GC、worker 或 Execute 自动清空。
- 官方 OAuth、失败网关和远端 OOM 环境的验证限制已单独披露，不能据此增加生产恢复逻辑。

## Requirement and traceability coverage

本轮为**第四轮全范围方案审计**，固定基线为 `e20ef2493f102211363e7dc42c3410dea1ec12df`。审查覆盖 R8 全文、原始需求及更新、全部计划修改区域、当前相关 diff、直接生产者和消费者。

| 范围 | 独立核查结果 |
|---|---|
| 未超限 PNG/JPEG 主动压缩 | 首次分歧位于 Sharp 的预算内早退；双 WebP 候选、原图比较和尺寸搜索均在该 owner 内处理。 |
| 尺寸、字节、Alpha、多帧及禁用合同 | 现有预算与错误传播保持；已有 WebP、多帧透传及大尺寸配置有明确适用路径。 |
| 七项内存修改 | 校验输出、Read 复制、BMP 按需编码、SDK 冗余下载、直接结果 `program`、局部变量提示和 deadline 监听释放均有对应修改与验证。 |
| 图片计量与消费者 | 尺寸读取集中在 `AttachmentToken`；两代历史入口传递模型族；请求、窗口和 compaction 尾部复用共享估算。文本／推理学习器保持基线。 |
| V1 保存与回放 | 上传在保存前规整，工具附件在结算时规整，消费返回的 MIME 和载荷。见 `packages/opencode/src/session/prompt.ts:1477`、`packages/opencode/src/session/processor.ts:404`。 |
| V2 输入与重复投影 | 只替换请求投影，保留原始输入及精确重试。见 `packages/core/src/session/runner/images.ts:14`、`packages/core/test/session-runner.test.ts:3417`。 |
| Prompt 克制与预算 | 提示限于 Read 的 Code Mode 目录；通用 Execute 和普通 Read 描述保持基线。文件、增删行、行长和新增测试数量仍是最终硬门禁。 |
| 测试敏感性 | 保留的 WebP、监听释放和尾部计量测试能检出固定基线的问题；固定 1200 专属断言明确撤回。 |

**Revision Delta 已核查：**

- 相对上次获审的 R5，R6–R8 撤销固定 1200，增加尺寸／模型族计量与两代参数传递；排除额外 Buffer 复用，保留七项内存修复。
- R8 的验收变更有第 1 节完整用户选择作为依据：接受已量化的 Kimi **+0.736%**、DeepSeek **+1.008%** 总量 MSE 差异，保持文本校准不动。
- 已读取对应公式、历史对照脚本和结果，并核对官方资料。计划如实注明历史对照省略的生产选择细节，保留有限前向对照的范围，见计划 `:502–508`。
- 这次收敛减少了参数透传和测试变更，未新增补偿系数、学习分支、缓存或配置。

本轮以只读源码、git、实验脚本、落盘结果和官方资料完成核查；未独立重跑 Bun 检查或发送 Provider 请求。

## Primary-path and fallback verdict

**通过。**

各责任保持单一权威路径：

- Sharp 统一负责编码候选、原图比较及尺寸搜索；
- BMP 和 WebP 域外处理保留既有格式能力；
- 附件计量集中在共享 owner，尾部不再单独把 base64 当文本；
- SDK 内联优化只省去转换器未使用的下载缓冲；
- 直接 SDK 与嵌套程序结果在各自交付入口分流；
- deadline 注册者负责解除自己的监听。

编码错误继续传播；计划新增失败恢复路径和诊断分支均为零。

## Code quality verdict

**方案层面通过。** 新增尺寸解析、模型参数和私有编码 helper 均对应本次确认需求；没有新增运行时依赖、配置、数据库字段或跨业务层责任。

当前工作树仍含固定 1200、待撤回参数及待修正测试。实际代码质量、最终预算、完整回归、类型检查和 guard 结果须按收敛后的真实 diff 验收，见 `docs/plans/image-webp95-selection.md:797–807`。

## Release verdict

**APPROVE — R8，full-scope。**

批准仅适用于本次读取的 `docs/plans/image-webp95-selection.md` **R8**。主代理可原样记录裁决并办理批准状态转换，再按该 revision 实施。

`verified-implementation-and-commit` 终态保持：完成实际预算核算、规定验证及独立全范围实现审计后，才能提交并报告完成。

## 23. Implementation Evidence

主代理已完成R8实际实施。固定1200、专属新增测试、4个错误期望文件及额外第四Buffer参数全部撤回。通用CodeMode说明及示例专属测试无最终diff；Read短句限于SessionTools目录。两代family传递、尺寸预算、尾部共享计量、双WebP和七项内存修复均在实际路径。

实际Git预算（`bun /tmp/opencode/image-diff-budget.ts`，packages/core，固定基线）：生产10文件，+147/-33=180行；测试9文件，+199/-41=240行；所有文件新增行平均字符数<=基线1.1倍，含空行。新增test声明实数4，无删除既有test：Image两例、EOF一例、compaction一例。唯一新增文件为本文，无新生产/测试文件、依赖或配置。完整路径及逐文件数值见该脚本结果；生产路径同第15节，测试路径为core的session-runner/tool-read和opencode的image/image、provider/header-timeout、session/compaction、session/execute、session/llm、session/tools、tool/read。

当前版本的RED：`BASELINE_FILES=packages/core/src/util/attachment-token.ts,packages/core/src/util/token.ts,packages/opencode/src/token/estimate.ts bun test --preload /tmp/opencode/baseline-replay.ts --timeout 30000 test/image/image.test.ts --test-name-pattern 'compresses under-limit|preserves transparent'`（packages/opencode），两例按预期失败，100图预算基线PNG28600/WebP4600而目标46200，透明小图1而目标5。`BASELINE_FILES=packages/opencode/src/provider/provider.ts,packages/opencode/src/session/compaction.ts bun test --preload /tmp/opencode/baseline-replay.ts --timeout 30000 test/provider/header-timeout.test.ts test/session/compaction.test.ts --test-name-pattern 'releases deadline listeners at EOF|retains PNG and WebP image tails'`同目录，两例按预期失败，EOF残留1个监听器、PNG尾部被丢弃。WebP选择自身的基线RED及直接program分流RED沿用前述已完成证据。

GREEN及回归：第18节12文件opencode完整命令实际得到495 pass/2 skip/1 fail，唯一失败为原opaque媒体夹具4000字符只估5 tokens，已不超过其100预算；保持原断言，将该夹具及捕获期望一并改为120000字符（160 tokens），没有削弱超预算合同。随后完整重跑4个受最终测试调整影响的文件：`bun test --timeout 30000 test/image/image.test.ts test/session/compaction.test.ts test/session/tools.test.ts test/session/llm.test.ts`，129 pass/1 skip/0 fail；其余8文件由前述完整命令通过。原`prompt.test.ts`的大图预检1600保持原断言并通过。V2匹配器问题由先读取真实字段、primitive断言及实际图片解码修正，两个turn媒体一致，原始admission/exact-retry保护保持。

Core：`bun test --timeout 30000 test/tool-read.test.ts test/util-token.test.ts test/session-runner.test.ts`，136 pass/0 fail/1492断言；TUI：`bun test test/util/token-estimate.test.ts`，1 pass/0 fail/57断言。core、opencode、tui各自目录`bun typecheck`均退出0。首次opencode类型检查发现新增必选family推断影响既有toEqual类型约束，V1公开inputHistory返回类型显式保持原Token.InputSample[]，运行时family仍附加，既有测试未改；不新增公共接口。静态参数表用as const数组，机械module-state拒绝的可变Map已移除，模型公式不变。

`bun script/guard/check.ts --files <10个生产路径>`退出0，0错误/0提示。`bun script/guard/gate.ts stop --files <全部19个生产及测试路径>`退出0：19文件机械规则通过，选中43个TUI测试文件470 pass；guard按仓库策略将core/opencode全量交给push preflight，本次已执行上述明确相关回归，没有声称跑过这两个包全量。`git diff --check`退出0。未修改guard策略或无关worktree。

最终原始反馈复核（packages/opencode）：`AUTO_RESIZE=0 bun /tmp/opencode/image-ingress-memory.ts sharp 32 8 2000`，采样峰值157.63MiB，515ms，原图113252 base64字节、2000x2000、Alpha保持，hash8305685385674874395；固定基线相同32图校验436MiB。`bun /tmp/opencode/image-ingress-memory.ts legacy-bmp 3 1 1000`，356ms（历史基线1503ms），采样167.21MiB，输出51768字节，hash17653423781907300558保持。`MODE=openai NO_GC=1 IMAGES=24 ROUNDS=12 bun test --timeout 120000 /tmp/opencode/llm-image-residency.test.ts`，1 pass/3断言，逐轮无强制GC，采样最高929.69MiB（历史基线1088MiB），末尾收集347.94MiB，请求hash4804193542259302121不变。临时脚本同步回三参接口。其它未变反馈复用100次2MiB结束堆281->83MiB、1080损坏JPEG及328格式变异接受/拒绝差异0、V2双轮投影和真实网关WebP证据。以上降幅不相加，不宣称远端唯一因果。

实际路径分类保持第11节：域外PNG/JPEG/BMP为既有兼容，原图/WebP/多帧/禁用为合同内透传，模型族为单owner参数，opaque沿旧粗估，无新增catch-success、缓存、配置或失败恢复。文本/推理学习器未改。Follow-up与官方OAuth、失败网关、远端不可达限制保持第18/20节。独立实现审计最终批准，待按授权提交。

独立审计补充执行：规定的12个opencode回归文件分组合计496 pass/2 skip/0 fail；包含真实121秒等待的Execute旧测试在延长外层命令时限后80 pass/0 fail。Core136 pass、TUI计量1 pass、三包typecheck、19文件guard及TUI选测470 pass再次独立通过。基线/当前同32图校验采样514.8->159.0MiB，尺寸/Alpha/hash一致；24图12轮实际LLM采样869.8MiB，body hash保持。这是另一批独立进程采样，保留与主代理157.63/929.69MiB的结果，不混作同一次运行或相加。

## 24. Implementation Audit Record

Auditor task: `ses_dba0fed9effef6zhEWSTrYuTra`。初次源码审查未发现blocking code findings，要求独立核验执行证据；同task复核后批准。以下保留两次裁决原文。

### Implementation Round 1 Verbatim Verdict

## Blocking findings

No blocking findings.

源码审查未发现有证据支持的阻塞缺陷。机械验证仍待独立核验，因此本轮暂不放行。

## Non-blocking findings

无新增非阻塞代码发现。

计划第 23 节记录了测试、类型检查和 guard 结果；目前已直接核查源码、实际 diff 和落盘预算报告，尚未通过原始命令输出或独立执行确认这些通过记录。

## Follow-up

保留 R8 已披露的后续事项：

- header 与 adapter 重复解码 base64，本次保持基线接口。
- V2 每轮串行重新编码图片，保留原始 admission 与 exact-retry。
- 更多模型、detail 和托管预处理的精确计量，继续由后续工作处理。

依据：`docs/plans/image-webp95-selection.md:531–540`。

## Rejected speculation

- 不根据 OpenAI-compatible 名称要求新增格式兼容层。
- 不要求新增图片缓存、编码失败后的替代路径、强制 GC 或 Execute 自动清空。
- 用户已接受的 Kimi、DeepSeek 总量 MSE 差异按 R8 验收决定处理，不追加文本补偿算法。

## Requirement and traceability coverage

本轮覆盖批准的 **R8**、固定基线后的全部 **19 个生产及测试文件 diff**，以及直接受影响的生产者和消费者。

| 范围 | 核查结果 |
|---|---|
| WebP 双候选、原图比较、尺寸和字节预算 | 选择集中于 Sharp owner；原图较小、WebP 域外和禁用配置的成功路径明确。见 `packages/core/src/image/sharp.ts:46–127`。 |
| 透明度、坏图、多页及错误传播 | 编码参数和完整校验入口符合计划；编码错误继续进入既有 `DecodeError`。 |
| 七项内存修改 | 小输出校验、Read 原生 base64、BMP 惰性编码及释放、SDK 下载优化、直接结果剥离、目录提示、deadline 清理均已映射。 |
| 图片计量及消费者 | 尺寸解析集中于 `AttachmentToken`；两代历史入口传模型族；尾部复用共享估算。见 `packages/core/src/util/attachment-token.ts:234–281`、`packages/opencode/src/session/compaction.ts:255–264`。 |
| V1 保存与回放 | 上传和工具结算继续消费规整后的 MIME、载荷。见 `packages/opencode/src/session/prompt.ts:1477–1525`、`packages/opencode/src/session/processor.ts:404–425`。 |
| V2 原始输入与重复投影 | 只替换模型请求投影；新增断言检查两轮媒体一致及精确重试。见 `packages/core/test/session-runner.test.ts:3426–3448`。 |
| Prompt 克制 | 提示仅进入 Read 的 Code Mode 目录；直接工具使用原说明。见 `packages/opencode/src/session/tools.ts:637–658`。 |
| 硬预算 | 实际 git 数量为生产 **10 文件、180 行**，测试 **9 文件、240 行**；新增测试 **4 个**。落盘逐文件行长报告均通过，`git diff --check` 通过。 |

新增断言能区分固定基线中的图片计量、WebP 选择、尾部计量和 EOF 监听问题；现有断言调整对应已批准的格式或预算语义。

## Primary-path and fallback verdict

**通过源码审查。**

编码选择、尺寸搜索和原图比较保持一个权威路径；BMP、WebP 域外和合同内透传有明确适用域。SDK 内联优化沿用其公开下载接口，直接与嵌套工具结果在交付入口分流。未发现新增失败恢复成功路径或责任泄漏。

## Code quality verdict

**源码检查通过，执行验证待完成。**

实际修改与 R8 文件白名单和设计一致；新增 helper、分支及模型参数均有需求映射。规定的测试、三包类型检查和 guard 通过记录仍需独立核验。

## Release verdict

**BLOCK — verification pending，R8 实现审计。**

请授权执行计划第 18 节列明的包内测试、三包 `bun typecheck` 及相关 guard 检查，或提供对应原始命令输出。取得这部分证据后，可在同一审计任务中继续给出最终放行裁决。

### Implementation Recheck Verbatim Verdict

## Blocking findings

No blocking findings.

上一轮的验证待核验项已解除。本轮独立执行了相关测试、类型检查、guard、基线 RED 和内存反馈检查。

## Non-blocking findings

无新增非阻塞发现。

此前组合命令的外层超时已查明：Execute 回归包含真实等待 121 秒的既有测试。延长外层时限后，该文件 **80 pass、0 fail**；计划列明的 12 个 Opencode 回归文件均已分组通过。

## Follow-up

保留 R8 已明确排除或接受的事项：

- header 与 adapter 共享解码 Buffer。
- V2 规整结果复用，当前继续接受逐轮串行编码成本。
- 更多模型、detail 和托管预处理的精确计量。

这些事项继续按 `docs/plans/image-webp95-selection.md:531–540` 管理。

## Rejected speculation

- 不根据 OpenAI-compatible 名称要求新增格式兼容层。
- 不要求新增图片缓存、编码失败后的替代路径、强制 GC 或 Execute 自动清空。
- Kimi、DeepSeek 总量 MSE 差异按 R8 第 1 节记录的用户决定验收，文本校准保持原样。

## Requirement and traceability coverage

本轮继续覆盖 **R8 全范围**、固定基线后的全部 **19 个生产及测试文件 diff**，以及直接受影响的生产者和消费者。现场 diff 与上一轮审查内容一致。

| 范围 | 独立核查结果 |
|---|---|
| WebP 双候选、原图比较和尺寸搜索 | 修复集中于 Sharp owner；编码域、预算、原图保留和错误传播符合计划。见 `packages/core/src/image/sharp.ts:46–127`。 |
| 透明度、图片完整性和两代交付 | Image、Read、V1 保存与回放、V2 两轮媒体及 exact-retry 回归通过。 |
| 七项内存修改 | 各自位于产生或持有冗余数据的 owner；直接 SDK 与嵌套程序的交付合同保持分离。 |
| 尺寸／模型族计量 | 共享尺寸解析、两代 family 传递和尾部共享估算符合 R8；文本／推理学习器保持基线。见 `packages/core/src/util/attachment-token.ts:234–281`、`packages/opencode/src/session/compaction.ts:255–264`。 |
| Prompt 克制 | 短句仅进入 Read 的 Code Mode 目录，直接工具仍使用原说明。见 `packages/opencode/src/session/tools.ts:637–658`。 |
| 测试敏感性 | 四个新增测试均独立复现固定基线 RED；图片计量和 WebP 早退也分别隔离验证。 |
| 硬预算 | 生产 **10 文件、180 行**；测试 **9 文件、240 行**；新增测试 **4 个**；逐文件新增平均行长均通过 1.1 倍限制。 |

**独立执行结果：**

- Core 规定回归：**136 pass、0 fail**。
- Opencode 规定的 12 文件回归，分组执行合计：**496 pass、2 skip、0 fail**。
- TUI 图片计量回归：**1 pass、0 fail**。
- Core、Opencode、TUI 的 `bun typecheck`：均退出 **0**。
- 10 个生产文件 guard：**0 错误、0 提示**。
- 19 文件 stop gate：通过；选中的 43 个 TUI 测试文件 **470 pass**。Core／Opencode 全量仍按仓库策略交给 push preflight。
- `git diff --check`：通过。

原始反馈复核中，相同 32 图校验的采样峰值 RSS 从基线约 **514.8 MiB** 降至当前约 **159.0 MiB**，输出尺寸、Alpha 和 payload hash 一致。BMP 输出 hash 保持；24 图、12 轮实际 LLM 服务检查通过，请求 body hash 保持，采样最高 RSS 约 **869.8 MiB**。

## Primary-path and fallback verdict

**通过。**

Sharp 统一负责编码候选、原图比较和尺寸搜索；BMP、WebP 域外及合同内透传具有明确适用条件。附件计量保持单一 owner，尾部复用共享估算。SDK 下载优化、程序结果剥离和 deadline 清理均位于各自交付或生命周期边界。

新增失败恢复成功路径和诊断分支均为零。

## Code quality verdict

**通过。**

实际修改与批准的 R8 设计及文件白名单一致。新增 helper、分支和模型参数具有需求映射；规定回归、三包类型检查及机械 guard 均已独立通过。最终现场检查确认任务 diff 保持不变。

## Release verdict

**APPROVE — R8 implementation，full-scope。**

本裁决仅适用于当前审查的 `docs/plans/image-webp95-selection.md` **R8**，以及相对固定基线 `e20ef2493f102211363e7dc42c3410dea1ec12df` 的上述实际实现 diff。

主代理可原样记录本裁决、办理 `verified` 状态转换，并按用户授权提交本任务路径。官方 OAuth、失败网关及远端 OOM 环境的验证范围继续按计划披露。
