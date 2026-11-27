// Shaded areas: each run of [x, top, bottom] closed into a polygon, filled
// lightly in its colour, and outlined for a Riemann sum's rectangles.

import type { Canvas } from "./layout.ts"
import type { Area } from "./types.ts"
import { r } from "./util.ts"

export function areaLayer({ sx, sy, clampY, clipId }: Canvas, areas: Area[], classes: string[]): string {
  if (areas.length === 0) return ""
  const shapes = areas.map((area, i) => {
    const d = area.runs
      .map((run) => {
        const top = run.map(([x, y], j) => `${j ? "L" : "M"}${r(sx(x))} ${r(sy(clampY(y)))}`).join("")
        const bottom = [...run].reverse().map(([x, , y]) => `L${r(sx(x))} ${r(sy(clampY(y)))}`).join("")
        return `${top}${bottom}Z`
      })
      .join("")
    const outline = area.outline ? ` stroke="currentColor" stroke-opacity="0.7" stroke-width="1"` : ""
    return `<path class="${classes[i]}" color="${area.color.light}" d="${d}" fill="currentColor" fill-opacity="0.22"${outline}/>`
  })
  return `<g clip-path="url(#${clipId})" stroke="none">${shapes.join("")}</g>`
}
