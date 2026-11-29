// A vector field's arrows, in 2D or 3D: one at the middle of each cell of a
// grid over the plot, starting at that point (in 3D, centred on it) and
// pointing along the vector.
// Lengths are measured in cells, so the longest arrow nearly fills one
// whatever the axes' units; with "arrows: equal" every arrow is that long.

import type { ArrowLength, Field, PlotSpec } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"

export interface Arrow {
  /** Where it starts: the point the vector belongs to. */
  from: number[]
  to: number[]
  /** The vector's size against the largest's, 0 to 1, for colouring by size. */
  size: number
}

// How much of a cell the longest arrow (or every arrow, if equal) takes up.
const LONGEST = 0.9
const EQUAL = 0.75
// When the largest vector is this many times the typical large one, as near
// a source like 1/r², arrows are scaled to the typical one and the few
// larger are cut to a cell, so the rest aren't too small to see.
const OUTLIER = 4

/**
 * The field's vector at each cell's middle, as arrows; ranges and counts are
 * per axis. Each arrow starts at its point, or with `centred` is centred on
 * it, which keeps arrows at the edge inside a 3D box.
 */
export function sampleArrows(field: Field, spec: PlotSpec, ranges: { min: number; max: number }[], counts: number[], mode: ArrowLength, centred = false): Arrow[] {
  const parts = field.components.map(compile)
  const scope = { ...spec.parameters }
  const cells = ranges.map((r, k) => (r.max - r.min) / counts[k])

  const found: { at: number[]; vector: number[]; length: number; size: number }[] = []
  const visit = (at: number[]) => {
    if (at.length < ranges.length) {
      const k = at.length
      for (let i = 0; i < counts[k]; i++) visit([...at, ranges[k].min + (i + 0.5) * cells[k]])
      return
    }
    at.forEach((v, k) => (scope[field.variables[k]] = v))
    const vector = parts.map((p) => p(scope))
    if (!vector.every(Number.isFinite)) return
    // The length in cells, so a unit along a short axis counts for as much as one along a long one.
    const length = Math.hypot(...vector.map((v, k) => v / cells[k]))
    if (length > 0) found.push({ at, vector, length, size: Math.hypot(...vector) })
  }
  visit([])
  if (found.length === 0) return []

  const longest = typical(found.map((f) => f.length))
  const largest = typical(found.map((f) => f.size))
  return found.map(({ at, vector, length, size }) => {
    // Cells per unit of this vector's length.
    const scale = mode === "equal" ? EQUAL / length : Math.min(LONGEST / longest, 1 / length)
    const back = centred ? 0.5 : 0
    return { from: at.map((v, k) => v - vector[k] * scale * back), to: at.map((v, k) => v + vector[k] * scale * (1 - back)), size: Math.min(1, size / largest) }
  })
}

/** The largest value, unless it's far beyond the rest; then a large one that's typical. */
function typical(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  const max = sorted[sorted.length - 1]
  const high = sorted[Math.floor(0.9 * (sorted.length - 1))]
  return high > 0 && max > OUTLIER * high ? high : max
}

/** Splits arrows coloured by size into a few groups, each drawn in one colour. */
export function bySize(arrows: Arrow[], groups: number): Arrow[][] {
  const out: Arrow[][] = Array.from({ length: groups }, () => [])
  for (const a of arrows) out[Math.min(groups - 1, Math.floor(a.size * groups))].push(a)
  return out
}
