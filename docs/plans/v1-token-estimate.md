# Canonical Implementation Plan: TUI 会话输入计量与确认校准

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: 2026-12-27 本会话连续用户指令、/goal verified-implementation-and-commit
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-27

固定基线：56b17ec2645892225e3647aeb2274b7e53c4c87b。仅此文件授权本任务。

## 1. Verbatim Requirement

> 我切换到6.3 ASTR a之后，它直接给我显示成我的上下文量直接飙升到600 K，但实际上压缩完之后，它回传的结果显示，其实上传的东西也才只有两三百K。
>
> 不能不能直接使用这种混合呀，没有这种混合逻辑。
>
> 比如说他找不到当前的准确值，就是准确的他自己的模型。OK，那我就使用他的模型家族，使用6.1去估算不就OK了吗？
>
> 我指的可能说不止包括这种东西，可能还要去检查一下，比如说像是图片呐，什么PDF、TXT等等，这种估计是否也有一些历史的回退或者不对的一些东西。按照我的理解，生产路径就一条就OK了，不要再去什么引入各种什么fall back，独立混合怎么怎么样，让多个版本去交叠混合在一块，这个很差劲。当然必要的这种可能没有办法，确实没有办法估计的这种当然是可以的，但是我不认为说以简单的粗略地搞一个什么这种混合逻辑是一个非常友善的一个行为。
>
> 所以你看一下，那些生产逻辑，或者说我们TUI入口没有使用到的一些东西，你就不要去处理了。
>
> OK，那没有问题，那结合这些东西，按照我的理解呢，你当前应该去进行相应的调整以及最终进行Commit。然后按照我的理解，请你注意一些内容。我不认为说你应该对我们整体的逻辑大改。就是按照我的理解，你当前修改的生产代码的行数，大概率是不超过120行的。对，因为很多逻辑内容是不需要再去再去改啊改啊改，我们只需要去移除掉一些错误的一些这种Fallback，或者说一些错误的接线等逻辑。然后对测试代码再进行调整即可。测试代码也不用新增，就你最多新增的样例不超过两个。对，所以就是测试代码的修改，按理来讲，大概率它的修改的行数也不会超过160行。所以按照这套流程标准进行，然后同时要满足GUARD。
>
> 那与此同时呢，我当天去吃饭了，我希望你自己去友善，就是自己自行去完成相应的逻辑内容，不要去进行question。因为用户跟你的对话已经很清晰了，说明你到底要改什么，不需要去改什么，不需要去调整一些其他的逻辑内容。

“结合这些东西”的来源为前一轮 TUI 可达性清单（上下文定位；变更依据为上述用户原话和基线合同）：TUI→V1→共享 Core 上的混合回退、后台压缩取值、尾部统一 /4、Read 图片预算、PDF、TXT、TUI 家族和分类。使用用户在本轮给出的 /goal 全流程，审计只交 adversarial-auditor，方案至多六轮，实现至多三轮，同合同复用，记录原判，verified 后隔离提交。

实施复核期间用户关于 PDF 的追加原文（约束本轮返工规模，沿 §10 第 6 项原入口，只精简现有估算）：

> 不要给我算这么多，我已经说得很清楚了，按理来讲不应该去增加过多内容。什么被误算为页面，算又怎么了呀？你不要去管这些东西可以吗？这东西是重要的点吗？不要因为一个小的矛盾，小的毛病去改改改改改改改，你出现一个这个又怎么了？误算成页面又怎么了？算呗！你简化逻辑，按照我的理解，你要让我写，我就直接PDF全部转文本，转完文本直接测。你搞什么垃圾东西？不要搞很多的这种判断，你不可能把所有的PDF东西都给判断完的，那因为万一有的模型它又去读取读取页面，又读取读取图片，那你怎么去得写完呢？写不完。不要增加复杂度，用户已经说了不重要的东西去给我删掉，不要去考虑。
>
> 已经说得很清楚了PDF估算，你想估算得准，那你就最多10行代码就给它解决掉，你不要再去改很多很多垃圾的东西，我求你了。多的东西都给我移除掉，已经说得很清楚了，清理清理清理清理，不是新增新增新增新增，没人让你新增逻辑。
>
> 可是如果你要改动PDF相关内容，你的调整量最多不超过15行，没有说保留一个什么什么的估算函数。我指的意思是你改动尽量小小小小小ponytail，不要去给我加很多逻辑，用户不需要。

## 2. Explicit Non-Goals

排除 V2 SessionRunner/工具 uri 特有问题、Web App、仅旧测试使用的 sanitize、与本次无关的工具权限/WS/后台任务。不改压缩比例、尾部边界选择策略、Provider 账本、配置、DB 表或网络。V1 消息仅增加下述必需的可选窗口身份与机械生成差异。无 push 授权。

## 3. Repository Context

|来源|约束|
|---|---|
|CONTEXT.md；docs/adr/README.md、0001|模型切换保留历史，压缩开启新 Epoch；原生与 V1 分属不同执行链。ADR 仅关分诊。|
|AGENTS.md；packages/opencode/AGENTS.md、test/AGENTS.md|包目录 bun test、bun typecheck，Effect、fixture、依赖方向、复用模块导出。|
|当前 .opencode/policy/first-principles-engineering.md、templates/canonical-plan.md；docs/guides/workflow.md；script/guard/README.md、.husky/{pre-commit,commit-msg}|依据本轮原文约束控制范围、注释与审计。主工作区有其他任务的已暂存修改（含 prompt、compaction、依赖）；在独立基线工作树提交，使用当前用户给定的审计标准。|

## 4. Files and Evidence Read

以下生产/测试路径相对 packages，行号以固定基线为准。

|证据|作用|分类|
|---|---|---|
|tui/src/component/prompt/index.tsx:1355、sdk/js/src/v2/gen/sdk.gen.ts:4478、opencode/src/server/routes/instance/httpapi/handlers/session.ts:505|promptAsync 入口接 SessionPrompt|reachable|
|opencode/src/session/{prompt.ts:1918,2255,2466,2500、processor.ts:914,1244、message-v2.ts:648,687,1268,1460,1704、session.ts:310、llm.ts、overflow.ts、compaction.ts:284,467,530}、opencode/src/token/estimate.ts:48|已读窗口、DB 精确取样、DAO 热确认、预检、摘要、缓存读写、上传与确认|reachable|
|core/src/util/{token,attachment-token}.ts，opencode/src/{tool/read,image/image}.ts，core/src/image/sharp.ts，core/src/v1/session/overflow.ts|输入观测、图片规整、PDF、token 预算|reachable|
|tui/src/{context/sync.tsx,util/token-accounting.ts,util/token-estimate.ts,util/context-usage.ts}，schema/src/session-message.ts，core/src/session/info.ts|当前 step、确认和分类，消息密度和媒体字段已有传输合同|reachable|
|core/test/util-token.test.ts，opencode/test/{token/estimate,session/processor-effect,session/prompt,session/compaction,image/image,tool/read}.test.ts，tui/test/{util/token-accounting,util/token-estimate,context-usage}.test.ts|正常密度、短历史、旧样本、账本、后台/尾部、图像和分类约束|contracted|
|schema/AGENTS.md、schema/src/v1/session.ts:498、core/src/storage/cold-codec.ts:383,798、opencode/src/session/revert.ts、message-v2.ts:234、script/generate.ts、sdk/js/script/build.ts、client/package.json|V1 已有 JSON 映射，cold 只提取白名单保留新字段，撤回仅隐藏，V1 与公开生成链|reachable|
|opencode/src/session/session.ts:799、core/src/session/projector.ts、core/src/storage/cold-storage.ts:372,432-449、opencode/test/session/messages-pagination.test.ts:1511|TUI fork 新 ID 和压缩边界映射|reachable|
|本机 opencode.db 的 session/message/part，只读数字字段；§8、18 的 Bun 内存实验|实际误差、假设验证|observed|

## 5. Current Behavior

TUI session.promptAsync → daemon SessionPrompt.prompt/loop → handle.process → LLM onRequestPrepared → DB 当前 session/provider/model 最多 20 个确认 → TokenEstimate → Core JSON visitor → inputEstimate → V1 overflow、TUI。摘要使用同一 processor。step-finish 确认只更新 confirmed、tokens，保留原预估。后台 95% 与预警 85% 另取前一助手的预估。选择 tail 时又传独立 4/4。TUI 有缓存的消息测量和已确认账本。普通 text/plain 在 prompt 解码或 Read 读取，message-v2 排除原文件重复投影。PNG/JPEG/WebP 读 header 后按家族网格折算；Read 仅限 Base64 字节和配置尺寸。

## 6. Supported Input Domain and Reachability

|输入|生产者|上游保证|路径|owner|分类|
|---|---|---|---|---|---|
|GPT 密文及普通正文、媒体|变换后 SDK/native 准备体|明确密文字段；媒体与工具字面 JSON 已区分|prepared→visitor|Core|observed|
|同模型续写、换模型、摘要、失败或旧数据|V1 最后助手、热快照/finish|DB 同 API、同 session、可见合格；时间序不同于 tail 回放序|prompt→processor→Core|V1 选来源，Core 算数|observed|
|有/无确认、缓存、全零报告|step-finish|输入与 cache 分离；usage 存在仍可为零|95%、85%、TUI|V1、TUI|observed|
|完整或前缀 Fork|Session.fork|为复制消息建立 messageMap|Forked→clonePrefix|ColdStorage|reachable|
|图像、内联 PDF、普通 TXT|Read、user file、工具结果|规整、MIME、字节与载荷；PDF 可能无可读页结构|image→attachment→prepared|Image、AttachmentToken|reachable|
|已确认/待发送分项|daemon 和现有消息页|水位排除旧工具、子工具已过滤|measureMessage→projectAccounting|TUI|observed|

## 7. Required Invariants

|ID|行为|依据|既有验证入口|
|---|---|---|---|
|I1|密文和正文独立，目标无解让出同族资格；真首轮 4.5/16、普通 4/16；旧样本仅原模型标量，纯正文可学|用户、旧数据|util-token、token/estimate|
|I2|连续密文请求独立选择费率并保留确认贡献，只折算新增量；切换和压缩首轮不继承旧总量；媒体只计一次|用户症状、相对基线退化证据|processor-effect、util-token|
|I3|后台和预警优先可用确认输入（含 cache）；tail 使用相同独立先验|用户确认范围|prompt、compaction|
|I4|Read 图片保持原传输、尺寸和动画约束，视觉计量按实际图片家族；可见 PDF 页面对无关填充稳定；TXT 正文计一次|用户、Read 注释和测试|image、read、util-token、prompt|
|I5|TUI 图片家族、待发总量与分项一致；分类减少对密文的错误分摊；确认总输入和收费不变|用户、账本|token-accounting、context-usage|
|I6|只改可达路径、控制 diff、Guard、独立审计和提交|用户 /goal|§18–24|

## 8. First Divergence and Root Cause

|ID|起因→传播→表现|责任|证据|
|---|---|---|---|
|I1|token.ts:120–128 退化时复制 pooled → 适配器视为成功 → 旧 ASTRA 比例抢占 SOL 和先验|learnInputRatios|12/27 17:08，20 条 ASTRA 判别量 0.000244，SOL 0.000033，均低于 0.01；原 708321 被拦，摘要 712365 确认 328926；后者是不同请求。12/26 00:59 同请求 499757 对 164084。|
|I2|直接删 mixed 后连续轮也丢掉最近真实基数 → 每次重算历史 → 误差升高|V1 请求身份、Core 计量|4929 点 MAPE 1.07%→7.29%，241 点会多跨 580K。|
|I3|prompt 直接读 inputEstimate.input；compaction 硬编码 /4|V1|12/26 18:02:34 SOL 估 552297，确认 477191，随后自动摘要；16000 密文 tail 增量 4000，普通先验 1000。|
|I4|可读 GIF 头被误按字节计价；PDF 缺内容观察，直接按编码长度|Image 和媒体分量|2000 方图 Base64 284，GPT 4763；同页 PDF 只增注释，1→1213。|
|I5|无家族测量、附件只进 pending 分类、密文与普通字符同权|TUI|1024 方图 GPT 1229，TUI 1369 且 step 无增量；各 16K 字符时 5040 总量中 reasoning 分了 2520。|

红灯命令：packages/opencode 下 bun -e（内存 harness）。以 bun:sqlite readonly + query_only=ON 按 session ses_d58a058faffeB5iUBgNJXmR7ZA、openai、gpt-6.3-astra 和 gpt-6.1-sol，取 2026-12-27 17:08:01 本地时间前未隐藏已确认各 20 个，按 time_created,id 倒序再反转。仅取 info 的标识、time、inputEstimate、tokens，parts=[]。TokenEstimate.inputHistory 选 ASTRA，Token.estimateRequest 传 {input:[{type:"reasoning",encrypted_content:"x".repeat(2339052)}],instructions:""}，instructions 补 a 到 JSON 长 3574790，断言 input<600000。基线实际 708321，exit 1。单点也能复现，见 §16。无原文、密文解码、真实网络发送或 DB 写入。

## 9. Responsibility and Seam

|关注点|owner|接口承诺|理由|外层职责|
|---|---|---|---|---|
|连续性、主动压缩|V1 prompt/processor|选择当前请求前驱与观察值|已有 chronology 和同模型 DB 水位|Core 不识别会话|
|密度和总量|Core Token|已测量的字符和媒体只算一次|唯一 visitor 和学习器|TUI 不重建请求|
|媒体|Image / AttachmentToken|尺寸约束归既有规整策略，分类归计量|有解码尺寸与协议 MIME|Read 沿原 tokenBudget|
|待发及分摊|TUI accounting|只交付实时视图|可见水位和 step|Provider 才能确认实际用量|

## 10. Single Approved Primary-Path Design

