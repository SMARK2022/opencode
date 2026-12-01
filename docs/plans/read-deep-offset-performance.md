# Canonical Implementation Plan: Deep Read prefix performance

> Status: verified
>
> Revision: R4
>
> Approved revision: R4
>
> Audit mode: full-scope plan, then implementation
>
> Requirement source: conversation excerpts in section 1
>
> Implementation allowed: no further material changes; R4 verified
>
> Last updated: 2026-12-02

This is the sole implementation specification. The fixed pre-R1 baseline is
`d50ece36e8b91907d3a81690415116394688803b`. The retained implementation was
introduced by `b4661269d`, replayed as `ee588b55e`. Exclude the pre-existing TUI, plan and `.opencode/tool`
working-tree changes from all task comparisons and the commit.

## 1. Verbatim Requirement

> 这个日志约 878 MB。当前 Read 为定位第 377 万行，会从文件头开始逐字符扫描；limit=45 只限制返回内容，前面的扫描成本仍然存在。代码在 packages/core/src/tool/read-lines.ts:210 和 packages/core/src/tool/read-lines.ts:336。

> 我不希望说我们为了引入这种逻辑，还要去引入各种的这种什么的呃指针，还要再去记一记呀等等一些东西。我觉得这是没有必要的，因为毕竟一个文件可能都不会读第二次。我希望让当前的逻辑，就是说避免去引入一些缓存啊等等一些东西，就能够让它去原生的去以较小的这种切入和逻辑实现较大的优化，比如说压到大概是呃几，呃，就是两秒钟以内啊，或者多少多少。然后同时又能够适用于不同，就是同时又能够适用于不同大小的这种文件。

> 生产到底用的哪个？生产到底用的哪套引擎？也就是当前代码库中的入口点，TUI的入口点。

> 下面你可以进行相应的按照Workflow流程进行。同时请注意一点，修改的行数请保持必要的修改，修改准确。旧的逻辑如果不需要旧的分支不需要直接替换掉。给你的生产代码修改上限是60行，修改的平均行，也就是新增代码的平均行长为原本的整个文件的平均行长，注意这个包含空行。测试代码修改上限为80行，不要让不要过度加重你的测试代码逻辑，避免让相应的测试在一个较差的服务器上超时。测试代码应该更关注于端到端的测试，不要只是验证一个确定性函数的逻辑。测试代码应当是直接就能够反映我们具体生产的行为变化，而不要只是断言一些基础、简单、底层的实现的变化。测试用例增加上限为3

> - **目标终态**：<verified-implementation-and-commit>

> 按理来讲，当前工作区内容可以rebase。

> 当前远端的这个AB内容已经修正了，因此你需要去重新进行preflight推送，或者说进行push。

> 可以进行一次相应的Push，Push的时候它会触发Preflight，你就可以看一下最终的Preflight到底通不通过，同时自己进行HTTP API测试。

> 让你去调整RAID相应的preflight性能测试preflight的东西是你不能去调整的workflow你也不能去调整。与此同时你要考虑到远端或者说线上CI的容器的性能是不固定的，有的时候好有的时候坏，不要让你的东西成为一个对时序或者偶发性负载敏感的东西。

The GOAL message's stage, audit, commit and blocking gates apply in full. The
previous upstream investigation was completed separately (`.temp/third-party/pi`
and `.temp/third-party/codex`). This plan implements the default TUI Read fix.

## 2. Explicit Non-Goals

- No file-position index, reusable cursor, file/page cache, shared scan, dependency, API/config change, native addon, or V2 driver tuning.
- No change to 16 KiB stream blocks, content/auxiliary budgets, output formatting, stub policy, permission, file classification, outline eligibility or cancellation.
- No guarantee of two seconds across slower storage, arbitrary file sizes or concurrent workloads; about two seconds is a same-scenario benchmark target.
- No change in user workflow; directed Grep remains useful for content searches and is not part of the repair.
- Do not modify Preflight, workflow, benchmark scripts or their thresholds. Do not add a timing-sensitive correctness test; withdraw this task's newly added large-file CPU test rather than adjust its clock or budget.

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| `CONTEXT.md:54-58,189-199,361-411` | Bounded model output belongs downstream of Read; default CLI, compatibility runtime and native V2 are distinct execution paths. |
| `docs/adr/README.md:13,46-50` | No ADR governs text paging; the registered ADR is about triage. |
| `AGENTS.md:35-133,155-175` | Local code style, real behavior tests, package-local checks, and V2 separation. |
| `packages/core/src/tool/AGENTS.md:28,43-53` | Keep permissions and model-output truncation outside this parser repair. |
| `packages/opencode/AGENTS.md`; `packages/opencode/test/AGENTS.md:83-145` | Use established Effect tool and fixture seams; `it.instance` is suited to real filesystem I/O. |
| `.opencode/policy/first-principles-engineering.md`; `.opencode/templates/canonical-plan.md` | Primary owner, auditable route and required records. |

## 4. Files and Evidence Read

| Evidence | Relevance | Evidence class |
| --- | --- | --- |
| `packages/opencode/script/build.ts:346-348`; `packages/opencode/src/index.ts:131-146`; `packages/opencode/src/cli/cmd/tui.ts:847-851,991-1044`; `packages/opencode/src/cli/tui/layer.ts:6`; `packages/opencode/src/cli/tui/worker.ts:615` | Published default TUI starts and attaches to daemon. | reachable |
| `packages/tui/src/component/prompt/index.tsx:1331-1348`; `packages/tui/src/context/sdk.tsx:1,45`; `packages/sdk/js/src/v2/gen/sdk.gen.ts:4475-4476` | The ordinary TUI action sends the old `/session/{sessionID}/prompt_async` despite the SDK name. | reachable |
| `packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:73,475-498`; `packages/opencode/src/session/prompt.ts:1529-1568`; `packages/opencode/src/session/tools.ts:183-192`; `packages/opencode/src/tool/registry.ts:12,110,236,282` | Request enters `SessionPrompt`/V1, which selects the old Read leaf. | reachable |
| `packages/opencode/src/session/prompt.ts:1273-1340` | Text file attachment ranges invoke the same built-in Read and consume its text before the provider turn. | reachable |
| `packages/opencode/src/tool/read.ts:106-115,210-218,420-441,491-503,559-585,619-675,709-752`; `packages/opencode/src/tool/read.txt` | Input, permissions, error/result consumers, existing skip scopes and page contract. | contracted |
| `packages/core/src/tool/read-lines.ts:30-47,59-83,118-172,195-282,295-349` | Prefix processing and shared parser state, actual stream size and lifetimes. | reachable |
| `packages/core/src/tool/read-filesystem.ts:273-301`; `packages/core/src/tool/read-outline.ts:246-284,297-309`; `packages/protocol/src/groups/session.ts:235-253`; `packages/server/src/handlers/session.ts:26,180-191` | Strict Core V2 text path and head-only auxiliary outline, both retained. | reachable |
| `packages/core/test/tool-read-filesystem.test.ts:23-68,235-283`; `packages/core/test/tool-read.test.ts`; `packages/opencode/test/tool/read.test.ts:88-105,467-747`; package manifests | Existing content, byte budgets, stream/EOF/abort, strict text and true V1 tool seam. | observed |
| `docs/plans/read-tool-early-exit-full-scan.md:156-219,259-273` | Historical tail-budget contract only; its scope was post-window counting, not the current prefix repair. | contracted |
| Isolated fixture reads and differential comparison below | Reproduced CPU cost and verified the candidate on the 16 KiB reader. | observed |

## 5. Current Behavior

```text
default TUI submit -> daemon legacy prompt_async -> SessionPrompt.loop
-> V1 ReadTool.execute -> permission/file-kind/sample checks
-> readTextPage(createReadStream, 16 KiB, abort signal)
-> createTextPageParser -> raw/count/bounds -> V1 page/display and optional stub
```

