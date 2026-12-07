/**
 * Types for Fanorona, the Malagasy board game
 * (`games/fanorona/storage/APP.ts`).
 *
 * The board is 5 rows by 9 columns, stored flat and indexed `r * 9 + c`.
 */

/** Which screen is up, or whose turn it is. */
type FanoronaGameState = 'title' | 'p1' | 'p2' | 'ai' | 'over';

/** How a finished game ended. */
type FanoronaWinner = 'p1' | 'p2' | 'ai' | 'draw';

/** Opponent: the CPU or a second player. */
type FanoronaGameMode = 'cpu' | '2p';

/** A board point. */
interface FanoronaCell {
  /** Row 0-4. */
  row: number;
  /** Column 0-8. */
  col: number;
}

/** One move of a piece, with what it captures. */
interface FanoronaMove {
  /** Row the piece moves from. */
  fr: number;
  /** Column it moves from. */
  fc: number;
  /** Row it moves to. */
  tr: number;
  /** Column it moves to. */
  tc: number;
  /** Row step of the move. */
  dr: number;
  /** Column step of the move. */
  dc: number;
  /** Board cells (r * 9 + c) the move captures. */
  caps: number[];
}