1. Core 保留现有正定双轴拟合、门槛和锚点。删除 pooled/mixed。两处不可辨识出口在最新点含明确非零密文时返回 undefined；显式零或旧缺字段保留原正文 clamp(字符/输入,2,8) 与密文 16。旧点无显式密文不得跨模型借用。原同 Session、同 provider、ID 首段相同的最近一个其它模型，最多 20 点；不逐 ID 试算。V1 无解会更频繁进入此入口，在已有过滤中先排除目标 ID，避免逐条提取本模型并排序，取排序后最后一条。
2. V1 利用 prompt 已按真实 chronology 算出的 lastAssistant，普通非 decide 且同 agent，非摘要、无错误、已确认、满足第 4 项的窗口身份才交可选 previousID 给内部 Handle.process。仅 ID 与 DB 现有精确历史最后一个合格助手相等，才可用其最新数字样本。摘要调用不提供该 ID；换模型必不匹配。避免新增历史扫描、DB 查询和跨模型总量继承。
3. processor 密度顺序保持 DB 自身、已有历史自身/同族、先验；前驱只决定确认基数。自身单点不可拟合，即便能作为基数也应使用可学同族密度：同族 /4、/10 时新增 16000 密文贡献 1600。Core estimateRequest 可选最后一参数为该前驱 InputSample，原调用无需改动。用 inputRatioSample 扣旧媒体后，设 T=本次归一字符−E，费率为独立拟合或先验。已确认前驱含密文且 T、E 均未收缩时，输入=round(前次非媒体确认量 + ΔT/ratio.text + ΔE/ratio.encrypted) + 当前媒体；否则按同一公式以原点为基准。仅取既有测量值，不把单点当作两种密度。窗口收缩/摘要/模型切换失去增量基准；不引入相似度阈值。保留单次序列化和原 inputEstimate 存储语义。
4. V1 两处提示/压缩选择共用输入读取：confirmed 且 input+cache.read+cache.write 正数用该值，未确认或无有效输入沿用估算。复用按时间得出的 lastAssistant 作为唯一最近候选；同 agent、同 providerID/modelID、非 decide、非摘要、无错误且 lastAssistant.contextSummaryID 等于本轮可见的已完成摘要 ID，才向 85%、95% 和增量交付。保留后台启动去重 backgroundSample。复用原 prompt.ts:2255 的可见摘要选择，在后台检查前、依据本轮实际 canonical 取其 ID（不依赖 ready 的完成时刻）；主助手创建时写入 V1 Assistant.contextSummaryID，类型 optional(MessageID)。无摘要的原始会话不设置；有摘要但旧助手无此字段时不能证明同窗，只取消该旧助手作为前驱/预警来源，仍可使用原确认密度。时间、会话级 Epoch、是否命中转换缓存均不参与身份判定。后台期间可见摘要与实际加载历史同源；消息持久化及 undo 后仍逐条比较，无缓存、额外读取、数据库列或新状态机。Session.fork 复制消息时，ColdStorage.clonePrefix 在 assistant parentID 映射处对已有 contextSummaryID 使用同一 messageMap.get，复制为目标会话 ID；引用不在复制前缀内时按可选字段省略，不能持久化源引用。沿用 95% 的成功完成条件和后台持有期判断；复用同一次候选资格和输入数，不添加新水位。当前请求硬预检照常；尾部大小只指定正文 4 和明确密文 16，保留家族媒体网格、tail 选法、prune、正常摘要重试。
5. 保持 Read 既有传输限制、原图尺寸和动画策略；1600×750 是历史字节上限，不能作为 token 确认或新的强制裁剪授权。只在共用 imageSize 识别 GIF87a / GIF89a 逻辑宽高，与 PNG、JPEG、WebP 走原家族网格。
6. PDF 在 AttachmentToken 对可读页结构按页计量，排除 PDF 注释，识别 /Type /Page（排除 /Pages），按 Letter 612×792 点的名义页面复用既有图像网格，简单可见 Tj 文本另计正文；这是视觉估计，非渲染器。没有可识别页的压缩/不透明 PDF 保留唯一既有不可测先验 /1100。只在 PDF 分支使用内存字节；不读文件、调用外部程序或增加依赖。普通 V1 text/plain 已走解码/Read 文本且剔除原 file，保持。其它未知二进制沿既有不可测预算。
7. TUI 把消息 modelID 所在家族传给待发附件计量；历史无 breakdown 的 context-usage 也从当前窗口模型传给 estimateDataUrlInputTokens。待发附件金额沿原 afterPartID/finish 过滤，只加一次到实时输入增量及 pending 分类，确认账本不改。按现有文本分母扣媒体，再用密文与普通正文的相对权重分摊；已有字段只标识已冻结正文密度，不反推密文残差。以 T/inputRatio 与 E/16 为唯一显示权重，按该 step 的非媒体总量分摊；不改变总量。仅 reasoning 中 E 部分使用密文权重，不动可读部分和 live 输出。

## 11. Secondary and Replacement Path Inventory

|路径|现/拟|分类|成功|占比|处置|
|---|---|---|---|---|---|
|独立拟合、可用前驱、同族、初值、可见媒体|拟|primary-contract branch|是|新决策 100%|同一估算公式|
|旧记录 scalar、全零 usage、不可解码图头/无页结构 PDF、旧 TUI 无分类|现|existing compatibility|是|保留部分|有旧记录/测试和用户许可|
|普通 TXT、工具 JSON、provider usage、媒体传输上限|现|pass-through|是|现有|保留|
|mixed、tail 4/4、确认后读旧估计、按 Base64 代替可识别页|现|forbidden fallback/错误接线|原是|目标 0|删除|
|诊断、重试式估计、旁路|拟|diagnostic / alternate|否|0%|无|

## 12. Workaround Deletion and Replacement

|旧行为|原用途|取代方式|位置|
|---|---|---|---|
|同值伪校准|单点近似|独立密度、可连续的真实前驱|token.ts|
|固定 4/4 和历史估计|快速预算|默认双密度、真实输入|compaction/prompt|
|PDF/GIF 单看大小和统一字符权重|媒体/分类粗估|现有网格和确认总量内分摊|attachment-token、TUI|

## 13. Forward Traceability

|需求|路径|文件|行为验证|
|---|---|---|---|
|I1|共享学习、V1 同族及 decide 选窗|core util/token|单点不可辨识、同族 /4、/10、原数据库样本、prompt decide|
|I2|prompt→processor→Core|同上及 V1 prompt/processor、V1 Assistant schema/机械生成物及 Fork 映射|连续确认与增量、跨模型、旧接口回归、§18|
|I3|V1 主循环、tail|prompt、token/estimate、compaction|真实后台 fixture、独立 tail 预算|
|I4|Read→规整、provider 媒体|image/image、util/attachment-token|GIF 尺寸、等价 PDF、原 TXT 回归|
|I5|TUI live 与旧视图|util/token-accounting、token-estimate、context-usage|固定分项、家族图片、待发总量|
|I6|代码交付|§15|§18、独立实现审计、commit --only|

## 14. Reverse Traceability

|概念|需求|证据|仅复用现有代码的缺口|
|---|---|---|---|
|V1 Assistant.contextSummaryID、内部 previousID、Core 可选前驱及同一公式|I1/2|模型切换与 4929 点对照|后台摘要可在加载后完成，撤回新消息后会话级边界与旧助手不匹配，单槽缓存还会被其它 Session 替换；没有任一已存字段能表明助手实际窗口，不能借用任意 metadata。DB 只见同 API，不能认定上一轮身份；仅比率不能表达已付确认量|
|新字段随既有 Fork 映射|I2/3|复制消息改 ID|原 map 仅处理 parentID 与 tail_start_id，漏新字段会引入错误的窗口身份|
|纯明文校准与无解返回|I1|单点及旧标量测试|现 mixed 让同族判断短路|
|共享窗口用量选择|I3|552297/477191|现两处均盲读估计|
|GIF 头和家族传递|I4/5|同尺寸不同载荷|原图头漏 GIF；发送时家族已知但 TUI 遗漏|
|PDF 页先验|I4|等价 PDF 1/1213|原规则只观察大小|
|家族、pending 数字和分项权重|I5|§8|既有 TUI 消费忽略相关信息|

## 15. File-Level Change Plan

|文件（相对 packages）|动作|责任|预计增删合计|
|---|---|---|---|
|core/src/util/token.ts|改|移除 mixed、前驱归一与公式|22|
|core/src/util/attachment-token.ts|改|页/GIF、复用视觉尺寸|25|
|opencode/src/session/{prompt,processor,compaction}.ts、opencode/src/token/estimate.ts|改|识别连续性、读确认、tail|30|
|schema/src/v1/session.ts；sdk/js/src/v2/gen/types.gen.ts、sdk/openapi.json、client/src/generated* 中生成器实际涉及的类型|改|仅 V1 Assistant 可选摘要 ID，重新生成，不手编|约 6|
|core/src/storage/cold-storage.ts|改|原有 messageMap 重映射摘要 ID|1|
|opencode/src/image/image.ts|保留|Read 交付限制由原接口承载|0|
|tui/src/util/{token-accounting,token-estimate,context-usage}.ts|改|家族、待发和分摊|38|
|core/test/util-token.test.ts、opencode/test/{token/estimate,session/prompt,session/compaction,session/messages-pagination,session/processor-effect}.test.ts、tui/test/util/token-accounting.test.ts|改|下述切片，尽量复用|约 115|

## 16. TDD Behavior Slices

|序|公开行为|基线红因|最小绿|回归|
|---|---|---|---|---|
|1|Token.estimateRequest、TokenEstimate.inputHistory|共线 8、单点挡住真实 peer|纯文本维持、混合无解|同族、首轮、媒体|
|2|Handle.process、Core 续写|最近确认因同值换算而漂移|前驱增量|跨模型、摘要、旧样本|
|3|SessionPrompt.loop、SessionCompaction.process|调低已有后台 fixture 的 estimate 但给足含缓存确认，旧逻辑不启动，同时验证首个主请求 messages 包含 Context is approaching；仅改 95% 则该断言仍红；测试切换/采纳边界用现有 SessionPrompt 真实路径或独立内存 seam 探针；含密文尾部旧丢失|共享确认选择、尾部 /16|全零和生命周期|
|4|Image.normalize、Token.estimateRequest|同尺寸 GIF 随体积变化，PDF 注释|页和图头|原字节/普通文本|
|5|tokenAccounting、computeContextData|TUI pending 未进主数，分项错配|统一家族和分类|确认优先、水位|

在现有样例中加入确定断言；最多另加两个独立案例。测试先见原始错值，涉及可选参数的用例须观察基线实际算错而非只观察缺字段。无新增并发、I/O、错误转换、权限切面，原回归覆盖。

现有 core util-token 的 public optional fields 用合法 Assistant 和 Schema.decodeUnknownSync/encodeSync 检查上下文摘要 ID 保留、缺省不产生键；基线丢失显式 ID，缺省为同一可选字段契约的必要对照。messages-pagination 的 fork remaps compaction tail_start_id 场景给 a3 与 s1 建立关联，查询子会话断言新 a3 指向新 s1，保留原尾部断言；基线不能保留并映射新关联。

以现有后台采纳 fixture 取得摘要提交前后的真实主助手，观察 windowInput 在同一摘要下对这两条消息及撤回后旧助手的决定，接合已确认 fixture 与真实 HTTP 请求。95% 和 85% 共享同一个资格决定。使用公开接口的调用结果区别行为，不断言内部缓存。

## 17. Comments

只解释跨 API 前驱资格、密文来源、图像网格与 PDF 估计的非显然约束。替换失效注释。

## 18. Verification

|命令|cwd|证据|
|---|---|---|
|bun test test/util-token.test.ts|packages/core|Core 计量|
|bun test --timeout 30000 test/token/estimate.test.ts test/session/processor-effect.test.ts test/session/message-v2.test.ts test/session/messages-pagination.test.ts test/session/compaction.test.ts test/image/image.test.ts test/tool/read.test.ts|packages/opencode|V1、媒体和工具|
|bun test --timeout 30000 test/session/prompt.test.ts -t "background compaction\|decide\|preflight\|prompt window cache\|2048-turn prefix\|Compaction and its undo"|packages/opencode|真实主循环|
|bun test test/util/token-accounting.test.ts test/util/token-estimate.test.ts test/context-usage.test.ts|packages/tui|分类与显示|
|bun ./script/generate.ts（含 sdk/js/script/build.ts 和 packages/client 的 bun run generate）；packages/opencode 执行 bun test --timeout 30000 test/server/httpapi-public-openapi.test.ts test/server/httpapi-session.test.ts|根及上述包|验证持久消息投影及 HTTP 合同|
|bun typecheck|上述三个包及 schema、sdk/js 分别|类型|
|bun script/guard/check.ts --files <逗号分隔任务路径>；git diff --check；git diff --numstat；正常 commit hooks|隔离仓库根|规则与预算|

计划阶段已执行：在 packages/opencode 下 bun -e 调现有模块和只在内存中替换的公式，跑 §8；目标在无可辨识本模型和同族时 455125。历史回放 12/14 00:00 至 12/27 17:19 本地，主会话可见助手 78113 行，按时间取之前 20 个连续同 API 完成且已确认、无错误、非摘要、显式 E 的请求；57885 点复算初始 input 和正文率全部命中。以区间内新建且 provider 内无同族其他 ID 的 SOL/ASTRA 57 会话 4929 点控制同族干扰：按测量 T、E 非收缩时前驱增量，其余绝对值，MAPE 1.07%→0.19%，平均绝对误差 3735→492，额外跨 580K 为 0。975 个含图请求 MAPE 0.27%→0.14%。这是离线算术验证，验收复跑原症状、连续误差低于原值及无新增该阈值越界，不承诺每个请求更准。PDF 同可见页、0/10000 行无关注释，试算均 606；1120 方图 GPT/Kimi/DeepSeek/通用为 1470/1600/758/1600。TUI 确认分母内分配，等长明文/密文 16000+16000、正文率 4、准备 5000 时目标 4000/1000，待发图用同一 AttachmentToken。

以下回放脚本在 packages/opencode 以 bun -e '<脚本正文>' 运行（PowerShell 可用多行 here-string 传参）。基线输出 switch 708321，4929、1.07059%、1.07059%、0，exit 1；内存候选 switch 455125，4929、1.07059%、0.19148%、0，exit 0。脚本中的第 5 参数仅用于重复测量 Core 数字样本；V1 的选择和 85/95% 用集成断言验证。回放使用 2026-12-27 本机数据库快照的查询范围，后续可见性或归档变化须核对样本数。

