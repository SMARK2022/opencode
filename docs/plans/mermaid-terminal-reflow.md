# Canonical Implementation Plan: TUI Mermaid 按可用列宽排版

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原文（§1）和 docs/guides/workflow.md
>
> Implementation allowed: no further material changes
>
> Last updated: 2026-12-21
>
> Target: verified-implementation-and-commit
>
> Baseline: f4adeafedc74f00fe2a7d3376ea415f6794cf3b5

这是唯一实施规格。基线为首次 Mermaid 修改前的 HEAD。保留之后独立提交 81b6d24d7b5efd7af7afb1d033dc833832ab9552 的 OpenTUI 升级；本任务仅在其上追加 Mermaid 差异。既有工作区草稿无审批效力。

## 1. Verbatim Requirement

本会话用户关于实现和验收的原话。原始图表输入来自用户给出的本地库消息 msg_2923d22cb001F8Ni2oUo4uNfs9，图表内容不写入版本库。流程原文见上列 workflow，目标和约束按本轮用户消息执行。

> 检查一下为什么这个 Markdown 代码块没有生效，这怎么回事儿。必要的话你可以看一下这个下面的数据库，我授权你阅读本底的任何文件。
>
> 1. Echo Request：上行数据 A<br/>ID 使用外部映射值，Seq 固定为 0  我发现一个问题，他这地方解析好像BR没有解析出来。只是按理来讲BR应该解析成换行的，他这地方直接是这样了。你看这怎么回事，是包的问题还是说我们自己实现的问题。
>
> 大概需要修改多少行呢？然后同时你看一看这个，你看一看我们历史中数据库中所有使用 Mermaid 的这些内容，你看一看他们都使用过什么。当然你不需要去管这个没有加护栏的，加护栏的但是可能有的时候显示的时候没有完整显示。就你可以完整每一个都看一看，它可能有很多特性都没有支持，你看一下都缺什么特性。
>
> 当前能不能这样搞，就是按照我的理解，它即便是有的时候显示的这个行，就是一行，每一行的列数显示不完，但按照我的理解，它又没有言令限制说不能换行，那就不能加上自动换行机制吗。
>
> 当前你好像没有给我有效的一个自动换行机制，到底是如何自动换行。能够去根据这个，就是按照我的理解，像是那种 Word呀，它们都能有一个功能，叫做根据这个图像，对，根据这个画布尺寸自动调整表格列，的列宽等等一些东西。然后还有是根据内容自动调整列宽。但是你现在你没有告诉我你怎么调整，以及你如果去拆分行的话，你怎么去拆。按照我的理解，你这很容易会遇到一些，比如你拆的时候，你拆得过机，全部把它拆怎么怎么样。我希望说你能不能看一看当前这种根据一个有效的一个可用的一个宽度去进行一个自适应的一个拆分。你看一下这个自适应拆分应该是怎么样的机制。回答的时候请你尊重用户的精力，不要去回答过多内容，最多回答两屏幕即可。你常见的回答的数量经典就是五六屏幕，我希望你改成两屏幕。
>
> 你没有给出有效算法，你还在盯上建议建议建议，你还是结尾菜单。你根本就没有实测，你没有去测试。而且就很奇怪，什么叫每一例？那消息只可能是这样的场景吗？那不可能只有这样的场景啊。之前都已经发，我跟你说过好多次了，他还有别的场景的那些那些那些那些那些 Mermaid 的图。你怎么能做到你所生成的东西呢？就比如这些内容，你根本就没有有效思考，请你给出，比如你直接去排版，并且按照字符级别去为我输出，它到底渲染成什么样子，还是怎么样。
>
> 我要的是在指定宽度下的。你所生成的什么建议那种算法的。
>
> 我不要被压缩的，也就是我不要它只显示原码的，我也不要超宽度的。
>
> 这什么鬼呀，怎么就两种图呢？你就不能全部的图都一致吗？就不能是一个 unified的一个框架吗？那比如说用户在创建这个模型在创建一个新的图，那你这不又自动坏了。
>
> 不要光说不做，你可以先做一个相应的 patch，然后去测试测试，测试不同图形。
>
> 我认为最终不应该退化到编号模式，因为即使退化到相应的编号模式，你甚至都不如源码模式。同时你再看一下，看一下它为什么80列，或者说200列还这么多触发编号模式的。我认为这是有问题的，我认为120列就不应该存在任何触发编号模式的。
>
> 如果编号模式是你自己加的，请你移除掉。如果不是你自己加的，请你将其编号模式部分的代码复原。
>
> 我请问你当前的仓库修改大概修改了多少行左右？我发现你的整个 patch 你都修改了大概一千多行。我认为是这样的，我认为你的修改你不应该超过，就是所有的生产代码的修改总和不应该超过一千两百行。然后同时你要注意一点，你的修改不能造成性能退化。性能退化指的是原来本来就很快的，然后你搞搞搞搞搞，然后你破坏了一些不必要的一些缓存啊，或者说一些各种内容，或者说导致了一些不必要的闪屏或者抽搐等等这些。就相对于基线有各种退化，这是不被允许的。你应当检查你的代码。我感觉你的代码里面有多层循环，多层内容。我觉得可能有一些内容能被拆成向量化等等一些逻辑流程处理。
>
> OK，整体按照这种逻辑流程，再重新去完整按照workflow进行。

## 2. Explicit Non-Goals

不改模型、提示词、原始消息、数据库、Markdown 语法、数学公式、Web、Desktop、mini、Zig、OpenTUI 源码和构建流程。任务覆盖已注册语法及原先支持的元素，不增加 Gantt 等解析器、颜色或任意 HTML 支持。只提交本任务，不发布、不推送、不替换本机 CLI。

## 3. Repository Context

| 来源 | 约束 |
| --- | --- |
| 根 AGENTS.md；下列任务路径无更近指令 | 包内执行 bun test、bun typecheck，最小改动，禁 any、导入别名及星号。 |
| CONTEXT.md；docs/adr/README.md 与 0001-triage-labels-and-team-assignment-coexist.md | Session History 为持久历史。改显示投影，不改 Session 输入和事件；唯一 ADR 是 GitHub 分类。 |
| docs/guides/workflow.md、.opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md | 原始基线、唯一规格、证据、独立全范围审计、逐片验收、中文注释与按路径提交。 |
| docs/plans/terminal-explicit-math.md、tui-output-formatting.md | 仅解释既有终端支持和来源，不承接旧授权。 |

## 4. Files and Evidence Read

下文 T = packages/tui，L = node_modules/lovely-mermaid，O = node_modules/@opentui/core，P = patches/lovely-mermaid@0.3.3.patch。L/src 为发布包中未打补丁的原版 TS；安装入口是 L/dist/index.js，不会运行 src。

| 证据 | 用途 | 等级 |
| --- | --- | --- |
| packages/core/src/system-context/builtins.ts:146、T/src/routes/session/index.tsx:2156,2641–2680、T/src/util/{text-budget,rich-markdown}.ts、T/test/cli/cmd/tui/session-message-render.test.tsx:581–730 | 支持声明、用户纯文本、助手 streaming/settled 共用入口、公式和已有短流程图 | observed |
| packages/opencode/src/cli/cmd/run/scrollback.writer.tsx:289、packages/session-ui/src/components/markdown-inline-code-kind.ts；全 packages 搜索 richMarkdown、lovely-mermaid、Mermaid | 只有 T 的会话正文用这个适配器；其余不在该调用链 | observed |
| package.json:160、bun.lock patchedDependencies、T/package.json:69、T/bunfig.toml、L/package.json、O/package.json | hoisted 0.3.3；当前 OpenTUI .14，固定基线 .13。git diff f4adeafedc7 HEAD 已核到跨版本差异；两版 rich-markdown.ts 相同。 | observed |
| O/index.js:8055,9254、index-b7f05by4.js:3016–3053、index-sm4e3eza.js:15543,15901–15915、yoga.d.ts、renderables/TextBufferRenderable.d.ts、text-buffer-view.d.ts | Markdown 自定义节点、布局测量、viewport、递归通知和销毁 | observed |
| L/src/{index,registry,graph,labels,width,layout,layout-seq}.ts、src/diagrams/{flowchart,state,class,er,sequence,pie,timeline,mindmap,gitgraph}.ts 与 dist 对应入口、dist/canvas.js | 注册、标记清洗、限长、解析器、节点/轨道、宽字符测量与画布上限 | observed |
| P 全部 hunk、L/dist/{bounded,fit-graph,fit-sequence}.js、工作树 T 两个 TS 文件、git diff HEAD -- package.json bun.lock | 仅草稿，须与基线逐项比较，废止补救路径及只对草稿有意义的断言 | observed |
| 本地只读 SQLite 的已完成助手文本及 §18 内存对照 | 真实围栏、中文、回边、复杂组、消息、注释、超宽和缩放 | observed |

## 5. Current Behavior

助手 TextPart → trim 和 whole-part 预算 → OpenTUI Markdown token（顶层代码块语言首词不区分大小写）→ richMarkdown.renderNode → renderMermaid → L.render(src) → registry → 对应解析与排版 → Canvas.toLines().plain → fitText。基线只在最后依据 node.width 比较最长行；放不下就切回 token.text。渲染同步；布局和内容改变都可触发 line-info-change。无额外异步、持久化、外部请求、权限或可执行 HTML。使用 TestRenderer 的 native buffer 观察最终画面。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者 | 已有保证 | 路径 | owner | 等级 |
| --- | --- | --- | --- | --- | --- |
| 已识别 Mermaid 围栏；用户原始两图、有向回边、长中英文字、显式 br、缩放 | 模型历史与增量文本 | Markdown 识别代码围栏，不拆内部 HTML | §5 | T+L | observed |
| flowchart/graph、stateDiagram、classDiagram、erDiagram、sequenceDiagram、pie、mindmap、timeline、gitGraph 及 registry 既有别名；混排、分支、跨列/自消息、长 token | 同入口或直接调用公开 render | L 接受不可信 string，无“只可能两种图”保证，既有解析和内部节点上限仍有效 | registry → layout | L | contracted |
| 未结束的流、无可绘模型、未知语法、超预算 | token.text、code.lang；T 32 Ki 字符/1000 行与 20,000 字符熔断 | 上限拦截发生在不同层；直接库调用可绕过 T | 既有 plain/raw、warnings/null | T 预算，L 自身限额 | reachable |
| 同内容换列宽、替换内容、释放/重建 | Yoga 测量和 Markdown 更新 | 节点实际宽度含父容器约束；不是终端总宽 | 同步 measure → onResize → line-info-change | T | observed |

列宽是正文可用显示列。测试覆盖 40/60/80/96/120/200/320，含 26/27、45/46 旧边界与 34 列断句。覆盖可表示的窄宽度，不以 80 或 120 作开关；单个字素/最小几何本身放不下、上游已拒绝或超既有安全预算不伪装成成功。正常输入遇到大量节点、深树、长边、标签超过 24/28 列不得归为不可表示。

## 7. Required Invariants

| ID | 行为 | 证据 | 原测试 |
| --- | --- | --- | --- |
| INV-1 | 九型共享实际列宽封顶；可绘图有图形，文字完整，无源码替代、编号列表、额外省略或越界。保留源的 autonumber。 | contracted §1 | 短 LR 增量测试只覆盖一种 |
| INV-2 | 标签 br 三种写法强制断行，再按内容自然折行；不拆能容纳的词或复合字素，列宽扣除边框、生命线与留白；可见关系、标签归属、方向和分组信息保留。 | contracted §1 | 无长文本断言 |
| INV-3 | 打开、流式、完成、切宽和替换文本时首帧可见且稳定，不破坏缓存和无变化帧。数学及其他 token、预算、原解析失败和无宽度调用不能退化。 | observed §5/8 | Session 已有数学、表格和增长中图 |
| INV-4 | 不引入可重复性能退化；控制测量、布局、分配与内存生命周期。 | contracted §1 | 无基准，用 §18 对照 |
| INV-5 | 一份 Bun 补丁、有针对性的测试、生产总量 ≤1200、只提交目标路径。 | contracted §1 | git 与门禁 |

## 8. First Divergence and Root Cause

| ID | 首个偏离和起因 | 归属 | 验证 |
| --- | --- | --- | --- |
| 1/2 | origin：render(src) 构型时没有可用宽度；labels.ts:206 将 br 扁平化，sequence.ts:219,257 只解实体，layout-seq.ts:39,175,220 固定单行，另四型在 parse 时 fitLabel，class/ER 在成员列表切片；传播：按整段宽度布轨、按限额丢字；表现：rich-markdown.ts:184,209 过宽交回源码或在图中显示标签。 | T 传宽、L 解析/布局 | §18 A、B |
| 3/4 | origin：基线先用源码高度作测量再在 resize 里换图，后续行高变了才二次布局；旧代码只画一次但无自适应；新需求不能把该一次工作变成每帧重算。 | T 的块节点，L 的布局计算 | §18 B、C |
| 5 | 基线没有该补丁；不是运行时异常 | Bun 根 manifest 和 lock | §19 |

最小反馈在 T：

```powershell
bun --eval 'import {render} from "../../node_modules/lovely-mermaid/src/index.ts"; const a=render("sequenceDiagram\nA->>B: UPPER<br/>LOWER",{maxWidth:40}); console.log(a.plain); if(a.plain.some(t=>t.includes("<br/>"))||a.plain.filter(t=>/UPPER|LOWER/.test(t)).length!==2)process.exitCode=1'
```

实测 exit 1，一行 UPPER&lt;br/&gt;LOWER。只把 import 改为 lovely-mermaid 验收。固定基线没有编号模式；编号是本会话未提交的中间实现，需删除而非保留为失败分支。

## 9. Responsibility and Seam

| 关注点 | owner | 承诺 | 为什么在这里 | 相邻模块不做什么 |
| --- | --- | --- | --- | --- |
| 内容、实际宽度、换帧时机 | T richMarkdown | 给同一个节点的测量及画面相同结果 | 只有这里知道容器和 token 生命周期 | 不在 T 重解析 Mermaid、折成品行 |
| 约束和关系排布 | L.render + registry | 源到保留关系的受限画面 | 解析模型含全部标签、节点、路由 | 不改 OpenTUI 原生层，不让模型缩写 |
| 可重复交付 | 根 patchedDependencies | 准确绑定 0.3.3 | Bun 只从根读取 | 不依赖本机 node_modules 修改 |

## 10. Single Approved Primary-Path Design

同一来源 → 一次注册表解析 → 量字、定几何 → 绘制一次 → 同一画面度量和显示。只在绘制前按模型和空间定布局。工作区当前的多次实际 draw、扫描输出文本判断是否重试、改方向再画、最后另画一张的逻辑全部删除。

