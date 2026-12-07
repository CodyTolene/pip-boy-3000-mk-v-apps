/**
 * Types for the Solitaire game (`games/solitaire`, `storage/APP.ts`).
 */

/** The table layout: card size and the position of every pile, in pixels. */
interface SolitaireLayout {
  CARD_W: number;
  CARD_H: number;
  TAB_X: number;
  TAB_SPACING: number;
  ROW1_Y: number;
  TAB_Y: number;
  /** Lowest a tableau card may reach. */
  TAB_BOTTOM: number;
  /** Face-down card spacing in a column. */
  FD_OFF: number;
  /** Face-up card spacing. */
  FU_OFF: number;
  HINT_Y1: number;
  HINT_Y2: number;
  CX: number;
  /** Added after the literal, like the three below. */
  STOCK_X: number;
  WASTE_X: number;
  FOUND_X: number;
  FOUND_SPACING: number;
}

/** A card back offered on the title screen. */
interface SolitaireDeckOption {
  /** Its name. */
  name: string;
  /** Its file in USER/SOLITAIRE/, or null for a random one. */
  file: string | null;
}

/** A card back image file as stored on the SD card. */
interface SolitaireDeckFile {
  /** Bits per pixel. */
  bpp: number;
  /** Base64 pixel data. */
  buffer: string;
  height: number;
  width: number;
  /** Transparent colour index, or -1 for none. */
  transparent: number;
  /** Grey levels 0-255. */
  palette?: number[];
}

/** The cards the player has picked up. */
interface SolitaireHeld {
  /** The pile they came from. */
  from: number;
  /** How many cards. */
  count: number;
}

/** The card bouncing in the win animation. */
interface SolitaireBouncer {
  /** The card. */
  card: number;
  /** Centre of the card. */
  x: number;
  y: number;
  /** Velocity in pixels per tick. */
  vx: number;
  vy: number;
  /** Bounces off the floor so far. */
  b: number;
}
