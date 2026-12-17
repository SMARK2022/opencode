import { createSimpleContext } from "./helper"
import type { PromptRef } from "../component/prompt"
import type { PromptInfo } from "../prompt/history"

const promptContext = createSimpleContext({
  name: "PromptRef",
  init: () => {
    let current: PromptRef | undefined
    // 原生输入会重建 parts；Session 切换时输入暂存，回填的归属也要跨页面保留。
    let refill: { sessionID: string; input: string } | undefined

    return {
      get current() {
        return current
      },
      refill(sessionID: string, value: PromptInfo) {
        if (!current) return
        current.set(value)
        refill = { sessionID, input: value.input }
      },
      releaseRefill(sessionID: string, clear: boolean) {
        if (refill?.sessionID !== sessionID) return
        if (clear && current?.current.input === refill.input) {
          current.set({ input: "", parts: [] })
        }
        refill = undefined
      },
      set(ref: PromptRef | undefined) {
        current = ref
      },
    }
  },
})

export const PromptRefProvider = promptContext.provider
export const usePromptRef = () => promptContext.use()
