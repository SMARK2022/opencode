# Canonical Implementation Plan: Retry Delay Caps

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原文，见第 1 节
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-30
>
> Pre-R1 baseline: 5f6f5b413fb80fc4f8e47325e505894450478474
>
> Target: verified-implementation-and-commit

本文件是唯一实施规范，描述固定基线到目标的完整改动。

## 1. Verbatim Requirement

初始需求：

> 下面需要你完整给我检查一下我们当前这个网络层的Retry逻辑。我因为我当前发现好像这个无论任何的重试，它是Retry最高的时间都是30分钟。但是其实很多情况下是这样的，比如说像是我觉得是这样的，就是可能很多情况下这个Retry逻辑，你看一看，那你能不能有效的调整一下？就是Read Only去看一下，然后我希望最长时间呢是10分钟，对。然后同时也有很多的一些Retry逻辑是不太符合常理的，就比如说像是一些网络层499啊，或者说一些那个超时断开，这种的重试的话，那就短一点重试嘛，最长重试时间是1分钟就OK了。read only 去看一

用户随后授权实施和提交，并规定先独立方案审计、再实施及独立实现审计：

> - **目标终态**：<verified-implementation-and-commit>
>
> OK，那现在这样的话是我希望你修改的生产文件数量尽可能少，按照polynomial的原则。同时相应的修改的行，生产文件行数呢不超过32行，测试文件修改行数呢也不超过64行。所以我希望你按照这套逻辑去将之前那个逻辑思想去调整一下，修改一下。然后不要去加设这个什么次数上限，就是单次上限就有个保护就OK了，不要做过多东西，按照我的理解，我只是希望你去调整相应单次上限即可。

最新验证范围约束：

> 不要去大幅度跑测试啊等等一些东西，因为当前我们的时间非常紧迫，我希望在几分钟之内有效的完整去进行。

按最新原文，时间指每次失败后的等待上限。修改等待计算，不扩大哪些错误可以重试的集合；不新增次数上限或累计期限。工作流的独立审计、固定基线、TDD、中文提交及保护无关改动要求继续适用。

## 2. Explicit Non-Goals

不改变 retryable、HTTP 错误分类、请求超时、累计预算、次数合同、取消、工具重放边界、消息协议、配置和生成代码。不修复历史负数头解析，不把普通响应头改走无头分支，不扩展原生 499/408 的重试资格。生产修改集中于现有等待上限 owner。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| 根 AGENTS.md | 最小改动；Core 拥有策略；package-local 测试和 bun typecheck |
| packages/opencode/AGENTS.md、test/AGENTS.md | 复用现有公共 seam 与测试夹具 |
| packages/llm/AGENTS.md | 原生错误类型与 HTTP transport 独立于 Session |
| CONTEXT.md | 保留 Provider Turn、工具结算和取消边界 |
| docs/adr/README.md | 当前只有 triage ADR，与等待计算无关 |
| .opencode/policy/first-principles-engineering.md | owner 修复、双向映射、独立审计、Comment Rule |
| .opencode/templates/canonical-plan.md | 本文结构 |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| packages/core/src/session/retry.ts:14,54-125,245-286 | 原生投影、全部等待出口、调度 owner | observed |
| packages/opencode/src/session/retry.ts:2 | 直接导出 Core 策略，无重复实现 | observed |
| packages/opencode/test/session/retry.test.ts:1-201 | delay 公共 seam、原生提示头、无限次数回归 | observed |
| packages/opencode/src/session/processor.ts:1318-1353 | V1 在工具结算后调用同一策略 | reachable |
| packages/core/src/session/runner/llm.ts:636,755 | V2 同一策略，不重放已结算工具 | reachable |
| packages/core/src/session/compaction.ts:350 | 摘要复用同一 delay | reachable |
| packages/core/src/permission/reviewer.ts:194 | V2 reviewer 复用策略，独立总期限不变 | reachable |
| packages/opencode/src/permission/reviewer/service.ts:953 | V1 reviewer 复用策略 | reachable |
| packages/llm/src/schema/errors.ts:110-135、route/executor.ts:225-280 | 原生 Transport tag、HTTP status 和提示来源 | reachable |
| packages/opencode/src/session/message-v2.ts:1775-1819,1939-1992 | SDK timeout、断连投影为 APIError，metadata.code 保留 | reachable |
| 两次本轮 bun -e 断言实验 | 600000/60000 的目标断言均失败，实际 1800000 | observed |

## 5. Current Behavior

Provider HTTP/transport error -> LLMError 或 APIError -> SessionRetry.retryable -> delay -> policy 的 next 与 Effect sleep。

delay 解析毫秒头、秒数/HTTP 日期头、原生 retryAfterMs，或者计算带抖动的指数退避。现有 cap 固定 1800000；有响应头但无有效提示也走此上限。无响应头已有 30000 的更短上限。原生投影递归进入 APIError 分支，Transport tag 会在递归中丢失。次数为 MAX_SAFE_INTEGER。

