/**
 * The Pip-Boy 3000 Mk V firmware API, exposed to apps as the global
 * {@link Pip} object.
 *
 * Written from AGENTS.md (the appendix and section 8, firmware 1.35) and the
 * RobCo Industries Mk V API documentation. This is NOT the Pip-Boy 3000
 * (3000a) API: `Pip.onExclusive`, `Pip.playSound`, `Pip.shadeBox`,
 * `Pip.blitOptions`, `Pip.lastFlip`, `Pip.setBrightness`, `Pip.settings` and
 * `Pip.accel` do not exist here, and are deliberately left undeclared so the
 * type checker rejects them.
 *
 * @see https://robco-industries.org/documentation/pipboy/3000mkv/api
 */

/**
 * Value passed to `knob1` / `knob2` handlers.
 *
 * - `knob1` (left wheel): `1` = up, `-1` = down, `0` = press.
 * - `knob2` (top scroller): `1` = right / next, `-1` = left / previous.
 *
 * The `knob1` sign is the reverse of the 3000a, and there is no long-press
 * argument: poll `KNOB1_BTN.read()` after a press to detect a hold.
 */
type KnobDirection = -1 | 0 | 1;

/** Handler for `knob1` / `knob2` events. */
type KnobHandler = (dir: KnobDirection) => void;

/** Handler for the `torch` event, which carries no value. */
type TorchHandler = () => void;

/** Built-in sound names for {@link PipController.audioBuiltin}. */
type PipBuiltinAudioName = 'OK' | 'OK2' | 'PREV' | 'NEXT' | 'COLUMN' | 'CLICK';

/** Options for {@link PipController.audioStart}. */
interface PipAudioStartOptions {
  /** Enables playback debug output. */
  debug?: boolean;
  /** Restart the sound from the beginning when it finishes. */
  repeat?: boolean;
}

/** Options for {@link PipController.audioStartVar}. */
interface PipAudioVarOptions {
  /** Mix into what is playing instead of replacing it (default `false`). */
  overlap?: boolean;
  /** WAV encoding of the buffer (default `16`). */
  encoding?: 16 | 8 | 'adpcm';
  /** Block alignment; needed for ADPCM data (default `512`). */
  blockAlign?: number;
  /** Input sample rate in Hz (default `16000`). */
  sampleRate?: number;
}

/** Object filled in by {@link PipController.audioRead} for later playback. */
interface PipAudioReadInfo {
  /** Detected WAV encoding, ready for {@link PipController.audioStartVar}. */
  encoding?: 16 | 8 | 'adpcm';
  /** Detected ADPCM block alignment. */
  blockAlign?: number;
}

/** Options for {@link PipController.videoStart}. */
interface PipVideoOptions {
  /** Left edge of the video on the LCD. */
  x?: number;
  /** Top edge of the video on the LCD. */
  y?: number;
  /** Enables playback debug output. */
  debug?: boolean;
  /** Restart the clip from the beginning when it finishes. */
  repeat?: boolean;
}

/** Options for {@link PipController.blitImage}. */
interface PipBlitImageOptions {
  /** Integer scale factor. */
  scale?: number;
  /** Hides the scanline effect for this blit. */
  noScanEffect?: boolean;
  /** Renders only the top `height` rows of the image. */
  height?: number;
}

/** Options for the OS-owned {@link PipController.offOrSleep}. */
interface PipOffOrSleepOptions {
  forceOff?: boolean;
  immediate?: boolean;
}

interface PipController {
  /* ---------------------------------------------------------------- */
  /* Input                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * Adds a listener. There is no `Pip.onExclusive` on the Mk V. Every
   * listener an app adds must be removed by handler in its `unhook()`.
   */
  on(event: 'knob1' | 'knob2', handler: KnobHandler): void;
  on(event: 'torch', handler: TorchHandler): void;
  on(event: string, handler: (...args: never[]) => void): void;

  /** Removes one listener, by the same function that was registered. */
  removeListener(event: 'knob1' | 'knob2', handler: KnobHandler): void;
  removeListener(event: 'torch', handler: TorchHandler): void;
  removeListener(event: string, handler: (...args: never[]) => void): void;

