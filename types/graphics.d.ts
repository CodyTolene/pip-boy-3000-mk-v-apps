/**
 * Espruino Graphics library, as used on the Pip-Boy 3000 Mk V.
 *
 * Apps do not draw on the LCD directly. They create a private 400x300 2bpp
 * buffer in CCM RAM, draw into it, and blit it to the 480x320 LCD at (40, 11):
 *
 * ```ts
 * let G: Graphics | undefined = Graphics.createArrayBuffer(400, 300, 2, {
 *   msb: true,
 *   buffer: E.toArrayBuffer(E.memoryArea(0x10000000 + 32768, 30000)),
 * });
 * G.flip = () => Pip.blitImage(G, 40, 11);
 * ```
 *
 * Draw methods are chainable. Colours are indices 0 (black) to 3 (brightest)
 * into the current theme palette. Keep everything at least 8px from every
 * edge of the 400x300 area and out of the rounded corners (AGENTS.md 3.6).
 *
 * The methods AGENTS.md lists as "Unverified" on `G` (`setClipRect`,
 * `setBgColor`, `drawLineAA`, `drawPolyAA`, `imageMetrics`, `stringMetrics`,
 * `drawImage` with rotate/scale) are declared because they are standard
 * Espruino, not because they were tested on a Mk V.
 *
 * @see https://www.espruino.com/Reference#Graphics
 */

/**
 * Image data accepted by {@link Graphics.drawImage}:
 *
 * - A binary string (e.g. from `atob("...")` or a converted image file).
 * - An object with `width`, `height`, `bpp` and pixel `buffer`.
 * - Another Graphics instance (via {@link Graphics.asImage}).
 */
type GraphicsImage =
  string | ArrayBuffer | Uint8Array | Graphics | GraphicsImageObject;

/**
 * The object form of an image.
 *
 * Apps that ship sprites as JSON build one of these after decoding the
 * base64 pixel data.
 */
interface GraphicsImageObject {
  /** Image width in pixels. */
  width: number;
  /** Image height in pixels. */
  height: number;
  /** Bits per pixel (2 for an image that matches the screen buffer). */
  bpp?: number;
  /** Raw pixel data. */
  buffer: ArrayBuffer | Uint8Array | string;
  /** Palette color index treated as transparent. */
  transparent?: number;
  /** Optional palette mapping image values to display colors. */
  palette?: Uint16Array | number[];
}

/** Options for {@link Graphics.drawImage}. */
interface DrawImageOptions {
  /** Rotation around the image center, in radians. */
  rotate?: number;
  /** Scale factor (1 = original size). */
  scale?: number;
  /** Frame index for images that contain multiple frames. */
  frame?: number;
  /** Center the image on x/y instead of using them as the top-left. */
  center?: boolean;
}

/**
 * Built-in font names for {@link Graphics.setFont}.
 *
 * 16 to 120 are the portable set. `Monofonto14` only exists on newer
 * firmware (1.35 has it). There is no Fixedsys font on the Mk V.
 */
type PipBoyFontName =
  | 'Monofonto14'
  | 'Monofonto16'
  | 'Monofonto18'
  | 'Monofonto23'
  | 'Monofonto28'
  | 'Monofonto36'
  | 'Monofonto96'
  | 'Monofonto120';

/**
 * A drawing surface: an app's private `G` buffer, or the LCD itself
 * ({@link g}).
 */
