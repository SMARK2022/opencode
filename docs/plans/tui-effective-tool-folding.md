# Canonical Implementation Plan: TUI 有效工具卡折叠

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope
>
> Requirement source: 本会话的原始用户请求，见第 1 节
>
> Implementation allowed: no
>
> Last updated: 2026-12-01
>
> Fixed pre-R1 baseline: `d50ece36e8b91907d3a81690415116394688803b`
>
> Target: `verified-implementation-and-commit`

## 1. Verbatim Requirement

> 修复无效折叠。 Edit、Write、ApplyPatch 和 Bash 只有在收缩确实隐藏了部分内容时，才显示展开入口。长行 diff、分栏行数和 Unicode 计数是同一个问题的三种触发条件，放在同一个 PR。

> 我想的是说，看一看能不能避免说我们在后验的去进行这个无效折叠的检测，因为这样的话本身相当于你还要多次开销去判断一下这个东西到底有多长，这本身就会带来负担。我想的是说我们在前面就前验的、先验的去把这个东西解决掉。

> 就是比如它的阈值是50，OK，那我要去收缩的点呢，就是说显示前面50行，后面的点呢，就是再加一行那个允许展开和收缩标签，你看看可不可以这样？

> 我建议保留你说的底部标签，并把触发规则定成：收缩有内容可隐藏，而且算上提示和留白后，卡片确实更矮。

> 因此我对你的生产文件的修改数量不超过5个，改动行数不超过320行。同时不要引入任何用户没有要求的一些各种各样的接线等逻辑。

原文列明五行长 diff、10 删 + 10 增的短 split diff、401 个 emoji 三个触发器，并指明 generic 文本消费同一预览。50 是假设值；当前预览预算为 10，现有底部提示 1 行加前置留白 1 行。验收按实际预算换算。原文要求执行所列阶段和审计门禁，验证后提交一个本地 commit。

用户续充要求：「最终完成之后。可以进行一次相应的Push，Push的时候它会触发Preflight，你就可以看一下最终的Preflight到底通不通过，同时自己进行HTTP API测试。」随后确认顺序：「你在干什么？你改完了吗？没改完你弄这干嘛呀？」先完成本地验证、独立复审与提交，再执行 `packages/opencode` 的 `bun run test:httpapi`，做一次与任务对应的正常 push 并观察该提交的 Preflight 终态；不创建 PR。这些是交付步骤，不改变 R2 的生产方案。

第三轮实现审计后，用户在确认问题和原限制的问答中授权「修订并重审 (Recommended)」。在同一 canonical plan 上保留冻结基线和完整原始范围，并开启新一轮独立计划及实施审计。

## 2. Explicit Non-Goals

- 不改工具执行、diff 生成、持久化、审查、协议、工具标题或换行/分栏配置。
- 不重做 Notebook 局部预览的产品规则；它只迁移共同预览接口。Execute 的内联错误摘要仍按原有省略号规则输出。
- 不改 Session viewport 的窗口、重测、粘底和 interaction store；不增加测量渲染树、回调布局、备用渲染器、开关或跨消息缓存。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `AGENTS.md`, `packages/tui/package.json`, `packages/tui/bunfig.toml` | 小范围 TS 修改；包目录运行 Bun tests/typecheck；现有 Solid/OpenTUI 测试 preload。TUI/plan 路径无更近 `AGENTS.md`。 |
| `CONTEXT.md:54-58,189-199` | Model Tool Output 和 managed full output 是上游 Session 合同；这里只决定 TUI 如何展示既有输入。 |
| `docs/adr/README.md:46-50` | 现有唯一 ADR 0001 是 triage 规则，与本任务无交集。 |
| `.opencode/policy/first-principles-engineering.md`, `.opencode/templates/canonical-plan.md` | 基线、单一路径、回归与独立审计门禁。 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `packages/opencode/src/tool/{edit.ts:382-400,write.ts:209-235,apply_patch.ts:511-558}`; `packages/core/src/{file-mutation.ts:133-146,tool/edit.ts:263-274,tool/apply-patch.ts:332-340,tool/file-diff.ts:128-145}` | 正常和有界标记均为单个文件的 patch；ApplyPatch 的聚合 diff 与逐文件卡片数据分开。 | Reachable |
| `packages/tui/src/routes/session/index.tsx:2730-2833,3053-3054,3317-3685,3981,4020-4240,4324-4339` | 当前首次判定、共享 owner、渲染分支与无 diff 的删除摘要。 | Observed |
| `packages/tui/src/routes/session/layout.ts:3-25`; `index.tsx:386-419,1790-1835,2468-2484` | 真实消息宽，现成的无渲染树 native 字形/换行测量用法。 | Observed |
| `packages/tui/src/util/{preview-diff.ts,collapse-tool-output.ts}`; `packages/tui/src/routes/session/notebook-tool.tsx:12-64,94-304,423-484` | 现有裁剪与使用者；识别内部兼容的 Notebook 元数据形态。 | Observed |
| `packages/opencode/src/tool/shell.ts:634-640`, `packages/opencode/src/session/processor.ts:1094-1116`; `packages/core/src/tool/notebook-view.ts:64-105` | Bash 失败时保留终端进度并显示错误；大型非插入 Notebook 编辑只有 `diffOmitted` 和摘要。 | Reachable |
| 已安装 `@opentui/core/index.js:4110-4128,4416-4778`, `text-buffer-view.d.ts` | 原生 diff 读首个文件；unified 顺序读 hunk 行，split 按上下文/EOF 标记分隔变更组再对齐；renderer 支持 word/none。 | Observed |
| 已安装 `@opentui/core/index.js:3264-3288,3440-3449,3483-3498,4459-4491,4738-4777` | 行号槽的基宽为 `max(3, digits(max(列虚拟行数, 列实际行号)) + 2)`；增删符号槽在整列共享。unified context 使用新文件行号，split context 在各自列使用旧/新文件行号。Write 显式 `paddingRight=1` 还会传给 `LineNumberRenderable` 的 Yoga 外层，占一列。 | Observed |
| 提交 `1936c3de4` 的 `packages/opencode/src/tool/apply_patch.ts` | 并行的 Add File 覆写修复保持 `metadata.files[].patch` 单文件和 `renderFileDiff` 合同，本计划按原冻结基线审查 TUI，不纳入该提交。 | Reachable |
| `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:65-141,189-251,554-695` | Session 真帧、点击、布局与独立文件状态；内存实验复用该 harness。 | Observed |
| `packages/tui/test/routes/session/{block-tool-collapse.test.tsx,block-tool-preview-once.test.tsx,block-tool-visible-once.test.tsx,shell-output-spacing.test.ts}`; `test/cli/tui/inline-tool-wrap-snapshot.test.tsx`; `test/util/{tool-display.test.ts,preview-diff.test.ts}` | 原组件契约、解析完整性、一次预览构造、历史测试中的 JSX 接口和已经过时的字符串断言。 | Observed |

## 5. Current Behavior

```text
tool part -> Bash/new Write/generic text or Edit/overwrite/ApplyPatch patch
          -> JSX preview uses bounded text / parsed diff
          -> independent raw line and UTF-16 counts to BlockTool
          -> BlockTool chooses collapsed, mounts preview and shows footer
          -> click changes content owner; footer can change without revealing anything
```

正文预览先构建一次，展开时隐藏预览、重新构建完整正文；不能改成先挂载完整正文再测量或每次点按重建预览。错误是同一卡片的第二段内容，有短错误直出、长错误可展开的基线测试。运行中的 Bash、Bash 右键模型上下文和权限审查卡有显式禁折叠入口。ApplyPatch 一条 part 有多张独立卡，历史 delete 可以只有 `-N lines` 摘要。Notebook structured 的摘要、截断提示和历史省略 metadata 由其自己的 adapter 解释。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 普通 Unicode 文本、长命令、行末换行 | Shell input/output、Write `content`、generic `output`、part error | JS string；普通 Shell 自有 trim/stripAnsi | `Shell` / `WriteSource` / `GenericTool` / `BlockTool` | 文本预览 | Observed |
| 同一文件一至多个 hunk、长源码行、分栏 replace、无末尾换行标记 | 上表 `renderFileDiff`、历史 SDK tool part | 元数据存 unified patch 内容；UI 可按不同宽度/配置选择不同视图 | `DiffView` / `DiffPreview` | diff 预览 | Observed |
| 内容不含实际 patch 的历史 delete | ApplyPatch legacy files | `parseApplyPatchFiles` 只允许 delete 无 patch | 摘要卡 | ApplyPatch | Reachable |
| 已裁剪 hunk、看起来像头的合法 `---`/`+++` 正文、多文件 utility 输入 | 已有 `preview-diff` 测试和历史 preview seam | 保留已覆盖 parser 行为；三种文件卡每张只消费一个 patch | `previewDiff` | diff 预览 | Observed |
| 状态换源、错误和 Notebook 摘要 | live/replay part、plugin Notebook view | 上游已经提供 view 元数据或 `state.status` | 同一容器，原 state key 与输入路由 | producer adapter / BlockTool | Reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | Edit、Write 两态、ApplyPatch、Bash、共享 generic 的入口代表正文确实有隐藏内容；暂不折叠时直接显示完整正文。 | 用户要求与三组实际 frame | `legacy card section gaps...` 覆盖长输出正例；需补反例。 |
| INV-02 | 预览留正文预算，提示和留白另占空间；临界时整卡要比无折叠提示的直接展示更矮。提示放得下一行时，10 行预览对于 12 行正文不折，13 行可以折；提示在窄终端换行时仍按其实际高度判断。 | 用户给出的 50/51/52(53) 换算，现有 footer 在两种状态均保留 | `legacy card section gaps...` 锁定 1 行留白；补宽窄边界。 |
| INV-03 | diff 以视图决定实际正文单位：unified 顺序读、split 按组对齐；忽略头及 EOF 标记的行成本，同时计入实际显示的行号和共享符号槽。保留 parser 合法性与既有有效长行折叠。文本字符限制为 Unicode 码点。 | OpenTUI、工具生产者、原始及追加宽度真帧 | `preview-diff`、`tool-display`。 |
| INV-04 | 先验、同步、只为实际裁切准备一份预览；没有完整正文的试挂载、完整字符串事后比较或并行长度规则。保留正文卸载/再挂载、一次预览构建和 per-file/右键行为。 | 用户性能要求；首帧、往返和驻留用例 | `block-tool-preview-once`, `block-tool-visible-once`, `block-tool-collapse`, `apply_patch keeps long per-file...`, `legacy shell context view...`。 |
| INV-05 | 同一入口承担长错误的展开；Notebook 保持既有 source/结构化显示、错误原文、摘要和动作；无 patch 摘要以及运行态/审查禁折叠照旧。 | 直接受共同接口影响 | `block-tool-collapse`、`legacy ...` Notebook/Delete、审查卡回归。 |
| REQ-06 | 生产文件最多 5 个；新增加删除不超过 320 行；仅本任务路径进入一个已验证的提交。 | 用户硬限与终态 | `git diff --numstat`、审计与 commit 检查。 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01/03 | 原始长度作为是否折叠的另一份事实：diff 的头/行/字符都被统计；clip 只看各 hunk 的两侧配额，且 `changed` 混合了正规化与真实截断。 | diff 预览出口 + BlockTool 旧尺寸合同 | 同一个 diff 模式切换后实际 20/10 行，5 行长 diff 可完整显示，旧 raw flag 在这些情况下仍为 true。 |
| INV-01/03 | `.length` 决定是否折叠，而 `collapseToolOutput` 按码点裁剪并报告溢出；中间预览只取 `.output`。 | 文本预览出口 + BlockTool 旧尺寸合同 | 401 emoji 加尾哨兵：812 UTF-16 units，411 code points；命令间距加入后仍低于 800 码点。 |
| INV-02/04 | 容器领取 estimates 后独立决定是否挂出 footer，预览 producer 根本没收到折叠需净省高度的任务。 | `BlockTool` props 与预览 producer | 真帧原样、实际 body height 相同。现有预览先验卸载完整正文机制可以直接保留。 |

