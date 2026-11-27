// 3D vectors for the 3D renderer.

export type Vec3 = [number, number, number]

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(...v) || 1
  return [v[0] / len, v[1] / len, v[2] / len]
}

/** The normal of a polygon that may not be flat (Newell's method). */
export function faceNormal(points: Vec3[]): Vec3 {
  const n: Vec3 = [0, 0, 0]
  points.forEach((p, k) => {
    const q = points[(k + 1) % points.length]
    n[0] += (p[1] - q[1]) * (p[2] + q[2])
    n[1] += (p[2] - q[2]) * (p[0] + q[0])
    n[2] += (p[0] - q[0]) * (p[1] + q[1])
  })
  return normalize(n)
}
