import { TextRenderable, type CliRenderer, type Renderable, type ScrollBoxRenderable } from "@opentui/core"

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

export function measureContent(renderer: CliRenderer, scroll: ScrollBoxRenderable) {
  // 原位换字可能只标脏文本节点。先提交本会话的脏文本，避免用上帧的长输出计算折叠后的窗口。
  for (const node of renderer.getLifecyclePasses()) {
    if (!(node instanceof TextRenderable) || !node.textNode.isDirty) continue
    if (ancestor(node, scroll.content)) node.onLifecyclePass()
  }
  if (renderer.root.getLayoutNode().isDirty()) renderer.root.calculateLayout()
}

export function selectionRange(renderer: CliRenderer, scroll: ScrollBoxRenderable) {
  const selection = renderer.getSelection()
  if (!selection?.isActive) return undefined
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
  const crossed = scroll.getChildren().values()
    .filter((row) => row.screenY > range.top && row.screenY + row.height < range.bottom)
    .filter((row) => !intersects(row, viewport.screenY, viewport.screenY + viewport.height))
  return { ...range, crossed }
}

export function intersects(child: Renderable, top: number, bottom: number) {
  return child.screenY < bottom && child.screenY + child.height > top
}
