# Canonical Implementation Plan: Mermaid 原生直连与饼图短标签清理

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope (plan + implementation)
>
> Requirement source: 本会话两张 /move 截图及下列用户原文
>
> Implementation allowed: no further material changes
>
> Last updated: 2026-12-23
>
> Baseline: 496e3979a59fc557b80b26202c389c451144ec44

这是上述 HEAD 上独立的清理任务。既有 `mermaid-terminal-reflow.md` 记录上一项已提交功能，不重写。按用户最后一条指令，本次对已有实现补写规格、轻量验证、一次独立合审后提交；此项例外不豁免行为、改动范围及审计放行条件。

## 1. Verbatim Requirement

> 但当前的内容为什么这么奇怪呢？我当前发现，好，你给的这一套逻辑流程，在我渲染之后，你可以看到，这些东西本身它可以直接在这个框下面去直接接线的，它为什么要去加上左边这种，然后就是导致这个内容视觉看起来这个层级非常的乱，非常不清晰。你可以看到有一些本身它就可以通过直上直下的东西，它非得要绕一个圈儿。这是我们使用的这个插件它本身的自己的特性，还是说我们额外的配置导致它产生的这种问题。
>
> 能否按照polytail的原则去移除掉一些你之前实现的一些逻辑内容。
>
> 同时检查其他的这种额外的过度这种自适应的实现导致的一些本身可以显示得更加优秀，但是现在却显示得非常混乱的这种逻辑。你也可以同时去检查一下。
>
> 我再说一遍，要做的是代码的清理，代码的收敛，不要做代码的增加。也就是做减法，做减法，做减法。我再说一遍，做减法。之前实现的逻辑过多，那你就净把代码净移除，干净地移除，移除，移除，不要新增。
>
> 再说一遍，不要实现新代码，不要实现新代码，不要实现新代码，不要接入新的状态机，不要接入新的状态机。
>
> 我不允许你新增的代码超过。也就是说，干净的，就是我不允许你的代码的修改，hunk的修改出现行数的净增加，或者说接入了，就是相对于旧代码的逻辑，引入了新的任何一个新的变量，引入了新的任何一行的新逻辑。
>
> 同时不允许丢掉任何标签，不允许丢掉任何的字。
>
> 我听不懂为什么长标线会截断。按照我的理解，只需要让那些本身不必要的左侧旁路绕路变成恢复成直连不就完了吗？恢复恢复恢复恢复原生逻辑，直接接到原生逻辑里面不就行了吗？你非要去加逻辑干什么。
>
> 必要时可以改写个别行，改写可以，改写可以，改写可以，但不要引入新的逻辑。
>
> 譬如你引入了一个新的EFLS判断，引入了一些新的东西啊，这是不应该也不允许的。
>
> 修改的行数，总生产代码的修改行数不得超过64行，不得超过64行，不得超过64行，不要再让我说第二遍。
>
> 需要的话直接可以进行调整，直接可以进行调整。
>
> 关于你所说的饼图短标签什么一行放得下会拆成两行等这种逻辑你可以直接去显示一个饼图让我去看一眼然后你继续你的工作。
>
> 是这样的，当前你不是实现了一大堆功能吗？我的理解是这样，你可以检查一下 Documents，有个 Guide，里面有个 Workflow，你按照 Workflow流程去进行一遍。我指进行一遍是这样的，你当前不是已经实现了具体的功能吗？再写一个 Plan，然后再调一个这个审计员，让他一次审计完 Plan 和实施，这是用户所授权的，你就按照这个流程走就行。就是两步法，你现在已经实现了这个代码，那你就再加一个 Plan，然后去把这个东西去完整地阐述一遍，去验证一下，简单地去验证一下，不需要再去走完整的原生逻辑，我再说一遍。然后调用一个审计员，并且告诉他说怎么怎么样。然后就这么一套流程走完就 OK，走完去进行 Commit。

> 我还是看不懂，我希望你去给我用字符做个演示。
> 提问原文：上面的目标图符合你的意思吗？我检查时发现补丁文件已经回到提交前的基线版本，只剩审计计划。是否以当前基线继续，允许一处必要的逐线判断：普通线直走，只有会撞线、盖字的线才绕行？
> 选项原文：按图继续。从当前基线调整，保留所有字和箭头，生产增删不超过 64 行，交原审计员复核通过后提交。
> 用户答复：按图进行，同时我再问一点，你修改大概需要修改多少个文件，生产文件的话，需要大概修改多少行，以及多少HUNK。
> 我希望你的修改是泛化性的、普适性的，按照 long-time service，long-time support 的逻辑，和泛化性的逻辑去进行，按照 polytail 的逻辑去进行。我不希望非常多，非常多，非常多，非常多，我不希望非常多。OK，那我要求你生产代码的修改，加上计划不超过两个文件，生产的改动不超过64行，修改的 HUNK 数不超过12个。
> 同时满足GATE或者GUARD。
> 继续请你保持高效，你在这地方一直在看 diff diff diff，看什么 diff啊，能不能保持高效一点？不要在这地方疯狂去看 diff，看什么 gate 状态，看什么呢，没人改你的东西，你自己去做就好了。compare 什么呢，不要 compare。几个工具解决问题，两三个工具就解决完了。

## 2. Explicit Non-Goals

不改 Mermaid 语法、TUI 组件、依赖版本、缓存、设置、数据库、构建流程或其他人的计划；不扩展图型，不重新实现走线器。只提交本计划和 P，不部署或推送。

