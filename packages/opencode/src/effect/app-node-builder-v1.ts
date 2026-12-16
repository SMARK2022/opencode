import { AppNodeBuilder } from "@opencode-ai/core/effect/app-node-builder"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { Flag } from "@opencode-ai/core/flag/flag"
import { InstanceBootstrap } from "@/project/bootstrap"
import { InstanceStore } from "@/project/instance-store"

const bootstrapReplacement = [InstanceStore.bootstrapNode, InstanceBootstrap.node] as const

export function build<A, E>(root: LayerNode.Node<A, E, any>, replacements: LayerNode.Replacements = []) {
  // 共享后台的监听和运行时按同一组合节点持有依赖，普通调用仍遵循各 Layer 原有的获取语义。
  const wiring = Flag.OPENCODE_PROCESS_ROLE === "worker" ? "shared" : "local"
  return AppNodeBuilder.build(root, replacements.concat([bootstrapReplacement]), wiring)
}

export * as AppNodeBuilderV1 from "./app-node-builder-v1"
