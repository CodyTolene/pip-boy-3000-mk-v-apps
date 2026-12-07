/**
 * Types for Sukechi, the drawing app (`app.ts`).
 */

/** The cursor and shade saved in `SUKECHI.JSON` beside the screen dump. */
interface SukechiSaveState {
  cx: number;
  cy: number;
  /** Index into PAL of the active shade. */
  colorIdx: number;
}
