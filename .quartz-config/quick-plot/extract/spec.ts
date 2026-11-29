// What the extraction layer produces: a PlotSpec, everything a plot block
// asks for, with every expression parsed into a tree. Also the error type
// that carries the line a problem is on.

import type { Node } from "../math/ast.ts"
import type { Condition, Domain } from "../parse/condition.ts"
import type { GradientName } from "../style/heightmap.ts"
import type { Color, Style } from "../style/style.ts"

export interface Range {
  min: number
  max: number
  /** Set when the range was written in multiples of π, for π-based ticks. */
  piTicks: boolean
  /** A logarithmic axis. */
  log?: boolean
}

export interface Series {
  node: Node
  /** The expression as written, with calls like 2 f(x) kept, for the legend. */
  written: Node
  /** Label from the input (y, f(x), a name), or null to use the expression. */
  label: string | null
  /** The line it came from, 1-based, for error messages. */
  line: number
  /** One per variable the condition names; null if there's none. */
  condition: Condition[] | null
  /** The condition on the x-axis variable worked out, once parameters are known; null if none. */
  domain: Domain | null
  /** In 3D, the condition on the second variable worked out; null if none. */
  domain2: Domain | null
  /** Variables named in the label, as in f(x, y) = …. */
  arguments: string[]
  style: Style | null
  /** Drawn as stems at whole numbers: x[n] = …, or styled [stem]. */
  discrete: boolean
  /** The whole legend entry, when it isn't the label and expression. */
  caption: string | null
  /** Dots on the curve, like a tangent line's point of contact. */
  points: { x: number; y: number }[]
  /**
   * A transfer function of s, like H(s) = 1/(s + 1): drawn over the s-plane,
   * s = σ + jω. Its node becomes |H(σ + jω)|, and `transfer` keeps H itself.
   */
  splane: boolean
  transfer: Node | null
}

/** A curve given by an equation, like x^2 + y^2 = 1: where `node` (lhs − rhs) is 0. */
export interface Implicit {
  node: Node
  /** The two sides as written, for the legend. */
  written: Node[]
  label: string | null
  line: number
  style: Style | null
}

/**
 * A 3D parametric curve, (x(t), y(t), z(t)), or surface, (x(u, v), y(u, v),
 * z(u, v)): one variable along it makes a curve, two a surface.
 */
export interface Path3d {
  coords: Node[]
  written: Node[]
  label: string | null
  line: number
  condition: Condition[] | null
  /** The variables it runs along, once worked out: t, or u and v. */
  parameters: string[]
  /** Where each parameter runs; 0 to 2π unless a condition says otherwise. */
  domains: { min: number; max: number; text: string | null }[]
  style: Style | null
}

/**
 * A vector field, F(x, y) = (P, Q) in 2D or F(x, y, z) = (P, Q, R) in 3D,
 * drawn as arrows on a grid. Only made when asked for: with a field keyword
 * or a \vec on the name (extract/fields.ts).
 */
export interface Field {
  /** One per dimension: two for a 2D field, three for a 3D one. */
  components: Node[]
  written: Node[]
  /** As shown in the legend, like F(x, y); null for none. */
  label: string | null
  /** Named in the label, as in F(u, v) = …; empty to use x, y (and z). */
  variables: string[]
  line: number
  style: Style | null
}

/** How long a vector field's arrows are: in proportion to the vector, or all the same. */
export type ArrowLength = "scaled" | "equal"

/** Contour lines: none, a flat map instead of a surface, or under the surface. */
export type ContourMode = "off" | "map" | "floor"

/** A parametric curve, (x(t), y(t)), or a polar one, r(θ). */
export interface Path {
  /** For a polar curve, x and y are r cos θ and r sin θ once θ is known. */
  x: Node
  y: Node
  /** As written, for the legend: the two coordinates, or r. */
  written: Node[]
  polar: boolean
  label: string | null
  line: number
  condition: Condition[] | null
  /** The variable along the curve, t or θ, once worked out. */
  parameter: string
  /** Where the parameter runs. */
  domain: { min: number; max: number; text: string | null }
  style: Style | null
}

