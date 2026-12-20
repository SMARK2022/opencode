import { describe, expect, test } from "bun:test"
import {
  createPromptHistory,
  isExitCommand,
  isNewCommand,
  movePromptHistory,
  pushPromptHistory,
} from "@/cli/cmd/run/prompt.shared"
import type { RunPrompt } from "@/cli/cmd/run/types"

function prompt(text: string, parts: RunPrompt["parts"] = []): RunPrompt {
  return { text, parts }
}

describe("run prompt shared", () => {
  test("filters blank prompts and dedupes consecutive history", () => {
    const out = createPromptHistory([prompt("   "), prompt("one"), prompt("one"), prompt("two"), prompt("one")])

    expect(out.items.map((item) => item.text)).toEqual(["one", "two", "one"])
    expect(out.index).toBeNull()
    expect(out.draft).toBe("")
  })

  test("push ignores blanks and dedupes only the latest item", () => {
    const base = createPromptHistory([prompt("one")])

    expect(pushPromptHistory(base, prompt("   ")).items.map((item) => item.text)).toEqual(["one"])
    expect(pushPromptHistory(base, prompt("one")).items.map((item) => item.text)).toEqual(["one"])
    expect(pushPromptHistory(base, prompt("two")).items.map((item) => item.text)).toEqual(["one", "two"])
  })

  test("restores the draft after browsing", () => {
    const base = createPromptHistory([prompt("one"), prompt("two")])

    const up = movePromptHistory(base, -1, "draft")
    expect(up.apply).toBe(true)
    expect(up.text).toBe("two")
    expect(up.state.index).toBe(1)
    expect(up.state.draft).toBe("draft")

    const older = movePromptHistory(up.state, -1, "two")
    expect(older.apply).toBe(true)
    expect(older.text).toBe("one")
    expect(older.state.index).toBe(0)

    const newer = movePromptHistory(older.state, 1, "one")
    expect(newer.apply).toBe(true)
    expect(newer.text).toBe("two")
    expect(newer.state.index).toBe(1)

    const draft = movePromptHistory(newer.state, 1, "two")
    expect(draft.apply).toBe(true)
    expect(draft.text).toBe("draft")
    expect(draft.state.index).toBeNull()
  })

  test("restores wide text", () => {
    const base = createPromptHistory([prompt("one"), prompt("中文")])

    const latest = movePromptHistory(base, -1, "草稿")
    expect(latest.apply).toBe(true)
    expect(latest.text).toBe("中文")

    const older = movePromptHistory(latest.state, -1, "中文")
    expect(older.apply).toBe(true)
    expect(older.text).toBe("one")

    const newer = movePromptHistory(older.state, 1, "one")
    expect(newer.apply).toBe(true)
    expect(newer.text).toBe("中文")

    const draft = movePromptHistory(newer.state, 1, "中文")
    expect(draft.apply).toBe(true)
    expect(draft.text).toBe("草稿")
  })

  test("recognizes exit commands", () => {
    expect(isExitCommand("/exit")).toBe(true)
    expect(isExitCommand(" /Quit ")).toBe(true)
    expect(isExitCommand("/quit now")).toBe(false)
  })

  test("recognizes the new-session command", () => {
    expect(isNewCommand("/new")).toBe(true)
    expect(isNewCommand(" /NEW ")).toBe(true)
    expect(isNewCommand("/new now")).toBe(false)
  })
})
