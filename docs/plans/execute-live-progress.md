# Canonical Implementation Plan: Execute 最新子调用进度

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope
>
> Requirement source: 会话原始反馈和随后授权，见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-23

这是唯一实施规格。固定 pre-R1 基线为 `661e14932026785a6feb33b569f20d9116534164`。编制前，相关源文件与测试均未修改。Index 中五个其他方案均不属于本任务。

**提交范围更新（2026-12-23）：** 用户明确要求「撤回提交，包括plan重新提交。」因此撤回仅含代码和回归测试的本地提交，将这两份文件与本方案一并重新提交。下文中「方案留在本地」等表述记录 R4 原提交的范围；两个已审计的代码 blob 及其合计 60 行的改动保持不变。原审计结论保留原文。

## 1. Verbatim Requirement

原始行为要求：

> 我不认为这是比较好的逻辑。按照我的理解，Execute应该实时显示对应的新的工具更新。因为按照我的理解，工具的调用的显示，那最多我们如果真的要想添加这个什么一个一个这种memo的话，也应该做的是它的更新频率是50，100，而且每一次100是必须到最新的，不能说是截流，直接把新的更新给截掉。就是节流降低的是频率，而不能说降低的是实时性时效性。看一下相应的地方，如果要调整怎么调整？注意是read only。

症状与最小改动要求：

> 听不懂。对，所以问题就是 batch命令可能20秒内就启动了，然后就跑了5秒钟，但是这5秒就一直显示read。你看一下应该怎么调整，如果按照 Paul Neatail 的方法的话，大概要调整多少好？你可以展示 diff 过展示在对话框里。

后续授权实施及提交，替代调查阶段的只读限制：

> OK，下面请你按照这套逻辑进行相应的修改以及调整。然后请注意，你的修改与调整应该满足GUARD。

随后关于静默期与 I/O 的补充：

> 与此同时，我的理解是这样的：你尽量减少不必要的一些 I/O 这种流程。就比如说之前可能没有计时器，但你现在新加一个计时器，可能就会导致一些问题。就比如说你可能之前原本是有的静默期，不需要轮询的一些时间，你现在非要去加一些这个，可能一直在轮询，所以这种逻辑可能也不是很好。你可以自己去想一想，但同时不要去过度复杂一些状态机啊这种内容，以尽量较优的逻辑设计去优秀解决这件事情。

> 不是，是这样的。如果之前静默期是零轮询的，那我们现在也最好要避免去进行以轮询的形式去进行。就是按照我的理解是，它之前不是有一个滤波吗，滤波就是可能一百毫秒以内的就滤掉了嘛。那现在我是觉得说，那我们大不了我们就说，我们滤完之后可能怎么样，就是每一次就是消息有一个类似于消息堆链那种，然后定期处理一次这种感觉，没有就不去进行轮询。

改动规模的最新要求：

> 我希望以较少的行数来解决这件事情。按照我的理解以及我的观察，你之前的修改大概是只修改了一个生产文件就能解决这些东西，而且修改的行数是大概在，修改是在40行以内。所以我希望的是你新的修改也是只修改不超过两个文件，修改的行数不超过80行，或者最好是一个文件，修改数量不超过80行，或者不超过6行也行。

> 60行

GOAL 合同指定 `<verified-implementation-and-commit>`。保留 100 毫秒窗口，首条立即、窗尾发布最新状态，绑定本次 Execute 生命周期；只在有未发更新时按需预约一次，静默期不轮询。

## 2. Explicit Non-Goals

不改变子工具执行、权限、并发、取消与超时语义，不增加常驻轮询、每项独立进度标签、Bash 标准输出、配置、持久化事件或前端补偿。终态既有完整回执不要求再发送一份临时进度。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `AGENTS.md`, `packages/opencode/AGENTS.md`, `packages/opencode/test/AGENTS.md`, `packages/codemode/AGENTS.md` | 保持工具宿主与解释器边界，采用 Effect 作用域管理，在包目录测试和类型检查，按信号同步测试。 |
| `CONTEXT.md`, `docs/adr/README.md` | 区分用户可见进度与 Session History / Model Tool Output。ADR 目录中现有 triage ADR 与本任务无关。 |
| `.opencode/policy/first-principles-engineering.md`, `.opencode/templates/canonical-plan.md`, `script/guard/README.md`, `script/guard/check.ts` | 定位责任与第一处偏差，独立审计，行为验证，运行 GUARD，保留提交 hook。 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `packages/opencode/src/tool/code-mode.ts:90,213,260,308,388` | Host / metadata 合同、窗口、hook、权限预跑与终态。 | reachable |
| `packages/codemode/src/tool-runtime.ts:744,793,830`, `packages/codemode/src/codemode.ts:62`, `packages/opencode/src/tool/execute-environments.ts:102` | 真调用开始/结束、并发和根执行的作用域及取消。 | reachable |
| `packages/opencode/src/tool/registry.ts:130`, `packages/opencode/src/session/tools.ts:148,205,236`, `packages/opencode/src/session/processor.ts:365`, `packages/opencode/src/session/session.ts:685` | 宿主入口、审查、子 Part、父 metadata 临时广播及持久化终态。 | reachable |
| `packages/schema/src/v1/session.ts:707`, `packages/opencode/src/server/routes/instance/httpapi/handlers/global.ts:42`, `packages/tui/src/context/sync.tsx:663,1187`, `packages/tui/src/routes/session/index.tsx:2690,3982` | 现有 PartProgress 穿过 transport 到 TUI 父列表；终态覆盖 running。 | reachable |
| `packages/app/src/context/server-session.ts:1124`, `packages/app/src/context/global-sync/event-reducer.ts:323`, `packages/opencode/src/acp/event.ts:108,198` | 其他现有消费者继续收到同格式进度，ACP 的进度不写入持久化 metadata。 | reachable |
| `packages/opencode/src/tool/progress.ts:13`, `packages/opencode/src/tool/shell.ts:603`, `packages/opencode/src/session/prompt.ts:1036` | Bash 已有按窗读取最新值的惯例；当前 helper 固定间隔、强制两个交付通道及 close 补发。 | reachable |
| `packages/opencode/test/tool/code-mode.test.ts:35,100,1213,1241`, `packages/opencode/test/session/execute.test.ts:764`, `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:563` | 既有真实 tool 测试 seam、回执、取消与父列表渲染。 | observed |
| 2026-12-22 Windows Bun `v1.4.4` 隔离探针，见 8、18 节 | 同一真实 `Tool.execute` 观察 baseline 红和内存候选绿。 | observed |
| 同一隔离探针加 `Clock.sleep` 计数，见第 18 节 | 单次有变合并后，保持 Bash 运行 350ms，短等待和进度帧都不增加。 | observed |

