# Canonical Implementation Plan: Guard 新增行平均长度

> Status: verified
>
> Revision: R2
>
> Approved revision: R2
>
> Audit mode: full-scope
>
> Requirement source: 本次对话的行长约束、修正及 GOAL generation 4，见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Fixed baseline: fe854738f428cb5152a389cb24a130d31c5fed98
>
> Target: verified-implementation-and-commit
>
> Last updated: 2026-12-14

本文是本任务唯一实施规范。历史回放只用于校准，不追溯拦截基准以前的提交。

## 1. Verbatim Requirement

> OK，下面你再看一件事情。你看看能不能说让我们的这个整体的规则逻辑中再加一条规则，就是相应的 agent，它不能靠压缩行数来去达到一个东西，就达到一个相应的收益。要求是这样的，就是我觉得这个在 commit 之前以及这个线上 preflight 中，它都应，就这个 guard 的逻辑中，它检测的规则都应当去判定，说去检查 HEAD，相较于 HEAD，我们的当前的这个 commit，它所修改的这个删除和新增的这个行，就比如说它新增的行，要排除 Markdown 这么一些文件，然后去检查，比如说 TS 这么这种文件中，它的这个两个要求，一个要求是，如果文件是做修改，那就要求它修改的这个文件的平均行长，就是它修改里面新增的平均行长，必须要小于等于我们整体，就是小于等于 max 当前项目，当前这个，我不知道应该怎么说，就是你也可以测量一下，就是你可以当前先测量一下当前的这个平均行长的一个基准值，大概是多少。基准指的是可能 TSX，或者 TS 这种文件。然后逗号，它所修改的那个文件的平均行长，就是这个都包含空行，然后这个闭合上这个 max，然后在后面再乘上 1.1，或者说 1.2 也可以，1.2 吧，对，1.2，或者说 1.15，OK，就 1.15。就要求这么一个逻辑，你看一看现在的一个现状，read only。

> 哦，我讲错了，可能是这样的逻辑。因为我们当前新增的这些东西，它其实只是说把旧的东西改了个名，然后就被懒了，这也不太合理。所以我觉得相当于是这样说吧。是这样的几个逻辑，就是新增行，就是要不然是这样吧，Max新增就是删除行的平均长度，还有整个删除的那个文件的整个长度，还有我们项目中的这个平均长度，你再看一下。

> 可以你看这如果我要添加的话怎么去添加这个相应的规则。

> OK，那你现在你可以去进入到相应的 Plan 的一个构建阶段。然后同时我们将会按照我们的 GOER 去进行相应的流程。然后你可以进行相应的逻辑流程内容。按照我的理解，我们希望我们的生产代码，生产工程代码修改行数大概在120行的修改以内，测试的代码也在120行以内。。如果有任何代码或者原逻辑的代码中，存在了一些冗余等等内容，你可以将其进行精准的完整的替换，而不要说，留一套新的，留一套旧的，然后又怎么怎么样，怎么怎么样。然后或者说又要去完全做各种各样的一些什么兼容，或者说怎么怎么样。我希望你的整体流程逻辑是一套的，或者说不是一套的，是一个精准的，不要过实现一大组各种各样的一些用户没有要求的套件。

> 避免引入新的用户叙述之外的防御性逻辑和业务层的依赖关系,保持修改的整体精准和克制。

> - **目标终态**：<verified-implementation-and-commit>

> 是这样的，那你不如取一个上，就是向上去整了，这样就好了。

原文中 read only 指首轮试算，随后要求进入 GOAL。已选定的公开验收入口是同一个 check.ts CLI 的 --staged --message 和 --commit --changed-since，沿用真实 Git 夹具。第 4 代 GOAL 授权按批准版本实施、复核、一次本地提交；不推送。

## 2. Explicit Non-Goals

不改产品、插件、hook、CI YAML、基线、依赖、统计看板、原规模预算和放行含义。不在编辑反馈、Agent stop、inventory、仅 --staged 或仅 --commit 新增判断。无逐行上限、AST 意图推断、最小样本豁免、历史补录、空行惩罚、动态重算或新增开关。原本独立的 9 个暂存项（含 lib.ts）和未暂存 .opencode/plugins/guard.ts 不属于本任务。

## 3. Repository Context

| 来源 | 约束 |
|---|---|
| AGENTS.md，script/guard/package.json、tsconfig.json | 包内 Bun 真实测试与 bun typecheck；没有更近的 AGENTS；遵循现有模块，中文说明必要约束。 |
| CONTEXT.md；docs/adr/README.md、0001-triage-labels-and-team-assignment-coexist.md | 工程检查归 Guard，唯一分诊 ADR 不涉及此规则；无需业务层接线。 |
| .opencode/policy/first-principles-engineering.md、.opencode/templates/canonical-plan.md | 固定基准、先方案审计再实施审计；无备用成功路径。 |

## 4. Files and Evidence Read

| 证据 | 作用 | 类型 |
|---|---|---|
| .husky/pre-commit、commit-msg、pre-push；script/guard/gate.ts:88–124,381–459 | 提交前 commit-msg 带 message，受保护文件变更复跑候选，push 检查范围 | observed |
| .github/workflows/guard.yml:127–169、script/guard/ci.ts、preflight.ts | 可信 policy 和候选调用相同 check.ts 参数 | observed |
| script/guard/check.ts:137,396–411,661–670,782–847；report.ts:16–39 | SizeHit 到违规、退出码及位置；现有 addedLines 仅做标注 | observed |
| script/guard/size.ts:11–53,93–141、rules.ts:372–405、README.md:197–215 | 原 numstat、按父提交循环、两个可放行预算和独立 tiny-module | observed |
| script/guard/lib.ts:14–17,165–201,227–230、select-tests.ts:146–162、.gitattributes | git() 会 trim；commitSources 按旧树批读原文；选测只解析删除范围，无字符数；生成清单 | observed |
| script/guard/test/guard.test.ts:20–72,313–341,533–662、architecture.test.ts、execution.test.ts、workflow.test.ts、.oxlintrc.json | 真实 git 及 CLI 夹具、选区、可信脚本和既有 lint 约束 | observed |
| §1 和验收口径；§18 实验 | 用户更正与当前基准证据 | contracted；observed |

## 5. Current Behavior

Git 暂存区或提交范围 → gate.ts / guard.yml → check.ts:sizeChecks → stagedSize / rangeSize → judge → SizeHit → ruleInfo、控制台、JSON、Markdown、Actions 注解。普通违规退出 1；执行异常退出 2。现有 hook 和线上任务负责阻断。worktreeSize 另用于本地回合。没有本任务相关的状态写入、后台进程或取消协议。

## 6. Supported Input Domain and Reachability

| 输入 | 生产者 | 已有保证 | 路径 | 归属 | 分类 |
|---|---|---|---|---|---|
| HEAD → index | commit-msg | 带 --message，未暂存编辑可不同 | stagedSize | size.ts | contracted |
| base..sha | 线上规则与推送 | 已选定范围，逐个非合并提交与其父比 | rangeSize | size.ts | observed |
| Git 认定的文本 TS/TSX | 实际 diff | -M 识别改名；-z 原始文件名 | 按目标路径，每文件一次 | size.ts | contracted |
| 原文件、删除行、空行、换行、纯增删及同文件多段变化 | Git tree、patch | 新文件无旧版本，纯删除无新增 | 同一计量 | size.ts | reachable |
| 其他文件、二进制、生成及声明、纯改名、工作区提示 | 实际 repo 和已有命令 | 不属于行长域，仍走原规则 | 原接口 | size.ts | observed |

