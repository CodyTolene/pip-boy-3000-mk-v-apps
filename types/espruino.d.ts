/**
 * Concrete JSON-ish values that cross the Espruino / Pip-Boy boundary.
 * Prefer a tighter type at each call site when you know the shape.
 */
/** Function values that may be parked on `global` by apps. */
type PipCallable = (...args: PipValue[]) => PipValue;

type PipValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | PipValue[]
  | Record<string, PipValue>
  | PipCallable;

/**
 * Espruino runtime globals available on the Pip-Boy 3000 Mk V.
 *
 * These declarations cover the JavaScript interpreter environment the device
 * firmware exposes to apps. Espruino is a small-footprint interpreter: there
 * are no ES modules and no async/await, and function declarations are NOT
 * hoisted (a function must appear earlier in the file than the first
 * statement that references it). Template literals work.
 *
 * Written from AGENTS.md (firmware 1.35, Espruino 2v29.402) and from how the
 * apps in this repository use the device. Anything AGENTS.md marks
 * "Unverified" is still unverified here: a declaration is not a device test.
 *
 * @see https://www.espruino.com/Reference
 */

/**
 * A hardware pin (button, encoder line, LED, etc.).
 *
 * Pins can be read and written directly, or watched for edges with
 * {@link setWatch}.
 */
interface Pin {
  /** Reads the current digital value of the pin. */
  read(): boolean;
  /** Writes a digital value to the pin. */
  write(value: boolean | number): void;
  /** Sets the pin output high. */
  set(): void;
  /** Sets the pin output low. */
  reset(): void;
  /**
   * Sets the pin mode (e.g. `"input"`, `"input_pullup"`, `"output"`).
   * Calling with no argument returns the pin to its default state.
   */
  mode(mode?: string): void;
  /** Returns information about the pin (port, number, functions). */
  getInfo(): { port: string; num: number; functions: object };
}

/** Options accepted by {@link setWatch}. */
interface SetWatchOptions {
  /**
   * If `true` the watch fires on every matching edge; if `false` (default)
   * it fires once and is then removed automatically.
   */
  repeat?: boolean;
  /**
   * Which signal edge triggers the callback. The numeric forms are the same
   * three values: `1` rising, `-1` falling, `0` both.
   */
  edge?: 'rising' | 'falling' | 'both' | 1 | -1 | 0;
  /**
   * A second pin to sample whenever the watch fires. Its value arrives as
   * {@link WatchEvent.data}, which is how both lines of a quadrature encoder
   * are read from a single watch.
   */
  data?: Pin;
  /**
   * Debounce time in milliseconds. The callback only fires if the pin is
   * still in the triggering state after this delay, which filters out
   * mechanical switch bounce.
   */
  debounce?: number;
  /** If `true`, use a hardware interrupt (advanced use only). */
  irq?: boolean;
}

/** Event object passed to a {@link setWatch} callback. */
interface WatchEvent {
  /** Pin state at the time the watch fired. */
  state: boolean;
  /** Time of this event, in seconds (same clock as {@link getTime}). */
  time: number;
  /** Time of the previous event, in seconds (undefined for the first). */
  lastTime: number | undefined;
  /**
   * Value of the pin named by the `data` option, sampled at the moment the
   * watch fired. Reading a second line this way is how quadrature encoders
   * are decoded: the XOR of `state` and `data` gives the turn direction.
   */
  data: number;
}

/**
 * Calls a function whenever the given pin changes state.
 *
 * Prefer the `Pip.on` events; watch a pin only for a button that has no
 * event (e.g. `BTN_PLAY`). Every watch an app creates must be cleared with
 * {@link clearWatch} in the app's `unhook()`. Do not watch `BTN_POWER`: poll
 * it from the screen timer instead (AGENTS.md 3.2).
 *
 * @returns An id that can be passed to {@link clearWatch}.
 */
