# Canonical Implementation Plan: Native Responses Retry Flag

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: current session user instructions quoted below
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-18

This is the sole implementation specification. Implementation target: verified-implementation. The later delivery authorization in section 25 permits committing and pushing the verified result without changing its approved design.

## 1. Verbatim Requirement

> 当前是这样的，我不小心已经把你的工作区给清理掉了。你可以把它再去构建出来。然后请注意一点，按照我的理解呢，你需要按照 workflow 的流程去走。相应的修改内容你不需要去修改很多内容，你只需要去在单个文件上去增加相应的，就是把 retryable 从 true 改成 false 即可，不要去做其他的多文件修改，同时要按照 workflow 来走。

> 在 Native Responses 的事件解析处，趁原始错误码还在，做精确判断：
> - error 事件读 error.code。当前解码器会丢掉这个嵌套字段，所以要先保留它。
> - response.failed 事件读 response.error.code。这个字段已经能读到。
> - 只有 code === "cyber_policy" 才给原有 providerError 标上 retryable: false；其他错误沿用原逻辑。
> 这样现有 SessionRetry 会直接停止这次自动重发。不用改外层 catch、HTTP 重试规则或 GOAL，也不用加正则或新错误类型。

> 你可以在当前工作区实现。

> 不对，你不能使用 Content Overflow。你只能使用正常的 API Error。你不能使用。按照我的理解，你对生产文档的修改是，大概是五行即可。

> 也就是当前本来现有是什么 error 路径就是什么 error，你不能使用别的 error。仅加上文本判断

> type: error           → 取 event.error
> type: response.failed → 取 event.response.error
>                             ↓
>               parse_terminal_provider_error(error, None)
>                             ↓
>               error.code 精确等于 "cyber_policy"
>
> 当前唯一的情况就是这种，就是 Cyber Policy，然后把现在的 retrenable 改成 false 即可，不要去动下游。也将影响范围仅收敛到network相关内容。

This final clarification restates the same two event shapes and flag-only boundary of R2; `providerError` is this repository's existing projection function. No new function named by the illustrative flow is introduced.

The last instruction replaces the isolated-worktree delivery location. The Native Responses instruction narrows the earlier multi-path task; no part of the deleted multi-file implementation is retained.

## 2. Explicit Non-Goals

- No changes to GOAL, continuation, outer catch, HTTP retry policy, SDK error adapters, error classes, public schemas, regexes, settings, or dependency manifests.
- No edits to existing tests. Use a temporary public-interface verification harness and run existing tests.
- No PR #17 modification or additional worktree construction. Commit and push are limited to the later authorization in section 25.
- No changes to message text, overflow classification, or flat top-level error-code handling. The two specified nested code locations alone decide the added retry flag.

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| AGENTS.md | Minimal changes; preserve concurrent work; package-local tests and typecheck. |
| packages/llm/AGENTS.md | Protocol owns wire decoding; keep session concerns outside LLM. Use Effect Schema and existing events. |
| CONTEXT.md:48-52 | Provider Turn and Session Drain are separate responsibilities. |
| docs/guides/workflow.md | Plan audit precedes implementation; independent implementation audit precedes completion. |
| .opencode/policy/first-principles-engineering.md | Primary-path repair, evidence, fixed baseline, no speculative mechanisms. |
| docs/adr/README.md | No applicable retry ADR; single-file repair does not require a new ADR. |

Fixed pre-R1 HEAD: `7b41f1576f2ff83dd09188d463bfa810787fdcfa`.
At plan creation the working tree contained user-owned Freeform changes. They were committed independently during audit; current HEAD is `462e357971f15204417c5a771f1209da4a8fc3ae`. Target file pre-edit blob remains `57011df0ba831dcd4d834c03d36dfe87b5e0a38f`. Those changes are preserved, are not part of this task, and are not claimed as implemented here. Both the fixed pre-R1 HEAD and current target reproduce this task's defect.

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| packages/llm/src/protocols/openai-responses.ts:228-260,979-1004,1084-1146 | Input decoding, error projection, shared SSE/WebSocket protocol. | observed |
| packages/llm/src/schema/events.ts:200-207 | Existing optional retryable boolean; no new event needed. | contracted |
| packages/core/src/session/retry.ts:128-142 and policy | Existing provider-error branch honors retryable false. | observed |
| packages/core/src/session/runner/llm.ts:730-775 | Retry and GOAL are separate consumers; neither is edited. | reachable |
| packages/opencode/src/session/processor.ts:327-329 | Native provider-error remains a raw retry carrier. | reachable |
| packages/llm/test/provider/openai-responses.test.ts | Existing error-message and protocol regression coverage. | observed |
| packages/llm/test/lib/http.ts and lib/sse.ts | Deterministic public LLMClient fixture path. | observed |
| D:/Temp/opencode/native-responses-retry.test.ts | Baseline/current/candidate public-interface experiment. | observed |
| packages/llm/package.json; script/guard/check.ts | Verification commands. | contracted |

