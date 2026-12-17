# Canonical Implementation Plan: TUI 新建文件单栏源码

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话截图及后续原话，GOAL generation 2
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-17

唯一规格。固定 R1 实施前基线 f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7。仅本计划在批准后授权实施。

## 1. Verbatim Requirement

> 请你帮你检查一下当前的 Shell，这个当前的这个创建或者 Apply Patch 的卡片显示。你可以看到它是 Create，没有原始内容，但是它又使用了双蓝，这是有问题的。按照我的理解，这种新建，它如果没有原文件，它应该是显示单蓝的 diff，Right 啊什么这种东西，它只要是没有原文件，它就显示单蓝。只读检查。
>
> Right为什么是单拦元码呀？如果Right是单拦元码，那我们也应该 apply patch 新建文件，还有 edit 新建文件写成单拦元码啊。
>
> 今天调整几个文件，按照我的理解应该调整得很少吧。
>
> 请按照三个修改逻辑进行相应的修改处理。
>
> 保持精准修改，必要修改，不做过大的改动和界限。按照我的理解来讲，当前应该不会新增什么函数，也不会在既有的函数体上扩大过多逻辑。按照我的理解来讲，最多就是一个 if else 判断，或者说甚至 write，哦，确实就是 if else 判断。
>
> OK，没有问题。目前我们准备去启用相应的 workflow 模式，那你可以当前按照现在的逻辑流程，我们已经讨论过的逻辑内容去进行相应的处理操作。- **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

截图：# Created 的 1 行 JSON 和 49 行 Go（折叠可见 10 行）正文挤在右半屏。用户后续明确选择与 Write 相同的单栏源码，并授权实施和限定提交。已讨论验证面：既有真实 Session 的 Write 帧测试，增加新建 Edit、Apply Patch；真实 Diff 输入和折叠/展开可见列、行号、颜色。

## 2. Explicit Non-Goals

只改 TUI Session 中三种工具文件结果。保留现有文件修改/覆盖、移动、删除、审批、Notebook、Shell、全局 diff viewer、pending、失败和无源码摘要语义。删除的单栏 Diff 是讨论时的额外建议，未包含在用户指定三项。无新 API、持久化、配置、依赖或文件重读。

## 3. Repository Context

|来源|约束|
|---|---|
|AGENTS.md；packages/{opencode,core/src/tool}/AGENTS.md|Bun 包内测试及类型检查，最小复用，不改工具执行。docs、TUI 无更近指令。|
|CONTEXT.md §Tool/Message、docs/adr/README.md 及 0001|消息由 Part 构成，TUI 管展示；唯一 ADR 只管分诊。|
|.opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md、first-principles-planning、diagnosing-bugs、tdd|唯一主路径、独立审批、真实行为红绿及证据。|

## 4. Files and Evidence Read

下文 T=packages/tui，I=T/src/routes/session/index.tsx，U=T/src/util/revert-diff.ts，S=T/test/cli/cmd/tui/session-message-render.test.tsx，O=packages/opencode/src，C=packages/core/src。行号为固定基线。

|证据|用途|类别|
|---|---|---|
|I:2705–2757,2789,3343–3483,3556–3681,4014–4184,4272–4323；T/src/util/{tool-display,collapse-tool-output,preview-diff,filetype}.ts，T/src/config/index.tsx:31|Part 解码、宽度/收放、卡片、视图和语言|reachable|
|U，I:1781,4043,4122，T/test/util/revert-diff.test.ts，T/src/routes/session/notebook-tool.tsx:406|既有 jsdiff 统计与消费者；Notebook 仅收集加行，不能区别带旧内容的重写|reachable|
|O/tool/{write.ts:64,223,edit.ts:127,168,235–275,385,505,apply_patch.ts:63–78,270,510–557,file-diff.ts}，O/session/{processor.ts:58–79,465,message-v2.ts:568}，C/session/part-view.ts|格式化后写回、add 与 rewrite、投影仍留有 edits 和顶层 diff|reachable|
|C/tool/{file-diff.ts:67–144,apply-patch.ts:283,edit.ts:168,write.ts:35}；node_modules/diff/libesm/patch/{parse,apply}.js|有界标记、旧行数、无末换行，Core 新接口不扩展|reachable|
|packages/opencode/test/tool/{apply_patch.test.ts:471–490,edit.test.ts:410}，T/package.json，S:75–141,820–1030，T/test/{cli/tui/apply-patch-files,util/preview-diff}.test.ts|真实 add 重写、创建、既有快照与兼容合同|contracted|
|§18 隔离探针|实际渲染、恢复数据|observed|
|C/tool/edit-apply.ts:637–666、O/session/tools.ts:147–165,199|运行期原 args 允许字符串 edits，不能二次在 TUI 归一化|reachable|
|O/tool/tool.ts:123–144,166–168,190；O/session/tools.ts:147–165；T/src/context/sync.tsx:1196–1207；C/util/terminal-text.ts|Edit 发布时已经有经清理的 diff，先运行中再完成|reachable|

## 5. Current Behavior

ToolPart 合并 metadata 与 structured；按工具分别交 Write（仅已有文件且有 diff 才走对比）、Edit（metadata.diff）、ApplyPatch（metadata.files 经 parseApplyPatchFiles）。后两者未区分可显示源码的新建，diff_style 非 stacked 且可用宽 >120 自动 split，否则 unified 也有 + 与底色。ApplyPatch 按文件显示标题，view 却仅看宽度。BlockTool 统一处理正文/预览切换、错误、右键及选区、交互键与挂载，不能负责推断是否有旧内容。

## 6. Supported Input Domain and Reachability

|输入|生产者|保证|调用链|责任|分类|
|---|---|---|---|---|---|
|新建/覆盖 Write|O/tool/write、processor|content 经格式化回写，exists/existed|I→Write|Write|observed|
|Edit 结果，含旧字段、数组及序列化参数|O/tool/edit、tools、processor|输入形式随阶段不同；生产者空旧侧仅完整新建可产生，更新必须有实际匹配的旧串，普通 jsdiff 包含上下文|以可见 diff 就绪为准|I/U|observed|
|单/多文件 add|O/tool/apply_patch|每文件一份最终 patch，输入提案未必等于落盘|I→ApplyPatch→U|逐文件决策|observed|
|Delete+Add 或二进制/超界|同上和 C/tool/file-diff|同路径重写也可标 add；摘要为上下文 hunk|U 已解析行数可分辨|U 判空基、I 选视图|reachable|
|无 patch 删除、非创建、历史旧结果|parseApplyPatchFiles、既有 persisted Part|原截断/拒绝合同，未通过解析的结果不成为源码|原 DiffView 或摘要|I|contracted|