## 7. Required Invariants

| ID | 行为 | 依据 | 验收 |
|---|---|---|---|
| I1 | TS 基准 40.51，TSX 36.35。不分生产、测试、脚本、插件；排除 .d.ts、generated/、generated-effect/、.gen. 及非 TS/TSX。 | 已确认试算及原过滤 | S1 |
| I2 | 单个文件新增均长 ≤ ceil(1.15 × max(同类型基准, 原文件均长, 本次该文件删除行均长))；只对最终上限向上取整。无旧文件、空文件或无删除时相应项为 0。 | 用户最后两次更正 | S1、S2 |
| I3 | 字符按 Unicode 码点；空行进分母，缩进、注释和行尾空白进分子，忽略 CRLF/LF、补丁前缀和无末尾换行标记；终止换行不额外造空行。 | §1 及试算 | S1、S2 |
| I4 | 同文件全部 hunk 合计；只检查有新增的文件，不跨文件或跨提交抵消；改名后按旧路径取原文、新路径报告。 | 已确认比较口径 | S2、S3 |
| I5 | 两个正式入口共用 error；Guard-Allow-Large 和 --allow-large 都不放行行长；旧规模检查、交互入口照旧。 | 正式硬门禁，既有公开调用 | S1、S3、既有规模组 |
| I6 | 工程与测试分别按 + 和 - 合计 ≤120；不增业务依赖、豁免和第二套算法。 | 本次 GOAL | §18–19 |

## 8. First Divergence and Root Cause

| 不变量 | 首个分歧 | 负责接口 | 证明 |
|---|---|---|---|
| I1–4 | 正式规模入口只要求 numstat，原文字符信息在 Git 请求时就没取；parseNumstat 仅保留 net，counted 且仅覆盖生产源码 | size.ts 两个正式调用 | 同为 +1/-0 的 47 与 48 字符记录无法区分，§18 真实 CLI 对 48 放行 |
| I5 | judge 的 found 受规模理由整体控制，且空集直接返回 | size.ts:46–52 | 将行长塞进 found 会错误允许，后续报告无从纠正 |
| I6 | 交付约束，基准无该功能 | 本任务差异 | Git numstat 独立结算 |

这是新增能力。缺字符信息是起点，既有结果转换仅传播。无故障回退或产品改动。

## 9. Responsibility and Seam

| 关注点 | Owner | 承诺 | 归属原因 | 其他模块边界 |
|---|---|---|---|---|
| 常量、规则级别、修复提示 | rules.ts | 固定项目均值、倍率、error | 预算与 OTHER_RULES 在此 | YAML、CLI 不定策略 |
| 正式差分与尺度 | size.ts | 每个比较只取一次正式 numstat 和 patch、同一解析和判断 | 已持有父版本和候选 | 复用 lib.ts 原文读取，不改其契约 |
| 展示 | report.ts / check.ts | 共用规模位置类别和已有输出 | 两处现在重复维护 | 不重新计算 |

## 10. Single Approved Primary-Path Design

1. 在 rules.ts 的预算旁登记两个常量（TS/TSX 表与 1.15），OTHER_RULES 增加 added-line-length，提示精简过密表达、不要合并多行来规避预算。
2. 在 size.ts 替换正式入口的两处 numstat 取数。每个比较使用同一次 git diff -M --numstat -z --patch -U0 --no-color --no-ext-diff --no-textconv --submodule=short。暂存传 --cached 和原 head，范围传既有 parent、c。沿用已有空树基准。用 Bun.spawnSync 取原始 stdout，避免 git() 的 trim；失败沿用异常出口。不新增每文件 Git 子进程。worktreeSize 继续只传原来的统计，不执行行长判定。
3. 复用并改造 parseNumstat，按双 NUL 分开统计与正文。路径取 -z 记录的前两个 tab 后原文，保留重命名 old/new 和增删数，文件键沿用现有 posix。按行首 diff --git 分段，用完整文件头作为键按首次出现顺序归并同文件的段（普通文件切为链接时有删除和新增两段），各段只计 @@ 后的正文；与同批统计逐一对应，再过滤，二进制、纯改名等也占文件位。只有正式比较需要原文；若记录和补丁错位，不能以空数据放行。原 net/lineCount 仍给 judge，保持 counted 与 tinyModules 的范围不变。
4. 筛选有新增的 I1 文件，一次 commitSources(repo, parent).read(旧路径集合) 复用已有 ls-tree 路径表和 cat-file --batch，仅装载所需旧 blob。旧文件按物理行去掉换行，补丁只取 @@ 后 +/- 正文，聚合同文件所有变更，排除补丁元数据；计量按 I2、I3。Git 标记纯新增的原文缺席按 0；批读失败不可转换为零。新增均值比较不做显示舍入，等号通过。只在超限时按现有 SizeHit 输出文件、暂存或短提交标识、实际均长和整数上限，直接进 out，与可放行 found 分开。
5. report.ts 已有 SIZE_KEYS 加入该键并导出，让 check.ts 的 where 也用此集合，删除重复枚举。已有 ruleInfo/exit/报告结构直接承接。基线、语法规则、测试选择不变。

## 11. Secondary and Replacement Path Inventory

| 路径 | 新旧 | 分类 | 成功 | 占比 | 决策 |
|---|---|---|---|---|---|
| 两种 Git 参数、不同均值来源、新文件和改名 | 复用与新增 | primary-contract branch | 按 I2 | 主路径 | 保留 |
| 无新增、排除项、回合范围 | 复用与新增 | pass-through | 不适用 | 主合同 | 保留旧检查 |
| 旧规模理由 | 已有 | existing compatibility | 仅两个既有预算 | 无新增 | 保留 |
| Git 读取/分段失败 | 新接入 | diagnostic | 否 | 预计 1–2 个失败出口 / 约 21 个分支、处理及输出点 ≤10% | 用现有退出 2 |
| 出错后改算工作区、重试或放宽 | 禁止 | forbidden fallback | 不提供 | 0 | 拒绝 |

## 12. Workaround Deletion and Replacement

| 旧实现 | 目的 | 为什么替换 | 收敛位置 |
|---|---|---|---|
| 正式 staged/range 分别构造 numstat | 获取净增 | 同次差分可产生全部数据 | size.ts，一个正式取数路径 |
| check.ts 另列规模键 | 定位不带行号 | 已有同义表 | report.ts 的 SIZE_KEYS |

## 13. Forward Traceability

| 要求 | 行为路径 | 改动 | 验证 |
|---|---|---|---|
| I1、I2 | 正式 Git 比较 → 文件级预算 | rules、size | S1、S2 |
| I3、I4 | 原文批读、按变更文件汇总 | size | S1–S3、外部 probe |
| I5 | size.hits → 规则/输出与退出码 | rules、size、report、check、README | S1、S3、既有规模组、CLI |
| I6 | 交付差异 | §15 | §18 的 Git、审计 |

