# Canonical Implementation Plan: 工具进度与 Auto Reviewer 展示解耦

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本次会话，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-23

唯一方案。固定基线 `fbab5cee1a6368b3783bac3aea85658853692f4e`。R3 获批后用户在同一会话授权实施，目标为 `verified-implementation-and-commit`，包含本方案。

## 1. Verbatim Requirement

后续实施授权：「OK，下面请你按照这套逻辑进行相应的修改以及调整。然后请注意，你的修改与调整应该满足GUARD。」

> OK，下面你可以进行相应的 plan 的一个构建。我的要求是，你最终的生产代码的修改量不得超过 240 行，同时代码必须获得 48 行以上的净减，同时必须满足 GUARD，同时两者必须结合，同时适当避免新增任何的，或者说新增相应的类，或者模块。同时不应该出现只调用一次的 helper。我希望最终满足的标准是，Auto Reviewer和工具，两者各自的状态由各自去更新，各自去处理，不应该再去什么，工具再去保留一份审查逻辑。按理来讲，审查关不关闭，对工具不会有任何的一点进度显示的影响。也就是两者几乎要彻底解偶。也就是在TUI阶段。

> 保持高效，我希望相应的逻辑是泛化性的逻辑。你不要在这地方去给我加 gate，加限制，加 assert。我已经说得很清晰了，要求保持简洁。测试代码的修改行数不得超过 320 行。

> 保持工具调用的高效，两三个工具调研完，两三个工具调研完，然后就去两三个工具修改完，两三个工具调整 plan 什么什么的，然后就去审，就去审计 task，就几个别的工具去做完就好了，不要在地方反复去看 gate status，gate 什么东西，不要在地方去反复看东西。

> 按照我的理解就很简单，工具那个地方删除掉，它关于什么审查等等的一些显示的这状态传递。然后审查这一块删除工具那块的状态传递，就OK了，就很清晰了，不要在这地方做更多的一些什么调整的流程操作。

## 2. Explicit Non-Goals

