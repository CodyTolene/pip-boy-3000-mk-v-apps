/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Small path helpers shared by the build scripts.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

/** Directories under the repository root that hold apps and games. */
export const sectionNames = ['apps', 'games'] as const;

export type SectionName = (typeof sectionNames)[number];

/** Folder inside `dist/` (and inside the release zip) that holds the build. */
export const artifactName = 'pip-boy-3000-mk-v-apps';

/** A section's generated catalog: `apps/apps.json`, `games/games.json`. */
export function catalogFileName(section: SectionName): string {
  return `${section}.json`;
}

/** Converts Windows separators to forward slashes. */
export function normalizePath(value: string): string {
  return value.replaceAll('\\', '/');
}

/** True for a TypeScript source the build compiles (not a `.d.ts`). */
export function isScriptSource(name: string): boolean {
  return /\.ts$/i.test(name) && !/\.d\.ts$/i.test(name);
}

/**
 * Maps a metadata `url` to the file that ships in the production build.
 * A `.ts` source becomes its `.min.js` build, or the readable `.js` build
 * when the entry sets `"minify": false`. Other files are left alone.
 */
export function toProductionUrl(url: string, minify: boolean): string {
  if (!isScriptSource(url)) return url;
  return url.replace(/\.ts$/i, minify ? '.min.js' : '.js');
}

/**
 * Walks a directory tree, returning every file whose name passes the filter.
 */
export async function collectFiles(
  dir: string,
  matches: (name: string) => boolean,
): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const found: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      found.push(...(await collectFiles(fullPath, matches)));
    } else if (entry.isFile() && matches(entry.name)) {
      found.push(fullPath);
    }
  }

  return found;
}

/** Folder names in a section that have a `metadata.json`, sorted. */
export async function listEntries(
  rootDir: string,
  section: SectionName,
): Promise<string[]> {
  const sectionDir = path.join(rootDir, section);
  const entries = await fs
    .readdir(sectionDir, { withFileTypes: true })
    .catch(() => []);
  const names: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    try {
      await fs.access(path.join(sectionDir, entry.name, 'metadata.json'));
      names.push(entry.name);
    } catch {
      // No metadata.json: not registered yet.
    }
  }

  return names.sort((a, b) => a.localeCompare(b));
}
