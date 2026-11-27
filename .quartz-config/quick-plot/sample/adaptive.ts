// Adds samples where a curve bends, so narrow peaks and fast wiggles like
// sin(1/x) come out smooth without sampling the whole range finely.
//
// Each gap between samples is split while its midpoint lies off the straight
// line between its ends by more than about a pixel, down to a limited depth
// and within a budget of points.

const MAX_DEPTH = 6
const MAX_POINTS = 8000
// How far off the line a midpoint may be, as a share of the curve's height.
const TOLERANCE = 0.002

/** `xs` and `ys` with points added where the curve bends; `height` is the curve's spread of values. */
export function refine(f: (x: number) => number, xs: number[], ys: number[], height: number): { xs: number[]; ys: number[] } {
  const out = { xs: [xs[0]], ys: [ys[0]] }
  let budget = MAX_POINTS - xs.length
  const split = (a: number, fa: number, b: number, fb: number, depth: number) => {
    if (depth >= MAX_DEPTH || budget <= 0) return
    const m = (a + b) / 2
    const fm = f(m)
    // Where it's undefined the sampler finds the edge itself.
    if (!Number.isFinite(fa) || !Number.isFinite(fb) || !Number.isFinite(fm)) return
    if (Math.abs(fm - (fa + fb) / 2) <= TOLERANCE * height) return
    budget--
    split(a, fa, m, fm, depth + 1)
    out.xs.push(m)
    out.ys.push(fm)
    split(m, fm, b, fb, depth + 1)
  }
  for (let i = 1; i < xs.length; i++) {
    split(xs[i - 1], ys[i - 1], xs[i], ys[i], 0)
    out.xs.push(xs[i])
    out.ys.push(ys[i])
  }
  return out
}
