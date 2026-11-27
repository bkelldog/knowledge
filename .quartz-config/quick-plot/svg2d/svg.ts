// Draws a 2D plot as a standalone SVG string, layer by layer: shading, the
// frame and grid, lines, curves, dots, marks and the legend. Axes and text
// use currentColor, so the plot follows the light or dark theme of the page
// around it; text inherits the page's font. Each colour has a light and a
// dark version, switched by a small stylesheet inside the SVG.

import { themeCss } from "../style/color.ts"
import { richText } from "../style/rich.ts"
import { ticks } from "../style/ticks.ts"
import { lineLayer, markLayer } from "./annotations.ts"
import { areaLayer } from "./areas.ts"
import { gridLayer, labelLayer, tickLayer } from "./axes.ts"
import { curveLayer, dotLayer } from "./curves.ts"
import { layout } from "./layout.ts"
import { legend } from "./legend.ts"
import type { Curve, Extras, Frame } from "./types.ts"
import { esc, FONT, HEIGHT, r, WIDTH } from "./util.ts"

export function renderSvg(curves: Curve[], frame: Frame, extras: Extras = { areas: [], annotations: [] }): string {
  const xTicks = ticks(frame.x.min, frame.x.max, 8, frame.x.piTicks, frame.x.log)
  const yTicks = ticks(frame.y.min, frame.y.max, 6, frame.y.piTicks, frame.y.log)
  const canvas = layout(frame, yTicks)
  const { plot } = canvas

  // Each colour gets a class, qp-s0, qp-s1, …: curves first, then shading and marks.
  const palette = curves.map((c) => c.color)
  const classOf = (color: { light: string; dark: string }) => {
    palette.push(color)
    return `qp-s${palette.length - 1}`
  }
  const areaClasses = extras.areas.map((a) => classOf(a.color))
  const markClasses = extras.annotations.map((a) => (a.color ? classOf(a.color) : null))

  const label = frame.title ? richText(frame.title, FONT).plain : curves.filter((c) => c.inLegend !== false).map((c) => richText(c.label, FONT).plain).join("; ")
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${esc(label)}" class="quick-plot-svg qp-${frame.id}" font-size="${FONT}">`,
    `<style>${themeCss(`qp-${frame.id}`, palette, frame.followSystemTheme)}</style>`,
    `<defs><clipPath id="${canvas.clipId}"><rect x="${r(plot.x0)}" y="${r(plot.y0)}" width="${r(plot.x1 - plot.x0)}" height="${r(plot.y1 - plot.y0)}"/></clipPath></defs>`,
    // Shading goes under everything else.
    areaLayer(canvas, extras.areas, areaClasses),
    gridLayer(canvas, xTicks, yTicks),
    tickLayer(canvas, xTicks.filter((t) => !t.minor), yTicks.filter((t) => !t.minor)),
    labelLayer(canvas),
    lineLayer(canvas, extras.annotations, markClasses),
    curveLayer(canvas, curves),
    dotLayer(canvas, curves),
    markLayer(canvas, extras.annotations, markClasses),
    frame.legend ? legend(curves, canvas.sx, canvas.sy, plot) : "",
    `</svg>`,
  ].join("")
}
