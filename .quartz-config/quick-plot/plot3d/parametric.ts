// 3D parametric curves, (x(t), y(t), z(t)), drawn as lines, and surfaces,
// (x(u, v), y(u, v), z(u, v)), drawn as shaded faces, like a sphere or a
// torus. Sampled before the box is known, since they may set its size.

import { LineError } from "../errors.ts"
import type { Path3d, PlotSpec } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"
import type { Camera } from "./camera.ts"
import { clipSegment, clipToBox } from "./clip.ts"
import type { Primitive } from "./scene.ts"
import type { GradientName } from "../style/heightmap.ts"
import { shadedFace } from "./shading.ts"
import type { Vec3 } from "./vec.ts"

const CURVE_SAMPLES = 1200
const SURFACE_CELLS = 40

export type Sampled3d = { kind: "curve"; pieces: Vec3[][] } | { kind: "surface"; grid: Vec3[][] }

export function sampleParametric(path: Path3d, spec: PlotSpec): Sampled3d {
  const coords = path.coords.map(compile)
  const scope = { ...spec.parameters }
  const point = (): Vec3 => coords.map((c) => c(scope)) as Vec3
  const finite = (p: Vec3) => p.every(Number.isFinite)
  const along = (k: number, i: number, n: number) => path.domains[k].min + ((path.domains[k].max - path.domains[k].min) * i) / n

  if (path.parameters.length === 1) {
    const pieces: Vec3[][] = [[]]
    for (let i = 0; i <= CURVE_SAMPLES; i++) {
      scope[path.parameters[0]] = along(0, i, CURVE_SAMPLES)
      const p = point()
      if (finite(p)) pieces[pieces.length - 1].push(p)
      else if (pieces[pieces.length - 1].length) pieces.push([])
    }
    const drawn = pieces.filter((p) => p.length > 1)
    if (drawn.length === 0) throw new LineError("The curve has no real values along its range.", path.line)
    return { kind: "curve", pieces: drawn }
  }
  const n = spec.resolution ?? SURFACE_CELLS
  const grid = Array.from({ length: n + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => {
      scope[path.parameters[0]] = along(0, i, n)
      scope[path.parameters[1]] = along(1, j, n)
      return point()
    }),
  )
  if (!grid.some((row) => row.some(finite))) throw new LineError("The surface has no real values along its ranges.", path.line)
  return { kind: "surface", grid }
}

/** Every point sampled, for fitting the box. */
export function pointsOf(sampled: Sampled3d): Vec3[] {
  return (sampled.kind === "curve" ? sampled.pieces.flat() : sampled.grid.flat()).filter((p) => p.every(Number.isFinite))
}

export function parametricPrimitives(sampled: Sampled3d, color: string | null, width: number, camera: Camera, gradient: GradientName): Primitive[] {
  const out: Primitive[] = []
  if (sampled.kind === "curve") {
    for (const piece of sampled.pieces) {
      for (let i = 1; i < piece.length; i++) {
        const seg = clipSegment(piece[i - 1], piece[i], camera.box)
        if (seg) out.push({ kind: "line", points: [camera.toBox(seg[0]), camera.toBox(seg[1])], color: color ?? "currentColor", width })
      }
    }
    return out
  }
  const { grid } = sampled
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let j = 0; j + 1 < grid[i].length; j++) {
      const quad = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]
      if (!quad.every((p) => p.every(Number.isFinite))) continue
      const inside = clipToBox(quad, camera.box)
      if (inside.length >= 3) out.push(shadedFace(inside, color, camera, gradient))
    }
  }
  return out
}
