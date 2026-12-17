# 在公共提示词中说明 TUI 图表与公式格式

> Status: verified
> Revision: R1
> Approved revision: R1
> Audit mode: full-scope
> Requirement source: 本会话的只读检查及后续实施授权
> Implementation allowed: no further material changes without revision or rework
> Target: verified-implementation-and-commit
> Baseline: `e71a3ad984eeebecacae20752e940628f803a01e`

## 需求与范围

> 下面需要你与我完整去检查一下，看一下当前我记得是Mermaid以及相应的公式输出都是支持的，都是受支持的。所以你看一下，他好像没有去提及，然后以及输出的格式啊什么，也没有去简单的说一句。我觉得可能这个地方是在我们的System Prompt里面，而且是通用System Prompt里面说一句还是怎么样，你看一看有没有一些通用的一些放这种东西的比较好的入口，Read Only检查。

> OK，没有问题，那你可以进行相应的精准调整。整体适当按照Document里面有个Workflow，里面有个Guide，说错了，里面有个Guide，然后里面有个Workflow，打Markdown的一个文档。但是按照我的理解，这个文档它要求了四端式。我的理解是，你不需要完全按照它这种怎么怎么做，然后审计，你只需要去新建一个文档，然后同时去处理这两个文件的一个修改，在修改完成之后，调用审计员，一个去审计文档，一个去审计实施，然后去Match就OK了。就是只要两者没有实质性的一些问题，你就可以最终进入到Commit阶段。然后请注意你的修改，你应当验证一下能否通过Gate。但按照我的理解，你只修改相应的这个文段啊等等内容，是不会涉及到这些内容的。

按第二条授权简化 `docs/guides/workflow.md` 的顺序。只新增本文，修改下述公共指引与测试预期。两份独立审计均通过、提交门禁通过后，仅提交这三个文件。

## 格式与入口

`packages/tui/src/routes/session/index.tsx:2644` 将助手正文交给 `packages/tui/src/util/rich-markdown.ts:53`。只读检查中，OpenTUI 内存渲染将 `mermaid` 流程图画为字符图，将正文和表格中的 `\(x^2\)` 排成上标，独立的 `\[\frac{1}{2}\]` 排成分式。美元定界符和代码中的公式保留原文。Web 和桌面共用的解析器采用行内 `\(...\)`、分行 `$$` 块和普通 Mermaid 代码块（`packages/ui/src/context/marked-parser.tsx:20`）。因此只描述 TUI 的回复格式。

- **INV-1**：模型模板仅提供各自的格式说明，公共输出指引缺少上述语法。在 `packages/core/src/system-context/builtins.ts:135` 的 `OUTPUT_GUIDANCE` 末尾追加以下模型可见文本。只在有助理解时使用，原有输出规则保持不变。

```text
# Output formatting
The OpenCode TUI supports Mermaid diagrams in fenced `mermaid` code blocks and LaTeX math using \(...\) inline (including in tables) and \[...\] for standalone display equations.
Use them when they improve clarity. For math in TUI replies, do not use backticks or dollar-sign delimiters.
```

- **INV-2**：继续由 V1 `packages/opencode/src/session/system.ts:178` 和 V2 `core/action-guidance`（`packages/core/src/system-context/builtins.ts:221`）共用同一文本。自定义 Agent 只替换模型模板。V2 新会话写入基线，已有会话按 `packages/core/src/session/context-epoch.ts:87` 的原规则更新。无需新配置、客户端判断、替代路径或迁移。渲染器及 TUI 本地用量估算不属于提示词注入路径。
- **INV-3**：在 `packages/core/test/system-context/builtins.test.ts:98` 独立写入同一预期，保留对完整基线、快照和指令顺序的断言。TypeScript 模板中的双反斜杠应传给模型单个反斜杠。

## 验收与审计