## 3. Repository Context

根 AGENTS.md 约束提交格式、包内测试与类型检查。CONTEXT.md、docs/adr/README.md 和 ADR 0001 未规定图表几何。遵循 docs/guides/workflow.md 与 .opencode/policy/first-principles-engineering.md 的用户优先级和独立裁决要求；本任务的流程例外原文见 §1。

## 4. Files and Evidence Read

| 依据 | 作用 | 类别 |
| --- | --- | --- |
| packages/tui/src/routes/session/index.tsx:2644,2665；src/util/rich-markdown.ts:151–163,231–249 | 助手围栏 → richMarkdown → render，提供实际列宽与原生测宽 | reachable |
| P = patches/lovely-mermaid@0.3.3.patch:145–156,565–660；根 package.json、bun.lock | Bun 交付与实际修改位置 | observed |
| node_modules/lovely-mermaid/dist 下的 index.js、fit-graph.js、bounded.js、diagrams/{flowchart,state,class,er,pie}.js | 分派、图模型、标签及条形布局 | reachable |
| 同包 layout.js:792–871,1142–1170,1434–1457；labels.js:7,326 | 原生摆放、直连、28 列截断和遇到占用即停的边标签 | observed |
| packages/tui/test/util/mermaid-width.test.ts:32,97,146,154,199,355,385 及 §18 复测 | 九型、循环重复标签、宽字素、超宽与显式换行 | observed |

## 5. Current Behavior

固定基线的受限图只要有边标签、基数或自环就可能走 stacked。即使线只跨上下两个相邻框，它也先占框内行、出左边再从左边进入。短饼图标签的自然宽度被当成可用空间，四列的「成功」在 80 列也被拆行。

## 6. Supported Input Domain and Reachability

围栏助手正文经 §4 的实际入口提供宽度和测量方法。flowchart、state、class、ER 共用图模型；只有进入 stacked 的图需要本次逐线决定。pie 经 parsePie 到 bars。其他四种图、未知输入、无宽度调用、宿主原文及预算路径均维持原约定。

## 7. Required Invariants

- I1：普通相邻框可直接连接；不能因单条关系把整个主链绑到左侧。
- I2：保留所有标签、方向、箭头、关系基数和强制换行。一个间隙最多一个直连，不能把其他关系覆盖或合并。
- I3：短标签、条形和百分比有空间时同行，窄屏保留原折行。
- I4：仅一个生产补丁和本计划，生产增删合计 ≤64，生产 hunk ≤12 且各自不净增。按用户后续授权允许一处逐线判断，不增加具名变量、状态机、开关或新渲染器。须满足 Gate 或 Guard、同一审计员合审及正常钩子。

## 8. First Divergence and Root Cause

I1 在 stacked 入端口时偏离：无条件占用侧端口，导致本可直走的边占两行且绕行。I2 不能靠把整图交给原库修复：原生共享箭头和 placeLabel 的遇占用停止、28 列上限会折损信息。I3 在 bars 取 min 时偏离，混合了可用空间和自然需求。TUI 渲染节点不是这两个问题的源头。

## 9. Responsibility and Seam

P 内 fit-graph.js 持有实际一列框的上下顺序和侧栏空间；按相邻框间隙做决定，不能拿声明先后当作拓扑。bounded.js 拥有饼图列宽计算。测试从 render(source,{maxWidth}) 观察输出；不改解析、外部 API 或配置。

## 10. Single Approved Primary-Path Design

1. 保留基线 fitGraph 分派、LR 主链和桥线、组代理、分带及区间起点排序。只在 stacked 原有端口分配中按边检查相邻框间隙；同一起点维持输入顺序。
2. ports 保留侧端口和该框下方间隙的单一文字与箭头。源端继续保留原有排版行，防止短边移走后，同框长标签与节点内容交错。普通纵向、无组、无分区、相邻单向实线箭头，当前间隙可用、无硬断点且本边文字不超过已有标注栏时直连。已占用的间隙不覆盖。其余沿用独立端口。
3. 标签和箭头分别以 edgeLabel 和 edge 写入上框下方空行，按源目标位置选择 ▼ 或 ▲。标签起点 x + floor(w/2) - 1 - 标签宽；x 已含侧栏及线道，框宽至少 4，因此不侵入侧线。绘框时设置标签样式及链接，逐框清空。
4. 饼图先扣条、后缀、间隔，再用自然宽与可用宽中较小者确定条形列；沿用原窄屏判断。

## 11. Secondary and Replacement Path Inventory

原生、横向主链与桥线、分组、独立端口和分带均为既有主路径。直连是用户批准的同一画布内逐线分配；无宽度、不可绘原文为原有兼容路径。新增失败转成功、重试、异常处理、诊断与备用分支均为零，占比 0%。

## 12. Workaround Deletion and Replacement

撤销 R1 对 fitGraph 的整图判定和 LR 删除。取消基线对每条边都登记两个侧端口的做法；保留长标签、冲突、跨层及特殊端点的原通道。移除饼图短标签挤占一整行的错误判断。

## 13. Forward Traceability

| 要求 | 路径与改动 | 行为验证 |
| --- | --- | --- |
| I1 | P stacked 相邻框间隙 | §18 A |
| I2 | P 端口互斥、基线桥线和既有标签折行 | §18 B |
| I3 | P bars 标签宽度 | §18 C |
| I4 | P 及本计划 | §18 D、§24、提交钩子 |