## 14. Reverse Traceability

| 概念 | 对应 | 证据 | 复用不足 |
|---|---|---|---|
| 固定表与上限 | I1、I2 | §18 | 旧预算只有行数 |
| 不裁剪的正式差分及同批路径/正文 | I3–5 | lib.ts:14–17 和 Git 实验 | 旧 numstat 不能计字符；CLI 标注只看行号 |
| 旧名、原文批读、均值 | I2–4 | 目录改名夹具 | 原 Tree 只有改后内容，复用 commitSources |
| 独立硬命中、共用位置表 | I5 | judge 放行及两个输出端 | 不能沿用放行；重复表合一 |

## 15. File-Level Change Plan

| 路径 | 操作 | 职责 | 预计增删合计 |
|---|---|---|---|
| script/guard/rules.ts | 改 | 常量与规则 | 7 |
| script/guard/size.ts | 改 | 统一正式取数、判定、传回原净增数据 | 80–100 |
| script/guard/check.ts、report.ts | 改 | 共用位置键 | 7 |
| script/guard/test/guard.test.ts | 改 | 现有规模组补真实 CLI 行为 | 65–100 |
| script/guard/README.md | 改 | 公式、范围、入口与放行 | 4–8（文档） |
| 本文件 | 新 | 唯一审批与验收记录，随本次提交 | 文档 |

## 16. TDD Behavior Slices

按下列顺序在真实 Git 夹具纵向红绿，不测试内部函数。每个切片在原实现缺少规则时不能通过；正样本与同批超限负样本一起校验精确违规集合，不单独加入基线本来就绿的断言。

| 顺序 | 红行为 | 基准失败原因 | 最小绿 | 保护 |
|---|---|---|---|---|
| S1 | --staged --message 下，TS 47/48、TSX 42/43，新文件含测试和脚本，空行、多字节、排除项、暂存后把工作区修短，带规模理由 | 无此规则，48/43 得不到两项错误 | 建立正式差分、新文件均值与硬输出 | 索引、字符、边界、过滤 |
| S2 | 同次暂存：短行压缩、旧均长 41.25 时 48 通过、49 拒绝、长行换名 100→115 允许、越界仍拦、改名与多段差异、非 TS 文件切换类型后仍查对 TS 路径 | 基准无压缩命中 | 加入旧树和删除均值 | 三项 max、正确路径与空行 |
| S3 | --commit HEAD --changed-since 比较两次相抵修改，含规模放行，首笔仍报出文件与提交 | 无范围错误 | 复用同一路径逐提交执行 | 不被后续修改冲销 |

## 17. Comments

仅在必要时解释同批 Git 输出的配对约束或必须保留空行的原因；不写历史编号、规则复述。

## 18. Verification

- 真实 Git 类型变化：分别用 §10 的 git diff 参数比较 337590c450^ 与 337590c450（全部路径）、3c22e16386^ 与 3c22e16386（packages/discord/AGENTS.md、packages/discord/src/config.test.ts）。记录/段/按完整文件头归并后组数 5/6/5、2/3/2，后一组 TS 新增 40 行，和 numstat 相符。使用索引中 100644 → 120000 的混合样本验证，不要求系统创建符号链接。

- 校准：基准 Git ls-tree -rz HEAD 的普通 TS/TSX blob 按 I1 过滤，cat-file --batch 后按码点、真实行计；TS 27,358,315/675,397=40.5070，TSX 5,735,752/157,791=36.3503。固定到两位避免每次重算。git log -30 --first-parent --no-merges --format=%H %P 各自 git diff -M -U0 独立回放，253 次旧文件修改、7 个新增；最终 ceil 超限 46 次、涉及 15 笔，未取整为 47 次。基准提交自身 4 个 TS 均通过。
- Git 2.55.0.windows.2 / Bun 1.4.4。30 笔加 index 的同批格式核验 338 个文件；另取暂存区进行同格式验证。额外历史改名取样因 partial clone 缺对象未采用，改名另在干净隔离库实测。100×1.15 在 Bun 为 114.99999999999999，ceil=115；40.51 与 36.35 的上限为 47、42。
- 隔离 Git 库内运行下表 probe：混合二进制、纯重命名、中文带空格改名加修改、无末尾换行、TSX 84 字符加一空行、100→115 和新 TS 48，工作区另把该文件写短。7 个记录和段对应，基准 staged 与变更范围均退出 0，期望只报 script/new.ts 48>47 并退出 1。只使用临时目录，不改真实仓库数据。

| 命令 | 目录 | 判据 |
|---|---|---|
| bun "D:/Temp/opencode/guard-length-fe854738/probe.ts" | script/guard | 重放上述正式两个入口 |
| bun test --timeout 30000 ./test/guard.test.ts -t '新增行均长' | script/guard | 分步 S1–3 红绿 |
| bun test --timeout 30000 ./test/guard.test.ts -t '改动规模：按提交计' | script/guard | 原预算、放行、tiny-module、worktree 不回归 |
| bun run test | script/guard | 交付前集中跑 Guard 自测，非全仓测试 |
| bun typecheck | script/guard | 包类型 |
| git diff --check fe854738f4 与 git diff --numstat fe854738f4（均限定 §15 路径） | repo | 格式及两份预算 |
| bun script/guard/check.ts . --commit HEAD --changed-since fe854738f4 --quiet | repo，提交后 | 以本任务提交为唯一候选进行线上同参规则复验 |

提交前只暂存 §15 路径，核实真实候选 Git diff 也满足新增规则。若出现超限，精简实际表达，不加填充空行或降低规则。复审后 git commit --only 精确指定本任务路径，保留 Guard-Change 和正常 hooks，核对单笔内容、无关 index 和插件。无远端 dispatch。

## 19. Diff Budget

| 量 | 预算 | 说明 |
|---|---|---|
| 新增 / 修改 / 删除 | 1 / 6 / 0 | 新增仅本文；4 工程、1 测试、README |
| 工程 | 预计 94–114，硬上限 120 | + 和 - 合计 |
| 测试 | 预计 65–100，硬上限 120 | 独立累计 |
| 生成 | 0 | 无生成链 |

## 20. Real Risks and Open Decisions

单行删除可能抬高同文件的允许值，空行会拉低均值；这是已选公式。正式差分读取额外补丁内容，旧树只批读必要原文，不给每次编辑增加该工作。

### Open Decisions Requiring the User

无。

### Follow-up

| 事项 | 证据 | 原始行为 | 轮次 |
|---|---|---|---|
| 暂无 | 无 | 无 | 无 |

### Rejected Speculation

不靠语义猜改名，不推断有意压行，不扩展配置、阈值例外、日志协议和缓存。

## 21. Audit Contract

独立 auditor 按原文、固定基准及完整受影响集核查：能力缺口、所有者、唯一正式路径、两向映射、预算、代码和行为验证。每轮均为全范围。遗漏必需行为或越权实现须据证据阻断；按 policy 处理后续轮次。审批只针对相同 revision，方案最多 6 轮，实施最多 3 轮；失败不替代审计，原文保留。