只修复 cap 产生过长等待的 origin；调度和 UI 是传播/表现位置，无需修改。生产 provider 故障发生在外部，本任务要求修复的行为就是等待上限，不承诺修复远端故障。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 普通限流/过载 + 超长提示 | HTTP 429/503、SDK APIError | 已获得重试资格；提示仍由 delay 解析 | policy -> delay -> cap | SessionRetry | observed |
| 408/499/502/504/524 | APIError 或原生 HTTP 投影 | statusCode 为 number；资格由原策略决定 | 获准错误 -> delay | SessionRetry | contracted |
| 超时、断连、DNS 暂时失败 | SDK message/responseBody/metadata.code；原生 Transport | 原生 tag 明确；旧路径保留文本或 code | 同一 delay | SessionRetry | reachable |
| 无头网络失败和流错误事件 | APIError/ProviderErrorEvent | 无头原上限仅 30 秒 | policy -> delay | SessionRetry | observed |
| 用户中止/已执行工具 | caller 的中断及结算分支 | 不由 delay 决定是否继续 | 保持原路径 | caller | contracted |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | 通用单次等待最多 600000ms | 用户明确 10 分钟 | 超长毫秒头、原生 hint、高 attempt 用例需更新 |
| INV-02 | 已获准的网络类错误单次最多 60000ms，较短等待保持 | 用户明确 499/超时/断开 1 分钟 | 增补 delay 表驱动用例 |
| INV-03 | 次数、资格、累计时间、取消和请求超时原样保留 | 用户限定只改单次上限 | 既有 retryable、policy、8 次持续重试用例 |
| INV-04 | 无头 30 秒、提示优先级、零值、过期日期、抖动继续有效 | baseline 既有合同 | 既有 delay 测试 |
| INV-05 | 一个生产文件，生产增删合计 <=32；测试增删合计 <=64 | 用户行数/文件要求，按严格增删合计计数 | git diff --numstat |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | cap 采用 1800000 | SessionRetry.delay/cap | 普通 Retry-After 3600 秒返回 1800000 |
| INV-02 | cap 没有收到错误信息，所有类型上限相同 | SessionRetry.delay/cap | status 499 + Request timed out 同样返回 1800000 |

本轮反馈命令在 packages/llm 执行，均 exit 1，约 1 秒，未联网、未改文件：

```powershell
bun -e 'import { strict as assert } from "node:assert"; import { SessionRetry } from "../core/src/session/retry"; import { SessionV1 } from "../core/src/v1/session"; const error = new SessionV1.APIError({ message: "busy", isRetryable: true, responseHeaders: { "retry-after": "3600" } }); const actual = SessionRetry.delay(12, error, 0); console.log({ expectedMs: 600000, actualMs: actual }); assert.equal(actual, 600000);'
bun -e 'import { strict as assert } from "node:assert"; import { SessionRetry } from "../core/src/session/retry"; import { SessionV1 } from "../core/src/v1/session"; const actual = SessionRetry.delay(12, new SessionV1.APIError({ message: "Request timed out", statusCode: 499, isRetryable: true, responseHeaders: { "retry-after": "3600" } }), 0); console.log({ expectedMs: 60000, actualMs: actual }); assert.equal(actual, 60000);'
```

实验测的是实际生成的毫秒数，无需真等待 30 分钟。所有 delay 出口继续受本地 cap 管理；原生递归返回以原始错误选择的上限再裁剪，保住 Transport 身份。

另已执行相同 seam 的 `statusCode: 503, message: "request time out", Retry-After: 3600` 断言实验：`retryable=true, actualMs=1800000, expectedMs=60000`，exit 1。`retry.ts:71` 已识别 `time out`，上限判定须一并覆盖。

按当前设计的完整候选新增行在内存中统计，17 行、平均 49 字符、最长 199 字符，预计删除 8 行、增删合计 25；分别低于 hook 的 56/200 字符及用户 32 行上限。实际 diff 仍须由同一 hook 最终校验。

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 单次等待裁剪 | 私有 maxDelay + 公共 delay 内本地 cap | 返回下一次等待毫秒数 | 所有消费者已复用 | 无需在 processor、UI、transport 重复裁剪 |
| 错误重试资格 | 现有 retryable/LLM reason | 判定是否重试 | 不属于本次修改 | 不把 delay 的分类变成资格变更 |

## 10. Single Approved Primary-Path Design

1. 将 RETRY_MAX_DELAY 改为 600000，移除过时的四行 30 分钟历史注释。
2. 原全局私有 cap 改为 maxDelay(error)，只返回 60000 或 RETRY_MAX_DELAY。无 error 时返回通用上限；原生 Transport 返回 60000，其他原生类型复用 apiError 进入同一 maxDelay；APIError 使用其 data。
3. 网络短上限条件为原生 Transport，或 status 属于 408/499/502/504/524，或上述文本字段包含现有网络故障语义：timeout、timed out、time out、connection、network、socket、fetch failed、failed to fetch、terminated、econn、etimedout、eai_again、enotfound、getaddrinfo、reset before headers、upstream connect。仅选择 60000/600000 上限，不改变错误资格。
4. delay 定义本地 cap(ms)，使用闭包中的 error 调用 maxDelay，执行 Math.min；既有 cap 调用保持单实参。原生递归返回也调用这个 cap，避免丢失 Transport tag。无新公共接口，无新解析器、状态、配置、fallback。
5. 保留已有 30000 无头裁剪、提示解析、指数和抖动。普通有头无有效提示仍使用通用上限；这是最新“只调整相应单次上限”的边界。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| 原生投影及 APIError 提示解析 | current | primary-contract branch | 仅计算等待 | 原有 | preserve |
| 同一 cap 的网络/通用上限 | proposed | primary-contract branch | 仅计算等待 | 全部新增决策 | preserve |
| 无头 30 秒、提示优先级 | current | primary-contract branch | 仅计算等待 | 原有 | preserve |
| diagnostic / alternate success | none | 不适用 | no | 0% | 无新增 |