## 14. Reverse Traceability

| 概念 | 对应要求和旧实现缺口 |
| --- | --- |
| 保留侧线预算，推迟分配；同间隙单一占用 | I1/I2：原端口只能绕左，整图改道会丢信息 |
| 上下箭头随端点顺序、先写间隙再画框 | I2：预声明目标和双向关系不能靠固定向下箭头表达，框上存在样式及链接 |
| 饼图先算可用宽度 | I3：短标签不能表明可用空间小 |
| 两个补丁模块的索引更新 | I4：Bun 交付必须与加载文件一致 |

## 15. File-Level Change Plan

P 修改两个模块，共一个生产文件。docs/plans/mermaid-native-routing-cleanup.md 为唯一新增文档。无测试或生成文件改动。

## 16. TDD Behavior Slices

用户授权追溯式合审：A、C 是 HEAD 可红的公开行为，B 是保持性验证和 R1 回归复现。没有新增测试代码；不将假想的纯删除实验算作 HEAD 红灯。

## 17. Comments

没有新增注释。

## 18. Verification

- A：packages/tui 内用 bun --eval 调用真实 render。TD `/move → 取 ID → 一致？`，下接「是→继续」「否→拒绝」，列宽 40/80/120。基线 0 个 ▼；要求恢复三条直连和一条独立侧线，保留四箭头及全部字。
- B：同三宽度，预声明 A 后先写 B→A 再写 A→|yes|B；类图 A 向 B/C 的源基数 1/2；LR 实虚平行边；双自环；预声明 B 后 A→|是|B；同目标 ok/no；先和后中间有 br 的标签。核对文字、方向、总箭头数及宽度。R1 已复现首轮反例，原始裁决见 §24。
- C：成功 80、失败 20，基线四行，检查两行和全部标签百分比。
- D：packages/tui 运行 `bun test ./test/util/mermaid-width.test.ts ./test/cli/cmd/tui/session-message-render.test.tsx ./test/util/text-budget.test.ts --timeout 30000` 和 `bun typecheck`。根目录 `bun script/guard/gate.ts stop --files patches/lovely-mermaid@0.3.3.patch,docs/plans/mermaid-native-routing-cleanup.md`。正常提交执行暂存区钩子。

## 19. Diff Budget

固定基线 496e3979a59fc557b80b26202c389c451144ec44。生产改动限 64 行、最多 12 个默认 Git hunk，每个 hunk 不净增；计划独立成文。P 的实际 Git blob 为 4b899c4c34ed580f29929ea1462312d90c0cba77。

## 20. Real Risks and Open Decisions

### Open Decisions Requiring the User

待联合审计判定是否放行。

### Follow-up

| 事项 | 依据 | 基线行为 | 来源 |
| --- | --- | --- | --- |
| 专用分区、分组、跨层和多行标注保留独立线，可能仍用左侧空间 | §10 的物理间隙 | 原有侧端口 | R1 |

### Rejected Speculation

不推定所有边都能走一列，不改未知语法，不依赖特定节点名或配置，不以本地抽样代替所有图的证明。

## 21. Audit Contract

依 §1 授权，沿用原审计员全范围合审本计划及实际实现，须 No blocking findings、APPROVE 与 Gate/Guard，通过后仅提交本计划及 P。

## 22. Revision Delta and Plan Audit Record

R1：整图分派及 LR 删除被拒。R2：恢复原分派及 LR 桥线，解决 B-01、B-02、N-01；B-03、B-04、B-05 阻塞。R3：去除额外排序和最长标签参与直连判定，保留实际间隙互斥，文字与箭头分别绘制。§10、19、22–24 同步修订，N-02 交接按实际补丁标识。

## 23. Implementation Evidence

§15、§19 为实际文件和生产改动；§18 A–C 为原始反馈与行为复核；路径见 §11。未重编发行二进制或部署。Windows 安装目录的换行符与补丁不同，普通逆检有换行差异，忽略行尾空白差异的逆检通过。

R3 实测：27 组公开断言、混合标签和 styled 角色检查通过。40 列 ok 和 go 均直连，后面 30 位数字保留；回边在前时先占间隙，yes 仍独立可见。长短混排保持原文字，三文件 114 项及类型通过。Gate 规则与联合审计记录见 §24。此前测试曾发现节点名穿插长标签，保留源行后已修正。

## 24. Implementation Audit Record

| Round | Revision | Scope | Blocking | Non-blocking | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | plan + implementation, full | B-01、B-02、B-03 | N-01 | BLOCK | ses_d5dcf2e86ffePzq67fbqq7WNQE |

### 第一次联合审计原文

## Blocking findings

### B-01 原生布局会丢失短标签和关系基数

