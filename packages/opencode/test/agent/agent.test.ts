import { afterEach, expect } from "bun:test"
import { LayerNode } from "@opencode-ai/core/effect/layer-node"
import { Cause, Effect, Exit, Layer } from "effect"
import { createOpenAI } from "@ai-sdk/openai"
import path from "path"
import * as fs from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { disposeAllInstances, TestInstance } from "../fixture/fixture"
import { testEffect } from "../lib/effect"
import { Agent } from "../../src/agent/agent"
import { Auth } from "../../src/auth"
import { Config } from "../../src/config/config"
import { RuntimeFlags } from "../../src/effect/runtime-flags"
import { Global } from "@opencode-ai/core/global"
import { Permission } from "../../src/permission"
import { PermissionV1 } from "@opencode-ai/core/v1/permission"
import { Plugin } from "../../src/plugin"
import { Provider } from "../../src/provider/provider"
import { Skill } from "../../src/skill"
import { Truncate } from "../../src/tool/truncate"
import { ProviderTest } from "../fake/provider"

const agentLayer = (flags: Partial<RuntimeFlags.Info> = {}) =>
  LayerNode.compile(
    LayerNode.group([Agent.node, Plugin.node, Provider.node, Auth.node, Config.node, Skill.node, RuntimeFlags.node]),
    [[RuntimeFlags.node, RuntimeFlags.layer(flags)]],
  )

const it = testEffect(agentLayer())

// Helper to evaluate permission for a tool with wildcard pattern
function evalPerm(agent: Agent.Info | undefined, permission: string): PermissionV1.Action | undefined {
  if (!agent) return undefined
  return Permission.evaluate(permission, "*", agent.permission).action
}

function load<A>(fn: (svc: Agent.Interface) => Effect.Effect<A>) {
  return Agent.Service.use(fn)
}

const expectDefaultAgentError = Effect.fn("AgentTest.expectDefaultAgentError")(function* (message: string) {
  const exit = yield* load((svc) => svc.defaultAgent()).pipe(Effect.exit)
  expect(Exit.isFailure(exit)).toBe(true)
  if (Exit.isFailure(exit)) expect(Cause.pretty(exit.cause)).toContain(message)
})

afterEach(async () => {
  await disposeAllInstances()
})

const generatedAgent = { identifier: "fixture-agent", whenToUse: "Test generation.", systemPrompt: "Be helpful." }
const generationRequests: unknown[] = []
const generationProvider = ProviderTest.fake({
  getLanguage: () => Effect.succeed(createOpenAI({
    apiKey: "offline",
    fetch: Object.assign(async (url: RequestInfo | URL, init?: RequestInit) => {
      generationRequests.push(await new Request(url, init).json())
      const text = JSON.stringify(generatedAgent)
      return new Response(
        [
          { type: "response.created", response: { id: "resp_fixture", created_at: 0, model: "gpt-5.2" } },
          { type: "response.output_item.added", output_index: 0, item: { type: "message", id: "msg_fixture" } },
          { type: "response.output_text.delta", item_id: "msg_fixture", delta: text },
          { type: "response.output_item.done", output_index: 0, item: { type: "message", id: "msg_fixture" } },
          { type: "response.completed", response: { usage: { input_tokens: 1, output_tokens: 1 } } },
        ]
          .map(event => `data: ${JSON.stringify(event)}\n\n`)
          .join(""),
        {
          headers: { "content-type": "text/event-stream" },
        },
      )
    }, { preconnect() {} }),
  }).responses("gpt-5.2")),
})
const generation = testEffect(LayerNode.compile(Agent.node, [
  [Provider.node, generationProvider.layer],
  [Auth.node, Layer.mock(Auth.Service)({
    all: () => Effect.succeed({}),
    get: () => Effect.succeed({ type: "oauth" as const, access: "offline", refresh: "offline", expires: Date.now() + 60_000 }),
  })],
]))

