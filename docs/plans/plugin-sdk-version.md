# Canonical Implementation Plan: Plugin SDK Startup Version

> Status: verified
>
> Revision: R6
>
> Approved revision: R6
>
> Audit mode: full-scope
>
> Requirement source: user messages in this session
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-01

This is the sole canonical plan. Baseline: `d906df6dd191baf681611e38ed0dc96038d17106`.
Target: `verified-implementation-and-commit`. The user subsequently authorized one push with automatic preflight and concurrent HTTP API checks; perform it only after the corrected commit. No deployment or daemon replacement.

## 1. Verbatim Requirement

> 看下相应的opencode像现在用起来这么卡怎么回事，可以看下log以及相应的一些情况，诊断怎么回事，请注意如果你要进行opencode启动请使用空的lock避免影响现有daemon

> 主要是指打开的时候卡，也就是刚打开的时候

> 所以它为什么404？我问一遍，为什么404？所以应该是怎么搞？你不要告诉我什么推荐调整什么什么，就比如说我使用30行以内代码解决掉这个问题，并且支持它使用Plugin，应该怎么做能够最大的避免引起一些冲突或者兼容性问题？要修复的不是404，而是说这个卡顿以及对应的SDK加载失败的问题。那你就找一个能加载的呀，找一个能弄的呀，这怎么搞？你不要干一些没有意义的一些事情，我在说。请你先给出用户到底需要什么，就是你直接给出来需求。你把我的需求重新阐述一遍。

> 有一个问题，那你会引入对应的长时间等待自动跳过的逻辑吗？也就是说加载失败自动跳过这种逻辑吗？

The constraint is no newly introduced timeout skip, failure skip, fallback, mandatory wait or no-skip assertion. Preserve the baseline's existing loading and failure semantics.

> OK，那我的限定是，生产代码修改行数不得超过36行，然后测试修改行数不要超过120行，同时不得净增超过两个测试。整体按照Document里面的Guide里面的Workflow dot Markdown来处理。你需要按照verified implementation and commit的逻辑来。

The latest limits replace the earlier 30-line limit. Count additions plus deletions, including imports/comments/blank lines, separately for production and tests. Documentation is reported separately.

Latest user instructions supersede the earlier added TUI ordering requirement:

> 可以进行一次Push Push它会自动触发Preflight然后同时你让它在后台跑着你同时测一下HTTP API看一看有没有问题。

> 同时请注意一点，如果基线逻辑没有说不能完全跳过的这种逻辑，那你也不要去再加一个逻辑使它不能跳过。

> 我指的意思是说，你当时的修改不能通过自己增加跳过逻辑，使得这个问题被解决。

> 如果你增加了基线中不存在的、不能跳过的断言或者等待，你应当撤回。

> 撤回的方法是撤销对应的Commit到暂存区中，然后重新进行提交。

> 继续

The unpublished commit `2cf38393e53295e6c9511928678da4411433d7ca` has been soft-reset to the fixed baseline, preserving its changes and the unrelated index. No push was started. The replacement must remove the added TUI wait and its test requirements, retaining the SDK-version repair.

## 2. Explicit Non-Goals

No SDK packaging/distribution redesign, plugin disablement, new startup wait, no-skip assertion, timeout/retry change, daemon restart, user configuration edit, new registry setting, Read-tool optimization, or provider-list optimization. Preserve the existing automatic dependency-install lifecycle, including normal first-time downloads. Eliminate repeated unsuccessful SDK installation caused by the invalid default, not all legitimate network installation time.

## 3. Repository Context

`AGENTS.md` and `packages/opencode/AGENTS.md`: minimal cohesive code, package-local tests/typechecks, no public schema changes. `packages/opencode/test/AGENTS.md`: scoped fixtures and Effect test runner. `CONTEXT.md`: plugin execution remains owned by the existing runtime. The sole ADR is triage-related and introduces no SDK constraint. `docs/guides/workflow.md` and `.opencode/policy/first-principles-engineering.md` require independent exact-revision plan and implementation audits, TDD, and exact-path commit preserving the dirty index.

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| `packages/opencode/src/config/config.ts:540-559,720-724` | Automatically adds CLI-version SDK and joins install fibers | observed |
| `packages/opencode/src/config/tui.ts:184-207` | Same version-selection defect on TUI path | observed |
| `packages/opencode/src/config/plugin.ts` | Existing shared plugin-configuration owner | observed |
| `packages/core/src/npm.ts:90-209` | Real Arborist install, existing cache/lock and error semantics; `add` overwrites a declaration during reify | observed |
| `packages/core/src/npm-config.ts`, `network-proxy.ts`, `global.ts`, `config/paths.ts` | Registry routing and isolation; configuration-directory producers | observed |
| `packages/opencode/src/plugin/index.ts:249-261,324-327` | Warmup and formal loading await dependencies | observed |
| `packages/opencode/src/project/bootstrap.ts:30-43`, `instance-store.ts:48-66` | Installation gates project readiness | observed |
| `packages/opencode/src/plugin/loader.ts`, `shared.ts`, `tool/registry.ts:208-220` | Server/custom-tool readiness and TUI's existing optional wait/retry behavior | observed |
| `packages/plugin/package.json`, `src/index.ts`, `src/tool.ts`, `src/tui.ts`, `src/v2/{effect,promise}/plugin.ts` | Real exports and runtime contracts | observed |
| `packages/plugin/script/publish.ts`, `script/publish.ts`, `packages/opencode/script/{build,build-node}.ts` | CLI version and publish process do not guarantee that SDK version exists | observed |
| `.opencode/package.json`, installed SDK `dist/{tool,tui}.js`; home `.opencode/package.json` | Existing pinned 1.14.20/1.14.19 installations must be respected | observed |
| `test/config/{config,tui}.test.ts`, `test/lib/effect.ts`, `test/fixture/{fixture,plugin}.ts`, `test/preload.ts`, `packages/core/test/npm.test.ts` | Existing integration seam, scoped filesystem and real npm layer | observed |
| Production `opencode.log` lines 3776851-3776935, 3778232-3779647, 3779465-3781667 | Invalid SDK installs gate initialization for 150, 285, 278 seconds | observed |
| Registry metadata for 1.19.18-smark, 1.19.9, 1.14.20, 1.18.0, 1.19.6 | First two absent; 1.18.0 is published and has root/tool/TUI/V2 exports | observed |

User-level `opencode.json` access was denied; it is not needed or retried. No credentials enter this plan.

## 5. Current Behavior

`CLI InstallationVersion -> Config/TuiConfig npm.install(add SDK@CLI-version) -> Arborist -> dependency fiber join -> plugin import -> project ready`.

The CLI is `1.19.18-smark`; the npm package at that version does not exist. Failures leave an unprepared dependency directory, so later initialization repeats the installation. Both config loaders preserve existing logging/ignore behavior; this task does not expand it. Server/custom tools already wait before importing; baseline TUI only supplies a wait callback for pre-import entry-resolution retries and can import too early. Npm already skips reification when node_modules and root lock declarations are ready.

## 6. Supported Input Domain and Reachability

| Input | Producer / path | Owner | Class |
| --- | --- | --- | --- |
| Fresh config directory without SDK declaration | ConfigPaths -> automatic SDK preparation | ConfigPlugin + existing Npm install | observed |
| Existing explicit SDK dependency or devDependency | User package.json -> same installer | ConfigPlugin must preserve it; Npm installs declared dependencies | reachable |
| Existing installed/locked SDK | Same preparation on repeated startup | Existing Npm fast path | observed |
| Server, TUI, custom tool | Both config owners and ToolRegistry | Preserve each baseline loading/wait/skip path unchanged | contracted |
| Absent npm version / network failure | Registry -> NpmInstallFailedError | Existing Npm and config error owners | observed |

## 7. Required Invariants

| ID | Invariant | Evidence / test |
| --- | --- | --- |
| INV-01 | Default SDK is a real, fixed compatible release, independent of CLI build suffix | Registry + isolated install; two config-path tests |
| INV-02 | SDK can actually be imported and a plugin tool executed after preparation | Real SDK probe and integration tests |
| INV-03 | Explicit dependency/devDependency and usable installed SDK are retained | package manifests + declared/cached branches in two tests |
| INV-04 | No new fallback, retries, skip logic, mandatory waiting or no-skip assertion | Explicit user rollback; TUI runtime and existing wait-count test equal fixed baseline |
| INV-05 | Production <=36 lines; tests <=120 lines and net <=2 tests | git numstat and test registration count |
| INV-06 | Existing daemon, locks, user files and unrelated staged changes remain intact | Isolated probes/tests and exact-path commit |
| INV-07 | One normal push/preflight and concurrent HTTP API checks are executed and their actual outcomes reported | Background Git process, gh run status, readonly live requests and existing HttpApi tests |

## 8. First Divergence and Root Cause

Origin: both configuration owners equate CLI release identity with npm SDK availability. Propagation: an unavailable SDK enters `Npm.install(add)`; plugin readiness waits for that work. Manifestation: minutes of startup waiting followed by missing SDK.

Changing just to the repository SDK package version also fails (1.19.9 is not published). Public 1.14.20 preserves the legacy tool helper but has an empty TUI runtime; the selected 1.18.0 has the current runtime export surface and Effect beta.83 dependency. Its TUI keymap helpers still require the package's declared OpenTUI peer environment, just as the current source does.

Executed loop: `bun D:\Temp\opencode\plugin-sdk-probe.ts 1.19.18-smark` with `PROBE_MISSING=1` and isolated XDG/home/empty-lock/DB paths. The real Npm service receives an isolated registry's 404, fails in 1143 ms, exit 1; no plugin is loaded. This reproduces the deterministic unavailable-SDK condition without waiting minutes on public metadata fetches.

Executed candidate: the same probe with real public `1.18.0`: cold download/install 69919 ms, SDK import and tool execution succeeded, warm preparation 6 ms. A second fresh project with the downloaded npm cache took 6326 ms, then 5 ms warm. These timings distinguish successful one-time downloads from endlessly repeated missing-version attempts; they do not promise offline cold installation.

BOM/error-channel verification: an executed memory-only Bun probe compared npm's installed json-parse-even-better-errors parser with JSON.parse(text.replace(/^\uFEFF/, "")) on a BOM-prefixed SDK devDependency; both returned the same 1.14.20 declaration. On invalid JSON, executed Effect.promise produced a Die reason while Effect.tryPromise produced Fail. This confirms the selected single parse path and failure-channel correction before plan approval.

## 9. Responsibility and Seam

ConfigPlugin owns which SDK dependency the application automatically requests. Npm owns installation, locks, caching and errors. The SDK's helpers, plugin hooks and project bootstrap stay unchanged. Test seams are the baseline Config/TuiConfig get + waitForDependencies APIs followed by explicit SDK-consuming fixture execution. Waiting for that existing API in test setup measures its dependency result; it imposes no new requirement on production TUI startup, activation, skipping or ordering.

