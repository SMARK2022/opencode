# Canonical Implementation Plan: 输入框末尾与双格字符光标

> Status: verified
>
> Revision: R5
>
> Approved revision: R5
>
> Audit mode: full-scope
>
> Requirement source: 本会话故障、授权和执行合同
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-20

唯一规格。固定 R1 前基线：根 f4adeafedc74f00fe2a7d3376ea415f6794cf3b5，thirdparty/opentui 独立仓 b0cf25352ca75b964eca476af3554e6aa8dd8b20（gitlink 相同）。保留根仓已暂存的五份无关计划。

## 1. Verbatim Requirement

> 下面的话，当前是有一个问题需要你去查一下，看一下现在的情况。因为目前的话呢，我这边发现是说我们目前的这个输入框上下左右选，就是选的时候可能一直按下，下到最下面的时候，再按下它就会跳到最后一行，再按下它又会跳到上面一行。然后就这样循环往复。按照我的理解，它一直下的话，它应该是跑到最后就停了，它不应该说再跳回去或者怎么样的。然后包括它这个光标选择，目前有的时候也存在问题。这个问题就是说它的光标可能会把一个全角字符，就比如像汉字这种双格字符，它让它的光标卡在中间。这样的话输东西就会变成乱码，或者说有问题。你看一下这个情况，read only检查。
> 
> OK，那下面你可以按照这套流程去进行相应的调整啊，我授权进行调整。按照我的理解呢，是这样的，呃，你可以先调整对应的这个 OpenTUI 仓库，然后再去调整对应的这个主仓库。然后呢，最终，按照我的理解呢，是这样的，就是你在本地进行试编译，编译完之后你去把本地这个 OpenTUI 接到本地上，你去测试一下，如果整体没有问题，两端再进行分别的提交，是先提交 OpenTUI，再提交对应的这个 OpenCode。当然它可能会触发这个检测，如果这个主仓库没法提交的话，那你可以先去提交这个子仓库也行，都行，反正你去看一下。然后同时相应的调整以及修改，保持精简，不要过度地去修改什么结线啊，各种逻辑。
> 
> 按照我的理解，很多内容是精准的回忆，而不是说完全造轮子。因为造轮子可能造得很臃肿，请你注意这些内容，请保持相应的修改调整。
> 
> - **目标终态**：verified-implementation
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>
> 
> ## GOAL 合同
> 
> - 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
> - skills 和文档按阶段即时加载，禁止开局一次性读取全部内容。
> - 审计材料只由 `adversarial-auditor` subagent 加载；primary agent 不预读、但要自查。
> - 阶段加载的 policy、skill、template、仓库指令和 canonical plan 是权威依据。
> - 门禁未满足时，主动执行最小检查、隔离实验或方案修订；满足后推进下一阶段，避免停在“证据不足”或重复取证。
> - 仅在目标终态被当前证据逐项证明后标记 `complete`。同一真实阻塞在两个连续 eligible GOAL turns 中保持不变且无法继续推进时，才在第二次标记 `blocked`。
> 
> ## 第一性门禁
> 
> - “完整”覆盖证据证明受影响的 interface、producer、consumer、调用链和行为映射，不等于扫描整个仓库。无法绕过的上游保证不得在下游重复实现，speculative 边界不得驱动代码或 blocking finding。
> - 默认修复 primary path 的 first divergence。禁止 A -> B -> B1/B2/B3、平行实现、catch-and-success 和临时 fallback。只有用户原文明确要求时才允许精确 rollback，且不得成为失败后的备用成功路径。
> - 必要增强可由 invariant、仓库规则、真实 compatibility、reachable safety risk 或 threat model 证明，无需逐字对应用户原句，但须归属正确 owner、保持必要范围并具备行为验证。speculative defense-in-depth 禁止。
> - 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构。采用仓库最自然、内聚且足以承载需求和必要安全性的设计。
> - 每个 production concept 必须映射到用户需求、既有 invariant、仓库规则或真实安全/兼容证据，并说明现有逻辑为何无法承载。diff 大小不能替代完整性判断。
> - 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> - Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
> - 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。
> 
> ## 阶段 1：构建 Canonical Plan
> 
> ### 此时加载
> 
> - `first-principles-planning`，并按其要求读取当前 policy、canonical template、`CONTEXT.md`、ADR 和适用的 `AGENTS.md`。
> - bug、失败或性能回归在建立反馈信号时加载 `diagnosing-bugs`。
> - 仅在设计 test seam 和 behavior slice 时加载 `tdd`。
> - 不得加载 `adversarial-audit` 或 `approved-plan-implementation`。
> 
> ### 产物和门禁
> 
> - 从当前仓库重新调查，不把旧方案或旧审计当作已确认事实。仓库内只创建或修订 plan，不修改 production、tests、config、migration、generated files 或真实业务数据；在用户许可范围内，可用临时脚本或内存副本进行隔离验证。
> - bug 类任务必须建立并实际运行能够捕获用户原始症状的 red-capable feedback loop。没有该信号时不得仅靠源码阅读猜根因，应继续构建信号或记录真实环境阻塞。
> - 送审前验证方案的关键假设和用户明确的方案验收要求；需要执行才能确认的内容应完成隔离实验，在 plan 中记录结果与验证范围。
> - 完成 template 各字段：evidence/domain/reachability、invariant/divergence/owner、route/paths/workaround、file/TDD/verification/diff、risks/follow-up/speculation/audit。
> - forward mapping：requirement/invariant -> owner/path/file/test。reverse mapping：concept -> requirement/invariant/safety evidence + 不可复用原因。确认行为没有 executable path、行为测试或明确 unverifiable reason 时不得提交；引用位置、估算和重复证据不构成映射缺失。
> - 完成后设置 `Status: audit-required`、`Approved revision: none`、`Implementation allowed: no`。
> 
> ## 阶段 2：独立方案审计
> 
> ### Primary Agent
> 
> - 只调用 `adversarial-auditor`、发送 handoff、接收并原样记录 verdict。
> - 不加载 `adversarial-audit`，不发送自评、问题猜测、设计辩护、建议审计范围或“已经检查过”的声明。
> - handoff 仅含原始需求、plan 路径、repository root 和 `Audit mode: plan`。
> 
> ### Auditor Subagent
> 
> - 本轮开始时自行加载 `adversarial-audit`、policy 和必要仓库证据。
> - 按自身 skill 独立审计；primary agent 不复述、筛选或预判审计标准。
> 
> ### Blocker 复议
> 
> - 收到 blocker 后，先核对其对应的用户需求、必须保持的行为和具体后果，再决定是否修正，不要上来就认为是自己的问题。
> - 若问题由候选设计引出，先评估设计是否是用户要求的，简化或直接改进现有路径能否解决，避免为了保留候选方案逐层追加修补。
> - 若问题本质上是审计员的过度边界审计，复用同一 `task_id`，引用 plan 与仓库证据请 auditor 复查，保留原结论直至复查完成。
> - 对 reachable 但不在用户提及内的问题，若改动不比 baseline 差时，请复议并给出改动前 baseline 的行为，让 auditor 按 policy 改判为 `Follow-up`，记入 plan 的 Follow-up 表，不进入 invariant，也不顺手修复。
> - 复议消息提供事实和引用，auditor 的复查结果作为本轮最终 verdict。
> - 用户明确更新需求时，将原文与来源同步到 plan；若方案实质性改变则以更新后的完整需求新建审计任务，延续已有轮次记录。
> 
> ### 放行
> 
> - 经 policy 证实的 blocking finding 要求修订同一 plan、递增 revision、填写 Revision Delta、清空 approval，并按原始需求和完整 affected interface full-scope 重审（复用task）；non-blocking record correction 不清空 approval 或触发重审。
> - 最多 6 轮，每轮使用同一材料性标准，不得以轮次、边角问题或“整体无重大问题”诱导 auditor 升降判级。连续调用失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽后 blockers 仍保持 blocking，并作为开放决定交给用户。
> - exact revision 仅在获得 `No blocking findings` 和 `APPROVE` 后，才原样记录 verdict，设置 `Status: approved`、`Approved revision: <current>`、`Implementation allowed: yes`；不得夹带设计修改。
> - `approved-plan-only` 在完成逐项终态审计后标记 GOAL `complete`，不得实施代码。
> 
> ## 阶段 3：按批准 Revision 实施
> 
> ### 此时加载
> 
> - 仅在目标包含 implementation 且 exact revision 已批准时加载 `approved-plan-implementation`，并加载或继续执行 `tdd`。
> - bug 类任务继续使用既有 `diagnosing-bugs` feedback loop。
> 
> ### TDD 和修改边界
> 
> - 实施前重读批准范围；相关 interface、producer/consumer、invariant、owner、tests 或 file plan 漂移时停止并重审，不覆盖、不回退、不夹带无关 worktree 修改。
> - 建议由主 agent 自行实施；若通过 Task 委派 subagent 编辑，主 agent 必须在编辑完成后检查代码质量和风格。
> - 按批准 seam 执行 `red -> minimal approved behavior -> green -> regression`；只执行 approved repair/rollback，保持既有质量和安全约束并删除淘汰 workaround。
> - 必要安全增强必须进入新 revision；禁止无依据的 refactor、fallback、public API、配置和迁移。
> 
> ### 注释和验证
> 
> - 注释按 policy 的 Comment Rule：只在读者无法从命名、类型或测试得知原因处写中文注释；不写复述代码和任务历史（issue/PR 号、revision、INV 编号、日期、事故），不用注释为被禁止的写法辩护。
> - 从最窄测试扩展到适用的 regression、原始 loop 和 package-local checks；遵守工作目录，不跳过或弱化失败，并记录命令、目录、结果和修正。
> 
> ## 阶段 4：独立实现审计
> 
> - implementation evidence 记录 files/diff、red-green、verification、原始 loop、paths、未验证项。设置 `Status: implementation-audit-required`，未经 revision 不再 material change。
> - primary agent 只发送原始需求、plan/approved revision、repository root、`Audit mode: implementation`、changed files/diff，不发送实现辩护、自评、怀疑点或缩减范围。
> - auditor 自行加载 skill、policy 和仓库证据，按原始需求审计全部实际 diff hunk 及其直接行为路径；触碰文件不等于整个文件进入范围，也不得接受 primary 缩小实际 diff。
> - 复议后仍保留的 blocker 必须返工并 full-scope 重审（复用task），最多 3 轮。连续失败 3 次后记录 `independent-audit-unavailable`，不得 self-review。轮次用尽仍有 blocker 时标记 `blocked`，不得 `complete`。
> - 只有实际 diff 获得 `No blocking findings` 和 `APPROVE`，且测试、验证、责任边界和 workaround 删除全部通过，才能原样记录 verdict 并设置 `Status: verified`。
> 
> ## 可选 Commit
> 
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
> 
> 1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
> 2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
> 3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
> 4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
> 5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。
> 
> ## 最终证据
> 
> - 报告 plan/revision、核心文件、测试/验证结果、approved-route 证据、删除的 workaround、path verdict、Follow-up 清单内容、全部审计轮次、剩余风险/未验证项及每个改动的必要性。
> - token budget、turn 结束、部分成果或总结文本都不能证明完成。仍有 required work 时保持 GOAL active。

来源：本会话 Core 类型检查放行标准提问「OpenTUI Core 原始版本和修改后都有 17,114 条完全相同的类型诊断，主要来自 Yoga 测试。审计确认是存量问题，但当前合同仍要求全包类型检查通过。是否允许本次按“全量运行，和原始基线逐条对比，零新增诊断”验收 Core 类型检查？其余构建、行为测试、独立审计照常。」用户原答：「允许按零新增验收 (Recommended)」。

## 2. Explicit Non-Goals

后续授权覆盖原只读调查。用户要求的上游对照、源码回移、先子仓再主仓、编译接入联测均保留。合同终态 verified-implementation，提交顺序仅未来允许提交时适用。不发布、不改版本/补丁/依赖或用户安装，不写不存在的 release，不改任意程序化 setCursor、只读文本语义、补全算法、历史内容及持久化。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| CONTEXT.md、docs/adr/{README,0001*}.md | 提交前编辑，不涉及 durable prompt 或 triage |
| AGENTS.md、packages/opencode/{,test/}AGENTS.md、thirdparty/opentui/AGENTS.md、policy、template | 包内 Bun、真实行为、隔离夹具、原生 Zig 0.15.2；按 planning/diagnosing/tdd 执行 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| T=packages/tui：src/{config/keybind.ts,keymap.tsx,prompt/history.tsx,component/prompt/index.tsx}、O=packages/opencode：R=O/src/cli/cmd/run/{footer.prompt.tsx,prompt.shared.ts} 与 §15 对应真实测试 | 同键历史与移动，草稿和唯一消费者 | observed |
| C=thirdparty/opentui/packages/core：src/{renderables/EditBufferRenderable.ts,edit-buffer.ts,editor-view.ts,zig.ts}，Z=C/src/zig/{edit-buffer,editor-view,text-buffer-view,text-buffer,text-buffer-iterators,utf8}.zig 和 §15 测试 | FFI、目标列、选区及分段 | observed |
| 根 package.json/.gitmodules，C/package.json、scripts/build.ts、Z/build.zig，T/package.json、O/bunfig.toml、子仓 package.json | 独立构建加载 | contracted |
| anomalyco/opentui #1596、#1393 和 v0.6.6 packages/native/src/{edit-buffer,editor-view,text-buffer-iterators}.zig；opencode #55339、v2.6.5 prompt history | 移植语义，本版无 measureEditText | observed |

## 5. Current Behavior

