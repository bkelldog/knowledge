// Fitting the axes to what's drawn: default ranges, fitting values while
// ignoring asymptotes' tails, widening for marks, and keeping shapes round.

import { OPEN_RANGE_WIDTH } from "../extract/ranges.ts"
import type { Range } from "../extract/spec.ts"
import type { Domain } from "../parse/condition.ts"
import { robustSpread } from "../sample/sample.ts"

export const DEFAULT_X = { min: -5, max: 5, piTicks: false }
export const DEFAULT_LOG_X = { min: 0.01, max: 100, piTicks: false }
// The plot area's width over its height, roughly, for curves that should keep
// their shape, like a circle drawn as (cos t, sin t).
export const PLOT_ASPECT = 1.65

/** A range around some values, with a margin. */
export function fit(values: number[]) {
  if (values.length === 0) return DEFAULT_X
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (max - min < 1e-9) [min, max] = [min - 1, max + 1]
  const pad = 0.08 * (max - min)
  return { min: min - pad, max: max + pad, piTicks: false }
}

/** Widens a range to take in some values, with a margin. */
export function takeIn(range: { min: number; max: number; piTicks: boolean }, values: number[]) {
  if (values.length === 0) return range
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  if (lo >= range.min && hi <= range.max) return range
  const pad = 0.05 * (Math.max(hi, range.max) - Math.min(lo, range.min))
  return { ...range, min: lo < range.min ? lo - pad : range.min, max: hi > range.max ? hi + pad : range.max }
}

/**
 * Grows the narrower of two ranges so a unit is as long on both axes; left
 * alone when that would squash the shape into a sliver of the plot, as for a
 * curve far taller than it's wide.
 */
export function equalAspect(x: Range, y: Range): [Range, Range] {
  const [w, h] = [x.max - x.min, y.max - y.min]
  if (w / h < PLOT_ASPECT / 3 || w / h > PLOT_ASPECT * 3) return [x, y]
  if (w / h < PLOT_ASPECT) {
    const extra = (h * PLOT_ASPECT - w) / 2
    return [{ ...x, min: x.min - extra, max: x.max + extra }, y]
  }
  const extra = (w / PLOT_ASPECT - h) / 2
  return [x, { ...y, min: y.min - extra, max: y.max + extra }]
}

// Without an x: option the plot shows -5 to 5, widened or moved to take in
// every curve's condition: x > 3 alone shows 3 to 13, with a margin.
export function defaultRange(domains: (Domain | null)[]) {
  if (domains.every((d) => d === null)) return DEFAULT_X
  let min = Infinity
  let max = -Infinity
  for (const d of domains) {
    let lo = DEFAULT_X.min
    let hi = DEFAULT_X.max
    if (d) {
      lo = Number.isFinite(d.min) ? d.min : Number.isFinite(d.max) ? d.max - OPEN_RANGE_WIDTH : lo
      hi = Number.isFinite(d.max) ? d.max : Number.isFinite(d.min) ? d.min + OPEN_RANGE_WIDTH : hi
    }
    min = Math.min(min, lo)
    max = Math.max(max, hi)
  }
  const margin = 0.05 * (max - min)
  return { min: min - margin, max: max + margin, piTicks: false }
}

/** A range that shows the values, ignoring the tails of asymptotes. */
export function autoRange(ys: number[], log = false) {
  let min = Math.min(...ys)
  let max = Math.max(...ys)
  const spread = robustSpread(ys)
  if (max - min > 4 * spread && spread > 0) {
    // Something shoots off (1/x, tan x): frame the bulk of the curve instead.
    const sorted = [...ys].sort((a, b) => a - b)
    min = sorted[Math.floor(0.02 * (sorted.length - 1))]
    max = sorted[Math.ceil(0.98 * (sorted.length - 1))]
  }
  if (max - min < 1e-9) {
    min -= 1
    max += 1
  }
  // Show the axis when the curve sits just above or below it, as a step does.
  // A log axis has no 0 to show.
  if (!log && min > 0 && min < 0.3 * max) min = 0
  if (!log && max < 0 && max > 0.3 * min) max = 0
  const pad = 0.08 * (max - min)
  return { min: min - pad, max: max + pad, piTicks: false }
}

/**
 * Widens a range to take in values that must show, like the tips of impulse
 * arrows and points. They're added after autoRange so a tall impulse isn't
 * trimmed as an outlier.
 */
export function widen(range: { min: number; max: number; piTicks: boolean }, values: number[]) {
  const unset = !Number.isFinite(range.min) || !Number.isFinite(range.max)
  if (values.length === 0) return unset ? { min: -5, max: 5, piTicks: false } : range
  let lo = Math.min(...values)
  let hi = Math.max(...values)
  // Nothing else to fit: autoRange had no values, so fit these alone.
  if (unset) {
    if (hi - lo < 1e-9) [lo, hi] = [lo - 1, hi + 1]
    const pad = 0.12 * (hi - lo)
    return { ...range, min: lo - pad, max: hi + pad }
  }
  const pad = 0.12 * (Math.max(hi, range.max) - Math.min(lo, range.min))
  return { ...range, min: lo < range.min ? lo - pad : range.min, max: hi > range.max ? hi + pad : range.max }
}