## 10. Single Approved Primary-Path Design

Add one reused async `ConfigPlugin.dependencies(dir)` operation:

1. Read `dir/package.json` only when it exists, using Filesystem.readText, remove an optional leading UTF-8 BOM exactly as npm's existing package-json parser does, and JSON.parse into the narrow dependencies/devDependencies shape. This is one parsing path; invalid JSON continues to fail.
2. If `@opencode-ai/plugin` is explicitly declared in dependencies or devDependencies, return `{ add: [] }`; the existing installer owns that declared version and dependency classification.
3. Otherwise return `{ add: [{ name: "@opencode-ai/plugin", version: "1.18.0" }] }`.
4. Both current config call sites lift this async operation with Effect.tryPromise and flatMap its result to their existing `npm.install` call, replacing the CLI-version argument and removing unused Installation imports. This preserves the installer's ordinary-failure boundary for filesystem/manifest errors instead of introducing a defect that escapes the TUI's existing Effect.ignore. No new catch/ignore is introduced.
5. Apply the exact user-requested rollback: delete the previously added `if (list.length) await wait()` from resolveExternalPlugins; restore the existing permanent-failure test's wait count from 1 to baseline 0. These two files must have zero final diff against the fixed baseline.
6. Remove the new tests' delayed-tarball gate, readiness spy, TUI runtime init/ready/active checks and supporting API/cwd wiring. Both tests only await their configuration service's existing dependency-completion API and execute the installed SDK fixture. Keep version/declaration/BOM and warm-registry-unavailable checks.

Selection occurs before installation, by declaration presence, never after failure. Existing installation fibers, error handlers, joins and all production loading order stay intact. The rollback unconditionally restores baseline TUI behavior; it is not a failure-triggered alternate path. No new setting, cache, process, dependency, retry or distribution artifact is added.

## 11. Secondary and Replacement Path Inventory

| Path | Classification | Disposition |
| --- | --- | --- |
| Explicit SDK declaration | Primary supported-input branch | Preserve using normal manifest installation |
| Missing SDK declaration | Primary supported-input branch | Fixed published default |
| Existing node_modules/root lock fast path | Existing shipped behavior | Preserve |
| Existing Npm/config error handling | Existing diagnostic/compatibility behavior | Preserve, no expansion |
| Removal of added TUI wait and wait-count requirement | Exact user-requested rollback | Restore baseline unconditionally; verify zero final diff for runtime and existing test |
| Try latest after failure / skip after timeout | Forbidden fallback | Reject |

New alternate-success and diagnostic paths: zero; diagnostic decision share: 0%.

## 12. Workaround Deletion and Replacement

Remove both incorrect CLI-version SDK selectors. Remove the added TUI wait and related test-only gate/activation requirements. Keep every baseline wait and skip path unchanged. Reconsidering TUI ordering would require a separate explicit user request.

## 13. Forward Traceability

| Requirement | Path / file | Verification |
| --- | --- | --- |
| INV-01,02 | ConfigPlugin.dependencies -> both existing installers | Local registry accepts published release, real SDK-consuming tool runs; live published package probe |
| INV-03 | Existing manifest -> add empty -> Npm | Explicit version survives cold setup and repeated preparation |
| INV-04 | Baseline loader/runtime path restored | Zero diff against baseline for TUI runtime and existing permanent-failure test; related regressions |
| INV-05 | Three production files and one existing test file | additions+deletions, two mode registrations |
| INV-06 | Test fixture/isolated process environments | lock path isolation and final status/commit scope |
| INV-07 | Existing pre-push hook and HTTP routes/tests | Background push receipt, gh workflow results, live API status/shape/timing and source test result |

## 14. Reverse Traceability

| Concept | Requirement | Why needed |
| --- | --- | --- |
| Fixed published default | INV-01 | CLI and repository version are unavailable npm coordinates |
| Shared dependency selection operation | INV-01,03 | Two owners need identical policy; Npm.add means explicit installation and must not redefine it globally |
| Existing manifest preservation | INV-03 | Passing an automatic add overrides user declarations during reify |
| npm-compatible BOM parsing and ordinary failure channel | INV-02,03,04 | npm's package-json parser accepts BOM and Npm.install exposes parsing/I/O failures as failures, not defects |
| Exact rollback of added wait and its tests | INV-04 | User explicitly forbids introducing stronger no-skip/wait requirements than baseline |

## 15. File-Level Change Plan

| File | Change | Estimated added+deleted lines |
| --- | --- | --- |
| `packages/opencode/src/config/plugin.ts` | Retain manifest-aware SDK options and BOM handling | 10 |
| `packages/opencode/src/config/config.ts` | Retain published/declared SDK selection | 12 |
| `packages/opencode/src/config/tui.ts` | Retain same SDK selection | 13 |
| `packages/opencode/src/plugin/tui/runtime.ts` | Restore baseline; no final change | 0 |
| `packages/opencode/test/config/config.test.ts` | Two config/SDK tests without new startup wait/no-skip requirements | <=75 |
| `packages/opencode/test/cli/tui/plugin-loader.test.ts` | Restore baseline wait count and assertions; no final change | 0 |
| This plan | Required workflow evidence | documentation only |

## 16. TDD Behavior Slices

Use a loop registering exactly two tests, one per config owner. The isolated registry exposes fixed 1.18.0 and an explicit older-version fixture, and a different latest version, so both a suffixed release and the baseline development latest selector fail. Build the fixture SDK's runtime helper from actual workspace SDK source, serve a valid tarball via Bun.Archive, and use real Arborist installation. Do not mock Npm or duplicate tool implementation.

Each test exercises automatic SDK preparation and a cold explicitly declared SDK, imports a local plugin that consumes SDK `tool`, invokes it, then repeats preparation with registry unavailable and verifies the installed SDK/manifest remains unchanged. Existing config tests continue to use their established NpmTest layer; only the new cases select the real layer.

The TUI test uses the existing TuiConfig service completion API and executes its SDK fixture directly, just like the Server test. It does not enter TuiPluginRuntime or assert mandatory startup waits/activation. Restore the existing permanent-failure test exactly to its baseline zero-wait contract.

Use a BOM-prefixed manifest in the existing devDependencies fixture branch, retaining the same two test registrations and version-preservation assertion. This branch also fails on the original baseline's CLI/latest override; no separate assertion for an intermediate-only bug is retained. Verify the invalid-manifest ordinary-failure channel with an isolated diagnostic, without adding a new test or fallback.

Verify the simplified tests against the actual baseline Config/TuiConfig producer files (temporarily restore their original two hunks, confirm no diff against baseline, run RED, then reapply the retained approved SDK changes). Both should detect the old version selector. Run GREEN and regressions after the exact rollback. This temporary RED check does not alter unrelated index entries or the target design. Published SDK compatibility continues to use the completed live artifact probes; SDK code is unchanged.

## 17. Comments

One short Chinese comment explains why the default is a published SDK version rather than CLI version. No task history or defensive commentary in code.

## 18. Verification

| Command | Directory | Proof |
| --- | --- | --- |
| `bun test ./test/config/config.test.ts -t "plugin SDK"` | packages/opencode | Two new slices, actual installation and SDK-consuming plugin |
| Same with Bun `--define` CLI version/channel when supported | packages/opencode | Exact shipped suffixed-version regression |
| `bun test ./test/config/config.test.ts ./test/config/tui.test.ts ./test/plugin/loader-shared.test.ts ./test/cli/tui/plugin-loader.test.ts ./test/cli/tui/plugin-loader-entrypoint.test.ts --timeout 30000` | packages/opencode | Related regression, including existing TUI wait-order expectations; report platform skips |
| `bun typecheck` | packages/opencode | Package type safety |
| Isolated published SDK probe above | packages/core | Real public artifact install/import and warm behavior |
| `git diff --check`, exact-path numstat/status | root | Budget, whitespace, no unrelated edits |
| `git diff d906df6dd191baf681611e38ed0dc96038d17106 -- packages/opencode/src/plugin/tui/runtime.ts packages/opencode/test/cli/tui/plugin-loader.test.ts` | root | Must be empty after rollback |
| `bun test ./test/server/httpapi-config.test.ts ./test/server/httpapi-provider.test.ts ./test/server/httpapi-session.test.ts --timeout 30000` | packages/opencode | Existing tests exercise actual HttpApi handlers against isolated fixtures; require zero failures, report skips |

### Post-Commit Push and Parallel HTTP Checks

After the replacement is independently verified and committed, inspect branch/upstream/status and the exact remote-to-HEAD range again. Start exactly one `git push origin <verified-full-SHA>:refs/heads/dev1-smark` with normal hooks, in a background PowerShell process created with Start-Process. Use an encoded command which prints `PUSH_EXIT_CODE=<exit>` before exiting. Redirect stdout/stderr to unique files under `D:\Temp\opencode` after verifying the parent directory. Preserve its PID and log paths. Do not invoke no-verify, force push, stop the existing daemon, or independently bypass/relaunch preflight.

While that process runs, execute the existing HttpApi command above with `OPENCODE_LOCK_PATH` set to a unique absent path under `D:\Temp\opencode`. The test preload already isolates XDG, test home, and an in-memory DB. These are existing tests, not new test registrations, and do not start the interactive CLI.

Also make bounded readonly HTTP requests against the current existing daemon, discovered from its lock (print no token). Use Bun fetch with a 10-second AbortSignal per request and the already loaded repository directory query. Check GET `/global/health`, `/path`, `/config`, `/config/providers`, `/agent`, `/session?limit=5`, and `/session/status`. Require HTTP 200 and JSON matching the endpoint's basic object/array contract; health must contain healthy=true, providers must contain a providers array. If the bounded session list is nonempty, GET its first session and one message page with limit=1; require 200 and valid expected shapes. Test `limit=-1` on that message route against the declared query schema and require 400. Print only route, status, elapsedMs, bytes, validation result and aggregate counts, never credentials, prompts, model options or configuration bodies. Record slow successful responses separately from functional failures. Existing-daemon results are explicitly not proof that the new binary has been deployed.

Observe the background process using its PID and dedicated log files. Query any automatically launched run via `gh run list/view -R SMARK2022/opencode` for the verified SHA/preflight branch. Report the workflow URL and actual state. Push success requires exit receipt 0 and `git ls-remote origin refs/heads/dev1-smark` equal to the verified SHA. If normal pre-push returns nonzero while remote preflight continues, report that exact distinction and preserve the running remote job; do not silently make a second push. API checks can finish independently. If a check fails, retain the failure, investigate its immediate cause within this task, and report any remaining prerequisite rather than expanding production scope.

Any compile/start smoke must use independent empty OPENCODE_LOCK_PATH plus isolated XDG/home/database paths. No production daemon launch, restart, replacement or cleanup is required.

## 19. Diff Budget

Three production files, one existing test file; 35 production lines and <=75 test lines expected, within user caps 36/120. Exactly two new tests. Runtime and existing wait-count test are restored to baseline and excluded from replacement commit. Count additions plus deletions; required workflow document remains separate.

