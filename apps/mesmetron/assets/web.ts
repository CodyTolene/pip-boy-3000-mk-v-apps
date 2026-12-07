// @ts-nocheck Legacy JavaScript source; remove this line to type-check it.
// =============================================================================
//  Name: Mesmetron, "web" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// A turning lattice of nodes on pulsing orbits, each linked to another.
// Variants: atomic orbits, twisting helix, starburst.
//
// How a screensaver file works (copy this one to make your own):
//   - The file calls itself with Pip.MSM (named M here). M.G is the 400x320
//     2bpp screen buffer, the whole height of the display (the bezel is
//     ignored, so draw right to the edges). M.rnd(n) gives a whole number
//     from 0 to n - 1.
//   - It sets M.mod = { init(variant), draw() }.
//   - init(v) is called when it starts and whenever the right wheel picks
//     another variant (0, 1 or 2), right after the screen is cleared.
//   - draw() is called every 40ms; the launcher shows the buffer afterwards.
//   - The launcher handles all the controls, sound and clean-up, so a
//     screensaver never adds listeners or timers of its own.
(function (M) {
  const G = M.G,
    R = M.rnd;
  const N = 14,
    CX = 200,
    CY = 160;
  const LINKS = new Int8Array([3, 7, 5]); // which node each node links to
  const ang = new Float32Array(N),
    spd = new Float32Array(N),
    px = new Float32Array(N),
    py = new Float32Array(N);
  let variant = 0,
    tick = 0;

  function links() {
    'ram';
    const k = LINKS[variant];
    for (let i = 0; i < N; i++)
      G.drawLine(
        px[i] | 0,
        py[i] | 0,
        px[(i + k) % N] | 0,
        py[(i + k) % N] | 0,
      );
  }

  M.mod = {
    init: function (v) {
      variant = v;
      tick = 0;
      for (let i = 0; i < N; i++) {
        ang[i] = R(628) / 100;
        spd[i] = ((R(30) + 15) / 1000) * (i % 2 ? 1 : -1);
      }
    },
    draw: function () {
      'ram';
      if (tick) {
        G.setColor(0);
        links();
      }
      const rx = 83 + 108 * Math.abs(Math.sin(tick / 41)),
        ry = 70 + 90 * Math.abs(Math.sin(tick / 53 + 1));
      for (let i = 0; i < N; i++) {
        const a = (ang[i] += spd[i]);
        if (variant === 0) {
          // atomic orbits
          px[i] = CX + rx * Math.cos(a * (1 + (i % 3) * 0.25));
          py[i] = CY + ry * Math.sin(a * (1 + (i % 4) * 0.18));
        } else if (variant === 1) {
          // twisting helix
          px[i] = CX + rx * Math.cos(a);
          py[i] = CY + ry * Math.sin(a * 3);
        } else {
          // starburst
          px[i] = CX + rx * 0.8 * (Math.cos(a) + Math.cos(a * 4) * 0.4);
          py[i] = CY + ry * 0.8 * (Math.sin(a) + Math.sin(a * 4) * 0.4);
        }
      }
      G.setColor(3);
      links();
      tick++;
    },
  };
})(Pip.MSM);
