# Canonical Implementation Plan: A 组读取与进展判定精简

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户的四组拆分要求、选择 A 组的 GOAL，以及运行时澄清
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-03
>
> Fixed pre-R1 baseline: 2543d81617140c42c576c33724fb898b2d3193e3
>
> Target: verified-implementation-and-commit

本文是本任务唯一实施规格，覆盖固定基线至完整 A 组目标的全部改动。当前远端规则基准为 d622a48509a1bd8a9341bb4bd61c4d83dbd2ed7e。用户授权定向 Rebase 撤回 A 提交 53961ef13，原样重放后续 C 提交；实现审计时 HEAD 为 811fc1c3452843b73364a99b03bafee4ab40e8e3，B/D 提交为 e3599416d/e68b54b75，暂存区只含 A 的十一条路径。C 的全部文件与原 19d9e4be9 比较无差异，原有未暂存 diff 逐字一致。A 代码已按本版批准方案实施，并通过完整独立实现审计；随后按限定路径执行正常hook提交。固定 pre-R1 基线不变。

## 1. Verbatim Requirement

用户选择本组的原文：

> OK，没有问题。那下面将由你来完成A组的完整内容，同时避免引入新的防御性逻辑和新的依赖关系。
> - **目标终态**：<verified-implementation-and-commit>
> - **Canonical plan**：<用户路径；否则按仓库约定，最终回退到 docs/plans/<task-slug>.md>

前置用户行为约束原文：

> 这样的话，你的并行的多个会话将分别负责不同的Part。你们之间的冲突性将会大大降低，同时又能够去在不影响外部的体感的这种业务和实际行为逻辑的情况下，同时对内部的这种大规模的防御性等等逻辑去进行相应的调整以及优化。注意我这个行为逻辑指的是，比如Agent呀、 Agent Loop的一些这个明显的一些收益呀，或者说这种用户的一些使用体感啊等等，没有这种明显的，或者说这种比较大的这种显著的修改改变，就比如说可能这个Prompt被改了呀，或者说怎么怎么样，这种就算是大的。那按理来讲，你的这些东西Prompt或者说模给返回给模型的东西应该不会被修改。所以就是在满足这个条件下去对业务逻辑进行相应的精简调整，以及必要的这种完整的一个修改。

> 同时，按理来讲这个测试啊等等一些东西，按照我的理解，你应该是不需要去新增测试的，而且即使要去新增的话，我觉得你测试的也不应该说是为了这个防御性逻辑再去测一次，因为这这就会显得很奇怪，因为防御性逻辑本身是由契约层所约束的，所以你要去调整测试层的话，那按照我的理解，你最多就是把测试层中类似的这种防御性的这种问题，或者说这种重复计算啊、重复引用啊等等这种东西去给它做约束、做调整，让生产代码让生产和测试使用的逻辑整体归，呃，整体一致，且避免说使用两套不同逻辑，或者说引用不同的东西。

> 最终的修改方向是，比如上游引入了某一些这个接口啊、分支啊、逻辑啊，那我们就去做复用，然后去做扩展。就比如说你说两套逻辑重叠了，OK，那我们就把我们所实现这套逻辑的各种接口啊、Schema等等内容，去扩展到对应的内容上，同时避免再度引入新的一些各种接口啊、函数啊、业务啊等内容。

运行时澄清原文：

> 你可以使用当前的1.4.5继续，我不建议你额外再弄一份，没必要没什么区别

后续用户要求原文：

> 如果有你涉及到的问题的话，你需要将你的Commit撤回到暂存区，然后进行调整，调整之后重新进行Commit。

> 可以进行一次Rebase Rebase之后你再去检查一下，因为当前的规则又改了。如果你又违背了规则，你应该继续进行上面的任务。

> 说错了，不是追加修正提交，而是撤回那个，没有问题，你改变C就改变C，没有什么问题。你只要不改变它的实质性内容即可。

> 请保持efficient准确检查分析你的问题。然后完成用户的要求。

用户引用的 A 组完整责任：Read 覆盖分析和 Native 可见性复用；验证命令分类三处合一；Grep 后置不可达分支删除。九个生产文件见第 15 节。

GOAL 执行合同：仅批准版本可实施；先独立方案审计，再实施和独立实现审计；primary 不加载 auditor skill；每次审计完整原始范围；所有 verdict 原样记录。方案最多六轮，实现最多三轮。批准前只写本 plan，临时实验放 /tmp/opencode；通过实现审计后才提交。提交中文多行，限定本任务路径，不 amend、不跳 hook、不推送。现有 unrelated/staged 修改保留。

## 2. Explicit Non-Goals

- 不改变 Prompt、工具描述、模型正文、持久回执或 public Schema/SDK。
- 不改变 Agent Loop、Goal 模式政策、调用次数、重试、取消、压缩和 Task nudge。
- 不改变 Read 指纹、可见性准入、short/high overlap 门限、EOF/totalExact 语义。
- 不调整文件读取/outline/I/O 预算、缓存寿命或格式器正文。
- 不修改 B/C/D 文件、Guard/Gate/Actions、依赖版本、配置、迁移或生成代码。
- 不新增永久测试、反向依赖、缓存、服务或备用成功路径。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| AGENTS.md | 包间依赖方向、现有模块优先、禁 any/断言绕过、包目录测试与 bun typecheck |
| packages/core/src/tool/AGENTS.md | leaf 与 registry 的完成/限幅职责，模型投影不得声称裁切内容完整可见 |
| packages/opencode/AGENTS.md | 复用 Effect owner、模块 self-export、保持取消和失败通道 |
| packages/opencode/test/AGENTS.md | 现有 fixture 与真实执行路径测试，不增加计时等待 |
| CONTEXT.md:54-58,189-199 | Model Tool Output 与 structured 原结果分离、持久正文与 managed path 不可互相替代 |
| docs/adr/README.md | 当前唯一 ADR 是 triage 标签；没有改变本次工具算法的 ADR |
| first-principles-engineering.md | primary-path、完整行为映射、必要概念、独立批准与审计 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| core/tool/read-presentation.ts:13-212 | ReadRangeMeta、四种呈现、三次筛选及数字/字符串往返 | reachable |
| opencode/tool/read.ts:154-206,593-695 | V1 证据选择、Execute 旁路、格式化和 metadata 边界 | reachable |
| core/tool/read-filesystem.ts:312-315；core/tool/read.ts:64 | Native 当前页生产和模型正文生产 | reachable |
| core/session/runner/to-llm-message.ts:209-275 | Native 历史选择、不可变前缀缓存、正文替换、覆盖证明 | reachable |
| core/tool/edit-feedback.ts:18-63 | 完成时间、可见读取和自写结果的消费者 | reachable |
| schema/session-message.ts:91-147；core/session/message.ts | 已有 Native completed state 类型与 optional 字段；只读不改契约 | contracted |
| core/util/range.ts | 既有 union range 归并复用 | reachable |
| core/shell.ts:1-14,528-558 | 现有 shell 语义归属，tree-sitter 在 lazy 内；增加纯分类不初始化 parser | reachable |
| core/tool/bash.ts:382-384；opencode/tool/shell.ts:778-789；core/session/goal-progress.ts:42-50,216-240 | 相同验证分类，调用方分别处理 hasErrors、验证结果和去重 | reachable |
| opencode/tool/grep.ts:148-200 | 非空 result 经 map 和 slice(0,64) 必然非空 | reachable |
| core/test/session-runner-message.test.ts:20-223 | Goal 强度、版本改变、覆盖阈值、实际正文、历史截断和 EOF | observed |
| core/test/tool-edit.test.ts:281-325 | 真实 Native edit 消费 Read 历史，pruned/stub/bounded、自写顺序 | observed |
| core/test/tool-read-filesystem.test.ts:71-105；tool-read.test.ts | 指纹、旧指纹缺失、直接读取行为 | observed |
| core/test/tool-bash.test.ts:803-817 | 非验证/验证相同失败退出仍有不同 hasErrors、模型方向和原文 | observed |
| opencode/test/tool/read.test.ts；grep.test.ts；shell.test.ts | V1 stub/overlap/格式、Grep 空/partial/timeout、真实 shell | observed |
| opencode/test/session/prompt.test.ts:6260-7250 | V1 Goal 集成测试基线就失败，见第 18 节 | observed |
| core/session/store.ts:44-48；session/info.ts:22-180；database/sqlite.bun.ts:74-88 | 基线失败先发生在 Session SELECT 准备，尚未执行分类分支 | observed |
| /tmp/opencode/group-a-read-probe.ts | 固定基线实际模块与内存候选的工作量和逐字输出对照 | observed |
| core/opencode bunfig.toml、test/preload.ts、package.json；root package.json | 包级运行方式和现有 Bun 1.4.5 环境 | contracted |
| Preflight 47029790958；script/guard/check.ts、shape.ts、基线与远端2c5ff8b1a | defensive-check已由warn改error，A组read-presentation当前9、允许6；不改检测或基线 | observed |
| core/tool/read-presentation.ts:14-34,55-59,183-205；V1 read.ts:175-189,603-617,641-651；Native read-filesystem.ts:309-325与runner:240-252 | fp从已校验ReadRangeMeta或真实producer进入；renderReadStub两个调用都提供analysis.unread | reachable |
| script/guard/README.md:44-69；semantic.ts:20-26,158-167；identity.ts:63-84；rules.ts:195-201 | 最新规则按表达式身份继承存量；业务 unknown 收窄为 error；env-read 正则也匹配说明注释 | observed |
| schema/session-message.ts 的 ToolStateCompleted；原 runner:242-247 与 edit-feedback:29-36；当前 read-presentation:165-179 | 历史 structured 是通用记录；两个历史适配入口拥有原内容/read 解码；共享呈现只需要 typed page | contracted |
| core/shell.ts:29,116,263,272；实际 identifyMatch 对照 | 唯一新增 env-read 身份来自行29注释被映射为整文件；三处真实读取身份未变 | observed |

上述路径省略 packages/ 前缀。规划过程中全量读取了 policy 和 template。

## 5. Current Behavior

```text
V1 Read -> 当前页 + visibleReadMeta -> findReadStub -> findOverlapNote/computeUnreadRanges -> 原格式器 -> metadata/model正文
Native Read -> registry bounded output -> toLLMMessages -> 重验完整可见性 -> 同一分析/格式器 -> 本次模型历史
Native edit -> scanFileTouchHistory -> 另一份完整可见性判断 -> 时效/范围文案
Shell command -> 三份同形验证分类 -> hasErrors 或 Goal exploration/advancement
Grep result -> 空结果已返回 -> map -> slice(0,64) -> 再次处理空结果
```