## 20. Real Risks and Open Decisions

First-time downloads remain network-dependent (observed 69.9s); new projects can use npm's existing cache (observed 6.3s), and prepared projects take milliseconds. Preserve explicit SDK declarations even if the user chose an unavailable version: do not replace failure with another version.

No user decision is required for the default: 1.18.0 is an available compatible candidate verified by actual installation and legacy tool execution, with inspected TUI/V2 exports. Validate relevant export loading before final audit.

### Follow-up

| Concern | Baseline behavior | Disposition |
| --- | --- | --- |
| Unnecessary SDK installs in metadata-only configuration directories | Both config owners already prepare every selected directory | Separate optimization; no new directory-discovery policy in this limited repair |
| Npm warm fast path compares names rather than version/integrity | Existing implementation | No global installer refactor |
| Read high-offset scan and provider-list delay | Separate diagnosed paths | Outside this SDK repair |
| OpenTUI peer provisioning for arbitrary third-party TUI plugins | Plugin packages declare their peers; SDK TUI source imports keymap | Preserve dependency ownership; no host module aliasing |
| Baseline TUI may attempt imports while dependency installation is pending | Existing loader supports limited pre-import entry retries, not mandatory waiting | Explicitly preserve per latest user instructions; no no-skip/wait assertion added |

Rejected: latest-at-runtime, stripping the suffix and hoping the resulting version exists, SDK packaging redesign, failed-import retries, timeout skipping.

## 21. Audit Contract

Independent adversarial-auditor reviews R6 under the original SDK requirements plus the latest explicit rollback instructions. Preserve the full prior audit record; earlier TUI mandatory-wait findings are superseded by the new user contract, not silently downgraded. Obtain fresh full-scope approval for the replacement, then implementation approval. Commit only after verified, using exact paths and preserving the original index. Push/preflight/API checks follow the replacement commit under the user's authorization.

## 22. Revision Delta and Plan Audit Record

R1 was the initial plan. R2 adds the TUI pre-import wait and tests the real runtime instead of granting it a wait from test setup. Production budget remains <=36 and net tests <=2.

R3 adds the existing TUI permanent-failure test expectation update and runtime regression commands (B-02); corrects baseline barrier descriptions. No additional production concept or test registration.

R4 addresses implementation finding B-03: the shared read preserves npm's BOM support, both producers use Effect.tryPromise to retain the ordinary install-failure channel, and the existing devDependencies fixture includes a BOM. No new files or test registrations; estimated final production/test budgets remain 36/77. Prior R3 implementation remains in the working tree pending this full-plan approval and rework.

R5 is the user-requested replacement of the completed R4 delivery: soft-reset unpublished commit 2cf38393e5 to the fixed baseline, remove added TUI wait and all associated new test constraints, retain only the SDK selection/BOM/failure-channel repair. New original instructions and rollback path are in sections 1/10/11. Production scope contracts from four files to three, tests from two changed files to one. The following R1-R4 verdicts remain historical; their approval does not authorize R5.

R6 resolves B-04 by adding executable background push/preflight and concurrent live/source HTTP API verification, isolation, success/failure criteria and result recording. No production or test-design change from R5.

| Round | Revision | Full scope | Result | Reference |
| --- | --- | --- | --- | --- |
| 1 | R1 | yes | BLOCK B-01 | ses_dcf619299ffeRMTEfPzpNEA73j |
| 2 | R2 | yes | BLOCK B-02; B-01 closed at plan level | ses_dcf619299ffeRMTEfPzpNEA73j |
| 3 | R3 | yes | APPROVE; No blocking findings | ses_dcf619299ffeRMTEfPzpNEA73j |
| 4 | R4 | yes | APPROVE; No blocking findings | ses_dcf619299ffeRMTEfPzpNEA73j |
| 5 | R5 | yes | BLOCK B-04 (parallel HTTP acceptance steps missing) | ses_dcf22cd26ffeeRRzeXIExiD2og |
| 6 | R6 | yes | APPROVE; No blocking findings | ses_dcf22cd26ffeeRRzeXIExiD2og |

### R1 Verdict (Verbatim)

## Blocking findings

### B-01 TUI 首次加载仍可能抢在 SDK 安装完成之前，计划中的测试绕过了这条实际路径

- **Violated invariant:** 用户要求修复启动时的 SDK 加载失败并保留 Plugin 支持；计划 INV-02、INV-04 要求 SDK 可实际加载，且不能提前 import。
- **Evidence class:** reachable
- **Producer and execution path:** 新配置目录中的 `tui.json` 声明一个已有的本地插件文件，该插件运行时导入 SDK。`TuiConfig.get()` 启动后台安装后立即返回；TUI 启动外部插件加载，直接解析并 import 该文件。若安装尚未完成，SDK 导入失败。
- **Source evidence:**
  - `packages/opencode/src/config/tui.ts:184-206`：安装通过 `Effect.forkScoped` 后台执行，`get()` 不等待安装完成。
  - `packages/opencode/src/cli/cmd/attach.ts:115-145`：读取配置后启动 TUI，没有依赖等待屏障；连接已有 daemon 时可直接进入这条路径。
  - `packages/opencode/src/plugin/tui/runtime.ts:1166-1169`、`:718-724`：把等待函数作为 `PluginLoader.loadExternal` 的回调传入，没有在首次加载前调用。
  - `packages/opencode/src/plugin/loader.ts:214-234`：先执行全部 `attempt`，只有特定入口解析失败才等待依赖并重试。
  - `packages/opencode/src/plugin/loader.ts:72-75`、`:187-190`：SDK 缺失造成的 import 失败返回 `retry: false`，不会进入上述等待分支。
- **Canonical-plan evidence:** §6、§7 将 TUI 纳入支持路径；§10 要求加载顺序保持原状；§16 的测试先手动执行 `get + waitForDependencies`，再 import，额外提供了生产 TUI 路径缺少的顺序保证。参见 `docs/plans/plugin-sdk-version.md:78`、`:85-88`、`:113-115`、`:163-167`。
- **Responsibility owner:** TUI 外部插件加载编排，即 `plugin/tui/runtime.ts` 中首次加载与依赖准备的衔接。
- **Concrete behavioral consequence:** 即使成功安装固定的 `1.18.0`，本次启动的 TUI 插件仍可能已经加载失败并从结果中移除；安装完成后不会自动激活它。计划中的两个配置测试可以通过，同时遗漏用户要求修复的 SDK 加载失败。
- **Pre-R1 baseline behavior on the same path:** 基线已有这条竞态。它阻塞本轮的原因是直接属于本次 SDK 加载成功的验收路径，且 R1 明确承诺覆盖该路径；这里不要求顺手修复其他既有 loader 缺陷。
- **Minimal correction direction:** 在现有 TUI 后台外部插件任务中完成依赖等待后再首次加载，并让限额内的 TUI 测试经过真实加载入口，保持首屏启动方式且不增加重试、跳过或 fallback。

## Non-blocking findings

无独立的非阻塞记录项。B-01 同时包含调用链判断和测试敏感性问题，不拆成重复 finding。

## Follow-up

以下既有行为保留为后续事项，不要求本次扩展：

- `Npm.install` 的热路径只比较依赖名称，没有验证实际安装版本或完整性，见 `packages/core/src/npm.ts:178-207`。
- 无插件的配置目录仍可能触发 SDK 准备，见 `packages/opencode/src/config/config.ts:526-559`。
- 首次真实下载安装仍受网络影响；本次可以消除不存在版本造成的反复失败，不能据此承诺所有冷启动均为毫秒级。

## Rejected speculation

- 不要求增加失败后换版本、自动选 latest、超时跳过或 SDK 打包分发系统。
- 不把任意第三方插件的全部兼容问题纳入本次修复。
- 不因上述既有 npm 热路径问题要求重构通用安装器。
- 不以估算行数代替实际预算检查；目前尚无实现 diff，不能认定已经超限。

## Requirement and traceability coverage

| 需求 | 审计结果 |
|---|---|
| 诊断启动卡顿及 SDK 失败 | 根因链成立。生产日志从启动到不存在版本的安装失败约等待 150 秒，随后继续初始化；见 `opencode.log:3776851-3776935`。 |
| 选择实际可下载的 SDK | 独立查询确认 `1.19.18-smark`、`1.19.9` 返回 404，`1.18.0` 有公开包元数据；同时检查了隔离安装目录中的实际导出文件。 |
| Server、TUI 和自定义工具正常加载 | Server 与自定义工具具有明确等待屏障；TUI 存在 B-01。 |
| 减少已有依赖冲突 | 保留显式 dependencies/devDependencies、缺省时使用固定版本的方向有实际 manifest 和 `Npm.install(add)` 行为支撑。 |
| 不增加 fallback 或失败跳过 | R1 的版本选择发生在安装之前，符合要求。 |
| 生产 ≤36 行、测试 ≤120 行、净增 ≤2 测试 | 已进入计划约束，修订及实现后必须按 additions + deletions 核验。 |
| 保护现有 daemon、遵守 verified implementation and commit | 隔离及提交边界已记录。本轮只读检查后工作树状态保持不变。 |

本轮覆盖了 R1 全文、三个拟修改生产文件、拟修改测试文件，以及直接受影响的安装、Server/TUI 加载和自定义工具路径。审计执行了只读 Git 检查及 registry 查询，未运行测试或启动 OpenCode。

## Primary-path and fallback verdict

固定可发布版本、保留显式声明、继续复用现有 npm 安装器，是简洁且归属合理的主路径。新增生产概念均有需求依据，也没有新增备用成功路径。

**主路径尚未闭合：TUI 消费者缺少首次 import 前的依赖等待。** 最小修订方向是调整现有后台任务的先后顺序，并验证真实入口；无需增加恢复机制或新的配置层。

计划阶段的模块划分和改动范围总体克制。实际代码风格、行数和检查结果留待实现审计判定。

## Release verdict

**BLOCK — `docs/plans/plugin-sdk-version.md`，Revision R1。**

保留 B-01。修订同一 canonical plan、记录 Revision Delta 后进行下一轮全范围审计；当前 R1 不予实施放行。

## 23. Implementation Evidence

The evidence below through the R4 verdicts is historical evidence for the withdrawn commit. It does not establish the replacement's completion. R6's simplified SDK tests, baseline rollback diff, verification and replacement commit will be recorded separately after approval and execution.

### R2 Verdict (Verbatim)

## Blocking findings

### B-02 新增的 TUI 前置等待与既有回归测试冲突，R2 未包含对应测试修订