## 7. Required Invariants

|ID|行为|依据|既有测试|
|---|---|---|---|
|W|Write 及两种真正新建共用全宽行号、语法颜色、原文；不渲染 + 和 Diff 背景|§1|S new Write|
|E|Edit 有效新建在最终 diff 就绪时即展示可见结果（包括 running→completed），保留清理、路径、标题、统计及摘要|O/edit、tools、tool|S 旧 Edit|
|P|ApplyPatch 每文件用实际完整新增结果，保留代码加号、空行和末换行；带旧内容的重写保留 Diff|实际 add/重写与截图|S 多文件、O rewrite|
|B|折叠和展开视图一致，旧文件对比、状态键、审查与兼容路径不变|现有 BlockTool|S 折叠/视图、auto-review-render|

## 8. First Divergence and Root Cause

|约束|首次分歧|owner|证据|
|---|---|---|---|
|W/E|WriteSource 局限 Write；Edit 在收到 diff 后一律选择 DiffView，未用真实新建输入|I Edit 结果分发|§18 Edit 右移|
|W/P/B|ApplyPatch 在文件循环中只把 type 用于标题，未将空基新建结果用作正文；预览仍按半宽估算|I ApplyPatch、U 已解析但只回传统计|§18 Patch 右移|

宽度判断传播了错误选择；OpenTUI 正常按 split 绘制右半屏。改为 unified 仍保留 Diff 符号，不满足源码展示。

## 9. Responsibility and Seam

|关注|owner|接口承诺|归属|其他层|
|---|---|---|---|---|
|新建意图|I 各卡片|使用既有 Part 信息|只有工具知道创建条件|不改通用 BlockTool|
|空基源码|U|同一次 parsePatch 提供单文件可重建内容|已有 hunk、处理解析边界|卡片不重新切字符串|
|源码卡片|I 既有 WriteSource 上提|行号/颜色、预览与全文|三个调用共用|不改底层渲染|

## 10. Single Approved Primary-Path Design

1. 将 Write 的 WriteSource 上提为同文件可复用的源码卡片（可命名 SourceCard），收拢原新建 BlockTool 和行号 code JSX，传 content、filePath、title、part 与 Patch 专用 stateKey/autoReview=false。局部渲染回调供 previewText(..., true) 与正文分别构建，不共享已销毁节点。维持 filetype、syntax、conceal=false、行号宽度与 10 行/1000 字符机制。Write 新建改用它，原覆盖分支不变。
2. Edit 以原有 metadata.diff 就绪（包含运行中和完成态）及结果本身的空基 hunk 判断。与 ApplyPatch 共用下述 U 的源码提取，从唯一的顶层可见 diff 取格式化后内容。不读取 oldString、newString，不重复识别或解析调用参数；不存在旧侧可对照的完整源码即符合用户口径。复用原 stats memo 一次解析，统一返回标题所需统计和可选 source；有源码进入共享卡，保留原 Edit 标题、计数；其余依原 Diff/pending 路径展示。
3. ApplyPatch 逐文件：复用 U 的 parsePatch 而非新增解析器。getRevertDiffFiles 增加可选请求源码参数，默认统计输出形状不变。仅 add 或上述 Edit 结果；单补丁、单个从头开始的空旧侧插入 hunk（jsdiff 归一后 oldStart/newStart=1、oldLines=0、newLines>0）使用已有 diff 包的 applyPatch("", 已解析 patch) 得到文本，仅字符串成为可用 source。原有统计、旧解析失败行为保留，不增加 catch。标记/带旧侧重写不是源码，空补丁无代码可还原。同路径 Delete+Add 且旧侧确实无内容时，与真正新建的 # Created 外观和结果形状等同；常规覆盖为 update 仍对比。无新增函数级解析或降级通道。
4. I 原 title 所用统计移至每文件同一次求值，标题及 source 同取解析结果。可把原 title 改为返回标题和可选源码的文件描述，或在 For 中取结果并传给已有 title。每个有源码的文件直接用共享卡，其他文件继续走原 Diff/删除摘要。不改变原文件独立键、autoReview=false、路径、标题计数、审查行、配置与消息交互。按需移除本次涉及卡片中已经无用的主题字段，避免改变其他功能。只上提已有组件并复用其 JSX；局部回调用于 Solid 反应性或预览与正文，避免额外框架或并列渲染策略。

## 11. Secondary and Replacement Path Inventory

|路径|状态|分类|成功|占比|处置|
|---|---|---|---|---|---|
|三个来源→同一源码卡|调整|primary-contract branch|是|约 75%|共享|
|修改/覆盖/移动/删除/摘要/非就绪|现有|pass-through|原行为|约 20%|保持|
|旧输入和既有错误处理|现有|existing compatibility|原语义|约 5%|保持|

新增备用成功路径与诊断路径均 0。没有行为 rollback。解析器不更换、不引入静默成功。

## 12. Workaround Deletion and Replacement

|旧路径|成因|替代|位置|
|---|---|---|---|
|所有带 diff 的 Edit/Patch 均绘制对比；Write 私有源码|原按工具分派|仅真正新建在分派处直达共享源码|I 三个入口|

## 13. Forward Traceability

|要求|实现路径|文件|行为验证|
|---|---|---|---|
|W/E|WriteSource 上提及 Edit 创建判断|I/U|S1 与原 Write|
|P|add→已解析空基→同一源码|I/U|S2 和截图探针|
|B|保留已有 diff、独立状态与 review|I|S1/S2、原有回归和隔离对照|

## 14. Reverse Traceability

|概念|映射|依据|为何需要|
|---|---|---|---|
|上提 WriteSource，复用预览/完整卡片和可选逐文件属性|W/B|I:3643–3679,4146|原闭包绑定 Write，Patch 还要求独立键和共享审查|
|Edit 选内容与就绪门|E|O:127,235,269|只看宽度或删除计数无法判断实际旧侧，输入形态与结果不同|
|U 可选源码，Edit/Patch 同次统计结果消费|P|实测和原 U|现有工具只拿计数；重复解析或只信 add 会丢失旧内容语义；不改变默认返回合同|

## 15. File-Level Change Plan

|文件|动作|责任|估计|
|---|---|---|---|
|packages/tui/src/routes/session/index.tsx|modify|上提源码卡和分流|+55/-36|
|packages/tui/src/util/revert-diff.ts|modify|统计时同时提供可选源码|+10/-2|
|packages/tui/test/cli/cmd/tui/session-message-render.test.tsx|modify|复用 Session 帧测试|+25/-4|
|docs/plans/tui-created-source.md|add|唯一方案及证据|随审计增长|

## 16. TDD Behavior Slices

