# Canonical Implementation Plan: 会话输出期间的视口布局

> Status: verified
>
> Revision: R3
>
> Approved revision: R3
>
> Audit mode: full-scope
>
> Requirement source: 本次会话，原文见 §1
>
> Implementation allowed: no further material changes without revision or rework
>
> Target: verified-implementation-and-commit；通过预检及本地 HttpApi 后推送
>
> Last updated: 2026-11-30

## 1. Verbatim Requirement

> 换言之，我希望的东西是在运行中去进行完整的加快。当然开启的时候也进行加快也是可以的，就是优化Daemon或者TUI的启动速度。但更重要的是说，在整个TUI的生产流程过程中去优化它的速度啊等等东西。
>
> 可以按照我们完整的document，里面有个guide，里面有个workflow，按照workflow的里面的Verified implementation and commit。然后最后你要去push，push的时候按理来讲一个是第一次push它会触发这个preflight，然后你如果通过的就是它跑上之后，然后你同时本地去测一下HTTP API，如果都通过的话，然后你就直接去push到远端即可。然后实现的行数差不多就是生产修改16行以内，测试修改32行以内，这种就保持整体的修改简洁、精准。
>
> 我觉得你当前修改这套逻辑没有问题。然后同时避免对用户的实际操作界面的体验发生较大的一个退化即可。这个退化指的是，比如说原来用户在使用的时候，他原本能够怎么怎么样，然后现在你这套逻辑会把什么什么破坏，那就不太好。但是如果是纯性能收益，那当然是可以的。就比如说之前是纯冗余，然后你现在修改是纯收益，那就没有什么问题。
>
> 你可以进行rebase，然后同时按理来讲这些相应的内容。不要调用Task来完成对应的修改等等的一些操作，也就是从现在开始，不要调用Task来完成修改。
>
> 在整机安装GH，不要，也就是在用户的文件夹下安装GH，不要给我搞一个在你这个底下去安装GH，你安装这个GH我怎么使用呢？直接去进行全局安，就是用户全局安装。

## 2. Non-Goals

不改 300 条历史窗口、持久化、模型输入、工具输出、动画、daemon、OpenTUI 通用组件或公共 API；不实现跨页浏览。所有修改由主代理执行。测试隔离 HOME/XDG、数据库、daemon lock 和 Bun 缓存，使用本地模拟 provider。GitHub CLI 使用用户级安装。

## 3–4. Repository Context and Evidence

固定原始实施前基线 `f45939d1d98176efa31c3669e8f4008d03253a64`；发布父提交 `b532a24593275efb55850856375e51121ebc7215` 快进自该基线。`git diff f45939d1d b532a2459 -- packages/tui bun.lock` 为空；reviewer 与 Effect Pool 补丁按新基线验证，不计为本次修改。之前已在工作树试验的视口和测试不是批准依据。

| 证据 | 类型和意义 |
|---|---|
| `AGENTS.md`、`CONTEXT.md`、`docs/adr/README.md`、`docs/guides/workflow.md`、`.opencode/policy/first-principles-engineering.md` | contracted：包级测试、Session History 归属、注释及独立审计；没有约束此布局的 ADR。 |
| `packages/tui/src/context/sync.tsx:1127,1601,1661`，`packages/tui/src/routes/session/index.tsx:1808-1853` | observed：窗口和流式归并独立于会话纵向 scrollbox；两层右侧留白、贴底与阅读锚点有独立语义。 |
| `@opentui/core@0.4.3-smark.13` 的 `ScrollBoxRenderable`、`RootRenderable.render`；`patches/@opentui%2Fcore@0.4.3-smark.13.patch` | observed：wrapper 分配视口、content 承担完整历史尺寸，根布局只在脏时运行。 |
| `packages/tui/test/cli/cmd/tui/session-message-render.test.tsx`、`sync-live-hydration.test.tsx`，`test/routes/session/session-viewport-follow.test.ts`、`test/cli/tui/scroll-layout.test.ts`（后三个均在 `packages/tui` 下对应测试目录） | observed：真实 renderer、异步更新、测量、选区、宽度重排和旧历史可达。 |
| 本地 `.temp/runtime-live/{BASELINE,LAYOUT,RESULTS}.md` 和配套原始数据；`.temp/release/probe.inc`、`check.sh` | observed：下列已运行的双臂对照；本地证据不纳入提交，新增包内用例可独立复现核心差异。 |

## 5–9. Path, Domain, Invariants and Ownership

