// Picks round tick values (1, 2 or 5 × 10ⁿ apart, multiples of π, or powers
// of 10 on a log axis) and formats their labels.

export interface Tick {
  value: number
  label: string
  /** A grid line without a label, as between the decades of a log axis. */
  minor?: boolean
}

export function niceStep(span: number, target: number): number {
  const raw = span / target
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)))
  const scaled = raw / magnitude
  const nice = scaled < 1.5 ? 1 : scaled < 3 ? 2 : scaled < 7 ? 5 : 10
  return nice * magnitude
}

/** On a log axis, min and max are powers of 10, and so are the tick values. */
export function ticks(min: number, max: number, target: number, piTicks: boolean, log = false): Tick[] {
  if (log) return logarithmic(min, max, target)
  return piTicks ? piBased(min, max, target) : decimal(min, max, target)
}

// A tick at each power of 10, or every few when there are many, with grid
// lines at 2, 3, … 9 between. Less than a decade gets ordinary ticks instead.
function logarithmic(min: number, max: number, target: number): Tick[] {
  if (max - min < 1) {
    return decimal(10 ** min, 10 ** max, target)
      .filter((t) => t.value > 0)
      .map((t) => ({ value: Math.log10(t.value), label: t.label }))
  }
  const step = Math.max(1, Math.ceil((max - min) / target))
  const inside = (v: number) => v >= min - 1e-9 && v <= max + 1e-9
  const out: Tick[] = []
  for (let k = Math.floor(min); k <= Math.ceil(max); k++) {
    if (inside(k) && k % step === 0) out.push({ value: k, label: powerOfTen(k) })
    if (step === 1) {
      for (let m = 2; m <= 9; m++) if (inside(k + Math.log10(m))) out.push({ value: k + Math.log10(m), label: "", minor: true })
    }
  }
  return out
}

const SUPERSCRIPT_DIGITS: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }

/** 0.01, 1, 1000, or 10⁻⁵ and 10⁶ when written out they'd be long. */
function powerOfTen(k: number): string {
  if (k >= -3 && k <= 4) return k < 0 ? (10 ** k).toFixed(-k) : String(10 ** k)
  return "10" + [...String(k)].map((c) => SUPERSCRIPT_DIGITS[c]).join("")
}

function decimal(min: number, max: number, target: number): Tick[] {
  const step = niceStep(max - min, target)
  const decimals = Math.max(0, -Math.floor(Math.log10(step) + 1e-9))
  const out: Tick[] = []
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) {
    const value = k * step
    out.push({ value, label: formatDecimal(value, decimals) })
  }
  return out
}

function formatDecimal(value: number, decimals: number): string {
  const text = Math.abs(value) < 1e-12 ? "0" : value.toFixed(decimals)
  return text.replace("-", "−")
}

// Steps of π/4, π/2, π, 2π, … whichever gives about `target` ticks.
function piBased(min: number, max: number, target: number): Tick[] {
  const span = (max - min) / Math.PI
  const fractions = [1 / 4, 1 / 2, 1, 2, 5, 10]
  const fraction = fractions.find((f) => span / f <= target * 1.5) ?? niceStep(span, target)
  const step = fraction * Math.PI
  const out: Tick[] = []
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) {
    out.push({ value: k * step, label: piLabel(k * fraction) })
  }
  return out
}

/** 0, π, −π, 2π, π/2, 3π/4 … for a multiple of π. */
function piLabel(multiple: number): string {
  if (Math.abs(multiple) < 1e-9) return "0"
  const sign = multiple < 0 ? "−" : ""
  const m = Math.abs(multiple)
  for (const den of [1, 2, 4]) {
    const num = Math.round(m * den)
    if (Math.abs(num / den - m) < 1e-9) {
      const top = num === 1 ? "π" : `${num}π`
      return sign + (den === 1 ? top : `${top}/${den}`)
    }
  }
  return sign + `${Number(m.toPrecision(3))}π`
}
