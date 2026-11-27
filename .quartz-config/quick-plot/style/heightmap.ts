// Colours by height, on a violet-to-yellow scale like viridis: for a single
// surface, and for contour lines.

const HEIGHT_MAP: [number, number, number][] = [
  [68, 1, 84],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37],
]

/** The colour at `t`, from 0 (low) to 1 (high). */
export function heightRgb(t: number): [number, number, number] {
  const s = Math.min(1, Math.max(0, t)) * (HEIGHT_MAP.length - 1)
  const i = Math.min(HEIGHT_MAP.length - 2, Math.floor(s))
  const f = s - i
  return HEIGHT_MAP[i].map((c, n) => c + (HEIGHT_MAP[i + 1][n] - c) * f) as [number, number, number]
}

export const toHex = (rgb: [number, number, number]) =>
  "#" + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")

export const hexToRgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

export const heightColor = (t: number) => toHex(heightRgb(t))
