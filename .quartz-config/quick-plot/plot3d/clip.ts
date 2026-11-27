// Cutting polygons and segments, in data coordinates: to the box, at a
// height, or where one surface passes through another.

import type { Box } from "./camera.ts"
import type { Vec3 } from "./vec.ts"

/** The part of a polygon where `value` is at least 0, cut where it crosses 0 along each edge. */
export function clipPolygon(polygon: Vec3[], value: (p: Vec3) => number): Vec3[] {
  const values = polygon.map(value)
  const out: Vec3[] = []
  polygon.forEach((p, k) => {
    const next = (k + 1) % polygon.length
    const [a, b] = [values[k], values[next]]
    if (a >= 0) out.push(p)
    if (a >= 0 !== b >= 0) {
      const q = polygon[next]
      const t = a / (a - b)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t])
    }
  })
  return out
}

/** The six faces of the box, as functions that are at least 0 inside it. */
function walls(box: Box): ((p: Vec3) => number)[] {
  return [
    (p) => p[0] - box.x.min,
    (p) => box.x.max - p[0],
    (p) => p[1] - box.y.min,
    (p) => box.y.max - p[1],
    (p) => p[2] - box.z.min,
    (p) => box.z.max - p[2],
  ]
}

/** The part of a polygon inside the box; the rest is cut off rather than flattened onto its walls. */
export function clipToBox(polygon: Vec3[], box: Box): Vec3[] {
  return walls(box).reduce((p, wall) => (p.length >= 3 ? clipPolygon(p, wall) : p), polygon)
}

/** The part of a segment inside the box, or null. */
export function clipSegment(a: Vec3, b: Vec3, box: Box): [Vec3, Vec3] | null {
  let [t0, t1] = [0, 1]
  for (const wall of walls(box)) {
    const [va, vb] = [wall(a), wall(b)]
    if (va < 0 && vb < 0) return null
    if (va < 0) t0 = Math.max(t0, va / (va - vb))
    if (vb < 0) t1 = Math.min(t1, va / (va - vb))
  }
  if (t0 >= t1) return null
  const at = (t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  return [at(t0), at(t1)]
}