- **Violated invariant:** I2；用户明确要求“不允许丢掉任何标签，不允许丢掉任何的字”。
- **Evidence class:** reachable
- **Producer and execution path:** Mermaid 围栏 → `renderMermaid` → `render` → `fitGraph` → `layoutCanvas` → `routeForward` → `placeLabel`。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:583,622–631`；`node_modules/lovely-mermaid/dist/layout.js:816–834,1142–1176,1193–1218,1434–1456`；`node_modules/lovely-mermaid/dist/diagrams/class.js:159–174,250–265`。
- **Canonical-plan evidence:** §7 I2、§10 第 1 项、§14、§18 B。
- **Responsibility owner:** `fitGraph` 的布局分派。
- **Concrete behavioral consequence:** 以下两个合法输入均满足新分派条件，却会进入无法完整保留文字的原生路径。

  ```text
  flowchart TD
  A
  B --> A
  A -->|yes| B
  ```

  节点顺序为 A、B，原生排名将 A 放在上层。先绘制的回边占用 B 上方、中心右侧第一列，正好是随后 `yes` 的起笔位置。`placeLabel` 遇到占用立即停止，整个 `yes` 消失。

  ```text
  classDiagram
  A "1" --> B
  A "2" --> C
  ```

  两条关系目标不同、文字均不足六列，进入原生布局。两个源端基数均写入 A 下方相同的位置，后一个基数无法写入。

- **Pre-R1 baseline behavior on the same path:** 两个输入均由既有 `lanes` 和独立端口绘制，文字分别占行，保留 `yes`、`1` 和 `2`。
- **Minimal correction direction:** 收回无法证明文字完整性的原生分派范围，复用既有独立端口，不继续叠加碰撞判断。

### B-02 移除 LR 桥线后，平行边及重复自环丢失独立关系

- **Violated invariant:** I2，保留关系及连接语义。
- **Evidence class:** reachable
- **Producer and execution path:** `parseGraph` → `Graph.pushEdge` → `fitGraph` → `layoutCanvas` → `routeForwardLr` / `routeSelf`。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:583–598,622,634–655`；`node_modules/lovely-mermaid/dist/graph.js:129–135`；`node_modules/lovely-mermaid/dist/layout.js:698–716,819–821,1221–1241,1304–1327`。
- **Canonical-plan evidence:** §7 I2、§10 第 2 项、§12、§18 B。
- **Responsibility owner:** `fitGraph` 对横向布局和自环的分派。
- **Concrete behavioral consequence:** 例如：

  ```text
  flowchart LR
  A --> B
  A -.-> B
  ```

  两条边均无文字，新实现排除了原来的横向桥线路径，也没有进入独立端口。原生布局将两条边绘制在相同单元格，两个箭头合为一个。类似地，`A --> A` 与 `A -.-> A` 会在同一组自环坐标上重复绘制。

- **Pre-R1 baseline behavior on the same path:** 上述 LR 输入由主链和底部桥线分别绘制两条连接；重复自环由 `lanes` 分配独立端口。两种输入均能区分两条关系。
- **Minimal correction direction:** 删除特殊绘制逻辑时保留原有关系完整性，不能将原生共享端口无法表达的多条关系直接合并。

### B-03 将新增路由规则压缩到已有条件行，违反用户明确的减法约束

