// The legend of a 3D plot, above the box: a swatch for each surface, a line
// for each curve and an arrow for each vector field.

import { richText } from "../style/rich.ts"
import { FONT, r } from "../svg2d/util.ts"

export interface Entry {
  label: string
  color: string
  /** The colour on dark pages, when it has its own. */
  dark?: string | null
  /** A curve gets a line in the legend; a surface a swatch. */
  line: boolean
  /** A vector field gets an arrow. */
  arrow?: boolean
}

export const ROW = FONT * 1.45

export function legend(entries: Entry[], top: number): string {
  const rows = entries.map((e, i) => {
    const y = top + ROW * (i + 0.5)
    const dark = (cls: "qp-dkf" | "qp-dks") => (e.dark ? ` class="${cls}" style="--qp-f:${e.dark};--qp-s:${e.dark}"` : "")
    const key = e.arrow
      ? `<path d="M16 ${r(y)}h11" stroke="${e.color}" stroke-width="2"${dark("qp-dks")}/><path d="M34 ${r(y)}l-8 -4.5v9z" fill="${e.color}"${dark("qp-dkf")}/>`
      : e.line
      ? `<path d="M16 ${r(y)}h18" stroke="${e.color}" stroke-width="2.5" stroke-linecap="round"${dark("qp-dks")}/>`
      : `<rect x="16" y="${r(y - 5)}" width="18" height="10" rx="2" fill="${e.color}"${dark("qp-dkf")}/>`
    return `${key}<text x="42" y="${r(y + FONT * 0.35)}" fill="currentColor">${richText(e.label, FONT).svg}</text>`
  })
  return `<g class="quick-plot-legend">${rows.join("")}</g>`
}
