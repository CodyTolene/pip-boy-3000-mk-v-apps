/**
 * Types for the Game Example game (`games/gameexample`, `storage/APP.ts`).
 */

/** The object `GameExample()` returns. */
interface GameExampleSelf {
  /** Draws the first frame and hooks the inputs. */
  run: () => void;
}

/** The colour helper: holds one RGB triple and applies it to the LCD. */
interface GameExampleTheme {
  /** Red, green and blue, each 0..1. */
  self: number[];
  /** Sets the LCD foreground colour to the held triple. */
  apply: () => void;
  /** Returns the held triple. */
  get: () => number[];
  /** Stores a triple, or reads the LCD's current colour when one is missing. */
  set: (
    rV?: number,
    gV?: number,
    bV?: number,
    system?: boolean,
  ) => GameExampleTheme;
}
