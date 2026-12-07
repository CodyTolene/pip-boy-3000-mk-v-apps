/** Timer settings and paused countdown kept while another screen is shown. */
interface VaultTecTimerSaved {
  /** Hours, minutes and seconds last set. */
  t: number[];
  /** Alert type: 0 = SOUND, 1 = SCREEN FLASH. */
  a: number;
  /** File name of the alarm sound last selected. */
  n: string;
  /** True when a countdown was paused by leaving for the menu. */
  p: boolean;
  /** Seconds left on the countdown. */
  s: number;
}

/** State that survives switching between Vault-Tec Timer screens. */
interface VaultTecTimerStore {
  /** Written by the timer screen when it is removed. */
  timer?: VaultTecTimerSaved;
}

/** The object the Vault-Tec Timer app shares with its screen modules. */
interface VaultTecTimerApi {
  /** The app's private 400x300 2bpp screen buffer. */
  G: Graphics;
  /** State that survives switching screens. */
  store: VaultTecTimerStore;
  /** The screen module currently loaded, set by the module itself. */
  screen?: AppModule;
  /** Loads another screen module from the SD card, deferred by 10ms. */
  goTo(file: string): void;
  /** Formats a number as at least two digits. */
  pad(n: number): string;
  /** Plays the built-in confirm sound. */
  ok(): void;
  /** Draws a button with a 3px bright border when focused. */
  button(
    cx: number,
    y1: number,
    y2: number,
    w: number,
    label: string,
    font: number,
    focused: boolean,
    enabled: boolean,
  ): void;
  /** Draws a big two-digit number followed by a smaller unit letter. */
  field(x: number, y: number, num: string, letter: string): void;
}

/** The Pip object with the property the Vault-Tec Timer app adds to it. */
interface VaultTecTimerPip extends PipController {
  /** Present while the Vault-Tec Timer app is running. */
  VTT?: VaultTecTimerApi;
}
