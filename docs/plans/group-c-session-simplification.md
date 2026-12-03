# Canonical Implementation Plan: Group C Session Simplification

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户对 C 组的实施与提交指令，以及此前的行为保持和复用约束
>
> Implementation allowed: no further material changes without revision or rework
>
> Fixed baseline: 2543d81617140c42c576c33724fb898b2d3193e3
>
> Last updated: 2026-12-03

This file is the sole implementation specification for this task. All revisions describe the complete change from the fixed pre-R1 baseline. Other groups' concurrent changes are outside this task.

## 1. Verbatim Requirement

用户当前原文：

> 下面将会由你来完成对应的C组的完整部分。避免引入新的防御性逻辑和业务层的依赖关系,保持修改的整体精准和克制。
>
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

此前用户原文中继续适用的约束：

> 这样的话，你的并行的多个会话将分别负责不同的Part。你们之间的冲突性将会大大降低，同时又能够去在不影响外部的体感的这种业务和实际行为逻辑的情况下，同时对内部的这种大规模的防御性等等逻辑去进行相应的调整以及优化。
>
> 那按理来讲，你的这些东西Prompt或者说模给返回给模型的东西应该不会被修改。所以就是在满足这个条件下去对业务逻辑进行相应的精简调整，以及必要的这种完整的一个修改。
>
> 按理来讲这个测试啊等等一些东西，按照我的理解，你应该是不需要去新增测试的，而且即使要去新增的话，我觉得你测试的也不应该说是为了这个防御性逻辑再去测一次，因为这这就会显得很奇怪，因为防御性逻辑本身是由契约层所约束的
>
> 最多就是把测试层中类似的这种防御性的这种问题，或者说这种重复计算啊、重复引用啊等等这种东西去给它做约束、做调整，让生产代码让生产和测试使用的逻辑整体归，呃，整体一致，且避免说使用两套不同逻辑，或者说引用不同的东西。
>
> 比如上游引入了某一些这个接口啊、分支啊、逻辑啊，那我们就去做复用，然后去做扩展。就比如说你说两套逻辑重叠了，OK，那我们就把我们所实现这套逻辑的各种接口啊、Schema等等内容，去扩展到对应的内容上，同时避免再度引入新的一些各种接口啊、函数啊、业务啊等内容。

用户指定的阶段合同在本任务中执行：先建立此唯一方案，独立方案审计 exact revision 获得 `No blocking findings` 与 `APPROVE` 后实施；再做完整独立实现审计，verified 后按路径提交。原始 GOAL 消息为审计 handoff 的完整原文来源。Primary 不加载独立审计 skill，不以聊天摘要替代批准方案。

C 组完整责任为：Permission Session Cache 的重复编码；Token 热确认探测与已计算密度复用；两代 Memento 截断策略复用；Task 两轮结果裁决复用；Reviewer 证据对象二次整理。要求分别映射为 REQ-CACHE、REQ-TOKEN、REQ-MEMENTO、REQ-TASK、REQ-EVIDENCE；总体行为保持为 REQ-PRESERVE，复用与范围为 REQ-SCOPE，审计提交为 REQ-DELIVERY。

2026-12-03 用户补充原文：

> guard-required 失败，受静态规则检查阻断
> 远端新增提交将 defensive-check 提升为硬阻断。
> C packages/core/src/util/token.ts 61 / 58
> C packages/opencode/src/session/message-v2.ts 114 / 113
> C packages/opencode/src/token/estimate.ts 4 / 2
> 这次命中的是 ?.、??、空值和类型判断的数量基线规则；具体哪些判断应删除、哪些是从其他文件集中迁入，需要逐处处理。
> 如果有你涉及到的问题的话，你需要将你的Commit撤回到暂存区，然后进行调整，调整之后重新进行Commit。

新增验收 REQ-GUARD：三个 C 组文件通过当前硬规则，不修改规则或基线，保持全部原行为。Rebase 后 C 提交为 `2b559c54a`；确认它为 HEAD 后按授权 `git reset --soft dd5550ea8` 撤回，保留其他组暂存和未提交内容。固定 R1 baseline 继续为上方 2543d8161，本文包含所有保留的 R1 实施。

2026-12-03 再次更新的用户原文：

> 可以进行一次Rebase Rebase之后你再去检查一下，因为当前的规则又改了。如果你又违背了规则，你应该继续进行上面的任务。

远端 d622a4850 改为 occurrence identity 和函数复杂度棘轮，删除 defensive-check 数量代理。Rebase range-diff 四提交相同；最新 C 为 66513db57，原未提交 diff/hash 全部相同。新规则完整范围检查产生三项错误，其中 C 为 readTools callback 的 cc-excess 11>10；另两项在 A 组文件。本任务只修 C。为执行原撤回重提要求，保留并重放 A (`0d05af565`→`53961ef13`，range-diff相同)，将 C 以 cherry-pick --no-commit 恢复到暂存区；无关工作树指纹仍相同。REQ-GUARD 现在以 d622a4850 的真实语义/身份规则通过为验收；其余原六项与 R2 修改全部保留。

## 2. Explicit Non-Goals

- 不修改 Prompt、工具描述、模型可见正文、历史选集、Agent Loop、nudge、压缩触发或模型调用次数。
- 不修改 Schema、HTTP/SDK 契约、数据库、迁移、生成代码、配置、依赖包、Guard、Gate 或 Actions。
- 不取消普通决定的 `input`，ReviewerEvidence 返回形状逐字段保持。
- 不删除必要的单点准入、累计学习门槛、冷 finish 恢复、错误判定或缓存准入。
- 不修改 A/B/D 组文件；已有用户配置和工具禁用文件保持原样。
- 不新增测试框架或防御性测试。采用已有行为测试、隔离内存对照和临时性能探针。

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| `AGENTS.md` | 依赖方向、局部函数、Effect 风格、包内测试与 `bun typecheck`；每个 provider turn 的单一 stream 调用 |
| `packages/opencode/AGENTS.md` | 沿现有 Effect/InstanceState 生命周期，不增加第二套运行时 |
| `packages/opencode/test/AGENTS.md` | 现有 Effect fixture、隔离临时目录和真实生命周期测试 |
| `CONTEXT.md:1-147,229-353` | Session History、Compaction、Provider Turn、Tool 与 InstanceState 的归属 |
| `docs/adr/README.md` | 现有唯一 ADR 为 triage 标签，与本修改无关；无需新 ADR |
| `.opencode/policy/first-principles-engineering.md` | 全范围、首个重复成本产生点修复、无新 fallback、独立批准 |
| `.opencode/templates/canonical-plan.md` | 本文结构与证据记录 |
| `package.json:7` | 固定 Bun 1.4.4；本机 PATH 的 1.4.5 不作为回归基准 |

