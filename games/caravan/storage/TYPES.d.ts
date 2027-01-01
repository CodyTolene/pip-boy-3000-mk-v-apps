/**
 * Type definitions for Caravan (`games/caravan/storage/*.ts`).
 *
 * A global declaration file: it is never built or installed. Every name starts
 * with `Caravan`. CORE.ts shares its names with the scene files (MENU, GAME,
 * RES, TUT, VOL and APPLY) because the launcher evals CORE.JS in its own scope
 * and CORE.JS evals each scene (in pieces) inside its own scope. Each file
 * therefore `declare`s the shared names it uses with the types from here.
 */

/** The wheels and the scene loader call this on the scene that is on screen. */
interface CaravanScene {
  /**
   * A wheel moved. `d` is 0 for a press, 1 or -1 for a turn. `w` is 1 for the
   * left wheel and 2 for the right wheel.
   */
  k: (d: number, w?: number) => void;
  /** Takes the scene down: its timers, its sounds and its files. */
  rm: () => void;
}

/** Who won a match. */
type CaravanOutcome = 'PLAYER' | 'CPU' | 'DRAW';

/** The argument of MENU.JS: which screen and which row to come back to. */
interface CaravanMenuArg {
  /** The screen: 0 main menu, 1 bet, 2 deck, 4 rules, 5 reset. */
  s?: number;
  /** The highlighted row. */
  e?: number;
}

/** The argument of RES.JS: how the match ended. */
interface CaravanResultArg {
  /** Who won. */
  o: CaravanOutcome;
  /** The bottle caps the player won, or lost when negative. */
  d: number;
}

/** What `ld()` hands to the next scene. */
type CaravanSceneArg = CaravanMenuArg | CaravanResultArg;

/** A scene file: a function that builds the scene when it is called. */
type CaravanSceneFactory = (arg?: CaravanSceneArg) => CaravanScene;

/** The native screen routine (CNAT.BIN) as `E.nativeCall` returns it. */
type CaravanNative = (op: number, table: number, unused: number) => number;

/**
 * The names CORE.JS shares with the scenes. A scene `declare`s the ones it
 * uses with these types.
 */
interface CaravanCore {
  /** The bet in bottle caps. */
  ante: number;
  /** The bottle caps of the player. */
  funds: number;
  /** The bottle caps of the opponent. */
  oppFunds: number;
  /** The name of the opponent. */
  opp: string;
  /** The colour mode: 1 New Vegas (orange text and cards), 0 Fallout 3. */
  NV: number;
  /** Why the colour screen is off, or '' when it is on. */
  NW: string;
  /** The names of the cards: index is the rank (1 ace, 11 jack, ... 14 joker). */
  RT: string[];
  /** Small 11x11 suit pictures (spade, heart, diamond, club) and the joker star. */
  GS: string[];
  /**
   * Draws text. `f` is the Monofonto size (16 or 23), `c` the shade (2 orange
   * on black, 0 black on a fill), `a` the alignment (-1 left, 0 centre, 1
   * right), `y` the middle of the line and `b` the shade behind the text.
   */
  tx: (
    s: string | number,
    x: number,
    y: number,
    f: number,
    c: number,
    a: number,
    b?: number,
  ) => void;
  /** A frame two pixels wide. */
  bx: (x1: number, y1: number, x2: number, y2: number, c: number) => void;
  /** A filled box. */
  fb: (x1: number, y1: number, x2: number, y2: number, c: number) => void;
  /** The mark of the selected row: dim lines inside an outline. */
  hx: (x1: number, y1: number, x2: number, y2: number) => void;
  /** A line two pixels high across the screen. */
  rl: (x1: number, x2: number, y: number, c: number) => void;
  /** A screen title with a note on the right and a rule under it. */
  hd: (title: string, note?: string) => void;
  /** A menu row: the row on the cursor gets the box of dim lines and an arrow. */
  mr: (
    t: string,
    y: number,
    sel: number | boolean,
    x?: number,
    r?: number,
    l?: number,
  ) => void;
  /** A card of the hand, drawn solid when `inv` is set. */
  card: (c: number, x: number, y: number, inv: number | boolean) => void;
  /** Sends the picture to the screen. */
  fl: () => void;
  /** Picks an opponent that is not `not`. */
  pick: (not?: string) => string;
  /** Reads the saved sound settings (11 values). */
  cfgGet: () => number[];
  /** Saves the sound settings. */
  cfgSet: (a: number[]) => void;
  /** Takes the scene on screen down and loads another one. */
  ld: (file: string, arg?: CaravanSceneArg) => void;
  /** Leaves the game. */
  bye: () => void;
  /**
   * Plays the click of a wheel turn (`ok` 0) or of a press (`ok` 1); `ov`
   * mixes it into the music.
   */
  ps: (ok?: number, ov?: number) => void;
  /** Switches the colour mode and saves it. */
  cmToggle: () => void;
}

/** One entry of the OS page table (MODEINFO), as far as the launcher reads it. */
interface CaravanModeInfo {
  /** The mode's submenu pages, by name. */
  submenu: Record<string, PipValue>;
}

/** Pip.mode as the launcher writes it. */
interface CaravanPipMode {
  /** The current mode; cleared when INV > APPS cannot be opened. */
  mode: number | null;
}

/** One side of a match: the player or the CPU. */
interface CaravanSide {
  /** The three caravans: arrays of cards. */
  c: number[][];
  /** The direction of each caravan: 1 up, -1 down, 0 free. */
  d: Int8Array;
  /** The hand. */
  h: number[];
  /** The shuffled deck. */
  k: Uint8Array;
  /** How many cards were drawn from the deck. */
  n: number;
  /** 1 once the opening is over. */
  o: number;
}

/** The Monofonto font methods of a `Graphics`, looked up by their name. */
type CaravanFontMethods = Record<string, () => Graphics>;
