# Guard：代码门禁

Guard 对比两份源码，拦截新增违规；按提交检查改动规模，按影响范围选择测试。Git Hook、OpenCode 插件和 GitHub Actions 共用这套检查。

## 日常使用

以下命令从仓库根目录执行。安装项目依赖后，静态检查需要 Bun、Node.js、Git 和 tar；远端预检使用已登录的 `gh`。

| 目的 | 命令 |
| --- | --- |
| 只看本次编辑的语法和局部依赖 | `bun script/guard/check.ts . --files packages/core/src/foo.ts --syntax-only` |
| 对指定文件做正式检查 | `bun script/guard/check.ts . --files packages/core/src/foo.ts,packages/core/src/bar.ts` |
| 检查暂存区 | `bun script/guard/check.ts . --staged` |
| 按提交钩子的方式检查暂存区与提交信息 | `bun script/guard/gate.ts commit --message <提交信息文件>` |
| 对比两个提交，输出 JSON | `bun script/guard/check.ts . --commit <head> --changed-since <base> --json guard.json` |
| 只查看静态选测计划 | `bun script/guard/affected.ts . --files packages/core/src/foo.ts` |
| 只验证 Guard 本身 | `bun run --cwd script/guard typecheck` 和 `bun run --cwd script/guard test` |

文件名用仓库相对路径，多个文件用逗号分隔。根目录的 `bun run lint` 调用 `check.ts .`，检查整个工作区。

`check.ts` 和 `gate.ts` 退出码：`0` 通过，`1` 有阻断项或仍在等待预检，`2` 执行异常。看到违规时先看规则名、文件位置、实际值和允许值。执行异常时先查错误信息，例如无效比较引用、冲突的暂存区、语法错误或无效基线。

## Agent 操作

`.opencode/plugins/guard.ts` 追踪当前会话使用编辑工具触及的文件。插件读取文件并反馈结果，不改写源码。

1. 编辑 `packages/` 下的源码后，插件对编辑目标执行 `--syntax-only`。此模式用 Git 批量读取 HEAD 中的对照文本，按需追踪定义，省去完整包类型检查和 Oxlint。
2. 编辑 `docs/plans/*.md` 或 `patches/*.patch` 后，插件提示文档超限、补丁超限及新建文件标记。修改门禁声明路径时，插件提示提交信息要求。
3. 会话空闲时，插件对本轮触及的 `packages/` 文件执行 `gate.ts stop --files ...`，随后清空记录。违规和测试失败以 `noReply` 写回会话，检查器异常单独通知用户。
4. 只改动指定任务所需的代码。遇到复杂度、状态或转发违规，先检查能否复用已有实现、删除中间层或收回多余状态。按相同范围复查，保留原有断言和预算。

会话范围来自编辑工具参数。Shell 修改不会自动加入；多人编辑同一文件时，反馈基于文件当前内容。提交前以暂存快照为准。

插件拒绝关闭 Hook、修改 `core.hooksPath`、绕过正常提交流程修改引用，以及 Agent 在命令中设置 `GUARD_*`。提交声明、文件式提交信息和需要确认的 Git 操作沿用 `.opencode/opencode.jsonc` 的权限配置。插件或权限配置修改后，重启 OpenCode 生效。

## 检查流程与职责

```mermaid
flowchart TD
  Entry["Hook · 插件 · CI"] --> Gate["gate.ts：调度"]
  Gate --> Check["check.ts：静态检查"]
  Check --> Inputs["core：检查范围、比较快照、候选快照"]
  Inputs --> Analysis["analysis：源码、编译环境、关系图、代码事实"]
  Analysis --> Rules["rules：各类规则"]
  Policy["core/policy.ts：配置与阈值"] --> Rules
  Rules --> Compare["core/compare.ts：存量与增量"]
  Identity["core/identity.ts · baseline.json"] --> Compare
  Policy --> Compare
  Compare --> Report["report.ts：检查报告"]
  Gate --> Tests["testing：选测与验证"]
  Analysis --> Tests
  Gate --> UI["ui.ts：任务进度与失败摘要"]
```

### 入口与输出

