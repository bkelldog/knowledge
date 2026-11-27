// Roots of a complex function in a rectangle of the complex plane, for the
// poles and zeros of a transfer function: zeros of H are its roots, and
// poles are the roots of 1/H.
//
// A grid search finds where |g| dips lowest, and Newton's method, with a
// numerical derivative, homes in from each dip.

import type { Complex } from "./complex.ts"

export interface Box {
  re: [number, number]
  im: [number, number]
}

const GRID = 60
const NEWTON_STEPS = 50

const sub = ([a, b]: Complex, [c, d]: Complex): Complex => [a - c, b - d]
const div = ([a, b]: Complex, [c, d]: Complex): Complex => {
  const m = c * c + d * d
  return [(a * c + b * d) / m, (b * c - a * d) / m]
}
const size = ([a, b]: Complex) => Math.hypot(a, b)

export function complexRoots(g: (z: Complex) => Complex, box: Box): Complex[] {
  const [r0, r1] = box.re
  const [i0, i1] = box.im
  const span = Math.max(r1 - r0, i1 - i0)
  // Nudged off round numbers, so a grid point doesn't land on a pole.
  const at = (i: number, j: number): Complex => [r0 + ((r1 - r0) * (i + 0.0137)) / GRID, i0 + ((i1 - i0) * (j + 0.0219)) / GRID]
  const magnitude = Array.from({ length: GRID + 1 }, (_, i) => Array.from({ length: GRID + 1 }, (_, j) => size(g(at(i, j)))))

  const roots: Complex[] = []
  for (let i = 0; i <= GRID; i++) {
    for (let j = 0; j <= GRID; j++) {
      const m = magnitude[i][j]
      if (!Number.isFinite(m)) continue
      // A dip: no neighbour is lower.
      let dip = true
      for (let di = -1; di <= 1 && dip; di++) {
        for (let dj = -1; dj <= 1; dj++) {
          const n = magnitude[i + di]?.[j + dj]
          if ((di || dj) && n !== undefined && n < m) dip = false
        }
      }
      if (!dip) continue
      const root = newton(g, at(i, j), span)
      if (!root) continue
      const inside = root[0] >= r0 - 1e-9 * span && root[0] <= r1 + 1e-9 * span && root[1] >= i0 - 1e-9 * span && root[1] <= i1 + 1e-9 * span
      if (inside && !roots.some((r) => size(sub(r, root)) < 1e-6 * span)) roots.push(root)
    }
  }
  return roots.map(([a, b]) => [tidy(a, span), tidy(b, span)])
}

function newton(g: (z: Complex) => Complex, start: Complex, span: number): Complex | null {
  let z = start
  const h = 1e-7 * span
  // Landing exactly on a root of 1/H, H itself can't be worked out there, so
  // a point that can't be evaluated counts if a hair away is nearly 0.
  const isRoot = (gz: Complex) => (Number.isFinite(gz[0]) && Number.isFinite(gz[1]) ? size(gz) < 1e-8 : size(g([z[0] + h, z[1]])) < 1e3 * h)
  for (let k = 0; k < NEWTON_STEPS; k++) {
    const gz = g(z)
    if (!Number.isFinite(gz[0]) || !Number.isFinite(gz[1])) return k > 0 && isRoot(gz) ? z : null
    if (size(gz) < 1e-10) return z
    const slope = div(sub(g([z[0] + h, z[1]]), gz), [h, 0])
    const step = div(gz, slope)
    if (!Number.isFinite(step[0]) || !Number.isFinite(step[1])) return null
    z = sub(z, step)
    if (size(step) < 1e-12 * span) break
  }
  return isRoot(g(z)) ? z : null
}

/** Rounds away noise, so a root at -1 + 2j shows as exactly that. */
function tidy(v: number, span: number): number {
  const rounded = Number(v.toPrecision(9))
  return Math.abs(rounded) < 1e-9 * span ? 0 : rounded
}