Effect API 以仓库现有用法和已提供的 `/home/bsunas/.local/share/opencode/repos/github.com/Effect-TS/effect-smol/packages/effect/src/Effect.ts` 为准。复用已有参考目录，不为本任务克隆依赖。

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/opencode/src/permission/cache/session-cache.ts:9-95` | 准入、内存缓存、每 pattern 重复排序和五字段重复编码 | reachable |
| `packages/opencode/src/permission/index.ts:174-244,318-321` | cache 真实调用及允许结果写入 | reachable |
| `packages/opencode/src/token/estimate.ts:22-104` | V1 样本适配、历史选择、旧 finish 回退 | reachable |
| `packages/core/src/util/token.ts:22-138,201-287` | 归一、拟合、估算和单次 JSON visitor | reachable |
| `packages/opencode/src/session/processor.ts:1237-1265` | 同一 prepared 请求再次拟合和既有历史回退 | reachable |
| `packages/opencode/src/session/message-v2.ts:330-554,1388-1445,1669` | 热确认查询、证据 producer/worker、memento formatter 复用 | reachable |
| `packages/opencode/src/permission/reviewer/transcript.ts:110-185` | 证据消费、QA、决定与重复锚点 | reachable |
| `packages/core/src/session/compaction-memento.ts` | 已有可复用收集算法与格式器 | reachable |
| `packages/core/src/session/compaction.ts:253-259` | Core 唯一生产 collect 调用点 | reachable |
| `packages/opencode/src/session/compaction.ts:1-177,489-490` | V1 过滤、预算、重复截断算法 | reachable |
| `packages/opencode/src/tool/task.ts:1-140,298-382` | 两次 prompt 及重复结果裁决 | reachable |
| `packages/core/src/tool/task.ts:146-180` | 两轮共享错误检查的现有模式，仅作参考 | reachable |
| `packages/core/test/util-token.test.ts` | 数值、分类、500/501 阈值、模型族、单次 JSON 观察 | observed |
| `packages/core/test/session-compaction.test.ts:155-173` | 完整信封预算、原话和截断标记 | observed |
| `packages/opencode/test/session/messages-pagination.test.ts:164-254` | 热确认、20 点、冷恢复预算 | observed |
| `packages/opencode/test/session/processor-effect.test.ts:786-829` | 同族密度进入真实 prepared 路径 | observed |
| `packages/opencode/test/session/compaction.test.ts:1732-1950` | V1 持久 memento、连续压缩、文本筛选 | observed |
| `packages/opencode/test/tool/task.test.ts:327-386,1654-1880` | 首轮与 nudge 错误、空结果、取消、回执 | observed |
| `packages/opencode/test/permission/next.test.ts:1151-1340,2142-2160` | 命中关系、上下文隔离和结构化载荷绕过 | observed |
| `packages/opencode/test/permission/reviewer-service.test.ts:1960-2097` | 返回形状、冷热一致、原始 input、60 条配额 | observed |
| `packages/opencode/test/permission/reviewer-prompt.test.ts` | 最终授权证据文本和重复锚点 | observed |
| `packages/opencode/test/preload.ts`, 两包 `bunfig.toml` | 隔离 DB/配置及正常 fixture 写入 | contracted |
| 内存实验及下述 baseline 测试输出 | 方案可行性与原始重复成本 | observed |

## 5. Current Behavior

```text
Permission.ask -> cache has/put -> metadata 准入 -> 每 pattern 整理相同 metadata -> 内存键
DB 热确认候选 -> inputHistory([one]) -> 完整选样/拟合 -> 只读取 length
prepared -> inputHistory -> learnInputRatios -> estimateRequest -> 再次 learnInputRatios
Core/V1 raw user 选集 -> 各自预算+二分 -> 共用 format -> 持久 memento -> 模型历史
Task prompt -> assistant/tool/text 裁决 -> 空白 nudge -> 再复制一份裁决 -> 原回执
Reviewer restored rows -> readTools 对象 -> 二次 map 同形对象 -> sort -> worker -> transcript
```

Task 中每次结果都必须检查，重复的是实现。Memento 的来源、过滤和预算在各代保持；共享的是单条接受、二分截断和停止政策。Reviewer 查询和冷存储恢复不变。

## 6. Supported Input Domain and Reachability

| Condition | Producer/guarantee | Path/owner | Class |
| --- | --- | --- | --- |
| metadata 字符串或 undefined、任意额外 own 字段 | Permission 请求 record；结构化值已在 has/put 排除 | SessionCache | reachable |
| external_directory + action_kind=tool | 工具请求；现有 bypass | SessionCache 保留 | contracted |
| 20 个以内有效确认点与不足拟合门槛的点 | DB 查询及 Token 单点归一 | TokenEstimate/Token | observed |
| 本模型不足、同族或 stream history 有效 | inputHistory 和 processor | 保留既有选样及默认分支 | observed |
| user/hidden/synthetic/ignored/compaction 消息 | 两代持久历史 | V1 适配、Core rawUsers | observed |
| 空文本、长文本、零预算 | memento 正常输入 | SessionMemento | observed |
| assistant/tool error、空白结果、abort | TaskPromptOps 和真实 runner | TaskTool | observed |
| QA、决定、空 error、冷热记录 | decoded persisted ToolPart | readTools/fromEvidence | reachable |

不把手造 prototype、会变动的 getter metadata 或被迭代期间外部修改的私有 DTO 扩展成新产品输入域。已有公开输入解码和持久值形状保持。

## 7. Required Invariants

| ID | Invariant | Evidence/test |
| --- | --- | --- |
| INV-01 | 模型输入、回执、状态转移、模型调用与可见结果保持 | 既有 Task/compaction/processor/reviewer tests |
| INV-02 | cache 同请求命中、不同 metadata 隔离、所有 pattern 允许才命中；准入与空 pattern 行为保持 | next.test.ts + key equality experiment |
| INV-03 | 热确认筛选与冷恢复输出、20 点及恢复预算相同 | messages-pagination.test.ts |
| INV-04 | 同一已计算密度可直接用于估算；数值、默认密度、回退顺序和 JSON visitor 保持 | util-token/processor-effect + traversal probe |
| INV-05 | Memento 完整信封、顺序、文本、预算与截断位置相同，达到预算即停读旧消息 | compaction tests + differential/lazy experiment |
| INV-06 | Task 两轮遵守相同 error 优先级和最后 text 规则，nudge/abort 不变 | task.test.ts |
| INV-07 | ReviewerEvidence 字段存在性和值、排序及最终文本相同，包括普通决定 input | reviewer-service/prompt + field experiment |
| INV-08 | 无新 fallback、运行时依赖、schema、cache 或长期状态；不改其他 Fork 文件 | 实际 diff、typecheck、独立审计 |
| INV-09 | 当前 C 组硬规则通过；密文分类 0 与缺失仍可区分，媒体扣减数值和 Reviewer 文本不变 | guard check、token tests、504 输入差分、reviewer tests |
| INV-10 | readTools 在同一 callback 内只判定一次 review 对象资格；返回字段、未知 metadata 接受域和权限决定不变，函数身份复杂度不增加 | 原始guard红灯、1248行差分、reviewer existing tests |

## 8. First Divergence and Root Cause

| Requirement | Origin | Propagation/manifestation | Repair |
| --- | --- | --- | --- |
| CACHE | canonicalKey 以单 pattern 为整理单元；后增全 metadata 未撤旧五项 | pattern 循环重复排序和重复序列化字段 | 整理一次后给 pattern 构键 |
| TOKEN hot | DB eligibility 调整个历史选择器 | 单元素拟合与同族选择结果被丢弃 | 复用热确认取样 |
| TOKEN ratio | prepared 已求 ratio，却只保留真假 | estimateRequest 再遍历相同样本 | 传已有 ratio 给原估算器 |
| MEMENTO | V1 复制 Core 的接受预算与截断 | 两份政策独立维护 | 原 collect 接收 newest-first iterable |
| TASK | nudge 复制首轮裁决 | 两份错误/text 政策 | 同一局部裁决 effect |
| EVIDENCE | readTools 后再逐字段构造同形值 | 多余存在性检查和分配 | 首次构造完成空 error 省略 |
| GUARD | 同一 media 对象的三个必填数值逐项判空；两代重复判断密文分类；已解码 text 再判空 | 文件计数 61/58、4/2、114/113 | 按同一对象存在性扣减，共享分类，删除 string 判空 |
| GUARD callback | 读取同一个 review 的 status/result 各重复 null/object 条件；字段省略集中后 callback 多一个必要 error truthiness | 新函数级 cc-excess 11>10 | 共享一次对象收窄，保持 callback 和所有字段判定 |

本任务为行为保持型收敛。结构重复项用现有行为回归与实际 diff 验证，不制造行为故障来满足 red。可测重复计算采用临时内存 red-capable 探针，不新增耦合实现的长期测试。

已运行的密度探针：在 `packages/core` 用 `bun -e`，为 iterable 计数，先 `Token.learnInputRatios(history)`，随后 `Token.estimateRequest(body, history, [], ratio)`，要求总遍历一次。基线输出 `{"density":2.5,"historyTraversals":2,"target":1}` 并以 assertion exit 1。此探针直接观察样本遍历成本，不声称已有旧签名支持第四参数；它定义本次内部复用入口的目标。改后同一调用应 exit 0。

## 9. Responsibility and Seam

| Concern | Owner | Reason |
| --- | --- | --- |
| 缓存请求 identity | session-cache.ts 私有 canonicalKey | 唯一持有内存键，调用方不知 key |
| V1 热样本 | token/estimate.ts | 已有 V1 history 格式适配 |
| 密度计算与估算 | core/util/token.ts | 已有算法；processor 只传本次已算结果 |
| memento 预算与截断 | core/session/compaction-memento.ts | 已有格式器和同算法 |
| V1 消息过滤 | opencode/session/compaction.ts | 已有 hidden/synthetic/ignored 语义 |
| Task 结果失败通道 | task.ts 内部 | 使用原 Effect.fail，保持取消链 |
| Reviewer row projection | message-v2.ts readTools | 已恢复并解码的原始行的首次投影 |

## 10. Single Approved Primary-Path Design

### Cache

保持两处准入和 session Map。`canonicalKey(request)` 在一个调用中取得排序后的 `Object.entries(request.metadata)`，返回只接受 pattern 的私有构键函数。has 在确认 session 存在之后建立它，put 在原位置建立它。保留 permission、规范化 pattern 与全部 entry；删除五个重复字段和 `contextValue`。undefined entry 仍编码为数组 null，缺失字段与显式 undefined 的现有关系不变。无额外规范化状态或跨调用缓存。

### Token

在现有 V1 estimate 模块提取 `confirmedInputSample(info: HistoryMessage["info"])`：原 confirmed/tokens 检查、原 sample 构造及 `Token.inputRatioSample` 准入。`modelHistory` 在原 role/hidden/model 筛选之后复用它；DB 热候选处直接调用它，保留原 cold finish 分支。

`Token.estimateRequest` 增加可选第四个内部参数 `ratio`，默认表达式就是现有 `learnInputRatios(history) ?? 默认密度`。不更换已有三参数行为，不新增配置。processor 先保存 `learnInputRatios(samples)` 的返回值；原条件分支继续选 samples 或 stream history，把该返回值作为第四参数。有效本模型链从三次拟合减为两次；无有效 ratio 时原默认表达式处理实际选定 history，不改变回退或 cold-start。

同族历史的密文分类资格在现有 Core Token 模块合并为 `hasEncryptedInput(sample: InputSample)`，原 `sample.inputBreakdown?.encrypted !== undefined` 精确保留，Core/V1 两处 `.some` 共享它。不把 0 当缺失，不新增依赖或格式。

`inputRatioSample` 已有 `media` 对象；media 存在时 `tokens/rawChars/textChars` 均由 InputSample 与实际 Schema 保证为 number。输入用量使用 `media ? item.input - media.tokens : item.input`，字符使用 `Math.max(0, media ? item.bodyChars - media.rawChars + media.textChars : item.bodyChars)`。保留原计算顺序、缺失 media 的字符和 legacy attachment 拒绝，删除三个字段各自的 optional access/default。真实支持域包括零媒体值，不制造默认对象。

### Memento

现有 `SessionMemento.collect` 接受 newest-first `Iterable<{ id,text }>`，算法正文除去 `.toReversed()` 保持。唯一 Core 生产调用改传 `rawUsers.toReversed()`；原测试的双条数组调用同样反转。V1 过滤函数用 generator 从原数组末尾向前、执行同样的 user/hidden/compaction/part 过滤及 trim/join，yield `{id,text}` 给 collect。零预算由 collect 在迭代前返回，超预算时惰性停止。删除 V1 二分 helper、重复预算接受逻辑和专用截断常量。不新增公用 schema 或跨代消息模型。

### Task

当前 run 内部定义一个复用两次的局部结果读取 effect，按原顺序处理 assistant error、最后失败 tool、最后 text。它真正使用 typed Effect failure，因此不使用同步 throw 转为 defect。首轮和 nudge 只调用此函数；两个 prompt 的参数、时点、消息 ID、文案、abort 条件与之后的截断保持。无跨代 Task 结果 abstraction。

### Reviewer

`readTools` 首次构造时仅在 error 非空时写入该字段，与现有第二次 map 的省略规则相同。其他已归一化字段不变；保持原 input 和 answers JSON。删除合并 qa/decisions 后的 map，直接按原 time 稳定排序；worker 与 transcript 均不改。

`readTexts` 从已解码 TextPart 返回 string；两个消费点 `row.text?.trim()` 改为 `row.text.trim()`，空字符串的过滤不变。其余字段的边界检查保持。

`readTools` callback 内声明 `let status: string | undefined` 和 `let result: unknown`，在唯一的 `if (review && typeof review === "object")` 内执行原 status 字段存在/字符串判断和 result 字段存在判断。rationale 与回执构造原样保留。该收窄同时服务两字段，消除原两次对象资格检查；不提取新函数、不搬移复杂度、不引入 Schema/fallback。变量只在此同步块内赋值和消费，保留未知 metadata 的原接受域。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Disposition |
| --- | --- | --- |
| structured metadata / tool external directory bypass | existing primary-contract branch | preserve |
| missing cache session | primary-contract branch | preserve |
| invalid hot -> cold finish; inadequate model -> sibling/stream history/default | existing compatibility and domain branch | preserve exact selection |
| memento zero/oversize/filtered messages | primary-contract branch | preserve |
| Task empty -> one nudge -> static text; abort skips nudge | existing product behavior | preserve |
| Reviewer cold restoration and omission | existing compatibility | preserve |
| 新增 alternate success / diagnostic / retry | forbidden fallback | none proposed |

新增次级成功路径和诊断决策占比均为 0%。可选已计算 ratio 是同算法结果的传递，未引入第二估算算法。

## 12. Workaround Deletion and Replacement

| Duplicate | Removal |
| --- | --- |
| cache 五字段再编码、每 pattern 排序、contextValue | canonicalKey 一次整理 |
| DB 单点调用 inputHistory | confirmedInputSample |
| estimateRequest 重学 prepared 已有 ratio | 默认参数支持已有值 |
| V1 二分与接受预算 | collect 内唯一算法 |
| nudge 重复裁决 | 局部 effect |
| Reviewer 二次 field map | 首次投影 |
| 三个 media 字段的重复可选访问/默认值；两代密文分类判断；已解码 string 可选访问 | Token 对象级计算与共享分类；Reviewer 直接 trim |
| status/result 两次相同 review 对象资格检查 | 同 callback 共享一次对象收窄 |

## 13. Forward Traceability

| Requirement/invariant | Path and files | Verification |
| --- | --- | --- |
| CACHE / INV-02 | permission -> session-cache | next.test.ts + 864-pair equivalence |
| TOKEN / INV-03 | message-v2 -> estimate.confirmedInputSample | messages-pagination + 126 input comparisons |
| TOKEN / INV-04 | processor -> Token.estimateRequest | util-token + processor-effect + traversal red/green |
| MEMENTO / INV-05 | V1 generator/Core reversed users -> collect -> format | both compaction suites + 2100 budget comparison |
| TASK / INV-06 | both ops.prompt results -> local effect | complete task suite incl nudge/abort/error |
| EVIDENCE / INV-07 | readTools -> tools -> worker -> transcript | reviewer-service/prompt + 144 shape comparison |
| PRESERVE / INV-01 | all above output/decision paths | unchanged behavior assertions and differential probes |
| SCOPE / INV-08 | complete changed-file diff | package typechecks + independent implementation audit |
| DELIVERY | plan/approval/implementation/commit | recorded verdicts, tests, commit ID and status |
| GUARD / INV-09 | Core Token、V1 estimate、Reviewer text | 原规则 check、数值差分和既有行为测试 |
| GUARD / INV-10 | reviewerEvidence/readTools callback | 最新身份规则与1248行差分、Reviewer全集 |

## 14. Reverse Traceability

| Concept | Requirement | Why existing code needs adjustment |
| --- | --- | --- |
| private key closure | CACHE | 当前函数粒度使每 pattern 重做 request 整理；复用原名原 owner |
| confirmedInputSample | TOKEN | 相同 V1 热样本代码需要被 modelHistory 与 DB 同时使用；内部模块导出，不引入依赖 |
| estimateRequest optional ratio | TOKEN | 唯一现有估算入口内部重学；复用已有结果类型推断 |
| collect iterable order | MEMENTO | V1 过滤必须惰性且倒序；旧数组入口会迫使预先构造所有条目 |
| local Task result effect | TASK | 同一失败优先级出现两份，保留原 error channel |
| readTools nonempty error conditional | EVIDENCE | 删 map 后仍需保留原返回字段存在性 |
| hasEncryptedInput | TOKEN/GUARD | 两代当前相同 predicate 各自重写，移动到现有 Core Token 后两处复用 |
| media 对象级扣减与 direct string trim | GUARD | 必填数值和已解码字符串由当前 producer 保证，删字段级重复判断 |
| 同步局部 status/result 变量 | GUARD | 两个字段可复用一次已有对象收窄，保留各自字段接受规则，不增加helper/默认对象 |

没有新 module、runtime dependency、state/cache、configuration、migration、retry、guard 或协议。

## 15. File-Level Change Plan

| File | Change | Estimate |
| --- | --- | --- |
| `packages/opencode/src/permission/cache/session-cache.ts` | request-scoped key preparation | +8/-21 |
| `packages/opencode/src/token/estimate.ts` | shared hot confirmation extraction; reuse encrypted classification | +16/-10 |
| `packages/core/src/util/token.ts` | existing ratio parameter/default; shared classification and media deduction | +12/-6 |
| `packages/opencode/src/session/processor.ts` | retain and pass ratio | +4/-2 |
| `packages/opencode/src/session/message-v2.ts` | direct hot sample; one evidence projection; decoded string trim; shared review narrowing | +13/-21 |
| `packages/core/src/session/compaction-memento.ts` | newest-first iterable | +2/-2 |
| `packages/core/src/session/compaction.ts` | adapt one collect call | +1/-1 |
| `packages/opencode/src/session/compaction.ts` | lazy V1 selection, delete duplicate truncation | +22/-60 |
| `packages/opencode/src/tool/task.ts` | one local result effect | +18/-28 |
| `packages/core/test/session-compaction.test.ts` | adapt existing internal collect call order | +1/-1 |
| this plan | full canonical evidence | documentation only |

生产文件由原分组的八个增加到九个，新增的是原有 Core compaction 唯一 collect caller；属于 C 组直接消费者，避免留下第二条数组兼容路径。D 组已修改 `packages/opencode/test/session/processor-effect.test.ts` 和 `test/token/accounting.test.ts` 的 TUI parts 参数，本任务只运行，不修改、不提交这些文件。

## 16. TDD Behavior Slices

| Order | Baseline feedback | Minimal change | Regression |
| --- | --- | --- | --- |
| 1 Cache | 已有行为通过；旧 keys 重复五项和排序可观察 | 仅 key 私有整理 | next + equality |
| 2 Token | ratio traversal probe red (2 vs 1); hot eligibility 对照通过 | extraction + ratio reuse | util-token/pagination/processor |
| 3 Memento | 两套实现对照 2100 预算一致，candidate 惰性只消费 1 项 | 复用 collect | V1/native compaction |
| 4 Task | 原测试首轮/nudge/abort 覆盖通过 | 同一 result effect | task suite |
| 5 Reviewer | 144 个已准入 row 组合字段相同 | remove second map | reviewer evidence/prompt |

这些是行为保持型重构切片；不增加基线已经通过的所谓“新回归断言”。红绿针对真实重复计算的临时探针，长期测试仍用现有独立结果断言。改造后的 internal collect 顺序只更新现有 test 调用，不修改预期文本或预算。

## 17. Comments

仅为 collect 的 newest-first iterable 顺序写简短中文说明（调用约定不从类型可见）。其余优先沿名称表达。删除被替代代码的历史注释；不顺带清理未改代码的注释，不写任务编号或为重复逻辑辩护。

## 18. Verification

所有后续命令使用 `PATH="/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline:$PATH" BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`，其 bun 为仓库指定 1.4.4。命令中的 `bun` 均指此二进制。

| Command | cwd | Purpose |
| --- | --- | --- |
| `bun test --timeout 30000 --only-failures test/util-token.test.ts test/session-compaction.test.ts` | packages/core | token/memento |
| `bun test --timeout 30000 --only-failures test/permission/next.test.ts test/tool/task.test.ts` | packages/opencode | cache/task |
| `bun test --timeout 30000 --only-failures test/session/messages-pagination.test.ts test/session/processor-effect.test.ts` | packages/opencode | actual history/prepared |
| `bun test --timeout 30000 --only-failures test/permission/reviewer-service.test.ts test/permission/reviewer-prompt.test.ts test/session/compaction.test.ts` | packages/opencode | evidence/memento integration |
| `bun test --timeout 30000 --only-failures test/session-runner.test.ts` | packages/core | native compaction consumer regression |
| `bun typecheck` | packages/core, packages/opencode | relevant package types including consumers |
| in-memory ratio probe above | packages/core | original work-count red/green |
| in-memory baseline/candidate differentials | packages/core | eligibility, keys, memento, row fields |
| `git diff --check` and task path diff | root | whitespace/scope before audit/commit |
| `bun script/guard/check.ts . --files packages/core/src/util/token.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/src/token/estimate.ts` | root | 原始三个硬错误红绿；不改基线 |
| `bun /tmp/opencode/group-c-guard-probe.ts` | packages/core | 已撤回提交与内存候选504输入数值等价；defensive-check计数仅为旧规则历史记录，最新验收使用真实check与review-probe |
| `bun test --timeout 30000 --only-failures test/token/estimate.test.ts` | packages/opencode | V1 同族含 encrypted=0、媒体、冷热样本 |
| `bun script/guard/check.ts . --changed-since d622a4850 --files <全部C十个tracked路径逗号列表>` | root | 最新规则相对远端检查完整 C，不能只比较已包含C的HEAD |
| `bun /tmp/opencode/group-c-review-probe.ts` | packages/core | 真实measure原callback超额10、R2超额11、候选9；1248行等价 |

### Plan-stage observed results

- 本机 Bun 1.4.5 的 cache/task 组合：123 pass / 31 fail，Task 报 `VIEWs and/or subqueries nested too deep`；独立单个 nudge 同样失败。cache 单独 116 pass。该问题发生于未改基线。
- 已安装 Bun 1.4.4 复测 task/messages-pagination/processor-effect：141 pass / 0 fail（67.07s）。
- Bun 1.4.4 reviewer-service/reviewer-prompt/compaction：135 pass / 1 skip / 0 fail（19.59s）。日志中的模拟 APICallError 是既有错误路径测试，未发生失败。
- Core util-token/session-compaction：15 pass / 0 fail（0.642s）。
- Cache 原键和 candidate 对 864 组支持域请求比较，等价关系一致。
- 从固定基线 `git show` 载入真实函数，在内存 transpile 后对旧 V1 与 candidate collect 比较 2100 个预算，输出深相等；candidate 惰性输入在首条超预算后消费 1 项停止。
- 对真实基线 inputHistory 与直接热确认取样比较 126 组 confirmed、bodyChars、input、media/encrypted 条件，资格一致。
- 对已准入 readTools 形状的 144 个 optional-field 组合，二次 map 与首次省略空 error 的结果深相等。
- 一次 cache 临时命令因 shell 引号错误失败，修正仅临时命令后上述 864 对照通过。
- 当前规则原命令已复现三个 C 文件 error，exit 1；类型感知输出另确认两处 Reviewer row.text 为 string。
- `/tmp/opencode/group-c-guard-probe.ts` 使用真实 shape.measure 与 2b559c54a 的源码内存候选：Core 61→55（允许58），V1 4→2（允许2），message-v2 114→112（允许113）。504 个包含零值、缺失分类、legacy/media、有效/无效输入的归一、拟合、估算和密文分类结果与 baseline 一致。尚未改生产源码。
- 新规则执行 `bun script/guard/check.ts . --commit HEAD --changed-since d622a4850 --json /tmp/opencode/rebased-guard-report.json` 重现32文件3错误，其中C唯一错误为message-v2:380的cc-excess 11>10。新规则已删除defensive-check，历史数量结果仅为已执行记录。
- `/tmp/opencode/group-c-review-probe.ts` 从 d622a4850/66513db57 读取真实函数并使用当前 measure：同一 callback 身份超额10/11/候选9；1248个 review状态、error、answers组合对原2543d8161输出深等价。仅临时内存候选，生产未改。

## 19. Diff Budget

| Metric | Estimate | Reason |
| --- | --- | --- |
| production files added/deleted | 0/0 | existing owners only |
| production files modified | 9 | six changes incl direct collect caller |
| production lines | roughly +80/-145 | estimates, not hard targets |
| test files/lines | 1, about +1/-1 | internal order adapter only |
| generated/config/migration | 0 | no external contract change |
| documentation | one canonical plan | required workflow |

## 20. Real Risks and Open Decisions

模型输出与截断精确保持是验收条件，Memento 会通过差分和现有真实压缩测试验证。缓存键只在本进程内使用，重启后自然新建，不增加持久兼容。并发其他 Fork 的测试调用适配不归本任务。

### Open Decisions Requiring the User

None. Scope, preservation and commit are explicitly authorized.

### Follow-up

| Concern | Evidence | Baseline | Round |
| --- | --- | --- | --- |
| Bun 1.4.5 SQLite 深 CTE prepare 失败 | Task baseline and isolated run | baseline already fails; pinned 1.4.4 passes | pre-audit |

### Rejected Speculation

不为本次内部 DTO 引入 getter/prototype 规整，不为样本构造另一份持久校准状态，不把未知未来消费者用作 compatibility wrapper 的理由。

## 21. Audit Contract

独立 auditor 自行加载 audit skill/policy，按原始用户指令、固定 baseline、完整当前 revision 审计所有六项与直接调用路径。Primary 仅交付原始需求、此路径、root、mode；implementation 增加实际 changed files/diff。判定原样记录。任何实质性修订递增 revision 并清空批准；所有轮次 full scope，最多六轮方案、三轮实现。新增边界须有实际生产路径与相对基线后果。

## 22. Revision Delta and Plan Audit Record

R1: initial full plan; no production changes implemented.

| Revision | Sections changed | Prior finding / update | Concepts and files |
| --- | --- | --- | --- |
| R2 | 1,7,8,10,12-15,18,22,23 | 用户新增硬规则要求；原 R1 行为与六项全部保留 | 原三个 C 文件消除冗余、合并既有分类；无新增生产/测试文件；规则和baseline只读 |
| R3 | 1,7,8,10,12-15,18,22,23 | 用户再次Rebase后按最新规则检查；R1/R2全部保留 | 仅message-v2 callback同一对象条件合并，增加2局部变量，无新文件/helper/dependency |

| Round | Revision | Full scope | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings; N-01 Non-blocking | APPROVE | ses_dca354dbcffenEx0mu0EKI3qJe |
| 2 | R2 | yes | No blocking findings | APPROVE | ses_dc5d0604affesVhqweRVo0H3DH |
| 3 | R3 | yes | No blocking findings; N-02 Non-blocking record correction | APPROVE | ses_dc5b1f8e6ffeORHTS6FoCxyX54 |

### Plan Audit 3 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-02 旧 Guard 探针的用途说明需要同步

方案 `docs/plans/group-c-session-simplification.md:329` 仍把旧探针描述为检查“真实规则计数”，但 `/tmp/opencode/group-c-guard-probe.ts:21` 读取的 `counts["defensive-check"]` 已从当前 `Shape` 删除，见 `script/guard/shape.ts:9-15`。

该探针的 **504 组行为差分仍有用途**；计数输出应明确归入历史记录。当前规则验收已有独立命令和 R3 探针，见方案 `:331-332`，因此这是非阻断记录修正。

## Follow-up

无新增项。

方案保留的 Bun 1.4.5 SQLite 问题继续作为既有环境问题记录；本轮未复现该问题。

## Rejected speculation

- **要求给未知 `autoReview` 新增 Schema 或默认对象**：现有持久契约允许任意 metadata，R3 保留原字段接受条件，合并对象检查即可。见 `packages/schema/src/v1/session.ts:305-340`、`packages/opencode/src/session/message-v2.ts:379-391`。
- **media 对象存在但必填数值缺失**：实际 Schema 要求完整媒体字段，见 `packages/schema/src/session-message.ts:194-203`。
- **Reviewer 文本可能为空值**：恢复后的 Part 先经过校验，TextPart 消费路径提供 string；直接 `trim()` 保留空字符串过滤。见 `packages/opencode/src/session/message-v2.ts:214-222`、`:372-375`。
- **未知旧顺序 collector 消费者、动态 metadata getter**：已检查直接调用链，不据此增加兼容入口或防御分支。

## Requirement and traceability coverage

已核对固定基线 `2543d81617140c42c576c33724fb898b2d3193e3` 到目标的完整方案，覆盖九个生产文件、一个测试调用适配及直接生产者、消费者。

已核对 R2→R3 Revision Delta。当前十个实现路径与 `66513db57` 相同；R3 新设计仅合并 `readTools` callback 的对象资格检查，保留全部 R1/R2 工作。

| 范围 | 独立核对结果 |
|---|---|
| Cache / INV-02 | 准入、Session 隔离、pattern 规范化及全部命中条件保持；请求级整理删除重复编码。见 `packages/opencode/src/permission/cache/session-cache.ts:32-81`、`packages/opencode/src/permission/index.ts:174-244`。 |
| 热确认 / INV-03 | SQL 已限定可见 assistant 和模型身份；提取单点资格仍经过原归一入口，20 点窗口及冷恢复预算保持。见 `packages/opencode/src/session/message-v2.ts:1377-1438`、`packages/opencode/src/token/estimate.ts:72-107`。 |
| 密度复用 / INV-04 | prepared 传递已计算 ratio；缺失时继续使用原历史选择和默认计算。见 `packages/opencode/src/session/processor.ts:1237-1248`、`packages/core/src/util/token.ts:141-145`。 |
| Memento / INV-05 | Core 统一预算与截断；V1 保留过滤，Core caller 调整输入顺序。持久化、原话顺序和完整信封断言保留。见 `packages/core/src/session/compaction-memento.ts:20-50`、`packages/core/src/session/compaction.ts:254-259`。 |
| Task / INV-06 | 两轮共享原错误优先级和最后 text 裁决；nudge、abort、截断及前后台回执保持。见 `packages/opencode/src/tool/task.ts:314-372`、`:417-525`。 |
| Reviewer / INV-07 | 首次投影保留字段省略规则、普通决定 input、QA answers 和排序；消费端保持。见 `packages/opencode/src/session/message-v2.ts:379-432`、`:524-528`、`packages/opencode/src/permission/reviewer/transcript.ts:110-185`。 |
| Guard / INV-09、10 | R3 在原 callback 内共享一次对象收窄，保持 status、result、rationale 的接受条件；没有通过搬移函数或修改规则避开问题。见方案 `:218`。 |

验证映射覆盖既有 cache、Token、pagination、processor、两代 compaction、Task 和 Reviewer 测试。唯一测试修改只反转 collector 输入，原期望值保持，见 `packages/core/test/session-compaction.test.ts:155-172`。密度探针对固定基线断言两次遍历、当前实现断言一次，能识别原始重复计算，见 `/tmp/opencode/group-c-evidence.ts:71-89`。

本轮直接检查了三份探针源码及原始 Guard 报告；报告确认 C 组 callback 为 **11 > 10**，见 `/tmp/opencode/rebased-guard-report.json:20-31`。本轮未执行 Bun 探针、测试或 typecheck，因此不把方案记录中的候选计数和通过数量列为本轮独立实测结果。只读 Git 差分及 `git diff --check` 已通过。

## Primary-path and fallback verdict

通过。

各职责继续使用原 owner 的单一语义路径。冷恢复、同族／stream history／默认密度选择、Task nudge 与静态提示均保留基线行为。

新增 alternate success、fallback、retry 和 diagnostic path 为 **0**。R3 的两个局部变量只服务同一同步投影，没有引入新状态所有者或业务依赖。

## Code quality verdict

方案级检查通过。

新增概念均能反向对应现有重复成本；被替代实现有明确删除项。R3 保留原 callback 和字段判定，不新增 helper、Schema、配置、持久状态或依赖。局部变量用于共享一次收窄，与本次精简方向一致。

实际落地后的当前 Guard、包内验证及完整实现审计仍按方案执行。

## Release verdict

**APPROVE — R3，full scope，方案审计第 3/6 轮。**

- Canonical plan：`docs/plans/group-c-session-simplification.md`
- 精确内容指纹：`2cfb05e553bd951e30156175e696f82e78a0bbb9`
- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`