```ts
import { Database } from "bun:sqlite"
import { Token } from "@opencode-ai/core/util/token"
import { TokenEstimate } from "./src/token/estimate"
const db=new Database("C:/Users/Lenovo/.local/share/opencode/opencode.db",{readonly:true})
db.exec("pragma query_only=on; pragma temp_store=memory")
const start=Date.parse("2026-12-14T00:00:00+08:00")
const rows=db.query(`select m.id,m.session_id sid,m.time_created t,s.time_created created,
m.data->>'$.modelID' model,m.data->>'$.providerID' p,m.data->>'$.inputEstimate' a,
m.data->>'$.tokens' usage,m.data->>'$.error.name' err,m.data->>'$.summary' summ,m.data->>'$.finish' fin
from session s join message m on s.id=m.session_id where s.time_updated>=? and m.time_created>=?
and m.time_created<? and s.parent_id is null and json_type(m.data,'$.hidden') is null
and m.data->>'$.role'='assistant' order by m.session_id,m.time_created,m.id`).all(start,start,Date.parse("2026-12-27T17:19:00+08:00"))
db.close()
const models=new Map()
for(const d of rows){
 d.k=d.sid+d.p+":"+Token.family(d.model)
 if(!models.has(d.k)) models.set(d.k,new Set())
 models.get(d.k).add(d.model)
 d.info={id:d.id,providerID:d.p,modelID:d.model,time:{created:d.t},role:"assistant",inputEstimate:JSON.parse(d.a),tokens:JSON.parse(d.usage)}
 d.parts=[]
}
function body(t,e){
 const b={instructions:"",input:[{type:"reasoning",encrypted_content:"x".repeat(e)}]}
 b.instructions="a".repeat(t+e-JSON.stringify(b).length)
 return b
}
const model={providerID:"openai",id:"gpt-6.3-astra"}
const sel=rows.filter(d=>d.sid==="ses_d58a058faffeB5iUBgNJXmR7ZA"&&d.t<Date.parse("2026-12-27T17:08:01+08:00")&&d.info.inputEstimate?.confirmed)
const h=TokenEstimate.inputHistory(sel,model)
const first=Token.estimateRequest(body(1235738,2339052),h,[]).input
console.log("switch",first)
let history=[],n=0,old=0,next=0,crossed=0
for(const d of rows){
 if(d.created<start||!["gpt-6.1-sol","gpt-6.3-astra"].includes(d.model)||models.get(d.k).size!==1){history=[];continue}
 const a=d.info.inputEstimate
 const point=TokenEstimate.confirmedInputSample(d.info)
 if(!point||!a?.input||a.inputBreakdown?.encrypted==null||d.summ||!d.fin||d.err){history=[];continue}
 if(history[0]?.sid!==d.sid||history[0]?.p!==d.p||history[0]?.model!==d.model)history=[]
 if(history.length===20){
   const hist=history.map(r=>r.point)
   const sm=Token.inputRatioSample(point)
   const y=Token.estimateRequest(body(sm.chars-sm.encrypted,sm.encrypted),hist,[],undefined,hist[0]).input+(a.inputBreakdown.media?.tokens??0)
   n++
   old+=Math.abs(a.input/point.input-1)
   next+=Math.abs(y/point.input-1)
   if(a.input<580000&&point.input<580000&&y>=580000)crossed++
 }
 history.unshift({...d,point});history.length=Math.min(history.length,20)
}
console.log(n,old*100/n,next*100/n,crossed)
if(first!==455125||n!==4929||next>=old||crossed!==0)throw Error("window regression")
```

V1 补充：隔离 bun -e 检查主请求资格，在无摘要/摘要替换/已匹配新窗口/换模型/decide 的布尔结果为 true,false,true,false,false。实施后按生产判断复测（异步摘要完成时刻不参与决定），验证已存在的后台采纳、同步替换、独立 decide 和 prompt window cache 测试；95% fixture 与首个主请求消息断言同时验证。原回放仅检查 Core 公式和同族样本。

补充实测：使用相同模型及 agent 的普通助手 A、采纳摘要后助手 B、撤回 B 的候选输入验证：无摘要 A=true、新摘要 A=false、新摘要 B=true、撤回 B 再见 A=false、换另一摘要 B=false。冷暖均依赖相同的助手字段，测试以真实压缩、重建、撤回和切换资格行为检查。

## 19. Diff Budget

新增仅计划一个；手写生产 11 文件，含生成物目标约 119 行，测试最多 7 文件约 115 行，按固定基线新增+删除分别争取 ≤120、≤160，新用例 ≤2。删除文件 0；生成仅允许来源于 contextSummaryID 的差异。按上述各职责核对。

## 20. Real Risks and Open Decisions

PDF 页和图片均是估量。无 PDF provider 确认样本；复杂字体、压缩流、跨页结构不能凭此给出精确文本用量。确认前无法保证各模型真实 token 费率相同。增量依赖输入构成，未引入正文比对或可复用性缓存。

### Open Decisions Requiring the User

无。用户明确要求自主完成。

### Follow-up

|关注点|证据|基线|轮次|
|---|---|---|---|
|V2 ToolFileContent.uri|core/src/session/compaction.ts 与独立离线实验|V2 预检可把 URI 计入正文；TUI 普通请求不用此入口|R1|
|旧 sanitize、Web 分类、原生 Bedrock TXT|仓库调用检索|各自维持原状，超出确认链路|R1|

|F-01 V2 独立预警|core/src/session/runner/llm.ts:381|读旧 prepared，超出 TUI 执行链|R1|
|F-02 无分类旧 TUI 的 TXT 文件引用|tui/src/util/context-usage.ts:474|旧视图仍计引用；不改生产 TXT 投影|R1|

### Rejected Speculation

SDK 名称含 v2 不证明走 V2 runner；压缩请求用量不能代替被拦截请求真值。没有授权新增模型表、缓存、路由、网络或完整 PDF 解析库。

## 21. Audit Contract

按用户 /goal 和当前 policy，以固定基线核对原始完整范围、主路径、删除项、双向映射和质量；每轮独立全范围，材料修订按 Revision Delta，阻塞后清空放行。实施审计针对全部实际 hunk。

## 22. Revision Delta and Plan Audit Record

R2 delta（§1、7–18、20）：B-01 密度与确认基数独立，先剔除本模型避免无效处理；B-02 删除规整改动，I4 和文件表只留实际计量；B-03/04 复用既有 chronology、完成时间和采纳水位限定窗口；B-05 只用正权重分摊；B-06 扩充原样例与回放命令。N-01 加入 decide；N-02 标明范围来源；N-03 保留估算性质。无新增持久状态。

R3 delta（§10,14–16,18–19）：B-04 删除助手创建时间推测，沿唯一 prompt 窗口 proof 关联实际发出请求的 assistantID，增加 prompt-window-cache.ts 一个现有条目字段。B-07 decide 统一排除三个跨轮消费。N-03、N-04 最终以实际 diff、Core 回放及 V1 行为分别验收。F-01、F-02 保留。

R4 delta（§10,14,15,18）：B-08 改用 session.context_epoch 已有的请求窗口，删缓存 assistantID 和 prompt-window-cache.ts 变更；同一查询内部投影由 session.ts 承载。N-05 添加缓存和 2048-turn 原命令选择。单槽租约不参与任何计量。N-03、F-01、F-02 保持。

R5 delta（§2–4、10、13–19）：B-09、N-06 删除会话 Epoch 推测及 getForPrompt，V1 助手增加可选 contextSummaryID 作为原请求的窗口证明；复用可见摘要选择，纳入撤回、HTTP 与生成验证。N-03、F-01、F-02 保持。

R6 delta（§2、4、6、10、13–16、18、19）：B-10 增加现有 Fork 复制 owner 的一个引用映射及已有 Fork 样例；B-11 加入 V1 Assistant 实际 schema 编解码的字段保留与缺省验证。N-07 修正持久字段描述；N-08 4929 点仅验证满足前驱资格时的数值收益，旧压缩记录第一次缺少身份证明时只使用独立校准/先验，不将此类请求纳入该收益结论。N-03 仍按最终实际差异。F-01、F-02 维持。

### 第 1 轮 R1 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-01 合格前驱会阻断同族密度选择

- **Violated invariant:** I1。目标模型无法独立确定正文和密文密度时，应使用可用的同族密度。
- **Evidence class:** reachable
- **Producer and execution path:** 同一会话已有可辨识的 SOL 历史，切换 ASTRA 后完成一次含密文请求，下一轮由 `lastAssistant` 提供合格前驱。此时 ASTRA 单点无法求解双轴密度，但 R1 只在没有合格前驱时查询同族。
- **Source evidence:** `packages/opencode/src/session/message-v2.ts:736-740,902-928,1286-1318`；`packages/opencode/src/session/processor.ts:1244-1254`；`packages/opencode/src/token/estimate.ts:48-69`；`packages/opencode/test/token/estimate.test.ts:30-55`。
- **Canonical-plan evidence:** §7 I1、§10 第 1–3 项，`docs/plans/v1-token-estimate.md:80,110-112`。
- **Responsibility owner:** V1 processor 的样本选择与 Core 的密度学习。
- **Concrete behavioral consequence:** 同族已提供 `/4`、`/10` 时，新增 16,000 个密文字符应贡献 1,600 token。R1 在存在合格但不可拟合的前驱时会采用 `/16`，只计 1,000。用户要求的同族估算在切换后的连续请求中失效。
- **Pre-R1 baseline behavior on the same path:** 单点生成 mixed 密度，提前阻断同族选择。R1 删除了 mixed，但仍会在该路径阻断同族选择。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 将前驱是否可提供确认基数与目标模型是否具备独立密度分开判断，保持唯一的密度选择顺序。

### B-02 Read 图片估算修复扩大为实际附件裁剪，可能丢失有效图片

- **Violated invariant:** I4、I6。用户要求修正计量和错误接线，保持既有生产行为及最小修改范围。
- **Evidence class:** contracted
- **Producer and execution path:** TUI `@图片` 经 Read，或模型直接调用 Read，均传入 `tokenBudget: 1600`。R1 将该参数进一步解释为强制限制图像尺寸。Sharp 对超尺寸且禁止缩放的图片返回 `SizeError`，Read 随后将附件替换为省略文本。
- **Source evidence:** `packages/opencode/src/tool/read.ts:508-555`；`packages/opencode/src/image/image.ts:55-62,121-145,259-267`；`packages/core/src/image/sharp.ts:42-87`；`packages/core/src/v1/config/attachment.ts:6-19`；`packages/opencode/test/tool/read.test.ts:995-1010,1078-1089`。
- **Canonical-plan evidence:** §7 I4、§10 第 5 项、§14，`docs/plans/v1-token-estimate.md:83,114,154`。
- **Responsibility owner:** `Image.normalize` 拥有附件规整合同，`AttachmentToken` 拥有视觉用量估算合同。
- **Concrete behavioral consequence:** 一张有效的 1200×1200、低于 1,200,000 Base64 字节的图片，在默认 2000×2000 尺寸限制内。GPT 和 Kimi 网格分别估算 1,733 和 1,849 token，R1 将边长收紧至 1120。关闭自动缩放时，原本可发送的图片被省略；有效多帧 GIF 在开启缩放时也会进入原本无需进入的重编码路径，破坏已有完整动画透传合同。
- **Pre-R1 baseline behavior on the same path:** Read 的参数限制编码字节数，尺寸遵守用户配置。满足这两项限制的有效多帧 GIF 经完整校验后保留原始字节。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 删除新增的 Read 强制视觉尺寸限制，把图片计量修正留在共享附件估算器，保持既有传输及动画合同。

### B-03 切换模型后可能因旧模型确认量提前启动后台压缩

- **Violated invariant:** I2、I3。切换模型后不能把旧请求的总量当作新模型当前窗口的准确用量。
- **Evidence class:** reachable
- **Producer and execution path:** `SessionPrompt.runLoop` 先解析新模型，再从历史中选择最近完成的助手。95% 后台压缩和 85% 预警均未核对该助手的模型身份；随后才执行新模型的历史投影和 prepared 预检。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:2235,2255-2274,2464-2478,2499-2501`；`packages/opencode/src/session/message-v2.ts:729-740,902-928`；`packages/opencode/src/provider/transform.ts:467-501`。
- **Canonical-plan evidence:** §10 第 4 项，`docs/plans/v1-token-estimate.md:113`，明确保留现有选择资格。
- **Responsibility owner:** V1 prompt 的主动压缩和预警判断。
- **Concrete behavioral consequence:** 旧请求估算 80,000、确认 96,000，新模型 usable 为 100,000 时，R1 会直接启动后台压缩并注入预警。跨 provider 切换时旧 GPT 密文可从新请求投影中被移除，新请求实际准备量可以远低于阈值。后台摘要已经在新请求预检前启动。
- **Pre-R1 baseline behavior on the same path:** 读取旧估算 80,000，该例不会触发两个阈值。R1 将原先未触发的请求变成提前压缩。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 在 V1 窗口用量选择处限定确认量的适用身份，模型切换后的实际窗口仍由当前 prepared 请求判断。

### B-04 后台摘要采纳后，最近助手 ID 不能证明请求连续性

- **Violated invariant:** I2。压缩后的首轮不得继承压缩前的确认总量。
- **Evidence class:** reachable
- **Producer and execution path:** 后台压缩预先分配 marker 和 summary 的时间、ID；主请求继续执行并产生时间更晚的普通助手。摘要完成后重新加载窗口，`MessageV2.latest` 与精确 DB 历史均可选中这个普通助手。该助手发送时仍使用压缩前的窗口。
- **Source evidence:** `packages/opencode/src/session/compaction.ts:829-847`；`packages/opencode/src/session/prompt.ts:1935-1938,2210-2221,2300-2312`；`packages/opencode/src/session/message-v2.ts:1520-1527,1700-1720`；`packages/opencode/test/session/prompt.test.ts:8297-8320`。
- **Canonical-plan evidence:** §7 I2、§10 第 2–3 项，`docs/plans/v1-token-estimate.md:81,111-112`。
- **Responsibility owner:** V1 prompt 的压缩采纳边界与前驱资格判断。
- **Concrete behavioral consequence:** 保留含密文的 tail，同时有新用户输入或工具结果加入时，两个字符轴都可以不收缩。举例：旧请求正文 320,000、密文 160,000、确认 96,000；摘要采纳后正文 337,000、密文 160,000，无独立拟合时，R1 会得到 100,250，以新窗口独立估算则为 94,250。usable 为 100,000 时会再次触发硬预检压缩。
- **Pre-R1 baseline behavior on the same path:** 不直接继承前驱确认总量。上述不可辨识样本的旧密度为 5，重算得到 99,400，未跨过该阈值。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 在现有后台摘要采纳边界断开旧请求前驱资格，不能仅由助手 ID 和两个字符长度推断窗口连续。

### B-05 TUI 反推密文份额与新增的增量估算公式不相容

- **Violated invariant:** I1、I5。密文和普通正文分开计量，分类应能解释同一请求的估算。
- **Evidence class:** reachable
- **Producer and execution path:** Core 在连续轮继承前驱实际输入，只按当前密度折算增量；TUI 接收 `input`、`bodyChars`、`encrypted` 和 `charsPerToken`，再从整个准备量中减去全部正文的估算值。
- **Source evidence:** `packages/core/src/util/token.ts:79-89,282-289`；`packages/schema/src/session-message.ts:174-220`；`packages/tui/src/util/token-accounting.ts:314-358`；`packages/tui/src/util/context-usage.ts:1172-1186`。
- **Canonical-plan evidence:** §10 第 3、7 项，`docs/plans/v1-token-estimate.md:112,116`。
- **Responsibility owner:** Core 输入估算与 TUI 分类分配的接口。
- **Concrete behavioral consequence:** 前驱正文 160,000、密文 16,000、确认 33,600；本轮新增正文 4,000、密文 16,000，按 R1 默认增量密度得到 35,600。TUI 将本轮全部正文除以 4 得到 41,000，残差被截为零。此次明确新增的密文在 Core 已贡献 1,000 token，在 TUI 密文分项却完全消失。
- **Pre-R1 baseline behavior on the same path:** 按字符比例分配，存在混合分摊偏差，但有密文的该请求仍得到正的密文份额。R1 引入了将密文份额归零的新情况。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 采用与实际估算语义一致的单一分类权重，移除依赖全量正文按当前密度成立的残差推断。

### B-06 验证计划缺少对已声明行为的敏感检查

- **Violated invariant:** I3、I4、I6，以及工程 policy 的计划阶段验证、双向追溯和原始症状验证门禁。
- **Evidence class:** contracted
- **Producer and execution path:** R1 修改独立的 85% 注入判断，声明验证 TXT 单次计量，并以历史回放作为引入前驱接口的重要依据。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:2464-2478`；`packages/opencode/test/session/prompt.test.ts:8215-8279`；`packages/opencode/test/session/message-v2.test.ts:701-780`；`.opencode/policy/first-principles-engineering.md:236-249,321-337,529-537`。
- **Canonical-plan evidence:** §13、§16、§18，`docs/plans/v1-token-estimate.md:140-145,173-179,189-196`。
- **Responsibility owner:** Canonical plan 的行为验证与实验记录。
- **Concrete behavioral consequence:** 现有后台 fixture 验证摘要启动及生命周期，未断言 85% 提醒是否实际出现在请求中；`approaching the model` 在现有 prompt 测试中没有对应测试名称。现成验证 TXT 原附件排除及精确估量的 `message-v2.test.ts` 也未纳入命令。另有 4,929 点回放只记录 `bun -e` 和汇总结果，缺少可重跑的命令或脚本正文，无法据此独立验收新增前驱逻辑的必要性和跨阈值回归。
- **Pre-R1 baseline behavior on the same path:** 两处阈值均读取估算值，TXT 投影已有精确测试；当前计划中的回归命令不能区分仅修复 95% 和同时修复两个阈值的实现。
- **Round basis (later rounds):** R1，首次审计。
- **Minimal correction direction:** 在既有样例中补足真实请求断言，纳入现成 TXT 回归，并记录可复跑的原始症状及历史回放步骤。

