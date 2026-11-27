// Shared by the SVG renderers: the plot's size and font, escaping and
// rounding, and the page background colour.

import type { Curve } from "./types.ts"

export const WIDTH = 640
export const HEIGHT = 400
export const FONT = 13
export const TICK = 5

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
export const r = (n: number) => Math.round(n * 100) / 100

// The page background, for hollow dots and the halo behind labels; the
// variables are Obsidian's and Quartz's.
export const BACKGROUND = "var(--background-primary, var(--light, Canvas))"

// Single-letter names (x, t) are set in italics, as in print.
export const italic = (text: string) => (/^[a-zA-Zα-ω]$/.test(text) ? ` font-style="italic"` : "")

export function lineStyle(curve: Pick<Curve, "width" | "dash">): string {
  const w = curve.width
  const dash = curve.dash === "dashed" ? ` stroke-dasharray="${r(3 * w + 2)} ${r(2 * w + 2)}"` : curve.dash === "dotted" ? ` stroke-dasharray="0 ${r(2 * w + 1)}"` : ""
  return ` stroke-width="${w}"${dash}`
}