## 12. Workaround Deletion and Replacement

移除被新合同替代的 1800000 值及过时注释；没有失效的运行时 workaround 需要另删。保留原生日期/零提示兼容逻辑。

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 | 全部 delay 出口 | core/session/retry.ts 常量 | 更新 10 分钟及 native hint、高 attempt 断言 |
| INV-02 | maxDelay(error) -> 本地 cap | 同文件，类型/状态/文本选择短上限 | 网络表驱动 + native Transport；秒/毫秒/日期/普通头 |
| INV-03/04 | 不变的 retryable/policy 和原解析 | 不改调用方、资格、次数或总时限 | 既有 retry.test.ts 全文件 |
| INV-05 | 两个代码文件及 plan | git 增删统计 | numstat 机械校验 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 通用 cap 值 600000 | INV-01 | 已运行 red | 旧常量为 1800000 |
| 私有 maxDelay(error) 选择上限 | INV-02 | 已运行 red；原生类型/旧 metadata 来源 | 旧 cap 仅见毫秒数，无法按类别限制 |
| delay 内本地 cap(ms) 复用 maxDelay(error) | INV-02/04 | 全部等待出口属于同一 delay；提交钩子限制新增行密度 | 闭包复用 error，保留现有调用形式并避免重复长实参 |
| 原生递归结果再用同一个 cap | INV-02/04 | 投影只保留通用字段 | 投影不保留 Transport tag；不新增公开字段 |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| packages/core/src/session/retry.ts | modify | 单次上限选择与原等待裁剪 | 增删合计约 28，硬上限 32 |
| packages/opencode/test/session/retry.test.ts | modify | 更新原期望，增加公共 delay 网络矩阵 | 增删合计约 55，硬上限 64 |
| docs/plans/retry-delay-caps.md | add | 唯一方案、证据及审计记录 | 不计生产/测试预算 |

## 16. TDD Behavior Slices

公共 seam 为现有 SessionRetry.delay，用户委托按此工作流实施，复用已有测试位置。

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 通用长等待断言 600000 | 实际 700000 或 1800000 | 修改常量和过时注释 | native hint/高 attempt |
| 2 | 网络类别长等待断言 60000，包括 HTTP 503 正文的 request time out | 实际超过 60000 | maxDelay(error) 与本地 cap | 状态/文本/metadata/native Transport、各提示来源 |

每片先修改测试运行 red，再改对应生产代码运行 green。新增断言只检出 pre-R1 已有问题；短等待、资格和无限次数回归复用既有断言。

## 17. Comments

无新增注释；删除因上限变化失真的历史注释。测试名称说明意图。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| 第 8 节两条 bun -e | packages/llm | 原始反馈从 red 到 green |
| bun test ./test/session/retry.test.ts --timeout 30000 | packages/opencode | 唯一定向测试文件，包含原资格/次数回归 |
| bun typecheck | packages/core | 修改 owner 的包级类型检查；失败必须定位是否基线 |
| git diff --check | repository root | 空白检查 |
| git diff --numstat -- packages/core/src/session/retry.ts packages/opencode/test/session/retry.test.ts | repository root | 严格增删预算 |
| git status --short、git diff、git diff --cached、git log --oneline -10 | repository root | 提交隔离与提交前检查 |

不跑全仓测试、完整构建或线上 provider 故障演练。独立审计各覆盖完整任务路径，复用已运行的机械证据。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 plan | 工作流强制 |
| Files modified | 1 production + 1 test | 共享 owner；复用测试 |
| Files deleted | 0 | 无需删除文件 |
| Production lines | <=32 additions + deletions | 用户硬预算 |
| Test lines | <=64 additions + deletions | 用户硬预算 |
| Generated lines | 0 | 无公开协议变化 |

## 20. Real Risks and Open Decisions

### Open Decisions Requiring the User

无。最新要求明确只修改单次 cap；旧 30 秒更短等待继续保留。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 原生 499/408 未获重试资格 | executor statusReason -> UnknownProvider | 不重试；本次不新增资格 | pre-audit |
| 负数 Retry-After | delay 仅上限裁剪 | 可返回负数；本次不新增下限验证 | pre-audit |
| 普通头走长退避、无累计时限 | retry.ts 原分支和 MAX_SAFE_INTEGER | 原样保留，只有上限下降 | pre-audit |

### Rejected Speculation

不为未来错误类型建立可配置分类器；不加第二调度器、累计预算、次数上限或 defensive fallback。

## 21. Audit Contract

独立 auditor 读取原始需求、完整当前方案、固定基线和直接调用证据，按共享 policy 全范围审计。primary 不加载审计 skill，不以自评代替 verdict。plan 最多 6 轮，implementation 最多 3 轮；blocking 修订须清空批准并复审。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R2 | 8、10、16、22 | B-01：补齐基线已识别的 time out 表达及表驱动断言；执行对应 red 实验 | 无新增状态、接口、文件或 invariant |
| R3 | 8-10、13-16、22-23 | 提交钩子 added-line-length / added-line-max 拒绝：将已验证的上限选择移入 maxDelay，delay 本地 cap 复用 error；不改变分类或测试 | 仅私有函数组织变化；无新增行为、状态、文件或 invariant |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01 | 无 | BLOCK | ses_d3a112eddffe4e4JoLVG6AnrC7 |
| 2 | R2 | yes | No blocking findings | N-01 | APPROVE | ses_d3a112eddffe4e4JoLVG6AnrC7 |
| 3 | R3 | yes | No blocking findings | 无新增项 | APPROVE | ses_d3a112eddffe4e4JoLVG6AnrC7 |