## 22. Revision Delta and Plan Audit Record

| Revision | Sections changed | Prior findings and resolution | Invariants, states, concepts, or files added or removed |
|---|---|---|---|
| R2 | §10、16、18 | B-01 归并同文件的补丁段；N-01 区别取整样本；N-02 集中回归 | 不变量和文件范围不变 |

| Round | Audited revision | Full scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
|---|---|---|---|---|---|---|
| 1 | R1 | yes | B-01 | N-01、N-02 | BLOCK | ses_d8d761c05ffenNp22H6N2QmTcO |
| 2 | R2 | yes | 无 | 无 | APPROVE | ses_d8d761c05ffenNp22H6N2QmTcO |

### 方案审计 1 · R1 · full-scope · ses_d8d761c05ffenNp22H6N2QmTcO

## Blocking findings

### B-01 Git 文件类型变更会破坏统计记录与补丁的一一对应

- **Violated invariant:** I1、I4、I5。排除 Markdown 等非目标文件，按文件准确统计新增行，保持原规模检查行为。
- **Evidence class:** observed。
- **Producer and execution path:** Git 产生普通文件与符号链接之间的类型变更，经过 `stagedSize` 或 `rangeSize`，进入计划新增的统计记录与补丁配对逻辑。
- **Source evidence:** `script/guard/size.ts:21–33,93–118`、`script/guard/check.ts:661–670,844–848`。仓库历史提交 `337590c450` 和 `3c22e16386` 均能复现。
- **Canonical-plan evidence:** `docs/plans/guard-added-line-length.md:111–113`，§10 第 2–4 项；§11 第 123 行。
- **Responsibility owner:** `script/guard/size.ts` 的正式 Git 差分解析。
- **Concrete behavioral consequence:** Git 对一次文件类型变更输出一条 `numstat`，却输出两个 `diff --git` 段。按 R1 的顺序配对，后续 TS/TSX 文件会对应错误的补丁；执行计划规定的错位检查则会退出 2，误拦正常提交。即使发生类型变更的是 Markdown，也会影响同批代码文件。
- **Pre-R1 baseline behavior on the same path:** 原规模检查只解析 `numstat`，一条记录对应一个文件，非目标文件经过 `counted` 正常排除，不受补丁段数量影响。
- **Round basis:** R1，首次全范围审计。
- **Minimal correction direction:** 保留单次 Git 差分，在 `size.ts` 的同一解析路径中按实际文件变更归并类型切换产生的删除、新增两段，再配对统计记录，并用混合文件夹具验证。

**独立复现实验**

使用计划指定的 Git 参数：

```sh
git diff -M --numstat -z --patch -U0 --no-color --no-ext-diff --no-textconv --submodule=short 337590c450^ 337590c450
```

实际结果：

| 文件 | numstat 记录数 | 补丁段数 |
|---|---:|---:|
| `packages/console/app/public/favicon.svg` | 1 | 2 |
| `packages/console/app/src/entry-server.tsx` | 1 | 1 |
| 其余三个 TSX 文件 | 3 | 3 |
| 合计 | **5** | **6** |

首个文件从 `100644` 变为 `120000`，两个补丁段分别标记 `deleted file mode` 和 `new file mode`。

另一个真实提交 `3c22e16386` 中，仅选取 `packages/discord/AGENTS.md` 和 `packages/discord/src/config.test.ts`，同样得到 **2 条统计记录、3 个补丁段**。这直接涉及用户要求排除的 Markdown，以及需要检查的 TS 文件。

## Non-blocking findings

### N-01 向上取整的验收样本可以更精确

§16 已列出的 47、42、115 三个上限，使用四舍五入也能得到相同结果。

建议将 S2 中旧文件均长占优的样本选为 `41.25`，对应：

```text
ceil(41.25 × 1.15) = ceil(47.4375) = 48
```

验证新增均长 48 通过、49 拒绝。这个样本还能区分提前对基准取整的错误实现，无需新增测试套件。

### N-02 最终回归验证建议覆盖 Guard 自身测试

§18 当前列出两组定向测试。`script/guard/affected.ts:86–100` 明确将 Guard 自身变更映射到整个 Guard 测试目录，`.github/workflows/guard.yml:152–156` 也包含对应自测。

建议保留定向红绿测试，并在最终验收时从 `script/guard` 运行已有的 `bun run test`。无需增加生产代码或测试文件。

## Follow-up

无独立后续事项。

## Rejected speculation

- 不增加 AST 压行意图识别、最低样本数量、动态平均值重算或额外配置开关。
- 不为特殊文件增加逐文件 Git 重试、工作区回读或第二套计量算法。
- 不扩展至 Agent 编辑反馈、回合结束及其他非正式入口。

## Requirement and traceability coverage

已核实固定基准为 `fe854738f428cb5152a389cb24a130d31c5fed98`，与 R1 一致。

| 不变量 | 审计结果 |
|---|---|
| I1 文件范围与项目基准 | Git 独立统计得到 TS 675,397 行、TSX 157,791 行，与计划一致。混合文件配对存在 B-01。 |
| I2 三项最大值、1.15、最终向上取整 | 公式符合用户最后修正，新文件上限分别为 47、42。 |
| I3 字符、空行及换行计量 | 设计明确，原始 stdout 与旧版本 blob 的读取路径合理。 |
| I4 按文件、按提交、改名及多段汇总 | 普通修改和改名路径有依据；文件类型变更导致配对失效，见 B-01。 |
| I5 两个正式入口及独立硬阻断 | 接入位置正确，原规模放行与新规则分离；B-01 会造成额外误拦。 |
| I6 工程与测试预算、依赖和克制性 | 计划分别控制在 120 行内，未引入业务依赖，实际增删量留待实施审计核算。 |

两个正式入口均已独立追踪：

- 提交前：`.husky/commit-msg:3` → `gate.ts:442–452` → `check.ts:663–666` → `stagedSize`。
- 线上 preflight：`.github/workflows/guard.yml:79–82,127–136,143–169` → `check.ts:668` → `rangeSize`。

现有入口足以承载新规则，无需修改 hook 或 CI YAML。

## Primary-path and fallback verdict

R1 将字符计量放在拥有 Git 比较上下文的 `size.ts`，将策略登记放在 `rules.ts`，复用现有报告与退出机制，职责划分合理。独立硬命中也正确避开了原规模放行路径。

本轮发现的缺陷集中在 Git 输出的配对假设。修订应收敛在同一解析路径，保留现有预算、放行和报告契约。

## Release verdict

**BLOCK — R1，首次全范围计划审计。**

存在 1 项阻断发现、2 项非阻断建议。修订 B-01 后应递增至 R2，记录 Revision Delta，并重新进行全范围计划审计。当前维持 `Implementation allowed: no`。

### 方案审计 2 · R2 · full-scope · ses_d8d761c05ffenNp22H6N2QmTcO

## Blocking findings

No blocking findings.

## Non-blocking findings

R1 的两项建议均已纳入 R2，无新增非阻断发现。

- **N-01 已解决。** `docs/plans/guard-added-line-length.md:169` 增加旧文件均长 41.25 的边界样本，验证 48 通过、49 拒绝，可区分最终向上取整、四舍五入和提前取整。
- **N-02 已解决。** `docs/plans/guard-added-line-length.md:189` 增加包内 `bun run test`，与 `script/guard/affected.ts:86–100` 的 Guard 自测范围一致。

