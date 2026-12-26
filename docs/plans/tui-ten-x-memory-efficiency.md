# Canonical Implementation Plan: 精简 TUI 长会话与启动开销

> Status: verified
>
> Revision: R41
>
> Approved revision: R41
>
> Audit mode: full-scope
>
> Requirement source: §1 用户原话、会话消息 ID 与本次 GOAL generation 1
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-21

这是本任务唯一的实施说明。审计前已在工作树的改动仅是候选；
§4、§8 的对照和仓库外原型用于取证。旧批准、聊天记录和原型都不能授权实施。
当前设计从首次实施前的 Git 树写起。历史仅在 §22、§24 存档。

## 1. Verbatim Requirement

原始需求与先后调整（同一会话，按发言顺序摘录）：
`msg_24b430d570017nu0MgIJrxCxvS`、`msg_24b51f125001z80XD3zkDTkL82`、
`msg_24cd9a2c40017qb19eB1rukIXj`、`msg_24cde9a33001NbfU4Fn0IwuBpK`、
`msg_24cf89bd4001Sz6acBUfT6kn7g`、`msg_24cf8f91a001zt0fMPDniiCYyN`、
`msg_25456daa5001w696wlBLhV0lKv`、`msg_2545842df001YqTmPO5hjR6am4`、
`msg_25682c026001KT31NE8YX6wY36`、`msg_25a968b0c001yGA2gBoOOHueYS`、
`msg_25bf999e00014hWTDAT5niv3cO`、`msg_26710d911001VWUvSRbIThGmBg`、
`msg_26b4f7831001uQmaOHWdfodzFU`、`msg_26dff4b140017K2X7NfL5MqyZ4`、
`msg_26fc514e7001NKbmojad9eOobQ`、`msg_2701a9aae0018BFuKS2tZCSxFr`、
`msg_2706df546001bK41Y6Ikmth2sK`。

> 想办法将我们的软件内存占用降低到1/10、用户体验效率提升10倍，给出你的解决方案
> 同时不要丧失一些关键的内容，就比如仍然保留用户去阅读完整300条消息的自动的一些方式，当然可以使用虚拟化等等一些内容，避免全量加载也可以。
>
> 可以自行进行相应的检查分析以及实验，不要降低用户的体验。请注意这一点，不要以牺牲用户的操作体验质量等等来去换取对应的收益。
>
> 注意我使用的主要点在TUI层面，请注意这点。不在APP或者Web等等层面。
>
> 即便达不到10倍，你达到4倍也是可以的。也就是相应的内存占用为原来的1/4，性能开销占用为原来的1/4。
>
> 注意验收口径是，我不知道LSS是什么东西，我说的是所有内存，比如说以前的这个基准内存是占用的是什么？300或者说600MB，那现在我要求它是变成150MB。
>
> 我刚刚没有告诉你说必须用150，我只是说如果以前是600，那就验收标准是150。如果以前是700，那就是多少多少多少。如果是1000，那就是250。
>
> 不要完全靠压缩来去达到对应的收益，你应该首先考虑移除掉不必要的内存占用，移除掉不必要的计算逻辑，精简，靠精简来，而不是靠压缩来。也就是靠减脂，靠精简。
>
> 要求达到两倍，至少两倍的收益，也就是1/2的占用。请你撤销，也就是撤回你的commit，重新进行相应的修改。要求1/2是验收标准。
>
> 没有让你去撤销，让你是撤回到暂存区。
>
> 算了，按1/3来。
>
> 允许允许允许。但你要保持你的收益和你代码的复杂度成正比。就是你收益按理来讲应该是避免增加复杂度。
>
> OK，那我接受说50%的成果，你可以去进行完整的GATE以及GUARD啊等等的一些测试去看一看。
>
> OK，之前是Kimi做的，下面GPT你需要重新进行相应的任务以及相进行相应检查。我需要是这样，我们最终是只能保留一个commit文件，就是只能保留一个commit，一次commit。然后如果你你进行了两次commit，你可以将其撤回到暂存区，并且重新提交。但是我希望你先撤回到暂存区，然后做完整的一件事情，去审计我们的完整方案，看是否有任何逻辑把当前的内容改复杂了，或者说改的过度修改啊等等一些内容。我认为当前的修改是整体而言效果是不错的，但是我认为相应的很多内容是没有有效实，就是过度修改或者说过度破坏性修改等等那些逻辑，或者说修改的过度防御性等等内容，我希望适当的修改保持精准精简。或者说精准，就是把那些较重的逻辑呢，看使用较优化的方法去实现，然后同时呢又不会说我实现的过重啊等等一些内容，所以你可以自行进行详细任务流程。
>
> 我没看到6.1问了什么，我认为你应该有一些相应的优化？反正我要去至少在很多层面上达到目标
>
> 与此同时，请你注意一点，你可以进行rebase一下，远端提交了一个G oGUARD Guard的一个修改，你的相应的修改调整应该去满足它。
>
> 我希望你做这么一件操作，你自己可以去把它编译一下。然后你使用独立的独立的这个数据库，独立的这个Lock，然后你进行一下各种各样的一些测试啊，等等一些东西，你自己去看一看，看看说会不会有bug，或者说引入一些新的退化，等等一些东西。你比如说你自己让它运行的时候，以一个无头的一些桌面去运行啊，然后让它去看一看，能不能说有一些各种各样的一些这个截图，或者说定时去截图，然后你去核实一下，看有没有什么任何问题。
>
> 要求你撤回相应的Commit到工作区，然后重新调整。
>
> $$
> 新增行平均长度 \leq 1.15 \times \max
> \begin{cases}
> 本次删除行平均长度\\
> 修改前整个文件平均行长\\
> 项目同类型文件平均行长
> \end{cases}
> $$

当前重新调整的直接要求，`msg_28f609e54001dpFGEFRzADo0Hz`：

> 但是有一个问题啊，你像是P0这种P0的最重要的一个东西，那它的话，它如何保证我渲染的时候，我右侧的节点数，也就是滚动条的节点数的位置是正确的呢？
>
> 所以你看一下现在的一个情况。对，我确实不接受当前基于粗略高度估算等这种实现，也就是不应该把这种操作或者说体验的退化转加给用户。然后我是这样觉得的，你可以去结合其具体的修改的这种几个修改思想啊，然后我们切换到当前的这个主工作区里面，然后去进行一个完整的一个或者说是这样的，就是你可以将这个相应的commit去撤回呀，怎么怎么样的都可以。然后你再去结合这么一套内容去进行相应的一个有效的一个调整以及分析。
>
>
> 是这样的，就是你可以，我不知道当前工作区到底是在哪。按照我的理解，当前工作区应该是已经在PR 18里面了，所以你可以结合当前的情况进行一下那个调整以及分析。具体而言，你可以先将相应的Commit内容撤回到当前工作区，然后重启相应的工作流程。

用户明确给出的决策上下文，`msg_28f61a4c7001wyrAFHmQiPGDyJ`、
`msg_28fbc8f37001rVuHHA2w4CN5il`、`msg_290a1c9860019Oj02nzrJuJTpM`，摘录：

> 但是我觉得他说直接改成一秒内才能复用，我觉得是过激了。
>
> 那如果现在的内容都已经这个复用时间都已经低于10秒了，或者说多少秒了，那我觉得就不应该再去过分地调整，因为这样会带来过多的这个磁盘 I/O 消耗。
>
> 当时我说的是什么？按照40%的一个内存降幅，我只是说，那个只是我一个非常 ideal 的一个目标，就是我希望的是说你能力所能及地对我们整体的项目的各个这种不必要的这种内存持有啊，不必要的各种的一些信息持有啊等等，就是过度的一些持有，而且可能长期而言用户进行各种操作的时候，他持有…… 就是持久性持有相对于暂时性持有，是一个过度且没有必要的一些内容，而且优化掉那些内容可能能带来较下收益的一些内容。
>
> 我觉得整体的 PR 的一个主内容，或者说基础假设就是降低不必要的 I/O，请注意这点，降低不必要的 I/O。
>
> 在这个基础上，这是基础，或者说这是 restriction，就是避免整体的 I/O 发生过多的，就是在各种使用场景下发生过多的一些增幅。
>
> 这不是你所要回答的问题，这只是给你一些上下文，方便你去进行决策以及分析。

当前 GOAL（generation 1，`session-goal-continuation`，摘录）：

> - **目标终态**：<verified-implementation-and-commit>
>
> - 跨 continuation 保持完整需求、范围和放行标准，不得缩小终态。
>
> - 默认修复 primary path 的 first divergence。禁止 A -> B -> B1/B2/B3、平行实现、catch-and-success 和临时 fallback。只有用户原文明确要求时才允许精确 rollback，且不得成为失败后的备用成功路径。
> - 必要增强可由 invariant、仓库规则、真实 compatibility、reachable safety risk 或 threat model 证明，无需逐字对应用户原句，但须归属正确 owner、保持必要范围并具备行为验证。speculative defense-in-depth 禁止。
> - 门禁只约束行为、证据、owner 和验证，不规定函数数、文件数或代码结构。采用仓库最自然、内聚且足以承载需求和必要安全性的设计。
> - 每个 production concept 必须映射到用户需求、既有 invariant、仓库规则或真实安全/兼容证据，并说明现有逻辑为何无法承载。diff 大小不能替代完整性判断。
> - 只维护一个 canonical plan；聊天摘要、旧审计和 builder 自述不构成实施授权。
> - Plan 必须以原始需求 R1 实施前的 HEAD 为固定基线，完整写出从该基线到目标所需的设计、改动、实验结果、验收标准和验证步骤，包括此前已经实施且仍保留的部分，不得遗漏任何仍然适用的内容，或只包含最近一个中间版本的变动。
> - 新增的回归断言必须能检出上述基线中实际存在的问题。中间方案修改或撤回时，一并撤回或改写依赖该方案的断言；不得为基线中不存在、仅由中间方案引入的问题保留断言。
>
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
>
> 1. 按需检查 `git status`、`git diff`、`git diff --cached` 和 `git log --oneline -10`。
> 2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。
> 3. 提交信息使用中文多行格式：`type(scope): 简短中文说明`，type 只取 `fix|feat|refactor|test|chore`，scope 使用受影响模块，后续 1 至 2 段说明原因、行为边界和避免的回归。
> 4. 不得 amend、不得 `--no-verify`、不得跳过 hook。
> 5. hook 拒绝时修复原因并创建新 commit，不得 amend 失败尝试。commit 成功后检查 `git status` 并报告 commit id。其他目标终态不得 commit。

执行口径：建在当前主线上的一次本地提交。撤回旧提交到工作区是已经完成的准备操作。
从整个程序的占用、交互和 I/O 判断收益。优先消除持续持有及重复工作；
约四成是用户说明的理想值，逐场景披露实际差距。把历史各轮数字、撤回和交付指令按时间理解。
本次重新审计按当前 GOAL 的 6 轮计划、3 轮实现执行，旧记录不授予本次实施权限。

后续用户消息 `msg_293ea3ebc001NSHIcyykluPnqQ`，附 `.git/guard/logs/测试-packages-opencode-24-个文件-静态依赖图-1.log`：

> [guard] 仅修复本次修改引入的违规或测试失败。
>
> 继续

后续会话要求（Ponytail full，实施与回复方式）：
> 保持高效
>
> The shortest working diff wins, once you know everything it must touch. A one-liner that needs decoding is not short.
> Bug fix: before you edit, grep every caller of the function you touch, then fix the root cause once in the shared code.

## 2. Explicit Non-Goals
- 不动 Web、App、桌面产品、持久历史、正式数据库、锁或真实凭据。
- 不改 SDK、服务端协议、存储、迁移、压缩、历史分页或用户的操作方式。
- 不限制 JSC 堆、不强制回收、不换 launcher、不降帧、不关闭高亮、不改依赖或 Guard。
- 不减少 300 条历史窗，不要求用户手动补载。无新增开关、用户配置、运行角色或服务。
- 不重开或改写远端 PR，不推送，不重写其他分支，不改用户禁用的工具。

## 3. Repository Context
固定参照，均可用 `git show <提交>:<文件>` 复查：

- **B**：R1 实施前 `ee6d2adabbe4917087cdce99f6034ce46ca25e8c`， 树 `1403d63c770b5048338ac9e70e4c1b2b2283dd5f`。所有新增回归以 B 判红。
- **H**：集成父级 `5aeb2134274c13ab0e780753764ac4d2553a0c11`， 树 `9cae24fccf87b482a294c0e498c72b8c8adb8240`，分支 `pr-18`，与已抓取的 `origin/dev1-smark` 一致。 `git merge-base B H` 为 B；`git log --ancestry-path B..H` 有 23 个主线提交。
- `19ca8e9b402451dbac9274dee8a08653da812f47` 是原 PR #18；父级 `928501b52`。 本地 `tui-residency` 与远端记录独立保留。`dev1-smark` 仍指向 `4a88578b6`。 单独 Shell 修复 `423a3d84d` 已在 H。原 PR 未留在当前分支历史中。
- B→H 与 §15 代码路径重叠：Prompt +16/-6，Session +189/-120， Session 测试 +338/-20，inline 快照夹具 +1/-0。保留 `b8eeb4eaa` 工具预览首行、 `fdf70afbc` 录音恢复、`09b5e6ee5` 长消息折叠、右键动作、撤回与重做、文件单栏。 保留 `5c14bb1f0`、`e71a3ad98` 的归档/会话读写边界，沿用 H 的 SDK 补丁及新 Guard。
  在 H 上交付 §15 任务差异；审计并列 B→目标全路径和 B→H 的主线归属。

缩写：C=`packages/core`，O=`packages/opencode`，T=`packages/tui`， K=`packages/cli`，G=`script/guard`。S=`T/src/routes/session/index.tsx`， V=`T/test/cli/cmd/tui/session-message-render.test.tsx`。

| Source | Why it constrains this task |
| --- | --- |
| `AGENTS.md` | 依赖方向、具名导入、小改、无新增类型逃逸；包内测试与 `bun typecheck`，常规提交钩子。 |
| `O/AGENTS.md` | Effect v4、明确构图、InstanceState 与作用域、原生构建。 |
| `O/test/{,server/}AGENTS.md` | 真实临时目录、发布就绪信号、NodeHttpServer 及既有测试层。 |
| `O/src/server/routes/instance/httpapi/AGENTS.md` | 稳定服务属于应用层；保留请求级中间件、认证及错误。 |
| `packages/schema/AGENTS.md` | 复用既有 wire schema；TUI 不定义第二套外部契约。 |
| `CONTEXT.md:237-263,301-342` | Session 属于 Project 和目录，Message 由 Part 组成；AppRuntime、InstanceState、EffectBridge 的边界。 |
| `docs/adr/README.md`、`0001-triage-labels-and-team-assignment-coexist.md` | 唯一已接受 ADR 约束 issue 标签，不改变本任务接口。无独立 GLOSSARY。 |
| `.opencode/policy/first-principles-engineering.md`、`.opencode/templates/canonical-plan.md` | 证据、基线、职责、单一路径、质量、审计及 2,000 行硬上限。 |

## 4. Files and Evidence Read
§15 每行的 B/H、磁盘候选和原型亦为已读证据。以下列出相邻生产者、消费者、 契约和实测。源码行号指 H 或注明的参照；重排后用符号定位。

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `O/src/{index,cli/cmd/tui,cli/tui/worker}.ts` | 入口分流、启动参数、worker 环境、维护线程及 daemon 生命周期 | observed |
| `O/src/{effect/app-runtime,effect/runtime-flags,server/server,server/routes/instance/httpapi/server}.ts` | V1 组合根、legacyOwners、listeners、bootstrap 与替换 | observed |
| `C/src/{effect/app-node,effect/runtime,location-services,location-service-map,global,npm,fs-util,process,cross-spawn-spawner}.ts` | 封闭图、目录服务的补全、运行时身份 | observed |
| `.opencode/references/effect-smol/packages/effect/src/Layer.ts:371-377,1091-1092,1277-1295` | `suspend` 记忆化，`provideWith` 本身不记忆化 | contracted |
| `O/src/{cli/cmd/debug/index,acp/service,skill/index,plugin/index,mcp/index}.ts` | 命令注册与实际服务可达性 | reachable |
| `T/src/app.tsx:1252-1255`、`T/src/context/{sdk.tsx,event.ts,route.tsx}`、`T/src/component/dialog-session-list.tsx` | keyed Session、订阅存活的 Set、退订和现有释放模式 | observed |
| `T/src/routes/session/{layout.ts,dialog-message.tsx,footer.tsx}`、`T/src/util/{smooth-scrollbar,session-pending,collapse-tool-output,text-budget,tool-display,token-accounting}.ts` | 可读宽、滚动标记、折叠、复杂格式、状态与统计 | observed |
| `node_modules/@opentui/core/{index,index-b5dpwnes,index-3209194d}.js`、`@opentui/solid/index.bun.js` | 0.4.3-smark.13 的 ScrollBox、原生布局、高亮、Selection、表格、实体解码及销毁 | observed |
| `C/src/session/{request-usage,part-view}.ts`、`O/src/server/routes/instance/httpapi/{groups,handlers}/session.ts` | 会话校验；list 只列持久账本，get 包含历史请求恢复 | contracted |
| `O/src/{session/session,tool/task}.ts`、`T/src/plugin/adapters.tsx:155`、`packages/plugin/src/tui.ts:401` | 摘要事件、已存任务 ID、显式正文租约与外部插件 | reachable |
| `packages/sdk/js/src/v2/gen/{sdk.gen,types.gen}.ts`、`packages/schema/src/session-goal.ts`、`T/src/component/dialog-goal.tsx` | usage 类型、SSE Goal、空值、兼容现有 sidebar 数据 | contracted |
| `T/test/fixture/tui-sdk.ts`、`T/test/cli/cmd/tui/{sync-fixture,sync*,session-message-render*}` | 真实 Solid、SDK testTransport、响应与事件竞态 | observed |
| `T/src/util/selection.ts`、OpenTUI `renderer.d.ts:567-581`、`Renderable.d.ts:155,172-174` 与 `lib/selection.d.ts:38-42` | 自动、手动复制与原生节点的选区交接 | contracted |
| OpenTUI `index-b5dpwnes.js:3063-3081,10192-10244`、`index-3209194d.js:5711-5817`、Solid `index.bun.js:574-616` | 松开事件时机、字符范围、屏幕 focus、selected/touched、摘树后延迟销毁 | observed |
| OpenTUI `index-b5dpwnes.js:1258–1264,2828–2841,2862–2898,9284–9327,10157–10189`、`index.js:10714–10753` | 命中、文本偏移、向父冒泡、选区每次外扩一层 | observed |
| Prompt:1333–1345、H S:2156–2158、V:339–364,878–906,1179–1222 | 真实正文、外框裁剪、折叠/工具滚轮/几何测试 | reachable |
| `O/src/session/processor.ts:932-962`、`O/test/session/prompt.test.ts:5913-5967`、`O/src/server/routes/instance/httpapi/handlers/session.ts:593-610` | 排队消息与活动回复并存，同 Part 的 delta 和可见消息的 `part.update` | reachable |
| OpenTUI `index.js:8104-8115,9398-9445,9684-9690`、`index-b5dpwnes.js:901-929,1388-1420` | 相同输入不重建、增量分块、渲染时样式重建、原生布局时序 | observed |
| `T/test/routes/session/{auto-review-deep-link.test.ts,auto-review-render.test.tsx}`、`T/test/util/session-pending.test.ts` | reviewID 优先级、锚点、离底裁剪 | contracted |
| B/H S:509/512、1019/1029、1432/1443；工作树 S:311,520,835,1038–1077,1448,1805；`T/src/util/session-pending.ts:21` | 同步补滚、显式导航、Home、裁剪恒开和时序 | observed |
| `C/test/effect/layer-node/{node-build,layer-node}.test.ts`，§18 包内目标 | 图的覆盖、冲突、替换、独立资源回收、命令及插件 | observed |
| `G/{rules,size,shape,check,gate,leak-preload}.ts`、`.husky/{pre-commit,commit-msg}` | 身份比较、依赖矩阵、规模、时序、正式门禁 | contracted |
| `package.json`、`{C,O,T,K,G}/package.json`、`bun.lock`、`patches/@ai-sdk%2Fopenai@3.0.88.patch` | 工具链、类型、锁定版本及运行时补丁 | contracted |
| `.github/workflows/test.yml`、`O/{bunfig.toml,script/test-ci.ts,test/{lib/{cli-build,effect,llm-server},fixture/fixture,preload}.ts}` | 全量和 CI 分片的真实执行环境、启动及清理 | observed |
| `O/test/{server/httpapi-session,cli/stats-mixed-history}.test.ts`、`O/src/{session/prompt,project/{bootstrap,instance-store},config/config,provider/provider}.ts` | §20 的既有测试环境差异诊断 | observed |
| §8、§18 的临时驱动、日志、二进制指纹、JSON、终端截图及 `Q/acceptance-summary.json` | 固定快照、红绿行为、真实进程资源；旧报告仅作对照 | observed |

## 5. Current Behavior
B 的执行链：

```text
CLI 入口 -> 注册所有命令 -> 启动 TUI -> 同一可执行文件的独立 worker
 -> V1 build + bootstrap replacement -> compile -> provide 组合 -> 服务运行与 scope 关闭
HTTP history / SSE -> Sync 300 条可见记录 + Part -> keyed Session -> Message 根
 -> 默认所有正文、工具、终态费用 -> Yoga -> ScrollBox 和右侧 marker
 -> renderAfter -> 延迟记账、驱逐、分批重测 -> 重新访问时再次创建资源
切换 -> 旧页面卸载 -> SDK.handlers 仍引用旧闭包 -> 重连强制刷新与内存累积
```

B 保留原始消息数据，且已实现年龄、估计容量、可见性及选区驻留， 初始 `messageView` 无记录却等同全部挂载。工具预览、费用和格式化均继承正文生命周期。 上一/下一逐个根反复找 Message，首次访问和布局更新都受旧几何及渲染次序影响。 H 仍有这些成本。现工作树在 H 上预置候选，批准后只按 §10 整合，经 §18 重验。

## 6. Supported Input Domain and Reachability
| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 启动、attach、worker | O/cli 与 launcher | 角色进程启动时确定 | V1 和普通 builder | O/V1 + C/LayerNode | observed |
| 同图多根、替换、独立运行 | 监听器/运行时/测试 | 编译按节点对象，运行按 MemoMap | compile→provide | C/LayerNode | contracted |
| 0–300 条、Part 先到或元数据先到 | 历史页、live 事件 | 现有 ID、排序、投影、hidden 和 tombstone | Sync→S | Sync、Session | observed |
| 长消息折叠、鼠标在正文滚动、拖选跨页 | 普通输入、默认鼠标捕获 | 滚动会话，保留预览开头与选择 | Prompt→S→OpenTUI | UserMessage | reachable |
| 含 Markdown、表格、长字串、中文、链接、公式、Mermaid、推理 | 用户与助手 Part | 纯文本预算在富排版前生效 | JSX、原生 layout | S、rich-markdown | observed |
| 流式收缩、滚动、终端/侧栏变宽、拖选、直接跳转 | OpenTUI、命令和 SSE | 真实 viewport、高度和选区 | lifecycle、frame | S | observed |
| 完成/中断、重放、无账旧历史 | API list/get | list 有页限且不补账，get 按 ID，wire 数可含特殊字符串 | SDK→费用 footer | request-usage、S | contracted |
| 费用在途、松开后回看、反向选择、多行端点、迟到消息、Part 及同 Part 追加或编辑 | 拖动、改宽、手动复制 | 原生字符范围与松开时选中内容 | S→原生选区 | S | observed |
| 首帧后、下帧前的 Home 或上滚 | 键盘、滚轮 | 一行内才跟随；显式 review 锚优先 | ScrollBox→S | S 补滚 | observed |
| Task、新子会话或 resume 已有根会话 | `task_id`→`metadata.sessionId` | 可能晚到；父完成时子仍可 busy 或未完成 | 工具卡→acquireParts | S、Sync | observed |
| 离开、返回、重连、删除、并行消费者 | keyed 路由、SDK、插件 | 订阅返回 disposer，最后租约释放才可删正文 | event→Sync/Prompt/S | 各注册者、Sync | observed |
| SDK Goal 更新/清空 | SSE | 生成类型与 nullable schema 不完全等价，事件直交 store | Sync switch | TUI wire 边界 | observed |

## 7. Required Invariants
| ID | Behavioral invariant | Evidence | Existing test / 验证 |
| --- | --- | --- | --- |
| INV-01 | 300 条原序可连续阅读、导航、拖选、复制；不截历史，不需手动补载 | §1 | V、PTY scan/cards/heavy |
| INV-02 | 正文、折叠、错误、费用、权限、流式、草稿、撤回/重做和原有任务状态可用 | §1、H | V、Sync、inline、PTY live/tools |
| INV-03 | 整套用户进程的内存和无谓工作实际减少；自然 GC、原帧率；报告各阶段 CPU、延迟、I/O | §1 | §18 双进程配对 |
| INV-04 | 高度来自同一原生排版；初显与已读几何一致，真实输入变化才更新。贴底、离底、锚点和首帧不空 | §1、ScrollBox | V、follow、marker、anchor |
| INV-05 | 只共享 worker 内同图同组合；替换、失败、跨 scope、Location 和普通调用语义保留 | Effect 与 B | C 图测试、原生 isolate |
| INV-06 | 保留当前数据窗，释放不需要的重正文和已退出页面；避免表格或多段落共同耗尽句柄 | §1、B 实测 | V、profile、tables、cycles |
| INV-07 | 命令参数、执行结果、调试目录、错误传播、认证及独立后台均按原合同 | B/H | 命令对照和 O、K 测试 |
| INV-08 | 维持原 30 秒、64 MiB 估计预算和上下各一屏预留；预算内已读内容快速返回可复用 | B、§1 | V、age、冷热跳转 |
| INV-09 | 逐文件满足行长与现行门禁，只提交任务范围一次，其他本地状态保留 | §1、G | §18 Git、公式及 hooks |
| INV-10 | 已有和在途费用、完成 Task 避免反复回读；真实变化仍刷新，失败不制造成功 | §1、账本/租约 | usage、V、session 探针 |
| INV-11 | 卸载断开事件引用；连接恢复时只有当前页面的主动同步，退出不遗留新监听 | SDK、B 实测 | V、key-cycle、leak-preload |

