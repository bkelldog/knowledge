// Parsing one expression or variable name from a line, with errors that
// point at the line, and showing a variable's name as it's printed.

import type { Node } from "../math/ast.ts"
import { normalizeMath } from "../parse/normalize.ts"
import { parse } from "../parse/parser.ts"
import { pretty } from "../parse/pretty.ts"
import { type DefinedFunctions, ParseError, variableName } from "../parse/tokenizer.ts"
import { inline } from "./functions.ts"
import { ExtractError, type PlotSpec } from "./spec.ts"

export const show = (name: string) => pretty({ kind: "variable", name })

/** Reads text naming one variable (x, \\omega, V_{in}) into its internal name. */
export function readVariable(text: string, message: string, line: number): string {
  const name = variableName(normalizeMath(text))
  if (name) return name
  throw new ExtractError(message, line)
}

export function parseExpression(text: string, line: number, spec: PlotSpec, fillIn = true): Node {
  const normalized = normalizeMath(text)
  try {
    const { node, notes } = parse(normalized, definedArities(spec))
    for (const note of notes) if (!spec.notes.includes(note)) spec.notes.push(note)
    return fillIn ? inline(node, spec, line) : node
  } catch (e) {
    if (e instanceof ParseError) {
      throw new ExtractError(e.message, line, { text: normalized, position: e.position })
    }
    throw e
  }
}

function definedArities(spec: PlotSpec): DefinedFunctions {
  return Object.fromEntries(Object.entries(spec.functions).map(([name, f]) => [name, f.params.length]))
}
