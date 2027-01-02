/** Saved, non-security prop preferences for HAMCo Lock. */
interface HamcoLockConfig {
  pin: string;
  faction: number;
  mode?: HamcoLockMode;
}
/** The screens owned by this app while it is open. */
type HamcoLockScreen =
  | 'create'
  | 'confirm'
  | 'login'
  | 'settings'
  | 'faction'
  | 'granted'
  | 'video'
  | 'mode';

/** Optional prop-screen activation modes, never OS security. */
type HamcoLockMode = 'off' | 'startup' | 'wake' | 'both';
/** The small RAM-only service can be removed by the app. */
interface HamcoLockAutoService {
  stop: () => void;
}
/** The installed service module factory returns whether it could arm safely. */
type HamcoLockAutoFactory = (startup: boolean, mode?: HamcoLockMode) => boolean;
