# Canonical Implementation Plan: Unified Session Cold Archive

> Status: verified
> Revision: R37
> Approved revision: R37
> Audit mode: full-scope
> Requirement source: user requests and clarifications quoted in section 1; `docs/guides/workflow.md`
> Target terminal state: verified-implementation-and-commit
> Implementation allowed: no further material changes without revision or rework
> 用户补充边界：Workflow、Guard、test:ci 均不得修改；原拒绝条件、超时和性能标准不变。保留完整存储、进度和测试初始化修复，复用列表请求查询，修正已复现的异步错误断言，移除已完成定位的测试文件观察器。最终以本候选未放宽的完整 preflight 为准。
> Last updated: 2026-12-13

**Authority.** R37 requires <6.5 GB under the latest GOAL continuation, >=50% reduction on the retained source snapshot, scan times <=1.30x, a passing unchanged preflight performance gate, at most 18 production paths and separately at most 640 production and 640 test additions. Only the primary agent edits code. R25's one-time performance waiver is historical.
The current design withdraws step-finish row archival and its query machinery; retains atomic Event/other-Part archival, existing field codecs and bulk readers; and uses existing directory membership for reopened-assistant generation state. The whole target relative to the fixed baseline is specified below. Previous approvals are historical; this exact revision requires independent full-scope approval.
Fixed pre-R1 HEAD: `f37e94dd26d3e179add3b4adadc5cb4d0d70f4ea` (session-start HEAD and reflog).
R25 was committed as `34b9cd971e7241f353b23ce3dad4a3ee30d3ecda`; its CI comparison used `d622a48509a1bd8a9341bb4bd61c4d83dbd2ed7e`. During continuation the shared worktree moved to `d41df932ba`, retaining this task's changes in the index. Preserve other work, including the resolved message-v2 content and unrelated guard edits.
Existing field freeze/expand, durable Event publication, SQL selection and their shipped tests are the starting behavior. Unrelated worktree changes are not part of this plan.

## 1. Verbatim Requirement

The stable requirement consists of the following user instructions and the precise definitions subsequently requested by the user.
> 当前呢，我们这个项目，我们的完整的这个数据库已经达到了8.2个G左右，所以我目前觉得这个数据库里面应该还有很多东西可以被有效的去进行，按照这种冷存储的方式进行压缩掉。但是目前还是有很多的东西，所以你去看一下。然后因为我也尝试过直接使用7Z通过压缩工具去对数据库整个压缩，相对压缩率甚至能达到50%，甚至更低。所以本身你可以看到应该是有很多这种冗余的一些信息去留存的。按理来说，我最终所期望的一个压缩目标呢，是大概在4GB左右。然后你不要对原始的这个文件进行操作，你如果需要操作，你可以把它复制到D盘的我们的全局的缓存文件夹里面，也就是D盘的TEMP里面的Open Code文件夹。然后你不要复制很多份，我觉得你就对一份进行调研就OK，然后调研，然后每一次如果你要去进行一些尝试啊，一些测试，你都可以把它更新到一个另一个文件里面，然后每一次都更新那一份，就不要去创建更多副本了，要不然的话会影响空间。然后你可以自己去看一下到底怎么回事，我们之前也进行过很多轮的这个冷存储的一些优化呀，巴拉巴拉的，你再去看一下，我希望预期的这个压缩目标是打开在4GB以下。
> 请想一想，你看一看，那目前我们都做了哪些的一个调整，使得它达到这么高的一个收益呢？按照我的理解，因为我们这套流程需要被附加以及实现在我们整体的工程逻辑里面。换言之，这么一套这个压缩的一个算法呢，按理来说应该去完整地兼容到我们的 session 的存储以及读取等等这种 schema 里面。所以你完整地分析一下，看一看，你这些内容呢都是在哪个地方所切入的。就比如说你说当前事件归档收益，那什么叫归档呢？什么叫事件归档呢？事件归档会影响之后的读取吗？那事件归档是怎么归的呢？有没有什么既能够方便写入又能够方便读取的一些方式呢？或者说直接利用冷热存储这种方式也是可以的。然后跨包重组这个东西，如果去重组的话呢，那我们不同的这个包，我们要怎么去读取、写入以及区分呢？还是说怎么干？你去想一想。然后还有这个归档 owner 股价，巴拉巴拉这些东西，这些东西你想一想到底是什么情况呢？什么叫归档 owner 股价。你去完整地结合我们整条这个，你可以看一下当前完整的这个压缩链路，然后你在压缩以及读取链路，你再看一下结合读取链路，你再想一想当前你这些实现的这些压缩的机制如何被嵌入在当前的这一套算法里面，而且又不会过高地提高一些这种不必要的重复的加解压缩。
> 请注意一点，你不要直接去进行编辑修改哈，我没有让你去进行编辑。
> 你的任务是完整调研，并且可以按照First Principle Plan的原则形成完整的方案。那相应的First Principle Plan的原则呢，你可以在相应的Document里面有个Guide，里面有一个Workflow，规定了什么叫做Approved Plan Only的那么一套状态机制。所以请你遵循那套状态机制进行，不要只看First Prin- line principle。
> 但我可以授权你的相应的一个操作，你可以进行。你可以进行完整的plan的，先进行完整的plan的一个撰写，因为当前上下文有限制，所以你要完整撰写相应的plan。
> 注意一点，我希望整体兼顾效率和这种压缩率。效率指的是，我希望对生产的过程中尽量避免大幅度增加它的延迟。就比如说我要去 search 一些东西，或者说我要去后面再做一些其他东西，比如说全库的一个消息扫描啊，避免把它这种时间拉得过大。就按理来说，现在全库扫描可能用时也不会特别长，但是我也希望你不要把它变得过长。
> 我说过了，你整体你现在不要。你当前光你的这些东西你都占了20个G，这是不被允许的。你占了20个G之外，好像我不知道这个，是不是又占了一个12个G的东西。我认为这是不能被允许的。我认为你整体的实验空间不得大于20GB。

The user explicitly selected “继续完整 R8（推荐）” after the seven-round audit record, authorizing one additional complete revision and independent full-scope audit without relaxing capacity or compatibility. The user later authorized deleting the failed intermediate and, after verification, the then-existing research copy. The previous run's checkpoint totals did not measure its true high-water mark; see round 8 below.

Earlier binding constraints remain in scope: preserve the original database and live instance, stay within 15,000,000,000 bytes of experiment storage and one baseline/one candidate, and maintain no dependency fork. The later explicit authorization permits isolated CLI/Daemon fixtures. During planning the only authorized repository edit is this canonical plan.
The 2026-12-02 instruction authorizes implementation after exact-revision approval and a task-only commit after implementation approval. The subsequent GOAL authorizes one normal push per candidate to trigger preflight, not merging into the main line or pushing an already-passed candidate again.

Latest requirement, user GOAL continuation (supersedes the absolute 4 GB gate):
> 请注意这点，你不需要完全达到4GB，同时保持相应的所有的修改hunk尽可能的精简，尽可能的短，不要大规模的去调整接线或者影响生产的逻辑。同时，如果是一条干净的主线，就避免把它拆开成很多条判断逻辑，也就是能用一条主线解决的事情，就不要用if else加分支的逻辑去实现。主线中能包含尽量少的if else就使用尽量少的if else。不要去为了一个用户没有提出的需求，扩大相应的逻辑内容。同时你要按照SVD或者PAC的原则进行，就是哪些内容收益大且实现小，就保留什么。剩下的你实现的接线很复杂很复杂，实现的收益可能在几十MB，那种东西就不要去再包含再实现。请注意这些内容，保持你最终的修改的hunk的数量和长度尽可能的小，尽可能避免对我们的主逻辑进行破坏性改动。请注意这些内容。但是我认为你既然当前已经能够实现，大概压到3637301248字节，那我认为你的我对你的要求至少是体积减少50%以上。也就是说我，因为当前仓库肯定又变大了，但是我对你的要求是体积减少50%以上。 任何改动行数可能超过300行的生产代码改动的一些提案，都应当被准确的思考，这个压缩的优化是否必要，也就是说它是否是接下来只能进行的唯一的选择。如果不是，你应该去撤销掉这个方案逻辑。

### Current requirement update (2026-12-02)
> 我希望修改文件数不要超过。生成文件修改文件数，最好不要超过18个文件。同时修改函数尽量避免超过640行代码。与此同时，测试修改函数尽量避免超过640行代码。同时我希望现有的新数据库能够降低到6GB以内。
>
> 同时相应的投影扫描以及各类扫描内容时间，避免增加超过百分之二十。
>
> - **目标终态**：<verified-implementation-and-commit>

Subsequent user clarification in the same GOAL:
> 上限上调到25%，完整完成相应的任务我希望修改文件数不要超过。生成文件修改文件数，最好不要超过18个文件。同时修改函数尽量避免超过640行代码。与此同时，测试修改函数尽量避免超过640行代码。同时我希望现有的新数据库能够降低到6GB以内。

Latest experiment-space clarification (supersedes the earlier 20/10/12 GB figures):
> 说错了，那就十五GB吧，不应该超过十五GB。

The **15,000,000,000-byte total experiment high-water** includes the baseline,
candidate, compressed representations, journals and task temporary files. The
finished-database gate is now below 6.5 GB; the latest scan gate is at most 30%.
Only one baseline and one candidate may be retained, each in one disk
representation at a time; a compressed baseline replaces its raw lab copy.

The user supplied the full `docs/guides/workflow.md` GOAL contract in the same
message. That instruction replaces the earlier approved-plan-only terminal state
and unlimited audit-round authorization: at most six plan rounds and three
implementation rounds for this updated requirement, with full-scope independent
review and task-only commit after verification. Keep all still-applicable original
compatibility, dependency, live-data, worker-isolation and experiment-space constraints.

Subsequent explicit authorization in the current session, in response to the
question about additional full-scope plan audits while preserving all hard limits:
> 继续审计，不限次数（推荐）

This supersedes the six-round plan-audit limit for this GOAL. Preserve the complete
round history and every acceptance limit; implementation auditing remains required.

The user subsequently approved the task-specific commit-size exception, answering
the question about `Guard-Allow-Large` while retaining all checks and the 18/640/640
ceilings: **“授权本次规模放行 (Recommended)”**. This authorizes that trailer for this
task only; it does not waive code rules, hooks, audits or verification.

Earlier execution constraint, verbatim: **“禁止做任何后续的实验，我再说一遍。”**
The current instruction below permits short verification and requires preflight.
Reuse existing artifacts; no repeated full-corpus experiments, extra database
copies, live writes or local application/Daemon startup are authorized.

Latest user correction (2026-12-03, repeated verbatim in the current turn):
> 任何修改等等内容均应当由你自己去完成，因为它本身会扩展或者扩大修改面，请你注意这点。你应当自己去实现代码，自己去调整修改代码。我已经说过了，生产文件修改数不要超过十八个，当前好像实现的各个内容都很多很多很多，我觉得这是不必要的，且涉及到了或者新增了一些不必要的一些东西，请你注意这些内容。我觉得他实现的方法实现的内容并不好。你比如说你现在你可以直接运行一下 Gate，看一看你有没有违背 Gate 的一些原则。

At most **18 production paths including generated artifacts** is now a hard
acceptance limit. Every edit is owned by the primary agent; independent auditors
remain read-only. Production and test additions must each stay at or below
640 lines. Count tracked and untracked task files, report additions/deletions
separately, and preserve behavior rather than hiding changes in generated output,
minified lines, or unrelated file moves.
Capacity is strictly below 6,500,000,000 bytes and still at least 50% smaller than
the same source snapshot, including all required sidecars. All affected scan
workloads must preserve results and stay within 1.30x under the user's execution
limits, as reconciled in the final audit; search, projection, stats, hydrated export and Event history are separate
workloads, not an averaged score. R14's slower stats scan does not pass this gate.

### Historical R25 Verification Authorization

Question presented to the user, verbatim:
> 不再做任何实验。当前容量、18/640/640 预算和功能回归已通过，最终代码的“扫描增幅≤30%”尚未获得确认。是否授权本次将这一项明确记录为未验证，按现有验证结果完成审查和提交，不宣称性能门槛已经通过？

The user answered, verbatim:
> 按现有验证完成提交

Original question-tool record: Session `ses_e29993245ffe7DjFf0ky3T6Sr7`, Message
`msg_241ef97460013DbvJvbzmwDMJ6`, Part `prt_241f02f3c001a24ABndTwzj4Z3`, call
`call_811e18db3d3642dc862be364d0efc6d2`. Its completed tool metadata contains
`answers: [["按现有验证完成提交"]]`; the immutable readonly source is the original
`C:\Users\Lenovo\.local\share\opencode\opencode.db` conversation record.

This authorizes completion using existing verification, with final numerical
performance confirmation explicitly unverified. It supersedes the requirement to
obtain new final performance trials before release for this task only. Preserve
the historical failed/incomplete samples and all other requirements: capacity,
18/640/640 budgets, behavior, independent implementation review and normal commit
hooks. No experiment or benchmark is restarted. The approved R25 implementation
design, production scope and tests are unchanged; this is a user-authorized release
condition update, not a claim that the 30% target has been measured as satisfied.

### Current Requirement Update: R26
> 这是你的问题，你应当撤回对应的修改，要求不得导致我们性能基线的退化。也就是出现这种大幅增幅的问题。请注意这点，之前我对你的说的这个什么30%等等一些东西，这个东西你可以不遵循，但是你不能造成现有的各类这个场景的这个性能报告的一个退化，或者说这个显著退化。
>
> 同时，相应的数据库的大小，我放宽到6.5GB。
>
> 我希望修改文件数不要超过。生成文件修改文件数，最好不要超过18个文件。同时修改函数尽量避免超过640行代码。与此同时，测试修改函数尽量避免超过640行代码。同时我希望现有的新数据库能够降低到6.5GB以内。
>
> 同时相应的投影扫描以及各类扫描内容时间，避免增加超过30%,同时应当确保preflight对应的性能基线通过，即不造成相较于基线的显著退化。

The latest complete instruction controls: capacity <6,500,000,000 bytes, scans
<=1.30x, and a passing preflight performance baseline; retain 18/640/640 limits.
The user still requests verified implementation and commit. A wholesale feature
rollback is not the selected route because it would discard the retained compression
requirement. First withdraw the changes responsible for normal-path regressions.
Existing preflight run 47404613177 is the executed red feedback: head 34b9cd971e,
base d622a48509a1, 15 A/B rounds, no scenario errors. List/open wall ratios are 1.41,
tools 1.31; list/open max-block ratios are 2.66/2.52. The complete saved report is
`D:\Temp\opencode\preflight-34b9cd971e72\bench.json`. No R26 production edit is made.

Latest execution instruction, verbatim:
> 用户现在不在这里了，因此你不要进行任何 question。
> 你接下来实现的代码必须比现在更简单，更优秀。
> 验证简单做，一分钟就验证完的那种逻辑，不要给我反复跑大量的，一次跑半个小时，一次跑半个小时，一次跑十分钟这种逻辑，这很浪费时间。

Current GOAL commit/push instruction, verbatim:

> 最终，你应该进行Commit Commit，每次Commit之后都进行一次Push尝试。请注意，如果你这个Push之前的Preflight已经通过了，那就不要再Push，不要再Push第二遍，把这个东西合入主线。如果没有被Push过，那就进行一次Push触发Preflight，不要运行其他命令，就运行一次Git Push去触发Preflight。如果Preflight通过就没有问题，视为任务结束。如果Preflight出现了红色测试，如果不是你引入的，你可以去重新运行。你应当撤回对应的Commit进行调整修改，再重新Commit。请注意，不得追加Commit，不应当浪费大量时间在各类全量实验上。

### R26 Plan Audit: Round 1

Invocation `ses_dbd39d79affe3kmywsiGjs3k0E`, full scope. B-01 (Blocking):
“R26 尚未处理已测出的 Event／字段扫描退化”. NB-01 (Non-blocking):
“文件预算表的加总应修正” (642 versus the 640 ceiling).
Follow-up: existing cold Text preview, stats spread-append overflow, historical
migration order, cross-host coordination, sync streaming and probe exit behavior.
Release verdict, verbatim:

> **BLOCK — `docs/plans/unified-session-cold-archive.md` 的 R26 尚未获得计划批准。**
> 保留 B-01。完成针对性计划修订及短反馈后，再按完整原始范围复审；继续保持 `Approved revision: none`、`Implementation allowed: no`。

### Latest Revision Delta: R37
> 你所调整以及提交的内容现在当前红色测试了，Mac OS 上去检查。你可以进行相应的检查以及分析，当前又进入到了 commit 的构建阶段。我认为你当前做的操作应当是去检查，在生产代码、测试代码、修改行数不超过一半，一共不超过120行的情况下去解决这些问题。
> OK，你可以将当前的内容进行一次这个push。
用户在「R37 发布后修复」确认框回答「允许本次例外 (Recommended)」：保留已发布的 R36，只新增一笔含本方案与 cold-store.ts 的修复提交，向临时分支推送一次触发 Preflight，并在该分支运行现有 test.yml 验证 macOS；不推送业务分支或触发发布。
R36 was independently verified, passed Linux Preflight 49077170752 and was subsequently published by explicit user request (1a354c3d0a5470ef4e5fcc372db27fd145184cfc on origin/dev1-smark). The new failure is in post-push macOS jobs, not an unmerged failed candidate. Keep the full fixed pre-R1 design, prior findings/resolutions and measurements; make a bounded corrective commit relative to that published parent without rewriting shared history. Reuse the same plan and 34-path inventory, changing only this record and core/src/storage/cold-store.ts. This correction <=60 production and <=60 test lines (insertions plus deletions; <=120 combined). Planned +3/-2 production, no test edits. No other owners or changed format. Earlier blank lines compacted only.
INV-17 -> Core SQLite archive tuple iteration -> existing Session creation/projector, Event replay, readonly history and verification regressions. Test run 49078674373 retry: 224 Core and 796 Opencode failures, repeated SQLiteError: no such table: jsonb_each; parent test 49011286135 passed. Both Darwin artifacts in build 49078674370 fail POST /session (500); no direct SQL detail in those smoke logs. SessionShare.create -> session.ts:518 publish -> core/event.ts:309–313 Archive.events ID check prepares even for an empty block table. cold-store.ts:3130 and :3291 introduce unsupported JSONB iteration for logical reads and verify respectively; verify classifies query exceptions as corrupt payloads. Preserve typed joins, RETURNING and full expansion, payload bytes, filters, field decoders and explicit corruption diagnostics.
Repair the SQL source for both sites: one local frameRows(SQL | Buffer) for json_each(CAST(... AS TEXT), '$.rows') over already validated UTF-8 bytes. blockRows supplies archive_decode; verify passes its decoded bytes. The prior memberList helper iterates flat ID lists only. No version check, alternate success path, platform switch, new dependency, data migration or cache. Keep unhex and tuple extraction. SQL iteration can parse text differently from binary, so use actual typed fixture equality and normal performance preflight, not a fresh corpus run.
Plan-stage red/control (packages/core, bun run - and python -): captured Part and Event SELECTs plus verify membership SQL from Database.layerFromPath(':memory:') and replayed with bound parameters on SQLite 3.50.4, supplying decoded fixture bytes at the scalar boundary. All three fail preparation even on empty tables. Substituting only portable iteration passes empty and populated queries, Unicode nested data, fractional time, binary key and stats. Local Bun 1.4.4 has SQLite 3.53.4. Reuse existing failing macOS cases, no new mock, weakened assertion, threshold or CI change. After approval repeat with actual output, bun test --timeout 30000 ./test/database-migration.test.ts ./test/event.test.ts ./test/session-projector.test.ts and bun typecheck in packages/core; bun test --timeout 30000 ./test/server/httpapi-session.test.ts --test-name-pattern 'serves lifecycle mutation routes' in packages/opencode. Root: task diff checks, original Gate, independent implementation review, scoped commit and single normal temporary Preflight push. Verify the actual selected jobs and disclose macOS artifact coverage separately.
### Previous Revision Delta: R36

User follow-up after R35 acceptance (2026-12-13), verbatim:

> 1. 批量解冻实际上在逐条重复解压
> 优先级：高
> 涉及 packages/core/src/storage/cold-store.ts:1462、3253–3267。
> 当前执行链路：
> 读取归档 Part
>   → thawPartRows
>     → 逐条 promote
>       → 再次读取归档 Part
>       → detach
>         → 再次读取归档 Part
>       → 写回物理表
>     → 再次读取物理行
>     → 恢复字段
> 假设一个压缩块包含 100 个 Part，而当前需要恢复其中的 30 个，那么同一个压缩块可能被反复解码。
> 本来批量归档的优势就是共享压缩和减少重复工作，这里却在恢复阶段重新引入了重复工作。
> 更合理的方向：
> 按块定位
>   → 每块解压一次
>   → 选出需要恢复的成员
>   → 批量转移所有权
>   → 批量恢复字段
> 这是我认为最值得优化的地方。
> 2. 全库展开存在重复扫描定位表的风险
> 优先级：高
> 涉及 cold-store.ts:3332–3341。
> 当前每恢复一个块，都会执行类似：
> SELECT id FROM part_loc WHERE b = ?
> 但 part_loc 的结构是：
> CREATE TABLE part_loc (
>   id TEXT PRIMARY KEY,
>   b INTEGER NOT NULL,
>   parent INTEGER NOT NULL
> ) WITHOUT ROWID
> b 没有独立索引。
> 因此逐块展开时，存在反复扫描大量定位记录的风险。
> 更值得注意的是，现有块本身已经保存了 first_id 和 last_id，可以优先复用已有范围信息，减少重复查询，而不必直接增加新索引和存储负担。
>
> 针对这块逻辑进行一下那个调整，使它更加 unify，同时精简一些不必要的一些这个逻辑啊，以及读取啊，各种内容。你可以针对这些调整一下，你可以先将你的 commit 去撤回回来，然后再去简化或者说去调整对应部分的实现。

R35 / 531863987797b16db07f8ef947a4256cec2a8441 passed Preflight 49036246116. Per the follow-up, soft-reset only that local candidate to 37eadd0fbbced4fee09a41f7f11528dc192ae3fe, retaining all task content and unrelated staged work. New requirement, fresh audit. Keep all preceding audit findings and resolutions, original pre-R1 baseline, full target and limits. Only historical blank lines reflowed. Sections 7–19 now include INV-16. No updates to codecs, compression schedule, schema, dependencies, Gate, test:ci, public protocols or persisted format. This is not a new corpus experiment.

### Previous Revision Delta: R35
The prior approved implementation 0d8683542150 failed its single Preflight 49031102608 and was withdrawn by soft reset to 37eadd0fbbced4fee09a41f7f11528dc192ae3fe under the quoted user requirement. New evidence revises sections 7–10, 13–19; R34 NB-01 remains a mandatory final tally. All earlier archive behavior, INV-15, user scope, migration ID, snapshots, readers, protected checks, and the full pre-R1 basis remain. Compact historical empty lines only.
- INV-11/15: the R34 fresh schema import completed a static cycle through session/sql.ts:10 -> project.ts:11 -> project/directories.ts:5 -> database/database.ts:11 -> migration.ts:7 -> schema.gen.ts:3. Only ProjectV2.ID is used, as a type argument (:169). Remove the runtime edge with import type, no new loader. Root bun -e invoking script/guard/graph.ts graph(process.cwd(),await loadPackages(...),sources).cycles using check.ts:528–541's package glob reproduced 44 edges including both schema edges. Substitution in memory yields 38 and neither schema edge. Isolated six original import clauses: 6 -> 0. The local feedback path is partial (check.ts:122,230), so also check the complete graph against the actual tree and compare the six edges with the failed run.
- INV-02/07 performance: downloaded bench-result compact.cpuMs 1190 -> 1310 ms, 30 pairs, p=.00737, only failing metric. compactMs 685.4 -> 696.1 passed. Manual summarize then message GET (bench/opencode.ts:322–335) calls prompt.ts:1603–1610 -> compaction.run (compaction.ts:771–774,438) -> createMarker/session.messages and filterCompacted. Part writes reach typed Part selection via projector.ts:544–562 and cold-storage.ts:226–228. Foreground Task polling uses filterCompactedEffect (httpapi-session.test.ts:1225). This single Linux timeout amid 5493 passes did not reproduce in packages/opencode with the focused test below (1 pass/6 assertions, 10.73s process). Do not change the test, mock, wait or deadline. Recheck it with the actual change. Only the next full preflight can adjudicate both results.
- Cost owner: Archive.bind re-runs a public QueryBuilder projection over all nine columns even after Drizzle has resolved the caller's fields. The common unscoped table and join require just the base logical relation and original alias. Remove this extra projection, hoist only the parameter-free SQL expression within bind and use a Subquery with that SQL and getTableName at the existing post-selection seam. No row or statement cache. Keep explicit scoped Archive.parts on a normal QueryBuilder, including its where, mappers and physical indexes, removing only its unused name parameter. The original pre-selection automatic-field limitation still applies there. Same raw SQL, write, physical, event and bulk paths. No fallback. This is a specific removable cost, not a claim to explain every CPU sample.
- Focused red/control from packages/core: OPENCODE_DB=:memory: bun -e with Database.layerFromPath and Database.withSync, 80 bound message IDs, one matching physical row; compare current dialect.buildSelectQuery vs the same dialect with this source substitution. Equal physical, aliased and LEFT JOIN results; SQL 1234 -> 1094 characters. Alternating 400 .all() reads took 283/132/165/123 ms (empty database 280/134/181/101). Reuse the failed remote signal, graph check and existing public archived fixtures; add no timing/source assertion. Run the new shape on actual data with sync/Effect, aliases, join, hot and cold. Recheck Core schema freshness, typechecks, the Core regression command below and packages/opencode bun test --timeout 30000 ./test/session/messages-pagination.test.ts ./test/session/stale-turn.test.ts and bun test --timeout 30000 ./test/server/httpapi-session.test.ts --test-name-pattern 'keeps foreground Task execution and abort on the persisted Session owner'. Re-run Gate and normal replacement hooks/preflight. 34 paths, <=640 additions including generator and <=640 tests; shift one line from cold-store to session/sql. No fresh corpus work.

### Previous Revision Delta: R34
User messages, following R33 preflight success (2026-12-13):

> 我授权你进行相应的一次 push以及触发相应的这个 preflight。最终验收标准是，最终验收标准是 Pre-flight 通过，就 OK。如果不通过，你应当撤回相应的 commit，重新修改调整进，再继续。

> import archive from "./migration/20261203080000_session_archive"
>
>
> 这种调用模式是完全错误的。你如果设一个持久化的逻辑，那你就不应该去以一个 migration 这种东西去进行。按理来讲，它的历史的任何的 migration 都没有这套逻辑，请你注意这一点。我觉得当前这个 migration 的逻辑是很奇怪的。你把它搞成了一个 TS 文件，但事实上，真的会有引用过吗？就是这个 migration 真的是能这样引用的吗，还是说怎么样？我觉得就很奇怪啊，其他的 migration 文件有这样引用过吗？

