import { createEffect, createMemo, createResource, mapArray, on } from "solid-js"
import type { AssistantMessage, Message, SessionRequestUsageGetResponse } from "@opencode-ai/sdk/v2"

// SDK 允许特殊数值的 wire 字符串，只有确认的数字才能参与累计。
export function requestTotals(usage: SessionRequestUsageGetResponse) {
  const tokens = usage.tokens
  if (
    typeof tokens.input !== "number" ||
    typeof tokens.output !== "number" ||
    typeof tokens.reasoning !== "number" ||
    typeof tokens.cache.read !== "number" ||
    typeof tokens.cache.write !== "number" ||
    typeof usage.cost !== "number"
  ) return undefined
  return {
    input: tokens.input + tokens.cache.read + tokens.cache.write,
    inputPure: tokens.input,
    output: tokens.output + tokens.reasoning,
    cost: usage.cost,
  }
}

export function createRequestUsage(input: {
  messages: () => readonly Message[]
  mounted: (id: string) => boolean
  list: (sessionID: string, limit: number) => Promise<SessionRequestUsageGetResponse[] | undefined>
  get: (sessionID: string, requestID: string) => Promise<SessionRequestUsageGetResponse | undefined>
}) {
  // 只索引消息身份；统计由后端账本提供，不读取 Part 正文或按分页窗口重算费用。
  const groups = createMemo(() => {
    const result = new Map<string, AssistantMessage[]>()
    for (const message of input.messages()) {
      if (message.role !== "assistant") continue
      const group = result.get(message.parentID)
      if (group) {
        group.push(message)
        continue
      }
      result.set(message.parentID, [message])
    }
    return result
  })
  // 同一轮页面挂载只读一次账本。单条更新和没有账本的旧历史用精确查询。
  let batch: {
    sessionID: string
    count: number
    page?: Promise<Map<string, SessionRequestUsageGetResponse> | undefined>
  } | undefined
  async function load(sessionID: string, requestID: string) {
    if (batch?.sessionID !== sessionID) batch = { sessionID, count: 0 }
    const current = batch
    current.count++
    await Promise.resolve()
    if (batch === current) batch = undefined
    if (current.count > 1) {
      current.page ??= input.list(sessionID, current.count)
        .then((rows) => rows && new Map(rows.map((row) => [row.requestID, row])))
      const page = await current.page
      if (!page || page.has(requestID)) return page?.get(requestID)
    }
    return input.get(sessionID, requestID)
  }

  // 资源跟随当前消息窗口。正文卸载保留完成值和在途读取，重挂时只刷新变更的请求。
  const resources = mapArray(() => [...groups().keys()], (requestID) => {
    const group = () => groups().get(requestID) ?? []
    const visible = createMemo(() =>
      group().some((message) =>
        input.mounted(message.id) &&
        (message.error?.name === "MessageAbortedError" ||
          (message.finish && !["tool-calls", "unknown"].includes(message.finish))),
      ),
    )
    const version = createMemo((previous: string | undefined) => {
      if (!visible()) return previous
      return group()
        .map((message) => `${message.id}@${message.time.completed ?? "running"}`)
        .join(",")
    })
    const [usage, { refetch }] = createResource(version, () => load(group()[0].sessionID, requestID))
    createEffect(on(visible, (shown) => {
      if (shown && !usage.loading && (usage.error || !usage())) void refetch()
    }, { defer: true }))
    return { requestID, usage, visible }
  })
  return createMemo(() => new Map(
    resources().filter((row) => row.visible()).map((row) => [row.requestID, row.usage]),
  ))
}
