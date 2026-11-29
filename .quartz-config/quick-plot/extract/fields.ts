// Vector fields, drawn as arrows. A line is only read as one when it says so,
// with a keyword or with an arrow over the name:
//
//   field (-y, x)                        a keyword: field, vector field or quiver
//   field F(x, y) = (-y, x)              with a name
//   \vec{F}(x, y) = (-y, x)              an arrow over the name: \vec{F}(x, y),
//   \vec{F(x, y)} = …, \vec F = …        \vec{F(x, y)}, \vec F(x, y), or no
//                                        variables; \overrightarrow and \vv too
//
// The components may be written as (P, Q), \langle P, Q \rangle, <P, Q>,
// \begin{pmatrix} P \\ Q \end{pmatrix} (or bmatrix), or with unit vectors:
// -y \hat{x} + x \hat{y}, with \hat{i}, \hat{j}, \hat{k} or x̂, ŷ, ẑ too. Two
// components make a 2D field and three a 3D one, over x, y (and z) unless the
// name gives other variables, as in \vec{F}(u, v).

import { type Node, substitute, variablesOf } from "../math/ast.ts"
import { simplify } from "../math/diff.ts"
import { compile } from "../math/evaluate.ts"
import { splitCondition } from "../parse/condition.ts"
import { stripMathDelimiters } from "../parse/normalize.ts"
import { variableSource } from "../parse/tokenizer.ts"
import { splitStyle } from "../style/style.ts"
import { parseExpression, readVariable, show } from "./expressions.ts"
import { ExtractError, type Field, type PlotSpec, withLine } from "./spec.ts"
import { asTuple, splitTop } from "./text.ts"

const KEYWORD = /^(?:vector\s*field|field|quiver)\s+(?![\s=:])(.+)$/i

// A name, like F, E_0, E_{in} or \phi.
const NAME = String.raw`\\?[A-Za-z]+(?:_(?:\{[A-Za-z0-9]+\}|[A-Za-z0-9]))?`
const ARROW = String.raw`\\(?:vec|overrightarrow|vv)`
const ARGS = String.raw`\(([^()]*)\)`
// \vec{F}(x, y), \vec{F(x, y)}, \vec F(x, y) or \vec{F}.
const VEC_NAME = new RegExp(String.raw`^${ARROW}\s*(?:\{\s*(${NAME})\s*(?:${ARGS})?\s*\}|(${NAME}))\s*(?:${ARGS})?$`)
// F(x, y) or F, after a keyword.
const PLAIN_NAME = new RegExp(String.raw`^(${NAME})\s*(?:${ARGS})?$`)
const STARTS_WITH_ARROW = new RegExp(String.raw`^${ARROW}(?![A-Za-z])`)

/** Whether a statement asks for a vector field: a keyword, or an arrow over the name it defines. */
export function isField(text: string): boolean {
  const t = unwrap(text)
  return KEYWORD.test(t) || (STARTS_WITH_ARROW.test(t) && /=/.test(t))
}

/** Reads a vector field statement (one isField accepts) into spec.fields. */
export function readField(text: string, line: number, spec: PlotSpec) {
  const styled = withLine(line, () => splitStyle(stripMathDelimiters(text)))
  const rest = unwrap(styled.rest)
  const keyword = KEYWORD.exec(rest)
  const body = keyword ? keyword[1].trim() : rest

  // The "=" that ends the name, not one inside it.
  const eq = /^([^=]+?)\s*=(?!=)\s*(.+)$/.exec(body)
  const named = eq ? readName(eq[1].trim(), line) : null
  if (eq && !named) {
    throw new ExtractError(`Can't read "${eq[1].trim()}" as the field's name. Write it like \\vec{F}(x, y) = (-y, x) or field F(x, y) = (-y, x).`, line)
  }
  if (!keyword && !named?.arrow) throw new ExtractError(`Write a vector field as \\vec{F}(x, y) = (-y, x), or start the line with "field".`, line)
  const rhs = eq ? eq[2].trim() : body

  // <P, Q> holds a < and a >, which aren't a condition.
  if (!listed(rhs) && splitCondition(rhs).condition !== null) {
    throw new ExtractError(`A vector field can't have a condition; set where it's drawn with x: and y: instead.`, line)
  }
  const { components, written } = readComponents(rhs, line, spec)

  const variables = named?.variables ?? []
  if (variables.length && variables.length !== components.length) {
    const count = ["", "one", "two", "three"][variables.length] ?? String(variables.length)
    throw new ExtractError(`${named!.label} names ${count} variable${variables.length === 1 ? "" : "s"}, but the field has ${components.length} components. A field over the plane has two, like (-y, x); one in space has three.`, line)
  }
  const field: Field = { components, written, label: named?.label ?? null, variables, line, style: styled.style }
  spec.fields.push(field)
}

