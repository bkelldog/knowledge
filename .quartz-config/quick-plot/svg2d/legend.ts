// The legend: a key and label for each curve listed, in whichever corner of
// the plot the curves pass through least.

import { richText } from "../style/rich.ts"
import type { Curve } from "./types.ts"
import { FONT, lineStyle, r } from "./util.ts"

export function legend(curves: Curve[], sx: (x: number) => number, sy: (y: number) => number, plot: { x0: number; x1: number; y0: number; y1: number }): string {
  // Each keeps its index, which names its colour class.
  const listed = curves.map((curve, index) => ({ curve, index })).filter(({ curve }) => curve.inLegend !== false)
  if (listed.length === 0) return ""
  const lineHeight = FONT * 1.45
  const labels = listed.map(({ curve }) => richText(curve.label, FONT))
  const width = 34 + Math.max(...labels.map((l) => l.length)) * FONT * 0.55
  const height = listed.length * lineHeight + 8
  const pad = 10

  const corners = [
    { x: plot.x0 + pad, y: plot.y0 + pad },
    { x: plot.x1 - pad - width, y: plot.y0 + pad },
    { x: plot.x0 + pad, y: plot.y1 - pad - height },
    { x: plot.x1 - pad - width, y: plot.y1 - pad - height },
  ]
  const crowding = corners.map((c) => {
    let n = 0
    for (const curve of curves) {
      // An impulse arrow counts as points along its length.
      const arrows = curve.impulses.map(({ x, weight }) => Array.from({ length: 21 }, (_, k): [number, number] => [x, (weight * k) / 20]))
      const stems = (curve.stems ?? []).map(({ x, y }) => Array.from({ length: 11 }, (_, k): [number, number] => [x, (y * k) / 10]))
      for (const piece of [...curve.pieces, ...arrows, ...stems]) {
        for (const [x, y] of piece) {
          const px = sx(x)
          const py = sy(y)
          if (px >= c.x - 4 && px <= c.x + width + 4 && py >= c.y - 4 && py <= c.y + height + 4) n++
        }
      }
    }
    return n
  })
  const best = corners[crowding.indexOf(Math.min(...crowding))]

  const rows = listed.map(({ curve, index: i }, row) => {
    const y = best.y + 4 + lineHeight * (row + 0.5)
    // A discrete signal's key is a small stem; a curve's is a line.
    const key = curve.stems?.length
      ? `<g class="qp-s${i}" color="${curve.color.light}"><path d="M${r(best.x + 15)} ${r(y + 5)}V${r(y - 3)}" stroke="currentColor" stroke-width="1.5"/><circle cx="${r(best.x + 15)}" cy="${r(y - 3)}" r="3" fill="currentColor"/></g>`
      : `<path class="qp-s${i}" color="${curve.color.light}" d="M${r(best.x + 4)} ${r(y)}h22" stroke="currentColor" stroke-linecap="round"${lineStyle({ ...curve, width: Math.min(curve.width, 4) })}/>`
    return key + `<text x="${r(best.x + 32)}" y="${r(y + FONT * 0.35)}" fill="currentColor">${labels[row].svg}</text>`
  })
  return `<g class="quick-plot-legend">${rows.join("")}</g>`
}