declare function setWatch(
  callback: (event: WatchEvent) => void,
  pin: Pin,
  options?: SetWatchOptions | boolean,
): number;

/**
 * Clears a watch created with {@link setWatch}.
 *
 * The id is required on purpose. `clearWatch()` with no argument removes ALL
 * watches, the OS's included, and `clearWatch(undefined)` or an id the OS
 * already removed throws ("Unknown Watch"). Guard it: `if (w) clearWatch(w);`
 */
declare function clearWatch(id: number): void;

/**
 * Repeatedly calls a function with the given period in milliseconds.
 *
 * Extra arguments are passed straight to the callback on every tick. Every
 * interval an app creates must be cleared with {@link clearInterval} in the
 * app's `unhook()`.
 *
 * @returns An id that can be passed to {@link clearInterval}.
 */
declare function setInterval<TArgs extends PipValue[]>(
  callback: (...args: TArgs) => void,
  interval: number,
  ...args: TArgs
): number;
/**
 * Fallback for callbacks that ignore the extra arguments, which is common
 * when a shared function is reused as both a direct call and a timer tick.
 */
declare function setInterval(
  callback: (...args: never[]) => void,
  interval?: number,
  ...args: PipValue[]
): number;

/**
 * Clears an interval created with {@link setInterval}.
 *
 * The id is required on purpose. `clearInterval()` with no argument stops
 * EVERY interval on the device, the OS's included, and
 * `clearInterval(undefined)` throws. Guard it and reset the handle:
 * `if (t) clearInterval(t); t = undefined;`
 */
declare function clearInterval(id: number): void;

/**
 * Calls a function once after the given delay in milliseconds.
 *
 * Reset the handle to `undefined` in the first line of the callback, so a
 * stale id is never cleared later (AGENTS.md 3.14).
 *
 * @returns An id that can be passed to {@link clearTimeout}.
 */
declare function setTimeout<TArgs extends PipValue[]>(
  callback: (...args: TArgs) => void,
  delay: number,
  ...args: TArgs
): number;
/** Fallback for callbacks that ignore the extra arguments. */
declare function setTimeout(
  callback: (...args: never[]) => void,
  delay?: number,
  ...args: PipValue[]
): number;

/**
 * Clears a timeout created with {@link setTimeout}.
 *
 * The id is required on purpose: `clearTimeout()` with no argument stops
 * every timeout on the device and `clearTimeout(undefined)` throws.
 */
declare function clearTimeout(id: number): void;

/**
 * Changes the period of an existing interval without recreating it.
 * Useful for speeding a game loop up as difficulty increases.
 */
declare function changeInterval(id: number, interval: number): void;

/** Returns the current system time in seconds, as a float. */
declare function getTime(): number;

/**
 * Decodes a base64 string into a binary "flat string".
 *
 * The result can be handed directly to `G.drawImage()` for inline sprite
 * data.
 */
declare function atob(data: string): string;

/** Encodes a string or byte array to base64. */
declare function btoa(
  data: string | ArrayBuffer | Uint8Array | number[],
): string;

/** Writes a digital value to a pin (faster than `pin.write` under JIT). */
declare function digitalWrite(pin: Pin, value: boolean | number): void;

/** Reads a digital value from a pin. */
declare function digitalRead(pin: Pin): number;

/** Reads an analog value from a pin, returning a float 0..1. */
declare function analogRead(pin: Pin): number;

/** Outputs an analog (PWM) value on a pin. */
declare function analogWrite(
  pin: Pin,
  value: number,
  options?: { freq?: number; soft?: boolean },
): void;

/** Prints to the console (the USB/serial REPL, not the device screen). */
declare function print(...args: PipValue[]): void;

/** Logs a debug message to the console. */
declare function debug(message?: string | number | boolean): void;

/**
 * Evaluates a string of JavaScript.
 *
 * Apps use this to load lazy screen modules from the SD card:
 * `eval(fs.readFileSync('USER/MYAPP/screen.min.js'))`. Only eval files the
 * app itself installs (AGENTS.md 3.12).
 */
