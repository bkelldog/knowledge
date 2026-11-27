// The tangent line to a curve at a point, from its exact derivative.

import { variablesOf } from "../math/ast.ts"
import { differentiate, simplify } from "../math/diff.ts"
import { compile } from "../math/evaluate.ts"
import { pretty } from "../parse/pretty.ts"
import type { Style } from "../style/style.ts"
import { numberValue, type PendingTangent } from "./annotations.ts"
import { show } from "./expressions.ts"
import { ExtractError, type PlotSpec, type Series, withLine } from "./spec.ts"

/** Rounds away floating-point noise: 1.9999999999 → 2. */
const tidy = (v: number) => Number(v.toPrecision(10)) + 0

/** The tangent line to a curve at a point, as a dashed series with a dot where it touches. */
export function tangentLine(tangent: PendingTangent, spec: PlotSpec): Series {
  const { line } = tangent
  const v = spec.variable
  const extra = variablesOf(tangent.expression).filter((name) => name !== v && !(name in spec.parameters))
  if (extra.length) throw new ExtractError(`The tangent's curve uses ${show(extra[0])}, but the x-axis variable is ${show(v)}.`, line)
  const a = numberValue(tangent.at, "tangent's point", line, spec)
  const slope = withLine(line, () => differentiate(tangent.expression, v))
  const scope = { ...spec.parameters, [v]: a }
  const fa = tidy(compile(tangent.expression)(scope))
  const m = tidy(compile(slope)(scope))
  if (!Number.isFinite(fa) || !Number.isFinite(m)) throw new ExtractError(`The curve has no tangent at ${show(v)} = ${pretty(tangent.at)}.`, line)
  const node = simplify({
    kind: "binary",
    op: "+",
    left: { kind: "binary", op: "*", left: { kind: "number", value: m }, right: { kind: "variable", name: v } },
    right: { kind: "number", value: tidy(fa - m * a) },
  })
  const caption = tangent.text ?? `tangent at ${show(v)} = ${pretty(tangent.at)}: y = ${pretty(node)}`
  const style: Style = { color: null, width: null, ...tangent.style, dash: tangent.style?.dash ?? "dashed" }
  return { node, written: node, label: null, line, condition: null, domain: null, domain2: null, arguments: [], style, discrete: false, caption, points: [{ x: a, y: fa }], splane: false, transfer: null }
}
