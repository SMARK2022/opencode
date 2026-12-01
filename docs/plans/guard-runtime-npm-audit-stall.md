# Canonical Implementation Plan: Guard Runtime Npm Audit Stall

> Status: research-complete
>
> Revision: R4
>
> Approved revision: none
>
> Audit mode: full-scope
>
> Requirement source: current user conversation, quoted below
>
> Implementation allowed: direct implementation authorized by the user; formal plan-approval workflow waived
>
> Last updated: 2026-12-01

## 1. Verbatim Requirement

> Inspect only，do not edit。
>
> 什么原因导致的？为什么会导致超时？之前都不会超时的，什么时候引入的逻辑问题吗？还是说怎么回事呢？同时我也看到，除了性能测试，还有一个preflight中间的测试也有问题啊，就是那个test还是说什么？就是GUARD里面的preflight， 就preflight分支里面的GUARD呀，或者说什么什么呀，有问题。注意我指的不是说test那个CI，是GUARD或者说GUARD nestly那个。
>
> 要求找到问题，并给出修改方案，使得解决对应问题。
>
> 要不然我现在一直卡着，我也上传不了。
>
> 自己准确给出相应的调研结论
>
> 当前已经卡了很多的commit了，我需要通过这个东西。不要告诉我什么绕过什么什么什么东西，我要解决问题，怎么解决？给出可执行的代码，比如我应该修改哪一行代码，就能够让这个东西去处理优秀好。
>
> 按理来讲，你这个东西可以直接进行相应的调整以及修改，不需要去完全进行这个plan啊等等一些东西。当然的话，我觉得你如果想去测试一下也没有问题，就是你可以构建一个临时诊断脚本，没有问题。我授权你进行这种写入等等一些编辑操作，你可以先去验证一下
>
> 您去验证一下，同时也适当参考一下这个审计员的一个意见，看一看审计员的意见，审计的是否合适。
>
> 授权提交并跑 Preflight
>
> 那是这样的，你应该做的一点呢，是说把你的commit先把你的commit提交上去，不应该把剩下两个commit提交上去，因为你提交剩下两个commit本身相当于叠加了一些其他修改的一些风险内容。

The current deliverable includes the investigated direct repair and verification. The user explicitly waived the formal plan-approval workflow after the first audit. Fixed pre-R1 baseline: `93249e59c0715175317c1b841b9750d65363e987`. Concurrent worktree changes are excluded. HEAD later moved to `9d9fb9d0d9`; the installer and workflow paths remained unchanged before this repair.

The published candidate is isolated on the latest remote `d906df6dd191baf681611e38ed0dc96038d17106`. It contains only the Npm audit repair, its two workflow settings, tests, and this record. Commits `93249e59c0` and `9d9fb9d0d9`, including the ACP expectation adjustment that requires the latter, are excluded. Earlier mixed-branch measurements below remain diagnosis evidence, not candidate ancestry.

## 2. Explicit Non-Goals

- Commit the scoped repair and push only a temporary preflight branch as authorized. No timeout increase, test skip, or relaxed benchmark verdict.
- Do not change dependency resolution, registry selection, lock ownership, installation scripts policy, or plugin SDK versions.
- Do not change nightly coverage-map failure policy as part of the CPU-stall repair.
- Do not claim every historical test failure has the same cause. Full remote acceptance remains required after implementation.

## 3. Repository Context

