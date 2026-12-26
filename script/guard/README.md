# script/guard：机械门禁

规则写在代码里，由 hook、插件和 CI 执行。
PR 使用目标分支 policy，push/preflight 使用固定比较提交的 policy；
本地 commit/stop 使用 HEAD，push 使用 since。
规则可以编辑，当前候选必须同时通过可信规则与候选规则检查。

## 文件一览

| 文件                                                             | 作用                                                                                                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `rules.ts`                                                       | 全部规则：包依赖矩阵、core 入口白名单、边界规则 B0–B10/F1、棘轮、形状规则、改动规模阈值、受保护路径、平台敏感路径                           |
| `check.ts`                                                       | 静态检查。可检查工作区、暂存区（`--staged`）、某个提交（`--commit`）或指定文件（`--files`）；输出终端文本、JSON、Markdown 和 `::error` 注释 |
| `graph.ts`、`syntax.ts`                                          | 按 tsconfig/exports 解析依赖，区分类型与运行时导入，按 AST 绑定识别受限能力                                                                 |
| `size.ts`                                                        | 改动规模：单个提交的净增、大文件的单次增长、只有一个导入方的小新文件（不读基线）                                                            |
| `baseline.json`                                                  | 存量基线，**由你生成**，只降不升（C2）                                                                                                      |
| `gate.ts`                                                        | 分层入口：`commit` / `stop` / `push` / `contracts`                                                                                          |
| `ui.ts`                                                          | 门禁的终端输出：每步一行，终端里实时显示转圈和测试进度条                                                                                    |
| `select-tests.ts`、`affected.ts`、`affected-rules.ts`            | 选测试：静态依赖确定必跑集合，覆盖率图补充；多套执行入口分别运行                                                                            |
| `preflight.ts`                                                   | 跨平台预检：固定待推送提交与比较 base，逐项核对请求平台的实际任务结果                                                                       |
| `bench/`                                                         | 端到端 A/B 基准：harness、预算、OpenCode 场景（list / open / stream / abort）                                                               |
| `report.ts`                                                      | 结果页：job summary、PR 置顶评论、看板数据合并                                                                                              |
| `dashboard/index.html`                                           | 看板单页，不依赖任何 CDN（内置 SVG 折线图），亮色/暗色自适应                                                                                |
| `ci.ts`、`site.sh`                                               | 只给 workflow 用的小工具                                                                                                                    |
| `unneeded-guards.ts`、`shape.ts`、`leak-preload.ts`、`budget.ts` | 多余防御检查、形状度量、测试泄漏检测、测试级预算                                                                                            |
| `semantic.ts`、`identity.ts`、`lib.ts` | 类型与局部数据流规则、违规身份、Git 源码与快照读取 |
| `test/`、`tsconfig.json`                                         | 规则、测试选择、执行链、基准、实际工作流判定的反例测试，以及 guard 自身类型检查                                                             |

另外两处：`.opencode/plugins/guard.ts`（Agent 侧插件），以及 `.github/workflows/` 下的 `guard.yml`、`guard-nightly.yml`、`guard-bench-commits.yml`。

## 已执行的设计约束

| 约束               | 机械判定与失败条件                                                                                                                                                        |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core 的旧 SDK 引用 | B8 只允许类型导入/导出；运行时引用直接失败                                                                                                                                |
| 依赖环             | B10 冻结已有静态运行时成环边；新增环边或替换例外位置失败，类型引用不计入运行时环。需要完整依赖图，只在 push、CI 和全量扫描时检查                                         |
| 兼容入口           | F1 固定纯转发结构及目标；混入实现、重定向到其他目标或移除锁定都会失败                                                                                                     |
| 受限 API           | 计时器、ManagedRuntime、Effect 执行/吞错、Schema.Any、Solid 异步 effect 和测试固定等待按 AST 绑定识别，覆盖别名、解构、本地转发和文字属性访问；字符串与说明文字不作为调用 |
| 快照完整性         | 暂存检查导出完整 index；只解析改动文件的导入，改到 package.json、tsconfig、bunfig 时改为完整依赖图。无效引用、语法错误、冲突 index、无效基线返回执行失败                 |
| 测试执行入口       | 新测试文件必须登记可达运行器；纯 echo、仅编译、脚本循环、漏掉发现文件的入口失败。按各包自己的 test 脚本参数执行（如 `--timeout 30000`）                                 |
| 资源泄漏           | 整轮测试结束时（所有 afterAll 执行完）仍在运行、会阻止进程退出的计时器和子进程判为泄漏，报告仓库内的创建位置；`unref()` 过的计时器不算                                    |
| 基准与预算         | 场景错误、空/非法样本、缺失指标、无效参数返回失败；取消必须发生在主模型流启动后。SQL 预算覆盖迭代消费并隔离并发/嵌套测量                                                  |

