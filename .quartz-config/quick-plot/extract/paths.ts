// Parametric and polar curves, in 2D and 3D: which variables they run along,
// and over what range.

import { type Node, variablesOf } from "../math/ast.ts"
import { resolveCondition } from "../parse/condition.ts"
import { variableSource } from "../parse/tokenizer.ts"
import { show } from "./expressions.ts"
import { ExtractError, type Path, type Path3d, type PlotSpec, withLine } from "./spec.ts"
import { POLAR_ANGLES } from "./statements.ts"

/** Finds a parametric or polar curve's variable and the range it runs over. */
export function resolvePath(path: Path, spec: PlotSpec) {
  const { line } = path
  const free = [...new Set([...variablesOf(path.x), ...variablesOf(path.y)])].filter((v) => !(v in spec.parameters))
  if (path.polar) {
    const angle = free.find((v) => POLAR_ANGLES.includes(v))!
    const others = free.filter((v) => v !== angle)
    if (others.length) throw new ExtractError(`A polar curve uses one angle, ${show(angle)}; give ${show(others[0])} a value, like "${variableSource(others[0])} = 2".`, line)
    path.parameter = angle
    const r = path.x
    const theta: Node = { kind: "variable", name: angle }
    path.x = { kind: "binary", op: "*", left: r, right: { kind: "call", name: "cos", args: [theta] } }
    path.y = { kind: "binary", op: "*", left: r, right: { kind: "call", name: "sin", args: [theta] } }
  } else {
    if (free.length === 0) throw new ExtractError("A parametric curve needs a variable to run along, like (cos t, sin t).", line)
    if (free.length > 1) throw new ExtractError(`A parametric curve runs along one variable, but this uses ${free.map(show).join(" and ")}. Give the others values, like "${variableSource(free[1])} = 2"${free.length === 2 ? `, or for a vector field write \\vec{F}(${[...free].sort().map(variableSource).join(", ")}) = (…) or start the line with "field"` : ""}.`, line)
    path.parameter = free[0]
  }
  if (!path.condition) return
  const [c] = path.condition
  if (path.condition.length > 1 || c.variable !== path.parameter) {
    throw new ExtractError(`The condition must be on ${show(path.parameter)}, the variable the curve runs along, like "for 0 <= ${variableSource(path.parameter)} <= 2pi".`, line)
  }
  const d = withLine(line, () => resolveCondition(c, spec.parameters))
  const min = Number.isFinite(d.min) ? d.min : d.max - 2 * Math.PI
  const max = Number.isFinite(d.max) ? d.max : min + 2 * Math.PI
  path.domain = { min, max, text: d.text }
}

/**
 * Finds a 3D parametric curve's variable, or a surface's two, and where they
 * run: 0 to 2π each unless a condition says otherwise, as in
 * "for 0 <= u <= 2pi and 0 <= v <= pi".
 */
export function resolvePath3d(path: Path3d, spec: PlotSpec) {
  const { line } = path
  const free = [...new Set(path.coords.flatMap((c) => variablesOf(c)))].filter((v) => !(v in spec.parameters))
  if (free.length === 0) throw new ExtractError("A 3D parametric curve needs a variable to run along, like (cos t, sin t, t).", line)
  if (free.length > 2) {
    throw new ExtractError(`A 3D parametric curve runs along one variable and a surface along two, but this uses ${free.map(show).join(", ")}. Give the others values, like "${variableSource(free[2])} = 2".`, line)
  }
  path.parameters = free
  path.domains = free.map(() => ({ min: 0, max: 2 * Math.PI, text: null }))
  for (const c of path.condition ?? []) {
    const k = free.indexOf(c.variable)
    if (k < 0) throw new ExtractError(`The condition uses ${show(c.variable)}, but this curve runs along ${free.map(show).join(" and ")}.`, line)
    const d = withLine(line, () => resolveCondition(c, spec.parameters))
    const min = Number.isFinite(d.min) ? d.min : d.max - 2 * Math.PI
    path.domains[k] = { min, max: Number.isFinite(d.max) ? d.max : min + 2 * Math.PI, text: d.text }
  }
}