## Non-blocking findings

- **N-01 — 生产路径清单缺少 decide 窗口选择。** `packages/opencode/src/session/prompt.ts:1719-1765,1816-1821,2433-2435` 同样消费 `TokenEstimate.inputHistory` 和 `Token.estimateRequest`。共享学习器修改会影响其候选窗口选择。现有回归位于 `packages/opencode/test/session/prompt.test.ts:1719,1765`。应补入影响范围与验证记录，无需新增生产分支。
- **N-02 — 需求来源表述。** 计划第 35 行所述“前一轮确认清单”不在交接的原始用户原话中，不能用其单独授权新增图片裁剪等行为。
- **N-03 — 行数预算。** 生产约 115 行、测试约 115 行属于方案估算。当前没有实际 diff，不据此认定超预算，也不能提前认定 Guard 已通过。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 仍读取旧 prepared 输入。基线即如此，用户限定当前 TUI 生产入口，本轮不应顺带修改该执行器。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 在重建旧窗口时仍计入保留的文件引用。普通 V1 provider 投影已排除原 `text/plain` 文件。R1 的家族参数接线不会使该旧路径更差，不要求扩展本轮范围。

## Rejected speculation

- SDK 路径包含 `v2` 不能证明当前 TUI 使用 V2 SessionRunner。实际 `prompt_async` 接入 V1 `SessionPrompt`。
- 压缩请求的确认量不能作为被预检阻断的另一请求的真实用量。R1 在 §8 区分这两次请求是正确的。
- 未要求新增模型配置表、永久缓存、完整 PDF 渲染器或跨 provider 校准。
- 不以 PDF 缺少真实 provider 样本为由要求精确计费；其估算边界应保持明确。

## Release verdict

**BLOCK — R1，方案审计第 1/6 轮，全范围。**

阻塞项：**B-01、B-02、B-03、B-04、B-05、B-06**。

当前修订不得实施。下一修订应保留固定基线，记录 Revision Delta 和各项处理结果，清空批准状态，并重新提交全范围独立审计。

### 第 2 轮 R2 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-04 后台摘要完成时间仍不能证明前驱使用了新窗口

- **Violated invariant:** I2、I3。摘要采纳后的首轮不能继承压缩前请求的确认总量。
- **Evidence class:** reachable
- **Producer and execution path:** 主循环先读取 `canonical`，检查 `background.ready`，随后执行模型解析、agent 选择和 `SessionReminders.apply`，最后才创建助手。后台摘要可以在检查返回 false 之后、助手创建之前完成。启用现有 `experimentalPlanMode` 并在运行期间切换至 plan agent 时，提醒处理会执行异步文件检查和持久化，形成明确的交错窗口。该助手仍使用此前取得的旧 `canonical`。主请求正常结束时，循环还可以在更新 `backgroundSample` 前退出；后续用户请求进入新的 `runLoop`，局部水位随之重置。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1880,1902-1937,2002-2006,2154-2155,2210-2221,2292-2312,2499-2501,2613`；`packages/opencode/src/session/reminders.ts:82-100`；`packages/opencode/src/session/compaction.ts:560-563,684-691,829-847`；`packages/opencode/test/session/prompt.test.ts:8297-8319,8380-8405`。
- **Canonical-plan evidence:** §10 第 2–4 项及 §22 Revision Delta，`docs/plans/v1-token-estimate.md:111-113,286`。
- **Responsibility owner:** V1 prompt 的请求窗口身份与确认量复用判断。
- **Concrete behavioral consequence:** 上述旧窗口助手满足 `time.created > summary.time.completed`，在下一次同模型、同 agent 请求中仍能通过 R2 的资格判断。例如旧请求估算 80,000、确认 96,000、usable 为 100,000，压缩后的新窗口即使已明显缩小，R2 仍会在本轮 prepared 之前再次启动后台压缩并注入预警。这里甚至不需要满足两个字符轴均未收缩的增量条件。
- **Pre-R1 baseline behavior on the same path:** 使用旧估算 80,000，该例不会触发 85% 或 95% 阈值，也没有新增的确认基数继承。
- **Round basis (later rounds):** unresolved prior。R2 修复了常规采纳顺序，但助手创建时间仍晚于实际窗口读取时间。
- **Minimal correction direction:** 让确认量复用依据实际取得的请求窗口边界，避免以稍后创建的助手时间代替窗口身份。

### B-07 decide 的独立选窗仍会被普通历史确认量提前触发压缩

- **Violated invariant:** I3、I6。确认量只能用于适用的窗口，不能让原本无需压缩的 TUI 请求新增后台摘要。
- **Evidence class:** reachable
- **Producer and execution path:** TUI 可直接选择主 agent `decide`。V1 在调用 `selectDecideMessages` 之前判断后台压缩；该选窗器可以只保留最新一轮，并丢弃旧上下文。R2 第 2 项对增量前驱排除了 decide，第 4 项的 85% 和 95% 判断仍允许同 provider/model 的普通助手确认量。
- **Source evidence:** `packages/opencode/src/agent/agent.ts:218-232`；`packages/tui/src/context/local.tsx:112-113`；`packages/opencode/src/session/prompt.ts:77-85,1719-1765,2254-2274,2433-2435,2464-2478`；`packages/opencode/test/session/prompt.test.ts:1763-1812`。
- **Canonical-plan evidence:** §10 第 2、4 项，§13 I1、I3，§16 第 3 项，`docs/plans/v1-token-estimate.md:111-113,140-142,175`。
- **Responsibility owner:** V1 prompt 的主动压缩资格，及其与 decide 选窗的衔接。
- **Concrete behavioral consequence:** 例如 usable 为 100,000，同模型前一请求估算 80,000、确认 96,000。前一请求正文 320,000 字符时，已确认正文率约为 3.33；下一次 decide 最新候选窗口含 207,000 个归一正文字符，估算 62,100，达到现有 60% 停止扩展条件，只需最新候选窗口。R2 仍会用此前的 96,000 提前启动后台摘要，并在实际选窗后追加错误预警。
- **Pre-R1 baseline behavior on the same path:** 旧估算 80,000 不触发两个阈值，decide 按自己的候选窗口正常发送。R2 在这个可达输入上新增了摘要请求。
- **Round basis (later rounds):** strict class。确认量接线相对固定基线引入新的错误压缩行为，R2 新纳入的 decide 回归范围没有消除该行为。
- **Minimal correction direction:** 将确认量复用限制在窗口语义连续的路径，保持 decide 既有独立选窗和当前请求硬预检的权威性。

## Non-blocking findings

- **N-03 — 行数仍是估算。** R2 已缩减为 9 个生产文件、6 个测试文件。最终新增加删除行数、样例数量及 Guard 结果留给实现审计核实。
- **N-04 — 历史回放证据的适用范围。** `docs/plans/v1-token-estimate.md:232-251` 的回放脚本直接将数值历史首项传为前驱，适合验证 Core 增量算术，不能独立证明 V1 的前驱资格。R2 已将 V1 集成断言另列，实施时应保持两类结果分开报告。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持基线行为，继续排除在当前任务之外。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 的历史引用计量保持基线行为，不纳入本轮修改。

## Rejected speculation

- 不要求新增数据库字段、持久缓存或第二套请求估算器来解决窗口身份问题。
- 不要求新增同族模型枚举、逐模型试算或跨 provider 借用。
- GIF 逻辑尺寸计量与实际动画转码属于不同责任。R2 已删除强制尺寸调整，无需扩展图片处理链。
- 不将 PDF 视觉估算视为 provider 精确计费，也不要求引入完整 PDF 渲染器。

## Release verdict

**BLOCK — R2，方案审计第 2/6 轮，全范围。**

未解决的原阻塞项：**B-04**。

本轮新增严格回归项：**B-07**。

R2 不得实施。下一修订需记录 Revision Delta，保留已经解决的行为和固定基线，完成上述两项修正后重新进行全范围独立审计。

### 第 3 轮 R3 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-08 单槽缓存被其他会话替换后，同一连续请求会重新出现估算飙升

- **Violated invariant:** I2、I3。压缩后已经建立新窗口的连续请求，应保留有效确认基数；其他会话的缓存活动不能改变该请求的计量及压缩判断。
- **Evidence class:** reachable
- **Producer and execution path:** R3 将压缩后请求的前驱资格绑定到 `cached.assistantID`。实际 `SessionPrompt.Service` 只有一个缓存槽，任意其他 Session 发布窗口都会替换它。尤其是父会话调用 Task 时，子会话通过同一个 `promptOps.prompt` 执行，直接占用该槽。父会话继续下一步时，原有窗口、助手 ID 和 DB 确认仍然有效，但读取缓存返回 `undefined`，从而失去前驱资格。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:385-396,1902-1909,1956-1959,2346-2362`；`packages/opencode/src/session/tools.ts:146`；`packages/opencode/src/tool/task.ts:254-261,301-305,335-347`；`packages/core/src/session/prompt-cache-slots.ts:22-29`；`packages/opencode/test/session/prompt.test.ts:7170-7179` 已直接验证其他 Session 替换唯一缓存条目。
- **Canonical-plan evidence:** §10 第 4 项、§14、§18、R3 Revision Delta，`docs/plans/v1-token-estimate.md:113,151,239-254,290`。
- **Responsibility owner:** V1 prompt 的请求连续性判断。`PromptWindowCache` 当前拥有转换复用和生命周期管理，缓存驻留不能成为输入计量的必要条件。
- **Concrete behavioral consequence:** 独立按基线及 R3 公式复算：同一压缩后窗口、同一模型、无可辨识同族，前驱正文 1,960,000 字符、密文 1,600,000 字符、确认 480,000 token，本轮仅增加 4,000 个正文字符。

  | 路径 | 本轮估算 |
  |---|---:|
  | Pre-R1 既有单点密度 | 480,539 |
  | R3 缓存命中，保留确认基数 | 481,000 |
  | R3 其他 Session 替换缓存后 | 591,000 |

  当 usable 为 580,000 时，缓存替换使同一请求从正常发送变为硬预检压缩。该例可以由连续 20 个近共线确认点产生，复算相对行列式为 0.000123，低于现有 0.01 门槛。且 R3 的历史回放始终传入 `hist[0]`，不会覆盖该退化路径。即使没有密文，同一缓存丢失也会使原本有效的 85% 和 95% 判断被跳过。
- **Pre-R1 baseline behavior on the same path:** 缓存失效仅使窗口重新加载和转换，DB 历史校准及旧助手阈值判断仍可使用。上述例子估算 480,539，不会触发硬预检。
- **Round basis (later rounds):** introduced by delta。R3 为解决 B-04 新增 `PromptWindowCache.Entry.assistantID`，首次使计量语义依赖跨会话共享的单槽缓存。
- **Minimal correction direction:** 将前驱确认资格与可被其他会话驱逐的转换缓存解耦，依据实际请求窗口的连续性判断，并用同一 Session 冷暖对照验证，不再叠加缓存层。

## Non-blocking findings

- **N-05 — 缓存验证命令与覆盖声明不一致。** `docs/plans/v1-token-estimate.md:191,254` 声明验证 prompt window cache，但列出的 `-t` 过滤条件只有 `background compaction|decide|preflight`，不会选中 `packages/opencode/test/session/prompt.test.ts:7061,7676,7778` 的缓存测试。应将这些现成测试纳入实际验证命令。
- **N-03 — 行数预算。** R3 预计生产代码新增与删除合计 119 行，测试约 115 行。实际预算及 Guard 合规仍由实现阶段的机械检查判定。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保留基线行为，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保留既有历史视图行为，继续排除。