| 文件 | 职责 |
| --- | --- |
| `gate.ts` | 编排 `commit`、`stop`、`push`、`suites`、`contracts`，调度可信检查、候选检查、测试和预检，汇总退出状态。 |
| `check.ts` | 组织一次静态检查：加载输入、调用分析器与规则、提交差分裁决、输出结果。 |
| `unneeded-guards.ts` | 完整包类型检查的隔离进程入口。目标文件列表可经标准输入传递。 |
| `affected.ts`、`select-tests.ts` | 静态选测与覆盖率图的命令行入口，后者支持 `packages`、`map`、`select`。 |
| `ci.ts`、`preflight.ts` | 前者处理 Actions 任务、提交范围和平台矩阵；后者管理远端预检的发起、查询、复用和等待。 |
| `report.ts`、`ui.ts` | 前者生成终端报告、JSON、Markdown、CI 注释和看板数据；后者显示任务进度、失败摘要及日志位置。CI 计划与报告可在只安装 Bun 的环境运行。 |

### 输入、分析与裁决

| 文件 | 职责 |
| --- | --- |
| `core/snapshot.ts` | 读取工作区、Git index、提交树、blob、diff 和包信息；管理临时快照、子模块及依赖链接。 |
| `core/scope.ts` | 识别主线、生产、测试、生成和受保护文件，确定检查范围、受影响包、契约及预检平台。 |
| `core/policy.ts` | 定义包依赖矩阵、允许入口、规则等级、修复提示、适用范围和阈值。 |
| `analysis/source.ts` | 管理快照内的源码文本和语法树，统一脚本类型、语法诊断、行列、注释、Token 与节点定位。 |
| `analysis/project.ts` | 管理 tsconfig、编译宿主、Program、TypeChecker、路径别名、包导出和文件系统查询缓存。 |
| `analysis/graph.ts` | 建立模块依赖、反向消费者、运行时环边和函数调用关系，追踪方法、回调、Effect 引用与字段搬运。 |
| `analysis/facts.ts` | 提取符号来源、声明、函数归属、分支、参数引用、状态读写、捕获和资源操作，供规则共享。 |
| `core/identity.ts` | 生成声明、函数、表达式、诊断及依赖边身份，匹配移动的实现。 |
| `core/compare.ts` | 校验和生成基线，比较存量、移动、新增副本及变化量，应用声明和额度，确定违规等级。 |

`config.json` 声明 OpenCode 配置的 schema；规则参数集中在 `core/policy.ts`。相同源码在同一快照和解析模式下复用语法树。单文件绑定、跨文件结构分析和完整包类型检查使用各自的编译环境。模块解析和文件存在性缓存跟随建图过程，避免把另一个版本的解析结果带入当前检查。

### 规则

| 文件 | 检查内容 |
| --- | --- |
| `rules/boundary.ts` | 包登记和依赖方向、Core 入口、分层、跨包路径、进程隔离、生产依赖测试、运行时环、兼容入口、间接转导出、工作流。 |
| `rules/capability.ts` | 定时器、进程、环境变量、同步阻塞、隐式上下文、Effect 执行、响应式回调、测试写法和禁用指令。 |
| `rules/semantic.ts` | 多余判空与类型转换、重复解码、不可达分支、展示文本回流、配置默认值归属。 |
| `rules/complexity.ts` | 圈复杂度、嵌套深度、循环等待和轮询、独占辅助函数、类与模块函数簇、无状态类和方法集合工厂。 |
| `rules/state.ts` | 模块级状态、只写不读、观察前覆盖、派生标记、等价状态、重复状态源、重复更新和协调状态。 |
| `rules/flow.ts` | 私有包装、纯转发链、字段搬运、控制参数透传、无消费者的可选参数、无效类型、吞错和替代成功。 |
| `rules/size.ts` | 提交规模、单行长度、文档与补丁预算、过小模块，提供编辑时的规模判定。 |
| `rules/lint.ts` | 在指定快照运行 Oxlint，把 UTF-8 字节范围换算为源码位置，返回带身份的诊断。 |

函数圈复杂度上限为 10，嵌套深度上限为 3。单函数与累计复杂度使用相同的分支计数。拆分函数时还会沿调用图统计新增的独占实现，并检查同类或同模块的函数簇。`for await` 允许有序消费异步流，循环内的固定等待仍受 `poll-loop` 检查。