> 撤回到工作重新调整。达到相应的，仍然达到相应的最终通过 preflight 的状态。
R33 / 40ef62b38b passed preflight 49021473149 on attempt 1 (Linux, rules, basic, extended, performance and guard-required). At the user's request it was withdrawn with a soft reset to 37eadd0fbbced4fee09a41f7f11528dc192ae3fe; prior unrelated staged work remains. Replace the local candidate, never push a successful SHA again. Original fixed R1 baseline, complete design below, previous audit history, S3 bytes/scan evidence and unchanged behavior remain applicable. No prior finding reopened. Only the new schema ownership requirement changes design, implementation and test scope; see INV-15 in sections 3–18. Old invocation and R33 approval are historical. Only redundant empty lines in older audit sections are compacted.
### Previous Revision Delta: R33
B-05 (INV-03/06/10/12): preserve the R32 Guard repairs and all original behavior. Core native Message deletion cascades to part_link and retires live part_loc entries. The block may still hold siblings. Its grouped block_ref counts can still include deleted contributors; using those counts for explicit repair before expansion makes surviving Parts fail requireReferenceMetadata. In pre-R1, the physical owner scan reconciled the remaining references. Keep native deletion decoder-free. No new table, index, migration, foreground check or alternate repair path.
Use existing Archive.verify membership and single decode, collecting only mismatched per-block groupings. Read-only and tool-input-only verify still report the mismatches; explicit repair replaces only those derived counts when the archive scan has no owner/locator or decode failures. Run writes outside the diagnostic catch and before ownerCounts, in verify's existing immediate transaction, so write errors roll back and the original ref_count update sees corrected contributions. Never infer deletion from an unreadable frame. No schema, data format or ordinary read change. NB-01: installed Effect v4 internal/effect.ts:968-976,5284-5297 and internal/schedule.ts:83-126 govern this runtime.
Executed from packages/core: bun test --timeout 30000 --preload D:/Temp/opencode/archive-runner-check/repair-check.ts ./test/session-projector.test.ts --test-name-pattern 'keeps archived fork'. The uncorrected isolated case fails after repair on expand at cold-store.ts:443; the in-memory fixed case restored the literal sibling (17 assertions). The existing full fork fixture with target compression, native Message deletion, read-only verification, explicit repair, sibling read and scoped expand fails at the repair assertion on current source (4.02s); the temporary REPAIR_FIX=1 loader passes 1/27 (6.60s). Keep this compound archive-and-use extension, which also detects pre-R1 absence of archive membership. Run the red then real-source green without loaders and all R32 checks. Scope remains 33 paths; keep local PartScope and ArchiveInput as direct object/union types consistent with EventScope. Estimated totals 18 production paths +639, 14 tests +637. No new production owner, no changed release conditions.
### New Guard plan audit 1: R32
Full scope; invocation ses_d9446adc1ffe4AF79XihUN5a49. Classifications and release verdict:
> ### B-05 原生删除已归档 Message 后，字段引用计数无法通过原有 repair 恢复
> **NB-01：Effect 源码引用位置需要校正。** R32 Delta 引用的 Effect 行号与当前工作区安装版本存在偏差。当前 `node_modules/effect/src/internal/effect.ts:968-976,5284-5297` 和 `node_modules/effect/src/internal/schedule.ts:83-126` 支持 Promise 拒绝传播及成功后重复的设计。修正文档引用即可，不影响该调度方向。
> 保留既有冷 Text Preview、完整 stats 报告的 spread-append 栈溢出、历史迁移顺序、跨宿主协调及 sync 流式解析事项。当前修订不应附带解决这些历史问题。
> ## Release verdict
> **BLOCK — `docs/plans/unified-session-cold-archive.md` 的 R32 尚未获得方案批准。**
> 保留 B-05。修订同一 canonical plan、递增 revision，补齐上述行为及其最小验证后进行全范围复审。当前保持 `Approved revision: none`、`Implementation allowed: no`。
### Previous Revision Delta: R32
2026-12-13 user request, verbatim: “由于我们更换了新的 GOARD，更换了新的 gate 和 guard，你需要再重新去撤回你的提交并且检查一下看能不能通过。没有问题的话你可以再进行一次重新的 commit。”
R31 commit 4ea9d335e86c92f9baee97ce7060a1900d65197e passed preflight 48498600110 (extended rerun; final performance and guard-required green). It is already absent from dev1-smark: HEAD 37eadd0fbb introduces the new Guard, and all 33 task files are staged identical to R31. No intervening task-path changes. Do not reset the new base, commit other staged changes or change the protected checks. This is a new Guard qualification of the same full design, not a new storage format. The fixed pre-R1 baseline below remains authoritative; 37eadd0fbb is the integration parent. Full Gate plus normal commit hooks must pass before accepting the replacement. Retain the one-push-per-new-candidate constraint; never publish a passed candidate to the business branch.
Red (repo root): bun script/guard/gate.ts stop --files <33 comma-separated paths of 4ea9d335e86c> failed with 9 errors: four await-in-loop findings, unused and, await-thenable and three consistent-return findings. script/guard/{README.md,shape.ts,identity.ts,lint.ts,gate.ts} show newly introduced expression sites and changed diagnostic anchors are now blocking. The loop produced asynchronous cancellation checks even without cancellation and mixed serial archive control with unrelated field scheduling. Independent groups already encode in parallel. Batch N+1 depends on N's committed cursor; concurrent publications or a wider transaction would violate INV-05.
INV-05/09/11: cold-maintain.ts keeps one task/worker/lease. Use one synchronous stopped predicate (assert lease, inspect signal) and one terminal status/checkpoint for completion or interruption. Keep the field queue, lastHash resume and cleanup; return its repack index and total checks to the original logic. Stop the field loop at an archive cursor, including on resume. In the existing compress owner, Effect.promise with Effect.repeat drives one bounded row batch at a time, ending on done or cancellation; no sleeps, retries, detached work or new dependency. Each step reads the current task cursor, checks admission, prepares a snapshot, awaits all independent group encodes outside the reservation, checks ownership/abort before commit, publishes, advances cursor and counters, then checkpoints before requesting more work. Existing catch/finally still propagate failures and await encoder.close. Effect v4 src/Effect.ts:7477,7605 and internal/effect.ts:997,5334 confirm success-only repetition and rejection propagation. Original cursor/lease tests and the unchanged Gate are the behavior and cost signals. Remove only the task's redundant inversion of the pack reply handler in cold-codec.ts: the baseline undefined discriminator already rejects even empty error strings. Keep current codec and dispatcher semantics.
INV-02/04/06/11: migration.ts returns the fresh transaction's void result, event.ts explicitly returns undefined on the existing no-commit path, session-projector.test.ts ends the affected native fixture with an explicit void result. Remove the unused and import left by the stats-data.ts bulk reader. cold-v3.test.ts waits for the real decode Promise before matching the same corruption tag, retaining both reader and encoder negative controls for all five damaged inputs. These changes address diagnostics at the changed source owners; no alternate success, new public API, migration, suppression or behavior-specific workaround. No new comments or regression assertions are needed. All paths and all earlier baseline-red archive-and-use cases below remain in scope.
Focused external in-memory check in packages/core: bun test --timeout 30000 --preload D:/Temp/opencode/archive-runner-check/new-guard-archive.ts ./test/session-projector.test.ts --test-name-pattern 'keeps archived fork|maintains Native cold owners|reuses recoded Native|reads complete legacy' passed 4/91 in 10.42s. Actual shape.ts loop-await counts baseline/R31/proposed 13/18/10, maintain complexity excess 44/44/44. Verification from real source: Core bun test --timeout 30000 ./test/database-migration.test.ts ./test/event.test.ts ./test/session-projector.test.ts; Opencode bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/cli/stats-data.test.ts, targeted interrupted/resumed and failure checks; both package-local bun typecheck; repeat original full-task Gate and verify task-only diff, budget and hooks. Existing corpus, scan limitations and R31 performance evidence stay recorded; no new large experiment. Whole target remains 18 production paths (estimated +640), 14 test paths (estimated +627), one plan. Count actual additions before commit.
### Previous Revision Delta: R31
Latest GOAL, verbatim: “同时我希望现有的新数据库能够降低到6.5GB以内。” and “同时相应的投影扫描以及各类扫描内容时间，避免增加超过30%,同时应当确保preflight对应的性能基线通过，即不造成相较于基线的显著退化。” The complete retained design and all other requirements remain. No new corpus operation: metadata confirms candidate 6,285,758,464 bytes, last written 2026-12-04T21:09:31Z, and the one compressed baseline 5,545,315,011 bytes. R30 candidate `52acecd9702f54e15ddcb2b0818f74bfc38dfd38` passed normal commit hooks and its single normal push's 30 typechecks, triggering `48477860638` against `d41df932ba`. Rules/contracts passed; Core passed 1300 and TUI 89. Performance rejected only list CPU: 900 -> 1060 ms, ratio 1.18, p=0.00021282117813825607, 30 pairs. Linux stalled in cold-v3 and reached its unchanged 60-minute deadline. The primary agent withdrew only this failed commit with a guarded soft reset to `d41df932ba`, preserving all files and unrelated work. The run is terminal, not awaiting further progress.
Test origin: `cold-v3.test.ts:141` enters Bun's `.rejects.toThrow()` while an encoder RPC is pending. The original 26-file CI order, four-CPU affinity and the actual three-worker topology reproduced the named case at 30000.26 ms (322 tests reached; artifact `tool_25eb4e3a4001x0c29kcb6iiWSK`). The same failure minimizes to that one test without Core load. Worker probes show request 23 decodes, constructs and posts the corruption error; the parent callback stays blocked inside the async matcher. Changing only that task-added assertion to `expect(await encoder.call(...).catch(error => error)).toBeInstanceOf(Error)` lets the real Promise settle before matching; the exact case passes in 2141.01 ms with all 14 assertions. No codec, worker, error propagation or deadline change is needed. This is a test assertion, not application catch-and-success: successful Uint8Array control fails the new assertion (exit 1, 2298.72 ms).
Cost origin: HTTP list -> `listByProject` -> `withRequests` rebuilds the same expanded request SQL for each page row. `effect/.../select.ts:222-265` compiles SQL on each builder `.get()`. Reuse the existing `.prepare()` once per `withRequests` invocation; bind `sql.placeholder("sessionID")` for every original row through `query.get({ sessionID: row.id })`. Extend only `selection`'s parameter type with `ReturnType<typeof sql.placeholder>`. Preserve the SQL, row order, transaction, decoder, missing projection and errors; no result cache, query batching or caller-specific branch. Adapter `session.ts:208-251` fills parameters per execution and defaults to NoopCache. All five callers were inspected: Core list, Opencode project/global/children lists and searchScan; each already supplies the transaction. Direct selection remains unchanged.
Plan-stage measurement: `archive-r26-query.ts base-info/current/prepared-info`, cwd `packages/core`, Linux baseline Bun 1.4.4 on four CPUs, uses real `withRequests` inside transactions: 100 rows/page, ten 40-turn histories, 500 request projections/run, four runs. Each run asserts 100 rows/page, 50 nonempty requests, literal stepInput=100 and matching Session/message IDs. Total measured CPU is 768.484/715.878/551.045 ms; warm median is 113.239/125.557/120.803 ms. This proves eliminated compilation work and unchanged fixture values, not a new whole-preflight pass. Prior CLI-appended preload checks loaded too late and do not qualify the prototype; corrected temporary config preserves both original preloads, installs the probe first and prints its application markers.
Correctly applied prototypes, cwd `packages/opencode`: Linux Bun `--config=/mnt/d/Temp/opencode/archive-runner-check/probe-bunfig.toml test --timeout 30000 --bail --preload ../../script/guard/leak-preload.ts ./test/storage/cold-v3.test.ts ./test/server/session-list.test.ts`, with `PROBE_PREPARED=1`, passed 58/404 in 57.02s. The temporary topology is encoder=3/reader=3 (CI has four CPUs); production topology remains CPU-derived. Worker bootstrap and step/RPC logging were removed from this successful check. The original no-probe suites, original 26-file loop, package types, complete Gate and unchanged preflight remain required after implementation.
Change only three already-owned paths: Info (+4 production lines expected), the one cold-v3 rejection assertion (same baseline-relative test count), and removal of the 14-line preload observer now that the failing case is known. Keep the earlier HTTP setup import, public lifecycle corruption coverage and all storage mechanisms. Expected complete attribution is 18 production paths / +637, 14 test paths / +626, plus this plan; both ceilings remain 640. No new regression assertion targets an intermediate design; the existing Brotli/restore fixture still detects missing pre-R1 capability. INV-15's temporary diagnostic is retired; INV-02/06/07/11/14 retain their behavior. No new invariant, dependency, migration, runtime setting or comment is required.
### Previous Revision Delta: R30
User authorization, verbatim, following the request to run isolated CLI/Daemon tests: “你继续啊，没有人禁止你做这件事情啊”. This authorizes those temporary fixtures; the live user instance and original database remain untouched. The user's instruction to identify the failing test and their Workflow/Guard/test:ci freeze remain binding. Retain the entire pre-R1 storage design and R28/R29 repairs. The R29 candidate was withdrawn as recorded below. Its actual Opencode failure/stall remains unresolved; this revision exposes test-file entry during the unchanged preflight so the remaining failure can be located without another broad speculative production edit.
Observed diagnostic origin: `script/guard/gate.ts:43-74` owns buffered child stdout/stderr and saves failures only after both streams close. Run `48381558375` never reached that boundary; its child-output artifact and failed-case name are absent. This owner is explicitly outside the allowed edit scope. `test/preload.ts` is the existing test-process bootstrap and can observe Bun's file-resolution seam without transforming sources or deciding results.
One bounded diagnostic: only on Linux with `GITHUB_ACTIONS=true` and the standard `RUNNER_TEMP` present, register one `Bun.plugin` synchronous `onResolve` observer for `.test.ts`/`.test.tsx`. Append one monotonic-time/path line to `/proc/${process.ppid}/fd/1` using `appendFileSync`, then return `undefined` so Bun performs its original resolution. The GitHub runner/Gate owns the live parent pipe and the child uses the same user identity; no process is created, no descriptor is retained, and no test, deadline, exit status, retry, configuration or gate policy is replaced. Outside this runner domain the observer is absent. One Chinese comment explains why the parent pipe is used.
Plan-stage checks: `test-origin-preload.ts` with `pipe-replay.ts` and a user-owned parent pipe passed the two original CLI files, 20 tests / 32 assertions, 26.63s, with live file entries and exit 0. A deliberate external failed assertion retained its complete failure, 0 pass / 1 fail and exit 1 (24.00s). Both streams closed. `onLoad` without a result and asynchronous `onResolve` are unsupported by Bun 1.4.4 and are discarded. Opening the direct WSL capture pipe through the parent descriptor produced EACCES; the checked user-owned shell pipe reproduces the runner-owned pipe contract without permissions changes. Local WSL calls with only `GITHUB_ACTIONS=true` do not enable the planned observer because `RUNNER_TEMP` is absent.
Consolidate only this task's duplicate `cold archive RPC preserves typed rows and rejects damaged frames` fixture and its now-unused `SessionID` import. Preserve coverage in `core/test/session-projector.test.ts`'s existing public compress/read/fork/mutate/expand fixture: keep its fractional timestamp, add literal Unicode output, flip and restore the last payload byte for each existing Part/Event block, and assert `ColdStorage.verify(...).corruptPayloads === 1` for each damaged frame. Existing exact roundtrips, clean verification and later lifecycle assertions remain. The memory-only `archive-slice-preload.ts` prototype passed that public case, 1 / 22 assertions, 18.58s. No production validation or hash is added.
File/diff allocation: three already-owned test files only; remove the 18-line private fixture plus its import delta, add five public corruption-check lines and at most fourteen preload lines. Whole-task target remains 18 production paths / +633/-226 and 14 test paths / at most +640, plus this one plan. No production concept or production decision surface is added; the additional path is diagnostic-only and cannot produce test success.
Recent actual feedback: isolated Daemon 43 pass / 6 platform skips / 207 assertions; CLI run 15 / 52. The correctly ordered 21-file CI prefix passed 368 / 4 skips / 910 assertions, both directly and through the original dots/only-failures pipe path; the latter also passed while Core shared four CPUs. That concurrent Core workload excluded its separately observed local migration-check timeout and reached the external observation limit; it is not a full Core verification. Broad local replay found the stock project-copy locale mismatch; the unchanged case passed with `LANG=C.UTF-8 LC_ALL=C.UTF-8`. No new compression or corpus experiment was run.
Release sequence remains full-scope plan approval, primary-agent-only implementation, focused real-source controls and package checks, full implementation approval, task-only replacement commit with hooks, then one normal push. The resulting unchanged preflight must pass. If it reports a real test defect, its location is input to the owning repair and any required next revision; diagnostic output alone never satisfies final acceptance. No further question or unrelated history scan is required.
### Previous Revision Delta: R29
Latest capacity clarification, verbatim: “下面你可以继续与此同时，我甚至不要求你必须在6GB以内了，你甚至可以在7GB以内。保持准确，稳健进行，不要去包含过多的复杂逻辑，请注意这点。让下一个逻辑更具有扩展性，更具有兼容性、泛化性，以较小的切口去获得较大的收益。可以不用去调整你的方案，直接去进行就OK。” This relaxes only the absolute capacity ceiling; the approved design and prior measured candidate remain unchanged. Record correction only, with no new compression experiment or material implementation change. Additional user instruction: “我授权你安装相应的运行时。” The earlier requirements remain: “Workflow和Guard是不能修改的东西，Tez CI本身也是不能修改的东西。” and “你最多只能调整你的测试代码。因此你不能去调整以及修改test CI等等一些东西。” Only the primary agent edits repository files. Linux Bun 1.4.4, Node 24.22.3 and sharp 0.34.5/libvips 8.17.3 are available; installations and diagnostic scripts stay outside tracked source. No dependency fork or repository configuration change is proposed.
The entire pre-R1 target below, including the R28 progress-carrier repair, remains in scope. Candidate `7dc54fa3079038d1cd85668e5b852545d15d0100` passed its normal commit hooks and one push's typechecks/performance jobs; preflight `47505372728` was cancelled after an Opencode failure. Its buffered child traceback was not preserved. The local failure below is observed independently; resolving it does not assert that every CI stall is explained.
Observed origin: `test/preload.ts:13-18` postpones its HTTP cleanup owner's first module import until `afterAll`. Pure TUI plugin cases do not otherwise load that route graph. Propagation: cold module resolution/evaluation consumes the hook's deadline before disposal starts. Manifestation: all 16 selected plugin cases pass, then `(fail) (unnamed)` reports a 30000-ms lifecycle-hook timeout (43666.27 ms observed); the minimized four-case toggle file repeats the failure (36574.61 ms). These are original assertions and original deadlines, without failure injection.
Baseline attribution: pre-R1 `test/preload.ts` already deferred AppRuntime import into teardown, but the HTTP import/dispose/comment were added by `6ac1bb035e` and are already present in integration parent `d41df932ba`; `d41..7dc` has no preload diff. Preserve that existing HTTP cleanup behavior. The current observed hook regression is tested with stock cases, not a new assertion for an intermediate archive design.
Measured at origin: the memory-only loader probe records HTTP module load at `1796480869083` and evaluation at `1796480907020`, a 37937-ms import. Handler construction and runtime disposal reach service-scope close within 1 ms after evaluation. The preload itself sets isolated XDG/home/database state before any source import, which must remain true. One repair: move the existing `const { HttpApiApp } = await import(...)` declaration from the cleanup callback to the end of existing preload initialization, immediately after `initProjectors()`. Keep the existing handler disposal, AppRuntime disposal and directory cleanup unchanged. This allocates required module initialization to setup; it introduces no catch, timeout change, lazy-state guard, extra runtime, cache, public API or diagnostic production path.
Plan-stage prototype: `D:/Temp/opencode/archive-runner-check/runner-failure-preload.ts` with `HOOK_PROBE_WARM=1` loads that same module after the normal isolated preload and before test bodies. The original toggle cases pass 4/21 in 26.98s; actual teardown reaches closed in 3 ms. A mixed run of import, MCP browser/OAuth-browser, mDNS, SDK and toggle tests passes 18/57 in 39.27s, preserving existing module stubs and server cleanup. Repository tests/production are unchanged before approval. The temporary probe is excluded from normal verification and commits.
Scope/budget: add `opencode/test/preload.ts` to the test file plan (+1/-1 moved declaration). Remove only this task's newly added pre-compression `MessageV2.get` assertion at `test/cli/import.test.ts:40`; the independent final exact `[archived, hot, new]` assertion and original error tests remain. The removed check exercises the already-guaranteed fixture setup, not the baseline archive/import defect. Target remains 18 production paths / +633/-226 and 14 test paths / +640/-56, plus this single plan. No new regression assertion is added.
Verification uses the existing test executable seam: original failing five-file plugin group, minimized toggle case, mixed module-stub/server/import group, package-local typecheck and the unchanged Gate/preflight. Existing corpus/capacity/scan evidence stays applicable because production is unchanged. No database/codec rerun is authorized or needed. After exact approval, the primary agent implements and independently audits the full retained task before replacing the failed candidate and making one normal push.
### Previous Revision Delta: R28
User: “你要失败除非是你自己改的，不该改的不该改的东西，那你就要撤回。” Later: “你在本机进行一下实验不就OK了吗？” The earlier tests-only restriction does not authorize gate edits; this revision corrects the task-introduced producer regression under the subsequent withdrawal instruction. The complete pre-R1 target, retained mechanisms and mappings below remain authoritative. Only `cold-maintain.ts:582` changes: replace `delete task.progress` with `task.progress = { stage: task.cursor.stage, done: 0, total: 0 }`. This reuses the existing unknown-total representation; no new branch, state, formatter, schema, dependency or test assertion is added.
Origin: entering row archival deletes a valid progress carrier. Propagation: checkpoint/result no longer has progress. Manifestation: `cli/cmd/db.ts:281-305,343-349` uses the legacy pulse path even after completion, so its existing final-frame owner cannot draw 100%. The existing zero-total contract already pulses while running and renders 100% only after completed plus lease release. Executed red: from `packages/opencode`, Linux Bun 1.4.4 with the original leak preload and existing compiled CLI ran `test/cli/db-maintenance.test.ts` in the narrowed predecessor slice. `reports committed compression progress in an interactive terminal` failed at line 327: expected finalFrames=1, received 0; six preceding cases passed. No gate or assertion was changed.
Pre-approval isolation: `D:/Temp/opencode/archive-runner-check/build-progress-check.ts` substitutes only that statement during the existing fixture build, reusing `linux-cli`. With `OPENCODE_TEST_BUILD_DIR` pointing there, `bun test --timeout 30000 --preload ../../script/guard/leak-preload.ts test/cli/db-maintenance.test.ts --test-name-pattern 'reports committed compression progress in an interactive terminal'` passed 1 test / 7 assertions in 25.19s (test body 4.25s). Repository production remains unchanged before approval.
Verification after approval: rebuild that same fixture from real source without the temporary substitution; rerun the unchanged progress case and its failure-path neighbor, remaining maintenance cases and Core package-local typecheck. No fresh corpus/codec experiment is justified: DB bytes, codecs, row selection and scan paths do not change. Final unchanged preflight remains required; this reproduced defect is not a claim that every CI stall is already explained.
Budget and paths: 18 production paths / 633 added production lines / 640 added test lines remain; only one existing statement is replaced. Existing shipped missing-progress compatibility stays in its consumer. No comment or extra assertion is needed: the pre-R1 stock CLI test already protects the behavior.
| Invariant | Forward mapping | Reverse mapping |
| --- | --- | --- |
| INV-13: truthful running progress; one final 100% frame after lease release | cold-maintain.ts row-stage producer -> existing CLI renderer -> stock db-maintenance.test.ts:298-337 and failure-path neighbor | Reuse zero-total progress; deleting its carrier disables the already-supported completed frame. No new production concept or fallback |
### Previous Revision Delta: R27
Resolve B-01 with matched-frame current-codec feedback and an Event-reader withdrawal: remove per-row membership rechecks for immutable Event blocks. Keep the hot-step withdrawal; no field-codec redesign or new state. The old field measurements predate the retained entry-key hashing simplification; the executed short comparison below uses current code against original codec/bytes. Full final scan acceptance remains required. NB-01 allocation is corrected; no ceiling changes.
### Previous Revision Delta: R26
Sections 6-19 withdraw the step partition, private steps discriminator, binary step projection, and step-only archive selection. Keep step-finish and stored execute-child Tool rows physical. Request Info returns to native indexed steps; generation presence uses existing locator membership, without a payload decode. All retained archival, lifecycle, worker, field-codec and bulk-reader behavior is included in the current design. No new production path, cache or migration is added.
The 18/640/640 ceilings and fresh preflight gate remain binding. R25 approval and its waiver do not authorize this revision. R26 audit rounds start at 1 and retain the complete older record; the primary agent owns all edits.
### Previous Revision Delta: R25
The terminal state remains verified implementation and commit. The fresh-corpus failures are repaired at the directory representation and bulk selection owners. Replace copied Part member IDs with parent ordinals, keep existing frame boundaries, use standard Zstd level 20 for row encoding, and reuse decoded rows for bulk reads. The isolated same-snapshot candidate is 5,998,239,744 bytes. Five stored-projection trials preserve the original digest and have median/p95 ratios 1.137414/1.166174.
Cross-source 8-MiB field regrouping is rejected after its paged-read amplification. Consolidate the unshipped archive module into cold-store and wire the actual stats consumer within the unchanged 18-path/640-production/640-test ceilings. Section 24 records executable experiments and the remaining implementation verification.
### Previous Revision Delta: R24
R23 B-04: preserve the public `PartUpdated.time` finite-number domain, including fractional times; Event sequences remain integers. The memory loop `bun D:\Temp\opencode\session-archive-parent-retirement.ts --fixed --fractional` failed at archive decode for legal time=1.5. Adding `--finite-times --cleanup-check --metadata-cleanup` passed exact rearchive, sibling preservation and native retirement. The retained compound lifecycle test covers this behavior; no separate integer-rule regression remains.
### Previous Requirement and Revision Delta: R23
> 我觉得你可能尤其引入了更多的很多违背我们修改原则的一些各种各样的一些什么审计啊、哈希啊这种东西。那些东西本身可能确实能够保证数据完整性，但更多的数据完整性的逻辑不应该从什么哈希门禁这种路径上去进行。那个只是一个保底的手段，说数据被破坏之后我们怎么样去判断数据有没有坏。更多的是让这个数据在整体的过程中都不会有问题。请你注意这些内容，你不应该去过多地给我创建什么 last hash，或者说不知道那个 last hash 是什么，但是我认为你不应该过多地去给我创建各种什么哈希逻辑去校验数据完整性的等等这些东西。这完全在大幅度的程度上是可以被一些抽象的逻辑优化去所替代的，请你注意这些内容。不要滥用各种各样的数据完整性校验啊等等一些逻辑去维护你的数据安全性，这本身是一个过于偷懒性的行为。
R23 removes archive SHA metadata, the extra SQL ownership traversal and decode-before-cleanup. Existing field identities and the pre-R1 payload `lastHash` pagination cursor remain. Typed tuples and directories derive from one accepted-source transaction; corruption checks stay at decode. The complete retained contract is in section 10. Bun and Node v24.16.0 round-tripped a 103-byte envelope into a 94-byte checksummed frame and rejected checksum corruption. The parent-retirement probe with `--fixed --cleanup-check` failed on an unowned damaged frame; `--metadata-cleanup` passed, preserving siblings and same-ID rewrites. The compound compress/read/expand test was red at 610304 bytes against a <415744-byte limit and green with 21 assertions after row stages were connected. Enum decoding and candidate-list progress removed the two automatic complexity errors. R23 did not authorize extra public operations, states or fallback behavior.
### Previous Revision Delta: R22
R21 B-03 required native single-Message deletion to preserve shared siblings and same-ID later generations. R22 used immutable parent member-ID lists and old-block identity; R25 replaces only that representation with parent ordinals and bounds. `bun D:\Temp\opencode\session-archive-parent-retirement.ts` failed with `SQLITE_CONSTRAINT_FOREIGNKEY` after raw Message deletion; `--fixed` passed native deletion, same-ID replacement/rearchive, surviving siblings, old-block deletion and Session cascade with a throwing decoder. The compound product lifecycle test is retained; tests specific to withdrawn layouts are not. NB-02 updated investigation HEAD without moving the fixed baseline. Final capacity includes directory/index bytes.
### Previous Requirement and Revision Delta: R21
> 什么叫各尽量，六百四十行核算？我要求你必须达到六百四十行。你不要告诉我怎么怎么怎么样。我已经说了你的方案是过于臃肿的。你要去撤销掉部分的各种各样的一些逻辑内容。撤掉的不只是实验性的，撤掉的可能也有部分你引入的不必要的一些各种各样的复杂度。还有各种什么迁移啊等等一些各种各样的代码。
R21 made both 640-added-line limits hard, including generated production lines. The old 813 production / 687 test additions failed. It removed sparse rewriting, source-block cursor/CAS, repeated per-caller glue and `hasParts` state; reused schema columns; and replaced row-by-row directory writes with bounded INSERT SELECT from one accepted-source snapshot. Changed Parts are promoted and newly archived;
old sibling frames remain immutable until their final live owner leaves. These retained behaviors are specified completely in section 10, with no hidden generated code, unrelated moves, domain-table merging or minification to meet the ceilings. Focused checks, cwd `packages/core`, all memory-only:
| Command under `D:\Temp\opencode`            | Observation and consequence                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun session-archive-migration-probe.ts`    | Snapshot initialization passes integrity/FK checks (31 tables, 38.477 ms). Full historical replay fails `no such table: request_usage`: the July review migration precedes the October creation migration. Reject replacing the fresh path with history replay; keep the two-line shared archive migration invocation. Do not repair unrelated historical ordering.                                |
| `bun session-archive-minimal-probe.ts`      | Passes real schema-column subqueries, sync/Effect aliases, join, physical selection, promotion, rearchive without sparse rewriting, live sibling retention, native old-block retirement preserving a newer locator, native Session cascade, Event retention after Session deletion, and EventSequence cascade. The native-cascade control installs a decoder that throws; deletion still succeeds. |
| `bun session-archive-cas.ts snapshot`       | Three 2,000-Part / 50-group control runs preserve all values and pass real ColdStore.verify.                                                                                                                                                                                                                                                                                                       |
| `bun session-archive-cas.ts bulk conflicts` | Three runs preserve all 2,000 values, skip exactly 80 changed/reopened owners, and pass real ColdStore.verify.                                                                                                                                                                                                                                                                                     |
| `bun session-archive-cas.ts bulk --refs`    | Three runs preserve shared field references, pass real ColdStore.verify and thaw back to independent expected Tool outputs.                                                                                                                                                                                                                                                                        |
CAS probes used independent memory databases; timings are not latency evidence. Direct Subquery construction failed automatic field selection; normal QueryBuilder plus schema columns passed. No Proxy or copied Drizzle selection was retained.
### Previous Revision Delta: R20
> 我希望修改文件数不要超过。生成文件修改文件数，最好不要超过18个文件。同时修改函数尽量避免超过640行代码。与此同时，测试修改函数尽量避免超过640行代码。同时我希望现有的新数据库能够降低到6GB以内。
>
> 同时相应的投影扫描以及各类扫描内容时间，避免增加超过30%。
>
> 不要浪费大量时间做无用的事情，你已经干了一天了
> 高效解决，收敛方案，当前方案过重
> 修改要满足gate.ts
The user confirmed **"已清理"** for the missing candidate and compressed reference. The selected option described completing code/small-fixture verification first, then one controlled final-corpus rebuild. The saved S2 measurements remain historical evidence; they are not a current database artifact. The attempted bounds-layout allocation check stopped with SQLITE_CANTOPEN before creating its in-memory tables. Do not repeatedly recreate large copies. Final capacity and 30% scan acceptance must use one fresh paired corpus, within the existing 15 GB experiment ceiling.
The chosen simplification extends the existing explicit `compress` task rather than adding a public `archive` command/operation. Its field-freeze and existing legacy pack-rewrite stages remain, followed by Event and Part row archival. Normal single-owner freezes keep their existing behavior. Clean field recodes and packs produced by maintenance use the qualified Brotli target; stored codec tags remain explicit, same-address reuse remains validated, and already-target-coded clean packs are not recompressed on every pass. This avoids another durable recode stage. Existing worker, lease, scope, cancellation, checkpoint, resume and CLI permission boundaries remain the owners. Row stages retain progress with their cursor stage and done/total zero: truthful running pulse and existing completed-frame rendering.
R20 qualified direct snapshot Event reads: 1,943,728 Events, original digest, 49,583.262 ms, 1,488 decodes. The 52,072.223-ms cached alternative was withdrawn. Actual Bun/Node query-factory probes passed aliases, joins, transactions, native SQL and UPSERT; six caller/CLI diffs were removed. Statistics publication cost 204.857 ms then 0.087/0.025 ms, retaining one/20,224 point/count decodes; no-statistics timed out. The retained architecture and its responsibilities are specified in section 10.
Gate's 300 net-source and large-file growth rules remain separate from 640 added lines. Use only the recorded task-specific size authorization; never weaken checks.
### Previous Revision Delta: R19
The user selected **"保留原生 SQL 行为（推荐）"** in the clarification about standalone sqlite3/third-party access. Preserve physical `part`/`event` tables and their native SQL access; do not replace them with application-function-dependent views. The R18 database-view route is withdrawn. Application-only query composition may be investigated, but SQL-text rewriting, dependency forks and a replacement SQL shell are not selected. Native archive-index retirement also needs qualification without requiring an application decoder in the standalone SQLite connection.
Historical R19 checks: GNU tar resolved Windows snapshot extraction; removing the redundant batchSize-in-args guard preserved persisted-value validation. Rules and 123 TUI tests passed, as did 28 maintenance tests / 305 assertions and Core types. The then-current 24-path, 812-addition source and 687-addition test diff failed the subsequent hard ceilings; those counts are not the retained R24/R25 counts.
Rejected alternatives: per-row Event compression used 22,803,070 bytes versus 2,818,372 for six existing blocks. Brotli's 6.50% gain had a slower sample decoder. Generic views forced search through 25,001 decodes / 1,589,743,475 raw bytes; reentrant native write-trigger callbacks failed with a busy-connection error. The database-view route stayed withdrawn. Stopped writer 19700 never published.
Retained mechanism evidence: explicit PK lookup plus main-database statistics produced one point decode and 20,224 full-scan decodes for 3,212,605 Parts. Main optimize cost 97 ms; the no-statistics control timed out. Structured Drizzle composition passed aliases, sync/Effect, null joins, transactions and native writes. The actual prepare/encode/commit CAS probe fell from 437.60 to 114.95 ms median; changed/reopened controls preserved all values and the same 80 skipped rows.
Native metadata alternatives cost 183,386,112 bytes for reverse indexes and 135,876,608 for prefix lists. ID bounds cost 1,683,456. Worst measured ranges covered 2,848,410 Part / 1,559,416 Event rows in 151.120 / 74.667 ms and preserved later-generation locators. These were S2 mechanism probes, not final acceptance. The historical candidate was 5,886,382,080 bytes with about 11.409 GB task storage. Build, publication, scan and native-lifecycle qualification for R25 is recorded below. Identify these older probes as historical; they neither authorize withdrawn views nor replace current production verification.
### Previous Revision Delta: R17
The historical user scope required implementation, verification and commit after approval. A fresh consistent S2 corpus replaced earlier fixtures; its capacity, full comparison and eight five-trial gates passed. The then-current 24-path estimate exceeded 18 and has since been replaced by the current file plan. R16's historical discriminator and 256-KiB step partition addressed Info amplification; other Parts retained 1 MiB. Those mechanisms are withdrawn in the current design. Field recoding and affected callers remain covered.
| Prior finding | Current correction                                                                                                                                                                                          | Changed sections / scope                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| B-01          | Route inputEstimateHistory's correlated candidate EXISTS and recovered steps through the parent-bounded logical step relation; preserve its existing filters, 20 samples, 100K budget and logical watermark | 10, 13-16, 18; existing message-v2.ts and pagination/cold fixtures; no new state or file                 |
| B-02          | Remove the two duplicated Zstd-only insert/reuse gates; validate the stored codec through the existing authoritative decoder before canonical reuse                                                         | 10, 13-16, 18; existing cold-store.ts and cold fixtures; all other metadata/identity/ref checks retained |
| NB-01         | Correct the scope of persisted memory evidence: final benchmark JSON contains timings and semantic digests, not RSS                                                                                         | 18; documentation correction; no capacity or latency gate changes                                        |
Those historical S2 checks included memory-only red/fixed compatibility probes; complete archive/FK/CAS/concurrency integration remains in the TDD slices below.
### Current Investigation Evidence (Not Implementation Approval)
**Historical artifacts, 2026-12-03, cleared by the user:** the rotating-file harness is retired. S2 was one consistent **14,305,140,736-byte** snapshot (26 tables / 6,306,371 logical rows), with five saved trials for each of eight baseline workloads. Its byte-verified compressed reference was **5,521,912,777 bytes**, raw SHA-256 `d28559d0589bc23ac202d03ee4a0035938e4acd19767802420e05300905507f3`. The step-partitioned candidate was **5,886,382,080 bytes**, passed full logical/refcount comparison and integrity/FK/readonly reopening checks, and occupied **11,408,674,416 bytes** with all task artifacts. Saved measurements remain; the database files do not. S1 evidence below is historical and is not used as S2's numerator or latency reference.
Historical S2 final mode/space probe: baseline/candidate WAL headers `(2,2)`, candidate freelist zero, no closed-candidate sidecars, task occupancy **11,408,694,113 bytes**; complete timing comparison is in section 18. The historical plan-stage commands below used isolated snapshot/memory without application/Daemon startup. R17 was subsequently implemented; current implementation/Gate evidence supersedes its counts. The source was `D:\Temp\opencode\opencode-research.db`; its retained replacement appends `.zst`, with no extra raw copy. The sole candidate remains `D:\Temp\opencode\opencode-optimized.db`.
| Historical S1 evidence / command                                                  | Observed result                                                                                                                                                                                                                     | Scope and consequence                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Python `session-archive-lab.py backup`                                            | Read-only source transaction; 3,438,662 x 4,096 = **14,084,759,552 bytes**, 105.625 s; one copy                                                                                                                                     | Original grew between the metadata query and the transaction snapshot. Use the backup's actual size for all ratios.                                                                                                                                                                                                         |
| Python `session-archive-lab.py inventory`                                         | `quick_check=ok`; Event **6,680,096,768**, field storage **3,514,691,584**, Part **3,078,234,112**, Message **516,800,512** bytes, including indexes                                                                                | Under the latest 15 GB ceiling, the raw baseline leaves about 0.915 GB. A full candidate requires replacing the baseline's disk representation before publication. Check both the quota and actual free disk.                                                                                                               |
| `bun D:\Temp\opencode\session-archive-scan.ts 200000 string`, cwd `packages/core` | Actual `parsePartStats`/`projectPartStats`; 100,848 equal scalar records; median ratio **1.3514**, p95 **1.3874**; exit 1                                                                                                           | Red-capable microbenchmark for double parsing and irrelevant Part expansion. Excludes locator SQL, field metadata validation and aggregate report. Still red under the subsequently raised 1.25 gate.                                                                                                                       |
| Same harness, `200000 typed`                                                      | Equal records; median ratio **0.4512**, p95 **0.5793**; exit 0                                                                                                                                                                      | Nested JSON plus type-separated frame hypothesis passes the codec/scalar microbenchmark only. No full-workload performance claim.                                                                                                                                                                                           |
| Python `session-archive-lab.py frames`                                            | Eligible Event rows: 1,876,170 in 6,229 frames; Zstd-6 **913,092,817**, Zstd-17 **868,162,914** payload bytes. Eligible Parts: 2,324,622 in 25,364 type-separated frames; **337,231,802** versus **317,467,410** bytes              | Real complete-snapshot tuple compression; original field payloads unchanged. Does not include B-tree allocation or directory costs; not an emitted-database capacity pass.                                                                                                                                                  |
| Python `session-archive-lab.py slots`                                             | 24,304 field packs, 3,035,583 entries; dead entries **30,904,874 raw bytes**; repeated live entries **170,317,479 raw bytes**                                                                                                       | Full-entry duplication exists but its total raw byte size cannot justify claiming the required large physical reduction. Do not add a new dedup scheme on this evidence. The probe's first run hit valid escaped lone surrogates; preserving them as JSON escapes fixed the lab serializer, without changing stored values. |
| Python `session-archive-lab.py recode`                                            | 535 sampled packs; **65,087,289 -> 64,069,348** bytes at existing level 17                                                                                                                                                          | About 1.56% sampled reduction; ordinary recompression alone is not a complete remedy.                                                                                                                                                                                                                                       |
| `bun D:\Temp\opencode\session-archive-codec.ts`, cwd `packages/core`              | 100 deterministic packs / 47,709,226 raw bytes; existing **11,929,147**, Zstd-17 **11,729,378**, Brotli-9 **11,642,204**, Brotli-11 **10,886,624**. Three decode passes: Zstd **341 ms**, Brotli-9 **603 ms**, Brotli-11 **695 ms** | Built-in codecs only, exact byte roundtrips. Brotli-11 saves 8.74% on this sample but its codec-only decode is about 2x and encode about 9x. Not selected without full-path evidence.                                                                                                                                       |
| `bun D:\Temp\opencode\session-archive-pack.ts`, cwd `packages/core`               | Real `decodePayload`/`packEnvelope`/`compress`, 256 packs, 31,157 source entries. Existing **40,665,191** bytes; regrouped 1/4/16 MiB: **41,225,141 / 38,617,747 / 37,592,326**. Whole-sample decode **1.745 / 2.113 / 2.357 s**    | 4 MiB saves about 5%; 16 MiB saves about 7.6%. Existing canonical dedup explains 2/12 fewer stored entries. This is an encoding-size comparison, not a verified owner repoint or production latency result.                                                                                                                 |
Source reconstruction corrected the historical estimate: Core `session/history.ts` reads native messages and needs no Part-archive edit. Reviewer first-match membership precedes its terminal-state check; typed selection preserves that order. Fresh and incremental ownership is specified under INV-15. No-limit transcript reads call `MessageV2.page` in 50-Message pages (`message-v2.ts:1318-1343`). Hydrated export evidence must include repeated block access across these pages; a raw projection scan is insufficient. Metadata/refcount validation, native suppression, visibility, chronology and field codecs remain authoritative.
## R37 Proposed Design
The sections below define the complete target from the fixed pre-R1 baseline. Reuse the paired corpus and completed writer publication; preserve all other candidate bytes. Actual diff/Gate checks, independent implementation review and the normal push's preflight remain release requirements. Never rebuild the source corpus again.

### 2. Explicit Non-Goals

Keep Session execution/admission, public HTTP/SDK shapes, native messages, visible Text/search/preview, compaction markers, ledger storage and ordinary single-owner freeze. No whole-Session reheat, background archive, global cache, Tool statistics store, streaming sync redesign, host coordinator, native fork or production quota feature. Lab journaling/capacity guards never become production defaults.

### 3-5. Repository Context, Evidence and Current Behavior

Root, Core, Opencode/test/HttpApi and Effect-adapter `AGENTS.md`, `CONTEXT.md`, policy/template and `docs/guides/workflow.md` govern this task. The ADR index has no storage ADR; triage is unrelated. File/TDD tables, current measurements and historical baseline records inventory the evidence. Storage remains Core-owned; clients and Protocol gain no Core dependency.

Current writes: V1 Session methods -> EventV2Bridge -> EventV2 immediate
transaction -> projector -> physical Part/Message and field reference lifecycle
-> sequence/Event insertion -> committed notification. Reads select SQL members
before field hydration; field compression never removes owner rows or Events.
`MessageV2.stream` pages 50 Messages and its common inspector snapshots owners and
field bytes before asynchronous reader-worker decoding. Stats uses its existing
scalar inspector, not transcript hydration. Direct import bypasses projectors.

Online maintenance already uses a dedicated maintenance Worker and an injected
database reservation around each SQL window. The encoder pool runs separately;
compression and durable checkpoint I/O do not hold the database reservation.
Offline CLI reuses the same executor and lease. These owners remain unchanged.

### 6. Supported Domain and Reachability

| Condition                                                           | Producer / existing guarantee                                       | Owner / required behavior                                                                                                                              | Evidence class         |
| ------------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- |
| V1 completed assistant Parts, inline or field-cold                  | Projector/import; Part ID globally unique; Message can later reopen | Storage selection and ownership transfer preserve current rows                                                                                         | Contracted / reachable |
| Reasoning/step-start/terminal Tool with matching parent Session     | Stored Part -> Message FK; completion checked again at commit       | Archive this set excluding stored Tool metadata.executeParent of JSON text type; retain step-finish, Text, compaction, open Tools and execute children | Reachable              |
| Mismatched imported parent/Session                                  | Import has no composite FK; deletion follows parent Message         | Leave mismatched rows physical                                                                                                                         | Reachable              |
| Exact replay, duplicate Event IDs, pages with gaps and type filters | `event.ts` immediate transaction and durable sequence owner         | One logical Event relation; preserve retry/error/order/limit behavior                                                                                  | Contracted             |
| Fork sharing and replay-supplied target IDs                         | `ColdStorage.clonePrefix`, durable Forked schema                    | Preserve refcounts and global target-ID collision rejection                                                                                            | Contracted / reachable |
| Legacy NULL-key field owners, native owners, mixed histories        | Shipped codecs and existing native/mixed tests                      | Keep their decoder/visibility/ledger semantics; codec tag chooses one decoder                                                                          | Contracted             |
| Late update/delete, interrupted maintenance, concurrent readers     | Existing Event projector, gate, lease and task checkpoint paths     | Old or new complete representation per SQLite snapshot                                                                                                 | Reachable              |
| Original DB / running user application                              | Explicit user constraints                                           | Preserve live data and the user's instance; only isolated CLI/Daemon test fixtures are authorized                                                     | Contracted             |

### 7-9. Invariants, Divergence and Responsibility

| ID     | Invariant                                                                                                                                                              | First divergence / owning repair                                                                                                                                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV-01 | Same logical snapshot, <6,500,000,000 bytes and >=50% reduction after reclaim                                                                                          | Physical Event and Part owner/index bytes remain outside field compression; explicit Core archive removes that repeated representation                                                                                                    |
| INV-02 | IDs, values, chronology, visibility, limits and complete reads preserved                                                                                               | SQL membership precedes hydration; supply logical membership at selection, then use existing field restoration                                                                                                                            |
| INV-03 | Exactly one current Part owner; correct shared field references                                                                                                        | Physical-only owner accounting would lose archived contributors; storage owns atomic promotion/detachment and combined counts                                                                                                             |
| INV-04 | Durable Event ID/sequence, claim, exact retry and synchronization behavior preserved                                                                                   | Physical Event lookup would miss packed records; Event reads and identity checks use the same logical storage owner                                                                                                                       |
| INV-05 | No partial publication or cursor ahead of commit                                                                                                                       | Existing immediate transaction, lease, cancellation and checkpoint chain remain authoritative                                                                                                                                             |
| INV-06 | Native and shipped field formats remain readable; corruption fails                                                                                                     | Keep existing business/field validators; new compressed codec is selected by its explicit stored tag, never guessed after failure                                                                                                         |
| INV-07 | Each affected scan preserves results and takes <=1.30x on the same corpus; unchanged preflight budgets pass                                                            | Archiving step-finish creates relational work on ordinary Info reads even with empty archives; keep these rows hot, withdraw their projection, use existing directory membership for generation                                           |
| INV-08 | No live writes/user-instance startup; isolated fixtures only; <=15 GB experiment high-water; one baseline and one candidate                                            | One disk representation of each, including compressed baseline; verify replacement bytes before retiring the raw lab copy; count all sidecars and actual free disk                                                                        |
| INV-09 | At most 18 production paths, at most 640 added production lines and 640 added test lines, primary-agent-only edits, worker isolation and no maintained dependency fork | Reuse existing maintenance, codecs, snapshots and consumers; count every tracked/untracked task production path including generated files and additions; hard ceilings apply separately                                                   |
| INV-12 | Consistency is established by atomic ownership transitions; hashes and repeated audits do not replace that protocol                                                    | Derive frames and directories from the same accepted rows, publish together, retire exact members through the owning relation, then advance the cursor. Standard frame corruption checks stay at decode; explicit verify stays diagnostic |
| INV-11 | Changes satisfy the actual Gate, including commit-time rules                                                                                                           | Run stop on the complete task paths, package-local checks and mandatory commit hooks; size approval requires the user's permission                                                                                                        |

INV-16 (user, executable). One block decode per distinct touched block within one transfer; only eligible requested Parts change owners, in the same transaction as field restoration. Expansion must never enumerate an entire locator table by b per block. Projector replacement/deletion, explicit verification/repair, scoped/paged/immediate expand, window warming and ordered thaw share the existing ownership contract. No global cache. A separate caller's earlier snapshot cannot substitute for current transaction membership.

Origin and measurement (packages/core, OPENCODE_DB=:memory:, bun run - on stdin, Database.layerFromPath, real prepare/maintain). A closed assistant with 100 reasoning Parts, shared text, timestamps 1.25/2, one archive block, reversed IDs [12,42): a counting SQLite archive_decode forwarding to ColdCodec.decodeArchive observed one logical selection then 60 calls during thaw alone. cold-store.ts:1462 promotes per input; :3253–3267 reads the row and detach selects it again, then :1468 reads each physical row. message-v2.ts:1691 preselects the same archive before warming. R35 EXPLAIN QUERY PLAN SELECT id FROM {part,event}_loc WHERE b=1 returned SCAN on both. expandBatch :3336–3341 redundantly intersects by b; event_loc is a lookup index, not membership for immutable blocks. In a sparse sequence [1,hot 2,3], deleting only evt1's locator reported 0 corruptOwners and expansion lost evt1. Control: keyed native INSERT SELECT using block-first CROSS JOIN with SQLite RETURNING transferred 30 from 100 across four parents with one decode. Point lookups on both Part directories; inserting the exact Event block restored all three. No index or live data required.
| INV-10 | Native SQLite access remains available without application-dependent views replacing the physical tables                                                               | Explicit user choice rejecting R18; keep the native SQL representation and qualify archive membership retirement for standalone SQLite                                                                                                    |

INV-14 (test lifecycle, observed/contracted): environment isolation and required module initialization complete before cases; the unchanged finalizer closes HTTP/runtime resources within its existing deadline. `test/preload.ts` owns both phases. Deferring the HTTP cleanup owner's import into teardown violates this boundary; the measured import and original hook failure are recorded in the R29 Revision Delta.
INV-06/11 test boundary: the real codec Promise must settle before its rejection value is matched. Await it normally, then assert Error; successful byte results still fail. Keep all five damaged-input cases, typed reader rejections and original deadlines. Retire the file-entry diagnostic after locating this defect.

INV-15 (current user): the current schema creates the complete layout without running any particular migration. Writable Database.layer (database.ts:68) calls DatabaseMigration.apply; read-only returns earlier. Fresh databases get schema.up and a complete journal atomically. Existing installations get only uncompleted increments from migration.gen. Origin: script/migration.ts:55–58,79–87,143–154 rendered only Drizzle objects while all 12 SQLite-specific objects lived exclusively in the dated migration. The withdrawn runner compensated after schema.up; its old parity test called the compensating runner for fresh setup. The check only confirmed generator output against inputs. No production runner in prior history needed a named migration.

Executed in packages/core, OPENCODE_DB=:memory:, bun -e using bun:sqlite Database(":memory:"), Effect.runPromise(schema.up({run:s=>Effect.sync(()=>db.run(s))})) and the 12 literal sqlite_master names from database-migration.test.ts:55–57: assert.equal(objects.length,12) failed 0 !== 12. With frozen native SQL appended via Effect.forEach after full Drizzle generation, 12/12 present, pragma_table_list shows five WITHOUT ROWID tables. All 89 sqlite_master names/SQL matched a schema plus R33 upgrade after normalizing whitespace (eight stored statements differ in indentation). The same upgrade over minimal session/message/event_sequence/cold_storage parents passed, 16 named objects. Installed sqlite-core/table.d.ts:14–31 and utils.d.ts provide no triggers or WITHOUT ROWID table options. Session SQL loads independently of the database service. These probes used no business data.

Origin: step-finish archival removes indexed usage rows. Propagation: Info's
logical_steps and generation relations reconstruct rows on get/list/turn completion.
Manifestation: preflight list/open wall 1.41x and maximum blocking 2.66x/2.52x.
Historical step-withdrawal feedback used `bun D:\Temp\opencode\archive-r26-query.ts`
with modes current/native-steps/metadata-generation/base-info uses real selection:
500 queries per sample, 100 Sessions, ten 40-turn histories, warmup plus three samples.
Medians: 661.1501/565.2375/216.0223/189.7564 ms; a later base was 299.9459 ms.
These isolate cost; final preflight remains authoritative. Real prepare/encode/commit
preserved reopened-reasoning behavior: closed input=100, reopened input=0.

List-cost origin: `withRequests` constructs and compiles identical request SQL once per row, amplifying the required archive-aware projection. Prepare that existing query once per invocation using a named Session ID, then retain its per-row execution and mapping. `selection` accepts either the existing branded ID or the existing Drizzle placeholder type. Every execution fills current parameters in the caller's transaction; there is no result cache, new data source, schema change or alternate success. The measured page-projection loop and unchanged public list tests exercise this owner; complete preflight remains the performance authority.

### 10. Single Primary Path

1. Extend the existing explicit `compress` maintenance task. Preserve its field
   owner stages and legacy/pending-field repack behavior, then advance the durable
   cursor through Event ranges and Part batches. Remove the unshipped `archive`
   request and CLI command. Existing compress election, user confirmation, worker,
   lease, cancellation, resume, progress transport and final vacuum rules apply.
   Existing version-1 owner/payload cursors remain resumable with the same stored
   Session/age/batch parameters. Row stages publish `{ stage: task.cursor.stage, done: 0, total: 0 }`;
   existing rendering pulses while running and finishes at 100%. No new task coordinator. At the archive cursor switch from the field queue to success-only Effect.repeat of the row batch. Check lease/abort synchronously on entry and before publication. The previous committed checkpoint is the only next input. Completion and interruption share the terminal checkpoint; keep checkpoint failures fatal and close the encoder in finally.
2. Keep the seven-table row layout and versioned UTF-8 JSON/Zstd frames, removing the unshipped archive hash columns. The existing compression adapter accepts level 20 and the native checksum option for archive calls; ordinary field-freeze calls keep their current options. Zstd performs its standard checksum during decompression. Do not compute, transport, persist or compare a separate archive SHA-256.
   Event tuples are `[id,sid,seq,type,data]`; Part tuples are `[id,message_id,sid,time_created,time_updated,data,cold_ref,cold_key,cold_stats]`. Nested data/stats remain JSON values; NULL and hexadecimal BLOB keys stay distinct. Part timestamps retain the existing finite-number domain, including fractions; do not impose safe-integer checks or round values. Event sequence counters keep their existing integer contract.
   The encoder takes the typed Part/Event tuple union; grouping and membership publication derive from these same source rows. Event target: 8 MiB; eligible Part target: 1 MiB within each bounded source batch. Remove the step partition and its 256 KiB target; an oversized single row remains complete. Do not add binary-JSON persistence, dictionaries, larger field packs or another codec.
3. Archive the two V1 update Event types only. Capture an aggregate high-water and publish monotonically disjoint sequence ranges, preserving other Event types, sequence and ownership rows. Parts require matching parent/Session, a closed assistant and reasoning/step-start or terminal Tool type, excluding Tools whose stored metadata.executeParent is JSON text. Keep step-finish, Text, compaction,
   open Tools, execute children and mismatched imported parent/Session rows hot. Recheck eligibility and content in the existing immediate commit transaction. Default root/subagent ages remain seven days / last-message 24 hours; 0ms waives age only.
4. Use built-in Brotli-11 for maintenance field recoding and rewritten field packs. Existing standalone freezes still produce Zstd. The encode worker's PackedChunk carries its actual codec; encodePackChunks selects Brotli for maintenance, and commitRepackBatch passes that tag through insertPackedBytes. Ordinary pack/freeze output remains explicitly Zstd. Recode selects the target once, validates old
   bytes and preserves canonical hash, keys, version, references and timestamps. Publish a recode only when smaller. Existing-hash insertion and summary retention use the authoritative stored-codec decoder and retain byte/identity/ref checks. Candidate selection retains required legacy/pending-field repacks; clean Brotli frames are skipped unless recompression was explicitly requested. A frame with
   archived contributors is not repointed by ordinary field repack. No maintained dependency fork or new runtime dependency is introduced.
5. Bind logical **typed Part SELECTs** at the existing database connection boundary. Reuse the upstream factory's sync instance and the existing Effect dialect; guard/narrow the sync runtime dialect once. Compose only canonical Part FROM/JOIN table objects through buildSelectQuery, using extractUsedTable for aliases and preserving their names, column mappers, predicates, joins, ordering and limits.
   Bind the unscoped partRelation once as SQL after the caller has selected fields; only the alias is query-specific. Reuse those resolved decoders directly. Keep the normal QueryBuilder and getTableColumns for explicit scoped selectors whose fields are not yet resolved. Raw SQL, SQL fragments, DML and the shipped physical indexes keep their native semantics. SQL-owned physical accounting/candidate queries use an ordinary
   unmodified QueryBuilder subquery over PartTable, which bypasses typed table composition. Explicit bounded relations remain for arbitrary raw SQL consumers; step-only typed reads use physicalParts. Do not parse SQL or copy platform drivers.
6. The logical Part relation returns hot rows plus current locator-backed tuples. Expose indexed ID, parent and Session metadata from loc/link/block columns so outer predicates can constrain blocks. Keep the measured bounded relations for raw SQL and hash consumers. Session batches belong to the bulk visitor; keep the SQL scopes needed by composable queries. Use locator/link primary-key indexes
   and publish SQLite optimizer statistics inside the archive commit window with PRAGMA optimize=0x10002. This prevents locator-first full-scan decompression and keeps statistics visible with the new representation. Readonly/foreground reads do not repair statistics. Delete partProjection, its binary-only data branch, PartScope.steps and the block discriminator. Session.Info restores native
   CROSS JOIN part INDEXED BY part_message_id_id_idx steps and removes logical_steps. Generation preserves the original physical predicate OR live archive membership through part_link -> part_block -> part_loc, bounded by Message, Session, parent ordinal, block ID bounds and last-step watermark. Narrower producer eligibility makes every live archived member satisfy that predicate. Existing ownership
   transitions retire promoted/deleted members. No payload decode, derived state, cache, guessed Part body or failed-read fallback. RequestUsage's two step reads and MessageV2's three step selections use physicalParts/raw indexed part with explicit parent, Session and type filters. Keep historical Message hydration and arbitrary-Part watermark reads logical.
7. Whole-Event reads use one deferred read transaction on the reserved base sync connection. Select hot rows and candidate blocks using aggregate/after/exclusion bounds, decode each immutable block once, filter the same cursor bounds, and merge by original seq. Remove the redundant event_loc membership Set/query and per-row join in Archive.events. Event publication is all-or-nothing; no API
   removes an individual archived Event. Aggregate removal cascades whole blocks (event.ts remove); expand restores then retires a whole block in one transaction. Keep event_loc for global-ID block lookup and explicit verification. Part members remain individually mutable and keep their live-locator checks. The codec returns both verified raw bytes and its parsed envelope; this reader uses the latter, while embedded SQL point/identity selectors reuse the former.
   These are projections of one format/membership contract, not fallback readers. Keep one persisted-format decode for version, expected kind and typed tuples. Remove the second SQL validation traversal and archive_invalid scalar; immutable grouping and transaction publication establish sid/sequence/partition ownership. Explicit verify diagnoses directory disagreements; it is not a foreground gate.
   Do not retain parsed frames across calls or register per-query metadata/cache SQL functions. Full durable readAfter, sync history and warp use this shared snapshot reader; the exact-retry/identity selectors inside existing write transactions stay SQL.
8. Partial promotion and full expansion share explicit destination columns and the existing tuple projections. Build archive-only SELECTs from part_block/event_block; ordinary logical reads keep the optimizer's inner joins, scoped predicates, typed decoders and hot union. For transfer, CROSS JOIN fixes block -> json_each -> member PK -> link PK, avoiding repeated decoding from parent fan-out. Explicit block ID, not a sequence range union or full locator scan, drives expandBatch. Part joins on current ID+block and message+block exclude retired/rearchived members. Event restores all immutable tuples from that b including across hot gaps. Keep event_user cleanup, native range triggers and transactional deletion after successful insert. Explicit verify additionally counts missing immutable Event tuples from the decoded frame versus matched locators, never applying that assumption to sparse Part blocks.
   For partial moves lookup requested Part keys once in part_loc, constrain delete by Session when called from releasePart, use IN membership for distinct block processing, and retain the requested-ID predicate inside the archive transfer. Reuse the member-list SQL helper (JSON array for bound lists, existing SQL subqueries preserved). Only move archived cold_ref rows when warming the final visible window; MessageV2 passes its selected IDs directly to thawPartRows instead of first materializing bodies. Use INSERT SELECT RETURNING (id, message_id, cold_ref, b from still-live locator) so existing detach accounting consumes returned ownership directly, without a second decode. Exact promotions fail transactionally if a targeted locator cannot resolve. Keep scoped Message/Session detach and grouped reference/link pruning; Part replacement, release and repair use the same batch operation with a single ID. Keep the hot fast path and key-only checks; replace individual physical lookups with one batch read in the write transaction and restore caller order by ID. Preserve shared field decoding, timestamps, refcount release and error rollback. No metadata cache or parallel decoder. Fork reads logical rows and checks vacancy before
   insertion. Import's logical duplicate check and DO NOTHING insert stay in one immediate transaction. Prune a parent/block link when its last live member leaves.
9. Both block kinds store first_id/last_id, computed by SQLite MIN/MAX over their exact tuple IDs. Native Event retirement uses that primary-key range AND old block ID. Each Part parent/block link stores a block-local integer parent ordinal, assigned by row_number over the accepted distinct message IDs. The locator stores the same ordinal alongside its block ID. Both come from the accepted
   rows in one transaction; later changes never renumber them. A native AFTER DELETE link trigger retires locators matching old block AND parent ordinal, bounded by that block's ID range. Interleaved IDs belonging to another parent remain live. A Part-block AFTER DELETE first retires all of its locators using the saved range, then removes links through the indexed parent Session. Link retirement sees no remaining block bounds and has no further work.
   Native deletion needs no application function or payload decoder. Both retirement paths preserve later generations. Cleanup reads the authoritative parent-link relation: a Part block absent from all links is reclaimable, including damaged unused payloads. Selection and deletion stay in the existing immediate cleanup transaction, so a concurrent publication cannot enter between them. No body decode or integrity sweep precedes reclamation. Explicit verify and expand
   retain combined owner accounting and complete logical restoration. Explicit ref-count repair reconciles drifted block_ref groups from verified live siblings before ownerCounts. Apply only after directory and frame checks succeed; the encompassing immediate transaction owns all writes. Remove sparse-block rewriting entirely. Partial dead tuples remain in their immutable block until the last live member leaves; cleanup then removes the
   unowned block. A promoted-and-updated Part is archived from its new hot row, without reading or rewriting old siblings. Expand restores a complete live block with bounded INSERT SELECT inside its existing transaction, preserving explicit column order and native row triggers before retiring the old block.
10. Read and serialize the current eligible Part batch once per immediate publication transaction, then compare every prepared group against that snapshot. Publish parent ordinals, locator rows and reference counts from the accepted source IDs with INSERT SELECT, then delete exactly those hot rows. Publish parent links before joining them to the locator INSERT. Derive block ID bounds from those
    same rows. No content hash, copied member-ID list or second commit is added. Event publication similarly batches its locator and user-position INSERTs and hot-row DELETE. Keep content/eligibility CAS, skip behavior and checkpoint-after- commit semantics; remove sparse-source CAS and repeated serialization helpers. Keep common processed/byte counters after the kind-specific publication. Encoding
    stays on the existing encoder pool outside the reserved database window. Retain the existing bounded queue, cancellation and pool cleanup; no new Worker or background sweep is created.
11. Preserve proof/warming, history boundaries, summaries, reviewer first-match order, stale-assistant visibility and usage accounting. Typed selection replaces this task's projector, Session.getPart, stale-turn and reviewer glue. Stats uses the common storage bulk selection described below. Stale-turn's original one Part SELECT supplies complete membership, so remove the added hasParts state and split hot/archive membership choreography. Preserve
    explicit raw SQL scopes in summary-cache/message-v2 and physical step-only request usage. Input estimates keep filters, 20 samples, 100K recovery budget and the logical last-Part watermark. Search/preview remain their original raw SQL paths.
12. Event replay, global identity checks, claim, sequence, removal and notifications keep their current owners and transaction boundaries. Sync retains its exclusion map; warp retains aggregation, ordering and batch protocol. Event-user positions remain available to Session.Info. Native history, public HTTP/SDK schemas and existing error propagation do not change. Corruption never selects another parser.
13. Add a storage-owned visitPartRows operation for complete, Session-ID-scoped and parent-Message-ID-scoped bulk reads. It owns one deferred snapshot and invokes a synchronous callback for each row batch while that snapshot remains open. Select hot rows with the physical relation. Enumerate candidate block IDs, load one frame at a time, reuse parsed tuples and test live IDs through the locator primary key. Apply parent scope before delivery. Map the same nine
    stored columns, preserving nullable BLOBs and opaque JSON values. Share tuple conversion with explicit verify, removing its SQL reconstruction of already parsed rows and the injected-body parameter. Retain diagnostic corruption accounting and reference checks at their existing owner. Wire loadStatsRows and inspectMessageAndPartRows to this operation. Stats keeps Session/type filters and its stats inspector; history keeps parent scope,
    visibility, payload snapshotting and worker hydration. Consumers retain binary
    message/Part ordering. Full projection qualification calls this actual bulk
    operation. Ordinary composable SQL remains supported.
14. Fold the unshipped archive.ts responsibilities into cold-store, the existing
    persistence owner. Keep a named Archive API value for callers; no forwarding
    file or new barrel. Update the existing lazy database-boundary import, avoiding
    eager Database/ColdStore initialization cycles. This removes one task path
    while adding the stats-data consumer. Share conversion/membership code.
    Add no cross-source field regrouping, reader cache, larger frame, dependency,
    additional migration, background task or worker lifecycle.

| Relation      | Columns, ownership and indexes                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `event_block` | b INTEGER PK; sid FK event_sequence CASCADE; first_seq, last_seq, first_id, last_id; raw_bytes, payload; UNIQUE(sid,first_seq) |
| `event_loc`   | id TEXT PK, b INTEGER; WITHOUT ROWID                                                                                           |
| `event_user`  | sid FK event_sequence CASCADE, message_id, seq; PK(sid,message_id,seq) WITHOUT ROWID                                           |
| `part_block`  | b INTEGER PK; sid FK session CASCADE; first_id, last_id, raw_bytes, payload; index(sid)                                        |
| `part_loc`    | id TEXT PK, b INTEGER, parent INTEGER; WITHOUT ROWID                                                                           |
| `part_link`   | message_id FK message CASCADE, b, parent INTEGER; PK(message_id,b) WITHOUT ROWID                                               |
| `block_ref`   | hash FK cold_storage RESTRICT, b FK part_block CASCADE, n; PK(hash,b) WITHOUT ROWID; index(b)                                  |

Listed payload/identity/count columns are non-null. One archive decode validates
the standard checksummed frame, raw length, version, expected kind and tuple shape.
It exposes both bytes and parsed values; nested data stays opaque JSON with its
existing business validator. No normal-read SQL audit rechecks grouping ownership.
Explicit verify visits each block once and reuses its
decoded live Part rows for grouped reference and field checks. Check retained
parent ordinals against live tuple/locator ownership during that pass.
Do not select a frame once for counts and again for the same rows.

The formal Session schema source (core/src/session/sql.ts, included by drizzle.config.ts) owns the immutable sessionArchiveV1 native SQLite DDL alongside the Drizzle declarations. Keep the seven interdependent tables, indexes, rowid options, foreign keys and triggers as one frozen versioned SQLite definition. No duplicate table definitions, mutable current-schema imports for old migrations or handwritten edits to Drizzle's JSON snapshot. Keep this edition unchanged on later schema evolution. Explain this persistence contract once in Chinese. The two-line template addition in core/script/migration.ts makes renderSchema include the native statements after generated Drizzle statements through Effect.forEach(discard), in the same tx. Regenerate schema.gen.ts with the repository generator and check it. The same versioned data, not the migration object, feeds the ordinary upgrade-only 20261203080000_session_archive with the same ID via migration.gen.ts. Existing recorded installs skip it. Neither path imports or replays a historical migration to provide current persistence. No new public command, extra state, alternate bootstrap, SQL parsing or runtime registration.
Restore core/src/database/migration.ts exactly to integration parent, removing the dated import and call; no generic runner change in the final diff. The snapshot and existing journal transaction still propagate SQL failures. No existing business table is renamed or replaced by a view.
The original live database has no archive tables (readonly sqlite_master check).
Remove steps in the same unshipped DDL; no additional migration. In the owned
candidate only, restore live step-finish and execute-child rows with explicit
columns, retire their locator/reference contribution atomically, keep surviving
frames and reclaim fully dead blocks. Then remove the discriminator. Reuse the
existing ownership protocol; no production backfill for a lab artifact.

### 11-12. Paths and Workarounds

Remove the completed file-entry observer. Bun still owns results; the protected Gate remains unchanged. Preserve the public lifecycle/corruption fixture replacing the duplicate private archive RPC test. Normal Promise settlement followed by an Error assertion replaces only the defective async matcher. The page-local prepared query reuses the same projection and transaction; no alternate success or production workaround is introduced.

| Path                                                                             | Classification                               | Disposition                                                      |
| -------------------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------- |
| Hot versus archived owner, explicit field codec tag                              | Supported domain within one storage contract | Preserve one authoritative locator/decoder choice                |
| Ineligible or concurrently changed candidate, smaller existing frame             | Contracted maintenance pass-through          | Leave business data unchanged; report processed/skipped honestly |
| Corrupt data, unsupported version/tag, missing referenced payload                | Existing failure contract                    | Fail; never retry another source/parser                          |
| Legacy NULL-key field format, native rows                                        | Shipped compatibility                        | Preserve existing decoder and projection                         |
| Whole-Session reheat, independent stats store, custom native fork, SQL rewriting | Rejected alternative                         | No production implementation or dedicated regression tests       |

New alternate-success paths: zero. New production diagnostics: zero; reuse current
task/report/error surfaces. No pre-R1 product workaround is removed. Discarded lab
designs and their special tests never become shipped behavior. The temporary Bun
load hook is an isolated experiment, not a proposed adapter or fallback.

| Unshipped task mechanism                                         | Replacement / deletion                                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Separate archive operation, CLI command, request/parser branch   | Existing compress owner/payload stages followed by Event/Part stages; delete archive-only command and operation handling                |
| Sparse scanner, source-block cursor/CAS and republishing         | Promote modified rows, archive new hot candidates, retain live siblings and reclaim fully dead blocks through existing cleanup          |
| Per-caller ordinary Part selectors and hasParts state            | One typed SELECT composition; keep only raw SQL and step/hash-specific relations                                                        |
| Repeated full-batch CAS reads and per-row directory INSERT loops | One current snapshot and bounded INSERT SELECT publication                                                                              |
| Handwritten copies of schema column decoders                     | Existing getTableColumns plus normal QueryBuilder subquery                                                                              |
| Alternative formats, query-local frame caches, factory copies    | Existing validated UTF-8 frames, direct Event snapshot reads and actual upstream factory instances                                      |
| New archive SHA column and worker checksum field                 | Standard Zstd frame checksum at the existing codec boundary; database block IDs own identity                                            |
| Per-read SQL frame ownership sweep and decode-before-cleanup     | Atomic publication/retirement maintains membership; one decode boundary and explicit diagnostic verify                                  |
| Step partitions, discriminator and logical_steps/partProjection  | Keep step-finish native; use existing archive membership for generation presence                                                        |
| Per-Event membership rechecks                                    | Whole-block atomic publication/retirement already guarantees immutable Event membership; keep diagnostic verify and global-ID directory |

### 13-14. Forward and Reverse Mapping

| Requirement / invariant | Owner and file responsibility                                                                    | Behavioral verification / why reuse alone is insufficient                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| INV-01, 07              | Archive format, maintenance and field recode                                                     | Same-snapshot physical size plus original complete scan corpus; current field codec leaves Event/owner/index bytes untouched                                                                             |
| INV-01, 03, 10, 12      | Part directory publication and native retirement                                                 | Full-snapshot ordinal/ID ownership equality, native deletion, interleaved parents and later generations; complete member-ID lists repeat 94,520,716 bytes already represented in locators                |
| INV-02, 07              | Storage bulk Part visitor and actual stats/history callers                                       | Complete columns, scopes, visibility, ordering and scan timings; current SQL reparses decoded frames and reconstructs every scalar                                                                       |
| INV-02, 03              | Logical Part reader, cold-storage/projector/callers                                              | Public history, anchor, update/delete, summary, fork/import and cache behavior after archive; existing SQL selection cannot see absent physical rows                                                     |
| INV-03, 06              | Combined counts, distinct keys, explicit codec dispatch                                          | Shared refs, legacy/native/mixed cases, verify/expand and corruption; hot-only counts cannot certify archived owners                                                                                     |
| INV-04                  | Event reader, Session.Info, sync/warp                                                            | Retry/divergence, global duplicate ID, filtered pages, exclusion-map and warp parity; physical Event lookup misses packed history                                                                        |
| INV-05, 09              | Existing compress owner plus row cursors                                                         | Interrupt/resume/idempotence, gate release and cleanup; preserve old cursors while adding row compression                                                                                                |
| INV-02, 07              | Native step selectors, producer eligibility and Info directory existence                         | Reopened assistants, multiple-step accounting and preflight; hot steps remove projection work while live directory membership preserves generation state                                                 |
| INV-02, 07              | message-v2.ts inputEstimateHistory and stepFinishParts                                           | Field-cold physical steps without hot confirmation preserve samples, chronology, limits and the logical arbitrary-Part watermark; keep the existing field inspector                                      |
| INV-03, 06              | cold-store.ts insertPackedBytes / retainSummaryPayload                                           | Repeated freeze/summary after recode shares the unchanged hash/bytes with correct refcounts; current Zstd-only insert checks reject before the shared decoder                                            |
| INV-08                  | Lab scripts / test fixtures / final commit path list                                             | Disk high-water guard, readonly source, no startup, task-only staging; no production quota feature is justified                                                                                          |
| INV-10                  | Block bounds, Part parent ordinals and native retirement triggers                                | Native SQLite single-Message/Session/block deletion without application functions; same-ID writes after deletion, live siblings and later-generation locators remain correct                             |
| INV-11                  | Gate, package checks and commit hooks                                                            | Complete task-path stop check, typechecks, applicable regressions and unskipped commit hooks; no silent size approval                                                                                    |
| INV-12                  | Typed archive producer, transactional publication, native member retirement and metadata cleanup | Changed/reopened-source CAS, publication rollback, native delete/same-ID/rearchive and live-sibling fixtures; orphan cleanup succeeds without needing its payload. No new hash cursor or always-on audit |
| INV-15 | Session schema -> full generator and incremental registry -> existing database bootstrap | Standalone schema, previous-layout upgrade twice, journal and readonly tests, generator freshness |
| INV-16 | cold-store.ts Archive promotion, detach, verification and expand; cold-storage.ts mutation; message-v2.ts final window | Real compress, subset ownership, sparse Event restoration, corrupt-locator and query plan checks; existing cursor/rollback tests |

INV-11/14 maps isolated preload -> setup HTTP import -> unchanged finalizers -> stock plugin/MCP/mDNS/SDK/import cases. INV-06/11 maps encoder rejection -> ordinary Promise await -> existing cold-v3 assertion and success-negative control. INV-02/07 maps all five page consumers -> `withRequests` prepared projection -> public list/children/search/native tests and the exact-value memory loop. Query preparation is page-local because IDs alone differ; the generic adapter already owns parameter binding, execution and transaction context and stays unchanged.

Each new block/locator/link/reference relation belongs to the persistence owner:
payload storage, ID lookup, parent lookup, Event range/user-position lookup and
field lifecycle have distinct exercised queries. A standard frame checksum and
one versioned decode protect the persisted-byte seam; transaction ownership owns
process correctness. Existing field hashes remain content addresses. Brotli is
justified only by the coupled capacity/latency qualification;
without that proof it must be removed from the proposal. A storage reader module
owns shared SQL selection and tuple restoration, preventing per-consumer decoders.

| New concept                                                        | Requirement / evidence                                                                        | Why existing logic cannot carry it                                                                                                                                             |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page-local prepared request projection | INV-02/07; measured list CPU failure and real page-projection loop | Reuse the adapter's existing prepare/get API; rebuilding the same larger SQL per row is unnecessary. No result cache or new adapter is required |
| Event/Part payload blocks plus ID and parent directories           | INV-01/02/04; full S2 row/ref equality and size                                               | Field packs leave physical owner/Event membership and indexes intact                                                                                                           |
| Native steps and directory generation presence                     | INV-02/07; real Info feedback and conservative capacity bound                                 | Usage and existence do not require payload reconstruction; existing directory identity carries the needed information                                                          |
| Shared bounded relation, portable JSON iteration and byte scalar     | INV-02/07; real Bun/Node probes and eight workload digests                                    | Existing physical relations omit rowless owners; per-owner expansion and redundant serialization add work                                                                      |
| Atomic single-owner promotion and grouped archived field refs      | INV-03/05/06; projector/clone/import and field lifecycle contracts                            | Existing mutations/proof triggers and owner counts know only physical rows                                                                                                     |
| Block-first transfer and transaction-local returned members | INV-03/04/05/06/16; timed path and corruption evidence above | Scope re-selection decoded each Part twice. Unfiltered joins permit planner reordering; physical owner reads alone omit archived rows. A block-keyed insert preserves immutable Events and reuses exact live Part membership. |
| Stored Brotli codec with existing recode RPC                       | INV-01/06; same-byte recode saved 273,906,787 payload bytes                                   | Existing Zstd-only tags cannot decode the qualified smaller frames                                                                                                             |
| Row stages in the existing compress cursor                         | INV-01/05/09; maintenance parser/executor and worker callers                                  | Field-only processing leaves row/Event bytes untouched; existing lease/gate/checkpoint own execution                                                                           |
| Versioned SQLite schema data, native ID bounds and generated fresh composition | INV-02/05/06/09/10/15; SQLite-only trigger and storage constraints | Drizzle alone omits these objects. Native SQL supplies one version shared by the generated schema and registered upgrade, without a dated runner dependency. |
| Typed Part query composition and physical storage selection        | INV-02/03/09; Bun/Node factory, alias, join and write probes                                  | Six caller/CLI changes are removed while ordinary typed Part readers retain their logical rows; raw SQL is not rewritten                                                       |
| Direct immutable Event snapshot reader and parsed codec value      | INV-04/05/07; publication/remove/expand own whole blocks; matched 57,136-Event feedback below | SQL reconstruction and per-row membership checks repeat guarantees already owned by the atomic lifecycle; decode once, no cache                                                |
| Parent ordinal on the existing link and locator                    | INV-01/02/03/10/12; full-corpus ownership check and native deletion                           | Bounds alone cannot distinguish parents. One immutable local ordinal preserves exact ownership without copying every full ID or adding another relation                        |
| Storage bulk Part visitor                                          | INV-02/07; 48,422.62 ms full-row diagnostic with matching values                              | Bulk consumers can consume the already parsed frame and primary-key membership directly; SQL composability otherwise requires another JSONB/scalar reconstruction              |
| Standard row-archive compression level                             | INV-01/06/07; level-20 samples retain identical raw bytes                                     | Density is owned by the existing encoder; field frames, boundaries, persisted format and checksum stay unchanged                                                               |
| Standard archive frame checksum and ownership-based cleanup        | INV-06/12; native Bun/Node checksum probes and cleanup lifecycle control                      | This replaces custom archive SHA metadata and body-validation work; shipped field addressing stays intact. Existing parent retirement makes directory membership authoritative |

### 15. File-Level Plan and 19. Diff Budget

The final scope is **18 production paths**, including both generated sources. Also count the build-only generator separately (script/guard/lib.ts:227–230 defines production sources under packages/*/src) and include its two added lines in the 640 line cap. No behavior moves to tooling. All paths enter review and Gate.

| File under `packages/`                                          | Required responsibility                                                                                                                                                 | Added-line allocation |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------: |
| `core/src/session/sql.ts` | Stored field codec domain and type-only project ID and frozen SQLite archive schema | 32 |
| `core/src/storage/cold-codec.ts`                                | Existing codecs, typed archive input and standard row compression level; no archive SHA                                                                                 |                    79 |
| `core/src/storage/cold-store.ts`                                | Block transfer and logical selection, bulk visitor, archive lifecycle, parent ordinals, publication and existing diagnostics; share conversion rather than SQL reconstruction |                   411 |
| `core/src/storage/cold-storage.ts`                              | Atomic promotion/detachment, shared references, bulk facade export and fork uniqueness                                                                                  |                     8 |
| `core/src/storage/cold-maintain.ts`                             | Existing compress cursor and worker/lease/checkpoint lifecycle; no separate archive operation                                                                           |                    37 |
| `core/src/database/database.ts`                                 | Lazy storage hooks and sync/Effect query-instance binding                                                                                                               |                     3 |
| `core/src/database/schema.gen.ts` | Regenerated complete fresh schema | 2 |
| `core/src/database/migration/20261203080000_session_archive.ts` | Upgrade only, pinned to the same DDL version | 8 |
| `core/src/database/migration.gen.ts`                            | Generated registry entry                                                                                                                                                |                     1 |
| `core/src/event.ts`                                             | Point/retry semantics and full durable reads through the storage owner                                                                                                  |                     6 |
| `core/src/session/info.ts`                                      | V1 positions, native steps, directory generation existence and page-local prepared request projection                                                                  |                    12 |
| `core/src/session/request-usage.ts`                             | Physical step-only ledger reads                                                                                                                                         |                    10 |
| `opencode/src/session/message-v2.ts`                            | ID-only warm, proof, input estimates and raw/step-specific selection; ordinary reads retain their common seam                                                                         |                     6 |
| `opencode/src/session/summary-cache.ts`                         | Indexed raw SQL selector uses explicit logical membership                                                                                                               |                     4 |
| `opencode/src/cli/cmd/import.ts`                                | Duplicate check and DO NOTHING share one per-Part transaction using the existing Effect transaction API; typed Part selection includes archived IDs                     |                     6 |
| `opencode/src/server/routes/instance/httpapi/handlers/sync.ts`  | Existing exclusion map through the Event snapshot reader                                                                                                                |                     3 |
| `opencode/src/control-plane/workspace.ts`                       | Aggregate history and unchanged warp batching                                                                                                                           |                     4 |
| `opencode/src/cli/cmd/stats-data.ts`                            | Storage bulk selection with original type filters, ordering and statistics inspector                                                                                    |                     6 |

Total target allocation: **638 production additions across 18 paths**, plus **2** in the build tool `core/script/migration.ts` to render the schema (640 combined). 14 test paths, one plan: 34 paths overall.
The sole new handwritten file is the migration; withdraw unshipped archive.ts and delete no pre-R1 file. Removing step partition/projection funds the directory predicate and physical filters. Allocations may shift within approved responsibilities and hard ceilings. Count additions, deletions and net change separately. Exclude unrelated post-baseline commits/worktree hunks by attribution, never by reverting them.

Remove this task's changes from projector, Session.getPart, stale-turn, reviewer and CLI db. Typed Part selection supplies their reads; compress owns election, authorization and observation. Preserve unrelated edits. Keep the generic Effect adapter and both drivers unchanged. Public Protocol/HttpApi shapes stay unchanged; no client generation.

Production and tests each stay <=640 additions, with Gate's size/shape/dependency/type rules unchanged. Generate the complete schema and registry; no second registry, public setting, dependency or command. Count the final attributed diff. Retain compound compress-and-use assertions that detect pre-R1 missing capability; remove assertions specific to withdrawn layouts or private helpers.

Test file plan: preserve the setup HTTP import and final import-fixture equality; remove the 14-line file-entry observer. Keep the public projector Part/Event corruption/restore loop, fractional time and Unicode data replacing the duplicate private RPC fixture. Await each real cold-v3 loop rejection before matching the reader corruption tag and encoder Error; every input and rejection requirement remains. Expected totals: 14 test paths / up to +640, 18 production paths / +638, generator +2, one plan and 34 task paths. Count the complete attributed diff before release. Extend the public fork case with scoped compression, native deletion, read-only detection, explicit repair and exact sibling restoration before and after expand.

R36 TDD: extend the public archive lifecycle in core/test/session-projector.test.ts (or the existing Event replay fixture for Event assertions). Use literal IDs, subset/order and surviving references after real compression; verify an absent Event locator is detected and full original history survives expansion. Keep pre-R1-sensitive archive setup/assertions and deadlines, consolidate fixture setup and assertions within the same 14 paths. No private spy or source-text assertion in the repository. The in-memory probe above is the decode-count and query-plan red/green loop, including exact transfer slope for selected IDs, mixed blocks, no unrelated damaged frames touched and original ordering. Caller selection is outside the thaw transaction; warm IDs must not predecode. Validate rollback on a failed transfer, callback/lease safety via existing maintenance tests. No new domain guard or hash. Only non-obvious join-order constraint merits a Chinese comment.
Commands: from packages/core run bun test --timeout 30000 ./test/session-projector.test.ts --test-name-pattern 'keeps archived fork' and bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts ./test/database-migration.test.ts. From packages/opencode run bun test --timeout 30000 ./test/session/messages-pagination.test.ts ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts. Both packages bun typecheck. Root task-scoped git diff --check and bun script/guard/gate.ts stop --files <34 paths CSV>, normal hooks and single Preflight push of replacement candidate only; require Linux, performance and guard-required. S3 byte and scan results retain their original scope; the changed costs are measured separately on bounded memory fixtures.

### 16-17. TDD Slices and Comments

Test-fixture primary route: configure isolated XDG/home/DB -> register existing projectors -> import the HTTP cleanup owner once -> run original cases -> run the original HTTP, runtime and filesystem finalizers. Loading the module evaluates descriptors, not a live OpenCode/Daemon listener. Preserve error propagation, original 30000-ms hook/test limits, public API shapes and all production behavior. Setup load errors remain failures; there is no alternate success branch. Required verification is through the existing test executable, not source-text or private counters.
Lifecycle TDD slice: retain the stock toggle/plugin tests as the red signal, move only the import for green, then run the mixed MCP/mDNS/SDK/import group to check early import and module-stub interaction. No new assertion is added for the post-baseline HTTP cleanup change or an intermediate archive implementation. Remove only the redundant task-added setup check in the import fixture; its final exact result still detects replacement of archived/hot originals or omission of the new Part.
The completed diagnostic is removed. Preserve public maintenance/read/verify/fork/mutate/expand coverage and original deadlines. For the matched three-worker codec slice, retain the observed 30-second red, apply only the assertion repair, then run the original 26-file loop. The success-negative control proves the new assertion still rejects success. For prepared projection, retain the original performance red, exact-value page loop and public list regression; then run Core/Opencode types, complete owned-path Gate and the unchanged preflight. No new timing-sensitive unit assertion or test of an intermediate layout is introduced. Comments: none needed for these small changes. Existing corpus bytes/codecs and raw scan algorithms stay unchanged.

Use public maintenance + Session/Event/statistics seams, one red/green slice at a time. Baseline-red capability is unchanged physical Event/owner capacity after compress; the behavioral assertions protect the compound archive-and-use requirement rather than retaining tests for discarded intermediate layouts.

| Order | Seam / behavior                                                                                                                                  | Existing suite / baseline red                                                                                                                  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Compress then history/point read/expand preserves literal values, including a schema-valid fractional Part timestamp, and reduces physical bytes | Existing cold/projector fixtures; pre-R1 compress leaves Event/owner bytes outside compression, so the compound size-reduction assertion fails |
| 2     | Update/delete/rearchive, native single-Message delete and same-ID write, shared siblings/fork refs, target-ID collision and duplicate import     | Same storage fixtures plus projector/import coverage; baseline cannot perform archive before these behaviors                                   |
| 3     | Exact Event retry/divergence, duplicate global ID, filtered pages and sync/warp                                                                  | `core/test/event.test.ts`, `test/session-history.test.ts`, existing Opencode sync/workspace tests                                              |
| 4     | Summary, reviewer first-match, history boundaries, proof, reopened assistant/recovery, step ledger                                               | Existing storage, pagination, prompt, stale-turn, reviewer and request-usage behavior suites                                                   |
| 5     | Complete stats/export, hidden and native/mixed/legacy values, explicit codec corruption                                                          | Existing stats-parity/mixed-history/cold suites; fixed independent values and before/after complete outputs                                    |
| 6     | Cancellation/resume/idempotence, short SQL windows and fresh/upgrade DDL parity                                                                  | Existing cold-v3/maintenance/migration fixtures; use existing isolated worker and authorized isolated CLI/Daemon fixtures                      |

Within slices 4-5, extend existing fixtures with archive-then-use behavior: `inputEstimateHistory` must retain the literal 120000-char/30000-token sample, hide unrelated/hidden/model-mismatched rows, keep the 90000+10000 cumulative budget case and 20 hot confirmations, and return an archived-only last-Part watermark. Replace packed-step assertions with field-cold physical step behavior; rewrite the step-discriminator fixture as different-parent exclusion. The compound
Info fixture covers terminal execute children and archived reasoning across compress and reopen. Retain only baseline-red compress-and-use assertions. For stored codec reuse, archive/recode a payload then freeze the same canonical content and commit the same summary from another owner; retain one hash, unchanged bytes and two real references. Existing corruption/canonical collision assertions still fail. Baseline red is the compound archive-and-use capability, not a test that
only distinguishes two intermediate encodings or asserts private call counts.

Add Chinese comments only for atomic ownership transfer, immutable sequence bounds, the measured SQL loop order and compression outside the database reservation. Do not add task history or explanatory comments to unchanged code. Existing unsupported malformed input repair behavior is preserved at its current owner, not normalized by archive.

### 18. Verification and Current Gate

Schema TDD (packages/core): replace the fresh side of “installs identical archive relations” with standalone schema.up, retaining independent literal membership and SQL equality and the two applyOnly calls against a fixture of the four prior parents. The pre-R1 schema and R33 each lack these twelve objects. Keep normal DatabaseMigration.apply coverage, full journal count, reopened readonly history and native retirement. Run bun test --timeout 30000 ./test/database-migration.test.ts --test-name-pattern 'installs identical archive relations' red then green. Regenerate with bun script/migration.ts; check bun script/migration.ts --check, rerun the standalone memory assertion, bun typecheck and bun test --timeout 30000 ./test/database-migration.test.ts ./test/database-migration-legacy.test.ts ./test/database-goal-migration.test.ts ./test/session-projector.test.ts ./test/event.test.ts. In packages/opencode run bun typecheck; unchanged reader, worker and capacity paths retain the R33 evidence. At root run bun script/guard/gate.ts stop --files <all task paths CSV>, scoped diff --check, normal commit hooks and a single candidate preflight push. Linux, performance summary and guard-required must pass for the replacement SHA. No protected-file changes or new corpus experiments.

Test initialization verification, cwd `packages/opencode`, Linux Bun 1.4.4 with existing `--timeout 30000 --preload ../../script/guard/leak-preload.ts`: the original five-file `test/cli/tui/plugin-{add,install,lifecycle,loader-pure,toggle}.test.ts` group produced 16 passing cases plus one unnamed hook timeout. The minimized `test/cli/tui/plugin-toggle.test.ts` repeats it. The external warm-import prototype passed that file 4/21 and the mixed `test/cli/import.test.ts test/mcp/browser.test.ts test/mcp/oauth-browser.test.ts test/server/httpapi-mdns.test.ts test/server/sdk-v1-smoke.test.ts test/cli/tui/plugin-toggle.test.ts` group 18/57. Prototype commands used `CI=true GITHUB_ACTIONS=true FORCE_COLOR=0 OPENCODE_DISABLE_LSP_DOWNLOAD=true HOOK_PROBE_WARM=1` and the external probe as an additional preload. After approval, run the same files with the real test-preload change and no probe or warm flag, then `bun typecheck` in `packages/opencode`, task-only diff/budget checks, unchanged Gate, full independent implementation audit and the normal replacement-commit/single-push sequence. Final preflight remains mandatory; no local result substitutes for it.
Historical R30 diagnostic controls passed the original CLI pair 20/32 with live file entries and preserved exit 1 for the deliberate failure, as recorded in its implementation evidence. The observer is now removed; current acceptance uses real-source regressions without the diagnostic loader or any requirement for file-entry output.
Public-frame regression: from `packages/core`, `bun test --timeout 30000 test/session-projector.test.ts --test-name-pattern 'keeps archived fork references and late mutations exact through cleanup and expand'`, with no loader probe; expect the existing lifecycle plus both damaged-frame checks. From `packages/opencode`, run `bun test --timeout 30000 --only-failures test/storage/cold-v3.test.ts`; run each affected package's `bun typecheck`, actual full-task Gate, budget/diff checks and full implementation audit. Any newly observed preflight defect requires its owning repair, never a diagnostic-only completion claim.

S2 measurements below are historical. Reuse the retained S3 corpus and writer output. The readonly memory check `bun D:\Temp\opencode\archive-r26-step-size.ts` uses the real decoder and actual Part schema/indexes: 535,086 steps plus 78 execute children take 317,968,384 bytes. Without subtracting archive reclaim, plus 16 MiB allowance, the total is 6,332,608,512 bytes; runtime 18.565 seconds. Final publication must record actual size, restored-value equality, counts and FK/integrity checks. Use short Info feedback and package checks before one normal push. Preserve saved scan evidence and its limitations; no new baseline or repeated full experiment loop. Preflight covers its own scenarios; the separate <=30% scan gate remains required.

`bun D:\Temp\opencode\archive-r27-fields.ts base` then `current` compares original codec/bytes with current code/Brotli for 809 identical addressed frames, 101,367 entries and 438,712,875 raw bytes, selected every 32nd common hash. Three times: base 3623.9585/3586.6943/3270.0699 ms; current 4321.2191/4267.1351/4386.1750 ms. Median ratio 1.2048; the saved older whole-scan failure remains historical. The source was readonly; 582 unmatched new-pack hashes are outside this short sample. `bun D:\Temp\opencode\archive-r27-events.ts base|current|immutable` compares 48 aggregates, 169,497,083 archived raw bytes and 57,136 Events. All nine digests equal `73ab0a1f5c89f163d7a77abecb0913fdfffe862fc1be3953c9d0599bdc899941`. Three times: base 3929.4928/1600.9875/1447.3334; current 1565.4619/1407.2588/1378.5753; immutable 1307.6540/1079.0507/977.9763 ms. The deletion reduces current median by 23.32%; the original first sample includes cold I/O. Each complete command batch finished below one minute. These qualify the repair direction, not whole-corpus p95.

`session-archive-public.ts` executes real `aggregateStats`, `MessageV2.stream` (50-Message pages), field decoding, Drizzle-compatible projection, `searchCondition`, `SessionPreview.load`, aggregate Event reads and Effect-database `selection`. The lab hook substitutes the proposed storage seam only; product code will use owned relations, never a TEMP table shadow or source-rewriting plugin. SQL tuple shape decoding uses the existing Drizzle column decoders. Session.Info uses the real Effect SQL facade's prepared-query caching, matching its production callers.

The baseline full stats report has a pre-existing spread-append stack overflow at `stats-data.ts:1311,1334`. Both lab arms use the same bounded-append substitution, retain the full corpus and hash the entire report. This limitation remains a Follow-up, and the report is not represented as an unmodified product-command run.

| Command (Python executable `D:\ProgramData\miniforge3\python.exe -B`; scripts under `D:\Temp\opencode`) | Result / tested scope                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `session-archive-lab.py backup`, `inventory`                                                            | Read-only consistent source: 3,492,466 pages, 14,305,140,736 bytes; 70.078 s; quick_check passes                                                                                                      |
| `session-archive-verify.py baseline`                                                                    | 26 tables / 6,306,371 logical rows; 327.75 s; independent typed multiset fingerprints                                                                                                                 |
| `session-archive-bench.py baseline --trials 5 --timeout 1800` (resumed by `--operations`)               | Eight workloads, five saved samples each, repeat digests/counts identical                                                                                                                             |
| `session-archive-layout.py candidate`                                                                   | Published 6,122,418,176-byte row layout; reference compressed to 5,521,912,777 bytes with full raw-byte SHA verification; observed task peak 14,305,468,946 bytes                                     |
| `session-archive-recode.py`                                                                             | All 25,869 field records processed; exact canonical bytes/identity preserved; 273,906,787 payload bytes saved; 5,848,215,552-byte intermediate, integrity/FK pass                                     |
| `session-archive-part-groups.py`; `session-archive-verify.py selftest`                                  | 5,886,382,080-byte published candidate; 20,224 Part blocks, 2,867,237 archived Parts; full 6,306,371-row/reference verification passes; 28 untouched tables byte-identical; 21 negative controls pass |
| `session-archive-journal.py wal`, then without argument                                                 | Match baseline/production WAL mode, checkpoint empty; final freelist zero and no sidecars after close; footprint 11,408,694,113 bytes                                                                 |
| `session-archive-bench.py candidate --trials 5 --timeout 1800` (resumed by `--operations`)              | Eight workloads, five current WAL-mode samples each; all source digests/counts preserved                                                                                                              |
| `session-archive-bench.py compare --trials 5`                                                           | Exit 0, acceptance passed; each median and nearest-rank p95 ratio <=1.25                                                                                                                              |
| `bun D:\Temp\opencode\session-archive-relation.ts`, cwd `packages/core`                                 | Typed aliased relation preserves projections, predicates, joins, order/limit, JSON/blob/NULL mapping and physical writes; fixture type diagnostics zero                                               |
| `session-archive-promotion.ts`                                                                          | Actual replacement preserves prior parent/Session/time_created semantics and rolls back the complete ownership transfer                                                                               |

Final timings in milliseconds, all five trials per arm:

| Workload   | Baseline Median / P95     | Candidate Median / P95    | Median / P95 Ratio |
| ---------- | ------------------------- | ------------------------- | ------------------ |
| stats      | 40045.3303 / 51763.7718   | 36722.3754 / 38616.3444   | 0.9170 / 0.7460    |
| projection | 50517.0109 / 58437.1474   | 44722.7816 / 45221.4849   | 0.8853 / 0.7738    |
| fields     | 123789.2776 / 126770.8441 | 125525.7116 / 129539.3576 | 1.0141 / 1.0219    |
| infos      | 9586.6863 / 11091.2705    | 8275.0130 / 8336.7632     | 0.8632 / 0.7517    |
| preview    | 2615.2903 / 4511.4928     | 2358.9681 / 2533.5703     | 0.9020 / 0.5616    |
| events     | 45930.3763 / 102528.4095  | 38695.9013 / 38781.0184   | 0.8425 / 0.3783    |
| search     | 522482.0084 / 532135.3242 | 407201.0303 / 410102.5971 | 0.7794 / 0.7707    |
| export     | 809418.1947 / 855451.1648 | 613628.0837 / 637012.8704 | 0.7582 / 0.7447    |

Artifacts: `session-archive-bench-baseline.json`, `session-archive-bench-candidate.json`, logical manifests and `session-archive-part-groups.log` (full verification at line 137). Corpus identity is `5bc1f5b5b6772fe9a84010137e80fb05f2fc4577f57e736d4ba8e14338cc0174`; public harness SHA is `8219d6f36590219422cd6964a4ceae474ebe98070c9fdcf1b70a49f56936cfeb`. S2 has 9,555 Sessions, 609,455 Messages, 3,212,605 Parts and 1,943,728 Events. Native SessionMessage/input/context-epoch rows are empty in this corpus; planned mixed/native fixtures remain necessary. Both benchmark phases ran sequentially, with no concurrent encoding; the five samples are matched by corpus, not interleaved.

Historical mixed-block and DELETE-mode controls stay excluded. A readonly overlay decoded one block 2,685 times; block-first CROSS JOIN reduced that to one. Failed rotation and empty sqlite_sequence removal remain recorded in the saved verifier. Lab journaling, substitutions and quota accounting never become production code.

Compatibility qualification: `bun D:\Temp\opencode\session-archive-compat.ts estimate red` and `reuse red`, cwd `packages/opencode`, exit 1 at the observed missing sample and Zstd-only reuse gates. `estimate fixed` and `reuse fixed` exit 0 using only in-memory substitutions and real `MessageV2.inputEstimateHistory`, `ColdStorage.freezeOwner` and summary retain functions. Selection-only and restoration-only controls each lose the sample. Both corrected branches keep parent-indexed access, the literal samples, 100K/20 limits, filters and watermark. Recode/reuse preserves Brotli bytes/hash with two Message owners and two Session owners; kind/size/refcount controls and altered same-length canonical bytes still fail. The probe uses a row-union archive fixture, not the final block decoder; cold-referenced physical steps and full SummaryCache CAS/FK/concurrency belong to the planned production integration fixtures. Existing full-corpus artifacts were not changed by this probe.

After exact approval, run package-local narrow archive tests, then from `packages/core`: `bun test test/event.test.ts test/session-projector.test.ts test/database-migration.test.ts test/session-info-selection.test.ts test/session-history.test.ts`, applicable request-usage tests, `bun run script/migration.ts --check`, `bun typecheck`. From `packages/opencode`: existing cold/cold-v3, stats-parity/stats-mixed-history, pagination/server-messages, summary/prompt, stale-turn, reviewer, import, HTTP sync/workspace and DB-maintenance suites, then `bun typecheck`. Inspect any subprocess suite before running it: the user's no-application/no-Daemon-start constraint remains binding; reproduce worker/gate contracts in isolated fixtures. Run the repository's applicable guard/lint/commit hooks without suppression.

Same-corpus acceptance records results and timings, with sampling limits explicit, for search/preview, Message/Part projection, complete stats, fields, hydrated export and Event history separately. The final audit reconciles the user's limits. No averaging workloads or counting a codec-only microbenchmark as a complete report. Record exact trial counts, corpus and any baseline limitation. Re-run the original red-capable loop. RSS appeared only in direct diagnostic stdout and was filtered from the saved benchmark JSON. No complete-corpus peak-RSS acceptance claim is made. Record resource observations during implementation's isolated maintenance/gate checks; the user-visible hard gates remain capacity, elapsed ratios and experiment disk.

### 20-24. Risks, Follow-Up, Audit and Implementation Records

R25 fits capacity and budget but failed preflight. Short feedback and the capacity bound support the hot-step route. Final capacity, scan limits, unchanged preflight, independent approval and task-only commit remain required. Reuse saved artifacts; earlier regressions stay recorded, and changed paths need current verification. No user decision is pending. Native Part retirement uses an ID-range primary-key scan plus exact block/parent ownership. The range is not a fixed row-count bound for sparse rearchived IDs; the full current corpus and interleaved/later-generation cases are qualified below.

Follow-up outside scope: host identity/cluster coordination, streaming sync parser redesign, the baseline probe's process-exit behavior, and the observed full-report spread-append stack overflow at `stats-data.ts:1311,1334`. The latter is recorded with the same lab substitution on both arms; no production repair is included. Historical migration replay from an empty database also fails because `20260725100000_migrate_review_agent` accesses `request_usage` before `20261009114905_session_request_usage` creates it. Baseline fresh initialization uses the generated snapshot, so preserve that path; no unrelated migration repair. Rejected speculation: new cross-host locks, global LRU, second stats authority, new user configuration and maintained native forks.

Revision delta from R14: new terminal state and 25%/6 GB/budget requirements; fresh 14.305 GB S2 fixture, nested tuples, bounded Event frames, completed steps with step-only partitions, and same-byte field codec recoding; shared connection/ migration setup; all reviewer/ledger consumers and scoped mutation promotion. R16 adds membership metadata, binary JSON iteration and measured scope reduction to R15; corrects the lab journal-mode mismatch and replaces rotating-file tests with saved same-corpus baselines. Original data/worker/compatibility requirements remain. No production implementation is retained from any previous revision.
Historical verdicts below remain verbatim.

Plan audit history: **7 completed rounds**, including R25 APPROVE. R17, R21-R24 verdicts remain historical; the additional-round authorization is recorded in section 1.
Independent handoff contains only verbatim requirements, this plan
path, repository root and `Audit mode: plan`. R24's historical verdict is preserved below; R25 requires its own approval.
The retained implementation is not verified;
implementation audit: **0/3 rounds**.
Commit is authorized only after
the actual full diff receives independent APPROVE and all verification passes;
use a task-only path list and leave unrelated index/worktree content intact.

### Plan Audit 6: R24
Invocation: `ses_dc26145e4ffeusrNIziM27KpkF`. Full-scope verdict, verbatim:
## Blocking findings
No blocking findings.
## Non-blocking findings
**B-04 已在 R24 的计划范围内解决。**
- Part 时间戳明确沿用既有 `Schema.Finite` 合同，保留小数且不舍入；Event sequence 继续保持整数合同。见 `docs/plans/unified-session-cold-archive.md:120-138`、`:624-629`。
- 修正位于现有 codec 边界，没有增加写入审计、调用方补救、状态或备用读取路径。
- 已直接检查更新后的隔离探针：它通过真实 `PartUpdated` Schema 接受 `1.5`，调用实际 replacement、编码和发布函数，并检查再次归档后的时间值、共享兄弟成员及退休／清理行为。见 `D:\Temp\opencode\session-archive-parent-retirement.ts:9-13`、`:88-108`。
- 产品验证已映射到现有“压缩、读取、展开并减少体积”的复合测试，保持对 pre-R1 缺失能力的敏感性。见计划 `:887-899`。
前轮 B-01、B-02、B-03 的修复方向完整保留。未发现新增非阻塞缺陷。
## Follow-up
继续保留既有独立事项：
- 全量 stats 的 spread-append 栈溢出。
- 从空库完整重放历史迁移的顺序问题。
- 跨宿主协调、sync 流式解析及基准探针退出行为。
这些事项不进入本次新增 invariant，也不授权顺手修复。
## Rejected speculation
- 不要求恢复 archive SHA、额外哈希游标、逐次 SQL 所属关系校验或清理前解压。
- 不要求新增全局缓存、整 Session 回热、第二套统计存储或依赖 fork。
- 不要求恢复 sparse-block rewriting。
- 不以当前原型超预算否定缩减计划；最终实际 diff 仍须满足全部硬上限。
- 接受既有合法小数时间戳不要求放宽 Event sequence、格式版本或损坏拒绝合同。
## Requirement and traceability coverage
本轮覆盖完整原始需求、R24 全部目标设计、18 个计划生产路径、拟撤回的调用方接线，以及直接受影响的生产者、消费者和测试。调查 HEAD 保持为 `d622a48509…`。
| 范围           | 审计结果                                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| 原库与运行隔离 | 保留原库只读、禁止启动应用／Daemon、单基线与单候选、15 GB 实验高水位约束                                          |
| 容量           | 复用前轮独立核对的 S2 历史结果：14,305,140,736 → 5,886,382,080 bytes，缩减 **58.85%**；最终生产布局仍须同快照验收 |
| 扫描性能       | 八项、每组五次历史样本的结果摘要一致，median/p95 均低于 1.30；最终生产 reader 继续逐项验收                        |
| Part 生命周期  | 读取、更新、删除、fork、import、summary、reviewer、proof、warming、stale-turn 均有映射；B-04 的数值域缺口已补齐   |
| Event 生命周期 | exact retry、全局 ID、sequence、过滤分页、durable、sync、warp 和删除保留原责任边界                                |
| R24 修订范围   | 局部替换 Part 时间戳谓词并补充既有复合测试；未增加生产文件、状态、表或分支体系                                    |
| 修改预算       | 分配仍为 **18 路径、620 行生产 additions、600 行测试 additions**；生产与测试各 ≤640                               |
| 验证与终态     | Gate、package checks、最终容量／性能、独立实现审计和任务范围 commit 均保留为必经阶段                              |
本轮执行只读 git 检查并复核计划、源码和探针；未重新执行测试、Gate 或数据库实验。当前生产工作树仍需完成计划中的缩减与验证。
## Primary-path and fallback verdict
通过。
现有 `compress` 继续作为唯一维护入口；Core 存储层统一负责逻辑成员关系、格式恢复和引用生命周期。既有事务、worker、lease、取消及 checkpoint 保持原职责，持久 codec 标签选择唯一 decoder。
R24 在原 codec 内修正接受域，直接消除 B-04。撤回该修正会重新引入合法 Part 归档后不可读的问题；当前修正无需额外机制。
## Code quality verdict
计划层面通过。
R24 保持用户要求的收敛方向：删除独立 archive 操作、sparse 重写、重复字段映射、调用方专用接线及新增 archive 哈希校验。时间戳修正没有扩大文件或代码预算。
最终实现的类型、风格、生成文件、实际 additions 和 Gate 结果，仍由完整任务 diff 及独立实现审计验收。
## Release verdict
**APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R24。**
这是更新需求后的第 **6/6** 轮 full-scope 计划审计。原样记录本 verdict 后，可设置：
- `Status: approved`
- `Approved revision: R24`
- `Implementation allowed: yes`
`verified-implementation-and-commit` 终态仍须完成批准范围内的实施、全部硬门禁、独立实现审计及任务范围提交。
### Plan Audit 5: R23
Invocation: `ses_dc26145e4ffeusrNIziM27KpkF`. Full-scope verdict, verbatim:
## Blocking findings
### B-04 归档时间戳校验收窄了既有写入合同，合法 Part 会在压缩后无法读取
- **Violated invariant:** INV-02、INV-06、INV-12。压缩必须保留既有合法数据的可读性；正常发布流程不得产生自身 decoder 拒绝的存储表示。
- **Evidence class:** reachable
- **Producer and execution path:** `/sync/replay` 接收合法的 `message.part.updated.1`，其中 `time` 可以是 `1.5` → EventV2 按现有 Schema 解码 → projector 将该值直接写入新 Part 的 `time_created` → 已完成 Assistant 下的 `step-start` 满足归档资格 → encoder 保存该数值，发布事务删除物理 Part → 后续逻辑读取在 tuple 校验处失败。
- **Source evidence:**
  - 公共 replay 入口接受事件数据，并交给既有事件校验：`packages/opencode/src/server/routes/instance/httpapi/groups/sync.ts:12-22`、`packages/opencode/src/server/routes/instance/httpapi/handlers/sync.ts:35-52`。
  - `PartUpdated.time` 的合同是 **`Schema.Finite`**，允许有限小数；EventV2 使用该合同解码：`packages/schema/src/v1/session.ts:683-690`、`packages/core/src/event.ts:458-479`。
  - projector 直接传入 `event.data.time`；存储层原样插入，没有整数归一化：`packages/core/src/session/projector.ts:563-569`、`packages/core/src/storage/cold-storage.ts:215-234`。时间列也没有整数 CHECK：`packages/core/src/database/schema.sql.ts:3-9`。
  - 归档资格没有排除上述合法值，tuple 原样携带时间戳：`packages/core/src/storage/cold-store.ts:2936-2962`；发布成功后删除物理行：`:3033-3046`。
  - 当前拟保留的 tuple decoder 对两个时间字段使用 **`Number.isSafeInteger`**：`packages/core/src/storage/cold-codec.ts:1321-1327`，不满足时抛出归档损坏错误：`:1351-1361`。
- **Canonical-plan evidence:** R23 Delta 保留 tuple decoding，并明确业务校验归现有生产者、没有新增写入时遍历（`docs/plans/unified-session-cold-archive.md:130-141`）；§10.2、§10.7 和格式合同继续保留这项解码检查（`:599-610`、`:660-663`、`:729-732`），没有处理其与既有数值合同的冲突。
- **Responsibility owner:** Core archive tuple 的编码／解码边界。
- **Concrete behavioral consequence:** 合法 Part 可以成功归档，却使包含它的整个块无法通过 decoder；历史读取、单 Part 读取及 expand 都可能失败。事务原子性和标准帧 checksum 无法修复这种编码域与解码域不一致。
- **Pre-R1 baseline behavior on the same path:** 已核对固定基线 `f37e94dd…`：`PartUpdated.time` 同样为 `Schema.Finite`，`replacePart` 原样保存时间；字段压缩保留物理 Part，因此该行仍可正常读取。
- **Round basis (later rounds):** **strict class**——当前目标相对 pre-R1 新增持久数据不可读的回归；该发现依据完整调用链，未将它误记为 R23 才新增的整数谓词。
- **Minimal correction direction:** 在唯一 archive tuple 边界沿用既有时间字段数值合同，并把合法小数时间戳纳入现有“压缩后继续读取／展开”的复合测试，无需新增写入审计、舍入或备用读取路径。
## Non-blocking findings
前轮 B-01、B-02、B-03 的修复方向仍保留：
- 输入估算继续使用限定父消息的逻辑 step 读取。
- 同内容地址复用继续通过已声明 codec 的权威 decoder。
- 原生 Message 删除继续按原始成员 ID 与旧 block ID 退休定位。
R23 删除自定义 archive SHA、逐次 SQL 所属关系校验和清理前解压，符合用户要求的收敛方向。B-04 可在现有 codec 内局部修正，不需要恢复这些机制。
## Follow-up
继续保留计划中的独立事项：
- 全量 stats 的 spread-append 栈溢出。
- 从空库完整重放历史迁移的顺序问题。
- 跨宿主协调、sync 流式解析及基准探针退出行为。
这些事项不扩大本次实施范围。
## Rejected speculation
- 不要求恢复 archive SHA、额外哈希游标或重复完整性遍历。
- 不要求新增全局缓存、整 Session 回热、第二套统计存储或依赖 fork。
- 不要求恢复 sparse-block rewriting。
- 不以当前原型超预算直接否定缩减计划；最终实现仍须实际通过硬上限。
- B-04 的输入来自已公开且可通过现有 Schema 的 replay 合同，不依赖直接篡改归档表。
## Requirement and traceability coverage
本轮覆盖原始需求、R23 完整设计、18 个计划生产路径、拟撤回的调用方接线，以及直接受影响的生产者、消费者、测试和隔离探针。
| 范围           | 审计结果                                                                                                  |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| 原库与运行隔离 | 保留原库只读、禁止启动应用／Daemon、单基线与单候选、15 GB 实验高水位约束                                  |
| 容量           | 独立核对保存报告：14,305,140,736 → 5,886,382,080 bytes，缩减 **58.85%**；最终布局仍须重新验收             |
| 扫描性能       | 独立复算八项、每组五次历史样本；结果摘要一致，median/p95 比值全部低于 1.30                                |
| Part 生命周期  | 读取、更新、删除、fork、import、summary、reviewer、proof、warming、stale-turn 均有映射；时间戳域存在 B-04 |
| Event 生命周期 | exact retry、全局 ID、sequence、过滤分页、durable、sync、warp 和删除保持既有责任边界                      |
| R23 修订       | 核对 checksum、typed tuple、原子发布／退休及元数据清理；成员退休探针覆盖共享兄弟、同 ID 重写和旧块删除    |
| 修改预算       | 计划分配为 **18 路径、620 行生产 additions、600 行测试 additions**；生产与测试各 ≤640 的硬上限保持        |
| 验证与终态     | 最终 Gate、package checks、生产容量／性能、独立实现审计和任务范围 commit 仍为必经阶段                     |
本轮执行了只读 git 检查、源码／探针检查及保存报告复算；未重新运行测试、Gate 或数据库实验。B-04 为静态调用链证明的可达回归。
## Primary-path and fallback verdict
现有 `compress`、Core 逻辑成员关系、显式 codec 分派及既有 worker／事务／lease／checkpoint 构成一条收敛主线，未发现新增失败后尝试其他来源的成功路径。
**B-04 阻止该主线放行**：写入接受域与归档读取接受域必须一致。
## Code quality verdict
计划的删减方向合理。B-04 应通过校正现有 codec 合同解决，保持当前文件范围，不增加调用方补救或额外校验体系。
实际代码质量、640 行上限及 Gate 结果仍须依据最终完整任务 diff 验收。
## Release verdict
**BLOCK — 不批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R23。**
这是更新需求后的第 **5/6** 轮 full-scope 计划审计。修正 B-04、递增 revision 并记录 Revision Delta 后，重新进行完整范围审计；当前 `Implementation allowed` 保持 `no`。
### Plan Audit 4: R22
Invocation: `ses_dc27b0085ffeiAjqfayQ1HsoTj`. Full-scope verdict, verbatim:
## Blocking findings
No blocking findings.
## Non-blocking findings
前轮两项已在 R22 的计划范围内解决：
- **B-03 已解决。** `part_link` 保存原始成员 ID，由同一个原生删除触发器按 **ID 集合与旧 block ID** 退休定位。单 Message 删除、整个块退休和 Session 级联共用这条路径；后续重新归档的同 ID 定位受到旧 block 条件保护。修正位于持久化 owner，未增加调用方补救。见 `docs/plans/unified-session-cold-archive.md:120-135`、`:604-624`。
- **NB-02 已解决。** 计划调查 HEAD 已更新为 `d622a48509a1bd8a9341bb4bd61c4d83dbd2ed7e`，与本轮 `git rev-parse HEAD` 一致；固定 pre-R1 基线保持不变。
已直接检查新增探针：它调用真实 prepare/encode/commit/replace 操作，并覆盖删除后同 ID 写入、共享块兄弟成员、再次归档和旧块退休；原生删除期间安装会抛错的应用 decoder，以检查删除是否依赖应用解码。见 `D:\Temp\opencode\session-archive-parent-retirement.ts:18-35`、`:61-84`。本轮检查了源码，未重新执行该命令。
## Follow-up
继续保留既有独立事项：
- 全量 stats 的 spread-append 栈溢出。
- 历史迁移从空库完整重放的顺序问题。
- 跨宿主协调、sync 流式解析及基准探针退出行为。
这些事项不进入本次新增 invariant，也不授权顺手修复。
## Rejected speculation
- 不要求新增全局缓存、整 Session 回热、第二套统计存储或依赖 fork。
- 不要求恢复 sparse-block rewriting。
- 不要求扩大 search/preview 的逻辑查询范围；其消费类型仍留在物理表。
- 不凭预算余量较小推断最终一定超限；实际 additions、文件数、容量和性能仍按硬门禁验收。
## Requirement and traceability coverage
本轮覆盖完整原始需求、R22 全部目标设计、18 个计划生产路径、撤回的调用方接线，以及直接受影响的生产者、消费者和测试。当前生产工作树仍是前轮检查过的 R17 原型，R22 的变化集中在 canonical plan 和隔离探针。
| 范围                   | 审计结果                                                                                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 原库、Daemon、实验空间 | 保留原库只读、禁止启动应用/Daemon、单基线与单候选、15 GB 总高水位约束                                                 |
| 容量与压缩率           | 历史 S2 的 **58.85% 缩减**仍支持总体方向；新增成员列表的实际页开销明确纳入最终同快照验收                              |
| 扫描性能               | 复用前轮已核对的八项五次历史样本；最终生产读取路径仍须逐项满足结果一致及 median/p95 ≤1.30                             |
| Part 生命周期          | 读取、更新、删除、fork、import、summary、reviewer、proof、warming、stale-turn 均有映射；原生单 Message 删除缺口已补齐 |
| Event 生命周期         | exact retry、全局 ID、sequence、过滤分页、durable、sync、warp 和删除保持既有责任边界                                  |
| 修订增长               | 新增成员列表和 link 删除触发器，同时撤掉 Part ID bounds 与块级定位范围删除；增长用于修复已证明的基线回归              |
| 文件与代码预算         | 分配为 **18 个生产路径、638 行生产 additions、600 行测试 additions**；生产与测试各 ≤640 的硬上限保持不变              |
| 测试敏感性             | 原生删除场景纳入 compound compress-and-use 生命周期测试；不保留只针对撤回中间表示的独立断言                           |
| 验证与终态             | 完整 Gate、package checks、生产容量与性能、独立实现审计、任务范围 commit 均继续作为必经阶段                           |
本轮执行只读 git 检查并复核计划、源码和探针；未重新运行测试、Gate 或大库实验。
## Primary-path and fallback verdict
通过。
现有 `compress` 仍是唯一维护入口；Core 统一拥有逻辑成员关系、格式恢复和引用生命周期，现有 worker、事务、lease、取消及 checkpoint 继续承担执行职责。codec 根据持久标签选择唯一 decoder，损坏继续失败。
R22 将 B-03 修正在已有 `part_link` 的删除边界，替换原先不足以处理单父级删除的 Part 范围退休逻辑。撤回这项修正会重新留下悬空定位；当前设计无需增加恢复分支或调用方接线。
## Code quality verdict
计划层面通过。R22 保持原有缩减方向：删除独立 archive 操作、sparse 重写、重复字段映射及调用方专用读取接线。
实际实现仍须以完整任务 diff 验证类型、风格、生成文件、640 行上限及真实 Gate。新增成员列表的容量成本也必须进入最终数据库测量，不能沿用旧布局数值作为最终通过结果。
## Release verdict
**APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R22。**
这是更新需求后的第 **4/6** 轮 full-scope 计划审计。原样记录本 verdict 后，可设置：
- `Status: approved`
- `Approved revision: R22`
- `Implementation allowed: yes`
`verified-implementation-and-commit` 终态仍须完成批准范围内的实施、全部硬门禁、独立实现审计及任务范围提交。
### Plan Audit 3: R21
Invocation: `ses_dc27b0085ffeiAjqfayQ1HsoTj`. Full-scope verdict, verbatim:
## Blocking findings
### B-03 原生 Message 删除会留下仍占用 Part ID 的归档定位
- **Violated invariant:** INV-02、INV-03、INV-10；父 Message 删除后，其 Part 应退出当前成员集合，并释放该 Part ID 的存储占用。
- **Evidence class:** reachable
- **Producer and execution path:** 已完成 Assistant 的一个无字段冷引用的 `step-start` Part 被归档，与另一条 Message 的 Part 共用块 → 通过既有 SQL 入口删除前一条 Message → SQLite 级联删除它的 `part_link`，但保留 `part_loc` 和仍有其他成员的块 → 后续以该 Part ID 向有效 Message 写入 `PartUpdated` → `ColdStorage.replacePart` 强制调用 `Archive.promote`，遇到已失去父成员关系的旧定位。
- **Source evidence:**
  - 原生 SQL 入口直接执行查询，数据库连接启用外键：`packages/opencode/src/cli/cmd/db.ts:956-970`、`packages/core/src/database/database.ts:44`。
  - 基线 Part 的父级删除合同为 `ON DELETE CASCADE`：`packages/core/src/session/sql.ts:224-231`。
  - 当前辅助关系中，`part_link` 跟随 Message 删除，`part_loc` 无父级关联；定位清理只由整个块删除触发：`packages/core/src/database/migration/20261203080000_session_archive.ts:13-33`。
  - 后续写入先提升旧定位：`packages/core/src/session/projector.ts:545-569`、`packages/core/src/storage/cold-storage.ts:226`；定位存在而逻辑行不存在时直接失败：`packages/core/src/storage/archive.ts:149-154`。
  - R21 采用的查询实验通过 `part_link` 连接恢复成员，父链接删除后旧行不再可选：`D:\Temp\opencode\session-archive-dialect.ts:43-50`。
- **Canonical-plan evidence:** §10.5 保留原生 DML；§10.8 将显式 detachment 放在应用调用事务内；§10.9 和关系表只规定块退休时清除定位，遗漏原生单 Message 删除。见 `docs/plans/unified-session-cold-archive.md:528-539`、`:561-581`、`:607-615`。
- **Responsibility owner:** Core 归档持久化层的父级成员关系与定位生命周期。
- **Concrete behavioral consequence:** 合法的父级删除留下悬空定位。后续同 ID 写入会在 promotion 阶段失败；仅删除 `part_link` 不能维持定位、逻辑成员和写入身份的一致性。现有 native probe 只验证整 Session 删除，未覆盖共享块中的单 Message 删除：`D:\Temp\opencode\session-archive-minimal-probe.ts:87-100`。
- **Pre-R1 baseline behavior on the same path:** 物理 Part 随 Message 级联删除，随后同 ID 向有效父 Message 写入可以正常插入。选择无 `cold_ref`、无用量结算的 `step-start`，即可排除基线原生删除可能造成的字段引用计数问题。
- **Round basis (later rounds):** strict class——相对固定基线新增持久成员关系损坏及写入失败。
- **Minimal correction direction:** 在归档持久化 owner 内补齐单 Message 原生删除的成员退休语义，保留同块其他父级的成员，并验证删除后同 ID 写入与再次压缩；继续复用现有成员关系，避免增加调用方补救或另一条恢复路径。
## Non-blocking findings
- **NB-02：调查 HEAD 记录过期。** 计划 `:30` 仍记录 `08b3751200…`，本轮实际 HEAD 为 `d622a48509`。应更新调查锚点，固定 pre-R1 基线继续保留 `f37e94dd…`。本轮已分别检查提交后的无关变化与当前任务差异。
- 前轮 B-01、B-02 的修复方向仍完整保留：输入估算采用逻辑 step 成员关系；同地址写入复用已声明 codec 的权威校验。R21 未撤掉这两项必要行为。
## Follow-up
继续保留既有独立事项：
- 全量 stats 的 spread-append 栈溢出；历史两组基准使用相同替换，R21 已披露该限制。
- 历史迁移从空库完整重放的顺序问题；现有 snapshot 初始化路径应保留。
- 跨宿主协调和 sync 流式解析重构。
这些事项不扩大本次实施范围。
## Rejected speculation
- 不要求新增全局缓存、整 Session 回热、第二套统计存储或维护依赖 fork。
- 不要求把 search/preview 改成逻辑 Part 查询；其消费类型仍在归档白名单之外。
- 不以当前 R17 工作树超过预算直接否定 R21 的缩减计划；实际实施仍须满足硬上限。
- 不要求恢复 sparse-block rewriting。保留部分死元组、在最后一个有效成员离开后回收，符合本次简化方向。
- readonly 旧库兼容未列为新增阻塞：当前已定位的生产 readonly worker 读取主连接初始化后的数据库，未证明存在绕过迁移的生产调用链。
## Requirement and traceability coverage
本轮覆盖原始需求、R21 全文、18 个计划生产路径、撤回的调用方改动，以及直接受影响的写入、读取、维护和测试路径。
| 范围           | 独立核对结果                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------- |
| 容量与压缩收益 | 保存的 S2 报告为 **14,305,140,736 → 5,886,382,080 bytes，减少 58.85%**；支持既有布局方向                            |
| 扫描性能       | 独立复算八项、每组五次样本；语义摘要一致，中位数及 nearest-rank p95 比值均低于 1.30                                 |
| R21 变化       | 核对压缩任务合并、typed SELECT 绑定、直接 Event 快照读取、单次 CAS 快照、批量发布、原生块退休和删除 sparse 重写     |
| Part 生命周期  | 覆盖读取、更新、删除、fork、import、summary、reviewer、proof、warming、stale-turn；**原生单 Message 删除存在 B-03** |
| Event 生命周期 | 覆盖 exact retry、全局 ID、sequence、过滤分页、durable、sync、warp 与删除                                           |
| 文件与代码预算 | 计划分配为 **18 路径、632 行生产 additions、600 行测试 additions**；实际 diff 尚待兑现                              |
| 测试敏感性     | 计划使用“压缩后继续使用”的完整能力建立基线 red，并撤回仅针对中间方案的断言；应将 B-03 场景纳入同一生命周期验证      |
| 最终验收       | R21 生产 writer 容量、最终 reader 基准、完整 Gate/package checks、实现审计和 commit 均仍待完成                      |
本轮执行只读 git 检查和保存报告复算，直接检查了实验脚本；未重新运行测试、Gate 或数据库实验。历史 S2 结果继续作为可行性证据，R21 的最终验收仍按计划执行。
## Primary-path and fallback verdict
主线方向符合收敛要求：
- 在现有 `compress` 中完成字段维护及行归档；
- Core 统一拥有逻辑成员关系和格式恢复；
- 持久 codec 标签选择唯一 decoder；
- 复用现有事务、worker、lease、取消和 checkpoint；
- 删除独立 archive 命令、sparse 重写及重复调用方接线。
未发现新增失败后尝试其他来源的成功路径。B-03 属于该主线内部的生命周期缺口，应在持久化 owner 内解决。
## Code quality verdict
计划层面的复用和删减方向合理。typed SELECT 绑定仍需按计划验证真实 Bun/Node factory、别名、JOIN、事务及物理查询隔离。
当前保留的 R17 实现不构成 R21 的质量或预算通过证据；最终应依据完整任务 diff 和实际 Gate 结果验收。
## Release verdict
**BLOCK — 不批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R21。**
本轮为更新需求后的第 **3/6** 轮 full-scope 计划审计。B-03 解决后，递增 revision、记录 Revision Delta，并重新进行完整范围审计；`Implementation allowed` 保持 `no`。
### Plan Audit 1: R16
Invocation: `ses_dc6ec1438ffe6Omw26w59cekiS`. Full-scope plan audit; verdict below is verbatim.
## Blocking findings
### B-01 新增 step-finish 归档遗漏了 V1 输入估算的历史样本读取
- **Violated invariant:** INV-02、INV-07；归档后应保留既有读取结果和生产请求的估算行为。
- **Evidence class:** reachable
- **Producer and execution path:** 已完成的 V1 Assistant 保存 `step-finish`，但没有有效的 `inputEstimate.confirmed` 热快照 → archive 移除其物理 Part → 下一次请求的 `onRequestPrepared` 调用 `MessageV2.inputEstimateHistory`。该函数先用物理 `part` 的相关子查询筛选 Assistant，再从物理 `PartTable` 恢复统计样本；两处都会漏掉归档步骤。
- **Source evidence:** `packages/opencode/src/session/message-v2.ts:1398-1407`、`:1422-1436`；实际消费者为 `packages/opencode/src/session/processor.ts:1237-1262`。已有测试明确覆盖缺少热确认、从 step 恢复样本的行为：`packages/opencode/test/session/messages-pagination.test.ts:213-234`、`:237-280`。
- **Canonical-plan evidence:** 当前 §10 第 3 项将 `step-finish` 纳入归档（`docs/plans/unified-session-cold-archive.md:256-263`）；第 8–9 项列出了边界、账本和 Session.Info 的改接，却遗漏上述样本筛选与恢复路径（`:307-322`）。文件/TDD 表也未给出该行为的归档后验收。
- **Responsibility owner:** `MessageV2.inputEstimateHistory` 的样本选择，以及 Core 的逻辑 Part 读取边界。
- **Concrete behavioral consequence:** 原本可用的历史样本消失，改变输入 token 估算；该估算直接参与请求发送前的 overflow/compaction 判断。修复 `afterPartID` 或 Session.Info 步骤汇总无法恢复这些样本。
- **Pre-R1 baseline behavior on the same path:** 固定基线 `f37e94dd…` 已有该调用和两处查询；字段冷冻保留物理 Part，因此仍能找到并恢复样本。已通过历史 git 检索核对。
- **Round basis (later rounds):** introduced by delta；相对已审计 R14，新增了完整 step-finish 行归档。
- **Minimal correction direction:** 在现有 `inputEstimateHistory` 内将候选存在性查询和样本恢复统一接到按父消息限定的逻辑 step 读取，并增加“缺少热确认、步骤已归档”的结果与扫描范围回归测试。
### B-02 Brotli 兼容范围遗漏了同内容地址的再次写入
- **Violated invariant:** INV-03、INV-06，以及保留普通 field-only compress 和现有去重语义的约束。
- **Evidence class:** reachable
- **Producer and execution path:** archive 将现有字段包原地址重编码为 Brotli → 后续冻结相同内容的 Message/Part，或提交相同内容的 Session summary → `insertPackedBytes` / `retainSummaryPayload` 命中已有 hash → 现有元数据门禁要求 `existing.codec === "zstd"`，在调用解码器前抛错。
- **Source evidence:** `packages/core/src/storage/cold-store.ts:1218-1219`、`:2359-2371`、`:1281-1301`；summary 的实际写入消费者为 `packages/opencode/src/session/summary-cache.ts:395-411`。相同内容重复冻结是既有测试合同：`packages/opencode/test/storage/cold.test.ts:282-345`。
- **Canonical-plan evidence:** §10 第 4 项规定保持 hash、普通新冻结仍用 Zstd，并扩展各类读取器的 codec 分派（`docs/plans/unified-session-cold-archive.md:264-273`）；当前改动和 TDD 映射未覆盖两个内容地址复用入口的 codec 门禁及重复写入验收（`:370-398`、`:462-469`）。
- **Responsibility owner:** `cold-store.ts` 的内容地址复用与持久化校验边界。
- **Concrete behavioral consequence:** 合法的重复内容会被报告为损坏，使后续 compress/freeze 或 summary 提交失败。仅更新 `decodePayload`、`decodeSummary` 和 worker 解码分派仍会在这些前置门禁处失败。
- **Pre-R1 baseline behavior on the same path:** 已有包均为 Zstd；相同 canonical 内容通过校验后共享同一 hash，并正确增加引用。
- **Round basis (later rounds):** introduced by delta；相对已审计 R14，新方案开始把既有字段包改写为 Brotli。
- **Minimal correction direction:** 让现有内容地址复用入口接受并验证已声明的存储 codec，保留原有字节与引用校验，并验证重编码后的重复冻结和 summary 提交。
## Non-blocking findings
- **NB-01：RSS 记录未进入保存的基准报告。** 计划 `:551-554` 要求记录 RSS，但 `D:\Temp\opencode\session-archive-phases.py:157-168` 将它过滤后仅保存时间与语义结果。应补存或准确限定记录范围；当前未发现由此证明的容量或延迟门禁失败。
- 当前明确估计 **24 个生产路径、600–760 行手写生产代码**，超过用户偏好的 18 文件和 640 行目标。计划已披露，且这些数字属于偏好；本轮未单凭估计超额判为阻塞。实施账本仍须统计实际完整任务 diff。
## Follow-up
- 全量 stats 报告的 spread-append 栈溢出保留为 Follow-up：`packages/opencode/src/cli/cmd/stats-data.ts:1311`、`:1334`。两组实验使用相同替换，计划也披露了这一限制；该缺陷在基线已存在。
- 跨宿主协调和 sync 流式解析重构继续保持独立任务，不纳入此次归档实现。
## Rejected speculation
- 不要求新增全局缓存、whole-Session reheat、第二份统计存储或跨宿主锁。
- 不要求将 search/preview 全面改为逻辑 Part 查询：当前归档类型不包含它们消费的 Text、附件、subtask、patch。
- 不以 S2 缺少 native 数据直接否定方案；计划已将 native/mixed 数据保留在实施阶段的独立行为测试中。
- 不把已标注 superseded 的历史设计当作当前实施授权。
## Requirement and traceability coverage
| 范围               | 独立核对结果                                                                                                         |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| 固定基线与当前范围 | 核对 `f37e94dd…`、当前源码及 R14→R16 变化；四个核心 cold-storage 文件相对固定基线无实现变化                          |
| 容量               | 检查布局、重编码、分区及逻辑验证脚本和结果；保存的 S2 数据为 **14,305,140,736 → 5,886,382,080 bytes，减少约 58.85%** |
| 扫描延迟           | 从两份原始 JSON 独立重算八项各五次样本；摘要/计数一致，所有中位数及 nearest-rank p95 比值均 ≤1.25                    |
| 实验空间           | 检查备份、压缩替换、发布和配额核算代码；保存的基准最高记录约 **14.305 GB**，低于 15 GB                               |
| Part 生命周期      | 核对 projector、替换/删除、fork、import、summary、warming、proof、reviewer、stale-turn 及引用计数路径                |
| Event 生命周期     | 核对持久事务、exact retry、全局 ID、历史分页、durable handoff、sync、warp、删除及 sequence owner                     |
| 新增步骤归档       | 账本和 Session.Info 已映射；**输入估算样本路径存在 B-01**                                                            |
| 新增字段 codec     | 读取及 recode 已映射；**内容地址复用写入存在 B-02**                                                                  |
| 验证与终态         | 实施、red-green、package checks、独立实现审计和 commit 均仍待完成                                                    |
本轮执行了只读 git 检查和报告数据复算；未重新运行数据库实验或测试命令。工作树状态与审计开始时一致。
## Primary-path and fallback verdict
选定方向在责任划分上成立：Core 负责逻辑成员关系和存储格式，维护器负责显式归档，既有消费者保留业务语义。热行/归档行与显式 codec 分派属于同一存储合同，当前设计未引入失败后尝试另一来源的成功路径。
B-01、B-02 都应在现有读取或持久化入口补齐，复用已有逻辑关系与 codec 校验，无需增加新状态、缓存或恢复分支。
## Release verdict
**BLOCK — 不批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R16。**
容量及已测八项延迟支持方案可行性；上述两个生产行为缺口仍阻止放行。修订同一 canonical plan、递增 revision、记录 Revision Delta 后，按完整原始需求重新审计。`Implementation allowed` 保持 `no`。
### Plan Audit 2: R17
Invocation: `ses_dc6ec1438ffe6Omw26w59cekiS`. Full-scope plan reaudit; verdict below is verbatim.
## Blocking findings
No blocking findings.
## Non-blocking findings
前轮两项阻塞已在 **R17 的计划范围内解决**：
- **B-01 已解决。** `inputEstimateHistory` 的候选存在性查询、步骤恢复和独立水位均已接入逻辑成员关系；保留原过滤、顺序、20 样本上限及累计 100K 恢复预算。对应行为测试已补齐。见 `docs/plans/unified-session-cold-archive.md:341-350`、`:501-505`。
- **B-02 已解决。** 同内容地址写入复用既有 decoder 校验存储 codec，保留 kind、长度、引用计数和 canonical 字节校验；新内容仍使用 Zstd。重复冻结、summary 复用及损坏拒绝已纳入测试。见计划 `:286-291`、`:506-510`。
- **NB-01 已解决。** 计划已准确说明保存的基准 JSON 不含 RSS，且未作完整语料峰值 RSS 验收声明。见计划 `:606-614`。
未发现新增非阻塞缺陷。**24 个生产路径、600–760 行手写生产代码**仍是已披露的预算估计，实际实施须继续压缩改动并报告完整 diff 计数。
## Follow-up
继续保留以下独立事项：
- 全量 stats 报告的 spread-append 栈溢出：`packages/opencode/src/cli/cmd/stats-data.ts:1311`、`:1334`。该问题在固定基线已存在，两组实验采用相同替换，当前归档方案未使其恶化。
- 跨宿主协调与 sync 流式解析重构。
- 基准探针的既有进程退出行为。
这些事项不进入本次新增 invariant，也不授权实施时顺手修复。
## Rejected speculation
- 不要求新增全局缓存、整 Session 回热、第二份统计存储、跨宿主锁或依赖 fork。
- search/preview 保持物理查询有直接依据：归档资格排除了它们消费的 Text、附件、subtask 和 patch。
- S2 缺少 native 数据的限制已由独立 native/mixed 实施测试承接。
- 临时行联合关系和加载替换仅用于隔离实验，不进入生产实现。
## Requirement and traceability coverage
本轮覆盖原始需求、R17 完整主线、24 个计划生产路径及直接受影响的生产者、消费者和测试。当前 HEAD 仍为 `08b3751200…`，相关源码和测试没有新增工作树改动。
| 范围                | 审计结果                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| 固定基线            | 继续使用实施 R1 前的 `f37e94dd…`；当前规范保留完整目标路线                                         |
| 容量                | 已核对的 S2 结果保持为 **14,305,140,736 → 5,886,382,080 bytes，减少约 58.85%**                     |
| 扫描延迟            | 两份原始报告未变；八项各五次样本的结果摘要一致，中位数及 nearest-rank p95 比值均 ≤1.25             |
| 实验空间            | 已核对记录的高水位约 **14.305 GB**；保留一个压缩基线和一个候选，低于 15 GB                         |
| Part 读取与生命周期 | 覆盖选择、恢复、替换、删除、fork、import、summary、reviewer、proof、warming、stale-turn 和引用计数 |
| Event 行为          | 覆盖 exact retry、全局 ID、sequence、分页过滤、durable handoff、sync、warp 和删除                  |
| R17 修订            | 输入估算与同地址写入均在原 owner 内补齐；未新增表、状态、缓存或生产文件                            |
| 测试敏感性          | 以“归档后继续使用”的完整能力建立基线 red，保留独立预期值和损坏拒绝断言                             |
| 终态                | 实施、生产 red-green、package checks、独立实现审计和 commit 仍须按阶段完成                         |
本轮核对了新增 `session-archive-compat.ts` 探针源码及其隔离边界，复用了上轮已核对且未变化的 S2 报告。未重新执行实验或测试命令。最终块格式下的冷引用步骤、完整 SummaryCache CAS/FK 和并发集成仍由计划中的实施测试验收。
## Primary-path and fallback verdict
通过。
每项责任保持一条权威路径：
- Core 存储层负责逻辑成员关系、字段恢复及持久化校验。
- 既有维护器负责显式归档、事务提交与 checkpoint。
- 现有消费者保留业务过滤、顺序和限制。
- codec 由持久化标签唯一选择；损坏继续失败。
R17 的修正直接补齐既有入口，没有增加失败后的备用成功路径。两处修正保护基线行为，撤回会重新引入前轮阻塞；无需进一步扩大设计。
## Code quality verdict
计划层面通过：责任边界明确，复用现有维护、decoder、引用计数和测试入口；未增加公共 API、配置或运行时依赖。
实际类型、风格、注释、生成结果和代码行数，须在实施阶段依据完整 diff、机械检查及独立实现审计确认。
## Release verdict
**APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R17。**
这是更新需求后的第 **2/6** 轮 full-scope 计划审计。记录本 verdict 后，可将 R17 设置为 `approved`、`Approved revision: R17`、`Implementation allowed: yes`。
本次批准授权按 R17 开始实施；`verified-implementation-and-commit` 终态仍须通过后续验证、独立实现审计及任务范围提交。
### Historical audit authorization
User clarification, after R9: “这不算障碍，这不算障碍。……用户已经说过很多遍了，对你的次数不限制。……你没有完成是你要完成。” This governed the completed R14 planning task. The new GOAL contract above now governs audit rounds and the terminal state. Never start the user's application or daemon or write the live DB.
## Historical Audit Record
Superseded design specifications and duplicate evidence inventories have been removed.
Current requirements, fixed-baseline scope and current audit verdicts remain above.
### Verification and follow-up
**Exact R14 independent plan audit** (`ses_dec8f4064ffe5dsSUn2q6hRokQ`; full scope; 2026-11-26). Verdict, verbatim:
> No blocking findings.
>
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R14。** 本轮为只读计划审计，未写原库、启动 OpenCode/Daemon 或实施生产改动。按工作流记录此 verdict 后，任务止于 `approved-plan-only`。
Auditor follow-up, verbatim:
> 性能数据支持计划阶段判断。限定语料的搜索复测 p95 为 **6.220 → 6.329 秒**；全库 Message/Part 投影扫描中位数为 **15.753 → 17.431 秒**。代价更明显的是统计标量扫描，中位数为 **18.160 → 26.435 秒**。完整统计报告、含冷字段的导出及持久提交延迟仍列为集成验收项。
- R14 revision delta and preceding independent verdict (`ses_dec8f4064ffe5dsSUn2q6hRokQ`, full scope, R13): **BLOCK — 精确修订 R13 不批准，`Implementation allowed: no`。** B-08 moves the membership decision to the existing per-assistant Parts read and pairs the array and boolean in one short read snapshot. A two-connection SQLite WAL fixture committed the first pending Tool after enumeration; recovery observed the Tool, marked it interrupted, and preserved the assistant's visibility. A second interleaving transferred an archived Tool to hot after the Parts snapshot started: the snapshot still observed archive membership. A truly empty assistant tested empty. The fixture was removed; the exact physical layout and dependency/line budgets are unchanged.
- R13 revision delta and preceding verdict (`ses_dec8f4064ffe5dsSUn2q6hRokQ`, full scope, R12): **BLOCK — 精确修订 R12 不批准，`Implementation allowed: no`。** B-07 changes only the recovery membership expression above. Two real SQLite connections in WAL mode reproduced false from split reads separated by a committed archive-to-hot transfer. A test-only SQL callback forced that same commit between the two terms of a single SELECT: true during transfer, true afterward, false for a genuinely empty message. The temporary fixture was removed; no schema or capacity change. Retain this interleaving in the archived public recovery slice rather than treating a connection reservation as a read transaction.
- R12 revision delta and preceding verdict (`ses_dec8f4064ffe5dsSUn2q6hRokQ`, full scope, R11): **BLOCK — 精确修订 R11 不批准，`Implementation allowed: no`。** B-05 maps archived target-ID uniqueness to the existing clone transaction; B-06 maps recovery's empty decision to exact parent membership. Include these localized edits to `clonePrefix` and `stale-turn.ts` in the Part lifecycle estimate; run the existing sync/projector and `packages/opencode/test/session/stale-turn.test.ts` suites with the two archived regression slices. No change to physical layout or dependency budget. In a rolled-back transaction on the fixed output, a real one-Part assistant had hot membership 0, indexed archived membership 1 and source membership 1 after reopening; checking an archive-occupied fork target returned the collision and rolling back removed the staged target Message with zero refcount delta. The storage probe does not claim an implemented end-to-end recovery or replay test.
- R11 revision delta and prior independent verdict (`ses_dec8f4064ffe5dsSUn2q6hRokQ`, full scope, R10): **BLOCK — 精确修订 R10 不批准，`Implementation allowed: no`。** R11 corrects the Part/Message Session match, delegates all stats formats to the shipped inspector, redirects only the reopened-assistant generation `EXISTS`, and transactionally prunes the last live parent/block link. No table, column, separate decoder, dependency or host wiring was added. The `0ms` example uses the shipped CLI duration grammar.
- R11 focused checks: the complete capacity fixture has **zero** Part/Message Session mismatches, so the stronger predicate leaves the measured bytes unchanged. An in-memory import-conflict FK fixture retained P under M after deleting the other Session. An independent single-owner Tool envelope with NULL key/stats returned **7 input and 6 output characters** through the real Bun/Drizzle `inspectPartStats`. A reopened-assistant SQL fixture distinguished old confirmed input 7 (physical-only) from current step 0 (logical later reasoning). A two-parent shared-block fixture kept the link for a surviving sibling, removed it after the last sibling, and counted only the new block `[2]` on reread while old block 1 stayed live for the other Message. Implementation regressions exercise these four cases at import/delete, public stats, Session.Info, and repeated archive/history seams respectively.
- `D:\Temp\opencode\r10-layout.py` reused the existing compressed frames in RAM while rebuilding **only** `opencode-optimized.db` from the immutable research snapshot. No third data file or disk VACUUM. At 4,096-byte pages, `max_page_count=1,733,398` caps output at 7,099,998,208 bytes; even with the 12,066,787,328-byte input and 20 MB lab/sidecar allowance the disk budget is below 19.19 GB. The isolated build used memory journal/TEMP. Do not carry lab journaling into the product. In a production-copy test reserve worst-case incremental WAL + temp including reclaim before running each chunk; with live readers pinning a WAL, pause before admitting a batch whose bound won't fit; never count already-included pages twice. There is no quota bypass or unsafe journal change in production.
- `r10-layout.py proof` compared typed cold Part fields with the source, checked a fork-style shared reference increment, exact Event value and differing input, three filtered `after/limit+1` pages against source SQL, replacement, delete, same-ID re-archive, import-do-nothing, stale-block cleanup guarded by `(id,b)`, and rollback equality. The old compressed frame did not change on update. All passed on the measured seven-table image. This is a storage-seam test; it does not claim that the production CLI/SDK already supports the new representation. Normal delete/cleanup may retire only after release or repoint of **all** affected live owners; the rollback fixture's old-block deletion isolates the cleanup trigger only.
- Revision delta R10 vs R9: seven auxiliary relations; delete the stats duplicate and generation problem at its origin; exact Message→block links and indexed ID cleanup; one explicit archive command, no changed meaning for field compress, no host or sync architecture. Retain same-fixture public-search and full projection-scan evidence from the R9 control: input SQL rows, original field packs and packed payloads were unchanged; stats now come from live membership and the exact R10 proof is above. The next acceptance run on implemented readers measures all operations together. Independent audit rounds are unlimited per user instruction.
- Planning-time full-snapshot stats probe (no extra stats table read): same real `parsePartStats`/`projectPartStats`, validated live `(Part ID,b)` per block; warm differential run 1,621,885 identical count, 316,385,431 serialized scalar characters and matching commutative per-record fingerprint `a9ca35010c512864` (64-bit diagnostic, not cryptographic proof). Five hot→candidate wall times (ms): `[26435,16743,23514,18160,17153]` → `[25878,25838,26435,26667,29883]`; nearest-rank p95 26,435→29,883, within the proposed 1.5× full-scan gate. Medians 18,160→26,435, a real tradeoff. This covers the V1 Tool/step scalar input, not the final aggregate report; the verified typed-row comparison and source search/full scan probes below remain applicable to retained data. No permanent Tool projection means no re-archive invalidation protocol for one.
- Same-fixture qualification requires the emitted physical final layout including every lookup/index; per-source logical comparison including binary/NULL keys and live membership; real search/preview, complete vs limited reads, forks, deletes, duplicate import, replay, stats and export. Test SQL read bindings with both supported runtimes. Compare p50/p95 and RSS with the hot snapshot (R9 thresholds); no result-equivalent fallback. Native behaviors use separate real package fixtures because the 12 GB snapshot has zero native rows. Full-copy disk accounting includes output, original snapshot copy, temporary pages, WAL/SHM and reclaim; reuse the two paths only.
- After approval, run from `packages/core`: `bun test test/event.test.ts test/session-projector.test.ts test/database-migration.test.ts`, the new small storage archive fixture and `bun typecheck`; from `packages/opencode`: `bun test test/storage/cold.test.ts test/storage/cold-v3.test.ts test/session/messages-pagination.test.ts test/server/session-messages.test.ts test/cli/import.test.ts test/cli/stats-data.test.ts test/cli/stats-mixed-history.test.ts`, existing sync/warp, summary/provider and DB-maintenance suites, then `bun typecheck`. Use actual stock package tests plus additive archived fixtures; do not change app, public SDK or protocol for this task. No code execution against the live DB, no commits. Comments explain only ownership transfer, event high-water preservation and why list-search stays physical.
- Follow-up outside scope: sync streaming and host lease redesign (pre-R1 does neither for archive; current design composes at the SQLite statement/transaction seam); no dedicated implementation. Open work is recorded as unfinished verification, not a product obstacle. Audit rounds are unlimited; independently review each material revision and stop at approved-plan-only.
### Revision delta, history and decision
| Revision             | Replaced requirement / design                      | Disposition                                                                                                                                                                               |
| -------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R9, initial planning | R1–R8 absolute size gate and broad Session archive | Restore the original fixed code baseline; measure a new data baseline; require ≥50% and minimal production changes; withdraw R8 production and test inventory. No approved candidate yet. |
Round 8 (`ses_e1c58ea57ffe2ubRS55CYN26wr`, full scope, R8) release verdict, verbatim:
> **BLOCK** — exact R8 不得批准，implementation 必须继续保持 `no`。
>
> B-01 至 B-04 在用户授权的 R8 轮次后仍是未解决的 blocking open decisions；需要后续修订及新的 full-scope audit，不能以已有容量结果或整体方案规模抵销这些发现。
The findings were concurrent hosts sharing a PID, missing legacy listener/Desktop
file mapping, partial durable replay on malformed streamed sync, and incomplete
20 GB high-water evidence. No R8 behavior depending on the first three is carried
into the current scope; do not implement dedicated remedies to obsolete designs.
The space gate still applies. Rounds 1–7 remain recorded below. The historical
R8 exception and R9 single-round wording are superseded by the user's express
unlimited-round instruction above. Production implementation remains out of scope.
**Follow-up (outside this scope):** host identity and sync protocol redesign as
standalone features: baseline does not introduce these behaviors for archive;
no product requirement for either. Native/legacy driver replacement or optional
OS filesystem compression is not a substitute for a usable reduced main file.
### Historical Plan Audits R1-R7
| Round | Audited revision | Full scope? | Blocking findings                                                                                                                                                              | Non-blocking findings                                                                           | Result                                                | Invocation reference             |
| ----- | ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------- |
| 1     | R1               | yes         | B-01 online archive lacks V1/V2 execution exclusion; B-02 import bypasses ensureHot; B-03 preview omits generation/limit; B-04 search adds excluded Tool fields                | NB-01 post-commit/pre-checkpoint crash wording                                                  | BLOCK                                                 | `ses_e2543694affeOdDuPnGdMVwbgg` |
| 2     | R2               | yes         | B-01 daemon recovery/resume bypass; B-02 incomplete idle predicate; B-03 pre-pagination truncation; B-04 sync/warp contract and memory; B-05 missing integrated capacity proof | none                                                                                            | BLOCK                                                 | `ses_e252297fbffef7f3S541ncWvKi` |
| 3     | R3               | yes         | B-01 sync client materialization; B-02 app preflight/budget; B-03 capacity guards; B-04 Event snapshot consistency                                                             | NB-01 search wording; NB-02 warp iterator pre-pass                                              | BLOCK                                                 | `ses_e24b39a8effela92Umo25noa6g` |
| 4     | R4               | yes         | B-01 unpromoted-owned running usage conflated with global residue; B-02 no-ledger V1 usage fallback omitted                                                                    | none                                                                                            | BLOCK                                                 | `ses_e249b794effetBeQO69oflH5Br` |
| 5     | R5               | yes         | B-01 maintenance lease does not isolate non-daemon CLI reads/writes                                                                                                            | none                                                                                            | BLOCK                                                 | `ses_e248967a3ffeZcdlQ3jah6zHZj` |
| 6     | R6               | yes         | B-01 unsafe empty-coordinator preflight; B-02 unlimited HTTP snapshot owner; B-03 RequestUsage.begin; B-04 archived-search selection                                           | NB-01 final domain fingerprints remain implementation acceptance                                | BLOCK                                                 | `ses_e247409fdffe4C9cTkA2ZBdaQG` |
| 7     | R7               | yes         | B-01 embedded/Desktop/server producers bypass registration; B-02 archived distinct-entry/status metrics; B-03 primary statistics loader; B-04 PID-reuse self-deadlock          | NB-01 artifact is not domain-equivalence proof; NB-02 duplicate file row/TDD ordering corrected | BLOCK — six-round limit exceeded; open user decisions | `ses_e245b1890ffenxpbmVRXPT7d7X` |
Any substantive revision invalidates earlier approval.
## 23. Historical R24 Implementation Evidence
Historical R24 counts: 18 production paths (+640/-204), 13 test paths (+639/-55),
including new files and the registry. It remained unverified and uncommitted.
Current R25 counts, user-authorized commit-size handling and results are recorded
in sections 1 and 24; the fixed pre-R1 baseline is unchanged.
Retained implementation details are specified completely in section 10. R24's
atomic field-predicate vector passed 15 negative controls; a 100,000-row comparison
measured Part 84.86-94.75 ms / Event 70.79-75.56 ms. The slower Schema.Tuple experiment
was rejected. Correlated UNION predicates initially scanned all hot Parts; moving
the predicate into that branch and restricting candidate blocks restored the
unchanged query-plan assertions. Historical request usage now hydrates selected
Messages before the business schema, preserving cold path data and no-ledger-write
behavior. Import retains one immediate duplicate-check/insert transaction. Prompt
proof remains stable for fully field-cold input; initial freeze invalidates its key.
Compound lifecycle tests cover fractional times, native deletion, same-ID reuse,
rearchive and sibling/fork preservation. No additional public operation was added.
Executed verification, cwd as listed:
| Cwd                 | Command                                                                                                                                                                                             | Result                                                                                                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/core`     | `bun typecheck`                                                                                                                                                                                     | PASS on the 640-line implementation                                                                                                                                                  |
| `packages/core`     | `bun test test/event.test.ts test/session-projector.test.ts test/database-migration.test.ts test/session-info-selection.test.ts test/session-history.test.ts`                                       | 100 pass, 568 assertions                                                                                                                                                             |
| `packages/core`     | `bun run script/migration.ts --check`                                                                                                                                                               | PASS, no incremental schema changes                                                                                                                                                  |
| `packages/opencode` | `bun typecheck`                                                                                                                                                                                     | PASS on the 640-line implementation                                                                                                                                                  |
| `packages/opencode` | `bun test test/cli/import.test.ts test/cli/stats-parity.test.ts test/cli/stats-mixed-history.test.ts test/session/summary-tool-diff.test.ts test/storage/cold.test.ts test/storage/cold-v3.test.ts` | 83 pass, 1713 assertions                                                                                                                                                             |
| `packages/opencode` | `bun test test/session/messages-pagination.test.ts`                                                                                                                                                 | 65 pass, 202 assertions; unchanged index-bound assertions pass                                                                                                                       |
| `packages/opencode` | `bun test test/session/prompt.test.ts --dots`                                                                                                                                                       | 148 pass, 15 skip, 797 assertions, 639.93 seconds; earlier 300-second grouped invocation timed out                                                                                   |
| `packages/core`     | `bun test test/database-gate.test.ts`                                                                                                                                                               | 7 pass / 12 assertions, including the actual Node adapter                                                                                                                            |
| `packages/core`     | `bun D:\Temp\opencode\session-archive-final-factories.ts`                                                                                                                                           | Actual Bun and Node factories pass typed aliases, Effect SELECT/JOIN, physical bypass, fractional times and native retirement                                                        |
| `packages/opencode` | `bun test test/server/session-messages.test.ts test/cli/tui/maintenance-worker.test.ts`                                                                                                             | Endpoint cases pass; Worker run exposed the old 10-reservation assertion, with 14 actual reservations after adding row stages                                                        |
| `packages/opencode` | `bun test test/cli/tui/maintenance-worker.test.ts`                                                                                                                                                  | After updating that one assertion and its comment: 4 pass / 11 assertions; durable completion, release and no discovery listener still pass                                          |
| repository          | `bun script/guard/gate.ts stop --files <all 31 task paths>` with Git GNU tar first in PATH                                                                                                          | PASS: rule check and 123 TUI cases; tool elapsed 253.9 seconds. Core/Opencode full-package runs are deferred by Gate's own policy; package-local results above are separate evidence |
| repository          | `bun script/guard/gate.ts stop --files <all 32 task paths, comma-separated>` with Git GNU tar first in PATH                                                                                         | PASS after the Worker assertion update: rules and 123 TUI cases, 311.95 seconds; same policy-owned full-suite deferral                                                               |
| repository          | `git diff --check`                                                                                                                                                                                  | PASS before the final equivalent consolidation; repeat before audit/commit                                                                                                           |
The grouped Opencode consumer run had 176 pass / 2 skip / 4 fail before the
correlated-query and fixture corrections. All four failures were in pagination;
that entire suite then passed as recorded above. The other consumer suites were
HTTP sync, workspace warp, reviewer and stale-turn. Final regression must account
for the subsequent equivalent codec/ownership consolidation as well.
`test/cli/db-maintenance.test.ts` starts the actual application entry through CLI/PTY
helpers. It is excluded under the user's explicit no-application/no-Daemon rule.
The isolated maintenance-Worker and database-Gate suites above qualify its shared
lease, reservation, interruption and checkpoint owners without starting the application.
The single authorized readonly backup captured **14,636,150,784 bytes** in 60.265
seconds at `D:\Temp\opencode\opencode-research.db`; footprint was 14,636,934,254 bytes.
Do not repeat backup or create another raw copy. S2 results remain historical;
fresh-corpus publication and acceptance results follow below.
Fresh-corpus progress (same snapshot, not S2):
- `session-archive-final-logical-baseline.json` records all 26 tables and
  6,402,424 rows: 9,607 Sessions, 612,474 Messages, 3,230,915 Parts and
  2,016,099 Events. The complete read-only scan and its negative controls passed
  in 259.297 seconds. Native SessionMessage/input/context-epoch rows remain empty.
