/**
 * Types for the Poker game (`games/poker`, `storage/APP.ts`).
 */

/** A shuffled deck and how much of it is left. */
interface PokerDeck {
  /** The cards, each 0-51. */
  cards: Uint8Array;
  /** How many are left to deal. */
  left: number;
}
