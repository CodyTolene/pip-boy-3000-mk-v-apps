/**
 * Types for Custom Radio: the bootstrap (`app.ts`) that strips the OS out of
 * memory, and the app it then loads (`customradio.ts`).
 */

/** PipUI+ bootloader switches the bootstrap turns off, when it is installed. */
interface CustomRadioPipUi {
  enableRamScan?: boolean;
  enableSpecialTab?: boolean;
  enablePerksTab?: boolean;
}

/** The global scope as the bootstrap uses it: PipUI+ plus names to delete. */
interface CustomRadioBootGlobal {
  ui?: CustomRadioPipUi;
  [key: string]: PipValue | CustomRadioPipUi;
}

/**
 * The firmware Pip object as the bootstrap uses it. Every member is removable
 * here because the bootstrap strips the OS out of memory. It does what the
 * shared typings in types/ forbid on purpose (argument-less clears, reassigning
 * and deleting OS globals), so the looser signatures below are declared for
 * the bootstrap only instead of being added to the platform types.
 */
interface CustomRadioBootPip {
  remove?: () => void;
  removeSubmenu?: () => void;
  removeAllListeners?: (event?: string) => void;
  addWatches(): void;
  /** FW.JS demo mode timer handle. */
  demoTimeout?: number;
  /** FW.JS idle timer handle. */
  idleTimer?: number;
  /** FW.JS `Pip.typeText` timer handle. */
  typeTimer?: number;
  /** Restarts the Pip-Boy unless the app has loaded and stopped it. */
  loadTimeout?: number;
  [key: string]:
    PipValue | (() => void) | ((event?: string) => void) | undefined;
}

/** The same timer as the app sees it, to stop it once it is up. */
interface PipController {
  loadTimeout?: number;
}

/** The FW.JS radio state object; only its tuning timer is touched. */
interface CustomRadioBootRadio {
  tuningInterval?: number;
}

/** One row of the Custom Radio song list. */
interface CustomRadioEntry {
  name: string;
  /** `ptl` marks a file or folder whose path is too long to open. */
  type: 'random' | 'up' | 'folder' | 'file' | 'ptl';
}

/** What `CustomRadio()` returns. */
interface CustomRadioApp {
  run: () => void;
}