Down → history → 未消费则默认移动，命中后 setText 并恢复 parts/模式。Textarea → Renderable → EditorView/EditBuffer → rope；鼠标和 Shift 经 local selection 同步焦点。非法格传至插入，文本按整字分割但游标从半格累加。同步事件，不新增持久化和并发。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 中文混排、换行、尾空行、软折 | 键入/草稿 | 原生显示格 | 历史上下 | T/R | observed |
| 垂直、Tab、折行末格 | 键盘、滚动 | 目标受行宽限制 | 逻辑/视觉/viewport | Z | reachable |
| 反选、拖动、点击 | Shift/鼠标 | 有向锚点 | 收起与输入 | Z/Renderable | observed |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| I1 | 无下一项连续 ↓ 单调至末尾停住，真端点才浏览，按方向恢复首尾和 Run 草稿 | 用户、L1/L2 | prompt.shared 单行 |
| I2 | 垂直移动、Shift、滚动、折行末端只落在字符边界且保留期望列 | 用户、#1596 | editor-view wrap |
| I3 | 点击、拖动、左右收起不留半格，xy 不错序 | 用户、#1393 | Textarea.selection |
| I4 | 精准回移，先子仓编译再主仓联测 | 授权 | 构建脚本 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| I1 | T:1047/1052/1062 用 UTF16，R:769/594/604/635 和 shared:105/139/150 忽略换行 → 错位再放行 → 回跳/历史卡住 | 两入口与 Run 状态机 | L1/L2 |
| I2 | min 与 wrap width-1 未对齐，raw col/offset 传入插入 | EditBuffer/EditorView | L1 |
| I3 | 锚点与焦点可能在字内，反向 +1 截尾后再 -1 并非互逆 | TextBufferView/Renderable | L1 与拖动 |

L1：T 下 bun --no-install --no-env-file -e 下列隔离脚本，退出1：12→10→12、20→16→20、2→1，四操作 col=1 使 xy 变中yx。去掉 history 后回跳消失、另四项仍红。只改内存末逻辑行+getEOL 与 gotoBufferEnd，四组末尾稳定。拖中文 1→3 产生 [1,3] 左收落1；偏移2反选误含文；中尾反选右收1。事后改 col 会令 abc/中文/abc 回到0而非1。
```js
import {TextareaRenderable} from "@opentui/core"
import {createTestRenderer} from "@opentui/core/testing"
import {createDefaultOpenTuiKeymap} from "@opentui/keymap/opentui"
import {registerManagedTextareaLayer} from "@opentui/keymap/addons/opentui"
const {renderer,renderOnce,mockInput:k,mockMouse}=await createTestRenderer({width:50,height:12,kittyKeyboard:true})
const keymap=createDefaultOpenTuiKeymap(renderer)
const off=registerManagedTextareaLayer(keymap,renderer,{bindings:[]})
const input=new TextareaRenderable(renderer,{width:20,height:4})
renderer.root.add(input);input.focus()
const inputTarget=()=>input,auto=()=>undefined,cursorVersion=()=>{},props={disabled:false},history={move:()=>undefined}
const tuiConfig={keybinds:{get:cmd=>[{key:cmd.endsWith("next")?"down":"up",cmd}]}}
const useBindings=f=>keymap.registerLayer({...f(),target:input})
// 在此插入 index.tsx 两段 previous 与 next 的 useBindings 原文
const init=async(text,start,w=20)=>{renderer.clearSelection();input.width=w;input.setText(text);input.cursorOffset=start;await renderOnce()}
const key=async(name,shift=false)=>{k.pressArrow(name,{shift});await renderOnce()}
let errors=0
try{
for(const [s,end,w] of [["你好世界\nx\ny",12,20],["一二三四五六七八九十",20,6],["中",2,20],["中\t文\n",7,20]]){
await init(s,end,w)
const a=[input.editBuffer.getEOL().offset]
for(let i=0;i<5;i++){await key("down");a.push(input.cursorOffset)}
console.log(JSON.stringify([s,end,a]))
if(a.some(v=>v!==end))errors++
}
for(const [s,pos,action,expected] of [["a\n中",1,"down","a\nxy中"],["中\na",4,"up","xy中\na"],["中",2,"select","中xy"],["中",2,"mouse","xy中"]]){
await init(s,pos)
if(action==="mouse")await mockMouse.click(input.x+1,input.y)
else if(action==="select"){await key("left",true);await key("right")}else await key(action)
const col=input.logicalCursor.col
k.pressKey("x");k.pressKey("y");await renderOnce()
console.log(JSON.stringify([action,col,input.plainText]))
if(input.plainText!==expected)errors++
}
await init("abc\n中文\nabc",1);await key("down");const m=input.logicalCursor.col;await key("down");console.log("desired",m,input.logicalCursor.col)
if(m!==0||input.logicalCursor.col!==1)errors++
if(errors)process.exitCode=1
} finally {off();renderer.destroy()}
```
L2：O 下 bun --no-install --no-env-file -e 调实际 createPromptHistory([{text:"a\n中",parts:[]}])，在“草\n稿”首上翻后偏移4下移，movePromptHistory 返回 false undefined 而非还原至5。最终经真实 footer 重放。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 列 | Z iterator | 行内单元起点 | 持有 chunk、Tab、widthMethod | JS 重设破坏 desired |
| 编辑边界 | 原生视图与 TS collapse | 半开选区 | 掌握 anchor | 截断后无法反推 |
| 历史 | T/R | 一键一次 | 知道焦点和历史 | 底层无业务信息 |

## 10. Single Approved Primary-Path Design

1. Z 复用行内 chunk 定位和 utf8.findWrapPosByWidth 的完整列数（旧 findPosByWidth Unicode 尾簇可能向前跨过末字），共享单元起点。按 #1596 在逻辑 moveUp/Down、视觉移动落点及视觉 EOL、makeCursorVisible 先做原有行宽/折行限制，再按源逻辑列吸附；重算 offset 和实际视觉列，保存未校正目标供下一行恢复。非垂直设位照旧重置，保留水平合法位置移动规则。
2. 回移 #1393 的单元边界与按方向收起，保持本版已经测试的反选“包含锚点单元”约定（Textarea.selection、editing、keybinding 的 Hello W、跨行、折行案例）。编辑器内部 TextBufferView 区别于只读 cell 语义，复用裁剪和源行换算，按源行吸附局部点击和拖动的 anchor/focus 后再存。编辑反选 updateLocalSelectionFocusOnly 仍含锚点，把 +1 改成包含锚点所在完整单元，行尾仍按原换行/EOF 裁剪，不能截在宽字中间。只读行为不变。syncCursorToSelectionFocus 消费合法端点；按上游左收至 start，右收至 end（即所选文本之后，反选也不再回退到最后一格）。这统一了收起方向并保留反选文本契约，不改 hotkey/剪贴板。
3. 子仓根完整构建（含 C 编译 native + lib）；临时 Bun preload 定向本地 Core 与 testing，确认实际本机库来自 C/node_modules/@opentui/core-win32-x64。再改主仓。
4. T/R 用 scrollY + visualRow 与总视觉行判首末，最后一行才取 editBuffer.getEOL().offset 判 EOF；行内到首/尾用 gotoBufferHome/gotoBufferEnd（清除选区） 并消费；其余正常上下移动一次，真端点才问历史，没记录保留 pass-through。setText 后按方向置首尾，Run replacePrompt: restore 同理（footer.view.tsx:700/744）；无实际调用的 replaceDraft 独立入口维持基线。保留禁用、补全、附件和自定义按键优先级。Run 仅 footer 消费纯状态机，移除状态机输入/输出猜测格数，footer 判边界后调用，按 dir 恢复。迁移原纯函数边界和位置断言到实际组件，不削弱原草稿/单行/中文行为覆盖。无新 FFI、快捷键或 JS 宽度重算。
5. T/src/prompt/history.tsx:69-83 现在 produce 回调拒绝 next>0 后仍返回空历史，index=0 同首条历史文本 EOF ↓ 会清空。move 在越界时从外层返回 undefined，再 setStore 合法 index，保留 -1→0。I1 属于历史状态 owner，handler 无索引，不在下游猜。S4 在 withPrompt 经真实 history 夹具放入同文后连续下移，验证草稿不丢失；首行选区后 Up 输入 x 的 x中文 仅兼容实验。

6. 粘贴摘要实际初始化 C/src/lib/extmarks.ts，wrapCursorMovement 在左移、Up、Down、反向 offset 跳出虚拟标记时，start-1 是 I2 在原生落位后的独立首错点。L3 实测 ab\\n中[Paste]、标记 [5,12) 第一行末 Down 后偏移4，基线与当前同，原生从 start 左移得3。复用保存的原生定位到 start 再原生左移一个字符，不递归命中 wrapper，0 边界停0。保留距离、向下不回退（以实际左落点比较，必要时按原规则到标记尾）、选区及非虚拟分支。不改变标记生命周期和附件。用户方向键直接可达，非补全或外部 setter。
6a. I2，§10.6 的 start 定位先按 findVirtualExtmarkContaining(start-1) 向前找连续虚拟块的最小起点（严格递减），不能停在相邻标记内。仅在起点>0 时原生左移。实测 x[A][B] 从末 Left 基线落0，中文前缀 中[A][B] 落1；目标分别0、0。原生 EditBuffer.moveLeft 行内先以 snapColumn(row,col) 确定当前单元起点 start，再以 snapColumn(row,start -| 1) 取前一个占格单元起点，避免 Unicode a+U+200B 走零步；保留跨行逻辑与非正常起点的精确断言（editor-view_test.zig:1970 手动星形第二格8→先得7→左移6，不修改该测试）。逻辑 owner 对应 Z/edit-buffer.zig 与 Z/tests/edit-buffer_test.zig；原 getPrevGraphemeWidth 可能仅返回贴身零宽，不能满足前移。虚拟标记和邻接行为用 C/src/lib/extmarks.test.ts 真实左右/竖直移动验证，常规左移、零宽、反向 offset 与按原规则的 Down 进度一起验证。无单独扫描字符串或备用路径。
7. L3 另见 a\\n<U+200B>中，从2反选左原端3，右收原2、当前3；零宽前缀本身不占列，不得作为该格的实体。Z/iterator 用现有 findWrapPosByWidth 的完整列数取 start，findPosByWidth(local_col+1, include_start_before=true) 取同一单元排他 end，统一宽度模式且不解码第二套文本；保护 wcwidth 零宽连接和尾簇。viewport 例 abc/a/中文/b/c 从(0,1) 滚到 y1，基线列序列 [1,1]，当前 [0,0]，正确 [0,1]。makeCursorVisible 在吸附时保存未吸附视觉目标供下一次视觉移动读取，考虑目标虚行 source_col_offset。以组合行为区别原始缺陷。
8. Run 原有有历史、非浏览、首行非首列 Up 只到行首，按既有迁移义务补到实际 footer 用例，基线已过部分仅迁移不新增契约。T 测试恢复原注释邻接。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 方向/边界、编辑与只读 | 既有 | primary-contract | 是 | 100% | 沿用 |
| 未命中、禁用、菜单 | 既有 | pass-through | 否 | 0 | 保留 |
| 测试挂载 | 拟 | diagnostic | 否 | 0 | 不进产品 |
| 事后 JS 校正、catch 成功、重复 patch | 不引入 | forbidden fallback | 否 | 0 | 拒绝 |

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| length/stringWidth | 推断末尾 | 原生 EOL/EOF | T/R 历史和草稿 |
| 反选 +1/-1 | 包含端 | 全单元与真正选区末端 | Z 编辑分支、TS 右收 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| I1 | 历史命令 | T/R 四文件含 provider | S4/5 + L1/2 |
| I2 | 方向键、viewport | Z iterator/edit/view | S1/2 |
| I3 | 点击、反选与输入 | Z views、Renderable | S2/3 |
| I4 | 本地构建 | 原有 C build + 临时映射 | §18 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 原生列吸附与期望列 | I2/I3 | L1 | min 缺单元信息，JS 重置目标 |
| 编辑端点 | I3 | 反选实测 | 单格加减不代表完整字符；保持包含锚点 |
| 原生 EOL/EOF 与方向恢复 | I1 | L1/L2 | 历史纯函数没有原生布局 |

补充 §4/6/8/9/13/14 双向映射：§10.6 I2 虚拟跳转→extmarks.ts→extmarks.test.ts（标记特殊落点由包装器产生，原生看不到标记）；§10.7 I3 零宽+反选→iterator→Textarea.selection，I2 滚动→editor-view→editor-view_test（真实原生单元与视觉目标分别由两者持有）；§10.8 I1 →footer.view.test.tsx。均为原主链支持域，不增加成功路径。

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| Z/text-buffer-iterators.zig、edit-buffer.zig、editor-view.zig | 改 | 列吸附、逻辑/视觉/滚动/折行末 | 75/25 |
| Z/text-buffer-view.zig、C/src/renderables/EditBufferRenderable.ts | 改 | 编辑坐标与收起 | 15/6 |
| Z/tests/{edit-buffer,editor-view}_test.zig、C/src/renderables/__tests__/Textarea.selection.test.ts | 改 | 原生、真实选区 | 95/0 |
| T/src/component/prompt/index.tsx | 改 | 首尾按键 | 14/8 |
| T/src/prompt/history.tsx | 改 | 越界时不返回空草稿 | 3/9 |
| R/{footer.prompt.tsx,prompt.shared.ts} | 改 | 历史恢复 | 20/36 |
| T/test/cli/cmd/tui/prompt-submit-transport.test.tsx、O/test/cli/run/{footer.view.test.tsx,prompt.shared.test.ts} | 改 | 按钮、迁移既有历史调用和断言 | 75/20 |

| C/src/lib/extmarks.ts、extmarks.test.ts | 改 | 原生左移替代手减一及真实回归 | 34/7 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| S1 | EditBuffer 跨 abc/中文/abc | col=1 | 逻辑吸附 | 恢复期望列 |
| S2 | EditorView 跨行、折行尾、滚动、Shift | 落在字内 | 视觉及滚动对齐 | 合法列和输入 |
| S3 | Textarea 鼠标点击/拖、Shift+Left 后 Right 输入 xy | 非法端点 | 编辑端点与收起 | 真实选区和文本 |
| S4 | withPrompt 中文重复 Down | 退行 | 真边界 | L1 |
| S5 | renderFooter 多行和历史草稿 | 换行漏计 | 原生判断与按方向恢复 | 保留原单行宽字边界测试 |