## 5. Current Behavior

```text
真实解释器解析并接纳子调用 -> onToolCallStart / onToolCallEnd
-> CodeModeTool 更新 calls[index] -> ctx.metadata(delivery: "ephemeral")
-> SessionTools / SessionProcessor -> Session.PartProgress -> SSE / TUI 父列表
```

整段预跑不带展示 hook。真实调用在获取解释器许可、通过参数验证后进 hook，再进入宿主调用。并发调用以原 index 结算。首次环境回执立即落盘，终态由既有 ToolResult 或错误回执交付。宿主的子 Part 仍独立记录，TUI 只显示父列表。100 毫秒内的真实变化已经入 `calls`，但现行窗口内 `return Effect.void` 不安排补发。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 快 `read` 后慢 `bash`，两次开始同窗 | 解释器顺序调度，前项完成后紧接下一个 | 真实 hook 有调用 index；慢宿主可以独立挂起 | `execute` → `publish` 门槛 | CodeModeTool | observed |
| 同窗多个 start/end，含并发及失败 | 解释器调用生命周期 | 现有 index 和状态映射 | 同一 `calls` 与 metadata | CodeModeTool | reachable |
| 结束、取消、权限终止、超时 | 模型脚本、host abort、解释器预算 | 根执行已负责等待宿主清理；最终成功或错误留完整回执 | `program.execute` → `onExit` / 返回结果 | Execute lease + CodeModeTool | reachable |
| 不含真实调用的脚本、只处于预审 | `prepare` / `host.begin` | 真实 hook 未触发 | 仅环境回执及现有终态 | CodeModeTool | reachable |
| 长 Bash 执行中持续没有新 start/end | 同一真实宿主调用等待完成 | 现有子工具的内部输出不调用父聚合进度 hook | 最近一次补发后，无待发工作 | CodeModeTool | observed |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | 未结束的 Execute 在首个变化时发实时进度；窗口内有变化，即使再无 hook，也要在窗口到期时送出最新状态。 | 第 1、8 节 | 首条：`streams child progress and returns the complete successful terminal state`；窗尾缺失。 |
| INV-02 | 连续活动时进度发送相隔至少 100ms，窗口按上次生成发送开始计算，新的变化不挪动截止点；只复制发送时的状态，不排队历史帧，不延迟子调用。 | 第 1 节，现行 100ms | 既有首条测试和新增行为用例。 |
| INV-03 | 终态和环境回执绕过临时节流；运行结束后没有迟到的临时帧改写回执。进度仍带 `environmentID`，不新增 SQLite 写入。 | `code-mode.ts`、Session 进度合同 | 现有成功、失败和取消恢复测试。 |
| INV-04 | 提交符合 GUARD；只提交目标代码与回归，保留 canonical plan 在本地并保留无关 index。 | GOAL、第 1 节 | Guard CLI、实际 commit hook 和提交后 Git 检查。 |
| INV-05 | 更新驱动；静默期没有轮询、重复定时或进度 I/O，一个未发窗口最多一个预约。 | 用户补充、基线静默行为、候选 `Clock` 探针 | 第 18 节的独立 I/O 测量，非新增基线回归断言。 |
| INV-06 | 完整交付提交包含一个生产文件和一个回归测试文件，增删合计不超过 60 行。Canonical plan 保留在工作区，不提交。 | 第 1 节 | 完整提交的 Git numstat。 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | 子工具写 `calls` 后，距上次广播不到 100ms 分支直接退出；没有负责窗尾的执行者。 | `CodeModeTool` 的 `publish` / `Tool.Context.metadata` | baseline 三次均在首条发布后 1.91、2.79、1.31ms 进入长 Bash stub；收到真实进入信号后再等 250ms，`beforeFinish` 均只有 `read:running`。释放 Bash 后最终返回 `read:completed`、`bash:completed`。 |