1. **接口和预处理**。根 P 修改 L/dist 的 JS 入口与 index.d.ts：`render(src, {maxWidth, measure?})`，measure 是 T 提供的同步纯显示宽度函数，省略时保留原库字素度量，按正整数列宽处理，旧单参继续原有无宽约束契约。调用方不传策略参数。不放宽 stripControls、空输入、类型判定、parser 警告、节点/边和 MAX_CANVAS_CELLS 限额。registry 的九个 render 接收同一 Layout，保留各自现有 parser，类型用例表穷举 DiagramKind。标题也走同一宽度与 styled/plain；不另增公开解析或降级接口。
2. **共同度量**。在 L/dist/bounded.js 每次渲染持有列数、分词及宽度表；原始标签中的 br、br/、br /（含尖括号、大小写）在被 cleanLabel 去掉前保留为不会与原文相撞的内部硬断点，解析后只在展示文本展开，不能更改非标签语法、标识符、缩进、链接、实体或把换行当新语句。按实际终端列宽计算，普通 ASCII/已核对的独立中日韩与框线区间可走原生宽度和固定 1/2 列；组合字、emoji、ZWJ 等按原 measured 字素边界。清洗不可见控制字符及 tab 语义与原库一致。不截断地分硬行，先整行、再按 ASCII 词/中文 Intl.Segmenter 词和标点局部打分，惩罚行首标点、极短尾行；只有单词本身超宽才按字素拆。保留硬行的顺序和齐备性。 由 T 从 ctx.widthMethod 构建当前原生 TextBuffer 量字回调，复杂字符按该模式 setText/length，按需懒创建、单次 render 内缓存、finally 释放。width.js 的 measured/stringWidth 与 Layout、标题、绘制、节点和每次分行必须共享此口径；仅两模式宽度都已验证相同的字符走快路径。通过同步作用域在 render 期间绑定度量，try/finally 恢复之前的绑定（含嵌套调用），禁止持久全局内容或跨渲染缓存。 对已经分出的完整词元行复用其宽度总和，trim 改变内容则重新量；已定位树行直接生成 span，避免重走字素画布。
3. **空间分配**。每列先扣框和间隔，用单行自然需求、最小几何宽度和可用空间计算；全容纳或单可调列直接确定。多列冲突用显示宽度预估附加行数的平方代价，按预算动态规划，丢弃被支配宽度，候选步长按余量/64 向上取整、至少一列并含端点。余量分给当前最挤的列。多列消息按覆盖区间分摊而不创建长空串。只对选中宽度实际分行。已定位的行直接生成 plain 与 styled，空格对齐、双宽字素不打散，按最大列×行数限制总绘制面积；有边交叉仍由 Canvas 画。无需数据并行依赖或额外线程。
4. **图模型**。flowchart、state、class、ER 共用原 Graph。把宽度决策接入 Graph 的布局阶段。分区属性/方法按单元换行，保留原顺序；受限布局不在解析时按 8 行截掉后半或误存省略号。普通无标签、无分组的图复用原排名和尺寸规划，按预算折节点，`layoutCanvas` 在 plan.canvasW 已知、创建画布之前确定横向空间是否足够；布局尺寸不足直接规划同一 Graph 的纵向轨道。严禁 `draw(...) ?? lanes(...)`，不得在 null、异常、画完或输出检查后启动另一套实现。尺寸足够沿用原生绘制和 BT/RL 镜像；已有拒绝语义照旧。
5. **图的几何分配**。LR 单主链（普通矩形、单箭头，无特殊样式），可含一条跨边及一条回边，节点最小 7、带字边最小 6、空边 3。预算通过才给节点与边共同分配并画水平图，跨边保留上下独立轨道。其他需保全边标签、分组、重复/自环及拥挤图，绘制前给每条边分配两个独立端口和纵向通道，按区间复用不相交列，标签占源端口相邻行。保留方向、线型、头尾装饰和基数；节点分组路径、子图标题和代理连接可见且对应正确，分区、判断框、类名和链接等原信息保留。端口列超预算时在规划期按可用通道数分带（预留框、最小文本和装饰，40 列下的 45 条交叠边是实证），边按原顺序只分配一次，跨带重现具名端点，孤立节点仍画，保留全图总面积约束。不渲染编号清单。删除工作稿为多次绘制添加的 synth.maxWidth、分组试画等不再需要的侵入。
6. **时序图**。在原 sequence parser 后按参与者中心与头框宽度下限测量。别名可折、选择能保留文字的头框上限；最小总宽不足时按事件顺序分段共用同一行生成器，段内保留原参与者次序，重映射消息/Note 锚点与激活区间，未发言参与者保留，消息不能遗漏或重复。相邻消息、跨线消息、虚实箭头、自消息的回折和交叉头、左右及跨越 Note、loop/alt 等分隔符和激活线按实际行高定位，注释放在对应参与者，保留自动编号。余量不足优先折字，不覆盖相邻标签。超限拒绝不能转成成功。
7. **其余四型**。解析阶段保留全部标签。pie 按标题、百分比、showData、比例条和标签给出可换行的布局，保留非零份额和原条形精度。timeline 期间和事件分列，分节、单时期、追加事件及标题保留。mindmap 按树深扣除前缀，换行只接续竖线和缩进；深层缩短连接线，前缀不足时按子树带续画：同名父框在前后两段以同一连接标志衔接，兄弟回到原层时继续其父的分支。若有同名父，按相同遍历顺序成对匹配出入锚点，不丢祖先。gitgraph 延续分支、合并、tag 和 commit 的图形语义；宽度不足时先收窄轨距，再按可用泳道分组，同组仍画延续线与开闭连接器，跨组在两端画带方向且含对端分支名的连接；提交只画一次，按原历史顺序或保留该顺序的带内轨道，合并、分叉、tag 完整，续行不能产生提交，删除草稿在过宽时变成纯提交清单的分支。各型的无宽度调用不新增截断，维持上游现有对外语义。
8. **TUI**。只对 Mermaid 提供延迟宽度测量。以 Yoga 的实际列数为键，测量时算图高，绘制复用该内容，防止同内容写回递归。在单个 token 的节点内至多保留两个列宽的结果（侧栏双宽度），切换回已缓存宽度无需重算；内容变化由 Markdown 重新建块，生命周期随 Yoga 释放，禁全局正文缓存。未知/无可绘 token 与超限保留原生 raw 量高，不用旧 viewport 的 virtualLineCount 代替新宽度；仅在无图时通过 withToolRows 用目标宽度、ctx.widthMethod、原始 token 在独立 word 缓冲区测量并缓存行高，禁止用已换成图的节点反测原文；超预算直接保留原生测量。既有 try/catch 只处理既有不可绘制情形，不把异常伪造成图。保持数学路径、默认 Markdown 和 streaming 预算。

## 11. Secondary and Replacement Path Inventory

| 路径 | 当前/目标 | 分类 | 成功？ | 决策面 | 处理 |
| --- | --- | --- | --- | --- | --- |
| 识别后由九型解析到共享度量；按拓扑和容量计算行列、轨道、分带、时序面板 | 目标 | primary-contract branch | 是 | 全部有效布局 | 先定条件再绘制，不回读画面拼救 |
| 非 Mermaid、数学、未识别语法及既有超限 | 原有 | pass-through | 否，原样 | 原有 | 原生测量保留，不接管公式 |
| render(src) 及现有解析警告、控制字符与资源上限 | 原有 | existing compatibility | 原契约 | 原有 | 单参 API 保持，非额外重试 |
| 不可表示、无模型、超既有画布上限 | 原有/目标 | diagnostic | 否 | 预计少于 5% | null 不装作完整图；不得把一般超宽归入此类 |
| 多次实绘筛选、编号表和纯文本伪图 | 中间稿 | forbidden fallback | 不适用 | 目标 0 | 删除 |

“如果编号模式是你自己加的，请你移除掉。”针对未提交稿，进入最终实现的编号路径为零。不是回滚固定基线；原生 autonumber 的消息号是图中内容。无新备用实现。诊断估算以引入的拒绝/警告占修改的可执行决策为准，实施后核实际比例。

## 12. Workaround Deletion and Replacement

| 待删 | 原因 | 替代 | 位置 |
| --- | --- | --- | --- |
| 成图后才比较宽度、过宽直出源码 | 基线没有几何预算 | 布局前给 W 与高度 | T rich-markdown.ts |
| 单行预截断、强制 br 折为空格 | 解析先丢内容 | 文字留至排版，逐行测宽 | L 各 parser、labels 使用点 |
| 试遍方向和固定宽度、输出字符串检查、编号或列表、重复成画 | 不能保证几何 | §10 的确定性端口、分带和轨道 | P 的图、时序、Git 路径 |
| 只验证中间编号方案的断言、非空断言和英文新增注释 | 基线无编号，缓存与坐标约束须可读 | 仅保留基线可红的行为用例，缓存按真实类型表达 | T 测试、适配器、P |

## 13. Forward Traceability

| 约束 | 生产路径 | 文件 | 证据 |
| --- | --- | --- | --- |
| INV-1 九型、指定宽度、拒绝丢字 | registry → Layout → 九种几何 | P、T rich-markdown | S1–S5、A/B |
| INV-2 显式、自动换行，标签和关系 | 断点 → cells/分词 → 行高、端口、轨道 | P | S1–S4、历史逐图 |
| INV-3 首帧、缩放、内容缓存、流式与原行为 | TextPart → richMarkdown → Yoga | T、P | S5、B、现有会话测试 |
| INV-4 热路径 | 度量/选宽、单次绘制、节点缓存 | P、T | C 及逐帧实验 |
| INV-5 一份补丁、行数、集成 | root patchedDependencies | §15 列举 | D、提交检查 |

## 14. Reverse Traceability

| 概念 | ID | 证据 | 现有逻辑不足 |
| --- | --- | --- | --- |
| 可选 maxWidth、registry 同上下文、标签断点和标题 | 1,2 | A observed | 入口只见字符串，清洗已丢 br |
| 按渲染生命周期的测宽/分词复用、实际模式度量回调与快路径、无拆字素、列分配、定位 span | 1,2,4 | §18.1、C observed | 原固定阈值和逐格展开无法联合分配；禁止每帧或每候选重复分词 |
| 图的原生 rank 几何、链区间、端口和分带，分组/成员分区 | 1,2 | A observed | 45 列组标题、重复边、交叠连线不能靠扩大画布修复 |
| header、分行消息/注释、回折、分隔符、激活行及分段 | 1,2 | A observed | 固定消息行高，参与者横向下限不受预算控制 |
| 各型文本保留和余量，Git 连续轨道、树缩进、比例条、时间列 | 1,2 | A observed | 四型在 parser 阶段就已缩略，数据不可逆 |
| 测量回调、双宽度缓存、无变化不写、原文按新宽量高 | 3,4 | B observed | 原生首次只量源码；复用源文本高度或上次高度都会裁剪 |
| 单一 Bun 补丁和 lock 注册 | 5 | contracted §1 | node_modules 不入库；不加依赖、配置或迁移 |

## 15. File-Level Change Plan

| 文件 | 操作 | 责任 | 预计 |
| --- | --- | --- | --- |
| patches/lovely-mermaid@0.3.3.patch | add | §10 在 dist/{index.js,index.d.ts,bounded.js,width.js,layout.js,fit-graph.js,fit-sequence.js,diagrams/{flowchart,state,class,er,sequence,pie,mindmap,timeline,gitgraph}.js} 实施。只动执行入口与引用，按必要最短上下文生成可校验 hunk | 内部增删约 740–980 |
| packages/tui/src/util/rich-markdown.ts | modify | 渲染参数、同步度量、按块复用及原文显示 | 约 40–65 |
| packages/tui/test/util/mermaid-width.test.ts | add | 对外行为测试；原有会话和预算测试只运行 | 约 190–280 |
| package.json、bun.lock | modify | 仅补丁键，保留 .14 | +3/-1 |
| docs/plans/mermaid-terminal-reflow.md | add | 唯一方案与审计证据 | 非生产 |

## 16. TDD Behavior Slices

使用已确认的两个入口 `render` 和 `richMarkdown` 下的 MarkdownRenderable。每片先在固定基线执行同一行为得红，再对批准目标实施、转绿并复跑前片。草稿已有内容仍需重演；不允许用中间改动互为基线。只保留能识别原始缺陷的回归断言。独立兼容和性能观察记证据，不将草稿缺陷特有断言留在新增测试内。

| 片 | red | 固定基线原因 | green | 保护 |
| --- | --- | --- | --- | --- |
| S1 | 时序消息/Note/别名 br、含中文、词及自消息，34 列长句 | 原样 br、固定宽 | 显式断点、完整标签、箭头按高度绘制 | 同条消息的文字和箭头；不要把已通过的普通箭头断言独立当红灯 |
| S2 | 9 型长标签表和含 unicode/wcwidth 的 ZWJ 混合字素，字段、标题与85 节点深树/分支 | 6 型丢尾、3 型宽度不受限 | 表中每型依次修复，原文首尾与实际列宽 | 可见完整原文，未新增省略号 |
| S3 | 横排回边、分组长标题、循环中三个相同标签、分支/密集交叠 | 省略、超宽、同名只见两个 | 节点和各边可见、超预算分带 | 实际连接、方向、重复标签与文字；不用源码检查或编号负断言 |
| S4 | 多于可用列的参与者与 20/42 分支 Git 泳道、复杂消息 | 原版超宽 | 图形分页和跨区关联 | 节点、提交关系、消息顺序与完整性 |
| S5 | 通过真实 Markdown 窄宽窄以及初帧有全部消息 | 基线源码/首帧裁剪 | Yoga 量高、非延迟绘制 | 首帧可见原文和成图；调用次数仅在独立实验观察 |

## 17. Comments

只用中文简述无法从命名看出的硬断点为何必须越过清洗、可安全快测的字符域、测量与绘制共用内容、面板连接和预算约束。删除新增的历史叙述和英文注释；上游原注释及版权保持。遵循相邻语言与包格式，不做无关重排。

## 18. Verification

以下 SQL 只读，不写业务文件。原始复现不作为提交物。内存探针用 PowerShell `$code` 传入 `bun --eval $code`，相对路径均在 T。对照入口为 `../../node_modules/lovely-mermaid/src/index.ts`；目标 import `lovely-mermaid`。主机基线用 `git show f4adeafedc7:packages/tui/src/util/rich-markdown.ts` 内容经 Bun.plugin onLoad 注入该模块，唯一替换为上述原版 import。当前实际安装的 OpenTUI .14 同进程对比，.13 行为不冒充已测。

