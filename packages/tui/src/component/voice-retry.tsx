import type { TextareaRenderable } from "@opentui/core"
import { createSignal, For, Show } from "solid-js"
import { useTuiConfig } from "../config"
import { selectedForeground, useTheme } from "../context/theme"
import { useBindings } from "../keymap"
import type { PromptVoiceInput } from "../prompt-voice-input"

export function VoiceRetry(props: {
  controller: ReturnType<typeof PromptVoiceInput.createVoiceInputController>
  target?: TextareaRenderable
  shortcut: string
}) {
  const { theme } = useTheme()
  const config = useTuiConfig()
  const [collapsed, setCollapsed] = createSignal(false)
  const [selected, setSelected] = createSignal("Retry")
  const move = () => setSelected((value) => value === "Retry" ? "Discard" : "Retry")
  function choose(label: string) {
    if (!props.target) return
    if (label === "Retry") {
      void props.controller.retry()
      return
    }
    void props.controller.abort()
  }

  useBindings(() => ({
    target: () => props.target,
    enabled: !!props.target,
    // 仅在原输入框聚焦时优先于弹窗提交和问答退出。
    priority: 2,
    commands: [{ name: "prompt.voice.toggle", title: "Voice options", run: () => setCollapsed(false) }],
    bindings: collapsed() ? config.keybinds.get("prompt.voice.toggle") : [
      { key: "left", cmd: move },
      { key: "right", cmd: move },
      { key: "return", cmd: () => choose(selected()) },
      { key: "escape", cmd: () => setCollapsed(true) },
    ],
  }))

  return (
    <box height={1} flexDirection="row" alignItems="center" gap={1} flexShrink={0}>
      <text fg={theme.warning}>Failed</text>
      <Show when={!collapsed()} fallback={
        <text fg={theme.textMuted} onMouseUp={() => setCollapsed(false)}>{props.shortcut} options</text>
      }>
        <For each={["Retry", "Discard"]}>
          {(label) => (
            <box
              paddingX={1}
              backgroundColor={selected() === label ? theme.warning : theme.backgroundMenu}
              onMouseUp={() => choose(label)}
            >
              <text fg={selected() === label ? selectedForeground(theme, theme.warning) : theme.textMuted}>{label}</text>
            </box>
          )}
        </For>
      </Show>
    </box>
  )
}
