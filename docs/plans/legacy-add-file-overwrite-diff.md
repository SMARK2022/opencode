# Canonical Implementation Plan: legacy Add File 覆写差异

> Status: verified
>
> Revision: R5
>
> Approved revision: R5
>
> Audit mode: full-scope
>
> Requirement source: 本会话用户原文（§1）
>
> Implementation allowed: no further material changes without revision or rework
>
> Last updated: 2026-12-01
>
> Fixed pre-R1 baseline: d50ece36e8b91907d3a81690415116394688803b

## 1. Verbatim Requirement

> 修复 Create 覆写的 diff。 legacy apply_patch 的 Add File 覆写已有文件时，用真实旧内容生成新旧 diff，并让卡片显示为覆写。建议优先提这一项，因为缺失的旧内容也影响权限预览和工具回执。

> OK，那没有问题。那请你按照Document里面的Guide里面的Workflow dot Markdown的逻辑去进行相应的调整和修改。我授权你修改的生产文件数是一个生产文件，修改40行以内，避免引入新的注释等等内容。同时修改应当保持你避免扩大用户的一些需求逻辑啊等等的一些内容，同时避免去进行过多的防御性断言等等逻辑。最终的验收状态为Verified implementation and commit。

> 同时Delete加Add相应的完整diff你可以不进行改动。最终commit之后进行HTTP API等等，以及各种基线的测试。不要让你的修改引入任何新的红测，也就是引入基线不具有的红色测试。

> 自行完整进行，避免在没有完全实现的时候，进行不必要的重型测试。

> 最终完成之后。可以进行一次相应的Push，Push的时候它会触发Preflight，你就可以看一下最终的Preflight到底通不通过，同时自己进行HTTP API测试。

- REQ-01：legacy 单独 Add File 覆写时，权限预览和工具回执给出正确的旧→新差异。
- REQ-02：覆写是修改，沿既有 update 通道显示 Patched；缺失目标仍为创建。
- REQ-03：保留基线语义，限一份生产文件、增删合计不超过 40 行，无新增注释或预防性逻辑。
- REQ-04：遵守工作流及独立审计；verified 后提交，再跑 HTTP API 和相关基线检查，无新增红测。实现前只跑必要的窄检查。
- REQ-05：提交后可进行一次普通 push 并检查该 push 的 Preflight；只发布本任务与远端已有历史，保留其它进行中的提交和工作树。

## 2. Explicit Non-Goals

不改 Delete + Add 及其重写提醒、Core 工具、TUI、审批政策、外部目录门禁、并发提交语义、历史记录、输出预算、公开 schema 或生成文件。

## 3. Repository Context

| Source | Why it constrains this task |
| --- | --- |
| AGENTS.md；packages/opencode/AGENTS.md；packages/opencode/test/AGENTS.md | 保持 Effect 工具及测试夹具风格；包内运行测试/类型检查，不为这一个语义分支引入 helper。 |
| CONTEXT.md:54,189,247,259,336；docs/adr/README.md；docs/adr/0001-triage-labels-and-team-assignment-coexist.md | Tool、Permission、模型输出及 Snapshot 各有责任；现有 ADR 与该分支无冲突。 |
| docs/guides/workflow.md；.opencode/policy/first-principles-engineering.md；.opencode/templates/canonical-plan.md | 固定基线，方案与实现分别独立审计，批准与提交门禁。 |
| packages/opencode/test/server/AGENTS.md；packages/core/src/tool/AGENTS.md | HTTP API 和 Core 仅跑既有验证，不改其契约或代码。 |

## 4. Files and Evidence Read

| Evidence | Relevance | Class |
| --- | --- | --- |
| packages/opencode/src/tool/apply_patch.txt:37；tool/tool.ts:147-206；tool/registry.ts:320-334；session/tools.ts:166-201（后三者均在 packages/opencode/src） | 单 Add 原地覆写已有文件；模型选择及参数解码、Session 权限注入。 | contracted |
| packages/opencode/src/tool/apply_patch.ts:49-93,224-346,358-423,443-459,507-577；tool/file-mutation-coordinator.ts:32-70,81-85 | 预案读取、分组、元数据、写盘、事件、格式化、回执路径。 | reachable |
| packages/core/src/tool/file-diff.ts:128-145；packages/core/src/permission/precheck.ts:486-513；packages/opencode/src/tool/external-directory.ts:16-47 | 共用有界 diff；edit 预检提升 delete，add/update 不改变此政策；外部门禁在预案前，只取原始 hunk 意图。 | reachable |
| packages/tui/src/routes/session/index.tsx:4061-4133,4269-4284；permission.tsx:22-79；packages/opencode/src/cli/cmd/run/tool.ts:529-544,581-615；packages/core/src/session/tool-diffs.ts:17-42 | 现有 patch、计数与动作消费者；TUI 把 update 显示为 Patched。 | reachable |
| packages/opencode/src/acp/permission.ts:26-89,118-136,183-216；packages/opencode/src/util/filesystem.ts:40-42；packages/opencode/src/util/bom.ts:7-19 | ACP edit 权限把预案 patch 实际应用到含 BOM 的磁盘读值，再交付 oldText/newText；Add 生产者必须为预算内差异保留实际首行。 | reachable |
| packages/opencode/src/tool/write.ts:58-88,133-158,209-227；packages/core/src/tool/apply-patch.ts:272-284 | Write 与 Core 证明既有的覆写差异惯例；Core 的 structured files 用 modified，Core applied 字段仍表示 hunk。 | reachable |
| packages/opencode/test/tool/apply_patch.test.ts:145-216,452-495,1052-1083；test/fixture/edit-feedback.ts（同包） | 既有实际工具 seam，覆盖创建、Delete+Add、CRLF，覆写用例只有写盘断言。 | observed |
| packages/core/test/tool-apply-patch.test.ts:502-555；packages/tui/test/cli/tui/apply-patch-files.test.ts；packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:634-691；packages/opencode/test/permission/precheck.test.ts:802-831 | 原生工具、TUI 现有 update 输入、权限分级基线。 | observed |
| packages/opencode/package.json:19-22；.github/workflows/test.yml:356 | HTTP API 覆盖/auth/effect 及包级检查入口。 | contracted |
| §8 反馈循环；指定三个 legacy 源码/测试路径在工作树与固定 HEAD 间无 diff | 基线红，内存候选绿，其他任务的 TUI/Read 改动排除在本 diff 外。 | observed |

## 5. Current Behavior

```text
legacy registry -> Tool.define decode -> Patch.parsePatch -> canonical grouping
  -> external_directory gate -> processHunkGroup Add -> Mutation.read -> FileChange
  -> ctx.ask(edit, metadata.diff/files) -> apply write/format -> result patch/files/Changed
  -> TUI card / CLI snapshot / program output / Session diff aggregation
```

Add 现在从 snapshot 识别 EOL，但只有折叠对（group.rewrite）读取旧正文给 diff，并固定输出 add。无格式变化直接复用预案 patch；formatter 修改内容则按同一旧基线重算。add/update 都执行同一 writeWithDirs、格式化和 LSP 通道，差异是 watcher 事件、摘要与结果类型。Precheck 走既有 edit 级别；external_directory 的 operation 是语法意图，保持不动。缺失或非文件仍由当前快照规则处理。

ACP edit 权限从同一 metadata.files 消费预案 patch；它将 patch 应用到当前目标文件，再交付 oldText/newText，沿用上游修正的 diff。

## 6. Supported Input Domain and Reachability

| Input or condition | Producer | Upstream guarantees | Reachable path | Owner | Classification |
| --- | --- | --- | --- | --- | --- |
| 单独 Add 到已有非空或空文件 | Tool 参数 patchText、实际文件系统 | Schema.String、Patch.parsePatch、canonical ownership；Mutation.read 的 file 标记独立于文本长度 | Add proposal -> update 产物 | legacy ApplyPatchTool | observed |
| 缺失目标 | 正常 Add、stat/Mutation.read | absent 与 file 分离 | Add proposal -> add 产物 | 同上 | observed |
| 同路径 Delete + Add | parser、canonical group | 恰为两项且顺序匹配才折叠；只保留 Add hunk，另带 rewrite marker | Add proposal -> add + 原重写提醒 | 同上 | observed |
| 非文件或冲突项 | FS stat 或重复 hunks | other / ownership 检查在旧正文消费前 | 沿已有拒绝路径 | 同上 | reachable |
| formatter 改写 | Format.file 返回 true | 同一目标与原 ending；finalContents 提供去 BOM 的最终文本 | resultFiles 重用修正后的逻辑旧基线 | 同上 | reachable |
| 旧文件含 BOM、纯 CR 或混合 LF/CRLF，或拟写带 BOM | 真实磁盘字节或拟写内容 | Mutation.decode 保留 BOM；ACP 原样读取；jsdiff 只自动转纯 CRLF/LF | edit files[].patch 使用相同快照及拟写的物理表示；TUI 和回执沿逻辑 diff | 同上 | observed |

processHunkGroup 是内部函数，生产调用只有上述 Tool 路径；不重复 parser、ownership、权限或快照验证。

## 7. Required Invariants

| ID | Behavioral invariant | Evidence | Existing test |
| --- | --- | --- | --- |
| INV-01 | 覆写已有文件，edit 预览比较预案时的真实旧正文与拟写内容，成功回执比较该旧正文与最终文本；保留行不算新增；预算内 ACP 能把差异应用到含 BOM 的实际旧正文。 | REQ-01；§8 | formatter 覆写用例含 BOM 和 CRLF；原始循环及真实 ACP 探针覆盖直接复用。 |
| INV-02 | 单 Add 覆写（含零字节文件）以 update 向下游传播并显示 Patched；真正新建为 add。 | REQ-02；§8 | 真实工具→TUI 标题探针；原始循环含空文件和创建。 |
| INV-03 | Delete + Add 的 diff/分类/提示、写入目标/内容约定、CRLF、BOM、format、权限和拒绝边界继续走既有路径。 | REQ-03；apply_patch.ts:63-91,273-297,338-423 | 现有折叠、冲突、创建、覆写和 formatter 测试；原始循环观察写盘和事件。 |

## 8. First Divergence and Root Cause

| Invariant | First divergence | Owning module/interface | Proof |
| --- | --- | --- | --- |
| INV-01 | Add proposal 已持真实 file 快照，却以 rewrite marker 而非 file 状态选 diff 旧基线；ACP 用磁盘首行精确匹配 patch，前像不能丢 BOM。 | processHunkGroup 生产 FileChange | apply_patch.ts（固定基线）:63-78；下方 single 与 pair 只差 hunk 形状；ACP 探针证明固定基线、新旧逻辑正文及实际 BOM 前像的差异。 |
| INV-02 | 同一 proposal 固定 type=add，忽略是否已有文件。 | 同上 | apply_patch.ts:85；下方 single/empty 的 permission/result/program/watcher 证据。 |

