import { beforeEach, expect, jest, mock, spyOn, test } from "bun:test"
import { tmpdir } from "../fixture/fixture"

const NotebookCellKind = { Markup: 1, Code: 2 } as const
const EndOfLine = { LF: 1, CRLF: 2 } as const
const notebookPath = "/tmp/notebook tool demo.ipynb"
const artifacts = new Map<string, Uint8Array>()

let activeNotebook: ReturnType<typeof createNotebook>
let cellSequence = 0
let executionOrder = 0
let restartConfirmation = false
// The fake VS Code command registry intentionally separates public commands
// (`getCommands(true)`) from the full extension-host surface (`getCommands(false)`).
// Jupyter contributes some commands as hidden/internal commands, so this fixture
// must preserve that distinction to catch restart regressions without depending
// on a real VS Code extension host.
let commandLists = {
  public: ["notebook.cell.execute", "jupyter.restartkernel", "notebook.selectKernel"],
  all: ["notebook.cell.execute", "jupyter.restartkernel", "notebook.selectKernel"],
}
let executedCommands: string[] = []
// selectKernel 的返回值可被单个测试覆盖：默认 true（立即接受），
// 测试可设为永不结算的 promise 来模拟用户未交互的超时场景。
let selectKernelResult: unknown = true
// Keep extension activation injectable per test. Most notebook tests should see
// no Jupyter/Python extension, while restart/configure tests can provide only the
// public shape they need; this avoids a broad mock that would hide missing-env
// behavior exercised elsewhere in the file.
let extensionLookup = new Map<string, { isActive: boolean; packageJSON?: Record<string, unknown>; exports?: unknown; activate(): Promise<unknown> }>()
const notebookListeners = new Set<(event: { notebook: typeof activeNotebook; cellChanges: Array<{ cell: NotebookCell; executionSummary?: NotebookCell["executionSummary"] }> }) => void>()
const textListeners = new Set<(event: { document: NotebookCell["document"] }) => void>()

