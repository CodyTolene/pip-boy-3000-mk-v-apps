/**
 * Types for Flappy Roach: the loader (`games/flappyroach/storage/APP.ts`) and
 * the game it starts (`games/flappyroach/storage/FLAPPYROACH.ts`).
 */

// -- Loader (app.ts) ----------------------------------------------------------

/** The FW.JS timer handles kept on Pip that the loader stops. */
type FlappyRoachPipTimerKey = 'demoTimeout' | 'idleTimer' | 'typeTimer';

/** Pip seen as a plain property bag, for deleting OS members by name. */
type FlappyRoachPipBag = Record<string, PipValue>;

/** Feature switches of the optional PipUI+ bootloader (global.ui). */
interface FlappyRoachPipUiPlus {
  /** RAM scan screen. */
  enableRamScan?: boolean;
  /** SPECIAL tab. */
  enableSpecialTab?: boolean;
  /** Perks tab. */
  enablePerksTab?: boolean;
}

/** The FW.JS radio driver object (rd), as far as the loader reads it. */
interface FlappyRoachRadio {
  /** Handle of the radio tuning interval, or null when not tuning. */
  tuningInterval: number | null;
}

/** A loader function, which the loader unsets once it has run. */
type FlappyRoachDisposable<T> = T | undefined;

// -- Game (flappyroach.ts) ----------------------------------------------------

/** The roach the player flies. */
interface FlappyRoachBird {
  /** Left edge. */
  x: number;
  /** Top edge. */
  y: number;
  /** Vertical speed, in pixels per frame (negative = up). */
  vy: number;
  /** Width and height of the hitbox. */
  size: number;
}

/** One pair of pipes with a gap between them. */
interface FlappyRoachPipe {
  /** Left edge. */
  x: number;
  /** Top of the gap. */
  gapY: number;
  /** True once the roach has passed it. */
  scored: boolean;
  /** Height of the gap. */
  gap: number;
}

/** The splat shown for a moment after a crash. */
interface FlappyRoachImpact {
  /** 'HIT' (pipe, floor or ceiling) or 'FELL'. */
  kind: string;
  /** Centre x. */
  x: number;
  /** Centre y. */
  y: number;
  /** Time the crash happened, in seconds. */
  t0: number;
}

/** The buffer the game draws on, with the other flush names it probes for. */
interface FlappyRoachScreen extends Graphics {
  /** Present on some Espruino displays; not on the Pip-Boy's buffers. */
  flush?: () => void;
  /** Present on some Espruino displays; not on the Pip-Boy's buffers. */
  update?: () => void;
}

/** A global LCD object, which the game only uses if one exists. */
interface FlappyRoachLcd {
  /** Shows what was drawn. */
  flip?: () => void;
}