- **Violated invariant:** `verified-implementation-and-commit` 要求相关测试通过；计划必须包含完成修复所需的全部改动，并将测试修改计入 120 行预算。
- **Evidence class:** contracted
- **Producer and execution path:** 既有测试向 `TuiPluginRuntime.init()` 提供四个外部插件，并统计 `TuiConfig.waitForDependencies()` 调用次数。R2 在非空列表首次加载前调用该函数，调用次数将变为 1；测试仍要求为 0。
- **Source evidence:**
  - `packages/opencode/test/cli/tui/plugin-loader.test.ts:670-725`：测试配置非空插件列表，等待加载完成后，在第 723 行断言 `expect(wait).toHaveBeenCalledTimes(0)`。
  - `packages/opencode/src/plugin/tui/runtime.ts:1166-1169`、`:718-724`：该测试经过 R2 拟增加前置等待的真实路径。
  - `.github/workflows/test.yml:43-47`：Linux CI 执行 opencode 测试。
  - `packages/opencode/script/test-ci.ts:15-22`、`:60-62`、`:83-85`：上述文件进入 TUI 测试分片并执行。
- **Canonical-plan evidence:** §10 第 5 项明确新增前置等待；§15 只允许修改 `test/config/config.test.ts`；§18 的回归命令也未包含受影响的 TUI runtime 测试。见 `docs/plans/plugin-sdk-version.md:114`、`:157-161`、`:182-185`。
- **Responsibility owner:** 本次 TUI 加载顺序变更对应的测试及验证计划。
- **Concrete behavioral consequence:** 按 R2 实施后，该既有测试在非 Windows 平台会因调用次数断言失败；当前文件计划没有授权修订它，所列回归命令又会漏掉这个失败，无法达到要求的验证终态。这是源码可直接推导的冲突，本轮未声称已经执行并观察到测试失败。
- **Pre-R1 baseline behavior on the same path:** 基线没有前置等待，测试中的永久失败也不触发等待回调，因此调用次数为 0，与原断言一致。
- **Round basis (later rounds):** introduced by delta
- **Minimal correction direction:** 将该既有 TUI 测试的同步修订和执行纳入计划，保留“永久失败不额外等待或重试、正常插件仍激活”的验证，并把修改计入同一测试行数预算。

## Non-blocking findings

- **B-01 在方案层面已解决。** R2 将等待放入既有 TUI 外部插件后台任务的首次加载之前，并通过真实 `init/ready` 入口验证，修订方向与源码调用链一致。
- §5、§6、INV-04 的说明仍沿用“已有依赖等待屏障”“屏障保持不变”的旧表述，见 `docs/plans/plugin-sdk-version.md:67`、`:78`、`:88`。§10 已明确正确的目标行为，这属于记录修正，不单独阻塞。

## Follow-up

沿用上一轮分类，不扩展生产范围：

- npm 热路径只比较依赖名称，未核验版本及安装完整性。
- 无插件的配置目录仍可能准备 SDK。
- 首次下载安装仍受网络影响。

这些问题在 R2 对应路径上没有新增或加重的证据。

## Rejected speculation

- 不要求引入超时、失败跳过、备用版本或重新 import。
- 不因新增等待要求重构通用 loader、npm 安装器或 SDK 分发方式。
- 不凭估算判定 36/120 行预算已经超限；实现时必须核验实际 additions + deletions。

## Requirement and traceability coverage

| 范围 | R2 结论 |
|---|---|
| 不存在的 CLI 同号 SDK 导致重复安装失败 | 固定公开版本的修复方向保持成立。 |
| Server 与自定义工具加载 | 保留现有依赖等待路径。 |
| TUI 冷安装后的首次加载 | 新增前置等待解决 B-01；真实 runtime 测试不再由测试准备阶段提前提供等待。 |
| 首屏与内置插件就绪 | 等待仍位于 `next.externalTask`，不会把外部安装重新串入首屏就绪路径。 |
| 显式 SDK 声明与已有安装 | 保留声明、复用现有 npm 安装机制。 |
| 无新增 fallback | 满足。 |
| 测试、预算及验证终态 | B-02 尚待解决。 |
| daemon、空 lock、提交范围 | 原隔离与精确路径提交约束保持。 |

本轮复核了完整 R2、Revision Delta、四个拟修改生产文件、测试设计及直接调用路径。相关生产及测试文件仍与固定基线一致，尚未实施。

## Primary-path and fallback verdict

R2 保持一条主路径：**选择 SDK → 原有安装器准备依赖 → 等待完成 → 首次加载插件**。没有新增失败后的备用成功路径。

新增的 TUI 等待属于原加载编排职责；撤回它会重新留下 B-01。当前需要补齐既有测试与验证范围，生产设计无需继续扩展。

计划层面的结构和职责划分符合最小改动方向；实际代码质量及预算仍由实现审计核验。

## Release verdict

**BLOCK — `docs/plans/plugin-sdk-version.md`，Revision R2。**

B-01 方案层面关闭；新增阻塞 B-02。完成测试计划修订并记录 Revision Delta 后，继续全范围复审。

### Actual Files and Diff

Production additions/deletions: config/config.ts 2/10; config/plugin.ts 10/0; config/tui.ts 2/11; plugin/tui/runtime.ts 1/0. Total **36 changed production lines** across four files. Tests: config/config.test.ts 74/1, cli/tui/plugin-loader.test.ts 1/1. Total **77 changed test lines**, exactly **two new test registrations** (server/tui loop); existing assertion updated, not a new test. No dependency/generated/configuration changes. The plan is the sole additional documentation file.

Manifest selection runs inside each existing install fiber's error-handling scope via Effect.tryPromise + flatMap. The same JSON parse path strips npm-supported leading BOMs. Explicit dependency/devDependency presence is checked with !== undefined. The TUI readiness facade is awaited before first loader invocation only for a nonempty list. The existing retry/error callbacks are otherwise unchanged.

### Red-Green Test Evidence

- Server RED: `bun test ./test/config/config.test.ts -t "server plugin SDK" --timeout 30000`, packages/opencode: expected 1.18.0, received fixture's latest 9.0.0. The initial setup run exposed shared-layer reuse; Layer.fresh corrected the fixture before accepting this behavioral RED. No Npm logic was mocked.
- Server GREEN after shared owner/server changes: 1 pass, 10 assertions, 3.34s.
- TUI RED through real init/ready: `Cannot find package '@opencode-ai/plugin'`, plugin active expected true but undefined. The registry tarball gate makes the installation race deterministic.
- Both GREEN after TUI selection/order repair: 2 pass, 38 assertions. Cases cover absent package.json/default installation, explicit dependencies/devDependencies, actual SDK tool execution, TUI activation and a second preparation with registry stopped.
- R4 BOM branch RED against the retained R3 implementation: both tests failed; Server could not import SDK, TUI reported JSON parse defect and no active plugin. After the shared parser/failure-channel correction: 2 pass, 38 assertions, 9.26s. Net test registrations remain two.

### Verification Commands and Results

All tests/typechecks below ran in packages/opencode.

- Baseline related suite from §18: 190 pass, 26 platform skips, 0 fail; 438 assertions, 19.54s.
- Final R4 related suite from §18: **192 pass, 26 platform skips, 0 fail; 476 assertions, 25.11s**. No new skip. Machine-generated JUnit evidence: `D:\Temp\opencode\plugin-sdk-r4-tests.xml` (same command plus `--reporter=junit --reporter-outfile=...`).
- `bun test --define 'OPENCODE_VERSION="1.19.18-smark"' --define 'OPENCODE_CHANNEL="latest"' ./test/config/config.test.ts -t "plugin SDK" --timeout 30000`: R4 2 pass, 38 assertions, 13.08s.
- `bun typecheck`: passed, including after the final source/test adjustment.
- `git diff --check`: passed. Exact-path numstat confirmed 36 production and 77 test lines; executable budget assertion passed.
- Debug instrumentation search: no DEBUG-sdk/DEBUG- remains in the changed test.
- WSL Ubuntu is installed, but `wsl --exec bash -lc 'command -v bun && bun --version'` returned exit 1 with no Bun runtime. Linux-only skipped tests were not executed; do not claim Linux coverage.
- R4 isolated invalid-manifest diagnostic: `D:\Temp\opencode\plugin-sdk-error-probe.ts` runs actual TuiConfig.get/waitForDependencies against a malformed package.json, then loads an independent plugin. Result `{status:"Success",value:"ready"}`; the existing ordinary-failure boundary is preserved. All paths/XDG/home/DB/lock are isolated under `D:\Temp\opencode\plugin-sdk-error-boundary`.

### Original Feedback-Loop Result

The real published 1.18.0 installs and executes an SDK-consuming tool, as recorded in §8. The repaired ConfigPlugin selector was then exercised against that real installed artifact in the isolated probe: preparation **22 ms**, actual tool result `{output:"loaded", program:{value:{ok:true}}}`, repeated preparation **4 ms**.

Public artifact imports passed for root, tool, v2/effect, v2/effect/plugin, v2/effect/integration, and v2/promise. Its TUI module was bundled in memory with the workspace-provided declared keymap peer; all six TUI runtime exports loaded and createBindingLookup returned a lookup. This verifies the SDK helper surface with its required peer, not arbitrary third-party plugin peer installations.

One additional fresh live installation attempt using the repaired selector exceeded the 120s diagnostic command deadline. Its installed manifest confirmed SDK 1.18.0, but preparation had not finished and no completion is claimed for that attempt. The probe process was confirmed exited. Registry metadata subsequently returned 200 from both official (309ms) and mirror (463ms). This remains evidence of variable public installation latency; the passing deterministic tests and earlier completed cold install do not erase it. No timeout/fallback was added to production.

### Actual Secondary and Replacement Path Inventory

Exactly the two planned declaration/default branches; existing npm cache and errors retained. New fallback, recovery, retry, diagnostic or user-setting paths: zero. Removed both CLI-version SDK selectors. The primary path genuinely installs/imports/executes rather than skipping failed plugins.

### Remaining Unverified Items

The live daemon/executable was neither replaced nor restarted. First uncached public downloads remain network-dependent; one extra live probe timed out as recorded above. Linux-only baseline tests remain skipped on Windows because WSL has no Bun. No claim of universal third-party plugin compatibility or offline cold installation. Existing staged user files are untouched.

## 24. Implementation Audit Record

| Round | Revision | Full scope | Result | Reference |
| --- | --- | --- | --- | --- |
| 1 | R3 | yes | BLOCK B-03 | ses_dcf4667c5ffe4JKKbEpWOHMoja |
| 2 | R4 | yes | B-03 closed; BLOCK pending raw typecheck evidence | ses_dcf4667c5ffe4JKKbEpWOHMoja |
| 3 | R4 | yes | APPROVE; No blocking findings | ses_dcf4667c5ffe4JKKbEpWOHMoja |

### R3 Implementation Verdict (Verbatim)

## Blocking findings

### B-03 新增 manifest 读取拒绝 npm 支持的 BOM 文件，并会阻断整批 TUI 插件