// 仅替换VS Code公开API以调用真实处理器，不启动扩展或内核，也不直接测试私有辅助函数。
const vscode = {
  env: { appName: "Notebook test" },
  NotebookCellKind,
  EndOfLine,
  ConfigurationTarget: { Global: 1 },
  NotebookRange: class {
    constructor(readonly start: number, readonly end: number) {}
  },
  NotebookCellData: class {
    metadata?: Record<string, unknown>
    constructor(readonly kind: number, readonly value: string, readonly languageId: string) {}
  },
  NotebookEdit: {
    replaceCells: (range: { start: number; end: number }, cells: Array<{ kind: number; value: string; languageId: string }>) => ({ type: "replace", range, cells }),
    deleteCells: (range: { start: number; end: number }) => ({ type: "delete", range }),
  },
  WorkspaceEdit: class {
    readonly entries: Array<Record<string, unknown>> = []
    set(uri: UriLike, edits: unknown[]) {
      this.entries.push({ type: "notebook", uri, edits })
    }
    replace(uri: UriLike, range: unknown, text: string) {
      this.entries.push({ type: "text", uri, range, text })
    }
  },
  Position: class {
    constructor(readonly line: number, readonly character: number) {}
  },
  Range: class {
    constructor(readonly start: unknown, readonly end: unknown) {}
  },
  Uri: {
    file: (value: string) => createUri(value),
    parse: (value: string) => createUri(value.replace(/^file:\/\//, "")),
    joinPath: (base: UriLike, ...parts: string[]) => createUri([base.fsPath, ...parts].join("/").replace(/\/+/g, "/")),
  },
  workspace: {
    notebookDocuments: [] as Array<typeof activeNotebook>,
    workspaceFolders: [{ uri: createUri("/tmp") }],
    fs: {
      createDirectory: async () => undefined,
      writeFile: async (uri: UriLike, data: Uint8Array) => { artifacts.set(uri.fsPath, data.slice()) },
      readFile: async () => new Uint8Array(),
      // stat 对不存在的文件抛错（模拟 ENOENT），对已打开的 notebook 路径也抛错
      // 因为 mock 的 fs 不跟踪实际磁盘文件
      stat: async (uri: UriLike) => { throw new Error(`ENOENT: ${uri.fsPath}`) },
    },
    getWorkspaceFolder: () => ({ uri: createUri("/tmp") }),
    openNotebookDocument: async (uri: UriLike) => {
      // 对不存在的文件路径抛错，模拟 VS Code openNotebookDocument 的真实行为
      const path = uri.fsPath || uri.toString()
      if (path !== notebookPath && !path.includes("test_create_new")) {
        throw new Error(`Unable to open notebook: ${path}`)
      }
      return activeNotebook
    },
    // #234：notebook 内存 fake 的 executeCode 仅用于 info 探测路径
    applyEdit: async (edit: { entries: Array<Record<string, unknown>> }) => applyEdit(edit.entries),
    onDidChangeNotebookDocument: (listener: (event: { notebook: typeof activeNotebook; cellChanges: Array<{ cell: NotebookCell; executionSummary?: NotebookCell["executionSummary"] }> }) => void) => {
      notebookListeners.add(listener)
      return { dispose: () => notebookListeners.delete(listener) }
    },
    onDidChangeTextDocument: (listener: (event: { document: NotebookCell["document"] }) => void) => {
      textListeners.add(listener)
      return { dispose: () => textListeners.delete(listener) }
    },
    getConfiguration: () => ({
      get: () => restartConfirmation,
      update: async () => { throw new Error("settings must remain unchanged") },
    }),
  },
  window: {
    activeNotebookEditor: undefined as NotebookEditor | undefined,
    visibleNotebookEditors: [] as NotebookEditor[],
    showNotebookDocument: async (notebook: typeof activeNotebook, options?: { selections?: Array<{ start: number; end: number }> }) => {
      const editor: NotebookEditor = {
        notebook,
        selection: options?.selections?.[0] ?? { start: 0, end: 1 },
        revealRange: () => undefined,
      }
      vscodeMock.window.activeNotebookEditor = editor
      vscodeMock.window.visibleNotebookEditors = [editor]
      return editor
    },
  },
  commands: {
    getCommands: async (filterInternal = false) => filterInternal ? commandLists.public : commandLists.all,
    executeCommand: async (command: string) => {
      executedCommands.push(command)
      if (command === "notebook.cell.execute") executeSelectedCell()
      if (command === "notebook.selectKernel") return selectKernelResult
      return undefined
    },
  },
  extensions: {
    getExtension: (id: string) => extensionLookup.get(id),
  },
  CancellationTokenSource: class {
    readonly token = {}
    cancel() {}
    dispose() {}
  },
}
mock.module("vscode", () => ({ default: vscode, ...vscode }))

const vscodeModule = "vscode"
const vscodeMock = (await import(vscodeModule)) as {
  workspace: { notebookDocuments: Array<typeof activeNotebook> }
  window: { activeNotebookEditor?: NotebookEditor; visibleNotebookEditors: NotebookEditor[] }
  commands: { getCommands: (filterInternal?: boolean) => Promise<string[]>; executeCommand: (command: string) => Promise<unknown> }
}
const { notebookSummary } = (await import(sdkNotebookUrl("summary"))) as { notebookSummary: (filePath: string) => Promise<ToolResult> }
const { notebookSource } = (await import(sdkNotebookUrl("source"))) as { notebookSource: (input: Record<string, unknown>) => Promise<ToolResult> }
const { editNotebook } = (await import(sdkNotebookUrl("edit"))) as { editNotebook: (input: Record<string, unknown>, signal?: AbortSignal) => Promise<ToolResult> }
const { runNotebook } = (await import(sdkNotebookUrl("run"))) as { runNotebook: (input: Record<string, unknown>, signal?: AbortSignal) => Promise<ToolResult> }
const { readNotebookCellOutput } = (await import(sdkNotebookUrl("output"))) as {
  readNotebookCellOutput: (filePath: string, index?: number, cellId?: string) => Promise<ToolResult>
}
const { notebookEnv } = (await import(sdkNotebookUrl("env"))) as { notebookEnv: (input: Record<string, unknown>) => Promise<ToolResult> }

beforeEach(() => {
  cellSequence = 0
  executionOrder = 0
  restartConfirmation = false
  activeNotebook = createNotebook()
  vscodeMock.workspace.notebookDocuments = [activeNotebook]
  vscodeMock.window.activeNotebookEditor = undefined
  vscodeMock.window.visibleNotebookEditors = []
  commandLists = {
    public: ["notebook.cell.execute", "jupyter.restartkernel", "notebook.selectKernel"],
    all: ["notebook.cell.execute", "jupyter.restartkernel", "notebook.selectKernel"],
  }
  executedCommands = []
  selectKernelResult = true
  extensionLookup = new Map()
  notebookListeners.clear()
  textListeners.clear()
  artifacts.clear()
})

test("summary never reports failed or unknown execution as successful", async () => {
  // 从真实执行字段构造失败，避免测试复刻展示字符串的判定错误。
  activeNotebook.cellAt(1).executionSummary = { success: false }
  expect((await notebookSummary(notebookPath)).summary).toContain('status="1 failed"')
  activeNotebook.cellAt(1).executionSummary = { executionOrder: 1 }
  expect((await notebookSummary(notebookPath)).summary).not.toContain("All code cells report successful")
})

test("same-language edit preserves source identity and outputs", async () => {
  const cell = activeNotebook.cellAt(1)
  const before = { source: cell.document.getText(), outputs: cell.outputs, version: activeNotebook.version }
  // 幂等编辑不应以replaceCells实现，否则输出与稳定ID会丢失。
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", language: "python" })
  const updatedCellId = result.data.updatedCellId
  expect(result.data).toMatchObject({
    applied: true,
    editType: "edit",
    cellCountBefore: activeNotebook.cellCount,
    cellCountAfter: activeNotebook.cellCount,
    anchorCellIndex: cell.index,
    updatedCellId: expect.stringMatching(/^#VSC-[a-f0-9]{8}$/),
    kind: "code",
    language: "python",
    beforeSource: before.source,
    afterSource: before.source,
  })
  expect(result.summary).toContain(`cells=${activeNotebook.cellCount}->${activeNotebook.cellCount}`)
  expect(result.summary).toContain(`Anchor: c2 id=${updatedCellId} code/python.`)
  expect(result.summary).toContain("AfterSource (first")
  expect(activeNotebook.cellAt(1)).toBe(cell)
  expect({ source: cell.document.getText(), outputs: cell.outputs, version: activeNotebook.version }).toEqual(before)
})

test("cancelling an accepted edit releases text and structural synchronization without saving", async () => {
  const apply = vscode.workspace.applyEdit
  const text = vscode.workspace.onDidChangeTextDocument
  const notebook = vscode.workspace.onDidChangeNotebookDocument
  try {
    for (const editType of ["edit", "delete"] as const) {
      const ready = Promise.withResolvers<void>()
      const abort = new AbortController()
      const reason = new Error("cancelled edit synchronization")
      vscode.workspace.applyEdit = async () => true
      vscode.workspace.onDidChangeTextDocument = listener => {
        const subscription = text(listener)
        ready.resolve()
        return subscription
      }
      vscode.workspace.onDidChangeNotebookDocument = listener => {
        const subscription = notebook(listener)
        ready.resolve()
        return subscription
      }
      const pending = editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType, newCode: "new", save: true }, abort.signal)
        .then(() => undefined, (error: unknown) => error)
      await ready.promise
      abort.abort(reason)
      expect(await pending).toBe(reason)
      expect(textListeners.size).toBe(0)
      expect(notebookListeners.size).toBe(0)
      expect(activeNotebook.isDirty).toBe(true)
    }
  } finally {
    vscode.workspace.applyEdit = apply
    vscode.workspace.onDidChangeTextDocument = text
    vscode.workspace.onDidChangeNotebookDocument = notebook
  }
})

test("output keeps earlier bytes across same-name notebooks and reruns", async () => {
  await readNotebookCellOutput(notebookPath, 1)
  const first = new Map(artifacts)
  // 两份同名文档与同一cell重跑都必须保留已交给调用者的产物。
  activeNotebook.uri = createUri("/other/notebook tool demo.ipynb")
  await readNotebookCellOutput(activeNotebook.uri.fsPath, 1)
  activeNotebook.cellAt(1).outputs[0].items[0].data = new TextEncoder().encode("different")
  await readNotebookCellOutput(activeNotebook.uri.fsPath, 1)
  expect(artifacts.size).toBe(3)
  for (const [key, bytes] of first) expect(artifacts.get(key)).toEqual(bytes)
})

test("output from a long notebook name writes to the real filesystem", async () => {
  await using tmp = await tmpdir()
  activeNotebook.uri = createUri(`/tmp/${"n".repeat(200)}.ipynb`)
  await readNotebookCellOutput(activeNotebook.uri.fsPath, 1)
  expect(artifacts.size).toBe(1)
  // 文档名合法不代表派生文件名合法；真实写入检验文件系统单段长度约束。
  for (const [name, bytes] of artifacts) {
    const file = `${tmp.path}/${name.split("/").at(-1)}`
    await Bun.write(file, bytes)
    expect(await Bun.file(file).text()).toBe("ready\n")
  }
})

test.each(["info", "configure"])("%s reads kernel status without executing code and preserves lookup errors", async (operation) => {
  let executed = false
  const api = { kernels: { getKernel: async () => ({ language: "python", status: "idle", executeCode: () => { executed = true; throw new Error("hidden execution") } }) } }
  const extension = { isActive: false, exports: api, async activate() { this.isActive = true; return api } }
  extensionLookup.set("ms-toolsai.jupyter", extension)
  // 读取状态不应改变内核命名空间或引发额外执行授权。
  const result = await notebookEnv({ filePath: notebookPath, operation })
  expect(extension.isActive).toBe(true)
  expect(result.summary).toContain(operation === "info" ? "kernelStatus=idle" : "status=configured")
  expect(executed).toBe(false)
  api.kernels.getKernel = async () => { throw new Error("kernel lookup failed") }
  await expect(notebookEnv({ filePath: notebookPath, operation })).rejects.toThrow("kernel lookup failed")
})

test.each([true, false])("restart preserves confirmation=%s and never claims verification", async (confirmation) => {
  restartConfirmation = confirmation
  const api = { kernels: { getKernel: async () => ({ language: "python", status: "idle" }) } }
  extensionLookup.set("ms-toolsai.jupyter", { isActive: true, exports: api, activate: async () => api })
  // 活跃kernel在请求前已存在，不能拿其可访问性当作重启成功证据。
  const result = await notebookEnv({ filePath: notebookPath, operation: "restart" })
  expect(result.data.requested).toBe(!confirmation)
  expect(result.data.verified).toBe(false)
  expect(restartConfirmation).toBe(confirmation)
})

// #234：头部不变量是 234 的核心契约——所有工具 summary 第二行必须携带 target
// #234：本测试以 source/output/env 三家抽样验证，字段缺失即回归
test("notebook tools expose a consistent Notebook plus tool header before details", async () => {
  const summary = await notebookSummary(notebookPath)
  await expectHeader(summary, "Summary")
  expect(summary.summary).toContain("Fields: cN is 1-based display position")
  expect(summary.summary).not.toContain("Conventions:")

  const source = await notebookSource({ filePath: notebookPath, cellId: cellFragment(1), limit: 5 })
  await expectHeader(source, "Source")
  expect(source.summary.split("\n")[1]).toContain("target=")

  await expectHeader(await editNotebook({ filePath: notebookPath, cellId: cellFragment(1), editType: "insert", newCode: "value = 1", language: "python" }), "Edit")
  await expectHeader(await runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 1_000 }), "Run")

  const output = await readNotebookCellOutput(notebookPath, undefined, cellFragment(2))
  await expectHeader(output, "Output")
  expect(output.summary.split("\n")[1]).toContain("target=")
  expect(output.summary.split("\n")[1]).toContain("dirty=true")
  expect(output.summary.split("\n")[1]).toContain("runtime=")

  const env = await notebookEnv({ filePath: notebookPath, operation: "info" })
  await expectHeader(env, "Env")
  expect(env.summary.split("\n")[1]).toContain("target=notebook")
  expect(env.summary.split("\n")[1]).toContain("dirty=true")
  expect(env.summary.split("\n")[1]).toContain("runtime=")
})