|顺序|红|基线失败|绿|回归|
|---|---|---|---|---|
|S1|复用 new Write 真实帧场景扩展 Edit（含规范/旧字段，外部装配用序列化 edits 补 running→completed，输入与最终 diff 不同，验证实际可见正文），宽屏首行靠左且 1 和正文间无 +，收放行号和高亮一致|I 直接 split|共享源码与 Edit 分流|保持现有 Write 全部断言，普通 Edit 与覆盖原 Diff|
|S2|扩展同一场景到 ApplyPatch 新增，混合文件以新增源码与非新增对比并存、标题及独立收放为观察面|新增仍为 Diff|复用 U 与源卡分流|原有逐文件交互、旧删除和实际同路径重写/标记另作隔离验证|

只把能在原基线失败的新增场景写入仓库；原有断言不弱化。不写源码字符串或私有调用次数断言。

## 17. Comments

仅按需解释 Delete+Add 的 add 身份与空基 hunk；不增加任务历史或复述代码。

## 18. Verification

命令均在 packages/tui 下，除明确标注根目录者。临时探针位于仓库外，复制 S:1–141,189–251 的实际测试环境，按包路径绑定依赖，用现有 Solid Babel 编译入口挂载生产 Session。最初移植时调整 JSX 导入，以下为正常加载后的结果。

- bun test --timeout 30000 D:/Temp/opencode/tui-source-f758-2.test.ts。真实 renderFileDiff，200×84；1 行 JSON / 49 行 Go，合成外部 transport，测 token 零基横坐标，长卡分别展开/收起。两次 1 pass、2 fail：Write 19、10/10；Edit 和 apply_patch 均 96、87/87，期望 <35。实施后原样复跑。另在同一外部装配验证混合、只增加行的重写、二进制和超预算摘要。
- 同探针新增真实 running Edit 序列化 edits，原提案 proposal、结果 ready-final；通过同步事件更新为 completed 数组。基线两次正文列均为零基 86，整体 1 pass / 3 fail。
- bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'new Write|effective tool fold|legacy card section|legacy patch|apply_patch keeps'：20 pass。以下是形状实验（实际执行），末两值含空旧侧重建是否逐字一致。含 ++、空行、无末换行，旧文件有上下文即使 deletions=0 也有 oldLines，摘要为 2/4 行旧侧。直接对空串 applyPatch 在旧内容仅一个换行时也可能返回字符串，因此必须先检查 hunk。

```text
bun -e 'import {renderFileDiff} from "../core/src/tool/file-diff";import{applyPatch,parsePatch}from"diff"; for(const [a,b] of [["","++n\n\nlast\n"],["","file"],["old\n","old\nmore\n"],["\n","a\n\n"],["","x".repeat(66000)],["","\0abc"],["",""]]){const patch=parsePatch(renderFileDiff("file",a,b).patch)[0];const h=patch.hunks[0]; console.log(a.length,b.length,patch.hunks.length,h?.oldStart,h?.oldLines,h?.newStart,h?.newLines,h?.oldLines===0?applyPatch("",patch)===b:"-")}'
0 10 1 1 0 1 3 true
0 4 1 1 0 1 1 true
4 9 1 1 1 1 2 -
1 3 1 1 1 1 2 -
0 66000 1 1 2 1 2 -
0 4 1 1 4 1 4 -
0 0 0 undefined undefined undefined undefined -
```

- 另在 T 直接导入本次修改的 U，基线首次比较 undefined 与 ++n 等原文失败；实现后 5 个精确正例、4 个非源码对照。

```text
bun -e 'import { getRevertDiffFiles } from "./src/util/revert-diff";import{renderFileDiff}from "../core/src/tool/file-diff";import{strict as assert}from "node:assert";for (const src of ["++n\n\nlast\n","abc","+\n\n","\n","汉字\n  \nEND"]) {const d=renderFileDiff("v.txt","",src); assert.equal(getRevertDiffFiles(d.patch,true)[0]?.source,src)} for(const [a,b] of [["old\n","old\nnew\n"],["\n","x\n\n"],["","x".repeat(66000)],["","\0abc"]]){const d=renderFileDiff("v.txt",a,b);assert.equal(getRevertDiffFiles(d.patch,true)[0]?.source,undefined)} console.log("exact source: 5, non-source: 4")'
```

- bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'new Write|new Edit|new apply_patch'，用例名可追加精确选测；bun test --timeout 30000 --only-failures test/cli/cmd/tui/session-message-render.test.tsx test/cli/tui/apply-patch-files.test.ts test/util/revert-diff.test.ts test/util/preview-diff.test.ts test/routes/session/block-tool-collapse.test.tsx test/routes/session/auto-review-render.test.tsx test/cli/tui/inline-tool-wrap-snapshot.test.tsx；bun typecheck。
- 根目录 git diff --check；bun script/guard/gate.ts stop --files packages/tui/src/routes/session/index.tsx,packages/tui/src/util/revert-diff.ts,packages/tui/test/cli/cmd/tui/session-message-render.test.tsx,docs/plans/tui-created-source.md；正常提交钩子，提交前后核实精确路径和索引。

## 19. Diff Budget

|项|估计|依据|
|---|---|---|
|增加/修改/删除|1/3/0|文档、两个生产文件、一个测试|
|生产/测试/生成|+65/-38、+25/-4、0|复用现有组件；仅为避免二次解析改动现有 U，保持用户要求的必要范围|

## 20. Real Risks and Open Decisions

误识别重写、末换行和高亮时序由空基门、原库、既有等待真实帧验证。

### Open Decisions Requiring the User

无。

### Follow-up

|事项|证据|基线|轮次|
|---|---|---|---|
|超限或二进制只有标记|C/tool/file-diff.ts:67–144|不含可还原的完整源码，保留摘要展示|R1|
|空文件 Delete+Add 与无文件 add 共享空基展示|O/tool/apply_patch.ts:63–82,510–528|两者都标 Created，无旧内容可比，不增加存在性协议|P1 复议|
|原生 V2 apply_patch files 字段有差别|C/tool/apply-patch.ts，I:4307|不属于当前解析器已接收的结果|P1|

### Rejected Speculation

不为尚未由当前卡片接收的其他 wire 格式新增转换，不据删除计数猜测新建，不重构无关查看器。

## 21. Audit Contract

每轮以 §1 完整需求、固定基线及实际全差异为准。独立审计按 policy 审查行为、第一分歧、归属、可达性、根因、回归、质量及正反映射。计划最多 6 轮，实现最多 3 轮；仅精确版本 No blocking findings 且 APPROVE 可放行下一阶段；判定原文逐轮记录，实质变更重新审批。verified 后仅提交本目标路径。

