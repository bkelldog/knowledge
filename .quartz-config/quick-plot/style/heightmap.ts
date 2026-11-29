// Colours by value, for a single surface, contour lines and a vector field's
// arrows. Two scales: viridis, violet to yellow, the default; and ink, from
// the knowledge base's theme, faint tan through red to orange (to cream on
// dark pages), which the Quartz build uses. A host picks one with renderPlot's `gradient` option.

import { themeColors } from "./color.ts"
import type { Color } from "./style.ts"

type Rgb = [number, number, number]

export type GradientName = "viridis" | "ink"

interface Gradient {
  light: Rgb[]
  /** Stops for dark pages; null to adjust the light ones for contrast. */
  dark: Rgb[] | null
  /** Used as given: the low end is meant to be faint, so it isn't darkened for contrast. */
  exact: boolean
}

const GRADIENTS: Record<GradientName, Gradient> = {
  viridis: {
    light: [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37],
    ],
    dark: null,
    exact: false,
  },
  // On paper, the theme's ornament tan, its red, then a warm orange, which
  // keeps the scale light rather than ending dark; on dark paper its gray,
  // lighter red and cream, so the largest values stand out.
  ink: {
    light: [
      [184, 168, 147],
      [200, 57, 43],
      [227, 138, 60],
    ],
    dark: [
      [122, 111, 98],
      [226, 96, 79],
      [242, 236, 226],
    ],
    exact: true,
  },
}

function along(stops: Rgb[], t: number): Rgb {
  const s = Math.min(1, Math.max(0, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(s))
  const f = s - i
  return stops[i].map((c, n) => c + (stops[i + 1][n] - c) * f) as Rgb
}

/** The colour at `t`, from 0 (low) to 1 (high), as on a light page. */
export const heightRgb = (t: number, gradient: GradientName = "viridis"): Rgb => along(GRADIENTS[gradient].light, t)

export const toHex = (rgb: Rgb) => "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")

export const hexToRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb

/** The colour at `t` as on a light page. */
export const heightColor = (t: number, gradient: GradientName = "viridis") => toHex(heightRgb(t, gradient))

/**
 * The colour at `t` for 3D plots: the light-page colour, and the dark-page
 * one when the scale has its own (ink); with none (viridis) it's used in both.
 */
export function heightShade(t: number, gradient: GradientName): Color {
  const dark = heightDarkRgb(t, gradient)
  return { light: heightColor(t, gradient), dark: dark ? toHex(dark) : null }
}

/** The colour at `t` on a dark page; null when the scale has no dark stops. */
export function heightDarkRgb(t: number, gradient: GradientName): Rgb | null {
  const dark = GRADIENTS[gradient].dark
  return dark ? along(dark, t) : null
}

/** The colour at `t` for each theme, for 2D plots. */
export function heightTheme(t: number, gradient: GradientName, exactColors: boolean): { light: string; dark: string } {
  const g = GRADIENTS[gradient]
  const color: Color = { light: toHex(along(g.light, t)), dark: g.dark ? toHex(along(g.dark, t)) : null }
  return themeColors(color, exactColors || g.exact)
}