## Follow-up

无。

## Rejected speculation

无需增加 AST 意图识别、额外配置、特殊文件兼容层、逐文件 Git 重试或备用计量路径。

## Requirement and traceability coverage

**R1 阻断项 B-01 已解决。** R2 在 `docs/plans/guard-added-line-length.md:112` 将同一文件的多个补丁段按完整文件头归并，再与统计记录配对。

独立使用计划指定的 Git 参数重放历史提交，结果如下：

| 历史提交 | numstat 记录 | 原始补丁段 | 归并后组数 | 结果 |
|---|---:|---:|---:|---|
| `337590c450` | 5 | 6 | 5 | TSX 文件正确对应 |
| `3c22e16386`（指定两个路径） | 2 | 3 | 2 | Markdown 类型变更后，TS 新增 40 行正确对应 |
| `e9ef72c20f`（字体文件） | 1 | 2 | 1 | 二进制类型变更正确归并 |
| `b35e010e2a`（图片文件） | 1 | 2 | 1 | 二进制类型变更正确归并 |

全范围复审结果：

| 不变量 | 审计结论 |
|---|---|
| I1 文件范围与项目基准 | 固定基准一致，独立核实 TS 675,397 行、TSX 157,791 行。 |
| I2 三项最大值与最终向上取整 | 公式正确，新文件 TS 上限 47、TSX 上限 42；S2 补齐取整区分样本。 |
| I3 字符与空行计量 | 原始差分、旧版本原文和物理行计量设计一致。 |
| I4 文件级与提交级隔离 | 类型变更配对缺陷已修订，保留改名、多段汇总及逐提交判断。 |
| I5 正式入口与硬阻断 | 提交前及线上 preflight 共用 `size.ts`，原规模放行不影响新增规则。 |
| I6 修改预算与依赖 | 工程和测试分别限定增删合计 120 行以内，实际差异留待实施审计核算。 |

R2 的 Revision Delta 与实际计划变化一致。新增归并逻辑直接解决已复现的 B-01；另外两项改动仅强化验证，未扩大生产职责或文件范围。

## Primary-path and fallback verdict

通过。正式差分仍由 `size.ts` 统一获取和解析，策略归 `rules.ts`，输出复用 `check.ts` 与 `report.ts`。类型变更归并属于同一 Git 输入解析路径，未引入备用算法、失败后放宽或业务层依赖。

## Release verdict

**APPROVE — R2，第二轮全范围计划审计通过。**

批准范围仅限 `docs/plans/guard-added-line-length.md` 的 R2，固定基准为 `fe854738f428cb5152a389cb24a130d31c5fed98`。

主代理可按仓库流程登记本次审计结果，将 R2 标记为已批准并进入实施阶段。实施后的红绿测试、完整回归、实际修改预算及提交验收仍须独立核验。

## 23. Implementation Evidence

### Actual Files and Diff

固定基准 fe854738f428cb5152a389cb24a130d31c5fed98。完整工程、测试及说明差异：C:/Users/Lenovo/.local/share/opencode/tool-output/tool_272a3e40f001b25NhkS5trG0Uf。check.ts +4/-3、report.ts +5/-3、rules.ts +6、size.ts +79/-13，工程 113；guard.test.ts +78，测试 78；README.md +5。独立计划即本文。旧位置枚举已共用，正式取数由 measure 一处负责。

### Red-Green Test Evidence

在 script/guard 运行 bun test --timeout 30000 ./test/guard.test.ts -t <下列前缀>：

- 新增行均长：TS，原始违规列表 []，预期 43>42 和 48>47；接入后连同原规模放行用例 2 pass。
- 新增行均长：按旧路径，中间版把 115 和改名后的 48 均错报为超过 47；原版无 52 和 49 超限报告。补原文、删除均值后通过。Unicode 夹具曾误替换 export 的 x，已只替换字符串内的 xx。最终含两个 hunk（删除均长 70、新增 81.5、上限 81）的同批集合校验。
- 新增行均长：逐提交，范围入口原先返回 []，接入后只报首笔，三个新用例 3 pass。真实提交范围追踪 commit 短哈希。

### Verification Commands and Results

- script/guard：§18 改动规模：按提交计 10 pass / 23 assertions。bun run test：162 pass，0 fail，697 assertions，7 个文件，368.56 秒。覆盖夹具的内嵌失败为预期。随后因 no-misused-spread 将码点计数改用 Array.from，并对齐本次 worktree 调用格式；再跑规模组 10/10、bun typecheck 均通过。
- repo：bun script/guard/check.ts . --files script/guard/check.ts,script/guard/report.ts,script/guard/rules.ts,script/guard/size.ts,script/guard/test/guard.test.ts 复验 exit 0。git diff --check 通过。四个文件运行 bun run prettier --check 时 report.ts 有历史格式提示，核对基准与当前结果：report.ts 9→9、size.ts 12→11 个待格式化片段，没有新增；其余三个 TS 通过，未格式化旧代码。
- 以 Git HEAD 差异交叉试算，check.ts 37≤66，report.ts 75.2≤120，rules.ts 31.5≤47，size.ts 41.80≤91，guard.test.ts 43.96≤51。真实 commit-msg 及新提交范围验收在独立批准后执行。

### Original Feedback-Loop Result

§18 同一隔离库脚本，staged 和 --commit HEAD --changed-since ... --allow-large 都由基准 exit 0 变为 exit 1，仅命中 script/new.ts 48 > 允许 47，位置分别为暂存区与短提交标识。

### Actual Secondary and Replacement Path Inventory

§11 同一正式 Git 比较，含改名与类型切换归并、空缺均值和两种版本选择；原有非目标与 worktree 独立保持原合同；允许大改动只影响旧预算。无新增成功旁路。异常沿用 exit 2：新增 Git diff 失败、行数错位两处，在改动涉及的路径、判定与输出中约占 2/22（输入路径及配对、过滤、旧文本、均值/比较、硬命中和两类展示）；无独立诊断系统。

### 实现返工复验（R2）

完整实现差异 C:/Users/Lenovo/.local/share/opencode/tool-output/tool_272ac6f720018LfFdj00V0STg9，取代前次送审差异。实施 B-01/B-02 经真实 CLI 复现：原用例增加 48 字符含 U+2028 后接 @@ 的 TS 行、175×47 加一条含双 NUL 的 48 字符文本，原实现只识别 TSX，漏掉两个超限 TS。改用首次双 NUL 分隔和 Git 实际物理行文件头、hunk 头，保留正文。无其他分支或行为变化。

- script/guard 中 bun test --timeout 30000 ./test/guard.test.ts -t '新增行均长'：3 pass / 0 fail；bun run test：162 pass，0 fail，697 assertions，7 files，323.88 秒。bun typecheck 通过。§18 隔离库复验两入口都只报 script/new.ts 48 > 47，退出 1。
- 正式差分 lint 复验 0 个错误和提示，git diff --check 通过，Prettier 对比无新增差异。size.ts 均长 41.86≤91，测试 45.15≤51。工程 114 行（size.ts +80/-13，其他同前），测试 82 行；路径与次级路径不变。