原始 feedback loop：在 `packages/opencode` 用 `bun -e $probe` 运行内存模块，使用真实 `Effect.flatMap(CodeModeTool, Tool.init)` 与内存环境 registry，替换审查、目录、工具执行宿主和 metadata 接收端，不启动模型或本地 Bash。真实脚本是 `await tools.$opencode.read({}); await tools.$opencode.bash({}); return "done"`。`read` 立即返回；`bash` 在 `invoke` 入口用 Deferred 标记开始，然后等测试释放。记录每次 `ephemeral` 的完整 `toolCalls`，等长项入口发出信号后在 250ms 内等待其 `running` 帧，始终在观察后才释放。每轮还断言 Bash 在窗口内进入；三轮均走到明确失败 `Bash started inside the window but was absent from live progress after 250ms`，退出 1。原始工具记录 `env_29e00b76c001V5rw5jjqxqvD0a`。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 汇总、发布最新 `calls` | CodeModeTool | 短间隔合并的最新聚合展示 | 首处丢发且这里持有完整调用事实 | 解释器不懂宿主 UI；Session/TUI 无从恢复未发送的聚合快照。 |
| 临时任务寿命 | CodeModeTool 的真实执行 scope | 根退出先关闭临时发布，再交终态 | 与快照生产及真实调用共用生命周期 | 不应提升为进程后台任务或借用某一个子工具的作用域。 |
| 权限、Session 交付、渲染 | 现有 host / processor / clients | 沿用原 envelope、过滤与持久边界 | 本次只改变父进度的发送时机 | 各自不碰聚合节流，也不重新判权。 |

## 10. Single Approved Primary-Path Design

```text
真实 hook -> 更新 calls[index] -> 请求发布
-> 离上次发布已满 100ms（含首条）：立即发布
-> 仍在窗口：只有一个定时发送预约；到点读取、复制并发布最新 calls
-> 真实执行退出：先关作用域，取消等待中的发送，再按原路交付终态
```

用本次 Execute 私有的 `lastProgress`（沿用单调 `performance.now()`）和待发位串接同一节流路径的两个时机。`calls` 已保存窗口中的最新聚合状态，只在发送时复制。预约先置位，截止点固定为 `lastProgress + 100`，后续 hook 只更新 `calls`。`publish("ephemeral")` 在取快照、进入 `ctx.metadata` 前同步清预约并更新时间；即使发送正在等待下游，后续变化也可预约下一窗。单次任务以 `Effect.forkIn` 绑定到执行持有的小作用域，开始运行时按固定截止点计算剩余等待（下限 0、向上取整到毫秒），避免把到达调度队列的延迟再算一遍。过窗则直接执行同一个发布 effect，保留首条在宿主开始前交付。补发完成不重排，没有新 hook 就没有新的进度定时任务或 I/O。在现有 `onExit` 前用 `Scope.close` 关停预约。保留 durable 环境回执、错误回执和最终 `toolCalls`；终态前不额外排放临时帧。

共享 `ToolProgress` 不能原样使用：它固定 50ms/1s、额外启动 durable worker、关闭时还补发两个通道，且 shell 快照版本与此处不同。复用它需要改变共享接口及两个原有使用方的约定，或塞入空的 durable 通道；本任务沿用其“发送时取最新”原则和现有 Effect API，不引入公用模式。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 即时和到期发布 | proposed | 同一 primary-contract 的时机分支 | 同一进度结果 | 1 个窗口判断，共用同一发布出口 | preserve |
| durable 环境回执、成功与错误终态 | current | 既有持久交付 | 不代替实时帧 | 不新增 | preserve |
| 预跑、子 Part / 权限、Event / TUI / ACP / App 转发 | current | diagnostic / pass-through | 各自维持既有合同 | 不新增 | preserve |
| 前端轮询、等下一次工具才补发、重复 durable worker | rejected | forbidden fallback 或无关额外开销 | 不适用 | 0 | reject |

