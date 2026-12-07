/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Source layout checks for `apps/` and `games/`.
 *
 * Fails on anything that would make the build ship the wrong files:
 * JavaScript committed instead of a TypeScript source, a metadata path that
 * does not exist with that exact casing, a script that is never installed,
 * or two apps that write the same file on the SD card.
 *
 * Icon size and transparency are reported as warnings only, because apps
 * that predate this check do not all follow the 120x120 convention.
 */
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { PNG } from 'pngjs';

import {
  catalogFileName,
  collectFiles,
  isScriptSource,
  listEntries,
  normalizePath,
  sectionNames,
} from '../build/paths.ts';
import type { RawMetadata, StorageEntry } from '../types.ts';

const rootDir = process.cwd();
const problems: string[] = [];
const warnings: string[] = [];

/**
 * The only entries allowed in an app or game folder. `storage/` holds the
 * required files, the icon and the app's types; `optional/` holds the
 * `storageOptional` files; `previews/` holds preview media.
 */
const ROOT_ENTRIES = new Set([
  'ChangeLog',
  'LICENSE',
  'metadata.json',
  'optional',
  'previews',
  'README.md',
  'storage',
]);

/** `NAME.ext`: an upper-case stem, then lower-case extensions. */
function hasRepoFileName(name: string): boolean {
  const dot = name.indexOf('.');
  const stem = dot < 0 ? name : name.slice(0, dot);
  const extension = dot < 0 ? '' : name.slice(dot);
  return (
    stem.length > 0 &&
    stem === stem.toUpperCase() &&
    extension === extension.toLowerCase()
  );
}

/** True for `<folder>/<file>` with no further nesting. */
function isDirectlyUnder(folder: string, value: string): boolean {
  const segments = value.split('/');
  return segments.length === 2 && segments[0] === folder;
}

function relative(filePath: string): string {
  return normalizePath(path.relative(rootDir, filePath));
}

async function existsExact(
  baseDir: string,
  relativePath: string,
): Promise<boolean> {
  const segments = relativePath.split('/').filter(Boolean);
  let current = baseDir;

  for (const segment of segments) {
    const entries = await fs.readdir(current).catch(() => undefined);
    if (!entries?.includes(segment)) return false;
    current = path.join(current, segment);
  }

  return segments.length > 0;
}

/** Paths as Git records them, whose casing can differ from disk on Windows. */
function trackedFiles(): Set<string> | undefined {
  try {
    return new Set(
      execFileSync('git', ['ls-files', '-z', '--', ...sectionNames], {
        cwd: rootDir,
        encoding: 'utf8',
      })
        .split('\0')
        .filter(Boolean),
    );
  } catch {
    return undefined;
  }
}

function entriesOf(value: unknown): StorageEntry[] {
  return Array.isArray(value)
    ? value.filter(
        (entry): entry is StorageEntry =>
          typeof entry === 'object' && entry !== null,
      )
    : [];
}

async function checkIcon(appDir: string, icon: string): Promise<void> {
  const iconPath = path.join(appDir, icon);
  if (path.extname(icon).toLowerCase() !== '.png') {
    problems.push(`${relative(iconPath)}: icon must be a PNG`);
    return;
  }

  let png: PNG;
  try {
    png = PNG.sync.read(await fs.readFile(iconPath));
  } catch {
    problems.push(`${relative(iconPath)}: invalid PNG icon`);
    return;
  }

  if (png.width !== 120 || png.height !== 120) {
    warnings.push(
      `${relative(iconPath)}: icon is ${png.width}x${png.height}; ` +
        'new icons should be 120x120',
    );
  }
  let transparent = false;
  for (let index = 3; index < png.data.length; index += 4) {
    if (png.data[index] < 255) {
      transparent = true;
      break;
    }
  }
  if (!transparent) {
    warnings.push(`${relative(iconPath)}: icon has no transparency`);
  }
}

