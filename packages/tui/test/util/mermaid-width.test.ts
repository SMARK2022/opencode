import { expect, test } from "bun:test"
import { render, type DiagramKind } from "lovely-mermaid"
import { MarkdownRenderable, SyntaxStyle, TextBuffer } from "@opentui/core"
import { createTestRenderer, MockTreeSitterClient } from "@opentui/core/testing"
import { richMarkdown } from "../../src/util/rich-markdown"

const long = "Begin" + "ExampleText".repeat(9) + "TailXYZ"
const examples = {
  flowchart: `flowchart LR\nA["${long}"] --> 2`,
  state: `stateDiagram-v2\nstate "${long}" as A\nA --> B`,
  class: `classDiagram\nclass Alpha {\n+String ${long}\n}\nAlpha --> Beta`,
  er: `erDiagram\nALPHA {\nstring ${long}\n}\nALPHA ||--o{ BETA : owns`,
  sequence: `sequenceDiagram\nA->>B: ${long}`,
  pie: `pie\n"${long}" : 1\n"B" : 2`,
  mindmap: `mindmap\n  root\n    ${long}`,
  timeline: `timeline\n  2026 : ${long}`,
  gitgraph: `gitGraph\n commit id: "${long}"`,
} satisfies Record<DiagramKind, string>

function draw(source: string, maxWidth: number) {
  const art = render(source, { maxWidth })
  if (!art) throw new Error("Missing diagram")
  expect(art.warnings).toEqual([])
  expect(art.width).toBeLessThanOrEqual(maxWidth)
  expect(art.styled.map((row) => row.map((span) => span.text).join(""))).toEqual(art.plain)
  for (const line of art.plain) expect(Bun.stringWidth(line)).toBeLessThanOrEqual(maxWidth)
  expect(art.plain.join("")).not.toMatch(/…|<br\s*\/?>/i)
  return art.plain
}

for (const [name, source] of Object.entries(examples)) {
  test(`Mermaid ${name} retains the full label within the viewport`, () => {
    for (const width of [40, 60, 80, 96, 120]) {
      const rows = draw(source, width)
      expect(rows.join("").replace(/[^a-zA-Z]/g, "")).toContain(long)
    }
  })
}

test("sequence: mandatory breaks, long messages, activation, self reply and notes", () => {
  const src = [
    "sequenceDiagram", "autonumber", "participant A as Start<br/>Client",
    "participant B as 中文服务", "participant C as Worker",
    "loop Exchange", "A->>+B: 上行消息<br/>请求参数",
    "B->>B: 读取缓存<br />刷新缓存", "B-->>-A: 成功",
    "Note over B,C: 记录<br>确认", "end",
  ].join("\n")
  const lines = draw(src, 60)
  for (const [one, two] of [["Start", "Client"], ["上行消息", "请求参数"],
    ["读取缓存", "刷新缓存"], ["记录", "确认"]]) {
    const first = lines.findIndex((s) => s.includes(one))
    expect(first).toBeGreaterThanOrEqual(0)
    expect(lines[first + 1]).toContain(two)
  }
  expect(lines.join("")).toContain("║")
  expect(lines.join("")).toContain("◄")
  expect(lines.join("")).toContain("▶")
})

test("Markdown rerenders the same diagram at narrow, wide and narrow widths", async () => {
  const app = await createTestRenderer({ width: 48, height: 32, useThread: false, consoleMode: "disabled" })
  const style = SyntaxStyle.create()
  const client = new MockTreeSitterClient()
  const rich = richMarkdown(app.renderer, () => "#ffffff")
  const md = new MarkdownRenderable(app.renderer, {
    content: "```mermaid\nsequenceDiagram\nA->>B: Alpha<br/>" + long + "\n```",
    markdown: rich.syntax,
    renderNode: rich.renderNode,
    syntaxStyle: style,
    treeSitterClient: client,
    internalBlockMode: "top-level",
  })
  try {
    app.renderer.root.add(md)
    const frame = async (width: number) => {
      app.resize(width, 32)
      await app.renderOnce()
      await app.renderOnce()
      const text = app.captureCharFrame()
      expect(text).toContain("▶")
      expect(text).not.toMatch(/sequenceDiagram|<br|…/)
      expect(text.replace(/[^a-zA-Z]/g, "")).toContain("Alpha" + long)
      return text
    }
    const small = await frame(48)
    const large = await frame(128)
    expect(large).toContain(long)
    expect(small).not.toContain(long)
    expect(await frame(48)).toBe(small)
  } finally {
    app.renderer.destroy()
    style.destroy()
    await client.destroy()
  }
})