新增 alternate success path 为零。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| 节流窗内直接 `Effect.void`，等待后续 hook 恰好赶上或最终回执 | 避免频繁事件及复制完整列表 | 窗内合并变化、到点才复制一次，实时发送不再靠后续 hook | `code-mode.ts` 的发布时间判断 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01、02 | 真 hook → 实时 metadata | `code-mode.ts` 一个待发位、同一发布出口 | `code-mode.test.ts` 的慢 Bash 回归；§18 探针在 99ms 无新帧、100ms 收到最新帧。 |
| INV-03 | scope → durable 错误或 ToolResult → Session | `code-mode.ts` 生命周期收尾；回执内容不改 | 既有首条、终态错误与取消恢复用例；§18 的实际 Execute 探针验证在 99ms 完成或取消后无计时唤醒。 |
| INV-04 | worktree → GUARD → commit hook → commit tree | 仅第 15 节文件 | Guard CLI，通过后 path-limited commit，核查原 index 条目。 |
| INV-05 | hook → 有且只有一个待发预约 → 完成后停止 | `code-mode.ts` 的同一预约路径，不增加轮询或队列 | 同一真实宿主的 I/O 探针；Bash 持续静默 350ms，`sleep` 与实时帧数量不增加。 |
| INV-06 | 固定基线到交付提交 | 第 15 节的两个代码文件，方案留本地 | 完整提交 `git show --numstat --format= HEAD`，两路径且 additions + deletions ≤ 60。 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 固定到期的一次预约、待发位及到期重取 `calls` | INV-01、02、05 | baseline 红、内存候选绿；`calls` 是既有真实状态源；350ms 静默计量 | 只有 hook 才调 `publish`，当前没有独立于后续 hook 的窗尾触发。待发位避免重复预约，无需消息队列。 |
| 每次真实执行的作用域及结束顺序 | INV-03 | host abort、超时及普通终态均可结束现有真实执行；preview 退出未补发 | 原逻辑没有后台工作，直接挂到长寿命服务会失去当前执行生命周期。 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| `packages/opencode/src/tool/code-mode.ts` | modify | 替换丢弃式节流，一次预约及一个退出清理点；留用其余调用链 | 约 25–30 行增删 |
| `packages/opencode/test/tool/code-mode.test.ts` | modify | 真实解释器和已存在的 `build` 夹具验证窗尾时间保持长项运行与两项最新状态 | 约 25–30 行新增 |
| `docs/plans/execute-live-progress.md` | local artifact only | 唯一方案、独立审计和验证记录；不进入提交 | 不计入代码交付 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | `Tool.execute` 在速读后启动慢 Bash，Bash 明确已进入宿主，但其 gate 未放行、无后续脚本工作时，应收到 Read completed 与 Bash running 的实时完整快照。 | Bash start 和 Read end 落在首条之后的同一窗口，publish 直接返回，等到 gate 放行前再无触发。 | 首条可见，下一窗有最新完整快照，无须后续 hook。随后放行，用现有返回契约收尾。 | 用户看不见当前 Bash；窗口内同时发生已完成和新启动时必须显示最新二者。 |

沿用原 `CodeModeTool` 测试的 `build` + `recordingCtx.metadata` seam。工具 stub 用进入和释放信号，测试用超时划定观察期限并在失败时释放，避免挂起。测量在窗内进入是复现前提，状态期望写字面值。既有测试负责终态、错误及取消 invariant；不增加只会在中间候选上失败的测试。

## 17. Comments

仅在定时发送处可保留一条中文注释，解释必须到点才读取 `calls`，让同窗多次变化折叠为最新快照。其余使用命名表达。

## 18. Verification

已运行 plan-stage 原始 loop（第 8 节），并用同一脚本、同一宿主 seam、在内存中替换实际 `code-mode.ts` 为候选后运行。候选 Bash 进入仍在 0.56–1.68ms，三次均在释 gate 前发送 `read:completed` 与 `bash:running`，随后返回原两个 completed，退出 0。只替换了 owner 的调度和 scope，未改工作区源码。在实际 Effect 运行时对相同候选调度片段还复核了首次即时发送和 scope 关闭时取消挂起补发（退出 0）。这些是生产宿主 seam / 生命周期隔离观察，不是端到端 TUI 验收。

在原有探针的 `execute` 子 Effect 上装饰 `Clock.Clock.sleep`，保留时钟方法，记录不大于 100ms 的定时请求；解释器原有 500ms 预跑及长执行超时不计入进度。Bash running 帧到达后，继续保持宿主 gate 关闭 350ms，记录静默前后的短睡眠请求和临时广播总数。三轮均由 `sleeps=1, frames=2` 保持为 `sleeps=1, frames=2`，退出 0；记录为环境 `env_29e00b76c001V5rw5jjqxqvD0a` 的 `verifyQuiet2`。正式实现还要用相同探针验证；此处测量既有静默契约，不能充当 baseline 缺陷的独立回归断言。

最终紧凑路线使用 `Scope.make`/`Scope.close`、毫秒向上取整，原样跑 `updatedProbe`，三次长项进入间隔为 1.65、1.64、1.30ms，仍是 `sleeps=1, frames=2`；350ms 静默后无变化，退出 0。生产工作区未改。

下面的离线探针直接调用 **真实 `CodeModeTool`**，固定 `performance.now` 与 Effect 虚拟时钟，宿主只代替工具执行和接收 metadata。固定基线输出 `AssertionError: original 100ms boundary must show Bash while blocked`、`actual: undefined`；将同一测试入口接到内存候选时，正常情形 `timers=[100], wakes=[100], frameTimes=[0,100,450]`（450 是释放 Bash 后真实完成事件），提前成功和取消均为 `timers=[100], wakes=[], frameTimes=[0]`。候选仅在 fork 的实际开始时按绝对截止点计算余量。实际实施后用同一段代码原样复跑。

在 OpenCode `execute` 运行以下命令，从仓库根定位这份方案里的唯一探针；Bun 命令的工作目录为 `packages/opencode`。

