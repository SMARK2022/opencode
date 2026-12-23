# Canonical Implementation Plan: Bun bytecode release build alignment

> Status: verified
> Revision: R1
> Approved revision: R1
> Audit mode: full-scope
> Requirement source: user request, 2026-12-24
> Implementation allowed: no further material changes without revision or rework
> Last updated: 2026-12-24

Fixed pre-R1 baseline: `a0bcc038326daf8ff9cd586ed35400a779a467f4` (`origin/dev1-smark`). This is the sole implementation specification.

## 1. Verbatim Requirement

> 看一下能不能帮我把这些内容去做一个相应的PR，也就是只修改这个内容，调整一下和上游去做对齐，这样的话能够让我们享有到相应的收益。请注意一点，按照Pony Tail的原则去进行，不要过度修改。按照我的理解，只需要修改一个文件即可，或者说只需要修改一个生产文件即可。那当然你也需要按照Workflow流程来走。

The preceding user message specifically identifies `Bun.build({ compile: { target: name.replace(pkg.name, "bun") as any, outfile: \`dist/${name}/bin/opencode\` } })`, compares the upstream v2.6.7 `bytecode: true` with the fork's lack of it, and asks for default alignment. Deliver a separate PR onto `dev1-smark`, unmerged. The required performance mechanism is bytecode compilation, not a promised fixed speedup.

## 2. Explicit Non-Goals

No Bun upgrade, AOT native machine code, JIT flags, new configuration, dependency or package version changes, build target changes, workflow or release policy changes, or unrelated runtime improvements. `packages/cli/script/build.ts` builds the separate `lildax` product; the quoted `opencode` executable is owned by `packages/opencode/script/build.ts`. The former is out of scope. No direct push to the base, no merge, no release upload.

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `AGENTS.md`, `packages/opencode/AGENTS.md` | Minimal cohesive change, normal build/typecheck and commit hooks; no new casts or helpers. |
| `CONTEXT.md`, `docs/adr/README.md` | Session runtime concerns unrelated to packaging mode; no ADR on compiler mode. ADR index has triage lifecycle only. |
| `.opencode/policy/first-principles-engineering.md`, `.opencode/templates/canonical-plan.md`, `.opencode/skills/first-principles-planning/SKILL.md` | Single primary path, behaviorally sensitive verification, independent approvals. The requested `tdd` skill is absent from tracked repo and installed skill inventory; use policy/template red-green slices. |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `package.json`, `packages/opencode/package.json` | Bun pinned 1.4.4, product build command `bun run script/build.ts`. | observed |
| `packages/opencode/script/build.ts`, `script/generate.ts`, `script/version-env.ts`, `../../script/src/index.ts` (package `packages/script`) | Single target loop and build config; models snapshot, version/env, native assets, existing compile and smoke path. | observed |
| `.github/workflows/build-opencode.yml` | Release product uses this same script on Linux, Windows and Darwin; workflow push only dev1-smark or manual dispatch. | contracted |
| `packages/cli/script/build.ts` | Builds distinct `lildax` executable with different output name; no modification. | observed |
| `packages/opencode/test/lib/cli-build.ts:41`, `docs/plans/linux-slow-tail-optimization.md` | Existing test-native CLI already uses ESM bytecode and Bun 1.4.4; no new runtime machinery. | observed |
| Upstream `anomalyco/opencode` tag v2.6.7 `e78283a2217c8c7501c5b45a4687ab1781f8e8c2`, `packages/cli/script/build.ts` / `package.json` | Exact `format: "esm", minify: true, bytecode: true, sourcemap: ..., splitting: true, compile: {...}`, same Bun version. Pinned source returned by GitHub. | observed |
| Local `../bytecode-evidence/{baseline,bytecode}/opencode`, `{baseline,candidate}.log`, `verify-bytecode.py` | Isolated actual production builds, payload bytecode markers and real version/voice smoke. | observed |

## 5. Current Behavior

