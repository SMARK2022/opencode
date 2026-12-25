# Canonical Implementation Plan: V1 Background Compaction

> Status: verified
>
> Revision: R9
>
> Approved revision: R9
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户关于异步 Compaction、V1/Ponytail 范围、640 行硬限制及审计实施合同的原文，见第 1 节。
>
> Implementation allowed: no further material changes without revision or rework
>
> Baseline: `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0`
>
> Target: verified-implementation-and-commit
>
> Last updated: 2026-12-25

唯一方案，完整设计仍相对固定 R1；第 23、24 节保留 R5 历史验证。即时提交修订须重新审计后实施，并以旧暂存树 395a83877d0 另验追加预算。

## 1. Verbatim Requirement

最初功能要求：

> 下面我想到一个地方可以，可能是可以调整项的东西。你看一下当前compaction的逻辑以及compaction的时间，看一看说我们能不能去搞一个这个异步compaction的逻辑，也就是说正常的这个工作流让它去work着，然后可能我们比如说在这个compaction的这个时间大概是在，比如说像是95%，或者说什么时候都OK，看一看，这样的话我觉得是不是会更好？或不是，这个95%还是百分之多少？这个是根据compaction来。但是你就像是这个模型它自己走的话，我觉得就是它一边正常请求着，但是这个compaction是异步的，异步弄完之后它就直接去替换上。然后这个什么？这个正常Agent的流往下走，最多是走到这个这个overflow的边缘，或者怎么怎么样，你自己去想一想，就是走到恰好overflow它就不再发送，就等这个compaction的这个同步。你看一看好不好实现？read only。

随后用户要求实际回放验证缓存，已完成临时实验；本次实施授权替代先前 read-only 限制。

范围修正：

> 我再说一遍，请你注意一点。你要观察清楚我们当前Open Code的生产路径。你说什么V2什么东西，按照我的理解，V2不会纳入生产的，当前生产没有走V2的路径。然后你说Feature B，Feature B我们现在先不考虑，先按下步表，主要考虑Feature A的相关内容。看生产大概修改多少个文件，测大概修改多少生产行，也就是增删合计。然后这个测试大概修改多少个文件，修改多少行。同时你要注意按照Pony Tail的原则。就是能LTS的，能Long Time Serv- Long Time Support的就Long Time，避免说让一些东西你过度加一些各种门禁啊，等一些东西，适当保持部分的泛化性，也就是一些东西本身能从根源处让它享受到普适性的收益，就避免局限性的去压在部分的一些Provider压在部分的一些这个什么什么一些东西啊，就是避免去增加我们基线不具有的一些这种一些门禁Gate断言，或者说这种什么额外的这种过度的逻辑判断。

本轮硬约束及终态：

> OK，现在我们的约束是，生产代码的修改文件数量不超过8个文件，生产代码的修改行数增删合计不超过640行，测试文件不超过6个文件，测试代码不超过640行修改。
>
> 与此同时，不应当新增文件，或者说应当适当避免新增生产文件。因为按照我的理解，你都修改了三四百行，你还要新增一个文件，那就是开玩笑。你现在新增一个小的Helper文件，这是不必要的。同时相应的路径应当保持适当泛化性啊等等一些东西。包括用户进行终止啊、暂停啊、撤销啊，都能够正常运行。避免说因为这个异步导致一些其他的额外的一些不必要的负担。

> - **原始需求**：<逐字需求，或稳定 issue / specification 路径>
> - **目标终态**：< verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

后续补充原文：

> V2最多做类型或者接口兼容性修改

> 最终需要保持相应的GUARD以及满足GATE

提交阶段追加授权原文：

> 你可以 Auto stash 一下，或者说 stash 一下，等 commit 完了就恢复。

本次重做及最新范围原文：

> 什么叫摘要已生成，正在等待采用？按照我的理解，不是摘要只要生成好就开始采用了吗？就只是在下一次请求的时候就已经生效了，而且现在的时候就应该已经采用了，只不过之前的就是还在进行中的请求，那就保留。
> OK，那所以的话，我请你将对应的Commit从相应提交树中撤销到暂存区中，然后进行调整修改，重新进行Commit。
> 同时新的修改相较于旧的已经被暂存的内容，修改的生产代码修改数量不得超过32行。测试文件修改行数不得超过64行。
> 怎么现在又开始说什么漏掉不漏掉证据了呢？这是在搞什么东西呢？什么叫漏掉同轮已完成的GOVL证据？后面压缩后继续工具又覆盖了，又怎么样了？你怎么又在核实这个事情呢？不要关心那个事情，我现在要求你，你现在新的修改相对于旧的，相对于我们这个上一次已经在暂存区的修改，修改生产代码行数修改不得超过12行。就compaction就对compaction之前的去做不就完了吗？你很，什么叫漏掉同轮已经完成的GOVL工具证据？完成又怎么了？完成是反正是在tail里面，他能看得到。
> 同时， PLAN的修改行数不得超过160行。

审计额度确认原文：
> R5 已用完原定的 3 轮实现审计额度。此次即时提交修订是否开启新的 R6 审计周期（方案最多 6 轮、实现最多 3 轮），并保留全部旧审计记录？
> 开启新周期（推荐）

同文件混合提交的追加授权（选择项及说明）：
> 隔离暂存后提交（推荐）
> 将并行任务的 hunk 移出暂存区，只提交本任务；所有工作区修改保持原样。

最新 12 行覆盖旧 32 行限制；测试 <=64、PLAN <=160 均按旧暂存树增删合计，R1 总预算同时保留。Goal 证据汇总及其扩展验证退出本次范围。

用户同时指定四阶段：canonical plan、独立方案审计、获批 revision 的 TDD 实施、独立实现审计；仅 verified 后提交，审计原文记录，方案最多 6 轮、实现最多 3 轮。执行这些阶段及 `.opencode/policy/first-principles-engineering.md`，不以聊天估算放行。

需求编号：

| ID | 要求 |
| --- | --- |
| R1 | 约 95% usable 提前生成摘要，主工作继续；硬上限前不强迫等待 |
| R2 | 摘要成功立即提交；在途请求保留原快照，下一请求读新上下文；保留期间全部新增消息和工具结果 |
| R3 | 达到既有硬上限时等待同一个任务，既有超限预检继续阻止发送 |
| R4 | Provider 泛化、公共前缀缓存复用；主线与压缩请求不互相占用唯一 WS 通道 |
| R5 | 终止、暂停、撤销、手动压缩及原有失败/计量行为正常；作用域结束不遗留任务 |
| R6 | Ponytail，复用一套压缩实现；生产 <=8 文件/640 增删，测试 <=6 文件/640 增删；不新增生产/测试文件 |
| R7 | 仅当前 V1 生产路径，Feature B 不做；V2 运行时零改动 |
| R8 | 保留 GUARD/GATE，独立审计、TDD、verified 后中文提交；其他 worktree 改动保持原样 |
| R9 | 相对 395a83877d0 追加生产 <=12、测试 <=64、PLAN <=160；不改 Goal 证据汇总；软撤回后正常重做提交 |

## 2. Explicit Non-Goals

不改 Prompt、压缩模型/推理配置、摘要格式、tail/memento 预算、HTTP API、数据库 schema、V2 runtime、配置、依赖、UI 布局。无 `previous_response_id`、`stream_id`、额外预热、Provider 白名单/探测、持久化后台任务或崩溃重试。无新生产文件；唯一新增仓库文件为本方案。Goal 进度与 blocked-pending 证据选择保持旧暂存逻辑。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| 根 `AGENTS.md`、`packages/opencode/AGENTS.md` | 最小内聚实现、Effect v4、包目录测试和 typecheck、保持未知改动 |
| `packages/opencode/test/AGENTS.md` | 使用已有真实 fixture 与 Deferred，不用固定 sleep 同步 |
| `CONTEXT.md` | 在安全请求边界更换历史；Compaction 后既有 Context Epoch 自然换代 |
| `docs/adr/README.md` | 唯一已接受 ADR 为 triage labels，与此实现无关 |
| `.opencode/policy/first-principles-engineering.md` | owner、可达性、无 fallback、全范围独立审计及 Comment Rule |
| `.opencode/templates/canonical-plan.md` | 本文结构 |
| Ponytail / Stop That Shit | 不把异步功能扩成新基础设施，不重复上游保证 |
| `script/guard/{check,gate,size,rules}.ts`、`.husky/pre-commit` | 静态门禁及提交 hook 原样运行；另有 src 净增 300、大文件净增 100 限制 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| TUI `component/prompt/index.tsx`、HTTP `handlers/session.ts` | 普通 `promptAsync` 调用 `SessionPrompt.prompt` | observed |
| `src/session/{prompt,processor,compaction,overflow,message-v2}.ts` | 主循环、估算/硬上限、压缩生成/落库、历史投影 | observed |
| `src/session/{run-state,revert,context-epoch}.ts` | 运行作用域、取消、撤销互斥、上下文换代 | observed |
| `src/session/llm.ts`、`llm/request.ts` | 公共请求构造，保持 system/tools/options/cache identity | observed |
| `src/plugin/openai/{ws-pool,ws,codex}.ts` | 单 Session 唯一连接、busy HTTP 回退及 Header 处理 | observed |
| `src/session/session.ts`、Core request usage、Schema V1 Hidden | 写入与查询、费用归属、无新增隐藏枚举路线 | observed |
| `test/session/{prompt,compaction,processor-effect,message-v2}.test.ts`、`test/plugin/openai-ws.test.ts` | 已有集成 seam、取消及投影/运输回归 | observed |
| `test/{lib/llm-server,lib/effect,preload}.ts`、fixture | 可暂停摘要的真实运输夹具 | observed |
| 本机 DB 只读统计 | 七天 V1 message 58,343；V2 session_message/session_input 均 0 | observed |
| `D:/Temp/opencode/responses-fork-live/verified-summary.json`、`verified-litellm-summary.json` | 200K OAuth/约199K LiteLLM 双分支缓存命中，完成后交替请求 | observed |
| `D:/Temp/opencode/background-compaction-{preload.ts,slice.txt}` | baseline 缺少并行能力的 red-capable 实验 | observed |
| `D:/Temp/opencode/background-projection-{build,candidate}.ts` | 未配对摘要投影问题、候选一行修复后的独立验证 | observed |
| `SystemPrompt.environment`、`SessionContextEpoch.prepare/reconcile` 与 D 目录 epoch 并发反馈 | 冻结消息副本被误用为实时 Epoch 的当前可见历史，主线新日期更新被退休 | observed |

实验数据只证明对应端点/稳定路由的缓存与并发，不将未测试 Provider 的缓存率作硬保证。

## 5. Current Behavior

以下描述固定基线；工作树已保留的实现及本轮隔离验证另记第 23 节。

`TUI promptAsync -> V1 HTTP handler -> SessionPrompt.runLoop -> SessionProcessor.process -> result=compact -> SessionCompaction.run -> 同一 processor 生成并结算摘要 -> tail/memento + autocontinue + Compacted -> 下一轮`。

硬上限由 processor 的最终 prepared request 估算把关。85% 是现有提醒，不改变。
当前压缩只在硬上限发生后启动，并同步等待整个模型生成。`runLoop` 已是 `Effect.scoped`，取消经 `SessionRunState` 关闭真实 work；revert 本来就拒绝 busy runner。用户先停止后撤销，不需要新增撤销注册表。