提交范围中的结构增量逐笔与各自第一父提交比较，独立提交不共用新增预算。中途撤回的违规和合并提交仍按原提交报告；最终快照的依赖边界、循环、类型与测试检查照常执行。

协调状态按闭包捕获、类字段和嵌套对象统计。匹配作用域中新增至少 3 个且总数达到 4 个，或各作用域协调容器的正增长合计达到 4 个，触发 `coordination-state-excess`。具体条件见 `core/policy.ts` 中的 `LIMITS` 和对应规则。

## 快照与基线

- 工作区和暂存区默认与 HEAD 对比。`--commit <sha>` 默认与该提交的第一父提交对比，`--changed-since <base>` 指定比较起点。
- `--staged` 导出完整 index，选中消费者读取同一快照的依赖定义。修改包清单、tsconfig 或 bunfig 等元数据时，依赖检查扩到完整图。正式检查按包分析类型，选区外的定义参与推断。
- 本地 `commit`、`stop` 从 HEAD 加载可信规则，`push` 使用固定比较起点。PR 使用目标分支的规则。受保护改动按入口要求另跑候选检查，可信脚本和候选脚本分别执行。
- `baseline.json` 的 `counts` 记录架构允许项，`structured` 固定 B10 静态运行时环边，`forwarders` 和 `forwarderTargets` 固定纯转发入口及允许目标。C2 禁止增加额度、移除转发约束或降低格式版本。传入 `--previous-baseline` 时，两份基线取更严的额度。
- 写法、语义和 lint 规则按 Git 快照中的具体身份与出现次数比较。等量搬移可继承存量，复制会新增。`fallback`、`swallow` 按所属函数和出现序号匹配。复杂度按函数比较，完整实现搬移一对一继承。
- `comment`：受检源码的注释总数不增即通过。总数增加时，逐个检查注释净增的文件。每个文件新增或改写的注释上限为本文件新增代码行数的 5%，向下取整，额度不跨文件共享。每条 `//` 或每块 `/* … */` 计一次。Markdown、空行和纯注释行不计入代码行数；禁用指令另查。

`--write-baseline` 只写架构允许项和兼容入口，写法类违规仍取自 Git 快照。首次建立架构基线用 `bun script/guard/check.ts . --write-baseline`。日常业务改动保留已有基线。盘点指定提交用 `bun script/guard/check.ts . --commit <sha> --inventory --json guard.json`，报告包含原始 `findings`。

## 提交规模与声明

`.husky/commit-msg` 用 `gate.ts commit --message "$1"` 检查提交信息和暂存区。单独运行 `check.ts . --staged` 时，缺少提交信息会跳过规模检查。提交范围内逐个非合并提交计算预算，小模块按范围终点判断。

| 规则 | 判定 |
| --- | --- |
| `change-size`、`change-churn`、`change-files` | 计入规模的生产源码单次净增最多 300 行，增删合计最多 650 行，有增删的文件最多 12 个。 |
| `file-lines` | 文件超过 2000 行时，单次净增最多 100 行。 |
| `patch-size`、`patch-new-file` | `patches/*.patch` 单次合计净增最多 150 行，禁止新增 `new file mode`。 |
| `plan-size` | 每份 `docs/plans/*.md` 最多 1200 行、75000 个字符，换行符不计入字符数。 |
| `added-line-max` | 生产源码新增行最多 200 字符，按规则排除注释、导入和长字面量等。 |
| `added-line-length` | 按文件合并全部差异段。新增行均长上限为 `ceil(1.15 × max(项目基准, 修改前整文件均长, 删除行均长))`。TS 基准 40.51，TSX 基准 36.35。 |
| `tiny-module` | 新文件少于 40 行有效代码且只有一个导入方时检查拆分。包入口、仅转出、生成注册表和目录聚合器按规则排除。 |

`--files` 下提交规模只提示，`tiny-module` 仍可阻断。提交信息中的两种声明各占一行：

- `Guard-Change: 理由`：修改、删除或重命名 `script/guard/`、`.opencode/plugins/guard.ts`、`.husky/` 或 `.github/workflows/guard*.yml` 时，在 commit-msg 阶段检查。推送范围不追溯历史声明。
- `Guard-Allow-Large: 理由`：只适用于 `change-size`、`change-churn`、`change-files`、`file-lines` 和 `patch-size`。`--no-trailer` 忽略该声明，`--allow-large` 表示已有审批。其他规则独立执行。

