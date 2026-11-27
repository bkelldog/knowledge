// Transfer functions over the s-plane. H(s) = 1/(s + 1) is drawn as the
// surface |H(σ + jω)| over σ and ω, the way a Laplace transform is pictured.

import { type Node, substitute } from "../math/ast.ts"
import type { PlotSpec, Series } from "./spec.ts"

export const SIGMA = "sigma"
export const OMEGA = "omega"

/** s as σ + jω. */
const S: Node = {
  kind: "binary",
  op: "+",
  left: { kind: "variable", name: SIGMA },
  right: { kind: "binary", op: "*", left: { kind: "constant", name: "j" }, right: { kind: "variable", name: OMEGA }, implicit: true },
}

/** The curves to draw over the s-plane: H(s) = … labels, or every curve in s with "splane: on". */
export function splaneSeries(spec: PlotSpec): Series[] {
  return spec.series.filter((s) => s.splane || (spec.splane && s.arguments.length <= 1 && usesS(s.node)))
}

function usesS(node: Node): boolean {
  switch (node.kind) {
    case "variable":
      return node.name === "s"
    case "unary":
      return usesS(node.arg)
    case "binary":
      return usesS(node.left) || usesS(node.right)
    case "call":
      return node.args.some(usesS)
    default:
      return false
  }
}

/** Puts s = σ + jω into a curve, keeping H for finding poles and zeros and drawing |H|. */
export function toSPlane(series: Series) {
  series.splane = true
  series.transfer = substitute(series.node, { s: S })
  series.node = { kind: "call", name: "abs", args: [series.transfer] }
}
