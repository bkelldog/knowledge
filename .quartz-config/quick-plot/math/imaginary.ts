// Which letters are the imaginary unit. j (or i) is the imaginary unit unless
// it's given a value or named in var:; this turns the free ones into the
// constant the complex evaluator knows.

import type { Node } from "./ast.ts"
import { IMAGINARY_UNITS } from "./builtins.ts"

/** Replaces free j and i with the imaginary unit. */
export function withImaginary(node: Node, units: string[]): Node {
  switch (node.kind) {
    case "variable":
      return units.includes(node.name) && IMAGINARY_UNITS.includes(node.name) ? { kind: "constant", name: node.name } : node
    case "unary":
      return { ...node, arg: withImaginary(node.arg, units) }
    case "binary":
      return { ...node, left: withImaginary(node.left, units), right: withImaginary(node.right, units) }
    case "call":
      return { ...node, args: node.args.map((a) => withImaginary(a, units)) }
    default:
      return node
  }
}