Read 当前高重叠路径做四遍候选资格筛选。最佳交集排序只消费第一项；格式化后的区间字符串随后被 split/Number 还原。Native 可见性判断在两个消费者独立维护。判定里仍有实际用途的 pruned、typed meta、编码、stub、零行非空文件、媒体/附件/输出路径、原文完整性全部保留。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer / guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- |
| 新/旧 Read 页、缺 fp/mtime | 当前 producer 提供数值范围；既有历史 optional 字段允许缺失 | 两代实际历史 | ReadPresentation | contracted |
| 同区间、包含、高重叠、短正文、部分重叠 | 可见 read 列表和当前 raw 页面 | V1 Read、Native replay | ReadPresentation | observed |
| 多个覆盖条目、版本不匹配、相同长度交集 | 历史中可重复同文件页；顺序稳定 | 最佳单交集与联合未读范围 | ReadPresentation | observed |
| Execute 子读取 | ctx.executeParent 使 stub 禁用，overlap 仍存在 | V1 read | V1 caller | contracted |
| Native 被裁剪/带媒体/正文不等于完整呈现 | Registry bounds、pruned、attachments/content | replay 与 edit feedback | ReadPresentation 内容提取 | observed |
| 完成时间缺失或 provider 执行 | Native tool 标志/time 类型已有保证 | 两消费者各自前置筛选 | 各消费者 | contracted |
| shell 输入 | 已解码 string，trim/lowercase + 原四组正则 | V1、Native、Goal | Shell | observed |
| Grep 空/非空且 timeout/partial | Ripgrep 的 result.items 数组 | GrepTool | GrepTool | observed |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence / Existing test |
| --- | --- | --- |
| INV-01 | 相同输入的模型可见 Read 正文逐字一致，wire metadata 保留字符串 coveredBy | read.test、session-runner-message、内存对照 |
| INV-02 | 指纹、同版本和实际可见正文判定不放宽、不收紧，时效比较仍留在消费者 | tool-read-filesystem、tool-edit、session-runner-message |
| INV-03 | exact > covering > high overlap 优先级、首个等长交集、20行/30%/80%/300字符阈值、EOF 和 totalExact 全部一致 | session-runner-message/read.test 与内存对照 |
| INV-04 | 一次 Read 分析只筛一次同版本候选，最佳交集不全排序；不缓存跨调用状态 | 原始工作量 probe、候选对照 |
| INV-05 | Shell 分类语言及 hasErrors、Goal 去重与强度结果一致，只剩一份分类政策 | Native bash、Native Goal、V1 shell、分类内存对照 |
| INV-06 | Grep 空/timeout/partial/非空正文和 metadata 一致 | grep.test 全部既有用例 |
| INV-07 | 不增模型调用、I/O、重试、依赖包、运行时循环或配置；不改变 public/storage Schema | file diff、typecheck、定向回归 |
| INV-08 | 保留固定基线、独立批准、完整审计、限定路径提交与无关改动 | plan 审计记录、git 状态/提交 |
| INV-09 | A组遵循当前远端硬规则；历史解码留在实际适配入口，共享内容证明接收已收窄页面；不抬高基线、改规则或更名规避 | 新规则两项红信号；内存候选语义/shape/env身份新增项为0 |

## 8. First Divergence and Root Cause

| Invariant | First divergence / origin | Owning module | Proof |
| --- | --- | --- | --- |
| INV-04 | findReadStub 再调用会重筛的 findOverlapNote；消费者再调用相同函数及 computeUnreadRanges | read-presentation.ts | 32条历史访问 canonicalPath 128次 |
| INV-01/02 可维护性 | 同一 Native 完整正文准入被复制到 edit-feedback | read-presentation.ts 的已有 Native呈现边界 | 两块条件和 render/compare 同形，真实工具测试保护 |
| INV-05 可维护性 | shell 两代和 Goal 各自定义同四组正则 | 已有 Shell | 相同语义重复，删除两份而非新增 evaluator |
| INV-06 可维护性 | 上游已经返回全部空结果，后置分支继续防御不可达状态 | GrepTool | map 保长度，正数上限 slice 保非空 |
| INV-09 | 抽取 Native 证明时把历史通用记录的解码带入共享 helper，参数允许 unknown，导致呈现 owner 再次承担历史适配职责 | runner/edit-feedback 现有历史适配入口；ReadPresentation typed 输入 | 新规则实际报 nativeReadPage 中 isReadRangeMeta(output.read)；历史入口原本已有相同 Schema 判定 |
| INV-09 | env-read 正则扫描注释，identifyMatch 找不到覆盖注释的 AST 节点，回退整文件身份；加入分类函数后整文件身份变化 | Guard 识别器；A只处理被改动Shell文件中的冗余说明 | 行29映射行1，身份长度44042->44791；三处实际读取身份全部继承。Guard修复在本任务范围外；删除这条复述函数行为的注释即可清除非代码触发源 |

可重复反馈：第 18 节 P1；基线在实际 findReadStub/findOverlapNote/computeUnreadRanges 路径检测到 128 > 32 并 exit 1。该 work-count 是一次性诊断，不提交调用次数型测试。Read 正常行为测试基线为绿，本任务是行为保持型重构，不能伪造新的产品失败或放宽既有断言。

## 9. Responsibility and Seam

| Concern | Owner / interface promise | Why here |
| --- | --- | --- |
| 版本、覆盖、overlap、unread 一次分析 | ReadPresentation 的原分析能力合并为 analyzeRead | 同一份证据只产生一份覆盖结论 |
| Native 历史字段解码 | runner/edit-feedback 原历史适配入口复用 isReadRangeMeta | 持久通用 structured 在此变成具体页面；保留原判定表达式及各自 pass-through |
| Native 完整文本结果证明 | ReadPresentation.visibleNativeRead(completed state, typed page) | 复用现有 renderNativeRead 的正文一致性证明；共享 helper 不收窄 unknown |
| 文本格式 | 原 renderReadOutput/renderNativeRead/renderReadStub | 仅在展示和 metadata 出口把结构化区间转成原字符串 |
| 验证命令分类 | Shell.isVerificationCommand(string) | 移动已有函数，现有 Bash/Shell 本来已依赖此模块 |
| 空结果 | GrepTool 前置结果处理 | 后置重复处理直接删除 |

## 10. Single Approved Primary-Path Design

### Read 分析

以 analyzeRead 替换三个内部分析出口，不保留旧名字的转发层。参数仍是 visibleReads/current/contentLength；返回一次计算的 stub、overlap、unread。

1. 同版本和 path/stub 条件只 filter 一次。isSameFileVersion保留mtime存在及size/mtime相等；fp已由ReadRangeMeta保证为string或undefined，保留`if (!a.fp) return false`及`a.fp === b.fp`即可，删除两侧typeof与单独b.fp非空检查。非空a.fp严格等于b.fp时，b.fp自然是同一个非空字符串。
2. 保留 first exact、first covering 的选择次序。
3. 用单次 reduce 求最大交集；仅严格更长才替换，保持原稳定排序的 tie 顺序。
4. overlap 用结构化 `{start,end}`，在原 20 行和 30% 门限后产生；high stub 保留原 300字符/80% 判断。
5. 只有 high stub 的文案消费 unread，因此只在这个分支使用既有 mergeRanges 归并已筛候选的 start/end。其他 stub 原本忽略 unread，输出不变。
6. covered stub 保留 covering 原对象的 total/totalExact。renderReadStub 直接从数值区间取 visibleEnd；渲染 covered_by、note、metadata 时才格式化，删除 split/Number。其内部参数unread改为必传数组，直接消费input.unread，删除`?? []`；两个现有生产调用始终传analysis.unread，wire/storage Schema不变。
7. V1 原 executeParent stub bypass 保持；该调用的 contentLength 可传 0 以关闭不被消费的 high 分支计算，仍照常计算 overlap，再由原 bypass 丢弃 exact/covering stub。无新 mode、flag 或 fallback。
8. Native 先完成分析再将非 stub 的当前页加入 reads，保留缓存前缀、compaction reset 和不可变 history 更新顺序。

### Native 可见性

在已有 read-presentation.ts 内复用 visibleNativeRead(state, output)。state 仍用 SessionMessage.ToolStateCompleted 的 type-only 引用；output 是已有 renderNativeRead 参数与 structured 记录类型的交集，明确保证 content:string、read:ReadRangeMeta。visibleNativeRead 通过 Parameters<typeof nativeReadPage>[0] 复用这个内部输入契约，不新增 Schema、类型别名或模块。

toLLMMessages 保留 type/name/provider/status/pruned 筛选，在原历史适配点保留 `typeof output.content !== "string" || !ReadPresentation.isReadRangeMeta(output.read)`，然后传 `{ ...output, content: output.content, read: output.read }`。edit-feedback 保留原 completed-time/provider/pruned 筛选，在原适配点保留 meta=output.read、`!ReadPresentation.isReadRangeMeta(meta)` 与 content 字符串检查，然后传 `{ ...output, content: output.content, read: meta }`。缺少证据仍按原路径保留正文或忽略该次 Read 证据；两处调用复用同一个既有 Schema，没有平行解析器。

私有 nativeReadPage 只持有 encoding/type、read.stub、零行非空文件的领域准入，并直接返回已收窄 output；删除内部 typeof/Schema 重验和二次对象展开。visibleNativeRead 继续统一路径/附件/媒体、实际正文和渲染相等证明，返回 page/body。两个消费者保留真实正文替换、缓存更新、时效计算。该调整以 typed 参数阻止通用记录直接进入共享证明，保留原来每个消费者一次解码、一次页面构造的工作量。

### Shell 与 Grep

把 Goal 现有四正则函数移动到现有 Shell 模块，命名 isVerificationCommand。两代 shell 使用已存在的 Shell import；Goal 增加指向已有 Core Shell 的引用，删除本地分类函数。零新依赖包、零反向层依赖、零解析器初始化；不从工具模块反向导入到 Session。

删除 utf8Environment 前复述“只返回覆盖项、不修改环境”的一行注释。函数名、返回对象和平台分支已表达这些事实；三处真实环境变量读取逐字保留。不改 Guard、允许额度、环境继承或 Flag 配置。

删除 grep.ts:186-200 后置三分支及相应解释，其他结果选择/格式/metadata 不动。

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Produces success? | Decision surface | Disposition |
| --- | --- | --- | --- | --- |
| 无证据/旧元数据时保留正文 | existing compatibility / pass-through | 原正常结果 | 既有 | preserve |
| exact/covered/high/overlap/ordinary | primary-contract branch | yes | 主分析 | preserve |
| Execute 不省略正文 | primary-contract branch | yes | 既有 bypass | preserve |
| Native 媒体/裁剪结果不作完整 Read | primary-contract branch | 原结果 | 既有 | preserve |
| 新 retry/cache/解析 fallback | forbidden fallback | n/a | 0 | reject |
| 新诊断生产路径 | diagnostic | n/a | 0% | none |

## 12. Workaround Deletion and Replacement

