// The extraction layer: reads a whole ```plot block and pulls out what to plot
// and how. Each line is one of:
//
//   x^2x                     an expression (several per line with ;)
//   y = x^2,  f(x) = x^2     an expression with a label
//   g(x) = 2 f(x)            a labelled function may be used in other lines
//   z = sin x cos y          a surface: two variables make a 3D plot
//   x^2 for x > 3            an expression drawn only where the condition holds
//                            (see condition.ts for the forms it takes)
//   x[n] = 0.8^n u[n]        a discrete-time signal, drawn as stems
//   (cos t, sin 2t)          a parametric curve; r = 1 + cos θ is a polar one
//   (cos t, sin t, t/5)      a 3D parametric curve; with two variables, a surface
//   x^2 + y^2 = 1            an implicit curve
//   H(s) = 1/(s + 1)         a transfer function, drawn over the s-plane
//   |1/(1 + j ω)|            j (or i) is the imaginary unit
//   g(x) = f'(x)             derivatives of functions
//   tangent f(x) at 1        a tangent line; riemann f(x), 0 to 2, 8 a Riemann sum
//   fill x^2, 0 to 2         shading under a curve, or between two
//   field (-y, x)            a vector field, drawn as arrows; also \vec{F}(x, y) = …
//                            (see fields.ts for the forms it takes)
//   point (1, 2) "max"       a dot, with an optional label
//   vline x = pi             a vertical or horizontal line (also hline)
//   sin x [blue, dashed]     an expression with a style (see style.ts)
//   a = 2                    a parameter used by the other lines
//   x: -2pi to 2pi           an option (see OPTION_KEYS)
//   # note                   a comment
//
// Every expression is normalised (LaTeX, Unicode) and parsed here, so later
// stages only see trees. The work goes in phases, below, each a function.
// A line that can't be read is set aside as a problem, so the rest of the
// block can still be drawn.

import { type Node, variablesOf } from "../math/ast.ts"
import { IMAGINARY_UNITS } from "../math/builtins.ts"
import { withImaginary } from "../math/imaginary.ts"
import { resolveCondition } from "../parse/condition.ts"
import { variableSource } from "../parse/tokenizer.ts"
import { ANNOTATION, type Pending, readAnnotation, resolveMark } from "./annotations.ts"
import { readVariable, show } from "./expressions.ts"
import { isField, readField } from "./fields.ts"
import { findDefinitions, inline } from "./functions.ts"
import {
  OPTION_KEYS,
  type OptionKey,
  OPTIONS_3D,
  parseArrows,
  parseBoolean,
  parseColors,
  parseContour,
  parseDensity,
  parseLevels,
  parseResolution,
  parseScale,
  parseThickness,
  parseView,
} from "./options.ts"
import { resolvePath, resolvePath3d } from "./paths.ts"
import { LOG_WORD, parseRange } from "./ranges.ts"
import { ExtractError, type Field, newSpec, type PlotSpec, type Series, withLine } from "./spec.ts"
import { OMEGA, SIGMA, splaneSeries, toSPlane } from "./splane.ts"
import { readStatement } from "./statements.ts"
import { tangentLine } from "./tangent.ts"
import { splitStatements } from "./text.ts"
import { checkImplicitVariables, checkSurfaceVariables, chooseVariables } from "./variables.ts"

/** Reads a plot block, throwing on the first line that can't be read. */
export function extract(source: string): PlotSpec {
  const { spec, problems } = extractAll(source)
  if (problems.length) throw problems[0]
  return spec
}

/**
 * Reads a plot block, setting aside the lines that can't be read. Throws only
 * when nothing at all can be drawn, or the plot as a whole doesn't make sense,
 * as when it isn't clear which variable goes on the x-axis.
 */