generation.instance("OAuth agent generation preserves system rules and streaming structured output", () =>
  Effect.gen(function* () {
    const agents = yield* Agent.Service
    expect(yield* agents.generate({ description: "Create a fixture agent." })).toEqual(generatedAgent)
    expect(generationRequests[0]).not.toHaveProperty("instructions")
    expect(generationRequests[0]).toHaveProperty("input.0.role", "developer")
    expect(generationRequests[0]).toHaveProperty("input.0.content", expect.stringContaining("agent"))
    expect(generationRequests[0]).toHaveProperty("stream", true)
  }),
)

it.instance("returns default native agents when no config", () =>
  Effect.gen(function* () {
    const agents = yield* load((svc) => svc.list())
    const names = agents.map((a) => a.name)
    expect(names).toContain("build")
    // #201：auto 必须像其他原生主 Agent 一样可见，用户才能经 default_agent 显式进入 auto shell 路由
    // #225：断言改为小写 auto，与 agent key 一致
    expect(names).toContain("auto")
    // interactive 仍保留：旧 review 迁移目标
    expect(names).toContain("interactive")
    expect(names).toContain("plan")
    // decide 为新原生 primary
    expect(names).toContain("decide")
    expect(names).toContain("general")
    expect(names).toContain("explore")
    expect(names).toContain("compaction")
    expect(names).toContain("title")
    expect(names).toContain("summary")
    // #159：review 已由 decide 取代
    expect(names).not.toContain("review")
  }),
)

it.instance("build agent has correct default properties", () =>
  Effect.gen(function* () {
    const build = yield* load((svc) => svc.get("build"))
    expect(build).toBeDefined()
    expect(build?.mode).toBe("primary")
    expect(build?.native).toBe(true)
    expect(evalPerm(build, "edit")).toBe("allow")
    expect(evalPerm(build, "bash")).toBe("allow")
  }),
)

// #201：interactive 审批回归——新增 auto Agent 不能改变 interactive 既有用户审批门禁
// #201：覆盖 shell 与 notebook 执行权限，防止新增 agent 时误把 ask 改成 auto/allow
it.instance("interactive agent keeps existing ask gates for command execution", () =>
  Effect.gen(function* () {
    const interactive = yield* load((svc) => svc.get("interactive"))
    expect(interactive).toBeDefined()
    expect(evalPerm(interactive, "bash")).toBe("ask")
    expect(evalPerm(interactive, "vscode_notebook_run")).toBe("ask")
    expect(evalPerm(interactive, "vscode_notebook_env")).toBe("ask")
  }),
)

// #201：auto 行为级测试——只固定公开权限结果，不检查内部规则顺序或 helper 名
// #203：后续可重构 auto 分支实现，但必须维持 "build-like + shell:auto" 的用户契约
it.instance("auto agent routes shell and workspace edits through auto while preserving build-like permissions", () =>
  Effect.gen(function* () {
    // #225：get 用小写 agent key
    const auto = yield* load((svc) => svc.get("auto"))
    expect(auto).toBeDefined()
    expect(auto?.mode).toBe("primary")
    expect(auto?.native).toBe(true)

    // apply_patch/write/edit 在 runtime 都通过 edit permission 约束；这里固定
    // auto agent 对工作区写入的真实公开行为，防止未来只给 apply_patch 增加
    // 孤立规则却漏掉实际执行链路上的 edit gate。
    expect(evalPerm(auto, "bash")).toBe("auto")
    expect(evalPerm(auto, "external_directory")).toBe("auto")
    expect(evalPerm(auto, "edit")).toBe("auto")
    expect(evalPerm(auto, "task")).toBe("allow")
    expect(evalPerm(auto, "vscode_notebook_run")).toBe("allow")
    expect(evalPerm(auto, "vscode_notebook_env")).toBe("allow")
    expect(evalPerm(auto, "vscode_notebook_edit")).toBe("allow")

    // #201：这些边界继承自 build 的默认安全策略，不因 auto 的 shell auto 路由而放宽
    expect(evalPerm(auto, "question")).toBe("allow")
    expect(evalPerm(auto, "plan_enter")).toBe("allow")
    expect(evalPerm(auto, "repo_clone")).toBe("allow")
    expect(evalPerm(auto, "repo_overview")).toBe("allow")
    expect(Permission.evaluate("external_directory", "/some/other/path", auto!.permission).action).toBe("auto")
    expect(Permission.evaluate("external_directory", Truncate.GLOB, auto!.permission).action).toBe("allow")
  }),
)