  /**
   * Removes EVERY handler for one input, the OS's included. The event name is
   * required on purpose: with no argument this removes every listener on
   * every input. New apps use {@link PipController.removeListener}.
   */
  removeAllListeners(event: string): void;

  /** Emits an event to the registered listeners. */
  emit(event: string, ...args: PipValue[]): void;

  /**
   * Plays the left-wheel click (`UI/ROT_V_1.wav` for `dir > 0`, else
   * `UI/ROT_V_2.wav`). Assigned by FW.JS.
   */
  knob1Click(dir: number): void;
  /** Plays the top-scroller click (`PREV` for `dir > 0`, else `NEXT`). */
  knob2Click(dir: number): void;

  /* ---------------------------------------------------------------- */
  /* Audio                                                            */
  /* ---------------------------------------------------------------- */

  /** Returns a built-in sound for {@link PipController.audioStartVar}. */
  audioBuiltin(name: PipBuiltinAudioName): Uint8Array;
  /** Information about the WAV file being played. */
  audioFileInfo(): PipValue;
  /** Free samples in the audio ring buffer. */
  audioGetFree(): number;
  /** True while audio is playing. */
  audioIsPlaying(): boolean;
  /**
   * Loads a WAV from the SD card for {@link PipController.audioStartVar}.
   * `info` receives the `encoding` and `blockAlign` to pass on.
   */
  audioRead(path: string, info?: PipAudioReadInfo): Uint8Array;
  /**
   * Plays a WAV (mono, 16kHz, 16-bit PCM) from the SD card. Replaces
   * whatever is playing; no `audioStop()` is needed first.
   */
  audioStart(path: string, options?: PipAudioStartOptions): void;
  /**
   * Plays audio data held in RAM. Writes everything to the audio buffer at
   * once and BLOCKS while it does, so keep clips short.
   */
  audioStartVar(
    data: Uint8Array | ArrayBuffer | string,
    options?: PipAudioVarOptions,
  ): void;
  /** Stops all audio. Call it in `unhook()` if the app played sound. */
  audioStop(): void;
  /** `'video'`, `'audio'`, `'both'`, or `undefined` when nothing streams. */
  streamPlaying(): 'video' | 'audio' | 'both' | undefined;
  /**
   * Fills the y values of an `x,y,x,y` array with the current waveform,
   * scaled between `yMin` and `yMax`.
   */
  getAudioWaveform(
    dest: Uint8Array | Uint16Array | number[],
    yMin: number,
    yMax: number,
  ): void;
  /** Sets the volume, 0 to 33 (clamped). Restore it in `unhook()`. */
  setVol(volume: number): void;

  /* ---------------------------------------------------------------- */
  /* Display and video                                                */
  /* ---------------------------------------------------------------- */

  /**
   * Blits an image or Graphics buffer to the LCD. An app's flip is
   * `Pip.blitImage(G, 40, 11)`. A number as the fourth argument is a scale.
   */
  blitImage(
    image: GraphicsImage | undefined,
    x: number,
    y: number,
    options?: PipBlitImageOptions | number,
  ): void;
  /** Native blit of an image file. Mk V apps use `G.flip()` instead. */
  blitFile(...args: PipValue[]): void;
  /** Native blit of the OS screen. Mk V apps use `G.flip()` instead. */
  blitScreen(...args: PipValue[]): void;
  /** Screen brightness, 1 to 20 (default 20). */
  brightness: number;
  /** Applies {@link PipController.brightness}. */
  updateBrightness(): void;
  /**
   * Types text under the Vault-Tec logo. Draws through the OS content
   * buffer, which shares memory with an app's `G`: do not mix the two.
   */
  typeText(text: string): Promise<void>;
  /**
   * Plays an AVI (MS RLE, 8-bit paletted, 12fps, 400px wide). Non-blocking.
   * Give the user a way to skip it and call `videoStop()` in `unhook()`.
   */
  videoStart(path: string, options?: PipVideoOptions): void;
  /** Stops video playback. */
  videoStop(): void;
  /**
   * Sets the display palette: four 16-entry `Uint16Array` rows. Changes
   * every screen, so restore it. Unverified inside an app that uses `G`.
   */
  setPalette(palette: Uint16Array[]): void;