// #234：stale id 必须抛错而不是静默回退——回退会让模型误读无关源码
// #234：resolveNotebookCell 的失败语义被 source 直接透传，此处验证硬失败
test("source rejects stale cell IDs instead of reading a different notebook range", async () => {
  await expect(notebookSource({ filePath: notebookPath, cellId: "#VSC-deadbeef", offset: 1, limit: 5 })).rejects.toThrow("Notebook cell not found")
})

// #234：insert 结果的 insertedCellId 是模型后续 run/source 的直接输入
test("edit rejects empty source arrays before they can clear a notebook cell", async () => {
  // #252：空数组是合法 JSON 但歧义的编辑意图——在文档变更前拒绝，保留显式空串清空路径
  // Empty arrays are valid JSON but ambiguous notebook-edit intent. The public
  // behavior should reject them before any document mutation, preserving the
  // existing explicit-empty-string path for callers that really want to clear a
  // cell.
  await expect(editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", newCode: [] })).rejects.toThrow("newCode cannot be an empty array")
  // #252：错误消息必须点名字段并给出两条出路，调用方才能自行纠正意图
})

test("language-only edit preserves source and returns the replacement cell ID", async () => {
  // #252：language-only 契约的完整链路——源保持不变、旧句柄失效、新句柄可用且 kind 变 Markup
  const beforeSource = activeNotebook.cellAt(1).document.getText()
  const oldCellId = cellFragment(2)
  const result = await editNotebook({ filePath: notebookPath, cellId: oldCellId, editType: "edit", language: "markdown" })
  const updatedCellId = (result.data as Record<string, unknown>).updatedCellId

  expect(typeof updatedCellId).toBe("string")
  expect(updatedCellId).not.toBe(oldCellId)
  await expect(notebookSource({ filePath: notebookPath, cellId: oldCellId })).rejects.toThrow("Notebook cell not found")
  const source = await notebookSource({ filePath: notebookPath, cellId: updatedCellId })
  expect(source.summary).toContain(beforeSource)
  expect(activeNotebook.cellAt(1).kind).toBe(NotebookCellKind.Markup)
  expect(activeNotebook.cellAt(1).document.languageId).toBe("markdown")
  // #252：source 保持不变是「language-only 不破坏内容」的核心用户可见承诺
})

test("language-only edit changes kind even when the language ID already matches", async () => {
  // #252：混合态回归——languageId 已匹配不代表 kind 匹配，编辑仍需触发 kind 转换
  // A code cell can report languageId="markdown" while still being a code cell.
  // The language-only edit contract is about the notebook cell kind as well as
  // languageId, so this regression test keeps that mixed-state boundary covered.
  activeNotebook.cells.push(createCell(activeNotebook, NotebookCellKind.Code, "markdown", "# markdown stored as code"))
  updateIndexes(activeNotebook)

  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(3), editType: "edit", language: "markdown" })
  const updatedCellId = (result.data as Record<string, unknown>).updatedCellId
  const source = await notebookSource({ filePath: notebookPath, cellId: updatedCellId })

  expect(activeNotebook.cellAt(2).kind).toBe(NotebookCellKind.Markup)
  expect(source.summary).toContain("# markdown stored as code")
  // #252：kind 转换后原文本必须原样保留——转换不是重建
})