declare function eval(code: string): PipValue;

/**
 * `true` when the code is running in the Espruino emulator instead of on
 * real Pip-Boy hardware; `undefined` on the device itself.
 */
declare const EMU: boolean | undefined;

/**
 * The firmware version string, as reported by the interpreter.
 *
 * Espruino exposes this alongside `process.env.VERSION`; the Pip-Boy
 * firmware sets it to its own release number.
 */
declare const VERSION: string;

/**
 * The interpreter's global scope object.
 *
 * Apps keep their state inside their own closure. `global` is for guarded
 * reads of names that may not exist on every firmware
 * (`global.BTN_POWER && BTN_POWER.read()`).
 *
 * Members are typed as `PipValue` on purpose: anything parked here came from
 * outside this file, so narrow it to a declared shape before use.
 */
declare const global: Record<string, PipValue> & {
  BTN_POWER?: Pin;
  KNOB1_BTN?: Pin;
};

/**
 * Loads a built-in module.
 *
 * Only firmware-bundled modules exist on the device; there is no package
 * system. `fs` is also available as a global without requiring it.
 */
declare function require(module: 'fs'): FsModule;
declare function require(module: 'Storage'): StorageModule;
declare function require(module: 'heatshrink'): HeatshrinkModule;
declare function require(module: string): PipValue;

/**
 * SD card filesystem access. Available as the global {@link fs} or via
 * `require("fs")`; firmware code uses the global directly.
 *
 * Path convention: no leading slash (`"USER/MYAPP/data.json"`). Errors:
 * `NO_FILE` means the file itself is missing, `NO_PATH` means an
 * intermediate directory is missing.
 */
interface FsModule {
  /**
   * Reads an entire file and returns its contents as a binary string.
   * Throws if the file does not exist.
   */
  readFileSync(path: string): string;
  /** Alias of {@link FsModule.readFileSync} (Espruino fs is synchronous). */
  readFile(path: string): string;
  /**
   * Writes data to a file, replacing any existing content.
   * Returns `true` on success.
   */
  writeFileSync(path: string, data: string | ArrayBuffer | Uint8Array): boolean;
  /** Alias of {@link FsModule.writeFileSync} (Espruino fs is synchronous). */
  writeFile(path: string, data: string | ArrayBuffer | Uint8Array): boolean;
  /** Appends data to a file, creating it if needed. */
  appendFileSync(
    path: string,
    data: string | ArrayBuffer | Uint8Array,
  ): boolean;
  /** Alias of {@link FsModule.appendFileSync}. */
  appendFile(path: string, data: string | ArrayBuffer | Uint8Array): boolean;
  /** Lists the entries in a directory. */
  readdir(path?: string): string[];
  /** Alias of {@link FsModule.readdir}. */
  readdirSync(path?: string): string[];
  /**
   * Returns file information, or `undefined` if the path does not exist.
   *
   * IMPORTANT: unlike Node, a missing path does NOT throw, so existence
   * checks must inspect the return value rather than use try/catch.
   */
  statSync(
    path: string,
  ): { size: number; dir: boolean; mtime?: Date } | undefined;
  /**
   * Creates a directory. Does NOT create parent directories; create each
   * level of a nested path individually.
   */
  mkdir(path: string): boolean;
  /** Alias of {@link FsModule.mkdir} (Espruino fs is synchronous). */
  mkdirSync(path: string): boolean;
  /** Deletes a file. */
  unlink(path: string): boolean;
  /** Alias of {@link FsModule.unlink}. */
  unlinkSync(path: string): boolean;
  /** Renames (moves) a file or directory. */
  rename(oldPath: string, newPath: string): boolean;
  /** Alias of FsModule.rename (Espruino fs is synchronous). */
  renameSync(oldPath: string, newPath: string): boolean;
}