## 8. First Divergence and Root Cause
| Invariant | First divergence (origin) | Owning module/interface | Propagation → manifestation / proof |
| --- | --- | --- | --- |
| 01/04/06 | B S:579 默认无记录就挂整棵正文 | Session 的挂载决策、TextPart | 首帧前同时创建全部解析树和原生缓冲→首屏昂贵，重例打不开，E1 |
| 04/06 | 只记字符串成本；表格的单元格无单独子节点 | Session 账本 | 多短块未触发容量边界→过多原生句柄，E1 |
| 01/04 | 先绘空壳再从已绘选区/旧几何选下一批 | ScrollBox 接入点 | 跳过的文本没进选择，改宽和收缩时可见区域变化→漏复制、跳位，E2 |
| 01/04 | 选区交接时用旧视觉行重建全局 focus | S 中段正文替换 | 重排后末端越界或截断，按区间补选又会夹入后到内容；只交接原选中宿主，E11 |
| 01/02 | 把已选宿主下新出现的全部缓冲当成原选区 | S 的轻重正文交接 | 流式追加或已完成正文编辑会扩大复制范围；只交接真正发生替换的轻量正文，E12 |
| 01/02/04 | 直接限高使文本拥有独立滚动范围 | S 用户折叠布局 | 一次滚轮同时移动预览和会话；单加外盒又妨碍跨选，E13 |
| 01/04 | 用上一帧的贴底布尔值批准本次补滚 | S 同步完成后的 applySessionOpenScroll | 实际位置已离底，过期快照把用户拉回，E14 |
| 02/04 | 屏外高亮、图表可用宽、inline 分隔未在测量时生效；错误展开状态随可销毁内容退出 | 消息组件、富文本 | 折叠行及提示首访才出现、行高漂移，E2 |
| 03/04 | 每个候选根重扫 messages | 导航 | 按键触发重复查找→分发耗时，E2 |
| 03/06/11 | keyed owner 退出仍保有 4 个 SDK 监听 | Session、Prompt | 长寿命 Set 持有旧 Solid 树；重连再强刷→额外堆和消息页，E3 |
| 06 | 返回时旧 Message 先于正文显示成短卡片 | Session | 屏幕临时容纳大量卡片→正文回来错误驻留，E3 |
| 02/10 | 费用资源只按挂载 ID 生存，每请求各读一次 | createRequestUsage | 每次重挂甚至未完成读取再发请求，返回时已确认数字消失，E4 |
| 02/04/10 | 完成 Task 为工具数持有整个子页，视图销毁即丢计数 | Task 和 Sync 归还点 | 滚动/改宽重读最多 300 条子消息及附属状态，E4 |
| 03/05 | 编译缓存复用 Layer 对象，`provide` 本身重复构建接线 | LayerNode.compile、V1 build | 每条入边重复开组合子图和作用域→后台占用，E5 |
| 03/07 | 注册命令和封闭图时静态求值可选实现 | CLI 分派、封闭根 | 普通 TUI 无需运行的模块常驻，E5 |
| 09 | 改动大回调会触发现行身份检查 | 事件适配、context helper | 旧类型绕行和无绑定方法在新路径报错，E6 |

### 反馈入口及实测
以下都是隔离、可重做的方案期实验，完整指令、路径和判定见 §18。 同一夹具分别喂 B 源码与 H 上的隔离候选，测试变动只在副本中覆盖。 原生实验和单进程诊断分开。所有测试输出只来自合成项目。

- **E1** `profile`，150 对混合 Markdown，每助手至少 2 KiB，100 列。B 首屏 10,218 个节点、300 条带正文缓冲、150 次 usage；原型 382、1、1。两者 12,000 行，原型全读、改窄再复宽逐根差 0。 8 KiB 和 150 张各含 80×2 数据格的表格在 B 都报 `Failed to create TextBuffer`。原型分别 39,000、26,400 行，复宽差 0，300 条原始数据仍可访问。
  OpenTUI 锁定构建 `0.4.3-smark.13` 的 Zig handles 为 16 位共享表；实际 native 文本缓冲和关联资源每组约 23–26 KiB 的隔离成本只用来估计**容量**。最小回归用 24 对、每助手 140 个短段或表格行，在时间窗内即需回收。
- **E2** B 48 列的用户、表格、公式、Mermaid、长工具混合页，初始 225 行，改窄复宽并读完为 229 行，右侧标记与逐根偏移变化；原型一致。未访问的 6 行推理在 B 冻结为 10 行，首次展开提示出现后变 11；原型一致。
  100×30、12 轮、前 4 轮各 40 行代码：B 与目标首屏/稳定/读完都为 252 行，第五用户偏移 189，轨道 28；原 PR 估高只有 121 行/偏移 53。此对照留在实验。B 24 对直接跳选漏中段或只余第一条；原型跨 150 对×8 KiB 的剪贴板
  含 1,193,259 字符及各 150 个 USER/HIST/TAIL。300 条 24 次 next 分发探针中位 16.17→1.09 ms，同到 user 24；不含终端显示时间。四次直跳、贴底/离底 3 行、两类工具收缩、标记接管、纵向扩容、快速返回均实跑。
- **E3** B 返回旧页仍持有中段原生正文；返回后发送 `server.connected`两次请求同一页，原型只刷新当前页一次。12 轮 300/24 条 keyed 真实宿主，仅定位引用时显式回收：B 存活节点/回调 4,367/963，堆 111.7 MiB； 原型 419/40，堆 66.7 MiB，主窗均有 300 条。与自然回收验收分列。只消除空壳过早准入，不能消除退出后旧监听；两处都是独立成本源。
- **E4** `session` 48 条含一个 Task。B 首次 24 次费用请求加子会话同步；预热后间隔 31.001 秒三轮每轮又读 9 次，改宽再读 8 次、返回 1 次。原型有账本时首次 1 页加同一份子会话同步；1.55 秒、31.001 秒之后
  各轮、改宽、返回均 0 次。旧请求无账本时首次 1+24 次，原型复访仍 0。B 在离开再返回时丢了已确认值；请求在途且离线返回时本应显示 0.25，实际缺失。批量页失败的隔离探针：工作树候选发 page+2 次点查；目标只发 page 并标不可用。
  无需等到用户访问才发现 Task 会换行：24/28/32 列，推迟首次同步的实验分别13→15、10→11、10→11 行；保持 B 的首次同步和完成计数反馈后，24–70 列9 种宽度全部稳定。父先完成、子 assistant 未完成时，过早释放会丢 1 toolcall； 原型该时段保留活动视图，完成后释放，真实新工具到达后从 1 更新至 2。
- **E5** B 重复根场景一个 Scope 有两个独立资源，原型共享一个，退出归零，下次独立执行得到新身份。`r23-cost/counts-{no,yes}/daemon.trace` 实际组合调用 8,653→177、边 17,674→646，仅作定位。`imports34.ts` 同一 `debug startup`：命令定义两端都在；plugin、MCP 实现及 connection、Skill、location-services
  五处只有 B 求值。原生离线 `debug.json` 两端一致，含文件、V2、技能、MCP、未知 provider 的正常报错和 loopback initialize；未连接外部用户服务。
- **E6** 隔离删除 context 箭头与 Goal 适配，类型检查可过，实际 Guard 报`unbound-method`、`type-escape` 各 1。仅修 cleared 仍报后者；直交生成对象
  `TS2345`，`SessionGoal2.tokenBudget` 可能是特殊数字字符串或缺省。在 Sync 直接跨包导入 schema 又报 `B1-package-deps`。沿用已有 goal-http导入边界与原有 store 类型后，更新/省略/显式 null/清空实跑通过。
  将调度改为 `queueMicrotask(syncMessageResidency)` 的对照通过功能用例，但违反实际 `raw-timer`，故用渲染器既有 frame，迁移两处源码绑定。
- **E7** 自然 GC，同一长语料逐条校验 ID 和内容，300/300、1,089 页；各进程和同一时刻总量独立统计。B 先前三轮首屏/翻阅/停 3 秒中位 732.01/813.16/833.85 MiB，首次 Home 63.85、63.90、61.90 ms；旧候选有 119.35 ms 慢样本，正式三端结果另存 §24。
  本次布局原型 `r40-smoke-flat40` 单次首屏/翻阅/停留/空闲/唤醒/峰 550.65/629.05/634.38/640.11/577.29/688.60 MiB，总/翻阅/后台翻阅 CPU 39.47/29.18/0.86 秒，读 4181/2195429、写 9158/18297075 次/字符，启动/Home/翻页 p50/p95 为 3915/62.47/41.54/44.42 ms。计时含 tmux 轮询，正式验收重测三端和 PTY。SHA-256：

```text
B       acb27bbb54cf9849e3657ec3bf9b8d446caae42c4d00487e118e535babe6fdc3
flat40  9002ce63f0d1815830076146b77bccf541a5dbac2a9dd7c6934404043497d0f9
fixture a877e29c4aad27f2e5c2db9e3713d57e68024bca1d408164a003989d96cb8913
```

- **E8** 组合边界实测（D 下 `z-pr36-issues.sh` 用 B/H，`z-pr36-proto.sh` 反例，`z-r39-evidence.sh` 目标）。屏外 Task 的租约跟短命正文走且根读 `pageReady` 时，
  未结算无法保存计数，释放触发重挂。静置 18 帧、改宽四次再停 6 帧，busy/未完成子会话各读 57/56 次消息页；B、H 和目标均各 1 次。迟到的长工具标题在只监听计数时会使 32 列卡片首访 10→17 行；观察实际展示文字后 17→17，四种宽度一致。
- **E9** 松开后回看时直接替换原生选区引用会丢中段，等费用时空测量盒也不可选。对照会丢列表或整条助手，目标在 43 次滚轮回看、80→48 改宽和 Ctrl+C 后保留 7,038 字符与 24 个用户标记；未结算费用时仍有 6,969 字符和同样 24 条。
  真实费用到达可更新 footer。反向拖选再改宽和复访保留 24 用户、23 助手。8 KiB×150 对全选，从末尾反向逐条回看仍有 150/150/150 标记，未耗尽句柄。无条件重投影会在 48 个静帧发起 48 次原生更新，目标是 0；固定像素跨度改宽 会少 7 条。手动选择检查作用于 `T/src/util/selection.ts` 原路径。
- **E10** 原文 190 个 `&lt;` 在 100→48 列由原文折叠，显示为解码文本。错把解码文本用于判定会使首次进入时 7→9 行，目标和 H 改宽后均 9→9。历史阅读中新增排队的用户消息，转 idle 后未失效会在首访才 7→5 或 4→3； 加入排队状态后，有/无附件都在访问前变为 5/3，与 B/H 相同；助手完成也验证。
- **E11** D 下 `z-ep-p4-old.sh`（B/H）、`z-ep-p4-proto.sh`（R37）及`z-r39-evidence.sh`（目标）。600 个 q 在 48↔100 列换成 16↔7 行。
  逐行拖动，整段/局部、正反向，松开、改宽、回看再 Ctrl+C。B/H 各 8/8 逐字相同；旧视觉行重建 focus 使正向扩宽多出 MIDAFTER 和 AFTER，缩窄 600→273 个 q，局部反向 470→314。目标 8/8 选择原文、回看结果与剪贴板逐字一致。 按区间补选会含松开后插入的消息；只约束消息仍会含迟到 Part。按原先选中的TextPart 外盒交接，两项实测都排除 EXTRA LATE CONTENT。只作隔离对照。
- **E12** 拖过 FIRST 松开后同一 Part 追加独立段落。D 下 `z-s-min-38.sh local`的 `stream select visible` 原选区多出 AFTER_STREAM，`z-s-min-old.sh` 的 B/H 均未多选。
  去掉驻留切换仍红，只撤掉旧 `bindMiddle` 转绿；即便视口不动也会误选。另在 15 条排队消息前保留进行中的助手，跨屏再回看。R38 在原地、滚动、改宽、结束场景都会把新增段落带入。已完成消息也可经 `part.update` 改写；只排除流式 仍会在重挂时选入追加内容（`z-s-late-s6.sh` 的 `late part update`）。只按直接节点身份交接但未先排版时，OpenTUI 的样式重建可令首帧新块高度为零；
  `z-s-e4-current.sh` 的第 41 步从 7,038 降到 6,985 字符。目标在每一步都含中段。B 与目标通过同一组 26 项：可见流式 7、跨屏 7、同 Part 完成后再更新 12，含独立代码块、同段、局部、中文、替换、超预算及多 Part；H 通过可见 7 项， 跨屏直跳 H 可只余首条，原问题见 E2。H、B 与目标对同段续写、结束时原生范围的既有变化一致，见 §20。目标在 48 个静帧没有再次全局选择。
- **E13** 32 行普通输入，命中折叠正文向下滚一格。B 自然高度，H 外框裁剪。工作树直接给 text 限高，原生先增加 scrollY 再冒泡；会话已到底时父 0→0，正文 01–15→02–16，能滚动时父 31→33 且预览也动。H 六绿、工作树六红。仅加外框六绿，组合 93/97、定向 282/284：原生从 parent 起选，一次 update 只向上一级，跨跳移动或松手只留下 `jump user 00`。
  外框裁剪且把背景层并到根后，滚轮、展开收回、窄屏、回看、迟到更新均保留首行；47 项窄测、97 项组合、284 项定向及 8 快照、单文件 Guard 和 T 类型均通过。held 1,193,259 字符、三组各 150 个标记；E1 仍 12,000 行、382/1/1，E2 几何 252/189/28，E4 预热后 31.001 秒往返及改宽新增 0 请求。
  真实 PTY 的 `r40-sample-wheel-{ref,final39,flat40}`：旧工作树首行依次 002、003，回看已找不到 002；H 和原型各 6 项、35 张图，抽查 bottom-after、narrow-after 及重访结果，均保留 001–015。原型 cards/anchor/dialogs 26 项、157 张图通过。
- **E14** 300 条切到 24 条，显示尾卡立即 Home。B/H/工作树首份 `f40-pt1-switch` 的 12 次分别漏 0/0/1，第二组 0/0/1。`f40-early1` 0/20 ms 交替加 200 ms 对照 27 次漏 0/0/3，`f40-instant` 首个 PTY 尾标记后 0–28 ms 及 200 ms 共 35 次漏 0/0/2；三端尾标记出现中位 178/192/115 ms。主线也有旧帧时序，候选加快显示后真实操作更易撞上。
  固定 diff 完成后第 47 ms 上滚，下一帧前触发 50 ms 补滚：三端均把 63 和 Home 的 0 拉回 66；0/1 行差按合同回底。只替换 V 的 FIRST 可见帧测试三端各一红。改为现场判断后四种输入 66/66/63/0；连同正式 Home 和既有三项 8 绿。三份 switch 输入 12+27+35 全部到达开头。anchor、滚轮 14 绿，T 类型及三文件 Guard 通过，组合 97、定向 294 过。
  `live41` 二进制 SHA-256 `b4e8ce4bb87af0abd40fc516e854a95e114d738a61982c0961d322554e6fb790`；E7 语料单轮 `f41-trial` 300/300、1,089 页，自然 GC 首屏/翻阅/停留 556.46/631.86/670.91 MiB、总 CPU 40.03 秒、读写调用 4141/9062，翻页 p95 44.17 ms。正式重测。

工作树前置候选对 H 的旧三轮证据仅用来确定场景和检查方法： 60 条首屏约 -20%，300 条首屏 -25.1%，20 轮往返后停 35 秒 -49.5%。 曾测得重做整页 Markdown 的 100↔48 改宽需 431–527 ms， H 重复宽度约 32 ms、陌生宽度 77 ms，保留原生重排数据后约 6–7 和 44–47 ms。 四类内容七档宽度已比较 1,540 组实测。§23 正式结果必须重新关联源码与成品。

## 9. Responsibility and Seam
| Concern | Owner | Interface promise | Why here, not elsewhere |
| --- | --- | --- | --- |
| 可见正文与有效布局 | Session + Message 根 | 始终按真实根几何滚动 | 只有 S 同时知道页面、指令、交互和各消息，滚动条只读几何 |
| 用户预览与选区深度 | UserMessage、promptLayout | 外框裁剪、文本自然高度 | 文本节点和会话本就会处理滚轮，修布局即可 |
| 同步后贴底 | S 打开会话定时回调 | 当前偏移与可滚高度 | 只有补滚发起处知道导航意图；ScrollBox 已有实时几何 |
| 块排版与复制 | OpenTUI，经 S 与 rich-markdown | 同样的渲染输入、原生行数与 Selection | SDK 不知道列宽；不用 JS 重写 Markdown 或选区算法 |
| 消息数据与子页 | Sync | 有租约才留持久正文，完成摘要可复用 | 只有 Sync 看得到页面成功、全体消费者、更新与失效 |
| 账本 | 后端存储；TUI 资源在 createRequestUsage | 同请求确认值归属同一消息窗 | 跨分页的真实统计由服务端负责，短命 footer 不拥有 IO |
| 订阅 | 各页面和 Prompt | mount 到 cleanup | SDK/Sync 共享连接比页面活得久 |
| 组合共享 | C/compile；O/V1 选择运行语义 | 同组合在 MemoMap 作用域内复用 | CLI 不拥有生命周期，不能全局缓存服务 |
| 启动 | CLI handler 与所用闭合图 | 按需装入实现，失败按原路径返回 | 不能移到全局插件注册或用另一入口替代 |
| Goal、Context | 既有类型适配和 context 创建点 | 对标准事件和 use 提供正确类型 | 生成物与全局 Guard 不为一个消费处改变 |

## 10. Single Approved Primary-Path Design
沿用同一条「真实数据 → 真实排版 → 当前帧可见内容 → 提交后归还资源」路径。 以下覆盖从 B 到目标的全部任务行为。H 额外行为按 §3 同时保留。

### 10.1 进程启动与作用域
1. `C/flag` 读已有 `OPENCODE_PROCESS_ROLE`。O 入口仍同步注册命令并保持worker/shell-capture/voice-smoke 早分流。O/V1 按 `worker` 传 `shared`， 其他为 `local`；无用户开关。保留 bootstrap 替换、原有 LocationServiceMap补全和显式替换优先级。C 的 `build` 与 `compile` 透传一个默认 local 的接线参数。
2. 维持同一走图、别名替换、冲突/环与未绑定错误、按节点对象缓存、顶层 merge。用 `isArrayNonEmpty` 收窄依赖，叶子原样返回。仅 shared 的非叶组合在 `implementation.pipe(Layer.provide(dependencies))` 外用 `Layer.suspend`，让同一编译节点的组合进入该次构建的 MemoMap。独立 compile、运行及不同节点
   不共用新身份。错误和中断继续由 Effect 管理，Scope 关闭释放，认证和监听器独立。
3. 闭合的 Global、RuntimeFlags 为叶子；TUI config → Npm/FSUtil → Global、filesystem、EffectFlock，Installation → httpClient、AppProcess → spawner。 它们不需补 Location，直接 compile，保留原 `makeRuntime`、Observability 和作用域。其余使用 builder 的开放根不动。
4. ACP 连接和 ndJsonStream、Skill、providers login 的 Plugin、MCP 的运行值延迟到各自 handler。MCP 类型只做 type 导入；列表/认证/认证列表/登出/调试 在需要处 yield 同一惰性 import Effect，调试 HTTP 客户端、协议版本及错误类在该分支导入。保留参数、已有错误/取消/关闭与输出。debug file 三操作和 debug v2
   共用 `provideLocation`：执行时加载原 location-services，用当前 cwd 的AbsolutePath 创建同一 Location.Ref，按原两层提供，不吞失败、不另建 runtime。

### 10.2 数据窗、费用与订阅
1. 保留 Sync 的分页 300、Part-first、实时合并、删除/隐藏、释放事实、SSE 顺序、16 ms delta 合并、workspace、重连和页面 token 仲裁。根消息按 ID 建索引。 `bodyReady` 用 pageReady 或已到的真实 Part；仅元数据时不据空助手预占视口，已有错误仍按原规则显示。费用也按 bodyReady 准入。用户/压缩标记的 ID 交接不变。
2. 费用按当前消息窗内 assistant 的 parentID 分组，用 `mapArray` 让资源与组同寿。可见 map 只暴露需要正文（含测量）且有最终答复或中断的组；tool-calls、unknown不单独触发完成态。隐藏时保留版本和结果/在途请求，返回时只有助手 ID 或
   `time.completed` 组合变化才重取。只变 body/token 不触发。离窗或路由销毁时释放。`createResource` 用原结果交付；上次无结果/出错在下一次重新需要时允许重新请求，在途不重发，无定时重试，不在失败的同次读取中切换接口。
3. 同一事件循环内在同一 Session 需要的多组，等一个微任务收齐，单组按 ID `get`；多组共享一个 `list` Promise，limit 是本批数量的十进制字符串，按 requestID 索引。 **只有成功列表未含所需 ID** 才调用既有精确 get：有限页、fork 及历史无账请求也需要 C 的 `historical` 支持。没有 data 或拒绝时保留不可用/错误，禁止扇出 GET。
   批状态只属于本页、本次调度，页面间不复用。`requestTotals` 保留 B 的六项数字收窄，输入计 read/write、非命中输入独立、输出含 reasoning。沿用 `sync.session.accounting` 的已确认与未结算口径、压缩括号总量、pending/unavailable，不在 TUI 重新算账。
4. `server.connected`、`message.part.updated`、`session.status` 与 `tui.prompt.append`注册处将取消函数交给 Solid `onCleanup`，保留事件原过滤、错误提示、Agent 切换和 重连刷新语义。原有 open scroll timers 继续在卸载时清理；新帧监听同样配对退出。

### 10.3 Task 卡片
- `AssistantMessage` 用 `mapArray` 按真实可见 Task Part 持有 `createTaskView`，经仅本消息内的 `TaskViews` context 供短命 `Task` 使用。`toolVisible` 与 `ToolPart` 共用 execute 子调用、详情开关和原可见性规则。用 `toolMetadata`取 `metadata` 与 `structured` 投影；pending 没有结果，ID 晚到会响应。
  保留首次子会话同步，卡片只负责绘制及点击 `force` 刷新、导航和重试提示。
- `createTaskView` 使用 `sync.session.acquireParts`。有子 ID 才读；非活动错误不申请不展示的正文。同页并行加入已有同步，任务离开或页面退出归还，在途退出则拿到后立即归还。仅父完成、目标非 busy/retry 且页内助手均结束时复用已有计数或
  取得后归还。期间由稳定的业务订阅接收真实工具标题、工具数、重试、时长和进度；不因屏外冻结和改宽重复申请。失败由 acquire 回滚引用，存活的 owner 按 TUI 惯例记录加载错误而不再读、不伪造结果；已退出者不再报告本页错误。
- 最后一个消费者离开才由 Sync 释放。沿用现有微任务交接和 pageReady/fullSynced事实；按 Part 桶的 Session 归属筛选，仍只删可恢复终态并清 delta、accounting。仅同步成功、页已就绪、全部消息已完成且状态为空闲或无状态时，顺带保存这页终态
  工具数（含零）。可恢复已有根会话，不能按 parentID 排除。用原消息时间戳算时长，不存副本、输出或格式化文本。多个插件和页面仍在持有时优先使用活页，`taskToolCount` 仅无活页才暴露数字。该轻量数据随 Sync 已保留的 Session 元数据，
  删除 Session、重连清空，消息插入/移除和有效 Part 变化作废。已有消息的元数据更新（包括 summary-only）不改变工具成员。释放过的同 ID 终态重复到达且无人消费，在 touch 之前拦下；调用者活跃时允许合法更新。running 到终态仍移除旧正文。
- 根签名仅观察业务投影的展示字符串，不把 pageReady 的开关当成卡片内容变化。晚到标题和工具数都走单消息高度失效。Sync 仍只保留数字，无新增插件 API。

### 10.4 实际高度与驻留
1. `MessageView` 无记录为初测，数值为冻结高度，`auto` 是活正文，`selection`是选区中段可复制的轻量正文。`messageHeight` 仅冻结态返回数值。始终使用原直接子根、ID、边框、角色间距与顺序， 高度不按字符数、固定行数或平均行高推算。底部、顶部和 marker 绘制继续由ScrollBox/smooth-scrollbar 按真实根位置和总高度决定。无 ID 布局节点不进驻留表。
2. User 保持 synthetic、Goal、附件、时间、排队、Compaction 和鼠标动作。`withToolRows` 按原生宽度和 widthMethod 数行，用户内缩少一列。超过 17 行才显示提示，默认展示前 15 行。
   沿用 H 的外框 `maxHeight` 和 `overflow="hidden"`，内部 text 用 `flexShrink={0}` 保持自然高度，滚轮只移动会话。背景、hover、内距和防收缩移至已有消息根，撤去内背景盒，保持从正文到会话的选区层级。保留左键切换、右键动作和选区优先。 工具、推理和 inline 错误的展开选择留在当前 Session 轻量交互表，以对应 Part 或消息为键，离开 Session 则清空。
3. Assistant 根保留边框、操作、轻量内容签名。重派生、快捷键、Markdown、错误框、费用展示和工具组件归 `AssistantContent`。同一消息一次建立渲染项及可见前驱， 保留 primitive key、opaque Thought、tool 的隐藏与分隔、错误与完成展示。inline 工具用现有 pre-layout sibling hook 读取本轮 Yoga 行高，保留多行间距锁存
   和首项显式优先。推理用统一 `withToolRows` 累加原生高亮后的行数，保留五行约束、分隔符和按实际成员展开；高亮决定提示时让其在屏外也能完成首次布局。
4. `TextPart` 共用一套 syntax/renderNode、流式开关、conceal、颜色和 grid 选项，内容先于 streaming 结束更新。沿用 32 Ki 字符/1,000 行前置预算，超限走原纯文本。 测量态逐块用临时 `MarkdownRenderable`，经 Solid `setProp` 与 JSX 同样解码，用实际可读宽 `calculateLayout`。尺寸与可重排数据挂在轻盒，`finally` 立即销毁
   原生树。可见正文仍由标准 JSX Markdown 渲染，无第二套标记语言或高亮实现。
