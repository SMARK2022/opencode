# Canonical Implementation Plan: Streaming Snapshot Preparation

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: implementation
>
> Requirement source: current session user implementation request and quoted clarifications
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-25

Fixed pre-R1 baseline: `4cec24cef019db7a7ae09fc0a4128e8c46b5654b`.
Target: `verified-implementation-and-commit`. This is the sole canonical plan.
No implementation of this task exists at this baseline. Unrelated working-tree
and staged ACP, package, lockfile, workflow and plan changes are excluded.

## 1. Verbatim Requirement

> OK，没有问题。那下面的话呢，我们就结合如上这些内容去进行一个精准的一个调整，同时适当的因为这个execute这个工具，就是EXECUTE这个工具，它的这个流式解析可能之后也会有其他用处，所以适当做一个泛化性，它留一个这种通用基础接口。就是也不是通用的接口吧，就是说你可以看看有没有这个仓库内的这种接口逻辑一般是怎么样的去定义这个架构体系的，然后把它的那个接口让它保留其他的扩展的一些能力，然后同时我们去在现有这些基础上去实现我们这个流式，就是说错了，去实现我们这个snapshot的一个异步snapshot的一个机制，就是预snapshot的这种机制。然后相应这个patch反复比较这些东西，就是反复的重复工作什么这些东西，我认为应该去有效的去进行调整，以及适当的进行调整优化，对。所以这些东西你都可以去进行检查以及相应的调整。然后我认为你应该保持polite的原则，然后一些不必要的一些逻辑你都可以去移除掉。就是不必要的一些这个旧的逻辑，你可以适当去移除掉等等一些东西。有效清晰地去进行相应的调整修改。生产文件的修改数量呢，我认为应当适当保持在6个生产文件的修改以内。然后测试文件的修改数量呢，也保持在6个以内。同时生产代码的修改行数限定在320行以内。然后测试代码的修改的行数限定在420行以内。同时相关内容适当保持优秀，测试代码不必要的一些测试用例都可以去移除掉，或者说去调整掉它的时序，然后尽量避免测试用例和测试用例之间的过度耦合性。

Streaming clarification:
> 没有，我的意思是这个预解析指的是这个流式输出的时候进行解析，也就是对execute的工具进行流式输出解析。

Design constraint:
> 请你不要去过度地去加限制，加Restriction，加Gate，这些是都是没有必要的，不要去加什么额外的什么什么判断是否安全，不安全又退回，不要去做这种额外的这种Fallback逻辑。

Latest interface clarification:
> 我的建议是你避免去过度修改接口，或者说调整接口。如果你非得去需要的话，那我的理解是说你可以去，就是我我也允许说你的那些修改接口的话，所导出的一些这个HTTP的一些这种生成文件不计入生产文件数量内。

Commit authorization in the same user implementation message:
> - **目标终态**：< verified-implementation-and-commit>
>
> 仅当终态是 `verified-implementation-and-commit` 且状态已 verified：
>
> 2. 确定本 GOAL 的完整路径清单。工作区或 index 有无关内容时，使用 `git commit --only -- <本 GOAL 路径...>` 提交相关路径(包括plan)；相关 untracked files 先单独 `git add -- <paths>`，无关 staged/unstaged 内容保持原样。若同一路径混有无关修改，停止并报告。

The same implementation request specifies canonical planning, independent plan
audit, approved-revision TDD, independent implementation audit, and an isolated
Chinese conventional commit. Its workflow contract applies in full: plan audit
maximum six rounds, implementation audit maximum three rounds, record verdicts
verbatim; never self-approve. Budgets count additions plus deletions against the
fixed baseline, not net additions. The plan is excluded from production/test
budgets. Generated HTTP files would be excluded by the latest clarification;
none are expected.

## 2. Explicit Non-Goals

- No model/prompt changes, HTTP/schema/configuration changes or new dependencies.
- No execution of partial scripts or tool mutations during streaming.
- No new authorization classifier, fallback, worktree epoch, watcher cache,
  scheduler, configuration flag or independent Snapshot service.
- No redesign of ordinary tool/plugin permission boundaries. Preserve the
  real execution barrier; overlap existing independent preparation with capture.
- No whole-repository Snapshot/V2 migration. V2's tree comparison is evidence,
  not a runtime dependency to introduce into this path.

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| Root `AGENTS.md` | minimal coherent modules, no import aliases/star additions, package-local tests/typecheck |
| `packages/opencode/AGENTS.md` | Effect.cached and scoped fibers; no ambient context shims |
| `packages/opencode/test/AGENTS.md` | Deferred/readiness signals, real filesystem/Git fixtures |
| `packages/codemode/AGENTS.md` | host-neutral interpreter; authorization/persistence belong to host |
| `CONTEXT.md` | tools retain issuing provider-turn authorization |
| `docs/adr/README.md` | only unrelated triage ADR exists; no Snapshot ADR applies |
| engineering policy/template | original baseline, evidence/mappings, exact approval and audit stages |
| `script/guard/rules.ts:145-159`, `semantic.ts:20-26,137-169` | raw unknown decoding belongs outside Session business files; required mechanical check |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `session/processor.ts:144-280,373-396,755-789,847-930,1009-1037,1134-1338` | stream events, shared capture, authority, teardown, duplicated scan | observed |
| `session/tools.ts:90-117,138-178,190-345,622-684` | inventory, real invocation, permission, execute namespace mapping | observed |
| `snapshot/index.ts:39-47,164-175,358-395,704-745` | capture/index lifecycle, patch interface and wrappers | observed |
| `core/src/git.ts:24-91,699-714` | existing lock/index ownership and immutable tree comparison | observed |
| `core/src/session/runner/llm.ts:455-468,684-690` | established capture-then-compare pattern |
| `tool/tool.ts:40-88`, `tool/code-mode.ts:249-258,351-399` | worktree contract, source envelopes and existing Probe | observed |
| `tool/{shell,write,edit,apply_patch}.ts` | declared/ambient and actual permission-before-write positions | observed |
| `session/revert.ts:97-142` | authority follows real leaf tools, not execute parent | observed |
| `session/llm/{ai-sdk,freeform,native-runtime}.ts`, `llm/src/protocols/openai-freeform.ts:215-218` | normalized JSON raw stream, execute-before-event path | observed |
| `codemode/src/{codemode,input-blocks,interpreter/runtime}.ts`, package manifests | Acorn, input block syntax, existing partial-json and Effect | observed |
| `test/{snapshot/snapshot,session/snapshot-tool-race,session/prompt,session/execute,session/tools}.test.ts` | existing behavior seams and fixtures | observed |
| `codemode/test/codemode.test.ts`, `test/lib/{effect,llm-server}.ts` | tests and split SSE readiness support | observed |
| Debug agent handler, compaction Handle stubs | avoid required Handle expansion and unrelated edits | reachable |
| `D:/Temp/opencode/snapshot-preflight-probe.test.ts` | actual Git-backed pre-R1 red reproduction | observed |

## 5. Current Behavior

Normalized `tool-input-delta` -> buffered JSON raw -> complete call -> local
adapter `updateToolCall(...worktree)` -> synchronous cached Snapshot ->
plugin/permission/tool. Execute waits for full source, parses and probes it,
then dispatches real leaves through that same adapter. No stream-side calls
observation exists. Normal step completion calls `track()` then `patch(before)`;
both acquire the capture/index lifecycle and call `add()`. Cleanup needs live
worktree comparison when step-finish is absent. Revert uses leaf metadata.

## 6. Supported Input Domain and Reachability

