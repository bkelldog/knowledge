// A transfer function over the s-plane in 3D: its poles (×) and zeros (○)
// marked on the floor, a dashed line rising from each pole, and the
// jω-axis, σ = 0, traced along the surface: the frequency response |H(jω)|.

import type { PlotSpec, Series } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"
import { polesAndZeros } from "../math/poles.ts"
import type { Camera } from "./camera.ts"
import { clipSegment } from "./clip.ts"
import type { Primitive } from "./scene.ts"
import type { Vec3 } from "./vec.ts"

const AXIS_SAMPLES = 400

export function splanePrimitives(series: Series, spec: PlotSpec, camera: Camera): Primitive[] {
  if (!series.transfer) return []
  const { x, y, z } = camera.box
  const floor = camera.fromBelow ? z.max : z.min
  const roof = camera.fromBelow ? z.min : z.max
  const out: Primitive[] = []
  const { poles, zeros } = polesAndZeros(series.transfer, spec.parameters, [spec.variable, spec.variable2!], [x.min, x.max], [y.min, y.max])
  for (const [re, im] of poles) {
    out.push({ kind: "marker", at: camera.toBox([re, im, floor]), shape: "cross", color: "currentColor" })
    out.push({ kind: "line", points: [camera.toBox([re, im, floor]), camera.toBox([re, im, roof])], color: "currentColor", width: 1, dashed: true })
  }
  for (const [re, im] of zeros) out.push({ kind: "marker", at: camera.toBox([re, im, floor]), shape: "ring", color: "currentColor" })

  // The jω-axis, where σ = 0, if it's on show.
  if (x.min <= 0 && x.max >= 0) {
    const f = compile(series.node)
    const scope = { ...spec.parameters, [spec.variable]: 0 }
    const points: Vec3[] = Array.from({ length: AXIS_SAMPLES + 1 }, (_, i) => {
      const w = y.min + ((y.max - y.min) * i) / AXIS_SAMPLES
      scope[spec.variable2!] = w
      return [0, w, f(scope)]
    })
    for (let i = 1; i < points.length; i++) {
      if (!points[i - 1].every(Number.isFinite) || !points[i].every(Number.isFinite)) continue
      const seg = clipSegment(points[i - 1], points[i], camera.box)
      if (seg) out.push({ kind: "line", points: [camera.toBox(seg[0]), camera.toBox(seg[1])], color: "currentColor", width: 2.5, lift: true })
    }
  }
  return out
}