用户滚动、助手 delta 或 Shell 进度 → 生产 store/正文节点更新 → Yoga 对变脏的树排版 → scrollbox、选择区和真实终端字符帧。触发正文布局是必要工作；以历史正文的固有尺寸反推本来就由父容器提供的视口尺寸，是第一次产生冗余工作的地方。默认 flow 中一个真实消息里的可测量行会收到两个不同的终端列宽，其中一个不用于显示；表现为流式更新 CPU 增高。起因在此纵向会话页的布局声明，既不在模型发 token 的频率，也不在通用引擎的所有 scrollbox。

| ID | 输入/约束 | 所属路径、必须保留的结果 |
|---|---|---|
| I1 | 已加载会话持续更新；observed | 会话视口应由可用空间确定。固定终端尺寸下追加消息行，不用另一种列宽重复测量它。 |
| I2 | 300 条历史、滚动、宽/窄屏、可变高输入框；contracted | 保留正文和工具中间进度、滚动条占位、贴底、离底锚点和复制选区，两端与中间仍可达。 |
| I3 | release；contracted | 主代理限定范围，正常 hooks；本地 HttpApi 和同 SHA/base 的 preflight 通过后再更新正式分支。 |

## 10–12. Primary Path and Alternatives

仅在 Session 原有 `viewportOptions` 增加 `position: "absolute"` 及四个为零的 inset，保留原 `paddingRight`；不移动正文层。viewport 从 wrapper 得到实际矩形，正文继续按可用宽度自然换行并生成真实 scrollHeight。固定尺寸的仅是视口与 wrapper 的关系，不是终端列数或历史高度。无新增分支、开关、缓存、恢复路径或 workaround；产品诊断及替代成功路径占比均为 0。既有 culling、pin、选区、未完成内容和实时滚动按原合同透传。给 content 绝对定位的试验改变了正文一列，不采用；单设 flexBasis 未降低实测工作。不删除既有保护。

## 13–16. Traceability, File Plan and TDD

| 需求/反向映射 | 唯一改动或验证 | 失败及成功信号 |
|---|---|---|
| I1 ↔ 视口不向正文询问自然尺寸；现有 flow 做不到 | `packages/tui/src/routes/session/index.tsx`，仅会话的一处 viewportOptions | 原始基线的 300 条真实终端 workload；归因在 Yoga 原生测量处。 |
| I1 ↔ 行宽回归 | 在已有 `session-message-render.test.tsx` 的真实 Session 中，通过公开 `BoxRenderable` 测量接口给末尾助手消息追加一行；一帧稳定后，比较实际请求过的整数列宽集合与该行显示宽度。使用已挂载 prompt 的 80×24 夹具。不读组件源码、不规定调用次数/耗时。 | 私有实验在未改产品的发布父提交测到 `[74,73]`，最终行宽 74；候选测到 `[73]`，最终行宽 73。先交付同一测试给原版观察失败，再核实候选通过。先前只检查输入框增高的候选用例不检出原始成本，不作为新增回归断言保留。 |
| I2 ↔ 既有交互，不需新产品概念 | 现有 renderer 测试 + 原始 PTY A/B：140×40 → 100×32、输入从 1 行到 3 行，Home/PageUp/PageDown/End、跨屏选区、运行中每块及最终 SQLite。 | 同一夹具稳定字符帧、实际消息/内容几何、导航和最终全文匹配，临时动画相位分开。追加的可测量探针是成本传感器，不用它的自定义节点几何代替真实用户帧。 |
| I3 ↔ 发布操作 | §25；独立 plan/implementation 审计。 | 不能用本地成功代替远端放行。 |

## 17–19. Comments, Verification and Budget

生产只加一条中文注释解释为何自然尺寸必须止于正文。预计生产 `+6`，一个既有文件；测试约 `+19/-1`，一个既有文件。硬限分别按新增加删除 ≤16、≤32；另含本方案。不增加依赖、生成物、迁移或配置。