export function extractAll(source: string): { spec: PlotSpec; problems: ExtractError[] } {
  const spec = newSpec(findDefinitions(source))
  const reading: Reading = { pending: { fills: [], marks: [], tangents: [] }, ranges: [], variables: null, options3d: [], fieldOptions: [], problems: [] }

  readLines(source, spec, reading)
  if (isEmpty(spec, reading)) throw reading.problems[0] ?? new ExtractError("Nothing to plot. Write an expression, like x^2.", 1)
  finishExpressions(spec, reading)
  chooseInputs(spec, reading)
  keepTo2D(spec, reading)
  resolveFields(spec, reading)
  addTangents(spec, reading)
  resolvePaths(spec, reading)
  resolveConditions(spec, reading)
  resolveRanges(spec, reading)
  resolveFills(spec, reading)
  resolveMarks(spec, reading)
  if (isEmpty(spec, reading)) throw reading.problems[0]
  return { spec, problems: reading.problems }
}

/** What's gathered while reading lines, before the variables are known. */
interface Reading {
  pending: Pending
  ranges: { key: "x" | "y" | "z"; text: string; line: number }[]
  /** Named with var:, or null to choose them. */
  variables: string[] | null
  options3d: { key: string; line: number }[]
  /** density: and arrows:, which only apply to vector fields. */
  fieldOptions: { key: string; line: number }[]
  problems: ExtractError[]
}

/** Runs one step, setting the problem aside if it fails; returns whether it worked. */
function attempt(reading: Reading, step: () => void): boolean {
  try {
    step()
    return true
  } catch (e) {
    if (!(e instanceof ExtractError)) throw e
    reading.problems.push(e)
    return false
  }
}

function isEmpty(spec: PlotSpec, { pending }: Reading): boolean {
  const things = [spec.series, spec.paths, spec.paths3d, spec.implicits, spec.fields, spec.fills, spec.marks, pending.fills, pending.marks, pending.tangents]
  return things.every((list) => list.length === 0)
}

// ── Reading lines ───────────────────────────────────────────────────────────

function readLines(source: string, spec: PlotSpec, reading: Reading) {
  source.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1
    const text = raw.trim()
    if (!text || text.startsWith("#") || text.startsWith("//") || text.startsWith("%")) return

    const option = /^([a-zA-Z]+)\s*:\s*(.*)$/.exec(text)
    if (option && (OPTION_KEYS as readonly string[]).includes(option[1].toLowerCase())) {
      attempt(reading, () => readOption(option[1].toLowerCase() as OptionKey, option[2].trim(), line, spec, reading))
      return
    }
    for (const part of splitStatements(text)) {
      const annotation = ANNOTATION.exec(part)
      attempt(reading, () => {
        if (isField(part)) readField(part, line, spec)
        else if (annotation) readAnnotation(annotation[1].toLowerCase(), annotation[2], line, spec, reading.pending)
        else readStatement(part, line, spec)
      })
    }
  })
}

function readOption(key: OptionKey, value: string, line: number, spec: PlotSpec, reading: Reading) {
  if (OPTIONS_3D.includes(key)) reading.options3d.push({ key, line })
  if (key === "density" || key === "arrows") reading.fieldOptions.push({ key, line })
  if (key === "x" || key === "y" || key === "z") reading.ranges.push({ key, text: value, line })
  else if (key === "title") spec.title = value
  else if (key === "xlabel") spec.xLabel = value
  else if (key === "ylabel") spec.yLabel = value
  else if (key === "zlabel") spec.zLabel = value
  else if (key === "grid") spec.grid = parseBoolean(value, line)
  else if (key === "legend") spec.legend = parseBoolean(value, line)
  else if (key === "view") spec.view = parseView(value, line)
  else if (key === "resolution") spec.resolution = parseResolution(value, line)
  else if (key === "thickness") spec.thickness = parseThickness(value, line)
  else if (key === "colors" || key === "colours") spec.colors = parseColors(value, line)
  else if (key === "contrast") spec.exactColors = !parseBoolean(value, line)
  else if (key === "xscale" || key === "yscale") spec[key === "xscale" ? "xLog" : "yLog"] = parseScale(value, line)
  else if (key === "contour" || key === "contours") spec.contour = parseContour(value, line)
  else if (key === "levels") spec.levels = parseLevels(value, line)
  else if (key === "splane") spec.splane = parseBoolean(value, line)
  else if (key === "density") spec.density = parseDensity(value, line)
  else if (key === "arrows") spec.arrows = parseArrows(value, line)
  else reading.variables = value.split(/\s*,\s*|\s+/).filter(Boolean).map((v) => readVariable(v, `"${v}" in var: isn't a variable name.`, line))
}

