/**
 * Types for Dice Roller: the bootstrap (`app.ts`) that strips the OS out of
 * memory, and the app it then loads (`diceroller.ts`).
 */

/** PipUI+ bootloader switches the bootstrap turns off, when it is installed. */
interface DiceRollerPipUi {
  enableRamScan?: boolean;
  enableSpecialTab?: boolean;
  enablePerksTab?: boolean;
}

/** The global scope as the bootstrap uses it: PipUI+ plus names to delete. */
interface DiceRollerBootGlobal {
  ui?: DiceRollerPipUi;
  [key: string]: PipValue | DiceRollerPipUi;
}

/**
 * The firmware Pip object as the bootstrap uses it. Every member is removable
 * here because the bootstrap strips the OS out of memory. It does what the
 * shared typings in types/ forbid on purpose (argument-less clears, reassigning
 * and deleting OS globals), so the looser signatures below are declared for
 * the bootstrap only instead of being added to the platform types.
 */
interface DiceRollerBootPip {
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
  [key: string]:
    PipValue | (() => void) | ((event?: string) => void) | undefined;
}

/** The FW.JS radio state object; only its tuning timer is touched. */
interface DiceRollerBootRadio {
  tuningInterval?: number;
}

/** What `DiceRoller()` returns. */
interface DiceRollerApp {
  run: () => void;
}

/** A screen rectangle given by its two corners. */
interface DiceRollerArea {
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}