写法规则比较 base/candidate 两个快照中的具体违规身份。
表达式身份忽略无关空白、注释和行号。`comment` 只比较受检文件的注释总数，每条 `//` 和每块 `/* … */` 各计一次，允许等量改写或跨文件移动。类型和 lint 禁用指令仍单独检查。
同身份在受检文件集合内按出现重数计算，允许跨文件搬移，复制仍计为新增；不同身份不能相互抵消。
fallback/swallow 使用函数路径及发生序号，日志文案不参与身份。
圈复杂度和嵌套深度按文件与函数路径逐个比较；完整实现搬移一对一继承，复制不能继承，函数间的超额不能相互抵消。

类型分析读取同一暂存或提交快照，只检查选中的改动文件。
编辑反馈通过 Git batch 读取 HEAD 旧文本，使用局部图；提供方定义按需读取，受检集合保持不变。
push/CI 保留完整依赖图检测依赖环；包定义、tsconfig、bunfig 变更沿用完整检查。
v2/v3 基线只保存架构允许项与 forwarder。一次可信检查同时执行 C2，并取候选与可信允许数的较小值。
新增语义规则从比较快照继承存量，无需重写业务代码或提高基线计数。
根 `bun run lint`、正式 Guard 检查共用 `check.ts`，按同一 policy 配置比较两份源码的 lint 诊断。保留根 lint 的文件范围，包含测试和工程代码；配置变动同时执行候选检查。编辑反馈保持轻量，不运行完整 lint。
`await-in-loop` 的原检测条件保持，新增命中以 error 阻断。
HTTP API 的 coverage/auth/effect 分别建图、按命中行选测，进入现有 Preflight Matrix 的并行任务池。

### 防御性模式硬规则

| 规则 | 拦截范围 | 保留的合法行为 |
| --- | --- | --- |
| `unneeded-guards` | 已知类型上的重复判空、typeof、Array.isArray、String/Number 恒等转换、required 属性 in、同类型断言 | 联合判别、索引读取、泛型、as const、同名局部函数 |
| `boundary-only-validation` | core/opencode 的 session/tool/permission 和 TUI 内对业务 unknown 的收窄、断言、类型谓词及 Schema 解码 | catch 变量窄化、instanceof 分派、规则范围外的解码入口 |
| `no-impossible-branch` | 同一控制块内提前 return/throw 后重判同一条件 | 写入、调用、await 等可能改变事实后的复查 |
| `no-presentation-roundtrip` | 内部模板或 formatter 结果再恢复数字区间、match 解析；JSON stringify/parse 往返 | 原始外部文本解析、单纯缩进与行数计算 |
| `fallback` | catch 返回替代成功值，Effect 恢复 API/handler 经别名、解构或转发调用 | rethrow、Promise.reject、Effect.fail、yield* 失败传播、纯诊断 |
| `normalization-owner-only` | 在字段声明 owner 外为可选 Config/Schema 字段补字面默认值 | Config/Schema 内定义默认值、普通局部业务可选值 |

全部新增命中均为 error；分析失败返回 2，新增违规返回 1。
`defensive-check` 的语法数量代理已删除。
D3 不推导任意数组长度，D4 不追踪跨进程文本；通用重复计算和多份领域状态不靠语法猜测。

全量盘点使用 `bun script/guard/check.ts . --commit <sha> --inventory --json <report>`，
报告带 `mode: inventory` 和原始 findings。
它展示全部存量，用于抽样校准，Gate 不把它作为发布结果。
Windows 验证需要可处理仓库路径的 Git Bash/GNU tar 工具环境。

