# Canonical Implementation Plan: 确认用量与新增输入

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: 本文件第 1 节的用户原话
>
> Implementation allowed: no
>
> Last updated: 2026-12-30

这是本任务唯一方案。用户要求重新从 R1 记录，本周期已重新起算，当前修订为 R6。
固定实施前基线为 `b3ea208e71ab8d8d672c9e939886b29d7e00fd2e`。
历史行为对照只使用导致退化的 `13df3939aa` 及其父提交，
不建立多套实施基线。旧方案没有获得实施批准，也没有产生本任务的生产代码修改。
工作区已实施本周期批准的 R3；正式 Guard 暴露结构复杂度后，本修订在临时目录核验收敛方案。
本修订获批前不把隔离候选应用到生产、测试或生成文件。

## 1. Verbatim Requirement

最新用户原话：

> 给我从R1开始记。重写你的整个方案，移除掉你引入掉的退化。
>
> 我再说一遍，多的逻辑，撤销撤销撤销，有问题的回到基线，
> 最多放行到6个文件120行，不允许超过。如果你发现你的内容无法解决，
> 请你撤回，并且调整精简你的方案。或者说精简本身是对架构的收敛，
> 不要过多的基线，过多的逻辑。修改方案已经很清晰了，
> 不要在这个地方改改改改改改什么呀？有毛病吧？

承接的行为要求：

> 当前实现：只检查第三次，找不到确认量，退回全量估算。
> 这是你引入的问题，这不是我们基线的问题；
>
> 所以请你给我要去修改的生产文件数量以及行数，我认为你之前的修改不对，
> 按照我的理解，你之前引入了退化，那就把退化部分精准撤回
> 然后对reasoning部分再调整增加min + -4096的拟合方式
>
> 射一射，什么叫做增量估算？按我的理解不就是确定的部分确定用，
> 不确定的就用增量估算？

目标终态继续为 `verified-implementation-and-commit`。
手写生产文件最多 6 个，总增删最多 120 行；测试最多 4 个文件。
自动生成文件不计入手写生产预算。保持原有 HTTP 验证、Guard 和独立审计要求。

## 2. Explicit Non-Goals