  /* ---------------------------------------------------------------- */
  /* State                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * Truthy while the Pip-Boy is asleep or going to sleep. It can hold a
   * state string (`'BUSY'` on 1.35), so test it for truthiness. The 50ms
   * screen timer checks it and calls `unhook()`.
   */
  sleeping: boolean | string | undefined;
  /** Current mode: 1 = STAT, 2 = INV, 3 = DATA, 4 = MAP, 5 = RADIO. */
  mode: number;
  /** True when an SD card is present. */
  isSDCardInserted: boolean | (() => boolean);
  /** Handle of the OS idle timer. */
  idleTimer: number | undefined;
  /**
   * Restarts the idle timer. FW.JS already calls it on every knob event; it
   * only arms when `settings.idleTimeout` is non-zero and USB power is absent.
   */
  kickIdleTimer(): void;
  /** True while a radio clip is playing. */
  radioClipPlaying?: boolean;

  /* ---------------------------------------------------------------- */
  /* Pages                                                            */
  /* ---------------------------------------------------------------- */

  /**
   * The current page's cleanup. An app calls and deletes the launcher's at
   * start-up, then assigns its own `unhook()` here. The OS calls it before
   * sleep and power-off, possibly more than once, so it must be idempotent.
   */
  remove?: () => void;
  /** The current submenu's cleanup. Called and deleted at app start-up. */
  removeSubmenu?: () => void;

  /* ---------------------------------------------------------------- */
  /* Date, time, device                                               */
  /* ---------------------------------------------------------------- */

  /** The current date and time. */
  getDateAndTime(): Date;
  /** Sets the clock (the century is stored in the settings file). */
  setDateAndTime(date: Date): void;
  /** The device serial number. */
  getID(): string;
  /** Averaged analog reading; `Pip.measurePin(VBAT_MEAS)` is battery volts. */
  measurePin(pin: Pin, samples?: number, scale?: number): number;
  /** Reads raw SD card sectors (native). */
  readSD(...args: PipValue[]): PipValue;

  /* ---------------------------------------------------------------- */
  /* OS-owned: declared so they resolve, never called from an app     */
  /* ---------------------------------------------------------------- */

  /** OS-owned. Never call from an app. */
  off(): void;
  /** OS-owned. Never call from an app. */
  sleep(): void;
  /** OS-owned. Never call from an app. */
  wake(): void;
  /** OS-owned. Never call from an app. */
  offOrSleep(options?: PipOffOrSleepOptions): void;
  /** OS-owned. Never call from an app. */
  offAnimation(): void;
  /** OS-owned. Never call from an app. */
  powerButtonHandler(): void;
  /** OS-owned. Never call from an app. */
  usbConnectHandler(): void;
  /** OS-owned. Never call from an app. */
  addWatches(): void;
  /** OS-owned. Never call from an app. */
  setLCDPower(isOn: boolean): void;
  /** OS-owned. Never call from an app. */
  fadeOn(...args: PipValue[]): void;
  /** OS-owned. Never call from an app. */
  fadeOff(...args: PipValue[]): void;
  /** OS-owned codec set-up. Never call from an app. */
  initDAC(): void;
  /** OS-owned codec set-up. Never call from an app. */
  enableMCLK(): void;
  /** OS-owned codec set-up. Never call from an app. */
  setDACMode(mode: string): void;
  /** OS-owned. `setDACPower(false)` also cuts power to the SD card. */
  setDACPower(isOn: boolean): void;
  /** OS-owned codec set-up. Never call from an app. */
  readDACReg(register: number): number;
  /** OS-owned codec set-up. Never call from an app. */
  writeDACReg(register: number, value: number): void;
}

/** The Pip-Boy 3000 Mk V firmware API. */
declare const Pip: PipController;
