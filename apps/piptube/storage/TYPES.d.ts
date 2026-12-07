/**
 * Types for the PipTube app (`apps/piptube`): the legacy bootstrap (`app.ts`)
 * and the player itself (`storage/PIPTUBE.ts`).
 *
 * They are kept here, not in the two sources, so that the JavaScript built
 * from those sources stays identical to what was tested on a device (a
 * comment above an in-file type would be left behind in the output).
 */

/** The three FW.JS timer handles kept on `Pip` that the bootstrap stops. */
type PipTubePipTimerKey = 'demoTimeout' | 'idleTimer' | 'typeTimer';

/** `Pip` seen as a plain property bag, for deleting OS members by name. */
type PipTubePipBag = Record<string, PipValue>;

/** Feature switches of the optional PipUI+ bootloader (`global.ui`). */
interface PipTubePipUiPlus {
  enableRamScan?: boolean;
  enableSpecialTab?: boolean;
  enablePerksTab?: boolean;
}

/** The FW.JS radio driver object (`rd`), as far as the bootstrap reads it. */
interface PipTubeRadio {
  /** Handle of the radio tuning interval, or `null` when not tuning. */
  tuningInterval: number | null;
}

/** A bootstrap function, which the bootstrap unsets once it has run. */
type PipTubeDisposable<T> = T | undefined;

/** The object the PipTube factory function returns. */
interface PipTubeSelf {
  /** Starts the app. */
  run: () => void;
}

/** The part of `APPINFO/piptube.info` the app reads. */
interface PipTubeAppInfo {
  id: string;
  /** Shown as the tab label under DATA. */
  name: string;
  version: string;
  tags: string;
  /** Comma-separated list of the installed files. */
  files: string;
}

/** A screen rectangle given by its corners. */
interface PipTubeArea {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** One row of the file list. */
interface PipTubeEntry {
  /** Parent folder, sub-folder, video, or an entry whose path is too long. */
  type: 'up' | 'folder' | 'file' | 'ptl';
  /** File or folder name (`'BACK'` for the parent entry). */
  name: string;
}

/** The FW.JS `MODEINFO` entry for one mode, as far as PipTube patches it. */
interface PipTubeModeInfo {
  /** Submenu pages by tab label; each value shows that page. */
  submenu?: Record<string, () => void>;
}