- **Violated invariant:** INV-02、INV-03、INV-04；保留现有插件兼容性及依赖准备的错误处理边界。
- **Evidence class:** reachable。
- **Producer and execution path:** 用户维护的 `.opencode/package.json` 经 `ConfigPaths.directories()` 进入依赖准备。该入口没有预先移除 UTF-8 BOM。新增 `ConfigPlugin.dependencies()` 使用直接 `JSON.parse`，遇到 BOM 即拒绝；`Effect.promise` 将其变成 defect。TUI 的 `Effect.ignore()` 仅忽略普通失败，defect 穿透 `waitForDependencies()`，新增的前置 `await wait()` 因而在调用 `PluginLoader.loadExternal()` 前退出。
- **Source evidence:**
  - 目录入口：`packages/core/src/config/paths.ts:21`。
  - 新增读取：`packages/opencode/src/config/plugin.ts:19-25`；实际解析：`packages/opencode/src/util/filesystem.ts:44-45`。
  - TUI 错误传播：`packages/opencode/src/config/tui.ts:187-198`、`packages/opencode/src/plugin/tui/runtime.ts:718-720`、`:1168-1186`。
  - 当前 Effect 实现：`node_modules/effect/src/internal/effect.ts:968-976`、`:3235-3275`。
  - npm 原有解析链：`node_modules/@npmcli/arborist/lib/arborist/build-ideal-tree.js:272` → `node_modules/@npmcli/package-json/lib/read-package.js:19` → `node_modules/json-parse-even-better-errors/lib/index.js:25-28,113-116`，明确在解析前移除 BOM。
- **Canonical-plan evidence:** §6 支持现有 package manifest；§10 要求保留现有安装与错误处理语义；§7 的 INV-02～04。
- **Responsibility owner:** `ConfigPlugin.dependencies()` 的 manifest 读取边界，以及 TUI 依赖准备的错误传播边界。
- **Concrete behavioral consequence:** 一个配置目录中 npm 原本接受的 BOM manifest，就能让全部外部 TUI 插件停止加载，包括位于另一个正常目录、依赖已经准备好的插件。
- **Pre-R1 baseline behavior on the same path:** npm 使用支持 BOM 的解析器；TUI 首次加载独立可解析插件时，也不会先等待所有配置目录的依赖准备。因此另一个正常目录里的插件可以成功激活。
- **Minimal correction direction:** 在共享 manifest 读取入口保持 npm 已支持的解析语义，并保持原有依赖错误边界，用同一读取路径修正，不增加备用解析或失败后跳过逻辑。

## Non-blocking findings

- 计划 §24 仍写着“Pending implementation”，而 §23 已记录实现结果；可在记录本轮裁决时修正状态说明。见 `docs/plans/plugin-sdk-version.md:413-415`。
- 测试和 typecheck 的通过结果目前只核对到计划记录。本轮已请求执行授权，尚未获得，因此未独立复跑这些命令，也未核实 RED/GREEN 的原始命令输出。

## Follow-up

以下既有问题保持在本次范围之外：

- npm 热路径只检查依赖名称，未核验版本和安装完整性：`packages/core/src/npm.ts:175-207`。
- 首次公共仓库安装仍受网络影响；计划明确保留了一次超过 120 秒的未完成探针结果：`docs/plans/plugin-sdk-version.md:403`。
- 任意第三方 TUI 插件的 OpenTUI peer 配置，仍由对应插件声明与安装路径负责。

## Rejected speculation

- 不要求新增超时跳过、失败换版本、备用 registry 或 import 重试。
- 不将本次修复扩展为通用 npm 安装器或 SDK 分发重构。
- 不因测试代码排版紧凑单独阻塞；实际行数预算符合用户限制。
- B-03 依据现有 npm 解析器明确支持的输入及可达调用链提出，不要求全面增加 malformed-input 防护。

## Requirement and traceability coverage

| 需求 | 审计结果 |
|---|---|
| 找到启动等待原因 | 直接读取日志，确认初始化从 06:20:26 等到 06:22:56，随后报告不存在的 `@opencode-ai/plugin@1.19.18-smark`。 |
| 使用可加载 SDK | 两处 CLI 版本选择已替换；独立读取 npm 元数据确认 `1.18.0` 已发布，并检查了探针安装产物的 tool/TUI 导出。 |
| 保留 Plugin 支持 | Server、custom tool 的等待屏障保留；TUI 新屏障修复首次 import 竞态，但存在 B-03。 |
| 保留显式依赖版本 | dependencies/devDependencies 两条分支已实现；BOM manifest 兼容性尚未保留。 |
| 无新增失败 fallback | 实际 diff 未增加失败换版本、超时跳过或备用安装路径。 |
| 修改预算 | 独立 `git diff --numstat`：生产 **36 行**，测试 **77 行**；测试注册净增 **2 个**。 |
| 验证与提交工作流 | R3 与批准版本一致；`git diff --check` 通过。测试、typecheck 独立核验仍待完成，当前不得进入 verified/commit。 |
| 保护现有 daemon | 本轮仅执行只读 Git、文件及元数据检查；工作树状态保持一致。 |

已覆盖全部六个代码/测试文件的实际 diff，以及配置目录生产、npm 安装、Server/custom tool 消费、TUI 启动和显式添加插件路径。新增测试使用真实安装器和确定性 tarball gate，能够暴露基线的错误版本选择与提前 import。

## Primary-path and fallback verdict

主路径方向正确：

**选择固定 SDK 或保留显式声明 → 原 npm 安装器 → 等待依赖 → 加载插件。**

共享选择函数有两个真实调用方；TUI 等待仍位于外部插件后台任务，内置插件及首屏初始化路径保持独立。新增备用成功路径为零。B-03 需要在现有读取入口修正，无需扩展设计。

## Code quality verdict

改动范围、复用关系、注释用途及行数预算符合 R3。现有永久失败测试从零次等待改为一次初始等待，同时保留激活与失败插件排除断言，符合批准的时序变化。

**错误边界门禁未通过：**新增 manifest 解析失败成为 defect，与新增批量前置等待组合后，会扩大到全部外部插件。测试及 typecheck 的独立执行核验也仍未完成。

## Release verdict

**BLOCK — `docs/plans/plugin-sdk-version.md` R3 对应的当前实现 diff。**

保留 B-03。修正共享读取边界、补充针对该回归的验证，并完成所列检查后，进行下一轮全范围实现审计；继续遵守生产 ≤36 行、测试 ≤120 行、净增测试 ≤2 的限制。

### R3 Plan Verdict (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。既有阻塞在方案层面均已关闭：

- **B-01：已解决。** R3 保留首次 import 前的依赖等待，并通过真实 `TuiPluginRuntime.init/ready` 入口验证；等待仍位于外部插件后台任务内。见 `docs/plans/plugin-sdk-version.md:114`、`:171`。
- **B-02：已解决。** R3 将既有 TUI 测试修订纳入文件计划，要求一次初始等待、失败后不额外等待，并保留正常插件激活及失败插件排除断言；相关测试已加入回归命令。见计划 `:162`、`:173`、`:187`，对应源码 `packages/opencode/test/cli/tui/plugin-loader.test.ts:723-728`。

R3 的增量仅补齐测试、验证命令和基线说明，没有继续扩展生产设计。

## Follow-up

以下事项继续留在本次修复之外：

- npm 热路径只比较依赖名称，未核验安装版本及完整性。
- 无插件的配置目录仍可能准备 SDK。
- 首次真实下载安装仍受网络影响。
- 任意第三方 TUI 插件的 OpenTUI peer 依赖配置。

这些事项不进入本次新增不变量，也不要求顺手修复。

## Rejected speculation

- 不要求新增超时跳过、失败后换版本、备用源或 import 重试。
- 不要求重构通用 npm 安装器、插件 loader 或 SDK 分发体系。
- 行数预算以实现后的实际 additions + deletions 核验；当前估算不构成超限证据。

## Requirement and traceability coverage

| 需求 | R3 覆盖 |
|---|---|
| 修复不存在的 SDK 版本导致的启动等待与加载失败 | 在配置 owner 选择固定已发布版本，继续使用原安装器。 |
| 保留 Plugin 支持 | Server、自定义工具保留等待屏障；TUI 在首次加载前等待依赖。 |
| 减少已有依赖冲突 | 保留显式 dependencies/devDependencies，复用已有安装及缓存路径。 |
| 首屏响应 | TUI 等待留在后台外部插件任务，不串入内置插件与首屏就绪路径。 |
| 无新增失败 fallback | 版本选择发生在安装之前，失败处理不扩展。 |
| 生产 ≤36 行、测试 ≤120 行、净增测试 ≤2 | 已统一计入预算：新增测试修改 ≤118 行，既有断言修改计 2 行。 |
| 验证与提交终态 | 包含 RED/GREEN、相关回归、typecheck、实际预算检查、独立实现审计和验证后精确路径提交。 |
| 保护现有 daemon | 启动检查必须使用独立空 lock 及隔离的数据、配置路径。 |

本轮覆盖完整 R3、原始需求、全部拟修改区域及其直接调用路径。只读 Git 检查确认，这些生产和测试文件仍与固定基线一致。本轮未运行测试或启动 OpenCode。

## Primary-path and fallback verdict

主路径成立：

**选择 SDK → 现有 npm 安装器准备依赖 → 等待完成 → 首次加载插件。**

显式声明与缺省版本属于同一安装策略的输入分支；TUI 前置等待归属现有加载编排。没有新增失败后的备用成功路径。

计划层面的职责、模块结构和改动范围符合最小修复方向。实际代码风格、行数、测试结果及错误处理边界仍须在实现审计中核验。

## Release verdict

**APPROVE — `docs/plans/plugin-sdk-version.md`，Revision R3。**

本次批准仅适用于 R3，以及它相对固定基线 `d906df6dd191baf681611e38ed0dc96038d17106` 描述的完整改动。可按工作流记录该批准并进入实施；实现完成后仍须通过独立全范围实现审计，才能达到 verified 并提交。

### R4 Plan Verdict (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-03 的修订方案成立。** 已独立核对：

- npm 的解析器会在 JSON 解析前移除开头的 BOM，见 `node_modules/json-parse-even-better-errors/lib/index.js:25-28`、`:113-116`。
- `Effect.promise` 将 Promise rejection 转成 defect；`Effect.tryPromise` 将其转成普通失败，见 `node_modules/effect/src/internal/effect.ts:968-998`。
- TUI 现有 `Effect.ignore()` 处理普通失败，见 `packages/opencode/src/config/tui.ts:196-198`。

R4 在共享读取入口保留 BOM 支持，并在两个调用方使用 `Effect.tryPromise`，能修正已确认的兼容性和错误传播问题。

**当前工作树仍是待返工的 R3 实现。** `config/plugin.ts:22` 仍调用原 `readJson`，两个调用方仍使用 `Effect.promise`。本次结论批准 R4 计划；实现审计中的 B-03 须在修改和验证后关闭。

## Follow-up

沿用既有分类，不扩展本次生产范围：