## 5. Current Behavior

```text
raw Responses frame -> OpenAIResponsesEvent decode -> onError/onResponseFailed
-> providerError -> existing ProviderErrorEvent -> SessionRetry.policy
```

The decoder drops nested `error` on error frames. `response.error` is already preserved. The projector emits no retryable flag, so SessionRetry admits an ordinary provider error to its retry schedule. Error emission, cleanup, overflow classification and session scheduling already exist and remain unchanged.

## 6. Supported Input Domain and Reachability

| Input | Producer / guarantees | Path and owner | Class |
| --- | --- | --- | --- |
| error frame with nested error.code equal to cyber_policy | User-specified provider frame; JSON already decoded | Native protocol decoder/projector | contracted |
| response.failed with response.error.code equal to cyber_policy | Existing typed nested response error | Same protocol projector | contracted |
| Other codes, absent/null/non-object nested error, message mentioning cyber_policy | External frames previously accepted without this nested field | Preserve existing decoded event behavior | reachable |
| HTTP and WebSocket Responses streams | Both route definitions share this protocol | Same event decoder and projector | observed |

## 7. Required Invariants

| ID | Invariant | Evidence / test |
| --- | --- | --- |
| INV-01 | Both specified nested cyber_policy shapes emit the existing provider-error with retryable false. | User request; two positive harness cases. |
| INV-02 | Existing SessionRetry stops its schedule for those events without being edited. | Existing policy; harness exercises Schedule.toStepWithMetadata. |
| INV-03 | Other errors retain their retry decisions, text and classification. | User request; negative controls plus existing Responses tests. |
| INV-04 | Only one production file changes; existing user changes and all upper layers remain untouched. | User request; task diff against pre-edit target blob. |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owner | Proof |
| --- | --- | --- | --- |
| INV-01 | Nested error is discarded at decoding; known nested response error is projected without retryable false. | OpenAIResponsesEvent and providerError | Baseline and current experiment: 7 pass, 2 fail. |
| INV-02 | The missing flag reaches the existing default retry branch. | Protocol is origin; retry policy is consumer | Candidate experiment exercises real policy termination: 9 pass. |

The failure is generated at protocol projection. No downstream policy patch is needed. The experiment observes emitted events and actual schedule outcomes, not a copy of the predicate.

## 9. Responsibility and Seam

| Concern | Owner / interface | Reason |
| --- | --- | --- |
| Preserve and interpret the raw code | Native Responses protocol | Last seam with provider-specific frame structure. |
| Represent non-retryability | Existing ProviderErrorEvent.retryable | Already understood by consumers. |
| Stop a retry schedule | Existing SessionRetry.policy | Already implemented; verify without edits. |
| Independent session continuation | Existing upper layers | Outside authorization. |

## 10. Single Approved Primary-Path Design

Add `error: Schema.optional(Schema.Unknown)` to OpenAIResponsesEvent. Unknown preserves previously ignored values without introducing decoder rejection for unrelated frames.

Keep the existing providerError function, add an optional `retryable?: false` argument and forward it as `retryable` in its existing return object. Leave the message and classification expressions unchanged, with no early return and no new error constructor or category.

Use the two existing event handlers to supply the flag:

```ts
// onError third argument
Schema.is(Schema.Struct({ code: Schema.Literal("cyber_policy") }))(event.error) ? false : undefined
// onResponseFailed third argument
event.response?.error?.code === "cyber_policy" ? false : undefined
```