## Rejected speculation

- 不要求扩大 `PromptWindowCache` 容量，不要求按 Session 新建缓存或新增数据库字段。
- 不要求维护额外的模型家族映射、逐个尝试历史模型或跨 provider 借用。
- 不要求改变 Read 图片传输、动画编码或自动缩放合同。
- 现有 PDF 估算边界不足以证明需要完整解析器或额外外部依赖。

## Release verdict

**BLOCK — R3，方案审计第 3/6 轮，全范围。**

新增阻塞项：**B-08**。此前 B-01 至 B-07 的原始反例均已解决。

R3 不得实施。下一修订应记录缓存资格调整及其冷暖行为验证，保持固定基线和既有范围，重新提交全范围独立审计。

### 第 4 轮 R4 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-09 会话级 Epoch 不能证明最近可见助手实际使用的请求窗口

- **Violated invariant:** I2、I3。压缩前的助手确认量不能重新成为压缩后窗口的总量依据。
- **Evidence class:** reachable
- **Producer and execution path:** 后台摘要预分配消息身份，主请求 A 继续使用旧窗口，随后摘要完成，A 在时间顺序上仍是较新的普通助手。下一次普通请求 B 使用新窗口，`SessionContextEpoch.prepare` 将会话的 `context_epoch.boundary` 更新为新边界。用户通过 TUI `/undo` 撤回 B，再发送请求 C。撤回只隐藏 B 及其后续消息，保留 A 和更早的后台摘要，也保留 B 写入的会话级 Epoch。此时 `lastAssistant` 与 DB 最新合格助手均为 A，而 `context_epoch.boundary === proof.boundary` 仍然成立。
- **Source evidence:** `packages/opencode/src/session/compaction.ts:829-847`；`packages/opencode/src/session/prompt.ts:1557-1563,1898-1937,2403-2408`；`packages/opencode/src/session/context-epoch.ts:52-60,91-128`；`packages/tui/src/routes/session/index.tsx:1219-1236`；`packages/opencode/src/session/revert.ts:185-228,255`；`packages/core/src/session/projector.ts:49-80,414-420`；`packages/opencode/src/session/message-v2.ts:1290-1306,1454-1457,1704-1712`。现有测试分别验证了后台摘要先于主请求完成以及撤回后的窗口重建，见 `packages/opencode/test/session/prompt.test.ts:8380-8405,6945-6990`。
- **Canonical-plan evidence:** §10 第 2–4 项、§14、§18、R4 Revision Delta，`docs/plans/v1-token-estimate.md:111-113,151,254-256,294`。
- **Responsibility owner:** V1 prompt 的前驱资格与主动压缩判断。`SessionContextEpoch` 保存最近一次组装系统上下文的边界，当前持久结构没有记录该边界对应的助手 ID。
- **Concrete behavioral consequence:** 假设 A 的旧窗口估算为 80,000、确认输入为 96,000，当前模型 usable 为 100,000。撤回 B 后，新窗口仍已压缩，R4 却会将 A 的 96,000 作为有效确认量，提前启动后台压缩并注入 85% 预警；即使当前实际请求远小于阈值也会发生。此反例不依赖字符轴是否收缩。
- **Pre-R1 baseline behavior on the same path:** 读取 A 保存的估算 80,000，该例不会触发 85% 或 95% 阈值，也不会继承 A 的确认总量。
- **Round basis (later rounds):** introduced by delta。R4 新增 `getForPrompt`，将先前由缓存判断的助手归属替换为会话级 Epoch 相等判断；撤回后两者不具备相同语义。
- **Minimal correction direction:** 让跨轮确认量复用依据候选助手实际所属的请求窗口，删除仅凭会话最近一次 Epoch 推断助手归属的逻辑，避免为撤回路径另加补偿分支。

## Non-blocking findings

- **N-03 — 行数预算。** R4 仍预计生产代码增删合计 119 行、测试约 115 行。实际预算及 Guard 合规留给实现阶段机械验证。
- **N-06 — 验证矩阵未覆盖助手身份变化。** `docs/plans/v1-token-estimate.md:254-256` 验证了旧 Epoch、新 Epoch 与缓存冷暖的组合。现有矩阵中没有“Epoch 保持不变、最近可见助手因撤回而改变”的组合。应在解决 B-09 时一并验证其行为级结果。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保留基线，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保留基线，继续排除。

## Rejected speculation

- `SessionTable.context_epoch` 确实已由既有 `selection` 查询读取，见 `packages/core/src/session/info.ts:18-24`。不以新增数据库查询为由阻塞 R4。
- `SessionContextEpoch.Stored` 已正式导出，见 `packages/opencode/src/session/context-epoch.ts:30-37`。不存在必须新增 schema 的问题。
- 不要求扩大转换缓存、增加数据库迁移、添加多种历史恢复策略或修改撤回机制。
- GIF、PDF 和 TXT 的计量范围继续限定于现有 TUI 生产链，不扩展为媒体处理或完整 PDF 解析工程。

## Release verdict

**BLOCK — R4，方案审计第 4/6 轮，全范围。**

新增阻塞项：**B-09**。此前 B-01 至 B-08 的原始反例均已解决。

R4 不得实施。下一修订需记录助手与窗口归属的修正、对应行为验证及 Revision Delta，再提交全范围独立审计。

### 第 5 轮 R5 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-10 新增的摘要身份在 TUI Fork 后仍指向源会话

- **Violated invariant:** I2、I3。已确认助手的窗口身份必须与其所属会话的实际摘要一致，不能因为历史复制而丢失有效确认基数。
- **Evidence class:** reachable
- **Producer and execution path:** TUI `/fork` 支持完整复制会话或从指定消息复制前缀。`Session.fork` 为目标会话所有消息重新分配 ID，随后通过 `SessionV1.Event.Forked` 调用 `ColdStorage.clonePrefix`。该函数复制助手数据时只重映射 `parentID`，复制压缩部件时重映射 `tail_start_id`。R5 新增的 `contextSummaryID` 会保留源会话摘要 ID，而目标会话的摘要已经使用新 ID。
- **Source evidence:** `packages/tui/src/routes/session/dialog-fork-from-timeline.tsx:24-51`；`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:347-355`；`packages/opencode/src/session/session.ts:797-823`；`packages/core/src/session/projector.ts:449-458`；`packages/core/src/storage/cold-storage.ts:372,432-449,469-478`；`packages/opencode/test/session/messages-pagination.test.ts:1511-1568`。
- **Canonical-plan evidence:** §10 第 4 项、§14、§15、R5 Revision Delta，`docs/plans/v1-token-estimate.md:114,152,163-169,301`。文件计划覆盖了新增字段的生成和读取，遗漏了现有消息 ID 重映射入口。
- **Responsibility owner:** `ColdStorage.clonePrefix`，它已持有源消息到目标消息的唯一映射，并负责复制时修正会话内部引用。
- **Concrete behavioral consequence:** 已经过压缩且存在有效同窗确认的会话被完整 Fork 后，目标助手的 `contextSummaryID` 与目标摘要 ID 必然不同。R5 会取消该助手的前驱、85% 和 95% 资格。沿用已复核的近共线样本：前驱正文 1,960,000 字符、密文 1,600,000 字符、确认 480,000 token，新增 4,000 个正文字符，同窗增量估算为 481,000，丢失前驱后为 591,000。在 usable 为 580,000 时会新增一次硬预检压缩。同时，目标助手持久保存了无法在目标会话中解析的源摘要引用。
- **Pre-R1 baseline behavior on the same path:** Fork 已重映射助手父 ID 与压缩尾部 ID，复制后的确认历史可继续参与学习。上述样本的旧密度估算为 480,539，不触发硬预检。
- **Round basis (later rounds):** introduced by delta。R5 首次增加持久化的助手摘要 ID，也由此新增了必须随 Fork 映射的消息引用。
- **Minimal correction direction:** 在现有 `clonePrefix` 消息映射处同步处理 `contextSummaryID`，复用已有 Fork 压缩测试验证目标引用和计量资格，不新增查询或缓存。

### B-11 新增公开 V1 字段缺少直接的编码合同验证

- **Violated invariant:** I6，以及 `packages/schema/AGENTS.md` 对公开合同变更的测试要求。
- **Evidence class:** contracted
- **Producer and execution path:** R5 修改 `SessionV1.Assistant`，同一 schema 经 `SessionV1.Info`、`WithParts` 和 `MessageUpdated` 进入持久事件、HTTP 消息响应及生成 SDK。现有测试只验证其他可选字段的编码和普通 HTTP 响应。
- **Source evidence:** `packages/schema/AGENTS.md:44-47,85-88`；`packages/schema/src/v1/session.ts:498-546,664-673`；`packages/schema/src/schema.ts:12-18`；`packages/core/test/util-token.test.ts:231-241`；`packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:274-286`。
- **Canonical-plan evidence:** §15、§16、§18，`docs/plans/v1-token-estimate.md:166-169,175-183,193-198`。
- **Responsibility owner:** V1 Assistant schema 的合同测试。
- **Concrete behavioral consequence:** 当前计划验证窗口判断结果和生成命令，却未明确断言新增字段在有摘要时能通过实际 V1 Assistant 编解码保留，在无摘要时编码结果省略该属性。现有 `util-token.test.ts` 的可选字段测试只检查 `SessionMessage.InputEstimate` 和 `SessionV1.StepFinishPart`，即使新增助手字段在编码时丢失，该测试仍会通过。
- **Pre-R1 baseline behavior on the same path:** V1 Assistant 尚无该属性，现有测试没有覆盖这一新增公开合同。
- **Round basis (later rounds):** introduced by delta。R5 首次扩大公开 schema 和生成类型。
- **Minimal correction direction:** 在计划已经涉及的现有 schema 往返样例中增加助手摘要 ID 的存在、保留和缺省省略断言，无需新增独立测试案例。

## Non-blocking findings

- **N-03 — 行数预算。** R5 预计包含生成物约 119 行。最终按实际 diff 和 Guard 结果判定，当前估算不单独阻塞。
- **N-07 — 持久字段表述不一致。** `docs/plans/v1-token-estimate.md:112` 仍写有“避免新增……持久字段”，而第 114、166 行已经明确增加 `contextSummaryID`。应修正文档，避免实施范围误读。
- **N-08 — 旧记录回放范围。** §18 的 4,929 点脚本直接传入 `hist[0]`，验证的是获得前驱资格后的 Core 算术。对于已有摘要但缺少新增字段的旧记录，R5 明确取消首次前驱资格；该类请求不在上述改善比例的证明范围内，实施报告应单独说明。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保留基线，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保留基线，继续排除。

## Rejected speculation

- `contextSummaryID` 使用可选 `MessageID`，现有 JSON 存储和冷数据恢复允许保留该字段。无需因此增加数据库列或历史数据迁移。
- `packages/core/src/storage/cold-codec.ts:380-393,795-821` 只抽取和恢复指定字段，未发现必须修改冷编码器的理由。
- 不要求以时间、会话 Epoch 或缓存命中再推断缺失的摘要身份，也不要求新增旧记录补偿算法。
- 不要求修改 V2 执行器、媒体转码、模型配置或引入完整 PDF 渲染依赖。

## Release verdict

**BLOCK — R5，方案审计第 5/6 轮，全范围。**

新增阻塞项：**B-10、B-11**。此前 B-01 至 B-09 的原始反例均已解决。

R5 不得实施。下一轮为默认允许的最后一轮方案审计。应在同一 canonical plan 中记录本轮发现及 Revision Delta，完成上述两项修正后提交全范围复审。

### 第 6 轮 R6 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-03 — 行数预算。** R6 的文件级估算合计约 122 行，§19 总预算估算为 119 行。用户对生产代码提出的是约 120 行的规模预期，当前差异不足以证明超出要求。实施阶段仍需按固定基线核对实际增删行数、测试样例数量及 Guard 结果。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持基线行为，继续排除在本次修改之外。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保持既有历史视图行为，继续排除。

## Rejected speculation

- 无需为缺少摘要身份证明的旧记录增加时间推断、Epoch 推断或缓存补偿算法。
- 无需新增模型家族配置表、逐模型试算、跨 provider 校准或额外数据库查询。
- 无需修改 Read 图片传输策略、冷数据编码器、数据库表或引入完整 PDF 渲染依赖。

## Requirement and traceability coverage

已重新核对原始需求、R6 全文、前五轮审计记录、Revision Delta、全部计划修改区域及其生产者和消费者。隔离工作树 HEAD 仍为 `56b17ec2645892225e3647aeb2274b7e53c4c87b`，仅有未跟踪的 canonical plan。

### R6 修订复核

| 发现 | 独立复核结果 |
|---|---|
| B-10 Fork 后摘要引用失效 | **已解决。** §10、§14、§15 明确由 `ColdStorage.clonePrefix` 复用现有 `messageMap` 映射，并在原 Fork 测试中验证目标助手引用目标摘要。 |
| B-11 V1 字段编码合同缺失 | **已解决。** §16 明确使用实际 `SessionV1.Assistant` 编解码验证字段保留及缺省省略，复用现有 schema 测试。 |
| N-07 持久字段描述矛盾 | 已修正。 |
| N-08 历史回放范围 | 已明确 4,929 点回放仅证明获得前驱资格后的数值收益，排除缺少身份证明的旧压缩记录首次请求。 |

Fork 映射已有明确的生产入口和责任模块，见 `packages/opencode/src/session/session.ts:813-823`、`packages/core/src/session/projector.ts:449-458`、`packages/core/src/storage/cold-storage.ts:372,432-449`。现有测试 fixture 已包含摘要及摘要后的普通助手，能够承载新增行为断言，见 `packages/opencode/test/session/messages-pagination.test.ts:1536-1568`。

Schema 验证路径符合 `packages/schema/AGENTS.md:44-47,85-88`，现有可选字段测试位于 `packages/core/test/util-token.test.ts:231-241`。

### 全范围覆盖

| 不变量 | 审计结论 |
|---|---|
| I1：独立密度与同族估算 | 通过。修复 `packages/core/src/util/token.ts:120-128` 的混合退化出口，保留有效拟合和明确先验。 |
| I2：连续请求与窗口身份 | 通过。确认基数独立于密度选择，助手携带实际摘要身份，覆盖后台采纳、撤回、缓存驱逐及 Fork。 |
| I3：压缩与预警 | 通过。确认输入包含缓存，限制跨模型及独立 decide 窗口复用，tail 采用独立正文与密文费率。 |
| I4：图片、PDF、TXT | 通过。共享计量入口修正 GIF 和可识别 PDF，保持 Read 规整及 TXT 单次投影合同。 |
| I5：TUI 实时计量 | 通过。统一家族参数、待发附件增量和分类权重，保持确认账本及费用边界。 |
| I6：范围、验证与交付 | 通过方案阶段门禁。已有具体测试、生成、类型检查、Guard、独立实现审计及提交步骤。 |