/** SD card filesystem (global alias of `require("fs")`). */
declare const fs: FsModule;

/**
 * Internal flash storage module (`require("Storage")`).
 *
 * This is the device's internal flash, distinct from the SD card handled by
 * {@link fs}. Apps keep their own data on the SD card under `USER/<APP_ID>/`.
 * Writing boot code here (`.boot0`) changes the device for every page; see
 * AGENTS.md 3.12 before doing it.
 */
interface StorageModule {
  /** Compact the journalled flash filesystem. Pass true to run synchronously. */
  compact(wait?: boolean): void;
  /** Reads a file from flash storage, or `undefined` if missing. */
  read(name: string, offset?: number, length?: number): string | undefined;
  /** Writes data to a file in flash storage. */
  write(
    name: string,
    data: string | ArrayBuffer | Uint8Array | object,
    offset?: number,
    size?: number,
  ): boolean;
  /** Reads a file and parses it as JSON, or `undefined` on failure. */
  readJSON(name: string, noExceptions?: boolean): PipValue;
  /** Serialises a value as JSON and writes it to a file. */
  writeJSON(name: string, data: PipValue): boolean;
  /** Lists file names in flash storage, optionally filtered by regex. */
  list(regex?: RegExp, filter?: { sf?: boolean }): string[];
  /** Erases a single file from flash storage. */
  erase(name: string): void;
  /** Erases every file in flash storage, the OS's own code included. */
  eraseAll(): void;
  /** Returns the free space in bytes. */
  getFree(): number;
  /**
   * Returns how the storage area is used. `trashBytes` is space held by
   * erased or replaced files, which only {@link StorageModule.compact} or
   * erasing everything gives back.
   */
  getStats(): StorageStats;
}

/** Result of {@link StorageModule.getStats}. */
interface StorageStats {
  /** Size of the whole storage area in bytes. */
  totalBytes: number;
  /** Bytes never written since the last erase. */
  freeBytes: number;
  /** Bytes used by files that exist. */
  fileBytes: number;
  /** Number of files that exist. */
  fileCount: number;
  /** Bytes used by files that have been erased or replaced. */
  trashBytes: number;
  /** Number of erased or replaced files still taking space. */
  trashCount: number;
}

/** Internal flash storage (also available via `require("Storage")`). */
declare const Storage: StorageModule;

/** Heatshrink compression module (`require("heatshrink")`). */
interface HeatshrinkModule {
  /** Compresses a byte array. */
  compress(data: string | ArrayBuffer | Uint8Array): Uint8Array;
  /** Decompresses data produced by {@link HeatshrinkModule.compress}. */
  decompress(data: string | ArrayBuffer | Uint8Array): Uint8Array;
}

/** Result object returned by {@link Process.memory}. */
interface MemoryInfo {
  /** Number of free variable blocks. */
  free: number;
  /** Number of variable blocks currently in use. */
  usage: number;
  /** Total variable blocks available to the interpreter. */
  total: number;
  /** Number of blocks used by command history. */
  history: number;
  /** Number of variables freed by the garbage collection pass, if one ran. */
  gc: number;
  /** Time taken for the garbage collection pass, in milliseconds. */
  gctime: number;
  /** Size of one variable block in bytes (typically 10-16). */
  blocksize: number;
  [key: string]: number | undefined;
}

/**
 * Sets a pin's mode. The OS sets the encoder B lines to `'input'` before it
 * watches the A lines.
 */
declare function pinMode(
  pin: Pin,
  mode: 'input' | 'analog' | 'output' | 'opendrain' | 'input_pullup',
): void;

/**
 * Reads a 16-bit value straight from a memory address. On this STM32F4,
 * `peek16(0x1FFF7A22)` is the chip's flash size in KiB (512 or 1024).
 */
declare function peek16(addr: number): number;

