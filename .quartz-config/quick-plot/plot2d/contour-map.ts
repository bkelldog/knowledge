// A surface z = f(x, y) drawn flat, as a contour map: a line at each of
// about ten round heights, coloured by height and labelled with its value.
// Asked for with "contour: map". Over the s-plane, poles and zeros are marked.

import { attemptLine, LineError, type Problem } from "../errors.ts"
import type { PlotSpec, Series } from "../extract/spec.ts"
import type { RenderOptions } from "../index.ts"
import { compile } from "../math/evaluate.ts"
import { pretty } from "../parse/pretty.ts"
import { contour, contourLevels, type Grid, sampleGrid, steps } from "../sample/contour.ts"
import { themeColors } from "../style/color.ts"
import { heightColor } from "../style/heightmap.ts"
import { renderSvg } from "../svg2d/svg.ts"
import type { Annotation, Curve } from "../svg2d/types.ts"
import { curveStyle } from "./context.ts"
import { hash } from "./plot2d.ts"
import { autoRange, DEFAULT_X } from "./ranges.ts"
import { seriesLabel } from "./series.ts"
import { poleZeroMarks } from "./splane.ts"

// Grid cells along each side.
const CELLS = 120

export function renderContourMap(spec: PlotSpec, source: string, options: RenderOptions, problems: Problem[]): string | null {
  const x = spec.x ?? DEFAULT_X
  const y = spec.y ?? DEFAULT_X
  const n = spec.resolution ?? CELLS
  const grids = spec.series.flatMap((series) => attemptLine(problems, () => [{ series, ...surfaceGrid(series, spec, x, y, n) }]) ?? [])
  if (grids.length === 0) return null

  const values = grids.flatMap((g) => g.grid.values.flat().filter(Number.isFinite))
  const z = spec.z ?? autoRange(values)
  const levels = contourLevels(z.min, z.max, spec.levels)
  const single = grids.length === 1

  const curves: Curve[] = []
  const annotations: Annotation[] = []
  grids.forEach(({ series, grid, f }, k) => {
    const own = curveStyle(spec, k, series.style)
    // The legend lists each surface once; the level lines aren't listed.
    curves.push({ pieces: [], impulses: [], label: seriesLabel(series), markers: [], ...own, color: single && !series.style?.color ? themeColors({ light: heightColor(0.5), dark: null }, spec.exactColors) : own.color })
    for (const level of levels) {
      const pieces = contour(grid, level, f)
      if (pieces.length === 0) continue
      const color = single && !series.style?.color ? themeColors({ light: heightColor((level - z.min) / (z.max - z.min)), dark: null }, spec.exactColors) : own.color
      curves.push({ pieces, impulses: [], label: String(level), markers: [], color, width: series.style?.width ?? 1.5, dash: own.dash, inLegend: false })
      annotations.push(levelLabel(pieces, level, color))
    }
    annotations.push(...poleZeroMarks(series, spec, x, y))
  })

  return renderSvg(curves, {
    x: { ...x, log: false },
    y: { ...y, log: false },
    title: spec.title,
    xLabel: spec.xLabel ?? pretty({ kind: "variable", name: spec.variable }),
    yLabel: spec.yLabel ?? (spec.variable2 ? pretty({ kind: "variable", name: spec.variable2 }) : "y"),
    grid: spec.grid,
    legend: spec.legend ?? true,
    id: hash(source),
    followSystemTheme: options.followSystemTheme ?? true,
  }, { areas: [], annotations })
}

/** The surface's values on a grid, NaN outside its condition. */
function surfaceGrid(series: Series, spec: PlotSpec, x: { min: number; max: number }, y: { min: number; max: number }, n: number): { grid: Grid; f: (x: number, y: number) => number } {
  const g = compile(series.node)
  const scope = { ...spec.parameters }
  const inside = (v: number, d: Series["domain"]) => !d || ((d.minOpen ? v > d.min : v >= d.min) && (d.maxOpen ? v < d.max : v <= d.max))
  const f = (a: number, b: number) => {
    if (!inside(a, series.domain) || !inside(b, series.domain2)) return NaN
    scope[spec.variable] = a
    scope[spec.variable2!] = b
    return g(scope)
  }
  const grid = sampleGrid(f, steps(x.min, x.max, n), steps(y.min, y.max, Math.round(n * 0.7)))
  if (!grid.values.some((row) => row.some(Number.isFinite))) throw new LineError(`"${seriesLabel(series)}" has no real values in the plotted range.`, series.line)
  return { grid, f }
}

/** The level's value, written halfway along its longest line. */
function levelLabel(pieces: [number, number][][], level: number, color: { light: string; dark: string }): Annotation {
  const longest = pieces.reduce((a, b) => (b.length > a.length ? b : a))
  const [x, y] = longest[Math.floor(longest.length / 2)]
  const text = String(Number(level.toPrecision(4))).replace("-", "−")
  return { kind: "label", x, y, text, open: false, position: null, color, width: 1, dash: "solid" }
}