it.instance("review agent id is not built in", () =>
  Effect.gen(function* () {
    const review = yield* load((svc) => svc.get("review"))
    expect(review).toBeUndefined()
  }),
)

it.instance("plan agent denies edits except .opencode/plans/*", () =>
  Effect.gen(function* () {
    const plan = yield* load((svc) => svc.get("plan"))
    expect(plan).toBeDefined()
    // Wildcard is denied
    expect(evalPerm(plan, "edit")).toBe("deny")
    // But specific path is allowed
    expect(Permission.evaluate("edit", ".opencode/plans/foo.md", plan!.permission).action).toBe("allow")
  }),
)

it.instance("plan agent denies the general subagent by default", () =>
  Effect.gen(function* () {
    const plan = yield* load((svc) => svc.get("plan"))
    expect(plan).toBeDefined()
    expect(Permission.evaluate("task", "general", plan!.permission).action).toBe("deny")
    expect(Permission.evaluate("task", "explore", plan!.permission).action).toBe("allow")
    expect(Permission.evaluate("task", "custom", plan!.permission).action).toBe("allow")
  }),
)

it.instance(
  "user permission can allow the general subagent from plan mode",
  () =>
    Effect.gen(function* () {
      const plan = yield* load((svc) => svc.get("plan"))
      expect(plan).toBeDefined()
      expect(Permission.evaluate("task", "general", plan!.permission).action).toBe("allow")
    }),
  {
    config: {
      permission: {
        task: {
          general: "allow",
        },
      },
    },
  },
)

it.instance("explore agent denies edit and write", () =>
  Effect.gen(function* () {
    const explore = yield* load((svc) => svc.get("explore"))
    expect(explore).toBeDefined()
    expect(explore?.mode).toBe("subagent")
    expect(evalPerm(explore, "edit")).toBe("deny")
    expect(evalPerm(explore, "write")).toBe("deny")
    expect(evalPerm(explore, "todowrite")).toBe("deny")
  }),
)

it.instance("explore agent asks for external directories and allows whitelisted external paths", () =>
  Effect.gen(function* () {
    const explore = yield* load((svc) => svc.get("explore"))
    expect(explore).toBeDefined()
    expect(Permission.evaluate("external_directory", "/some/other/path", explore!.permission).action).toBe("ask")
    expect(Permission.evaluate("external_directory", Truncate.GLOB, explore!.permission).action).toBe("allow")
    expect(
      Permission.evaluate("external_directory", path.join(Global.Path.tmp, "agent-work"), explore!.permission).action,
    ).toBe("allow")
  }),
)

it.instance(
  "reference config does not create subagents",
  () =>
    Effect.gen(function* () {
      const agents = yield* load((svc) => svc.list())
      const names = agents.map((agent) => agent.name)
      expect(names).not.toContain("effect")
      expect(names).not.toContain("effectFull")
      expect(names).not.toContain("localdocs")
      expect(names).not.toContain("localdocsFull")
    }),
  {
    config: {
      references: {
        effect: "github.com/effect/effect-smol",
        effectFull: {
          repository: "Effect-TS/effect",
          branch: "main",
        },
        localdocs: "../docs",
        localdocsFull: {
          path: "../local-docs",
        },
      },
    },
  },
)

it.instance("general agent denies todo tools", () =>
  Effect.gen(function* () {
    const general = yield* load((svc) => svc.get("general"))
    expect(general).toBeDefined()
    expect(general?.mode).toBe("subagent")
    expect(general?.hidden).toBeUndefined()
    expect(evalPerm(general, "todowrite")).toBe("deny")
  }),
)

it.instance("compaction agent denies all permissions", () =>
  Effect.gen(function* () {
    const compaction = yield* load((svc) => svc.get("compaction"))
    expect(compaction).toBeDefined()
    expect(compaction?.hidden).toBe(true)
    expect(evalPerm(compaction, "bash")).toBe("deny")
    expect(evalPerm(compaction, "edit")).toBe("deny")
    expect(evalPerm(compaction, "read")).toBe("deny")
  }),
)