V1 does not retain prefix text, but `processChunk` decodes every block and
`processText` visits every code point with surrogate detection before
`appendCharacter` discards prefix content. `finishLine` increments `count` and
keeps pre-window accounting out of the auxiliary budget. The already bounded
tail and any stub occur after this work; a second Read independently repeats it.
Normal EOF is distinct from bounded early stop. The stream is destroyed in
`finally`; authorization and filesystem errors are outside this parser.

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| First, deep or out-of-range page | V1 model Read or tool caller | Integer `offset`/`limit`; legacy zero offset normalizes to one | V1 leaf passes page to shared reader | Parser owns counting; V1 presents error | contracted |
| Text attachment range | V1 prompt file `start`/`end` query range | Converts the range to offset/limit before invocation | `registry.named().read.execute` hands back synthetic text | Existing prompt adapter and V1 Read | reachable |
| LF, CRLF, lone CR; empty and unterminated lines | Ordinary regular file bytes on any supported OS | No newline normalization; read blocks may split CRLF | Node Buffer chunks to decoder/parser | Parser | observed |
| UTF-8, BOM, malformed bytes outside the V1 sample | Readers of arbitrary text accepted by sample check | V1 decoder is permissive and keeps BOM by default; Native explicitly strips initial BOM and validates | `readTextPage` or `createTextPageParser` | Parser | reachable |
| Empty file, zero limit, exact EOF, output capped with unread remainder | V1 Read input and text data | Existing mode and budgets determine when to stop | Shared prefix, content then auxiliary phases | Parser; V1/Native projection consumers | contracted |
| Abort, strict validation or outline | V1 effect signal, Native read service, outline owner | File stream is scoped; V2 `strictUtf8: true`; outline starts in auxiliary mode | Distinct existing domains of the same parser | Existing callers/driver/parser | reachable |

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | Default TUI/V1 Read skips unreturned prefix content with materially less CPU on the first deep read, without any cross-call state. | User scenario and measured baseline below. | The isolated original-size real-tool experiment and unchanged existing A/B performance gate; no new timing-sensitive unit test. |
| INV-02 | Preserve exactly the selected page, normalization, line numbering, zero limit, EOF and out-of-range for normal and mixed separators; preserve permissive decoding/BOM behavior in returned bytes. | `read-lines.ts:125-172,210-263,318-331`, V1 page/error consumers. | Existing V1 offset, UTF-8/CRLF, empty and out-of-range tests; complete-page differential and real HTTP continuation experiment. |
| INV-03 | Window content and auxiliary byte limits, exact or lower-bound counts, continuation, callbacks and abort remain as before. Strict Native and outline must not acquire a path that skips validation or callbacks. | Native strict/binary callback and outline auxiliary settings; bounded content/auxiliary budget contract. | Existing Core and V1 Read suites and independent differential check. |
| INV-04 | No new retained storage or per-file growing memory; respect user diff, average line-length and test caps; no new clock-sensitive correctness gates or changes to Preflight/workflow. | User requirement. | Fixed-buffer ownership by inspection, measured process RSS, and mechanical diff checks; final test file equals pre-R1 content. |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | The permissive prefix enters the same decoder and character loop as the requested content, although only its logical line boundaries are consumed. | `packages/core/src/tool/read-lines.ts`, `processChunk`/`processText` inside `createTextPageParser`. | Real filesystem feedback signal at the parser's public `readTextPage` entry; matched results, unchanged delivered bytes and sharply lower CPU in isolation. |

Origin: decoding and visiting every skipped code point. Propagation: millions
of repeated character-loop decisions while accumulating line count. Manifestation:
the V1 Read call waits even for a 45-line result. Without an index the sequential
bytes to the requested line are required; decoding their skipped content is not.

The section 18 benchmark ran against the real Read driver. The minimized
roughly 65 MiB fixture at `offset=262145, limit=2` returned both expected lines,
but three fresh baseline reads used **1,062–1,150 ms total CPU**, red against
the 400 ms local benchmark gate. A roughly 4 MiB prefix used 81–110 ms CPU for
the same two-line page. The production-size fixture also went red against the
two-second wall clock target. The reported production log itself was not used.

## 9. Responsibility and Seam

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| Count and discard the permissive pre-window span | Current shared streaming parser | Consume real chunks and expose the correct page and absolute line count | It knows both `count` and the state of a CR split across blocks | The driver cannot infer line boundaries; registry/TUI only receive results |
| Filesystem, permission, file/text classification, validation and output | Existing drivers, Read leaves and parser content/strict phases | Same input, permissions, rendering and error contracts | No failure needs remediation at those layers | Shifting classification or authorization into prefix scanning duplicates unrelated responsibilities |

## 10. Single Approved Primary-Path Design

```text
16 KiB stream -> same parser and budget
-> while pre-window in permissive BOM-preserving mode: count CR/LF boundaries on bytes
-> existing UTF-8 decoder and parser for the current chunk suffix, window and auxiliary text
-> same page projection
```

Insert a private prefix phase at the permissive `processChunk` entry while one
or more complete lines remain before `offset` (`count + 1 <= start`, content
mode). Skip empty chunks for this phase. Use a zero-copy Buffer view of the chunk
and numeric `indexOf` for LF and CR; advance each search only when consuming that
separator, so LF-only and lone-CR-only blocks do not restart the missing search
per line. Preserve the existing `pendingCR`: an ending CR is resolved against
the next byte or by existing EOF handling. Set `lineHasContent` for any
unterminated consumed prefix bytes. Complete each logical prefix line via
existing `finishLine`, and return the exact index after the final skipped
delimiter. Feed only the unconsumed suffix to the same streaming decoder and
`processText`, passing the original physical chunk size for existing accounting.

UTF-8 uses these ASCII separator bytes only as delimiters, never as continuation
bytes, so no decoder state from the discarded prefix crosses an actual line
boundary. Only use byte skipping when the existing decoder preserves BOM
(`ignoreBOM !== false`): stripping the initial BOM belongs to the decoder and
must never strip an interior BOM when resuming at an offset. Strict and other
decoded inputs keep the existing validation and line path. The V1 source and
public tool contracts remain unchanged. All working state dies with this parser.

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| Permissive pre-window span: original decoder/character work | Current | Superseded primary behavior for the eligible domain | Yes | N/A | Replaced at its first divergence |
| Permissive pre-window byte phase, then decoded page and auxiliary phases | Proposed | Disjoint primary-contract phases; existing completion state | Yes | All new decisions | Keep |
| Strict input or BOM-stripping mode, head read, auxiliary outline; non-text leaves | Current | Distinct supported-domain branches | Yes | 0% new diagnostic decisions | Preserve |
| V1 text attachment range through the same leaf | Current | Alternate caller of the same primary contract | Yes | 0% new decisions | Preserve |
| Failure-triggered alternate success or diagnostic mode | Neither | Forbidden fallback / unnecessary measurement in production | No | 0% | No new path |

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| Decode and visit characters that a permissive Read never returns | Shared treatment of all input positions | The prefix now only counts logical separators, leaving one live line-finalization owner | Replace that execution in `processChunk`; keep existing prefix handling in `appendCharacter` for decoded strict/BOM-stripping inputs |
| User searched directly after slow Read | Situational user workflow | Search is a separate capability | Not in repository scope |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| INV-01 and about-two-second goal | Default TUI -> V1 Read -> permissive prefix | `read-lines.ts` byte span before actual content | Original-size actual V1 tool experiment, previously red on pre-R1 and green on final unchanged production; unchanged existing A/B gate |
| INV-02 | Same finishing state at exact boundary and EOF, including attachment ranges | Reuse `finishLine`, `pendingCR`, `lineHasContent`, decoder and content suffix | Existing Read suites; `diff-live` explicitly compares solitary CR and full page/budget; real HTTP smoke verifies deep CRLF and continuation |
| INV-03 | Same post-window and strict/outline paths | No change to driver's physical block size, budget or strict path; pass full original chunk charge to suffix | Existing Core/V1 suites and differential comparisons of full `ReadPage` |
| INV-04 | One file reader per invocation; no shared scan or retained buffers; load-insensitive correctness suite | Zero-copy byte view and scalar locals; remove only the new CPU-threshold test | Peak RSS sampled by comparable isolated runs; zero final test diff and zero Preflight/workflow diff |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| Delimiter-only prefix phase with two advancing native byte searches | INV-01, INV-04 | Same boundary positions needed, full decoded content unused; required throughput confirmed below | Existing decoder/character loop does the work to eliminate, and a single LF search loses lone CR semantics |
| Reuse boundary state, mark partial line and hand off unconsumed bytes | INV-02, INV-03 | Raw full blocks can end in CR or nonempty data; target may be in the chunk | Existing `finishLine` and `finish` carry the contracts; byte search alone must report where and in what state to resume |
| Select existing decoder policy and preserve original physical charge | INV-02, INV-03 | Native validators/BOM stripping differ and boundary chunks carry existing post-window accounting | Eligibility uses current mode/options, because decoding only the suffix cannot validate discarded bytes or apply a file-head BOM policy |