## 22. Revision Delta and Plan Audit Record

|Revision|Sections changed|Prior findings and resolution|Invariants, states, concepts, or files added or removed|
|---|---|---|---|

|R2|§4,6,7,10,13,14,16,18,20|B-01/02 改 Edit 就绪时共用可见 diff；B-03 复议降为 Follow-up；B-04 逐字验证 U|无新文件，删除读取 newString 方案|
|R3|§4、6、10、14、16、18|B-01 运行期原始序列化参数：仅按实际结果判断|去掉 Edit 参数判别，文件不变|

|Round|Audited revision|Full scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|

|1|R1|yes|B-01–04|见原文|BLOCK|ses_d7f1bb14cffe6rHLO62lU4QOUt|

#### plan R1 · 1 · ses_d7f1bb14cffe6rHLO62lU4QOUt

## Blocking findings

### B-01 Edit 新建文件在运行阶段仍会显示双栏

- **Violated invariant:** W、E。新建文件的正文就绪后应显示单栏源码。
- **Evidence class:** reachable
- **Producer and execution path:** Edit 写盘及格式化完成后，通过 `ctx.metadata()` 提前发布最终 diff。此时 Part 仍为 `running`，TUI 已经可以渲染正文。
- **Source evidence:** `packages/opencode/src/tool/edit.ts:382–400`、`packages/opencode/src/session/tools.ts:147–165`、`packages/tui/src/context/sync.tsx:1196–1207`、`packages/tui/src/routes/session/index.tsx:2705,4051–4059`。
- **Canonical-plan evidence:** §6、§10.2、§16 S1。R1 将源码分流限定在完成态。
- **Responsibility owner:** TUI Session 的 `Edit` 卡片。
- **Concrete behavioral consequence:** 新建文件已经写入，用户仍可能先看到双栏 diff，工具完成后才切换成单栏源码。关闭工具详情时，完成态还会被隐藏。
- **Pre-R1 baseline behavior on the same path:** 运行态和完成态均使用 DiffView。
- **Minimal correction direction:** 以实际文件结果就绪为分流依据，同时覆盖 `running` 和 `completed`，保留尚无结果的 pending 展示，并验证状态切换。

### B-02 Edit 直接使用 newString 绕过既有可见文本处理

- **Violated invariant:** E、B，以及 §2 对既有摘要展示的保留约束。
- **Evidence class:** reachable
- **Producer and execution path:** Edit 的 `metadata.diff` 经过可见文本清理，二进制内容由 diff 生产者生成摘要；`_syncInput.edits[].newString` 则作为嵌套字段原样进入完成态输入。
- **Source evidence:** `packages/opencode/src/tool/edit.ts:241–275,385,510–513`、`packages/opencode/src/tool/tool.ts:123–144,190–191`、`packages/core/src/util/terminal-text.ts:1–6`、`packages/core/src/tool/file-diff.ts:67–85,128–130`、`packages/opencode/src/session/processor.ts:63–69`。
- **Canonical-plan evidence:** §10.2 仅检查空旧串和字符串类型；§11、§20 声明保留摘要。
- **Responsibility owner:** Edit 卡片的源码选择入口。
- **Concrete behavioral consequence:** 带控制字符的文本会失去原有可见转义；含 NUL 的新建文件也会从二进制摘要切换为原始字符串正文。
- **Pre-R1 baseline behavior on the same path:** Edit 展示经过清理的 diff 或二进制摘要。
- **Minimal correction direction:** 优先复用计划中已有的最终 diff 空基源码提取路径，保留现有可见文本和摘要语义，避免再建立一套清理逻辑。

### B-03 空文件的 Delete+Add 重写会被误判为真正新建

- **Violated invariant:** P、B。已有文件重写应保留对比视图。
- **Evidence class:** reachable
- **Producer and execution path:** 对已存在的零字节文件执行同路径 Delete+Add，生产者将其折叠为 `group.rewrite = true`，返回 `type: "add"`；原内容为空，因此生成的 hunk 与真正新建文件相同。
- **Source evidence:** `packages/opencode/src/tool/apply_patch.ts:60–82,269–275,510–528`、`packages/opencode/src/tool/file-mutation-coordinator.ts:37–63`、`packages/opencode/test/tool/apply_patch.test.ts:469–495`、`packages/tui/src/routes/session/index.tsx:4307–4322`。
- **Canonical-plan evidence:** §6、§7 P、§10.3、§18。形状实验覆盖了有旧内容的重写，遗漏了已存在但内容为空的文件。
- **Responsibility owner:** ApplyPatch 文件结果生产者持有文件存在性事实；TUI 负责据此选择视图。
- **Concrete behavioral consequence:** 该重写会满足 R1 的全部空基判断条件，进入新建源码卡。
- **Pre-R1 baseline behavior on the same path:** 该文件继续显示 DiffView。
- **Minimal correction direction:** 在仍持有文件存在性事实的入口解决区分问题，并用真正新建和已有空文件重写作对照验证；不要在 TUI 解析提案文本猜测原文件状态。

### B-04 ApplyPatch 源码完整性缺少生产路径验证

- **Violated invariant:** P。保留源码中的加号、空行和末尾换行。
- **Evidence class:** contracted
- **Producer and execution path:** `renderFileDiff` → `getRevertDiffFiles` → ApplyPatch 文件卡片。
- **Source evidence:** `packages/tui/src/util/revert-diff.ts:3–17`、`packages/tui/test/util/revert-diff.test.ts:40–46`、`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:977–1024`。
- **Canonical-plan evidence:** §7 P、§13、§16 S2、§18。现有实验直接调用 jsdiff，截图探针检查正文位置，尚未通过拟修改的生产入口验证源码逐字恢复。
- **Responsibility owner:** `getRevertDiffFiles` 的新增源码返回合同。
- **Concrete behavioral consequence:** 即使生产入口误删源码开头的 `++`、空行或末尾换行，计划中的位置、行号、颜色及依赖库实验仍可能通过。
- **Pre-R1 baseline behavior on the same path:** 生产入口仅返回统计，尚不具备源码返回能力。
- **Minimal correction direction:** 将已有字符串形状实验接到实际生产入口，对独立预期原文作精确比较；可以复用现有隔离验证，无须增加生产函数。

## Non-blocking findings

无。

## Follow-up

原生 V2 ApplyPatch 的 `files` 使用 `FileDiff.Info`，当前 TUI 文件解析器要求 `type`、`relativePath`、`filePath` 等字段。该接口差异在基线中已经存在，R1 保持原解析合同，本次无需扩展。

证据：`packages/core/src/tool/apply-patch.ts:37–41,281–283`、`packages/tui/src/routes/session/index.tsx:4307–4322`。