补充切片：各自重现 §10.6–8，原生/真实组件先红再绿，补齐迁移；沿用基线中宽字不合法端点及跨行序列的行为期望。

## 17. Comments

仅必要时中文解释期望列及编辑/只读端点差异。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| bun run test:native -Dtest-filter=cursor；bun run test:native | C | 聚焦、原生回归 |
| bun run build | thirdparty/opentui | TS 测试前构建全仓 |
| bun test ./src/renderables/__tests__/Textarea.selection.test.ts ./src/renderables/__tests__/Textarea.visual-lines.test.ts ./src/renderables/__tests__/Textarea.editing.test.ts ./src/renderables/__tests__/Textarea.keybinding.test.ts | C | 原生与 JS |
| bun test --timeout 30000 ./test/cli/cmd/tui/prompt-submit-transport.test.tsx ./test/prompt/offset-width.test.ts ./test/prompt/display.test.ts | T | 主入口 |
| bun test --timeout 30000 ./test/cli/run/footer.view.test.tsx ./test/cli/run/prompt.shared.test.ts | O | Run |
| bun typecheck | 分别 C、T、O | 类型 |
| git diff --check；git status --short | 两仓 | 范围 |

按 -t 聚焦，Windows 可分文件。C 加 bun test ./src/lib/extmarks.test.ts；C 类型按 §1 特批：bun typecheck 全量保留结果，使用 §23 TypeScript 同配置内存对照（git show b0cf2535 的全部 4 份变动 TS 逐项替换，核实命中），要求逐项相同、无新增。主仓测试加 --preload D:/Temp/opencode/oc-cursor-local.ts，按 §23 真实 dist 导出注册与类身份验证，测后清理。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| 新增/修改/删除 | 1/17/0 | 计划新增，见§15 |
| 生产/测试 | 约180/215 | 行为切片 |
| 生成 | 0 tracked | 本地构建 ignored |

## 20. Real Risks and Open Decisions

关注只读选区、交错宽窄列、历史恢复。当前发行安装仍是 .13，本地接入限定测试进程。
### Open Decisions Requiring the User
无。
### Follow-up
|Concern|Evidence|Baseline behavior|Raised in round|
|---|---|---|---|
|正式交付、版本/依赖同步|合同、gitlink|.13 发布包|初始|
|直接程序化设非法格与补全坐标|setCursor、slash|非导航入口|初始|
| Core 存量类型错误 | 全量对比 | 17114 条（Yoga 等） | 实施审计首轮复议，用户特批零新增 |

### Rejected Speculation
实测错序，无需改解码、IME。

## 21. Audit Contract

The independent auditor must:

- Read this exact file and the original requirement.
- Reconstruct behavior from repository evidence.
- Treat builder summaries as untrusted.
- Audit the complete original scope on every round, applying the policy's
  Re-audit Rounds rule from the second round onward.
- Plan audit: return `BLOCK` if the plan omits any design or work detail required
  to get from the pre-R1 baseline to the target, or provides only a partial summary.
- Implementation audit: review the full task diff against the same baseline.
  If any previously implemented detail goes beyond the approved plan, return
  `BLOCK` and require its removal.
- Require evidence for every blocking finding.
- Check both under-design and over-design.
- Check root-cause repair, fallback, ownership, tests, and code quality.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | 8–18 | B01 真历史越界、B02 Home 清选区、B03 保留已有锚点约定、B04 根构建，N01 区分替换入口 | I1 加 provider；I3 按完整单元包含锚点 |
| R3 | 1、4–20、24 | 实施首轮及复议：B01 虚拟跳转，B02 零宽，B03 视觉目标，B04 恢复原覆盖，B05 用户特批全量差分，N01/02 记录修正 | extmarks 两文件，沿用 I1–4 |
| R4 | 10,22 | B05 新任务携带用户更新，B06/07 连续虚拟块与零宽前移 | I2 接入原生 Left，文件同前 |
| R5 | 10、22 | B08 保留原有字内左移语义 | 先定位当前单元，文件不变 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B01–B04 | 详见原文 | BLOCK | ses_d6fa60f3effegnK9GIepCw3tG3 |

````text
## Blocking findings

### B-01 无下一条历史时，Down 仍可能清空当前输入

- Violated invariant: I1，连续按 ↓ 到达末尾后停住，保留当前输入。
- Evidence class: reachable
- Producer and execution path: 历史已有一条 `"abc"`，用户重新输入 `"abc"`，处于非浏览状态 `index=0`。在 EOF 按 ↓，`history.move(1, input.plainText)` 通过文本相等检查；`next > 0` 只退出 `produce` 回调，随后仍返回空输入对象，命令执行 `setText("")`。
- Source evidence: `packages/tui/src/prompt/history.tsx:63-83`、`packages/tui/src/component/prompt/index.tsx:1047-1062`。
- Canonical-plan evidence: §7 I1、§8 L1 第 199 行、§10.4、§15、§16 S4。
- Responsibility owner: `PromptHistoryProvider.move`，由该接口判断是否存在有效的历史移动。
- Concrete behavioral consequence: 用户在末尾按 ↓ 会丢失当前草稿。L1 固定使用 `history.move:()=>undefined`，覆盖不到该路径。
- Pre-R1 baseline behavior on the same path: ASCII 同文草稿已存在此问题；中文同文草稿还会先发生错误偏移。该行为直接违反用户要求的末尾停住，R1 修复 EOF 判定后仍会发生。
- Round basis (later rounds): 首轮全范围审计。
- Minimal correction direction: 在历史移动的实际 owner 拒绝越界移动，保留从 `-1` 返回 `0` 的正常行为，使用真实历史状态验证同文草稿在 EOF 连续按 ↓ 保持不变。

### B-02 消费首行 Up 后，原选区可能残留并导致下一次输入删字

- Violated invariant: I1、I3，普通方向键移动后应正确收起选区，后续输入保留未选中的文本。
- Evidence class: reachable
- Producer and execution path: 在首行 `"中文"` 开头按 Shift+Right 选中 `"中"`，再按普通 Up。R1 规定置 `cursorOffset=0` 并消费命令，跳过默认 `moveCursorUp()` 的选区清理。随后输入 `x`，`insertText()` 检测到残留选区并删除原文。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1014-1018`、`packages/opencode/src/cli/cmd/run/footer.prompt.tsx:765-782`、`thirdparty/opentui/packages/core/src/renderables/EditBufferRenderable.ts:222-225,647-653,731-737,817-823,1128-1135`、`thirdparty/opentui/packages/keymap/src/services/command-executor.ts:115-127`。
- Canonical-plan evidence: §10.4 第 243 行，§16 S4/S5。
- Responsibility owner: 两个历史命令的边界移动分支及现有 `EditBufferRenderable` 非选择移动接口。
- Concrete behavioral consequence: 用户预期在开头插入得到 `"x中文"`，实际可能替换选中的 `"中"` 得到 `"x文"`。
- Pre-R1 baseline behavior on the same path: 置零后返回 `false`，默认 Up 继续执行，调用 `updateSelectionForMovement(false, ...)` 清理选区。R1 改为消费命令会引入回归。
- Round basis (later rounds): 首轮全范围审计。
- Minimal correction direction: 首行消费 Up 时复用现有 `gotoBufferHome()` 的非选择移动语义，与末尾 `gotoBufferEnd()` 对称，并在联测中验证后续输入；基线已通过的场景仅作兼容验证。

### B-03 编辑反选改为半开区间与多份现有精确行为断言冲突

- Violated invariant: I3、I4，以及既有测试不得削弱、实际改动必须纳入批准范围的合同。
- Evidence class: contracted
- Producer and execution path: Shift+Home、Ctrl+Shift+A、Meta+Shift+A 从行中向前选择，经 `updateLocalSelectionFocusOnly` 使用当前的反向 `+1` 规则；R1 将统一取消编辑分支的 `+1`。
- Source evidence: `thirdparty/opentui/packages/core/src/zig/text-buffer-view.zig:651-681`、`thirdparty/opentui/packages/core/src/zig/lib.zig:2267-2274`、`thirdparty/opentui/packages/core/src/renderables/__tests__/Textarea.selection.test.ts:602-618`、`Textarea.editing.test.ts:1398-1423`、`Textarea.keybinding.test.ts:2964-2978,2996-3031,3193-3208,3229-3245,3248-3270`（后三个测试文件位于同一目录）。
- Canonical-plan evidence: §10.2、§12、§15 第 284 行、§16 S3、§18 第 308 行。
- Responsibility owner: 编辑选区契约及直接验证该契约的 OpenTUI 测试。
- Concrete behavioral consequence: 例如 `"Hello World"` 偏移 6 反选至开头，现有断言要求 `"Hello W"`，半开区间得到 `"Hello "`；跨行反选和折行反选也有同类冲突。R1 规定的回归命令会遇到精确断言失败，且 `Textarea.editing.test.ts`、`Textarea.keybinding.test.ts` 未纳入文件改动计划，后者也未纳入验证命令。
- Pre-R1 baseline behavior on the same path: 现有反选将锚点后的字符包含在选区内，上述断言明确记录了这一行为。
- Round basis (later rounds): 首轮全范围审计。
- Minimal correction direction: 明确编辑端点契约变化及其必要性，将所有直接冲突的既有断言纳入计划，按真实半开选区精确迁移并执行对应回归，保留只读选区契约。

### B-04 OpenTUI 构建工作目录违反子仓库明确要求

- Violated invariant: I4，按仓库要求完成本地原生编译、构建和联测。
- Evidence class: contracted
- Producer and execution path: 修改 Zig 后，R1 仅计划在 `thirdparty/opentui/packages/core` 执行 `bun run build`，然后运行 TypeScript 测试。
- Source evidence: `thirdparty/opentui/AGENTS.md:44-54`、`thirdparty/opentui/package.json:9`、`thirdparty/opentui/packages/core/package.json:15-20`。
- Canonical-plan evidence: §3、§10.3、§18 第 307-314 行。
- Responsibility owner: OpenTUI 构建及验证流程。
- Concrete behavioral consequence: 包级脚本只构建 Core，遗漏子仓根脚本要求的其他包构建，无法通过适用的仓库验证门禁。
- Pre-R1 baseline behavior on the same path: 子仓根脚本已提供完整构建，原生测试则明确从 Core 包目录执行。
- Round basis (later rounds): 首轮全范围审计。
- Minimal correction direction: 将 OpenTUI 根目录的 `bun run build` 纳入 TypeScript 测试前的必经验证，原生测试仍在 Core 包目录运行。

## Non-blocking findings

- **N-01**：`packages/opencode/src/cli/cmd/run/footer.prompt.tsx:625-638,1302-1303` 的 `replaceDraft` 与 `replacePrompt: restore` 是两个不同入口。当前 `footer.view.tsx:700,744` 直接调用的是后者。§8 和 §10 的“替换草稿”应明确区分两者，优先保持实际调用链精简，避免将 `renderFooter` 的历史恢复结果误记为已覆盖独立 `replaceDraft`。

## Follow-up

保留 §20 已列出的正式发行版本与依赖同步、直接程序化设置非法格和补全坐标。当前审计未将这些项目扩大为本次实施要求。

## Rejected speculation

- 无需为输入错序额外引入 IME、编码转换或字符串解码修复。`thirdparty/opentui/packages/core/src/zig/edit-buffer.zig:261-279,315,351-359` 已能解释非法显示列与后续插入位置之间的偏差。
- 无需将编辑器半开区间规则扩展到所有只读文本视图，也无需新增 JS 宽度算法或 FFI 接口。

## Requirement and traceability coverage

| 要求 | 审计结果 |
|---|---|
| I1 末尾停住及历史恢复 | 原生 EOL 与视觉行判断方向正确；B-01、B-02 尚未覆盖。 |
| I2 双格字符及期望列 | 原生逻辑移动、视觉移动、折行末端、滚动具备对应 owner 和测试切片。 |
| I3 点击、拖选、反选及输入 | 原生坐标转换与 TS 收起路径可达；B-02、B-03 阻止放行。 |
| I4 先子仓构建再主仓联测 | 临时本地模块映射符合隔离要求；B-04 未满足构建规定。 |
| 固定基线及提交边界 | 子仓 gitlink 与计划记录的 `b0cf25352ca75b964eca476af3554e6aa8dd8b20` 一致。终态 `verified-implementation` 不允许提交。 |

本轮依据源码、既有测试、仓库指令及只读 Git 检查作出判断，未独立执行构建或测试。

## Primary-path and fallback verdict

原生列定位、编辑选区端点和主仓历史导航的责任划分总体合理。未发现拟新增的备用成功路径，诊断分支未超预算。真实历史越界与非选择移动的选区清理仍需在各自既有 owner 上闭合。

## Release verdict

**BLOCK — R1，方案审计第 1 轮，全范围。**

阻塞项：B-01、B-02、B-03、B-04。保留 `Approved revision: none`、`Implementation allowed: no`，修订同一 canonical plan 后进行全范围重审。
````


| 2 | R2 | yes | 无 | 详见原文 | APPROVE | ses_d6fa60f3effegnK9GIepCw3tG3 |

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

- **N-02（记录修正）**：`docs/plans/opentui-prompt-cursor.md:188` 的“偏移2反选误含文”沿用了 R1 的描述。R2 §10.2 已明确保留反选包含完整锚点单元的契约；该案例的缺陷应记录为选区末端落在双格字符中间。S3 按 R2 契约验证完整端点及收起后的输入结果。
- **N-01（已处理）**：R2 §10.4 已区分实际使用的 `replacePrompt: restore` 和独立的 `replaceDraft`，后者维持基线。§8 对第 635 行的引用仅作为现状记录。

## Follow-up

保留 §20 的两项：

1. OpenTUI 正式发布、版本及依赖同步；本次限定本地构建和测试进程接入。
2. 直接程序化设置非法格与补全坐标；本次限定方向导航、编辑选区和历史恢复路径。

## Rejected speculation

- 不要求额外修改 IME、UTF-8 解码、只读文本选择或新增 JS 宽度算法。
- 不要求为历史越界增加下游补偿、备用数据源或额外配置。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| B-01 历史越界 | 已解决。R2 §10.5 将越界拒绝放回 `packages/tui/src/prompt/history.tsx:69-83`，真实历史夹具覆盖同文草稿，保留合法的 `-1 → 0`。 |
| B-02 首行 Up 残留选区 | 已解决。R2 §10.4 复用 `EditBufferRenderable.ts:817-833,1128-1135` 的非选择移动及清理路径，基线已通过的场景仅作兼容实验。 |
| B-03 反选契约 | 已解决。R2 §10.2 保留现有 `Textarea.selection.test.ts:602-618`、`Textarea.editing.test.ts:1398-1423`、`Textarea.keybinding.test.ts:2964-2978,3193-3208,3248-3270` 所要求的包含锚点语义，将单格推算改为完整单元，并按实际选区端点收起。 |
| B-04 构建目录 | 已解决。R2 §18 明确从 `thirdparty/opentui` 完整构建，从 Core 包执行原生及 TypeScript 测试，符合 `thirdparty/opentui/AGENTS.md:44-54`。 |
| I1 末尾与历史恢复 | 两个输入入口及 Run 状态机均有对应修改、行为测试和原始反馈路径。 |
| I2 双格字符及期望列 | 原生逻辑移动、视觉移动、折行末端和滚动均归属现有定位路径，S1/S2 覆盖。 |
| I3 点击、反选、收起和输入 | 原生坐标转换、选区端点以及 TS 收起行为均有明确归属，S2/S3 覆盖。 |
| I4 编译及本地联测 | 完整构建、临时模块映射、本地 DLL 来源确认、包内测试及类型检查均已列入验证步骤。 |

R2 新增历史 provider 修改对应真实的草稿丢失路径；完整锚点单元处理直接维护现有反选契约。两项均有必要，撤回会重新暴露已确认的问题。

固定基线与本轮只读 Git 检查一致。终态为 `verified-implementation`，不包含提交授权。本轮为方案审计，实际构建、红绿测试及联测结果留待实施阶段独立核验。

## Primary-path and fallback verdict

通过。原生层负责显示单元定位及合法选区，编辑组件负责按方向收起，主仓负责历史边界和有效移动。R2 复用现有接口，未引入竞争算法、备用成功路径或新的生产诊断分支。原有 UTF-16 末尾推算、历史宽度猜测及编辑反选单格加减均有明确替换范围。

## Release verdict

**APPROVE — R2，方案审计第 2 轮，全范围。**

批准仅适用于 `docs/plans/opentui-prompt-cursor.md` 的 R2。可原样记录本轮 verdict，并设置：

```text
Status: approved
Revision: R2
Approved revision: R2
Implementation allowed: yes
```
````


| 3 | R3 | yes | B05–07 | 详见原文 | BLOCK | ses_d6fa60f3effegnK9GIepCw3tG3 |

````text
## Blocking findings

### B-05 Core 类型检查放行条件的变更缺少本审计任务可独立核验的授权来源

- Violated invariant: I4、原始验证合同及 policy 的必需检查放行条件。
- Evidence class: contracted
- Producer and execution path: R3 §1 新增授权引文，§18 据此将 Core 类型检查的验收条件改为完整诊断集合与基线一致。当前审计任务初始交接中的原始需求未包含该例外。
- Source evidence: `.opencode/policy/first-principles-engineering.md:26-39,426-440,569-578,610-621`；`thirdparty/opentui/packages/core/package.json:30`。
- Canonical-plan evidence: §1 第 88、139 行，§18 第 326、329 行，§23 第 571 行，§24 第 759-778 行。
- Responsibility owner: 验证合同及独立审计交接。
- Concrete behavioral consequence: 仅凭后续交接和计划中的转述，当前审计任务无法独立确认原始用户是否授权改变必需检查的放行条件。直接批准将允许原有红色检查按新标准放行。
- Pre-R1 baseline behavior on the same path: 已记录的基线与 R2 工作树各有 17,114 条诊断，存量错误本身仍归入 Follow-up。
- Round basis (later rounds): unresolved prior；R3 新增验证条件变更。
- Minimal correction direction: 按原始合同的需求更新规则，以包含该授权原文及来源的完整需求新建独立审计任务，延续已有轮次；无需修改无关 Yoga、FFI 或类型配置。

### B-06 虚拟标记左移改用原生移动后，可能落入紧邻的前一个虚拟标记

- Violated invariant: I2、I3，以及现有虚拟标记导航应跳过标记内容的行为。
- Evidence class: reachable
- Producer and execution path: 输入 `x` 后粘贴一段长文本，删除自动追加的空格，再粘贴第二段长文本，即可形成两个相邻的虚拟标记。以等价坐标 `x[A][B]`、标记 `[1,4)` 和 `[4,7)` 为例，从偏移 7 按 Left。R3 §10.6 规定直接调用保存的原生定位和原生左移，先到 4，再到 3，进入第一个标记内部。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:755-797,799-873,1384-1397,1441-1447`；`thirdparty/opentui/packages/core/src/lib/extmarks.ts:96-124,219-251,276-300,520-527,541-562,656-687`；`thirdparty/opentui/packages/core/src/lib/extmarks.test.ts:233-293,1125-1140`。
- Canonical-plan evidence: §10.6 第 248 行、§14 第 285 行、§15 第 299 行、§16 第 311 行。
- Responsibility owner: `ExtmarksController.wrapCursorMovement` 的虚拟标记边界决策。
- Concrete behavioral consequence: 普通 Left 可以进入当前输入框中原本会被跳过的虚拟标记，继续输入可能破坏占位符文本及其关联内容。
- Pre-R1 baseline behavior on the same path: 基线 Left 分支调用包装后的 `editBuffer.setCursorByOffset(3)`，该入口识别前一个标记并定位到 0；R3 明确绕开该入口后丢失此行为。
- Round basis (later rounds): introduced by delta；strict class，既有行为回归。
- Minimal correction direction: 保留原有 Left 路径对相邻虚拟标记的边界处理，仅替换不安全的单格距离计算；可用中文前缀与相邻标记组合验证基线缺陷和兼容行为。

