/**
 * Types for Stats Display (`app.ts`), which shows the PERKS, SKILLS and
 * SPECIAL lists from entry files on the SD card.
 */

/** One PERKS / SKILLS / SPECIAL entry file, as stored on the SD card. */
interface StatsDisplayFile {
  /** Title shown in the list. */
  t: string;
  /** Points (SKILLS and SPECIAL entries only). */
  p: number;
  /** Heatshrink-compressed, base64-encoded 1bpp image. */
  i: string;
  /** Image width in pixels. */
  x: number;
  /** Image height in pixels. */
  y: number;
  /** Description drawn under the list. */
  d: string;
}

/** One entry of the page of the list that is on screen. */
interface StatsDisplayRow {
  /** Title. */
  t: string;
  /** File name in the list's folder. */
  fn: string;
  /** Position in the whole list. */
  en: number;
  /** Points; absent on the PERKS screen. */
  p?: number;
}

/** One perk on the perk selection screen. */
interface StatsDisplayPerk {
  /** File name in PERKS/ALL. */
  fn: string;
  /** Title. */
  t: string;
}

/**
 * What the app reads from `fs.statSync`. Espruino reports a directory as
 * `dir`, so `isDirectory` is never set and no entry is filtered by it.
 */
interface StatsDisplayStat {
  isDirectory?: boolean;
  /** True for a directory. */
  dir: boolean;
}