/** The Espruino process object. */
interface Process {
  /**
   * Removes every listener for an event. The OS has one on
   * `'uncaughtException'` that logs the error and shows its error box.
   */
  removeAllListeners(event?: string): void;
  /**
   * Returns memory usage statistics.
   *
   * @param gc Pass `true` to force a garbage collection pass first (used
   * after unloading a lazy module to reclaim its code); pass `false` to
   * read usage without triggering GC.
   */
  memory(gc?: boolean): MemoryInfo;
  /** Environment/build information for the firmware. */
  env: Record<string, string | number | undefined>;
  /** Espruino version string. */
  version: string;
}

/** Espruino process information. */
declare const process: Process;

/** Minimal console available on the device (output goes to the REPL). */
interface EspruinoConsole {
  log(...args: PipValue[]): void;
  warn(...args: PipValue[]): void;
  error(...args: PipValue[]): void;
  debug(...args: PipValue[]): void;
}

declare const console: EspruinoConsole;

/**
 * A file handle opened with {@link EspruinoUtils.openFile}, used to stream
 * large assets (e.g. raw background images) from the SD card without
 * loading them fully into RAM.
 */
interface EspruinoFile {
  /**
   * Reads up to `length` bytes from the file. Returns `undefined` when the
   * end of the file has been reached.
   */
  read(length: number): string | Uint8Array | undefined;
  /** Writes data to the file and returns the number of bytes written. */
  write(data: string | ArrayBuffer | Uint8Array): number;
  /** Skips forward the given number of bytes. */
  skip(bytes: number): void;
  /** Seeks to an absolute byte position. */
  seek(position: number): void;
  /** Closes the file handle. Always close streamed files when done. */
  close(): void;
  /** Returns information about the open file. */
  getStats?(): { size: number };
}

/**
 * The Espruino utility namespace: hardware helpers, memory tools, and
 * optimized math/array built-ins.
 */