test("graph reflows branches, returns and grouped decisions without dropping edges", () => {
  const source = [
    "flowchart LR",
    'A["Start<br/>入口"] -.->|first| B["Middle"]',
    'B -.->|second| C["Target"]',
    'A -.->|a very long edge with multiple words and an END marker| C',
    'C -.->|return| A',
    'C -.->|last| D["Finish"]',
  ].join("\n")
  for (const width of [40, 60, 80, 120]) {
    const rows = draw(source, width)
    const text = rows.join("\n")
    expect(text.match(/[▲▼▶]/g)).toHaveLength(5)
    for (const word of ["Start", "入口", "END", "Finish"]) expect(text).toContain(word)
    expect(rows.find((line) => line.includes("Start"))).not.toContain("入口")
  }
  const grouped = draw(
    "flowchart TD\nsubgraph G[Group]\nA{Check} -->|Yes| B[Save]\nA -->|No| C[Retry]\nend\nC --> A",
    60,
  ).join("\n")
  for (const word of ["Group", "Check", "Yes", "No", "Save", "Retry"]) expect(grouped).toContain(word)
})

test("layout keeps full member lists, branch names, mandatory breaks and title", () => {
  const fields = Array.from({ length: 12 }, (_, i) => `+String member${i}`).join("\n")
  expect(draw(`classDiagram\nclass Model {\n${fields}\n}`, 40).join("")).toContain("member11")
  const git = draw(`gitGraph\ncommit id: "first"\nbranch feature\ncommit id: "${long}"\ncheckout main\nmerge feature`, 40)
  expect(git.join("")).toContain("feature")
  expect(git.join("").match(/●/g)).toHaveLength(3)
  const rows = draw(`---\ntitle: ${long}\n---\nflowchart TD\nA["甲<br/>乙"] --> B`, 40)
  expect(rows.join("")).toContain("TailXYZ")
  expect(rows[rows.findIndex((s) => s.includes("甲")) + 1]).toContain("乙")
})

test("wraps at a clause boundary rather than leaving an orphan fragment", () => {
  const rows = draw("sequenceDiagram\nA->>B: ID 使用外部映射值，Seq 固定为 0", 34)
  const index = rows.findIndex((line) => line.includes("ID 使用外部映射值，"))
  expect(index).toBeGreaterThan(-1)
  expect(rows[index]).not.toContain("Seq")
  expect(rows[index + 1]).toContain("Seq 固定为 0")
})

test("single lifeline can send itself a multiline message", () => {
  const image = draw("sequenceDiagram\nA->>A: Fetch<br/>Write", 40).join("\n")
  expect(image).toContain("Fetch")
  expect(image).toContain("Write")
  expect(image).toContain("◄")
})

test("Git branches stay legible when lane markers exceed the available width", () => {
  const branches = Array.from({ length: 20 }, (_, i) => `branch feat${i}\ncommit id: "label${i}"`)
  const text = draw(["gitGraph", "commit", ...branches].join("\n"), 40).join("\n")
  expect(text).toContain("feat19")
  expect(text).toContain("label19")
  expect(text.match(/●/g)).toHaveLength(21)
})

test("branch captions reflow as a graph even past the old 24-column cutoff", () => {
  const source = [
    "flowchart TD",
    'A{审核} -->|通过| B[发布]',
    'A -->|需要补充更多信息后才能再次提交| C[修改]',
    'C -->|重新申请| A',
  ].join("\n")
  for (const width of [40, 80, 120, 200]) {
    const text = draw(source, width).join("\n")
    expect(text).toContain("╔")
    expect(text).toContain("┌")
    expect(text).toContain("修改")
    expect(text).toContain("重新申请")
    expect(text.replace(/[\s\u2500-\u257f▶◄▲▼]/g, "")).toContain("需要补充更多信息后才能再次提交")
  }
})