`bun run build` / workflow → `packages/opencode/script/build.ts` selects existing target → invokes single `Bun.build` with ESM, minify, splitting, `compile` target/outfile, worker virtual resources and native file maps → standalone CLI → existing sharp/native/version/voice checks and target artifact. Baseline payload `.bun` Linux section shows 506 ordinary bundle headers and 0 bytecode headers. Plain binary still launches successfully. The upstream selects bytecode at the owning build call, and our own native test CLI already does so. Release build omits the flag. Bun generates bytecode ahead of startup and retains runtime JIT; no other performance tuning is required.

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| Default, `--single`, `--os`, `--arch`, baseline/musl variants | existing CLI build script and CI | existing filters select from `allTargets` | same `Bun.build` call for each selected target | release build script | reachable |
| Existing `--sourcemaps` and web UI inclusion | existing flags, generated assets | current compile options and file map | same build call | release build script/Bun | reachable |
| Linux x64 default native build | local command | Bun 1.4.4 via lock, existing target selection | compiler → actual opencode binary | release build script/Bun | observed |
| Cross-platform bytecode execution | standard target matrix | Bun same version, upstream same mechanism | existing platform-specific CI smoke | Bun + platform build jobs | reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | The default standalone `opencode` build produces bytecode-bearing ESM bundle payloads using upstream's native Bun option. | contracted user request; observed upstream/isolated experiment | artifact check §18 |
| INV-02 | Existing compiled CLI startup/version/help, workers, native resolution, target naming and error behavior remain intact. | contracted baseline build and observed candidate | existing build smoke/version/voice/native evidence; cross-platform CI |
| INV-03 | The scope remains one production file, one compiler option, no new alternate paths or dependencies; separate PR unmerged. | contracted user request | exact diff/normal hooks, PR verification |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | Release `Bun.build` config omits bytecode selection, so bundle emitted as ordinary JavaScript. | `packages/opencode/script/build.ts` compiler call | actual baseline .bun header check failed; isolated candidate passed. |
| INV-02 | None; preserve baseline. | Same build call and existing smoke/packaging consumers | actual candidate build and smoke succeeded. |
| INV-03 | None; scope constraint. | Git diff and PR workflow | one-option plan. |

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| Bytecode emission | Bun compiler via release build script | `bytecode: true` build option | Compiled bundle produced at this call for every target | Runtime or installer cannot add the omitted compile operation |
| Runtime JIT, packaging, native modules | current Bun runtime and build pipeline | existing supported behavior | unchanged | no competing implementation |

## 10. Single Approved Primary-Path Design

Add exactly `    bytecode: true,` directly after `minify: true,` at the existing `Bun.build` config in `packages/opencode/script/build.ts`, at the same top-level location as upstream. Keep ESM, splitting, sourcemap selection and the `compile` object intact. One production line restores the default compilation mechanic, with no conditional or recovery path.

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| Selected target variants, generated resources, signing, version/voice/sharp/native checks | current | primary-contract branch | yes, only existing | unchanged | preserve |
| Existing install retries | current | existing compatibility | yes, existing dependency provisioning | unchanged | preserve |
| New alternate path | none | forbidden fallback | no | 0% | reject |

## 12. Workaround Deletion and Replacement

Not applicable; the baseline simply omits the compiler option. No workaround is superseded.

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 | Release build → Bun standalone payload | `packages/opencode/script/build.ts`: bytecode true | ELF .bun bundle marker red/green |
| INV-02 | Existing standalone entry, virtual worker and packaging contract | no additional changes | real build and smoke, help/version behavior, native evidence; CI |
| INV-03 | PR on isolated branch | single production line plus this canonical plan | git diff, hooks, remote head/base/open/unmerged |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| Bun compiler `bytecode: true` | INV-01 | upstream pinned and baseline/candidate artifact | standalone `compile` alone lacks bytecode output; no replacement logic |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| `packages/opencode/script/build.ts` | modify | top-level compiler option | +1/-0 |
| `docs/plans/bun-bytecode-alignment.md` | add | canonical plan, audit and verification record | documentation only |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | Native compiled CLI payload has a bytecode header in ELF `.bun` section. | Actual baseline has 0, ordinary headers 506; red check exits 1. | Actual candidate build has 506 bytecode headers, ordinary 0; exit 0. | Restored compiler mode (not source-text checking). |
| 2 | Existing compiled CLI commands and workers still run. | Baseline passes; regression check, not a new failure assertion. | Build script version/voice/sharp/native evidence and help/version outputs unchanged. | Entrypoint/resources. |

No new repository test framework; verify the public artifact instead of duplicating build configuration or adding a test that greps production source. The existing smoke checks remain in the production build and CI.

## 17. Comments

None. Bun's option is self-descriptive and identical to upstream.

## 18. Verification

Plan-stage isolated native build: `bun install --frozen-lockfile` with Bun 1.4.4 completed (2389 packages). Run in `packages/opencode`, with user data rooted in writable isolated XDG directories, `OPENCODE_RELEASE` unset: `bun run script/build.ts --single --skip-install --skip-embed-web-ui --version=1.19.19-smark`. Baseline first run compiled but smoke could not create `/home/agent/.local/share/opencode` in this environment; rerun with XDG directories passed all build smoke. Temporary sibling script `.bytecode-probe.ts` copied byte-for-byte from baseline except the proposed option; same command and flags; copied binary and native evidence to `../bytecode-evidence/bytecode`, removed temporary script before audit. No tracked production/test/config files modified at plan stage. Both actual builds passed sharp smoke as applicable, version `1.19.19-smark`, voice probe marker and OpenTUI build evidence; native library SHA identical `8d97aef7cdb40c8627c38c19d241a68af1c7badf53dd91abd6d317586ce4a544`. Artifact bytes 201377968 → 289687728 (+43.85%). No claim about cross-platform size or speed. Paired local startup test alternating baseline/candidate order, 12 runs each (first discarded), identical XDG environment, captured stdout/stderr: `--version` median 685.60→248.60 ms, `--help` 723.56→255.16 ms; outputs byte-identical. `../bytecode-evidence/benchmark.log`. This is an observed warm-cache startup sample, not a universal long-session speed claim.