| Input | Producer/guarantee | Path and owner | Class |
| --- | --- | --- | --- |
| direct declared/ambient tool name | registered local tool metadata | input-start -> Processor preparation | observed |
| normalized JSON execute source | existing native/SDK freeform encoders | raw buffer -> partial-json -> CodeMode observer | observed |
| partial static `tools.namespace.method(` | model JS source; parameters may remain unclosed | Acorn tokens -> host inventory lookup | contracted |
| comments/strings/regex/raw input blocks | CodeMode source syntax | tokenizer/input-block parser; no textual false positives | reachable |
| freeform options + raw input blocks | streamed code still contains `// @options:` until complete-call normalization | SessionTools reuses OpenAIFreeform.resolve/parse before CodeMode | observed |
| optional JS/TS fence wrapper | current code-mode tool normalization | observer recognizes the same opening wrapper | observed |
| computed/aliased calls | current interpreter supports data-driven scripts | unchanged real leaf execution barrier | reachable |
| provider-hosted tools | no local executable definition/adapter | no speculative capture unless local tool metadata exists | observed |
| canceled/failed/incomplete stream | provider/user interruption | per-process task cleanup, no speculative authority | observed |
| later external edits | shared worktree | tree-to-tree Patch excludes edits after captured end | observed |

The observer reports syntactically observed static calls, not a validated
execution trace. It need not resolve aliases, control flow or TypeScript types.
Real leaf invocation remains authoritative, as at baseline.

## 7. Required Invariants

| ID | Behavior | Evidence/test |
| --- | --- | --- |
| INV-01 | start capture while direct parameters or execute code are still streaming | user; split-stream readiness test |
| INV-02 | one shared baseline task; real side effects still await it | current adapter/Effect.cached; execution-order test |
| INV-03 | observation is host-neutral, has no tool/network execution | codemode instructions; tokenizer tests |
| INV-04 | worktree authority remains on real leaf calls; pure read executes with no capture | current Revert matrix; prompt/execute regressions |
| INV-05 | completed Patch compares exact captured trees, without scanning current worktree again | real red probe; immutable-tree test |
| INV-06 | preserve live-worktree Patch, directory/ignore scope, persisted Patch shape and cancellation | current callers/tests; regression suites |
| INV-07 | independent Snapshot and permission preparation overlap without changing authorization/hook ordering | execute host.begin before real leaves; Deferred integration test |
| INV-08 | <=6 production/6 test files; <=320/420 changed lines; only task commit paths | explicit budget; git numstat/status |

## 8. First Divergence and Root Cause

| Invariant | Origin -> propagation -> manifestation | Owner/proof |
| --- | --- | --- |
| 01/02/07 | capture only invoked synchronously at real adapter -> no earlier shared task -> serialized latency | Processor + SessionTools source and split-stream experiment |
| 03 | no source observation interface -> execute cannot signal side-effect intent during deltas | CodeMode exported interface |
| 05 | patch always captures mutable index -> duplicated add/index publication -> result includes later worktree edit | Snapshot.patch; actual reproduction |

Feedback command from `packages/opencode`:
`bun test D:/Temp/opencode/snapshot-preflight-probe.test.ts --timeout 30000`.
After correcting the isolated script's Effect import location, it ran actual
Snapshot.track twice, created `late.txt`, and called patch with before/after.
Result: **0 pass, 1 fail**; expected `["a.txt"]`, observed
`["a.txt","late.txt"]`, runtime ~11 s. This shows the current primary operation
reads the worktree despite an available end tree. No live database is used.

Plan experiment from `packages/codemode`: `bun -e` importing Acorn tokenizer,
Effect.cached/forkIn/Deferred/Fiber; split static call across five inputs,
including misleading comment/string and incomplete argument template.
Observed call counts `[0,0,0,1,1]`. Shared scoped task identity and `"tree"`
completion were asserted. Result PASS. No repository code was modified.

An additional `bun -e` experiment from `packages/opencode` used actual
OpenAIFreeform.resolve/streamStart/parse, partial-json and parseInputBlocks.
Input: options header, an input block containing `Don't parse this as
JavaScript.`, then incomplete `await tools.$opencode.write(`. Before protocol
normalization parseInputBlocks retained the whole source. After the existing
protocol parser removed the header, the actual input-block parser returned
exactly the incomplete write-call prefix. Result PASS.

## 9. Responsibility and Seam

| Concern | Owner/interface | Reason |
| --- | --- | --- |
| partial source observation | CodeMode observer factory, source -> newly observed static paths | parser owns JS, no Session imports |
| raw JSON/code extraction and observation binding | `util/code-input.ts`, host tool-input adapter supplied with selected inventory/catalog | one coherent adapter owns raw stream -> normalized code -> static paths -> worktree preparation intent |
| tool selection and binding | SessionTools | supplies existing selected tool definitions and catalog to input adapter |
| task lifecycle and execution ordering | Processor | owns stream and existing mutation barrier |
| immutable/live Patch comparison | Snapshot.patch(before, after?) | existing callers retain live semantics; explicit end tree selects immutable domain |

## 10. Single Approved Primary-Path Design

1. Add a CodeMode-exported observer factory in a small source module. Each
   instance accepts accumulated source, returns newly observed static
   namespace/tool paths. Acorn owns lexing; the existing input-block parser owns
   raw input. Recognize an optional source fence. Expected incomplete syntax
   ends prefix observation; it does not validate or replace complete execution.
2. Avoid full tokenization for every delta: only inspect after a newly completed
   static call candidate, remember the last candidate and emitted paths.
   Comments, strings, regex and input blocks do not become observed code calls.
3. Add a local `StreamingTool` type intersecting the existing LLM tool value with
   optional `worktree` and observer-factory metadata. SessionTools produces it,
   Processor consumes it. Existing required Handle, Tool.Def, provider schemas
   and plugin interfaces stay unchanged. Metadata is not a provider tool schema.
   SessionTools supplies its selected execute definition, catalog and inventory
   to `observeWorktree` in `util/code-input.ts`. That input adapter owns the
   complete observer factory formerly local to SessionTools: existing
   OpenAIFreeform.resolve/parse, partial-json/Schema decoding, CodeMode source
   observation and mapping paths to the supplied worktree declarations. Its
   private decoder returns source or no observable source yet; consumers only
   receive a typed observation callback. It removes a complete valid options
   header using the same protocol owner as final execution. CodeMode stays
   host-neutral; incomplete headers have no executable calls yet.
4. On input-start with declared/ambient, or input-delta observing an effectful
   execute leaf, start one Effect.cached scoped Snapshot fiber without joining.
   Keep observers per call ID; clear with existing raw-input attempt lifecycle.
5. The same cached fiber is joined by the real adapter's existing
   updateToolCall(worktree) before plugins/permissions/mutation. Speculation
   does not mark snapshotActive or toolWorktree. Capture result populates the
   existing baseline; later completed baselines remain reusable.
6. Bind capture to a Processor-owned child Scope linked to the service Scope;
   process completion/cancellation closes it after tool settlement/cleanup.
   Direct debug execution remains linked to service lifetime. No detached job.
7. Existing execute Probe/host.begin permission preparation can run while the
   speculative capture is pending; neither is moved behind the other. Ordinary
   tool hook/permission ordering remains unchanged.
8. Extend `patch(hash, after?)`. With an end tree, use existing read lock and
   `git diff --name-only -z hash after -- .`, preserving ignore/path output.
   With no end tree, retain actual live capture semantics used by Cleanup/CLI.
   Equal captured hashes return empty. No failure-triggered live rescan.
9. Normal step-finish passes completedSnapshot to patch; remove that repeated
   capture. Where natural, fork post-capture while finishing usage/reasoning,
   then join before persisting step-finish; this is within the same scope.

This removes the cost at its producers, rather than replacing the tool loop.
No partial tool calls execute. No new prerequisite authorization or gate exists.

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Share/disposition |
| --- | --- | --- |
| streaming observation vs full execution | primary-contract distinct observation/execution operations | no alternate successful execution |
| explicit after tree vs live Patch | primary-contract distinct inputs | preserve real Cleanup/CLI use |
| incomplete source token termination | partial-input domain, no validation verdict | not catch-and-success execution |
| dynamic/unobserved leaf | same actual execution entry | no new fallback |
| existing snapshot unavailable warnings | existing shipped behavior | preserve, do not expand |