当前 `CompactionBoundary` 要求 marker + 成功摘要配对；但 `visibleCompactions` 会放行没有任何 marker 的 summary。需要在历史 owner 修复这处不一致，才能安全持久化尚未提交的后台摘要。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer / guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- |
| 正常连续工具轮次接近上限 | 已完成 assistant 的 confirmed inputEstimate | runLoop 继续下一轮 | prompt | contracted |
| 一次工具输出直接超过硬上限 | 既有工具输出/媒体归一 | processor preflight -> compact | processor/compaction | observed |
| 用户在后台期间发送消息 | prompt 接收、V1 runner 既有排队语义 | canonical history 下一轮重读 | prompt/history | reachable |
| 停止、暂停当前运行、退出/实例销毁 | SessionPrompt.cancel / run scope exit | runner cancellation | scoped compaction | contracted |
| 撤销、手动压缩、切换目录 | 既有 busy/exclusive 边界 | 停止原 runner 后操作 | run-state/revert | reachable |
| 完成摘要未提交就取消 | 新后台生成的正常完成顺序 | scoped cleanup | compaction/history | reachable |
| 并发 WS 主请求和摘要 | 后台生成 + 下一主请求 | pool busy fallback | transport pool | observed |
| Provider 错误或重试 | 既有 processor retry/stop/error | background fiber | processor/compaction | reachable |
| 后台准备延迟时主线新增日期/控制上下文 | 主线 environment / advanceAstra 已提交更新 | 后台 prepare 再次调用 environment | prompt 的 prepare 输入 | observed |
| marker 分配后、原始历史捕获前新增短用户消息 | 正常 prompt 提交；已有 tail_turns=1 和足够保留预算 | 同一 process 的历史划分与 select | SessionCompaction | observed |
| 崩溃后自动重放后台请求 | 无此基线能力或用户要求 | 无 | 不实现 | speculative |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing seam |
| --- | --- | --- | --- |
| I1 | 95% 附近开始生成，空间足够时主请求继续 | R1；隔离 red | SessionPrompt + TestLLMServer |
| I2 | 一个 run 同时最多一个压缩，硬上限等待它，不发超限主请求 | R3；processor 现有预检 | prompt/processor 集成 |
| I3 | 仅成功且提交的 marker/summary 形成边界；保留尾部取自 marker 前，之后的新工作按原文续接；模型历史保留摘要和未压缩后缀 | R2；CompactionBoundary | filterCompactedEffect、promptWindowProof |
| I4 | 作用域结束无迟到任务；未提交草稿隐藏、成功配对保留；撤回按原规则使配对失效 | R5；现有作用域与互斥 | prompt.cancel -> revert/next prompt |
| I5 | 同一生成实现用于同步和后台；质量、费用、重试、手动行为保留 | R5/R6 | compaction public service |
| I6 | 不改模型缓存身份；WS 分支独立，HTTP 无新能力要求 | R4；真实回放 | WS/HTTP 运输 seam |
| I7 | 后台不把主 Session 状态改为 idle/retry | 新并发执行可达；R1/R5 | SessionStatus |
| I8 | 所有硬预算和既有 GUARD/GATE 均通过 | R6/R8 | git numstat / package checks / hooks |
| I9 | 摘要冻结消息不作为主线实时上下文的撤销依据；主线已提交更新持续可见 | I5 的正常行为保持；ContextEpoch 既有 anchor 合同与隔离反馈 | SessionPrompt 实际请求 |

## 8. First Divergence and Root Cause

| Invariant | First divergence / origin | Owner | Proof |
| --- | --- | --- | --- |
| I1/I2 | 只在 `result=compact` 后调用 run，主循环等待生成 | prompt 调度，不是 Provider 速度 | baseline overlay test 3 秒内看不到摘要与主线同时在途 |
| I3 | 模型生成完成即具备配对边界；无单独提交时机；孤立 summary 又被投影放行 | compaction 生产者 + message-v2 消费者 | 隔离投影实验 baseline 失败，候选通过 |
| I3 | withoutMarker 仅移除末尾标记，把捕获期间已排在 marker 后的新消息送入 tail 选择，产生晚于 marker/summary 的 tail_start_id；原读取下界因此排除摘要 | SessionCompaction 的历史划分与 tail 生产 | 充分 tail 预算下当前 1 pass/1 fail，实际 tail 越过 marker；按逻辑边界划分后 2 pass/28 expect |
| I3/I4 | 旧暂存成功后等待 caller commit；直接提交又使技术 marker 改变最新 user | compaction 提交段、prompt 正常/eligible 错误收尾 | 隔离主请求仍运行时旧暂存无已提交 marker；仅删除等待会多请求一轮 |
| I6 | pool key 固定 `${sessionID}:conversation` | ws-pool | 现有 busy 测试与源码 |
| I7 | processor 各实例都写同一个 SessionStatus | processor | 后台并行使旧独占假设失效 |
| I9 | prepare 将冻结消息 ID 传给 environment 的实时 Epoch 调和；主线后来新增的 anchor 缺失，被当成撤销 | prompt.prepareCompaction 的 history producer；Epoch 的撤销规则保持正确 | D 隔离用例第一条日期断言通过，后台准备后第二条失败 |

已执行基线反馈：在 `packages/opencode` 运行
`bun test --preload D:/Temp/opencode/background-compaction-preload.ts test/session/prompt.test.ts -t "background compaction keeps" --timeout 15000`：
`0 pass, 1 fail`，错误 `background summary did not overlap the continuing main turn`，约 3.35 秒。
不是改 timeout，而是把生成从主循环硬上限等待前移。

## 9. Responsibility and Seam

| Concern | Owner | Promise / reuse |
| --- | --- | --- |
| 启动、采用、硬上限等待 | prompt.runLoop | 只保留一个 run-local 后台句柄；继续主任务的边界才检查就绪 |
| 模型生成、成功提交、清理、计量 | SessionCompaction | 扩展一个内聚 start 操作；仍调用同一 processCompaction |
| 历史配对投影 | message-v2 | 所有 summary 都须成功配对；沿用尾部排序与 SQL boundary |
| Session 运行状态 | processor | 后台输入只停止写共享状态，保留正常模型执行与错误/费用记录 |
| 运输用途 | LLM + ws-pool | 通用后台请求标识与内部 lane；不让业务按 Provider 分支 |
| 取消/暂停/revert | 现有 runner + scoped child | 不增加第二套任务/撤销状态 |
| 工作帧准备与上下文观察 | prompt 的既有 provider-turn 准备段 | 后台复用该帧的原始 prepare 回调；不拿冻结消息再次调和实时 Epoch |

测试 seam 沿用前述与用户对齐的 SessionPrompt、SessionCompaction、模型运输和公开历史投影。

## 10. Single Approved Primary-Path Design

### 10.1 单一生成/提交路径

1. 在现有 `compaction.ts` 扩展 `start`：只接收当前 run 输入与原有 prepare 回调，不接受主循环先前读取的历史副本。与同步 run 一样，先分配 marker 边界，再在 owner 内通过现有 `session.messages({ sessionID })` 捕获该 Session 的原始历史。共用 process 保持既有两种投影：从 marker 前的 rawHistory 有界采集原始用户 memento，从 filterCompacted 后的活动窗口生成摘要。marker 之后的全部消息作为未压缩原文后缀保留，包括捕获期间已提交的新输入以及 `tail_turns: 0`。
2. 私有 marker 构造复用现有字段/lineage。同步 `run/create` 仍立即持久化；后台先只构造内存 marker/Part。
3. 在调用方恢复前预分配后台 marker、summary 的 ID 与创建时间，顺序在下一主 assistant 之前。异步工作仍由原有 processCompaction 执行。
4. 摘要通过原有 processor 流式持久化、计量，parentID 指向该尚未持久化的 marker。无新隐藏原因、schema、临时数据库或 summary 算法。
5. 生成成功后通知原 ready，直接进入同一提交段；移除 commit Deferred、等待及 caller 放行。ready 仍表示生成完成，实际完成由 finish join 或公开成功配对判定。
6. 原提交段立即持久化 marker、file evidence、tail/memento 并发 Compacted；finish 仅 join。后台不生成 autocontinue/replay，同步保持原行为；在途主请求不重发，下一请求读取成功配对。
7. `message-v2.visibleCompactions` 对所有 summary 使用既有 completed 配对集合，包括缺失 marker 的摘要。原始持久记录和计费不删除；只有模型历史投影排除 draft。
8. 原有 `hideIncomplete` 仅在真实 marker 已存在且摘要成功时保留边界；无 marker 的已完成 draft 也属于未提交，应按既有 compaction-cancelled 隐藏。

生成器将现有 withoutMarker 改为 beforeMarker。存在实际 Compaction Part 时，沿用 MessageV2.compareChronology，只让严格早于 marker 的消息进入可压缩历史；非 compaction parent 保持现有 pass-through。原始 memento、活动摘要窗口、prepare 输入和既有 tail 附加段都从这一边界前历史取得。原 overflow replayWindow 算法保持原样。

因此保留尾部由构造保证早于 marker，现有 SQL cutoff、filterCompacted 和 promptWindowProof 自然同时覆盖 marker、summary 及之后的新工作。捕获期间的新输入即使已在原始读取结果中，也继续作为原文后缀。不增加消费者补读、读取范围修补、Epoch 模式或运行时校验。

### 10.2 调度与作用域

在 `runLoop` 已完成正常退出/Goal 判定、已解析当前模型、尚未创建下一主 assistant 的位置，以最近完整 inputEstimate 水位对当前 `usable()` 计算 95%。同一 run 的后台句柄存在时不再启动。

主循环消费 ready 时只 join、释放句柄并重读历史，提交已由生成者推进。主任务结束或暂停时不为压缩强制多跑一轮。
快照由 `start` 在 marker 身份分配之后读取该 Session 原始历史，不重用 loop 较早的 `canonical`。读取沿用基线同步压缩已有的 Session 级工作，每次压缩一次，不扫描整库、不增加第二份 memento 算法；snapshot 不含下一轮尚未创建的 assistant。

`start` 创建 caller scope 的子 Scope，先登记未提交清理，再登记生成 Fiber。LIFO 关闭先中断并等待生成，随后隐藏草稿。
返回原句柄：`ready`（生成完成）、`finish`（仅 join，返回既有 continue/stop）、`close`（关闭子 Scope）。
取消/暂停/退出沿用父 scope；close 先停生成，再由原 hideIncomplete 保留成功配对、隐藏未提交草稿；费用不改。

既有硬上限触发时：有句柄就 finish 同一生成；没有就使用同一现有 run。失败的后台任务不重复启动；仍可运行主任务直到需要压缩，此时已有 stop/error 正常暴露。无新 catch-and-success 或替代压缩算法。
用户手动 compact、revert 等保留既有独占/busy 规则；本次不放宽运行中撤销。

正常与原 eligible 错误收尾保留当前 user 匹配；仅当前是 compaction marker 时，通过原 sessions.findMessage 找它之前最近的可见 user。只有该 user 的实际 ID 等于冻结 requestID，才接纳在途旧回复。marker 前新增输入会改变该来源，必须进入下一主请求。只替换原两处比较，不加 helper/状态，Goal 汇总保持原样。

### 10.3 共享状态与运输

Processor 的内部 background 输入仅抑制该后台处理器写共享 busy/idle/retry；不屏蔽错误或费用。LLM 在准备完成的 headers 上增加一个内部请求用途标识。
WS pool 用 Session + 用途分配连接，默认 conversation 与后台 compaction 分离；所有对外 session/cache 标识不变；删除 Session 时清理其全部 lane；内部 Header 在握手/HTTP 回退前剥离。
HTTP 原有请求自然并发。无 Provider 名判断、能力探测或新增协议要求。

### 10.4 复用主请求准备结果

后台启动仍先确定 marker/snapshot，早于下一主 assistant 的创建；此时主请求的工具及 System Context 尚未准备完成。因此在 run-local 保存一个 `Deferred<SessionCompaction.Prepare>`，将它交给后台的 prepare wrapper 等待。

主线继续执行原有 SessionTools、environment、instructions、MCP、消息装配。在原 `handle.process` 之前构造原硬上限分支使用的 prepare 回调，捕获这一帧的 user、agent、system、tools、permission、env.updates 及既有附加消息；将回调交给 Deferred 后清空 run-local 待交接引用。正常硬上限同步压缩和后台生成使用同一个回调，仍由现有 compactionMessages 按请求的冻结消息和 tail 装配。

后台不再另行运行手动压缩的 environment 准备，不读写新的 Context Epoch，不重新解析同一帧的工具和 MCP 指令。主线后续帧继续按既有逻辑观察实时上下文，已提交的更新不会被旧快照当成撤销。手动 compact 保留基线原有 inline prepare；移除只为错误共享准备而提取的 prepareCompaction helper。已有 Prepare 类型可导出供内部 Deferred 定型，不增加 wire API。

等待主请求准备结果的后台 Fiber 仍在同一个 child Scope；准备失败或取消时由原 Scope 中断，无新的恢复或替代请求。ready 的 join/释放仍在正常退出/Goal 判定之后、step 计数之前，不控制提交、不额外占用工作步数。

## 11. Secondary and Replacement Path Inventory

| Path | Current/proposed | Classification | Success? | Share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 低水位正常工作/高水位准备/硬上限等待 | proposed | primary-contract branches | yes | 主决策面 | 同一 owner |
| 手动与无法提前准备的同步压缩 | current | primary-contract branches | yes | 既有 | 保留同一 process |
| 后台失败后继续尚未超限的正常工作 | proposed | primary-contract branch | 仅正常主请求成功，失败摘要不成功 | 必要 | 不另起压缩重试 |
| WS 原有 transport fallback | current | existing compatibility | yes | 原范围 | 不新增或扩大 |
| 未提交 draft 取消 | proposed | diagnostic/cleanup | no | 预计 <10% | 原因与用量保留 |
| 动态 Provider 探测/另一摘要实现 | rejected | forbidden fallback | no | 0 | 不实现 |