## Rejected speculation

- 无需为未知 wire 格式增加兼容解析器。
- 无需读取工作树恢复源码，或修改全局 DiffView 的宽度策略。
- 无需新增配置项或独立折叠状态。
- 删除文件改为单栏 diff 超出本次明确要求。

## Requirement and traceability coverage

| 要求 | 审计结果 |
|---|---|
| Write 保持现有单栏源码 | 通过 |
| Edit 新建文件使用单栏源码 | B-01、B-02 |
| ApplyPatch 真正新建使用单栏源码 | 主路径成立，B-03 阻塞边界判定 |
| 保留源码完整性 | B-04 |
| 折叠、展开、行号、语法颜色 | 现有组件复用和真实帧验证方向成立 |
| 多文件独立展开、共享审查行 | 现有接线及计划保留方案成立 |
| 精准修改、避免额外抽象 | 上提现有源码组件有充分复用依据 |

## Primary-path and fallback verdict

首次分歧定位正确。`Edit` 和 `ApplyPatch` 在结果分发处直接选择 DiffView，导致宽屏下的新建内容进入右栏。

复用现有 Write 源码组件、复用已解析的 patch、保留其他文件的 DiffView 是合理方向。当前计划仍需解决 Edit 结果就绪与可见文本合同，以及 ApplyPatch 空基和文件存在性的区别。

未发现新增备用成功路径。

## Release verdict

**BLOCK — R1，首次全范围计划审计。**

固定基线：`f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7`。

共 4 项阻塞发现。维持 `Implementation allowed: no`。修订计划后须重新进行全范围审计。

本轮依据源码、现有测试、历史实现及隔离探针源码进行只读审计，未独立执行 Bun 实验。

|1 复议|R1|yes|B-01、B-02、B-04|B-03 Follow-up|BLOCK|ses_d7f1bb14cffe6rHLO62lU4QOUt|

#### plan R1 · 1 复议 · ses_d7f1bb14cffe6rHLO62lU4QOUt

## Blocking findings

**B-03 复议通过，降级为 Follow-up。** 撤回要求后端提供文件存在性信息的修正建议。R1 仍有以下三项阻塞发现。

### B-01 Edit 新建文件在运行阶段仍会显示双栏

- **Violated invariant:** W、E。
- **Evidence class:** reachable
- **Producer and execution path:** Edit 发布最终 diff 时，Part 仍处于 `running`，TUI 已可渲染正文。
- **Source evidence:** `packages/opencode/src/tool/edit.ts:382–400`、`packages/opencode/src/session/tools.ts:147–165`、`packages/tui/src/routes/session/index.tsx:2705,4051–4059`。
- **Canonical-plan evidence:** §6、§10.2、§16 S1。
- **Responsibility owner:** TUI Edit 卡片。
- **Concrete behavioral consequence:** 已就绪的新建正文仍可能先显示双栏。
- **Pre-R1 baseline behavior on the same path:** 运行态和完成态均使用 DiffView。
- **Round basis:** unresolved prior
- **Minimal correction direction:** 覆盖实际结果已就绪的运行态和完成态，保留尚无结果的 pending 展示。

### B-02 Edit 直接使用 newString 绕过既有可见文本处理

- **Violated invariant:** E、B。
- **Evidence class:** reachable
- **Producer and execution path:** 顶层 `metadata.diff` 经过可见文本清理，嵌套的 `_syncInput.edits[].newString` 原样进入完成态输入。
- **Source evidence:** `packages/opencode/src/tool/tool.ts:123–144,190–191`、`packages/core/src/util/terminal-text.ts:1–6`、`packages/core/src/tool/file-diff.ts:67–85,128–130`、`packages/opencode/src/session/processor.ts:63–69`。
- **Canonical-plan evidence:** §10.2、§11、§20。
- **Responsibility owner:** Edit 卡片的源码选择入口。
- **Concrete behavioral consequence:** 控制字符失去既有可见转义，二进制摘要可能被原始字符串替代。
- **Pre-R1 baseline behavior on the same path:** 展示经过处理的 diff 或二进制摘要。
- **Round basis:** unresolved prior
- **Minimal correction direction:** 复用最终 diff 的已有处理结果，保留可见文本及摘要语义。

### B-04 ApplyPatch 源码完整性缺少生产路径验证

- **Violated invariant:** P。
- **Evidence class:** contracted
- **Producer and execution path:** `renderFileDiff` → `getRevertDiffFiles` → ApplyPatch 卡片。
- **Source evidence:** `packages/tui/src/util/revert-diff.ts:3–17`、`packages/tui/test/util/revert-diff.test.ts:40–46`。
- **Canonical-plan evidence:** §7 P、§13、§16 S2、§18。
- **Responsibility owner:** `getRevertDiffFiles` 的新增源码返回合同。
- **Concrete behavioral consequence:** 生产入口误删加号、空行或末尾换行时，现有库实验和位置探针仍可能通过。
- **Pre-R1 baseline behavior on the same path:** 生产入口仅返回统计。
- **Round basis:** unresolved prior
- **Minimal correction direction:** 将已有字符串实验接入实际生产入口，验证源码逐字恢复。

## Non-blocking findings

无新增项。

## Follow-up

### B-03 空文件 Delete+Add 与真正新建的文件系统身份区分

**复议结论：Blocking → Follow-up。**

重新核对生产者、展示入口及原始需求后，确认以下事实：

| 操作 | 生产者返回类型 | 旧侧内容 | R1 展示 |
|---|---|---|---|
| 真正新建 | `add` | 空 | 单栏源码 |
| 已有零字节文件 Delete+Add | `add` | 空 | 单栏源码 |
| 已有空文件直接 Add 覆盖 | `update` | 空 | 原 Diff |
| 带旧内容的 Delete+Add | `add` | 有 | 原 Diff |

证据：

- `packages/opencode/src/tool/apply_patch.ts:63–81,270–274,510–528`：前两种操作可以生成相同的逐文件展示数据。
- `packages/tui/src/routes/session/index.tsx:4113,4307–4322`：两者原本均显示 `# Created`，逐文件解析结果不包含原文件存在性。
- `docs/plans/tui-created-source.md:21–29,105–106`：原始要求针对 Created 卡片缺少原始内容时的展示，并明确限定最小修改范围。

此前 B-03 将文件系统身份区分引入了展示层验收范围。重新依据 `.opencode/policy/first-principles-engineering.md:446–460,506–509` 判断，零字节旧文件没有可供对比的原始代码，改用单栏源码不会损失旧侧内容，也符合用户要求的展示行为。