- A：§8 命令；对九型同用 `Begin` + `ExampleText` 重复 9 次 + `TailXYZ`。置入节点、状态别名、类/实体字段、消息、饼图标签、树项、事件、提交 id；检查本文和 `Bun.stringWidth`，40/60/80/96/120。40 列原版前述六型省略，class/ER/sequence 需要 124/122/118 列；无解析告警。循环 A{Choice} 到 B、C，B→C、C→B，三条 yes 一条 no，基线只显示两处 yes。20 条 Git 分支原宽 58；28 层树原宽 114。用 90 个节点和 i→i+45 的 45 条长标签边验证并发通道数大于 40；草稿 null，内存分带实验在 40/80/120/200 列分别占 31/73/93/102 列，保留 45 条箭头。
- B：`new Database('F:/Opencode/opencode/opencode.db',{readonly:true,create:false})`，`part` join `message`，role=assistant、type=text、`instr(lower(p.data),'mermaid')>0`，按 time_created；`new Marked().walkTokens` 对 lexer 结果取 code 且语言首词 mermaid 和闭合三反引号，截至 msg_293a883bb001HSj76kdi5OTIOl 的当前直接可读 55 块。区别先前冷包清查与本轮可重放集，绝不发布对话。原始两图宽 146、201；40/60/80/120/200 列基线超宽 49/36/29/12/2，另 6 块存在 br 原文或额外省略。`createTestRenderer`、`MarkdownRenderable`、rich.syntax/renderNode、每张按 80→120→200→120→80 `resize`，每档 `renderOnce()` 取首帧再一次比对。基线 84 次见源码，52 次两帧不一致（有重叠）。未提交稿和内存几何实验 275 次均稳定，原始两图 80 列是 80×11、80×38。计划阶段以隔离的适配层模拟主布局的预绘制空间分界；实验仅验证可表示性，不授权 null 后重画。另测无模型 `gantt` 加重复 30 次的 `one long item with spaces `，基线 11/11 行，草稿 2/11，按目标宽调用 measureForDimensions 的隔离实验恢复 11/11。验收增加真实缓冲格与原图标签/连线检查，不仅看有返回值。
- C：同一 Bun 进程交替基线及目标；短 LR 三节点和二参与者、B 中原图宽≤80 且无 br 残留/省略的 26 张、全部 55 张（80/120/200）、100 条含英文长标签消息。每轮用 `performance.now()` 计 render + plain.join，短图重复 80 次，百消息重复 2 次，其余 1 次，按图数归一；预热 25、采 40，报告中位与 P90，交替先后顺序。预审隔离几何样本基线→样本中位毫秒 0.084→0.022、0.590→0.477、0.773→0.495、7.906→2.571；P90 分别 0.192→0.079、0.799→0.747、0.908→0.603、9.196→3.074。实施验收复跑三组并记录离散、冷首帧、缓存开合与有效内容更新；可重复变慢即返工，不能以总平均掩盖子集；非可重复噪声原样报告。缓存观测只在内存统计同图 80/80/120/80/120/80 和换文，不固化内部计数测试。
- D：`git apply --numstat patches/lovely-mermaid@0.3.3.patch`、`git apply --reverse --check --directory=node_modules/lovely-mermaid patches/lovely-mermaid@0.3.3.patch`，再核对补丁 hunk、版本、源图红绿和实际加载入口；不要重复安装或改共享缓存，已隔离的 Bun patch 工作副本仅用于生成/验证。`git diff --check`、`git diff --cached --check` 核任务范围（补丁的统一 diff 空白上下文须为合法格式）。

| 命令 | 目录 | 证据 |
| --- | --- | --- |
| `bun test ./test/util/mermaid-width.test.ts -t '<本片名称>'`、`bun test ./test/util/mermaid-width.test.ts` | packages/tui | S1–5；red 用同一测试的隔离 Bun loader 指向固定源码，不在仓库切换基线 |
| `bun test ./test/util/mermaid-width.test.ts ./test/cli/cmd/tui/session-message-render.test.tsx ./test/util/text-budget.test.ts --timeout 30000`、`bun typecheck` | packages/tui | 流、数学、预算、回归与类型 |
| `bun script/guard/gate.ts stop --files packages/tui/src/util/rich-markdown.ts,packages/tui/test/util/mermaid-width.test.ts` | 根 | 规则和静态依赖测试，超时应据实报告并完整重跑；有原报告的 mini 故障则在 packages/opencode 单跑 `bun test ./test/cli/tui/thread.test.ts` 核因 |
| `git status --short`、`git diff`、`git diff --cached`、`git log --oneline -10`、`git commit --only ... -- <六个路径>` | 根 | 仅 verified 后暂存本次未跟踪路径，保留其他暂存项，正常钩子，不推送。 |

### 18.1 宽度、首帧、分组与历史清查复核

以下均为 observed。本机 T 中 `bun --eval $code`，临时 Bun.plugin 只在进程内替换 L/dist 相关模块或 rich-markdown.ts。原始源码、工作树草稿及内存实验分开测量。

- `T/src/app.tsx:243–249` 支持实际 unicode / wcwidth，`T/src/routes/session/layout.ts:17–24` 下限一列；`thirdparty/opentui/packages/core/src/{renderer.ts:1382,renderables/TextBufferRenderable.ts:75,renderables/Text.ts:48–81,zig/tests/utf8_no_zwj_test.zig:5–19,zig/text-buffer-view.zig:928–946}`。测试渲染器仅设环境变量仍报告 unicode，不能冒充 wcwidth。使用实际 `TextBuffer.create(mode)`、`buffer.setText(s)`、`buffer.length` 与 `TextBufferView.measureForDimensions` 全程使用各自原生模式，不依据环境变量推测。21 个 👩‍🚀 加 END 在两种模式下原宽 45/87；width.js、bounded.js、index.js 内存注入同一度量后 mindmap 在 80 列的 native 行宽分别为 [45] 和 [60,27]，字素无损。再用相同方式验证时序箭头、框线以及图节点。默认 TUI 实际帧另验，不把单模式帧当作双模式证据。
- `T/src/util/collapse-tool-output.ts:28` 的 withToolRows 在独立 word 缓冲区计行并 finally 销毁。消息 `sequenceDiagram` 的 `A->>B: ` 后接 15 次 `ABCDEFG `，40→2→40 列，原版 2 列 71/71 可见非空行；工作稿 11/71；独立原文计行的内存版 71/71，往返各档均首帧稳定。原文路径回归核验独立记录，不把仅中间稿出现的裁剪写成基线缺陷。
- mindmap 根向下 42 个 parent、末叶 deep，逆序添加 42 兄弟，85 项。每段给父锚点及可读标签留列，子前缀耗尽前在边界续画同名父、下一段重置缩进，回到浅层兄弟时保留上一层分叉。40 列实验最宽 37，95 行，deep 保留。正式校验所有亲子和回接锚点，包括同名父的对应关系。
- gitGraph 由 main 上 base、连续 `branch featN`/`commit id: "labelN"`、checkout main、merge 最后分支生成。40 列 20 分支单列轨距实测 37×44、22 个 ●；42 分支按每带 20 轨实测 37×94、44 个 ●，跨带 main 的 `├ ◄ feat41` 与 feat41 的 `┤ ► main` 互见。该隔离实验验证按轨分带和跨带标签可行，正式要求同时保留所有带内延续线。非私人 40 列实际画面：

```text
┌─────┐   ┌─────┐
│Start├──▶│Save │
└─────┘   └─────┘

┌───┐ ┌───┐
│ A │ │ B │
└─┬─┘ └─┬─┘
  │UPPER│
  │LOWER│
  ├────▶│
┌─┴─┐ ┌─┴─┐
│ A │ │ B │
└───┘ └───┘
```

- 重建清查：B 所述消息的 **part.time_created** 为截止点，ID 不按字符串排序。只读事务，复查 `packages/core/src/storage/{cold-codec.ts:778,1134,1342,cold-storage.ts:515,cold-store.ts:3324}`；`session_message` 0 行。遍历 24,628 个 part-pack（brotli/zstd，按原 codec 解压，候选经 decodePayload 校验按 hash+hex key 取 text / state.output）；遍历物理 part 和 18,975 个 part_block 经 decodeArchive 解出的活动行，归档成员用 part_loc 对照。只处理正文和另列的工具输出，排除事件中间稿、推理和非正文元数据。Marked lexer + walkTokens，代码语言首词忽略大小写，反引号或波浪号同字符结束且长度不小于开头；`O/index.js:5593`。全量无波浪号命中。助手 28 消息 55 块（40 流程、15 时序），用户 197 消息 569 块（493 来自冷字段），正文合并按图源去重 64；工具输出另有 17 块（4 块无已知头）。用户未闭合 8、工具未闭合 2 单列。此前历史取样随会话新增变化，以本次截止重放为准。
- 助手 40 流程：横排 11、竖排 29、分组 6、带字边 19、br 9、判断 8、虚线 4。15 时序：别名 15、Note 7、Note br 4、消息 br 2、循环 4、alt 1、自发 3、激活 1、编号 2。用户的流程 549、时序 20；有警告 8，不把复制的残缺文本判成缺图型。基线的缺口为强制换行、自动重排、长标签省略/遮挡、超宽及帧高；44/45 等列数不是统一阈值。早期未提交补丁以编号替图，历史 51 块时 80 列 6 次放不下、1 次固定标签限额、1 次遮挡；120 列 1+1+1，200 列后两者。此分类是早期实测记录，不是基线策略，当前不依赖旧代码。§8 与 A/B 已独立复核原始症状。历史回放与各型独立特性夹具互补。

### 18.2 原生宽度回调开销

B-05 对照：核对 thirdparty/opentui/packages/core/src/text-buffer.ts:45–60 和 zig/text-buffer.zig:328–330,457–508，setText 需编码及重建，不能每个候选宽重复执行。在 T 以 Bun.plugin 内存注入 L/dist/{index,width,bounded,diagrams/mindmap}.js。基线走未改 L/src/index.ts 及原 join/测宽，目标 render(s,{maxWidth:80,measure}) 加 join；复杂文本才在回调内建立 TextBuffer.create(mode)、setText、取 length，单次渲染按文本缓存，finally 销毁。计入 Map 建立、每次原生调用及释放；直接输出已定位的树行，复用未裁剪/未 trim 行的测宽。每种组合预热 25 轮再交替 40 轮，每轮每张 40 次，三组取中位。下表为毫秒（中位/P90），缓冲区计数含预热，每组单列创建=释放。

| 模式和图 | 基线 | 原生回调方案 | 创建/释放、setText |
| --- | --- | --- | --- |
| unicode 简短 | .0958/.1790 | .0605/.1538 | 0、0 |
| wcwidth 简短 | .0812/.1427 | .0297/.0758 | 0、0 |
| unicode 原本可放下的复杂字素 | .0727/.1265 | .0583/.0745 | 5200、7800 |
| wcwidth 原本可放下的复杂字素 | .0764/.2040 | .0552/.0854 | 5200、7800 |
| unicode 原截断压力样本 | .0554/.0738 | .0440/.0585 | 2600、2600 |
| wcwidth 原截断压力样本 | .0738/.0997 | .0866/.1293 | 2600、5200 |

短图为 §18.C 的 Start→Middle→End 和 hello/world；复杂图是两消息“收件 👩‍🚀”“确认 👩‍🚀”及 root 下 6 个 👩‍🚀 加 END；压力样本是 §18.1 的 21 个 👩‍🚀 加 END。前四项用完整等价输出核验已有快速路径。压力样本基线只绘 24 列且丢 END；wcwidth 目标实际显示 87 列内容，成本高约 0.013 ms，不能称为全面加速。首次原型每组 10400 次原生写入，去掉重复成画和复用分行度量后降至 5200 次。最终核验仍需重测六项以及真实帧、热缓存，不能以压力样本的残缺结果当等价工作量，也不允许把原先正常可读的图排除在比较外。

## 19. Diff Budget

| 指标 | 估计 | 理由 |
| --- | --- | --- |
| 新增 / 修改 / 删除 | 3 / 3 / 0 | §15 六条路径 |
| 生产 | 约 800–1050 增删；硬上限 1200 | P 内部 numstat 与 T 生产、根两个注册文件的增删合计，不双计 P；额外控制 P 物理行加三者增删也 ≤1200。必要时去重复和压缩无关 hunk 上下文，保留可验证的正常 diff。 |
| 测试 | 190–280 | 九型与真实 TUI |
| 生成 | 锁文件一个键已计；无协议/SDK | 不动 SDK |

## 20. Real Risks and Open Decisions

Yoga 回调中改内容会递归，测量只读、画面同值不写。单个短词不应推高全部列；保留组合字素和硬换行。高度以可读性换宽，过度切分或多次绘制都需实测。新版本 .14 与原任务基线有独立清单差异，不把它记成 Mermaid 的开销。真实业务库只用于本机取样。

### Open Decisions Requiring the User

无。按用户的 verified-implementation-and-commit 终态执行。

### Follow-up

| 关注点 | 证据 | 基线行为 | 提出轮次 |
| --- | --- | --- | --- |
| 部分时序元数据、状态图 Note | L/src/diagrams/{sequence.ts:152–164,state.ts:68–77} | 原版忽略部分元数据和状态图 Note，新增语法另立任务 | 方案 1 |

### Rejected Speculation

未注册的未来语法、新图形协议、网络传输和持久化均不产生现有绘制路径。无依据引入 Zig fork、第二解析器、配置开关、全局历史缓存或 SIMD 依赖。

## 21. Audit Contract

独立审计员从用户原文、固定基线和仓库全量受影响路径重建证据，按 policy 每轮全范围、依据 re-audit 规则，核对受影响接口、首因、约束、双向映射、预算、代码质量和行为验证。缺少完整基线方案、遗漏实质路径、无依据的扩张或偏离批准方案必须 BLOCK。自评和聊天不作为证据。方案最多 6 轮，实现最多 3 轮，连续调用失败上限 3 次。按用户指定方式原样记录裁决；任何实质修订清空批准。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | §10、14、16、18、20 | B-01 原生测宽；B-02 原文独立量高；B-03 子树续画；B-04 冷热全量、编号来源、跨带及字符证据 | 不增加生产文件、未增 invariant；加入模式回调、真实量高与深层和跨泳道测试 |
| R3 | §10、18 | B-05 补实际测宽创建、调用、缓存和释放的交替实验 | 原 owner 内去重复树行度量；无新增文件、状态或验收例外 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02, B-03, B-04 | 见下方原文 | BLOCK | ses_d6c2664d8ffex2qd5FF6AnAHV8 |

### R1 方案审计原文（第 1 轮）

## Blocking findings

### B-01 实际终端列宽与 Mermaid 测宽口径不一致

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** 助手 Mermaid 标签 → `Layout` → `TextRenderable` → OpenTUI 原生缓冲区。
- **Source evidence:** `packages/tui/src/app.tsx:243–249` 保留用户指定的 `wcwidth`；`thirdparty/opentui/packages/core/src/renderables/TextBufferRenderable.ts:75` 按实际模式创建缓冲区；`thirdparty/opentui/packages/core/src/zig/tests/utf8_no_zwj_test.zig:5–19` 明确证明 `👩‍🚀` 在两种模式下分别占 2、4 列。`node_modules/lovely-mermaid/src/width.ts:45–67` 使用字素内最大码点宽度。
- **Canonical-plan evidence:** §10.1–2、§10.8，`docs/plans/mermaid-terminal-reflow.md:135–136,142`。接口只传列数，没有传递实际测宽口径。
- **Responsibility owner:** TUI 宽度适配与库内统一度量。
- **Concrete behavioral consequence:** 80 列的 mindmap 根标签包含 21 个 `👩‍🚀` 和 `END`，按原库计算为 45 列，实际 `wcwidth` 需要 87 列。整行直接通过后，右侧内容会被裁掉。
- **Pre-R1 baseline behavior on the same path:** `mindmap.ts:77` 先截至 24 列，已经丢字；此次明确要求修复完整显示与越界，不能沿用错误度量。
- **Minimal correction direction:** 让统一布局采用当前渲染器的实际列宽语义，在两种现有模式下验证同一长标签的缓冲区输出。