## 12. Workaround Deletion and Replacement

将同步路径“构造 marker”和“生成/提交”之间的硬耦合收敛到同一可分阶段操作，不复制原 process。替换单 conversation 连接 key 对后台请求的错误占用；保留同 lane busy 原行为。删除中间实现的 prepareCompaction 共享 helper：手动准备回到原调用点，后台与硬上限共用真实工作帧的原 prepare 回调。无 live-history 重读、Epoch read-only 模式或额外调和算法。

原有 withoutMarker 只剔除末尾标记的逻辑由 beforeMarker 统一替换；原生成器继续覆盖同步、手动与后台路径。历史读取端保留现有 cutoff，不新增缺失摘要后的补读或替代投影。

删除旧暂存的 commit Deferred、生成后等待、caller 放行和过期注释；生成继续共用原提交段，无延迟提交兼容分支。

## 13. Forward Traceability

| Requirement/invariant | Path | File/change | Behavioral test |
| --- | --- | --- | --- |
| R1/I1 | 继续工作的轮次边界 | prompt start/ready | held summary 时第二主请求完成 |
| R2/I3 | marker 定位 -> owner 原始捕获 -> marker 前生成/选 tail -> 提交 -> 原有历史投影 | compaction/message-v2 | draft 不回放；tail=0/1、预算足够保留捕获期新输入时，已提交摘要、新指令和后续工作同时进入模型历史 |
| R3/I2 | processor compact outcome | prompt finish 现有句柄 | 摘要未释放时无超限主请求，释放后恢复 |
| R4/I6 | 通用 LLM -> lane pool | llm/ws-pool | 两条 WS 同时活动，缓存身份相同，完成后原 lane 继续 |
| R5/I4 | runner.cancel、idle/Goal pause、revert | scoped start/close | 取消前后原历史可继续，撤销后无迟到边界 |
| R5/I5/I7 | 同一 processor 与计量、rawHistory memento | processor/background + compaction | status 保持主线；失败/取消收费记录原样；连续两次后台压缩保留原始指令；手动回归 |
| R5/I5/I9 | 主工作帧 -> prepare Deferred -> 原生成器 | prompt 回调交接、compaction 既有 Prepare 类型 | 后台准备被暂缓时，主线已观察的日期更新在后续实际请求中持续出现 |
| R9/I4 | 成功提交及请求收尾 | compaction 去等待；prompt 两处 parent 匹配 | 主请求未结束已提交、技术续跑暂停无额外请求；12/64/160 机械校验 |
| R6/R7/R8/I8 | 全任务 | 仅下表文件 | numstat、package typecheck、guard stop、hooks、两轮审计 |

## 14. Reverse Traceability

| Concept | Requirement | Evidence | Why reuse alone is insufficient |
| --- | --- | --- | --- |
| run-local 单句柄 | R1/R3 | 基线硬等待 | 现有 loop 没有跨轮次生成任务 |
| ready + child scope、两处完成身份 | R2/R5/R9 | marker 先提交改变最新 user；其前新增输入不能被旧回复消费 | 复用 ready/Fiber/Scope、requestID 及既有按时间定位接口；只恢复匹配来源，不重读模型历史或改 Goal 证据 |
| 内存 marker + owner 内原始历史捕获 + 预分配 summary chronology | R2/R5 | 持久 marker 配对会启用边界；B-01 并发窗口；B-02 既有 memento 测试 | 完整复用同步 run 的先定位、后读取及 raw/active 双投影；不新增 hidden enum/schema；防止插入位置晚于生成期间工作 |
| marker 前历史划分 | R2/I3 | 捕获期新输入被选为向前 tail 会排除摘要，已执行 RED/GREEN | 修正现有 withoutMarker 的输入域；同一 process 使用已有 chronology 比较，后缀沿用原文读取，消费者无需补偿 |
| 排除未配对 summary | R2/I3 | 已运行失败实验 | 当前投影与 SQL pairing 不一致 |
| 后台状态输入 | R1/R5 | processor 写共享状态 | 新并发必须由原状态写者区分自身职责 |
| 内部运输用途/lane | R4 | busy 回退已观察 | 现有 key 无法表达独立后台连接 |
| 草稿取消清理 | R5 | 完成未提交后停止可达 | 旧完成即提交假设需用真实 marker 判定 |
| 单次 prepare 回调交接 | R5/I5/I9 | 隔离反馈显示旧快照可将主线更新从 1 条清为 0 条；共用原回调后保持 1 条 | 工作帧已经拥有全部准备结果；start 早于该结果就绪，Deferred 只交接已有回调，代替重复环境/工具准备 |

## 15. File-Level Change Plan

全部 modify，无新生产/测试文件。允许在本表已有测试文件内复用夹具；未列出的文件或接口漂移需要修订和重审。

| File | Change | Responsibility | 增删估计 |
| --- | --- | --- | --- |
| `packages/opencode/src/session/prompt.ts` | modify | run-local 启动/join/等待/关闭、原工作帧交接、正常/错误收尾 | 79-110 |
| `packages/opencode/src/session/compaction.ts` | modify | 内存 marker、边界前历史、成功即提交的共享生成段、Scope 与句柄、已有 Prepare 类型导出 | 130-200 |
| `packages/opencode/src/session/processor.ts` | modify | 后台不覆盖共享 status | 15-35 |
| `packages/opencode/src/session/llm.ts` | modify | 内部后台运输用途 | 5-15 |
| `packages/opencode/src/plugin/openai/ws-pool.ts` | modify | 通用 lane 与清理、Header 剥离 | 30-55 |
| `packages/opencode/src/session/message-v2.ts` | modify | summary pairing | 2-8 |
| `packages/opencode/test/session/prompt.test.ts` | modify | 并发、硬上限、取消/暂停/撤销、实时上下文保持 | 240-310 |
| `packages/opencode/test/session/compaction.test.ts` | modify | 同步/后台提交及计量 | 60-110 |
| `packages/opencode/test/session/message-v2.test.ts` | modify | baseline 未配对摘要回归 | 9-25 |
| `packages/opencode/test/plugin/openai-ws.test.ts` | modify | 独立 lane 与关闭回归 | 34-65 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline fails | Minimal green | Regression |
| --- | --- | --- | --- | --- |
| 1 | held summary 与主请求同时在途 | 没有提前生成 | staged start + loop integration | 不改变正常模型/工具 |
| 2 | draft 未提交不进入历史；tail=0/1、足够预算下提交后同时保留本轮摘要、新输入与后续工作；连续后台压缩携带原始用户指令 | baseline 放行孤立 summary，且不具备后台入口；已执行强化 fixture 的固定基线 RED | pairing、先定位后读取、marker 前双投影、成功直接提交 | 既有 completed/hidden pairing、并发输入、memento、完整 compaction 文件 |
| 3 | 硬水位等待已有任务 | baseline 只会新建同步 run | finish 同一任务 | 原预检、auto=false |
| 4 | 未完成取消、成功保留；技术续跑暂停正确收尾，撤回后继续正常 | baseline 无后台；旧暂存等待提交，直接移除又误判完成 | 原 Scope/配对清理和两处实际请求身份 | 原 cancel/revert/idle |
| 5 | WS 主线/后台同时完成 | 一个 key 导致 HTTP 回退 | 独立用途 key | sequential/busy/delete |
| 6 | 后台准备与主工作并行，主线已经显示的 Context Source 事实在之后请求中继续存在 | 基线缺少并行准备能力，组合场景首先不能同时运行后台与主线；不保留只区分中间实现的 Epoch 字段断言 | 交接原工作帧 prepare；后台不再充当第二个 Epoch writer | 日期/Git baseline、缓存前缀、手动压缩 |

新增断言必须能检测 baseline 的原始能力缺失或投影错误。关于 Scope 内部结构、字段名和淘汰候选专属问题的断言不保留；取消/硬上限断言与并行行为组合，避免空泛 baseline 本来也通过的孤立断言。

现有捕获用例将 preserve_recent_tokens 从 20 调至 2000，确保短捕获期消息确实能装入 tail 预算；增加每轮摘要文本已进入公开历史的断言。原始旧指令的 memento 断言保留。捕获期 steer 的“必须写进 memento 字段”断言依赖中间划分，改为最终模型输入仍含该指令，允许它按原文后缀或后续压缩的 memento 正常续接。D 脚本的 forward 计数和 Epoch 内部观测只用于定位，不进入正式测试。

本次复用原用例：装饰真实 compaction start，在 marker 分配前经 Session 服务保存新输入，公开 marker 提交后才释放主请求，检查后续主模型确实收到该指令；原后到输入、暂停、撤回、tail=0/1 和 memento 验收保留。夹具经 LayerNode 组合，不加 Goal 证据测试。

## 17. Comments

需要解释的约束包括：技术消息 ID/时间预分配、成功提交与在途快照分离、marker 后新工作原文续接、后台复用原工作帧避免重复上下文观察。按 policy 无注释配额；能由名称、类型和测试表达的内容不加注释。

## 18. Verification

| Command | Working directory | Evidence |
| --- | --- | --- |
| 第 8 节 baseline 命令 | `packages/opencode` | 已运行 red，完整真实 loop/运输/工具 |
| `bun run D:/Temp/opencode/background-projection-build.ts`；设置 `BACKGROUND_PROJECTION_PROBE=1` 后运行同 preload，`-t "isolated background summary"` | `packages/opencode` | 生成候选模块，不改仓库；1 pass/2 expect，验证 marker 配对与新增历史 |
| `bun test test/session/prompt.test.ts -t "background compaction" --timeout 30000` | `packages/opencode` | TDD 垂直 slice |
| `bun test --preload D:/Temp/opencode/background-compaction-preload.ts test/session/prompt.test.ts -t "isolated background preparation preserves" --timeout 20000` | `packages/opencode` | 当前实现 0 pass/1 fail，主线 Epoch 更新 1 -> 0，随后主请求丢失日期更新 |
| 设置 `BACKGROUND_CANDIDATE=prompt`、`BACKGROUND_EPOCH_FIX=1`，运行 `bun run D:/Temp/opencode/background-projection-build.ts` 后用同 preload 运行 `-t "background compaction|isolated background preparation"` | `packages/opencode` | 临时候选完整复用主工作回调，8 pass/39 expect；Epoch 更新保持 1 -> 1，不修改仓库代码 |
| `bun test test/session/compaction.test.ts test/session/message-v2.test.ts test/plugin/openai-ws.test.ts --timeout 30000` | `packages/opencode` | 生成、投影、运输 |
| `BACKGROUND_CAPTURE_TAIL=1`，同 preload 运行 `test/session/compaction.test.ts -t "background compaction preserves" --timeout 20000` | `packages/opencode` | 当前 1 pass/1 fail、17 expect；tail=1 第一轮实际 forward=true，模型历史缺失本轮摘要 |
| `BACKGROUND_CANDIDATE=compaction`、`BACKGROUND_CAPTURE_FIX=1`、`BACKGROUND_CAPTURE_TAIL=1`，同 builder 后执行上一行用例 | `packages/opencode` | 2 pass/28 expect；两轮 tail 均在 marker 前；原始指令及新工作保留 |
| 保留 capture candidate，清除 `BACKGROUND_CAPTURE_FIX`，设置 `BACKGROUND_CANDIDATE=prompt`、`BACKGROUND_EPOCH_FIX=1`、`BACKGROUND_CAPTURE_IMPORT=D:/Temp/opencode/background-capture-compaction-candidate.ts`、`BACKGROUND_CAPTURE_TAIL=1`，同 builder 后同 preload 运行 prompt 和 compaction 文件，过滤 `background compaction\|isolated background preparation` | `packages/opencode` | 完整组合候选 10 pass/67 expect；两轮 tail forward=false，实时更新保持 1 -> 1 |
| `BACKGROUND_CAPTURE_FIX=1`、`BACKGROUND_CAPTURE_TAIL=1`，同 preload 运行整个 `test/session/compaction.test.ts --timeout 30000` | `packages/opencode` | 79 pass/1 既有 skip/0 fail/368 expect，80 tests，73.34 秒 |
| `BACKGROUND_BASELINE=compaction`、`BACKGROUND_CAPTURE_TAIL=1`，同 builder 后运行强化捕获用例 | `packages/opencode` | 固定基线 0 pass/2 fail，均缺少 start；新增组合验收仍能捕获原始能力缺失 |
| `bun test test/session/prompt.test.ts test/session/processor-effect.test.ts test/session/revert-compact.test.ts --timeout 30000` | `packages/opencode` | 生产路径相关回归；使用仓库实际存在的撤销用例路径 |
| `bun typecheck` | `packages/opencode` | 接口兼容与类型 |
| `bun script/guard/check.ts . --files <本任务代码路径逗号列表>`；`bun script/guard/gate.ts stop --files <同列表>` | repo root | 保留原 guard、选择测试与 gate |
| `git diff 490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0 --numstat -- <本任务代码文件>` | repo root | 硬文件/增删预算和净增/大文件限制 |
| 正常 commit hooks，无 skip | repo root | 原提交检查链 |
| formal flag 下 comparison preload 跑两文件 `-t "background compaction"`，包目录 | `packages/opencode` | D 候选 10 pass/75 expect；原三个 Abort 时点 3 pass/89 expect；旧暂存即时提交 RED、固定 R1 缺并行 RED |
| 同 preload、formal flag，`IMMEDIATE_REFERENCE=r8` 后跑 `-t "background compaction keeps"`；清 reference 重跑 | `packages/opencode` | 旧候选漏处理 marker 前输入，0 pass/1 fail；来源匹配后 1 pass/3 expect。初始化失败及未固定提交顺序的试验不作行为证据 |
| `bun run D:/Temp/opencode/immediate-compaction-comparison.ts measure quality`；`immediate-formal-tests.ts measure-tests` | root | 追加源 8+4=12、测 45+19=64；逐函数无新增违规，新增行均长通过原规则 |
| `git diff 395a83877d0 --numstat -- <任务路径>` | root | 追加源 <=12、测 <=64、PLAN <=160；实施及提交前重算 |