test("string edit preserves CRLF notebook cell content around the replacement", async () => {
  // #252：CRLF cell 的坐标不变量——替换后 EOL 保持 CRLF 且相邻行不被偏移损坏
  const cell = activeNotebook.cellAt(1)
  cell.document.eol = EndOfLine.CRLF
  cell.document.setText("alpha\r\nbeta\r\ngamma")

  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", oldCode: "beta", newCode: "BETA" })

  expect((result.data as Record<string, unknown>).afterSource).toBe("alpha\r\nBETA\r\ngamma")
  expect(cell.document.getText()).toBe("alpha\r\nBETA\r\ngamma")
  // #252：文档级 EOL 不变量与返回的 afterSource 双重锁定，防止实现只修一层
})

test("source includes a bounded preview for a single oversized source line", async () => {
  // #252：单行超整页预算时必须有界预览——无锚点会诱发 offset=0 这类非法分页
  activeNotebook.cellAt(1).document.setText(`visible-prefix-${"x".repeat(20_000)}-hidden-suffix`)

  const result = await notebookSource({ filePath: notebookPath, cellId: cellFragment(2), limit: 5 })

  expect((result.data as Record<string, unknown>).returned).toBe(1)
  // #252：returned=1 锁定「只渲染超长行自身」——隐式吞掉下一行即失败
  expect(result.summary).toContain("visible-prefix")
  expect(result.summary).not.toContain("hidden-suffix")
  expect(result.summary).not.toContain("Use offset=0")
  // #252：合法分页提示不得指向不存在的 offset=0——有界预览同时修复提示有效性
})

test("oversized dirty source exports lossless read-safe JSON lines", async () => {
  // JSON转义与非BMP字符都能突破字符数粗估，必须验证下游每行上限。
  const source = `${"\\\u0001😀".repeat(6000)}END_SENTINEL`
  activeNotebook.cellAt(1).document.setText(source)
  const result = await notebookSource({ filePath: notebookPath, cellId: cellFragment(2) })
  const bytes = artifacts.get(String(result.data.sourceArtifact))
  expect(bytes).toBeDefined()
  const lines = new TextDecoder().decode(bytes).split("\n")
  expect(lines.every((line) => line.length < 2000)).toBe(true)
  expect(lines.map((line) => JSON.parse(line)).join("")).toBe(source)
  expect(result.summary).toContain(String(result.data.sourceArtifact))
})

test("source does not consume a normal line that only overflows the current page", async () => {
  // #252：分页按虚拟源行推进——当前页放不下的整行必须留给下一页而非截断吞掉
  const secondLine = `second-line-fits-next-page-${"y".repeat(600)}`
  activeNotebook.cellAt(1).document.setText(`${"x".repeat(15_900)}\n${secondLine}`)

  const firstPage = await notebookSource({ filePath: notebookPath, cellId: cellFragment(2), limit: 10 })
  const secondPage = await notebookSource({ filePath: notebookPath, cellId: cellFragment(2), offset: 5, limit: 10 })

  expect((firstPage.data as Record<string, unknown>).returned).toBe(1)
  expect(firstPage.summary).not.toContain(secondLine)
  expect(firstPage.summary).toContain("Use offset=5")
  expect(secondPage.summary).toContain(secondLine)
  // #252：被换页保留的行必须在下一页完整出现——「不吞行」的正反两面都要锁
})