/** Shading under a curve, or between two. */
export interface Fill {
  upper: Node
  /** The other edge; null for the x-axis. */
  lower: Node | null
  /** The edges as written, to match a fill to the curve it shades. */
  written: Node[]
  /** Where it's shaded; null for the whole plot. */
  domain: { min: number; max: number } | null
  line: number
  style: Style | null
  /** Shade area below the x-axis in a second colour. */
  signed: boolean
  /** Rectangles (or trapezoids) instead of the exact area. */
  riemann: { n: number; method: RiemannMethod } | null
}

export type RiemannMethod = "left" | "right" | "mid" | "trapezoid"

/** Where a mark's label goes; null to place it automatically. */
export type Position = "above" | "below" | "left" | "right"

/** A point, a label on its own, or a vertical or horizontal line. */
export interface Mark {
  kind: "point" | "label" | "vline" | "hline"
  /** Unused for an hline. */
  x: number
  /** Unused for a vline. */
  y: number
  text: string | null
  line: number
  style: Style | null
  /** A hollow point. */
  open: boolean
  position: Position | null
}

/** A function labelled in the block, like f(x) = x^2, which other lines may call. */
export interface DefinedFunction {
  params: string[]
  /** Null until its line is read; lines may call functions defined further down. */
  body: Node | null
  line: number
}

export interface View {
  /** Degrees above the floor of the plot. */
  elevation: number
  /** Degrees round the vertical axis. */
  azimuth: number
}

export interface PlotSpec {
  series: Series[]
  parameters: Record<string, number>
  variable: string
  /** The second input variable of a 3D plot; null for a 2D plot. */
  variable2: string | null
  /** In 2D, x and y are the axes. In 3D, x and y are the two inputs and z the output. */
  x: Range | null
  y: Range | null
  z: Range | null
  title: string | null
  xLabel: string | null
  yLabel: string | null
  zLabel: string | null
  view: View | null
  /** Faces along each side of a 3D surface; null for the default. */
  resolution: number | null
  grid: boolean
  legend: boolean | null // null: decide from the number of series
  /** Line thickness for every curve without its own. */
  thickness: number | null
  /** Curve colours in order, replacing the defaults. */
  colors: Color[] | null
  /** Use colours exactly as given, without adjusting them for contrast. */
  exactColors: boolean
  /** Functions labelled in the block, by name. */
  functions: Record<string, DefinedFunction>
  fills: Fill[]
  marks: Mark[]
  paths: Path[]
  xLog: boolean
  yLog: boolean
  implicits: Implicit[]
  paths3d: Path3d[]
  fields: Field[]
  /** Arrows along each side of a vector field's grid; null for the default. */
  density: number | null
  arrows: ArrowLength
  /** 3 for surfaces, 3D parametric curves and 3D vector fields; 2 otherwise. */
  dimensions: 2 | 3
  contour: ContourMode
  /** How many contour levels, or the levels themselves; null for about 10. */
  levels: number | number[] | null
  /** Draw transfer functions over the s-plane, even without a capital H(s) label. */
  splane: boolean
  /** The scale for colouring by value; set by renderPlot from its options, not by the block. */
  gradient: GradientName
  notes: string[]
}

/** A spec with nothing in it yet, for `extract` to fill. */
export function newSpec(functions: Record<string, DefinedFunction>): PlotSpec {
  return {
    series: [],
    parameters: {},
    variable: "x",
    variable2: null,
    x: null,
    y: null,
    z: null,
    title: null,
    xLabel: null,
    yLabel: null,
    zLabel: null,
    view: null,
    resolution: null,
    grid: true,
    legend: null,
    thickness: null,
    colors: null,
    exactColors: false,
    functions,
    fills: [],
    marks: [],
    paths: [],
    xLog: false,
    yLog: false,
    implicits: [],
    paths3d: [],
    fields: [],
    density: null,
    arrows: "scaled",
    dimensions: 2,
    contour: "off",
    levels: null,
    splane: false,
    gradient: "viridis",
    notes: [],
  }
}

export class ExtractError extends Error {
  readonly line: number
  /** The text that failed and the place in it, for a caret under the error. */
  readonly detail?: { text: string; position: number }

  constructor(message: string, line: number, detail?: { text: string; position: number }) {
    super(message)
    this.line = line
    this.detail = detail
  }
}

/** Runs `fn`, turning a plain Error into an ExtractError for `line`. */
export function withLine<T>(line: number, fn: () => T): T {
  try {
    return fn()
  } catch (e) {
    if (e instanceof ExtractError || !(e instanceof Error)) throw e
    throw new ExtractError(e.message, line)
  }
}
