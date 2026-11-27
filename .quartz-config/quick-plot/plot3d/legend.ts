// The legend of a 3D plot, above the box: a swatch for each surface and a
// line for each curve.

import { richText } from "../style/rich.ts"
import { FONT, r } from "../svg2d/util.ts"

export interface Entry {
  label: string
  color: string
  /** A curve gets a line in the legend; a surface a swatch. */
  line: boolean
}

export const ROW = FONT * 1.45

export function legend(entries: Entry[], top: number): string {
  const rows = entries.map((e, i) => {
    const y = top + ROW * (i + 0.5)
    const key = e.line
      ? `<path d="M16 ${r(y)}h18" stroke="${e.color}" stroke-width="2.5" stroke-linecap="round"/>`
      : `<rect x="16" y="${r(y - 5)}" width="18" height="10" rx="2" fill="${e.color}"/>`
    return `${key}<text x="42" y="${r(y + FONT * 0.35)}" fill="currentColor">${richText(e.label, FONT).svg}</text>`
  })
  return `<g class="quick-plot-legend">${rows.join("")}</g>`
}
