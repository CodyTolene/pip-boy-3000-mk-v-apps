/*
 * Copyright (c) 2026 Cody Tolene
 * Part of Pip-Boy 3000 Mk V Apps (https://github.com/CodyTolene/pip-boy-3000-mk-v-apps).
 * Licensed under the PolyForm Noncommercial License 1.0.0; see LICENSE in the
 * repository root. Noncommercial use only: commercial use of this tooling is
 * reserved to Cody Tolene and Pip-Boy.com.
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 */
import { type MinifyOptions, minify } from 'terser';

/**
 * Terser options for Pip-Boy 3000 Mk V scripts.
 *
 * These are `terser --compress --mangle` plus two changes, applied to every
 * script alike:
 *
 * - `directives: false` keeps Espruino's `"ram"` / `"jit"` directive strings,
 *   which terser would otherwise drop as unknown directives.
 * - `hoist_funs: true` moves every function declaration to the top of its
 *   scope. Espruino does not hoist function declarations: a call above the
 *   line that declares the function is a ReferenceError on the device, even
 *   though the same code runs in Node and in a browser. PipDoom failed this
 *   way on a Pip-Boy (firmware 1.33) when built without it.
 *
 * The output is plain JavaScript text. It is not pretokenised: the Mk V
 * launcher runs an app with `eval(fs.readFile('USER/' + file))`, and plain
 * text is what every firmware version is known to accept there.
 */
const MK_V_MINIFY_OPTIONS: MinifyOptions = {
  compress: { directives: false, hoist_funs: true },
  mangle: true,
};

/** Minifies Espruino JavaScript source for the Pip-Boy 3000 Mk V. */
export async function minifyEspruino(input: string): Promise<string> {
  const result = await minify(input, structuredClone(MK_V_MINIFY_OPTIONS));

  if (!result.code) {
    throw new Error('Unable to minify JavaScript source.');
  }

  return result.code;
}
