// The box a 3D plot sits in: its back walls and floor, with grid lines, and
// ticks and labels along the front edges of the floor and a side edge.

import { richText } from "../style/rich.ts"
import { type Tick, ticks } from "../style/ticks.ts"
import { esc, FONT, italic, r, TICK } from "../svg2d/util.ts"
import { BOX_HEIGHT, type Camera } from "./camera.ts"
import type { Vec3 } from "./vec.ts"

export interface Labels {
  x: string | null
  y: string | null
  z: string | null
}

/** Which walls are at the back, as seen from the camera. */
function sides(camera: Camera) {
  const h = BOX_HEIGHT / 2
  const farther = (a: Vec3, b: Vec3) => (camera.screen(a).depth > camera.screen(b).depth ? a : b)
  const xb = farther([-0.5, 0, 0], [0.5, 0, 0])[0]
  const yb = farther([0, -0.5, 0], [0, 0.5, 0])[1]
  // Seen from below, the floor is the box's top.
  const zb = camera.fromBelow ? h : -h
  return { h, xb, yb, zb, xf: -xb, yf: -yb }
}

function boxTicks(camera: Camera) {
  const { x, y, z } = camera.box
  return {
    x: ticks(x.min, x.max, 5, x.piTicks),
    y: ticks(y.min, y.max, 5, y.piTicks),
    z: ticks(z.min, z.max, 5, z.piTicks),
    bx: (t: Tick) => camera.toBox([t.value, y.min, z.min])[0],
    by: (t: Tick) => camera.toBox([x.min, t.value, z.min])[1],
    bz: (t: Tick) => camera.toBox([x.min, y.min, t.value])[2],
  }
}

/** The back walls and floor, lightly filled, with grid lines at the ticks. */
export function walls(camera: Camera, grid: boolean): string {
  const { h, xb, yb, zb } = sides(camera)
  const t = boxTicks(camera)
  const pt = (p: Vec3) => {
    const s = camera.screen(p)
    return `${r(s.x)} ${r(s.y)}`
  }
  const line = (a: Vec3, b: Vec3) => `M${pt(a)}L${pt(b)}`
  const panes = [
    [[-0.5, -0.5, zb], [0.5, -0.5, zb], [0.5, 0.5, zb], [-0.5, 0.5, zb]],
    [[xb, -0.5, -h], [xb, 0.5, -h], [xb, 0.5, h], [xb, -0.5, h]],
    [[-0.5, yb, -h], [0.5, yb, -h], [0.5, yb, h], [-0.5, yb, h]],
  ] as Vec3[][]
  const outline = panes.map((pane) => `M${pane.map(pt).join("L")}Z`).join("")
  let out = `<path d="${outline}" fill="currentColor" fill-opacity="0.03" stroke="currentColor" stroke-opacity="0.35"/>`
  if (grid) {
    const lines = [
      ...t.x.map((k) => line([t.bx(k), -0.5, zb], [t.bx(k), 0.5, zb]) + line([t.bx(k), yb, -h], [t.bx(k), yb, h])),
      ...t.y.map((k) => line([-0.5, t.by(k), zb], [0.5, t.by(k), zb]) + line([xb, t.by(k), -h], [xb, t.by(k), h])),
      ...t.z.map((k) => line([xb, -0.5, t.bz(k)], [xb, 0.5, t.bz(k)]) + line([-0.5, yb, t.bz(k)], [0.5, yb, t.bz(k)])),
    ]
    out += `<path d="${lines.join("")}" fill="none" stroke="currentColor" stroke-opacity="0.12"/>`
  }
  return out
}

/** Ticks and labels on the front edges of the floor and a side edge. */
export function axes(camera: Camera, labels: Labels): string {
  const { xb, yb, zb, xf, yf } = sides(camera)
  const t = boxTicks(camera)
  const corner = [
    [xb, yf],
    [xf, yb],
  ].sort((a, b) => camera.screen([a[0], a[1], 0]).x - camera.screen([b[0], b[1], 0]).x)[0]
  return [
    axis(t.x, (k) => [t.bx(k), yf, zb], [0, yf, 0], labels.x, camera),
    axis(t.y, (k) => [xf, t.by(k), zb], [xf, 0, 0], labels.y, camera),
    axis(t.z, (k) => [corner[0], corner[1], t.bz(k)], [corner[0], corner[1], 0], labels.z, camera),
  ].join("")
}

function axis(axisTicks: Tick[], at: (t: Tick) => Vec3, outward: Vec3, title: string | null, camera: Camera): string {
  // Screen direction pointing away from the box along `outward`.
  const o = camera.screen([0, 0, 0])
  const w = camera.screen(outward)
  const len = Math.hypot(w.x - o.x, w.y - o.y) || 1
  const [dx, dy] = [(w.x - o.x) / len, (w.y - o.y) / len]
  const anchor = dx > 0.35 ? "start" : dx < -0.35 ? "end" : "middle"

  const marks: string[] = []
  const labels: string[] = []
  for (const t of axisTicks) {
    const p = camera.screen(at(t))
    marks.push(`M${r(p.x)} ${r(p.y)}l${r(dx * TICK)} ${r(dy * TICK)}`)
    labels.push(`<text x="${r(p.x + dx * 10)}" y="${r(p.y + dy * 10 + FONT * 0.35 + Math.max(0, dy) * 4)}" text-anchor="${anchor}">${esc(t.label)}</text>`)
  }
  let out = `<path d="${marks.join("")}" stroke="currentColor" stroke-opacity="0.8"/><g fill="currentColor" fill-opacity="0.85">${labels.join("")}</g>`
  if (title) {
    const first = camera.screen(at(axisTicks[0]))
    const last = camera.screen(at(axisTicks[axisTicks.length - 1]))
    // Past the widest tick label when the axis points sideways, so a long
    // title doesn't run into them.
    const widest = Math.max(...axisTicks.map((t) => t.label.length)) * FONT * 0.6
    const away = anchor === "middle" ? 38 : Math.max(38, widest + 20)
    const mx = (first.x + last.x) / 2 + dx * away
    const my = (first.y + last.y) / 2 + dy * away + FONT * 0.35
    out += `<text x="${r(mx)}" y="${r(my)}" text-anchor="${anchor}" fill="currentColor"${italic(title)}>${richText(title, FONT).svg}</text>`
  }
  return out
}