5. `onLifecyclePass` 在本帧绘制前处理欲显示窗口。记录第一个已见根的相对位置，以当前滚动、旧上限以及增长时的一行容差确定贴底或保留锚点。提交该滚动内容中已脏的原生 Text 生命周期，根布局脏时才计算 Yoga；按计算后的真实高度、顶部、 视口和可达上限从锚点或尾部扫描。仅批量挂载缺失的可见 ID，直至无缺项；每次增加居民，集合受当前根数限制。不改写原生滚动位置、不补滚第二条路线。这样 long→short、收缩、追加、视口纵向变高和远跳也不露空白。
6. `renderer.on("frame")` 在提交后记录滚动变化并要求同步Selection，再统一处理驻留。覆盖当前屏、上下各一屏及有效选区，访问时刷新 time。初测而未访问的根在费用与高亮结算后记录 Yoga 实测高度，释放正文。已访问正文
   在 30,000 ms 内且未超过 64 MiB 估算预算时复用；超期或超预算才处理屏外候选，超预算按最久未访问优先。高亮未完成或高度未连续两帧相同时不销毁，预约稳定帧。不新增后台计时器或长期 pin。原生视图之外只保存 ID、时间、字节、稳定行高与布局。
7. `textBuffers` 迭代树，计算原输入长度（text、reasoning、tool output、metadata.output/diff）加每组原生文本及每表格 cell 24 KiB，按消息缓存到脏为止。 新挂载待树完整再记账，按帧加总，以当帧候选字节扣减。它是驱逐优先级预算，不是进程上限，绝不作为行高来源；可见、拖选、活跃高亮优先。
8. `contentVersion` 监听原位合并后实际影响行高的字段：用户正文/附件数/排队提示；助手完成、finish、错误身份、text/reasoning、工具状态、title、error、输出、 `metadata.output` 和 Task 展示文字。活正文清字节与稳定高度；已冻根只失效这一条。离窗清该 ID 的高度与缓存；切路由清交互、居民和 layouts。真实异步内容更新允许改变布局；不把旧静态占位当作新数据的度量。

### 10.5 改宽与选择
- 宽度来源始终为 `sessionMessageContentWidth`，含侧栏与滚动条扣减。活正文由 Yoga 重排；已测根只缓存一个上次宽度与实测高度用于宽度往返。未知宽度按**已测块**的排版信息复用 OpenTUI，避免再次构建整页。 更换 conceal、思考、时间、详情、通用输出或 diff wrap 时，失效所有冻结布局。
- `messageLayout` 对用户读根的直接子节点，对助手再展开一层。`promptLayout` 取首个有高度的裁剪框及其内部 text。仅单个文本 Part 且原文与 `plainText` 相同才按宽度 +1 投影。仅正文时重排正文；硬换行已超过 17 行且裁剪框高度小于正文行数、仅多一项提示时只重排提示，其余高度取实测差值。
  实体解码后不同、跨阈值、展开带提示、多组件均由原组件测量，按原文判折叠、按解码文本排版。`assistantLayout` 限定已完成、无错误、没有工具或reasoning、文本在预算内。`markdownLayout` 用 Yoga 高度扣出固定间距， 按实测缩进合并原生 word-wrap 行，列表标记与同行正文不重复加高。临时轻盒用本地 `Symbol` 传这份数据，脱离原生节点引用。
- 用同一 `TextBuffer`/`TextBufferView`（`withToolRows`）测新宽，grid 表格只保存可见 cell 文字，新宽度用真实 `TextTableRenderable` 分列并销毁。 公式、Mermaid 的 `FittedText` 在首次构造和后续布局用实时可用列决定原文或成图，屏外只留原文、成图列数与行数。没有适用的布局记录、内缩不容纳内容、活跃流式、错误和混合工具等输入在调用前即归原组件。没有算法失败后再尝试另一估算的分支。
- 无有效选区和未测正文时恢复常规 viewport culling。`selectedRange` 合并原生选中根与拖动中的锚点、视口。`prepareSelection` 用 `offscreenMiddle` 限定完全跨过且在
  屏外的根，将其置 `selection`，包括还在等费用的初测态。端点、视口内以及被跨过的未完成助手使用真实正文，流式分块交给 OpenTUI。`syncSelection` 仅在拖动且滚动变位时 `requestSelectionUpdate()`，兼顾跳转后直接松开和移动后松开。
- `selectContent` 共用原生布局与 `Selection`，按实际字符、表格和内联格式选取。轻量正文将结果直赋给等高文本，实体只解码一次。用 `selectionSource` 符号在
  该节点上引用已解码的 Markdown 输入，不留原生解析树。`rememberSelection` 在松开事件中只记实际选中的轻量节点、TextPart 外盒和该输入；`middle` 在本 Session内以 Selection 为弱键。后续只有这些外盒所属的消息会因回看再切换投影。 两端和松开时的实正文保持原生范围，不重算 focus。新到的消息、Part 和原生块不入选。
- 松开后滚动或布局变脏时，`bindMiddle` 只交接外盒还连在树上、直接正文已离盒的项。Solid 先摘树再销毁，`attached` 过滤已离树节点，原生 selected/touched 一起更新。
  `transferSelection` 只处理轻量文本和原 Markdown 的交接。改宽若重建轻量文本，直接采用原生整段范围。返回真实 Markdown 时，先以松开时的输入提交脏布局和选区，在同一同步调用内用 finally 保证交回当前内容。相同输入不会再次解析，实际编辑沿用 OpenTUI 原生增量更新，避免把后来新增的段落当作驻留替换。原有预算分支改成纯文本时原生选区随原节点退出。全程不改 Part 或会话数据，不保存剪贴板，不另建复制路径。
- 内容签名变化时 `markMessageDirty` 将该条轻量选区恢复为活正文。驻留记录的`changed` 标记使已松开的选区不重复替换该条，避免重选新增内容。新拖动按新选区重新计算；选区清除后沿用原驻留预算。退出时取消监听。
- 上/下条消息用 `messagesByID` 判断成员，保持原筛选、阈值与无目标时的翻页语义。Home、End、最后用户、时间线、消息锚、reviewID 和滚动定位在读实际偏移时挂载目标。
- 移除复制贴底状态的 signal 和逐帧写入。`shouldCullSessionViewport(messages())` 保留原裁剪 helper，未使用的可选状态不再传。`applySessionOpenScroll` 沿用 `pinAllowed`，其 `viewportStuckToBottom` 在补滚时直接比较 `scrollTop >= scrollHeight - viewport.height - stickyScrollTolerance`。同会话同步仍延迟 50 ms，显式导航与 reviewID 优先级、销毁清理不变。
  保留 reviewID 优先、原缺目标处理、原 50 ms 补滚受用户已上滚约束、stickyStart、preserveVisibleContent、鼠标选择优先、工具展开/上下文、推理与右键撤回/重做。

### 10.6 类型与测试接缝
- `createSimpleContext.use` 改为无 this 的箭头，保留 provider、取值及原错误。在已有 `goal-http` 的 SessionGoal 导入边上用 `Schema.is(SessionGoal.Goal)`， `Sync` 的 updated/cleared 用 SDK 判别联合，保留原 `SessionGoalInfo`、删除护栏、store 合并、缺省/显式 null 语义；不写目标状态机，不扩展 SDK。
- 既有 TUI 测试按真实访问再验证老化、容量、内容增长、重排、阅读锚和展开。独立首帧在任何遍历之前取样。原跟随测试不再从源码拼 `renderAfter`，真实 Session 的同步延迟和流式用例接替原 0/1/3 行信号断言，保留底层容器测试。 新增真实 Home 测试；Shell 去掉无效参数的源码绑定及注释，保留 helper 与组件接线检查。 `richMarkdown` 直接测试传实际固定宽，inline 夹具用现有生产函数/活视图语义。

## 11. Secondary and Replacement Path Inventory
每个决策按新增或修改的独立状态分流、helper、失败出口保守估计， 相同语义多次使用不重复算；非代码、导入与格式不计。§23 再按实际差异核算。

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 闭合图、已知 worker 组合、叶、local、命令执行 | 既有+收窄 | primary-contract branch | 是 | 约 11 | 保留 |
| 可见、初测、冻结、折叠裁剪、选择、布局失效、导航、实时补滚与预算 | 重写 | primary-contract branch | 是 | 约 56 | 取代全建与批次 |
| 同宽/上一宽/原生投影/复杂组件；纯文本预算、图表适配 | 既有+调整 | primary-contract branch | 是 | 约 16 | 按输入适用性，不按失败切换 |
| 费用首次、在途、命中、变化、可见再入；Task 租约和摘要 | 新 | primary-contract branch | 是 | 约 24 | 按事实共享 |
| 成功页外的账本或无账旧消息由原 get 处理 | 既有 | existing compatibility | 是 | 1 | 保留原历史合同 |
| 未命中的富文本扩展、无目标翻页、无 review 锚的原行为 | 既有 | pass-through | 原合同 | 新增 0 | 保留 |
| 订阅退出、Goal 事件适配与原有取消 | 修复 | primary-contract branch | 是 | 约 6 | 注册者/适配器负责 |
| 缺页/不可确认值为 unavailable，事件未通过权威 schema 不入 store；任务读取错误诊断 | 收窄 | diagnostic | 否 | 至多 4 | 无替代数据 |
| 列表失败后逐条再试、估高、额外补滚、重算费用、限堆、加配置 | 未采用 | forbidden fallback | 不执行 | 0 | 拒绝 |

新 alternate success 为 0，新增诊断保守计 4/118，低于 10%。裁剪复用已有折叠判断。 原生组件始终拥有排版，轻量信息只用于等价重排；没有新 rollback。 用户撤回的是 Git 提交，原 30 秒从 B 一直保留。

## 12. Workaround Deletion and Replacement
| Existing workaround or duplicate | Why it existed | Why superseded | Delete or collapse location |
| --- | --- | --- | --- |
| 默认全挂、renderPins、分帧重测队列与分散的高度/费用表 | 等待下一帧才有几何 | 本帧按真实布局，提交后统一处理 | S 驻留和跳转路径 |
| 粗略占位、过短复用、launcher/堆预算、额外高亮补丁 | 追求单项数字 | 实测与源头减量 | 最终树不纳入这些候选 |
| 在每个根线性查消息、单独的推理缓冲创建 | 消息成员和换行 | 复用 ID 索引、withToolRows | S |
| 松开后按旧行重建 focus、按宿主补全所有后到缓冲 | 交接替换的中段 | 只交接选中且确实替换的轻量正文；原生负责内容更新 | S 选择路径，撤掉中间候选 |
| 文本直接限高、重复背景盒 | 预览随会话双滚、祖先过深漏选 | 根负责背景和内距，外框裁剪自然高度文本 | S 用户卡片 |
| 每帧复制是否贴底，传给恒真裁剪和补滚 | 跨帧快照 | 补滚决策直接取原生范围 | S |
| 挂载即重建费用与完成 Task 子页、批量失败点查 | 统计与正文同寿 | 按真实数据刷新 | T/request-usage、Sync、S |
| 旧页监听长期常驻 | 只依赖 SDK 退出 | 页面自行退订 | S 与 Prompt |
| 声明阶段加载实现与重复 cwd 装配 | 命令执行时需要 | 惰性边和共享 provider | O/cli 及封闭根 |
| 两处绑定 renderAfter 源码、未生成 SDK 时的 Goal 断言 | 旧接缝 | 行为迁移、现有 schema | T 测试与 Sync |
| 仅旧候选才有的测试，导入新 helper 才出现的红 | 保护中间机制 | B 行为判红才保留新增断言 | V、request-usage.test，独立实验记录差异 |

## 13. Forward Traceability
| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| 01 历史可读、跨屏选择 | 10.4–5 | S、rich-markdown、Sync | V、E1/2/9/11/12/13/14、scan/cards/heavy |
| 02 显示/交互、任务与状态 | 10.2–6 | S、rich-markdown、usage、Sync、Goal 适配 | V、inline、auto-review、Sync、live/tools/dialogs/goal、E12/13、wheel |
| 03 整机节省、少算 | 10.1–5 | C/O 接线与 CLI、S、Sync、Prompt | E1–5、E7、§18 配对 |
| 04 真实布局、定位、跟随 | 10.3–5 | S、rich-markdown | V、follow、anchor、marker、首帧对照、E8–14、switch |
| 05 组合生命周期 | 10.1 | C 图/Flag、O V1 | layer-node、Location、isolate、daemon |
| 06 持有与上界 | 10.2–5 | S、Sync、usage、Prompt | V、profile、tables、key-cycle |
| 07 命令兼容 | 10.1 | O 各 handler、封闭根和 Location | E5、thread/help/ACP、原生 debug |
| 08 已读复用 | 10.4–5 | S | V 原零重挂与老化、age、timing、latency |
| 09 现行规则与交付 | 10.6、§18 | §15，含 helper、goal-http | E6、Guard、类型、Git 及行长 |
| 10 I/O | 10.2–3 | usage、S、Sync | E4/8、V、ledger、plugin-lifecycle |
| 11 持久引用与重连 | 10.2 | S、Prompt | V、E3、cycles、isolate |

## 14. Reverse Traceability
| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 角色读取、build/compile 接线语义、suspend | 03/05 | E5 | 原编译缓存不缓存组合获取，直接全局共享会破坏 local |
| 4 个封闭根直接编译 | 03/07 | E5 | 通用 builder 静态牵入未使用的 Location 图 |
| 选择性 import、debug provideLocation | 03/07 | E5 | 顶层求值让所有命令付费；原 file/v2 两处装配同一服务 |
| 四处退订、frame 注册清理、bodyReady | 06/11 | E3 | 上游 scope 比页面长；仅有元数据不能证明正文到达 |
| ID 索引、初测/活/冻/选区投影、居民表、AssistantContent | 01/03/06 | E1/2 | culling 只跳过绘制，不释放派生或缓冲 |
| lifecycle、脏文本、真实可达区、frame、稳定闩和预算扫描 | 04/06/08 | E1/2 | 旧高度与延迟补挂错过收缩、扩容和跳转首帧 |
| 文本和 cell 原生附加成本 | 06 | E1 | 字符数不能反映原生对象数量 |
| 原生临时排版、轻盒 Symbol、实体解码与原生选区 | 01/04/06 | E1/2 | 纯长度丢几何，整页重树耗尽句柄，手拼文本丢可见内容 |
| WrapLayout、prompt/assistant 适用域、上一宽、tableRows、FittedText | 03/04/08 | E2/7 | 重做全部 Markdown 改宽阻塞；原图表依赖裁剪后才变的宽 |
| 状态签名、同一行数工具、长消息限高、错误选择、前驱边距 | 02/04 | E2、H | 原位更新不换对象；重建会丢展开、重算间距和提示 |
| 费用分组版本、同拍批量、已有历史点查、数字适配 | 02/10 | E4、SDK | TUI 数据只有一窗，原资源没有跨挂载的确认值 |
| Task 完成资格、计数和有效更新、ID 识别与根重排 | 02/04/10 | E4 | 卡片没有子页完成统计；只按父结束会漏掉活任务 |
| TaskViews 与共享可见性、业务文字、失败诊断 | 02/04/10 | E8，T/context/sync.tsx 的日志惯例、G/swallow | 按正文持有订阅会循环；计数不足以测活动标题；不能吞掉读取错误 |
| 轻量选区、输入标记、选区弱键、驻留变化与原生交接 | 01/02/04/06 | E9/11/12 | 空盒不可选；旧行丢字符，按宿主加选会误含新块；编辑时须从原范围应用更新，布局前新块高度可为零 |
| 用户单正文等值判定和 queued 失效 | 02/04 | E10 | 原文折叠阈值不能从实体解码后的文本反推，提示改变行数 |
| 合并背景层、裁剪自然正文、读取对应实测布局 | 01/02/04 | E13 | 文本自己滚动会丢首行，叠加容器令直跳漏选 |
| 按实时几何补滚 | 01/04 | E14 | 前一帧信号覆盖新输入，原容差和导航语义仍适用 |
| context 无绑定读取与 Goal schema 收窄 | 09 | E6 | 旧写法违反现行增量检查；SDK 类型无法直交 |

## 15. File-Level Change Plan
期望行数来自隔离原型。H 是实际提交父级，B 还包含 §3 的已合入主线变化。 `+/-` 为实际增加/删除，不用净行数掩盖触及的职责。除唯一计划外清单如下。

| File | Operation | Responsibility | H +/− | B +/− |
| --- | --- | --- | ---: | ---: |
| `packages/core/src/effect/app-node-builder.ts` | modify | 传递接线边界 | 6/2 | 6/2 |
| `packages/core/src/effect/layer-node.ts` | modify | MemoMap 组合获取 | 6/3 | 6/3 |
| `packages/core/src/flag/flag.ts` | modify | 读取既有 worker 角色 | 2/0 | 2/0 |
| `packages/core/test/effect/layer-node/layer-node.test.ts` | modify | 同图资源、独立运行与释放 | 25/1 | 25/1 |
| `packages/opencode/src/cli/cmd/acp.ts` | modify | ACP 按执行加载 | 3/1 | 3/1 |
| `packages/opencode/src/cli/cmd/debug/file.ts` | modify | 文件操作共用 Location | 11/12 | 11/12 |
| `packages/opencode/src/cli/cmd/debug/location.ts` | add | 执行期 Location provider | 16/0 | 16/0 |
| `packages/opencode/src/cli/cmd/debug/skill.ts` | modify | 技能按执行加载 | 3/1 | 3/1 |
| `packages/opencode/src/cli/cmd/debug/v2.ts` | modify | 同 cwd 提供 V2 目录服务 | 2/11 | 2/11 |
| `packages/opencode/src/cli/cmd/mcp.ts` | modify | MCP 各命令及协议实现依需加载 | 12/5 | 12/5 |
| `packages/opencode/src/cli/cmd/providers.ts` | modify | 登入才用 Plugin | 3/1 | 3/1 |
| `packages/opencode/src/cli/tui/layer.ts` | modify | 闭合 Global | 2/2 | 2/2 |
| `packages/opencode/src/config/tui.ts` | modify | 闭合 Npm/FSUtil | 1/2 | 1/2 |
| `packages/opencode/src/effect/app-node-builder-v1.ts` | modify | V1 worker 选择 | 4/1 | 4/1 |
| `packages/opencode/src/installation/index.ts` | modify | 闭合安装依赖 | 1/2 | 1/2 |
| `packages/opencode/src/plugin/tui/runtime.ts` | modify | 闭合 flags | 2/2 | 2/2 |
| `packages/tui/src/routes/session/index.tsx` | modify | 真实排版、选区、驻留、状态和退订 | 681/598 | 858/706 |
| `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx` | modify | 渲染、切页、Task、费用、跟随与选择 | 460/63 | 798/83 |
| `packages/tui/test/cli/tui/inline-tool-wrap-snapshot.test.tsx` | modify | 真实生产预览与状态夹具 | 3/2 | 4/2 |
| `packages/tui/test/routes/session/session-viewport-follow.test.ts` | modify | 保留原容器跟随，信号验证迁入 V | 2/23 | 2/23 |
| `packages/tui/test/routes/session/shell-output-spacing.test.ts` | modify | 移除过时 renderAfter 和贴底信号 绑定，保留裁剪和间距 | 0/3 | 0/3 |
| `packages/tui/src/util/rich-markdown.ts` | modify | 原生块布局和图表宽度 | 96/28 | 96/28 |
| `packages/tui/src/routes/session/request-usage.ts` | modify | 账本资源与批次 | 65/25 | 65/25 |
| `packages/tui/src/context/sync.tsx` | modify | 完成计数、事件、释放与 wire 收窄 | 52/28 | 52/28 |
| `packages/tui/test/request-usage.test.ts` | modify | 在途与已完成请求再入 | 74/36 | 74/36 |
| `packages/tui/src/context/helper.tsx` | modify | 无 this 的 use | 1/1 | 1/1 |
| `packages/tui/src/util/goal-http.ts` | modify | 原 schema 谓词 | 2/0 | 2/0 |
| `packages/tui/src/component/prompt/index.tsx` | modify | 卸载退订 prompt.append | 2/2 | 18/8 |
| `docs/plans/tui-ten-x-memory-efficiency.md` | add | 唯一计划、两阶段原始裁决及验收记录 | ≤2000/0 | ≤2000/0 |

## 16. TDD Behavior Slices
验证入口按用户指定的真实 TUI 操作、进程资源与 I/O，直接使用公开渲染器、SDK 传输和资源作用域。B/H red 在原树只放相同的测试和必要夹具，不替换对应生产实现。 每次仅推进一条已批准行为；先复现、整合最小所有者差异、转绿，再跑已有回归。 已在工作区的同一行为也要用独立干净副本走完，不能把现状当成绿灯。

| Order | Red behavior | Why B fails | Minimum green | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 两个相同组合同时持有两个资源 | provide 不复用获取 | worker 接线共享 | C layer-node，作用域退出/再建和不同节点 |
| 2 | `debug startup` 登记时执行五个无关模块 | 静态导入和闭合根引入通用图 | 改注册到执行的边 | E5 模块探针及编译命令；不为内部导入写源码断言 |
| 3 | V 返回旧页仍挂中段、重连多读 | 空元数据准入和失去 disposer | 就绪边界与退出清理 | V、key-cycle、Prompt 交互 |
| 4 | 隐藏再入丢费用，断开后丢在途应答；迟到费用页重读 | 可见即资源身份 | 窗内按请求持有并共享读取 | request-usage、V 的真实费用与 IO |
| 5 | 已完成的普通/根 Task 卡片仍持有正文、再读子页 | 整页所有权绑定卡片 | 只复用完成数并反馈几何 | V、Sync 生命周期、独立状态矩阵 |
| 6 | 初显屏外仍有原生正文；重型页句柄耗尽 | 未测即全挂，短块漏记 | 初测、按帧驻留、真实缓冲预算 | V 初显、多段/多格、E1 |
| 7 | 48 列 marker、逐根位置变化，推理首访跳一行 | 真实文字、间距、提示晚于冻结 | 同源测量与重排 | V、首帧、推理、公式、改宽及 E2 |
| 8 | 四种跨跳拖选漏中段，离窗后错误关闭 | 已绘选区和内容局部状态不足 | 原生选区、交互状态随页面 | V、heavy-copy、cards、E13 临时滚轮及复制对照 |
| 9 | 尾部可见后 Home，下一帧前同步补滚把 FIRST 推出屏幕 | 取上一帧信号 | 仅补滚时读取实时几何 | V、follow、review、E14 |

B：V 15 项、费用 2 项共 17 红，C 资源 1 红。原型 C 14 绿，T 含 V、费用、跟随、Shell、inline、review、深链接、推理和 5 个 Sync 共 13 文件 294 过、8 快照。 新增断言只覆盖 B 的实际问题，基线已有行为的保护按原 seam 迁移：

- 旧跟随 0/1/3 行下，原来抽取私有函数查布尔值，改成看真实延迟 diff 完成后 是否补滚、普通帧/流式增长后滚动和可见文字；保留原容器、间距和裁剪约束。
- 先滚到真实目标再测预算、增长和老化，保证迁移后断言仍有机会变红； 改宽逐帧保留上滚和中途操作。原始未访问页的几何必须在遍历前独立取样。
- 不以导入新增 helper 失败、函数源码、内部调用数或未命中候选专用等待条件判红。 真实 HTTP 重读与可见状态一并检查。未在 B 失败的 100 列对照、29 秒命中、 不可用页无扇出、长宽来回缓存内部状态、纯类型守卫、Task 不同到达次序、实体折叠及队列状态切换、 端点改宽、迟到消息、同一或新增 Part 的更新、新宽度和旧 PR 专有差异只作隔离验收。
- B 没有该折叠预览。E13 仅在隔离夹具中对 H、工作树、目标测六种输入，先证工作树红，再对照 H 验证首行、父滚动、折叠高度与跨屏复制。

## 17. Comments
只在代码无法表达的原因处用中文：组合层与 MemoMap 的区别、正文到达和帧提交 时序、表格隐藏的 native 成本、测量/复制实体只解码一次、可重排列宽、 两端保留原生字符范围的原因、已完成任务仅需数值而活跃任务需订阅、账本有限页的适用边界。 补滚仅注释帧间输入与读数的关系。 不新增任务历史、日期、编号、抑制规则或为禁用路径辩护的注释。 删除复述路由清理和 preserveVisibleContent 的两行注释。

## 18. Verification
### 18.1 可复查的隔离条件
- `R=/home/bsunas/projects/opencode`；`D=/tmp/oc-pr18-bsunas.lgu6ua3f`。 本机临时诊断区 `Q=$R/.temp/testing/pr18-local`，`P=$R/.temp/testing/r23-cost`， `L=$R/.temp/testing/tui-qa-6f6b2c9`。目录和脚本仅为本机实验，不能作为生产依赖。
- D 下 `bash r36-isolated.sh <arm> <pkg> <命令>`：B=`r1` 用 Git archive， H=`head` 用固定 Git 克隆，`r1-tests`/`head-tests` 只另放同样的 6 个测试， `local` 从 H 加 §15 代码，切换到对应包目录。`guard` 在 G。普通用户、独立 mount/PID/tmpfs、HOME/XDG/测试家目录/缓存，保留清理及默认超时。正式只从
  实施后的工作树取本次清单；用等价的无源码覆盖脚本复制本计划以检查完整范围。 启动时去掉宿主 `OPENCODE_LOCK_PATH/OPENCODE_PID/OPENCODE_DAEMON_LAUNCHER_PID` 和 `OPENCODE` 标记，真实终端实验另设专属锁和数据库。避开宿主共享 `/tmp/opencode`。
- Bun 1.4.4，只读挂载工作树的既有依赖，B/H 锁和 OpenTUI 相同。 本机旧 OpenAI SDK 安装与 H 有补丁差异。只在隔离 tmpfs 复制本地干净缓存 `@ai-sdk/openai@3.0.88`，检查并应用对应树的 `patches/@ai-sdk%2Fopenai@3.0.88.patch`， 只读提供给测试、构建；dist/index.mjs B `d5866a6fd85292c4493d2cc186f2fb62fbc9d034`、
  H `90facbcbd56247ef45233ea60b87a0f62cd2ad19`。不写宿主依赖，不靠安装切换路径。
