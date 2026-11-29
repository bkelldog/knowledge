// Colouring a face: its surface's colour, or a colour by height, shaded by a
// light above and to one side so the surface's shape shows.

import { type GradientName, heightDarkRgb, heightRgb, hexToRgb, toHex } from "../style/heightmap.ts"
import type { Camera } from "./camera.ts"
import type { Primitive } from "./scene.ts"
import { dot, faceNormal, normalize, type Vec3 } from "./vec.ts"

const LIGHT = normalize([-0.45, -0.55, 0.7])

/** A face from a polygon in data coordinates; `color` null colours it by height. */
export function shadedFace(polygon: Vec3[], color: string | null, camera: Camera, gradient: GradientName): Primitive {
  const points = polygon.map(camera.toBox)
  // Lambert shading; either side of the face may be the one in view.
  const shade = 0.6 + 0.4 * Math.abs(dot(faceNormal(points), LIGHT))
  const { z } = camera.box
  const t = (polygon.reduce((sum, p) => sum + p[2], 0) / polygon.length - z.min) / (z.max - z.min)
  const shaded = (rgb: [number, number, number]) => toHex(rgb.map((c) => c * shade) as [number, number, number])
  if (color) return { kind: "face", points, fill: shaded(hexToRgb(color)) }
  const dark = heightDarkRgb(t, gradient)
  return { kind: "face", points, fill: shaded(heightRgb(t, gradient)), dark: dark && shaded(dark) }
}
