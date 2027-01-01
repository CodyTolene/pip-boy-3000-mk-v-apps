/**
 * Types shared by the PIP-CO Startup Systems settings app (`APP.ts`) and its
 * resident module (`STARTUP_RUNTIME.ts`).
 */

/**
 * The OS function `playBootAnimation`, or the wrapper this app puts in its
 * place. A wrapper carries the function it wraps and the animation it plays.
 */
interface StartupAnimationsBoot {
  (arg?: PipValue): PipValue;
  /** The stock OS function a wrapper calls. Absent on the stock function. */
  pipcoStock?: StartupAnimationsBoot;
  /** Catalog index of the animation a wrapper plays. */
  pipcoIndex?: number;
  /** File name of the animation a wrapper plays; a custom one is found again by it. */
  pipcoFile?: string;
  /** Marks a wrapper made for the startup catalog of this version of the app. */
  pipcoCat?: number;
}

/** What `STARTUP_RUNTIME` leaves on `Pip.startupanimationsModule`. */
type StartupAnimationsFactory = (
  stock: StartupAnimationsBoot,
  path: string,
  x: number,
  y: number,
  timeoutMs: number,
  index: number,
) => StartupAnimationsBoot;

/** `[x, y, timeout in ms, length in seconds]` of the video on a startup's screen. */
type StartupAnimationsVideo = [number, number, number, number];

/** The `Pip` members this app adds, shadows or removes. */
interface StartupAnimationsPip {
  /** Hand-off slot for the factory; deleted as soon as it is read. */
  startupanimationsModule?: StartupAnimationsFactory;
  /** Shadowed for the length of one boot, then deleted again. */
  videoStart?: PipController['videoStart'];
  /** Shadowed for a moment while the Vault Boy screen is skipped. */
  on?: (name: string, handler: () => void) => void;
  /** Shadowed for a moment so the done sound can be left out. */
  audioStart?: (file: string) => void;
  /** Set to the INV mode, or to `null` when returning to the apps menu fails. */
  mode: number | null;
}

/** `global` as this app uses it. */
interface StartupAnimationsGlobal {
  /** The OS boot-animation function (FW.JS), which this app replaces. */
  playBootAnimation?: StartupAnimationsBoot;
}