本批准仅放行上述 exact R3 的实施。完成当前规则验证和完整独立实现审计、记录 `verified` 后，再按授权提交。

### Plan Audit 2 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。历史 **N-01** 的实验复现记录已独立核验：读取并执行 `/tmp/opencode/group-c-evidence.ts`，五组检查通过。

## Follow-up

无新增 Follow-up。方案保留的 Bun 1.4.5 SQLite 问题继续作为既有环境问题单列；本轮使用方案指定的 Bun 1.4.4。

## Rejected speculation

- **media 存在但必填数值缺失**：当前 Schema 明确要求 `rawChars/textChars/tokens`，现有生产者交付完整对象，无须新增字段级默认值。见 `packages/schema/src/session-message.ts:194`、`packages/core/src/util/token.ts:278`。
- **Reviewer 文本为 null 或 undefined**：`partFromRestored` 校验后，`readTexts` 只返回 TextPart；其 `text` 为必填 string。直接 `trim()` 保留原有空文本过滤。见 `packages/opencode/src/session/message-v2.ts:214`、`:372`、`packages/schema/src/v1/session.ts:122`。
- **动态 metadata getter、原型字段和迭代期间外部修改**：实际调用链未提供这些输入，不要求额外规整或兼容分支。

## Requirement and traceability coverage

