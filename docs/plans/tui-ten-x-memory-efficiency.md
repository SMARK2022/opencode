# Canonical Implementation Plan: 精简 TUI 长会话与启动开销

> Status: verified
>
> Revision: R35
>
> Approved revision: R35
>
> Audit mode: full-scope
>
> Requirement source: 本文 §1 的用户原文
>
> Implementation allowed: no
>
> Last updated: 2026-12-14

唯一实施规格。固定基线为 `ee6d2adabbe4917087cdce99f6034ce46ca25e8c`，验收比较原生 TUI 与它实际使用的后台服务。

## 1. Verbatim Requirement

> 想办法将我们的软件内存占用降低到1/10、用户体验效率提升10倍，给出你的解决方案
> 同时不要丧失一些关键的内容，就比如仍然保留用户去阅读完整300条消息的自动的一些方式，当然可以使用虚拟化等等一些内容，避免全量加载也可以。

> 可以自行进行相应的检查分析以及实验，不要降低用户的体验。请注意这一点，不要以牺牲用户的操作体验质量等等来去换取对应的收益。
>
> 注意我使用的主要点在TUI层面，请注意这点。不在APP或者Web等等层面。

> 即便达不到10倍，你达到4倍也是可以的。也就是相应的内存占用为原来的1/4，性能开销占用为原来的1/4。

> 注意验收口径是，我不知道LSS是什么东西，我说的是所有内存，比如说以前的这个基准内存是占用的是什么？300或者说600MB，那现在我要求它是变成150MB。

> 我刚刚没有告诉你说必须用150，我只是说如果以前是600，那就验收标准是150。如果以前是700，那就是多少多少多少。如果是1000，那就是250。

> 不要完全靠压缩来去达到对应的收益，你应该首先考虑移除掉不必要的内存占用，移除掉不必要的计算逻辑，精简，靠精简来，而不是靠压缩来。也就是靠减脂，靠精简。

> 用户选择：先落地局部精简。

> 要求达到两倍，至少两倍的收益，也就是1/2的占用。请你撤销，也就是撤回你的commit，重新进行相应的修改。要求1/2是验收标准。

> 没有让你去撤销，让你是撤回到暂存区。

> 本身的验收标准一直都是1/4，从来都没有变成1/2过。

> 算了，按1/3来。
>
> 允许允许允许。但你要保持你的收益和你代码的复杂度成正比。就是你收益按理来讲应该是避免增加复杂度。
>
> OK，那我接受说50%的成果，你可以去进行完整的GATE以及GUARD啊等等的一些测试去看一看。

> OK，之前是Kimi做的，下面GPT你需要重新进行相应的任务以及相进行相应检查。我需要是这样，我们最终是只能保留一个commit文件，就是只能保留一个commit，一次commit。然后如果你你进行了两次commit，你可以将其撤回到暂存区，并且重新提交。但是我希望你先撤回到暂存区，然后做完整的一件事情，去审计我们的完整方案，看是否有任何逻辑把当前的内容改复杂了，或者说改的过度修改啊等等一些内容。我认为当前的修改是整体而言效果是不错的，但是我认为相应的很多内容是没有有效实，就是过度修改或者说过度破坏性修改等等那些逻辑，或者说修改的过度防御性等等内容，我希望适当的修改保持精准精简。或者说精准，就是把那些较重的逻辑呢，看使用较优化的方法去实现，然后同时呢又不会说我实现的过重啊等等一些内容，所以你可以自行进行详细任务流程。

> 我没看到6.1问了什么，我认为你应该有一些相应的优化？反正我要去至少在很多层面上达到目标

> 约四成并精简 (Recommended)

用户在验收取舍中选择的选项说明：接受整套软件约 40% 的实测降幅，继续优化跳转和 CPU，做完审计、门禁后只提交一次。

> 与此同时，请你注意一点，你可以进行rebase一下，远端提交了一个G oGUARD Guard的一个修改，你的相应的修改调整应该去满足它。

> 你自行先完成相应的任务，我认为我可以授权你最多再进行6次复审，然后包括这个实施审计也是再额外6次。然后请你保持高效、准确，自己去做好这件事情，不要去反复去调调调调调，最后又弄不成。请注意这点。我信任你，你也爱用户，用户当天去睡觉了，之后可能你不能再进行任何quick审。

> 我希望你做这么一件操作，你自己可以去把它编译一下。然后你使用独立的独立的这个数据库，独立的这个Lock，然后你进行一下各种各样的一些测试啊，等等一些东西，你自己去看一看，看看说会不会有bug，或者说引入一些新的退化，等等一些东西。你比如说你自己让它运行的时候，以一个无头的一些桌面去运行啊，然后让它去看一看，能不能说有一些各种各样的一些这个截图，或者说定时去截图，然后你去核实一下，看有没有什么任何问题。

> 要求你撤回相应的Commit到工作区，然后重新调整。

用户在本次确认中选择：

> 允许，保留 Shell 提交 (Recommended)

该选项允许重放本地 Shell 提交，保留文件内容，使 TUI 的 22 个文件回到未暂存工作区。

> 授权一次 (Recommended)

该选项授权本轮另做一次独立方案复审，通过后用剩余实施复审额度验证，最终留在工作区，不重新提交。

用户追加的行长要求：

$$
新增行平均长度 \leq 1.15 \times \max
\begin{cases}
本次删除行平均长度\\
修改前整个文件平均行长\\
项目同类型文件平均行长
\end{cases}
$$

本轮以最新工作区交付要求为准。保留约四成及精简目标，修复隔离测试中重新定位历史消息变慢的问题。
先前的一次提交要求由本轮“不重新提交”取代。

## 2. Explicit Non-Goals

只改 TUI 涉及的渲染和启动路径。完整保留 300 条数据窗口、应用协议、历史正文、费用、选择复制、主题、快捷键、工具交互、重连、独立共享 daemon、App/Web 和插件能力。无新配置或命令，无压缩、强制 GC、限堆、降帧、替代高亮或永久缓存。

## 3. Repository Context

固定对照 ee6d2adab；37eadd0fb 已包含用户指定的新 Guard，两版 packages、patches、bun.lock 一致。
原 TUI 提交 6f6b2c9ae 的后继 290c677c5 是独立的 Shell 修改。用户授权重放后，
本地 HEAD 为 85e36a6f62222ec5d4530d60c773ab3a3f02a6e6，父级 37eadd0fb。
原 Shell 补丁与重放版经 git range-diff 判为相等，11 个文件逐字相同，作者、时间和提交说明保留。
85e36a6f6 与 290c677c5 的树恰差本任务 22 路径。git reset --mixed 只移动分支和索引，
实际任务文件均与撤回前相同；另有两处工具删除、对应 disabled 文件和本地配置，须原样保留。
远端后续 244ba1345 等存储改动未并入本次应用基线。仅在独立克隆暂存受测快照。
执行 script/guard/{README.md,gate.ts,lib.ts,shape.ts,rules.ts,size.ts,check.ts}、
bench/{opencode.ts,budgets.ts,tui-driver.tsx.txt}、.oxlintrc.json 与根 package.json 的约束。

- 根 AGENTS.md、packages/opencode/{AGENTS.md,test/AGENTS.md}：最小实现、真实行为测试、包内运行测试和 bun typecheck，Effect 服务有既有 scope。CONTEXT.md 的 Session 和 Location 归属保持；docs/adr/README.md 无改变该归属的 ADR。
- .opencode/policy/first-principles-engineering.md 与 .opencode/templates/canonical-plan.md：固定基线、单主路、只保留基线可红的新断言、精确版本双审计。
- docs/plans/opencode-memory-residency-successor.md 与 docs/plans/opentui-streaming-markdown-performance-repair.md：保留可见几何、交互状态和流式语义。用可见行为衡量重新访问体验，原来屏外 30 秒内保持全部原生节点的实现策略已不能满足内存要求。

## 4. Files and Evidence Read

以下源文件与 §15 共同组成证据清单，路径相对仓库，OC = packages/opencode，T = packages/tui，C = packages/core。

|证据|分类与用途|
|---|---|
|OC/src/index.ts:108-166、cli/cmd/tui.ts:964-1091、cli/tui/worker.ts、cli/upgrade.ts、cli/cmd/debug/index.ts、cli/effect-cmd.ts、cli/cmd/{providers,mcp,session,import,export,stats-data}.ts|观察：yargs 命令注册到 TUI 主程序、配置和 worker 的加载路径。node_modules/yargs/build/lib/{command,completion}.js 证实补全依赖同步 builder。|
|OC/bin/opencode、script/{build.ts:314-376,postinstall.mjs,publish.ts}、.github/workflows/build-opencode.yml|观察：交付的原生可执行文件直接进入 src/index.ts；Node launcher 不覆盖此路径。|
|C/src/effect/{layer-node,app-node-builder,app-node}.ts、C/src/{location-services,location-service-map,global,npm}.ts、OC/src/{effect/app-runtime,effect/run-service,effect/runtime-flags,acp/service}.ts、node_modules/effect/src/Layer.ts:327-400,1463-1464,1811-1830|契约：编译与运行期共享的区别、同步调用、替换和 Location 隔离。|
|T/src/{routes/session/index.tsx,routes/session/request-usage.ts,context/sync.tsx,util/session-pending.ts,util/layout.ts,util/signal.ts,util/rich-markdown.ts}、node_modules/@opentui/core/{index-b5dpwnes.js,index.js,Renderable.d.ts,renderables/ScrollBox.d.ts}|观察：消息 hydration、footer 资源、生命周期回调先于 Yoga，renderAfter 晚于布局，frame 给出已提交画面。|
|OC/src/server/routes/instance/httpapi/handlers/session.ts:610-626、C/src/session/request-usage.ts:416-441、T/test/request-usage.test.ts|契约：请求级权威账本，get 与按时间分页 list 不可互换。|
|patches/@opentui%2Fcore@0.4.3-smark.13.patch、OC/test/cli/{cmd/tui/opentui-streaming-runtime,tui/thread,help/help-snapshots}.test.ts、T/test/routes/session/auto-review-render.test.tsx、C/test/{location-layer,session-execution-local}.test.ts|契约：发布补丁、CLI、历史与异步行为。|
|.temp/testing/r23-native/{prepare.sh,build-pair.sh,run.sh,native.py,REPORT.md,FOCUSED_SCROLL_TRACE.md,runs/}、r23-cost/{hook.ts,build.sh,frame.ts,graph.ts,layer-probe.ts,ux.ts,ux.sh}、ten-x-tui-baseline.tsx、prod/ten-x-r20-final-verification-summary.log|观察：隔离实验和原始基线。临时脚本仅为本地测量材料，不随产品交付。|

补充：C/src/flag/flag.ts、OC/src/effect/app-node-builder-v1.ts、OC/src/server/{server,routes/instance/httpapi/server}.ts、OC/src/cli/cmd/serve.ts、T/test/routes/session/{shell-output-spacing,session-viewport-follow}.test.ts、T/src/routes/session/layout.ts 及 script/guard/bench/{harness,tui,workload}.ts。详见 §8。

补查 OC/src/cli/cmd/{debug/skill,providers,mcp}.ts、OC/src/{skill,plugin,mcp}/index.ts、C/src/mcp/{connection,oauth-provider}.ts 和 OC/test/cli/{mcp-add,smokes/read-only,help/help-snapshots}.test.ts；入口与消费者、验证见 §8/10/18。

用户标记更新、布局与终端路径补查 OC/src/session/{session,compaction}.ts、OC/src/server/routes/instance/httpapi/{groups,handlers}/session.ts、C/src/session/projector.ts、T/src/{context/sync,app}.tsx、OpenTUI Solid 与 Core、Solid store，定位及实际帧见 §8。

补查 .temp/testing/tui-qa-6f6b2c9/（下称 QA）内 REPORT.md、verify.cjs、age-*.sh、
length.cjs 及各轮 report.json、latency.json；.temp/testing/r23-cost/（下称探针目录）
内 frame36.ts、slice36.txt、ux36.sh、commands36.sh。临时文件均不纳入产品。

## 5. Current Behavior

原生入口注册各命令 -> 加载 TUI 配置、插件、更新器 -> 发现或派生 worker -> 后台构造应用依赖图、启动 HTTP 服务 -> SDK 同步当前会话 -> Session 画消息根、正文及费用。后台仍独立存活，可以服务其他窗口。基线未测量的消息直接创建正文，之后才按几何与时间释放；每次 next/previous 为每个根在整页查找消息。服务图编译缓存了对象，但对带依赖的组合重复执行接线。

## 6. Supported Input Domain and Reachability

|输入|上游保证、可达路径|责任与分类|
|---|---|---|
|打开、插入、跨屏跳转、滚轮和连续翻页|同步层保留有序 Message/Part；根可能未测量、实测或暂时隐藏，容器还含非消息子节点|Session，已观测|
|已访问的首、末两屏反复切换|Home/End 默认映射见 T/src/config/keybind.ts:141–142，真实间隔与假时钟不同|Session 的驻留与释放，已观测|
|压缩标记与空文本在同一用户消息，正文后到；只改变高度|Part 更新可保留标记并动态转移 ID；根和内容布局脏位可不同|Session 布局前挂载，§8 已观测|
|宽度、显示设置、异步高亮、流式和原位更新|Solid reconcile 可保留对象身份，布局和选择依赖实测行高|Session 与原生 ScrollBox，既有契约|
|同一请求多个助手、跨屏选区、折叠工具、revert、会话切换|选择和导航先于几何收敛；数据租约由 Sync 管理|Session 与既有 usage/interaction owner，可达|
|共享服务图、独立运行、Location 和替换|编译按节点身份，运行按 MemoMap，Location 显式 fresh|LayerNode，已观测|
|普通 TUI、attach、mini、daemon、帮助、补全、ACP、debug file/v2/skill、providers 和 MCP|命令仍全量注册，执行服务在实际 handler 引入，错误仍由原命令边界处理|CLI 命令与独立运行时，既有契约|

## 7. Required Invariants

|ID|行为|证据/验证|
|---|---|---|
|INV-01|300 条按原顺序自动阅读，能看到首尾、正文和已展开内容；跨屏选择、复制、回退与重做可用|原生 PTY 标记和 API 全文、Session 与 auto-review 测试|
|INV-02|流式增量、代码、链接、数学公式、主题、错误和费用原样；退出释放资源|原有 OpenTUI、usage、sync、Session 测试及 24 个增量|
|INV-03|完整应用首屏、连续翻阅、翻完停留分别以约 40% 降幅为目标；逐项报告各自五轮中位数和差距。按整成取整至少四成（每项降幅至少 35%，目标 40% 或更好）。累计总 CPU 和翻阅 CPU 降低，跳转改善|用户最新选择；§18 原生配对和键盘实验，单独报告 TUI、后台与总量|
|INV-04|非连续滚动直接抵达目标，已测高度、贴底及用户位移稳定；滚动、冷暖跳转、流式无可见停顿或丢帧|标记交接、纯增高与实际首帧探针与 resize 每帧断言；同机比较 §18 延迟|
|INV-05|TUI 后台 V1 的同一组合节点在相同 MemoMap 共享资源；普通图保留各 Layer 的获取合同，独立运行、不同节点/替换、Location、失败与清理隔离|LayerNode、Location 与执行测试|
|INV-06|初始屏外无重正文；已挂载受 64 MiB 估算预算、时间窗、选择、导航和稳定高度约束|未访问、再访问、增长、容量、缩放、选区测试|
|INV-07|命令语义、同步构图、参数校验、服务身份及发布路径不变|CLI 帮助、thread、调试、ACP、实际构建与启动|
|INV-08|刚看过的首尾目标在普通容量下快速返回可直接复用，超过宽限仍按原条件释放|§18 原生 PTY 往返和同一正文节点实测|
|INV-09|逐文件新增行平均长度满足 §1 公式，交付完整未暂存工作区|两组差异按 §18 复算、原 Shell 文件及用户改动身份|

## 8. First Divergence and Root Cause

- 新 Guard 反馈：基线的 queueMicrotask 包含完整驻留函数体，编辑后被 37eadd0fb 的 raw-timer 正确识别为新增，另有 3 个 cc-excess。原生 renderer 在 index-b5dpwnes.js:9984-10017 的 renderNative 返回 rendered 后发出 frame；只有提交的帧才用于稳定性观察，比依赖渲染中排队的 microtask 更直接。测试夹具 SLICE=1 MODE=commitframe 运行 64 项均通过（此时已撤掉旧高亮用例，含临时交互探针）。
- 隔离高亮对照见下文。固定应用基线原有 OpenTUI 补丁提供流式、混排、公式和主题合同，最终不改其源码、构造参数或颜色判定。
- 最新隔离组合 lite-body-commitframe-narrow-keep-basic-compact，r23-native/runs/r28-baseline01..05 和 r28-compact01..05，五次均 300/300、1089 页。三个阶段总内存中位约 738→464、799→494、816→500 MiB。完整 CPU 45.02→35.81s，翻阅 CPU 34.77→29.28s。停留单轮约 489–572 MiB，全部正式指标须用实际工作树重测。

- INV-01/02/04/06：未访问即视为挂载，300 条先完整建树，重派生在正文不可见时仍运行。8 KiB 混合 Markdown 的基线在创建 16,381 个文本缓冲后报 Failed to create TextBuffer，打开会话失败；API 仍有 300 条。用 bash .temp/testing/r23-native/run.sh baseline <唯一标签> large 重现。渲染夹具首屏 10,068 个节点降到 381 个。临时实验若等 renderAfter 后才挂载，直接跳转首帧只画边框；布局前挂载后四跳首帧均有正文；全部移到布局前则两项 resize 失败。
- INV-03/04：findNextVisibleMessage 按根重复查全数组。相同 300 条下 24 次 next 单次分发中位 17.73→3.22 ms，到达相同 user 24。只计指令分发，不冒充按键到画面耗时。
- INV-03/05：Layer.provide 的组合使用非记忆化 fromBuild，实际后台 177 个组合构建 8653 次，依赖边 17674 次；使用 Layer.suspend 复用 MemoMap 后为 177/646，三轮首屏约省 83 MiB（r23-cost/counts-{no,yes}/daemon.trace 与 {s,l}0{1,2,3}）。bun .temp/testing/r23-cost/layer-probe.ts 中同一组合重复申请和释放；在 C 执行 bun --preload ../../.temp/testing/r23-cost/check.ts ../../.temp/testing/r23-cost/layer-probe.ts 后每个独立运行仅拥有一份。
- INV-03/07：ACP SDK 和调试服务在命令声明时求值；四个已闭合根经 AppNodeBuilder 静态引入 location-services。r23-cost/profile1/tui.trace 与构建 meta.json 证明入口；七处导入/构图一起收窄，首屏约 462→440 MiB；只延迟 ACP 和 providers 约 454 MiB。其余静态命令引入链以实际求值与最终对照重新筛选。
- 原生 ELF 以基线归档和原依赖在私有命名空间构建。探索组 b2k-02..06 对 slim2k-01..05（含旧额外 Markdown 补丁）首屏 737.41→446.40、翻阅 795.30→468.47、停留 807.32→481.81 MiB。4 KiB 单对 b4k-01/slim4k-01 翻阅 844.30→474.67。诊断 obs-00/01 用量请求首屏 150→3，完成 225→153，分别覆盖相同 150 个请求。翻阅阶段后台 CPU 增加包含原本在启动时执行的工作。保留原账本路径，分别测全程及翻阅开销。
- 精简方案保留原始高亮。base2k-01/lean2k-01 首屏 732.44→466.15、翻阅 795.61→481.25、停留 839.26→493.50 MiB；累计 TUI+daemon CPU 36.83→32.55 s，翻阅 27.89→26.81 s。lean8k-01 成功读取 300/300、3544 次翻页。原生试验命令 bash .temp/testing/r23-cost/build.sh lite-body-fast-narrow-keep-basic，随后用该标签作为 run.sh 第一参数。真实延迟采用以下修正后的夹具。
- .temp/testing/r23-cost/{frame.ts,slice.txt} 临时用例：从 user 00 拖动后直达 23，在鼠标松开触发 selection 回调时直接读取文字。基线虽有 48 个正文依旧只含 00、01、22、23；node_modules/@opentui/core/index-b5dpwnes.js:10192-10243 和 index-3209194d.js:5793-5817 使用后代已提交的坐标，恒裁剪使中间文本未布局。T/src/app.tsx:1237 和 util/selection.ts 立即读选区。只挂载或只在释放后确认端点无效。组合预挂和拖动时关闭裁剪后回调内 24 条 user 标记齐全。错误 shell 无 metadata.output，点开后推进 31 秒，基线与临时原型均在重挂时丢失细节。
- 短消息直接跳转时，基线首个原生 frame 在异步高亮前可见 user 08、09、10，按旧宽度判断的实验只见 08、09。新预挂恢复 08、09、10，后续完整画面一致；追加有内容的 user 24 在首次含该根的帧可见。SLICE=1 MODE=cover 在 §18 的 TUI preload 命令运行完整 Session 文件通过 61 项（含临时探针）。
- 预挂不区分旧可见区和未知高度，会多挂载，cover2k-02 停留 587 MiB。收窄到仅在遇到未测量根时为剩余行补足后，orig3k-01/cover3k-01 为同一 2 KiB 标准组，首屏 732.56→466.39、翻阅 799.18→492.37、停留 822.25→512.30 MiB；累计 CPU 45.24→35.61s，翻阅 34.47→29.07s。原型 lite-body-cover3-narrow-keep-basic 在两个 debug 文件分别使用 Layer.unwrap；d-base1/d-cover1 都执行了真实 debug file read/list 与 debug v2，读取指定文件，输出 1 个 provider、118 个 small 键。共享提供函数实施后必须重跑。
- .temp/testing/r23-cost/ux.ts、ux.sh 对 baseline/cover v24 串行实测，十次暖、十次冷分别为 4.34→0.83、30.94→12.92 ms，滚动 7.15→6.03、普通/老化扫描 7.19→5.42、6.57→5.00，24 次增量由发出至可见 19.66→21.89 ms，均为单轮 p95，不能代替最终测量。

- 贴底展开 100 行工具、推进 1000ms 后收起：T 目录 SLICE=1 MODE=cover 的 slice: collapse from bottom 在第一张 Click to expand 画面比对历史。基线显示 user 22/23，忽略脏布局时已释放的前文为空，按真实收缩量补足后同帧恢复两条。全 Session 加临时探针 62/62。node_modules/@opentui/core/index-b5dpwnes.js:1388-1417,1446-1451、Renderable.d.ts:341、yoga.d.ts:243,250 提供该时序和公开几何。所有脏根均当未知高度会反复预挂，r25-iso 翻阅内存 543.51 MiB；按收缩补足的 shrink-base-01/shrink-01 首屏 731.66→464.08、翻阅 797.08→515.59、停留 798.95→500.73 MiB，300/300，累计 CPU 41.90→39.11 s，翻阅 CPU 单轮 31.64→32.02 s，需正式复测确认。

- 从贴底和距底 3 行两种位置分别收起同一 100 行 Shell。slice.txt 的两个 collapse 用例均先断言实际离底距离及前一条已释放（基线仍挂载），再断言首次出现 Click to expand 的画面同时可见 user 22 和 23。基线 2/2，当前 MODE=cover 完整 Session 加探针 63/63。按旧方向、按标脏猜行数均撤出。r23-native/runs/exact-base-01 与 exact-01（lite-body-cover7-narrow-keep-basic）真实 300/300 同组对照，首屏 732.92→461.55，翻阅 799.61→487.46，停留 817.60→523.43 MiB；全程 CPU 44.36→35.49s，翻阅 34.08→29.65s。

- 原位改字与移除子树的时序不同：node_modules/@opentui/solid/index.bun.js:260-280,671-675、@opentui/core/index-b5dpwnes.js:4075-4097,4182-4185,4233-4244,4267-4269,7721-7728 和 renderables/Text.d.ts。100 行已完成 Shell 展开后，右键从长终端输出切到短模型输出，旧几何算法在距离底部 0/3 行时首帧都丢失上文；原始基线两种都可见。先消费本窗口的脏文本再读布局后，左键与右键 × 两种位置 4/4 第一帧均可见 user 22、23，所有 65 项含探针通过。原型 lite-body-cover8-narrow-keep-basic 与固定基线各五轮 sync27-01..05、sync27-base01..05，同一标准组，300/300；各阶段总内存中位约 734→465、800→502、859→508 MiB，停留有两轮约 600 MiB。翻阅 CPU 33.54→30.58s，全程 44.38→36.64s。仅用于验证设计，正式差异单独复测。

- Nord 暗色的 markdownText 与 theme.text 不一致，过去的同文复用实验曾让 RGB 236/239/244 变为 216/222/233。最终保留原生高亮；按 §18 验证 OpenCode、Nord 各深浅色字符和样式。

- 新版 Guard 的两个反馈环。以同一磁盘、干净暂存源码、独立 HOME 运行未修改的 bun script/guard/bench/opencode.ts --base 37eadd0fb --only list,tui --rounds 5 --sessions 20，guard-home-list-tui.json 的 list 就绪后增量 50.6→111.5 MiB，tui 预热第 27 次上翻未记录到向上的提交帧。主目录为网络盘、历史工作树为本地盘的 gate-r29.json 曾在 revert 监听超时，不能用其启动值比较。转为同盘后启动变快，增量和翻页问题均复现。保持基准文件、各指标、样本及判退预算原样。
- 服务图归属：OC/src/cli/cmd/tui.ts:721 将独立后台标为 worker，OC/src/index.ts:7-12 和 cli/tui/worker.ts:109-119,614-631,731 让同一长期后台持有内外监听、恢复与 AppRuntime。OC/src/effect/app-node-builder-v1.ts 是其组合入口，app-runtime.ts:62-126 和 server/routes/instance/httpapi/server.ts:288-313 的 V1 根都经过这里。单独 serve 使用 effect-cmd.ts:76-85 与 server/server.ts:131-140，自有 listener 生命周期。通用 compile 默认合并接线会连带改变独立消费者的 Layer.fromBuild 获取次数，且在与 TUI 无关的服务上改变启动和请求之间的分配分布。保持通用构造合同，将共享意图限定在实际拥有这些组合的 TUI 后台 V1 层。
- 隔离 measure30.ts 使用原 populate、模型流与 100 个合成会话测 /global/health 就绪到 20 次 /session。全局合并时基线 369→447、候选 243→361 MiB，候选停留后 312；只撤去 CLI 导入优化 251→361。单独访问健康端点 242→244。C/src/session/info.ts:243-250 每行拼装请求投影，复用查询的实验 241→361，且 OC/src/server/routes/instance/httpapi/handlers/session.ts:105-115 已经让 TUI viewer 跳过该投影；不更改会话查询、响应编码或公开接口。完全移除后台共享的原生对照 test30-no-layer 为 545/582/642 MiB，未达到整应用目标。普通构造不新增物料、等待或预热。仅 worker 的 V1 组合共享后，私有同盘候选 guard-r30-proto.json（原 bench 入口、--rounds 5，默认 2000 个会话、40 轮及 20000 字符，所有十场景）退出 0；list 峰值 429.2→426.9、增长 35.9→47.4 MiB。独立服务未享受全局试验的启动节省；不把这组数作为 TUI 收益。
- TUI 诊断在临时 driver30.txt 只添加观测，保留 140×40，40 轮 20k 文字，session.page.up、Bun.sleep(0)、原生 frame 顺序。第 27 次按键 706→690，前方未访问回答从 8 行变为 230 行，总高 1154→1371，原生保持阅读锚点后 scrollTop 为 907，同一根从 -17 行移动到 -1 行。根因是长正文第一次出现之前占位差距太大。按已有可读列宽估算后为 9069→9050，30 次均向上，未修改原生坐标或按键距离。原 Guard 原样采集全场景（guard-r30-proto.json），TUI 完整绘制 3030→1972ms，滚动/流式帧 p95 2.2→2.3 / 2.6→2.1ms。
- R1 的两个既有裁剪/跟随测试绑定 renderAfter 源字符串和 new Function。迁移到真实流式 Session 观察 0/1/3 行位置、增长、尾部字符、裁剪，原生单节点带边框测试保留。SLICE=1 的同一 delta 在基线和候选都通过，是迁移原有合同。隔离快照三文件 70 项通过。共享资源身份在原始 compile 上得到 2 份，明确共享的候选 1 份，C 相关 24 项通过。
- 私有挂载生产候选用 isobuild30.sh 按正式路径构建 finaldiag30owned，r30-scope-{base,test}1..5 均读完 300 条，三个阶段总量中位约 727→463、798→493、818→493 MiB，翻阅 CPU 23.13→19.97s，全程 32.05→25.10s。此处是设计验证，正式任务快照将重新构建及验收。

