// What the 2D SVG renderer draws: curves, shaded areas and annotations, in
// axis space, with their colours and line styles.

import type { Piece } from "../sample/sample.ts"

export interface Marker {
  x: number
  y: number
  /** Hollow, for an end the curve doesn't include. */
  open: boolean
}

export interface Curve {
  pieces: Piece[]
  /** Dirac impulses, drawn as arrows from 0 up (or down) to their weight. */
  impulses: { x: number; weight: number }[]
  /** A discrete signal: a stem from 0 to each value, with a dot on top. */
  stems?: { x: number; y: number }[]
  /** A vector field's arrows, from (x, y) to (tx, ty). */
  arrows?: { x: number; y: number; tx: number; ty: number }[]
  label: string
  markers: Marker[]
  color: { light: string; dark: string }
  width: number
  dash: "solid" | "dashed" | "dotted"
  /** Listed in the legend; contour lines aren't, one at each level. */
  inLegend?: boolean
  /** The legend's key: a line (the default), or an arrow for a vector field. */
  key?: "line" | "arrow"
}

/** A shaded area: runs of [x, top, bottom]. */
export interface Area {
  runs: [number, number, number][][]
  color: { light: string; dark: string }
  /** Outline each run, as the rectangles of a Riemann sum. */
  outline?: boolean
}

/** A point, a label, a vertical or horizontal line, or a cross marking a pole. */
export interface Annotation {
  kind: "point" | "label" | "vline" | "hline" | "cross"
  x: number
  y: number
  text: string | null
  open: boolean
  position: "above" | "below" | "left" | "right" | null
  /** Null to use the text colour. */
  color: { light: string; dark: string } | null
  width: number
  dash: "solid" | "dashed" | "dotted"
}

export interface Extras {
  areas: Area[]
  annotations: Annotation[]
}

export interface Frame {
  /** On a log axis, min and max are powers of 10, as is every x or y drawn. */
  x: { min: number; max: number; piTicks: boolean; log?: boolean }
  y: { min: number; max: number; piTicks: boolean; log?: boolean }
  title: string | null
  xLabel: string | null
  yLabel: string | null
  grid: boolean
  legend: boolean
  /** Makes element ids unique when several plots share a page. */
  id: string
  /** Use the system's dark setting when the page gives no theme. */
  followSystemTheme: boolean
}