### B-02 从可绘宽度缩至不可绘宽度时，原文首帧高度仍会错误

- **Violated invariant:** INV-3。
- **Evidence class:** reachable
- **Producer and execution path:** 已显示图形的节点 → 缩窄到最小几何以下 → Yoga 测量 → `onResize` 改回原文。
- **Source evidence:** `packages/tui/src/routes/session/layout.ts:17–24` 允许正文窄至 1 列；`thirdparty/opentui/packages/core/src/renderables/Text.ts:48–49,75–81` 写入图形会替换原缓冲区；`thirdparty/opentui/packages/core/src/zig/text-buffer-view.zig:928–946` 在 `none` 模式只量当前内容的逻辑行数；`thirdparty/opentui/packages/core/src/Renderable.ts:1785–1808` 先测量、后更新节点。
- **Canonical-plan evidence:** §10.8、§18.B，`docs/plans/mermaid-terminal-reflow.md:142,218`。实验只验证始终不可绘的 Gantt。
- **Responsibility owner:** `packages/tui/src/util/rich-markdown.ts` 的节点测量。
- **Concrete behavioral consequence:** 超长时序消息从 40 列缩到 2 列，测量时现有 view 仍持有上一幅图及 `none` 模式，无法得到目标原文的折行高度，首帧裁剪、下一帧跳动。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `rich-markdown.ts:179–189` 在这两个宽度始终展示超宽图的原文，原生测量能够直接得到新高度。
- **Minimal correction direction:** 明确图形切回诊断原文时如何在绘制前测量真实原文，可复用 `packages/tui/src/util/collapse-tool-output.ts:28–41` 已有的独立原文测量能力，并隔离验证该切换。

### B-03 深树超过列数后的层级保留缺少可执行方案

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** 合法缩进 mindmap → `parseMindmap` → 树前缀与兄弟连接线 → 受限画面。
- **Source evidence:** `node_modules/lovely-mermaid/src/diagrams/mindmap.ts:27–38,60–83`；`node_modules/lovely-mermaid/src/graph.ts:9` 允许 128 个节点。
- **Canonical-plan evidence:** §6、§10.7、§18.A，`docs/plans/mermaid-terminal-reflow.md:95,141,217`。
- **Responsibility owner:** mindmap 的受限树布局。
- **Concrete behavioral consequence:** 42 层主链，每层再有一个后续兄弟，共 85 个节点，满足现有限额。最深节点前已有 41 条待续祖先线，即使每层缩到一列，也无法在 40 列保留完整层级和文字。计划只描述缩短连接线，实验只到 28 层。
- **Pre-R1 baseline behavior on the same path:** 每层增加 4 列，超宽后 TUI 显示源码，属于本次要求修复的路径。
- **Minimal correction direction:** 在树布局规划阶段明确超过可用前缀列时如何延续父子关系，并用上述实际可达树形验证，禁止截掉祖先标记冒充完整图。

### B-04 历史清查和关键图形实验未覆盖原始验收要求

- **Violated invariant:** 原始需求 §1、INV-1/2、方案阶段验证门禁。
- **Evidence class:** contracted
- **Producer and execution path:** 历史正文 → 围栏识别 → 九型解析与布局 → 指定宽度字符画面。
- **Source evidence:** `packages/core/src/storage/cold-codec.ts:778–785` 表明冷正文在物理 `part.data` 中为空；`packages/core/src/storage/cold-storage.ts:515–578` 展示冷正文与原生消息的读取路径；`node_modules/@opentui/core/index.js:5593–5602` 接受反引号及波浪线围栏。草稿 `patches/lovely-mermaid@0.3.3.patch:365–373` 的超宽 Git 分支实际输出纯提交列表。
- **Canonical-plan evidence:** §1、§10.7、§16.S4、§18.A–B，`docs/plans/mermaid-terminal-reflow.md:31,37,47,141,206,217–218`。
- **Responsibility owner:** 方案阶段历史分析与隔离实验。
- **Concrete behavioral consequence:** 当前记录只有直接可读的 55 块和宽度汇总，缺少此前冷包清查结果、实际使用特性及缺失特性分类、编号触发原因、指定宽度字符画面。20 个 Git 分支只记录了原版宽度，未证明新设计跨泳道分组后仍保留分叉和合并关系。
- **Pre-R1 baseline behavior on the same path:** 原库按自然宽度绘图，超宽交还源码；固定基线没有编号模式。
- **Minimal correction direction:** 补齐可核验的历史清查与特性分类，记录编号来源，并在送审前实测跨组 Git 连接及代表性图形的指定宽度字符输出；无需提交私人正文。

## Non-blocking findings

- 草稿当前生产增删合计约 **770 行**，按补丁物理行计为 **1197 行**，尚未超过上限。最终版本仍须重新核算。
- §18.C 的数据可作为隔离样本结果，最终性能结论须依据批准实现重新测量。

## Follow-up

原库忽略部分时序元数据及状态图 Note，见 `node_modules/lovely-mermaid/src/diagrams/sequence.ts:152–164`、`state.ts:68–77`。应纳入特性缺失清查，新增语法支持留作独立任务。

## Rejected speculation

未注册的未来图型、额外解析器、全局缓存、SIMD 依赖及 Zig 改造均缺少本次必要性，不纳入要求。

## Requirement and traceability coverage

已核对固定基线 `f4adeafedc7`、当前 HEAD `81b6d24d7b5`、六条目标路径、九型注册及解析、标签清洗、布局、Yoga 测量、流式节点复用和现有测试。`<br/>` 的首个偏离、列宽传递与编号删除归属正确。四项阻塞涉及实际宽度、首帧、深树及原始验收覆盖。

本轮执行只读 Git 检查和源码审计，未独立运行 Bun 或数据库实验。

## Primary-path and fallback verdict

绘制前确定布局、删除试画重试和编号退化的方向符合主路径要求。原生 `autonumber` 应保留。现有草稿的多次试画及纯提交列表不得进入批准实现。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R1，全范围方案审计，第 1/6 轮。**

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一方案至 R2，记录 Revision Delta 后进行全范围复审。
| 2 | R2 | yes | B-05 | 见下方原文 | BLOCK | ses_d6c2664d8ffex2qd5FF6AnAHV8 |

### R2 方案审计原文（第 2 轮）

## Blocking findings

### B-05 新增原生测宽路径尚未通过性能门禁

- **Violated invariant:** INV-4、方案阶段验证门禁。
- **Evidence class:** contracted
- **Producer and execution path:** 助手 Mermaid → `richMarkdown` → `render(src, { maxWidth, measure })` → 复杂字素测量 → 原生 `TextBuffer`。
- **Source evidence:** `thirdparty/opentui/packages/core/src/text-buffer.ts:45–60` 的 `setText` 包含编码、内存注册或替换及多次原生调用；`thirdparty/opentui/packages/core/src/zig/text-buffer.zig:457–461,497–508` 会重新构建文本片段。草稿此前使用 `patches/lovely-mermaid@0.3.3.patch:8` 的 `Bun.stringWidth`。
- **Canonical-plan evidence:** `docs/plans/mermaid-terminal-reflow.md:135–136,219,231–234,292`。R2 增加原生测宽回调，§18.C 沿用 R1 的几何样本性能数字，§18.1 新实验只记录宽度和画面正确性。
- **Responsibility owner:** TUI 测宽适配与库内度量热路径。
- **Concrete behavioral consequence:** 现有性能实验无法检出新增原生调用给原本能快速渲染的短图造成的开销；省略 `measure` 的库级基准还会绕开实际生产路径。当前缺少必需的性能验收依据，尚未判定实际发生退化。
- **Pre-R1 baseline behavior on the same path:** `f4adeafedc7:packages/tui/src/util/rich-markdown.ts:180–181,206–209` 使用库内度量和成图后的 `Bun.stringWidth`，不创建额外原生测宽缓冲区。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 用 R2 已有内存原型携带真实测宽回调，对原本可完整显示的短图和包含复杂字素的样本补做交替性能对照，计入缓冲区创建、复用与销毁成本。

## Non-blocking findings

上一轮四项阻塞均已解决：

| Finding | R2 复核结果 |
|---|---|
| B-01 | §10.1–2、§18.1 接入实际宽度模式；原生 `getLength()` 确实返回总列宽，见 `text-buffer.zig:328–330`。 |
| B-02 | §10.8 改用独立原文缓冲区，符合 `collapse-tool-output.ts:28–41` 的测量及释放契约；补充了 40→2→40 列实验。 |
| B-03 | §10.7 明确子树续画及父锚点对应关系，补充了 85 节点深树实验。 |
| B-04 | §18.1 补齐冷热历史范围、使用特性、编号来源、字符画面及跨泳道实验。读取方法符合 `cold-codec.ts:1134–1154`、`cold-store.ts:3324–3358`。 |

上述新增概念均有实际需求依据，撤回会重新引入原阻塞。B-05 可通过补充实验解决，无需预先增加生产逻辑。

## Follow-up

保留 R1 的部分时序元数据、状态图 Note 支持缺口。R2 已在 `docs/plans/mermaid-terminal-reflow.md:278` 记录。

## Rejected speculation

不要求新增图型、全局缓存、SIMD 依赖或修改 OpenTUI 原生层。未测得性能退化前，不要求引入额外优化机制。

## Requirement and traceability coverage

全范围复核了原始需求、固定基线、六条目标路径、九型解析布局、实际宽度模式、原文测量、流式节点生命周期、历史存储及 S1–S5。当前草稿生产增删仍为 770 行，物理口径 1197 行。最终预算须按实现重新计算。

本轮执行了只读 Git 检查与源码审计，未独立运行 Bun 或数据库实验。

## Primary-path and fallback verdict

统一度量、绘制前确定几何、独立原文测量和分带续画符合单一主路径约束。草稿的试画重试、编号及纯提交列表仍须按计划删除。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R2，全范围方案审计，第 2/6 轮。**

B-01 至 B-04 关闭，B-05 待解决。保留 `Approved revision: none`、`Implementation allowed: no`，补齐性能实验后提交 R3 全范围复审。
| 3 | R3 | yes | No blocking findings | 见下方原文 | APPROVE | ses_d6c2664d8ffex2qd5FF6AnAHV8 |

### R3 方案审计原文（第 3 轮）

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-05 已关闭。** `docs/plans/mermaid-terminal-reflow.md:257–270` 补齐了两种宽度模式下的原生测宽对照，计入缓冲区创建、编码、调用及销毁。原本完整显示的短图和复杂字素样本，中位数与 P90 均下降。

`wcwidth` 原截断压力样本的中位数由 0.0738 升至 0.0866 ms。基线在 `node_modules/lovely-mermaid/src/diagrams/mindmap.ts:77` 已截断正文，目标完整显示 87 列内容，两者输出工作量不同。该成本已如实记录，实施验收仍须复测，不豁免 INV-4。

R3 复用已测词元宽度并直接生成定位树行，减少重复测量，未增加备用算法或跨渲染状态。

## Follow-up

保留原库忽略部分时序元数据及状态图 Note 的支持缺口，见方案第 293 行。本次不扩展语法。

## Rejected speculation

不要求新增解析器、全局缓存、SIMD 依赖或 OpenTUI 原生修改。没有依据为这些方向增加生产逻辑。

## Requirement and traceability coverage

完整复核固定基线 `f4adeafedc7`、当前 HEAD `81b6d24d7b5`、六条目标路径及 R2→R3 的全部实质差异。

- B-01 至 B-04 的修正仍有效，B-05 本轮关闭。
- 九型注册、显式断行、自动分配、关系保留、深树续画、历史清查、流式更新、首帧与缓存均有对应责任路径及验证安排。
- S1–S5 继续以原始基线为红灯依据，禁止保留仅针对中间稿的回归断言。
- 当前草稿生产增删 770 行，补丁物理口径合计 1197 行。最终实现仍须独立核算。

本轮直接核对了源码、测试、方案实验记录与只读 Git 结果，未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

方案在绘制前按实际列宽和图模型确定唯一布局。分带、分段及树形续画属于同一布局责任的容量分支。保留原生 `autonumber`；删除试画重试、编号退化和纯提交列表。诊断路径及既有兼容边界符合方案阶段要求。

## Release verdict

**APPROVE — `docs/plans/mermaid-terminal-reflow.md`，R3，全范围方案审计，第 3/6 轮。**

批准仅适用于当前 R3 方案。实现差异、红绿测试、性能、行数及最终提交仍受后续阶段门禁约束。

## 23. Implementation Evidence

### Actual Files and Diff

固定基线 f4adeafedc74f00fe2a7d3376ea415f6794cf3b5。任务父提交 81b6d24d7b5efd7af7afb1d033dc833832ab9552 的 .14 独立增量见文首，不变。§15 的六个文件：T rich-markdown.ts +46/-5；根 package.json、bun.lock 合计 +3/-1；P 1058 行（含 hunk，`git apply --numstat` 16 个 dist 文件 +709/-84）；测试新增 303 行（超出非硬估算 23，含真实 wcwidth 多参与者和交叠图红灯），本文非生产。实际生产 758 加、90 删，增删 848；把 P 逐行全算 1113。两种口径均在硬上限内。

### Red-Green Test Evidence

T 中 `bun --eval $code` 用 §18 的 onLoad 对照，直接运行相同用例体，测试 import 指向 L/src/index.ts；Bun expect 对独立期望值断言。目标入口 `bun test ./test/util/mermaid-width.test.ts -t '<下列正则>'`，无源文本断言。初始工作稿已包含部分实现，全部用基线重演，移除只针对中间稿的编号负断言，原生 autonumber 保留。

| 片 | 筛选 / 固定基线 | 解决和绿灯 |
| --- | --- | --- |
| S1 | `sequence:∣clause boundary∣single lifeline`（各行 ∣ 表示命令的竖线）3 红，72、38 列超界和字面 br | 断点、行高和头框度量，3 绿 |
| S2 | `retains the full label∣complete graphemes∣deep mindmap∣full member lists` 13 红 | 九型长标签和分区、原生宽度与深树，13 绿；最初测试反向兄弟命名和预期相反，修正夹具后在原版仍红 |
| S3 | `graph reflows∣branch captions∣wide and nested∣repeated captions∣a dense` 5 红（包括 yes 只显示 2 次和密集图宽 582） | 画前按模型与宽度分区，5 绿 |
| S4 | `participant headers∣Git history∣Git branches` 3 红 | 头框分段、分支轨距与具名跨带，3 绿。另 `wcwidth panel` 原版 196 列；实现中 18 个复杂别名在 40/80/120 因假定每字素最多 2 列重复分段，改为按真实最小头框宽度切段，3 宽均完整 |
| S5 | `rerenders the same∣first frame` 2 红（源码、缺箭头） | 复用同一宽度内容和高度，2 绿 |

合并隔离原版 27/27 如预期为红，均为 expect 行为差异。目标 27 绿。没有通过重写既有测试获取绿灯。

### Verification Commands and Results