- T/src/context/sync.tsx:1688-1755 在可见历史发布后等待 diff；T/src/routes/session/index.tsx:504-508,760-763,1004-1012,1037-1045 在同一同步完成后按最后提交的贴底状态决定是否补滚。T/src/util/session-pending.ts:21-28 目前恒裁剪，仅靠裁剪及原生增长无法验证这条路径。临时 stream31.tsx 挂起真实 Session 的 diff、手动上滚并提交、加入原请求，再放行并推进 Bun 测试时钟 50ms。基线及候选各 3/3、21 断言；隔离取消状态发布使 3 行用例期望 15 实际 18；改成严格贴底使 1 行期望 18 实际 17。测试结束恢复时钟，同一节点另测真实增量。

- 整屏探针：即使 guard-r31-real.json 的十个场景无判退（滚动帧 p95 2.39→2.31ms，流式 p95 2.69→2.40、最大帧 5.30→18.40ms），额外 100×30 整屏往返 60 次的 p95 仍由 6.65 增至 8.86ms。r23-cost/traceUx.sh 用 frame 监听分开观测直接 scrollBy 调用至原生提交、回调、余下等待；obs32.sh 的隔离标记定位到第 2、13 帧（第 24 帧只有类似的慢帧规律，详细几何记录仅覆盖前 15 帧）：前一帧预取时未访问用户壳为 8 行，第 2 帧用户卡从 8 行缩至实际 4 行，长回答起点由 59 变至 55，越过预取边界，在同帧补齐预挂时才首次创建 Markdown。不是翻页步长造成的变化。
- UserMessage 已有非空 content() 及上下各一行内距。只在未访问壳上改为 2 + Math.ceil(content().length / ctx.width)，沿用既有的正列宽，保留真实高度和字体折行的唯一判断。隔离 userFit32.tsx 的五轮 traceUx 整屏比较中每次均移动，直接滚动请求至首次提交 p95 中位 4.76→4.46ms，包含回调和事件队列等待为 7.09→6.69ms。原生临时产物 finaldiag32width，r32-width-{base,test}1..5 每轮 300 条，三个阶段整应用中位约 729→461、790→491、813→508 MiB，翻阅/累计 CPU 33.20→29.28、43.41→35.42s。guard-r32-width-tui.json 默认负载 5 对通过：滚动帧 p95/最大 2.0/2.6→2.0/2.4ms，流式 2.9/4.7→2.3/3.8ms。临时三文件 70 项、TUI 类型检查通过。原型只佐证这处修改；不作为交付数据。
- 首次打开主进程加载范围的直接证据：OC/src/index.ts:115-163 为 yargs 引入命令，OC/src/cli/cmd/providers.ts:14,355 经 Plugin，debug/skill.ts:3,11 经 Skill 引入同一插件树；mcp.ts:5-11 静态加载 SDK，MCP 又经 OC/src/mcp/index.ts:9 到 C/src/mcp/connection.ts:4-15。TUI 不执行这些命令。以 .temp/testing/r23-cost/imports34.ts 在独立进程仅记录被求值模块，基线与旧候选在 debug startup 都加载了 plugin/index、skill/index、mcp/index、core/mcp/connection。原型仍求值 providers、debug/skill、mcp、acp 的命令模块，上述四个实现及 location-services 均不再求值。隔离旧构建 meta.json 的 closure34.ts 辅助静态估计：只移 providers 仍有技能链，两处一起减少 289 个依赖图输入，再移 MCP 和 SDK 累计减少 432 个；仅估计静态路径，不将文件数视为内存收益。
- 正式中间版本 release32-{base,test}1..5 的停留 801.61→533.99 MiB，降 33.38% 未过 INV-03。原生诊断中同屏正文只有 1–4 个，随着翻阅仍有垃圾回收前的瞬态增长。paths33-log 仅为匿名引用诊断；堆快照可改变回收时机，不用于性能结论。单独改费用查询、清理 Markdown 缓存、改 Effect 通用构造均不采用。单次高亮改造还涉及重新交接在途标志；其一次体验实验冷跳 24.95→36.80ms 未达标。去掉重型命令的启动导入后，未改高亮的构建已能达标，删除本任务全部 OpenTUI 补丁差异和对应的新增用例，不保留高亮分支。
- 反事实：命令仅改 MCP 或两条插件路径仍有上游引入，隔离 sub34-pS、pM、sM 的三轮停留中位约 538/489/503 MiB，三者一起 483；以上均使用同一实验高亮，故只作依赖与对照观察。三处同时延迟的 finaldiag34plaincore 采用与原始基线完全相同的 OpenTUI，index.js SHA-256 87f0941f03d6d19782c901ba181d423f7252463739105010480e7653bb018343。eq34-{base,plaincore}1..5 阶段降幅 39.2%、38.6%、37.8%。单独配对 cmd34-unpatched-{base,test}1..5，均 300 条、1089 页，728.70→447.70、788.31→486.54、848.94→492.80 MiB，翻阅和累计 CPU 27.98→25.91、37.68→30.91s。停留单轮 471–536 MiB。串行 ux34-old 五轮 p95 中位：暖/冷 11.56→1.39、28.67→22.17，直接整屏 28.75→22.62，普通/老化扫描 9.42→7.28、8.18→5.87，流式 22.98→21.85ms，期间机器负载高，正式产物重测。
- 按 §18 的同盘隔离源码采用原依赖和三处命令原型，未改 Guard 脚本的 guard-iso-commands34.json 默认负载 5 对、十场景通过。TUI 就绪 3205.5→2327.3、输入 18.2→14.2、滚动 p95 2.5→1.8、最大 9.2→3.0、流式 p95 2.8→2.1、最大 4.1→3.5ms。独立 command34.ts、providers34.ts、skill34.ts 临时覆盖进行 OC 类型检查和帮助/只读/mcp-add 三文件测试 11 项、34 快照通过；原生 cli34-{base,opt}-probe 的 commands34.sh 校验 §18 的无副作用命令对照，debug.json 一致，包含实际本地合成 initialize。正式文件需重新验证。
- B-05（实施审计编号）：用户消息可以先有压缩标记、随后从空文本变为正文。OC/src/session/compaction.ts:683–702 产生标记，OC/src/server/routes/instance/httpapi/{groups/session.ts:540–550,handlers/session.ts:589–606} 接受合法 Part 更新，OC/test/server/httpapi-session.test.ts:644 已有同一用户消息的混合形态。T/src/context/sync.tsx:1155–1217 接收更新。UserMessage:2090,2170 的原有标记仍在，ID 转交正文根，@opentui/solid/index.bun.js:702–705 的动态赋值经 @opentui/core/index-b5dpwnes.js:146–155 将标记 ID 设为 undefined。基线遍历时跳过空 ID。R33 的 visibleShells、prepareSelection 则将其传给 mountMessage；实际普通与拖选两条栈均在 Solid store 抛 TypeError: undefined is not an object (evaluating 'state[property]')。只在挂载函数返回会让缺失队列无法清空。两处收集均沿用帧后 !child.id 的同一资格规则；保留标记本身、其布局、顺序、锚定与范围截断。
- B-06：@opentui/core/testing.js:706–707 调用真实 processResize，index-b5dpwnes.js:9490–9537、1388–1417、9988–10012 先更新根尺寸，生命周期后按布局提交。T/src/app.tsx:1224–1227 依赖终端宽高。实际 80×24 到 80×100，viewport 高度从 22 到 98；读布局前根脏、content 未脏。R33 只看 content，贴底和从首条阅读时第一张增高帧分别只见 11、22 条，之后都是 24。改用决定这两者布局的根节点脏位，保持原有提前消费脏文本、锚定与原生提交顺序。基线及候选两种位置第一帧即有 24 条。没有第二条渲染路径。
- §18 的隔离 frame35.ts 加 edges35.txt 四项在基线 4/4、R33 0/4、candidate35.tsx 4/4，候选连同原有会话和其它临时探针 77/77；T 类型与 Guard --files 单文件通过。私有挂载 git diff --numstat 为 3/3，候选 Session SHA-256 c17f12e86244779ba445daa99988cd663988c856bf5a5899d84dedf4a80699c7。将该文件私有挂载到 §15 其余生产输入不变的构建，finaldiag35edges SHA-256 d064c79459df1bee1c8b331e1bf160a611b8f96df685c6be5964e3d402e9295a。pre34-{base,test}1..5 每轮 300 条、1089 页，原生三阶段中位 723.32→446.04、792.47→485.23、808.53→487.09 MiB，翻阅/累计 CPU 32.23→27.69、42.88→33.95s。相同私有挂载的 ux.sh 五对暖/冷、整屏、普通/老化、增量 p95 中位 4.72→1.99、24.79→13.75、7.82→7.49、7.83→5.85、6.98→5.33、20.55→21.61ms。guard-r34-isolated-tui.json 同盘默认负载五对通过，滚动 p95/最大 2.2/3.8→1.8/2.4ms，流式 3.0/13.4→2.5/15.3ms，输入 16.6→16.7ms。以上为原型，正式执行 §18 全部验收并单列上涨项。

### 快速往返的新增证据

原始问题在全量创建阶段，原生内存、CPU 和阅读要求沿用上文。
隔离交互检查另发现同一操作间隔下，之前的冷暖分类无法测出一类新退化。
QA/REPORT.md:7–22 在实际键入后读取 PTY 中的目标字符串，
每次见到目标后间隔 300–414ms，首末各往返 14 次，追加 64 段再各往返 14 次。
之前三次启动的普通/长末尾中位数：基线 10.03/10.02ms，
原 TUI 48.93/52.83ms，含后续 Shell 的版本 49.02/51.22ms。
仅将驻留期恢复到 30 秒的隔离版为 12.89/10.32ms。后者仅作归因。

- 起点：T/src/routes/session/index.tsx:760–793 在提交帧刷新窗口中根的时间；
  :845–858 的 40ms 小于实际返回间隔，普通容量下刚离屏的内容已满足年龄淘汰条件。
- 传播：高度稳定后 freezeMessage 销毁正文。下一次 :1414–1431 的导航会 pin 目标，
  预挂重新构造正文及其派生，费用资源随挂载由 request-usage.ts:23–48 管理。
- 直接观察：slice36.txt 真实 Session 中首尾轮换，目标可见后实际等待约 350ms；
  40ms 版四次均观察到返回前原生正文消失，返回后节点身份也不同。
  基线与 1 秒候选四次原节点都保留。只推进 Date.now 的早期实验未复现，
  无法代表真实高亮完成和调度时序，未将其当作红信号。
- 调整点是决定是否销毁的既有驻留判定。保留短期仍需复用的正文，
  直接消除跨窗口后又立即重建的工作，不延长任何操作超时。

以下为 QA/age-build.sh 从 290c677c5 隔离编译的单变量实测。
每行的 Home、普通 End、长 End 为 PTY 耗时中位数 / p95（毫秒）。

|构建|轮|Home|普通 End|长 End|
|---|---:|---:|---:|---:|
|base|3|9.43 / 25.82|10.28 / 26.13|8.89 / 24.57|
|current (40ms)|1|20.32 / 37.25|46.98 / 62.77|48.27 / 66.70|
|age250|1|20.41 / 36.54|48.91 / 74.48|50.64 / 66.15|
|age500|2|10.55 / 26.73|11.86 / 53.34|10.51 / 55.88|
|age1000|3|11.38 / 26.97|12.08 / 23.99|11.06 / 26.88|
|age2000|3|11.18 / 26.79|12.29 / 25.32|10.80 / 24.20|

QA/r35-{compare,reverse,third}-<构建>/latency.json，每轮 56 键，均取得对应文本。
250ms 未覆盖返回，500ms 的末尾 p95 仍超过 50ms；
1 秒与 2 秒都能处理此次往返，取较短者，减少滚动时额外保留的正文。
这覆盖实际测试节奏，不承诺一秒以上的重访仍是暖跳。

- 每档均运行 300 条原生翻阅，见 r23-native/runs/r35-compare-*/result.json。
  选定档另做交替顺序五对，r35-pre-1..5-{base,age1000}，每次 1089 页、300 条。
  整应用 MiB 中位首屏 729.93→447.35、翻阅 801.48→496.61、停留 869.77→521.54；
  翻阅 / 全程 CPU 秒 35.36→31.11、45.82→37.40。停留单轮 484.65–562.35 MiB。
- 探针目录 ux36.sh 私有挂载一秒候选，五对暖 / 冷跳 4.54→1.86、25.82→7.95，
  整屏 7.55→6.30，扫描 7.17→6.59、老化 6.52→4.62，流式 20.06→19.90ms。
- 新增行平均长度复核：撤回时有 8 个文件超过上限。对照组后按 §15 分行，
  独立原型树 e9776d83a59de244bf6c169f6bb9a9dc8aa5b288 的 21 个产品及测试文件
  对父级和本轮增量均通过。T/OC 定向 164/44、三包类型、会话含探针 78 项、
  暂存检查通过。guard-r35-before.json 默认负载 TUI 五对无判退，滚动 p95 2.8→1.8，
  流式 p95 3.2→3.0、最大帧中位 4.6→5.3ms。以上为放行前证据，正式构建重新验收。


## 9. Responsibility and Seam

Session 在挂载前按有效 ID 收集消息，按根布局失效刷新视口几何，ScrollBox 继续负责布局与锚定，Sync 保有数据，既有 Markdown 引擎负责全部最终样式。CLI 仅决定何时引入它使用的服务，不能改命令解析。AppNodeBuilderV1 根据已有进程角色传递接线归属，LayerNode.compile 决定完整组合的身份，复用 Effect 自身 MemoMap，不能让 TUI 自建后台缓存或干预 daemon 生命周期。

## 10. Single Approved Primary-Path Design

1. LayerNode.compile 的 walk、缓存、替换、group 顺序与叶节点保持。C/flag 读取现有 OPENCODE_PROCESS_ROLE，仅 OC 的 AppNodeBuilderV1 根据 worker 角色选择 shared，其他一律使用 local。AppNodeBuilder.build 将 wiring 参数直接传递给 LayerNode.compile，两处默认 local；既有交互式工具、独立服务、Location 及其他图仍使用各自原接线。所有非叶节点只构造一个 implementation.pipe(Layer.provide(dependencies))，仅 shared 用 Layer.suspend 返回此组合以共享其 MemoMap 条目。没有命令解析、基准探测、新环境开关、异常改道或主动改变采样起点。维护线程虽继承环境，实际只建 Database.layerFromPath，不走此入口。同步校验依赖、循环和 unbound 照旧，构造与释放仍从属于该次 build 的 MemoMap、Scope；不按服务名称合并不同对象，不跨 fresh 图复用。
2. TUI 运行的 Global、TuiConfig（Npm/FSUtil）、插件 RuntimeFlags、Installation（httpClient/AppProcess）这四个闭合根用 LayerNode.compile，去掉对应 AppNodeBuilder import，原 makeRuntime/Effect.provide 不变。AppNodeBuilder 在这些根原本直接执行同一 compile；需要 Location 绑定的其他调用不变。ACP SDK 在原 handler 与 Server/ACP 一起用 Effect.promise 动态引入。debug file 与 v2 提取共有的当前目录 Location 提供逻辑到 debug/location.ts，运行命令时才动态引入 location-services，在同一个 Effect 内依次向原操作提供 LocationServiceMap.Service.get(ref) 和原 locationServiceMapLayer。保留 cwd、错误、scope、span、输出、instance 和同步 builder。不得从 argv 手工推断命令、异步化通用构图或更改 daemon 选举。
   providers.ts 的 Plugin 由运行登录命令且需要插件时才用 Effect.promise 导入，URL 分支仍提前返回；debug/skill.ts 的 Skill 在原 handler 取服务之前同样导入。mcp.ts 仅保留 MCP 类型导入，提取一个无缓存且声明时不执行的 loadMcp = Effect.promise(() => import("../../mcp")) 供 listState、authState、auth、logout、debug 的原有服务读取点使用，auth 与 logout 保留原服务调用和状态流程。四个 SDK 模块在 debug 已确认有效远端配置后、连接 try 前直接动态导入，继续使用同一 Client、StreamableHTTPClientTransport、UnauthorizedError 和 LATEST_PROTOCOL_VERSION；不改网络、鉴权、已有错误转换或写入。保持所有同步 yargs 定义、类型和别名，导入错误照常向外传播，不添加第二分派器。
3. 复用 Session 的 messageView。无记录表示从未测量，有正文的用户根取上下内距 2 加上已有 content().length 除以 ctx.width 向上取整，用于减少预取边界上的首次收缩；助手未测根取 8 与可见宽度下 text Part 字符总长度除以 ctx.width 向上取整的较大者。只读已有长度，使用 sessionMessageContentWidth 计算的正列宽，不解析/拆行，不宣称预测等于实测；实际挂载与冻结始终以 Yoga 为准。已释放记录保留实测高度，挂载或导航 pin 用 auto；不预写整页记录。User 内层卡片用一处 Show，移除其内部重复 mounted，保留 goal、文件、排队、时间、hover 和 compaction。Assistant 保留原带 ID 的 box 与内容变化监听，在单个 Show 内创建正文组件，移入 parts 投影、样式、快捷键、错误、页脚、耗时与费用计算，保留原 For 的键和交互状态。InlineTool 的 errorExpanded 用原 useInteraction 按 error:part.id 记录，复用 Session 清理。使用量资源仍由同一 requestUsage 按 mounted 或 pin 管理。没有记录的变化自然在首次挂载消费，释放过的壳才参与脏重测。
4. 用同一挂载操作完成 estimateBytes、residentBytesTotal、lastRenderedAt 和 view 的未挂载到挂载转换，杜绝重复计入。scrollbox 的 onLifecyclePass 在 Yoga 前按视口同步批量挂载。用当前 Yoga 几何定位即将绘制的范围，删除对未访问正文最少行数的猜测。和 ScrollBox.preserveVisibleContent 保持同一个阅读锚点语义：从直接子根定位首个可见根，记录它对视口的偏移、旧 scrollTop 与旧最大滚动量。先按下段处理拖选。每次读取本帧几何之前，消费 renderer.getLifecyclePasses() 中当前 scroll.content 后代里 textNode.isDirty 的 TextRenderable 自身的 onLifecyclePass。只在脏文本上沿 parent 确认归属，不刷新窗口外的其他 UI，不接管插件回调或改变注册顺序。文本子节点在 Solid 更新时可能只标记 textNode，必须先把待写内容提交给其原有文本缓冲再读 Yoga；gatherWithInheritedStyle 在消费后 markClean，原生正常生命周期不会对同一干净文本重复生成 chunks。若 renderer.root.getLayoutNode().isDirty() 为真（包括仅视口改变），用 renderer.root.calculateLayout() 刷新既有 Yoga 布局，不提前调用 updateFromLayout 或改写滚动位置。用本次 viewport、content 的 computedHeight 得出新最大值。原来已到底、或增长且距底不超过既有容差时，从新底部准备；否则按锚点 computedTop 减旧偏移预测新顶部，并限制到当前能滚动的范围。无旧锚点的首次贴底同样用新底。顶部被限制到新最大值时必须从末根向上准备到新顶部，即使用户收起前处于离底阅读。其余情形从旧锚点向下准备到新底边。按有序根的 computedTop/Height 判定，在相交区中只在 child.id 有值时收集还没有挂载的 ID；无 ID 的标记仍参与几何和锚定，不进入挂载表，批量挂载后用同一布局步骤复核可能新露出的正文。没有缺失 ID 立即结束。每次继续至少把当前固定直接子节点集合中的一个 ID 变为挂载，此阶段不释放，循环受消息根数限制，不等待或跨帧轮询。已正常挂载、几何未脏的普通帧无需额外 Yoga 计算。保持原生异步高亮时序；最终补偿仍仅由 ScrollBox 执行。按锚点、窗口范围和挂载责任划分局部函数，满足 Guard。

   拖选时用现有 selection.isDragging 和随滚动移动的 anchor.y 把预挂区间扩到锚点，先在旧几何中只挂载 child.id 有值且与锚点到视口区间相交的根，再按当前 Yoga 几何补足新视口，布局时仅在拖选或既有重测期间关闭 viewportCulling，让后代有正确的选择坐标。只在值变化时设置，避免 setter 自行连续预约。Session 在 onMount 订阅 renderer 的 frame 事件，onCleanup 对称解绑，取代 ScrollBox 的 renderAfter 驻留回调及两处 queueMicrotask；每个原生提交后在同一回调先确认当前 scroll 存在且未销毁，直接发布贴底状态并消费最新几何。被背压跳过的帧不作冻结观察，沿用原生调度。预取上下各一屏，拖动期间保持锚点到视口的根，松开后按已有 selection.selectedRenderables 及跨越区间保护，清除后正常退休。导航 pin 在进入预取窗口后解除。选区和可见计划共享区间计算；不接管剪贴板或重写选择文本。防止已卸载的滚动框继续写入。
5. 原来 30 秒驻留改为 1 秒宽限（RESIDENCY_MAX_AGE_MS = 1_000）。以当前帧时间减去上次窗口内观察时间，正常预算下不超过 1 秒复用；容量超限依然优先驱逐。同步更新原注释。时间由渲染推进，不引入计时器。普通释放只遍历已挂载时间表，略过窗口、pin 和选区，超容量按最早访问先释放；超龄或超容量均等高度连续稳定且无在途高亮再冻结，未稳定安排下一帧。释放时删时间戳、减容量，重新挂载重新计入。预挂后离开视口也必须可释放。重测仍仅针对已测冻结记录，每批约一屏、保持既有稳定判定；重测中滚入优先挂载并从待测跳过，批内仍可见不释放。保留正文/工具进度增量、stale 清理、会话重置和交互 owner。避免反复排序或重读整页 store。将选择区间、批次开始与稳定提交、普通释放与冻结按其职责分开；每个触及的新增函数遵守变基后的复杂度门禁。
6. next/previous 调用时用当前消息 ID 的局部 Set 代替每根逐项 find；保留过滤忽略/合成/非文本，与原坐标阈值、排序、pin 及无目标时翻页。反向用 findLast 避免复制翻转，不创建常驻索引。



## 11. Secondary and Replacement Path Inventory

|路径|分类|成功与占比|处置|
|---|---|---|---|
|原生 CLI 与现有命令 handler、同图组合共享、Session 单根按需正文|primary-contract|100% 新决策|主路|
|普通图沿用原有接线，worker 共享组合|supported-domain / pass-through|同一编译器，0 条失败后替换路径|由已有角色和生命周期决定|
|既有 Sync、传输、账本、原始高亮、条件显示、校验和失败|pass-through|0% 新决策|保留|
|原有 mini、attach、daemon stop、超预算纯文本|existing compatibility|0% 新决策|保留原合同|
|测试渲染器、隔离 instrumentation|diagnostic|不产生产品成功|不交付|
|重试换实现、第二解析器、按参数猜测并跳过注册|forbidden fallback|0%|拒绝|

## 12. Workaround Deletion and Replacement

- 相对固定基线，OC/bin/opencode、OC/test/cli/tui/thread.test.ts、T/src/util/signal.ts 不留修改。撤出仅源码 launcher 生效的默认堆限制及 execve/spawn、遮蔽全局的 microtask 包装器、依赖它们的测试。OpenTUI patch 和安装运行时测试文件恢复至原始基线，清除额外高亮选项和对应新增用例；既有用例逐项保留，安装产物使用原始补丁。
- 仅保留既有 Markdown 的初始样式、流式及完成态原生高亮，不加入新 token 分类、额外样式或模式交接路径。
- 撤出全量初始化 microtask、未访问即挂载假设、冗余补账与重复 mounted 门。原生布局前后职责互补，无失败切换路径。

## 13. Forward Traceability

|需求|路径与文件|验证|
|---|---|---|
|INV-01/02/04/06|T Session、既有 Sync/usage/Markdown 与测试夹具|首屏轻量、直接跳转第一帧、逐页 300、跨屏复制、标记转交 ID、拖选、仅增高的首次提交、更新与缩放、主题、预算、完整应用压力组、真实 30 次上翻与 0/1/3 行跟随|
|INV-03/05|C LayerNode、AppNodeBuilder、Flag，OC AppNodeBuilderV1、闭合根与 CLI handler、T 驻留和导航|生命周期、原生五轮、完整 CPU、命令分发与扫描|
|INV-07|OC 命令、四个闭合根、原生 ELF|原 CLI、help、debug、ACP、providers 与 MCP 命令执行、原生 smoke|
|INV-08 快速复用|T Session :248、760–858 与既有假时钟夹具|同一间隔实际键入、节点身份、过期驱逐与容量回归|
|INV-09 精准精简、工作区交付|§12/15 全部差异|门禁、逐文件平均长度、独立审计、工作区与被测树比对|

## 14. Reverse Traceability

|生产概念|归属|原逻辑不足|
|---|---|---|
|后台组合共享和角色归属|INV-03/05/07|编译缓存未覆盖运行时接线；通用共享改变独立服务的资源合同。现有 V1 入口识别部署，复用 Layer.suspend|
|用户与助手首测前的宽度估算|INV-01/04|8 行会让短用户正文错过下一条的预取、长回答进入预取时滚动范围剧变；复用已有列宽，保留滚动容器真实锚定|
|闭合图直接 compile 和 handler 内导入|INV-03/07|已闭合图无需导入 Location 图；两处调试命令重复提供同一 Location，ACP 仅在执行时用 SDK|
|未测根、单正文 owner、按需费用|INV-01/02/03/06|先建树再裁剪仍可能建树失败，屏外派生仍在运行|
|布局前预挂、共享计账、短宽限|INV-04/06|content 未脏时根仍可能改变视口，帧后才挂载会出现空帧；无 ID 标记仍有几何但不能进驻留表，长宽限保留无用内容，多入口必须共用计账|
|1 秒复用期|INV-03/04/06/08|40ms 导致短时间内重复建树；直接复用原时间表与预算，无第二层缓存|
|局部 ID 集合|INV-03/04|原导航嵌套扫描实测影响按键分发|
|原生 frame 同步|INV-02/03/04|原 renderAfter 要额外排队才能安全改树，提交事件可直接观察已提交帧|
|延迟插件/技能和 MCP 服务、SDK 求值|INV-03/07|帮助和 TUI 也会注册这三条静态入口，Plugin 与 Skill 两处同时到达重型插件模块，MCP 服务及其 SDK 也有两条边。现有 Effect.promise 足以在执行时获取模块；共享 loadMcp 仅消除五处重复声明|

## 15. File-Level Change Plan

|相对固定基线的文件|责任|预计增删|
|---|---|---|
|C/src/effect/layer-node.ts、C/test/effect/layer-node/layer-node.test.ts|组合共享、生命周期|生产约 6 行，测试约 25 行|
|C/src/{effect/app-node-builder,flag/flag}.ts、OC/src/effect/app-node-builder-v1.ts|传递已有进程角色的作用域语义，只在后台 V1 组合共享|合计约 +12/-3|
|OC/src/{cli/tui/layer,config/tui,plugin/tui/runtime,installation/index}.ts|闭合根直接编译|各约 2 行替换|
|OC/src/cli/cmd/acp.ts|执行时引入 SDK|+3/-1|
|OC/src/cli/cmd/debug/{file,v2}.ts、同目录新增 location.ts|两处复用同一运行期 Location 提供逻辑|+29/-23|
|T/src/routes/session/index.tsx|§10 渲染、有效 ID 收集、根布局与选区、行内错误、计账与导航，保留原行为|约 +380/-380，含 JSX 移动和两类占位估算|
|T/test/cli/cmd/tui/session-message-render.test.tsx|§16 真实 Session 断言、跨屏拖选及行内错误、原有用例前置条件|+224/-68|
|T/test/routes/session/{session-viewport-follow,shell-output-spacing}.test.ts|移除源码提取及旧回调绑定，原生几何与 Session 流式集成分开验证|约 -22|
|T/test/cli/tui/inline-tool-wrap-snapshot.test.tsx|孤立卡片夹具显式提供已挂载状态，保留所有可见断言|+5/-1|
|OC/src/cli/cmd/{providers,mcp,debug/skill}.ts|按执行路径延迟插件、技能和 MCP 导入，不动命令注册及状态|+18/-7|
|docs/plans/tui-ten-x-memory-efficiency.md|本计划、修订及证据|新增，含历史审计|

行长约束只处理本任务所改行。C/src/flag/flag.ts 在属性值前分行；
OC 的 acp、providers、debug/skill 把动态导入回调排到下一行；
debug/file 分开外层与服务调用，debug/location 与 debug/v2 逐行列出 pipe 的操作。
T 的 inline-tool-wrap-snapshot 用多行对象表示已挂载夹具并简化说明；
C/src/effect/layer-node.ts 精简 MemoMap 注释，使去缩进的核算也达标。
不改变执行顺序、参数、测试断言或加载时机。没有新增辅助函数或永久脚本。

## 16. TDD Behavior Slices