- **Violated invariant:** I4 及 §1 用户原文“改写可以，但不要引入新的逻辑”。
- **Evidence class:** contracted
- **Producer and execution path:** 所有受限宽度普通图进入 `fitGraph` 后执行新增的边筛选、顺序判断、六列折行判定及目标去重。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:583–584,622`。
- **Canonical-plan evidence:** §1 第 33–41 行、§10 第 1 项、§14、§19。
- **Responsibility owner:** `fitGraph` 及 R1 的设计规格。
- **Concrete behavioral consequence:** 原有布尔判断被替换成新的分类算法：

  ```js
  paths.some(e => e.from >= e.to || layout.wrap(caption(e), 6).length > 1)
      || new Set(paths.map(e => e.to)).size < paths.length
  ```

  其中节点索引比较、六列阈值和目标集合去重都是新增决策。它们还会继续造成用户要求消除的绕路。例如：

  ```text
  flowchart TD
  B
  A -->|是| B
  ```

  仅仅提前声明 B，便使 `from >= to` 成立，整图仍然走左侧通道。节点声明顺序并不决定实际拓扑方向，原生 `computeRanks` 已经负责排名。

- **Pre-R1 baseline behavior on the same path:** 原实现按是否存在标签、基数或自环选择布局，没有上述三个判定维度。该例原来也绕路，R1 没有解决这一属于明确需求范围的问题。
- **Minimal correction direction:** 删除新增的启发式分类，按照用户授权的原生恢复范围做减法；若现有路径无法同时满足直连与全文保留，应交由用户决定约束取舍。

## Non-blocking findings

**N-01 — 验证记录不能独立证明全部行为。**

`docs/plans/mermaid-native-routing-cleanup.md:151,160–164,198–199` 中，B 项部分红灯描述的是假设删除保护后的结果。应将这部分标为保持性检查或设计实验，与真实基线失败区分。字符计数也不能证明每条关系及其归属正确。

合审本身已有用户明确授权，`Approved revision: none` 不单独构成此次流程的阻塞项。

## Follow-up

既有长标签、分组及超宽画布仍使用受限布局。基线已有这些行为，本次没有发现需要额外扩大生产修改范围的独立理由。

## Rejected speculation

- 不要求重写原生布局器、增加状态机、增加配置或在绘制失败后重试。
- 不将所有侧向连接一概判为错误。回边、跨层连接和有实际空间冲突的连接可以需要独立通道。
- 不将其他未关联的工作树修改归入本次审计。

## Requirement and traceability coverage

已核对 R1、固定基线、两个实际文件及完整差异。

| 验收项 | 审计结果 |
|---|---|
| 基线 `496e3979a59fc557b80b26202c389c451144ec44` | 一致 |
| 补丁及计划 Git blob | 两个均与交接值一致 |
| I1 普通主链恢复直连 | 部分满足，见 B-03 |
| I2 全部文字及关系保留 | 不满足，见 B-01、B-02 |
| I3 饼图短标签同行 | 源码检查通过 |
| I4 生产修改不超过 64 行 | 通过，新增 14、删除 33，共 47 行 |
| I4 每个 hunk 净增不超过零 | 通过，17 个零上下文 hunk 全部符合 |
| I4 不引入新逻辑 | 不满足，见 B-03 |
| `git diff --check` | 通过 |
| 补丁反向应用检查 | 通过 |
| 安装包对应 `bounded.js`、`fit-graph.js` 哈希 | 与补丁一致 |

**原始绕路问题的原因已确认：** 本仓库给插件增加的 `fitGraph` 受限布局分派，只要出现标签就提前选择左侧独立通道。TUI 负责传递宽度和呈现结果。原插件自身已经具备纵向直连能力，同时原生标签绘制也确实存在占用即停及 28 列截断的限制。

饼图修改位于 `patches/lovely-mermaid@0.3.3.patch:148–149`，调整了已有空间计算次序，保留窄屏处理。按 80 列输入计算，预期呈现为：

```text
成功  ████████████████░░░░  80%
失败  ████░░░░░░░░░░░░░░░░  20%
```

以上为源码推导示意。本次只读审计未独立执行 Bun 测试及类型检查，计划所述通过数量未作为独立验证结果采信。

## Primary-path and fallback verdict

没有发现新增的失败后重试、异常吞掉或备用成功路径，新增诊断路径占比为零。

原生布局、横向专用布局、独立端口和宽度分带均为既有路径。问题集中在 R1 改写后的分派条件：它既无法保证选择原生路径后文字与关系完整，也没有消除所有不必要的侧绕。

**Primary-path verdict: BLOCK**

## Code quality verdict

LR 中心坐标、桥线及边框接头等代码删除完整；饼图修改局部且直接；没有新增依赖、公开接口、具名变量或状态机。

但 `fitGraph:622` 将多项新决策压入一行。净减 19 行满足行数预算，新增路由判断仍违反用户对逻辑增量的限制。

**Code quality verdict: BLOCK**

## Release verdict

**BLOCK**

本次为 R1 计划与实施的联合全范围审计。阻塞项为 **B-01、B-02、B-03**，非阻塞记录项为 **N-01**。

当前版本不得按审计通过提交。只读审计未修改文件、索引或创建提交。

### 复核

同一 Bun 进程构建方式见 §18，改用审计样例、80 列。与固定基线对比：回边先画时 yes 消失；类图两条源端基数由 1、2 变为仅 1；平行边与双自环各从两个箭头变为一个。预声明 B 样例两版均绕左。确认阻塞，保持未批准。§16 B 的直接删除对照仅为设计实验，§18 的三次 yes、长标签和 LR 图为保持性检查；只有 A、C 为实际基线红灯。

### 第二轮联合审计原文（R2，ses_d5dcf2e86ffePzq67fbqq7WNQE）

## Blocking findings

### B-03 逐线判断之外仍引入了新的路由决策

- **Violated invariant:** I4；原始需求明确禁止新增逻辑。
- **Evidence class:** contracted
- **Producer and execution path:** `fitGraph` → `lanes` → `stacked`。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:712–734`。
- **Canonical-plan evidence:** §1、§7 I4、§10 第 1–2 项、§22。
- **Responsibility owner:** `stacked` 的线路分配。
- **Concrete behavioral consequence:** R1 的六列阈值和目标去重已经撤销，但 R2 增加了新的排序优先级、间隙占用状态以及基于整图最长标签的直连限制。即使按照计划中记录的“一处必要的逐线判断”评估，整图最长标签限制也超出了单条线路自身的碰撞判断。
- **Pre-R1 baseline behavior on the same path:** 原来按区间起点排序，所有边登记独立侧端口，没有当前位置的直连分类和优先级规则。
- **Round basis:** unresolved prior。
- **Minimal correction direction:** 收敛到必要的逐线判定，删除与当前线路实际可用空间无关的额外决策。

### B-04 一条长标签仍然能够迫使所有短标签绕左