async function checkApp(
  appDir: string,
  tracked: Set<string> | undefined,
  devicePaths: Map<string, string>,
  ids: Map<string, string>,
): Promise<void> {
  const metadataPath = path.join(appDir, 'metadata.json');
  const label = relative(metadataPath);
  let metadata: RawMetadata;
  try {
    metadata = JSON.parse(await fs.readFile(metadataPath, 'utf8'));
  } catch {
    problems.push(`${label}: not valid JSON`);
    return;
  }

  if (typeof metadata.id === 'string') {
    const key = metadata.id.toLowerCase();
    const other = ids.get(key);
    if (other) problems.push(`${label}: id "${metadata.id}" is also ${other}`);
    else ids.set(key, label);
  }

  const storage = entriesOf(metadata.storage);
  const optional = entriesOf(metadata.storageOptional);
  const first = storage[0]?.name;
  if (typeof first !== 'string' || !/^USER\/[^/]+\.js$/.test(first)) {
    problems.push(
      `${label}: the first storage entry must be the app itself, ` +
        `USER/<id>.js (found ${String(first)})`,
    );
  }

  const referenced = new Set<string>();
  const check = async (
    value: unknown,
    what: string,
    folder?: string,
  ): Promise<void> => {
    if (typeof value !== 'string') return;
    referenced.add(value);
    if (folder && !isDirectlyUnder(folder, value)) {
      problems.push(
        `${label}: ${what} must be a file directly under ${folder}/: ${value}`,
      );
    }
    if (!(await existsExact(appDir, value))) {
      problems.push(`${label}: ${what} does not exist exactly: ${value}`);
    }
  };

  for (const [index, entry] of [...storage, ...optional].entries()) {
    await check(
      entry.url,
      'url',
      index < storage.length ? 'storage' : 'optional',
    );
    await check(entry.previewMp3, 'previewMp3', 'previews');
    await check(entry.previewMp4, 'previewMp4', 'previews');

    if (typeof entry.url === 'string') {
      if (/\.d\.ts$/i.test(entry.url)) {
        problems.push(
          `${label}: a .d.ts file cannot be installed: ${entry.url}`,
        );
      } else if (/\.js$/i.test(entry.url)) {
        problems.push(
          `${label}: url must be the .ts source, not JavaScript: ${entry.url}`,
        );
      }
    }

    if (typeof entry.name === 'string') {
      const key = entry.name.toLowerCase();
      const other = devicePaths.get(key);
      if (other && other !== label) {
        problems.push(`${label}: ${entry.name} is also installed by ${other}`);
      } else if (other) {
        problems.push(`${label}: ${entry.name} is listed twice`);
      } else {
        devicePaths.set(key, label);
      }
      if (
        index > 0 &&
        /^USER\/[^/]+\.js$/i.test(entry.name) &&
        index < storage.length
      ) {
        problems.push(
          `${label}: ${entry.name} would be listed as a second app in ` +
            'INV > APPS; put modules in USER/<APP_ID>/',
        );
      }
    }
  }

  for (const preview of metadata.previews ?? []) {
    await check(preview, 'preview', 'previews');
  }
  await check(metadata.readme, 'readme');

  if (typeof metadata.icon === 'string') {
    if (!isDirectlyUnder('storage', metadata.icon)) {
      problems.push(
        `${label}: icon must be a file directly under storage/: ` +
          metadata.icon,
      );
    }
    if (await existsExact(appDir, metadata.icon)) {
      await checkIcon(appDir, metadata.icon);
    } else {
      problems.push(`${label}: icon does not exist exactly: ${metadata.icon}`);
    }
  }

  for (const entry of await fs.readdir(appDir)) {
    if (!ROOT_ENTRIES.has(entry)) {
      problems.push(
        `${relative(path.join(appDir, entry))}: only ` +
          `${[...ROOT_ENTRIES].join(', ')} belong in an app folder; move ` +
          'this into storage/, optional/ or previews/',
      );
    }
  }

  const files = await collectFiles(appDir, () => true);
  for (const file of files) {
    const inApp = normalizePath(path.relative(appDir, file));
    const repoPath = relative(file);
    const segments = inApp.split('/');

    if (segments.length > 2) {
      problems.push(
        `${repoPath}: files sit directly under storage/, optional/ or ` +
          'previews/, with no subfolders',
      );
    } else if (segments.length === 2 && !hasRepoFileName(segments[1])) {
      problems.push(
        `${repoPath}: use an upper-case name and a lower-case extension ` +
          '(APP.ts, TITLE.bin); the path on the SD card is set by "name" ' +
          'in metadata.json',
      );
    }

    if (/\.js$/i.test(file)) {
      problems.push(
        `${repoPath}: JavaScript is not allowed here; every script is a ` +
          '.ts source and the build makes the .js and .min.js from it',
      );
    }

    if (isScriptSource(file) && !referenced.has(inApp)) {
      problems.push(
        `${repoPath}: script is not installed by any storage entry in ` +
          'metadata.json',
      );
    }

    if (tracked && tracked.size > 0 && !tracked.has(repoPath)) {
      const lower = repoPath.toLowerCase();
      const cased = [...tracked].find((item) => item.toLowerCase() === lower);
      if (cased) {
        problems.push(
          `${repoPath}: Git records this file as ${cased}; fix the casing ` +
            'with a two-step git mv',
        );
      }
    }
  }
}

async function main(): Promise<void> {
  const tracked = trackedFiles();
  const devicePaths = new Map<string, string>();
  const ids = new Map<string, string>();
  let count = 0;

  for (const section of sectionNames) {
    const sectionDir = path.join(rootDir, section);
    const catalog = path.join(sectionDir, catalogFileName(section));
    if (await fs.stat(catalog).catch(() => undefined)) {
      problems.push(
        `${relative(catalog)}: catalogs are generated into dist/ and must ` +
          'not be committed',
      );
    }

    const dirs = (await fs.readdir(sectionDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    const registered = new Set(await listEntries(rootDir, section));
    for (const dir of dirs) {
      if (!registered.has(dir)) {
        problems.push(`${section}/${dir}: no metadata.json`);
        continue;
      }
      count += 1;
      await checkApp(path.join(sectionDir, dir), tracked, devicePaths, ids);
    }
  }

  for (const warning of warnings.sort()) {
    process.stdout.write(`Warning: ${warning}\n`);
  }

  if (problems.length > 0) {
    process.stderr.write(
      `Layout validation failed:\n${problems
        .sort()
        .map((problem) => `  - ${problem}`)
        .join('\n')}\n`,
    );
    process.exitCode = 1;
    return;
  }

  process.stdout.write(`Validated the layout of ${count} apps and games.\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? error.stack : String(error)}\n`,
  );
  process.exitCode = 1;
});