1. C 通过公开 compile 的 shared 接线和 Effect.provide 运行共享非叶节点，其依赖是带真实资源身份、Scope finalizer 的 Layer.fromBuild。基线同一图会出现两个活资源；断言一次作用域只有一份，结束后清空，独立运行产生新身份。补最小组合变更，再跑替换、不同分支、Location 和执行回归。
2. OC 以原生构建依赖图和启动开销为可红信号，基线不运行命令就已加载 SDK、Location、MCP、插件与技能实现。收窄导入，核实所有命令仍可用，不新增源文件文本测试。
3. T 真实 Session 观察未访问首条尚无正文但仍有占位，跳转后可读。基线首屏即有全部正文。保留既有高度、覆盖选区、挂载内增长、冻结更新、重测与交互断言，先实际访问目标再测释放。跨屏拖选用真实 selection 事件核对中间正文；行内错误展开后离开超过基线 30 秒再返回，应仍显示详情。两者均已证实原基线失败。明确先后边界，容量用例在不推进时钟时先确认目标已挂载，再离屏跨过预算。缩放的已释放/未释放场景以同一可控时钟明确区分，避免嵌套假时钟和靠执行耗时驱逐。先访问前序消息再触发前方增长。原有夹具语义更新，不以只有中间实现才失败的新断言充当基线回归。
4. 导航使用隔离 300 条真实命令实验，基线逐项 find 延迟可观测；直接跳转首帧是阶段性问题，仅用外部逐帧对照。重新构建实际代码后重放原生和渲染反馈环。

5. CLI 在真实命令装配中用 §8 的 imports34.ts 对比实现模块求值，帮助、别名及原生执行用 §18 的命令验证。既有 opentui-streaming-runtime、混排、主题、表格、公式与交互测试保持基线原样，不添加仅针对中间高亮或时序分支的断言。

6. 既有跟随测试以真实 Session 事件替换回调取源码：保留原生非零位置、边框、同一文本、旧尾及新尾、实际增高、手动一行位移和三行离底断言。原信号用例迁至 Session 消息测试，使用 Promise.withResolvers 暂缓 /session/:id/diff，通过公开页面就绪及旧尾画面确认历史已展示。手动滚动后先提交稳定帧，确认裁剪及位置。以 ctx.sync.session.sync(sid) 加入同一在途请求，jest.useFakeTimers 后释放 diff、等待该次同步，推进 50ms，验证距离 0/1 行回到底部、3 行仍保持原位置，finally 恢复真实时钟。重新滚到既定距离并确认，再发送真实 message.part.delta，检查增量前后位置和尾部画面；shell-output-spacing 仅撤过期 renderAfter 一行。保留 auto-review-render 的真实键盘、离底与切会话回归。整屏预取迟到与第 27 次翻页属于中间回归，用原 Guard 的实际帧而不新增源代码断言。

7. §8 两项只在中间实现引入，使用临时行为探针，不新增永久断言。真实事件把空文本更新为正文，普通与拖选中都应显示前文、正文和压缩标记，原标记让出 ID。只把终端从 80×24 拉高到 80×100，贴底和离底均比较第一个视口增高的 frame 与稳定帧可读条目。沿用同一组跳转、折叠、宽度与贴底回归。

8. 实际 PTY 往返和 age36 临时探针对 40ms 产生红信号；
   同一原生节点在固定基线可复用，故这项中间退化只保留外部验证。
   正式 T/test/cli/cmd/tui/session-message-render.test.tsx:281 的 AGE 从 51 变为 1_001，
   让既有“超龄”前提只超过一秒边界 1ms，原有几何、容量、选区、释放和更新断言不变。
   临时收缩探针同样推进 1_001ms，而专测原基线 30 秒的错误恢复仍推进 31 秒。
   真实时钟往返同时检查返回前正文仍在，避免只验证了到期能释放。

## 17. Comments

只在非叶组合为什么需进入 MemoMap、布局前只挂载与布局后冻结、未访问与冻结记录的差异等不直观处写简短中文。去掉本次改动附近已失效的行为说明。

## 18. Verification

|工作目录|命令与证据|
|---|---|
|C|bun test ./test/effect/layer-node ./test/location-layer.test.ts ./test/session-execution-local.test.ts --timeout 60000；bun typecheck|
|T|bun test ./test/routes/session/session-viewport-follow.test.ts ./test/routes/session/shell-output-spacing.test.ts ./test/cli/cmd/tui/session-message-render.test.tsx ./test/cli/tui/inline-tool-wrap-snapshot.test.tsx ./test/routes/session/auto-review-render.test.tsx ./test/request-usage.test.ts --timeout 60000；bun typecheck|
|OC|bun test ./test/cli/tui/thread.test.ts ./test/cli/cmd/tui/opentui-streaming-runtime.test.ts ./test/cli/help/help-snapshots.test.ts ./test/cli/smokes/read-only.test.ts ./test/cli/mcp-add.test.ts --timeout 60000；bun typecheck；原有 debug/ACP 用例随全量执行|
|根或隔离副本|bun --cwd packages/opencode --no-env-file --preload <仓库绝对路径>/.temp/testing/r23-cost/imports34.ts src/index.ts debug startup，基线、候选观察求值。bash .temp/testing/r23-cost/commands36.sh base <唯一标签> debug 与同命令 final35，比较 debug.json；用隔离空配置实际运行 debug skill、mcp list/auth list、无配置的 debug 和空状态 logout、未知离线 provider 普通失败路径及仅合成环回服务的 mcp debug initialize；不接触现有凭据或真实外服。|
|T|MODE=baseline NAV=1 bun test --config=/dev/null --preload ../../.temp/testing/r23-cost/frame.ts --preload @opentui/solid/preload ./test/cli/cmd/tui/session-message-render.test.tsx --timeout 45000 -t 'navigate full history'；改成 MODE=staged 读实际源码。SLICE=1 MODE=staged 还要对照贴底与离底 3 行两种长工具左键收起和右键原位切换至短输出、贴底追加和短消息完整首帧及选区；在首次有根的帧核对已有文字，与基线相同异步高亮阶段比对可见行，最终画面也应一致。去掉 NAV=1，改 -t 'first painted' 看四个跳转实际画面。|
|T|SLICE=1 MODE=staged bun test --config=/dev/null --preload ../../.temp/testing/r23-cost/frame36.ts --preload @opentui/solid/preload ./test/cli/cmd/tui/session-message-render.test.tsx --timeout 30000 -t '.'；同命令 -t 'age36:' 和 -t 'edges35:' 分开核实，MODE=baseline 读父级的基线 Session。MODE=pre36 只用于隔离原型，staged 直接读磁盘。|
|根目录|bash .temp/testing/tui-qa-6f6b2c9/age-build.sh final35；Bun 1.4.4，固定离线模型、同版本，执行 bun run --cwd <独立副本>/packages/opencode ./script/build.ts --single --skip-install --skip-embed-web-ui。用 Git 归档 85e36a6f6 和 §15 的 16 个生产文件实际覆盖，核对来源、依赖、版本和 voice smoke。base 已用同一流程从 37eadd0fb 构建。|
|根目录|sha256sum -c .temp/testing/tui-qa-6f6b2c9/bin-final35/production.sha256，核对原生文件、已安装 OpenTUI 的 index.js、index-b5dpwnes.js 及基线补丁正反向、lock 哈希。复用已经安装的依赖。用 PALETTE=opencode 或 nord、MODE=dark 或 light 运行 bash .temp/testing/r23-cost/span.sh real<唯一标签>，以 cmp 比对 span-base29 四组 capture.json。|
|根目录|bash .temp/testing/tui-qa-6f6b2c9/age-memory.sh base <唯一标签> debug 与 final35 比对两份 debug.json；核对 debug file read only-here.txt、debug file list .、debug v2 及退出码。|
|根目录|bash .temp/testing/tui-qa-6f6b2c9/age-memory.sh base <唯一标签> standard 与 final35 同样运行，交替顺序五对。另以 final35 做 large。核对 bin-{base,final35}/opencode 的 SHA-256 与每轮 result.json 的 arm、binary_sha256 和实际进程身份。|
|根目录|bash .temp/testing/r23-cost/ux36.sh baseline <唯一标签> 与 FINAL_ARM=final35 bash .temp/testing/r23-cost/ux36.sh final <唯一标签> 各五次串行，后者读取工作区代码与 bin-final35 对应的原始依赖。只用于 UI 时延。|
|根目录|bash .temp/testing/tui-qa-6f6b2c9/age-run.sh final35 <唯一标签> latency 与 base 轮换，分别三轮，间隔及样本数见 §8。另用 final35 运行 isolate、scan、cards、marker、live、dialogs、tools、heavy，保留无头画面与检查结果。|
|script/guard|bun typecheck 与 bun run test；根目录 bun script/guard/gate.ts stop --files "<§15 全部实际路径合并成一个英文逗号分隔字符串>"，核对输入集合与报告文件数。根目录 bun run lint、bun script/guard/check.ts . --staged、bun script/guard/gate.ts contracts、bun script/guard/bench/opencode.ts --base 37eadd0fb --rounds 5（同盘、默认负载、全场景，含新版真实帧指标和自动复测；任何退化仍阻断）。按新版检查器区分工具错误、测试失败和待推送 preflight，记录结果；按选测结果继续执行本地全量，禁止跳过 hook 或推送。|
|C、T、OC 和 gate 选中的其他包|各自目录 bun test --timeout 60000，临时目录相互隔离。失败逐一重现，和固定基线、当前无关修改区分。|

主仓库保持未暂存；/tmp/opencode-oc-bsunas/r35-verified 为本地隔离共享克隆，
父级 85e36a6f6。使用独立克隆的 --git-dir 和主仓库 --work-tree，
只把 §15 的 22 个实际路径读入独立索引，物化到独立克隆，逐文件按 Git blob 和路径表核对。
其余文件保持该父级状态。lint、--staged、stop 和全包均在该快照运行。
普通权限，umask 022，只读复用依赖。用私有环境隔离宿主额外登录脚本及固定回调端口；
联网依赖用例保留网络，允许按文件拆分后核对全覆盖，保持原时限。
Guard 继续用指定的 37eadd0fb；候选包含已重放的独立 Shell 提交，按 §3 单列归属。

逐文件执行 node <QA 绝对路径>/length.cjs 85e36a6f6 index <22 个路径>，
再把参照换为 290c677c5 复算本轮增量。长度为 Unicode 码点，含缩进，
不含行尾换行符，空行计零。用 git diff -U0 的实际加减行、参照树整文件、
同一参照树全部受跟踪同扩展名文本的总字符数除以总行数；缺项取零。
严格用 §1 公式比较未舍入值。含新文件与计划；审计登记后再核算。
不改 Guard 或加项目配置，不用空行补数量。

原生测量合同：每组全新私有 HOME/XDG/项目/DB/lock、loopback 与 PID 空间，原生 import 150 对用户和助手混合 Markdown，助手至少 2048 字节；启动原生程序 <project> --session <id>，tmux 100×30，真实独立后台，两 PID 可执行文件及项目一致。比对 API 300 条 ID、全文与项目，首屏末条、Home 回首条，PageDown 到尾，终端采集 HIST000..299 全覆盖及 TAIL299。负载 SHA-256 a877e29c4aad27f2e5c2db9e3713d57e68024bca1d408164a003989d96cb8913。每约 40ms 采 TUI、后台及所属子进程同一时刻 VmRSS 之和，统计首屏可见后 3s、全程翻阅、停留 3s 各组中位数再取五轮中位，另报峰值、就绪和两个 PID 累计 CPU，禁用人为回收。8 KiB 基线打不开，只作可读性压力验证。终端翻页计时含驱动等待，不能替代渲染时延。

真实 Session 渲染夹具禁用显式 GC。预热两个端点后冻结年龄时钟，每次暖跳前断言目标仍有文本节点；每次冷跳前推进 31 秒并等待该目标正文释放。最后助手从输入起没有 finish 和 time.completed，增量到可见计时从 emit 前开始，不预先 sleep、不手动补滚。另查普通/推进老化时钟两遍各 300、60 次滚动、冷暖跳转及 24 次增量；从相同基线串行比五轮 p95 中位，滚动/扫描以不升为目标，冷热跳转不超 1.25 倍且低于 50ms。对微小帧差异同时核对新版 Guard 的真实采样与预算，出现退化需查因，不能以省内存换取响应退化。同时报告 Guard 的滚动和流式最大帧；若整屏测试仍较慢，用同样的测量时段分解直接滚动请求到提交和其后处理。所有核心功能、审计与完整门禁结果须记录后才可交付。

新增真实跳转测量与上述冷暖渲染夹具分开报告。
300 条会话，104×32，独立 HOME、XDG、项目、数据库和锁。
原生程序输出经 PTY 接入无头 Ghostty；计时阶段关闭截图，
不冻结时间或提前驱逐。每组 84 次 Home，普通和追加 64 段的 End 各 42 次。
按目标合并三轮，取 PTY 返回目标字符串的中位数及最近秩 p95。
均须确认收到目标并在终端缓冲读到，四次短往返的节点复用探针通过。
原先约 40ms 的额外重建开销应消除：各目标中位数相对基线增加不足一帧（16ms），
p95 低于 50ms；逐组报告实测差异，不把固定采样开销算成程序改善。

## 19. Diff Budget

新增计划和共享 debug Location 模块，修改 20 个已有文件，删除 0。
相对重放后 HEAD 生产 +456/-423，测试 +256/-94。生成物 0。
相对撤回时的工作内容，11 个源码和测试文件共 +37/-15，包含换行、注释和假时钟输入。
唯一运行行为变动是正文驻留期；不改 JSX 样式。

## 20. Real Risks and Open Decisions

主要风险是标记让出 ID 后预挂载异常、视口增高首帧挂载不及时、重测期间提前冻结、复用超出作用域、把启动成本转给翻页。分别用标记更新和拖选、增高首帧、每帧缩放、独立作用域和分阶段 CPU 覆盖。终端初始滚动范围随未访问内容实测调整，视口锚点应保持。共享机器延迟有调度噪声，公开每轮结果。用户已选择约四成并精简，暂无待决产品选择。

真实驻留期可能增加单向翻页的瞬时开销，必须重新验证整个进程集合，不把单轮当结论。

### Follow-up

|项|证据和基线|来源|
|---|---|---|
|8 KiB 原生资源失败的更底层原因|独立空 buffer 可创建 17,000，不能断言固定上限；本任务移除首屏大量分配，验证完整阅读|复审|
|跨平台 RSS|本机只有 Linux 原生产物数据；保留原启动器与平台路径|复审|
|主机和原有工作树|已有 core shell 登录脚本、opencode GitHub 工具缺文件与权限预期失败记录，需在本轮重新核实|历史门禁|
|重型跨屏拖选|拖选路线保留所经正文以保证复制完整；更重负载下的瞬时峰值尚未量化|R33 实施复审|
|切会话后很早按 Home|三版都有切换空窗与按键未落到首条，未证实是本轮新问题；QA/checked-switch-*|原生截图|
|外部较短文字没有完成时间|三版均保留较长文本，重新打开后取新值，带结束时间的更新正常；QA/test-shorter-*|原生截图|

### Rejected Speculation

不重做命令分派，不改模型目录、通用 AppNodeBuilder 的同步语义、分配器、流式高亮、原生插件或跨请求缓存。跳过命令、假模型、--smol、更多限堆、Portal、固定槽、取消预取没有同时证明兼容与合理收益。模拟环境里的单进程内存不作交付证据。

## 21. Audit Contract

每次均从 §1 原文和固定基线独立全范围审计，核实主路、行为与所有差异。
本轮按用户最新确认追加一次独立方案复审，使用剩余实施审计额度。
仅精确版本 No blocking findings 和 APPROVE 可以放行。仅行政批准、证据与审计登记可在批准后补充。
交付时确认主仓库索引为空、HEAD 为 85e36a6f6、22 个路径与获审文件相同，
保留全部其他改动。本轮不提交、不推送。

## 22. Revision Delta and Plan Audit Record

R23：依据用户复审要求，将两次旧提交软回退至暂存区。独立实现复审 `ses_d98ed8d3dffeR3G2pN6nItJl6A`：`BLOCK`。B-01 原生发布不经过 Node launcher；B-02 测量缺独立 daemon，旧渲染程序采样前还主动回收；B-03 未访问位置跳转首帧空白；B-04 当前 revision 与旧批准不一致。清空批准。非阻塞项：完成段落原位更新仍高亮、容量测试未先验证目标已挂载、用户卡片重复判断。此前记录中的 launcher、预算、PID 和局部数字只用于历史归因。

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

| Round | Revision | Full scope | Result | Reference |
| --- | --- | --- | --- | --- |
| 1 | R1 | yes | BLOCK | `ses_db43b7d53ffen3Pzkn5mOlTPk8` |
| 2 | R2–R4 | 未提交 | 未批准 | — |
| 3 | R5 | yes | BLOCK B-01–B-03 + NB-01 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 4 | R6 | yes | BLOCK B-01–B-04 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 5 | R7 | yes | BLOCK B-01/B-02 + NB-01 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 6 | R8 | yes | BLOCK B-01 escape；轮次用尽，用户授权追加 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 7 | R9 | yes | BLOCK B-01 raw 语义；用户已授权追加 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 8 | R10 | yes | BLOCK B-01 destination 规范化 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 9 | R11 | yes | BLOCK B-01 证据可复核性 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 10 | R12 | yes | APPROVE；NB-01 §18 标签已改为 R12 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 11 | R13 | yes | BLOCK B-01–B-03 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 12 | R14 | yes | BLOCK B-01/B-02；NB-01/NB-02 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 13 | R15 | yes | BLOCK B-01；NB-01/NB-02 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 14 | R16 | yes | APPROVE；NB-01 调度注释修正 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 15 | R17 | yes | BLOCK B-01/B-02；NB-01/NB-02 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 16 | R18 | yes | BLOCK B-01；R17 两项 blocker 已闭合 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 17 | R19 | yes | BLOCK B-01；R17/R18 blocker 已闭合 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |
| 18 | R20 | yes | APPROVE；NB-01 预批准原型不得替代实施后真实路径复测；NB-02 中位数余量有限 | `ses_db0e41e7fffeTsBdPIezGobJ7G` |

R1 B-01–B-06 在 R6 的处置：B-01 总内存口径和 B-02 全操作口径已由用户改为“先落地局部精简”，R6 不再声称四倍；B-03 纯节点记账路线未采用；B-04 统一物理根路线未采用；B-05 Portal/LRU/idle 主路径未采用；B-06 TDD 切片 1–2 在未打补丁基线为 RED，切片 3–6 明确为保留回归。


历史结果仅存档：渲染程序 49.071%/36.935%/48.054% 忽略独立后台且采样前主动 GC，旧版本的整应用减半结论撤回。

R23 全范围审计，任务 ses_d945dcabaffeK2m2yTuTD64yJe，首轮：**BLOCK — Canonical plan R23。**

保留当前精简方向。优先解决跨屏复制、可见空壳帧和行内错误展开状态，再修正延迟实验、debug 执行验证与 Gate 参数。

本轮为计划审计，依据源码、测试、只读 Git 检查及已有实验原始记录完成。未执行新的测试、构建或门禁。

R23 不得进入实施或提交。修订后须清空批准并进行完整复审。

- B-01 跨越未挂载消息拖选时，剪贴板会漏掉中间正文
- B-02 布局前预挂仍会留下可见空壳帧
- B-03 缩短驻留时间会重置用户已展开的行内工具错误
- B-04 冷暖跳转和流式延迟实验没有测到声明的行为
- B-05 新增的 debug Location 路径缺少执行级验证
- B-06 Gate 文件参数写法会遗漏计划中的其他文件

- **NB-01 — 实验归因应区分原型和最终候选。** `.temp/testing/r23-cost/hook.ts:85-90` 的 debug 延迟加载原型与 §10 最终设计不同。当前原生数据可用于判断方案可行性，最终收益仍以实际源码重新构建的结果为准。
- **NB-02 — 现有测试的驻留前提需要按计划修正。** `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1066-1075` 当前直接观察首条消息已释放，无法区分预算驱逐和从未挂载。§16 已明确要求先访问并验证挂载，因此本项留待实现审计确认。
- **NB-03 — 暖跳与滚动已有退化信号。** §8 记录暖跳 `9.62→11.68ms`、滚动 `7.51→7.78ms`。按 B-04 修正测量后，应依据 §18 的既定标准判断实际影响。

后续事项：跨平台 RSS、8 KiB 原生上限定位、无关修改隔离见 §20。

R24 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，第 2 轮：

### B-02 已测量的长消息突然收缩时，首帧仍会露出空壳

- **NB-01 — 提交计数基线表述仍有冲突。** 第 68 行已经正确区分原始性能基线 `ee6d2adab` 和任务提交基线 `37eadd0fb`；第 165 行仍写“从固定基线到 HEAD 计数为 1”。远端 Guard 提交已经占据一次提交，最终应按第 68 行的任务范围计数。
- **NB-02 — 交互探针与正式产物的证据仍须分开。** R24 的 debug 原型使用 `Layer.unwrap`，与最终共享 Location 提供函数存在实现差异。计划已要求在实际产物上重跑，保留这一要求。
- **NB-03 — 流式延迟需要完成正式配对复测。** 修正后的单轮流式 p95 为 `19.66→21.89ms`，增加约 11.3%。当前脚本已修正采样起点，正式五轮结果及新版 Guard 真实帧预算才能确定是否存在稳定退化。

**BLOCK — Canonical plan R24。**

六项原阻塞中，五项已解决，剩余 **B-02：已测量长消息收缩后出现可见空壳帧**。

当前收益支持保留精简方案。修订这条可达的首帧回归后，再进行完整复审。当前版本仍不允许实施或提交。

本轮依据源码、测试、更新后的 Guard、只读 Git 检查和已有实验原始记录完成，未运行新的构建、测试或门禁。

R25 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，第 3 轮：

### B-02 离底阅读时收起长工具，仍会出现一帧空白历史

- **NB-01 — 翻阅 CPU 尚未达到计划验收条件。** 最新配对实验为 `31.64→32.02s`，增加约 1.2%；累计 CPU 降低约 6.7%。计划已经明确要求五轮正式配对，当前单轮结果保留为待验证项。
- **NB-02 — 折叠探针的断言弱于记录的观察结果。** `.temp/testing/r23-cost/slice.txt:65-74` 只打印前文是否释放，最终仅断言 `user 23`。计划记录的 `user 22/23` 恢复情况应在正式验证中逐项核对，尤其应先确认前文确实释放。
- 上轮提交计数基线冲突已修正。第 68、167、242 行现在统一使用 `37eadd0fb` 计算任务提交数量。

**BLOCK — Canonical plan R25。**

R25 已解决上一轮验证的贴底折叠问题，但离底阅读时的收缩仍会使历史正文晚一帧显示。保留 B-02，修订后进行完整复审。

本轮完成只读源码、测试、Git 状态和已有实验记录核查。未运行新的构建、测试或门禁。当前版本仍不允许实施或提交。

R26 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，第 4 轮：

### B-02 行内文本在预挂计算之后收缩，仍会露出空壳

- **NB-01 — 上轮贴底与离底折叠问题已按原路径解决。** R26 使用新最大滚动量限制预测位置，修正了原先按旧方向遍历的问题。`.temp/testing/r23-cost/slice.txt:58-80` 已增加前文释放、离底距离及两条历史正文的断言。
- **NB-02 — 预挂循环具有明确终止条件。** 每轮至少将一个未挂载 ID 变为挂载，且循环期间不释放，直接子根集合有限。当前设计不需要额外重试次数或超时保护。
- **NB-03 — 性能仍需正式验收。** 最新单轮配对中，内存和 CPU 均达到预期方向。停留阶段内存降幅距离计划下限约一个百分点，保留五轮正式验收要求。

**BLOCK — Canonical plan R26。**

前两轮明确提出的长工具贴底、离底折叠问题均已解决。本轮保留 B-02 的依据是另一条有实际生产者的原位文本收缩路径，其问题发生在布局计算时序。

本轮完成只读源码、测试、Git 状态和已有实验记录核查，未执行新的构建、测试或门禁。当前版本仍不允许实施或提交。

R27 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，第 5 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

- **NB-01 — 停留阶段的内存波动仍需如实披露。** 五轮原型实验中，有两轮停留内存分别为 590.53 MiB 和 606.24 MiB。五轮中位数满足验收条件，正式报告应同时保留各轮结果和峰值。
- **NB-02 — 原型与正式实现的验证边界继续保留。** 当前精简原型通过临时构建变换验证设计，最终共享 Location 模块、实际源码及安装补丁仍须按 §18 独立构建和验收。

## Follow-up

- 完整重型会话跨屏拖选时的瞬时资源消耗。
- Linux 以外平台的整应用内存表现。
- 8 KiB 重型消息触发原生 TextBuffer 分配失败的底层原因。
- 当前工作树中与任务无关的配置和 GitHub 工具变更继续独立处理。

以上事项维持此前分类，不扩大本次生产修改范围。

**APPROVE — 仅批准 canonical plan R27。**

计划阶段的阻塞项已全部解决。允许记录本轮批准并进入 R27 实施阶段。

本轮独立复核了源码、测试、Git 状态、实验脚本及原始测量数据，未重新执行构建或门禁。正式实现仍须完成红绿测试、五轮实际源码验收、新版 Gate/Guard 和独立实现审计，全部通过后只创建一次任务提交。

R27 在实施时发现变基后的 Guard 硬规则以及完整停留开销问题，先停止实施并清空原批准。已做的作用域、CLI、部分 Session 和测试改动保留在工作区，最终全量设计以本文为准。R28 第 6 轮全范围审计 ses_d945dcabaffeK2m2yTuTD64yJe：

### B-07 纯文字跳过高亮会改变 Nord 深色主题的正文颜色
### B-08 正式原生构建脚本仍要求候选补丁与基线完全相同

- **NB-01 — 原生 frame 事件替代微任务的方向成立。** `node_modules/@opentui/core/index-b5dpwnes.js:9988-10054` 在原生提交成功后发布 `frame`，背压跳过的帧另行调度。原型 `.temp/testing/r23-cost/session-committed.tsx:562-564,760-803` 有对称订阅与解绑。该变化能够将稳定高度观察绑定到实际画面。
- **NB-02 — 纯文字实验的覆盖范围应准确记录。** 当前字符与样式哈希对应固定主题和混排夹具，其证据范围应与 B-07 修正后的跨主题对照分开。
- **NB-03 — 现有工作树仍是部分实现。** 当前 Session 源码仍包含原 `queueMicrotask` 路径，实际 OpenTUI 补丁尚未加入 R28 新条件。计划已经记录暂停实施，本轮按计划审计处理，不将中间工作树认定为最终实现。

**BLOCK — Canonical plan R28。**

R27 的批准仅适用于原精确版本。R28 改变了驻留调度及 OpenTUI 高亮行为，需要独立批准。

本轮为当前计划复审序列的第六轮。依据 `.opencode/policy/first-principles-engineering.md:591-599`，以下阻塞项保留为用户待决事项：

1. **B-07：** 修正纯文字复用造成的主题颜色回归。
2. **B-08：** 修正正式候选构建脚本的补丁来源。

继续审计需要用户明确授权追加轮次。当前版本不得继续实施或提交。

本轮完成只读源码、Git 差异、实验脚本及五轮原始数据复核，未执行新的构建、测试或门禁。

R29 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 1 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

- **NB-01 — 正式性能数据仍须使用 R29 实际实现。** 已核实的五轮整应用数据来自 R28 精简原型。R29 增加了主题颜色等价条件，正式验收应使用最终安装补丁及原生构建产物重新测量。
- **NB-02 — 当前工作树仍处于部分实施状态。** Session 的提交帧调度、正式 OpenTUI 补丁及对应运行时测试仍需按批准版本完成，纳入后续独立实施审计。

## Follow-up

- 完整重型会话跨屏拖选时的瞬时资源占用。
- Linux 以外平台的整应用内存表现。
- 8 KiB 重型历史触发原生 TextBuffer 分配失败的底层原因。
- 当前工作树中与本任务无关的配置及 GitHub 工具变化。

以上事项维持此前分类，不扩大本次修改范围。

**APPROVE — 仅批准 canonical plan R29。**

R28 的 B-07、B-08 均已解决，本轮完整计划复审未发现新的阻塞项。可以记录 R29 的精确版本批准并继续实施。

本轮完成只读源码、Git 差异、既有实验原始数据和跨主题捕获文件比较。正式实现仍须完成红绿测试、最终原生产物五轮验收、新版 Gate/Guard 及独立实施审计，全部通过后只创建一次任务提交。

R29 在完整回归发现上述新事实后暂停正式实施，清空批准。R30 待全范围复审。

R30 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 2 轮：

## Blocking findings

