// Splits normalised math into tokens: numbers, names, operators and brackets.
// Runs of letters are split into known names and single-letter variables, so
// xsinx reads as x sin x; subscripts and primes attach to the name before them.

import { CONSTANTS, FUNCTIONS, GREEK, KNOWN_NAMES } from "../math/builtins.ts"

export class ParseError extends Error {
  readonly position: number

  constructor(message: string, position: number) {
    super(message)
    this.position = position
  }
}

type TokenType = "number" | "name" | "op" | "(" | ")" | "," | "|" | "end"

export interface Token {
  type: TokenType
  text: string
  position: number
  /** Whitespace directly before the token. */
  spaced: boolean
  /** A Greek letter or a subscripted name: always a variable. */
  variable?: boolean
  /** Primes after the name, as in f'(x). */
  primes?: number
}

/**
 * Functions defined in the plot block, like f(x) = x^2: name → number of
 * arguments. The parser reads f(…) as a call to them; extract.ts fills in the body.
 */
export type DefinedFunctions = Record<string, number>

export function tokenize(input: string, defined: DefinedFunctions = {}): Token[] {
  // Defined names longer than a letter split runs like the built-in ones do.
  const known = [...Object.keys(defined).filter((n) => n.length > 1), ...KNOWN_NAMES].sort((a, b) => b.length - a.length)
  const tokens: Token[] = []
  let i = 0
  let spaced = false
  const push = (type: TokenType, text: string, position: number, variable = false) => {
    tokens.push({ type, text, position, spaced, variable })
    spaced = false
  }
  // A subscript right after a name makes it part of the name: x_0, V_{in}.
  const subscript = () => {
    if (input[i] !== "_") return
    const last = tokens[tokens.length - 1]
    const at = i
    let sub: string
    if (input[i + 1] === "{") {
      const close = input.indexOf("}", i)
      sub = close === -1 ? "" : input.slice(i + 2, close)
      if (!/^[a-zA-Z0-9]+$/.test(sub)) throw new ParseError("A subscript can only hold letters and digits, like x_0 or V_{in}", at)
      i = close + 1
    } else {
      sub = input[i + 1] ?? ""
      if (!/^[a-zA-Z0-9]$/.test(sub)) throw new ParseError("Missing the subscript after _", at)
      i += 2
    }
    if (last?.type !== "name" || (last.text in FUNCTIONS && last.text.length > 1)) {
      throw new ParseError("Only variables can have subscripts", at)
    }
    last.text = `${last.text}_${sub}`
    last.variable = true
  }
  while (i < input.length) {
    const ch = input[i]
    if (/\s/.test(ch)) {
      spaced = true
      i++
    } else if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(input.slice(i))
      if (!m) throw new ParseError(`Unexpected "${ch}"`, i)
      push("number", m[0], i)
      i += m[0].length
    } else if (/[a-zA-Z]/.test(ch)) {
      // A run of letters is split into known names, longest first, and
      // otherwise into single-letter variables: xsinx → x sin x. A run that is
      // exactly a Greek letter's name, standing alone, is that letter: "eta"
      // and "2 eta" are η, but "etax" is e·t·a·x.
      const run = /^[a-zA-Z]+[0-9]?/.exec(input.slice(i))![0]
      const letters = run.replace(/[0-9]$/, "")
      let j = 0
      if (letters.length > 1 && letters in GREEK) {
        push("name", letters, i, true)
        j = letters.length
      }
      while (j < run.length) {
        const rest = run.slice(j)
        const name = known.find((n) => rest.startsWith(n))
        const take = name ?? (/^[a-zA-Z]/.test(rest) ? rest[0] : rest)
        if (/^[0-9]$/.test(take)) push("number", take, i + j)
        else push("name", take, i + j)
        j += take.length
      }
      i += run.length
      subscript()
      // Primes after a name: f'(x), f''(x).
      while (input[i] === "'") {
        const last = tokens[tokens.length - 1]
        last.primes = (last.primes ?? 0) + 1
        i++
      }
    } else if ("+-*/^".includes(ch)) {
      push("op", ch, i++)
    } else if ("(),|".includes(ch)) {
      push(ch as TokenType, ch, i++)
    } else if (ch === "[") {
      push("(", "(", i++)
    } else if (ch === "]") {
      push(")", ")", i++)
    } else if (ch === "\\") {
      const command = /^\\[a-zA-Z]+/.exec(input.slice(i))?.[0] ?? "\\"
      const name = command.slice(1)
      if (!(name in GREEK)) throw new ParseError(`Unknown LaTeX command ${command}`, i)
      push("name", name, i, true)
      i += command.length
      subscript()
    } else {
      throw new ParseError(`Unexpected "${ch}"`, i)
    }
  }
  push("end", "", input.length)
  return tokens
}

/** Writes a variable's name back as input text: omega_0 → \\omega_{0}. */
export function variableSource(name: string): string {
  const [base, sub] = name.split("_")
  return (base in GREEK ? `\\${base}` : base) + (sub ? `_{${sub}}` : "")
}

/**
 * The variable named by normalised text that is exactly one variable, like
 * "x", "\\omega" or "V_{in}"; otherwise null.
 */
export function variableName(text: string): string | null {
  let tokens: Token[]
  try {
    tokens = tokenize(text)
  } catch {
    return null
  }
  if (tokens.length !== 2 || tokens[0].type !== "name") return null
  const { text: name, variable } = tokens[0]
  if (variable) return name
  return name.length === 1 && !(name in CONSTANTS) ? name : null
}