1. 从库根，`.temp/runtime-live/` 下 `python3 -IB layout.py stock viewport-inset --rounds 3` 和 `python3 -IB layout.py stock viewport-inset --probe native`。历史实测三对照普通/代码/Shell CPU 中位数分别下降 10.7%/14.4%/24.2%。Shell 根布局约 38→39 次，叶测量 44,792→20,725；几何六点一致。原工作区复测普通/代码/Shell CPU 下降约 10.0%/16.6%/23.0%；代码 P95 持平，不声称 RSS 收益。
2. 发布父提交为红臂、最终工作区为绿臂，包内 `bun test ./test/cli/cmd/tui/session-message-render.test.tsx -t 'appended transcript content'`。同一产品/依赖改动只切换视口；TUI 目录 `bun run test`、`bun typecheck`，`git diff --check`。禁止改测试时限。
3. `packages/opencode` 执行 `bun run test:httpapi`（coverage、auth、effect；fail-on-missing、fail-on-skip）；核对提交后在准确 SHA 再验。离线 registry + 本机真实 ripgrep，独立数据库。新基线预试每种 225 pass、0 fail/skip/missing/extra；最初缺 ripgrep 曾使 `/find` 500，registry 外访使 auth 首次初始化超时，环境修正后重跑全部。
4. 第一步属于设计实验。**发布验收**从仓库根顺序运行 `python3 -IB .temp/release/pty.py off`（AB/BA/AB）和 `python3 -IB .temp/release/pty.py native`（一对独立原生采样）。`check.sh` 的 stock=发布父提交，current=父提交加真实工作区 diff，两个沙箱复用同一冻结依赖及发布父提交新增的 Effect Pool 补丁。驱动分别比对沙箱 `index.tsx` 和父提交/宿主工作树源码的 SHA-256；两臂调用 `layout-jail.py` 时均传 stock，不再给旧代码注入候选属性。每轮检验运行中标记、最终内容；每条命令最后运行 `layout-compare.py`，要求稳定字符帧和原生模式六个几何检查点跨臂一致。核实 CPU、列宽测量和主要场景，不把调度噪声当收益。
5. 家目录启动清洁 login shell：`env -i HOME=/home/bsunas USER=bsunas SHELL=/bin/bash PATH=/usr/bin:/bin /bin/bash -lc 'command -v gh && gh --version'`，由用户正常启动配置加入 `~/.local/bin`。已实际解析到 `/home/bsunas/.local/bin/gh`、2.106.0；`gh api repos/SMARK2022/opencode --jq .permissions.push` 为 true，认证已单独验证。

## 20. Risks and Follow-up

只对已测 Linux 终端负载给出性能数字。字符着色与平台差异由既有回归和发布预检覆盖到实际执行范围。原有 300 条以外的历史上翻是另一个功能，不以缩短窗口换取收益。未登录 GitHub 或预检运行中时保留提交并报告；不写改动绕过门禁。没有待定产品选择。

## 21–22. Audit Contract and Plan Record

以原始基线和原始范围全量审计；所有 verdict 由主代理原样记录。R1 无前版。

R1 全范围审计 `ses_dd2fc9e31ffeIYpgMbmgX0qQya`：**Blocking findings**：`B-01 发布验证中的性能对照没有运行待发布代码`；`B-02 用户全局安装 gh 缺少对应的验收步骤`。

> **BLOCK — `docs/plans/tui-transcript-layout.md` R1。** 修订 B-01、B-02 后提交下一版全范围计划审计。两项都可在验证和交付步骤内解决，无需扩大产品设计。

**Non-blocking findings**：方案文件目前是 untracked。§25 执行 `git commit --only` 前，按 `docs/guides/workflow.md:103–111` 先单独 `git add -- docs/plans/tui-transcript-layout.md` 即可，其他工作树修改保持原样。**Follow-up**：无。300 条以外的历史分页不属于本次改动。**Rejected speculation**：探针节点的最终宽度从 74 变为 73，单凭这一点不能判定用户正文少了一列。

R1 → R2：§17–19 对 B-01 新增实际工作树/发布父提交双臂命令和比较器；§1、§17–19 对 B-02 补用户原话及仓库外 shell 验证；§25 采用限定路径提交。产品、测试路径和行为不变。R2 待全范围复审。

R2 全范围复审（同一 invocation）：**Blocking** `B-01 发布验证中的性能对照没有运行待发布代码`。新驱动校验哈希后仍传五个参数，而夹具只接收三个。**Non-blocking findings** 无新增；**Follow-up** 无。

> **BLOCK — `docs/plans/tui-transcript-layout.md` R2。** B-02 已关闭；B-01 仍阻止计划放行。

R2 → R3：对 B-01，发布驱动校验 SHA-256 后移除额外两个参数，再按原夹具的三参数合同运行。§17–19 第 4 项两条命令均已成功跑完，两臂均未注入生产布局。`pty-off-dk8amnx8` 六次实测，当前工作树滚动/普通流/代码流/Shell CPU 中位数较发布父提交下降 10.5%/17.1%/19.0%/32.0%，普通流 P95 92.0→94.5 ms；`pty-native-_mbyyuqd` 两臂六点几何差异均为空。稳定帧逐行相同，动态 Home 过渡在两臂均可波动。原始数据在 `.temp/release/`，比较器退出 0。无产品或测试设计变更；批准后用最终源码再次执行同一验证。

