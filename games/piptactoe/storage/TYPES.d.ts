/**
 * Types for the Pip-Tac-Toe game (`games/piptactoe`, `storage/APP.ts`).
 */

/** How a finished game ended: the winning mark, or a draw. */
type PipTacToeResult = 'X' | 'O' | 'Draw';

/** A board cell: column x, row y. */
interface PipTacToeMove {
  x: number;
  y: number;
}