### B-07 原生左移不能保证越过虚拟标记前的零宽单元

- Violated invariant: I2，方向键跳过虚拟标记后应到达前一个合法显示位置。
- Evidence class: reachable
- Producer and execution path: 在 Unicode 宽度模式输入 `a\u200B`，再粘贴生成虚拟标记。标记起点为显示偏移 1。R3 先定位到 1，再调用原生 Left；`getPrevGraphemeWidth` 经 `getPrevGraphemeStartUnicode` 取得紧邻的 U+200B，`getWidthAtUnicode` 返回 0，`moveLeft` 只减去 0。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1384-1397,1418-1450`；`thirdparty/opentui/packages/core/src/zig/edit-buffer.zig:460-475`、`src/zig/text-buffer-iterators.zig:276-341`、`src/zig/utf8.zig:647,1309-1319,1394-1431,1495-1540`、`src/lib/extmarks.ts:111-123,520-527`。
- Canonical-plan evidence: §10.6-7 第 248-249 行、§16 第 311 行。
- Responsibility owner: 原生前一显示单元定位及其虚拟标记调用路径。
- Concrete behavioral consequence: Left 跳转后停在标记起点，继续 Left 仍可能无法前进。R3 对 `cursorUnitAt` 的正向终点修复不会改变原生 `getPrevGraphemeWidth` 的这一结果。
- Pre-R1 baseline behavior on the same path: 在 `a\u200B` 前缀下，基线 `start - 1` 到达偏移 0；R3 的直接原生左移可能停在偏移 1。若改用 `中\u200B` 前缀，基线落在半格，R3 仍无法到达前一个完整显示单元。
- Round basis (later rounds): introduced by delta；strict class，既有行为回归。
- Minimal correction direction: 由原生显示单元定位提供前一占格单元的合法边界，验证包含零宽后缀的宽字符与虚拟标记组合，避免将一次原生 Left 直接视为必然前进一个显示单元。

## Non-blocking findings

- **N-01**：R3 §10.8 已纳入 TUI 既有测试注释邻接关系的修正。
- **N-02**：R3 §18 已改为引用 §23 的真实 dist 导出绑定及类身份验证方式。
- R3 的完整类型诊断差分方法具有明确的比较范围。B-05 仅涉及放行授权来源，未要求扩大 Core 类型修复范围。

## Follow-up

保留 §20 的三项：

1. OpenTUI 正式发布、版本及依赖同步。
2. 独立的程序化非法光标设位及补全坐标问题。
3. OpenTUI Core 原有 Yoga、FFI 等类型诊断。存量错误不纳入光标修复，不修改无关配置或测试。

## Rejected speculation

- 不要求添加 JS 字符宽度算法、IME 特殊路径、备用解码器或新的 FFI 接口。
- 不要求改变只读文本选区、任意程序化 setter 或独立 `replaceDraft` 的既有契约。
- B-06、B-07 均由本轮新增的虚拟标记跳转方案引出，有实际输入生产路径及可比较的基线行为。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| I1 末尾停住与历史恢复 | 原有真实历史越界修复、原生 EOF 判定及方向恢复仍然适用。R3 §10.8 补充了有历史、未浏览、非首端 Up 的迁移条件，覆盖此前实现审计 B-04。 |
| I2 双格字符及期望列 | 原生垂直移动、视觉折行及滚动目标的 owner 对应正确。§10.7 补充的滚动后连续移动序列能够区分基线及 R2 缺陷。虚拟标记跳转仍受 B-06、B-07 阻塞。 |
| I3 编辑选区与收起 | §10.7 使用完整显示列和排他终点处理零宽前缀，符合反选包含完整锚点的既有契约；此前实现审计 B-02 的修正方向已纳入。 |
| I4 构建与本地联测 | 保留子仓根构建、包内原生及 TS 测试、真实 dist 接入、DLL 来源和主仓联测。Core 类型放行条件受 B-05 阻塞。 |
| 固定基线与范围 | R3 保留 R1 前固定基线、已有实现及审计记录。新增 extmarks 修复有真实生产调用依据，不能整体撤回；应收窄其跳转策略，保留原有虚拟标记行为。 |

本轮依据仓库源码、测试、固定基线 Git 对照及完整 R3 计划进行审计。未独立执行构建及测试。核验用户授权来源时，跨会话日志和存储搜索因超出仓库审计范围被拒绝，未继续访问。

## Primary-path and fallback verdict

原生列定位、编辑选区、历史导航的责任划分继续成立。虚拟标记是原生移动之后独立产生非法落点的真实 owner，纳入修复有必要。

R3 §10.6 将原生左移直接作为虚拟标记之前的最终合法落点，遗漏了相邻标记及前一零宽单元的实际行为。该路径需要修正。未发现新增备用成功算法或生产诊断分支。

## Release verdict

**BLOCK — R3，方案审计第 3 轮，全范围。**

- Blocking：B-05（验证授权来源）、B-06（相邻虚拟标记）、B-07（零宽后缀）。
- Non-blocking：N-01、N-02 已纳入修订。
- Follow-up：保留原有三项。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，并按原始合同处理更新后的需求交接及全范围重审。
````


| 4 | R4 | yes | B08 | 详见原文 | BLOCK | ses_d6f813650ffe5kql9aBCZTh7nU |

````text
## Blocking findings

### B-08 R4 的原生左移算法与现有双格字符回归测试冲突

- **Violated invariant:** I2、I4，以及既有行为测试不得削弱、原生回归必须通过的合同。
- **Evidence class:** contracted
- **Producer and execution path:** 现有原生测试在 `.wcwidth` 模式下设置文本 `"(emoji 🌟 and CJK 世界)"`，手动将光标设到第 8 列，即占据第 7、8 两格的星形字符内部，然后调用 `eb.moveLeft()`。R4 §10.6a 规定行内左移统一使用 `snapColumn(row, col-1)`，此处会得到 `snapColumn(0, 7) = 7`。
- **Source evidence:** `thirdparty/opentui/packages/core/src/zig/tests/editor-view_test.zig:1970-2011`（固定基线对应 `1939-1980`）；`src/zig/edit-buffer.zig:213-229,460-478,502-505`；`src/zig/text-buffer-iterators.zig:236-267,309-341`；`src/zig/utf8.zig:1120-1173`；`src/zig/test.zig:11,53`、`src/zig/build.zig:303-326`。
- **Canonical-plan evidence:** `docs/plans/opentui-prompt-cursor.md` §2 第 143 行、§10.1 第 242 行、§10.6a 第 249 行、§16 第 312 行、§18 第 322 行、§22 第 379 行。
- **Responsibility owner:** OpenTUI 原生 `EditBuffer.moveLeft` 与前一显示单元定位逻辑。
- **Concrete behavioral consequence:** 现有精确断言要求左移后 `cursor.col === 6`，R4 算法得到 7。该用例已注册到原生测试入口，按计划实施将导致必需的原生回归失败，并改变既有非正常起点的左移语义。
- **Pre-R1 baseline behavior on the same path:** 已通过只读 Git 对照确认，`b0cf25352ca75b964eca476af3554e6aa8dd8b20` 中已有该断言。基线 `getPrevGraphemeWidth` 在此处返回格内偏移 1 加前一个字符宽度 1，原生移动结果为 `8 - 2 = 6`。
- **Round basis (later rounds):** introduced by delta；R4 为解决 B-07 新增全局原生 Left 行内移动算法，引入既有行为回归。
- **Minimal correction direction:** 在原生前一显示单元定位路径保留既有字内起点的移动语义，同时解决紧邻零宽单元导致的零步左移；保留现有精确断言，验证普通、双格及零宽场景。

## Non-blocking findings

- **B-05（已解决）**：本次初始交接已包含 Core 全量类型检查零新增验收的用户原答及来源，与 R4 §1、§18 一致。此前的授权来源问题已闭合。
- **B-06（已解决）**：R4 §10.6a 按严格递减的标记起点处理连续虚拟块，覆盖此前相邻标记回归。
- **B-07（原问题已纳入）**：R4 已将零宽后缀导致的左移停滞纳入原生定位及虚拟标记验证。当前解决方式引出的独立回归归入 B-08。
- **N-01、N-02**：既有测试注释邻接关系及真实 dist 挂载方式均已纳入当前修订。

## Follow-up

保留 §20 的三项：

1. OpenTUI 正式发布、版本及依赖同步。
2. 独立的程序化非法光标设位与补全坐标问题。
3. OpenTUI Core 存量 Yoga、FFI 等类型诊断，按用户授权执行全量基线差分验收，不扩大本次类型修复范围。

B-08 涉及 R4 主动改变现有原生左移行为及必需测试，不能归入第二项。

## Rejected speculation

- 不要求修改任意程序化 `setCursor` 的定位契约。B-08 仅要求保留现有左移行为和已存在的测试保护。
- 不要求引入 JS 字符宽度算法、新 FFI、备用路径、IME 特殊处理或新的配置。
- 不要求修改只读文本选择、独立 `replaceDraft` 或无关依赖与类型配置。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| I1 末尾停住及历史恢复 | 两个历史命令、真实历史 provider、Run 状态机及草稿恢复均有对应 owner 和行为验证。§10.8 保留此前要求迁移的非首端 Up 条件。 |
| I2 双格字符与期望列 | 逻辑、视觉、滚动及折行定位有明确修复路径。连续虚拟块和零宽后缀已有对应设计，但 R4 新增原生左移算法受 B-08 阻塞。 |
| I3 编辑选区及收起 | 编辑坐标吸附、完整锚点、方向收起和零宽前缀的责任划分合理；既有反向选择文本契约保留。 |
| I4 构建和本地联测 | 子仓根构建、包内检查、真实 dist 接入和 Core 类型差分均已列明。B-08 会使原生必需回归无法按当前方案通过。 |
| 固定基线与修改范围 | 根仓 `f4adeafedc74f00fe2a7d3376ea415f6794cf3b5`、子仓 `b0cf25352ca75b964eca476af3554e6aa8dd8b20` 及 gitlink 已核对。R4 保留此前实施范围与审计记录。 |
| Revision Delta | 连续虚拟块处理有真实生产依据；零宽前移也有必要，但直接替换全部行内 Left 语义会破坏现有契约，应修正该选择。 |

本轮进行了全范围方案审计，核对源码、测试、仓库指令、固定基线及当前已有修改。B-08 根据现有精确断言和拟实施算法直接推导，未执行尚未实施的 R4 构建或测试。

## Primary-path and fallback verdict

原生显示单元定位、编辑选区、虚拟标记导航和主仓历史状态的责任划分总体成立。未发现新增备用成功路径或生产诊断分支。

R4 复用原生定位解决零宽前移的方向可保留，但必须同时满足已有左移契约。修正应留在原生移动 owner，无需向主仓或虚拟标记包装器增加补偿分支。

## Release verdict

**BLOCK — R4，方案审计第 4 轮，全范围。**

- Blocking：B-08。
- 此前阻塞项：B-05、B-06 已解决；B-07 的修复方向已纳入，新增回归由 B-08 单独记录。
- Follow-up：保留原有三项。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，记录 Revision Delta 后进行全范围重审。
````


| 5 | R5 | yes | 无 | 详见原文 | APPROVE | ses_d6f813650ffe5kql9aBCZTh7nU |

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-08（已解决）**：R5 §10.6a 先确定当前显示单元的起点，再定位前一个占格单元。现有星形字符第二格用例的移动结果为 `8 → 7 → 6`，符合 `thirdparty/opentui/packages/core/src/zig/tests/editor-view_test.zig:1970-2011` 的原始精确断言，同时保留零宽后缀的前移能力。
- **B-05、B-06、B-07（已解决）**：用户授权的 Core 类型诊断差分验收、连续虚拟标记处理、零宽单元前移均已纳入当前方案。
- **N-01、N-02**：既有测试注释邻接关系及实际有效的本地 dist 挂载方式均已纳入修订。

## Follow-up

保留 §20 的三项：

1. OpenTUI 正式发布、版本及依赖同步。
2. 独立的程序化非法光标设位及补全坐标问题。
3. OpenTUI Core 存量 Yoga、FFI 等类型诊断。按用户明确授权执行全量检查及固定基线逐条差分，要求零新增诊断。

## Rejected speculation

- 无需新增 JS 字符宽度算法、FFI 接口、IME 特殊处理或备用解码路径。
- 无需扩大程序化 `setCursor`、只读文本选区及独立 `replaceDraft` 的修改范围。
- 无需修改无关类型配置、Yoga 测试或依赖版本。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| I1 连续 Down、历史恢复及草稿保护 | 两个历史命令、历史 provider 与 Run 状态机的责任明确。真实 EOF 判断、越界拒绝、按方向恢复及非首端 Up 均有对应行为验证。 |
| I2 双格字符及期望列 | 原生显示单元定位覆盖逻辑移动、视觉移动、折行末端、滚动及左移。虚拟标记包装器负责自身产生的特殊落点，连续标记与零宽前缀已有对应验证。 |
| I3 编辑选区及收起 | 编辑端点吸附、完整锚点、方向收起与后续输入均有对应修改和行为测试，保留既有反选文本契约。 |
| I4 本地构建与联测 | 子仓根构建、Core 原生及组件回归、真实 dist 挂载、DLL 来源、主仓两包联测及类型检查的步骤完整。 |
| 固定基线与变更范围 | 根仓 `f4adeafedc74f00fe2a7d3376ea415f6794cf3b5`、子仓 `b0cf25352ca75b964eca476af3554e6aa8dd8b20` 及 gitlink 已核对。当前方案保留此前仍适用的实施范围及验证要求。 |
| Revision Delta | R5 相对 R4 的实质性修改位于 §10.6a。新增当前显示单元起点定位有既有精确断言作为依据，复用原生定位能力，未扩大文件范围或引入额外状态。 |

本轮重新核对完整 canonical plan、仓库规则、源码、既有测试、固定基线和当前工作树相关修改。R5 尚待实施的行为依据原生定位算法及现有契约进行方案审计，实际红绿测试、构建和联测结果留待实施阶段核验。

## Primary-path and fallback verdict

通过。原生层负责显示单元边界，编辑组件负责选区收起，虚拟标记控制器负责特殊导航，主仓负责历史状态和边界判断。

R5 保留单一权威定位路径，复用既有字符宽度与折行能力。原有 UTF-16 末尾推算、历史宽度猜测、编辑反选单格加减以及虚拟标记单格落点均有明确替换范围。未发现新增备用成功路径、竞争实现或超预算生产诊断分支。

## Release verdict

**APPROVE — R5，方案审计第 5 轮，全范围。**

批准仅适用于 `docs/plans/opentui-prompt-cursor.md` 当前 R5。可原样记录本轮 verdict，并设置：

```text
Status: approved
Revision: R5
Approved revision: R5
Implementation allowed: yes
```

本次放行仅授权按 R5 实施及验证。最终 `verified` 仍须通过独立实现审计。合同终态 `verified-implementation` 不包含提交授权。
````

## 23. Implementation Evidence



### Actual Files and Diff

子仓 8 文件 +123/-26（格式化后见下），主仓 7 文件 +124/-90；另此计划，原有 gitlink、补丁和无关修改未动。用途见 §15 与 §10.5。

```
1	2	packages/core/src/renderables/EditBufferRenderable.ts
23	0	packages/core/src/renderables/__tests__/Textarea.selection.test.ts
7	2	packages/core/src/zig/edit-buffer.zig
9	7	packages/core/src/zig/editor-view.zig
20	0	packages/core/src/zig/tests/edit-buffer_test.zig
31	0	packages/core/src/zig/tests/editor-view_test.zig
18	13	packages/core/src/zig/text-buffer-iterators.zig
14	2	packages/core/src/zig/text-buffer-view.zig
23	35	packages/opencode/src/cli/cmd/run/footer.prompt.tsx
1	13	packages/opencode/src/cli/cmd/run/prompt.shared.ts
40	0	packages/opencode/test/cli/run/footer.view.test.tsx
10	23	packages/opencode/test/cli/run/prompt.shared.test.ts
12	11	packages/tui/src/component/prompt/index.tsx
3	8	packages/tui/src/prompt/history.tsx
35	0	packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx
```

### Red-Green Test Evidence

- S1 cursor 聚焦 61/62，期望0得1。首版 wrap 定位在 wcwidth 零宽连接处破坏 2 个 emoji 用例，按现有 widthMethod 分工保留 wcwidth 原始定位并处理 Zig 两结果类型不同，62/62。S2 加视觉行用例期望4得5，修复后63/63。
- S3 真实组件加 focus 后，鼠标期望中得中文、反向 end 期望4得3；修后2/2。§8 前述“误含文”更正：反选本就包含文，错在端点3截在文中。
- S4 主仓真组件末尾12得10，同文 abc 得空；修后各自绿。合跑暴露前一用例的 onCleanup stash，显式 reset 草稿后合跑通过。S5 初始 one ↓ 期望3得0，按方向定位后恢复中文、多行和草稿，原纯状态测试中的数值断言移至 footer，单行和宽字的文本/索引保留。
- 对照原始库及原始 history 命令、局部修复后、两端均修复后 L1 依次证实两个独立原因；临时真实键盘兼容检查 Shift+Right 后 Up 输入 x 得 x中文，a/中 Shift+Down 停2。

### Verification Commands and Results

- Windows Bun 1.4.4、Zig 0.15.2。C 先按 §18 运行才发现默认跨盘缓存令 Zig convertPathArg 断言失败；复测按进程设 ZIG_GLOBAL_CACHE_DIR=F:/ML/PythonAIProject/Claude-Code/opencode/thirdparty/opentui/packages/core/src/zig/.zig-cache/global，不动配置。C bun run test:native -Dtest-filter=cursor 63/63；bun run test:native 1677 通过、22 原有跳过。子仓根 bun run build 全仓成功；C bun test ./src/renderables/__tests__/Textarea.selection.test.ts ./src/renderables/__tests__/Textarea.visual-lines.test.ts ./src/renderables/__tests__/Textarea.editing.test.ts ./src/renderables/__tests__/Textarea.keybinding.test.ts 309 通过。Z zig fmt --check text-buffer-iterators.zig editor-view.zig edit-buffer.zig text-buffer-view.zig tests/edit-buffer_test.zig tests/editor-view_test.zig 与两端 git diff --check 通过。
- T bun test --preload D:/Temp/opencode/oc-cursor-local.ts --timeout 30000 ./test/cli/cmd/tui/prompt-submit-transport.test.tsx ./test/prompt/offset-width.test.ts ./test/prompt/display.test.ts：21 通过。O bun test --preload D:/Temp/opencode/oc-cursor-local.ts --timeout 30000 ./test/cli/run/footer.view.test.tsx ./test/cli/run/prompt.shared.test.ts：30 通过、5 原有跳过；O 去掉 --preload 也同样。T、O bun typecheck 都通过。
- C bun typecheck 存量失败（主要 yoga-upstream 缺少 expect 及 FFI 测试类型）。额外在 C 用 bun --no-install --no-env-file -e 加载 TS 并采用相同 tsconfig，在内存用 git show b0cf2535:packages/core/... 覆盖两个变化的 TS 文件，再与工作树逐项比较 diagnostics 文件、位置、code、消息；两份各17114，完全一致，无新增诊断。无屏蔽。
- 临时测试挂载：Bun.plugin 单独的解析试验可找到 dist，但 Solid 预载后类身份实际仍是安装包，第一次 L1 仍红。改用测试进程的模块绑定直接返回真实 dist export，无替代组件或行为 stub。临时脚本如下，供复验（验证后删除）。
```ts
import {mock} from "bun:test"
import * as core from "F:/ML/PythonAIProject/Claude-Code/opencode/thirdparty/opentui/packages/core/dist/index.js"
import * as testing from "F:/ML/PythonAIProject/Claude-Code/opencode/thirdparty/opentui/packages/core/dist/testing.js"
const path=Bun.resolveSync("@opentui/core-win32-x64","F:/ML/PythonAIProject/Claude-Code/opencode/thirdparty/opentui/packages/core/dist")
mock.module("@opentui/core",()=>core)
mock.module("@opentui/core/testing",()=>testing)
console.log("local-core",path)
if((await import("@opentui/core")).TextareaRenderable!==core.TextareaRenderable)throw Error("wrong class")
```

### Original Feedback-Loop Result

T 在 §8 命令加 --preload D:/Temp/opencode/oc-cursor-local.ts。仅接子仓时四种 xy 已正序，12/10、20/16 仍回跳。主仓改后重放 exit 0：
```
local-core F:\ML\PythonAIProject\Claude-Code\opencode\thirdparty\opentui\packages\core\node_modules\@opentui\core-win32-x64\index.bun.js
["你好世界\nx\ny",12,[12,12,12,12,12,12]]
["一二三四五六七八九十",20,[20,20,20,20,20,20]]
["中",2,[2,2,2,2,2,2]]
["中\t文\n",7,[7,7,7,7,7,7]]
["down",0,"a\nxy中"]
["up",0,"xy中\na"]
["select",2,"中xy"]
["mouse",0,"xy中"]
desired 0 1
```
L2 通过 S5 的真实 Run 行为重放，草稿末尾5。

### Actual Secondary and Replacement Path Inventory

与 §11 相同：主链 100%，pass-through 只用于没有历史等既有路径。临时映射仅测试；无产品备用路径。删除 JS 末尾猜测、编辑反选单格 +1/-1 及历史越界伪成功。

### Remaining Unverified Items

仅本地 Windows x64；其他平台和正式发布不在合同内。Core 全包类型存量红，基线同诊断。独立 replaceDraft 未作为真实历史入口。

### R5 完整差异及复验（取代前次数字）

子仓 10 文件 +182/-35，主仓 7 文件 +127/-90，另此文。初轮证据保留。I2 附加两个 extmarks 文件处理实际粘贴占位符后错误的单格回退，I3 在原单元查询按排他宽度取终点，I2 保存滚动吸附的视觉目标。删去 start-1 目标设位，连续块严格向前取最小起点，水平前移落在前一完整单元。没有新增产品路径。
```
19	0	packages/core/src/lib/extmarks.test.ts
17	6	packages/core/src/lib/extmarks.ts
1	2	packages/core/src/renderables/EditBufferRenderable.ts
33	0	packages/core/src/renderables/__tests__/Textarea.selection.test.ts
9	4	packages/core/src/zig/edit-buffer.zig
10	7	packages/core/src/zig/editor-view.zig
34	0	packages/core/src/zig/tests/edit-buffer_test.zig
33	0	packages/core/src/zig/tests/editor-view_test.zig
12	14	packages/core/src/zig/text-buffer-iterators.zig
14	2	packages/core/src/zig/text-buffer-view.zig
23	35	packages/opencode/src/cli/cmd/run/footer.prompt.tsx
1	13	packages/opencode/src/cli/cmd/run/prompt.shared.ts
43	0	packages/opencode/test/cli/run/footer.view.test.tsx
10	23	packages/opencode/test/cli/run/prompt.shared.test.ts
12	11	packages/tui/src/component/prompt/index.tsx
3	8	packages/tui/src/prompt/history.tsx
35	0	packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx
```
- 原始与中间对照：滚动再 Down [1,1]→[0,0]，正确 [0,1]；零宽前缀端点3；相邻中文虚拟标记从最右 Left 1，单标记 Down 4，普通 x 前缀原0。新增红例还发现 a+零宽空格 Left 期望0得1。先子仓，精确验证上述场景后，C bun run test:native -Dtest-filter=cursor 64/64；bun run test:native 1678 通过、22 跳过。子仓根 bun run build 成功。C bun test ./src/renderables/__tests__/Textarea.selection.test.ts ./src/renderables/__tests__/Textarea.visual-lines.test.ts ./src/renderables/__tests__/Textarea.editing.test.ts ./src/renderables/__tests__/Textarea.keybinding.test.ts ./src/lib/extmarks.test.ts：486 通过，无失败。Z 同前 fmt --check 通过。
- 临时映射同 §23，重新联测：T 重跑 L1 exit 0（12、20、2、7 均不回跳，xy 正序，目标列 0→1）；L3 零宽行反选 [1,4] 右收4，虚拟标记 Down 3，连续标记 Left 普通/中文/零宽前缀均0，滚动再 Down [0,1]。Up 清选区和 Shift+Down 复验通过。主仓补回已有草稿非首列 Up 兼容断言、恢复原注释归属。上述 §23 T 和 O 两条 bun test 分别携带及去掉 preload 均为 21 通过、30 通过5 跳过。两包 bun typecheck 成功。两仓授权文件 git diff --check 通过。
- Core 全量 bun typecheck 实际 exit 2；按 §1 授权采用以下 bun --no-install --no-env-file -e 同配置诊断比较。实测 HEAD 17114 4 4、working 17114 0 4、identical true；非新增问题归 §20。
```js
import ts from "typescript";import {resolve} from "node:path"
const baseline=new Map(["src/lib/extmarks.ts","src/lib/extmarks.test.ts","src/renderables/EditBufferRenderable.ts","src/renderables/__tests__/Textarea.selection.test.ts"].map(p=>[resolve(p).toLowerCase(),Bun.spawnSync(["git","show","b0cf2535:packages/core/"+p],{maxBuffer:2000000}).stdout.toString()]))
function diag(old) {
 const config=ts.getParsedCommandLineOfConfigFile(resolve("tsconfig.json"),{},ts.sys)
 const host=ts.createCompilerHost(config.options)
 const defaultRead=host.readFile.bind(host)
 const hits=new Set()
 if (old) host.readFile=p=>{const k=resolve(p).toLowerCase(); if (!baseline.has(k))return defaultRead(p);hits.add(k);return baseline.get(k)}
 const program=ts.createProgram(config.fileNames,config.options,host)
 const errors=ts.getPreEmitDiagnostics(program)
 const texts=errors.map(e=>[e.file?.fileName,e.start,e.code,ts.flattenDiagnosticMessageText(e.messageText,"\n")])
 console.log(old?"HEAD":"working",texts.length,hits.size,baseline.size)
 if(old&&hits.size!==4)throw Error("baseline count")
 return JSON.stringify(texts)
}
const a=diag(true),b=diag(false);console.log("identical",a===b);if(a!==b)process.exitCode=1
```


### R5 第二轮返工与最终重验（覆盖前次统计）

B06、B07 仍为 §10.1/7 的 I2、I3 视觉列与定位重置，文件与接口未变化。EditorView 仅在未保存期望列的吸附时记住原视觉列；通过鼠标设置焦点时清除旧列，键盘跟随选区保留。Z/tests/editor-view_test.zig 在同一操作中同时检验滚动的汉字落点、后续移动，基线也会因半格落点失败。子仓最终 10 文件 +222/-35；主仓 7 文件 +127/-90，另本计划。无新备用路径。

- 修前真实组件三条连续轨迹（经过汉字、下次视觉列）基线为 [1,3]、[1,2]、[1,1]，上轮是 [0,1]、[0,1]、[0,0]；新 Zig 用例红（期望 3 得 1），修后目标 [0,3]、[0,2]、[0,1] 全部达到。测试在 4×4 char 模式，覆盖先经过短行保留目标、点击换列、跨自动折行。
- shell 会话中断后按同一基线重新执行：C bun run test:native -Dtest-filter=cursor 65/65，bun run test:native 1679 通过、22 跳过。子仓根 bun run build 成功，C bun test ./src/renderables/__tests__/Textarea.selection.test.ts ./src/renderables/__tests__/Textarea.visual-lines.test.ts ./src/renderables/__tests__/Textarea.editing.test.ts ./src/renderables/__tests__/Textarea.keybinding.test.ts ./src/lib/extmarks.test.ts 486 通过。Z 的 zig fmt --check 与两仓 git diff --check 通过。
- T、O 按 §23 同一临时 preload 接入刚构建的本地 Core，主输入框 21 通过，Run 30 通过、5 跳过；两包 bun typecheck 通过。L1 复跑 exit 0：末偏移 12/20/2/7 不回跳、上下/鼠标/反选后 xy 正序；上述三条连续轨迹均在本地 DLL 重放通过。
- C bun typecheck 仍 exit 2，§1 特批的四文件全量诊断复验输出 HEAD 17114 4 4 / working 17114 0 4 / identical true。正式发版、外部直接设位与存量诊断仍见 §20。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B01–05 | N01/02 | BLOCK | ses_d6f8f955fffeje8zHuqETdlZIS |

````text
## Blocking findings

### B-01 虚拟标记的光标跳转仍会把光标放进汉字中间

- Violated invariant: I2、I3，方向键移动必须落在完整字符边界。
- Evidence class: reachable
- Producer and execution path: 在输入框中输入 `ab\n中`，随后粘贴三行文本，触发粘贴摘要，生成 `ab\n中[Pasted ~3 lines] `。将光标移至第一行末尾，再按 Down。原生视觉移动正确落在偏移 5，但虚拟标记控制器命中从 5 开始的标记，将光标重新设置为 `start - 1 = 4`，即第二行汉字的第 1 格。通过 Left 跳过同一标记也存在该路径。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1048-1050,1384-1397,1441-1450,1683-1691`；`thirdparty/opentui/packages/core/src/editor-view.ts:248-252`、`src/lib/extmarks.ts:96-124,157-217,520-527`、`src/zig/edit-buffer.zig:213-235`、`src/lib/extmarks.test.ts:253-293`。
- Canonical-plan evidence: §6、§7 I2/I3、§10.1、§11、§13、§15、§20。
- Responsibility owner: OpenTUI `ExtmarksController.wrapCursorMovement` 的虚拟标记导航路径。
- Concrete behavioral consequence: 用户通过正常粘贴和方向键操作仍可进入双格字符内部，后续输入位置错误。该路径在原生吸附之后再次产生非法偏移。
- Pre-R1 baseline behavior on the same path: 基线存在同样的 `start - 1` 问题。该行为直接属于用户要求修复的方向键半格光标问题，且实际生产入口会初始化该控制器，与任意程序化设置非法偏移的非目标不同。
- Round basis (later rounds): 实现首轮，全范围。
- Minimal correction direction: 在虚拟标记导航的实际 owner 上复用已有字符边界移动语义，保留单格标记的跳转契约，以真实虚拟标记和中文相邻的方向键测试验证。