test("restart can invoke a Jupyter command that is hidden from the public command list", async () => {
  // #252：隐藏命令可执行性回归——restart 的门禁检查面必须与 executeCommand 的可调用面一致
  // VS Code exposes hidden commands to extensions through getCommands(false).
  // The restart tool should use that full surface because executeCommand can
  // still invoke Jupyter's restart command even when it is absent from the
  // public command-palette list.
  commandLists = {
    public: ["notebook.cell.execute", "notebook.selectKernel"],
    all: ["notebook.cell.execute", "notebook.selectKernel", "jupyter.restartkernel"],
  }
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: {},
    async activate() {
      this.isActive = true
      return this.exports
    },
  })

  const result = await notebookEnv({ filePath: notebookPath, operation: "restart" })

  expect((result.data as Record<string, unknown>).requested).toBe(true)
  expect(executedCommands).toContain("jupyter.restartkernel")
  // #252：requested=true 不够——命令必须真的被执行，才证明检查面与执行面一致
})

// #234：Shifted 行不能与 Inserted 行混淆——两者语义完全不同
test("insert result identifies the inserted cell ID before reporting shifted cells", async () => {
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(1), editType: "insert", newCode: "value = 1", language: "python" })
  const data = result.data as Record<string, unknown>
  const insertedCellId = data.insertedCellId

  expect(typeof insertedCellId).toBe("string")
  expect(result.summary).toContain(`Inserted: c2 id=${insertedCellId}`)
  expect(result.summary.indexOf("Inserted:")).toBeLessThan(result.summary.indexOf("Shifted:"))
})

// ---------------------------------------------------------------------------
// after-source 预览：edit 响应摘要必须包含足够多的 after-source 行，
// 让 agent 能精确复制作为下一次 edit 的 oldCode，避免模型重建字符漂移。
// ---------------------------------------------------------------------------

test("string-match edit summary includes after-source preview for the next oldCode anchor", async () => {
  activeNotebook.cellAt(1).document.setText("line_a\nline_b\nline_c\nline_d")
  // 对 cell 2 做局部替换：line_b → line_B，cell 其余行保持不变
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", oldCode: "line_b", newCode: "line_B" })
  // after-source 预览必须包含 cell 的完整首行，让 agent 知道 cell 当前从哪行开始
  expect(result.summary).toContain("AfterSource")
  expect(result.summary).toContain("line_a")
  expect(result.summary).toContain("line_B")
  expect(result.summary).toContain("line_c")

  activeNotebook.cellAt(1).document.setText("if ready:\n    old()\n")
  await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", oldCode: "  old()  ", newCode: "if ok:\n    new()" })
  expect(activeNotebook.cellAt(1).document.getText()).toBe("if ready:\n    if ok:\n        new()\n")
})

test("full-cell replace edit summary includes after-source preview of the new content", async () => {
  // full-cell replace（不传 oldCode）后 agent 需要知道 cell 的完整新内容
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", newCode: "new_alpha\nnew_beta\nnew_gamma" })
  expect(result.summary).toContain("AfterSource")
  expect(result.summary).toContain("new_alpha")
  expect(result.summary).toContain("new_gamma")
})

test("delete edit summary does not include after-source preview", async () => {
  // delete 后 cell 内容为空，AfterSource 没有意义且会误导 agent
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "delete" })
  expect(result.summary).not.toContain("AfterSource")
})

test("after-source preview is bounded to ten lines with a truncation indicator", async () => {
  // 超过 10 行的 cell 只显示前 10 行，避免 edit 摘要膨胀
  const lines = Array.from({ length: 15 }, (_, i) => `row_${i + 1}`)
  activeNotebook.cellAt(1).document.setText(lines.join("\n"))
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", newCode: "replaced_first\n" + lines.slice(1).join("\n") })
  expect(result.summary).toContain("AfterSource")
  expect(result.summary).toContain("row_10")
  // 第 11~15 行不应出现在预览中
  expect(result.summary).not.toContain("row_15")
  expect(result.summary).toContain("more lines")
})

// ---------------------------------------------------------------------------
// 非字符串数组检测：agent 偶尔会把结构化对象数组传给 oldCode/newCode，
// sourceProp 静默返回 undefined 会导致 "newCode is required" 误导性错误，
// 或 oldCode 被忽略后静默执行 full-cell replacement 造成数据丢失。
// ---------------------------------------------------------------------------

test("edit rejects non-string items in newCode array with a clear type error", async () => {
  await expect(
    editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", newCode: [{ key: "val" }] as unknown as string[] }),
  ).rejects.toThrow("must be a string or an array of strings")
})

test("edit rejects non-string items in oldCode array before any cell mutation", async () => {
  // oldCode 含非字符串项时必须在 notebook 变更前抛出，防止静默 full-cell replace
  await expect(
    editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", oldCode: [1, 2] as unknown as string[], newCode: "print('safe')" }),
  ).rejects.toThrow("must be a string or an array of strings")
  // cell 内容未被修改
  expect(activeNotebook.cellAt(1).document.getText()).toBe("print('ready')")
})

test("edit still accepts empty-string oldCode for full-cell replacement", async () => {
  // oldCode: "" 是 falsy，历史上有 45 次成功使用此模式做 full-cell replacement；
  // 非字符串数组检测不能破坏此兼容路径
  const result = await editNotebook({ filePath: notebookPath, cellId: cellFragment(2), editType: "edit", oldCode: "", newCode: "print('replaced')" })
  expect((result.data as Record<string, unknown>).applied).toBe(true)
  expect(activeNotebook.cellAt(1).document.getText()).toBe("print('replaced')")
})