## 15. File-Level Change Plan

| File | Add / modify / delete | Exact responsibility of the change | Expected line delta |
| --- | --- | --- | --- |
| `packages/core/src/tool/read-lines.ts` | Modify | Pre-window byte scan and local handoff inside existing parser | 35–48 additions plus 1 deletion, within 60 total |
| `packages/opencode/test/tool/read.test.ts` | Restore only task-added block | Remove the 24-line CPU-threshold test added by this task; preserve every pre-R1 test unchanged | Final diff against pre-R1: 0; rework: 24 deletions |
| `docs/plans/read-deep-offset-performance.md` | Add | Canonical, audit and implementation evidence | Plan only; outside code limits |

## 16. TDD Behavior Slices

The original regression was executed red before the production repair, and the
original-size actual V1 Read was verified red/green separately (§18 and §23).
The user now explicitly requires no load-sensitive tests or changes to the
existing Preflight/workflow. The task-added CPU assertion is withdrawn in full;
switching clocks still leaves a hardware-dependent threshold and is rejected.

| Order | Observed failing behavior | Why it fails | Minimal repair | Verification retained |
| --- | --- | --- | --- | --- |
| S1 | The task-added unit test fails in Preflight although both A/B groups and their aggregate pass | A fixed per-process CPU limit counts unrelated threads and varies with runner hardware; no product SLA owns that correctness assertion | Delete only the 24-line test introduced by the Read commit; no replacement threshold, timer or large fixture in unit tests | All 84 pre-R1 V1 Read tests; 32 Core Read tests; existing independent HTTP and full-page differential probes; unchanged real A/B gate |

No new regression assertion merely retests baseline-passing behavior. Existing
page/EOF/UTF-8/budget tests retain their assertions and production path. The
large fixture remains solely a local diagnostic recorded in this plan, not a
test discovered by normal CI. To avoid unnecessary heavy reruns, retain the
original-size and full A/B results while the production file's hash is unchanged.

## 17. Comments

None required unless the cutover is unclear from naming and the boundary test;
then a short Chinese comment can explain the file-head BOM constraint. No history
or algorithm narration in comments.

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| `bun test --timeout 30000 --only-failures test/tool/read.test.ts` | `packages/opencode` | All compatibility Read tests, public result, data and error behavior. |
| `bun test test/tool-read-filesystem.test.ts test/tool-read.test.ts` | `packages/core` | Shared parser consumer and strict Core contracts. |
| `bun typecheck` | `packages/core` and `packages/opencode` separately | Package types and integration signatures. |
| Section 18 benchmark below via `bun -e` | `packages/core` | Repeat the minimized filesystem loop; original-scale parser-only timing is a separate diagnostic. |
| `READ_PROBE=tool-live bun test --preload ../../.temp/read-deep-offset-audit-probe.ts --test-name-pattern 'isolated original-size V1 ReadTool benchmark' test/tool/read.test.ts` | `packages/opencode` | Actual V1 Read with an original-scale input; assert content/next/total exactness and median wall target. Standard suite does not load this probe. |
| `READ_PROBE=diff-live bun ../../.temp/read-deep-offset-audit-probe.ts` | `packages/core` | Real emitted page and physical-budget equality against pre-R1 code; no committed test cases added for baseline-passing behavior. |
| `git diff --check d50ece36e -- packages/core/src/tool/read-lines.ts packages/opencode/test/tool/read.test.ts docs/plans/read-deep-offset-performance.md` | root | Whitespace and scoped diff hygiene. |
| `git diff --numstat d50ece36e -- packages/core/src/tool/read-lines.ts packages/opencode/test/tool/read.test.ts`; use `git diff --unified=0` added lines and `git show d50ece36e:packages/core/src/tool/read-lines.ts` | root | Verify added+deleted budgets, case count, and mean character length over new lines including blanks. |
| `git diff --exit-code d50ece36e -- packages/opencode/test/tool/read.test.ts`; `git diff --exit-code 2fe6ee49e -- script/guard .github/workflows` | root | No new timing test and no changes to Preflight or workflow. |

Reproducible feedback recipe (pass the indicated quoted body to `bun -e` in
`packages/core`; set `READ_BENCH_LARGE=1` for the original-size probe). Run three
timed reads when measuring the large scenario. A two-second median on comparable
storage is the approximate acceptance target; report individual timings, not a
promise on unknown storage. Compare peak RSS using fresh runs of the same mode.

```sh
bun -e '
import assert from "node:assert/strict";
import { mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readTextPage } from "./src/tool/read-lines.ts";
const dir = await mkdtemp(path.join(tmpdir(), "read-prefix-red-"));
try {
  const file = path.join(dir, "fixture.log");
  const large = process.env.READ_BENCH_LARGE === "1";
  const offset = large ? 3_770_001 : 262_145;
  let wanted = ["target \u{1F60A}", "follow-up"];
  if (large) {
    const rows = Array.from({length:4096}, (_,i) => {
      const tag = `[${i}] ${i%3===0?"\u4e8b\u4ef6\u{1f60a}":"event"} `;
      return tag+"x".repeat(159+i%161-Buffer.byteLength(tag));
    });
    wanted = rows.slice((offset-1)%4096,(offset-1)%4096+45);
    const data = Buffer.from(rows.join("\n")+"\n");
    const handle = await open(file,"wx");
    try {for(let i=0;i<938;i++) assert.equal((await handle.write(data)).bytesWritten,data.length);}
    finally {await handle.close();}
  } else {
    const row = "2026-12-01T12:00:00Z "+"event payload ".repeat(17)+"\n";
    await Bun.write(file,row.repeat(262144)+wanted.join("\r\n")+"\n");
  }
  const results = [];
  for (let i=0;i<3;i++) {
    const cpu = process.cpuUsage(); const t = performance.now();
    const p = await readTextPage(file,{offset,limit:wanted.length});
    const used = process.cpuUsage(cpu);
    assert.deepEqual(p.raw,wanted);
    if (large) {assert.equal(p.totalExact,false);assert.equal(p.more,true);}
    else {assert.equal(p.count,262146);assert.equal(p.totalExact,true);}
    const ms = performance.now()-t;
    results.push(large?ms:(used.user+used.system)/1000);
    console.log({wallMs:Math.round(ms),cpuMs:Math.round((used.user+used.system)/1000),bytes:p.physicalBytesRead,peakRssMiB:process.resourceUsage().maxRSS/1024});
  }
  assert.ok(results.sort((a,b)=>a-b)[1]<(large?2000:400),"deep Read missed its local reproduction budget");
} finally {await rm(dir,{recursive:true,force:true});}'
```

Plan-stage evidence: Bun 1.4.5 Linux x64, synthetic data written just before
reads, no forced cache drop. Injected candidate in a temporary in-memory copy
obtained with `git show` (no tracked source edits). At 65 MiB baseline used
1,173–1,263 ms user CPU, byte candidate 99–135 ms and 190–238 ms total CPU; this
selects the test ceiling with margin. At 876.52 MiB / 3,770,001 / 45, baseline
**16,124 ms wall / 17,359 ms CPU**, byte candidate **1,382 ms / 1,933 ms CPU**,
decoded-then-skip alternative **1,663 ms / 2,979 ms CPU**. All delivered
902,119,424 bytes and identical requested content. The byte candidate removes
both costs at their origin; it is the sole proposed route. A prior independent
prototype from the same conversation at 16 KiB measured 127.5 MiB peak RSS vs
142.8 MiB baseline on the same large fixture; retest the final diff.

Compared full `ReadPage` for **16,050 cases per candidate**, including baseline
counts/metadata, seeded bytes with invalid UTF-8, BOM and multibyte sequences,
LF/CRLF/CR splits, terminal CR/content, empty files, offsets up to 15, `limit=0`,
and byte-cap crossing; test chunks 1/2/7/32/16384 bytes. No differences. Strict
and auxiliary-only inputs stay on their existing route and have package-level
regressions. All experiments used synthetic files and closed/deleted fixtures.