### B-09 正式构建与验收指向不同版本的产物

- **Violated invariant:** INV-03、INV-07。整应用性能、命令行为和发布路径必须在同一份最终候选上验收。
- **Evidence class:** observed
- **Producer and execution path:** R30 使用 `R23_BUILD_MODE=final3` 构建，产物写入 `artifacts/final3/`。后续 debug、standard、large 仍指定 `final`，运行脚本直接读取 `artifacts/final/opencode`。该目录已有旧产物，因此命令可以成功执行，却未测量新的候选。
- **Source evidence:** `.temp/testing/r23-native/build-pair.sh:14-34,89-92`、`.temp/testing/r23-native/run.sh:6-8,25-27`、`.temp/testing/r23-native/native.py:95,227-231,250,266`。旧产物的 `.temp/testing/r23-native/artifacts/final/production.sha256:1-11` 缺少 R30 新增的三个作用域传递文件。另见 `.temp/testing/r23-cost/ux.sh:12-19`、`.temp/testing/r23-cost/ux.ts:42-44`，UI 验证的逻辑模式和物理归档名称分别控制。
- **Canonical-plan evidence:** `docs/plans/tui-ten-x-memory-efficiency.md:245-246,250-254`，§18 Verification。
- **Responsibility owner:** 正式构建与验收流程。
- **Concrete behavioral consequence:** 新的后台资源共享范围和助手占位高度可能未接受正式原生测量，旧版本的内存、CPU、完整阅读及 debug 结果却可能进入交付证据。
- **Pre-R1 baseline behavior on the same path:** 固定基线由 `baseline` 对应的归档和可执行文件直接运行；R29 的构建与验收也统一使用 `final`。R30 改变了构建输出标识，却保留了旧验收参数。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 统一正式候选的产物标识，原生验收明确使用 `final3`，UI 验收保留 `final` 逻辑模式并指定 `FINAL_ARM=final3`，核对各轮记录的二进制哈希。

### B-10 跟随测试迁移丢失了 Session 贴底信号的行为验证

- **Violated invariant:** INV-04。用户已滚离底部时，同一会话同步完成后的补滚必须尊重其阅读位置；原有贴底状态验证不得削弱。
- **Evidence class:** contracted
- **Producer and execution path:** Session 在提交帧发布 `viewportStuckToBottom`。Sync 先发布可见历史，随后等待 `/diff`；此间用户可以上滚。同步完成后，Session 安排一次延迟 50ms 的补滚，通过 `pinAllowed()` 读取该信号决定是否贴底。
- **Source evidence:** `packages/tui/src/context/sync.tsx:1688,1709-1717`、`packages/tui/src/routes/session/index.tsx:295-302,504-508,563-564,760-763,1004-1012,1037-1045`。原测试 `packages/tui/test/routes/session/session-viewport-follow.test.ts:48-83` 直接检查增长前后的信号。拟迁移测试 `.temp/testing/r23-cost/stream-session.tsx:809-842` 只检查位置、裁剪、增高和尾部画面。`packages/tui/src/util/session-pending.ts:21-28` 恒定返回 `true`，原生跟随由 `node_modules/@opentui/core/index.js:10591-10614` 独立完成。
- **Canonical-plan evidence:** `docs/plans/tui-ten-x-memory-efficiency.md:147,161,217,231`，§8、§10、§15、§16。
- **Responsibility owner:** TUI Session 的提交帧状态发布及同步完成后的补滚消费者。
- **Concrete behavioral consequence:** 即使新回调遗漏信号发布、持续保留初始 `true`，拟议的原生流式位置和裁剪断言仍可通过；实际用户在历史显示后上滚三行，延迟返回的同步仍可能把阅读位置拉回底部。现有 `auto-review-render.test.tsx:711-787` 覆盖流式增长和切换会话，未确定性覆盖这一同步完成路径。
- **Pre-R1 baseline behavior on the same path:** `ee6d2adab` 的 `packages/tui/src/routes/session/index.tsx:563-570,1023,1818` 从 `renderAfter` 发布状态，原测试第 65、75、80 行分别检查一行容差和离底状态。迁移可以移除源码提取，但必须保留其行为敏感性。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 在现有真实 Session 夹具中通过可控的同步完成时机验证 0、1、3 行距离对应的补滚结果，直接覆盖信号消费者，沿用原生增长测试。

## Non-blocking findings

### NB-01 当前 Git 基线记录已过时

`docs/plans/tui-ten-x-memory-efficiency.md:70,191` 记录的应用源码零差异结论只适用于此前变基完成时的状态。

当前 `HEAD` 为 `a6d807d43`，其父提交为 `37eadd0fb`。只读 Git 检查确认，新增提交处理 PowerShell 超长命令，涉及十个应用源码或测试文件，与本任务独立。

正式证据应区分固定性能基线、Guard 基线、当前实际父提交和本任务提交。验收“一次提交”应按任务归属统计，保留其他工作的独立提交。

## Follow-up

- **8 KiB 压力负载的底层资源限制：** 原始构建存在文本缓冲创建失败，现有证据支持减少首屏分配；更底层资源耗尽原因维持既有后续调查分类。
- **跨平台整应用内存：** 当前完整原生实验覆盖 Linux。Windows 和 macOS 的实际降幅维持后续验证分类。

## Release verdict
**BLOCK — 仅针对 canonical plan R30。**

本轮新增两个阻塞项：**正式验收产物错位、Session 贴底信号验证削弱**。R28 的 B-07、B-08 维持已解决状态。

修订上述两项后，需要对新版本执行下一轮全范围计划复审。当前保持 `Approved revision: none`、`Implementation allowed: no`。

本轮完成只读证据核验，未执行新的构建、测试或门禁。正式五轮验收、完整 Gate/Guard、各包回归及独立实施审计仍须在精确版本批准后完成。

R31 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 3 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 — 正式验收应保留最大帧耗时的对照结果

R30 原型的新版 Guard 十个场景均通过，但滚动和流式的最大帧耗时存在上升：

| 指标 | 基线 | 原型 |
|---|---:|---:|
| 滚动帧 p95 | 2.16 ms | 2.29 ms |
| 滚动帧最大值 | 2.89 ms | 13.46 ms |
| 流式帧 p95 | 2.59 ms | 2.08 ms |
| 流式帧最大值 | 4.65 ms | 15.81 ms |

证据：`.temp/testing/r23-native/guard-r30-proto.json:1036-1065,1091-1096,1112-1122`。

两项最大值的差异均未达到 `script/guard/bench/budgets.ts:33-36` 和 `script/guard/bench/harness.ts:365` 的退化判定条件。R31 §18 已要求正式重测并调查退化，现有验收范围足够。正式报告应同时呈现这些指标，避免仅展示表现较好的分位数。

## Follow-up

- **8 KiB 压力负载的底层资源限制：** 保留完整阅读压力验证，更底层的原生缓冲分配失败原因维持后续调查分类。
- **跨平台整应用内存：** 当前完整原生实验覆盖 Linux，Windows、macOS 的实际收益尚待独立测量。
- **已有工作树与环境问题：** 按 R31 §20 保留隔离和复核要求，不将其他工作的改动纳入本任务提交。

## Release verdict

**APPROVE — 仅批准 canonical plan R31。**

本轮为追加授权后的第 3 次计划全范围复审。R30 的 B-09、B-10 均已解决，原 NB-01 已完成基线归属修正。

可以记录 R31 的精确版本批准并继续实施。本次批准仅适用于计划，尚未批准实际实现差异。正式交付仍须完成红绿测试、`final3` 原生五轮验收、完整 Gate/Guard、相关包回归及独立实施审计，全部通过后只创建一次任务提交。

R31 已实施并完成五轮原生与 Guard；额外整屏反馈发现上述可定位的预取开销。暂停实施，清空批准，R32 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 4 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 — 整屏滚动实验的计时起点应准确标注

`docs/plans/tui-ten-x-memory-efficiency.md:152-153` 将整屏实验描述为“按键至首次提交”。

实际 `.temp/testing/r23-cost/traceUx.ts:10` 从调用 `scroll.scrollBy()` 前开始计时，以原生 `frame` 事件作为提交时点。该实验测量滚动请求到画面提交的耗时，未包含键盘输入和命令分发。生产 `session.page.up/down` 另有半屏滚动语义，见 `packages/tui/src/routes/session/index.tsx:1349-1365`。

正式报告应分别标注直接滚动、命令分发和原生帧耗时。现有验证已包含真实命令路径，无需增加生产逻辑或新的验收门槛。

另外，`.temp/testing/r23-cost/obs32.ts:10` 的详细几何日志仅覆盖前 15 帧，第 24 帧的具体归因应与前两次直接观测区分。这属于实验记录精度问题。

## Follow-up

- **8 KiB 压力负载：** 保留大负载完整阅读验证，更底层的原生文本缓冲资源限制维持既有后续调查分类。
- **跨平台整应用内存：** Linux 已有原生对照数据，其他平台的实际收益仍待独立测量。
- **环境及无关工作树变化：** 维持隔离验证，保留独立 PowerShell 父提交及其他工作树修改的归属。

## Release verdict

**APPROVE — 仅批准 canonical plan R32。**

本轮为追加授权后的第 4 次计划全范围复审。R32 的新增生产变化具有可达的性能问题、明确的责任归属和相称的复杂度，现有验证范围足以支持实施。

可以记录 R32 的精确版本批准并继续实施。正式交付仍须使用 `final4` 完成原生五轮验收、交互延迟复测、完整 Gate/Guard、相关包回归及独立实施审计，全部通过后只创建一次任务提交。

本轮为只读审计，核验了已有实验原始数据和实际源码，未重新执行构建或测试。

R32 独立复审已批准、实施后停留内存降幅不足，已停止正式改动。R33 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 5 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 — 启动依赖实验应区分命令注册和运行期求值

`.temp/testing/r23-cost/imports34.ts:1-7` 直接观测 Plugin、Skill、MCP、Location 等实现模块的求值，未直接记录四个 MCP SDK 模块。

同时，`packages/opencode/src/cli/effect-cmd.ts:75-93` 在执行命令时加载 AppRuntime，`packages/opencode/src/effect/app-runtime.ts:14-40,62-124` 仍然构造原有服务图。

因此，正式报告应将收益归因于**避免普通 TUI 启动和命令注册阶段提前加载无关实现**。SDK 的静态依赖变化、实际命令执行以及整应用内存结果可以分别作为证据，避免将模块探针的观测范围扩大到全部运行期依赖。

现有验证已覆盖本次改变的主要行为，无需增加生产代码或新的验收门槛。

## Follow-up

- **大负载资源上限：** 保留 8 KiB 压力组的完整阅读验证，更底层的原生资源限制维持既有调查分类。
- **跨平台内存收益：** 当前完整原生实验覆盖 Linux，其他平台的实际降幅仍待独立测量。
- **并行工作树变化：** 当前 PowerShell 工作已回到暂存区，部分文件另有未暂存修改。维持 R33 的独立任务快照及精确路径提交要求。

## Release verdict

**APPROVE — 仅批准 canonical plan R33。**

本轮为追加授权后的第 5 次计划全范围复审。R33 对停留内存未达标的问题提供了有实测依据的精简方案，撤出了额外渲染补丁，同时保留用户要求的完整阅读和交互体验验证。

可以记录 R33 的精确版本批准并继续实施。

本次批准仅适用于计划。正式交付仍须完成 `final5` 实际产物复测、原始 OpenTUI 依赖核对、完整 Gate/Guard、相关包回归以及独立实施审计。全部通过后，仅提交本任务的 22 个路径并保留其他工作。

本轮为只读审计，核验了源码、Git 差异、原型输入、命令探针和原始测量数据，未重新执行构建或测试。

R34 全范围复审，任务 ses_d945dcabaffeK2m2yTuTD64yJe，追加第 6 轮：

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 — 正式验收应继续单列交互指标的局部上涨

R34 隔离原型的 TUI Guard 五对样本通过，实际报告仍包含两项小幅上涨：

| 指标 | 基线 | R34 原型 |
|---|---:|---:|
| 输入至可见 | 16.57 ms | 16.67 ms |
| 滚动帧 p95 | 2.21 ms | 1.83 ms |
| 滚动最大帧 | 3.76 ms | 2.38 ms |
| 流式帧 p95 | 2.96 ms | 2.51 ms |
| 流式最大帧 | 13.45 ms | 15.27 ms |

证据：`.temp/testing/r23-native/guard-r34-isolated-tui.json`、`script/guard/bench/budgets.ts:33-36`、`script/guard/bench/harness.ts:359-365`。

两项上涨均未触发既有判退条件。计划 `docs/plans/tui-ten-x-memory-efficiency.md:165,277` 已要求复测并单列上涨项，现有验收范围足够。

### NB-02 — 高度扩张探针可以更直接地保留完整性证据

`.temp/testing/r23-cost/edges35.txt:21-38` 比较首张增高画面与稳定画面的用户条目，并要求首帧超过 12 条。该断言能够识别已经观察到的 R33 首帧回归。

夹具本身具有确定的 24 条用户消息，见 `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:262-273`。正式验证时直接保留首帧和稳定帧的完整条目数量及顺序，可以更清楚地证明本次修复效果。无需新增生产接口或永久测试机制。

## Follow-up

- Linux 以外平台的整应用内存收益仍待独立实测。
- 8 KiB 重型历史的底层原生文本缓冲分配限制维持既有调查分类。
- 超长重型会话跨屏拖选期间的瞬时资源峰值维持既有后续调查分类。
- R33 实施审计提出的容量测试对严格 LRU 淘汰顺序证明有限，维持原非阻塞分类。生产排序仍见 `packages/tui/src/routes/session/index.tsx:845-858`。

上述事项均不扩大本轮生产范围。

## Rejected speculation

- **在 `mountMessage` 内统一忽略无效 ID：** 预挂载循环仍可能重复收集无法挂载的 ID。R34 在两个收集入口排除无效 ID，符合实际收敛条件。
- **删除无 ID 的压缩标记：** 标记仍承担可见内容和布局责任，应保留其几何与锚定。
- **为终端高度变化增加专用监听器、缓存或补绘计时器：** 现有根布局脏位已经提供权威失效信号。
- **恢复额外 Markdown 高亮分支、launcher 限堆或微任务包装器：** 原始渲染依赖与现有精简路径已有足够的整应用性能证据。
- **将并行 PowerShell 工作纳入此次修改：** 当前 Git 状态仍显示独立暂存及未暂存工作，按 R34 的精确任务范围保持隔离。

## Requirement and traceability coverage

### R33 实施审计阻塞项复核

**B-05：压缩标记动态让出 ID 后的预挂载异常，R34 计划已解决。**

独立重建的可达路径如下：

1. `packages/opencode/src/session/compaction.ts:683-702` 创建用户消息和压缩标记。
2. `packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:540-550`、`handlers/session.ts:589-606` 接受符合身份约束的 Part 更新。
3. `packages/opencode/src/session/session.ts:656-664` 发布更新，`packages/core/src/session/projector.ts:544-574` 处理持久化，`packages/tui/src/context/sync.tsx:1155-1217` 接收并合并。
4. `packages/tui/src/routes/session/index.tsx:2090-2098,2170-2179` 将消息 ID 转移给新出现的正文根，原压缩标记仍存在。
5. `node_modules/@opentui/solid/index.bun.js:702-705` 和 `node_modules/@opentui/core/index-b5dpwnes.js:146-155` 允许已有节点的 ID 动态变为 `undefined`。

R34 候选 `.temp/testing/r23-cost/candidate35.tsx:712,735` 分别在拖选收集和视口缺失收集时应用有效 ID 判断，与既有帧后驻留及重测入口保持一致。

该修正保留压缩标记的布局、顺序和锚定，避免无效 ID 进入 Solid store，同时维持每轮预挂载至少完成一个有效挂载的收敛条件。

`.temp/testing/r23-cost/edges35.txt:2-20` 覆盖普通更新和拖选中的动态转换，直接观察原标记、正文及前文。

**B-06：纯高度扩张导致首帧空壳，R34 计划已解决。**

独立检查确认：

- `node_modules/@opentui/core/testing.js:706-707` 调用实际 `processResize`。
- `node_modules/@opentui/core/index-b5dpwnes.js:9490-9537` 更新根尺寸并请求绘制。
- 同文件 `:1388-1407` 在生命周期回调后才执行正常布局。
- `node_modules/@opentui/core/index.js:10586-10609` 根据新视口高度执行贴底或阅读锚定。
- `index-b5dpwnes.js:9988-10012` 在原生提交成功后发布 `frame`。

R33 仅检查 `scroll.content` 自身的布局脏位，无法覆盖父级约束变化而内容子树仍然干净的情况。

R34 候选 `.temp/testing/r23-cost/candidate35.tsx:717-725` 改为检查 `renderer.root.getLayoutNode().isDirty()`，复用已有根布局计算，然后继续原有视口及缺失消息计算。最终位置仍由 ScrollBox 决定。

`.temp/testing/r23-cost/edges35.txt:21-38` 覆盖宽度保持 80 列、高度由 24 增至 100 的贴底及离底场景，直接比较首次提交和稳定画面。

两项均属于中间实现引入的回归。采用真实行为探针进行基线、旧候选、新候选对照，符合本仓库对中间版本专属断言的处理要求。

### Revision Delta 与复杂度

已经直接比较当前 Session 源码与 `candidate35.tsx`。生产差异仅有三处判断：

| 位置 | 修订 | 归属 |
|---|---|---|
| `:712` | 拖选收集排除无 ID 根 | INV-01、INV-06 |
| `:725` | 使用根布局脏位 | INV-04 |
| `:735` | 视口缺失收集排除无 ID 根 | INV-01、INV-04、INV-06 |

原型 `finaldiag35edges` 与 R33 正式产物 `final5` 的生产输入清单仅有 Session 文件哈希不同，其余生产输入和 OpenTUI 补丁保持一致。

此次修订没有新增生产文件、状态、缓存、配置、计时器或替代算法。撤销三处判断会重新暴露已核实的两个可达问题，当前修正与用户要求的精准精简方向一致。

### 整应用性能证据

重新读取并计算 `.temp/testing/r23-native/runs/pre34-{base,test}1..5/result.json` 十份原型记录：

| 指标 | 固定基线 | R34 原型 | 降幅 |
|---|---:|---:|---:|
| 首屏整应用内存 | 723.32 MiB | 446.04 MiB | **38.33%** |
| 连续翻阅内存 | 792.47 MiB | 485.23 MiB | **38.77%** |
| 翻阅后停留内存 | 808.53 MiB | 487.09 MiB | **39.76%** |
| 翻阅 CPU | 32.23 s | 27.69 s | **14.09%** |
| 全程 CPU | 42.88 s | 33.95 s | **20.83%** |

十轮均记录相同负载哈希、300 条可阅读消息、1089 次翻页、有效进程身份和自然回收。

同时重新计算 R33 正式原生数据，三个阶段降幅分别为 38.29%、38.58%、39.29%，与现有历史记录一致。R33 的 8 KiB 压力组完成 300 条消息、3544 次翻页。

R34 原型证据支持继续实施。最终成果仍须由 `final6` 的正式测量确认。

### 全范围要求覆盖

| 不变量 | 复审结果 |
|---|---|
| INV-01 完整历史、导航及跨屏复制 | 有序数据窗口、正文挂载、标记交接及选区保护均有对应路径 |
| INV-02 流式、主题、错误及费用 | 保留原始 Markdown、同步更新、请求账本及交互恢复 |
| INV-03 内存、CPU 及跳转 | 五轮原型达到内存和 CPU 计划阶段指标 |
| INV-04 首帧、锚定及跟随 | 根布局失效覆盖纯高度变化，原有位置补偿与延迟同步验证保留 |
| INV-05 后台资源共享与隔离 | worker 角色限定、默认 local、独立 MemoMap 和 Location 生命周期保持 |
| INV-06 驻留容量与释放 | 有效 ID、统一记账、稳定冻结、重测及导航保护形成完整路径 |
| INV-07 CLI 与发布合同 | 同步注册、按需加载、命令执行与原生发布路径保持 |
| 精准精简、新版 Guard、一次提交 | 22 个任务路径、独立验证快照、正式 `final6` 和提交归属明确 |

当前 `HEAD` 与 `origin/dev1-smark` 均为 `37eadd0fb`，应用源码、补丁及锁文件与固定基线 `ee6d2adab` 一致。当前任务仍为 16 个生产文件、5 个测试文件和一份计划。

已核对 `docs/plans/tui-ten-x-memory-efficiency.md:265-277` 的正式构建、命令验证、UI 依赖归档、综合门禁、全量测试和独立快照要求。实际构建及运行脚本支持统一选择 `final6`。

## Primary-path and fallback verdict

各责任继续保持单一主路径：

- Sync 持有完整历史，Session 在布局前收集有效消息并准备正文，在提交后管理驻留和释放。
- 根布局提供本帧有效几何，原生 ScrollBox 负责实际位置补偿。
- Markdown 维持原始依赖实现。
- 后台服务共享继续从属于既有 Effect MemoMap 和 Scope。
- CLI 通过原命令入口注册及执行，仅延迟无关实现的求值。

新增替代成功路径为 **0**，新增产品诊断分支为 **0**。本轮修订直接纠正原有责任边界上的判断，没有引入失败改道或第二套渲染路径。

## Release verdict

**APPROVE — 仅批准 canonical plan R34。**

本轮为用户追加授权后的第 **6 次计划全范围复审**。R33 实施审计的 B-05、B-06 在 R34 计划及隔离候选中均已有直接、精简且可验证的修正方向。

可以记录 R34 的精确版本批准并继续实施。

本轮完成只读源码、Git 差异、原型输入、原生数据及 Guard 报告核验，未重新执行非 Git 命令。四项新增行为探针的实现与调用记录已核对，未独立取得全部原始执行输出。

正式交付仍须完成三处实际源码修订、`final6` 原生五轮复测、四项边界探针、完整 Gate/Guard、相关包回归及独立实施复审。全部通过后，仅创建一次任务提交，并保留其他工作树内容。

计划追加复审额度本轮已用完；实施审计使用独立的追加授权额度。

R35 独立方案审计，用户本次单独授权的全范围复审。任务 ses_d8f785104ffeVrs3ASCAuo1DVo，原文如下：

## Blocking findings

No blocking findings.

## Non-blocking findings

### NB-01 — 两套临时收缩探针的时间边界不同

`docs/plans/tui-ten-x-memory-efficiency.md:354-359,373-374` 已规定将超龄测试推进到 1,001ms。

核对临时脚本发现：

- `.temp/testing/r23-cost/slice.txt:66` 仍推进 1,000ms。
- `.temp/testing/r23-cost/slice36.txt:66` 已推进 1,001ms。
- `packages/tui/src/routes/session/index.tsx:849` 使用 `<=` 判断宽限期。

正式收缩验证应以 `frame36.ts` 加载的 `slice36.txt` 为准。旧探针在边界处可能依赖进入假时钟之前已经过去的真实时间。新版探针已具备正确验证能力，无需调整生产逻辑。

### NB-02 — 快速往返已明显恢复，部分指标仍略高于原始基线

独立读取并重新统计 `.temp/testing/tui-qa-6f6b2c9/r35-{compare,reverse,third}-*/latency.json`，得到以下结果，单位为毫秒，表内为中位数 / p95：

| 操作 | 原始基线 | 原 40ms 版本 | R35 一秒候选 |
|---|---:|---:|---:|
| Home | 9.43 / 25.82 | 20.32 / 37.25 | 11.38 / 26.97 |
| 普通 End | 10.28 / 26.13 | 46.98 / 62.77 | 12.08 / 23.99 |
| 长末条 End | 8.89 / 24.57 | 48.27 / 66.70 | 11.06 / 26.88 |

一秒候选的三项中位数分别增加 1.95、1.80、2.17ms，均满足 §18 的验收边界。三轮共 168 次操作均取得目标文字和终端缓冲确认。

`.temp/testing/r23-native/guard-r35-before.json:64-77,105-108,126-129` 同时显示，流式最大帧中位数由 4.56ms 增至 5.27ms，未触发 Guard 判退。

正式报告应继续单列这些上涨项，并保留实际操作间隔的说明。

