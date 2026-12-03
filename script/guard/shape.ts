// 代码形状度量：把“防御性编程 / 分支膨胀 / 降级路径 / 阻塞调用”变成可计数的数字。
// 函数身份进入棘轮；文件汇总只用于报告。
import type { Node } from "typescript"
import { ts } from "./lib"
import { identify, functionIdentity, isFunction, type Finding } from "./identity"

export const LIMITS = { cc: 10, depth: 3 }

export type Shape = {
  "cc-excess": number
  "depth-excess": number
  "sync-blocking": number
  "await-in-loop": number
  "poll-loop": number
}

const SYNC_BLOCKING =
  /^(readFileSync|writeFileSync|appendFileSync|existsSync|statSync|lstatSync|readdirSync|mkdirSync|rmSync|copyFileSync|renameSync|execSync|execFileSync|spawnSync|realpathSync|accessSync)$/

export function measure(text: string, fileName: string) {
  const sf = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const s: Shape = { "cc-excess": 0, "depth-excess": 0, "sync-blocking": 0, "await-in-loop": 0, "poll-loop": 0 }
  const lines: Record<string, number[]> = {}
  const findings: Finding[] = []
  const names = new Map<string, number>()
  const at = (rule: keyof Shape, n: Node) => {
    const hit = identify(n)
    ;(lines[rule] ??= []).push(hit.line)
    findings.push({ ...hit, rule, file: fileName, value: 1 })
  }

  const isLoop = (n: Node) =>
    ts.isForStatement(n) ||
    ts.isForOfStatement(n) ||
    ts.isForInStatement(n) ||
    ts.isWhileStatement(n) ||
    ts.isDoStatement(n)
  const isNest = (n: Node) =>
    isLoop(n) || ts.isIfStatement(n) || ts.isTryStatement(n) || ts.isSwitchStatement(n) || ts.isCatchClause(n)

  function fn(root: Node, owner = "") {
    const identity = functionIdentity(root, owner, names)
    let cc = 1
    let maxDepth = 0
    const walk = (n: Node, depth: number, loop: boolean) => {
      if (n !== root && isFunction(n)) return fn(n, identity)
      if (
        ts.isIfStatement(n) ||
        ts.isConditionalExpression(n) ||
        ts.isCaseClause(n) ||
        ts.isCatchClause(n) ||
        isLoop(n)
      )
        cc++
      if (
        ts.isBinaryExpression(n) &&
        [
          ts.SyntaxKind.AmpersandAmpersandToken,
          ts.SyntaxKind.BarBarToken,
          ts.SyntaxKind.QuestionQuestionToken,
        ].includes(n.operatorToken.kind)
      )
        cc++
      if (
        (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isCallExpression(n)) &&
        n.questionDotToken
      ) {
        cc++
      }
      if (ts.isCallExpression(n)) {
        const callee = n.expression.getText(sf)
        const name = ts.isPropertyAccessExpression(n.expression)
          ? n.expression.name.text
          : ts.isIdentifier(n.expression)
            ? n.expression.text
            : ""
        if (SYNC_BLOCKING.test(name) || callee === "Bun.spawnSync" || callee === "Atomics.wait") {
          s["sync-blocking"]++
          at("sync-blocking", n)
        }
      }
      if (ts.isAwaitExpression(n) && loop) {
        s["await-in-loop"]++
        at("await-in-loop", n)
        if (/\b(sleep|setTimeout|Bun\.sleep)\b/.test(n.expression.getText(sf))) {
          s["poll-loop"]++
          at("poll-loop", n)
        }
      }
      if (ts.isYieldExpression(n) && loop && n.expression && /Effect\.sleep\(/.test(n.expression.getText(sf))) {
        s["poll-loop"]++
        at("poll-loop", n)
      }
      const d = isNest(n) ? depth + 1 : depth
      if (d > maxDepth) maxDepth = d
      ts.forEachChild(n, (c) => walk(c, d, loop || isLoop(n)))
    }
    ts.forEachChild(root, (c) => walk(c, 0, false))
    const line = root === sf ? 1 : sf.getLineAndCharacterOfPosition(root.getStart(sf)).line + 1
    if (cc > LIMITS.cc) {
      s["cc-excess"] += cc - LIMITS.cc
      ;(lines["cc-excess"] ??= []).push(line)
      findings.push({
        rule: "cc-excess",
        file: fileName,
        line,
        identity,
        value: cc - LIMITS.cc,
      })
    }
    if (maxDepth > LIMITS.depth) {
      s["depth-excess"] += maxDepth - LIMITS.depth
      ;(lines["depth-excess"] ??= []).push(line)
      findings.push({
        rule: "depth-excess",
        file: fileName,
        line,
        identity,
        value: maxDepth - LIMITS.depth,
      })
    }
  }

  fn(sf)
  return { counts: s, lines, findings }
}