- 原型 `z-r41-live.sh` 在当前工作树加 S、V、Shell，`z-r41-before.sh` 只换 V，`z-r41-shifts.sh` 加临时帧间探针，`z-r41-livecases.sh` 加 E8–13 夹具。E7、E13 为先期 `flat40` 对照，E14 为当前原型。正式 `r39-actual.sh` 从工作树复制并 cmp 29 路径。专项只叠加试验夹具，逐项确认 S 源码与成品输入一致。
  `z-scenario.sh` 的费用反例及 `z-nav-red.sh` 的 B 导航对照仅用于对应行为。 `z-guardless.sh`、`z-clearonly.sh`、`z-noextra.sh`、`z-slim-green.sh`、 `z-lifecycle.sh` 区分 §8 E6；这些反例不能代替正式版本。

### 18.2 功能与门禁
以下命令在相应包目录，通过上面隔离驱动执行；根命令在同一快照根目录。 `F` 是 §15 所有 29 路径按表顺序拼成的单个英文逗号分隔参数；`PATHS` 是同一组路径的 shell 数组。保留全部失败和成因，不改 G 或跳过 hook。

| 目录 | Command | Evidence |
| --- | --- | --- |
| C | `bun test --timeout 30000 ./test/effect/layer-node ./test/location-layer.test.ts ./test/session-execution-local.test.ts` | 作用域、替换、环、目录隔离、执行 |
| T | `bun test --timeout 30000 ./test/cli/cmd/tui/session-message-render.test.tsx ./test/request-usage.test.ts` | 真实 Session 和费用 |
| T | `bun test --timeout 30000 ./test/routes/session/session-viewport-follow.test.ts ./test/routes/session/shell-output-spacing.test.ts ./test/cli/tui/inline-tool-wrap-snapshot.test.tsx ./test/routes/session/auto-review-deep-link.test.ts ./test/routes/session/auto-review-render.test.tsx ./test/routes/session/reasoning-disclosure.test.tsx ./test/cli/cmd/tui/sync*.test.*` | 信号、样式、选区、SSE/租约、跟随 |
| O | `bun test --timeout 30000 ./test/cli/tui/thread.test.ts ./test/cli/cmd/tui/opentui-streaming-runtime.test.ts ./test/cli/help/help-snapshots.test.ts ./test/cli/smokes/read-only.test.ts ./test/cli/mcp-add.test.ts ./test/cli/tui/plugin-lifecycle.test.ts ./test/acp` | 参数、插件、热路径及命令 |
| C/T/O/K/G | 各自 `bun typecheck` | 不用 tsc 或新增逃逸 |
| G | `bun run test` | Guard 自测 |
| R | `bun run lint`、`bun script/guard/gate.ts stop --files "$F"`、`bun script/guard/gate.ts contracts` | 完整规则和选测，auth/coverage/effect 不得漏项 |
| K/C/T/O | 各自 `bun test --timeout 30000 --only-failures --dots --preload ../../script/guard/leak-preload.ts` | 包全量和资源清理，涵盖 stop 转交的全量 |
| O | `GITHUB_ACTIONS=false OPENCODE_TEST_SHARD=<integration、runtime、tui 分别执行> bun run test:ci` | 与仓库分片约定一致，真实 CLI 构建和全部测试文件 |
| R | `git diff --check HEAD`、`git status -sb`、`git diff`、`git diff --cached`、`git log --oneline -10` | 实际变动、索引、历史与所有权 |
| 隔离根 | `git add -- "${PATHS[@]}"`，`bun script/guard/check.ts . --staged`，`node "$L/length.cjs" <B 或 H SHA> index "${PATHS[@]}"` | 两组原始平均值、实际差异和 G 规模 |

B 的行为红：在 D 将第一个 C 命令缩至 `./test/effect/layer-node/layer-node.test.ts`； 第一个 T 命令加以下正则（作为一个带引号的 `-t` 参数），用 `r1-tests`。 同样跑 H，再跑完整获批版本。测试变动要能区分原始症状与中间候选。

```text
first paint|offscreen reasoning|late usage|initial transcript|copying a selection|reopening a session|many short Markdown|completed task cards|expanded inline tool|shares mounted request totals|a late reply|opening a session keeps Home
```

E8–13 的隔离复验：D 下首条 97 项，包括 `user viewport wheel`、`Task interval`、 忙碌和未完成的屏外静置/改宽、延迟工具标题、手动滚轮、费用未返回、直接松手、 双向、改宽、排队、多行端点和迟到内容。核对 PROBE、TASKSIZE、REVERSAL、WHEEL、 MAN、ENDPOINT、B07 和 CROSS 输出。再以 B 运行 E12 的 26 项，对 H 单跑 7 个
`stream select`。另验离线账本和重型整页逐条回看。实施后只叠加探针，不覆盖生产。

```sh
bash z-impl40-cases.sh local tui bun test --timeout 30000 --dots ./test/cli/cmd/tui/session-message-render.test.tsx -t "native copy when|B01 Task|B23 copy|B04 narrow|B05 queued|first painted|edges35:|slice:|age36:|task geometry|task interval|task card|copying a selection|selection dragged|preserves selected text|active geometry|manual focus|manual copy upwards|B05 finished|endpoint wraps|stream select|stream offscreen|late part update|next update|user viewport wheel"
bash z-r40-control.sh local tui bun test --timeout 30000 --dots ./test/cli/cmd/tui/session-message-render.test.tsx -t "user viewport wheel"
bash z-r39-base.sh r1 tui bun test --timeout 30000 --dots ./test/cli/cmd/tui/session-message-render.test.tsx -t "stream select|stream offscreen|late part update|next update"
bash z-r39-base.sh head tui bun test --timeout 30000 --dots ./test/cli/cmd/tui/session-message-render.test.tsx -t "stream select"
bash z-impl40-cases.sh local tui bun test --timeout 30000 --dots ./test/request-usage.test.ts
PAIRS=150 BYTES=8192 bash z-impl40-cases.sh local tui bun test --timeout 30000 --dots ../../.temp/testing/pr18-local/held.test.tsx
```
E14：D 运行 `bash z-r41-before.sh r1 tui bun test --timeout 30000 --dots ./test/cli/cmd/tui/session-message-render.test.tsx -t "opening a session keeps Home"`，另对 head、local；原型换 `z-r41-shifts.sh local`、`-t "opening a session keeps Home|reading position at sync timer|Session follows streamed text"`，正式用 `z-home-before.sh local` 跑临时帧间探针和实际 V 跑正式用例。

既有超时须同时跑 `bun test --timeout 30000 ./test/server/httpapi-session.test.ts` 及 `-t "keeps foreground Task execution"`，与 H 和非 TTY CI 全量比较。 若确认跨例污染，允许按原用例边界分进程重做并对照完整清单，覆盖全套、保留同一 断言、超时与清理。正式失败必须记录、调查、处理；不能用单项绿替代包验证。

### 18.3 行为与资源专项
D 下运行。`X` 表示 `bash <对应隔离脚本> <arm> tui`。 `probe <名>` 表示 `bun test --timeout 30000 --dots ../../.temp/testing/pr18-local/<名>.test.tsx`。 驱动用同一 SDK 传输和原生 Session，测试数据不进入真实目录。保留相同的语料、 终端尺寸和操作，正反版本只改被测输入源码；正式探针只覆盖实验夹具，不覆盖产品。

| Command / fixture | 判据 |
| --- | --- |
| `USAGE=1 PAIRS=150 BYTES=2048 STEP=1 REWIDTH=1 X probe profile`；另用 8192 | 300 条全读；初始正文显著少于 B，复宽逐根差 0，重型无句柄失败 |
| `PAIRS=150 CELLS=80 USAGE=1 STEP=1 REWIDTH=1 X probe tables` | 24,000 数据格，整页可读、复宽匹配 |
| `PAIRS=150 BYTES=8192 X probe heavy-copy` 和 `X probe drag` | 真实选区、跨页、完整起止标签；基线 24 对 2 KiB 亦会漏 |
| `DELAY=1550 X probe session`、`DELAY=31001 X probe session`、后者加 `NO_LEDGER=1` | 真首屏和全读后的所有偏移/轨道相同；预热后往返/改宽/返回 0 新请求 |
| `CYCLES=12 HOLD=80 PROMPT=1 PROBE_GC=1 X probe key-cycle` | 仅定位长期引用，退出处理器释放；不作整机数字 |
| `PAIRS=150 BYTES=2048 USAGE=1 X probe widths`，另含混排和新宽；`X probe goal` | 往返不批量重渲染，实际行高一致；SSE 更新/清空 |
| D 运行 §18.2 组合探针，`z-impl40-cases.sh local tui` 另跑 usage 夹具 | 首个绘制帧、手动与自动选择、收缩、扩容、4 次复用、子任务及失败页 |
| `z-nav-red.sh r1` 和 `z-impl39-nav.sh local` 跑 V 加 `-t "navigate full history"` | 300 条连续 24 次 next，抵达同目标；单列分发 |
| O 隔离 `bun --no-env-file --preload "$P/imports34.ts" src/index.ts debug startup` | 相同离线空配置，入口不再求值 E5 五处；命令仍注册 |
| `bash r36-commands.sh <arm> <独立标签>` | debug file read/list、v2、skill、MCP 各路径、未知 provider、仅合成 loopback，核对 debug.json |

### 18.4 发布路径
1. D 下 `bash r36-build-base.sh r1` 编译 B，`bash build-r41-live.sh live41` 仅用于 §8。 正式 `bash r39-build-actual.sh <arm>`，`ref` 干净 H，`final41` 从 H 加 §15 所有生产源码，无测试覆盖。可复用已核对 SHA 的 B、H。
   O 包内 `bun run ./script/build.ts --single --skip-install --skip-embed-web-ui`， Linux x64，固定离线模型、版本，核对每一份源码 SHA、OpenTUI 库 SHA、版本、 语音 Worker smoke、二进制 SHA、每份结果中的 arm 和夹具 SHA。
2. `bash r36-study.sh <arm> <标签> 2048 300 1`，同样 `360 60 1`，另 `8192 300 0`。 每次私有 HOME/XDG/DB/项目/端口/锁/PID/网络，`study.py` 用原生 import，tmux 100×30 真按键逐页，检查 API 的全部 ID/正文及扫描首尾。自然 GC，同一时刻从 `/proc` 汇总 TUI+daemon 及所属子进程 VmRSS，分列总量、分进程、CPU、读写次数/字符、
   启动、Home 和 p50/p95。逻辑 IO 含管道，tmpfs 不推断物理 SSD 字节。 长/短 B/H/目标串行轮换至少三轮，取每阶段中位再跨轮取中位，记录异常。 长会话首屏/翻阅/停留及反复切换后持有要实际下降；短会话不产生明显回退。 比较总 CPU、后台、翻阅、读写和响应分位，不准用重读、数据丢失或体验下降换内存。 超重 B 若首屏失败，记录失败，不编造比例。真实用户数据分布不在合成样本内。
3. `bash r36-headless.sh <arm> <标签> <mode>` 用真实 PTY、Ghostty Web、 无头 Chromium 采集截图。模式 `scan cards live tools heavy marker dialogs isolate shorter switch paint palette anchor timing latency cycles`；核对 JSON 和关键画面。
   scan 全读无空页；24/24 拖选，流式输入/取消恢复、工具、深链接、主题草稿、 改宽及定位无新增缺损；相同 ID 双库锁互不影响，可冷热开关；latency 分开看 PTY 和画面，不把快照间隔算成交互速度。cycles 用 300/24 条往返 20 轮， 刚开、每轮及末尾停 35 秒，比较初值及各轮自身净增，基线和目标交替三轮。 不改时间窗换取数字。参照/目标相同的已知短快照策略见 §20。
   另 `bash r40-wheel.sh <arm> <标签> wheel` 核对 H、旧候选与原型。正式重跑目标，检查到底、收起改窄及回看时滚轮后首行和末行仍是 001 与 015。 `bash r40-early.sh <arm> <标签> switch` 和 `bash r40-instant.sh <arm> <标签> switch` 重测 E14，逐项检查 homeAfterSwitch 最后一帧为 first。
4. 结果、命令、失败处理和未验证点归 §23。只在该版独立实现审计通过、状态 verified 后，核对主工作区同路径无外来修改，只 add 两个未跟踪目标，再按 `git commit --only -m <中文标题> -m <中文说明> -- "${PATHS[@]}"`。 钩子不得跳过。成功后核对父级、完整文件集、实际树与状态。

## 19. Diff Budget
| Metric | Estimate | Justification |
| --- | ---: | --- |
| Files added | 2 | 共享 debug Location provider 和本计划 |
| Files modified | 27 | 21 个既有生产文件、6 个测试 |
| Files deleted | 0 | 只撤销失效做法 |
| Production lines | H +973/-727；B +1166/-841 | H 净 246，已有大文件最大净增 83；B 含主线 |
| Test lines | H +564/-128；B +903/-148 | 现有夹具和保护迁移，B 包含已合入主线测试 |
| Generated lines | 0 | 无公共接口、迁移、锁或 SDK 修改 |

H 实际提交的生产净增上限 300，既有超过 2,000 行的源文件净增上限 100； 单一导入方的小模块禁止。现有增量复杂度、深度、依赖、类型和注释规则不放宽。 B/H 两次按 §1 公式，以 Git 实际增删行与各参照树同扩展名全部跟踪文本统计， 含缩进、空行零、排除换行、Unicode 码点，不提前取整；新增文件与本计划也算。 G 自身另按固定 ts=40.51、tsx=36.35 和向上取整执行。

## 20. Real Risks and Open Decisions
- 全无账本的旧页冷读多一次列表。有效历史还需既有按 ID 读取；记录冷读放大， 不能把失败当缺行。频繁新增、删除、重连接触真实更新，允许必要的同步。
- 字体宽度、临时原生对象、高亮及分配器影响峰值。实测高度不承诺输入变化时固定。 选区、当前可见或仍高亮的正文可以暂超预算。测量范围 Linux 与锁定版本。
- 真实终端快速改宽的中间重绘要与同负载 B/H 对照。旧对照 66 个早期采样 H 10 次、 工作树候选 9 次暂未见尾，稳定后跟随，不能只看最终截图。

### Open Decisions Requiring the User
无。按当前验收先消除可证明的持续持有与读取，不额外要求产品让步。

### Follow-up
| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 非终态更短文本快照 | Sync `mergeLivePart`；PTY shorter | 已累计长文本受保护；带结束时间和重开可见。保留原合同 | 方案前 |
| 异步语法隐藏改变可见文字 | OpenTUI CodeRenderable、Setext/引用对照 | B/H 的 seed 与最终高亮可有行差；同阶段比对，稳定后检查 | 方案前 |
| 前台 Task 测试 provider 时序 | O/test/server/httpapi-session.test.ts:1155,1193,1236；D/z-n36-owner.sh | 干净 H 也会先读空配置，再写测试 provider；HTTP 500，0 模型请求，10s 超时 | 方案前 |
| 原生选区内同一缓冲实时变化 | E12 `stream select same-line`、`complete` | B/H 和目标都随原生同段续写更新；结束时原块重建可丢该段的旧范围。保留原行为，新增独立块不得混入 | 方案第 3 轮隔离对照 |

第三项曾在 H 三轮中两次先读空配置（写前 24–27 ms），另一次先写后读成功。`D/n36-ci-integration.log` 另有 80 列 PTY 使 stats 输出换行；普通 CI 管道同参数 `D/n36-plain-integration.log:290–298` 全分片通过。

### Rejected Speculation
不假设某个固定绝对内存、所有会话均降四成、用户愿意缩短复用时间、任意坏包需 二次修复、单一进程可代表所有用户进程或缩短时间就能解决泄漏。没有证据支持 跨 Session 全局正文缓存、预取完整历史分页、新服务器接口或另一套 Markdown 解析器。

## 21. Audit Contract
独立审计员依据原始需求、当前唯一计划、仓库代码及证据重建全路径，不采信 builder 自述。每轮均须覆盖完整原范围，后续按 policy Re-audit Rounds。方案如遗漏从 B 到目标的任何必要设计或工作细节、仅给摘要则 BLOCK。实现审计核对从 B 开始的完整任务差异，超计划部分必须 BLOCK 并移除。每项阻塞须有证据；检查不足和过度设计、源头修复、备用路径、责任、测试和代码质量。

## 22. Revision Delta and Plan Audit Record

旧归档：以下历史可用 `git show 19ca8e9b402451dbac9274dee8a08653da812f47:docs/plans/tui-ten-x-memory-efficiency.md`
逐字复核，blob `aea1f27d9aa628009612944023d8cc44b3a9cb39`。
为保留裁决和现行设计的空间，旧审计只列定位；归档行号以该 blob 为准。

| Revision | Change | Resolution | State/files |
| --- | --- | --- | --- |
| R1 | 初始完整计划 | 无 | INV-01–09、Portal/LRU/idle 候选 |
| R2 | 恢复总 RSS 与全操作口径 | 记录 runtime/highlighter 阻塞 | 撤回未经证实的 LRU 和单文件清单 |
| R3 | 十倍放宽为四倍 | 记录重复高亮删除与未达标组合 | 撤回池化、压缩、WASM 缩减 |
| R4 | 单段、静态描述、原生、驻留、Worker 实验 | 不把诊断结果冒充四倍成功 | 记录局部有效路线并撤回大改 |
| R5 | 用户选择先落地局部精简 | 改为可实施的生产 patch + 驻留遍历合并；四倍转为 Follow-up | 新增 INV-02/05、文件计划、red-green 和局部验收 |
| R6 | 修正 R5 审计 B-01–B-03；变更 §1、§7、§8、§9、§10、§12、§14、§15、§16、§18、§20–§22 | 去重缩到纯段落并用实际主题逐 span 证明；驻留保留 undefined 默认挂载；补齐五次对照；NB-01 逐项记录 | 撤回 apply/content setter 改动；新增纯段落支持域、seed 颜色组与 link span；状态保持 audit-required |
| R7 | 修正 R6 审计 B-01–B-04；变更 §1、§8、§10、§16、§18、§20、§22 | 支持域递归覆盖完整 token 子树；颜色/链接修正由 `_seedReuse` 隔离；更新探针与设计一致；baseline 在 patch 前完成 | 新增嵌套样式、嵌套链接、嵌套 Math、带样式表格的逐 span 证据；状态保持 audit-required |
| R8 | 修正 R7 审计 B-01/B-02；变更 §1、§8、§10、§15、§16、§18、§20–§23 | 嵌套只读文本，排除嵌套 codespan；`_seedReusable` 拒绝 fallback；默认无自定义 Markdown 纳入逐 span 回归 | 新增嵌套 codespan 与默认消费者证据；状态保持 audit-required |
| R9 | 用户授权追加审计；修正 R8 escape 问题；变更 §1、§8、§10、§16、§18、§20–§23 | 排除 escape、br、space；支持域只留 text/strong/em/del/link/顶层 codespan，嵌套只留 text；补齐全支持域及排除类型逐 span 证据 | 状态保持 audit-required；不得沿用 R8 产物 |
| R10 | 修正 R9 raw 语义 B-01；变更 §1、§8、§10、§16、§18、§20–§23 | 用 raw/text、link 形式、codespan 字面值和 conceal 模式限定支持域；自动链接、实体、复杂 codespan 和 conceal=false 保留原高亮 | 新增四类输入逐 span 证据；状态保持 audit-required；不得沿用 R9 产物 |
| R11 | 修正 R10 inline-link destination B-01；变更 §1、§8、§10、§16、§18、§20–§23 | 要求 raw label/destination 分别等于 `token.text`/`token.href`，排除尖括号和转义 destination | 新增尖括号/转义链接逐 span 证据；状态保持 audit-required；不得沿用 R10 产物 |
| R12 | 修正 R11 证据可复核性 B-01；变更 §7、§8、§15、§20–§23 | 保存等价 baseline/candidate 命令、capture、比较结果和五次 benchmark 原始日志；性能结论改为实际中位数 | 新增 R11 产物路径、汇总值与完整测试矩阵；状态保持 audit-required |
| R13 | 用户把验收提高为 1/2 总 RSS，并要求将 R12 提交撤回到暂存区；变更 §1–§22 | 从首屏全量内容 owner 与 30 秒保留的根因入手，采用默认壳化、4 行壳高、稳定后立即释放及 User 内层卡片条件化；保留 R12 去重/单遍历/调度 | 五次隔离验收：初始 322.609→155.083MB（48.07%）、扫描 580.551→233.976MB（40.30%）、p95 6.554→6.295ms；300/300；状态 audit-required |
| R14 | 修正 R13 审计 B-01–B-03；变更 §1、§7–§10、§13–§22 | 验收改为同路径完整导航五次对照，增加 warm/cold/scroll 相对门槛，统一 8 行壳高与 50ms 宽限；去重扩展到支持域列表项与纯 text heading | 完整导航中位：初始 325.005→155.554MB（47.86%）、扫描 506.728→250.425MB（49.42%）、p95 6.851→4.818ms；300/300；状态 audit-required |
| R15 | 修正 R14 审计 B-01/B-02 与 NB-01；变更 §1、§4、§7–§10、§13、§15–§22 | heading 只接受单个直接 text token；验收脚本必须显式传入生产候选前缀；基线准确标为含 R12 优化的保守基线 | 完整导航中位：初始 325.005→161.776MB（49.78%）、扫描 506.728→250.053MB（49.35%）、p95 6.851→5.144ms；300/300；Markdown capture `9ebe7ccfef4c4886` 相等；状态 audit-required |
| R16 | 修正 R15 审计 B-01 与 NB-01；变更 §1、§4、§7–§10、§13、§15–§22 | heading 进一步限制为 raw 精确匹配的规范 ATX 纯 text；加入 closed-ATX 与 Setext 负向逐 span 证据；同步主路径摘要 | 完整导航中位：初始 325.005→161.386MB（49.66%）、扫描 506.728→250.966MB（49.53%）、p95 6.851→5.219ms；300/300；Markdown capture `dbe2a47ab317f309` 相等；状态 approved |
| R17 | R16 生产实现五次扫描中位 50.22% 未达硬门槛；变更 §1、§4、§7–§10、§12–§22 | 保留已批准的 Markdown 与驻留主路径，仅将宽限从 50ms 收紧到 40ms；真实生产源码对照五次初始 48.61%、扫描 49.67%，但 bounded 63.03% 且验收读取旧 capture | 状态 BLOCK B-01/B-02 |
| R18 | 修正 R17 审计 B-01/B-02 与 NB-01/NB-02；变更 §1、§4、§7–§10、§14–§22 | 新增显式候选 Markdown 前缀与 bounded 硬断言；TUI CLI 默认 192MiB JSC 堆预算并保留用户覆盖；40ms 驻留主路径不变 | 状态 BLOCK：验收绕过 launcher 且漏计常驻 Node 父进程 |
| R19 | 修正 R18 审计 B-01 与 NB；变更 §1、§4、§7–§10、§14–§22 | POSIX 通过 `process.execve` 消除常驻 launcher；完整导航改经 `bin/opencode` | 状态 BLOCK：验收未证明 PID 替换与实际预算，且仅走 Bun launcher |
| R20 | 修正 R19 审计 B-01 与 NB；变更 §1、§4、§7–§10、§14–§22 | launcher 改 ESM 走真实 Node shebang；逐轮记录 launcher/target PID、PPID 和预算，verifier 强制拒绝 spawn 回退/缺元数据/预算不符；保留 Windows spawn 兼容 | 五次 Node launcher 中位 initial 47.84%、normal 36.72%、bounded 47.97%；normal/scroll/warm/cold p95 为 85.04%/93.73%/114.91%/97.89%；300/300；实现审计 APPROVE |
| R21 | 用户先把口径表述为 1/4，随后明确改为 1/3；变更 §1、§22、§25 | R20 不提交；进行 1/3 隔离实验，当前没有同时满足三项 RSS 与完整 UX 的已证实路线 | 状态 draft，禁止继续生产修改；最佳完整导航实验仍为 initial 约 41%、normal 约 34%、bounded 约 43–44% |
| R22 | 用户接受 1/2 成果作为终态验收，并要求运行完整 GATE/GUARD；变更 §1、§22 | 不再继续 1/3 深重构；R20 实现与独立审计保留，R21 仅作为实验记录 | 状态 verified；终态验收口径为 1/2，待完整 guard/gate 与用户提交确认 |
| R23 | §1–24，用户选择约四成并精简 | B-01/B-02 用原生双进程，B-03 布局前挂载，B-04 重新送审；撤出旧 launcher、调度器和新增高亮语义 | 补充组合共享、闭合图、按需正文、按键与完整 CPU 验证 |
| R24 | §1/3/4/7/8/10/13/15/16/18–24 | R23 B-01 选区预挂与布局、B-02 首屏/追加/短消息覆盖、B-03 行内错误、B-04 修正冷热和进行中流式计时、B-05 实跑 debug、B-06 单个逗号列表；NB-01 区分原型，NB-02 先验证已挂载，NB-03 重新实测 | 变基到 37eadd0fbbced4fee09a41f7f11528dc192ae3fe，同步 Guard；原始基线不动，补充交互和布局边界，未增加生产文件 |
| R25 | §8/10/13/18/21/22 | R24 B-02 读取当前脏布局高度，补足收缩露出的正文；NB-01 明确计数基线，NB-02/03 保留实跑与正式配对要求 | 不新增状态或文件，复用 Yoga 公开几何 |
| R26 | §8/10/18/22 | R25 B-02 使用收缩后实际可达窗口，NB-02 逐项验证前文释放和两条正文，NB-01 复测 CPU | 撤去未测正文最小行高估算，沿用原生几何，无新增文件或缓存 |
| R27 | §8/10/18/22 | R26 B-02 消费本帧已排队的 Session 原生文本，再确定可见几何；NB-01/02 保留两类折叠与有界挂载，NB-03 补原型五轮，实施后仍独立验证 | 沿用脏文本的生命周期，无逐工具补偿、无新状态或文件 |
| R28 | §8/10/12–19/22 | 变基后正式 Guard 报 raw-timer 和三个复杂度新增，切为原生 frame；无附加补丁的五轮停留不达标，只去掉同文纯文字重复高亮 | 用户要求适配新版 Guard。精确批准前暂停实施；新增必要的依赖 patch 与已安装运行时测试，未恢复 launcher、调度器或原复杂高亮逻辑 |
| R29 | §1/8/10/15/18/22 | R28 B-07 以实际语法颜色相等为复用前提，B-08 修正正式补丁来源，NB-01/02/03 完整实测再交付 | 用户明确授权追加 6 次方案复审及额外 6 次实施审计。无新增文件 |
| R30 | §4/7–11/13–16/18–19/22 | 同步后全量测试暴露两个旧源码回调绑定，Guard 暴露上翻坐标和独立服务增量问题；迁移跟随验证、未访问助手按列宽估算、明确后台 V1 共享作用域 | 增 3 个既有作用域传递文件与 2 个既有测试，隔离原生五轮、十场景及行为试验见 §8；保留原门禁 |
| R31 | §3/8/13/16/18/22 | R30 B-09 统一 final3 物理产物与哈希；B-10 延迟 diff 驱动真实信号消费者并做突变对照；NB-01 区分单独 PowerShell 父提交 | 无新生产路径或测试文件 |
| R32 | §8/10/14–16/18/22 | 整屏滚动第 2、13、24 帧短用户壳收缩导致长回答来不及预取；改用既有正文长度、内距和列宽估算；候选统一 final4 | 已批准文件内单一表达式与对应注释，不改变挂载范围、真实高度、保留期、测试或预算；执行最终正式验证 |
| R33 | §3–4/6/8/10/12–16/18–22 | 完整应用最终停留未达约定下限；延迟原有三个命令才消费的实现，撤出本任务 OpenTUI 补丁及对应测试差异。修正 R32 NB-01 计时与几何记录；按当前父提交隔离其他暂存工作 | 净 22 个任务路径，统一 final5，真实五轮、十场景原型与命令行为见 §8 |
| R34 | §4/6–10/13–16/18–20/22–24 | R33 实施审计 B-05/B-06 均复现；在现有两个挂载收集点跳过空 ID，预读视口以根布局脏位为准 | 路径仍为 22 个，仅 Session 三处判断；§8 隔离对照，§18 正式 final6 复验 |
| R35 | §1/3–10/13–24 | 按用户要求撤回 TUI 到工作区；处理真实快速往返时过早销毁，核对 1.15 倍行长上限 | 增加 INV-08/09，22 路径不变，原时间表改为一秒，按原边界调整测试输入并分行。原 R34 批准归档。本轮获一次额外方案复审许可。|
| R36 | §1–24 | 用户重启工作流：拒绝估高；优先减少长期持有和重复读取。旧批准失效 | 更新 03/04/06/08/09，新增 10/11；恢复 B 的 30 秒，加入原生排版、重排、摘要、退订；增 rich-markdown、request-usage、Sync、Prompt、helper、goal-http 和费用测试，扣除主线重叠。 |
| R37 | §4/6/8/10–11/13–16/18–19/22 | B-01 按可见任务持有租约并共享业务投影；B-02 原生焦点绑定末端；B-03 选区独立于费用；B-04 限定原文相同；B-05 监听排队提示 | 不增文件与 invariant。S、V、inline 增 selection、TaskViews、手动及延迟覆盖；NB-01 补无移动松手，NB-02 按场景复测。 |
| R38 | §4/6/8/10–19/22 | B-06 删除松开后按旧视觉行重建 focus 的中间设计。两端保留原生字符范围，只交接完全跨过且实际选中的 Markdown 宿主，排除后到内容 | 仅 S，未新增路径、正式断言或 invariant。E11 隔离验证；NB 与 Follow-up 延续。 |
| R39 | §4/6/8/10–16/18–20/22 | B-07 仅交接选中且直接节点已替换的轻量正文；流式和已变更内容留给原生更新，统一原生整段选择与首帧布局 | 仅 S；E12 及旧行为对照只在隔离副本。未增加路径、正式断言或 invariant。保留原有 Follow-up 和 NB-02，多轮实测见 E7。 |
| R40 | §1/4/6/8–19/22–24 | 首轮实现 B-08：自然高度、外框裁剪、根承接背景及内距，维持选区层级；NB-03 删两处重复注释；清除 R39 批准 | 仅 S，E13 隔离验证，无新增状态、文件、正式断言或 invariant；旧实施证据见 §24 |
| R41 | §1/4/6/8–19/22 | 正式 PTY 暴露早期 Home 回底，取消逐帧贴底副本，按当前容差判断；NB-04 分开原型和实际命令，清除旧批准 | S 净减 4 行，V 新增 B 可检出的行为，Shell 移除过时绑定；无新状态、文件或 invariant。用户补充高效精简要求。 |