| Duplicate | Replacement | Delete/collapse |
| --- | --- | --- |
| 三个分析入口各自筛同版本 | analyzeRead 一次筛选 | findReadStub/findOverlapNote/computeUnreadRanges |
| overlap 字符串后再解析 | 数值区间留到最后出口 | overlap.split、coveredBy.split |
| 两套 Native 完整正文证明 | visibleNativeRead 复用现有呈现能力；历史适配点保留已有解码 | edit-feedback/runner 的 encoding/stub/媒体/实际正文重复块 |
| 三份验证分类 | 原函数移动到 Shell | Goal 本地函数、两代 tool 正则 |
| Grep 后置空结果 | 原前置空结果 | 不可达三分支 |
| 已收窄fp再次做类型检查，且b.fp非空与严格相等重复 | Schema保证类型，a.fp非空加严格相等 | isSameFileVersion |
| renderReadStub对内部必传unread补默认值 | analyzeRead始终返回数组，两个调用均直接传递 | renderer内部类型与input.unread默认值 |
| 共享证明接收未收窄 structured | 原历史入口解码，typed page 进入共享证明 | nativeReadPage 的 typeof/Schema 检查及二次展开 |

## 13. Forward Traceability

| Requirement/invariant | Production path | File/change | Behavioral verification |
| --- | --- | --- | --- |
| 完整 A 组；INV-01..04 | V1 Read -> presentation -> model；Native replay -> presentation | read-presentation、read、to-llm-message | V1 read、Native read/runner-message；P1逐字对照 |
| INV-02 | Native edit -> scan history -> feedback | edit-feedback、read-presentation | tool-edit 真实 leaf 历史场景 |
| INV-05 | Shell/Bash -> hasErrors；Goal -> progress | Shell、两 tool、goal-progress | tool-bash、shell、session-runner-message；P2分类/Goal对照 |
| INV-06 | Grep execute -> bounded result | grep | grep.test 空/partial/timeout/非空 |
| INV-07 | 所有调用点和 Schema 出口 | 九文件，无数据/公开契约改变 | 两包 typecheck、差分/调用点核对 |
| INV-08 | plan -> audit -> implementation -> audit -> commit | 本文及限定路径提交 | 原样 verdict、git evidence |
| INV-09 | 历史适配 -> typed page -> 共用证明；Shell分类与环境覆盖 | 两个调用方、read-presentation、Shell冗余注释 | 原Native呈现/反馈测试、内存候选语义检查、相对d622a4850的完整A组Guard |

## 14. Reverse Traceability

| Production concept | Requirement/invariant | Evidence | Why reuse needs this change |
| --- | --- | --- | --- |
| analyzeRead 代替三个旧入口 | INV-04 | 实测四次 filter | 分离出口丢失已筛选信息；合并现有算法，不并存新旧实现 |
| 内存区间对象传给原 formatter | INV-01/03/04 | 当前格式化后 split | 原 formatter 接口只收字符串，需小幅内部参数调整；持久 meta 仍字符串 |
| visibleNativeRead 与 typed page 参数 | INV-02/09 | 两消费者相同领域证明；原历史入口已有解码 | renderNativeRead 本身只格式化，领域证明复用；通过已有参数类型表达已解码页面，移除helper解码职责 |
| Shell.isVerificationCommand | INV-05 | 原 Goal 函数和两份 tool 正则 | 移动已有函数到已有模块，减少两个定义 |
| 测试调用迁移 | INV-01/02 | tool-read-filesystem 直接调用旧入口 | 改为 analyzeRead(...).stub；原断言不变 |
| fp保证收敛、unread内部必传 | INV-02/09 | Schema与两个实际调用 | 删除现有重复逻辑，不新增函数、状态、转换或依赖 |

## 15. File-Level Change Plan

| File | Operation / responsibility | Expected delta |
| --- | --- | --- |
| packages/core/src/tool/read-presentation.ts | modify：合并分析、结构化范围、共享typed Native证明；精简fp保证及unread默认；Schema原样 | 约 +50/-35 |
| packages/core/src/tool/edit-feedback.ts | modify：保留原历史解码，传typed page调用共享证明，保留时效 | 约 +7/-8 |
| packages/core/src/session/runner/to-llm-message.ts | modify：一次分析、原历史解码后共享证明、metadata 最终格式 | 约 +14/-20 |
| packages/opencode/src/tool/read.ts | modify：一次分析、原输出和 meta 出口 | 约 +8/-7 |
| packages/core/src/shell.ts | modify：承接原验证分类函数，删除一行冗余注释 | 约 +10/-1 |
| packages/core/src/tool/bash.ts | modify：复用 Shell 分类 | 约 +1/-2 |
| packages/core/src/session/goal-progress.ts | modify：移除本地分类、复用 Shell | 约 +2/-12 |
| packages/opencode/src/tool/shell.ts | modify：复用 Shell 分类 | 约 +1/-4 |
| packages/opencode/src/tool/grep.ts | modify：删不可达分支 | +0/-15 |
| packages/core/test/tool-read-filesystem.test.ts | modify：四处直接 helper 调用迁移，保留断言 | 约 +4/-4 |
| docs/plans/group-a-read-progress-simplification.md | add：唯一方案与全过程证据 | 本文件 |

已有 formatter 内部参数类型可调整；不改 ReadRangeMeta Schema。其他测试只运行；若必须修改超出本表的调用点，先修订计划和完整重审。shared worktree 中 B/C/D 文件仅只读。

## 16. TDD Behavior Slices

本任务保持已有产品行为，用户明确倾向不增加重复测试。使用已批准的现有 seam 和一次性工作量/差分信号，不将方法次数或源码结构断言加入长期测试。

| Order | Red / baseline signal | Minimal green | Regression protected |
| --- | --- | --- | --- |
| 1 | P1实际分析32项访问128次，exit1；基线模型呈现测试绿 | analyzeRead一次资格筛选32次，输出完全一致 | V1/Native Read、EOF、阈值、cache 和持久正文 |
| 2 | 两份真实 Native准入块；无产品失败，不伪造 red | 共享提取，既有测试继续绿；差分确认输入结构原样 | pruned/partial/media/reminder、edit 时效 |
| 3 | 三份政策；既有 Goal/Bash 行为绿 | 分类搬迁且对照旧函数输出，既有测试绿 | 命令语言、hasErrors、去重和 replan |
| 4 | 非空路径重复三个不可达判断；无产品失败 | 删除后既有 Grep测试绿 | 空/partial/timeout/限量 |
| 5 | 真实staged检查报read-presentation 9>6，exit1 | owner删除契约已保证检查与冗余默认；规则与行为对照均绿 | 旧缺fp/空fp/缺mtime仍保留原正文；两个renderer调用字节相同 |
| 6 | 当前远端规则复查报 boundary-only-validation/env-read 两错误，exit1 | 历史解码留在适配点，helper只接收typed page；去掉非代码触发源 | 实际Native模型正文与edit反馈原断言、最新完整A组规则 |

P1 的 getter 仅是工作量观察，不代表生产支持可变 getter。独立预期文案继续来自既有测试；没有重复算法作为永久 oracle。

## 17. Comments

只保留或改写必要原因：单个最佳交集与联合未读范围的不同用途；完整 Native 正文证明；覆盖源 total/totalExact 的归属。删除第10节指定的Shell冗余说明；其他未触碰注释不清理。新增/改写注释使用中文，不写任务、issue、revision 历史。

## 18. Verification

### Plan-stage observations

- 原始 P1：在 packages/core 执行 bun -e，导入真实 ReadPresentation，构造32个同版本范围1-160、当前81-180、contentLength1000；依次调用 findReadStub/findOverlapNote/computeUnreadRanges；getter记录canonicalPath访问；输出128，断言 <=32失败，exit1。
- `bun /tmp/opencode/group-a-read-probe.ts`：只在内存加载固定 Git基线及候选，不改生产；32候选128->32；2,500输入、4,406份模型文本逐字相等。涵盖零长度/短正文/阈值上下、不同路径/fp、stub、exact、covering、high及同长交集。脚本保留 `--current` 在实施后验证实际模块。
- core `bun test --timeout 30000 --only-failures test/session-runner-message.test.ts`：14 pass，0 fail。
- core `bun test --timeout 30000 --only-failures test/tool-read-filesystem.test.ts test/tool-read.test.ts test/tool-edit.test.ts`：46 pass，0 fail。
- core `bun test --timeout 30000 --only-failures test/tool-bash.test.ts`：17 pass，0 fail。
- opencode `bun test --timeout 30000 --only-failures test/tool/read.test.ts test/tool/grep.test.ts`：98 pass，0 fail。
- opencode `bun test --timeout 30000 --only-failures test/tool/shell.test.ts`：75 pass，0 fail。
- core/opencode `bun typecheck`：均通过。
- opencode `bun test --timeout 30000 --only-failures test/session/prompt.test.ts -t 'goal progress gate'`：8 fail，0 pass，失败均在 SessionStore.get/SessionGoal.set 的 SQLite 准备，`VIEWs and/or subqueries nested too deep`；A文件未改的基线也失败。日志 `/home/bsunas/.local/share/opencode/tool-output/tool_235b8ea400013NvDIkYeQO1EpQ`。
- 用户要求继续本机 Bun1.4.5；不安装其他运行时。该集成测试在最终也执行并报告实际结果；直接 Goal evidence + gate 的全部改变路径由既有 Native测试和 P2覆盖，SQL初始化失败作为无法覆盖完整V1 orchestration的明确原因。修 SQLite 不属于A，不修改依赖、测试替身或存储实现以强行放绿。
- R2实测红信号：root执行`bun script/guard/check.ts . --staged`，10个source/test文件只有read-presentation一项失败，defensive-check=9>6；另列旧unneeded提示均在允许基线内。
- R2隔离实验：`bun /tmp/opencode/group-a-read-probe.ts --r2`，以已撤回的3985455c3源码在内存删两处fp检查/必传unread默认，实测defensive-check 9->6，cc-excess 1->0；2500输入/4406正文逐字相等，64组两侧fp(undefined/空/v1/v2)和mtime(undefined/0/1/2)组合与固定基线相等；资格访问仍128->32。
- Preflight 47029790958完成：macOS、Linux及性能基准通过；静态规则失败包括A/B/C五文件。当前仅修A归属，B/C阻断不纳入本版生产文件，最终明确报告其仍在。
- 新规则红信号：`bun script/guard/check.ts . --commit 53961ef13 --changed-since origin/dev1-smark --files <全部A组代码/测试路径>`，10文件、boundary-only-validation与env-read各一项、exit1。旧defensive-check计数已从当前规则删除，之前结果只作历史记录。
- 环境读取最小实验直接对origin/dev1-smark与53961ef13的Shell源码运行仓库identifyMatch：注释行29被映射到行1整文件身份，长度44042/44791；三个实际读取的36字符身份全部相同。确认未新增实际环境变量访问。
- `bun /tmp/opencode/group-a-read-probe.ts --current --r3`（packages/core）在内存替换本版四文件差分，使用仓库semantic/shape/identifyMatch与远端基线比较，`candidateSemanticAndShapeNewFindings: []`。同次运行对未改动的Read分析检查128->32、2500输入/4406文本一致、64版本组合一致。实际新调用链的行为和类型仍由实施后既有测试与typecheck验证。

