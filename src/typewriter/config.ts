// Every timing of the writing animation lives here. Nothing else hard-codes a duration.
export const TIMING = {
  /** Character typing in output. */
  charMs: 12,
  /** One line, row by row (help, skills tree, certs). */
  rowMs: 60,
  /** Errors and "did you mean" type faster than normal output. */
  errorCharMs: 4,
  /** Pause after a "loading..." line, before the content. */
  loadingMs: 250,
  /** No single command takes longer than this; long output is sped up to fit. */
  capMs: 1500,
  /** A clicked chip types its command into the input at this rate, then waits, then runs. */
  chipCharMs: 35,
  chipPauseMs: 200,
  /** Grey suggestion: type in, hold, delete, then the next one. */
  suggestTypeMs: 30,
  suggestHoldMs: 6000,
  suggestDeleteMs: 12,
  /** Longest frame gap the clock will count, so a stalled frame does not skip text. */
  maxFrameMs: 100,
} as const;

export type Timing = {[K in keyof typeof TIMING]: number};