本次检查器更新与基线清理在同一个提交交付。基线保留空的 `unneeded-guards` 初始化对象，
满足父提交旧 C2 的字段存在约定；它提供零允许额度，全部失效计数仍然删除。
当前检查器忽略该标记，`--write-baseline` 只输出架构数据。

选测试先沿静态 import 图反向查找受影响的测试。覆盖率图只缩小已映射且未改动的测试范围。
静态 full 不降级；静态选中的新增或修改测试，以及建图失败的测试，仍然执行。
两种选测共用 `guardPlan`：根配置升级全部主线包，包内公共输入只升级所属包，依赖补丁按锁文件定位受影响的主线包。

单个测试文件失败、超时或缺少有效 LCOV 时，建图跳过该文件的覆盖记录，下次选测该包时仍运行它。整包无有效记录时保留上次发布的图。Playwright E2E 和性能套件不混入普通选测；schema、protocol 单独运行固定契约。

## 首次接入

### 1. 生成基线

```sh
bun install
bun script/guard/check.ts --write-baseline
bun run --cwd script/guard test
git add script/guard .opencode/plugins/guard.ts .github/workflows/guard*.yml
git commit -m "chore(guard): 引入机械门禁与基线"
```

依赖基线需要随 Guard 一起提交。写法规则的存量来自 Git 比较快照；尚未进入比较提交的代码仍算新增，重新生成基线无法给新增写法违规兑换额度。

v3 基线将架构允许项写入 `counts`，只将 B10 成环边写入 `structured`，将兼容入口的目标写入 `forwarderTargets`。C2 限制这些允许项和转发目标，禁止提高数量、迁移架构例外、移除转发锁或降低版本。发生类规则直接比较 Git 快照身份；日常业务 PR 不重新生成基线。

### 2. 接 git hook

新建 `.husky/commit-msg`（如果之前在 pre-commit 里加过 `gate.ts commit`，删掉那一行）：

```sh
#!/bin/sh
# guard：暂存区的规则检查 + 改动规模。放在 commit-msg 是因为要读提交信息里的放行标记
bun script/guard/gate.ts commit --message "$1"
```

`.husky/pre-push` 在子模块校验之前（也就是最后的 `exit` 之前）加上：

```sh
# guard：待推送提交的规则检查（逐个提交判定改动规模）+ 选中测试 + 契约测试；平台敏感改动会启动跨平台 preflight
bun script/guard/gate.ts push
```

### 3. 插件与权限

`.opencode/plugins/guard.ts` 放好即可，OpenCode 会自动加载 `.opencode/plugins/*.ts`。它从不修改、还原或删除任何文件：

- 工具执行前：拒绝没有正当用途的绕过手段：`commit -n`（提示改用 `--no-verify`，后者会走确认）、`HUSKY=0 git …`、`$env:HUSKY`、改 `core.hooksPath`、`update-ref`/`commit-tree` 这类直接改引用的命令，以及在命令里设置 `GUARD_*` 开关。
- 工具执行后：刚改过的源码文件执行 `--syntax-only` 局部反馈；类型规则在回合结束、commit 和 push 执行。改到门禁声明路径时提示提交需要 Guard-Change 理由。
- 回合结束（`session.idle`）：对本会话编辑工具碰过的 packages 文件跑 `gate.ts stop`，门禁文件留到提交检查。
  规则违规和实际测试失败写回会话，**不触发回复**。检查器执行异常只通知用户。
  `static` 只跑规则。默认模式下全量测试交给推送前的 Preflight，本地回合不因延期报错。

本会话的改动只认编辑工具（edit、write、apply_patch 等）的参数，不看 bash，也不判断其他会话。多个会话改同一个文件时，检查的是文件当前内容。

需要人来决定的操作交给 OpenCode 自己的权限确认。在 `.opencode/opencode.jsonc` 的 `permission` 里加上：

```jsonc
"permission": {
  "bash": {
    "git commit *Guard-Allow-Large*": "ask",
    "git commit *Guard-Change*": "ask",
    "git commit *-F*": "ask",
    "git commit *--file*": "ask",
    "git commit *--no-verify*": "ask",
    "git push *--force*": "ask"
  }
}
```