### Required implementation verification

| Command | Working directory | Evidence |
| --- | --- | --- |
| bun /tmp/opencode/group-a-read-probe.ts --current | packages/core | 实际实现工作量与固定基线逐字输出 |
| bun test --timeout 30000 --only-failures test/session-runner-message.test.ts test/tool-read-filesystem.test.ts test/tool-read.test.ts test/tool-edit.test.ts test/tool-bash.test.ts | packages/core | Native准入、Read、反馈、Goal、Bash全部既有行为 |
| bun test --timeout 30000 --only-failures test/tool/read.test.ts test/tool/grep.test.ts test/tool/shell.test.ts | packages/opencode | V1工具集成 |
| bun test --timeout 30000 --only-failures test/session/prompt.test.ts -t 'goal progress gate' | packages/opencode | V1 Goal integration，明确基线 SQLite failure |
| bun typecheck | packages/core 与 packages/opencode 各运行 | 类型与全部调用点 |
| P2：内存对照固定基线分类和实际 Shell/Goal | packages/core | 多命令的分类、首次/重复/变更输出及Gate结果一致 |
| git diff --check；限定路径 diff/stat；git status | repository root | 完整范围与无关修改隔离 |
| bun script/guard/check.ts . --staged --changed-since d622a4850 --files <第15节全部A组代码及测试路径，逗号分隔> | repository root | A组完整暂存代码相对当前远端规则基准通过；保留同身份存量，不改规则或基线 |

P2 不提交测试文件。实现审计前必须记录具体命令和结果；已有基线失败不改写成通过。B/C/D 提交后所有必需检查重跑在当前集成树。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 plan；0 production | 复用既有模块 |
| Files modified | 9 production + 1 existing test | A组独占调用链 |
| Files deleted | 0 | 函数内/模块内消重 |
| Production lines | 总增删约180-280，净减约25-60 | 以完整等价为准，不做删行配额 |
| Test lines | 约8行增删 | 四处已有调用迁移 |
| Generated lines | 0 | 无 public contract change |

## 20. Real Risks and Open Decisions

真实约束：等长交集保留首条；high只用单交集；联合范围只用于指引；Native empty content 的现有可见性路径必须保留；metadata coveredBy仍为字符串；provider/time筛选不能被共享函数意外收紧。fp类型检查仅在已有Schema之后删除；不改Schema边界。unread仅为内部renderer必传参数，全部实际调用已提供。

### Open Decisions Requiring the User

无。运行时已明确使用当前1.4.5。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| V1 Goal整链被SQLite查询深度阻塞 | 第18节失败日志、SessionStore.get | 修改前8项相同失败 | plan-stage |
| B/C组其他四文件静态规则超基线 | Preflight47029790958 | A组改动之外的提交引入，仍由原组处理 | R2 plan-stage |
| Guard注释误识别与整文件身份 | rules.ts:200、identity.ts:77-84、Shell最小实验 | 原说明已在基线存在，改动任何代码会改变其身份；本任务删除冗余说明，识别器修复交其owner | R3 plan-stage |

### Rejected Speculation

不新增任意畸形 Read 字段修复、额外状态/缓存、未知命令解析、跨平台新降级行为。现有历史可选字段处理原样保留。

## 21. Audit Contract

审计员独立加载 adversarial-audit 和 policy，读取本版及原始需求、实际仓库。每轮覆盖完整A组原始责任和实际diff，按policy区分基线已有问题与本次回归；引用本计划不替代行为证据。只有 exact revision 的 `No blocking findings` + `APPROVE` 才放行。primary不加载审计skill、不自批。

## 22. Revision Delta and Plan Audit Record

R1：完整原始方案。第一轮完整独立方案审计批准。

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | 1/4/7-10/12-16/18/20/23 | 新用户要求撤回本人提交后修正规则；独立R1无blocking。远端硬规则暴露逐文件超量，删除已有上游保证的fp检查和unread默认 | 增INV-09，无新增production文件/函数/依赖；renderer内部unread必传；保留全部R1路径和原始固定基线 |
| R3 | 1/4/7-10/12-18/20/23 | 用户要求再次Rebase并按新规则修正，授权只撤A且保留C内容。原R2独立审计无blocking；当前语义规则要求共享证明接收typed page，env-read误读注释 | 保留完整A范围与固定基线；调整已有visibleNativeRead/nativeReadPage参数，恢复原历史适配解码，删除一行冗余说明；无新文件/Schema/函数/依赖/生产分支 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings | F-01 Follow-up | APPROVE | ses_dc9da4004ffeFRjsyTEgrrvKgQ |
| 2 | R2 | yes | No blocking findings | N-01已校正；F-01 Follow-up | APPROVE | ses_dc5d044f9ffesp7QD1tpOEhVoS |
| 3 | R3 | yes | No blocking findings | F-01/F-02 Follow-up；同轮实验待核验已解除 | APPROVE | ses_dc46e9c54ffeDPF9KF9bA3S1Jd |

### R3 原样方案审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

无。本轮此前待授权的两项实验已独立执行并通过，方案级核验缺口已消除。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

已直接读取历史执行日志，结果为 **0 pass、8 fail**，错误为 `VIEWs and/or subqueries nested too deep`。

失败链：

`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:47` → `packages/core/src/database/sqlite.bun.ts:76`。

Git 对照确认该链及测试相对固定基线未变。继续保留为 Follow-up；R3 实施后须按计划重跑并报告完整集成验证缺口。

### F-02 Guard 对说明注释的环境读取误识别

`script/guard/rules.ts:200` 的文本正则会匹配说明中的 `process.env`；`script/guard/identity.ts:77–84` 在找不到覆盖节点时使用整文件身份。`packages/core/src/shell.ts:29` 的说明注释满足该路径。

R3 删除冗余说明、保留实际环境读取，符合任务范围。检查器自身的识别改进继续归 Guard owner。

## Rejected speculation

- **额外指纹校验：不采纳。** `ReadRangeMeta` 已约束 `fp`，实际生产者提供字符串；非空历史指纹与严格相等保留原判定。见 `packages/core/src/tool/read-presentation.ts:14–34,55–58`。
- **保留 Grep 后置空结果防御：不采纳。** 前置处理已排除空数组，后续 `map` 与 `slice(0,64)` 保持非空。见 `packages/opencode/src/tool/grep.ts:148–185`。
- **新增 Native 解码器或 Schema：不采纳。** R3 在两个历史适配入口复用已有 `isReadRangeMeta`，共享证明接收已收窄页面。

## Requirement and traceability coverage

本轮覆盖原始要求、R3 全文、历史审计记录、R2→R3 Revision Delta、九个生产文件、四处既有测试调用迁移，以及直接相关的生产者和消费者。

| 范围 | 独立核查结果 |
|---|---|
| Read 分析与呈现 | 一次候选筛选、稳定最大交集、exact／covering／high 优先级及原阈值保持；数值区间仅在呈现与 metadata 出口转为字符串。见 `read-presentation.ts:61–99`、V1 `read.ts:626–695`。 |
| Native 可见性与编辑反馈 | R3 §10 保留两个入口的历史解码及各自 provider／pruned／完成时间筛选；完整正文证明继续共用。当前路径见 `to-llm-message.ts:240–260`、`edit-feedback.ts:26–36`。 |
| Shell／Goal 分类 | 原四组正则集中到现有 Shell；错误识别、结果签名、去重和 gate 转换保持原责任归属。见 `shell.ts:528–536`、`goal-progress.ts:205–229`。 |
| Grep | 仅删除不可达后置分支；空结果、timeout、partial、非空限量及模型文案保持。 |
| 测试敏感性 | 既有断言覆盖指纹变化、Execute bypass、覆盖与 EOF、79%／80%、短正文、裁剪与提醒、编辑时效、Goal 状态及 Grep 结果状态；四处调用迁移保留原断言。 |
| R3 增量与范围 | 调整共享函数的 typed page 参数、恢复原历史解码位置、删除一条冗余说明；未增加生产文件、Schema、状态或依赖包。当前 A 代码仍与 R2 提交 `53961ef13` 相同。 |
| 提交与协作约束 | 固定基线保持 `2543d81617140c42c576c33724fb898b2d3193e3`；C 重放前后的树差异仅涉及撤回的 A 路径；限定路径重新提交和完整实现审计继续为后续门槛。 |

**本轮独立执行结果：**

| 检查 | 结果 |
|---|---|
| Core：`bun /tmp/opencode/group-a-read-probe.ts --current --r3` | 通过；候选资格访问 **128 → 32**；**2,500** 组输入、**4,406** 份呈现文本逐字一致；**64** 组版本组合一致 |
| 同一实验中的 R3 内存候选规则检查 | `candidateSemanticAndShapeNewFindings: []` |
| Core：`bun /tmp/opencode/group-a-goal-probe.ts` | 通过；**307** 条命令分类、**1,535** 次证据与 gate 决策一致 |
| A 组完整路径 `git diff HEAD --check` | 通过 |
| 实验后 A 代码／测试对照 `53961ef13` | 差分为空 |

R3 实验中的规则检查针对内存候选；Read 行为对照针对当前保留的分析实现。实际 R3 调用链的回归、两包 typecheck 和完整暂存 Guard，仍按计划 §18 在实施后执行。

## Primary-path and fallback verdict

通过。

覆盖分析、Native 完整内容证明、验证命令分类和 Grep 空结果处理分别保留一个权威路径。普通正文、重叠提示、三类 stub、Execute bypass 和旧历史保留正文均属于既有合同分支。

新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。R3 通过 typed 参数和原历史适配边界解决规则冲突，设计未增长出新的恢复机制或平行实现。

## Code quality verdict

方案级检查通过。

新增及保留的内部入口均对应实际重复职责；R3 保留已有 Schema、错误传播、权限与持久化边界，未引入类型绕过、永久重复测试或无关重构。实际实现的代码质量结论留待完整独立实现审计核验。

## Release verdict

**APPROVE — 仅批准 `docs/plans/group-a-read-progress-simplification.md` 的 R3 完整方案。**

本轮精确审计内容的 Git blob 为：

```text
23fda8395c50b2359ce498df24d1dc52ac30b911
```

此前的待核验状态已解除。原样记录本轮 verdict 后，可进入 R3 实施；完成与重新提交仍须满足计划规定的验证及完整独立实现审计门槛。

### R3 同轮首次返回原文（实验未执行，已由上方续审解除）

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增方案缺陷。R3 的方案级实验核验尚待执行授权，当前不能将计划记录的实验结果作为本轮独立执行结果。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

