// Functions defined in the block, like f(x) = x^2: found before any line is
// read, so lines may use functions defined below them, then filled in
// wherever they're called, derivatives included.

import { type Node, substitute } from "../math/ast.ts"
import { differentiate } from "../math/diff.ts"
import { normalizeMath, stripMathDelimiters } from "../parse/normalize.ts"
import { variableName } from "../parse/tokenizer.ts"
import { type DefinedFunction, ExtractError, type PlotSpec, withLine } from "./spec.ts"
import { splitStatements } from "./text.ts"

// Labels like f(x) = …, |F(s)| = … or x[n] = …, at the start of a statement.
const DEFINITION = /^(?:[a-zA-Z][\w ]*?\s*:\s*)?\|?\s*([a-zA-Z]+)\s*[([]([^()[\]]*)[)\]]\s*\|?\s*=(?!=)/

/**
 * The functions the block labels, found before any line is read so a line can
 * call one defined below it. Their bodies are filled in as their lines are read.
 */
export function findDefinitions(source: string): Record<string, DefinedFunction> {
  const found: Record<string, DefinedFunction> = {}
  source.split(/\r?\n/).forEach((raw, index) => {
    for (const part of splitStatements(raw.trim())) {
      const m = DEFINITION.exec(stripMathDelimiters(part))
      const params = m?.[2].split(",")
      if (m && params!.every((p) => variableName(normalizeMath(p))) && !(m[1] in found)) found[m[1]] = { params: params!, body: null, line: index + 1 }
    }
  })
  return found
}

/** Replaces calls to defined functions with their bodies: f(2x) with (2x)^2. */
export function inline(node: Node, spec: PlotSpec, line: number, calling: string[] = []): Node {
  switch (node.kind) {
    case "unary":
      return { ...node, arg: inline(node.arg, spec, line, calling) }
    case "binary":
      return { ...node, left: inline(node.left, spec, line, calling), right: inline(node.right, spec, line, calling) }
    case "call": {
      const args = node.args.map((a) => inline(a, spec, line, calling))
      const def = node.defined ? spec.functions[node.name] : undefined
      if (!def?.body) return { ...node, args }
      const prime = node.prime ?? 0
      if (calling.includes(node.name)) {
        const chain = [...calling.slice(calling.indexOf(node.name)), node.name].join(" → ")
        throw new ExtractError(
          calling.length === 1 && calling[0] === node.name
            ? `${node.name} is defined in terms of itself, which can't be plotted.`
            : `These functions are defined in terms of each other: ${chain}.`,
          def.line,
        )
      }
      let body = inline(def.body, spec, def.line, [...calling, node.name])
      if (prime) {
        const name = node.name + "'".repeat(prime)
        if (def.params.length !== 1) throw new ExtractError(`${name} needs a function of one variable, but ${node.name} takes ${def.params.length}.`, line)
        for (let k = 0; k < prime; k++) body = withLine(line, () => differentiate(body, def.params[0].trim()))
      }
      return substitute(body, Object.fromEntries(def.params.map((p, i) => [p.trim(), args[i]])))
    }
    default:
      return node
  }
}