New alternate success paths: 0. New diagnostic branches: 0, except rejecting
unexpected tokenizer exceptions (not converted to successful execution).
Estimated new diagnostic decision surface 0%, below 10%.

## 12. Workaround Deletion and Replacement

| Existing duplicate | Change |
| --- | --- |
| synchronous capture start at mutation adapter | shared early task, adapter joins same operation |
| normal completion patch recaptures index | explicit before/end tree comparison |
| stale comments describing old lazy behavior | replace only changed-path non-obvious ordering comments |

## 13. Forward Traceability

| Invariant | Path/file | Behavioral test |
| --- | --- | --- |
| 01/02 | tools binding -> Processor start/delta -> cached task -> real adapter | direct/execute split SSE; blocked capture releases after input progresses |
| 03 | CodeMode observer -> Acorn/input-block parser | character-split call, comments/literals/raw block and no host calls |
| 04 | observation only starts capture; real updateToolCall persists authority | existing prompt/execute Revert matrix |
| 05 | snapshot.patch(before,after), normal step-finish | later worktree file excluded; captured changes still present |
| 06 | same Patch shape/ignores/scope/cleanup | snapshot, race, prompt and execute regressions |
| 07 | execute host.begin then leaf joins | permission readiness visible while capture blocked; no tool write until release |
| 08 | approved paths only | numstat totals; package tests/typechecks; isolated commit |

## 14. Reverse Traceability

| Concept | Invariants | Why reuse needs this change |
| --- | --- | --- |
| CodeMode observer factory | 01/03 | Acorn exists; exported runtime currently only accepts complete programs |
| optional local tool preparation metadata | 01/04 | real registry already knows worktree; LLM definitions drop this local data |
| per-call observer state | 01/03 | provider calls interleave; partial source belongs to individual call IDs |
| cached scoped capture fiber | 01/02/07 | cached synchronous result cannot hide work behind streaming |
| optional patch end tree | 05/06 | live-only patch necessarily repeats scan; Git immutable trees already exist |
| process task finalization | 02/06 | speculative work now exists even without real execution |
| raw code-input boundary | 01/03; repository validation rule | existing Session callback receives raw provider JSON; required guard rejects unknown decoding in business files |

## 15. File-Level Change Plan

| File | Change | Budget additions + deletions |
| --- | --- | --- |
| `packages/codemode/src/call-stream.ts` | add host-neutral source observer | 65-85 |
| `packages/codemode/src/codemode.ts` | export observer through current namespace | 1-3 |
| `packages/opencode/src/session/tools.ts` | attach local metadata; supply existing inventory to observer adapter | 25-40 |
| `packages/opencode/src/util/code-input.ts` | complete host input observer factory: raw decoding, protocol normalization, CodeMode observation and declaration projection | 40-60 |
| `packages/opencode/src/session/processor.ts` | shared task, stream observation, cleanup, end-tree Patch | 80-110 |
| `packages/opencode/src/snapshot/index.ts` | optional end tree through existing wrappers, read comparison | 20-35 |
| `packages/codemode/test/codemode.test.ts` | observer behavior | 45-65 |
| `packages/opencode/test/snapshot/snapshot.test.ts` | immutable Patch and scopes | 35-55 |
| `packages/opencode/test/session/snapshot-tool-race.test.ts` | stream/capture/permission ordering | 100-170 |
| `packages/opencode/test/session/execute.test.ts` | only if existing fixture is the shorter seam | 0-65 |
| `packages/opencode/test/session/prompt.test.ts` | only changes required by existing authority regression | 0-20 |
| `packages/opencode/test/session/tools.test.ts` | only local metadata/fixture adaptation if needed | 0-15 |

No mandatory Handle member, HttpApi or generated artifact changes.

## 16. TDD Behavior Slices

Seams approved by preceding user acceptance: Snapshot service, CodeMode source
observation, actual SessionPrompt tool stream, existing authority/Revert tests.

| Order | Red behavior | Baseline failure | Minimal green |
| --- | --- | --- | --- |
| 1 | Patch between captured trees excludes later file | live-only API includes late.txt | end-tree argument through same comparison |
| 2 | observe call before argument/source closure | observer capability absent | Acorn prefix observer |
| 3 | direct write declaration starts capture before SSE tail | only real adapter starts capture | shared scoped task + local tool declaration |
| 4 | execute partial call starts capture before final code; permission preparation proceeds while blocked; include options + raw block prefix | no stream observation and synchronous mutation capture | existing protocol normalization, binding observer plus stream consumer |
| 5 | real file/authority/cancel result preserved | existing regressions | run existing suites, no intermediate-only assertions |

Use Deferred readiness, not sleeps to order tests. New assertions must fail
against fixed HEAD. Existing tests retain their coverage. No new private-method
or call-count assertions.

## 17. Comments

Only explain that source observations do not execute calls and that a speculative
baseline must be shared with actual execution. Write Chinese comments on
non-obvious changed ordering; no issue/revision IDs or code narration.

## 18. Verification

| Command | Directory | Evidence |
| --- | --- | --- |
| `bun test D:/Temp/opencode/snapshot-preflight-probe.test.ts --timeout 30000` | packages/opencode | original actual-Git red -> green |
| `bun test test/codemode.test.ts` | packages/codemode | observer plus interpreter regression |
| `bun typecheck` | packages/codemode | package types |
| `bun test test/snapshot/snapshot.test.ts --timeout 30000` | packages/opencode | real Git, ignores, restore, worktrees |
| `bun test test/session/snapshot-tool-race.test.ts test/session/tools.test.ts --timeout 30000` | packages/opencode | split stream and execution order |
| `bun test test/session/execute.test.ts test/session/prompt.test.ts --timeout 30000` | packages/opencode | runtime/permissions/Revert |
| `bun typecheck` | packages/opencode | all package consumers |
| `git diff --check`, scoped `git diff --numstat` | root | whitespace/budgets |
| `bun script/guard/check.ts . --files <all task production/test paths, comma-separated>` | root | architecture/semantic/lint ratchets |

Other relevant failing checks must be diagnosed, not reclassified as unrun.

## 19. Diff Budget

Hard maxima: production 6 files/320 additions+deletions; tests 6 files/420
additions+deletions. Plan and authorized generated HTTP artifacts excluded.
Expected: 6 production files/~200-260 changed lines, 3-6 test files/~150-250 lines.
New dependencies/configuration/migrations/generated artifacts: zero.

## 20. Real Risks and Open Decisions

Earlier capture intentionally moves observation time earlier within a shared
worktree. User explicitly accepts this timing change. Existing Git locks
serialize index operations, not external writes; no new worktree lock is added.

### Open Decisions Requiring the User

None at plan stage.

### Follow-up

| Concern | Baseline behavior | Disposition |
| --- | --- | --- |
| arbitrary dynamic tool aliases/control-flow prediction | resolved only at real execution | unchanged; outside lexical observation |
| full incremental script execution | full programs execute after complete input | separate future work, not implemented |
| ordinary tool permission extraction | permission occurs inside tools after plugin | preserve; early Snapshot already overlaps streamed input |

### Rejected Speculation

No workspace generations, filesystem watchers, secondary parser, or automatic
retry/rescan is justified by this scope.

## 21. Audit Contract

Independent adversarial-auditor reads original requirement, this exact revision
and relevant repository evidence; full original scope each round. Plan audit
verifies the complete route from fixed baseline. Implementation audit verifies
all actual task hunks and direct paths. Findings require policy evidence,
baseline comparison and a concrete consequence. Primary does not load audit
materials, narrow scope, self-approve or send design defenses.

## 22. Revision Delta and Plan Audit Record

R1: initial full scope from fixed pre-implementation baseline.