### Withdrawn Timing Experiment

The first new-baseline Preflight, `46686087598`, passed both A/B groups and their
aggregate. Its sole test failure was S1: **653,944 µs process CPU** while the
entire test took **441.72 ms wall**. Process CPU includes other threads, whereas
the removed synchronous byte/character work is on the main JS thread. Its
measurement was therefore not scoped to the behavior being asserted.

On pinned Bun 1.4.4, `process.threadCpuUsage` exists and is declared by the
installed Node types. An in-memory substitution of just those two calls gives:

| Parser / background load | Wall ms | Process user µs | Main-thread user µs | Same 550,000 µs verdict |
| --- | --- | --- | --- | --- |
| Pre-R1 / none | 763 | 1,131,483 | 746,845 | Red |
| Current / one busy worker | 189 | 442,956 | 109,046 | Green |
| Current / three busy workers | 219 | 1,058,235 | 109,170 | Green |

Reproduction: `.temp/read-thread-cpu-probe.ts` loads the existing test through
a Bun `onLoad` hook, replaces `process.cpuUsage` with `process.threadCpuUsage`
only in the measured test span, prints both clocks, and optionally starts three
bounded two-second CPU workers before the span. `READ_CPU_BASELINE=1` loads the
fixed `d50ece36e` parser using `git show`; `READ_CPU_NOISE=1` enables workers.
Run either environment variable with `../../.temp/ci-runtime.VCFPnn/bun-linux-x64-baseline/bun test --preload ../../.temp/read-thread-cpu-probe.ts --test-name-pattern 'reads a deep text page without spending CPU on skipped content' test/tool/read.test.ts`
from `packages/opencode`. This was an isolated experiment before the user's
clarification. It is not part of the final design: no timer-call substitution
will be committed, since the user forbids load-sensitive correctness tests.

The isolated `ReadTool.execute` probe below uses the existing real `run` test
seam and asserts the requested text, truncation, next line and non-exact total.
It warms framework setup on a separate file; none of the large file's positions
are cached. Run the `tool-live` command above with `READ_PROBE=tool-base` on the
baseline or with `READ_PROBE=tool-candidate` for the in-memory patched module
before tracked edits. Baseline tool wall: **13,955, 13,563, 18,983 ms** (red on
median); candidate **1,801, 1,889, 1,542 ms** (green, all page assertions passed).
Peak RSS was 1,312 MiB in both tool-probe processes, a whole harness measurement
including layer startup. The probe is intentionally outside routine CI.

`READ_PROBE=diff-candidate bun ../../.temp/read-deep-offset-audit-probe.ts` in
`packages/core` compared **16,052 complete pages** successfully. It includes two
explicit deep-page cases where solitary CR immediately precedes `marker` (one
in a chunk, one split at 16 KiB), and a long tail that exhausts the auxiliary
budget. Equality covers `postWindowBytes`, `physicalBytesRead`, `count` and
all other page fields, in addition to an independent returned marker assertion.

### Isolated Probe Source

The source below may be materialized in the ignored `.temp` path named in the
commands. The Bun loader replaces only in-memory source in candidate mode and
adds a test to the in-memory V1 suite only for this probe; it does not modify the
production or test files before approval.

