// Symbolic derivatives, for f'(x) and tangent lines. The result is a tree like
// any other, so a derivative is sampled, styled and checked the same way.
// Jumps differentiate to impulses, as in a signals course: u'(t) = δ(t).

import type { Node } from "./ast.ts"

const num = (value: number): Node => ({ kind: "number", value })
const neg = (arg: Node): Node => ({ kind: "unary", op: "-", arg })
const bin = (op: "+" | "-" | "*" | "/" | "^", left: Node, right: Node): Node => ({ kind: "binary", op, left, right })
const call = (name: string, ...args: Node[]): Node => ({ kind: "call", name, args })

/** Does the tree depend on `v`? */
function uses(node: Node, v: string): boolean {
  switch (node.kind) {
    case "variable":
      return node.name === v
    case "unary":
      return uses(node.arg, v)
    case "binary":
      return uses(node.left, v) || uses(node.right, v)
    case "call":
      return node.args.some((a) => uses(a, v))
    default:
      return false
  }
}

// d/da of each one-argument function, in terms of its argument a.
const RULES: Record<string, (a: Node) => Node> = {
  sin: (a) => call("cos", a),
  cos: (a) => neg(call("sin", a)),
  tan: (a) => bin("/", num(1), bin("^", call("cos", a), num(2))),
  sec: (a) => bin("*", call("sec", a), call("tan", a)),
  csc: (a) => neg(bin("*", call("csc", a), call("cot", a))),
  cot: (a) => neg(bin("/", num(1), bin("^", call("sin", a), num(2)))),
  asin: (a) => bin("/", num(1), call("sqrt", bin("-", num(1), bin("^", a, num(2))))),
  acos: (a) => neg(bin("/", num(1), call("sqrt", bin("-", num(1), bin("^", a, num(2)))))),
  atan: (a) => bin("/", num(1), bin("+", num(1), bin("^", a, num(2)))),
  sinh: (a) => call("cosh", a),
  cosh: (a) => call("sinh", a),
  tanh: (a) => bin("-", num(1), bin("^", call("tanh", a), num(2))),
  exp: (a) => call("exp", a),
  ln: (a) => bin("/", num(1), a),
  log: (a) => bin("/", num(1), bin("*", a, call("ln", num(10)))),
  log2: (a) => bin("/", num(1), bin("*", a, call("ln", num(2)))),
  sqrt: (a) => bin("/", num(1), bin("*", num(2), call("sqrt", a))),
  cbrt: (a) => bin("/", num(1), bin("*", num(3), bin("^", call("cbrt", a), num(2)))),
  abs: (a) => call("sgn", a),
  // Jumps become impulses; flat steps are 0 between them.
  sgn: (a) => bin("*", num(2), call("dirac", a)),
  sign: (a) => bin("*", num(2), call("dirac", a)),
  u: (a) => call("dirac", a),
  step: (a) => call("dirac", a),
  heaviside: (a) => call("dirac", a),
  rect: (a) => bin("-", call("dirac", bin("+", a, num(0.5))), call("dirac", bin("-", a, num(0.5)))),
  kronecker: () => num(0),
  floor: () => num(0),
  ceil: () => num(0),
  round: () => num(0),
  sinc: (a) => {
    const pa = bin("*", { kind: "constant", name: "pi" }, a)
    return bin("/", bin("-", call("cos", pa), call("sinc", a)), a)
  },
  deg: () => num(180 / Math.PI),
}
RULES.arcsin = RULES.asin
RULES.arccos = RULES.acos
RULES.arctan = RULES.atan

/** The derivative of `node` with respect to `v`, tidied up. */
export function differentiate(node: Node, v: string): Node {
  return simplify(derivativeOf(node, v))
}

