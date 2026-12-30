# Canonical Implementation Plan: Pending-Commit Integration

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: user messages msg_2c5c15710001K0HmbZHDkhX1p0,
> msg_2c5c669b4001opOMCurTKsLNwH, msg_2c5d4503f001S6LeQOf7Kwg7iT,
> msg_2c5fe83b7001Xs7wmXY5bqo8mS and subsequent continuations
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-31

This is the sole plan for repairing the integration failures before pushing
the pending commits. The completed Token task remains recorded in
`docs/plans/token-confirmed-replay.md`; its R6 approval does not authorize
the new integration repairs.

## 1. Verbatim Requirement

> 下面可以进行Push。

> 如果你引入的问题出现了问题，那你可以将其进行撤回到暂存区，然后修改调整之后再重新Commit，不要追加修复。

> 是这样的，你可以在本地提前编译好这个EXE，还有这个Linux的二进制，然后这样的话我们方便进行分发。版本号请使用当前的版本号。

> 要求修正，也就是你可以将相应的Commit精准撤回到暂存区，后面的东西你需要的话，你也可以将其Stash起来，可以保留顺序，也可以不按顺序。

> 继续

> 当前什么情况？什么叫跨提交复杂度？按照我的理解，我们没有对整体的规模做限制，我们只对部分的一些接线的，等等一些东西做了限制。同时要求整个Commit字包含。

The latest instruction constrains wiring and responsibility, with each
Commit self-contained. A cumulative number across independent commits is
not authority to refactor their business logic. The whole-range structural
growth assumption below has been disproved by the per-commit experiment;
all responsibility-refactoring candidates are withdrawn pending correction
of the check boundary.

R1 implementation baseline is fixed at
`8923aba7a3` (`fix(core): 缩短单次重试等待上限`).
The integration comparison base is
`bf2cd679d45c7cc050cf08942fb3ad119d3d23a9`.
Rewriting the unpushed stack must preserve the existing feature changes and
fold each approved repair into its owning original commit. No fixup commit
is the final deliverable.

## 2. Explicit Non-Goals

- No new Token estimator, fallback, model catalog, migration or feature flag.
- No changes to Guard thresholds, baseline allowances or failure handling.
- No forced push, skipped hook, separate implementation worktree or release upload.
- Preserve the independent Retry behavior and the existing Guard feature;
  fold only this approved boundary fix into the original Guard commit.