/** Strips $…$ round the statement, also when a style follows: $\vec{F} = (y, x)$ [blue]. */
const unwrap = (text: string) => stripMathDelimiters(text.trim().replace(/^(\$+)([^$]+)\1\s*\[[^\]]*\]$/, "$2"))

interface Name {
  /**
   * As shown in the legend: F(x, y). Without the arrow over the F, which
   * page fonts often lack (U+20D7 shows as a box); the legend's key is an arrow.
   */
  label: string
  variables: string[]
  /** Written with \vec or another arrow over it. */
  arrow: boolean
}

function readName(text: string, line: number): Name | null {
  const vec = VEC_NAME.exec(text)
  const plain = vec ? null : PLAIN_NAME.exec(text)
  if (!vec && !plain) return null
  // \vec{F(x, y)} has the variables inside the braces; \vec{F}(x, y) after them.
  const [name, inner, outer] = vec ? [vec[1] ?? vec[3], vec[2], vec[4]] : [plain![1], undefined, plain![2]]
  if (inner !== undefined && outer !== undefined) return null
  const args = inner ?? outer
  const unreadable = `Can't read "${text}" as the field's name. Write it like \\vec{F}(x, y) or F(x, y).`
  const base = show(readVariable(name, unreadable, line))
  const variables = args === undefined ? [] : args.split(",").map((a) => readVariable(a, unreadable, line))
  const shown = base + (variables.length ? `(${variables.map(show).join(", ")})` : "")
  return { label: shown, variables, arrow: !!vec }
}

/** The components, as a tuple, angle brackets, a column matrix, or a sum of unit vectors. */
function readComponents(text: string, line: number, spec: PlotSpec): { components: Node[]; written: Node[] } {
  const parts = listed(text)
  if (parts) {
    if (parts.length !== 2 && parts.length !== 3) throw new ExtractError(shapeMessage(`this one has ${parts.length}`), line)
    const written = parts.map((p) => parseExpression(p, line, spec, false))
    return { components: written, written }
  }
  if (HAT.test(text) || UNICODE_HAT.test(text)) {
    const components = unitVectorComponents(text, line, spec)
    return { components, written: components }
  }
  throw new ExtractError(shapeMessage(`write them like (-y, x), \\langle -y, x \\rangle or -y \\hat{x} + x \\hat{y}`), line)
}

const shapeMessage = (detail: string) => `A vector field has two components, like (-y, x), or three, like (y, -x, 1); ${detail}.`

/** The items of (P, Q), ⟨P, Q⟩, <P, Q> or a pmatrix; null if it's none of these. */
function listed(text: string): string[] | null {
  const t = text.trim()
  const tuple = asTuple(t)
  if (tuple) return tuple
  const angle = /^(?:\\langle|⟨|〈)([\s\S]*)(?:\\rangle|⟩|〉)$/.exec(t) ?? /^<([^<>]*)>$/.exec(t)
  if (angle) return splitTop(angle[1], ",")
  // \left( and \right) round a plain matrix only size the brackets.
  const unwrapped = t.replace(/^\\left\s*[([]\s*/, "").replace(/\s*\\right\s*[)\]]$/, "")
  const matrix = /^\\begin\{([pbBvV]?matrix)\}([\s\S]*)\\end\{\1\}$/.exec(unwrapped)
  if (matrix) return matrix[2].split(/\\\\/).map((row) => row.trim()).filter(Boolean)
  // (P, Q) with more items than a tuple takes, for a clearer message.
  if (t.startsWith("(") && t.endsWith(")")) {
    const items = splitTop(t.slice(1, -1), ",")
    if (items.length > 3) return items
  }
  return null
}