function derivativeOf(node: Node, v: string): Node {
  if (!uses(node, v)) return num(0)
  switch (node.kind) {
    case "variable":
      return num(1)
    case "unary":
      return neg(derivativeOf(node.arg, v))
    case "binary": {
      const { op, left: f, right: g } = node
      if (op === "+" || op === "-") return bin(op, derivativeOf(f, v), derivativeOf(g, v))
      if (op === "*") return bin("+", bin("*", derivativeOf(f, v), g), bin("*", f, derivativeOf(g, v)))
      if (op === "/") return bin("/", bin("-", bin("*", derivativeOf(f, v), g), bin("*", f, derivativeOf(g, v))), bin("^", g, num(2)))
      // f^g: a power rule when g is constant, an exponential when f is.
      if (!uses(g, v)) return bin("*", bin("*", g, bin("^", f, bin("-", g, num(1)))), derivativeOf(f, v))
      if (!uses(f, v)) return bin("*", bin("*", node, call("ln", f)), derivativeOf(g, v))
      return bin("*", node, bin("+", bin("*", derivativeOf(g, v), call("ln", f)), bin("/", bin("*", g, derivativeOf(f, v)), f)))
    }
    case "call": {
      if (node.defined) throw new Error(`${node.name}(…) is used before it's defined, so it can't be differentiated yet.`)
      if (node.name === "dirac") throw new Error("Can't differentiate an impulse.")
      const rule = RULES[node.name]
      if (!rule || node.args.length !== 1) throw new Error(`Can't differentiate ${node.name}(…).`)
      return bin("*", rule(node.args[0]), derivativeOf(node.args[0], v))
    }
    default:
      return num(0)
  }
}

const isNum = (node: Node, value?: number) => node.kind === "number" && (value === undefined || node.value === value)

/** Folds numbers and drops zeros and ones: 0·x + 1·2x → 2x. */
export function simplify(node: Node): Node {
  switch (node.kind) {
    case "unary": {
      const arg = simplify(node.arg)
      if (arg.kind === "number") return num(-arg.value)
      if (arg.kind === "unary") return arg.arg
      return neg(arg)
    }
    case "call":
      return { ...node, args: node.args.map(simplify) }
    case "binary": {
      const l = simplify(node.left)
      const r = simplify(node.right)
      const { op } = node
      if (l.kind === "number" && r.kind === "number" && op !== "^") {
        const value = op === "+" ? l.value + r.value : op === "-" ? l.value - r.value : op === "*" ? l.value * r.value : l.value / r.value
        if (op !== "/" || Number.isInteger(value)) return num(value)
      }
      if (op === "+") {
        if (isNum(l, 0)) return r
        if (isNum(r, 0)) return l
        if (r.kind === "unary") return simplify(bin("-", l, r.arg))
        if (r.kind === "number" && r.value < 0) return bin("-", l, num(-r.value))
      }
      if (op === "-") {
        if (isNum(r, 0)) return l
        if (isNum(l, 0)) return simplify(neg(r))
        if (r.kind === "unary") return simplify(bin("+", l, r.arg))
        if (r.kind === "number" && r.value < 0) return bin("+", l, num(-r.value))
      }
      if (op === "*") {
        if (isNum(l, 0) || isNum(r, 0)) return num(0)
        if (isNum(l, 1)) return r
        if (isNum(r, 1)) return l
        if (isNum(l, -1)) return simplify(neg(r))
        if (isNum(r, -1)) return simplify(neg(l))
        if (l.kind === "unary") return simplify(neg(bin("*", l.arg, r)))
        if (r.kind === "unary") return simplify(neg(bin("*", l, r.arg)))
        // Numbers go first: x·2 → 2x, and 2·(3x) → 6x.
        if (r.kind === "number" && l.kind !== "number") return simplify(bin("*", r, l))
        if (l.kind === "number" && r.kind === "binary" && r.op === "*" && r.left.kind === "number") return simplify(bin("*", num(l.value * r.left.value), r.right))
        return { kind: "binary", op, left: l, right: r, implicit: l.kind === "number" || undefined }
      }
      if (op === "/") {
        if (isNum(l, 0)) return num(0)
        if (isNum(r, 1)) return l
      }
      if (op === "^") {
        if (isNum(r, 0)) return num(1)
        if (isNum(r, 1)) return l
        if (l.kind === "number" && r.kind === "number" && Number.isInteger(l.value) && Number.isInteger(r.value) && r.value > 0) return num(l.value ** r.value)
      }
      return bin(op, l, r)
    }
    default:
      return node
  }
}
