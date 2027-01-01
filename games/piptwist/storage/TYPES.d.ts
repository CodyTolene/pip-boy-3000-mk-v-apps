/** Fixed numbers and file names, set in STATE.ts. */
interface PipTwistConsts {
  VOLUME: string;
  POP_SECS: number;
  SHARE: number;
  CLICK_MS: number;
  LOUD: number;
  SCENE: string;
  MENU: string;
  ACTS: string;
  FONT: string;
  ROOM: number;
  SPARE: number;
  BUF: number;
  PACKED: number;
  PIC: number;
  CARD: number;
  LOGO: string;
  CODE: string;
  TRY: string;
  NOTCHES: number;
  FLY: number;
  FLYERS: number;
  CX: number;
  BX: number;
  BY: number;
  LX: number;
  HOLD: number;
  ROW: number;
  POPS: number;
}

/** The words of the menus, set in MENU.ts. */
interface PipTwistText {
  TITLES: string[];
  MENU: string[];
  MENU_ABOUT: string[];
  OPENS: number[];
  FROM: number[];
  SAVEM: string[];
  SAVE_ABOUT: string[];
  SOUND_ABOUT: string[];
}

/** The cap picture handed to G.drawImage when there is no true color. */
interface PipTwistArt {
  width: number;
  height: number;
  bpp: number;
  transparent: number;
  palette: Uint16Array;
  buffer: string;
}

/** The Pip-Boy's own table of menu pages, as EXIT GAME reads it. */
type PipTwistOsPages = Record<number, { submenu: Record<string, object> }>;

/** A saved game, stored at USER/PIP_TWIST/SAVE.JSON by SAVE GAME. */
interface PipTwistSave {
  /** Caps in the stash. */
  c: number;
  /** How many of each flavor twister are owned. */
  o: number[];
  /** Which upgrades are bought, one bit each (missing in older saves). */
  u: number;
  /** The drink on the bottle, 0 to 5 (missing in older saves). */
  d?: number;
  /** 1.1.0 saves only: caps that were still to be popped. */
  b?: number;
  /** Older saves only: every cap ever earned, which used to open the drinks. */
  e?: number;
}

/** A picture for G.drawImage, 2 bits a pixel. */
interface PipTwistPicture {
  width: number;
  height: number;
  bpp: number;
  palette: Uint16Array;
  buffer: string;
}

/** G.setFontCustom, which the shared types leave out. */
interface PipTwistGraphics extends Graphics {
  setFontCustom(
    bitmap: string,
    firstChar: number,
    width: number,
    height: number,
  ): void;
}

/** A set of drinks: its words and pictures. NUKA.JS and SUNSET.JS each set one. */
interface PipTwistMode {
  ART: string;
  PACK: string;
  PACK_BYTES: number;
  BOTTLE: string;
  CY: number;
  POP: string;
  TWIST: string;
  HELP: string[];
  HELPA: string[];
  BASE: Float32Array;
  ADDS: Float32Array;
  GROW: number;
  PRICE: Float32Array;
  UP: string[];
  UPA: string[];
  UPB: string[];
  UPCOST: Float32Array;
}
