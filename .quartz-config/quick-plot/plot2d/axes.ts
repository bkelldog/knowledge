// Choosing a 2D plot's axes: the x range before anything is sampled, and the
// y range from everything drawn. Shapes drawn alone (parametric curves and
// equations) get axes that fit them, a unit as long across as up. A vector
// field covers the whole plot, so it gets the same range up as across.

import type { PlotSpec, Range } from "../extract/spec.ts"
import type { Annotation, Area, Curve } from "../svg2d/types.ts"
import { autoRange, DEFAULT_LOG_X, DEFAULT_X, defaultRange, equalAspect, fit, takeIn, widen } from "./ranges.ts"
import type { Scale } from "./scale.ts"

/** Where parametric curves and equations reach, in values. */
export interface Shapes {
  xs: number[]
  ys: number[]
}

/** Only parametric curves and equations: nothing that's a function of x. */
const onlyShapes = (spec: PlotSpec, shapes: Shapes) => spec.series.length === 0 && spec.fills.length === 0 && shapes.xs.length > 0

/** The x range in values, before curves are sampled. */
export function xRange(spec: PlotSpec, shapes: Shapes): { min: number; max: number; piTicks: boolean } {
  if (spec.x) return spec.x
  if (spec.xLog) return DEFAULT_LOG_X
  if (spec.fields.length && spec.series.length === 0 && spec.fills.length === 0) return takeIn(DEFAULT_X, shapes.xs)
  if (onlyShapes(spec, shapes)) return fit(shapes.xs)
  if (spec.series.length === 0 && spec.fills.length === 0) return DEFAULT_X
  return takeIn(defaultRange(spec.series.map((s) => s.domain)), shapes.xs)
}

/** Both axes in axis space, the y range fitted to what's drawn. */
export function axisRanges(
  spec: PlotSpec,
  x: { min: number; max: number; piTicks: boolean },
  { sx, sy }: { sx: Scale; sy: Scale },
  drawn: { curves: Curve[]; areas: Area[]; annotations: Annotation[] },
  shapes: Shapes,
): [Range, Range] {
  const xAxis: Range = { min: sx.to(x.min), max: sx.to(x.max), piTicks: x.piTicks && !spec.xLog, log: spec.xLog }
  if (spec.y) return [xAxis, { min: sy.to(spec.y.min), max: sy.to(spec.y.max), piTicks: spec.y.piTicks && !spec.yLog, log: spec.yLog }]
  // A field's arrows are drawn wherever the plot shows, so up is like across:
  // the same range, and without an x: line, a unit as long both ways.
  if (spec.fields.length) {
    const yAxis: Range = { ...takeIn(xAxis, shapes.ys), log: false }
    return spec.x ? [xAxis, yAxis] : equalAspect(xAxis, yAxis)
  }
  // Shapes drawn alone keep their shape: a circle stays round.
  if (onlyShapes(spec, shapes) && !spec.x && !spec.xLog && !spec.yLog) return equalAspect(xAxis, fit(shapes.ys))

  const { curves, areas, annotations } = drawn
  const values = [
    ...curves.flatMap((c) => [...c.pieces.flatMap((p) => p.map(([, y]) => y)), ...(c.stems ?? []).map((s) => s.y)]),
    ...areas.flatMap((a) => a.runs.flatMap((run) => run.flatMap(([, top, bottom]) => [top, bottom]))),
    ...shapes.ys.map(sy.to),
  ].filter(Number.isFinite)
  // Impulses and stems run from 0; points and horizontal lines should show.
  const extras = [
    ...curves.flatMap((c) => [...c.impulses.flatMap((i) => [0, i.weight]), ...(c.stems?.length && !spec.yLog ? [0] : [])]),
    ...annotations.filter((a) => a.kind !== "vline").map((a) => a.y),
  ]
  return [xAxis, { ...widen(autoRange(values, spec.yLog), extras), log: spec.yLog }]
}