### Round 1 Verdict (Verbatim)

#### Blocking findings

##### B-01 现有超时表达 `time out` 会漏过一分钟上限

- **Violated invariant:** INV-02，已获准的超时错误单次等待最多 60000ms。
- **Evidence class:** reachable。
- **Producer and execution path:** Provider 返回 HTTP 503，正文包含 `request time out`，并附带 `Retry-After: 3600`。原生 HTTP 层保留正文并生成可重试的 `ProviderInternalReason`；内部重试耗尽后，错误进入 Session 的共享 `policy → delay → cap`。
- **Source evidence:**
  - `packages/core/src/session/retry.ts:71` 已明确识别 `request/response/stream/read … time out`，这是当前支持的超时表达。
  - `packages/llm/src/route/executor.ts:205`、`:272`、`:288` 保留 HTTP 错误正文、提示头并生成可重试错误，上游不会将 `time out` 统一改写成 `timeout` 或 `timed out`。
  - `packages/core/src/session/runner/llm.ts:636`、`:755` 将该错误交给共享重试策略。
  - `packages/core/src/session/retry.ts:101`、`:260` 将提示时间转成实际调度等待。
- **Canonical-plan evidence:** 第 10 节第 3 项，`docs/plans/retry-delay-caps.md:128`，只列出 `timeout`、`timed out`，漏掉 `time out`；HTTP 503 也不属于列出的短上限状态码。
- **Responsibility owner:** `SessionRetry.delay/cap` 的等待类别判定。
- **Concrete behavioral consequence:** 按 R1 实施，上述已获准的超时错误仍会等待 **600000ms（10 分钟）**，超过要求的 **60000ms（1 分钟）**。
- **Pre-R1 baseline behavior on the same path:** 等待 1800000ms。R1 虽然缩短等待，但仍未完成原始需求明确要求的超时上限。
- **Minimal correction direction:** 在现有 cap 判定中覆盖仓库已支持的 `time out` 表达，并将这个长 Retry-After 场景加入现有表驱动测试，保持单生产文件和行数预算。

#### Non-blocking findings

无。

#### Follow-up

以下行为沿用基线，保留为独立后续事项：

- 原生 HTTP 408/499 通常生成不可重试的 `UnknownProviderReason`，本次只调整已获准错误的单次等待，不扩大资格。依据：`packages/llm/src/route/executor.ts:259-280`、`packages/llm/src/schema/errors.ts:149-157`。
- 负数 Retry-After 仍可能返回负等待值；当前解析和 cap 仅限制上限。依据：`packages/core/src/session/retry.ts:76-106`。

#### Rejected speculation

- 不要求新增次数限制、累计期限、配置开关或第二套调度器。
- 无头错误已有 30 秒上限，保留它满足“一分钟以内”的要求。
- 不因调整等待上限，扩展到请求超时、取消、工具重放或 UI 重构。

#### Requirement and traceability coverage

本轮覆盖 R1 全文、全部计划改动，以及 V1/V2 Session、压缩、两套 reviewer 的共享策略调用路径；核对了原生 HTTP/Transport、SDK 错误投影和现有 delay/policy 测试。Git HEAD 与计划固定基线 `5f6f5b413fb80fc4f8e47325e505894450478474` 一致。

| 要求 | 审计结果 |
|---|---|
| INV-01：通用单次最多 10 分钟 | 常量及全部等待出口的修改方向覆盖要求 |
| INV-02：网络/超时单次最多 1 分钟 | **B-01 阻塞** |
| INV-03：保留资格、次数、累计时间与取消 | 计划保持原 owner 和调用边界 |
| INV-04：保留无头 30 秒、提示优先级、零值、日期与抖动 | 设计及现有回归测试能够承载 |
| INV-05：最少生产文件、生产 ≤32 行、测试 ≤64 行 | 已设置严格增删预算及机械检查，实际数量在实现审计核验 |
| 紧迫时间下的验证范围 | 单测试文件、Core 类型检查和 Git 检查，范围适当 |

现有超长提示和高 attempt 断言对基线具有敏感性；B-01 用例也应直接检测原始缺陷，无需真实等待一分钟。

#### Primary-path and fallback verdict

共享 `SessionRetry.delay/cap` 是正确修复位置。计划继续复用同一等待算法，没有新增备用成功路径，新增诊断决策占比为 0%。

方案级代码质量方向符合最小改动要求：一个生产文件、私有参数扩展、复用现有投影，保持公共接口和依赖不变。B-01 可在该方向内修正。

#### Release verdict

**BLOCK — `docs/plans/retry-delay-caps.md` R1。**

修正 B-01、更新 canonical revision 后，进入下一轮全范围方案审计。

### Round 2 Verdict (Verbatim)

#### Blocking findings

No blocking findings.

B-01 已在方案层解决：R2 将 `time out` 纳入短上限判定，并明确增加 HTTP 503 正文包含 `request time out` 的回归用例。对应 `docs/plans/retry-delay-caps.md:130`、`:179`，与现有超时识别合同 `packages/core/src/session/retry.ts:71` 一致。

#### Non-blocking findings

##### N-01 审计记录需做行政性校正

