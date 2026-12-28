import type { Node, SourceFile, Symbol, Type, TypeChecker } from "typescript"
import { ts } from "../analysis/source"
import { identify, type Finding } from "../core/identity"
import { VALIDATION_SCOPE } from "../core/policy"

export function semantic(checker: TypeChecker, source: SourceFile, file: string) {
  const findings: (Finding & { message: string })[] = []
  const report = (node: Node, what: string, type: Type, rule = "unneeded-guards") => {
    const hit = identify(node)
    findings.push({
      ...hit,
      file,
      rule,
      value: 1,
      message: `${file}:${hit.line}  ${what}  类型为 ${checker.typeToString(type)}`,
    })
  }
  const definite = (node: Node) => !indexLike(checker, node) && !uncertain(checker.getTypeAtLocation(node))
  const validation = (node: Node, value: Node) => {
    while (ts.isParenthesizedExpression(value)) value = value.expression
    if (checker.getSymbolAtLocation(value)?.declarations?.some((declaration) => ts.isCatchClause(declaration.parent)))
      return
    const type = checker.getTypeAtLocation(value)
    if (VALIDATION_SCOPE.test(file) && parts(type).some((part) => !!(part.flags & ts.TypeFlags.Unknown)))
      report(node, "unknown 解码归边界", type, "boundary-only-validation")
  }
  const visit = (node: Node) => {
    if (ts.isBlock(node)) {
      const excluded = new Set<string>()
      for (const statement of node.statements) {
        if (ts.isReturnStatement(statement) || ts.isThrowStatement(statement)) break
        if (ts.isIfStatement(statement) && stable(checker, statement.expression)) {
          const identity = identify(statement.expression).identity
          const known = excluded.has(identity)
          if (known)
            report(
              statement.expression,
              "重复排除同一条件",
              checker.getTypeAtLocation(statement.expression),
              "no-impossible-branch",
            )
          if (!statement.elseStatement && (known || exits(statement.thenStatement))) {
            excluded.add(identity)
            continue
          }
        }
        if (
          ts.isVariableStatement(statement) &&
          statement.declarationList.declarations.every(
            (declaration) =>
              stable(checker, declaration.name) &&
              (!declaration.initializer || stable(checker, declaration.initializer)),
          )
        )
          continue
        excluded.clear()
      }
    }
    if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) {
      const cond = ts.isIfStatement(node) ? node.expression : node.condition
      if (cond.kind !== ts.SyntaxKind.TrueKeyword && cond.kind !== ts.SyntaxKind.FalseKeyword && definite(cond)) {
        const type = checker.getTypeAtLocation(cond)
        if (type.flags & ts.TypeFlags.BooleanLiteral) report(cond, "条件恒为定值", type)
      }
    }
    if (ts.isTypeOfExpression(node)) validation(node, node.expression)
    if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) validation(node, node.expression)
    if (
      (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node) || ts.isCallExpression(node)) &&
      node.questionDotToken
    ) {
      const type = checker.getTypeAtLocation(node.expression)
      if (definite(node.expression) && !nullable(type)) report(node, "?.", type)
    }
    if (ts.isBinaryExpression(node)) {
      if (node.operatorToken.kind === ts.SyntaxKind.InKeyword) validation(node, node.right)
      if (
        [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind) &&
        (ts.isLiteralExpression(node.right) ||
          [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.right.kind))
      ) {
        const field = configField(checker, node.left)
        if (
          field &&
          field.flags & ts.SymbolFlags.Optional &&
          field.declarations?.some(
            (declaration) =>
              declaration.getSourceFile() !== source &&
              /[/\\](config|schema)([/\\]|\.ts$)/.test(declaration.getSourceFile().fileName),
          )
        )
          report(node, "配置默认值归声明所有者", checker.getTypeAtLocation(node.left), "normalization-owner-only")
      }
      if (node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken) {
        const type = checker.getTypeAtLocation(node.left)
        if (definite(node.left) && !nullable(type)) report(node, "??", type)
      }
      if (/^[!=]==?$/.test(node.operatorToken.getText(source))) {
        const probe = nullish(checker, node.right) ? node.left : nullish(checker, node.left) ? node.right : undefined
        if (probe && definite(probe) && !nullable(checker.getTypeAtLocation(probe)))
          report(node, node.getText(source), checker.getTypeAtLocation(probe))
        const litSide =
          ts.isStringLiteralLike(node.right) || ts.isNumericLiteral(node.right)
            ? node.right
            : ts.isStringLiteralLike(node.left) || ts.isNumericLiteral(node.left)
              ? node.left
              : undefined
        const valSide = litSide === node.right ? node.left : litSide === node.left ? node.right : undefined
        if (
          litSide &&
          valSide &&
          !ts.isTypeOfExpression(valSide) &&
          !ts.isStringLiteralLike(valSide) &&
          !ts.isNumericLiteral(valSide) &&
          definite(valSide)
        ) {
          const type = checker.getTypeAtLocation(valSide)
          const unionParts = parts(type)
          if (unionParts.length > 0 && unionParts.every((p) => p.isStringLiteral() || p.isNumberLiteral())) {
            const target = ts.isNumericLiteral(litSide) ? Number(litSide.text) : litSide.text
            const values = unionParts.map((p) => (p.isStringLiteral() || p.isNumberLiteral() ? p.value : undefined))
            if (!values.includes(target) || (values.length === 1 && values[0] === target))
              report(node, node.getText(source), type)
          }
        }
        const operand = ts.isTypeOfExpression(node.left)
          ? node.left
          : ts.isTypeOfExpression(node.right)
            ? node.right
            : undefined
        const literal = operand === node.left ? node.right : node.left
        if (operand && ts.isStringLiteralLike(literal) && definite(operand.expression)) {
          const type = checker.getTypeAtLocation(operand.expression)
          const kinds = parts(type).map((part) =>
            part.flags & ts.TypeFlags.StringLike
              ? "string"
              : part.flags & ts.TypeFlags.NumberLike
                ? "number"
                : part.flags & ts.TypeFlags.BooleanLike
                  ? "boolean"
                  : part.flags & ts.TypeFlags.BigIntLike
                    ? "bigint"
                    : part.flags & ts.TypeFlags.ESSymbolLike
                      ? "symbol"
                      : undefined,
          )
          if (kinds[0] && kinds.every((kind) => kind === kinds[0])) report(node, "typeof", type)
        }
      }
      if (
        node.operatorToken.kind === ts.SyntaxKind.InKeyword &&
        ts.isStringLiteralLike(node.left) &&
        definite(node.right)
      ) {
        const type = checker.getTypeAtLocation(node.right)
        const key = node.left.text
        if (
          !nullable(type) &&
          parts(type).every((part) => {
            const property = part.getProperty(key)
            return property && !(property.flags & ts.SymbolFlags.Optional)
          })
        )
          report(node, "in", type)
      }
    }
    if (ts.isCallExpression(node)) {
      const name = builtin(checker, node.expression)
      const receiver =
        ts.isPropertyAccessExpression(node.expression) && /^(match|matchAll)$/.test(node.expression.name.text)
          ? node.expression.expression
          : undefined
      const numeric =
        name === "Number"
          ? node.arguments[0]
          : ts.isPropertyAccessExpression(node.expression) &&
              node.expression.name.text === "map" &&
              node.arguments[0] &&
              builtin(checker, node.arguments[0]) === "Number"
            ? node.expression.expression
            : undefined
      if (
        (name === "JSON.parse" && node.arguments[0] && textOrigin(checker, node.arguments[0], source) === "json") ||
        (numeric && formattedSplit(checker, numeric, source)) ||
        (receiver && textOrigin(checker, receiver, source) === "template")
      )
        report(node, "内部格式化结果回流", checker.getTypeAtLocation(node), "no-presentation-roundtrip")
      const signature = checker.getResolvedSignature(node)
      const predicate = signature && checker.getTypePredicateOfSignature(signature)
      if (
        predicate &&
        (predicate.kind === ts.TypePredicateKind.Identifier ||
          predicate.kind === ts.TypePredicateKind.AssertsIdentifier)
      ) {
        const argument = node.arguments[predicate.parameterIndex]
        if (argument) validation(node, argument)
      } else if (signature?.declaration && schemaDecoder(signature.declaration)) {
        for (const argument of node.arguments) validation(node, argument)
      }
    }
    if (ts.isCallExpression(node) && node.arguments.length === 1 && definite(node.arguments[0])) {
      const type = checker.getTypeAtLocation(node.arguments[0])
      const name = builtin(checker, node.expression)
      if (
        (name === "String" && parts(type).every((part) => !!(part.flags & ts.TypeFlags.StringLike))) ||
        (name === "Number" && parts(type).every((part) => !!(part.flags & ts.TypeFlags.NumberLike))) ||
        (name === "Array.isArray" &&
          parts(type).every((part) => checker.isArrayType(part) || checker.isTupleType(part)))
      )
        report(node, name, type)
    }
    if ((ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) && definite(node.expression)) {
      const type = checker.getTypeAtLocation(node.expression)
      if (node.type.getText(source) !== "const" && type === checker.getTypeFromTypeNode(node.type))
        report(node, "as", type)
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return findings
}