原始反馈，目录 packages/opencode，运行以下 bun -e 脚本。无环境前缀走最终实际工具源码；前缀 PATCH_BASELINE=1 通过 git show 把固定 HEAD 中唯一修改的生产模块载入内存。要运行真实 ACP 路径，加 PATCH_ACP=1；工具等待 ACP requestPermission 捕获内容才结束 ask、进入写盘。FS、parser、Tool.execute、审批 payload、ACP Handler 和回执是真实路径；LSP/formatter、事件发送、ACP 连接/SDK 和截断边界用受控 fixtures。最小用户症状仍是单独 Add 覆写一行时缺失 -old 且多算 +keep。

```bash
bun -e 'import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { Effect, Layer } from "effect"
const root = await mkdtemp(path.join(tmpdir(), "patch-overwrite-audit-"))
try {
  for (const key of ["DATA", "CONFIG", "CACHE", "STATE"]) process.env["XDG_" + key + "_HOME"] = path.join(root, key.toLowerCase())
  process.env.OPENCODE_TEST_HOME = root
  process.env.OPENCODE_DB = ":memory:"
  if (process.env.PATCH_BASELINE) Bun.plugin({ name: "baseline", setup(build) {
    build.onLoad({ filter: /apply_patch[.]ts$/ }, () => {
      const src = Bun.spawnSync(["git", "show", "d50ece36e8b91907d3a81690415116394688803b:packages/opencode/src/tool/apply_patch.ts"])
      assert.equal(src.exitCode, 0)
      return { contents: src.stdout.toString(), loader: "ts" }
    })
  } })
  const { LayerNode } = await import("@opencode-ai/core/effect/layer-node")
  const { FSUtil } = await import("@opencode-ai/core/fs-util")
  const { Watcher } = await import("@opencode-ai/core/filesystem/watcher")
  const { InstanceRef } = await import("./src/effect/instance-ref")
  const { SessionID, MessageID } = await import("./src/session/schema")
  const { ApplyPatchTool } = await import("./src/tool/apply_patch")
  const { EventV2Bridge } = await import("./src/event-v2-bridge")
  const { Truncate } = await import("./src/tool/truncate")
  const { Agent } = await import("./src/agent/agent")
  const { feedbackLsp, feedbackFormat } = await import("./test/fixture/edit-feedback")
  const acp = process.env.PATCH_ACP ? await import("./src/acp/permission") : undefined
  const acpCases = [
    ["bom", "\uFEFFbefore\n", "\n", false], ["keep-bom", "\uFEFFbefore\n", "\n", true],
    ["add-bom", "before\n", "\n", true],
    ["cr", "before\rkeep\r", "\r", false], ["crlf", "\uFEFFbefore\r\nkeep\r\n", "\r\n", true],
    ["plain-crlf", "before\r\nkeep\r\n", "\r\n", false],
    ["mixed", "before\r\nkeep\n", "\r\n", false],
  ]
  const events = []
  const layer = Layer.mergeAll(LayerNode.compile(FSUtil.node), feedbackLsp, feedbackFormat,
    Layer.mock(EventV2Bridge.Service, { publish: (event, data) => Effect.sync(() => { if (event === Watcher.Event.Updated) events.push(data.event) }) }),
    Layer.mock(Agent.Service, { get: () => Effect.succeed(undefined) }),
    Layer.mock(Truncate.Service, { limits: () => Effect.succeed({ maxLines: 1000, maxBytes: 16384 }), output: (content) => Effect.succeed({ content, truncated: false }) }))
  const rows = []
  for (const [mode, old, ending, bom] of acp ? acpCases : [["single", "old\r\nkeep\r\n"], ["missing", undefined], ["empty", ""], ["pair", "old\r\nkeep\r\n"]]) {
    const name = mode + ".txt"
    const target = path.join(root, name)
    if (old !== undefined) await Bun.write(target, old)
    let proposal
    const approved = Promise.withResolvers()
    const handler = acp && new acp.ACPPermission.Handler({
      sdk: { permission: { reply: async () => {} } },
      session: { tryGet: () => Effect.succeed({ id: "ses_test", cwd: root }) },
      connection: { requestPermission: async ({ toolCall }) => {
        approved.resolve(toolCall.content)
        return { outcome: { outcome: "selected", optionId: "once" } }
      } },
    })
    const result = await Effect.runPromise(Effect.gen(function* () {
      const info = yield* ApplyPatchTool
      const tool = yield* info.init()
      const pair = mode === "pair" ? "*** Delete File: " + name + "\n" : ""
      const added = acp ? (bom ? "\uFEFF" : "") + "replacement" : "new\n+keep"
      return yield* tool.execute({ patchText: "*** Begin Patch\n" + pair + "*** Add File: " + name + "\n+" + added + "\n*** End Patch" }, {
        sessionID: SessionID.make("ses_test"), messageID: MessageID.make("msg_test"), agent: "build", abort: new AbortController().signal,
        messages: [], metadata: () => Effect.void, ask: (request) => Effect.promise(async () => {
          proposal = request.metadata
          if (!handler) return
          handler.handle({ type: "permission.asked", properties: { ...request, id: "test", sessionID: "ses_test" } })
          await approved.promise
        }),
      })
    }).pipe(Effect.provideService(InstanceRef, { directory: root, worktree: root }), Effect.provide(layer)))
    if (mode === (acp ? "cr" : "single") && process.env.PATCH_TUI_FIXTURE) await Bun.write(process.env.PATCH_TUI_FIXTURE, JSON.stringify(result.metadata))
    if (acp) {
      const [view] = (await approved.promise) ?? []
      const expected = (bom ? "\uFEFF" : "") + "replacement" + ending
      const disk = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await Bun.file(target).arrayBuffer())
      const observed = { mode, previewCorrect: view?.oldText === old && view?.newText === expected, diskCorrect: disk === expected }
      rows.push(observed)
      console.log(JSON.stringify(observed))
      continue
    }
    const file = result.metadata.files[0]
    const row = { mode, proposalType: proposal.files[0].type, resultType: file.type, operation: result.program.value.files[0].operation, additions: file.additions, deletions: file.deletions, previewHasOld: proposal.diff.includes("\n-old"), receiptHasOld: result.output.includes("\n-old"), fileHasOld: file.patch.includes("\n-old"), sharedLineIsAdded: file.patch.includes("\n+keep"), summary: result.output.split("\n")[1], watcher: events.at(-1), disk: await Bun.file(target).text() }
    rows.push(row)
    console.log(JSON.stringify(row))
  }
  if (acp) assert.ok(rows.every(row => row.previewCorrect && row.diskCorrect), "ACP preview must match the real old and proposed disk text")
  if (!acp) {
  const [single, missing, empty, pair] = rows
  assert.deepEqual([single.proposalType, single.resultType, single.operation, single.additions, single.deletions, single.previewHasOld, single.receiptHasOld, single.fileHasOld, single.sharedLineIsAdded, single.summary, single.watcher, single.disk], ["update", "update", "update", 1, 1, true, true, true, false, "M single.txt", "change", "new\r\nkeep\r\n"], "single Add overwrite must show a paired update diff")
  assert.deepEqual([missing.resultType, empty.resultType, pair.resultType, pair.fileHasOld], ["add", "update", "add", true])
  }
} finally { await rm(root, { recursive: true, force: true }) }'
```

| 实例 | 预案/回执动作、统计和可见结果 | 运行结果 |
| --- | --- | --- |
| 固定基线 single | add、+2/-0、无 -old、+keep 被计数；回执 A、watcher add，CRLF 正确落盘 | 失败，退出 1，精确断言命中原始症状 |
| single 候选 | update、+1/-1、预览/回执/文件详情均含 -old、keep 不是新增；回执 M、watcher change，CRLF 字节相同 | 首轮内存实验通过，退出 0；最终版本重跑 |
| 两模式对照 | missing 保持 add；empty 由 add 变为 update；pair 保持 add、+1/-1 和同样落盘内容 | 首轮内存实验通过；最终版本重跑 |

格式化分支的隔离实验：在 §8 同一工具调用中，用 Format.Service 的受控 file 把 `new` 改为 `formatted` 并转换为 LF，返回 true，与既有 `itLineEndingFormatted` fixture 的行为一致。断言审批 patch 含 `-old\n+new\n keep`，结果 patch 与回执含 `-old\n+formatted\n keep`，磁盘为 `formatted\r\nkeep\r\n`。实际基线三个 diff 条件分别为 false/false/false，退出 1；仅叠加 §8 内存候选后分别为 true/true/true，退出 0；两边磁盘内容均正确。后续以 §16 的持久用例验证该分支。

真实卡片探针：从仓库根启动下方 Bun 驱动，`PATCH_PROBE` 为上面 `bun -e` 的未做 Bash 引号转义的 JS 正文。驱动在两个包运行，只生成临时数据和临时测试副本；加 `PATCH_ACP=1` 时检查 CR 文件卡片的完整内容，其余检查常规覆写。历史运行记录：固定基线工具数据渲染为 `Created single.txt`（退出 1）；首轮内存候选显示 `Patched single.txt`（1 pass）。把物理 CR/BOM diff 直接传给所有消费者，真实 TUI 会截掉首行内容末尾并错位；保留逻辑展示、只为 ACP 逐文件审批投影保真后，CR 卡片的 `Patched` 和完整 `replacement` 断言通过（1 pass）。实施后两种模式均用最终工具元数据复跑，不用模块覆盖。

```bash
bun -e '
import { mkdtemp, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
const root = process.cwd()
const dir = await mkdtemp(path.join(tmpdir(), "patch-tui-audit-"))
try {
  const data = path.join(dir, "metadata.json")
  const env = { ...process.env, PATCH_TUI_FIXTURE: data }
  const child = (args, cwd) => Bun.spawnSync(args, { cwd: path.join(root, cwd), env, stdout: "pipe", stderr: "pipe" })
  const tool = child(["bun", "-e", process.env.PATCH_PROBE], "packages/opencode")
  if (!(await Bun.file(data).exists())) throw Error(tool.stderr.toString())
  const file = path.join(root, "packages/tui/test/cli/cmd/tui/session-message-render.test.tsx")
  const target = path.join(dir, "overwrite.test.tsx")
  await symlink(path.join(root, "node_modules"), path.join(dir, "node_modules"), "dir")
  const contents = (await Bun.file(file).text()).replace(/from "([.][^"]+)"/g, (_, spec) => "from " + JSON.stringify(path.resolve(path.dirname(file), spec)))
  await Bun.write(target, contents + `
test("renders real legacy Add overwrite card", async () => {
  const metadata = await Bun.file(process.env.PATCH_TUI_FIXTURE!).json()
  const info = assistant("msg_overwrite", 1)
  const part = completedToolPart("part_overwrite", info.id, "apply_patch", {}, metadata)
  const name = process.env.PATCH_ACP ? "cr.txt" : "single.txt"
  await withRenderedSession([info], { [info.id]: [part] }, async (app) => {
    const frame = await waitForFrame(app, (value) => value.includes("Created " + name) || value.includes("Patched " + name))
    expect(frame).toContain("Patched " + name)
    if (process.env.PATCH_ACP) expect(frame).toContain("replacement")
  }, { width: 100, height: 30 })
})`)
  const result = child(["bun", "test", target, "--test-name-pattern", "renders real legacy Add overwrite card"], "packages/tui")
  console.log(result.stdout.toString() + result.stderr.toString())
  process.exitCode = result.exitCode
} finally { await rm(dir, { recursive: true, force: true }) }
'
```