| Revision | Changed sections | Prior finding resolution | Added/removed concepts and files |
| --- | --- | --- | --- |
| R2 | 1,6,8,10,16,22 | B-01 reuse existing freeform source normalization before CodeMode, add combined split input test; NB-01 quote original target and commit authorization | no new files/invariants; existing protocol parser reused by SessionTools |
| R3 | 3,9,10,14,15,18,19,22,23 | required lint rejected raw unknown decode in Session business file; move existing decoding to an actual raw-input boundary | adds util/code-input.ts (sixth production file); no behavior/domain/fallback/invariant expansion |
| R4 | 9,10,15,22,23 | tiny-module rule rejects decoder-only one-consumer file; move complete existing host observation factory into that boundary instead | no additional files/state/behavior; SessionTools only wires selected metadata; CodeMode remains host-neutral |

| Round | Revision | Full scope | Findings | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01; NB-01 | BLOCK | ses_d57977f33ffe5lPg3t4dQwwUNe |
| 2 | R2 | yes | No blocking findings | APPROVE | ses_d57977f33ffe5lPg3t4dQwwUNe |
| 3 | R3 | yes | No blocking findings | APPROVE | ses_d57977f33ffe5lPg3t4dQwwUNe |
| 4 | R4 | yes | No blocking findings | APPROVE | ses_d57977f33ffe5lPg3t4dQwwUNe |

### Plan Audit Round 1 Verbatim

## Blocking findings

### B-01 流式源码尚未去除 freeform options 信封，带输入块的 Execute 无法提前触发 Snapshot

- **Violated invariant:** INV-01；计划 §6、§10 承诺在 Execute 源码及参数仍在流入时识别静态调用，并正确处理原文输入块。
- **Evidence class:** reachable。
- **Producer and execution path:** 模型通过现有 freeform 接口输出 `// @options:`、原文输入块及工具调用。流式 adapter 只把整段原文编码进 JSON 的 `code` 字段；完整调用到达时，adapter 才解析并移除 options 行。R1 规定的 `raw buffer → partial-json → CodeMode observer` 因而收到与最终执行不同的源码。
- **Source evidence:**
  - `packages/opencode/src/tool/code-mode.ts:78-92`：Execute 确实支持 `environmentID`、`timeout` 等 options。
  - `packages/opencode/src/session/llm/freeform.ts:112-127`：流式片段直接经过 `streamDelta`，完整调用才经过 `completed`。
  - `packages/opencode/src/session/llm/freeform.ts:42-44`、`packages/llm/src/protocols/openai-freeform.ts:180-186`：完整调用会拆出 options，并移除首行。
  - `packages/llm/src/protocols/openai-freeform.ts:215-218`：流式编码只包裹、转义原文。
  - `packages/codemode/src/input-blocks.ts:14-15`：现有输入块解析器只在源码开头出现 `@input` 时进入输入块解析。
- **Canonical-plan evidence:** §6 的输入域，§9 的源码提取职责，§10 第 1–4 项，以及 §15–16 的文件和测试安排；见 `docs/plans/streaming-snapshot-preparation.md:101-104`、`:153-174`、`:247-269`。
- **Responsibility owner:** freeform 到 SessionTools 流式绑定之间的源码归一化边界；CodeMode 继续只接收宿主无关的源码。
- **Concrete behavioral consequence:** 以下合法调用的流式前缀会暴露问题，后续参数继续流入：

  ```text
  // @options: {"timeout":600000}
  // @input: text <<'END'
  Don't parse this as JavaScript.
  END
  await tools.$opencode.write(
  ```

  完整执行会先移除 options，再由输入块解析器取出原文。按 R1 的流式路径，输入块解析器看到的是 options 行，直接把整段内容当作代码；Acorn 会在原文中的单引号处停止，无法观察后面的真实 `write(`。Snapshot 仍要等真实 leaf adapter 才开始，所要求的提前准备在这一现有支持场景中失效。§16 的独立 observer 测试没有覆盖这个信封与输入块组合。
- **Pre-R1 baseline behavior on the same path:** 完整调用正常解析输入块，并在真实写入前同步捕获 Snapshot；没有流式提前捕获能力。R1 对该受支持输入仍停留在这一基线行为。
- **Minimal correction direction:** 在现有 freeform 归一化边界对齐流式观察与最终执行的源码，并通过带 options 和原文输入块的分片流测试验证提前捕获；保持单一解析路径。

## Non-blocking findings

### NB-01 提交授权的记录需要补出处

计划 §1、§24 将隔离的中文 commit 列为已获用户授权的步骤，但本次提供的原始需求与澄清没有包含提交指令。补充稳定的原文出处，或将提交保留为另行授权动作；计划审批本身不授予提交权限。

## Follow-up

无新增 Follow-up。动态别名和依赖运行结果的调用仍由真实 leaf 执行入口处理，可以保持本次范围。

## Rejected speculation

- 不要求新增 worktree epoch、文件监听器、安全分类器或失败后重扫。
- 静态观察无需预测控制流或解析动态别名；保留真实执行屏障即可。
- `patch(before, after)` 与 `patch(before)` 分别处理已捕获树和实时工作树，属于明确的输入合同分支。

## Requirement and traceability coverage

| 范围 | 审计结论 |
|---|---|
| Execute 流式解析与可复用基础接口 | 宿主无关 observer 的职责合理；B-01 阻断现有 freeform 输入域的完整覆盖。 |
| 异步预 Snapshot、共享捕获、真实执行等待 | 已追踪 Processor、SessionTools、Execute Probe 和真实 leaf 路径；共享任务及权限准备并行的方向成立。 |
| 取消、清理、leaf authority、Revert | 计划保留现有执行与归因 owner；新增任务明确归属 Processor Scope。 |
| 消除重复 Patch 扫描 | 已确认正常 step-finish 当前先 `track()` 再由 `patch()` 重扫；使用已捕获 end tree 能直接消除重复工作。 |
| 实时 Patch、忽略规则、目录范围、持久化形状 | 计划明确保留，相关调用及测试已检查。 |
| 文件与行数预算 | 规划为 5 个生产文件、最多 6 个测试文件；估算在用户上限内，最终须以实际 diff 核验。 |
| 测试敏感性 | 树间 Patch、提前捕获和权限并行切片能暴露基线缺失；需要补齐 B-01 的组合输入。 |

已独立核对固定基线 `4cec24cef019db7a7ae09fc0a4128e8c46b5654b`，任务涉及的现有源码和测试相对此基线尚无实现 diff；所查范围的 `git diff --check` 通过。本轮验证为源码、测试和只读 Git 检查；计划记载的 Bun 实验结果未独立复跑。

## Primary-path and fallback verdict

主路线符合要求：提前启动同一次 Snapshot，真实 adapter 等待它；正常完成使用 before/end tree 比较；异常收尾保留既有实时 Patch。未发现计划新增失败后转成功的 fallback。

模块分工及接口改动范围总体克制。B-01 应在已有源码归一化路径上解决，保持当前简洁方向。

## Release verdict

**BLOCK — R1。**

本结论覆盖原始需求、全部计划变更区域及直接受影响的行为路径。审计文件的 Git blob 标识为：

`dd1d7f581d35430aefabc08c63498d92c78a9d17`

修订 B-01 后，递增计划 revision、保持实施未授权，并提交下一轮全范围审计。

### Plan Audit Round 2 Verbatim

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。NB-01 的授权引文缺项已在 R2 §1 补录，提交步骤仍受 `verified` 状态和任务路径隔离条件约束。

## Follow-up

无新增项。动态别名、控制流预测和完整增量执行继续保持原有范围划分。

## Rejected speculation

- 不要求增加 worktree epoch、文件监听、安全分类器或失败后重扫。
- 静态 observer 无需预测实际执行分支；真实 leaf adapter 继续拥有执行屏障和工作树归因。
- 已捕获树比较与实时工作树比较分别服务明确的输入合同，可以共用现有 Snapshot 接口。

## Requirement and traceability coverage