it.instance(
  "custom agent from config creates new agent",
  () =>
    Effect.gen(function* () {
      const custom = yield* load((svc) => svc.get("my_custom_agent"))
      expect(custom).toBeDefined()
      expect(String(custom?.model?.providerID)).toBe("openai")
      expect(String(custom?.model?.modelID)).toBe("gpt-4")
      expect(custom?.description).toBe("My custom agent")
      expect(custom?.temperature).toBe(0.5)
      expect(custom?.topP).toBe(0.9)
      expect(custom?.native).toBe(false)
      expect(custom?.mode).toBe("all")
    }),
  {
    config: {
      agent: {
        my_custom_agent: {
          model: "openai/gpt-4",
          description: "My custom agent",
          temperature: 0.5,
          top_p: 0.9,
        },
      },
    },
  },
)

it.instance(
  "custom agent config overrides native agent properties",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build).toBeDefined()
      expect(String(build?.model?.providerID)).toBe("anthropic")
      expect(String(build?.model?.modelID)).toBe("claude-3")
      expect(build?.description).toBe("Custom build agent")
      expect(build?.temperature).toBe(0.7)
      expect(build?.color).toBe("#FF0000")
      expect(build?.native).toBe(true)
    }),
  {
    config: {
      agent: {
        build: {
          model: "anthropic/claude-3",
          description: "Custom build agent",
          temperature: 0.7,
          color: "#FF0000",
        },
      },
    },
  },
)

it.instance(
  "agent disable removes agent from list",
  () =>
    Effect.gen(function* () {
      const explore = yield* load((svc) => svc.get("explore"))
      expect(explore).toBeUndefined()
      const agents = yield* load((svc) => svc.list())
      const names = agents.map((a) => a.name)
      expect(names).not.toContain("explore")
    }),
  {
    config: {
      agent: {
        explore: { disable: true },
      },
    },
  },
)

it.instance(
  "agent permission config merges with defaults",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build).toBeDefined()
      // Specific pattern is denied
      expect(Permission.evaluate("bash", "rm -rf *", build!.permission).action).toBe("deny")
      // Edit still allowed
      expect(evalPerm(build, "edit")).toBe("allow")
    }),
  {
    config: {
      agent: {
        build: {
          permission: {
            bash: {
              "rm -rf *": "deny",
            },
          },
        },
      },
    },
  },
)

it.instance(
  "global permission config applies to all agents",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build).toBeDefined()
      expect(evalPerm(build, "bash")).toBe("deny")
    }),
  {
    config: {
      permission: {
        bash: "deny",
      },
    },
  },
)

it.instance(
  "agent steps/maxSteps config sets steps property",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      const plan = yield* load((svc) => svc.get("plan"))
      expect(build?.steps).toBe(50)
      expect(plan?.steps).toBe(100)
    }),
  {
    config: {
      agent: {
        build: { steps: 50 },
        plan: { maxSteps: 100 },
      },
    },
  },
)

it.instance(
  "agent mode can be overridden",
  () =>
    Effect.gen(function* () {
      const explore = yield* load((svc) => svc.get("explore"))
      expect(explore?.mode).toBe("primary")
    }),
  {
    config: {
      agent: {
        explore: { mode: "primary" },
      },
    },
  },
)

it.instance(
  "agent name can be overridden",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build?.name).toBe("Builder")
    }),
  {
    config: {
      agent: {
        build: { name: "Builder" },
      },
    },
  },
)

it.instance(
  "agent prompt can be set from config",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build?.prompt).toBe("Custom system prompt")
    }),
  {
    config: {
      agent: {
        build: { prompt: "Custom system prompt" },
      },
    },
  },
)

it.instance(
  "unknown agent properties are placed into options",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build?.options.random_property).toBe("hello")
      expect(build?.options.another_random).toBe(123)
    }),
  {
    config: {
      agent: {
        build: {
          random_property: "hello",
          another_random: 123,
        },
      },
    },
  },
)

