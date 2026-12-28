我建议将当前 Guard 按照**数据来源 → 统一解析 → 事实分析 → 规则判定 → 差分裁决 → 执行与展示**重新组织。

核心原则是：

> 同一份源码只由一个模块负责解析，同一种代码事实只由一个模块负责提取，同一条规则只由一个模块负责判定，同一次违规只由一个模块负责裁决。

以后新增一条规则，绝大多数情况下应该只需要增加判定逻辑，而不需要重新编写 AST 遍历、符号解析、依赖追踪、基线比较等代码。

# 一、当前架构的问题在哪里

我重新检查了工作区最新的 Guard 实现，包括已经暂存的修改。目前的实际结构大致如下。

```mermaid
flowchart TD
    Git[Git / 工作区] --> Gate[gate.ts]
    Plugin[guard.ts 插件] --> Gate
    CI[ci.ts] --> Check
    Gate --> Check[check.ts]

    Check --> Lib[lib.ts]
    Check --> Graph[graph.ts]
    Check --> Syntax[syntax.ts]
    Check --> Shape[shape.ts]
    Check --> Structural[structural.ts]
    Check --> Semantic[unneeded-guards.ts]
    Check --> Size[size.ts]
    Check --> Lint[lint.ts]

    Graph --> Lib
    Semantic --> SemanticRules[semantic.ts]

    Lib --> P1[源码解析]
    Syntax --> P2[源码解析及独立 Program]
    Shape --> P3[源码解析]
    Structural --> P4[源码解析及独立 Program]
    Semantic --> P5[独立类型 Program]
    Size --> P6[源码解析]
    Lint --> P7[诊断定位再次解析]
    Check --> P8[导出与规则匹配再次解析]

    Gate --> Affected[affected.ts]
    Affected --> Graph
    Affected --> Lib

    Check --> Report[report.ts]

    classDef duplicate fill:#7f1d1d,color:#fff,stroke:#ef4444
    class P1,P2,P3,P4,P5,P6,P7,P8 duplicate
```

现在实际上是每个检查器都带着自己的部分分析能力。

## 具体重复职责

| 重复能力                | 当前涉及文件                                             |
| ----------------------- | -------------------------------------------------------- |
| 源码 AST 解析           | `lib`、`check`、`shape`、`structural`、`size`、`lint`    |
| TypeScript Program 创建 | `lib`、`syntax`、`structural`、`unneeded-guards`         |
| 模块路径解析            | `graph`、`structural`、`check`、`size`                   |
| 函数身份识别            | `identity`、`shape`、`structural`、`syntax`              |
| 圈复杂度计算            | `shape`、`structural`                                    |
| 函数调用关系            | `syntax`、`structural`、`semantic`                       |
| 基线比较                | `check`、`structural`、`size`                            |
| 文件适用范围            | `rules`、`affected-rules`、`check`、`structural`、`size` |
| Plan 与 Patch 规模检查  | `size`、`.opencode/plugins/guard.ts`                     |
| 测试影响范围            | `affected`、`affected-rules`、`select-tests`、`gate`     |

例如：

- `script/guard/lib.ts:74` 创建 AST 解析 import。
- `script/guard/shape.ts:17` 再次创建 AST 计算复杂度。
- `script/guard/structural.ts:130` 再次创建 AST。
- `script/guard/check.ts:799` 再次创建 AST 检查导出。
- `script/guard/check.ts:956` 再次创建 AST 检查写法。
- `script/guard/lint.ts:63` 再次创建 AST 定位诊断。

这些操作部分存在不同的编译上下文需求，但大量语法级解析可以共享。

当前 `structural.ts` 更是已经发展成了一个小型独立静态分析器，同时拥有解析、调用图、状态提取、复杂度计算和规则裁决能力。

这正是最应该优先拆解的地方。

# 二、重新组装后的整体架构

我会把 Guard 组织为七个职责明确的模块组。