本轮依据 Re-audit Rounds 规则复核了原始需求、完整 R2、全部计划变更区域及直接影响路径。

**B-01 已在计划层面解决。** R2 明确在 SessionTools 流式绑定中复用现有 `OpenAIFreeform.resolve/parse`，随后把源码交给宿主无关的 CodeMode observer；同时增加 options 与原文输入块组合的分片测试。见 `docs/plans/streaming-snapshot-preparation.md:188-192`、`:290`。

已直接核对协议 parser 的首行拆分行为及输入块 parser 的入口条件，修订能覆盖上一轮指出的前缀：
- `packages/llm/src/protocols/openai-freeform.ts:180-186`
- `packages/codemode/src/input-blocks.ts:14-15`

| 要求／不变量 | 覆盖结论 |
|---|---|
| INV-01：流式期间提前捕获 | 直接工具声明、Execute 静态调用及 B-01 组合输入均有生产路径和分片测试安排。 |
| INV-02：共享捕获、执行前等待 | 保留同一次 cached 捕获；真实 adapter 等待该任务。 |
| INV-03：通用观察接口 | CodeMode 只观察源码，不承担 Session、权限或协议信封职责。 |
| INV-04：leaf authority | 推测捕获不登记工作树权限，真实 leaf 继续拥有归因。 |
| INV-05：消除重复比较 | 正常完成传入已捕获 end tree，移除 Patch 的重复工作树捕获。 |
| INV-06：既有合同与取消 | 实时 Patch、路径／忽略规则、持久化形状及清理路径均保留。 |
| INV-07：准备工作并行 | Execute Probe／权限准备与捕获并行，原 hooks 和真实执行顺序保留。 |
| INV-08：范围与预算 | 仍为 5 个生产文件、最多 6 个测试文件；新增归一化复用现有协议实现，没有增加文件或不变量。 |

本轮只读 Git 检查确认 HEAD 仍为固定基线，任务涉及的现有源码和测试尚无实现 diff。计划记录的 Bun 实验未在本轮独立复跑；实际红绿测试、类型检查及行数预算留待实施验证。

## Primary-path and fallback verdict

**通过。**

每项职责保持一条权威路径：协议实现负责源码归一化，CodeMode 负责静态观察，Processor 负责共享捕获及生命周期，真实 leaf adapter 负责执行等待和归因，Snapshot 负责树比较。

R2 针对 B-01 复用既有 parser，未增加备用解析器、失败后成功路径或额外安全门槛。计划级模块边界和接口范围符合仓库质量要求；实际代码质量仍由实施审计核验。

## Release verdict

**APPROVE — R2，全范围计划审计。**

批准仅适用于本次读取的规范计划：

- 路径：`docs/plans/streaming-snapshot-preparation.md`
- Revision：`R2`
- Git blob：`41b86d57ca7750ab714eb5df4f6ab4392d6b5af8`

记录本轮原文结论并完成审批元数据转换后，可按该精确版本进入实施。实施完成后仍须通过独立全范围实施审计，才能进入 `verified`。

### Plan Audit Round 3 Verbatim

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。上一轮 B-01 的源码归一化修正及 NB-01 的引文补录均保留在 R3 中。

## Follow-up

无新增项。动态调用预测、完整增量执行及普通工具权限提取继续保持既定范围。

## Rejected speculation

- 不要求新增安全分类器、worktree epoch、文件监听器或失败后重扫。
- 流式前缀暂时没有可观察源码，属于观察接口的正常输入域；真实执行仍经过既有参数校验与执行屏障。
- 原文解码、协议归一化和源码观察是同一路径上的不同职责，不构成备用解析算法。

## Requirement and traceability coverage

本轮复核覆盖原始需求、完整 R3、保留的 R2 实现，以及各变更区域的直接生产者、消费者和测试。

**R3 新增的原始输入边界有仓库规则依据。** `script/guard/rules.ts:145-159` 将 Session 业务文件中的 unknown 解码列为错误，`script/guard/semantic.ts:20-26` 实施该检查。计划将原始 JSON 解码和协议归一化迁至 `util/code-input.ts`，向 SessionTools 返回明确的源码类型，符合这条职责边界。

这次增长没有增加业务状态、配置、fallback 或公共接口。直接退回 R2 会保留该规则违规；新增一个实际承担解码工作的窄模块是合理调整。

| 要求／不变量 | 覆盖结论 |
|---|---|
| INV-01、03：流式解析与通用观察接口 | 原始输入边界 → SessionTools 目录映射 → CodeMode observer；保留 options、输入块、字面量和分片测试。 |
| INV-02、07：异步共享捕获与准备并行 | 保留同一次捕获任务；真实执行等待它，Execute 权限准备可独立推进。 |
| INV-04：leaf authority | 观察只启动准备，实际 leaf 继续登记工作树归因；Revert 路径保持原合同。 |
| INV-05：消除重复 Patch 扫描 | 正常完成使用已捕获 before/end tree；测试同时验证捕获后的新增、撤销改动不会污染结果。 |
| INV-06：既有行为与清理 | 保留实时 Patch、目录／忽略规则、持久化形状及取消清理路径。 |
| INV-08：范围与预算 | 规划为 6 个生产文件、最多 6 个测试文件；生产和测试行数上限保留，并要求最终机械核验。 |

已核对当前任务 diff 和新增 observer、测试；所查已跟踪文件的 `git diff --check` 通过。R3 的 `util/code-input.ts` 尚待实施，当前 `session/tools.ts` 中的解码也尚待迁移。计划 §23 记录的测试和 guard 结果未在本轮独立复跑，最终迁移后的完整检查仍须完成。

## Primary-path and fallback verdict

**通过。**

R3 保持原有主路线，仅调整解码职责的位置：

原始输入解码及 freeform 归一化 → 静态源码观察 → 共享 Snapshot 准备 → 真实 leaf 执行屏障 → 已捕获树比较。

计划级代码质量符合要求：新增模块承担实际输入边界，避免把协议和 unknown 解码留在 Session 业务逻辑中；同时保留既有 parser，没有加入规则豁免、类型压制或恢复策略。实际代码质量及 guard 清零由实施审计核验。

## Release verdict

**APPROVE — R3，全范围计划审计。**

批准仅适用于本次读取的规范计划：

- 路径：`docs/plans/streaming-snapshot-preparation.md`
- Revision：`R3`
- Git blob：`bbe4bb323eca360a5e8fdfc9219ae1ca16a8bc37`

记录本轮原文结论并完成审批元数据转换后，可按 R3 实施边界迁移。此结论批准计划；实际 diff 仍须通过独立全范围实施审计，才能进入 `verified`。

### Plan Audit Round 4 Verbatim

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。此前 B-01 的 freeform 源码归一化修正及 NB-01 的授权引文补录继续保留。

## Follow-up

无新增项。动态调用预测和完整增量执行继续保持既定范围。

## Rejected speculation

- 不要求增加消费者、填充代码行数或豁免 guard。
- 不要求新增安全分类器、工作树版本状态或失败后重扫。
- 流式观察继续只产生准备意图；权限决定、实际执行和工作树归因仍由现有 owner 承担。

## Requirement and traceability coverage

本轮按 Re-audit Rounds 规则复核了完整 R4、保留的实现与测试，以及相关生产者和消费者。

**R4 的职责合并合理。** 当前解码器位于 `packages/opencode/src/util/code-input.ts:9-20`，其唯一业务调用方又在 `packages/opencode/src/session/tools.ts:696-718` 组合协议解析、源码观察和目录映射。R4 将这条完整转换链迁入同一个输入适配器，SessionTools 只提供已选工具与目录。

已直接核对 `script/guard/rules.ts:405-408` 和 `script/guard/size.ts:121-148`：小型、单一调用方模块确实受错误级规则约束。R4 合并的是既有相关逻辑，没有为满足阈值增加业务行为。退回 R3 会保留当前浅层拆分。