此前 **B-01 至 B-09** 的原始反例继续保持解决状态。R6 增量未发现新的阻塞性退化。

## Primary-path and fallback verdict

**通过。**

R6 将密度学习、请求计量、窗口资格、附件计量和 TUI 展示分别留在已有责任模块中。新增摘要身份直接表达请求所属窗口，Fork 映射沿用现有复制入口，无需额外缓存、扫描或恢复路径。

旧记录标量、全零 usage、不可解析媒体和无分类历史视图属于有实际消费依据的既有兼容行为。计划未引入新的替代成功路径，申报诊断决策面为 0%。

验证计划能够区分原始混合估算、同族密度选择、连续增量、摘要边界、Fork 引用及公开字段编码行为。实际实现质量、红绿测试、生成差异和 Guard 结果仍由实现阶段独立审核。

## Release verdict

**APPROVE — R6，方案审计第 6/6 轮，全范围。**

批准的唯一方案：`docs/plans/v1-token-estimate.md`，**Revision R6**。

本次批准允许在原样记录审计结论后，将该修订更新为：

```text
Status: approved
Revision: R6
Approved revision: R6
Implementation allowed: yes
```

本结论仅适用于上述确切方案修订。实现完成后仍须针对实际完整 diff 执行独立实现审计，通过后方可进入 verified 和提交阶段。

## 23. Implementation Evidence

### Actual Files and Diff

固定基线 56b17ec2645892225e3647aeb2274b7e53c4c87b，git diff <base> -- packages 经 git hash-object --stdin：8ca2f30f0c3ea9cdafd3766c9a3e55a1aac20044（首次提交前；最终排版清单见本节末）。

手写生产 +87/−51；V1 公共契约生成 +5/−0（SDK、OpenAPI；client 无净差异），合计 143 行，较约 120 行预期多 23。主要包含用户生产路径的旧 TUI 家族接线、窗口连续性证明及 Fork、Guard 需要的显式返回；未通过增加行长合并语句压数。测试 +118/−11，1 个新增 test，原有测试其余均为调整。

### Red-Green Test Evidence

- core util-token：共线单点 8→4，增量固定基线 37418→35600（仅删 mixed、尚未接前驱的中间结果为 43000）；V1 token/estimate 单点挡住同族，1607→1614。无同族 1014。
- V1 Assistant 显式 ID 原编码丢失，修复后含 ID，缺省省略。messages-pagination fork 原样保留源 ID→子摘要 ID。
- processor-effect 的真实 prepared：同族密度与 70000 确认基数同时可用，旧 54305 未计基数，现落入 72400–75000（含 SDK 和系统包装），provider 100 保持。prompt：把前轮估算置于两阈值以下、确认含缓存 87000，原等不到后台请求；现 85% 提醒、95% 启动及后续采纳的真实摘要 ID 都通过。compaction tail 原 undefined→保留期望消息。
- 低字节 GIF 原 1→1229，PDF 初次试验原 1→638，最终内存对照见下。TUI 原分配 2500/2500、待发 1369→4000/1000、1229，step 和 request 均 6229。
- 规则检查首次报告 7 处复杂度、2 处返回风格、1 处 fixture 断言问题；收敛成单一窗口资格和上次输入读取，删除断言压制，统一图头返回值，简化 TUI 权重。V1 类型检查曾发现 summary 名遮蔽及联合类型访问，已修复。高并发下 prompt 单例一次 3s overlap 超时，原参数隔离及完整选组均通过。Guard 中途一次工具 330s 超时；最终单独运行通过。未修改超时、hook 或门禁规则。

### R6 实现返工与验证

- B-12：PDF 计量沿用 §10.6；页标记和 Tj 字面量共用原入口。相对固定基线，attachment-token.ts 前三处 PDF hunk 与图像尺寸参数合计 +10/−5，含空行、旧注释、调用及网格复用；测试文件 PDF 净差异为 0。简单 Test 页注释场景原 641，修正 639。按追加要求撤掉新增 PDF 测试块，保留基线断言。packages/opencode 内存执行 bun -e：Token.estimateRequest 传 GPT 家族、单页 Hello、Title 为空或含 1000 个 /Type /Page 或 12000 个普通字符，同时 Tj 前分别无注释、10000 条短注释或 150 条长注释，media.pdfTokens 都为 601。只覆盖简单结构。
- B-13：面板标题和无分类计量共用 request.model.modelID。packages/tui 用 bun -e 调 computeContextData，父用户与请求分属 GPT→Kimi、Kimi→GPT，两条均无 breakdown，用户含 1024×1024 GIF；修正前附件分别 1229、1369，修正后断言 1369、1229 通过。
- B-14：prompt.test.ts 复用后台采纳、两次真实压缩再公开撤回的用例。采纳前的普通助手在原窗可用，换新摘要后失去资格，新助手匹配该摘要。撤回第二份摘要并 cleanup 后，检查前一窗口实际可见助手，补入 40000 确认及密文样本，再经 textTurn 验证真实 prepared 输入大于 40000。仅暂时去掉 prompt→process 的 previousID 交付，bun test --timeout 30000 test/session/prompt.test.ts -t "Compaction and its undo" 得 15566，失败；恢复交付后两例 2 pass，完整选组亦绿。下方内存探针另断言 ID 与输入。
- 返工后下列五组测试、Core/V1/TUI 类型检查、Guard、diff 检查和 §18 回放均重跑。HTTP 前台 Task 用例组内两次、单跑一次超出 30s；临时计时定位在父 task 等待 running，单独同参数复测 1 pass / 6 expectations，再完整同参数 52 pass。临时探针已移除。

### Verification Commands and Results

- 测试、生成命令与结果见本节第 3 轮机械验证执行记录。原显式 skip 为 compaction.test.ts:922，v2 projector disabled。
- 根目录 bun script/guard/check.ts --files packages/core/src/storage/cold-storage.ts,packages/core/src/util/attachment-token.ts,packages/core/src/util/token.ts,packages/core/test/util-token.test.ts,packages/opencode/src/session/compaction.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/prompt.ts,packages/opencode/src/token/estimate.ts,packages/opencode/test/session/compaction.test.ts,packages/opencode/test/session/messages-pagination.test.ts,packages/opencode/test/session/processor-effect.test.ts,packages/opencode/test/session/prompt.test.ts,packages/opencode/test/token/estimate.test.ts,packages/schema/src/v1/session.ts,packages/tui/src/util/context-usage.ts,packages/tui/src/util/token-accounting.ts,packages/tui/src/util/token-estimate.ts,packages/tui/test/util/token-accounting.test.ts — 0 errors / 0 hints。git diff --check 56b17ec2645892225e3647aeb2274b7e53c4c87b 通过；git diff --numstat 见上。

### Original Feedback-Loop Result

§18 真实模块回放 exit 0：switch 455125；4929、1.0705905529164357%、0.19148076885365778%、0。只对已具备前驱资格的算术样本计误差。另在 packages/opencode 运行下列 bun -e 复核输入和 ID 资格；真实采纳和撤回见上述 prompt 用例。

```ts
import {TokenEstimate} from "./src/token/estimate"
const model={id:"gpt-6.3-astra",providerID:"openai"}
const before={id:"msg_A",role:"assistant",modelID:model.id,providerID:model.providerID,agent:"build",finish:"stop",tokens:{input:1000,cache:{read:94000,write:1000}},inputEstimate:{confirmed:true,input:80000}}
const summary={id:"msg_S",summary:true}
const after={...before,id:"msg_B",contextSummaryID:summary.id}
const inputs=[TokenEstimate.windowInput(before,model,"build"),TokenEstimate.windowInput(before,model,"build",summary),TokenEstimate.windowInput(after,model,"build",summary),TokenEstimate.windowInput(before,model,"build",summary),TokenEstimate.windowInput(after,{...model,id:"gpt-6.1-sol"},"build",summary),TokenEstimate.windowInput({...after,agent:"decide"},model,"decide",summary),TokenEstimate.windowInput({...after,tokens:{input:0,cache:{read:0,write:0}}},model,"build",summary)]
console.log(inputs.map(x=>[x.previousID,x.input]))
if(inputs.map(i=>i.input).join()!=="96000,0,96000,0,0,0,80000")throw Error("adoption/undo/prior")
if(inputs.map(i=>i.previousID).join()!=="msg_A,,msg_B,,,,") throw Error("previousID")
```

### PDF 等价输入回归（B-12、B-15）

页计数先略过字面量，再匹配 /Type /Page，去掉对字典键顺序的依赖。用户将 PDF 全部代码调整限制在 15 行内。可复跑的断言随计划保存，在 packages/opencode 用 PowerShell 运行下列命令，任一不一致均退出 1。直接使用请求入口，并保留 util-token.test.ts 中原有的不透明 PDF 断言。

```powershell
bun -e @'
import {Token} from "@opencode-ai/core/util/token"
const history = Token.inputHistory([], {id:"gpt-6.3-astra",provider:"openai"})
for (const keys of ["/Type /Page /Parent 2 0 R", "/Parent 2 0 R /Type /Page"]) {
  for (const pad of ["", "%x\n".repeat(10000)]) {
    const data = btoa(`%PDF-1.4\n1 0 obj << ${keys} >> endobj\nstream\nBT (Hello)\n${pad}Tj ET\nendstream\n%%EOF`)
    const part = {type: "file", mediaType: "application/pdf", data}
    const result = Token.estimateRequest({messages: [{role: "user",content:[part]}]}, history, [])
    const actual = result.inputBreakdown.media.pdfTokens
    console.log(keys, pad.length, actual)
    if (actual !== 601) process.exitCode = 1
  }
}
'@
```

固定基线用 bun plugin 在导入 Token 前加载 git show 56b17ec264:packages/core/src/util/attachment-token.ts，四项为 1、36、1、36，exit 1。第 2 轮实现为 601、601、1、36，exit 1。当前四项均为 601，exit 0。Title 含 obj << /Type /Page 的内存样本也为 601。最终改动仅替换 1 行计页表达式，重新执行 Core util-token（11 通过）、Core 类型检查、packages/opencode 下 bun test --timeout 30000 test/token/estimate.test.ts test/util/attachment-token.test.ts（8 通过）、18 文件 Guard 和 diff --check 均通过。其余相同路径回归结果见上。

### 第 3 轮机械验证执行记录

同一工作树，执行前、生成后、各组测试后及结束时 `git diff --abbrev=10 56b17ec2645892225e3647aeb2274b7e53c4c87b -- packages | git hash-object --stdin` 均为 `8ca2f30f0c3ea9cdafd3766c9a3e55a1aac20044`。下列行从工具返回值提取，去掉终端颜色、空行，生成器列完成行与子命令。命令参数见 §18、§23；15 项均未超时或截断。完整原始输出随本轮复议交付。

```text
[.] bun ./script/generate.ts → exit=0 | [Job 1] ✅ Done! Your output is in D:\Temp\opencode\v1-token-56b17ec264\packages\sdk\js\src\v2\gen | $ bun run script/build.ts | $ bun run ./src/index.ts generate
[packages/sdk/js] bun typecheck → exit=0 | $ tsgo --noEmit
[packages/schema] bun typecheck → exit=0 | $ tsgo --noEmit
[packages/core] bun typecheck → exit=0 | $ tsgo --noEmit
[packages/tui] bun typecheck → exit=0 | $ tsgo --noEmit
[packages/opencode] bun typecheck → exit=0 | $ tsgo --noEmit
[packages/core] bun test test/util-token.test.ts → exit=0 | bun test v1.4.4 (38afee6c8) |  11 pass |  0 fail |  159 expect() calls | Ran 11 tests across 1 file. [715.00ms]
[packages/tui] bun test test/util/token-accounting.test.ts test/util/token-estimate.test.ts test/context-usage.test.ts → exit=0 | bun test v1.4.4 (38afee6c8) |  47 pass |  0 fail |  528 expect() calls | Ran 47 tests across 3 files. [7.46s]
[packages/opencode] bun test --timeout 30000 test/session/prompt.test.ts -t "background compaction|decide|preflight|prompt window cache|2048-turn prefix|Compaction and its undo" → exit=0 | bun test v1.4.4 (38afee6c8) |  20 pass |  164 filtered out |  0 fail |  120 expect() calls | Ran 20 tests across 1 file. [70.04s]
[packages/opencode] bun test --timeout 30000 test/server/httpapi-public-openapi.test.ts test/server/httpapi-session.test.ts → exit=0 | bun test v1.4.4 (38afee6c8) |  52 pass |  0 fail |  388 expect() calls | Ran 52 tests across 2 files. [198.20s]
[packages/opencode] bun test --timeout 30000 test/token/estimate.test.ts test/session/processor-effect.test.ts test/session/message-v2.test.ts test/session/messages-pagination.test.ts test/session/compaction.test.ts test/image/image.test.ts test/tool/read.test.ts → exit=0 | bun test v1.4.4 (38afee6c8) | test\session\messages-pagination.test.ts: | goal-query-scale repetition=1 small_p95_ms=2.37 large_p95_ms=1.30 delta_ms=-1.06 | goal-query-scale repetition=2 small_p95_ms=2.54 large_p95_ms=1.54 delta_ms=-1.00 | goal-query-scale repetition=3 small_p95_ms=1.60 large_p95_ms=1.68 delta_ms=0.08 | goal-query-scale median small_p95_ms=2.37 large_p95_ms=1.54 delta_ms=-0.83 |  365 pass |  1 skip |  0 fail |  1493 expect() calls | Ran 366 tests across 7 files. [228.05s]
[packages/opencode] bun -e (PDF) → exit=0 | /Type /Page /Parent 2 0 R 0 601 | /Type /Page /Parent 2 0 R 30000 601 | /Parent 2 0 R /Type /Page 0 601 | /Parent 2 0 R /Type /Page 30000 601
[.] git diff --check <base> -- (§23) → exit=0 | warning: in the working copy of 'packages/sdk/js/src/v2/gen/types.gen.ts', LF will be replaced by CRLF the next time Git touches it | warning: in the working copy of 'packages/sdk/openapi.json', LF will be replaced by CRLF the next time Git touches it
[packages/opencode] bun -e (§18) → exit=0 | switch 455125 | 4929 1.0705905529164357 0.19148076885365778 0
[.] bun script/guard/check.ts --files (§23) → exit=0 | [guard] files · 18 个文件 · 0 个错误 · 0 个提示
```

