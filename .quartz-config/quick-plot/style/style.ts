// Curve styles: colour, line thickness and dashes, written in square brackets
// at the end of a line:
//
//   sin x [blue]
//   cos x [#e11d48, thick, dashed]
//   x^2 [green, 3px]
//   e^-x [navy / skyblue]        separate colours for light and dark mode
//
// Colours are adjusted for contrast in each theme: a colour too pale for a
// light page is darkened there, and one too dark for a dark page is lightened.

export interface Color {
  light: string
  /** Set when the dark-mode colour was given; otherwise derived from `light`. */
  dark: string | null
}

export interface Style {
  color: Color | null
  width: number | null
  dash: "solid" | "dashed" | "dotted" | null
  /** Draw as stems at whole numbers, as a discrete-time signal. */
  stem?: boolean
}

export const NAMED_COLORS: Record<string, string> = {
  red: "#c8392b",
  orange: "#dd6b20",
  amber: "#b45309",
  yellow: "#d4a017",
  green: "#15803d",
  teal: "#0e7490",
  cyan: "#0891b2",
  blue: "#2563eb",
  navy: "#1e3a8a",
  skyblue: "#38bdf8",
  indigo: "#4f46e5",
  purple: "#7c3aed",
  pink: "#db2777",
  brown: "#8b5a2b",
  gray: "#6b7280",
  grey: "#6b7280",
  black: "#000000",
  white: "#ffffff",
}

/** Curve colours in order, when none is given. */
export const DEFAULT_COLORS = ["red", "blue", "green", "amber", "purple", "teal"].map((n): Color => ({ light: NAMED_COLORS[n], dark: null }))

const WIDTHS: Record<string, number> = { thin: 1, normal: 2, thick: 3 }
export const DEFAULT_WIDTH = 2

/** Reads one colour: a name, #rgb or #rrggbb, or "light / dark". */
export function parseColor(text: string): Color | null {
  const [light, dark, extra] = text.split("/").map((p) => p.trim())
  if (extra !== undefined) return null
  const l = colorValue(light)
  if (!l) return null
  if (dark === undefined) return { light: l, dark: null }
  const d = colorValue(dark)
  return d ? { light: l, dark: d } : null
}

function colorValue(text: string): string | null {
  const t = text.toLowerCase()
  if (t in NAMED_COLORS) return NAMED_COLORS[t]
  if (/^#[0-9a-f]{6}$/.test(t)) return t
  if (/^#[0-9a-f]{3}$/.test(t)) return "#" + [...t.slice(1)].map((c) => c + c).join("")
  return null
}

/**
 * Splits a trailing [style] off a line. Returns null for the style when the
 * brackets hold math instead, like x^2 [x + 1]; throws when they look like a
 * style but something in them isn't one.
 */
export function splitStyle(text: string): { rest: string; style: Style | null } {
  const t = text.trim()
  if (!t.endsWith("]")) return { rest: t, style: null }
  const open = t.lastIndexOf("[")
  if (open <= 0) return { rest: t, style: null }
  const items = t.slice(open + 1, -1).split(",").map((s) => s.trim()).filter(Boolean)
  const style: Style = { color: null, width: null, dash: null }
  const unknown: string[] = []
  let known = 0
  for (const item of items) {
    if (readStyleItem(item, style)) known++
    else unknown.push(item)
  }
  if (known === 0) return { rest: t, style: null }
  if (unknown.length) {
    throw new Error(`Unknown style "${unknown[0]}". Use a colour (${Object.keys(NAMED_COLORS).slice(0, 8).join(", ")}, …, or #hex), thin, thick, a width like 3px, dashed or dotted.`)
  }
  return { rest: t.slice(0, open).trim(), style }
}

function readStyleItem(item: string, style: Style): boolean {
  const word = item.toLowerCase()
  // A width needs "px" or a label, so a bare number stays math: 3px, width 3.
  const width = /^(?:(width|thickness)\s*:?\s*)?(\d+(?:\.\d+)?)\s*(px)?$/.exec(word)
  if (width && (width[1] || width[3])) {
    style.width = Number(width[2])
    return true
  }
  const plain = word.replace(/^colou?r\s*:?\s*/, "")
  const color = parseColor(plain)
  if (color) {
    style.color = color
    return true
  }
  if (plain in WIDTHS) {
    style.width = WIDTHS[plain]
    return true
  }
  if (plain === "dashed" || plain === "dotted" || plain === "solid") {
    style.dash = plain
    return true
  }
  if (plain === "stem" || plain === "stems" || plain === "discrete") {
    style.stem = true
    return true
  }
  return false
}
