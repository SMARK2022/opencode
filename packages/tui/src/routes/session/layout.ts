import type { Renderable, ScrollBoxRenderable } from "@opentui/core"

// #184：常量按 tip Session 主列/滚动条实测 chrome 校准
// #184：会话消息可读宽度的唯一公式，避免终端估值漂移
export const SESSION_SIDEBAR_WIDTH = 42

// #184：tip 主列 paddingLeft2+paddingRight1=3
const SESSION_MAIN_HORIZONTAL_PADDING = 3
// 消息左边框占 1 列，TextPart 与推理内容再内缩 3 列；共享预算必须计入恢复的外框。
const SESSION_MESSAGE_LEFT_CHROME = 4
// viewport/content各留一列，原生vertical track作为横向兄弟另占一列。
const SESSION_SCROLLBAR_GUTTER = 3

export const sessionMessageContentWidth = (input: {
  terminalWidth: number
  sidebarInLayout: boolean
  scrollbarEnabled: boolean
}) => {
  // #184：overlay 侧栏不扣宽；仅 docked 时减 SIDEBAR
  const sidebar = input.sidebarInLayout ? SESSION_SIDEBAR_WIDTH : 0
  const scroll = input.scrollbarEnabled ? SESSION_SCROLLBAR_GUTTER : 0
  // #184：至少 1 列，防止 Yoga 负数
  return Math.max(
    1,
    input.terminalWidth - sidebar - SESSION_MAIN_HORIZONTAL_PADDING - SESSION_MESSAGE_LEFT_CHROME - scroll,
  )
}

export type MessageView =
  | number
  | "auto"
  | "selection"
  | undefined

export function messageHeight(view: MessageView) {
  return typeof view === "number" ? view : "auto"
}

// 只有内容增高或打开会话补滚时才使用贴底容差。
export function viewportStuckToBottom(scroll: ScrollBoxRenderable, maximum = Infinity) {
  const previous = Math.max(0, scroll.scrollHeight - scroll.viewport.height)
  return scroll.scrollTop >= previous - (maximum > previous ? scroll.stickyScrollTolerance : 0)
}

// 消息按 Yoga 纵坐标排序。绘制前补齐本屏，提交后按同一坐标保留上下各一屏。
export function visibleRows(rows: Renderable[], top: number, bottom: number) {
  let start = 0
  let end = rows.length
  while (start < end) {
    const mid = (start + end) >>> 1
    const node = rows[mid].getLayoutNode()
    if (node.getComputedTop() + node.getComputedHeight() <= top) start = mid + 1
    else end = mid
  }
  while (end < rows.length && rows[end].getLayoutNode().getComputedTop() < bottom) end++
  return rows.slice(start, end)
}