## 9. Responsibility and Seam

ACP 验证由 §8 的 `PATCH_ACP=1` 模式实际运行。固定 HEAD（同时加 `PATCH_BASELINE=1`）中七例均写盘正确、权限预览错误，退出 1；曾试验仅保留 BOM 或给所有消费方发送物理 diff，不能同时满足纯 CR 的 ACP 和 TUI。对保留/移除 BOM、无 BOM 原文新增 BOM、无 BOM 纯 CR、CRLF（带和不带 BOM）、无 BOM 混合行尾七例，实际定向投影使 ACP 前后正文和磁盘字节全部正确，退出 0；真实 CR 卡片也通过。ACP `requestPermission` 捕获内容时才 resolve，`ask` 正在等待此信号，磁盘仍为旧文件。

| Concern | Owner | Interface promise | Why it belongs here | Why another module does not own it |
| --- | --- | --- | --- | --- |
| 按旧文件和输入语法产生真实 FileChange | legacy ApplyPatchTool Add proposal，公开 seam 为 Tool.execute | ctx.ask edit preview、结果 metadata/program 输出和内容更新 | 此处已有唯一旧快照及分组状态 | renderer 不知道文件存在性或输入语法；TUI 与回执消费者只展示结果。 |
| 纯正文差分、算行数及边界 | renderFileDiff | 统一有界产物 | 同一 patch renderer 已服务 proposal/result | 本改动只替换旧基线参数，不实现差分算法。 |
| edit 审批、事件和最终结果 | 现有 ask/commit/result projection | 既有权限动作与格式、现有 add/update 标签 | 正常透传 FileChange | 无需私有 API、状态或 UI 补偿。 |

## 10. Single Approved Primary-Path Design

一次 Mutation.read，保持 other 拒绝。exists 取快照 file 状态；已有文件且不是 group.rewrite 才返回 `update`，否则为 `add`。解码同一快照一次，去 BOM 正文用作逻辑 `oldContent` 及既有 EOL 检测；缺失快照已保证空字节。保留 `newContent`、`bom`、`ending`、`expected`、格式化和逻辑比较语义。覆写时也保留同一份解码文本为私有 `FileChange.overwriteSource`，供逐文件审批传输层使用。TUI 审批的总 `diff`、完成态 `files`、回执及 formatter 路径沿用 LF 归一化的逻辑 diff，避免 `\r`/BOM 干扰终端渲染。

只在 `ctx.ask` 的 `metadata.files` 投影中，若是单 Add 覆写且旧/新有 BOM、旧文本含裸 CR、或有混合 LF/CRLF，用既有 `renderFileDiff` 以同一快照的 `overwriteSource` 和确切拟写 `Bom.join(change.newContent, change.bom)` 生成可应用的逐文件 patch 及同源计数；其它情况复用逻辑 patch，jsdiff 本已能处理纯 LF/CRLF。静态按编码语义选表示，不尝试应用后再补救。ACP 需要可应用的 patch，TUI 需要逻辑展示；两者使用不同的已有字段，合同语义、前后像、renderer、预算和实际写盘均只有一份。没有新增 schema、批准路径或备用成功路径。ACP 的已有整批写推送仍读 `metadata.diff`，此次只修其逐文件审批预览（同一 tool 正常执行始终负责最终写盘）。

`processHunkGroup` 只有经 canonical 分组、折叠及 `validateOwnership` 的一个调用点，因此直接取 `group.hunks[0]`，删除无法到达的第二次折叠识别与重复 Add 检查；上游冲突拒绝与 `group.rewrite` 提醒一律保留。避免在该分支重复证实上游已证明的 hunk 形状，同时保持机械圈复杂度门槛。沿现有 update switch 保持原写入、watcher `change`、摘要 `M`、`Patched` 与 program `update`。无 rollback、平行实现或失败恢复。

## 11. Secondary and Replacement Path Inventory

| Path | Current or proposed | Classification | Produces success? | Decision-surface share | Disposition |
| --- | --- | --- | --- | --- | --- |
| file 单 Add 用旧基线、update | proposed | primary-contract branch | yes | 全部语义变更 | repair |
| 缺失文件，新建 | current | primary-contract branch | yes | 0 新路径 | preserve |
| Delete + Add 原地重写，维持 add 分类及提醒 | current | primary-contract branch | yes | 0 新路径 | preserve |
| 非文件拒绝；有界 diff 标记；formatter 重算；mixed-hunk 部分失败回执 | current | 原拒绝、表示或诊断路径 | 原契约 | 0 新决策 | preserve |
| 通用逻辑 diff / ACP 逐文件物理 patch | proposed | 同前后像的合同投影；物理表示仅在既有 ACP 解析需要时选用 | 不属于备用成功路径 | 仅投影边界 | repair |

新 alternate success 路径为 0；新增诊断决策占比 0%。

## 12. Workaround Deletion and Replacement

| Existing workaround or duplicate | Why it existed | Why the approved route supersedes it | Delete or collapse location |
| --- | --- | --- | --- |
| oldContent 的 rewrite-only 特判和旧语义注释，EOL 与 paired diff 各自解码 | 只给折叠对显示旧正文 | 用同一已读快照的旧正文同时喂 EOL 与 diff | apply_patch.ts Add 分支替换；删过时注释，保留分组 marker 及提醒。 |
| processHunkGroup 再次识别未折叠的 Delete+Add 和无效 Add 组 | 内部消费方重复处理已由唯一调用者归一的形状 | 上游折叠与校验已经覆盖这两项语义；不变更真实拒绝/折叠路径 | processHunkGroup 直接取首项，删除不可达分支及其注释。 |

## 13. Forward Traceability

| Requirement or invariant | Production path | Planned file/change | Behavioral test |
| --- | --- | --- | --- |
| REQ-01 / INV-01 | Add proposal -> approval diff/resultFiles/Changed | legacy apply_patch.ts 逻辑前像与必要的逐文件审批表示 | §16 BOM/CRLF 格式化覆写验证前后像、计数；原始循环；真实 ACP 探针和 CR 卡片测试。 |
| REQ-02 / INV-02 | FileChange.type -> program operation、M、watcher、TUI title | 同一 Add 分支，按快照状态与折叠边界分类 | 同一覆写用例检查 update；原始循环检查空与缺失、program/M/事件；真实输出加载到 TUI 检查 Patched。 |
| REQ-03 / INV-03 | 既有 write/format/permission/折叠 | 不改消费者或额外文件 | 现有 ApplyPatch 全套、precheck 和 §8；diff 行数检查。 |
| REQ-04 | 工作流和包级验证 | canonical plan、审计记录、仅本任务 commit | §18 命令及 §24 放行；最终交付 SHA 的干净检出运行提交后 HTTP API 与相关基线。 |
| REQ-05 | Git 正常 push -> Preflight | 无生产改动，§18 发布检查 | 核对 push 结果及实际 Preflight 输出，按已本地验收的同一 SHA、base 和平台追踪。 |

## 14. Reverse Traceability

| Proposed production concept | Requirement ID | Evidence | Why existing logic cannot carry it |
| --- | --- | --- | --- |
| 用快照 file 状态取得共享旧正文、EOL | REQ-01 / INV-01 | §8 红绿；Mutation.read 已提供完整字节 | 固定空基线让保留行变新增；旧条件只认 rewrite。复用现成 decode/Bom/EOL/diff 逻辑。 |
| 用已观察到的 file 状态分类单 Add，保留 group.rewrite 的现有分类 | REQ-02, REQ-03 | 旧空文件与缺失文件输出同为 add；pair 已有 add 契约 | 固定 add 无法表达已存在；现有 update 消费者足以承载，无新类型或适配。 |
| 私有 `overwriteSource` 及逐文件物理审批投影 | REQ-01 / INV-01 | 真实 ACP 精确比较来源字节、纯 CR/混合格式转换不适用；实测物理 patch 直传 TUI 会截字 | 逻辑 diff 无法应用于这些原文；同一生产者用已有字段和现成 renderer 交付，不另读盘、不改消费者。 |
| 删除内部重复的折叠/非法组识别 | REQ-03 / INV-03 | 唯一调用点先折叠且校验；R3 已碰原复杂度门槛 | 使用已规范的 group，省去不可达分支，而不是拆方法或加防御代码绕过检查。 |

## 15. File-Level Change Plan

| File | Action | Exact responsibility | Expected line delta |
| --- | --- | --- | --- |
| packages/opencode/src/tool/apply_patch.ts | modify | Add proposal 的逻辑基线、动作、必要的逐文件审批传输；删除内部不可达的 fold/拒绝分支 | 内存候选约 +13/-19，合计小于 40 |
| packages/opencode/test/tool/apply_patch.test.ts | modify | 扩充已有 formatter 单 Add 覆写回归，保留磁盘 CRLF 检查并带 BOM | 约 +15/-6 |
| docs/plans/legacy-add-file-overwrite-diff.md | add | 本任务唯一 canonical plan 与独立审计材料 | 约 420 行 |

## 16. TDD Behavior Slices

| Order | Red behavior | Why baseline code before R1 fails | Minimal green behavior | Regression protected |
| --- | --- | --- | --- | --- |
| 1 | 扩充已有 restores existing CRLF after formatting an add-overwrite。旧 CRLF 内容和拟写首行增加 BOM（`\uFEFF`），磁盘断言恢复 CRLF 且保留显式 BOM。两份文件项均 update、1/1；逐文件审批 patch 保留新旧实字节 BOM/CRLF；完成 patch 与回执保持 LF 的 -old/+formatted 和保留行。 | 固定基线 add、+2/-0、两份 diff 均无旧行，ACP 前像不匹配；R3 有旧行但逐文件审批漏 BOM。 | 保持同一个覆写 proposal，修正逻辑差异和逐文件审批投影，真实 ACP 探针验证可应用。 | CRLF、BOM、真实覆写差异、卡片分类、权限及格式化回执。 |

一次垂直 slice。用户授权自行完整进行；使用既有 legacy execute 回归 seam。使用独立的字面预期，不测内部方法或调用次数。既有 Delete+Add 和无 formatter 的写盘用例不改。TUI 真实标题通过 §8 隔离渲染探针验证，不改 TUI 测试文件。

## 17. Comments

None。删除旧基线和固定 add 的误导性注释；保留仍准确、解释原写盘和 diff 边界的原注释。不新增注释。

## 18. Verification