test("wide and nested diagrams still draw boxes and links within the viewport", () => {
  const sources = [
    "flowchart LR\n" + Array.from({ length: 18 }, (_, i) => `N${i}[Item${i}]`).join(" --> "),
    "flowchart TD\nsubgraph Inner[An unusually long group containing decisions]\nA{Start} -->|Keep<br/>going| B[Finish]\nend",
    "flowchart TD\nRoot[Root] --> " + Array.from({ length: 18 }, (_, i) => `N${i}[Item${i}]`).join(" & "),
  ]
  for (const source of sources) {
    for (const width of [80, 120, 200]) {
      const text = draw(source, width).join("\n")
      expect(text).toContain("┌")
      expect(text).toMatch(/[▼▲◄▶]/)
      if (source.includes("subgraph")) {
        for (const word of ["unusually", "Keep", "going", "Finish"]) expect(text).toContain(word)
      } else {
        expect(text).toContain("Item17")
      }
    }
  }
})

test("participant headers and all messages stay visible within a narrow viewport", () => {
  const source = "sequenceDiagram\n" + Array.from({ length: 18 }, (_, i) => `P${i}->>P${i + 1}: Next`).join("\n")
  const rows = draw(source, 80)
  expect(rows.join("")).toContain("P18")
  expect(rows.join("")).toContain("┌")
  expect(rows.join("").match(/▶/g)).toHaveLength(18)
})

test("repeated captions on distinct edges survive routing around a cycle", () => {
  const text = draw("flowchart TD\nA{Choice} -->|yes| B\nA -->|no| C\nB -->|yes| C\nC -->|yes| B", 120)
  expect(text.join("").match(/yes/g)).toHaveLength(3)
})

test("Mermaid reserves the final diagram height on the very first frame of a resize", async () => {
  const app = await createTestRenderer({ width: 118, height: 110, useThread: false, consoleMode: "disabled" })
  const style = SyntaxStyle.create()
  const client = new MockTreeSitterClient()
  const rich = richMarkdown(app.renderer, () => "#ffffff")
  const src = ["sequenceDiagram", ...Array.from({ length: 9 }, (_, i) =>
    `A->>B: ${i} A long status update for the remote participant<br/>next step is ready`,
  )].join("\n")
  const md = new MarkdownRenderable(app.renderer, {
    content: "```mermaid\n" + src + "\n```", syntaxStyle: style,
    markdown: rich.syntax, renderNode: rich.renderNode, treeSitterClient: client,
    internalBlockMode: "top-level",
  })
  try {
    app.renderer.root.add(md)
    for (const width of [118, 40, 118, 40]) {
      app.resize(width, 110)
      await app.renderOnce()
      const first = app.captureCharFrame()
      expect(first.match(/▶/g)).toHaveLength(9)
      expect(first).not.toMatch(/sequenceDiagram|<br/)
      await app.renderOnce()
      expect(app.captureCharFrame() === first).toBe(true)
    }
  } finally {
    app.renderer.destroy()
    style.destroy()
    await client.destroy()
  }
})

for (const mode of ["unicode", "wcwidth"] as const) {
  test(`Mermaid measures complete graphemes in ${mode} cells`, () => {
    const buffer = TextBuffer.create(mode)
    const label = "👩‍🚀".repeat(21) + "END"
    const measure = (s: string) => {
      buffer.setText(s)
      return buffer.length
    }
    try {
      for (const source of [`mindmap\n  ${label}`, `sequenceDiagram\nA->>B: ${label}`, `flowchart TD\nA["${label}"]`]) {
        const art = render(source, { maxWidth: 80, measure })
        if (!art) throw new Error("Missing diagram")
        for (const line of art.plain) expect(measure(line)).toBeLessThanOrEqual(80)
        expect(art.plain.join("").replace(/[\s│]/g, "")).toContain(label)
      }
    } finally {
      buffer.destroy()
    }
  })
}

test("deep mindmap retains the last descendant and returning sibling branches", () => {
  const tree = Array.from({ length: 42 }, (_, i) => " ".repeat(i + 1) + `parent${i}`)
  const siblings = Array.from({ length: 42 }, (_, i) => " ".repeat(42 - i) + `sibling${41 - i}`)
  const text = draw(["mindmap", ...tree, " ".repeat(43) + "deep", ...siblings].join("\n"), 40).join("\n")
  expect(text).toMatch(/parent41[\s\S]*deep[\s\S]*sibling41[\s\S]*sibling0/)
})