反馈回路：包目录通过 `bun -e` 把现有 `session-message-render.test.tsx` 的 test 注册替换成空注册，追加 probe，用已装 `transformSolidSource` 编译成内存模块并解析原 imports，保留真实 `withRenderedSession`/`messageFrame`/`click`。用 `---/+++/@...` 三行头：(A) width 120、`-old` 和 `+${"a".repeat(840)}DIFF-TAIL`；(B) width 200、一个 10/10 replace hunk，短行 `old 0`...`old 9`、`new 0`...`new 9`；(C) width 80、Bash stdout `String.fromCodePoint(0x1f600).repeat(401) + " TEXT-TAIL"`。等待正文标记、记录展开入口、真实鼠标点击，再比较忽略 footer 的正文及 `messageFrame` 行数。无入口为 green；有入口但相同正文或折叠不省高度为 red。基线实测 A `899 chars, 5 lines, same=true, 18→18`，B `23 raw lines, same=true, 18→18`，C `812/411, same=true, 22→22`，命令退出 1：`3 ineffective fold(s)`。第 16 节把同一场景变成可直接重复运行的 Session 用例。

单变量核验：B 改为 width 120 时 unified 的正文 20 行，正确裁到 10；C 换等量 ASCII 在 width 80 不产生入口；增加到 1200 个 ASCII 时正文确实被裁。长 diff 仅改变 width 与增加 153 个 `a` 后，在 width 220 正文尾标记只在展开可见（实际帧 18→22）。裁切继续由正文 producer/渲染器完成，问题发生在其结论没有成为容器的唯一输入。

现有预检用固定的最小行号槽，产生可达的回归。相同宽度 120 和四行 context、一行删除、一行 720 ASCII 新增，四位数起点正文 13 行但无入口（卡片 19 行），一位数起点正文 12 行且无入口（卡片 18 行）。将一位数样本改为 723 字符，已观察到实际 13 行但仍无入口。`createTwoFilesPatch` 的第 1004 行生成 918 字符 patch，旧预检只给 2 行节省；原生测量 720 字符在 104/101 列占 7/8 行。源码证明列位数由实际映射的行号和虚拟行数共同决定；按两个真实来源调整宽度而非添加行为例外。

新建 Write 同一路径实测：100 列终端里，90 列行号盒的 code 实际宽 85，1040 或 1032 ASCII 各占 13 行却无入口，1020 ASCII 占 12 行直接显示。`WriteSource` 的显式 `paddingRight={1}` 既进入渲染盒，也进入其 gutter 计算；完整正文证明按 86 列起步，确认两位数后用实际可证明的 85 列。测量 `[1020, 1032, 1040]` 时两宽的原生行数依次是 `[12,12]`、`[12,13]`、`[13,13]`。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 真实文本 prefix、行/码点/换行 | `collapse-tool-output.ts` 的卡片预览入口 | 返回真实 prefix 和能确认的节省行数，仅为达到容器传进的查找上限扫描 | 它有原串和截止位置，能边扫描边给出证据 | 容器收到 JSX 后无法判断 Unicode 或源码行。 |
| diff hunk 裁切、视图行预算、可节省正文 | `preview-diff.ts` | 一次 parser 遍历得到 parser-safe preview 与实际节省行数下界 | hunk 行/变更组是判定单位 | 标题统计、字节数和文件头都不是视图。 |
| 费用、入口、正文和错误生命周期 | `BlockTool` | 合并正文及错误的预览结果，扣除一次实际提示区费用；无净节省时直接显示完整正文 | 已持有 footer、错误、状态与点击 | producer 不重复 container chrome 和交互。 |
| 历史 Notebook 摘要 | `notebook-tool.tsx` | 通过可选预览工厂交付既有 Notebook 视图，保留其触发和选择 | 元数据和 summary 行只对本 adapter 有意义 | BlockTool 不再反解 metadata 或接受其 estimates。 |

## 10. Single Approved Primary-Path Design

```text
display bytes and view -> bounded prefix + preflight saved rows -> optional lazy preview
                       -> BlockTool sums savings, pays footer once -> renders preview OR full body
```

- 卡片预览沿用 10 行正文和文本 800 码点两种预算。`BlockTool` 用同一 `Click to expand` 字面量渲染和计算提示，在正文宽度足够时直接取 1 行、否则用原生 word wrap，另加 1 行前置留白。仅比较收缩卡和不带提示的完整卡；不从正文预算扣提示。在 100 列终端该成本是 2 行，24 列终端该成本是 3 行。
- **Text**：保留并复用 `collapseToolOutput` 的输出/溢出语义，将 (`split`/`Array.from`) 整串工作换成有界 prefix 扫描。取到 800 码点或 10 行的 cutoff 即知有无尾部，不从 `.length` 重新推断。只在确实溢出时证明省行，先在有界 prefix 找 cutoff 之后的换行，够证明即停。其余用原生 word wrap：从预算与宽度给出初始样本，有需要时扩大样本，部分样本最后一行暂不计；有证据立即停。10 行是预览上界；仅短临界内容量最多 800 码点的已裁剪预览。Write 先扣显式 padding 与最小行号槽，实际证明虚拟行数达两位数后按真实槽宽继续证明一次（部分样本先扣最后一行）；短预览一位数宽已确认到 10 时直接用 10 封顶，否则槽宽不会因为该预览增长。普通 `<text>` 和由命令/空行/输出组成的 Shell 使用实测 `ctx.width` 与 renderer `widthMethod`。文本预览无省略号；Execute 保留 `ellipsis=true` 合同。
- **Diff**：在现有 `previewDiff` 的 hunk 扫描内共享取样和判定，返回 `{ diff, hiddenRows }`，到容器给的查找上限停止。unified 保持正文顺序；split context 占一行，相邻 +/- 组按两侧对齐，占两侧较大的行数。累计组/可见 hunk 的全局预算；EOF marker 结束变更组、不占正文行；`---/+++` 只有出 hunk 后才是结构头。保留十行的合法 hunk 并重写计数，追到足够证明节省为止。短逻辑 diff 启用 word wrap 时，在同一 parser 已记录的实际显示最大行号上做原生预检：split 分开累计 `oldStart + consumedOld - 1` 与 `newStart + consumedNew - 1`（某侧未消费行时不计）；unified 只计实际删除行的旧序号与被显示的新序号，旧侧 context 不作为独立 gutter 输入。每列宽度上界扣除 DiffView 外部一列，split 除二上取整；扣除列共享的增删符号宽和 `digits(max(确认的虚拟行数, 本列最大行号)) + 2`。同一 context 放入两列并取较高一侧。第一遍已有足够行数时到预算即停；若首遍确认至少 10 行、仍不足且某列已知行号不到两位，按已确认的虚拟行数允许的两位数槽再证明一次。该分支是同一布局公式的收敛步骤，不挂载节点、不引入备用算法；需要证明的阈值低于三位数行数。`none` 不把横向字符当作可节省的行。规范化 hunk 与确定隐藏是独立结果。真实 native `maxHeight=10`/`syncScroll=false` 继续裁剪，展开仍传原 diff。Shared consumer 保证每张卡片一个文件的 patch；保留 parser utility 的已有短多文件和不完整 hunk 修整用例。
- **BlockTool**：废除 totals、threshold、charThreshold 及无预览限高；保留现有 `maxLines=0` 唯一显式禁用入口，默认正文预览预算来自 producer，省去为等价禁用行为新增 prop 和消费接线。可选 `preview` 回调从容器领取查找上限（实际费用+1），传回 `{ render, hiddenRows }`，`render` 在容器确实有资格折叠时才构造一棵予以复用的预览树；禁用态不运行。`BlockTool` 用同一个 text helper 预览错误，先验合计正文和错误各自实际节省的行数。若正文被预览替换并仍有错误，复用基线收缩布局不保留错误前间距，计入节省 1 行；仅错误折叠时保持完整正文及间距。一次性比较合计节省是否严格超过 footer 成本。短错误直出；有实际预览才卸载相应完整内容。保留状态键、选择、右键、审查动作、首块间距和正文 owner。
- **Notebook**：局部 source/structured 视图保持其原有条件及摘要语义，尺寸只在 adapter 内为原视图选择使用，不传给 BlockTool。现有预览变为惰性工厂，既有阈值满足时产出已选预览；该兼容工厂不用伪造 `hiddenRows` 值（`{ render }` 表示已由 Notebook 自己选定的局部视图）。Notebook diff 继续使用 `.diff` 生成 parser-safe 预览。一个共用的 adapter 分支处理原先有资格但没自带预览的 env 和 `editView` 的 `diffOmitted` 摘要：用原正文工厂构建 10 行限高预览，展开仍重新构造完整正文。保留所有插入源码/摘要/截断提示，不新增 Notebook 状态、配置或另一份共享原始尺寸判定。
- **共享位数证明**：在现有 `collapse-tool-output.ts` 中将两处原生行号槽收敛复用为一个内部导出函数。它接收按最小位数测量的闭包、所需行数和部分样本未证实行数，按「先一位，达到 10 且未达目标时用两位」返回证实行数。Diff 闭包同时尊重已经映射出的最大行号；Write 闭包固定额外外层 padding。该步骤只出现在已经走 native 预检的路径，保留逻辑行够用时不量/到预算即停。两者沿用 OpenTUI 的同一行号规则和各自已知视图几何，无新增配置或备用测量算法。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 文本、unified、split、wrap none 的同一预览契约 | Proposed | primary-contract branches | yes | 全部共享判定路径 | preserve |
| 无预览显示完整正文；已裁剪历史 hunk 的旧 parser 修正 | Current | contracted pass-through / existing compatibility | yes | 现有已知输入 | preserve |
| 删除摘要、运行/上下文态、权限审查、Execute 末尾省略、Notebook 局部摘要 | Current | existing supported-domain branches | yes | 无新替代路径 | preserve |
| 原串判定、试挂载后比较、原始字符阈值规避 | Rejected | forbidden fallback / duplicate semantic authority | no | 0% | reject |