it.instance(
  "agent options merge correctly",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(build?.options.custom_option).toBe(true)
      expect(build?.options.another_option).toBe("value")
    }),
  {
    config: {
      agent: {
        build: {
          options: {
            custom_option: true,
            another_option: "value",
          },
        },
      },
    },
  },
)

it.instance(
  "multiple custom agents can be defined",
  () =>
    Effect.gen(function* () {
      const agentA = yield* load((svc) => svc.get("agent_a"))
      const agentB = yield* load((svc) => svc.get("agent_b"))
      expect(agentA?.description).toBe("Agent A")
      expect(agentA?.mode).toBe("subagent")
      expect(agentB?.description).toBe("Agent B")
      expect(agentB?.mode).toBe("primary")
    }),
  {
    config: {
      agent: {
        agent_a: {
          description: "Agent A",
          mode: "subagent",
        },
        agent_b: {
          description: "Agent B",
          mode: "primary",
        },
      },
    },
  },
)

it.instance(
  "Agent.list keeps the default agent first and sorts the rest by name",
  () =>
    Effect.gen(function* () {
      const names = (yield* load((svc) => svc.list())).map((a) => a.name)
      expect(names[0]).toBe("plan")
      expect(names.slice(1)).toEqual(names.slice(1).toSorted((a, b) => a.localeCompare(b)))
    }),
  {
    config: {
      default_agent: "plan",
      agent: {
        zebra: {
          description: "Zebra",
          mode: "subagent",
        },
        alpha: {
          description: "Alpha",
          mode: "subagent",
        },
      },
    },
  },
)

it.instance("Agent.get returns undefined for non-existent agent", () =>
  Effect.gen(function* () {
    const nonExistent = yield* load((svc) => svc.get("does_not_exist"))
    expect(nonExistent).toBeUndefined()
  }),
)

it.instance("default permission includes doom_loop and external_directory as ask", () =>
  Effect.gen(function* () {
    const build = yield* load((svc) => svc.get("build"))
    expect(evalPerm(build, "doom_loop")).toBe("ask")
    expect(evalPerm(build, "external_directory")).toBe("ask")
  }),
)

it.instance("webfetch is allowed by default", () =>
  Effect.gen(function* () {
    const build = yield* load((svc) => svc.get("build"))
    expect(evalPerm(build, "webfetch")).toBe("allow")
  }),
)

it.instance(
  "legacy tools config converts to permissions",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(evalPerm(build, "bash")).toBe("deny")
      expect(evalPerm(build, "read")).toBe("deny")
    }),
  {
    config: {
      agent: {
        build: {
          tools: {
            bash: false,
            read: false,
          },
        },
      },
    },
  },
)

it.instance(
  "legacy tools config maps write/edit/patch to edit permission",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(evalPerm(build, "edit")).toBe("deny")
    }),
  {
    config: {
      agent: {
        build: {
          tools: {
            write: false,
          },
        },
      },
    },
  },
)

it.instance(
  "Truncate.GLOB is allowed even when user denies external_directory globally",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(Permission.evaluate("external_directory", Truncate.GLOB, build!.permission).action).toBe("allow")
      expect(Permission.evaluate("external_directory", Truncate.DIR, build!.permission).action).toBe("deny")
      expect(Permission.evaluate("external_directory", "/some/other/path", build!.permission).action).toBe("deny")
    }),
  {
    config: {
      permission: {
        external_directory: "deny",
      },
    },
  },
)

it.instance("global tmp directory children are allowed for external_directory", () =>
  Effect.gen(function* () {
    const build = yield* load((svc) => svc.get("build"))
    expect(
      Permission.evaluate("external_directory", path.join(Global.Path.tmp, "scratch"), build!.permission).action,
    ).toBe("allow")
    expect(Permission.evaluate("external_directory", "/some/other/path", build!.permission).action).toBe("ask")
  }),
)