### 测试说明复验（R2）

完整交付差异 C:/Users/Lenovo/.local/share/opencode/tool-output/tool_272b6c824001zUuXJcJBC0tUIM。B-03 只修订测试长前缀的原因说明，不声明 Git 的具体阈值。所有工程文件、README 与上轮逐对象相同，测试数据与断言一致。script/guard 下 bun test --timeout 30000 ./test/guard.test.ts -t '新增行均长' 仍为 3 pass / 0 fail。git diff --check 通过。工程增删 114、测试 82，测试新增均长 45.16≤51。

### Remaining Unverified Items

本地提交及提交后验收待审批；未触发远端 workflow。

## 24. Implementation Audit Record

| Round | Plan revision | Full original scope? | Blocking findings | Non-blocking findings | Result | Invocation reference |
|---|---|---|---|---|---|---|
| 1 | R2 | yes | B-01、B-02 | 无 | BLOCK | ses_d8d5b6a31ffewoOUWThQbH4nU6 |
| 2 | R2 | yes | B-03 | 无 | BLOCK | ses_d8d5b6a31ffewoOUWThQbH4nU6 |
| 3 | R2 | yes | 无 | 无 | APPROVE | ses_d8d5b6a31ffewoOUWThQbH4nU6 |

### 实现审计 1 · R2 · full-scope · ses_d8d5b6a31ffewoOUWThQbH4nU6

## Blocking findings

**R2 实施审计结论：BLOCK。** 两个正式入口共用的补丁解析逻辑存在两处正文截断问题，均可导致实际超限的 TS 文件漏报。

### B-01 Unicode 行分隔符会让源码正文被误识别为补丁头

- **Violated invariant:** I2、I3、I5。按真实新增行的完整 Unicode 码点计算均长，并执行硬阻断。
- **Evidence class:** reachable。
- **Producer and execution path:** TS 字符串包含 Unicode 行分隔符 `U+2028`，后面紧接 `@@ ` 文本。Git 将其输出为同一条新增行，经过 `stagedSize` 或 `rangeSize` 进入 `measure`。
- **Source evidence:** `script/guard/size.ts:78–86,91–94`；`script/guard/check.ts:661–668`。
- **Canonical-plan evidence:** `docs/plans/guard-added-line-length.md:75–76,84–87,112–113`。
- **Responsibility owner:** `script/guard/size.ts` 的补丁正文解析。
- **Concrete behavioral consequence:** JavaScript 多行正则将 `U+2028` 识别为行边界，`/^@@ .*$/m` 随后删除同一条 Git 新增行的剩余正文。新增行数仍然匹配 `numstat`，因此第 85 行的校验无法发现截断。
- **Pre-R1 baseline behavior on the same path:** 原实现只统计净增行数，未提供新增均长判断；当前实现仍会漏掉该超限文件。
- **Round basis:** 首轮实施全范围审计。
- **Minimal correction direction:** 在现有补丁解析路径中按照 Git 的物理换行边界识别文件头和 hunk 头，保留正文中的其他 Unicode 字符。

独立使用 Git 输出以下单行文本，并按当前实现的分段表达式回放。其中 `<U+2028>` 表示实际字符：

```text
export const text = "段落<U+2028>@@ -1,2 +3,4 @@ a long location in the supplied diff"
```

| 指标 | 实际正文 | 当前解析结果 |
|---|---:|---:|
| Git 新增行数 | 1 | 1 |
| Unicode 码点数 | 77 | 24 |
| 新 TS 文件上限 | 47 | 47 |
| 应有判定 | 拒绝 | 放行 |

该问题直接影响用户要求的新增行均长门禁。

### B-02 双 NUL 分隔处理会截断 Git 已认定为文本的补丁

- **Violated invariant:** I2、I3、I4。完整统计 Git 文本差异中的新增和删除内容。
- **Evidence class:** reachable。
- **Producer and execution path:** Git 对前段为普通文本、后段含连续 NUL 的文件仍可产生文本补丁及数字形式的 `numstat`。该输出进入两个正式入口共用的 `measure`。
- **Source evidence:** `script/guard/size.ts:51–72,81–94`。
- **Canonical-plan evidence:** `docs/plans/guard-added-line-length.md:75–77,84–86,111–113`。
- **Responsibility owner:** `script/guard/size.ts` 的 Git 输出分隔逻辑。
- **Concrete behavioral consequence:** 第 69 行对整个输出执行 `split("\0\0")`，仅保留前两个片段。正文内部出现相同序列时，后续字符全部丢失；当序列位于最后一条新增行时，行数仍然匹配，均长可能从超限变为通过。
- **Pre-R1 baseline behavior on the same path:** 原实现只消费 `numstat`，不解析正文，也无法判断新增均长。
- **Round basis:** 首轮实施全范围审计。
- **Minimal correction direction:** 仅在统计区与补丁区的首次分隔位置切开输出，完整保留其后的补丁数据。

独立 Git 实验使用 175 条各 47 字符的注释行，以及最后一条包含连续 NUL 的 48 字符源码行。Git 输出数字统计 `176 / 0`，并保留完整文本补丁。

| 指标 | 完整正文 | 当前解析结果 |
|---|---:|---:|
| 新增行数 | 176 | 176 |
| 字符总数 | 8,273 | 8,248 |
| 新增均长 | 47.00568 | 46.86364 |
| 新 TS 文件上限 | 47 | 47 |
| 应有判定 | 拒绝 | 放行 |

两项实验均采用只读 Git 取样和解析表达式回放，未直接执行修改后的 Bun CLI。

## Non-blocking findings

无新增非阻断发现。

## Follow-up

无独立后续事项。

## Rejected speculation

- 不增加 AST 压行意图识别、最低样本数、额外配置和特殊文件豁免。
- 不增加逐文件 Git 重试、工作区回读或第二套计量算法。
- 两项阻断问题均属于已批准的 Git 文本解析职责，修正范围可以保持在现有实现内。

## Requirement and traceability coverage

已核实当前计划为 **R2**，批准版本为 **R2**，固定基准为 `fe854738f428cb5152a389cb24a130d31c5fed98`，与当前 HEAD 一致。六个已跟踪任务文件的实际 Git blob 哈希均与提供的完整 diff 相符，另有新增规范计划文件。

| 不变量 | 审计结果 |
|---|---|
| I1 文件范围与项目基准 | 通过。TS 40.51、TSX 36.35，覆盖测试和脚本，按计划排除声明、生成及其他类型文件。 |
| I2 三项最大值与最终向上取整 | 公式正确；输入字符统计存在 B-01、B-02。 |
| I3 Unicode、空行及换行计量 | **未通过。** 两处补丁切分均能丢失正文字符。 |
| I4 文件级、提交级隔离及改名 | 普通修改、改名、多段汇总及文件类型变更路径正确；完整正文保留存在 B-02。 |
| I5 双入口与独立硬阻断 | 接线及放行隔离正确；B-01、B-02 会导致两个入口共同漏报。 |
| I6 修改预算及依赖 | 通过。工程增删合计 113 行，测试 78 行，无新增业务依赖。 |

