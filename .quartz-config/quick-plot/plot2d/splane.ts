// Poles and zeros of a transfer function, marked on a flat s-plane: a cross
// at each pole and a hollow circle at each zero, as in a pole-zero plot.

import type { PlotSpec, Series } from "../extract/spec.ts"
import { polesAndZeros } from "../math/poles.ts"
import type { Annotation } from "../svg2d/types.ts"

export function poleZeroMarks(series: Series, spec: PlotSpec, x: { min: number; max: number }, y: { min: number; max: number }): Annotation[] {
  if (!series.transfer) return []
  const { poles, zeros } = polesAndZeros(series.transfer, spec.parameters, [spec.variable, spec.variable2!], [x.min, x.max], [y.min, y.max])
  const mark = (kind: "cross" | "point", [re, im]: [number, number]): Annotation => ({
    kind,
    x: re,
    y: im,
    text: null,
    open: kind === "point",
    position: null,
    color: null,
    width: 2,
    dash: "solid",
  })
  return [...poles.map((p) => mark("cross", p)), ...zeros.map((z) => mark("point", z))]
}
