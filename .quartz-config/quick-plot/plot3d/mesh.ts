// A surface z = f(x, y) as shaded faces. The grid's cells become faces, with
// care where the function misbehaves:
//
//   steep    a cell that climbs much of the box's height, as beside a pole,
//            is split into four, twice over, so the surface curves smoothly
//   poles    an edge whose middle heads off the opposite way to an end that's
//            left the box crosses a pole; such cells are split along a
//            diagonal and only the good half is kept, so the surface ends in
//            a straight edge instead of a wall
//   holes    corners where f is undefined are dropped the same way
//   others   where another surface passes through a face, the face is cut
//            along the crossing, so each piece is painted in the right order
//
// Every face is then cut to the box rather than flattened onto its walls.

import type { Range } from "../extract/spec.ts"
import type { Camera } from "./camera.ts"
import { clipPolygon, clipToBox } from "./clip.ts"
import type { Primitive } from "./scene.ts"
import type { GradientName } from "../style/heightmap.ts"
import { shadedFace } from "./shading.ts"
import type { Vec3 } from "./vec.ts"

// How many times a steep cell may be split into four.
const MAX_SPLITS = 2
// A cell climbing more than this share of the box's height is steep.
const STEEP = 0.25

export interface SurfaceMesh {
  f: (x: number, y: number) => number
  xs: number[]
  ys: number[]
  /** f on the grid: zs[i][j] at (xs[i], ys[j]). */
  zs: number[][]
  /** One colour, or null to colour by height. */
  color: string | null
  /** The other surfaces in the plot, to cut faces where they cross. */
  others: ((x: number, y: number) => number)[]
}

export function surfaceFaces(mesh: SurfaceMesh, camera: Camera, gradient: GradientName): Primitive[] {
  const faces: Primitive[] = []
  const z = camera.box.z
  const { xs, ys, zs, f } = mesh
  const at = (x: number, y: number) => clean(f(x, y), z)
  for (let i = 0; i + 1 < xs.length; i++) {
    for (let j = 0; j + 1 < ys.length; j++) {
      const corners = [clean(zs[i][j], z), clean(zs[i + 1][j], z), clean(zs[i + 1][j + 1], z), clean(zs[i][j + 1], z)]
      cell(xs[i], xs[i + 1], ys[j], ys[j + 1], corners, 0)
    }
  }
  return faces

  /** One cell, corners anticlockwise from (x0, y0). */
  function cell(x0: number, x1: number, y0: number, y1: number, corners: number[], splits: number) {
    const quad: Vec3[] = [[x0, y0, corners[0]], [x1, y0, corners[1]], [x1, y1, corners[2]], [x0, y1, corners[3]]]
    const finite = corners.every(Number.isFinite)
    const steep = finite && Math.max(...corners) - Math.min(...corners) > STEEP * (z.max - z.min) && corners.some((c) => c >= z.min && c <= z.max)
    if (splits < MAX_SPLITS && (steep || !finite)) {
      const [xm, ym] = [(x0 + x1) / 2, (y0 + y1) / 2]
      const [bottom, right, top, left, middle] = [at(xm, y0), at(x1, ym), at(xm, y1), at(x0, ym), at(xm, ym)]
      cell(x0, xm, y0, ym, [corners[0], bottom, middle, left], splits + 1)
      cell(xm, x1, y0, ym, [bottom, corners[1], right, middle], splits + 1)
      cell(xm, x1, ym, y1, [middle, right, corners[2], top], splits + 1)
      cell(x0, xm, ym, y1, [left, middle, top, corners[3]], splits + 1)
      return
    }
    // The value halfway between two corners, along an edge or across the
    // middle for a diagonal, as is: an infinite value there marks a pole.
    const halfway = (p: number, q: number) => f((quad[p][0] + quad[q][0]) / 2, (quad[p][1] + quad[q][1]) / 2)
    const usable = (part: number[]) => {
      const heights = part.map((k) => quad[k][2])
      if (!heights.every(Number.isFinite) || spansBox(heights, z)) return false
      return part.every((k, n) => {
        const next = part[(n + 1) % part.length]
        return !crossesPole(quad[k][2], quad[next][2], halfway(k, next), z)
      })
    }
    if (usable([0, 1, 2, 3])) return emit(quad)
    // Split along the diagonal whose ends are both defined and closest in
    // height, keeping whichever half is fine.
    const diagonals = [[0, 2], [1, 3]].map(([a, b]) => ({ a, b, gap: Math.abs(quad[a][2] - quad[b][2]) }))
    const { a, b } = diagonals.sort((p, q) => (Number.isFinite(p.gap) ? p.gap : Infinity) - (Number.isFinite(q.gap) ? q.gap : Infinity))[0]
    for (const k of [0, 1, 2, 3].filter((k) => k !== a && k !== b)) {
      if (usable([a, k, b])) emit([quad[a], quad[k], quad[b]])
    }
  }

  /** Cuts a face where other surfaces cross it, then to the box. */
  function emit(polygon: Vec3[]) {
    let pieces = [polygon]
    for (const other of mesh.others) {
      const gap = (p: Vec3) => p[2] - other(p[0], p[1])
      pieces = pieces.flatMap((piece) => {
        const gaps = piece.map(gap)
        if (!gaps.every(Number.isFinite) || gaps.every((g) => g >= 0) || gaps.every((g) => g <= 0)) return [piece]
        return [clipPolygon(piece, gap), clipPolygon(piece, (p) => -gap(p))].filter((p) => p.length >= 3)
      })
    }
    for (const piece of pieces) {
      const inside = clipToBox(piece, camera.box)
      if (inside.length >= 3) faces.push(shadedFace(inside, mesh.color, camera, gradient))
    }
  }
}

/**
 * A value so far outside the box that the point sits on a pole, as 1/(x + y)
 * is at a grid point just off x = -y, counts as undefined: its sign there is
 * down to rounding.
 */
function clean(z: number, range: Range): number {
  return Math.abs(z - (range.min + range.max) / 2) > 1e6 * (range.max - range.min) ? NaN : z
}

/** Whether a face runs from below the box to above it, as across a pole. */
function spansBox(z: number[], range: Range): boolean {
  return Math.min(...z) < range.min && Math.max(...z) > range.max
}

/**
 * Whether an edge from height `a` to `b` crosses a pole, as 1/(x + y) does
 * along x = -y: the value halfway along heads off one way while an end has
 * shot out of the box the other way.
 */
function crossesPole(a: number, b: number, half: number, range: Range): boolean {
  if (half === Infinity || half === -Infinity) return true
  if (!Number.isFinite(half)) return false // undefined there: a hole, not a pole
  const [lo, hi] = [Math.min(a, b), Math.max(a, b)]
  const slack = 0.1 * (range.max - range.min)
  return (half < lo - slack && hi > range.max) || (half > hi + slack && lo < range.min)
}
