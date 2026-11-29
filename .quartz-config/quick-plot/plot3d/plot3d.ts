// Draws a 3D plot: surfaces z = f(x, y), 3D parametric curves and surfaces,
// vector fields, contours on the floor, and over the s-plane, poles, zeros
// and the jω-axis. Everything becomes faces, lines and markers in one scene, painted
// back to front (scene.ts).

import { attemptLine, LineError, type Problem } from "../errors.ts"
import type { Path3d, PlotSpec, Range, Series } from "../extract/spec.ts"
import { compile } from "../math/evaluate.ts"
import { hasImpulse } from "../math/impulse.ts"
import type { Domain } from "../parse/condition.ts"
import { pretty } from "../parse/pretty.ts"
import { colouredBySize, fieldLabel } from "../plot2d/fields.ts"
import { colorFor } from "../plot2d/palette.ts"
import { autoRange, DEFAULT_X, defaultRange, fit, takeIn } from "../plot2d/ranges.ts"
import { themeColors } from "../style/color.ts"
import { heightShade } from "../style/heightmap.ts"
import { DEFAULT_WIDTH } from "../style/style.ts"
import { BOX_HEIGHT, type Box } from "./camera.ts"
import { fieldPrimitives, sampleField } from "./fields.ts"
import { floorContours } from "./floor.ts"
import type { Entry } from "./legend.ts"
import { type SurfaceMesh, surfaceFaces } from "./mesh.ts"
import { parametricPrimitives, pointsOf, sampleParametric } from "./parametric.ts"
import type { Primitive } from "./scene.ts"
import { splanePrimitives } from "./splane.ts"
import { cameraFor, DEFAULT_VIEW, type Frame3d, renderSpaceSvg } from "./svg3d.ts"

// Cells along each side of a surface, unless `resolution:` says otherwise.
// Odd, so a range symmetric about 0 isn't sampled at 0, where a pole like
// 1/|s| would leave a hole.
const GRID = 41
const FIELD_WIDTH = 1.5