- **Violated invariant:** I1，“不能因单条关系把整个主链绑到左侧”。
- **Evidence class:** reachable
- **Producer and execution path:** Mermaid TD 围栏 → `fitGraph` → `lanes` → `stacked` → `routes.filter`。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:583,625,720–733`；`node_modules/lovely-mermaid/dist/bounded.js:18–26`。
- **Canonical-plan evidence:** §7 I1、§10 第 2 项、§18 A、§23。
- **Responsibility owner:** `stacked` 的直连资格判断。
- **Concrete behavioral consequence:** 在 40 列下，以下输入可以触发：

  ```text
  flowchart TD
  A -->|ok| B
  B -->|go| C
  C -->|123456789012345678901234567890| D
  ```

  三条相邻边的通道数为 2，`gutter = 4`，`available = 36`，`space = 18`。最长标签为 30 列，因此所有带字边都不满足 `labels + 2 <= space`，包括只有两列的 `ok` 和 `go`。

  下面是按源码推导的走线示意，省略框内留白：

  ```text
  R2 当前                     应保留的直连

      ┌───┐                    ┌───┐
  ┌───┤ A │                    │ A │
  │   └───┘                    └───┘
  │ ok                        ok ▼
  │   ┌───┐                    ┌───┐
  └──▶│ B │                    │ B │
  ┌───┤   │                    └───┘
  │   └───┘                   go ▼
  │ go                         ┌───┐
  │   ┌───┐                ┌───┤ C │
  └──▶│ C │                │   └───┘
      └───┘                │ 长标签折行
                            │   ┌───┐
                            └──▶│ D │
                                └───┘
  ```

  前两条关系的间隙互不冲突，第三条长标签却让前两条一起绕行。

- **Pre-R1 baseline behavior on the same path:** 同样全部走左侧；该问题属于原始需求明确要求修复的场景。
- **Round basis:** introduced by delta；strict class。
- **Minimal correction direction:** 让相邻短边依照自身可用空间确定直连，同时保持既有长标签独立折行，并复测现有混排用例。

### B-05 直连文字丢失既有 `edgeLabel` 语义

- **Violated invariant:** I2 及既有渲染输出契约。
- **Evidence class:** contracted
- **Producer and execution path:** `stacked` → `drawText` → `Canvas.toLines()` → `render(...).styled`。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:728,763,777`；`node_modules/lovely-mermaid/dist/types.d.ts:2–19,35–36`；`node_modules/lovely-mermaid/dist/canvas.js:217–259,291–299`。
- **Canonical-plan evidence:** §9、§10 第 3 项、§11。
- **Responsibility owner:** `stacked` 的直连文本绘制。
- **Concrete behavioral consequence:** 输入 `flowchart TD` 下的 `A -->|yes| B`，R2 将 `yes ▼` 整体作为 `edge` 写入画布。既有公开类型明确区分连接线与箭头 `edge`、连接线文字 `edgeLabel`。现在读取 `styled` 的消费者无法从该关系取得原有标签角色。当前 TUI 使用 `plain`，所以纯文本检查无法发现这一回归。
- **Pre-R1 baseline behavior on the same path:** 文字通过 `drawText(..., 'edgeLabel')` 绘制，箭头单独使用 `edge`。
- **Round basis:** introduced by delta。
- **Minimal correction direction:** 直连复用现有文字与箭头的角色划分，保持公开输出语义。

## Non-blocking findings

**N-01 已解决。** R2 §16 已将基线红灯、保持性验证和 R1 回归复现区分开来。

**N-02 交接补丁标识需要统一。** 交接 diff 的目标 blob 前缀为 `5d116a825bd`，实际工作树和计划 §19 均为 `deb2a074344`。本轮以实际工作树为审计对象，实际变更内容与计划对应。

## Follow-up

分组图、成员分区、跨层连接和多行标注继续走独立侧端口，属于基线既有行为。未要求为这些图另建布局器。

## Rejected speculation

- 不要求把全部图交给原生布局。R1 已证明原生共享端口存在实际文字和关系损失。
- 不要求增加碰撞检测状态机、绘制失败重试或新的配置。
- 不将不同 Git 上下文产生的 hunk 拆分方式直接认定为超预算。默认上下文的六个生产 hunk 均未净增。

## Requirement and traceability coverage

本轮重新检查了固定基线、R2 全文、实际生产差异、图解析与布局、画布输出、TUI 消费入口及相关测试。

| 验收项 | 复核结果 |
|---|---|
| R1 B-01 短标签和关系基数丢失 | 已解决，恢复原有独立端口 |
| R1 B-02 平行边与重复自环合并 | 已解决，恢复 LR 桥线及自环路径 |
| R1 B-03 新增路由逻辑 | 未完全解决 |
| R1 N-01 验证分类 | 已解决 |
| 普通相邻框直连 | 部分满足，见 B-04 |
| 文字角色及输出契约 | 不满足，见 B-05 |
| 饼图短标签同行 | 源码检查通过 |
| 生产文件 | 1 个 |
| 计划文件 | 1 个 |
| 生产增删 | +32/-32，合计 **64 行** |
| 默认生产 hunk | **6 个**，均净增 0 |
| 零上下文 hunk | 8 个 |
| `git diff --check` | 通过 |
| 安装包两个目标模块哈希 | 与补丁索引一致 |
| 普通补丁逆向检查 | 失败，存在换行差异 |
| 忽略空白差异的逆向检查 | 通过 |

本次实际审计对象：

- 计划：`4077827fd893e85a1ad7938492325835ebf0663d`
- 生产补丁：`deb2a07434457534f706f87d17019a5a59b683c8`
- 固定基线：`496e3979a59fc557b80b26202c389c451144ec44`

计划 §23 记录的 114 项测试、类型检查及 Gate stop 结果，本轮未独立执行，不能将该记录等同于独立复测通过。

## Primary-path and fallback verdict

R2 恢复既有 `fitGraph` 分派，在 `stacked` 内部处理直连，责任位置比 R1 更准确。未发现新增失败重试、备用成功路径或异常吞掉行为，新增诊断路径占比为零。

当前主要问题是逐线决定仍受整图最长标签控制。

**Primary-path verdict: BLOCK**

## Code quality verdict

文件数、总增删行数及默认 hunk 数均符合预算。没有新增依赖、独立渲染器或状态机。

新增全局标签限制和直连文本角色变化仍需处理。生产修改已经用满 64 行，后续修改应在现有预算内收敛。

**Code quality verdict: BLOCK**

## Release verdict

**BLOCK**

R2 第二轮联合全范围审计：

- 已解决：B-01、B-02、N-01。
- 仍阻塞：B-03。
- 本轮新增阻塞：B-04、B-05。
- 非阻塞记录：N-02。

