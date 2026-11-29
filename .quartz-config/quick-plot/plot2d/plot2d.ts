// Draws a 2D plot: curves, discrete signals, parametric curves, equations,
// vector fields, shading and marks, worked out in axis space and handed to
// the SVG renderer.
// Anything that fails on its line is noted as a problem and left out.

import { attemptLine, type Problem } from "../errors.ts"
import type { PlotSpec } from "../extract/spec.ts"
import type { RenderOptions } from "../index.ts"
import { pretty } from "../parse/pretty.ts"
import { renderSvg } from "../svg2d/svg.ts"
import type { Annotation, Area, Curve } from "../svg2d/types.ts"
import { axisRanges, type Shapes, xRange } from "./axes.ts"
import type { Context } from "./context.ts"
import { fieldCurves } from "./fields.ts"
import { shade } from "./fills.ts"
import { implicitCurve, implicitExtent } from "./implicit.ts"
import { markAnnotation } from "./marks.ts"
import { pathCurve, samplePath } from "./paths.ts"
import { LINEAR, LOG } from "./scale.ts"
import { seriesCurve } from "./series.ts"

/** The plot's SVG, or null when nothing in it could be drawn. */
export function renderFlat(spec: PlotSpec, source: string, options: RenderOptions, problems: Problem[]): string | null {
  const scales = { sx: spec.xLog ? LOG : LINEAR, sy: spec.yLog ? LOG : LINEAR }

  // Parametric curves and equations don't depend on the x-axis range, so
  // they're found first, in case they set it.
  const paths = spec.paths.flatMap((path) => attemptLine(problems, () => [{ path, pieces: samplePath(path, spec) }]) ?? [])
  const shapes = shapesOf(spec, paths.flatMap((p) => p.pieces.flat()))
  const x = xRange(spec, shapes)
  const context: Context = { spec, ...scales, x }

  const curves: Curve[] = []
  const add = (draw: () => Curve) => {
    const curve = attemptLine(problems, draw)
    if (curve) curves.push(curve)
  }
  for (const series of spec.series) add(() => seriesCurve(series, curves.length, context))
  for (const { path, pieces } of paths) add(() => pathCurve(path, pieces, curves.length, context))
  const areas: Area[] = spec.fills.flatMap((fill) => attemptLine(problems, () => shade(fill, spec, x, scales.sx, scales.sy)) ?? [])
  const annotations = spec.marks.map((m) => markAnnotation(m, context)).filter((a): a is Annotation => a !== null)

  const [xAxis, yAxis] = axisRanges(spec, x, scales, { curves, areas, annotations }, shapes)
  // Equations are traced on the final axes.
  for (const implicit of spec.implicits) add(() => implicitCurve(implicit, curves.length, context, xAxis, yAxis))
  // So are vector fields' arrows, drawn under the curves and listed first.
  const fields: Curve[] = []
  for (const field of spec.fields) fields.push(...(attemptLine(problems, () => fieldCurves(field, curves.length + fields.length, context, xAxis, yAxis)) ?? []))
  curves.unshift(...fields)
  if (curves.length + areas.length + annotations.length === 0) return null

  return renderSvg(curves, {
    x: xAxis,
    y: yAxis,
    title: spec.title,
    xLabel: spec.xLabel ?? (spec.series.length || spec.fills.length || spec.implicits.length || spec.fields.length ? pretty({ kind: "variable", name: spec.variable }) : null),
    yLabel: spec.yLabel ?? (spec.fields.length && !spec.series.length ? pretty({ kind: "variable", name: spec.fields[0].variables[1] }) : spec.implicits.length && !spec.series.length ? "y" : null),
    grid: spec.grid,
    legend: spec.legend ?? true,
    id: hash(source),
    followSystemTheme: options.followSystemTheme ?? true,
  }, { areas, annotations })
}

/** Where parametric curves and, when no axes are given, equations reach. */
function shapesOf(spec: PlotSpec, pathPoints: [number, number][]): Shapes {
  const shapes: Shapes = { xs: pathPoints.map(([x]) => x), ys: pathPoints.map(([, y]) => y) }
  if (spec.implicits.length && !spec.x && !spec.xLog) {
    const extent = implicitExtent(spec.implicits, spec)
    if (extent) {
      shapes.xs.push(...extent.xs)
      shapes.ys.push(...extent.ys)
    }
  }
  return shapes
}

// FNV-1a, for short ids that are the same every time a block is rendered.
export function hash(text: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}