Only onError and onResponseFailed call providerError. Each existing handler selects its own specified nested code location. The inline Schema predicate performs exact string equality while safely reading the unknown nested value; it adds no named schema, helper, error type, regex or unchecked cast. Non-matches supply undefined as before. This placement avoids adding conditional branches to the already complex providerError function. The latest clarification requires preserving the original error path, including the existing classification expression; the repair never substitutes ContentOverflow or another error type.

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Success? | Share / disposition |
| --- | --- | --- | --- |
| Exact nested code -> retryable false | Primary-contract branch | no | Sole changed decision. |
| Other events retain existing flags/text/classification | Contracted pass-through | no | Preserve. |
| Existing HTTP and WebSocket transports | Existing compatibility | unchanged | Preserve; no new transport or success path. |

New alternate success paths: zero. New diagnostic-only surface: zero percent.

## 12. Workaround Deletion and Replacement

None in this baseline. Deleted temporary multi-file work is not reconstructed or copied into the current tree.

## 13. Forward Traceability

| Requirement | Path / change | Test |
| --- | --- | --- |
| INV-01 | Preserve error; attach existing flag in providerError | Raw nested error and response.failed through LLMClient.generate. |
| INV-02 | Existing SessionRetry receives the projected event | Existing policy step terminates. |
| INV-03 | Exact Schema literal; undefined for non-matches; leave other fields alone | Seven non-match controls; existing protocol test file. |
| INV-04 | One source file, no upper-layer edits | Task diff and final working-tree review. |

## 14. Reverse Traceability

| Concept | Requirement | Why existing logic is insufficient |
| --- | --- | --- |
| Optional unknown nested error field | INV-01, INV-03 | Existing decoder drops the code; a stricter field could reject unrelated values. |
| Inline exact code predicate | INV-01, INV-03 | Existing projector never attaches the flag; prose must not decide it. |
| Existing retryable false field | INV-02 | Existing interface suffices; only population is missing. |

## 15. File-Level Change Plan

| File | Operation | Responsibility / delta |
| --- | --- | --- |
| packages/llm/src/protocols/openai-responses.ts | modify | Five core edits: preserve field, optional argument, forwarded property, two existing handler arguments; wrap long calls to follow style. |
| docs/plans/native-responses-retry.md | add | Required workflow specification and audit record. |
| D:/Temp/opencode/native-responses-retry.test.ts | external temporary harness | Verification only; not a repository test change. |

## 16. TDD Behavior Slices

The user specified Native Responses parsing and existing SessionRetry as the seams. Verify them through LLMClient.generate and SessionRetry.policy.

| Slice | Red | Minimal green | Regression |
| --- | --- | --- | --- |
| Nested error.code | Decoder drops field; emitted event lacks false | Preserve unknown field and exact predicate | Non-object and nonmatching codes remain accepted. |
| response.failed | Nested code exists but no false flag | Populate the same existing flag | Nonmatching response error unchanged. |

Temporary harness exists before production edits. Existing test files stay untouched under the user's single-file constraint.

## 17. Comments

None required. The code directly names the field and exact literal.

## 18. Verification

| Command | Working directory | Evidence |
| --- | --- | --- |
| `$env:NATIVE_RETRY_VARIANT='baseline'; bun test 'D:/Temp/opencode/native-responses-retry.test.ts' --timeout 30000` | packages/llm | Executed: 7 pass, 2 fail on original HEAD. |
| `$env:NATIVE_RETRY_VARIANT='current'; bun test 'D:/Temp/opencode/native-responses-retry.test.ts' --timeout 30000 --only-failures` | packages/llm | Before implementation: 7 pass, 2 fail with existing user changes. Run again after implementation. |
| `$env:NATIVE_RETRY_VARIANT='candidate'; bun test 'D:/Temp/opencode/native-responses-retry.test.ts' --timeout 30000` | packages/llm | Executed: 9 pass, 0 fail. Bun onLoad changes an in-memory module only; repository source untouched. |
| `bun test test/provider/openai-responses.test.ts --timeout 30000 --only-failures` | packages/llm | Existing protocol regression after implementation. |
| `bun typecheck` | packages/llm | Pre-edit baseline passed; repeat after implementation. |
| `bun script/guard/check.ts . --files packages/llm/src/protocols/openai-responses.ts` | repo root | Existing guard; report any user-owned pre-existing failures separately. |
| `git diff --check -- packages/llm/src/protocols/openai-responses.ts docs/plans/native-responses-retry.md` | repo root | Whitespace and patch review. |