1. 在 `packages/core` 先改预期，执行 `bun test ./test/system-context/builtins.test.ts` 确认旧版缺段，再补指引、复跑并执行 `bun typecheck`。
2. 在 `packages/opencode` 执行 `bun test ./test/session/system.test.ts` 检查 V1；在 `packages/tui` 执行 `bun test ./test/cli/cmd/tui/session-message-render.test.tsx -t 'session shares inline math|session renders a growing Mermaid'` 核对实际格式。验收以提供给模型的文本和现有渲染行为为准，不预测模型使用频率。
3. 在仓库根对两个 TS 文件运行 `bun script/guard/gate.ts stop --files packages/core/src/system-context/builtins.ts,packages/core/test/system-context/builtins.test.ts`，对三个目标文件执行 `git diff --cached --check` 和 `bun script/guard/gate.ts commit`。保留提交钩子。

### R1 实测

- Core 仅改预期时 7 通过、3 失败，差异均为缺少 `# Output formatting`；补入指引后 10 通过。运行时直接检查 `OUTPUT_GUIDANCE`，围栏语言标签和两种单反斜杠定界符均与本文一致。Core 类型检查通过。
- V1 系统提示词回归 34 通过，TUI 公式与 Mermaid 渲染 2 通过。`stop` 规则检查和选中的 TUI 10 个文件、70 项测试通过；Core 与 OpenCode 全量测试按 Gate 规则交给推送前预检。
- 暂存区仅含本文和两个 TypeScript 文件，`git diff --cached --check`、`bun script/guard/gate.ts commit` 均通过。

### 文档审计

R1，`ses_d7ad5803bffeAPybxkSnlFrYAh`。No blocking findings.

**Non-blocking findings**

**N-01（验证范围说明）**：计划第 38 行的 V1 测试属于既有行为回归检查。`packages/opencode/test/session/system.test.ts:244-248` 检查原有输出约束，`:295-308` 检查环境指引顺序，均未直接断言新增格式段。新增文本的精确验证由 Core 测试承担，V1 直接引用同一常量，现有验证组合足以覆盖本次修改。

**Follow-up**：无。本地用量估算与真实提示词注入职责不同，维持计划划定的修改边界。

**APPROVE — R1（第 1/6 轮，全范围方案审计）**

审计对象：`docs/plans/tui-output-formatting.md`，文件 Git blob 哈希为 `8e02096eaaea477ef887dc20f2b6ca2158518732`。

本轮只读 Git 差异检查通过。批准范围仅限该方案修订；实际测试、类型检查、Gate 运行结果及提交前放行由独立实施审计核验。

### 实施审计

R1，`ses_d7acc6892ffert0DDRa0ba6C4S`。

**BLOCK — R1，第 1/3 轮全范围实施审计。**

Blocking finding：B-01 实施验证结果尚未完成独立核验（contracted）。

唯一阻塞项为 B-01。当前实现与批准方案匹配，代码层面未发现实质性缺陷。待独立核验测试、类型检查及 Gate 的实际运行结果后，再作最终放行判断。

No blocking findings.

**B-01 已撤销。** 本轮独立复跑了全部授权验证命令，均通过。已对照基线源码、新版测试预期及首次红灯输出，确认三个失败用例均能识别原有格式指引缺失。

Non-blocking findings：无。Follow-up：无。

**APPROVE — R1（第 2/3 轮，全范围实施复审）。**

基线为 `e71a3ad984eeebecacae20752e940628f803a01e`。本轮与首轮审计的三个 Git blob 完全一致，无实质性修订，B-01 已通过独立验证解除。

批准范围仅限以下已审计差异：

- `docs/plans/tui-output-formatting.md` — `14495a06f`
- `packages/core/src/system-context/builtins.ts` — `bd2f52f45`
- `packages/core/test/system-context/builtins.test.ts` — `0dc59eead`

可按既定流程记录实施审计结论并进入提交阶段，保留提交钩子及无关工作区修改。