### NB-03 — 容量测试对严格 LRU 顺序的证明仍有限

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1095-1111` 使用冻结时钟，能够验证真实挂载、超容量驱逐及可见内容保护，但多个候选可能具有相同访问时间。

生产排序仍由 `packages/tui/src/routes/session/index.tsx:845-858` 负责。R35 未改变排序路径，维持此前的非阻塞分类。

## Follow-up

| 事项 | 基线与当前证据 |
|---|---|
| 切换会话后立即按 Home 偶尔未生效 | `checked-switch-base/report.json:12-49` 和 `checked-switch-current/report.json:12-49` 均记录首帧问题，当前版本在等待 200ms 后的表现有所改善。 |
| 未完成的较短文本更新仍显示旧值 | `test-shorter-base/report.json:12-35` 与 `test-shorter-current/report.json:12-35` 均可复现。`packages/tui/src/context/sync.tsx:663-671` 保留较长的流式文本。 |
| 超长历史跨屏拖选的瞬时资源峰值 | 为保证复制完整性，拖选期间会挂载经过的正文。现有证据证明复制正确性，尚未量化极重负载的峰值。 |
| Linux 以外平台的整应用内存收益 | 当前原生配对数据覆盖 Linux x64。 |

以上事项保持既有分类，不扩大 R35 的生产范围或验收条件。

## Rejected speculation

- **无需恢复全部 30 秒驻留。** 用户要求保留阅读和交互体验，原始驻留时长属于实现策略。当前对照已经证明一秒候选能解决已观察到的快速往返退化。
- **无需增加第二层正文缓存、后台清理定时器或自适应淘汰策略。** 现有时间表、容量预算和挂载机制已能承担确认的需求。
- **无需重新改造 Markdown 高亮。** 原生构建输入清单显示，基线与一秒候选使用相同的 OpenTUI 运行时、补丁和锁文件。
- **无需扩大 Layer 共享范围。** 普通构造、独立服务与 Location 仍应保留原有生命周期。
- **不能仅凭超过一秒的重访可能发生重建，就认定存在新的体验退化。** 已有证据覆盖实际快速往返与主动老化后的冷跳，尚未证明其他间隔发生违反验收标准的退化。

## Requirement and traceability coverage

### 1. 审计版本及 Revision Delta

本轮审计对象为 `docs/plans/tui-ten-x-memory-efficiency.md` **R35**，当前状态为 `audit-required`，尚未批准实施。

已直接比较固定基线 `ee6d2adab`、Guard 提交 `37eadd0fb`、原 TUI 提交 `6f6b2c9ae`、原 Shell 提交 `290c677c5` 和重放后的 `85e36a6f6`。

核验结果：

- Guard 提交与固定基线之间的 `packages`、`patches` 和 `bun.lock` 无差异。
- `git range-diff` 判定原 Shell 补丁与重放补丁相等。
- 重放后的 HEAD 与原 Shell 提交之间恰好相差本任务 22 个路径。
- 当前主仓库索引为空，任务修改留在未暂存工作区。
- 本轮明确授权的一次额外方案复审已覆盖完整原始范围。

对 R34 记录与 R35 隔离原型的比较表明，新增生产行为集中在驻留宽限期。其余调整为行长、注释和测试输入，未增加生产模块、配置、缓存或依赖。

### 2. 整应用内存与 CPU

独立核对 `.temp/testing/r23-native/runs/r35-pre-{1..5}-{base,age1000}/result.json`，检查了十轮的二进制身份、负载哈希、进程身份、阅读完成情况和阶段数据。

十轮均完成 **300/300 条消息、1,089 次翻页**。

| 指标 | 原始基线 | 一秒候选 | 降幅 |
|---|---:|---:|---:|
| 首屏整应用内存 | 729.93 MiB | 447.35 MiB | **38.71%** |
| 翻阅整应用内存 | 801.48 MiB | 496.61 MiB | **38.04%** |
| 停留整应用内存 | 869.77 MiB | 521.54 MiB | **40.04%** |
| 翻阅 CPU | 35.36 s | 31.11 s | **12.02%** |
| 累计 CPU | 45.82 s | 37.40 s | **18.38%** |

测量路径见 `.temp/testing/r23-native/native.py:155-197,264-282,314-345`。采样覆盖 TUI、独立后台及所属子进程，使用同一时刻的驻留内存总和，保留自然垃圾回收。

三个阶段均达到当前用户选择的约四成降幅，CPU 两项均改善。上述结论适用于隔离原型，正式工作区产物仍须按 §18 重新验收。

### 3. 正向需求覆盖

| 不变量 | 已核实的生产及验证路径 | 判定 |
|---|---|---|
| INV-01 完整阅读与交互 | `packages/tui/src/context/sync.tsx:1598-1602,1658-1661` 保持 300 条窗口；Session 按需挂载；原生双向翻阅、跨屏复制、展开与恢复 | 覆盖 |
| INV-02 流式、样式、费用和清理 | `packages/tui/src/routes/session/index.tsx:562-576,2286-2358`；`request-usage.ts:23-48`；原生增量、主题及资源测试 | 覆盖 |
| INV-03 整应用收益 | 原生五对、启动依赖、分阶段 CPU、交互及 Guard | 覆盖 |
| INV-04 跳转与稳定几何 | `index.tsx:680-738,760-803,950-993`；首次提交、收缩、纯增高、贴底与逐帧缩放验证 | 覆盖 |
| INV-05 组合资源归属 | `packages/core/src/effect/layer-node.ts:251-274`；`packages/opencode/src/effect/app-node-builder-v1.ts:9-12`；资源身份与作用域测试 | 覆盖 |
| INV-06 驻留与释放 | `index.tsx:603-668,806-859`；首屏壳、增长、容量、选区及重测测试 | 覆盖 |
| INV-07 命令与发布合同 | 原命令注册、handler 内动态导入、闭合图直接编译、原生 ELF 构建和命令对照 | 覆盖 |
| INV-08 快速重访 | `index.tsx:779-785,845-858`；实际 PTY 配对和 `slice36.txt:141-169` 的原生节点身份验证 | 覆盖 |
| INV-09 行长与工作区交付 | §18 双基准逐文件核算、独立验证索引、Shell 补丁身份及 §21 未暂存交付要求 | 覆盖，正式核算待实施 |

### 4. 原始问题与历史阻塞复核

**首次全量建树。** 固定基线将缺失驻留记录视为已挂载，导致首屏就创建历史正文。现有设计从 `UserMessage`、`AssistantMessage` 的挂载入口改变该行为，消息身份和历史数据继续由原有 owner 管理。

**快速重访退化。** `packages/tui/src/routes/session/index.tsx:779-785,845-858` 在提交帧更新时间并执行淘汰。旧 40ms 宽限短于实际返回间隔，正文会先被销毁。R35 在该判断处调整为一秒，直接消除已观察到的重复构建。250ms、500ms、一秒、两秒对照支持选择一秒。

**历史 B-05、B-06。** `index.tsx:712,725,735` 已分别限制有效 ID 的收集，并按根布局脏位刷新几何。`edges35.txt:2-41` 覆盖普通与拖选状态下的标记 ID 转交，以及贴底、离底的第一次增高帧。R35 保留这些修正。

**贴底信号与原生帧。** `session-message-render.test.tsx:809-859` 通过真实同步、延迟 diff 和正文增量验证 0、1、3 行距离；原生几何测试继续独立保留。此前跟随测试迁移造成的验证缺口没有重新出现。

### 5. 反向追溯与精简程度

已覆盖 16 个生产文件、5 个测试文件及计划文档的修改范围。

- 服务图共享只作用于既有 worker 角色的 V1 组合。`node_modules/effect/src/Layer.ts:327-339,371-379,1463-1464,1811-1830` 证明直接组合和 MemoMap 共享的差异。
- `packages/core/src/location-services.ts:96-116` 继续使用独立 Location 图及 `Layer.fresh`。
- 四个闭合根直接编译，避免引入无关 Location 服务图。ACP、debug、providers、MCP 的重型实现保留在原命令执行边界。
- Session 的布局前挂载、提交后冻结、拖选范围和容量记账分别具有实际行为依据。原生 `ScrollBox` 继续负责最终位置补偿。
- R35 的一秒调整复用原有判断。直接撤掉该调整会重新引入已测得的快速往返退化；增加额外缓存或状态没有必要。

### 6. 行长、隔离测试与交付

已检查 `.temp/testing/tui-qa-6f6b2c9/length.cjs:9-43` 的统计口径，包含实际新增行、删除行、修改前整文件与同扩展名项目文件，按未舍入值执行 1.15 倍比较。

已直接比较本轮 11 个隔离原型文件与撤回后的工作区，变更符合 §15 的范围。主仓库对象库无法解析计划所列隔离原型树 `e9776d83a…`，因此本轮未独立确认该树的完整行长执行结果。§18 已要求正式快照和审计登记后的再次核算，包括计划文档。

隔离构建和运行脚本分别见：

- `.temp/testing/tui-qa-6f6b2c9/age-build.sh:25-61,73-87`
- `.temp/testing/tui-qa-6f6b2c9/age-run.sh:5-13`
- `.temp/testing/tui-qa-6f6b2c9/verify.cjs:172-199,517-555`

已核对现有双实例、双向翻阅、流式取消、工具交互、标记转交和终端目标文字的原始记录。正式 `final35` 仍须重新执行这些场景，并保留无头画面及结果。

新版 Guard 的 TUI 原型五对通过。正式完整 Gate、Guard、三包类型检查、相关全包回归及独立实施审计属于下一阶段的强制验收项目。

## Primary-path and fallback verdict

**通过。**

- 历史正文继续由 Sync 提供，Session 只管理渲染资源。
- 正文首次挂载与再次挂载使用相同的消息渲染路径。
- 已测高度和未测估算属于同一驻留状态机，最终布局由原生 Yoga 与 ScrollBox 决定。
- 费用保留原请求级权威账本。
- 服务共享复用 Effect 的 MemoMap，普通构造和 Location 保留原合同。
- CLI 保留原有同步注册、参数解析和错误传播。
- 新增生产备用成功路径为 **0**，新增生产诊断决策占比为 **0%**。

## Release verdict

**APPROVE — 仅批准 `docs/plans/tui-ten-x-memory-efficiency.md` 的 R35 精确版本。**

本轮为用户单独追加授权的一次完整方案复审。R35 有明确的退化证据、直接的责任归属、足够的隔离对照和可执行的正式验收路径，允许记录该版本的方案批准并进入实施。

本次批准不代替正式实施验收。实施完成后须使用剩余实施审计额度核实精确差异、完整门禁、原生收益、交互质量及逐文件行长。

最终交付保持 `85e36a6f6` 为 HEAD，保留独立 Shell 提交及其他工作区修改，22 个任务路径留在未暂存工作区，不重新提交、不推送。

本轮仅执行只读 Git 检查和既有源码、测试、实验数据核验，未重新运行构建或非 Git 命令。

## 23. Implementation Evidence

### R35 工作区与测试身份

本轮的应用交付是未暂存的 22 个路径，16 个生产文件 +456/-423，
5 个测试 +256/-94，加上本计划。对撤回前内容，11 个代码及测试文件 +37/-15。
只有 T/src/routes/session/index.tsx:248 的正文时间窗改变运行行为。
T/test/cli/cmd/tui/session-message-render.test.tsx:281 将原假时钟跨界输入改为 1,001ms。
其余为 §15 规定的分行及注释。未增加计时器、缓存、状态分支或导入调用。

1. 按授权在隔离工作树将 290c677c5 重放到 37eadd0fb，得 85e36a6f6。
   NFS 残留变基标记时已核对完成的映射，再退出隔离树的变基状态。
   git range-diff 结果为相等。作者、时间、说明及 11 个 Shell 文件逐一一致。
   主仓库原索引为空，混合撤回后 22 个任务文件内容保持，原配置、删除及未跟踪工具保持。
2. 批准时的独立克隆 /tmp/opencode-oc-bsunas/r35-verified，父级 85e36a6f6，
   正式验证树 0cf1bf8fc437b258ac1afc86aefa7cf2a9033376，程序 final35。
   正式生产及测试 21 个 blob 与 §8 的预审树逐一一致。
3. 正式验收期间，并行会话自行撤回并重提 Shell，当前 HEAD 为 d3eed3b8a43e8f7dcee1e6bcdf91b911fe30a7be。
   这是对 §3 和 §21 交付时仓库状态的外部变化记录，未回写历史或移动新提交。
   相对 85e36a6f6 只有独立的 PowerShell 计划、两个原测试和 C/src/process.ts:85–90 变化；
   describeCommand 从参数长度三元式改为等价的空参数早返回。父级仍为 37eadd0fb。
   任务路径、接口、验收行为、Guard、依赖均无变化。保留并行用户工作的实际父级，
   在 /tmp/opencode-oc-bsunas/r35-current 按同一 22 路径再建独立验证树
   3277b870df8537482dc7b5238a60a4b737910733，额外构建和重测 final35head。
   两次实际验证树中 22 个文件均逐字相同，均为写入本节前的已批准方案。
   后续只登记证据与审计。源代码和测试保持同一对象身份。
4. 固定对照应用仍是 ee6d2adab（37eadd0fb 与其业务、依赖一致）。
   两个父级均包含独立 Shell 修改，未将其归因于 TUI，未纳入任务路径。
   两份全包验证各独立计数，不合并为双倍覆盖。

§11–12 的单一路径结论保持。复用既有 lastRenderedAt 时间表和冻结判定，
未修改 64 MiB 估算上限、首屏窗口、滚动锚定、拖选与高亮保护。
worker 作用域共享、四个闭合根和命令延迟导入保持原有责任。
launcher 限堆、独立调度器及替代高亮仍已撤出。新增备用成功路径 0。

### R35 红绿与门禁

- §18 的 frame36.ts + slice36.txt，执行 -t 'age36:'。
  原始基线四次均保留同一正文。正式编辑前 40ms 四次均在离屏后销毁，回到目标已换节点；
  编辑后 1 秒四次均保留，目标文字可见。-t 'edges35:' 的四项、
  -t '.' 全部 78 项（916 断言）通过，使用新探针的 1,001ms 过期前提。
  同一命令限定 initial transcript shells、copying a selection across、
  expanded inline tool errors、Session follows streamed text，基线 6/3、正式 9/0。
  原始真实失败和过期、保护、交互恢复断言都保留。24 次导航分发到同一 user 24，
  分发中位 14.02→2.92ms。三包定向 24/164/44 项全部通过。
- §18 的命令在对应包内或验证克隆根目录执行。C/T/OC 及 Guard 类型均通过，
  bun run lint 3,621 个文件、独立索引 --staged 21 个代码文件均零错误零提示。
  两个克隆的 gate.ts stop --files 都选中 22 路径，规则和选测通过。
  contracts 的 Schema、Protocol 与 Guard 自测 159 项、692 断言均通过。
  自测内部故意失败用例和 CLI 的退出 132 属原有负例。全量转交 preflight 的四包已本机实跑。
  最初 bun --cwd packages/cli test 查找同名脚本失败，改在包内直接 bun test 后通过。
  TUI 运行中有测试状态目录的文件锁日志，最终退出 0。

|包|通过|原有跳过|失败|文件|
|---|---:|---:|---:|---:|
|cli|3|0|0|1|
|core|1293|8|0|161|
|tui|762|2|0|95|
|opencode|5467|45|0|324|
|合计|7525|55|0|581|

两个克隆按 §18 以 bun test --timeout 60000 --only-failures 运行。
OC 的 CLI 74 文件 571/23，其他 248 文件 4726/21，隔离固定端口的
mcp/oauth-callback.test.ts 8/0，session/prompt.test.ts 162/1。
两套分组与 git ls-files 的测试集合分别核对相同。T 和 prompt 使用本地 HOME/XDG。

- 原生程序版本与 voice worker、生产清单 16/16、补丁正反、已装依赖和 lock 校验均通过。
  QA/age-build.sh final35、QA/head-build.sh final35head，均读取实际 16 个生产文件。
  后者只调整归档父级和标签。各自调用对应的 age-memory.sh / head-memory.sh，
  探针目录 commands36.sh 和 QA/head-commands.sh 对照原生命令输出，cmp 均相同。
  两主题各深浅四组 span-real35 与 span-base29 的 capture.json 均一致。
  imports34.ts 的实现模块求值结果与 §8 相同。

|二进制|SHA-256|
|---|---|
|base|9e90ccb806e3ea334e0ec42a828a6233886261892608b341d878ce4b98508875|
|final35|cf9a94500cbb12b75443e64e925b181a78a560033b99bcb56cd22575cf1d5cc4|
|final35head|e815fb42883eb58cbff18afb98838a0b64bde3d4cd5e7c06787e4d100dae0073|

### R35 隔离终端与真实按键

§18 QA/age-run.sh 及新父级 QA/head-run.sh 分别实跑八组、各 62 项检查均通过。
QA/r35-main-<模式>-final35 共 334 张 PNG；QA/r35-head-<模式>-final35head 共 325 张。
定时截图分别 245 和 236 张；核看了稳定尾部、标记及取消后恢复等实际画面。
双库同会话 ID 仍各自保留 300/8 条，锁、端口、PID 和 XDG 分离，热/冷重启正常。
双向各翻 236 次，300 条、150 个末标记、630 行全部覆盖，无抽样空白；
24 条跨屏复制、600 段单回复、90 个增量、中断后恢复、宽高、工具展开和主题保持。

§18 PTY 无截图计时，原始数据 QA/r35-verify-1..3-{base,final35}/latency.json，
补测 QA/r35-now-1..3-{base,final35head}/latency.json。
每个程序各 168 个目标均收到 PTY 文本及终端缓冲确认。各列中位数 / 合并 p95，ms。

|运行|Home|普通 End|长 End|
|---|---:|---:|---:|
|verify 基线|9.38 / 27.43|9.82 / 25.38|9.01 / 24.13|
|final35|10.52 / 25.52|11.35 / 23.62|10.13 / 23.87|
|now 基线|8.97 / 26.98|9.31 / 23.81|10.18 / 25.06|
|final35head|11.73 / 27.69|12.26 / 26.39|11.04 / 24.25|

当前三个中位数比同轮基线高 2.76、2.95、0.86ms，普通和 Home 的 p95 也略高。
每项中位数差小于 16ms、合并 p95 低于 50ms；final35 普通 End 第三轮单轮最大 53.14ms。
原 40ms 版同间隔长末尾约 51ms 的中位数退化已消除。更久停留仍有重新构建成本。

### R35 整应用与交互

原始记录在 .temp/testing/r23-native/runs/r35-verify-1..5-{base,final35} 与
r35-now-1..5-{base,final35head}。§18 标准组，交替顺序，全部 300/300。
两组独立核对实际二进制、API 正文和 ID、同一输入 SHA、两个进程身份及采样，均自然回收。

|构建|首屏 MiB|翻阅 MiB|停留 MiB|翻阅 CPU s|累计 CPU s|
|---|---:|---:|---:|---:|---:|
|verify 基线|732.04|799.99|811.83|35.68|46.73|
|final35|449.14|496.12|493.77|31.80|38.42|
|降幅|38.65%|37.98%|39.18%|10.87%|17.78%|
|now 基线|728.85|806.89|854.86|34.98|45.91|
|final35head|447.66|500.10|497.93|31.28|37.88|
|降幅|38.58%|38.02%|41.75%|10.58%|17.49%|

三阶段均高于 35% 下限。当前距 40% 目标分别低 1.42、1.98 和高 1.75 个百分点。
按各列独立中位数，当前 TUI 内存 402.71→229.89、503.39→283.35、521.68→271.63；
后台 326.70→217.82、306.15→219.20、316.76→223.07 MiB。
总峰值中位 825.72→508.27、898.55→570.30、860.06→515.65 MiB。
TUI 翻阅 CPU 32.75→27.24s，后台 2.07→4.01s，部分费用工作按访问发生。
就绪 4299.54→3360.65ms，翻阅 51.28→50.75s，含驱动等待的按页 p95 50.35→49.55ms。
两组每助手 8 KiB 压力测试均完成 3544 页、300 条，当前三阶段 455.24/484.88/469.18 MiB。
原始基线重型负载的分配问题不作分母。

§18 同一 TUI 实现的 ux36.sh，FINAL_ARM=final35，各五轮 p95，毫秒。

|轮|产物|暖跳|冷跳|直接滚动|扫描|老化扫描|增量可见|
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | base | 4.56 | 17.28 | 17.08 | 7.97 | 6.69 | 21.50 |
| 1 | final35 | 1.81 | 7.81 | 6.44 | 7.53 | 4.81 | 21.32 |
| 2 | base | 4.22 | 29.00 | 14.03 | 7.15 | 6.59 | 22.63 |
| 2 | final35 | 0.84 | 14.73 | 34.00 | 8.33 | 5.35 | 20.69 |
| 3 | base | 4.49 | 28.78 | 7.65 | 7.47 | 6.48 | 19.65 |
| 3 | final35 | 2.09 | 14.31 | 6.94 | 7.29 | 5.14 | 20.41 |
| 4 | base | 11.66 | 25.44 | 6.66 | 7.32 | 6.69 | 22.00 |
| 4 | final35 | 0.82 | 9.67 | 48.69 | 7.26 | 4.93 | 22.39 |
| 5 | base | 1.32 | 27.06 | 7.11 | 7.51 | 6.93 | 19.61 |
| 5 | final35 | 1.90 | 22.32 | 6.92 | 7.44 | 4.74 | 22.30 |

首屏节点 10066→381，五轮 p95 中位分别为 4.49→1.81、27.06→14.31、
7.65→6.94、7.47→7.44、6.69→4.93、21.50→21.32ms。
直接滚动最大值中位 29.46→23.94，增量最大值中位 23.46→24.43ms。

Guard 默认负载 --base 37eadd0fb --rounds 5 两份完整十场景都通过。
另以 --only tui 对首轮最大流式帧的波动补测。原始 JSON 在 .temp/testing/r23-native/
guard-r35-{formal,stream-check,head}.json，分别对应下表三列，单位 ms。

|指标|批准父级|单独复测|当前父级|
|---|---:|---:|---:|
| tuiFirstPaintMs | 3037.84→1927.00 | 2945.11→1927.95 | 1858.18→1788.19 |
| tuiFullMs | 3042.98→1971.12 | 3237.76→2004.22 | 2928.60→1887.10 |
| tuiInputMs | 19.69→20.73 | 19.27→21.47 | 17.89→18.35 |
| scrollFrameP95Ms | 2.77→1.80 | 1.82→1.72 | 2.01→2.01 |
| scrollFrameMaxMs | 25.02→2.35 | 3.89→8.32 | 2.75→15.23 |
| streamFrameP95Ms | 2.52→2.52 | 2.56→2.45 | 2.93→2.84 |
| streamFrameMaxMs | 4.63→19.20 | 4.45→3.98 | 4.28→7.37 |

流式最大值的首次上涨未在同树复测稳定重现；当前滚动最大帧中位数增加 12.48ms，
输入至可见增加 0.46ms，流式最大值中位数增加 3.09ms，均未触发原预算。
不同指标单独报告，不以平均收益代替波动检查。

### R35 复核索引

命令结果直接序列化在探针目录 r35-checks.json、r35-regression.json、
r35-packages.json、r35-ux.json 及 QA/r35-binaries.json。
含命令退出状态与输出，较长记录附工具日志路径或输出末段。行长明细 QA/r35-length.json，
以独立索引在证据写入后计算，最终登记审计再复算。检查包括完整 22 文件及本轮 12 文件增量。
未新增永久探针。非 Linux、极重拖选峰值、严格 LRU 和 §20 的既有问题仍为跟进项。
未连接真实外部提供方账户、推送或执行远端 CI。

以下为先前版本记录，当前验收以本节 R35 数据为准。

### R34 正式实施与范围

- §15 实际为 16 个生产文件 +440/-426，5 个测试 +253/-94，另有本计划，合计 22 路径。相对 R33 仅 T/src/routes/session/index.tsx:712,725,735 的三行替换；SHA-256 c17f12e86244779ba445daa99988cd663988c856bf5a5899d84dedf4a80699c7 与受审候选一致。实际父级 37eadd0fbbced4fee09a41f7f11528dc192ae3fe 已含指定远端 Guard，应用文件与固定 ee6d2adab 无差异。正式验证树 358bfef077bf127c703c1cee0fd4e03af3c9ba71 位于 /tmp/opencode-oc-bsunas/r33-verified（目录名沿用，仅含 R34 批准后、写入本节前的任务差异），与主仓库当时的暂存树 970474a19b16ffcc928fa5174df8b2203c5f30e0 的任务文件逐字比对通过，其余路径全部来自父级。后续 fetch 发现 origin/dev1-smark 前进至 244ba1345，新增两项存储归档变更，未改 Guard；不将其引入本次受测树。仍隔离其他暂存和未暂存工作。
- §11–12 的路径结论不变：Session 只在实际 ID 根上准备正文，标记仍参与几何。消费当前会话脏文本后，以根布局脏位决定是否先计算当前视口；滚动补偿仍由 ScrollBox 执行。同步数据、主题、高亮、选择、请求账本、临时交互状态保持原归属。worker V1 在同一 MemoMap 共享组合，命令同步注册，执行时加载所需实现。无新增替代成功路径或产品诊断分支；限堆启动器、额外调度器和替代高亮保持撤出。
- §18 T 目录 frame35.ts 的 -t 'edges35:'，补强临时断言为首张和稳定画面均须与 24 条有序输入相同。固定基线 4/4；R33 前测分 marker 与 first taller，分别 0/2（两条栈的 TypeError）和 0/2（首张 11、22 条）；正式 4/4、13 断言。普通与拖选均见 BEFORE text、NOW text 与 Compaction，旧标记让出 ID、正文接管。贴底和离底首次提交均为 VERT user 00..23，稳定帧同序 24/24。SLICE=1 MODE=staged 全部 77/77、914 断言（含 30 次实际移动）。未添加中间版本专属永久断言。
- 同一命令 -t 'initial transcript shells|copying a selection across|expanded inline tool errors|Session follows streamed text'，基线 6 通过、3 失败，正式 9/9；首屏挂载、跨屏拖选及行内错误能检出原问题。原有 0/1/3 行跟随、Layer 资源基线红、撤销错误调度的对照沿用下方逐项记录，未再变更这些实现。实际 imports34.ts debug startup 仍只记录 providers、debug/skill、mcp、acp 四个命令入口。NAV=1 按 §18 实跑 24 次 session.message.next，两边同达 user 24，分发中位 15.38→2.72ms。

### R34 构建与门禁

- §18 R23_BUILD_MODE=final6，Linux x64、Bun 1.4.4，17/17 输入校验、实际补丁与安装依赖及逆向检查、版本和 voice smoke 通过，lock、patch 与两个 OpenTUI 文件哈希同下方 R33 记录。baseline SHA-256 380d84994f376638fb490760df7d373d4a95dcd85425e868282cb46eedbf8255，final6 d064c79459df1bee1c8b331e1bf160a611b8f96df685c6be5964e3d402e9295a，与隔离候选逐位相同。r34-debug-{0,1} 与 r34-cli-{0,1} 均实际调用原生程序，debug.json 对照 cmp 成功，涵盖文件读取/列表、v2、技能、MCP 列表及空状态、离线未知 provider 错误与合成环回 initialize。span-real34 与 span-base29 两主题各深浅共四组字符/样式 cmp 一致。
- §18 同盘独立快照执行：C/T/OC 与 script/guard 各自 bun typecheck 通过；定向 24/164/44 通过，T 8、OC 34 快照，含之前报告失败的 thread。Guard 自测以 bun run --cwd script/guard test 实跑 159/159、692 断言（先前一次把 run 放在 --cwd 之后只显示帮助，未计入）。gate.ts contracts 的 schema 和 protocol 通过。gate.ts stop --files 22 路径选测和规则通过，四包全量转 preflight，已另在本机执行。bun run lint 3621 文件、check.ts . --staged 21 文件均 0 错误 0 提示。git diff --cached --check 通过。

|完整包回归|通过|原有跳过|失败|文件|
|---|---:|---:|---:|---:|
|cli|3|0|0|1|
|core|1288|8|0|161|
|tui|762|2|0|95|
|opencode|5466|45|0|324|
|合计|7519|55|0|581|

- 四包按 §18 在各包目录运行，保留 60000ms 和原文件内时限。OC 的 git ls-files 测试清单排除三个 .snap 后与实际分组逐路径一致：74 个 CLI 文件 571/23、248 个其他文件 4725/21、固定端口 mcp/oauth-callback.test.ts 8/0、session/prompt.test.ts 162/1。T 与 prompt 串行用本地 HOME/XDG；T 输出中出现临时 state/kv.json 的 ENOENT，所有执行用例通过。OC 的 cancel aborts a prompt queued behind manual compact 首次超过既有 3000ms；核实生产会话与测试文件和父级相同，单独筛选组 19/19、同一整份 prompt 重跑 162/1，未放宽时限，未复现稳定失败。上表按最终每文件一次统计。

### R34 正式整应用

§18 负载与采样，.temp/testing/r23-native/runs/release34-{base,test}1..5。每轮 1089 页、300/300，实际复核二进制哈希、输入全文和 ID、工作目录、TUI 与后台独立 PID 及各阶段样本、自然回收。各内存列为同时采样的总驻留内存中位 / 峰值（MiB），CPU 为秒。

|轮|产物|首屏|翻阅|停留|就绪 ms|翻阅 CPU|全程 CPU|
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | baseline | 729.55 / 821.39 | 792.09 / 851.98 | 806.62 / 816.01 | 4187 | 32.41 | 42.26 |
| 1 | final6 | 445.58 / 494.74 | 468.69 / 551.18 | 508.14 / 509.66 | 3234 | 28.74 | 34.97 |
| 2 | baseline | 741.76 / 836.25 | 792.75 / 860.95 | 799.11 / 820.88 | 4261 | 34.18 | 44.65 |
| 2 | final6 | 450.72 / 510.61 | 486.51 / 559.61 | 484.66 / 489.33 | 3512 | 29.77 | 35.84 |
| 3 | baseline | 727.46 / 830.71 | 777.82 / 840.70 | 794.29 / 799.20 | 4281 | 33.03 | 42.67 |
| 3 | final6 | 451.03 / 498.71 | 501.73 / 565.46 | 500.48 / 509.52 | 3576 | 29.32 | 35.68 |
| 4 | baseline | 735.93 / 834.45 | 795.55 / 906.20 | 812.00 / 866.85 | 4243 | 33.65 | 44.34 |
| 4 | final6 | 450.09 / 493.08 | 489.80 / 572.91 | 493.84 / 499.47 | 3180 | 31.46 | 37.82 |
| 5 | baseline | 733.21 / 829.15 | 796.57 / 867.25 | 813.09 / 838.81 | 4296 | 31.88 | 42.55 |
| 5 | final6 | 445.18 / 486.21 | 505.77 / 612.54 | 500.78 / 520.05 | 3620 | 30.57 | 37.11 |

|阶段|五轮中位|降幅|峰值中位|TUI 中位|后台中位|
|---|---:|---:|---:|---:|---:|
| initial | 733.21→450.09 | 38.61% | 830.71→494.74 | 402.18→232.25 | 327.43→218.03 |
| scan | 792.75→489.80 | 38.22% | 860.95→565.46 | 486.24→278.20 | 309.24→216.08 |
| settled | 806.62→500.48 | 37.95% | 820.88→509.52 | 488.88→267.78 | 316.65→233.69 |

均高于 35% 下限，距 40% 分别为 1.39、1.78、2.05 个百分点。各列独立中位数不相加。累计 CPU 42.67→35.84s（降 16.01%），翻阅 33.03→29.77s（降 9.87%）；其中 TUI 翻阅 30.37→25.96s、后台 2.46→3.74s，按需费用工作延后，未跳过账本。就绪 4261→3512ms，驱动翻阅 58.77→58.40s，含固定等待与轮询的按页 p95 为 83.67→82.60ms。release34-heavy 每助手至少 8192 字节，3544 页、300/300，452.29/498.84/487.76 MiB；原始基线重型负载打不开，不用作分母。

### R34 正式交互

§18 真实 Session、FINAL_ARM=final6，ux-{baseline,final}-r34-final1..5。两遍扫描每轮各 300/300；每轮 p95（ms）如下。

|轮|产物|暖跳|冷跳|直接滚动|扫描|老化扫描|增量可见|
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | baseline | 1.19 | 34.11 | 8.67 | 7.37 | 6.56 | 22.65 |
| 1 | final6 | 1.91 | 15.86 | 7.75 | 6.02 | 4.67 | 21.97 |
| 2 | baseline | 4.63 | 24.60 | 7.64 | 7.72 | 7.19 | 22.14 |
| 2 | final6 | 2.10 | 14.26 | 7.00 | 5.36 | 4.53 | 20.88 |
| 3 | baseline | 4.40 | 30.00 | 7.95 | 7.68 | 6.59 | 19.69 |
| 3 | final6 | 3.68 | 15.64 | 7.12 | 5.41 | 4.81 | 22.11 |
| 4 | baseline | 7.08 | 35.43 | 7.75 | 7.58 | 8.39 | 21.21 |
| 4 | final6 | 2.04 | 6.78 | 7.05 | 6.01 | 5.38 | 24.34 |
| 5 | baseline | 7.99 | 26.05 | 7.37 | 7.30 | 6.34 | 23.68 |
| 5 | final6 | 1.78 | 5.95 | 7.46 | 5.95 | 4.92 | 20.73 |

首屏节点 10066→379；五轮 p95 中位分别为 4.63→2.04、30.00→14.26、7.75→7.12、7.58→5.95、6.59→4.81、22.14→21.97ms。直接滚动每轮最大值中位 11.39→10.48ms，增量可见最大值中位 24.62→24.98ms。保留个别轮次波动。

§18 同盘基线 bun script/guard/bench/opencode.ts --base 37eadd0fb --rounds 5，.temp/testing/r23-native/guard-r34-real.json：默认负载，list/open/stream/abort/continue/tools/compact/compactWarm/revert/tui 各五对，退出 0，无错误或判退。标题首绘 1998.21→2020.15ms，尾部就绪 3016.34→2025.48ms，流式输入至可见 18.58→18.09ms；滚动帧 p95 1.94→2.01ms、最大帧中位 2.98→3.71ms，流式帧 p95 2.99→2.22ms、最大帧中位 4.65→4.00ms。标题、滚动 p95 与最大帧小幅上涨，单侧 p 分别为 0.84375、0.5、0.40625；§8 同一候选隔离采集这三项均反向，正式直接滚动和扫描也下降，未发现一致性退化。原生工作帧与含分发等待的交互时延分开报告。

未测项沿用 §20；另有超容量用例的同刻访问只能证明驱逐与保护，未独立证明不同访问时间的严格 LRU 顺序。未访问真实外服账户或执行实际授权，未运行远端 CI。

### R33 历史数据（仅对应 final5，不用于 R34 放行）

### 交付范围与原始信号

- 审核 R33。Git 父级与 origin/dev1-smark 是 37eadd0fbbced4fee09a41f7f11528dc192ae3fe，应用对照是 ee6d2adab。两者的 packages、补丁与 bun.lock 一致。§15 的 22 个路径相对父级：16 个生产文件 +440/-426，5 个测试 +253/-94，另有本计划。测试用树 531efad92f95353684ae46b2d5f34de1275242e6（独立克隆 /tmp/opencode-oc-bsunas/r33-verified，写入本节前）。独立索引和工作区一致，其任务文件与主仓库暂存树逐字相同，其他内容来自父提交。单独 PowerShell 文件、GitHub 工具、配置、临时实验均不纳入任务。§18 命令与以下结果均基于实际实现；记录证据与审计不改变受测代码。
- C/test/effect/layer-node/layer-node.test.ts:40 的相同资源用例在原 compile 上预期 1 实得 2；新共享组合只保留 1，关闭后 0，独立作用域身份不同。OC/src/cli/cmd/{mcp,providers,debug/skill}.ts 的注册由 imports34.ts 在原始版本、旧候选、正式工作区和独立快照实跑 debug startup：命令模块仍注册，普通启动不再提前求值 plugin/index、skill/index、mcp/index、core/mcp/connection 和 location-services。此探针没有直接记录四个 SDK 模块；静态依赖证据见 §8，实际命令仍由 effect-cmd 装配 AppRuntime。
- T/test/cli/cmd/tui/session-message-render.test.tsx:861,936,1138 与临时跟随探针，§18 的 SLICE 命令限定 initial transcript shells、copying a selection across、expanded inline tool errors、Session follows streamed text：基线 6 通过、3 失败（全量挂载、复制漏中间、行内错误重挂后消失），候选 9 通过。原生跟随迁移用例两侧通过且能检出 §8 两种突变，未把中间版本的问题当作基线回归。全量临时 Session 探针 73 通过，覆盖跳转首帧、收起、原位换字、拖选、缩放和延迟同步。原生选区验证原只有 00/01/22/23，现 24 条齐全。导航 24 次 session.message.next，两侧同达 user 24，命令分发中位 16.89→3.37 ms（不含后续绘制）。
- 主路径在 T/src/routes/session/index.tsx:561-859,1802,2068-2074,2222-2235 管理挂载、实测与释放；原始 Sync、费用账本、插件、命令注册、正常与错误处理保持。C/src/effect/layer-node.ts:251-273 与两个构图入口只在现有 worker 的 V1 组合共享，普通构造保留原语义。移除 launcher 限堆、额外调度器、替代高亮及其新增断言。git diff HEAD -- bun.lock patches OC/test/cli/cmd/tui/opentui-streaming-runtime.test.ts 为空。没有失败后替换成功的路径。

### 构建与验证

- 授权后根目录 bun install --frozen-lockfile --ignore-scripts 成功。bun.lock SHA-256 5581afa6a7717615506446160c01af3c0b0f1c239b01e7993ef08fdfc549f5e3；OpenTUI 原补丁 779aac3030a24eac93fe62b63e9c24f9f031b2c7967cc4c58b14d6ccfafe2449，实际 index.js 为 87f0941f03d6d19782c901ba181d423f7252463739105010480e7653bb018343，index-b5dpwnes.js 为 ebc1e9f8a66ffb61b7d82ad18ac326df0bf6d519673e94eb5c0c7a19c32c53c9。独立测试依赖、主安装与原生应用一致。
- §18 原生构建 final5，Bun 1.4.4 Linux x64；16 份正式生产源码与原始补丁的 SHA-256 检查 17/17，补丁逆向、版本和语音 smoke 通过。baseline SHA-256 380d84994f376638fb490760df7d373d4a95dcd85425e868282cb46eedbf8255，final5 c3d383fb7e3bc9f76378f9c5e2aa3e9e7b71cc024dc60f9bf4d9fe063e2c4150。r23-native/runs/r33-debug-{0,1} 和 r33-cli-{0,1} 两组原生执行及 cmp 成功：文件内容和目录、1 provider/118 small 键、技能、MCP 列表及空状态、未知 provider 错误和合成环回 initialize 协议结果一致。span-real33 对照 span-base29 两主题各深浅四对字符/样式 cmp 一致。
- §18 各包 bun typecheck 通过；定向 C 24、T 164（8 快照）、OC 44（34 快照）。新版 Guard 自测 159/159、692 断言，类型检查通过。停止门禁按 22 个路径完整运行，规则及依赖选择通过；全量转交 preflight，另按下表实际在本地跑全量。干净任务树 bun run lint 检查 3621 文件，--staged 检查 21 文件，均 0 错误、0 提示。contracts 的 Schema、Protocol 通过；任务 git diff --cached --check 通过。

|完整包回归|通过|原有跳过|失败|文件|
|---|---:|---:|---:|---:|
|cli|3|0|0|1|
|core|1288|8|0|161|
|tui|762|2|0|95|
|opencode|5466|45|0|324|
|合计|7519|55|0|581|

OC 以 git ls-files 的测试清单核实没有漏测：CLI 74 文件 571/23，其他 248 文件 4725/21，session/prompt.test.ts 162/1，固定端口的 mcp/oauth-callback.test.ts 8/0。只在私有命名空间隔离主机额外登录脚本、固定端口；联网依赖用例允许网络。主工作区存在独立配置、缺失 GitHub 工具和无关生成报告，未用于全仓 lint。较早的断网依赖下载、合跑 Sharp 模块解析、标题用例超时按分组完整复验；未证明 Sharp 的进程内触发顺序。本轮先前合跑时三个 diff viewer 和四个 BlockTool 用例曾未等到首帧，另有 manual compact 触发原 3s 超时。隔离本地 HOME/XDG 后，原始与候选各三文件 15/1，完整 TUI 与整份 prompt 在原时限下通过；测试默认 /tmp/opencode/state/kv.json 仍可报 EACCES，未修改该目录；不将环境差异当作确证的唯一原因。全量记录以当前父级为准，不计其他暂存用例。

### 正式原生结果

§18 100×30 标准组，r23-native/runs/release33-{base,test}1..5。十次均 1089 页、300/300；逐轮核实 arm、二进制与负载 SHA、API 全文、两个独立 PID、阶段采样和自然回收。表中每格是全应用同时刻内存总量的中位数 / 峰值（MiB），CPU 为两个进程之和（秒）。

|轮|产物|首屏|翻阅|停留|就绪 ms|翻阅 CPU|全程 CPU|
|---|---|---|---|---|---:|---:|---:|
| 1 | baseline | 719.03 / 896.49 | 795.00 / 860.26 | 795.34 / 815.80 | 4306 | 30.98 | 41.08 |
| 1 | final5 | 451.54 / 500.34 | 498.50 / 577.17 | 501.25 / 504.30 | 3667 | 25.5 | 31.38 |
| 2 | baseline | 736.45 / 880.45 | 792.02 / 867.99 | 810.07 / 813.97 | 4336 | 30.5 | 39.39 |
| 2 | final5 | 445.34 / 513.13 | 493.05 / 557.71 | 483.00 / 485.50 | 3372 | 25.36 | 30.84 |
| 3 | baseline | 736.59 / 871.34 | 786.86 / 833.46 | 790.38 / 793.26 | 4213 | 32.14 | 41.43 |
| 3 | final5 | 453.31 / 510.69 | 488.07 / 571.11 | 481.64 / 499.55 | 3389 | 29.38 | 34.91 |
| 4 | baseline | 723.64 / 880.86 | 794.68 / 840.87 | 796.25 / 801.39 | 4216 | 30.05 | 39.43 |
| 4 | final5 | 452.25 / 515.18 | 477.44 / 537.32 | 488.79 / 499.71 | 3441 | 29.38 | 34.73 |
| 5 | baseline | 731.66 / 834.68 | 794.85 / 853.16 | 795.59 / 799.13 | 4085 | 32.37 | 41.7 |
| 5 | final5 | 441.34 / 499.01 | 484.82 / 547.88 | 482.68 / 508.89 | 3360 | 29.21 | 34.69 |

|阶段|总量中位|降幅|峰值中位|TUI 中位|后台中位|
|---|---|---|---|---|---|
| initial | 731.66→451.54 | 38.29% | 880.45→510.69 | 404.05→234.04 | 327.07→217.21 |
| scan | 794.68→488.07 | 38.58% | 853.16→557.71 | 483.35→276.63 | 308.73→215.32 |
| settled | 795.59→483 | 39.29% | 801.39→499.71 | 477.16→264.28 | 318.42→218.72 |

三个阶段分别距 40% 目标 1.71、1.42、0.71 个百分点，均过 35% 下限；独立中位数不相加。全程 CPU 41.08→34.69s（-15.56%），翻阅 30.98→29.21s（-5.71%）。TUI 翻阅 29.02→25.51s，后台 1.99→3.49s；部分费用查询随访问发生，未跳过账本。就绪 4216→3389ms，翻阅 60.69→60.40s。终端驱动每页包含固定等待和轮询，观察 p95 96.03→98.82ms。release33-heavy 每助手至少 8192 字节，3544 页、300/300，450.37/485.21/477.49 MiB；原始重型负载的资源分配失败不作收益分母。

### 交互与 Guard

§18 真实 Session 夹具，r23-cost/ux-{baseline,final}-r33-final1..5，逻辑 final 使用真实源码和 FINAL_ARM=final5；每轮预热后 10 次暖跳、等释放后 10 次冷跳、60 次直接整屏往返、两遍各 300 条、24 次流式增量。以下为每轮 p95，毫秒。

|轮|产物|暖跳|冷跳|直接滚动|扫描|老化扫描|增量可见|
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | baseline | 4.73 | 22.3 | 8.38 | 8.62 | 7.02 | 20.46 |
| 1 | final5 | 1.89 | 15.48 | 8.16 | 5.89 | 5.23 | 23.83 |
| 2 | baseline | 4.33 | 27.89 | 7.25 | 7.68 | 7.78 | 20.16 |
| 2 | final5 | 2.78 | 23.9 | 7.02 | 5.32 | 4.59 | 21.79 |
| 3 | baseline | 4.72 | 27.3 | 7.83 | 7.66 | 6.72 | 22.17 |
| 3 | final5 | 2.84 | 14.77 | 7.56 | 5.19 | 4.69 | 21.76 |
| 4 | baseline | 4.97 | 26.96 | 8.47 | 7.78 | 6.67 | 23.18 |
| 4 | final5 | 3.83 | 13.94 | 7.5 | 5.55 | 4.65 | 21.96 |
| 5 | baseline | 4.16 | 8.56 | 6.88 | 7.65 | 6.75 | 20.13 |
| 5 | final5 | 3.66 | 14.41 | 6.55 | 5.55 | 4.6 | 20.71 |

首屏节点 10066→379。五轮 p95 中位依次 4.72→2.84、26.96→14.77、7.83→7.50、7.68→5.55、6.75→4.65、20.46→21.79ms。增量到可见增加 1.33ms；T/src/context/sync.tsx:724-749 有原 16ms 合并窗。额外 FINAL_ARM=final5 bash .temp/testing/r23-cost/phases34.sh baseline 或 final 加唯一标签，两臂各五轮共 240 个增量，仅用于时序诊断。入队至合并 16.51→16.38、合并至首个含标记的提交 3.13→2.58、emit 至提交 19.40→19.07、emit 至驱动观察 20.01→19.91ms。未复现稳定的额外延迟，保留首轮差异。

未改的 bun script/guard/bench/opencode.ts --base 37eadd0fb --rounds 5 在同盘干净候选执行，默认负载、十场景各五对，.temp/testing/r23-native/guard-r33-real.json，exit 0、无 crash、无预算判退。list/open/stream/abort/continue/tools/compact/compactWarm/revert/tui 全部完成。TUI 标题首绘 2060.92→2106.37ms，尾部就绪 3257.07→2110.22ms，流式中输入至可见 19.37→21.89ms。30 次真实上翻均有移动后的原生提交；滚动帧 p95 2.20→1.84ms、每轮最大帧中位 3.80→15.39ms，流式帧 p95 2.68→2.54ms、最大帧中位 16.04→3.72ms。输入、标题和滚动最大值有上升，原预算绝对门槛分别为 16/50/16ms，单侧 p 为 0.09375/0.6875/0.21875。§8 隔离候选与最终二进制哈希相同，独立 Guard 采集的输入、最大滚动帧未同向变差；本次不把它们算作改善。直接滚动、按键分发、原生工作帧、事件到可见为四种口径。

后续项：Linux 以外未做原生整应用测量，8 KiB 基线底层限制未定位；未调用外部账户或执行实际 OAuth 授权，未推送或运行远端 CI。

## 24. Implementation Audit Record

R20 独立 implementation audit 任务 `ses_da9f44f0cffeU4WsXRsB9no8L5`，verdict：`No blocking findings` / `APPROVE — 仅批准 canonical plan R20 与本次列明的实际工作树 diff；不包含无关工作树修改、lockfile 安装噪声和未跟踪 patch 副本。`

R23：依据用户复审要求，将两次旧提交软回退至暂存区。独立实现复审 `ses_d98ed8d3dffeR3G2pN6nItJl6A`：`BLOCK`。B-01 原生发布不经过 Node launcher；B-02 测量缺独立 daemon，旧渲染程序采样前还主动回收；B-03 未访问位置跳转首帧空白；B-04 当前 revision 与旧批准不一致。清空批准。非阻塞项：完成段落原位更新仍高亮、容量测试未先验证目标已挂载、用户卡片重复判断。此前记录中的 launcher、预算、PID 和局部数字只用于历史归因。

R33 实施审计，任务 ses_d98ed8d3dffeR3G2pN6nItJl6A，追加第 1 轮，原文如下：

## Blocking findings

### B-05 压缩标记让出消息 ID 后，预挂载会触发运行时异常

- **Violated invariant:** INV-01、INV-02、INV-06。合法消息更新必须保持会话可读，驻留表只能接收有效的消息 ID。
- **Evidence class:** reachable
- **Producer and execution path:** 用户消息最初只有压缩标记，或者同时包含空正文。随后通过公开 Part 更新接口补入非空正文。TUI 原位更新 Part，正文根取得消息 ID，仍然存在的压缩标记根把自己的 ID 改为 `undefined`。新预挂载循环遍历到该根时，会调用 `mountMessage(undefined)`。
- **Source evidence:**
  - 压缩标记生产者：`packages/opencode/src/session/compaction.ts:683-702`。公开更新接口接受合法 `SessionV1.Part`，验证消息可见性与路径身份：`packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:540-550`、`handlers/session.ts:589-606`。同一用户消息同时持有 text 和 compaction 的实际夹具见 `packages/opencode/test/server/httpapi-session.test.ts:86-104,631-657`。
  - 更新发布、存储与接收：`packages/opencode/src/session/session.ts:656-664`、`packages/core/src/session/projector.ts:544-574`、`packages/core/src/storage/cold-storage.ts:213-232`、`packages/tui/src/context/sync.tsx:663-671,1155-1217,1502-1510`。
  - ID 动态转换：`packages/tui/src/routes/session/index.tsx:2045-2057,2090-2093,2170-2179`。实际编译结果 `.temp/testing/r23-cost/ux-final-r33-final1/measure.js:2000` 保留了该动态 setter。`node_modules/@opentui/solid/index.bun.js:702-705`、`node_modules/@opentui/core/index-b5dpwnes.js:146-155` 均直接写入新值。
  - `packages/tui/src/routes/session/index.tsx:692-701,712,728-737` 两处预挂载入口均未排除无 ID 根，最终在 `:655-661` 写入 Solid store。`node_modules/solid-js/store/dist/store.js:119-144,160-165,191-203` 对该参数组合会尝试向 `undefined` 合并对象。
- **Canonical-plan evidence:** §6 明确容器包含非消息子节点；§10 第 4 项要求每轮至少完成一个有效 ID 的挂载，并保证有限收敛，见 `docs/plans/tui-ten-x-memory-efficiency.md:102-104,172-174`。
- **Responsibility owner:** Session 的布局前驻留收集与挂载入口。
- **Concrete behavioral consequence:** 这次合法更新可在原生绘制提交前触发 `TypeError`，中断当前会话绘制。仅在写入函数内忽略无效 ID 还会留下无法推进的预挂载循环。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `ee6d2adab` 已有压缩标记动态 ID，见原 `session/index.tsx:2181-2183`；原驻留路径在 `:685-686` 先排除无 ID 节点。当前帧后驻留和重测也仍在 `:772,886` 排除这些节点。
- **Round basis (later rounds):** introduced by delta；同时满足 strict class 的运行时异常条件。
- **Minimal correction direction:** 在现有预挂载和拖选收集路径统一沿用有效 ID 约束，并验证压缩标记已出现后补入可见正文的动态转换。

### B-06 只增加终端高度时，新增可见区域仍可能先提交空壳

- **Violated invariant:** INV-01、INV-04。视口扩大后，首次提交的画面应包含新露出的历史正文。
- **Evidence class:** reachable
- **Producer and execution path:** 长会话已稳定贴底，旧视口上方预取一屏。保持宽度不变，将终端从例如 `80×24` 扩大到 `80×100`，新窗口超出旧驻留范围。此时根布局尺寸变化，而消息内容子树可以保持干净。预挂载使用旧视口高度完成判断并返回；正常 Yoga 布局随后扩大实际视口，ScrollBox 采用新高度贴底。
- **Source evidence:**
  - 终端 resize 更新根尺寸并请求渲染：`node_modules/@opentui/core/index-b5dpwnes.js:530-540,1469-1473,9490-9537`。应用外层直接读取终端高度：`packages/tui/src/app.tsx:1224-1227`。
  - Session 的宽度和全局重测依赖：`packages/tui/src/routes/session/index.tsx:385-418,865-892`。仅改变高度不会改变这些依赖。
  - `:717-726` 仅在 `scroll.content.getLayoutNode().isDirty()` 时提前计算根布局；`:692-701` 随即读取已计算的视口高度。根据 [Yoga 增量布局契约](https://www.yogalayout.dev/docs/advanced/incremental-layout)，修改节点会标脏自身和祖先，父约束改变时，干净的后代也可能需要重新布局。
  - 原生生命周期先于正常布局，见 `node_modules/@opentui/core/index-b5dpwnes.js:1388-1407`；ScrollBox 采用新视口几何并补偿位置，见 `node_modules/@opentui/core/index.js:10521-10543,10586-10609`。原生画面提交后才触发 `frame`，见 `index-b5dpwnes.js:9988-10012`。
- **Canonical-plan evidence:** §7 INV-04、§10 第 4 项、§18 与 §20，见 `docs/plans/tui-ten-x-memory-efficiency.md:115,172-175,258,268,276`。
- **Responsibility owner:** Session 的 `prepareViewport()` 和 `measureContent()`。
- **Concrete behavioral consequence:** 新露出的用户卡片在首张扩大后的画面中可能只有边框和占位高度，正文要等帧后驻留同步才创建。当前三处 resize 测试都只改变宽度，保持高度为 24，见 `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1037,1060,1232`，无法检出这条路径。
- **Pre-R1 baseline behavior on the same path:** 固定基线原 `session/index.tsx:2082,2313` 默认挂载全部正文，并保留 30 秒。首次打开后、30 秒内进行相同的高度扩张，新区域已有正文节点。
- **Round basis (later rounds):** introduced by delta；同时符合 strict class 的可见行为回归条件。
- **Minimal correction direction:** 让现有布局前测量覆盖决定视口尺寸的布局失效，并通过纯高度扩张的首次原生提交帧验证正文完整性。

以上两项均依据实际源码、运行时实现及可满足的输入条件判定为 `reachable`，本轮尚未取得新增动态探针的执行授权，未将其标为实测复现。

## Non-blocking findings

### NB-01 — 部分交互指标仍有上升

正式 Guard 的原始结果见 `.temp/testing/r23-native/guard-r33-real.json:1010-1122`。

| 指标 | 基线 | R33 |
|---|---:|---:|
| 标题首绘 | 2060.92 ms | 2106.37 ms |
| 尾部就绪 | 3257.07 ms | 2110.22 ms |
| 流式期间输入至可见 | 19.37 ms | 21.89 ms |
| 滚动帧 p95 | 2.20 ms | 1.84 ms |
| 滚动最大帧中位数 | 3.80 ms | 15.39 ms |
| 流式帧 p95 | 2.68 ms | 2.54 ms |
| 流式最大帧中位数 | 16.04 ms | 3.72 ms |

十个场景均完成五对测量，未触发新版 Guard 判退条件，见 `script/guard/bench/budgets.ts:33-36`、`script/guard/bench/harness.ts:359-365`。

滚动最大帧的增幅值得保留在交付报告中。当前证据支持整体改善，同时保留上述局部上涨的事实。

### NB-02 — 容量测试恢复了驱逐敏感性，但对淘汰顺序的证明有限

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1096-1111` 先访问目标并断言正文存在，再冻结时钟、跳到尾部，已经解决上轮“从未挂载也能通过”的问题。