The temporary harness uses local deterministic HTTP fixtures, not a provider account. It tests the shared protocol through SSE; live WebSocket transport availability is not claimed. Candidate loading also invokes the repository's existing shape.measure on original and candidate source and rejects an increase in cc-excess. This is a mechanical check, separate from the public-interface tests.

## 19. Diff Budget

| Metric | Budget |
| --- | --- |
| Production files modified | 1 |
| Production lines | Five core edits; approximately +12/-3 after line wrapping |
| Repository tests changed | 0 |
| Workflow documents added | 1 |
| Error types / helpers / regexes / dependencies / generated lines | 0 |

## 20. Real Risks and Open Decisions

The independently committed Freeform changes share the source file; apply only the two approved hunks. The pre-edit target blob is unchanged, so the approved design and fixed pre-R1 baseline remain applicable.

Open decisions: none after the user's explicit Native-only scope and current-workspace authorization.

### Follow-up

| Concern | Evidence | Baseline behavior | Disposition |
| --- | --- | --- | --- |
| Flat top-level error.code, SDK and HTTP failures | Other existing code paths | Existing handling differs from specified nested events | Outside this explicit repair; no behavior changes. |
| Nested error message remains generic | providerErrorMessage does not consume event.error | Generic message before and after | Preserve under flag-only instruction. |

### Rejected Speculation

No new retry loop, global cyber error classification, message regex, recovery branch or configuration switch is needed.

## 21. Audit Contract

Independent full-scope plan and implementation audit according to workflow and policy. Read original requirements, this exact revision, actual source and temporary harness. Fixed baseline is the pre-R1 HEAD; preserve and distinguish the recorded user-owned overlay. Do not treat builder statements as evidence. Audit all actual task hunks and their affected producer/consumer paths.

## 22. Revision Delta and Plan Audit Record

R2 changes sections 1, 10, 15, 18, and 19. The attempted four-line R1 edit hit the existing cc-excess gate at providerError and was fully removed before revising. R2 moves only the flag predicate into existing handlers and passes its result to the same error projector. It adds no helper or error type. The latest user clarification explicitly keeps the original error path; existing classification and message expressions remain untouched. Original baseline, requirements, files and behavioral tests remain the same. N-01 remains an administrative snapshot correction.

| Round | Revision | Full scope? | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings; N-01 snapshot correction | APPROVE | ses_d7a957758ffezu57ijmQoUyAsy |
| 2 | R2 | yes | No blocking findings; no new non-blocking findings | APPROVE | ses_d7a8f1c3cffefezTjGyeGv1hdt |

Verbatim independent verdict:

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

**N-01 工作区快照描述已过期。**
`docs/plans/native-responses-retry.md:52`、`:207` 仍将 Freeform 修改描述为暂存区内容；审计时这些内容已进入当前 HEAD。目标文件的 blob 仍为计划记录的 `57011df0ba831dcd4d834c03d36dfe87b5e0a38f`，修改位置及行为基线保持一致。更新快照说明即可，无需改变设计。

## Follow-up

保留计划已有边界：嵌套 `error.message` 仍使用原通用文案，平铺错误码及 SDK、HTTP 错误继续沿用既有处理。相关行为不并入此次修复。文案来源已核对 `packages/llm/src/protocols/openai-responses.ts:979`。

## Rejected speculation

不要求新增全局错误分类、正则、第二解析器、外层重试补丁或 GOAL 修改。现有协议投影与 `ProviderErrorEvent.retryable` 已能承载全部明确需求。

## Requirement and traceability coverage

已覆盖原始需求、R1 全文、两个拟修改位置及其生产者和消费者。

| 不变量 | 独立核验结果 |
|---|---|
| INV-01 两种指定嵌套码精确设置 `false` | 首次偏离位于事件解码及错误投影；修复归属正确。见 `openai-responses.ts:239`、`:987`。 |
| INV-02 现有 SessionRetry 停止重试 | 原始事件经 processor 直接进入错误通道；重试策略明确拒绝 `retryable === false`。见 `packages/opencode/src/session/processor.ts:813`、`:1257`，`packages/core/src/session/retry.ts:139`、`:246`。 |
| INV-03 其他错误保持原行为 | 七个负向对照覆盖其他码、大小写、前缀近似、非对象、null 和文案包含关键词；既有文案及溢出分类表达式保持不变。 |
| INV-04 单生产文件、遵守 workflow | 计划仅修改 `openai-responses.ts`；临时脚本验证公共接口，仓库测试文件保持原样。 |