test("a dense flowchart keeps every endpoint and long connection visible", () => {
  const nodes = Array.from({ length: 90 }, (_, i) => `N${i}[Node${i}]`)
  const edges = Array.from({ length: 45 }, (_, i) => `N${i} -->|a long connection description needing space| N${i + 45}`)
  const src = ["flowchart TD", ...nodes, ...edges].join("\n")
  for (const width of [40, 80, 120, 200]) {
    const image = draw(src, width).join("\n")
    expect(image.match(/[▶▼]/g)).toHaveLength(45)
    expect(image.match(/Node\d+/g)).toHaveLength(90)
    expect(image.replace(/[\s│─├┼└╎┤▶┌┐┘]/g, "").match(/space/g)).toHaveLength(45)
  }
})

test("Git history draws cross-band fork and merge endpoints at 40 columns", () => {
  const branches = Array.from({ length: 42 }, (_, i) => `branch feat${i}\ncommit id: "label${i}"`)
  const source = ["gitGraph", 'commit id: "base"', ...branches, "checkout main", 'merge feat41 id: "merged"'].join("\n")
  const image = draw(source, 40).join("\n")
  expect(image.match(/●/g)).toHaveLength(44)
  expect(image).toMatch(/◄\s+feat41/)
  expect(image).toMatch(/►\s+main/)
  expect(image).toContain("label41")
})

test("wcwidth panel capacity accounts for ZWJ aliases wider than two cells", () => {
  const buffer = TextBuffer.create("wcwidth")
  const measure = (text: string) => {
    buffer.setText(text)
    return buffer.length
  }
  try {
    const participants = Array.from({ length: 18 }, (_, i) => `participant A${i} as 👩‍🚀${i}`)
    const messages = Array.from({ length: 17 }, (_, i) => `A${i}->>A${i + 1}: Full`)
    const src = ["sequenceDiagram", ...participants, ...messages].join("\n")
    for (const maxWidth of [40, 80, 120]) {
      const rows = render(src, { maxWidth, measure })?.plain ?? []
      expect(rows.join("").match(/▶/g)).toHaveLength(17)
      expect(Math.max(...rows.map(measure))).toBeLessThanOrEqual(maxWidth)
    }
  } finally {
    buffer.destroy()
  }
})

test("hard breaks in labels stay separate from statement names and inline links", () => {
  const message = draw("sequenceDiagram\nClick->>B: up<br/>down", 80)
  expect(message[message.findIndex(s => s.includes("up")) + 1]).toContain("down")
  const nodes = draw('flowchart TD\nA[Hello]\nclick A "url"; B[one<br>two]', 80)
  expect(nodes[nodes.findIndex(s => s.includes("one")) + 1]).toContain("two")
})

test("cherry-picked IDs and tags wrap rather than disappearing", () => {
  const src = `gitGraph\ncommit id: "first"\ncherry-pick id: "${long}" tag: "${long}Tag"`
  const text = draw(src, 80).join("").replace(/[^a-zA-Z]/g, "")
  expect(text).toContain(long + "Tag")
})

test("side notes sharing a gap do not exclude a multi-panel sequence", () => {
  const names = Array.from("ABCDEFGHIJKLMNOPQRSTU", (s) => `participant ${s}`)
  const source = ["sequenceDiagram", ...names, "A->>B: ok", "Note left of A: x", "Note right of A: y", "Note left of B: z"]
  for (const width of [40, 80, 120]) {
    const image = draw(source.join("\n"), width).join("\n")
    for (const text of ["x", "y", "z", "U", "▶"]) expect(image).toContain(text)
  }
})

test("member compartments share the native glyph budget with connectors", () => {
  const buffer = TextBuffer.create("wcwidth")
  try {
    const measure = (s: string) => {
      buffer.setText(s)
      return buffer.length
    }
    const edges = Array.from({ length: 27 }, (_, i) => `A --> N${i} : long`)
    const source = ["classDiagram", "class A {", "+String 👩‍🚀", "}", ...edges].join("\n")
    const rows = render(source, { maxWidth: 40, measure })?.plain ?? []
    expect(rows.join("")).toContain("👩‍🚀")
    expect(Math.max(...rows.map(measure))).toBeLessThanOrEqual(40)
    expect(rows.join("").match(/▶/g)).toHaveLength(27)
  } finally {
    buffer.destroy()
  }
})

