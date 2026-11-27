// Implicit curves, like x^2 + y^2 = 1: traced where lhs − rhs crosses 0 on a
// fine grid over the plot, by marching squares (sample/contour.ts).

import { LineError } from "../errors.ts"
import type { Implicit, PlotSpec, Range } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"
import { pretty } from "../parse/pretty.ts"
import { contour, sampleGrid, steps } from "../sample/contour.ts"
import type { Curve } from "../svg2d/types.ts"
import { type Context, curveStyle } from "./context.ts"

// Grid cells across and up the plot.
const COLUMNS = 240
const ROWS = 160
// Where to look for an equation's curve when the axes aren't given.
const SEARCH = 10

/** lhs − rhs as a function of x and y. */
function equation(implicit: Implicit, spec: PlotSpec) {
  const f = compile(implicit.node)
  const scope = { ...spec.parameters }
  return (x: number, y: number) => {
    scope[spec.variable] = x
    scope.y = y
    return f(scope)
  }
}

/** The curve on axes already chosen; x and y are in axis space. */
export function implicitCurve(implicit: Implicit, index: number, { spec, sx, sy }: Context, x: Range, y: Range): Curve {
  const f = equation(implicit, spec)
  const at = (u: number, v: number) => f(sx.from(u), sy.from(v))
  const pieces = contour(sampleGrid(at, steps(x.min, x.max, COLUMNS), steps(y.min, y.max, ROWS)), 0, at)
  const label = implicit.label ? `${implicit.label}: ${shown(implicit)}` : shown(implicit)
  if (pieces.length === 0) throw new LineError(`"${shown(implicit)}" has no points in the plotted range.`, implicit.line)
  return { pieces, impulses: [], label, markers: [], ...curveStyle(spec, index, implicit.style) }
}

const shown = (implicit: Implicit) => `${pretty(implicit.written[0])} = ${pretty(implicit.written[1])}`

/**
 * Where the equations' curves are, found on a coarse grid from −10 to 10, for
 * axes that fit them when none are given; null if nothing turns up.
 */
export function implicitExtent(implicits: Implicit[], spec: PlotSpec): { xs: number[]; ys: number[] } | null {
  const xs: number[] = []
  const ys: number[] = []
  for (const implicit of implicits) {
    const f = equation(implicit, spec)
    for (const piece of contour(sampleGrid(f, steps(-SEARCH, SEARCH, 120), steps(-SEARCH, SEARCH, 120)), 0, f)) {
      for (const [x, y] of piece) {
        xs.push(x)
        ys.push(y)
      }
    }
  }
  return xs.length ? { xs, ys } : null
}