```js
const [start] = (await tools.$opencode.grep({
  path: "docs/plans", include: "execute-live-progress.md", pattern: "^```ts execute-progress-probe$",
})).matches;
const page = await tools.$opencode.read({ filePath: start.path, offset: start.line + 1, limit: 100 });
const probe = page.content.split("\n```")[0];
const root = start.path.replace(/[\\/]docs[\\/]plans[\\/]execute-live-progress\.md$/, "");
return await tools.$opencode.bash({
  workdir: root + "/packages/opencode",
  command: "$probe = @'\n" + probe + "\n'@\nbun -e $probe",
  description: "Verify Execute progress boundaries and quiet periods",
});
```

```ts execute-progress-probe
import { strict as assert } from "node:assert"
import { Agent } from "@/agent/agent"
import { CodeModeTool } from "@/tool/code-mode"
import { ExecuteEnvironments } from "@/tool/execute-environments"
import { Tool } from "@/tool/tool"
import { Truncate } from "@/tool/truncate"
import { Clock, Deferred, Duration, Effect, Fiber, Layer, Schema } from "effect"
import { TestClock } from "effect/testing"

const registry = ExecuteEnvironments.makeRegistry()
const layer = Layer.mergeAll(
  Layer.succeed(ExecuteEnvironments.Service, { use: (sessionID, id, run) => registry.use({ sessionID, directory: "/fixture" }, id, run) }),
  Layer.mock(Truncate.Service, { limits: () => Effect.succeed({ maxBytes: 50000, maxLines: 2000 }) }),
  Layer.mock(Agent.Service, { get: () => Effect.succeed({ name: "build", mode: "primary", options: {}, permission: [] }) }),
)
const latest = [{ tool: "$opencode.read", status: "completed" }, { tool: "$opencode.bash", status: "running" }]
const run = (exitEarly) => Effect.scoped(Effect.gen(function* () {
  const clock = yield* TestClock.make()
  const readStarted = yield* Deferred.make()
  const bashStarted = yield* Deferred.make()
  const finishRead = yield* Deferred.make()
  const finishBash = yield* Deferred.make()
  const timers = []
  const wakes = []
  const frames = []
  const abort = new AbortController()
  const countingClock = Object.create(clock, { sleep: { value: (duration) => {
    const durationMs = Duration.toMillis(duration)
    if (durationMs > 100) return clock.sleep(duration)
    return Effect.sync(() => timers.push(clock.currentTimeMillisUnsafe() + durationMs)).pipe(
      Effect.andThen(clock.sleep(duration)),
      Effect.tap(() => Effect.sync(() => wakes.push(clock.currentTimeMillisUnsafe()))),
    )
  } } })
  const tool = yield* Effect.flatMap(CodeModeTool, Tool.init).pipe(Effect.provide(layer))
  Object.defineProperty(performance, "now", { configurable: true, value: () => clock.currentTimeMillisUnsafe() })
  const step = (id, entered, finish) => Deferred.succeed(entered, undefined).pipe(
    Effect.andThen(Deferred.await(finish)),
    Effect.as({ title: id, output: id, metadata: {} }),
  )
  const catalog = ["read", "bash"].map(id => ({ id, path: ["$opencode", id], description: id, inputSchema: { type: "object", properties: {} }, outputSchema: Schema.String }))
  const fiber = yield* tool.execute({ code: 'await tools.$opencode.read({}); await tools.$opencode.bash({}); return "done"' }, {
    sessionID: "ses_probe", messageID: "msg_probe", callID: "call_probe", agent: "build", messages: [],
    abort: abort.signal, ask: () => Effect.void,
    codeMode: {
      catalog, signal: abort.signal, begin: () => Effect.void,
      invoke: (id) => id === "read" ? step(id, readStarted, finishRead) : step(id, bashStarted, finishBash),
    },
    metadata: ({ delivery, metadata }) => Effect.sync(() => {
      if (delivery === "ephemeral") frames.push({ time: clock.currentTimeMillisUnsafe(), calls: metadata.toolCalls })
    }),
  }).pipe(Effect.provideService(Clock.Clock, countingClock), Effect.forkScoped)
  yield* Deferred.await(readStarted)
  assert.deepEqual(frames, [{ time: 0, calls: [{ tool: "$opencode.read", status: "running" }] }])
  yield* clock.adjust(60)
  yield* Deferred.succeed(finishRead, undefined)
  yield* Deferred.await(bashStarted)
  yield* clock.adjust(39)
  assert.equal(frames.length, 1, "window must not publish early")
  if (exitEarly) {
    assert.deepEqual(timers, [100], "a one-shot timer must be pending at exit")
    if (exitEarly === "cancel") {
      abort.abort()
    } else {
      yield* Deferred.succeed(finishBash, undefined)
    }
    const exit = yield* Fiber.await(fiber)
    assert.equal(exit._tag, exitEarly === "cancel" ? "Failure" : "Success")
    yield* clock.adjust(351)
    assert.deepEqual(wakes, [])
    assert.equal(frames.length, 1)
    return { exitEarly, timers, wakes, frameTimes: frames.map(f => f.time) }
  }
  yield* clock.adjust(1)
  assert.deepEqual(frames[1], { time: 100, calls: latest }, "original 100ms boundary must show Bash while blocked")
  yield* clock.adjust(350)
  assert.deepEqual(timers, [100])
  assert.deepEqual(wakes, [100])
  assert.equal(frames.length, 2, "quiet period must not emit frames")
  yield* Deferred.succeed(finishBash, undefined)
  const result = yield* Fiber.join(fiber)
  assert.equal(result.metadata.toolCalls[1].status, "completed")
  return { timers, wakes, frameTimes: frames.map(f => f.time) }
}))
try {
  for (const exitEarly of [false, "success", "cancel"]) {
    console.log(JSON.stringify(await Effect.runPromise(run(exitEarly).pipe(Effect.timeout("10 seconds")))))
  }
} finally {
  Reflect.deleteProperty(performance, "now")
  await Effect.runPromise(registry.close())
}
```

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun test test/tool/code-mode.test.ts -t "publishes the latest child progress while the second tool is still running"` | `packages/opencode` | 先红再绿，观察实际运行中的最新聚合。 |
| `bun test test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/session/execute.test.ts` | `packages/opencode` | Execute / Session 回归，覆盖失败、取消、环境与结果交付。 |
| `bun test test/cli/cmd/tui/session-message-render.test.tsx -t "execute renders its child summary without a duplicate child tool row"` | `packages/tui` | 保持现有列表展示；实时事件时间用第一个行为测试验证。 |
| `bun typecheck` | `packages/opencode` | 生产回调、Scope 与测试边界类型。 |
| `bun script/guard/check.ts . --files "packages/opencode/src/tool/code-mode.ts,packages/opencode/test/tool/code-mode.test.ts"` | repo root | 两个提交路径的 GUARD。 |
| `git diff --check`；`bun -e $probe`（上方唯一标记块） | repo root / `packages/opencode` | 差异检查；原始问题、准确边界、持续静默、成功和取消的清理。 |
| `git diff --numstat 661e14932026785a6feb33b569f20d9116534164 -- packages/opencode/src/tool/code-mode.ts packages/opencode/test/tool/code-mode.test.ts` | repo root | 提交前核对两条目标路径，增删合计 ≤ 60。 |
| 审计成功后 `git commit --only ... -- packages/opencode/src/tool/code-mode.ts packages/opencode/test/tool/code-mode.test.ts`；`git status --short --branch`；`git show --numstat --format= HEAD` | repo root | 常规 commit hook；完整提交恰为两条路径 ≤ 60 行，无关 staged 和本地计划仍在。 |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added / modified / deleted in commit | 0 / 2 / 0 | 发送端和现有测试；本方案单独保留。 |
| Production lines | 约 25–30 行触及 | 单一调度、作用域和两个 hook。 |
| Test lines | 约 25–30 | 单一可重复行为；与生产代码合计不超过 60 行。 |
| Generated lines | 0 | 无协议改动。 |