当前版本不予提交放行。依据仓库审计轮次规则，实施审计还剩一次常规完整复核机会。

本轮只读，未修改文件、索引或创建提交。

### 第三轮联合审计原文（R3，ses_d5dcf2e86ffePzq67fbqq7WNQE）

## Blocking findings

### B-03 新增逐线分派的授权范围仍需确认

- **Violated invariant:** I4，原始需求明确禁止引入新的判断逻辑。
- **Evidence class:** contracted
- **Producer and execution path:** `fitGraph` → `lanes` → `stacked` → `routes.filter` → 间隙绘制。
- **Source evidence:** `patches/lovely-mermaid@0.3.3.patch:712–734,762–767`。
- **Canonical-plan evidence:** `docs/plans/mermaid-native-routing-cleanup.md:29–41,51–55,90,102–104`。
- **Responsibility owner:** `stacked` 的端口分配。
- **Concrete behavioral consequence:** R3 已删除 R2 的额外排序优先级和全局最长标签限制，剩余实现仍引入了逐线条件判断、间隙占用记录及直接绘制逻辑。计划记录了后续允许逐线判断的答复，但本轮没有独立于该计划及后续交接内容的原始授权依据，无法据此解除最初明确的禁止新增逻辑约束。
- **Pre-R1 baseline behavior on the same path:** 每条边统一登记两个侧端口，不存在直连分类及间隙占用判断。
- **Round basis:** unresolved prior。
- **Minimal correction direction:** 核实用户对这一处必要逐线判断的明确授权；若授权成立，R3 已消除上一轮指出的额外路由决策，无须继续扩展实现。

## Non-blocking findings

- **N-01 已解决。** 基线失败与保持性验证已经分开记录。
- **N-02 已解决。** 实际生产补丁、计划 §19 和本轮交接的 Git blob 一致。
- **N-03 验证记录待补齐。** R3 §23 引用 §24 的 Gate 记录，但当前 §24 仍是前两轮审计记录。本次不能独立确认 R3 的 Gate 执行结果。

## Follow-up

分组、成员分区、特殊箭头和多行标签继续沿用既有独立端口。它们在基线上已有相同处理，本轮不要求额外重写。

## Rejected speculation

- 不要求新增碰撞检测器、状态机或备用渲染器。
- 不要求撤销现有长标签折行保护。
- 不把保留源端排版行单独判为缺陷。现有混排用例提供了保留该行为的具体理由。
- 不因个人代码风格偏好阻塞 `Object.assign` 或现有数组方法的使用。

## Requirement and traceability coverage

R3 已完成相对固定基线的全范围复核，覆盖计划、全部生产差异、实际安装模块、解析入口、端口分配、画布输出以及相关测试。

### 历次问题

| 编号 | R3 复核结果 |
|---|---|
| B-01 短标签及源端基数丢失 | 已解决 |
| B-02 平行边和重复自环合并 | 已解决 |
| B-03 新增判断逻辑 | 额外技术判断已撤销，授权范围待确认 |
| B-04 长标签迫使短标签全部绕行 | 已解决 |
| B-05 直连文字丢失 `edgeLabel` 角色 | 已解决 |

B-04 的原始反例中，R3 已改为检查当前边的文字宽度。40 列时，`ok` 和 `go` 分别满足直连条件，后面的 30 位数字继续走独立侧线。

对应的走线示意如下：

```text
        ┌─────┐
        │  A  │
        └─────┘
        ok ▼
        ┌─────┐
        │  B  │
        └─────┘
        go ▼
        ┌─────┐
        │  C  │
  ┌─────┤     │
  │     └─────┘
  │ 长标签折行
  │     ┌─────┐
  └────▶│  D  │
        └─────┘
```

B-05 也已修正。`patches/lovely-mermaid@0.3.3.patch:763–764` 将标签和箭头分别绘制为 `edgeLabel`、`edge`，符合公开角色契约。

### 实际改动预算

| 项目 | 实际结果 | 限制 |
|---|---:|---:|
| 生产文件 | 1 | 1 |
| 计划文件 | 1 | 1 |
| 文件合计 | **2** | ≤2 |
| 生产新增 | 31 行 | |
| 生产删除 | 31 行 | |
| 生产增删合计 | **62 行** | ≤64 |
| 默认 Git hunk | **6 个** | ≤12 |
| 每个 hunk 净增 | **0 行** | ≤0 |

- 固定基线：`496e3979a59fc557b80b26202c389c451144ec44`
- 生产补丁：`4b899c4c34ed580f29929ea1462312d90c0cba77`
- R3 计划：`9b5f4279aac733896f59c55f5f22690966c7dd0d`

`git diff --check` 通过。忽略空白差异的补丁逆向检查通过。安装包两个目标模块的哈希均与补丁索引一致。

## Primary-path and fallback verdict

R3 保留了原有图形分派、LR 桥线、分带和特殊关系处理。在同一个 `stacked` 画布内分配直连或侧端口，没有发现新增的失败重试、备用渲染路径或异常恢复分支。

原始绕路产生于仓库补丁无条件登记侧端口。R3 已在该责任位置处理问题。

**本轮没有发现新的路由行为阻塞项。**

## Code quality verdict

生产差异满足文件数、行数、hunk 数及逐 hunk 不净增的限制。没有新增依赖、配置、独立函数或状态机。

R2 的额外排序规则已删除，直连条件已收敛到当前线路及实际间隙。饼图改动继续复用原有宽度计算和折行行为。