// ---------------------------------------------------------------------------
// source 自动扩展 limit：指定 cellId 但不传 limit 时，应返回整个 cell 内容
// （上限 1000 行），避免 agent 分页读取后 oldCode 跨越页面边界。
// ---------------------------------------------------------------------------

test("source returns full cell content when cellId is specified without explicit limit", async () => {
  // 创建一个超过默认 limit(400) 行的 cell，验证不传 limit 时能一次返回全部
  const bigLines = Array.from({ length: 450 }, (_, i) => `big_line_${i + 1}`)
  activeNotebook.cellAt(1).document.setText(bigLines.join("\n"))
  const result = await notebookSource({ filePath: notebookPath, cellId: cellFragment(2) })
  // 返回的行数应覆盖整个 cell（450 行），而非被默认 limit 400 截断
  expect((result.data as Record<string, unknown>).returned).toBe(450)
  expect(result.summary).toContain("big_line_450")
  expect(result.summary).not.toContain("Use offset=")
})

// ---------------------------------------------------------------------------
// configure 超时：selectKernel 打开内核选择器 UI 后可能无限期阻塞，
// 服务端需在 15s 内超时并返回 selection-requested，让 agent 继续工作。
// ---------------------------------------------------------------------------

test("configure returns selection-requested when selectKernel does not resolve in time", async () => {
  // 模拟用户未交互：selectKernel 返回永不结算的 promise
  selectKernelResult = new Promise(() => {})
  // 安装 Jupyter 扩展以满足 configure 前置条件；getKernel 返回 undefined
  // 表示尚无活跃内核，configure 会继续调用 selectKernel
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: { kernels: { getKernel: async () => undefined } },
    async activate() { this.isActive = true; return this.exports },
  })
  jest.useFakeTimers()
  const native = globalThis.setTimeout
  const ready = Promise.withResolvers<void>()
  const timer = spyOn(globalThis, "setTimeout").mockImplementation(new Proxy(native, {
    apply(target, receiver, args) {
      const handle = Reflect.apply(target, receiver, args)
      if (args[1] === 15000) ready.resolve()
      return handle
    },
  }))
  try {
    const pending = notebookEnv({ filePath: notebookPath, operation: "configure" })
    await ready.promise
    jest.advanceTimersByTime(15000)
    const result = await pending
    const data = result.data as Record<string, unknown>
    expect(data.status).toBe("selection-requested")
    expect(result.summary).toContain("selection-requested")
  } finally {
    timer.mockRestore()
    jest.useRealTimers()
  }
}, 20_000)

test("configure returns configured when selectKernel immediately accepts and kernel is active", async () => {
  // 只有真正选核后才出现活动内核，不能从preCheck提前返回。
  selectKernelResult = true
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: {
      kernels: {
        getKernel: async () => executedCommands.includes("notebook.selectKernel") ? ({
          language: "python",
          status: "idle",
          async *executeCode(_code: string, _token: unknown) {
            yield { items: [{ mime: "text/plain", data: new TextEncoder().encode("__OPENCODE_RUNTIME_PROBE_START__\n{\"language\":\"python\"}\n__OPENCODE_RUNTIME_PROBE_END__") }] }
          },
        }) : undefined,
      },
    },
    async activate() { this.isActive = true; return this.exports },
  })

  const result = await notebookEnv({ filePath: notebookPath, operation: "configure" })
  const data = result.data as Record<string, unknown>
  expect(data.status).toBe("configured")
  expect(executedCommands).toContain("notebook.selectKernel")
})

// ---------------------------------------------------------------------------
// env stop：中断正在执行的 cell，不重启整个 kernel（保持变量/导入状态）。
// agent 在 run 超时后可调用 stop 而非更重的 restart。
// ---------------------------------------------------------------------------

test("env stop calls jupyter.interruptkernel command", async () => {
  // interrupt 命令与 restart 一样由 Jupyter 扩展贡献，可能隐藏在公共列表之外
  commandLists = {
    public: ["notebook.cell.execute", "notebook.selectKernel"],
    all: ["notebook.cell.execute", "notebook.selectKernel", "jupyter.interruptkernel"],
  }
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: {},
    async activate() { this.isActive = true; return this.exports },
  })

  const result = await notebookEnv({ filePath: notebookPath, operation: "stop", reason: "中断超时 cell" })
  const data = result.data as Record<string, unknown>

  expect(data.requested).toBe(true)
  expect(executedCommands).toContain("jupyter.interruptkernel")
  expect(result.summary).toContain("stop")
})

test("env stop returns failed when interrupt command is not registered", async () => {
  // Jupyter 扩展已安装但未贡献 interrupt 命令（版本过旧或损坏）
  // 显式不包含 jupyter.interruptkernel
  commandLists = {
    public: ["notebook.cell.execute", "notebook.selectKernel"],
    all: ["notebook.cell.execute", "notebook.selectKernel"],
  }
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: {},
    async activate() { this.isActive = true; return this.exports },
  })

  const result = await notebookEnv({ filePath: notebookPath, operation: "stop" })
  const data = result.data as Record<string, unknown>

  expect(data.requested).toBe(false)
  expect(result.summary).toContain("failed")
})

// ---------------------------------------------------------------------------
// env create：创建空白 .ipynb 文件，避免 agent 用 write 写入原始 JSON。
// ---------------------------------------------------------------------------

test("env create creates a new notebook file and opens it", async () => {
  // 使用独立路径避免与默认 notebook fixture 冲突
  const newPath = "/tmp/test_create_new.ipynb"
  const result = await notebookEnv({ filePath: newPath, operation: "create", reason: "创建新 notebook" })
  const data = result.data as Record<string, unknown>

  expect(data.created).toBe(true)
  expect(data.cellCount).toBe(0)
  expect(result.summary).toContain("created")
})

