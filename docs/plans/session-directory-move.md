# Canonical Implementation Plan: 会话跨项目切换工作目录

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope (plan + implementation，用户授权单次联合审计)
>
> Requirement source: 本会话用户原文，见 §1
>
> Implementation allowed: yes
>
> Last updated: 2026-12-23

固定基线 `496e3979a59fc557b80b26202c389c451144ec44`。用户要求撤回原提交，R3 的联合复核及放行见 §24。

## 1. Verbatim Requirement

> 修改的原则是LTS加上泛化型修改。能使用更加底层、更加根源性的高泛化性的这种语义逻辑就用高泛化性的语义逻辑，不要去做这种过度的特判、特判、特判。
>
> 给我提交任务的最终状态永远是提交。

> 检查看一看说把这些内容去复用到本地的话，应该如何去进行有效的调整以及实现。也就是请注意我说了很清楚了，复用复用复用，不要造轮子，不要造轮子，不要造轮子，按照 Politei 的原则，按照 Politei 的原则，按照 Politei 的原则。不要跟我说你倾向于什么设计，不要说你倾向于什么东西，不要说你倾向于加什么状态机，不要去加额外的状态机，尚有没有实现的额外的一些派生，或者说额外的一些状态机操作，我们不要去加，不要去加，不要去加，保持克制，保持克制，保持克制。我再说一遍，我不想再强调第二遍。用户没有让你去实现的功能，请不要去额外实现。要求的就是说看这个 project 的移动性约束，还有 project ID 的自动迁移，然后还有这个相应的一个提示。就这，按照我的理解，最多就这几个，就这三个内容，做一个实现不就完了吗。然后同时这个杠 CD 也可以去实现，没问题。精准调整，精准调整，精准调整。我再说一遍，抄代码，抄代码，抄代码。你是可以，你是知道怎么抄的，抄代码，抄代码，抄代码，不要去自己复现，不要去自己去写新的代码，移植，移植，移植，保持最小试线。
>
> [guard] 仅修复本次修改引入的违规或测试失败。
>
> 是这样的，当前你不是实现了一大堆功能吗？我的理解是这样，你可以检查一下 Documents，有个 Guide，里面有个 Workflow，你按照 Workflow流程去进行一遍。我指进行一遍是这样的，你当前不是已经实现了具体的功能吗？再写一个 Plan，然后再调一个这个审计员，让他一次审计完 Plan 和实施，这是用户所授权的，你就按照这个流程走就行。就是两步法，你现在已经实现了这个代码，那你就再加一个 Plan，然后去把这个东西去完整地阐述一遍，去验证一下，简单地去验证一下，不需要再去走完整的原生逻辑，我再说一遍。然后调用一个审计员，并且告诉他说怎么怎么样。然后就这么一套流程走完就 OK，走完去进行 Commit。

> 修改的严格上限，生产文件修改数量不超过七个，修改的HUNK数量不超过二十个。
>
> OK，那我要求你手写生产代码，这个修改行数不超过180行。
>
> 按照GUARD原则以及GATE，不得新增任何的注释行。也就是相对于之前的注释行不得在任何文件发生净增。

## 2. Explicit Non-Goals

不改 Project 身份计算、全局 PWD、项目筛选策略、worktree 管理或执行器调度。不搬运上游新 API、队列或状态机；不允许借 `/cd` 跨仓搬文件。不涉及已有的其他 Plan、workflow 编辑和 Mermaid 补丁。

## 3. Repository Context

- `CONTEXT.md`、根 `AGENTS.md`：Session 保留身份和历史，执行按 Location 取服务；包内测试和类型检查。`docs/adr` 无针对本行为的决议。
- `packages/schema/AGENTS.md`：共用事件契约，新增字段允许缺省；按根指令生成两套客户端。
- `docs/guides/workflow.md`、`.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md`：以原始基线审完整 diff，隔离其他暂存内容。

## 4. Files and Evidence Read