| 要求／不变量 | 覆盖结论 |
|---|---|
| INV-01、03：流式解析和通用基础接口 | 宿主输入适配器负责解码、协议归一化及声明映射；CodeMode 保持宿主无关的静态观察接口。 |
| INV-02、07：共享捕获和准备并行 | 同一捕获任务供提前准备与真实执行等待；权限准备顺序保持既定合同。 |
| INV-04：leaf authority | 观察不登记工作树权限，真实 leaf 继续拥有执行和归因。 |
| INV-05：减少重复工作 | 正常完成使用已捕获树比较；相关测试覆盖后续新增与内容恢复造成的污染。 |
| INV-06：既有行为和清理 | 实时 Patch、路径与忽略规则、持久化形状及取消清理路径保留。 |
| INV-08：范围和预算 | 仍为 6 个生产文件、最多 6 个测试文件；硬性行数预算及最终机械核验要求保留。 |

本轮所查已跟踪任务文件的 `git diff --check` 通过。当前工作树仍是 R3 的拆分形态，R4 的完整工厂迁移尚待实施；迁移后的 guard、类型检查、相关测试及最终预算仍须验证。计划记录的历史 Bun 检查未在本轮独立复跑。

## Primary-path and fallback verdict

**通过。**

R4 保持一条完整主路径：

原始流式输入 → 既有协议归一化 → CodeMode 静态观察 → 已选工具声明映射 → 共享 Snapshot 准备 → 真实执行屏障 → 已捕获树比较。

计划级代码质量符合要求：输入适配器对外返回观察回调，私有解码细节留在模块内部；SessionTools 的职责收敛为工具选择和接线。没有新增备用解析器、恢复策略、配置或权限接口。

## Release verdict

**APPROVE — R4，全范围计划审计。**

批准仅适用于本次读取的规范计划：

- 路径：`docs/plans/streaming-snapshot-preparation.md`
- Revision：`R4`
- Git blob：`ad153b311c7a469f72a382aa3b16a815ab091298`

记录本轮原文结论并完成审批元数据转换后，可按 R4 实施职责合并。实际 diff 仍须通过独立全范围实施审计，才能进入 `verified`。

## 23. Implementation Evidence

Implementation of the R2 body exists from the same fixed baseline; every part
remains in this plan's complete current route. Current task paths:
codemode/src/call-stream.ts, codemode/src/codemode.ts, opencode/src/session/
processor.ts, opencode/src/session/tools.ts, opencode/src/snapshot/index.ts,
codemode/test/codemode.test.ts, opencode/test/snapshot/snapshot.test.ts and
opencode/test/session/snapshot-tool-race.test.ts. R3 moves decoding out of the
business callback and adds only util/code-input.ts.

Red-green:
- Actual tree comparison test: expected a/b/new, baseline returned b/late/new;
  green after passing the captured tree.
- CodeMode observer: three baseline missing-function failures, then three pass.
- Corrected stream fixture invokes real onRequestPrepared before first events.
  A temporary Bun loader run from packages/codemode installed before importing
  opencode test preload loaded the exact HEAD Processor with `git show`.
  All three tests fail with capture-not-started on that implementation; current
  implementation passes direct streaming, execute options/raw-block streaming
  with permissions ready while capture blocked, and active Session cancellation.

Executed package-local checks:
- codemode: `bun test test/codemode.test.ts`: 127 pass; `bun typecheck`: pass.
- opencode: snapshot suite: 60 pass, 4 pre-existing platform skips (~462 s).
  First 240 s shell deadline was insufficient; no assertions were weakened.
- opencode: execute + prompt: 248 pass, 15 pre-existing skips (~575 s).
- opencode: snapshot-tool-race + tools: 6 pass; `bun typecheck`: pass.
- Original isolated Git loop: green. One small fixture measured explicit
  tree comparison 450 ms versus live capture/comparison 1,500 ms.
- git diff --check: pass.
- Guard initially reported unknown validation and consistent-return, plus
  existing circular-symlink test identity shifting when a new test preceded it.
  New test now follows existing cases, preserving their identities; all those
  reports cleared. Remaining guard report: boundary-only-validation on the raw
  decode in session/tools.ts. R3 assigns this to util/code-input.ts rather than
  adding a rule exemption, cast or suppression.

Initial test fixture mistakenly consumed a title request and omitted
onRequestPrepared; these setup failures were corrected before the fixed-HEAD
red verification. A preload installed after normal test preloads did not
replace the already-loaded Processor; only the isolated runner described above
is counted as baseline evidence.

Before R3 file move: production five files / ~180 changed lines (including the
new observer); tests three files / 151 changed lines. Final budgets and checks
will be recorded before implementation audit. No complete partial script or
tool is executed by observation. Existing optional Snapshot failure policy and
live Cleanup/CLI Patch are unchanged primary-domain branches.

R3 migration was applied as approved. Required guard then identified the new
decoder-only 17-effective-line file as tiny-module. R4 moves the existing
complete host observer factory into that input adapter, eliminating the shallow
split instead of padding the file, adding consumers or exempting a rule.
The production file count remains six and the same raw-input algorithm is
retained. No implementation under the revised ownership occurs before approval.

### Final R4 Files and Budget

| Path | Added | Deleted | Total |
| --- | --- | --- | --- |
| packages/codemode/src/call-stream.ts | 43 | 0 | 43 |
| packages/codemode/src/codemode.ts | 1 | 0 | 1 |
| packages/opencode/src/session/processor.ts | 39 | 11 | 50 |
| packages/opencode/src/session/tools.ts | 19 | 11 | 30 |
| packages/opencode/src/snapshot/index.ts | 12 | 7 | 19 |
| packages/opencode/src/util/code-input.ts | 50 | 0 | 50 |
| **Production: 6 files** | **164** | **29** | **193 <= 320** |
| packages/codemode/test/codemode.test.ts | 43 | 0 | 43 |
| packages/opencode/test/session/snapshot-tool-race.test.ts | 150 | 2 | 152 |
| packages/opencode/test/snapshot/snapshot.test.ts | 21 | 0 | 21 |
| **Tests: 3 files** | **214** | **2** | **216 <= 420** |

New files were counted from actual full content, not omitted from numstat.
Plan is the tenth task path, excluded from code/test limits.

### Final R4 Verification

- `bun script/guard/check.ts . --files <all nine code/test paths>`: PASS,
  9 files, 0 errors, 0 notices, exit 0. No rule/baseline exemptions.
- opencode `bun test test/session/snapshot-tool-race.test.ts
  test/session/tools.test.ts --timeout 30000`: 6 PASS after complete adapter move.
- opencode `bun typecheck`: PASS after complete adapter move.
- codemode `bun test test/codemode.test.ts`: 128 PASS after observer rework; `bun typecheck`: PASS.
- Immutable Snapshot regression re-run after moving the new case to the end:
  1 PASS. Existing circular-symlink case was not edited or weakened.
- The unchanged Snapshot production implementation's full Git regression
  remains 60 PASS / 4 platform SKIP; execute/prompt regression remains
  248 PASS / 15 pre-existing SKIP. The adapter move retained the tested
  algorithm and final integration checks exercised its new import path.
- `git diff --check`: PASS. Fixed baseline/HEAD unchanged.

### Approved Route and Actual Paths

Stream declarations and observed static calls only start the cached scoped
capture. Actual updateToolCall(worktree) joins it and records leaf authority.
Existing Execute Probe/Permission preparation can complete while capture waits.
Scope close follows process tool settlement and cleanup; explicit Session cancel
interrupts speculative work. Normal finish calls patch(before, end); Cleanup
and Debug continue to call patch(before) for live worktree semantics.
The obsolete completed-step recapture is deleted. No new alternate execution,
authorization, retry, rescan, compatibility or configuration path exists.