- `docs/plans/retry-delay-caps.md:244` 标为 “Verbatim”，实际压缩了上一轮 Source evidence，并省略了部分判定章节，应完整保存原审计结果。
- `docs/plans/retry-delay-caps.md:307` 的待执行实现审计仍标记 R1，应随本轮批准记录同步为 R2。

这些记录问题不影响 R2 的设计批准。

#### Follow-up

沿用上一轮分类：

- 原生 HTTP 408/499 的重试资格保持基线，本次只调整已获准错误的等待上限。
- 负数 Retry-After 的下限处理保持基线，留作独立后续事项。

依据：`packages/llm/src/route/executor.ts:259-280`、`packages/core/src/session/retry.ts:76-106`。

#### Rejected speculation

不增加次数限制、累计期限、可配置分类器、第二套调度器或备用成功路径。现有无头 30 秒上限继续保留，无需延长到一分钟。

#### Requirement and traceability coverage

本轮复核了原始需求、完整 R2、全部计划改动及上一轮确认的生产者—消费者路径。相对固定基线的 Git 检查确认，相关生产代码和测试尚未修改；现有 `kettu.ts` 改动与任务无关。

| 要求 | 方案覆盖 |
|---|---|
| 通用单次等待最多 10 分钟 | 修改共享常量，覆盖提示头、原生 hint 和指数退避出口 |
| 网络、超时、断连最多 1 分钟 | error-aware cap；R2 补齐 `time out` |
| 保留更短等待及现有解析规则 | 保留无头 30 秒、零值、日期、提示优先级和抖动 |
| 保留资格、次数、取消与工具边界 | 原调用方和 `retryable/policy` 合同不变 |
| 最少文件及行数预算 | 一个生产文件、一个测试文件；实现阶段用 numstat 核验 ≤32/≤64 |
| 有限验证范围 | 一个定向测试文件、Core 类型检查及 Git 检查 |

Revision Delta 与实际修改一致：补充一个已有超时表达、对应测试要求和证据记录；没有增加状态、接口、文件或 invariant。新增测试针对 pre-R1 缺陷，而非仅针对中间方案。

#### Primary-path and fallback verdict

通过。`SessionRetry.delay/cap` 继续作为单次等待的唯一策略来源，V1/V2 Session、压缩及 reviewer 复用该路径。原生错误投影后的再次裁剪使用同一个 cap，保持 Transport 类型信息对应的上限。

方案级代码质量方向符合要求：复用现有私有函数和投影，无公共接口或依赖扩张；新增备用成功路径为零，诊断决策占比为 0%。

#### Release verdict

**APPROVE — `docs/plans/retry-delay-caps.md` R2，full-scope plan audit。**

批准仅适用于本次读取的 R2。记录批准后可按该版本实施；实际增删预算、定向验证结果及实现行为由独立实现审计核验。

N-01 行政修正：本次记录已补全第一轮 verdict，并将待执行实现审计版本改为 R2；不涉及设计变更。

### Round 3 Verdict (Verbatim)

#### Blocking findings

No blocking findings.

R3 保持原有行为合同，将实现组织调整为 `maxDelay(error)` 选择上限、`delay` 内本地 `cap(ms)` 执行裁剪。该调整与原始需求及已确认的调用路径一致。

#### Non-blocking findings

无新增项。

已直接读取提交钩子日志，确认 R2 被拒绝的原因是：

- 新增行平均长度 **70.4375 > 56**。
- 最长新增行 **221 > 200**。

依据：`.git/guard/logs/规则检查-暂存区-1.log:2-8`。这是需要通过实际检查解决的质量门禁。

#### Follow-up

继续保留既有分类：

- 原生 HTTP 408/499 的重试资格保持基线。
- 负数 Retry-After 的下限处理保持基线。

R3 未扩展到上述事项。

#### Rejected speculation

不要求增加次数限制、累计期限、配置开关或替代调度器。也不要求为私有函数组织调整增加新的业务场景或扩大测试范围。

#### Requirement and traceability coverage

本轮复核了完整要求、R3 设计、Revision Delta、当前实际 diff，以及新增关联的提交钩子规则。

| 要求 | R3 覆盖情况 |
|---|---|
| 通用单次最多 10 分钟 | `maxDelay` 返回 600000，本地 cap 应用上限 |
| 网络、超时、断连最多 1 分钟 | 保留 R2 的类型、状态、文本和 metadata 判定，包括 `time out` |
| 保留无头 30 秒及提示解析规则 | 既有等待分支保持不变 |
| 保留资格、次数、取消与工具边界 | 调用方及 `retryable/policy` 保持不变 |
| 最少生产文件、32/64 行预算 | 仍限定一个生产文件和一个测试文件，实际 diff 须机械核验 |
| 提交钩子质量要求 | R3 明确要求重新通过同一钩子，不修改或跳过规则 |

Revision Delta 与当前状态一致：生产和测试仍是上一轮审计的 R2 内容；R3 尚未实施。现有测试覆盖仍适用，并能检出固定基线中的过长等待。

#### Primary-path and fallback verdict

通过。`maxDelay` 与本地 `cap` 分解的是同一等待算法：前者选择上限，后者统一裁剪。闭包捕获当前 `error`，原生递归返回仍按原始错误的上限裁剪，Transport 身份不会因此丢失。

方案级代码质量方向合理：减少各出口重复传递参数，保留现有单参数调用形式。新增备用成功路径为零，诊断决策占比为 0%。实际行长、复杂度和增删预算以钩子结果为准。

#### Release verdict

