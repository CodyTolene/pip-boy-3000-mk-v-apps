/**
 * Types for AsteroPIPs, an asteroids game
 * (`games/asteropips/storage/ASTEROPIPS.ts`).
 */

/** The player's ship. Empty until gameStart() fills it in. */
interface AsteroPipsShip {
  x: number;
  y: number;
  /** Heading in radians. */
  r: number;
  /** Speed along the heading. */
  v: number;
}

/** One bullet. */
interface AsteroPipsShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One asteroid: a moving body with a radius. */
interface AsteroPipsRock extends AsteroPipsShot {
  rad: number;
  /** Set when a bullet hit it this frame. */
  hit?: boolean;
}