### B-02 零宽字符开头的行仍可产生半格反选端点，右收起引入回归

- Violated invariant: I3，编辑反选必须包含完整锚点单元，右收起必须落在合法边界。
- Evidence class: reachable
- Producer and execution path: 粘贴 `a\n\u200B中`，其中 `\u200B` 为零宽空格。在第二行按 Ctrl+A 回到行首，再按 Shift+Left 跨行反选。锚点偏移为 2、焦点为 1。`cursorUnitAt` 在局部列 0 调用的定位函数直接返回字节偏移 0，`getWidthAt` 读到零宽字符并返回 0。反选分支用 `@max(1, width)` 将选区末端置为 3，随后 Right 直接收至 3，即汉字内部。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1418-1450,1658-1682`、`packages/tui/src/config/keybind.ts:168-177`；`thirdparty/opentui/packages/core/src/zig/utf8.zig:647,1003-1005,1330-1332,1394-1432,1436-1448`、`src/zig/text-buffer-iterators.zig:236-272`、`src/zig/text-buffer-view.zig:673-687`、`src/renderables/EditBufferRenderable.ts:712-720`。
- Canonical-plan evidence: §7 I3、§10.1-2、§12、§16 S3。
- Responsibility owner: OpenTUI 原生光标单元定位及编辑反选端点计算。
- Concrete behavioral consequence: 真实键盘操作得到非法选区末端，右收起后光标卡在双格字符中间，继续输入可能错位。
- Pre-R1 baseline behavior on the same path: 基线反选也截在偏移 3，但 Right 的反向分支会退回 2。当前实现直接采用错误的末端 3，新增了此路径上的半格光标回归。
- Round basis (later rounds): 实现首轮，全范围。
- Minimal correction direction: 让原生单元定位在零宽前缀处识别实际占格字符，按完整显示单元确定编辑反选末端，保留换行与 EOF 的原有语义。

### B-03 滚动吸附后丢失下一次视觉移动的期望列

- Violated invariant: I2，滚动和垂直移动对齐字符边界时必须保留期望列。
- Evidence class: reachable
- Producer and execution path: 沿用本次新增原生测试的 `abc\na\n中文\nb\nc`、宽高 4、初始位置 `(0,1)`。`setViewport(y=1, moveCursor=true)` 将光标移至第三行并吸附到列 0。此时只给逻辑光标写入 `desired_col=1`。下一次 `moveDownVisual()` 从仍为 `null` 的 `desired_visual_col` 初始化，读取当前视觉列 0，因而在 `b` 行停在列 0。
- Source evidence: `thirdparty/opentui/packages/core/src/renderables/EditBufferRenderable.ts:412-433,739-745`、`src/zig/editor-view.zig:50-60,123-177,584-616`、`src/zig/tests/editor-view_test.zig:523-552`。
- Canonical-plan evidence: §7 I2、§10.1、§13、§16 S2。
- Responsibility owner: `EditorView.makeCursorVisible` 与视觉导航共享的期望列状态。
- Concrete behavioral consequence: 从窄字符列滚动进入中文行后，再按 Down 回到可容纳原列的行，光标错误地停在行首。
- Pre-R1 baseline behavior on the same path: 基线滚动时错误地停在中文内部列 1，但下一次视觉移动能到达 `b` 行列 1。当前实现修复了第一步，却把下一步的期望列改成了 0。
- Round basis (later rounds): 实现首轮，全范围。
- Minimal correction direction: 在滚动产生吸附时保留视觉移动真正消费的期望列，用同一连续操作验证滚动对齐及下一行恢复。

### B-04 Run 历史边界测试迁移遗漏了有可用历史时的非首端 Up

- Violated invariant: I1、既有行为测试不得削弱，以及 R2 明确要求迁移原纯函数边界断言。
- Evidence class: contracted
- Producer and execution path: 原测试以具有两条历史的非浏览状态、草稿 `"draft"`、光标偏移 1 调用 Up，断言不进入历史。改后的组件测试先 `gotoBufferHome()` 再开始浏览；唯一从非零偏移按 Up 的场景位于最旧记录 `"one"`，此时已经没有更早的历史可供误切换。
- Source evidence: `packages/opencode/test/cli/run/prompt.shared.test.ts:32-75` 及其基线删除的 `movePromptHistory(base, -1, "draft", 1)` 断言；`packages/opencode/test/cli/run/footer.view.test.tsx:290-324`；`packages/opencode/src/cli/cmd/run/footer.prompt.tsx:744-769`。
- Canonical-plan evidence: §10.4、§15、§16 S5、§23 Red-Green Test Evidence。
- Responsibility owner: Run footer 实际历史命令的组件行为测试。
- Concrete behavioral consequence: 非浏览草稿在非零偏移时错误进入已有历史的回归，能够逃过当前迁移后的测试。原测试具备检出该错误的能力。
- Pre-R1 baseline behavior on the same path: 原纯函数测试明确验证有历史可用时拒绝非首端 Up。迁移责任后该条件仍属于既有必须保持的行为。
- Round basis (later rounds): 实现首轮，全范围。
- Minimal correction direction: 将原断言的完整行为条件迁移到真实 footer，在历史可用、草稿未处于首端时验证 Up 保留草稿并移动至应到位置。

### B-05 OpenTUI Core 必需类型检查仍未通过

- Violated invariant: R2 §18 的包级验证及工程 policy 的 Code-Quality Gate、Completion。
- Evidence class: observed
- Producer and execution path: Core 的 `bun typecheck` 执行 `tsc --noEmit -p tsconfig.json`。实际检查输出包含 `TS2345`、`TS5097` 以及 Yoga 测试中的 `TS2304`。
- Source evidence: `thirdparty/opentui/packages/core/package.json:30`、`tsconfig.json:1-27`、`src/tests/yoga-upstream/generated/YGAbsolutePositionTest.test.ts:11-15,50-53`；实际检查输出 `tool_29068c816001Y5ua7E0mP1yIW5`；`.opencode/policy/first-principles-engineering.md:552-577,610-621`。
- Canonical-plan evidence: §18 第 314 行、§23 第 556、592 行。
- Responsibility owner: 包级验证与放行条件。
- Concrete behavioral consequence: 当前必需检查仍失败，无法按现有批准合同宣告全部验证通过。基线诊断比较可以证明变更未新增同类错误，但该检查自身仍为红色。
- Pre-R1 baseline behavior on the same path: 计划记录为基线与工作树各 17114 条相同诊断；已核实类型检查存在实际失败输出，未独立重跑两份诊断比较。
- Round basis (later rounds): 实现首轮，全范围。
- Minimal correction direction: 保持失败记录，取得必需检查通过的证据；若存量问题需要独立处理，则交由用户明确决定放行条件，不得夹带无关 Yoga、FFI 或配置修改。

## Non-blocking findings

- **N-01（记录修正）**：`packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx:89-125` 的原有 `#192` 注释现位于新增 Down 测试之前，描述的是后面的提交失败草稿测试。应恢复它与对应测试的邻接关系。
- **N-02（记录修正）**：§23 已说明 `Bun.plugin` 首次接入未实际替换组件身份，后续使用真实 dist 导出完成测试挂载。§18 的复验指引仍写 `Bun.plugin`，应以 §23 中实际有效的挂载方式统一记录。

