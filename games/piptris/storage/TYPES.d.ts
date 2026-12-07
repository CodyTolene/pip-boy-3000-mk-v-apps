/**
 * Types for the Piptris game (`games/piptris`): the legacy bootstrap (`app.ts`)
 * and the game itself (`storage/PIPTRIS.ts`).
 *
 * They are kept here, not in the two sources, so that the JavaScript built
 * from those sources stays byte-identical to what was tested on a device
 * (a comment above an in-file type would be left behind in the output).
 */

/** The three FW.JS timer handles kept on `Pip` that the bootstrap stops. */
type PipTrisPipTimerKey = 'demoTimeout' | 'idleTimer' | 'typeTimer';

/** `Pip` seen as a plain property bag, for deleting OS members by name. */
type PipTrisPipBag = Record<string, PipValue>;

/** Feature switches of the optional PipUI+ bootloader (`global.ui`). */
interface PipTrisPipUiPlus {
  enableRamScan?: boolean;
  enableSpecialTab?: boolean;
  enablePerksTab?: boolean;
}

/**
 * The FW.JS radio driver object (`rd`), as far as the bootstrap reads it.
 * The bootstrap also declares the other FW.JS globals it releases
 * (`bF`, `bH`, `stationName`, `SEQ`, `tm0`, ...) as reassignable, since
 * it sets each to `undefined`.
 */
interface PipTrisRadio {
  /** Handle of the radio tuning interval, or `null` when not tuning. */
  tuningInterval: number | null;
}

/** A bootstrap function, which the bootstrap unsets once it has run. */
type PipTrisDisposable<T> = T | undefined;

/** The object the game's factory function returns. */
interface PipTrisGame {
  /** Starts the game. */
  run: () => void;
}

/** A screen rectangle given by its corners. */
interface PipTrisArea {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** A falling piece: its cell grid (0 empty, 1 block, 2 nuke) and position. */
interface PipTrisPiece {
  shape: number[][];
  /** Column of the grid's left edge in the play area. */
  x: number;
  /** Row of the grid's top edge in the play area. */
  y: number;
}

/** Saved settings, `USER/PIPTRIS/piptris.json`. */
interface PipTrisConfig {
  highScore?: number;
}

/** The part of `APPINFO/piptris.info` the game reads to find its music. */
interface PipTrisAppInfo {
  /** Comma-separated list of the installed files. */
  files?: string;
}

/** A sprite file (`block.json`, `nuke.json`, ...): an image as JSON. */
interface PipTrisImageFile {
  bpp: number;
  /** Pixel data, base64 encoded. */
  buffer: string;
  height: number;
  transparent: number;
  width: number;
}
