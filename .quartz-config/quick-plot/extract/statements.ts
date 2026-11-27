// One statement: a curve (with an optional label, condition and style), a
// parameter like a = 2, a parametric or polar curve, a 3D parametric curve or
// surface, or an implicit curve like x^2 + y^2 = 1.

import { type Node, variablesOf } from "../math/ast.ts"
import { compile } from "../math/evaluate.ts"
import { type Condition, parseCondition, splitCondition } from "../parse/condition.ts"
import { normalizeMath, stripMathDelimiters } from "../parse/normalize.ts"
import { variableName } from "../parse/tokenizer.ts"
import { splitStyle, type Style } from "../style/style.ts"
import { parseExpression, readVariable, show } from "./expressions.ts"
import { inline } from "./functions.ts"
import { ExtractError, type PlotSpec, type Series, withLine } from "./spec.ts"
import { asTuple } from "./text.ts"

// Names that label a curve rather than being a parameter: y = …, f(x) = ….
const LABEL_NAMES = new Set(["y", "z", "f", "g", "h", "p", "q", "r", "s", "v", "i"])

export const POLAR_ANGLES = ["theta", "phi"]

/** What every kind of statement shares: where it is, and how it's styled and limited. */
interface Context {
  line: number
  spec: PlotSpec
  label: string | null
  condition: Condition[] | null
  style: Style | null
}

export function readStatement(text: string, line: number, spec: PlotSpec) {
  const styled = withLine(line, () => splitStyle(stripMathDelimiters(text)))
  let body = styled.rest
  let label: string | null = null

  // "name: expr" with a name that isn't an option labels the curve.
  const named = /^([a-zA-Z][\w ]*?)\s*:\s*(.+)$/.exec(body)
  if (named) {
    label = named[1]
    body = named[2]
  }

  const split = splitCondition(body)
  const condition = split.condition === null ? null : withLine(line, () => parseCondition(split.condition!, (b) => parseExpression(b, line, spec)))
  const context: Context = { line, spec, label, condition, style: styled.style }

  const eq = /^([^=<>!]+?)\s*=\s*([^=].*)$/.exec(split.expression)
  if (eq) readEquation(eq[1].trim(), eq[2].trim(), context)
  else readExpression(split.expression, context)
}

/** A bare expression: a curve, or a parametric curve in parentheses. */
function readExpression(body: string, context: Context) {
  const tuple = asTuple(body)
  if (tuple) return addPath(tuple, context)
  addCurve(parseExpression(body, context.line, context.spec, false), { discrete: isDiscrete(body, context.style) }, context)
}

/** The left side of "lhs = rhs" read as a label, or null when it's math, as in x^2 + y^2 = 1. */
interface Lhs {
  name: string
  /** Variables in a label like f(x, y); empty for y = …. */
  args: string[]
  /** f(x) = … or x[n] = …, which defines a function other lines can use. */
  call: boolean
  brackets: boolean
  /** |F(s)| = … */
  magnitude: boolean
  /** H(jω) = …: a label written as math, not a function of its arguments. */
  asWritten: boolean
  label: string
}

function readLhs(text: string, line: number): Lhs | null {
  const magnitude = /^\|(.+)\|$/.exec(text)
  const lhs = magnitude ? magnitude[1].trim() : text
  const call = /^([a-zA-Z]+)\s*([([])([^()[\]]*)[)\]]$/.exec(lhs)
  const unreadable = `Can't read "${lhs}" as a name. Write y = …, f(x) = …, z = … or a = 2.`
  const wrap = (label: string) => (magnitude ? `|${label}|` : label)
  if (call) {
    const parts = call[3].split(",")
    if (parts.some((a) => !variableName(normalizeMath(a)))) {
      return { name: "", args: [], call: false, brackets: false, magnitude: !!magnitude, asWritten: true, label: wrap(lhs) }
    }
    const args = parts.map((a) => readVariable(a, unreadable, line))
    const brackets = call[2] === "["
    const label = `${call[1]}${brackets ? "[" : "("}${args.map(show).join(", ")}${brackets ? "]" : ")"}`
    return { name: call[1], args, call: true, brackets, magnitude: !!magnitude, asWritten: false, label: wrap(label) }
  }
  const name = variableName(normalizeMath(lhs))
  return name ? { name, args: [], call: false, brackets: false, magnitude: !!magnitude, asWritten: false, label: wrap(show(name)) } : null
}

