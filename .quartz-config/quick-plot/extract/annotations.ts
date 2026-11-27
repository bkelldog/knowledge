// Lines that add to a plot rather than drawing a curve: fill, riemann,
// tangent, point, label, vline and hline. Their positions are worked out once
// every parameter is known.

import { type Node, variablesOf } from "../math/ast.ts"
import { compile } from "../math/evaluate.ts"
import { stripMathDelimiters } from "../parse/normalize.ts"
import { pretty } from "../parse/pretty.ts"
import { variableSource } from "../parse/tokenizer.ts"
import { splitStyle, type Style } from "../style/style.ts"
import { parseExpression, show } from "./expressions.ts"
import { inline } from "./functions.ts"
import { ExtractError, type Fill, type Mark, type PlotSpec, type Position, type RiemannMethod, withLine } from "./spec.ts"
import { isInterval, readPoints, splitLabel, splitTop } from "./text.ts"

// fill, point, label, vline, hline, tangent and riemann start a line that
// annotates the plot.
export const ANNOTATION = /^(fill|shade|points?|label|vline|hline|tangent|riemann)\s+(?!=)(.+)$/i

interface PendingMark extends Omit<Mark, "x" | "y"> {
  x: Node | null
  y: Node | null
}

export interface PendingTangent {
  expression: Node
  at: Node
  line: number
  style: Style | null
  text: string | null
}

export interface Pending {
  /** The interval is read once the x-axis variable is known. */
  fills: { fill: Fill; interval: string | null }[]
  /** Coordinates are worked out once every parameter is known. */
  marks: PendingMark[]
  /** Become lines once the x-axis variable is known. */
  tangents: PendingTangent[]
}

interface MarkWords {
  open?: boolean
  position?: Position
  method?: RiemannMethod
  signed?: boolean
}

const MARK_WORDS: Record<string, MarkWords> = {
  open: { open: true },
  hollow: { open: true },
  filled: { open: false },
  above: { position: "above" },
  below: { position: "below" },
  left: { position: "left" },
  right: { position: "right" },
  mid: { method: "mid" },
  midpoint: { method: "mid" },
  trapezoid: { method: "trapezoid" },
  trapezoids: { method: "trapezoid" },
  trap: { method: "trapezoid" },
  signed: { signed: true },
  unsigned: { signed: false },
}

/** What every annotation line shares: where it is, its style, and how to read its math. */
interface Annotating {
  line: number
  pending: Pending
  style: Style | null
  words: MarkWords
  expression: (text: string) => Node
}

export function readAnnotation(keyword: string, text: string, line: number, spec: PlotSpec, pending: Pending) {
  const isFill = keyword === "fill" || keyword === "shade"
  const { rest, style, words } = withLine(line, () => splitMarkStyle(text, isFill || keyword === "riemann"))
  const context: Annotating = { line, pending, style, words, expression: (t) => parseExpression(stripMathDelimiters(t), line, spec, false) }
  if (isFill) readFill(rest, context)
  else if (keyword === "riemann") readRiemann(rest, context)
  else if (keyword === "tangent") readTangent(rest, context)
  else if (keyword === "vline" || keyword === "hline") readLines(keyword, rest, context)
  else readPointList(keyword === "label" ? "label" : "point", rest, context)
}

/** fill f(x) · fill f(x), 0 to 2 · fill sin x, cos x, [0, pi] · fill x^2 for 0 < x < 1 */
function readFill(rest: string, { line, pending, style, words, expression }: Annotating) {
  let body = rest
  let interval: string | null = null
  const condition = /^(.*?)\s+(?:for|where|if|when)\s+(.+)$/i.exec(body)
  if (condition) [body, interval] = [condition[1], condition[2]]
  const parts = splitTop(body, ",")
  if (!interval && parts.length > 1 && isInterval(parts[parts.length - 1])) interval = parts.pop()!
  if (parts.length < 1 || parts.length > 2) {
    throw new ExtractError(`Write the shading as fill f(x), or fill f(x), g(x) to shade between two curves, then the interval, like "fill x^2, 0 to 2".`, line)
  }
  const written = parts.map(expression)
  pending.fills.push({ fill: { upper: written[0], lower: written[1] ?? null, written, domain: null, line, style, signed: words.signed ?? true, riemann: null }, interval })
}

