// Where things go on a 2D plot: the plot area, leaving room for tick labels,
// axis labels and the title, and the mapping from axis space to pixels.

import type { Tick } from "../style/ticks.ts"
import type { Frame } from "./types.ts"
import { FONT, HEIGHT, TICK, WIDTH } from "./util.ts"

export interface Canvas {
  frame: Frame
  /** The plot area, in pixels. */
  plot: { x0: number; x1: number; y0: number; y1: number }
  sx: (x: number) => number
  sy: (y: number) => number
  /** Pulls a far-off value in before scaling; the clip path hides it anyway. */
  clampY: (y: number) => number
  /** The clip path that keeps curves inside the plot area. */
  clipId: string
}

export function layout(frame: Frame, yTicks: Tick[]): Canvas {
  const longest = Math.max(...yTicks.map((t) => t.label.length), 1)
  const left = 14 + TICK + longest * FONT * 0.6 + (frame.yLabel ? FONT * 1.6 : 0)
  const top = frame.title ? FONT * 2.6 : 14
  const bottom = 14 + TICK + FONT * 1.2 + (frame.xLabel ? FONT * 1.6 : 0)
  const plot = { x0: left, x1: WIDTH - 18, y0: top, y1: HEIGHT - bottom }
  const ySpan = frame.y.max - frame.y.min
  return {
    frame,
    plot,
    sx: (x) => plot.x0 + ((x - frame.x.min) / (frame.x.max - frame.x.min)) * (plot.x1 - plot.x0),
    sy: (y) => plot.y1 - ((y - frame.y.min) / ySpan) * (plot.y1 - plot.y0),
    clampY: (y) => Math.min(frame.y.max + 2 * ySpan, Math.max(frame.y.min - 2 * ySpan, y)),
    clipId: `qp-clip-${frame.id}`,
  }
}