## 23. Implementation Evidence

R3 全范围方案审计 `ses_dd2fc9e31ffeIYpgMbmgX0qQya`：**No blocking findings.** B-01 已关闭、B-02 保持关闭；无新增 Non-blocking findings，无 Follow-up。

> **APPROVE — `docs/plans/tui-transcript-layout.md` R3，全范围计划审计通过。** 本结论仅放行 R3 方案；最终实现仍须按该版本完成红绿测试、发布验收和独立实现审计。

最终差异：生产 `+6/-0`、测试 `+17/-0`，仅 §13–16 的两个文件；`git diff --binary -- packages/tui | sha256sum` 为 `ab905ec1054f83c285d31da412b35b3e974efafb1b2c36785691b15b3b6b9f1c`。沿用会话页单一布局路径，没有新增分支、缓存、诊断或备用路径；没有需删除的生产 workaround。

从仓库根分别用 `.temp/release/check.sh red`、`current` 在 `/src/packages/tui` 运行 §17–19 的同一单项测试：父提交多测一列（`[74,73]` 对 `[74]`），1 fail；候选 1 pass。候选 `bun typecheck` 退出 0；`bun run test` 为 751 pass、2 个原有 skip、0 fail，95 文件。`git diff --check` 通过。

最终源码两次完整 PTY 命令均退出 0：`pty-off-upyscg3s` 中三轮每臂 CPU 中位数分别下降 3.5%/13.9%/10.9%/27.5%（滚动/普通/代码/Shell），Shell 上屏 P95 97.78→66.25 ms。每轮完整进度、正文与持久化断言通过。`pty-native-k99ta2cc` 的六个几何检查点一致；两套驱动的稳定字符帧相同，Home 过渡存在相位差。日志见 `.temp/release/logs/pty-final-{off,native}.log`。HTTP 三模式预试和用户级 gh 验证见 §17–19；精确提交 SHA 的 HttpApi、线上 preflight 与远端 ref 将在提交后验证，目前不宣称已交付。

## 24. Implementation Audit

实施审计第 1 轮，R3，全范围，`ses_dd2e5d549ffeBuIYunvMffck7N`：**Blocking** `B-01 基线红测和候选类型检查的结果尚待独立核实`；Non-blocking findings 无，Follow-up 无。Rejected speculation：探针行在两臂的最终宽度不同，单凭这一点不能判定真实正文少显示一列。

> **BLOCK — R3 当前实现仅剩 B-01 的验证证据待核实。** 审计对象为父提交 `b532a2459` 上的生产 blob `60bed159b` 和测试 blob `125189703`。保留当前代码即可；核实红测输出和类型检查退出码后，再决定是否放行提交。

未改实现；原命令复跑并记录标准输出、错误和子进程退出码：`.temp/release/logs/final-red.log`（断言差异、exit 1）、`final-green.log`（1 pass、exit 0）、`final-typecheck.log`（`tsgo --noEmit`、exit 0）。

实施审计第 2 轮，R3，全范围，`ses_dd2e5d549ffeBuIYunvMffck7N`：**No blocking findings.** 首轮 B-01 已关闭；Non-blocking findings 无，Follow-up 无。

> **APPROVE — `docs/plans/tui-transcript-layout.md` R3 全范围实现复审通过。** 本结论仅适用于父提交 `b532a2459` 上的生产 blob `60bed159b` 和测试 blob `125189703`。可进入 §25 提交阶段；正式推送仍须等待该提交的本地 HttpApi 和同一 SHA/base 的远端 preflight 全部通过。

## 25. Commit and Delivery

独立实现审计批准后，检查 status/diff/cached/log，按本方案、生产、测试三个路径 `git commit --only -- <paths>`，中文多行提交信息，保留所有无关变更。核对提交内容、上游及父 SHA。先确保 gh 已认证并要求 preflight，正常 push 发起本次提交的预检；若缺凭据或 hooks 不可用，不尝试可能直接发布的推送。用 `preflight.ts status/wait` 对相同 SHA、固定比较 base 与所有所需平台核验。只有成功且精确提交的本地 HttpApi 通过，才再次正常 push 到 `origin/dev1-smark`，用 `git ls-remote` 核对最终 SHA；不 amend、force 或跳 hook。