## Follow-up

保留 §20 的两项：

1. OpenTUI 正式发布、版本及依赖同步。本次只授权本地构建及测试进程接入。
2. 任意程序化设置非法光标偏移和独立补全坐标问题，维持原有范围。

B-01 是实际方向键导航链，B-02 是实际反选收起链，均不能归入上述第二项。

## Rejected speculation

- 不要求新增 IME 处理、字符解码替代算法或 JS 字符宽度计算。
- 不要求把编辑器的吸附行为扩大到只读文本。
- 不要求修改无生产调用的 `replaceDraft`，或改动无关工作区文件。
- 不以假设的性能损失、额外配置或跨平台发布需求扩大修复范围。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| 固定基线及实际 diff | 根仓 `f4adeafedc74f00fe2a7d3376ea415f6794cf3b5`、子仓 `b0cf25352ca75b964eca476af3554e6aa8dd8b20` 已核对。15 个代码及测试文件的实际 diff 标识和修改区域与 handoff 一致，另有 canonical plan。 |
| I1 连续 Down、历史恢复与草稿 | 两个入口的视觉行边界、原生 EOL、方向恢复及 provider 越界处理符合批准方向；B-04 的原有测试覆盖尚未完整迁移。 |
| I2 双格字符及期望列 | 逻辑移动、视觉移动和折行 EOL 已有吸附；B-01、B-03 未闭合。 |
| I3 点击、拖选、反选与收起 | 常规中文及既有包含锚点语义有对应实现和测试；B-01、B-02 阻止放行。 |
| I4 本地编译与联测 | §23 记录了子仓完整构建、本地 dist 挂载、原生与组件回归、主仓两包检查和原始反馈结果；B-05 的 Core 类型检查仍失败。 |
| R2 相对 R1 的增长 | 历史 provider 越界处理、复用 Home 清理选区、完整锚点语义和子仓根构建均有实际依据，撤回会重新暴露已确认的问题。 |
| 审计执行范围 | 本轮依据直接读取的源码、测试、实际 Git diff、仓库规则及可取得的检查输出作出判断。未独立执行非 Git 的构建或测试；B-01 至 B-03 为可达路径推导，待实施方按真实组件复现。 |