const parts = (type: Type) => (type.isUnion() ? type.types : [type])
const uncertain = (type: Type) =>
  parts(type).some(
    (part) =>
      !!(part.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.TypeParameter | ts.TypeFlags.Never)),
  )
const nullable = (type: Type) =>
  parts(type).some((part) => !!(part.flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void)))
const nullish = (checker: TypeChecker, node: Node) =>
  node.kind === ts.SyntaxKind.NullKeyword ||
  (ts.isIdentifier(node) &&
    node.text === "undefined" &&
    !!(checker.getTypeAtLocation(node).flags & ts.TypeFlags.Undefined))

function exits(node: Node): boolean {
  if (ts.isReturnStatement(node) || ts.isThrowStatement(node)) return true
  return ts.isBlock(node) && node.statements.length > 0 && exits(node.statements[node.statements.length - 1])
}

function stable(checker: TypeChecker, node: Node): boolean {
  if (ts.isObjectBindingPattern(node) || ts.isArrayBindingPattern(node))
    return node.elements.every((element) => ts.isOmittedExpression(element) || stable(checker, element))
  if (ts.isBindingElement(node))
    return (
      stable(checker, node.name) &&
      (!node.initializer || stable(checker, node.initializer)) &&
      (!node.propertyName ||
        !ts.isComputedPropertyName(node.propertyName) ||
        stable(checker, node.propertyName.expression))
    )
  if (
    ts.isIdentifier(node) ||
    ts.isLiteralExpression(node) ||
    [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)
  )
    return true
  if (ts.isParenthesizedExpression(node) || ts.isTypeOfExpression(node)) return stable(checker, node.expression)
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken)
    return stable(checker, node.operand)
  if (ts.isPropertyAccessExpression(node))
    return (
      stable(checker, node.expression) &&
      !(checker.getSymbolAtLocation(node.name)?.declarations ?? []).some(ts.isGetAccessor)
    )
  if (ts.isElementAccessExpression(node))
    return stable(checker, node.expression) && stable(checker, node.argumentExpression)
  if (ts.isBinaryExpression(node))
    return (
      !(
        node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
        node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
      ) &&
      stable(checker, node.left) &&
      stable(checker, node.right)
    )
  return false
}