The independent artifact check reads only the ELF `.bun` payload (not generic compiler strings outside the bundle). Calibrated on Bun 1.4.4 minimal fixture builds `bun build --compile --format=esm --outfile=fixture-no fixture.ts` vs identical with `--bytecode`: ordinary=1, bytecode=0 vs ordinary=0, bytecode=1; both executable outputs correct. Check actual baseline and proposed output: `python ../bytecode-evidence/verify-bytecode.py ../bytecode-evidence/baseline/opencode` exits 1 (0 bytecode headers), `python ../bytecode-evidence/verify-bytecode.py ../bytecode-evidence/bytecode/opencode` exits 0 (506). Reproduce verifier by selecting `.bun` section offset/size from `readelf -SW`, reading only those bytes, asserting positive count of `// @bun @bytecode\n`; non-bytecode fixture establishes red signal independently of app code. The evidence files are outside repository, not shipped.

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| Same native build command after implementation, with isolated XDG paths | `packages/opencode` | actual production script (not temporary copy), compile + smoke |
| `python ../../../bytecode-evidence/verify-bytecode.py dist/opencode-linux-x64/bin/opencode` | `packages/opencode` | artifact green; baseline red above |
| `dist/opencode-linux-x64/bin/opencode --version` and `--help` | `packages/opencode` | normal public entrypoint |
| `bun typecheck` | `packages/opencode` | package types |
| `git diff --check`; stage exact paths; ordinary `git commit` with hook | root | guard and scope |
| Remote existing PR Guard/typecheck/Test checks | GitHub | Verify final head only. Release Build trigger is dev push/manual; do not start a release or modify workflows just to test PR. Linux native actual compile locally; other platforms not locally runnable. |

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 | canonical plan |
| Files modified | 1 | compiler option |
| Files deleted | 0 | none |
| Production lines | +1 | upstream exact flag |
| Test lines | 0 | existing smoke, actual artifact test outside repo |
| Generated lines | 0 | no schema/codegen changes |

## 20. Real Risks and Open Decisions

The compiled output grows by about 88 MB on Linux x64 in isolated test; acceptable trade-off for the explicit bytecode goal. Startup effects are workload/platform dependent. Other platform runtime compatibility and embedded web UI configuration use same compiler call but not locally executed; report as unverified unless CI/build validation available. No platform-dependent switches or fallbacks.

### Open Decisions Requiring the User

None. Explicit minimal alignment and independent PR requested.

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| Measure real workload and multi-platform startup/storage trade-off | Native candidate larger and local smoke passed | Existing standalone without bytecode | R1 |

### Rejected Speculation

No evidence requiring additional flags, a Bun 1.5 upgrade, JIT toggles, target-specific fallback or separate release build path. Excluded.

## 21. Audit Contract

Independent auditor reads the exact file, verbatim requirement and repository; reconstructs complete scope against fixed R1 baseline; enforces policy and does not accept builder summaries as authority. Record the independent auditor’s actual verdict for the exact plan; implementation scope includes actual full production hunk plus plan and verified evidence, with all findings recorded verbatim. No narrowed re-audit.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | Initial plan | N/A | baseline → one compiler option |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings. | N-01（记录措辞） | APPROVE — plan R1. | bytecode_auditor62 |

Verbatim independent verdict:

### Blocking findings
No blocking findings.

### Non-blocking findings
N-01（记录措辞）：§21 的“Return no blocking findings + APPROVE”预设了审计结论。改为“记录独立审计员实际返回的 verdict”。这项文字修正不改变 R1 的实施范围。

### Follow-up
如需外推启动收益，在对应平台实测。现有速度和大小数据仅覆盖 Linux x64。

### Rejected speculation
没有引入 AOT、升级 Bun、增加平台开关或回退构建路径的依据。

### Requirement and traceability coverage
R1 全范围已审计。上游固定版本在 ESM、minify、splitting 与 compile 共用的构建调用中设置顶层 `bytecode: true`。分支的 `packages/opencode/script/build.ts` 是对应发布入口。独立复跑 ELF 产物检查：原版 0 个字节码标记、退出 1；候选版 506 个、退出 0。两次构建均通过版本和 voice worker 检查。R1 约束一个生产文件、一行变更，包含同一产物入口、验证步骤和独立未合并 PR 的验收条件。

