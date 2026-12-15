/**
 * Types for the CRT Theme Editor app (`apps/crtline`, `storage/APP.ts`).
 */

/** The theme colour as the built-in colour menu stores it in `settings`. */
interface CrtColor {
  r: number;
  g: number;
  b: number;
  scanline?: number;
  overscan?: number;
}

/** The app's own saved choice: style 0-3 and glow 0-2. */
interface CrtChoice {
  s: number;
  g: number;
}

/** Firmware global: writes `settings` to settings.json on the SD card. */
declare function saveSettings(): void;
