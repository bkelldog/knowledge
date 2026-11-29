// Vector fields in space, drawn as arrows through the box: a shaft through
// each point and a flat head turned to face the viewer, painted with the rest of
// the scene so a surface in front hides the arrows behind it.

import { LineError } from "../errors.ts"
import type { Field, PlotSpec } from "../extract/spec.ts"
import { fieldLabel } from "../plot2d/fields.ts"
import { type Arrow, sampleArrows } from "../sample/arrows.ts"
import type { Box, Camera } from "./camera.ts"
import { clipSegment } from "./clip.ts"
import type { Primitive } from "./scene.ts"
import { normalize, type Vec3 } from "./vec.ts"
import type { Color } from "../style/style.ts"

// Arrows along each side of the box, unless density: says otherwise.
const SIDE = 7
// The head's length, as a share of the arrow and at most, in box units.
const HEAD_SHARE = 0.35
const HEAD_MAX = 0.045

export function sampleField(field: Field, spec: PlotSpec, box: Box): Arrow[] {
  const n = spec.density ?? SIDE
  // Centred on their points, so the arrows at the walls stay inside the box.
  const arrows = sampleArrows(field, spec, [box.x, box.y, box.z], [n, n, n], spec.arrows, true)
  if (arrows.length === 0) throw new LineError(`"${fieldLabel(field)}" has no real, nonzero values in the plotted range.`, field.line)
  return arrows
}

/** The arrows as lines and faces; `color` gives each arrow's colour from its size, 0 to 1. */
export function fieldPrimitives(arrows: Arrow[], color: (size: number) => Color, width: number, camera: Camera): Primitive[] {
  const out: Primitive[] = []
  for (const arrow of arrows) {
    const seg = clipSegment(arrow.from as Vec3, arrow.to as Vec3, camera.box)
    if (!seg) continue
    const [tail, tip] = seg.map(camera.toBox) as [Vec3, Vec3]
    const along: Vec3 = [tip[0] - tail[0], tip[1] - tail[1], tip[2] - tail[2]]
    const length = Math.hypot(...along)
    if (length < 1e-4) continue
    const { light: fill, dark } = color(arrow.size)
    // The head only where the arrow ends inside the box.
    const whole = seg[1].every((v, k) => Math.abs(v - arrow.to[k]) < 1e-9)
    const head = whole ? Math.min(HEAD_SHARE * length, HEAD_MAX) : 0
    const unit = along.map((v) => v / length) as Vec3
    const neck: Vec3 = [tip[0] - unit[0] * head, tip[1] - unit[1] * head, tip[2] - unit[2] * head]
    out.push({ kind: "line", points: [tail, neck], color: fill, dark, width })
    if (!head) continue
    // Across the arrow and across the line of sight, so the head is seen flat on.
    const side = cross(unit, camera.away)
    const across = Math.hypot(...side) < 1e-6 ? normalize(cross(unit, [0, 0, 1])) : normalize(side)
    const half = 0.45 * head
    out.push({
      kind: "face",
      points: [tip, neck.map((v, k) => v + across[k] * half) as Vec3, neck.map((v, k) => v - across[k] * half) as Vec3],
      fill,
      dark,
    })
  }
  return out
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