## Primary-path and fallback verdict

原生显示单元定位、编辑选区端点及历史状态归属总体合理。主仓历史入口已移除 UTF-16 长度与 `Bun.stringWidth` 的末端猜测，编辑器已移除反向收起的单格回退，历史 provider 已移除越界后的伪成功。未发现新增生产备用成功路径或超预算诊断分支。

当前主链仍有两处会重新产生非法偏移：虚拟标记导航在原生移动之后执行单格减法，反选锚点在零宽前缀处将零宽结果提升为一格。滚动路径还未将吸附前的目标列传给下一次视觉导航。

## Code quality verdict

**BLOCK。** 修改文件范围总体符合 R2，未见新增依赖、公共配置、FFI 接口或无关重构。B-01 至 B-03 是实际导航行为缺口，B-04 涉及既有测试保护，B-05 涉及必需验证。修复虚拟标记路径需要更新当前批准文件范围，须按合同修订同一 canonical plan 后再实施。

## Release verdict

**BLOCK — R2，实现审计第 1 轮，全范围。**

阻塞项：B-01、B-02、B-03、B-04、B-05。

当前实际 diff 不得标记 `verified`。保留原始固定基线及本轮审计记录，按合同处理复议、修订与返工后进行全范围重审。终态 `verified-implementation` 不包含提交授权。
````

复议（同轮同任务）：
````text
## Blocking findings

**复议结论：B-05 的存量类型错误归入 Follow-up；B-05 所涉及的验证门禁仍保留为 Blocking。B-01 至 B-04 维持原判。**

### B-01 虚拟标记的光标跳转仍会把光标放进汉字中间

维持原判，`reachable`。`thirdparty/opentui/packages/core/src/lib/extmarks.ts:119,180,210-212` 仍会在原生移动后通过 `start - 1` 生成非法偏移。该路径受用户原始方向键导航要求约束。

### B-02 零宽字符开头的行仍可产生半格反选端点，右收起引入回归

维持原判，`reachable`。`src/zig/text-buffer-view.zig:681-684` 与 `src/renderables/EditBufferRenderable.ts:717` 的组合仍会将错误的反选末端用于右收起，相对基线存在行为回归。

### B-03 滚动吸附后丢失下一次视觉移动的期望列

维持原判，`reachable`。`src/zig/editor-view.zig:164-172,598-602` 写入的逻辑期望列与后续视觉移动消费的期望列仍不一致。

### B-04 Run 历史边界测试迁移遗漏了有可用历史时的非首端 Up

维持原判，`contracted`。`packages/opencode/test/cli/run/footer.view.test.tsx:290-324` 仍未覆盖原有纯函数测试中有历史可用、处于非浏览草稿且光标非零时拒绝切换历史的条件。

以上四项的完整证据、责任归属、基线行为及最小修正方向沿用本轮原始审计记录。

### B-05 Core 必需类型检查仍未通过（复议后限定为验证门禁）

- Violated invariant: 原始 GOAL 合同阶段 4 的验证放行条件、R2 §18 及 policy Completion。
- Evidence class: contracted（检查失败另有 observed 证据）。
- Producer and execution path: R2 §18 要求分别执行 C、T、O 的 `bun typecheck`。Core 通过包级脚本执行完整 `tsconfig.json` 检查，实际结果失败。
- Source evidence: `thirdparty/opentui/packages/core/package.json:30`、`tsconfig.json:1-27`；类型检查输出 `tool_29068c816001Y5ua7E0mP1yIW5`；`.opencode/policy/first-principles-engineering.md:493-509,552-577,610-621`。
- Canonical-plan evidence: `docs/plans/opentui-prompt-cursor.md:86,114,122,314,556,592`。
- Responsibility owner: 当前批准合同的验证与放行条件。存量诊断的修复责任不属于本次光标实现。
- Concrete behavioral consequence: 当前 Core 全包类型检查仍为失败状态，无法满足现有合同中全部必需验证通过的条件。
- Pre-R1 baseline behavior on the same path: 基线已有类型检查问题。复查确认 Core 相对 `b0cf2535` 仅修改两份 TypeScript 文件及六份 Zig 文件，类型检查脚本、配置及对应 Yoga 测试均未修改。§23 记录的两组各 17114 条诊断逐项相同，与此次 Git 检查所确认的变更边界相符。
- Round basis (later rounds): 原始实现审计第 1 轮复议，未产生新 revision。
- Minimal correction direction: 保留 Core 检查失败及基线等价记录，不要求本任务修复无关类型错误。若需以无新增诊断替代全包检查通过作为放行条件，应取得原始用户对该条件的明确授权。

**复议依据：**

1. Policy Requirement Anchoring（446–461）约束新增行为要求的范围。既有 Yoga、FFI 等类型问题不属于当前光标修复要求，不能据此扩大实施范围。
2. Policy Finding Standard（506–509）允许将未恶化、超出需求的可达问题归入 Follow-up。本次接受这一归属修正。
3. Policy Completion（610–621）独立规定必需仓库验证通过。原始合同第 122 行及批准的 R2 §18 已经包含该验证条件，其效力不依赖于类型错误是否由当前 diff 引入。

复议提供的对照脚本从方法上能够检查两份 TypeScript 变更对完整诊断集合的影响。其结果支持存量问题归属及无新增诊断的判断，但没有改变原命令的失败状态。本轮依据只读 Git、仓库源码、批准计划及实际类型检查输出复查，未独立执行该 Bun 脚本。

## Non-blocking findings

- **N-01**：维持原判。原有 `#192` 注释与对应测试的邻接关系需要恢复。
- **N-02**：维持原判。§18 的临时挂载指引应与 §23 实际有效的挂载方式一致。

## Follow-up

1. OpenTUI 正式发布、版本及依赖同步。
2. 任意程序化设置非法光标偏移和独立补全坐标问题。
3. **B-05 复议后新增：OpenTUI Core 存量类型诊断。** 基线与工作树的完整诊断比较记录均为 17114 条，涉及既有 Yoga、FFI 等问题。由独立任务决定是否修复，不加入本次行为 invariant，不顺手修改配置、依赖或无关测试。

## Rejected speculation

- 不要求修复无关存量 TypeScript 错误来扩大本次光标实现。
- 不要求新增类型忽略、排除测试目录、降低类型检查严格性或启用备用配置。
- 不接受将诊断集合相同直接记录为原始 `bun typecheck` 命令通过。

## Requirement and traceability coverage

本次重新核对两仓固定基线及全部 15 个代码和测试文件的实际 diff，内容标识与首次实现审计一致。Canonical plan 仍为 R2，`Approved revision: R2`，未发生实质变更。

| 要求 | 复议结果 |
|---|---|
| I1 末尾停住及历史恢复 | B-04 保留 |
| I2 双格字符及期望列 | B-01、B-03 保留 |
| I3 点击、反选和光标收起 | B-01、B-02 保留 |
| I4 编译及本地联测 | 现有构建及联测证据保留；B-05 限定为必需验证状态 |
| 存量类型问题归属 | 改判为 Follow-up，不扩大实施范围 |

## Primary-path and fallback verdict

维持原判。当前未发现新增备用成功路径。虚拟标记移动、零宽前缀反选及滚动期望列仍有尚未闭合的行为路径。

## Code quality verdict

**BLOCK。** B-01 至 B-04 的行为和测试问题仍然成立。B-05 的存量诊断不归责于当前变更；必需检查失败仍须如实保留。

## Release verdict

**BLOCK — R2，实现审计第 1 轮复议最终判定，全范围。**

- Blocking：B-01、B-02、B-03、B-04、B-05（仅验证门禁）。
- Non-blocking：N-01、N-02。
- Follow-up：原有两项及 Core 存量类型错误。

本次复议不另计一次实现审计轮次。保留首次审计记录，并追加本次复议结果。当前不得标记 `verified` 或 `complete`。
````

| 2 | R5 | yes | B06/07 | N01/02 已解决 | BLOCK | ses_d6f73dc22ffer67ctPEuSQFc55 |

````text
## Blocking findings

### B-06 滚动吸附会覆盖已经保存的期望列

- Violated invariant: I2，连续垂直移动及滚动经过宽字符时，应保留期望列。
- Evidence class: reachable
- Producer and execution path: 使用宽高均为 4 的编辑器，文本为 `abc\na\n中\nabc\nx`，初始光标 `(0,3)`。按 Down 到短行 `(1,1)`，此时 `desired_visual_col` 已保存为 3。滚动至 `y=1`，`makeCursorVisible()` 将光标吸附至 `(2,0)`，同时将原有期望列 3 覆盖为 1。再次按 Down 到达 `(3,1)`，预期为 `(3,3)`。
- Source evidence: `thirdparty/opentui/packages/core/src/zig/editor-view.zig:138-176,585-616`，`thirdparty/opentui/packages/core/src/renderables/EditBufferRenderable.ts:418-433,739-745`，`thirdparty/opentui/packages/core/src/zig/tests/editor-view_test.zig:523-554,883-913`。
- Canonical-plan evidence: `docs/plans/opentui-prompt-cursor.md:178,242,250,307,863-864`。
- Responsibility owner: `EditorView.makeCursorVisible` 与 `moveDownVisual`、`moveUpVisual` 共享的视觉期望列。
- Concrete behavioral consequence: 用户从较长的一行向下移动，经过短行后滚动到中文行，再继续移动时，光标无法恢复到原来的列。
- Pre-R1 baseline behavior on the same path: `b0cf2535` 的滚动会错误地落在汉字内部列 1，但不会覆盖此前保存的期望列 3，下一次 Down 能恢复到列 3。R5 修复了汉字内部落点，却引入了后续移动退化。
- Round basis (later rounds): introduced by delta，且属于 strict class 的既有行为回归。R5 实施新增的 `editor-view.zig:166` 是直接产生退化的写入点。
- Minimal correction direction: 在原生视觉导航内部保留已有期望列，滚动吸附只在缺少期望列时建立正确的视觉目标，并用包含短行、中文行和恢复列的连续操作验证。

