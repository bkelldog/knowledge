// Contour lines by marching squares: where a function of two variables
// crosses a level, traced across a grid of its values and joined into lines.
// The same tracing draws implicit curves, like x^2 + y^2 = 1, as the level 0
// of lhs − rhs.

import { niceStep } from "../style/ticks.ts"
import type { Piece } from "./sample.ts"

/** A function's values on a grid: values[i][j] at (xs[i], ys[j]); NaN where undefined. */
export interface Grid {
  xs: number[]
  ys: number[]
  values: number[][]
}

export function sampleGrid(f: (x: number, y: number) => number, xs: number[], ys: number[]): Grid {
  return { xs, ys, values: xs.map((x) => ys.map((y) => f(x, y))) }
}

/** `n + 1` evenly spaced values from min to max. */
export const steps = (min: number, max: number, n: number) => Array.from({ length: n + 1 }, (_, i) => min + ((max - min) * i) / n)

/**
 * The lines where the grid crosses `level`. `f`, when given, rules out false
 * crossings: across a pole, as y = 1/x has, the sign flips without the
 * function passing through the level, and the value between is far from it.
 */
export function contour(grid: Grid, level: number, f?: (x: number, y: number) => number): Piece[] {
  const { xs, ys, values } = grid
  // Where the level crosses each grid edge, worked out once per edge so the
  // two cells beside it share the point and their segments join.
  const crossings = new Map<string, [number, number] | null>()
  const crossing = (i0: number, j0: number, i1: number, j1: number): string | null => {
    const key = `${i0},${j0},${i1},${j1}`
    if (!crossings.has(key)) {
      const [a, b] = [values[i0][j0] - level, values[i1][j1] - level]
      let point: [number, number] | null = null
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b)
        point = [xs[i0] + (xs[i1] - xs[i0]) * t, ys[j0] + (ys[j1] - ys[j0]) * t]
        if (f && Math.abs(f(point[0], point[1]) - level) > 0.5 * Math.max(Math.abs(a), Math.abs(b))) point = null
      }
      crossings.set(key, point)
    }
    return crossings.get(key) ? key : null
  }

  const segments: [string, string][] = []
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const corners = [values[i][j], values[i + 1][j], values[i + 1][j + 1], values[i][j + 1]]
      if (!corners.every(Number.isFinite)) continue
      // Edges: bottom, right, top, left.
      const edges = [crossing(i, j, i + 1, j), crossing(i + 1, j, i + 1, j + 1), crossing(i, j + 1, i + 1, j + 1), crossing(i, j, i, j + 1)]
      const found = edges.map((e, k) => ({ e, k })).filter((x) => x.e !== null)
      if (found.length === 2) segments.push([found[0].e!, found[1].e!])
      else if (found.length === 4) {
        // A saddle: the value at the middle says which corners connect.
        const middle = corners.reduce((sum, v) => sum + v, 0) / 4
        const pairs = middle >= level === corners[0] >= level ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]]
        for (const [p, q] of pairs) segments.push([edges[p]!, edges[q]!])
      }
    }
  }
  return join(segments, crossings)
}

/** Joins segments that share ends into lines. */
function join(segments: [string, string][], points: Map<string, [number, number] | null>): Piece[] {
  const ends = new Map<string, number[]>()
  segments.forEach(([a, b], k) => {
    for (const p of [a, b]) ends.set(p, [...(ends.get(p) ?? []), k])
  })
  const used = new Set<number>()
  const lines: Piece[] = []
  // Start from loose ends first, so open lines are traced whole.
  const order = [...segments.keys()].sort((p, q) => Number(isLoose(segments[q], ends)) - Number(isLoose(segments[p], ends)))
  for (const start of order) {
    if (used.has(start)) continue
    used.add(start)
    let [first, last] = segments[start]
    if (ends.get(last)!.length === 1) [first, last] = [last, first]
    const keys = [first, last]
    for (;;) {
      const next = ends.get(last)!.find((k) => !used.has(k))
      if (next === undefined) break
      used.add(next)
      last = segments[next][0] === last ? segments[next][1] : segments[next][0]
      keys.push(last)
    }
    lines.push(keys.map((k) => points.get(k)!))
  }
  return lines
}

const isLoose = ([a, b]: [string, string], ends: Map<string, number[]>) => ends.get(a)!.length === 1 || ends.get(b)!.length === 1

/** Levels for contour lines: the ones given, or round values that split the range into about `count`. */
export function contourLevels(min: number, max: number, levels: number | number[] | null): number[] {
  if (Array.isArray(levels)) return levels.filter((l) => l >= min && l <= max)
  const step = niceStep(max - min, levels ?? 10)
  const out: number[] = []
  for (let k = Math.ceil(min / step + 1e-9); k * step < max - 1e-9 * step; k++) out.push(Number((k * step).toPrecision(12)))
  return out
}