- All eight baseline workloads completed five sequential trials using source from
  fixed pre-R1 `f37e94dd26…`, exported into a 9 MB lab code cache. Every workload's
  digest/count was stable. Reports are `session-archive-final-bench-baseline.json`;
  its snapshot fingerprint is `0f6c39d15df1b59b97fffe48ad1746ba0218675377a39139c4780837c0fb0ab3`.
  The baseline copy uses WAL mode, checkpointed empty, matching candidate measurement.
- The first projection harness also restored fields in bounded batches. Keep its
  completed five trials as a complete-restoration check, and measure ordinary stored
  projection independently so that field decoding cannot hide a projection regression.
  `session-archive-final-stored-projection.json` has five baseline samples:
  39,354.9342 / 39,188.9397 / 39,630.9968 / 38,752.0621 / 39,289.8813 ms.
  Candidate stored columns must match a checkpoint after field maintenance and before
  row archival; full restored projection/export must match the original baseline.
  Existing field freeze/repack may legitimately change physical pack metadata; this
  qualification does not relax either elapsed-time limit or business-value equality.
- Final Opencode consumer regression, `bun test test/server/httpapi-sync.test.ts
test/control-plane/workspace.test.ts test/permission/reviewer-service.test.ts
test/session/stale-turn.test.ts`, passed 87 tests / 2 skips / 400 assertions.
- The lab publisher copied and compared every source cell using readonly Bun SQLite,
  including exact integer/BLOB values. A native in-memory smoke test verified all 67
  copied schema objects, checksum/fractional times and target-only cascade triggers.
  URI ATTACH on the production connection was unavailable; the lab uses the existing
  supported readonly connection and streamed copy instead. Production drivers stay unchanged.