**本次无需修改后端、增加协议字段或解析原始 patchText。** 后续修订可将 §7 P 的“不得误显示重写为源码”明确为“保留带旧侧内容的重写对比”，与 §10.3 的实际判断条件一致。

原生 V2 ApplyPatch 的既有接口差异继续维持 Follow-up。

## Rejected speculation

- 为区分零字节旧文件与原本不存在的文件，新增后端存在性字段。
- 通过工作树重读或解析工具提案推断历史文件身份。
- 额外引入全局 DiffView 配置或独立折叠机制。

## Requirement and traceability coverage

| 要求 | 复议结果 |
|---|---|
| Write 保持单栏源码 | 通过 |
| Edit 新建文件单栏源码 | B-01、B-02 待解决 |
| ApplyPatch 的 Created 空基结果使用单栏源码 | 通过 |
| 带旧侧内容的重写保留 Diff | 通过 |
| 源码完整性验证 | B-04 待解决 |
| 最小修改范围 | B-03 撤回阻塞，维持 TUI 范围 |

## Primary-path and fallback verdict

R1 的 ApplyPatch 主路径符合当前展示需求：逐文件判断 `add` 与可还原的空基补丁，复用源码卡，其余保留现有视图。

该路径无需扩展文件系统身份判断。未发现新增备用成功路径。

## Release verdict

**BLOCK — R1 全范围复议。**

- 保留阻塞：**B-01、B-02、B-04**
- 降级为 Follow-up：**B-03**
- 新增阻塞：无
- `Implementation allowed: no`

本次复议针对同一 R1，固定基线仍为 `f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7`。

|2|R2|yes|B-01|见原文|BLOCK|ses_d7f1bb14cffe6rHLO62lU4QOUt|

#### plan R2 · 2 · ses_d7f1bb14cffe6rHLO62lU4QOUt

## Blocking findings

### B-01 Edit 运行态仍遗漏已支持的序列化 edits 输入

- **Violated invariant:** W、E。有效新建在最终 diff 就绪时即展示单栏源码，运行态与完成态保持一致。
- **Evidence class:** reachable
- **Producer and execution path:** `EditApply.prepareEditArguments` 明确支持将字符串形式的 `edits` 解析为数组，解析时复制原始参数。工具使用归一化后的参数执行，但 `ctx.metadata()` 发布运行态结果时，Session 仍使用原始 `args`。直到完成态，processor 才通过 `_syncInput` 将其替换为规范数组。
- **Source evidence:**
  - `packages/core/src/tool/edit-apply.ts:637–666`：支持序列化数组，并复制输入后归一化。
  - `packages/opencode/src/tool/tool.ts:178–191`：归一化后执行 Schema 校验和工具调用。
  - `packages/opencode/src/session/tools.ts:147–165,199,322,657–664`：运行态发布原始参数，直接调用沿用工具自身的运行时校验。
  - `node_modules/@ai-sdk/provider-utils/dist/index.mjs:2354–2368,2475–2479`：未指定 `validate` 的 JSON Schema 保留原始参数值。
  - `packages/opencode/src/tool/edit.ts:235–275,385–400`：合法创建在完成前已发布最终 diff。
  - `packages/opencode/src/session/processor.ts:58–74,464–470`：完成态回写规范数组。
  - `packages/tui/src/routes/session/index.tsx:2705–2708,4033–4059`：TUI 消费各阶段实际输入和 diff。
- **Canonical-plan evidence:** R2 §6、§7 E、§10.2、§16 S1。计划覆盖规范数组和历史顶层字段，仍将创建识别建立在这两种输入形态之上。
- **Responsibility owner:** TUI Edit 结果分流入口。
- **Concrete behavioral consequence:** 以下受支持的调用可以成功创建文件：

  ```json
  {
    "filePath": "new.txt",
    "edits": "[{\"oldString\":\"\",\"newString\":\"hello\"}]"
  }
  ```

  运行态已有完整空基 diff，但 `edits` 仍为字符串，也没有顶层 `oldString`。按 R2 的判断条件，卡片仍进入 DiffView；完成态回写数组后才切换为单栏源码。
- **Pre-R1 baseline behavior on the same path:** 两个阶段均显示 DiffView。
- **Round basis:** unresolved prior。R2 解决了普通输入的运行态问题，B-01 的用户可见后果在上述受支持路径仍然存在。
- **Minimal correction direction:** 优先检查能否直接以已就绪的最终空基 diff 作为 Edit 源码展示依据，复用现有提取逻辑，并用序列化输入验证运行态到完成态的连续展示，避免在 TUI 重复实现参数归一化。

## Non-blocking findings

无。

## Follow-up

- **B-03：维持 Follow-up。** R2 §7 P、§10.3 已明确空基 Created 卡片的展示边界，保留带旧内容的重写对比，无需新增后端字段。
- 原生 V2 ApplyPatch 的既有字段差异维持原分类，不扩大本次修改范围。

## Rejected speculation

- 为支持序列化参数，在 TUI 新增一套 JSON 解析及兼容流程。
- 为区分已有零字节文件与真正新建而扩展后端协议。
- 新增全局渲染配置、文件重读或独立折叠状态。

## Requirement and traceability coverage

| 要求／既有发现 | R2 复审结果 |
|---|---|
| Write 保持单栏源码、覆盖保留 Diff | 通过 |
| B-01：Edit 结果就绪时展示源码 | 部分解决，仍有上述阻塞 |
| B-02：可见文本清理及摘要保留 | 已解决，统一消费顶层可见 diff |
| B-03：空基 Created 身份边界 | 维持 Follow-up |
| B-04：源码逐字恢复验证 | 已解决，§18 已增加实际生产入口的五个正例和四个对照 |
| ApplyPatch 逐文件分流、标题及统计 | 通过 |
| 折叠、展开、行号、高亮及审查行 | 计划覆盖成立 |
| 修改范围及复杂度 | 仍限定两个生产文件、一个测试文件及计划 |

R2 的 Revision Delta 与实际计划变化一致。删除直接读取 `newString` 的方案、复用可见 diff，能够同时解决 B-02 并减少重复逻辑。剩余 B-01 应优先通过简化现有判断解决。

## Primary-path and fallback verdict

源码卡片复用、空基补丁提取和原有 Diff 分流的整体方向成立。R2 未引入备用成功路径。

当前剩余问题集中在 Edit 的创建意图判断：工具执行时的归一化输入与运行态展示输入存在差异。继续扩展 TUI 参数解析会增加重复职责。

## Release verdict

**BLOCK — R2，第二轮全范围计划审计。**

- 保留阻塞：**B-01**
- 已解决：**B-02、B-04**
- 维持 Follow-up：**B-03**
- 新增阻塞：无
- `Implementation allowed: no`

