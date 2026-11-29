// The view of a 3D plot. Data points go into box coordinates, where x and y
// run from -0.5 to 0.5 and z over BOX_HEIGHT, then are projected straight
// onto the screen (no perspective) from the view's elevation and azimuth,
// scaled to fit the box in the space left for it.

import type { Range, View } from "../extract/spec.ts"
import type { Vec3 } from "./vec.ts"

export const BOX_HEIGHT = 0.7

export interface Box {
  x: Range
  y: Range
  z: Range
}

export interface ScreenPoint {
  x: number
  y: number
  /** Away from the viewer: larger is farther. */
  depth: number
}

export interface Camera {
  box: Box
  /** Box coordinates of a data point. */
  toBox: (p: Vec3) => Vec3
  /** Where a box point lands on the screen. */
  screen: (p: Vec3) => ScreenPoint
  /** Seen from below: the floor is then at the top of the box. */
  fromBelow: boolean
  /** The direction away from the viewer, in box coordinates. */
  away: Vec3
}

export function makeCamera(box: Box, view: View, area: { x0: number; x1: number; y0: number; y1: number }): Camera {
  const A = (view.azimuth * Math.PI) / 180
  const E = (view.elevation * Math.PI) / 180
  const [cosA, sinA, cosE, sinE] = [Math.cos(A), Math.sin(A), Math.cos(E), Math.sin(E)]
  // u to the right, v up, depth away from the viewer.
  const project = ([X, Y, Z]: Vec3) => {
    const x1 = X * cosA - Y * sinA
    const y1 = X * sinA + Y * cosA
    return { u: x1, v: y1 * sinE + Z * cosE, depth: y1 * cosE - Z * sinE }
  }

  // Fit the box's outline into the area.
  const h = BOX_HEIGHT / 2
  const corners: Vec3[] = []
  for (const X of [-0.5, 0.5]) for (const Y of [-0.5, 0.5]) for (const Z of [-h, h]) corners.push([X, Y, Z])
  const projected = corners.map(project)
  const [uMin, uMax] = [Math.min(...projected.map((p) => p.u)), Math.max(...projected.map((p) => p.u))]
  const [vMin, vMax] = [Math.min(...projected.map((p) => p.v)), Math.max(...projected.map((p) => p.v))]
  const scale = Math.min((area.x1 - area.x0) / (uMax - uMin), (area.y1 - area.y0) / (vMax - vMin))
  const cx = (area.x0 + area.x1) / 2
  const cy = (area.y0 + area.y1) / 2

  return {
    box,
    toBox: ([x, y, z]) => [
      (x - box.x.min) / (box.x.max - box.x.min) - 0.5,
      (y - box.y.min) / (box.y.max - box.y.min) - 0.5,
      ((z - box.z.min) / (box.z.max - box.z.min) - 0.5) * BOX_HEIGHT,
    ],
    screen: (p) => {
      const q = project(p)
      return { x: cx + (q.u - (uMin + uMax) / 2) * scale, y: cy - (q.v - (vMin + vMax) / 2) * scale, depth: q.depth }
    },
    fromBelow: E < 0,
    // The direction depth grows along, from project above.
    away: [sinA * cosE, cosA * cosE, -sinE],
  }
}