| Command | Working directory | Evidence produced |
| --- | --- | --- |
| bun test ./test/tool/apply_patch.test.ts --test-name-pattern 'restores existing CRLF after formatting an add-overwrite' | packages/opencode | 先实际 red 再 green；保留明确失败原因。 |
| §8 原始 bun -e 命令（无前缀） | packages/opencode | 实际最终源码对比原始 4 个案例。 |
| §8 真实卡片驱动，无前缀及 `PATCH_ACP=1` 两次 | repo root（Tool 与 Bun 测试分别在 packages/opencode 和 packages/tui） | 真实界面分别显示常规 `Patched single.txt` 和 `Patched cr.txt` 的完整拟写行。 |
| `PATCH_ACP=1` 加 §8 的完整 `bun -e` 命令；另跑 `bun test ./test/acp/permission.test.ts` | packages/opencode | 真实权限入口七例的旧与拟写内容等于磁盘文本；新增 BOM、裸 CR、混合行尾各自单独触发；现有 ACP 消费者回归。 |
| bun test --timeout 30000 ./test/tool/apply_patch.test.ts ./test/patch/patch.test.ts ./test/session/summary-tool-diff.test.ts | packages/opencode | 完成实现后验证 legacy apply/parser/summary，共用消费者回归。 |
| bun typecheck | packages/opencode | 类型检查；修改前已通过。 |
| bun test ./test/tool-apply-patch.test.ts | packages/core | 提交后对照原生 Core 基线。 |
| bun test ./test/cli/tui/apply-patch-files.test.ts ./test/cli/cmd/tui/session-message-render.test.tsx --test-name-pattern 'apply_patch|patch files|patch metadata' | packages/tui | 提交后对照当前工作树既有 TUI 元数据与渲染，保留其它工作。 |
| bun test ./test/permission/precheck.test.ts --test-name-pattern 'structured workspace file deletion|structured workspace updates' | packages/opencode | 提交后确认 add/update 未跨入删除权限政策。 |
| bun run test:httpapi | packages/opencode | 提交后跑 coverage/auth/effect（不跳过）。若合并命令受工具外部时限中断，按 package script/CI 三个 mode 单独调用相同 strict 参数，保留每个结果并调查失败。 |
| git diff --check；git diff --numstat -- packages/opencode/src/tool/apply_patch.ts；git status --short | repo root | 作用域、40 行硬门槛、无无关 staged 改动及提交后身份核对。 |
| git status --short --branch；git log --oneline --left-right HEAD...origin/dev1-smark；git diff --check | repo root 与最终交付 worktree | 先确定仅含本任务的交付提交与 SHA，再启动下述 post-commit 验证与普通 push。 |

交付顺序（不改变阶段 4 的实现审计与提交门禁）：

1. 独立实现审计放行后，仅提交本任务三条路径。确认当前 HEAD 对 `origin/dev1-smark` 可快进且待发送的仅为本任务时，使用该提交作为交付 SHA。若分叉或包含无关本地提交，保留当前分支/索引/工作树，在独立 worktree 从最新 `origin/dev1-smark` 创建 `patch-overwrite`；检查目标相关契约及两份生产/测试目标文件相对固定 HEAD 未漂移，将仅本任务提交用 `git cherry-pick --no-commit <本任务提交>` 应用，再用正常 hook 提交。核对这三条路径的 diff 与审计过的交付内容相同、无无关提交；若语义变化，停下复审。交付 SHA 在此步骤确定。
2. 在最终交付 SHA 的干净检出上运行表中所有 post-commit 项，包括 HTTP API 三个 mode 与 Core/TUI/precheck；重跑该交付树的 legacy 相关测试和 typecheck。记录 SHA、目录和结果，不把其它工作树或近似补丁的测试结果当作交付验收。若 SHA 或集成树更换，重做该步。
3. 完成步骤 2 后，从同一交付 worktree 对选定分支执行一次普通 push（直接交付时 `git push origin HEAD:dev1-smark`；隔离交付时 `git push origin HEAD:patch-overwrite`）。不强推、不绕过 hook。记录本地输出；如果 hook 因启动 Preflight 要求等待，用 hook 给出的 SHA/base/platforms 执行 `bun script/guard/preflight.ts wait --sha <sha> --base <base> --platforms <platforms>` 或追踪同一 GitHub run，区分启动时拒绝、运行结论和目标分支是否已收到。用户授权一次 push，首次 hook 请求等待时跟踪其结果，不另起无关 push。不得声称未到达的分支已发布。

前一轮基线 legacy 76 项、Core 相关 2 项、TUI 相关 4 项、precheck 相关 2 项通过。当前两份 legacy 目标文件及协调器匹配固定 HEAD。已启动的 pre-change HTTP API 命令因外层 120 s 中断在 effect 开头，已完成模式无失败（auth 225/225）；按照后续用户指示实现前不重跑该重型检查。提交后完成三模式；若有红测，最窄重跑并在同配置下对照固定 HEAD（只隔离受影响且失败的基线检查，必要时用独立工作树，保持本工作树原样），不把失败改成跳过或探测通过。无需 regenerate：未变更 protocol 或 Server HttpApi。

## 19. Diff Budget

| Metric | Estimate | Justification |
| --- | --- | --- |
| Files added | 1 | canonical plan |
| Files modified | 2 | 一个生产，一个既有回归测试 |
| Files deleted | 0 | 无 |
| Production lines | 约 32，硬上限 40 | 修正 Add proposal、必要的审批投影及删除已由上游保证的分支 |
| Test lines | 约 21 | 补既有真实覆写用例 |
| Generated lines | 0 | 无 schema 变更 |

## 20. Real Risks and Open Decisions

type 从 add 变为 update 的直接效果包括 watcher change、摘要 M、TUI Patched、Session modified。add/update 本来就共享写盘和 edit 政策，所以无需增加决策或权限门禁。对空文件依据快照状态判断，不依据空字符串或行数。

### Open Decisions Requiring the User

无。

### Follow-up

| Concern | Evidence | Baseline behavior | Raised in round |
| --- | --- | --- | --- |
| 审批等待期间的 legacy 磁盘前像 | file-mutation-coordinator.ts:81-85，Core 有独立锁内前像测试 | legacy 已以预案为基线，提交阶段未刷新；本任务明确使用已有快照，不改协调语义。 | R1 调查 |
| 超出共用 diff 计算预算的重写是否可保留较短一侧 | 实测 2,000 行旧正文 + 1 行拟写，以共用 edit-distance 预算得到计数/哈希标记；实现审计复议 B-02 | 基线短行可见只是把 2,000 行旧正文当空，真实新旧对比遵循已有超限契约。 | R3 实现审计第 1 轮复议 |
| ACP 如何按逻辑行处理物理 patch 超限的纯 CR 文件 | 实测 41,001 字符旧文件基线 ACP 新侧为 81,972 字符；R5 逻辑 patch 721 字符仍随审批发送，物理补丁超过现有上限，仅有摘要标记 | 固定基线将覆写显示为插入，重复旧正文；真实逻辑差异随请求交付，客户端如何展示不在本任务验证范围。 | R5 方案审计复议 B-06 |

### Rejected Speculation

按 diff 内容猜 type 会把已有空文件误当新建；无需新增辨别算法。目录、冲突、权限及错误已经由当前 owning seam 处理，无需下游兜底。

## 21. Audit Contract

按 docs/guides/workflow.md 和 first-principles policy 进行独立 full-scope 审计。以固定 pre-R1 HEAD、原需求与实际证据为准，分别审计 exact revision 与最终实际 diff，聊天与 builder 自述不构成授权。要求 No blocking findings 和 APPROVE 方可转换状态；无 rollback 或可替代主路径。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
| --- | --- | --- | --- |
| R1 | 初版 | 不适用 | 固定基线到目标的完整方案 |
| R2 | §1、§4–5、§7–8、§13、§15–16、§18、§22 | B-01 使用真实工具输出接入 TUI，实测基线 Created、候选 Patched；B-02 持久回归改用原 formatter 覆写用例，实测三份 diff 红→绿；补记 ACP；用户追加一次 push 与 Preflight。 | 生产设计、文件清单和不变量不变；新增两项行为证据和一项交付检查，替换原持久回归 fixture。 |
| R3 | §13、§18、§22 | B-03 按先确定交付 SHA、再在其干净检出上跑所有提交后基线与 HTTP API、最后 push 并跟踪同一 SHA 的顺序执行。记录 hook 可能仅启动 Preflight 后返回等待。 | 仅调整交付验证顺序和证据身份；生产设计、测试、文件清单及固定基线不变。 |
| R4 | §4、§6–7、§9–10、§12–16、§18、§20、§22 | 实现 B-01：只为单 Add 覆写对齐 ACP 首行和 BOM，验证预案与 formatter 两条产物；删除已被上游保证的重复内部识别。B-02 经原 auditor 复议改列 Follow-up。 | 固定基线、三条路径、40 行和无新增注释约束不变；扩充原回归及实跑 ACP，增加单一私有差分新侧标记。 |
| R5 | §6、§8–11、§13–16、§18–19、§22 | B-04：实际验证全物理 diff 会破坏终端呈现，用两个既有字段交付逻辑 diff 和必要时的逐文件物理审批 patch；B-05：把有明确同步点的 ACP 模式纳入原始可运行探针，固定基线与候选均已执行。 | 用 overwriteSource 取代原 diffBom 方案；无 formatter 或消费者改动，文件与预算不变；补 CR/混合行尾和 TUI 验收。 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R1 | yes | B-01, B-02 | ACP 预览消费者；见原文 | BLOCK | ses_dcf00f25effejlXKTen2ZhZPIJ |
| 2 | R2 | yes | B-03 | Preflight 等待退出；见原文 | BLOCK | ses_dcf00f25effejlXKTen2ZhZPIJ |
| 3 | R3 | yes | No blocking findings. | 交付父提交对照；见原文 | APPROVE | ses_dcf00f25effejlXKTen2ZhZPIJ |
| 4 | R4 | yes | B-04, B-05 | 行数估算；见原文 | BLOCK | ses_dcf00f25effejlXKTen2ZhZPIJ |
| 5 | R5 | yes | No blocking findings.（复议） | B-06 改列 Follow-up；见原文 | APPROVE | ses_dcf00f25effejlXKTen2ZhZPIJ |

<details>
<summary>R1 独立方案审计原文</summary>

## Blocking findings

### B-01 覆写卡片的标题没有行为验证