- §18 D `git apply --reverse --check --directory=node_modules/lovely-mermaid patches/lovely-mermaid@0.3.3.patch` 返回 0，逐个逆还原 hunk 与原包基准内容相同；保留 0.3.3 的版本和来源。`git diff --check` 通过。未自动重新安装整个工作区。
- T 按 §18 三文件命令 103 项通过、0 失败；`bun typecheck` 通过。根按 §18 `gate.ts stop` 规则通过，T 275、packages/opencode 35，0 失败。未修改 CLI。之前用户报错的三项 mini 在本轮之前已独立通过；本次门禁未重现。
- §18.C 最终用带原生 measure 回调和 finally 销毁的完整调用，每组 3 次取中位。短图、原宽可放下、全历史、100 条消息：单张基线中位/P90 → 目标中位/P90（ms），.1019/.2151→.0320/.0888，.6131/.8939→.4796/.8398，.8771/1.0008→.5726/.6483，8.8455/11.2543→3.4248/4.3086。三轮中位区间分别 .0975–.1049→.029–.0351，.6006–.6637→.4732–.5404，.8554–1.0814→.5718–.7039，8.1003–10.8914→3.005–4.2518。
- §18.2 同方法复测：unicode 简短 .1275/.2399→.048/.1568、复杂 .0843/.1216→.0605/.0941、压力 .0631/.1105→.0525/.0961；wcwidth 简短 .1113/.2368→.0253/.0571、复杂 .0862/.1379→.0622/.1121、压力 .0699/.0933→.0857/.1223。每组 0/5200/2600 次原生 buffer 创建且全部销毁；压力从截断到完整，wcwidth 多 .0158 ms，非等量加速。以上吞吐采样在多别名分段边界修正前，随后重测界限和全部画面。

### Original Feedback-Loop Result

§8 同命令切换入口，输出 `UPPER`、`LOWER` 两行，退出 0。§18.B 原始两图在 80 列分别 80×11、80×38，120 列 120×10、120×29，200 列 132×9、200×29；5、6 箭头及非空白文字集合与原文匹配。55 块 × 26/27/34/40/45/46/60/80/96/120/200/320 共 660 次无缺图、越界、br、编号、额外省略；80/120/200/120/80 共 275 次首帧与二帧一致，无源码。冷首帧单样本 80 列原版 12.48/9.05 ms（源码）、改后 10.99/5.82 ms（完整图），非统计承诺。80/80/120/80/120/80 观察布局数 1/1/2/2/2/2；换新内容为 3 并显示新词。40→2→40 的实测均为 11/11、71/71、11/11 非空行。未知头的长原文 11/11。42 分支见具名跨带及 44 个提交标记；85 项深树的最深叶、回接与兄弟次序保留。

### Actual Secondary and Replacement Path Inventory

§11：入口到原 parser，列宽在绘制前确定几何，节点预算先于画布，原先的逐方向/宽度实绘尝试和回读检查删除；分带、分段、跨支连接及短字符快路径是受支持域的划分；编号恢复路径为零。既有单参、非匹配、数学和预算原样语义保留。未新增备用成功或捕错成功。保守计 P 中 13 个 null 点（含原有拒绝和内部空间信号），对 P 约 221 个修改的决策点加 T 新增分支，诊断占比低于 6%。

### Remaining Unverified Items

已运行安装中的 JS 和受控原生 buffer；未实机覆盖所有终端/字体、冷安装、.13 二进制和打包发布。无 SDK 或数据库迁移。已知非等量压力耗时见上表；§20 的原有语法 follow-up 保留。

### 实现返工 1（R3，实施审计第 1 轮之后）

此处覆盖上面首送数字，批准范围仍为 R3。实测复核各项均在已有约束内。

- B-01：5 列单参与者原来触发递归。现在从最小 2 列的别名上限开始量，分段仅由顶层规划一次。按实测头框成本加侧注空间分带，展开重复头框前先以各带硬断行高度下限检查总面积，绘制时再检实际行数与宽度。5 列能画。1,701 行硬断别名、500 条交替消息 15,034 字符的隔离超限探针在 17–27ms 拒绝。ZWJ 18 方在三档仍成图。
- B-02/B-05：短 Y 标签不再触发宽度 3 被错误拒绝；为宽字素和端口留空间，40 列原生 wcwidth 下 25 条带字边与 👩‍🚀 成图 40 列且有 25 个箭头。组 ID 在解析模型的 index 中查找，映射到成员的组标题区，外部 X 接 Workers 端口，不显示普通 G 框。独立检查基线本来正常的短标签和代理路径，未增加仅针对此稿的回归断言。
- B-03/B-06：使用原控制清洗和实体解码均排除的内部标识，保留引号链接，Click 参与者和分号后标签均换行，`x&#xE000;y` 原字符保持。cherry-pick 传递同一布局。两个新增行为用例原版及首稿均红，修正后转绿。
- B-04/B-07：侧注预留对应外侧和内部间距；自消息按 dashed；端点生命线独立，单条激活能显示。左注终止于 A 左侧、右注从 A 右侧开始；`A-->>A` 见 ╌，`A->>+B` 见 ▶║。超过 20,000 字符在安装自定义测量前即保留原生节点。未知和长原文帧一致。既有数学分支独立保持。
- 检查发现原先拼接补丁时丢失部分记录间换行，已修正并重新验证全部 hunk；门禁提示 renderNode 圈复杂度与显式 return，拆分数学分支并统一 undefined 后全绿。基线隔离 29/29 红；T 29 项、三文件 105 项、类型检查通过；根 stop（同 §18 两文件）规则和 T 277、CLI 35 通过；660 宽度检查及 275 帧对照、40→2→40 和缓存观察重跑同上。P 1121 行、内部 +768/-85，T +53/-13，两个注册文件 +3/-1；生产总增删 923，物理口径 1191，测试 316。16 个 null 点含内部容量信号，对 P 约 244 个修改判断、循环或条件表达式及 T 分支，保守低于 7%。
- §18.C 三组中位/P90 最终复测：短 .0853/.1950→.0260/.0841；可放下 .5230/.7093→.3975/.6789；历史 .7690/.8741→.5506/.6300；长时序 7.2976/8.0673→2.7889/3.4020。§18.2 六组按原顺序（unicode 短/复杂/压力，再 wcwidth 短/复杂/压力）为 .0991/.1655→.0312/.1242、.0733/.1125→.0559/.0666、.0499/.0736→.0409/.0727、.0790/.1500→.0211/.0323、.0676/.0870→.0549/.0926、.0587/.0763→.0773/.0911。wcwidth 复杂等量的 P90 一次高 .0056ms，前轮低 .0258ms，未见可重复恶化；原截断压力比基线多 .0186ms。创建与释放数匹配。

### 实现返工 2（R3，实施审计第 2 轮之后）

本节为最终验收数字，前文各送审时点数据保留。无新接口或新文件。2026-12-21。

- B-08：隔离复现 A–U、A→B、A 两侧和 B 左侧三个 Note 的 120 列结果为 null。改为使用当前段真实别名、已加入的注释与新事件，测量和绘制共用同一个 geometry，左右相邻的共享空隙只取较大需求，分段清除该段注释。现在 120 列占 116 列，80 列占 80 列，40 列也能绘制。
- B-02：节点最小字素与分区绘制共用 sections；wcwidth 下含 👩‍🚀 成员和 27 条带字边的类图从 null 到占 40 列，27 箭头均在。
- B-03：由已选的 diagram.kind 区分有链接语句的 flowchart/class 与时序消息，`Click ->> B: "up<br/>down"` 两行可见；独立核验带 br 的链接 href 和实体原样。
- B-04：自消息标签与返回线不再把生命线吞进字符串。`A->>+A: ping` 与无激活样例对照，前者恢复 ║，虚线与普通激活对照仍通过。
- B-05：按代理的真实组索引分配端口，在每层标题区保留独立行，组和成员之间画分隔线。X/Y/Z 三条代理边均止于 Workers 组标题区域；嵌套 Top/Workers 的端口分别在各自区内，与 A 正文分离。
- 新增三项行为回归（共享间距/成员/带空格消息）原始基线分别宽 150/259、br 字面量，本轮修正前同样失败。最终基线隔离 32 红，目标 `bun test ./test/util/mermaid-width.test.ts` 32 绿；T 三文件命令 108 通过、类型通过。规则与根 stop 通过，T 280、CLI 35。复测 660 个画面宽度和内容信号、275 对首帧/次帧、缓存与 2 列切换均通过，原始两图 80 列为 80×11 和 80×38。超限别名、深树、Git 跨带、双测宽复测与返工 1 一致。原始 16 个包文件对应 hunk 逆检通过；`git diff --check` 通过。
- P 1128 行，+775/-85；主机 +53/-13，清单及锁 +3/-1。生产 +831/-99，共 930；物理口径 1198。测试 348 行，增加了实测基线可红的原生模式和分段用例。决策不变，15 个 null 点含内部空间信号，占改动判断/循环/条件表达式的保守比例低于 7%。
- §18.C 三组中位/P90（ms）短 .0901/.2039→.0273/.0722；原容纳 .5854/.8036→.4459/.7259；全历史 .7427/.8147→.5456/.6092；百消息 7.2645/8.3125→2.8185/3.1950。§18.2 unicode 简短 .0895/.1423→.0396/.1275，复杂 .0696/.1083→.0512/.0625，压力 .0527/.0675→.0412/.0559；wcwidth 简短 .0789/.1532→.0212/.0331，复杂 .0673/.0785→.0509/.0643，压力 .0565/.0734→.0740/.0852。创建/销毁平衡；wcwidth 原截断压力的额外成本 .0175 ms，未把缺字输出当成等量基线。

### 实现轮次用尽后的开放决定

R3 第 3/3 轮 BLOCK，禁止提交。独立复核：40、80、120 列横向链 `wcwidth` 的家庭 emoji 导致负数 repeat；A 左右单字注释同占第 3–7 列；Link 节点后的 br 变成空格，Lnk 对照正常。B-03、B-04、B-09 由用户决定是否追加返工和独立重审。

### 2026-12-21 用户追加授权（R3）

最后一轮仍有 3 个已复现的阻塞项：宽表情导致横向图异常、单字侧注左右重叠、名为 Link 的节点丢失换行。已按流程暂停提交。是否授权在 R3 范围内返工，并追加独立全范围实现审计？
用户答复：“追加两轮（推荐）”。选项原文：“仅修复剩余阻塞项及直接回归，最多再审两轮，通过才提交；保留 1200 行上限。”

R3 已批准范围、基线、证据要求和提交条件不变；保留前三轮裁决，最多追加两次全范围独立审计。

### 实现返工 3（R3，用户追加授权后第 1 次送审）

- B-03：撤掉跨语法的链接保护正则。流程图和类图沿原 statementsOf 分句，在原 firstWord 分派处识别链接，链接参数原样交给 parseHref，其他正文在 cleanLabel 前处理硬断点。`Link --> B["up<br/>down"]` 基线及上一稿为同一行，现分两行。流程图带分号、带 `<BR />` 的 href、类图 link、成员正文和 Click 时序消息均复核。
- B-04：注释框直接使用已规划的两条边界。40/80/120 列以 0 起算，A 在第 5 列，左右单字框原都在 3–7，现分别在 0–4、6–10，B 左注与 A 右注分行共享间距。外侧中英文、跨线和单参与者复核；带硬断点的单字双行侧注在基线仍是 br 字面量，现各行均在指定侧。
- B-09：LR 列和纵向通道共用 Layout.minimum，按实际字素加框和间距，一次列分配即决定能否横排，不再另算固定总宽。wcwidth 下家庭字素 6 列，4/8/12 节点在 40/80/120 列均从异常变成完整带箭头图；4 节点 41 列即可横排。边标签同测。12 节点样例在固定基线实际占 122 列。
- 测试按 §18 同目录命令。三个新增行为用例在基线皆红；固定基线 35/35 红，T 专项 35 绿、三文件 111 绿，`bun typecheck` 通过；根 stop 规则、T 283、CLI 35 通过。55 图 × 12 宽度 660 次无异常，275 对首帧相同，原始两图 80×11、80×38。40→2→40 画面与原文高度相符。prepare 现按语句调用（原例每次 9 条），故在 flowchart.render 入口计整图次数，80/80/120/80/120/80 得 1/1/2/2/2/2，换文 3。前轮超限、分段及分组、深树、Git 跨带和原文探针重跑通过。
- §18.C 三组中位/P90（ms）：短 .0884/.1926→.0239/.0769；原容纳 .5852/.8678→.4412/.6948；全历史 .7928/.8958→.5839/.6860；百消息 7.9673/9.9837→2.9343/4.3444。§18.2 unicode 简短、复杂、压力 .0978/.1411→.0369/.1380、.0845/.1318→.0588/.0812、.0571/.0786→.0467/.0765；wcwidth 同序 .0838/.1589→.0226/.0313、.0789/.1056→.0552/.0727、.0608/.0807→.0765/.0935。原截断的 wcwidth 压力额外 .0157ms。
- P 1130 行（部分 hunk 缩短前置上下文），内部 +783/-91；T +53/-13，注册 +3/-1；生产 +839/-105 共 944，物理口径 1200。15 个 null 点，约 242 个判断、循环或条件表达式，低于 7%。测试 383 行。逆向检查、16 段逆还原与安装副本哈希、`git diff --check` 通过。另拟在临时目录额外离线安装，权限预检拒绝，未执行；§18.D 用已隔离副本，未重装。清理临时清单及补丁副本同样未获授权，位于仓库外。

### 实现返工 4（R3，用户追加授权后第 2 次送审）

- B-10 是注释和宽字素交集的直接回归。`A->>B: ok` 后 `Note over A: 👨‍👩‍👧‍👦` 仅在 wcwidth 即测得字素 8 列，40/80/120 均触发负数 repeat。分段与普通绘制现在用同一 reserveNote，在定位前用不可拆字素和 4 列框宽确定下限。跨线时扣掉两条生命线已保证的最小距离，外侧各分一半，单生命线也保留完整空间。以上三档均画出 12 列注释框。两种原生模式 × 三档宽度 × 五种标签 × 十一种锚点 × 两种参与者数量，660 次核对字素、硬断点、框线及实际列宽，0 异常。
- §18 同命令。原库单字素例可成图，独立探针复核；新增回归带下一硬行，原库未分行、上稿异常、本稿通过。基线隔离 36/36 红，T 专项 36/36、三文件 112/112、`bun typecheck`、根 stop 规则与 T 284、CLI 35 通过。历史 55 图共 660 次 0 异常，275 对首帧一致。原始图 80 列高 11/38，120 列高 10/29，200 列宽 132/200、高 9/29。按整图入口计缓存 1/1/2/2/2/2，换文 3。原文切换、超限头框、前轮宽字素与侧注、分组、深树及 Git 复测通过。§18.D 逆向检查、16 段逆还原及加载副本哈希符合，`git diff --check` 通过。生产计数沿用上一节（P 内 21 行替换，增删仍 944，物理 1200），测试 407 行。
- §18.C 三组中位/P90（ms）短 .0984/.2123→.0268/.0885，原容纳 .5925/.9378→.4652/.6857，历史 .8449/.9258→.6020/.6851，百消息 8.3745/9.7164→3.0254/3.6396。§18.2 unicode 简短、复杂、压力 .0987/.1535→.0456/.1411、.0784/.1006→.0589/.0741、.0519/.0871→.0433/.0782；wcwidth 同序 .0824/.1629→.0221/.0299、.0723/.0974→.0536/.0617、.0645/.0817→.0796/.1125。压力样本原截断、当前完整，wcwidth 中位增加 .0151ms。