固定基线：`f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7`。

本轮依据直接检查的生产源码、依赖实现、测试及当前计划完成复审，未独立运行 Bun 实验。

|3|R3|yes|No blocking findings|Follow-up 见原文|APPROVE|ses_d7f1bb14cffe6rHLO62lU4QOUt|

#### plan R3 · 3 · ses_d7f1bb14cffe6rHLO62lU4QOUt

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

- **B-03 维持 Follow-up。** 已有零字节文件的 Delete+Add 与真正新建共享空基 Created 展示，保留现有协议。
- 原生 V2 ApplyPatch 的既有字段差异维持原分类，不扩大本次修改范围。

## Rejected speculation

无需在 TUI 重复解析序列化 `edits`、增加文件存在性字段、读取工作树或修改全局 DiffView。

## Requirement and traceability coverage

| 要求／既有发现 | R3 复审结果 |
|---|---|
| Write 新建保持单栏源码，覆盖保留 Diff | 通过 |
| B-01：Edit 运行态及完成态一致，覆盖序列化输入 | 已解决 |
| B-02：保留可见文本清理及摘要 | 已解决 |
| B-03：空基 Created 展示边界 | 维持 Follow-up |
| B-04：源码逐字恢复验证 | 已解决 |
| ApplyPatch 逐文件分流及独立收放 | 通过 |
| 行号、高亮、标题、统计及审查行 | 通过 |
| 精准修改及最小文件范围 | 通过 |

R3 删除了 Edit 对调用参数的判别，直接依据最终可见 diff 的空基 hunk 判断。经核对：

- `packages/opencode/src/tool/edit.ts:385–400`：运行中已发布最终 diff。
- `packages/core/src/tool/edit-apply.ts:439–506`：普通更新要求实际匹配非空旧串。
- `node_modules/diff/libesm/patch/create.js:13–18,51–59,86–95`：普通变更保留上下文，可以区分带旧内容的修改与空基新增。
- `docs/plans/tui-created-source.md:155,168–186`：验证计划覆盖序列化输入的状态切换、真实渲染位置及源码逐字恢复。

Revision Delta 与实际修订一致。R3 相比 R2 减少了参数判断，未增加生产文件或额外解析机制。

## Primary-path and fallback verdict

通过。三种工具共用现有源码卡，Edit 与 ApplyPatch 复用同一次补丁解析结果。已有内容的修改、覆盖、移动、删除及摘要继续使用既有展示路径。

根因修复位于卡片结果分流入口，符合用户要求的最小修改范围。新增备用成功路径和诊断路径均为零。

## Release verdict

**APPROVE — R3，第三轮全范围计划审计通过。**

- 审计版本：`R3`
- 固定基线：`f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7`
- 阻塞发现：0
- 非阻塞发现：0
- 保留 Follow-up：B-03、原生 V2 既有字段差异

本次批准仅适用于 R3。主流程记录本次审计结论后，可将计划转为 `approved`，进入实施阶段。实施后的测试、类型检查及独立实现审计仍须按计划完成。

## 23. Implementation Evidence

### Actual Files and Diff

固定基线 f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7，未提交的唯一计划外，三个代码/测试文件 git diff --numstat 如下。I 提取原 WriteSource 和单栏预览为 SourceCard；Edit 在原结果 memo 使用可选源码，ApplyPatch 每文件判定，保留 title、stateKey 和共享 review；U 在原有统计解析内按需提取，避免二次解析；S 扩展原有用例覆盖渲染与独立交互。行数包含移动 JSX、条件分行、参数化 fixture。无新生产文件。

```text
74	38	packages/tui/src/routes/session/index.tsx
16	3	packages/tui/src/util/revert-diff.ts
49	15	packages/tui/test/cli/cmd/tui/session-message-render.test.tsx
```

### Red-Green Test Evidence

- S1：T 下 bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'new Write'，Edit 期望左侧行号直连正文，实际在右侧为 1 + # Canonical，1 pass / 1 fail → 2 pass；U 逐字断言基线实际 undefined → 5 正例、4 非源码全部通过。原探针此时仅 apply_patch 红。
- S2：T 下 bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'new Write|apply_patch keeps'，混合 add 与新增源码均红，原 Write/Edit/update 绿（3 pass / 2 fail）→ 5 pass。原更新组合保留。仅外部摘要对照首次误将零字符视为零行，读真实生产者确认摘要 old: 1 mid lines, 0 file chars，按真实标记校正后通过。

### Verification Commands and Results

运行器返回值如下（仅移除行尾空格）。Git 限路径 whitespace 检查通过。

```text
cwd=.
$ git hash-object -- packages/tui/src/routes/session/index.tsx packages/tui/src/util/revert-diff.ts packages/tui/test/cli/cmd/tui/session-message-render.test.tsx
67077ae16405f6cae460a1b2f37bbca70c69454d
9cde4b6670ad59df8d40b9f299b7afdf58b8b6f2
c6869218a5245d50ba042338f0f6a842720075d3
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 test/cli/cmd/tui/session-message-render.test.tsx -t 'new Write|apply_patch keeps'
bun test v1.4.4 (38afee6c8)

 5 pass
 67 filtered out
 0 fail
 22 expect() calls
Ran 5 tests across 1 file. [3.24s]
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 --only-failures test/cli/cmd/tui/session-message-render.test.tsx test/cli/tui/apply-patch-files.test.ts test/util/revert-diff.test.ts test/util/preview-diff.test.ts test/routes/session/block-tool-collapse.test.tsx test/routes/session/auto-review-render.test.tsx test/cli/tui/inline-tool-wrap-snapshot.test.tsx
bun test v1.4.4 (38afee6c8)

 183 pass
 1 skip
 0 fail
 8 snapshots, 1418 expect() calls
Ran 184 tests across 7 files. [26.64s]
exit=0
cwd=packages/tui/
$ bun typecheck
$ tsgo --noEmit
exit=0
cwd=packages/tui/
$ bun test --timeout 30000 D:/Temp/opencode/tui-source-f758-2.test.ts
bun test v1.4.4 (38afee6c8)
write 1 19

D:\Temp\opencode\tui-source-f758-2.test.ts:
write 49 10,10
edit 1 19
edit 49 10,10
apply_patch 1 19
apply_patch 49 10,10
edit running/completed 9 9
mixed 9 86 86

 6 pass
 0 fail
 12 expect() calls
Ran 6 tests across 1 file. [4.75s]
exit=0
cwd=packages/tui/
$ bun -e 'import { getRevertDiffFiles } from "./src/util/revert-diff";import{renderFileDiff}from "../core/src/tool/file-diff";import{strict as assert}from "node:assert";for (const src of ["++n\n\nlast\n","abc","+\n\n","\n","汉字\n  \nEND"]) {const d=renderFileDiff("v.txt","",src); assert.equal(getRevertDiffFiles(d.patch,true)[0]?.source,src)} for(const [a,b] of [["old\n","old\nnew\n"],["\n","x\n\n"],["","x".repeat(66000)],["","\0abc"]]){const d=renderFileDiff("v.txt",a,b);assert.equal(getRevertDiffFiles(d.patch,true)[0]?.source,undefined)} console.log("exact source: 5, non-source: 4")'
exact source: 5, non-source: 4
exit=0
cwd=.
$ bun script/guard/gate.ts stop --files packages/tui/src/routes/session/index.tsx,packages/tui/src/util/revert-diff.ts,packages/tui/test/cli/cmd/tui/session-message-render.test.tsx,docs/plans/tui-created-source.md
[gate] … 选测试  静态依赖图 · 4 个文件
[gate] … 规则检查  本会话 4 个文件
[gate] ✓ 选测试  静态依赖图 · 4 个文件  18.7s
[gate] ✓ 规则检查  本会话 4 个文件  49.1s
[gate] … 测试  packages/opencode · 7 个文件 · 静态依赖图
[gate] … 测试  packages/tui · 23 个文件 · 静态依赖图
       测试 ────────────────── 0/~73  30.0s
       测试 187 个用例  30.0s
[gate] ✓ 测试  packages/tui · 23 个文件 · 静态依赖图  250 通过  32.8s
       测试 ────────────────── 0/~73  1m00s
       测试 ━━━─────────────── 11/~73  1m30s
       测试 ━━━─────────────── 13/~73  2m00s
       测试 ━━━━━━━━────────── 31/~73  2m30s
       测试 ────────────────── 1/~73  3m00s
       测试 ━━──────────────── 9/~73  3m30s
       测试 ━━━━────────────── 16/~73  4m00s
       测试 ━━━━━━──────────── 25/~73  4m30s
[gate] ✓ 测试  packages/opencode · 7 个文件 · 静态依赖图  35 通过  4m59s
exit=0
```

