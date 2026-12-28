// 机械门禁的唯一规则表。改这里 = 改架构；放宽规则或提高基线时单独开 PR。
// 依赖矩阵与白名单取自官方 v1.19.6 实测依赖图：上游代码在这些规则下为 0 违规。

export const RUNTIME_PACKAGES = ["core", "opencode", "tui", "server", "cli", "llm", "plugin", "sdk/js", "codemode"]

// 契约测试每次正常 push 都验证；它们加载的包也算作本次测试的输入。
export const CONTRACT_PACKAGES = ["schema", "protocol"]

export const RUNTIME = new RegExp("^packages/(" + RUNTIME_PACKAGES.join("|") + ")/")
export const RUNTIME_SOURCE = new RegExp(RUNTIME.source + "src/")

// 预算和冒烟测试始终入选；改到守卫自身时另跑守卫自测。
export const ALWAYS_RUN = [/\/test\/budget\//, /\/test\/smoke\//]

// 某个包的受影响测试超过这个比例，直接跑该包全量（避免挑选本身的开销和遗漏）。
export const FULL_RATIO = 0.5

export const MAIN_BRANCH = "dev1-smark"

// ── 受保护路径：本地 Agent 可以编辑，插件在编辑结果末尾附提醒；PR 改到时 CI 额外跑 guard 自测 ──
export const PROTECTED_PATHS = [
  "script/guard/",
  ".opencode/plugins/guard.ts",
  ".opencode/opencode.jsonc",
  ".opencode/policy/",
  ".opencode/skills/",
  ".opencode/agent/",
  ".opencode/templates/",
  ".husky/",
  ".github/workflows/",
  ".github/CODEOWNERS",
  ".oxlintrc.json",
]
export const PROTECTED_GLOBS = [/^packages\/[^/]+\/test\/budget\//]

// ── B1 包依赖矩阵（值导入与类型导入都受约束）；"*" 仅授予组合根 ──
export const PACKAGE_DEPS: Record<string, string[] | "*"> = {
  schema: [],
  protocol: ["schema"],
  llm: ["schema"],
  client: ["schema", "protocol"],
  plugin: ["sdk/js"],
  codemode: [],
  core: ["schema", "llm", "plugin", "sdk/js", "effect-drizzle-sqlite"],
  server: ["core", "protocol"],
  "sdk-next": ["client", "core", "server"],
  "sdk/js": [],
  "effect-drizzle-sqlite": [],
  "effect-sqlite-node": [],
  "http-recorder": [],
  ui: [],
  tui: ["core", "plugin", "sdk/js", "ui"],
  cli: ["core", "sdk/js", "server", "tui"],
  "session-ui": ["client", "core", "sdk/js", "ui"],
  app: ["client", "core", "schema", "sdk/js", "session-ui", "ui"],
  enterprise: ["core", "sdk/js", "session-ui", "ui"],
  desktop: ["app", "ui"],
  opencode: "*",
}
// 非主线维护的包：不施加矩阵，但新增包必须登记到上面两处之一（B0）
export const UNGOVERNED = [
  "console/app",
  "console/core",
  "console/function",
  "console/mail",
  "console/resource",
  "console/support",
  "stats/app",
  "stats/core",
  "stats/server",
  "slack",
  "function",
  "web",
  "storybook",
  "script",
  "httpapi-codegen",
]

// ── B2 界面包只能使用 core 的这些叶子入口（不按目录放行：util/ 下也有 flock、which 等宿主能力）──
export const CORE_ENTRY_ALLOW: Record<string, string[]> = {
  app: ["util/array", "util/binary", "util/encode", "util/path", "util/retry"],
  "session-ui": ["util/binary", "util/encode", "util/path"],
  enterprise: ["util/binary", "util/error", "util/iife", "util/lazy"],
  desktop: [],
  ui: [],
  tui: ["flag/flag", "global", "installation/version", "open", "util/flock", "util/glob", "util/which"],
}

export const TYPE_ONLY_DEPS: Record<string, string[]> = { core: ["sdk/js"] }

// 构建生成的数据快照保留依赖检查，跳过手写代码的风格与形状规则。
export const GENERATED_SOURCES = new Set(["packages/core/src/models-snapshot.js"])

// ── B5 server 的 handler / middleware 不得直接拿存储实现 ──
export const SERVER_STORAGE_SCOPE = /^packages\/server\/src\/(handlers|middleware)\//
export const STORAGE_SPEC =
  /^(drizzle-orm(\/|$)|@opencode-ai\/core\/(database|storage)(\/|$))|(\/|^)[^/]*\.sql(\.ts)?$|@opencode-ai\/core\/.*\/sql$/

// ── B6 Desktop 进程隔离 ──
export const DESKTOP_ZONES = {
  renderer: "packages/desktop/src/renderer/",
  main: "packages/desktop/src/main/",
  preload: "packages/desktop/src/preload/",
}

// ── 规则说明：报错时给出修复方向；level=warn 只提示不阻断 ──
export type Level = "error" | "warn"
export const BOUNDARY_RULES: Record<string, { level: Level; fix: string }> = {
  "B0-unregistered-package": {
    level: "error",
    fix: "新包必须在 core/policy.ts 的 PACKAGE_DEPS 或 UNGOVERNED 中登记，未登记的包不自动获得依赖权限。",
  },
  "B1-package-deps": {
    level: "error",
    fix: "依赖方向不在矩阵内。把共享逻辑下沉到被允许的包，或经 sdk/client 接口调用。",
  },
  "B2-core-entry": {
    level: "error",
    fix: "界面包只能使用登记的 core 叶子入口。领域数据由 server 投影后经 SDK 下发；纯函数放进已登记的 util 模块。",
  },
  "B3-core-v1": { level: "error", fix: "V2 代码不得依赖 V1 兼容层。方向只能是 V1 调 V2。" },
  "B4-relative-escape": { level: "error", fix: "相对路径越过包根会绕开 exports。资源和模块由所属包导出后按包名引用。" },
  "B5-server-storage": {
    level: "error",
    fix: "handler/middleware 禁止导入数据库与表结构。调用 Core 服务，查询与事务归 Core 所有。",
  },
  "B6-desktop-zones": {
    level: "error",
    fix: "renderer 只能通过 window.api 与 preload 的公开类型通信；main/preload 不得引用 renderer。",
  },
  "B7-prod-imports-test": { level: "error", fix: "生产代码不得引用测试、fixture 或 test 目录。" },
  "B8-type-only-dependency": {
    level: "error",
    fix: "Core 的旧 SDK 依赖仅允许 import type / export type；运行时实现归 Core 所有。",
  },
  "B10-dependency-cycle": {
    level: "error",
    fix: "新增引用形成依赖环。将共同契约下沉或通过现有服务接口解耦，历史成环边只能减少。",
  },
  "F1-forwarder-lock": {
    level: "error",
    fix: "兼容入口只能 export 到登记目标；禁止删除入口、改变目标或增加实现。实现放回原所有者。",
  },
}

export type Ratchet = {
  id: string
  level: Level
  scope: "src" | "test" | "all"
  packages?: RegExp
  only?: RegExp
  exclude?: RegExp
  pattern?: RegExp
  fix: string
}

const BUSINESS = /^packages\/(core|opencode)\/src\/(session|tool|permission)\//
export const VALIDATION_SCOPE = /^packages\/(?:(core|opencode)\/src\/(session|tool|permission)\/|tui\/src\/)/
export const SEMANTIC_RULES: Record<string, { level: Level; fix: string }> = {
  "no-impossible-branch": {
    level: "error",
    fix: "同一条件已在提前退出路径中排除。删除后续不可达的防御分支。",
  },
  "no-presentation-roundtrip": {
    level: "error",
    fix: "内部展示文本不得再解析为业务数据。保留结构化结果，在最终展示处格式化。",
  },
  "boundary-only-validation": {
    level: "error",
    fix: "业务层禁止重新解码 unknown。把原始输入解码放回实际边界，向消费者提供明确领域类型。",
  },
  "normalization-owner-only": {
    level: "error",
    fix: "配置默认值归声明该字段的 Config/Schema 所有。消费者使用已规范化的字段。",
  },
}

export const COMMENT_RATIO = 0.05

export const RATCHETS: Ratchet[] = [
  // 生命周期与能力入口
  {
    id: "module-state",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "模块级可变状态会跨实例、跨测试泄漏。状态放进 InstanceState 或 Layer 的 scope。",
  },
  {
    id: "ambient-context",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    exclude:
      /^packages\/.+\/src\/effect\/|^packages\/core\/src\/state\.ts$|^packages\/opencode\/src\/util\/local-context\.ts$/,
    fix: "禁止自建隐式上下文或向既有/宿主对象附着隐式状态。通过显式参数、Context.Service 或既有传输边界传递。",
  },
  {
    id: "no-paradigm-roundtrip",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    exclude: /^packages\/.+\/src\/effect\//,
    fix: "禁止无意义的协议或运行期往返包装（如转入后立刻还原原协议，或在无运行期能力需求时套壳执行）。保持原协议直接消费，或留在既有管线内组合。",
  },
  {
    id: "no-single-use-wrapper",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "禁止新增零逻辑私有转发函数。直接调用目标函数，不要只为改名套一层包装。",
  },
  {
    id: "no-stateless-class",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "业务代码禁止新增无实例状态的类或纯方法集合工厂。直接用普通函数或框架既有的 Service/Schema。",
  },
  {
    id: "raw-timer",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    exclude: /^packages\/tui\/src\/util\/signal\.ts$/,
    fix: "裸定时器是时序补丁。用 Effect.sleep/Schedule 绑定 scope；TUI 用 util/signal 中的具名调度。",
  },
  {
    id: "raw-process",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    exclude: /^packages\/core\/src\/(pty|shell)\/|^packages\/core\/src\/process\.ts$/,
    fix: "进程与信号经 AppProcess / ChildProcessSpawner 管理生命周期。",
  },
  {
    id: "env-read",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    exclude: /^packages\/core\/src\/flag\//,
    fix: "环境变量先在 core/src/flag 声明为 Flag 再读取。",
  },
  {
    id: "runtime-create",
    level: "error",
    scope: "src",
    exclude:
      /^packages\/(core\/src\/effect\/runtime|opencode\/src\/acp\/service|opencode\/src\/effect\/app-runtime|opencode\/src\/effect\/run-service|stats\/core\/src\/runtime)\.ts$/,
    fix: "业务代码禁止创建 ManagedRuntime。通过 AppRuntime / runtime façade 执行，或在登记的装配入口声明。",
  },
  {
    id: "effect-run-business",
    level: "error",
    scope: "src",
    only: BUSINESS,
    fix: "业务目录不直接启动 Effect 执行器。走已有 runtime façade 或 EffectBridge。",
  },
  {
    id: "fork-detach",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "后台任务必须绑定所属 scope：用 forkScoped 或交给 BackgroundJob。",
  },
  {
    id: "sync-blocking",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "同步 IO / spawnSync 会阻塞整个事件循环。改用 Effect FileSystem / ChildProcessSpawner 的异步接口。",
  },
  {
    id: "layernode-make",
    level: "error",
    scope: "src",
    exclude: /^packages\/core\/src\/effect\//,
    pattern: /\bLayerNode\.make\b/g,
    fix: "服务用 makeGlobalNode / makeLocationNode 构造，让编译器检查 Global/Location 依赖方向。",
  },
  {
    id: "tool-cause",
    level: "error",
    scope: "src",
    only: /^packages\/[^/]+\/src\/tool\//,
    fix: "工具叶子只处理声明的类型错误；中断与 defect 交给执行器。",
  },
  {
    id: "tui-raw-http",
    level: "error",
    scope: "src",
    packages: /^packages\/tui\//,
    pattern: /(?<![\w.])fetch\s*\(|\.fetch\s*\(|method:\s*["'](POST|PUT|PATCH|DELETE)["']/g,
    fix: "TUI 只经生成的 SDK 调用 server；SDK 缺方法就先修生成链。",
  },
  {
    id: "schema-any",
    level: "error",
    scope: "src",
    only: /^packages\/schema\/src\//,
    exclude: /\/v1\//,
    fix: "当前契约禁止 Schema.Any / Schema.mutable。外部数据用 Unknown 并在边界解码。",
  },
  {
    id: "solid-async-effect",
    level: "error",
    scope: "src",
    packages: /^packages\/(tui|app|ui|session-ui|desktop|enterprise)\//,
    fix: "响应式计算保持同步。异步读取用 createResource，写操作放进具名 action。",
  },
  // 错误处理与类型
  {
    id: "fallback",
    level: "error",
    scope: "src",
    packages: RUNTIME,
    fix: "catch 后返回替代成功值。将恢复策略放回实际契约所有者，普通消费者传播失败。",
  },
  {
    id: "swallow",
    level: "error",
    scope: "all",
    fix: "吞错把失败伪装成成功。返回类型化错误，或让失败沿调用链传播。",
  },
  {
    id: "type-escape",
    level: "error",
    scope: "src",
    pattern: /:\s*any\b|\bas\s+any\b|as unknown as\b|@ts-(ignore|expect-error|nocheck)|(oxlint|eslint)-disable/g,
    fix: "类型逃生舱。修正类型，或在边界处用 Schema 解码。",
  },
  {
    id: "type-escape-test",
    level: "error",
    scope: "test",
    pattern: /@ts-(ignore|nocheck)|(oxlint|eslint)-disable/g,
    fix: "测试只允许在类型负例中使用 @ts-expect-error。",
  },
  {
    id: "comment",
    level: "error",
    scope: "all",
    fix: `注释总数不增时放行。总数增加时，注释净增的文件各自按本文件新增代码行数的 ${COMMENT_RATIO * 100}% 限制新增和改写的注释。`,
  },
  // 测试写法
  {
    id: "test-sleep",
    level: "error",
    scope: "test",
    fix: "固定等待会在慢机器上随机失败。用 pollWithTimeout / awaitWithTimeout / Deferred / TestClock。",
  },
  {
    id: "test-skip",
    level: "error",
    scope: "test",
    pattern: /\b(test|it|describe)\.(skip|skipIf|todo|if)\s*\(/g,
    fix: "跳过测试等于删除测试。修复平台差异的根因，或删除该测试并在 PR 说明。",
  },
  {
    id: "test-only",
    level: "error",
    scope: "test",
    exclude: /\/test\/lib\//,
    pattern: /\b(test|it|describe)\.only\s*\(/g,
    fix: ".only 会让同文件其他测试静默不跑。",
  },
  {
    id: "test-platform-branch",
    level: "error",
    scope: "test",
    pattern: /process\.platform\s*===?\s*["']win32["']/g,
    fix: "测试按平台分叉会掩盖实现差异。平台差异由被测模块的接口承担。",
  },
  {
    id: "test-source-exec",
    level: "error",
    scope: "test",
    pattern: /\bnew Function\(|\beval\(/g,
    fix: "截取源码执行的测试只验证了文本。调用正式导出、真实 renderer 或服务 fixture。",
  },
  {
    id: "test-source-read",
    level: "error",
    scope: "test",
    pattern: /(readFileSync|readFile|Bun\.file)\([^)\n]*\.tsx?["'`]/g,
    fix: "行为测试不读取产品源码做断言；架构检查放进 script/guard。",
  },
  {
    id: "test-mock-module",
    level: "error",
    scope: "test",
    pattern: /\bmock\.module\(/g,
    fix: "mock.module 替换整模块且难以恢复。外部依赖通过 transport / 服务 fixture 注入。",
  },
]

// ── 代码形状（rules/complexity.ts）：只作用于 TUI 主线运行时代码 ──
export const SHAPE_RULES: Record<string, { level: Level; fix: string }> = {
  "cc-excess": {
    level: "error",
    fix: "函数圈复杂度超过 10。先删除未证实的防御分支或用数据驱动分发，不要机械切碎方法或塞进高阶回调规避检查。",
  },
  "depth-excess": {
    level: "error",
    fix: "控制结构嵌套超过 3 层。先删除多余分支并用提前返回压平，仅按真实职责边界抽取具名函数。",
  },
  "poll-loop": { level: "error", fix: "循环里 sleep 轮询。改为订阅事件、Deferred 或 Stream。" },
  "unneeded-guards": {
    level: "error",
    fix: "类型已保证结果。删除重复校验或恒等转换，让内部代码直接消费上游契约。",
  },
  "await-in-loop": {
    level: "error",
    fix: "循环内逐个 await 把 IO 串行化。独立批处理用并发执行或批量查询；有序异步流直接使用 for await。",
  },
}

// ── 改动规模：按提交计，不与上游比较 ──
// 阈值取自本 fork 的历史：src 非测试代码单个提交净增 p90≈290 行；>2000 行的文件上游只有 8 个。
// 超出时由人放行：提交信息里写一行 `Guard-Allow-Large: 理由`，带这行的 git commit 在 OpenCode 里会弹出确认。
export const ALLOW_LARGE_TRAILER = "Guard-Allow-Large"
export const GUARD_CHANGE_TRAILER = "Guard-Change"
export const CHANGE_BUDGET = 300 // 单个提交：src 非测试代码净增行数（新文件同样计入）
export const CHURN_BUDGET = 650
export const MAX_PROD_FILES = 12
export const MAX_LINE_LENGTH = 200
export const PATCH_BUDGET = 150
export const PLAN_MAX_LINES = 1200
export const PLAN_MAX_CHARS = 75000
export const BIG_FILE_LINES = 2000 // 超过这个行数的文件……
export const BIG_FILE_GROWTH = 100 // ……单个提交里最多净增这么多行
export const TINY_MODULE_LINES = 40 // 新文件少于这么多有效行且只有一个导入方 → 合并回去
export const LINE_LENGTH_BASE = { ts: 40.51, tsx: 36.35 }
export const LINE_LENGTH_FACTOR = 1.15
export const OTHER_RULES: Record<string, { level: Level; fix: string }> = {
  "guard-change": {
    level: "error",
    fix: `受保护规则变更必须写明 ${GUARD_CHANGE_TRAILER}: 理由，沿用仓库既有权限审批策略。规模放行不代替规则变更声明。`,
  },
  "opencode-layer": {
    level: "error",
    fix: "opencode 内部禁止反向依赖：后端与核心域不导入 @opencode-ai/tui，核心域不导入具体插件子路径，普通 CLI 不直连 bus/global 或 session/run-state。共享纯逻辑下沉到 core/util，跨层类型用 import type。",
  },
  "no-redundant-export": {
    level: "error",
    fix: "非包入口的业务文件禁止新增间接转导出（re-export）。消费者直接从实际声明模块导入。",
  },
  "owned-cc-excess": {
    level: "error",
    fix: "新增辅助函数、横向拆分或同模块/类内方法簇复杂度超限。优先削减冗余状态与防御路径、复用既有抽象，不要通过切片或互调小类分散复杂度。",
  },
  "no-useless-state": {
    level: "error",
    fix: "禁止无用状态：只写不读的可变变量或类字段、无观察点的变量/属性连续覆盖、可由同对象状态直接推导的布尔字段，或存在等价状态的静态状态表/内部状态分派。",
  },
  "no-duplicate-state-source": {
    level: "error",
    fix: "禁止用多个状态容器重复维护同一身份键的可推导状态（如 Map 存状态同时用 Set 维护活跃态）。保留唯一事实源，其余状态按需推导。",
  },
  "no-duplicate-state-update": {
    level: "error",
    fix: "禁止在多个兄弟回调或清理分支中重复赋值同一组状态字段。抽出单一终态收尾函数复用。",
  },
  "coordination-state-excess": {
    level: "error",
    fix: "作用域、嵌套状态对象或本次改动新增的跨调用可变协调状态超限。保留单一事实源并复用既有协调机制。",
  },
  "no-useless-type": {
    level: "error",
    fix: "禁止新增无独立消费者的内部单属性包装类型链，或存在未消费/未分派死变体的内部状态联合类型。直接使用原始结构或真实分支状态。",
  },
  "no-dto-chain": {
    level: "error",
    fix: "禁止连续两层以上的纯字段搬运/改名中间结构。直接消费源结构或在边界完成一次真实转换。",
  },
  "no-relay-chain": {
    level: "error",
    fix: "禁止在既有入口与目标之间连续新增两层以上的纯转发中间函数。直接调用目标实现。",
  },
  "no-pass-through-option": {
    level: "error",
    fix: "禁止新增布尔/模式控制参数连续透传两层以上。使用既有上下文或在真正拥有该行为的模块内完成判断。",
  },
  "no-unused-contract-expansion": {
    level: "error",
    fix: "禁止为不存在的生产消费者新增可选控制参数（全未传或全传同一常量）。删除无生产调用方的扩展参数。",
  },
  "plan-size": {
    level: "error",
    fix: `单份规划文档不得超过 ${PLAN_MAX_LINES} 行或 ${PLAN_MAX_CHARS} 字符（不含换行）。合并重复章节并裁剪淘汰轮次细节，勿拼接超长行。`,
  },
  "patch-new-file": {
    level: "error",
    fix: "patches/*.patch 禁止新建源码文件（new file mode）。新增模块放进 packages/*/src/ 接受类型与门禁保护。",
  },
  "patch-size": {
    level: "error",
    fix: `单个提交的 patches/*.patch 净增超过 ${PATCH_BUDGET} 行。尽量在业务包中封装适配；确属必要大补丁时写 \`${ALLOW_LARGE_TRAILER}: 理由\` 交给人确认。`,
  },
  "change-size": {
    level: "error",
    fix: `单个提交净增超过 ${CHANGE_BUDGET} 行。拆成几个各自完整的提交；确属一个整体时，在提交信息里写 \`${ALLOW_LARGE_TRAILER}: 理由\` 交给人确认。`,
  },
  "change-churn": {
    level: "error",
    fix: `单个提交 src 非测试代码增删总计超过 ${CHURN_BUDGET} 行。拆分改动；确属整体重构时写 \`${ALLOW_LARGE_TRAILER}: 理由\` 交给人确认。`,
  },
  "change-files": {
    level: "error",
    fix: `单个提交触碰超过 ${MAX_PROD_FILES} 个 src 非测试文件。缩小单次改动边界；确属整体重构时写 \`${ALLOW_LARGE_TRAILER}: 理由\` 交给人确认。`,
  },
  "file-lines": {
    level: "error",
    fix: `文件已超过 ${BIG_FILE_LINES} 行，单个提交里最多再净增 ${BIG_FILE_GROWTH} 行。新逻辑抽成内聚的模块；确有必要时写 \`${ALLOW_LARGE_TRAILER}: 理由\` 交给人确认。`,
  },
  "added-line-length": {
    level: "error",
    fix: "新增行平均长度超限。精简过密的表达式，避免合并多行代码来规避行数预算。",
  },
  "added-line-max": {
    level: "error",
    fix: `src 非测试代码单行新增超过 ${MAX_LINE_LENGTH} 字符。拆分过密的单行表达式，避免用超长行规避行数统计。`,
  },
  "tiny-module": {
    level: "error",
    fix: `新文件少于 ${TINY_MODULE_LINES} 行有效代码，且只有一个导入方。把它合并回那个调用方，不要为几行代码单独建文件。`,
  },
  "ci-soft": { level: "error", fix: "失败不阻塞的 CI 等于注释。要么设为必过，要么删除该 job。" },
  "ci-timeout": { level: "error", fix: "超时只在各包 test 脚本里定义一次。CI 按平台放宽超时等于给慢测试开后门。" },
}

export const LIMITS = {
  cc: 10,
  depth: 3,
  moveCC: 2,
  helpers: 2,
  clusterMinCC: 2,
  literalRatio: 0.5,
  methodBag: 2,
  serialDepth: 2,
  spread: 4,
  dispatch: 5,
  serial: 3,
  serialCC: 18,
  heavyCC: 14,
  clusterCC: 35,
  classMethods: 5,
  moduleFunctions: 6,
  newStates: 3,
  states: 4,
  containers: 4,
  capturedBy: 2,
  bagStates: 2,
  matchedNames: 2,
  relayLayers: 2,
  dtoLayers: 2,
  wrapperTypes: 2,
  controlVariants: 8,
  optionFields: 10,
  smallOptions: 6,
  constantCalls: 2,
  updateCallbacks: 3,
  sharedWrites: 2,
}

export const ruleInfo = (rule: string): { level: Level; fix: string } =>
  BOUNDARY_RULES[rule] ??
  SHAPE_RULES[rule] ??
  SEMANTIC_RULES[rule] ??
  OTHER_RULES[rule] ??
  RATCHETS.find((r) => r.id === rule) ?? { level: "error", fix: "" }