- Holding both the full memory DB and the old whole compressed-baseline buffer lacked
  RAM. That attempt stopped before changing the baseline. The lab-only replacement
  uses bounded read-ahead during one-way in-place compression; random expanding and
  mixed/compressible fixtures passed exact round trips. Full reference compression
  produced 5,545,315,011 bytes and verified raw SHA-256
  `1652014f79e9ed0bef0345b1815ccaf0a60f033c8480502b9dc29ea8974e14a1`.
- A subsequent foreground writer reached the terminal's one-hour timeout during field
  recoding. Its incomplete in-memory output was not published. The same reference was
  restored to the same path and byte-verified, with original mtime restored; no live-DB
  recopy or different denominator was used. The independent writer now runs without
  that terminal deadline and subsequently completed with the R24 failures below.
  Its reference-transform high-water was
  14,656,062,657 bytes, including source-code cache and lab artifacts, below 15 GB.
  Candidate creation uses a page-count cap and the same single output path.
## 24. Implementation Audit Record
### R25 Revision Delta: Fresh-Corpus Acceptance Failure
- The actual R24 maintenance run completed all stages with zero failures and produced
  `opencode-optimized.db`: **6,103,109,632 bytes**, a 58.3011% reduction. The 6 GB
  gate failed by 103,109,632 bytes. Integrity/FK checks passed; the candidate and
  5,545,315,011-byte reference occupy about 11.67 GB including artifacts. The baseline
  is unchanged and must not be recopied from the live database.
