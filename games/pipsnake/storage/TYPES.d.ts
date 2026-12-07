/**
 * Types for the Pip-Snake game (`games/pipsnake`, `storage/PIPSNAKE.ts`).
 */

/** The object `PipSnake()` returns. */
interface PipSnakeSelf {
  /** Shows the title screen and hooks the inputs. */
  run: () => void;
}

/** A grid position (or a direction step), in 16px tiles. */
interface PipSnakeCell {
  x: number;
  y: number;
}