### Original Feedback-Loop Result

同一外部生产 Session 探针转绿。1 行 JSON 零基 96→19、49 行 Go 折叠和展开 87→10，均与 Write 一致。运行中/完成 Edit 86→9，真值优先于调用参数。混合 add 新建位于 9，带旧内容重写和纯追加旧文件都在 86；摘要没有伪装成源码。另覆盖历史顶层 Edit。

### Actual Secondary and Replacement Path Inventory

W/E/P/B 对应 §10 的一条输入域分流。移除创建强制进入 Diff 的路径和私有重复职责；原普通 Diff、移动删除、非就绪和 marker 继续直通。新增诊断 0%，替代成功路径 0，无新错误吞没或额外状态。

### Remaining Unverified Items

T/test/util/revert-diff.test.ts:7 已有 win32 条件跳过一项路径偏好测试；本次 Windows 上通过实际入口单独校验 hunk 源码。未人工运行交互终端及全仓全平台测试。§20 两项维持既有范围。

## 24. Implementation Audit Record

|Round|Plan revision|Full original scope?|Blocking findings|Non-blocking findings|Result|Invocation reference|
|---|---|---|---|---|---|---|
|1|R3|yes|No blocking findings|Follow-up 见原文|APPROVE|ses_d7f012fedffe4WVndDuxTNxMeq|

#### implementation R3 · 1 · ses_d7f012fedffe4WVndDuxTNxMeq

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

维持 R3 已批准的范围：

- **B-03**：零字节文件的 Delete+Add 与真正新建共享空基源码展示。
- 原生 V2 ApplyPatch 的文件字段与现有 TUI 解析合同存在差异，属于基线已有行为。
- 二进制文件和超出 diff 预算的文件保留摘要展示。

## Rejected speculation

无需新增文件存在性字段、重新读取工作树、解析工具调用参数或修改全局 DiffView。当前生产者提供的最终补丁足以判断可还原源码的新建文件。

## Requirement and traceability coverage

| 不变量 | 实现及验证 | 结论 |
|---|---|---|
| W：三种新建共用单栏源码 | `packages/tui/src/routes/session/index.tsx:3598–3629,3688–3695`，共享行号、语法高亮、预览和完整正文 | 通过 |
| E：Edit 新建 | `packages/tui/src/routes/session/index.tsx:4054–4079`，直接消费最终可见 diff，覆盖运行态、完成态和序列化输入 | 通过 |
| P：ApplyPatch 逐文件判断 | `packages/tui/src/routes/session/index.tsx:4168–4208`、`packages/tui/src/util/revert-diff.ts:7–26`，仅完整空基新增进入源码卡，带旧内容的重写保留对比 | 通过 |
| B：原有行为保持 | 独立展开键、共享审查行、标题统计、覆盖、移动、删除和摘要路径均保留 | 通过 |
| 回归测试 | `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:949–1058`，覆盖宽屏位置、行号、高亮、完整正文和混合文件独立收放 | 通过 |

已核对实际 Git 差异、三个代码及测试文件的完整哈希，以及 R3 的验证记录。新增测试能够识别基线中的右侧双栏呈现，原有断言得到保留。

## Primary-path and fallback verdict

**通过。**

修复位于 Edit 和 ApplyPatch 卡片选择展示方式的入口。两者复用现有补丁解析结果，三种新建共用同一个源码组件。普通修改继续使用既有 DiffView。

新增备用成功路径为零，新增诊断路径为零。未引入第二套解析器、独立折叠状态或额外数据来源。

## Code quality verdict

**通过。**

实际修改符合 R3 §10、§15 的文件范围和实现方式。生产代码涉及两个文件，另调整一个测试文件。源码组件由既有 WriteSource 上提复用，新增判断均有实际生产路径依据。

R3 §23 记录的验证结果与当前文件哈希一致：

- 定向测试：5 通过。
- 相关回归：183 通过，1 项既有 Windows 条件跳过。
- 原始场景探针：6 通过。
- 类型检查及仓库 guard：通过。
- 本轮独立执行 `git diff --check`：通过。

本轮直接检查了测试、外部探针和验证输出，未重新执行 Bun 命令。

## Release verdict

**APPROVE — R3，第一轮全范围实现审计通过。**

- 固定基线：`f7581dd41cd0c6c72445a04b7d3de70ce00c5bd7`
- 阻塞发现：0
- 非阻塞发现：0
- 审批范围：当前三个代码及测试文件的实际差异，以及 `docs/plans/tui-created-source.md` 的 R3 规格。

主流程可记录本次独立审计结论，进入 `verified` 及限定路径提交流程。