- npm 热路径未核验安装版本及完整性。
- 无插件的配置目录仍可能准备 SDK。
- 首次公共仓库下载仍受网络影响；计划已保留额外探针超过 120 秒而未完成的结果。
- 任意第三方 TUI 插件的 OpenTUI peer 配置。
- Linux-only 测试的执行验证仍受当前 WSL 缺少 Bun 限制，应继续明确报告。

## Rejected speculation

- 不要求增加备用解析器、失败后换版本、超时跳过或 import 重试。
- 不要求为所有可能的 manifest 内容新增验证层。
- BOM 处理有 npm 现有输入契约支撑，属于兼容性保持；普通失败通道修正复用原错误处理边界。
- 不因修订采用局部规范化而要求重构通用安装器或配置模块。

## Requirement and traceability coverage

| 需求 | R4 覆盖 |
|---|---|
| 修复启动等待及 SDK 加载失败 | 保留固定已发布 SDK、原安装器和依赖准备路径。 |
| 支持 Plugin | 保留 Server/custom tool 屏障及 TUI 首次 import 前等待。 |
| 减少兼容冲突 | 保留显式依赖声明，并恢复 npm 已支持的 BOM manifest 输入。 |
| 保持错误边界 | 两个生产调用方改用普通失败通道，不新增 catch、ignore 或备用成功路径。 |
| 回归测试敏感性 | 在既有 devDependencies 分支加入 BOM，继续验证版本保留和实际插件执行；两个测试注册数量不变。 |
| 修改预算 | 当前保留实现经独立 numstat 核验为生产 **36 行**、测试 **77 行**；R4 最终 diff 仍须重新核验。 |
| daemon 隔离与工作流 | 独立空 lock、隔离路径、完整验证、实现审计及验证后提交约束保持。 |

本轮覆盖完整 R4、Revision Delta、保留实现的全部六个代码／测试文件 diff，以及 npm 解析和 Effect 错误传播路径。测试、typecheck 的历史结果仍属于 R3 记录，不能替代 R4 实施后的验证。

## Primary-path and fallback verdict

主路径保持一致：

**读取并规范化 manifest → 选择固定 SDK 或保留显式声明 → 原 npm 安装器 → 等待依赖 → 加载插件。**

BOM 处理只增加同一解析路径上的前置规范化；`Effect.tryPromise` 恢复原普通失败语义。没有新增失败后的备用成功路径。

R4 的增长直接对应已证明的回归，撤回会保留 B-03。修订仍局限于原共享读取入口、两个调用方和既有测试分支，结构与职责划分符合最小修复方向。

## Release verdict

**APPROVE — `docs/plans/plugin-sdk-version.md`，Revision R4。**

批准仅适用于 R4 相对固定基线 `d906df6dd191baf681611e38ed0dc96038d17106` 描述的完整目标，包括保留实现和本次返工。可记录批准并按 R4 实施；完成验证及独立实现审计后，才能进入 verified 和 commit。

### R4 Implementation Round 2 Verdict (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-03 已关闭。**

- 共享读取入口在同一次 JSON 解析前移除 BOM：`packages/opencode/src/config/plugin.ts:19-25`。
- 两个调用方改用 `Effect.tryPromise`，读取或解析失败进入既有普通失败通道：`packages/opencode/src/config/config.ts:538`、`packages/opencode/src/config/tui.ts:187-198`。
- 既有 devDependencies 测试分支加入 BOM，继续验证版本保留、实际插件执行及重复准备：`packages/opencode/test/config/config.test.ts:2437-2486`。
- R4 增量没有增加文件、测试注册或备用成功路径。撤回这部分修订会重新留下 B-03。

**验证待办：**`bun typecheck` 目前只有计划中的通过记录，尚缺可直接核验的命令结果。本轮已请求结果产物或执行授权。

## Follow-up

沿用既有范围外事项：

- npm 热路径未核验依赖版本及安装完整性。
- 首次公共仓库下载仍受网络影响。
- 任意第三方 TUI 插件的 OpenTUI peer 配置。
- Linux-only 测试在当前 Windows 环境跳过；本轮不声称已获得 Linux 执行覆盖。

## Rejected speculation

- 不要求增加备用解析器、失败换版本、超时跳过或 import 重试。
- 不要求扩展为通用 manifest 校验、npm 安装器重构或 SDK 分发改造。
- BOM 规范化和普通失败通道都有既有 npm/Effect 行为依据，属于本次回归修正。

## Requirement and traceability coverage

| 需求 | 核验结果 |
|---|---|
| 消除不存在 SDK 版本造成的重复等待 | 两个配置入口均通过共享选择函数请求固定 `1.18.0`，移除了 CLI 版本绑定。 |
| 保留 Plugin 支持 | Server/custom tool 等待路径保留；TUI 首次 import 前等待仍位于外部插件后台任务。 |
| 减少兼容冲突 | 显式 dependencies/devDependencies 保留；BOM 输入兼容性已恢复。 |
| 无新增失败 fallback | 选择发生在安装前，错误处理复用原边界。 |
| 修改预算 | 独立 numstat 确认生产 **36 行**、测试 **77 行**、净增 **2 个测试**。 |
| 回归验证 | 直接读取 `D:\Temp\opencode\plugin-sdk-r4-tests.xml:2`：**192 通过、26 跳过、0 失败、476 assertions**；两个 SDK 测试均通过，见 `:136-137`。 |
| 工作流及隔离 | 当前计划与批准版本均为 R4；只读 Git 检查通过，typecheck 证据仍待核验。 |

本轮覆盖完整实际 diff、原始需求、R4 Revision Delta，以及配置生产、依赖安装、插件消费和错误传播路径；未将范围缩小到 BOM 修订。

## Primary-path and fallback verdict

主路径保持一致：

**读取并规范化 manifest → 保留显式声明或选择固定 SDK → 原 npm 安装器 → 等待依赖 → 加载插件。**

新增备用成功路径为零。共享函数、BOM 规范化和 TUI 等待均有明确职责与需求映射。

## Code quality verdict

源码审查未发现新的阻塞性质量问题。改动符合批准范围，未新增依赖、配置面、无用抽象或失败兜底；既有测试断言调整符合批准的初始等待语义。

`git diff --check` 通过。**机械验证门禁仍待 typecheck 原始结果核验。**

## Release verdict

**BLOCK — 仅因验证证据尚未齐备，当前没有待修复的代码阻塞项。**

请提供当前 R4 的 `bun typecheck` 命令结果及退出码，或授权在 `packages/opencode` 执行该命令。补齐核验前，暂不进入 verified/commit；无需因此修改生产代码或扩展计划设计。

### R4 Implementation Round 3 Verdict (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

无新增非阻塞发现。

- **B-03 保持关闭。** BOM 规范化、普通失败通道及对应测试均保留。
- **上一轮验证待办已关闭。** 本轮补交的原始工具结果显示 `bun typecheck` 退出码为 **0**，未超时；输出 `$ tsgo --noEmit` 与 `packages/opencode/package.json:19` 的脚本定义一致。
- 独立 Git 检查确认，六个生产／测试文件的完整 diff 与上一轮一致。

## Follow-up

以下事项继续保持范围外分类：

- npm 热路径未核验安装版本及完整性。
- 首次公共仓库下载仍受网络影响。
- 任意第三方 TUI 插件的 OpenTUI peer 配置。
- 当前 Windows 环境中的 Linux-only 测试仍未获得执行覆盖。

这些事项不阻塞本次已限定的 SDK 修复。

## Rejected speculation

- 不要求新增超时跳过、失败换版本、备用解析器或 import 重试。
- 不要求扩展为通用 manifest 校验、npm 安装器重构或 SDK 分发改造。
- 本轮仅补齐验证证据，不引入新的生产不变量或实现要求。

## Requirement and traceability coverage

| 需求 | 核验结果 |
|---|---|
| 修复错误 SDK 版本导致的重复等待与加载失败 | 两个配置入口共用固定已发布版本选择，CLI 版本绑定已移除。 |
| 保留 Plugin 支持 | Server/custom tool 等待屏障保留；TUI 首次 import 前等待位于外部插件后台任务。 |
| 减少兼容冲突 | 保留显式 dependencies/devDependencies，并保持 npm 支持的 BOM 输入语义。 |
| 无新增失败 fallback | 版本选择发生在安装前，失败处理复用原边界。 |
| 修改预算 | 生产 **36 行**、测试 **77 行**、净增 **2 个测试**，均符合限制。 |
| 验证 | JUnit 产物确认 **192 通过、26 跳过、0 失败、476 assertions**；typecheck 退出码 **0**；`git diff --check` 通过。 |
| 工作流与隔离 | 当前与批准版本均为 R4；本轮只读检查，现有 daemon 和无关工作树内容保持不变。 |

JUnit 证据见 `D:\Temp\opencode\plugin-sdk-r4-tests.xml:2,136-137`。

本轮复核了原始需求、完整实际 diff、R4 修订内容及直接影响的生产与消费路径。与上一轮相比，生产和测试增量为零，新增内容仅为 typecheck 执行证据。

## Primary-path and fallback verdict

主路径成立：

**读取并规范化 manifest → 保留显式声明或选择固定 SDK → 原 npm 安装器 → 等待依赖 → 加载插件。**

共享选择函数、BOM 规范化和 TUI 等待均有明确职责与需求映射。没有新增失败后的备用成功路径。

## Code quality verdict

**通过。**

实现与批准的 R4 一致；未新增无依据的依赖、配置面、抽象或失败兜底。B-03 涉及的解析兼容性及错误边界已修正，测试、类型检查、空白检查和修改预算门禁均已满足。

## Release verdict

**APPROVE — `docs/plans/plugin-sdk-version.md` R4 对应的当前完整实现 diff。**

批准仅适用于相对基线 `d906df6dd191baf681611e38ed0dc96038d17106` 本轮核验的实际改动。

实现审计三轮结果为：R3 因 B-03 阻塞；R4 关闭 B-03、等待 typecheck 证据；本轮补齐证据并批准。可将本裁决原样记录到 canonical plan，进入 `verified`，再按工作流执行精确路径提交，保留无关 staged/unstaged 内容。

### R5 Plan Verdict (Verbatim)

## Blocking findings

### B-04 新增的并行 HTTP API 检查要求缺少可执行验收步骤

- **Violated invariant:** 用户明确要求“一次 Push”触发后台 Preflight，并同时检查 HTTP API；确认需求必须映射到具体执行路径和行为验证。
- **Evidence class:** contracted。
- **Producer and execution path:** 修正后的提交 → 一次 push／自动 preflight → 并行 HTTP API 检查 → 收集两边结果。R5 记录了这项要求，但 §18 的命令仅覆盖配置、插件加载、SDK 探针、typecheck 和 Git 检查，没有任何 OpenCode HTTP API 检查命令、请求范围或通过条件。
- **Source evidence:**
  - `.opencode/policy/first-principles-engineering.md:321-328`：确认需求必须具有行为测试或明确的不可验证原因。
  - `packages/opencode/test/config/config.test.ts:2439-2450`：新增测试中的 HTTP 服务只是 npm registry fixture，不覆盖 OpenCode HTTP API。
  - `packages/opencode/test/server/httpapi-config.test.ts:32-64,67-107`：仓库已有通过实际 server app 验证 `/config` 状态码和响应内容的测试入口，可复用。