## 选测与推送

`testing/affected.ts` 沿静态依赖图反向找测试。主线预算和冒烟用例始终入选。根配置影响全部主线包，包内公共输入影响所属包，依赖补丁按 `bun.lock` 追踪。单包选中超过一半测试时升级为全包。Guard 改动会选中 `test/` 自测，`schema`、`protocol` 有独立契约入口。

`testing/coverage.ts` 建立、校验和合并行覆盖率图。静态全包计划保留；映射不完整时保留静态候选并补充命中的测试。测试新增、被修改或缺少有效覆盖记录时仍会入选。`httpapi.test.js` 是 HTTP API 的固定入口，`coverage`、`auth`、`effect` 各有独立的覆盖率身份。

`testing/leak-preload.ts` 在测试结束后检查仍会阻止退出的计时器和子进程。`testing/budget.ts` 测量 SQL 次数、读取行数与字节数。各包沿用自己的测试命令和超时设置。

`.husky/pre-push` 把实际推送的 SHA 交给 `gate.ts push`。默认有改动时交给 GitHub 预检。走本地测试路径时，全包测试、检出版本不匹配或测试输入含未提交改动等情况会转交预检。

```sh
bun script/guard/preflight.ts status --sha <head> --base <base>
bun script/guard/preflight.ts wait --sha <head> --base <base>
bun script/guard/preflight.ts start --sha <head> --base <base> --platforms linux,macos,windows
```

预检按提交、比较起点和请求平台核对实际任务。`ensure` 在缺少匹配运行时启动预检，返回 `10` 表示等待，`3` 表示 `gh` 不可用或未登录。预检成功后再次推送。安装或检出等环境步骤失败时可自动重跑一次。

| 环境变量 | 用途 |
| --- | --- |
| `GUARD_IDLE` | 插件回合检查：`full`（默认）、`static` 或 `off`。 |
| `GUARD_TESTS` | `full` 允许本地执行全包，`off` 关闭本地测试。CI 忽略此变量。 |
| `GUARD_PREFLIGHT` | `auto`（默认）、`required` 或 `off`。关闭调度时，尚未完成的必需检查仍会阻断推送。 |
| `GUARD_PREFLIGHT_PLATFORMS` | 平台敏感改动的请求平台，默认 `macos,linux`。 |
| `GUARD_PREFLIGHT_FULL_PLATFORMS` | 其他改动的请求平台，默认 `linux`。 |
| `GUARD_MAP_SYNC` | `off` 关闭从 `guard-coverage-map` 自动下载覆盖率图。 |
| `GUARD_TYPESCRIPT` | 指定 TypeScript 模块路径，默认从已安装依赖解析。 |

## 报告、基准与维护

`check.ts` 支持 `--json <file>`、`--markdown <file>`、`--annotate --diff-base <base>` 和 `--quiet`。本地失败摘要附完整日志路径，日志位于 Git 目录的 `guard/logs/`。CI 结果见 Actions Summary、PR 行内注释、汇总评论和日志附件。

- `.github/workflows/guard.yml` 执行静态检查、契约、选测和所需基准，`guard-required` 核对必跑任务的实际结论。
- `guard-nightly.yml` 发布 `guard-coverage-map` 和趋势数据。`site.sh` 发布到 `bench-data`，`dashboard/index.html` 展示性能和存量趋势。
- `guard-bench-commits.yml` 支持提交列表或第一父链范围。`bench/opencode.ts` 编排场景，`bench/harness.ts` 负责采样和统计，`bench/budgets.ts` 定义预算。用 `bun script/guard/bench/opencode.ts --head <head> --base <base> --only list,stream --rounds 5` 做同机对照。

维护规则时，先在 `test/` 固定正反例和存量对照。阈值与等级改 `core/policy.ts`，范围改 `core/scope.ts`，跨规则共用的事实补在 `analysis/`，具体判据放进对应规则文件。规则读取已有快照和分析结果，存量匹配与额度交给 `core/compare.ts`。`test/architecture.test.ts` 校验源码解析、编译、建图、Git 快照和 Oxlint 的职责归属。
