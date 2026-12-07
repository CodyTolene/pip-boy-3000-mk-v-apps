/**
 * Globals the Pip-Boy 3000 Mk V OS (FW.JS) leaves in scope.
 *
 * The OS is itself JavaScript, so its own helpers are visible to an app.
 * Treat everything here as less stable than the Pip API: it can change
 * between firmware releases. Read these; never delete or reassign them.
 */

/** The OS settings object, saved to the SD card by the OS. */
interface PipSettings {
  /**
   * Idle time before sleep, in milliseconds (default 300000). An app that
   * must stay awake sets it to 0 on start and MUST restore it in `unhook()`.
   */
  idleTimeout: number;
  [key: string]: PipValue;
}

/** The OS settings. This is a global, not `Pip.settings`. */
declare const settings: PipSettings;

/**
 * Redraws the OS main menu. An app's `exit()` calls it, then
 * {@link submenuApps}, to return to INV > APPS.
 */
declare function showMainMenu(): void;

/**
 * Opens the INV > APPS page. Only present when at least one app is
 * installed, so check `typeof submenuApps === 'function'` first.
 */
declare function submenuApps(): void;

/**
 * OS content buffer (400x210 2bpp at 0x10008000). It overlaps an app's
 * private `G`, so apps must not draw on it while `G` is live.
 */
declare const bC: Graphics;
/** OS header buffer (370x51 4bpp). Overlaps an app's `G`; do not draw on it. */
declare const bH: Graphics;
/** OS footer buffer (372x25 2bpp). Apps do not draw on it. */
declare const bF: Graphics;

/** The firmware's own version string (`'1.35'`). */

/*
 * The names below are used by apps in this repository that predate
 * AGENTS.md. They are FW.JS internals, declared so those apps can be typed.
 * New apps should not need them; guard any use with `typeof`.
 */

/** OS mode constants (`MODE.STAT`, `MODE.INV`, ...). */
declare const MODE: Record<string, number>;
/** OS table of pages per mode. */
declare const MODEINFO: PipValue[];
/** Redraws the OS header into {@link bH}. */
declare function drawHeader(mode?: number): void;
/** Redraws the OS footer into {@link bF}. */
declare function drawFooter(): void;
/** The OS's own torch handler, removed by the launcher before an app runs. */
declare function torchButtonHandler(): void;
/** The OS's 50ms mode-dial poll. Not running while an app is. */
declare function checkMode(): void;
/** Red channel of the front LED. Shared state: restore what you change. */
declare const LED_RED: Pin;
/** Green channel of the front LED. */
declare const LED_GREEN: Pin;
/** Blue channel of the front LED. */
declare const LED_BLUE: Pin;
