/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
// Shape of an app's or game's metadata.json.
// Mirrors metadata.schema.json, which is what actually validates.
export interface Metadata {
  id: string;
  name: string;
  author: string;
  version: string;
  description: string;
  icon: string;
  previews?: string[];
  tags?: string;
  type: string;
  readme: string;
  custom?: string;
  storage: StorageEntry[];
  storageOptional?: StorageEntry[];
}

// A metadata.json exactly as it comes off disk. It is hand-written and may not
// have been validated yet, so every field has to be treated as possibly
// missing. Use Metadata for values already known to be well formed.
export type RawMetadata = Partial<Metadata>;

export interface StorageEntry {
  /** On-device destination path (e.g. USER/myapp.js). */
  name: string;
  /**
   * Path relative to the app folder. In the repository a script entry points
   * at its `.ts` source; in `dist/` it points at the built `.min.js` / `.js`.
   */
  url: string;
  /** Shown in the optional file picker. */
  label?: string;
  sizeKB?: number;
  previewMp3?: string;
  previewMp4?: string;
  /**
   * Repository only. `false` installs the readable `.js` build of a `.ts`
   * source instead of the `.min.js`. Removed from the production build.
   */
  minify?: boolean;
}

export interface EntryCheck {
  id: string | undefined;
  missing: string[];
  source: string;
}