`-F`/`--file` 那两条是为了不让提交信息绕开确认（写进文件再提交时，命令里看不到放行标记）。

**Auto 模式下**，ask 会先交给你们的审批 reviewer 模型，由它根据对话判断你是否授权过，比如你说过“这个功能可以大提交”。如果希望只由你本人确认，把 `approvals_reviewer` 设为 `"user"`，不过这是全局设置，所有权限请求都会改成由你确认。

`Guard-Change: 理由` 仅在 commit-msg 检查暂存的门禁变更，包含删除和重命名。声明路径为 `script/guard/`、`.opencode/plugins/guard.ts`、`.github/workflows/guard*.yml`、`.husky/`。push/CI 不追溯历史声明，普通 prompt/skill 不要求此声明。该声明沿用上述 ask/Auto 策略；`Guard-Allow-Large` 只影响规模规则。配置与插件调整后重启 OpenCode 生效。

启动 OpenCode 时可设的环境变量（Agent 在命令里改不了）：

| 变量             | 取值                                                |
| ---------------- | --------------------------------------------------- |
| `GUARD_IDLE`     | `full`（默认，静态 + 受影响测试）/ `static` / `off` |

### 4. GitHub 设置

1. **CODEOWNERS**（`.github/CODEOWNERS`，它本身也是受保护路径）：

   ```
   /script/guard/                @SMARK2022
   /.opencode/plugins/guard.ts   @SMARK2022
   /.opencode/policy/            @SMARK2022
   /.github/workflows/           @SMARK2022
   /.github/CODEOWNERS           @SMARK2022
   /.husky/                      @SMARK2022
   ```

2. **Ruleset**（Settings → Rules → Rulesets → New branch ruleset，目标 `dev1-smark`）：
   - Require a pull request before merging，勾选 Require review from Code Owners
   - Require status checks to pass：`guard-required`，以及 test.yml 里你要求必过的任务。`guard-required` 始终执行，要求规则、所需性能基准或所选平台矩阵实际成功；必跑任务跳过、取消、缺失都会失败。
   - PR 的大提交沿用 `Guard-Allow-Large: 理由`。
   - Block force pushes
   - Bypass list：Repository admin，模式选 Always。这样你本地直接 push 不受影响（本地 hook 是权威），PR 走 CI。
   - **注意**：第三方 Agent 如果用你本人的 token，它也是 admin，也会绕过。给 Agent 用单独的机器人账号或 GitHub App（非 admin、只有写权限）。

3. **看板**：先手动跑一次 `guard-nightly`（Actions → guard-nightly → Run workflow），它会创建 `bench-data` 分支。然后 Settings → Pages → Deploy from a branch → `bench-data` / `(root)`。地址是 `https://smark2022.github.io/opencode/`。私有仓库的 Pages 需要付费计划；没有的话，可以把 `bench-data` 拉到本地，用任意静态服务器打开。

4. **覆盖率图**：同样由 `guard-nightly` 建好并发布到 release `guard-coverage-map`。本地 `gate.ts push` 会在图缺失或超过一天时用 `gh release download` 自动取，取不到就退回静态 import 图。

## 日常怎么走

### 本地直推（你和本地 Agent）

| 时机                       | 检查什么                                                                    | 大约耗时         |
| -------------------------- | --------------------------------------------------------------------------- | ---------------- |
| Agent 每次编辑后           | 选中文件的语法反馈和局部依赖边界，跳过完整类型 Program | 取决于选中文件 |
| Agent 回合结束             | 本会话 packages 改动文件：硬规则 + 小模块 + 受影响测试；改动规模只提示 | 取决于分析与测试 |
| `git commit`（commit-msg） | 暂存区快照：可信规则、完整类型分析、改动规模和 Guard-Change | 取决于分析范围 |
| `git push`                 | 对 Git 实际推送的每个提交：规则（含依赖环）、选中测试与契约并行执行          | 取决于测试       |

### 改动规模与放行

