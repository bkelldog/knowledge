// The plot's frame: grid lines, the lines through zero, the border, tick
// marks and their labels, the axis labels and the title.

import { richText } from "../style/rich.ts"
import type { Tick } from "../style/ticks.ts"
import type { Canvas } from "./layout.ts"
import { esc, FONT, HEIGHT, italic, r, TICK } from "./util.ts"

/** Grid, zero lines and border, drawn under the curves. */
export function gridLayer({ frame, plot, sx, sy }: Canvas, xTicks: Tick[], yTicks: Tick[]): string {
  const parts: string[] = []
  if (frame.grid) {
    const lines = (minor: boolean) => [
      ...xTicks.filter((t) => !!t.minor === minor).map((t) => `M${r(sx(t.value))} ${r(plot.y0)}V${r(plot.y1)}`),
      ...yTicks.filter((t) => !!t.minor === minor).map((t) => `M${r(plot.x0)} ${r(sy(t.value))}H${r(plot.x1)}`),
    ]
    parts.push(`<path d="${lines(false).join("")}" stroke="currentColor" stroke-opacity="0.12" fill="none"/>`)
    const minor = lines(true)
    if (minor.length) parts.push(`<path d="${minor.join("")}" stroke="currentColor" stroke-opacity="0.06" fill="none"/>`)
  }
  // A log axis has no zero.
  const zero: string[] = []
  if (!frame.x.log && frame.x.min < 0 && frame.x.max > 0) zero.push(`M${r(sx(0))} ${r(plot.y0)}V${r(plot.y1)}`)
  if (!frame.y.log && frame.y.min < 0 && frame.y.max > 0) zero.push(`M${r(plot.x0)} ${r(sy(0))}H${r(plot.x1)}`)
  if (zero.length) parts.push(`<path d="${zero.join("")}" stroke="currentColor" stroke-opacity="0.5" fill="none"/>`)
  parts.push(`<path d="M${r(plot.x0)} ${r(plot.y0)}V${r(plot.y1)}H${r(plot.x1)}" stroke="currentColor" stroke-opacity="0.8" fill="none"/>`)
  return parts.join("")
}

/** Tick marks and their labels along the bottom and left of the plot. */
export function tickLayer({ plot, sx, sy }: Canvas, xTicks: Tick[], yTicks: Tick[]): string {
  const marks = [
    ...xTicks.map((t) => `M${r(sx(t.value))} ${r(plot.y1)}v${TICK}`),
    ...yTicks.map((t) => `M${r(plot.x0)} ${r(sy(t.value))}h${-TICK}`),
  ]
  const labels = [
    ...xTicks.map((t) => `<text x="${r(sx(t.value))}" y="${r(plot.y1 + TICK + FONT * 1.1)}" text-anchor="middle">${esc(t.label)}</text>`),
    ...yTicks.map((t) => `<text x="${r(plot.x0 - TICK - 4)}" y="${r(sy(t.value) + FONT * 0.35)}" text-anchor="end">${esc(t.label)}</text>`),
  ]
  return `<path d="${marks.join("")}" stroke="currentColor" stroke-opacity="0.8"/><g fill="currentColor" fill-opacity="0.85">${labels.join("")}</g>`
}

/** The title above the plot, and the axis labels below and beside it. */
export function labelLayer({ frame, plot }: Canvas): string {
  const parts: string[] = []
  if (frame.title) {
    parts.push(`<text x="${r((plot.x0 + plot.x1) / 2)}" y="${r(FONT * 1.4)}" text-anchor="middle" font-size="${FONT * 1.15}" fill="currentColor">${richText(frame.title, FONT * 1.15).svg}</text>`)
  }
  if (frame.xLabel) {
    parts.push(`<text x="${r((plot.x0 + plot.x1) / 2)}" y="${r(HEIGHT - 10)}" text-anchor="middle" fill="currentColor"${italic(frame.xLabel)}>${richText(frame.xLabel, FONT).svg}</text>`)
  }
  if (frame.yLabel) {
    const cx = FONT
    const cy = (plot.y0 + plot.y1) / 2
    parts.push(`<text x="${r(cx)}" y="${r(cy)}" text-anchor="middle" transform="rotate(-90 ${r(cx)} ${r(cy)})" fill="currentColor"${italic(frame.yLabel)}>${richText(frame.yLabel, FONT).svg}</text>`)
  }
  return parts.join("")
}