已直接读取历史执行日志，结果为 **0 pass、8 fail**，错误为 `VIEWs and/or subqueries nested too deep`。

失败链为：

`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:47` → `packages/core/src/database/sqlite.bun.ts:76`。

本轮 Git 对照确认该链及测试相对固定基线未变。继续保留为 Follow-up，实施后按计划重跑并报告完整集成验证缺口。

### F-02 Guard 对说明注释的环境读取误识别

`script/guard/rules.ts:200` 使用文本正则匹配 `process.env`；`script/guard/identity.ts:77–84` 在找不到覆盖节点时使用整文件身份。`packages/core/src/shell.ts:29` 的说明注释满足该路径。

R3 删除这条冗余说明、保留实际环境读取，符合当前范围；检查器自身的识别改进继续归 Guard owner。

## Rejected speculation

- 不要求增加畸形指纹校验。`ReadRangeMeta` 已约束 `fp`，实际生产者提供字符串；非空历史指纹与严格相等保留原判定。见 `packages/core/src/tool/read-presentation.ts:14–34,55–58`。
- 不要求保留 Grep 后置空结果分支。前置处理已排除空数组，后续 `map` 与 `slice(0,64)` 保持非空。见 `packages/opencode/src/tool/grep.ts:148–185`。
- 不要求新增 Native 解码器或 Schema。R3 在两个历史适配入口复用已有 `isReadRangeMeta`，共享证明接收已收窄页面。

## Requirement and traceability coverage

已覆盖原始要求、R3 全文、历史审计记录、R2→R3 Revision Delta、九个生产文件、四处测试调用迁移，以及直接相关的生产者和消费者。

| 范围 | 独立核查结论 |
|---|---|
| Read 分析与模型正文 | 一次候选筛选、稳定最大交集、exact／covering／high 优先级及原阈值保持；数值区间只在呈现与 metadata 出口转为字符串。见 `read-presentation.ts:61–99`、V1 `read.ts:626–695`。 |
| Native 可见性与编辑反馈 | R3 §10 保留两个入口的历史解码、provider／pruned／完成时间筛选；完整正文证明继续共用。当前对应路径见 `to-llm-message.ts:240–260`、`edit-feedback.ts:26–36`。 |
| Shell／Goal 分类 | 原四组正则集中到现有 Shell，错误识别、签名去重与 gate 转换仍由原消费者负责。见 `shell.ts:528`、`goal-progress.ts:205–229`。 |
| Grep | 仅删除不可达后置分支；空、timeout、partial、非空限量及正文保持。 |
| 测试敏感性 | 既有测试覆盖指纹变化、Execute bypass、覆盖与 EOF、79%／80%、短正文、裁剪与提醒、编辑时效、Goal 状态和 Grep 结果状态；四处调用迁移保留原断言。 |
| R3 增量与范围 | 实际代码与 `53961ef13` 的 R2 相同，R3 尚未实施。Git 对照确认 C 重放前后差异仅涉及撤回的 A 路径；当前 HEAD 与规则基准符合计划记录。 |

本轮已执行只读 Git 检查；A 路径差分检查通过。已直接检查两个实验脚本，尚未运行。

## Primary-path and fallback verdict

方案检查通过。

覆盖分析、Native 完整内容证明、验证命令分类和 Grep 空结果分别保留一个权威路径。普通正文、重叠提示、三类 stub、Execute bypass 和旧历史保留正文均为既有合同分支。

新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。R3 通过收紧共享函数参数和恢复原历史解码边界解决规则冲突，没有增加状态、Schema、依赖包或恢复路径。

## Code quality verdict

方案级检查通过。R3 的改动限定于现有责任边界；实际类型检查、完整 Guard 与行为回归仍须按 §18 在实施后完成。

## Release verdict

**BLOCK — 本轮方案级实验核验尚未完成，暂不批准 R3。**

当前没有需要修订方案的阻断发现。请授权在 `packages/core` 执行以下现有实验，随后可继续本轮审计并给出最终放行结论：

```text
bun /tmp/opencode/group-a-read-probe.ts --current --r3
bun /tmp/opencode/group-a-goal-probe.ts
```

两个脚本均已读取；候选改动在内存中构造，不修改仓库文件。

### R2 原样方案审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

### N-01 当前 HEAD 与暂存范围记录已过时

`docs/plans/group-a-read-progress-simplification.md:21` 写明当前 HEAD 为 `2b559c54a`，本轮 `git rev-parse HEAD` 实际返回：

```text
dd5550ea845690cebaf515fb2e73e24262c6536f
```

当前暂存区同时包含 A、C 两组修改。请同步这处工作区快照记录，后续继续按 A 组路径限定验证与提交。固定 pre-R1 基线、A 组文件清单和 R2 设计仍明确可执行，此项为非阻断记录修正。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

已直接读取历史执行日志，结果为 **0 pass、8 fail**，错误为 `VIEWs and/or subqueries nested too deep`。

失败发生于 Goal 初始化链：

`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:44` → `packages/core/src/database/sqlite.bun.ts:76`。

本轮确认该链及对应测试相对固定基线的差分为空。继续保留为 Follow-up；R2 实施后仍须执行并记录该集成命令，完整 V1 orchestration 的验证缺口单独报告。

## Rejected speculation

- **畸形指纹需要新增下游校验：不采纳。** 历史元数据经过 `ReadRangeMeta` 校验，当前页来自实际 Read producer；`fp` 的受支持类型是字符串或缺失。相关边界见 `packages/core/src/tool/read-presentation.ts:14–34`、`packages/opencode/src/tool/read.ts:175–189`、`packages/core/src/tool/read-filesystem.ts:309–325`。
- **删除 `unread` 默认值会遗漏真实调用方：不采纳。** 两个生产调用均传入 `analysis.unread`，见 `packages/opencode/src/tool/read.ts:641–651`、`packages/core/src/session/runner/to-llm-message.ts:252`。
- **Grep 后置空结果需要继续防御：不采纳。** 前置分支已经处理空数组；后续 `map` 保持长度，`slice(0, 64)` 保持非空，见 `packages/opencode/src/tool/grep.ts:148–185`。

## Requirement and traceability coverage

本轮覆盖原始 A 组要求、R2 全文、R1 审计记录、Revision Delta、九个生产文件和四处既有测试调用迁移，并核查直接受影响的生产者与消费者。

固定基线仍为 `2543d81617140c42c576c33724fb898b2d3193e3`。当前十个代码／测试文件与已记录的 R1 提交 `3985455c3` 差分为空，R2 两处生产精简尚待批准后实施。

| 范围 | 独立核查结果 |
|---|---|
| Read 一次分析与呈现保持 | `packages/core/src/tool/read-presentation.ts:62–100` 保留 exact、covering、high 的优先级、稳定交集选择及联合未读范围语义；两个消费者保留 Execute bypass、覆盖源 EOF 信息和字符串 metadata 出口。 |
| Native 完整可见性复用 | `packages/core/src/tool/read-presentation.ts:166–180` 统一内容证明；runner 与 `edit-feedback.ts:26–36` 继续持有各自 provider、pruned、完成时间条件。实际正文、提醒和编辑时效路径保持。 |
| Shell／Goal 分类合一 | 原四组正则集中于 `packages/core/src/shell.ts:528–536`；两代工具与 Goal 复用该入口。`hasErrors`、结果签名、去重和 gate 状态转换继续由原消费者负责。 |
| Grep 不可达分支删除 | 删除点确实不可达；既有空结果、timeout、partial、非空限量及模型文案路径保留。 |
| R2 指纹与默认值精简 | `fp` 已受类型契约约束；非空 `a.fp` 与严格相等共同保证双侧非空同值。`unread` 改为内部必传参数，与全部实际调用一致。 |
| 验证与范围 | 保留原行为断言，仅迁移四处测试调用；一次性工作量对照针对固定基线。计划继续要求完整实现审计、当前集成树验证和限定路径提交。 |

**本轮独立执行结果：**

| 检查 | 结果 |
|---|---|
| Core 目录：`bun /tmp/opencode/group-a-read-probe.ts --r2` | 通过；资格访问 **128 → 32**；**2,500** 组输入、**4,406** 份呈现文本逐字一致；**64** 组版本组合一致 |
| 同一实验调用仓库 `shape.ts` | 内存候选 `defensive-check` **9 → 6**，`cc-excess` **1 → 0** |
| Core 目录：`bun /tmp/opencode/group-a-goal-probe.ts` | 通过；**307** 条命令分类、**1,535** 次证据与 gate 决策一致 |
| 根目录：ReadPresentation 单文件 Guard | 当前 R1 文件确实报 **9 > 6**，exit 1；与 R2 待修红信号一致 |
| A 组路径 `git diff --check` | 通过 |

既有测试直接覆盖模型正文、指纹变化、Execute 子读取、覆盖与 EOF、79%／80% 阈值、短正文、Native 裁剪与提醒、编辑时效、Goal 进度及 Grep 结果状态。本轮未重跑两包回归和 typecheck；这些检查仍按第 18 节在 R2 实施后执行。

## Primary-path and fallback verdict

通过。

- Read 覆盖分析由 `analyzeRead` 统一负责。
- Native 完整内容证明由 `visibleNativeRead` 统一负责。
- 验证命令分类由现有 Shell 模块统一负责。
- Grep 空结果继续由原前置分支处理。

普通正文、重叠提示、三类 stub、Execute bypass 和历史兼容呈现均保持既有合同。新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。

R2 直接删除契约已经保证的重复检查和内部默认值；新增 INV-09 对应当前仓库硬规则，设计没有增长出新的生产状态、接口或补偿路径。

## Code quality verdict

方案级检查通过。

新增及保留的内部入口均用于合并实际重复职责；R2 不增加依赖包、Schema、缓存、重试、类型绕过或永久测试。精简发生在现有责任模块内，机械规则与基线保持原样。

实际 R2 文件的 Guard、类型检查、完整回归和代码质量结论留待独立实现审计核验。

## Release verdict

**APPROVE — 仅批准 `docs/plans/group-a-read-progress-simplification.md` 的 R2 完整方案。**

原样记录本轮 verdict 后，可进入 R2 实施。当前 R1 文件的 Guard 红信号须由该实施消除；完成与重新提交仍以计划规定的验证和完整独立实现审计为门槛。

### R1 原样方案审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

### F-01 V1 Goal 完整集成验证受基线 SQLite 错误阻塞

- 已直接核查失败日志，记录为 **0 pass、8 fail**；错误为 `VIEWs and/or subqueries nested too deep`。
- 首个失败发生于测试设置 Goal 时：`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:47` → `packages/core/src/database/sqlite.bun.ts:76`，早于验证命令分类。
- 相关存储路径及测试与固定基线的差分为空。R1 不修改该链，按 policy 保留为 **Follow-up**，不扩入 A 组修复范围。
- 实施后仍须执行计划中的集成命令并记录实际结果；Native Goal 测试和 P2 的结果分别报告，完整 V1 orchestration 的验证缺口继续显式保留。