只改变 V1 `ToolPart` 的展示写入归属。审批决定、权限路由、停等与恢复、隐藏审查会话、工具执行和节流保持原样。前端、独立的 Core V2 路径、SDK、数据库结构均不改。不开新事件通道，不增加类、文件、模块、定时器、轮询、锁、运行时断言、单次调用 helper 或客户端合并分支。

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| `AGENTS.md`、`packages/opencode/{AGENTS.md,test/AGENTS.md}` | 包内运行测试与 `bun typecheck`；沿用 Effect 和现有真实夹具，按事件同步。 |
| `CONTEXT.md`、`docs/adr/README.md` | 区分会话历史与用户当前看到的状态；现有 triage ADR 不涉及本接口。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md`、`script/guard/{check.ts,size.ts}` | 在首次产生错误状态的位置修；实际增删独立核算，不能拿 GUARD 的净增口径替代用户预算。 |
| `docs/plans/{auto-reviewer-lifecycle-simplification,shell-auto-review-input-visibility,execute-live-progress,execute-child-permission-routing}.md` | 旧任务的历史背景。当前调用路径、行为和提交范围以本次基线为准。 |

## 4. Files and Evidence Read

下文 `src/`、`test/` 相对 `packages/opencode/`。

| Evidence | Relevance | Class |
| --- | --- | --- |
| `src/permission/reviewer/service.ts:179,264,284,309,991–1092,1366–1397` | 审查开始、完成、失败、中断走同一个展示出口。它查工具表、重建输入标题和状态并写回整个 Part。 | reachable |
| `src/session/tools.ts:137–181,217–236,257–275`、`src/permission/index.ts:318–399` | 真实调用绑定、整段预审与普通子调用的区别；工具更新主动携带旧审查数据。 | reachable |
| `src/session/processor.ts:87,180,266,338–402,455–553,694–709,1053–1084` | 现有调用记录、写入顺序、进度/成功/失败/取消出口；目前实时发送后未留下当前帧。 | reachable |
| `src/session/session.ts:437,673–717`、`src/session/prompt.ts:483,752–782`、`src/session/stale-turn.ts:53`、`src/tool/code-mode.ts:265–294,398` | 持久写与临时广播分流；取消、旧会话恢复；100ms 进度。 | reachable |
| `packages/core/src/permission/{precheck.ts:274,auto.ts:73}`、`src/permission/index.ts:192–224`、`test/session/execute.test.ts:59–83,1624` | 默认 general 直接通过；真实展示测试须显式开启 strict 并进入真实审查器。 | reachable |
| `packages/schema/src/v1/{session.ts:354,706,permission.ts:73}`、`packages/core/src/permission/auto.ts:28,101` | 保留既有 Part 和绑定；现有审计事件不能独立承载工具身份、展示结果和跳转。 | contracted |
| `packages/tui/src/context/sync.tsx:619–715,1186,1237,1731`、`packages/tui/src/routes/session/index.tsx:2693,2724,2887,3983` | TUI 以同一 Part 展示两块内容。父进度读 `toolCalls`，审查行读 `autoReview`。 | reachable |
| `test/permission/reviewer-service.test.ts:594–644,1574,1758,1820`、`test/session/prompt.test.ts:3446,3625,3675`、`test/session/execute.test.ts`、`test/session/tools.test.ts` | 绑定可见性、命令展示、取消、真实进度与审查链接。 | contracted |
| `packages/tui/test/{cli/cmd/tui/session-message-render,cli/cmd/tui/sync,routes/session/auto-review-render}.test.tsx`、§8 重放 | 渲染和同步；旧快照使已显示的三项归零。 | observed |

## 5. Current Behavior

工具在 `ctx.metadata` 交付自身状态，SessionTools 读回审查字段，processor 在完成时又做一遍。另一边 Reviewer 读取 SQLite 中的工具状态，把审查结果写进旧快照后整份发布。临时进度不落盘，所以双方都试图保留对方的字段，仍会覆盖用户看见的内容。

## 6. Supported Input Domain and Reachability

| Condition | Producer / guarantee | Path / owner | Class |
| --- | --- | --- | --- |
| 同一工具已发布进度后发起审查 | Execute 内置 `fetch` 使用原调用 ID；普通工具也可在进度后 `ctx.ask` | `tools.ts:217–226` → `fetchHTTP` → `ask` → Reviewer | reachable |
| 普通嵌套工具 | `runChild` 分配独立 `parent/N` | 只更新绑定的子调用；不能误用父调用的快照 | reachable |
| 已有 pending/running 工具、无活跃执行器的直接审查 | 已有测试直接调用 reviewer；以可见 session/message 及首个匹配 call 为准 | Session 的现有持久 Part，保持已有 pending 命令展示及隐藏/终态语义 | contracted |
| 审查关闭、放行、拒绝、失败、撤销、调用完成 | 现有授权和工具生命周期 | 对相同工具事件序列比较展示，授权结果仍可决定工具是否继续 | contracted |

## 7. Required Invariants

| ID | Behavior | Evidence / verification |
| --- | --- | --- |
| A | 同一工具的输入、标题、开始时间、进度与审查开关无关；三项在审查开始、放行后仍为三项。 | 用户反馈、§8、T1 |
| B | 工具只交付工具数据，Reviewer 只交付审查数据；审查结果、风险、授权及跳转链接在后续进度和终态仍可见。审查已放行后取消工具，审查仍是已放行；审查中取消则显示审查中断。 | 用户要求、现有 prompt 与 reviewer 用例、T2、T3 |
| C | 不改变授权结果、身份、可见性、真实终态和取消。通用处理不识别 `execute`、`bash` 或其进度内容。 | §6、已有回归、T2 |
| D | 生产增删 ≤240、净减 ≥48；测试增删 ≤320；无新增运行时限制、单次 helper 或额外进度 I/O，GUARD 通过。 | §18–19 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owner | Proof |
| --- | --- | --- | --- |
| A | `processor.ts:389` 完成临时广播后，`service.ts:1040–1085` 用仅有持久数据的工具状态构造审查消息，第一次发出了过时进度。 | 后端 Session 的 ToolPart 写入 | 运行中已是 3，旧持久值是 0；重放为 `3 → 0 → 0`。 |
| B | 工具进度、完成、Reviewer 分头构造整个 metadata。 | SessionTools、Processor、Reviewer | `tools.ts:154,159`、`processor.ts:484`、`service.ts:1065`。 |
| B | `interruptedToolMetadata` 把已有裁决也改成 `aborted`。 | Session 中断收尾 | `processor.ts:87–96,512,1075`，`prompt.ts:483` 和 `stale-turn.ts:53` 复用此逻辑。 |

已在 `packages/tui` 用 `bun -e` 内存执行以下重放。`tools.$opencode.read` 按行号取基线 `sync.tsx:664–715` 和 `index.tsx:3969–3980,4308–4310,4338–4341` 的原函数，顺序拼接下列等价主体。只构造输入事件；不修改仓库，不连接真实审批。此探针验证显示结果，不替代实施时的真实后端测试。

```ts
const db = {type:"tool",id:"p",tool:"execute",state:{status:"running",input:{},metadata:{environmentID:"env",toolCalls:[]},time:{start:1}}}
const live = {...db,state:{...db.state,metadata:{...db.state.metadata,toolCalls:["read","grep","bash"].map((tool,i)=>({tool,status:i===2?"running":"completed"}))}}}
for (const source of [db,live]) {
  let seen = live
  const counts = [3]
  for (const status of ["reviewing","allowed"]) {
    const next = {...db,state:{...source.state,metadata:{...source.state.metadata,autoReview:{reviewID:"r",status}}}}
    seen = mergeLivePart(seen,next)
    counts.push(executeCalls(seen.state.metadata.toolCalls).length)
  }
  console.log(counts)
}
```

结果分别为 `[3,0,0]` 和 `[3,3,3]`。不据此断定截图当时具体调用的是 fetch。普通子审查因独立 callID 不会直接写父 Part。

## 9. Responsibility and Seam

| Concern | Owner and interface | What goes away |
| --- | --- | --- |
| 工具数据 | 工具 → 既有 `ctx.metadata` 和结果 | 工具侧不再读写 `autoReview`。 |
| 审查数据 | Reviewer → 原审查生命周期的注解 | 不查父工具表、不传 ToolPart、不改工具输入、标题、计时和进度。 |
| 同一调用的展示 | 已有 Session 写入端输出原来的 `ToolPart` | 不再让多个生产者互相拷贝；TUI 继续直接展示。 |

## 10. Single Approved Primary-Path Design

1. **删除工具侧审查搬运。** `session/tools.ts` 只传 `val.metadata`。`processor.ts` 的进度和完成使用同一处 Session 元数据组装规则：工具给出的 metadata 按现有替换语义使用，审查字段来自 Session 的当前注解。成功仍先去除临时真值字段。只在 Session 的输出处把两者放在一起，禁止把整个旧 metadata 合并到新工具结果。现有 Session 中断收尾只结束尚在 `reviewing` 的审查，保持 `TOOL_ABORTED_ERROR`；删除对已裁决状态的强制改写。工具本身的中断信息和耗时不变，`prompt` 与 `stale-turn` 继续共用这个出口。
2. **删除 Reviewer 侧工具读写。** 将 `markToolReviewing`、`markToolReviewed` 等薄封装折叠到既有多处调用的审查更新入口。Reviewer 给出既有绑定、`reviewID`、`precheck` 和本次状态/结果，继续负责审查决议、重试、审查子会话及授权。`service.ts:309` 的中断注解直接复用本文件第 34 行的 `TOOL_ABORTED_ERROR`，替换 `"reviewer interrupted"`。无论 Reviewer 或 Session 先结束进行中的审查，都得到现有 `prompt.test.ts:3676` 约定的 `"Tool execution aborted"`，不增加分支。删掉重建工具、改写 `Auto review: ...` 标题和三段输入判断。Shell 处于 pending 时已有的固定 command 来自原请求，输入选择归 Session，保留结构化输入优先、raw-only 的既有行为。
3. **复用既有 Session 写入端。** 将原绑定查询与展示注解更新收回 `session/session.ts`，作为审查开始、结论、失败、中断直接共用的操作。沿用原 first-match、可见性、终态、迟到中断语义。现有 `ToolCall` 只引用一份最近已发布的工具侧 running 数据，按调用生命周期释放，新的工具快照直接替换旧引用。记录中不保存另一份审查状态。读取数据库仍决定身份与终态；审查写入只替换注解，展示基于同一调用的当前工具数据。没有临时帧的调用本来就只有存储状态。

活跃上下文只在现有 `ctx.ask` 和 `beginExecute` 两个权限入口随调用绑定：复用 `input.processor` 的调用记录与现有 `toolPermit`，以 Effect 局部上下文向 Session 提供当前调用的进度读取与串行写入能力。仅在写注解时进入原有许可，禁止持有许可等待审批。不把执行能力塞进请求 metadata。直接审查已有持久 Part 沿用同一个查找和注解出口，无需新建处理器；绑定对象以持久查询命中的 Part 为准，不能串到别的调用。既有审查写入次数不增，进度仍通过 `publishPartProgress` 临时发布。不要新增订阅、全局注册表、锁、第二套合并器或进度重放。只在已有审查持久更新时发布一次完整当前快照，不把临时进度改为逐次落盘。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Decision |
| --- | --- | --- |
| 工具进度、审查注解、完成/失败 | 同一 Part 的不同字段和生命周期 | 保留原有交付，不互相生产数据。 |
| 直接审核现存 Part、历史格式、pending 命令 | 已交付合同 | 同一注解操作；不另起成功路径。 |
| 展示错误与权限决议隔离 | 既有诊断行为 | 保留，不能吞掉真实授权失败。 |
| 比较子调用数量、按工具名补偿、重发帧、客户端新状态 | 禁止 | 新增替代成功路径 0，新增诊断分支 0。 |

## 12. Workaround Deletion and Replacement

| Delete | Reason |
| --- | --- |
| `service.ts:991–1092,1366–1397` 中的工具卡片重建及薄包装 | Reviewer 不再维护工具状态；已有绑定查询和输入语义在 Session 只保留一份。 |
| `tools.ts:151–159` 和 `processor.ts:480–487` 各自回填审查字段 | 共享 Session 输出逻辑承担一次组合。 |
| `processor.ts:87–96` 取消工具一律更改审查结论 | Session 只收尾进行中的审查，保留已有结论和内容。 |

## 13. Forward Traceability

| Requirement | Path / file | Test |
| --- | --- | --- |
| A | `processor.ts` 当前调用进度 → `session.ts` 注解 → 原 TUI | T1、§8 |
| B | `tools.ts`、`service.ts` 两个生产者 → Session 唯一输出；`processor.ts` 中断收尾 | T1、T2、T3、原 prompt 链接和审查中取消测试 |
| C | `session.ts` 既有绑定与生命周期、`processor.ts` 结算 | T2、原 reviewer/Session 测试 |
| D | §15 全部目标路径 | §18 独立统计、GUARD、源码差异审计 |

## 14. Reverse Traceability

| Concept | Why needed |
| --- | --- |
| 同一 ToolCall 的当前工具数据引用 | A：数据库没有最新实时帧；不复制列表、不开轮询。 |
| 两个现有权限入口传入当前写入上下文 | A、C：Reviewer 只有绑定 ID，不能自行找到真实活动帧；已有许可避免另加锁。 |
| 多处共享的注解操作、进度和完成共用的 metadata 组装 | B：旧的三处整份回写彼此覆盖；原有展示格式和历史恢复需要同一处输出。 |
| 取消不改已有审查结论 | B：已放行的操作仍可能在执行中取消；目前不区分执行结束和审查结束。 |

## 15. File-Level Change Plan

| Existing file | Responsibility | 目标 + / − |
| --- | --- | --- |
| `src/permission/reviewer/service.ts` | 收窄审查写入，删除卡片及输入处理 | 约 15 / 130 |
| `src/session/tools.ts` | 删除回填，复用两个已有调用入口 | 约 4 / 6 |
| `src/session/processor.ts` | 在已有调用记录复用工具帧，统一进度与结果出口，取消时保留已有审查结论 | 约 19 / 11 |
| `src/session/session.ts` | 原绑定查询及审查注解更新归位 | 约 43 / 0 |
| `test/session/execute.test.ts`、`test/permission/reviewer-service.test.ts` | 两个现有夹具覆盖展示行为；直接审查结果可从真实 Session 读取，保留原断言含义 | 合计预计 140–240 行触及 |

## 16. TDD Behavior Slices

| Order | Red on fixed baseline | Green |
| --- | --- | --- |
| T1 | 让实际 Execute 先产生两个子调用，再由同一父绑定的内置 `fetch` 发起 AUTO。按下方顺序先收到三个子项的临时帧，再进入真实审查。基线的两次更新回到空数组。 | 在同一 `part.id` 的事件流观察本次审查的 `reviewing/allowed` 两帧，三项、参数、开始时间和工具标题均保持；无需下一个工具或轮询。对照关闭 Reviewer 时相同工具进度。 |
| T2 | 给普通运行工具一个非审查标题，审查直接覆盖为 `Auto review: ...`。 | 原标题和工具输入不变，审查行独立变化，后续工具输出和终态保留审查链接。 |
| T3 | 复用 T1：等真实 `allowed` 和本地 HTTP 请求到达，在响应返回前取消 Execute。基线把已完成裁决改成 `aborted`。 | 核对调用被中断但 `allowed`、审查 ID、结果及链接仍在；另跑已有 `cancel aborts an in-flight shell auto review` 覆盖仍在审查时才中断的情形。 |

T1/T3 用 `testEffect`、现有 Session 和真实 `PermissionReviewer.layer`，复用 `prompt.test.ts:3571` 的本地模型响应方式，提供真实审查依赖。将 `webfetch` 配为 `auto`，其他工具 `allow`，`approvals_reviewer: "auto_review"`、`auto_review.strict: true`，禁用既有夹具中返回固定决定的假 reviewer。预审的 `execute` 如进入审查，单独给出放行响应，不等待进度。用本地 HTTP 服务承接 `fetch`，不访问外网。

测试内用现有 `review` 接口包住真实实例，仅对 `request.permission === "webfetch"` 在**调用真实 review 前**等待同一父 Part 三项实时进度的 Deferred；监听在执行前注册，收到目标帧立即释放，原 Effect 上下文不变。`fetch` 的 start 在真正 `ctx.ask` 前发生，100ms 预约仍可正常发送。按这一 `request.reviewID` 区分整段预审。审批模型只给出真实决策，不用模型延迟控制首次写入。所有等待有测试超时和释放清理。关闭审查的对照用新会话、`auto_review.strict: false`、`approvals_reviewer: "user"`，规则全部 `allow`，只使用普通非敏感读取与本地 HTTP，整段预检走 general/safe 的直接放行，保持同一脚本和本地响应顺序。T1 允许响应，T3 在放行后取消。测试同步不进入生产路径。每次先红再绿，不改弱已有断言。

## 17. Comments

只有在需要说明实时帧不在数据库的原因时保留一句中文注释。

## 18. Verification

计划阶段已做 §8 内存重放与源码行区间估算。实施阶段：

| Directory | Command |
| --- | --- |
| `packages/opencode` | `bun test test/session/execute.test.ts -t "review keeps live progress"`；`bun test test/permission/reviewer-service.test.ts -t "review keeps the tool title"`；`bun test test/session/execute.test.ts -t "cancel after review keeps the decision"` |
| `packages/opencode` | `bun test test/session/execute.test.ts test/permission/reviewer-service.test.ts test/session/tools.test.ts test/permission/execute.test.ts test/tool/code-mode.test.ts`；`bun test test/session/prompt.test.ts -t "review"`；`bun typecheck` |
| `packages/tui` | `bun test test/routes/session/auto-review-render.test.tsx test/cli/cmd/tui/sync.test.tsx test/cli/cmd/tui/session-message-render.test.tsx` |
| 根目录 | `git diff --check`；`git diff --numstat fbab5cee1a6368b3783bac3aea85658853692f4e -- packages/opencode/src/permission/reviewer/service.ts packages/opencode/src/session/tools.ts packages/opencode/src/session/processor.ts packages/opencode/src/session/session.ts packages/opencode/test/session/execute.test.ts packages/opencode/test/permission/reviewer-service.test.ts` |
| 根目录 | `bun script/guard/check.ts . --files "packages/opencode/src/permission/reviewer/service.ts,packages/opencode/src/session/tools.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/session.ts,packages/opencode/test/session/execute.test.ts,packages/opencode/test/permission/reviewer-service.test.ts"` |

## 19. Diff Budget

生产 4 个现有文件目标 `+81/-147`，触及 228、净减 66。按 `git diff --numstat` 分别求和，**新增 + 删除 ≤240，删除 − 新增 ≥48，测试新增 + 删除 ≤320**。不以删无关内容、压行或把逻辑移到测试通过。方案文档独立计，不加生成文件。上述是预算分配，不是已完成的 diff。

## 20. Real Risks and Open Decisions

并发进度与审核写入复用原写入顺序；取消后的迟到结果不能重开工具。直接调用和老消息仍按原可见性取证。未证明耗时和预算前不宣称 GUARD 已过。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline | Raised |
| --- | --- | --- | --- |
| 非审查引起的重连/强制历史刷新 | `sync.tsx:1731` | 可以加载较旧的持久快照，本次不改变无审查时的重连策略。 | R1 |

### Rejected Speculation

不猜测截图的确切调用，不据此改变所有子工具的权限绑定，不给 TUI 增加 Execute 特例。

## 21. Audit Contract

独立审核原要求、完整调用路径、字段归属、实验证据及预算；不以本计划授权实施。仅计划，收到新的实施授权后才进入 TDD。

## 22. Revision Delta and Plan Audit Record

| Revision | Changes |
| --- | --- |
| R1 | 初始方案。 |
| R2 | §4、7–8、10、12–16、18–19：修正取消后篡改结论及测试时序，澄清探针记录。 |
| R3 | §10、16：中断出口复用现有错误常量，明确关闭审查对照的真实权限配置。无新生产概念。 |

| Round | Revision | Full scope | Verdict | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R1 | yes | **BLOCK — R1，全范围计划审计，第 1/6 轮。** 阻断项：**B-01、B-02**。非阻断项：**N-01**。 | `ses_d5d747fedffefBVpVEBNjUKbCn` |
| 2 | R2 | yes | **BLOCK — R2，全范围计划审计，第 2/6 轮。** 已解决：B-01、B-02、N-01。新增阻断项：**B-03**。新增非阻断项：N-02。 | `ses_d5d747fedffefBVpVEBNjUKbCn` |
| 3 | R3 | yes | No blocking findings. **APPROVE — R3，全范围计划审计，第 3/6 轮。** | `ses_d5d747fedffefBVpVEBNjUKbCn` |

R3 独立审计原文：

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无新增非阻断项。
>
> - **B-03 已解决。** R3 §10 直接复用 `packages/opencode/src/permission/reviewer/service.ts:34` 的 `TOOL_ABORTED_ERROR`。Reviewer 与 Session 无论谁先结束进行中的审查，均满足 `packages/opencode/test/session/prompt.test.ts:3676` 的错误合同。
> - **N-02 已解决。** R3 §16 明确关闭严格审查、选择用户审批并使用全部放行规则。结合 `packages/core/src/permission/auto.ts:73–80` 和 `packages/opencode/src/permission/index.ts:192–212`，所选普通读取与本地 HTTP 场景可以作为关闭 Reviewer 的真实对照。
>
> R1 的 B-01、B-02、N-01 均保持解决状态。
>
> ## Follow-up
>
> 保留 §20 已登记的非审查重连及历史刷新问题。该行为与此次展示解耦相互独立，不扩大本次范围。
>
> ## Rejected speculation
>
> 无需新增客户端合并规则、工具名特判、额外锁、轮询、进度重发或生产断言。现有调用记录、写入许可及 Session 输出接口足以承载计划中的职责。
>
> ## Requirement and traceability coverage
>
> | 原始要求 | R3 审计结果 |
> |---|---|
> | 工具进度不受审查开关影响 | 通过，§8、T1 覆盖进度回退及开关对照 |
> | 工具与 Reviewer 各自维护状态 | 通过，删除双方对彼此展示数据的维护 |
> | 审查结果、风险、授权及跳转保留 | 通过，T1、T2 和既有回归覆盖 |
> | 放行后取消工具保留审查结论 | 通过，T3 覆盖 |
> | 审查中取消保持原有语义 | 通过，两个中断出口统一错误合同 |
> | 生产修改 ≤240 行、净减 ≥48 行 | 预计 `+81/-147`，触及 228 行，净减 66 行 |
> | 测试修改 ≤320 行 | 预计触及 140–240 行 |
> | GUARD、无新增单次 helper、类或模块 | 计划约束及验证命令完整，实施阶段核验 |
>
> R3 相对 R2 仅调整中断错误常量和关闭审查的测试配置，没有增加生产状态、辅助层或分支。
>
> ## Primary-path and fallback verdict
>
> **通过。**
>
> 工具交付自身进度，Reviewer 交付审查注解，Session 负责输出同一调用的完整展示数据。该路径修复了旧持久快照覆盖实时进度的首次错误转换，同时保留现有权限、可见性、终态及历史输入合同。
>
> 新增替代成功路径为零，新增诊断分支为零。
>
> ## Release verdict
>
> **APPROVE — R3，全范围计划审计，第 3/6 轮。**
>
> - 已解决：B-01、B-02、B-03、N-01、N-02。
> - 未解决阻断项：0。
> - 未解决非阻断项：0。
>
> 本次批准仅适用于 `docs/plans/tool-review-display-ownership.md` 的 **R3**。实际代码增删、测试、类型检查及 GUARD 仍须在获得实施授权后验证。

## 23. Implementation Evidence

### Actual Files and Diff

实施前 HEAD `fc2b685194f` 对固定基线多出的 Mermaid 提交没有改动本次接口、生产或测试文件。按 §18 的 `git diff --numstat` 计算：

| 路径（相对 `packages/opencode`） | + / − | 职责 |
| --- | --- | --- |
| `src/permission/reviewer/service.ts` | 14 / 123 | 审查只交付注解；移除工具读写和输入判断。中断文案与原取消合同一致。 |
| `src/session/tools.ts` | 5 / 8 | 删除主动回填，两个权限入口传入当前执行上下文。 |
| `src/session/processor.ts` | 20 / 13 | 现有调用记录保存临时工具帧，工具进度与结算共用 `toolFrame`，中断只结束未决审查。 |
| `src/session/session.ts` | 55 / 1 | Session 统一投影审查注解，复用活动工具写许可，保留可见性、命令展示与终态规则。 |
| `test/session/execute.test.ts` | 119 / 1 | 同一父调用的审查开关对照、迟到等价声明和放行后取消。 |
| `test/permission/reviewer-service.test.ts` | 6 / 5 | 普通工具结构化输入和原始标题。 |

生产 `+94/-145`，增删 239，净减 51。测试 `+125/-6`，增删 131。计划文档另计。无新增生产文件或独立模块。

### Red-Green Test Evidence

执行目录 `packages/opencode`。T1 初次测试缺 `Database.Service`，补入真实 Database、Config 依赖；此前的夹具错误不计为红测。按 §18 目标命令：

- T1：修复前关闭审查通过、开启审查失败，实收 `toolCalls: []` 和 `title: "Auto review: general"`，预期两个已完成 glob 和一个运行中 fetch；修改后 2 pass，逐一验证同一绑定的 `reviewing` 和 `allowed`。
- T2：原先收到 `"Auto review: allowed"`，预期 `"Push branch"`；通过真实父工具审查夹具修改后 1 pass。
- T3：修改中断逻辑前，放行后取消收到 `autoReview.status: "aborted"`；修复后 1 pass，已批准结论、审查 ID、跳转和结果保留。审查中取消的原有测试继续通过。

- 首轮实现审计返工：T1 增加真实流晚到等价 `tool-call` 的顺序。等到已发三项进度再登记，登记被判重复后才放行 Reviewer。返工前 `toolCalls: []`，返工后保留全部三项。沿用原有 `unchangedTool` 判断，仅调整更新顺序。
- 同轮以原 `parentToolPartReviewFixture` 临时将 pending 的输入设为 `{command:"git status",description:"Worktree"}`。修改前丢失 `description`，改为先读取原 `state.input` 后保持两字段。`bun test test/session/execute.test.ts test/permission/reviewer-service.test.ts -t "review keeps|cancel after review|review preserves existing structured pending"` 从 4 pass / 2 fail 到 6 pass / 0 fail。基线本来就会保留结构化 pending，按 GOAL 移除该中间回归专用临时用例；保留基线会失败的迟到登记回归。

### Verification Commands and Results

以下为首轮返工后 §18 原命令输出。`packages/opencode` 的 5 文件测试：`205 pass / 0 fail / 1727 expect() calls`；`prompt.test.ts -t "review"`：`11 pass / 0 fail / 65 expect() calls`。`packages/tui` 三文件：`201 pass / 0 fail / 1382 expect() calls`，测试环境有临时 `kv.json` 缺失日志。`packages/opencode` 执行 `bun typecheck`，`tsgo --noEmit` 退出 0。

GUARD 首次报告复杂度、吞错、fixture 类型和异步清理问题。复用原有调用许可，按读取和发布拆分 Effect，展示失败返回带诊断的 Exit；测试使用强类型种子并等待服务器停止。末次仓库根执行 §18 的 `bun script/guard/check.ts . --files ...`：`[guard] files · 6 个文件 · 0 个错误 · 0 个提示`。`git diff --check` 通过。

首次提交的暂存区钩子报告 reviewer、processor、tools 三个文件的新增行平均长度超限。该次未产生提交。按原方案共用审查开始和完成的状态构造，复用两处权限调用的上下文绑定，展开当前帧读取字段。首次整理后复用同一个 reviewerSessionID 消除重复可选读取。最终 4 个生产文件的新增行平均长度依次为 52.5、73.4、60.95、59.05（reviewer、tools、processor、session）。§18 测试全部复跑：205 + 11 + 201 项通过，定向 5 项通过，类型检查、6 文件 GUARD 及空白检查均通过，工作区规模检查无命中。正常提交钩子仍须在新提交时执行。

### Original Feedback-Loop Result

`packages/tui` 中用 `bun -e` 复跑 §8，原函数与两组事件得到 `[3, 0, 0]` 和 `[3, 3, 3]`。重放只验证显示语义。实际发布行为以 T1 的真实 Execute、真实 Reviewer、本地审批模型和 HTTP 夹具的事件为证。

### Actual Secondary and Replacement Path Inventory

删除了 Reviewer 从旧快照重建整个工具状态和工具适配层回填审查字段的两处交叉写入。Session 沿用原 `ToolPart` 和现有进度/结算路径。直接审查现有持久 Part 同用一个注解操作。无新权限路径、前端规则、轮询、重试或替代成功逻辑。

### Remaining Unverified Items

未人工逐帧观察交互 TUI；以真实事件、原函数重放和 TUI 回归分段验证。§20 的非审查重连问题维持原范围。提交钩子要求整理行长，已复验，当前差异已获第三轮全范围独立审批，提交钩子由正常提交流程执行。

## 24. Implementation Audit Record

| Round | Revision | Full scope | Verdict | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R3 | yes | **BLOCK — R3，全范围实现审计，第 1/3 轮。** 未解决阻断项：**B-01、B-02**。修改量与净减预算：通过。独立测试、类型检查及 GUARD：待核验。当前交付差异不满足 `verified-implementation-and-commit` 的放行条件。 | `ses_d5d58c18dffep19DP8dzboeN7r` |
| 2 | R3 | yes | No blocking findings. **APPROVE — R3，全范围实现审计，第 2/3 轮。** | `ses_d5d58c18dffep19DP8dzboeN7r` |
| 3 | R3 | yes | No blocking findings. **APPROVE — R3，全范围实现审计，第 3/3 轮。** | `ses_d5d58c18dffep19DP8dzboeN7r` |

第三轮独立实现审计原文：

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无新增非阻断项。首轮 B-01、B-02 均保持解决状态。
>
> 本轮三个生产文件的调整符合 R3：
>
> - `service.ts:990–1007`：审查开始和完成共用 `markToolReview`，保留原有裁决及展示语义。
> - `tools.ts:112,176,231`：两个权限入口复用 `withDisplay`，未新增权限判断。
> - `processor.ts:269–275,397–400,1330–1333`：保留先判断重复登记、再更新实时帧的顺序，未引入新的状态或执行路径。
>
> ## Follow-up
>
> 保留 R3 §20 已登记的非审查重连及历史刷新问题，不扩大本次范围。
>
> ## Rejected speculation
>
> 无需增加客户端合并分支、运行时断言、额外锁或进度重发机制。
>
> ## Requirement and traceability coverage
>
> | 要求 | 独立核验结果 |
> |---|---|
> | 审查开关不影响工具进度 | 通过，覆盖关闭、开启及迟到等价登记 |
> | 工具与 Reviewer 独立维护状态 | 通过 |
> | 保留工具输入、标题、开始时间 | 通过 |
> | 保留审查裁决、授权及跳转链接 | 通过 |
> | 放行后取消、审查中取消 | 通过 |
> | 生产修改 ≤240 行 | **通过：+94/-145，合计 239 行** |
> | 生产净减 ≥48 行 | **通过：净减 51 行** |
> | 测试修改 ≤320 行 | **通过：+125/-6，合计 131 行** |
> | 无新增类、独立模块、单次调用 helper | 通过 |
> | GUARD | **通过：6 个文件，0 错误，0 提示** |
>
> 两个测试文件与上轮批准版本的 Git 对象 ID 一致。保留的回归测试能检出固定基线存在的进度回退、标题覆盖和取消后改写裁决问题。
>
> ## Primary-path and fallback verdict
>
> **通过。**
>
> 工具提交自身状态，Reviewer 提交审查注解，Session 统一输出当前调用的展示数据。首次错误转换已在 Session 写入端修复，原有授权、终态和取消路径得到保留。
>
> 本轮调整未引入替代成功路径、权限旁路或重复状态维护。
>
> ## Code quality verdict
>
> **通过。** 本轮已独立复跑 §18 全部验证命令。
>
> | 验证项 | 结果 |
> |---|---:|
> | 实时进度专项测试 | 3 pass |
> | 工具标题专项测试 | 1 pass |
> | 放行后取消专项测试 | 1 pass |
> | 后端五文件回归 | 205 pass / 0 fail |
> | Prompt 审查回归 | 11 pass / 0 fail |
> | TUI 三文件回归 | 201 pass / 0 fail |
> | `bun typecheck` | 退出码 0 |
> | GUARD | 0 错误 / 0 提示 |
> | `git diff --check` | 通过 |
>
> 独立计算四个生产文件的新增行平均长度，分别为 Reviewer 52.5、Tools 73.4、Processor 60.95、Session 59.05。
>
> 六个代码及测试文件的实际 Git 对象 ID 全部与本轮交付一致。已核对完整基线差异及 R3 方案。
>
> ## Release verdict
>
> **APPROVE — R3，全范围实现审计，第 3/3 轮。**
>
> - 已解决：B-01、B-02。
> - 未解决阻断项：0。
> - 未解决非阻断项：0。
> - 生产及测试预算：通过。
> - 独立测试、类型检查、GUARD：全部通过。
>
> 批准仅适用于本轮核验的实际交付差异。可进入审计记录、`verified` 状态更新及正常提交流程。
>
> 本轮保持只读。正式提交及提交钩子仍待执行，交互式 TUI 未人工逐帧观察。

独立实现审计原文：

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无新增非阻断项。首轮两个阻断项均已解决。
>
> - **B-01 已解决。** `packages/opencode/src/session/processor.ts:397–400` 先判断重复登记，再更新实时帧引用。等价声明不再清除已有进度。`execute.test.ts:131–143,1083–1177` 的迟到登记测试独立复跑通过。
> - **B-02 已解决。** `packages/opencode/src/session/session.ts:423–426` 直接检查原始 `state.input`，保留结构化输入优先级。独立对照基线与当前输入选择逻辑，30 组组合全部一致。
>
> ## Follow-up
>
> 保留 R3 §20 已登记的非审查重连及历史刷新问题，不扩大本次范围。
>
> ## Rejected speculation
>
> 现有调用记录、写入许可和 Session 注解出口已经满足展示职责。无需新增锁、运行时限制、客户端补偿逻辑或进度重发。
>
> ## Requirement and traceability coverage
>
> | 要求 | 独立核验结果 |
> |---|---|
> | 审查开关不影响工具进度 | 通过，覆盖关闭、开启及迟到等价登记 |
> | 工具与 Reviewer 各自维护状态 | 通过，双方交叉搬运展示状态的代码已删除 |
> | 保留工具输入、标题和开始时间 | 通过 |
> | 保留审查结果、风险、授权及跳转链接 | 通过 |
> | 放行后取消保留裁决 | 通过 |
> | 审查中取消正确终止 | 通过 |
> | 生产修改 ≤240 行 | **通过：+84/-156，合计 240 行** |
> | 生产净减 ≥48 行 | **通过：净减 72 行** |
> | 测试修改 ≤320 行 | **通过：+125/-6，合计 131 行** |
> | 无新增类、独立模块、单次调用 helper | 通过 |
> | GUARD | **通过：6 个文件，0 错误，0 提示** |
>
> 保留的回归测试能检出固定基线存在的进度回退、标题覆盖和取消后改写裁决问题。迟到登记场景同样能检出基线使用旧持久快照的问题。结构化 pending 的中间回归专用断言已撤回，原有测试断言保持完整。
>
> ## Primary-path and fallback verdict
>
> **通过。**
>
> 工具提交自身数据，Reviewer 提交审查注解，Session 统一输出当前调用的完整展示状态。两处权限入口复用原有执行上下文和写入许可，审批等待期间不占用工具写入许可。
>
> 未发现新增替代成功路径、权限旁路或重复的展示状态维护逻辑。
>
> ## Code quality verdict
>
> **通过。** 已独立执行 §18 全部验证命令。
>
> | 验证项 | 结果 |
> |---|---:|
> | 实时进度专项测试 | 3 pass |
> | 工具标题专项测试 | 1 pass |
> | 放行后取消专项测试 | 1 pass |
> | 后端五文件回归 | 205 pass / 0 fail |
> | Prompt 审查回归 | 11 pass / 0 fail |
> | TUI 三文件回归 | 201 pass / 0 fail |
> | `bun typecheck` | 退出码 0 |
> | GUARD | 0 错误 / 0 提示 |
> | `git diff --check` | 通过 |
>
> 六个代码及测试文件的实际 Git 对象 ID 均与本轮交付一致。已按固定基线重新核对全部差异及 R3 完整方案。
>
> ## Release verdict
>
> **APPROVE — R3，全范围实现审计，第 2/3 轮。**
>
> - 已解决：B-01、B-02。
> - 未解决阻断项：0。
> - 未解决非阻断项：0。
> - 生产及测试预算：通过。
> - 独立测试、类型检查、GUARD：全部通过。
>
> 批准仅适用于本轮核验的 R3 实现差异。可进入审计记录、`verified` 状态更新及正常提交流程。交互式 TUI 未人工逐帧观察，已通过真实后端事件和 TUI 回归验证。