**APPROVE — `docs/plans/retry-delay-caps.md` R3，full-scope plan audit。**

批准仅适用于 R3 方案。实施后须重新核验定向测试、Core 类型检查、实际增删预算及此前失败的提交钩子，再完成独立实现审计。

## 23. Implementation Evidence

### Actual Files and Diff

R3 已实施。相对固定基线仅修改 `packages/core/src/session/retry.ts`（17 additions + 8 deletions = 25）和 `packages/opencode/test/session/retry.test.ts`（38 additions + 10 deletions = 48）；新增本 plan。无关 `packages/opencode/script/kettu.ts` 与其他 untracked plan 保持原样。

maxDelay 按空输入、原生类型及 APIError 顺序选择上限。原生 Transport 返回 60000；其他原生类型复用 apiError 后进入同一 maxDelay。delay 内本地 cap 捕获原 error，所有出口使用原单参数形式；原生递归结果再次应用该 cap。没有变更 retryable、policy、次数、累计期限或调用方。测试头数组补充 Record<string, string>[] 上下文类型，解决联合类型产生可选 undefined 属性的问题，断言和数据不变。

### Red-Green Test Evidence

同一命令 `bun test ./test/session/retry.test.ts --timeout 30000`，工作目录 `packages/opencode`：

- 通用上限 red：89 pass / 4 fail，3.81s；期望 600000，实际 700000/1800000。
- 通用上限 green：93 pass / 0 fail，3.08s。
- 网络上限 red：93 pass / 11 fail，2.69s；期望 60000，实际 600000。
- 网络上限 green：104 pass / 0 fail，224 assertions，3.39s。
- R3 组织调整后 green：104 pass / 0 fail，224 assertions，2.93s；测试头数组类型修正后再次 green：104 pass / 0 fail，224 assertions，4.27s。

新矩阵覆盖五个状态码、超时/断连/network 文本、ETIMEDOUT metadata、503 正文 `request time out`，对空头、毫秒头、秒数头、HTTP 日期分别验证；原生 Transport 与无头原生网络提示独立验证。全部新增断言在 pre-R1 的 1800000 上限也会失败。

### Verification Commands and Results

- `bun typecheck`（`packages/core`）：首次报告 cap 递归返回类型推断 TS7023；为该修改函数补充必要的 `: number` 后重跑，exit 0。
- 编辑 guard 首次报告可选链聚合形式圈复杂度超额；改为按现有类型提前返回，复用同一 cap 和 apiError 后通过，无新增行为或状态。
- `git diff --check`（root）：exit 0。
- `git diff HEAD --numstat -- packages/core/src/session/retry.ts packages/opencode/test/session/retry.test.ts`（root）：17/8、38/10，符合 32/64 严格增删预算。
- 最终完整 diff 自查仅有批准的常量、maxDelay 上限选择、delay 本地 cap 及原生递归裁剪和测试变化。无新依赖、配置、生成产物或公共接口。
- R2 提交尝试被 hook 拒绝，未产生 commit：`added-line-length: 70.4375 > 56`；`added-line-max: 221 > 200`。R3 修正了这些规则错误。
- R3 首次运行真实 gate 的规则检查通过；Opencode 测试数组联合类型 TS2322 失败。补充准确的上下文类型后，定向测试通过。
- 工作区直接 `bun typecheck`（packages/opencode）及附加 `--preserveSymlinks` 的检查报告未修改的 `packages/llm/src/schema/messages.ts:45,50,78` 循环类型 TS7022/TS2456；未扩大任务去修改它。仓库真实 gate 对含无关未暂存修改的工作区采用现有 exportIndex/prepareLint 隔离快照，下面的全部类型检查均通过。
- 最终执行 `bun script/guard/gate.ts commit --message .git/COMMIT_EDITMSG`（root），exit 0，144.494s；规则检查通过，Core、Opencode、CLI、Client、Enterprise、SDK-next、Server、Session-ui、TUI、Desktop 十包类型检查全部通过。gate 因无关未暂存修改按既有规则将测试转交 pre-push；本任务的 retry.test.ts 已单独运行通过。

最终 gate 原始输出要点（本会话 shell 工具直接返回，成功输出未另存日志）：

```text
[gate] ✓ 规则检查  暂存区  1m23s
[gate] ✓ 类型检查  packages/client  10.5s
[gate] ✓ 类型检查  packages/core  25.9s
[gate] ✓ 类型检查  packages/cli  26.5s
[gate] ✓ 类型检查  packages/session-ui  26.9s
[gate] ✓ 类型检查  packages/enterprise  27.1s
[gate] ✓ 类型检查  packages/sdk-next  27.7s
[gate] ✓ 类型检查  packages/opencode  36.9s
[gate] ✓ 类型检查  packages/server  36.7s
[gate] ✓ 类型检查  packages/desktop  11.7s
[gate] ✓ 类型检查  packages/tui  27.6s
[gate] – 测试  工作区含未暂存改动  转交 pre-push
```

### Original Feedback-Loop Result

`packages/llm` 通过 `bun -e` 复用第 8 节真实 SessionRetry.delay 和 APIError，合并执行相同三个输入：普通 busy/503、Request timed out/499、request time out/503，均附带 Retry-After 3600。R2 和最终 R3 结果均分别为 600000、60000、60000，全部 assert.equal 通过，exit 0。

### Actual Secondary and Replacement Path Inventory