### Actual Secondary and Replacement Path Inventory

§11 同一分类，新增替代路径 0，诊断面 0%。旧缺项 scalar、未确认估计、不可测媒体估算延续既有合同；删除 mixed、尾部密文按正文、确认后盲读预估、可见 PDF/GIF 按字节估计及 TUI 等权分摊。现有 Read 传输约束不变。

### Remaining Unverified Items

无外部模型请求；PDF 页和视觉估算缺真实确认样本，未声称线上计费精度。既有已压缩老助手没有摘要身份的首请求不使用前驱总量。未触碰 V2 专用路径与主工作树并行改动。

### 提交门禁排版核对

首次 git commit --only 通过依赖检查，在 commit-msg 的 added-line-length 被拒。§23 的原始记录对应排版前审计树 1a0bcac952ab2dd05a6ff0d73ee724c9f9537257。仅对命中的 6 处换行和缩进：Fork 映射、GIF 宽高、windowInput 参数、Assistant 夹具、processor 调用参数、TUI 测试模型。PDF 仍为 +10/−5。排版后 packages 摘要（git diff --abbrev=10 56b17ec2645892225e3647aeb2274b7e53c4c87b -- packages | git hash-object --stdin）：7e373bd52d08fee1ddcf7dd88924557ad7b1e7e3。最终相对固定基线的 20 文件清单如下（手写生产 +97/−51，生成 +5/−0，合计 153 行；测试 +121/−10，合计 131 行，新增一例）。超出约 120 行的生产预期 33 行，含 10 行分行。

```text
3	0	packages/core/src/storage/cold-storage.ts
19	8	packages/core/src/util/attachment-token.ts
16	8	packages/core/src/util/token.ts
23	2	packages/core/test/util-token.test.ts
1	1	packages/opencode/src/session/compaction.ts
4	2	packages/opencode/src/session/processor.ts
7	14	packages/opencode/src/session/prompt.ts
24	3	packages/opencode/src/token/estimate.ts
9	2	packages/opencode/test/session/compaction.test.ts
5	3	packages/opencode/test/session/messages-pagination.test.ts
20	1	packages/opencode/test/session/processor-effect.test.ts
34	2	packages/opencode/test/session/prompt.test.ts
3	0	packages/opencode/test/token/estimate.test.ts
1	0	packages/schema/src/v1/session.ts
1	0	packages/sdk/js/src/v2/gen/types.gen.ts
4	0	packages/sdk/openapi.json
8	7	packages/tui/src/util/context-usage.ts
10	5	packages/tui/src/util/token-accounting.ts
4	3	packages/tui/src/util/token-estimate.ts
27	0	packages/tui/test/util/token-accounting.test.ts
```

以 git write-tree 记录两棵工作树，git diff -U0 比较上述 6 处的全部非空白字符；TypeScript createSourceFile 比较节点 kind、子树和字面量，Bun.Transpiler 开启 minifyWhitespace 比较结果，均一致。普通打印保留数组换行，直接比较 SourceFile.text 也包含原始缩进。重验 Core 和 V1 类型、Core util-token 11 例、TUI token-accounting 15 例、V1 Fork 与 processor 选组 2 例、git diff --cached --check 通过；bun script/guard/check.ts --staged 19 文件 0 错误 0 提示，stagedSize 返回 {"hits":[],"notes":[]}。

## 24. Implementation Audit Record

### R6 实现第 1 轮 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-12 PDF 将元数据和无关注释计入可见内容，单页文件可以被估成 600K

- **Violated invariant:** I4。可识别的 PDF 页面预算应对无关填充保持稳定。
- **Evidence class:** reachable
- **Producer and execution path:** TUI 粘贴本地 PDF 或执行 Read → V1 文件投影 → `onRequestPrepared` → `Token.estimateRequest` → `AttachmentToken.estimateAttachment` → `pdfTokens` → V1 硬溢出预检。两个入口都能传递原始 PDF 字节。
- **Source evidence:** `packages/tui/src/component/prompt/local-attachment.ts:25-47`、`packages/opencode/src/tool/read.ts:503-555`、`packages/opencode/src/session/message-v2.ts:648-664,687-701`、`packages/core/src/util/attachment-token.ts:233-255`、`packages/core/src/util/token.ts:235-246,291-292`、`packages/opencode/src/session/processor.ts:1266-1271`。
- **Canonical-plan evidence:** `docs/plans/v1-token-estimate.md:86,118,182,207`，§7 I4、§10 第 6 项、§16、§18。
- **Responsibility owner:** Core `AttachmentToken.pdfTokens`。
- **Concrete behavioral consequence:** 当前实现对整个解码文件匹配 `/Type /Page`，并将 `Tj` 指令间的空白一起计入文本。使用包含 Catalog、Pages、单个 Page、Helvetica 内容流、Info 和有效 xref/trailer 的单页 PDF，在内存中提取当前源码的正则并复算，得到以下结果：

  | 可见内容均为单页 Hello | 文件字节数 | 基线 token | 当前 GPT token |
  |---|---:|---:|---:|
  | Title 为 12,000 个普通字符 | 12,645 | 15 | 603 |
  | 等长 Title 为 1,000 次 `/Type /Page ` | 12,645 | 15 | **600,603** |
  | `Tj` 前插入 150 行等长注释，总计 30,000 字节 | 30,648 | 37 | 640 |
  | `Tj` 前插入 10,000 行短注释，总计 30,000 字节 | 30,648 | 37 | 3,103 |

  第一组中，PDF 页树和页面内容完全相同，元数据却制造了 1,000 个虚假页面，足以触发错误压缩。第二组证明注释消除后残留的换行仍进入计量。上述结果来自源码算法内存探针，未直接运行 Bun 仓库模块。

  当前 `packages/core/test/util-token.test.ts:310-316` 仅覆盖页面对象前的整行注释，无法捕获这两个反例。
- **Pre-R1 baseline behavior on the same path:** `attachment-token.ts` 原先按编码长度 `/1100` 计量，两组等长对照分别保持 15 和 37，均不会因元数据内容或注释分行方式产生差异。
- **Round basis (later rounds):** 实现审计首轮；当前 diff 引入的行为回归。
- **Minimal correction direction:** 在现有 PDF 计量入口限制页面识别和文本计量的有效范围，只统计真实页面结构与可见文本，复用现有测试补充等价 PDF 对照，避免引入第二套解析路径。

### B-13 `/context` 无分类分支使用父用户模型，可能与实际请求模型不一致

- **Violated invariant:** I5。TUI 附件计量应使用当前请求实际模型的家族。
- **Evidence class:** reachable
- **Producer and execution path:** TUI `/compact` 传入当前选择的模型 → `SessionCompaction.createMarker` 保存该模型 → compaction agent 可选择独立模型并先发布摘要助手 → `Session.request.model` 从实际助手投影 → prepared 分类尚未到达时，`computeContextData` 按本地消息重建附件分类。
- **Source evidence:** `packages/tui/src/routes/session/index.tsx:1181-1206`、`packages/opencode/src/session/compaction.ts:429-432,483-513,715-735`、`packages/opencode/src/session/prompt.ts:1639-1659`、`packages/core/src/session/info.ts:117-119,209-221,237-244`、`packages/tui/src/util/context-usage.ts:988-997,1110-1136,1173-1178,1226`。
- **Canonical-plan evidence:** `docs/plans/v1-token-estimate.md:87,119,147,183`，§7 I5、§10 第 7 项、§13、§16。
- **Responsibility owner:** TUI `computeContextData` 的窗口模型接线。
- **Concrete behavioral consequence:** `computeContextData` 的模型名称优先采用 `session.request.model.modelID`，新增的附件计量却直接采用 `modelInfo.modelID`，后者来自父用户或本地模型选择器。两者确实可以不同，已有 `packages/opencode/test/session/prompt.test.ts:1104-1124` 覆盖独立摘要模型配置。

  例如，父用户选择 GPT，摘要助手使用 Kimi，窗口内保留一张 1024×1024 PNG。分类尚未到达时，面板显示 Kimi，却按 GPT 网格计入 1,229，实际 Kimi 网格应为 1,369。该偏差影响附件分类及占用图。

  新增的 `packages/tui/test/util/token-accounting.test.ts:314-338` 验证了待发媒体路径；既有 `packages/tui/test/context-usage.test.ts:1215-1236` 使用已有 breakdown，绕过了本次修改的无分类重建结果。
- **Pre-R1 baseline behavior on the same path:** 原 `estimateFileToken` 不传家族，采用通用网格；该例为 1,369，与 Kimi 网格一致。当前接线在这条路径上引入了错误的 GPT 家族。
- **Round basis (later rounds):** 实现审计首轮；当前 diff 引入的行为回归。
- **Minimal correction direction:** 让无分类附件重建复用面板已有的实际请求模型身份，并通过 `computeContextData` 验证父用户模型与请求模型不同的场景。

### B-14 连续请求的前驱交付和真实摘要撤回缺少行为敏感验证

