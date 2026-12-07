/**
 * Types for Magic 8 Ball+ (`app.ts`).
 */

/**
 * The answer lists and shuffle timing, held together so `unhook()` can release
 * them.
 */
interface Magic8BallTables {
  /** Shared and Classic answers; the first 20 are the classic ones. */
  ANSWERS: string[];
  /** Plus-only answers. */
  SECRETS: string[];
  /** Delay before each of the shuffle's clicks, in ms. */
  GAPS: number[];
}