| 规则          | 管什么                                                              | 超出时                   |
| ------------- | ------------------------------------------------------------------- | ------------------------ |
| `change-size` | 单个提交里 `packages/*/src` 非测试代码净增 ≤ 300 行，新文件同样计入 | 拆小，或写放行标记       |
| `file-lines`  | 超过 2000 行的文件，单个提交里最多净增 100 行                       | 抽模块，或写放行标记     |
| `tiny-module` | 新文件少于 40 行有效代码且只有一个导入方                            | 合并回调用方（不能放行） |
| `added-line-length` | 单个文件新增行平均长度不得超过下述上限 | 精简过密的表达式（不能放行） |

`added-line-length` 在 commit-msg 比较 HEAD 与暂存区，在 Preflight 中逐个比较非合并提交与父提交。按文件汇总全部差异段，要求新增行均长 ≤ `ceil(1.15 × max(项目同类型基准, 修改前整份文件均长, 同文件删除行均长))`。只对最终上限向上取整。

TS 基准为 40.51，TSX 为 36.35，新文件上限分别为 47、42。按 Unicode 码点计入缩进和注释，空行计入行数，换行符不计。覆盖测试和工程脚本，跳过 `.d.ts`、`generated/`、`generated-effect/`、`.gen.` 及没有新增行的文件。

这几条只看“这一次改了什么”，不读基线，也不和上游比较。阈值来自本 fork 的历史：src 非测试代码单个提交净增的 p90 约 290 行；超过 2000 行的文件，上游只有 8 个。按 fork 自己的 511 个改到 src 的提交回测，大约 10% 会触发 `change-size`。

`tiny-module` 不算拆碎的情况：唯一导入方只是转出它（`export * from`）；导入方是生成的注册表（如迁移清单）；导入方是按目录登记同类模块的聚合文件（`handlers.ts` ↔ `handlers/*`，或目录自己的 `index.ts`）；文件登记在 `package.json` 的 exports 里。`file-lines` 和 `tiny-module` 是互相牵制的：大文件不能无限往里堆，新拆出来的模块又必须有一定分量。

**放行**：确属一个整体的大改动，在提交信息里写一行

```
Guard-Allow-Large: 理由
```

Agent 也可以这样写，但带这行的 `git commit` 会触发 OpenCode 的权限确认，由你决定。放行记录留在提交历史里，pre-push 和 CI 的报告会列出来。

本地绿色缓存已删除；只有计划要求的检查完成并通过才放行。关闭执行或延期不会代替必需验证；同一提交、比较基准及平台的远端成功结果仍按原合同复用。

**本地不跑全量测试。** 选测试的结果是全量时（比如改了 `package.json`、`bun.lock`），本地跳过这个包，把同一个提交与固定比较 base 交给 preflight 在线上跑，默认只跑 Linux（`GUARD_PREFLIGHT_FULL_PLATFORMS`）。确实想在本地跑全量时，设置 `GUARD_TESTS=full`。

**工作区里有会被测试加载的未提交改动时，测试也交给 preflight。** 本地测试跑在工作区上；如果本次测试会加载的包（计划内的包、契约包和它们依赖的包）里有未提交的改动，本地结果就不能代表待推送的提交。只改了无关的包（比如 app、desktop）不受影响。preflight 在线上只跑选中的测试，额外开销主要是 checkout 与安装依赖，约 1–2 分钟。

**线上环境问题自动重跑一次。** preflight 失败在门禁那一步之外（checkout、安装依赖、下载工具等）时，自动重跑失败的 job 一次；preflight 的 job 预先装好 ripgrep，测试不再各自从 GitHub 下载。

终端里每个步骤一行，运行中原地刷新；测试步骤会显示进度条（用例数按测试文件里的 `test()`/`it()` 估算）和失败数：

```
[gate] ✓ 规则检查  origin/dev1-smark..527643cb · 31 个文件  17.3s
[gate] ✓ 选测试  静态依赖图 · 31 个文件  6.3s
[gate] ⠹ 测试  packages/core · 12 个文件 · 静态依赖图  ━━━━━━━━━━──────── 41/~90  ✗1  41.2s
[gate] – 测试  packages/opencode · 全量  本地不跑全量，转交 preflight
[gate] ◷ preflight  527643cb · linux · 全量测试（packages/opencode）  2.0s
       ↳ 已启动：分支 preflight/527643cb2a1f · 平台 linux
[gate] ◷ 等待 preflight  通过后再 push 一次即可，本地不用等
```

