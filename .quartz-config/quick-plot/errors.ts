// Problems on single lines of a plot block. A line that can't be read or
// drawn is set aside, and the rest of the plot is drawn without it; the
// problems are shown under the plot.

import { ExtractError } from "./extract/spec.ts"

/** Thrown while drawing to report a problem on a line. */
export class LineError extends Error {
  readonly line: number

  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

/** A problem on one line, with the text and place for a caret when it's a typing mistake. */
export interface Problem {
  line: number
  message: string
  detail?: { text: string; position: number }
}

export function toProblem(e: ExtractError | LineError): Problem {
  return e instanceof ExtractError ? { line: e.line, message: e.message, detail: e.detail } : { line: e.line, message: e.message }
}

/** Runs one step of drawing; if it fails on a line, notes the problem and returns null. */
export function attemptLine<T>(problems: Problem[], step: () => T): T | null {
  try {
    return step()
  } catch (e) {
    if (e instanceof LineError || e instanceof ExtractError) {
      problems.push(toProblem(e))
      return null
    }
    throw e
  }
}