本轮审查了固定基线到 R2 的完整方案，覆盖九个生产文件、一个测试调用适配及直接生产者、消费者。已核对 R1→R2 Revision Delta；新增内容对应用户提出的硬规则要求，原 C 组责任全部保留。

| 范围 | 独立核对结果 |
|---|---|
| Cache / INV-02 | `Permission.reviewAuto → cache.has/put` 保留准入、Session 隔离、pattern 规范化及全部命中条件。请求级整理仅删除重复编码。见 `packages/opencode/src/permission/index.ts:174`、`packages/opencode/src/permission/cache/session-cache.ts:32`。 |
| 热确认 / INV-03 | SQL 已限定 Session、可见 assistant 和模型身份；直接提取样本仍经过原归一入口，冷恢复预算及 20 点窗口保持。见 `packages/opencode/src/session/message-v2.ts:1377`、`packages/opencode/src/token/estimate.ts:72`。 |
| 密度复用 / INV-04 | prepared 路径保存并传递已算 ratio；缺失时继续对原选定历史执行默认计算。见 `packages/opencode/src/session/processor.ts:1242`、`packages/core/src/util/token.ts:137`。 |
| Memento / INV-05 | V1 保留过滤，Core collector 统一预算与截断；Core caller 反转输入以维持最新优先、最终原序。见 `packages/opencode/src/session/compaction.ts:115`、`packages/core/src/session/compaction-memento.ts:20`、`packages/core/src/session/compaction.ts:258`。 |
| Task / INV-06 | 两轮复用同一 Effect 裁决，保持 assistant error、最后失败 tool、最后 text 的顺序，以及 nudge、abort、截断和回执。见 `packages/opencode/src/tool/task.ts:314`。 |
| Reviewer / INV-07 | 首次投影保留字段省略规则，普通决定 input、QA answers、排序及最终文本保持。见 `packages/opencode/src/session/message-v2.ts:379`、`:524`、`packages/opencode/src/permission/reviewer/transcript.ts:110`。 |
| Guard / INV-09 | 共享分类仍使用 `encrypted !== undefined`，保留零值；media 扣减保持原运算顺序；两处文本可选访问由已解码契约支持删除。见方案 `docs/plans/group-c-session-simplification.md:192`、`:194`、`:208`。 |