- The stored-projection loop completed five candidate trials with exact pre-archive
  column digests: 66,993.2584 / 69,817.6545 / 90,842.3444 / 84,082.6082 /
  73,725.1826 ms. `session-archive-final-projection.py compare` exits 1:
  median ratio **1.87644**, p95 ratio **2.29220**. Earlier standalone sample was
  63,813.1789 ms. These are failures, not final acceptance evidence.
- Instrumenting the real typed full Part SELECT found exactly 42,091 decodes and
  1,010,826,335 raw bytes, with 6,544.95 ms in the decoder and 26,159.95 ms for native
  SQL/row iteration. The plan is block -> JSONB rows -> parent PK -> locator PK.
  Repeated frame decompression is not the observed source of the full-scan cost.
- Existing cleanup cannot recover the deficit: zero unused field payloads, zero dead
  Part blocks and zero freelist pages. Total internal page slack is 103,764,939 bytes.
  Field payloads consume 3,488,538,546 bytes; Event and Part payloads consume
  841,793,169 and 167,878,304 bytes respectively. Parent member directories remain
  required by native deletion and consume 144,609,280 bytes.
- Isolated parameter checks did not close the gap. Existing max batch 5,000 saved
  1.54 MB across the three largest Event aggregates; Zstd-22 saved 1.4% on the Event
  sample, LDM about 0%, sampled small-frame Brotli mode/window changes 0%, and Event
  entity ordering about 0%. A full-scan no-parent-join diagnostic retained values
  but took 71,634.76 ms. None was applied to production or the candidate.
