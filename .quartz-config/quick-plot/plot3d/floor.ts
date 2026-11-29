// Contour lines under a surface, drawn on the floor of the box and coloured
// by height, for "contour: floor". They're painted with the surface, so the
// surface hides the parts of them it passes over.

import { contour, contourLevels } from "../sample/contour.ts"
import { type GradientName, heightShade } from "../style/heightmap.ts"
import type { Camera } from "./camera.ts"
import { clipSegment } from "./clip.ts"
import type { SurfaceMesh } from "./mesh.ts"
import type { Primitive } from "./scene.ts"

export function floorContours(meshes: SurfaceMesh[], levels: number | number[] | null, camera: Camera, gradient: GradientName): Primitive[] {
  const { z } = camera.box
  const floor = camera.fromBelow ? z.max : z.min
  const out: Primitive[] = []
  for (const mesh of meshes) {
    for (const level of contourLevels(z.min, z.max, levels)) {
      const { light: color, dark } = heightShade((level - z.min) / (z.max - z.min), gradient)
      for (const line of contour({ xs: mesh.xs, ys: mesh.ys, values: mesh.zs }, level, mesh.f)) {
        for (let i = 1; i < line.length; i++) {
          const seg = clipSegment([line[i - 1][0], line[i - 1][1], floor], [line[i][0], line[i][1], floor], camera.box)
          if (seg) out.push({ kind: "line", points: [camera.toBox(seg[0]), camera.toBox(seg[1])], color, dark, width: 1.2 })
        }
      }
    }
  }
  return out
}
