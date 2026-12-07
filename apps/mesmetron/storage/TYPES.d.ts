/**
 * Types shared by the Mesmetron launcher (`app.ts`) and the menu and
 * screensaver files under `storage/`, which it loads one at a time with
 * `eval`. Each of those files calls itself with `Pip.MSM` and sets `mod`.
 */

/** A Mesmetron screensaver file's `M.mod`: started with a variant, drawn every 40ms. */
interface MesmetronSaver {
  /** Called on start and whenever the right wheel picks variant 0, 1 or 2. */
  init(variant: number): void;
  /** Draws one frame; returning `false` tells the launcher not to flip. */
  draw(G: Graphics): false | void;
}

/** The Mesmetron title screen's `M.mod` (`title.ts`): the screensaver list. */
interface MesmetronMenu {
  /** Draws the title image, the list box and the hint. */
  init(): void;
  /** Moves the selection by `d` rows. */
  move(d: number): void;
  /** File name of the selected screensaver, relative to `MesmetronApi.path`. */
  file(): string;
  /** Redraws the list after a change; returns `false` when nothing changed. */
  draw(G: Graphics): false | void;
}

/** The object the Mesmetron launcher shares with its files as `Pip.MSM`. */
interface MesmetronApi {
  /** The 400x320 2bpp screen buffer. */
  G: Graphics;
  /** Folder the files and assets are installed in (`USER/MESMETRON/`). */
  path: string;
  /** Returns a whole number from 0 to `n - 1`. */
  rnd: (n: number) => number;
  /** The menu or screensaver that is loaded now, set by the file itself. */
  mod: MesmetronMenu | MesmetronSaver | undefined;
  /** Menu selection, kept while a screensaver runs. */
  sel: number;
  /** Shown in the menu if a screensaver file won't load. */
  err: string;
}

/** `Pip` with the property the Mesmetron launcher adds while it runs. */
interface MesmetronPip extends PipController {
  MSM?: MesmetronApi;
}

/**
 * A sprite file of the "bouncer" screensaver (`rc.json`, `roach.json`): base64
 * pixels and their size.
 */
interface MesmetronSpriteFile {
  width: number;
  height: number;
  bpp: number;
  /** Base64 of the raw pixel data. */
  buffer: string;
  /** Transparent colour index, or -1 for none. */
  transparent: number;
}

/**
 * A wireframe of the "shapes" screensaver: `v` is x,y,z per vertex, `e` is two
 * vertex indices per edge.
 */
interface MesmetronShape {
  v: Int8Array | Float32Array;
  e: Uint8Array;
}

/**
 * One wave of the "spiral" screensaver: spiral wires growing out from (or in
 * to) the centre.
 */
interface MesmetronWave {
  /** How far the wave has grown. */
  tick: number;
  /** Starting angle of the wave. */
  phase: number;
  /** Winding direction: 1 or -1. */
  ch: number;
  /** Per wire: 1 once it has a previous point to draw from. */
  on: Uint8Array;
  /** Per wire: previous x. */
  px: Float32Array;
  /** Per wire: previous y. */
  py: Float32Array;
}