function formattedSplit(checker: TypeChecker, node: Node, source: SourceFile, seen = new Set<Node>()): boolean {
  if (seen.has(node)) return false
  seen.add(node)
  if (ts.isElementAccessExpression(node) || ts.isParenthesizedExpression(node))
    return formattedSplit(checker, node.expression, source, seen)
  if (ts.isIdentifier(node)) {
    const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
    if (
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      ts.isVariableDeclarationList(declaration.parent) &&
      declaration.parent.flags & ts.NodeFlags.Const
    )
      return formattedSplit(checker, declaration.initializer, source, seen)
  }
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.name.text === "split" &&
    textOrigin(checker, node.expression.expression, source) === "template"
  )
}

function textOrigin(
  checker: TypeChecker,
  node: Node,
  source: SourceFile,
  seen = new Set<Node>(),
): "template" | "json" | undefined {
  if (seen.has(node)) return
  const visited = new Set(seen).add(node)
  if (ts.isTemplateExpression(node)) return "template"
  if (ts.isParenthesizedExpression(node)) return textOrigin(checker, node.expression, source, visited)
  if (ts.isIdentifier(node)) {
    const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
    if (
      declaration &&
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      ts.isVariableDeclarationList(declaration.parent) &&
      declaration.parent.flags & ts.NodeFlags.Const
    )
      return textOrigin(checker, declaration.initializer, source, visited)
  }
  if (!ts.isCallExpression(node)) return
  if (builtin(checker, node.expression) === "JSON.stringify") return "json"
  const declaration = checker.getResolvedSignature(node)?.declaration
  if (
    !declaration ||
    !(
      ts.isFunctionDeclaration(declaration) ||
      ts.isFunctionExpression(declaration) ||
      ts.isArrowFunction(declaration) ||
      ts.isMethodDeclaration(declaration)
    ) ||
    !declaration.body
  )
    return
  if (
    declaration.getSourceFile().fileName.replaceAll("\\", "/").split("/src/")[0] !==
    source.fileName.replaceAll("\\", "/").split("/src/")[0]
  )
    return
  const returns: Node[] = []
  const collect = (child: Node) => {
    if (ts.isFunctionLike(child)) return
    if (ts.isReturnStatement(child) && child.expression && !nullish(checker, child.expression))
      returns.push(child.expression)
    ts.forEachChild(child, collect)
  }
  if (ts.isBlock(declaration.body)) collect(declaration.body)
  else returns.push(declaration.body)
  const origins = returns.map((value) => textOrigin(checker, value, source, visited))
  return origins[0] && origins.every((origin) => origin === origins[0]) ? origins[0] : undefined
}