旧轮次见上述 blob。R1 `ses_db43b7d53ffen3Pzkn5mOlTPk8` BLOCK；R2–4 未送；R5–20 `ses_db0e41e7fffeTsBdPIezGobJ7G`（R12/16/20 APPROVE，其余 BLOCK）。R21/22 实验和要求更新。
R23–34 `ses_d945dcabaffeK2m2yTuTD64yJe`，原文 516–977（R27/29/31–34 APPROVE，其余 BLOCK）；R35 `ses_d8f785104ffeVrs3ASCAuo1DVo` APPROVE，978–1148。

### 当前 GOAL 方案审计

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R36 | yes | B-01, B-02, B-03, B-04, B-05 | NB-01, NB-02 | BLOCK | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 2 | R37 | yes | B-06 | NB-01 已处理、NB-02 | BLOCK | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 3 | R38 | yes | B-07 | 无新增；NB-02 继续按场景量测 | BLOCK | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 4 | R39 | yes | No blocking findings | 无新增；保留 Home 慢样本并按场景复验 | APPROVE | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 5 | R40 | yes | No blocking findings | NB-03 已处理，NB-04 记录正式专项命令 | APPROVE | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 6 | R41 | yes | No blocking findings | 无新增，NB-04 已闭合 | APPROVE | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |

实质修订清批准。按每轮原文保存结论；只有同版 `No blocking findings` 与 `APPROVE` 可批准。

### R36 · 方案审计 1 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

R36 有 5 项阻塞问题。最严重的是屏外 Task 卡片可能反复触发子会话读取，直接违反用户要求的 I/O 约束。另外两条选区路径会丢失复制内容，两条布局路径会使滚动条位置失真。

以下引用使用：

- **B**：首次实施前的固定基线 `ee6d2adab`。
- **H**：当前集成父级 `5aeb21342`。
- **S**：`packages/tui/src/routes/session/index.tsx`。
- **D**：`/tmp/oc-pr18-bsunas.lgu6ua3f`。
- **P**：`D/z-stagecheck-1-index.tsx`，R36 方案期实际渲染原型。
- **Y**：`D/z-stagecheck-3-sync.tsx`，R36 方案期实际 Sync 原型。
- **V**：`D/z-stagecheck-4-session-message-render.test.tsx`，R36 方案期行为测试。

### B-01 屏外未结束的 Task 可能形成持续同步、释放、重挂循环

- **Violated invariant:** INV-02、INV-03、INV-06、INV-10；避免无意义的重复读取，保留活动任务的正确状态。
- **Evidence class:** reachable
- **Producer and execution path:** 后台 Task 已向父会话返回完成回执，但子会话仍 busy，或其 assistant 尚未完成。初始测量挂载 Task 并申请正文；屏外消息冻结后，Task cleanup 归还最后一份租约。Sync 无法保存完成计数，清除 `pageReady` 和 `fullSyncedSessions`。常驻助手根的 `contentVersion` 直接读取 `taskToolCount`，因此订阅了 `pageReady`。即使计数始终为 `undefined`，每次执行仍生成新数组，触发 `markMessageDirty`、解除冻结、重新挂载 Task，再次读取子页。
- **Source evidence:** `packages/opencode/src/tool/task.ts:464-487`；P:601-608、797-812、2264-2293、2686-2689、3852-3875；Y:430-455、463-478、1560-1562、1590-1632、1722、1765-1799；`node_modules/solid-js/dist/solid.js:147-153,241-246,640-642`；`node_modules/solid-js/store/dist/store.js:95-103,119-132`。
- **Canonical-plan evidence:** §10.3，405–422 行；§10.4，452–466 行；§18.3，720–723 行。
- **Responsibility owner:** Session 的 Task 正文租约与助手根布局失效路径。
- **Concrete behavioral consequence:** 即使用户停止操作，屏外活动 Task 也可能随渲染帧反复请求子会话的 message、status、todo、goal、diff 等资源。现有 `D/z-scenario-4-session-message-render.test.tsx:2020-2058` 只在可见单卡上验证 busy/unfinished，未覆盖屏外冻结与重新申请的组合。
- **Pre-R1 baseline behavior on the same path:** B 的 S:2321-2349 不订阅子页就绪状态；S:3786-3812 的 Task 在正文存活期间保有租约，S:816-847 在预算及年龄内不驱逐。释放子页不会通过布局签名唤醒原卡片。
- **Minimal correction direction:** 让助手根只响应实际改变卡片展示的业务值，消除正文租约自身的就绪变化对该租约重新申请的反馈，并隔离验证屏外活动任务静置及改宽时的读取次数。

### B-02 松开鼠标后回看选区中段会丢失待复制内容

- **Violated invariant:** INV-01、INV-02、INV-08；跨屏选择在明确复制或清除之前保持完整。
- **Evidence class:** reachable
- **Producer and execution path:** Windows 默认使用手动复制模式，其他平台也可通过既有配置启用。拖选跨过多屏 Markdown 后，R36 将中段改为可选择的轻量文本。松开鼠标后，用户滚轮回看中段，`prepareViewport` 将该消息切换为 `auto`，替换原先纳入 Selection 的文本节点。OpenTUI 的 `requestSelectionUpdate()` 只更新拖动中的选区，最终 `getSelectedText()` 过滤已销毁节点。
- **Source evidence:** `packages/core/src/flag/flag.ts:45-46`；`packages/tui/src/app.tsx:518-526,1230-1240`；`packages/tui/src/util/selection.ts:26-42,46-63`；P:644-651、670-708、756-785、2643-2674；`node_modules/@opentui/core/index-b5dpwnes.js:9284-9294,10192-10214`；`node_modules/@opentui/core/index-3209194d.js:5793-5805`；`node_modules/@opentui/solid/index.bun.js:576-613`。
- **Canonical-plan evidence:** §10.4，446–457 行；§10.5，485–489 行；§16，627 行。
- **Responsibility owner:** Session 驻留管理与原生 Selection 的生命周期交接。
- **Concrete behavioral consequence:** 用户松开鼠标时选区完整，回看其中一条消息后再按 Ctrl+C 或右键复制，剪贴板可能无提示地缺少该条助手正文。V:1349-1378 在松开时取样；V:1380-1425 松开后只检查两个用户端点，均未验证回看中段后的完整内容。
- **Pre-R1 baseline behavior on the same path:** B 的 S:688-710、794-824 将已形成选区覆盖的消息保持在驻留集合内。原测试 `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:855-899` 明确规定松开鼠标不等于清除选区。已形成的普通跨屏选区不会因回看中段而切换成另一棵正文树。
- **Minimal correction direction:** 在 Session 的驻留交接处保证有效选区所引用的正文持续有效，并用手动复制模式验证松开、滚轮回看、复制的完整结果。

### B-03 账本仍在读取时，跨屏直跳会跳过不可选择的测量正文

- **Violated invariant:** INV-01、INV-04；用户不需要等待后台费用读取才能完整选择历史消息。
- **Evidence class:** reachable
- **Producer and execution path:** 首次加载多组已完成助手消息时，共享账本请求尚未返回。对应屏外 Markdown 的初测节点是无正文的等高 `box`；`freezeMeasured` 因费用仍在 loading 而保留未测状态。此时开始拖选并直跳尾部，`prepareSelection` 明确跳过 `messageView[id] === undefined` 的消息，选区驻留分支也跳过没有 resident 的中段。原生选择遍历无法从空盒取得正文。
- **Source evidence:** P:586-592、694-708、779-788、805-812、2635-2674；`D/z-stagecheck-0-request-usage.ts:43-61,65-88`；`node_modules/@opentui/core/index-b5dpwnes.js:10216-10243`；V:1245-1275、1349-1378。
- **Canonical-plan evidence:** §10.2，386–398 行；§10.4，452–456 行；§10.5，485–489 行；§18.3，719–723 行。
- **Responsibility owner:** Session 的测量态与选区准入路径。
- **Concrete behavioral consequence:** 同一页费用请求越慢，越多中段助手保持空盒。用户在请求返回前完成跨屏选择，复制结果会保留用户消息或部分端点，却遗漏已加载的助手正文。当前测试分别验证慢账本和跨跳复制，遗漏两者同时发生的路径。
- **Pre-R1 baseline behavior on the same path:** B 的 S:579-585、2604-2644 在费用等待期间仍构建实际 Markdown 正文。B 的直跳选区存在 §8 E2 已确认的问题，本轮原始需求包含它的修复；R36 又引入了费用等待期间不可选择的独立中间状态。
- **Minimal correction direction:** 让选区准入以正文是否真实可选择为依据，解除对费用结算时机的依赖，并在延迟账本响应的同一场景验证完整跨跳复制。

### B-04 用户消息的冻结重排与实际折叠使用不同文本

- **Violated invariant:** INV-01、INV-04；同一宽度下，未访问消息与实际访问后的行高、后续偏移和 marker 一致。
- **Evidence class:** reachable
- **Producer and execution path:** 普通用户输入可以包含 HTML 实体。Prompt 按原文提交，OpenTUI Solid 创建文本节点时执行 `decodeHTML`。用户卡片的折叠门槛仍按原始 `content()` 计算，冻结投影却保存原生 `plainText`，在新宽度按解码后的字符串判断是否跨越折叠门槛。
- **Source evidence:** `packages/tui/src/component/prompt/index.tsx:1333-1344`；`packages/opencode/src/session/prompt.ts:1550-1562`；`node_modules/@opentui/solid/index.bun.js:615-621,671-675`；`node_modules/@opentui/core/index-b5dpwnes.js:2900-2902`；P:2007-2016、2036-2040、2095-2102、2144-2149；`packages/tui/src/util/collapse-tool-output.ts:28-40`。
- **Canonical-plan evidence:** §10.4，430–434 行；§10.5，470–479 行；§16，636–640 行。
- **Responsibility owner:** UserMessage 与 `promptLayout` 的文本和折叠投影。
- **Concrete behavioral consequence:** 例如单条用户消息包含连续 190 个 `&lt;`，无附件、时间戳关闭。100 列时原文与显示文本均未达到折叠门槛；改到 48 列时，760 个原始字符按 39 列已超过 17 行，而 190 个显示字符仍明显低于门槛。冻结重排漏掉折叠提示，首次访问时实际组件重新增加提示及间距，后续消息偏移和滚动范围随访问改变。
- **Pre-R1 baseline behavior on the same path:** B 的 S:2079-2088、2126-2128 直接保留真实文本；H 的 S:2110-2114、2155-2161 已增加原文门槛，但改宽仍由实际组件重排。R36 新增了依据另一份字符串决定几何的路径。
- **Minimal correction direction:** 统一用户卡片折叠判定与冻结投影的输入语义，仅在能证明等价时复用投影，并隔离比较含实体消息改宽后首次访问前后的逐根几何。

### B-05 排队状态变化未使冻结用户卡片失效

- **Violated invariant:** INV-02、INV-04；流式状态变化后，屏外布局与当前实际展示一致。
- **Evidence class:** reachable
- **Producer and execution path:** V1 在已有 assistant 运行期间允许其他 prompt 落库。用户查看较早历史时，新的排队消息可在屏外完成初测并冻结。assistant 完成或 Session 进入 idle 后，`pendingAssistantIndex` 改变，`QUEUED` 行应消失，但 R36 的用户根 `contentVersion` 仅依赖正文和附件数量，未监听该实际影响高度的状态。
- **Source evidence:** `packages/opencode/src/session/prompt.ts:1550-1562,1595`；`packages/opencode/test/session/prompt.test.ts:5905-5967`；`packages/opencode/src/session/processor.ts:1081-1086`；`packages/tui/src/util/session-pending.ts:29-38`；`packages/tui/test/routes/session/auto-review-render.test.tsx:789-819`；P:354-357、1880-1888、2083-2111、2165-2197；Y:1114-1117、1147-1150。
- **Canonical-plan evidence:** §10.4，430–434、462–466 行；§13，544–547 行。
- **Responsibility owner:** UserMessage 的几何失效条件。
- **Concrete behavioral consequence:** 排队结束后冻结卡片仍占用旧的排队提示行；有附件时还可能保留旧的额外内距。用户滚回该位置后根高度才收缩，改变滚动范围和定位。
- **Pre-R1 baseline behavior on the same path:** B 的 S:350-354、2072-2075、2162-2177 在原 30 秒、64 MiB 预算内仍挂载未访问的用户卡片，排队状态变化直接更新布局。R36 将未访问消息提前冻结，使这一缺失依赖进入正常短时使用路径。
- **Minimal correction direction:** 将实际改变用户卡片高度的排队展示状态交给现有单消息失效路径，并验证离底浏览时新增排队消息、完成及回看的几何一致性。

## Non-blocking findings

- **NB-01 — 跨跳操作的验证描述需更精确。** §10.5 第 489 行承诺跳转后直接松开及移动再松开。V:1349-1378 的两个参数分支均在跳转后执行 `moveTo`；`.temp/testing/pr18-local/drag.test.tsx:303-309`、`D/verify.cjs:304-308` 也在释放前移动。现有这些用例只能证明包含最后一次移动的路径。修订选区方案时应准确记录各操作序列的覆盖情况。
- **NB-02 — 性能结果继续按场景披露。** 独立读取 `D/r36-pre1-r1/result.json:43-46,77-80` 与 `D/r36-pre1-precheck/result.json:43-46,77-80`，300 条样本首屏约下降 23.4%，翻阅约下降 20.5%。§8 已正确标注为单对方案期原型结果，正式验收仍需 §18.4 的多轮集成父级对照。

## Follow-up

保留 §20 的三项既有记录：

1. 非终态更短文本快照的合并行为。
2. OpenTUI 异步语法隐藏导致的既有阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序。`D/n36-ci-integration.log` 保留失败，`D/n36-plain-integration.log:290-292` 记录非 TTY 分片的 1,538 通过、14 跳过、0 失败。

这些既有问题不作为本轮新增生产修复的授权。B-01 至 B-05 均涉及当前方案引入、扩大或未完成修复的行为。

## Rejected speculation

- 不将历史上的 10 倍、4 倍、50% 或固定 150 MiB 重新设为当前硬门槛。用户后续已说明约四成是理想收益，实际约束是减少不必要持有并保护操作体验和 I/O。
- 不要求缩短 30 秒复用时间、增加全局正文缓存、强制 GC、限制堆或改变历史分页。
- 不将成功有限列表之外的精确账本查询判为失败兜底。`packages/core/src/session/request-usage.ts:375-429,432-436` 明确存在历史请求恢复与有限列表的不同适用域。
- 不要求为无上游生产者的畸形事件扩展新的兼容输入或错误恢复路径。
- 不因文件数、原型行数或单一命名偏好判定过度设计。

## Requirement and traceability coverage

本轮覆盖完整 R36、原始用户要求、§15 的 29 个计划路径及直接受影响的生产者、消费者和验证接缝。

| 范围 | 独立核查结果 |
|---|---|
| 固定基线与交付范围 | 核实 B、H、两棵 Git 树、23 个主线提交及原 PR `19ca8e9b4` 的父级和计划 blob；原 PR 未作为当前分支上的新增提交保留。 |
| 启动与作用域 | 核查 worker 角色、V1 图、Location 补全、bootstrap 替换、闭合根、Effect MemoMap 与独立运行释放。`Layer.suspend` 的记忆化有实际依赖语义依据。 |
| CLI 与插件 | 核查 ACP、debug file/skill/v2、MCP、providers 和 TUI 插件的实际加载及调用边界；既有 ACP 子进程测试覆盖真实协议入口。 |
| 300 条历史与导航 | 数据窗、ID 顺序、原始 Part、Home/End、消息定位、review 锚点、滚动条生产路径均有映射；B-04、B-05 阻止几何保证成立。 |
| 驻留与选区 | 核查初测、活正文、冻结、容量、时间、选区、重排和原生销毁；B-02、B-03 阻止完整复制保证成立。 |
| Task、费用与事件 | 核查后台及恢复根会话、插件租约、持久账本、历史查询、进行中资源、重连、Goal 事件及四处订阅释放；B-01 阻止 Task I/O 保证成立。 |
| 行为测试 | 比对 B 的既有测试与方案期红绿夹具；确认原有预算、老化、跟随、选择、展开和成长测试的迁移方向。上述阻塞路径仍需单独验证，遵守只保留能检出 B 原始问题的新增回归断言这一要求。 |
| 资源与发布验证 | 核实隔离驱动、原型生产输入清单、真实进程采样方式、两份原生结果、独立数据库与锁报告、现行 Guard 入口及行长公式。正式全量、实际差异和提交钩子仍属于实施阶段。 |

反向追溯方面，按需加载、组合共享、退订、真实布局、轻量排版投影、账本资源及完成 Task 摘要均有明确成本来源。当前阻塞主要来自这些机制之间的生命周期和输入语义未对齐。优先简化现有失效与驻留决策，无需扩大产品接口或新增独立恢复机制。

本轮执行了只读 Git 检查并直接审阅源码、测试及已落盘实验材料；未执行额外 Shell 实验。B-01 至 B-05 的证据分类均为可达路径，未冒充本轮实跑结果。

## Primary-path and fallback verdict

- 启动与 Effect 组合共享保持原有命令和服务入口，未发现新增失败后替代成功路径。
- 费用读取的单组、批量、成功有限页缺项及失败不可用分支有明确合同依据。方案期原型已删除工作树候选中的失败后逐条扇出。
- 原生布局作为唯一高度来源的方向成立，但用户消息重排尚未保持等价，Task 释放仍可能反向触发读取，Selection 交接尚不能覆盖完整操作生命周期。
- 暂未发现新的诊断成功伪装或超过 10% 诊断预算的证据。§11 的 3/95 仍是设计估算，实施审计应按实际差异核验。

**主路径结论：不通过。** 正确的修订方向是减少状态之间的相互触发，在现有 owner 内保证排版与选择语义一致，避免增加补读、补滚或备用复制算法。

## Release verdict

**BLOCK — R36，当前 GOAL 第 1/6 轮方案审计，full-scope。**

保留 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision，记录 B-01 至 B-05 的处理及 Revision Delta，再进行完整范围复审。当前不得批准实施或提交。
````

### R37 · 方案审计 2 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

R37 已修复上一轮指出的 5 条具体路径，但新增的选区重投影仍有 1 项阻塞性回归：**终端改宽后，手动复制可能带入用户没有选中的下一条消息。**

### B-06 改宽后按旧视觉行恢复选区末端，可能越过原消息边界

- **Violated invariant:** INV-01、INV-02；跨屏拖选、改宽和回看之后，复制内容仍须对应用户实际选择的正文。
- **Evidence class:** reachable
- **Producer and execution path:** Windows 默认启用手动复制，其他平台也可使用已有配置。用户从前一条消息开始拖选，在一条自动换行的长用户消息末尾松开。R37 的 `rememberFocus` 保存末端节点和旧的相对视觉行；改宽后 `syncSelection` 仍将旧行偏移加到新节点位置，并在滚轮回看时调用 `renderer.updateSelection`。OpenTUI 据此重新遍历选区范围内的可选择节点，包含原先没有选中的后续消息。
- **Source evidence:** `packages/core/src/flag/flag.ts:45-46`；`packages/tui/src/app.tsx:518-526,1229-1240`；`packages/tui/src/util/selection.ts:26-42,46-63`；`packages/tui/src/routes/session/layout.ts:12-25`；`/tmp/oc-pr18-bsunas.lgu6ua3f/z-r37-proto-1-index.tsx:743-785,2123-2135,2177-2182`；`node_modules/@opentui/core/index-3209194d.js:5711-5725,5767-5783,5793-5817`；`node_modules/@opentui/core/index-b5dpwnes.js:10166-10190,10209-10244`。
- **Canonical-plan evidence:** `docs/plans/tui-ten-x-memory-efficiency.md:341-347,510-520,604,739-746`，§8 E9、§10.5、§14、§18.2。
- **Responsibility owner:** Session 对已松开选区的端点保存与重投影。
- **Concrete behavioral consequence:** 可使用无附件、时间戳关闭的普通用户消息，正文为 600 个连续 ASCII 字符。在 48 列终端，用户正文宽度为 39 列，正文占 16 行；100 列时宽度为 91 列，正文占 7 行。两种宽度均未触发折叠。若原选区末端落在第 16 行，记录的相对偏移为 15；改宽后仍使用该偏移，焦点会落到实际正文结束位置之后。跨消息选区的容器包含后续消息，改变滚动位置即可触发重新投影，将其正文纳入剪贴板。现有 `/tmp/oc-pr18-bsunas.lgu6ua3f/z-r37-checks-4-session-message-render.test.tsx:1950-2025,2029-2053` 的改宽检查以短单行用户标记为端点，验证了两端之间的高度变化，未验证端点自身换行变化。
- **Pre-R1 baseline behavior on the same path:** B `ee6d2adab` 的 `packages/tui/src/routes/session/index.tsx:688-710,794-824` 保留已选节点，不在松开后按旧视觉行重新指定全局焦点。OpenTUI 的 `requestSelectionUpdate()` 只更新拖动中的选区。该路径不会因终端改宽和普通滚轮回看，主动将原选区之外的下一条消息加入选区。
- **Round basis (later rounds):** introduced by delta；R37 为解决 B-02 新增的 `rememberFocus`、末端 WeakMap 和 `syncSelection`。
- **Minimal correction direction:** 保持原生选区对正文范围的权威性，避免用已经失效的视觉行偏移重建用户选择；通过跨消息、多行端点、双向改宽及回看后的精确剪贴板对照验证。

## Non-blocking findings

上一轮 NB-01 已处理。R37 的四种跨跳测试中，`release` 分支在跳转后直接松开，见 `/tmp/oc-pr18-bsunas.lgu6ua3f/z-r37-proto-4-session-message-render.test.tsx:1349-1389`。

上一轮 NB-02 继续按场景记录。独立读取 `r37-pre1-pre37/result.json:43-46,77-80,111-114,213-228`，方案期单对样本的结果为：

| 阶段 | 固定基线 B | R37 原型 | 降幅 |
|---|---:|---:|---:|
| 首屏 | 732.01 MiB | 536.76 MiB | 26.7% |
| 翻阅 | 813.16 MiB | 634.75 MiB | 21.9% |
| 停留 3 秒 | 872.87 MiB | 641.34 MiB | 26.5% |
| 峰值 | 922.60 MiB | 688.24 MiB | 25.4% |