- The fresh snapshot bootstrap has existing native column-order differences from
  historically migrated tables. The publisher verified cells using explicit source
  column lists. The independent verifier now compares those same named columns and
  records physical ordering differences; column names, values, types and row counts
  are not relaxed. Empty obsolete `sqlite_sequence` is checked separately.
- The revised route is specified in section 10: parent-ordinal directories, standard
  row encoding and storage-owned bulk Part selection. Original requirements,
  pre-R1 baseline, existing audit history and
  all hard limits remain. Completed plan audit count remains 6; additional rounds
  now have the explicit authorization recorded in section 1. Implementation audits
  remain 0.
- A block-batched stored-row diagnostic reused the real decoded tuples and locator
  PK membership, with the same Message/Part columns and digest computation. It read
  all rows in **48,422.62 ms** and matched the pre-archive digest exactly. This is an
  isolated mechanism result; production integration, scoped reads and five trials
  remain required.
- A current-corpus 128-pack sample used real decodePayload/packEnvelope and checked
  complete entry equality. Stored Brotli bytes were 18,716,351. Regrouped 4 MiB used
  18,299,776; 8 MiB/default-window used 18,206,244; 8 MiB with standard lgwin=23 used
  **17,794,955 bytes**. The latter is a 4.92% sample reduction. The full-corpus lab
  finished field encoding (3,446,554,009 -> 3,306,988,691 bytes) but was stopped during
  reference relocation, before publication. It is not resumed or credited as a
  completed candidate. The subsequent 64-pack/12-real-page check in
  `archive-density-probe.ts` measured field decoding at 82.65 -> 1,021.06 ms and
  decoded bytes at 9,492,524 -> 100,476,180. Reject this regrouping route.
- `archive-directory-probe.py` checks the new ownership mapping against every live
  locator in an in-memory copy. Directory-only size is 6,011,211,776 bytes, saving
  91,897,856. Native deletion removes the expected 270 Parts without a decoder.
  Independent native fixtures preserve interleaved siblings, same-ID later
  generations and Session cascades; EXPLAIN uses the locator ID primary-key range.
- `archive-directory-probe.py full`, with four low-priority native encoding workers,
  finished in 625.125 seconds and published **5,998,239,744 bytes** at the single
  candidate path. Standard level-20 Event bytes are 829,907,662 (from 841,793,169);
  Part bytes are 166,854,253 (from 167,878,304). Each encoded frame is decompressed
  and compared byte-for-byte with its input. Integrity/FK checks pass. Publication
  uses the disposable candidate with disk journaling disabled; no disk-sized
  rollback copy is made. WAL measurement mode was then restored. Baseline plus
  candidate remain about 11.55 GB; the original compressed reference is unchanged.
- `archive-projection-probe.ts` restores the exact prior diagnostic digest/timing
  body and uses the stored pre-archive expectation. Its five sequential WAL-mode
  samples are 44,688.8499 / 46,216.6467 / 44,629.6850 / 44,866.4980 / 43,554.5883 ms.
  All match digest `8504df5ed4606d6af5de324642f1924d990fd74ad3a2011bc2997840aee72b3b`,
  612,474 Messages and 3,230,915 Parts. Median/p95 ratios are 1.137414/1.166174;
  observed RSS is 276-288 MB. This qualifies the mechanism; the production visitor
  must replace the prototype for final acceptance.
- `archive-scope-probe.ts` passes stored and hydrated equality against real logical
  SQL for Session, parent-Message, intersected and empty scopes, covering 305 rows.
  Existing integration fixtures must exercise these paths after implementation.
- The deleted public benchmark and entry wrapper were recovered from exact saved
  tool reads in this task's history, using an immutable read-only connection.
  Their combined SHA matches the original
  `343bf01000e767380200a79f9fc4712eded2989606b520be51bdefa82a3a589e` exactly.
  All 40 original baseline samples and semantic results were recovered from the
  captured completion records into `session-archive-final-bench-baseline.json`.
  Snapshot, denominator and acceptance limits are unchanged; no baseline rerun is
  needed. Complete production qualification still covers all eight workloads plus
  the separate stored projection and the existing same-input stats fixture patch.
- The recurring automatic Guard error is its system-tar extraction of non-ASCII
  paths before rule checks finish. Explicit all-task-path Gate with Git GNU tar
  first in PATH passed. Preserve that invocation for final checks and hooks;
  neither rules nor unrelated user configuration are changed to hide the error.
| Round | Plan revision | Full original scope? | Result                                                                                                                    | Invocation                       |
| ----- | ------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| 1/3   | R25           | Yes                  | BLOCK: B-01 performance acceptance remains open; GOAL stays active                                                        | `ses_dbe2519c9ffeRCG58TS1nvmRS0` |
| 2/3   | R25           | Yes                  | BLOCK: unresolved B-01; no new findings; GOAL stays active                                                                | `ses_dbe2519c9ffeRCG58TS1nvmRS0` |
| 3/3   | R25           | Yes                  | APPROVE after original authorization verification; B-01 blocking classification withdrawn, performance remains unverified | `ses_dbe2519c9ffeRCG58TS1nvmRS0` |
### R25 Implementation Evidence
- Primary completed the approved parent-ordinal directory, level-20 row encoding,
  storage-owned bulk visitor and existing stats/history integration. The unshipped
  archive module was folded into cold-store and deleted with explicit user approval.
- Final production stored projection: `archive-projection-production.stdout.log`,
  five samples 49226.7409 / 49875.2292 / 48633.5756 / 51239.0311 / 46939.0361 ms.
  Median/p95 ratios **1.252911 / 1.292903** pass 1.30. Every sample matches the fixed
  digest and 612474 Messages / 3230915 Parts; RSS is 275-300 MB.
- Core typecheck passed; archived fork/mutation lifecycle passed 23 assertions,
  Event archive passed 10, and Opencode complete-history compress/expand passed 21.
  Combined Core regression found two old migration fixtures still using member
  lists and missing bounds; updated those fixtures to the approved directory shape
  without adding lines or removing assertions. Core regression then passed 92 tests /
  527 assertions; Bun/Node database-gate passed 7 / 12. Both package typechecks and
  `bun run migration --check` passed. Opencode's four cold/import/pagination suites
  passed 140 / 749; six stats/summary/maintenance suites passed 24 / 1258. Commands
  ran from their package directories, using the package test script where noted.
- Opencode typecheck also identified one retained singular scope and unbranded codec
  fixture IDs. Both now use the approved scope/type contracts. Encoder rejection
  assertions retain the baseline generic Error contract; reader corruption tags
  remain tested. Final additions are production **640**, tests **640**, 18 source paths.
- Full 32-path `gate.ts stop --files <comma-separated paths>`, with Git GNU tar
  first in PATH, passed rules and 123 TUI tests in 326.713 seconds. Gate defers Core/
  Opencode full-package testing to its preflight policy; package regressions above
  are separate evidence. The original application-starting suite remains excluded.
- `archive-production-writer.ts --publish` finished in 2007.241 seconds. It copied
  unchanged fields/business rows into the actual memory Database, replayed all
  1797 Event / 42091 Part frames through actual prepare/encoder/commit, compared
  every output payload and directory against the same snapshot, and checked all
  table counts, Event-user rows, native FK/integrity and capacity before publication.
  It published **5,997,862,912 bytes** to the single candidate; high-water was
  **12,482,972,429 bytes**. Event/Part row counts were 1995757 / 2884229. The source
  candidate stayed readonly until verified replacement; the original DB was untouched.
- Final eight-workload measurement uses `session-archive-r25-entry.ts` to adapt only
  the relocated Archive import and approved bulk projection. Original harness SHA,
  baseline samples, 512-row hydration, digest and timing boundaries remain fixed;
  the adapter is fingerprinted separately. The user stopped further experiments.
- Existing final-candidate samples: stats five trials pass, median/p95 ratios
  **1.243987 / 1.085554**. Events preserve results but median is **1.444625**;
  Session.Info preserves results but median is **1.393467**. Fields have four
  completed samples, **151706.72-161854.31 ms**, versus baseline median 104885.26 ms.
  Preview returned 1370 items instead of 1545. Search/export/full hydrated projection
  have no completed final-candidate trials. These are not recorded as passing.
- Source inspection found preview.ts and the child-Text field-freeze implementation
  unchanged from pre-R1 through the current task. The retained freezer empties child
  Text projections; readonly comparison found five newly frozen child-user Text
  samples with original lengths 425/407/535/640/445 and current inline length zero.
  Full fields remain stored in their cold packs. This identifies the representation
  boundary; no preview repair or acceptance exception is silently introduced.
- The final code-only consolidation uses JSON-array PK membership for Event reads,
  matching the existing Part reader, and joins the fixed hash prefix before updating
  SHA-256. Formats and identities are unchanged. Existing regressions passed:
  Core `bun run test test/event.test.ts -t archiv` (1 / 10 assertions), and Opencode
  `bun run test test/storage/cold-v3.test.ts -t 'cold codec|cold archive RPC'` (8 / 33).
  Production additions remain 640 across 18 paths; test additions remain 640.
  The earlier failing performance samples remain recorded; no subsequent benchmark
  is authorized and no final latency pass is claimed for these equivalent changes.
- A later rule-only check was interrupted by the user after 102 seconds. Its output
  is inconclusive; the earlier completed full Gate pass is retained as historical
  evidence. No further tar investigation or Gate rerun is authorized by this step.