既有测试覆盖上述行为。唯一计划修改的测试只适配 collector 输入顺序，原文本、顺序、截断和预算断言保持，见 `packages/core/test/session-compaction.test.ts:155`。密度探针对固定基线与当前实现分别断言遍历次数 **2→1**，能够检出原始重复计算。

### 本轮独立执行结果

统一环境：

```bash
PATH="/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline:$PATH"
BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
```

| 命令 | 工作目录 | 结果 |
|---|---|---|
| `bun script/guard/check.ts . --files packages/core/src/util/token.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/src/token/estimate.ts` | 仓库根目录 | **exit 1**，重现当前三个错误：61/58、114/113、4/2 |
| `bun /tmp/opencode/group-c-guard-probe.ts` | `packages/core` | **exit 0**；内存候选计数为 Core **55/58**、message-v2 **112/113**、V1 estimate **2/2**；504 组归一、拟合、估算和分类对照通过 |
| `bun /tmp/opencode/group-c-evidence.ts` | `packages/core` | **exit 0**；cache 864 对、热样本 126 组、密度遍历 2→1、memento 2100 个预算、Reviewer 144 组字段对照通过 |

当前生产代码仍为保留的 R1 实现，因此 Guard 红灯仍存在。R2 路线已通过内存候选验证；落地后的真实 Guard、包内测试和类型检查仍属于实现阶段验收。

## Primary-path and fallback verdict

通过。

每项职责继续使用现有 owner 的单一语义路径。冷恢复、同族/stream history/default 选择、Task nudge 与静态提示均保留基线行为。新增共享 predicate、ratio 参数和局部 Effect 都有实际消费者及对应需求；新增 alternate success、retry 和 diagnostic path 为 **0**。

## Code quality verdict

方案级检查通过。

调整集中在原有模块，复用已有契约；替代实现有明确删除项。R2 没有新增生产文件、包依赖、Schema、持久状态或防御层，也没有修改 Guard 规则及基线。只读 Git 检查确认三项探针执行后，任务生产文件和测试文件保持原状。

## Release verdict

**APPROVE — R2，full scope，方案审计第 2/6 轮。**

- Canonical plan：`docs/plans/group-c-session-simplification.md`
- 精确内容指纹：`7ee12faf0f183d154fdf09271c4d3f87ec86c9ba`
- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`

本批准仅放行上述 exact R2 的实施。完成真实验证和完整独立实现审计、记录 `verified` 后，再按授权路径提交。

### Plan Audit 1 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-01 实验记录的复现信息可以补齐

`docs/plans/group-c-session-simplification.md:288-301` 记录了差分数量和结果，但 cache、热确认、memento、Reviewer 四组实验缺少完整命令或可定位的探针、输出记录。

这是记录修正项。各项等价设计可通过本轮直接读取的生产代码、Schema 和测试独立核对；实施证据中应保留实际复跑命令与输出，供实现审计核验。

## Follow-up

本轮没有独立确认的新 Follow-up。

方案记录的 Bun 1.4.5 SQLite 异常仍按基线环境问题单列。本轮未重现该异常；仓库明确指定 Bun 1.4.4，见 `package.json:7`。

## Rejected speculation

- **metadata 的动态 getter、原型字段或迭代期间外部修改**：已检查调用链，未发现这些条件的实际生产者，不要求新增规整或防御分支。
- **Reviewer 接收缺失 input 的非法 ToolPart**：恢复后的数据经过 `partFromRestored` 校验；running/completed/error 状态均要求 record 类型的 input。见 `packages/opencode/src/session/message-v2.ts:214-222`、`packages/schema/src/v1/session.ts:305-340`。
- **为未知 collect 消费者保留旧顺序兼容入口**：仓库搜索确认生产调用点及测试调用点已进入方案，不要求额外兼容路径。

## Requirement and traceability coverage

已按原始要求审查 R1 全范围，覆盖九个生产文件、一个测试调用适配，以及直接生产者和消费者。

| 范围 | 独立核对结果 |
|---|---|
| Permission Cache | `Permission.ask → reviewAuto → cache.has/put` 调用链成立。准入保留后，五个显式字段已包含在全部 metadata entries 中；删除重复编码仍保留请求身份隔离、pattern 规范化和全量命中条件。见 `packages/opencode/src/permission/index.ts:174-244`、`packages/opencode/src/permission/cache/session-cache.ts:32-95`。 |
| Token 热确认 | SQL 已限定 Session、可见 assistant 和 provider/model；热检查只需要单点资格，不需要历史拟合。共享提取函数仍使用原归一入口，冷 finish 恢复预算保持。见 `packages/opencode/src/session/message-v2.ts:1388-1438`、`packages/opencode/src/token/estimate.ts:72-103`。 |
| Token 密度复用 | prepared 路径已经计算 ratio，随后估算器再次学习。传递同一结果可消除该次重复遍历；ratio 缺失时仍对原选定 history 执行原默认计算。见 `packages/opencode/src/session/processor.ts:1237-1247`、`packages/core/src/util/token.ts:90-138`。 |
| Memento | 两代接受预算、截断标记和二分算法一致；V1 过滤归 V1，预算与截断归现有 Core collector。Core caller 反转原始用户序列后，保留最新优先及输出恢复原序。见 `packages/opencode/src/session/compaction.ts:117-176`、`packages/core/src/session/compaction-memento.ts:19-48`、`packages/core/src/session/compaction.ts:254-259`。 |
| Task | 首轮和 nudge 的裁决顺序相同：assistant error、最后失败 tool、最后 text。局部 Effect 复用保留原失败通道，后续前台、后台回执及取消路径不变。见 `packages/opencode/src/tool/task.ts:314-382`、`:448-547`。 |
| Reviewer | `readTools` 已完成其余可选字段整理；将空 error 的省略移到首次投影后，可删除第二次 map。普通决定的 input、QA answers、稳定排序和 transcript 消费保持。见 `packages/opencode/src/session/message-v2.ts:379-432`、`:524-539`、`packages/opencode/src/permission/reviewer/transcript.ts:110-185`。 |

**验证映射有效。** 已直接检查 cache 命中与隔离、热冷统计、同族密度、两代 memento、Task 两轮错误与 abort、Reviewer 冷热一致性和最终文本测试。既有断言继续约束行为；唯一计划修改的测试只适配 collect 输入顺序，保留原期望值。

反向映射覆盖全部新增概念：请求级构键闭包、热样本提取、ratio 参数、惰性 iterable、局部 Task Effect 均对应已存在的重复计算或重复实现，归属保持在现有 owner。

## Primary-path and fallback verdict

通过。

每项职责仍只有一条权威语义路径。原有冷恢复、同族/stream history/default 选择、Task 空输出 nudge 与静态提示均原样保留。方案没有新增失败后替代成功路径；新增诊断决策占比为 **0%**。

## Code quality verdict

方案级检查通过。

复用现有模块，删除被替代实现；不新增包依赖、Schema、持久状态、配置或防御层。Task helper 确实承担 Effect 失败通道，两个样本消费者共享同一资格判断，符合当前模块边界和复用规则。

本轮执行了只读 Git 检查，并直接审查源码、Schema 和测试；未运行测试、typecheck 或内存实验。实施后的机械验证和完整实现审计仍按方案执行。

## Release verdict

**APPROVE — R1，full scope，方案审计第 1/6 轮。**

- Canonical plan：`docs/plans/group-c-session-simplification.md`
- 审计内容 Git blob hash：`07d7fa96acc5e361d9e75a28a6b293089b1845f4`
- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`
- 已确认计划内生产文件及测试文件当前仍与固定基线一致。