该用例冻结同一时刻的访问时间，主要证明超过容量时会驱逐及保护可见消息。它对具有不同访问时间的候选之间是否严格按 LRU 顺序淘汰，证明仍有限。生产排序见 `packages/tui/src/routes/session/index.tsx:845-858`，本项不单独阻塞。

## Follow-up

- Linux 以外平台的整应用 RSS 尚未实测。
- 8 KiB 重型历史的原生文本缓冲分配失败，底层原因仍未确定；R33 已在该负载完成全部 300 条阅读。
- 超长重型会话跨屏拖选期间的瞬时资源占用，维持既有后续调查分类。

这些事项不新增本轮实施范围。

## Rejected speculation

- 不因 40ms 宽限本身判定退化。实际年龄驱逐、容量、选择、导航和交互恢复均有独立行为路径；本轮阻塞针对具体可达的错误。
- 不把静态创建时 `id={undefined}` 一概认定为崩溃。B-05 的依据是已有有效 ID 后的**动态转换**，实际编译结果对此有明确写入。
- 不因 `Layer.suspend` 的存在推断所有服务跨作用域共享。已核对实际 Effect v4 MemoMap、Scope、不同节点身份以及 Location 的 `Layer.fresh`。
- 不要求恢复旧 launcher 限堆、额外 Markdown 高亮分支、微任务包装器或引入另一套虚拟化算法。
- 不将独立 PowerShell 任务、GitHub 工具删除、配置修改及旧测试环境问题归入当前任务缺陷。

## Requirement and traceability coverage

### 版本与审计范围

本轮完整审查了 22 个任务路径及全部实施 hunks。

