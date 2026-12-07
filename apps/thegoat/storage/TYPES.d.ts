/**
 * Types for the G.O.A.T. Test (`app.ts`).
 */

/** One question: its text, the four answers, and the skill each answer tags. */
type TheGoatQuestion = [string, string[], string[]];

/** The wrapped lines of the question on screen, so it is wrapped once. */
interface TheGoatWrapCache {
  /** Index of the question these lines belong to. */
  i: number;
  /** The question text, wrapped. */
  q: string[];
  /** Each of the four answers, wrapped. */
  a: string[][];
}
