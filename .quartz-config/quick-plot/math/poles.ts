// The poles and zeros of a transfer function H, found in the part of the
// s-plane on show: zeros are where H is 0, poles where 1/H is.

import type { Node } from "./ast.ts"
import { type Complex, compileComplex } from "./complex.ts"
import { complexRoots } from "./roots.ts"

export interface PolesAndZeros {
  poles: Complex[]
  zeros: Complex[]
}

/**
 * `transfer` is H written in σ and ω (s = σ + jω), as extract/splane.ts
 * leaves it; σ runs along `re` and ω along `im`.
 */
export function polesAndZeros(transfer: Node, parameters: Record<string, number>, names: [string, string], re: [number, number], im: [number, number]): PolesAndZeros {
  const h = compileComplex(transfer)
  const H = ([a, b]: Complex): Complex => h({ ...parameters, [names[0]]: a, [names[1]]: b })
  const inverse = (z: Complex): Complex => {
    const [a, b] = H(z)
    const m = a * a + b * b
    return [a / m, -b / m]
  }
  return { zeros: complexRoots(H, { re, im }), poles: complexRoots(inverse, { re, im }) }
}