保留原生投影、原提示解析和无头短等待三个 primary-contract branch；网络/通用上限分支统一归 maxDelay，delay 本地 cap 负责裁剪。新增 alternate success path = 0，diagnostic decision surface = 0%。删除过时的 30 分钟常量值及注释；无额外运行时 workaround。

### Remaining Unverified Items

按照用户时间要求，未跑全仓测试、全量构建或线上 provider 故障演练；本次纯等待计算的原始复现、定向测试、Core 类型检查、真实提交 gate 的隔离十包类型检查和预算已验证。工作区直接 Opencode 类型检查与隔离快照结果的差异如上记录，第 20 节 Follow-up 保持基线，本次未实施。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | B-02 | N-01 已修正 | BLOCK | ses_d3a112eddffe4e4JoLVG6AnrC7 |
| 2 | R2 | yes | No blocking findings | 无新增项 | APPROVE | ses_d3a112eddffe4e4JoLVG6AnrC7 |
| 3 | R3 | yes | No blocking findings | 无新增项 | APPROVE | ses_d3a112eddffe4e4JoLVG6AnrC7 |

### Implementation Round 1 Verdict (Verbatim)

#### Blocking findings

##### B-02 必需验证结果尚缺可直接核验的原始记录

- **Violated invariant:** 实现发布必须核验红绿测试、最终定向测试及类型检查结果。
- **Evidence class:** contracted。
- **Producer and execution path:** 修改后的 `SessionRetry.delay` → 定向测试与 Core 类型检查 → 实现发布门禁。目前可见的是 canonical plan 中的结果摘要。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:575-583`、`:616-626`；`packages/opencode/test/session/retry.test.ts:144-169`。
- **Canonical-plan evidence:** 第 16、18、23 节；`docs/plans/retry-delay-caps.md:377-396` 记录了测试数量和退出结果，但尚未提供可直接读取的原始输出。
- **Responsibility owner:** 实施验证与证据记录。
- **Concrete behavioral consequence:** 静态检查可以确认改动方向和测试敏感性，当前仍无法独立确认最终工作树通过了必需的执行检查，因此发布门禁尚未完成。
- **Pre-R1 baseline behavior on the same path:** 此项属于验证门禁；原始行为缺陷及测试预期已由源码确认。
- **Minimal correction direction:** 提供红绿测试、最终类型检查和反馈断言的原始工具输出路径；最终检查也可在获得授权后按原定窄范围重跑，无需修改生产代码。

#### Non-blocking findings

上一轮 N-01 已修正：完整判定已补入计划，实现审计版本已同步为 R2。

#### Follow-up

保留此前两项基线行为：原生 408/499 的重试资格，以及负数 Retry-After 的下限处理。本次 diff 均未改变它们。

#### Rejected speculation

不要求增加次数限制、累计期限、配置项或额外调度器。无头错误保留 30 秒上限，符合一分钟以内的要求。

#### Requirement and traceability coverage

已直接核对实际 Git diff、当前源码、测试及共享策略调用方。**未发现生产逻辑偏离 R2 或新增行为缺陷。**

| 要求 | 实现审计结果 |
|---|---|
| 通用单次最多 10 分钟 | `retry.ts:58`，全部等待出口受 cap 限制 |
| 网络、超时、断连最多 1 分钟 | `retry.ts:72-90`，覆盖状态、文本、metadata 与原生 Transport |
| B-01 的 `time out` 场景 | `retry.ts:77`、`retry.test.ts:150-157` 已覆盖 |
| 保留短等待、提示优先级、日期和抖动 | 原解析顺序及无头裁剪保留 |
| 保留资格、次数、取消和工具边界 | 对应生产路径未改动 |
| 生产 ≤32 行、测试 ≤64 行 | 实测分别为 **30 行、47 行**，均按增删合计 |
| 必需执行验证 | 待 B-02 补齐原始记录 |

新增测试使用真实公开 seam 和独立预期值；它们能够检出 pre-R1 的过长等待。

#### Primary-path and fallback verdict

通过。所有等待仍由同一个 `SessionRetry.delay/cap` 决定；V1/V2 Session、压缩及两套 reviewer 继续复用共享策略。没有新增备用成功路径，新增诊断决策占比为 0%。

#### Code quality verdict

静态质量检查通过：修改集中于一个生产文件，未增加公共接口、依赖、状态、类型抑制或异常吞噬。递归 cap 的 `: number` 用于明确返回类型，符合现有规则。

直接执行的 `git diff --check` 已通过。测试和类型检查的执行证据仍受 B-02 阻塞。

#### Release verdict

**BLOCK — 仅剩验证证据门禁，适用于 R2 当前实现 diff。**

读取外部运行记录目录的尝试被权限审查拒绝，已停止该路径。请提供原始输出文件路径，或授权仅重跑 `retry.test.ts` 与 Core 的 `bun typecheck`；当前无需代码返工。

### Implementation Round 2 Verdict (Verbatim)

#### Blocking findings

No blocking findings.

**B-02 已解决。** 本轮直接执行定向测试、Core 类型检查和原始反馈断言，均通过。完整实际 diff 与上一轮一致，符合已批准的 R2。

#### Non-blocking findings

无新增项。此前 N-01 已完成记录修正。

#### Follow-up

继续保留基线行为：原生 HTTP 408/499 的重试资格，以及负数 Retry-After 的下限处理。这两项未被本次修改引入或恶化。

#### Rejected speculation

不增加次数限制、累计期限、额外配置或第二套调度器。现有无头 30 秒上限满足用户要求，继续保留。

#### Requirement and traceability coverage

本轮覆盖原始需求、R2 完整设计、全部生产及测试 diff，并复核它们与共享策略调用路径的关系。

| 要求 | 核验结果 |
|---|---|
| 通用单次等待最多 10 分钟 | `retry.ts:58`、`:72-121` 实现统一裁剪 |
| 网络、超时、断连最多 1 分钟 | 状态、文本、metadata 和原生 Transport 均覆盖 |
| `request time out` 场景 | 实现、表驱动测试及直接反馈断言均通过 |
| 保留短等待、解析优先级、日期和抖动 | 原路径保留，定向回归通过 |
| 保留资格、次数、取消和工具边界 | 对应生产逻辑未修改 |
| 文件与行数预算 | **1 个生产文件，增删合计 30 行；1 个测试文件，增删合计 47 行** |

新增测试使用真实 `SessionRetry.delay` 和独立预期值；对照固定基线，能够检出原始过长等待。

本轮直接执行结果：

| 检查 | 结果 |
|---|---|
| `packages/opencode`：定向 `retry.test.ts` | **104 pass，0 fail，224 assertions，2.54s** |
| `packages/core`：`bun typecheck` | 通过 |
| `packages/llm`：三组原始反馈断言 | 分别得到 **600000、60000、60000ms**，全部通过 |
| `git diff --check` | 通过 |
| `git diff --numstat` | 生产 16＋14；测试 37＋10，均在预算内 |

#### Primary-path and fallback verdict

通过。`SessionRetry.delay/cap` 仍是单次等待的唯一策略来源，V1/V2 Session、压缩及 reviewer 继续复用它。新增备用成功路径为零，诊断决策占比为 0%。

#### Code quality verdict

通过。改动集中于现有私有函数和调用实参，未扩张公共接口、依赖或配置，也未增加类型抑制、异常吞噬或无关重构。过时的 30 分钟注释已删除，测试和类型检查通过。

#### Release verdict

**APPROVE — R2 当前实现 diff，full-scope implementation audit。**

批准范围为相对固定基线 `5f6f5b413fb80fc4f8e47325e505894450478474` 的本次两个代码文件改动及对应 R2 计划。主代理可记录本轮原始验证结果和 clean verdict，再按既定门禁执行已授权的提交。

### Implementation Round 3 Verdict (Verbatim)

#### Blocking findings

No blocking findings.

R3 的最终执行验证已通过，包括此前失败的规则检查和测试文件类型检查。本轮未发现新增阻塞项。

#### Non-blocking findings

无新增项。

#### Follow-up

继续保留此前的基线事项：原生 HTTP 408/499 的重试资格，以及负数 Retry-After 的下限处理。本次修改未扩大这些行为的影响。

#### Rejected speculation

不要求增加次数限制、累计期限、配置项或第二套调度器。无头错误已有的 30 秒上限继续保留。

#### Requirement and traceability coverage

本轮完整覆盖原始需求、批准的 R3、全部生产和测试 diff，以及共享策略的生产者—消费者路径。

| 要求 | 核验结果 |
|---|---|
| 通用单次等待最多 10 分钟 | `packages/core/src/session/retry.ts:58`、`:72-89` |
| 网络、超时、断连最多 1 分钟 | `maxDelay` 覆盖原生 Transport、状态码、文本和 metadata |
| `request time out` 场景 | 实现、表驱动测试和直接反馈断言均通过 |
| 保留更短等待、提示优先级、日期和抖动 | 原解析路径保留，定向回归通过 |
| 保留资格、次数、取消和工具边界 | 对应生产逻辑未修改 |
| 生产 ≤32 行、测试 ≤64 行 | **生产 17＋8＝25 行；测试 38＋10＝48 行** |

R3 相对 R2 的变化符合批准内容：上限选择移入 `maxDelay`，本地 `cap` 捕获原错误；测试数组补充准确的上下文类型，数据和断言保持不变。测试仍能检出固定基线中的过长等待。

**本轮直接执行结果：**

| 检查 | 结果 |
|---|---|
| 定向 `retry.test.ts` | **104 pass，0 fail，224 assertions，2.85s** |
| 三组原始反馈断言 | **600000、60000、60000ms**，全部通过 |
| 真实 commit gate | **exit 0**，规则检查及十个包的类型检查全部通过 |
| `git diff --check` | 通过 |
| 工作树与暂存区代码一致性 | 两个代码文件完全一致 |

Gate 按既有规则将测试转交 pre-push；本任务要求的定向测试已在本轮单独执行通过。

#### Primary-path and fallback verdict

通过。`maxDelay(error)` 选择上限，`delay` 内的 `cap(ms)` 统一裁剪，两者组成同一条等待计算路径。原生递归返回仍应用原错误对应的上限，Transport 身份得到保留。

新增备用成功路径为零，诊断决策占比为 0%。

#### Code quality verdict

通过。修改集中于一个生产文件，未扩张公共接口、依赖、配置或状态。测试类型修正解决了实际 TS2322 错误；此前的新增行均长、最大行长检查也已通过真实 gate 验证。

#### Release verdict

**APPROVE — R3 当前实现 diff，full-scope implementation audit。**

批准范围为相对固定基线 `5f6f5b413fb80fc4f8e47325e505894450478474` 的本次两个代码文件改动及对应 R3 计划。主代理可记录本轮验证结果和 clean verdict，再按已授权流程执行正常提交。
