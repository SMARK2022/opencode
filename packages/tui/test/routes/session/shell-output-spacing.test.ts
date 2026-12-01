import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import path from "path"

// #449 语义：bash 展开输出的命令与输出之间统一空行分隔，且不再有内联
// "Model context output" 标签——标题的 · returned to model 与上下文背景色已足够区分。
const sessionSource = readFileSync(
  path.join(import.meta.dir, "../../../src/routes/session/index.tsx"),
  "utf8",
)

describe("Session Shell output spacing", () => {
  test("Shell does not show 'Model context output' inline label", () => {
    expect(sessionSource).not.toContain("Model context output")
  })

  test("Shell body keeps consistent command/output spacing", () => {
    // 目标 Shell 容器使用 gap={1} 提供与折叠预览一致的空行分隔；
    // 源实现的 marginTop={1} 由这一容器级 gap 等价承担。
    const shellStart = sessionSource.indexOf("function Shell(props: ToolProps)")
    expect(shellStart).toBeGreaterThan(-1)
    const shellBody = sessionSource.slice(shellStart, shellStart + 6000)
    expect(shellBody).toContain("gap={1}")
    // 合成文本仅在存在输出时插入空行，展开态仍由原 gap 承担间距。
    expect(shellBody).toContain('if (!output()) return `$ ${stringValue(props.input.command) ?? ""}`')
    expect(shellBody).toContain('[`$ ${stringValue(props.input.command) ?? ""}`, "", output()].join("\\n")')
  })

  test("BlockTool uses one vertical spacing strategy", () => {
    const blockToolSource = sessionSource.slice(sessionSource.indexOf("function BlockTool("), sessionSource.indexOf("function Shell("))
    expect(blockToolSource).toContain("marginTop={1}")
    expect(blockToolSource).not.toContain("gap={1}")
  })

  // #458：继承源 session-integration 断言——scrollbox 视口裁剪由 helper 与粘底信号驱动
  test("scrollbox uses session viewport culling helper", () => {
    expect(sessionSource).toContain("shouldCullSessionViewport")
    expect(sessionSource).toContain("stuckToBottom: viewportStuckToBottom()")
    expect(sessionSource).toContain("viewportCulling={viewportCulling()}")
    expect(sessionSource).toContain("renderAfter={syncSessionViewportStuckToBottom}")
  })

  // 首块零内距与消息外距由 session-message-render 的真实帧覆盖，删除与恢复语义相反的源码断言。
})

// 主会话保留共享截断入口；真实预览与展开行为另由helper和headless BlockTool用例覆盖。
describe("Session collapsed preview sentinel removal", () => {
  test("notebook previewText drops the ellipsis sentinel row", () => {
    const notebookSource = readFileSync(
      path.join(import.meta.dir, "../../../src/routes/session/notebook-tool.tsx"),
      "utf8",
    )
    expect(notebookSource).not.toContain('[...lines.slice(0, maxLines), "…"].join("\\n")')
    expect(notebookSource).toContain('lines.slice(0, maxLines).join("\\n")')
  })

  test("previewDiff no longer pushes a sentinel context row", () => {
    const previewDiffSource = readFileSync(
      path.join(import.meta.dir, "../../../src/util/preview-diff.ts"),
      "utf8",
    )
    expect(previewDiffSource).not.toContain('body.push(" …")')
  })
})