- **Violated invariant:** I2、I3，以及已批准 R6 的 §16、§18 验证合同。
- **Evidence class:** contracted
- **Producer and execution path:** `SessionPrompt.runLoop` 从实际可见窗口选择最近助手和摘要 → `windowInput` 决定前驱资格 → `handle.process` 交付 `previousID` → processor 匹配 DB 确认点 → Core 计算增量。撤回后，`SessionRevert.cleanupCurrent` 隐藏指定消息及后续消息，下一轮重新选择可见助手。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1918-1937,2243-2244,2293-2297,2491-2494`、`packages/opencode/src/token/estimate.ts:49-63`、`packages/opencode/src/session/processor.ts:1244-1256`、`packages/opencode/src/session/revert.ts:185-228`；测试见 `packages/opencode/test/session/prompt.test.ts:6945-6990,8300-8325`、`packages/opencode/test/session/processor-effect.test.ts:875-905`。
- **Canonical-plan evidence:** `docs/plans/v1-token-estimate.md:180-189,265-267,620-631,914-925`；`.opencode/policy/first-principles-engineering.md:326-328,529-538`。
- **Responsibility owner:** V1 prompt 与 processor 的行为验证。
- **Concrete behavioral consequence:** 当前验证分别存在三个缺口：
  1. processor 测试手工传入 `previousID: previous.id`，绕过真实 prompt 的前驱交付。
  2. 后台采纳测试只断言新助手保存了 `contextSummaryID`；既有撤回测试只断言恢复的消息正文。
  3. §23 探针手工构造 `before`、`after`，所谓撤回是再次以相同参数调用 `windowInput(before, model, "build", summary)`。最终断言只比较 `input`，未检查 `previousID`。

  因此，即使漏掉 `prompt.ts:2493` 的前驱交付，新增断言与 §23 探针仍可通过。§18 的历史回放也直接传入 `hist[0]`，无法发现这一断线。此处恰好是 R6 为防止连续请求重新虚高而新增的关键生产连接。
- **Pre-R1 baseline behavior on the same path:** 基线没有该前驱交付机制，连续请求按整份载荷重新估算。旧测试验证的摘要正文恢复行为在基线上已经存在，无法区分新增的窗口计量资格。
- **Round basis (later rounds):** 实现审计首轮；已批准的验证合同尚未完整执行。
- **Minimal correction direction:** 复用现有后台采纳及撤回 fixture，以真实助手验证采纳前、采纳后、撤回后的前驱资格，并让连续请求断言能捕获 prompt 未交付前驱的情况。

## Non-blocking findings

- **N-03 — 修改规模。** 独立核对 `git diff --numstat`：手写生产代码 +86/−50，机械生成 +5/−0，合计 **141 行**；测试 +98/−10，合计 **108 行**，新增一个独立测试。生产代码超过约 120 行的预期 21 行。用户描述的是规模预期，当前差额本身不构成阻塞。
- **N-09 — 红灯记录应区分固定基线与中间实现。** `docs/plans/v1-token-estimate.md:896` 记录增量 `43000→35600`。按 `packages/core/test/util-token.test.ts:92-95` 的固定样本，pre-R1 混合密度算法结果为 37,418；43,000 对应删除 mixed 后尚未接入前驱的中间行为。两者都能使目标断言变红，建议记录各自对应的版本。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持原有行为，继续排除在本次 TUI→V1 任务之外。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 的历史重建仍可能额外计算文件引用。该行为与基线一致，普通 V1 上传路径已排除重复文件投影，继续保留为后续事项。

## Rejected speculation

- 不要求完整 PDF 渲染器、额外依赖、外部解析程序或多套解码器。
- 不要求新的模型家族配置表、跨 provider 样本、逐模型试算或额外数据库查询。
- 不要求为旧助手缺少摘要身份的情况增加缓存推断、时间推断或 Epoch 补偿。
- 不要求修改 Read 的图片传输限制、动画策略、数据库结构或 V2 专用入口。
- Git status 中额外的 Client、SDK 生成文件标记已通过净 diff 核对，未发现额外内容修改。

## Release verdict

**BLOCK — R6，实施审计第 1/3 轮，全范围。**

本次判决针对确切的 packages diff：

`4fcbde445e25f84db5aa67dcc6b475e7f20d9fa1`

阻塞项为 **B-12、B-13、B-14**。在原批准职责范围内完成返工、补齐行为验证并重新执行机械检查后，须对完整实际 diff 进行下一轮独立实施审计。当前不得进入 `verified` 或提交阶段。

### R6 实现第 2 轮 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

### B-12 PDF 计量仍会把可读页面退回编码长度估算

- **Violated invariant:** I4。相同可见页面应对无关填充保持稳定。
- **Evidence class:** reachable
- **Producer and execution path:** TUI 本地 PDF 或 Read → V1 消息投影 → prepared 请求 → `Token.estimateRequest` → `AttachmentToken.pdfTokens` → 硬溢出预检。
- **Source evidence:** `packages/tui/src/component/prompt/local-attachment.ts:25-47`、`packages/opencode/src/tool/read.ts:508-555`、`packages/core/src/util/attachment-token.ts:233-238`、`packages/core/src/util/token.ts:235-246,291-292`、`packages/opencode/src/session/processor.ts:1266-1271`。
- **Canonical-plan evidence:** `docs/plans/v1-token-estimate.md:94,126,154,190,912`。
- **Responsibility owner:** Core `AttachmentToken.pdfTokens`。
- **Concrete behavioral consequence:** 上轮的两个具体反例已经修正：普通 Title 中的 `/Type /Page` 和 `Tj` 前的注释分别得到稳定的 601。但新正则要求 `/Type` 必须是对象字典的第一个键。仅调整合法页面字典的键顺序，即可使同一份可读 PDF 重新走 `/1100`。

  独立使用当前源码的正则，对具有完整页树、内容流及有效 xref 的单页 PDF 进行内存复算：

  | 页面字典起始内容 | 无额外注释 | 增加 30,000 字节无关注释 |
  |---|---:|---:|
  | `<< /Type /Page /Parent 2 0 R` | 601 | 601 |
  | `<< /Parent 2 0 R /Type /Page` | 1 | 37 |

  两者打开后都是同一页 Hello，页面结构均未压缩。第二种字典顺序使现有可读结构失去计量资格。此外，当前全文件匹配仍可将 Title 中的 `obj << /Type /Page` 当作页面；等长 Title 对照仍可产生 601 与 600,601 的差异。

- **Pre-R1 baseline behavior on the same path:** 原实现按编码长度计算，两个字典顺序结果相同。当前实现新增了对字典键顺序的依赖，原先对无关填充的敏感性在第二条路径上继续存在。
- **Round basis (later rounds):** unresolved prior / introduced by delta。上轮反例部分解决，本轮新增的对象前缀限制引入了新的可读页面退化。
- **Minimal correction direction:** 在现有 PDF 入口简化页面结构识别，使其不依赖字典键顺序，避免通过不断追加特殊情况扩张解析逻辑。

### B-15 返工移除了已批准的可读 PDF 回归断言

- **Violated invariant:** I4、I6；R6 §13、§16 的等价 PDF 行为验证。
- **Evidence class:** contracted
- **Producer and execution path:** `Token.estimateRequest` 接收实际 PDF 媒体载荷，公开返回 `inputBreakdown.media.pdfTokens`；该返回值能够直接区分按页估算和编码长度估算。
- **Source evidence:** `packages/core/test/util-token.test.ts:309-319`、`packages/opencode/test/token/estimate.test.ts:61-78`、`packages/opencode/test/util/attachment-token.test.ts:7-23`、`packages/tui/test/util/token-estimate.test.ts:19-20`。
- **Canonical-plan evidence:** `docs/plans/v1-token-estimate.md:154,181,190-193,912`；`.opencode/policy/first-principles-engineering.md:326-328,379-381,529-538`。
- **Responsibility owner:** Core 请求计量行为测试。
- **Concrete behavioral consequence:** 上轮 `util-token.test.ts` 中可识别页面及等价填充的两条断言已被删除。当前保留的 PDF 计量测试全部使用重复字符等无可读页面的载荷，只能证明旧 `/1100` 合同仍有效。即使删除整个新增 PDF 计量逻辑，这些断言依然可以通过。§23 记录的内存实验没有提供可独立执行的完整脚本，无法替代已批准的行为验证。
- **Pre-R1 baseline behavior on the same path:** 现存的 PDF 断言在固定基线上已经通过，无法暴露本任务确认的可读 PDF 估算问题。
- **Round basis (later rounds):** introduced by delta。相对上轮实际实现，本轮删除了行为敏感的测试覆盖。
- **Minimal correction direction:** 在现有媒体测试中保留最小的等价 PDF 行为断言，无需新增独立测试样例或生产分支。

## Non-blocking findings

- **N-03 — 修改规模。** 实测手写生产 +87/−51，生成物 +5，合计 **143 行**；测试 +118/−11，合计 **129 行**，新增一个独立样例。PDF 相关三个 hunk 合计 +10/−5。生产总量超过约 120 行的规模预期，当前未因行数单独阻塞。
- **N-09 — 已解决。** `docs/plans/v1-token-estimate.md:904` 已正确区分固定基线的 37,418、中间实现的 43,000 和最终结果 35,600。
- **N-10 — 验证记录格式。** `docs/plans/v1-token-estimate.md:940` 的代码块结束标记与最后一条 TypeScript 语句位于同一行，应单独换行，方便直接复跑。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持基线行为，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保持既有显示行为，普通 V1 上传路径仍只投影一次正文。

## Rejected speculation

- 无需引入完整 PDF 渲染器、额外依赖、外部转换程序、多个解析器或逐模型 PDF 策略。
- 无需新增模型家族表、时间推断、Epoch 推断、额外缓存或数据库查询。
- 无需扩大 Read 图片传输策略、V2 专用路径或网络请求范围。
- 未将仅有换行归一化提示、实际无净差异的生成文件列为超范围改动。

## Release verdict

**BLOCK — R6，实施审计第 2/3 轮，全范围。**

- **已解决：** B-13、B-14。
- **仍阻塞：** B-12。
- **本轮新增阻塞：** B-15。

本次判决仅适用于已核对的实际 diff `80aa294dd1801d5d09df34e02d9cf8c37034af13`。剩余一次常规实施复审。返工应集中在现有 PDF 计量入口及其最小行为验证，其他已通过的生产路径无需扩展。当前不得进入 `verified` 或提交阶段。

### R6 实现第 3 轮 full-scope · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-03 — 修改规模。** 固定基线下，手写生产代码 +87/−51，机械生成 +5，合计 **143 行**；测试 +118/−11，合计 **129 行**，新增一个独立样例。PDF 相关改动为 +10/−5。规模差异不单独阻塞。
- **N-09、N-10 — 已解决。** 固定基线与中间实现的红灯数字已分别记录，验证脚本的 Markdown 代码块也已修正。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持基线行为，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保持基线行为，普通 V1 上传路径仍只投影一次正文。

## Rejected speculation

- 不要求完整 PDF 解析器、外部转换程序、第三方依赖或针对复杂 PDF 格式继续增加判断。
- 不要求新增模型表、逐模型试算、缓存恢复、额外数据库查询或其他估算路径。
- 不扩大 Read 图片传输、V2 专用入口及无关生产模块的修改范围。

## Release verdict

**BLOCK — R6，实施审计第 3/3 轮，全范围。**

B-12、B-13、B-14、B-15 均已解决，当前实现没有剩余的阻塞性代码发现。

唯一未闭合的放行条件是机械验证证据。需要提供与本次确切 diff 对应的测试、类型检查、生成、Guard 和原始反馈回放的可核验执行结果。

**无需继续修改 PDF 或其他生产代码。** 常规实施审计轮次已用完，在验证证据闭合前保留该放行条件为 Open decision，不进入 `verified` 或提交阶段。

### R6 实现第 3 轮 full-scope 证据复议 · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-03 — 修改规模。** 手写生产代码 +87/−51，生成物 +5，合计 143 行；测试 +118/−11，合计 129 行，新增一个独立样例。PDF 相关改动合计 15 行。维持非阻塞分类。
- **N-09、N-10 — 已解决。** 原始基线数字和验证脚本格式已修正。

## Follow-up

- **F-01 — V2 独立预警。** `packages/core/src/session/runner/llm.ts:381-390` 保持基线行为，继续排除。
- **F-02 — 旧 TUI 无分类记录的 TXT 引用。** `packages/tui/src/util/context-usage.ts:435-443,474-477` 保持基线行为，继续排除。

## Rejected speculation

无需继续扩展 PDF 解析、媒体规整、模型配置、缓存或其他估算路径。

## Requirement and traceability coverage

本次为实施审计第 3 轮的证据复议。已重新核对原始需求、R6 方案、完整实际差异、此前判决和新增机械验证记录。

独立 Git 检查确认：

- 固定基线：`56b17ec2645892225e3647aeb2274b7e53c4c87b`
- 当前修订与批准修订：R6 / R6。
- 实际 packages diff：`8ca2f30f0c3ea9cdafd3766c9a3e55a1aac20044`。
- 全部 20 个净差异文件、55 个 diff hunk 与上次审计一致。
- `git diff --check` 通过。

| 不变量 | 最终结论 |
|---|---|
| I1 独立密度与同族选择 | 通过 |
| I2 连续计量、摘要身份及 Fork | 通过 |
| I3 确认输入、预警及压缩 | 通过 |
| I4 图片、PDF、TXT | 通过 |
| I5 TUI 实时计量与分类 | 通过 |
| I6 范围、Guard 及验证 | 通过 |

**B-12、B-13、B-14、B-15 均维持已解决。**

## Primary-path and fallback verdict

**通过。**

自身密度、同族密度和必要先验保持统一估算语义。连续请求确认基数、附件计量和 TUI 分类均由原有责任模块承担。未引入竞争实现、新增替代成功路径或额外持久化机制。

## Code quality verdict

**通过。**

已将本轮提供的原始命令输出与 `docs/plans/v1-token-estimate.md:804-824` 的执行记录、仓库脚本、测试入口和独立复算的 diff 摘要交叉核对。此前唯一未闭合的机械验证条件现已满足。

| 验证项 | 结果 |
|---|---:|
| SDK、Client、OpenAPI 生成 | exit 0，生成前后 diff 一致 |
| 五个包的类型检查 | 全部 exit 0 |
| Core | 11 通过 |
| TUI | 47 通过 |
| V1 Prompt 选组 | 20 通过 |
| HTTP 公开合同及 Session | 52 通过 |
| V1、压缩、附件及 Read 回归 | 365 通过，1 个既有跳过 |
| **测试合计** | **495 通过，0 失败，1 跳过，2,688 次断言** |
| Guard | **18 个文件，0 错误，0 提示** |
| PDF 等价输入验证 | 四组均为 601 |
| 原始模型切换回放 | **455,125** |
| 4,929 点历史回放 MAPE | **1.07059% → 0.19148%** |
| 新增跨越 580K 阈值 | **0** |

既有跳过项已核实为 `packages/opencode/test/session/compaction.test.ts:922-923` 的 V2 projector disabled 场景。Guard 文件清单完整覆盖全部 18 个手写修改文件。

本次复议核验了执行记录及原始输出，独立执行的命令限于只读 Git 检查。

## Release verdict

**APPROVE — R6，实施审计第 3/3 轮，全范围，机械验证证据复议通过。**

此前的 Open decision 已闭合，无剩余阻塞项。

批准对象：

- Canonical plan：`docs/plans/v1-token-estimate.md`
- Approved revision：`R6`
- Actual packages diff：`8ca2f30f0c3ea9cdafd3766c9a3e55a1aac20044`

本判决取代同轮此前因机械验证证据不足作出的 `BLOCK` 判决。

允许主执行者按原文记录本次独立审计结论，将状态更新为 `verified`，随后按已授权流程完成隔离提交并执行正常提交门禁。

### R6 实现第 3 轮 full-scope 排版核对 · ses_d48f86523ffeQKkFZD8w3fFNr3

## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-03 — 修改规模。** 排版后手写生产代码 +97/−51，生成物 +5，合计 **153 行**；测试 +121/−10，合计 **131 行**，新增一个独立样例。PDF 相关改动仍为 +10/−5。生产代码增加的 10 行均来自 Guard 要求的分行，维持非阻塞分类。
- **N-11 — 审计记录同步。** 当前 `docs/plans/v1-token-estimate.md` 的 Git 状态为 `AM`，最新排版核对记录位于工作树，暂存区仍保存此前版本。最终提交应包含最新审计记录，并保留原判决及其对应摘要。

## Follow-up

维持 F-01、F-02 的既有分类，未发现新增后续事项。

## Rejected speculation

无需因本次排版调整重新设计计量逻辑、增加 PDF 判断、扩大测试范围或修改 Guard 规则。

## Requirement and traceability coverage

独立核对两棵 Git 树、当前暂存区、工作树及固定基线的全部 20 个实际差异文件、55 个 diff hunk。

两棵树之间只有以下六处排版变化：

| 文件 | 变化 |
|---|---|
| `packages/core/src/storage/cold-storage.ts:440-442` | Fork 摘要映射分行 |
| `packages/core/src/util/attachment-token.ts:259-263` | GIF 宽高读取分行 |
| `packages/core/test/util-token.test.ts:242-244` | Assistant 夹具字段分行 |
| `packages/opencode/src/token/estimate.ts:49-54` | `windowInput` 参数分行 |
| `packages/opencode/test/session/processor-effect.test.ts:893-894` | 调用参数分行 |
| `packages/tui/test/util/token-accounting.test.ts:316-317` | 模型字段分行 |

逐处核对确认非空白字符完全一致，未改变表达式、控制流、类型、测试输入或断言。提供的 TypeScript 语法树及 Bun 转译一致性结果与实际差异相符。

R6 方案主体及 I1–I6 保持不变，B-12 至 B-15 维持已解决。

## Primary-path and fallback verdict

**通过。**

本次排版没有增加生产决策、替代成功路径、兼容逻辑或诊断分支。原审计的主路径判决保持有效。

## Code quality verdict

**通过。**

已直接读取首次提交被拒的 Guard 原始日志，确认六个 `added-line-length` 错误与上述六处调整一一对应。

`script/guard/check.ts:661-666` 表明单独执行 `--staged` 会跳过需要提交信息的规模检查；本次提供的独立 `stagedSize` 执行结果补齐了这项验证。

| 检查 | 结果 |
|---|---|
| 首次提交门禁 | 6 个平均行长错误，已定位 |
| 排版后 Guard staged | 19 个文件，0 错误，0 提示 |
| `stagedSize` | `{"hits":[],"notes":[]}` |
| `git diff --cached --check` | 独立复核通过 |
| 当前暂存区与排版后 Git 树 | 独立复核无差异 |
| 当前工作树与暂存区 packages 摘要 | 独立复核一致 |

## Release verdict

**APPROVE — R6，实施审计第 3/3 轮原判决维持，提交门禁排版等价性核对通过。**

独立复算确认以下对象关系：

| 对象 | Git 标识 |
|---|---|
| 固定基线 | `56b17ec2645892225e3647aeb2274b7e53c4c87b` |
| 原审计树 | `1a0bcac952ab2dd05a6ff0d73ee724c9f9537257` |
| 原审计 packages 摘要 | `8ca2f30f0c3ea9cdafd3766c9a3e55a1aac20044` |
| 排版后暂存树 | `de5d89fd9559a6f61acf5f05e29aea0d593cbde5` |
| **最终 packages 摘要** | **`7e373bd52d08fee1ddcf7dd88924557ad7b1e7e3`** |

本次属于同一判决的排版等价性记录核对，未发生实质性实现修订，不新增审计轮次。

最终 packages 摘要对应的实现与原批准实现语义一致。允许保留 `verified` 状态，补齐本次记录后，使用正常提交门禁重新执行已授权的隔离提交。
