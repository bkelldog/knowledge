// The whole pipeline, from a ```plot block's text to an SVG string:
//
//   extract   lines → a PlotSpec: curves, labels, parameters, options   (extract/)
//   parse     each expression → tree, via normalize + parser            (parse/)
//   compile   tree → JavaScript function                                (math/evaluate.ts)
//   sample    function → pieces of curve, or a grid for contours        (sample/)
//   draw      2D: curves, shading and marks → SVG                       (plot2d/, svg2d/)
//             3D: surfaces and 3D curves → a depth-sorted scene → SVG  (plot3d/)
//
// Nothing here touches the DOM or Obsidian, so the same code can run in Node,
// for example to render plots when a site is built.

import { type Problem, toProblem } from "./errors.ts"
import { extractAll } from "./extract/extract.ts"
import { ExtractError, type PlotSpec } from "./extract/spec.ts"
import { renderContourMap } from "./plot2d/contour-map.ts"
import { renderFlat } from "./plot2d/plot2d.ts"
import { renderSpace } from "./plot3d/plot3d.ts"
import type { GradientName } from "./style/heightmap.ts"

export type { Problem } from "./errors.ts"
export { extract, extractAll } from "./extract/extract.ts"
export { ExtractError } from "./extract/spec.ts"
export { normalizeMath } from "./parse/normalize.ts"
export { parse } from "./parse/parser.ts"
export { ParseError } from "./parse/tokenizer.ts"
export { pretty } from "./parse/pretty.ts"
export { FUNCTIONS, CONSTANTS } from "./math/builtins.ts"

export type PlotResult =
  | {
      ok: true
      svg: string
      notes: string[]
      spec: PlotSpec
      /** Lines that couldn't be read or drawn, left out of the plot. */
      errors: Problem[]
    }
  | ({ ok: false } & Problem)

export interface RenderOptions {
  /**
   * Colour curves for the system's light or dark setting when the page gives
   * no theme of its own (default true). Quartz sites have no such fallback, a
   * page without its theme script is light, so the Quartz build turns it off.
   */
  followSystemTheme?: boolean
  /**
   * The scale for colouring by value: a single surface, contour lines, a
   * vector field's arrows. "viridis" (the default) or "ink", the knowledge
   * base's theme, which the Quartz build uses.
   */
  gradient?: GradientName
}

/**
 * Draws a plot block. Lines that can't be read or drawn are left out and
 * listed in `errors`; only when nothing at all can be drawn is the result
 * an error.
 */
export function renderPlot(source: string, options: RenderOptions = {}): PlotResult {
  let read: ReturnType<typeof extractAll>
  try {
    read = extractAll(source)
  } catch (e) {
    if (e instanceof ExtractError) return { ok: false, ...toProblem(e) }
    throw e
  }
  const { spec } = read
  spec.gradient = options.gradient ?? "viridis"
  const problems = read.problems.map(toProblem)
  const svg = draw(spec, source, options, problems)
  if (svg === null) return { ok: false, ...(problems[0] ?? { line: 1, message: "Nothing could be drawn." }) }
  return { ok: true, svg, notes: spec.notes, spec, errors: problems }
}

/** 2D, a flat contour map of a surface, or 3D. */
function draw(spec: PlotSpec, source: string, options: RenderOptions, problems: Problem[]): string | null {
  if (spec.dimensions === 2) return renderFlat(spec, source, options, problems)
  if (spec.contour === "map" && spec.variable2 && spec.paths3d.length === 0) return renderContourMap(spec, source, options, problems)
  return renderSpace(spec, problems)
}