```ts
import assert from "node:assert/strict"

const mode = process.env.READ_PROBE ?? "diff-candidate"
const baseline = "d50ece36e8b91907d3a81690415116394688803b"
const path = "packages/core/src/tool/read-lines.ts"

function candidate(source: string) {
  const from = `  const processChunk = (chunk: Uint8Array) => {
    if (!opts.strictUtf8) return processText(decoder.decode(chunk, { stream: true }), chunk.byteLength)`
  assert.ok(source.includes(from))
  return source.replace(from, `  const skipPrefix = (chunk: Uint8Array) => {
    const bytes = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)
    let index = 0
    if (pendingCR) {
      pendingCR = false
      if (bytes[0] === 10) index++
      finishLine()
    }

    let lf = bytes.indexOf(10, index)
    let cr = bytes.indexOf(13, index)
    while (count + 1 <= start && (lf !== -1 || cr !== -1)) {
      if (cr !== -1 && (lf === -1 || cr < lf)) {
        index = cr + 1
        if (index === bytes.length) {
          pendingCR = true
          return index
        }
        if (index === lf) lf = bytes.indexOf(10, ++index)
        cr = bytes.indexOf(13, index)
      } else {
        index = lf + 1
        lf = bytes.indexOf(10, index)
      }
      finishLine()
    }
    if (count + 1 > start) return index
    lineHasContent ||= index < bytes.length
    return bytes.length
  }

  const processChunk = (chunk: Uint8Array) => {
    if (!opts.strictUtf8) {
      const skipping =
        mode === "content" && count + 1 <= start && opts.ignoreBOM !== false
      const from = skipping && chunk.length ? skipPrefix(chunk) : 0
      if (from === chunk.length) return
      const bytes = from ? chunk.subarray(from) : chunk
      return processText(
        decoder.decode(bytes, { stream: true }), chunk.byteLength,
      )
    }`)
}

if (mode.startsWith("diff-")) {
  const revision = Bun.spawnSync(["git", "show", `${baseline}:${path}`])
  assert.equal(revision.exitCode, 0)
  const source = revision.stdout.toString()
  async function load(ts: string) {
    const js = new Bun.Transpiler({ loader: "ts" }).transformSync(ts.replace(/^export \* as ReadLines.*\n/, ""))
    return import("data:application/javascript;base64," + Buffer.from(js).toString("base64"))
  }
  const previous = await load(source)
  const current = await load(mode === "diff-candidate" ? candidate(source) : await Bun.file(`src/tool/read-lines.ts`).text())
  let checks = 0
  function compare(buffer: Buffer, width: number, offset: number, limit: number) {
    function parse(mod: typeof previous) {
      const parser = mod.createTextPageParser({ offset, limit })
      for (let pos = 0; pos < buffer.length && !parser.done; pos += width) {
        parser.push(buffer.subarray(pos, pos + width))
      }
      return parser.finish()
    }
    const expected = parse(previous)
    const got = parse(current)
    assert.deepEqual(got, expected, JSON.stringify({ checks, width, offset, limit }))
    checks++
    return got
  }

  const tail = "later line\n".repeat(40000)
  for (const prefix of ["header\r", "x".repeat(16383) + "\r"]) {
    const result = compare(Buffer.from(prefix + "marker\n" + tail), 16384, 2, 1)
    assert.deepEqual(result.raw, ["marker"])
    assert.ok(result.more && !result.totalExact && result.postWindowBytes >= 256 * 1024)
  }

  let seed = 19
  const bytes = [0, 9, 10, 13, 65, 90, 128, 129, 228, 189, 160, 239, 187, 191, 240, 159, 152]
  for (let size = 0; size <= 213; size++) {
    const data = Buffer.from(Array.from({ length: size }, () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return bytes[(seed >>> 12) % bytes.length]
    }))
    for (const width of [1, 2, 7, 32, 16384]) {
      for (const offset of [1, 2, 3, 6, 15]) {
        for (const limit of [0, 1, 4]) compare(data, width, offset, limit)
      }
    }
  }
  console.log(`ReadPage differential: ${checks} cases matched (including deep lone CR and physical budget)`)
} else {
  assert.ok(["tool-base", "tool-candidate", "tool-live"].includes(mode))
  Bun.plugin({
    name: "isolated-v1-deep-read-probe",
    setup(build) {
      if (mode === "tool-candidate") {
        build.onLoad({ filter: /[\\/]src[\\/]tool[\\/]read-lines\.ts$/ }, async ({ path }) => ({
          contents: candidate(await Bun.file(path).text()), loader: "ts",
        }))
      }
      build.onLoad({ filter: /[\\/]test[\\/]tool[\\/]read\.test\.ts$/ }, async ({ path }) => ({
        contents: (await Bun.file(path).text()) + String.raw`

it.instance("isolated original-size V1 ReadTool benchmark", () =>
  Effect.gen(function* () {
    const test = yield* TestInstance
    const filePath = path.join(test.directory, "fixture.log")
    const rows = Array.from({length:4096}, (_,i) => {
      const tag = "["+i+"] "+(i%3===0?"\u4e8b\u4ef6\u{1F60A}":"event")+" ";
      return tag+"x".repeat(159+i%161-Buffer.byteLength(tag))
    })
    const block = Buffer.from(rows.join("\n")+"\n")
    yield* Effect.promise(async () => {
      const fs = await import("node:fs/promises")
      const file = await fs.open(filePath,"wx")
      try {
        for (let i=0;i<938;i++) {
          const r = await file.write(block)
          if (r.bytesWritten !== block.length) throw new Error("short fixture write")
        }
      } finally {await file.close()}
    })
    const offset = 3_770_001
    const expected = rows.slice((offset-1)%4096,(offset-1)%4096+45).join("\n")
    const times: number[] = []
    const warmup = path.join(test.directory, "warmup.log")
    yield* put(warmup,"warm\n")
    yield* run({filePath:warmup,limit:1})
    for (let attempt=0; attempt<3; attempt++) {
      const cpu = process.cpuUsage()
      const start = performance.now()
      const result = yield* run({filePath,offset,limit:45})
      const wall = performance.now()-start
      const used = process.cpuUsage(cpu)
      expect(result.program?.value).toMatchObject({content:expected, offset,
        totalLinesExact:false, truncated:true, next:offset+45})
      times.push(wall)
      console.log({wallMs:Math.round(wall),cpuMs:Math.round((used.user+used.system)/1000),peakRssMiB:Math.round(process.resourceUsage().maxRSS/1024)})
    }
    expect(times.toSorted((a,b)=>a-b)[1]).toBeLessThan(2000)
  }), 120_000,
)
`,
        loader: "tsx",
      }))
    },
  })
}
```

## 19. Diff Budget

| Metric | Estimate / cap | Justification |
| --- | --- | --- |
| Files added / modified / deleted | 1 plan / 1 production / 0 relative to pre-R1; rework also restores the existing test file | Same owner; all pre-R1 tests preserved |
| Production lines | <=60, additions + deletions | No driver, caller or behavior outside prefix |
| Mean production added-line length | <= original mean: 31.372 Unicode characters (10,949 / 349 lines, blanks included) | Treat user's average as a ceiling, count blank lines as zero (final newline terminates last line); readable formatting, no padding |
| Test lines / new cases | Final pre-R1 diff 0, new cases 0; rework removes 24 task-added lines | No new clock, CPU or load-dependent assertion |
| Generated lines | 0 | No public interfaces touched |

## 20. Real Risks and Open Decisions

- Absolute time depends on bytes traversed, storage throughput, and workload.
  This route keeps the 16 KiB read pattern and reduces CPU; 860 MiB in two
  seconds requires about 430 MiB/s of effective input throughput.
- Boundary accounting includes physical chunks, so the suffix must retain the
  original block length in the call to `processText`. Differential results and
  existing budget checks verify this.

### Open Decisions Requiring the User

None. First-read V1 performance, incremental working memory and no cache are the
chosen scope; absolute timing on the original private log is unverifiable here.

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| Native V2 may still spend extra time validating a deep prefix | `read-filesystem.ts:276-299`, isolated actual V2 driver measured about 30 s before any V2 changes during investigation | Strict reader scans and validates prefix; V1 fix does not make it worse | Pre-review |

### Rejected Speculation

New indexes or persisted byte positions, cache invalidation, data-dependent
new driver sizes, shared in-flight processing, and full-file eager decode are
unneeded for the confirmed default TUI defect. There is no new fallback path.

## 21. Audit Contract

Audit the exact current revision and all affected behavior from the fixed R1
baseline, with the repository policy, user constraints and canonical template.
The plan and implementation release each require the independent auditor's
`No blocking findings` and `APPROVE`, recorded verbatim. Unrelated changes must
stay outside the implementation and commit. Commit only once verified, with
the specified Chinese message and hooks enabled.

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | Initial plan | None | INV-01 to INV-04, primary prefix phase + S1 |
| R2 | 4, 6, 11, 13, 18, 22 | B-01: tool-level original-size red/green; B-02: executable pre-R1 comparison including same/split-chunk lone CR and exhausted tail; add V1 attachment caller | No production concept, test slice, or file-plan change; isolated probes only |
| R3 | 1, 7, 16, 18, 22, 23 | Preflight exposed process-wide CPU contamination; observe only the main thread with the same threshold, proven red on pre-R1 and green under unrelated workers | No production changes, cases, helpers, or threshold increases. Two test timer calls change. Full baseline-to-target design retained. |
| R4 | 1, 2, 7, 13, 15, 16, 18, 19, 22, 23 | User explicitly excludes Preflight/workflow changes and any clock/load-sensitive additions. Withdraw task-added timing test entirely; preserve production and existing regression/A-B infrastructure | Removes S1 CPU-threshold test and its 65 MiB fixture. No new tests, clocks, thresholds or production concepts. R3 audit was interrupted, never approved or implemented. |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02 | §6、§11 可补记 V1 文件附件范围读取 | **BLOCK — R1** | `ses_dcf1974f1ffey9iKDU3Lycqrrr`, plan blob `74d382e6ae37e23e01dc7b8387f6df92d451c3e1` |
| 2 | R2 | yes | No blocking findings. | §18: “assert … total” 可改为 “assert … total exactness” | **APPROVE — R2** | `ses_dcf1974f1ffey9iKDU3Lycqrrr`, plan blob `d44beae5c7858285ac4ced520c89800a136cbd35` |
| 3 | R3 | interrupted by user | No verdict | No verdict | Superseded by user clarification | `ses_dcf1974f1ffey9iKDU3Lycqrrr` |
| 4 | R4 | yes | No blocking findings. | Opening baseline wording and original Push/HTTP quote | **APPROVE — R4，全范围计划审计。** | `ses_dcd91ba4fffeaxauK8jbBmB5Hz`, plan blob `e91dfccf6930286e77790387819796066c1efe5f` |

<details>
<summary>R1 independent verdict (verbatim)</summary>

## Blocking findings

### B-01 约两秒的验收只测了解析器，没有测生产 Read

- Violated invariant: INV-01。约 878 MB、偏移约 377 万行、`limit=45` 的首读，应在可比环境中验证 V1 Read 的耗时。
- Evidence class: observed
- Producer and execution path: 默认 TUI 的 `promptAsync` 进入 V1 `SessionPrompt`，模型调用内置 `read`；工具完成权限检查、文件采样、分页和结果构造后才返回。
- Source evidence: `packages/tui/src/component/prompt/index.tsx:1335`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:475`、`packages/opencode/src/tool/read.ts:427`、`:495`、`:570`、`:669`、`:709`。
- Canonical-plan evidence: §13 将原规模基准映射到默认 TUI Read；§18 的两秒门槛只包住 `readTextPage`。§16 的真实 V1 工具用例测的是另一份约 65 MiB 文件的用户态 CPU。
- Responsibility owner: V1 `ReadTool.execute` 是用户可见耗时的验收边界；共享解析器仍是修复点。
- Concrete behavioral consequence: 即使两项检查都通过，原规模的 `ReadTool.execute` 仍可超过目标。计划中的 1,382 ms 只覆盖文件流和解析器，不能闭合真实工具的耗时验收。
- Pre-R1 baseline behavior on the same path: V1 在同一工具调用内等待旧解析器逐字符扫描前缀，再构造并返回结果；R1 记录的原规模基线同样只测了文件流和解析器。
- Minimal correction direction: 用现有 V1 `run` 接缝对同一原规模合成日志记录可复跑的前后耗时和页结果，把大文件基准留在常规测试套件之外。

### B-02 字节扫描交接的兼容性验证不可复跑

- Violated invariant: INV-02、INV-03。深偏移切入正文时，须保留所选内容、行号和尾部预算行为，并有可执行的验证。
- Evidence class: observed
- Producer and execution path: V1 接受普通 `.log` 后把原始文件块交给共享解析器。最后一条跳过的行可以由孤立 CR 结束；正文和尾部也可以共用同一个物理块。
- Source evidence: `packages/opencode/src/tool/read.ts:491`、`:559`、`:575`；`packages/core/src/tool/read-lines.ts:101`、`:232`、`:264`、`:298`。现有混合分隔符测试从 `offset=1` 开始，见 `packages/opencode/test/tool/read.test.ts:588`；物理预算断言也从 `offset=1` 开始，见 `:539`。
- Canonical-plan evidence: §10 改变字节到解码器的交接；§13 和 §18 依赖 16,050 组完整 `ReadPage` 差分比较，但没有记录可执行命令、夹具生成规则或所测候选。§16 的新用例覆盖跨块 CRLF 后到达 EOF；§18 的大文件命令只断言正文、`totalExact` 和 `more`，物理字节数只打印，未比较。
- Responsibility owner: `createTextPageParser` 拥有 CR 状态、正文起点及物理块记账。
- Concrete behavioral consequence: 按 R1 列出的命令验收，仍可能漏掉切入处把孤立 CR 后的首字符一并跳过，或深偏移页提前结束后少扣边界块预算。这两处都在本次改动的交接位置。
- Pre-R1 baseline behavior on the same path: 解码路径会重新处理孤立 CR 后的非 LF 字符，并把原物理块长度传给尾部记账。
- Minimal correction direction: 记录并执行一条可复跑的基线与候选差分命令，覆盖孤立 CR 切入正文和深偏移后的整块记账，无需增加常规测试用例。

## Non-blocking findings

- §6、§11 可补记 V1 文件附件范围读取：`packages/opencode/src/session/prompt.ts:1273–1339` 会在模型调用前直接执行同一个注册 `read`。它与模型工具调用共用本次修复点，结果仍由各自现有调用方消费。

## Follow-up

- Native V2 仍走严格 UTF-8 和二进制检查，见 `packages/core/src/tool/read-filesystem.ts:273–301`。深前缀的校验成本与基线相同，留在本次默认 TUI 修复之外。

## Rejected speculation

- 无需新增索引、缓存或跨调用游标。逐块读取仍负责找到目标行；本次能省掉的是对未返回正文的解码和逐字符处理。
- BOM 剥离、严格解码与 outline 有各自现行契约；没有理由为它们新增失败后重读或备用扫描路径。

## Requirement and traceability coverage

- **生产入口已核实：** `packages/opencode/src/cli/cmd/tui.ts:847` 启动默认 TUI，`:991` 发现或拉起 daemon；提交走 `/session/{sessionID}/prompt_async`（`packages/sdk/js/src/v2/gen/sdk.gen.ts:4475`），经 V1 `SessionPrompt` 调用内置 Read。首个可消除的成本在共享解析器对跳过前缀的解码和字符循环，见 `packages/core/src/tool/read-lines.ts:195–222`、`:264–265`。
- **范围符合要求：** 一个生产文件、一个真实 V1 工具测试，无新增持久状态。R1 记录了生产 60 行、测试 80 行、最多 3 个新用例及含空行的平均行长检查；实际数值留待实现审计。
- **验证缺口：** S1 在真实工具结果上同时观察内容和 CPU，方向正确。原规模工具耗时及受影响边界的差分验证仍需补齐。本轮核对了源码、测试与只读 Git 证据，未执行 Bun 测试或性能实验。

## Primary-path and fallback verdict

字节扫描直接替换 V1 前缀的多余工作，仍由同一个解析器完成行计数、正文和尾部处理。严格模式、首读正文、outline 及现有结果投影沿用现有路径；无新增 fallback，诊断决策面为 0%。

## Release verdict

**BLOCK — R1**（plan blob `74d382e6ae37e23e01dc7b8387f6df92d451c3e1`）。补齐 B-01、B-02 后提交新修订做全范围复审；当前修订不得进入实现。

</details>

<details>
<summary>R2 independent verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- §18 的原规模工具探针核对了正文、偏移、续读位置、截断状态和 `totalLinesExact`。表格中的 “assert … total” 可改为 “assert … total exactness”；具体行数已由完整 `ReadPage` 差分核对。

## Follow-up

- Native V2 的深偏移仍需校验前缀，行为与基线相同。默认 TUI 使用 V1，本轮不调整 Native 路径（`packages/core/src/tool/read-filesystem.ts:273–301`）。

## Rejected speculation

- 无需引入文件索引、跨调用游标、缓存或备用读取路径。逐块读取仍用于定位目标行；优化只省掉未返回前缀的解码和逐字符处理。

## Requirement and traceability coverage

- **生产入口：** 默认 TUI 从 `packages/opencode/src/cli/cmd/tui.ts:847` 启动，经 daemon 的 `/session/{sessionID}/prompt_async` 进入 V1 `SessionPrompt`，最终调用共享文本解析器。文件附件范围读取也使用同一个 V1 Read（`packages/opencode/src/session/prompt.ts:1273–1339`）。
- **B-01 已解决：** R2 的隔离探针通过现有 `run` 接缝执行真实 V1 Read，用约 876.52 MiB 的合成日志读取第 3,770,001 行起的 45 行。计划记录的中位耗时为基线 **13,955 ms**、候选 **1,801 ms**。大文件探针留在常规测试之外。
- **B-02 已解决：** 核对了 §18 内嵌脚本与本地探针一致。差分对固定基线比较完整 `ReadPage`，涵盖块内和跨块孤立 CR、正文交接及尾部预算耗尽。
- R2 的改动仅补充验证与调用路径记录，生产设计和常规测试范围未变。候选生产补丁为 **41 增、1 删**，新增行平均 **30.07 字符**，低于原文件的 **31.37**，计算包含空行。常规测试仍计划新增一例。本轮核对了源码、探针和计算结果，未独立重跑 Bun 实验。

## Primary-path and fallback verdict

共享解析器仍是行计数、正文和尾部记账的唯一执行路径。字节扫描只替换 V1 跳过前缀时的多余工作；严格解码、outline 和结果投影沿用现有行为。无新增 fallback 或生产诊断分支。

## Release verdict

**APPROVE — R2**（plan blob `d44beae5c7858285ac4ced520c89800a136cbd35`）。批准仅适用于该计划版本；实际 diff、红绿验证和提交仍须经过实现阶段的验收。

</details>

<details>
<summary>R4 plan verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- `docs/plans/read-deep-offset-performance.md:18–20` 的“此前没有实现”已过时。当前已有 `ee588b55e`，§23 也记录了这次实现；应将开头改为描述固定基线及已保留的实现。
- §1 尚未逐字收录“允许 Push，并自行进行 HTTP API 测试”的原话。§13、§23 已涵盖该验证，现有 `.temp/read-httpapi-smoke.ts:17–66` 也确实经过 HTTP、V1 会话和真实 Read；可补齐原话及探针执行记录的定位。这属于记录修正，无需扩展实现。

## Follow-up

Native V2 仍逐段验证深前缀，见 `packages/core/src/tool/read-filesystem.ts:276–301`。该路径与固定基线一致，本次默认 TUI 修复没有增加其成本，继续作为独立后续事项。

## Rejected speculation

- 无需新增索引、缓存、跨调用游标或备用读取器。现有顺序读取负责定位，优化负责省掉未返回前缀的解码和逐字符处理。
- 不将任意存储、任意并发负载下的两秒响应变成硬性 SLA。保留原规模诊断基准，同时撤销常规测试中的固定 CPU 门槛，符合用户最新约束。

## Requirement and traceability coverage

- **生产入口已核实：** 默认 TUI 经 daemon，调用 `/session/{sessionID}/prompt_async`，进入 V1 `SessionPrompt`，最终调用旧版 Read leaf 和共享解析器。依据包括 `packages/tui/src/component/prompt/index.tsx:1335`、`packages/sdk/js/src/v2/gen/sdk.gen.ts:4475`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:487`、`packages/opencode/src/session/tools.ts:322`。
- **修复位置正确：** 基线先解码整块，再逐字符丢弃前缀；当前方案直接在共享解析器的前缀阶段扫描分隔符，复用 `finishLine`，并保留后缀的原物理块记账，见 `packages/core/src/tool/read-lines.ts:264–312`。
- **受影响行为覆盖完整：** 已核对 CRLF、孤立 CR、跨块交接、未终止末行、EOF、正文与辅助预算，以及严格解码和 outline 的保留路径。§18 的完整页差分探针仍覆盖原先 B-02 指出的交接位置。
- **Revision Delta 合理：** 相对最后已审计的 R2，生产文件保持同一 blob。R3 的时钟替换没有进入源码；R4 删除本任务新增的 24 行 CPU 测试，不增加生产分支、状态或测试用例。
- **验证仍针对原需求：** §18 保留真实 V1 Read 的原规模基准和固定基线对照；常规测试恢复全部 pre-R1 断言。已直接检查 CI 日志中的 `653944 > 550000` 失败及对应测试源码，撤销这个新增门槛有明确依据。

本轮核对了源码、固定基线、完整任务差分、探针源码及现有 CI 失败日志；未重跑 Bun、HTTP 或大文件性能实验。R4 实施后的定向测试、新候选 Preflight 和实现审计仍须完成。

## Primary-path and fallback verdict

共享解析器仍是唯一的行计数、分页和预算执行路径。字节扫描仅替换符合条件的宽松模式前缀处理；正文、辅助扫描、严格模式、BOM 剥离和 outline 沿用各自现行契约。

无新增 fallback，新增生产诊断决策面为 0%。

## Code quality verdict

计划阶段通过。保留的生产差分为 **48 增、1 删**，生产 blob 与此前已审计版本一致；新增行平均长度记录为 **29.708 字符**，低于基线 **31.372**，包含空行。R4 的最终测试差分目标为 **0 行、0 个新用例**。

已确认 `script/guard` 和 `.github/workflows` 相对集成基线没有差分。未引入公共接口、依赖或跨调用状态。

## Release verdict

**APPROVE — R4，全范围计划审计。**

批准仅适用于：

- 计划：`docs/plans/read-deep-offset-performance.md`
- Plan blob：`e91dfccf6930286e77790387819796066c1efe5f`
- 固定 pre-R1 基线：`d50ece36e8b91907d3a81690415116394688803b`

下一阶段按 R4 删除指定测试、完成验证和全范围实现审计，再执行提交及受现有门禁约束的 Push。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

- `packages/core/src/tool/read-lines.ts`: 48 additions, 1 deletion. Replace the
  permissive prefix's whole-chunk decoding with native LF/CR searches, then
  hand the same chunk's unconsumed text to the prior `processText` with the
  full chunk charge. The two advancing searches use chunk length as the absent
  delimiter position; `finishLine` remains the line-completion owner.
- `packages/opencode/test/tool/read.test.ts`: the 24-line test added in R2 is
  removed in R4. `git diff --exit-code d50ece36e --` for this path succeeds;
  earlier test evidence below records history only.
- This plan is the only additional file. No unrelated tracked work or temporary
  benchmark file is part of the task diff.
- Average added production line: 29.708 characters, baseline 31.372 (blank
  lines included). The shape guard initially reported `cc-excess` 27 vs 19;
  normalizing the no-delimiter result and separating the existing permissive
  branch into `processPermissiveChunk` restored 19 vs 19. Behavior, inputs,
  error paths and test seam remain the exact R2 design.

### Red-Green Test Evidence

In `packages/opencode`, ran `bun test --test-name-pattern 'reads a deep text page without spending CPU on skipped content' test/tool/read.test.ts`
before and after changing production. Red: result assertion succeeded, then
user CPU was **1,089,899 µs** against the 550,000 µs ceiling (1 failed).
Green: same test, no weakened expectation (1 passed, 2 assertions).

### Verification Commands and Results

| Command | Working directory | Actual result |
| --- | --- | --- |
| `bun test --timeout 30000 --only-failures test/tool/read.test.ts` | `packages/opencode` | First concurrent run: 84 pass, existing `omits the image when the resizer is unavailable` timed out. Isolated it unmodified with `bun test --timeout 30000 --test-name-pattern 'omits the image when the resizer is unavailable' test/tool/read.test.ts` (1 pass). Complete serial rerun at the original timeout: **85 pass, 397 assertions, 21.62 s**. |
| `bun test test/tool-read-filesystem.test.ts test/tool-read.test.ts` | `packages/core` | **32 pass, 246 assertions**. |
| `bun typecheck` | `packages/core` | Pass. |
| `bun typecheck` | `packages/opencode` | Pass. |
| `READ_PROBE=diff-live bun ../../.temp/read-deep-offset-audit-probe.ts` | `packages/core` | **16,052 cases** match fixed baseline, including same/split-chunk solitary CR, full page fields, and exhausted tail budget. |
| `git diff --check d50ece36e -- packages/core/src/tool/read-lines.ts packages/opencode/test/tool/read.test.ts docs/plans/read-deep-offset-performance.md` and scoped `git diff --numstat d50ece36e` | root | Code whitespace clean; 48+/1- production, 24+/0- tests, 1 test case. Plan checked again with staged diff before committing. |
| Guard `script/guard/shape.ts` measured on pinned `git show` and actual file, with added lines counted from `git diff --unified=0` | root | `cc-excess`: 19 -> 19. Production/test and added-line average budgets all passed. |

### Original Feedback-Loop Result

- In `packages/opencode`, the section 18 `READ_PROBE=tool-live` command ran the
  actual V1 tool on 876.52 MiB, offset 3,770,001, limit 45. All content and
  continuation assertions passed; wall times **1,600 / 1,702 / 1,574 ms**,
  versus baseline **13,955 / 13,563 / 18,983 ms**. Median **1.60 s** (8.7x
  faster). Peak process RSS in this harness: **1,312 MiB** in both processes.
- In `packages/core`, the minimized section 18 `bun -e` loop verified both
  selected lines, exact total and unchanged 68,157,463 bytes, at **171 / 172 /
  120 ms** total CPU versus original **1,124 / 1,150 / 1,062 ms**. Pass under
  400 ms with the same 16 KiB stream driver.

### Actual Secondary and Replacement Path Inventory

Before the offset, the old permissive decoder/character skip is replaced by
byte scanning. The existing decoder performs all returned-text and auxiliary
parsing, and continues to own strict and file-head BOM stripping modes. Outline,
non-text tools and the attachment adapter retain their existing branches. No
new alternate success, diagnostic, persistence or configuration paths. No
separate user workaround was added or remains in the changed code.

### Remaining Unverified Items

The original production log and arbitrary cold storage/concurrent throughput
are unverified. The representative synthetic probe did not clear the OS page
cache. Native V2 prefix performance remains the documented follow-up; the Core
regression verifies its behavior, not a speed claim.

### Current Integration and Timing Rework

With explicit user permission, `git rebase --autostash origin/dev1-smark`
replayed the two local commits on `2fe6ee49e6c153655f954ce621348331c0378012`.
`git range-diff` verified unchanged patches; pre/post hashes of pending tracked,
staged and untracked inventories matched. Read is `ee588b55e`, and the unrelated
Apply Patch commit is `c71e63c94`. Both remain in the branch as requested.
HTTP Read passed again on pinned Bun 1.4.4 after integration.

Preflight `https://github.com/SMARK2022/opencode/actions/runs/46686087598`
completed with basic/extended/aggregate performance and rules all passing.
Linux reported 5,460 passing tests, 45 skips and the single S1 clock-scope failure above.
The R3 clock substitution was never implemented; its plan audit was interrupted.
R4 removed the task-added test after exact-revision approval. Prior R2 code and
benchmark evidence remain valid for the unchanged production path; the final
existing test suite contains no new CPU SLA. The existing Preflight implementation,
workflow, A/B workloads and limits are unchanged. Re-run that same gate on the
new candidate and push only when all its required jobs pass.

R4 verification: on pinned Bun 1.4.4, the full existing V1 Read suite passes
**84 tests / 395 assertions** in 17.51 s. The isolated complete-page differential
again passes all **16,052 cases**. `git diff --exit-code 2fe6ee49e -- script/guard
.github/workflows` succeeds. Production hash remains
`04ddb54638f1b05f381f7ab7ccbc5385cb6d4531`; no source behavior changed in this
rework, and no additional original-size run is needed. R4 preserves the prior
HTTP smoke after rebase: actual POST create 200, prompt_async 204, GET messages
200, two completed Read calls and correct EOF, 13 assertions, 5.58 s.

Continuation instruction (user, after implementation audit):
“自行完整进行，避免在没有完全实现的时候，进行不必要的重型测试。”
The new test was run narrowly before the implementation; comprehensive checks
and the final original-size probe followed the complete repair. The commit step
uses existing verification evidence plus mechanical scope checks.

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R2 | yes | No blocking findings. | §16 precise test-assertion wording | **APPROVE — R2，全范围实施审计。** | `ses_dcf08e66cffePO65l6f6WqYq3w` |
| 2 | R4 | yes | No blocking findings. | Correct prior CI total to 5,460 pass / 45 skip / 1 fail | **APPROVE — R4，全范围实施审计。** | `ses_dcd8cb04bffeuMQF4L4wCJ9ZiW` |

<details>
<summary>R2 implementation verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- R2 §16 可把“直接断言起止行号”写得更准确：新用例断言起始偏移、两行正文、精确总行数和末页状态；已有偏移用例直接核对显示行号（`packages/opencode/test/tool/read.test.ts:699–737`）。

## Follow-up

- Native V2 仍对深前缀执行严格 UTF-8 和二进制检查，行为与基线一致（`packages/core/src/tool/read-filesystem.ts:273–301`）。默认 TUI 的性能修复不涉及这条路径。

## Rejected speculation

- 无需索引、跨调用游标、缓存或备用读取器。顺序读块负责定位目标行；本次省掉的是对未返回前缀的 UTF-8 解码和逐字符处理。

## Requirement and traceability coverage

- **生产入口：** 默认 TUI 连接 daemon，普通提交走 `/session/{sessionID}/prompt_async`，由 V1 `SessionPrompt` 调用内置 Read；文件附件的范围读取也使用同一个工具（`packages/opencode/src/cli/cmd/tui.ts:991`、`packages/sdk/js/src/v2/gen/sdk.gen.ts:4475–4476`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:475–498`、`packages/opencode/src/session/prompt.ts:1278–1340`）。
- **修复点：** V1 把原始文件块交给共享解析器。基线在丢弃前缀之前先解码并遍历字符；当前实现直接在这里扫描分隔符，复用 `finishLine`，并把未消费的后缀和原块大小交给原解析流程。跨块 CRLF、孤立 CR、未终止末行和尾部预算仍由同一解析器处理（`packages/opencode/src/tool/read.ts:570–584`、`packages/core/src/tool/read-lines.ts:125–144,264–312,345–378`）。
- **验证：** 独立核对了批准版 R2、实际 diff、探针源码、红绿运行日志及其源码快照。红绿两次使用同一测试文件，红版生产代码与固定基线一致。实施记录给出：基线用例耗费 **1,089,899 µs** 用户态 CPU，超过 **550,000 µs** 上限；修复后通过。原规模合成日志的真实 V1 Read 中位耗时为 **13.955 s → 1.60 s**，另有 **16,052** 组完整分页结果与基线匹配。两包定向测试和类型检查结果见 `docs/plans/read-deep-offset-performance.md:667–696`。本轮未独立重跑 Bun 命令；原始私有日志和冷盘耗时仍未验证。

## Primary-path and fallback verdict

字节扫描只接管宽松模式下无需返回的前缀。正文、尾部计数和输出投影沿用原路径；严格解码、文件头 BOM 剥离、首屏 outline 和非文本分支保持原行为。无新增 fallback 或诊断分支。

## Code quality verdict

生产 **48 增、1 删**；测试 **24 增、0 删**，新增 **1 例**。新增生产行平均 **29.71 字符**，低于基线 **31.37**，含空行。未新增依赖、公共接口或跨调用状态；权限、取消及流清理仍由原调用链负责。

## Release verdict

**APPROVE — R2，全范围实施审计。** 仅适用于本次核对的计划 `00004b7c7d8c`、生产文件 `04ddb54638f1` 和测试文件 `24f2fd1df18d`。将本裁决写入 §24 后，只提交这三个任务文件；并行工作区改动不在批准范围内。

</details>

<details>
<summary>R4 implementation verdict (verbatim)</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- `docs/plans/read-deep-offset-performance.md:822` 将上一轮 Linux 测试数记为 **5,468 pass**；实际归档日志为 **5,460 pass、45 skip、1 fail**，见 `.temp/read-preflight-current/logs/测试-packages-opencode-全量-静态依赖图-1.log:1438–1442`。这是记录修正，不影响本次实现判断。

## Follow-up

- Native V2 仍逐段校验深前缀，见 `packages/core/src/tool/read-filesystem.ts:276–301`。该路径与 pre-R1 基线一致，本次默认 TUI 修复未增加其成本，继续作为独立后续事项。

## Rejected speculation

- 本次优化无需文件索引、缓存、跨调用游标或备用读取器。现有顺序读取负责定位目标行，字节扫描省去未返回前缀的解码和逐字符处理。
- 任意存储和并发负载下的固定两秒 SLA 超出原需求。原规模诊断基准与常规测试中的固定 CPU 门槛应继续分开。

## Requirement and traceability coverage

- **生产入口已核实：** 默认 TUI 调用 `promptAsync`，经 `/session/{sessionID}/prompt_async` 进入 V1 会话执行，再调用原有 Read。依据为 `packages/tui/src/component/prompt/index.tsx:1335–1347`、`packages/sdk/js/src/v2/gen/sdk.gen.ts:4475–4476`、`packages/opencode/src/server/routes/instance/httpapi/handlers/session.ts:475–498`。文件附件范围读取也使用同一个 Read，见 `packages/opencode/src/session/prompt.ts:1279–1341`。
- **修复归属正确：** V1 在 `packages/opencode/src/tool/read.ts:575–581` 调用共享解析器。新代码在前缀进入解码器之前扫描 CR/LF，复用 `finishLine`，并把剩余字节连同原物理块大小交回原解析流程，见 `packages/core/src/tool/read-lines.ts:264–312`。
- **边界行为已覆盖：** 核对了 CRLF、孤立 CR、跨块交接、未终止末行、EOF、零行窗口、正文及辅助预算。严格模式与 outline 保留现行路径。
- **R4 差异已核实：** 对比批准版快照与当前计划，变化为审批记录、已执行结果和此前指出的记录修正。生产 blob 保持不变；测试仅删除本任务新增的 24 行 CPU 门槛用例，最终与 pre-R1 完全一致。

已直接核对已有工具执行记录、退出码及红绿源码快照：

| 验证 | 核对结果 |
|---|---|
| 原始回归反馈 | 同一测试在基线为红，修复后为绿；红版生产源码与 pre-R1 一致 |
| 原规模真实 V1 Read | 基线中位 **13.955 s**，最终实现中位 **1.600 s**；正文及续读断言通过 |
| R4 V1 Read 套件 | **84 pass，395 assertions，0 fail** |
| Core Read 两个套件 | **32 pass，246 assertions，0 fail** |
| 完整分页差分 | **16,052 cases matched** |
| Core、opencode 类型检查 | 均退出 **0** |
| rebase 后 HTTP smoke | **13 assertions**；两次 Read、续读及 EOF 通过 |

原始私有日志和冷盘耗时仍未验证；本轮复用了已核实的执行记录，未重跑大型性能实验。

## Primary-path and fallback verdict

共享解析器仍是分页、行计数和预算的唯一行为来源。新增字节扫描只处理符合条件的宽松模式前缀；正文、辅助计数、严格解码及 BOM 剥离继续使用原有契约。

无新增 fallback、失败后重试或成功默认值；新增生产诊断决策面为 **0%**。

## Code quality verdict

通过。

- 生产 **48 增、1 删**，合计 **49 行**，低于 60 行上限。
- 新增行平均 **29.708 字符**，低于原文件 **31.372 字符**，包含空行。
- 最终测试差分 **0 行、0 个新用例**。
- 已核对形状检查结果，`cc-excess` 保持 **19 → 19**。
- 公共接口、依赖、权限、取消和流清理均保持原路径；Preflight 与 workflow 相对集成基线无差分。

## Release verdict

**APPROVE — R4，全范围实施审计。**

批准仅适用于本次核对的：

- 计划 blob：`f91c9b08eb8411eefc697c3eaa830a36b6cfb7b7`
- 生产 blob：`04ddb54638f1b05f381f7ab7ccbc5385cb6d4531`
- 测试 blob：`89e59be1165e6f91f837a5ebc7147b2b297349f1`
- 固定 pre-R1 基线：`d50ece36e8b91907d3a81690415116394688803b`

可记录本裁决并进入提交及既有 Preflight 流程。**新候选 Preflight 尚待执行和验收**；上一轮 `46686087598` 因已撤销的计时测试失败，本裁决不将该轮标记为通过。

</details>
