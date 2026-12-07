/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
/**
 * Checks that the minifier keeps what the device depends on: Espruino's
 * `"ram"` / `"jit"` directives, and the names of OS globals.
 */
import assert from 'node:assert/strict';

import { minifyEspruino } from '../build/espruino-minify.ts';

async function main(): Promise<void> {
  const minified = await minifyEspruino(`
    (function () {
      function frame() { 'ram'; return Pip.brightness; }
      function pixels() { "jit"; return 1; }
      Pip.remove = function () { g.clear(); };
      frame();
      pixels();
    })();
  `);

  assert.match(minified, /\{["']ram["']/);
  assert.match(minified, /\{["']jit["']/);
  assert.match(minified, /Pip\.remove=/);
  assert.match(minified, /g\.clear\(\)/);

  process.stdout.write('Validated minifier directives and global names.\n');
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`,
  );
  process.exitCode = 1;
});