## 20. Real Risks and Open Decisions

并发子调用共用一份列表；必须在发送时快照，且发送启动之前更新窗口/待发位，不能在异步发布返回后才解锁。提前退出只需完整终态，不能让运行帧越过它。宿主 readiness 同步避免固定睡眠代替工具进入确认。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 无 | 不适用 | 不适用 | 不适用 |

### Rejected Speculation

没有证据需要公共配置、历史帧重放、重试、额外前端 guard，或把 shell 标准输出接入父列表；这些不进入改动。

## 21. Audit Contract

独立审计员对原始完整需求、固定基线、精确 revision 重新追踪 owner 和全部受影响行为。按 policy 的 Re-audit Rounds 复审；证据必须能支持 blocker。实现审计覆盖两条交付路径全部 diff、有效红绿与原始复现、静态 GUARD、生命周期和回执不变性。未获得 exact revision 的 `No blocking findings` 和 `APPROVE` 不实施；实际 diff 未获同等实现批准不提交。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 初始 | 无 | 表中全部 |
| R2 | 1、4、6、7、10、13、14、18、22 | 纳入用户随后明确的零轮询及最小 I/O 约束，实际隔离计量；R1 审计被中断，无 verdict | 增加既有合同 INV-05 和验证，不增加文件、队列、后台循环或持久化 |
| R3 | 1、7、10、13、15、18、19、22 | 纳入最新 60 行约束；用紧凑作用域退出路径复跑原始场景和静默计数 | 增加交付约束 INV-06，保留两个代码文件 |
| R4 | 7、10、13、15、18、19、21、22 | B-01：固定截止点，不延后；B-02：同真实宿主虚拟时间探针，校验正常、提前成功与取消；B-03：计划不提交，按提交全范围复核 | 不增加代码路径；加强同一节流路径的截止点和验收。 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 中断的调用 | R1 | 未完成 | 未返回 | 未返回 | 用户中断，无 verdict | `ses_d61fc27b0ffeGggZWNoMR45w6c` |
| 1 | R3 | yes | B-01、B-02、B-03 | 无 | **BLOCK — R3 全范围计划审计。** 修订后重新审计，再进入实施。 | `ses_d61f6fdc2ffeCIQu7As9sLQHb2` |
| 2 | R4 | yes | No blocking findings. | 无。 | **APPROVE — 仅批准 R4 全范围计划。** 记录本轮独立审计后可按 R4 实施；提交仍须通过实现验证和独立实现审计。 | `ses_d61f6fdc2ffeCIQu7As9sLQHb2` |