/** The plot's SVG, or null when nothing in it could be drawn. */
export function renderSpace(spec: PlotSpec, problems: Problem[]): string | null {
  // Parametric objects don't depend on the box, so they're sampled first, in case they set it.
  const objects = spec.paths3d.flatMap((path) => attemptLine(problems, () => [{ path, sampled: sampleParametric(path, spec) }]) ?? [])
  const points = objects.flatMap((o) => pointsOf(o.sampled))
  const x = spec.x ?? xyRange(spec.series.map((s) => s.domain), points.map((p) => p[0]))
  const y = spec.y ?? xyRange(spec.series.map((s) => s.domain2), points.map((p) => p[1]))

  const surfaces = spec.series.flatMap((series) => attemptLine(problems, () => [{ series, mesh: sampleSurface(series, spec, x, y) }]) ?? [])
  if (surfaces.length + objects.length + spec.fields.length === 0) return null
  // With only vector fields there are no heights to fit, so z gets the default range.
  const heights = [...surfaces.flatMap((s) => s.mesh.zs.flat()), ...points.map((p) => p[2])].filter(Number.isFinite)
  let box: Box = { x, y, z: spec.z ?? (heights.length ? autoRange(heights) : DEFAULT_X) }
  // Parametric objects drawn alone keep their shape: a sphere stays round.
  // A vector field alone keeps x and y at their default, and z as tall as the box allows.
  const fieldZ = { ...DEFAULT_X, min: DEFAULT_X.min * BOX_HEIGHT, max: DEFAULT_X.max * BOX_HEIGHT }
  if (surfaces.length === 0 && !spec.x && !spec.y && !spec.z) box = equalUnits({ x, y, z: points.length ? fit(points.map((p) => p[2])) : fieldZ })

  // One surface alone is coloured by height unless given a colour; several get one each.
  const many = surfaces.length + objects.filter((o) => o.sampled.kind === "surface").length > 1
  const surfaceColor = (index: number, own: Series["style"]) => (own?.color || spec.colors || many ? themeColors(colorFor(spec, index, own?.color), spec.exactColors).light : null)
  surfaces.forEach(({ series, mesh }, k) => {
    mesh.color = surfaceColor(k, series.style)
    mesh.others = surfaces.filter((_, j) => j !== k).map((s) => s.mesh.f)
  })

  const frame: Frame3d = {
    box,
    title: spec.title,
    labels: labels(spec, surfaces.map((s) => s.series)),
    grid: spec.grid,
    entries: [],
    view: spec.view ?? DEFAULT_VIEW,
  }
  const entries: Entry[] = []
  // A legend key in its own colour, or the middle of the scale for something coloured by value.
  const entryColor = (own: string | null) => {
    const { light, dark } = own ? { light: own, dark: null } : heightShade(0.5, spec.gradient)
    return { color: light, dark }
  }
  surfaces.forEach(({ series, mesh }) => entries.push({ label: surfaceLabel(series), ...entryColor(mesh.color), line: false }))
  objects.forEach(({ path, sampled }, k) => {
    const index = surfaces.length + k
    const color = sampled.kind === "curve" ? themeColors(colorFor(spec, index, path.style?.color), spec.exactColors).light : surfaceColor(index, path.style)
    entries.push({ label: objectLabel(path), ...entryColor(color), line: sampled.kind === "curve" })
  })
  // Vector fields are sampled once the box is known, since they fill it.
  const fields = spec.fields.flatMap((field) => attemptLine(problems, () => [{ field, arrows: sampleField(field, spec, box) }]) ?? [])
  const fieldColor = (index: number, field: (typeof fields)[number]["field"]) => themeColors(colorFor(spec, index, field.style?.color), spec.exactColors).light
  fields.forEach(({ field }, k) => {
    const own = colouredBySize(field, spec) ? null : fieldColor(surfaces.length + objects.length + k, field)
    entries.push({ label: fieldLabel(field), ...entryColor(own), line: true, arrow: true })
  })
  if (surfaces.length + objects.length + fields.length === 0) return null
  if (surfaces.some((s) => s.series.transfer) && x.min <= 0 && x.max >= 0) entries.push({ label: "jω-axis: |H(jω)|", color: "currentColor", line: true })
  if (spec.legend ?? true) frame.entries = entries

  const camera = cameraFor(frame)
  const primitives: Primitive[] = []
  for (const { mesh } of surfaces) primitives.push(...surfaceFaces(mesh, camera, spec.gradient))
  objects.forEach(({ path, sampled }, k) => {
    const entry = entries[surfaces.length + k]
    primitives.push(...parametricPrimitives(sampled, sampled.kind === "curve" ? entry.color : surfaceColor(surfaces.length + k, path.style), path.style?.width ?? spec.thickness ?? DEFAULT_WIDTH, camera, spec.gradient))
  })
  fields.forEach(({ field, arrows }, k) => {
    const own = fieldColor(surfaces.length + objects.length + k, field)
    const color = colouredBySize(field, spec) ? (t: number) => heightShade(t, spec.gradient) : () => ({ light: own, dark: null })
    primitives.push(...fieldPrimitives(arrows, color, field.style?.width ?? spec.thickness ?? FIELD_WIDTH, camera))
  })
  if (spec.contour === "floor") primitives.push(...floorContours(surfaces.map((s) => s.mesh), spec.levels, camera, spec.gradient))
  for (const { series } of surfaces) primitives.push(...splanePrimitives(series, spec, camera))
  return renderSpaceSvg(frame, camera, primitives)
}