// ── Finishing expressions ───────────────────────────────────────────────────

/**
 * Fills in calls to functions defined further down, and makes j and i the
 * imaginary unit unless they're given a value or named in var:.
 */
function finishExpressions(spec: PlotSpec, reading: Reading) {
  const named = reading.variables ?? []
  const units = IMAGINARY_UNITS.filter((u) => !named.includes(u) && !(u in spec.parameters))
  const finish = (node: Node, line: number) => withImaginary(inline(node, spec, line), units)
  spec.series = spec.series.filter((s) => attempt(reading, () => (s.node = finish(s.node, s.line))))
  reading.pending.fills = reading.pending.fills.filter(({ fill }) =>
    attempt(reading, () => {
      fill.upper = finish(fill.upper, fill.line)
      fill.lower = fill.lower && finish(fill.lower, fill.line)
    }),
  )
  spec.paths = spec.paths.filter((path) =>
    attempt(reading, () => {
      path.x = finish(path.x, path.line)
      path.y = finish(path.y, path.line)
    }),
  )
  spec.paths3d = spec.paths3d.filter((path) => attempt(reading, () => (path.coords = path.coords.map((c) => finish(c, path.line)))))
  spec.implicits = spec.implicits.filter((implicit) => attempt(reading, () => (implicit.node = finish(implicit.node, implicit.line))))
  spec.fields = spec.fields.filter((field) => attempt(reading, () => (field.components = field.components.map((c) => finish(c, field.line)))))
  reading.pending.tangents = reading.pending.tangents.filter((t) => attempt(reading, () => (t.expression = finish(t.expression, t.line))))
}

// ── Choosing the input variables ────────────────────────────────────────────

/** The x-axis variable, and for a surface the second one; whether the plot is 2D or 3D. */
function chooseInputs(spec: PlotSpec, reading: Reading) {
  const transfers = splaneSeries(spec)
  if (transfers.length) {
    transfers.forEach(toSPlane)
    spec.variable = SIGMA
    spec.variable2 = OMEGA
  } else {
    const chosen = reading.variables ?? fieldInputs(spec, reading) ?? chooseVariables(spec, reading.pending.tangents.map((t) => t.expression))
    if (chosen.length > 2) throw new ExtractError(`At most two variables can be plotted; "var:" names ${chosen.join(", ")}.`, 1)
    spec.variable = chosen[0]
    spec.variable2 = chosen[1] ?? null
    // Beside a 3D parametric object, a surface like z = 0 is over x and y.
    if (!spec.variable2 && spec.paths3d.length && spec.series.length && spec.variable === "x") spec.variable2 = "y"
    // Beside a vector field in space, the second variable is the field's.
    const spatial = spec.fields.find((f) => f.components.length === 3)
    if (!spec.variable2 && spatial) spec.variable2 = fieldVariables(spatial)[1]
  }
  spec.dimensions = spec.variable2 || spec.paths3d.length || spec.fields.some((f) => f.components.length === 3) ? 3 : 2

  if (spec.dimensions === 3) {
    spec.series = spec.series.filter((s) => attempt(reading, () => checkSurface(s, spec)))
  } else {
    for (const { key, line } of reading.options3d) {
      // Contours may be asked for alone; a plot of x and y alone is still 2D.
      const note = `"${key}:" on line ${line} only applies to 3D plots, so it was ignored.`
      if (!spec.notes.includes(note)) spec.notes.push(note)
    }
  }
}

