// What a 3D plot is drawn from: faces, lines and markers in box coordinates,
// painted back to front together, so a curve behind a surface is hidden by
// it and one in front isn't.

import { hexToRgb, toHex } from "../style/heightmap.ts"
import { BACKGROUND, r } from "../svg2d/util.ts"
import type { Camera } from "./camera.ts"
import type { Vec3 } from "./vec.ts"

// Lines and faces may carry a colour for dark pages, switched in by this
// stylesheet under Obsidian's and Quartz's dark-theme markers; without one
// they keep their colour in both themes.
export const DARK_CSS =
  ".theme-dark .qp-dkf,[saved-theme=dark] .qp-dkf{fill:var(--qp-f);stroke:var(--qp-s)}" +
  ".theme-dark .qp-dks,[saved-theme=dark] .qp-dks{stroke:var(--qp-s)}"

export type Primitive =
  | { kind: "face"; points: Vec3[]; fill: string; dark?: string | null }
  /**
   * A segment. `lift` draws it just in front of faces at the same depth, for
   * a line lying on a surface, like the jω-axis on |H(s)|.
   */
  | { kind: "line"; points: [Vec3, Vec3]; color: string; dark?: string | null; width: number; dashed?: boolean; lift?: boolean }
  /** Drawn over everything, so a pole's cross on the floor shows through the surface above it. */
  | { kind: "marker"; at: Vec3; shape: "cross" | "ring"; color: string }

// How far a lifted line is drawn in front, in box units.
const LIFT = 0.02

export function paint(primitives: Primitive[], camera: Camera): string {
  const placed = primitives.map((p) => {
    const points = (p.kind === "marker" ? [p.at] : p.points).map(camera.screen)
    const mean = points.reduce((sum, q) => sum + q.depth, 0) / points.length
    const depth = p.kind === "marker" ? -Infinity : mean - (p.kind === "line" && p.lift ? LIFT : 0)
    return { p, points, depth }
  })
  // Farthest first, so nearer things cover them.
  placed.sort((a, b) => b.depth - a.depth)
  const faces = primitives.filter((p) => p.kind === "face").length
  const parts = placed.map(({ p, points }) => {
    const at = (q: { x: number; y: number }) => `${r1(q.x)} ${r1(q.y)}`
    if (p.kind === "face") {
      // The edge in the face's own colour, slightly darker, hides the
      // hairline seams between faces and reads as a light mesh.
      const dark = p.dark ? ` class="qp-dkf" style="--qp-f:${p.dark};--qp-s:${darker(p.dark)}"` : ""
      return `<path d="M${points.map(at).join("L")}Z" fill="${p.fill}" stroke="${darker(p.fill)}"${dark}/>`
    }
    if (p.kind === "line") {
      const dash = p.dashed ? ` stroke-dasharray="${r(2 * p.width + 2)} ${r(2 * p.width + 2)}"` : ""
      return `<path d="M${points.map(at).join("L")}" fill="none" stroke="${p.color}" stroke-width="${p.width}" stroke-linecap="round"${dash}${p.dark ? ` class="qp-dks" style="--qp-s:${p.dark}"` : ""}/>`
    }
    const { x, y } = points[0]
    if (p.shape === "cross") {
      // Over a halo of page background, so it shows on a dark surface.
      const d = `M${r(x - 6)} ${r(y - 6)}L${r(x + 6)} ${r(y + 6)}M${r(x - 6)} ${r(y + 6)}L${r(x + 6)} ${r(y - 6)}`
      return `<path d="${d}" style="stroke: ${BACKGROUND}" stroke-width="5" stroke-linecap="round"/><path d="${d}" stroke="${p.color}" stroke-width="2.2" stroke-linecap="round"/>`
    }
    return `<circle cx="${r(x)}" cy="${r(y)}" r="4.5" stroke="${p.color}" stroke-width="2" style="fill: ${BACKGROUND}"/>`
  })
  return `<g stroke-width="${faces > 4000 ? 0.3 : 0.5}" stroke-linejoin="round">${parts.join("")}</g>`
}

// Faces are small, so a tenth of a pixel is plenty and keeps the SVG smaller.
const r1 = (n: number) => Math.round(n * 10) / 10

const darker = (hex: string) => toHex(hexToRgb(hex).map((c) => c * 0.82) as [number, number, number])