```mermaid
flowchart TB
    subgraph Entry["① 触发入口"]
        Plugin["Agent Plugin"]
        Hook["Git Hooks"]
        CI["GitHub Actions"]
        CLI["手动 CLI"]
    end

    subgraph Execution["② 任务编排"]
        Gate["gate.ts"]
        Check["check.ts"]
        Test["测试执行"]
        Bench["性能基准"]
    end

    subgraph Input["③ 输入与快照"]
        Snapshot["snapshot.ts"]
        Scope["scope.ts"]
        Policy["policy.ts"]
    end

    subgraph Analysis["④ 统一分析"]
        Source["source.ts"]
        Project["project.ts"]
        Graph["graph.ts"]
        Facts["facts.ts"]
        Identity["identity.ts"]
    end

    subgraph Rules["⑤ 规则判定"]
        Boundary["boundary.ts"]
        Capability["capability.ts"]
        Semantic["semantic.ts"]
        Complexity["complexity.ts"]
        State["state.ts"]
        Flow["flow.ts"]
        Size["size.ts"]
        Lint["lint.ts"]
    end

    subgraph Decision["⑥ 统一裁决"]
        Compare["compare.ts"]
        Baseline["baseline.json"]
    end

    subgraph Output["⑦ 输出"]
        Report["report.ts"]
        UI["ui.ts"]
        Feedback["Agent Feedback"]
    end

    Plugin --> Gate
    Hook --> Gate
    CI --> Gate
    CLI --> Check

    Gate --> Check
    Gate --> Test
    Gate --> Bench

    Check --> Snapshot
    Check --> Scope
    Check --> Policy

    Snapshot --> Source
    Scope --> Source
    Source --> Project
    Source --> Graph
    Project --> Facts
    Graph --> Facts
    Identity --> Facts

    Facts --> Boundary
    Facts --> Capability
    Facts --> Semantic
    Facts --> Complexity
    Facts --> State
    Facts --> Flow
    Snapshot --> Size
    Source --> Size
    Snapshot --> Lint
    Source --> Lint

    Boundary --> Compare
    Capability --> Compare
    Semantic --> Compare
    Complexity --> Compare
    State --> Compare
    Flow --> Compare
    Size --> Compare
    Lint --> Compare

    Policy --> Compare
    Baseline --> Compare
    Compare --> Report
    Report --> UI
    Report --> Feedback

    Graph --> Test

    classDef shared fill:#164e63,color:#fff,stroke:#22d3ee
    classDef decision fill:#14532d,color:#fff,stroke:#4ade80
    class Source,Project,Graph,Facts,Identity shared
    class Compare,Baseline decision
```

蓝色部分是所有规则共享的分析能力，绿色部分统一决定是否阻断。

# 三、具体文件目录应该如何组织

以下是我建议的目标结构。保留现有外部执行入口，内部按照职责重新归类。

```mermaid
flowchart LR
    Root["script/guard/"]

    Root --> Entry["执行入口"]
    Entry --> E1["gate.ts"]
    Entry --> E2["check.ts"]
    Entry --> E3["ci.ts"]
    Entry --> E4["preflight.ts"]

    Root --> Core["core/"]
    Core --> C1["snapshot.ts"]
    Core --> C2["scope.ts"]
    Core --> C3["policy.ts"]
    Core --> C4["identity.ts"]
    Core --> C5["compare.ts"]

    Root --> Analysis["analysis/"]
    Analysis --> A1["source.ts"]
    Analysis --> A2["project.ts"]
    Analysis --> A3["graph.ts"]
    Analysis --> A4["facts.ts"]

    Root --> Rules["rules/"]
    Rules --> R1["boundary.ts"]
    Rules --> R2["capability.ts"]
    Rules --> R3["semantic.ts"]
    Rules --> R4["complexity.ts"]
    Rules --> R5["state.ts"]
    Rules --> R6["flow.ts"]
    Rules --> R7["size.ts"]
    Rules --> R8["lint.ts"]

    Root --> Testing["testing/"]
    Testing --> T1["affected.ts"]
    Testing --> T2["coverage.ts"]
    Testing --> T3["budget.ts"]
    Testing --> T4["leak-preload.ts"]
    Testing --> T5["httpapi.test.js"]

    Root --> Reporting["输出与配置"]
    Reporting --> O1["report.ts"]
    Reporting --> O2["ui.ts"]
    Reporting --> O3["baseline.json"]
    Reporting --> O4["config.json"]

    Root --> Bench["bench/"]
    Root --> Tests["test/"]
    Root --> Dashboard["dashboard/"]
```