已完成真实远端实验：OAuth 双连接约202K 与 LiteLLM HTTP约199K，后者摘要完成后交替8次再续主线，warm weighted hit 99.9732%；原始证据在 D 临时目录。该证据不重复消耗额度，也不宣称生产异步生命周期已经验证。
隔离 raw prompt 候选相对固定基线为 62 加/17 删，净增 45；直接调用原 Guard shape 分析器，基线与候选均为 cc-excess=240、depth-excess=7、await/poll=0，逐函数无新增违规。候选运行验证不替代正式 package typecheck 和完整 Guard/Gate。
raw compaction 候选为 95 加/47 删；同一 Guard 分析器的 cc-excess 从 43 降至 42，depth-excess=1、await/poll=0，逐函数无新增违规。加上其他四个已保留生产文件，组合候选约 265 行增删；正式落地仍按固定基线重新计量。
多分钟 Provider 生成用 Deferred 模拟相同完成顺序，不用固定 sleep 让自动化测试等待数分钟。真实长时负载收益需部署后测量，不把 70% 历史估计写成运行时门禁或保证。

## 19. Diff Budget

| Metric | Estimate / hard cap | Justification |
| --- | --- | --- |
| Files added | 1 plan；0 production；0 tests | 用户要求唯一方案；不新增 helper |
| Production files | 6；hard <=8 | 上表为完整 owner 链 |
| Production added+deleted | 250-350；hard <=640 | 已有主体保留；删除错误共享 helper，交接已有工作帧 |
| Test files | 4；hard <=6 | 复用已有 fixture |
| Test added+deleted | 345-510；hard <=640 | 聚焦真实行为，增加一个并行上下文的组合场景 |
| Generated / migration / config | 0 | 不改公共协议或持久字段 |
| V2 runtime/type changes | 0 planned | 最多类型/接口兼容；需要时必须先修订 |
| Guard source net / big-file net | <=300 / <=100 | 不修改阈值，不加放行 trailer 绕过 |
| 本次追加（395a83877d0） | 生产 <=12；测试 <=64；PLAN <=160 | 与 R1 总预算同时校验；当前候选生产 12、测试 64 |

## 20. Real Risks and Open Decisions

已证实：未配对摘要会回放；同 Session WS busy 会回退；多个 processor 竞争状态；重复准备还会把冻结窗口误作 Epoch 撤销依据。由对应 owner 修复，不增加 Provider/模型 Gate。上下文问题通过复用原准备结果消除，不修改 Epoch 的真实撤销规则。

捕获期 tail 越过 marker 的上下文丢失已通过真实服务测试复现；目标修正直接限制可压缩历史的逻辑边界，保留读端的既有保证。

### Open Decisions Requiring the User

产品设计无待定项。用户排除 Goal 证据扩展。原 stash 已恢复清理。最新授权仅隔离索引中的并行 hunk，再正常提交本任务的暂存内容；保留全部工作区修改，不使用会重取重叠文件工作区内容的 commit --only。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| LiteLLM 跨账号切换缓存 | 实验仅一个上游 route | 原路由由上游决定 | R1 |
| WebSocket 增量续接 | 先前实验独立优化 | 本任务不使用 previous_response_id | R1 |
| 真实多分钟工作负载长期收益 | 历史模拟而非本实现部署指标 | 目前同步等待 | R1 |

### Rejected Speculation

不增加 crash 自动重试、动态水位、Provider 能力注册表、全历史摘要 hash 校验。既有 runner/exclusive 保证阻止并发 revert，不在摘要里再建撤销 Gate。

## 21. Audit Contract

审计原始需求与本 revision 全部 owner、接口和修改；不由聊天估算或 builder 自述放行。审计员自行加载 skill/policy。主 agent 不预读审计材料，原样记录 finding 与 verdict。用户已批准本次新周期方案最多6轮、实现最多3轮，已用方案4轮、实现1轮；旧记录保留。新需求按完整更新范围审计，不可用不改为自审。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Concepts/files added/removed |
| --- | --- | --- | --- |
| R1 | 全文 | 初始 | 仅本文；实现未开始 |
| R2 | §10、13、14、16 | B-01：start 不再接收 loop 的旧历史；沿用同步 run 先 marker 定位、后在 owner 中捕获活动历史的顺序 | 删除“调用方传冻结历史”接口；不增加文件/状态/Provider 分支；增加 tail=0 并发输入行为覆盖 |
| R3 | §10、13、14、16 | B-02：start 改用基线已有 session.messages 取得原始 Session 历史，由现有 process 保持 raw memento / active summary 两种投影 | 不新增状态/方法/文件；增加实际后台入口连续两次压缩的 memento 行为覆盖 |
| R4 | §4-20、23 | 实施自查的日期更新隔离反馈：旧快照参与实时 Epoch 调和导致主线更新退休；临时候选改为共用原工作帧后通过。B-01/B-02 的修复保留 | 增加一次原 prepare 回调的 Deferred 交接，删除中间 prepareCompaction helper；不新增文件、Epoch API/模式、历史重读、Provider Gate。补同一主请求 seam 的上下文组合验证，修正撤销测试命令路径 |
| R5 | §7-18、23 | B-03：捕获期新输入进入可压缩 head/tail，产生越过 marker 的保留锚点，读取排除摘要；实测当前失败、边界前划分候选通过 | 修正现有历史划分，marker 后消息保留为原文后缀；保留全部原主体和工作帧交接。强化预算与摘要存在断言，撤回依赖中间表示的 steer-memento 断言，改为模型输入行为；6 生产/4 测试、无新增文件/状态/读取补偿 |
| R6/R7 | 即时提交候选 | B-05 实际请求身份、B-06 Goal 证据；原结论见下方及完整归档 | 本次用户明确排除 Goal 证据扩展 |
| R8 | §1、8-19、23 | 按最新 12/64/160 收敛；保留 B-01 至 B-04、修正实际请求收尾；B-06 按用户新范围排除 | 只改两生产文件共12行，两测试文件；无 helper、Goal 证据读取/状态/接口 |
| R9 | §10、14、16、18-23 | B-07：marker 前输入改变原请求来源；公开提交屏障下旧候选 RED、来源匹配 GREEN | 复用既有按时间查询，保持12行；真实 start 装饰和单请求并发夹具在原两测试文件内，合计64行；不改 Goal |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01 | none | BLOCK | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 2 | R2 | yes | B-02；B-01 resolved | none | BLOCK | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 3 | R3 | yes | No blocking findings | B-01/B-02 resolved | APPROVE | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 4 | R4 | yes | B-03 | B-01/B-02 remain resolved | BLOCK | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 5 | R5 | yes | No blocking findings | B-01/B-02/B-03 resolved | APPROVE | ses_d562cbb8fffeHQOdHv1cACT6k3 |

新周期前两轮完整报告保存在 `D:/Temp/opencode/background-compaction-audit-history.md`，同一审计任务 `ses_d5380a937ffeFV06dbF3HVFv0y`；以下 verdict 原样保留，旧 R1-R5 报告不动。

**BLOCK — canonical plan R6，新周期方案审计第 1 轮，全范围。**
**BLOCK — canonical plan R7，新周期方案审计第 2 轮，全范围。**

R8 独立审计 `ses_d533930b0ffe1lKQ31eUfrsTMr`，B-07 指出 marker 前新输入可能未执行；完整报告保留于该会话，B-06 按用户新范围排除。
**BLOCK — canonical plan R8，新周期方案审计第 3 轮，全范围。**

R9 独立方案审计 `ses_d533930b0ffe1lKQ31eUfrsTMr`，完整报告保留于该会话；以下 N-01 分类为 Non-blocking。
- **N-01：隔离候选仍有类型收尾项。** 新 `findMessage` 调用带有 `NotFound` 错误通道，候选尚未沿用既有调用点的错误归一，而 `runLoop` 保持无 typed-error 合同。见 `packages/opencode/src/session/session.ts:502-505`、`packages/opencode/src/session/prompt.ts:1827`、`:1819-1823`。正式实现须按既有合同闭合该通道，并通过 R9 的包级 typecheck；此项属于候选实现收尾，不改变已审计的方案职责和接口。
No blocking findings.
**APPROVE — 仅适用于 canonical plan R9，新周期方案审计第 4 轮，全范围。**
可原样记录本轮结论，批准 R9 后进入正式 TDD 实施。最终完成仍须通过六文件相关回归、包级 typecheck、原 GUARD/GATE、独立实现审计及正常提交 hooks。
本轮执行了只读 Git 检查，并直接核对源码、测试、隔离候选及方案；未独立运行 Bun 测试、typecheck 或 GUARD/GATE。

### R1 独立审计原文