两端均完成 300 条消息、1,089 次翻阅检查。该结果支持继续当前精简方向，正式收益仍须按 §18.4 完成 B/H/实际实现的多轮配对。

## Follow-up

保留 §20 的三项既有记录：

1. 非终态更短文本快照的单调合并行为。
2. OpenTUI 异步语法隐藏产生的既有阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及对应 CI 环境差异。

本轮未将上述问题升级为新增 invariant。

## Rejected speculation

- 不要求进一步缩短 30 秒复用期限、限制堆、主动 GC 或增加跨会话全局缓存。
- 不将成功有限账本页缺项后的历史精确查询认定为失败兜底；该路径有真实的存量数据合同。
- 不要求为 SDK 已保证的 Task `state.input` 增加额外的缺省对象或兼容解析。
- 不因本轮新增 `TaskViews`、消息状态或文件行数本身拒绝方案；判断依据是实际生命周期、行为结果及新增复杂度的必要性。

## Requirement and traceability coverage

本轮重新核对了完整原始需求、R37 全文、R36→R37 的实际原型差异、固定基线 B、集成父级 H、全部 29 个计划路径及直接相关的生产者和消费者。当前 HEAD 和 `origin/dev1-smark` 仍为 `5aeb2134274c13ab0e780753764ac4d2553a0c11`。

### 上轮阻塞项复核

| Finding | 本轮结论 | 独立核查 |
|---|---|---|
| B-01 | 已解决 | Task 租约迁至常驻助手根，布局签名读取实际展示文字，子页就绪变化不再经短命正文驱动重新申请。原型 `z-r37-proto-1-index.tsx:2293-2305,3864-3945`；组合探针 `z-r37-checks-4-session-message-render.test.tsx:1816-1843,2087-2112`。 |
| B-02 | 原路径已解决 | 有效选区中段具有明确的轻量正文状态；松开后回看支持重新投影。新端点方案另产生 B-06。 |
| B-03 | 已解决 | `prepareSelection` 不再跳过等待费用的初测根；`selection` 状态独立提供可选择文字。原型 `z-r37-proto-1-index.tsx:703-717,2672-2711`。 |
| B-04 | 已解决 | 用户快速重排限定单文本 Part，并要求原文与原生显示文本相同。原型 `z-r37-proto-1-index.tsx:2026-2048`。 |
| B-05 | 已解决 | 用户根高度签名纳入 `queued()`；组合探针分别验证 idle 与 assistant 完成，覆盖有无附件。原型 `z-r37-proto-1-index.tsx:2116-2144`。 |

### 完整范围复核

- **后台与启动：** 重新核对 worker 角色、V1 构图、替换、Location 补全、MemoMap 作用域、封闭根与 CLI 惰性加载。Core 和 Opencode 的候选差异与上一轮一致。
- **历史与同步：** 保留 300 条数据窗、SSE 合并、终态释放事实、删除、显式插件租约、重连和已退出页面的订阅清理。
- **正文与滚动：** 重新核对真实原生测量、容量预算、冻结重排、折叠、Task 展示、导航及滚动标记。实体和排队状态的两个几何缺口已经闭合。
- **费用与 Task：** R37 的费用、Sync、富文本原型与 R36 内容一致；Task 生命周期调整由 E8 的重复读取与延迟标题问题直接支持。
- **测试与发布：** 对比方案期红测及绿测文件，确认两份新增行为测试输入一致；检查隔离构建输入、报告、现行 Guard、包内测试和最终提交范围。实际实现的全量门禁属于下一阶段。
- **复杂度增量：** 本轮增加的 Task 业务投影、共享可见性和选区轻量正文都有对应行为依据。撤销 Task owner 调整会重新暴露 B-01。选区末端重投影需要进一步精简或修正，B-06 的解决不应扩展为第二套复制算法、整份历史文本缓存或额外定时补偿。

本轮仅进行了只读 Git 检查及源码、测试、实验材料审阅。B-06 为可达性证明，未将其表述为本轮已运行的反例。

## Primary-path and fallback verdict

- 费用、后台组合、命令加载、Goal 适配及订阅清理保持单一主路径。
- R37 将 Task 正文租约与短命渲染树解耦，符合第一处错误转换的修复方向。
- 新增选区中段状态继续复用 OpenTUI 排版与 Selection，具有明确的资源和行为依据。
- 新增诊断面估算为 4/108，未发现新增失败后替代成功路径。
- 已松开选区的末端重投影仍可能改变原始选择内容，因此选区主路径暂不通过。

## Release verdict

**BLOCK — R37，当前 GOAL 第 2/6 轮方案审计，full-scope。**

R36 的 B-01 至 B-05 已闭合。本轮保留新增阻塞项 B-06。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision，记录 Revision Delta，并对修订后的完整方案复审。
````

### R38 · 方案审计 3 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

R38 已解决 B-06 的多行端点越界问题。本轮发现 1 项由新选区交接机制引入的回归：**用户松开鼠标后，同一条流式回复新增的 Markdown 块可能被加入剪贴板。**

### B-07 中段选区按宿主重新选择全部缓冲，会选入松开鼠标后生成的正文

- **Violated invariant:** INV-01、INV-02；保留用户实际选择的内容，流式更新与普通滚动不得无提示地扩大已经完成的选区。
- **Evidence class:** reachable
- **Producer and execution path:** 一条 assistant 正在输出时，用户仍可提交排队消息，因此运行中的 assistant 可以位于两条用户消息之间。用户跨过这条回复完成拖选，R38 的 `rememberSelection` 将其 TextPart 外盒加入 `middle`。随后模型通过同一 Part 的 `text-delta` 追加独立段落或代码块，OpenTUI 在已有外盒下创建新的可选缓冲。用户滚轮回看时，`bindMiddle` 遍历该外盒下所有尚未选中的缓冲，对每个缓冲构造全选范围并加入原 Selection。
- **Source evidence:** `packages/opencode/src/session/processor.ts:932-962`；`packages/opencode/src/session/session.ts:458-473`；`packages/opencode/test/session/prompt.test.ts:5913-5967`；`packages/tui/test/routes/session/auto-review-render.test.tsx:789-819`；`/tmp/oc-pr18-bsunas.lgu6ua3f/z-r38-proto-3-sync.tsx:560-603,756-781`；`/tmp/oc-pr18-bsunas.lgu6ua3f/z-r38-proto-1-index.tsx:767-813,2449-2467,2680-2698,2729-2748`；`node_modules/@opentui/core/index.js:8107-8114,8863-8881,9430-9445,9499-9503`；`node_modules/@opentui/core/index-b5dpwnes.js:2783-2798,3063-3078,10192-10229`；`packages/tui/src/util/selection.ts:26-42`。
- **Canonical-plan evidence:** `docs/plans/tui-ten-x-memory-efficiency.md:354-360,524-534,619,754-762`，§8 E11、§10.5、§14、§18.2。
- **Responsibility owner:** Session 的 Markdown 驻留切换与原生 Selection 交接。
- **Concrete behavioral consequence:** 在手动复制模式下，从前一条用户消息拖选至排队消息，松开时中间回复只有 `FIRST`。随后同一 TextPart 追加 `\n\nAFTER_STREAM`，形成新的顶层 Markdown 块。滚轮回看再按 Ctrl+C 时，新块会被当作旧选区的替换缓冲加入复制结果。即使该回复一直驻留、没有发生虚拟化替换，当前 `bindMiddle` 也会执行这一操作。现有隔离探针 `z-r37-r38-evidence-4-session-message-render.test.tsx:2421-2465` 验证了新增 Message 和新增 Part，但这两种输入都会产生新宿主，无法检出已有宿主内部新增缓冲的情况。
- **Pre-R1 baseline behavior on the same path:** B `ee6d2adab` 的 `packages/opencode/src/session/processor.ts:984-1004` 与 `packages/tui/src/context/sync.tsx:528-571` 已支持同一 Part 的持续追加。B 的 `packages/tui/src/routes/session/index.tsx:688-710,2604-2644` 保留选中正文并使用相同的顶层 Markdown 分块；鼠标松开后没有将新增 Markdown 子节点主动加入原选区的逻辑。OpenTUI 自身的 `requestSelectionUpdate()` 也只更新拖动中的选区。
- **Round basis (later rounds):** introduced by delta；R38 为解决 B-06 新增的 `middle`、`markdownHost` 与 `bindMiddle`。该路径相较固定基线出现可达的复制内容回归。
- **Minimal correction direction:** 将选区交接限定在真实发生的驻留正文替换上，保留未被替换正文的原生选区，不要把宿主内所有后来出现的缓冲视作原选择的一部分；用同一 Part 追加独立 Markdown 块的隔离对照验证。

## Non-blocking findings

无新增非阻塞项。前两轮的 NB-01 已处理，NB-02 继续按场景记录实测收益。

## Follow-up

保留 §20 的三项既有记录：

1. 非终态更短文本快照的单调合并行为。
2. OpenTUI 异步语法隐藏导致的既有阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及对应 CI 环境差异。

B-07 涉及当前新增代码主动改变已完成选区的行为，不能归入上述既有问题。

## Rejected speculation

- 不要求为选区新增整份剪贴板副本、全局正文缓存、第二套 Markdown 解析器或额外定时器。
- 不要求为没有实际生产者的异常输入建立额外兼容路径。
- 不以未达到历史上的 40%、50% 或更高理想收益作为本轮阻塞依据。
- 不因新增 WeakMap 或代码行数本身判定过度设计；阻塞依据是选区交接实际扩大了原选择范围。

## Requirement and traceability coverage

本轮重新审阅完整原始需求、R38 全文、R37→R38 实际原型差异、固定基线 B、集成父级 H、全部 29 个计划路径及直接受影响的行为链。HEAD 与 `origin/dev1-smark` 仍为 `5aeb2134274c13ab0e780753764ac4d2553a0c11`。

### 上轮阻塞项复核

**B-06 已解决。** R38 删除了按旧视觉行重新指定全局 focus 的路径。端点继续使用原生节点保存的字符范围，只有完全跨过的中段进入新交接逻辑。

独立比对了 B/H、R37 与 R38 的多行端点隔离夹具，确认使用相同的 8 种宽度、方向和选择范围组合。`z-r37-r38-evidence-4-session-message-render.test.tsx:2378-2420` 同时比较改宽前、改宽后及滚轮回看后的实际复制内容，能够检出 B-06。

R36 的 B-01 至 B-05 保持闭合。R38 没有撤销 Task 生命周期修复、费用等待期间的可选择正文、用户实体投影限制或排队状态失效。

### 完整范围复核

| 范围 | 核查结果 |
|---|---|
| 基线与范围 | B 的 Git 树、H 的 Git 树和原 PR 计划 blob 均与记录一致；保留既有主线变化及无关工作树内容。 |
| 后台与命令 | worker 组合共享、Location 补全、作用域、闭合根及 CLI 惰性加载与 R37 一致。 |
| 数据与 I/O | 300 条数据窗、Part 合并、账本批量与精确查询、Task 订阅、释放及重连路径未发生新的实质变化。 |
| 渲染与滚动 | 原生测量、正文预算、折叠、改宽、锚点、导航及滚动标记保持原设计。 |
| 选择与复制 | B-06 的端点问题已闭合；迟到 Message、Part 的隔离测试有效。同一已选 Part 内部的新增 Markdown 块仍受 B-07 影响。 |
| 测试敏感性 | 正式测试文件与 R37 一致。端点和迟到内容的新增验证保留在隔离实验中，符合禁止保留仅针对中间方案断言的要求。 |
| 验收与提交 | 核对原型生产指纹、独立数据库与锁报告、cards、marker、Guard 和提交边界；正式全量及实际差异仍属于后续实施阶段。 |

### 资源证据

直接读取 `D/r38-pre1-pre38/result.json:43-46,77-80,111-114,213-228`，其中 `D=/tmp/oc-pr18-bsunas.lgu6ua3f`。

| 阶段 | 固定基线 B | R38 原型 | 降幅 |
|---|---:|---:|---:|
| 首屏 | 732.01 MiB | 536.54 MiB | 26.7% |
| 翻阅 | 813.16 MiB | 635.01 MiB | 21.9% |
| 停留 3 秒 | 872.87 MiB | 671.33 MiB | 23.1% |
| 峰值 | 922.60 MiB | 749.32 MiB | 18.8% |

原型完成 300 条消息、1,089 次翻阅。独立数据库与锁、cards 和 marker 的已落盘报告共 24 项检查通过。当前数据仍为方案期单对结果，正式收益需执行 §18.4 的多轮配对。

本轮使用只读 Git 检查，并直接审阅源码、测试和已落盘实验材料。B-07 的分类是可达性证明，未将其表述为本轮实跑结果。

## Primary-path and fallback verdict

费用、后台组合、命令加载、Goal 适配、Task 生命周期及订阅清理继续保持单一主路径。新增诊断面估算为 4/113，未发现新增失败后替代成功路径。

R38 放弃按旧行偏移重建全局选区，符合简化方向。当前剩余问题在于 `bindMiddle` 将正常流式渲染产生的新缓冲与驻留切换产生的替换缓冲混为同一类。应收窄交接职责，避免继续扩大选区恢复机制。

**主路径结论：不通过。**

## Release verdict

**BLOCK — R38，当前 GOAL 第 3/6 轮方案审计，full-scope。**

B-01 至 B-06 已闭合。本轮新增阻塞项 B-07。

保持 `Approved revision: none`、`Implementation allowed: no`。修订同一 canonical plan，递增 revision，记录 Revision Delta，并对修订后的完整方案重新审计。
````

### R39 · 方案审计 4 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞项。NB-01 已闭合，NB-02 的分场景量测要求已纳入 R39 的三轮方案期对照及正式验收步骤。

保留首轮 Home 耗时 119.35 ms 的慢样本记录。三轮中位数为 66.74 ms，固定基线为 63.85 ms，正式验收继续按 §18.4 核对真实 PTY 延迟和画面。

## Follow-up

保留 `docs/plans/tui-ten-x-memory-efficiency.md:876-883` 的四项既有行为：

1. 非终态更短文本快照的单调合并行为。
2. OpenTUI 异步语法隐藏导致的既有阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及对应 CI 环境差异。
4. 原生选区内同一缓冲随续写更新、流式结束时原块重建可能丢失既有范围的行为。

第四项已有 B/H 与 R39 的同路径对照。保留原生行为，独立新增 Markdown 块不得混入已经完成的选择。

## Rejected speculation

- 不要求进一步缩短 30 秒复用时间、主动 GC、限制堆或引入跨会话全局缓存。
- 不要求为选择复制另存完整剪贴板、重建第二套 Markdown 解析或维护全局选区恢复机制。
- 不将成功有限账本页缺项后的精确历史查询认定为失败兜底。
- 不将缺少实际生产者的异常数据或未来扩展需求作为新增防御逻辑的依据。
- 不以历史上的固定比例或单个绝对内存数字替代用户后续明确的验收口径。

## Requirement and traceability coverage

本轮已按完整原始需求复审 R39、R38→R39 Revision Delta、固定基线 B、集成父级 H、全部 29 个计划路径及其直接影响的生产者、消费者和验证接缝。

固定基线仍为 `ee6d2adabbe4917087cdce99f6034ce46ca25e8c`，当前 HEAD 与 `origin/dev1-smark` 均为 `5aeb2134274c13ab0e780753764ac4d2553a0c11`。

### 前轮阻塞项复核

| Finding | 结论 | 当前方案证据 |
|---|---|---|
| B-01 屏外 Task 重复读取 | 已闭合 | 稳定的 Task 业务订阅与短命正文分离，布局只依赖展示内容。§10.3、E8。 |
| B-02 松开后回看丢失正文 | 已闭合 | 仅交接真实发生替换的选中轻量正文，保留两端原生范围。§10.5、E9。 |
| B-03 费用等待期间漏复制 | 已闭合 | 选区准入独立于账本结算，未测正文也可进入选择状态。§10.5、E9。 |
| B-04 实体文本重排失真 | 已闭合 | 用户快速投影限定单文本 Part 且原文与实际显示文字相同。§10.5、E10。 |
| B-05 排队状态高度失效 | 已闭合 | 用户消息签名包含 `queued()`。§10.4、E10。 |
| B-06 多行选区末端越界 | 已闭合 | 删除依据旧视觉行重建全局焦点的路径，端点仍由原生缓冲持有字符范围。E11。 |
| B-07 新增流式块混入选区 | 已闭合 | 只交接松开时已选中的轻量正文及其直接替换节点；流式和实际内容变化交给原生更新。E12。 |

### R39 Revision Delta

独立比对 R38 与 R39 的生产原型、正式测试输入及隔离探针。实质生产变化仅位于 Session 渲染文件，其他计划生产路径及正式测试保持一致。

R39 原型 `D/z-r39-proto-1-index.tsx:610-619,695-713,739-829,2696-2773` 中：

- 未完成助手继续使用真实正文，后续流式分块不触发全选。
- `rememberSelection` 仅记录实际选中的轻量节点。
- `bindMiddle` 仅处理仍连接渲染树且直接正文已经替换的宿主。
- 已变更正文恢复活视图，避免反复替换并误选新增内容。
- 原生选择范围和当前内容在同一同步交接中处理，不修改原始 Part 数据。

其中 `D=/tmp/oc-pr18-bsunas.lgu6ua3f`。

已核对 `D/z-r39-evidence-4-session-message-render.test.tsx:2468-2706` 的 26 项新增隔离场景，其测试输入与 `D/z-r39-base-0-session-message-render.test.tsx` 一致。覆盖可见流式、跨屏流式、同 Part 追加独立段落与代码块、完成后编辑、多 Part、中文及文本预算切换。相关中间方案专用断言保留在隔离验证中，未进入正式回归测试。

本轮增长用于修复已证实的选区回归。直接撤销交接会重新暴露 B-02；恢复全局焦点重投影会重新暴露 B-06；按宿主全量补选会重新暴露 B-07。当前职责限定有实际行为依据。

### 完整范围及质量核查

- **启动与后台：** worker 角色、Effect 组合记忆化、Location 补全、替换、独立作用域及释放路径保持一致。
- **CLI：** ACP、debug file/skill/v2、MCP、providers 和插件的惰性加载保留原命令行为及错误边界。
- **历史与同步：** 保留 300 条数据窗、实时合并、删除事实、正文租约、账本、重连和页面卸载清理。
- **布局与交互：** 核对原生测量、滚动条标记、宽度变化、折叠、选择、导航、流式增长和驻留预算。
- **代码质量：** 新增概念均能映射至已确认的成本或交互约束；没有新增依赖、配置、迁移或公共产品接口。R39 预估生产净增 255 行，最大既有大文件净增 92 行，处于计划预算内。实际行长、Guard 和类型结果仍以实施后机械检查为准。
- **验证与交付：** 包级测试、全量分片、隔离构建、独立数据库与锁、无头截图、Git 范围和单次提交门禁均有明确执行路径。

### 资源证据

独立读取六份 `result.json`，核对二进制及夹具指纹，并重新计算各阶段中位数。六次均记录 300 条可读消息、1,089 次翻阅及成功状态。

| 指标 | 固定基线 B | R39 原型 | 变化 |
|---|---:|---:|---:|
| 首屏总内存 | 732.01 MiB | 552.88 MiB | −24.5% |
| 翻阅总内存 | 813.16 MiB | 633.54 MiB | −22.1% |
| 停留 3 秒 | 833.85 MiB | 653.47 MiB | −21.6% |
| 空闲总内存 | 818.91 MiB | 638.36 MiB | −22.0% |
| 峰值总内存 | 905.03 MiB | 698.14 MiB | −22.9% |
| 总 CPU | 42.22 s | 40.31 s | −4.5% |
| 后台翻阅 CPU | 1.91 s | 0.77 s | −59.7% |
| 读取次数 | 4,852 | 4,209 | −13.3% |
| 写入次数 | 8,642 | 8,563 | −0.9% |
| 翻页 p95 | 44.15 ms | 44.06 ms | −0.2% |

另核对 R39 的 isolate、cards、marker 已落盘报告，合计 24 项检查通过。

上述结果属于方案期原型与固定基线对照。实施后仍须完成 §18.4 的干净 H、实际实现及 B 的正式配对，区分主线收益和本任务收益。

本轮使用只读 Git 检查及直接源码、测试和实验材料审阅，未重新执行额外 Shell 实验。

## Primary-path and fallback verdict

**通过。**

- 原生排版继续作为消息高度与滚动定位的权威来源。
- Selection 交接复用原生字符范围和选择接口，已删除旧视觉偏移重投影及按宿主补选全部后到缓冲的中间方案。
- Task 状态、正文租约和完成计数分别归属现有业务视图与 Sync。
- 账本读取区分单组、成功有限页缺项及读取失败，失败不扇出替代查询。
- worker 共享局限于同次构建的组合节点，不改变普通调用和独立运行语义。
- 未发现新增失败后替代成功路径。§11 的诊断面估算为 4/118，低于 10% 上限。

## Release verdict

**APPROVE — R39，当前 GOAL 第 4/6 轮方案审计，full-scope。**

B-01 至 B-07 全部闭合。

批准仅适用于 `docs/plans/tui-ten-x-memory-efficiency.md` 的 **R39**。记录本轮完整裁决后，允许进行以下管理性状态转换：

```text
Status: approved
Revision: R39
Approved revision: R39
Implementation allowed: yes
```

本次为方案批准。实际实现、正式验证、独立实现审计及单次提交仍须按已批准方案完成。
````

### R40 · 方案审计 5 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-04 隔离原型与正式专项验证的命令标识应区分

`docs/plans/tui-ten-x-memory-efficiency.md:614-615,648-660,683` 已明确正式验证只能覆盖测试夹具。列出的 `z-r40-flat-cases.sh` 第 45 行仍会将 Session 原型复制到隔离源码树。

该脚本适用于方案期实验。正式实施时应沿用只替换测试夹具的执行方式，记录实际命令，并核对参与测试的 Session 源码与工作树一致。已有 `z-impl39-cases.sh:45-47` 和 `z-r40-control.sh:45` 提供了对应执行接缝。

正式验证的行为、范围和禁止覆盖生产源码的约束已经明确，此项属于执行记录澄清。

NB-03 在 R40 原型中已闭合，两处重复注释均已删除。

## Follow-up

保留 `docs/plans/tui-ten-x-memory-efficiency.md:748-763` 的四项既有行为：

1. 非终态更短文本快照的单调合并。
2. OpenTUI 异步语法隐藏造成的阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及 CI 环境差异。
4. 原生选区内同一缓冲随续写变化、结束重建可能丢失已有范围的行为。

保留 §24 首轮实现审计中记录的语音夹具额外请求和原 Guard 进程环境快照缺失两项验证局限。R40 未改变这些路径。

## Rejected speculation

- 不要求为了修复 B-08 新增滚轮拦截、正文偏移复位或独立滚动状态机。
- 不要求额外维护选区副本、独立剪贴板或第二套消息高度算法。
- 不将仅针对 R39 折叠回归的六项隔离断言加入正式测试。固定基线 B 尚无该折叠功能。
- 不要求缩短 30 秒复用窗口、限制堆、强制 GC、关闭高亮或改动依赖。
- 不把单次资源样本解释为所有会话都能达到固定比例的收益。

## Requirement and traceability coverage

本轮按原始完整需求、固定基线 B、集成父级 H、R40 全文及其 Revision Delta、全部 29 个计划路径和直接影响的生产者、消费者与测试接缝复审。

| 审计对象 | 核对结果 |
|---|---|
| 固定基线 B | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 集成父级 H | `5aeb2134274c13ab0e780753764ac4d2553a0c11` |
| 当前分支 | `pr-18`，HEAD 与本地 `origin/dev1-smark` 一致 |
| Canonical plan | R40，`audit-required`、`Approved revision: none`、`Implementation allowed: no` |
| 计划路径 | 22 个生产文件、6 个测试文件、1 个 canonical plan |
| 工作树 | 生产与测试仍为上轮 R39 候选，R40 变更限于隔离原型 |
| 索引 | 空，无关 `.opencode/tool` 改动保持原状 |

### R39 → R40 Revision Delta

独立比较 R39 工作树、R40 原型、正式测试输入和生产文件指纹。22 个生产文件中，只有 `packages/tui/src/routes/session/index.tsx` 的原型发生变化。正式测试保持上轮输入。

R40 实质调整为：

- 将用户正文的限高和裁剪移回外框，内部文本保持自然高度。
- 背景、hover、内距和防收缩属性移至已有消息根，删除重复背景盒。
- `messageLayout` 对用户读取根的直接子节点，`promptLayout` 从裁剪框读取实际正文。
- 保留单文本 Part、原文与显示文字一致、实测固定间距及原生重排的适用条件。
- 删除 NB-03 的两处重复注释。

对应原型为 `/tmp/oc-pr18-bsunas.lgu6ua3f/z-r40-flat-0-index.tsx:2069-2092,2112-2128,2171-2224`。

### B-08 复核

**方案层面已闭合。**

原生滚轮处理链见 `node_modules/@opentui/core/index-b5dpwnes.js:1258-1264,2828-2841,2862-2898,9284-9293` 和 `index.js:10714-10753`。保留正文自然高度能够消除卡片内部的垂直滚动范围，由 Session 的 ScrollBox 继续响应滚轮。

同时核对 `index-b5dpwnes.js:10157-10189`。原生选择从正文父节点开始，每次更新只能向上扩展一级。只恢复外框、保留原背景盒会增加一级祖先，影响快速跨屏选择。R40 将背景职责移至现有根，维持原来的选择层级，直接解决两项约束，没有新增状态或事件分支。

六项临时输入见 `D/z-r40-flat-cases-1-session-message-render.test.tsx:2708-2755`，其中 `D=/tmp/oc-pr18-bsunas.lgu6ua3f`。独立核对 H、R39 和 R40 所用滚轮夹具一致，覆盖固定视口、可滚动会话、展开再收起、窄屏换行、老化后回看及迟到更新。

已直接读取真实 PTY 报告及对应截图：

| 场景 | H | R39 | R40 原型 |
|---|---|---|---|
| 底部滚轮后 | 001–015 | 002–016 | 001–015 |
| 收起、改窄后滚轮 | 001–015 | 003–017 | 001–015 |
| 首页往返后再滚动 | 001–015 | 已找不到 002 | 001–015 |
| 展开完整正文 | 保留 | — | 001–032 |

