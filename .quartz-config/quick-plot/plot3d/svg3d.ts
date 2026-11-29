// Assembles a 3D plot's SVG: the title and legend at the top, then the box's
// walls, the scene of surfaces, curves and markers, and the axes.

import type { View } from "../extract/spec.ts"
import { richText } from "../style/rich.ts"
import { esc, FONT, r } from "../svg2d/util.ts"
import { axes, type Labels, walls } from "./box.ts"
import { type Box, type Camera, makeCamera } from "./camera.ts"
import { type Entry, legend, ROW } from "./legend.ts"
import { DARK_CSS, paint, type Primitive } from "./scene.ts"

export const DEFAULT_VIEW: View = { elevation: 28, azimuth: -55 }

const WIDTH = 640
const HEIGHT = 520

export interface Frame3d {
  box: Box
  title: string | null
  labels: Labels
  grid: boolean
  /** Shown above the box; empty for none. */
  entries: Entry[]
  view: View
}

/** The camera for a frame: the box fitted below the title and legend. */
export function cameraFor(frame: Frame3d): Camera {
  const top = (frame.title ? FONT * 2.6 : 16) + frame.entries.length * ROW + 18
  return makeCamera(frame.box, frame.view, { x0: 70, x1: WIDTH - 70, y0: top, y1: HEIGHT - 56 })
}

export function renderSpaceSvg(frame: Frame3d, camera: Camera, primitives: Primitive[]): string {
  const label = frame.title ? richText(frame.title, FONT).plain : frame.entries.map((e) => richText(e.label, FONT).plain).join("; ")
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${esc(label)}" class="quick-plot-svg" font-size="${FONT}">`,
    primitives.some((p) => p.kind !== "marker" && p.dark) || frame.entries.some((e) => e.dark) ? `<style>${DARK_CSS}</style>` : "",
    frame.title ? `<text x="${WIDTH / 2}" y="${r(FONT * 1.4)}" text-anchor="middle" font-size="${FONT * 1.15}" fill="currentColor">${richText(frame.title, FONT * 1.15).svg}</text>` : "",
    walls(camera, frame.grid),
    paint(primitives, camera),
    axes(camera, frame.labels),
    frame.entries.length ? legend(frame.entries, frame.title ? FONT * 2.6 : 16) : "",
    `</svg>`,
  ].join("")
}
