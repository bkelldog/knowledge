// Which colour each curve and shaded area gets.

import type { Fill, PlotSpec } from "../extract/spec.ts"
import { pretty } from "../parse/pretty.ts"
import { hueOf } from "../style/color.ts"
import { type Color, DEFAULT_COLORS, NAMED_COLORS } from "../style/style.ts"

/** A colour that stands apart from `color`, for area below the x-axis: blue, or red beside blue. */
export function negativeColor(color: Color): Color {
  const h = hueOf(color.light)
  const reddish = h < 50 || h > 300
  return { light: reddish ? NAMED_COLORS.blue : NAMED_COLORS.red, dark: null }
}

/** The colour of the curve a fill shades, if it's plotted too, else the first curve's. */
export function fillColor(fill: Fill, spec: PlotSpec): Color {
  const names = fill.written.map(pretty)
  const index = spec.series.findIndex((s) => names.includes(pretty(s.written)) || (s.label !== null && names.includes(s.label)))
  if (index >= 0) return colorFor(spec, index)
  return spec.series.length ? colorFor(spec, 0) : (spec.colors ?? DEFAULT_COLORS)[0]
}

/** A curve's own colour, else the next from colors: or the defaults. */
export function colorFor(spec: PlotSpec, index: number, own: Color | null | undefined = spec.series[index]?.style?.color): Color {
  if (own) return own
  const palette = spec.colors ?? DEFAULT_COLORS
  return palette[index % palette.length]
}