/** z = f(x, y) on a grid, only where its condition holds and the plot shows. */
function sampleSurface(series: Series, spec: PlotSpec, x: Range, y: Range): SurfaceMesh {
  const label = surfaceLabel(series)
  if (hasImpulse(series.node)) throw new LineError("Impulses can only be drawn in 2D plots.", series.line)
  const [x0, x1] = [Math.max(x.min, series.domain?.min ?? -Infinity), Math.min(x.max, series.domain?.max ?? Infinity)]
  const [y0, y1] = [Math.max(y.min, series.domain2?.min ?? -Infinity), Math.min(y.max, series.domain2?.max ?? Infinity)]
  if (!(x1 > x0 && y1 > y0)) {
    const [axis, name] = x1 > x0 ? [y, "y"] : [x, "x"]
    throw new LineError(`"${label}" lies outside the plotted range, ${name}: ${axis.min} to ${axis.max}.`, series.line)
  }
  const n = spec.resolution ?? GRID
  const steps = (min: number, max: number) => Array.from({ length: n + 1 }, (_, i) => min + ((max - min) * i) / n)
  const g = compile(series.node)
  const scope = { ...spec.parameters }
  const f = (a: number, b: number) => {
    scope[spec.variable] = a
    scope[spec.variable2!] = b
    return g(scope)
  }
  const xs = steps(x0, x1)
  const ys = steps(y0, y1)
  const zs = xs.map((a) => ys.map((b) => f(a, b)))
  if (!zs.some((row) => row.some(Number.isFinite))) throw new LineError(`"${label}" has no real values in the plotted range.`, series.line)
  return { f, xs, ys, zs, color: null, others: [] }
}

// A surface keeps -5 to 5 while every condition overlaps it, so sigma > 0
// shows the half where the surface is drawn next to the half where it isn't.
// Otherwise it's fitted as in 2D. Parametric objects widen it to fit.
function xyRange(domains: (Domain | null)[], values: number[]): Range {
  if (domains.length === 0) return values.length ? fit(values) : DEFAULT_X
  const overlaps = (d: Domain | null) => !d || (d.max > DEFAULT_X.min && d.min < DEFAULT_X.max)
  return takeIn(domains.every(overlaps) ? DEFAULT_X : defaultRange(domains), values)
}

/** Widens the box's ranges so a unit is as long along x, y and z, allowing for the box's height. */
function equalUnits(box: Box): Box {
  const unit = Math.max(box.x.max - box.x.min, box.y.max - box.y.min, (box.z.max - box.z.min) / BOX_HEIGHT)
  const around = (r: Range, span: number): Range => {
    const middle = (r.min + r.max) / 2
    return { ...r, min: middle - span / 2, max: middle + span / 2 }
  }
  return { x: around(box.x, unit), y: around(box.y, unit), z: around(box.z, unit * BOX_HEIGHT) }
}

function surfaceLabel(series: Series): string {
  const expression = pretty(series.written)
  const conditions = [series.domain, series.domain2].filter((d) => d !== null).map((d) => d.text)
  return (series.label ? `${series.label} = ${expression}` : expression) + (conditions.length ? ` (${conditions.join(", ")})` : "")
}

function objectLabel(path: Path3d): string {
  const shown = `(${path.written.map(pretty).join(", ")})`
  const ranges = path.domains.filter((d) => d.text).map((d) => d.text)
  return (path.label ? `${path.label} = ${shown}` : shown) + (ranges.length ? ` (${ranges.join(", ")})` : "")
}

/**
 * Axis titles: the variables, and for one labelled surface its label on z;
 * |H(s)| over the s-plane. A vector field alone names all three.
 */
function labels(spec: PlotSpec, series: Series[]) {
  const name = (v: string) => pretty({ kind: "variable", name: v })
  const one = series.length === 1 ? series[0] : null
  const field = series.length === 0 ? spec.fields[0]?.variables : undefined
  const zDefault = one?.transfer && one.label && !one.label.startsWith("|") ? `|${one.label}|` : (one?.label ?? (series.length ? null : field ? name(field[2]) : "z"))
  return {
    x: spec.xLabel ?? (series.length ? name(spec.variable) : field ? name(field[0]) : "x"),
    y: spec.yLabel ?? (series.length && spec.variable2 ? name(spec.variable2) : field ? name(field[1]) : "y"),
    z: spec.zLabel ?? zDefault,
  }
}