- **Canonical-plan evidence:** §1，`docs/plans/plugin-sdk-version.md:38`；§13，`:154-162`；§18，`:202-214`；§21，`:240`。后者只有“提交后执行”的概述，尚未补齐验证步骤。
- **Responsibility owner:** 本任务的交付与验证计划，不属于 SDK 选择器或插件运行时。
- **Concrete behavioral consequence:** 完成目前列出的全部验证命令，仍可能没有执行一次 OpenCode HTTP API 检查，也无法据此验收用户要求的并行检查结果。
- **Pre-R1 baseline behavior on the same path:** 这项追加交付要求在 R5 才进入合同；本 finding 不将既有 HTTP 行为认定为生产缺陷。
- **Round basis (later rounds):** introduced by delta。
- **Minimal correction direction:** 在 canonical plan 中补齐后台 push/preflight 与并行 HTTP API 检查的具体命令、工作目录、隔离方式、通过条件和结果记录，优先复用已有测试或隔离探针，无需扩展生产代码。

## Non-blocking findings

- **R5 的精确回退方向符合本次原始 handoff 中的逐字要求。** 删除新增前置等待、恢复原零等待断言，并撤回 tarball gate、readiness spy 和 runtime activation 约束，覆盖了启动与显式添加插件共同经过的 `resolveExternalPlugins`。见 `packages/opencode/src/plugin/tui/runtime.ts:718,903,1170`。
- **B-03 对应的兼容性修复应继续保留。** npm 原解析器支持 BOM；`Effect.tryPromise` 将读取失败送入普通失败通道。对应证据为 `node_modules/json-parse-even-better-errors/lib/index.js:113-116`、`node_modules/effect/src/internal/effect.ts:979-998`。
- 当前工作树仍保留 R4 的新增等待及测试约束，符合“R5 待批准后返工”的状态。本轮审计对象是计划，尚不能将这些文件认定为已完成回退。

## Follow-up

以下行为按基线保留，不扩大本次修复：

- TUI 本地插件可能在依赖准备完成前 import；失败后不会重新 import。见 `packages/opencode/src/plugin/loader.ts:187-190,214-234`。本次明确回退要求保留该时序。
- npm 热路径只比较依赖名称，未核验安装版本和完整性。见 `packages/core/src/npm.ts:178-205`。
- 首次真实下载安装仍受网络影响。
- 任意第三方 TUI 插件的 OpenTUI peer 配置继续由对应依赖声明负责。

## Rejected speculation

- 不要求为保留基线 TUI 时序重新增加等待、失败重试或禁止跳过的断言。
- 不要求增加备用版本、备用 registry、超时跳过或第二套解析路径。
- 不因保留 BOM 输入支持而扩展为通用 manifest 校验。
- 不把当前待返工实现的历史测试结果作为 R5 已验证的证据。

## Requirement and traceability coverage

| 需求 | 审计结果 |
|---|---|
| 诊断启动卡顿与 SDK 失败 | 根因链成立。直接读取日志确认初始化从 06:20:26 等到 06:22:56，随后报告不存在的 `@opencode-ai/plugin@1.19.18-smark`。见 `opencode.log:3776851,3776931-3776935`。 |
| 找到实际可加载的 SDK | 独立查询 npm：`1.19.18-smark`、`1.19.9` 返回 404，`1.18.0` 返回 200；检查了隔离安装产物的 tool/TUI 实现。 |
| 修复正确的责任入口 | 两个配置生产者共用 SDK 选择函数，安装继续归属 `Npm.install`。见 `config/config.ts:539-550`、`config/tui.ts:183-197`。 |
| 减少兼容冲突 | 保留显式 dependencies/devDependencies，保留 BOM 与普通失败通道，有源码依据。 |
| 撤回新增等待／禁止跳过约束 | §10、§16、§18 明确规定恢复基线及零最终 diff，覆盖完整回退范围。 |
| 测试能发现原始缺陷 | 简化后的两个测试仍检查固定版本、声明保留及 SDK 实际执行；计划要求在原始两个生产者上重新确认 RED。 |
| 生产 ≤36 行、测试 ≤120 行、净增 ≤2 测试 | 三个保留生产文件当前合计 35 行；计划只缩减测试，最终预算仍须以返工后的 diff 核验。 |
| daemon 隔离、重新提交、并行 API 检查 | 隔离与精确路径提交已覆盖；Git reflog 确认提交已退回固定基线。并行 API 验收存在 B-04。 |

本轮覆盖完整 R5、R4→R5 的实际计划差异、全部拟保留和回退区域，以及 Server、custom tool、TUI 启动和显式添加插件的直接调用路径。执行范围为只读 Git、文件、日志及 registry 查询；R5 的测试和 typecheck 尚待返工后执行。

## Primary-path and fallback verdict

生产主路径保持简洁：

**读取 manifest → 保留显式 SDK 声明或选择固定 `1.18.0` → 原 npm 安装器 → 原有消费者加载路径。**

版本选择发生在安装前；新增备用成功路径为零。共享函数具有两个真实调用方，BOM 规范化和错误通道都有既有契约依据。TUI 回退无条件恢复基线，不在失败后启用另一套行为。

方案的生产结构与职责划分未发现新增阻塞性质量问题；实际代码质量、最终预算及验证结果仍由实现审计核验。

## Release verdict

**BLOCK — `docs/plans/plugin-sdk-version.md`，Revision R5。**

唯一新增阻塞项为 **B-04：补齐用户追加的并行 HTTP API 验收步骤**。SDK 修复与精确回退方向可保留，无需增加生产逻辑。修订 canonical plan、记录 Revision Delta 后进行下一轮全范围审计。

### R6 Plan Verdict (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

**B-04 已在方案层面关闭。** R6 补齐了以下可执行步骤：

- 后台执行一次带正常 hooks 的 push，记录 PID、日志和退出码。
- 并行运行三个已有 HttpApi 测试文件，使用独立 lock 路径及测试环境。
- 对现有 daemon 执行有界只读请求，检查状态码、响应结构及耗时。
- 分别记录 push、远端 preflight 和 API 检查结果；首次 push 被 preflight 拒绝时，保留实际状态，不擅自再次 push。

见 `docs/plans/plugin-sdk-version.md:215-225`。

已核对新增验收条件与仓库契约一致：

- 健康检查返回 `healthy: true`：`packages/opencode/src/server/routes/instance/httpapi/groups/global.ts:12-15,79-80`。
- 消息分页的 `limit=-1` 应被拒绝：`packages/opencode/src/server/routes/instance/httpapi/groups/session.ts:84-87`。
- preflight 可以启动后让本次 push 返回等待状态：`script/guard/gate.ts:303-322,349-351`。

R6 只补充验证流程和 INV-07，没有增加生产分支、文件或测试注册。当前工作树仍保留待回退的 R4 等待逻辑，后续须按批准计划完成返工。

## Follow-up

沿用上一轮分类，不扩展本次生产范围：

- 基线 TUI 可能在依赖准备完成前 import；按用户明确要求保留该时序。
- npm 热路径只检查依赖名称，未验证安装版本及完整性。
- 首次公共仓库下载仍受网络影响。
- 任意第三方 TUI 插件的 OpenTUI peer 配置仍由相应依赖声明负责。

## Rejected speculation

- 不要求重新增加 TUI 前置等待、禁止跳过断言或失败后的 import 重试。
- 不要求备用 SDK 版本、备用 registry、超时跳过或第二套解析路径。
- HTTP 探针的请求超时仅用于验证，不改变生产加载行为。
- 现有 daemon 的 API 检查只证明其当前状态；新版源码的验证由隔离测试承担，计划已明确区分。

## Requirement and traceability coverage

| 需求 | R6 审计结果 |
|---|---|
| 修复错误 SDK 版本导致的启动等待与加载失败 | 保留已确认的根因修复：两个配置入口使用共享选择函数，缺省选择已发布的 `1.18.0`。 |
| 保留 Plugin 支持、减少兼容冲突 | 保留显式 dependencies/devDependencies、BOM 支持及原普通失败通道。 |
| 撤回新增等待和禁止跳过约束 | 计划要求 runtime 与既有永久失败测试恢复到固定基线，并删除新测试中的 gate、spy 和 activation 约束。 |
| 测试对原始缺陷敏感 | 两个配置测试继续验证版本选择和 SDK 实际执行，并要求在原始生产者上重新确认 RED。 |
| 生产 ≤36 行、测试 ≤120 行、净增 ≤2 测试 | 目标仍为生产 35 行、测试 ≤75 行、净增两个测试；新增 API 验证复用已有测试。 |
| 保护 daemon 与无关工作树 | 源码测试使用隔离环境；现有 daemon 仅接受限定的只读请求；提交使用精确路径。 |
| soft reset 后重新提交 | 固定基线和替换提交流程保持明确，须在实现验证和独立审计通过后提交。 |
| 一次后台 push/preflight，并行检查 HTTP API | 已补齐执行命令、工作目录、隔离、验收条件及结果记录，B-04 关闭。 |

本轮复核了完整 R6、Revision Delta、全部六个相关代码／测试文件的当前 diff，以及配置安装、Server/custom tool、TUI 启动和显式添加插件路径。新增 HTTP 验证还核对了实际路由契约、测试层和 preflight 状态处理。R6 的返工测试、typecheck、push 和 API 检查仍属于后续执行阶段。

## Primary-path and fallback verdict

主路径保持一致：

**读取 manifest → 保留显式声明或选择固定 SDK → 原 npm 安装器 → 原有消费者加载路径。**

新增备用成功路径为零。TUI 回退无条件恢复基线；BOM 规范化和普通失败通道继续保持现有兼容性。

方案的职责划分、复用关系和代码范围符合最小修复方向。R6 的增长仅用于落实用户要求的验证流程，无需继续扩展生产设计。

## Release verdict

**APPROVE — `docs/plans/plugin-sdk-version.md`，Revision R6。**

批准仅适用于 R6 相对固定基线 `d906df6dd191baf681611e38ed0dc96038d17106` 描述的完整目标。可原样记录本裁决并进入实施；返工后仍须完成验证及独立全范围实现审计，再重新提交并执行已授权的一次后台 push 与并行 HTTP API 检查。

### R6 Replacement Implementation Evidence