function schemaDecoder(node: Node): boolean {
  if (!/[/\\]effect[/\\]/.test(node.getSourceFile().fileName)) return false
  if (
    (ts.isVariableDeclaration(node) ||
      ts.isPropertySignature(node) ||
      ts.isMethodSignature(node) ||
      ts.isFunctionDeclaration(node)) &&
    node.name
  )
    return /^(decode|is$)/.test(node.name.getText())
  return !!node.parent && schemaDecoder(node.parent)
}

function configField(checker: TypeChecker, node: Node, seen = new Set<Node>()): Symbol | undefined {
  if (seen.has(node)) return
  seen.add(node)
  const symbol = checker.getSymbolAtLocation(node)
  for (const declaration of symbol?.declarations ?? []) {
    if (ts.isVariableDeclaration(declaration) && declaration.initializer)
      return configField(checker, declaration.initializer, seen)
    if (ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
      const container = declaration.parent.parent
      if (ts.isVariableDeclaration(container) || ts.isParameter(container))
        return checker
          .getTypeAtLocation(container.initializer ?? container.name)
          .getProperty((declaration.propertyName ?? declaration.name).getText())
    }
  }
  return symbol
}

function indexLike(checker: TypeChecker, node: Node, seen = new Set<Node>()): boolean {
  if (seen.has(node)) return false
  seen.add(node)
  if (ts.isParenthesizedExpression(node)) return indexLike(checker, node.expression, seen)
  if (ts.isElementAccessExpression(node)) return true
  if (ts.isPropertyAccessExpression(node)) {
    const owner = checker.getTypeAtLocation(node.expression)
    return !!(owner.getStringIndexType() || owner.getNumberIndexType()) && !owner.getProperty(node.name.text)
  }
  if (ts.isBindingElement(node)) {
    if (node.initializer || node.dotDotDotToken) return false
    const name = node.propertyName ?? node.name
    const literal = ts.isComputedPropertyName(name) ? checker.getTypeAtLocation(name.expression) : undefined
    const key = ts.isArrayBindingPattern(node.parent)
      ? String(node.parent.elements.indexOf(node))
      : literal?.isStringLiteral() || literal?.isNumberLiteral()
        ? String(literal.value)
        : ts.isIdentifier(name) || ts.isStringLiteralLike(name) || ts.isNumericLiteral(name)
          ? name.text
          : undefined
    return parts(checker.getTypeAtLocation(node.parent)).some((owner) => {
      const field = key === undefined ? undefined : owner.getProperty(key)
      return (
        !!(owner.getStringIndexType() || owner.getNumberIndexType()) &&
        (!field || (ts.isArrayBindingPattern(node.parent) && !!(field.flags & ts.SymbolFlags.Optional)))
      )
    })
  }
  if (ts.isIdentifier(node))
    return (checker.getSymbolAtLocation(node)?.declarations ?? []).some((declaration) =>
      ts.isBindingElement(declaration)
        ? indexLike(checker, declaration, seen)
        : ts.isVariableDeclaration(declaration) &&
          !!declaration.initializer &&
          indexLike(checker, declaration.initializer, seen),
    )
  return false
}

function builtin(checker: TypeChecker, node: Node, seen = new Set<Node>()): string | undefined {
  if (seen.has(node)) return
  seen.add(node)
  if (ts.isParenthesizedExpression(node)) return builtin(checker, node.expression, seen)
  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
    const name = ts.isPropertyAccessExpression(node)
      ? node.name.text
      : ts.isStringLiteralLike(node.argumentExpression)
        ? node.argumentExpression.text
        : undefined
    const base = builtin(checker, node.expression, seen)
    if (name && base) return `${base}.${name}`
  }
  const symbol = checker.getSymbolAtLocation(node)
  for (const declaration of symbol?.declarations ?? []) {
    if (/[/\\]lib\.[^/\\]+\.d\.ts$/.test(declaration.getSourceFile().fileName)) return symbol?.getName()
    if (ts.isVariableDeclaration(declaration) && declaration.initializer)
      return builtin(checker, declaration.initializer, seen)
    if (ts.isBindingElement(declaration) && ts.isObjectBindingPattern(declaration.parent)) {
      const container = declaration.parent.parent
      if (ts.isVariableDeclaration(container) && container.initializer) {
        const base = builtin(checker, container.initializer, seen)
        if (base) return `${base}.${(declaration.propertyName ?? declaration.name).getText()}`
      }
    }
  }
}