失败步骤先列 Bun 用例的报错摘要，再显示最多 8000 字符的原始输出。完整日志在 `.git/guard/logs/`，preflight 失败时按平台上传。nightly 建图日志在 `guard-coverage-logs`。CI、插件或重定向运行时，测试进度每 30 秒打印一次。

**preflight 是异步的。** 第一次 push 平台敏感的改动（或需要全量测试的改动）时，`gate.ts push` 会把这个 SHA 推到临时分支 `preflight/<sha>`，触发 `guard.yml`，然后拒绝这次 push 并告诉你去忙别的。相同提交、比较 base 和请求平台的实际任务全部成功后，再 push 放行；更新的失败或取消结果会覆盖旧成功。临时分支在运行结束后自动删除。

```sh
bun script/guard/preflight.ts status --base <本次比较提交>
bun script/guard/preflight.ts wait --base <本次比较提交>
bun script/guard/preflight.ts start --base <本次比较提交> --platforms linux,macos,windows   # 手动指定平台
```

主线 push 和 PR 复用相同提交、基准和所需平台的成功 preflight，否则执行所需检查。test.yml 保持独立。

### 第三方 Agent 的 PR

这些 PR 不经过本地 hook，所以 PR 上的 CI 就是它们的 preflight：

- **规则与契约**：用目标分支上的规则、基线和脚本检查 PR，违规以注释标在 diff 上。
- **性能基准**：基准代码、主线源码、运行时依赖/锁文件及根或主线包配置触发 A/B。三种入口使用选定 policy 的采样器、预算与汇总器，采样后保持实际结论。
- **原始日志**：Guard、nightly 和历史回测在同一次 Actions 运行里上传 `guard-raw-logs-<attempt>`，`jobs.tsv` 对应各任务的完整控制台日志（保留 14 天）。流式请求日志按时间标出创建会话、模型收发和 HTTP 返回的位置。
- **PR 评论**：上面两项汇总成一条置顶评论，每次更新同一条。
- 单元测试仍由 `test.yml` 负责，这里不重复跑。

## 结果在哪里看

| 位置                | 内容                                                                        |
| ------------------- | --------------------------------------------------------------------------- |
| 运行页的 Summary    | 违规表、修复方向、存量计数；基准概览表与全部指标                            |
| PR 的 Files changed | `::error` 注释，直接标在出问题的行上                                        |
| PR 置顶评论         | 规则 + 基准的汇总                                                           |
| 看板（Pages）       | 性能趋势（可选场景和指标，红点是 A/B 判定的退化）、存量趋势、每个提交的结果 |

## 对任意提交跑基准

**在 CI 上（结果进看板）**：Actions → guard-bench-commits → Run workflow，或者：

```sh
gh workflow run guard-bench-commits.yml -f commits="v1.19.6..dev1-smark"      # 按第一父链展开，最多 20 个
gh workflow run guard-bench-commits.yml -f commits="5c3a359f e93b66fd" -f scenarios=list,stream -f rounds=7
gh workflow run guard-bench-commits.yml -f commits="a1b2c3d4 e5f6a7b8" -f base=v1.19.6   # 全部与同一个提交比较
```

每个提交默认与它的第一父提交比较，同时按**当前**规则记录该提交的存量，所以看板上的存量曲线用的是同一把尺子。基准脚本和预算也都用 `dev1-smark` 上的当前版本。旧 base 明确没有所需接口时，先验证 head，再将该场景记录为“无基准”；执行错误不视作缺少接口。

**在本地**：

```sh
bun script/guard/bench/opencode.ts                                 # 工作区 对 merge-base
bun script/guard/bench/opencode.ts --head <sha> --base <sha> --only list,stream --rounds 5
```

CI 为 base 和 head 各建一个缓存工作树（`$TMPDIR/opencode-bench-<角色>-<sha12>`），分别安装依赖；再次测同一提交和角色时复用其工作树。

### 基准测什么