## Rejected speculation

- 不为缺乏实际生产路径的畸形 Read 字段追加校验或兼容分支；现有可选历史字段及可见性条件原样保留。
- 不扩展验证命令语言。复合命令、未知命令如何分类，继续遵循现有四组正则。
- Grep 后置空结果无需保留：`packages/opencode/src/tool/grep.ts:148–164` 已处理全部空数组；随后 `map` 保持长度，`slice(0, 64)` 保持非空，删除点确实不可达。

## Requirement and traceability coverage

本轮覆盖原始需求、R1 全文、九个计划生产文件、既有测试调用迁移及直接受影响的生产者和消费者。九个生产文件与拟修改测试相对固定基线 `2543d81617140c42c576c33724fb898b2d3193e3` 的差分为空。

| 范围 | 独立核查结果 |
|---|---|
| Read 分析与呈现，INV-01/03/04 | 核查 `packages/core/src/tool/read-presentation.ts:61–104`、`packages/opencode/src/tool/read.ts:621–695`、`packages/core/src/session/runner/to-llm-message.ts:254–269`。合并筛选、稳定最大交集和数值区间传递保留原优先级、阈值、覆盖源 EOF 信息及字符串 metadata 出口。 |
| Native 完整可见性，INV-02 | 核查 runner 的准入块及 `packages/core/src/tool/edit-feedback.ts:26–40`。两处共享内容证明，tool/provider/pruned/completed-time 条件继续由原消费者持有；同时追踪到 `edit.ts:242` 和 `apply-patch.ts:259` 的反馈消费者。 |
| 三处验证分类，INV-05 | `packages/core/src/tool/bash.ts:382–384`、`packages/opencode/src/tool/shell.ts:782–789`、`packages/core/src/session/goal-progress.ts:42–50` 的分类语言相同。迁入现有 Shell 后，错误识别、结果签名、去重和 Goal gate 仍留在原责任方；`packages/core/src/shell.ts:292` 的解析器保持惰性初始化。 |
| Grep 精简，INV-06 | 删除仅涉及不可达的后置三分支。前置空、timeout、partial，以及非空限量输出均保留，既有 Grep 测试覆盖这些实际分支。 |
| 范围与流程，INV-07/08 | 计划保留模型正文、Prompt、公开和持久化 Schema；复用现有模块，不增加包依赖、服务、缓存或恢复路径。四处既有测试调用迁移保留原断言，独立实现审计和限定路径提交仍为后续门槛。 |

**本轮独立执行的 P1 实验通过：**

```text
candidate qualification: 128 -> 32, same output
byte-identical rendered outputs: 4406, cases: 2500
```

命令为 `bun /tmp/opencode/group-a-read-probe.ts`，工作目录为 `packages/core`。该结果验证固定基线与内存候选；实际实现仍须按计划执行 `--current` 对照、定向回归、两包 typecheck 和 P2。

既有测试的相关断言已直接核查，涵盖指纹变化、Execute 子读取、覆盖源总行数、EOF、79%/80% 阈值、短正文、联合未读范围、Native 裁剪与提醒、编辑时效以及 Goal 首次／重复／变化结果。本任务为行为保持型重构，使用原基线工作量信号和既有行为断言符合原始要求。

## Primary-path and fallback verdict

通过。

- Read 使用一个覆盖分析入口和一个 Native 完整内容证明入口，原三个分析出口及重复准入块明确删除。
- Shell 使用一份验证命令分类政策，调用方保留各自结果处理职责。
- Grep 继续由前置结果分支处理空结果。
- 普通正文、重叠提示、三类 stub、Execute 子读取及历史兼容呈现均属于既有合同分支。

新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。

## Code quality verdict

方案级检查通过。新增内部入口均用于合并实际重复逻辑，所有生产概念有需求和调用方依据；未计划新增重复 Schema、转发兼容层、永久测试 oracle 或无关重构。

实际代码风格、类型安全、注释及完整 diff 的质量门槛留待独立实现审计核验。

## Release verdict

**APPROVE — 仅批准 `docs/plans/group-a-read-progress-simplification.md` 的 R1 完整方案。**

本结论完成 R1 首轮方案审计。原样记录 verdict 后可进入该版本实施；`verified` 与提交仍须满足计划规定的实施验证和完整独立实现审计门槛。

## 23. Implementation Evidence

本节R1/R2记录保留为历史证据。R3已按批准方案实施，以下为实际验证结果；固定pre-R1基线保持不变。

### R3 Implementation Evidence

- 九个生产文件相对固定基线合计 +88/-107，净减19行；既有测试 +4/-4。相对R2只改四个生产文件：两个历史适配入口传typed page、共享helper收紧参数并移除重验/二次展开、Shell删除一行冗余说明。无新增永久测试或生产概念。
- 完整实际diff：`/home/bsunas/.local/share/opencode/tool-output/tool_23b9986b0001ob9gldkYLLiZop`。受检生产代码已暂存，工作区与index一致。
- `bun test --timeout 30000 --only-failures test/session-runner-message.test.ts test/tool-read-filesystem.test.ts test/tool-read.test.ts test/tool-edit.test.ts test/tool-bash.test.ts`（packages/core）：77 pass、0 fail、5038断言。
- `bun test --timeout 30000 --only-failures test/tool/read.test.ts test/tool/grep.test.ts test/tool/shell.test.ts`（packages/opencode）：173 pass、0 fail、726断言。
- 两包分别运行`bun typecheck`：均exit0。
- `bun /tmp/opencode/group-a-read-probe.ts --current`（packages/core）：128->32资格访问，2500输入/4406模型文本逐字一致，64版本组合一致。
- `bun /tmp/opencode/group-a-goal-probe.ts`（packages/core）：307命令分类、1535证据/gate决策一致。
- `bun script/guard/check.ts . --staged --changed-since d622a4850 --files packages/core/src/session/goal-progress.ts,packages/core/src/session/runner/to-llm-message.ts,packages/core/src/shell.ts,packages/core/src/tool/bash.ts,packages/core/src/tool/edit-feedback.ts,packages/core/src/tool/read-presentation.ts,packages/core/test/tool-read-filesystem.test.ts,packages/opencode/src/tool/grep.ts,packages/opencode/src/tool/read.ts,packages/opencode/src/tool/shell.ts`（root）：10文件、0错误、0提示，exit0。当前两项红信号均消除。
- `bun test --timeout 30000 --only-failures test/session/prompt.test.ts -t 'goal progress gate'`（packages/opencode）：0 pass、8 fail，仍在SessionStore/Goal初始化发生`VIEWs and/or subqueries nested too deep`。最新日志：`/home/bsunas/.local/share/opencode/tool-output/tool_23b99e88a001liF1jJArcji5VI`。相应SQL/Goal路径及测试与固定基线diff为空，F-01继续保留。
- `git diff --check`、`git diff --cached --check`通过；C组全部路径与19d9e4be9再次比较无差异。当前调用点只有两个visibleNativeRead消费者、三处Shell分类消费者，生产旧分析入口已删除。
- 新增fallback、生产诊断决策面均0；普通正文、各类stub、Execute bypass和旧历史兼容维持第11节合同。验证使用现有Bun1.4.5。独立完整实现审计已批准，正常hook提交随后执行。

### R3 Preparation Evidence

- 已执行普通`git rebase --autostash origin/dev1-smark`，输出up to date；随后按用户明确授权执行定向Rebase抽出53961ef13，将A的十一条路径恢复到暂存区。
- C从19d9e4be9重放为811fc1c34；全部C路径`git diff --exit-code`通过。Rebase前后原未暂存`git diff --binary`字符串一致。A源码相对53961ef13的限定路径diff为空。
- 最新规则红信号和内存候选结果见第18节。当前计划批准前未修改生产代码。

### R2 Implementation Evidence

- 相对R1只有read-presentation.ts三处精简：两侧fp类型/非空检查收敛为`!a.fp`及严格相等；unread参数必传；删除`?? []`。相对固定基线仍是同九个生产文件，生产+88/-108，净减20；既有测试+4/-4，无新增永久测试。
- 完整代码diff记录：`/home/bsunas/.local/share/opencode/tool-output/tool_23a3a19c5001SuB4tggpy8B2CU`。A组之外索引和工作树由其他组继续维护，本任务仅stage自身两个修改文件。
- `bun /tmp/opencode/group-a-read-probe.ts --current`（packages/core）：PASS，128->32资格访问；2500组输入/4406份正文逐字一致；64组版本组合一致。
- `bun /tmp/opencode/group-a-goal-probe.ts`（packages/core）：PASS，307命令/1535进度决策一致。
- `bun test --timeout 30000 --only-failures test/session-runner-message.test.ts test/tool-read-filesystem.test.ts test/tool-read.test.ts test/tool-edit.test.ts test/tool-bash.test.ts`（packages/core）：77 pass/0 fail，5038断言。
- `bun test --timeout 30000 --only-failures test/tool/read.test.ts test/tool/grep.test.ts test/tool/shell.test.ts`（packages/opencode）：173 pass/0 fail，726断言。
- 两包各执行`bun typecheck`：PASS。
- `bun script/guard/check.ts . --files packages/core/src/tool/read-presentation.ts`（root）：1文件、0错误、0提示。
- `bun script/guard/check.ts . --staged --files packages/core/src/session/goal-progress.ts,packages/core/src/session/runner/to-llm-message.ts,packages/core/src/shell.ts,packages/core/src/tool/bash.ts,packages/core/src/tool/edit-feedback.ts,packages/core/src/tool/read-presentation.ts,packages/core/test/tool-read-filesystem.test.ts,packages/opencode/src/tool/grep.ts,packages/opencode/src/tool/read.ts,packages/opencode/src/tool/shell.ts`（root）：10文件、0错误、0提示。旧unneeded信息在允许基线内；read-presentation当前defensive-check为6，不改任何规则和基线。
- `git diff --check`及`git diff --cached --check`：PASS。
- V1 Goal命令按第18节重跑：仍0pass/8fail，同基线SQLite setup失败；日志`/home/bsunas/.local/share/opencode/tool-output/tool_23a39045d001oYTFr56jjl03AV`。F-01保留；无新增失败或放宽断言。
- 路径分类仍为原主路径/既有兼容，新增fallback与生产诊断面均0。独立实现审计已批准；正常hook提交待完成。

### R1 Actual Files and Diff

九个计划生产文件全部按R1修改，无新增生产文件；一个已有测试只迁移四处调用。限定路径生产差分 +85/-104，共189行，净减19行；测试 +4/-4。ReadPresentation 文件净增16行，其他调用方删除重复职责，未按删行配额扩大重构。

