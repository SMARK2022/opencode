# Execute 子工具复用普通权限入口

Status: verified

## 用户授权

生产代码严格使用下方唯一 hunk，测试适配此行为，计划完全重写。实施和验证完成后，用一个 Task 合并审计当前方案与全部实际实现；必要核验继续使用同一个 Task。用户要求不再查询 Git status 或 GOAL。

## 修改

仅修改 `packages/opencode/src/permission/index.ts:398`：

```diff
-        ask: (request) => Effect.gen(function* () {
-          // 实际 request 使用宿主读取的最新 ruleset，父批准只满足 AUTO 的风险门槛。
-          const matched = yield* matchRequest(request)
-          // auto 叶子只审查 autoPatterns；静态 allow 的 ENV 不得混入另一资源的自动审查。
-          yield* check(matched.needsAuto ? { ...request, patterns: matched.autoPatterns } : request, matched.needsAuto)
-          // 叶子 ask 使用最终参数和 child 身份，父 AUTO 批准不代替用户明确要求的询问。
-          if (matched.needsAsk) yield* requestUser(request)
-        }).pipe(Effect.catchCause(terminal)),
+        ask: (request) => ask(request).pipe(Effect.catchCause(terminal)),
```

生产代码新增 1 行、删除 8 行，只有一个 hunk。基线为用户恢复后的生产文件，与 `5cec034f00389a0b6bbeff3e7059e2312c013f17` 中该文件一致。

## 行为

`session/tools.ts:170` 为普通调用选择 `permission.ask`，为 Execute 子调用选择 `review.ask`。本次将后者直接交给前者，保留 `terminal` 中断整个脚本。权限规则、原始 deny、AUTO reviewer、人工审批全部由普通入口处理。

父级批量预审、空探针、严格模式及 `ready` 实现保留原样。子调用使用普通 AUTO 缓存和实际工具身份，不再继承整段风险上界、同理由批准复用或父审批重包装。运行时子审批不再持有整段审批锁，其他并行调用沿普通权限链执行；拒绝后中断宿主并封住后续准入。

已允许的运行时外部目录免审。预跑可见的风险仍可能触发一次父级预审，即使子工具为 allow。预跑未观察到的 allow 命令与普通 allow 一致，不增加 forbidden 判断；AUTO 的最终参数和 forbidden 仍由普通权限链处理。

## 测试

- `packages/opencode/test/permission/execute.test.ts`：白名单直调与嵌套对照、AUTO 子工具身份与实际参数、独立风险理由、人工申请、拒绝后准入。新增 allow 对照只提交分类字符串，不启动进程。
- `packages/opencode/test/session/execute.test.ts`：静态与动态、allow 与 AUTO 的审批次数、并行结果及 JavaScript 状态。验证 AUTO 拒绝和 hook 改参的用例使用 AUTO 夹具，allow 对照保持 allow。危险载荷位于恒假分支。
- 保留父级批量理由去重、取消、补丁删除前拒绝及明确人工申请的验证。原 Execute 特有运行时上界和批准复用断言按普通入口语义调整。

## 验证结果

修改前白名单测试检出额外 Execute 审查。当前实现及测试经主代理和独立审计员实际验证：

| 检查 | 工作目录 | 结果 |
| --- | --- | --- |
| `bun test --timeout 30000 test/permission/execute.test.ts test/permission/next.test.ts test/permission/auto.test.ts test/permission/precheck.test.ts test/agent/agent.test.ts` | `packages/opencode` | 340 通过，0 失败，1225 次断言 |
| `bun test --timeout 30000 test/session/execute.test.ts` | `packages/opencode` | 83 通过，0 失败，924 次断言 |
| `bun typecheck` | `packages/opencode` | 通过 |
| `bun script/guard/check.ts . --files "packages/opencode/src/permission/index.ts,packages/opencode/test/permission/execute.test.ts,packages/opencode/test/session/execute.test.ts"` | 仓库根目录 | 三个文件，0 错误、0 提示 |
| `bun script/guard/check.ts . --staged --message .git/COMMIT_EDITMSG` | 仓库根目录 | 三个文件，0 错误、0 提示 |
| 相对基线的 `git diff --check` | 仓库根目录 | 通过 |

提交钩子曾检出会话测试的新增行平均长度超限。仅展开测试表达式换行后，完整会话测试、类型检查和实际暂存区 Guard 再次通过；同一审计 Task 已复核格式差异。生产 hunk 未变。

验证范围为 Windows、本地临时实例和测试 Reviewer；全仓测试与在线模型未覆盖。交付范围仅为指定生产 hunk、两份测试和本计划。

## 合并审计

Task：`ses_d60dca787ffeQKvuj2pSoCO5tE`。只创建这一个 Task，继续在其中核验验证证据和提交钩子要求的测试格式调整。最终结论为 `No blocking findings.`，`APPROVE`，无 Follow-up。

以下为最终放行结论原文。计划指纹对应追加本记录之前的版本；本次重写仅整理已获批准的方案、实际检查和审计结果。

## Release verdict

**APPROVE**

本结论仅批准相对基线 `5cec034f00389a0b6bbeff3e7059e2312c013f17` 的四个任务文件，当前暂存区版本为：

| 文件 | Git blob 指纹 |
|---|---|
| `packages/opencode/src/permission/index.ts` | `5c4293d03ad8` |
| `packages/opencode/test/permission/execute.test.ts` | `d6d2f6e253f7` |
| `packages/opencode/test/session/execute.test.ts` | `162d9751cf5c` |
| `docs/plans/execute-child-permission-routing.md` | `a25fdf2f7525` |

验证范围继续为 Windows、本地临时实例和测试 Reviewer；全仓测试及在线模型未覆盖。