这里的目录表示最终职责归属。实际调整时，没有必要为了目录整齐而一次性移动所有文件，尤其是已经被 Git Hook、CI 和其他包直接引用的入口。

# 四、第一层：执行入口

这一层只决定**什么时候执行、执行哪些任务、如何组织任务**。

| 文件                         | 唯一职责                                                             |
| ---------------------------- | -------------------------------------------------------------------- |
| `gate.ts`                    | 编排 commit、stop、push、contracts，调度任务、并行执行、汇总退出状态 |
| `check.ts`                   | 一次静态检查的公共入口，加载输入、调用分析器、执行规则、返回结果     |
| `ci.ts`                      | GitHub Actions 环境适配、矩阵、提交范围、任务结果                    |
| `preflight.ts`               | 跨平台预检的发起、查询、复用和状态判断                               |
| `.opencode/plugins/guard.ts` | 接收 Agent 编辑事件，提交检查请求，将结果反馈给 Agent                |
| `.husky/*`                   | 启动对应的 Guard 命令                                                |

目前 `check.ts` 超过一千行，因为它承担了大量本该分离的实际业务判断。

例如以下职责都应该迁出去：

| 当前代码                         | 应归属                               |
| -------------------------------- | ------------------------------------ |
| `check.ts:551` 工作流规则        | `rules/boundary.ts` 或独立工作流规则 |
| `check.ts:573` 源码视图          | `analysis/source.ts`                 |
| `check.ts:624` 类型分析启动      | `analysis/project.ts`                |
| `check.ts:656` 基线校验          | `core/compare.ts`                    |
| `check.ts:718` 包边界            | `rules/boundary.ts`                  |
| `check.ts:775` 依赖收集          | `analysis/graph.ts`                  |
| `check.ts:791` 重复导出          | `rules/boundary.ts`                  |
| `check.ts:902` OpenCode 内部分层 | `rules/boundary.ts`                  |
| `check.ts:950` 写法规则          | `rules/capability.ts`                |
| `check.ts:994` 输出格式          | `report.ts`                          |

最终 `check.ts` 的主流程应该能够简化成这样的形式：

```ts
const snapshot = await loadSnapshot(input)
const scope = resolveScope(snapshot)
const analysis = await analyze(snapshot, scope)
const findings = await inspect(analysis)
const result = compare(findings, snapshot.baseline)

return result
```

这是职责示意。入口只关心这几个步骤。

# 五、第二层：基础设施与输入管理

## `core/snapshot.ts`：唯一的数据来源

负责：

- 工作区、暂存区、指定 Commit。
- Base 与 Candidate 快照。
- Git diff、删除、新增、移动。
- Git blob 批量读取。
- 子模块版本。
- 文件内容和版本身份。
- 必须落盘时的临时快照及清理。

目前散落在 `lib.ts`、`check.ts`、`lint.ts`、`size.ts` 中的 Git 读取和快照管理，都应收敛到这里。

其他文件通过快照读取内容。

```ts
snapshot.read(file)
snapshot.files
snapshot.changes
snapshot.revision
```

规则本身不应该调用 Git，也不应该直接读取当前工作区文件，否则容易把其他 Agent 尚未暂存的修改混入当前检查。

## `core/scope.ts`：唯一的检查范围定义

目前多个文件都在重复判断文件归属。

统一负责：

- 生产代码、测试代码、生成代码。
- 包身份和源码目录。
- 业务代码与基础设施代码。
- 是否需要语法分析、语义分析、完整依赖图。
- 哪些配置变化会影响哪些文件。
- 受影响的包、平台及契约测试。

例如：

```ts
scope.production
scope.tests
scope.changed
scope.affected
scope.generated
```

这样未来增加一个 `background/`、`workflow/` 或其他业务目录，默认继承生产规则。

## `core/policy.ts`：唯一的规则配置

接收目前 `rules.ts` 和 `affected-rules.ts` 里的配置职责。

负责：