- Violated invariant: REQ-02 / INV-02；单独 `Add File` 覆写已有文件时，卡片应显示 `Patched`。
- Evidence class: contracted
- Producer and execution path: legacy `ApplyPatchTool.execute` → 完成态 `metadata.files` → TUI `ApplyPatch` → `BlockTool` 标题。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:520-557` 发布动作；`packages/tui/src/routes/session/index.tsx:4071-4091,4111-4120` 根据动作生成标题。`packages/tui/test/cli/cmd/tui/session-message-render.test.tsx:634-691` 用手工构造的 `update` 元数据验证正文和折叠，未断言 `Patched`。
- Canonical-plan evidence: §8、§13、§16、§18（`docs/plans/legacy-add-file-overwrite-diff.md:143-164,203-210,227-249`）。
- Responsibility owner: legacy 工具负责发布覆写动作；TUI 负责呈现该动作；计划负责验证两者的接线。
- Concrete behavioral consequence: 即使真实覆写的卡片仍显示 `Created`，计划中的工具断言和 TUI 检查也可以全部通过。
- Pre-R1 baseline behavior on the same path: 单独 `Add File` 覆写发布 `type: "add"`，TUI 显示 `Created`。
- Minimal correction direction: 在现有反馈或渲染验证入口，用真实 legacy 覆写结果检查 `Patched`，并确认固定基线在同一检查中显示 `Created`。

### B-02 格式化后的覆写回执缺少旧正文断言

- Violated invariant: REQ-01 / INV-01；成功回执应比较提案时的真实旧正文与格式化后的最终正文。
- Evidence class: reachable
- Producer and execution path: 单独 `Add File` 覆写 → formatter 修改正文 → `finalContents` → `resultFiles` 重算 → 回执和结果元数据。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:394-410,510-541` 是实际重算路径。已有格式化覆写测试只检查磁盘内容（`packages/opencode/test/tool/apply_patch.test.ts:1068-1083`）；已有 formatter diff 测试使用 `Update File`，只检查新行（同文件 `:452-466`）。
- Canonical-plan evidence: §7、§8、§13、§16（`docs/plans/legacy-add-file-overwrite-diff.md:88,136-141,205-207,227-233`）。原始反馈使用始终返回 `false` 的 formatter fixture（`packages/opencode/test/fixture/edit-feedback.ts:14-19`）。
- Responsibility owner: legacy `ApplyPatchTool` 的 `resultFiles` 投影。
- Concrete behavioral consequence: 即使无格式化的路径已修好，格式化后的回执继续以空旧文本重算，所有计划中的断言也能通过。
- Pre-R1 baseline behavior on the same path: 单独 Add 的 `oldContent` 为 `""`；formatter 改写后，回执含最终新增行，缺少真实删除行。
- Minimal correction direction: 复用现有格式化覆写用例，在保留磁盘断言的同时验证回执包含真实旧行和格式化后的新行。

## Non-blocking findings

- §5 可补记 ACP 权限预览消费者：它把 `metadata.files[].patch` 应用到当前文件内容，再生成预览的前后文本（`packages/opencode/src/acp/permission.ts:183-216`）。这条路径复用同一份提案，修复仍归 legacy 工具所有。

## Follow-up

- 审批等待期间目标可能被其他写入者改动。提案在审批前读取，提交协调器只串行化既有写入、不会刷新前像（`packages/opencode/src/tool/apply_patch.ts:63,338-361`；`packages/opencode/src/tool/file-mutation-coordinator.ts:79-85`）。保留计划 §20 的后续项；本次以提案快照为差分基线。

## Rejected speculation

- 无需从增删行数推断动作。零字节文件仍有 `file` 状态，缺失目标为 `absent`，非文件走现有拒绝路径（`packages/opencode/src/tool/file-mutation-coordinator.ts:32-63`）。

## Requirement and traceability coverage

- §10 的生产改动命中两处首个分歧：Add 提案已持有真实快照，却只给折叠对使用旧正文，并固定输出 `add`（`packages/opencode/src/tool/apply_patch.ts:63-91`）。两项派生值分别对应真实 diff 和覆写分类。
- 缺失目标、Delete + Add、权限动作和写盘格式均可沿现有路径保留。生产改动集中在一个文件，计划遵守 40 行上限和无新增注释约束。
- §18 已列出提交后的三种严格 HTTP API 检查及基线对照。此轮为只读方案审计；未运行测试。

## Primary-path and fallback verdict

保留一条成功主路径：同一快照生成提案，经既有审批、写入和结果投影交付。单 Add 覆写、真实新建和折叠重写是同一契约内的分支；有界 diff 和 formatter 重算沿用现有职责。新增备用成功路径及诊断分支均为零。

## Release verdict

**BLOCK** — `docs/plans/legacy-add-file-overwrite-diff.md`，R1（blob `7fb423b36d3a245becad822e6f1ac656e0753603`）。保留当前生产设计方向，补齐两项行为验证后提交完整复审。

</details>

<details>
<summary>R2 独立方案审计原文</summary>

## Blocking findings

### B-03 分叉交付路径缺少最终提交的本地验证

- Violated invariant: REQ-04；提交后执行 HTTP API 和相关基线检查，验证结果须对应最终交付的代码树。
- Evidence class: reachable
- Producer and execution path: 当前分支与 `origin/dev1-smark` 已分叉 → §18 从远端基线创建独立交付分支 → 移植任务提交 → 普通 push 触发该提交的 Preflight。
- Source evidence: 只读 Git 检查显示本地独有 `b4661269d`，远端跟踪分支独有 `2b906a4c8`、`d906df6dd`，两棵树的 `packages/opencode/src/session/compaction.ts` 和 `prompt.ts` 不同。HTTP API exerciser 实际跑 Session summarize（`packages/opencode/test/server/httpapi-exercise/index.ts:1621-1667`）；Preflight 按待推送 SHA 与比较基准运行（`.husky/pre-push:11-16`、`script/guard/gate.ts:328-351`）。
- Canonical-plan evidence: §18（`docs/plans/legacy-add-file-overwrite-diff.md:292-301`）安排先完成本地 HTTP API 和基线检查；分叉后换成另一棵代码树，只要求复核 diff。
- Responsibility owner: 交付验证流程。
- Concrete behavioral consequence: 本地 HTTP API 全绿和远端 Preflight 全绿可以来自不同代码树。即使任务补丁逐行一致，最终推送树上的 Session HTTP API 仍可能未经过本地验收。
- Pre-R1 baseline behavior on the same path: R1 只在本地提交后验证，未安排把通过结果用于另一棵交付树。
- Round basis (later rounds): introduced by delta
- Minimal correction direction: 先确定最终交付分支和提交，再在同一检出上执行提交后的 HTTP API 与基线检查，并追踪该 SHA 的 Preflight。

## Non-blocking findings

- Preflight 启动时 hook 会返回非零并提示等待。记录该次运行的 SHA、比较基准和最终结论，可区分「已启动、待结果」与测试失败（`script/guard/preflight.ts:176-195`、`script/guard/gate.ts:471-480`）。

## Follow-up

- 审批期间的并发写入仍沿用提案时快照；提交协调器保持现有语义（`packages/opencode/src/tool/file-mutation-coordinator.ts:79-85`）。

## Rejected speculation

- 无需增加 renderer 特判、二次读盘或权限分支。已有 `file` / `absent` 状态足以分类，既有 TUI 标题逻辑可直接消费 `update`。

## Requirement and traceability coverage

- **B-01 已解决。** R2 的隔离探针把真实工具结果送入现有 TUI 渲染入口，直接断言 `Patched single.txt`；固定基线的 `Created` 会使同一断言失败（`docs/plans/legacy-add-file-overwrite-diff.md:163-171,183-216`）。
- **B-02 已解决。** R2 复用现有 CRLF formatter 覆写用例，分别验证审批的旧→拟写差异和回执的旧→格式化结果，并保留落盘断言（`docs/plans/legacy-add-file-overwrite-diff.md:265-279`）。
- 生产设计、文件预算和 Delete + Add 的保留决定与 R1 相同。两项新增验证直接覆盖原需求，无需增加生产逻辑。此轮复核了源码、验证入口与 Git 历史，未执行测试或推送。

## Primary-path and fallback verdict

仍由 legacy Add 提案从同一快照派生真实旧正文和覆写动作，再经现有审批、写盘、格式化及结果投影交付。真实新建和 Delete + Add 保持原路径；新增备用成功路径和诊断分支均为零。

## Release verdict

**BLOCK** — `docs/plans/legacy-add-file-overwrite-diff.md`，R2（blob `474d74702342dba3ed47f0a9e1f4932a0b9b6c68`）。R1 两项阻塞均已关闭；本轮只剩最终交付提交与本地验证的对应关系需要修正。

</details>

<details>
<summary>R3 独立方案审计原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

- 若最终交付树出现红测，保留与固定 pre-R1 基线的对照，并用交付提交的直接父提交复跑同一失败用例，便于判断失败来自任务补丁还是远端基线变化。

## Follow-up

- 审批等待期间，其他写入者可能改动目标文件。本次仍以提案时的快照为差分基线，保留现有提交协调语义（`packages/opencode/src/tool/file-mutation-coordinator.ts:79-85`）。

## Rejected speculation

- 零字节文件与缺失目标已有独立快照状态。无需从差分内容推断动作，也无需增加二次读盘、权限分支或 TUI 特判。

## Requirement and traceability coverage

- **B-01、B-02 保持关闭。** 真实工具结果进入现有 TUI 入口，直接验证 `Patched`；已有 CRLF 格式化覆写用例验证审批的旧→拟写差异与回执的旧→最终差异，并保留落盘检查（`docs/plans/legacy-add-file-overwrite-diff.md:163-216,265-279`）。
- **B-03 已关闭。** R3 先确定最终交付 SHA，再在该提交的干净检出运行本地 HTTP API 和基线检查，最后跟踪同一 SHA、比较基准和平台的 Preflight。分叉时保留原工作树；若 hook 仅启动 Preflight，则单独记录等待结果和目标分支是否收到提交（同文件 `:299-305`）。
- 生产方案仍只改一个文件，增删合计不超过 40 行，不新增注释，保留 Delete + Add 的现有行为。本轮为方案审计，未运行测试或推送。

## Primary-path and fallback verdict

修复落在 legacy Add 提案首次选错旧正文和动作的位置。真实旧正文与覆写分类来自同一份快照，继续沿现有审批、写盘、格式化和结果投影交付。无新增备用成功路径或诊断分支。

## Release verdict

**APPROVE** — 仅适用于 `docs/plans/legacy-add-file-overwrite-diff.md` R3（blob `6afe7676cb463e5d0476c44a8a13c26e59bcd5ed`）。实际实现仍须通过独立实现审计。

</details>

<details>
<summary>R4 独立方案审计原文</summary>

## Blocking findings

### B-04 恢复 BOM 后，纯 CR 文件的 ACP 预览仍会丢失

- Violated invariant: REQ-01 / INV-01；预算内覆写应提供真实旧→新权限预览。R4 明确将含 BOM 的旧文件纳入此约定。
- Evidence class: reachable
- Producer and execution path: 对已有 `"\uFEFFbefore\rkeep\r"` 文件执行单独 `Add File` → 提案保留 BOM，但将行尾归一成 LF → ACP 读取磁盘原文并应用 patch。
- Source evidence: `packages/opencode/test/tool/apply_patch.test.ts:1400-1414` 确认 legacy 支持纯 CR 文件；`packages/core/src/util/line-ending.ts:1-12` 将纯 CR 归一为 LF；`packages/opencode/src/acp/permission.ts:196-216` 用原文应用 patch。jsdiff 只自动转换 LF/CRLF，随后按 `\n` 拆分原文并精确匹配删除行（`node_modules/diff/libesm/util/string.js:92-103`、`node_modules/diff/libesm/patch/apply.js:43-53,119-129`）。
- Canonical-plan evidence: §6–7、§9–10（`docs/plans/legacy-add-file-overwrite-diff.md:82-97,222-234`）。计划保留 LF 归一化，ACP 探针只覆盖 LF 输入。
- Responsibility owner: legacy 覆写提案与 ACP 权限适配器之间的 patch 前像契约。
- Concrete behavioral consequence: 对两行纯 CR 原文，ACP 仍找不到 patch 中的删除行，审批请求会省略该文件的结构化差异块。修复 BOM 本身无法恢复这一预览。
- Pre-R1 baseline behavior on the same path: 空旧基线生成纯插入 hunk，ACP 能显示拟写内容，但错误地把旧正文也留在预览的新侧。
- Round basis (later rounds): strict class
- Minimal correction direction: 让预算内覆写提案与 ACP 使用一致的行尾表示，并通过真实审批入口验证已有纯 CR 支持域；保留现有写盘规则和一文件预算。

