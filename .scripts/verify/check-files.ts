/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Checks the production build under `dist/`: every file a metadata.json or
 * catalog names exists with that exact casing, ids are unique, the catalogs
 * list every app, and no built script is empty or starts with a UTF-8 BOM.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

import {
  artifactName,
  catalogFileName,
  listEntries,
  normalizePath,
  sectionNames,
} from '../build/paths.ts';
import type { EntryCheck, RawMetadata } from '../types.ts';

const rootDir = path.join(process.cwd(), 'dist', artifactName);

function referencedPaths(metadata: RawMetadata): string[] {
  const paths = [metadata.icon, metadata.readme, ...(metadata.previews ?? [])];

  for (const entry of [
    ...(metadata.storage ?? []),
    ...(metadata.storageOptional ?? []),
  ]) {
    paths.push(entry.url, entry.previewMp3, entry.previewMp4);
  }
  return paths.filter((value) => typeof value === 'string');
}

async function existsExact(
  baseDir: string,
  relativePath: string,
): Promise<boolean> {
  const segments = relativePath.split(/[/\\]/).filter((s) => s.length > 0);
  let currentDir = baseDir;

  for (const segment of segments) {
    const entries = await fs.readdir(currentDir).catch(() => undefined);
    if (!entries?.includes(segment)) return false;
    currentDir = path.join(currentDir, segment);
  }

  return segments.length > 0;
}

async function checkPaths(
  metadata: RawMetadata,
  baseDir: string,
  source: string,
): Promise<EntryCheck> {
  const missing: string[] = [];
  for (const relativePath of referencedPaths(metadata)) {
    if (!(await existsExact(baseDir, relativePath))) {
      missing.push(`${source}: ${relativePath}`);
    }
    if (/\.ts$/i.test(relativePath)) {
      missing.push(`${source}: ${relativePath} (TypeScript source in dist)`);
    }
  }
  for (const entry of [
    ...(metadata.storage ?? []),
    ...(metadata.storageOptional ?? []),
  ]) {
    if ('minify' in entry) {
      missing.push(`${source}: "minify" was not removed from ${entry.name}`);
    }
  }
  return { id: metadata.id, missing, source };
}

async function main(): Promise<void> {
  const results: EntryCheck[] = [];
  const problems: string[] = [];

  for (const section of sectionNames) {
    const sectionDir = path.join(rootDir, section);
    const folders = await listEntries(rootDir, section);

    for (const folder of folders) {
      const metadataFile = path.join(sectionDir, folder, 'metadata.json');
      const metadata: RawMetadata = JSON.parse(
        await fs.readFile(metadataFile, 'utf8'),
      );
      results.push(
        await checkPaths(
          metadata,
          path.dirname(metadataFile),
          normalizePath(path.relative(rootDir, metadataFile)),
        ),
      );
    }

    const catalogName = `${section}/${catalogFileName(section)}`;
    const catalog: RawMetadata[] = JSON.parse(
      await fs.readFile(path.join(rootDir, catalogName), 'utf8'),
    );
    if (catalog.length !== folders.length) {
      problems.push(
        `${catalogName} lists ${catalog.length} entries for ` +
          `${folders.length} folders`,
      );
    }
    for (const entry of catalog) {
      const check = await checkPaths(entry, sectionDir, catalogName);
      problems.push(...check.missing.map((item) => `Missing file: ${item}`));
    }
  }

  const sourcesById = new Map<string, string[]>();
  for (const { id, source } of results) {
    if (id === undefined) continue;
    const key = id.toLowerCase();
    sourcesById.set(key, [...(sourcesById.get(key) ?? []), source]);
  }
  for (const [id, sources] of sourcesById) {
    if (sources.length > 1) {
      problems.push(`Duplicate id: ${id} (${sources.sort().join(', ')})`);
    }
  }
  for (const result of results) {
    problems.push(...result.missing.map((item) => `Missing file: ${item}`));
  }

  const scripts = (
    await fs.readdir(rootDir, { recursive: true, withFileTypes: true })
  ).filter((entry) => entry.isFile() && /\.js$/i.test(entry.name));
  for (const entry of scripts) {
    const filePath = path.join(entry.parentPath, entry.name);
    const source = await fs.readFile(filePath, 'utf8');
    if (source.charCodeAt(0) === 0xfeff || source.trim().length === 0) {
      problems.push(
        `Empty script or UTF-8 BOM: ${normalizePath(path.relative(rootDir, filePath))}`,
      );
    }
  }

  for (const problem of problems.sort()) {
    process.stderr.write(`${problem}\n`);
  }
  process.stdout.write(
    `Checked ${results.length} apps and games and ${scripts.length} ` +
      `scripts in dist: ${problems.length} problem` +
      `${problems.length === 1 ? '' : 's'}.\n`,
  );

  if (problems.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
