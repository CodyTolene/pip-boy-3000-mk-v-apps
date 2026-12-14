/**
 * Types shared by the Hanafuda shell (`storage/APP.ts`) and its scene files
 * (`storage/TITLE.ts`, `storage/GAME.ts`, `storage/HELP.ts`).
 */

/** Left wheel handler of a scene: `dir` 1 = down, -1 = up, 0 = press. */
type HanafudaKnob1 = (dir: number, long: boolean) => void;

/** Right wheel handler of a scene: `dir` 1 = right, -1 = left. */
type HanafudaKnob2 = (dir: number) => void;

/** Sound names a scene can ask the shell for with `snd()`. */
type HanafudaSound = 'SCROLL' | 'TAB' | 'SELECT' | 'HIGHLIGHT';

/** A loaded scene: what a scene factory hands back to the shell. */
interface HanafudaScene {
  /** Left wheel: turn (1 = down) or press; `long` for a held press. */
  knob1: HanafudaKnob1;
  /** Right wheel: turn only. */
  knob2: HanafudaKnob2;
  /** Stops the scene's timers before the next scene loads. */
  remove: () => void;
}

/** File names of the scenes, as installed in `USER/HANAFUDA/`. */
interface HanafudaScenes {
  /** Title screen and menu. */
  TITLE: string;
  /** One Koi-Koi match against the CPU. */
  GAME: string;
  /** How to play. */
  HELP: string;
}

/** The object the shell shares with every scene. */
interface HanafudaApp {
  /** The shell's 400x300 2bpp screen buffer. */
  G: Graphics;
  /** The SD card. */
  fs: FsModule;
  /** Scene file names, for {@link HanafudaApp.go}. */
  scenes: HanafudaScenes;
  /** Match length in months: 3, 6 or 12. */
  months: number;
  /** Switches to another scene on the next tick. */
  go: (file: string) => void;
  /** Reads one card image (2bpp image string) from CARDS.BIN. */
  img: (id: number) => string | undefined;
  /** Draws card `id` with its top left corner at (x, y). */
  card: (id: number, x: number, y: number) => void;
  /** Draws a face-down card back. */
  back: (x: number, y: number, w: number, hh: number) => void;
  /** Plays a sound by name. */
  snd: (n: HanafudaSound) => void;
}

/** A scene file: one function taking the shared {@link HanafudaApp}. */
type HanafudaSceneFactory = (app: HanafudaApp) => HanafudaScene;

/** `Pip` with the property a scene file sets while it is being loaded. */
interface HanafudaPip extends PipController {
  /** Set by a scene file when it is evaluated; the shell reads and deletes it. */
  HF?: HanafudaSceneFactory;
}