// \hat{x}, \hat x, \hat{\imath}: the unit vectors, by axis.
const HAT = /\\hat\s*(?:\{\s*(\\?[a-zA-Z]+)\s*\}|(\\[a-zA-Z]+|[a-zA-Z]))/
const UNICODE_HAT = /[xyzijk]̂|[ŷẑîĵ]/
const AXES: Record<string, number> = { x: 0, i: 0, "\\imath": 0, y: 1, j: 1, "\\jmath": 1, z: 2, k: 2 }
const PRECOMPOSED: Record<string, string> = { ŷ: "y", ẑ: "z", î: "i", ĵ: "j" }
// Stand-ins for the unit vectors while the sum is parsed: subscripted, so
// they read as single variables no one writes.
const UNITS = ["e_qpx", "e_qpy", "e_qpz"]
const unitSource = (axis: number) => ` (${variableSource(UNITS[axis])}) `

/**
 * -y \hat{x} + x \hat{y} → [-y, x]. Each unit vector becomes a stand-in
 * variable; a component is the sum with its own stand-in 1 and the others 0.
 * The sum must be linear in them, each term one component times one unit vector.
 */
function unitVectorComponents(text: string, line: number, spec: PlotSpec): Node[] {
  const used = new Set<number>()
  const unit = (letter: string) => {
    const axis = AXES[letter]
    if (axis === undefined) throw new ExtractError(`\\hat{${letter.replace(/^\\/, "")}} isn't a unit vector here. Use \\hat{x}, \\hat{y} and \\hat{z}, or \\hat{i}, \\hat{j} and \\hat{k}.`, line)
    used.add(axis)
    return unitSource(axis)
  }
  const replaced = text
    .replace(new RegExp(HAT.source, "g"), (_, braced?: string, bare?: string) => unit(braced ?? bare!))
    .replace(/([xyzijk])̂/g, (_, letter: string) => unit(letter))
    .replace(/[ŷẑîĵ]/g, (ch) => unit(PRECOMPOSED[ch]))
  let sum: Node
  try {
    sum = parseExpression(replaced, line, spec)
  } catch (e) {
    // The caret would point into the stand-ins, so give the message alone.
    if (e instanceof ExtractError) throw new ExtractError(e.message, line)
    throw e
  }
  const dimensions = used.has(2) ? 3 : 2
  const at = (values: number[]): Node => substitute(sum, Object.fromEntries(UNITS.map((u, k) => [u, { kind: "number", value: values[k] ?? 0 } as Node])))
  const components = Array.from({ length: dimensions }, (_, k) => tidy(simplify(at(UNITS.map((_, j) => (j === k ? 1 : 0))))))
  checkLinear(sum, components, spec, line)
  return components
}

/** −(2y) as −2y, for the legend. */
function tidy(node: Node): Node {
  switch (node.kind) {
    case "unary": {
      const arg = tidy(node.arg)
      if (arg.kind === "binary" && arg.op === "*" && arg.left.kind === "number") return { ...arg, left: { kind: "number", value: -arg.left.value } }
      if (arg.kind === "number") return { kind: "number", value: -arg.value }
      return { ...node, arg }
    }
    case "binary":
      return { ...node, left: tidy(node.left), right: tidy(node.right) }
    case "call":
      return { ...node, args: node.args.map(tidy) }
    default:
      return node
  }
}

/** Checks the sum equals Σ component × unit vector at a few points, so x \hat{x} + 1 or x \hat{x}^2 is caught. */
function checkLinear(sum: Node, components: Node[], spec: PlotSpec, line: number) {
  const f = compile(sum)
  const parts = components.map(compile)
  const free = variablesOf(sum).filter((v) => !UNITS.includes(v) && !(v in spec.parameters))
  // Fixed points, so a plot always reads the same way.
  const trials = [
    [0.37, -1.21, 0.83],
    [-0.64, 0.29, 1.47],
    [1.13, 0.71, -0.52],
  ]
  for (const [k, units] of trials.entries()) {
    const scope: Record<string, number> = { ...spec.parameters }
    free.forEach((v, j) => (scope[v] = 0.3 + 0.41 * j + 0.17 * k))
    const expected = parts.reduce((total, part, j) => total + part(scope) * units[j], 0)
    UNITS.forEach((u, j) => (scope[u] = units[j]))
    const actual = f(scope)
    if (!Number.isFinite(actual) || !Number.isFinite(expected)) continue
    if (Math.abs(actual - expected) > 1e-6 * Math.max(1, Math.abs(actual), Math.abs(expected))) {
      throw new ExtractError(`Every term of a vector field needs exactly one unit vector, like -y \\hat{x} + x \\hat{y}.`, line)
    }
  }
}