R4 独立 verdict 原文：

> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> 无。
>
> ## Rejected speculation
>
> 现有 `PartProgress` 通道已能把 Execute 的最新快照送到 TUI，无需前端补偿、历史队列或常驻轮询。
>
> ## Requirement and traceability coverage
>
> - **B-01 已解决。** [R4 §10](docs/plans/execute-live-progress.md#L120) 将截止点固定为上次发布加 100 ms，任务开始时才计算剩余等待。§18 的探针在 99 ms 确认没有新帧，在 100 ms 确认收到 `read:completed` 和 `bash:running`。旧代码在窗内直接返回，会在后一项断言失败。
> - **B-02 已解决。** [R4 §18](docs/plans/execute-live-progress.md#L187) 提供了可提取的完整探针，通过真实 `CodeModeTool` 验证三条路径：到点交付后静默、到点前成功退出、到点前取消。提前退出的用例先确认已有预约，再越过原截止点，检查没有唤醒或迟到帧。
> - **B-03 已解决。** 方案留在本地，只提交生产文件和回归测试。验证按完整提交检查两文件、增删合计不超过 60 行，并保留 GUARD、提交钩子和无关暂存项。
>
> 本轮独立核对了源码、测试断言、探针提取和 Git 基线；未执行 Bun 探针或 GUARD。实际改动的红绿测试、GUARD、行数和提交仍须在实施阶段验证。
>
> ## Primary-path and fallback verdict
>
> 修复放在首次丢更新的 `CodeModeTool`：首条立即发，窗内有变化才预约一次，到点从同一份 `calls` 取最新快照，退出时取消预约。环境回执、终态和前端交付沿用现有路径，无新增回退。
>
> ## Release verdict
>
> **APPROVE — 仅批准 R4 全范围计划。** 记录本轮独立审计后可按 R4 实施；提交仍须通过实现验证和独立实现审计。

## 23. Implementation Evidence

### Actual Files and Diff

`packages/opencode/src/tool/code-mode.ts` +19/-9（`40908bab5f9`）：同一发布出口保留首条，单次按需预约读取 `calls`，`Scope.close` 在既有终态交付前收尾。`packages/opencode/test/tool/code-mode.test.ts` +30/-2（`a3070f678f1`）：真实 `Tool.execute` 慢项回归，由原 `build` 使用的同一 `harness` 和包内 `testEffect` 驱动。两个交付文件合计 60 行，canonical plan 单独保留在工作区。实现首轮审计后只改了测试，生产 blob 完全相同。

### Red-Green Test Evidence

在 `packages/opencode` 运行 `bun test test/tool/code-mode.test.ts -t "publishes the latest child progress while the second tool is still running"`。首个测试版本在旧实现失败 `Latest progress missing while Bash is running`，修复后通过。实施审计后的最终测试把实际 `performance.now()` 对齐 `TestClock`（测试 scope 释放时还原），先等待真实 Bash 宿主进入信号，此时虚拟时钟还未推进，再推进 100ms；宿主 `Effect.never` 和进度发布均随测试 scope 退出。临时只恢复本任务的生产文件到基线，同一测试得到 0 pass / 1 fail：期望 `probe.read:completed`、`probe.bash:running`，实收只有 `probe.read:running`。恢复同一生产 blob 后目标测试通过，收紧 metadata 回调的单行等价写法后最终全套回归包含该测试，仍通过。

### Verification Commands and Results

- `packages/opencode`: `bun test test/tool/code-mode.test.ts test/tool/code-mode-integration.test.ts test/session/execute.test.ts`，166 pass / 0 fail。`bun typecheck`，退出 0。
- `packages/tui`: `bun test test/cli/cmd/tui/session-message-render.test.tsx -t "execute renders its child summary without a duplicate child tool row"`，1 pass / 0 fail。
- 仓库根：最终 `git diff --check` 通过；`git diff --numstat HEAD -- packages/opencode/src/tool/code-mode.ts packages/opencode/test/tool/code-mode.test.ts` 为 +19/-9、+30/-2；`git hash-object` 分别为 `40908bab5f9108940a7cc6d8a34f78e7d8a2e9ab` 与 `a3070f678f1ac53d542da26379547ecfe1ee1b61`。最终测试调整后再次运行上述三个 Execute 文件（166 pass / 0 fail）、类型检查（退出 0）与 GUARD（2 个文件、0 错误、0 提示）。TUI 及原始探针的被测生产 blob 未变。
- 仓库根：`bun script/guard/check.ts . --files "packages/opencode/src/tool/code-mode.ts,packages/opencode/test/tool/code-mode.test.ts"` 初次退出 2。`script/guard/lint.ts` 快照依赖投影在解析 `node_modules/@img/sharp-libvips-linux-x64` 时收到 `ENOENT`。经用户授权，仅移除该链接及 `node_modules/@img/sharp-linux-x64` 两条指向失效临时目录的 junction。原命令复跑退出 0：2 个文件、0 个错误、0 个提示。没有修改依赖清单、锁文件或 index。

### Original Feedback-Loop Result

实际文件同真实时钟探针三轮：Bash 分别在 1.22、0.77、1.01ms 内开始；仍在运行时于 102.13、101.57、101.89ms 收到 `read:completed` + `bash:running`。终态两项均 `completed`。第 18 节虚拟时钟探针实际通过：99ms 无新帧，100ms 唤醒一次并发送最新状态，350ms 静默无额外帧/唤醒；99ms 提前成功和取消两轮，越过截止点后仍无唤醒、无迟到帧。

### Actual Secondary and Replacement Path Inventory

只保留同一发布出口的首条/到期分支，以及既有客户端转发、环境回执和终态。删除了窗内丢弃后靠下一次调用碰巧刷新这一做法。无新 fallback、轮询、进度队列、持久化和协议改动。

### Remaining Unverified Items

交互终端未人工逐帧验收；由真实宿主探针及现有 TUI 渲染测试分段验证。

### 原提交验证记录

正常 `git commit --only` 的 GUARD 暂存区检查通过。提交 `5cec034f00389a0b6bbeff3e7059e2312c013f17` 的唯一父提交是固定基线 `661e14932026785a6feb33b569f20d9116534164`。`git show --raw --numstat --no-abbrev HEAD` 确认仅两条代码路径，合计 +49/-11，两个 blob 与第三轮实现审计批准值完全一致。`git diff --cached --raw HEAD` 确认原五项暂存条目及其 blob 不变，`git status --short --branch` 确认 canonical plan 留在本地、两个交付文件无未提交改动。

重新提交时仍使用固定基线和正常 `git commit --only` 钩子，只纳入原两个代码文件与本方案。用提交树重新核对文件清单、代码 blob 和无关暂存项。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R4 | yes | B-01 回归测试没有保证 Bash 在首个 100 ms 窗口内启动；B-02 新增 Effect 回归绕过包内测试运行器 | 无。 | **BLOCK** — 仅针对 R4 与当前交付差异 `40908bab5f9` / `86d5dba58e2`。修正回归测试后重新全范围审计；当前差异不批准提交。 | `ses_d61dac1b7ffecrVQRw5hWkXnB2` |
| 2 | R4 | yes | No blocking findings. | 无。 | **BLOCK（待核验验证结果）**。本结论仅适用于 R4 和交付 blob `40908bab5f9` / `a3070f678f1`。代码无需因本轮发现返工；提交放行仍需可直接核对的命令原始输出，或授权复跑。 | `ses_d61dac1b7ffecrVQRw5hWkXnB2` |
| 3 | R4 | yes | No blocking findings. | 无。 | **APPROVE** — 仅放行 R4 下的交付 blob `40908bab5f9108940a7cc6d8a34f78e7d8a2e9ab` 和 `a3070f678f1ac53d542da26379547ecfe1ee1b61`。本轮未创建提交；提交钩子和提交树核对留待交付流程执行。 | `ses_d61dac1b7ffecrVQRw5hWkXnB2` |

第三轮独立实现 verdict 原文：

> ## Blocking findings
>
> No blocking findings.
>
> 首轮 B-01、B-02 已解决。[新增回归](packages/opencode/test/tool/code-mode.test.ts#L1241)使用包内 Effect 测试运行器，将 Bash 启动固定在首个窗口内，并在 Bash 仍运行时断言 100 ms 到点收到 `read:completed` 和 `bash:running`。
>
> ## Non-blocking findings
>
> 无。
>
> ## Follow-up
>
> 无。
>
> ## Rejected speculation
>
> 现有 `PartProgress` 通道足以把最新快照送到客户端，无需轮询、历史队列或前端补偿。
>
> ## Requirement and traceability coverage
>
> - **INV-01、02、05：** 首帧立即发送；窗内有变化才预约一次，到点从同一份 `calls` 读取最新状态。独立探针确认 100 ms 只唤醒一次，随后静默 350 ms，没有额外唤醒或进度帧。
> - **INV-03：** 环境回执和终态沿用原路径。探针确认提前成功和提前取消均撤销待发任务，越过原截止点也没有迟到帧。
> - **INV-04、06：** `diff --check` 和 GUARD 通过。两个交付文件合计 **60 行**（`+49/-11`）；本地方案和五条无关暂存项仍在。
>
> ## Primary-path and fallback verdict
>
> 修复落在首次丢弃更新的 [`CodeModeTool`](packages/opencode/src/tool/code-mode.ts#L265)。即时发送和窗尾发送共用同一出口；旧丢弃分支已移除，无新增回退路径。
>
> ## Code quality verdict
>
> 独立复跑通过：目标回归 **1/1**、Execute 相关套件 **166/166**、TUI 渲染回归 **1/1**、类型检查、R4 虚拟时钟探针及 GUARD（2 个文件、0 错误、0 提示）。TUI 以渲染回归验证，未做交互终端人工验收。
>
> ## Release verdict
>
> **APPROVE** — 仅放行 R4 下的交付 blob `40908bab5f9108940a7cc6d8a34f78e7d8a2e9ab` 和 `a3070f678f1ac53d542da26379547ecfe1ee1b61`。本轮未创建提交；提交钩子和提交树核对留待交付流程执行。