```text
## Blocking findings

### B-01 冻结历史与 marker 之间的新输入会被裁剪出模型历史

- **Violated invariant:** R2 / I3：摘要替换必须保留冻结快照之后新增的消息，包含后台任务启动前已经提交的新输入。
- **Evidence class:** reachable
- **Producer and execution path:**  
  1. `runLoop` 读取活动历史 H。  
  2. 另一个正常 `promptAsync` 请求把用户消息 U 持久化，然后加入正在运行的 runner。  
  3. 按方案，后台 `start` 接收已经冻结的 H，此时才预分配 marker 和 summary；因此 U 的持久化顺序早于 marker，却没有进入 H。  
  4. 在受支持的 `compaction.tail_turns: 0` 配置下，摘要提交后没有 `tail_start_id`。历史读取从 marker 开始，U 既不在摘要中，也不在保留后缀中。
- **Source evidence:**  
  - 用户消息先保存、再进入 loop：`packages/opencode/src/session/prompt.ts:1561`、`:1595`；实际持久化位于 `:1549`。  
  - 活动历史读取与后续模型解析分开：`packages/opencode/src/session/prompt.ts:1900`、`:2203`。  
  - `tail_turns` 接受非负整数，包括 0：`packages/core/src/v1/config/config.ts:181`。  
  - 0 明确产生无尾部边界：`packages/opencode/src/session/compaction.ts:273`。  
  - 无尾部时从 marker 开始读取：`packages/opencode/src/session/message-v2.ts:1567`。
- **Canonical-plan evidence:** §10.1 第 1、3、4、6 项及 §10.2；对应 `docs/plans/background-compaction.md:169-175`、`:180-183`。方案先接收冻结历史，随后分配边界身份，仅保证排在下一条主 assistant 之前。
- **Responsibility owner:** `SessionPrompt` 的快照交接与 `SessionCompaction` 的裁剪边界构造。
- **Concrete behavioral consequence:** 已接收的用户指令仍保存在数据库中，但在摘要生效后退出模型历史，且摘要没有包含它；Agent 后续可能直接忽略该指令。
- **Pre-R1 baseline behavior on the same path:** 同步 `run` 先创建 marker，再读取历史；在 marker 之前已经完整提交的 U 会进入压缩输入。见 `packages/opencode/src/session/compaction.ts:774-779`。
- **Round basis (later rounds):** 不适用；首次审计 R1。
- **Minimal correction direction:** 在现有快照／边界交接处绑定同一个裁剪点，保证快照之外、marker 之前的消息仍作为未压缩后缀保留，并用 `tail_turns: 0` 下的并发输入验证。

## Non-blocking findings

无独立的非阻塞记录问题。

## Follow-up

真实多分钟工作负载的长期收益、上游跨账号路由对缓存的影响，继续按方案 §20 作为部署后跟踪项。

## Rejected speculation

- 崩溃后自动恢复后台请求不在本次要求和既有能力内，无需新增恢复设施。
- 运行中直接撤销已有 busy/exclusive 边界；无需另建后台撤销注册表。
- 远端实验的缓存命中率仅适用于其测试端点，不能据此要求 Provider 白名单或能力探测。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| 当前生产路径 | 已从 TUI `promptAsync` 追到 V1 handler、`SessionPrompt`、processor 和 compaction |
| 提前生成、主线继续、硬上限等待 | 方案已映射至 prompt 调度与原有 processor 预检 |
| 摘要替换与新增历史保留 | **B-01 阻塞**；冻结点与裁剪点之间存在输入丢失窗口 |
| 取消、暂停、撤销、手动压缩 | 已核对 runner、作用域及既有互斥边界；方案沿用这些 owner |
| 状态、计量、运输 | 后台状态隔离、共用计量路径及 WS lane 均有直接并发依据 |
| 文件与行数范围 | 计划为 6 个生产文件、4 个测试文件，估计处于用户上限内；实际预算须按最终 diff 验证 |
| V2、Feature B、公共协议 | 文件计划保持本次范围；V2 runtime 无计划改动 |
| 验证与提交 | TDD、包级 typecheck、GUARD/GATE 和正常 hooks 已列出；当前仍为实施前阶段 |

反向追踪中，单句柄、提交协调、草稿投影排除、状态隔离和运输用途都有本次功能依据。方案级结构保持原有模块和生成实现；实际代码质量须在实现审计中确认。

## Primary-path and fallback verdict

同步、手动与后台压缩复用 `processCompaction` 的方向符合单一主路径要求；硬上限等待已有任务、取消清理及保留现有 WS 回退均已分类。

**主路径当前受 B-01 阻塞。** 修正应留在快照与历史边界的现有交接处，保持一套生成／提交路径。

## Release verdict

**BLOCK — 审计对象：canonical plan R1，基线 `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0`。**

本轮覆盖原始需求、全部计划修改区域及其直接生产者／消费者。B-01 修订后需递增 revision，并重新进行全范围方案审计。

验证范围：本轮执行了只读 git 检查，并直接读取源码、测试和实验文件；Bun 测试、typecheck、GUARD/GATE 尚未独立运行。
```

### R2 独立审计原文

```text
## Blocking findings

### B-02 活动窗口快照会丢失跨压缩保留的原始用户指令

- **Violated invariant:** I5：保留既有压缩质量与行为；当前实现明确保证重复压缩后仍按预算携带原始用户指令。
- **Evidence class:** reachable
- **Producer and execution path:**  
  1. 第一次压缩把某条原始用户指令移出活动窗口，同时将其有界原文保存在 marker 的 `recent_user_messages` 中。  
  2. Agent 继续工具轮次，随后启动下一次后台压缩。  
  3. R2 的 `start` 只读取 `MessageV2.filterCompactedEffect`，原始用户消息已在该读取范围之外。  
  4. 共用 `processCompaction` 从收到的 `rawHistory` 采集 memento；采集器跳过所有 compaction marker，因此也不会读取旧 marker 内保存的原文。  
  5. 新边界取代旧边界后，这条指令失去既有的有界原文保留通道。
- **Source evidence:**  
  - 基线在创建 marker 后读取原始历史：`packages/opencode/src/session/compaction.ts:774-779`。  
  - memento 刻意从过滤前的 `rawHistory` 采集：`packages/opencode/src/session/compaction.ts:439-452`。  
  - 采集器跳过 compaction marker：`packages/opencode/src/session/compaction.ts:117-130`。  
  - 活动窗口读取从最近压缩边界开始：`packages/opencode/src/session/message-v2.ts:1562-1569`。  
  - 既有回归测试明确要求第二次压缩继续携带第一次压缩前的原始指令：`packages/opencode/test/session/compaction.test.ts:1863-1916`。
- **Canonical-plan evidence:** §10.1 第 1 项、§10.2，`docs/plans/background-compaction.md:169`、`:183`；两处明确将后台输入限定为活动窗口。
- **Responsibility owner:** `SessionCompaction` 的快照读取与 memento 采集。
- **Concrete behavioral consequence:** 相同会话采用后台压缩后，重复压缩会丢失基线仍会保留的有界原始指令。当前同步路径测试仍可能通过，因为它直接向 `process` 传入完整原始历史，没有覆盖新 `start` 的读取语义。
- **Pre-R1 baseline behavior on the same path:** 每次同步压缩读取原始历史，再分别执行活动窗口过滤与原始用户指令采集；旧指令即使已经退出活动窗口，仍有进入下一次 memento 的预算机会。
- **Round basis (later rounds):** strict class：本轮首次确认的基线行为回归；按 Re-audit Rounds 规则阻塞。
- **Minimal correction direction:** 在 Compaction owner 保留既有原始用户指令的有界 memento 采集语义，活动窗口限制仅用于摘要生成，并通过实际后台入口验证连续两次压缩。

## Non-blocking findings

**B-01 已解决。** R2 删除了调用方传入旧历史的接口，改为先确定 marker 边界，再由 Compaction owner 捕获历史；此前“旧快照之后、marker 之前已经完整提交”的输入会进入快照。见 `docs/plans/background-compaction.md:169`、`:183`。

Revision Delta 与实际方案变更一致；该修订没有增加文件、运行状态或 Provider 分支。

## Follow-up

长期负载收益、上游跨账号路由对缓存的影响，继续保持为部署后跟踪项。

## Rejected speculation

- 无需为 B-01 再增加并发输入注册表、撤销注册表或 Provider 门禁。
- 已有 busy/exclusive 与 runner 作用域继续承担撤销互斥和取消生命周期。
- 远端缓存实验无需扩展为所有 Provider 的命中率保证。

## Requirement and traceability coverage

| 范围 | 本轮结果 |
|---|---|
| V1 生产入口及完整调用链 | 已复核；源码仍处于原基线 |
| 提前生成、主线继续、硬上限等待同一任务 | 调度、句柄及原有预检的映射保持完整 |
| 同期新增消息保留 | B-01 的快照交接问题已解决 |
| 既有压缩质量与用户指令保留 | **B-02 阻塞** |
| 取消、暂停、撤销、手动压缩 | 原有作用域和互斥路径保持在方案内 |
| 后台状态、计量、运输用途 | 对应 owner 和行为测试保持完整 |
| 文件及增删预算 | 仍计划修改 6 个生产文件、4 个测试文件；最终以实际 diff 和门禁结果判定 |
| V2、Feature B、协议和依赖 | 范围保持原约束 |
| TDD、GUARD/GATE、审计后提交 | 验证步骤仍完整，尚待实施执行 |

反向追踪未发现本轮增加无依据的生产概念。方案级模块划分保持内聚；B-02 要求恢复现有输入语义，不需要新增架构。

## Primary-path and fallback verdict

同步、手动和后台压缩继续共用一套生成／提交路径；现有运输回退保持原范围。

**主路径因 B-02 暂不放行。** 活动窗口读取可以服务摘要生成，但当前方案把原始指令采集也一并收窄，改变了既有行为。

## Release verdict

**BLOCK — canonical plan R2。**

本轮覆盖原始需求、完整 R2、全部计划修改区域及相关生产者／消费者；B-01 关闭，B-02 保持阻塞。修订后需递增 revision，再进行全范围方案审计。

验证范围：已执行只读 git 检查并直接复核源码和测试；生产实现尚未开始，本轮未运行 Bun 测试、typecheck 或 GUARD/GATE。
```

### R3 独立审计原文

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

此前两项阻塞均已解决：

- **B-01：已解决。** `start` 先确定 marker 边界，再由 Compaction owner 读取历史，保留 `tail_turns: 0` 下的并发输入。见 `docs/plans/background-compaction.md:169`、`:183`。
- **B-02：已解决。** R3 恢复使用现有 `session.messages` 获取原始 Session 历史，共用 process 分别采集原文 memento、生成活动窗口摘要，与基线 `packages/opencode/src/session/compaction.ts:439-452` 一致；实际后台入口的连续压缩测试已纳入 §16。

Revision Delta 与方案变更一致；R3 复用现有读取和投影，没有增加状态、方法、文件或另一套 memento 算法。

## Follow-up

真实多分钟工作负载的长期收益、上游路由对缓存的影响，继续按 §20 跟踪，不影响本次方案放行。

## Rejected speculation

无需增加崩溃恢复设施、Provider 能力注册表、额外撤销状态或全历史 hash 校验。现有 runner、作用域及 busy/exclusive 边界继续承担对应职责。

## Requirement and traceability coverage

本轮覆盖原始需求、完整 R3、全部计划修改区域及直接受影响的生产者／消费者。

| 要求 | 覆盖结果 |
|---|---|
| 主 Agent 继续工作、接近硬上限等待同一压缩 | 已映射至提前启动、就绪采用及既有 processor 预检 |
| 保留同期新增内容 | marker 先定位、owner 后捕获；提交后重新装配历史 |
| 保留原始指令及既有压缩行为 | 恢复 raw memento／active summary 双投影，补实际后台重复压缩覆盖 |
| 终止、暂停、撤销、手动压缩 | 复用原有运行作用域和互斥规则，包含未提交草稿清理 |
| 状态、计量、运输 | 对应 owner、接口及行为测试完整 |
| 文件与行数限制 | 计划为 6 个生产文件、262–423 行增删；4 个测试文件、335–555 行增删；无新增生产或测试文件 |
| V2、Feature B、GUARD/GATE | 范围保持约束；既有门禁及正常提交 hooks 保留 |

方案级代码质量符合最小内聚方向：复用现有生成实现和读取接口，不新增 helper 文件、依赖或公共配置。实际代码质量与预算由实现审计确认。

## Primary-path and fallback verdict

通过。同步、手动和后台压缩共用一套生成／提交语义；硬上限等待已有任务，失败摘要不伪装为成功，也不启动替代压缩算法。现有 WS 运输回退保持原范围。

## Release verdict

**APPROVE — 仅适用于 canonical plan R3，基线 `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0`。**

可按政策原样记录本轮审计结果，将 R3 标记为 approved 后进入 TDD 实施。

本轮验证包括只读 git 检查、源码及测试复核；生产实现尚未开始，最终完成仍须通过实际测试、typecheck、GUARD/GATE 和独立实现审计。
```

### R4 独立审计原文

```text
## Blocking findings

### B-03 捕获期新增消息成为 retained tail 时，读取窗口会排除摘要本身

- **Violated invariant:** I3：成功提交后的模型历史必须同时包含摘要及未压缩后缀。
- **Evidence class:** reachable
- **Producer and execution path:**
  1. `start` 先预分配 marker、summary 的身份和创建时间。
  2. 在随后读取 Session 历史之前，正常并发 prompt 提交短用户消息 U；U 排在这两条预分配消息之后，并进入本次快照。
  3. 使用受支持的 `tail_turns: 1`，且保留预算足以容纳 U 时，现有 `select` 会把 U 选为 `tail_start_id`。
  4. 提交后，历史读取以 U 为下界。由于 marker 和 summary 都早于 U，两者均被 SQL 范围排除。
  5. 下一主请求只看到 U 及后续工作，已经压缩的历史也失去了摘要表示。
- **Source evidence:**
  - 两条技术消息先分配，再读取历史：`packages/opencode/src/session/compaction.ts:819-833`。
  - 后台 summary 使用预分配时间覆盖正常生成时间：`packages/opencode/src/session/compaction.ts:503-507`。
  - 最近一轮能装入预算时直接成为 tail：`packages/opencode/src/session/compaction.ts:301-338`。
  - 读取下界直接采用 `tailStartID`：`packages/opencode/src/session/message-v2.ts:1567-1569`。
  - SQL 按持久化时间／ID 排除下界之前的消息：`packages/opencode/src/session/message-v2.ts:1007-1026`；prompt proof 同样如此，见 `:1617-1623`。