| Source | Constraint |
| --- | --- |
| `AGENTS.md` | Minimal changes; preserve shared worktree; package-local verification. |
| `packages/opencode/AGENTS.md`, `test/AGENTS.md`, `test/server/AGENTS.md` | Existing Effect services and real behavior tests. |
| `CONTEXT.md` | Runtime and instance lifetimes; installation remains Npm-owned. |
| `docs/adr/README.md` | No relevant additional ADR. |
| `.opencode/policy/first-principles-engineering.md` | Repair measured origin; do not turn failures into success. |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/core/src/npm.ts:90-127` | Both Arborist constructor and reify consume shared npmOptions; the pre-change baseline lacked an audit override. | observed |
| `packages/core/src/npm-config.ts:60-86` | Loads npm defaults, user configuration, and environment, including audit. | observed |
| `packages/opencode/src/config/config.ts:539-551,712-715` | Dependency install forks in process; some consumers join it later. | observed |
| `packages/opencode/src/config/plugin.ts:19-25` | Config dependency producer requests plugin SDK. | observed |
| `node_modules/@npmcli/arborist/lib/arborist/reify.js:1029-1057` | Starts AuditReport unless audit is false and later awaits report. | observed |
| `node_modules/@npmcli/metavuln-calculator/lib/advisory.js:210-305` | Synchronous recursive dependency vulnerability / semver work. | observed |
| `script/guard/bench/opencode.ts:243-249,371-430` | 60-second request deadline; base creates all seed data before A/B. | observed |
| `.github/workflows/guard.yml`, `guard-nightly.yml` | CI environment inherited by benchmark and spawned historical base. | observed |
| `script/guard/gate.ts:260-289`, `select-tests.ts:12-65` | Guard test processes and nightly per-file coverage processes inherit environment. | observed |
| `packages/opencode/test/lib/effect.ts:37,89-100` | 30-second outer test deadline. | observed |
| `packages/core/test/npm.test.ts`, `packages/opencode/test/config/config.test.ts:2422-2472` | Real install seams, local registry precedent, existing audit-disabled fixture. | observed |
| `cold-v3.test.ts`, `cold.test.ts`, `messages-pagination.test.ts`, `httpapi-instance-context.test.ts`, `httpapi-listen.test.ts` | Observed timeout cases and related regression runs. | observed |
| GitHub runs 46620439657, 46623263663, 46629549103 attempts 1/2; 46457290690, 46468768107, 46607865892 | Failure and successful comparison evidence. | observed |

## 5. Current Behavior

```text
config initialization -> detached Npm.install in same process
 -> npmOptions inherits audit=true -> Arborist.reify -> AuditReport
 -> metavuln historical-version scans / semver matching on JS thread
 -> request/worker callbacks cannot run -> outer HTTP/test deadline expires