本批准仅放行上述 exact R1 的实施。实现验证、完整实现审计、verified 状态和提交仍待完成。

## 23. Implementation Evidence

### R3 Current State

R3已按批准方案实施，保留R1/R2全部改动，唯一追加生产改变为readTools同一对象检查合并。相对固定基线九个生产文件+83/-146，净减63行；测试仍+1/-1。无新生产文件、测试断言、默认对象、helper、依赖或fallback。

本轮所有运行使用 `PATH="/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline:$PATH" BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`，Bun1.4.4。

| Command | cwd | R3 result |
| --- | --- | --- |
| `bun script/guard/check.ts . --changed-since d622a4850 --files packages/opencode/src/permission/cache/session-cache.ts,packages/opencode/src/token/estimate.ts,packages/core/src/util/token.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/message-v2.ts,packages/core/src/session/compaction-memento.ts,packages/core/src/session/compaction.ts,packages/opencode/src/session/compaction.ts,packages/opencode/src/tool/task.ts,packages/core/test/session-compaction.test.ts` | root | 10 files, 0 errors/0 warnings (144.09s) |
| `bun script/guard/gate.ts stop --files packages/core/src/util/token.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/src/token/estimate.ts` | root | exit0；规则通过，OpenCode选测617通过，TUI470通过，HTTP coverage/auth/effect全部通过（effect4m13s）；Core全量按现有Gate交远端Preflight |
| `bun test --timeout 30000 --only-failures test/util-token.test.ts test/session-compaction.test.ts test/session-runner.test.ts` | packages/core | 120 pass, 0 fail, 1400 assertions (34.18s) |
| `bun test --timeout 30000 --only-failures test/token/estimate.test.ts test/permission/next.test.ts test/tool/task.test.ts test/session/messages-pagination.test.ts test/session/processor-effect.test.ts test/permission/reviewer-service.test.ts test/permission/reviewer-prompt.test.ts test/session/compaction.test.ts` | packages/opencode | 398 pass, 1 existing skip, 0 fail, 1396 assertions (98.95s) |
| `bun typecheck` | packages/core / packages/opencode | both exit0 |
| `bun /tmp/opencode/group-c-evidence.ts` | packages/core | five original baseline/current checks pass |
| `git diff --check 2543d8161 -- <本任务10个tracked路径>` | root | exit0 |

用户报告的Gate失败日志已核对：`.git/guard/logs/测试-packages-opencode-17-个文件-覆盖率图-2.log:1` 和 `HTTP-API-script-guard-httpapi-test-js-effect-1.log:1` 都运行Bun1.4.5。该默认runtime与仓库1.4.4不同；同一Gate用固定版本重跑通过，未修改查询、错误处理、fixture或泄漏检查，也未修改全局runtime。原始失败记录保留。

N-02已修正文档用途，旧defensive-check数字仅作为历史记录。新规则验收使用d622a4850真实check；readTools同一函数身份cc-excess从11降9（远端允许10）。A组read-presentation boundary-only-validation和shell env-read仍是整个待推范围的独立阻断；本任务不修改A文件，不宣称全部提交或远端Preflight已放行。

R3独立完整实现审计已通过，按路径重提待完成。无live provider或端到端提速声明，Core全量远端运行未执行。

### R2 Historical Implementation Evidence

R2 已按批准路线实施，保留 R1 全部六项。相对固定基线九个生产文件 +77/-144，净减67行；测试仍仅 +1/-1 顺序适配。相对被撤回的 2b559c54a 只增加三个文件的批准修正：共享密文分类、media 对象级扣减、两处 decoded text 直接 trim。Guard 规则、baseline、Schema、配置未修改，无新增生产或测试文件。

以下命令均用 Section 18 的 Bun1.4.4 环境：

| Command | cwd | R2 result |
| --- | --- | --- |
| `bun script/guard/check.ts . --files packages/core/src/util/token.ts,packages/opencode/src/session/message-v2.ts,packages/opencode/src/token/estimate.ts` | root | 0 errors/0 warnings；61→55≤58、114→112≤113、4→2≤2 |
| `bun script/guard/check.ts . --files packages/opencode/src/permission/cache/session-cache.ts,packages/opencode/src/token/estimate.ts,packages/core/src/util/token.ts,packages/opencode/src/session/processor.ts,packages/opencode/src/session/message-v2.ts,packages/core/src/session/compaction-memento.ts,packages/core/src/session/compaction.ts,packages/opencode/src/session/compaction.ts,packages/opencode/src/tool/task.ts,packages/core/test/session-compaction.test.ts` | root | 10 files, 0 errors/0 warnings；旧类型提示未增加且不阻断 |
| `bun test --timeout 30000 --only-failures test/util-token.test.ts test/session-compaction.test.ts test/session-runner.test.ts` | packages/core | 120 pass / 0 fail / 1400 assertions (50.07s) |
| `bun test --timeout 30000 --only-failures test/token/estimate.test.ts test/permission/next.test.ts test/tool/task.test.ts test/session/messages-pagination.test.ts test/session/processor-effect.test.ts test/permission/reviewer-service.test.ts test/permission/reviewer-prompt.test.ts test/session/compaction.test.ts` | packages/opencode | 398 pass / 1 existing skip / 0 fail / 1396 assertions (113.47s) |
| `bun typecheck` | packages/core | exit 0 |
| `bun typecheck` | packages/opencode | exit 0 |
| `bun /tmp/opencode/group-c-evidence.ts` | packages/core | 864 cache、126 hot、2→1 traversal、2100 memento、144 evidence 全通过 |
| `git diff --check 2543d8161 -- <本任务十个tracked paths>` | root | exit 0 |

Reviewer 空字符串仍过滤；encrypted=0 保留分类；媒体值零与缺失对象按原算法处理。全部 secondary paths 保持 Section11；无新增 fallback/诊断/重试。R2 完整独立实现审计通过，新提交待完成。

### R1 Historical Implementation Evidence

下列记录对应保留的 R1 实施及历史验证，最终验收以本节 R2 表和 R2 独立实现审计为准。

### Actual Files and Diff

实际修改 Section 15 的全部九个生产文件和一个测试文件；生产 +67/-138，净减 71 行；测试 +1/-1，只反转原有 collect fixture 输入。无新增生产或测试文件。方案为唯一新增仓库文档。相对固定基线的全部目标差分已自查，`git diff --check -- <Section 15 tracked paths>` exit 0。

并行 B、D 组已分别提交 `e7c4d286d` 和 `744de4bdf`。`git diff --quiet 2543d8161 HEAD -- <本任务十个 tracked paths>` exit 0，确认它们未改变本任务文件，R1 baseline 与范围继续有效。D 组测试修改已由其提交，本任务不包含。

### Red-Green Test Evidence

Section 8 的同一密度探针在修改后输出 `{"density":2.5,"historyTraversals":1,"target":1}`，exit 0；基线为 2 次、exit 1。实际 prepared 路径的既有 processor 测试保持全部断言通过。

结构重构使用已有行为测试，不增加不能检出 baseline 问题的回归断言。逐切片结果：cache 116 pass；Token Core 10 pass、pagination/processor 103 pass；Memento Core 5 pass、V1 76 pass/1 existing skip；Task 38 pass；Reviewer 59 pass；Native runner 105 pass。

### Verification Commands and Results

命令均使用 Section 18 的 Bun 1.4.4 PATH 与 `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`，未修改已安装 runtime 或项目配置。

| Final command | cwd | Result |
| --- | --- | --- |
| `bun test --timeout 30000 --only-failures test/util-token.test.ts test/session-compaction.test.ts test/session-runner.test.ts` | packages/core | 120 pass, 0 fail, 1400 assertions, 27.25s |
| `bun test --timeout 30000 --only-failures test/permission/next.test.ts test/tool/task.test.ts test/session/messages-pagination.test.ts test/session/processor-effect.test.ts test/permission/reviewer-service.test.ts test/permission/reviewer-prompt.test.ts test/session/compaction.test.ts` | packages/opencode | 392 pass, 1 existing skip, 0 fail, 1371 assertions, 106.71s |
| `bun typecheck` | packages/core | exit 0 |
| `bun typecheck` | packages/opencode | exit 0 |
| `bun /tmp/opencode/group-c-evidence.ts` | packages/core | all five differential/cost checks passed |
| `git diff --check -- <Section 15 tracked paths>` | root | exit 0 |

唯一 skip 是 baseline 的 `packages/opencode/test/session/compaction.test.ts:774`，未修改。Reviewer 中模拟 provider 400 日志与 baseline 相同，测试无失败。

### Original Feedback-Loop Result

N-01 记录修正：完整可复跑探针位于 `/tmp/opencode/group-c-evidence.ts`，仅在临时目录，不提交。它从固定 baseline 的 `git show` 取得原函数，并用该基线的实际 `git diff` 在内存还原当前源码；shared Token/SessionMemento 使用实际生产导出。无生产 instrumentation。

完整运行命令：

```bash
PATH="/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline:$PATH" BUN_RUNTIME_TRANSPILER_CACHE_PATH=0 bun /tmp/opencode/group-c-evidence.ts
```

cwd: `/home/bsunas/projects/opencode/packages/core`。输出：

```text
cache: 864 baseline/current equality pairs passed
hot sample: 126 baseline/current eligibility and history comparisons passed
density: traversal 2 -> 1, exact estimate preserved
memento: 2100 baseline/current budget comparisons passed; consumed=1 on first oversized entry
reviewer: 144 actual projection field comparisons passed
```