interface Graphics {
  /**
   * Clears the screen (or the clip rect) and resets the cursor position.
   *
   * @param reset Pass `true` to also reset graphics state (color, font,
   * etc.) like {@link Graphics.reset}.
   */
  clear(reset?: boolean | number): Graphics;
  /** Fills the given rectangle with the current background color. */
  clearRect(x1: number, y1: number, x2: number, y2: number): Graphics;
  /**
   * Sets the foreground color index (0-3 on a 2bpp buffer).
   *
   * NOTE: the color persists globally across all subsequent draw calls,
   * even in other functions. Always set the color explicitly before drawing
   * where the color matters.
   */
  setColor(color: number): Graphics;
  /** Sets the foreground color from separate red/green/blue floats 0..1. */
  setColor(red: number, green: number, blue: number): Graphics;
  /**
   * Sets the background color index used by text drawing and
   * {@link Graphics.clearRect}.
   */
  setBgColor(color: number): Graphics;
  /** Sets the background color from separate red/green/blue floats 0..1. */
  setBgColor(red: number, green: number, blue: number): Graphics;
  /** Returns the current foreground color. */
  getColor(): number;
  /** Returns the current background color. */
  getBgColor(): number;
  /**
   * Converts red/green/blue floats (0..1) into a color value for the
   * current bit depth. Used when building custom palettes.
   */
  toColor(red: number, green: number, blue: number): number;
  /**
   * Selects a font by name, e.g. `G.setFont('Monofonto16')`. Equivalent to
   * calling the matching `setFontXxx()` method.
   */
  setFont(name: PipBoyFontName | (string & {}), size?: number): Graphics;
  /**
   * Selects the Monofonto 14px font. Optional because older firmware lacks
   * it: `G.setFontMonofonto14 ? G.setFontMonofonto14() : G.setFontMonofonto16()`.
   */
  setFontMonofonto14?: () => Graphics;
  /** Selects the Monofonto 16px font (8px wide, 19px cell). */
  setFontMonofonto16(): Graphics;
  /** Selects the Monofonto 18px font. */
  setFontMonofonto18(): Graphics;
  /** Selects the Monofonto 23px font. */
  setFontMonofonto23(): Graphics;
  /** Selects the Monofonto 28px font. */
  setFontMonofonto28(): Graphics;
  /** Selects the Monofonto 36px font (upper case only). */
  setFontMonofonto36(): Graphics;
  /** Selects the Monofonto 96px font (digits and `:` only). */
  setFontMonofonto96(): Graphics;
  /** Selects the Monofonto 120px font (digits and `:` only). */
  setFontMonofonto120(): Graphics;
  /** Selects the scalable vector font at the given height. */
  setFontVector(size: number): Graphics;
  /** Returns the name of the current font. */
  getFont(): string;
  /** Returns the height in pixels of the current font. */
  getFontHeight(): number;
  /**
   * Sets text alignment relative to the draw position.
   *
   * @param x Horizontal: -1 left, 0 center, 1 right.
   * @param y Vertical: -1 top, 0 center, 1 bottom.
   * @param rotation Optional rotation: 0 none, 1 = 90deg CW, 2 = 180, 3 = 270.
   */
  setFontAlign(x: number, y: number, rotation?: number): Graphics;
  /**
   * Draws a string at the given position using the current font, color, and
   * alignment.
   *
   * @param solid Pass `true` to also fill the text background with the
   * background color (used for flicker-free redraws over old text).
   */
  drawString(
    text: string | number,
    x: number,
    y: number,
    solid?: boolean,
  ): Graphics;
  /** Measures the rendered width of a string in the current font. */
  stringWidth(text: string | number): number;
  /** Returns `{ width, height }` (and more) for a string in the current font. */
  stringMetrics(text: string | number): {
    width: number;
    height: number;
    etc?: PipValue;
  };
  /**
   * Word-wraps text to fit within `maxWidth` pixels, returning an array of
   * lines. Wrapping is expensive on this hardware: wrap once and cache the
   * result instead of re-wrapping every frame.
   */
  wrapString(text: string, maxWidth: number): string[];
  /** Draws a 1px line between two points. */
  drawLine(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Draws an anti-aliased line between two points. */
  drawLineAA(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Draws a rectangle outline. */
  drawRect(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Draws a rectangle outline from a bounds object. */
  drawRect(rect: { x: number; y: number; w: number; h: number }): Graphics;
  /** Draws a filled rectangle. */
  fillRect(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Draws a filled rectangle from a bounds object. */
  fillRect(rect: { x: number; y: number; w: number; h: number }): Graphics;
  /** Draws a circle outline centered on x, y. */
  drawCircle(x: number, y: number, radius: number): Graphics;
  /** Draws a filled circle centered on x, y. */
  fillCircle(x: number, y: number, radius: number): Graphics;
  /** Draws an ellipse outline within the given bounding box. */
  drawEllipse(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Draws a filled ellipse within the given bounding box. */
  fillEllipse(x1: number, y1: number, x2: number, y2: number): Graphics;
  /**
   * Draws a polygon outline from a flat vertex array `[x1,y1,x2,y2,...]`.
   *
   * @param closed Pass `true` to connect the last vertex back to the first.
   */
  drawPoly(points: ArrayLike<number>, closed?: boolean): Graphics;
  /** Draws an anti-aliased polygon outline. */
  drawPolyAA(points: ArrayLike<number>, closed?: boolean): Graphics;
  /** Draws a filled polygon from a flat vertex array `[x1,y1,x2,y2,...]`. */
  fillPoly(points: ArrayLike<number>, closed?: boolean): Graphics;
  /** Draws a filled anti-aliased polygon. */
  fillPolyAA(points: ArrayLike<number>, closed?: boolean): Graphics;
  /**
   * Draws an image (sprite) with its top-left corner at x, y.
   *
   * Prefer one bitmap draw over many `fillRect` calls when rendering
   * sprites; a single `drawImage` is far cheaper than 10+ primitive calls.
   */
  drawImage(
    image: GraphicsImage,
    x?: number,
    y?: number,
    options?: DrawImageOptions,
  ): Graphics;
  /** Returns `{ width, height }` (and bpp info) for an image. */
  imageMetrics(image: GraphicsImage): {
    width: number;
    height: number;
    bpp?: number;
    frames?: number;
  };
  /** Reads the color index of a single pixel. */
  getPixel(x: number, y: number): number;
  /** Sets a single pixel to the given (or current) color. */
  setPixel(x: number, y: number, color?: number): Graphics;
  /**
   * Restricts all subsequent drawing to the given rectangle. Reset via
   * {@link Graphics.reset} or by setting the clip rect to the full screen.
   */
  setClipRect(x1: number, y1: number, x2: number, y2: number): Graphics;
  /** Scrolls the display contents by the given offset. */
  scroll(xOffset: number, yOffset: number): Graphics;
  /**
   * Returns the bounding rectangle modified since the last call, or
   * `undefined` if nothing changed.
   *
   * @param reset Pass `true` to clear the modified region afterwards.
   */
  getModified(
    reset?: boolean,
  ): { x1: number; y1: number; x2: number; y2: number } | undefined;
  /** Width in pixels (400 for an app buffer, 480 for the LCD). */
  getWidth(): number;
  /** Height in pixels (300 for an app buffer, 320 for the LCD). */
  getHeight(): number;
  /** Number of bits per pixel of this Graphics instance. */
  getBPP(): number;
  /**
   * Resets graphics state (color, font, alignment, clip rect) to defaults.
   * Useful when transitioning between visually unrelated screens.
   */
  reset(): Graphics;
  /**
   * Sends the buffer to the display. On an app's private buffer this is the
   * function the app assigns: `G.flip = () => Pip.blitImage(G, 40, 11);`
   */
  flip: (all?: boolean) => void;
  /**
   * The raw buffer. Apps stream a 30,000-byte full-screen image from the SD
   * card straight into `new Uint8Array(G.buffer)`.
   */
  buffer: ArrayBuffer;
  /** Blends two colours; `amount` 0 gives `a`, 1 gives `b`. */
  blendColor(a: number, b: number, amount: number): number;
  /** Transforms a flat vertex array by a translate/rotate/scale or matrix. */
  transformVertices(
    points: ArrayLike<number>,
    transform:
      { x?: number; y?: number; scale?: number; rotate?: number } | number[],
  ): number[];
  /** The current colour theme (`fg`, `bg`, ...). */
  theme: Record<string, number | boolean>;
  /**
   * Returns this Graphics instance's contents as an image object (or
   * compact string) usable with {@link Graphics.drawImage}.
   */
  asImage(type?: 'object' | 'string'): GraphicsImage;
  /** Returns the bounding box of the drawn content. */
  asBMP?(): string;
  /** Moves the line-drawing cursor without drawing. */
  moveTo(x: number, y: number): Graphics;
  /** Draws a line from the cursor to the given point. */
  lineTo(x: number, y: number): Graphics;
}

/** Static Graphics constructor/utilities. */
interface GraphicsConstructor {
  /**
   * Creates an off-screen Graphics instance backed by an ArrayBuffer.
   *
   * @param options `msb: true` matches the Pip-Boy's native bit ordering.
   * `buffer` places the pixels in existing memory (the CCM area, for an app).
   */
  createArrayBuffer(
    width: number,
    height: number,
    bpp: number,
    options?: {
      zigzag?: boolean;
      vertical_byte?: boolean;
      msb?: boolean;
      interleavex?: boolean;
      buffer?: ArrayBuffer | Uint8Array;
    },
  ): Graphics;
  /** Creates a Graphics instance that calls your function per pixel. */
  createCallback(
    width: number,
    height: number,
    bpp: number,
    callback:
      | ((x: number, y: number, color: number) => void)
      | {
          setPixel: (x: number, y: number, color: number) => void;
          fillRect?: (
            x1: number,
            y1: number,
            x2: number,
            y2: number,
            color: number,
          ) => void;
        },
  ): Graphics;
  /** Creates an image object from a string (see Espruino image format). */
  createImage(str: string): GraphicsImage;
}

/** The Espruino Graphics class. */
declare const Graphics: GraphicsConstructor;

/**
 * The LCD itself (480x320). Apps use it only for `g.clear()` on start and
 * exit; everything else is drawn on a private buffer.
 */
declare const g: Graphics;