```

The benchmark starts the historical base to create 2,000 sessions and 400 model turns. Fixing only the candidate's npm.ts leaves that historical base running its original installer. A CI-level installation setting is therefore required for the existing A/B comparison.

The successful and failing CI runs inspected share Bun `1.4.4+38afee6c8`, Node `24.22.3`, Ubuntu image `20261122.9.1`, and the dependency cache key. Registry advisory and packument responses are external inputs and are not frozen by bun.lock. The exact advisory change that triggered the first remote stall has not been recovered.

Code history: the oldest locally available boundary `bb6bec90703815c9141a51fd9ca8cdf5b8ce3fcc` already forwards `NpmConfig.load` to both Arborist calls without disabling audit. `ec73384ed6a345f802f1414fd21ca030ff3a89e1` adds proxy routing and fetch limits but preserves audit inheritance. Read `b4661269` changes only read-lines, its test, and its document. `b532a245 -> d50ece36` changes TUI layout/test/document only. The long synchronous audit is thus an existing path activated by current external registry data/cache state, not a new Read algorithm. Earlier history beyond the local shallow boundary could not be fetched, so no original-introduction date is asserted.

## 6. Supported Input Domain and Reachability

| Condition | Producer | Guarantee | Path / owner | Class |
| --- | --- | --- | --- | --- |
| Fresh config directory needs SDK | ConfigPlugin.dependencies | Npm receives dir/add spec | Config -> Npm.install | observed |
| Runtime provider/plugin package missing | Npm.add | Existing cache hit remains unchanged | Npm.reify | reachable |
| Environment or npmrc enables audit | NpmConfig.load | Shared options passed to Arborist | Npm installer | observed |
| Historical A/B base lacks source repair | benchmark base ref | Separate child inherits CI env | guard / nightly orchestration | observed |
| Cold/HTTP tests share a process with background installation | live runtime/config initialization | Detached does not mean off-thread | guard test runner -> runtime | reachable |

## 7. Required Invariants

| ID | Invariant | Evidence |
| --- | --- | --- |
| INV-1 | Runtime installation resolves and installs packages without doing an unused registry-wide vulnerability calculation on the request thread. | Npm returns entrypoint/void, never an audit verdict. |
| INV-2 | Both A/B sides use the same runtime-install audit policy, including historical base commits. | Base owns seed generation. |
| INV-3 | Installation failure, missing package, benchmark failure and test failure remain failures. | Existing error and exit contracts. |
| INV-4 | Existing version selection, npmrc omit/registry, lock, and ignoreScripts semantics remain intact. | Existing Npm and config tests. |

## 8. First Divergence and Root Cause

Origin: the runtime installer inherits npm's audit option despite not consuming the report. Propagation: Arborist computes the audit inside the application's JS process. Manifestation: the base seed HTTP deadline expires while CPU and allocation remain active.

Executed Linux reproduction used the exact CI Bun binary, four-CPU affinity, a committed opencode snapshot, existing installed dependencies, the real `serve` entry, the existing workload population and reply assertions, 2,000 sessions and 10 x 40 mock turns. Core workspace imports resolve to the shared workspace; relevant Npm/config/stall code was inspected. This is not claimed as a hermetic whole-repository checkout.

- Original: stopped at session 1992 / turn 26 after 106 model calls; CPU grew about 500 ticks per five seconds; RSS rose from approximately 1.4 to 2.1 GB while parent stayed responsive. Captured output: `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_231758711001lT2FuUuZStAOpA`.
- Subsequent original runs also stalled during session creation before any model call. Disabling JIT and replacing setImmediate with setTimeout did not cure it.
- Allocation watchdog captured `semver/internal/lrucache.js -> Range -> satisfies -> @npmcli/metavuln-calculator/lib/advisory.js:testSpec/testVersion`. Captured output: `C:/Users/Lenovo/.local/share/opencode/tool-output/tool_2318821a7001sFLWgrXC53KATE`; CPU profile: `D:/Temp/opencode/seed-armed.cpuprofile`.
- Sole setting `npm_config_audit=false`: two full successes, 400 model calls each, 104044 ms and 103347 ms including slow mounted-filesystem startup.
- Sole source change injected with Bun onLoad, `audit: false` in npmOptions, while environment explicitly set `npm_config_audit=true`: full success, 400 calls, 110283 ms. No repository source was changed.
- Probe scripts are persisted at `D:/Temp/opencode/guard-seed-probe.ts` and `guard-seed-patched-probe.ts`. Runtime: `D:/Temp/opencode/ci-bun-1.4.4/runtime/bun-linux-x64-baseline/bun`; snapshot: `D:/Temp/opencode/ci-93249e59-v2`.

The original cold timeout was subsequently reproduced with the real preceding config test, without fake model delays or a changed timeout. `agent markdown auto-review controls stay options instead of permission rules` creates an `.opencode` directory and starts a real detached dependency install. Running that producer before cold/history tests with an empty npm cache yielded:

- `@opencode-ai/plugin` packument: 11970 versions; `@opencode-ai/sdk`: 11821 versions.
- Advisory computation for plugin -> SDK took 96733 ms synchronously.
- The actual previously failing CI test `explicit recompress reduces an existing frame and preserves owner identity` took 99688.58 ms and exceeded its unchanged 30000 ms deadline.
- Original result: 81 pass / 1 fail. Same selected producer/consumers, fresh npm cache and only audit=false: 82 pass / 0 fail in 71.19 s.
- After the source repair, the same suite plus both nightly HTTP files, with audit explicitly true in the environment, passed 104 tests. The installer observer confirmed its effective audit option was false. The previously timed-out recompression took 4928.20 ms; the two reported nightly HTTP cases took 647.99 ms and 1564.93 ms.

Artifacts: `D:/Temp/opencode/guard-tests-audit-true-cold-causal3.log`, `guard-tests-audit-false-cold-causal3.log`, `guard-tests-audit-true-fixed-code.log`. Runner: `guard-test-probe.ts`; observer: `guard-audit-observer.ts` in the same temporary directory. The observer logs actual Arborist options and advisory entry/exit only; it does not alter their result or add workload.

The exact historical timing of both individual nightly HTTP failures was not replayed; their shared-thread starvation path is established, and both cases pass the repaired combined workload. A fresh remote run is still required to claim complete preflight acceptance.

## 9. Responsibility and Seam

| Concern | Owner | Reason |
| --- | --- | --- |
| Runtime installer work | `Npm.reify` | Only this code constructs Arborist options; report is unused. |
| Historical child environment | guard and nightly workflows | Source repair cannot alter an existing base commit. |
| Dependency vulnerability reporting | An explicitly invoked dependency audit | Separate from installation; this proposal does not change such commands. |

## 10. Single Approved Primary-Path Design

Proposed source edit in `packages/core/src/npm.ts`, after all loaded option spreads and next to fetchRetries:

```diff
           fetchRetries: 0,
+          audit: false,
```

This single shared option reaches both `new Arborist(...)` and `arborist.reify(...)`. Dependency installation still runs and retains its errors. Existing standalone audit commands are unaffected.

Add the following to the top-level `env` mapping in both `.github/workflows/guard.yml` and `.github/workflows/guard-nightly.yml`, beside `OPENCODE_DISABLE_LSP_DOWNLOAD`:

```yaml
  NPM_CONFIG_AUDIT: "false"
