# Canonical Implementation Plan: TUI Model Transport Timeouts

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope
>
> Requirement source: current session user requests quoted below; workflow contract in `docs/guides/workflow.md`
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-18
>
> Target: verified-implementation-and-commit
>
> Fixed pre-R1 baseline: `023c58cb40b375180d251fd90cbdef34e436aefc`

This is the sole specification. All changes and acceptance criteria are relative to the fixed baseline. Task changes are in progress as recorded in section 23. Six unrelated staged documents remain user-owned and excluded from this task's commit.

## 1. Verbatim Requirement

Previous user requirement establishing the two behaviors:

> OK，现在的话，我们的需求就是说，我们首先第一点要求我们的 HTTP，普通的 HTTP 的非 SSE 也能享受到对应的超时保护。第二点，对应的 SSE 解析判定依据要和上游去适当对齐，同时 WebSocket 要去做支持和兼容。请问这大概要修改多少行代码，以及修改多少个文件，主要在哪些文件里面去做修改。我希望实现的是适当精准复用上游设计，或者说精准去进行修改，避免扩大或者说扩大扩张接口逻辑传递。我希望的是根源性的，就是泛化性的这种兼容性，或者说不是说兼容性，而是说一处修改多次收益这种感觉的一些内容。

Current implementation authorization and scope:

> 要求的处理以及相应的调整和修复，我认为应当将你如上所提到的两类内容都进行相应的支持。同时，按照我的理解，如果旧的逻辑不需要，那就进行精准替换以修改。然后同时整体的修改的代码行数要求，修改行数限定在800行以内，也就是生产代码行数修改限定在800行以内。同时，相应的测试代码修改限定在六个文件以内，变更行数限定在400行以内，必须完整去实现 SZA 的正确解析，以及 HTTP 等等的这种超时保护逻辑等相应的逻辑内容。相应的逻辑内容请你尽量极力避免自己去造轮子，自己去实现东西。我觉得你有几种选择，第一种选择是把我们当前的一些什么超时逻辑去进行移动位置而不改代码。第二种方法是适当移植上有的已经验证过的逻辑内容。然后同时还有一点，就是 WebSocket 的相应的这个支持啊，等等一些东西，也要去在本地去做实现。也就是上游对 WebSocket 进行了什么样的一些调整，我们也要去做什么样的一些调整。你不需要在我们的，你只需要在我们的这个生产路径，也就是TUI，当前的TUI所进行的生产链路中，我不知道是V1还是V2，但是你避免说V1、V2全部做兼容，按照我的理解，生产路径只会有一条。

The current message also supplies the Session GOAL contract, requiring canonical planning, independent plan approval, approved implementation, independent implementation approval, verification and commit. The repository copy is `docs/guides/workflow.md`. “SZA” is interpreted as SSE from the uninterrupted prior discussion and the quoted explicit SSE requirement.

Requirement IDs: RQ1 generic HTTP body protection; RQ2 request-owned SSE parsing; RQ3 upstream-aligned WebSocket support in the active TUI path; RQ4 reuse/replace existing logic without interface proliferation; RQ5 production <=800 additions+deletions, <=6 changed test files and <=400 test additions+deletions; RQ6 production TUI path only; RQ7 audited, verified implementation and isolated commit.

## 2. Explicit Non-Goals

- Core V2 `packages/core/src/aisdk.ts`, native `packages/llm` HTTP/WebSocket transports, and experimental native runtime are excluded by RQ6. Their existing analogous timeout gaps are follow-up.
- No global HTTP/network timeout policy, public HttpApi/Protocol/SDK schema changes, new dependencies, new config switches, persistence changes or TUI rendering changes.
- No upstream package migration, in-band compaction, incremental WebSocket continuation, new retry/fallback algorithm, or provider-specific MIME-header fabrication.
- Live daemon remains running its installed executable. No live DB/config mutation or daemon restart is needed for verification.

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| Root `AGENTS.md` | Minimal cohesive changes; preserve package dependency direction; package-local Bun checks; no import aliases/star imports added |
| `packages/opencode/AGENTS.md` | Flat exports, Effect services and named yields |
| `packages/opencode/test/AGENTS.md` | Scoped temp-instance fixtures, `testEffect`, real HTTP/WebSocket where appropriate |
| `src/session/llm/AGENTS.md` | AI SDK is default; native LLM is opt-in; tools remain session-owned |
| `src/server/routes/instance/httpapi/AGENTS.md` | Read-only route trace; public routes unchanged |
| `CONTEXT.md` language/relationships | One provider turn, session-owned tool orchestration and cancellation |
| `docs/adr/README.md`, ADR-0001 | No transport ADR; ADR-0001 concerns triage only |
| `.opencode/policy/first-principles-engineering.md`, template, `docs/guides/workflow.md` | Baseline, root-owner repair, no new fallback, TDD, independent full-scope audits, Comment Rule |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/tui/src/component/prompt/index.tsx:1334`; `context/sdk.tsx:45` | TUI submits session promptAsync through SDK to daemon | reachable |
| `packages/opencode/src/cli/tui/worker.ts:113-161`; `server/routes/instance/httpapi/handlers/session.ts:477-503` | Existing daemon listener invokes SessionPrompt | reachable |
| `src/session/prompt.ts`, `processor.ts:1188-1282`, `llm.ts:105,264-317` | Default AI SDK and retry/tool-settlement ownership | reachable |
| `src/provider/provider.ts:119-375,1166,2277`; `provider/error.ts` | Authoritative default-path timeout wrapper also covers gateway | observed |
| `src/session/message-v2.ts:1785,1938-1972`, retry tests | Existing retryable ResponseStreamError and timeout carrier | contracted |
| `src/plugin/index.ts:65-75`; `effect/runtime-flags.ts:56` | Stable builds currently disable default WebSocket | observed |
| `src/plugin/openai/codex.ts:338-456,579-588` | Auth rewrite, request headers, custom fetch and pool lifecycle | reachable |
| `src/plugin/openai/ws.ts`, `ws-pool.ts`, `util/proxy-env.ts`; Core `network-proxy.ts:192-262` | Socket proxy mismatch, abort conversion, pool defaults and HTTP pass-through | observed |
| `packages/core/src/v1/config/provider.ts:150-160` | Existing chunkTimeout documentation incorrectly says only SSE | contracted |
| `test/provider/header-timeout.test.ts`, `test/session/llm.test.ts`, `test/plugin/{codex,openai-ws,openai-rollout}.test.ts`, `test/effect/runtime-flags.test.ts` | Existing six test seams and regression fixtures | observed |
| `test/preload.ts`, `test/lib/{effect,test-provider}.ts`, `test/fixture/fixture.ts` | Isolated DB, directories, services and test runner | contracted |
| AI SDK installed `responses/openai-responses-language-model.ts:1044-1054`; provider-utils `response-handler.ts:101-118` | stream:true chooses SSE parser without checking response MIME | observed |
| OpenCode upstream `07d1853c4f478a4ce0a734cce5ca56a97999babf`, `packages/ai/src/route/executor.ts:194-239` | Body timeout independent of MIME, common stream for consumers | observed |
| Same upstream `packages/core/src/plugin/provider/openai.ts:405-409`; `packages/ai/src/protocols/openai-responses.ts:496` | Default WebSocket, explicit HTTP SSE protocol | observed |
| Codex upstream `4571277d04127a561c3288d054169967e0ad6afd`, `codex-rs/codex-api/src/endpoint/responses.rs:179-196`, `sse/responses.rs:640-673` | Accept text/event-stream, request-selected parser and idle protection | observed |
| Current daemon log, DB read-only observation, earlier live miniprompt | Completed tools then 864.451s gap; HTTP 200 lacks Content-Type while actual SSE parses normally | observed |
| `D:/Temp/opencode/tui-transport-feedback.test.ts` executed below | Public Provider+SDK feedback loop freshly run at baseline | observed |

## 5. Current Behavior

```text
TUI promptAsync -> daemon SessionPrompt -> SessionProcessor -> LLM Service
 -> default AI SDK -> Provider.getLanguage -> SDK timeoutFetch
 -> auth/plugin custom fetch or NetworkProxy -> HTTP or existing WS pool
 -> AI SDK request-selected parser -> session events/tool settlement