### Primary-path and fallback verdict
既有目标循环和发布入口保持唯一；选项由 Bun 编译器消费。新增备用路径和诊断分支均为零。

### Release verdict
APPROVE — plan R1.

## 23. Implementation Evidence

### Actual Files and Diff

`packages/opencode/script/build.ts`: +1/-0, `bytecode: true,` after `minify: true`. `docs/plans/bun-bytecode-alignment.md`: canonical plan and audit record only. No runtime, generated files, tests, dependencies, configuration or workflow edits. User reiterated on 2026-12-24: “按照我的理解，你的生产代码只需要修改个别行就行哈，不需要过度大改。” This confirms R1 scope.

### Red-Green Test Evidence

Re-ran existing external payload verifier before edit: baseline .bun size 92257467, bytecode markers 0, ordinary headers 506, exit 1. Implemented the single option. Ran real production script (not temporary probe); generated dist/ artifact .bun size 180564550, bytecode markers 506, ordinary headers 0, exit 0. Actual version output `1.19.19-smark`, help returned 0 and output `cmp` identical to baseline. The artifact itself is the observable test seam; no implementation-text assertion.

### Verification Commands and Results

- In `packages/opencode`, `bun run script/build.ts --single --skip-install --skip-embed-web-ui --version=1.19.19-smark` with isolated XDG paths and `OPENCODE_RELEASE` unset: exit 0, version and voice worker smoke passed, native hash unchanged (`8d97aef7cdb40c8627c38c19d241a68af1c7badf53dd91abd6d317586ce4a544`), 289687728 byte executable; output in `../bytecode-evidence/implementation.log` relative repository root.
- `python ../../../bytecode-evidence/verify-bytecode.py dist/opencode-linux-x64/bin/opencode` in package: exit 0; `--version` and `--help` both 0, help output matched baseline exactly.
- `bun typecheck` in `packages/opencode`: exit 0 (baseline and implementation). `git diff --check`: exit 0. Staged Guard `bun script/guard/gate.ts commit --message ../bytecode-evidence/commit-message.txt` passed in 26.3 s; normal commit hooks and remote PR checks follow implementation audit.
- Plan-stage A/B startup and build size evidence §18 remain applicable; no broad performance claims.

### Original Feedback-Loop Result

Release build path previously emitted ordinary bundles. Real final build emits 506 bytecode-bearing bundle headers, satisfying the alignment while retaining existing smoke.

### Actual Secondary and Replacement Path Inventory

Existing target matrix, existing dependency-provisioning retries, compile object, resources, error handling and smoke/signing are unchanged. Zero added decision branches, fallback, diagnostics or workarounds. No workaround deletion was applicable.

### Remaining Unverified Items

Non-Linux platforms and web-UI embedding not locally exercised; PR Guard/typecheck/Test pending after publication. Performance numbers limited to Linux x64 and these commands. Release workflow not triggered on PR branch; no release dispatch. Normal commit/publish pending independent verdict.

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | No blocking findings. | None. R1 N-01 corrected. | APPROVE — implementation R1. | bytecode_auditor62 |

Verbatim independent verdict:

### Blocking findings
No blocking findings.

### Non-blocking findings
None. R1 方案审计中的 N-01 已修正。

### Follow-up
Linux x64 启动性能已经实测；其他平台及嵌入 Web UI 的构建收益仍待对应环境验证。

### Rejected speculation
无需增加构建参数、平台分支、回退机制或升级 Bun。

### Requirement and traceability coverage
完整审计 R1 基线至当前暂存区的全部变更。唯一生产改动为 `packages/opencode/script/build.ts` 增加一行 `bytecode: true,`，位置与上游一致。独立复验：

- 原始产物：0 个字节码标记，506 个普通标记，检查失败。
- 最终生产脚本构建产物：506 个字节码标记，0 个普通标记，检查通过。
- 最终产物 SHA-256 与构建记录一致。
- 版本输出正确，help 输出与原始产物逐字节一致。
- 现有 voice worker smoke 通过，OpenTUI 原生库 SHA-256 保持一致。
- 独立运行 `bun typecheck` 通过。
- 独立运行暂存区 Guard：0 个错误，0 个提示。
- `git diff --cached --check` 通过。

### Primary-path and fallback verdict
保留现有唯一构建入口、目标选择、编译资源、原生依赖和错误处理。新增分支、备用路径、诊断逻辑均为零。

### Code quality verdict
符合批准的 R1，无额外生产修改，无新增依赖、类型抑制或测试弱化。正常 commit/push hooks 和远端 PR 检查仍须执行。

### Release verdict
APPROVE — implementation R1.
