/**
 * Types for the MTG Life Tracker app (`apps/mtgtracker`).
 *
 * They are kept here, not in the source, so that the JavaScript built from
 * it stays identical to what was tested on a device (a comment above an
 * in-file type would be left behind in the output).
 */

/** The object the MTGTracker factory function returns. */
interface MtgTrackerSelf {
  /** Starts the app. */
  run: () => void;
}

/** A screen rectangle given by its corners. */
interface MtgTrackerArea {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Commander damage one player has taken from one opponent. */
interface MtgTrackerDamageSource {
  /** Position in the player's list of sources. */
  index: number;
  /** Name of the player who dealt the damage. */
  fromSource: string;
  /** Damage taken from this source, 0 to 21. */
  amount: number;
}

/** One player in the current game. */
interface MtgTrackerPlayer {
  /** Position in the player list. */
  index: number;
  name: string;
  currentLife: number;
  commanderDamageSources: MtgTrackerDamageSource[];
}

/** The `Player` function: called with `new` to make a player. */
interface MtgTrackerPlayerConstructor {
  (
    this: MtgTrackerPlayer,
    index: number,
    name: string,
    currentLife: number,
  ): void;
  new (index: number, name: string, currentLife: number): MtgTrackerPlayer;
}

/** The `CommanderDamageSource` function: called with `new`. */
interface MtgTrackerDamageSourceConstructor {
  (this: MtgTrackerDamageSource, index: number, sourceName: string): void;
  new (index: number, sourceName: string): MtgTrackerDamageSource;
}

/** The rows of a menu: plain labels, or commander damage sources. */
type MtgTrackerMenuOptions = string[] | MtgTrackerDamageSource[];
