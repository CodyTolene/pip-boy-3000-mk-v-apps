/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Catalog generator.
 *
 * Builds the production `apps/apps.json` and `games/games.json` from every
 * `metadata.json`. The catalogs are the indexes pip-boy.com reads, so their
 * asset paths are relative to the section folder (`apps/` or `games/`)
 * rather than to each app's own folder, and every script `url` points at the
 * built file instead of its TypeScript source.
 *
 * `metadata.json` is hand-maintained. This script only ever READS it.
 *
 * Invoked from `.scripts/build.ts` after the scripts are emitted.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

import {
  catalogFileName,
  collectFiles,
  normalizePath,
  sectionNames,
  toProductionUrl,
  type SectionName,
} from './paths.ts';

type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * A registration entry, as written by hand in `metadata.json`. The index
 * signature keeps any field the developer adds.
 */
interface Metadata {
  id?: string;
  name?: string;
  icon?: string;
  previews?: string[];
  type?: string;
  readme?: string;
  storage?: JsonValue[];
  storageOptional?: JsonValue[];
  [key: string]: JsonValue | undefined;
}

function joinWebPath(...parts: string[]): string {
  return normalizePath(parts.join('/').replaceAll(/\/+/g, '/'));
}

function isRelativeAssetPath(value: string): boolean {
  return value.length > 0 && !value.startsWith('/') && !/^[a-z]+:/i.test(value);
}

function prefixAssetPath(
  value: string | undefined,
  entryDir: string,
): string | undefined {
  if (value === undefined || !isRelativeAssetPath(value)) {
    return value;
  }

  return joinWebPath(entryDir, value);
}

/**
 * Rewrites a storage list for production: script sources become built files,
 * the repository-only `minify` flag is dropped, and (for a catalog) paths are
 * prefixed with the app's folder. Pass an empty `entryDir` to leave paths
 * relative to the app folder.
 */
export function toProductionStorage(
  storage: JsonValue[] | undefined,
  entryDir: string,
): JsonValue[] | undefined {
  if (!storage) {
    return storage;
  }

  return storage.map((item) => {
    if (!item || Array.isArray(item) || typeof item !== 'object') {
      return item;
    }

    const { minify, ...rest } = item;
    for (const key of ['url', 'previewMp3', 'previewMp4']) {
      const value = rest[key];
      if (typeof value !== 'string') continue;
      const built =
        key === 'url' ? toProductionUrl(value, minify !== false) : value;
      rest[key] = entryDir
        ? (prefixAssetPath(built, entryDir) ?? built)
        : built;
    }
    return rest;
  });
}

async function readEntry(
  filePath: string,
  rootDir: string,
  sectionDir: string,
): Promise<{ entry?: Metadata; problem?: string }> {
  const relativeSource = normalizePath(path.relative(rootDir, filePath));
  const raw = await fs.readFile(filePath, 'utf8');

  let metadata: Metadata;
  try {
    metadata = JSON.parse(raw) as Metadata;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { problem: `${relativeSource}: not valid JSON (${detail})` };
  }

  if (metadata.type !== 'app') {
    return {
      problem:
        `${relativeSource}: "type" is ${JSON.stringify(metadata.type)}, ` +
        'expected "app" (games are marked with the "game" tag)',
    };
  }

  const entryDir = normalizePath(
    path.relative(sectionDir, path.dirname(filePath)),
  );

  return {
    entry: {
      ...metadata,
      icon: prefixAssetPath(metadata.icon, entryDir),
      previews: metadata.previews?.map(
        (preview) => prefixAssetPath(preview, entryDir) ?? preview,
      ),
      readme: prefixAssetPath(metadata.readme, entryDir),
      storage: toProductionStorage(metadata.storage, entryDir),
      storageOptional: toProductionStorage(metadata.storageOptional, entryDir),
    },
  };
}

async function buildCatalog(
  rootDir: string,
  outputRoot: string,
  section: SectionName,
): Promise<number> {
  const sectionDir = path.join(rootDir, section);
  const metadataFiles = await collectFiles(
    sectionDir,
    (name) => name === 'metadata.json',
  );
  const results = await Promise.all(
    metadataFiles.map((filePath) => readEntry(filePath, rootDir, sectionDir)),
  );

  const problems = results
    .map((result) => result.problem)
    .filter((problem): problem is string => problem !== undefined);

  if (problems.length > 0) {
    throw new Error(
      `${problems.length} metadata problem(s). ` +
        'metadata.json is maintained by hand; fix these and run again:\n' +
        problems.map((problem) => `  - ${problem}`).join('\n'),
    );
  }

  const entries = results
    .map((result) => result.entry)
    .filter((entry): entry is Metadata => entry !== undefined);

  entries.sort((a, b) =>
    (a.name ?? a.id ?? '')
      .toLowerCase()
      .localeCompare((b.name ?? b.id ?? '').toLowerCase()),
  );

  const outputSectionDir = path.join(outputRoot, section);
  await fs.mkdir(outputSectionDir, { recursive: true });
  await fs.writeFile(
    path.join(outputSectionDir, catalogFileName(section)),
    `${JSON.stringify(entries, null, 2)}\n`,
    'utf8',
  );

  return entries.length;
}

/**
 * Writes both catalogs into `outputRoot` and returns how many entries each
 * holds. Throws with every problem listed if any `metadata.json` is unusable.
 */
export async function buildCatalogs(
  rootDir: string,
  outputRoot: string,
): Promise<Record<SectionName, number>> {
  const counts = { apps: 0, games: 0 };
  for (const section of sectionNames) {
    counts[section] = await buildCatalog(rootDir, outputRoot, section);
  }
  return counts;
}
