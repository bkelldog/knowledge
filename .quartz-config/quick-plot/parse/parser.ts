// Parses plain math (after normalizeMath) into a tree. It is forgiving in the
// ways people write math by hand:
//
//   2x, x(x+1), 2 sin x      implicit multiplication
//   x^2x                     the exponent is one term: (x^2)·x, as on a calculator
//   e^-x                     a sign may start an exponent
//   sin x, sin 2x cos x      functions without parentheses take the next product
//   sin^2 x, sin^-1 x        power of a function, and its inverse
//   |x - 1|                  absolute value
//   (x + 1                   missing closing parentheses are added at the end
//   \omega t, x_0, V_{in}    Greek letters and subscripts name variables
//   2 f(x)                   a function the plot block defines, like f(x) = x^2
//   f'(x), sin''(x)          derivatives

import { type Node, substitute } from "../math/ast.ts"
import { CONSTANTS, FUNCTIONS } from "../math/builtins.ts"
import { differentiate } from "../math/diff.ts"
import { type DefinedFunctions, ParseError, type Token, tokenize } from "./tokenizer.ts"

const isFunction = (name: string) => name in FUNCTIONS

interface ParseResult {
  node: Node
  /** Readings worth pointing out, such as x^2x meaning x²·x. */
  notes: string[]
}

export function parse(input: string, defined: DefinedFunctions = {}): ParseResult {
  return new Parser(tokenize(input, defined), defined).parseAll()
}

class Parser {
  private i = 0
  private absDepth = 0
  readonly notes: string[] = []

  private readonly tokens: Token[]
  private readonly defined: DefinedFunctions

  constructor(tokens: Token[], defined: DefinedFunctions) {
    this.tokens = tokens
    this.defined = defined
  }

  private peek(): Token {
    return this.tokens[this.i]
  }

  private next() {
    return this.tokens[this.i++]
  }

  private isOp(text: string) {
    return this.peek().type === "op" && this.peek().text === text
  }

  parseAll(): ParseResult {
    if (this.peek().type === "end") throw new ParseError("Nothing to plot", 0)
    const node = this.parseSum()
    if (this.peek().type !== "end") {
      const t = this.peek()
      throw new ParseError(t.type === ")" ? "Unmatched )" : `Unexpected "${t.text}"`, t.position)
    }
    return { node, notes: this.notes }
  }

  private parseSum(): Node {
    let left = this.parseProduct()
    while (this.isOp("+") || this.isOp("-")) {
      const op = this.next().text as "+" | "-"
      left = { kind: "binary", op, left, right: this.parseProduct() }
    }
    return left
  }

  /** Can the current token begin a factor, making an implicit product? */
  private startsFactor(): boolean {
    const t = this.peek()
    if (t.type === "number" || t.type === "name" || t.type === "(") return true
    // Inside |…| a bar here closes the absolute value instead.
    return t.type === "|" && this.absDepth === 0
  }

  private parseProduct(): Node {
    let left = this.parseUnary()
    for (;;) {
      if (this.isOp("*") || this.isOp("/")) {
        const op = this.next().text as "*" | "/"
        left = { kind: "binary", op, left, right: this.parseUnary() }
      } else if (this.startsFactor()) {
        this.noteTightExponent(left)
        left = { kind: "binary", op: "*", left, right: this.parsePower(), implicit: true }
      } else {
        return left
      }
    }
  }

  // x^2x reads as x²·x. Say so, since x^(2x) may have been meant.
  // Token span of the most recent exponent.
  private lastPowerStart = -1
  private lastPowerEnd = -1
  private noteTightExponent(left: Node) {
    const tight = left.kind === "binary" && left.op === "^" && this.lastPowerEnd === this.i && !this.peek().spaced
    // An exponent in parentheses, as in x^(2)x, was clearly meant to end there.
    if (tight && this.tokens[this.i - 1].type !== ")") {
      const exponent = this.tokens.slice(this.lastPowerStart, this.lastPowerEnd).map((t) => t.text).join("")
      const factor = this.peek().text
      this.notes.push(`Read "^${exponent}${factor}" as a power times ${factor}. To put ${factor} in the exponent, write ^(${exponent}${factor}).`)
    }
  }

  private parseUnary(): Node {
    if (this.isOp("-")) {
      this.next()
      return { kind: "unary", op: "-", arg: this.parseUnary() }
    }
    if (this.isOp("+")) {
      this.next()
      return this.parseUnary()
    }
    return this.parsePower()
  }

  private parsePower(): Node {
    const base = this.parseAtom()
    if (!this.isOp("^")) return base
    this.next()
    const start = this.i
    const node: Node = { kind: "binary", op: "^", left: base, right: this.parseExponent() }
    this.lastPowerStart = start
    this.lastPowerEnd = this.i
    return node
  }

  private parseExponent(): Node {
    if (this.isOp("-")) {
      this.next()
      return { kind: "unary", op: "-", arg: this.parseExponent() }
    }
    if (this.isOp("+")) {
      this.next()
      return this.parseExponent()
    }
    return this.parsePower()
  }

  private parseAtom(): Node {
    const t = this.peek()
    switch (t.type) {
      case "number": {
        this.next()
        const value = Number(t.text)
        if (Number.isNaN(value)) throw new ParseError(`Bad number "${t.text}"`, t.position)
        return { kind: "number", value }
      }
      case "(": {
        this.next()
        const inner = this.parseSum()
        this.close(t.position)
        return inner
      }
      case "|": {
        this.next()
        this.absDepth++
        const inner = this.parseSum()
        this.absDepth--
        if (this.peek().type !== "|") throw new ParseError("Missing closing |", t.position)
        this.next()
        return { kind: "call", name: "abs", args: [inner] }
      }
      case "name":
        return this.parseName()
      case "end":
        throw new ParseError("The expression ends too early", t.position)
      default:
        throw new ParseError(`Unexpected "${t.text}"`, t.position)
    }
  }