test("env create returns already-exists when notebook is already open", async () => {
  // 默认 notebook fixture 已在 notebookDocuments 中，create 应返回 already-exists
  const result = await notebookEnv({ filePath: notebookPath, operation: "create" })
  const data = result.data as Record<string, unknown>

  expect(data.created).toBe(false)
  expect(data.alreadyExists).toBe(true)
  expect(result.summary).toContain("already exists")
})

// ---------------------------------------------------------------------------
// run kernel 预检：无 kernel 且无 kernelspec metadata 时引导 configure，
// 而非让 notebook.cell.execute 静默失败或弹 picker。
// 注意：configure 的 "selected" 状态下 getKernel 返回 undefined 是正常的，
// 此时 kernelspec metadata 存在，预检应放行。
// ---------------------------------------------------------------------------

test("run permits native cold start without metadata or an active kernel", async () => {
  // 移除 kernelspec metadata，模拟完全未配置的 notebook
  ;(activeNotebook as { metadata: Record<string, unknown> }).metadata = {}
  // 安装 Jupyter 扩展但 getKernel 返回 undefined（无活跃 kernel）
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: { kernels: { getKernel: async () => undefined } },
    async activate() { this.isActive = true; return this.exports },
  })

  const result = await runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 1_000 })
  const data = result.data as Record<string, unknown>

  expect(data.completed).toBe(true)
  expect(data.noActiveKernel).toBeUndefined()
  // 假API验证原生命令被准入，不把该测试称为真实内核冷启动。
  expect(data.cells).toHaveLength(1)
  await expectHeader(result, "Run")
  expect(executedCommands).toContain("notebook.cell.execute")
})

test("run proceeds when kernel not started but kernelspec metadata exists", async () => {
  // kernelspec 存在但 getKernel 返回 undefined（configure 后 "selected" 状态）
  // 预检应放行，让 notebook.cell.execute 启动 kernel
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: { kernels: { getKernel: async () => undefined } },
    async activate() { this.isActive = true; return this.exports },
  })

  const original = vscode.window.showNotebookDocument
  const target = activeNotebook.cellAt(1)
  vscode.window.showNotebookDocument = async (notebook, options) => {
    notebook.cells.unshift(createCell(notebook, NotebookCellKind.Markup, "markdown", "unrelated"))
    updateIndexes(notebook)
    return original(notebook, options)
  }
  try {
    const result = await runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 1_000 })
    expect(result.data.noActiveKernel).toBeUndefined()
    expect(result.data).toMatchObject({ completed: true, cells: [{ i: 3 }] })
    expect(activeNotebook.cellAt(2)).toBe(target)
    expect(target.executionSummary?.timing?.startTime).toBe(10)
  } finally {
    vscode.window.showNotebookDocument = original
  }
})

// ---------------------------------------------------------------------------
// run 超时消息：超时后引导 agent 调用 env stop 中断或 env info 检查状态。
// ---------------------------------------------------------------------------

test("run deadline includes a command that never resolves", async () => {
  const original = vscodeMock.commands.executeCommand
  // 未返回的原生命令不能遮住已经到期的cell等待器。
  vscodeMock.commands.executeCommand = () => new Promise(() => {})
  try {
    expect((await runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 20 })).data.completed).toBe(false)
  } finally { vscodeMock.commands.executeCommand = original }
}, 1000)

test("run timeout message guides agent to env stop and env info", async () => {
  // 设置极短超时，模拟 cell 执行不完成
  // 默认 mock 的 executeSelectedCell 会立即触发 listener 完成执行，
  // 所以需要覆盖为不触发的版本
  const originalExecute = vscodeMock.commands.executeCommand
  vscodeMock.commands.executeCommand = async (command: string) => {
    executedCommands.push(command)
    // notebook.cell.execute 不触发 listener，模拟执行不完成
    return undefined
  }

  const result = await runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 50 })
  vscodeMock.commands.executeCommand = originalExecute

  expect(result.summary).toContain("timed out")
  expect(result.summary).toContain("stop")
  expect(result.summary).toContain("info")
})

// ---------------------------------------------------------------------------
// run execute-command-unavailable 错误：引导 agent 安装 Jupyter 扩展并 configure。
// ---------------------------------------------------------------------------

test("run execute-command-unavailable error includes configure guidance", async () => {
  // notebook.cell.execute 不在命令列表中
  commandLists = {
    public: ["notebook.selectKernel"],
    all: ["notebook.selectKernel"],
  }

  await expect(
    runNotebook({ filePath: notebookPath, cellId: cellFragment(2), timeoutMs: 1_000 }),
  ).rejects.toThrow("configure")
})

// ---------------------------------------------------------------------------
// restart 验证：restart 后轻量级检查 kernel 可访问性。
// ---------------------------------------------------------------------------

test("restart verifies kernel accessibility after restart", async () => {
  commandLists = {
    public: ["notebook.cell.execute", "notebook.selectKernel"],
    all: ["notebook.cell.execute", "notebook.selectKernel", "jupyter.restartkernel"],
  }
  extensionLookup.set("ms-toolsai.jupyter", {
    isActive: true,
    packageJSON: { version: "test" },
    exports: { kernels: { getKernel: async () => undefined } },
    async activate() { this.isActive = true; return this.exports },
  })

  const result = await notebookEnv({ filePath: notebookPath, operation: "restart" })
  const data = result.data as Record<string, unknown>

  expect(data.requested).toBe(true)
  // isKernelAccessible 返回 false（getKernel 返回 undefined），验证字段存在
  expect(data.verified).toBe(false)
})

// ---------------------------------------------------------------------------
// resolveNotebook 错误：文件未找到时引导 agent 使用 env create 创建。
// ---------------------------------------------------------------------------