新增备用成功路径 0，新增诊断路径 0%。没有 rollback。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| per-tool `totalLines`/`totalChars`、`BlockTool` `threshold`、错误尺寸相加 | 让容器首帧同步猜测是否折 | producer 直接证明内容可省，容器只读预览存在性 | `index.tsx` 和 Notebook view interface |
| `previewText(...).output` 丢失溢出 | 文本结果和按钮分开生成 | 同一路径的可选结果传给正文 preview | `index.tsx` |
| 无预览 `maxHeight` 裁正文 | 有旧尺寸条件但没给 JSX | 仍需此既有呈现方式的 Notebook env 和 `diffOmitted` 摘要自带显式 preview 工厂 | `BlockTool`, `notebook-tool.tsx` |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01/03 长 diff | Edit/overwrite/Patch -> `previewDiff` -> `BlockTool` | diff result、三处共用 view producer、实际行号与列宽 | 真帧 5 行大 diff 可见尾部且无入口；原长 diff 可真正隐藏尾部；第 18 节高位/虚拟行号对照维持有效折叠。 |
| INV-01/02/03 split 和 footer | 文件 patch -> unified/split budget -> footer | diff hunk 累计、height proof | 真帧同内容两种宽度；12 行 split 边界不折；窄终端提示换行计入成本。 |
| INV-01/02/03 Unicode、带行号的长文本 | Bash（含命令）、Write（含行号）、generic -> text producer | Unicode prefix、临界 native 测量和实际 Write 行号槽 | 401 emoji/可见尾标记；13 短行留满十行再加 footer；第 18 节 Write 1040/1032 有效，1020 直出。 |
| INV-04 | preview contract -> renderer 和 interaction | BlockTool 同步读唯一结果 | 原挂载、复显、同一文件/其他文件、右键/选择、滚动回归。 |
| INV-05 | error/structured Notebook/legacy deletion/disable | BlockTool 合并正文/错误，Notebook adapter 构造 env 和缺 diff 的有界摘要 | 第 18 节实测 Bash/错误及 Notebook 省略说明；原 BlockTool、Notebook、delete、右键和审查测试。 |
| REQ-06 | 代码清单与单独提交 | 4 个生产文件，定向 stage/commit | `git diff --numstat`、独立审计和提交状态。 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 可选的惰性预览和节省行数；禁用沿用 `maxLines=0` | INV-01/04/05 | 第 8/18 节首帧与运行态路径 | raw counts 无法传递可验证的节省；单一布尔值不能在卡片只付一次 footer 成本。现有禁用字段足够。 |
| 统一实际 footer 行成本、text prefix 信号和原生短行探针 | INV-01/02/03/04 | 等高/窄屏 probe、`reasoningRowsTotal` 的已有测量方式 | Unicode overflow 只能证明字面内容有尾部，不能证明可见节省；提示会换行，不能用固定 2。 |
| diff 全局 hunk 预算、对齐组和各列宽度 | INV-01/02/03 | renderer 的 split/unified 构建法、两种宽度、高位行号与虚拟行数的对照 | per-hunk 左右配额无法表达多组累计的有效高度；只扣最小行号槽会漏算可见换行。 |
| 复用的虚拟行号槽证明 | INV-03/04 | diff 与新 Write 的独立短行真帧；原生 renderer 的基准槽和由虚拟行数确定的位数 | 两个 producer 各有列宽来源，现有原生 buffer 只按给定宽度包行，本步骤将已证实的位数合入同一宽度规则。 |
| body/error 各用真实预览、合计节省含既有布局 gap、一个共享 footer 与状态 | INV-01/02/04/05 | 既有长错误一键展开及短错误直出、中止 Bash 的短错误样本 | 简单把两个原始长度相加或分别扣减提示不能证明整卡实际净省行。 |
| Notebook adapter 保留其原结构化摘要规则 | INV-04/05 | `VscodeNotebookToolView` 的各 metadata 渲染分支 | 新公共容器不消费估计尺寸，结构化摘要 producer 已有的数据和语义仍由本 adapter 负责。 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta (added + removed) |
| --- | --- | --- | --- |
| `packages/tui/src/routes/session/index.tsx` | modify | 折叠接口与错误组合 owner；替换 Shell/Write/Edit/Patch/Generic/Notebook 旧尺寸接线；删除 stats 中的折叠专用维度；复用 maxLines=0，在原消费位置直接渲染错误 | 约 134 |
| `packages/tui/src/util/preview-diff.ts` | modify | 延展同一个 hunk scanner，保留解析边界/正规化，积累真实渲染预算和已省行；同一次扫描记录每列实际行号 | 约 105 |
| `packages/tui/src/util/collapse-tool-output.ts` | modify | 有界码点 prefix、text 证明、复用虚拟位数与无 renderable 包行测量；保留 Execute 输出 | 约 53 |
| `packages/tui/src/routes/session/notebook-tool.tsx` | modify | 保留局部尺寸/视图选择，adapter 构造惰性的已选预览（包括没 diff 的摘要） | 28 |
| `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx` | modify | 原反馈回路、短边界、真实 Session 鼠标/尺寸 | 不计入生产 |
| `packages/tui/test/util/preview-diff.test.ts`, `test/routes/session/{block-tool-collapse.test.tsx,block-tool-preview-once.test.tsx,block-tool-visible-once.test.tsx,shell-output-spacing.test.ts}`, `test/cli/tui/inline-tool-wrap-snapshot.test.tsx` | modify | 保留原可观测行为断言；更新 narrowed props 和已有 parser 结果载体；用 Session 行为用例替换只绑定旧尺寸接线的源码断言 | 不计入生产 |
| 本 canonical plan | add | 设计、独立 verdict、实现与提交前证据 | 文档 |

## 16. TDD Behavior Slices

测试 seam 沿用用户描述：真实 Session 工具卡的初始帧、可见正文/尾部、鼠标点击和卡片高度。已有 util parser、Unicode、BlockTool 资源和高亮回归继续验证；新断言以用户症状作主判据。

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 参数化 Bash、new Write、generic：401 emoji + 可见尾部，帧内无入口 | UTF-16 误触发；预览按码点返回原文 | text prefix proof + BlockTool 消费 | Unicode false disclosure 经过所有受影响文本卡。 |
| 2 | 参数化 Edit、overwrite、ApplyPatch：width 120 的 5 行长 diff 尾部可见，无入口；同一行为用例对照 width 220 更长 diff 的尾部仅展开才出现且卡片增高 | raw chars >800，短实例正文没有被 clip；正例保护旧有效路径 | 对应 diff preflight 和 producer 接线 | 同一种长 diff 在三个入口经过同一 owner，短逻辑 diff 的有效 wrap 分支可用。 |
| 3 | 同一 10/10 diff 宽屏可见完整 split、无入口；窄屏按原行为显示短 preview，点击恢复完整 | 宽屏 raw line 数 23 比 20 大但实际只显示 10 行 | unified/split 使用真实组预算 | 已有效的窄屏折叠保持，同一输入只按真实视图决定。 |
| 4 | footer 临界：12 对 split 行无入口；同一 13 行 Bash 在足宽时应留满十行再加独立 footer，在 24 列应显示完整最后一行且无提示 | baseline split 12 对误触发；baseline 短文本 13 行旧 gate=20 不折 | 10 + 实际提示/留白的严格省行判断 | 避免宽行和窄行等高；窄屏预期与能检出基线故障的宽屏对照共享一个用例。 |

新测试只保留可检出基线问题的断言组；正反例合在同一个真实行为用例中，反例能检出 pre-R1 故障。Bash 错误和 Notebook 省略摘要属于相对基线的保存项，在第 18 节只读回放验证，不添仅能检测中间方案回归的仓库测试。切换接口所需的原测试修改不得降低原断言。

## 17. Comments

用户续充要求：「不要去试图增加注释。」不新增代码注释。移除与旧尺寸接口一起失效的注释；不改其他原有注释。此项不改变 R2 行为、接口或测试。

用户续充要求：「同时你所有的修改必须满足GATE，包括那些不完全需要的内容，也就是你不能去增加防御性逻辑和对应的comments数量」。使用仓库的 GATE 检查整个任务文件清单，既有任务范围不增加。