### B-05 新增 ACP 验收探针无法从规范方案复跑

- Violated invariant: §18 要求复跑真实 ACP 审批入口，验证保留和移除 BOM 两个案例；方案阶段必须记录可执行的验证命令。
- Evidence class: contracted
- Producer and execution path: `Tool.execute` 的 `ctx.ask` → `ACPPermission.Handler.handle` → `requestPermission` 捕获前后文本 → 工具继续写盘。
- Source evidence: `packages/opencode/src/acp/permission.ts:37-49,61-70` 显示 `handle` 只入队，不返回完成信号；既有测试显式等待审批回执（`packages/opencode/test/acp/permission.test.ts:245-293`）。方案阶段的实验须记录命令、结果及覆盖范围（`.opencode/policy/first-principles-engineering.md:236-245`）。
- Canonical-plan evidence: §9 描述装配与结果，§18 要求复跑该 `bun -e` 探针（`docs/plans/legacy-add-file-overwrite-diff.md:222,300`）；实际脚本、稳定工件路径及写盘前的同步点均未给出。
- Responsibility owner: 本任务的 ACP 行为验证。
- Concrete behavioral consequence: 独立复核无法按计划重放该验收，也无法确认探针读取的是写盘前的旧文件。现有 ACP 套件用预制 patch，不能替代这条真实生产链检查。
- Pre-R1 baseline behavior on the same path: 旧文件被当作空文本生成纯插入 patch；真实 ACP 探针应检出预览的新侧仍含旧正文。
- Round basis (later rounds): introduced by delta
- Minimal correction direction: 在规范方案中给出可直接运行的探针或稳定工件路径，明确等待 ACP 捕获预览后才让工具继续写盘。

## Non-blocking findings

- §19 的行数估算仍沿用 R3，建议与 §15 同步。实际 R4 补丁仍须按一个生产文件、增删合计最多 40 行验收。

## Follow-up

- 保留审批等待期间的并发前像问题。
- 超限时是否展示较短的拟写侧，仍由共用差分表示另行评估。本次保留现有预算与标记契约。

## Rejected speculation

- 删除消费端的重复折叠和 Add 冲突检查有可达性依据：唯一调用点先折叠同路径 Delete + Add，再拒绝冲突组（`packages/opencode/src/tool/apply_patch.ts:177-188,264-293`）。无需保留第二套识别，也无需新增防御分支。

## Requirement and traceability coverage

- R4 保留真实旧正文、覆写分类、`Patched` 卡片、格式化后回执和 Delete + Add 的既有路径。显式保留 BOM 的格式化用例仍能在固定基线上因旧正文缺失而变红。
- R3 的交付约束保持有效：先固定交付 SHA，再运行提交后 HTTP API 和基线检查，最后追踪同一 SHA 的 Preflight（`docs/plans/legacy-add-file-overwrite-diff.md:310-314`）。
- 本轮审计对象是 R4 方案；工作树中的实现仍是 R3 的生产 `+4/-12` diff。只读核对了源码和 Git diff，未运行探针或测试。

## Primary-path and fallback verdict

仍由同一份快照经提案、审批、写盘和结果投影交付。R4 沿用既有差分渲染器，新增备用成功路径和诊断分支均为零。剩余问题集中在这条主路径的 ACP 前像表示和可复跑验证。

## Release verdict

**BLOCK** — `docs/plans/legacy-add-file-overwrite-diff.md` R4（blob `104197dc22e99c5fd4963157cadab75900912cf2`）。修正预算内纯 CR 覆写的 ACP 预览，并补齐可运行的探针后，再提交全范围复审。

</details>

<details>
<summary>R5 独立方案审计原文</summary>

## Blocking findings

### B-06 逐文件物理投影让预算内的小改动失去 ACP 预览

- Violated invariant: REQ-01 / INV-01；预算内的单独 `Add File` 覆写应提供真实旧→新权限预览。
- Evidence class: reachable
- Producer and execution path: 用 `Add File` 覆写一个含 BOM、约 41,000 字符的纯 CR 文件，例如 1,000 行各 40 字符，只替换中间一行。逻辑 diff 只有一行变更；R5 另用原始 CR 文本生成 `metadata.files[].patch`，jsdiff 将整个文件视为一行，物理 patch 因此包含两份全文。
- Source evidence: `node_modules/diff/libesm/diff/line.js:44-63` 只按 LF/CRLF 分行；`packages/core/src/tool/file-diff.ts:11-15,88-103,128-145` 对超过 64 Ki 字符的产物返回摘要标记；`packages/opencode/src/acp/permission.ts:183-216` 优先使用逐文件 patch，应用失败就省略差异块。
- Canonical-plan evidence: §10、§11、§13（`docs/plans/legacy-add-file-overwrite-diff.md:258-274,285-293`）。§8 的纯 CR 探针只覆盖短文件（同文件 `:137-142`）。
- Responsibility owner: legacy 覆写提案与 ACP 之间的差异表示契约。
- Concrete behavioral consequence: 同一提案在 TUI 显示完整的小改动，在 ACP 却没有差异块。触发省略的是第二份物理表示的大小，真实逻辑差异仍在预算内。
- Pre-R1 baseline behavior on the same path: 空旧基线生成约 41,000 字符的纯插入 patch。ACP 的新侧错误地保留旧正文，但仍显示完整拟写内容。
- Round basis (later rounds): introduced by delta
- Minimal correction direction: 在现有预览链上让 ACP 的前像匹配沿用逻辑行边界，保留共用预算，并用逻辑 diff 在预算内、物理投影超限的纯 CR 覆写验证结果。

## Non-blocking findings

无。

## Follow-up

- 审批等待期间的并发写入仍沿用提案快照。
- 真实**逻辑差异本身超限**时是否展示较短一侧，仍归共用差异表示维护者处理。B-06 的逻辑差异在预算内，属于 R5 新投影引入的问题。

## Rejected speculation

- 无需提高字符上限、绕开有界渲染器或新增失败后重试。纯 CR 已在 legacy 支持域内，问题出在同一前像采用了两套分行语义。

## Requirement and traceability coverage

- **B-05 已关闭。** §8 给出可运行的 ACP 探针，并在 `ctx.ask` 中等待 `requestPermission` 捕获前后文本后才允许写盘（`docs/plans/legacy-add-file-overwrite-diff.md:149-193`）。
- R5 针对 B-04 的小文件夹具补齐了 BOM、纯 CR、CRLF 和混合行尾覆盖；B-06 揭示新投影仍无法覆盖逻辑差异在预算内的纯 CR 路径。
- 覆写分类、`Patched` 卡片、格式化回执、Delete + Add 保留规则及交付 SHA 验证顺序维持原范围。本轮只读核对方案、源码和 Git diff，未运行测试。

## Primary-path and fallback verdict

提案、审批、写盘与回执仍走同一条执行路径，未新增失败后的备用成功路径。R5 的逐文件物理投影会对同一提案产生独立的超限结果，尚不能作为完整的 ACP 验收路径。

## Release verdict

**BLOCK** — `docs/plans/legacy-add-file-overwrite-diff.md` R5（blob `044d6d30e54486251c08ad4f29ceefee192dcffc`）。剩余阻塞为 B-06。

</details>

<details>
<summary>R5 独立方案审计复议原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

无。

## Follow-up

- **B-06 改列 Follow-up。** 纯 CR 大文件的 ACP 结构化预览仍会缺失。固定基线虽然有差异块，却把覆写显示成插入，并在新侧保留整份旧正文。R5 省略这个不可应用的结构化块，同时仍通过审批请求的 `rawInput.diff` 交付真实逻辑差异；这只证明差异已随请求发送，界面是否展示由客户端决定（`packages/opencode/src/acp/permission.ts:118-136,183-216`，`packages/opencode/src/acp/tool.ts:124-136,272-276`）。
- 原需求要求真实覆写差异，没有规定 ACP 必须对物理产物超限的差异生成结构化前后文本。ACP 当前按 LF 匹配，纯 CR 文件在这里是一整行；物理替换需要携带两份全文，超过现有 64 Ki 字符上限（`node_modules/diff/libesm/patch/apply.js:43-53,119-129`，`packages/core/src/tool/file-diff.ts:14-15,135-145`）。在一文件授权和现有上限内，未找到能仅靠 legacy 生产者生成可应用物理 patch 的纠正路径。让 ACP 按逻辑行重建预览，留作该适配器的后续工作。
- 审批等待期间的并发前像仍沿用提案快照，保持原有提交语义。

## Rejected speculation

- 结构化差异块的有无不改变 `edit` 权限路径或预检分级；现有结构化文件预检只为 `delete` 提升等级（`packages/core/src/permission/precheck.ts:486-505`）。无需放宽权限、提高预算或加入失败重试。

## Requirement and traceability coverage

- R5 保留真实旧正文、`Patched` 卡片、格式化回执及 Delete + Add 基线行为。真实 ACP 探针有可复跑命令，并在捕获审批内容前阻止工具写盘；B-04 的预算内纯 CR 用例和 B-05 的复跑性均有验证入口（`docs/plans/legacy-add-file-overwrite-diff.md:137-193,258-264,324-331`）。
- 一文件、40 行及无新增注释约束不变。提交后 HTTP API、基线检查和 Preflight 仍按同一交付 SHA 核对。本轮复核了源码和计划，未独立运行探针。

## Primary-path and fallback verdict

逻辑差异和 ACP 逐文件 patch 使用同一提案快照、拟写内容和有界渲染器。两者是现有消费者的表示差异；审批、写盘、格式化和回执仍走同一条执行路径，无新增备用成功路径。

## Release verdict

**APPROVE** — B-06 复议后的最终方案结论，仅适用于 `docs/plans/legacy-add-file-overwrite-diff.md` R5（blob `044d6d30e54486251c08ad4f29ceefee192dcffc`）。实际 diff 仍须通过独立实现审计。

</details>

## 23. Implementation Evidence

### Actual Files and Diff

- `packages/opencode/src/tool/apply_patch.ts`：+20/-20，生产文件 1 个，合计 40 行；无新注释。真实覆写设置 `update`，去 BOM 旧正文驱动逻辑 diff；必要时用同一快照的物理旧正文和拟写字节生成 ACP 逐文件审批 patch。缺失和折叠 Add 保留原行为，删除把审批及结果误称同一投影的过时注释。
- `packages/opencode/test/tool/apply_patch.test.ts`：+18/-5，仅扩充已有 CRLF formatter 覆写测试，分别观察逐文件物理预览、最终逻辑文件项、回执及含 BOM 的落盘 CRLF。
- 本 canonical plan 记录批准和验证。其它工作树内容排除。生产输出/schema 身份不变，仅改已有字段值。
- 直接解码统一快照（absent 已保证空字节）；删除由唯一调用点预先折叠和校验的内部重复分支。机械检查无错误；`defensive-check` 有一条提示，对应 `overwriteSource !== undefined`，该属性在非覆写分支确实缺失，而已有空文件覆写时是 `""`，故需要保留此区分。

