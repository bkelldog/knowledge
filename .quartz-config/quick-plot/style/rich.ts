// Math in titles, axis labels, legends and point labels, drawn as SVG text:
//
//   V_{out}, x_0         subscripts
//   e^{-t}, x^2          superscripts
//   \omega, \Delta t     Greek letters, and symbols like \le, \infty, \to
//   \frac{a}{b}          written inline as a/b; \sqrt{x} as √(x)
//   $x$ and $f(x)$       inside dollar signs, single letters are italic
//
// One level of script only: x_{i_0} keeps the inner _ as text.

import { GREEK } from "../math/builtins.ts"

const SYMBOLS: Record<string, string> = {
  pi: "π", cdot: "·", times: "×", div: "÷", pm: "±", mp: "∓", le: "≤", leq: "≤", ge: "≥", geq: "≥",
  ne: "≠", neq: "≠", approx: "≈", equiv: "≡", sim: "∼", propto: "∝", infty: "∞", to: "→", rightarrow: "→",
  leftarrow: "←", Rightarrow: "⇒", leftrightarrow: "↔", deg: "°", circ: "°", partial: "∂", nabla: "∇",
  int: "∫", oint: "∮", sum: "Σ", prod: "Π", sqrt: "√", angle: "∠", degree: "°", ell: "ℓ", hbar: "ħ",
  Re: "Re", Im: "Im", in: "∈", cdots: "⋯", ldots: "…", dots: "…", prime: "′", varepsilon: "ε", varphi: "φ",
  vartheta: "θ", ast: "∗", star: "⋆", perp: "⊥", parallel: "∥", lvert: "|", rvert: "|", vert: "|",
}

// Commands that only change spacing or font.
const IGNORED = ["left", "right", "big", "Big", "displaystyle", "mathrm", "text", "mathit", "operatorname", "mathbf", "boldsymbol"]

interface Segment {
  text: string
  script: "sub" | "sup" | null
  italic: boolean
}

/** Reads a {…} group at `i`, or one character. */
function group(s: string, i: number): { body: string; end: number } {
  if (s[i] !== "{") {
    // A sign may lead a one-character script, as in e^-t.
    const m = /^[-+−]?(\\[a-zA-Z]+|[^\s])/u.exec(s.slice(i))
    return m ? { body: m[0], end: i + m[0].length } : { body: "", end: i }
  }
  let depth = 0
  for (let j = i; j < s.length; j++) {
    if (s[j] === "{") depth++
    else if (s[j] === "}" && --depth === 0) return { body: s.slice(i + 1, j), end: j + 1 }
  }
  return { body: s.slice(i + 1), end: s.length }
}

/** Replaces LaTeX commands with the characters they stand for. */
function symbols(s: string): string {
  let out = ""
  for (let i = 0; i < s.length; ) {
    if (s[i] !== "\\") {
      out += s[i++]
      continue
    }
    const m = /^\\([a-zA-Z]+|.)/.exec(s.slice(i))!
    const name = m[1]
    i += m[0].length
    if (name === "frac" || name === "dfrac" || name === "tfrac") {
      const num = group(s, skipSpace(s, i))
      const den = group(s, skipSpace(s, num.end))
      const wrap = (t: string) => (t.length > 1 && /[-+ ]/.test(t) ? `(${t})` : t)
      out += `${wrap(symbols(num.body))}/${wrap(symbols(den.body))}`
      i = den.end
    } else if (name === "sqrt" && s[skipSpace(s, i)] === "{") {
      const arg = group(s, skipSpace(s, i))
      const body = symbols(arg.body)
      out += body.length > 1 ? `√(${body})` : `√${body}`
      i = arg.end
    } else if (name in GREEK) out += GREEK[name]
    else if (name in SYMBOLS) out += SYMBOLS[name]
    else if (IGNORED.includes(name)) out += ""
    else if (name === "," || name === ";" || name === " " || name === "quad") out += " "
    else if (name === "{" || name === "}" || name === "$" || name === "_" || name === "%") out += name
    else out += name
  }
  return out
}

const skipSpace = (s: string, i: number) => {
  while (s[i] === " ") i++
  return i
}

/** Splits text into runs of normal, subscript and superscript text. */
export function segments(text: string): Segment[] {
  const out: Segment[] = []
  const push = (t: string, script: Segment["script"], italic: boolean) => {
    if (!t) return
    const last = out[out.length - 1]
    if (last && last.script === script && last.italic === italic) last.text += t
    else out.push({ text: t, script, italic })
  }
  // $…$ marks math, where single letters are italic.
  const parts = text.split(/(?<!\\)\$/)
  parts.forEach((part, k) => {
    const math = k % 2 === 1
    const addText = (t: string, script: Segment["script"]) => {
      // Strip grouping braces, then italicise lone letters in math.
      const plain = symbols(t).replace(/[{}]/g, "")
      if (!math) return push(plain, script, false)
      for (const piece of plain.split(/(?<![A-Za-z])([A-Za-z])(?![A-Za-z])/)) {
        if (piece) push(piece, script, /^[A-Za-z]$/.test(piece))
      }
    }
    let start = 0
    for (let i = 0; i < part.length; i++) {
      const ch = part[i]
      if ((ch !== "_" && ch !== "^") || part[i - 1] === "\\") continue
      const g = group(part, i + 1)
      // A lone ^ or _ with nothing to raise stays as it is, as in e^(x).
      if (!g.body || (part[i + 1] !== "{" && /^[([]/.test(g.body))) continue
      addText(part.slice(start, i), null)
      addText(g.body, ch === "_" ? "sub" : "sup")
      start = g.end
      i = g.end - 1
    }
    addText(part.slice(start), null)
  })
  return out
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/**
 * SVG for text with math in it: <tspan>s for scripts and italics, to go
 * inside a <text> of font size `size`. Also its plain form, for aria-label
 * and sizing, and its length in characters.
 */
export function richText(text: string, size: number): { svg: string; plain: string; length: number } {
  const segs = segments(text)
  let svg = ""
  let shift = 0
  let length = 0
  for (const seg of segs) {
    const target = seg.script === "sub" ? size * 0.3 : seg.script === "sup" ? -size * 0.4 : 0
    const attrs = [
      target !== shift ? ` dy="${Math.round((target - shift) * 100) / 100}"` : "",
      seg.script ? ` font-size="${Math.round(size * 0.72 * 100) / 100}"` : "",
      seg.italic ? ` font-style="italic"` : "",
    ].join("")
    shift = target
    svg += attrs ? `<tspan${attrs}>${escape(seg.text)}</tspan>` : escape(seg.text)
    length += [...seg.text].length * (seg.script ? 0.72 : 1)
  }
  return { svg, plain: segs.map((s) => s.text).join(""), length }
}