function checkSurface(series: Series, spec: PlotSpec) {
  if (series.discrete) throw new ExtractError("Discrete signals can only be drawn in 2D plots.", series.line)
  if (spec.variable2) checkSurfaceVariables(series, spec)
  else throw new ExtractError("A curve of one variable can't go in a 3D plot. Write it as a 3D curve, like (t, f(t), 0).", series.line)
}

/** Shading, marks, tangents, 2D paths and implicit curves belong to 2D plots. */
function keepTo2D(spec: PlotSpec, reading: Reading) {
  if (spec.dimensions === 2) {
    spec.implicits = spec.implicits.filter((implicit) => attempt(reading, () => checkImplicitVariables(implicit, spec)))
    return
  }
  const only2d = (line: number, what: string) => attempt(reading, () => {
    throw new ExtractError(`${what} can only be drawn in 2D plots.`, line)
  })
  reading.pending.fills = reading.pending.fills.filter(({ fill }) => only2d(fill.line, "Shading"))
  reading.pending.marks = reading.pending.marks.filter((m) => only2d(m.line, "Points and lines"))
  reading.pending.tangents = reading.pending.tangents.filter((t) => only2d(t.line, "Tangent lines"))
  spec.paths = spec.paths.filter((p) => only2d(p.line, "Parametric and polar curves in two coordinates"))
  spec.implicits = spec.implicits.filter((i) => only2d(i.line, "Equations like x^2 + y^2 = 1"))
}

// ── Vector fields ───────────────────────────────────────────────────────────

/** A field's variables: those its name gives, else x, y and, in space, z. */
const fieldVariables = (field: Field) => (field.variables.length ? field.variables : ["x", "y", "z"].slice(0, field.components.length))

/**
 * With nothing else to choose the inputs from, the first field's: its first
 * variable on the x-axis, and in space its second too.
 */
function fieldInputs(spec: PlotSpec, reading: Reading): string[] | null {
  const [field] = spec.fields
  if (!field || spec.series.length || reading.pending.tangents.length || reading.pending.fills.length) return null
  return fieldVariables(field).slice(0, field.components.length === 3 ? 2 : 1)
}

/** Each field's variables must be the plot's axes, and anything else in it needs a value. */
function resolveFields(spec: PlotSpec, reading: Reading) {
  spec.fields = spec.fields.filter((field) => attempt(reading, () => resolveField(field, spec)))
  if (spec.fields.length) return
  for (const { key, line } of reading.fieldOptions) {
    const note = `"${key}:" on line ${line} only applies to vector fields, so it was ignored.`
    if (!spec.notes.includes(note)) spec.notes.push(note)
  }
}

function resolveField(field: Field, spec: PlotSpec) {
  const { line } = field
  const spatial = field.components.length === 3
  if (spec.dimensions === 3 && !spatial) {
    throw new ExtractError("A vector field in the plane can't go in a 3D plot. Give it a third component, like (-y, x, 0).", line)
  }
  const variables = fieldVariables(field)
  const axes = spatial ? [spec.variable, spec.variable2!] : [spec.variable]
  if (axes.some((v, k) => variables[k] !== v)) {
    const shown = variables.map(show).join(", ")
    throw new ExtractError(
      spatial
        ? `This field is over ${shown}, but the plot's other lines are over ${show(spec.variable)} and ${show(spec.variable2!)}.`
        : `This field is over ${shown}, but the x-axis variable is ${show(spec.variable)}.`,
      line,
    )
  }
  const extra = [...new Set(field.components.flatMap((c) => variablesOf(c)))].filter((v) => !(v in spec.parameters) && !variables.includes(v))
  if (extra.length) {
    const names = variables.map(show)
    const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0]
    throw new ExtractError(`This field uses ${show(extra[0])}, which isn't ${list}. Give it a value, like "${variableSource(extra[0])} = 2".`, line)
  }
  field.variables = variables
}

// ── Resolving what depends on the variables ─────────────────────────────────

function addTangents(spec: PlotSpec, reading: Reading) {
  for (const tangent of reading.pending.tangents) attempt(reading, () => spec.series.push(tangentLine(tangent, spec)))
}