test("resolveNotebook error guides to env create for missing file", async () => {
  await expect(
    notebookSummary("/tmp/nonexistent_notebook_file.ipynb"),
  ).rejects.toThrow("create")
})

async function expectHeader(result: { summary: string }, label: string) {
  const lines = result.summary.split("\n")
  expect(lines[0]).toBe(`Notebook: ${notebookPath}`)
  expect(lines[1].startsWith(`${label}: `)).toBe(true)
}

function cellFragment(index: number) {
  return activeNotebook.cellAt(index - 1).document.uri.fragment
}

function sdkNotebookUrl(module: string) {
  return new URL(`../../../../sdks/vscode/src/notebook/${module}.ts`, import.meta.url).href
}

function createNotebook() {
  const notebook = {
    uri: createUri(notebookPath),
    notebookType: "jupyter-notebook",
    metadata: { kernelspec: { display_name: "Python 3.11" }, language_info: { name: "python", version: "3.11" } },
    isDirty: true,
    isUntitled: false,
    isClosed: false,
    version: 1,
    cells: [] as NotebookCell[],
    get cellCount() {
      return this.cells.length
    },
    getCells() {
      return this.cells
    },
    cellAt(index: number) {
      return this.cells[index]
    },
    async save() {
      this.isDirty = false
      this.version++
      return true
    },
  }
  notebook.cells = [
    createCell(notebook, NotebookCellKind.Markup, "markdown", "# Demo\n\nIntro"),
    createCell(notebook, NotebookCellKind.Code, "python", "print('ready')", [{ mime: "application/vnd.code.notebook.stdout", text: "ready\n" }]),
  ]
  updateIndexes(notebook)
  return notebook
}

function createCell(notebook: ReturnType<typeof createNotebook>, kind: number, languageId: string, text: string, outputs: Array<{ mime: string; text: string }> = []): NotebookCell {
  const fragment = `cell-${++cellSequence}`
  const document = createDocument(`${notebookPath}#${fragment}`, fragment, languageId, text)
  return {
    index: 0,
    notebook,
    kind,
    document,
    metadata: {},
    outputs: outputs.map((output, outputIndex) => ({
      metadata: {},
      items: [{ mime: output.mime, data: new TextEncoder().encode(output.text) }],
      outputIndex,
    })),
    executionSummary: outputs.length ? { executionOrder: ++executionOrder, success: true, timing: { startTime: 1, endTime: 2 } } : undefined,
  }
}

function createDocument(value: string, fragment: string, languageId: string, text: string) {
  return {
    uri: createUri(value, fragment),
    languageId,
    eol: EndOfLine.LF as number,
    version: 1,
    get lineCount() {
      return this.getText().split("\n").length
    },
    getText: () => text,
    setText(next: string) {
      text = next
      this.version++
    },
    lineAt(index: number) {
      return { text: text.split("\n")[index] ?? "", range: { end: {} } }
    },
  }
}

function createUri(value: string, fragment = ""): UriLike {
  return {
    fsPath: value.split("#")[0],
    fragment,
    scheme: "file",
    toString: () => `file://${value}`,
  }
}

// #234：fake 只实现工具用到的稳定 API——索引按 entries 顺序推进
// #234：与真实 WorkspaceEdit 的 cellAt 后序语义保持一致
function applyEdit(entries: Array<Record<string, unknown>>) {
  for (const entry of entries) {
    if (entry.type === "notebook") {
      for (const edit of entry.edits as Array<{ type: string; range: { start: number; end: number }; cells?: Array<{ kind: number; value: string; languageId: string }> }>) {
        if (edit.type === "delete") activeNotebook.cells.splice(edit.range.start, edit.range.end - edit.range.start)
        if (edit.type === "replace") activeNotebook.cells.splice(edit.range.start, edit.range.end - edit.range.start, ...(edit.cells ?? []).map((cell) => createCell(activeNotebook, cell.kind, cell.languageId, cell.value)))
      }
      activeNotebook.version++
      activeNotebook.isDirty = true
      updateIndexes(activeNotebook)
    }
    if (entry.type === "text") {
      const document = activeNotebook.cells.map((cell) => cell.document).find((item) => item.uri.toString() === (entry.uri as UriLike).toString())
      document?.setText(String(entry.text))
      for (const listener of textListeners) if (document) listener({ document })
    }
  }
  return true
}

function updateIndexes(notebook: ReturnType<typeof createNotebook>) {
  notebook.cells.forEach((cell, index) => {
    cell.index = index
  })
}

function executeSelectedCell() {
  const index = vscodeMock.window.activeNotebookEditor?.selection.start ?? 0
  const cell = activeNotebook.cellAt(index)
  cell.executionSummary = { executionOrder: ++executionOrder, success: true, timing: { startTime: 10, endTime: 12 } }
  // 原生执行摘要事件属于新文档版本，不能用旧版本事件绕过运行等待器。
  activeNotebook.version++
  for (const listener of notebookListeners) listener({ notebook: activeNotebook, cellChanges: [{ cell, executionSummary: cell.executionSummary }] })
}

type UriLike = { fsPath: string; fragment: string; scheme: string; toString(): string }
type ToolResult = { summary: string; data: Record<string, unknown> }
type NotebookEditor = { notebook: typeof activeNotebook; selection: { start: number; end: number }; revealRange(range: { start: number; end: number }): void }
type NotebookCell = {
  index: number
  notebook: ReturnType<typeof createNotebook>
  kind: number
  document: ReturnType<typeof createDocument>
  metadata: Record<string, unknown>
  outputs: Array<{ metadata: Record<string, unknown>; items: Array<{ mime: string; data: Uint8Array }>; outputIndex: number }>
  executionSummary?: { executionOrder?: number; success?: boolean; timing?: { startTime: number; endTime: number } }
}