**正式入口已独立追踪：**

- 提交前：`.husky/commit-msg:3` → `script/guard/gate.ts:442–452` → `script/guard/check.ts:663–666` → `script/guard/size.ts:157–168`。
- 线上 Preflight：`.github/workflows/guard.yml:79–82,127–136,143–169` → `script/guard/check.ts:668` → `script/guard/size.ts:172–190`。

前轮方案审计提出的文件类型切换问题已解决。独立重放历史 Git 差异得到：

| 历史提交 | numstat 记录 | 补丁段 | 归并后组数 |
|---|---:|---:|---:|
| `337590c450` | 5 | 6 | 5 |
| `3c22e16386`（指定路径） | 2 | 3 | 2 |

`script/guard/test/guard.test.ts:542–618` 的三个新增用例覆盖了常规边界、暂存内容、删除均长、原文件均长、改名、多段差异、类型切换及跨提交抵消。两个本轮发现的正文截断场景尚未覆盖。

## Primary-path and fallback verdict

正式差分统一由 `script/guard/size.ts:51–97` 获取及解析，规则策略由 `script/guard/rules.ts:386–404` 管理，旧规模预算的放行逻辑与新增均长违规分离。

`script/guard/report.ts:18,37–42` 和 `script/guard/check.ts:784–786` 共用位置规则集合，原重复枚举已删除。

主路径职责划分合理，未引入备用成功路径。两个阻断问题均发生在同一主路径的输入解析阶段，修正时应保持现有职责归属。

## Code quality verdict

实际修改预算独立核算如下：

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `check.ts` | 4 | 3 | 7 |
| `report.ts` | 5 | 3 | 8 |
| `rules.ts` | 6 | 0 | 6 |
| `size.ts` | 79 | 13 | 92 |
| **工程合计** | **94** | **19** | **113 / 120** |
| `test/guard.test.ts` | 78 | 0 | **78 / 120** |

- `git diff --check` 通过。
- 未发现新增 `any`、类型抑制、业务依赖、配置开关或旧测试断言弱化。
- 原有九项无关暂存更改及 `.opencode/plugins/guard.ts` 工作区修改均已排除在任务差异之外。
- 计划 §23 记录了完整自测和类型检查结果。本轮受独立只读审计权限约束，未重新运行 Bun 测试及类型检查，也未独立确认其原始执行日志。修正后仍需完成相应验证。

## Release verdict

**BLOCK — R2，第一轮全范围实施审计。**

存在两项阻断发现：B-01、B-02。两者都能让 Git 已认定为文本的 TS 新增内容在行数校验通过的同时被少计字符，直接违反新增均长硬门禁要求。

修正应集中在现有 Git 输出分隔和物理行识别逻辑，并通过真实 CLI 夹具验证。完成后重新进行全范围实施审计，当前不得进入 `verified` 或提交阶段。

### 实现审计 2 · R2 · full-scope · ses_d8d5b6a31ffewoOUWThQbH4nU6

## Blocking findings

**R2 第二轮实施审计结论：BLOCK。** 上轮 B-01、B-02 均已解决，生产逻辑通过复核。本轮返工新增了一处与 Git 实际行为不符的测试注释，触发仓库明确规定的代码质量门禁。

### B-03 新增测试注释错误描述 Git 的二进制识别边界

- **Violated invariant:** 仓库代码质量门禁，禁止新增错误描述实际行为的注释。
- **Evidence class:** observed。
- **Producer and execution path:** 测试夹具构造含连续 NUL 的文件，Git 判定其为文本或二进制，`parseNumstat` 据此决定是否参与计量。
- **Source evidence:** `script/guard/test/guard.test.ts:553–555`、`script/guard/size.ts:40`、`.opencode/policy/first-principles-engineering.md:554–572`。
- **Canonical-plan evidence:** `docs/plans/guard-added-line-length.md:172–174,425–430`。
- **Responsibility owner:** `script/guard/test/guard.test.ts` 的测试夹具说明。
- **Concrete behavioral consequence:** 新注释称 Git 检查文件前 `8 KiB`（8192 字节），实际测试环境的 Git 检查前 8000 字节。首个 NUL 位于偏移 8000 至 8191 时，注释描述与 Git 的实际分类不同。当前夹具使用 8400 字节前缀，测试本身仍然有效。
- **Pre-R1 baseline behavior on the same path:** 原实现不存在该夹具及注释。
- **Round basis:** introduced by delta，本轮返工新增。
- **Minimal correction direction:** 删除注释中的错误精确阈值，保留解释为何将 NUL 放在足够长的文本前缀之后的测试意图。

独立使用 Git `2.55.0.windows.2` 的 `diff --no-index --numstat` 验证：

| 首个 NUL 的字节偏移 | Git 输出 | 实际分类 |
|---:|---|---|
| 7999 | `- / -` | 二进制 |
| 8000 | `1 / 0` | 文本 |
| 8100 | `1 / 0` | 文本 |
| 8191 | `1 / 0` | 文本 |
| 8192 | `1 / 0` | 文本 |

此项仅需修正注释，无须修改生产逻辑、调整夹具数据或增加测试。

## Non-blocking findings

无。

## Follow-up

无。

## Rejected speculation

- 无需在生产代码中自行判断 Git 的二进制识别边界，继续消费 Git 的统计结果即可。
- 无需增加 Unicode 特例、NUL 特例、额外配置或备用差分算法。
- 无需扩大至编辑反馈、Agent 回合结束等其他入口。

## Requirement and traceability coverage

已核实当前计划及批准版本均为 R2，固定基准为 `fe854738f428cb5152a389cb24a130d31c5fed98`。提供的最新完整 diff 与工作区六个已跟踪任务文件逐字一致，新增计划文件已单独审阅。

**上轮两项阻断发现均已解决。**

| 发现 | 修正位置 | 独立回放结果 |
|---|---|---|
| B-01 Unicode 行分隔符导致正文截断 | `script/guard/size.ts:79–83` | 新夹具原解析结果为 19，修正后为 48，正确超过上限 47 |
| B-02 连续 NUL 导致正文截断 | `script/guard/size.ts:69–71,79` | 新夹具原解析均长约 46.835，修正后为 47.00568，正确超过上限 47 |

两项结果均通过 Git 实际文本输出及新旧解析表达式独立回放核实。`script/guard/test/guard.test.ts:549–565` 已将对应样本纳入真实 CLI 违规集合断言。

完整需求复核：

| 不变量 | 结论 |
|---|---|
| I1 文件范围及项目基准 | 通过 |
| I2 三项最大值、1.15、最终向上取整 | 通过 |
| I3 Unicode、空行、换行及完整补丁正文 | 上轮两项缺陷已解决 |
| I4 文件、提交隔离及改名、多段差异 | 通过 |
| I5 双正式入口及独立硬阻断 | 通过 |
| I6 工程与测试预算、依赖克制 | 通过 |

重新核查了 `commit-msg`、Preflight 的可信规则及候选规则调用链。两条正式路径均进入 `script/guard/size.ts:51–98` 的同一计量逻辑。

