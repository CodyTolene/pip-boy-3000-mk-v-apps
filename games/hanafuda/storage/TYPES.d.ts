/**
 * Hanafuda (Koi-Koi) shared types.
 *
 * Cards are plain numbers 0-47: `id >> 2` is the month (0 = January / Pine)
 * and `id & 3` is the card's slot within that month, matching the order of
 * the art in CARDS.BIN. The scene files (TITLE, GAME and HELP) are evaluated
 * from the SD card by APP.ts; each one is called with `Pip.HF` and leaves its
 * handle in `Pip.HF.scene`.
 */

/** Scene file names, relative to USER/HANAFUDA/. */
interface HanafudaScenes {
  /** Title screen and match setup. */
  TITLE: string;
  /** The card table: a whole match of Koi-Koi. */
  GAME: string;
  /** How to play and the yaku reference. */
  HELP: string;
}

/** The shared object APP.ts hands to every scene. */
interface HanafudaApp {
  /** The shell's 400x300 2bpp screen buffer (cleared once unhooked). */
  G: Graphics;
  /** The `fs` module. */
  fs: FsModule;
  /** Scene file names. */
  scenes: HanafudaScenes;
  /** Months (rounds) in a match: 3, 6 or 12. Kept between scenes. */
  months: number;
  /** Queues a scene change for the next event loop turn. */
  go: (file: string) => void;
  /** Reads card `id`'s image string, or undefined if it cannot be read. */
  img: (id: number) => string | undefined;
  /** Draws card `id` face up with its top-left corner at x, y. */
  card: (id: number, x: number, y: number) => void;
  /** Draws a face-down card back of the given size. */
  back: (x: number, y: number, w: number, hh: number) => void;
  /** The scene in memory: each scene file sets this when it runs. */
  scene: HanafudaScene | undefined;
  /** Leaves the app and returns to INV > APPS. */
  exit: () => void;
  /** Plays a sound: SCROLL (the knob click), TAB, SELECT or any other name. */
  snd: (name: string) => void;
}

/**
 * The handle a scene sets as `Pip.HF.scene` so APP.ts can pass it the knobs
 * and tear it down. Scenes use the 3000a knob convention: `knob1(1)` is down, `knob1(-1)`
 * is up, `knob1(0)` is a press.
 */
interface HanafudaScene {
  /** Left wheel: turn (1 = down, -1 = up) or press (0). `long` for a hold. */
  knob1: (dir: number, long: boolean) => void;
  /** Right wheel: 1 = right, -1 = left. */
  knob2: (dir: number) => void;
  /** Releases the scene's timers. */
  remove: () => void;
}

/** `Pip` with the property the shell adds while the game runs. */
interface HanafudaPip extends PipController {
  /** Set by the shell at start-up and deleted when it unhooks. */
  HF?: HanafudaApp;
}