it.instance(
  "Truncate.GLOB is allowed even when user denies external_directory per-agent",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(Permission.evaluate("external_directory", Truncate.GLOB, build!.permission).action).toBe("allow")
      expect(Permission.evaluate("external_directory", Truncate.DIR, build!.permission).action).toBe("deny")
      expect(Permission.evaluate("external_directory", "/some/other/path", build!.permission).action).toBe("deny")
    }),
  {
    config: {
      agent: {
        build: {
          permission: {
            external_directory: "deny",
          },
        },
      },
    },
  },
)

it.instance(
  "explicit Truncate.GLOB deny is respected",
  () =>
    Effect.gen(function* () {
      const build = yield* load((svc) => svc.get("build"))
      expect(Permission.evaluate("external_directory", Truncate.GLOB, build!.permission).action).toBe("deny")
      expect(Permission.evaluate("external_directory", Truncate.DIR, build!.permission).action).toBe("deny")
    }),
  {
    config: {
      permission: {
        external_directory: {
          "*": "deny",
          [Truncate.GLOB]: "deny",
        },
      },
    },
  },
)

it.instance(
  "skill directories are allowed for external_directory",
  () =>
    Effect.gen(function* () {
      const test = yield* TestInstance
      // 在首次读取配置前备齐依赖，否则权限用例会启动后台安装。
      yield* Effect.promise(async () => {
        const config = path.join(test.directory, ".opencode")
        const packageRoot = fileURLToPath(new URL("../../../plugin/", import.meta.url))
        const staged = path.join(config, ".permission-fixture-plugin")
        const npmModules = path.join(config, "node_modules", "@opencode-ai")
        const dependency = JSON.parse(await fs.readFile(path.join(packageRoot, "package.json"), "utf8"))
        if (dependency.name !== "@opencode-ai/plugin") throw new Error("Expected workspace plugin package")
        await fs.mkdir(staged, { recursive: true })
        await fs.mkdir(npmModules, { recursive: true })
        // 工作区插件的 exports 指向源码，只有清单的目录不是完整包。
        await fs.copyFile(path.join(packageRoot, "package.json"), path.join(staged, "package.json"))
        await fs.cp(path.join(packageRoot, "src"), path.join(staged, "src"), { recursive: true })
        // 依赖内容和链接在本测试临时盘上，避免 Windows 跨盘相对锁路径。
        await fs.symlink(staged, path.join(npmModules, "plugin"), "junction")
        const spec = "file:.permission-fixture-plugin"
        const manifest = { name: "permission-fixture", version: "1.0.0", dependencies: { [dependency.name]: spec } }
        await Bun.write(path.join(config, "package.json"), JSON.stringify(manifest))
        // 锁文件将安装节点记为本地包的链接，避免已有目录被识别为待安装。
        await Bun.write(path.join(config, "package-lock.json"), JSON.stringify({
          name: manifest.name, version: manifest.version, lockfileVersion: 3, requires: true,
          packages: {
            "": manifest,
            ".permission-fixture-plugin": { name: dependency.name, version: dependency.version },
            "node_modules/@opencode-ai/plugin": { resolved: ".permission-fixture-plugin", link: true },
          },
        }))
      })
      const skillDir = path.join(test.directory, ".opencode", "skill", "perm-skill")
      yield* Effect.promise(() =>
        Bun.write(
          path.join(skillDir, "SKILL.md"),
          `---
name: perm-skill
description: Permission skill.
---

# Permission Skill
`,
        ),
      )

      const home = process.env.OPENCODE_TEST_HOME
      process.env.OPENCODE_TEST_HOME = test.directory
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          process.env.OPENCODE_TEST_HOME = home
        }),
      )

      const build = yield* load((svc) => svc.get("build"))
      const target = path.join(skillDir, "reference", "notes.md")
      expect(Permission.evaluate("external_directory", target, build!.permission).action).toBe("allow")
    }),
  { git: true },
)

it.instance(
  "project reference directories are allowed for external_directory",
  () =>
    Effect.gen(function* () {
      const test = yield* TestInstance
      const build = yield* load((svc) => svc.get("build"))
      const target = path.resolve(test.directory, "../docs/reference/notes.md")
      expect(Permission.evaluate("external_directory", target, build!.permission).action).toBe("allow")
    }),
  {
    git: true,
    config: {
      references: {
        docs: "../docs",
      },
    },
  },
)