同一处还有折行坐标问题：宽高 4、`.char`、文本 `abc\n中aaabcd\nb\nc`、初始 `(0,1)`，滚动至 `y=1` 时，目标虚行的 `source_col_offset` 为 4，但当前计算出的逻辑目标列为 1。第 166 行的饱和减法将期望视觉列写为 0。下一次 Down 落到 `abcd` 的视觉列 0，基线在该行能到视觉列 1。此处应保持视觉目标与实际定位使用同一坐标基准。

### B-07 滚动吸附后鼠标重新定位，下一次方向键仍使用旧列

- Violated invariant: I2、I3，非垂直定位后应以新的光标位置开始导航，鼠标定位与后续方向键应保持一致。
- Evidence class: reachable
- Producer and execution path: 宽高 4，文本 `abc\na\n中\nabc\nabc`，从 `(0,1)` 滚动至 `y=1`，光标吸附至 `(2,0)`，当前实现保存 `desired_visual_col=1`。随后点击可见区域 `(2,2)`，即逻辑 `(3,2)`。鼠标路径通过 `syncCursorToSelectionFocus()` 直接写入逻辑光标，保留旧的视觉期望列。下一次 Down 使用旧列 1，到达 `(4,1)`，预期 `(4,2)`。
- Source evidence: `thirdparty/opentui/packages/core/src/renderer.ts:3456-3472,4631-4640,4747-4753`，`thirdparty/opentui/packages/core/src/renderables/EditBufferRenderable.ts:485-518,739-745`，`thirdparty/opentui/packages/core/src/zig/lib.zig:2252-2281`，`thirdparty/opentui/packages/core/src/zig/editor-view.zig:50-60,166,341-371,599-616`。
- Canonical-plan evidence: `docs/plans/opentui-prompt-cursor.md:178-179,242-243,250`，其中 §10.1 明确保留非垂直设位的重置语义。
- Responsibility owner: `EditorView` 的视觉期望列生命周期及鼠标选区焦点同步。
- Concrete behavioral consequence: 用户滚动经过中文后，明确点击另一列，再按方向键，光标会偏离刚刚点击的位置。
- Pre-R1 baseline behavior on the same path: 初始 `setCursor` 已清空视觉期望列，基线滚动不会写入新的视觉期望列，鼠标点击后首次 Down 从实际视觉列 2 初始化，因此能到达 `(4,2)`。
- Round basis (later rounds): introduced by delta，且属于 strict class 的既有行为回归。原有焦点同步方式与此次新增的滚动状态写入组合后，使该路径产生退化。
- Minimal correction direction: 在现有原生光标定位路径中使鼠标重新定位结束之前的垂直导航状态，同时保留 Shift 垂直选择的期望列语义。

两项均可用包含**滚动时汉字落点和后续恢复列**的组合行为验证，使断言同时检出固定基线中的半格问题，符合原始合同的回归断言要求。

## Non-blocking findings

- 上轮实现审计 B-01：虚拟标记直接使用 `start - 1` 的非法定位已替换，连续虚拟标记和中文前缀由现有原生左移处理。
- 上轮 B-02：零宽前缀后的反选锚点已使用完整单元排他末端。
- 上轮 B-03：原始简单滚动用例已修正；新增状态写入产生的两个回归分别列为本轮 B-06、B-07。
- 上轮 B-04：`packages/opencode/test/cli/run/footer.view.test.tsx:298-309` 已补回存在可用历史时、非浏览草稿非首列 Up 的行为验证。
- 上轮 B-05：本次初始审计材料包含用户对 Core 零新增类型诊断验收的明确授权，原有放行条件问题解除。
- 上轮 N-01、N-02：原测试注释邻接关系及实际本地 dist 挂载说明均已修正。

## Follow-up

保留 canonical plan §20 的三项：

1. OpenTUI 正式发布、版本与依赖同步。
2. 独立的程序化非法光标设位及补全坐标。
3. OpenTUI Core 存量 Yoga、FFI 等类型诊断。按用户授权以完整诊断逐条比较、零新增验收，继续保留原始类型检查失败记录。

## Rejected speculation

- 不要求新增 JavaScript 字符宽度实现、FFI 接口、IME 特殊处理或备用定位路径。
- 不要求扩大只读文本选区、独立 `replaceDraft` 或任意程序化设位的修改范围。
- 不要求修复无关 Yoga 测试、调整类型配置或排除现有检查目录。
- 未将缺乏实际测量的字符扫描性能问题列为阻塞项。

## Requirement and traceability coverage

已核对根仓基线 `f4adeafedc74f00fe2a7d3376ea415f6794cf3b5`、OpenTUI 基线 `b0cf25352ca75b964eca476af3554e6aa8dd8b20`、gitlink、R5 批准记录，以及两仓全部 17 个相关代码和测试文件的实际差异。

| 要求 | 审计结果 |
|---|---|
| I1 连续 Down、真实末尾及历史恢复 | 两个入口、历史 provider、Run 状态机及对应组件测试的行为映射完整。 |
| I2 双格字符与期望列 | 原生逻辑移动、视觉落点、折行末端及虚拟标记已有对应修复；B-06、B-07 阻塞。 |
| I3 点击、拖动、反选收起及后续输入 | 完整单元选择及左右收起路径符合批准设计；滚动后点击再导航受 B-07 影响。 |
| I4 本地构建与联测 | §23 包含原生回归、构建、真实 dist 挂载及两端联测记录。独立核对到本地 Core 加载路径及 Run 联测输出 30 通过、5 跳过、0 失败。 |
| Core 类型检查 | 已核对实际失败输出、包级检查配置和四份变动 TS 文件范围；§23 记录基线与工作树各 17,114 条诊断逐项相同。 |

本轮执行只读 Git 检查及源码审计，两仓授权路径 `git diff --check` 通过。未独立重跑构建、全量测试和诊断差分。B-06、B-07 均依据可达的真实调用链及固定基线对照判定，未标为已运行复现。

## Primary-path and fallback verdict

历史边界判断、原生显示单元定位、编辑选区及虚拟标记跳转均沿用对应责任模块。原有 UTF-16 末尾猜测、历史宽度猜测、编辑反选单格加减及虚拟标记单格定位已按批准范围替换。

未发现新增备用成功路径、竞争实现或超预算生产诊断分支。

剩余问题集中在 `EditorView` 已有视觉期望列的写入和重置。应直接修正该状态的使用，保持单一原生导航路径。

## Code quality verdict

**BLOCK。**

实际文件范围与 R5 文件计划一致，新增生产概念均能映射到已确认的行为需求。当前第 166 行新增的视觉期望列写入破坏已有状态的保留和后续鼠标定位语义，现有滚动测试只覆盖初始期望列为空、随后直接 Down 的情况。

## Release verdict

**BLOCK — R5，实现审计第 2 轮，全范围。**

- Blocking：B-06、B-07。
- 上轮原始阻塞场景已分别处理，本轮两项阻塞均由新的滚动期望列状态写入引出。
- Follow-up：保留 §20 三项。
- 当前不得设置 `Status: verified` 或标记目标 `complete`。需完成修订、行为验证及下一轮完整实现审计。
````

| 3 | R5 | yes | 无 | B06/07 已解决 | APPROVE | ses_d6f73dc22ffer67ctPEuSQFc55 |

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

- **B-06（已解决）**：`thirdparty/opentui/packages/core/src/zig/editor-view.zig:164-168` 仅在尚未保存期望列时记录原视觉列。经过短行再滚动到中文行时，已有期望列得到保留；跨折行时也使用原视觉坐标。
- **B-07（已解决）**：`thirdparty/opentui/packages/core/src/zig/editor-view.zig:343-373` 在鼠标重新定位光标后清除旧期望列，保留键盘 Shift 选择的连续导航语义。已核对 `EditBufferRenderable.ts:485-518,1127-1150` 和 `zig/lib.zig:2252-2281` 的实际调用链。
- 两项修正均由 `thirdparty/opentui/packages/core/src/zig/tests/editor-view_test.zig:556-591` 的连续行为测试覆盖，分别验证 `[0,3]`、`[0,1]`、`[0,2]`。组合断言同时检验汉字落点，因此能够检出固定基线中的半格问题。
- 此前实现审计 B-01 至 B-05、N-01、N-02 的解决结论保持有效。

## Follow-up

保留 canonical plan §20 的三项：

1. OpenTUI 正式发布、版本及依赖同步。
2. 独立的程序化非法光标设位及补全坐标问题。
3. OpenTUI Core 存量 Yoga、FFI 等类型诊断。本次按用户明确授权，以全量检查及固定基线逐项比较、零新增诊断验收。

## Rejected speculation

- 无需增加 JavaScript 字符宽度算法、FFI 接口、IME 特殊处理或备用定位路径。
- 无需扩展只读文本选区、独立 `replaceDraft` 或任意程序化设位的修改范围。
- 无需修改无关类型配置、Yoga 测试或依赖版本。
- 缺少实际性能退化证据的扫描开销不列为阻塞事项。

## Requirement and traceability coverage

已重新核对原始需求、R5 批准记录、仓库规则、两仓固定基线、完整实际 diff、相关调用链和行为测试。

| 审计范围 | 结果 |
|---|---|
| I1 连续 Down、历史恢复及草稿保护 | 通过。主输入框与 Run 使用真实视觉行和原生末尾判断，历史越界拒绝及方向恢复均有对应行为验证。 |
| I2 双格字符及期望列 | 通过。逻辑移动、视觉移动、折行末端、滚动吸附、期望列恢复及虚拟标记跳转均符合批准范围。 |
| I3 点击、拖动、反选及后续输入 | 通过。编辑坐标按完整显示单元定位，反向选择包含完整锚点，方向收起和鼠标重新定位的状态处理一致。 |
| I4 编译及本地联测 | 通过。已核对构建脚本、本地 dist 中的实际修改、Windows 本机 DLL 来源及 §23 验证记录。 |
| 回归测试敏感性 | 通过。新增组合断言覆盖固定基线中的真实错误落点，原有历史位置及边界断言已迁移至实际组件。 |

固定基线及最终差异：

- OpenCode：`f4adeafedc74f00fe2a7d3376ea415f6794cf3b5`，7 个相关文件，`+127/-90`。
- OpenTUI：`b0cf25352ca75b964eca476af3554e6aa8dd8b20`，10 个相关文件，`+222/-35`。
- 另有唯一 canonical plan：`docs/plans/opentui-prompt-cursor.md`。
- 两仓实际文件内容标识与此次送审 diff 一致，授权路径 `git diff --check` 均通过。

`docs/plans/opentui-prompt-cursor.md:886-893` 记录的最终验证结果：

| 检查 | 结果 |
|---|---|
| OpenTUI 原生 cursor 聚焦测试 | 65 通过 |
| OpenTUI 原生回归 | 1,679 通过，22 跳过 |
| OpenTUI 子仓根构建 | 通过 |
| Core 组件及虚拟标记测试 | 486 通过 |
| 本地主输入框联测 | 21 通过 |
| 本地 Run 联测 | 30 通过，5 跳过 |
| TUI、OpenCode 类型检查 | 通过 |
| 原始反馈循环及三条滚动轨迹 | 通过 |
| Core 全量类型检查 | 原始命令 exit 2；17,114 条存量诊断，零新增，符合特批标准 |

本轮独立核对了 Core 实际类型检查输出，使用只读 Git 差异比较确认最终输出与此前两份完整检查输出一致。核对了源码、构建产物及验证记录，未独立重新执行构建和测试命令。

## Primary-path and fallback verdict

通过。

原生显示单元定位仍为唯一权威路径。编辑视图负责目标列及选区焦点，虚拟标记控制器负责特殊导航，主仓负责历史边界和状态转换。

已确认删除或替换以下旧逻辑：

- 使用 UTF-16 长度及 `Bun.stringWidth` 推断历史光标末尾。
- 编辑反选与右收起使用单格加减。
- 虚拟标记跳转直接将 `start - 1` 作为光标落点。
- 历史越界后返回空草稿的错误成功路径。

本轮返工复用已有视觉期望列和选区跟随状态，直接修正其保存与重置条件，没有新增竞争实现、备用成功路径或额外配置。

## Code quality verdict

**PASS。**

本轮返工位于 R5 §10.1、§10.2、§10.7 已批准的视觉导航及焦点同步职责内，未扩展文件范围、公共接口或生产状态。新增测试直接观察光标行为，既有测试和安全约束保持有效。

当前实际 diff 符合批准设计及仓库质量要求。Core 存量类型错误按已授权的差分标准验收。

## Release verdict

**APPROVE — R5，实现审计第 3 轮，全范围。**

批准仅适用于此次核对的 R5 实际差异。前两轮实现审计的阻塞事项均已解决。

可原样记录本轮 verdict，并将 canonical plan 状态设置为 `Status: verified`。合同终态为 `verified-implementation`，本次放行不包含提交授权。
````

The task may be marked `verified` only after an independent full-scope result of
`No blocking findings` for the current implementation and approved plan
revision.
