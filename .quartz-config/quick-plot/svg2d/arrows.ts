// A vector field's arrows: a shaft from each point and a filled head at the
// tip, sized in pixels so heads look the same on any axes. All of a curve's
// shafts are one path and all its heads another, to keep the SVG small.

import type { Curve } from "./types.ts"
import { r } from "./util.ts"

export function fieldArrows(curve: Curve, index: number, sx: (x: number) => number, sy: (y: number) => number): string {
  let shafts = ""
  let heads = ""
  for (const { x, y, tx, ty } of curve.arrows ?? []) {
    const [x0, y0, x1, y1] = [sx(x), sy(y), sx(tx), sy(ty)]
    const length = Math.hypot(x1 - x0, y1 - y0)
    if (!(length >= 1)) continue
    const [ux, uy] = [(x1 - x0) / length, (y1 - y0) / length]
    // A head in proportion to the line, but no more than half the arrow.
    const head = Math.min(4 + 1.6 * curve.width, 0.5 * length)
    const half = 0.5 * head
    const [nx, ny] = [x1 - ux * head, y1 - uy * head]
    shafts += `M${r(x0)} ${r(y0)}L${r(nx)} ${r(ny)}`
    heads += `M${r(x1)} ${r(y1)}L${r(nx - uy * half)} ${r(ny + ux * half)}L${r(nx + uy * half)} ${r(ny - ux * half)}Z`
  }
  return (
    `<g class="qp-s${index}" color="${curve.color.light}">` +
    `<path d="${shafts}" stroke="currentColor" stroke-width="${curve.width}" stroke-linecap="butt"/>` +
    `<path d="${heads}" fill="currentColor" stroke="none"/>` +
    `</g>`
  )
}