- 包依赖矩阵。
- 受保护路径。
- 规则适用范围。
- 复杂度、规模等阈值。
- 既有明确允许的特殊入口。
- 规则等级及修复提示。

这里应该是纯数据和轻量配置，不加载 TypeScript，不解析源码。

## `core/identity.ts`：统一身份识别

负责：

- 文件身份。
- 函数与声明身份。
- AST 结构指纹。
- 绑定对应关系。
- 违规位置及出现次数。
- 基线与候选的移动识别。

这部分应该服务于所有规则，防止不同规则各自用函数名、行号、字符串或 Set 识别同一个东西。

## `core/compare.ts`：唯一的差分裁决

这是我认为非常重要的一个独立文件。

所有规则都只需要报告：

> 在这个版本的源码中，我发现了什么。

由 `compare.ts` 统一判断：

- 是否为历史存量。
- 是否为新增副本。
- 是否为移动。
- 是否新增复杂度。
- 是否超过允许阈值。
- 是否允许已有的授权声明。
- 是否需要阻断。

```mermaid
flowchart TD
    A[Base 分析结果] --> C[统一身份匹配]
    B[Candidate 分析结果] --> C
    D[持久化架构基线] --> C

    C --> E[一对一存量匹配]
    E --> F[计算新增及增长]
    F --> G[应用规则等级与既有授权范围]
    G --> H{违规等级}

    H -->|Error| I[拒绝]
    H -->|Warning| J[提示]
    H -->|无新增违规| K[通过]
```

目前 `structural.ts:1753` 自己维护一大套前后比较，而 `check.ts` 又有一套统一比较。

这两个部分应该真正合并。

# 六、第三层：统一分析引擎

**这是整个重构最有价值的部分。**

```mermaid
flowchart TD
    Snapshot["snapshot.ts<br/>源码快照"]

    Snapshot --> Source["source.ts<br/>源码与 AST"]
    Source --> Project["project.ts<br/>编译配置、Program、TypeChecker"]
    Source --> Graph["graph.ts<br/>模块依赖图"]
    Project --> Graph

    Source --> Facts["facts.ts<br/>共享代码事实"]
    Project --> Facts
    Graph --> Facts

    Facts --> Functions["函数与调用关系"]
    Facts --> Symbols["符号与别名"]
    Facts --> Control["条件与控制流"]
    Facts --> Data["参数与字段来源"]
    Facts --> State["状态读写与捕获"]
    Facts --> Effects["Effect 与资源操作"]

    Functions --> Rules[规则消费者]
    Symbols --> Rules
    Control --> Rules
    Data --> Rules
    State --> Rules
    Effects --> Rules
```

## `analysis/source.ts`：源码解析

唯一负责 Guard 自身的通用语法级解析。

| 能力         | 用途                         |
| ------------ | ---------------------------- |
| 文件内容缓存 | 相同快照不重复读取           |
| SourceFile   | 共享 AST                     |
| ScriptKind   | TS、TSX、JS 等正确解析       |
| 语法诊断     | 检测非法源码                 |
| 行列定位     | 所有规则共享                 |
| 注释与 Token | 写法、注释、行长度及身份分析 |

其他规则获取已经存在的 `SourceFile`，不再自行调用 `ts.createSourceFile()`。

## `analysis/project.ts`：类型与模块解析

统一接管 TypeScript 编译上下文。

负责：

- tsconfig 查找、继承和解析。
- CompilerHost。
- Program 与 TypeChecker。
- 外部依赖和 workspace 解析。
- 路径别名、条件导出。
- 文件系统存在性缓存。
- 模块解析缓存。

当前的 `unneeded-guards.ts` 和 `structural.ts:110` 中的 Program 创建都归入这里。

这里需要保留一个技术区别：快速语法检查与完整类型检查的编译环境不同。应在同一模块中按需要提供不同能力，同一个快照、同一套有效配置下复用相同分析结果。

不应该为了单文件编辑反馈，强制构建整个仓库的类型程序。

## `analysis/graph.ts`：依赖和调用关系

负责所有需要跨文件追踪的关系。