### 追加两轮后的开放决定

原 3 轮及追加 2 轮已用尽，B-01 至 B-10 均已关闭，唯一阻塞为 B-11。复测 40/80/120/200 列，原库占 27 列，`Authentication` 一行完整；当前占 17 列，`Authent` 和 `ication` 分成两行。`Note over` 的自然需求未分配到相邻间距。待用户决定是否授权继续；未放行、未提交。

### 2026-12-21 用户追加一轮（R3）

前 10 项已关闭，唯一剩余阻塞是 B-11：实测 40 到 200 列下，`Note over B: Authentication` 都拆成 `Authent` / `ication`，原版只需 27 列就能整词显示。当前未提交。是否授权继续修这一项并重审？
用户答复：“再加一轮（推荐）”。选项原文：“仅修正注释自然宽度分配及直接回归，保持 1200 行上限，完整复测和独立审计通过才提交。”

### 实现返工 5（R3，用户再授权一轮）

- B-11：按生命线间距分配注释自然宽度，画布左右边界也作为分配边界。侧注占一个间距，over 从第一条线左侧到末条线右侧分摊含框宽度；与消息同时交给原 allocate，最低框宽仍由 geometry 给出。试验移除原侧注保留量导致 660 组中 28 组过度折行，最终保留，660 组均通过。40/80/120/200 下 `Authentication` 基线占 27，上一稿 17 且拆开；现占 25 均完整。七种锚点双硬行例在基线残留 br、上一稿拆词、本稿通过。
- 三档不同别名、消息、十种锚点和四宽度共 360 次，无超宽或丢图，80 列以上本组均整词；40 列存在其他正文争用空间的折行。另 540 组含长串的原版对比中，16 组原版压过其他生命线能放在一行，新版分行，均为首个参与者上方的 Note，正文加框已经超过保留相邻生命线和头框后的实际空间（宽度减 3 再减 6 × 其余间距数）。例：40 列 A、B、C 的首个注释需 38 列，避开 B、C 后最多 31。按 INV-2 保留归属和完整文字。
- 依 §18：原始基线隔离 37/37 红，T 专项 37、三文件 113、`bun typecheck`、根 stop 规则、T 285、CLI 35 通过。历史 660 次检查无异常、275 对首帧相同，原图 80 列高 11/38，120 列高 10/30，200 列高 9/29，成图宽分别 80/80、120/120、132/200。整图缓存次数 1/1/2/2/2/2，更换正文 3。原文、超限、跨带、注释与宽字素复测通过。P 仍 1130 行（缩短部分 hunk 前置上下文），内部 +789/-91；T +53/-13，注册 +3/-1；生产总 +845/-105 即 950，物理口径 1200，测试 419 行。仍为 15 个 null 点。16 段还原、哈希对照、补丁逆检及 `git diff --check` 通过。
- §18.C 三组中位/P90（ms）：短 .0809/.1856→.0243/.0929，原容纳 .5160/.7698→.3844/.6482，历史 .7194/.7573→.5403/.6017，百消息 7.0741/7.9330→2.7828/3.3197。§18.2 unicode 简短、复杂、压力 .0879/.1677→.0316/.1019、.0647/.0945→.0505/.0599、.0552/.0771→.0411/.0576；wcwidth 同序 .0765/.1371→.0208/.0293、.0625/.0743→.0519/.0827、.0553/.0699→.0685/.0795。wcwidth 原截断压力多 .0132ms。复杂样本短测两次 P90 高 .0084/.0102ms，单独增加到 40 轮预热、160 轮采样、每轮 80 次，三组中位/P90 复杂 .0624/.0734→.0491/.0575，拆成时序 .0805/.0904→.0589/.0667 和树图 .0431/.0505→.0346/.0391，未复现等量开销恶化。创建释放平衡。

### 第六轮审计后的开放决定

B-01 至 B-11 均已关闭。B-12 样例与原版对照：消息 `AuthenticationResponseReceived` 和 `Note over A: Authentication` 共用间距，原版实际画面 37 列均单行，本稿 40–42 列发生消息拆词，43 列恢复。3+2+1 轮授权已耗尽，未放行或提交。

### 用户对第六轮开放决定的答复（R3）

审计确认 B-11 已关闭。剩下 B-12：消息和注释共用的空间被算了两次，实测 40–42 列时，原本 37 列能装下的消息被拆成两行。已用完授权轮次。是否授权按实际占用的区间统一分配宽度，并继续独立审计？
用户原文：“我请你保持高效，出问题的就开始收敛复杂度，不要打补丁”。

此次按原 R3 的时序间距分配职责，删除分别摊派消息和注释的逻辑，合并为同一组区间约束。不增加特例、补画路径或新补丁文件；放行仍需完整验证与独立审计。

用户继续要求（本会话原文）：“我再说一遍，请你降低复杂度。降低流程和架构复杂度；如果一件事情本来依赖于A能解决的就不要写成CDEF”。随后提供 broaden-reasoning 复核方法，要求用同一实例联合核查约束、优先原始依据；检索和授权范围不变。

### 共享间距收敛（R3，第六轮后）

- B-12：核查原版 `src/layout-seq.ts` 的实际跨度约束。保留原 parser 与「同一段宽度只补差额」的计算原则；原固定头框、行高和 fitLabel 会丢硬断行，无法直接承担受限绘制。删掉消息和注释各自平摊，统一按区间右端计算缺口，注释测量与绘制复用同一边界。头框试宽只比较最小几何，分段也用这一比较；选定头框后只分配一次。六个长别名、42 列实测分配调用从 23 到 1，画面同为 41×25。
- 同一个 40 列样例同时放 `AuthenticationResponseReceived`、带硬断点及八列家庭字素的 over 注释、左注。原版报告 41、wcwidth 实测 45 且 br 原样；当前实测 40，消息整词、两行注释和左注齐全。B-12 原例和颠倒顺序在 40 列仅用 37；B-11 原例用 24。7 种宽度 × 10 种锚点 × 6 种方向 × 2 种顺序共 840 图，均成图、不超宽，80 列及以上均保留整词；另 660 个组合字素和锚点检查通过。前节 540 例约束相同，16 组必须为非目标生命线保留空间。
- §18 同命令。新增共享区间双硬行例在基线残留 br、第六稿消息被强拆、本稿通过。原始基线隔离 38/38 红；T 专项 38、三文件 114、`bun typecheck` 及根 stop 规则、T 286、CLI 35 通过。55 图 × 12 宽度无异常、275 对首帧相同；80、120、200 列原两图高度分别 11/38、10/29、9/29。缓存整图计数 1/1/2/2/2/2、换文 3，超预算、原文及宽字素、分组复测正常。补丁逆检、16 段还原、哈希、工作区 diff 空白检查通过。P 1130 行 +789/-91，T +53/-13，清单锁 +3/-1；生产增删 950、物理口径 1200，测试 430 行。
- §18.C 三组中位/P90（ms）短 .1040/.2205→.0349/.0798，原容纳 .6270/.9608→.4749/.8997，历史 .8564/1.0281→.6429/.9228，百消息 7.8448/9.3747→3.1052/4.0213。§18.2 unicode 简短、复杂、压力 .1021/.1707→.0446/.1295、.0713/.1100→.0566/.0744、.0512/.0728→.0443/.0695；wcwidth 同序 .0862/.1589→.0228/.0447、.0736/.1416→.0610/.1036、.0613/.0789→.0826/.1040。wcwidth 原截断的压力样本补齐后中位多 .0213ms。

### 最终审计授权（用户在本会话作答）

重复分摊已移除。六参与者样例的列宽分配从 23 次降到 1 次，321 项门禁通过。前六轮授权已用尽；是否授权对当前成品再做一次独立放行审计？
用户答复：“审一次，通过即提交”。选项原文：“仅审当前完整差异，通过后按六个路径提交；如仍有阻塞则停下。”

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01–B-07 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 1 轮原文

## Blocking findings

以下引用中，P = `patches/lovely-mermaid@0.3.3.patch`，L = `node_modules/lovely-mermaid`，T = `packages/tui`。本轮为 R3 首次实现审计。

### B-01 时序图分段存在递归失控和面积检查过晚的问题

- **Violated invariant:** INV-1、INV-3、INV-4。
- **Evidence class:** reachable
- **Producer and execution path:** Mermaid 围栏 → `fitSequence` → `panels.flush` → `fitSequence`。
- **Source evidence:** P:136,755–781,785–803,875–926；L/src/layout-seq.ts:43–49,112–123；T/src/routes/session/layout.ts:20–24。
- **Canonical-plan evidence:** §6、§10.3、§10.6、§18.C。
- **Responsibility owner:** 时序图容量规划。
- **Concrete behavioral consequence:** 5 列的 `sequenceDiagram\nparticipant A` 通过面板容量检查，但头框循环起始值只有 1，跳过循环后再次分段，直至栈溢出。另一个可达输入为 1,701 行单字硬断点别名、循环发往 B–H 的 500 条消息，共 13,234 字符、502 行；40 列下会先构造约 612 万个头框文本 span，最后才拒绝超面积画面。
- **Pre-R1 baseline behavior on the same path:** 单参与者正常绘制；大样本先计算面积，再分配约 7.85 万格的画布。
- **Minimal correction direction:** 统一分段和头框的实际最低容量判定，在展开重复头框之前执行总面积预算。

### B-02 单列宽边标签会让整张图退回源码

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** `flowchart TD\nA -->|Y| B` → `fitGraph` → `stacked` → `null` → TUI 原文。
- **Source evidence:** P:574,589,691–697,986；L/dist/diagrams/flowchart.js:410–423；T/src/util/rich-markdown.ts:190。
- **Canonical-plan evidence:** §10.5、§11、§16 S3。
- **Responsibility owner:** Graph 端口和标签空间分配。
- **Concrete behavioral consequence:** 标签宽度为 1 时，`space` 等于 3，随即命中 `< 4` 的拒绝条件。40、80、120、200 列均如此。另在 40 列下，25 条同源、带 `long` 标签的边会只给节点正文留 3 列，`wcwidth` 下宽 4 列的 `👩‍🚀` 会使成图达到 41 列而被拒绝。
- **Pre-R1 baseline behavior on the same path:** 短标签图可正常显示；密集图超宽属于原始需求要求修复的情况。
- **Minimal correction direction:** 根据实际标签和不可拆字素的最小宽度确定端口预算及分带容量。

### B-03 硬断点预处理仍会漏掉合法消息，并误改实体

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** 围栏原文 → `Layout.prepare` → 原解析器 → `Layout.wrap`。
- **Source evidence:** P:14–30,984–985；L/src/diagrams/sequence.ts:285–304；L/src/labels.ts:74–88,197–206；L/src/statements.ts:19–39。
- **Canonical-plan evidence:** §10.2、§12、§16 S1。
- **Responsibility owner:** 共享标签断点处理。
- **Concrete behavioral consequence:** `Click->>B: up<br/>down` 被行首 `click\b` 正则整行跳过，原始症状仍存在。`click A "url"; B[one<br>two]` 的第二条语句也被跳过。另 `A["x&#xE000;y"]` 解码后与内部断点相撞，合法字符变成换行。
- **Pre-R1 baseline behavior on the same path:** 时序消息保留字面 br；节点 br 被转为空格；数字实体保留解码后的字符。
- **Minimal correction direction:** 在实际标签语义边界保存硬断点，避免按整行猜测语句类型，并保证断点与解码后的正文互不混淆。

### B-04 时序图丢失注释方位、激活和虚线自消息语义

- **Violated invariant:** INV-2、INV-3。
- **Evidence class:** reachable
- **Producer and execution path:** `parseSequence` 已提供方向、锚点、激活区间及 dashed 标志 → `fitSequence` 生成行。
- **Source evidence:** P:759–767,805–809,820–867；L/src/layout-seq.ts:28–37,61–73,91–98,148–171,199–210。
- **Canonical-plan evidence:** §10.6、§16 S1。
- **Responsibility owner:** 时序图几何与行生成。
- **Concrete behavioral consequence:** 80 列、`A->>B: ok` 后分别写 `Note left of A: ping` 和 `Note right of A: ping`，两者均从第 0 列画 8 列宽的框，左右语义消失。`A-->>A: retry` 使用固定实线。单条 `A->>+B: ping` 的激活行合并在箭头字符串内，找不到独立生命线 span，激活完全不可见。
- **Pre-R1 baseline behavior on the same path:** 原库为 Note 预留对应侧空间，按 dashed 绘制自消息，并在箭头行上应用双线激活。
- **Minimal correction direction:** 将注释空间纳入生命线规划，并让行生成器保留解析器已提供的线型及激活端点。

### B-05 子图代理连接被画成独立普通节点

- **Violated invariant:** INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** `subgraph G[Workers]` 内包含 `A --> B`，结束后 `X --> G` → `lanes` → `stacked`。
- **Source evidence:** P:589,674–681,699–709；L/src/diagrams/flowchart.ts:62–75；L/src/layout.ts:1050–1072,1093–1099。
- **Canonical-plan evidence:** §10.5 明确要求子图标题和代理连接对应正确。
- **Responsibility owner:** Graph 分组端点解析。
- **Concrete behavioral consequence:** A、B 显示 Workers 标题，X 却连接到另一个名为 G 的普通框，图中失去 X 指向 Workers 分组的关系。
- **Pre-R1 baseline behavior on the same path:** `layoutGrouped` 将同 ID 节点解析为分组代理，并从普通节点集合中排除。
- **Minimal correction direction:** 在端口规划前保留现有分组代理的端点语义。

### B-06 Git cherry-pick 仍会截断长标签

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable
- **Producer and execution path:** `gitGraph` → `parseGitGraph` 的 `cherry-pick` 分支 → `commitAttrs`。
- **Source evidence:** P:380–397；L/dist/diagrams/gitgraph.js:222–230,251–255；L/src/labels.ts:331–340。
- **Canonical-plan evidence:** §10.7、§12、§16 S2/S4。
- **Responsibility owner:** Git 图解析器的标签保留。
- **Concrete behavioral consequence:** commit、merge 已传递 `layout`，cherry-pick 仍调用 `commitAttrs(rest)`，使超过 28 列的 ID 或 tag 在排版前被不可逆地省略，即使有 200 列也无法恢复。
- **Pre-R1 baseline behavior on the same path:** 同样截断，属于此次明确要求修复的已支持语法。
- **Minimal correction direction:** 让 cherry-pick 复用同一受限布局标签契约。

### B-07 超预算 Mermaid 仍被接管原生测量