function resolvePaths(spec: PlotSpec, reading: Reading) {
  spec.paths = spec.paths.filter((path) => attempt(reading, () => resolvePath(path, spec)))
  spec.paths3d = spec.paths3d.filter((path) => attempt(reading, () => resolvePath3d(path, spec)))
}

/** Works out each curve's condition, now the parameters and variables are known. */
function resolveConditions(spec: PlotSpec, reading: Reading) {
  spec.series = spec.series.filter((series) => attempt(reading, () => resolveSeriesCondition(series, spec)))
}

function resolveSeriesCondition(series: Series, spec: PlotSpec) {
  const { condition, line } = series
  if (!condition) return
  const inputs = spec.variable2 ? [spec.variable, spec.variable2] : [spec.variable]
  if (!spec.variable2 && condition.length > 1) {
    throw new ExtractError(`A condition can only use one variable; found ${condition.map((c) => show(c.variable)).join(" and ")}.`, line)
  }
  for (const c of condition) {
    if (!inputs.includes(c.variable)) {
      throw new ExtractError(
        spec.variable2
          ? `The condition uses ${show(c.variable)}, but this surface's variables are ${show(spec.variable)} and ${show(spec.variable2)}.`
          : `The condition uses ${show(c.variable)}, but the x-axis variable is ${show(spec.variable)}.`,
        line,
      )
    }
    const domain = withLine(line, () => resolveCondition(c, spec.parameters))
    if (c.variable === spec.variable) series.domain = domain
    else series.domain2 = domain
  }
}

/** The x:, y: and z: lines, with "log" making an axis logarithmic: x: 0.1 to 1000 log. */
function resolveRanges(spec: PlotSpec, reading: Reading) {
  for (const { key, text, line } of reading.ranges) {
    if (key === "z" && spec.dimensions === 2) continue
    attempt(reading, () => {
      const axisVariable = key === "x" ? spec.variable : key === "y" ? (spec.variable2 ?? "y") : "z"
      const log = LOG_WORD.exec(text)
      const rest = log ? text.replace(LOG_WORD, "").trim() : text
      if (log && spec.dimensions === 3) throw new ExtractError("Log axes are only for 2D plots.", line)
      if (log) spec[key === "x" ? "xLog" : "yLog"] = true
      if (rest) spec[key] = { ...parseRange(rest, line, spec, axisVariable), ...(log ? { log: true } : {}) }
      const range = spec[key]
      if (log && range && range.min <= 0) throw new ExtractError(`A log axis has to start above 0, like "${key}: 0.1 to 1000 log".`, line)
    })
  }
  if ((spec.xLog || spec.yLog) && spec.fields.length) {
    spec.fields = spec.fields.filter((field) =>
      attempt(reading, () => {
        throw new ExtractError("Vector fields can't be drawn on log axes.", field.line)
      }),
    )
  }
  if ((spec.xLog || spec.yLog) && spec.dimensions === 3) {
    attempt(reading, () => {
      throw new ExtractError("Log axes are only for 2D plots.", 1)
    })
    spec.xLog = spec.yLog = false
  }
}

function resolveFills(spec: PlotSpec, reading: Reading) {
  for (const { fill, interval } of reading.pending.fills) {
    attempt(reading, () => {
      const extra = [fill.upper, fill.lower].flatMap((n) => (n ? variablesOf(n) : [])).filter((v) => v !== spec.variable && !(v in spec.parameters))
      if (extra.length) throw new ExtractError(`The shading uses ${show(extra[0])}, but the x-axis variable is ${show(spec.variable)}.`, fill.line)
      if (interval) fill.domain = parseRange(interval, fill.line, spec, spec.variable)
      spec.fills.push(fill)
    })
  }
}

function resolveMarks(spec: PlotSpec, reading: Reading) {
  for (const m of reading.pending.marks) attempt(reading, () => spec.marks.push(resolveMark(m, spec)))
}
