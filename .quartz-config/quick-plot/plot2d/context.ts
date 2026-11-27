// What every part of a 2D plot is drawn with: the spec, the axis scales, and
// the x range in values.

import type { PlotSpec } from "../extract/spec.ts"
import { themeColors } from "../style/color.ts"
import { DEFAULT_WIDTH, type Style } from "../style/style.ts"
import type { Curve } from "../svg2d/types.ts"
import { colorFor } from "./palette.ts"
import type { Scale } from "./scale.ts"

export interface Context {
  spec: PlotSpec
  sx: Scale
  sy: Scale
  /** The x-axis range, in values (not axis space). */
  x: { min: number; max: number; piTicks: boolean }
}

/** The colour, width and dash of the `index`th curve, from its own style or the plot's. */
export function curveStyle(spec: PlotSpec, index: number, style: Style | null): Pick<Curve, "color" | "width" | "dash"> {
  return {
    color: themeColors(colorFor(spec, index, style?.color), spec.exactColors),
    width: style?.width ?? spec.thickness ?? DEFAULT_WIDTH,
    dash: style?.dash ?? "solid",
  }
}