/** riemann f(x), 0 to 2, 8 [mid] */
function readRiemann(rest: string, { line, pending, style, words, expression }: Annotating) {
  const parts = splitTop(rest, ",")
  const n = Number(parts[2]?.replace(/^\s*n\s*=\s*/, ""))
  if (parts.length !== 3 || !isInterval(parts[1])) throw new ExtractError(`Write a Riemann sum as riemann f(x), then the interval, then the number of pieces, like "riemann x^2, 0 to 2, 8".`, line)
  if (!Number.isInteger(n) || n < 1 || n > 1000) throw new ExtractError(`The number of pieces in a Riemann sum must be a whole number from 1 to 1000, not "${parts[2].trim()}".`, line)
  const method = words.method ?? (words.position === "left" || words.position === "right" ? words.position : "left")
  const written = [expression(parts[0])]
  pending.fills.push({ fill: { upper: written[0], lower: null, written, domain: null, line, style, signed: words.signed ?? true, riemann: { n, method } }, interval: parts[1] })
}

/** tangent f(x) at 1 "label" */
function readTangent(rest: string, { line, pending, style, expression }: Annotating) {
  const { body, label } = splitLabel(rest)
  const at = /^(.*?)\s+at\s+(.+)$/i.exec(body)
  if (!at) throw new ExtractError(`Write a tangent line as tangent f(x) at 1.`, line)
  const point = at[2].replace(/^[^=<>!]+?=(?!=)/, "")
  pending.tangents.push({ expression: expression(at[1]), at: expression(point), line, style, text: label })
}

/** vline x = pi "label", x = -pi · hline 1 */
function readLines(kind: "vline" | "hline", rest: string, { line, pending, style, words, expression }: Annotating) {
  for (const part of splitTop(rest, ",")) {
    const { body, label } = splitLabel(part)
    const value = expression(body.replace(/^[^=<>!]+?=(?!=)/, ""))
    pending.marks.push({ line, style, open: false, position: words.position ?? null, kind, x: kind === "vline" ? value : null, y: kind === "hline" ? value : null, text: label })
  }
}

/** point (1, 2) "label", (3, 4) · label (1, 2) "text" */
function readPointList(kind: "point" | "label", rest: string, { line, pending, style, words, expression }: Annotating) {
  for (const p of readPoints(rest, line)) {
    if (kind === "label" && p.text === null) throw new ExtractError(`Give the label its text in quotes, like label (1, 2) "peak".`, line)
    pending.marks.push({ line, style, open: words.open ?? false, position: words.position ?? null, kind, x: expression(p.x), y: expression(p.y), text: p.text })
  }
}

/**
 * Like splitStyle, but also takes the words only marks use: open, above, ….
 * Brackets may hold math only in a fill, as in fill x^2, [0, 1].
 */
function splitMarkStyle(text: string, allowMath: boolean): { rest: string; style: Style | null; words: MarkWords } {
  const t = text.trim()
  const open = t.lastIndexOf("[")
  if (!t.endsWith("]") || open <= 0) return { rest: t, style: null, words: {} }
  const items = t.slice(open + 1, -1).split(",").map((s) => s.trim()).filter(Boolean)
  const words = items.filter((i) => i.toLowerCase() in MARK_WORDS)
  if (words.length === 0) {
    const split = splitStyle(t)
    if (!split.style && !allowMath) throw new Error(`Unknown style "${items[0]}". Use a colour, thin, thick, a width like 3px, dashed or dotted, or for a point open, above, below, left or right.`)
    return { ...split, words: {} }
  }
  const others = items.filter((i) => !words.includes(i))
  const style = others.length ? splitStyle(`x [${others.join(", ")}]`).style : null
  if (others.length && !style) throw new Error(`Unknown style "${others[0]}".`)
  return { rest: t.slice(0, open).trim(), style, words: Object.assign({}, ...words.map((w) => MARK_WORDS[w.toLowerCase()])) }
}

/** Works out a mark's coordinates, which may use parameters and functions. */
export function resolveMark(mark: PendingMark, spec: PlotSpec): Mark {
  return { ...mark, x: mark.x ? numberValue(mark.x, `${mark.kind}'s position`, mark.line, spec) : NaN, y: mark.y ? numberValue(mark.y, `${mark.kind}'s position`, mark.line, spec) : NaN }
}

/** Works out an expression that must be a number, like a point's coordinate. */
export function numberValue(node: Node, what: string, line: number, spec: PlotSpec): number {
  const n = inline(node, spec, line)
  const free = variablesOf(n).filter((v) => !(v in spec.parameters))
  if (free.length) throw new ExtractError(`A ${what} has to be a number, but ${show(free[0])} has no value. Give it one, like "${variableSource(free[0])} = 2".`, line)
  const v = withLine(line, () => compile(n)(spec.parameters))
  if (!Number.isFinite(v)) throw new ExtractError(`The ${what}, ${pretty(node)}, isn't a real number.`, line)
  return v
}
