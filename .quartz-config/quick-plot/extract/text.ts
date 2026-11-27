// Splitting a line's text before any math is parsed: statements at ;, items
// at commas, quoted labels, (a, b) pairs and point lists. Brackets and
// quotes are respected, so f(x, y) or "a, b" stay whole.

import { ExtractError } from "./spec.ts"

// `;` separates statements, but not inside parentheses.
export const splitStatements = (text: string) => splitTop(text, ";")

/** Splits at `separator`, but not inside brackets or quotes. */
export function splitTop(text: string, separator: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quoted = false
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"' || text[i] === "“" || text[i] === "”") quoted = text[i] === "“" ? true : text[i] === "”" ? false : !quoted
    else if (quoted) continue
    else if (text[i] === "(" || text[i] === "{" || text[i] === "[") depth++
    else if (text[i] === ")" || text[i] === "}" || text[i] === "]") depth--
    else if (text[i] === separator && depth === 0) {
      parts.push(text.slice(start, i))
      start = i + 1
    }
  }
  parts.push(text.slice(start))
  return parts.map((p) => p.trim()).filter(Boolean)
}

/**
 * "(a, b)" or "(a, b, c)" with nothing outside the parentheses: a parametric
 * curve in 2D or 3D.
 */
export function asTuple(text: string): string[] | null {
  const t = text.trim()
  if (!t.startsWith("(") || !t.endsWith(")")) return null
  let depth = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "(") depth++
    else if (t[i] === ")" && --depth === 0 && i < t.length - 1) return null
  }
  const parts = splitTop(t.slice(1, -1), ",")
  return parts.length === 2 || parts.length === 3 ? parts : null
}

export const isInterval = (text: string) => /\bto\b|\.\.|…|[<>≤≥]|\\[lg]e/.test(text) || /^\s*[[(].*,.*[\])]\s*$/.test(text)

const QUOTED = /\s*["“]([^"”]*)["”]\s*$/

export function splitLabel(text: string): { body: string; label: string | null } {
  const m = QUOTED.exec(text)
  return m ? { body: text.slice(0, m.index), label: m[1] } : { body: text, label: null }
}

/** Reads "(1, 2) "label", (3, 4)" into coordinates and labels. */
export function readPoints(text: string, line: number): { x: string; y: string; text: string | null }[] {
  const shape = `Write a point as (x, y), with an optional label in quotes, like point (1, 2) "peak".`
  const points: { x: string; y: string; text: string | null }[] = []
  let i = 0
  const skip = () => {
    while (i < text.length && /[\s,]/.test(text[i])) i++
  }
  skip()
  while (i < text.length) {
    if (text[i] !== "(") throw new ExtractError(shape, line)
    let depth = 0
    let j = i
    for (; j < text.length; j++) {
      if (text[j] === "(") depth++
      else if (text[j] === ")" && --depth === 0) break
    }
    const coordinates = splitTop(text.slice(i + 1, j), ",")
    if (j >= text.length || coordinates.length !== 2) throw new ExtractError(shape, line)
    i = j + 1
    const quoted = /^\s*["“]([^"”]*)["”]/.exec(text.slice(i))
    if (quoted) i += quoted[0].length
    points.push({ x: coordinates[0], y: coordinates[1], text: quoted ? quoted[1] : null })
    skip()
  }
  if (points.length === 0) throw new ExtractError(shape, line)
  return points
}