除 §15 的实际 diff，以下是采用的证据：

| 证据 | 用途 | 类别 |
| --- | --- | --- |
| [上游 c1d2d7aba3df](https://github.com/anomalyco/opencode/commit/c1d2d7aba3df526e7e43e3f026aced36206f7362)、[v2.6.7 的 cd](https://github.com/anomalyco/opencode/blob/v2.6.7/packages/tui/src/component/prompt/index.tsx#L302-L345) | 条件化同项目检查、注册目标项目、可选事件字段、投影和测试；首页处理 | observed |
| `packages/core/src/{project.ts,git.ts,session.ts,session/sql.ts,session/execution/local.ts,session/runner/llm.ts}` | origin、根提交、global 的既有解析；项目外键；下一次 drain 的位置 | contracted |
| `packages/opencode/src/server/routes/instance/httpapi/handlers/control-plane.ts`、`packages/tui/src/{component/dialog-move-session.tsx,routes/home/session-destination.tsx}` | 既有路由、选项和首页目的地 | reachable |
| `packages/schema/src/session-goal.ts`、`packages/sdk/js/script/build.ts`、§18 的测试 | 事件类型、生成链和实际验证范围 | observed |

## 5. Current Behavior

基线 `/move` → 选已登记目录 → 可选 Git 改动 → `experimental.controlPlane.moveSession` → 先比存储的项目与目标项目 → 不同即报 `Destination directory belongs to another project`。即使取消搬文件也受此限制。原 Moved 事件和投影没有项目字段，TUI 还向模型声明项目相同。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者和已知条件 | 入口和归属 | 证据 |
| --- | --- | --- | --- |
| 已有会话，目录不同，moveChanges 缺省或 false | SDK、正常输入模式的 `/cd`、`/move` 选择不带改动 | Core 校验目标并解析项目 | observed |
| moveChanges 为 true | 原 `/move` 显式选择 | Core 只在同项目、不同 checkout 时捕获改动 | contracted |
| 首页、空参数、相对路径、`~`、含空格路径 | TUI 有参数命令；无会话时尚无可搬记录 | prompt 和既有首页目的地 | reachable |
| 缺目录、同一目录、旧事件缺 projectID | 服务调用、重选、既有持久事件 | 目录错误、同目录不改行、保留原归属 | contracted |

## 7. Required Invariants

- INV-1：同一 Session 跨项目换目录不应触发 Git 搬运；要求搬文件时保留项目边界。见 Core 迁移测试。
- INV-2：新目录、相对路径、项目、workspace 和更新时间随同一 Moved 更新；旧事件不清空归属。见投影、同步和历史快照测试。
- INV-3：`/cd` 走本地命令，已有会话共用移动与合成提示，不要求模型回答，不断言仍属同项目。首页只变更下次创建目的地。已有会话以真实 Prompt 提交到测试传输；首页未手测。
- INV-4：全局流复用 Event 的普通事件类型，保留额外同步事件；SDK 构建脚本不依赖具体业务事件名称。

## 8. First Divergence and Root Cause

INV-1 的根因是 Core 将文件搬运的同项目要求用于所有迁移，HTTP 仅转述。INV-2 从事件缺少目标项目开始，后续 SQL 和 TUI 无法表达归属变化。INV-3 的旧命令只能选择项目已知目录，提示硬编码项目相同。INV-4 的重复来自 GlobalEvent 将同一批普通事件逐项内联，造成 SDK 重复展开。

## 9. Responsibility and Seam

TUI 解析命令、展示错误和提示；服务决定目标是否可用、项目身份和 Git 边界；Schema 定义一次载荷，Projector 负责数据库行，TUI 同步器消费事件。项目身份由 `project.resolve` 唯一决定，用户不传 ID。客户端不能代替外键检查，服务不改变进程 cwd。

## 10. Single Approved Primary-Path Design

1. `/cd` 补全带空格，普通模式在创建 Session、选择模型和提交模型输入前拦截。去掉命令并 trim，空参数提示；相对会话目录解析，未取得时沿用实例目录。首页用当前目标或实例目录，调用 `path.get` 后更新原有目的地。
2. 已有会话共用原移动请求。`/cd` 固定 false；`/move` 保留文件选择。服务读取会话、解析目录、检查 `isDir`，沿上游 dev ed4b700 的做法以 `FSUtil.resolve` 的真实路径识别仓库并落库，同目录返回。跨项目拒绝只在请求携带改动时发生。原补丁应用在发布前，源清理在发布后。
3. 按原始上游提交，用 `onConflictDoNothing` 登记 Project，沿既有 `SessionEvent.Moved` 发布目标 ID、位置、相对路径与时间。非 Git 根与 `packages/opencode/src/project/project.ts` 一样使用 `/`，复用 `packages/core/src/session/path.ts` 的 `SessionPath.relative` 保留 Windows 盘符。项目登记与事件不是单一事务。保留 sessionID，未提供 workspace 时清空。下次执行从存储读取位置。
4. TUI 用同一组字段更新实时行和加载中的快照，只应用实际出现的 projectID；再次打开移动菜单优先取会话归属；新建副本的 source 同取会话目录，首页沿用 sdk.directory。`packages/server/src/handlers/project-copy.ts` 从位置取源目录，`core/src/project/copy.ts` 按项目检查登记。移动成功后共用 `synthetic`、`noReply` 的目录提示。提示失败由现有 toast 显示，不回滚已成功的移动。

## 11. Secondary and Replacement Path Inventory

| 路径 | 分类 | 结果 / 决策占比 |
| --- | --- | --- |
| `/cd`、`/move`、SDK | 同一合同入口 | 已有会话的成功迁移 100% 经同一服务 |
| 首页无 session、同目录、同项目可选 Git | 主合同分支 | 分别预选、无操作和显式搬运，无失败转成功 |
| 旧事件缺字段 | 既有兼容 | 保留 ID，无替代写入 |
| 路径错误、Git 错误、提示失败 | 诊断 | 空参数、不可用目录是输入验证；按全量生产决策计，新增独立诊断分支 0%，沿用原错误上报；运行失败不重试，不以其他路径替代；新增备用成功路径 0 |

## 12. Workaround Deletion and Replacement

移除纯移动的同项目门槛及错误的同项目提示；去掉提醒请求的静默 catch。OpenAPI 复用 Event 联合及其余成员，不再修改 SDK Build、Goal HTTP 或补全逻辑。

## 13. Forward Traceability

| 需求 | 路径 / §15 文件 | 行为验证 |
| --- | --- | --- |
| INV-1 | Core 服务、测试 | 跨项目用例及原三个 Git 用例 |
| INV-2 | Schema、生成类型、投影、sync | 链接目录落库 ID、路径与盘符，实时和延迟事件及旧事件；副本源按 create → location.project.directory → copies.create 核对，未真实创建 |
| INV-3 | prompt 三处入口 → 同一移动请求 | withPrompt 验证移动和提醒请求，首页仅人工验收项 |
| INV-4 | OpenAPI、SDK | 对比 103 个普通事件与 42 个同步事件，生成与类型检查 |

## 14. Reverse Traceability

| 概念 | 依据 | 复用与必要差异 |
| --- | --- | --- |
| 目录校验与条件化 Git | INV-1 | 自由输入绕过原目录列表，复用 FSUtil 解析链接以与实例一致，SessionPath 处理盘符；原 Git 分支保留 |
| 项目登记、事件与同步 | INV-2 | 本地 resolve 不落库；原投影与快照只能更新位置。副本若传启动目录会把新项目与旧目录配对。复用上游写法及本地 subdirectory |
| cd、命令补全和提示 | INV-3 | 复用现有命令注册、首页目的地、移动请求和提示发送 |
| 全局事件类型引用 | INV-4 | 复用公共 OpenAPI 的组件归一化，避免每个新事件都需要另加一条 SDK 构建规则 |

## 15. File-Level Change Plan

以下均为修改，相对于 `packages/`：

| 文件 | 职责 | 增/删 |
| --- | --- | --- |
| `core/src/control-plane/move-session.ts` | 目录、Git 分支、登记、发布 | 35/16 |
| `core/src/session/projector.ts` | 有字段才更新外键 | 3/0 |
| `core/test/move-session.test.ts` | 移植跨项目用例，适配本地服务 | 53/0 |
| `schema/src/session-event.ts` | 可选 ID | 2/0 |
| `client/src/generated/types.ts`、`sdk/js/src/v2/gen/types.gen.ts` | 生成合同 | 2/0、4/1060 |
| `opencode/src/server/routes/instance/httpapi/public.ts` | 复用普通事件联合 | 13/0 |
| `tui/src/component/prompt/index.tsx` | 注册、截获、项目来源、等价退出命令 | 22/2 |
| `tui/src/component/prompt/move.tsx` | 共用请求和提示、首页目的地 | 38/15 |
| `tui/src/context/sync.tsx` | 实时及快照同步 | 7/8 |
| `tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx` | 实际命令及提示载荷 | 33/0 |
| `tui/test/cli/cmd/tui/sync-live-hydration.test.tsx` | 延迟及实时归属 | 13/0 |

## 16. TDD Behavior Slices

1. 有提交仓库内的目录链接指向外部无 Git 目录。以固定 global、真实路径及含盘符的路径为期望。基线沿链接名找到源仓库，写入原项目和 `other`。独立目标的普通路径在最初测试已通过。
2. 保留原 worktree 搬运、同 checkout 不清理、嵌套目录不误删三项。
3. `withPrompt` 提交 `/cd ../other project`，验证原 ID、解析后的目标、moveChanges=false、静默提醒及文案。原实现不会发送移动请求。延迟 GET 和随后实时事件用不同项目 ID，旧事件保留原值，基线忽略新 ID。首页预选和缺参数提示未手测。

## 17. Comments

所有任务文件均无新增注释行。

## 18. Verification

R3 在 `packages/opencode` 运行 `bun typecheck` 通过；OpenAPI、全局接口和事件清单测试共 24 项通过。SDK 历史契约 1 项通过。

| 工作目录 | 命令 | 已观察结果 |
| --- | --- | --- |
| `packages/core` | `bun test --timeout 30000 test/move-session.test.ts` | 本轮 4 pass，18 断言 |
| `packages/tui` | `bun test --timeout 30000 test/cli/cmd/tui/prompt-submit-transport.test.tsx test/cli/cmd/tui/sync-live-hydration.test.tsx` | 修订后 41 pass；临时 KV 清理偶发 ENOENT，退出 0 |
| `packages/core`、`packages/tui`、`packages/schema` | `bun typecheck` | 实施阶段各自通过 |
| `packages/client`、`packages/sdk/js` | 分别 `bun run generate`、`bun ./script/build.ts` | 成功，类型增量见 §15 |
| 根 | `bun script/guard/check.ts . --files "packages/core/src/control-plane/move-session.ts,packages/core/src/session/projector.ts,packages/schema/src/session-event.ts,packages/tui/src/component/prompt/move.tsx,packages/tui/src/component/prompt/index.tsx,packages/tui/src/context/sync.tsx,packages/opencode/src/server/routes/instance/httpapi/public.ts,packages/client/src/generated/types.ts,packages/sdk/js/src/v2/gen/types.gen.ts,packages/core/test/move-session.test.ts,packages/tui/test/cli/cmd/tui/sync-live-hydration.test.tsx,packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx" --previous-baseline script/guard/baseline.json` | 0 错误，0 提示 |

## 19. Diff Budget

手写生产 7 文件、20 hunk、+120/-41，共 161 行（含提交钩子要求的表达式拆行）。测试 3 文件 +99；生成 2 文件 +6/-1060。无新表、配置、依赖包或接口端点。

## 20. Real Risks and Open Decisions

移动与通知不是原子操作。原执行器仍按 drain 开始时的 Location 工作；不承诺正在运行的工具即时切换。原 `/move` 目录选择仍按项目列举，自由路径用 `/cd`。

### Open Decisions Requiring the User

无。

### Follow-up

| 事项 | 证据与基线 | 来源 |
| --- | --- | --- |
| 已开始的执行轮次 | 沿用原 Location，新一轮才采用目标目录 | R2 |

### Rejected Speculation

不同 Git 历史无需转换；新需求没有让文件改动跨仓自动应用，也没有要求重建项目体系。

## 21. Audit Contract

按用户授权，一位独立审计员在一轮内同时审查本 Plan 和固定基线以来的全部任务 diff。核对原始范围、可达性、责任、兼容、验证、过度设计与回归。每个阻断须有证据；审批与验证只在实际 verdict 允许时记录。

## 22. Revision Delta and Plan Audit Record

R1 首次补记，联合审计见 §24。R2 修订 §7、§10–16、§18–19、§23：B-01 链接归一、B-02 副本源、B-03 全局路径、B-04 补上两个 TUI 渠道验证和 Core 路径验证。N-01 补正诊断比例。无新需求、状态或服务。

R3：按用户新上限收缩。撤销命令补全特判、Goal 修改及 SDK 构建脚本特判，在 OpenAPI 层直接复用既有普通事件类型。

## 23. Implementation Evidence

### Actual Files and Diff
§15、§19 已按固定基线重算。先前审计结论保留作历史记录。

### Red-Green Test Evidence
未先执行基线红灯；基线判定与现有实测分开记录在 §8、§16、§18。

### Verification Commands and Results
见 §18；修订后补跑 Core、两份 TUI 测试及两包类型检查，全部通过。

### Original Feedback-Loop Result
`bun test --timeout 30000 test/move-session.test.ts -t "moves a session to another project"` 在 packages/core 加入 junction 后先失败（错误的原仓库 ID、链接位置、path=other），复用真实路径后整文件通过，未动真实用户会话。

### Actual Secondary and Replacement Path Inventory
同 §11。无失败后的第二条成功路径。

### Remaining Unverified Items
真实终端交互、跨项目后实际创建副本、活动工具中途迁移和新旧服务混部未实测。

## 24. Implementation Audit Record

### R1 · ses_d5dd01b00ffe5EFzvBM0R1oASd

## Non-blocking findings

- **N-01：** Plan §11 将新增备用成功路径记为零，但未单列诊断决策占比。当前未发现超出预算的证据，属于记录补正。
- **N-02：** Plan §23 已如实记录未执行基线红灯。新增 Core 跨项目用例能够触发基线的项目不匹配错误，其断言具备基线敏感性。考虑用户授权的事后补记流程，不单独以实施顺序阻断。

## Follow-up

- **F-01：** Plan §20 记录的 SDK 既有 Guard 告警。本次 SDK 实质 diff 仅增加四处可选 `projectID`，不扩大修复既有联合类型告警。
- **F-02：** 已启动的执行轮次继续沿原 Location 运行，属于既有执行器语义，不要求本次增加中途切换机制。

## Release verdict

| 审计对象 | 轮次 | 结论 | 阻断项 |
|---|---|---|---|
| `docs/plans/session-directory-move.md` R1 | Plan 1/6 | **BLOCK** | B-01、B-02、B-03、B-04 |
| 固定基线以来的完整任务 diff | Implementation 1/3 | **BLOCK** | B-01、B-02、B-03、B-04 |

当前不满足 `verified` 和 Commit 门禁。修订同一份 Plan，记录 Revision Delta，解决上述阻断后按原始需求进行全范围复审。

### R2

ses_d5dd01b00ffe5EFzvBM0R1oASd

## Blocking findings

No blocking findings.

R1 的四项阻断均已解决。本轮按固定基线重新审计完整 Plan R2 和全部 13 个任务文件的实际 diff。

## Non-blocking findings

- **N-01：** `docs/plans/session-directory-move.md:90` 的 `1/3` 统计仅覆盖 `/cd` 的三个输入分支，未按工程政策要求的完整生产决策面计算。空参数拒绝属于输入校验，现有实现未发现超预算的诊断路径。属于记录口径修正。
- **N-02：** R1 未先执行基线红灯的情况已如实保留。R2 补充了链接目录失败记录及修正后的验证结果，新增测试能检出原始基线的行为差异。
- **N-03：** Plan §24 保留了 R1 的阻断编号及放行结论，建议同时保留原有非阻断项和 Follow-up 的分类记录，满足审计记录完整性要求。

以上均为非阻断记录事项。

## Follow-up

- **F-01：** SDK 既有联合类型 Guard 告警维持原分类，不扩大本次修复范围。
- **F-02：** 已启动的执行轮次继续沿原 Location 运行，维持现有执行器合同，不增加中途切换机制。

## Rejected speculation

- 无需增加迁移状态机、重试队列或额外回滚机制。
- 无需跨仓搬运 Git 改动。
- 无需为旧 Moved 事件增加数据库回填。
- 无需调整项目身份算法、项目筛选策略及执行器调度。

## Requirement and traceability coverage

### R1 阻断复核

| 编号 | 复核证据 | 结论 |
|---|---|---|
| B-01 链接目录归属 | `packages/core/src/control-plane/move-session.ts:92-98` 复用 FSUtil 的真实路径解析；`packages/core/test/move-session.test.ts:164-213` 验证链接目标的实际目录及项目归属 | 已解决 |
| B-02 新建副本源目录 | `packages/tui/src/component/prompt/move.tsx:30-43,117-123` 传入当前会话目录；与 `packages/server/src/handlers/project-copy.ts:19-20` 的源位置解析一致 | 已解决 |
| B-03 Windows 全局路径 | `packages/core/src/control-plane/move-session.ts:120-133` 复用非 Git 全局根及 `SessionPath.relative`；迁移测试断言持久化路径 | 已解决 |
| B-04 行为验证 | `packages/tui/test/cli/cmd/tui/prompt-submit-transport.test.tsx:124-154` 验证命令和提醒载荷；`packages/tui/test/cli/cmd/tui/sync-live-hydration.test.tsx:459-482` 验证延迟、实时及旧事件归属 | 已解决 |

### 原始需求覆盖

| 需求 | 审计结果 |
|---|---|
| 放宽项目移动约束 | 通过。纯目录移动允许跨项目。 |
| 保留 Git 搬运边界 | 通过。`moveChanges` 为真时保留项目一致性检查。 |
| projectID 自动迁移 | 通过。项目登记、事件、SQL 投影、实时同步及加载中快照贯通。 |
| 对应提示 | 通过。复用现有 `promptAsync`、`synthetic`、`noReply`，移除固定同项目描述。 |
| `/cd` | 通过。复用已有命令补全、移动服务及首页目的地。 |
| 最小移植 | 通过。R2 的修正复用现有目录与路径实现，未引入额外状态机、服务或接口。 |
| Guard 修改边界 | 通过。未发现借本次修改扩大既有问题的修复范围。 |

R2 相对 R1 增加的生产逻辑均直接对应原阻断，撤回其中的真实路径解析、副本源目录或全局路径修正会重新引入对应问题。新增测试复用了已有测试入口。

## Primary-path and fallback verdict

**APPROVE**

已有会话的 `/cd`、`/move` 和 SDK 请求共用同一条移动服务路径：

`MoveSession → Project.resolve → ProjectTable 登记 → SessionEvent.Moved → Projector / TUI Sync`

首页预选目录属于无会话时的合同分支。旧事件缺少项目字段时保留原归属。移动失败和提醒失败沿现有错误展示路径处理。

未发现新增备用成功路径、重复项目解析算法或额外状态机。

## Code quality verdict

**APPROVE**

- Schema 可选字段与两套生成类型一致。
- 项目投影保留旧事件兼容性。
- 原有 Git 搬运、应用及清理顺序保持不变。
- 新增测试观察实际服务、持久化结果和传输载荷，未削弱原有断言。
- 已独立执行固定基线的 `git diff --check`，通过，仅出现换行格式提示。

Plan §18、§23 记录 Core 4 项测试通过、TUI 41 项测试通过，以及相应类型检查和生成结果。本轮只读审计已核对测试源码及行为敏感性，未独立重跑 Bun 命令。

## Release verdict

| 审计对象 | 轮次 | 结论 |
|---|---|---|
| `docs/plans/session-directory-move.md` R2 | Plan 2/6 | **APPROVE** |
| 基于 `496e3979a59fc557b80b26202c389c451144ec44` 的完整任务 diff | Implementation 2/3 | **APPROVE** |

**No blocking findings.**

本次放行仅适用于当前 R2 及已审计的完整实现 diff。主执行方可按 Workflow 记录联合审计结论、更新为 `verified`，随后仅提交本任务的 13 个修改文件和 Canonical Plan。

剩余未实测项为真实终端交互、跨项目后实际创建副本、活动工具中途迁移及新旧服务混部。上述事项不阻断本次用户授权的定向验证与放行。

### R3 · ses_d5dd01b00ffe5EFzvBM0R1oASd

## Blocking findings

No blocking findings.

R3 方案与实际实施均通过本轮全范围联合复核。R1 的四项阻断保持解决，R3 的修改未重新引入这些问题。

## Non-blocking findings

- **N-04：** `docs/plans/session-directory-move.md:19-31` 已记录文件数、Hunk、代码行数和注释约束，建议补齐后续需求中的 LTS、泛化修改原则及最终提交要求原文，保持需求记录完整。
- **N-05：** Plan §18、§23 未单列 R3 新涉及的 `packages/opencode` 包类型检查结果。现有生成结果及事件联合比对支持本次契约修改，建议补充对应验证记录。

## Follow-up

- **F-02：** 已启动的执行轮次继续使用原 Location，下一轮执行采用迁移后的目录。维持既有执行器语义。

R2 的 F-01 涉及 SDK 重复展开产生的 Guard 告警。R3 已改为复用普通事件联合，相关重复定义从生成结果中移除。

## Rejected speculation

不要求新增迁移状态机、重试机制、跨仓 Git 搬运、执行器调度逻辑或旧事件回填任务。

不要求为各个业务事件额外编写 SDK 生成特判。

## Requirement and traceability coverage

| 审计项 | 独立复核结果 |
|---|---|
| 项目移动约束 | 通过。`packages/core/src/control-plane/move-session.ts:87-108` 仅在携带改动时检查项目边界。 |
| Project ID 自动迁移 | 通过。目标项目登记、Moved 事件、SQL 投影和 TUI 同步保持贯通。 |
| 链接目录与 Windows 路径 | 通过。复用 FSUtil 和 SessionPath，保留 R2 已解决的目录身份及盘符语义。 |
| 移动后的项目副本 | 通过。`packages/tui/src/routes/session/index.tsx:284-288,1805` 提供当前会话 Location，`packages/tui/src/component/prompt/index.tsx:231-235` 将其传给移动逻辑。 |
| `/cd` | 通过。复用现有命令分发及 Prompt 写入能力，撤销独立补全特判。 |
| 移动提示 | 通过。沿用 `promptAsync`、`synthetic` 和 `noReply`，不再固定声明项目相同。 |
| 事件类型复用 | 通过。普通事件复用 Event 联合，额外同步事件保留。 |
| 最小修改 | 通过。撤销 Goal HTTP 修改和命令补全特判，未新增状态机、配置、依赖或端点。 |

### 修改预算复核

以 `496e3979a59fc557b80b26202c389c451144ec44` 为固定基线，独立统计实际 Git diff：

| 手写生产文件 | Hunk | 新增 | 删除 |
|---|---:|---:|---:|
| Core `move-session.ts` | 5 | 35 | 16 |
| Core `projector.ts` | 1 | 3 | 0 |
| Server `public.ts` | 1 | 11 | 0 |
| Schema `session-event.ts` | 2 | 2 | 0 |
| TUI `prompt/index.tsx` | 3 | 22 | 2 |
| TUI `prompt/move.tsx` | 4 | 38 | 15 |
| TUI `context/sync.tsx` | 4 | 7 | 8 |
| **合计** | **20** | **118** | **41** |

按 Plan §19 的手写生产代码口径：

- **生产文件：7/7。**
- **生产 Hunk：20/20。**
- **生产修改行数：159/180**，包含新增与删除。
- **新增注释行：0。** 各任务文件均无注释净增。

另外，三个测试文件合计 4 个 Hunk，两个生成文件合计 6 个 Hunk，新增 Plan 为 1 个 Hunk。全部任务文件合计 31 个 Hunk，手写生产代码为其中 20 个。

### R3 新增 OpenAPI 修改复核

`packages/opencode/src/server/routes/instance/httpapi/api.ts:35-46` 与 `groups/global.ts:36-49` 的普通事件来自相同的 `EventManifest.Latest`，并共同包含 `InstanceDisposed`。

`packages/opencode/src/server/routes/instance/httpapi/public.ts:223-236` 在公共契约归一化阶段复用这一事件联合。

已独立比对固定基线中删除的内联事件与当前生成类型：

- 103 个普通事件均有对应成员。
- 42 个同步事件成员保留。
- 排除重复联合字面量、等价类型引用及本次新增的可选 `projectID` 后，未发现普通事件字段差异。
- SDK 构建脚本没有任务相关修改。

该修改复用了共同的事件契约，没有增加按业务事件名称处理的生成规则。

## Primary-path and fallback verdict

**APPROVE**

已有会话继续共用唯一迁移路径：

`MoveSession → Project.resolve → ProjectTable → SessionEvent.Moved → Projector / TUI Sync`

首页预选目的地、同目录返回及旧事件缺省字段属于既有合同分支。文件搬运保持显式选择和项目边界检查。

R3 使用已有 Location 传递项目副本源目录，复用公共事件联合，未引入替代成功路径。

## Code quality verdict

**APPROVE**

- 既有测试断言保持完整，新增测试覆盖跨项目迁移、目录链接、静默提示、实时及延迟事件同步。
- 原有 Goal 业务逻辑保持不变。
- 未新增类型逃逸、注释行、额外状态或独立 SDK 特判。
- 独立执行固定基线的 `git diff --check` 通过，仅出现换行格式提示。

Plan §18 记录 Core 4 项测试、TUI 41 项测试通过，Guard 0 错误、0 提示。本轮独立核对了实际 diff、测试源码、调用链和生成契约，未重新执行 Bun 测试及类型检查。

## Release verdict

| 审计对象 | 轮次 | 结论 |
|---|---|---|
| `docs/plans/session-directory-move.md` R3 | Plan 3/6 | **APPROVE** |
| 固定基线以来的完整任务实施 diff | Implementation 3/3 | **APPROVE** |

**No blocking findings.**

本次放行适用于当前 R3 和已审计的实际 diff。主执行方可记录联合审计结论、更新为 `verified`，并按 Workflow 隔离其他工作区修改，提交本任务的 12 个代码及生成文件和 Canonical Plan。

剩余未实测项为真实终端交互、跨项目后实际创建副本、活动工具中途迁移及新旧服务混部。
