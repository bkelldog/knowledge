// Complex arithmetic, for expressions that use the imaginary unit j (or i),
// like |1/(1 + j omega)|. Such a tree is evaluated on pairs [re, im]; a plot
// needs a real value, so the result must come out real, as it does through
// abs, arg, Re, Im or dB.

import type { Node } from "./ast.ts"
import { CONSTANTS, FUNCTIONS, IMAGINARY_UNITS } from "./builtins.ts"

export type Complex = [number, number]
export type Scope = Record<string, number>

/** Does the tree use the imaginary unit? */
export function usesImaginary(node: Node): boolean {
  switch (node.kind) {
    case "constant":
      return IMAGINARY_UNITS.includes(node.name)
    case "unary":
      return usesImaginary(node.arg)
    case "binary":
      return usesImaginary(node.left) || usesImaginary(node.right)
    case "call":
      return node.args.some(usesImaginary)
    default:
      return false
  }
}

const add = ([a, b]: Complex, [c, d]: Complex): Complex => [a + c, b + d]
const sub = ([a, b]: Complex, [c, d]: Complex): Complex => [a - c, b - d]
const mul = ([a, b]: Complex, [c, d]: Complex): Complex => [a * c - b * d, a * d + b * c]
function div([a, b]: Complex, [c, d]: Complex): Complex {
  const m = c * c + d * d
  return [(a * c + b * d) / m, (b * c - a * d) / m]
}
const exp = ([a, b]: Complex): Complex => [Math.exp(a) * Math.cos(b), Math.exp(a) * Math.sin(b)]
const log = ([a, b]: Complex): Complex => [Math.log(Math.hypot(a, b)), Math.atan2(b, a)]
const real = (x: number): Complex => [x, 0]

function pow(z: Complex, w: Complex): Complex {
  if (z[1] === 0 && w[1] === 0) {
    const r = Math.pow(z[0], w[0])
    if (!Number.isNaN(r)) return real(r)
  }
  // Whole powers multiply out exactly, so j^2 is -1, not -1 + 1e-16 j.
  if (w[1] === 0 && Number.isInteger(w[0]) && Math.abs(w[0]) <= 64) {
    let out: Complex = [1, 0]
    for (let k = 0; k < Math.abs(w[0]); k++) out = mul(out, z)
    return w[0] < 0 ? div([1, 0], out) : out
  }
  if (z[0] === 0 && z[1] === 0) return w[0] > 0 ? [0, 0] : [NaN, NaN]
  return exp(mul(w, log(z)))
}

const sin = ([a, b]: Complex): Complex => [Math.sin(a) * Math.cosh(b), Math.cos(a) * Math.sinh(b)]
const cos = ([a, b]: Complex): Complex => [Math.cos(a) * Math.cosh(b), -Math.sin(a) * Math.sinh(b)]
const sinh = ([a, b]: Complex): Complex => [Math.sinh(a) * Math.cos(b), Math.cosh(a) * Math.sin(b)]
const cosh = ([a, b]: Complex): Complex => [Math.cosh(a) * Math.cos(b), Math.sinh(a) * Math.sin(b)]
const abs = ([a, b]: Complex) => Math.hypot(a, b)
const angle = ([a, b]: Complex) => Math.atan2(b, a)

const COMPLEX_FUNCTIONS: Record<string, (z: Complex) => Complex> = {
  abs: (z) => real(abs(z)),
  arg: (z) => real(angle(z)),
  angle: (z) => real(angle(z)),
  Re: (z) => real(z[0]),
  Im: (z) => real(z[1]),
  conj: ([a, b]) => [a, -b],
  dB: (z) => real(20 * Math.log10(abs(z))),
  db: (z) => real(20 * Math.log10(abs(z))),
  exp,
  ln: log,
  log: (z) => div(log(z), real(Math.LN10)),
  sqrt: (z) => (z[1] === 0 && z[0] >= 0 ? real(Math.sqrt(z[0])) : pow(z, real(0.5))),
  sin,
  cos,
  tan: (z) => div(sin(z), cos(z)),
  sinh,
  cosh,
  tanh: (z) => div(sinh(z), cosh(z)),
}

/** Is a value real, allowing for rounding? */
const isReal = ([a, b]: Complex) => Math.abs(b) <= 1e-9 * Math.max(1, Math.abs(a))

export function compileComplex(node: Node): (scope: Scope) => Complex {
  switch (node.kind) {
    case "number": {
      const z = real(node.value)
      return () => z
    }
    case "constant": {
      const z: Complex = IMAGINARY_UNITS.includes(node.name) ? [0, 1] : real(CONSTANTS[node.name])
      return () => z
    }
    case "variable": {
      const name = node.name
      return (s) => real(s[name] ?? NaN)
    }
    case "unary": {
      const arg = compileComplex(node.arg)
      return (s) => {
        const [a, b] = arg(s)
        return [-a, -b]
      }
    }
    case "binary": {
      const left = compileComplex(node.left)
      const right = compileComplex(node.right)
      const op = { "+": add, "-": sub, "*": mul, "/": div, "^": pow }[node.op]
      return (s) => op(left(s), right(s))
    }
    case "call": {
      if (node.defined) throw new Error(`${node.name}(…) is used before it's defined. Move its definition above this line.`)
      const args = node.args.map(compileComplex)
      const complex = COMPLEX_FUNCTIONS[node.name]
      if (complex) return (s) => complex(args[0](s))
      // Anything else takes real arguments only, as u(t) or floor(x) does.
      const fn = FUNCTIONS[node.name].fn
      return (s) => {
        const values = args.map((a) => a(s))
        return values.every(isReal) ? real(fn(...values.map((v) => v[0]))) : [NaN, NaN]
      }
    }
  }
}

/** The real value of a complex expression, or NaN where it isn't real. */
export function compileComplexToReal(node: Node): (scope: Scope) => number {
  const f = compileComplex(node)
  return (s) => {
    const z = f(s)
    return isReal(z) ? z[0] : NaN
  }
}
