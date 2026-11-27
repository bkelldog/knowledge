// Axis ranges, from x:, y: and z: lines, in their many spellings.

import { compile } from "../math/evaluate.ts"
import { parseCondition, resolveCondition } from "../parse/condition.ts"
import { parseExpression, show } from "./expressions.ts"
import { ExtractError, type PlotSpec, type Range, withLine } from "./spec.ts"

export const LOG_WORD = /^\s*log(?![\w(])\s*,?\s*|\s*,?\s*\blog\s*$/i

/** How far a one-sided range like "x > 3" reaches. */
export const OPEN_RANGE_WIDTH = 10

/**
 * Accepts "-5 to 5", "-5..5", "[-5, 5]", "from 0 to 2pi", and comparisons:
 * "-1 < x < 1", "x > 3", "> 3" (one-sided ranges reach OPEN_RANGE_WIDTH).
 */
export function parseRange(text: string, line: number, spec: PlotSpec, axisVariable: string): Range {
  const piTicks = /pi|π/i.test(text)
  if (/[<>≤≥]|\\[lg]e/.test(text)) {
    const domain = withLine(line, () => {
      const conditions = parseCondition(text, (b) => parseExpression(b, line, spec), axisVariable)
      if (conditions.length > 1) throw new Error(`A range can only use one variable; found ${conditions.map((c) => show(c.variable)).join(" and ")}.`)
      return resolveCondition(conditions[0], spec.parameters)
    })
    const min = Number.isFinite(domain.min) ? domain.min : domain.max - OPEN_RANGE_WIDTH
    const max = Number.isFinite(domain.max) ? domain.max : min + OPEN_RANGE_WIDTH
    return { min, max, piTicks }
  }
  let t = text.trim().replace(/^from\s+/i, "")
  t = t.replace(/^[[(]\s*/, "").replace(/\s*[\])]$/, "")
  const parts = t.split(/\s*(?:\.\.|\bto\b|,|…)\s*/i).filter(Boolean)
  if (parts.length !== 2) throw new ExtractError(`Can't read the range "${text}". Write it like -5 to 5.`, line)

  const [min, max] = parts.map((p) => {
    const node = parseExpression(p, line, { notes: [], functions: spec.functions } as unknown as PlotSpec)
    const value = compile(node)(spec.parameters)
    if (!Number.isFinite(value)) throw new ExtractError(`"${p}" in the range isn't a number.`, line)
    return value
  })
  if (!(max > min)) throw new ExtractError(`The range "${text}" must go from low to high.`, line)
  return { min, max, piTicks }
}