反向映射完整：保留未知嵌套字段服务于 INV-01/03，精确字面量判断服务于 INV-01/03，填充既有标志服务于 INV-02。没有额外生产抽象。

**本轮独立执行结果：**

| 变体 | 结果 |
|---|---|
| `baseline` | 7 pass，2 fail；两种指定事件均缺少 `retryable: false` |
| `current` | 7 pass，2 fail；复现相同缺陷 |
| `candidate` | 9 pass，0 fail；包括真实 `SessionRetry.policy` 的终止检查 |

测试通过 `LLMClient.generate` 消费原始 SSE 夹具，能检出原始基线缺陷。执行后目标生产文件保持未修改。

## Primary-path and fallback verdict

通过。唯一修复路径为：

`原始事件 → 既有 Schema 解码 → providerError → 既有 SessionRetry`

HTTP 与 WebSocket 共用同一协议，见 `packages/llm/src/protocols/openai-responses.ts:1111`、`:1139`。正常响应路径保持原样，新增替代成功路径为零，新增诊断分支为零。

方案级代码质量检查通过：沿用 Effect Schema 和现有事件字段，无新错误类型、依赖、辅助函数或不安全类型断言。

## Release verdict

**APPROVE — `docs/plans/native-responses-retry.md`，R1，全范围方案审计通过。**

批准仅适用于该方案修订。实施后仍须完成计划第 18 节的回归测试、typecheck、guard、差异检查，以及独立实现审计；这些属于后续实现放行门禁。
```

R2 verbatim independent verdict:

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。上一轮 N-01 工作区快照描述已修正，目标文件仍匹配记录的 pre-edit blob。

## Follow-up

保留现有范围边界：

- 嵌套 `error.message` 继续使用原通用文案，行为与基线一致，见 `packages/llm/src/protocols/openai-responses.ts:979`。
- 平铺错误码、SDK、HTTP 错误及 GOAL continuation 保持原处理，不并入此次修复。

## Rejected speculation

不要求新增错误类型、ContentOverflow 转换、消息正则、外层 catch 补丁或重试分支。现有 `ProviderErrorEvent.retryable` 和 `SessionRetry` 足以承载明确需求。

## Requirement and traceability coverage

本轮覆盖原始需求、R2 全文、全部拟修改位置、直接受影响的生产者与消费者，以及 Revision Delta。

| 不变量 | 独立核验结果 |
|---|---|
| INV-01 两种指定嵌套码精确设置 `false` | `error` 的首次偏离发生在解码丢字段；`response.failed` 的首次偏离发生在投影未设置标志。对应 `openai-responses.ts:239`、`:987`。R2 在所属协议层修复。 |
| INV-02 现有 SessionRetry 停止重试 | processor 保留原始错误载体并交给共享策略，见 `packages/opencode/src/session/processor.ts:329`、`:813`、`:1257`。策略在 `packages/core/src/session/retry.ts:139` 拒绝显式 `false`。 |
| INV-03 其他错误保持原行为 | 两个 handler 只依据各自指定的嵌套 code 判断；文案和分类表达式保持原样。七个负向对照通过。 |
| INV-04 单生产文件、遵循 workflow | 生产变更限定于 `openai-responses.ts`；临时 harness 位于仓库外，既有测试保持不变。 |

反向映射完整：保留未知嵌套字段、精确字面量判断、传递既有重试标志，分别服务于上述明确需求；没有额外生产抽象。

R2 将判断放入两个既有 handler，再通过可选参数传给原 `providerError`。本轮直接检查了候选替换内容与计划的一致性，并验证该调整没有增加 `cc-excess`。

**独立执行结果**

工作目录：`packages/llm`。执行现有临时 harness 的三个变体：

| 变体 | 结果 |
|---|---|
| `baseline` | 7 pass，2 fail；两种指定事件均缺少 `retryable: false` |
| `current` | 7 pass，2 fail；复现相同缺陷 |
| `candidate` | 9 pass，0 fail；两种事件均通过真实 `SessionRetry.policy` 终止检查 |
| 候选复杂度检查 | `cc-excess: 36 → 36` |

测试从原始 SSE 夹具经过 `LLMClient.generate`，断言能检出原始基线缺陷。执行后生产文件与仓库测试文件保持未修改。

## Primary-path and fallback verdict

通过。唯一修复路径为：

`原始事件 → 既有 Schema 解码 → 既有 handler/providerError → 既有 SessionRetry`

正常完成路径保持原样。HTTP 与 WebSocket 共用该协议，见 `packages/llm/src/protocols/openai-responses.ts:1111`、`:1139`；本轮执行验证覆盖 SSE，共用协议关系通过源码核验。

新增替代成功路径为零，新增诊断分支为零。方案级代码质量检查通过：沿用 Effect Schema 和既有事件字段，没有新增错误类型、辅助函数、依赖或不安全类型断言。

## Release verdict

**APPROVE — `docs/plans/native-responses-retry.md`，R2，第 2 轮全范围方案审计通过。**

批准仅适用于该精确方案修订。实施后仍须完成第 18 节规定的回归测试、typecheck、完整 guard、差异检查及独立实现审计。
```

