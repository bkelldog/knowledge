// Points, labels and vertical and horizontal lines, placed in axis space.

import type { Mark } from "../extract/spec.ts"
import { themeColors } from "../style/color.ts"
import { DEFAULT_WIDTH } from "../style/style.ts"
import type { Annotation } from "../svg2d/types.ts"
import type { Context } from "./context.ts"

/** The mark as drawn, or null when it can't go on these axes, as a negative value on a log axis. */
export function markAnnotation(m: Mark, { spec, sx, sy }: Context): Annotation | null {
  const a: Annotation = {
    kind: m.kind,
    x: m.kind === "hline" ? NaN : sx.to(m.x),
    y: m.kind === "vline" ? NaN : sy.to(m.y),
    text: m.text,
    open: m.open,
    position: m.position,
    color: m.style?.color ? themeColors(m.style.color, spec.exactColors) : null,
    width: m.style?.width ?? (m.kind === "point" ? DEFAULT_WIDTH : 1.5),
    dash: m.style?.dash ?? (m.kind === "point" || m.kind === "label" ? "solid" : "dashed"),
  }
  const needed = m.kind === "vline" ? [a.x] : m.kind === "hline" ? [a.y] : [a.x, a.y]
  return needed.every(Number.isFinite) ? a : null
}
