// Parametric and polar curves in 2D: sampled along their variable, broken
// where they're undefined.

import { LineError } from "../errors.ts"
import type { Path, PlotSpec } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"
import { pretty } from "../parse/pretty.ts"
import type { Piece } from "../sample/sample.ts"
import type { Curve } from "../svg2d/types.ts"
import { type Context, curveStyle } from "./context.ts"
import { splitAt } from "./scale.ts"

// Points along a parametric or polar curve.
const PATH_SAMPLES = 1500

/** Points along a parametric or polar curve, in values, broken where it's undefined. */
export function samplePath(path: Path, spec: PlotSpec): Piece[] {
  const fx = compile(path.x)
  const fy = compile(path.y)
  const scope = { ...spec.parameters }
  const { min, max } = path.domain
  const pieces: Piece[] = []
  let piece: Piece = []
  for (let i = 0; i <= PATH_SAMPLES; i++) {
    scope[path.parameter] = min + ((max - min) * i) / PATH_SAMPLES
    const p: [number, number] = [fx(scope), fy(scope)]
    if (Number.isFinite(p[0]) && Number.isFinite(p[1])) piece.push(p)
    else if (piece.length) pieces.push(piece.splice(0))
  }
  if (piece.length) pieces.push(piece)
  const drawn = pieces.filter((p) => p.length > 1)
  if (drawn.length === 0) throw new LineError(`The curve has no real values for ${pretty({ kind: "variable", name: path.parameter })} from ${min} to ${max}.`, path.line)
  return drawn
}

export function pathCurve(path: Path, pieces: Piece[], index: number, { spec, sx, sy }: Context): Curve {
  const shown = path.polar ? pretty(path.written[0]) : `(${path.written.map(pretty).join(", ")})`
  return {
    pieces: splitAt(pieces.map((p) => p.map(([x, y]): [number, number] => [sx.to(x), sy.to(y)]))),
    impulses: [],
    label: (path.label ? `${path.label} = ${shown}` : shown) + (path.domain.text ? ` (${path.domain.text})` : ""),
    markers: [],
    ...curveStyle(spec, index, path.style),
  }
}