## 23. Implementation Evidence

### Actual Files and Diff

Only production file changed by this task: `packages/llm/src/protocols/openai-responses.ts`, +7/-3 lines. Pre-edit blob: `57011df0ba831dcd4d834c03d36dfe87b5e0a38f`; post-edit blob prefix: `98cc5a2b17c`. The two nested fields are checked in their existing handlers, the result is passed to the existing projector, and its existing return object gains `retryable`. Existing message and classification expressions are untouched. No downstream source, repository test, dependency or configuration changed.

The only added repository document is this workflow record. Verification harness remains outside the repository at `D:/Temp/opencode/native-responses-retry.test.ts`. User-owned staged documents remain untouched.

### Red-Green Test Evidence

- Original fixed HEAD and pre-edit current source: 7 pass, 2 fail; both specified errors lack retryable false.
- R1 candidate passed behavior but its production edit hit cc-excess; those four lines were removed. No R1 implementation remains.
- R2 candidate: 9 pass, 0 fail; repository complexity measure 36 -> 36.
- Final production source, no module replacement: 9 pass, 0 fail, 20 assertions. Both real SessionRetry.policy steps terminate.

### Verification Commands and Results

All commands executed from `packages/llm` unless noted:

| Command | Final result |
| --- | --- |
| `$env:NATIVE_RETRY_VARIANT='current'; bun test 'D:/Temp/opencode/native-responses-retry.test.ts' --timeout 30000 --only-failures` | 9 pass, 0 fail. |
| `bun test test/provider/openai-responses.test.ts --timeout 30000 --only-failures` | 64 pass, 0 fail; 162 assertions. Same suite passed before the edit. |
| `bun typecheck` | Passed before and after edit. |
| `bun script/guard/check.ts . --files packages/llm/src/protocols/openai-responses.ts` (root) | 1 file, 0 errors, 0 notices. |
| `git diff --check -- packages/llm/src/protocols/openai-responses.ts docs/plans/native-responses-retry.md` (root) | Passed. |

### Original Feedback-Loop Result

The same public-interface harness now passes against the actual source. Nonmatching code, case differences, lookalike code, message text, null and non-object nested fields remain on their existing handling paths.

### Actual Secondary and Replacement Path Inventory

Matches section 11. No new success, fallback, error class, diagnostic branch or downstream recovery path.

### Remaining Unverified Items

No live provider or live WebSocket connection exercised; deterministic SSE tests cover the common protocol and retry consumer. No permanent repository regression test added under the single-file constraint. No claim of remote CI, PR changes, commit or push.

## 24. Implementation Audit Record

| Round | Revision | Full scope? | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | No blocking findings; no new non-blocking findings | APPROVE | ses_d7a8f1c3cffefezTjGyeGv1hdt |

Verbatim independent implementation verdict:

