// Colour for light and dark pages: each curve colour is adjusted for contrast
// against the page in each theme, and a small stylesheet switches between the
// two with Obsidian's and Quartz's theme markers.

import type { Color } from "./style.ts"

// Page backgrounds the colours are checked against, and the contrast to keep
// (WCAG's 4.5:1, so thin lines stay easy to see).
const LIGHT_BACKGROUND = "#ffffff"
const DARK_BACKGROUND = "#1e1e1e"
const CONTRAST = 4.5

/** The colour to use in each theme, adjusted for contrast unless `exact`. */
export function themeColors(color: Color, exact: boolean): { light: string; dark: string } {
  if (exact) return { light: color.light, dark: color.dark ?? color.light }
  return {
    light: withContrast(color.light, LIGHT_BACKGROUND, -1),
    dark: withContrast(color.dark ?? color.light, DARK_BACKGROUND, +1),
  }
}

/** Darkens (-1) or lightens (+1) a colour until it stands out on `background`. */
function withContrast(hex: string, background: string, direction: 1 | -1): string {
  let [h, s, l] = toHsl(hex)
  let out = hex
  for (let k = 0; k < 60 && contrast(out, background) < CONTRAST; k++) {
    l = Math.min(1, Math.max(0, l + direction * 0.02))
    out = fromHsl(h, s, l)
  }
  return out
}

export function contrast(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)]
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** A colour's hue, in degrees. */
export const hueOf = (hex: string) => toHsl(hex)[0] * 360

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function fromHsl(h: number, s: number, l: number): string {
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return "#" + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")
}

/**
 * CSS that colours each series in light and dark mode. Rules are scoped to
 * one plot, and follow Obsidian's theme classes, Quartz's saved-theme
 * attribute, and otherwise the system setting if `followSystem`.
 */
export function themeCss(plotClass: string, colors: { light: string; dark: string }[], followSystem = true): string {
  const rules = (pick: "light" | "dark", prefix: string) =>
    colors
      .map((c, i) => `${prefix.split(",").map((p) => `${p} .${plotClass} .qp-s${i}`.trim()).join(",")}{color:${c[pick]}}`)
      .join("")
  return (
    rules("light", "") +
    (followSystem ? `@media (prefers-color-scheme: dark){${rules("dark", "")}}` : "") +
    rules("dark", ".theme-dark,[saved-theme=dark]") +
    rules("light", ".theme-light,[saved-theme=light]")
  )
}