### R25 Implementation Audit: Round 1
Post-round rework: Session.Info reuses immutable SQL, retains consumer Session filters and uses the bounded generation relation directly.
The codec shares hash construction and returns binary entry digests, removing UTF-8 Buffer and hex round trips.
Core projection/lifecycle tests pass 26 / 377 assertions; Opencode cold-v3 passes 28 / 292; Core typecheck and whitespace checks pass.
Counts remain 18/640/640. No new performance experiment was run; B-01 remains until independent reassessment.
Invocation: `ses_dbe2519c9ffeRCG58TS1nvmRS0`. Full-scope verdict, verbatim:
Full verbatim result: `D:\Temp\opencode\session-archive-implementation-audit-1.md`. B-01 is Blocking; no new Non-blocking findings; all Follow-up classifications are retained.
> **BLOCK — R25 当前实现差异尚未达到 `verified-implementation-and-commit` 的验收条件。**
>
> 这是第 **1/3** 轮完整 implementation audit。容量和修改预算已满足；保留 **B-01**，禁止后续实验的约束继续生效。当前差异不得记录为实现验收通过或进入完成提交。
### R25 Implementation Audit: Round 2
Full-scope R25; invocation `ses_dbe2519c9ffeRCG58TS1nvmRS0`. B-01 remains Blocking; no new Non-blocking findings; Follow-up classifications are unchanged.
Full verbatim result: `D:\Temp\opencode\session-archive-implementation-audit-2.md`. Release verdict, verbatim:
> **BLOCK — 保留 B-01；当前 R25 实现尚未获得发布批准。**
>
> 这是第 **2/3** 轮完整 implementation audit。GOAL 继续保持 active，用户禁止后续实验的约束继续生效；当前差异仍不能记录为 `verified` 或进入完成提交。
### R25 Implementation Audit: Round 3 Final Verdict
Invocation: `ses_dbe2519c9ffeRCG58TS1nvmRS0`. The initial round-3 verdict requested
independent authorization provenance. The original tool record identified in section
1 was supplied for reconsideration; this is the final verdict of the same round,
recorded verbatim. No production or test changes were made during reconsideration.
Full verbatim historical receipt is preserved in this same canonical file at immutable
commit `34b9cd971e7241f353b23ce3dad4a3ee30d3ecda`, R25 Implementation Audit Round 3.
Finding/release quotations remain here; this administrative compaction changes no approval.
> No blocking findings.
> **B-01 的 blocking 分类撤销，最终性能仍记录为未验证。**
> Historical Follow-up: unverified scans, cold Text Preview, stats spread-append and migration order.
> **APPROVE — 批准 R25 当前精确实现差异，适用已核实的一次性最终性能复测豁免。**
> 这是**第 3 轮授权来源复议的最终 verdict**，不增加审计轮次。将本 verdict 原样追加至 canonical，保留历史 B-01 和性能未验证记录后，可按既有授权执行任务范围提交；提交完成后再记录 `verified-implementation-and-commit` 终态。
### R25 Plan Audit: Round 7
Auditor: `ses_dc26145e4ffeusrNIziM27KpkF`. NB-03 revision labels are corrected.
Older R19 duplicate narrative is condensed to retain the canonical length limit;
no approved design change is included. The verdict is recorded verbatim:
Full verbatim result: `D:\Temp\opencode\session-archive-plan-audit-r25.md`.
> No blocking findings.
NB-03: two stale R24 revision labels were corrected; all Follow-up classifications are preserved in the full receipt.
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R25。**
>
> 本次批准限于 R25 计划。`verified-implementation-and-commit` 终态仍须完成生产集成、全部硬门禁、独立实现审计及任务范围提交。
### R27 Plan Audit: Round 2
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. B-01 and NB-01 resolved; existing Follow-up unchanged.
> No blocking findings.
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R27。**
> `verified-implementation-and-commit` 终态仍须完成 R27 实施、容量与性能验收、正常 Gate／hooks、完整独立实现审计，以及用户指定的 commit／单次 push 流程。
### R27 Implementation Evidence
R27's task paths were the 32 paths of `34b9cd971e`, applied to integration HEAD `d41df932ba` with unrelated work preserved: production 18 paths / +633 (38-line private migration included), tests 13 paths / +640. No new dependency, API, worker, cache, fallback or integrity gate. Step partitions/discriminator, partProjection/logical_steps and per-Event membership work were removed; native steps and immutable Event blocks remain authoritative.
`archive-r27-publish.ts` restored 535,164 candidate rows, validating every returned value, logical count, grouped references, FK and quick_check in one transaction. An interrupted attempt rolled back; the completed attempt committed. A later journal-mode lock was resolved by a fresh WAL/checkpoint connection without repeating publication. Final bytes **6,285,758,464**, reduction **57.0532%**, logical Parts **3,230,915**; footprint passed below 15 GB and the original stayed readonly.
| Final check                                                 | Result                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core Info/projector/Event/migration, package `bun run test` | 92 pass / 526 assertions; obsolete steps fixtures and alias assertions updated after 3 expected failures                                                                                                                                                                                                                           |
| Opencode cold-v3, pagination, cold, separate package runs   | 28/292, 65/202, 45/250; combined run hit tool timeout and was replaced by completed individual runs                                                                                                                                                                                                                                |
| Core and Opencode `bun typecheck`                           | Passed                                                                                                                                                                                                                                                                                                                             |
| Core `bun script/migration.ts --check`                      | Passed after normal regeneration corrected generated text freshness; schema.gen has no Git content delta                                                                                                                                                                                                                           |
| Actual Info short loop, 500 queries/sample                  | 318.3140 warmup, then 194.2312/163.8691/160.8195 ms; reopened archived reasoning is covered in projector test                                                                                                                                                                                                                      |
| `git diff --check`                                          | Passed                                                                                                                                                                                                                                                                                                                             |
| Actual Gate stop, complete 32 paths                         | Rules passed in 108s. Outer timeout interrupted TUI's existing real 120-second deadline case. All 11 selected files subsequently passed separately with the same leak preload, original deadlines and isolated XDG state: 123 tests / 541 assertions; voice alone 125.42s. Core/Opencode full suites remain delegated to preflight |
Final single full-corpus passes, cwd packages/core, existing actual-reader harness:
| Operation | Milliseconds | Saved baseline median | Ratio | Equality evidence |
| --- | ---: | ---: | ---: | --- |
| fields | 130860.5637 | 104885.2597 | 1.2477 | Same published candidate digest 902c0ce0..., 26451 packs / 3152953 entries; representation differs from original after field packing |
| events | 38577.4599 | 38044.1116 | 1.0140 | Original digest e70fa604..., all 2016099 Events |
| infos | 6170.5383 | 10867.5101 | 0.5678 | Original digest 11fd8463..., all 9607 Sessions |
| stats | 35389.9638 | 31817.4107 | 1.1123 | Original report digest 444d9ee5..., 612474 Messages / 1159894 tools; unchanged bounded-append fixture |
| stored projection | 34255.4906 | 39289.8813 | 0.8719 | Original digest 8504df5e..., 612474 Messages / 3230915 Parts |
These are single final passes, not a new five-trial p95 claim. No full hydrated export/search repetition was started under the user's no-long-experiment constraint. Retain S2 whole-workload evidence, current lifecycle/pagination tests and the explicit limits of that evidence. Final preflight is pending the required candidate commit and one normal push; the user's sequence forbids a second push after it passes.
### R27 Implementation Audit: Round 1
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Blocking: B-01 final median/p95 and hydrated scans incomplete; B-02 missing execute-child and archived watermark assertions; B-03 interrupted Gate test phase. Non-blocking: 18/+633/-226 production, 13/+639/-55 tests at review, no schema.gen content delta, diff check passed. Existing Follow-up retained.
> **BLOCK — R27 当前实现差异尚未达到完整实现放行条件。**
Rework: added the terminal child at the real checkpoint after field scanning and before Part archival, then reopened and removed archived reasoning; input changes from 0 to 28. This avoids conflating the existing field freeze's metadata projection with row eligibility. The compound cold-history test now puts its confirmation ID before the archived Tool and asserts that Tool's last-Part watermark. Both public tests pass (63/21 assertions), Core types pass, and redundant assertions were removed to retain 640 test additions. Gate's entire selected set now passes as recorded above.
### R27 Implementation Audit: Round 2
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Verification wording corrected administratively under this verdict; production design unchanged.
> No blocking findings.
> **APPROVE — 批准 R27 当前精确实现差异进入用户指定的任务范围 commit／单次正常 push 阶段。**
> 这是 **第 2/3 轮 full-scope implementation audit**。B-01 的 blocking 分类撤销；B-02、B-03 已解决。
> 原样记录本 verdict，并保留性能验证限制。**当前尚未达到 GOAL 终态**：按用户原文完成提交和一次正常 push，取得未放宽的 preflight 成功结果后，再记录 `verified-implementation-and-commit` 完成；同一候选通过后不重复 push。
### R28 Plan Audit: Round 3
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Non-blocking record correction completed: `R27 Proposed Design` heading changed to `R28 Proposed Design`. Existing Follow-up retained.
> No blocking findings.
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R28。**
> 可原样记录本 verdict，并设置：
> - `Status: approved`
> - `Approved revision: R28`
> - `Implementation allowed: yes`
> 实施仅限已批准的进度生产者修复。完成真实源码验证和独立实现复审后，继续用户指定的候选提交／一次正常 push 流程；**整体 preflight 尚未通过，GOAL 仍未完成。**
### R28 Implementation Evidence
Implemented the approved one-statement replacement in `cold-maintain.ts`. No test, Workflow, Guard or test:ci edits. Full owned-path diff against integration parent remains 18 production paths / +633/-226 and 13 test paths / +640/-55; `git diff --check` passed.
Rebuilt the same `linux-cli` directory from real source using the unmodified `buildTestCLI` helper (59.18s), without the temporary substitution. The diagnostic script remains only in the named external test directory after deletion permission was rejected; it is not imported by production or verification.
From `packages/opencode`, Linux Bun 1.4.4 plus the original leak preload: the original progress case and failure neighbor passed 2 / 12 assertions (42.79s); the other non-online maintenance cases passed 15 / 74 (58.77s); the online observer case passed 1 / 37 (33.96s). These three non-overlapping selections cover all 18 original maintenance cases with unchanged deadlines and assertions.
The test-name patterns were `reports committed compression progress|finishes visible progress before reporting a maintenance failure`, `^(?!.*reports committed compression progress)(?!.*finishes visible progress)(?!.*online observe).*`, and `online observe completes while control status hangs`, with `bun test --timeout 30000 --preload ../../script/guard/leak-preload.ts test/cli/db-maintenance.test.ts` and `OPENCODE_TEST_BUILD_DIR` set to the real-source fixture.
`bun test --timeout 30000 --only-failures test/storage/cold-v3.test.ts` from `packages/opencode` passed 28 / 292 (37.75s); `bun typecheck` from `packages/core` passed. Storage/corpus bytes and scan paths are unchanged. Full independent implementation audit and replacement candidate's unchanged preflight remain required.
### R28 Implementation Audit: Round 3
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. No corrective findings; existing Follow-up retained.
> No blocking findings.
> **APPROVE — 批准 R28 当前精确实现差异进入用户指定的替换候选提交／一次正常 push 阶段。**
> 这是本续审链的第 **3 轮完整实现审计**。原样记录本 verdict 后，按用户要求处理失败候选，不追加修复 commit，不修改门禁。
> **GOAL 尚未完成。** 替换候选仍须取得未放宽的 preflight 成功结果；通过后不对同一候选重复 push，再记录 `verified-implementation-and-commit` 终态。
### R29 Plan Audit
Full-scope plan round 4; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Findings and release verdict recorded verbatim:
> No blocking findings.
> 无新增非阻塞 finding。
> 保留此前记录的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项，本轮不扩大其范围。
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R29。**
> 可原样记录本 verdict，并设置：
> - `Status: approved`
> - `Approved revision: R29`
> - `Implementation allowed: yes`
> 实施限于批准的两处测试调整，完整归档方案继续保留。完成无探针验证、预算核算和独立完整实现审计后，再按用户要求替换失败候选并尝试一次正常 push。
> **GOAL 仍未完成；终态取决于替换候选通过未放宽的完整 preflight。**
### R29 Implementation Evidence
Actual delta from the approved R28 candidate: move the one HTTP import in `packages/opencode/test/preload.ts` from afterAll to after `initProjectors()`; remove the duplicate pre-compression fixture assertion in `packages/opencode/test/cli/import.test.ts`. Existing HTTP/runtime/filesystem cleanup and all final assertions are preserved. No production, Workflow, Guard, test:ci, configuration, deadline or dependency changes are made by this revision.
Executed red remains the original four-case toggle file plus unnamed teardown timeout, and the original five-file plugin group plus unnamed hook timeout. After real-source editing, `bun test --timeout 30000 --bail --preload ../../script/guard/leak-preload.ts test/cli/tui/plugin-toggle.test.ts` passed 4 tests / 21 assertions, 63.67s total including cold setup; the original 30000-ms deadline is unchanged. No diagnostic preload or warm flag was used.
Combined original-loop and regression command, cwd `packages/opencode`: `bun test --timeout 30000 --bail --preload ../../script/guard/leak-preload.ts test/cli/tui/plugin-add.test.ts test/cli/tui/plugin-install.test.ts test/cli/tui/plugin-lifecycle.test.ts test/cli/tui/plugin-loader-pure.test.ts test/cli/tui/plugin-toggle.test.ts test/cli/import.test.ts test/mcp/browser.test.ts test/mcp/oauth-browser.test.ts test/server/httpapi-mdns.test.ts test/server/sdk-v1-smoke.test.ts`. Result: 29 pass, 0 fail, 89 assertions, 37.12s. All real-source tests used Linux Bun 1.4.4 and `CI=true GITHUB_ACTIONS=true FORCE_COLOR=0 OPENCODE_DISABLE_LSP_DOWNLOAD=true`; no probe/warm flag or product/Daemon startup.
Package-local `bun typecheck` in `packages/opencode` passed. Complete attributed `git diff --check d41df932ba87db888df623c01ba3ccf549821638 -- <33 task paths>` passed; actual budget: 18 production paths +633/-226, 14 test paths +640/-56, one canonical plan. Paths are the 32 paths of `7dc54fa3079038d1cd85668e5b852545d15d0100` plus `packages/opencode/test/preload.ts`; unrelated worktree edits remain excluded.
Unchanged full-task Gate: `bun script/guard/gate.ts stop --files <33 task paths, comma-separated>` from repository root, command-local Git GNU tar first in PATH for correct UTF-8 archive handling. Exit 0 in 269.637s: rule check passed; all 11 selected TUI files passed 123 cases; policy-owned Core/Opencode full suites are deferred to preflight. No GUARD_* flag or gate source was changed.
Approved route and path verdict: same isolation/setup/test/finalization path; only first import timing changes, with unchanged failure propagation. No replacement success path, new cache, state, retry, validation or workaround. The external diagnostic remains outside repository and is absent from all implementation checks. Capacity/scan/codec evidence is unchanged and reused. Remaining: independent full implementation verdict, replacement commit and one normal push with passing unchanged preflight; R28's historical preflight failure remains explicit.
### R29 Implementation Audit
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Findings and release verdict recorded verbatim:
> No blocking findings.
> 没有发现超出 R29 的任务实现变化。
> 保留此前的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项。
> **APPROVE — 批准 R29 当前精确实现差异进入用户指定的替换候选提交／一次正常 push 阶段。**
> 本续审链第 **4 轮完整实现审计**无新增阻塞。可原样记录 verdict，并将 canonical 状态设为 `verified`；后续仍按用户要求替换失败候选，不追加修复 commit，不修改门禁。
> **GOAL 尚未完成。** 替换候选通过未放宽的完整 preflight 后，才能记录 `verified-implementation-and-commit` 终态；同一候选通过后不重复 push。
### R29 Candidate Outcome
Normal task-only commit `d356580c88cecd8b1e5fa5c06ce8d5428f0905c0` passed commit hooks; its single normal `git push origin dev1-smark` passed all 30 typecheck tasks and triggered preflight `48381558375`. Rules/contracts, basic/extended sampling and the authoritative performance summary passed. Linux job `148580960480` reached 321 cases at 30s, 335 with one failure at 60s, then 348 with one failure at 90s; it remained there until the original 60-minute job deadline. Core passed 1300 and selected TUI passed 89. The run was cancelled and `guard-required` failed; no final acceptance is claimed.
Available artifacts are `guard-raw-logs-1`, both performance parts, `guard-report` and `bench-result`; there is no `guard-logs-linux` child-output artifact. Gate's buffered child output never reached EOF, so the failed case name is absent. Independent read-only investigation confirmed that original mixed-process reproduction includes real CLI/Daemon launch paths, outside the user's existing no-startup boundary. Additional native-renderer (33/109), pure loader/discovery (62/574) and maintenance-only Worker (4/11) checks passed under the original leak preload/deadlines; they do not replace full preflight.
User: “应当自己撤回解决”. The primary agent withdrew only this task's failed candidate with `git reset --soft d41df932ba87db888df623c01ba3ccf549821638`; the verified implementation stays in the index/worktree, unrelated changes are preserved, and no replacement commit or second push has been made. Remaining acceptance is the original Opencode failure/stall and passing full preflight; neither production rollback without a known consequence nor extra fixture logic is authorized by an assumed cause.
### R30 Plan Audit
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Findings/classifications and release verdict:
> No blocking findings.
> R30 的增量限定在三个已纳入任务的测试文件，计划与当前仓库状态一致；生产实现仍与已审 R29 候选相同。
> 保留此前的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项。
> **Opencode 的失败／停滞及完整 preflight 成功仍是当前任务的必需验收项。** R30 明确保留这些未完成项，诊断输出本身不能满足最终验收。
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R30。**
> 这是本续审链第 **5 轮完整计划审计**。可原样记录 verdict，并设置：
> - `Status: approved`
> - `Approved revision: R30`
> - `Implementation allowed: yes`
> 实施仅限批准的三处测试调整，随后完成真实源码验证和完整独立实现审计。若实际输出暴露测试缺陷，继续在其责任模块修复并履行必要复审。
> **GOAL 仍未完成；替换候选通过未放宽的完整 preflight 后，才能记录最终终态。**
### R30 Implementation Evidence
Primary-agent edits exactly the three approved test files; production is unchanged from `d356580c88`. Complete attributed diff against `d41df932ba`: 18 production paths +633/-226, 14 test paths +640/-55, one plan, 33 paths; `git diff --check` passed. The private archive RPC fixture/import was removed after its fractional/Unicode roundtrip and both damaged-frame checks were carried by the existing public lifecycle fixture.
Red: with original preload, the two CLI cases passed 20/32 but the parent-stdout file-entry assertion failed (21.09s). Actual-source green, without external observer: the same 20/32 passed with both `[test-file]` entries, exit 0 (24.85s). External deliberate failure retained its exact assertion and exit 1 with a file entry (13.42s). Clearing RUNNER_TEMP preserved the ordinary branch: cold-v3 plus those CLI files passed 47/320 without progress entries (59.17s). Core's real public lifecycle case passed 1/22 (12.14s), without its prototype loader.
Commands used the approved Linux Bun 1.4.4 controls in section 18; all ran from their package directories. `bun typecheck` passed in both `packages/core` and `packages/opencode`. Complete `bun script/guard/gate.ts stop --files <33 task paths>` with the verified GNU tar runtime passed: rules plus all 11 selected TUI files, 123 cases, 276.797s; original policy defers Core/Opencode full suites to preflight. No GUARD_* override, deadline change, assertion relaxation, Workflow/Guard/test:ci edit, production change or corpus experiment.
Path verdict: only runner-domain test-resolution telemetry is new; Bun remains the loader and result owner, and failure control remains exit 1. Capacity/scan/performance evidence remains applicable. Remaining mandatory items: full independent implementation verdict, replacement candidate commit/single push, and the original Opencode failure/stall resolved with passing unchanged preflight. Test-file progress alone does not satisfy that final loop.
### R30 Implementation Audit
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`; findings/classifications and release verdict:
> No blocking findings.
> 没有发现超出批准方案的实现变化。
> 保留此前的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项。
> **APPROVE — 批准 R30 当前精确实现差异进入用户指定的替换候选提交／一次正常 push 阶段。**
> 这是本续审链第 **5 轮完整实现审计**。可原样记录 verdict，并将 canonical 状态设为 `verified`；提交应包含完整任务路径，排除共享工作树的无关改动，不追加修复 commit，不修改门禁。
> **GOAL 尚未完成。** 替换候选须通过未放宽的完整 preflight，才能记录 `verified-implementation-and-commit` 终态；诊断进度本身不满足最终验收，同一候选通过后不重复 push。
### R31 Plan Audit
Full-scope round 6; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. NB-01's two stale diagnostic references are corrected without design changes. Findings and release verdict recorded verbatim:
> No blocking findings.
> ### NB-01 清理已退役诊断的验收文字
> `docs/plans/unified-session-cold-archive.md:782` 仍要求实施后出现文件进度日志，与 R31 在 `:184、:738、:744` 明确删除 observer 的设计冲突；`:775` 也保留了父管道注释的旧许可。
> 将这些内容标为历史验证或删除过期要求，保留 R31 的无探针回归要求即可。这是记录修正，不影响已经明确的实现范围，也不要求恢复诊断代码。
> 保留此前的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项。
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R31。**
> 这是本续审链第 **6 轮完整计划审计**。可原样记录 verdict，并完成 NB-01 的非实质记录修正后设置：
> - `Status: approved`
> - `Approved revision: R31`
> - `Implementation allowed: yes`
> 实施限于批准的 Info 查询复用、单条异步错误断言调整和 observer 删除。完成真实源码验证及独立完整实现审计后，再进入替换候选／一次正常 push 流程。
> **GOAL 尚未完成；最终终态仍要求未放宽的完整 preflight 通过。**
### R31 Implementation Evidence
The primary agent changed exactly the approved three paths: `core/src/session/info.ts` prepares once and binds each row; `opencode/test/storage/cold-v3.test.ts:141` awaits rejection before asserting Error; `opencode/test/preload.ts` removes the observer and preserves the setup HTTP import. Full attribution against integration parent `d41df932ba`: 18 production paths +637/-228, 14 test paths +626/-55, one canonical plan and 33 total paths. Complete `git diff --check` passed. Full diff artifact: `tool_25ee210b20015BrfdH5KTKCV9R`; the existing user/shared changes remain excluded.
Real-source, default-config Linux check, cwd `packages/opencode`: `bun test --timeout 30000 --bail --preload ../../script/guard/leak-preload.ts ./test/storage/cold-v3.test.ts ./test/server/session-list.test.ts --test-name-pattern 'cold codec recodes exact|session.list|builds path ancestors'` passed 32/130 in 27.29s, with no prototype loader. Default-config Windows `bun test --timeout 30000 --only-failures test/storage/cold-v3.test.ts` passed all 27/288 in 30.95s. The original named red and success-negative control remain recorded in the Delta; the rejection requirement is unchanged.
Core command, cwd `packages/core`: `bun test --timeout 30000 ./test/session-create.test.ts ./test/session-info-selection.test.ts` passed 24/87 in 3.20s. Package-local `bun typecheck` passed in both Core and Opencode. No generic adapter or caller edit was required.
Original ordered loop, cwd `packages/opencode`, Linux baseline Bun 1.4.4, original leak preload/deadline and `taskset -c 0-3`: `bun --config=/mnt/d/Temp/opencode/archive-runner-check/probe-bunfig.toml test --timeout 30000 --bail --preload ../../script/guard/leak-preload.ts ./test/permission-task.test.ts ./test/patched-dependencies.test.ts ./test/event-manifest.test.ts ./test/control-plane/workspace.test.ts ./test/control-plane/adapters.test.ts ./test/util/wildcard.test.ts ./test/util/html.test.ts ./test/util/lazy.test.ts ./test/util/filesystem.test.ts ./test/util/timeout.test.ts ./test/util/error.test.ts ./test/util/attachment-token.test.ts ./test/util/line-ending.test.ts ./test/util/process.test.ts ./test/util/text-decoding.test.ts ./test/util/iife.test.ts ./test/util/module.test.ts ./test/util/repository.test.ts ./test/util/glob.test.ts ./test/util/data-url.test.ts ./test/skill/skill.test.ts ./test/skill/discovery.test.ts ./test/storage/session-context-migration.test.ts ./test/storage/cold.test.ts ./test/storage/storage.test.ts ./test/storage/cold-v3.test.ts` passed 347/1137, exit 0, 95.82s (`tool_25edb46440010fF2ZDY2wwa4YO`). The remaining external loader changes only CPU-derived pool counts to CI's 3/3; all test and query substitution, worker bootstrap and RPC logging were removed. The failure had already minimized without concurrent Core load; the original file sequence and triggering topology are retained here. Final native CI uses its real four-CPU topology.
Unchanged full-task Gate, repository root: `bun script/guard/gate.ts stop --files <the 33 comma-separated paths from git diff-tree --no-commit-id --name-only -r 52acecd9702f54e15ddcb2b0818f74bfc38dfd38>`, with command-local GNU tar first in PATH and LANG=C.UTF-8, passed exit 0 in 253.387s: rules plus all 11 selected TUI files / 123 cases. Original policy defers Core/Opencode full suites to preflight. No GUARD override, hook bypass, deadline change or protected-file edit.
Path verdict: one existing SQL projection with fresh per-row parameters and the original transaction; one real worker Promise followed by a rejection assertion. No result cache, alternate success, worker protocol change or retained diagnostic path. Existing capacity/scan evidence and its limits remain; no corpus rebuild or codec experiment. Remaining required work is full independent implementation approval, replacement commit/single normal push and passing the unchanged complete preflight, including the previously failed list CPU scenario.
### R31 Implementation Audit
Full scope; invocation `ses_dbd39d79affe3kmywsiGjs3k0E`. Findings/classifications and release verdict recorded verbatim:
> No blocking findings.
> 计划审计的 **NB-01 已修正**：旧诊断验收已标为历史记录，过期父管道注释许可已删除，见 canonical `:774–783`。
> 保留此前的冷 Text Preview、stats spread-append、历史迁移顺序、跨宿主协调和 sync 流式解析事项。
> **APPROVE — 批准 R31 当前精确实现差异进入用户指定的替换候选提交／一次正常 push 阶段。**
> 这是本续审链第 **6 轮完整实现审计**。可原样记录 verdict，并将 canonical 状态设为 `verified`。按用户要求处理替换候选，不追加修复 commit，不修改门禁。
> **GOAL 尚未完成。** 替换候选通过未放宽的完整 preflight 后，才能记录 `verified-implementation-and-commit` 终态；同一候选通过后不重复 push。
### R33 Plan Audit
Full scope, new Guard round 2, invocation `ses_d9446adc1ffe4AF79XihUN5a49`. NB-02 totals corrected without design changes.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> **B-05 已解决。** R33 复用现有归档验证得到的存活成员，仅在显式 repair 且归档目录与帧检查通过时修正 `block_ref`，随后执行原有字段引用计数修复。写入位于诊断 catch 之外，沿用现有 immediate transaction，失败时完整回滚。
> 已核对 `docs/plans/unified-session-cold-archive.md:176-180,568,764`、`packages/core/src/storage/cold-store.ts:344-365,1829-1895,2011-2018,3285-3321` 及隔离验证脚本 `D:/Temp/opencode/archive-runner-check/repair-check.ts:3-19`。现有共享字段 fork fixture 能覆盖原生删除、显式修复、兄弟读取及展开，无需新增常规读取检查或独立修复路径。
> **NB-01 已解决。** R33 补充了当前安装版本的 Effect 源码引用，成功重复与失败传播语义符合实际实现。
> **NB-02：生产新增行数汇总需要校正。** `docs/plans/unified-session-cold-archive.md:738-755` 的逐项分配合计 **639 行**，与 `:180,764` 一致；`:757` 仍写作 640 行。可将汇总改为 639 行，保留 640 行硬上限。此项属于记录修正，不影响方案批准。
> ## Follow-up
> 保留此前的冷 Text Preview、完整 stats 报告 spread-append 栈溢出、历史迁移顺序、跨宿主协调及 sync 流式解析事项。本轮不扩大生产修改范围。
> ## Release verdict
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R33。**
> 这是新 Guard 审计链第 **2/6 轮完整方案审计**。可原样记录本轮 verdict，并设置：
> - `Status: approved`
> - `Revision: R33`
> - `Approved revision: R33`
> - `Implementation allowed: yes`
> NB-02 可单独作为非实质记录修正处理，无需重新审计。
> 本次放行仅覆盖方案。实际实现仍须通过真实源码回归、包级检查、新 Guard、独立实现审计及替换候选的完整 preflight。
### R33 Implementation Evidence
- Fixed R1 baseline f37e94dd26; integration parent 37eadd0fbbced4fee09a41f7f11528dc192ae3fe. Scope: all 33 paths of 4ea9d335e86c92f9baee97ce7060a1900d65197e, including the file plan above. Actual git diff --numstat against integration parent: 18 production +639/-230, 14 tests +638/-55, one plan. No changes to Workflow, Guard, test:ci, dependency or worker count. git diff --check passed.
- R33 vs withdrawn R31: cold-maintain retains the field queue, sequential archive commits, lease checks and one terminal checkpoint. cold-store reconciles verified block groups before owner counts inside explicit repair. cold-codec restores the original rejection branch. migration, event and the native projector case make returns explicit; stats removes an unused import. cold-v3 waits for actual rejection before matching; the projector fork case exercises native deletion, surviving sibling read and expand. No observer, fallback or duplicate scan.
- packages/core: bun test --timeout 30000 ./test/session-projector.test.ts --test-name-pattern 'keeps archived fork', without loaders: expected 0, got 1 at :142 (16 assertions); after repair 1 passed, 27 assertions. bun test --timeout 30000 ./test/database-migration.test.ts ./test/event.test.ts ./test/session-projector.test.ts: 88 passed, 513 assertions. bun typecheck passed.
- packages/core, OPENCODE_DB=:memory:, bun -e with Database.layerFromPath(":memory:") and real maintain, batchSize 1: rejected the first running archive-part checkpoint after resuming archive-event. assert.rejects matched the original error by identity; the only states were running:archive-event, running:archive-part, failed:archive-part.
- packages/opencode: bun test --timeout 30000 ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts ./test/cli/stats-data.test.ts: 83 passed, 593 assertions including interruption, cancellation and resume. bun typecheck passed.
- Root, GNU tar and LANG=C.UTF-8: bun script/guard/gate.ts stop --files <33 paths CSV>: nine errors on R31, exit 0 on R33, 123 TUI tests passed. Full Linux suites, migration freshness and performance belong to the new commit's preflight. The retained snapshot and scan results stand as measured above; no new corpus run, hydrated export/search timing or p95 claim.
### R33 Implementation Audit
Full scope, new Guard round 1, invocation `ses_d9446adc1ffe4AF79XihUN5a49`.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> **B-05 已解决。** 实际代码在 `packages/core/src/storage/cold-store.ts:3280-3322` 复用归档验证得到的存活成员，显式 repair 在目录和帧完整性检查通过后修正 `block_ref`，随后执行原有字段引用计数修复。写入保留在同一 immediate transaction 内。
> `packages/core/test/session-projector.test.ts:138-147` 已覆盖原生删除、只读检测、显式修复、兄弟 Part 读取及 scoped expand，符合 R33 批准范围。
> **NB-01、NB-02 已解决。** Effect 源码引用及生产新增行数汇总均已校正。实际测试新增 638 行，较方案估算多一行，仍满足 640 行上限。
> ## Follow-up
> 保留既有冷 Text Preview、stats 报告 spread-append 栈溢出、历史迁移顺序、跨宿主协调及 sync 流式解析事项。本次提交不扩大修复范围。
> ## Rejected speculation
> - 不要求增加普通读取时的全量归档校验。
> - 不要求额外引用表、解码缓存或失败恢复分支。
> - 不要求并行执行依赖上一批持久游标的归档提交。
> - 不要求重复执行已完成且适用的全语料实验。
> ## Primary-path and fallback verdict
> 实际实现沿用现有维护任务、租约、数据库预约、编码 Worker、持久游标及 checkpoint。归档批次顺序推进，独立分组并行编码，失败继续传播。
> 字段修复复用现有 verify 和所有权核算路径。未发现新增备用成功路径、失败后切换解码器、重复存储权威或绕过原有门禁的实现。
> ## Code quality verdict
> 实际差异与 R33 批准范围一致。未发现新增类型抑制、未经授权的依赖、公共协议扩张或弱化测试断言的修改。
> Canonical plan 的 R33 Implementation Evidence 记录了：
> - Core：88 项测试通过，513 个断言。
> - Opencode：83 项测试通过，593 个断言。
> - 两个包的 `bun typecheck` 通过。
> - 新 Guard：原有 9 个错误完成修正，完整任务范围 Gate 返回 0，123 项 TUI 测试通过。
> - 原生删除修复的 red-green 及 checkpoint 失败传播验证通过。
> 本轮独立核对了实际源码、测试、差异和门禁执行路径。上述测试运行数字引用本轮实施记录，审计期间未重新执行测试。Linux 全量套件、迁移 freshness 及性能基线仍由替换候选的正常 preflight 验收。
> ## Release verdict
> **APPROVE — 批准 R33 当前精确实现差异进入用户指定的任务范围替换提交及一次正常 push 阶段。**
> 这是新 Guard 审计链第 **1/3 轮完整实现审计**。可原样记录 verdict，并将 canonical plan 设置为 `Status: verified`。
> 仅提交本次 33 个任务路径，保留其他暂存和工作区修改。遵守原有 hook，不追加修复 commit，不重复推送已经通过 preflight 的候选。
> **GOAL 尚未完成。** 替换候选通过未放宽的完整 preflight，尤其是性能基线后，才能确认最终终态。
### R34 Plan Audit
Full scope, round 1, invocation `ses_d93d8843effe0eWwIIOJ7KV0VG`.
> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> **NB-01：预算按最终实际差异复核。** `docs/plans/unified-session-cold-archive.md:750–782` 的分项合计为 18 个生产文件、638 行新增代码，生成器另计 2 行，合计恰好 640 行。测试与文档分别计数，共 34 个任务路径。该预算符合计划引用的生产文件统计口径，实施后仍须核对实际新增行数。
>
> ## Follow-up
>
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调和同步流式解析问题。本轮修订无需扩大范围处理这些问题。
>
> ## Rejected speculation
>
> - 仓库确实使用 TypeScript migration。`packages/core/script/migration.ts:122–139,188–196` 负责生成迁移及注册表，`packages/core/src/database/migration.gen.ts:57` 已注册归档迁移。删除所有 TypeScript migration 会破坏现有增量升级机制。
> - 现有证据支持新库初始化与旧库升级共用固定版本的 SQLite DDL，无须增加第二套初始化机制、兼容回退或启动时补表逻辑。
>
> ## Requirement and traceability coverage
>
> | 要求 | 审计结论 |
> |---|---|
> | 新库持久化与历史迁移解耦 | R34 定位正确。当前 `packages/core/src/database/migration.ts:8,31–32` 单独导入并调用归档迁移，偏离原有初始化路径。计划恢复通用 runner，由完整 schema 独立建库，注册表负责旧库升级。 |
> | 回归测试有效性 | `packages/core/test/database-migration.test.ts:54–72` 当前通过包含补偿调用的 runner 建立新库，无法发现 schema 缺失。R34 改为直接执行 `schema.up`，检查 12 个对象及升级一致性，能够检出固定基线和 R33 的缺失。 |
> | 容量与扫描性能 | 计划保留同一快照的 6,285,758,464 字节、57.0532% 降幅及分项扫描证据，明确记录最终 hydrated export、search 和完整 p95 的验证限制。R34 保持归档格式和扫描算法，替换提交仍须通过原有性能门禁。 |
> | 存储及业务兼容性 | 已核对 Event 回放与身份校验、Part 选择及归属转移、共享字段引用、原生删除与修复、统计、历史读取、同步、导入及维护任务路径。对应职责和行为测试均有映射。 |
> | 修改边界与验证 | 固定基线 `f37e94dd26`、集成父提交 `37eadd0fbb`、生成器和生成产物、包内测试、类型检查、完整 Gate、独立实现审计及单次预检推送均已纳入计划。 |
>
> ## Primary-path and fallback verdict
>
> R34 修复了 schema 生成阶段遗漏 SQLite 原生对象的问题。新库通过生成的完整 schema 初始化，旧库通过既有迁移注册表执行未完成的增量，两者共用冻结版本的 DDL。
>
> 该方案移除 runner 对特定日期迁移的直接依赖，保留事务和迁移日志的既有职责。未发现新增替代成功路径、错误吞没或重复持久化机制。
>
> ## Release verdict
>
> **APPROVE — 批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R34。**
>
> 本轮为 full-scope plan audit。可原样记录本次 verdict，并设置：
>
> - `Status: approved`
> - `Approved revision: R34`
> - `Implementation allowed: yes`
>
> 本次批准仅适用于 R34 方案。实际实现仍须通过独立实现审计，随后按用户要求创建替换提交并执行一次正常 push。以替换提交通过未放宽的完整 Preflight 为最终验收条件。

### R34 Implementation Evidence

- Relative to 37eadd0fbbced4fee09a41f7f11528dc192ae3fe, 34 attributed paths as listed: 18 production including both generated files +638/-229, generator +2/-0, 14 tests +640/-55, this plan. NB-01 verified using git diff --numstat. Generic migration.ts identical to parent, including the fresh journal transaction. Seven tables, two indexes and three triggers now live in session/sql.ts; the generated bootstrap and the upgrade registry use the same fixed version. No fallback or duplicate invocation. The only upgrade entry keeps its ID. No change to the verified R33 codecs, compression and read paths, live data, protected files or previous follow-ups.
- packages/core: bun test --timeout 30000 ./test/database-migration.test.ts --test-name-pattern 'installs identical archive relations': real regression failed :73 (empty fresh vs 12 upgraded); after bun script/migration.ts, 1 pass/2 assertions. Standalone bun -e memory probe now returns 12 and confirms all five WITHOUT ROWID tables. bun script/migration.ts --check and bun typecheck passed. bun test --timeout 30000 ./test/database-migration.test.ts ./test/database-migration-legacy.test.ts ./test/database-goal-migration.test.ts ./test/session-projector.test.ts ./test/event.test.ts: 90 passed/544 assertions. packages/opencode: bun typecheck passed.
- Root: git diff --check passed (LF checkout notices only). With GNU tar and LANG=C.UTF-8, bun script/guard/gate.ts stop --files <34 paths CSV> exit 0, rules green, 123 TUI passed. Full Linux and performance checks pending the new candidate's preflight. No new full-corpus or latency claims.

### R34 Implementation Audit
Full scope, round 1, invocation `ses_d93d8843effe0eWwIIOJ7KV0VG`.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> **NB-01：修改预算已复核，通过。** 当前工作区相对集成父提交 `37eadd0fbb` 的任务归属差异如下：
> | 类别 | 文件数 | 新增行 | 删除行 |
> |---|---:|---:|---:|
> | 生产代码（含生成文件） | 18 | 638 | 229 |
> | Schema 生成器 | 1 | 2 | 0 |
> | 测试 | 14 | 640 | 55 |
> | Canonical plan | 1 | 1,957 | 0 |
> 生产代码与生成器合计新增 640 行，测试新增 640 行。任务路径共 34 个，符合 R34 批准的分类和预算。
> ## Follow-up
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调及同步流式解析事项。当前实现无需扩大范围处理这些问题。
> ## Rejected speculation
> - TypeScript migration 是仓库现有增量升级机制。`packages/core/script/migration.ts:188–197` 生成注册表，`packages/core/src/database/migration.gen.ts:57` 正常注册本次升级。
> - 归档 DDL 已由固定版本的 schema 定义承载，无须另建初始化机制、启动时补表或失败后的兼容路径。
> ## Primary-path and fallback verdict
> 新库通过 `packages/core/src/database/schema.gen.ts:410` 在原有事务内执行完整 schema。旧库通过迁移注册表和既有日志机制执行未完成的增量。
> 两条初始化路径共享 `sessionArchiveV1` 的固定 DDL，通用迁移 runner 已移除特定归档迁移的直接导入和调用。未发现新增替代成功路径、异常吞没或重复持久化机制。
> ## Code quality verdict
> 实际代码差异符合 R34 批准范围。未发现新增类型抑制、未经批准的依赖、公共协议扩张或弱化原有业务断言的修改。
> 独立执行的任务范围 `git diff --check` 通过。Canonical plan 的 R34 Implementation Evidence 记录了：
> - 独立 schema 回归先红后绿，最终 12 个对象完整，五张 `WITHOUT ROWID` 表符合预期。
> - Core 迁移、事件及投影回归 90 项通过、544 个断言。
> - Core 和 Opencode 包级类型检查、迁移生成一致性检查通过。
> - 完整任务路径 Gate 通过，123 项 TUI 测试通过。
> 本轮审计直接核对了源码、测试、生成产物和 Git 差异，未重复执行上述测试或全量语料实验。
> ## Release verdict
> **APPROVE — 批准 R34 当前精确实现差异进入任务范围替换提交及一次正常 push 阶段。**
> 本轮为 R34 第 **1/3 轮 full-scope implementation audit**。可原样记录 verdict，并将 canonical plan 设置为 `Status: verified`。
> 提交仅限本次 34 个任务路径，保留其他工作区和暂存内容，执行正常 hooks。
> **GOAL 尚未完成。** 替换提交通过未放宽的完整 Preflight，尤其是性能基线和 `guard-required` 后，方可确认最终验收完成。同一候选通过后不得再次 push。

### R35 Plan Audit
Full scope, round 2, invocation `ses_d93d8843effe0eWwIIOJ7KV0VG`.
> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> **NB-02：修正 compact 性能问题的调用链记录。** `docs/plans/unified-session-cold-archive.md:181` 将手动摘要场景直接关联到 `filterCompactedEffect` 和执行窗口预热，实际调用链如下：
>
> - `packages/opencode/src/session/prompt.ts:1603–1610` 调用 `compaction.run`。
> - `packages/opencode/src/session/compaction.ts:771–774` 创建标记并读取 `session.messages`，`:438` 调用 `MessageV2.filterCompacted`。
> - 摘要过程中的 Part 写入经过 `packages/core/src/session/projector.ts:544–562` 和 `packages/core/src/storage/cold-storage.ts:226–228`，确实会进入本次优化的 typed Part 查询。
> - 前台 Task 轮询则直接调用 `filterCompactedEffect`，见 `packages/opencode/test/server/httpapi-session.test.ts:1225`。
>
> 因此，R35 删除重复查询投影的修复方向有实际调用路径支持。修正上述调用链描述即可，保留完整 Preflight 对性能结果的最终裁决。
>
> ## Follow-up
>
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调和同步流式解析事项。本轮不扩展修复范围。
>
> ## Rejected speculation
>
> - 无需增加第二套 Schema 加载机制。`packages/core/src/session/sql.ts:10,169` 中的 `ProjectV2` 仅用于类型参数，改为类型导入即可解除该静态依赖边。
> - 无需引入查询结果缓存、另一套 Part 解码器或修改通用 Drizzle 适配器。同步与 Effect 查询构建器均在调用 dialect 前确定选择字段，现有字段解码和连接别名可以继续使用。
> - 前台 Task 单次超时不足以支持放宽超时、调整轮询条件或修改测试协议。保留原测试及其失败条件。
>
> ## Requirement and traceability coverage
>
> | 要求 | 审计结果 |
> |---|---|
> | 新 Guard 的依赖环检查 | 已核实 Schema、Session SQL、Project、Database 之间的静态依赖链，以及 `script/guard/graph.ts:161–170` 排除类型导入的规则。R35 修复产生依赖环的源头，保留完整依赖图验证。 |
> | 性能基线 | 已直接读取 Preflight `49031102608` 的 `bench.json`。唯一退化指标为 `compact.cpuMs`，1190→1310 ms，30 对样本，p≈0.00737。`compactMs` 为 685.4→696.1 ms，原门禁判定通过。 |
> | 查询行为 | 已核对 `packages/core/src/storage/cold-store.ts:3132–3148,3207–3219` 和 Drizzle 的字段选择、别名、JOIN 及 SQL 构建路径。R35 保留显式范围查询及原字段映射，验证覆盖冷热数据、同步与 Effect、别名及 JOIN。 |
> | 新旧库初始化 | 保留 R34 的完整 Schema 与注册表升级机制，通用 runner 和历史迁移身份不变。 |
> | 存储及业务兼容性 | 原有 Event 回放、Part 归属转移、共享引用修复、压缩恢复、统计、导入、同步、历史读取及测试初始化仍在完整范围内。 |
> | 容量、扫描及规模 | 保留 6,285,758,464 字节、57.0532% 降幅及分项扫描证据和验证限制。文件预算仍为 18 个生产路径、生产与测试各不超过 640 行新增，实施后复核实际差异。 |
> | 提交与预检 | Git reflog 已确认失败候选 `0d86835421` 撤回至 `37eadd0fbb`。保留替换提交、单次正常 push 和未放宽的完整 Preflight 验收。 |
>
> ## Primary-path and fallback verdict
>
> R35 相对 R34 的实质性改动集中在两个现有职责：
>
> 1. Session Schema 消除仅供类型使用的运行时依赖。
> 2. Storage 查询绑定复用已确定的字段选择，移除重复的无范围投影构建。
>
> 两项调整均直接简化现有路径。保留单一归档关系、事务边界和存储解码合同，未引入替代成功路径、额外缓存、配置开关或测试豁免。
>
> ## Release verdict
>
> **APPROVE — 批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R35。**
>
> 本轮为当前审计链第 **2/6 轮 full-scope plan audit**。NB-02 属于非阻断性记录修正，可原样记录 verdict，并设置：
>
> - `Status: approved`
> - `Approved revision: R35`
> - `Implementation allowed: yes`
>
> 本次批准仅覆盖 R35 方案。实施后仍须完成实际差异审计、完整依赖图检查和原有测试，并由替换候选通过未放宽的完整 Preflight，才能确认最终验收。

### R35 Implementation Evidence
- NB-02 corrected in the delta. Against 37eadd0fbbced4fee09a41f7f11528dc192ae3fe: 34 paths in the R35 file plan, 18 production +638/-230, generator +2/-0, 14 tests +640/-55 and this plan. Versus the withdrawn candidate only session/sql.ts (type-only ID), cold-store.ts (one immutable FROM relation per binding; old unscoped projection removed) and this plan changed. All other paths and approved classifications retained. No fallback, cache of rows, new tests or deadlines.
- Original B10 loop at root: repository graph.ts on all package sources before/after 44 -> 38 cyclic edges, removing both schema edges and the full six-edge cycle. packages/core bun -e with Database.layerFromPath(':memory:') comparing ordinary sync rows, Effect alias and left join before and after true compress: passed stored-row equality, live locator and restored literal data. First probe expected text in the cold projection; corrected only the probe to read the body via inspectPartRows, retaining exact raw-row comparisons.
- R35 verification commands in the delta and R34 evidence: Core tests passed 90/544; packages/opencode pagination and stale-turn 80/289, isolated prior foreground case 1/6. Both bun typecheck, bun script/migration.ts --check, task git diff --check and full 34-path local Gate passed (123 TUI). Replacement Preflight still owns Linux, performance and guard-required; no additional corpus run.

### R35 Implementation Audit
Full scope, round 2, invocation `ses_d93d8843effe0eWwIIOJ7KV0VG`.
> ## Blocking findings
>
> No blocking findings.
>
> ## Non-blocking findings
>
> **NB-03：补全 R35 方案审计记录。** `docs/plans/unified-session-cold-archive.md:1946–1963` 已记录 NB-02、审计编号及 APPROVE，但省略了原 verdict 中的 Follow-up、Rejected speculation、Requirement and traceability coverage 和 Primary-path and fallback verdict 四节。请按原文补齐，作为非实质性记录修正，保留 R35 approval。
>
> ## Follow-up
>
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调及同步流式解析事项。本次实现未扩大这些问题的影响范围。
>
> ## Rejected speculation
>
> - `ProjectV2` 在 `packages/core/src/session/sql.ts:169` 仅用于类型参数，改为 `import type` 符合实际用途，无须额外的动态加载机制。
> - 同步和 Effect 两套查询构建器均在调用 dialect 前确定字段映射。R35 复用已生成的无参数 SQL，不需要额外的查询结果缓存或独立解码器。
> - 前台 Task 的原始轮询条件、超时及错误处理保持不变，未通过修改测试规避失败。
>
> ## Requirement and traceability coverage
>
> 已核对固定原始基线 `f37e94dd26`、集成父提交 `37eadd0fbb`、撤回候选 `0d86835421` 及当前工作区。独立取得的完整 Git diff 与交接 artifact 一致。
>
> | 要求 | 审计结果 |
> |---|---|
> | 解除静态依赖环 | `packages/core/src/session/sql.ts:10` 已改为类型导入，切断通往 Project 运行时的依赖边，符合 Guard 的依赖图判定规则。 |
> | 删除重复查询构建 | `packages/core/src/storage/cold-store.ts:3205–3218` 在绑定时建立一次无参数逻辑关系，依照原表名构建别名，保留显式范围查询及字段映射。 |
> | 修正性能调用链记录 | NB-02 已解决。`docs/plans/unified-session-cold-archive.md:181` 已区分手动摘要写入与前台 Task 轮询路径。 |
> | 新旧库初始化 | 保留 R34 完整 Schema、固定版本 DDL 和升级注册表。通用 migration runner 与原始基线一致。 |
> | 存储和业务兼容性 | 已复核 Event 回放、Part 查询与归属转移、字段引用、压缩恢复、历史读取、统计、导入、同步、工作区迁移及对应测试。 |
> | 容量和扫描 | 保留 6,285,758,464 字节、57.0532% 降幅及既有扫描记录，保留 hydrated export、search 和完整 p95 的验证限制。 |
> | 性能验收 | 已直接核对失败候选的 `bench.json`，`compact.cpuMs` 为 1190→1310 ms，30 对样本，p≈0.00737。替换候选仍须通过原有性能门禁。 |
>
> ## Primary-path and fallback verdict
>
> R35 在原有 Schema 和 Storage 查询绑定职责内完成修复。归档关系、字段恢复、显式范围查询、原生写入、维护任务及事务边界保持一致。
>
> 未发现新增替代成功路径、错误吞没、重复持久化机制、查询结果缓存或测试豁免。
>
> ## Code quality verdict
>
> 独立核对全部 34 个任务路径，其中生产及测试代码共 171 个差异区块。相对撤回候选，代码实质性调整仅涉及 `session/sql.ts` 和 `cold-store.ts`，符合 R35 批准范围。
>
> | 类别 | 文件数 | 新增行 | 删除行 |
> |---|---:|---:|---:|
> | 生产代码（含生成文件） | 18 | 638 | 230 |
> | Schema 生成器 | 1 | 2 | 0 |
> | 测试 | 14 | 640 | 55 |
> | Canonical plan | 1 | 1,968 | 0 |
>
> 生产代码与生成器合计新增 **640 行**，测试新增 **640 行**，均满足预算。任务范围 `git diff --check` 独立执行通过。
>
> Canonical plan 的 R35 Implementation Evidence 记录：
>
> - 完整依赖图循环边数从 44 降至 38，原六条循环边消除。
> - 同步查询、Effect 别名、LEFT JOIN 及实际压缩前后数据一致性检查通过。
> - Core 90 项测试、544 个断言通过。
> - Opencode 分页及 stale-turn 80 项测试、289 个断言通过；此前失败的前台 Task 用例 1 项测试、6 个断言通过。
> - 两个包的类型检查、迁移生成一致性检查及完整任务路径 Gate 通过，123 项 TUI 测试通过。
>
> 本轮独立核对了源码、实际差异、测试及已保存的性能报告，未重复运行上述测试或全量语料实验。
>
> ## Release verdict
>
> **APPROVE — 批准 R35 当前精确实现差异进入任务范围替换提交及一次正常 push 阶段。**
>
> 本轮为当前审计链第 **2/3 轮 full-scope implementation audit**。补齐 NB-03 的行政记录后，可原样记录本次 verdict，并设置 `Status: verified`。
>
> 仅提交本次 34 个任务路径，保留其他工作区及暂存修改，执行正常 hooks。
>
> **GOAL 尚未完成。** 替换候选通过完整 Preflight，包括 Linux、性能基线和 `guard-required`，方可确认最终验收完成。通过后不得重复 push。

### R36 Plan Audit
Full scope, round 1, invocation `ses_d92007517ffeff85U2hDH3LLv6`.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> 无新增非阻塞问题。R35 的 NB-03 已补齐原审计记录。
> ## Follow-up
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调及同步流式解析事项。R36 未扩大这些问题的影响范围。
> ## Rejected speculation
> - 无须为 `part_loc.b` 或 `event_loc.b` 增加独立索引。现有块主键、成员主键和原生删除触发器已能支撑目标路径。
> - 无须引入跨事务解压缓存。先前读取的快照无法替代当前写事务内的所有权判断。
> - Part 允许成员独立退出，Event 按整块发布和退休。两者共用块传输机制，分别保留自身的成员判定规则，无须新增统一的持久化成员目录。
> - 无须修改通用迁移执行器。完整 Schema 和增量迁移已具有各自明确的调用入口。
> ## Requirement and traceability coverage
> 独立核对固定原始基线 `f37e94dd26`、集成父提交 `37eadd0fbb`、撤回候选 `5318639877`、当前工作区和 R36 的完整方案。
> | 要求 | 审计结果 |
> |---|---|
> | 批量解冻 | `packages/core/src/storage/cold-store.ts:1459–1488,3253–3277` 确认现有逐条提升、重复选择和逐行物理重读。R36 在所有权转移处按块处理，复用返回成员完成引用维护，保留事务内字段恢复与原始顺序。 |
> | 执行窗口预热 | `packages/opencode/src/session/message-v2.ts:1678–1696` 确认已有最终可见 Part ID。直接传递这些 ID 可消除额外正文选择，并保持隐藏成员及热成员的边界。 |
> | 全库展开 | `packages/core/src/storage/cold-store.ts:3329–3343` 和 `packages/core/src/session/sql.ts:76–102` 确认当前按块查询定位表缺少对应索引。R36 直接选择目标块，Part 保留当前成员判断，Event 恢复完整不可变块，继续复用原生范围退休触发器。 |
> | 数据完整性 | 保留归档发布、当前所有权、共享字段引用、精确提升失败回滚、跨 Session 删除约束及损坏诊断。缺失 Event 定位的诊断和完整展开具有明确的持久化依据。 |
> | 建库与迁移 | `packages/core/src/database/migration.ts:20–45` 使用完整 Schema 初始化新库，旧库经注册表升级；`packages/core/script/migration.ts:143–154` 生成完整 Schema。通用执行器不依赖具体历史迁移。 |
> | 完整业务范围 | 已复核 Event 回放与同步、Part 查询和写入、历史投影、统计、请求用量、Reviewer、导入、Fork、维护任务、字段编解码及测试初始化的保留设计。 |
> | 验证与回归 | 计划保留真实压缩后的行为测试，覆盖子集恢复、顺序、剩余引用、稀疏 Event、损坏定位和回滚。解码次数与查询计划使用隔离反馈验证，避免在仓库中固化私有实现断言。 |
> | 容量与扫描 | 保留原有 6,285,758,464 字节、57.0532% 降幅及分项扫描记录，并明确完整 hydrated export、search 和 p95 的历史验证范围。R36 不改变持久化格式和压缩策略，新增传输成本仍须按方案验证。 |
> | 修改预算 | 当前撤回候选为 18 个生产路径、生产代码新增 638 行、生成器新增 2 行、14 个测试路径新增 640 行。R36 须在相同总预算内完成并复核实际差异。 |
> | 撤回与最终验收 | Git reflog 确认 `5318639877` 已撤回至 `37eadd0fbb`。保留任务专属替换提交、正常 hooks、单次 push 和完整 Preflight 验收，不重复推送已通过的候选。 |
> ## Primary-path and fallback verdict
> R36 在原有 Core Storage 所有权转移路径上直接消除重复解压和定位表扫描。部分提升与完整展开共用块级传输逻辑，成员选择、字段恢复、引用维护及失败回滚继续由现有责任模块承担。
> 未发现新增替代成功路径、错误吞没、持久化格式分叉、无依据索引、跨事务缓存或测试豁免。
> ## Release verdict
> **APPROVE — `docs/plans/unified-session-cold-archive.md` R36。**
> 本轮为最新用户补充需求下的第 **1/6 轮完整方案审计**。可原样记录本轮 verdict，并设置：
> - `Status: approved`
> - `Revision: R36`
> - `Approved revision: R36`
> - `Implementation allowed: yes`
> 本次批准仅覆盖 R36 方案。实际实现仍须完成原始反馈验证、修改预算核算、包级检查、独立实现审计及替换候选的完整 Preflight。

### R36 Implementation Evidence

- Relative to 37eadd0fbbced4fee09a41f7f11528dc192ae3fe, 34 attributed paths: 18 production +637/-237, tool +2, 14 tests +640/-55, plan. Relative to withdrawn R35: cold-store.ts owns keyed block transfers, returned membership and ordered batch lookup, cold-storage.ts passes scoped IDs, message-v2.ts warms by selected IDs, session-projector.test.ts covers selective warming and complete sparse Event recovery. No locator-by-b intersection, re-selection for detach, fallback, schema, cache, protected-file or additional index change. Warm and exact input are supported scopes, verify is diagnostic.
- packages/core: bun test --timeout 30000 ./test/session-projector.test.ts --test-name-pattern 'keeps archived fork', real missing locator red expected corruptOwners=1 got 0; green 1/30. bun test --timeout 30000 ./test/session-projector.test.ts ./test/event.test.ts ./test/database-migration.test.ts: 88/516. packages/opencode: bun test --timeout 30000 ./test/session/messages-pagination.test.ts ./test/storage/cold.test.ts ./test/storage/cold-v3.test.ts: 137/740. Both bun typecheck passed. Root git diff --check, GNU tar + LANG=C.UTF-8 bun script/guard/gate.ts stop --files <34 paths CSV> exit 0 including 123 TUI tests.
- packages/core isolated bun run - INV-16 replay: selected 30 reversed IDs from 100, thaw decodes 60 -> 1 independent of earlier snapshot, 70 still archived. Seven IDs from four blocks: warm 4 decodes, 93 still archived, full expansion one decode each. Mixed no-ref step-start retained. Injected update abort rolled back ownership/counts; two selected blocks restored despite damaged fourth block. Actual INSERT SELECT plans use PK lookup of part_loc and part_link; Event reads no locator. Sparse [1,hot 2,3] with missing evt1 locator: verify 0 -> 1, restored [2,3] -> [1,2,3]. No new full-corpus timings. New SHA preflight outstanding.

### R36 Implementation Audit
Full scope, round 1, invocation `ses_d92007517ffeff85U2hDH3LLv6`.
> ## Blocking findings
> ### B-01 按块展开已替代序列范围查询，但旧的 Event 上界分支仍然保留
> - **Violated invariant:** INV-16；淘汰原展开路径及其专用逻辑，避免保留无实际消费者的生产分支。
> - **Evidence class:** observed。
> - **Producer and execution path:** R35 的 `Archive.expandBatch` 是唯一传入 `Archive.events({ through: block.last_seq })` 的调用方。R36 改为 `blockInsert(block.kind)` 直接按块 ID 展开，原调用已删除。当前所有 Event 查询调用方只使用 `aggregateID`、`after`、`seq`、`id` 或 `exclude`。
> - **Source evidence:** `packages/core/src/storage/cold-store.ts:3188,3194,3228,3335`；`packages/core/src/event.ts:79,271,311,562`；撤回候选 `5318639877` 的 `cold-store.ts:3338`。
> - **Canonical-plan evidence:** `docs/plans/unified-session-cold-archive.md:497,550–551`；`.opencode/policy/first-principles-engineering.md:263,559,567`。
> - **Responsibility owner:** Core Storage 的 Event 查询范围定义及 SQL 投影。
> - **Concrete behavioral consequence:** 实际 diff 仍新增了没有当前生产消费者的查询能力，保留 `event.seq <= through` 和 `a.first_seq <= through` 两个已失去调用来源的条件分支。违反明确的失效路径清理与代码质量门禁。
> - **Pre-R1 baseline behavior on the same path:** `f37e94dd26` 尚未引入 `EventScope` 和上述两个归档范围分支。这些代码来自中间归档展开方案。
> - **Round basis (later rounds):** introduced by delta。R36 删除了该参数的唯一调用方。
> - **Minimal correction direction:** 删除 `EventScope.through` 及对应的两个 SQL 条件；保留 `ArchiveCursor.through`，后者仍承担压缩任务的序列高水位和断点恢复职责。
> ## Non-blocking findings
> 无其他非阻塞发现。
> ## Follow-up
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调及同步流式解析事项。本次差异未扩大这些问题的影响范围。
> ## Rejected speculation
> - 不要求新增定位表的 `b` 索引。当前块级传输使用现有主键及原生范围退休逻辑。
> - 不要求跨事务复用先前查询的解码结果。当前写事务仍需确定实际存活成员。
> - 不要求将不可变 Event 和允许成员独立退出的 Part 强制统一为相同成员判定方式。
> - 压缩游标的 `through` 具有明确消费者，不属于 B-01 的删除范围。
> ## Requirement and traceability coverage
> 独立取得的完整 Git diff 与交接 artifact 一致。已核对固定原始基线 `f37e94dd26`、集成父提交 `37eadd0fbb`、撤回候选 `5318639877` 及当前 R36 工作区。
> | 要求 | 审计结果 |
> |---|---|
> | 批量解冻 | `cold-store.ts:1459–1495,3250–3258` 已改为按 ID 定位、块级传输、复用 RETURNING 成员及批量物理读取，保留调用顺序和事务回滚。 |
> | 可见窗口预热 | `message-v2.ts:1689–1691` 直接传递最终选中的 Part ID，归档传输和物理读取均限定冷引用。 |
> | 全库展开 | `cold-store.ts:3140–3143,3328–3340` 直接按块 ID 展开，已删除逐块按 `b` 枚举定位表的查询。旧 Event 范围分支清理仍受 B-01 阻塞。 |
> | 成员及引用完整性 | 已核对当前定位、父级连接、共享字段引用、精确提升数量校验、原生退休触发器、缺失 Event 定位诊断及完整历史恢复。 |
> | Schema 与迁移 | 完整 Schema 复用固定版本 DDL，旧库通过生成注册表升级，通用 migration runner 保持原有调用机制。 |
> | 保留业务路径 | 已复核 Event 回放、同步与工作区迁移、Session.Info、请求用量、历史投影、统计、导入、Fork、Reviewer、维护任务及字段编解码。 |
> | 行为测试 | 已核对压缩生命周期、选择性预热、共享引用、损坏诊断、Event 历史、分页及原有回归测试差异。 |
> | 容量和扫描 | 保留 6,285,758,464 字节和 57.0532% 降幅的历史验收记录，以及完整 hydrated export、search 和 p95 的验证限制。 |
> | 提交与预检 | Git reflog 确认原候选已撤回至 `37eadd0fbb`。当前替换候选仍须通过独立实现审计及新的完整 Preflight。 |
> ## Primary-path and fallback verdict
> 实际批量解冻和全库展开已直接修复重复选择、重复解码及逐块扫描定位表的来源。部分提升和完整展开共享块级 SQL 投影，并使用原有引用管理与事务边界。
> 未发现新增备用成功路径、跨事务缓存、第二套持久化格式或错误吞没。B-01 属于已淘汰展开路径的残留分支。
> ## Code quality verdict
> 完整差异共 **34 个任务路径、173 个 diff hunk**，其中包含计划文件。
> | 类别 | 文件数 | 新增行 | 删除行 |
> |---|---:|---:|---:|
> | 生产代码（含生成文件） | 18 | 637 | 237 |
> | Schema 生成器 | 1 | 2 | 0 |
> | 测试 | 14 | 640 | 55 |
> | Canonical plan | 1 | 1,959 | 0 |
> 生产代码与生成器合计新增 **639 行**，测试新增 **640 行**，符合预算。任务范围 `git diff --check` 独立执行通过。
> Canonical plan 第 1955–1959 行记录了针对性红绿测试、Core 88 项、Opencode 137 项、双包 typecheck、Gate 和解码次数反馈。当前独立审核确认实际源码与测试差异；本轮未重新执行这些测试或全量实验。
> 代码质量门禁仍受 B-01 阻塞。
> ## Release verdict
> **BLOCK — R36 当前实际实现差异暂不放行。**
> 本轮为最新需求下第 **1/3 轮完整实现审计**。B-01 可在已批准的精简范围内通过删除旧查询分支解决，无须增加新机制或重新进行全库实验。
> 完成返工、适用验证及完整实现复审后再决定放行。当前保持 `Status: implementation-audit-required`，不得提交或推送。

### R36 Implementation Rework
B-01: removed EventScope.through and the two SQL bounds whose sole consumer was the deleted range-based expansion. Verified production callers in core event, sync and workspace. ArchiveCursor.through is still required by compression and resume. From packages/core bun test --timeout 30000 ./test/event.test.ts ./test/session-projector.test.ts passed 68/457, bun typecheck passed. Final production +635/-237, generator +2, tests +640/-55. No change to other paths.

### R36 Implementation Audit
Full scope, round 2, invocation `ses_d92007517ffeff85U2hDH3LLv6`.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> 无新增非阻塞发现。上一轮 **B-01 已解决**。
> ## Follow-up
> 保留既有冷 Text Preview、完整统计报告的 spread-append 栈溢出、历史迁移重放顺序、跨宿主协调及同步流式解析事项。本轮返工未扩大这些问题的影响范围。
> ## Rejected speculation
> - 无须新增 `part_loc.b` 或 `event_loc.b` 索引。
> - 无须增加跨事务解压缓存或第二套归档解码器。
> - `ArchiveCursor.through` 仍用于压缩任务的序列高水位和断点恢复，保留该字段符合现有职责。
> - 无须修改通用迁移执行器、扩大 Schema 范围或调整性能验收标准。
> ## Requirement and traceability coverage
> 独立取得的完整 Git diff 与本轮交接 artifact 一致。已复核固定原始基线 `f37e94dd26`、集成父提交 `37eadd0fbb`、撤回候选 `5318639877`、R36 批准方案及当前全部任务差异。
> | 要求 | 审计结果 |
> |---|---|
> | B-01 返工 | `packages/core/src/storage/cold-store.ts:3188–3194,3220–3229` 已删除 `EventScope.through` 及两个失效 SQL 上界条件。全部现有 Event 查询调用方均不依赖该参数。 |
> | 压缩与恢复游标 | `cold-store.ts:2946–2960` 和 `cold-maintain.ts:248,608` 保留有效的压缩高水位、任务解析和恢复逻辑。 |
> | 批量解冻 | `cold-store.ts:1459–1495,3248–3257` 按请求 ID 定位归档块，复用 RETURNING 成员完成所有权转移，批量读取当前物理行并恢复调用顺序。 |
> | 执行窗口预热 | `message-v2.ts:1689–1691` 直接传递最终选择的 Part ID，保持冷引用及可见范围限制。 |
> | 全库展开 | `cold-store.ts:3140–3143,3326–3338` 按块 ID 直接传输，已消除逐块枚举定位表的查询，保留原生范围退休及事务边界。 |
> | 数据完整性 | 已复核存活成员、共享引用、精确提升失败回滚、跨 Session 删除、损坏诊断和稀疏 Event 完整恢复。 |
> | 建库与迁移 | 完整 Schema 使用固定版本 DDL，旧库通过生成注册表升级，通用 migration runner 保持原有职责。 |
> | 业务兼容性 | 已复核 Event 回放、同步、工作区迁移、历史投影、统计、请求用量、Reviewer、导入、Fork、维护及字段编解码路径。 |
> | 容量与扫描 | 保留历史验收记录的 6,285,758,464 字节、57.0532% 降幅，以及各项扫描结果和完整 hydrated export、search、p95 的验证范围限制。 |
> | 提交与预检 | Git reflog 确认原候选已撤回至 `37eadd0fbb`。替换候选仍须执行正常提交、单次 push 和完整 Preflight。 |
> ## Primary-path and fallback verdict
> 批量提升与整块展开共享块级 SQL 投影，分别保持可变 Part 和不可变 Event 的成员语义。原有所有权、引用释放、事务回滚和显式诊断路径均得到保留。
> B-01 返工直接删除失效查询能力，未增加补偿分支、备用成功路径、额外缓存、持久化格式或依赖。
> ## Code quality verdict
> 已复核全部 **34 个任务路径、173 个 diff hunk**。相较上一轮，生产代码仅删除 B-01 对应的失效字段和 SQL 条件，其余代码及测试保持一致。
> | 类别 | 文件数 | 新增行 | 删除行 |
> |---|---:|---:|---:|
> | 生产代码（含生成文件） | 18 | 635 | 237 |
> | Schema 生成器 | 1 | 2 | 0 |
> | 测试 | 14 | 640 | 55 |
> | Canonical plan | 1 | 1,929 | 0 |
> 生产代码与生成器合计新增 **637 行**，测试新增 **640 行**，符合预算。任务范围 `git diff --check` 独立执行通过。
> Canonical plan `1867–1871,1928–1929` 记录的验证结果：
> - Core 回归：88 项通过，516 个断言。
> - Opencode 回归：137 项通过，740 个断言。
> - 双包 typecheck、34 路径 Gate 和 123 项 TUI 测试通过。
> - 100 个成员中选择 30 个，解冻阶段解压次数由 60 次降至 1 次。
> - B-01 返工后，Core Event 与 projector 回归 68 项通过，457 个断言，Core typecheck 通过。
> 本轮独立复核了实际代码、测试、完整差异及返工范围；未重复执行上述测试或全量实验。
> ## Release verdict
> **APPROVE — R36 当前实际实现差异通过独立完整审计。**
> 本轮为最新需求下第 **2/3 轮完整实现审计**。B-01 已关闭，可原样记录本轮 verdict，并设置 `Status: verified`。
> 仅提交本次 34 个任务路径，保留其他工作区及暂存修改，正常执行 hooks。
> **GOAL 尚待最终 Preflight 验收。** 替换候选通过完整 Preflight，包括 Linux、性能基线及 `guard-required` 后，方可确认最终完成。通过后不得重复 push。

### R37 Plan Audit
Full scope, round 1, `ses_d918e03bfffeNBPhq294oHRM73`.
> ## Blocking findings
> No blocking findings.
> ## Non-blocking findings
> - **NB-01（验收记录）**：`script/guard/affected-rules.ts:119–143` 对普通存储源码变更默认选择 Linux，且会触发性能基准。R37 应在唯一一次正常 push 时通过已有的 `GUARD_PREFLIGHT_FULL_PLATFORMS` 选择 `macos,linux`，核对实际运行的平台和结果。Darwin 二进制 smoke 的验证结果须单独记录。
> - **NB-02（需求记录）**：计划第 161 行已记录 R36 的发布授权及提交，但未逐字收录“OK，你可以将当前的内容进行一次这个push。”建议补录原文，保留其一次性授权边界。
> ## Release verdict
> **APPROVE — 仅批准 `docs/plans/unified-session-cold-archive.md` 的精确修订 R37。**
> 本轮为完整范围的计划审计。可原样记录本次 verdict，并设置：
> ```text
> Status: approved
> Revision: R37
> Approved revision: R37
> Implementation allowed: yes
> ```
> 实际实现仍须完成红绿验证、预算复核、独立实现审计、正常提交及单次 push 对应的 Preflight 验收。

### R37 Implementation Evidence
- Against published 1a354c3d0a5470ef4e5fcc372db27fd145184cfc: cold-store.ts +3/-2, tests unchanged, plus this record. Cumulative 18 production +636, generator +2, 14 tests +640. Both SQL sites use one text iterator; no legacy branch, fallback, persisted data or gate edits. NB-02 recorded above.
- Ran the R37 commands above. Replayed actual newly emitted Part, Event and verify SQL on SQLite 3.50.4: all three formerly failed preparation; all pass empty and populated fixtures. Core 88/516, Opencode Session HTTP lifecycle 1/9, Core bun typecheck and git diff --check passed. Root bun script/guard/gate.ts stop --files <two task paths CSV> passed including 123 TUI. NB-01: stock hook selects Linux + performance; platform overrides are restricted. macOS jobs and compiled Darwin smoke have not been run on this correction at review time.

### R37 Implementation Audit
Full scope, round 1, `ses_d918e03bfffeNBPhq294oHRM73`.
> ## Blocking findings
> No blocking findings.
> **B-01 复议结论：撤销。** 本次补充的原始命令输出、退出状态及实际生成的 SQL，已与仓库源码、测试入口和 R37 验证记录交叉核对。此前阻塞的验证证据已经补齐。
> ## Non-blocking findings
> - **NB-01（平台选择）**：维持原结论。遵守 `.opencode/plugins/guard.ts:25` 的限制，使用原有 hook 和默认平台选择机制，按实际执行结果记录 macOS 覆盖情况。
> - **NB-02（需求记录）**：已解决。
> ## Release verdict
> **APPROVE — R37 当前实际实现差异通过独立完整审计。**
> 本轮为 R37 第 1/3 轮完整实现审计的最终复议结论。B-01 已撤销，无剩余阻塞项。可原样记录本轮 verdict，并设置 `Status: verified`。
> 仅提交以下两个任务路径，保留其他工作区和暂存修改：
> - `docs/plans/unified-session-cold-archive.md`
> - `packages/core/src/storage/cold-store.ts`
> 正常执行提交 hooks，随后按用户授权尝试一次 `git push` 触发 Preflight。
> **GOAL 尚待提交及最终 Preflight 验收。** 新候选须通过原有性能基线、适用测试及 `guard-required`。通过后不得重复 push。