- **Violated invariant:** INV-3、INV-4。
- **Evidence class:** reachable
- **Producer and execution path:** 20,001 至 32,768 字符范围内的 Mermaid 正文 → `fitText` 自定义测量 → `renderMermaid` 拒绝 → `withToolRows`。
- **Source evidence:** T/src/util/rich-markdown.ts:159–164,182–194,231–232；T/src/util/text-budget.ts:4–15；T/src/util/collapse-tool-output.ts:28–41。
- **Canonical-plan evidence:** §10.8 明确要求超预算直接保留原生测量。
- **Responsibility owner:** TUI Mermaid 节点适配器。
- **Concrete behavioral consequence:** 已知不可进入 Mermaid 渲染的正文仍安装自定义测量函数，每个新宽度额外创建缓冲区和视图、重新编码并测量原文。
- **Pre-R1 baseline behavior on the same path:** `f4adeafedc7:packages/tui/src/util/rich-markdown.ts:179,206–209` 直接返回原生文字节点。
- **Minimal correction direction:** 在安装 Mermaid 自定义测量之前完成既有长度预算分类。

## Non-blocking findings

测试文件 303 行，超出方案估算 23 行；该估算没有硬上限。生产代码预算独立通过。

## Follow-up

保留方案第 293 行的既有缺口：部分时序元数据和状态图 Note。此次未新增这些语法的实现责任。

## Rejected speculation

不要求新增图型解析器、SIMD 依赖、全局内容缓存或修改 OpenTUI 原生层。未将字体差异及无实证的未来语法列为阻塞。

## Requirement and traceability coverage

- 已核对固定基线 `f4adeafedc7`、独立升级 `81b6d24d7b5`、R3 审批记录及六个目标文件的实际内容和哈希。覆盖补丁全部 16 个 dist 文件及 TUI 调用链。
- 九型注册、共享度量、标题、分词、列分配、深树、分带、原生宽度、首帧和节点缓存都有实施路径。上述七项缺陷使 INV-1 至 INV-4 尚未通过。
- 新增测试覆盖九型和真实 Markdown 节点，但文字存在、箭头数量及单个 `║` 断言无法验证全部关系归属。基线已正常的行为应按方案作为兼容性对照验证，避免新增只针对中间方案的回归断言。
- `git apply --numstat` 核得补丁 **+709/-84**，合并其他生产文件为 **848 行增删**；按补丁物理行计算为 **1113 行**，均低于 1200。`git apply --reverse --check` 和目标范围 `git diff --check` 通过。
- §23 记录了 27 项红绿、103 项回归、类型检查、历史回放和性能采样。本轮独立执行了只读 Git 检查与关键表达式核算，未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

宽度进入原注册表与布局阶段，首次偏离的修复位置正确。已删除编号退化及多次试画，保留原生 `autonumber`。诊断决策面未发现超预算。

B-01、B-02 使可表示输入仍进入原文展示路径，B-03 至 B-06 使部分成功画面丢失语义。当前主路径未满足完整显示契约。

## Code quality verdict

**BLOCK。** 阻塞原因包括无进展递归、先展开后检查资源限制、重复接管超预算正文测量，以及已有解析信息在新布局中丢失。补丁注册、文件范围和生产行数通过。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，实现审计第 1/3 轮。**

B-01 至 B-07 需要返工并重新进行全范围实现审计。当前差异不得标记 `verified` 或提交。
| 2 | R3 | yes | B-02、B-03、B-04、B-05、B-08 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 2 轮原文

## Blocking findings

P = `patches/lovely-mermaid@0.3.3.patch`，L = `node_modules/lovely-mermaid`，T = `packages/tui`。本轮为 R3 第 2/3 轮实现审计。

### B-08 分段时重复预扣侧注空间，120 列仍会退回源码

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable。
- **Producer and execution path:** 声明 A–U 共 21 个参与者，添加 `A->>B: ok`、`Note left of A: x`、`Note right of A: y`、`Note left of B: z` → `panels`。
- **Source evidence:** P:793,797–804,924–934,960–966；T/src/util/rich-markdown.ts:190。
- **Canonical-plan evidence:** §10.6、§11、§23:537–540。
- **Responsibility owner:** 时序图分段容量规划。
- **Concrete behavioral consequence:** 120 列下，每个侧注方向固定加收 38 列。A、B 分别计费 82、44 列，合计 126，超过容量 121，直接拒绝整图。实际两个参与者及三个单字注释可以排入 18 列。40 和 80 列也能构造同样的错误。
- **Pre-R1 baseline behavior on the same path:** 原版多参与者自然宽度超限，正是本次要求修复的情形。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 分段依据当前事件实际需要的侧注空间计算容量，共享间距只计一次。

### B-02 宽字素预算仍遗漏类和实体成员

- **Violated invariant:** INV-1、INV-2。
- **Evidence class:** reachable。
- **Producer and execution path:** `classDiagram` 中 A 包含 `+String 👩‍🚀`，再从 A 向不同类连接 27 条 `: long` 关系 → `lanes` → `stacked`。
- **Source evidence:** P:675–681,724–743,757–763,1075；L/dist/diagrams/class.js:52–54,212–215；`thirdparty/opentui/packages/core/src/zig/tests/utf8_no_zwj_test.zig:5–19`。
- **Canonical-plan evidence:** §10.2、§10.4–5、§23:538。
- **Responsibility owner:** Graph 最小内容宽度规划。
- **Concrete behavioral consequence:** `nodeMin` 只检查节点名称和分组名称。40 列下，27 条交叠边给成员正文留下 2 列，实际 `wcwidth` 字素占 4 列，生成 42 列画布后被拒绝。
- **Pre-R1 baseline behavior on the same path:** 密集图原本超宽，属于明确要求修复的路径。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 最小宽度与实际绘制使用同一组正文，包括成员分区。

### B-03 链接保护仍会吞掉合法时序消息的 br

- **Violated invariant:** INV-2。
- **Evidence class:** reachable。
- **Producer and execution path:** `sequenceDiagram` 中的 `Click ->> B: "up<br/>down"` → `Layout.prepare` → `parseSeqMessage`。
- **Source evidence:** P:19–22,1046–1048；L/dist/diagrams/sequence.js:99–137,260–281。
- **Canonical-plan evidence:** §10.2、§23:539。
- **Responsibility owner:** 标签硬断点处理。
- **Concrete behavioral consequence:** 新正则仍将这条消息完整匹配为链接保护区。独立核算该表达式后，输出保留原始 `<br/>`。新增测试 T/test/util/mermaid-width.test.ts:305–310 只覆盖无空格的 `Click->>B`。
- **Pre-R1 baseline behavior on the same path:** 保留字面 br，原始缺陷仍存在。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 按实际图型及链接语义保护参数，避免全局语句前缀误判正文。

### B-04 自消息的激活仍完全不可见

- **Violated invariant:** INV-2、INV-3。
- **Evidence class:** reachable。
- **Producer and execution path:** `sequenceDiagram\nA->>+A: ping` → 激活记录 → 自消息行 → 激活绘制。
- **Source evidence:** P:852–857,888–898,910–915；L/src/diagrams/sequence.ts:201–206；L/src/layout-seq.ts:148–171,201–213。
- **Canonical-plan evidence:** §10.6、§23:540。
- **Responsibility owner:** 时序图生命线与箭头行生成。
- **Concrete behavioral consequence:** 自消息的三行都将生命线合入字符串，激活处理只匹配独立的 `│`。带 `+` 和不带 `+` 的画面完全相同。
- **Pre-R1 baseline behavior on the same path:** 原画布保留生命线掩码，在激活区间绘制双线及接头。
- **Round basis (later rounds):** unresolved prior，且相对基线退化。
- **Minimal correction direction:** 自消息也应保留可施加激活状态的生命线。

### B-05 多条代理连接会落到成员正文

- **Violated invariant:** INV-2。
- **Evidence class:** reachable。
- **Producer and execution path:** `subgraph G[Workers]` 内含 `A --> B`，组外分别 `X --> G`、`Y --> G`、`Z --> G` → 代理映射 → 端口分配。
- **Source evidence:** P:596–614,707–714,733–753；L/src/layout.ts:1050–1095。
- **Canonical-plan evidence:** §10.5、§23:538。
- **Responsibility owner:** Graph 分组端口规划。
- **Concrete behavioral consequence:** 三个代理端口依次占用标题、分隔线和成员 A 的正文行。第三条连接在视觉上指向 A。分组身份还被压成布尔值，嵌套代理无法区分目标层级。
- **Pre-R1 baseline behavior on the same path:** 原库将代理解析为组端点，连接落在组框。
- **Round basis (later rounds):** unresolved prior，新增代理映射引入错误归属。
- **Minimal correction direction:** 保留实际组身份，并按该组的端口需求预留标题区域。

## Non-blocking findings

**B-01、B-06、B-07 已关闭。** 已核对终止递归、重复头框预检、cherry-pick 标签传递以及超预算正文提前返回。B-02 的单字符标签、B-03 的实体冲突、B-04 的虚线自消息也已修复。

## Follow-up

保留方案第 293 行记录的部分时序元数据和状态图 Note 支持缺口。

## Rejected speculation

未要求扩充图型、修改原生层或引入新的缓存和并行计算依赖。单次性能采样波动不作为阻塞依据。

## Requirement and traceability coverage

- 已重新核对完整原始需求、R3 审批规格、首轮裁决、返工差异、六个文件哈希、16 个补丁目标及受影响的九型解析和绘制路径。
- 生产增删 **824 加、99 删，共 923 行**；补丁物理口径 **1191 行**，两种口径均通过 1200 行上限。
- 只读 Git 逆向补丁校验与目标差异检查通过。方案第 541–542 行记录了 29 项基线红灯、105 项回归、类型检查、门禁及性能复测。本轮独立核对源码和关键表达式，未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

共享布局、按节点缓存和原生测宽仍属于批准路径，未发现重新引入编号退化或试画重试。但 B-02、B-08 仍会将可绘图判为不可绘，B-03 至 B-05 仍有内容或关系缺失。

## Code quality verdict

**BLOCK。** 当前容量规划与实际绘制使用不同的计费依据，代理映射丢失组身份，硬断点预处理仍错误跨越语法边界。修正应优先统一现有计算和语义来源，避免继续增加特例。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，实现审计第 2/3 轮。**

B-02、B-03、B-04、B-05、B-08 仍阻塞放行。当前差异不得标记 `verified` 或提交。
| 3 | R3 | yes | B-03、B-04、B-09 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 3 轮原文

## Blocking findings

P = `patches/lovely-mermaid@0.3.3.patch`，L = `node_modules/lovely-mermaid`，T = `packages/tui`。本轮为 R3 第 3/3 轮实现审计。

### B-09 横向主链遇到宽字素会抛出异常，退回源码

- **Violated invariant:** INV-1、INV-2、INV-3。
- **Evidence class:** reachable。
- **Producer and execution path:** `flowchart LR` 下 `A["👨‍👩‍👧"] -->|Y| B --> C --> D`，40 列、`wcwidth` 模式 → `horizontal` → `centered`。
- **Source evidence:** P:30–44,64–69,570–572,593–595,631–636,654；`thirdparty/opentui/packages/core/src/zig/tests/utf8_wcwidth_test.zig:269–275`；T/src/util/rich-markdown.ts:190,248–249。
- **Canonical-plan evidence:** §10.2、§10.5、§18.1。
- **Responsibility owner:** Graph 横向主链最低宽度规划。
- **Concrete behavioral consequence:** 4 个节点、1 条带字边和 2 条空边的固定最低宽度恰为 40 列。首节点正文只分到 5 列，家庭 emoji 在 `wcwidth` 中占 6 列且不可拆分。居中时计算出 `repeat(-1)`，抛出异常后 TUI 展示源码。8 和 12 节点的同构图在 80 和 120 列也会触发。
- **Pre-R1 baseline behavior on the same path:** 原库按自然宽度绘制，四节点样本约 33 列，能够成图。当前改动引入新的拒绝行为。
- **Round basis (later rounds):** strict class，原有可绘行为退化。
- **Minimal correction direction:** 横向布局应与纵向布局共用不可拆字素的最低宽度约束，在选择几何布局之前判定容量。

### B-04 单字符侧注仍然丢失左右方位

- **Violated invariant:** INV-2、INV-3。
- **Evidence class:** reachable。
- **Producer and execution path:** 本轮新增的 `side notes sharing a gap` 用例 → `geometry` → Note 行生成。
- **Source evidence:** P:793–800,825–829,872–888；T/test/util/mermaid-width.test.ts:318–324；L/src/layout-seq.ts:28–36,70–98。
- **Canonical-plan evidence:** §10.6、§23:548,551。
- **Responsibility owner:** 时序图注释空间和位置计算。
- **Concrete behavioral consequence:** 新增用例中的单字符注释只预留 5 列，绘制却在间隙小于 6 列时改用整幅宽度。独立核算 40、80、120 列均得到 A 的生命线位于第 5 列（从 0 起），左注 `x` 和右注 `y` 均占第 3–7 列，覆盖同一生命线。现有断言仅检查文字出现，无法检出方位丢失。
- **Pre-R1 baseline behavior on the same path:** 原库分别计算左、右注释位置；缩减为 A、B 两个参与者即可观察原版正确的左右关系。
- **Round basis (later rounds):** unresolved prior；本轮新增计费逻辑与原绘制阈值不一致。
- **Minimal correction direction:** 让注释绘制使用规划阶段确定的实际间隙及最小框宽，保留左右锚点。

### B-03 流程图仍会把普通节点误判为链接语句

- **Violated invariant:** INV-2。
- **Evidence class:** reachable。
- **Producer and execution path:** `flowchart TD` 下 `Link --> B["up<br/>down"]` → `Layout.prepare` → `parseGraph` → `cleanLabel`。
- **Source evidence:** P:19–23,1053–1055；L/dist/diagrams/flowchart.js:38–84,198–213,267–284；L/dist/labels.js:198–204,229–233。
- **Canonical-plan evidence:** §10.2、§23:550。
- **Responsibility owner:** Mermaid 标签硬断点处理。
- **Concrete behavioral consequence:** 流程图解析器将 `Link` 识别为合法节点 ID，预处理却将整段匹配为链接保护区。独立执行当前正则，原始 `<br/>` 留在字符串中，随后被 `cleanLabel` 折成空格；把节点改名为 `Lnk` 即恢复硬断点。
- **Pre-R1 baseline behavior on the same path:** 将 br 折成空格，属于本次明确要求修复的原始缺陷。
- **Round basis (later rounds):** unresolved prior。
- **Minimal correction direction:** 让链接保护遵循对应解析器实际接受的语句及参数边界，避免用共享前缀正则猜测标签归属。

## Non-blocking findings

**B-01、B-02、B-05、B-06、B-07、B-08 已关闭。** 本轮修正了成员分区宽度、分组代理端口及重复预扣侧注空间。B-04 的自消息激活和 B-03 的带空格时序消息也已修复，剩余问题见上。

## Follow-up

保留方案第 293 行记录的部分时序元数据和状态图 Note 支持缺口。

## Rejected speculation

未将未来图型、额外 SIMD 依赖、未测字体差异或单次性能波动列为阻塞。

## Requirement and traceability coverage

- 重新核对 R3 批准规格、固定基线、前两轮裁决、六个目标文件及哈希、补丁全部 16 个目标文件、九型解析和 TUI 消费路径。
- 生产代码 **+831/-99，共 930 行**；补丁物理口径 **1198 行**，均符合 1200 行上限。补丁逆向检查和目标 Git 差异检查通过。
- §23:553–555 记录了 32 项基线红灯、108 项回归、类型检查、门禁、660 次宽度验证、275 对帧验证和性能复测。本轮独立执行只读 Git 检查及关键表达式核算，未独立运行 Bun 或数据库实验。