| File | Added | Deleted |
| --- | ---: | ---: |
| core/src/session/goal-progress.ts | 2 | 13 |
| core/src/session/runner/to-llm-message.ts | 9 | 17 |
| core/src/shell.ts | 10 | 0 |
| core/src/tool/bash.ts | 1 | 2 |
| core/src/tool/edit-feedback.ts | 4 | 8 |
| core/src/tool/read-presentation.ts | 51 | 35 |
| opencode/src/tool/grep.ts | 0 | 15 |
| opencode/src/tool/read.ts | 7 | 6 |
| opencode/src/tool/shell.ts | 1 | 8 |
| core/test/tool-read-filesystem.test.ts | 4 | 4 |

路径前缀均为 packages/。其他组已提交的B/C/D文件、无关config和工具禁用修改不属于本diff。完整差分工具记录：`/home/bsunas/.local/share/opencode/tool-output/tool_2363872af001GaQuX4FPrWMJRt`。

实现中的私有 findOverlap/computeUnreadRanges 沿原算法拆分，只接收 analyzeRead 已筛选候选；不再是可绕过一次筛选的公开分析出口。nativeReadPage 是共享内容证明的结构化取页部分；调用方不再保有重复证明。没有平行实现或转发兼容层。

### Red-Green Test Evidence

原始Read工作量红信号128次保持为固定基线证据；实际模块绿信号32次。没有新增永久测试；既有输出和业务断言保持。

首次合并算法时本地shape检查报告 cc-excess；按同一批准算法把最佳交集和未读范围保留为私有函数，Native结构化取页与实际可见正文证明分开，未增加判断或数据路径。随后shape错误归零；defensive-check提示来自原消费者检查集中到owner，仅为非阻断计数提示。

首次Core typecheck指出 read.coveredBy 持久字符串与内部区间在对象展开处混合；实际render调用显式传入本次分析的stub.coveredBy，持久metadata仍在出口格式化为字符串。随后两包typecheck通过。

### Verification Commands and Results

均使用用户指定的现有 Bun1.4.5，在包含B/C/D已提交内容的5824f7fb6集成树执行。

| Command | CWD | Result |
| --- | --- | --- |
| bun /tmp/opencode/group-a-read-probe.ts --current | packages/core | PASS；128->32；2500 cases / 4406 byte-identical outputs |
| bun /tmp/opencode/group-a-goal-probe.ts | packages/core | PASS；307 commands classification相同；1535 evidence/gate decisions相同 |
| bun test --timeout 30000 --only-failures test/session-runner-message.test.ts test/tool-read-filesystem.test.ts test/tool-read.test.ts test/tool-edit.test.ts test/tool-bash.test.ts | packages/core | 77 pass / 0 fail / 5038 assertions |
| bun test --timeout 30000 --only-failures test/tool/read.test.ts test/tool/grep.test.ts test/tool/shell.test.ts | packages/opencode | 173 pass / 0 fail / 726 assertions |
| bun typecheck | packages/core | PASS |
| bun typecheck | packages/opencode | PASS |
| bun test --timeout 30000 --only-failures test/session/prompt.test.ts -t 'goal progress gate' | packages/opencode | 同基线8 fail / 0 pass；SQLite在Goal setup拒绝SELECT；Follow-up F-01 |
| git diff --check | root | PASS |
| 限定路径diff/stat、旧分析与分类符号搜索 | root | 9生产+1测试，无生产旧分析出口/重复分类定义 |
| git diff --quiet 2543d81617140c42c576c33724fb898b2d3193e3 -- packages/core/src/session/info.ts packages/core/src/session/store.ts packages/core/src/session/goal.ts packages/core/src/database/sqlite.bun.ts packages/opencode/test/session/prompt.test.ts | root | PASS，基线失败链未改 |

最终V1 Goal失败日志：`/home/bsunas/.local/share/opencode/tool-output/tool_236388918001nlhW113iniTf83`。P2脚本读取固定基线原函数，内存编译后与当前Shell/Goal比较；不在测试里复制业务算法。commit hook仍待提交时正常执行。

### Original Feedback-Loop Result

已重新执行实际实现P1，同32项高重叠输入由128降为32次同版本资格访问；候选筛选次数下降75%，不把该数字外推成端到端提速。模型格式对照保持一致。

### Actual Secondary and Replacement Path Inventory

与第11节一致。exact/covering/high/overlap/普通结果、Execute bypass、旧历史不具备证据时保持正文都是既有主路径分支。新增备用成功路径0，新生产诊断路径0。未增加catch/retry/cache/配置、public Schema或依赖包。

### Remaining Unverified Items

F-01：完整V1 Goal orchestration仍受基线SQLite查询深度限制；实际失败重跑并记录，不宣称该整链通过。其被改动的分类和进度决策分别通过Native既有测试及固定基线P2对照。没有端到端性能百分比承诺；Windows/macOS未实机运行，字符串政策不改。独立实现审计已批准；提交仍待完成。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings | F-01 Follow-up | APPROVE | ses_dc9da4004ffeFRjsyTEgrrvKgQ |
| 2 | R2 | yes | No blocking findings | F-01 Follow-up | APPROVE | ses_dc5d044f9ffesp7QD1tpOEhVoS |
| 3 | R3 | yes | No blocking findings | F-01/F-02 Follow-up | APPROVE | ses_dc46e9c54ffeDPF9KF9bA3S1Jd |

### R3 原样实现审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

本轮独立重跑结果为 **0 pass、8 fail**，错误仍为 `VIEWs and/or subqueries nested too deep`。

失败发生于初始化链：

`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:47` → `packages/core/src/database/sqlite.bun.ts:76`。

已确认该链及测试相对固定基线的差分为空，继续保留为 Follow-up。本轮日志：

`/home/bsunas/.local/share/opencode/tool-output/tool_23b9e244f001wbTC7r7IpNaeZN`

本次改动涉及的分类、证据吸收与 gate 决策通过了 Native 既有测试和固定基线对照；完整 V1 orchestration 的验证缺口继续显式保留。

### F-02 Guard 注释误识别继续归检查器 owner

`script/guard/rules.ts:200` 与 `script/guard/identity.ts:77–84` 的注释匹配问题仍是既有检查器问题。R3 已按批准方案删除 Shell 冗余说明，保留实际环境读取；A 组完整 Guard 已通过。

## Rejected speculation

- **恢复双侧指纹类型检查：不采纳。** 历史入口保留 `ReadRangeMeta` 校验，实际 producer 提供受约束字段；非空指纹与严格相等保持原判定。见 `packages/core/src/tool/read-presentation.ts:14–34,55–58`。
- **共享 Native 证明需要再次解码：不采纳。** 两个入口已完成收窄，共享函数接收 typed page。见 `packages/core/src/session/runner/to-llm-message.ts:243–244`、`packages/core/src/tool/edit-feedback.ts:30–33`。
- **Grep 后置空结果仍需防御：不采纳。** 前置分支处理全部空数组，后续 `map` 和正数上限 `slice` 保持非空。见 `packages/opencode/src/tool/grep.ts:148–185`。

## Requirement and traceability coverage

已完整核查原始要求、批准的 R3、相对固定基线的全部 A 组代码差分、测试调用迁移、R2→R3 增量，以及直接受影响的生产者与消费者。

| 范围 | 实现核查 |
|---|---|
| Read 一次覆盖分析 | `packages/core/src/tool/read-presentation.ts:61–99` 统一候选筛选，保留 exact／covering／high 优先级、稳定交集选择和原阈值；联合范围仅用于未读指引。 |
| 模型正文与 metadata | V1 `read.ts:626–695`、Native `to-llm-message.ts:247–261` 保留 Execute bypass、覆盖源 EOF 信息、提醒替换边界和字符串 `coveredBy` 出口。 |
| Native 可见性与编辑反馈 | `read-presentation.ts:165–178` 统一完整内容证明；两个历史入口保留原解码及各自 provider、pruned、完成时间条件。 |
| Shell／Goal 分类 | `packages/core/src/shell.ts:527–535` 持有原四组正则，三个消费者复用；错误识别、签名、去重和进度状态转换保持原位。 |
| Grep 精简 | 仅删除不可达后置分支，保留空结果、timeout、partial、非空限量和模型文案。 |
| R3 Revision Delta | 四个生产文件的增量与批准方案一致：恢复历史入口解码、共享证明接收 typed page、删除内部重验与二次展开、删除一行 Shell 冗余说明。 |
| 测试与范围 | 四处既有测试仅迁移调用，原断言保持；每处任务差分均映射至 R3，无新增永久测试、包依赖、公开 Schema、配置或恢复路径。 |

**本轮独立执行结果：**

| 检查 | 结果 |
|---|---|
| 实际 Read 实现对照固定基线 | 通过；资格访问 **128 → 32**；**2,500** 组输入、**4,406** 份正文逐字一致；**64** 组版本组合一致 |
| Shell／Goal 对照固定基线 | 通过；**307** 条命令分类、**1,535** 次证据与 gate 决策一致 |
| Core 定向回归 | **77 pass / 0 fail**，5,038 次断言 |
| Opencode 定向回归 | **173 pass / 0 fail**，726 次断言 |
| 两包分别执行 `bun typecheck` | 均通过 |
| 十个 A 组暂存代码／测试文件 Guard | **0 错误、0 提示** |
| 固定基线完整任务差分检查 | 通过 |
| 被测工作区文件与暂存文件比较 | 差分为空 |

验证使用现有 **Bun 1.4.5**。十个代码／测试文件在验证前后的内容哈希一致。

## Primary-path and fallback verdict

通过。

覆盖分析、Native 完整内容证明、验证命令分类和 Grep 空结果处理均保留一个权威实现。旧公开分析入口、重复正文证明、重复分类和不可达分支已删除。

普通正文、重叠提示、三类 stub、Execute bypass 和旧历史兼容呈现保持既有合同。新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。

## Code quality verdict

通过。

完整生产差分为 **+88/-107，净减 19 行**；既有测试为 **+4/-4**。内部辅助函数服务于同一分析或内容证明路径；R3 使用已有参数类型表达收窄结果，未引入类型绕过、平行实现、测试专用生产代码或无关重构。

当前规则下的完整 A 组 Guard、类型检查和行为回归均通过。机械规则、既有断言、权限与持久化边界保持。

## Release verdict

**APPROVE — 批准 R3 对应的本次完整 A 组实现 diff。**

批准范围为固定基线 `2543d81617140c42c576c33724fb898b2d3193e3` 上、本轮核查的九个生产文件、一个既有测试文件及 canonical 记录。

原样记录本轮 verdict 后，可转入 `verified`，再按原授权限定 A 组路径重新提交，并正常执行提交 hooks。该结论仅适用于本次精确审计快照。

### R2 原样实现审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。方案审计的 N-01 已在 `docs/plans/group-a-read-progress-simplification.md:21` 修正：当前 HEAD、A/C 共用暂存区及限定路径提交要求与实际状态一致。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