test("quoted Click message breaks at the label, not the participant", () => {
  const rows = draw('sequenceDiagram\nClick ->> B: "up<br/>down"', 80)
  expect(rows[rows.findIndex(line => line.includes("up")) + 1]).toContain("down")
})

test("flowchart labels after a Link node keep their hard breaks", () => {
  const rows = draw('flowchart TD\nLink --> B["up<br/>down"]', 80)
  expect(rows[rows.findIndex(line => line.includes("up")) + 1]).toContain("down")
})

test("a horizontal chain respects the native width of an indivisible node label", () => {
  const buffer = TextBuffer.create("wcwidth")
  try {
    const measure = (s: string) => {
      buffer.setText(s)
      return buffer.length
    }
    const nodes = Array.from({ length: 11 }, (_, i) => `N${i + 1}`)
    const source = `flowchart LR\nA["👨‍👩‍👧"] -->|Y| ${nodes.join(" --> ")}`
    const rows = render(source, { maxWidth: 120, measure })?.plain ?? []
    expect(Math.max(...rows.map(measure))).toBeLessThanOrEqual(120)
    expect(rows.join("")).toContain("👨‍👩‍👧")
    expect(rows.join("").match(/▶/g)).toHaveLength(11)
  } finally {
    buffer.destroy()
  }
})

test("one-cell lines of a note stay together on the requested side", () => {
  const src = "sequenceDiagram\nA->>B: ok\nNote left of A: x<br/>m\nNote right of A: y<br/>n"
  for (const width of [40, 80, 120]) {
    const rows = render(src, { maxWidth: width })?.plain ?? []
    const at = rows.find(line => line.includes("├"))?.indexOf("├") ?? -1
    const left = rows.map(line => line.slice(0, at).trim())
    const right = rows.map(line => line.slice(at + 1).trim())
    expect(left.join("\n")).toContain("│ x │\n│ m │")
    expect(right.join("\n")).toMatch(/│ y │.*\n│ n │/)
  }
})

test("over notes keep an eight-cell grapheme and the next hard line inside the frame", () => {
  const buffer = TextBuffer.create("wcwidth")
  const measure = (s: string) => {
    buffer.setText(s)
    return buffer.length
  }
  try {
    const family = "👨‍👩‍👧‍👦"
    const names = Array.from("ABCDEFGHIJKLMNOPQRSTU", (id) => `participant ${id}`)
    for (const width of [40, 80, 120]) {
      for (const participants of [[], names]) {
        const source = ["sequenceDiagram", ...participants, "A->>B: ok", `Note over A: ${family}<br/>end`]
        const rows = render(source.join("\n"), { maxWidth: width, measure })?.plain ?? []
        const i = rows.findIndex(row => row.includes(family))
        expect(rows[i + 1]).toContain("end")
        expect(measure(rows[i])).toBe(measure(rows[i - 1]))
        expect(Math.max(...rows.map(measure))).toBeLessThanOrEqual(width)
      }
    }
  } finally {
    buffer.destroy()
  }
})

test("note columns fit a complete word on each hard line before wrapping", () => {
  for (const anchor of ["over A", "over B", "over C", "over A,B", "over B,C", "left of B", "right of B"]) {
    const src = `sequenceDiagram\nA->>B: ok\nB->>C: ok\nNote ${anchor}: Authentication<br/>Authorization`
    for (const width of [40, 80, 120, 200]) {
      const rows = draw(src, width)
      const at = rows.findIndex(row => row.includes("Authentication"))
      expect(at).toBeGreaterThan(0)
      expect(rows[at + 1]).toContain("Authorization")
    }
  }
})

test("one shared interval fits both the message and the note in either order", () => {
  const message = "A->>B: AuthenticationResponseReceived"
  const note = "Note over A: Authentication<br/>Authorization"
  for (const items of [[message, note], [note, message]]) {
    const lines = draw(["sequenceDiagram", ...items].join("\n"), 40)
    expect(lines.join("\n")).toContain("AuthenticationResponseReceived")
    const first = lines.findIndex(line => line.includes(" Authentication "))
    expect(lines[first + 1]).toContain("Authorization")
  }
})
