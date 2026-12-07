/**
 * Types for the Porta Hack game (`games/portahack`): the legacy bootstrap (`app.ts`)
 * and the game itself (`storage/PORTAHACK.ts`).
 *
 * They are kept here, not in the two sources, so that the JavaScript built
 * from those sources stays byte-identical to what was tested on a device
 * (a comment above an in-file type would be left behind in the output).
 */

/** The three FW.JS timer handles kept on `Pip` that the bootstrap stops. */
type PortaHackPipTimerKey = 'demoTimeout' | 'idleTimer' | 'typeTimer';

/** `Pip` seen as a plain property bag, for deleting OS members by name. */
type PortaHackPipBag = Record<string, PipValue>;

/** Feature switches of the optional PipUI+ bootloader (`global.ui`). */
interface PortaHackPipUiPlus {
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
interface PortaHackRadio {
  /** Handle of the radio tuning interval, or `null` when not tuning. */
  tuningInterval: number | null;
}

/** A bootstrap function, which the bootstrap unsets once it has run. */
type PortaHackDisposable<T> = T | undefined;

/** The object the game's factory function returns. */
interface PortaHackGame {
  /** Starts the game. */
  run: () => void;
}

/** A screen rectangle given by its corners. */
interface PortaHackArea {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Layout of one text band: its height, inner padding and text height. */
interface PortaHackBand {
  height: number;
  padding: number;
  textHeight: number;
}

/** One 12-character row of a password grid. */
interface PortaHackJunkLine {
  /** The row's text: junk characters, possibly with a word embedded. */
  line: string;
  /** Column where the word starts; the line length when there is no word. */
  embedAt: number;
}

/** A matched bracket pair in a grid row, which the player can select. */
interface PortaHackSnippet {
  /** Row index across both grids (the right grid starts at 25). */
  row: number;
  startCol: number;
  endCol: number;
}

/** A wrong password on screen that can be (or was) dotted out. */
interface PortaHackDud {
  /** Which grid the word is in. */
  side: 'L' | 'R';
  /** Row within that grid. */
  row: number;
  word: string;
}

/** `drawCursor`, which remembers the last cell it highlighted on itself. */
type PortaHackDrawCursor = (() => void) & {
  prevRow?: number;
  prevCol?: number;
};