cache 保持 equality 关系；hot 检查实际 baseline history 与当前 shared extraction；density 比较原/现估算数值并观察重复遍历；memento 使用真实原/现 V1 过滤和 collector；Reviewer 使用真实 readTools 和最终 tools 构建片段。数据库、线程及 Session 真实路径由前表既有集成测试覆盖。

### Actual Secondary and Replacement Path Inventory

与 Section 11 一致。新增 fallback、retry、diagnostic path、配置和持久状态均为 0。cache bypass、Token cold/family/default、Task nudge/static output、Reviewer cold restoration 保留原行为。已删除 contextValue、五字段重复编码、DB 单点 inputHistory 调用、V1 truncateRecentUserMessage 与其常量、Task 第二套结果裁决、Reviewer 第二次 map。

### Remaining Unverified Items

独立实现审计已通过，提交待完成。无 live provider 或端到端 wall-clock 性能结论；本任务以输出等价和确定性工作量减少为准。现有 skip 与 Bun 1.4.5 Follow-up 如上。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings; N-01 resolved | APPROVE | ses_dca354dbcffenEx0mu0EKI3qJe |
| 2 | R2 | yes | No blocking findings | APPROVE | ses_dc5d0604affesVhqweRVo0H3DH |
| 3 | R3 | yes | No blocking findings; N-02 resolved | APPROVE | ses_dc5b1f8e6ffeORHTS6FoCxyX54 |

### Implementation Audit 3 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。

**N-02 已解决**：方案明确将旧 `defensive-check` 数字归入历史记录，当前验收使用真实 Guard。旧探针的 504 组数值差分继续通过，其 `undefined → undefined` 输出未被当作规则通过证据。

## Follow-up

保留 **Bun 1.4.5 环境兼容性问题**。

- 原始失败日志确认使用 Bun 1.4.5，包含 322 个失败及最终计时器泄漏断言失败，见 `.git/guard/logs/测试-packages-opencode-17-个文件-覆盖率图-2.log:1`、`:13018-13027`。
- 首个 SQLite 失败落在 `Session.children → sqlite.bun.ts`；这些实现和测试清理、泄漏检查均与固定基线一致。
- 仓库指定 Bun 1.4.4，见 `package.json:7`。本轮用该版本复跑原 Gate，通过 OpenCode、TUI 和 HTTP 检查，泄漏检查保持启用。

该环境问题不要求 C 组增加查询替代路径、错误恢复或防御逻辑。

## Rejected speculation

- **为未知 `autoReview` 新增解码器或默认对象**：实际实现保留原字段接受条件，仅共享对象收窄。见 `packages/opencode/src/session/message-v2.ts:379-395`。
- **media 存在但必填数值缺失**：当前 Schema 保证完整媒体字段，见 `packages/schema/src/session-message.ts:194-203`。
- **已恢复 TextPart 的 text 为空值**：恢复边界已有 Part 校验；直接 `trim()` 保留空字符串过滤，见 `packages/opencode/src/session/message-v2.ts:214-222`、`:372-375`。
- **未知 collector 消费者、动态 metadata getter 等输入**：直接调用链未提供这些条件，不增加兼容入口或额外防御。

## Requirement and traceability coverage

已审查固定基线到当前工作树的完整 C 组差分：**九个生产文件 +83/-146，一个测试文件 +1/-1**，以及 canonical plan。

当前方案与批准版本均为 **R3**。相对已审计 R2，唯一新增生产变化是 `readTools` 内共享一次对象资格检查；全部差分均映射到批准方案。

| 范围 | 实现与验证 |
|---|---|
| Cache / INV-02 | 请求级 metadata 整理复用，准入、Session 隔离、pattern 规范化和全量命中条件保持；864 对键等价检查通过。见 `packages/opencode/src/permission/cache/session-cache.ts:32-81`。 |
| 热确认 / INV-03 | 两个消费者共享 `confirmedInputSample`；模型筛选、20 点窗口和冷恢复预算保持；126 组对照及 pagination 回归通过。见 `packages/opencode/src/token/estimate.ts:72-107`、`packages/opencode/src/session/message-v2.ts:1412`。 |
| 密度复用 / INV-04 | prepared 传递已计算 ratio，原默认计算和历史选择保持；探针确认遍历 **2→1**、估算结果相同。见 `packages/opencode/src/session/processor.ts:1242-1248`。 |
| Memento / INV-05 | V1 保留过滤，Core collector 统一预算和截断；生产 caller 与测试调用顺序已适配。2100 个预算对照及惰性停止检查通过。见 `packages/core/src/session/compaction-memento.ts:20-50`、`packages/opencode/src/session/compaction.ts:115-131`。 |
| Task / INV-06 | 两轮共享原错误优先级与最后 text 裁决；nudge、abort、截断和前后台回执保持。见 `packages/opencode/src/tool/task.ts:314-372`。 |
| Reviewer / INV-07、10 | 字段存在性、普通决定 input、QA answers、排序及最终文本保持；1248 组基线／候选／实际实现对照通过。见 `packages/opencode/src/session/message-v2.ts:379-395`、`:528-532`。 |
| Guard / INV-09、10 | 同一 callback 身份的 `cc-excess` 从 11 降至 9，比较基线允许 10；十个任务路径的当前 Guard 全部通过。 |

唯一测试修改只适配 collector 输入顺序，原文本、顺序、截断和预算断言保持，见 `packages/core/test/session-compaction.test.ts:155-172`。

### 本轮独立验证

统一使用方案指定的 Bun 1.4.4 和 `BUN_RUNTIME_TRANSPILER_CACHE_PATH=0`。

| 检查 | 工作目录 | 结果 |
|---|---|---|
| Core token、memento、session-runner 回归 | `packages/core` | **120 pass，0 fail，1400 assertions** |
| OpenCode 八个 C 组回归文件 | `packages/opencode` | **398 pass，1 existing skip，0 fail，1396 assertions** |
| `bun typecheck` | 两个包各自目录 | 均 exit 0 |
| 完整十路径 Guard，比较 `d622a4850` | 仓库根目录 | **0 errors，0 warnings** |
| 原三文件 `gate.ts stop` | 仓库根目录 | exit 0；OpenCode **617**、TUI **470** 通过，HTTP coverage/auth/effect 全通过 |
| 三份临时差分探针 | `packages/core` | 五组原始差分、504 组数值对照、1248 组 Reviewer 对照通过 |
| 固定基线完整差分 `git diff --check` | 仓库根目录 | exit 0 |

Core 全量测试按现有 Gate 规则留待 push 阶段的远端 Preflight；本轮已完成上述 Core 原始 loop 回归。

## Primary-path and fallback verdict

通过。

重复实现已在原 owner 内收敛；重复键编码、单点完整历史选择、V1 截断 helper、Task 第二套裁决和 Reviewer 二次投影均已删除。

原有冷恢复、同族／stream history／默认密度选择、Task nudge 与静态提示保持基线行为。新增 alternate success、fallback、retry、diagnostic path 均为 **0**。

## Code quality verdict

通过。

- 实现符合批准接口、依赖方向和局部复用规则。
- 新增 helper 均有真实消费者，Task helper 保留 Effect 失败通道。
- 未新增 `any`、unchecked cast、类型抑制、配置、持久状态或包依赖。
- 权限准入、错误传播及测试断言保持。
- 当前 Guard、相关回归、包内类型检查和原 Gate 均通过。

## Release verdict

**APPROVE — 获批方案 R3 对应的当前完整实现 diff，full scope，实现审计第 3/3 轮。**

- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`
- 当前 canonical plan 指纹：`9774612048d9cfb16d9cea193e924d1be7279c04`
- 十个实现路径完整 diff 指纹：`b2c9c3459757a5bc36909ec9c3e231eb4357fcc0`

批准对象为上述当前工作树差分。可原样记录结论、进入 `verified`，再将 R3 工作树修改按 C 组路径暂存并提交，正常执行 hooks。整批待推提交及远端 Preflight 仍由各自门禁判定。

### Implementation Audit 2 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。历史 **N-01** 的实验复现记录继续有效，本轮已独立复跑两份探针并核对实际源码。

## Follow-up

无新增 Follow-up。

- 保留方案中的 Bun 1.4.5 SQLite 环境问题；本轮使用指定的 Bun 1.4.4。
- 唯一跳过项为 `packages/opencode/test/session/compaction.test.ts:774` 的既有 projector 测试。该文件与固定基线一致。

## Rejected speculation

- **media 存在但数值字段缺失**：当前 Schema 和生产者保证完整字段，删除字段级默认值有契约依据。见 `packages/schema/src/session-message.ts:194`、`packages/core/src/util/token.ts:78`。
- **Reviewer 文本为空值**：恢复后先通过 Part Schema 校验，TextPart 的 `text` 为必填 string；直接 `trim()` 保持空字符串过滤。见 `packages/opencode/src/session/message-v2.ts:214`、`:372`。
- **未知旧顺序 collector 消费者、动态 metadata getter 等输入**：当前调用链未提供这些生产者，无须补兼容路径或防御分支。

## Requirement and traceability coverage

已审查固定 R1 基线到当前实现的完整差分，覆盖 **九个生产文件、一个测试文件及 canonical plan**。生产改动为 **+77/-144**；测试仅 **+1/-1**，保留全部原断言。

当前方案与批准版本均为 **R2**。相对已审计 R1，实际新增改动仅为批准的三个文件修正：共享密文分类、media 对象级扣减、两处已解码文本直接 `trim()`。全部实现均映射到批准方案。

| 范围 | 实现与验证 |
|---|---|
| Cache / INV-02 | 请求级整理复用，保留准入、Session 隔离、pattern 规范化及全部命中条件；864 对基线等价检查通过。见 `packages/opencode/src/permission/cache/session-cache.ts:32`。 |
| 热确认 / INV-03 | DB 候选直接复用 `confirmedInputSample`，保留模型身份筛选、20 点窗口和冷恢复预算；126 组对照及 pagination 回归通过。见 `packages/opencode/src/session/message-v2.ts:1377`、`packages/opencode/src/token/estimate.ts:72`。 |
| 密度复用 / INV-04 | prepared 传递已算 ratio，缺失时保留原历史选择和默认计算；探针确认遍历 **2→1**、结果相同。见 `packages/opencode/src/session/processor.ts:1242`、`packages/core/src/util/token.ts:141`。 |
| Memento / INV-05 | V1 保留过滤，Core 统一接受预算与截断；Core caller 已适配顺序。2100 个预算对照通过，超预算后惰性停止。见 `packages/opencode/src/session/compaction.ts:115`、`packages/core/src/session/compaction-memento.ts:20`、`packages/core/src/session/compaction.ts:258`。 |
| Task / INV-06 | 两轮共用 Effect 裁决，保留错误优先级、最后 text、nudge、abort、截断和回执；完整 Task 回归通过。见 `packages/opencode/src/tool/task.ts:314`。 |
| Reviewer / INV-07 | 首次投影保留字段省略规则，普通决定 input、QA answers、稳定排序和冷热恢复保持；144 组字段对照及 service/prompt 回归通过。见 `packages/opencode/src/session/message-v2.ts:379`、`:524`。 |
| Guard / INV-09 | `encrypted=0` 与缺失继续区分，media 运算顺序保持；504 组数值对照通过，三个原始 Guard 错误及全部任务路径检查通过。见 `packages/core/src/util/token.ts:73`、`packages/opencode/src/token/estimate.ts:60`、`packages/opencode/src/session/message-v2.ts:467`、`:518`。 |

### 本轮独立验证

所有 Bun 命令使用方案指定环境：

```bash
PATH="/tmp/opencode/test-audit.3lyZXK/bun-linux-x64-baseline:$PATH"
BUN_RUNTIME_TRANSPILER_CACHE_PATH=0
```

| 命令或检查 | 工作目录 | 结果 |
|---|---|---|
| `bun test --timeout 30000 --only-failures test/util-token.test.ts test/session-compaction.test.ts` | `packages/core` | 15 pass，0 fail，209 assertions |
| `bun test --timeout 30000 --only-failures test/session-runner.test.ts` | `packages/core` | 105 pass，0 fail，1191 assertions |
| `bun test --timeout 30000 --only-failures test/token/estimate.test.ts` | `packages/opencode` | 6 pass，0 fail，25 assertions |
| `bun test --timeout 30000 --only-failures test/permission/next.test.ts test/tool/task.test.ts test/session/messages-pagination.test.ts test/session/processor-effect.test.ts test/permission/reviewer-service.test.ts test/permission/reviewer-prompt.test.ts test/session/compaction.test.ts` | `packages/opencode` | 392 pass，1 existing skip，0 fail，1371 assertions |
| `bun typecheck` | `packages/core`、`packages/opencode` | 两包均 exit 0 |
| 方案 §23 所列三个文件及完整十文件 Guard 命令 | 仓库根目录 | 均 exit 0，0 errors / 0 warnings |
| `bun /tmp/opencode/group-c-evidence.ts` | `packages/core` | 五组差分与工作量检查通过 |
| `bun /tmp/opencode/group-c-guard-probe.ts` | `packages/core` | 504 组对照通过；计数 55/58、112/113、2/2 |
| 固定基线上的任务路径 `git diff --check` | 仓库根目录 | exit 0 |

合计 **518 pass、1 existing skip、0 fail**。Reviewer 的 HTTP 400 日志来自既有模拟错误 fixture，见 `packages/opencode/test/permission/reviewer-service.test.ts:1036`、`:1141`。

## Primary-path and fallback verdict

通过。

重复实现已在原 owner 内合并；`contextValue`、重复五字段编码、单点完整历史选择、V1 截断 helper、Task 第二套裁决和 Reviewer 二次投影均已删除。

原有冷恢复、同族/stream history/default、Task nudge/static output 保持基线行为。新增 alternate success、fallback、retry 和 diagnostic path 均为 **0**。

## Code quality verdict

通过。

- 实现符合批准接口及仓库依赖方向，新增 helper 均有实际复用消费者。
- Task helper 保留真实 Effect 失败通道。
- C 组差分未新增 `any`、unchecked cast、类型抑制、配置、持久状态或包依赖。
- 原有权限准入、错误传播和测试断言保持。
- 必需回归、类型检查、Guard 和差分检查全部通过。

Live provider 和端到端耗时未验证；本次结论依据为输出等价、确定性工作量减少及上述集成验证。

## Release verdict

**APPROVE — 获批方案 R2 对应的当前完整实现 diff，full scope，实现审计第 2/3 轮。**

- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`
- 当前 canonical plan 指纹：`987f3b648d3b9b8ccdf628c7f39ff3142dd543cc`
- 十个实现路径完整 diff 指纹：`c46f1d531501c1c5ed2d4510e41824154b62dec7`

批准对象为当前工作树中的 C 组完整差分。Primary 可原样记录本结论、进入 `verified`，再按授权路径暂存并提交；其他组改动继续保持独立。

### Implementation Audit 1 Verbatim Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

方案审计的 **N-01 已解决**：已直接检查 `/tmp/opencode/group-c-evidence.ts:9-146`，并独立执行完整探针，确认它从固定基线读取原函数、对照当前实现，输出与方案记录一致。

本轮无新增非阻断项。

## Follow-up

无新增 Follow-up。

原有 Bun 1.4.5 SQLite 异常继续单列；本轮验证使用仓库指定的 Bun 1.4.4。既有跳过项为 `packages/opencode/test/session/compaction.test.ts:774`，固定基线中已存在，本次未修改。

## Rejected speculation

- 未为 metadata 的动态 getter、原型字段或同步迭代期间外部修改增加防御要求，现有生产链未提供这些输入。
- Reviewer 的 input 已由持久数据恢复及 ToolPart Schema 约束，无须在投影层重复校验。
- 已搜索 collect 全部调用点，生产者和测试适配均已覆盖，无须保留第二套旧顺序兼容入口。

## Requirement and traceability coverage

已审查固定基线到当前实现的 **18 个 diff hunk**，覆盖九个生产文件、一个测试文件及 canonical plan。全部实现映射到获批 R1，未发现越出方案的任务相关修改。

| 范围 | 实现与行为核验 |
|---|---|
| Cache / INV-02 | 每次 has/put 只整理一次 metadata；保留准入、Session 隔离、pattern 规范化和全部命中条件。864 组基线/当前键等价关系通过。见 `packages/opencode/src/permission/cache/session-cache.ts:32-81`。 |
| 热确认 / INV-03 | 两个消费者复用 `confirmedInputSample`；SQL 身份筛选、20 点窗口、冷恢复及预算保持。126 组资格和历史比较通过。见 `packages/opencode/src/token/estimate.ts:72-107`、`packages/opencode/src/session/message-v2.ts:1377-1438`。 |
| 密度复用 / INV-04 | prepared 保存并传递原学习结果；缺失 ratio 时继续执行原默认计算。独立探针确认遍历 **2 → 1**，估算结果深相等。见 `packages/opencode/src/session/processor.ts:1242-1248`、`packages/core/src/util/token.ts:137-142`。 |
| Memento / INV-05 | V1 保留过滤和惰性选集，Core 保留唯一预算与截断算法；Core caller 已适配输入顺序。2100 个预算对照通过，首条超预算时仅消费一项。见 `packages/opencode/src/session/compaction.ts:115-130`、`packages/core/src/session/compaction-memento.ts:19-50`、`packages/core/src/session/compaction.ts:258-259`。 |
| Task / INV-06 | 两轮共用同一 Effect 裁决，保留 assistant error、最后失败 tool、最后 text 的顺序，以及 nudge、abort、静态提示和截断。见 `packages/opencode/src/tool/task.ts:314-372`。 |
| Reviewer / INV-07 | 空 error 的省略归入首次投影，删除第二次 map；普通决定 input、QA answers、排序和冷热恢复保持。144 组字段对照通过。见 `packages/opencode/src/session/message-v2.ts:379-432`、`:524-528`。 |

唯一测试修改只反转 collect 的输入，原文本、顺序和预算断言全部保留，见 `packages/core/test/session-compaction.test.ts:155-172`。新增生产概念均对应上述重复计算或重复实现，归属仍在现有模块。

### 独立验证结果

使用 Bun **1.4.4（38afee6c8）**，按方案 §23 的完整命令及工作目录执行：

| 检查 | 工作目录 | 本轮结果 |
|---|---|---|
| Core 三文件测试组合 | `packages/core` | **120 pass，0 fail，1400 assertions** |
| OpenCode 七文件测试组合 | `packages/opencode` | **392 pass，1 existing skip，0 fail，1371 assertions** |
| `bun typecheck` | `packages/core` | 通过 |
| `bun typecheck` | `packages/opencode` | 通过 |
| `bun /tmp/opencode/group-c-evidence.ts` | `packages/core` | 五组差分及工作量检查通过 |
| 固定基线上的任务路径 `git diff --check` | 仓库根目录 | 通过 |

Reviewer 输出的 HTTP 400 日志来自既有模拟错误测试，相关 fixture 位于 `packages/opencode/test/permission/reviewer-service.test.ts:1036`、`:1141`，本轮测试无失败。

## Primary-path and fallback verdict

通过。

重复实现已在原 owner 内合并；`contextValue`、重复五字段编码、单点完整历史选择、V1 截断 helper、Task 第二套裁决和 Reviewer 二次投影均已删除。

原有冷恢复、同族/stream history/default、Task nudge/static output 保持。新增 alternate success、fallback、retry 和 diagnostic path 均为 **0**。

## Code quality verdict

通过。

- 实现符合获批接口和仓库依赖方向。
- 新增 helper 有两个实际消费者；Task helper 保留真实 Effect 失败通道。
- 未新增 `any`、unchecked cast、类型抑制、持久状态、配置或包依赖。
- 未弱化测试、权限准入或错误传播。
- 验证前后任务文件内容一致，Git 索引保持原状。

Live provider 和端到端耗时未验证；本次放行依据为输出等价、确定性工作量减少及已通过的集成测试与类型检查。

## Release verdict

**APPROVE — 获批方案 R1 对应的当前完整实现 diff，full scope，实现审计第 1/3 轮。**

- 固定基线：`2543d81617140c42c576c33724fb898b2d3193e3`
- 当前 canonical plan blob：`2d44dda23481b723eaee80677f9e16a9851c9a1e`
- 十个 tracked 实现路径的完整 diff 指纹：`8100a9106424231b7bf0f7af365cfb6b44096dbd`

可记录本次独立审计结论，进入 `verified`，再按原始 GOAL 执行按路径提交。提交阶段仍待完成。