### Red-Green Test Evidence

- `packages/opencode`：`bun test ./test/tool/apply_patch.test.ts --test-name-pattern 'restores existing CRLF after formatting an add-overwrite'`。补断言后、生产文件仍与固定基线一致时：0 pass、1 fail，磁盘断言先通过，审批报告 `type: add`、2/0、`+new` 和 `+content`，缺 `-old`。最小修复后：1 pass、4 断言、0 fail，证明预览与 formatter 后回执各自按正确基线渲染。
- R5 继续同一 slice：同一命令显式带 BOM 后、换入最终源码之前 0 pass、1 fail；磁盘断言仍先通过，审批 patch 丢 BOM 和 CRLF。最终源码 1 pass、0 fail、4 个断言，分别通过含 BOM 的预案、磁盘 CRLF/BOM、去 BOM 的完成差异和回执。固定 HEAD 的可重放 ACP 模式也退出 1，七例物理写入正确但预览内容错误。

### Verification Commands and Results

- `packages/opencode`：`bun test --timeout 30000 ./test/tool/apply_patch.test.ts ./test/patch/patch.test.ts ./test/session/summary-tool-diff.test.ts ./test/acp/permission.test.ts`，148 pass、0 fail。
- `packages/opencode`：`bun typecheck` 通过。
- 仓库根：`git diff --check -- packages/opencode/src/tool/apply_patch.ts packages/opencode/test/tool/apply_patch.test.ts` 通过；同两路径相对固定 HEAD 的 `git diff --numstat` 为 20/20 和 18/5。

### Original Feedback-Loop Result

- §8 原始模式，`packages/opencode`，最终真实源码退出 0：single 的权限/结果/程序值都是 update，+1/-1，旧行可见，保留行未新增，`M`、watcher `change` 及 CRLF 正确；missing 为 add，empty 为 update，pair 继续 add、+1/-1。
- §8 `PATCH_ACP=1`，`packages/opencode`，最终真实源码退出 0：七例真实 ACP 预览和磁盘内容全部正确。无模块覆盖。为核对 B-07，分别在内存移除“新 BOM”“裸 CR”“混合行尾”对应选择，各次仅对应的无旧 BOM 用例变红，均退出 1；无生产测试改动，固定 HEAD 的同套用例也均变红。
- §8 的真实卡片驱动，从仓库根启动，子进程在两个包执行。喂入最终工具的真实 metadata，常规 `Patched single.txt`、`PATCH_ACP=1` 下 `Patched cr.txt` 与完整 `replacement` 均通过，两次各 1 pass、0 fail。

### Actual Secondary and Replacement Path Inventory

- `file` 单 Add：同一 proposal/审批/提交链；有明确不可互用的消费者表示时，精准逐文件 ACP patch 使用同一 proposal 报告物理前后像，TUI 和回执继续显示逻辑差异。没有发生失败后切换执行路径。
- `absent` 与折叠 `Delete + Add`：既有支持域分支。非文件拒绝、diff 限额、formatter 重算与部分失败回执沿用，未增加任何诊断或备用成功路径（0%）。去掉 `rewrite` 专属的旧内容选择，不移除折叠 marker 或提醒。

### Remaining Unverified Items

- §18 明确要求在最终交付 SHA 确立后才运行的 HTTP API、提交后基线和 Preflight，等待提交及分支选择；这些结果不用于替代本轮实现审计。§20 的审批期间前像与超限表示均为 Follow-up。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | R3 | yes | B-01, B-02 | 无。 | BLOCK | ses_dcef1093ffferOiFokr3oVGHbo |
| 2 | R5 | yes | B-07 | 旧注释；见原文 | BLOCK | ses_dcef1093ffferOiFokr3oVGHbo |
| 3 | R5 | yes | No blocking findings. | 无。 | APPROVE | ses_dcef1093ffferOiFokr3oVGHbo |

<details>
<summary>R5 独立实现审计第 3 轮原文</summary>

## Blocking findings

No blocking findings.

## Non-blocking findings

无。上一轮指出的过时注释已删除。

## Follow-up

- **B-02、方案审计 B-06 维持 Follow-up。** 逻辑差异超出共用预算时，继续使用既有摘要标记；大纯 CR 文件的物理 patch 超限时，ACP 仍收到逻辑差异的 `rawInput.diff`，客户端如何展示留待后续。
- 审批等待期间仍以提案快照为准，提交协调语义与基线一致。

## Rejected speculation

无需新增重复校验或备用 diff。入口已在生成提案前折叠 `Delete + Add` 并拒绝冲突组；文件存在性由快照状态判定，不依赖正文是否为空（`packages/opencode/src/tool/apply_patch.ts:178-191,263-294`）。

## Requirement and traceability coverage

- **B-07 已关闭。** 修订后的 ACP 探针使用无 BOM 的旧文件，分别验证新增 BOM、纯 CR 和混合行尾。探针等待 ACP 捕获预览后才继续写盘，并分别核对预览的旧正文、拟写正文和实际落盘内容。§23 记录了固定基线失败、最终实现七例通过，以及逐一移除选择条件时只有对应案例失败（`docs/plans/legacy-add-file-overwrite-diff.md:137-194,695-708`）。
- **B-01 保持关闭。** 预算内带 BOM 的覆写使用与磁盘原文匹配的逐文件审批 patch；完成卡片和格式化后的回执继续使用逻辑差异。已有文件的单独 Add 显示 `Patched`，真正新建和 `Delete + Add` 保持原有分类（`packages/opencode/src/tool/apply_patch.ts:61-84,317-345,510-529`；`packages/tui/src/routes/session/index.tsx:4071-4077`）。
- 相对上一轮，生产 diff 只多删除一条过时注释，持久测试未变。探针补齐的是 R5 已有验收范围，生产行为不变。

## Primary-path and fallback verdict

同一快照驱动提案、审批、写盘与回执。逻辑 diff 和必要的物理审批 patch 共用前后像与有界渲染器，按输入表示选择。新增备用成功路径和诊断分支均为零。

## Code quality verdict

生产改动为 **1 个文件，增加 20 行、删除 20 行**，符合 40 行上限，无新增注释、依赖或公开接口。独立复核了实际 diff，`git diff --check` 通过。§23 记录了 148 项测试通过、类型检查通过和真实探针结果；本轮未独立重跑这些命令。

## Release verdict

**APPROVE** — 仅适用于计划 R5（`3996a031fcd5d323e9c438ff19afac22b4d1fcff`）及本轮实际生产和测试 diff（`341eee4e7` / `733e982df`）。实现审计可进入提交门禁；最终交付 SHA 的提交后 HTTP API、基线检查和 Preflight 仍待执行。

</details>

<details>
<summary>R5 独立实现审计第 2 轮原文</summary>

## Blocking findings

### B-07 ACP 探针无法验证 R5 新增的三种表示选择

- Violated invariant: REQ-01 / INV-01，以及 §13 对真实 ACP 审批入口的行为验证要求。
- Evidence class: observed
- Producer and execution path: 单独 `Add File` 覆写已有文件 → legacy 工具选择逐文件审批 patch → ACP 把 patch 应用到磁盘旧正文，生成预览。R5 新增了针对裸 CR、混合 LF/CRLF，以及给原本无 BOM 的文件写入 BOM 的选择条件。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:319-332` 先判断旧正文是否带 BOM，再判断其余条件。持久回归的旧文件也带 BOM（`packages/opencode/test/tool/apply_patch.test.ts:1068-1095`）。现有 ACP 套件使用预先生成的 patch，不经过 legacy 提案选择（`packages/opencode/test/acp/permission.test.ts:245-293`）。
- Canonical-plan evidence: §6、§8、§10、§13（`docs/plans/legacy-add-file-overwrite-diff.md:80-95,137-142,258-264,285-291`）。六例探针中的纯 CR、混合行尾及所有拟写带 BOM 的案例，旧文件都带 BOM。
- Responsibility owner: legacy 覆写提案的审批投影，以及 §8 中连接真实工具与 ACP 的验收探针。
- Concrete behavioral consequence: 即使删除上述三项选择条件，现有探针与持久回归仍能通过，因为旧 BOM 已经选中了物理 patch。届时，无 BOM 的纯 CR 或混合行尾文件可能丢失 ACP 差异块；无 BOM 文件新增 BOM 时，ACP 预览会漏掉拟写的 BOM。
- Pre-R1 baseline behavior on the same path: 基线把真实旧文件当作空文本，生成纯插入 patch；ACP 新侧错误地保留旧正文，无法准确预览覆写。
- Round basis (later rounds): introduced by delta
- Minimal correction direction: 调整现有 ACP 探针的夹具，用无 BOM 的旧文件分别验证纯 CR、混合行尾及新增 BOM，并复跑固定基线与实际实现；无需增加生产逻辑。

## Non-blocking findings

`packages/opencode/src/tool/apply_patch.ts:316` 的旧注释仍称这组元数据同时用于审批和结果。R5 将必要的物理 patch 限定在审批投影，完成态另行生成（同文件 `:511-530`）。

## Follow-up

- **B-02、方案审计 B-06 保持 Follow-up。** 前者是实际差异超出共用计算预算；后者是大纯 CR 文件的物理 patch 超出字符预算。R5 仍把逻辑差异随审批请求发送，但 ACP 客户端如何展示 `rawInput.diff` 尚未验证。
- 审批期间的并发前像仍按提案快照处理，与基线相同。

## Rejected speculation

删除内部重复的折叠和冲突检查不会打开新成功路径。唯一调用点先折叠 `Delete + Add`，再由 `validateOwnership` 拒绝冲突组（`packages/opencode/src/tool/apply_patch.ts:178-191,263-294`）。

## Requirement and traceability coverage

R5 的实际 diff 与批准路线一致：从同一快照取真实旧正文，已有文件的单独 Add 发布 `update`，既有 TUI 显示 `Patched`；新建、`Delete + Add`、格式化后回执和写盘规则保持原契约。**R3 的 B-01 已修复**：小型带 BOM 的旧文件现在使用能匹配磁盘原文的逐文件 patch。R5 扩展的表示选择只剩 B-07 的验收缺口。

## Primary-path and fallback verdict

提案、审批、写盘及结果投影仍走同一条路径。逻辑 diff 与必要的物理审批 patch 共用同一前像、拟写内容和有界渲染器；按输入表示选择，没有失败后重试或备用成功路径。

## Code quality verdict

相对固定基线，生产改动为 **1 个文件、增删合计 39 行**，无新增注释、公开接口或依赖。`git diff --check` 通过。§23 记录了 148 项测试、类型检查和探针结果；本轮未独立重跑。提交后 HTTP API、基线检查与 Preflight 仍待最终交付 SHA 确定后执行。

## Release verdict

**BLOCK** — 适用于 R5 和本轮实际 diff。补齐 B-07 的行为验证并通过全范围复审后，再进入提交门禁。

</details>

<details>
<summary>R3 独立实现审计第 1 轮原文</summary>

## Blocking findings

### B-01 带 BOM 的文件覆写后，ACP 权限窗口丢失差异预览

- Violated invariant: REQ-01 / INV-01。单独 `Add File` 覆写已有文件时，权限预览应显示真实的旧→新差异。
- Evidence class: reachable
- Producer and execution path: 对内容为 `"\uFEFFbefore\n"` 的文件执行 `Add File`，拟写 `"after\n"`；`ApplyPatchTool` 把去掉 BOM 的旧正文生成的 patch 交给 `ctx.ask("edit")`。ACP 收到审批事件后，读取仍带 BOM 的磁盘文本，并用它应用该 patch。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:63-82,315-339`；`packages/opencode/src/util/bom.ts:7-10`；`packages/opencode/src/acp/permission.ts:118-136,183-216`；`packages/opencode/src/util/filesystem.ts:40-42`。`diff` 默认精确比较删除行（`node_modules/diff/libesm/patch/apply.js:53,120-129,178-200`）。已有 ACP 测试要求这条接线发送逐文件 diff 块（`packages/opencode/test/acp/permission.test.ts:245-293`）。
- Canonical-plan evidence: §5、§7、§10（`docs/plans/legacy-add-file-overwrite-diff.md:74-76,90-96,227-229`）。
- Responsibility owner: legacy `ApplyPatchTool` 生成审批 patch，ACP 权限适配器负责从该 patch 重建预览；两者的前像表示必须一致。
- Concrete behavioral consequence: patch 要求删除 `before`，磁盘上的行是 `\uFEFFbefore`。匹配失败后 ACP 仍发送审批请求，但省略该文件的结构化差异块。落盘和 TUI 标题测试可以同时通过。
- Pre-R1 baseline behavior on the same path: 空旧基线生成纯插入 hunk，无需匹配 BOM 行。ACP 会显示拟写行，但错误地把旧行也留在预览的新正文中。
- Minimal correction direction: 对齐覆写 patch 和 ACP 预览所用的前像表示，保留既有写盘 BOM 规则，并通过实际审批入口验证。