```mermaid
flowchart LR
    A[文件] --> B[Import / Export]
    B --> C[模块目标]
    C --> D[正向依赖]
    C --> E[反向消费者]

    F[函数] --> G[直接调用]
    F --> H[方法调用]
    F --> I[回调引用]
    F --> J[Effect 调用关系]

    D --> K[统一依赖图]
    E --> K
    G --> K
    H --> K
    I --> K
    J --> K

    K --> L[架构边界]
    K --> M[累计复杂度]
    K --> N[中间层识别]
    K --> O[测试选择]
```

模块图和函数调用图可以作为同一个模块内的两种独立关系，按需求构建。

尤其应该消除当前 `check.ts:775` 的临时依赖收集逻辑，以及 `affected.ts:28` 独立重新建图造成的重复工作。

## `analysis/facts.ts`：统一代码事实提取

这个文件负责将源码转换为规则可以直接消费的事实。

例如：

```ts
const facts = {
  declarations,
  references,
  calls,
  conditions,
  assignments,
  reads,
  captures,
  returns,
}
```

它只描述程序做了什么，不判断这样做合不合理。

例如：

```ts
const active = new Set()
active.add(id)
active.delete(id)
```

分析结果应该能够表达：

| 事实     | 结果           |
| -------- | -------------- |
| 声明身份 | active         |
| 实际能力 | Set            |
| 生命周期 | 所属函数或闭包 |
| 写入操作 | add            |
| 删除操作 | delete         |
| 身份键   | id 的真实符号  |
| 消费者   | 实际读取位置   |

有了这些事实，状态重复、协调状态、模块级状态、未消费状态、状态机膨胀等规则就不需要各自重新扫描同一个函数。

# 七、第四层：规则应该如何分类

我建议按照**规则所约束的行为**分文件。

| 文件            | 完整职责                                                                |
| --------------- | ----------------------------------------------------------------------- |
| `boundary.ts`   | 包依赖、分层、跨域、间接导出、生产代码引用测试、依赖环                  |
| `capability.ts` | 定时器、进程、环境变量、Effect 执行、同步阻塞、隐式上下文、测试禁用指令 |
| `semantic.ts`   | 重复校验、恒真恒假、类型逃逸、默认值、重复解码、无效转换                |
| `complexity.ts` | 函数 CC、嵌套深度、累计 CC、独占实现、辅助函数簇、无状态类              |
| `state.ts`      | 状态创建、生命周期、重复状态源、协调状态、无观察点迁移、状态等价        |
| `flow.ts`       | 参数透传、DTO 链、纯转发、重复类型、无消费者接口扩张、失败恢复          |
| `size.ts`       | Commit 规模、Patch、Plan、单行、大文件、小型模块                        |
| `lint.ts`       | 外部 Oxlint 调用与诊断转换                                              |

其中几个文件尤其需要强调。

### `rules/complexity.ts`

统一接收：

- 当前 `shape.ts` 的圈复杂度计算。
- 当前 `structural.ts` 的入口累计复杂度。
- 类方法簇和模块函数簇。
- 横向及纵向拆分。

**同一个判断节点，只定义一次复杂度贡献。**

例如 `if`、`??`、`&&`、`?.` 在基础复杂度和累计复杂度中应该使用同一份节点统计。

目前 `shape.ts:59` 和 `structural.ts:92` 仍然独立维护复杂度识别。

### `rules/state.ts`

统一承接目前分散在不同位置的状态规则。

```mermaid
flowchart TD
    Facts[统一状态读写事实]

    Facts --> A[模块状态]
    Facts --> B[只写不读]
    Facts --> C[无观察点覆盖]
    Facts --> D[重复状态源]
    Facts --> E[重复终态更新]
    Facts --> F[协调对象膨胀]
    Facts --> G[派生状态]
    Facts --> H[等价状态机]

    A --> Result[Finding]
    B --> Result
    C --> Result
    D --> Result
    E --> Result
    F --> Result
    G --> Result
    H --> Result
```

未来新增一种状态容器，例如新的 Effect 数据结构，只需要在共享分析层补充其读写语义，所有适用的状态规则就可以共同获得检测能力。

### `rules/flow.ts`

统一处理数据在模块之间如何传递、加工和消费。

这是之前 `structural.ts` 中大量逻辑的自然归属。

例如：

