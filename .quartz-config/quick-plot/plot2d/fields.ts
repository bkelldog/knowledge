// Vector fields in the plane, drawn as arrows over the final axes. A field
// alone is coloured by the size of its vectors, on the same violet-to-yellow
// scale as a surface; given a colour, or beside other fields, it's one colour.

import { LineError } from "../errors.ts"
import type { Field, PlotSpec, Range } from "../extract/spec.ts"
import { pretty } from "../parse/pretty.ts"
import { type Arrow, bySize, sampleArrows } from "../sample/arrows.ts"
import { heightTheme } from "../style/heightmap.ts"
import type { Curve } from "../svg2d/types.ts"
import { type Context, curveStyle } from "./context.ts"
import { PLOT_ASPECT } from "./ranges.ts"

// Arrows across the plot, unless density: says otherwise; rows follow from
// the plot's shape, so cells are about square on the page.
const COLUMNS = 17
// Colours an arrow coloured by size can take.
const SHADES = 8
const ARROW_WIDTH = 1.5

/** The legend entry: F(x, y) = (−y, x), or the components alone. */
export function fieldLabel(field: Field): string {
  const shown = `(${field.written.map(pretty).join(", ")})`
  return field.label ? `${field.label} = ${shown}` : shown
}

/** Colour by size: for a field alone, with no colour of its own. */
export const colouredBySize = (field: Field, spec: PlotSpec) => spec.fields.length === 1 && !field.style?.color && !spec.colors

/** The field's arrows on axes already chosen, as curves: one, or one per shade and a legend entry. */
export function fieldCurves(field: Field, index: number, { spec }: Context, x: Range, y: Range): Curve[] {
  const columns = spec.density ?? COLUMNS
  const rows = Math.max(2, Math.round(columns / PLOT_ASPECT))
  const arrows = sampleArrows(field, spec, [x, y], [columns, rows], spec.arrows)
  const label = fieldLabel(field)
  if (arrows.length === 0) throw new LineError(`"${label}" has no real, nonzero values in the plotted range.`, field.line)

  const own = curveStyle(spec, index, field.style)
  const style = { ...own, width: field.style?.width ?? spec.thickness ?? ARROW_WIDTH, dash: "solid" as const }
  const drawn = (list: Arrow[]) => list.map(({ from, to }) => ({ x: from[0], y: from[1], tx: to[0], ty: to[1] }))
  if (!colouredBySize(field, spec)) return [{ pieces: [], impulses: [], arrows: drawn(arrows), label, markers: [], ...style, key: "arrow" }]

  const shade = (t: number) => heightTheme(t, spec.gradient, spec.exactColors)
  const legend: Curve = { pieces: [], impulses: [], label, markers: [], ...style, color: shade(0.5), key: "arrow" }
  const groups = bySize(arrows, SHADES).flatMap((group, k): Curve[] =>
    group.length ? [{ pieces: [], impulses: [], arrows: drawn(group), label, markers: [], ...style, color: shade((k + 0.5) / SHADES), inLegend: false }] : [],
  )
  return [legend, ...groups]
}