- 固定应用基线：`ee6d2adabbe4917087cdce99f6034ce46ca25e8c`。
- 当前父级及远端跟踪分支：`37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。两者之间的上游变化没有修改应用源码、依赖补丁和 `bun.lock`。
- 当前计划 blob：`1171d4b19d5bb16faed4fa73323bccfbcb60e204`。
- 当前 Session blob：`a11333f7fac277f1c2152e9375de5b55a69c2c17`。
- 隔离验证树 `531efad92f95353684ae46b2d5f34de1275242e6` 的 21 个生产及测试文件与当前暂存版本一致，计划差异限于实施状态和证据记录。
- `docs/plans/tui-ten-x-memory-efficiency.md:3-15,626-660` 确认当前计划与批准版本均为 R33。

原始用户答复日志 `/home/bsunas/.local/share/opencode/log/opencode.log:733153` 确认用户选择“约四成并精简”；`:766263` 确认追加复审授权。因此本轮采用最新选择对应的整应用验收口径。

### 上轮实施阻塞与 Revision Delta

| 上轮项 | R33 实际变化 | 当前判定 |
|---|---|---|
| B-01 发布入口绕过内存预算 | 撤销 launcher 修改及默认限堆，直接验证原生构建 | 已解决 |
| B-02 单进程 harness 冒充总内存 | 改为真实 TUI、独立 daemon 及所属子进程同步采样 | 已解决 |
| B-03 非连续跳转首帧空壳 | 增加布局前预挂载，四次直接跳转首帧均已出现目标用户正文 | 原路径已解决；另有 B-06 |
| B-04 当前版本与批准版本不一致 | 当前 R33 已有精确对应的全范围计划批准 | 已解决 |

R23–R33 的变化还包括后台组合共享范围收窄、跨屏选择、错误展开状态、真实提交帧回调、用户与助手占位估算、跟随测试迁移，以及最后撤销额外 OpenTUI 补丁。对应修订记录见计划 `:322-332`，实际差异与上述方向一致。

### 需求与生产实现映射

| 需求 | 实际执行路径与验证 | 判定 |
|---|---|---|
| INV-01 完整阅读、导航、选择复制 | Session 根、原生 PTY、跨屏拖选；`session-message-render.test.tsx:861-872,936-959` | 部分通过，B-05、B-06 阻塞 |
| INV-02 流式、样式、费用与资源释放 | 原始 Markdown、按请求账本、原位更新和交互状态；`session/index.tsx:573-577,2286-2358,3155` | 常规路径通过，B-05 阻塞 |
| INV-03 整应用内存、CPU、跳转 | 原生双进程配对、键盘与滚动实验 | 内存与 CPU 达标 |
| INV-04 首帧、重排、贴底与用户位移 | 布局前预挂载、原生位置补偿、提交帧观察 | B-06 阻塞 |
| INV-05 组合资源共享及隔离 | `layer-node.ts:251-275`、`app-node-builder-v1.ts:9-12`、资源身份测试 | 实现符合限定范围 |
| INV-06 屏外资源及预算 | 40ms、64MiB 估算容量、重测和稳定冻结；`session/index.tsx:655-892` | B-05 阻塞 |
| INV-07 命令及发布合同 | 同步命令注册、原 handler 延迟加载、四个闭合根直接编译 | 未发现新增行为回归 |

### 整应用性能核验

独立读取 `.temp/testing/r23-native/runs/release33-{base,test}1..5/result.json` 十份正式记录，重新计算各阶段中位数。

实际采样实现见 `runs/release33-test1/driver.py:144-205,242-283,314-345`，包括进程及后代发现、同刻 RSS 加总、API 身份及全文校验、从 Home 到 PageDown 的完整导航。

| 指标 | 固定基线 | R33 final5 | 降幅 |
|---|---:|---:|---:|
| 首屏总 RSS | 731.66 MiB | 451.54 MiB | **38.29%** |
| 连续翻阅总 RSS | 794.68 MiB | 488.07 MiB | **38.58%** |
| 翻阅后停留总 RSS | 795.59 MiB | 483.00 MiB | **39.29%** |
| 全程 CPU | 41.08 s | 34.69 s | **15.56%** |
| 翻阅 CPU | 30.98 s | 29.21 s | **5.71%** |

十轮均完成 300/300 条、1089 次翻页，使用一致的标准负载，TUI 和 daemon 为不同 PID。8 KiB 压力组完成 300/300 条、3544 次翻页。

三个阶段均满足 R33 §7 的约四成验收口径。真实数据也说明，按旧版一半目标衡量仍有差距。

原生构建和运行脚本见 `.temp/testing/r23-native/build-pair.sh:19-35,48-92`、`run.sh:6-27`。两侧 OpenTUI 安装文件、原补丁及构建输入哈希一致；正式候选使用 `final5`。初始 CLI 调试、技能、MCP、provider 普通错误及环回初始化的两组 `debug.json` 已直接比较一致。

计划 `:714-729` 记录的暖跳 p95 为 `4.72→2.84ms`、冷跳为 `26.96→14.77ms`、整屏滚动为 `7.83→7.50ms`。本轮核对了测量脚本和运行命令记录，未取得全部十轮原始短输出，保留为计划记录的结果。

### 测试敏感性

- `packages/core/test/effect/layer-node/layer-node.test.ts:40-62` 使用真实资源身份、Scope finalizer 和第二次独立运行，能区分原始重复获取和当前组合共享。
- `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:809-859` 通过延迟 diff、加入原同步请求和推进 50ms，观察 0/1/3 行距离的实际跟随行为；原生几何测试保留在 `packages/tui/test/routes/session/session-viewport-follow.test.ts:5-67`。
- 跨屏复制测试在鼠标释放时读取选区，并逐项比较 24 条用户标记；行内错误测试实际离开并释放正文后再访问，见 `session-message-render.test.tsx:936-959,1138-1160`。
- 已读取实际探针输出 `tool_26e96b1c3001UOLVoNXdvZlxi9:1-35`，73 项通过，包括四跳首帧、选择、追加、四种工具收起场景和 30 次上翻。
- 现有 compaction 测试 `packages/tui/test/routes/session/auto-review-render.test.tsx:270-305` 只检查静态压缩标记与滚动条；现有 resize 测试保持终端高度不变。两者分别遗漏 B-05 和 B-06 的状态转换。

## Primary-path and fallback verdict

本轮生产差异保持了单一主路径：

1. **CLI** 继续同步注册原有命令，只推迟实际 handler 使用的重型模块。`packages/opencode/src/index.ts:108-166`、`src/cli/effect-cmd.ts:69-96` 保留原参数解析、运行时和错误处理。
2. **后台服务图** 继续由同一个 `LayerNode.compile` 构造。仅已有 worker 角色的 V1 组合进入共享模式；普通构造保持 local。Location 的独立构建仍使用 `Layer.fresh`，见 `packages/core/src/location-services.ts:90-110`。
3. **Session** 保留常驻消息根和唯一正文 owner，在同一驻留表完成预挂载、帧后观察、稳定冻结与重测。Sync、原生 ScrollBox、原始 Markdown 和请求账本各自保持原有职责。

新增替代成功路径为 **0**，新增产品诊断分支为 **0**。没有发现失败后改用另一种解析器、数据源、启动器或渲染算法的情况。

B-05、B-06 均可在现有 Session 主路径解决。无需额外渲染器、第二套缓存或恢复调度器。

## Code quality verdict

**当前实现尚未通过发布质量门槛。**

实际生产差异为 16 个文件，`+440/-426`；5 个测试文件，`+253/-94`。Session 单文件 `+382/-378`，包含大量 JSX 迁移及原驻留函数拆分。

逆向核对后的复杂度判断：

- **值得保留：** 按需创建正文、复用现有交互状态、统一挂载记账、局部消息 ID 集合、限定作用域的组合共享、按命令延迟加载。
- **有明确必要性：** `debug/location.ts:5-12` 合并多个命令重复的 Location 提供逻辑；`AssistantContent` 隔离可释放的重派生和正文生命周期。两者都有实际消费者。
- **已经精简：** launcher 限堆、微任务包装器、额外 Markdown 补丁和相应测试均已撤出。原依赖、原生调度、命令注册与数据协议保留。
- **仍需纠正：** 预挂载对有效根身份及本帧布局的判断不完整。修正范围应留在上述两个边界。

本轮只读 Git 检查通过：22 个任务文件的 `git diff --cached --check` 通过，暂存内容与对应工作树内容一致。

完整 TUI 原始输出 `tool_26ec1b8ef0015Um8IaXMurwRDu:613-617` 已确认 `762 pass / 2 skip / 0 fail`。计划 §23 记录全包 `7519 pass / 55 skip / 0 fail`，并记录 typecheck、lint、contracts、Guard 自测通过；本轮核对了命令调用记录及独立验证树，未独立取得每项完整 stdout，未重新运行非 Git 命令。

## Release verdict

**BLOCK — canonical plan R33 对应的当前 22 个任务文件实施差异。**

上轮四个实施阻塞已解决，整应用内存与 CPU 收益有真实原生测量支持。当前仍有两个相对固定基线新增的行为回归：

- **B-05：** 压缩标记动态让出 ID 后，预挂载路径可触发运行时异常。
- **B-06：** 纯高度扩张时，新增可见区域可能在首帧缺少正文。

修订这两个现有路径后，按政策重新进行完整范围审计。当前不得标记 `verified` 或创建最终任务提交；独立 PowerShell 暂存内容及其他无关工作树修改继续保持隔离。

R34 全范围实施复审，任务 ses_d98ed8d3dffeR3G2pN6nItJl6A，追加第 2 轮，原文如下：

## Blocking findings

No blocking findings.

R33 的 B-05、B-06 均已在 R34 的实际生产代码中修正。本轮全范围复审未发现新的阻塞性实现缺陷。部分强制验证结果仍待独立核实，发布判定见末节。

## Non-blocking findings

### NB-01 — 正式 Guard 仍有少量交互指标上涨

已直接读取 `.temp/testing/r23-native/guard-r34-real.json:1009-1123`，十个场景各完成五对测量，均无错误和预算判退。

| 指标 | 基线 | R34 | 变化 |
|---|---:|---:|---:|
| 标题首绘 | 1998.21 ms | 2020.15 ms | +21.94 ms |
| 尾部就绪 | 3016.34 ms | 2025.48 ms | −990.86 ms |
| 流式输入至可见 | 18.58 ms | 18.09 ms | −0.49 ms |
| 滚动帧 p95 | 1.94 ms | 2.01 ms | +0.07 ms |
| 滚动最大帧中位数 | 2.98 ms | 3.71 ms | +0.73 ms |
| 流式帧 p95 | 2.99 ms | 2.22 ms | −0.77 ms |
| 流式最大帧中位数 | 4.65 ms | 4.00 ms | −0.65 ms |

上涨项未触发 `script/guard/bench/budgets.ts:33-36` 和 `script/guard/bench/harness.ts:359-365` 的判退条件。相同候选的隔离测量中，标题和两个滚动指标均向相反方向变化。

R34 已在计划 `:899-901` 单列这些数据。维持非阻塞分类，无需为此增加生产逻辑。

### NB-02 — 容量测试对严格 LRU 顺序的证明仍有限

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1095-1111` 确认了实际挂载、超容量驱逐和可见消息保护，但冻结时钟让多个候选具有相同的访问时间。

生产排序仍位于 `packages/tui/src/routes/session/index.tsx:845-858`。这是上轮已记录的测试证据边界，R34 未改变该路径，维持非阻塞分类。

## Follow-up

- Linux 以外平台的整应用内存降幅。
- 8 KiB 重型历史在原始基线上的原生文本缓冲分配失败原因。
- 超长重型会话跨屏拖选时的瞬时资源峰值。

以上事项沿用已有分类，不扩大 R34 的生产修改范围。

## Rejected speculation

- 不要求在 `mountMessage()` 内再次判空。R34 已在缺失 ID 收集和拖选收集阶段排除无 ID 根。
- 不要求新增高度监听器、补绘计时器或第二套位置补偿。根布局脏位已提供现有布局需要的失效信号。
- 不因 40ms 宽限本身判定交互退化。实际驻留、选择、跳转、预算和释放均有对应验证路径。
- 不将 `Layer.suspend` 认定为跨作用域的永久缓存。实际 Effect 实现仍受 MemoMap 和 Scope 生命周期约束。
- 不要求恢复 launcher 限堆、额外 Markdown 补丁或微任务包装器。
- 不将并行 PowerShell 工作、其他配置修改以及后续远端存储归档提交混入本次审计。

## Requirement and traceability coverage

### 1. 精确版本与完整差异

已重新检查全部 22 个任务文件，以及相对固定应用基线的全部代码和测试 hunks。

| 项目 | 实际核验结果 |
|---|---|
| Canonical plan | `docs/plans/tui-ten-x-memory-efficiency.md` |
| 当前及获批版本 | R34 |
| 当前计划 blob | `22fb8083982514c7178690b1e93b27863a2c1bd7` |
| 当前 Session blob | `d068de908deb6e014dc50bcba3aacfc00617b12f` |
| 固定应用基线 | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 实际提交父级 | `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` |
| 隔离验证树 | `358bfef077bf127c703c1cee0fd4e03af3c9ba71` |
| 生产代码 | 16 个文件，+440/−426 |
| 测试代码 | 5 个文件，+253/−94 |
| 计划文档 | 1 个文件 |

R34 的精确计划批准见 `docs/plans/tui-ten-x-memory-efficiency.md:673-677,819-831`。独立验证树的 21 个生产及测试文件与当前暂存版本逐一匹配；批准后文档仅更新状态及实施证据。

当前 `origin/dev1-smark` 已前进到 `244ba1345`，新增两次存储归档提交。只读 Git 检查确认，这两次提交未修改本任务的 22 个路径及指定的 Guard 规则。本轮判定严格限定在当前父级 `37eadd0fb` 和实际暂存差异。

### 2. R33 阻塞项复核

**B-05 已解决：压缩标记动态让出 ID。**

原生产链仍可达：合法 Part 更新经 `packages/tui/src/context/sync.tsx:1155-1217` 进入当前会话，正文根取得消息 ID，原压缩标记让出 ID，见 `packages/tui/src/routes/session/index.tsx:2090-2098,2170-2179`。

R34 实际修正：

- `session/index.tsx:712`：拖选预挂载只处理有 ID 的根。
- `session/index.tsx:735`：视口缺失集合只收集有 ID 的根。

两处与帧后驻留和重测的 `:772,886` 保持一致。无 ID 标记继续参与几何定位和锚定，同时退出挂载集合，原来的异常路径和无法推进的收集循环均已消除。

`.temp/testing/r23-cost/edges35.txt:2-20` 实际覆盖普通更新与拖选中更新，检查前文、正文、压缩标记和 ID 转移。

**B-06 已解决：纯高度扩张使用旧视口几何。**

`packages/tui/src/routes/session/index.tsx:725` 现在使用根布局脏位决定是否提前计算 Yoga 布局。它覆盖了内容子树保持干净、根尺寸改变的原始场景。

原生生命周期及最终位置补偿依然分别由 `node_modules/@opentui/core/index-b5dpwnes.js:1388-1407` 和 `node_modules/@opentui/core/index.js:10586-10609` 控制。

`.temp/testing/r23-cost/edges35.txt:21-40` 已加强验证：保持宽度 80 列，高度从 24 增至 100，贴底及离底两种位置分别比较首张增高画面、稳定画面与全部 24 条有序输入。

两项修正均直接针对首次错误判断，没有引入新状态。已核对这些探针的实际实现、正式源码加载方式及调用记录；四项探针的完整原始执行结果仍需独立确认。

### 3. 完整需求覆盖

| 不变量 | 生产路径与验证 | 审计结论 |
|---|---|---|
| INV-01 完整阅读、导航、选择复制 | 常驻消息根、布局前挂载、跨屏拖选、原生 PTY 及 API 校验 | 实现覆盖；300 条原生阅读已核实 |
| INV-02 流式、样式、错误、费用 | 原始 Markdown、真实 delta、请求账本、Session 交互状态 | 实现覆盖；四组主题捕获一致 |
| INV-03 整应用内存与 CPU | 原生 TUI、独立 daemon 及所属子进程配对测量 | 已独立复算达标 |
| INV-04 首帧、锚定、跟随 | 根布局预读、ScrollBox 原生补偿、提交帧观察 | B-06 已修正；探针结果待核实 |
| INV-05 服务图共享和隔离 | worker V1 限定、同图 MemoMap、Location fresh、资源释放测试 | 实现符合限定范围 |
| INV-06 屏外资源及预算 | 有效 ID、统一挂载记账、稳定冻结与分批重测 | B-05 已修正 |
| INV-07 命令与交付合同 | 同步注册、原 handler 延迟导入、闭合根直接编译 | 原生命令对照一致 |
| 精准精简、一次提交 | 已撤销过度修改，隔离任务路径 | 范围符合要求，尚未提交 |

### 4. 正式整应用性能

已直接读取并重新计算 `.temp/testing/r23-native/runs/release34-{base,test}1..5/result.json` 十份正式测量记录，另检查 `release34-heavy/result.json`。

同时核对了：

- `runs/release34-base1/driver.py:144-205` 的进程发现、同刻 RSS 加总及 CPU 采样。
- `:242-283` 的原生启动、独立 PID、项目身份及完整 300 条 API 正文校验。
- `:314-345` 的首屏、Home、PageDown、完整覆盖及停留阶段。
- 十一份实际运行保存的 `driver.py` 与已审查的测量实现一致。

正式候选 `final6` 的二进制 SHA-256 为 `d064c79459df1bee1c8b331e1bf160a611b8f96df685c6be5964e3d402e9295a`，与各轮记录及构建清单一致。

| 指标 | 固定基线 | R34 final6 | 降幅 |
|---|---:|---:|---:|
| 首屏总 RSS | 733.21 MiB | 450.09 MiB | **38.61%** |
| 连续翻阅总 RSS | 792.75 MiB | 489.80 MiB | **38.22%** |
| 翻阅后停留总 RSS | 806.62 MiB | 500.48 MiB | **37.95%** |
| 首屏峰值中位数 | 830.71 MiB | 494.74 MiB | 40.44% |
| 翻阅峰值中位数 | 860.95 MiB | 565.46 MiB | 34.32% |
| 停留峰值中位数 | 820.88 MiB | 509.52 MiB | 37.93% |
| 全程 CPU | 42.67 s | 35.84 s | **16.01%** |
| 翻阅 CPU | 33.03 s | 29.77 s | **9.87%** |
| 就绪时间 | 4261 ms | 3512 ms | **17.57%** |

标准组十轮全部完成 **300/300 条、1089 次翻页**。8 KiB 压力组完成 **300/300 条、3544 次翻页**。

翻阅时 TUI CPU 从 30.37s 降至 25.96s，后台 CPU 从 2.46s 增至 3.74s，合计仍下降。

三个正式 RSS 阶段均超过 R34 §7 规定的 35% 下限，满足已独立核实的用户“约四成并精简”选择。

### 5. 样式与命令行为

已通过只读 Git 比较四组完整 `capture.json`：

- OpenCode 深色、浅色。
- Nord 深色、浅色。

`.temp/testing/r23-cost/span-base29-*` 与 `span-real34-*` 四组差异均为空。

`r34-debug-{0,1}/debug.json`、`r34-cli-{0,1}/debug.json` 也分别一致，包括文件正文、目录、v2 模型数据、技能、MCP 空状态、未知 provider 普通错误和合成环回初始化。对应命令记录明确调用 `baseline` 和 `final6` 两份原生产物。

计划 `:884-901` 记录的暖跳、冷跳及直接滚动 p95 中位分别为 `4.63→2.04ms`、`30.00→14.26ms`、`7.75→7.12ms`。已核对十次运行命令、测量脚本以及实际编译后的 R34 路径，未独立取得全部短输出，以上延迟值保留为计划记录结果。

## Primary-path and fallback verdict

**单一主路径符合要求。**

- Session 使用同一份驻留表管理预挂载、帧后观察、释放与重测。ScrollBox 保留最终位置补偿权。
- Sync 持有原始消息和 Part 数据，费用仍来自原请求级权威账本，见 `packages/tui/src/routes/session/request-usage.ts:23-48`。
- `packages/core/src/effect/layer-node.ts:251-275` 保留原依赖编译与替换路径，只有明确共享的非叶组合进入 Effect 原生 MemoMap。
- `packages/opencode/src/effect/app-node-builder-v1.ts:9-12` 将共享限定在既有 worker 角色。`packages/core/src/location-services.ts:90-116` 保持独立 Location 生命周期。
- CLI 同步注册及原有错误传播不变，见 `packages/opencode/src/index.ts:108-166`、`src/cli/effect-cmd.ts:69-96`。

新增替代成功路径为 **0**，新增产品诊断分支为 **0**。已确认旧 launcher、额外限堆、替代高亮及微任务包装器相对固定基线均无残留差异。

## Code quality verdict

**代码质量及复杂度审查通过，强制验证证据尚未全部核实。**

本轮相对 R33 的生产变化只有三个条件表达式，全部位于 `packages/tui/src/routes/session/index.tsx:712,725,735`。

没有增加生产文件、配置、缓存、计时器、额外渲染算法或恢复分支。两处 ID 资格判断分别保护不同的收集入口，根布局判断复用现有计算。撤销这些变化会重新暴露上轮确认的回归，保留它们符合精准精简要求。

完整差异中的新增生产概念均可追溯到当前需求。未发现新增类型逃逸、无调用者的 helper、测试专用生产接口或未授权兼容路径。

### 机械验证状态

| 检查 | 独立核验状态 |
|---|---|
| 22 路径 `git diff --cached --check` | 通过 |
| 任务工作树与暂存内容一致 | 通过 |
| 独立验证树及生产、测试 blob 身份 | 通过 |
| 原生五轮及压力组 | 通过 |
| 新版 Guard 十场景五对基准 | 通过 |
| 四组主题及两组 CLI 对照 | 通过 |
| 完整 TUI 回归 | 762 pass、2 skip、0 fail，已读取原始输出 |
| 四项 R34 边界探针及全部 77 项探针 | 已核对实现与执行记录，原始结果待核实 |
| Gate、分包 typecheck、lint、Guard 自测及其余全包回归 | 已核对命令调用和隔离树，最终退出结果待核实 |

完整 TUI 原始输出见 `tool_26f4efbcb0015XlFTRHD6AO5V0:613-617`。

计划 `:844-855` 记录全包合计 7519 pass、55 skip、0 fail。实际调用记录见 `opencode.log:902713-902719,902973-902987,905912-905915,907307,912204,912752`。

其中 `packages/opencode/src/session/tools.ts:40-59` 的工具完成日志只记录工具调用状态，不保存命令退出码；实际退出码位于 `packages/opencode/src/tool/shell.ts:795-816` 的结果元数据。因此，单凭这些调用日志无法独立确认全部命令通过。

## Release verdict

**BLOCK — 仅限强制验证结果尚待独立核实。**

R34 的生产实现及测试差异未发现阻塞性缺陷。B-01 至 B-06 均已解决，正式整应用内存和 CPU 达标，当前无需继续调整生产设计。

依据 `.opencode/policy/first-principles-engineering.md:574-577,610-621`，最终放行仍须确认全部适用强制检查已运行并通过。本轮已请求原始验证结果路径或只读查询授权，尚未取得。

**剩余工作是核实验证结果，保持当前 22 个任务文件不变。** 目前不要求新增生产代码、修改验收标准或重新设计 R34。获得对应结果后，才能对这份精确差异签发最终 `APPROVE`。

R34 同一差异的机械验证证据复议，任务 ses_d98ed8d3dffeR3G2pN6nItJl6A，完整范围，最终结论原文如下：

## Blocking findings

No blocking findings.

本轮 R34 全范围实施复审通过。上轮唯一尚未满足的发布条件是机械验证结果的独立核实，本轮已取得对应执行结果、原始输出和验证树，并完成交叉检查。

## Non-blocking findings

### NB-01 — 部分交互指标仍有小幅上涨

正式 Guard 原始报告 `.temp/testing/r23-native/guard-r34-real.json:1009-1123` 显示：

| 指标 | 基线 | R34 |
|---|---:|---:|
| 标题首绘 | 1998.21 ms | 2020.15 ms |
| 尾部就绪 | 3016.34 ms | 2025.48 ms |
| 流式输入至可见 | 18.58 ms | 18.09 ms |
| 滚动帧 p95 | 1.94 ms | 2.01 ms |
| 滚动最大帧中位数 | 2.98 ms | 3.71 ms |
| 流式帧 p95 | 2.99 ms | 2.22 ms |
| 流式最大帧中位数 | 4.65 ms | 4.00 ms |

上涨项均未触发 `script/guard/bench/budgets.ts:33-36`、`script/guard/bench/harness.ts:359-365` 的退化判定。正式五轮直接滚动、普通扫描、老化扫描和冷热跳转均有改善。

维持非阻塞分类，保留原始指标即可。