- 不实施旧方案的累计字符边界匹配、推理引用枚举或输出抵扣状态机。
- 不新增 provider 专用估算器，不改变 provider 编码、模型路由和 V2 runner。
- 不改图片、PDF、TXT、压缩摘要、tail 选择或压缩生命周期。
- 不改 85% 提示、95% 异步阈值、既有硬上限及模型容量。
- 不改数据库布局，不增加历史全文查询，不扩大 20 个校准样本的窗口。
- 不重写已发布 Git 历史，不 amend、不强推，不在独立 worktree 提交。

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| `AGENTS.md` | 包内测试及类型检查、分层依赖、生成代码规则 |
| `packages/opencode/AGENTS.md` | Effect service 与数据库责任边界 |
| `packages/opencode/test/AGENTS.md` | 真实 service 测试、显式同步信号 |
| `packages/opencode/src/session/llm/AGENTS.md` | LLM service 负责运行时选择，适配器负责 lowering |
| `packages/schema/AGENTS.md` | 可选持久字段沿用 Schema 约定 |
| `CONTEXT.md` | Session History、Provider Turn、Context Epoch、Model Tool Output |
| `docs/adr/README.md` | 当前 ADR 目录没有 Token 估算契约 |
| `.opencode/policy/first-principles-engineering.md` | 唯一主路径、批准后实施、独立验证 |
| `.opencode/templates/canonical-plan.md` | 完整正向与反向映射 |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/opencode/src/session/prompt.ts:2315,2517,2552` | 前驱选择、消息 ID 到转换块映射、实际请求拼接 | observed |
| `packages/opencode/src/token/estimate.ts:49-65,118-130` | 确认资格、已有真实用量与统计适配 | observed |
| `packages/opencode/src/session/processor.ts:1247-1275` | 唯一 prepared 计量、历史快照、硬上限入口 | observed |
| `packages/opencode/src/session/message-v2.ts:979,1268-1347` | 独立转换块、同次只读统计查询 | observed |
| `packages/opencode/src/session/llm.ts:278-307,409-435` | SDK 与 native 的不同 prepared 表示 | observed |
| `packages/opencode/src/session/llm/request.ts:140-154` | 拼接 system 与历史，保留转换块对象 | observed |
| `packages/opencode/src/provider/transform.ts:155-405` | 删除不可重放推理、明文推理转移、消息插入 | observed |
| `node_modules/ai/src/prompt/convert-to-language-model-prompt.ts:91,173` | SDK 重建消息、合并 tool 消息，数组下标不是来源身份 | observed |
| `packages/llm/src/protocols/openai-responses.ts:418-498` | native 将一条助手消息拆成多个请求项 | observed |
| `packages/core/src/util/token.ts:23-155,165-309` | 当前校准、增量算法、实际载荷的一次 JSON 计量 | observed |
| `packages/schema/src/session-message.ts:175-218` | 现有数值分项统计与生成消费者 | observed |
| `packages/core/test/util-token.test.ts` | 计量、密文与附件的现有行为测试 | observed |
| `packages/core/src/permission/reviewer.ts:153`、`session/compaction.ts:280,330,398`、`session/runner/llm.ts:512` | Core 其他生产调用没有确认前缀参数 | observed |
| `packages/opencode/src/session/processor.ts:1255` | 唯一带确认前缀的生产调用始终显式要求分项 | observed |
| `packages/opencode/test/session/processor-effect.test.ts:846-906` | prepared 估算真实 service seam | observed |
| `packages/opencode/test/session/prompt.test.ts` | HTTP mock provider、连续回合及压缩行为 |
| `packages/opencode/test/provider/transform.test.ts:3135-3199` | stateless 推理剔除与明文推理 |
| `packages/llm/test/provider/openai-responses.test.ts:1243-1297` | 原生已存引用 |

## 5. Current Behavior

V1 已加载的可见历史进入 `prompt`。当前只把最后一条助手交给 `windowInput`；
最后一次请求失败时，前一条有效确认不会被选中。

processor 在同一只读快照取最多 20 个确认样本，却又要求 `previousID`
等于最后一个数据库样本的 ID。这个条件可能拒绝明确选中的较早确认。

Core 把前一次确认输入作为基数，再估算两类字符差。
它没有“当前已确认输出在新请求中的位置”这一信息。
旧候选尝试从聚合字符数反推这个位置，导致正常多轮请求发生错误抵扣。

SDK prepared 回调收到变换后的 LanguageModel prompt；native 回调收到编译后的 provider body。
这两种表示都已经丢失 `requestMsgs[index]` 与 `blocks[index]` 的来源对应。

## 6. Supported Input Domain and Reachability

| Input | Producer / guarantee | Path | Owner | Class |
| --- | --- | --- | --- | --- |
| 正常连续工具轮 | provider usage、已有 tool result | V1 prompt → processor | Session | observed |
| 失败或中断后续跑 | 历史保留较早确认与后续残片 | 同上 | Session | observed |
| 模型或摘要窗口切换 | 现有 `windowInput` 身份检查 | 同上 | Session | contracted |
| 明文推理 | DeepSeek/Kimi reasoning text | projection → transform | Provider/Token | observed |
| 非空密文与短密文 | reasoning continuation metadata | prepared → Core visitor | Token | observed |
| native 已存引用 | opt-in V1 native 分支 | lowering → prepared | LLM | reachable |
| 历史/输出插件改写 | 已有插件 hooks | projection 与 prepared | Session/LLM | reachable |

## 7. Required Invariants

| ID | Invariant | Evidence / test seam |
| --- | --- | --- |
| I1 | 失败尝试不能遮掉同窗同模型的有效确认 | prompt 真实连续回合 |
| I2 | 已确认量复用一次；之后的输入和未确认输出估算一次 | processor/provider 回放 |
| I3 | 确认消息 ID 与所取统计属于同一条消息 | 同一 metadata 快照 |
| I4 | 明文推理按明文；每段非空密文按 `max(13,(C-4096)/b)` | Core 行为测试 |
| I5 | 校准继续使用真实同模型/同族样本，保持正、有界的倍率 | Core 现有密度 seam |
| I6 | 保留主流程、媒体预算、阈值与数据库读取预算 | 相关回归和 Guard |
| I7 | 修改不超过 6 个手写生产文件、120 行总增删 | 相对固定 HEAD 的真实 diff |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owner | Proof |
| --- | --- | --- | --- |
| I1 | 把历史查找改成只检查 `lastAssistant` | prompt | `13df3939aa` 与父提交的差异 |
| I3 | 用数据库最新条目代替已选 ID | processor | `previousID === metadata.history.at(-1)?.info.id` |
| I2 | 旧候选在 lowering 后用字符总量猜消息边界 | 旧候选设计 | 引用-only 历史可以有相同的零累计字符 |
| I4 | 当前密文全长除倍率，未分离固定开销 | Core | 短密文与长密文的独立期望 |

已执行的旧探针证明最后一条失败会丢掉基数；旧候选的三轮引用样例产生 105026。
修正引用列表能把该样例改为 104010，但仍依赖错误的边界推断。
这些结果只用于否定旧设计，不作为新方案通过的证据。

新反馈实验已在 `D:/Temp/opencode` 执行，见第 18 节。
直接编译当前源码及候选源码，执行实际 Core 算法、前驱选择片段和 LLM 回调片段；
LLM 片段调用仓库实际 `ProviderTransform.message`。

## 9. Responsibility and Seam

| Concern | Owner | Existing seam |
| --- | --- | --- |
| 选择有效确认及界定新增消息 | Session prompt | 已有可见历史、消息 ID、独立转换块 |
| 已准备载荷计量与统一硬上限 | processor/Core | 既有 `onRequestPrepared` |
| 明密文倍率及媒体分类 | Core Token | 既有计量与校准函数 |
| provider 变换与运行时表示 | LLM | 既有 prepare/transform/lowering |
| 数值统计持久化 | Session message Schema | 既有 inputBreakdown |

## 10. Single Primary-Path Design

1. 撤回只看最后一条助手的选择方式，在当前可见历史中恢复有效确认的查找；
   保留已经存在的模型、provider、agent 和摘要身份规则。
2. 统计沿既有查询按明确选中的 ID 配对，不新增数据库查询。
3. 用所选 ID 在 `requestMsgs` 定位对应的 `blocks`，取该块最后一个 assistant
   ModelMessage 对象，作为请求内的 `confirmed` 引用。
   全历史改写 hook 存在时不声明原确认前缀；沿用 prompt 原有的插件列表检查。
   此引用不写数据库，也不发给 provider。
4. LLM 沿原 prepared 回调同时交付本次 prepare 的来源帧，类型只暴露已有
   `Prepared` 的 `messages` 与 `messageTransformOptions`，不复制消息或读取更多历史。
   SDK/native 共用一个转发 callback；processor 只接收与本次 body 对应的来源帧。
   prepare 原样保留历史块对象，故在本次 `prepared.messages` 中用对象身份定位引用，
   其后的 suffix 是尚未确认的输入。这样会包含所选工具调用的结果、后续用户输入、
   中断残片，以及本次 Astra 重投影加入的更新。
   不在 SDK/native 重建后的数组中按下标或字符寻找原消息。
5. 删除整块 JSON 和非空文本比较。给既有 `ProviderTransform.message` 增加可选
   `onDiscard?: () => false`，传入其内部 normalizer。只有原本就会删除 reasoning
   的过滤位置才调用它；回调返回 false，未传时返回 undefined，原过滤结果不变。
   processor 的局部确认操作对已选块运行既有转换，若真正丢弃 reasoning，回调把本次输出确认置为 false。
   该布尔值只在本次请求内存在。Kimi/DeepSeek 移动字段、工具占位、itemId 剥离
   都不是丢弃 reasoning，不会清除输出确认；空摘要 reasoning 被删除也能准确通知。
   processor 在自己的 Effect 上下文读取完成 hook，作为局部确认操作的布尔参数；
   完成 hook 改写时同样只重估输出，输入确认始终保留。不再跨 prompt/LLM 传递输出状态。
   复用同一个 `ProviderTransform.message` 变换短 suffix；输出确认可用时从所选块之后开始，
   输出需重估时从所选块开始。只处理副本，不改实际请求或稳定前缀。
   选择、输出复用与统计配对在 processor 的一个局部操作内完成，不再生成跨模块 tail 状态对象。
6. processor 在原 metadata 快照中按 `previousID` 找到同条热确认及分项。
   交给 Core 的临时对象是该确认样本加 `total`、`overhead` 和 `tail`。
   输出确认可用时，`total = input + cache.read + cache.write + output + reasoning`；
   否则 `total = input + cache.read + cache.write`，输出内容已经包含在 `tail` 中。
   `overhead = bodyChars - inputBreakdown.messages.total`。
   缺少热确认或旧记录没有分项时保留现有全量计量的定义域，不增加恢复查询。
7. 原 `estimateRequest` 保留 visitor 及既有名称，内部始终返回已计算的完整分项。
   四行 `requestEstimate` 通过原导出名称提供入口，唯一职责是按 `sections`
   保留原有对外返回形状；它不决定是否采用确认量。
   原 `inputTokens` 检查既有未裁剪条件后，把已收窄的原始前驱传入泛型回调。
   增量回调直接复用内部详细计量函数处理短 suffix，不传前驱，因此不会递归处理确认前缀。
   完整请求只序列化一次；校准倍率沿参数传入，不重复拟合。
   不使用非空断言、空值增量或 `?? full`。省略分项只影响返回字段，确认量照常复用。
   当前非消息开销、旧非消息开销、suffix 非消息开销必须配对，避免重复计算系统更新：

   `estimate = total + suffix.input + (full.overhead - previous.overhead - suffix.overhead) / textRatio`

   最终沿原规则取整、限制非负。完整 body 的原始字符与分项照常持久化，后续真实回执
   仍校准完整请求。保留原有明文/密文未缩减的适用条件；裁剪后全量计量。
8. 每个明确且非空的密文值单独执行 `max(13, (C-4096)/b)`。
   `encrypted` 继续保留原始字符数；新增可选 `encryptedFit: { chars, floor }`：
   在所有允许倍率 `[2,32]` 下必为下限的段进入 `floor`，其余段的 `C-4096` 进入 `chars`。
   可变字符累加 `(C-4096)*Number(C-4096 > 26)`，
   固定项累加 `13*Number(C-4096 <= 26)`，不改变逐段估算公式。
   私有 `calibrationSample` 将这两个数字换算为扣除固定下限后的坐标，
   后面的平方项累加与最近点缩放复用原公式，不复制另一套拟合逻辑。
   密文逆倍率限制在 `[1/32,1/2]` 后重算明文系数，继续保留原密度范围及最近点缩放。
   该校准是近似；每次估算的逐段下限计算是准确的。旧含密文样本缺少新特征时不混入新拟合，
   但仍可用于复用真实确认量。现有 `/4`、首轮 `/4.5`、密文 `/16` 默认值保持不变。

9. 查找与确认对象构造分别留在 prompt 的局部 `windowInput`、`confirmedInput`；
   processor 的局部 `confirmedInput` 配对热确认与分项，移除类型已保证非空的 `selected?.`。
   LLM 的 prepared callback 仅转发 body 与当前来源帧，两个运行时交付同一个 callback。
   normalizer 复用局部 `keep(retained)` 发出删除通知，四个原过滤点不复制通知判断。
   这些局部操作承载既有责任，不新增状态、查询、过滤条件或备用估算路径。

本次隔离候选完整源码在 `D:/Temp/opencode/token-restart-r6-prepared-candidate.json`，
生成脚本为 `D:/Temp/opencode/token-restart-r6-prepared-build.ts`。它是本节算法和预算的可执行证据，
不能替代本 canonical plan，也不能在批准后未经 revision 修改行为。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Disposition |
| --- | --- | --- |
| 有确认用量时估新增部分 | primary contract | 一条明确来源的主路径 |
| 首轮或不兼容窗口没有确认量 | 既有定义域分支 | 沿用明密文及媒体估算 |
| Core 未请求分项 | 既有 API 返回模式 | 内部仍完整计量并复用有效确认，只省略对外分项字段 |
| 同模型不足时使用同族校准 | 已发布行为 | 保留 |
| SDK/native | 既有运行时适配 | 不新增估算算法 |
| 旧字符匹配、引用抵扣及标志组合 | 被撤销的候选 | 整体删除，不实施 |

## 12. Workaround Deletion and Replacement

| Removed design | Replacement |
| --- | --- |
| `outputChars`、`replayStart/replayEnd` | 来源明确的确认/新增分界 |
| `replayFlat`、`referenceChars`、引用列表枚举 | 不从 provider JSON 推断原消息身份 |
| `outputReplayable` 持久化标记 | 不为候选匹配算法增加持久状态 |
| 最后助手与最新统计绑定 | 恢复历史查找并按所选 ID 配对 |
| 逐轮追加兼容补丁的方案正文 | 当前这一个完整 R1 |

## 13. Forward Traceability

| Requirement | Path | Planned change | Test |
| --- | --- | --- | --- |
| I1/I3 | prompt → metadata snapshot | 恢复查找、按 ID 配对 | 中断后选择较早确认 |
| I2 | source projection → prepared | 在来源层界定已知/未知 | 连续工具轮、残片及已存引用 |
| I4/I5 | visitor → bounded calibration | 分离固定开销及短段下限 | 两段密文、明文推理、倍率学习 |
| I6/I7 | 原压缩消费者及 diff | 保持阈值、读取和预算 | HTTP、Guard、真实 diff |

## 14. Reverse Traceability

| Concept | Requirement | Why existing logic is insufficient |
| --- | --- | --- |
| 恢复历史查找 | I1 | 单条参数已丢失有效前驱 |
| 按已选 ID 配对 | I3 | 最新快照并不总是已选消息 |
| 来源层确认/新增分界 | I2 | prepared JSON 没有来源身份 |
| 每段密文固定开销与下限 | I4 | 全长除倍率误算固定开销 |
| 最小数值校准分项 | I5 | 原始密文总长无法表达逐段固定开销 |
| 原计量函数及原输入估算 helper | I2/I6 | 直接复用一次计量与未裁剪判断；短 suffix 不带前驱，不复制 visitor |
| 对外返回形状适配 | I2/I6 | 既有 API 可省略分项，内部增量始终需要已有分项；四行入口只决定输出字段 |
| 私有校准坐标换算 | I4/I5 | 真实确认量仍需原始字符，拟合独立使用扣除固定项的数值坐标 |
| 调用点的局部确认操作 | I1/I2/I3 | 明确查找、来源映射与快照配对的责任，保留已有收窄条件 |
| 既有 prepared 回调的来源帧 | I2 | body 已丢失来源身份，已有 Prepared 仍保留；复用同次帧，不新增历史读取 |
| 原 normalizer 的丢弃通知 | I2 | 只有丢弃的 owner 知道空摘要 reasoning 真正被移除；下游不再猜测文本或字段 |

其他生产概念默认删除。隔离实现若必须突破预算，则放弃该实现并收敛方案。

## 15. File-Level Change Plan

| File | Responsibility | Added / deleted |
| --- | --- | --- |
| `packages/core/src/util/token.ts` | 复用内部详细计量和输入估算，入口只保留返回形状 | +43 / -16 |
| `packages/schema/src/session-message.ts` | 可选数值特征 `encryptedFit` | +3 / -0 |
| `packages/opencode/src/session/prompt.ts` | 恢复前驱，沿原插件检查交付来源对象 | +14 / -2 |
| `packages/opencode/src/session/llm.ts` | 同次 prepared 回调只转发 body 与已有来源帧 | +7 / -4 |
| `packages/opencode/src/session/processor.ts` | 原快照按 ID 配对，同一局部操作构造确认总量与 suffix | +15 / -2 |
| `packages/opencode/src/provider/transform.ts` | 原 reasoning 删除位置复用可选通知，过滤结果不变 | +8 / -6 |

`packages/opencode/src/token/estimate.ts` 保留原实现。
不改 message-v2 查询或运行时 lowering。Schema 改动沿原生成链生成消费者。

测试只修改现有的 `packages/core/test/util-token.test.ts`、
`packages/opencode/test/session/processor-effect.test.ts`，各新增一个回归用例，
同一用例内使用表格覆盖原始症状及密文边界；prompt 的已有压缩用例原样回归。
实施回归还需更新 `packages/opencode/test/token/estimate.test.ts` 的已有密度样本，
补充同一 `encryptedFit` 字段和扣除固定开销后的确认量，不新增用例。
Provider transform、native 引用和 HTTP 用例运行原有测试，不为中间方案另建永久测试。

## 16. TDD Behavior Slices

| Order | Red | Green / regression |
| --- | --- | --- |
| 1 | 最后一次失败使基数消失 | 恢复较早有效确认，下一请求不会凭空跳到全量默认估计 |
| 2 | 对已确认输出重复估算 | 同一确认只计一次，工具结果及未确认残片单独增加 |
| 3 | 密文按总长线性估计 | 每段固定开销、短段下限、有界密度学习 |

最多修改 4 个现有测试文件，优先调整现有用例，新增独立用例不超过 2 个。
只检验当前实施前基线的缺陷，不保留专门针对已丢弃中间设计的永久断言。

## 17. Comments

沿用既有注释，其余由类型、名称和行为测试说明。
不添加任务历史、审计轮次或为额外分支辩护的注释。

## 18. Verification

送审前已执行：

| Command | Working directory | Result |
| --- | --- | --- |
| `bun D:/Temp/opencode/token-restart-r3-build.ts` | 仓库根 | 6 文件、总增删 120；仓库 `sizeFindings` 返回空 hits/budget |
| `bun D:/Temp/opencode/token-restart-probe.ts baseline --r2 --performance` | `packages/opencode` | 14 个既有输入检查中 12 fail、2 pass，包含原中断症状；固定 baseline 未改变 |
| `bun D:/Temp/opencode/token-restart-probe.ts candidate --r3` | `packages/opencode` | 28 pass，0 fail；使用候选 normalizer，编译全部候选 TS |
| `bun D:/Temp/opencode/token-restart-type-probe.ts` | `packages/opencode` | 只读编译器 overlay 检查 6 个源文件，baseline 0、candidate 0 个语义错误 |
| `bun test test/util-token.test.ts` | `packages/core` | 当前基线 11 pass，159 assertions |
| `bun D:/Temp/opencode/token-restart-r4c-build.ts` | 仓库根 | 6 文件、+91/-29=120；size hits/budget 为空；单函数复杂度无新增超限 |
| `bun D:/Temp/opencode/token-restart-probe.ts candidate --r4 --performance` | 仓库根 | 28 pass；800K 字符中位 0.1462ms、P95 0.2668ms |
| `bun D:/Temp/opencode/token-restart-type-probe.ts --r4` | 仓库根 | 六文件语义 overlay：baseline 0、candidate 0、新增错误 0 |
| `bun D:/Temp/opencode/token-restart-r5-min-build.ts` | 仓库根 | 6 文件、+91/-29=120；size hits/budget 为空；单函数复杂度无新增超限 |
| `bun D:/Temp/opencode/token-restart-probe.ts candidate --r5 --performance` | `packages/opencode` | 28 pass；800K 字符中位 0.1303ms、P95 0.2496ms |
| `bun D:/Temp/opencode/token-restart-type-probe.ts --r5` | `packages/opencode` | 六文件语义 overlay：baseline 0、candidate 0、新增错误 0 |
| `bun D:/Temp/opencode/token-restart-probe.ts candidate --r5` | `packages/opencode` | 新增无分项回放检出 B-04，28 pass、1 fail，错误输入 2348 |
| `bun D:/Temp/opencode/token-restart-r6-prepared-build.ts` | 仓库根 | 6 文件、+90/-30=120；size hits/budget 为空；单函数复杂度无新增超限 |
| `bun D:/Temp/opencode/token-restart-probe.ts candidate --r6 --performance` | `packages/opencode` | 29 pass；包含无分项确认与返回形状；中位 0.2118ms、P95 0.4390ms |
| `bun D:/Temp/opencode/token-restart-type-probe.ts --r6` | `packages/opencode` | 六文件语义 overlay：baseline 0、candidate 0、新增错误 0 |

隔离检查覆盖：Abort/APIError/未发送助手；真实确认加新工具；只新增工具字符；
历史引用与当前引用分开；6 组每段密文边界；正有界校准；系统更新只计一次；
来源相同文本不混淆；无害 itemId 剥离；删除的已知/未知推理；
prepare 后追加的上下文更新；实际 Effect 插件列表读取；Kimi 可读推理移动；
compatible 纯工具占位；输出需重新估算时仍保留输入边界。
还覆盖：空摘要被删除、多段 Kimi 推理合并，以及 Anthropic、Bedrock、compatible
原有 reasoning 丢弃路径的实际通知。类型 overlay 先发现摘要变量遮蔽 service，
已改名为 `lastSummary`；来源块回调添加必要的 `ModelMessage` 参数类型。

800K 字符同输入微测各跑 100 次、前 20 次预热。基线中位 0.0992ms、P95 1.0068ms；
R2 候选中位 0.1920ms、P95 0.3540ms。该结果只说明隔离估算的绝对成本，不能替代整体基准。
真实 LLM、类型、生成、HTTP 与完整 Guard 必须在实施后执行。

批准后按顺序执行：

| Command | Working directory | Purpose |
| --- | --- | --- |
| `bun test test/util-token.test.ts` | `packages/core` | 算法与原计量行为 |
| `bun test test/session/processor-effect.test.ts` | `packages/opencode` | prepared 与确认量 |
| `bun test test/session/prompt.test.ts` | `packages/opencode` | 连续回合与压缩 |
| `bun test test/server/httpapi-session.test.ts test/server/httpapi-event.test.ts test/server/httpapi-promptasync-context.test.ts` | `packages/opencode` | API 行为 |
| `bun typecheck` | `packages/core`、`schema`、`opencode`、`tui`、`client`、`sdk/js` | 类型及生成消费者 |
| `bun ./script/generate.ts` | 仓库根 | 生成消费者 |
| `bun script/guard/check.ts . --files <本任务实际文件逗号列表>` | 仓库根 | 正式规则检查 |
| `bun script/guard/gate.ts stop --files <本任务实际文件逗号列表>` | 仓库根 | 正式选测与门禁 |

实施记录须填写实际命令和结果，不能用此表代替执行证据。

## 19. Diff Budget

| Metric | Hard limit |
| --- | --- |
| 手写生产文件 | 6 |
| 生产增行 + 删行 | 120 |
| 测试文件 | 4 |
| 新增独立测试用例 | 2 |
| 自动生成文件 | 依现有生成链，不计手写预算 |

当前可执行候选：6 文件，+90/-30，总计 120。仓库现行行长与体量规则通过。
保持自然行长；后续如需更多行，先删减或调整该方案，不能超过上限。

## 20. Real Risks and Open Decisions

其他任务的 Context Epoch 修改先在 `10628cc1d0` 单独提交，最终并行修订为 `e856c06acf`。
固定任务基线仍为 `b3ea208e71`；本任务保留并行提交，不把它计入本任务差异或重写历史。
实施及提交仍核对归属，同路径混改不能整文件夹带提交。

### Open Decisions Requiring the User

无产品问题需要用户补充。当前隔离方案可执行性由本任务继续验证。

### Follow-up

TUI 中固定 `/16` 的显示分配保持现状，独立于本次前驱和主请求估算。

### Rejected Speculation

不因任意未来 provider 形状扩展估算协议；现有两条运行时与已证实的变换属于验证范围。
不引入更多版本、迁移、启发式匹配或配置开关。

## 21. Audit Contract

已完成本阶段隔离验证、预算和映射，设置 `audit-required`。
审计覆盖本文件完整需求与实际候选；由独立 `adversarial-auditor` 读取审计材料。
按用户重新从 R1 记录的要求开启本周期；不把旧八轮耗尽作为本周期阻塞理由。
每轮适用当前 policy，候选有缺陷时优先删除或收敛设计，保持 6 文件/120 行硬约束。

## 22. Revision Delta and Plan Audit Record

R1：按用户明确要求整体重写；撤销旧字符匹配方案。当前候选和验证见第 10、15、18 节。

| Revision | Changed sections | Finding resolution | Concepts removed or changed |
| --- | --- | --- | --- |
| R2 | 10、14、15、18、19 | B-01 复用已经 yield 的插件列表；B-02 删除整块 JSON 门槛，输出不可复用时保留输入确认 | 删除整块 JSON 比较；归一化校准坐标后复用原累加公式；未增加文件或持久化字段 |
| R3 | 10、14、15、17、18、19 | B-03 撤销非空文本推断，由原过滤位置通知真实丢弃 | 删除文本收集/排序 helper；增加 normalizer 可选通知；修正 service 变量遮蔽和必要参数类型 |
| R4 | 10、14、15、18、19、23 | 正式 Guard 的新增复杂度与冗余可空判断 | 撤回大函数包装，复用原计量函数和 inputTokens；校准坐标、确认选择及通知在既有 owner 内收敛；不新增生产文件、用例或行为分支 |
| R5 | 10、14、18、23 | 消除候选中的非空断言 | 私有回调接收已收窄的前驱；按现有 API 的分项可用性计算增量；完整保留输入、可复用输出及实际删除通知；预算保持 120 |
| R6 | 10、11、14、15、18、19、20、23 | B-04 删除空增量和全量兜底 | 内部始终详细计量，外部入口仅保留返回形状；确认与输出状态在 processor 内闭合，LLM 只交付已有来源帧；无断言，预算仍为 120 |

| Round | Revision | Full scope | Result | Reference |
| --- | --- | --- | --- | --- |
| 1 | R1 | yes | BLOCK | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |
| 2 | R2 | yes | BLOCK | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |
| 3 | R3 | yes | APPROVE | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |
| 4 | R4 | yes | APPROVE | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |
| 5 | R5 | yes | BLOCK | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |
| 6 | R6 | yes | APPROVE | `ses_d3d7ffc37ffeNLXXU1dB3LD9l1` |

### R1 Independent Verdict

## Blocking findings

### B-01 候选把 Effect 当作数组调用，普通请求会在发送前失败

- **Violated invariant:** I6 保持主流程；第 18 节“候选可执行”的送审前提。
- **Evidence class:** reachable
- **Producer and execution path:** 普通会话没有消息改写 hook 时，`hasMessageTransform` 为 false；构造 `handle.process(...)` 参数时执行 `plugin.list().some(...)`。
- **Source evidence:** `packages/opencode/src/plugin/index.ts:58` 明确声明 `list()` 返回 `Effect.Effect<Hooks[]>`，实现位于同文件 `:450`。现有正确调用在 `packages/opencode/src/session/prompt.ts:2356`，先取得 Effect 的结果再调用 `.some()`。候选 `D:/Temp/opencode/token-restart-2-after.ts:2574` 直接对 Effect 调用 `.some()`。
- **Canonical-plan evidence:** 第 10 节第 3 项、第 15 节 prompt 改动，以及第 18 节候选验证结论。
- **Responsibility owner:** Session prompt 的 Effect 服务调用。
- **Concrete behavioral consequence:** 普通请求在进入 processor/provider 前触发 `TypeError`；类型检查也应拒绝该调用。此处即使没有选中确认消息，也会求值。当前探针只抽取前驱选择片段，没有覆盖这个新增调用点。
- **Pre-R1 baseline behavior on the same path:** 基线通过 `yield* plugin.list()` 读取 hook 列表，普通请求能继续执行。
- **Minimal correction direction:** 在现有 Effect 上下文取得并复用 hook 列表，用真实 prompt 调用验证请求能进入 provider，保持现有文件与行数预算。

### B-02 合法的推理字段转换会丢弃全部确认量，核心要求仍未实现

- **Violated invariant:** I2，以及用户要求“确定的部分确定用，不确定的就用增量估算”。
- **Evidence class:** reachable
- **Producer and execution path:** Kimi/DeepSeek 的正常助手输出包含可见 reasoning；`ProviderTransform.message` 将其从 `content` 移入消息级 `providerOptions.openaiCompatible.reasoning_content`。候选比较变换前后的整个消息 JSON，并忽略 `providerOptions`，因此把这次保留原文的转换判为不一致，传出 `tail: undefined`；processor 随后放弃 `previous`，Core 对整个请求重新估算。
- **Source evidence:**
  - 正常字段转换：`packages/opencode/src/provider/transform.ts:379-405`。
  - 现有行为测试明确证明推理原文仍被保留：`packages/opencode/test/provider/transform.test.ts:3132-3153`。
  - 候选相等性门槛：`D:/Temp/opencode/token-restart-3-after.ts:280-286`。
  - `tail` 缺失便不交付确认基数：`D:/Temp/opencode/token-restart-build.ts:108-112`。
  - Core 没有 `previous` 时使用全量计量结果：`D:/Temp/opencode/token-restart-0-after.ts:156-169`。
- **Canonical-plan evidence:** 第 6 节明确包含 DeepSeek/Kimi 明文推理；第 10 节第 5—7 项；第 13 节 I2 映射。
- **Responsibility owner:** LLM 的来源边界判定与 Token 的确认量复用接口。
- **Concrete behavioral consequence:** 在已获得有效确认的正常推理续轮中，方案仍重新估算已确认历史。即使无法直接复用某段输出，其之前的有效输入确认也被一起丢弃。另一个现成触发点是 compatible provider 为纯工具调用补入空格，见 `provider/transform.ts:248-255`。
- **Pre-R1 baseline behavior on the same path:** 对 `encrypted = 0` 的明文路径，基线也会全量估算，因为 `inputTokens` 要求 `prior.encrypted` 为真，见 `packages/core/src/util/token.ts:140-145`。本项属于本次明确要求尚未解决，不能作为范围外旧问题放行。
- **Minimal correction direction:** 撤掉“整块 JSON 相等才保留全部确认”的门槛，在现有确认加增量路径保留有效输入确认，并计量变换后的新增内容，不扩展 provider 特判。

## Non-blocking findings

无额外非阻塞发现。

已用只读 `git diff --no-index --numstat` 核实隔离候选预算：**5 个生产文件，+84/-36，共 120 行**，与方案记录一致。

## Follow-up

TUI 固定 `/16` 的既有显示近似位于 `packages/tui/src/util/token-accounting.ts:349-350`。本轮不据此增加显示层改造或新方案不变量。

## Rejected speculation

未把任意未来 provider 形状、额外恢复查询、迁移或配置开关列为必要工作。B-02 使用的是仓库已有转换及其行为测试。

## Requirement and traceability coverage

| 要求 | 审计结论 |
|---|---|
| 恢复查找较早有效确认 | 查找方向与回归来源相符；实际 prompt 集成受 B-01 阻断 |
| 按所选 ID 配对统计 | 候选在原 metadata 快照内按 ID 选择，未增加查询 |
| 确认部分复用、未知部分增量估算 | **B-02 未满足** |
| 每段密文固定扣除与下限 | 已审查逐段计算、数值特征及校准消费者；未发现独立阻塞项 |
| 保持媒体、阈值与持久化边界 | 未修改相应策略；Core 其他调用者也纳入检查 |
| 生产 ≤6 文件、≤120 行；测试 ≤4 文件 | 生产候选满足；方案列出 3 个测试文件 |
| TDD、HTTP、类型、Guard、独立实现审计后提交 | 顺序已记录；尚未进入实施阶段 |

本轮独立核查了五文件候选、回归提交、调用链及相关测试源码。**未独立执行 Bun 探针、HTTP、类型检查或 Guard**；第 18 节的执行记录未作为独立通过证据。

## Primary-path and fallback verdict

前驱选择与按 ID 配对属于现有路径内的收敛。B-02 的相等性门槛却让合法转换重新触发全量估算，未保持用户要求的确认量复用语义，当前主路径不能放行。

## Release verdict

**BLOCK — `docs/plans/token-confirmed-replay.md`，R1。**

修订须解决 B-01、B-02，继续遵守 **6 文件 / 120 行**上限，并对新 revision 进行完整范围复审。当前版本不批准实施或提交。

### R2 Independent Verdict

## Blocking findings

### B-03 非空文本比较会把已删除的推理计入确认输出

- **Violated invariant:** I2“已确认量复用一次”；I6 保持真实请求的上下文预检语义。
- **Evidence class:** reachable
- **Producer and execution path:** Responses 返回带 `itemId`、空摘要、无加密续接内容的 reasoning，同时返回正常正文和成功 usage。该 reasoning 可以被保存，助手也能成为有效确认点。下一次 stateless 请求会删除这段 reasoning，但 R2 只比较非空文本：删除前后都只剩相同正文参与比较，因而错误地设置 `output = true`。
- **Source evidence:**
  - SDK 明确接受缺失或空值的 `encrypted_content`：`node_modules/@ai-sdk/openai/src/responses/openai-responses-api.ts:543-545,684-688`。
  - SDK 为 reasoning 生成 start/end 及 `itemId` 元数据：`node_modules/@ai-sdk/openai/src/responses/openai-responses-language-model.ts:1343-1357,1774-1783`。
  - processor 保存空文本 reasoning，并根据成功 usage 标记确认：`packages/opencode/src/session/processor.ts:753-762,913-917`；确认资格没有排除这种内容，见 `packages/opencode/src/token/estimate.ts:49-65`。
  - stateless 转换删除无加密内容的 reasoning：`packages/opencode/src/provider/transform.ts:261-279`。
  - R2 比较器忽略空文本，随后把全部输出及 reasoning tokens 加回基数：`D:/Temp/opencode/token-restart-r2-3-after.ts:279-295`、`D:/Temp/opencode/token-restart-r2-4-after.ts:1260-1263`。
- **Canonical-plan evidence:** 第 10 节第 5 项以非空文本集合判断输出是否保留，第 6 项据此复用全部 `output + reasoning`。
- **Responsibility owner:** LLM 输出重放判定与 processor 的确认基数构造。
- **Concrete behavioral consequence:** 已从实际请求删除的 reasoning 仍按整段真实输出用量计入下一次输入估算，可能提前触发硬上限预检和压缩。现有新增探针使用非空 `"summary"`，覆盖不到这个分支。
- **Pre-R1 baseline behavior on the same path:** 该路径没有密文，基线 `inputTokens` 不复用前驱，而是计量转换后的实际载荷；被删除的 reasoning 不会作为上一轮输出总量额外加回，见 `packages/core/src/util/token.ts:140-145`。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 撤掉“非空文本相同即可复用整段输出”的推断，保留输入确认，并让已有重放转换路径决定哪些输出需要重估，优先删除启发式而不是继续扩充匹配字段。

## Non-blocking findings

- **R1 B-01 已解决。** R2 在 Effect 上下文读取一次插件列表，两个检查复用该结果。
- **R1 B-02 所列场景已解决。** Kimi 推理字段移动、compatible 工具占位，以及输出重估时保留输入确认，均有对应改动；新比较器引入的问题单列为 B-03。
- 隔离候选的原始前后文件差异为 **5 个生产文件，+87/-32，共 119 行**。本轮工作树中，processor 的既有回调被展开成多行；实施时应保留该无关格式变化，避免直接覆盖候选整文件。

## Follow-up

R1 记录的 TUI 固定 `/16` 显示近似继续作为范围外既有项，不加入本次修复。

## Rejected speculation

未要求增加任意 provider 字段枚举、历史恢复查询、配置开关或持久化状态。B-03 使用现有 SDK 接受的响应、实际持久化路径和现有 stateless 转换建立可达性。

## Requirement and traceability coverage

| 要求 | R2 审计结论 |
|---|---|
| 恢复较早有效确认 | 查找及模型、agent、摘要身份限制保留 |
| 所选 ID 与统计配对 | 原 metadata 快照内按 ID 选择，未增加查询 |
| 确认部分复用、未知部分增量估算 | 输入确认保留得到改善；输出复用受 B-03 阻断 |
| 密文逐段下限与 `-4096` 拟合 | 检查了坐标归一化、原拟合公式复用及逐段计量，未发现新增阻塞项 |
| 媒体、阈值、读取与持久化边界 | 对应主路径和消费者已复核 |
| 文件及行数限制 | 隔离候选满足；测试仍计划修改 3 个文件 |
| TDD、HTTP、类型、Guard、实现审计及提交 | 流程保留，尚未进入实施阶段 |

本轮覆盖 R2 全文、五个候选文件、R1→R2 差异及受影响调用链。验证使用只读源码和 git 检查；未独立运行 Bun 探针、HTTP、类型检查或 Guard。

## Primary-path and fallback verdict

R2 将输入确认与输出重估分开，修正了上一轮的整段退回全量估算问题。但非空文本比较仍不足以证明整段输出已重放，当前确认基数可能包含实际请求中不存在的推理，主路径尚不能放行。

## Release verdict

**BLOCK — `docs/plans/token-confirmed-replay.md`，R2。**

B-03 解决前不批准实施。下一修订继续保持 **6 文件 / 120 行**上限，并进行完整范围复审。

### R3 Independent Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

此前三个阻塞项均已解决：

- **B-01：** R3 在 Effect 上下文读取并复用插件列表，消除了直接对 Effect 调用 `.some()` 的错误。
- **B-02：** 合法的推理字段移动与工具占位不再丢弃输入确认；需要重估输出时，输入确认仍保留。
- **B-03：** 删除了非空文本比较，由原 normalizer 的实际删除位置通知调用方。空摘要 reasoning 被删除时，也会重估输出。

## Follow-up

TUI 固定 `/16` 的既有显示近似继续作为范围外事项，本次不增加显示层修改。

## Rejected speculation

未要求增加 provider 字段枚举、额外历史查询、迁移、配置开关或持久化重放标记。新增删除通知位于实际执行删除的 owner，未复制另一套过滤算法。

## Requirement and traceability coverage

| 要求 | R3 审计结果 |
|---|---|
| 恢复较早有效确认 | 在已有可见历史中查找，保留模型、provider、agent 和摘要身份限制 |
| 确认 ID 与统计配对 | 在原 metadata 快照内按所选 ID 配对，未增加查询 |
| 确认部分复用、未知部分增量估算 | 输入确认、可复用输出和新增部分具有明确边界 |
| 明文推理及密文拟合 | 保留明文计量；逐段执行下限与 `-4096`，复用既有校准公式 |
| 媒体、阈值与持久化边界 | 保留现有策略和消费者 |
| 文件与行数限制 | 独立核实：**6 个生产文件，+84/-36，共 120 行**；计划修改 3 个测试文件 |
| 后续验证与提交 | TDD、HTTP、类型、生成、Guard、独立实现审计及当前分支提交均保留 |

本轮覆盖原始完整要求、R3 全文、六个候选文件、R2→R3 差异及受影响调用链，并独立执行：

- `token-restart-probe.ts candidate --r3`：**28 项通过，0 失败**。
- `token-restart-type-probe.ts`：**baseline 0、candidate 0、新增语义错误 0**。

## Primary-path and fallback verdict

通过。确认与增量仍由同一计量路径处理；reasoning 删除通知只决定输出是否需要重估，不再因输出变化放弃有效输入确认。首轮、无兼容确认及既有裁剪条件保留原定义域分支，未新增失败后的替代成功路径。

## Code quality verdict

候选的结构与责任划分通过方案级审查：删除了文本收集、排序和比较逻辑；新增接口只报告原过滤行为，未引入新依赖、持久化状态或重复估算器。最终代码质量仍须由实施后的实际差异与完整验证确认。

## Release verdict

**APPROVE — `docs/plans/token-confirmed-replay.md`，R3，完整范围方案审计通过。**

批准仅适用于这一版方案。实施后仍须完成规定的 TDD、HTTP、类型、生成和 Guard 验证，以及独立实现审计，之后才能提交。

### R4 Independent Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。B-01、B-02、B-03 在 R4 中继续保持解决。

R3 的正式 Guard 失败记录已保留；R4 应用后仍须重新通过正式 Guard，旧测试结果不能代替这一验证。

## Follow-up

TUI 固定 `/16` 的既有显示近似继续留在本次范围之外。

## Rejected speculation

未要求增加新的 provider 特判、历史查询、配置开关或持久化状态。R4 的局部函数承载原有选择、配对、校准及删除通知责任，未增加过滤条件或备用估算路径。

## Requirement and traceability coverage

| 要求 | R4 审计结果 |
|---|---|
| 恢复较早有效确认 | 保留历史查找及模型、provider、agent、摘要身份限制 |
| 确认 ID 与统计配对 | 在原 metadata 快照内按所选 ID 配对 |
| 确认部分复用、未知部分增量估算 | 保留明确来源边界；短 suffix 不携带前驱，递归计量会终止 |
| 明文推理及密文拟合 | 明文计量保留；逐段下限、`-4096` 和校准坐标换算保持原定语义 |
| 保持媒体、阈值和读取预算 | 对应策略未改变 |
| 文件与行数限制 | 独立核实：**6 个生产文件，+91/-29，共 120 行**；测试修改 2 个文件 |
| 后续验证与提交 | TDD、HTTP、类型、生成、Guard、独立实现审计及当前分支提交要求完整保留 |

本轮覆盖原始完整要求、R4 全文、六文件候选、R3→R4 差异、保留的回归测试及受影响调用链。

独立复验结果：

- 行为探针：**28 项通过，0 失败**。
- 六文件语义 overlay：**baseline 0、candidate 0、新增错误 0**。
- 800K 字符隔离微测：中位 **0.1835ms**，P95 **0.2487ms**。该结果仅覆盖隔离估算成本。

## Primary-path and fallback verdict

通过。R4 撤掉新增的大函数包装，复用原 `estimateRequest` 和 `inputTokens`；完整请求与短 suffix 使用同一计量实现。

确认资格检查、输出删除通知和无前驱分支维持既有合同，未新增失败后的替代成功路径，也未恢复文本指纹或字符边界猜测。

## Code quality verdict

方案级通过。校准坐标换算、确认选择与快照配对留在各自 owner；normalizer 复用同一个删除通知操作。候选未增加生产文件、依赖、查询或持久化状态。

实际应用后的完整 Guard 与独立实现审计仍是发布硬门槛。

## Release verdict

**APPROVE — `docs/plans/token-confirmed-replay.md`，R4，完整范围方案审计通过。**

批准仅适用于 R4。当前工作树尚未获得实现审计放行；完成 R4 实施、规定验证和独立实现审计后，才能按原始 GOAL 在当前分支提交。

### R5 Independent Verdict

## Blocking findings

### B-04 省略分项输出会丢弃有效确认，新增全量兜底

- **Violated invariant:** I2“已确认量复用一次”；分项输出只影响返回形状的既有 API 合同；禁止新增备用成功路径。
- **Evidence class:** contracted
- **Producer and execution path:** Core 导出的 `estimateRequest(body, history, undefined, ratio, previous)` 接受有效前驱。前驱通过未裁剪检查后，R5 使用相同的 `sections = undefined` 计量 suffix，随后因返回值没有 `inputBreakdown` 而返回 `undefined`；`inputTokens` 再通过 `?? full` 丢弃确认量，返回全量估算。
- **Source evidence:**
  - Core 导出该接口：`packages/core/package.json:18-23`。
  - 新增的默认成功路径：`D:/Temp/opencode/token-restart-r5-min-0-after.ts:148-153`。
  - 分项缺失导致增量计算返回空值：同文件 `:308-314`。
  - 原返回形状合同：同文件 `:316-321`；固定基线的 `inputTokens` 在 `token-restart-r5-min-0-before.ts:140-145`，其确认量复用与 `sections` 无关。
- **Canonical-plan evidence:** 第 10 节第 7 项、第 11 节新增“Core 未请求分项”分支，以及第 14 节“分项可用性”概念。
- **Responsibility owner:** Core Token 的计量接口与内部增量计算。
- **Concrete behavioral consequence:** 同一请求、同一有效确认，仅将第三个参数从 `[]` 改为 `undefined`，输入估算便从确认加增量变为全量估算。分项明明已在同次 visitor 中计算，却因为未对外返回而被视为不可用。这重新引入了用户要求移除的“有确认仍退回全量估算”语义。
- **Pre-R1 baseline behavior on the same path:** 对满足未裁剪条件且含密文的有效前驱，基线仍复用确认输入；`sections` 只控制是否返回密度和分类。已批准 R4 也会在内部要求 suffix 分项，不因调用方省略分项而放弃确认。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 让分项参数继续只控制返回形状，内部保留已有计量分项和已收窄前驱，删除增量返回空值后转用 `full` 的路径。

## Non-blocking findings

- 泛型回调传递已收窄前驱，解决非空断言的方向本身成立。
- V1 入口始终传入 `inputSections ?? []`，因此其常见路径不受 B-04 触发；这不构成改变 Core 既有接口语义的授权。
- 固定基线仍为 `b3ea208e71`。当前 HEAD 新增的会话前缀提交属于其他任务，未据此更换审计基线。

## Follow-up

TUI 固定 `/16` 的既有显示近似继续留在本次范围之外。

## Rejected speculation

B-04 使用接口明确接受的参数组合，不依赖损坏数据、未知 provider 或未来调用方假设。未要求增加新消费者、查询、配置或保护分支。

## Requirement and traceability coverage

| 要求 | R5 审计结果 |
|---|---|
| 恢复较早有效确认 | 与批准的 R4 相同 |
| 按所选 ID 配对统计 | 与 R4 相同，未增加查询 |
| 确认部分复用、未知部分增量估算 | **B-04 阻断 Core 无分项模式** |
| 明文及逐段密文拟合 | 布尔坐标表达与 R4 等价，未发现新增阻塞项 |
| 输出删除通知、媒体和阈值 | 其余五个候选文件与 R4 相同 |
| 文件及行数限制 | 独立核实：**6 个生产文件，+91/-29，共 120 行**；计划保留 2 个测试文件 |
| 后续验证及提交 | 完整流程保留，当前修订尚未获批 |

本轮覆盖原始完整要求、R5 全文、六文件候选和 R4→R5 差异。现有探针的统一调用固定传入 `[]`，不能检验 B-04。

## Primary-path and fallback verdict

不通过。`increment(previous) ?? full` 是 R5 新增的备用成功路径；将其命名为“既有 API 返回模式”没有保持基线行为。消除类型断言应保留估算语义，而不是通过放弃确认量获得成功结果。

## Code quality verdict

泛型收窄可保留。新增的空值返回及全量默认扩大了行为分支，违反本次收敛要求和主路径规则，应删除这一增长。

## Release verdict

**BLOCK — `docs/plans/token-confirmed-replay.md`，R5。**

本轮依据新增分支及固定基线接口作出阻塞判断，未独立运行 R5 脚本。修订须继续遵守 **6 文件 / 120 行**上限，并进行完整范围复审；当前版本不批准应用或提交。

### R6 Independent Verdict

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。B-01 至 B-04 均已解决。

其中，B-04 已独立复验：省略 `sections` 时仍复用有效确认量，仅省略对外返回的分项字段；不再通过空增量转回全量估算。

## Follow-up

TUI 固定 `/16` 的既有显示近似继续留在本次范围之外。

## Rejected speculation

未要求增加 provider 特判、额外历史查询、配置开关或持久化状态。来源帧复用本次已有 `Prepared`；删除通知沿原过滤位置发出，不增加过滤条件。

## Requirement and traceability coverage

| 要求 | R6 审计结果 |
|---|---|
| 恢复较早有效确认 | 保留历史查找及模型、provider、agent、摘要身份限制 |
| 确认 ID 与统计配对 | 原 metadata 快照内按所选 ID 配对，未增加查询 |
| 确认部分复用、未知部分增量估算 | 确认与输出判断在 processor 内完成；短 suffix 使用同一计量实现 |
| 分项输出不改变确认复用 | 内部始终取得分项，外部入口只控制返回字段 |
| 明文及逐段密文拟合 | 保留明文计量、逐段下限、`-4096` 和既有有界校准 |
| 文件与行数限制 | 独立核实：**6 个生产文件，+90/-30，共 120 行**；计划修改 2 个测试文件 |
| 后续验证及提交 | TDD、HTTP、类型、生成、Guard、独立实现审计及当前分支提交要求保留 |

本轮覆盖原始完整要求、R6 全文、六文件候选、Revision Delta 及受影响调用链。

独立执行结果：

- 行为探针：**29 项通过，0 失败**。
- 六文件语义 overlay：**baseline 0、candidate 0、新增错误 0**。
- 800K 字符隔离微测：中位 **0.2002ms**，P95 **0.4431ms**，仅代表该隔离估算场景。

## Primary-path and fallback verdict

通过。内部详细计量与外部返回形状分离，确认增量不再依赖是否对外返回分项。有效确认、需要重估的输出和新增输入沿同一主路径处理；未新增失败后的替代成功路径。

## Code quality verdict

方案级通过。已消除候选中的非空断言和 `?? full` 兜底；返回形状适配不复制估算算法。LLM 只转发本次来源帧，processor 负责确认与统计配对，责任边界清晰。

## Release verdict

**APPROVE — `docs/plans/token-confirmed-replay.md`，R6，完整范围方案审计通过。**

本次续接仍属于同一轮 R6 审计。批准仅适用于 R6；实施后须重新通过规定验证、正式 Guard 和独立实现审计，再按原始 GOAL 在当前分支提交。

## 23. Implementation Evidence

R3 已实施到六个生产文件；测试仅修改 Core Token 与 processor-effect 两个现有文件，各新增一个用例。
Core red 为新增确认复用断言失败，旧估算 253312 超出期望上界；green 为 12 pass、167 assertions。
真实 HTTP 回归 red 为 provider 请求 2 次而期望 1 次；green 为 1 次，输入估算 89753，低于 90000 可用上限。

| Command | Working directory | R3 result |
| --- | --- | --- |
| `bun test test/util-token.test.ts` | `packages/core` | 12 pass、167 assertions |
| `bun test test/session/processor-effect.test.ts` | `packages/opencode` | 44 pass、236 assertions |
| `bun test test/provider/transform.test.ts` | `packages/opencode` | 595 pass、1390 assertions |
| `bun test test/session/prompt.test.ts` | `packages/opencode` | 174 pass、15 skip、914 assertions |
| 本文件第 18 节的三文件 HTTP 命令 | `packages/opencode` | 45 pass、2863 assertions |
| `bun test test/util/token-estimate.test.ts test/util/token-accounting.test.ts` | `packages/tui` | 16 pass、120 assertions |
| `bun typecheck` | `packages/core`、`schema`、`llm`、`client`、`tui`、`sdk/js` | 全部成功 |
| `bun typecheck --incremental false` | `packages/opencode` | 完整类型检查成功；原增量缓存曾报告未修改 LLM 文件的循环类型错误 |
| `bun ./script/generate.ts` | 仓库根 | 成功；client/types +10、SDK types +4、OpenAPI +15 |
| `bun script/guard/check.ts . --files <本任务文件>` | 仓库根 | 失败：7 个复杂度项、1 个 `selected?.` 冗余判断 |

Prompt 测试与正式 Guard 使用进程内 PATH 前置 `D:\Program Files\Git\bin;D:\Program Files\Git\usr\bin`，
使显式 `bash` 使用已安装的 GNU Bash，而非 Windows 的 WSL 启动器。修正 PATH 后原 shell 保真测试和 Prompt 全套通过。
R3 阶段尚未完成完整 gate 和独立实现审计，当前修订结果见下表。
R4、R5 未应用。R6 已应用；相对批准候选仅作三个显式 `return undefined`、
既有 `SessionMessage.InputEstimate` 返回类型标注和缩进校正，均保持运行时行为。
未引入新的非空断言、兜底或类型抑制。

### R6 实施与验证

| Command / evidence | Working directory | Result |
| --- | --- | --- |
| 六个生产文件的 `git diff --numstat`，并行 R12 修改出现前 | 仓库根 | 本任务 +90/-30，共 120 行；后续仅新增并行任务 hunk |
| `bun test test/util-token.test.ts` | `packages/core` | 12 pass、168 assertions，包含省略分项时仍使用确认量 |
| `bun test test/session/processor-effect.test.ts --test-name-pattern "keeps the last confirmed prefix"` | `packages/opencode` | 1 pass、5 assertions，真实 HTTP 只发送一次 |
| processor、transform、prompt、三文件 HTTP、三个 LLM/native 文件及 TokenEstimate 的十文件回归 | `packages/opencode` | 932 pass、16 skip、1 fail；失败仅为旧密度样本未扣 4096 |
| `bun test test/token/estimate.test.ts` | `packages/opencode` | 补齐已有样本的固定开销和分项后 6 pass；其余九文件源码未因该修正改变 |
| `bun test test/util/token-estimate.test.ts test/util/token-accounting.test.ts` | `packages/tui` | 16 pass、120 assertions |
| `bun typecheck` | `packages/core`、`schema`、`tui`、`client`、`sdk/js` | 全部成功 |
| `bun typecheck --incremental false` | `packages/opencode` | 完整成功，已包含样本修正 |
| `bun ./script/generate.ts` | 仓库根 | 成功，仅既有三份生成结果保留差异 |
| `bun script/guard/gate.ts stop --files <十三个本任务文件>` | 仓库根 | exit 0；规则检查、选测和 Schema 契约通过 |
| `git diff --check -- <本任务文件>` | 仓库根 | exit 0 |

正式 Guard 将 CLI、Core、OpenCode、SDK、TUI 的全量测试交给 preflight；本地没有宣称这些全量已通过。
本轮无新增独立用例，三个测试文件合计仍在四文件/160 行上限内。
后续出现的 `session-prefix-stability.md` R12 及其 Astra/compaction 修改属于并行任务，
已由其提交到 `e856c06acf`。实现审计核对期间，本任务受检内容哈希保持不变。

## 24. Implementation Audit Record

Round 1，R6，full-scope，`ses_d3d7ffc37ffeNLXXU1dB3LD9l1`。

## Blocking findings

No blocking findings.

## Non-blocking findings

十文件组合测试曾达到执行时限；拆分后，已选十个文件全部完成并通过，没有遗留失败。

实施中增加的显式 `return undefined`、返回类型标注和第三个测试文件的密度样本修正，均保持批准的 R6 行为。未新增生产逻辑或独立测试场景。

## Follow-up

TUI 固定 `/16` 的既有显示近似继续留在本次范围之外。

Guard 按既有规则将各包全量测试转交 preflight；本轮不宣称全仓测试已通过。

## Rejected speculation

未将并行 R12 的 Astra/compaction 修改计入本任务，也未据此要求扩大修复范围。审计期间并行提交推进了 HEAD，但已核对本任务受检文件的内容哈希保持不变。

## Requirement and traceability coverage

| 要求 | 实现审计结果 |
|---|---|
| 恢复较早有效确认 | 已实现；真实 HTTP 续跑回归通过 |
| 确认 ID 与统计配对 | 使用原 metadata 快照按 ID 配对，未增加查询 |
| 确认部分复用、未知部分增量估算 | 与 R6 一致；省略分项返回仍保留确认复用 |
| 明文与密文拟合 | 明文计量、逐段下限和 `-4096` 校准均有回归覆盖 |
| 文件与行数限制 | **6 个生产文件，+90/-30，共 120 行**；3 个测试文件、2 个新增用例 |
| 生成消费者 | 三份生成差异与可选 `encryptedFit` 契约一致，相关消费者类型检查通过 |
| 保持其他行为 | 未改变媒体预算、阈值、数据库读取预算或权限策略 |

独立验证结果：

| 检查 | 结果 |
|---|---|
| Core Token | 12 pass |
| OpenCode 九文件回归 | 759 pass、1 skip |
| Prompt 全文件 | 174 pass、15 skip |
| TUI 两文件回归 | 16 pass |
| 六个包类型检查 | 全部通过；OpenCode 禁用增量缓存 |
| 正式 Guard，13 个任务文件 | 规则检查、选测、Schema 契约通过，exit 0 |
| `git diff --check` | 通过 |

## Primary-path and fallback verdict

通过。实现与批准的 R6 主路径一致：有效输入确认保留，输出是否重估由实际删除通知决定，新增部分使用同一计量实现。没有恢复文本匹配、字符边界猜测或空增量后的全量兜底。

## Code quality verdict

通过。新增代码未引入 `any`、非空断言、类型抑制、依赖或持久化状态。局部函数保持既有责任，正式 Guard 已通过。

并行任务的修改仍须与本任务分别暂存；不能整工作区夹带提交。

## Release verdict

**APPROVE — R6 完整范围实现审计通过。**

批准适用于本次核对的代码内容及任务差异，最终核对时 HEAD 为 `e856c06acf`。主代理可记录本 verdict，将实现标记为 `verified`，再按原始 GOAL 仅提交本任务审定内容。

本审计未修改生产、测试、配置或生成文件，也未创建提交。