```ts
function a(ctx) {
  return b(ctx.strict)
}

function b(strict) {
  return c(strict)
}
```

无论使用布尔参数、对象属性、局部变量别名，还是经过其他结构包装，只要实际数据来源、流向及消费关系一致，就应该通过同一套分析进行判断。

### `rules/lint.ts`

Oxlint 是外部分析工具，拥有自己的解析引擎，无法直接共享 Guard 的 TypeScript AST。

它应当只负责：

1. 调用 Oxlint。
2. 获取诊断。
3. 将诊断关联到共享源码中的位置和身份。
4. 返回统一的检查结果。

目前它自己负责子模块导出、依赖链接、源码重解析和诊断定位，其中前两项应交给快照模块。

# 八、第五层：测试选择与验证

当前测试体系本身的职责也需要理顺。

```mermaid
flowchart TD
    Changes[变更文件及符号] --> Scope[scope.ts]
    Graph[共享依赖图] --> Affected[affected.ts]
    Scope --> Affected

    Affected --> Static[静态受影响测试]
    Static --> Coverage[coverage.ts]
    Map[历史覆盖率图] --> Coverage
    Coverage --> Plan[最终测试集合]

    Plan --> Gate[gate.ts]
    Gate --> Unit[业务测试]
    Gate --> Contract[契约测试]
    Gate --> HTTP[HTTP API 测试]
    Gate --> Leak[资源泄漏检测]
    Gate --> Budget[工作量预算]
```

| 文件              | 职责                                                 |
| ----------------- | ---------------------------------------------------- |
| `affected.ts`     | 基于已有依赖图和统一范围，计算必须执行的测试         |
| `coverage.ts`     | 构建、验证和消费覆盖率图，承接当前 `select-tests.ts` |
| `budget.ts`       | SQL 次数、读取行数、读取字节等工作量预算             |
| `leak-preload.ts` | 测试进程资源生命周期检查                             |
| `httpapi.test.js` | HTTP API 的 coverage、auth、effect 契约入口          |
| `gate.ts`         | 启动测试、控制并行度、汇总结果                       |

`affected-rules.ts` 中的范围配置归 `scope.ts` 和 `policy.ts`，测试选择算法归 `affected.ts`。

现在 `gate.ts:200-219` 还负责静态测试计划与覆盖率图的合并，这部分应该归测试选择模块自己完成。

# 九、性能基准和报告

现有 `bench/` 的划分相对清晰，可以基本沿用。

| 文件                       | 职责                              |
| -------------------------- | --------------------------------- |
| `bench/harness.ts`         | 通用基准执行、采样、统计及判定    |
| `bench/opencode.ts`        | OpenCode 实际基准场景调度         |
| `bench/budgets.ts`         | 基准场景与预算                    |
| `bench/protocol.ts`        | 基准响应协议校验                  |
| `bench/workload.ts`        | 工作负载和测试输入                |
| `bench/tui.ts`             | TUI 测试驱动                      |
| `bench/tui-driver.tsx.txt` | 被测进程内部的 TUI 驱动实现       |
| `report.ts`                | JSON、Markdown、CI 注释及报告数据 |
| `ui.ts`                    | 终端显示和进度                    |
| `site.sh`                  | 看板数据发布                      |
| `dashboard/index.html`     | 历史结果可视化                    |

这里需要保持报告模块的轻量性。当前 `report.ts:12` 已经明确部分报告任务只安装 Bun，不安装工作区依赖。

因此报告模块不能因为读取规则说明而被迫加载 TypeScript 分析器。

# 十、现有文件最终应该如何拆解

这是最直接的新旧职责映射。