### NB-02 — 容量测试对严格 LRU 顺序的证明有限

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1095-1111` 已验证实际挂载、超容量驱逐及可见消息保护，但同一冻结时钟下的多个候选具有相同访问时间。

生产排序逻辑位于 `packages/tui/src/routes/session/index.tsx:845-858`。本轮未改变该路径，维持此前的非阻塞分类。

## Follow-up

- Linux 以外平台的整应用内存实测。
- 原始基线在 8 KiB 重型历史上的原生文本缓冲分配失败原因。
- 超长重型会话跨屏拖选期间的瞬时资源峰值。

上述事项维持原有分类，不扩大当前实施范围。

## Rejected speculation

- 不在挂载函数内部增加重复判空、循环次数限制或备用渲染路径。R34 已直接修正两个缺失 ID 的收集入口。
- 不为高度变化增加独立监听器、计时器或额外补绘机制。已有根布局脏位足以覆盖实际场景。
- 不恢复额外 Markdown 高亮分支、launcher 限堆和微任务包装器。
- 不将 Guard 自测内故意失败的反例、daemon 启动失败模拟及已通过原时限复验的偶发超时认定为当前生产回归。
- 不把并行 PowerShell 工作、其他配置修改或后续远端存储归档提交纳入本次实施差异。

## Requirement and traceability coverage

### 1. 精确版本和实施范围

已重新核对全部 22 个任务路径、当前计划与实际实施差异。21 个代码及测试文件的 **79 个 diff hunks** 均与上一轮审查的 R34 内容一致。

| 核验项 | 结果 |
|---|---|
| Canonical plan | `docs/plans/tui-ten-x-memory-efficiency.md` |
| 当前版本 / 获批版本 | R34 / R34 |
| 计划 blob | `22fb8083982514c7178690b1e93b27863a2c1bd7` |
| Session blob | `d068de908deb6e014dc50bcba3aacfc00617b12f` |
| 固定应用基线 | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| 实际任务父级 | `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` |
| 隔离验证树 | `358bfef077bf127c703c1cee0fd4e03af3c9ba71` |
| 生产代码 | 16 个文件，+440/−426 |
| 测试代码 | 5 个文件，+253/−94 |
| 计划文档 | 1 个文件 |

当前 21 个生产及测试文件与隔离验证树逐一匹配，任务路径没有未暂存差异。计划文档与上轮审计版本一致。

当前远端跟踪分支为 `244ba1345`，新增两次存储归档提交，未修改本次任务路径及指定 Guard 规则。本轮批准范围限定在上述实际受测父级和差异。

### 2. 历史阻塞项复核

| 编号 | 原问题 | 当前结论 |
|---|---|---|
| B-01 | 原生发布绕过 launcher 内存预算 | 已撤销 launcher 改造，使用原生交付路径验证 |
| B-02 | 单进程测量冒充整应用内存 | 已使用真实 TUI、独立 daemon 及所属子进程采样 |
| B-03 | 非连续跳转首帧空壳 | 布局前预挂载，四次直接跳转首帧验证通过 |
| B-04 | 当前计划与批准版本不一致 | R34 精确版本批准有效 |
| B-05 | 压缩标记让出 ID 后预挂载异常 | 两处收集入口已修正，普通和拖选场景通过 |
| B-06 | 纯高度扩张首帧缺少正文 | 根布局脏位修正，贴底和离底场景通过 |

**B-05、B-06 现已取得直接的红绿对照证据。**

`packages/tui/src/routes/session/index.tsx:712,725,735` 的三个条件替换与获批方案一致。实际探针见 `.temp/testing/r23-cost/edges35.txt:2-40`，执行结果见 `r34-edges35.json:2-25`、`r34-probes-stdout35.log:1-31`。

| 行为探针 | 固定基线 | R33 | R34 |
|---|---|---|---|
| 普通标记 ID 转移 | 通过 | TypeError | 通过 |
| 拖选中标记 ID 转移 | 通过 | TypeError | 通过 |
| 贴底纯增高首帧 | 24/24 | 11/24 | 24/24 |
| 离底纯增高首帧 | 24/24 | 22/24 | 24/24 |

本轮同时确认了首帧和稳定帧的全部 24 条正文顺序。原生根脏、内容子树未脏的实际状态也出现在探针输出中。

全部 Session 及临时探针 **77 项通过、914 个断言、0 失败**，见 `r34-probes-stdout35.log:33-85`。

### 3. 整应用内存及 CPU

重新读取 `.temp/testing/r23-native/runs/release34-{base,test}1..5/result.json`，核对实际二进制、负载哈希、独立进程身份、自然回收、全文校验和导航结果，并重新计算中位数。

| 指标 | 固定基线 | R34 final6 | 降幅 |
|---|---:|---:|---:|
| 首屏总 RSS | 733.21 MiB | 450.09 MiB | **38.61%** |
| 连续翻阅总 RSS | 792.75 MiB | 489.80 MiB | **38.22%** |
| 翻阅后停留总 RSS | 806.62 MiB | 500.48 MiB | **37.95%** |
| 全程 CPU | 42.67 s | 35.84 s | **16.01%** |
| 翻阅 CPU | 33.03 s | 29.77 s | **9.87%** |
| 就绪时间 | 4261 ms | 3512 ms | **17.57%** |

标准组十轮全部完成 **300/300 条、1089 次翻页**。8 KiB 压力组完成 **300/300 条、3544 次翻页**。

三个阶段均满足 R34 §7 的约四成目标及 35% 下限。原始用户选择已通过 `opencode.log:733153` 独立核实。

### 4. 交互延迟和操作体验

本轮已取得 `.temp/testing/r23-cost/r34-ux35.json:1-1422` 中全部十次测量对象，重新计算五轮 p95 中位数。

| 指标 | 基线 | R34 | 变化 |
|---|---:|---:|---:|
| 暖跳 | 4.63 ms | 2.04 ms | −56.0% |
| 冷跳 | 30.00 ms | 14.26 ms | −52.5% |
| 直接整屏滚动 | 7.75 ms | 7.12 ms | −8.1% |
| 普通扫描 | 7.58 ms | 5.95 ms | −21.5% |
| 老化扫描 | 6.59 ms | 4.81 ms | −27.0% |
| 流式增量可见 | 22.14 ms | 21.97 ms | −0.8% |
| 首屏渲染节点 | 10,066 | 379 | −96.2% |

每轮普通及老化扫描均覆盖 300 条。24 次 `session.message.next` 两侧到达相同的 `user 24`，命令分发中位数由 15.38ms 降至 2.72ms，见 `r34-edges35.json:39-55`。

四组 OpenCode/Nord 深浅主题的完整 `capture.json` 已重新比较，差异均为空。两组原生 CLI `debug.json` 对照同样一致。

### 5. 正反向需求映射

| 不变量 | 实现及验证 | 判定 |
|---|---|---|
| INV-01 完整阅读、导航及复制 | 消息根、预挂载、原生 300 条导航、跨屏选择 | 通过 |
| INV-02 流式、主题、费用、错误状态 | 原始 Markdown、请求账本、真实 delta、交互恢复 | 通过 |
| INV-03 整应用内存、CPU、跳转 | 原生配对数据与独立交互测量 | 通过 |
| INV-04 首帧、锚定、贴底 | 根布局预读、原生位置补偿、提交帧观察 | 通过 |
| INV-05 资源共享及隔离 | worker V1、MemoMap、Scope、Location fresh | 通过 |
| INV-06 驻留、容量与释放 | 有效 ID、统一记账、稳定冻结、分批重测 | 通过 |
| INV-07 命令与交付合同 | 同步注册、延迟求值、闭合根编译、原生命令 | 通过 |

新增生产概念均能追溯到上述需求。未发现超出批准方案的生产改动。

## Primary-path and fallback verdict

**通过。**

- Session 维持唯一驻留表和正文创建路径；根布局提供当帧几何，ScrollBox 继续拥有最终位置补偿。见 `packages/tui/src/routes/session/index.tsx:655-860`。
- Sync 保有完整消息数据，费用由原请求级账本提供。见 `packages/tui/src/routes/session/request-usage.ts:23-48`。
- `packages/core/src/effect/layer-node.ts:251-275` 保留原依赖编译、节点身份、替换和同步校验；只有明确共享的非叶组合复用 Effect MemoMap。
- `packages/opencode/src/effect/app-node-builder-v1.ts:9-12` 将共享限定在既有 worker 角色，Location 保留 `Layer.fresh`。
- CLI 保持同步命令注册、原 handler 及错误传播合同，仅推迟实际服务模块的求值。

新增替代成功路径 **0**，新增产品诊断分支 **0**。

原 launcher 限堆、额外高亮补丁、微任务包装器及对应测试差异均已确认撤出。

## Code quality verdict

**通过。**

R34 相对 R33 只替换了三个条件，没有新增生产文件、缓存、计时器、配置或替代算法。两处有效 ID 判断分别保护必需的收集入口，根布局检查直接复用原生失效信号。实现的复杂度与已验证收益相称。

### 强制机械验证

本轮已直接核实此前缺失的退出状态及执行输出。

| 检查 | 核验结果 |
|---|---|
| Core、TUI、opencode、Guard 类型检查 | 四项退出码均为 0 |
| Guard 自测 | 159 pass、692 个断言、0 fail |
| 全仓 lint | 3621 个文件，0 错误、0 提示 |
| 暂存区检查 | 21 个代码文件，0 错误、0 提示 |
| Gate stop | 完整 22 路径，选测及规则通过 |
| Gate contracts | Schema、Protocol 通过 |
| 定向测试 | Core 24、TUI 164、opencode 44，全部通过 |
| Guard 性能基准 | 十场景各五对，退出码 0，无判退 |
| 原生构建 | 退出码 0，17/17 输入校验通过 |
| 原生 smoke | 版本及语音 worker 通过 |
| Git 差异检查 | 通过，所有任务路径与暂存版本一致 |

证据见 `.temp/testing/r23-cost/r34-gate35.json:1-167`、`r34-checks-stdout35.log:1-112`、`r34-identity35.json:1-163`。

已交叉比较原始构建输出 `tool_26f241c78001Py4UzBHIGCdtxo`、基准输出 `tool_26f633e4b001jtTBhWG8TXLg31` 与保存的命令结果，末段一致。

### 全包回归

| 包 | 通过 | 跳过 | 失败 | 文件 |
|---|---:|---:|---:|---:|
| CLI | 3 | 0 | 0 | 1 |
| Core | 1288 | 8 | 0 | 161 |
| TUI | 762 | 2 | 0 | 95 |
| opencode | 5466 | 45 | 0 | 324 |
| **合计** | **7519** | **55** | **0** | **581** |

数据已从 `r34-packages35.json:2-66` 的独立运行结果重新加总。opencode 四个分组的 74、1、248、1 个测试文件合并后，与隔离验证树实际跟踪的 324 个测试文件逐路径相同，无遗漏或重复计数。

另核实了三类容易误判的输出：

- Guard 日志里的 `value`、`auth` 失败来自故意构造的反例，见 `script/guard/test/selection.test.ts:238-263,325-360`。
- daemon 退出码 132 是 `packages/opencode/test/cli/tui/thread.test.ts:641-674`  explicitly 验证的错误场景。
- `prompt.test.ts` 首次运行确有一项 3000ms 超时。随后筛选组 19 项通过，同一完整文件复验为 162 pass、1 skip、0 fail。原测试文件及生产 Session 实现与父级一致，未放宽测试时限。见 `r34-packages35.json:44-66`。

本轮通过只读 Git、源码、原始执行记录和测量对象完成验证，未修改工作区或重新执行非 Git 命令。

## Release verdict

**APPROVE — 仅批准 canonical plan R34 与本轮核验的完整 22 个任务路径实施差异，实际父级为 `37eadd0fbbced4fee09a41f7f11528dc192ae3fe`。**

上轮尚未核实的机械验证结果现已确认。B-01 至 B-06 均已解决，整应用内存、CPU、完整阅读、交互体验及新版 Guard 验收通过。

可以记录本轮完整实施审计结果并将 R34 标记为 `verified`。最终按用户要求只创建一次任务提交，保留其他暂存及未暂存工作。此次批准不覆盖后续远端存储归档变更或任何新的实质性实施差异。

R35 独立全范围实施复审，任务 ses_d98ed8d3dffeR3G2pN6nItJl6A，原文如下：

## Blocking findings

No blocking findings.

本轮 R35 全范围实施审计通过。两份独立验证树与主工作区的 22 个任务文件逐一匹配，快速往返退化已经修复，整应用内存、CPU、完整阅读、隔离终端测试、逐文件行长和新版 Gate/Guard 均满足验收要求。

## Non-blocking findings

### NB-01 — 实际快速往返仍有少量额外延迟

根据 `.temp/testing/tui-qa-6f6b2c9/r35-now-{1,2,3}-{base,final35head}/latency.json` 的原始测量对象重新统计：

| 操作 | 基线中位数 / p95 | R35 中位数 / p95 | 中位数变化 |
|---|---:|---:|---:|
| Home | 8.97 / 26.98 ms | 11.73 / 27.69 ms | +2.76 ms |
| 普通 End | 9.31 / 23.81 ms | 12.26 / 26.39 ms | +2.95 ms |
| 长末条 End | 10.18 / 25.06 ms | 11.04 / 24.25 ms | +0.86 ms |

原 40ms 版本普通及长末条 End 中位数分别达到 46.98、48.27ms，R35 已消除主要重建开销。

三组中位数增量均小于 16ms，合并 p95 均低于 50ms，满足 `docs/plans/tui-ten-x-memory-efficiency.md:403-410`。建议交付时保留实测差异，避免将所有跳转概括为提速。

### NB-02 — 滚动和流式最大帧仍有波动

正式 Guard 当前父级报告 `.temp/testing/r23-native/guard-r35-head.json:1009-1123` 显示：

| 指标 | 基线 | R35 |
|---|---:|---:|
| 首绘 | 1858.18 ms | 1788.19 ms |
| 尾部就绪 | 2928.60 ms | 1887.10 ms |
| 输入至可见 | 17.89 ms | 18.35 ms |
| 滚动帧 p95 | 2.01 ms | 2.01 ms |
| 滚动最大帧中位数 | 2.75 ms | 15.23 ms |
| 流式帧 p95 | 2.93 ms | 2.84 ms |
| 流式最大帧中位数 | 4.28 ms | 7.37 ms |

批准父级首次正式运行的流式最大帧中位数由 4.63ms 上升至 19.20ms，同树单独复测为 4.45→3.98ms。

另有正式渲染夹具两轮直接滚动 p95 达到 34.00、48.69ms。五轮 p95 中位数仍由 7.65ms 降至 6.94ms。

已经核对原始报告、实际命令输出及 `script/guard/bench/budgets.ts:33-36`、`script/guard/bench/harness.ts:359-365`。两份完整基准与单独复测均未触发退化判定。保留波动记录，不增加额外调度或补绘逻辑。

### NB-03 — 容量测试对严格 LRU 顺序的证明仍有限

`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:1095-1111` 使用冻结时钟，能够验证实际挂载、超容量驱逐和可见内容保护，多个候选的访问时间可能相同。

生产排序仍由 `packages/tui/src/routes/session/index.tsx:845-858` 负责。R35 未修改排序路径，维持此前非阻塞分类。

### NB-04 — 方案批准时的 HEAD 与实际交付父级不同

`docs/plans/tui-ten-x-memory-efficiency.md:445,1145` 记录的 HEAD 为 `85e36a6f6`，实际主仓库 HEAD 为 `d3eed3b8a`。

只读 Git 复核确认：

- 原 Shell 提交 `290c677c5` 与重放后的 `85e36a6f6` 经 `git range-diff` 判为相等。
- 后续 `85e36a6f6→d3eed3b8a` 仅涉及独立 Shell 计划、两个测试文件和 `packages/core/src/process.ts:85-90`。
- 生产差异将参数长度三元表达式改为空参数提前返回，执行语义相同。
- 22 个任务路径、Guard、依赖和补丁没有随该父级变化。
- 当前父级已经独立重新构建，完成原生测量、交互检查、Guard 及全包回归。

这一外部变化已记录在计划 `:1166-1177`。实际交付满足用户保留 Shell 提交、撤回 TUI 到未暂存工作区的要求。

按政策的再审及记录差异规则，归类为非阻塞的仓库身份变化。最终审计记录应明确实际受审父级，保留并行工作。

## Follow-up

| 事项 | 基线与当前证据 |
|---|---|
| 会话切换后立即按 Home 偶尔未生效 | `.temp/testing/tui-qa-6f6b2c9/checked-switch-{base,current}/report.json:12-49` 均可复现。等待 200ms 的情况在候选版本中有所改善。 |
| 未完成的较短外部文本更新仍显示旧值 | `test-shorter-{base,current}/report.json:12-35` 均可复现。`packages/tui/src/context/sync.tsx:663-671` 明确保留较长的未完成文本，结束时间到达后采用终态正文。 |
| 极重历史跨屏拖选的瞬时内存峰值 | 实际跨屏复制已通过；选择期间保留所经正文，极重负载峰值尚未量化。 |
| 8 KiB 原始基线分配失败的底层原因 | R35 原生压力组已完成全部 300 条阅读，原基线无法完成相同负载，未将其作为收益分母。 |
| Linux 以外的整应用内存收益 | 当前原生配对验证覆盖 Linux x64。 |

这些事项保持独立跟进，不扩大本次实施范围。

## Rejected speculation

- 不增加独立的快速返回缓存、后台计时器或第二套消息驻留状态。现有时间表已经覆盖实际退化路径。
- 不恢复 30 秒驻留期。现有证据支持一秒宽限在快速往返和连续翻阅之间的取舍。
- 不因最大帧单轮波动增加主动回收、额外补绘、降帧或替代高亮机制。
- 不为有效 ID 收集增加重复判空、循环次数上限或备用挂载路径。
- 不将原有短文本合并策略、切会话首帧行为和独立 Shell 提交纳入本次修复。
- 不将 Guard 自测中的故意失败反例、daemon 异常退出模拟或已经纠正的 CLI 测试命令调用错误认定为产品回归。

## Requirement and traceability coverage

### 1. 精确版本与完整差异

已经核对 canonical plan、两个独立验证树、主仓库实际工作文件和 Git 历史。

| 核验项 | 结果 |
|---|---|
| Canonical plan | `docs/plans/tui-ten-x-memory-efficiency.md` |
| 当前版本 / 获批版本 | R35 / R35 |
| 计划 blob | `3acb1110f82e5c2d5ced0952b54564508a547629` |
| Session blob | `bda8045c48c56e57fda3e480baa0493dfb45f1ea` |
| 固定应用基线 | `ee6d2adabbe4917087cdce99f6034ce46ca25e8c` |
| Guard 基线 | `37eadd0fbbced4fee09a41f7f11528dc192ae3fe` |
| 批准时父级 | `85e36a6f62222ec5d4530d60c773ab3a3f02a6e6` |
| 批准时父级审计树 | `f7b34e5492a3978472f8bb2db3d4a129cf44ce55` |
| 当前实际父级 | `d3eed3b8a43e8f7dcee1e6bcdf91b911fe30a7be` |
| 当前父级审计树 | `0d75dbceb169654c7579aa2efe6c27c8160dad4c` |

两份完整任务 diff 逐字相同，均为：

- 16 个生产文件，+456/−423。
- 5 个测试文件，+256/−94。
- 1 个 canonical plan。
- 共 22 个路径，代码及测试共 79 个普通上下文 diff hunks。

实际运行验证树 `0cf1bf8fc437b258ac1afc86aefa7cf2a9033376` 和 `3277b870df8537482dc7b5238a60a4b737910733` 的全部 21 个生产及测试文件与当前受审版本一致。后续差异仅为计划状态和实施证据登记。

主工作区的 22 个文件均与受审 blob 匹配。索引为空，20 个已有文件未暂存修改，计划及 `debug/location.ts` 两个新文件未跟踪。

### 2. R35 Revision Delta

相对撤回前的 `290c677c5` 及 `6f6b2c9ae`，实际代码增量为 11 个文件、+37/−15。

逐项核对确认：

| 变更 | 实际影响 |
|---|---|
| `packages/tui/src/routes/session/index.tsx:246-249` | 正文驻留宽限从 40ms 调至 1,000ms |
| `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:278-281` | 原超龄测试输入从 51ms 调至 1,001ms |
| Core、CLI 及 inline-tool 夹具其余九个文件 | 分行与注释精简，执行顺序、调用条件及断言保持 |

原始应用基线采用 30 秒宽限并默认挂载正文。R34 改为按需挂载和 40ms 宽限，R35 只调整既有释放判断使用的时间参数。

**本轮没有新增生产分支、缓存、状态、配置、计时器或模块。**

### 3. 快速往返退化的根因及红绿验证

实际调用链：

1. `packages/tui/src/config/keybind.ts:141-142` 产生 Home/End 命令。
2. `packages/tui/src/routes/session/index.tsx:1409-1431` 对目标执行 pin 和导航。
3. `:760-793` 在提交帧刷新视口、预取区和受保护正文的访问时间。
4. `:845-858` 判断屏外内容是否超龄或超容量。
5. `:840-843` 冻结根高度并释放正文；返回时由 `:655-662` 重新挂载。

首个错误转移发生在原 40ms 年龄判断。用户实际往返间隔为数百毫秒，正文在返回之前已经符合销毁条件。

`.temp/testing/r23-cost/slice36.txt:141-169` 使用真实 Session、真实等待和原生正文对象身份验证。`frame36.ts:50-53,169-175` 中正式模式直接读取实际工作文件。

| 验证对象 | 返回前原节点保留 | 返回后原节点复用 | 结果 |
|---|---:|---:|---|
| 原始基线 | 4/4 | 4/4 | 通过 |
| 40ms 版本 | 0/4 | 0/4 | 失败 |
| R35 一秒版本 | 4/4 | 4/4 | 通过 |

执行结果见 `.temp/testing/r23-cost/r35-regression.json:2-23`。

正式超龄测试使用 1,001ms，超过 `:849` 中的 `<= 1,000` 边界。原有 64 MiB 估算预算、选区、导航、稳定高度和异步高亮条件保持。

撤回一秒调整将重新引入已经观测到的快速往返退化。现有修复直接作用于释放决策，复杂度增长为零。

### 4. 原生整应用内存与 CPU

独立读取两组正式五轮配对的 20 份 `result.json` 和两份压力组结果，按阶段重新计算中位数。

`r35-now-1-final35head/driver.py:144-195` 从 TUI PID 与独立 daemon PID 出发，递归收集所属进程，同一时刻累加 VmRSS。`:264-282` 校验程序、项目、数据库及全部消息 ID 和正文；`:314-345` 记录首屏、完整翻阅及停留阶段。

**当前实际父级：**

| 指标 | 固定基线 | R35 final35head | 降幅 |
|---|---:|---:|---:|
| 首屏总 RSS | 728.85 MiB | 447.66 MiB | **38.58%** |
| 连续翻阅总 RSS | 806.89 MiB | 500.10 MiB | **38.02%** |
| 翻阅后停留总 RSS | 854.86 MiB | 497.93 MiB | **41.75%** |
| 翻阅 CPU | 34.98 s | 31.28 s | **10.58%** |
| 累计 CPU | 45.91 s | 37.88 s | **17.49%** |
| 就绪时间 | 4299.54 ms | 3360.65 ms | **21.84%** |

**批准时父级复核：**

| 指标 | 固定基线 | R35 final35 | 降幅 |
|---|---:|---:|---:|
| 首屏总 RSS | 732.04 MiB | 449.14 MiB | 38.65% |
| 连续翻阅总 RSS | 799.99 MiB | 496.12 MiB | 37.98% |
| 翻阅后停留总 RSS | 811.83 MiB | 493.77 MiB | 39.18% |
| 翻阅 CPU | 35.68 s | 31.80 s | 10.87% |
| 累计 CPU | 46.73 s | 38.42 s | 17.78% |

当前父级翻阅时，TUI CPU 由 32.75s 降至 27.24s，后台由 2.07s 增至 4.01s。部分请求级计算随正文访问发生，整应用翻阅 CPU 仍下降。

两套正式验证均满足三个阶段分别至少降低 35% 的约四成验收要求。用户对“约四成并精简”的选择已通过 `opencode.log:733153` 核实。

所有标准组均完成 300/300 条、1089 次翻页。两套 8 KiB 压力组均完成 300/300 条、3544 次翻页。所有结果均通过二进制身份、自然回收、进程与公开数据校验。

### 5. 实际无头终端、独立数据库和截图

核对 `.temp/testing/tui-qa-6f6b2c9/head-run.sh:8-13` 和 `verify.cjs:53-57,116-164,164-202,204-294`，实际程序通过 PTY 接入无头 Chromium 中的 Ghostty 终端，并使用独立的 HOME、XDG、项目、数据库、锁、网络及 PID 空间。

当前父级隔离组实际记录：

| 身份 | alpha | beta |
|---|---|---|
| 数据库 | `/tmp/qa/alpha/isolated.db` | `/tmp/qa/beta/isolated.db` |
| 锁 | `/tmp/qa/alpha/daemon.lock` | `/tmp/qa/beta/daemon.lock` |
| PID | 165 | 262 |
| 端口 | 43057 | 42133 |
| 同一 Session ID 的消息数 | 300 | 8 |

热重开复用原 daemon，冷重开使用新进程，历史保持完整，退出后释放锁。

两套构建各八种场景、**各 62 项检查全部通过**：

| 场景 | 检查内容 |
|---|---|
| isolate | 双库隔离、热重开、冷重开、退出与释放 |
| scan | 双向完整翻页、空白检测、快速首尾切换 |
| cards | 高度扩张、消息顺序、跨屏选择复制 |
| marker | 压缩标记与正文 ID 交接 |
| live | 90 个增量、阅读位置、中断和恢复 |
| dialogs | 主题、时间线、复制、草稿、宽高和会话切换 |
| tools | 工具展开、收起与行内错误恢复 |
| heavy | 600 段长回复、跳转及收缩后的可读性 |

直接复算四份 `PageDown.json`、`PageUp.json`：每个方向均完成 236 次移动，覆盖 300 个历史标记、150 个回复末标记和 630 个长段落标记。两个 `drag.json` 均按顺序包含 CARD000 至 CARD023。

核对截图存档数量：

- `final35`：334 张，其中定时截图 245 张。
- `final35head`：325 张，其中定时截图 236 张。

本轮实际抽看 **12 张 PNG**，包括：

- `r35-head-marker-final35head/0009-marker-alone.png`、`0011-marker-updated.png`。
- `r35-head-live-final35head/0033-interrupted.png`、`0037-reply-after-cancel.png`。
- `r35-head-cards-final35head/0036-selection-copy.png`。
- `r35-head-scan-final35head/0000-initial.png`、`0025-timer.png`。
- `r35-main-scan-final35/0065-timer.png`。
- `r35-main-dialogs-final35/0009-nord.png`、`0024-draft-48x16.png`。
- `r35-head-tools-final35head/0031-error-return.png`。
- `r35-head-heavy-final35head/0046-giant-shrunk.png`。

抽检画面中的正文、压缩标记、复制提示、流式中断及后续回复、主题、代码、表格、草稿和恢复后的错误详情均符合对应行为。全部报告的 `errors` 数组为空。

### 6. 跳转、滚动与流式测量

正式真实按键测试由 `verify.cjs:517-555` 执行。计时阶段停止定时截图，记录输入后 PTY 首次包含目标标记的时间，并独立等待终端缓冲出现目标。

两套候选及其对应基线共 12 份 `latency.json`，每套程序各 168 个样本。所有样本均取得目标 PTY 文本及终端缓冲确认。具体当前父级结果见 NB-01。

正式渲染夹具由 `.temp/testing/r23-cost/ux.ts:10-45` 和 `ux36.sh:11-19` 执行。核实了暖跳前正文存在、冷跳前正文释放、未完成助手增量和禁用显式回收的测量条件。

重新计算 `.temp/testing/r23-cost/r35-ux.json:1474` 起全部实际测量对象：

| 指标 | 基线五轮中位数 | R35 五轮中位数 |
|---|---:|---:|
| 暖跳 p95 | 4.49 ms | 1.81 ms |
| 冷跳 p95 | 27.06 ms | 14.31 ms |
| 直接滚动 p95 | 7.65 ms | 6.94 ms |
| 普通扫描 p95 | 7.47 ms | 7.44 ms |
| 老化扫描 p95 | 6.69 ms | 4.93 ms |
| 流式增量可见 p95 | 21.50 ms | 21.32 ms |
| 首屏渲染节点 | 10,066 | 381 |

24 次 `session.message.next` 均到达相同的 `user 24`，分发中位数由 14.02ms 降至 2.92ms，见 `r35-regression.json:41-55`。

四组 OpenCode/Nord 深浅主题的完整 `capture.json` 和两套构建的原生命令、debug 输出均已使用只读 Git 重新比较，八组比较结果全部一致。

### 7. 原有阻塞及正反向需求映射

B-01 至 B-06 的解决条件保持成立。原 launcher 限堆、额外 OpenTUI 修改和微任务包装器保持撤出；两处有效 ID 收集与根布局脏位修复保持。

`r35-regression.json:12-40` 的四项边界探针均通过。完整 Session 及临时探针为 78 项、916 个断言、0 失败；针对原有缺陷的九项行为组合，原始基线 6 通过、3 失败，正式版本 9 项通过。

| 不变量 | 实际执行路径及验证 | 判定 |
|---|---|---|
| INV-01 完整阅读、导航和复制 | Sync 数据窗口、消息根、原生双向翻页、跨屏 OSC52 复制 | 通过 |
| INV-02 流式、样式、费用和错误状态 | 原 Markdown 引擎、请求账本、真实增量和交互状态恢复 | 通过 |
| INV-03 整应用内存、CPU 和跳转 | 两套五轮原生配对、渲染夹具、实际 PTY | 通过 |
| INV-04 首帧、锚定和跟随 | 原生布局前挂载、ScrollBox 补偿、0/1/3 行及增高探针 | 通过 |
| INV-05 共享资源及隔离 | worker V1、MemoMap、Scope、Location fresh | 通过 |
| INV-06 容量、冻结和释放 | 挂载记账、超龄与容量测试、可见保护、分批重测 | 通过 |
| INV-07 命令与发布合同 | 同步命令注册、延迟求值、原生构建、命令对照 | 通过 |
| INV-08 快速返回复用 | 真实等待、同一原生节点身份及实际按键测量 | 通过 |
| INV-09 行长和未暂存交付 | 四组逐文件核算、工作区 blob 和空索引 | 通过 |

全部生产概念均能追溯到对应需求，未发现超出批准方案的任务改动。

## Primary-path and fallback verdict

**通过。**

### Session

`packages/tui/src/routes/session/index.tsx:655-738` 在原生生命周期中根据当前几何准备正文，`:760-859` 在提交帧统一计账、重测及释放。实际位置补偿仍归原生 ScrollBox 所有。

`node_modules/@opentui/core/index-b5dpwnes.js:1388-1397,9988-10012` 与 `node_modules/@opentui/core/index.js:10589-10605` 的执行顺序支持该路径。

用户和助手继续保留原消息根。助手正文、样式、费用和工具内容由单个挂载条件创建，见 `packages/tui/src/routes/session/index.tsx:2069-2174,2222-2455`。

`packages/tui/src/routes/session/request-usage.ts:23-48` 保留请求级账本和按挂载管理的资源生命周期；行内错误状态由原会话级交互容器持有。

### Core 与后台

`packages/core/src/effect/layer-node.ts:172-209,251-275` 保持节点身份、依赖关系、替换、同步校验和原图构造。共享非叶组合使用 Effect 自身的 MemoMap。

`node_modules/effect/src/Layer.ts:376-445,1463-1464,1811-1830,3716-3717` 证明组合共享与 fresh 图隔离的实际语义。

`packages/opencode/src/effect/app-node-builder-v1.ts:9-12` 将共享限定在既有 worker 角色。`packages/core/src/location-services.ts:97-116` 继续持有 Location 的独立生命周期。

### CLI

`packages/opencode/src/cli/cmd/tui.ts:711-724,1035-1047` 保留原生启动和后台绑定。四个闭合根直接编译，ACP、MCP、providers、debug file/v2/skill 延迟加载实际执行所需的实现。

`packages/opencode/src/cli/cmd/debug/location.ts:5-16` 统一提供原有 Location 依赖。`packages/opencode/src/cli/effect-cmd.ts:69-96` 的执行及清理合同保持。

新增替代成功路径 **0**，新增产品诊断分支 **0**。没有引入失败后换实现、重复解析或隐藏功能降级。

## Code quality verdict

**通过。**

R35 的实际行为修订直接复用已有驻留宽限，满足用户对收益、精简和可维护性的要求。其余代码增量局限于行长规则、注释及对应测试输入。

### 逐文件行长

核对 `docs/plans/tui-ten-x-memory-efficiency.md:76-85,392-397`、`.temp/testing/tui-qa-6f6b2c9/length.cjs:1-43` 和 `r35-length.json:2-15` 起的全部统计。

使用真实 Git 差异重新提取新增与删除行，按 Unicode 码点、含缩进、空行计零复算。所有文件的新增行数、删除行数及对应平均长度均与机械统计一致，公式比较通过。

| 参照 | 核验文件 | 超限 |
|---|---:|---:|
| 批准时父级 `85e36a6f6` | 22 | 0 |
| 当前父级 `d3eed3b8a` | 22 | 0 |
| 撤回前工作内容 `290c677c5` | 12 | 0 |
| 原 TUI 提交 `6f6b2c9ae` | 12 | 0 |

当前父级代表性结果：

| 文件 | 新增行平均长度 | 上限 |
|---|---:|---:|
| canonical plan | 54.360 | 68.048 |
| `core/src/effect/layer-node.ts` | 57.167 | 62.483 |
| `opencode/src/cli/cmd/debug/location.ts` | 38.625 | 45.464 |
| `tui/src/routes/session/index.tsx` | 40.966 | 51.370 |
| `session-message-render.test.tsx` | 49.129 | 64.941 |

两种附加统计口径，即排除空行和去除首尾空白，也全部通过。

### 强制机械验证

核对 `.temp/testing/r23-cost/r35-checks.json:2-525`、`r35-packages.json:662` 起的命令结果、`r35-regression.json:2-55`、原始 Guard 输出及构建回执。

| 检查 | 核验结果 |
|---|---|
| 类型检查 | 批准父级 Core、TUI、opencode、Guard 四项通过；当前父级三个应用包复验通过，Guard 源码及配置一致 |
| Guard 自测 | 两套均 159 pass、0 fail |
| 全仓 lint | 两套均 3621 个文件，0 错误、0 提示 |
| 独立索引检查 | 两套均 21 个代码文件，0 错误、0 提示 |
| Gate stop | 两套均覆盖完整 22 路径，规则与选测通过 |
| Gate contracts | Schema、Protocol 通过 |
| 定向测试 | Core 24、TUI 164、opencode 44，全部通过 |
| Guard 基准 | 两套完整十场景各五对，另有 TUI 五对复测，均退出 0 |
| 原生构建 | 两套退出 0，版本及 voice worker smoke 通过 |
| 生产输入 | 两套 16/16 校验通过 |
| Git 差异检查 | 两套通过 |

首次 `bun --cwd packages/cli test` 确实因脚本不存在而失败。随后使用包内 `bun test`，两套均为 3 项通过。此项已经闭合。

TUI 测试原始长日志中包含临时状态目录权限日志，两个独立结果末尾均为 762 pass、2 skip、0 fail，顶层退出码均为 0。

### 全包回归

两份验证树分别得到相同结果，按单套独立计数：

| 包 | 通过 | 跳过 | 失败 | 文件 |
|---|---:|---:|---:|---:|
| CLI | 3 | 0 | 0 | 1 |
| Core | 1293 | 8 | 0 | 161 |
| TUI | 762 | 2 | 0 | 95 |
| opencode | 5467 | 45 | 0 | 324 |
| **合计** | **7525** | **55** | **0** | **581** |

opencode 四个执行分组的测试文件合并后，分别与两个实际验证树的 324 个受跟踪测试文件逐路径一致，没有遗漏或重复计数。

本轮使用只读 Git、源码、执行回执、原始测量对象及实际截图完成独立验证。未重新执行非 Git 命令，未修改文件或索引。

## Release verdict

**APPROVE — 仅批准 canonical plan R35 与本轮核验的完整 22 个任务路径实施差异。**

批准范围包括：

- `85e36a6f6` 父级对应的审计树 `f7b34e5492a3978472f8bb2db3d4a129cf44ce55`。
- `d3eed3b8a` 实际父级对应的审计树 `0d75dbceb169654c7579aa2efe6c27c8160dad4c`。
- 与上述两树逐文件相同的当前主工作区任务内容。

历史 B-01 至 B-06 均保持解决。R35 的快速往返、真实隔离终端、截图、行长及工作区交付要求全部通过。

可以按政策记录本轮完整实施审计结果并将 R35 标记为 `verified`，登记后重新核算计划行长。

**最终交付保留当前独立 Shell 提交，22 个 TUI 任务路径留在未暂存工作区，保持主索引为空，不重新提交、不推送。** 本次批准不覆盖后续实质性修改或尚未合并的远端存储归档变更。
