// Options, the "key: value" lines: title, labels, grid, legend, colours,
// thickness, the 3D view and resolution, axis scales, contours, and the
// arrows of vector fields.

import { type Color, parseColor, splitStyle } from "../style/style.ts"
import { type ArrowLength, type ContourMode, ExtractError, type View, withLine } from "./spec.ts"

export const OPTION_KEYS = [
  "title", "x", "y", "z", "xlabel", "ylabel", "zlabel", "grid", "legend", "var", "variable", "view",
  "resolution", "thickness", "colors", "colours", "contrast", "xscale", "yscale", "contour", "contours",
  "levels", "splane", "density", "arrows",
] as const
export const OPTIONS_3D = ["z", "zlabel", "view", "resolution", "contour", "contours", "levels"]
export type OptionKey = (typeof OPTION_KEYS)[number]

/** "30, -60": elevation, then azimuth, in degrees. */
export function parseView(value: string, line: number): View {
  const numbers = value.split(/\s*,\s*|\s+/).filter(Boolean).map(Number)
  if (numbers.length !== 2 || numbers.some((n) => !Number.isFinite(n))) {
    throw new ExtractError(`Write the view as two angles in degrees, elevation then azimuth, like "view: 30, -60".`, line)
  }
  return { elevation: numbers[0], azimuth: numbers[1] }
}

const RESOLUTIONS: Record<string, number> = { low: 21, medium: 41, high: 81, max: 151 }

/** "high", or a number of faces per side from 10 to 200. */
export function parseResolution(value: string, line: number): number {
  const word = value.toLowerCase()
  if (word in RESOLUTIONS) return RESOLUTIONS[word]
  const n = Number(value)
  if (!Number.isInteger(n) || n < 10 || n > 200) {
    throw new ExtractError(`Write the resolution as low, medium, high or max, or a number of faces per side from 10 to 200, like "resolution: 80".`, line)
  }
  // Odd, so a range symmetric about 0 isn't sampled at 0, where a pole like
  // 1/|s| would leave a hole.
  return n % 2 ? n : n + 1
}

/** "3", "3px" or thin / normal / thick. */
export function parseThickness(value: string, line: number): number {
  const { style } = withLine(line, () => splitStyle(`x [${/^\d/.test(value) ? `width ${value}` : value}]`))
  if (!style?.width) throw new ExtractError(`Write the thickness as a number like 2.5, or thin, normal or thick.`, line)
  return style.width
}

/** "red, blue, #0e7490, navy / skyblue". */
export function parseColors(value: string, line: number): Color[] {
  return value.split(",").map((item) => {
    const color = parseColor(item.trim())
    if (!color) throw new ExtractError(`"${item.trim()}" isn't a colour. Use a name like blue, or #hex.`, line)
    return color
  })
}

export function parseBoolean(value: string, line: number): boolean {
  if (/^(true|yes|on|1)$/i.test(value)) return true
  if (/^(false|no|off|0)$/i.test(value)) return false
  throw new ExtractError(`Expected true or false, got "${value}".`, line)
}

/** "log" or "linear", for xscale: and yscale:. */
export function parseScale(value: string, line: number): boolean {
  if (/^log(arithmic)?$/i.test(value)) return true
  if (/^lin(ear)?$/i.test(value)) return false
  throw new ExtractError(`Write the scale as log or linear, not "${value}".`, line)
}

/** map (a flat contour map), floor (contours under the surface), or off; on means map. */
export function parseContour(value: string, line: number): ContourMode {
  const word = value.toLowerCase()
  if (word === "map" || word === "on" || word === "true" || word === "yes") return "map"
  if (word === "floor" || word === "below" || word === "under") return "floor"
  if (word === "off" || word === "false" || word === "no") return "off"
  throw new ExtractError(`Write contours as map (a flat contour map), floor (lines under the surface) or off, not "${value}".`, line)
}

/** A number of levels, like 12, or the levels themselves, like -1, 0, 1. */
export function parseLevels(value: string, line: number): number | number[] {
  const numbers = value.split(/\s*,\s*|\s+/).filter(Boolean).map(Number)
  if (numbers.length === 0 || numbers.some((n) => !Number.isFinite(n))) {
    throw new ExtractError(`Write the levels as how many, like "levels: 12", or the values themselves, like "levels: -1, 0, 1".`, line)
  }
  if (numbers.length === 1 && value.indexOf(",") === -1) {
    const n = numbers[0]
    if (!Number.isInteger(n) || n < 1 || n > 50) throw new ExtractError(`The number of contour levels must be a whole number from 1 to 50, not "${value}".`, line)
    return n
  }
  return [...numbers].sort((a, b) => a - b)
}

/** Arrows along each side of a vector field's grid: a number from 2 to 60, or sparse, normal, dense. */
export function parseDensity(value: string, line: number): number {
  const words: Record<string, number> = { sparse: 9, low: 9, normal: 17, medium: 17, dense: 27, high: 27 }
  const word = value.toLowerCase()
  if (word in words) return words[word]
  const n = Number(value)
  if (!Number.isInteger(n) || n < 2 || n > 60) {
    throw new ExtractError(`Write the density as sparse, normal or dense, or a number of arrows along each side from 2 to 60, like "density: 20".`, line)
  }
  return n
}

/** scaled (arrows as long as the vectors, in proportion) or equal (all one length, coloured by size). */
export function parseArrows(value: string, line: number): ArrowLength {
  const word = value.toLowerCase()
  if (["scaled", "scale", "proportional", "magnitude"].includes(word)) return "scaled"
  if (["equal", "same", "unit", "normalized", "normalised", "direction"].includes(word)) return "equal"
  throw new ExtractError(`Write the arrows as scaled (as long as each vector, in proportion) or equal (all one length), not "${value}".`, line)
}
