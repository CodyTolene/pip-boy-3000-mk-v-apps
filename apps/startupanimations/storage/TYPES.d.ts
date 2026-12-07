/**
 * Types shared by the PIP-CO Startup Systems settings app (`app.ts`) and its
 * resident module (`storage/STARTUP_RUNTIME.ts`).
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

/** The `Pip` members this app adds, shadows or removes. */
interface StartupAnimationsPip {
  /** Hand-off slot for the factory; deleted as soon as it is read. */
  startupanimationsModule?: StartupAnimationsFactory;
  /** Shadowed for the length of one boot, then deleted again. */
  videoStart?: PipController['videoStart'];
  /** Set to `null` when returning to the apps menu fails. */
  mode: number | null;
}

/** `global` as this app uses it. */
interface StartupAnimationsGlobal {
  /** The OS boot-animation function (FW.JS), which this app replaces. */
  playBootAnimation?: StartupAnimationsBoot;
}

/** Everything about the bundled animations and their menu groups. */
interface StartupAnimationsCatalog {
  /** File name (without .avi) of each bundled animation. */
  files: string[];
  /** Menu text of each bundled animation. */
  labels: string[];
  /** Animation indexes in each of the 4 groups. */
  groups: number[][];
  /** Menu text of the groups, starting with the default. */
  groupNames: string[];
}