`D/verify-wheel.cjs:285-310` 使用真实终端滚轮输入、展开收起和 Home/End 操作。H 与 R40 各 6 项通过、35 张截图；R39 的对应检查实际失败。

R40 另外三份 `cards`、`anchor`、`dialogs` 报告合计 26 项、157 张截图，全部通过。跨屏复制保留 24/24 个标记，六次改宽及前文增长的阅读锚点保持第 2 行。

### 全部既有行为复核

| 范围 | 本轮结论 |
|---|---|
| B-01 Task 屏外重读 | 稳定业务订阅、完整页租约、终态计数与失效条件保留。 |
| B-02、B-03 选区回看和费用等待 | 保留选中轻量正文交接，慢账本不阻止复制。 |
| B-04 实体文本重排 | 新裁剪结构继续比较原文与实际 `plainText`，不采用解码后的字符数推断折叠。 |
| B-05 排队状态 | 用户内容签名继续包含 `queued()`。 |
| B-06 多行端点 | 保留原生字符范围，不恢复旧视觉行重投影。 |
| B-07 同 Part 后到内容 | 保留直接节点身份交接，未完成助手继续由原生正文处理。 |
| 启动及后台 | worker 组合共享、普通调用、独立 Scope、Location 和命令惰性加载维持原批准设计。 |
| 历史及资源 | 300 条窗口、30 秒复用、64 MiB 容量预算、上下各一屏、账户数字及退出退订均保留。 |
| 主线及交付 | 保留 H 的录音、右键、撤回重做、工具预览、归档和 Guard 约束。 |

前轮 91 项组合探针保持原输入，本轮仅附加六项滚轮隔离探针。B/H 的迟到内容对照仍使用相同的 26 项输入。正式回归测试继续遵守 B 的原始行为敏感性要求。

### 资源与代码质量

独立读取 `D/r40-smoke-flat40/result.json`、生产指纹及 B 的三轮对照。R40 原型二进制 SHA-256 为：

```text
9002ce63f0d1815830076146b77bccf541a5dbac2a9dd7c6934404043497d0f9
```

长语料指纹一致，公开接口身份验证通过，300 条消息全部可读，完成 1,089 页翻阅。

| 指标 | B 三轮中位数 | R40 原型单次 |
|---|---:|---:|
| 首屏总内存 | 732.01 MiB | 550.65 MiB |
| 翻阅总内存 | 813.16 MiB | 629.05 MiB |
| 停留 3 秒 | 833.85 MiB | 634.38 MiB |
| 空闲总内存 | 818.91 MiB | 640.11 MiB |
| 峰值总内存 | 905.03 MiB | 688.60 MiB |
| 总 CPU | 42.22 s | 39.47 s |
| 后台翻阅 CPU | 1.91 s | 0.86 s |
| 读取次数 | 4,852 | 4,181 |
| 写入次数 | 8,642 | 9,158 |
| 翻页 p95 | 44.15 ms | 44.42 ms |

原型保留了主要资源收益。写入次数及翻页分位继续按 §18.4 对实际实现、B、H 做三轮正式配对。

R40 预计相对 H 的生产净增由 255 降至 250 行，Session 净增由 92 降至 87 行。修订减少一层重复布局，未增设依赖、配置、公共接口、迁移或测试专用生产路径。逐文件行长、完整 Guard、类型及包级结果仍须以实际实施后的检查为准。

本轮使用只读 Git 检查、源码、测试、隔离原型、原生结果及截图审阅，未另行启动 Shell 实验。

## Primary-path and fallback verdict

**通过。**

1. 用户折叠继续使用现有原生布局，外框负责裁剪，文本保持自然高度，会话容器负责滚动。
2. 快速重排只使用已测布局及原生换行结果，复杂输入直接交由原组件，不增加估高路径。
3. 选区沿用 OpenTUI 的原生字符范围与既有交接逻辑，未加入鼠标补偿或独立复制路径。
4. Task、费用、事件清理、worker 共享及 CLI 加载的责任边界保持一致。
5. 成功有限账本页缺项后的历史点查有明确存量合同；失败页不产生替代成功。
6. §11 的诊断面估算仍为 4/118，低于 10% 上限，新增替代成功路径为零。

直接撤销本轮裁剪修正会重新引入 B-08；仅叠加裁剪盒会重新暴露跨跳漏选。当前合并背景层的方式更精简，也保留了两个行为约束。

## Release verdict

**APPROVE — R40，当前 GOAL 第 5/6 轮独立方案审计，full-scope。**

B-01 至 B-08 在方案层面全部闭合。NB-03 已处理，NB-04 为非阻塞执行记录澄清。

批准仅适用于 `docs/plans/tui-ten-x-memory-efficiency.md` 的 **R40**。原样记录本轮裁决后，允许以下管理性状态转换：

```text
Status: approved
Revision: R40
Approved revision: R40
Implementation allowed: yes
```

当前工作树仍包含 R39 的直接限高实现。须按 R40 实施、完成正式验证并接受下一轮完整独立实现审计，方可进入 `verified` 和单次提交阶段。
````

### R41 · 方案审计 6 · ses_d6e55f699ffeQpfuNHKfcaIJw0

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞项。NB-04 已闭合。

`docs/plans/tui-ten-x-memory-efficiency.md:525,551-562` 已区分方案原型和正式专项验证。核对 `z-impl40-cases.sh:45-52`、`z-home-before.sh:45`，两者只替换测试夹具，保留实际生产源码。

正式验收须按 §18.4 逐项检查 `homeAfterSwitch` 的最终画面。隔离脚本的汇总断言只检查最前和最后三次，单看汇总会漏掉中间失败。R41 已明确要求逐项检查，本轮也已直接核对完整记录。

## Follow-up

保留 `docs/plans/tui-ten-x-memory-efficiency.md:612-620` 的四项既有行为：

1. 非终态更短文本快照的单调合并。
2. OpenTUI 异步语法隐藏造成的阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及 CI 环境差异。
4. 原生选区内同一缓冲随续写变化、结束重建可能丢失已有范围的行为。

保留 §24 首轮实现审计记录中的语音夹具额外请求和原 Guard 进程环境快照缺失两项验证局限。

## Rejected speculation

- 不为 Home 时序增加按键拦截、额外计时器、导航状态机或第二条位置恢复路径。
- 不要求取消原有 50 ms 同步补滚、改变一行容差或降低显式 review 锚点的优先级。
- 不将已有裁剪 helper 的可选参数扩展为新的滚动状态来源。
- 不要求缩短 30 秒复用窗口、限制堆、强制 GC、关闭语法高亮或引入粗略行高估算。
- 不将单轮原型资源结果泛化为所有使用场景的固定收益。

## Requirement and traceability coverage

本轮按原始完整需求、固定基线 B、集成父级 H、R41 全文、Revision Delta、全部 29 个计划路径和相关调用链复审。

| 审计对象 | 核对结果 |
|---|---|
| 固定基线 B | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 集成父级 H | `5aeb2134274c13ab0e780753764ac4d2553a0c11` |
| 分支 | `pr-18`，HEAD 与本地 `origin/dev1-smark` 一致 |
| Canonical plan | R41，`audit-required`、`Approved revision: none`、`Implementation allowed: no` |
| 任务范围 | 22 个生产文件、6 个测试文件、1 个 canonical plan |
| 工作树 | Session 已采用 R40 布局，R41 调整仍在隔离原型 |
| 索引 | 空，无关 `.opencode/tool` 改动保持原状 |

### R40 → R41 Revision Delta

独立比对实际工作树、R41 原型及测试输入，确认本轮实质调整限于三个已有文件：

- `packages/tui/src/routes/session/index.tsx`：删除逐帧复制的贴底信号，在同步补滚执行时读取 ScrollBox 当前几何。
- `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx`：增加真实 Session 的帧间 Home 行为测试。
- `packages/tui/test/routes/session/shell-output-spacing.test.ts`：移除已失效的贴底参数源码绑定，保留裁剪 helper 与组件接线检查。

生产原型与 R40 实际源码指纹逐项比较，只有 Session 渲染文件发生变化。其余计划的生产行为、测试接缝与责任边界保持一致。

### E14 早期 Home 时序

**根因和修正路径均已核实。**

固定基线 B 的 Session `:296,563-570,1019-1026,1432` 以及 H 的 `:299,573-580,1029-1036,1443` 都使用前一帧发布的贴底状态决定同步补滚。

OpenTUI `node_modules/@opentui/core/index.js:10380-10443` 表明，`scrollTo` 更新当前滚动位置时，容器已经具有新的位置和滚动范围。用户在下一次绘制之前按 Home，旧的贴底信号仍可能允许补滚，将用户重新拉回底部。

R41 原型 `D/z-r41-live-0-index.tsx:310,516,828-834,1033-1075,1441-1445,1801,1867` 删除该状态副本，补滚时直接读取当前滚动范围及原有容差。`D=/tmp/oc-pr18-bsunas.lgu6ua3f`。

`packages/tui/src/util/session-pending.ts:21-28` 的裁剪 helper 恒定返回 `true`，省去未使用的状态参数不会改变裁剪行为。显式导航、review 锚点及卸载时的计时器清理仍沿用原路径。

### 独立核对真实终端结果

逐条读取 `attempts.json` 并与对应 `report.json` 的 `homeAfterSwitch` 比较，记录一致。以下为最终画面未抵达首条消息的次数：

| 场景 | B | H | R40 | R41 原型 |
|---|---:|---:|---:|---:|
| 普通切换，12 次 | 0 | 0 | 1 | 0 |
| 早期输入，27 次 | 0 | 0 | 3 | 0 |
| 首个尾标记后输入，35 次 | 0 | 0 | 2 | 0 |

R40 另一次普通切换也出现 1/12 失败。R41 三组共 **74/74** 次抵达开头。

抽查 `f40-instant-switch-final40/0098-switch-home-24.png`，失败后仍显示 CARD018–CARD023；R41 的即时及 200 ms 对照截图均显示 CARD000 开头。另核对窄屏尾部及长用户消息回看截图，分别保留 TAIL299 和 LINE-001–015。R41 的 anchor、wheel 共 14 项通过。

### 正式测试敏感性

`D/z-r41-live-1-session-message-render.test.tsx:1127-1149` 使用真实 Session、延迟 diff 响应和实际 `session.first` 指令，在下一帧前推进补滚计时器，直接检查 `FIRST` 是否仍可见。

基线专用测试输入与目标输入一致。B 已存在旧帧状态覆盖新滚动位置的问题，因此该断言符合固定基线判红要求。原有 0/1/3 行跟随测试保持完整。

`packages/tui/test/routes/session/auto-review-deep-link.test.ts:87-103` 的 review 锚点、补滚意图和显式导航合同仍由原接线满足。

### 全范围与代码质量

- **B-01 至 B-03：** Task 稳定业务订阅、完成计数、正文归还及账本未返回时的跨屏选择路径保留。
- **B-04 至 B-07：** 实体文本重排、排队状态失效、多行字符端点和后到 Markdown 块的交接条件保留。
- **B-08：** 工作树已采用外框裁剪及自然高度正文。R41 原型保持该结构，真实滚轮回看检查通过。
- **资源与启动：** worker 的组合共享、独立 Scope、Location 补全、CLI 惰性加载、费用批次、监听释放和 300 条数据窗保持原批准设计。
- **复杂度：** 本轮生产净减 4 行。相对 H 预计生产净增 246 行，Session 净增 83 行。未增加生产状态、依赖、配置、迁移或公共接口。实际行长与完整 Guard 仍由实施后机械检查判定。

独立读取 R41 原型长会话结果，二进制 SHA-256 为：

```text
b4e8ce4bb87af0abd40fc516e854a95e114d738a61982c0961d322554e6fb790
```

公开接口身份及语料验证通过，300 条全部可读，完成 1,089 页翻阅。

| 指标 | B 先前三轮中位数 | R41 原型单次 |
|---|---:|---:|
| 首屏总内存 | 732.01 MiB | 556.46 MiB |
| 翻阅总内存 | 813.16 MiB | 631.86 MiB |
| 停留 3 秒 | 833.85 MiB | 670.91 MiB |
| 总 CPU | 42.22 s | 40.03 s |
| 读取次数 | 4,852 | 4,141 |
| 写入次数 | 8,642 | 9,062 |
| 翻页 p95 | 44.15 ms | 44.17 ms |

原型保留主要资源收益。正式验收仍按 §18.4 对 B、H 和实际成品重新配对。

## Primary-path and fallback verdict

**通过。**

同步补滚直接读取权威容器的实时位置，删除过期状态副本。原生布局、连续阅读、选区、Task、费用和后台共享均保持各自的单一语义路径。

R41 没有增加失败后的替代成功路径。§11 的诊断面估算为 4/118，低于 10% 上限。撤销本轮调整会恢复已证实的 Home 时序问题，当前直接读取容器几何的方式更精简。

## Release verdict

**APPROVE — R41，当前 GOAL 第 6/6 轮独立方案审计，full-scope。**

B-01 至 B-08 在方案层面全部闭合，NB-03、NB-04 已处理。E14 的根因、生产路径及基线敏感性通过复核。

批准仅适用于 `docs/plans/tui-ten-x-memory-efficiency.md` 的 **R41**。原样记录本轮裁决后，允许以下管理性状态转换：

```text
Status: approved
Revision: R41
Approved revision: R41
Implementation allowed: yes
```

本轮为只读方案审计，未额外运行 Shell 实验。R41 尚须实施、完成正式验证并通过下一轮独立实现审计，方可进入 `verified` 和单次提交阶段。
````

## 23. Implementation Evidence

### Actual Files and Diff
§15 的 29 路径与逐文件增删均核实；H→目标生产 22 个 +973/-727（净 246，S +681/-598），测试 6 个 +564/-128；B→目标生产 +1166/-841、测试 +903/-148，含 §3 主线重叠。另本计划。索引空，外部 4 项工具文件排除。
按 §18 在隔离克隆暂存复算，B/H 各 29 项原始均长均通过；S 为 42.141≤51.385 和 41.372≤50.256。文档含最终裁决再核。工作树和隔离暂存 `git diff --check` 均过。无配置、SDK、存储和依赖变动。

### Red-Green Test Evidence
§16 按顺序保留八个已实施切片，补第九项。D 下 §18.2 用 `r39-actual.sh`，B 精确用同测试验红：C 资源应 1 实 2，目标同 Scope 一次、退出清零；T 在 B/H 各 17 红、目标 17 绿。包括旧页重连、已确认费用和在途、普通/根 Task 释放、未读驻留和容量、推理和混排几何、四类跨跳及错误展开；未用旧候选专属断言代替 B 红。
首轮实现 B-08：D `z-r40-control.sh` 六项改前全红、H 与落地全绿；S:2078,2214 以根承接背景，外框裁剪自然文本，删除 NB-03 两行。E14 见 V:1127；正式测试先在改前工作树、B/H 各漏 FIRST，S:1033 改后可见。`z-home-before.sh` 只替换临时测试，0/1/3 行差和 Home 分别落在 66/66/63/0。原 0/1/3 行跨帧和流式行为保留；Shell 只删过期信号绑定和注释。

### Verification Commands and Results
目录和参数逐项同 §18；D 下 `bash r39-actual.sh local <包或 root> <命令>` 复制并 cmp 29 路径。长检查日志 `g39-r41-<后缀>.log` 含管道退出码。定向加 `--dots`，C/T/O 各 24/294/196 过（5/13/16 文件，T/O 8/34 快照，O 后缀 op-final）。
- `tc-{core,tui,opencode,guard,cli}` 全过，`guard` 162 过。`lint` 仅给 Go 检查器 `GOMEMLIMIT=6GiB`，3,626 文件零错误和提示。`stop` 29 路径、`contracts` schema/protocol 通过；`staged` 与 `size`（`r39-size.sh` 另带 `--message /tmp/oc/commit-message`）28 个代码文件零错误和提示。G `bun test ./httpapi.test.js --test-name-pattern <coverage/auth/effect>` 分别 225 过、失败/跳过/缺漏 0，见 api-*。
- `all-{cli,core,tui,opencode}` 用原 leak-preload，分别通过/跳过 3/0、1297/8、802/2、5536/45，共 7638/55，0 失败，580 文件、58 快照。`ci-{integration,runtime,tui}` 1538/14、3610/8、388/23，0 失败，合计与 O 的 323 文件、50 快照一致。
- §20 前台 Task：单例两端过。文件单跑 `fg-file`、`--dots` 和 `fg-recheck` 曾超时；相同 `--dots` 再对照目标全 34 过、干净 H 同错。`z-n36-owner.sh` 仅诊断，H 读空配置早于写 46 ms、模型不存在 HTTP 500，目标先写后读成功。旧 `g39-r40-all-opencode`、`ci-integration` 也见此错，原参数第二次均通过；本版整包和三分片首次均过。未改断言或超时。其他历史失败见 §24 首轮、D 下 `g39-*.log`。
- 先前 Guard 三项 mini 参数 CLI 空 stderr，在 H 与旧候选继承 worker 角色时均重现，独立主角色下均过。原进程环境未知，见 §24。真实 op-final 及 CI 均通过。O `imports34.ts` 的 `debug startup` 目标模块求值 B/H/成品 9/9/4。`bash r36-commands.sh <arm> f41-cold` 三端离线 debug.json 相同。

### Original Feedback-Loop Result
D 按 §18.2–4。NB-04：`z-impl40-cases.sh` 组合 97、usage 2、held 1 项过；`z-impl39-nav.sh` 抵达 user 24，next 分发中位 1.69 ms。二者及 `z-home-before.sh` 均从工作树取 S，只覆盖测试。`z-r39-base.sh` 复核 B 26、H 7 项。原始探针用 `r39-actual.sh local tui`：
- E1 两档正文、表格 12000/39000/26400 行，初显、全读和复宽逐根差 0；2 KiB 首屏节点/正文/费用 10218/300/150→382/1/1。marker 首屏和全读 252/189/28，逐标记相同。widths 普通、MIXED=1 和 WIDTHS=48,80,120,52,100,48,80,120,52,100,48,80,120,52,100,100 共 32 次无高度差或缺尾。跨屏 held/heavy-copy 1,193,259 字符，drag 333,324，各三组 150 个标签。
- E4 有账首次费用 24→1，无账首次 25；1.55/31.001 秒及无账三次往返、改宽和返回新增 SDK 读取均 0。key-cycle 12 轮存活节点/回调 4367/963→419/40，单独诊断 GC 后堆 66.7 MiB。整机使用自然回收。
- `bash r39-build-actual.sh final41`，版本、语音 Worker、OpenTUI、22 项 `production.sha256` 和二进制通过。成品与 E14 指纹相同，B 指纹见 E7，H 为 `f1e2eeed6918faa368df19933ab42b5a7665ac39cbbd99fd38bae54a33774289`。`f41-{long,short}{1..3}-<arm>/result.json` 按 r1/ref/final41 三轮串行轮换；18 次均核实语料、程序、公开身份和原文，300/60 条完整读过 1089/75 页。阶段与轮次分别取中位，分进程与总量独立取值。

| 指标（MiB、秒、ms） | 长 B | 长 H | 长成品 | 短 B | 短 H | 短成品 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 首屏 | 735.21 | 749.17 | 557.64 | 555.56 | 565.29 | 447.94 |
| 首屏 TUI/后台 | 404.13/330.45 | 416.11/330.71 | 308.37/249.25 | 252.57/302.27 | 257.05/309.41 | 223.95/224.18 |
| 翻阅/停 3 秒 | 813.34/872.61 | 821.14/882.07 | 633.72/662.9 | 563.7/562.45 | 574.63/573.72 | 467.02/470.31 |
| 空闲/唤醒 | 832.49/735.69 | 841.14/740.3 | 649.5/581.22 | 546.75/550.18 | 538.64/540.94 | 447.03/447.1 |
| 峰值 | 921.13 | 930.66 | 729.39 | 620.91 | 632.42 | 535.32 |
| 总/翻阅 CPU | 43.13/31.17 | 44.96/32.24 | 41.46/30 | 11.53/2.22 | 11.97/2.2 | 10.37/2.27 |
| 翻阅 CPU（TUI/后台） | 29.66/1.6 | 30.14/2.18 | 29.12/0.88 | 2.14/0.06 | 2.14/0.06 | 2.2/0.06 |
| 读次数/字符 | 4842/2205441 | 4871/2218546 | 4126/2193524 | 1207/962861 | 1222/975616 | 976/970366 |
| 写次数/字符 | 8916/18291624 | 8694/18289667 | 9516/18299291 | 1128/14120959 | 1140/14120964 | 1179/14120267 |
| 启动/Home | 4215.06/63.95 | 4318.25/64.74 | 4039.49/64.74 | 3774.08/64.03 | 3662.75/64.63 | 3380.48/62.76 |
| 翻页 p50/p95 | 41.54/44.28 | 41.61/44.21 | 41.69/44.29 | 41.45/43.68 | 41.59/44.3 | 41.77/43.82 |

长会话相对 H 读调用 -15.3%，写调用 +9.5%（TUI 8413→9235、后台 281→283），写字符 +0.053%。短会话翻阅 CPU +0.07 秒。长 Home 保留 H 117.80 ms 慢样本。`f41-x1` 每助手 8 KiB，三端身份通过，B/H 60 秒无尾部，目标 3544 页读完 300 条，首屏/翻阅/停 3 秒 553.82/651.94/688.24 MiB，Home 120 ms，不估基线比例。
- `f41-pt1-<mode>-<arm>/report.json` 16 模式，cycles 加 pt2/pt3。54 报告，B/H/成品 1306/1324/1237 张图，112/112/113 项过（各 114）。跨屏复制 9/9/24 条，共同失败仅 §20 非终态短快照。双向翻阅无空白，90 块流式、中断后回复、工具、草稿、主题、冷热打开、独立库与锁均过。六次改宽与前文增长锚点均在第 2 行，22 次快速改宽早期缺尾 6/4/3，稳定均正常。抽看 52×21、drag-end、revisit-35s、reply-after-cancel、draft-48x16、pending-after-3s 与终态。
- cycles 初始 641.93/649.46/518.22，20 轮后 1001.51/1307.55/796.14，再停 35 秒 810.13/1098.66/526.17，各轮自身净增中位 169.80/449.20/1.30。56 跳 PTY p50/p95 为 9.78/24.80、9.85/26.60、6.77/18.51，浏览器 p95 为 75.4、69.6、68.1。
- `f41-pt1-wheel-final41` 6 项 37 图，底部、改窄、回看仍 001–015。`{f41-pt1,f41-early1,f40-instant}-switch-final41` 报告与 attempts.json 一致，逐项核对末帧 12+27+35 全到首条；即时 Home、窄屏和回看图已目视。旧候选失败记录保留在 E14。

### Actual Secondary and Replacement Path Inventory
逐项核 §11–14。worker 组合共享、命令、初测/可见/冻结、原生选区、补滚、费用批次和 Task 租约均为主路径。成功有限页缺 ID 时按已有历史合同点查；未命中扩展、翻页和缺锚按原约定处理。不可用页、非数值、无效 Goal 及 Task 读错只诊断，不替代成功，约 4/118。新增替代成功 0。删除全挂、导航 pin、分批重测、反复查找、失效监听、旧贴底副本与重复背景盒；未保留字符估高、1 秒驱逐、失败页扇出、视觉行重投影或补选新块。

### Remaining Unverified Items
Linux x64、Bun 1.4.4、锁定 OpenTUI 与隔离合成输入。未接触用户库、真实外部服务和其他平台。逻辑 I/O 含 PTY、管道，不能据此确定物理磁盘流量。保留 §20 四项及 §24 两项环境局限。

## 24. Implementation Audit Record

历史原文同 §22 的 Git blob，均仅对应当时的完整差异：

- R20 `ses_da9f44f0cffeU4WsXRsB9no8L5`，APPROVE，1469。
- `ses_d98ed8d3dffeR3G2pN6nItJl6A`：R23 BLOCK（1471），R33 BLOCK（1473–1662），
  R34 BLOCK、同差异复议 APPROVE（1663–1870、1871–2088），R35 APPROVE（2089–2487）。

### 当前 GOAL 实现审计

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R39 | yes | B-08 | NB-03 | BLOCK | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |
| 2 | R41 | yes | No blocking findings | 无新增，NB-03、NB-04 已处理 | APPROVE | `ses_d6e55f699ffeQpfuNHKfcaIJw0` |

须独立完整核对实际差异并有 `No blocking findings`、`APPROVE`，且 §23 全部必验项通过方可 verified。

#### R39 / 1 · `ses_d6e55f699ffeQpfuNHKfcaIJw0`

````text
## Blocking findings

### B-08 折叠的长用户消息会随会话一起滚动，导致预览首行消失

- **Violated invariant:** INV-01、INV-02。用户要求保留完整阅读能力，不能用操作体验退化换取内存收益。R39 还须保留集成父级 H 的长消息折叠行为。
- **Evidence class:** reachable。
- **Producer and execution path:** 用户提交包含 32 个硬换行的普通文本消息，打开历史记录后，该消息默认折叠至 15 行。鼠标停留在正文上向下滚动，OpenTUI 将滚轮事件交给命中的 `TextRenderable`。R39 直接限制了文本节点自身的高度，因此它拥有独立的垂直滚动范围。文本节点先增加自己的 `scrollY`，同一事件随后冒泡至 Session 的 ScrollBox，再移动整个会话。即使会话已经到底，正文仍能独立移动。
- **Source evidence:**
  - `packages/tui/src/component/prompt/index.tsx:1333-1345`：普通输入原文作为 text Part 提交。
  - `packages/tui/src/config/index.tsx:142`、`packages/tui/src/app.tsx:266`：默认开启鼠标捕获。
  - `packages/tui/src/routes/session/index.tsx:2175-2180,2222-2226`：超过 17 行时，直接将文本节点的 `maxHeight` 限制为 15。
  - `node_modules/@opentui/core/index-3209194d.js:5650-5655`：真实滚轮输入产生方向和增量。
  - `node_modules/@opentui/core/index-b5dpwnes.js:3090-3104,9284-9293`：文本节点进入命中网格，滚轮事件投递给实际命中的节点。
  - `node_modules/@opentui/core/index-b5dpwnes.js:1258-1264,2828-2841,2862-2869,2886-2898`：文本先处理自己的滚动偏移，再向父容器传播；偏移上限由正文行数减去节点高度决定。
  - `node_modules/@opentui/core/index.js:10714-10753`：ScrollBox 再处理同一滚轮事件。
  - `packages/tui/src/routes/session/index.tsx:3555-3567`：现有工具预览已经采用外层裁剪、内层正文保持自然高度的处理方式。主线提交 `b8eeb4eaa` 专门修复了相同机制导致的首行消失。