interface EspruinoUtils {
  /**
   * Clamps a value into the inclusive range [min, max].
   * Preferred over hand-rolled `Math.min(Math.max(...))` chains.
   */
  clip(value: number, min: number, max: number): number;
  /**
   * Defragments interpreter memory to maximize contiguous free space.
   * Call before allocating large buffers or loading big assets.
   */
  defrag(): void;
  /** Forces a garbage collection pass. */
  gc(): void;
  /**
   * Resets the hardware watchdog timer. The OS calls it from its encoder
   * watches.
   */
  kickWatchdog(): void;
  /**
   * Removes every listener for an event on `E`. The OS has one on
   * `'errorFlag'` that shows its error box and reloads on `LOW_MEMORY`.
   */
  removeAllListeners(event?: string): void;
  /**
   * Opens a file on the SD card for streaming.
   *
   * @param path Path on the SD card, e.g. `"USER/MYAPP/title.bin"`.
   * @param mode `"r"` read, `"w"` write, `"a"` append (with `+` variants).
   */
  openFile(
    path: string,
    mode: 'r' | 'w' | 'a' | 'r+' | 'w+' | 'a+',
  ): EspruinoFile;
  /** Optimized sum of all elements of an array or typed array. */
  sum(data: ArrayLike<number> | string): number;
  /** Optimized variance of all elements of an array or typed array. */
  variance(data: ArrayLike<number>, mean?: number): number;
  /**
   * Returns the number of variable blocks used by a value. With `depth > 0`
   * returns a per-property breakdown, useful for finding memory hogs.
   */
  getSizeOf(value: PipValue, depth?: number): number | PipValue[];
  /**
   * Copies data into a single flat (contiguous) string, which is faster to
   * index and can be required by some APIs. Returns `undefined` if there is
   * not enough contiguous memory available.
   */
  toFlatString(
    data: string | ArrayBuffer | Uint8Array | number[],
  ): string | undefined;
  /** Converts data to a plain (possibly flat) string without copying when possible. */
  toString(
    ...data: Array<string | ArrayBuffer | Uint8Array | number[] | number>
  ): string | undefined;
  /**
   * Returns an ArrayBuffer view of the data without copying when possible.
   * Handy for reinterpreting a binary string read from disk.
   */
  toArrayBuffer(data: string | ArrayBuffer | Uint8Array): ArrayBuffer;
  /**
   * Wraps native machine code as a callable function. With `data`, the code
   * is copied into a flat string kept alive by the returned function and
   * `addr` is an offset into it (1 for Thumb code at its start); without,
   * `addr` is an absolute address. `signature` is C-like, e.g.
   * `'int(int,int,int)'`. Bad code crashes or reboots the device.
   */
  nativeCall(
    addr: number,
    signature: string,
    data?: string,
  ): (...args: number[]) => number;
  /**
   * Memory address of a value's data. With `flatAddress`, returns 0 unless
   * the data is one contiguous block (flat string, or a typed array backed
   * by one), which native code can then read or write directly. Flat blocks
   * are never moved by defragmentation.
   */
  getAddressOf(
    value: string | ArrayBuffer | Uint8Array | Uint16Array | Int32Array,
    flatAddress?: boolean,
  ): number;
  /**
   * Converts hue, saturation and brightness (each 0..1) to a colour.
   * `format` 16 returns RGB565, 24 returns 0xRRGGBB.
   */
  HSBtoRGB(hue: number, sat: number, bri: number, format?: number): number;
  /** Returns a Uint8Array view of the data without copying when possible. */
  toUint8Array(data: string | ArrayBuffer | Uint8Array | number[]): Uint8Array;
  /** Converts a value to a JS string, like `JSON.stringify` but for code. */
  toJS(value: PipValue): string;
  /** Returns a hardware random 32-bit integer. */
  hwRand(): number;
  /**
   * Sets interpreter flags (e.g. `{ jitDebug: 1 }` to print generated JIT
   * assembly, or `{ pretokenise: 1 }`).
   */
  setFlags(flags: Record<string, number | boolean>): void;
  /** Returns the current interpreter flags. */
  getFlags(): Record<string, number>;
  /**
   * Reboots the device immediately.
   *
   * Do not call this on the power button. An app's `exit()` only falls back
   * to it when `submenuApps` is missing (AGENTS.md 3.3).
   */
  reboot(): void;
  /** Enters the deepest sleep state available (firmware use only). */
  enableWatchdog(timeout?: number, isAuto?: boolean): void;
  /** CRC32 of the given data. */
  CRC32(data: string | ArrayBuffer | Uint8Array): number;
  /**
   * OS message box. Draws through the OS content buffer, which shares memory
   * with an app's private `G`: do not mix the two (AGENTS.md 3.5).
   */
  showMessage(message: string, title?: string): void;
  /** OS menu. Same shared-memory caveat as {@link EspruinoUtils.showMessage}. */
  showMenu(menu?: Record<string, PipValue>): PipValue;
  /**
   * A view of raw memory as an ArrayBuffer-like value. Apps use it with
   * {@link EspruinoUtils.toArrayBuffer} to put their 400x300 screen buffer in
   * CCM RAM: `E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000))`.
   */
  memoryArea(address: number, length: number): string;
  setUSBHID(options?: { reportDescriptor: string }): void;
  sendUSBHID(report: ArrayLike<number>): boolean;
  stopEventPropagation(): void;
}

/** Espruino utility namespace. */
declare const E: EspruinoUtils;

/**
 * Loads the saved program from flash and restarts the interpreter.
 * Never call this from an app; the OS manages app lifecycles.
 */
declare function load(filename?: string): void;

/**
 * Saves the current interpreter state to flash.
 * Never call this from an app.
 */
declare function save(): void;

/** Reads 8 bits of memory at the given address (firmware/driver use). */
declare function peek8(address: number, count?: number): number | Uint8Array;