```

The default path is V1 Provider, despite the TUI using the SDK's `/v2` client import. That import does not select Core V2 Session execution. `OPENCODE_EXPERIMENTAL_NATIVE_LLM` separately opts into the excluded runtime.

`progressDeadline` starts at dispatch and resets on raw body bytes, but `wrap()` stops it when Content-Type is missing/non-SSE. JSON/error body consumers thus retain only total timeout. AI SDK itself correctly parses streaming bodies by request semantics. Stable `latest` disables WebSocket. Socket setup uses environment-only ProxyEnv while HTTP uses system-aware NetworkProxy. WS abort conversion wraps timeout reasons as user AbortError. Pool has reusable sessions, retry accounting, terminal handling, rotation, and shipped HTTP fallback.

## 6. Supported Input Domain and Reachability

| Input/condition | Producer/guarantee | Reachable path | Owner | Class |
| --- | --- | --- | --- | --- |
| SSE with missing/wrong MIME, chunked and fragmented bytes | ChatGPT Responses; stream:true sent by SDK | Provider fetch -> SDK parser | Provider body timer; SDK parser | observed |
| JSON/text and partial HTTP error body | SDK doGenerate and non-2xx handlers | Same SDK fetch -> response.json/text | Provider body timer | reachable |
| No body / EOF | HTTP Response/null body and completed socket conversion | Same wrapper | Provider cleanup | contracted |
| Heartbeats, no data, cancellation, absolute timeout | Network readers and session AbortSignal | dispatch/reader/pool | Existing wrapper and socket lifecycle | observed |
| WS default on stable builds, API and OAuth | Built-in plugin registration | Codex loader -> existing WS pool | Plugin | contracted |
| System proxy / NO_PROXY | Current Windows system route; loopback fixtures | socket handshake -> NetworkProxy route | Existing network route owner | observed |
| WS first event/later frame stalls; HTTP fallback | Current pool and low-level socket | custom fetch -> Provider wrapper | Provider timer plus existing pool | reachable |

## 7. Required Invariants

| ID | Invariant | Evidence/test |
| --- | --- | --- |
| INV1 | Configured raw progress timeout covers HTTP body irrespective of MIME, including JSON/error readers | RQ1; new parameterized Provider SDK tests |
| INV2 | Request protocol selects parsing; SSE remains incremental with absent/wrong MIME; normal JSON remains JSON | RQ2; SDK parser; fragmented SDK tests |
| INV3 | Header, raw progress and total deadlines retain existing defaults/false semantics; EOF/cancel clean up; no late writes | Existing behavior; timeout tests |
| INV4 | Default TUI OpenAI transport supports WS on stable builds using existing pool and shared HTTP proxy authority | RQ3; plugin/socket integration tests |
| INV5 | Timeout propagates as retryable failure, user cancel stays cancellation, completed tool results are not replayed | Session processor contract; signal tests and existing processor/retry regressions |
| INV6 | No new cross-layer config, alternate parser or runtime; hard diff/file budgets hold | RQ4-RQ6; diff count and typecheck |

## 8. First Divergence and Root Cause

| Invariant | Origin -> propagation -> manifestation | Owner/proof |
| --- | --- | --- |
| INV1 | MIME gate stops deadline -> pending raw read unbounded by chunkTimeout -> long busy provider turn | `progressDeadline.wrap` at 215; public SDK loop |
| INV2 | Parser already request-selected; diagnostic isSSE conflates declaration with transport | Existing SDK parser correct; rename header-only diagnostic |
| INV4 | Stable-channel gate disables socket pool; WS proxy probes only env -> reachable system proxy bypass | plugin registration; socket connect |
| INV3/5 | Combined abort only stops timer; WS converts any reason to AbortError -> custom stream can hang or timeout becomes cancel | provider signal listener; ws.abortError/pool catch |

Fresh feedback command, working directory `packages/opencode`:

```powershell
bun test 'D:\Temp\opencode\tui-transport-feedback.test.ts' --timeout 15000
```

Observed at fixed baseline: absent MIME `416ms TimeoutError`; JSON `403ms TimeoutError`; correctly-declared SSE `43ms ProviderResponseStreamError`. Configured chunkTimeout=40ms and total=400ms. Result 1 pass/2 fail. This uses actual public Provider.getLanguage, SDK streamText/doGenerate, real loopback HTTP, isolated test DB and fixtures. It catches the originating timing gap without waiting 14 minutes. Initially a harness import was corrected before the recorded run; no production code was changed.

Plan-stage checks: existing HTTP/WS/rollout suites 46 pass/0 fail. Live minimal WS request through existing plugin with explicit WS enabled and system-selected proxy finished in 1293ms with SDK text-delta/finish and HTTP-shaped SSE Response. An isolated `bun.exe -e` loopback experiment using Bun.serve upgrade, Effect Sse.makeParser and the existing WS pool returned `status:200,event:true`, proving the proposed fixture can reuse existing parsers. These checks do not prove all upstream features or remote reliability.

## 9. Responsibility and Seam

| Concern | Owner/interface | Reason |
| --- | --- | --- |
| HTTP and WS-adapter byte progress | Provider timeoutFetch/progressDeadline | One common SDK fetch is already authoritative; no shared Core helper needed for one production caller |
| SSE/JSON decoding | SDK doStream/doGenerate handlers | Already encode requested protocol and own schema; no sniffing/header repair |
| WS auth/default selection | Built-in Codex plugin | Owns OpenAI transport installation; eliminate channel-only gate |
| Socket route | NetworkProxy.resolveProxyRoute reused by ws connect | HTTP and WS must share proxy/NO_PROXY authority |
| WS pool/cancel/fallback | Existing ws.ts/ws-pool.ts | Preserve pool contracts and no repeat of emitted work |
| Session continuation/retry | Existing processor | Unchanged consumer of retryable failures |

## 10. Single Approved Primary-Path Design

1. Repair `progressDeadline` in place: drop only MIME gating, retain no-body pass-through. Reuse its timer/read/cleanup algorithm for all response bodies. Keep response status/statusText/headers and the original bytes unchanged.
2. Replace its signal listener with cleanup plus rejection/cancellation of the active read using the original abort reason; check aborted signal before future reads. This gives the existing absolute timeout and user cancel effect for adapters as well as native fetch. Keep cancel idempotence and released guard. Avoid a parallel timeout wrapper.
3. Keep existing `ProviderError.ResponseStreamError` instance, `SSE_READ_TIMEOUT` code and message, and set the timeout instance's standard `name` to `TimeoutError` at creation. The installed SDK passes standard timeout errors through JSON success and failed-response handlers rather than wrapping them as HTTP business errors. This preserves `instanceof`, cause and existing Session retry mapping without changing Session code. Rename local diagnostics `sse.*` -> `body.*` and `isSSE` -> `declaredSSE`. An isolated actual SDK `postJsonToApi` experiment with erroring HTTP 200 and 400 bodies confirmed `same:true`, `name:TimeoutError`, `typed:true` for both; complete ordinary 4xx errors retain business classification.
4. SSE remains parsed by the SDK successfulResponseHandler selected by doStream. Codex HTTP auth fetch explicitly sends Accept: text/event-stream for its known Responses endpoint as upstream does; response MIME is not rewritten.
5. Built-in registration unconditionally invokes CodexAuthPlugin with its existing `experimentalWebSockets: true` adapter option on every release channel. Preserve the standalone plugin's existing option default and existing direct-consumer tests. Remove the obsolete rollout helper, channel import and dedicated runtime-flag field. CodexAuthPlugin records the exact Hooks object it creates in a private WeakSet and exports only a module-local-use identity predicate to Provider; Plugin.list already preserves hook object identity. In existing Provider auth-loader loops, only this known built-in hook may run without stored auth when that provider was already admitted by environment/config; apply the same identity rule to OpenAI extends aliases. External hooks keep the non-null Auth callback contract and are skipped without stored auth exactly as baseline. Codex uses `auth?.type` at initial selection and returns its existing non-OAuth fetch for missing stored auth. The OAuth-only closure retains its existing currentAuth check. Do not synthesize credentials, admit previously ineligible providers, change other plugins, or add a second transport installer. Test real Provider.getLanguage with env/config/alias keys, empty stored auth, and a valid external OpenAI auth hook whose loader requires its contracted non-null input.
6. `connectResponsesWebSocket` uses existing NetworkProxy.resolveProxyRoute for the HTTP-equivalent URL, then rechecks caller cancellation before constructing the socket. No NetworkProxy change or new proxy setting.
7. Preserve abort Error reason in ws.ts; pool recognizes `init.signal.aborted` as cancellation of this attempt and propagates original reason without recording a stream failure/falling back. Existing failures continue existing pool logic. No new fallback or retry.
8. Provider's configured timer owns active WS request progress too. Pool's default five-minute `idleTimeout` stays for unused-connection pruning; only explicitly supplied `options.idleTimeout` is passed as low-level active stream timer. Production built-in supplies none, eliminating the independent five-minute stream deadline that would contradict outer chunkTimeout/false. Keep pool's existing 15s connection cap, 55m rotation, title HTTP pass-through, session keying and shipped retry/fallback behavior.
9. Update existing config prose to say response bytes, covering HTTP and adapted WS; no schema field/default change. Update existing OpenAI README for default WebSocket and pruning versus active request deadline. No V2/native implementation edits.
10. Update existing Provider logging regression assertions as well as LLM assertions to the same `body.*` event names. Existing session LLM fixture must accept genuine WebSocket upgrades after production defaults change: use Bun's existing upgrade/message APIs and Effect's existing SSE parser to forward its queued SSE fixture events as WebSocket messages. Capture the actual response.create request; adapt HTTP-only wire assertions to actual WS `type: response.create` and omit the HTTP-only stream flag, while preserving content/options/tools and prepared-request callback checks. No production HTTP fallback is added to accommodate a test server.

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Success? | Disposition |
| --- | --- | --- | --- |
| SSE/JSON SDK handlers | supported-domain primary branches | yes | preserve |
| No-body and disabled chunkTimeout | contracted pass-through | yes | preserve |
| Pool busy/title/non-stream HTTP, connection-failure/1009 fallback | shipped compatibility | yes | preserve, no expansion |
| timeout/error/cancel | primary failure outcomes | no | preserve original failure reason |
| body timing and declaredSSE | existing diagnostic seam | no | rename in place; no added decision branches |
| Stable channel WS gate, MIME-gated timeout, independent production WS idle timer | obsolete behavior | no | replace/delete |

New alternate success paths: zero. New diagnostic branches: zero, estimated diagnostic decision-surface growth 0%.

## 12. Workaround Deletion and Replacement

| Existing logic | Replacement |
| --- | --- |
| MIME determines timer eligibility | All response bodies use the same existing timer |
| Channel flag controls WS installation | Default WS plugin installation, matching upstream |
| Env-only socket proxy | Shared existing system/env/NO_PROXY route |
| WS timeout coerced to AbortError | Preserve original reason and abort this attempt |
| Default independent pool stream timer | Outer configured request timer; pool pruning remains separate |
| SSE-only config/log wording | Protocol-neutral body wording and accurate declaration field |

## 13. Forward Traceability

| Requirement/invariant | Path/file | Behavioral verification |
| --- | --- | --- |
| RQ1/INV1/3 | provider.ts | doGenerate JSON/text/error body stalls; null/absent/wrong MIME; false; cancellation; total |
| RQ2/INV2 | unchanged SDK parser, codex.ts Accept, provider diagnostics | fragmented multiline SSE with tool/finish, JSON generation; declaredSSE diagnostic |
| RQ3/INV4/5 | plugin/index.ts, codex.ts, ws.ts, ws-pool.ts, runtime-flags.ts | default plugin installs WS, real handshake, original timeout reason, pre/post-first event failure, existing HTTP fallback suites |
| RQ4/6 | no new production module; existing owners only | typecheck, review actual call path/diff |
| RQ5 | all actual task production/test files | git diff --numstat vs fixed baseline + untracked files before staging |
| RQ7 | this plan, audit, package-local checks, isolated commit | independent exact-revision verdicts and commit/status |

## 14. Reverse Traceability

| Concept | Requirement | Why existing logic needs adjustment |
| --- | --- | --- |
| Generic body timer | RQ1 | Existing MIME gate excludes valid readers |
| Abort bridge for read/late response | INV3/5 | stop-only listener cannot settle custom/adapted read |
| Request-owned SSE parsing | RQ2 | SDK already owns it; reuse unchanged |
| Default WS registration and gate deletion | RQ3/4 | Latest builds currently skip supported transport |
| Built-in hook identity and env/config eligibility | RQ3/INV4 plus external plugin Auth contract | Provider-name-only eligibility widens third-party Auth inputs; exact-object identity selects only the built-in loader which explicitly handles absence. A standard private WeakSet preserves lifecycle without adding public plugin metadata or settings |
| Standard timeout error name | INV5 | SDK wraps nonstandard error names from JSON/error readers, replacing transport failure with status-based classification |
| Shared proxy lookup | INV4 | Existing socket route ignores system proxy |
| Preserve timeout reason/no failure accounting on abort | INV5 | Current wrapping turns transport timeout into user cancellation |
| Pruning vs active stream timer separation | RQ3/INV3 | Outer configured chunk timer and pool default currently compete |
| Existing diagnostic renames | RQ2 | Header label currently misreports protocol |

## 15. File-Level Change Plan

| File | Action/responsibility | Expected additions+deletions |
| --- | --- | --- |
| `packages/opencode/src/provider/provider.ts` | Repair existing deadline, generalize diagnostics | 70-130 |
| `packages/opencode/src/plugin/index.ts` | Direct plugin registration, remove rollout helper | 15-25 |
| `packages/opencode/src/plugin/openai/codex.ts` | WS default, explicit known-endpoint Accept | 5-12 |
| `packages/opencode/src/plugin/openai/ws.ts` | Shared proxy route and reason propagation | 15-30 |
| `packages/opencode/src/plugin/openai/ws-pool.ts` | Abort recognition, active/pruning deadline ownership | 3-10 |
| `packages/opencode/src/effect/runtime-flags.ts` | Remove obsolete WS gate | 1 |
| `packages/core/src/v1/config/provider.ts` | Description-only: all response bytes | 8-12 |
| `packages/opencode/src/plugin/openai/README.md` | Correct default and deadline ownership documentation | 4-8 |
| `packages/opencode/test/provider/header-timeout.test.ts` | Parameterized SDK reader/protocol/cancellation regressions | 170-210 |
| `packages/opencode/test/session/llm.test.ts` | Logging assertions and actual WS-capable fixture / request-shape assertions | 60-100 |
| `packages/opencode/test/plugin/openai-ws.test.ts` | Reuse real servers, timeout reason and proxy route checks | 45-65 |
| `packages/opencode/test/provider/provider.test.ts` | Update existing body completion logging assertions | 4-8 |
| `packages/opencode/test/effect/runtime-flags.test.ts` | Remove obsolete flag assertions | 12-20 |
| `packages/opencode/test/plugin/openai-rollout.test.ts` | Delete obsolete channel-gate test file | 17 |

No source file is added, no Core V2/LLM runtime file is modified. Tests capped at the six named files including deleted rollout file. Standalone codex.test remains unchanged from the fixed baseline and still runs. Budget tradeoffs use existing parameterized tests/fixtures, not omission of behavioral coverage.

## 16. TDD Behavior Slices

Agreed seams from request and planning: Provider.getLanguage -> actual SDK doStream/doGenerate with loopback server; built-in Codex plugin loader -> existing socket/pool; existing LLM stream diagnostics. No tests of private source functions or copied timer logic.

| Order | Red behavior | Baseline failure | Minimal green / regression |
| --- | --- | --- | --- |
| 1 | parameterized headerless/JSON/error body stalls | chunk timer disabled, total deadline wins | remove MIME eligibility; normal typed timeout |
| 2 | arbitrary response bodies and fragmented SSE/tool/finish parse | timeout assertion in same scenario fails baseline | keep SDK-selected parser and unchanged bytes; correct parsing |
| 3 | cancel/total on custom adapted pending reader | ignored signal can hang until external probe | same combined abort settles original reader, original reason preserved |
| 4 | actual Provider socket transport on stable build; protocol Accept | baseline skips default production WS/Accept | remove obsolete gate and reuse existing adapter; standalone default preserved |
| 5 | WS signal error identity; same proxy route | baseline coerces reason/bypasses system proxy | reuse NetworkProxy; propagate original reason, preserve pool |
| 6 | HTTP fallback headerless stall and cleanup; default timers | original MIME gate also affects fallback | same generic Provider timer; existing pool regression |

New defect assertions must fail fixed baseline; ordinary preservation cases may parameterize existing assertions. Remove tests that only encode an abandoned implementation. No private method exports for testing.

## 17. Comments

Chinese comments only for raw bytes/heartbeats (not semantic tokens), preservation of dispatched deadline across headers, and separation of pool pruning from active request deadline. Remove newly obsolete comments when replacing affected logic; no task history/IDs in new comments.

## 18. Verification

| Command | Directory | Purpose |
| --- | --- | --- |
| `bun test 'D:\Temp\opencode\tui-transport-feedback.test.ts' --timeout 15000` | packages/opencode | original red-capable loop -> green |
| `bun test ./test/provider/header-timeout.test.ts --timeout 30000` | packages/opencode | narrow HTTP red-green |
| `bun test ./test/plugin/openai-ws.test.ts ./test/plugin/codex.test.ts ./test/effect/runtime-flags.test.ts --timeout 30000` | packages/opencode | WS/default/auth/cancel |
| `bun test ./test/session/llm.test.ts ./test/session/retry.test.ts ./test/session/processor-effect.test.ts --timeout 30000` | packages/opencode | diagnostic integration, retry/tool semantics |
| `bun test ./test/provider --timeout 30000` | packages/opencode | related providers/gateway regression |
| `bun typecheck` | packages/opencode and packages/core | impacted packages, no direct tsc |
| `git diff --check`; `git diff --numstat <fixed baseline> -- <task paths>` | repo | whitespace and exact budgets |
| fresh status/diff/cached diff/log, `git commit --only -- <task paths>` | repo | isolated verified commit; unrelated staged docs retained |

Plan-stage experiment results are in section 8. Green runs, actual diff and any missing prerequisite must be recorded in section 23. No live business data modifications.

## 19. Diff Budget

| Metric | Estimate/hard threshold |
| --- | --- |
| Production files | 7 modified; zero new |
| Production lines additions+deletions | estimate 120-220; hard <=800 |
| Test files | 5 modified + 1 deleted; hard <=6 |
| Test lines additions+deletions | current retained changes about 250; final estimate 310-390; hard <=400 |
| Plan | one new document, excluded from code budget |
| Generated lines | zero |

## 20. Real Risks and Open Decisions

SDK may consume JSON errors before its parser; protect the response body before SDK handles any HTTP status. Cancellation must reject before reader cancel turns pending read into EOF. Socket handshake proxy lookup is asynchronous, so check signal again before allocating socket. These are reachable on the changed path and covered in tests.

### Open Decisions Requiring the User

None. “Upstream WebSocket adjustments” is applied to current-path default transport and existing protocol/proxy/timeout behavior, not a migration to upstream's newer packages or unrelated model capabilities.

### Follow-up

| Concern | Evidence | Baseline behavior | Raised |
| --- | --- | --- | --- |
| V2/native timeout gaps | Core aisdk and llm transport inspected | MIME-gated timer/native WS request option unused | Planning; explicitly outside current TUI default path |
| Original remote stream stall and missing MIME origin | actual SSE response via Bun and curl lacked MIME | remote/proxy provenance unresolved | Investigation; local timer repair does not claim remote fix |

### Rejected Speculation

No secondary parser/sniffer, MIME fabrication, new HTTP retry engine, global timeout middleware, new WS continuation cache, or blanket upstream feature port. Current authoritative owners already cover these responsibilities or they are outside RQ6.

## 21. Audit Contract

Independent audit must inspect this exact revision, full verbatim requirement, full affected interfaces and fixed baseline. Reconstruct behavior from repository evidence, not builder claims. Apply root-owner/no-new-fallback/quality/budget/TDD rules. Block proven requirement gaps, regressions or reachable safety failures; record unrelated baseline concerns as Follow-up. Maximum six plan and three implementation full-scope rounds. No implementation before exact revision APPROVE and No blocking findings. Builder records verdict verbatim.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Concepts/files added |
| --- | --- | --- | --- |
| R2 | 10,14,15,22 | B-01: SDK-verified TimeoutError passthrough, preserving typed carrier. B-02: OpenAI loader supports already-admitted env/config providers and aliases without stored auth. N-01: update README | No new path/public setting; existing README added |
| R3 | 10,15,16,19,22,23 | Broad regression exposed existing Provider log assertions plus HTTP-only session fixtures; preserve standalone plugin default and select WS at production registration instead, leaving codex.test unchanged to stay within six test files | Test file slot moves from codex.test to provider.test; session fixture gains actual WS protocol support using existing Bun/Effect parsers; no new production path |
| R4 | 10,14,22 | B-03: replace provider-name loader exception by exact built-in Hooks identity; external loaders retain baseline stored-auth gate | Private WeakSet and internal identity predicate, no public hook/type/config extension; existing credential test also exercises a valid third-party hook |

| Round | Revision | Full scope | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02 Blocking; N-01 Non-blocking | BLOCK | ses_d776d1fbdffe6wqKmZQpBYT5x9 |
| 2 | R2 | yes | No blocking findings | APPROVE | ses_d776d1fbdffe6wqKmZQpBYT5x9 |
| 3 | R3 | yes | B-03 Blocking | BLOCK | ses_d776d1fbdffe6wqKmZQpBYT5x9 |
| 4 | R4 | yes | No blocking findings | APPROVE | ses_d776d1fbdffe6wqKmZQpBYT5x9 |

Verbatim independent verdict for round 1:

## Blocking findings

### B-01 非 SSE 超时经过 SDK 包装后，会丢失计划承诺的超时分类

- **Violated invariant:** INV5 要求超时保持可重试；§18 要求原始反馈测试转绿。
- **Evidence class:** reachable
- **Producer and execution path:** Provider 返回 JSON 或非 2xx 响应 → SDK 等待 `response.text()` → 新增通用 body deadline 抛出 `ResponseStreamError` → SDK 将其包装为带 HTTP 状态码的 `APICallError` → Session 错误映射。
- **Source evidence:**
  - `packages/opencode/src/provider/provider.ts:162` 生成 `ProviderResponseStreamError`。
  - `packages/opencode/node_modules/@ai-sdk/openai-compatible/node_modules/@ai-sdk/provider-utils/src/response-handler.ts:28`、`:106` 分别读取错误正文和 JSON 正文。
  - 同目录 `post-to-api.ts:123-135`、`:147-161` 将读取失败包装为 `APICallError`。
  - 同目录 `is-abort-error.ts:1-7` 的直通名单包含 `TimeoutError`，不包含 `ProviderResponseStreamError`。
  - `packages/opencode/src/session/message-v2.ts:1813-1816` 仅对无状态码的 `APICallError` 解包 transport cause。
  - `D:/Temp/opencode/tui-transport-feedback.test.ts:36-45` 对 JSON 分支直接断言 `ResponseStreamError` 实例。
- **Canonical-plan evidence:** §7 INV5；§10 第 3 项称现有 carrier 足够；§16 第 1 项；§18 原始反馈测试。
- **Responsibility owner:** Provider 与 SDK 的错误边界，以及既有 Session 错误分类入口。
- **Concrete behavioral consequence:** 按 R1 修改后，JSON 反馈测试仍会收到 `APICallError`，无法转绿。生产 `doStream` 收到正文停滞的 HTTP 400 等响应时，会得到通用的 `Failed to process error response`，现有分类也无法恢复其 timeout cause，违背 INV5。
- **Pre-R1 baseline behavior on the same path:** 非 SSE body 等待整请求期限；该期限产生的 `TimeoutError` 由 SDK 原样传递，再进入现有 transport 超时分类。
- **Minimal correction direction:** 在既有错误边界处理 SDK 的真实包装形态，并用实际消费者验证超时与重试分类，同时保留完整 4xx 业务拒绝的既有语义，勿仅放宽测试断言。

### B-02 WebSocket 安装仍受持久化凭据门控，遗漏环境变量和配置 API key 的生产入口

- **Violated invariant:** RQ3／INV4，以及 §6 声明的稳定版 OpenAI API／OAuth 默认 WebSocket 支持。
- **Evidence class:** reachable
- **Producer and execution path:** 用户通过 `OPENAI_API_KEY` 或 `provider.openai.options.apiKey` 提供凭据 → Provider 正常建立 OpenAI 模型 → `auth.get("openai")` 返回空 → 跳过 Codex auth loader → 未安装 WebSocket fetch → TUI 继续走 HTTP。
- **Source evidence:**
  - `packages/opencode/src/provider/provider.ts:1991-2001` 接纳环境变量凭据。
  - `packages/opencode/src/provider/provider.ts:2023-2025` 在缺少持久化 auth 时直接跳过插件 loader。
  - `packages/opencode/src/provider/provider.ts:2110-2120` 接纳配置中的 provider options。
  - `packages/opencode/src/provider/provider.ts:530-537` 的 OpenAI loader 只选择 Responses 模型及 header timeout。
  - `packages/opencode/src/plugin/openai/codex.ts:336-352` 在 auth loader 内创建 WebSocket pool。
  - `packages/opencode/test/provider/provider.test.ts:638-653` 已有使用 `OPENAI_API_KEY` 的真实 Provider 测试入口。
- **Canonical-plan evidence:** §6 API／OAuth 支持域；§10 第 5 项只调整插件默认值与注册；§15 未安排解除该安装门控；§16 第 4 项只验证插件 loader。
- **Responsibility owner:** OpenAI transport 的安装／选择边界；凭据来源不应决定是否安装默认 transport。
- **Concrete behavioral consequence:** R1 的默认值修改只覆盖持久化 auth 消费者。使用受支持环境变量或配置 API key 的 TUI 会话无法获得所承诺的默认 WebSocket 路径，直接调用插件 loader 的测试也检不出这一缺口。
- **Pre-R1 baseline behavior on the same path:** 这些入口同样走 HTTP；本项属于此次 WebSocket 默认支持尚未覆盖的需求路径。
- **Minimal correction direction:** 在既有 OpenAI transport owner 统一安装现有适配器，并通过真实 Provider 入口覆盖非持久化 API key，保持单一实现和现有接口。

## Non-blocking findings

- **N-01：运输说明会过期。** `packages/opencode/src/plugin/openai/README.md:3` 仍要求稳定版设置即将删除的环境开关，`:17` 仍笼统描述五分钟 idle timeout。应同步记录默认启用与连接修剪／活动请求期限的区别。
- 生产和测试行数目前属于估算，尚未证明超限；实现审计应按固定基线统计实际 additions＋deletions，并将删除的测试文件计入六文件上限。

## Follow-up

- 保留计划列出的 V2／native timeout 缺口，符合当前默认 TUI 链路范围。
- 远端长时间停滞及缺失 MIME 的来源继续单独调查；本地 deadline 修复只负责及时终止等待。

## Rejected speculation

- 无需新增 SSE 嗅探器或修补响应 MIME。实际安装的 SDK 根据 `doStream` 选择 SSE handler，直接消费响应 body。
- 无需同步修改 V1、V2 和 native 三套执行路径。
- 无需加入新的 HTTP fallback、重试引擎或 WebSocket continuation 缓存。

## Requirement and traceability coverage

| 需求 | 审计结论 |
|---|---|
| 普通 HTTP body 超时保护 | 修复 MIME 门控的 owner 正确；错误消费链存在 B-01 |
| SSE 正确解析、适当复用上游 | 复用请求选定的 SDK parser 路径合理 |
| 当前 TUI WebSocket 支持 | 现有 pool、协议和代理复用方向合理；生产凭据入口存在 B-02 |
| 精准替换、接口收敛 | 通用 body deadline 与共享代理选择具有内聚性 |
| 生产 ≤800 行；测试 ≤6 文件、≤400 行 | 计划保留硬上限，待实际 diff 验证 |
| 验证并提交 | 当前处于方案审计阶段，实施、实现审计、最终验证及提交均待完成 |

已核实 HEAD 为 `023c58cb40b375180d251fd90cbdef34e436aefc`，任务涉及的生产及测试目录与该基线一致。本轮完成源码、测试、实际安装 SDK 和固定 upstream revision 的交叉核对；测试执行授权仍待确认，计划中的运行结果未作为本轮独立复现结果。

## Primary-path and fallback verdict

TUI → SessionPrompt → SessionProcessor → 默认 AI SDK → Provider fetch 的主链成立。复用现有 body timer、SDK parser、NetworkProxy 和 WebSocket pool 符合单一路径方向；所列既有 HTTP pass-through／fallback 有当前实现和测试消费者。

B-01、B-02 表明这条主链的错误结果与 transport 安装覆盖仍不完整。

## Release verdict

**BLOCK — `docs/plans/tui-model-transport-timeouts.md`，R1，方案审计第 1 轮，全范围。**

修订计划、递增 revision、记录两项 blocker 的处理及 Revision Delta 后，重新进行全范围审计。当前 revision 不具备实施授权。

Verbatim independent verdict for round 2:

## Blocking findings

No blocking findings.

本轮按原始需求、完整 R2 和固定基线重新审计，前轮两项 blocker 已在方案层解决：

- **B-01 已解决。** R2 §10.3 保留 `ResponseStreamError` 实例与既有 code，仅将该超时实例的 `name` 设为 `TimeoutError`。实际安装 SDK 的 `is-abort-error.ts:1-7` 将其列为直通错误，`post-to-api.ts:123-135、147-161` 因此保留原错误；`packages/opencode/src/session/message-v2.ts:1785-1795` 继续按实例分类为可重试失败。该调整复用现有错误通道，完整 4xx 业务响应继续走原分类。
- **B-02 已解决。** R2 §10.5 将环境变量／配置凭据纳入既有 OpenAI loader 的安装资格，覆盖 extends 别名，并要求通过真实 `Provider.getLanguage` 入口测试空持久化 auth 的情况。它同时保留“其他插件不变、不合成凭据、不新增 transport installer”的边界。

## Non-blocking findings

- **N-01 已处理。** R2 §10.9、§15 已纳入 OpenAI README 的默认启用和期限归属说明。
- **记录修正：** `docs/plans/tui-model-transport-timeouts.md:417` 的实现审计占位记录仍写 R1，可行政性更新为 R2。
- 行数仍为估算；实现阶段须统计实际 additions＋deletions，删除的 rollout 测试计入六文件上限。

## Follow-up

保留原计划的两项后续事项：

1. 默认 TUI 链路之外的 V2／native timeout 缺口。
2. 远端长时间停滞及缺失 MIME 的来源调查。

二者均不进入本轮修复范围。

## Rejected speculation

- SDK 已按请求选择 SSE parser，无需额外嗅探器、顺序尝试解析器或响应 MIME 修补。
- 当前范围无需同步改动 V2／native transport。
- 无需新增重试引擎、HTTP fallback 或 WebSocket continuation 缓存。

## Requirement and traceability coverage

| 需求 | R2 覆盖结论 |
|---|---|
| 普通 HTTP 非 SSE 超时保护 | 在 Provider 的共同 body deadline 修复 MIME 门控，并覆盖 JSON／错误正文读取 |
| SSE 正确解析、对齐上游 | 保留请求选定的 SDK parser、原始字节及增量消费 |
| 当前 TUI WebSocket 支持 | 复用现有 pool，补齐默认启用、凭据入口、代理选择及超时原因传播 |
| 精准复用、控制接口扩张 | 新增调整均落在现有 owner；无新 parser、配置项或公共接口 |
| 生产 ≤800 行；测试 ≤6 文件、≤400 行 | 方案保留硬上限及实际 diff 检查 |
| 验证并提交 | 已列明 red-green、回归、包内 typecheck、实现审计和隔离提交门禁 |

已核对 Revision Delta：R2 的实质变化集中于超时错误名称、OpenAI loader 资格及 README。修订复用了现有路径，未引入额外状态、公共设置或替代算法。

本轮源码目录仍与固定基线一致。测试执行尚待授权；本结论依据直接读取的源码、接口和测试设计，计划记录的实验结果未计作本轮独立复现。

## Primary-path and fallback verdict

**方案通过。** 权威链路保持为：

`TUI → SessionPrompt → SessionProcessor → AI SDK → Provider timeoutFetch → HTTP／现有 WS pool`

超时由共同 Provider 路径负责，解析由 SDK 负责，代理复用 NetworkProxy。现有 HTTP pass-through／fallback 保留具体消费者与测试，新增 alternate success path 为零。

## Code quality verdict

方案层通过：调整集中在既有模块，无新增依赖、生产模块或公共接口。实际代码风格、清理行为、测试敏感性及行数预算由实现审计核验。

## Release verdict

**APPROVE — `docs/plans/tui-model-transport-timeouts.md`，R2，方案审计第 2 轮，全范围。**

批准仅适用于当前 R2。最终目标仍需完成批准方案的实施、验证、独立实现审计及提交。

Verbatim independent verdict for round 3:

## Blocking findings

### B-03 放宽 auth loader 资格会把空凭据传给外部 OpenAI 插件

- **Violated invariant:** R3 §10.5 要求“其他插件不变”；公共 `AuthHook.loader` 合同要求 `getAuth()` 返回非空 `Auth`。当前保留的改动破坏了该合同。
- **Evidence class:** reachable
- **Producer and execution path:** 用户配置合法的外部 OpenAI auth 插件，同时通过环境变量或配置提供 API key、未存储 auth → Plugin 加载外部 hook → Provider 新资格判断按 provider 名称放行 → 外部 loader 的 `getAuth()` 返回 `undefined`。按公开类型直接读取 `auth.type` 的 loader 随即抛错，导致 Provider 初始化失败。
- **Source evidence:**
  - `packages/plugin/src/index.ts:88-90`：`loader` 接收的回调类型为 `() => Promise<Auth>`。
  - `packages/sdk/js/src/v2/gen/types.gen.ts:146`：`Auth` 联合类型不包含 `undefined`。
  - `packages/opencode/src/plugin/index.ts:315-359`：外部插件进入同一 hooks 集合。
  - `packages/opencode/src/provider/provider.ts:1787-1788`：新增资格判断只检查 `base === "openai"`，无法区分内建 Codex 与外部 OpenAI hook。
  - `packages/opencode/src/provider/provider.ts:2025-2038、2047-2065`：该判断用于整个插件集合及别名循环，随后仍直接传入可能返回空值的 `auth.get`。
- **Canonical-plan evidence:** §10.5 保留既有 auth-loader 循环中的资格放宽，同时要求其他插件不变；§23 将当前 R2 实现列为继续保留的工作。
- **Responsibility owner:** Provider 的公共插件调用边界，以及内建 OpenAI transport 安装路径。
- **Concrete behavioral consequence:** 合法外部 OpenAI 插件会收到此前不会出现的空凭据；一次 loader 异常即可使 TUI 的 Provider／模型解析失败。内建 Codex 增加 `auth?.type` 仅保护自身。
- **Pre-R1 baseline behavior on the same path:** 两个循环在缺少 stored auth 时跳过 loader；环境变量／配置凭据继续支持原有 HTTP 模型调用。
- **Round basis (later rounds):** **strict class**——当前保留实现证明了相对固定基线新增的插件合同破坏及生产初始化回归。
- **Minimal correction direction:** 保持公共 auth loader 的非空凭据合同，把无持久化凭据的 WebSocket 安装限定在明确支持该输入的内建 OpenAI 路径。

## Non-blocking findings

- `docs/plans/tui-model-transport-timeouts.md:21` 仍称尚无生产／测试修改，与当前工作树及 §23 不一致，属于记录修正。
- §24 的占位 revision 仍为 R2，可同步更新。
- 当前测试 diff 为 **257 行、六个文件**。R3 已明确恢复 `codex.test.ts`、将文件名额移给 `provider.test.ts`；最终仍须统计实际 diff，当前估算未证明超限。

## Follow-up

继续保留原计划中的两项后续事项：

1. 默认 TUI 路径之外的 V2／native timeout 缺口。
2. 远端停滞及缺失 MIME 的来源调查。

## Rejected speculation

- 无需新增 SSE parser、MIME 修补或顺序尝试解析器。
- 无需为测试服务器增加生产 HTTP fallback。
- 尚未实施的 WebSocket fixture 存在多种可行写法；具体写法由真实协议断言和回归结果验证，不据此提出额外防御逻辑。

## Requirement and traceability coverage

| 需求／修订区域 | 审计结论 |
|---|---|
| 普通 HTTP body 超时 | 共同 Provider deadline 的修复方向保留，覆盖 JSON／错误正文 |
| SSE 解析 | 继续复用请求选定的 SDK parser；B-01 的标准超时名称修正保留 |
| WebSocket 默认生产入口 | 注册处显式启用可满足默认选择；凭据安装边界存在 B-03 |
| R3 测试 fixture | 使用 Bun upgrade 和 Effect SSE parser 承载真实 WS 合理，须保留内容、工具及 prepared-request 断言 |
| Provider 日志回归 | 更新已有日志消费者，保持原取消／EOF 断言强度，范围合理 |
| 行数与文件预算 | 硬上限保留，待最终实际统计 |
| 验证并提交 | 当前失败及 fixture errors 仍待修复、重跑和独立实现审计 |

已核对完整 R3、Revision Delta 和当前任务 diff。R3 将独立插件默认值恢复到基线、把默认启用留在生产注册处，比修改直接消费者更收敛；真实 WS fixture 的新增工作由生产路径变化所需的回归验证支持。

本轮未执行测试。计划记录的测试结果作为待核验记录，未计作独立复现。

## Primary-path and fallback verdict

共同 Provider timeout、SDK parser、NetworkProxy 和现有 WS pool 的主链保持清晰，R3 未计划新增备用成功路径。

**B-03 要求修正插件调用边界。** 原 B-02 所要求的环境变量／配置凭据覆盖仍须保留，同时维持外部插件的既有合同。

## Code quality verdict

生产注册与测试 fixture 的调整方向内聚。当前保留的 provider-name 资格判断扩大了公共插件输入域，违反责任与接口边界；其余实际代码质量、测试结果及预算继续留待实现审计。

## Release verdict

**BLOCK — `docs/plans/tui-model-transport-timeouts.md`，R3，方案审计第 3 轮，全范围。**

修订 canonical plan，处理 B-03 并记录 Revision Delta 后，再进行全范围审计。R2 的历史批准不授权当前 R3。

Verbatim independent verdict for round 4:

## Blocking findings

No blocking findings.

**B-03 已在方案层解决。** R4 §10.5 将无 stored auth 的资格放宽限定到 Codex 创建的确切 Hooks 对象，外部 loader 保持基线门控。

已直接核实身份判定所需的调用链：

- `packages/opencode/src/plugin/index.ts:304-312` 将内建插件返回对象直接加入 hooks。
- `packages/opencode/src/plugin/index.ts:450-452` 原样返回 hooks，保留对象身份。
- `packages/opencode/src/provider/provider.ts:2047-2065` 的别名循环仍持有基础 hook，可使用同一身份判定覆盖别名。
- 外部 Hooks 不进入该私有 WeakSet，继续遵守 `packages/plugin/src/index.ts:88-90` 的非空 Auth 合同。

当前工作树仍保留旧资格判断；本轮批准的是替换它的 R4 方案，实际修复须经实现审计确认。

## Non-blocking findings

- 前轮指出的“尚无任务修改”记录已修正，实现审计占位 revision 已更新为 R4。
- 当前测试 diff 仍为 **257 行、六个文件**。R4 保留恢复 `codex.test.ts`、改用 `provider.test.ts` 文件名额的安排；最终按实际 diff 检查六文件及 400 行上限。

## Follow-up

继续保留原计划的两项后续事项：

1. 默认 TUI 链路之外的 V2／native timeout 缺口。
2. 远端停滞及缺失 MIME 的来源调查。

## Rejected speculation

- 无需扩展公共 Auth 类型或插件配置来识别内建 hook。
- 私有 WeakSet 保存弱引用，当前路径无需额外生命周期管理器。
- 无需新增 SSE parser、MIME 修补、重试引擎或生产 HTTP fallback。

## Requirement and traceability coverage

| 需求 | R4 覆盖结论 |
|---|---|
| 普通 HTTP 非 SSE 超时 | 共同 Provider body deadline 覆盖 JSON／错误正文 |
| SSE 正确解析 | 复用请求选定的 SDK parser，保留增量消费与原始字节 |
| 默认 TUI WebSocket | 保留生产注册处启用、env/config/alias 凭据覆盖及共享代理 |
| 插件合同 | 精确身份替代 provider-name 例外，测试纳入合法外部 hook |
| 精准复用与预算 | 无新 transport 实现、公共设置或依赖；硬预算保留 |
| 验证并提交 | 回归修复、最终验证、实现审计及提交门禁完整保留 |

本轮核对了完整需求、R4、Revision Delta 及保留的任务改动。新增 WeakSet／内部身份谓词直接对应 B-03 的合同回归，未扩展为公共能力系统。撤掉身份区分会重新暴露该回归；当前设计保持在必要范围。

## Primary-path and fallback verdict

**方案通过。** 权威链路继续保持：

`TUI → SessionPrompt → SessionProcessor → AI SDK → Provider timeoutFetch → HTTP／现有 WS pool`

R4 的身份判定只控制内建适配器安装资格，不构成备用成功路径。现有 pass-through／fallback 范围保持不变。

## Code quality verdict

方案层通过。身份状态归 Codex 模块私有，Provider 仅消费内部判定；没有公共接口扩张或第二套运输实现。

本轮未运行测试。计划记录的回归失败仍须在实施阶段修复并重跑，实际类型、代码风格、清理行为和预算留待实现审计。

## Release verdict

**APPROVE — `docs/plans/tui-model-transport-timeouts.md`，R4，方案审计第 4 轮，全范围。**

批准仅适用于当前 R4；当前工作树及最终目标尚待独立实现审计、验证和提交。

## 23. Implementation Evidence

### Actual Files and Diff

Implementation is against the fixed pre-R1 baseline and approved R4. Final production TypeScript: **189 additions+deletions**, seven files, including five formatting-only lines requested by commit hooks after audit. Tests: **332 additions+deletions**, exactly six files including deleted rollout.test. README: five additional changed lines. One canonical plan document. No source/test file added, no generated changes, and no V2/native runtime changes.

| File | Added/deleted | Necessity |
| --- | --- | --- |
| Core `src/v1/config/provider.ts` | 6/5 | Explain existing chunkTimeout's protocol-neutral body semantics |
| `src/effect/runtime-flags.ts` | 0/1 | Delete superseded channel rollout switch |
| `src/plugin/index.ts` | 4/13 | Register built-in WS default and delete rollout helper |
| `src/plugin/openai/codex.ts` | 17/4 | Builtin factory records exact Hooks identity; private loader accepts absence; known endpoint Accept |
| `src/plugin/openai/ws-pool.ts` | 13/11 | Keep idle-prune ownership separate and preserve original aborted-attempt failure |
| `src/plugin/openai/ws.ts` | 11/15 | Reuse NetworkProxy for system route and preserve timeout reasons |
| `src/provider/provider.ts` | 49/40 | Generic body deadline, SDK-compatible typed timeout, abort and late-response settlement, known built-in credential eligibility, non-null combined signal |
| `test/effect/runtime-flags.test.ts` | 0/11 | Remove obsolete switch tests |
| `test/plugin/openai-rollout.test.ts` | 0/17 | Remove superseded channel gate assertions |
| `test/plugin/openai-ws.test.ts` | 30/0 | Actual socket pre/post-first-event timeout reason preservation |
| `test/provider/header-timeout.test.ts` | 195/4 | Real SDK/HTTP/WS regressions for generic body, fragmented parsing, credentials and fallback |
| `test/provider/provider.test.ts` | 2/2 | Preserve existing EOF/cancel diagnostic assertions under new body event names |
| `test/session/llm.test.ts` | 50/21 | Existing diagnostics and actual WS-capable fixture, preserving payload/tool/callback assertions |

`test/plugin/codex.test.ts` is byte-for-byte unchanged from baseline; the intermediate direct-default assertion was restored when production default moved to BuiltinCodexAuthPlugin. This factory packages approved identity registration while leaving direct CodexAuthPlugin consumers unchanged. Optional private auth input is explicitly typed; the external AuthHook contract was not edited. Original authorization deletion branches are restored after implementation audit B-04. The duplicate `body: init?.body` assignment was removed because `...init` already supplies exactly that request body. B-05 removed the impossible zero-signal route and its nullable private signal handling, using standard AbortSignal.any on the guaranteed non-empty list.

### Red-Green Test Evidence

- Four generic body regression cases failed with total TimeoutError before the MIME fix; afterward all receive the intended typed progress timeout and retain SessionRetry classification. JSON/400 SDK passthrough was independently verified in the plan-stage isolated SDK experiment.
- Custom fetch ignoring signals failed the cancellation and absolute-deadline cases with “response reader did not settle”; the shared abort/read cleanup made them pass. The final cases include disabled chunkTimeout with an active absolute deadline.
- A late custom 204 response failed with `AI_EmptyResponseBodyError` inside an APICallError; checking the original abort signal at response admission now preserves the actual elapsed deadline instead.
- Pre/post-first-event WebSocket reason tests failed identity checks before the low-level fix; both pass after preserving signal.reason. Real env/config/alias Provider requests failed by taking HTTP before credential eligibility repair; they now upgrade, complete, and retain the external loader's non-null contract.
- Fragmented, multiline/CRLF SSE text and tool calls are parsed by the actual SDK; an open tail under absent/wrong MIME must then time out. HTTP 1009 fallback is exercised through the actual Provider and its headerless stalled body uses the same typed timeout.
- Intermediate regressions were kept as failures until corrected: Provider 780/4 (old diagnostic assertions), Session 174/5 plus fixture errors (HTTP-only fixture), and private-hook type/lint issues. Corrected consumers/fixtures rather than adding production fallback or skipping tests.

### Verification Commands and Results

All commands below ran in `packages/opencode` unless another directory is stated.

| Command | Final result |
| --- | --- |
| `bun test ./test/provider --timeout 30000` | 786 pass, 0 fail; 1900 assertions; 10 files |
| `bun test ./test/session/llm.test.ts ./test/session/retry.test.ts ./test/session/processor-effect.test.ts --timeout 30000` | 179 pass, 0 fail; 587 assertions; 3 files |
| `bun test ./test/plugin/openai-ws.test.ts ./test/plugin/codex.test.ts ./test/effect/runtime-flags.test.ts --timeout 30000` | 116 pass, 0 fail; 318 assertions; 3 files |
| `bun typecheck` | pass, package opencode |
| `bun typecheck` in `packages/core` | pass |
| `bun script/guard/check.ts . --files '<12 changed TS paths>'` in repo root | 0 errors, 0 notes; includes all surviving changed TS files |
| `git diff --check` in repo root | pass |
| fixed-baseline `git diff --numstat -- <task paths>` | final production 189 <=800, tests 332 <=400, test files 6 <=6 |
| isolated live `bun.exe -e` using default BuiltinCodexAuthPlugin, current OAuth and system-selected route | WS 200, text-delta+finish, 1359ms; HTTP title/pass-through 200, absent MIME, text-delta+finish, 1558ms; neither overrides proxy env |

The unscoped workspace guard attempt produced no output within 120s and timed out. The subsequent required task-path guard completed with 0 errors/notes. Earlier lint findings (non-thenable assertion, consistent return, nullable private auth type) were corrected and the targeted guard rerun cleanly. There is no claim of a complete unscoped workspace lint run.

Raw runner-produced evidence for the unchanged final source, supplementing the second implementation audit:

| Artifact / raw trace | Contents |
| --- | --- |
| `D:/Temp/opencode/tui-transport-final.junit.xml` | Native Bun JUnit: 1081 tests, 2805 assertions, 0 failures, 0 skipped; combined final regression command in 114.19s |
| `D:/Temp/opencode/tui-transport-feedback.junit.xml` | Native Bun JUnit for original feedback loop: 3 pass |
| `D:/Temp/opencode/tui-transport-final.guard.json` | Native repository guard JSON for all 12 surviving changed TS paths |
| DB raw part `prt_288d99cab001CpjYcoE4fjUoOe` | Combined final regression command/workdir/native stdout/metadata.exit=0 |
| DB raw part `prt_288d99cb8001dTkGMk1JjxNnYf` | opencode `bun typecheck`, `$ tsgo --noEmit`, metadata.exit=0 |
| DB raw part `prt_288d99cc3001ZpTeebHsXqhLJx` | core `bun typecheck`, `$ tsgo --noEmit`, metadata.exit=0 |
| DB raw part `prt_288dbfc17001vqHb4SteFrsvJp` | Final guard report command/stdout/metadata.exit=0 |
| DB raw part `prt_288dbfc1a001aLTvf3QhLSw5wD` | Final original-feedback command/stdout/metadata.exit=0 |

Raw tool trace store is `F:/Opencode/opencode/opencode.db`, session `ses_d778e85b5ffe0z01jXAXAohx29`. Read-only SQLite query `select id,data from part where id in (...)` returns the original persisted tool-call input, output, time and native exit metadata; these rows were not authored or edited as evidence files. The user authorized local database reads. The user's GOAL authorizes necessary checks/isolated experiments and verification; the auditor may run the package-local checks with existing isolated fixtures. Test reports were generated directly by Bun/guard CLI, not handwritten. No production/test source changed to produce these evidence artifacts.

Commit-hook record: the first ordinary `git commit --only` was rejected by added-line-length checks for the Core description and WS route call. Only representation was adjusted: each unchanged description string is split into three concatenated string literals, and the unchanged `"provider"` argument is placed on its own line. No request, option, condition, output text or behavior changed; this administrative formatting does not change approved R4. It adds five production diff lines. No hook is skipped and no failed attempt is amended. A whole-index whitespace check also reported pre-existing unrelated staged documents; task-path staged/worktree whitespace checks pass, and those documents remain untouched and excluded.

### Original Feedback-Loop Result

`bun test 'D:\Temp\opencode\tui-transport-feedback.test.ts' --timeout 15000`: final rework 3 pass/0 fail, absent MIME 69ms, JSON 45ms, SSE 43ms under parallel regression load, all intended typed timeout instances. Baseline was 416ms/403ms total deadlines for the first two and 1 pass/2 fail.

### Actual Secondary and Replacement Path Inventory

One Provider body protection path, SDK request-selected protocol parsing, existing WS pool and shipped HTTP pass-through/fallback. No new fallback, parser, dependency, user configuration, retry policy or runtime. MIME gate and rollout gate deleted. Pool's default active-response idle clock replaced by Provider's configured clock; idle-prune/connect/rotation behavior preserved. Internal hook identity is weakly held and does not expand external plugin inputs. Diagnostic names updated in existing owners/consumers, original error carrier preserved.

### Remaining Unverified Items

Remote 14-minute stall/MIME omission provenance remains unverified and is not claimed fixed. Live installed daemon executable was not rebuilt/replaced/restarted; source-path correctness is verified. The optional Core V2/native runtime follow-up is outside user scope. Full unscoped workspace lint timed out; all changed TypeScript paths passed the repository guard.

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope | Findings | Result | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R4 | yes | B-04, B-05 Blocking | BLOCK | ses_d776d1fbdffe6wqKmZQpBYT5x9 |
| 2 | R4 | yes | B-06 Blocking (execution evidence) | BLOCK | ses_d776d1fbdffe6wqKmZQpBYT5x9 |
| 3 | R4 | yes | No blocking findings | APPROVE | ses_d776d1fbdffe6wqKmZQpBYT5x9 |

Rework: B-04 authorization branching restored, redundant request body duplicate removed without changing wire body; B-05 guaranteed non-empty signal combination and private signal parameter made non-null. All three regression groups rerun: 786/179/116 pass, zero failures. opencode typecheck, original loop (3 pass), all changed-path guard (0 errors/notes) rerun. No tests weakened, added fallback, new file or public contract change.

Verbatim independent implementation verdict for round 1:

## Blocking findings

### B-04 OAuth 请求头重写超出批准的 R4

- **Violated invariant:** 实现必须逐 hunk 对应批准方案，禁止夹带无关重构。
- **Evidence class:** contracted
- **Producer and execution path:** SDK 调用 Codex OAuth fetch → 删除原 authorization → 读取当前凭据 → 构造并发送请求。
- **Source evidence:** `packages/opencode/src/plugin/openai/codex.ts:379-384` 将原有三种 HeadersInit 分支替换为 `new Headers(init.headers)`，并复制 `init`。
- **Canonical-plan evidence:** §10.4、§10.5、§15 对该文件批准的行为是 Accept、默认运输注册、内建身份及初始空 auth 支持；未包含 authorization 处理重写。§23.610、§23.621 是实施后记录，不能扩展批准范围。
- **Responsibility owner:** Codex OAuth fetch。
- **Concrete behavioral consequence:** 该 hunk 改变了请求头规范化和入参修改方式，属于未批准的生产行为调整。当前 diff 因此无法按 exact R4 放行。
- **Pre-R1 baseline behavior on the same path:** 按 Headers、数组和对象分别删除 authorization；这一行为不阻碍本次超时、SSE 或 WebSocket 修复。
- **Minimal correction direction:** 撤回这段 authorization 规范化重构，保留 R4 批准的运输与 Accept 调整。

### B-05 无条件创建 controller 后遗留不可达的零信号分支

- **Violated invariant:** 实现代码质量门禁禁止新增死分支或遗留被当前改动淘汰的分支。
- **Evidence class:** contracted
- **Producer and execution path:** 每次 `timeoutFetch` 调用 → 无条件创建 `chunkAbortCtl` → 无条件加入 `signals` → 组合取消信号。
- **Source evidence:** `packages/opencode/src/provider/provider.ts:308、314` 保证数组至少包含一个信号；`:320` 仍保留 `signals.length === 0 ? null`，`:321` 仍按可空结果处理。
- **Canonical-plan evidence:** §10.2 的共同取消路径；§7 INV6；policy 的 Code-Quality Gate。
- **Responsibility owner:** Provider timeoutFetch 的信号组合。
- **Concrete behavioral consequence:** 当前改动使零信号路径不可达，却继续保留 nullable 分支，违反本仓库明确的死分支门禁。
- **Pre-R1 baseline behavior on the same path:** 关闭全部期限且未提供调用方 signal 时，零信号路径可达。
- **Minimal correction direction:** 按当前“至少一个信号”的保证收敛组合逻辑，删除不可达的零信号处理。

## Non-blocking findings

- 已独立核实实际预算：**生产 TypeScript 189 行，测试 332 行，恰好六个测试文件（含删除文件）**；README 另有五行变更，均在用户上限内。
- `git diff --check` 通过。
- 本轮未获测试执行授权。canonical plan 记录的测试、typecheck、guard 和 live probe 结果未作为本轮独立重跑结果。

## Follow-up

保留计划中的两项后续事项：

1. 默认 TUI 链路之外的 V2／native timeout 缺口。
2. 远端停滞和缺失 MIME 的来源调查。

## Rejected speculation

- 私有 WeakSet 不需要额外生命周期管理器。
- 无需新增 SSE parser、MIME 修补、重试引擎或生产 fallback。
- 不把未经复现的远端可靠性问题归因于本次实现。

## Requirement and traceability coverage

| 需求／关键修复 | 实现审计结果 |
|---|---|
| 普通 HTTP body 超时 | MIME 门控已删除，JSON／错误正文进入共同 deadline |
| SDK 超时分类 | 保留 `ResponseStreamError` 实例、code 和标准 `TimeoutError` 名称；对应实际 SDK 的直通条件 |
| SSE 增量解析 | 复用 SDK；新增测试覆盖缺失／错误 MIME、逐字节片段、多行及工具调用 |
| WebSocket 默认入口 | 生产注册使用内建 factory；独立 Codex 默认值及原测试保持基线 |
| 外部插件合同 | 两个 loader 循环使用确切内建身份，外部空 auth 回归已修正 |
| 代理与取消 | 复用 NetworkProxy，保留超时原因及现有 pool |
| 测试消费者 | 日志断言同步改名；WS fixture 复用 Bun／Effect，保留真实请求内容断言 |
| 范围与预算 | 预算通过；authorization 重构存在 B-04 |

已读取全部实现 diff，并核对其直接 producer／consumer。新增测试整体具有基线失败敏感性；被删除的测试对应已淘汰的 rollout 开关。当前未发现削弱内容、工具或 prepared-request 核心断言的改动。

## Primary-path and fallback verdict

共同 Provider deadline、SDK parser、NetworkProxy 和既有 WS pool 保持单一权威路径，未发现新增备用成功算法。原方案中的 B-01、B-02、B-03 已在实现中对应修复。

## Code quality verdict

**未通过。** B-04 属于未批准重构，B-05 属于当前改动产生的死分支。实际 diff 未新增公共配置、依赖、Protocol／HttpApi 或生成代码。

## Release verdict

**BLOCK — 实现审计第 1 轮，批准方案 R4，全范围。**

撤回越界改写、清理死分支并重新验证后，按同一 R4 进行全范围实现重审。当前实现尚不具备 verified 状态及提交放行条件。

Verbatim independent implementation verdict for round 2:

## Blocking findings

### B-06 返工后的验证结果尚缺可独立核验的执行证据

- **Violated invariant:** 实现放行前，必须确认最终 diff 的必要测试及检查已运行并通过；builder 的结果汇总不能代替执行证据。
- **Evidence class:** contracted
- **Producer and execution path:** 本轮修改 Codex OAuth fetch 和 Provider 信号组合 → 需要验证返工后的最终源码 → canonical plan 记录了重跑结果，但本轮提供的 artifact 只有实现 diff。
- **Source evidence:** `.opencode/policy/first-principles-engineering.md:569-577`；`docs/guides/workflow.md:93、101`。
- **Canonical-plan evidence:** §18 验证清单；§23.636-652 的结果表；§24.668 的返工重跑汇总。
- **Responsibility owner:** 实现验证与发布证据。
- **Concrete behavioral consequence:** 当前可以确认源码返工和预算，尚不能独立确认最终版本的测试、typecheck、guard 及原始反馈 loop 全部通过，因此不能放行到 verified。
- **Pre-R1 baseline behavior on the same path:** 不适用运行时比较；这是当前实现的发布证据门禁。
- **Round basis (later rounds):** 本轮源码 delta 需要对应的最终验证证据。
- **Minimal correction direction:** 提供该最终 diff 的原始执行输出／trace，或授权审计员运行 §18 的必要检查；本项不要求修改生产代码。

## Non-blocking findings

前轮两项源码 blocker 均已解决：

- **B-04 已解决。** `packages/opencode/src/plugin/openai/codex.ts:380-389` 恢复基线的 authorization 删除分支。
- **B-05 已解决。** `packages/opencode/src/provider/provider.ts:320-321` 直接组合保证非空的信号列表，私有 deadline 参数同步收敛为非空 signal。
- 删除重复的 `body: init?.body` 后，现有 SDK 请求正文仍由 `...init` 原样传递，未引入新的运输行为。
- 已独立核实：**生产 TypeScript 184 行、测试 332 行、六个测试文件**；README 另有五行。`git diff --check` 通过。

## Follow-up

保留原计划中的 V2／native timeout 缺口，以及远端停滞／缺失 MIME 来源调查。

## Rejected speculation

- 不把缺少原始执行输出解释为测试失败。
- 不要求新增 parser、fallback、公共配置或生命周期管理器。
- 不因本轮返工扩展到未受影响的旧代码。

## Requirement and traceability coverage

已比较两轮 artifact 的各文件内容标识：除 Codex 与 Provider 两个返工文件外，其余生产、文档及测试内容与上一轮一致；两份返工文件的完整差异已重新读取。

| 需求 | 当前结论 |
|---|---|
| 普通 HTTP body 超时 | 共同 deadline 覆盖 JSON、错误正文及缺失／错误 MIME |
| SSE 正确解析 | 继续复用 SDK，保留分片、多行和工具调用覆盖 |
| TUI WebSocket | 默认生产注册、凭据入口、共享代理及取消原因路径保留 |
| 外部插件合同 | 精确内建身份门控保留 |
| 精准修改与预算 | 前轮越界改写已撤回，预算通过 |
| 验证并提交 | 最终执行证据仍待核验 |

## Primary-path and fallback verdict

源码路径通过。Provider deadline、SDK parser、NetworkProxy 和既有 WS pool 保持单一权威实现，未发现本轮新增备用成功路径或运输语义回归。

## Code quality verdict

前轮指出的源码质量问题已修复。本轮未发现新的阻断性源码质量缺陷；测试和机械检查的最终执行结果仍受 B-06 门禁约束。

## Release verdict

**BLOCK — 实现审计第 2 轮，批准方案 R4，全范围。**

当前剩余阻断仅为验证证据。取得原始输出或执行授权后，继续核验同一 R4；生产代码无需为此新增改动。

Verbatim independent implementation verdict for round 3:

## Blocking findings

No blocking findings.

**B-04、B-05、B-06 均已解决。** 本轮补齐了验证证据核验，批准方案仍为 R4。

## Non-blocking findings

无剩余非阻断性修正要求。

已直接核验：

| 项目 | 结果 |
|---|---|
| Bun 原生回归 JUnit | **1081 tests、2805 assertions，0 failures、0 skipped** |
| 原始反馈 loop JUnit | **3 tests，0 failures、0 skipped** |
| 变更路径 guard JSON | **12 个 TS 文件，violations／notes 均为空** |
| opencode typecheck 原始记录 | 正确包目录执行 `bun typecheck`，输出 `$ tsgo --noEmit`，**exit 0** |
| core typecheck 原始记录 | 正确包目录执行 `bun typecheck`，输出 `$ tsgo --noEmit`，**exit 0** |
| 实际变更预算 | **生产 TS 184 行；测试 332 行、六个文件** |
| diff 完整性 | 13 个现存任务文件的 Git 内容哈希全部匹配本轮 artifact；rollout 测试保持删除 |
| 空白检查 | `git diff --check` 通过 |

两条 typecheck 记录通过获授权的只读 SQLite 查询核验，连接启用了 `query_only=1`。

## Follow-up

保留计划中的两项：

1. 默认 TUI 链路之外的 V2／native timeout 缺口。
2. 远端停滞及缺失 MIME 的来源调查。

全仓无范围限制的 guard 曾超时；所有变更 TS 路径的 guard 已通过。已安装 daemon 的替换／重启未纳入本次实现验证。

## Rejected speculation

无需新增 SSE parser、MIME 修补、运输 fallback、公共配置或生命周期管理器。本次放行不宣称修复远端停滞的来源。

## Requirement and traceability coverage

| 需求 | 核验结论 |
|---|---|
| 普通 HTTP 非 SSE 超时 | JSON、错误正文及缺失／错误 MIME 进入共同 Provider deadline |
| SSE 正确解析 | 复用 SDK，分片、多行、CRLF、文本及工具调用测试通过 |
| TUI WebSocket | 默认注册、env/config/alias 凭据入口、既有 HTTP fallback 及取消原因测试通过 |
| 外部插件合同 | 确切内建身份门控保留，外部 loader 的非空 Auth 合同保持 |
| 精准修改与预算 | 前轮越界改写已撤回，无新公共设置、依赖或第二套运输实现，预算通过 |
| 验证并提交 | 实现审计门禁通过；提交及提交后状态检查仍待执行 |

本轮延续完整原始范围，并核实源码相对上一轮未再变化；新增证据对应当前最终 diff。

## Primary-path and fallback verdict

**通过。** Provider deadline、SDK parser、NetworkProxy 和既有 WS pool 保持单一权威路径。MIME 门控和 rollout 门控已删除，现有 pass-through／fallback 范围保持不变。

## Code quality verdict

**通过。** 计划外 authorization 重构已撤回，零信号死分支已清理。类型检查和变更路径 guard 均通过，未发现剩余阻断性范围、风格或责任边界问题。

## Release verdict

**APPROVE — 实现审计第 3 轮，全范围；批准方案 R4。**

放行仅适用于本轮 artifact `tool_288d5633e001iXK0mok8l27XS5` 对固定基线 `023c58cb40b375180d251fd90cbdef34e436aefc` 的实际 diff。可记录 verified 并推进隔离提交；无关 staged 文件继续保持原样。