## Primary-path and fallback verdict

共享度量、节点缓存、解析前保留硬断点和绘制前规划几何仍属于批准路径。编号退化及多次试画已经删除。B-09 仍使可绘输入落入原文路径，B-03 和 B-04 仍损失标签语义。

## Code quality verdict

**BLOCK。** 横向布局与其余布局的字素最低宽度、侧注规划与绘制阈值、链接保护与原解析器语法三处仍不一致。应在各自责任模块统一约束，避免增加异常后的备用绘制路径。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，实现审计第 3/3 轮。**

B-03、B-04、B-09 仍为阻塞项。实现审计轮次已用尽，按 policy 第 597–600 行保留为用户开放决定。当前差异不得标记 `verified`、提交或宣告完成。
| 4 | R3 | yes | B-10 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 4 轮原文

## Blocking findings

### B-10 跨生命线注释遇到宽字素仍会异常退回源码

- **Violated invariant:** INV-1、INV-2、INV-3。
- **Evidence class:** reachable。
- **Producer and execution path:** `wcwidth` 模式下，以下合法围栏内容经 `parseNoteAnchor` → `fitSequence` → 注释框绘制：

```text
sequenceDiagram
A->>B: ok
Note over A: 👨‍👩‍👧‍👦
```

- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:800–818,879–892`；`thirdparty/opentui/packages/core/src/zig/tests/edit-buffer_test.zig:1265–1271,1342–1344`；`packages/tui/src/util/rich-markdown.ts:190,248–249`。
- **Canonical-plan evidence:** `docs/plans/mermaid-terminal-reflow.md:101–103,136,140`，要求按实际字素宽度保留注释及图形。
- **Responsibility owner:** 时序图注释几何规划。
- **Concrete behavioral consequence:** 现有间距规划跳过 `over` 注释。A、B 的生命线位于第 2、8 列，注释框最多占 8 列。OpenTUI 原生测试确认该家庭字素占 8 列，扣除框线后计算出的填充为 `(8-2-8)>>1 = -1`。独立执行表达式确认触发负数 `repeat` 异常。40、80、120 列均有相同结果，最终 TUI 展示源码。
- **Pre-R1 baseline behavior on the same path:** `node_modules/lovely-mermaid/src/layout-seq.ts:28–37,61–69,130–133` 会为 `over` 注释分配间距，原库将该字素计为两列，能够成图。
- **Round basis (later rounds):** strict class。相对于固定基线出现新的可绘图退化，属于已批准的注释和宽字素责任范围。
- **Minimal correction direction:** 在确定生命线位置前，将 `over` 注释的不可拆字素与框线最低需求纳入同一几何预算；不通过捕获异常、裁剪或另画一张图处理。

## Non-blocking findings

**B-03、B-04、B-09 已关闭。**

- 流程图和类图分别按原解析器的语句类型保护链接，`Link` 普通节点的换行恢复。
- 单字符侧注使用实际几何边界，左右方位恢复。
- LR 主链按 `Layout.minimum` 计算最低宽度。此前 40、80、120 列样本分别需要 41、81、121 列才进入横排，避免了原先的负数填充。

B-01、B-02、B-05、B-06、B-07、B-08 的关闭结论保持。

## Follow-up

保留原计划第 293 行记录的部分时序元数据、状态图 Note 支持缺口。

## Rejected speculation

未将未来图型、额外并行依赖、未实测字体差异或非等量压力样本的性能差异列为阻塞。

## Requirement and traceability coverage

- 已复核原始需求、R3 批准规格、前三轮裁决、当前六个文件哈希、16 个补丁目标和九型直接行为路径。
- 生产代码 **+839/-105，共 944 行**；按补丁物理行计 **1200 行**，两种口径均通过上限。
- Git 逆向补丁检查、目标差异检查通过。计划第 573–575 行记录了 35 项基线红灯、111 项回归、类型检查、门禁及性能复测。本轮独立执行了只读 Git 检查和关键几何表达式实验，未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

原始 br 症状、编号退化及横向宽字素的修复路径正确。未发现新增试画重试或备用成功路径。B-10 仍使合法输入进入原文展示路径。

## Code quality verdict

**BLOCK。** 注释规划和实际绘制对 `over` 的最低宽度约束仍不一致。应直接修正该责任路径，并保持生产行数上限。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，当前实现差异。**

B-10 为本轮唯一阻塞项。当前差异不得标记 `verified` 或提交。
| 5 | R3 | yes | B-11 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 5 轮原文

## Blocking findings

### B-11 跨生命线注释忽略内容自然宽度，宽屏仍会强制拆词

- **Violated invariant:** INV-2，能够容纳的单词不应拆分，列宽应根据内容和剩余画布调整。
- **Evidence class:** reachable。
- **Producer and execution path:** 以下普通时序图经 `reserveNote` → `geometry` → `allocate` → `wrap`：

```text
sequenceDiagram
A->>B: ok
B->>C: ok
Note over B: Authentication
```

- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:77–83,800–831,887–898`；原版 `node_modules/lovely-mermaid/src/layout-seq.ts:61–69,77–87`。
- **Canonical-plan evidence:** `docs/plans/mermaid-terminal-reflow.md:102,136–137,140,283`，要求自然需求参与分配、避免过度拆词。
- **Responsibility owner:** 时序图注释宽度规划。
- **Concrete behavioral consequence:** `reserveNote` 算出了自然宽度 18，却只让最低宽度 6 参与 `over` 注释布局。独立核算现有几何与断行表达式得到：

  | 可用列宽 | 生命线位置 | 注释正文宽度 | 实际拆分 |
  |---:|---|---:|---|
  | 40 | 2、8、14 | 7 | `Authent` / `ication` |
  | 80 | 2、8、14 | 7 | `Authent` / `ication` |
  | 120 | 2、8、14 | 7 | `Authent` / `ication` |
  | 200 | 2、8、14 | 7 | `Authent` / `ication` |

- **Pre-R1 baseline behavior on the same path:** 原版根据注释文本扩展相邻间距，生命线位于 2、13、24，画布仅需 28 列，`Authentication` 完整显示在一行。
- **Round basis (later rounds):** strict class。原有正常显示的文字发生退化，并直接违反用户要求的内容自适应和避免过度拆分。
- **Minimal correction direction:** 将 `over` 注释的自然宽度纳入现有列宽分配，在空间充足时保留完整词，空间不足时再折行；保留已修复的字素最低宽度。

## Non-blocking findings

**B-10 已关闭。** 普通布局与分段布局现在共享 `reserveNote`。独立核算 40、80、120 列下的八列家庭字素样本，注释框均为 12 列，左右填充各 1 列；另核算 1,300 组单字素几何组合，未发现负填充或越界。

B-01 至 B-09 的关闭结论保持。

## Follow-up

保留方案第 293 行的部分时序元数据、状态图 Note 支持缺口。

## Rejected speculation

未要求增加解析器、跨节点缓存、SIMD 依赖或修改 OpenTUI 原生实现。B-11 有可执行输入、明确的宽度计算和基线行为对照，属于实际排版回归。

## Requirement and traceability coverage

- 已复核原始需求、批准的 R3、历次裁决、六个文件哈希、补丁全部 16 个目标文件和九型直接行为路径。
- 生产代码 **+839/-105，共 944 行**；补丁物理口径 **1200 行**，符合上限。
- Git 逆向补丁校验和目标差异检查通过。
- 方案第 579–581 行记录了专项 36 项、三文件 112 项、类型检查、门禁、历史回放和性能复测。本轮独立执行了只读 Git 检查与几何表达式实验，未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

硬断点、共享度量、节点缓存和编号退化删除符合批准路径。当前 `over` 注释仅参与最低宽度计算，内容自然需求仍未进入列宽分配。

## Code quality verdict

**BLOCK。** B-10 的实际异常已修复，但相同责任路径仍存在可证明的过度拆词。应直接补完整体几何分配，避免增加新的绘制分支或事后重试。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，当前实现差异 `8e81cce26d7e…`。**

B-11 为唯一剩余阻塞项。按方案记录的追加轮次，本轮已是第 2/2 次追加审计。保留为用户开放决定，当前差异不得标记 `verified`、提交或宣告完成。
| 6 | R3 | yes | B-12 | 见下方原文 | BLOCK | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 6 轮原文

## Blocking findings

### B-12 注释自然宽度重复计费，导致原本能完整显示的消息被拆词

- **Violated invariant:** INV-2。根据可用空间调整列宽，避免拆分能够完整容纳的单词。
- **Evidence class:** reachable。
- **Producer and execution path:** 以下合法时序图 → `fitSequence` → 注释宽度分摊 → `allocate` → 消息折行。

```text
sequenceDiagram
A->>B: AuthenticationResponseReceived
Note over A: Authentication
```

- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:77–115,816–847,887–898,917–919`。
- **Canonical-plan evidence:** `docs/plans/mermaid-terminal-reflow.md:102,137,140,594–595`。
- **Responsibility owner:** 时序图的共享间距分配。
- **Concrete behavioral consequence:** 新增的注释分摊将已经能容纳整条注释的消息间距再次作为独立需求计费。独立执行当前分配和断行表达式，结果如下：

  | 可用宽度 | 分配的三个间距 | 消息正文宽度 | 消息显示 |
  |---:|---|---:|---|
  | 40 | 10、28、3 | 27 | `AuthenticationRespons` / `eReceived` |
  | 41 | 10、29、3 | 28 | 同上 |
  | 42 | 10、30、3 | 29 | 同上 |
  | 43 | 10、31、3 | 30 | 完整一行 |

  40 列下，现有几何只需将生命线放在第 6、37 列，即可同时完整容纳 30 列消息和 18 列注释框。

- **Pre-R1 baseline behavior on the same path:** `node_modules/lovely-mermaid/src/layout-seq.ts:51–69,77–87,216–233` 根据实际跨度计算需求。该样本原版画布宽 38 列，消息和注释均可完整显示。上一轮实现的消息正文也有 30 列。
- **Round basis (later rounds):** introduced by delta，且相对固定基线发生直接回归。
- **Minimal correction direction:** 注释自然宽度应按整个覆盖区间计算，扣除已有消息间距能够提供的空间，再分配不足部分。

## Non-blocking findings

**B-11 已关闭。** 独立核算七种注释锚点与四档宽度，共 28 组，均能完整容纳 `Authentication`。原始 B-11 样本现在分配 `[3,10,10,3]`，注释正文可用 15 列。

B-01 至 B-10 的关闭结论保持。八列家庭字素仍获得完整的注释框空间。

## Follow-up

保留方案第 293 行的既有缺口：部分时序元数据、状态图 Note。

## Rejected speculation

未要求全局最优布局、增加解析器、引入 SIMD 或新增缓存。B-12 的问题有明确输入、可复算的分配结果及原版完整显示的行为对照。

## Requirement and traceability coverage

- 已复核原始需求、R3、历次审计记录、六个目标文件、16 个补丁目标及九型直接行为路径。
- 生产代码 **+845/-105，共 950 行**；补丁物理口径 **1200 行**，满足上限。
- Git 逆向补丁检查和目标差异检查通过。方案第 596–597 行记录了专项 37 项、三文件 113 项、类型检查、门禁、历史回放和性能复测。本轮独立执行只读 Git 检查和分配表达式实验，未独立运行 Bun 或数据库实验。

## Primary-path and fallback verdict

共享布局、显式换行、实际测宽、节点缓存和编号退化删除符合批准方向。此次自然宽度分摊仍在主路径内，但引入了 B-12 的空间重复计费。

## Code quality verdict

**BLOCK。** 注释和消息共享同一空间，应在同一分配模型内表达实际需求，避免独立计费造成不必要的拆词。

## Release verdict

**BLOCK — `docs/plans/mermaid-terminal-reflow.md`，R3，补丁 `bd064f4cf36c…`。**

B-12 为唯一剩余阻塞项，属于本轮注释自然宽度修改的直接回归。按方案记录，本次追加审计轮次已用尽，保留为用户开放决定。当前差异不得标记 `verified`、提交或宣告完成。

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 7 | R3 | yes | none | 见下方原文 | APPROVE | ses_d6bf62c01ffeqYb96oLiHcEkFX |

### 实现审计第 7 轮原文

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-12 已关闭，B-01 至 B-11 的关闭结论保持。**

`patches/lovely-mermaid@0.3.3.patch:794–848` 统一使用区间需求和累计宽度计算剩余缺口，删除消息与注释各自平摊的逻辑。头框尺寸确定后只调用一次列宽分配。

独立核算结果：

- B-12 样本在 40、41、42、43、80、120、200 列及两种消息顺序下，均得到 `[4,31,3]`，实际占 37 列，30 列消息完整显示。
- B-11 的七种注释锚点、四档宽度共 28 组全部保留完整单词。
- 2,250 组双区间约束对照中，629 组可完整容纳、1,621 组存在空间冲突；容量判断、顺序一致性和宽度边界检查均通过。

以上为独立的内存几何核算。

## Follow-up

保留 `docs/plans/mermaid-terminal-reflow.md:293` 的既有缺口：部分时序元数据和状态图 Note。

## Rejected speculation

不要求全局最优布局、新增解析器、SIMD 依赖或额外缓存。未发现需要引入这些机制的实际回归。

## Requirement and traceability coverage

- 完整复核固定基线 `f4adeafedc7`、独立升级 `81b6d24d7b5`、R3 批准规格、六个目标文件及补丁全部 16 个目标文件、61 个 hunk。
- 九型布局、显式断行、自动换行、关系保留、原生测宽、首帧高度和缓存均有对应实施路径及行为验证。
- 新增共享区间测试 `packages/tui/test/util/mermaid-width.test.ts:421–430` 同时覆盖基线存在的 br 缺陷及消息顺序。
- 生产代码 **+845/-105，共 950 行**；补丁物理口径 **1200 行**，符合上限。
- Git 逆向补丁校验、文件哈希和目标差异检查通过。方案第 614–617 行记录了专项 38 项、三文件 114 项、类型检查、门禁 321 项、历史回放及性能复测。本轮未独立执行 Bun 或数据库实验。

## Primary-path and fallback verdict

**通过。** 宽度与内容约束在绘制前统一处理，分段和正常布局共用几何判断。已移除重复分摊、试画重试和编号退化，保留既有 `autonumber`、原生预算及不可绘输入契约。未发现新增备用成功路径。

## Code quality verdict

**通过。** 本轮减少了重复分配和跨区间重复计费，未增加生产文件、公共配置或独立绘制路径。未发现新的阻塞性质量问题。

## Release verdict

**APPROVE — `docs/plans/mermaid-terminal-reflow.md`，R3，全范围实现审计。**

批准仅适用于本次核对的实际差异，补丁哈希 `d3ceaaa5e8a289715ad9eedd8e3ab04b53611ea3`，测试哈希 `46dfed9dd2a6b9387e55c8115876bad5566bc6a4`。