- **Canonical-plan evidence:** §10.1 第 1、3、6 项及 §10.2，`docs/plans/background-compaction.md:176-190`；方案保留上述身份顺序及现有 tail 选择、历史读取方式。
- **Responsibility owner:** `SessionCompaction` 的提交边界与历史投影读取范围。
- **Concrete behavioral consequence:** 压缩成功后，摘要和 marker 的 memento 一起退出下一次模型输入，造成上下文丢失。现有新增测试使用 `preserve_recent_tokens: 20`，不能保证覆盖“捕获期新增 U 被实际选为 tail”的条件，见 `packages/opencode/test/session/compaction.test.ts:428-473`。
- **Pre-R1 baseline behavior on the same path:** 同步路径在读取快照之后才创建 summary；同样在 marker 后、快照读取前提交的 U，会早于 summary，因此以 U 为下界仍能读到摘要。后台预分配 summary 的新顺序使摘要也落到了读取下界之前。
- **Round basis (later rounds):** strict class：本轮首次确认的上下文丢失及基线行为回归。
- **Minimal correction direction:** 在现有压缩边界路径保证读取范围同时覆盖 marker／summary 和全部未压缩后缀，并增加捕获期新增消息被实际保留为 tail 的行为验证。

## Non-blocking findings

- **B-01、B-02 的修复继续保留。** marker 先定位、owner 后捕获原始历史，以及 raw memento／active summary 双投影均仍在 R4 中。
- R4 的工作帧回调交接有直接依据：重复 `environment` 准备会把冻结历史当作实时可见历史，触发 Epoch 更新退休；`SessionContextEpoch.reconcile` 的 anchor 检查可直接确认这一后果。见 `packages/opencode/src/session/context-epoch.ts:52-59`。
- 删除重复准备 helper、交接原有回调的方向符合职责归属。新增 Deferred 用于连接既有准备阶段，无需新增 Epoch 模式或第二套调和算法。

## Follow-up

真实长期负载收益、上游路由对缓存的影响，继续按方案 §20 跟踪。

## Rejected speculation

- 无需为上下文问题增加 Epoch read-only 模式、Provider 门禁或额外历史校验。
- 当前工作树中待删除的重复准备 helper 已被 R4 明确列为修正对象；其已记录的 RED 不单独构成对目标方案的阻塞。
- B-03 来自合法并发输入及既有 tail 配置，不依赖异常时间戳、损坏数据或恶意输入。

## Requirement and traceability coverage

本轮复核了完整 R4、固定基线以来的任务相关生产与测试 diff，以及直接影响的调用路径。

| 要求 | 结果 |
|---|---|
| 提前生成、主线继续、硬上限等待同一任务 | 调度、预检及任务生命周期映射保持完整 |
| 保留同期工作与压缩后的上下文 | **B-03 阻塞** |
| 跨压缩原始指令保留 | B-02 修复保持 |
| 终止、暂停、撤销、失败及计量 | 原有 owner 与计划验证保持覆盖 |
| 实时 Context Source 更新 | R4 已定位首次错误交接，修正方向与证据一致 |
| 范围和预算 | 当前任务 diff 为 6 个生产文件、338 行增删；4 个测试文件、301 行增删；R4 后续修改仍须重新计量 |
| V2、Feature B、GUARD/GATE | 范围保持约束，最终验证仍明确待执行 |

方案级模块结构保持内聚；实际代码质量、最终测试与门禁结果仍由实现审计判定。

## Primary-path and fallback verdict

共用生成／提交路径及复用原工作帧的方向成立；未发现 R4 新增替代成功路径。

**主路径当前受 B-03 阻塞。** 修正应落在现有边界与后缀的组合语义内，保持一套权威历史投影。

## Release verdict

**BLOCK — canonical plan R4。**

本轮为全范围方案复审。B-01、B-02 保持关闭；B-03 修订后需递增 revision 并重新审计。

验证范围：已执行只读 git 检查，直接读取相关 diff、源码、测试及隔离候选脚本；B-03 为源码可达性证明，本轮未执行额外测试或门禁。
```

### R5 独立审计原文

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

此前三项阻塞在 R5 的目标方案中均已解决：

- **B-01：已解决。** 保留先确定 marker、再由 Compaction owner 捕获原始历史的顺序。
- **B-02：已解决。** memento 继续从原始历史采集；活动摘要与原文保留共用既有实现。
- **B-03：已解决。** `beforeMarker` 将可压缩历史和 tail 选择限定在 marker 之前；之后的新输入保持为原文后缀。现有 SQL cutoff 和 prompt proof 因此能同时覆盖 marker、summary 及后续工作。见 `docs/plans/background-compaction.md:178-189`。

已直接核对隔离候选的历史划分及调用点。修订留在边界生产者，没有增加消费者补读、替代投影、状态或生产文件。

测试调整也与行为合同一致：提高 fixture 的保留预算以覆盖 B-03，保留旧原始指令断言，并用最终模型输入验证捕获期新指令。

## Follow-up

长期工作负载收益、上游路由对缓存的影响，继续按方案 §20 跟踪，不阻塞本次方案审批。

## Rejected speculation

- 无需增加读取端补偿、缺失摘要后的补读、Epoch 特殊模式或 Provider 门禁。
- marker 后的新输入保留为原文后缀即可满足要求，无需强制写入本轮 memento 字段。
- 撤销和取消继续由既有 runner、Scope 与 busy/exclusive 边界负责。

## Requirement and traceability coverage

本轮覆盖原始需求、完整 R5、全部计划修改区域、保留的任务 diff，以及相关生产者／消费者。

| 要求 | 审计结果 |
|---|---|
| 提前生成、主 Agent 继续工作 | 调度及后台生命周期映射完整 |
| 接近硬上限等待同一任务 | 保留原有预检与单任务等待路径 |
| 摘要、新输入和后续工具工作同时保留 | marker 前生成／选 tail，marker 后原文续接；强化测试覆盖足够 tail 预算 |
| 跨压缩原始用户指令保留 | raw memento 语义保留，包含连续后台压缩验证 |
| 实时上下文更新 | 保留 R4 的原工作帧回调交接，消除重复 Epoch 调和 |
| 终止、暂停、撤销、失败及计量 | 既有 owner、作用域和计划测试保持覆盖 |
| 文件、行数及 V2 范围 | 仍为 6 个生产文件、4 个测试文件，无新增生产／测试文件；最终按固定基线计量 |
| GUARD/GATE 与提交 | 原门禁和正常 hooks 保留，最终验证仍明确待执行 |

方案级代码质量符合最小内聚方向：修正现有历史划分，复用已有 chronology 比较、生成器和工作帧；未引入另一套压缩算法或补偿路径。

## Primary-path and fallback verdict

通过。同步、手动和后台压缩继续共用同一生成／提交语义；非 compaction parent 保持原有 pass-through，现有运输回退保持原范围。

R5 对 B-03 的修正恢复了边界生产者的正确输入域，避免将读取端扩展为补偿系统。

## Release verdict

**APPROVE — 仅适用于 canonical plan R5，固定基线 `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0`。**

可原样记录本轮 verdict，将 R5 标记为 approved 后实施该修订。此次批准仅放行方案，最终实现仍须通过完整测试、typecheck、全文件 GUARD/GATE、独立实现审计及正常提交 hooks。

本轮执行了只读 git 检查，直接复核源码、候选及测试转换；未独立重跑 Bun 测试或门禁。
```

## 23. Implementation Evidence

本修订已按 R9 正式落地，本Goal为生产6/274、测试4/457；相对旧暂存的本任务增量为生产12、测试64。固定R1不变；并行提交f5d9ca1df80在两个重叠文件另有17行已提交差异，当前HEAD到索引仍仅含本Goal完整diff。以下R5记录为历史，新验证另列。

### R9 Verification
- 包目录 `bun test test/session/prompt.test.ts -t "background compaction is adopted" --timeout 30000`：RED 未即时提交；仅改 compaction 后 GREEN，1 pass/7 expect。
- 包目录 `bun test test/session/prompt.test.ts -t "background compaction commits before a paused" --timeout 30000`：RED 实际4次请求；两处来源匹配后 GREEN，1 pass/7 expect。
- 正式两文件 `-t "background compaction"`：初版10 pass/75 expect，17.01秒；等价整理后10 pass/67 expect，16.56秒；正式代码三个 Abort 时点：3 pass/89 expect，8.57秒。
- `bun typecheck` 初次报 prepare 夹具仍需 Session 服务；显式提供已捕获 ssn 后 exit0，服务两项回归2 pass/32 expect。N-01 沿原调用点使用 Effect.orDie 闭合，未抑制类型或错误。
- `background-compaction-r9-guards-1-{check,gate}.json`：原十文件 GUARD 0错误/0提示、133.976秒、exit0；GATE stop 134.478秒、exit0，全包仍按原策略交 preflight。
- 六文件完整回归 `background-compaction-r9-full-1.json`：420 pass/16既有skip/0 fail，693.97秒、exit0；代码未变后才整理测试夹具。
- 原 stagedSize 初次检出两个测试文件新增行均长超限。夹具改用原生 Layer.flatMap/Context.get；公开 poll 已证明摘要存在，末尾 ID 检查已证明 late 存在，移除相同事实的重复断言及一次性 marker 变量。保留行为覆盖、12/64预算及全部规则；最终 hits=[]、notes=[]，typecheck exit0。
- 第二次组合工作树验证 `background-compaction-r9-full-2.json`：421 pass/16既有skip/0 fail、793.85秒、exit0，包含并行任务新增用例。`r9-guards-2-{check,gate}.json`：10文件0错误/0提示、139.019秒、exit0；gate stop178.919秒、exit0。
- 用户授权后仅把 reviewerEvidence 的并行 SQL hunk 移出索引，工作区文件 hash 前后一致；processor 的并行改动保持未暂存。仅本任务的10个代码路径与本方案留在索引，后续正常 commit 只提交该索引。
- 独立暂存树846ae9f4c1d676cdc508bbfc5a61cea0f03d3d9e导出至D:/Temp/opencode/r9-owned-snapshot；包目录bun typecheck exit0；正式十项10 pass/67 expect、21.53秒。r9-owned-full-1.json记录正确六文件完整回归420 pass/16既有skip/0 fail、863.98秒、exit0，开始12:16:36.554Z、结束12:31:00.663Z。
- 并行任务在验证期间单独提交f5d9ca1df80。对照其提交及HEAD到索引的差异，两个重叠文件仅增加已提交的独立任务hunk，本Goal状态隔离和完整配对hunk原样保留；组合工作树421项回归覆盖了两者共存。
- 当前正式首个并行用例配合D loader重放固定R1：0 pass/1 fail，background summary did not overlap the continuing main turn；该断言继续检出原始能力缺失。

### Actual Files and Diff
R5 已按批准范围落地，为 §15 的 6 个生产文件和 4 个测试文件，无新增生产或测试文件。
相对固定基线的当前统计为生产 274 行增删、测试 437 行增删。生产净增 114 行，已有大文件 prompt.ts 净增 49 行，均在原预算内。第二轮实现审计时为 270/404 行；提交阶段只展开五文件的新增行布局，完整 TypeScript 语法树及叶节点文本比对均一致。
原 Guard 的复杂度反馈通过在原文件内拆分既有 overflow replay 和水位判断解决。错误的 prepareCompaction 共享 helper 已删除；手动 compact 恢复基线原准备段，正常与后台压缩交接同一工作帧。withoutMarker 已统一替换为 marker 前历史划分；读取端未增加补偿路径。

### Red-Green Test Evidence
包目录均为 `packages/opencode`。