/** Writes 8 bits of memory at the given address (firmware/driver use). */
declare function poke8(address: number, value: number | number[]): void;

/** A serial port (USB CDC, hardware UART, etc.). */
interface SerialPort {
  /** Writes a string without a trailing newline. */
  print(text: string): void;
  /** Writes a string followed by a newline. */
  println(text: string): void;
  /** Writes raw bytes or characters. */
  write(...data: Array<string | number | ArrayBuffer | Uint8Array>): void;
  /** Registers a handler for incoming data. */
  on(event: 'data', handler: (data: string) => void): void;
  /** Removes a previously registered data handler. */
  removeListener(event: 'data', handler: (data: string) => void): void;
  /** Removes all listeners for the given event. */
  removeAllListeners(event?: string): void;
  /** Configures the port (baud rate etc.). */
  setup(baudrate?: number, options?: object): void;
  /**
   * Makes this port the JavaScript console (REPL). While a port is the
   * console its incoming bytes are typed into the REPL and its `data`
   * listeners never fire, so an app that wants raw binary from `USB` moves
   * the console elsewhere (e.g. `LoopbackA.setConsole(true)`) and must call
   * `USB.setConsole()` in `unhook()` to give it back.
   *
   * @param force When true, the console stays here even if another device
   *   connects. Omit it when restoring USB so normal auto-switching resumes.
   */
  setConsole(force?: boolean): void;
}

/**
 * The USB CDC serial connection to a host PC. Apps can use it to talk to
 * companion software running on the computer the Pip-Boy is plugged into.
 */
declare const USB: SerialPort;
/**
 * Software loopback serial pair: bytes written to one come out of the other.
 * Mainly useful as somewhere to park the console while an app reads raw
 * binary from {@link USB}.
 */
declare const LoopbackA: SerialPort;
/** The other end of {@link LoopbackA}. */
declare const LoopbackB: SerialPort;

interface Math {
  /**
   * Returns a random integer in the range [0, max - 1].
   *
   * Only exists from Espruino 2v25, so it is optional here and has to be
   * guarded: `Math.randInt ? Math.randInt(n) : Math.floor(Math.random() * n)`.
   */
  randInt?: (max: number) => number;
}

/* ------------------------------------------------------------------ */
/* Pip-Boy 3000 Mk V hardware pins (FW.JS 1.35)                       */
/* ------------------------------------------------------------------ */

/*
 * FW.JS 1.35 defines these. Prefer the `Pip.on` events, and guard a pin
 * with `typeof` (or `global.NAME`) before use, because other firmware
 * versions may not define it. There is no `BTN_TOP`.
 */

/**
 * The left wheel's push switch. Knob events carry no long-press flag: after
 * a press (`dir === 0`), poll `KNOB1_BTN.read()` to tell a hold from a tap.
 */
declare const KNOB1_BTN: Pin;
/** The radio Play button. Has no `Pip.on` event. */
declare const BTN_PLAY: Pin;
/** Radio tune up button. Has no `Pip.on` event. */
declare const BTN_TUNEUP: Pin;
/** Radio tune down button. Has no `Pip.on` event. */
declare const BTN_TUNEDOWN: Pin;
/** The torch button. Prefer `Pip.on('torch', fn)`. */
declare const BTN_TORCH: Pin;
/**
 * The power button (A0). Never watch it; poll `BTN_POWER.read()` from the
 * 50ms screen timer and unhook (AGENTS.md 3.2).
 */
declare const BTN_POWER: Pin;
/** The mode dial (analog, A7). Read by the OS only while its menu is shown. */
declare const MODE_SELECTOR: Pin;
/** Battery voltage sense pin, for `Pip.measurePin(VBAT_MEAS)`. */
declare const VBAT_MEAS: Pin;

/** Espruino lets Uint8Array.set take a binary string from File.read. */
interface Uint8Array {
  set(array: ArrayLike<number> | string, offset?: number): void;
}