The reusable CodeMode API is `observeCalls()` returning a cumulative-source
observer; the host adapter is `observeWorktree`. Snapshot's existing patch
method gains an optional end tree. Required Handle members, Tool.Def, provider
schemas, HTTP/SDK, stored Patch shape and plugin interfaces are unchanged.

### Remaining Unverified Items

No live provider/production daemon A/B or Linux runtime was executed.
The 19 existing platform/fixture skips remain unchanged. The small-fixture
timings are an experiment, not a production speedup claim. Dynamic calls are
resolved at real execution as before. No required check remains unrun.

## 24. Implementation Audit Record

| Round | Revision | Full scope | Findings | Verdict | Invocation |
| --- | --- | --- | --- | --- | --- |
| 1 | R4 | yes | B-02, B-03 | BLOCK | ses_d57977f33ffe5lPg3t4dQwwUNe |
| 2 | R4 | yes | No blocking findings | APPROVE | ses_d57977f33ffe5lPg3t4dQwwUNe |

Rework within the approved observer contract: accept Acorn keyword tokens in
IdentifierName member positions, and retain the predecessor token to distinguish
root `tools` from an object's `.tools` / `?.tools` suffix. Tests add keyword
fragmentation and include ordinary object calls in the existing prefix-observation
case. On the audited implementation these produced respectively zero paths and
an extra write path (two red failures); no new owner, API or fallback is added.
Rework verification: codemode full suite 128 pass and typecheck pass; opencode
snapshot-tool-race/tools 6 pass and typecheck pass; complete nine-path guard
0 errors / 0 notices; git diff --check pass. Production 189 and tests 160 changed
lines, same six/three files.

### Implementation Audit Round 1 Verbatim

## Blocking findings

### B-02 合法的关键字成员名无法触发提前捕获

- **Violated invariant:** INV-01；R4 §6、§10 接纳静态 `tools.namespace.method(` 调用，没有排除合法的 JavaScript 成员名。
- **Evidence class:** reachable。
- **Producer and execution path:** MCP 可以提供名为 `delete` 的工具；SessionTools 将它广告为 `tools.files.delete(...)`，并声明其工作树行为为 `ambient`。该调用经过流式源码解码后进入 observer。
- **Source evidence:**
  - `packages/core/src/mcp/catalog.ts:71-73`：名称规范化保留 `delete`、`default` 等名称。
  - `packages/opencode/src/session/tools.ts:555-560`、`:627-640`：MCP 工具获得 `ambient` 声明并映射到 namespace/local 路径。
  - `packages/codemode/src/tool-schema.ts:8-12`：这些名称属于支持点访问的路径片段。
  - `node_modules/acorn/dist/acorn.mjs:207`、`:236`、`:6160-6166`：tokenizer 将关键字标为对应关键字类型。
  - `packages/codemode/src/call-stream.ts:23-27`：成员位置仅接受 label 为 `name` 的 token。
- **Canonical-plan evidence:** R4 §6、§10 第 1–4 项、§16 第 4 个切片。
- **Responsibility owner:** CodeMode 的静态调用识别器。
- **Concrete behavioral consequence:** 对合法前缀 `await tools.files.delete(`，候选正则能够匹配，但 `delete` token 随后被过滤，observer 不报告该调用。Snapshot 仍等到真实 leaf adapter 才启动，提前捕获能力在这个受支持场景中失效。现有新测试只使用 `write/read/run` 等普通名称，覆盖不到该问题。
- **Pre-R1 baseline behavior on the same path:** 完整调用正常执行，并在真实 leaf 前同步捕获；本次要求新增的流式提前准备没有在该路径实现。
- **Minimal correction direction:** 在成员名位置识别实际支持的 IdentifierName，并补充关键字成员名的分片回归测试，继续沿用同一个 observer。

### B-03 将普通对象的 `.tools` 后缀误判为宿主工具调用

- **Violated invariant:** INV-04 的只读执行不捕获工作树要求，以及 §10 的静态工具路径识别合同。
- **Evidence class:** reachable。
- **Producer and execution path:** Execute 接受包含普通对象、箭头函数和成员调用的源码。例如：

  ```js
  const local = { tools: { $opencode: { write: () => 1 } } }
  return local.tools.$opencode.write()
  ```

  该程序只调用沙箱内的函数；流式 observer 却会报告宿主路径 `["$opencode", "write"]`。
- **Source evidence:**
  - `packages/codemode/src/interpreter/runtime.ts:1549-1559`、`:2963-3016`：普通对象和函数是支持的输入。
  - `packages/codemode/src/interpreter/runtime.ts:2033-2068`、`:3102-3138`：真实执行区分普通对象函数与 `ToolReference`。
  - `packages/codemode/src/call-stream.ts:20-28`：仅保留最后六个 token；到达 `(` 时，前面的 `local.` 已被丢弃，剩余后缀正好满足匹配条件。
  - `packages/opencode/src/util/code-input.ts:30-33`、`packages/opencode/src/session/processor.ts:292-303`：误报路径匹配真实 `write` 声明后会启动 Snapshot。
- **Canonical-plan evidence:** R4 §7 INV-04、§10 第 1–5 项、§13 的 authority／只读回归映射。
- **Responsibility owner:** CodeMode 的静态调用识别器。
- **Concrete behavioral consequence:** 在启用 Snapshot 的 Git 项目中，上述纯本地计算也会启动工作树捕获、扫描和索引操作。真实执行没有调用宿主工具，工作树权限也不会登记，但只读路径已经新增了本应避免的工作。
- **Pre-R1 baseline behavior on the same path:** Execute 本身不声明工作树副作用，程序也没有真实 effectful leaf，因此不调用 Snapshot。
- **Minimal correction direction:** 按完整成员链确认 `tools` 是根标识符，排除其他对象的 `.tools` 后缀，并补充纯本地调用不触发捕获的回归测试。

## Non-blocking findings

无新增项。此前 freeform options／输入块归一化问题已按 R4 的宿主输入适配器路径修复。

## Follow-up

无新增项。上述两个问题均发生在本次新增识别器及已批准输入域内，不属于动态调用预测或未来扩展。

## Rejected speculation

- 不要求解析动态别名、推断控制流或判断调用是否一定执行。
- 不要求增加工作树版本状态、安全分类器或失败后重扫。
- 未将缺少实际消费者的 Handle 重用、异常 hash 等假设升级为发现。

## Requirement and traceability coverage

已检查全部 6 个生产文件、3 个测试文件及规范计划，逐项核对实际 diff 与批准的 R4 路线。

| 范围 | 结论 |
|---|---|
| 流式解析、通用 observer | 接口及分层符合 R4；B-02、B-03 表明词法识别与支持的成员链仍有偏差。 |
| 共享异步 Snapshot、真实执行等待 | 提前启动与真实 adapter 共享同一 cached fiber；真实执行继续等待捕获。 |
| 权限准备、leaf authority | 权限准备仍可独立推进；推测观察没有写入工作树 authority。 |
| 重复 Patch 工作 | 正常完成已传入 captured end tree，删除重复捕获；实时 Cleanup Patch 保留。 |
| 生命周期和取消 | 捕获归属子 Scope，process 收尾关闭它；新取消测试检查中断信号。 |
| 测试敏感性 | 新测试能暴露基线缺失的提前捕获和树间比较能力，但没有覆盖上述两类成员链。 |
| 用户预算 | 已用 Git numstat 纳入两个新文件：生产 **6 文件／187 行**，测试 **3 文件／151 行**，均在上限内。 |

本轮 `git diff --check` 通过。独立 `bun -e` 探针尚待授权；历史测试输出目录的读取被外部目录权限拒绝。本轮结论采用直接读取的源码和只读 Git 证据，未将计划中的测试通过次数当作独立复跑结果。

## Primary-path and fallback verdict

主路线符合 R4：输入归一化、静态观察、共享捕获、真实 leaf 屏障及树间比较各有明确 owner。未发现新增失败后转成功的 fallback。