| 当前文件             | 建议最终归属                                                               |
| -------------------- | -------------------------------------------------------------------------- |
| `lib.ts`             | 拆入 `snapshot`、`source`、`scope`、`graph`                                |
| `check.ts`           | 保留入口，裁决、解析、规则、输出全部迁出                                   |
| `rules.ts`           | 纯配置归 `policy`，业务判断归各规则文件                                    |
| `syntax.ts`          | 符号解析归分析层，规则归 `capability`、`complexity`、`flow`                |
| `shape.ts`           | 合入 `complexity`                                                          |
| `structural.ts`      | 拆入 `project`、`graph`、`facts`、`state`、`flow`、`complexity`、`compare` |
| `unneeded-guards.ts` | Program 管理归 `project`，必要的隔离进程入口保留                           |
| `semantic.ts`        | 保留类型语义规则                                                           |
| `graph.ts`           | 保留并扩展统一关系分析                                                     |
| `identity.ts`        | 保留并统一全部身份识别                                                     |
| `size.ts`            | 保留规模判断，移除独立解析和快照获取                                       |
| `lint.ts`            | 保留外部 lint 适配                                                         |
| `affected-rules.ts`  | 拆入 `scope`、`policy`、`affected`                                         |
| `affected.ts`        | 统一静态选测                                                               |
| `select-tests.ts`    | 覆盖率管理                                                                 |
| `gate.ts`            | 纯任务编排                                                                 |
| `ci.ts`              | CI 适配                                                                    |
| `preflight.ts`       | 远端预检生命周期                                                           |
| `report.ts`          | 统一输出                                                                   |
| `ui.ts`              | 终端展示                                                                   |

# 十一、重组之后一次检查应该如何运行

```mermaid
flowchart TD
    Start[收到检查请求] --> Scope[确定变更内容和影响范围]
    Scope --> Snapshot[建立共享快照]

    Snapshot --> Base[Base 分析]
    Snapshot --> Candidate[Candidate 分析]

    Base --> BC{已有有效分析结果}
    Candidate --> CC{已有有效分析结果}

    BC -->|有| BR[复用分析结果]
    BC -->|无| BA[执行必要分析]
    CC -->|有| CR[复用分析结果]
    CC -->|无| CA[执行必要分析]

    BR --> Facts[统一代码事实]
    BA --> Facts
    CR --> Facts
    CA --> Facts

    Facts --> Trusted[可信规则判定]
    Facts --> Changed{候选规则是否发生实质变化}

    Changed -->|是| CandidateRules[候选规则判定]
    Changed -->|否| Compare[统一差分裁决]

    Trusted --> Compare
    CandidateRules --> Compare

    Compare --> Report[统一报告]
    Report --> End[返回执行结果]
```

这里还有一个重要约束：可信规则和候选规则只有在分析实现、输入、配置及依赖一致时才能共享结果。候选分析器发生变化时，可信规则仍然独立执行。

这样能避免重复计算，同时保留现在双重检查的严格性。

# 十二、我认为最应该坚持的架构约束

重组后，可以直接在 Guard 自身的架构测试中固定以下约束。

| 操作                     | 唯一允许负责的模块 |
| ------------------------ | ------------------ |
| 读取 Git 源码快照        | `snapshot.ts`      |
| 创建通用 SourceFile      | `source.ts`        |
| 创建 TypeScript Program  | `project.ts`       |
| 解析 tsconfig 和模块目标 | `project.ts`       |
| 构建依赖图和调用图       | `graph.ts`         |
| 提取共享代码事实         | `facts.ts`         |
| 生成统一违规身份         | `identity.ts`      |
| 定义规则阈值             | `policy.ts`        |
| 判断历史存量及新增违规   | `compare.ts`       |
| 调用 Oxlint              | `lint.ts`          |
| 计算测试范围             | `affected.ts`      |
| 决定任务执行顺序         | `gate.ts`          |
| 格式化检查结果           | `report.ts`        |

例如未来 Agent 在 `rules/state.ts` 里面新增 `ts.createProgram()`，或者在 `rules/flow.ts` 里面重新实现 import 路径解析，直接由架构检查阻断。

这套约束也应该应用到 Guard 自身，避免 Guard 在限制业务代码过度实现的过程中，自己持续产生重复实现。

---

**我的最终判断是，当前最值得重构的并非具体的规则判据，而是规则下面的分析基础设施。**

优先拆解 `lib.ts`、`check.ts`、`syntax.ts`、`structural.ts` 四个职责过重的文件，将解析、事实、判定、裁决真正分离。现有规则全部可以在统一分析结果之上重新组合。

这样未来每增加一种新的识别能力，所有规则都可以享受到收益；每增加一条新规则，也无需再造一个分析器。