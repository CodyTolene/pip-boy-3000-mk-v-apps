/**
 * Device APIs used by apps that predate this repo's rules (AGENTS.md 2.6).
 *
 * Everything here exists on the Pip-Boy 3000 Mk V, and is declared so those
 * apps type-check as the JavaScript they have always shipped. Several entries
 * are patterns a new app must not use: the argument-less "stop everything"
 * calls (M19), drawing straight on the LCD `g`, and the OS's own globals. A
 * declaration here is not a recommendation.
 */

// ---------------------------------------------------------------------------
// Timers, watches and listeners
// ---------------------------------------------------------------------------

/**
 * Argument-less form: stops EVERY interval on the device, the OS's included.
 * Used by the bootstraps that strip the OS out of memory; never in new apps.
 */
declare function clearInterval(): void;
/**
 * Argument-less form: stops EVERY timeout on the device, the OS's included.
 * Used by the bootstraps that strip the OS out of memory; never in new apps.
 */
declare function clearTimeout(): void;
/**
 * Argument-less form: removes EVERY watch on the device, the OS's included.
 * Used by the bootstraps that strip the OS out of memory; never in new apps.
 */
declare function clearWatch(): void;

interface PipController {
  /**
   * Argument-less form: removes every listener on every input, the OS's
   * included. Used by the same bootstraps; never in new apps.
   */
  removeAllListeners(): void;
  /** Handle of the FW.JS demo-mode step timer. */
  demoTimeout?: number;
  /** Handle of the FW.JS `Pip.typeText` timer. */
  typeTimer?: number;
}

// ---------------------------------------------------------------------------
// FW.JS globals
// ---------------------------------------------------------------------------

/**
 * FW.JS logger: prints `message` to the console and appends it, with a
 * timestamp, to `LOGS/<file>` on the SD card (default `exceptions.log`).
 */
declare function log(message: string, file?: string): void;

/**
 * FW.JS: index of the submenu page shown in the current mode. The Caravan
 * launcher sets it to the APPS page before it reopens INV > APPS.
 */
declare let sm0: number;

/**
 * FW.JS factory for an empty submenu page: returns the function that shows
 * it. PipTube uses it to add its own tab under DATA.
 */
declare function submenuBlank(name: string): () => void;

/**
 * One entry of the FW.JS `MODEINFO` table: a mode either has submenu pages or
 * draws itself with `fn`. Read by PIP-CO Idle Frameworks and PIP-CO Startup
 * Systems to return to a page.
 */
interface FirmwareModeInfo {
  /** Page name to the function that opens it, in menu order. */
  submenu?: Record<string, () => void>;
  /** Draws a mode that has no pages. */
  fn?: () => void;
}

/**
 * FW.JS radio clip kinds. PIP-CO Idle Frameworks passes `CLIP_TYPE.MUSIC` to
 * {@link radioPlayClip}; the values themselves are the OS's business.
 */
declare const CLIP_TYPE: { MUSIC: PipValue };

/**
 * FW.JS: plays a random radio clip of the given kind and settles when it has
 * finished. PIP-CO Idle Frameworks calls it to keep the radio's music going
 * while a screensaver is up.
 */
declare function radioPlayClip(type: PipValue): Promise<PipValue>;

// ---------------------------------------------------------------------------
// Espruino
// ---------------------------------------------------------------------------

/**
 * `parseInt` of a number: the value is converted to a string first, so the
 * result is the number truncated to an integer. MTG Life Tracker uses it to
 * clamp its counters.
 */
declare function parseInt(value: number, radix?: number): number;

/**
 * Writes the bytes of a binary string to memory, starting at `address`.
 * Caravan's in-game audio uses it to copy a sound clip read from the SD card
 * into a flat `Uint8Array`.
 */
declare function poke8(address: number, value: string): void;

/** The `''` entry of an {@link EspruinoMenu}: the menu's own options. */
interface EspruinoMenuOptions {
  /** Heading drawn above the items. */
  title?: string;
  /** Index of the item highlighted when the menu opens. */
  selected?: number;
}

/** A number item of an {@link EspruinoMenu}, changed with the wheel. */
interface EspruinoMenuNumberItem {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  /** Text shown for a value. */
  format?: (value: number) => string;
  /** Called with the new value each time it changes. */
  onchange?: (value: number) => void;
}

/**
 * A menu for `E.showMenu`: item label to action, with the options under the
 * `''` key. Used by HAMCo LED. `E.showMenu` draws through the OS content
 * buffer, so it cannot be mixed with a private `G` (AGENTS.md S18).
 */
type EspruinoMenu = Record<
  string,
  EspruinoMenuOptions | EspruinoMenuNumberItem | (() => void)
>;

interface EspruinoUtils {
  /** `E.showMenu` with action and number items (HAMCo LED). */
  showMenu(menu: EspruinoMenu): PipValue;
  /**
   * Address of a Graphics buffer's data; 0 when `flatAddress` is truthy and
   * the buffer is not one contiguous block. Custom Radio passes `0` and
   * re-creates its waveform buffer after a defrag when it gets 0 back.
   */
  getAddressOf(value: Graphics, flatAddress: boolean | number): number;
}

// ---------------------------------------------------------------------------
// Graphics
// ---------------------------------------------------------------------------

/**
 * A rectangle passed to `fillRect` / `drawRect` as one object. Espruino
 * documents `{ x, y, x2, y2 }` and `{ x, y, w, h }`; several older apps pass
 * `{ x1, y1, x2, y2 }`, which is typed here as they wrote it.
 */
interface GraphicsRectObject {
  x?: number;
  y?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  w?: number;
  h?: number;
}

interface Graphics {
  /**
   * Sets the foreground colour from a colour value or a CSS-style hex string
   * such as `'#0F0'` or `'#00FF00'` (standard Espruino). Used by apps that
   * draw straight on the LCD (`g`).
   */
  setColor(color: number | string): Graphics;
  /** Blends two colours given as colour values or hex strings. */
  blendColor(a: number | string, b: number | string, amount: number): number;
  /** Outlines a rectangle given as one object. */
  drawRect(rect: GraphicsRectObject): Graphics;
  /** Fills a rectangle given as one object. */
  fillRect(rect: GraphicsRectObject): Graphics;
  /**
   * Selects a custom bitmap font. `width` is one number, or a string holding
   * one width byte per character; `height` may carry flags in its upper bits
   * (`65536` = 2bpp). Used by Stats Display to install its own Monofonto14.
   */
  setFontCustom(
    bitmap: string,
    firstChar: number,
    width: number | string,
    height: number,
  ): Graphics;
}

interface GraphicsConstructor {
  /**
   * The object every Graphics instance inherits from. Stats Display adds
   * `setFontMonofonto14` to it for firmware that lacks the font.
   */
  prototype: Graphics;
}