```

The workflow setting applies the same installation policy to old base code, candidate code, guard test processes, and nightly coverage children. It is a pre-execution input, not a failure-triggered recovery path. No retry/timeout/verdict changes are proposed.

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Action |
| --- | --- | --- |
| Existing cached package entrypoint | primary-contract branch | preserve |
| Existing registry routing | existing compatibility | preserve |
| Explicit failed installation | primary error | preserve |
| Fixed CI audit environment | primary execution policy for historical consumers | add |
| Retry, timeout increase, test skip | forbidden fallback for this repair | reject |

New diagnostic decision surface: zero. New alternate-success paths: zero.

## 12. Workaround Deletion and Replacement

None. Remove no tests, scopes, assertions or error checks. Temporary investigation instrumentation is not part of the implementation.

## 13. Forward Traceability

| Invariant | Change | Test |
| --- | --- | --- |
| INV-1 | npmOptions.audit=false | Actual Npm install through local registry observes no advisory endpoint call and usable installed exports. |
| INV-2 | Both workflow env mappings | Historical-base seed and both A/B groups complete with matched policy. |
| INV-3 | Preserve catch/exit behavior | Local registry install error remains InstallFailedError; all current gate checks remain. |
| INV-4 | Only override audit | Existing Npm omit and config SDK version tests. |

## 14. Reverse Traceability

| Concept | Requirement | Why existing code is insufficient |
| --- | --- | --- |
| Installer audit override | INV-1 | Npm default enables measured unused work. |
| Workflow audit setting | INV-2 | Older base cannot receive candidate source changes. |
| Local registry regression | INV-1/3/4 | Current install tests do not detect advisory traffic. |

## 15. File-Level Change Plan

| File | Change | Estimate |
| --- | --- | --- |
| `packages/core/src/npm.ts` | One fixed audit option, at most one explanatory comment. | +1 to +2 |
| `.github/workflows/guard.yml` | One env key. | +1 |
| `.github/workflows/guard-nightly.yml` | One env key. | +1 |
| `packages/core/test/npm.test.ts` | Extend real installation coverage with local registry and audit endpoint observation. | about +60 to +100 |

## 16. TDD Behavior Slices

1. Local registry serves a real tiny package/tarball. Set both `npm_config_audit` and `NPM_CONFIG_AUDIT` to true within the fixture and restore both afterward, so workflow-level false cannot mask the defect. Record advisory endpoint requests; invoke both Npm.add and Npm.install; require usable installed export and zero advisory requests. Both baseline tests failed with a real `/-/npm/v1/security/advisories/bulk` request; both pass after the source repair.
2. Registry installation failure still reaches the public InstallFailedError. Preserve existing omit, entrypoint and SDK-version tests.
3. Full historical-base seed / A/B and guard preflight are acceptance checks. If any original remote timeout remains, keep the task open and investigate that failure; do not increase deadlines.

## 17. Comments

At most one Npm comment explaining that the runtime does not consume audit reports and should not calculate them on the serving thread. No explanatory code comments elsewhere are needed.

## 18. Verification

| Command | Working directory | Purpose |
| --- | --- | --- |
| `bun test ./test/npm.test.ts ./test/npm-config.test.ts` | packages/core | Actual installation and npmrc behavior. |
| `bun typecheck` | packages/core | Type safety. |
| `NPM_CONFIG_AUDIT=false bun test ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/session/messages-pagination.test.ts --timeout 30000` | packages/opencode (Linux) | Related cold/history behavior. |
| `NPM_CONFIG_AUDIT=false bun test ./test/server/httpapi-instance-context.test.ts ./test/server/httpapi-listen.test.ts --timeout 30000` | packages/opencode (Linux) | Nightly HTTP behavior. |
| `GUARD_TESTS=full NPM_CONFIG_AUDIT=false bun script/guard/gate.ts suites --since d906df6dd191baf681611e38ed0dc96038d17106` | repository root, isolated committed candidate | Actual guard selection and full required suites; local full-suite deferral explicitly disabled. |
| `NPM_CONFIG_AUDIT=false bun script/guard/bench/opencode.ts --head HEAD --base d906df6dd191baf681611e38ed0dc96038d17106 --group basic --json basic.json` | isolated candidate | Actual historical-base A/B. |
| Same benchmark with `--group extended --json extended.json` | isolated candidate | All extended scenes. |
| Fresh Preflight using candidate workflows | GitHub, requires implementation/dispatch authorization | Required gate, complete A/B, zero original failures. |

Executed checks also include: core npm + npm-config 13 pass; core `bun typecheck` pass; plugin SDK integration 2 pass; Linux guard workflow/benchmark/selection contracts 36 pass. Windows guard contract execution failed in bash invocation and temporary-directory EBUSY, while the same unchanged contract tests passed on Linux. These are complementary checks, not full remote CI acceptance.

## 19. Diff Budget

Three implementation files, one existing test file; 3 functional implementation lines, one comment, 59 test lines; no generated changes or new runtime abstraction.

## 20. Real Risks and Open Decisions

- Runtime installation no longer generates its unused advisory report. Independent explicit audits remain available.
- The exact advisory/version dataset change is not recoverable from existing CI artifacts. Do not invent a specific advisory or introduction date.
- Old workflows do not acquire new env keys through a rerun; validation needs a new candidate containing the workflow changes.
- Full remote guard acceptance remains outstanding. The real cold producer/consumer timeout has a red/green reproduction; remaining failures in a fresh CI must be inspected on their own evidence.
- Dependency installation into the isolated snapshot was denied by the tool's permission preflight. Investigation proceeded with existing installed dependencies instead; no claim of fresh-install isolation.

No product decision is required for this proposal. Rejected hypotheses: JIT-only failure, setImmediate-only failure, Read implementation causing base seed failure, recent cold-code change.

## 21. Audit Contract

Audit the original requested guard/preflight/nightly problem, the measured origin, the historical-base env requirement, preserved installation behavior, and the explicit limits on full-CI claims. Do not reinterpret proposed verification as already completed implementation.

## 22. Revision Delta and Plan Audit Record

R1 audit invocation: `ses_dce6e866affeM4JgPx5X8KqNTw`.

Recorded verdict: **BLOCK — `docs/plans/guard-runtime-npm-audit-stall.md` R1。** Blocking IDs **B-01**, **B-02**. B-01: complete diagnosis/history missing; B-02: workflow audit=false can mask a regression fixture that only writes audit=true to npmrc. Non-blocking N-01: local suites command defers full tests; N-02: persist reproduction scripts/evidence. The auditor also found the Npm options owner and historical-base workflow strategy correct.

R2 resolves the evidence gaps with the actual cold red/green run, code history, persisted scripts/logs, explicit environment override in real installation tests, and GUARD_TESTS=full in the local command. The user then authorized direct edits without requiring the full canonical approval workflow. No retroactive plan-approval claim is made.

## 23. Implementation Evidence

Published production diff: `packages/core/src/npm.ts` adds audit=false and one comment; each of the two workflows adds NPM_CONFIG_AUDIT=false. `packages/core/test/npm.test.ts` adds real add/install regressions and verifies that missing registry packages still produce NpmInstallFailedError. Four existing implementation/test files, 63 added lines. The separate ACP adjustment remains only on the original local branch because the remote base retains the old ACP request contract.

Red: both new tests failed because the original installer called the local advisory endpoint. In-memory candidate: 2 pass. Applied source: 2 pass; full npm suites 13 pass; typecheck pass. Repaired cold/history/HTTP combination: 104 pass. Final applied-source seed run with both audit environment variants explicitly true: SEED_PASS, 400 model calls, 126743 ms including mounted-filesystem startup.

Broad WSL diagnostic was bounded and is not an acceptance result: the mounted Windows filesystem made CLI subprocess tests slow, WSL lacks Node for the Azure child test, root execution invalidates a read-only-mode assertion, and concurrent commit 9d9fb9d0d9 introduced a separate ACP variant expectation mismatch. The latter was independently reproduced with one focused ACP test and corrected to match the new variant contract; all 42 ACP session tests then passed. The user separately authorized termination of diagnostic PID 1007, and it was terminated.

R2 independent reassessment closed B-01, B-02, N-01, and the main N-02 concern. It accepted the production path and code structure. It retained B-03 for complete remote acceptance and installation-error verification, and identified the ACP mismatch as F-01. Installation-error verification now passes for both add/install; F-01 is corrected and all 42 ACP session tests pass. Both core and opencode typechecks pass. Remote acceptance is the remaining step under the user's explicit commit/preflight authorization.

R4 follows the user's isolation instruction: the candidate parent is the remote base, and the ACP expectation change is removed from this candidate. Only a single Npm-repair commit is to be published for this Preflight.

Isolated-worktree verification with its own frozen-lockfile installation: npm/npm-config 13 pass; unchanged remote-base ACP compact test 1 pass; core typecheck pass. The worktree has no other source changes and neither excluded commit is an ancestor of the candidate base.

## 24. Implementation Audit Record

The current user instruction requests direct verification and consideration of the auditor's comments, rather than completion of the formal canonical-plan workflow. R1 was blocked; no formal full-CI or implementation-audit approval is asserted here.
