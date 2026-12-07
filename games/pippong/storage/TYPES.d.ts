/**
 * Types for the Pip-Pong game (`games/pippong`, `storage/PIPPONG.ts`).
 */

/** The object `PipPong()` returns. */
interface PipPongSelf {
  /** Shows the title screen and hooks the inputs. */
  run: () => void;
}

/** A position or a velocity, in 8px tiles. */
interface PipPongPoint {
  x: number;
  y: number;
}