历史文件类型切换实验也保持正确：`337590c450` 的 6 个补丁段归并为 5 个文件，`3c22e16386` 指定路径的 3 个补丁段归并为 2 个文件，后续 TS 文件正确统计出 40 条新增行。

## Primary-path and fallback verdict

通过。

返工仅调整首次双 NUL 分隔及 Git 物理行边界识别，直接修正原解析路径。旧规模预算、放行、原文批读、报告和退出码职责保持不变。

未引入备用成功路径、业务依赖、重试机制或额外配置。相对上一轮，生产代码增删合计仅增加 1 行。

## Code quality verdict

实际增删量独立核算如下：

| 文件 | 新增 | 删除 | 合计 |
|---|---:|---:|---:|
| `check.ts` | 4 | 3 | 7 |
| `report.ts` | 5 | 3 | 8 |
| `rules.ts` | 6 | 0 | 6 |
| `size.ts` | 80 | 13 | 93 |
| **工程合计** | **95** | **19** | **114 / 120** |
| `test/guard.test.ts` | 82 | 0 | **82 / 120** |

- `git diff --check` 通过。
- 独立核算 `size.ts` 新增均长为 41.8625，测试文件为 45.1463，均符合本次规则。
- 生产实现未新增类型抑制、重复算法或无关重构。
- 计划 §23 记录返工后完整自测 162 项通过及类型检查通过。本轮只读审计未独立取得对应原始运行日志，未重新执行 Bun 命令。
- B-03 触发 `.opencode/policy/first-principles-engineering.md:571–572` 的明确质量门禁。

## Release verdict

**BLOCK — R2，第二轮全范围实施审计。**

上轮 B-01、B-02 已关闭。剩余 B-03 仅涉及新增测试注释的一处事实错误。修正该说明后即可提交第三轮全范围实施审计，生产逻辑无需继续扩展。

### 实现审计 3 · R2 · full-scope · ses_d8d5b6a31ffewoOUWThQbH4nU6

## Blocking findings

No blocking findings.

**B-01、B-02、B-03 均已关闭。** 本轮全范围复核未发现新的实现缺陷。

## Non-blocking findings

无。

## Follow-up

无。

## Rejected speculation

无需新增二进制识别逻辑、特殊字符处理分支、备用解析算法或额外配置。

## Requirement and traceability coverage

已核实当前计划与批准版本均为 R2，固定基准为 `fe854738f428cb5152a389cb24a130d31c5fed98`。最新交付 diff 与实际工作区六个已跟踪任务文件一致，新增计划文件已单独审阅。

相较第二轮送审版本，本轮唯一代码差异是 `script/guard/test/guard.test.ts:553` 的说明修正。工程代码、测试数据及断言均保持一致。

| 前轮发现 | 独立复核结果 |
|---|---|
| B-01 Unicode 行分隔符 | Git 样本回放正确得到 48 个码点，超过上限 47 |
| B-02 连续 NUL 截断 | 176 条新增行完整保留，均长 47.00568，超过上限 47 |
| B-03 错误描述 Git 二进制识别边界 | 注释已准确说明长文本前缀的用途，实际 Git 输出包含预期 NUL 正文 |

I1–I6 的实现路径全部覆盖。提交前与线上 Preflight 共用 `script/guard/size.ts:51–98` 的计量逻辑，最终上限向上取整，规模放行不影响新增均长违规。

## Primary-path and fallback verdict

通过。正式差分、原文批读、均长计算及独立硬阻断保持单一语义路径。原规模规则和工作区反馈行为保留，未引入备用成功路径或额外依赖。

## Code quality verdict

代码审查通过。

| 类别 | 新增 | 删除 | 合计 | 上限 |
|---|---:|---:|---:|---:|
| 工程代码 | 95 | 19 | 114 | 120 |
| 测试代码 | 82 | 0 | 82 | 120 |

`git diff --check` 通过。独立核算 `size.ts` 新增均长为 41.8625，测试文件为 45.1585，均符合本次规则。

## Release verdict

**R2 第三轮实施审计的代码复核已通过，最终放行待机械验证证据核实。**

`docs/plans/guard-added-line-length.md:429–434` 记录了完整自测 162 项通过、定向测试 3 项通过及类型检查通过。当前可读取的材料中只有汇总记录，尚未取得对应原始命令输出。按工程政策第 574–577 行，正式放行需要核实这些机械检查结果。

请提供本次测试、类型检查及 lint 的原始执行输出路径，或授权我在 `script/guard` 下执行相应核验。无需进一步修改实现或计划设计。

### 实现审计 3 · 同轮机械验证核实 · ses_d8d5b6a31ffewoOUWThQbH4nU6

## Blocking findings

No blocking findings.

**R2 第三轮全范围实施审计通过。** B-01、B-02、B-03 均已关闭，原始机械验证输出已核实。

## Non-blocking findings

无。

## Follow-up

无。

## Rejected speculation

无需增加二进制识别逻辑、特殊字符兼容分支、备用计量算法或额外配置。

## Requirement and traceability coverage

已再次核实固定基准 `fe854738f428cb5152a389cb24a130d31c5fed98`、批准版本 R2、完整交付差异及七个任务文件。实际工作区与第三轮送审版本保持一致。

| 不变量 | 审计结论 |
|---|---|
| I1 文件范围与项目基准 | 通过 |
| I2 三项最大值、1.15、最终向上取整 | 通过 |
| I3 Unicode、空行及完整正文计量 | 通过 |
| I4 文件与提交隔离、改名及多段汇总 | 通过 |
| I5 双正式入口及独立硬阻断 | 通过 |
| I6 工程与测试预算、依赖克制 | 通过 |

## Primary-path and fallback verdict

通过。`script/guard/size.ts:51–98` 统一负责正式差分和均长计算。提交前与 Preflight 共用同一判断路径，旧规模放行机制保持独立。

未引入备用成功路径、重复算法或业务层依赖。

## Code quality verdict

已直接核验 `D:/Temp/opencode/guard-length-fe854738/mechanical-results.json` 的六组原始命令输出，全部正常结束，无超时或输出截断。

| 验证项 | 核实结果 |
|---|---|
| Guard 完整自测 | 162 项通过，0 失败，697 次断言，7 个测试文件 |
| 新增均长定向测试 | 3 项通过，0 失败 |
| `bun typecheck` | 退出码 0 |
| Guard 指定文件检查 | 0 错误、0 提示 |
| 隔离 Git 夹具 | 两个正式入口均准确拒绝 `48 > 47`，各仅命中一次 |
| `git diff --check` | 退出码 0 |

完整自测输出中的嵌套失败与 `script/guard/test/selection.test.ts:238–263,329–351` 的预期失败夹具一致。

实际修改预算：

| 类别 | 新增 | 删除 | 合计 | 上限 |
|---|---:|---:|---:|---:|
| 工程代码 | 95 | 19 | **114** | 120 |
| 测试代码 | 82 | 0 | **82** | 120 |

## Release verdict

**APPROVE — R2，第三轮全范围实施审计正式通过。**

批准范围仅限当前 R2 规范及 `tool_272b6c824001zUuXJcJBC0tUIM` 对应的实际实施差异。

主代理可以登记本次审计结果，将计划标记为 `verified`，随后按照已批准流程完成精确提交及提交后验收。