- **Canonical-plan evidence:** `docs/plans/tui-ten-x-memory-efficiency.md:131-134,149-153,238-241,481-485`。§10.4 第 2 项明确规定在真实文本上直接限高，这一设计引入了上述回归。
- **Responsibility owner:** Session 的 `UserMessage` 折叠布局及 `promptLayout` 对应的实测高度投影。
- **Concrete behavioral consequence:** 一条由 `LINE-01` 至 `LINE-32` 组成的消息，在折叠状态下最初应显示前 15 行。向下滚动一格后，预览正文自身可以变为第 2 至第 16 行，用户看不到原来的首行；会话滚动与卡片内部滚动同时发生。现有 `session-message-render.test.tsx:339-364` 只验证展开、收起和改宽，`:878-906` 的滚轮验证只覆盖工具预览。`:1179-1222` 虽然包含多行用户消息，但只比较几何与标记，不能检测正文偏移。
- **Pre-R1 baseline behavior on the same path:** B `ee6d2adab` 的 `packages/tui/src/routes/session/index.tsx:2111-2127` 直接显示自然高度的用户正文，该路径没有独立的 15 行文本滚动视口。H `5aeb21342` 的同文件 `:2156-2158` 新增长消息折叠时采用外层 `box` 限高、内部 `text flexShrink={0}`，仍由会话容器负责滚动。R39 移除了这个外层裁剪边界。
- **Round basis (later rounds):** 本次为实现审计首轮，适用完整阻塞标准；同时属于相对 B/H 新增的可达交互退化。
- **Minimal correction direction:** 恢复 H 的用户正文外层裁剪和内部自然高度，在现有 `promptLayout` 中读取对应的真实布局，保留原生测量与快速重排，不增加滚轮拦截、偏移复位或第二套滚动逻辑。

使用同一组带独立行标记的长用户消息，在 H 和修订目标上验证滚轮、展开再收起、改宽以及回看后的首行。该项属于候选实现引入的回归，按照原始需求使用隔离对照验证，不为 B 中不存在的问题保留新增正式断言。

## Non-blocking findings

### NB-03 个别新增注释重复现有代码含义

`packages/tui/src/routes/session/index.tsx:942,1869` 的注释分别复述路由切换清理和 `preserveVisibleContent` 的行为。按照 Comment Rule 可直接精简。两处均未误述实际行为，不影响阻塞判级。

## Follow-up

保留 `docs/plans/tui-ten-x-memory-efficiency.md:876-888` 已登记的四项：

1. 非终态更短文本快照的单调合并行为。三端正式 PTY 对照均保留旧正文，重开和终态更新正确。
2. OpenTUI 异步语法隐藏造成的既有阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及 CI 环境差异。
4. 原生选区中同一缓冲随续写变化、结束重建可能丢失既有范围的行为。

另保留正式验证中已披露的两项环境局限：

- 语音夹具曾收到三次额外请求，最终整包及三分片通过，额外请求来源未稳定定位。
- 原 Guard 检查进程的环境快照缺失。`OPENCODE_PROCESS_ROLE=worker` 可使 CLI 在参数解析前进入后台，实际环境传递链见 `.opencode/plugins/guard.ts:84-88`、`script/guard/gate.ts:51-59`、`packages/opencode/test/lib/cli-process.ts:221-225`、`packages/opencode/src/index.ts:8-12`。现有证据支持该环境差异的解释，无法据此确定原失败进程的完整环境。

这几项不扩大本次生产修复范围。

## Rejected speculation

- 不根据历史上的固定比例或单个绝对内存数字否决已经测得的收益。后续原始要求明确约四成为理想目标。
- 不要求缩短 30 秒复用窗口、引入强制 GC、限制堆或关闭语法高亮。
- 不把成功有限账本页缺项后的精确历史查询认定为失败兜底。Core 的存量历史合同支持该读取。
- 不把未证明由本次修改引入的测试环境波动升级为产品缺陷。
- 不将 B→H 已合入的录音恢复、撤回重做或工具预览功能视为本任务额外扩张。
- 不为 B-08 增加全局鼠标事件过滤、单独的文本滚动状态机或通用防御层。

## Requirement and traceability coverage

**审计模式：implementation，R39，第 1/3 轮，full-scope。**

已重新确认：

| 项目 | 独立核对结果 |
|---|---|
| 固定基线 B | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 集成父级 H | `5aeb2134274c13ab0e780753764ac4d2553a0c11` |
| 当前分支 | `pr-18`，HEAD 与本地 `origin/dev1-smark` 一致 |
| 当前计划 | R39，Approved revision 为 R39，状态 `implementation-audit-required` |
| 任务范围 | 22 个生产文件、6 个测试文件、1 个 canonical plan |
| H→工作树 | 27 个 tracked 文件、131 个 diff hunks，另有 2 个新增文件 |
| B→工作树 | 169 个 tracked diff hunks，B→H 有 50 个主线 hunks |
| 索引 | 空 |
| 无关变更 | `.opencode/tool` 的两项删除及对应 `.disabled` 文件，排除在交付范围外 |

已按实际 Git 差异逐项核对计划、生产代码、测试及其直接调用链。本轮结束前再次比对工作树，生产和测试内容与本轮审阅输入一致。

### 行为与职责覆盖

| 需求 | 实际执行路径及验证 | 结论 |
|---|---|---|
| 300 条历史、连续翻阅、导航、选择 | `packages/tui/src/context/sync.tsx:1160-1182,1625-1628,1680-1712`；Session `:671-869,987-1028`；真实 Session 及 PTY scan/cards/heavy | 除 B-08 的折叠正文滚动外，其余已核验路径通过 |
| 原生几何、改宽、标记和阅读锚点 | Session `:454-473,671-735,879-939,2064-2125`；`rich-markdown.ts:64-113,229-259` | 原生布局及重排路径成立；用户折叠布局存在 B-08 |
| 驻留与生命周期 | Session `:260-264,580-668,832-906`；Prompt `:258-269` | 30 秒、64 MiB、原生缓冲记账、事件退出清理均有实际实现 |
| 费用与 Task | `request-usage.ts:23-89`；Sync `:373-387,430-477,1559-1562,1783-1800`；Session `:2332-2390,3925-4043` | 费用确认值、在途请求、Task 计数及正文租约的归属符合批准路径 |
| worker 与 Scope | `packages/core/src/effect/layer-node.ts:251-274`；`app-node-builder.ts:6-20`；`packages/opencode/src/effect/app-node-builder-v1.ts:9-13` | 共享限于 worker 组合接线，保留普通调用及独立构建 |
| CLI 启动、命令和 Location | ACP、MCP、providers、debug 各 handler；`packages/opencode/src/cli/cmd/debug/location.ts:5-16`；四个闭合根 | 惰性执行和 Location 提供路径有明确消费者 |
| 主线兼容 | B→H 四个交叠文件及对应操作测试 | 录音、右键、撤回、重做和工具预览保留；长用户消息裁剪出现回归 |
| 类型与守卫 | `packages/tui/src/context/helper.tsx:20`、`util/goal-http.ts:7`、`context/sync.tsx:1035-1045` | 使用现有 Schema 和上下文接口，未扩大 SDK |
| 交付范围 | §15、§19、实际 Git 状态及隔离暂存检查 | 代码范围符合记录，尚未满足最终放行条件 |

### 测试敏感性

对照 B/H 的实际源码及新增测试，核对组合资源重复获取、未读正文常驻、费用重复读取、离线返回、Task 子页持有、初始几何漂移、跨页复制及错误展开丢失等原始症状的可检出性。

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1127-1177` 使用实际 Session 的延迟同步和流式增长，承接旧的 0/1/3 行贴底信号验证。原有老化、预算、增长和改宽用例增加真实访问步骤，避免将从未挂载的正文误判为已经成功驱逐。

隔离驱动 `r36-isolated.sh:25-38` 区分 B、H、仅替换测试的基线路径及工作树路径。已核对其输入和正式测试实现；本轮没有取得全部早期 red 命令的独立原始输出，因此不把 §23 所列的每个红测数量另行表述为审计员亲自复跑的结果。

B-08 当前缺少对应的折叠用户正文滚轮验证。

### 正式资源对照

独立读取正式运行目录中的 18 份长短 `result.json`，按各阶段和轮次重新计算中位数。长会话三端均验证 300 条原文、1,089 页，短会话均验证 60 条、75 页。

| 长会话指标 | B | H | R39 成品 | 成品相对 H |
|---|---:|---:|---:|---:|
| 首屏总内存 | 735.52 MiB | 742.10 MiB | 540.20 MiB | −27.2% |
| 翻阅总内存 | 811.79 MiB | 822.66 MiB | 634.39 MiB | −22.9% |
| 停留 3 秒 | 866.52 MiB | 881.46 MiB | 638.74 MiB | −27.5% |
| 空闲总内存 | 817.46 MiB | 841.52 MiB | 643.16 MiB | −23.6% |
| 峰值总内存 | 920.29 MiB | 932.00 MiB | 694.21 MiB | −25.5% |
| 总 CPU | 45.89 s | 45.59 s | 40.97 s | −10.1% |
| 后台翻阅 CPU | 1.73 s | 1.93 s | 0.83 s | −57.0% |
| 读取次数 | 4,869 | 4,868 | 4,195 | −13.8% |
| 写入次数 | 9,190 | 8,894 | 9,347 | +5.1% |
| 翻页 p95 | 44.71 ms | 44.49 ms | 44.28 ms | −0.5% |

长会话写入字符相对 H 增加约 0.04%。短会话首屏由 569.43 降至 446.45 MiB；翻阅 CPU 增加 0.06 秒，总 CPU 下降。保留成品首次 Home 的 123.34 ms 慢样本。

8 KiB 重载下 B/H 均在尾部可见性检查超时，成品完成 300 条、3,544 页阅读。该场景不计算虚构的基线降幅。

### 无头终端和长期持有

已核对 54 份正式 PTY 报告、九份循环 RSS 数据及三份延迟数据，并抽查终端截图中的选区、窄屏尾部、草稿、标记交接、35 秒回看和短快照终态。

| 指标 | B | H | R39 成品 |
|---|---:|---:|---:|
| PTY 通过项 | 112/114 | 112/114 | 113/114 |
| 跨屏复制标记 | 9/24 | 9/24 | 24/24 |
| 20 轮切换后再停留 35 秒 | 806.46 MiB | 1,077.60 MiB | 538.53 MiB |
| 各轮相对自身初值的净增中位数 | 162.32 MiB | 421.40 MiB | 18.55 MiB |
| 56 次跳转的 PTY p95 | 25.99 ms | 27.43 ms | 20.42 ms |
| 浏览器画面 p95 | 74.4 ms | 73.5 ms | 68.1 ms |
| 快速改宽早期暂未见尾 | 6/22 | 4/22 | 4/22 |

六次改宽与前文增长的阅读锚点均保持在第 2 行。已登记的非终态短快照是三端共同失败项。

这些量测支持 R39 的主要资源收益，B-08 涉及具体交互路径，现有量测没有覆盖该输入。

## Primary-path and fallback verdict

**主要资源优化路径通过，用户消息折叠路径不通过。**

- 高度由 OpenTUI 原生排版产生，未发现按平均字符或固定消息行数估算滚动位置的生产路径。
- 同一账本批次共享成功列表，只有成功页缺少请求 ID 时才进入已有精确查询；`packages/core/src/session/request-usage.ts:375-448` 提供历史查询合同。列表失败不会扇出替代读取。
- Task 业务订阅、正文消费者及终态计数归属明确；失败从原租约边界回滚并记录。
- worker 接线共享采用现有 Effect MemoMap；普通运行、替换与 Location 补全继续使用原合同。
- 已撤除全页默认常驻、长期导航 pin、分批重测队列、重复消息查找及失效页面监听等旧路径。
- 未发现新增失败后替代成功路径。实际差异中的诊断面与 §11、§23 的分类一致，未发现超过 10% 预算的证据。

B-08 的修正应直接复用 H 已有的裁剪所有权。无须扩大选区、事件或滚动状态管理。

## Code quality verdict

**机械检查通过；行为质量门禁未通过。**

已直接核对正式日志：

| 检查 | 结果 |
|---|---|
| Core、TUI、Opencode、CLI、Guard 包级 typecheck | 全部通过 |
| Guard 自测 | 162 通过 |
| 完整 lint | 3,626 文件，0 错误、0 提示 |
| Guard stop | 29 路径通过；转交的四包全量均有完成记录 |
| contracts | Schema、Protocol 通过 |
| staged、size | 28 个代码文件通过 |
| HTTP API coverage/auth/effect | 各 225 路由，missing、extra、fail 均为 0 |
| 四包最终全量 | 7,637 通过，55 跳过，0 失败 |
| Opencode CI 三分片 | 5,536 通过，45 跳过，0 失败 |
| CLI 定向复验 | 196 通过，0 失败 |
| 当前工作树 `git diff --check` | 通过 |

H→目标生产差异为 +1017/-762，净增 255 行；Session 净增 92 行。原有 `any` 参数仅因签名换行重新出现在 diff 中，没有新增类型逃逸。未发现新的依赖、配置、迁移或生成文件变更。

正式日志保留了早期 lint、runtime 和 Opencode 全量失败，并有后续完整检查通过记录。审计员本轮只执行只读 Git 命令及直接文件、日志和截图审阅，未另行启动 Shell 实验。逐文件行长的全部原始输出未独立取得，§23 记录须在返工后按最终差异再次执行。

## Release verdict

**BLOCK — R39，当前 GOAL 第 1/3 轮独立实现审计，full-scope。**

阻塞项：**B-08**。非阻塞记录：**NB-03**。

R39 的实际内存、CPU 和长期持有收益已有正式对照支持。折叠用户消息的内部滚动属于本次修改引入的可达体验退化，违反原始要求。

该问题来自已批准方案 §10.4 明确指定的布局决策。须修订同一 canonical plan，递增 revision、记录 Revision Delta、清空审批，重新完成方案审批和相应实现验证，再提交完整差异进行实现复审。

当前不得设置 `Status: verified`，不得提交。
````

#### R41 / 2 · `ses_d6e55f699ffeQpfuNHKfcaIJw0`

````text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞项。

NB-03 已删除两处重复注释。NB-04 已落实：正式专项验证使用 `z-impl40-cases.sh`、`z-home-before.sh` 和 `z-impl39-nav.sh`，只覆盖实验夹具，生产源码取自实际工作树。

## Follow-up

保留 `docs/plans/tui-ten-x-memory-efficiency.md:612-620` 的四项既有行为：

1. 非终态更短文本快照仍受单调合并保护，终态和重开后显示正确。
2. OpenTUI 异步语法隐藏造成的阶段性行差。
3. 前台 Task 测试夹具的 provider 初始化时序及 CI 环境差异。
4. 原生选区中同一缓冲随续写变化、结束重建可能丢失已有范围的行为。

本轮 `g39-r41-fg-file.log:13-31` 和 `g39-r41-fg-recheck.log:13-31` 仍记录前台 Task 等待超时。对应测试在 `packages/opencode/test/server/httpapi-session.test.ts:1155-1196,1226-1237` 中先取得实例，再写 provider 配置。干净 H 已有同路径竞态，本次未修改该测试。R41 原参数整包及全部 CI 分片通过。

保留首轮记录中的语音夹具额外请求及原 Guard 进程环境快照缺失两项验证局限。

## Rejected speculation

- 不要求增加滚轮拦截、导航状态机、额外计时器或第二套选区恢复路径。
- 不要求缩短 30 秒复用窗口、限制堆、强制 GC 或关闭高亮。
- 不将成功有限账本页缺项后的精确历史读取认定为失败兜底。
- 不因既有测试环境波动扩大本次生产修复范围。
- 不以历史固定百分比代替用户后续确认的资源、I/O 和体验综合验收口径。

## Requirement and traceability coverage

**审计模式：implementation，R41，第 2/3 轮，full-scope。**

已直接复核原始需求、当前 canonical plan、审批记录、全部任务代码与测试、B/H 两组实际差异及对应生产者、消费者和验证材料。

| 项目 | 独立核对结果 |
|---|---|
| 固定基线 B | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 集成父级 H | `5aeb2134274c13ab0e780753764ac4d2553a0c11` |
| 当前分支 | `pr-18`，HEAD 与本地 `origin/dev1-smark` 一致 |
| 计划状态 | `implementation-audit-required`，Revision 与 Approved revision 均为 R41 |
| 任务范围 | 22 个生产文件、6 个测试文件、1 个 canonical plan |
| H→工作树 | 27 个 tracked 文件、136 个 hunks，另有 2 个新增文件 |
| B→工作树 | 27 个 tracked 文件、173 个 hunks，另有 2 个新增文件 |
| 索引与无关修改 | 索引为空，4 项 `.opencode/tool` 改动排除在交付范围外 |

两组 tracked 差异的全部 hunk 均与实际文件逐行匹配。新增 `debug/location.ts` 与计划一致。R41 的实质计划内容与批准时一致，当前三个修订文件分别与获批的 Session、Session 渲染测试、Shell 间距原型逐行一致。

### 前轮阻塞项及 Revision Delta

**B-08 已闭合。**

`packages/tui/src/routes/session/index.tsx:2078-2088,2188-2219` 由既有消息根承接背景和内距，外框裁剪，内部文本保持自然高度。预览不再拥有独立垂直滚动范围，选区祖先层级也未增加。

已直接核对正式 `f41-pt1-wheel-final41` 的六项检查和关键截图。到底、改窄、返回后滚轮操作均保留 `LINE-001` 至 `LINE-015`。此前 R39 的同路径截图明确显示首行变为 002、003。

**E14 已闭合。**

`packages/tui/src/routes/session/index.tsx:310,516,828-835,1033-1075,1441-1445,1801,1867` 删除逐帧复制的贴底状态，在同步补滚执行时读取容器当前几何，保留一行容差、显式导航、review 锚点和定时器清理。

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1127-1149` 通过实际 Session、延迟 diff 和 Home 指令验证最终可见文字。B 已存在上一帧状态覆盖新输入的行为，新增断言具有基线敏感性。

逐项比较正式 `attempts.json` 与 `report.json`，全部记录一致：

| Home 场景 | R40 失败 | R41 正式结果 |
|---|---:|---:|
| 普通切换 | 1/12 | 12/12 通过 |
| 早期输入 | 3/27 | 27/27 通过 |
| 首个尾标记后即时输入 | 2/35 | 35/35 通过 |

合计 **74/74** 次最终抵达首条消息，包含汇总断言未覆盖的中间尝试。

### 全部受影响行为

| 范围 | 核对结果 |
|---|---|
| 历史与同步 | 300 条分页、实时合并、Part-first、隐藏及删除事实保留。Sync `:373-387,1120-1249,1625-1723`。 |
| 驻留与几何 | 原生布局、当前帧挂载、实测冻结、改宽重排、上下各一屏和原 30 秒/64 MiB 预算保留。Session `:260-264,618-910,2065-2124`。 |
| 选择与复制 | B-02、B-03、B-06、B-07 的修正完整保留，端点沿用原生字符范围。Session `:735-827,2688-2767`。 |
| 费用及 Task | 完成值、在途请求、成功有限页、子会话租约、完成计数和真实变化失效路径一致。`request-usage.ts:23-89`、Sync `:430-477,1559-1562,1783-1800`、Session `:3916-4034`。 |
| 交互与退出 | B-04、B-05 的实体和排队失效条件、错误展开、重连与退出退订保留，主线录音、右键、撤回重做及工具预览未回退。 |
| 启动与后台 | worker 组合共享、普通调用、独立 Scope、Location 补全、命令惰性加载与四个闭合根均符合批准路径。 |
| 类型适配 | 使用已有 Schema、SDK 判别联合及上下文接口；未扩展外部协议。 |

### 正式资源验证

直接读取 18 份长短会话正式结果，核对程序、语料指纹及公开接口身份，重新计算阶段中位数。三端长会话均读完 300 条、1,089 页；短会话均读完 60 条、75 页。

正式成品 SHA-256：

```text
b4e8ce4bb87af0abd40fc516e854a95e114d738a61982c0961d322554e6fb790
```

22 个生产文件指纹与批准原型一致，OpenTUI 构建清单一致。

| 长会话指标 | B | H | R41 成品 | 成品相对 H |
|---|---:|---:|---:|---:|
| 首屏总内存 | 735.21 MiB | 749.17 MiB | 557.64 MiB | −25.6% |
| 翻阅总内存 | 813.34 MiB | 821.14 MiB | 633.72 MiB | −22.8% |
| 停留 3 秒 | 872.61 MiB | 882.07 MiB | 662.90 MiB | −24.8% |
| 空闲总内存 | 832.49 MiB | 841.14 MiB | 649.50 MiB | −22.8% |
| 峰值总内存 | 921.13 MiB | 930.66 MiB | 729.39 MiB | −21.6% |
| 总 CPU | 43.13 s | 44.96 s | 41.46 s | −7.8% |
| 后台翻阅 CPU | 1.60 s | 2.18 s | 0.88 s | −59.6% |
| 读取次数 | 4,842 | 4,871 | 4,126 | −15.3% |
| 写入次数 | 8,916 | 8,694 | 9,516 | +9.5% |
| 翻页 p95 | 44.28 ms | 44.21 ms | 44.29 ms | +0.18% |

长会话写入字符相对 H 增加约 0.053%，写调用增量主要来自 TUI。短会话首屏由 565.29 降至 447.94 MiB，总 CPU 下降 13.4%，翻阅 CPU 增加 0.07 秒。上述差异已完整披露。

8 KiB 重载下 B/H 均在尾部可见性检查超时，成品完成 300 条、3,544 页阅读。

### 长期持有及真实终端

独立核对 54 份常规 PTY 报告、额外滚轮与早期 Home 报告、九份循环 RSS 数据及三份延迟数据。

| 指标 | B | H | R41 成品 |
|---|---:|---:|---:|
| 常规 PTY 通过项 | 112/114 | 112/114 | 113/114 |
| 跨屏复制标记 | 9/24 | 9/24 | 24/24 |
| 20 轮切换后 | 1,001.51 MiB | 1,307.55 MiB | 796.14 MiB |
| 再停留 35 秒 | 810.13 MiB | 1,098.66 MiB | 526.17 MiB |
| 各轮相对自身初值的净增中位数 | 169.80 MiB | 449.20 MiB | 1.30 MiB |
| 56 次跳转 PTY p95 | 24.80 ms | 26.60 ms | 18.51 ms |
| 浏览器画面 p95 | 75.4 ms | 69.6 ms | 68.1 ms |

长期切换后再停留 35 秒的总内存相对 H 降低 **52.1%**。六次改宽与前文增长的阅读锚点均保持第 2 行。快速改宽早期暂未见尾次数分别为 6、4、3，稳定后均恢复。

抽查了正式成品的滚轮、Home、跨屏拖选、窄屏尾部、草稿、循环回看及中断恢复截图。三端共同失败项为已登记的非终态短快照。

## Primary-path and fallback verdict

**通过。**

- 原生布局继续拥有消息几何，容量估算只参与资源驱逐。
- 用户预览通过原有外框裁剪，补滚直接读取当前容器位置。
- 选区交接限于实际替换的已选轻量正文，不恢复旧视觉行重投影或宿主全量补选。
- Task 业务订阅与短命正文分离，由 Sync 负责最终释放。
- 账本列表失败不扇出点查；成功有限页缺项时使用 Core 已有历史查询合同。
- worker 共享仅作用于相应组合节点的 MemoMap，不改变普通运行和独立 Scope 的语义。

已撤除默认全页常驻、导航 pin、分批重测、重复消息查找、失效页面监听、旧贴底副本及重复背景盒。未发现新增替代成功路径或职责泄漏。诊断面与 §11、§23 的分类一致，低于 10% 上限。

## Code quality verdict

**通过。**

重新读取正式检查日志并核对实际退出码：

| 检查 | 结果 |
|---|---|
| Core、TUI、Opencode、CLI、Guard 包级 typecheck | 全部通过 |
| Guard 自测 | 162 通过 |
| 完整 lint | 3,626 文件，0 错误、0 提示 |
| Guard stop | 29 路径通过，转交的四包均完成全量 |
| contracts | Schema、Protocol 通过 |
| staged、size | 28 个代码文件，0 错误、0 提示 |
| HTTP API coverage/auth/effect | 各 225 路由，失败、缺漏及额外项均为 0 |
| 四包最终全量 | 7,638 通过，55 跳过，0 失败 |
| Opencode CI 三分片 | 5,536 通过，45 跳过，0 失败 |
| CLI 定向验证 | 196 通过，34 快照 |
| 当前工作树 `git diff --check` | 通过 |

实际差异与 §15、§19 一致：

- H→目标：生产 +973/-727，净增 **246**；测试 +564/-128。
- B→目标：生产 +1166/-841；测试 +903/-148，含主线交叠。
- Session 对 H +681/-598，净增 **83**。
- 未引入新的类型逃逸、依赖、生成物、配置、迁移或测试专用生产代码。

已核对逐文件行长检查脚本采用原始 Unicode 码点均长和未舍入比较。§23 记录的 Session 两组结果均在上限内。写入最终审计裁决后，文档行长及真实提交钩子仍须按交付约定核对。

## Release verdict

**APPROVE — R41，当前 GOAL 第 2/3 轮独立实现审计，full-scope。**

首轮实现阻塞项 B-08 已闭合。新增 E14 已完成实际实现、基线敏感性检查及正式终端验证。NB-03、NB-04 已处理。

本次批准仅适用于 `docs/plans/tui-ten-x-memory-efficiency.md` 的 **R41** 及当前审计的完整实际差异。原样记录本轮裁决后，允许将状态设置为 `verified`，再执行限定路径的单次提交。

本轮采用只读 Git 检查及直接源码、测试、日志、结果和截图审阅，未额外启动 Shell 实验。验证范围限 Linux x64、Bun 1.4.4 和隔离合成数据；真实用户库、其他平台与物理磁盘流量未验证。
````