剩余 B-03 是原始修改权限与当前实现之间的确认问题，不要求继续增加代码。

## Release verdict

**BLOCK**

R3 第三轮联合全范围审计，技术回归问题 B-01、B-02、B-04、B-05 均已解决。B-03 保留为需要用户确认的开放决定。

按照仓库规定，三轮常规实施审计已用完。当前不得按已获批准提交，也不应继续自行扩大修改范围。

本轮只读，未修改文件或创建提交。计划记录的 114 项测试、类型检查及 Gate 结果未在本轮独立复跑。

### 授权与验证凭据（N-03）

本会话 question 工具返回原文：

> User has answered your questions: "上面的目标图符合你的意思吗？我检查时发现补丁文件已经回到提交前的基线版本，只剩审计计划。是否以当前基线继续，允许一处必要的逐线判断：普通线直走，只有会撞线、盖字的线才绕行？"="按图进行，同时我再问一点，你修改大概需要修改多少个文件，生产文件的话，需要大概修改多少行，以及多少HUNK。". You can now continue with the user's answers in mind.

本地只读检索（part.id、time_created、答复与问题匹配）：`prt_2a240291e0015yFY1GixbaSRbH 1798018443550 true true`。

§18 D 的 Gate stop 返回 0，本次输出：

```text
[gate] ✓ 规则检查  本会话 2 个文件  20.8s
[gate] ✓ 选测试  静态依赖图 · 2 个文件  22.0s
[gate] – 测试  packages/cli · 全量  本地不跑全量，转交 preflight
[gate] – 测试  packages/opencode · 全量  本地不跑全量，转交 preflight
[gate] – 测试  packages/tui · 全量  本地不跑全量，转交 preflight
```

包内三文件 114 pass / 0 fail，27 组断言及两个短标签独立直连、edgeLabel 检查通过，类型检查退出码 0。

### 第三轮同轮复议最终裁决（R3，ses_d5dcf2e86ffePzq67fbqq7WNQE）

## Blocking findings

No blocking findings.

**B-03 撤销。** 已执行一次限定范围的只读 SQLite 查询，独立核实指定记录 `prt_2a240291e0015yFY1GixbaSRbH`。

| 核实项目 | 结果 |
|---|---|
| 工具类型为 `question` | 匹配 |
| 原始问题与用户答复组成的完整问答对 | 逐字匹配 |
| 包含外围提示文字的整个输出字符串 | 未完全匹配 |

数据库记录确认用户对“一处必要的逐线判断”的提问明确答复“按图进行”。外围提示文字的差异不影响该授权的有效性。

R3 已移除额外排序优先级及全局最长标签限制，现有逐线判断符合上述授权范围。原阻塞依据消除。

## Non-blocking findings

- **N-01：已解决。** 验证分类已更正。
- **N-02：已解决。** 生产补丁标识一致。
- **N-03：已解决。** `docs/plans/mermaid-native-routing-cleanup.md:623–641` 已补录授权依据、Gate stop 退出码及验证结果。Gate 规则检查通过，全量测试按既有流程转交 preflight。

## Follow-up

分组、成员分区、跨层关系及多行标签继续使用既有独立端口，不要求在本次修改中进一步扩展。

## Rejected speculation

无需增加碰撞检测器、状态机、备用渲染器或其他自适应机制。已核实的逐线判断授权不涉及扩大本次生产修改范围。

## Requirement and traceability coverage

本次复议沿用第三轮完整审计范围，生产差异未发生变化。

| 验收项 | 最终裁决 |
|---|---|
| B-01 短标签及关系基数保留 | 已解决 |
| B-02 平行边及重复自环保留 | 已解决 |
| B-03 逐线判断授权 | 已核实，撤销阻塞 |
| B-04 长短标签独立判断 | 已解决 |
| B-05 `edgeLabel` 角色保留 | 已解决 |
| I1 普通相邻框直连 | 通过 |
| I2 文字、方向及箭头保留 | 通过 |
| I3 饼图短标签同行 | 通过 |
| I4 修改预算及授权范围 | 通过 |

实际修改规模：

- 生产文件：**1 个**
- 计划文件：**1 个**
- 生产增删：**+31/-31，合计 62 行**
- 默认 Git hunk：**6 个**
- 每个 hunk 净增：**0 行**

## Primary-path and fallback verdict

**APPROVE**

在既有 `stacked` 端口分配位置处理直连，保留原有特殊关系及折行路径。未发现新增备用成功路径、失败重试或异常恢复机制。

## Code quality verdict

**APPROVE**

符合本次修改范围、代码预算和已核实的逐线判断授权。无需进一步修改生产代码。

## Release verdict

**APPROVE**

R3 计划与实现联合全范围审计，第三轮同轮复议最终放行。

- Canonical plan：`docs/plans/mermaid-native-routing-cleanup.md`
- Revision：`R3`
- Baseline：`496e3979a59fc557b80b26202c389c451144ec44`
- Production blob：`4b899c4c34ed580f29929ea1462312d90c0cba77`
- Blocking findings：无
- Outstanding non-blocking findings：无

本裁决取代第三轮原 BLOCK 裁决，仅适用于上述 R3 及已审计的生产差异。允许主执行者记录最终裁决并按正常提交钩子提交这两个文件。

本次仅查询指定数据库记录，未修改数据库、文件或索引。测试及 Gate 未独立复跑，沿用已核对的验证记录。
