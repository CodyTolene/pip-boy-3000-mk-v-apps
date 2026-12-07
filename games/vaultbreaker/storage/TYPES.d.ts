/**
 * Types for the Vault Breaker game (`games/vaultbreaker`,
 * `storage/VAULTBREAKER.ts`).
 */

/** One brick on the board. */
interface VaultBreakerBrick {
  /** Left edge on the LCD. */
  x: number;
  /** Top edge on the LCD. */
  y: number;
  /** Hits taken so far; the brick is removed at 4. */
  hits: number;
}
