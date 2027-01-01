import { createEffect, createMemo, createResource, mapArray, on } from "solid-js"
import type { Message, SessionRequestUsageGetResponse } from "@opencode-ai/sdk/v2"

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
  const groups = createMemo(() => Map.groupBy(
    input.messages().filter((message) => message.role === "assistant"),
    (message) => message.parentID,
  ))
  // 同一轮页面挂载只读一次账本。单条更新和没有账本的旧历史用精确查询。
  let batch: {
    sessionID: string
    count: number
    page?: Promise<Map<string, SessionRequestUsageGetResponse> | undefined>
  } | undefined

  // 资源跟随当前消息窗口。正文卸载保留完成值和在途读取，重挂时只刷新变更的请求。
  const resources = mapArray(() => [...groups().keys()], (requestID) => {
    const version = createMemo(() => {
      const group = groups().get(requestID)
      if (!group?.some((message) =>
        input.mounted(message.id) &&
        (message.error?.name === "MessageAbortedError" ||
          (message.finish && !["tool-calls", "unknown"].includes(message.finish))),
      )) return undefined
      return group.map((message) => `${message.id}@${message.time.completed ?? "running"}`).join(",")
    })
    const visible = createMemo(() => version() !== undefined)
    const latest = createMemo((previous: string | undefined) => version() ?? previous)
    const [usage, { refetch }] = createResource(latest, async () => {
      const sessionID = groups().get(requestID)![0].sessionID
      if (batch?.sessionID !== sessionID) batch = { sessionID, count: 0 }
      const current = batch
      current.count++
      await Promise.resolve()
      if (batch === current) batch = undefined
      if (current.count === 1) return input.get(sessionID, requestID)
      current.page ??= input.list(sessionID, current.count)
        .then((rows) => rows && new Map(rows.map((row) => [row.requestID, row])))
      const page = await current.page
      if (!page) return undefined
      return page.get(requestID) ?? input.get(sessionID, requestID)
    })
    createEffect(on(visible, (shown) => {
      if (shown && !usage.loading && (usage.error || !usage())) void refetch()
    }, { defer: true }))
    return { requestID, usage, visible }
  })
  return createMemo(() => new Map(
    resources().filter((row) => row.visible()).map((row) => [row.requestID, row.usage]),
  ))
}
