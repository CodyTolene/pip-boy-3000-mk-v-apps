/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * App build pipeline (`npm run build`).
 *
 * For every TypeScript source under `apps/` and `games/`, this script:
 *
 *   1. Strips the type annotations with ts-blank-space. The stripper only
 *      blanks out type syntax, so the emitted JavaScript keeps the exact
 *      statement structure of the source; nothing is transpiled, polyfilled,
 *      or reordered, which matters because the target is an Espruino
 *      interpreter rather than a modern JS engine.
 *   2. Formats the stripped output with the repository Prettier config and
 *      writes it as `.js`.
 *   3. Minifies it with terser (see `build/espruino-minify.ts`) and writes it
 *      as `.min.js`. This is the file that is installed on the device.
 *
 * Everything else in an app's folder (assets, README, ChangeLog, prebuilt
 * `.min.js` modules that have no source) is copied as it is.
 *
 * Generated files are written to `dist/pip-boy-3000-mk-v-apps`. They are
 * release artifacts only and are never committed to the source tree.
 *
 * It then rewrites each copied `metadata.json` so script entries point at the
 * built files, and writes the `apps/apps.json` and `games/games.json`
 * catalogs (see `build/catalog.ts`).
 *
 * What this script does NOT touch: the source `metadata.json`, assets,
 * `README.md`, and `ChangeLog`. Those are yours to write and keep up to date.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import prettier from 'prettier';
import blankSpace from 'ts-blank-space';

import { buildCatalogs, toProductionStorage } from './build/catalog.ts';
import { minifyEspruino } from './build/espruino-minify.ts';
import {
  artifactName,
  catalogFileName,
  collectFiles,
  isScriptSource,
  normalizePath,
  sectionNames,
} from './build/paths.ts';

const rootDir = process.cwd();
const distRoot = path.join(rootDir, 'dist');
const artifactRoot = path.join(distRoot, artifactName);

/**
 * Type-strips and formats a single source, returning the JavaScript that
 * will be written to `dist/`.
 */
async function compileSource(
  tsPath: string,
  source: string,
  prettierOptions: prettier.Options | null,
): Promise<string> {
  const errors: string[] = [];
  // A UTF-8 BOM is valid TypeScript whitespace but is not safe to send to the
  // Espruino lexer. A leading `// @ts-nocheck` line only matters to the type
  // checker, so it is not shipped either.
  const cleaned = source
    .replace(/^\uFEFF/, '')
    .replace(/^\/\/ @ts-nocheck[^\n]*\r?\n/, '');
  const stripped = blankSpace(cleaned, (node) => {
    const { line } = node
      .getSourceFile()
      .getLineAndCharacterOfPosition(node.getStart());
    errors.push(
      `${normalizePath(path.relative(rootDir, tsPath))}:${line + 1}: ` +
        'unsupported TypeScript syntax (only erasable type syntax is allowed)',
    );
  });

  if (errors.length > 0) {
    throw new Error(errors.join('\n'));
  }

  return prettier.format(stripped, {
    ...prettierOptions,
    filepath: tsPath.replace(/\.ts$/i, '.js'),
    parser: 'babel',
  });
}

/** Points the copied metadata at built files instead of sources. */
async function rewriteDistMetadata(artifactSectionDir: string): Promise<void> {
  const metadataFiles = await collectFiles(
    artifactSectionDir,
    (name) => name === 'metadata.json',
  );

  for (const metaPath of metadataFiles) {
    const metadata = JSON.parse(await fs.readFile(metaPath, 'utf8')) as Record<
      string,
      unknown
    >;

    for (const key of ['storage', 'storageOptional'] as const) {
      const list = metadata[key];
      if (Array.isArray(list)) {
        metadata[key] = toProductionStorage(list, '');
      }
    }

    await fs.writeFile(
      metaPath,
      `${JSON.stringify(metadata, null, 2)}\n`,
      'utf8',
    );
  }
}

async function buildSection(
  section: (typeof sectionNames)[number],
  prettierOptions: prettier.Options | null,
): Promise<number> {
  const sectionDir = path.join(rootDir, section);
  const artifactSectionDir = path.join(artifactRoot, section);

  await fs.mkdir(artifactSectionDir, { recursive: true });
  await fs.cp(sectionDir, artifactSectionDir, {
    recursive: true,
    filter: (source) => {
      const name = path.basename(source);

      return (
        !/\.ts$/i.test(name) &&
        name !== '.gitignore' &&
        name !== '.gitattributes' &&
        // A stale catalog from before catalogs were generated into dist/.
        !(
          name === catalogFileName(section) &&
          path.dirname(source) === sectionDir
        )
      );
    },
  });

  const sources = (await collectFiles(sectionDir, isScriptSource)).sort();

  for (const tsPath of sources) {
    const source = await fs.readFile(tsPath, 'utf8');
    const js = await compileSource(tsPath, source, prettierOptions);
    const output = path
      .join(artifactSectionDir, path.relative(sectionDir, tsPath))
      .replace(/\.ts$/i, '');

    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(`${output}.js`, js, 'utf8');
    await fs.writeFile(`${output}.min.js`, await minifyEspruino(js), 'utf8');
  }

  await rewriteDistMetadata(artifactSectionDir);

  return sources.length;
}

async function main(): Promise<void> {
  await fs.rm(distRoot, { recursive: true, force: true });

  const prettierOptions = await prettier.resolveConfig(
    path.join(rootDir, 'prettier.config.cjs'),
  );
  let built = 0;
  for (const section of sectionNames) {
    built += await buildSection(section, prettierOptions);
  }

  const artifact = normalizePath(path.relative(rootDir, artifactRoot));
  process.stdout.write(
    `Built ${built} script${built === 1 ? '' : 's'} (.js + .min.js) in ` +
      `${artifact}.\n`,
  );

  // The catalog step runs second so a metadata problem cannot stop the
  // scripts from building. Its message says which file needs editing.
  const counts = await buildCatalogs(rootDir, artifactRoot);

  process.stdout.write(
    `Wrote ${counts.apps} apps to ${artifact}/apps/apps.json and ` +
      `${counts.games} games to ${artifact}/games/games.json.\n`,
  );
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.message ?? String(error)) : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
