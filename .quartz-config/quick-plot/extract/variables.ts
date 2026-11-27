// Choosing the input variables: the x-axis variable, and for a 3D plot the
// second one, from what the curves use and what's given a value.

import { type Node, variablesOf } from "../math/ast.ts"
import { variableSource } from "../parse/tokenizer.ts"
import { show } from "./expressions.ts"
import { ExtractError, type Implicit, type PlotSpec, type Series } from "./spec.ts"

/** Variables that aren't parameters, in first-seen order. */
function freeVariables(spec: PlotSpec, extra: Node[]): string[] {
  const free: string[] = []
  const add = (v: string) => {
    if (!(v in spec.parameters) && !free.includes(v)) free.push(v)
  }
  for (const s of spec.series) {
    if (s.splane) continue
    variablesOf(s.node).forEach(add)
    for (const c of s.condition ?? []) if (!free.includes(c.variable)) free.push(c.variable)
  }
  for (const f of spec.fills) [f.upper, f.lower].forEach((n) => n && variablesOf(n).forEach(add))
  for (const n of extra) variablesOf(n).forEach(add)
  return free
}

/**
 * The input variables. Two make a 3D plot: x and y together, or the two named
 * in a label like f(s, t) = …. Otherwise one, on the x-axis: x if used, else
 * the only free one.
 */
export function chooseVariables(spec: PlotSpec, extra: Node[]): string[] {
  const named = spec.series.find((s) => s.arguments.length === 2)
  if (named) return named.arguments
  const free = freeVariables(spec, extra)
  if (free.includes("x") && free.includes("y")) return ["x", "y"]
  if (free.includes("x") || free.length === 0) return ["x"]
  if (free.length === 1) return free
  for (const preferred of ["t", "s", "omega", "theta"]) if (free.includes(preferred)) return [preferred]
  throw new ExtractError(
    `Which variable goes on the x-axis? Found ${free.map(show).join(", ")}. Add a line like "var: t", give the others values, like "a = 2", or for a 3D plot name two, like "var: ${variableSource(free[0])}, ${variableSource(free[1])}".`,
    spec.series[0]?.line ?? spec.fills[0]?.line ?? 1,
  )
}

/** In a 3D plot, every free variable of a surface must be one of the two inputs. */
export function checkSurfaceVariables(series: Series, spec: PlotSpec) {
  const inputs = [spec.variable, spec.variable2]
  const extra = variablesOf(series.node).filter((v) => !(v in spec.parameters) && !inputs.includes(v))
  if (extra.length) {
    throw new ExtractError(`This surface uses ${extra.map(show).join(", ")}, which isn't ${inputs.map((v) => show(v!)).join(" or ")}. Give it a value, like "${variableSource(extra[0])} = 2".`, series.line)
  }
}

/** An implicit curve is in the x-axis variable and y; anything else needs a value. */
export function checkImplicitVariables(implicit: Implicit, spec: PlotSpec) {
  const extra = variablesOf(implicit.node).filter((v) => !(v in spec.parameters) && v !== spec.variable && v !== "y")
  if (extra.length) {
    throw new ExtractError(`An equation is drawn in ${show(spec.variable)} and y, but this one uses ${show(extra[0])}. Give it a value, like "${variableSource(extra[0])} = 2".`, implicit.line)
  }
}