- `bun test test/session/prompt.test.ts -t "background compaction keeps" --timeout 15000`：先 0 pass/1 fail，摘要未与主请求重叠；接入生产路径后 1 pass/2 expect。
- 正式 fixture 使用已完成助手的 `inputEstimate.input=87000`，与生产 prepared 水位一致；provider usage 不替代该字段。D 目录原反馈脚本同步采用此更强数据。
- `bun test test/plugin/openai-ws.test.ts -t "separates background compaction" --timeout 15000`：修改前只建立 1 条连接，修改后分路通过；完整文件 35 pass/159 expect。
- D 目录 loader 读取固定基线的真实 `message-v2.ts`，运行正式 `holds an unpaired summary`：基线多放行一条 summary，0 pass/1 fail；工作树 1 pass/2 expect。
- 同法读取固定基线真实 `compaction.ts`，运行正式 `background compaction preserves`：基线不具备 start，0 pass/2 fail；工作树 2 pass/24 expect，覆盖 tail=0/1、捕获前新增输入、生成后追加工作及连续两次 raw memento。
- 主请求 6 个生命周期用例以固定基线的真实 prompt 模块重放，0 pass/6 fail，均先检出缺少并行能力；工作树主请求与 compaction 合计 8 pass/59 expect，覆盖失败时主状态保持 busy、HTTP overflow 等待同一任务、取消后撤销继续、完成摘要后暂停。
- 日期并发隔离用例在当前实现为 0 pass/1 fail；公开 Epoch prepare 返回的更新数量从 1 变为 0，后续真实主请求丢失此前已出现的日期事实。候选复用原工作帧后数量为 1 -> 1，完整候选 8 pass/39 expect。正式测试只保留请求行为组合，不加入 Epoch 内部字段断言或临时调试输出。
- 同一上下文组合用例通过 D loader 运行固定基线 prompt 模块：0 pass/1 fail，首先无法捕获后台快照，确认验收场景可检出原始并行能力缺失。
- 充分 tail 预算的捕获用例在当前实现为 1 pass/1 fail；直接观测持久 tail 相对 marker 为 forward=true，随后模型历史缺少摘要。边界划分候选为 2 pass/28 expect，两轮 forward=false；配合工作帧交接的完整候选为 10 pass/67 expect。强化 fixture 运行固定基线为 0 pass/2 fail。
- 正式 `bun test test/session/compaction.test.ts -t "background compaction preserves" --timeout 20000`：先 1 pass/1 fail、19 expect，失败点为已提交摘要缺失；只修正 owner 的边界划分后，2 pass/28 expect。
- 正式 `bun test test/session/prompt.test.ts -t "background compaction preparation preserves" --timeout 20000`：先 0 pass/1 fail、2 expect，第二次实际主请求的日期事实断言失败；交接原工作帧后，通过下述九项完整生命周期验收。断言用布尔事实避免输出整份请求正文，无 Epoch 内部字段断言。
- B-04 隔离反馈实际 prepared 水位为 87507、usable=90000，确认用量 input=89000/output=2000/total=91000；同步完成后历史约 35K，旧样本仍触发额外后台生成。原始隐藏记录揭示第二条不必要摘要，默认可见历史会将取消的草稿隐藏。
- B-04 正式组合用例先完成真正的后台并行采用，再经同步替换和后续工具工作，断言预期两次摘要。`bun test test/session/prompt.test.ts -t "background compaction does not reuse a watermark" --timeout 30000` 在修复前为 0 pass/1 fail、4 expect，实际 3 次摘要记录而非 2 次。
- 在同一调度 owner 从既有投影历史识别最近成功摘要，只从它之后选择水位；原有后台采用的已消费样本继续保留。无新持久状态、接口、文件或 Provider 门禁。返工后正式十项用例 10 pass/70 expect，新增组合在固定 R1 基线首先检出缺少后台并行能力而 RED。

### Verification Commands and Results
已执行：

- `bun test test/session/compaction.test.ts test/session/message-v2.test.ts --timeout 30000`：147 pass、1 个既有 skip、0 fail、516 expect；随后新增用例已单独通过，仍待最终完整回归。
- `bun typecheck`：通过。运输用途接入时暴露 prepared.headers 的具体类型限制，使用 `Object.assign` 在原对象扩展头字段后再次通过，无 cast 或抑制。
- `bun run script/guard/check.ts . --files packages/opencode/src/session/compaction.ts,packages/opencode/src/session/prompt.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/test/session/prompt.test.ts`，repo root：0 错误/0 提示。初次误将路径空格分隔而超时，改为既有 CLI 要求的逗号分隔后完成；最终仍需覆盖全部实际文件。
- on-edit Guard 的复杂度和模块级可变集合反馈均已修正；未修改规则、阈值或 baseline。
- 旧同步压缩用例因新增 95% 后台路径命中而失败；固定基线对照确认其同步预期本来成立。fixture 现显式移除旧助手的可选 prepared 水位，以覆盖缺少该历史指标时的同步预检；全部 11 项断言原样保留，基线与工作树均通过。
- 完整回归初次在 300 秒外层期限超时，未作为通过。后改为 D 目录后台 runner 保留实际退出码：`background-compaction-r3-full-2.json` 记录 exitCode=0、665.77 秒，394 pass/16 既有 skip/0 fail。该次参数误含不存在的 `test/session/revert.test.ts`，Bun 实际报告 410 tests/5 files；不将其当作撤销文件的验证证据，正式命令已改为实际 `revert-compact.test.ts`。
- 实际 `bun test test/session/revert-compact.test.ts --timeout 30000` 已执行，但外层 120 秒期限到达时尚未报告完成，仍未验证；后续完整 runner 使用正确路径并保留实际退出码，不降低断言或跳过此文件。
- 隔离边界候选完整 compaction 文件为 79 pass/1 既有 skip/0 fail、368 expect、80 tests/73.34 秒；原 Guard shape 对两个候选逐函数无新增违规。以上均为 D 目录模块，不是当前仓库正式实现的最终结果。
- R5 正式 `bun test test/session/prompt.test.ts test/session/compaction.test.ts -t "background compaction" --timeout 30000`：9 pass/0 fail/65 expect，13.10 秒。
- R5 `bun typecheck`：exit 0，执行 `tsgo --noEmit`。
- R5 全十文件原 GUARD 前台调用在工具 120 秒期限到达时未完成。后用 `D:/Temp/opencode/background-compaction-guards.ts` 保留真实退出码：check 于 `2026-12-25T00:10:43.712Z` 完成，135.062 秒、exit 0、10 文件/0 错误/0 提示；gate stop 于 `00:13:00.189Z` 完成，136.476 秒、exit 0。参数、规则与阈值未变。原测试选择将 packages/opencode 全量测试交给 preflight；本任务另行执行批准的六文件相关回归。
- 正确六文件完整回归 `D:/Temp/opencode/background-compaction-regression.ts r5-full-1` 已完成，含真实 `revert-compact.test.ts`：`background-compaction-r5-full-1.json` 记录开始 `2026-12-25T00:06:32.770Z`、结束 `00:17:53.181Z`、exitCode=0。Bun 报告 419 pass/16 既有 skip/0 fail、435 tests across 6 files、680.29 秒。完整命令和工作目录在该 JSON 中；先前超时与错误路径均未用作替代证据。
- 实现审计第一轮 B-04 后，`bun test test/session/prompt.test.ts test/session/compaction.test.ts -t "background compaction" --timeout 30000` 为 10 pass/0 fail/70 expect，15.68 秒；`bun typecheck` 再次 exit 0。
- 返工后 `r5-full-2.json` 记录开始 `2026-12-25T01:05:33.493Z`、结束 `01:16:41.944Z`、exitCode=0。相同正确六文件命令为 420 pass/16 既有 skip/0 fail、436 tests across 6 files、668.33 秒。
- 返工后 `r5-guards-2-check.json` 为 exit 0、130.114 秒、10 文件/0 错误/0 提示；`r5-guards-2-gate.json` 为 exit 0、130.302 秒。全量测试仍由原 stop 策略交给 preflight，规则和阈值均未修改。
- 第一次正常 pre-commit 因无关 TUI 依赖清单未提交而 exit 1，报 `Dependency files have uncommitted changes`。用户随后明确授权临时 stash，提交后恢复；依赖检查保持原样。
- 第二次正常提交已通过原 pre-commit 的 frozen install，但原 commit-msg 检出 `added-line-length` 五项。只展开 `llm.ts`、`openai-ws.test.ts`、`compaction.test.ts`、`message-v2.test.ts`、`prompt.test.ts` 的新增密集行；未改任何规则、阈值或断言。
- `bun run D:/Temp/opencode/background-compaction-format.ts`：五文件格式前后完整 TypeScript 语法树及叶节点文本 5/5 一致，exit 0；快照为 `background-compaction-before-format.json`。据此保留此前完整六文件行为回归证据，并重跑以下当前工作树检查。
- 包目录 `bun test test/session/prompt.test.ts test/session/compaction.test.ts -t "background compaction" --timeout 30000`：10 pass/0 fail/70 expect，17.91 秒。
- 包目录 `bun test test/plugin/openai-ws.test.ts test/session/message-v2.test.ts --timeout 30000`：106 pass/0 fail/337 expect，5.98 秒。
- TUI 清单临时 stash 后，`bun typecheck` 首次 exit 2，报未跟踪 `src/cli/kettu/server.ts` 依赖该清单导出。按同一授权将其六个关联未跟踪代码文件一并 stash 后，原包目录 `bun typecheck` exit 0；未改类型配置或排除规则。
- 仅暂存本任务十个代码路径及本方案后，原 `stagedSize(..., {})` 返回 `hits: []`、`notes: []`。根目录 `bun script/guard/gate.ts commit --message .git/COMMIT_EDITMSG` 完成原暂存区规则检查，2 分 29 秒、exit 0；既有 GUARD/GATE 及 hooks 均保留。

### Original Feedback-Loop Result
R5 初次重跑并行与上下文原回路为 3 pass/6 expect。B-04 返工后，设置 `BACKGROUND_SYNC_SAMPLE=1`，同 preload 执行 `-t "background compaction keeps|isolated background preparation|isolated sync compaction consumes" --timeout 30000`，4 pass/0 fail/8 expect，9.15 秒。Epoch 保持 1 -> 1；独立同步场景只生成一条摘要。捕获期摘要丢失的原场景已直接落入正式服务用例并转 GREEN。

### Actual Secondary and Replacement Path Inventory
已对照第 11 节及全部实际生产 diff：

| 实际路径 | 分类 | 结果 |
| --- | --- | --- |
| 低水位正常请求、95% 提前生成、成功即提交、硬上限 join | 同一 primary contract 的支持分支 | 共用 processCompaction 与原工作帧，没有第二套生成/提交语义 |
| 缺少历史 prepared 水位及手动 compact | 既有支持分支 | 继续走原同步入口，同一生成器与原预检 |
| 非 compaction parent | 既有 pass-through | 保持原历史输入行为，不新增验证或兼容转换 |
| 后台失败后继续尚未超限的主工作 | 支持分支 | 硬上限 join 原任务并传播原结果/失败，不另起摘要替代 |
| 未提交草稿取消、暂停、正常退出 | 既有隐藏语义的作用域清理 | 先停止生成，再隐藏未提交记录；保留原 tokens/cost |
| WS 同 lane 的原 HTTP 回退 | 已有运输兼容 | 保持原范围，后台独立 lane 减少无谓碰撞 |

prepareCompaction 共享 helper 和只移除末尾标记的 withoutMarker 已删除；生产及正式测试中未保留 D 诊断输出。无新的替代成功路径。

### Remaining Unverified Items
R9 独立实现审计已批准，本次正常提交继续执行原hooks。正式TDD、独立快照完整六文件回归与类型、组合工作树回归、原GUARD/GATE及原索引规模检查均通过。全包仍按原Gate策略交preflight；TUI像素/连续滚动视觉QA与线上长期收益未验证。

旧提交 395a83877d0 已 soft reset 到 c34ee30881c，内容留在暂存区。原两条临时 stash 已恢复清理；继续只提交任务路径并保留原 hooks，不 amend、不 push，无关工作保持原样。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R5 | yes | B-04 | B-01/B-02/B-03 resolved | BLOCK | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 2 | R5 | yes | No blocking findings | B-01/B-02/B-03/B-04 resolved | APPROVE | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 3 | R5 | yes | No blocking findings | B-01/B-02/B-03/B-04 remain closed | APPROVE | ses_d562cbb8fffeHQOdHv1cACT6k3 |
| 1（新周期） | R9 | yes | No blocking findings | B-01至B-05/B-07、N-01 resolved；B-06依用户范围排除 | APPROVE | ses_d533930b0ffe1lKQ31eUfrsTMr |

### R9 实现审计原文
完整原文：D:/Temp/opencode/background-compaction-r9-implementation-audit.md；调用ses_d533930b0ffe1lKQ31eUfrsTMr。
No blocking findings.
- **B-01 至 B-05、B-07 均已按 R9 落地解决。** 已核对原始历史捕获、marker 前历史划分、memento 保留、水位结算，以及即时提交后的完成归属。B-07 的正式用例通过真实 start 装饰，在 marker 分配前保存新输入，并验证后续主模型确实收到该指令，见 `packages/opencode/test/session/prompt.test.ts:8282-8292`。
- **N-01 已解决。** 两处新增查询使用 `Effect.orDie` 保持 runLoop 的既有错误合同，见 `packages/opencode/src/session/prompt.ts:1994`、`:2000`；本轮独立执行快照包级 `bun typecheck`，通过。
- B-06 所涉 Goal 证据汇总扩展，继续保持第 1 节指定的范围边界。
真实多分钟负载的长期收益、上游跨账号路由对缓存的影响，继续按方案 §20 跟踪。
本轮覆盖完整原始需求、获批 R9、全部 11 个暂存路径、每个代码 diff hunk，以及直接受影响的生产者和消费者。
**APPROVE — R9 实现审计，新周期第 1 轮，全范围。**
放行范围仅为 HEAD `f5d9ca1df807d41a4ed46582a93a7da37956a98e` 到本轮已核对的当前索引中这 11 个路径的实际 diff，对应完整 artifact：
`tool_2ad324d900011Rud8ccDYedAsK`
两项独立验证完成后再次检查，HEAD 与全部 11 个索引 blob 均未变化。可原样记录本轮结论，进入 verified 状态，再按正常 hooks 完成提交。