B-02、B-03 应在现有 observer 内修正，保持当前单一路径；无需增加第二个 parser 或新的执行门槛。

## Code quality verdict

职责迁移、窄接口和改动范围总体符合批准计划；没有发现本次新增的类型压制、依赖或规则豁免。

**当前实现未通过功能质量门槛**：静态识别器同时存在漏报与错误归因。现有测试对这两类输入不敏感，仍不足以支持实施放行。

## Release verdict

**BLOCK — R4 实施审计第 1 轮。**

审计基线：`4cec24cef019db7a7ae09fc0a4128e8c46b5654b`  
当前规范计划 Git blob：`a16d62ec945a6a6ac8bfeb52bd17e91bc148e832`

在 R4 已批准的路径内修复 B-02、B-03，补齐回归及所需验证后，再进行全范围实施复审。当前状态保持未 verified，提交步骤暂不进入。

### Implementation Audit Round 2 Verbatim

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增项。上一轮两项阻断均已解决：

- **B-02**：成员位置接受 Acorn 关键字 token，`tools.default.delete(` 的逐字符分片测试通过。见 `packages/codemode/src/call-stream.ts:28`。
- **B-03**：保留前置 token，排除普通对象的 `.tools`／`?.tools` 后缀；相应误报回归测试通过。见 `packages/codemode/src/call-stream.ts:30`。

## Follow-up

无新增项。动态别名、控制流预测和完整增量执行继续保持批准范围。

## Rejected speculation

- 不要求新增解析器、安全分类器、工作树版本状态或失败后重扫。
- 静态观察保持源码观察合同，真实执行和工作树归因继续由 leaf adapter 承担。
- 既有平台／夹具跳过项保持原样，本次没有新增跳过或弱化断言。

## Requirement and traceability coverage

本轮覆盖原始需求、批准的 R4、全部实际变更区域及直接影响路径，并独立执行了已授权验证。

| 要求／不变量 | 结论 |
|---|---|
| INV-01、03：流式解析与通用接口 | observer 保持宿主无关；关键字成员、根成员链、输入块、字面量和分片输入均有敏感测试。 |
| INV-02、07：共享捕获与准备并行 | 提前准备和真实执行共享捕获任务；执行等待捕获，权限准备可独立推进。 |
| INV-04：leaf authority | 推测观察不登记工作树权限；真实 leaf 继续拥有归因。 |
| INV-05：消除重复 Patch 工作 | 正常完成比较已捕获树；原始 Git probe 和完整 Snapshot 回归通过。 |
| INV-06：既有行为与取消 | 实时 Patch、路径／忽略规则、持久化形状和取消清理得到回归验证。 |
| INV-08：范围与预算 | 生产 **6 文件／189 行**，测试 **3 文件／160 行**，均符合上限。 |

### 独立执行的验证

以下命令均退出成功：

| 工作目录 | 命令 | 结果 |
|---|---|---|
| `packages/codemode` | `bun test test/codemode.test.ts` | **128 pass，0 fail** |
| `packages/codemode` | `bun typecheck` | 通过 |
| `packages/opencode` | `bun test test/session/snapshot-tool-race.test.ts test/session/tools.test.ts --timeout 30000` | **6 pass，0 fail** |
| `packages/opencode` | `bun typecheck` | 通过 |
| `packages/opencode` | `bun test D:/Temp/opencode/snapshot-preflight-probe.test.ts --timeout 30000` | **1 pass，0 fail** |
| `packages/opencode` | `bun test test/snapshot/snapshot.test.ts --timeout 30000` | **60 pass，4 skip，0 fail** |
| `packages/opencode` | `bun test test/session/execute.test.ts test/session/prompt.test.ts --timeout 30000` | **248 pass，15 skip，0 fail** |
| 仓库根目录 | `bun script/guard/check.ts . --files <本轮九个代码／测试路径>` | **9 文件，0 错误，0 提示** |
| 仓库根目录 | 任务路径的 `git diff --check` | 通过 |

Execute／Prompt 日志中的 503 由既有重试测试主动注入，已核对 `packages/opencode/test/session/prompt.test.ts:3385`，测试通过。

本次适用的必需检查已完成。Linux、真实 provider 和生产性能 A/B 未执行。

## Primary-path and fallback verdict

**通过。**

实现保持批准的单一路径：

原始输入解码与协议归一化 → 静态源码观察 → 工具声明映射 → 共享 Snapshot 准备 → 真实 leaf 执行屏障 → 已捕获树比较。

正常完成的重复捕获已删除；Cleanup 的实时 Patch 合同保留。未发现新增备用执行、失败后转成功、自动重扫或权限绕过路径。

## Code quality verdict

**通过。**

变更符合 R4 的模块职责和接口范围；本轮修复沿用既有 token 窗口，没有扩展生产概念或公共配置。新增测试能暴露上一轮漏报和误报，相关测试、类型检查及 guard 均通过。

验证前后，九个代码／测试文件及规范计划的内容哈希一致，Git index 内容及工作区状态一致。

## Release verdict

**APPROVE — R4，第 2 轮全范围 implementation 审计。**

批准仅适用于本次审计的实际 diff：

- 固定基线：`4cec24cef019db7a7ae09fc0a4128e8c46b5654b`
- 批准计划：`docs/plans/streaming-snapshot-preparation.md`，R4
- 当前规范计划 Git blob：`bba00ce8f07a416d8de2a85d262ae0bc0d847533`

主代理记录本轮原文结论及验证证据后，可将状态转为 `verified`，再按既有授权执行任务路径隔离提交。

## 25. Commit Attempt and Dependency Isolation

After the verified verdict, the orchestrator inspected status, task diff,
cached stat and the latest ten commits. Only the three new task paths were
added to index. Original five staged plans and unrelated changes remain intact.

The authorized `git commit --only` for exactly the ten task paths was attempted
with a Chinese conventional multiline message. It failed before commit:

```text
Dependency files have uncommitted changes. Stage them before commit; commit them before push.
husky - pre-commit script failed (code 1)
```

`.husky/pre-commit:27-32` checks the dependency worktree against the commit
index, including package.json, bun.lock, bunfig.toml, package manifests and
patches. The pre-existing unrelated changes in `bun.lock`,
`packages/opencode/package.json` and `packages/tui/package.json` trigger it.
Inspection confirmed the ACP SDK alias/lock additions and TUI export are not
part of this task. HEAD remains the fixed baseline: no commit was created.

No hook was disabled and no unrelated dependency change was committed.
The user subsequently authorized:

> 是这样的，你可以将相应的内容进行Stash，Stash之后再进行你的Commit操作。

The three dependency paths were parked with `git stash push --keep-index`
under `8ead585a8da78acb7439f54dc41f279ebd1cf40b`. Existing staged content and
unrelated worktree edits remained in place. Git's stash also records the index
snapshot, so restoration must select only the three dependency paths from this
stash, not replay the whole index snapshot over the task commit.

The dependency content hashes before parking were:

| File | Git content hash |
| --- | --- |
| bun.lock | e5939a1b892ea41165f3483eee9cb3f924409e64 |
| packages/opencode/package.json | 9f84450a7700f0684e001667af2d6afe8348c16e |
| packages/tui/package.json | 8d817f5ce8fbe07f0773c489241583411405b651 |

Code status is verified. Retry the same ten-path isolated commit through normal
hooks, restore exactly these dependencies, verify these hashes and original
unrelated staged entries, and remove only the task-created temporary stash.
Git history and the final report record the resulting commit and restoration.

The first isolated retry passed dependency installation, then commit-msg's
staged check rejected added-line-length in Snapshot arguments and the new
streaming integration case. Only line wrapping was adjusted: the Snapshot
argument list and Prettier's exact new-test range (offsets 4843-9995). Existing
test bodies outside that range and all behavior remain unchanged. This is a
non-material formatting correction; no implementation route, approval, test
assertion or scope changes. Final counts above include these extra lines.