本轮独立重跑后仍为 **0 pass、8 fail**，错误为 `VIEWs and/or subqueries nested too deep`。

失败发生于 Goal 初始化链：

`packages/opencode/test/session/prompt.test.ts:6271` → `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:44` → `packages/core/src/database/sqlite.bun.ts:76`。

该链及测试相对固定基线的差分为空，继续保留为 Follow-up。实际日志：

`/home/bsunas/.local/share/opencode/tool-output/tool_23a3da8f6001GKobBE2maH27wp`

完整 V1 orchestration 的验证缺口继续显式保留；本次改动涉及的分类、证据吸收和 gate 决策已通过 Native 既有测试与固定基线对照。

## Rejected speculation

- **恢复双侧指纹类型检查：不采纳。** 历史入口保留 `ReadRangeMeta` 校验，当前页由真实 producer 生成；在字符串或缺失的契约内，`!a.fp` 与严格相等保持原版本判定。见 `packages/core/src/tool/read-presentation.ts:14–34,55–58`。
- **恢复 `unread` 默认值：不采纳。** 两个生产调用均传入 `analysis.unread`，见 `packages/opencode/src/tool/read.ts:641–651`、`packages/core/src/session/runner/to-llm-message.ts:252`。
- **恢复 Grep 后置空结果分支：不采纳。** 前置处理之后，`map` 与正数上限 `slice(0, 64)` 保持非空，删除点不可达。见 `packages/opencode/src/tool/grep.ts:148–185`。

## Requirement and traceability coverage

已完整核查原始 A 组要求、批准的 R2、相对固定基线的全部代码差分、既有测试调用迁移及直接受影响的生产者和消费者。

| 范围 | 核查结果 |
|---|---|
| Read 一次覆盖分析 | `packages/core/src/tool/read-presentation.ts:61–99` 只筛选一次候选，保留 exact／covering／high 优先级、稳定交集选择和原阈值；联合未读范围仅用于原指引文案。 |
| 模型正文与 metadata | `packages/opencode/src/tool/read.ts:626–695` 和 `packages/core/src/session/runner/to-llm-message.ts:240–260` 保留 Execute bypass、覆盖源 EOF 信息、提醒替换边界与字符串 `coveredBy` 出口。 |
| Native 完整可见性复用 | `packages/core/src/tool/read-presentation.ts:165–179` 统一内容证明；runner 与 `packages/core/src/tool/edit-feedback.ts:26–36` 保留各自 provider、pruned、完成时间筛选。 |
| Shell／Goal 分类合一 | `packages/core/src/shell.ts:528–536` 持有原四组正则；Native Bash、V1 Shell 和 Goal 均调用该入口，错误识别、签名、去重及进度状态转换保持原位。 |
| Grep 精简 | 仅删除不可达后置分支；前置空结果、timeout、partial、非空限量与模型文案保持。 |
| R2 Revision Delta | 相对 R1 仅精简 ReadPresentation 的指纹检查、将内部 `unread` 参数改为必传并删除默认值；与批准方案一致。 |
| 测试与范围 | 四处既有测试仅迁移调用，原断言保留；九个生产文件的每处差分均对应 R2，未增加永久测试、依赖包、公开 Schema、配置或恢复路径。 |

**本轮独立执行结果：**

| 检查 | 结果 |
|---|---|
| 实际 Read 实现对照固定基线 | 通过；资格访问 **128 → 32**；**2,500** 组输入、**4,406** 份正文逐字一致；**64** 组版本组合一致 |
| Shell／Goal 对照固定基线 | 通过；**307** 条命令分类、**1,535** 次证据与 gate 决策一致 |
| Core 定向回归 | **77 pass / 0 fail**，5,038 次断言 |
| Opencode 定向回归 | **173 pass / 0 fail**，726 次断言 |
| 两包分别执行 `bun typecheck` | 均通过 |
| 十个 A 组暂存代码／测试文件 Guard | **0 错误、0 提示** |
| 实际 ReadPresentation 单文件 Guard | **0 错误、0 提示**；原 `9 > 6` 阻断已消除 |
| 完整差分与暂存差分检查 | 均通过；被测代码与暂存代码一致 |

检查使用现有 **Bun 1.4.5**。验证前后十个代码／测试文件的内容哈希一致。

## Primary-path and fallback verdict

通过。

覆盖分析、Native 完整内容证明、验证命令分类和 Grep 空结果处理均保留一个权威实现。旧公开分析入口、重复证明块、重复分类及不可达分支已删除。

普通正文、重叠提示、三类 stub、Execute bypass 和历史兼容呈现保持既有合同。新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。

## Code quality verdict

通过。

完整生产差分为 **+88/-108，净减 20 行**；既有测试为 **+4/-4**。私有辅助函数承担实际算法或类型收窄边界；新增及改写注释解释必要约束，未引入类型绕过、平行实现、测试专用生产代码或无关重构。

机械规则、基线、既有测试断言和权限路径保持。方案审计后增加的两项精简均已落到实际实现，并通过类型检查、行为对照与 Guard。

## Release verdict

**APPROVE — 批准 R2 对应的本次完整 A 组实现 diff。**

批准范围为固定基线 `2543d81617140c42c576c33724fb898b2d3193e3` 上、本轮核查的九个生产文件、一个既有测试文件及 canonical 记录；当前集成 HEAD 为 `dd5550ea845690cebaf515fb2e73e24262c6536f`。

原样记录本轮 verdict 后，可转入 `verified`，再按原授权限定 A 组路径重新提交，并正常执行提交 hooks。该结论仅适用于本次精确审计快照。

### R1 原样实现审计结果

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

### F-01 V1 Goal 完整集成验证仍受基线 SQLite 错误阻塞

已核查实施后的原始日志：**0 pass、8 fail**，均在 `SessionGoal.set` 的初始化路径出现 `VIEWs and/or subqueries nested too deep`，尚未进入本次修改的分类逻辑。

失败链为 `packages/core/src/session/goal.ts:142` → `packages/core/src/session/store.ts:47` → `packages/core/src/database/sqlite.bun.ts:76`。该链和相关集成测试相对固定基线的差分为空，继续保留为 **Follow-up**。

完整 V1 Goal orchestration 的验证缺口仍存在；本次修改涉及的分类、证据吸收和 gate 行为已分别通过 Native 既有测试及固定基线 P2 对照。

## Rejected speculation

- Grep 后置空结果分支确实不可达：前置空数组处理之后，`map` 保持长度，正数上限 `slice(0, 64)` 保持非空，无需恢复防御分支。
- Read 的私有 `findOverlap`、`computeUnreadRanges`、`nativeReadPage` 分解同一算法和内容证明过程，未形成第二套分析入口或备用成功路径。
- 未因未知命令、任意畸形历史字段或假设性的可变 getter 扩展输入语言、校验或兼容逻辑。

## Requirement and traceability coverage

已完整审计原始要求、批准的 R1、九个生产文件的全部 diff、四处既有测试调用迁移，以及直接受影响的生产者和消费者。验证结束后重新核对了文件内容哈希，代码与审查快照一致。

| 要求 | 实现核查 |
|---|---|
| Read 一次覆盖分析，INV-01/03/04 | `packages/core/src/tool/read-presentation.ts:62–100` 只筛选一次同版本候选，以稳定最大交集替代排序，仅在 high-overlap 分支计算联合未读范围。exact、covering、high 的优先级和原阈值保留。 |
| 模型呈现和 metadata 保持，INV-01/03 | `packages/opencode/src/tool/read.ts:626–651` 保留 Execute bypass；`packages/core/src/session/runner/to-llm-message.ts:240–260` 保留历史更新顺序、覆盖源 total/totalExact 和提醒替换边界。两个 metadata 出口继续写入字符串 `coveredBy`。 |
| Native 完整可见性复用，INV-02 | `packages/core/src/tool/read-presentation.ts:166–180` 承接原内容证明；runner 和 `packages/core/src/tool/edit-feedback.ts:26–36` 保留各自 provider、pruned、完成时间条件。编辑及 apply-patch 反馈消费者的时效语义保持。 |
| Shell/Goal 分类合一，INV-05 | 原四组正则集中到 `packages/core/src/shell.ts:528–536`；两代工具和 Goal 均调用该入口。错误识别、输出签名、去重和 gate 状态转换保持原位。 |
| Grep 精简，INV-06 | `packages/opencode/src/tool/grep.ts:148–185` 保留全部前置空结果、timeout、partial 和限量处理，仅删除后置不可达分支。 |
| 范围和质量约束，INV-07/08 | 全部任务 diff 对应 R1；无新增包依赖、配置、公开 Schema、缓存、重试或永久测试。四处测试只迁移调用，原断言保留；无关工作区修改保持原状。 |

**本轮独立执行结果：**

| 检查 | 结果 |
|---|---|
| P1：实际实现对照固定基线 | **通过**；资格访问 128 → 32；2,500 个输入、4,406 份呈现文本逐字一致 |
| P2：Shell/Goal 对照固定基线 | **通过**；307 条命令分类一致，1,535 次证据与 gate 决策一致 |
| Core 定向回归 | **77 pass / 0 fail**，5,038 次断言 |
| Opencode 定向回归 | **173 pass / 0 fail**，726 次断言 |
| Core `bun typecheck` | **通过** |
| Opencode `bun typecheck` | **通过** |
| `git diff --check` | **通过** |

检查使用现有 **Bun 1.4.5**。工作量下降仅对应候选资格筛选，未外推为端到端性能收益。

## Primary-path and fallback verdict

通过。

- 覆盖分析由 `analyzeRead` 统一持有，旧公开分析出口已删除。
- Native 完整内容证明由 `visibleNativeRead` 统一持有，两个消费者的重复证明块已删除。
- 验证命令分类只保留一份政策。
- Grep 空结果继续由原前置分支处理。

新增备用成功路径为 **0**，新增生产诊断决策面为 **0%**。普通正文、重叠提示、三类 stub、Execute bypass 和历史兼容呈现均保持既有合同。

## Code quality verdict

通过。

生产 diff 为 **+85/-104，净减 19 行**；既有测试为 **+4/-4**。新增私有辅助函数承担实际算法或类型收窄边界，未引入平行实现、转发兼容层、类型绕过或测试专用生产代码。新增及改写注释符合本次边界说明需要。

必需的定向回归、类型检查和差分检查已独立执行。F-01 的基线集成失败单独保留，提交 hook 留待正常提交时执行。

## Release verdict

**APPROVE — 批准 R1 对应的本次完整实现 diff。**

批准范围为固定基线 `2543d81617140c42c576c33724fb898b2d3193e3` 上、本轮审查并验证的九个生产文件、一个既有测试文件及 canonical 记录；当前集成 HEAD 为 `5824f7fb644a1a0263f5d2e02f13709b262b981a`。

原样记录本轮 verdict 后，可转入 `verified`，再按原授权提交限定路径。该结论仅适用于本次精确审计快照。
