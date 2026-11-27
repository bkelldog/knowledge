// One curve y = f(x) as drawn: sampled into pieces, with impulse arrows, dots
// at jumps and at the ends of a condition, or as stems for a discrete signal.

import { LineError } from "../errors.ts"
import type { Series } from "../extract/spec.ts"
import type { Node } from "../math/ast.ts"
import { compile } from "../math/evaluate.ts"
import { placeImpulses, type Split, splitImpulses } from "../math/impulse.ts"
import type { Domain } from "../parse/condition.ts"
import { pretty, prettyDiscrete } from "../parse/pretty.ts"
import { jumpDots } from "../sample/jumps.ts"
import { type Piece, sample } from "../sample/sample.ts"
import type { Curve, Marker } from "../svg2d/types.ts"
import { type Context, curveStyle } from "./context.ts"
import { splitAt } from "./scale.ts"

// Most stems a discrete signal may have.
const MAX_STEMS = 2000

export function seriesCurve(series: Series, index: number, context: Context): Curve {
  const { spec, x } = context
  const label = seriesLabel(series)
  // Draw only where the condition holds and the plot shows.
  const lo = Math.max(x.min, series.domain?.min ?? -Infinity)
  const hi = Math.min(x.max, series.domain?.max ?? Infinity)
  if (!(hi > lo)) throw new LineError(`"${label}" lies outside the plotted range, ${x.min} to ${x.max}.`, series.line)
  const style = curveStyle(spec, index, series.style)
  return series.discrete ? stemCurve(series, label, lo, hi, context, style) : smoothCurve(series, label, lo, hi, context, style)
}

/** The legend entry: label = expression (condition), or a caption like a tangent's. */
export function seriesLabel(series: Series): string {
  if (series.caption) return series.caption
  const expression = series.discrete ? prettyDiscrete(series.written) : pretty(series.written)
  return (series.label ? `${series.label} = ${expression}` : expression) + (series.domain ? ` (${series.domain.text})` : "")
}

/** A discrete signal: a stem at each whole number, where δ[n] is 1 at 0. */
function stemCurve(series: Series, label: string, lo: number, hi: number, { spec, sx, sy }: Context, style: Pick<Curve, "color" | "width" | "dash">): Curve {
  const f = compile(toKronecker(series.node))
  const first = Math.ceil(lo - 1e-9)
  const last = Math.floor(hi + 1e-9)
  if (last - first + 1 > MAX_STEMS) throw new LineError(`A discrete signal can have at most ${MAX_STEMS} stems; narrow the range with "x:".`, series.line)
  const stems = []
  for (let n = first; n <= last; n++) {
    const point = { x: sx.to(n), y: sy.to(f({ ...spec.parameters, [spec.variable]: n })) }
    if (Number.isFinite(point.x) && Number.isFinite(point.y)) stems.push(point)
  }
  if (stems.length === 0) throw new LineError(`"${label}" has no real values for whole numbers between ${lo} and ${hi}.`, series.line)
  return { pieces: [], impulses: [], stems, label, markers: [], ...style }
}

/** A continuous curve: sampled pieces, impulse arrows, and dots at jumps and ends. */
function smoothCurve(series: Series, label: string, lo: number, hi: number, { spec, sx, sy, x }: Context, style: Pick<Curve, "color" | "width" | "dash">): Curve {
  // Impulses are drawn as arrows; the rest of the curve is sampled.
  const split: Split = withLine(series.line, () => splitImpulses(series.node))
  if (spec.yLog && split.impulses.length) throw new LineError("Impulses can't be drawn on a log y-axis.", series.line)
  const impulses = withLine(series.line, () => placeImpulses(split.impulses, spec.variable, spec.parameters, lo, hi)).map((i) => ({ ...i, x: sx.to(i.x) }))

  const f = split.smooth ? compile(split.smooth) : () => NaN
  const scope = { ...spec.parameters }
  // Sampled in axis space, so a log axis gets as much detail per decade.
  const at = (u: number) => {
    scope[spec.variable] = sx.from(u)
    return f(scope)
  }
  const [ulo, uhi] = [sx.to(lo), sx.to(hi)]
  const raw = split.smooth ? sample(at, ulo, uhi) : []
  const pieces = splitAt(raw.map((p) => p.map(([u, y]): [number, number] => [u, sy.to(y)])))
  if (pieces.length === 0 && impulses.length === 0) {
    const what = split.smooth ? (spec.yLog ? "has no positive values" : "has no real values") : "has no impulses"
    throw new LineError(`"${label}" ${what} between ${lo} and ${hi}.`, series.line)
  }

  const domain = series.domain && { ...series.domain, min: sx.to(series.domain.min), max: sx.to(series.domain.max) }
  const dots: Marker[] = raw.length ? [...endpointMarkers(domain, raw, { min: sx.to(x.min), max: sx.to(x.max) }), ...jumpDots(at, raw, ulo, uhi)] : []
  const markers = [...dots, ...series.points.map((p) => ({ x: sx.to(p.x), y: p.y, open: false }))]
    .map((m) => ({ ...m, y: sy.to(m.y) }))
    .filter((m) => Number.isFinite(m.x) && Number.isFinite(m.y))
  return { pieces, impulses, label, markers, ...style }
}

/** Runs `fn`, reporting a plain error as a problem on `line`. */
function withLine<T>(line: number, fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    throw new LineError((e as Error).message, line)
  }
}

/** In a discrete signal, an impulse is δ[n], 1 at n = 0. */
function toKronecker(node: Node): Node {
  switch (node.kind) {
    case "unary":
      return { ...node, arg: toKronecker(node.arg) }
    case "binary":
      return { ...node, left: toKronecker(node.left), right: toKronecker(node.right) }
    case "call":
      return { ...node, name: node.name === "dirac" ? "kronecker" : node.name, args: node.args.map(toKronecker) }
    default:
      return node
  }
}

// A dot where a condition cuts a curve off: filled for ≤ or ≥, hollow for < or >.
function endpointMarkers(d: Domain | null, pieces: Piece[], x: { min: number; max: number }): Marker[] {
  if (!d) return []
  const markers: Marker[] = []
  const tolerance = 1e-9 * (x.max - x.min)
  const first = pieces[0][0]
  const lastPiece = pieces[pieces.length - 1]
  const last = lastPiece[lastPiece.length - 1]
  if (Number.isFinite(d.min) && d.min >= x.min && Math.abs(first[0] - d.min) <= tolerance) {
    markers.push({ x: first[0], y: first[1], open: d.minOpen })
  }
  if (Number.isFinite(d.max) && d.max <= x.max && Math.abs(last[0] - d.max) <= tolerance) {
    markers.push({ x: last[0], y: last[1], open: d.maxOpen })
  }
  return markers
}