| 指标                 | 含义                                                       |
| -------------------- | ---------------------------------------------------------- |
| 启动到就绪           | 进程启动到健康检查通过                                     |
| 场景耗时、CPU 时间   | 场景本身的墙钟时间和进程 CPU 时间                          |
| 最长阻塞             | 场景进行中，健康检查探针最长一次无响应的时间               |
| 探针 p50/p95/p99     | 场景进行中健康检查的延迟分布（每 50 ms 一次）              |
| 探针失败率、最长掉线 | 探针失败的比例和最长连续失败时长；失败会被计数，不会被吞掉 |
| 峰值内存、内存增量   | RSS 峰值和场景前后的增长                                   |
| 崩溃                 | head 任何一次崩溃直接判为退化                              |

判定退化需要同时满足：中位数变差超过预算比例、超过绝对噪声下限，且单侧配对 Wilcoxon 检验 p < 0.05。预算在 `bench/budgets.ts`，它本身是受保护路径。

CI 显式传入 `--head HEAD`，使两个版本都从各自的工作树启动。同一份种子数据分别由两个版本打开并完成迁移，两边各用自己的缓存。每个场景先各预热一轮，不计入结果，再交替测量正式轮。
发送、长会话续写、工具链、手工压缩、撤回/恢复、无界面真实 TUI 都使用同一 A/B 入口。p99 保留展示；无崩溃时，任一预算指标退化（包括内存）都再测同样轮数，与原样本合并判一次；执行失败和崩溃不重试。

上线前先在候选版本运行全场景 A/A，再在独立本地候选提交中给撤回路径加 100 ms、给活动消息帧加 5 ms，分别与未注入版本做 A/B。阈值有相对和绝对下限，若注入量尚未越过两条下限，应按实际基线加大注入量。确认目标指标有响应、无关场景未被连带判退化，再启用阻断。单次 A/A 通过不能估计长期误报率。

没有运行时改动且不涉及主线依赖补丁时，只记录计时数据；被测进程崩溃仍判失败。显式将同一提交作为 head 和 base 时，保留原始判定供校准使用。

## 环境变量速查

| 变量                             | 作用                                                                                                            |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `GUARD_TESTS`                    | `off` 本地只跑规则，推送前必须补齐验证；`full` 本地也跑全量。CI 忽略此变量 |
| `GUARD_PREFLIGHT`                | `auto`（默认）与 `required` 都要求必需验证完成；`off` 不 dispatch，未履行义务时不放行 |
| `GUARD_PREFLIGHT_PLATFORMS`      | 平台敏感改动的 preflight 平台，默认 `macos,linux`                                                               |
| `GUARD_PREFLIGHT_FULL_PLATFORMS` | 只因全量测试触发的 preflight 平台，默认 `linux`                                                                 |
| `GUARD_MAP_SYNC=off`             | 不自动下载覆盖率图                                                                                              |
| `GUARD_TYPESCRIPT`               | typescript 模块路径（默认从 node_modules 解析）                                                                 |
| `GUARD_IDLE`                     | 见插件一节                                                                                                      |

这些变量都由人在自己的终端里设置，插件会拒绝 Agent 在命令里修改它们。

退出码：`check.ts` 和 `gate.ts` 返回 0 表示通过（只有提示也算通过），1 表示有错误或在等待 preflight，2 表示执行异常；`preflight.ts` 返回 3 表示 gh 不可用，10 表示在等待（已启动或运行中）；`bench/opencode.ts` 返回 1 表示有退化，2 表示没能跑完。

## 修改规则

1. 改 `rules.ts`，并在 `test/guard.test.ts` 里补用例，然后跑 `bun run --cwd script/guard test`。
2. 放宽规则或提高基线时，单独开 PR。CI 用目标分支的基线检查，基线只能下降（C2）。

## 已知局限

- list / open / stream / abort 已用真实 OpenCode 服务和 mock LLM 验证最小规模场景。统计轮数限制为 5–50；完整性能判断仍运行既定规模的同机 A/B。
- `workflow.test.ts` 读取实际 `guard-required` 脚本，执行必跑任务成功、缺失、跳过、失败和取消的反例。各平台运行结果由对应的 GitHub job 给出。
- 覆盖率图按测试文件逐个跑覆盖率，耗时随测试数量增长，nightly 的上限设为 180 分钟。Bun 的覆盖率是行级的，所以选测试也是行级精度。
- 看板上不同 runner 之间的绝对值只能作参考，退化以同机 A/B 的判定为准。
