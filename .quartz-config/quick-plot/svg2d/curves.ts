// Curves: their lines, impulse arrows, stems and vector field arrows, then the dots that go on
// top: stem heads, and dots at jumps and at the ends of a condition. Each
// curve's colour comes from its class, qp-s0, qp-s1, …; the color attribute
// is the fallback without the stylesheet.

import { fieldArrows } from "./arrows.ts"
import { impulseArrows } from "./impulses.ts"
import type { Canvas } from "./layout.ts"
import type { Curve } from "./types.ts"
import { BACKGROUND, lineStyle, r } from "./util.ts"

export function curveLayer({ frame, sx, sy, clampY, clipId }: Canvas, curves: Curve[]): string {
  const parts: string[] = []
  curves.forEach((curve, i) => {
    const d = curve.pieces.map((piece) => piece.map(([x, y], j) => `${j ? "L" : "M"}${r(sx(x))} ${r(sy(clampY(y)))}`).join("")).join("")
    if (d) parts.push(`<path class="qp-s${i}" color="${curve.color.light}" d="${d}" stroke="currentColor"${lineStyle(curve)}/>`)
    if (curve.impulses.length) parts.push(impulseArrows(curve, i, sx, sy))
    if (curve.arrows?.length) parts.push(fieldArrows(curve, i, sx, sy))
    if (curve.stems?.length) {
      // Stems rise from 0, or from the bottom of a log axis.
      const base = sy(frame.y.log ? frame.y.min : Math.min(frame.y.max, Math.max(frame.y.min, 0)))
      const stems = curve.stems.map((s) => `M${r(sx(s.x))} ${r(base)}V${r(sy(clampY(s.y)))}`).join("")
      parts.push(`<path class="qp-s${i}" color="${curve.color.light}" d="${stems}" stroke="currentColor" stroke-width="${Math.min(curve.width, 2)}"/>`)
    }
  })
  return `<g clip-path="url(#${clipId})" fill="none" stroke-linejoin="round" stroke-linecap="round">${parts.join("")}</g>`
}

/** Stem heads, and dots at jumps and ends: filled, or hollow (filled with the page background). */
export function dotLayer({ plot, sx, sy }: Canvas, curves: Curve[]): string {
  const visible = (y: number) => y >= plot.y0 - 1 && y <= plot.y1 + 1
  const parts: string[] = []
  curves.forEach((curve, i) => {
    if (curve.stems?.length) {
      const radius = r(1.5 + curve.width)
      const heads = curve.stems.filter((s) => visible(sy(s.y))).map((s) => `<circle cx="${r(sx(s.x))}" cy="${r(sy(s.y))}" r="${radius}"/>`)
      parts.push(`<g class="qp-s${i}" color="${curve.color.light}" fill="currentColor">${heads.join("")}</g>`)
    }
    const dots = curve.markers
      .filter((m) => visible(sy(m.y)))
      .map((m) => `<circle cx="${r(sx(m.x))}" cy="${r(sy(m.y))}" r="${r(2 + curve.width)}"${m.open ? ` style="fill: ${BACKGROUND}"` : ` fill="currentColor"`}/>`)
    if (dots.length) parts.push(`<g class="qp-s${i}" color="${curve.color.light}" stroke="currentColor" stroke-width="${Math.min(curve.width, 3)}">${dots.join("")}</g>`)
  })
  return parts.join("")
}
