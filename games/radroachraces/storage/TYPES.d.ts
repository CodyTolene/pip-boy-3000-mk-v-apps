/**
 * Types shared by the Radroach Races shell (`app.ts`) and its scene files
 * (`storage/TITLE.ts`, `storage/RACE.ts`, `storage/MAPS.ts`).
 */

/** What the title screen hands to the race scene. */
interface RadroachRacesParams {
  /** 0 = Random Map, 1-20 = that map. */
  mapId: number;
}

/** A loaded scene: what a scene file leaves in `Pip.RR.scene`. */
interface RadroachRacesScene {
  /** Left wheel (Mk V sign: positive = up, 0 = press). */
  knob1: KnobHandler;
  /** Right wheel (positive = right). */
  knob2: KnobHandler;
  /** Runs once per frame (every 33ms) when the scene has one. */
  tick?: () => void;
  /** Releases everything the scene holds before the next scene loads. */
  remove: () => void;
}

/** The object the shell shares with its scene files as `Pip.RR`. */
interface RadroachRacesShared {
  /** The shell's 400x300 2bpp screen buffer. */
  G: Graphics;
  /** Folder that holds the game's files, with a trailing slash. */
  path: string;
  /** File names of the scenes, for {@link RadroachRacesShared.go}. */
  scenes: { RACE: string; TITLE: string };
  /** The scene in memory, if one loaded. */
  scene: RadroachRacesScene | undefined;
  /** Parameters for the scene being loaded. */
  params?: RadroachRacesParams;
  /** Non-zero when the screen buffer needs showing. */
  dirty: number;
  /** Map table set by `maps.ts`; `race.ts` reads it, then deletes it. */
  mapData?: number[];
  /** Random integer in [0, n - 1]. */
  rnd: (n: number) => number;
  /** Switches to another scene on the next frame. */
  go: (file: string, params?: RadroachRacesParams) => void;
  /** Frees memory between scenes. */
  gc: () => void;
}

/** `Pip` with the property the shell adds while the game runs. */
interface RadroachRacesPip extends PipController {
  /** Set by the shell at start-up and deleted when it unhooks. */
  RR?: RadroachRacesShared;
}

/** A scene change waiting for the next frame (shell, `app.ts`). */
interface RadroachRacesPending {
  /** File name of the scene to load. */
  file: string;
  /** Parameters to hand to it. */
  params: RadroachRacesParams | undefined;
}

/** One racing roach (`race.ts`). */
interface RadroachRacesRoach {
  /** 1-5; picks the hitbox shape and the winner card. */
  id: number;
  /** Centre x. */
  cx: number;
  /** Centre y. */
  cy: number;
  /** Velocity x, in pixels per frame. */
  vx: number;
  /** Velocity y, in pixels per frame. */
  vy: number;
}

/** `roach.json`: the roach sprite with its pixels base64-encoded. */
interface RadroachRacesSprite {
  /** Bits per pixel. */
  bpp: number;
  /** Base64 pixel data. */
  buffer: string;
  /** Height in pixels. */
  height: number;
  /** Colour index treated as transparent. */
  transparent: number;
  /** Width in pixels. */
  width: number;
}
