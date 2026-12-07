/**
 * Types for Asteroid, an asteroids game (`games/asteroid/storage/APP.ts`).
 */

/** The player's ship. Empty until gameStart() fills it in. */
interface AsteroidShip {
  x: number;
  y: number;
  /** Heading in radians. */
  r: number;
  /** Speed along the heading. */
  v: number;
}

/** One bullet. */
interface AsteroidShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** One asteroid: a moving body with a radius. */
interface AsteroidRock extends AsteroidShot {
  rad: number;
  /** Set when a bullet hit it this frame. */
  hit?: boolean;
}
