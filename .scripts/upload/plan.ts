/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Works out what an upload will write: every device path, the built file that
 * supplies it, and the `.info` registration file.
 *
 * Everything is read from the production artifact under `dist/`, so the bytes
 * sent are the bytes a pip-boy.com install would fetch. In that artifact a
 * script's `url` already points at its built `.min.js` (or `.js`), while
 * `name` is the path on the SD card.
 *
 * The `.info` file is written the way a pip-boy.com install writes it.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';

import { listEntries, sectionNames, type SectionName } from '../build/paths.ts';
import type { RawMetadata, StorageEntry } from '../types.ts';

/** One file to write to the device. */
export interface UploadFile {
  /** The content to send. */
  bytes: Buffer;
  /** Destination on the SD card, without a leading slash. */
  devicePath: string;
  /** Which part of the metadata asked for it. */
  kind: 'storage' | 'optional' | 'info';
  /** Built file the bytes came from, relative to the repository root. */
  source: string;
}

/** An app or game folder: `apps/bookit`, `games/caravan`. */
export interface AppRef {
  folder: string;
  section: SectionName;
}

/** Everything one upload writes, in order. The `.info` file is last. */
export interface UploadPlan {
  /** Every file including the `.info` file. */
  files: UploadFile[];
  /** Metadata `id`. */
  id: string;
  /** The `.info` file's JSON text. */
  infoJson: string;
  /** The `.info` file's device path. */
  infoPath: string;
  /** Metadata `name`. */
  name: string;
  /** Optional entries the metadata lists, whether or not they are included. */
  optionalAvailable: StorageEntry[];
  /** Where the app lives in the repository. */
  ref: AppRef;
}

function stripLeadingSlash(value: string): string {
  return value.replace(/^\/+/, '');
}

/** `apps/bookit` */
export function refLabel(ref: AppRef): string {
  return `${ref.section}/${ref.folder}`;
}

/** Every app and game that has a `metadata.json`, apps first. */
export async function listApps(rootDir: string): Promise<AppRef[]> {
  const refs: AppRef[] = [];
  for (const section of sectionNames) {
    for (const folder of await listEntries(rootDir, section)) {
      refs.push({ folder, section });
    }
  }
  return refs;
}

/** Reads an app's `metadata.json` from the given tree. */
export async function readMetadata(appDir: string): Promise<RawMetadata> {
  const metadataPath = path.join(appDir, 'metadata.json');
  const parsed: unknown = JSON.parse(await fs.readFile(metadataPath, 'utf8'));

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${metadataPath} is not a JSON object.`);
  }

  return parsed as RawMetadata;
}

function entriesOf(
  list: StorageEntry[] | undefined,
  label: string,
  metadataPath: string,
): StorageEntry[] {
  for (const entry of list ?? []) {
    if (typeof entry?.name !== 'string' || !entry.name) {
      throw new Error(`${metadataPath}: a ${label} entry has no "name".`);
    }
    if (typeof entry.url !== 'string' || !entry.url) {
      throw new Error(
        `${metadataPath}: ${label} entry ${entry.name} has no "url".`,
      );
    }
  }

  return list ?? [];
}

/**
 * Builds the upload plan for one app from the production artifact.
 *
 * @param rootDir Repository root.
 * @param artifactRoot `dist/pip-boy-3000-mk-v-apps`.
 * @param ref The app's section and folder.
 * @param includeOptional Whether `storageOptional` files are uploaded too.
 */
export async function createUploadPlan(
  rootDir: string,
  artifactRoot: string,
  ref: AppRef,
  includeOptional: boolean,
): Promise<UploadPlan> {
  const appDir = path.join(artifactRoot, ref.section, ref.folder);
  const metadataPath = path.join(appDir, 'metadata.json');
  const metadata = await readMetadata(appDir);

  if (typeof metadata.id !== 'string' || !metadata.id) {
    throw new Error(`${metadataPath} has no "id".`);
  }

  const id = metadata.id;
  const name = metadata.name ?? id;
  const storage = entriesOf(metadata.storage, 'storage', metadataPath);
  const optionalAvailable = entriesOf(
    metadata.storageOptional,
    'storageOptional',
    metadataPath,
  );
  const files: UploadFile[] = [];

  const add = async (
    entry: StorageEntry,
    kind: UploadFile['kind'],
  ): Promise<void> => {
    const sourcePath = path.join(appDir, entry.url);
    let bytes: Buffer;
    try {
      bytes = await fs.readFile(sourcePath);
    } catch {
      throw new Error(
        `${path.relative(rootDir, sourcePath)} is missing from the build, ` +
          `but ${refLabel(ref)}/metadata.json lists it for ${entry.name}.`,
      );
    }

    files.push({
      bytes,
      devicePath: stripLeadingSlash(entry.name),
      kind,
      source: path.relative(rootDir, sourcePath).replaceAll('\\', '/'),
    });
  };

  for (const entry of storage) {
    await add(entry, 'storage');
  }

  if (includeOptional) {
    for (const entry of optionalAvailable) {
      await add(entry, 'optional');
    }
  }

  // Same shape and key order as a pip-boy.com install: compact JSON, the
  // `.info` file first in `files` so an uninstall removes it too.
  const infoPath = `APPINFO/${id}.info`;
  const infoJson = JSON.stringify({
    files: [infoPath, ...files.map((file) => file.devicePath)].join(','),
    id,
    name,
    tags: metadata.tags ?? '',
    version: metadata.version ?? '0.0.0',
  });

  files.push({
    bytes: Buffer.from(infoJson, 'utf8'),
    devicePath: infoPath,
    kind: 'info',
    source: '(generated)',
  });

  return { files, id, infoJson, infoPath, name, optionalAvailable, ref };
}