用户续充要求：「自行完整进行，避免在没有完全实现的时候，进行不必要的重型测试。」完整检查集中在最终实现；没有新代码改动时复用已有成功结果。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun test test/cli/cmd/tui/session-message-render.test.tsx -t 'legacy card section gaps'` | `packages/tui` | 基线 7 pass，确认真实 harness。 |
| 本节末尾的可复跑 `bun -e` 原始真帧回放 | `packages/tui` | 验证三个原始反例、长行正例、提示宽窄边界、中止 Bash、无 diff Notebook 摘要；实现前 red，实施后重跑 green。 |
| 同一可执行回放追加高位/虚拟行号 diff 对照，以及带行号的 Write 对照。 | `packages/tui` | 实际 Session 预检：两个应折叠 diff 用例在现有实现均为 red（19 行无入口），短对照完整显示；Write 1040/1032 也为 red，1020 正确直出。拟定列宽公式使用原生测量得到 diff `[13,13]`、`[12,13]`、`[12,12]`，Write `[13,13]`、`[12,13]`、`[12,12]`，split 右侧符号槽样本仍为 `[13,13]`。使用相同回放验证实际修订，新增对照是临时兼容验证而非仓库回归测试。 |
| `bun -e` 打开 `@opentui/core` 的 `TextBuffer`/`TextBufferView`；用 `parsePatch` 构造第 8 节的 logical order/pairs，用 `sessionMessageContentWidth` 得到宽度，重复现有全文/prefix 样本（仅隔离验证） | `packages/tui` | 实际执行；长 diff @120 -> 10/false，10+10 split @200 -> 10/false、unified @120 -> 20/true，长换行 split @220 -> 13/true、none -> 1/false。411 code points 不溢出，1200 ASCII 确实溢出；10/11/12/13 行得到 false/false/false/true。该 probe 验证单位和原生宽度先验，不作为生产第二实现。 |
| `bun test test/cli/cmd/tui/session-message-render.test.tsx -t 'effective tool fold'` | `packages/tui` | 逐 slice red→green，并重跑全部三个原始触发器和 footer 边界。 |
| `bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx test/routes/session test/util/preview-diff.test.ts test/util/tool-display.test.ts test/cli/tui/inline-tool-wrap-snapshot.test.tsx` | `packages/tui` | 真帧、路由、语法高亮、preview/body 生命周期、状态及 parser 回归。 |
| `bun typecheck` | `packages/tui` | 基线通过；修改后必须通过。 |
| `bun run test` | `packages/tui` | TUI 全包回归。 |
| `git diff --check`; `git diff --numstat d50ece36e -- packages/tui/src`; `git status --short` | 仓库根 | 空白、生产文件/行数硬限、无关工作树状态。 |

在 `packages/tui` 运行此只读回放；代码从本方案读取，因此不创建另一份回放文件。
原九例的固定 pre-R1 基线回放退出 1，四项预期 red：5 行长 diff、10/10 split、401 emoji 的入口都未揭示尾部，80 列的 13 行正文仍未折叠。五项通过：长 diff @220 `18→22`、13 行 @24 完整直出、已折叠卡 @24 提示确实分为 `Click to` / `expand` 两行、短中止错误与正文组合 `19→22`、Notebook 省略摘要 `24→30`（展开出现 `budget.`）。在后三个展开实例分别扣掉 3、2、3 行提示区后仍净省空间。现随附同一入口共 15 例；其中额外六例是行号几何的正反对照。

```bash
bun -e "$(bun -e 'const plan = await Bun.file("../../docs/plans/tui-effective-tool-folding.md").text(); console.log(plan.split("**Session Replay Source**\n\n```js\n")[1].split("\n```")[0])')"
```

**Session Replay Source**

```js
import { dirname, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { transformSolidSource } from "../../node_modules/@opentui/solid/scripts/solid-transform.js"

const filename = resolve("test/cli/cmd/tui/session-message-render.test.tsx")
const source = (await Bun.file(filename).text()).replace(/import \{ expect, test \} from "bun:test"/, "const test = Object.assign(() => {}, { each: () => () => {} })")
const probe = String.raw`
export async function replay() {
  const info = assistant("msg_fold_probe", 1)
  const shell = (output) => toolPart("prt_probe", info.id, output)
  const edit = (diff) => completedToolPart("prt_probe", info.id, "edit", {filePath:"alpha.txt"}, {diff})
  const head = ["--- a/alpha.txt", "+++ b/alpha.txt"]
  const long = (n) => edit([...head, "@@ -1 +1 @@", "-old", "+" + "a".repeat(n) + "DIFF-TAIL"].join("\n"))
  const gutter = (start, chars) => edit([...head, "@@ -" + start + ",5 +" + start + ",5 @@", ...Array.from({length:4}, (_, i) => " context row number " + i), "-old", "+" + "a".repeat(chars - 2) + "QZ"].join("\n"))
  const write = (n) => completedToolPart("prt_probe", info.id, "write", {filePath:"alpha.txt",content:"a".repeat(n - 10) + "WRITE-TAIL"}, {filepath:"alpha.txt"})
  const paired = edit([...head, "@@ -1,10 +1,10 @@", ...Array.from({length:10}, (_, i) => "-old " + i), ...Array.from({length:10}, (_, i) => "+new " + i)].join("\n"))
  const thirteen = shell(Array.from({length:11}, (_, i) => "line " + i).join("\n"))
  const abort = shell(Array.from({length:10}, (_, i) => (i === 9 ? "BASH-TAIL" : "line " + i).padEnd(82, "x")).join("\n"))
  const errored = {...abort, state:{...abort.state, status:"error", error:"Tool execution aborted"}}
  const notebook = completedToolPart("prt_probe", info.id, "vscode_notebook_edit", {}, {
    vscodeNotebook:{view:"edit", path:"alpha.ipynb", editType:"edit", diffOmitted:"too-large", added:70, removed:63, cellCountBefore:24, cellCountAfter:24, dirty:true},
  })
  const cases = [
    ["long diff fits", 120, long(840), "DIFF-TAIL", false],
    ["paired split fits", 200, paired, "old 9", false],
    ["Unicode budget fits", 80, shell(String.fromCodePoint(0x1f600).repeat(401) + " TEXT-TAIL"), "TEXT-TAIL", false],
    ["long diff clips", 220, long(993), "DIFF-TAIL", true],
    ["hunk line digits", 120, gutter(1000,720), "QZ", true],
    ["native virtual digits", 120, gutter(1,723), "QZ", true],
    ["fits within small gutter", 120, gutter(1,720), "QZ", false],
    ["numbered write 1040", 100, write(1040), "WRITE-TAIL", true],
    ["numbered write 1032", 100, write(1032), "WRITE-TAIL", true],
    ["numbered write 1020", 100, write(1020), "WRITE-TAIL", false],
    ["outline cost at width 80", 80, thirteen, "line 10", true],
    ["outline cost at width 24", 24, thirteen, "line 10", false],
    ["wrapped footer", 24, shell(Array.from({length:24}, (_, i) => "leaf " + i).join("\n")), "leaf 23", true],
    ["interrupted shell", 100, errored, "BASH-TAIL", true],
    ["omitted notebook edit", 25, notebook, "budget.", true],
  ]
  let failures = 0
  for (const [name, width, part, tail, shouldFold] of cases) {
    await withRenderedSession([info], {[info.id]:[part]}, async (app) => {
      await waitForFrame(app, (frame) => frame.includes("Click to") || frame.includes(tail))
      await pumpFrames(app, 4)
      const before = messageFrame(app, info.id)
      const hasHint = before.some(row => row.includes("Click to"))
      const tails = (rows) => rows.filter(row => row.includes(tail)).length
      let ok = !shouldFold && !hasHint && tails(before) > 0
      let height = before.length
      let revealed = 0
      if (hasHint) {
        await click(app, "Click to")
        await waitForFrame(app, (frame) => frame.includes("collapse") && frame.includes(tail))
        await pumpFrames(app, 4)
        const after = messageFrame(app, info.id)
        height = after.length
        revealed = tails(after) - tails(before)
        ok = shouldFold && revealed > 0 && height - (width <= 25 ? 3 : 2) > before.length
      }
      console.log(name, {hasHint, revealed, before:before.length, after:height, ok})
      if (!ok) failures++
    }, {width, height:80})
  }
  if (failures) throw Error(failures + " tool-card checks failed")
}`
const js = await transformSolidSource(source + probe, { filename })
const contents = js.replace(/from "([^"\n]+)"/g, (_, specifier) => "from " + JSON.stringify(pathToFileURL(Bun.resolveSync(specifier, dirname(filename))).href))
try {
  await (await import("data:text/javascript;base64," + Buffer.from(contents).toString("base64"))).replay()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
```

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 docs, 0 production | 唯一方案 |
| Files modified | 4 production, up to 7 test | 仅共享预览 owner、消费者和相关测试 |
| Files deleted | 0 | 删除过时 contract 和尺寸源码断言，保留文件的其他测试 |
| Production lines | 约 320，硬上限 320（新增 + 删除） | 内存候选与冻结基线用 `diffLines` 计数为 320（各文件 134/105/53/28）；实施后使用实际 `git diff --numstat` 硬核验。 |
| Test lines | 约 100–180 | 复用已有 harness，改测试 fixture props |
| Generated lines | 0 | 不改生成契约 |

## 20. Real Risks and Open Decisions

差分原生高亮在布局后稳定，真实测试用独立尾部/行号标记和完整 frame，不能用首个异步帧当最终高度。用生产侧宽度上界做短 diff 的 wrap 证明；未能证明净省的边界直接显示完整内容。字体/终端的 native `widthMethod` 已有入口，不仿造字符宽算法。预览未使头元数据成为正文；保留 parser 修复测试。

### Open Decisions Requiring the User

本地 `dev1-smark` 含两个其他任务提交，已与远端分叉。在隔离工作树从固定基线 `d50ece36e` 创建 `tool-card-folding`，仅转移经审计的任务 diff 与同一 canonical plan；核对暂存 diff 后提交。后续只尝试推送该分支，不合并或改写 `dev1-smark`，不带其他本地提交。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| Notebook structured raw metadata 触发策略 | `notebook-tool.tsx:156-261` | 结构化摘要的阈值可因序列化元数据变化；本任务维持其已发布语义 | Plan preparation |

### Rejected Speculation

未出现需要改 Core/SDK、静态 diff 配置、权限、Terminal hook、持久化或注入新 fallback parser 的路径。对于未证实的 malformed 外部 patch 形态不扩展现有 parser 接口。

## 21. Audit Contract

审核本版本相对固定 pre-R1 HEAD 的全部需求和实际路径；读取仓库证据，builder 自述不构成证据。计划确认首次分歧、可达性、行为测试、核验和预算；实现审计审阅完整实际 diff，放行由独立 `No blocking findings` 与 `APPROVE` 决定。按 policy 记录完整 verdict、每次 revision delta 和回合。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | initial | N/A | 从冻结基线构建 |
| R2 | §2, §4, §7, §9–§19 | B-01 提示按可用宽度换行；B-02 同卡扣一次提示且保留已证实的间距差；B-03 Notebook 省略 diff 的正文工厂加原限高预览；B-04 保存可直接重跑的真帧 probe 和正反合并用例。修正 Execute 的省略号消费者记录。 | 更新 INV-02/05；用惰性预览的 `hiddenRows` 代替各段独立资格；显式保留两个 Notebook 既有无预览分支；无新增生产文件。 |
| R3 | §1, §4, §7–§8, §10, §13–§19, §20 | 用户授权在完整范围内开新轮。实现 B-05 与同 owner 的原生虚拟行数位数一起按实际布局修正；证明实际高位和低位边界。保留上轮的已修主路径和所有定向/门禁测试，交付步骤在本地提交之后。 | 更新 INV-03；新增列的实际最大可见行号作为已证实布局输入；保留 `maxLines=0` 以去掉等价接线；无新增生产文件、注释、防御性逻辑、测试文件。 |
| R4 | §4, §8, §10, §13–§15, §18–§19 | B-06：新建 Write 也走同一原生虚拟行号槽，在已知外层 padding 下用实际真帧对照；将两类行号对照纳入可直接运行的原始回放。 | 复用两处实际需要的位数证明；沿用 R3 无新增生产文件/注释/防御逻辑，保持 320 行硬限和全部原始路径。 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02, B-03, B-04 | 省略号消费者归属 | BLOCK | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 2 | R2 | yes | No blocking findings. | Notebook 回放夹具的 `editType` | APPROVE | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 3 | R3 | yes | B-06 | §18 回放需纳入行号对照 | BLOCK | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 4 | R4 | yes | No blocking findings. | 标明原九例回放基线记录 | APPROVE | `ses_dcf502d9affevNP6VLDXtBQzcA` |

<details><summary>Round 1 verdict (verbatim)</summary>

## Blocking findings

### B-01 窄终端下，固定两行的提示成本会产生等高折叠

- Violated invariant: `INV-02`。计入展开提示和留白后，收缩卡必须比直接展示完整正文更矮。
- Evidence class: reachable
- Producer and execution path: Bash 的单行命令、分隔空行和 11 行短输出组成 13 行正文；终端缩窄后，正文仍逐行显示，底部提示按可用宽度换行。
- Source evidence: `packages/tui/src/routes/session/layout.ts:13-24`；`packages/tui/src/routes/session/index.tsx:3468-3473,3490-3494`；`node_modules/@opentui/core/index-b5dpwnes.js:2778-2807`。
- Canonical-plan evidence: §7 `INV-02`、§10 第 123–126 行、§16 slice 4。
- Responsibility owner: `BlockTool`，拥有提示的渲染和留白。
- Concrete behavioral consequence: 24 列终端开启默认滚动条时，卡片正文可用宽度为 14 列。15 列的 `Click to expand` 占两行，再加一行留白。R1 会把 13 行正文折成 10 行正文加 3 行提示区，整卡等高。
- Pre-R1 baseline behavior on the same path: 13 行短正文低于旧门槛，完整显示，无入口。
- Minimal correction direction: 让 `BlockTool` 提供与实际提示渲染一致的先验行成本，并在真实窄屏帧上验证等高边界。

### B-02 正文和错误分别扣除提示成本，会丢掉原本有效的 Bash 折叠

- Violated invariant: `INV-01/02/05`。同一卡片只支付一次提示成本，已有效的折叠应保留。
- Evidence class: reachable
- Producer and execution path: Bash 推送 `metadata.output` 后被中止；会话处理器保留输出并写入单行中止错误，`Shell` 把正文和错误送入同一 `BlockTool`。
- Source evidence: `packages/opencode/src/tool/shell.ts:634-640`；`packages/opencode/src/session/processor.ts:47,1094-1116`；`packages/tui/src/routes/session/index.tsx:3358-3365,3443-3473,3486-3494,3518-3539`。
- Canonical-plan evidence: §9 第 111–113 行、§10 第 123–126 行、§12 第 144 行。
- Responsibility owner: `BlockTool`，拥有正文与错误的组合布局。
- Concrete behavioral consequence: 100 列终端中，短命令、分隔空行、10 行各 82 个 ASCII 字符的输出组成 12 行正文。R1 的正文单独剩两行，达不到严格省行门槛；单行中止错误也不产生预览。卡片因此取消了本来能节省一行的入口。
- Pre-R1 baseline behavior on the same path: 原始字符数超过 800；基线保留 10 行预览和完整错误，共 11 行，再加两行提示区。直接展示完整正文和错误需要 14 行，其中一行是错误前留白。
- Minimal correction direction: 在卡片组合处先验核算实际隐藏行与间距变化，共用一次提示成本，继续由同一个入口展开。

### B-03 移除通用限高时，遗漏了无 diff 的 Notebook edit 摘要

- Violated invariant: `INV-05`。共享接口迁移须保留 Notebook 已有的有效折叠。
- Evidence class: reachable
- Producer and execution path: 大型非插入 Notebook 编辑产生 `diffOmitted` 和变更统计，缺少 `diff` 与插入源码；`editView` 进入摘要正文分支。
- Source evidence: `packages/core/src/tool/notebook-view.ts:64-105`；`packages/core/test/tool-notebook.test.ts:237-244`；`packages/tui/src/routes/session/notebook-tool.tsx:95-151,415-420`；`packages/tui/src/routes/session/index.tsx:3452-3457`。
- Canonical-plan evidence: §2、§7 `INV-05`、§10 第 126–127 行、§12 第 146 行。
- Responsibility owner: Notebook `editView`，拥有省略 diff 时的摘要正文。
- Concrete behavioral consequence: 在卡片正文约 15 列时，前后两处含单元格计数的摘要、省略说明及段间留白合计超过 12 行。R1 只为 `envView` 接替原有无预览限高；`editView` 在这个分支没有预览，窄屏会直接展示整段摘要并失去原本有效的展开入口。
- Pre-R1 baseline behavior on the same path: 变更统计越过旧门槛后，通用容器把摘要限制在 10 行，点击可恢复完整摘要。
- Minimal correction direction: 在 Notebook adapter 迁移时保留 `editView` 省略 diff 分支的有界摘要展示，并验证这一真实生产路径。

### B-04 长行 diff 的正向分支缺少可复跑的验证

- Violated invariant: `INV-01/03/04` 的验证门槛。必须验证已有效的长行折叠继续可用，以及用户报告的等高实例停止折叠。
- Evidence class: contracted
- Producer and execution path: Edit、Write 覆写、ApplyPatch 的短 hunk 进入 `DiffView`；逻辑行未超预算时，R1 的换行预检单独决定入口。
- Source evidence: `packages/tui/src/routes/session/index.tsx:3554-3589,3657-3668,4059-4071,4161-4186`；`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:554-583`；`.opencode/policy/first-principles-engineering.md:218-245,526-536`。
- Canonical-plan evidence: §8 第 103–105 行、§13 第 152 行、§16 第 185–192 行、§18 第 202–206 行。
- Responsibility owner: `previewDiff` 的换行判定及 Session 真帧验证。
- Concrete behavioral consequence: 拟新增的长行用例只断言无入口。把短逻辑 diff 的换行预检一律判成不可折叠，也能通过这条用例和现有 30 行 diff 的正例。§18 的 `bun -e` 只有操作提要，既无法直接复跑，也没有验证实施后的这条路径。
- Pre-R1 baseline behavior on the same path: 足够长的单行会使真实 diff 正文超过 10 行；现有 `DiffPreview` 裁掉尾部，展开后可读回。
- Minimal correction direction: 保存可运行的原始反馈回路，并在同一真帧回归中对照长行的等高反例与有效折叠正例，核对尾标记和卡片高度。

## Non-blocking findings

R1 把 `collapseToolOutput` 保留省略号的内联消费者写成了 Skill。实际消费者是 Execute 的运行错误摘要；Skill 只渲染内联标题（`packages/tui/src/routes/session/index.tsx:3975-4008,4259-4265`）。修正计划记录即可，现有 helper 测试已覆盖省略号合同。

## Follow-up

Notebook 的结构化 summary/run/output 仍用序列化元数据长度触发摘要。该策略在基线已存在，R1 保留其语义，本次不扩展重做（`packages/tui/src/routes/session/notebook-tool.tsx:156-237`）。

## Rejected speculation

本次证据不支持新增备用 diff parser、全量试挂载或修改工具协议；也不以实现前的行数估计判定是否超预算。

## Requirement and traceability coverage

已按固定基线 `d50ece36e8b91907d3a81690415116394688803b` 审查 R1 全范围。三个原始触发器均有对应生产路径：长行 diff、split 对齐行数、文本 Unicode 码点。首处分歧位于 `BlockTool` 的原始尺寸判定与实际预览各自决定行为。已核对共享错误、Notebook、逐文件状态、删除摘要、运行态和右键上下文路径。R1 预计修改 4 个生产文件、增删 317 行；5 文件及 320 行硬限留待实际 diff 核验。本轮以源码、现有测试和只读 Git 取证，未复跑 Bun 检查。

## Primary-path and fallback verdict

由预览生成端先验判定、共享容器消费同一结论，方向对准根因。R1 未引入失败后另试的成功路径。放行前须补齐真实提示成本、同卡正文与错误的联合判定、Notebook 摘要迁移及长行正向验证。

## Release verdict

**BLOCK — `docs/plans/tui-effective-tool-folding.md` R1。** 修订后重新做全范围计划审计；R1 不进入实施。

</details>

<details><summary>Round 2 verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

建议把 Notebook 回放夹具的 `editType: "replace"` 改为 `"edit"`，与实际工具合同和大型编辑夹具一致。两者在 TUI 都进入同一个非插入摘要分支，不影响本轮判定（`docs/plans/tui-effective-tool-folding.md:238-240`；`packages/core/src/tool/notebook.ts:41-47`；`packages/core/test/tool-notebook.test.ts:237-244`）。

## Follow-up

Notebook 结构化摘要继续沿用基线的元数据尺寸规则。本次只迁移共享接口，保留原有局部展示（`packages/tui/src/routes/session/notebook-tool.tsx:156-261`）。

## Rejected speculation

现有证据无需增加退出预检后的备用 parser、完整正文试挂载或额外配置。生产行数按实际 diff 核验。

## Requirement and traceability coverage

以 `d50ece36e8b91907d3a81690415116394688803b` 为固定基线复核了 R2 全范围。三个原始触发器及其相关消费路径均有对应的修复和验证。

- **B-01 已解决**：按收缩提示的实际换行和留白计费，覆盖 13 行正文的宽窄屏对照。
- **B-02 已解决**：正文、错误和间距变化合并计算，只扣一次提示成本，保留中止 Bash 的有效折叠。
- **B-03 已解决**：Notebook `editView` 的 `diffOmitted` 摘要由原 adapter 提供限高预览，保留展开后的完整摘要。
- **B-04 已解决**：计划提供可复跑的 Session 真帧命令，长行反例与正例共同校验尾标记和净高度。

本轮核对了源代码、现有测试和计划内回放命令，未独立复跑 Bun。生产文件最多 5 个、增删最多 320 行，以及验证通过后提交，仍是实施门禁。

## Primary-path and fallback verdict

预览生成端先验给出可证实的省行数，`BlockTool` 统一核算并决定入口。R2 的惰性预览和省行数契约让正文与错误共用一次判断，同时保留一次预览构建；Notebook 的局部预览沿用既有语义。没有新增失败后另试的成功路径。

## Release verdict

**APPROVE — `docs/plans/tui-effective-tool-folding.md` R2。** 仅批准该计划修订；实施后的实际 diff 仍须通过独立全范围审计。

</details>

<details><summary>Round 3 verdict (verbatim)</summary>

## Blocking findings

### B-06 R3 仍会让新建 Write 的有效长行折叠消失

- Violated invariant: `INV-01/03`。修复无效折叠时，保留原本能隐藏内容并净省高度的入口。
- Evidence class: reachable
- Producer and execution path: 在默认 100 列终端中用 Write 新建一份 1040 个连续 ASCII 字符的单行文本。`input.content` 进入 `WriteSource`，完整正文和预览都使用 OpenTUI 的行号组件。
- Source evidence: `packages/core/src/tool/write.ts:28,95-108`；`packages/tui/src/routes/session/layout.ts:12-24`；`packages/tui/src/routes/session/index.tsx:3583-3585,3605-3617,3632-3642`；`packages/tui/src/util/collapse-tool-output.ts:43-55`；`node_modules/@opentui/core/index.js:3220-3230,3278-3288`。
- Canonical-plan evidence: R3 §10 第 133–134 行。Diff 按已证实的虚拟行数修正行号槽，Write 仍只扣最小行号槽。
- Responsibility owner: `previewToolOutput` 的带行号文本预检。
- Concrete behavioral consequence: 卡片正文宽 90 列。Write 预检扣 3 列后，用 87 列算出完整正文 12 行，只确认能省两行，因此取消入口。实际渲染的虚拟行数已达到两位数，行号槽增至 4 列；正文用 86 列换成 13 行，收缩为 10 行再加两行提示区，仍能净省一行。
- Pre-R1 baseline behavior on the same path: 1040 字符超过 800 字符门槛；基线用 800 字符预览隐藏尾部，展开可读回。
- Round basis (later rounds): strict class
- Minimal correction direction: 让 Write 在现有文本预检中计入已证实的虚拟行数对行号槽宽度的影响，先用一个真帧对照核验尾部和净高度。

## Non-blocking findings

§18 已写明 R3 的三组行号对照，但随附命令仍只运行原九例。把新增对照纳入同一个可执行回放，便于实施后复验（`docs/plans/tui-effective-tool-folding.md:217,225-265`）。

## Follow-up

Notebook 继续保留既有摘要规则。提交后的 HTTP API 测试和 Push/Preflight 按 §1 的顺序执行；发布仍须隔离本地其他任务的提交。

## Rejected speculation

现有证据无需新增渲染树测高、备用解析器或额外配置。

## Requirement and traceability coverage

已对照固定基线复审 R3 全范围。原始三类触发器、提示成本、正文与错误合并、分栏上下文和 Notebook 兼容均有对应路径。R3 对 diff 的实际行号及虚拟行数两种来源都给出了修正，覆盖上一轮实施 B-05 的成因；**尚缺 Write 的同类回归保护**。新增位数计算有真实布局依据，复用 `maxLines=0` 也减少了接线。预计仍为 4 个生产文件；320 行硬限和最终 GATE 留待实际 diff 核验。本轮未重复运行重型测试。

## Primary-path and fallback verdict

保留预览端先验取证、`BlockTool` 统一计费的单一路径。按已证实的行号槽宽度继续测量属于同一布局公式，未引入备用成功路径。

## Release verdict

**BLOCK — `docs/plans/tui-effective-tool-folding.md` R3。** 补齐 Write 的行号槽预检及定向验证后，重新做全范围计划审计。当前 R3 不进入实施。

</details>

<details><summary>Round 4 verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

§18 第 230 行的「四项 red、五项通过」是原九例回放的基线记录。建议标明这一点，便于与 R4 的 15 例回放区分（`docs/plans/tui-effective-tool-folding.md:230-233,261-277`）。

## Follow-up

Notebook 结构化摘要继续沿用基线规则。HTTP API 测试和 Push/Preflight 在独立实施审计及本地提交之后执行；发布时须排除其他未授权提交。

## Rejected speculation

现有证据无需试挂载完整正文、引入备用解析器或扩展配置。

## Requirement and traceability coverage

已对照固定基线复审 R4 全范围。长行 diff、split 对齐和 Unicode 三类原始触发器，以及提示区成本、正文与错误合并、禁用态和 Notebook 兼容路径，都有对应实现与验证。

**B-06 已解决。** R4 计入新建 Write 的外层留白和实际行号槽。回放直接覆盖 1040、1032 字符应折叠及 1020 字符应完整展示，同时保留高位行号和虚拟行数的 diff 对照。计划仍只涉及 4 个生产文件；320 行硬限、完整 GATE 和实际回放结果留待实施核验。本轮未复跑重型测试。

## Primary-path and fallback verdict

Write 和 diff 复用同一套行号槽证明，各自在已有视图中提供宽度；`BlockTool` 统一核算收缩是否净省空间。第二次测量沿用同一布局公式，未引入备用成功路径。

## Release verdict

**APPROVE — `docs/plans/tui-effective-tool-folding.md` R4。** 仅批准该计划修订。实际实现完成后，仍须通过完整验证和独立全范围实施审计。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

固定基线 `d50ece36e8b91907d3a81690415116394688803b`。R4 实际生产增删 319 行：`index.tsx` 42/93、`notebook-tool.tsx` 16/11、`collapse-tool-output.ts` 48/5、`preview-diff.ts` 62/43，共 4 个原生产文件。7 个计划内测试文件更新；新增文件只有本 plan。`git diff d50ece36e -- packages/tui` 为全部源和测试 diff。工作树的 `.opencode/tool` 和 `packages/opencode/config.json` 无关；并行的已提交 Read 和 ApplyPatch 修改不归本任务。

容器消费同一次正文预览的省行量，合并错误省行后支付一次提示留白；移除 `totalLines`/`totalChars`、`threshold`、正文猜测限高。diff 原 scanner 同时返回保存的 hunk 和省行量，text 先限制可探测 prefix，再按 Unicode 码点取样；两个 owner 使用原生 word wrap，其中宽屏普通行可直接由逻辑行证明。Notebook adapter 用已校验类型的本地尺寸提供惰性视图工厂；没有预览的兼容结构化摘要使用既有正文工厂和限高。真实 JSX 树、interaction、标题、鼠标事件和 diff 生成输入保留。

实现审计后按 R2 原路径返工：行号符号槽按列共享计算，unified 的 context 行与增删行共用同列宽度；split 两侧单独算。文本预检从正文宽度和证明所需行数确定首批 prefix；仍未证明时扩大样本，部分样本的最后一行暂不计入证据。到达足够证据后结束，仅在短内容临界处测量已裁剪预览。

第二轮按 R2 原路径返工：split 把同一条 context 同时交给两侧现有换行测量，取较大值；unified 仍只测本列。生产 diff 总量不变。

R4 在同一个 diff scanner 上记录实际显示的最大行号，两侧的符号槽与行号槽按列扣减；`withLineNumberWidths` 给 diff 和编号 Write 共用一步两位数证明。禁用态继续用基线的 `maxLines=0`，没有新增显式禁用 prop。Notebook 视图、原生 owner 和共享入口行为保持上述范围。

### Red-Green Test Evidence

- `packages/tui`：`bun test test/cli/cmd/tui/session-message-render.test.tsx -t 'effective tool fold leaves Unicode'`，修复前 3 fail（入口误出现，三个正文尾标记都可见）；改文本路径后与裁剪 util 合跑 7 pass。
- `packages/tui`：`bun test test/cli/cmd/tui/session-message-render.test.tsx -t 'effective tool fold uses wrapped' --dots`，改 diff 前 3 fail（短逻辑长 diff 仍有入口）；修改后与现有 `legacy card section gaps` 合跑 10 pass。
- 第 18 节真实回放在固定基线确认 split 与宽屏 13 行边界出错；最终同类型帧测试和 12 对行补充边界，`bun test test/cli/cmd/tui/session-message-render.test.tsx -t 'effective tool fold' --only-failures` 为 9 pass。测试观察实际帧、尾标记、点击和可见行数。

### Verification Commands and Results

- `packages/tui`：`bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx test/routes/session test/util/preview-diff.test.ts test/util/tool-display.test.ts test/cli/tui/inline-tool-wrap-snapshot.test.tsx --only-failures`，最终 253 pass、0 fail、8 snapshots。较早组合运行的帧初始化在 `frameId=0` 报超时；拆开诊断和最终组合运行通过，未改断言或等待约束。
- `packages/tui`：`bun typecheck` 通过。将 `collapseToolOutput` 当前实现和固定基线在内存对照，以同一输入调用，24000 组带换行、Unicode、ellipsis、零预算的输出一致。
- R2 历史核验：仓库根 `git diff --check` 通过；`git diff --numstat d50ece36e -- packages/tui/src` 为 4 个文件、320 行。逐行检查新增内容，没有新增代码注释。R4 实际增删 319 行，见本节文件清单。
- 仓库根：`files=$(git diff --name-only d50ece36e -- packages/tui | paste -sd, -) && bun script/guard/gate.ts stop --files "$files,docs/plans/tui-effective-tool-folding.md"`。规则检查 12 个文件通过，TUI 选中 17 个文件 224 pass。`bun script/guard/unneeded-guards.ts packages/tui/tsconfig.json packages/tui/src/routes/session/index.tsx packages/tui/src/routes/session/notebook-tool.tsx packages/tui/src/util/collapse-tool-output.ts packages/tui/src/util/preview-diff.ts` 的 13 条报告全部归属固定基线未改行（`git blame --line-porcelain` 逐条核对），新增 0 条。
- 环境排查：初次全 GATE 到 120 秒超时；工作区可写 TMPDIR/XDG 下扩至 300 秒，规则检查和 TUI 依然通过，`packages/opencode` 的 6 个选中文件未完成。精确选中列表独立运行（`bun test --parallel=6 --timeout 30000 --only-failures --preload ../../script/guard/leak-preload.ts test/cli/cmd/tui/exit.test.tsx test/cli/tui/daemon-wrapper-forensics.test.ts test/cli/tui/daemon.test.ts test/cli/tui/health-discovery.test.ts test/cli/tui/shell-capture-isolation.test.ts test/cli/tui/thread.test.ts`）得到 daemon 启动退出 132/1，以及现有 `worker deadline terminates a hanging instance disposer` 的 20 秒超时。单独运行同一 deadline 用例在工作区 NFS 也超时。该子进程直接加载 daemon `worker.ts`；TUI 唯一入口 `terminal-win32` 未改，Session 工具卡不参与该用例。
- `packages/tui`：`bun run test` 全包先遇 `/tmp/opencode` 的 `EACCES`（该目录由另一个用户持有）；在工作区新建独立 TMPDIR/XDG 后 `bun run test --isolate` / `--parallel=4` 仍有 fixture 清理 `EBUSY` 或未结束，受影响的完整相关回归以本节第一项的实际结果为准。没有更改测试门禁、权限、超时或失败用例。
- 实现审计返工后：静态 `bun script/guard/check.ts . --files "$files,docs/plans/tui-effective-tool-folding.md"` 为 0 错误、0 提示；`bun typecheck` 及同一 22 文件的 253 项 TUI 回归通过。共享槽诊断将第 18 节内存回放追加一个 width 120 的 `@@ -1,2 +1,2 @@` hunk：`-old`、`+new`、` ${"a".repeat(1041)}DIFF-TAIL`，由无入口 `19→19` 修正为有效入口 `18→21`，点击后可见尾标记。给 `previewToolOutput("x".repeat(8*1024*1024),3,100,"wcwidth",true)` 加内存 `TextBuffer.setText` 计数探针，原生读入从 `8388608` 降至一次 `1400`，预览仍为 800 码点、省行证明仍为 3。两个诊断不增加仅针对中间实现的仓库回归断言。
- 经用户授权创建本机 XFS 目录 `/tmp/opencode-fold-TylYbj`，将 `TMPDIR` 及 `XDG_{CONFIG,STATE,DATA,CACHE}_HOME` 指向目录内的独立位置，未改共享临时目录和规则。使用相同 GATE 泄漏探针单跑 daemon deadline 通过。第一次完整 GATE 结束但同一 daemon 用例超时；在同一授权目录下创建新的 `gate-XXXXXX` 测试目录并保持命令相同，完整 `gate.ts stop` 退出 0：12 文件规则检查通过，17 文件 224 项 TUI 通过，6 个 CLI 选中文件测试步骤通过，13 条类型感知提示均为上述基线未改行。完整运行耗时约 5m16s。
- `packages/tui`：同一授权目录下独立 `tui-*` XDG 路径，`bun run test` 完整退出 0，95 文件、756 pass、2 既有 skip、0 fail、8 snapshots。全量运行中保留了既有 KV 读错误日志，未改变断言、超时或测试集合。
- 第二轮返工后的定向真帧：第 18 节内存回放追加 width 200 的 `@@ -1 +1,2 @@` hunk（`+new`，` ${"a".repeat(756)}DIFF-TAIL`）。修正前 `19→19` 无入口；修正后 `18→22`，展开恢复两侧的尾部。原有九项同时通过。`bun typecheck` 通过，`bun test test/util/preview-diff.test.ts test/cli/cmd/tui/session-message-render.test.tsx -t 'previewDiff|effective tool fold' --only-failures` 为 17 pass。
- 最终 diff：同一授权位置使用独立的 `tui-final-XXXXXX` 和 `gate-final-XXXXXX` 环境。`packages/tui` 的 `bun run test` 退出 0，756 pass、2 既有 skip、0 fail、8 snapshots；仓库根完整 `gate.ts stop --files "$files,docs/plans/tui-effective-tool-folding.md"` 退出 0，12 文件规则检查、224 项 TUI 及 6 文件的 CLI 测试步骤通过。自动门禁另有一次看到 3 个 `thread.test.ts` CLI 启动用例 stderr 为空；该报告中规则和 TUI 步骤也通过。最终通过记录使用本地可写测试目录，检查命令、断言和覆盖范围均未放宽。
- R4 完成后，在原授权目录下独立 `tui-r4-XXXXXX`、`gate-r4-XXXXXX` 的 TMPDIR/XDG，按相同原命令运行。`packages/tui` 的 `bun run test` 退出 0（756 pass、2 既有 skip、0 fail，95 文件、8 snapshots）；仓库根完整 `gate.ts stop --files "$files,docs/plans/tui-effective-tool-folding.md"` 退出 0（12 路径规则检查、224 项 TUI、6 个 CLI 选中文件的测试步骤均通过；类型感知仍是原 13 条）。`bun typecheck` 与 21 个定向用例通过；静态 `check.ts` 为 0 错误、0 提示，`git diff --check` 清洁。新行号对照先运行同一回放得到四个明确的 red（不是测试设置失败），实际修复后 15 条全绿。虚拟行数对照的末行只余两个字符，将标记缩为同样长度约束下的 `QZ`，避免把正常换行拆开的标记当作内容缺失。

### Original Feedback-Loop Result

第 18 节 R4 的 15 项回放全部通过。五行长 diff `16→16` 无提示，10/10 split `16→16` 无提示，Unicode `20→20` 无提示；有效长行 diff `18→22`，尾部只在展开后出现；宽窄屏提示、Bash 中断和 Notebook 兼容样本均满足预期。四位数行号、动态两位数和 Write 1040/1032 的四个折叠帧均为 18 行，展开 21 行且恢复尾部；两个小对照均完整直出。额外的分栏右侧符号槽诊断在 R2 第二次返工通过。

### Actual Secondary and Replacement Path Inventory

同一预览契约内的 text、split、unified、no-wrap、运行/上下文/权限禁用是可达分支。Notebook 局部摘要和不完整 hunk 处理是既有兼容，纯删除摘要是既有直接展示。预览证据不足且无需折叠时直接显示完整正文为 primary pass-through。新增备用成功路径 0，新增诊断路径 0。

### Remaining Unverified Items

R4 的包内与 GATE 验证均通过，独立实现审计放行。HTTP API 和 Preflight 属于提交后的交付验证。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B-01, B-02, B-03 | 无 | BLOCK | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 2 | R2 | yes | B-04 | 无 | BLOCK | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 3 | R2 | yes | B-05 | 无 | BLOCK | `ses_dcf502d9affevNP6VLDXtBQzcA` |
| 1（授权新轮） | R4 | yes | No blocking findings. | 标明 R2 历史行数 | APPROVE | `ses_dcf502d9affevNP6VLDXtBQzcA` |

<details><summary>Implementation round 1 verdict (verbatim)</summary>

## Blocking findings

### B-01 unified diff 的预检漏算共享行号槽，取消了原本有效的折叠

- Violated invariant: `INV-01/03`。长行 diff 的展开入口应保留在原本能隐藏内容、且能净省高度的路径上。
- Evidence class: reachable
- Producer and execution path: 编辑两行文本文件的第一行，第二行保留 1050 个连续 ASCII 字符。`renderFileDiff` 生成一删、一增和一行长上下文；120 列终端默认走 unified。
- Source evidence: `packages/core/src/tool/file-diff.ts:128-145`；`packages/opencode/src/tool/edit.ts:382-400`；`packages/tui/src/util/preview-diff.ts:123-131`；`packages/tui/src/routes/session/index.tsx:3330-3346,3517-3559`；`node_modules/@opentui/core/index.js:3264-3288,4432-4502`。
- Canonical-plan evidence: R2 §7 `INV-03`、§10 Diff、§16 slice 2。
- Responsibility owner: `previewDiff` 的视图换行预检。
- Concrete behavioral consequence: 预检给上下文行 106 列，只给增删行扣 2 列符号宽度。实际 unified 视图的符号槽由整列共用，上下文最多 104 列。这行上下文预检为 10 行，实际至少 11 行；加上两行变更，预检报 12 行并取消入口，实际至少 13 行，足以让 10 行预览加两行提示区净省一行。
- Pre-R1 baseline behavior on the same path: diff 原始字符数超过 800，基线显示入口，10 行预览隐藏上下文尾部，展开可读回。
- Minimal correction direction: 按 renderer 的整列符号槽计算正文可用宽度，并用长上下文行验证有效折叠。

### B-02 长单行文本的预检仍会把全文送入原生缓冲区

- Violated invariant: `INV-04` 和 R2 的有界先验扫描合同。达到证明所需的行数后，应停止处理正文。
- Evidence class: reachable
- Producer and execution path: Write 创建长单行文本文件，完整 `input.content` 进入 `WriteSource` 的预览回调。
- Source evidence: `packages/core/src/tool/write.ts:28,95-108`；`packages/tui/src/routes/session/index.tsx:3583-3585,3632-3642`；`packages/tui/src/util/collapse-tool-output.ts:27-55`；`node_modules/@opentui/core/index-3209194d.js:10613-10623`。
- Canonical-plan evidence: R2 §9 文本 owner 合同、§10 Text、§14 有界预检。
- Responsibility owner: `previewToolOutput`。
- Concrete behavioral consequence: 对远超预算的单行，预览先取 800 码点，再搜索余串的换行，最后把完整原文编码进原生缓冲区并取总行数。`limit` 只在全文计算后截断结果。即使开头已足够证明能净省高度，首帧仍会处理整行。
- Pre-R1 baseline behavior on the same path: 基线做整串 JavaScript 计数和裁剪，但收缩首帧不为完整正文执行原生换行。R2 要求用有界预检取代旧的整串工作。
- Minimal correction direction: 让长行换行预检在得到足够的可见行数证据后停止，保留现有原生宽度口径。

### B-03 完整 GATE 和计划要求的全包验证尚未通过

- Violated invariant: 用户要求所有修改通过 GATE；R2 §18 还要求 TUI 全包验证通过。
- Evidence class: contracted
- Producer and execution path: 任务文件清单进入 `gate.ts stop`，规则检查后运行选中的测试和契约检查。
- Source evidence: `script/guard/gate.ts:422-440,469-488`；`.opencode/policy/first-principles-engineering.md:552-576,610-621`。
- Canonical-plan evidence: R2 §17–18；§23 第 469–486 行记录了 GATE 超时、daemon 检查失败，以及 TUI 全包运行未完成。
- Responsibility owner: 实施验证与仓库 GATE。
- Concrete behavioral consequence: 定向 TUI 测试和静态规则通过，仍不能给出完整 GATE 通过的放行证据。
- Pre-R1 baseline behavior on the same path: 记录未提供同环境下完整基线的通过结果。此项是未满足的验证门禁，不把 daemon 失败归因于工具卡改动。
- Minimal correction direction: 在能完成选中 daemon 检查和 TUI 全包检查的环境重跑原命令，记录完整通过结果。

## Non-blocking findings

无。

## Follow-up

Notebook 结构化摘要保留原有元数据尺寸规则，按 R2 范围只迁移接口。

## Rejected speculation

源码和现有用例未建立引入备用 parser、修改工具协议或重做 Notebook 摘要的必要性。

## Requirement and traceability coverage

已对照批准的 R2 和固定基线审查全部任务 diff。原始长行 diff、split 和 Unicode 反例均有 Session 真帧用例；现有长行正例覆盖的是增删行，漏过了 B-01 的共享符号槽路径。只读 Git 核验确认生产修改 **4 个文件、增删 318 行**，`git diff --check` 通过，未新增代码注释。本轮未独立复跑 Bun。

## Primary-path and fallback verdict

实现沿用预览端先验取证、`BlockTool` 一次核算的主路径。未见新增失败后另试的成功路径。B-01 和 B-02 应在现有预览 owner 内修正。

## Code quality verdict

文件和行数预算通过。换行证明遗漏共享布局事实，文本预检超出批准的扫描边界，完整验证未通过，本轮不放行。

## Release verdict

**BLOCK — R2 当前实现 diff。** 修正 B-01、B-02 并完成 B-03 后，重新做全范围实施审计；当前不进入提交。

</details>

<details><summary>Implementation round 2 verdict (verbatim)</summary>

## Blocking findings

### B-04 分栏预检只测左侧上下文，仍会取消有效折叠

- Violated invariant: `INV-01/03`。分栏预检应按同一正文行在左右两侧的较大换行高度计数，保留原本能净省高度的折叠。
- Evidence class: reachable
- Producer and execution path: 在单行文本文件开头插入一行。文件原有一行长 765 个连续 ASCII 字符。`renderFileDiff` 生成一行新增和一行上下文；200 列默认终端走 split，只有右侧有 `+` 符号槽。
- Source evidence: `packages/core/src/tool/file-diff.ts:128-145`；`packages/tui/src/routes/session/layout.ts:12-24`；`packages/tui/src/routes/session/index.tsx:3997-4021`；`packages/tui/src/util/preview-diff.ts:69-75,123-134`；`node_modules/@opentui/core/index.js:3264-3288,4535-4548,4738-4777`。
- Canonical-plan evidence: R2 §7 `INV-03`、§10 Diff、§23 第 463、479 行。返工已考虑左右符号槽，但上下文仍存成 `[[line], []]`。
- Responsibility owner: `previewDiff` 的分栏换行预检。
- Concrete behavioral consequence: 预检只用左侧 71 列测上下文，得到 11 行；渲染器也在右侧显示同一上下文，右侧扣符号槽后最多 69 列，至少需要 12 行。加上一行新增，预检报 12 行并取消入口，实际正文至少 13 行，折成 10 行加两行提示区仍能净省一行。
- Pre-R1 baseline behavior on the same path: 生成的完整 patch 超过 800 字符；基线显示入口，10 行预览隐藏尾部，展开可读回。
- Round basis (later rounds): strict class
- Minimal correction direction: 在现有分栏预检中让上下文参与两侧测量并取较大值，先用单个真帧回放验证尾部和净高度。

## Non-blocking findings

无。

## Follow-up

Notebook 结构化摘要沿用基线的元数据尺寸规则，本次只迁移接口。

## Rejected speculation

现有证据无需新增解析器、试挂载完整正文或修改协议。

## Requirement and traceability coverage

已按固定基线复审完整 R2 diff。原始三个反例、宽窄屏提示、错误合并和 Notebook 兼容路径均有对应验证。上一轮实施的 **B-01、B-02、B-03 已解决**：unified 共享符号槽已修正，长单行预检找到足够证据即停止，完整 GATE 与 TUI 全包通过记录已核对。本轮未重复运行重型测试。

只读 Git 核验确认生产修改 **4 个文件、增删 320 行**，`git diff --check` 通过，未新增代码注释。

## Primary-path and fallback verdict

预览端先验取证、`BlockTool` 统一核算的主路径保持不变。未发现新增备用成功路径；B-04 归现有 diff 预检修正。

## Code quality verdict

范围、预算和已运行的机械门禁通过。分栏预检仍与实际渲染不一致，本轮不放行。

## Release verdict

**BLOCK — R2 当前实现 diff。** 修复 B-04 后先做定向真帧验证，再对最终 diff 完成规定检查和全范围复审；当前不进入提交。

</details>

<details><summary>Implementation round 3 verdict (verbatim)</summary>

## Blocking findings

### B-05 四位数行号仍会让有效的长行 diff 失去折叠入口

- Violated invariant: `INV-01/03`。保留展开确实能揭示内容、收缩确实能净省高度的长行 diff。
- Evidence class: reachable
- Producer and execution path: 在 120 列终端用 Edit 修改文件第 1004 行，把一行短文本替换为 720 个连续 ASCII 字符。`renderFileDiff` 生成四行短上下文、一行删除和一行长新增，TUI 走 unified。
- Source evidence: `packages/opencode/src/tool/edit.ts:382-400`；`packages/core/src/tool/file-diff.ts:128-145`；`node_modules/diff/libesm/patch/create.js:2-15`；`packages/tui/src/routes/session/layout.ts:12-24`；`packages/tui/src/util/preview-diff.ts:123-134`；`node_modules/@opentui/core/index.js:3278-3288,4455-4502`。
- Canonical-plan evidence: R2 §7 `INV-03`、§10 Diff。§23 的真帧证据覆盖了符号槽和左右上下文，未覆盖行号槽随位数增宽。
- Responsibility owner: `previewDiff` 的换行预检。
- Concrete behavioral consequence: 预检扣掉 3 列最小行号槽和 2 列符号槽，给正文 104 列，算出长新增占 7 行、总正文 12 行，因此取消入口。渲染器根据四位数行号把行号槽增到 6 列，正文最多 101 列，长新增至少占 8 行、总正文至少 13 行。10 行预览加两行提示区仍能净省一行。
- Pre-R1 baseline behavior on the same path: 生成的 patch 超过 800 字符；基线提供入口，10 行预览隐藏新增行尾部，展开后可以读回。
- Round basis (later rounds): strict class
- Minimal correction direction: 让现有换行预检计入 hunk 已提供的行号位数，并用单个真帧回放核对尾部和净高度。

## Non-blocking findings

无。

## Follow-up

Notebook 结构化摘要继续沿用基线的元数据尺寸规则，本次只迁移接口。

## Rejected speculation

现有证据无需新增解析器、渲染后测高或协议改动。

## Requirement and traceability coverage

已按固定基线复审完整 R2 diff。**B-04 已解决**：split 上下文进入左右两侧测量，unified 仍只测一侧。原始三个触发器、提示临界值、错误合并及 Notebook 路径都有对应验证。已核对最终 GATE 通过日志和 TUI 全包结果：756 通过、2 跳过、0 失败；本轮未重复运行重型测试。生产改动为 **4 个文件、增删 320 行**，`git diff --check` 通过，未新增代码注释。

## Primary-path and fallback verdict

先验预检与 `BlockTool` 统一核算的主路径保持不变，未新增备用成功路径。B-05 应在现有 diff 预检内修正。

## Code quality verdict

范围、预算和已运行的机械门禁通过。行号槽的计算遗漏仍会造成可达回归，当前 diff 不放行。

## Release verdict

**BLOCK — R2 当前实现 diff，第三轮。** 已达到实施审计回合上限，B-05 保留为待用户决定的阻塞项。当前不进入本地提交；HTTP API 测试和 Push/Preflight 仍在提交之后。

</details>

<details><summary>R4 implementation round 1 verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

计划 §23 第 581 行的 320 行是 R2 的历史核验结果。建议标明版本；R4 实际是 **4 个生产文件、增删 319 行**。

## Follow-up

Notebook 保留既有结构化摘要规则。HTTP API 测试及一次 Push/Preflight 按计划在本地提交后执行，发布时排除其他任务的提交。

## Rejected speculation

现有证据不需要备用解析器、挂载完整正文测高或新增配置。

## Requirement and traceability coverage

已对照批准的 R4 和固定基线审查完整 diff。原始三个触发器、提示区临界值、Bash 正文与错误合并、Notebook 兼容均有真帧验证。**B-05 和 B-06 已解决**：diff 计入实际行号，diff 与新建 Write 共享虚拟行数的位数计算；有效折叠恢复尾部，等高对照完整直出。

已核对完整 GATE 与 TUI 全包日志：756 通过、2 项既有跳过、0 失败。方案记录的 15 项真帧回放和类型检查均通过。本轮未重复运行重型测试。

## Primary-path and fallback verdict

文本和 diff 在生成预览时给出省行证据，`BlockTool` 统一扣除提示成本。两位数行号槽的再次测量沿用同一布局公式，没有新增备用成功路径。

## Code quality verdict

生产改动符合 5 文件、320 行硬限，`git diff --check` 通过，未新增代码注释。测试保留原有可观测断言，并通过真实会话帧核对尾部、点击和高度。

## Release verdict

**APPROVE — R4 当前实现 diff。** 可记录独立审计结果并进行本地提交。HTTP API 测试和 Push/Preflight 尚未执行。

</details>
