/**
 * Types shared by the HAMCo LED app (`app.ts`) and its boot loader
 * (`HamCoLedLoader.ts`). Both files carry the same LED controller.
 */

/** The LED setting in use: colour 0-8, brightness 0.25-1, effect 0-15. */
interface HamCoLedState {
  color: number;
  level: number;
  effect: number;
}

/**
 * A setting as read from `USER/HAMCO_LED.json` or passed to `set()`. Older
 * saves used the one-letter keys.
 */
interface HamCoLedSavedState {
  color?: number;
  c?: number;
  level?: number;
  l?: number;
  effect?: number;
  e?: number;
}

/** Anything an earlier HAMCo LED build left running that can be stopped. */
interface HamCoLedStoppable {
  timer?: number;
  remove?: () => void;
}

/** The resident LED driver kept on `global.HAMCO_LED`. */
interface HamCoLedDriver {
  /** Controller version (201). */
  v: number;
  /** The setting in use. */
  s: HamCoLedState;
  /** Handle of the 75ms effect interval; 0 once removed. */
  timer: number;
  /** Effect frame counter. */
  k: number;
  /** 1 while the LED is off because the Pip-Boy sleeps. */
  sleep: number;
  /** Draws one effect frame. */
  tick(): void;
  /** Restarts the effect from frame 0. */
  apply(): void;
  /** Stores and applies a new setting. */
  set(color: number, level: number, effect: number): HamCoLedState;
  /** Re-reads the saved setting and applies it. */
  reload(): HamCoLedState;
  /** Stops the effect interval. */
  remove(): void;
}

/** The names HAMCo LED builds have parked on `global`. */
interface HamCoLedGlobal {
  HAMCO_LED?: HamCoLedDriver;
  HAMCO_TVPIP_LED?: HamCoLedStoppable;
  HAMCO_LED_LOADER?: HamCoLedStoppable;
}

/** `Pip` with the property an early HAMCo LED build added. */
interface HamCoLedPip extends PipController {
  HAMCoLED?: HamCoLedStoppable;
}

/** An `E.showMenu` menu, as the HAMCo LED app builds its two menus. */
type HamCoLedMenu = EspruinoMenu;