### B-02 旧文件跨过差异预算时，原本可见的短拟写正文也被省略

- Violated invariant: REQ-01 / INV-01。覆写修复应让权限预览和工具回执更准确，同时保留原本可审阅的拟写内容。
- Evidence class: reachable
- Producer and execution path: 用单独 `Add File` 把含 2,000 行 `"old\n"` 的普通文本文件替换为一行 `"replacement\n"`。真实旧正文进入共用 diff 渲染器，编辑距离下界为 2,001，超过 2,000 行预算；预案、权限预览以及未格式化的结果都使用同一个重写标记。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:63-80,302-305,315-339,499-533`；`packages/core/src/tool/file-diff.ts:11-15,88-103,106-145`；`packages/tui/src/routes/session/permission.tsx:29-35,47-79`。
- Canonical-plan evidence: §2、§7、§11、§13（`docs/plans/legacy-add-file-overwrite-diff.md:37-39,90-96,231-240,248-254`）。共用预算保持原值，但真实旧正文让此路径首次进入只含计数和哈希的表示。
- Responsibility owner: legacy `ApplyPatchTool` 的覆写提案与共用有界 diff 接口。
- Concrete behavioral consequence: TUI 权限预览和工具回执都失去整行 `replacement`。旧侧超限时，审批者连原本能完整看到的短拟写内容也看不到。
- Pre-R1 baseline behavior on the same path: 空旧基线漏掉 2,000 行删除，但生成正常的 `+replacement` hunk，权限预览和 `Changed` 回执均可看到完整拟写行。
- Minimal correction direction: 保留现有输出上限，在同一有界覆写表示中保留可容纳的拟写正文，并用旧侧跨预算的用例验证。

## Non-blocking findings

无。

## Follow-up

审批等待期间，其他写入者仍可能改变磁盘前像。提交协调器在审批后对既有写入串行化，基线和当前实现都以提案快照为准（`packages/opencode/src/tool/file-mutation-coordinator.ts:79-85`）。本次保持该语义。

## Rejected speculation

零字节文件仍是 `file`，缺失目标是 `absent`；缺失快照按契约提供空字节。直接解码快照不会混淆两者，无需二次读盘、补空值分支或从 diff 统计推断动作（`packages/opencode/src/tool/file-mutation-coordinator.ts:32-70`）。

## Requirement and traceability coverage

- 修复命中原始分歧：legacy Add 提案已经持有旧快照，但基线只给 `Delete + Add` 折叠对使用真实旧正文，并固定发布 `add`。当前实现在同一处派生旧正文和覆写动作；正常文本经既有投影进入权限预览、回执和 `Patched` 卡片（`packages/opencode/src/tool/apply_patch.ts:63-84,502-549`；`packages/tui/src/routes/session/index.tsx:4061-4077`）。
- CRLF 回归保留落盘断言，并分别检查审批的旧→拟写差异和格式化后的旧→最终差异。固定基线会在动作、行数和旧行断言上失败（`packages/opencode/test/tool/apply_patch.test.ts:1068-1095`）。该用例未覆盖上述两条退化路径。
- R3 的 Revision Delta 调整了交付验证顺序：先确定最终 SHA，再验证该检出，之后追踪对应的 Preflight。当前仍处于实现审计；提交后 HTTP API、基线检查及 Preflight 尚待该阶段执行（`docs/plans/legacy-add-file-overwrite-diff.md:299-305,523-525`）。

## Primary-path and fallback verdict

仍是同一条提案→审批→写盘→结果投影路径。现有文件覆写、真正创建和 `Delete + Add` 折叠保持各自的契约分支；格式化后沿同一旧基线重算。新增备用成功路径和诊断决策均为零。两项阻塞都出现在既有消费者读取新提案的环节。

## Code quality verdict

相对固定基线，生产改动为 **1 个文件、增删合计 16 行**，无新增注释、依赖或公开接口。`git diff --check` 通过。§23 记录了红绿回归、相关测试、类型检查和卡片探针结果；本轮用源码和只读 Git 检查复核，未独立重跑测试。

## Release verdict

**BLOCK** — 适用于 `docs/plans/legacy-add-file-overwrite-diff.md` R3 和本轮实际 diff。修正两处权限预览退化并完成全范围复审后，再进入提交门禁。

</details>

<details>
<summary>R3 独立实现审计第 1 轮复议原文</summary>

## Blocking findings

### B-01 带 BOM 的覆写丢失 ACP 权限预览：维持阻塞

- Violated invariant: REQ-01 / INV-01。预算内的单独 `Add File` 覆写应在权限预览中显示真实的旧→新差异。
- Evidence class: reachable
- Producer and execution path: 覆写 `"\uFEFFbefore\n"` 为 `"after\n"` 时，legacy 工具用去掉 BOM 的旧正文生成 `-before`。ACP 在审批前读取仍带 BOM 的磁盘正文，并把该 patch 应用到原文。
- Source evidence: `packages/opencode/src/tool/apply_patch.ts:63-82,315-339`；`packages/opencode/src/util/bom.ts:7-10`；`packages/opencode/src/util/filesystem.ts:40-42`；`packages/opencode/src/acp/permission.ts:118-136,183-216`；`node_modules/diff/libesm/patch/apply.js:120-129,178-200`。
- Canonical-plan evidence: §5、§7、§10（`docs/plans/legacy-add-file-overwrite-diff.md:74-76,90-96,227-229`）。
- Responsibility owner: legacy 工具生成审批 patch，ACP 适配器重建预览；两端须对齐前像表示。
- Concrete behavioral consequence: `-before` 匹配不到带 BOM 的首行，ACP 仍发出审批请求，却省略该文件的结构化差异块。这条差异在预算内，未触发有界标记。
- Pre-R1 baseline behavior on the same path: 空旧基线生成纯插入 hunk，ACP 会显示拟写行，但也错误地把旧行留在预览的新正文中。
- Round basis (later rounds): unresolved prior
- Minimal correction direction: 对齐预算内覆写 patch 与 ACP 使用的前像表示，保留既有写盘 BOM 规则，并在实际审批入口验证。

## Non-blocking findings

无。

## Follow-up

- **B-02 改列 Follow-up。** 短拟写行确实从预览和回执中省略了。固定基线之所以能显示 `+replacement`，是因为它把 2,000 行旧正文当成空文本；真实前后像的编辑距离为 2,001，超过现有 2,000 行计算预算。共用契约明确规定这种重写输出计数和哈希标记，原需求及 R3 均未要求在标记中额外内联拟写正文（`packages/core/src/tool/file-diff.ts:11-15,88-145`；`docs/plans/tool-diff-edit-budget-gate-repair.md:102-107,135-167`；`docs/plans/legacy-add-file-overwrite-diff.md:37-39,227-240`）。`edit` 审批仍在写盘前执行，`add` 和 `update` 沿用同一预检分级（`packages/opencode/src/tool/apply_patch.ts:327-350`；`packages/core/src/permission/precheck.ts:486-505`）。超限时是否展示较短的一侧，交由共用表示的维护者另行评估，不进入本次单文件修复。
- 审批等待期间的并发写入仍沿用提案快照；提交协调语义与基线相同（`packages/opencode/src/tool/file-mutation-coordinator.ts:79-85`）。

## Rejected speculation

无需在 legacy 调用方增加备用 diff、绕过预算或让 TUI 特判重写标记。零字节文件与缺失目标也已有独立快照状态，无需从 diff 内容猜测动作（`packages/opencode/src/tool/file-mutation-coordinator.ts:32-63`）。

## Requirement and traceability coverage

本轮复核了原始需求、R3 和全部实现改动。生产与测试 diff 未变；计划新增了首轮审计记录。普通文本覆写在提案处修正旧正文与动作，既有 TUI 直接显示 `Patched`；新建、`Delete + Add` 和格式化路径保持原有写盘语义。CRLF 回归能检出原缺陷，ACP 的预算内 BOM 路径仍有 B-01（`packages/tui/src/routes/session/index.tsx:4061-4077`；`packages/opencode/test/tool/apply_patch.test.ts:1068-1095`）。

## Primary-path and fallback verdict

仍由同一快照经提案、审批、写盘和结果投影交付。超限标记是共用渲染器的既有表示分支；新增备用成功路径和诊断分支均为零。

## Code quality verdict

生产改动仍为 **1 个文件、增删合计 16 行**，无新增注释或接口改动。`git diff --check` 通过。本轮未重跑测试；提交后 HTTP API、基线检查和 Preflight 仍待交付阶段执行。

## Release verdict

**BLOCK** — 适用于 R3 和本轮实际 diff。**B-01 维持阻塞；B-02 改列 Follow-up。** 修正 B-01 并通过全范围实现复审后，再进入提交门禁。

</details>