```text
## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。当前实现与已批准的 R2 一致，实际生产 diff 为一个文件、两个补丁区块，合计 `+7/-3`。

## Follow-up

保留已批准的范围边界：

- 嵌套 `error.message` 继续使用原通用文案，行为与基线一致，见 `packages/llm/src/protocols/openai-responses.ts:980`。
- 平铺错误码、SDK、HTTP 错误及 GOAL continuation 保持既有处理，不并入此次修复。

## Rejected speculation

不要求新增全局错误分类、ContentOverflow 转换、消息正则或下游重试补丁。当前协议投影及现有 `SessionRetry` 已覆盖明确需求。

## Requirement and traceability coverage

本轮覆盖原始需求、批准的 R2、完整任务 diff、临时验证脚本，以及直接受影响的生产者和消费者。

| 不变量 | 独立核验结果 |
|---|---|
| INV-01 两种指定嵌套码精确设置 `false` | `openai-responses.ts:246` 保留 `event.error`；`:1001` 和 `:1007` 分别判断指定嵌套 code；`:994` 将结果传入原有事件。 |
| INV-02 现有 SessionRetry 停止重试 | processor 保留原始错误载体，见 `packages/opencode/src/session/processor.ts:329`、`:813`、`:1257`；共享策略在 `packages/core/src/session/retry.ts:141` 拒绝显式 `false`。真实策略终止测试通过。 |
| INV-03 其他错误保持原行为 | 原文案和分类表达式未修改；七个负向对照及现有协议回归测试通过。 |
| INV-04 单生产文件、遵循 workflow | 仅修改指定协议文件；下游源码、仓库测试、依赖与配置保持不变。R2 的批准记录与当前实现对应。 |

首次偏离在协议解码和错误投影处得到修复。新增字段、精确判断和可选参数均映射到上述需求，没有额外生产概念或遗留替代实现。

**独立验证结果**

| 检查 | 结果 |
|---|---|
| 临时 harness，`current`，直接加载实际源码 | **9 pass，0 fail，20 assertions** |
| 现有 `openai-responses.test.ts` | **64 pass，0 fail，162 assertions** |
| `packages/llm`：`bun typecheck` | 通过 |
| 计划规定的单文件 guard | **1 文件，0 错误，0 提示** |
| `git diff --check` | 通过 |

此前独立方案审计已在修改前运行同一 harness：原始基线和当时源码均为 **7 pass、2 fail**，失败对应两种指定事件缺少 `retryable: false`。本轮实际源码转绿，验证覆盖原始缺陷。

## Primary-path and fallback verdict

通过。唯一修复路径保持为：

`原始事件 → 既有 Schema 解码 → 既有 handler/providerError → 既有 SessionRetry`

HTTP 与 WebSocket 共用该协议，见 `packages/llm/src/protocols/openai-responses.ts:1115`、`:1143`。正常完成路径保持原样，新增替代成功路径和诊断分支均为零。

## Code quality verdict

通过。实现沿用 Effect Schema 和既有事件字段，没有新增错误类型、辅助函数、依赖、不安全类型断言或无关重构。文案、错误分类、外层 catch 和下游重试规则保持原样；typecheck、回归测试及质量 guard 均通过。

## Release verdict

**APPROVE — R2，第 1 轮全范围独立实现审计通过。**

批准仅适用于当前审计的实际 diff：`packages/llm/src/protocols/openai-responses.ts` 从 `57011df0ba8…` 到 `98cc5a2b17c…`，以及对应的 canonical plan 记录。

验证覆盖本地确定性协议夹具与真实重试策略；未连接真实 provider 或真实 WebSocket。审计结束时，实际 diff 与工作区状态保持一致。
```

## 25. Delivery Authorization

> 下面你可以做成一个对应的 commit，然后去把内容 commit 一下。然后按理来讲你可以运行一次精准的 push。第一次 push 它会触发 preflight，通过之后你可以进行第二次 push，你自己跟踪。如果没通过，你需要自己去调整，看是不是你所引入的问题。如果不是，你可以重试。

Delivery target: verified-implementation-and-commit, then normal push to `origin` branch `dev1-smark`. Commit only this plan and `packages/llm/src/protocols/openai-responses.ts`, preserving unrelated staged files. Run normal hooks, follow any requested preflight to its result, and repeat the push when required. No force push or PR #17 changes are authorized by this delivery step. This updates delivery permission only; R2 production scope and audit verdicts remain unchanged.