- No removal, staging or overwriting of unrelated worktree and untracked files.
- No production IPv4 workaround for the local WSL environment.

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| Root and package `AGENTS.md` | Preserve layer direction, package-local checks, existing conventions and unrelated work |
| `packages/opencode/test/AGENTS.md` | Real fixtures, scoped resources and published readiness signals |
| `CONTEXT.md` | Context Snapshot admission belongs to the Provider-turn boundary; completed compaction changes the Context Epoch |
| `docs/adr/README.md` and ADR inventory | No ADR changing these Session ownership contracts |
| `.opencode/policy/first-principles-engineering.md` | Repair the first divergence; one primary path; independently approved revision before implementation |
| `.opencode/templates/canonical-plan.md` | Full forward/reverse mapping, measured red/green evidence and fixed R1 baseline |
| `docs/plans/token-confirmed-replay.md` | Completed R6 behavior and original Token diff budget remain protected |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/opencode/src/cli/kettu/events.ts` | Session bindings, offline state, recovery snapshots and stale asynchronous reads | observed |
| `packages/opencode/test/cli/kettu.test.ts` | Recovery contracts and missing-model manual-compaction failure event | observed |
| `packages/opencode/src/session/compaction.ts` | Marker producer overrides manual input model with historical user model | observed |
| `git show e856c06acf -- packages/opencode/src/session/compaction.ts` | The earlier marker honored `input.model`; prefix commit introduced the unconditional override | observed |
| `packages/opencode/src/session/prompt.ts` | Background origin, request history boundary, Context Epoch pressure and admission | observed |
| `packages/opencode/src/session/context-epoch.ts` | Pressure marker updates, transaction merge and successful preflight commit | observed |
| `packages/opencode/src/session/processor.ts` | Hard-limit check precedes prepared-request admission | contracted |
| `packages/core/src/background-job.ts` | Execution and reply registration are different live ownership records | observed |
| `packages/opencode/src/cli/cmd/run.ts` | Delivered idle-message identity is consumed by the run-end path | observed |
| `test/server/httpapi-exercise/{index,runner,backend,routing}.ts` | Explicit summarize model and narrow HTTP reproduction | observed |
| `test/server/httpapi-session.test.ts` | Foreground Task owner and cancellation behavior | observed |
| `test/permission/reviewer-service.test.ts` | Reviewer must not load request accounting; full-run-only failure | observed |
| `test/session/revert-compact.test.ts` | Original intermittent CI failure; isolated and later CI runs pass | observed |
| `script/guard/{check.ts,analysis/graph.ts,rules/complexity.ts,core/compare.ts,core/policy.ts}` | Whole-range complexity and coordination-state results | observed |
| `script/guard/core/{snapshot,scope}.ts`, `gate.ts`, `README.md` and `.github/workflows/guard.yml` | Actual commit snapshots, trusted-before-candidate policy and real preflight base | observed |
| `script/guard/test/{structural,execution}.test.ts` | Existing CLI fixtures and trusted-policy regression seams | contracted |
| `packages/opencode/{package.json,script/build.ts,script/version-env.ts}`, `packages/script/src/index.ts` | Explicit release version, target selection and exact native probes | contracted |
| `D:/Temp/opencode/guard-commit-unit-research.ts --bundle` | Actual import bundle, unchanged rules, per-commit slices and exact Guard reorder model | observed |
| `script/guard/testing/leak-preload.ts` | Referenced timers and child processes after normal cleanup | contracted |
| `src/effect/{instance-state,run-service}.ts` and `test/lib/effect.ts` | Instance disposal, shared runtime ownership and fixture scopes | observed |
| `snapshot/index.ts`, `tool/truncate.ts` | Scoped recurring maintenance consumers | reachable |
| Effect internal sleep and Logger implementation | Temporary tracing identifies real residual timers without changing scheduling | observed |
| GitHub run `52700695372`, attempts and job logs | Whole pending-stack failure; generated, typecheck and performance success | observed |
| Temporary overlays under `D:/Temp/opencode/preflight-*` | Read-only red/green experiments; never a production alternate path | diagnostic |

## 5. Current Behavior

The pending stack contains Kettu recovery, background execution/replies,
Task/Bash/cancel routing, CLI settlement, stable-prefix compaction, Token R6,
Guard improvements and Retry changes, in that order. Current HEAD is nine
commits ahead of the integration base.

`Kettu compact selection -> HttpApi summarize -> createMarker -> marker.model
-> processCompaction -> Provider request` overwrites a manual model selection
with the historical model. A request deliberately selecting `missing-model`
instead calls the old valid model and hangs against the test fixture.

`Events.sessions/offline/joining -> join/recover/read -> stream replay`
maintains three maps indexed by the same tracked Session identity. Directory
replacement and detach already invalidate the Session binding.

`runLoop -> origin selection / pressure / prepared callback / confirmed-source
selection` adds exclusive helper complexity across several commits. Per-commit
checks pass while the complete pending range fails the owned-complexity rule.

The original CI package cleanup probe reports live Effect timers. The
foreground-Task diagnostic initially reproduced 1000 ms Logger and 60000 ms
Truncate timers, but that isolated result came from incorrect temporary
preload ordering. The official command passes on both Windows and WSL; the
project teardown closes their real AppRuntime owner before the official
assertion. No Task cleanup change is justified by that diagnostic.

A correct-order two-test reproduction now catches the original linked
failure: manual compaction times out, the subsequent strict reviewer test
observes request-accounting SQL, and the official leak assertion reports
eight timers. Applying only the one-line manual model correction makes both
tests and the unchanged official leak assertion pass. The complete Kettu
suite also passes under that correction, without any Binding refactoring.

## 6. Supported Input Domain and Reachability

| Condition | Producer and guarantees | Reachable path | Owner | Class |
| --- | --- | --- | --- | --- |
| Manual compaction selects a model different from old user history | Kettu passes an explicit validated model selection; lookup may fail normally | summarize and marker creation | Compaction | observed |
| Automatic compaction preserves prior Astra effort handoff | Existing automatic caller and stored user model | automatic compaction marker | Compaction | contracted |
| Recovery races a reattach or directory replacement | Existing track/attach/forget and asynchronous SDK reads | Kettu Events | Binding/recovery | observed |
| Several pending features feed one Provider-turn orchestrator | Nine-commit integration range | Guard whole-range comparison | Owning Session interfaces | observed |
| Task test ends after abort | Real HttpApi, TestLLMServer and runtime cleanup | normal fixture finalizers | Existing AppRuntime/test teardown | observed; official narrow command passes |
| WSL listens on IPv6 while the client uses IPv4 | Independent HTTP probe reproduces IPv4 refusal and IPv6 success | Local Linux test transport | Local environment | observed |

## 7. Required Invariants

| ID | Invariant | Evidence and existing checks |
| --- | --- | --- |
| INV-01 | Manual compaction uses the explicit requested model and surfaces its actual failure | Kettu missing-model event test; summarize exercise |
| INV-02 | Automatic compaction retains existing Astra model/effort handoff | Astra handoff, manual and 85-percent tests |
| INV-03 | Only the current Session binding may apply recovery after an await | Existing Kettu reattach/recovery tests and epoch/snapshot checks |
| INV-04 | Wiring rules apply to each self-contained Commit; independent commits do not share one growth budget | Nine actual per-commit structural comparisons pass; combined comparison alone reports 27 and 5 |
| INV-05 | Normal test cleanup leaves no owned referenced timers or children | Original linked compaction/reviewer/leak failure reproduces; one-line model fix passes all three checks; official Task also passes |
| INV-06 | Token R6 confirmation, encrypted estimate, limit and rollback behavior stays intact | Existing R6 test and audit record |
| INV-07 | Rewritten commits preserve independent changes and unknown worktree contents | Original-to-rewritten tree comparison, status and per-commit diffs |
| INV-08 | Final binaries use the current version and final source; push reaches the intended branch after preflight passes | Version probes, native smoke checks, checksums and remote SHA |

## 8. First Divergence and Root Cause

| Invariant | First divergence and origin | Owner | Proof |
| --- | --- | --- | --- |
| INV-01 | `createMarker` spreads `source.info.model` over explicit manual input | Compaction marker producer | Original missing-model test times out at 40 seconds; one conditional override passes |
| INV-03 | Binding and duplicate-index collapse has no demonstrated regression requiring repair | Kettu Events | The isolated simplification is not part of the repair scope |
| INV-04 | `check.ts` passes one base-to-HEAD pair to `compareStructural` rather than each self-contained Commit | Guard analyze/range snapshot owner | Actual import-bundle comparisons show all nine individual structural comparisons have zero findings; only the merged range reports 27 and 5 |
| INV-05 | Wrong manual model prevents test settlement and contaminates later SQL/resource assertions; separate Task-only diagnostic also used the wrong preload order | Manual compaction producer; diagnostic configuration | Correct-order baseline pair has three failures; one-line model correction yields two passing tests with no leaked timers |

Red commands already executed, with package working directory
`packages/opencode` unless noted:

- `bun test test/cli/kettu.test.ts --test-name-pattern "failure after daemon acceptance"` reproduces the 40-second failure.
- Narrow HTTP summarize exercise, fixed models fixture, returns 500 on the baseline and 200 under the conditional model overlay.
- The initial `preflight-detailed-leak.toml` ordered the leak assertion before
  project cleanup and gave an invalid leak result. Corrected ordering passes;
  the official command below is authoritative.
- Root Guard structural comparison using real `scanStructural/compareStructural` reproduces the complete-range excess and measures the two-map collapse.
- Correct-order baseline:
  `bun test --config=D:/Temp/opencode/preflight-reviewer-baseline.toml test/cli/kettu.test.ts test/permission/reviewer-service.test.ts --test-name-pattern 'failure after daemon acceptance|strict review selects its model' --timeout=45000`
  gives 0 pass / 3 fail in 42.59 seconds: compaction, strict review, and the
  official leak assertion. The trace confirms real request-accounting SQL,
  not stale mock calls.
- The same pair with the single model overlay and correct-order official
  probe gives 2 pass / 0 fail, 10 assertions, in 4.54 seconds.

## 9. Responsibility and Seam

| Concern | Owner and interface promise | Reason |
| --- | --- | --- |
| Manual versus automatic model source | Compaction marker creation | It combines explicit input with historical provenance before model resolution |
| Recovery lifetime | Existing Binding in Events | Track/forget already define the lifetime of all Session replay work |
| Prepared request admission | Existing Processor plus Context Epoch, unchanged | Preflight must pass before the frame is committed; concurrent stored updates must survive |
| Structural change unit | `check.ts` owns invocation, `snapshot.rangeDiff/withSnapshots` own Git history | Reuse original rule calculation on each actual Commit; final integration checks remain outside this change |
| Runtime cleanup | Existing AppRuntime scope and test teardown | Fix the preceding compaction non-settlement at its source; preserve cleanup and leak assertions |
| History rewriting | Current branch Git operations | Repair owning original commits, preserving later independent commits |

## 10. Primary-Path Design

The only business repair and the check-boundary repair are:

1. In `createMarker`, use historical model inheritance only when `input.auto`
   is true; otherwise preserve `input.model`. Keep historical goal-turn
   provenance and every downstream model lookup/error path unchanged.
   In the existing Astra compaction test, pass the actually selected `astra`
   model to the manual call rather than the unrelated `ref` test model.
   Preserve every assertion, including the expected Astra model and effort.
   This restores the pre-prefix explicit-input contract, also exercised by
   the existing Kettu missing-model and HTTP summarize tests. It does not
   authorize a new model-selection flag or fallback.
2. In `check.ts`, keep one local structural-inspection operation that uses
   the actual `moduleGraph.bundle -> scanStructural -> compareStructural`
   pipeline. For formal `--commit C --changed-since B`, except inventory,
   invoke it once for each real Commit in that range, comparing its first
   parent to itself through existing `withSnapshots` behavior. Each call
   selects that Commit's changed old/new paths, including intermediate paths
   absent from the final diff. Load those paths together with the complete
   original range's final selected paths into the before/after graph context.
   Bundle all runtime context paths plus removed paths, while `changed`
   remains only files that actually differ in that individual Commit.
   Thus a caller changed in an earlier Commit remains visible when a later
   Commit changes its callee; neither old helpers nor unrelated containers
   become new growth in the later Commit. Attach SHA and label to findings.
   Do not recursively rerun `analyze`, filter rule names, or adjust thresholds.
3. Reuse `rangeDiff` for traversal, adding one optional `merges = false`
   argument: structure requests merges, original size checking keeps its
   previous no-merge behavior. Yield `commit: c` after `readDiff` so the
   range item carries a guaranteed Commit identity without a cast/assertion.
   Each merge is structurally checked against its first parent as any other
   Commit. Staged, single-Commit, worktree and inventory retain their existing
   snapshot path. Final boundary, dependency-cycle, syntax, type, lint,
   workflow, generated, test and contract checks are unchanged.
4. Preserve all other business wiring and state, including Binding maps,
   Context Epoch callbacks, Token R6 and background execution ownership.

### Commit Ownership and Publication

Fold the check-boundary code, Guard tests, minimal README clarification and
this plan into the original Guard commit `5f6f5b413f`, moving that commit
before the eight other original commits. Fold the model and test-input repair
into the original prefix commit `e856c06acf`. Preserve the other original
patches and their relative order; retain their messages and explanations.

Before any history operation, inspect status, complete diff, cached diff and
recent commits; save the old HEAD on a local backup branch. Save unknown
`packages/opencode/script/kettu.ts` changes in a path-limited stash and
restore them exactly at the end. Do not stash/delete unrelated untracked
plans. Save this task's verified edits and plan in a separate path-limited
stash before rebuilding the stack on the current branch.

Use only reversible, explicit-path operations: withdraw the unpushed stack
with `git reset --soft` to the verified real remote base, then restore the
known stack paths to that base from Git after the backup and task stash
exist. Replay original commits with `git cherry-pick --no-commit`, restore
only the relevant verified task paths from the task stash at the two owning
commits, inspect their staged diffs and commit normally. No `reset --hard`,
interactive rebase, force push, amend or hook bypass. On a same-path unknown
conflict, retain the saved content and report it instead of overwriting it.

The first reconstructed Guard commit is self-contained: its four original
files have the same preimage at the old parent and real remote base. Its
existing `variant` report field already exists at that base. A blob-by-blob
model reorders the original patches successfully and reproduces the old HEAD
tree exactly before adding the two approved repairs.

Publish that Guard commit first using the normal hook and preflight. The
old trusted checker sees no runtime business growth in this Guard-only
commit and still checks its candidate policy normally. After it has actually
reached `origin/dev1-smark`, it becomes the natural real base for checking
the remaining eight self-contained commits. Never substitute a fictitious
base or bypass the old trusted failure. The normal CI workflow already uses
the requested real preflight base and actual push `before` as policy.

Validate and independently audit the complete implementation before the
first rewritten commit/publication. Then verify each rebuilt Commit and
compare the final tree to the saved old HEAD plus only the approved repairs.
Record publication IDs, final SHA, restored unknown content and preflight.

### Final Binary Build and Delivery

Use the final reconstructed source Commit, after the one-line prefix repair
and all retained patches. Read `packages/opencode/package.json` from that
Commit and bind the build version to its `version`, currently exactly
`1.19.19-smark`. Do not use the branch-derived default preview version.

Create an isolated source snapshot with existing
`exportCommit(repositoryRoot, finalSHA)`, retaining its returned path until
both builds finish. This is an archive, not a separate Git worktree. Before
creating files, verify `D:/Temp/opencode` and repository `dist/releases`
parents with `Test-Path`. Only the isolated snapshot's generated `dist`
directories may be replaced by the existing build script. Do not build over
the existing workspace distributions or include unknown working changes.

In the isolated snapshot root, install the locked target dependencies:

```powershell
bun install --frozen-lockfile --os="*" --cpu="x64" --libc="*"
```

Run these commands sequentially from its `packages/opencode` directory:

```powershell
bun run script/build.ts --version=1.19.19-smark --os=win32 --arch=x64 --skip-install
bun run script/build.ts --version=1.19.19-smark --os=linux --arch=x64 --skip-install
```

The literal version in these commands must equal the final package version;
if that package version has legitimately changed, substitute that exact
value in both commands and every delivery filename. Preserve the completed
Windows target before starting the Linux command because the existing
builder clears its own `dist`. Keep the embedded Web UI enabled.

Copy each completed target directory, including its `package.json` and
`opentui-build.json`, into a new final delivery directory:
`dist/releases/<version>-<finalSHA-first10>/`. Required delivered paths are:

- `opencode-windows-x64/bin/opencode.exe`
- `opencode-linux-x64/bin/opencode`
- `opencode-windows-x64-<version>.zip`
- `opencode-linux-x64-<version>.tar.gz`
- `README.txt` and `SHA256SUMS.txt`

Create the Windows archive with PowerShell `Compress-Archive` over that
completed target directory. Create the Linux archive with WSL GNU tar over
the completed Linux target, setting the archived executable mode to 0755
with tar's `--mode=0755`. This packaging affects only the new release
directory. Preserve the previous `1.19.19-smark-f062684419` release.

Run native equality probes against the delivered binaries, with `$release`
bound to the new absolute Windows release path and `$linuxBinary` to its
WSL `/mnt/f/.../opencode-linux-x64/bin/opencode` path:

```powershell
$version = '1.19.19-smark'
$output = & "$release/opencode-windows-x64/bin/opencode.exe" --version
if ($LASTEXITCODE -ne 0 -or $output.Trim() -cne $version) { throw 'Windows version mismatch' }
$output = wsl --distribution Ubuntu-22.04 --exec $linuxBinary --version
if ($LASTEXITCODE -ne 0 -or $output.Trim() -cne $version) { throw 'Linux version mismatch' }
$env:OPENCODE_PROCESS_ROLE = 'voice-smoke'
$output = & "$release/opencode-windows-x64/bin/opencode.exe"
Remove-Item Env:OPENCODE_PROCESS_ROLE
if ($LASTEXITCODE -ne 0 -or $output.Trim() -cne 'voice-worker-probe-ok') { throw 'Windows native smoke failed' }
$output = wsl --distribution Ubuntu-22.04 --exec env OPENCODE_PROCESS_ROLE=voice-smoke $linuxBinary
if ($LASTEXITCODE -ne 0 -or $output.Trim() -cne 'voice-worker-probe-ok') { throw 'Linux native smoke failed' }
```

The final value of `$version` again comes from the final Commit's package,
not an independently maintained constant. Retain the exit code immediately
after each probe if a subsequent shell cmdlet would replace it. Restore any
preexisting process-role environment value after the Windows probe.

Extract both archives into separate new temporary directories and repeat
the exact native version-equality probes there; check Linux archive mode
with `tar -tvf`. Check all four files with `Get-FileHash -Algorithm SHA256`
and record those exact hashes in `SHA256SUMS.txt`. README records the full
final source SHA, exact version, Bun version, native-probe results and Linux
glibc target. This is a local delivery; no GitHub release upload is planned.
Close the isolated snapshot only after both archives and their extracted
native probes pass. Report final delivery paths and remote SHA to the user.

## 11. Secondary and Replacement Paths

| Path | Classification | Success path? | Disposition |
| --- | --- | --- | --- |
| Manual/automatic marker model source | Existing supported contract branch | yes | Correct the owning producer |
| Binding recovery and stale-result checks | Existing primary contract | yes | Preserve unchanged |
| Model, SQL and timer overlays | Isolated diagnostics | no shipped path | Keep outside repository and delivery |
| Temporary IPv4 test preload | Local environment diagnostic | no shipped path | Exclude from production |
| Per-Commit structural scan | One primary check path with existing standalone modes | no product success path | Replace only formal range invocation unit |
| Guard-first normal publication | Existing trusted-policy deployment | no fallback | Publish real self-contained policy commit before dependent checks |
| Catch-and-success, forced timer cleanup, relaxed Guard limits | Forbidden fallback/containment | would hide failure | Reject |

No new production alternate success path is proposed.

## 12. Workaround Deletion

| Duplicate | Why it exists | Planned collapse |
| --- | --- | --- |
| None currently authorized | Separate maps and callbacks are not demonstrated regressions | Preserve existing business paths |

## 13. Forward Traceability

| Requirement/invariant | Production path | File/change | Behavioral verification |
| --- | --- | --- | --- |
| INV-01/02 | summarize -> marker -> model resolution | `session/compaction.ts`, conditional model source | Kettu failure event, HTTP summarize and Astra handoff |
| INV-03 | track -> join -> recover/read | Preserve `cli/kettu/events.ts` | Existing complete Kettu suite |
| INV-04 | Commit range -> real per-Commit snapshots -> unchanged rules | `check.ts`, `core/snapshot.ts`, README | CLI range tests, intermediate-revert/merge, real relay/cycle and trusted-policy execution |
| INV-05 | Manual compaction settlement -> later reviewer and cleanup | Same one-line `compaction.ts` fix; preserve existing cleanup | Original two-test red/green, complete Kettu, official leak preload |
| INV-06 | Existing Token R6 primary path | Preserve original changes | R6 targeted package regression |
| INV-07/08 | verify -> rewrite -> rebuild -> preflight -> push | Git/build operations | Tree/status comparisons, native probes, remote SHA |

## 14. Reverse Traceability

| Concept | Invariant | Evidence | Why reuse alone is insufficient |
| --- | --- | --- | --- |
| Explicit manual model source | INV-01 | User input is overwritten before lookup | Existing assignment chooses the wrong producer for manual requests |
| Per-Commit growth scope | INV-04 | User correction and nine passing per-commit structural comparisons | Current base-to-HEAD calculation merges independent feature changes |
| `rangeDiff` merge selection | INV-04 | A real merge may introduce wiring not present in its first parent | Existing size traversal deliberately excludes merges; structural traversal must inspect them |
| Commit-labelled findings | INV-04/07 | An intermediate violating file may be absent at HEAD | Existing finding identity lacks the historical Commit that must be repaired |
| Guard-first normal publication | INV-04/07/08 | Trusted checker runs before candidate; exact original Guard reorder model succeeds | Merely editing the checker at the old stack tail leaves the old trusted check rejecting the merged range |
| No cleanup concept | INV-05 | Fixing manual model selection removes the reproduced resource/SQL contamination | Existing scope teardown already handles normally settled requests |

## 15. File-Level Change Plan

| File | Operation | Responsibility | Estimated delta |
| --- | --- | --- | --- |
| `packages/opencode/src/session/compaction.ts` | modify | Preserve manual model selection | +1/-1 |
| `packages/opencode/test/session/prompt.test.ts` | modify | Existing Astra manual call supplies the selected Astra model; assertions unchanged | +1/-1 |
| `script/guard/check.ts` | modify | Invoke unchanged structural rules per real Commit with full range graph context and per-Commit changed scope | Approximately +30/-6 |
| `script/guard/core/snapshot.ts` | modify | Optional merge traversal and required range Commit identity | Approximately +9/-2 |
| `script/guard/test/structural.test.ts` | modify | Existing CLI fixture tests for independent Commit budgets, violation/revert, merge and real relay/cycle | Approximately 90-130 lines |
| `script/guard/test/execution.test.ts` | modify | Existing trusted/candidate fixture verifies Guard-only publication then runtime checks; original anti-bypass test preserved | Approximately 30-50 lines |
| `script/guard/README.md` | modify | Clarify structural change-unit versus final integration checks | Approximately 3-5 lines |
| Resource/reviewer owner files | preserve | Reproduced secondary failures disappear with the model source fix | No changes |
| This canonical plan | add | Full integration specification and evidence | Under 800 lines |

## 16. TDD Behavior Slices

| Order | Baseline red | Minimal green | Protected regression |
| --- | --- | --- | --- |
| 1 | Explicit missing-model manual compact hangs; summarize uses wrong model | Correct manual marker source | Existing automatic Astra handoff stays unchanged |
| 2 | Nine individually valid Commits are rejected as one growth increment | Correct Commit comparison boundary | Real within-Commit complexity and state violations remain blocked |
| 3 | A violating intermediate Commit followed by a revert is missed in final-only inspection | Inspect each Commit's own paths including merges and attach identity | A true relay or final dependency cycle stays rejected |
| 4 | Baseline compaction/reviewer pair has unexpected accounting SQL and eight residual timers | Repair preceding model-selection origin only | Official cleanup stays unchanged; injected real leaks remain detectable |

Guard tests use real temporary Git repositories through the existing fixtures
and the CLI exit/JSON seam. One fixture builds two individually valid changes
whose aggregate exceeds the growth budget, then an actually violating atomic
change and a revert. Assert the exact historical violation remains and can
be attributed to its SHA. Include a merge-produced structural violation and
a real cross-Commit relay/dependency cycle using existing rule assertions.
Keep the existing relay contract assertion in that same CLI slice: baseline
`a.entry -> b.send + 1`, first Commit makes `a.entry -> b.send`, second
Commit makes `b.send -> b.sink`. The later Commit must report the real full
chain and its SHA, even though only b changed in that Commit. This protects
the unchanged baseline relay contract while the main independent-budget
assertion remains red on the original pre-R1 checker.
The execution fixture retains the test that a candidate `process.exit(0)`
cannot hide runtime violations, and checks real Guard-only-first publication
ordering without contacting any remote or disabling the actual checks.

Use existing behavioral tests wherever possible. Do not add assertions that
only distinguish an abandoned intermediate implementation.

## 17. Comments

None for the confirmed model change. Any later comment must
explain a demonstrated ownership constraint, not repeat this task history.

## 18. Verification

| Command/check | Directory | Evidence |
| --- | --- | --- |
| Narrow Kettu manual-compaction failure test | `packages/opencode` | Real failure event after 202 acceptance |
| Summarize exercise with fixed test models | `packages/opencode` | Explicit model reaches the actual request path |
| Existing complete Kettu tests | `packages/opencode` | Recovery and reattachment contracts |
| Astra handoff/manual/85-percent tests | `packages/opencode` | Original automatic model/variant behavior |
| Foreground Task test with official leak preload | `packages/opencode` | Execution, abort, scope cleanup |
| Reviewer and revert/compaction regression | `packages/opencode` | Original reported CI failures |
| Existing Token R6 package checks | Respective package directories | Retained estimation and confirmation behavior |
| `bun typecheck` | Each affected package | Types without direct `tsc` |
| `bun test test/structural.test.ts test/execution.test.ts` | `script/guard` | Real CLI snapshots, historical findings and trusted-policy order |
| `bun test` and `bun typecheck` | `script/guard` | Entire Guard regression and type surface |
| `bun script/guard/check.ts . --commit HEAD --changed-since bf2cd679d45c7cc050cf08942fb3ad119d3d23a9` | repository root | Actual whole-stack rules after rewritten commits |
| Normal pre-push/preflight | repository root | Full Linux/macOS, generation, typecheck and benchmarks |
| Explicit `build.ts --version=<final package version> --os=win32/linux --arch=x64 --skip-install`, exact native commands in section 10 | Isolated final-Commit snapshot `packages/opencode`; new `dist/releases/<version>-<sha10>` | Both targets include the exact current version and final source |
| Native version equality and voice probes, archive extraction repeat, `tar -tvf`, `Get-FileHash -Algorithm SHA256` | New release and isolated extraction directories | Delivered binaries, executable archive mode, current version and checksums |
| `git ls-remote origin refs/heads/dev1-smark` | repository root | Intended remote branch equals final HEAD |

Experiments so far:

- Model overlay: missing-model failure event passes; summarize returns 200;
  deleting inheritance unconditionally failed two Astra handoff tests and
  was rejected. The conditional candidate preserves automatic inheritance.
  An additional five-case regression exposed one incompatible test input:
  the Astra test passed an unrelated `ref` manual model while asserting
  Astra. This expectation relied on the same unconditional override added
  in the prefix commit, contrary to the earlier explicit-input contract.
  Correcting only that existing input to `astra`, with all assertions
  unchanged, yields 5 pass / 0 fail and 30 assertions.
- Binding overlay: 59 Kettu tests pass; the one model-override timeout is
  separately reproduced and repaired by the model overlay.
- Reviewer/revert isolated Linux and Windows regressions pass; repeated
  independent revert runs pass. Later CI also passes the original revert case.
- WSL Task fails to connect to IPv4 on an IPv6-only local listener; a
  standalone server reproduces it. The unchanged Task test passes with only
  a temporary explicit IPv4 listener. CI attribution remains open.
- A diagnostic Linux full-package replay ran with original assertions,
  conditional model overlay, local transport correction and SQL-origin logging.
- That already-started diagnostic used the old preload order: its business/SQL
  evidence remains usable, but its final leak assertion cannot prove a
  production leak. The temporary configurations have been corrected for reruns.
- Independent review identified one AppRuntime constructed during `afterEach`
  instance disposal. The normal project preload closes it; its Logger and
  Truncate fibers belong to that scope. Extra runtime factory counts were zero.
- Primary-agent verification of
  `bun test --preload ../../script/guard/testing/leak-preload.ts test/server/httpapi-session.test.ts --test-name-pattern 'keeps foreground Task'`
  passes on Windows (1 pass, 6 assertions) and WSL (same, with only temporary
  IPv4 transport adaptation). No repository source was changed.
- Original linked compaction/reviewer/resource failure: 0 pass / 3 fail;
  candidate using only the model source correction: 2 pass / 0 fail.
- Complete Kettu suite under the one-line model overlay and correct official
  leak ordering: 60 pass / 0 fail, 317 assertions, 26.21 seconds. There is no
  Binding, reviewer, Task or cleanup source overlay in that check.
- Complete `httpapi-session.test.ts`, `kettu.test.ts`, and
  `reviewer-service.test.ts` together with the one-line model overlay and
  correct official leak ordering: 130 pass / 0 fail, 700 assertions,
  124.03 seconds. This includes the actual Task, reviewer, and cleanup seams.
- Retained Token regression: Core `test/util-token.test.ts` passes 12 tests
  and 168 assertions; OpenCode `test/token/estimate.test.ts` passes 6 tests
  and 27 assertions.
- Complete Prompt regression under the one-line model repair and one-line
  existing Astra test-input correction: 174 pass / 15 skip / 0 fail,
  923 assertions, 322.82 seconds. Original assertions and skips are retained.
- Complete compaction and revert/compaction regression under the model
  overlay: 106 pass / 1 skip / 0 fail, 532 assertions, 140.98 seconds.
- The earlier three-file run passed all 130 business tests but used the
  incorrect temporary ordering and failed its final cleanup probe. It is
  superseded by the correctly ordered complete run above.
- The diagnostic WSL full-package run was cancelled. It used the incorrect
  temporary cleanup ordering and shared Windows-installed dependencies;
  numerous failures beyond the original CI failure set were observed. It
  is not a full-package pass or valid production-leak proof. Final native
  Linux/macOS package validation remains the normal preflight requirement.
- `bun D:/Temp/opencode/guard-commit-unit-research.ts --bundle` executed the
  actual import-bundle structural pipeline: all nine separate comparisons
  pass; aggregate remains 5/27; atomic heavy wiring fails; later revert keeps
  that failure; a real second-Commit relay and final dependency cycle fail.
  Candidate source parses and added-line averages meet the current limits.
  This is plan-stage isolation, not a substitute for the implemented CLI loop.
- The same isolation checks every blob preimage when moving original Guard
  first and applying all other original patches in order: all match and the
  final original tree equals HEAD. No real refs/index/worktree were changed.
- `bun D:/Temp/opencode/guard-unit-cli-probe.ts` additionally runs the real
  Guard CLI against a temporary Git repository with two individually valid
  commits: current CLI exits 1 with `owned-cc-excess` 16; isolated candidate
  CLI exits 0 with no violations. This probe changes only the temporary
  repository, not this worktree or its Git state.
- Before source changes, Guard `test/structural.test.ts` plus
  `test/execution.test.ts` pass all 35 tests and 178 assertions in 132.73
  seconds. This is the pre-implementation baseline for the new CLI slices.
- The extended real CLI probe also inserts a violating Commit, reverts it,
  and creates a real merge that introduces excessive wiring. The candidate
  rejects both historical violation identities and attributes the merge's
  violation to its own SHA. The original two valid Commits still pass.

## 19. Diff Budget

| Metric | Current estimate | Constraint |
| --- | --- | --- |
| Business production | One file, +1/-1 | Fix first divergence only |
| Guard implementation | Two files, approximately +38/-8 | Existing rule calculations and thresholds unchanged |
| Test files/lines | One business input +1/-1; two existing Guard files approximately 120-180 lines | No relaxed assertions; original Token budget preserved |
| Documentation | README clarification plus this plan | Explicit check boundary and audit evidence |
| Generated files | None currently needed | Generate only if the approved public contract changes |
| New documentation | One canonical plan | No parallel implementation plan |

Original Token R6 is six production files, +90/-30 = 120 changed lines;
this integration work must not silently replace that approved repair with a
new estimator or widen its feature scope.

## 20. Real Risks and Open Decisions

The formal CLI candidate, native Linux/macOS package run, final reconstructed
Commit hooks and final-source binary rebuild remain implementation-stage
verification. Plan-stage proofs establish the primary route and exact owners.

### Open Decisions Requiring the User

None. The user authorized repairs, original-commit folding, builds and push.

### Follow-up

| Concern | Evidence | Baseline behavior | Round |
| --- | --- | --- | --- |
| WSL dual-stack default | Independent local HTTP probe | Environment-specific local transport failure | Pre-audit |
| Original one-off revert assertion | First CI failure; later CI and independent reruns pass | Preserve assertion; full regression still required | Pre-audit |
| Binding-map collapse and prepared-frame refactoring | Isolated research only | Per-Commit checks pass without either change; withdrawn from repair scope | Pre-audit |
| Task-only timer diagnosis | Wrong temporary preload order; corrected official Windows and WSL commands pass | No production regression demonstrated by this diagnostic | Pre-audit |

### Rejected Speculation

- Changing PDF, Token defaults or encrypted fitting again has no connection
  to the demonstrated manual-model failure.
- Arbitrary waits, clearing tracked timers or relaxing resource checks would
  hide the unresolved cleanup origin.
- Adding callers or mechanically moving helper bodies would hide the
  exclusive-orchestration complexity rather than repair it.

## 21. Audit Contract

The auditor must reconstruct the complete R1-to-target repair from repository
evidence, including the original pending-commit owners and all final diff
hunks. Preserve existing requirements, review both under-design and added
complexity, and require public behavior plus original feedback-loop evidence.
The full task includes the two owning-Commit repairs, self-contained history
reconstruction, normal trusted-policy-first publication and final artifacts.

## 22. Revision Delta and Plan Audit Record

| Round | Revision | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R1 | yes | BLOCK; B-01 | `ses_d38939c00ffeoQaf0eyoPo4CFo` |
| 2 | R2 | yes | APPROVE; No blocking findings | `ses_d38939c00ffeoQaf0eyoPo4CFo` |
| 3 | R3 | yes | APPROVE; No blocking findings | `ses_d38939c00ffeoQaf0eyoPo4CFo` |

| Revision | Changed sections | Finding and resolution | Concepts/files |
| --- | --- | --- | --- |
| R2 | 4, 10, 18, 22 | B-01: add executable final-source dual-platform build, explicit current version, artifact paths, exact native equality/smoke/archive/hash checks | No source repair changes or new production mechanism |
| R3 | 10, 15, 16, 22-24 | B-02: retain whole-range caller/callee context in each per-Commit structural graph; growth/findings still use the actual Commit change set | One context local and selected-path union in existing checker; same test file and rules |

Verbatim independent R1 verdict:

> B-01 当前版本的双平台交付缺少可执行构建与验收步骤
>
> **Violated invariant:** 原始需求要求提前编译 Windows EXE、Linux 二进制，并使用当前版本号；对应 INV-08。
>
> **Evidence class:** contracted
>
> **Responsibility owner:** 本计划中的构建与交付操作流程。
>
> **Concrete behavioral consequence:** 目前无法按计划执行出确定的、当前版本的双平台交付；直接复用默认构建及现有冒烟检查，会得到能够通过冒烟检查的预览版本，违反用户明确要求。
>
> **Minimal correction direction:** 在规范计划中补齐复用现有构建入口的双平台命令、当前版本的显式传入、产物保存位置，以及两端原生冒烟和版本等值验收命令，无须修改构建器或新增交付机制。
>
> **BLOCK — `docs/plans/preflight-integration.md` R1。**
>
> B-01 解决并递增计划 revision 后，需要重新进行完整范围计划审计。此次受检文件的 Git blob 标识为 `67b1201acd8a74a7539cea7bf4db280bb13a8753`。
>
> 无新增非阻断发现。
>
> 保留计划已列出的 WSL 本地传输差异和偶发 revert 用例复查；它们不构成扩大本轮生产修复的依据。

Verbatim independent R2 verdict:

> No blocking findings.
>
> 无新增非阻断发现。R1 的 **B-01 已解决**。
>
> 继续保留 WSL 本地传输差异、偶发 revert 用例复查；按计划在最终原生平台验证中确认，不扩展本轮生产修复。
>
> **APPROVE — `docs/plans/preflight-integration.md` R2 完整范围计划审计通过。**
>
> 批准仅适用于本次受检内容，Git blob 标识为：
>
> `4d43910daf558685ecdf14a2d6b0131a0dcebafc`
>
> 可记录此 verdict 后进入 R2 实施。最终测试、双平台构建、历史重建和推送仍须按计划验收，并完成独立实现审计。本轮完成只读审查，未执行构建或发布。

## 23. Implementation Evidence

### Actual Files and Diff

From fixed pre-R1 `8923aba7a3`, the source implementation is:

| File | Actual change |
| --- | --- |
| `packages/opencode/src/session/compaction.ts` | +1/-1; automatic-only historical model inheritance |
| `packages/opencode/test/session/prompt.test.ts` | +1/-1; correct existing manual Astra input, assertions retained |
| `script/guard/check.ts` | +30/-6; original structural pipeline with range context and per-Commit changed scope |
| `script/guard/core/snapshot.ts` | +9/-2; structural merge traversal and exact Commit identity |
| `script/guard/test/structural.test.ts` | +66; one real CLI/Git slice for valid independent commits, atomic violation/revert, real merge and preserved cross-file relay contract |
| `script/guard/test/execution.test.ts` | +36; one existing-fixture slice for trusted/candidate Guard-first order, independent additions and real violation rejection |
| `script/guard/README.md` | +2; comparison-unit clarification |
| This plan | Added, R2 approvals and complete evidence |

Unrelated `packages/opencode/script/kettu.ts` remains untouched. No history
operation or Push has occurred in this repair phase. No Binding, Token,
processor, reviewer, Task or resource-cleanup implementation was changed.

### Red-Green Evidence

- New structural CLI test, before implementation:
  `bun test test/structural.test.ts --test-name-pattern '结构增量按自包含提交' --timeout=120000`
  failed at the independent-Commit acceptance assertion (expected 0,
  received 1). Same test after the approved change: 1 pass, 5 assertions.
- Original linked model/SQL/resource baseline: 0 pass / 3 fail. Actual
  corrected source with official preload and original assertions: 2 pass,
  10 assertions, 6.59 seconds.
- The new trusted-policy fixture initially placed its marker after the CLI's
  `process.exit`, so its marker assertion failed despite correct rule
  rejection. Moving only that test marker to startup fixed the fixture;
  the complete Guard run below includes it and the original anti-bypass test.

### Verification Commands and Results

- `bun test ./test --timeout=120000`, cwd `script/guard`: 195 pass, 0 fail,
  914 assertions, 819.41 seconds. Expected inner-fixture failure logs are
  part of the passing detection tests.
- `bun typecheck`, cwd `script/guard`: passed.
- Actual eight-file rules command from section 18: 0 errors, 0 warnings.
- Actual source, official leak preload, Kettu + reviewer + HTTP Session:
  130 pass, 0 fail, 700 assertions, 257.43 seconds.
- Actual source, official leak preload, complete Prompt with Git Bash PATH:
  174 pass, 15 retained skips, 0 fail, 923 assertions, 491.22 seconds.
- Actual source, official leak preload, compaction + revert/compaction +
  Token estimate: 112 pass, 1 retained skip, 0 fail, 559 assertions,
  191.27 seconds.
- Core Token tests remained 12 pass, 168 assertions.
- `bun typecheck --incremental false`, cwd `packages/opencode`: passed.
  Default incremental-cache runs intermittently reported the previously
  observed recursive `ToolResultValue` diagnostics. A fresh cache and
  disabled-incremental compilation pass; no unrelated schema edit was made.
- `bun run script/httpapi-exercise.ts --mode effect --include session.summarize --trace`
  with the existing fixed models fixture: actual HTTP 200, 1 pass, 0 fail.
- `git diff --check`: passed.

### Original Feedback Loop

The actual formal range command first reached the 600-second shell limit
without a final result. A diagnostic-only loader adding phase timestamps
then ran the same actual checker and unchanged comparisons with a 900-second
allowance:

`bun --preload D:/Temp/opencode/guard-range-timing.ts script/guard/check.ts . --commit HEAD --changed-since bf2cd679d45c7cc050cf08942fb3ad119d3d23a9`

It completed in 715.76 seconds, 53 files, 0 errors and 0 warnings. Timestamps
showed roughly 220 seconds in the original base/current inspections, then
the eight runtime Commit comparisons and ordinary final work. The loader
only logs phase times and changes no check or result. Final rebuilt Commit
hooks and remote preflight still run the normal entry without this loader.

An initial combined eight-file business run reached its 900-second process
limit. A subsequent Prompt-only run omitted the required GNU Bash PATH,
failed the direct-shell fidelity test, then timed out. Both failures remain
recorded; the properly configured separate complete groups above passed.

### Actual Secondary Paths

No new fallback, threshold, baseline allowance or cleanup path. Formal range
checks use the original structural rule operation per Commit. Existing
standalone modes and all final integration checks remain. Temporary model,
SQL, transport and timing probes are outside delivered source.

### Remaining Operational Verification

The R3 source is ready for full-scope implementation re-audit. Still required after
that approval: backup and path-limited preservation, reconstruction of the
two owning commits and all other original patches, normal commit hooks,
Guard-first real preflight/publication, remaining Commit preflight/Push,
final-source dual-platform rebuild/archive/native equality/checksum checks,
remote SHA equality and exact restoration of unrelated content. Existing
released local artifacts remain available at the previously reported path.

## 24. Implementation Audit Record

| Round | Plan | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 1 | R2 | yes | BLOCK; B-02 | `ses_d38939c00ffeoQaf0eyoPo4CFo` |

Verbatim independent R2 implementation verdict:

> B-02 逐提交选区会漏掉跨文件形成的纯转发链
>
> **Violated invariant:** 保留现有 Guard 接线约束；独立提交分别计算增长预算，同时仍能拒绝跨提交形成的真实转发链。
>
> **Evidence class:** reachable
>
> **Responsibility owner:** Guard 结构检查编排与输入上下文选择，即 `script/guard/check.ts`。
>
> **Concrete behavioral consequence:** 原有正式范围检查能够发现的接线违规，现在可以通过拆成两个文件、两个提交漏过。规则实现和阈值虽然保留，实际检查能力已减弱。
>
> **Minimal correction direction:** 在 Guard 的结构输入选区中保留受影响调用方的真实上下文，并补齐跨文件、分提交的 CLI 回归，同时保持逐提交增长预算。
>
> 无新增非阻断发现。
>
> **BLOCK — R2 当前实现差异不能放行。**
>
> 修正 B-02 后，需要完整范围实现复审；若修正涉及已批准设计的实质调整，应先更新规范计划并重新获得批准。当前结论适用于基线 `8923aba7a3` 到本轮读取的实际差异。

R3 plan-stage experiment, `bun D:/Temp/opencode/guard-unit-cli-probe.ts`:
the R2 isolated actual CLI returns exit 0 for the two-file relay described
above. The isolated context-union candidate returns exit 1 and
`no-relay-chain`, attributed to the second Commit SHA and `a.ts` chain
`entry->send->sink`. No real repository source was changed by this experiment.

Verbatim independent R3 plan verdict:

> No blocking findings.
>
> 无新增非阻断发现。**B-02 在 R3 方案层面已解决**；相应源码修正仍须完成实现验收。
>
> **APPROVE — `docs/plans/preflight-integration.md` R3 完整范围计划审计通过。**
>
> 批准仅适用于本次受检计划，Git blob 标识为：
>
> `f2349fc71ecee1daf6746bea0493db7ddb941270`
>
> 记录此 verdict 后可实施 R3 修正，再提交完整范围实现复审。当前保留的 R2 实现尚未获得放行；历史重建、发布和最终产物仍按计划后续验收。本轮完成只读核对，未重新执行测试或构建。

R3 implementation evidence:

- The preserved cross-file CLI assertion failed on R2 (expected rejection,
  received exit 0). After the approved context union, the complete two-file
  Guard regression passes 37 tests and 195 assertions in 109.81 seconds.
- `bun typecheck`, cwd `script/guard`: passed.
- Actual changed-file rules: 0 errors and 0 warnings.
- Normal uninstrumented formal feedback loop,
  `bun script/guard/check.ts . --commit HEAD --changed-since bf2cd679d45c7cc050cf08942fb3ad119d3d23a9`,
  completes in 443.49 seconds: all nine original commits, 53 selected files,
  0 errors and 0 warnings. No timing preload or rule override was used.
- The actual business source and its complete package groups remain unchanged
  from the passing 130 / 174 / 112-test runs above. No additional business
  repair, rule threshold, baseline, API, dependency or fallback was introduced.

| Round | Plan | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 2 | R3 | yes | BLOCK; B-03; B-02 solved | `ses_d38939c00ffeoQaf0eyoPo4CFo` |

Verbatim second implementation verdict:

> B-03 当前 R3 缺少正常入口的完整 Guard 验证
>
> **Evidence class:** contracted
>
> **Minimal correction direction:** 在当前 R3 源码上执行 `script/guard` 的正常完整测试入口并提供可核对结果，或授权本审计执行；此项无需修改生产代码。
>
> **B-02 已解决。** 当前实现合并范围上下文，同时仍以单个 Commit 的实际变化文件计算增长；新增 CLI 断言覆盖此前遗漏的跨文件转发链和第二个 Commit 的 SHA。
>
> 未发现新的源码级阻断缺陷。
>
> **BLOCK — 仅剩当前 R3 的完整正常 Guard 验证门。**
>
> 本结论不要求新增源码设计。补齐验证结果后，对同一 R3 完整范围复核即可；若没有实质代码或设计变化，无需为补录验证证据递增计划版本。

B-03 verification on unchanged R3 source: cwd `script/guard`, GNU Bash PATH,
`bun run test` invokes exactly `bun test --timeout 30000 ./test`. Result:
195 pass, 0 fail, 916 assertions across all nine Guard test files, 416.61
seconds. No source change, timeout adjustment, test skip or assertion change
was needed. Existing inner negative-fixture failures are expected by their
passing detection tests.

Verbatim final independent implementation verdict:

> No blocking findings.
>
> **B-03 已关闭，B-02 保持关闭。**
>
> 当前 R3 源码已通过独立执行的正常完整 Guard 测试，未调整源码、测试、规则、超时或断言。
>
> **APPROVE — R3 当前实现差异的完整范围审计通过。**
>
> 批准适用于基线 `8923aba7a3` 到本轮受检的七个实现／测试／README 文件差异，以及规范计划 R3 对应的实现。
>
> 可记录此 verdict，随后按计划完成原提交重建、正常 hooks/preflight、Guard-first 发布、当前版本双平台产物及远端 SHA 验收；这些后续交付步骤仍须完成并留证。

Independent command: cwd `script/guard`, GNU Bash PATH, `bun run test`.
Actual original entry `bun test --timeout 30000 ./test`: 195 pass, 0 fail,
916 assertions, 413.63 seconds; shell `reason=completed`, elapsed 414214 ms.
Auditor reference: `ses_d38939c00ffeoQaf0eyoPo4CFo`, bash description
`以原定三十秒时限独立运行 R3 全套 Guard 自测`.
`implementationDiffUnchanged=true`; checker content
`d09ce9156bc04c8cfaa38ff471e346fad4c1c758`.

| Round | Plan | Full scope | Result | Invocation |
| --- | --- | --- | --- | --- |
| 3 | R3 | yes | APPROVE; No blocking findings; B-02/B-03 closed | `ses_d38939c00ffeoQaf0eyoPo4CFo` |
