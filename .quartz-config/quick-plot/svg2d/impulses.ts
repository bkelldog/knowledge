// Arrows from 0 to each impulse's weight, as in a textbook, with the weight
// written beside the head when it isn't 1.

import type { Curve } from "./types.ts"
import { esc, FONT, r } from "./util.ts"

export function impulseArrows(curve: Curve, index: number, sx: (x: number) => number, sy: (y: number) => number): string {
  const head = 5 + 1.5 * curve.width
  const shapes = curve.impulses.map(({ x, weight }) => {
    const px = sx(x)
    const base = sy(0)
    const tip = sy(weight)
    const dir = tip < base ? 1 : -1 // +1 when the arrow points up the page
    const neck = tip + dir * Math.min(head * 1.6, Math.abs(base - tip))
    const shaft = `<path d="M${r(px)} ${r(base)}V${r(neck)}" stroke="currentColor" stroke-width="${curve.width}" stroke-linecap="butt"/>`
    const arrow = `<path d="M${r(px)} ${r(tip)}L${r(px - head)} ${r(neck)}L${r(px + head)} ${r(neck)}Z" fill="currentColor" stroke="none"/>`
    const text = weight === 1 ? "" : `<text x="${r(px + head + 4)}" y="${r(tip + dir * FONT * 0.8)}" fill="currentColor" stroke="none">(${esc(formatWeight(weight))})</text>`
    return shaft + arrow + text
  })
  return `<g class="qp-s${index}" color="${curve.color.light}">${shapes.join("")}</g>`
}

const formatWeight = (w: number) => String(Number(w.toPrecision(3))).replace("-", "−")