  /** Consumes a ")"; one missing at the very end is forgiven. */
  private close(openedAt: number) {
    if (this.peek().type === ")") {
      this.next()
    } else if (this.peek().type === "end") {
      if (!this.notes.includes("Added a missing )")) this.notes.push("Added a missing )")
    } else {
      throw new ParseError("Missing )", openedAt)
    }
  }

  private parseName(): Node {
    const t = this.next()
    const name = t.text
    if (t.primes) return this.parseDerivative(t)
    if (t.variable) return { kind: "variable", name }
    // Without parentheses a one-letter name stays a variable, so x(t) = cos t
    // still leaves x free for other lines.
    if (name in this.defined && (this.peek().type === "(" || name.length > 1)) return this.parseDefinedCall(t)
    if (name in CONSTANTS) return { kind: "constant", name }
    if (!isFunction(name)) {
      if (name.length === 1) return { kind: "variable", name }
      throw new ParseError(`Unknown name "${name}"`, t.position)
    }

    const def = FUNCTIONS[name]
    // Functions that need parentheses double as variables without them (u, step).
    if (!def.bare && this.peek().type !== "(") {
      if (name.length === 1) return { kind: "variable", name }
      throw new ParseError(`${name} needs parentheses, like ${name}(x)`, t.position)
    }

    // sin^2 x = (sin x)^2; sin^-1 x = asin x.
    let power: Node | null = null
    let callName = name
    if (this.isOp("^")) {
      this.next()
      power = this.parseExponent()
      const minusOne = power.kind === "unary" && power.arg.kind === "number" && power.arg.value === 1
      if (minusOne && def.inverse) {
        callName = def.inverse
        power = null
      }
    }

    let args: Node[]
    if (this.peek().type === "(") {
      args = this.parseArguments()
    } else if (FUNCTIONS[callName].bare) {
      args = [this.parseBareArgument(t.position)]
    } else {
      throw new ParseError(`${name} needs parentheses, like ${name}(x)`, t.position)
    }

    const [lo, hi] = FUNCTIONS[callName].arity
    if (args.length < lo || args.length > hi) {
      const want = lo === hi ? `${lo}` : hi === Infinity ? `at least ${lo}` : `${lo} to ${hi}`
      throw new ParseError(`${name} takes ${want} argument${want === "1" ? "" : "s"}`, t.position)
    }
    const call: Node = { kind: "call", name: callName, args }
    return power ? { kind: "binary", op: "^", left: call, right: power } : call
  }

  /**
   * f'(x) for a function defined in the block, filled in by extract.ts like
   * any call to it; sin'(x) and other built-ins are differentiated here.
   */
  private parseDerivative(t: Token): Node {
    const name = t.text
    const primes = t.primes!
    if (name in this.defined) return { ...(this.parseDefinedCall(t) as Extract<Node, { kind: "call" }>), prime: primes }
    const def = FUNCTIONS[name]
    if (t.variable || !def || def.arity[0] > 1) throw new ParseError(`Only functions of one variable can have a prime, like f'(x)`, t.position)
    const args = this.peek().type === "(" ? this.parseArguments() : def.bare ? [this.parseBareArgument(t.position)] : null
    if (!args) throw new ParseError(`${name} needs parentheses, like ${name}'(x)`, t.position)
    if (args.length !== 1) throw new ParseError(`${name} takes 1 argument`, t.position)
    const placeholder = "\0"
    let body: Node = { kind: "call", name, args: [{ kind: "variable", name: placeholder }] }
    try {
      for (let k = 0; k < primes; k++) body = differentiate(body, placeholder)
    } catch (e) {
      throw new ParseError((e as Error).message, t.position)
    }
    return substitute(body, { [placeholder]: args[0] })
  }

  /** f(2x), for a function defined in the block. Its parentheses are required. */
  private parseDefinedCall(t: Token): Node {
    const name = t.text
    if (this.peek().type !== "(") throw new ParseError(`${name} is a function, so it needs parentheses, like ${name}(x)`, t.position)
    const args = this.parseArguments()
    const want = this.defined[name]
    if (args.length !== want) throw new ParseError(`${name} takes ${want} argument${want === 1 ? "" : "s"}`, t.position)
    return { kind: "call", name, args, defined: true }
  }

  /** "(a, b, …)", at the current "(". */
  private parseArguments(): Node[] {
    const open = this.next()
    const args = this.peek().type === ")" ? [] : [this.parseSum()]
    while (this.peek().type === ",") {
      this.next()
      args.push(this.parseSum())
    }
    this.close(open.position)
    return args
  }

  // `sin 2x cos x`: the argument is the product up to the next function name.
  private parseBareArgument(at: number): Node {
    if (!this.startsFactor() && !this.isOp("-")) throw new ParseError("Missing the function's argument", at)
    let arg = this.isOp("-") ? (this.next(), { kind: "unary", op: "-", arg: this.parsePower() } as Node) : this.parsePower()
    while (this.startsFactor() && !(this.peek().type === "name" && (isFunction(this.peek().text) || this.peek().text in this.defined))) {
      arg = { kind: "binary", op: "*", left: arg, right: this.parsePower(), implicit: true }
    }
    return arg
  }
}