/** "lhs = rhs": a labelled curve, a function, a parameter, a polar curve or an implicit curve. */
function readEquation(lhsText: string, rhs: string, context: Context) {
  const { line, spec } = context
  const lhs = readLhs(lhsText, line)
  if (!lhs) return addImplicit(lhsText, rhs, context)
  context.label = lhs.label

  const tuple = asTuple(rhs)
  if (tuple) return addPath(tuple, context)

  // A function keeps its body as written, so calls in it are filled in when it's used.
  const written = parseExpression(rhs, line, spec, false)
  const rhsVariables = variablesOf(written)
  // y = y^2 + x and x = y^2 are equations in x and y, not curves y(x).
  if (!lhs.call && !lhs.magnitude && (rhsVariables.includes(lhs.name) || (lhs.name === "x" && rhsVariables.includes("y")))) {
    return addImplicit(lhsText, rhs, context)
  }
  // r = 1 + cos θ is a polar curve.
  const polarArgs = lhs.args.length === 0 || (lhs.args.length === 1 && POLAR_ANGLES.includes(lhs.args[0]))
  if (lhs.name === "r" && !lhs.magnitude && polarArgs && rhsVariables.some((v) => POLAR_ANGLES.includes(v))) {
    spec.paths.push({ x: written, y: written, written: [written], polar: true, label: context.label, line, condition: context.condition, parameter: "", domain: { min: 0, max: 2 * Math.PI, text: null }, style: context.style })
    return
  }
  if (lhs.call && spec.functions[lhs.name]?.line === line) spec.functions[lhs.name] = { params: lhs.args, body: written, line }

  const node = inline(written, spec, line)
  // A parameter's value may use earlier parameters and functions: a = 2; b = 3a; c = f(2).
  const isParameter = !lhs.call && !lhs.magnitude && !lhs.asWritten && !LABEL_NAMES.has(lhs.name) && variablesOf(node).every((v) => v in spec.parameters)
  if (isParameter) return addParameter(lhs.name, node, context)

  // H(s) = …, with a capital letter, is a transfer function over the s-plane.
  const splane = lhs.call && lhs.args.length === 1 && lhs.args[0] === "s" && /^[A-Z]/.test(lhs.name)
  addCurve(written, { discrete: lhs.brackets || isDiscrete(rhs, context.style), args: lhs.args, splane }, context, node)
}

function addParameter(name: string, node: Node, { line, spec, condition, style }: Context) {
  if (condition) throw new ExtractError(`${show(name)} is a parameter, so it can't have a condition.`, line)
  if (style) throw new ExtractError(`${show(name)} is a parameter, so it can't have a style.`, line)
  spec.parameters[name] = withLine(line, () => compile(node)(spec.parameters))
}

function addCurve(written: Node, kind: { discrete: boolean; args?: string[]; splane?: boolean }, context: Context, node = inline(written, context.spec, context.line)) {
  const series: Series = {
    node,
    written,
    label: context.label,
    line: context.line,
    condition: context.condition,
    domain: null,
    domain2: null,
    arguments: kind.args ?? [],
    style: context.style,
    discrete: kind.discrete,
    caption: null,
    points: [],
    splane: kind.splane ?? false,
    transfer: null,
  }
  context.spec.series.push(series)
}

// Square brackets after a name, as in u[n], mark a discrete-time signal.
const isDiscrete = (text: string, style: Style | null) => !!style?.stem || /[a-zA-Z]\s*\[[^\]]*\]/.test(text)

/** (x(t), y(t)) in 2D, or (x, y, z) in 3D. */
function addPath(tuple: string[], { line, spec, label, condition, style }: Context) {
  const written = tuple.map((p) => parseExpression(p, line, spec, false))
  if (written.length === 3) {
    spec.paths3d.push({ coords: written, written, label, line, condition, parameters: [], domains: [], style })
    return
  }
  spec.paths.push({ x: written[0], y: written[1], written, polar: false, label, line, condition, parameter: "", domain: { min: 0, max: 2 * Math.PI, text: null }, style })
}

/** lhs = rhs as an equation in x and y: the curve where lhs − rhs is 0. */
function addImplicit(lhs: string, rhs: string, { line, spec, label, condition, style }: Context) {
  if (condition) throw new ExtractError("An equation like x^2 + y^2 = 1 can't have a condition; set the axes with x: and y: instead.", line)
  const written = [lhs, rhs].map((side) => parseExpression(side, line, spec, false))
  const node: Node = { kind: "binary", op: "-", left: written[0], right: written[1] }
  spec.implicits.push({ node, written, label, line, style })
}