it.instance("defaultAgent returns build when no default_agent config", () =>
  Effect.gen(function* () {
    const agent = yield* load((svc) => svc.defaultAgent())
    expect(agent).toBe("build")
  }),
)

it.instance("defaultInfo returns resolved build agent when no default_agent config", () =>
  Effect.gen(function* () {
    const agent = yield* load((svc) => svc.defaultInfo())
    expect(agent.name).toBe("build")
    expect(agent.mode).toBe("primary")
  }),
)

it.instance(
  "defaultAgent respects default_agent config set to plan",
  () =>
    Effect.gen(function* () {
      const agent = yield* load((svc) => svc.defaultAgent())
      expect(agent).toBe("plan")
    }),
  {
    config: {
      default_agent: "plan",
    },
  },
)

// #201：auto default_agent 选择测试——auto 是显式可选主 Agent，验证用户可经 default_agent 选择它
// #201：而无配置默认值仍保持 build（上面的 EXPLICIT_ONLY 排除保证）
// #225：default_agent 配置与断言统一小写 auto
it.instance(
  "defaultAgent can select the auto shell-auto agent",
  () =>
    Effect.gen(function* () {
      const agent = yield* load((svc) => svc.defaultAgent())
      expect(agent).toBe("auto")
    }),
  {
    config: {
      default_agent: "auto",
    },
  },
)

it.instance(
  "defaultAgent respects default_agent config set to custom agent with mode all",
  () =>
    Effect.gen(function* () {
      const agent = yield* load((svc) => svc.defaultAgent())
      expect(agent).toBe("my_custom")
    }),
  {
    config: {
      default_agent: "my_custom",
      agent: {
        my_custom: {
          description: "My custom agent",
        },
      },
    },
  },
)

it.instance(
  "defaultAgent throws when default_agent points to subagent",
  () => expectDefaultAgentError('default agent "explore" is a subagent'),
  {
    config: {
      default_agent: "explore",
    },
  },
)

it.instance(
  "defaultAgent throws when default_agent points to hidden agent",
  () => expectDefaultAgentError('default agent "compaction" is hidden'),
  {
    config: {
      default_agent: "compaction",
    },
  },
)

it.instance(
  "defaultAgent throws when default_agent points to non-existent agent",
  () => expectDefaultAgentError('default agent "does_not_exist" not found'),
  {
    config: {
      default_agent: "does_not_exist",
    },
  },
)

it.instance(
  "defaultAgent returns interactive when build is disabled and default_agent not set",
  () =>
    Effect.gen(function* () {
      const agent = yield* load((svc) => svc.defaultAgent())
      // build 禁用后，interactive 是插入顺序中的下一个 primary agent
      expect(agent).toBe("interactive")
    }),
  {
    config: {
      agent: {
        build: { disable: true },
      },
    },
  },
)

it.instance("decide agent denies tool permissions", () =>
  Effect.gen(function* () {
    const decide = yield* load((svc) => svc.get("decide"))
    expect(decide).toBeDefined()
    expect(decide?.mode).toBe("primary")
    // #159：decide 全工具 deny
    expect(evalPerm(decide, "bash")).toBe("deny")
    expect(evalPerm(decide, "read")).toBe("deny")
    expect(evalPerm(decide, "task")).toBe("deny")
    expect(evalPerm(decide, "skill")).toBe("deny")
    expect(evalPerm(decide, "edit")).toBe("deny")
  }),
)

it.instance(
  "defaultAgent throws when only explicit auto primary agent remains",
  () => expectDefaultAgentError("no primary visible agent found"),
  {
    config: {
      agent: {
        // 禁用所有 primary agent 以触发 "no primary visible agent found" 错误
        build: { disable: true },
        interactive: { disable: true },
        // #159：disable decide 而非已移除的 review
        decide: { disable: true },
        plan: { disable: true },
        // #201：auto 在这里故意保持启用。它可见且可经 default_agent 选择，但不能
        // #201：仅因为标准主 Agent 被禁用就成为无配置 fallback（EXPLICIT_ONLY 排除）
      },
    },
  },
)
