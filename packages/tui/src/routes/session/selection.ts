import { MarkdownRenderable, Selection, TextRenderable, type CliRenderer, type Renderable, type ScrollBoxRenderable } from "@opentui/core"
import type { Projections } from "../../util/rich-markdown"

function ancestor(node: Renderable | null, parent: Renderable) {
  while (node && node.parent !== parent) node = node.parent
  return node
}

export function* descendants(root: Renderable) {
  const stack = [root]
  for (let node = stack.pop(); node; node = stack.pop()) {
    yield node
    stack.push(...node.getChildren())
  }
}

// 让 OpenTUI 合并同一行的列表标记、表格和富文本，复制结果与终端显示一致。
export function selectContent(body: Renderable) {
  body.updateFromLayout()
  const full = new Selection(body, { x: body.x, y: body.y - 1 }, { x: body.x + body.width, y: body.y + body.height })
  for (const node of descendants(body)) {
    node.updateFromLayout()
    if (node.selectable) {
      full.touchedRenderables.push(node)
      if (node.onSelectionChanged(full)) full.selectedRenderables.push(node)
    }
  }
  return full
}

export function measureContent(renderer: CliRenderer, scroll: ScrollBoxRenderable) {
  // 原位换字可能只标脏文本节点。先提交本会话的脏文本，避免用上帧的长输出计算折叠后的窗口。
  for (const node of renderer.getLifecyclePasses()) {
    if (!(node instanceof TextRenderable) || !node.textNode.isDirty) continue
    if (ancestor(node, scroll.content)) node.onLifecyclePass()
  }
  if (renderer.root.getLayoutNode().isDirty()) renderer.root.calculateLayout()
}

export type Middle = Map<Renderable, { body: Renderable; source: string }>

export function selectionRange(
  renderer: CliRenderer,
  scroll: ScrollBoxRenderable,
  middle: WeakMap<Selection, Middle>,
  projections: Projections,
) {
  const selection = renderer.getSelection()
  if (!selection?.isActive) return undefined
  const hosts = middle.get(selection)
  if (hosts) restore(renderer, scroll, selection, hosts, projections)
  const viewport = scroll.viewport
  const range = { top: Infinity, bottom: -Infinity }
  if (selection.isDragging) {
    range.top = Math.min(selection.anchor.y, viewport.screenY)
    range.bottom = Math.max(selection.anchor.y + 1, viewport.screenY + viewport.height)
  }
  for (const selected of selection.selectedRenderables) {
    const node = ancestor(selected, scroll.content)
    if (!node) continue
    range.top = Math.min(range.top, node.screenY)
    range.bottom = Math.max(range.bottom, node.screenY + node.height)
  }
  const edges = selection.isDragging ? scroll.getChildren().values() : hosts?.keys().map((host) => host.parent)
  const crossed = (edges ?? [].values())
    .filter((row) => row !== null)
    .filter((row) => row.screenY > range.top && row.screenY + row.height < range.bottom)
    .filter((row) => !intersects(row, viewport.screenY, viewport.screenY + viewport.height))
  return { ...range, dragging: selection.isDragging, crossed }
}

export function intersects(child: Renderable, top: number, bottom: number) {
  return child.screenY < bottom && child.screenY + child.height > top
}

function restore(renderer: CliRenderer, scroll: ScrollBoxRenderable, selection: Selection, hosts: Middle, projections: Projections) {
  const changed = [...hosts].filter(([host, part]) => part.body.parent !== host && ancestor(host, renderer.root))
  if (!changed.length) return
  const selected = selection.selectedRenderables.filter((node) => ancestor(node, renderer.root))
  const touched = selection.touchedRenderables.filter((node) => ancestor(node, renderer.root))
  for (const [host, part] of changed) {
    part.body = host.getChildren()[0]
    const full = transferSelection(renderer, scroll, part.body, part.source, projections)
    if (!full) continue
    selected.push(...full.selectedRenderables)
    touched.push(...full.touchedRenderables)
  }
  selection.updateSelectedRenderables(selected)
  selection.updateTouchedRenderables(touched)
}

function transferSelection(renderer: CliRenderer, scroll: ScrollBoxRenderable, body: Renderable, source: string, projections: Projections) {
  if (projections.has(body)) return selectContent(body)
  if (!(body instanceof MarkdownRenderable)) return undefined
  // 先交接松开时的字符范围，再恢复同一 Part 后续追加的内容。
  const current = body.content
  try {
    body.content = source
    measureContent(renderer, scroll)
    return selectContent(body)
  } finally {
    body.content = current
  }
}
