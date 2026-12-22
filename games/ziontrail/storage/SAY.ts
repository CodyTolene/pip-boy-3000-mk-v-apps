/**
 * The launcher's messages: 0 "Loading Zion Trail", 1 "Not enough memory"
 * (`o` free blocks, `e` needed), anything else "Could not start" (`o` is the
 * error). The launcher evals this file and calls the function it returns.
 * The file is the one assignment `s = function …;`. `s` is the argument of the
 * Function the code evals the file in, so nothing is left behind. A bare
 * function would be dropped by the minifier, and the eval would return nothing.
 */
declare let s: ZionTrailMessage;
s = function (n: number, o: number | string | undefined, e: number): void {
  (g.reset().clear(),
    g.setColor(3).setFontAlign(0, 0),
    g.setFontMonofonto23 && g.setFontMonofonto23(),
    g.drawString(
      1 == n
        ? 'Not enough memory'
        : n
          ? 'Could not start'
          : 'Loading Zion Trail',
      240,
      110,
    ),
    g.setFontMonofonto16 && g.setFontMonofonto16(),
    g.drawString(
      1 == n
        ? 'Zion Trail needs ' +
            e +
            ' free blocks.\nThe Pip-Boy has ' +
            o +
            ' free now.\nLeft wheel: try anyway (may crash).\nPower button: leave.'
        : n
          ? 'Zion Trail did not load:\n' +
            String(o).slice(0, 38) +
            '\nCopy all its files again.\nPower button: leave.'
          : 'One moment...',
      240,
      190,
    ),
    g.flip());
};
