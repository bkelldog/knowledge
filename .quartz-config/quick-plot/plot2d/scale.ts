// Linear and log axes. Everything is drawn in axis space, where a log axis
// holds log₁₀ of the value, so the drawing code stays linear.

import type { Piece } from "../sample/sample.ts"

/**
 * Converts between values and positions along an axis. Everything is drawn
 * in axis space, where a log axis holds log₁₀ of the value, so the drawing
 * code stays linear.
 */
export interface Scale {
  to: (v: number) => number
  from: (u: number) => number
}

export const LINEAR: Scale = { to: (v) => v, from: (u) => u }
export const LOG: Scale = { to: (v) => (v > 0 ? Math.log10(v) : NaN), from: (u) => 10 ** u }

/** Breaks pieces where a point has no place on the axes, as a negative value on a log axis. */
export function splitAt(pieces: Piece[]): Piece[] {
  const out: Piece[] = []
  for (const piece of pieces) {
    let run: Piece = []
    for (const p of piece) {
      if (Number.isFinite(p[0]) && Number.isFinite(p[1])) run.push(p)
      else if (run.length) out.push(run.splice(0))
    }
    if (run.length) out.push(run)
  }
  return out.filter((p) => p.length > 1)
}
