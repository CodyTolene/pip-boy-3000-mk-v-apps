/**
 * Types shared by PIP-CO Idle Frameworks: the settings app (`app.ts`), the
 * resident watcher (`storage/RUNTIME.ts`) and the screensaver modules it loads
 * (`storage/BOMBRUN.ts`, `storage/MESIDLE.ts`, `storage/PIPQRUN.ts`).
 */

/**
 * A screensaver id: `0` is the built-in PIP-BOY 3000 animation,
 * `'@PIPQUARIUM'` the Pipquarium app, any other string a Mesmetron file name.
 */
type IdleFrameworksId = number | string;

/** A running screensaver, as returned by a screensaver module. */
interface IdleFrameworksRunner {
  /** Stops the screensaver and releases what it holds. */
  stop: () => void;
}

/** One argument the watcher passes to a screensaver module. */
type IdleFrameworksModuleArg = Graphics | string | number;

/** The resident watcher that `RUNTIME` leaves on `Pip.idleframeworks`. */
interface IdleFrameworksRuntime {
  /** Version of the watcher (2). */
  version: number;
  /** The screensaver chosen as the idle screen; `undefined` = off. */
  sel: IdleFrameworksId | undefined;
  /** Chooses the idle screensaver and arms the 2 minute timer. */
  set: (id: IdleFrameworksId) => void;
  /** Starts a screensaver now. `busy` is 1 when other audio is playing. */
  play: (
    id: IdleFrameworksId | undefined,
    busy: number,
  ) => IdleFrameworksRunner | undefined;
  /** 1 when the radio or other audio is playing, else 0. */
  busy: () => number;
  /** Stops the screensaver and removes the watcher's hooks. */
  destroy: () => void;
}

/** The part of a Mesmetron screen module that Idle Frameworks calls. */
interface IdleFrameworksMesmetronModule {
  /** Prepares the screensaver. */
  init?: (mode: number) => void;
  /** Draws one frame; `false` means nothing changed. */
  draw?: (screen: Graphics) => boolean | void;
  /** Moves the Mesmetron menu selection. */
  move?: (dir: number) => void;
  /** File name of the selected Mesmetron screensaver. */
  file?: () => string | undefined;
}

/** The stand-in for Mesmetron's `Pip.MSM` that its modules run against. */
interface IdleFrameworksMesmetron {
  /** Screen buffer the module draws on; absent when only listing. */
  G?: Graphics;
  /** Mesmetron's folder on the SD card. */
  path: string;
  /** Random integer below `max`. */
  rnd?: (max: number) => number;
  /** The module the evaluated file left behind. */
  mod?: IdleFrameworksMesmetronModule;
  /** Selected menu entry. */
  sel: number;
  /** Mesmetron's error text. */
  err: string;
}

/** A `Pip.on` handler, or the list of them, as Espruino stores listeners. */
type IdleFrameworksListeners = PipCallable | PipCallable[];

/** The `Pip` members Idle Frameworks adds, shadows, removes or only tests. */
interface IdleFrameworksPip {
  /** The resident watcher. */
  idleframeworks?: IdleFrameworksRuntime;
  /** Hand-off slot a screensaver module file fills with its start function. */
  idleframeworksModule?(
    ...args: IdleFrameworksModuleArg[]
  ): IdleFrameworksRunner | undefined;
  /** Mesmetron's shared object, replaced while one of its files is run. */
  MSM?: IdleFrameworksMesmetron;
  /** Shadowed with a no-op while Pipquarium starts, then deleted again. */
  on?: PipController['on'];
  /** Set to `null` when returning to the apps menu fails. */
  mode: number | null;
  /** Espruino's listener slot for `knob1`. */
  '#onknob1'?: IdleFrameworksListeners;
  /** Espruino's listener slot for `knob2`. */
  '#onknob2'?: IdleFrameworksListeners;
  /** Espruino's listener slot for `torch`. */
  '#ontorch'?: IdleFrameworksListeners;
  /** Set by FW.JS while it has put the `knob1` listeners aside. */
  '#onknob1_old'?: IdleFrameworksListeners;
  /** Set by FW.JS while it has put the `knob2` listeners aside. */
  '#onknob2_old'?: IdleFrameworksListeners;
  /** Native; tested before use in case the firmware lacks it. */
  streamPlaying?: PipController['streamPlaying'];
  /** FW.JS state: truthy while the radio is on. Only tested. */
  radioOn?: PipValue;
  /** FW.JS state: truthy while the radio keeps playing over other pages. */
  radioKPSS?: PipValue;
  /** FW.JS state: truthy in demo mode. Only tested. */
  demoMode?: PipValue;
  /** FW.JS state: truthy while the footer is hidden; set while idling. */
  hideFooter?: PipValue;
  /** FW.JS state: truthy while the Pip-Boy acts as a USB HID device. */
  HIDenabled?: PipValue;
  /** FW.JS state: handle of the screen fade timer. Only tested. */
  fadeTimer?: PipValue;
}

/**
 * A band of LOGO.bin rows, drawn as soon as it is read by the built-in
 * screensaver (`storage/BOMBRUN.ts`).
 */
interface IdleFrameworksLogoStrip {
  width: number;
  /** Rows in this band. */
  height: number;
  bpp: number;
  transparent: number;
  /** 30 bytes per row; empty until the first band is read. */
  buffer: string | Uint8Array | undefined;
}

/** An OS function the watcher wraps and passes its own arguments on to. */
interface IdleFrameworksHook {
  (...args: PipValue[]): void;
  apply(thisArg: PipController | undefined, args: IArguments): void;
}

/** `global` as the watcher (`storage/RUNTIME.ts`) uses it. */
interface IdleFrameworksGlobal {
  /** The OS function that redraws the main menu, or the watcher's wrapper. */
  showMainMenu: IdleFrameworksHook;
}

/** What a module file handed back: only usable if it can be stopped. */
interface IdleFrameworksStarted {
  stop?: () => void;
}

/** One pipe of the PIP-PIPES and PIP-BALL PIPES screensavers (PIPESRUN.ts). */
interface PipCoIdlePipesPipe {
  /** Grid point where its current straight run started. */
  i: number;
  j: number;
  k: number;
  /** Direction of the run (0-5: +x -x +y -y +z -z), -1 = none. */
  d: number;
  /** Length of the run in grid steps. */
  L: number;
  /** How far along the run it has grown, in grid steps. */
  u: number;
  /** Runs left before the pipe ends. */
  n: number;
  /** How far the run starts and ends short of its grid points (room for a ball joint). */
  a: number;
  b: number;
  /** Joint at the start and at the end of the run (1 = ball, 2 = elbow). */
  ka: number;
  kb: number;
  /** Paint (0-3). */
  c: number;
  /** Number of this run and of the run before. */
  r: number;
  pr: number;
  /** Grid step of the run it is growing in, and its kept piece (-1 = none). */
  cu: number;
  s: number;
  /** Which way the run points on the screen (a unit vector; 9 = straight at us). */
  ax: number;
  ay: number;
}