### R5 实现审计第一轮原文

```text
## Blocking findings

### B-04 同步压缩完成后，旧水位会立即触发一次多余的后台压缩

- **Violated invariant:** 用户要求避免异步机制增加不必要负担；I5 要求保留既有压缩行为。压缩前的高水位不能继续作为压缩后历史的启动依据。
- **Evidence class:** reachable
- **Producer and execution path:**
  1. 上一条完成消息的水位低于 95%，因此本轮没有启动后台任务。
  2. 当前主请求的 prepared 输入处于 95% 至硬上限之间，允许发送；返回后，确认输入加输出达到既有压缩阈值，processor 返回 `compact`。
  3. 此时没有后台句柄，`finishCompaction` 执行同步 `compaction.run`。
  4. 同步压缩成功后，当前完成消息仍可作为 retained tail 保留，其 `inputEstimate` 仍是压缩前的高水位。
  5. 下一轮重新读取历史，`shouldStart` 再次选中该消息。同步完成路径没有更新 `backgroundSample`，于是刚压缩过的低水位历史又启动一条后台摘要请求。
- **Source evidence:**
  - 确认用量可在 provider 返回后触发压缩：`packages/opencode/src/session/processor.ts:959-963`；阈值包含输入与输出，见 `packages/opencode/src/session/overflow.ts:27-29`。
  - 无后台句柄时直接执行同步压缩：`packages/opencode/src/session/prompt.ts:1871-1872`。
  - 仅后台采用路径更新已消费的水位样本：`packages/opencode/src/session/prompt.ts:2198-2207`。
  - 启动判断仍读取 retained assistant 的旧 `inputEstimate`：`packages/opencode/src/session/prompt.ts:2243-2255`。
  - 同步完成分支随后直接继续循环，没有结算该旧样本：`packages/opencode/src/session/prompt.ts:2571-2596`。
- **Canonical-plan evidence:** §10.2、§13 的 R5/I5 覆盖，以及 §23 对“低水位正常请求、95% 提前生成、硬上限 join”的主路径声明。
- **Responsibility owner:** `SessionPrompt.runLoop` 的压缩完成与水位样本结算。
- **Concrete behavioral consequence:** 已完成一次同步压缩、实际上下文已经降低后，仍可能额外发送完整摘要请求，产生重复费用；任务继续运行时还可能采用第二次无必要的摘要替换。
- **Pre-R1 baseline behavior on the same path:** 同步压缩完成后直接续跑主请求，不存在依据旧水位再次启动后台摘要的路径。
- **Round basis (later rounds):** 不适用；实现审计首轮。
- **Minimal correction direction:** 在同一调度 owner 统一同步与后台压缩完成后的水位结算，使压缩前样本不能重新触发任务，并补充同步完成后续跑的行为回归。

## Non-blocking findings

- **B-01、B-02、B-03 均已按 R5 落地解决。** 已核对 marker 前历史划分、原始 memento 采集、完整配对投影和充分 tail 预算测试。
- 重复的 `prepareCompaction` helper 已删除；后台与同步硬上限分支交接同一工作帧回调，保留了实时 Epoch 的单一观察路径。
- 十个代码文件的当前 Git 内容哈希均与提供的实际 diff artifact 一致；任务相关 diff 均能映射到 R5。

## Follow-up

长期负载收益及上游缓存路由影响继续按方案跟踪。正常提交 hooks 尚属后续提交阶段，当前未提交。

## Rejected speculation

- 无需为 B-04 增加 Provider 门禁、动态水位系统或新的持久状态。
- 当前历史保留、取消和 Epoch 修复均有直接行为覆盖，不需要增加消费者补读或备用压缩算法。
- 六文件回归通过能够证明其覆盖场景；上述“同步完成后旧样本重新触发”的组合未被现有新增用例覆盖。

## Requirement and traceability coverage

| 范围 | 审计结果 |
|---|---|
| V1 生产调用链及全部实际 diff hunk | 已覆盖 |
| 提前生成、主工作并行、硬上限等待 | 已实现；B-04 暴露完成后的调度缺口 |
| 新输入、摘要、工具工作及跨压缩 memento | R5 修复与正式测试一致 |
| 取消、暂停、撤销、后台失败及计量 | 已核对 owner、作用域及生命周期测试 |
| 实时上下文更新 | 共用工作帧实现与批准方案一致 |
| 文件和行数预算 | 生产 **6 文件／267 行增删**；测试 **4 文件／364 行增删**；符合硬上限 |
| V2、Feature B、协议、依赖 | 任务 diff 保持批准范围，无新增生产或测试文件 |

已直接检查验证文件：

- 正确六文件回归：**419 pass、16 skip、0 fail**，退出码 0。
- 十文件 GUARD：**0 错误、0 提示**，退出码 0。
- GATE stop：退出码 0；日志明确将全包测试转交 preflight。
- `bun typecheck` 在 canonical 记录为 exit 0；本轮未独立重跑。

## Primary-path and fallback verdict

同步、手动与后台压缩共用同一生成／提交实现，未发现新增替代成功路径。

**当前调度主路径受 B-04 阻塞。** 修正应收敛压缩完成后的样本结算，继续保持一套权威调度语义。

## Code quality verdict

文件结构、类型用法、注释及已检查的机械门禁没有额外阻塞。B-04 是现有测试尚未覆盖的行为缺陷，仍阻止实现放行。

## Release verdict

**BLOCK — R5 实现审计首轮，适用于本次已核对的十文件实际 diff。**

完成 B-04 的实现修正和回归后，需要对完整 R5 实现再次独立审计。

本轮执行了只读 Git 校验并直接读取源码、全部 diff 和验证日志；未修改文件或重跑测试。
```

### R5 实现审计第二轮原文

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

**B-04 已解决。** 调度器从当前投影历史识别最近成功摘要，仅从该摘要之后选择水位样本；同步压缩前的 retained assistant 不再触发多余后台任务。见 `packages/opencode/src/session/prompt.ts:2243-2249`。

新增组合回归覆盖“后台采用 → 同步替换 → 后续工具工作”，同时检查原始摘要记录和实际摘要请求均为两次。见 `packages/opencode/test/session/prompt.test.ts:8403`。

B-01、B-02、B-03 的修复继续有效。本轮返工仅增加 3 行生产代码及对应测试，没有新增状态、接口、文件或 Provider 门禁。

## Follow-up

长期负载收益及上游缓存路由影响继续按方案跟踪。正常提交 hooks 和提交操作仍待后续执行。

## Rejected speculation

无需增加动态水位系统、持久化后台任务、消费者补读或备用压缩算法。当前修正直接使用已有成功边界和 chronology，保持原有职责划分。

## Requirement and traceability coverage

本轮按原始需求和固定基线复核完整 R5 实现，未将范围缩减为 B-04；十个代码文件的当前内容哈希与本轮 diff artifact 一致。

| 要求 | 审计结果 |
|---|---|
| 提前生成、主 Agent 持续工作 | 生产调度及并行运输测试覆盖 |
| 硬上限等待同一压缩 | 保留原预检，等待已有任务，不另起摘要 |
| 保留摘要、同期输入和工具工作 | marker 前生成／选 tail，marker 后原文续接 |
| 跨压缩原始指令保留 | raw memento 与重复后台压缩回归覆盖 |
| 终止、暂停、撤销、失败及计量 | 既有作用域、互斥及生命周期测试覆盖 |
| 实时上下文更新 | 共用原工作帧，避免冻结历史回退实时 Epoch |
| 避免重复压缩负担 | B-04 修复及回归覆盖 |
| 范围与预算 | 生产 **6 文件／270 行增删**；测试 **4 文件／404 行增删**；符合硬上限 |
| V2、Feature B、协议及依赖 | 保持批准范围，无新增生产或测试文件 |

验证结果：

- 正确六文件回归：**420 pass、16 既有 skip、0 fail**，退出码 0。
- 十文件 GUARD：**0 错误、0 提示**，退出码 0。
- GATE stop：退出码 0；全包测试按既有策略交给 preflight。
- 本轮获授权后独立执行 `packages/opencode` 下的 **`bun typecheck`，通过**。

## Primary-path and fallback verdict

通过。同步、手动与后台压缩共用同一生成／提交实现；工作帧准备和历史投影各有唯一 owner。后台失败不转成摘要成功，也不启动替代算法；现有 WS 运输回退保持原范围。

## Code quality verdict

通过。未发现超出 R5 的生产改动、新增依赖、类型抑制、重复生成实现或遗留 workaround。B-04 返工在现有调度 owner 内完成，相关测试观察实际请求和持久记录，未削弱既有断言或门禁。

## Release verdict

**APPROVE — R5 实现审计第 2 轮，全范围。**

放行范围为固定基线 `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0` 到本轮已核对的实际 diff，对应 artifact `tool_2aac6ef86001HUHIdpG1RzriWI`。

可原样记录本轮 verdict，进入 verified 状态，再按正常 hooks 完成提交。本轮审计不包含尚未执行的提交操作。
```

### R5 实现审计第三轮原文

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

B-01、B-02、B-03、B-04 均保持关闭。

已直接比较本轮五个变动文件与第二轮获批 Git blob：差异仅为新增代码的换行布局，表达式、参数、字面量、断言和执行顺序保持一致。其余五个代码文件内容哈希未变；十文件当前内容均与本轮完整 diff artifact 匹配。

本轮没有增加生产概念、状态、接口或替代路径。

## Follow-up

正常提交及无关工作树改动恢复仍属后续交接。长期负载收益、上游缓存路由影响继续按方案跟踪。

## Rejected speculation

无需因本轮纯布局调整增加新设计、Provider 门禁、备用压缩算法或额外历史校验。已核对的语义等价变更可复用此前行为验证结果。

## Requirement and traceability coverage

本轮仍覆盖原始需求、完整 R5 和全部实际代码改动，未将范围缩减为格式调整。

| 范围 | 结果 |
|---|---|
| 提前生成、主 Agent 持续工作 | 调度与并行路径保持获批实现 |
| 硬上限等待同一任务 | 原预检、已有任务 join 和失败结果传播保持 |
| 摘要、同期输入、工具工作及 memento | 边界划分和完整配对投影保持 |
| 终止、暂停、撤销、计量及状态 | 作用域、互斥和生命周期行为保持 |
| 实时上下文与水位有效性 | 原工作帧交接及 B-04 修复保持 |
| 文件及增删预算 | 生产 **6 文件／274 行增删**；测试 **4 文件／437 行增删**，均在硬上限内 |
| V2、Feature B、协议及依赖 | 任务代码范围保持批准约束 |

此前已核实的六文件回归为 **420 pass、16 既有 skip、0 fail**，包级 `bun typecheck` 独立执行通过；本轮语义等价比对支持继续使用这些结果。canonical §23 另记录了布局调整后的窄验收、运输／投影测试及暂存区 GATE 检查结果。

## Primary-path and fallback verdict

通过。同步、手动与后台压缩继续共用同一生成／提交实现；水位选择、工作帧准备及历史投影各有唯一 owner。既有运输回退保持原范围。

## Code quality verdict

通过。本轮仅展开任务新增的密集行以满足既有门禁，保留全部断言、规则和阈值；未发现无关重构、类型抑制或新增责任泄漏。

## Release verdict

**APPROVE — R5 实现审计第 3 轮，全范围。**

放行范围为固定基线 `490d0d5beafe5992b7a817c0a4a2ac8d8b12cae0` 到本轮已核对的十文件实际 diff，对应 artifact `tool_2abb421c4001z9nCKwLDgleNg6`。

可原样记录本轮 verdict，恢复 verified 状态，再按正常 hooks 完成提交与后续工作树恢复。本轮使用只读 Git 核验、源码及差异比对，未修改文件或重跑 Bun 检查。
```
