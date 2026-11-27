// Shading: the area under a curve or between two, split by sign so area
// below the x-axis gets its own colour, and Riemann sums as rectangles.

import { LineError } from "../errors.ts"
import type { Fill, PlotSpec } from "../extract/spec.ts"
import type { Node } from "../math/ast.ts"
import { compile } from "../math/evaluate.ts"
import { themeColors } from "../style/color.ts"
import type { Area } from "../svg2d/types.ts"
import { fillColor, negativeColor } from "./palette.ts"
import type { Scale } from "./scale.ts"

const FILL_SAMPLES = 600

/**
 * The shaded areas for a fill: its edges sampled as runs of [x, top, bottom],
 * broken where either is undefined. Area below the x-axis gets a second
 * colour when the fill is signed, and a Riemann sum is a run per rectangle.
 */
export function shade(fill: Fill, spec: PlotSpec, x: { min: number; max: number }, sx: Scale, sy: Scale): Area[] {
  const color = themeColors(fill.style?.color ?? fillColor(fill, spec), spec.exactColors)
  const scope = { ...spec.parameters }
  const edge = (node: Node) => {
    const f = compile(node)
    return (v: number) => {
      scope[spec.variable] = v
      return f(scope)
    }
  }
  const top = edge(fill.upper)
  const bottom = fill.lower ? edge(fill.lower) : null
  // The x-axis, or the bottom of a log y-axis, which has no 0.
  const base = spec.yLog ? -Infinity : 0
  const valid = (y: number) => Number.isFinite(y) || y === -Infinity
  const empty = () => new LineError(`The shading has no real values between ${fill.domain?.min ?? x.min} and ${fill.domain?.max ?? x.max}.`, fill.line)

  let runs: Area["runs"] = []
  if (fill.riemann) {
    const { n, method } = fill.riemann
    const { min: lo, max: hi } = fill.domain!
    const width = (hi - lo) / n
    for (let k = 0; k < n; k++) {
      const [a, b] = [lo + k * width, lo + (k + 1) * width]
      const heights = method === "left" ? [top(a), top(a)] : method === "right" ? [top(b), top(b)] : method === "mid" ? Array(2).fill(top((a + b) / 2)) : [top(a), top(b)]
      const run: Area["runs"][number] = [[sx.to(a), sy.to(heights[0]), base], [sx.to(b), sy.to(heights[1]), base]]
      if (run.every(([u, t]) => Number.isFinite(u) && Number.isFinite(t))) runs.push(run)
    }
  } else {
    const lo = Math.max(x.min, fill.domain?.min ?? -Infinity)
    const hi = Math.min(x.max, fill.domain?.max ?? Infinity)
    if (!(hi > lo)) throw empty()
    const [ulo, uhi] = [sx.to(lo), sx.to(hi)]
    let run: Area["runs"][number] = []
    for (let i = 0; i <= FILL_SAMPLES; i++) {
      const u = ulo + ((uhi - ulo) * i) / FILL_SAMPLES
      const v = sx.from(u)
      const point: [number, number, number] = [u, sy.to(top(v)), bottom ? sy.to(bottom(v)) : base]
      if (Number.isFinite(point[1]) && valid(point[2])) run.push(point)
      else if (run.length) runs.push(run.splice(0))
    }
    if (run.length) runs.push(run)
    runs = runs.filter((r) => r.length > 1)
  }
  if (runs.length === 0) throw empty()

  const outline = !!fill.riemann
  if (fill.lower || !fill.signed || spec.yLog) return [{ runs, color, outline }]
  // Signed: what's above the axis in the fill's colour, what's below in another.
  const below = themeColors(negativeColor(fill.style?.color ?? fillColor(fill, spec)), spec.exactColors)
  const part = (pick: (y: number) => number) =>
    fill.riemann
      ? runs.filter((r) => Math.sign(pick(r[0][1] + r[1][1])) !== 0)
      : runs.map((r) => r.map(([u, y, b]): [number, number, number] => [u, pick(y), b]))
  const positive = part((y) => Math.max(y, 0))
  const negative = part((y) => Math.min(y, 0))
  const hasArea = (rs: Area["runs"]) => rs.some((r) => r.some(([, y]) => y !== 0))
  return [
    ...(hasArea(positive) ? [{ runs: positive, color, outline }] : []),
    ...(hasArea(negative) ? [{ runs: negative, color: below, outline }] : []),
  ]
}
