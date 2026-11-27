// Points, labels, crosses for poles, and the labels of vertical and horizontal lines.

import { richText } from "../style/rich.ts"
import type { Canvas } from "./layout.ts"
import type { Annotation } from "./types.ts"
import { BACKGROUND, FONT, lineStyle, r } from "./util.ts"

export const colorAttrs = (a: Annotation, cls: string | null) => (a.color && cls ? ` class="${cls}" color="${a.color.light}"` : "")

/** Text with a halo of page background, so it reads over curves and grid. */
const haloText = (x: number, y: number, anchor: string, text: string) =>
  `<text x="${r(x)}" y="${r(y)}" text-anchor="${anchor}" fill="currentColor" style="stroke: ${BACKGROUND}; stroke-width: 3px; stroke-linejoin: round; paint-order: stroke">${richText(text, FONT).svg}</text>`

/** A point with its label, a label alone, or the label of a line. */
export function annotation(a: Annotation, cls: string | null, sx: (x: number) => number, sy: (y: number) => number, plot: { x0: number; x1: number; y0: number; y1: number }): string | null {
  const textWidth = (a.text ? richText(a.text, FONT).length : 0) * FONT * 0.55
  if (a.kind === "vline" || a.kind === "hline") {
    if (!a.text) return null
    if (a.kind === "vline") {
      const px = sx(a.x)
      if (px < plot.x0 - 1 || px > plot.x1 + 1) return null
      const right = a.position === "left" ? false : a.position === "right" || px + 4 + textWidth <= plot.x1
      return `<g${colorAttrs(a, cls)}>${haloText(right ? px + 4 : px - 4, plot.y0 + FONT + 2, right ? "start" : "end", a.text)}</g>`
    }
    const py = sy(a.y)
    if (py < plot.y0 - 1 || py > plot.y1 + 1) return null
    const below = a.position === "below" || (a.position !== "above" && py - FONT - 4 < plot.y0)
    return `<g${colorAttrs(a, cls)}>${haloText(plot.x1 - 4, below ? py + FONT + 2 : py - 5, "end", a.text)}</g>`
  }

  const px = sx(a.x)
  const py = sy(a.y)
  if (px < plot.x0 - 1 || px > plot.x1 + 1 || py < plot.y0 - 1 || py > plot.y1 + 1) return null
  const parts: string[] = []
  const gap = a.kind === "point" || a.kind === "cross" ? 6 + a.width : 0
  if (a.kind === "cross") {
    const k = 3 + a.width
    parts.push(`<path d="M${r(px - k)} ${r(py - k)}L${r(px + k)} ${r(py + k)}M${r(px - k)} ${r(py + k)}L${r(px + k)} ${r(py - k)}" stroke="currentColor" stroke-width="${Math.min(a.width, 3)}" stroke-linecap="round"/>`)
  }
  if (a.kind === "point") {
    const fill = a.open ? ` style="fill: ${BACKGROUND}"` : ` fill="currentColor"`
    parts.push(`<circle cx="${r(px)}" cy="${r(py)}" r="${r(2 + a.width)}"${fill} stroke="currentColor" stroke-width="${Math.min(a.width, 3)}"/>`)
  }
  if (a.text) {
    // Above and to the right unless told otherwise, or there's no room.
    let position = a.position
    if (!position) position = py - gap - FONT < plot.y0 ? "below" : "above"
    const leftward = a.position === "left" || (a.position !== "right" && px + gap + textWidth > plot.x1)
    const [x, y, anchor] =
      position === "left" ? [px - gap, py + FONT * 0.35, "end"]
      : position === "right" ? [px + gap, py + FONT * 0.35, "start"]
      : a.kind === "label" ? [px, position === "above" ? py : py + FONT, "middle"]
      : [leftward ? px - gap * 0.7 : px + gap * 0.7, position === "above" ? py - gap * 0.7 : py + gap * 0.7 + FONT * 0.8, leftward ? "end" : "start"]
    parts.push(haloText(x as number, y as number, anchor as string, a.text))
  }
  return `<g${colorAttrs(a, cls)}>${parts.join("")}</g>`
}

/** Vertical and horizontal lines, drawn under the curves. */
export function lineLayer({ frame, plot, sx, sy }: Canvas, annotations: Annotation[], classes: (string | null)[]): string {
  return annotations
    .map((a, i) => {
      if (a.kind !== "vline" && a.kind !== "hline") return ""
      const outside = a.kind === "vline" ? a.x < frame.x.min || a.x > frame.x.max : a.y < frame.y.min || a.y > frame.y.max
      if (outside) return ""
      const d = a.kind === "vline" ? `M${r(sx(a.x))} ${r(plot.y0)}V${r(plot.y1)}` : `M${r(plot.x0)} ${r(sy(a.y))}H${r(plot.x1)}`
      return `<path${colorAttrs(a, classes[i])} d="${d}" stroke="currentColor" fill="none"${a.color ? "" : ` stroke-opacity="0.6"`}${lineStyle(a)}/>`
    })
    .join("")
}

/** Points, crosses and labels, drawn on top of everything. */
export function markLayer({ plot, sx, sy }: Canvas, annotations: Annotation[], classes: (string | null)[]): string {
  return annotations.map((a, i) => annotation(a, classes[i], sx, sy, plot) ?? "").join("")
}