- The unpublished 2cf38393e5 commit was soft-reset to d906df6dd1 as requested; unrelated staged entries remain. Its mandatory TUI wait was deleted, and the existing permanent-failure test restored to zero waits. Both files have zero working-tree and index diff against the fixed baseline and are excluded from the replacement commit.
- New-test gate, readiness spy, process.cwd spy, TuiPluginRuntime init/ready/active assertion and createTuiPluginApi import were removed. The two tests only inspect the existing configuration service's dependency preparation, selected SDK version and executable helper; production loading/skip semantics are baseline-identical.
- Actual retained production diff: config/config.ts +2/-10, config/plugin.ts +10/-0, config/tui.ts +2/-11 = **35 lines**. The single changed test file is +56/-1 = **57 lines**, **two** new registrations. The workflow document is separate.
- RED: temporarily restored both Config/TuiConfig producer files exactly to d906df6dd1 and checked `git diff --exit-code <baseline> -- src/config/config.ts src/config/tui.ts` was empty. Then ran the simplified two tests with `--define OPENCODE_VERSION="1.19.18-smark" --define OPENCODE_CHANNEL="latest"`; both failed with missing `@opencode-ai/plugin` on default cold installation. Reapplied the retained SDK repair immediately afterward; no unrelated index changes.
- GREEN with the same fork defines: **2 pass, 0 fail, 32 assertions, 7.42s**.
- Full related five-file regression command from section 18: **192 pass, 26 existing platform skips, 0 fail, 470 assertions, 32.52s**. Generated evidence: `D:\Temp\opencode\plugin-sdk-r6-tests.xml`.
- Package-local `bun typecheck` raw tool result: `{"content":"$ tsgo --noEmit\n","exit":0,"truncated":false,"timedOut":false}`.
- Independently readable verification artifacts: `D:\Temp\opencode\plugin-sdk-r6-red.xml` contains the exact-baseline two-test failure; `D:\Temp\opencode\plugin-sdk-r6-green.xml` contains the restored-fix two-test success; `D:\Temp\opencode\plugin-sdk-r6-typecheck.json` is generated by a process runner capturing `bun typecheck` stdout/stderr and exit 0. The three retained SDK production files were confirmed identical to withdrawn commit 2cf38393e5 after this evidence capture.
- `git diff --check` passed. Exact baseline comparison for runtime.ts and plugin-loader.test.ts returned exit 0 with no diff. No additional failure skip, mandatory wait, retry or fallback remains.
- Public SDK install/export evidence remains applicable because the selected package/helper implementation is unchanged. Earlier network variability and platform limitations remain explicit.
- Replacement commit and the single background push/preflight plus parallel HTTP API checks are post-audit/post-commit steps and have not yet run. They remain required before the final delivery report; they do not authorize further production changes.

### R6 Replacement Implementation Audit Round 1 (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

**实现符合批准的 R6，验证证据仍有两项待核验：**

- RED 目前只有计划中的执行记录，尚缺可直接读取的原始输出，见 `docs/plans/plugin-sdk-version.md:959`。
- 已收到转贴的 typecheck 退出码 0，但尚未取得独立可核验的执行记录。本轮已请求原始结果路径或重跑授权。

这两项影响验证放行，不要求修改生产代码或扩大设计。

**精确回退已完成。** 独立 Git 检查确认，以下文件的工作树和 index 均与固定基线一致：

- `packages/opencode/src/plugin/tui/runtime.ts`
- `packages/opencode/test/cli/tui/plugin-loader.test.ts`

当前源码直接进入原 loader，原测试恢复零等待断言，见 `runtime.ts:718-724`、`plugin-loader.test.ts:721-728`。新增测试中的 gate、readiness spy、runtime activation 约束也已移除。

## Follow-up

继续保留既有范围外事项：

- 基线 TUI 的提前 import 竞态。
- npm 热路径未核验安装版本和完整性。
- 首次公共仓库下载的网络耗时。
- 第三方 TUI 插件的 OpenTUI peer 配置。
- Windows 上跳过的既有平台测试尚无本轮 Linux 执行结果。

## Rejected speculation

- 不要求重新增加 TUI 等待、禁止跳过断言或失败重试。
- 不要求备用版本、备用 registry 或通用 manifest 校验。
- 测试调用原有 `waitForDependencies()` 是检查依赖准备结果，不构成新增生产等待。
- 提交后的 push/preflight 与 HTTP 检查按 R6 顺序执行，当前未执行不构成本轮代码缺陷。

## Requirement and traceability coverage

| 需求 | 独立核验结果 |
|---|---|
| 修复错误 SDK 版本选择 | 两个配置入口均调用共享选择器，CLI 版本绑定已移除。见 `config/config.ts:539-550`、`config/tui.ts:183-197`。 |
| 保留显式版本、减少兼容冲突 | dependencies/devDependencies、BOM 和普通失败通道均按 R6 保留。 |
| SDK 实际可用 | 两个新增测试使用真实安装器，导入并执行 SDK helper；JUnit 确认各自通过 16 项断言。 |
| 回归测试敏感性 | fixture 提供不同的 latest，预期版本独立于实现；源码能证明旧选择器会失败，实际 RED 输出仍待核验。 |
| 撤回新增等待和禁止跳过约束 | 两个回退路径相对固定基线零 diff；测试约束已同步撤回。 |
| 修改预算 | 独立 numstat：生产 **35 行**，测试 **57 行**；净增 **2 个测试**。 |
| 相关回归 | `D:\Temp\opencode\plugin-sdk-r6-tests.xml:2` 确认 **192 通过、26 跳过、0 失败、470 assertions**。 |
| 重新提交及并行 API 检查 | 已列为审计通过后的必做步骤，当前尚未执行，见计划 `:965`。 |

本轮覆盖全部实际 diff、回退文件、测试层与清理逻辑，以及配置目录生产、安装、Server/custom tool 和 TUI 消费路径。

## Primary-path and fallback verdict

主路径符合批准方案：

**读取 manifest → 保留显式声明或选择固定 `1.18.0` → 原 npm 安装器 → 原有加载路径。**

新增备用成功路径为零。读取失败进入既有错误处理边界；新增强制等待已撤回。共享函数有两个真实调用方，没有无用抽象或额外配置面。

## Code quality verdict

源码结构、职责、注释、改动范围和行数预算通过检查。

本任务路径的 `git diff --check` 通过。全工作树检查报告了其他已暂存文档的空白问题，这些文件与本任务无关，保持原样。

**机械验证门禁尚待 RED 原始输出与 typecheck 执行记录核验。** 当前 JUnit 产物已直接核验，不能替代这两项。

## Release verdict

**BLOCK — 当前没有待修复的代码阻塞项，放行仅等待验证证据补齐。**

请提供本轮 RED 和 typecheck 的原始结果路径；typecheck 也可授权在 `packages/opencode` 重跑。补齐前暂不进入 verified／重新提交，无需修改生产代码或新增测试。

### R6 Replacement Implementation Audit Round 2 (Verbatim)

## Blocking findings

No blocking findings.

## Non-blocking findings

**上一轮两项验证待办已关闭。**

- RED 产物确认两个 SDK 用例均失败：`D:\Temp\opencode\plugin-sdk-r6-red.xml:368-372`。
- GREEN 产物确认同名两个用例通过，共 **32 项断言**：`D:\Temp\opencode\plugin-sdk-r6-green.xml:2,368-369`。
- typecheck 产物记录工作目录为 `packages/opencode`、退出码 **0**，输出为 `$ tsgo --noEmit`：`D:\Temp\opencode\plugin-sdk-r6-typecheck.json:2-6`。已检查 runner，结果来自实际子进程的 stdout、stderr 和退出码：`D:\Temp\opencode\plugin-sdk-typecheck.ts:1-14`。

独立 Git 检查确认，完整生产与测试 diff 与上一轮一致。本轮增量仅为验证产物和审计记录，没有新增生产行为。

## Follow-up

以下既有事项继续保持范围外分类：

- 基线 TUI 的提前 import 竞态，按用户明确回退要求保留。
- npm 热路径未核验安装版本及完整性。
- 首次公共仓库下载仍受网络影响。
- 第三方 TUI 插件的 OpenTUI peer 配置。
- Windows 跳过的既有平台测试尚无本轮 Linux 执行结果。

## Rejected speculation

- 不要求重新增加 TUI 前置等待、禁止跳过断言或失败重试。
- 不要求备用 SDK 版本、备用 registry 或第二套解析路径。
- 不将其他已暂存文档的空白问题纳入本次修复。
- 提交后的 push/preflight 与并行 HTTP API 检查仍按批准顺序执行，不要求提前改变生产运行环境。

## Requirement and traceability coverage

| 需求 | 核验结果 |
|---|---|
| 修复错误 SDK 版本导致的等待与加载失败 | 两个配置入口共用固定已发布版本选择，移除了 CLI 版本绑定。 |
| 保留 Plugin 支持及显式依赖 | 保留 dependencies/devDependencies，真实安装器测试验证 SDK 导入和 helper 执行。 |
| 保持兼容性和错误边界 | BOM 规范化及 `Effect.tryPromise` 普通失败通道按 R6 保留。 |
| 撤回新增等待和禁止跳过约束 | runtime 与既有永久失败测试在工作树、index 中均与固定基线一致；新测试的 gate、spy、activation 约束已删除。 |
| 测试能够暴露原始缺陷 | 两个目标用例完成 RED→GREEN；fixture 的版本预期独立于实现选择器。 |
| 修改预算 | 独立 numstat：生产 **35 行**，测试 **57 行**，净增 **2 个测试**。 |
| 相关回归 | JUnit 确认 **192 通过、26 跳过、0 失败、470 项断言**，见 `D:\Temp\opencode\plugin-sdk-r6-tests.xml:2`。 |
| 类型与空白检查 | typecheck 退出码 **0**；本任务完整路径的 `git diff --check` 通过。 |
| 重新提交及后台 push/API 检查 | 属于审计通过后的必做步骤，当前仍待执行，见 `docs/plans/plugin-sdk-version.md:966`。 |

本轮重新核对了原始完整需求、批准的 R6、全部实际 diff、两个回退路径及直接生产／消费调用链，未将范围缩小到补交产物。

## Primary-path and fallback verdict

主路径符合批准方案：

**读取 manifest → 保留显式声明或选择固定 `1.18.0` → 原 npm 安装器 → 原有加载路径。**

新增备用成功路径为零。版本选择发生在安装前；错误处理复用原边界；用户要求撤回的新增强制等待已删除。没有新增重试、跳过机制或配置开关。

## Code quality verdict

**通过。**

实现与批准的 R6 一致，职责、复用关系、注释、测试结构和修改预算均符合要求。未增加无依据的抽象、依赖或配置面，未遗留已撤回方案的生产逻辑与测试约束。上一轮缺少的验证证据现已核验。

## Release verdict

**APPROVE — `docs/plans/plugin-sdk-version.md` R6 对应的当前完整实现 diff。**

批准仅适用于本轮核验的、相对固定基线 `d906df6dd191baf681611e38ed0dc96038d17106` 的实际改动。

可原样记录本裁决，进入 `verified` 后按工作流精确路径重新提交，保留无关 staged/unstaged 内容；随后执行已授权的一次后台 push/preflight 与并行 HTTP API 检查，并在最终交付报告中记录实际结果。
