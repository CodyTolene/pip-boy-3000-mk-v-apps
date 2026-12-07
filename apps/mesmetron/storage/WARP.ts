// =============================================================================
//  Name: Mesmetron, "warp" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// A starfield rushing past, stars growing as they get closer.
// Variants: slow, medium, fast (with more stars each time).
(function (M: MesmetronApi): void {
  const G = M.G,
    R = M.rnd;
  const MAX_N = 26,
    CX = 200,
    CY = 160,
    OFF = 257; // distance at which a star has left the screen
  const COUNT = [17, 23, 26],
    MIN = [11, 17, 20]; // never fewer stars than this
  const ang = new Float32Array(MAX_N),
    dist = new Float32Array(MAX_N);
  let variant = 0,
    tick = 0,
    cool = 0,
    quick = 0;

  function star(x: number, y: number, d: number, grow: number): void {
    'ram';
    let ring = (d / 30) | 0;
    if (ring > 9) ring = 9;
    if (!ring) G.fillRect(x - 1 - grow, y - 1 - grow, x + grow, y + grow);
    else G.fillCircle(x, y, ((1 + (ring - 1) / 3) | 0) + grow);
  }

  M.mod = {
    init: function (v: number): void {
      variant = v;
      tick = cool = quick = 0;
      dist.fill(-1);
      for (let i = 0; i < MIN[v]; i++) {
        dist[i] = R(250) + 10;
        ang[i] = R(628) / 100;
      }
    },
    draw: function (): void {
      'ram';
      const step = 6 + variant * 3,
        n = COUNT[variant],
        min = MIN[variant];
      let i: number,
        active = 0;
      for (i = 0; i < n; i++) if (dist[i] >= 0) active++;
      if (active < min) cool = 0;
      if (cool > 0) cool--;
      else
        for (i = 0; i < n; i++) {
          if (dist[i] >= 0) continue;
          dist[i] = 4;
          ang[i] = R(628) / 100;
          // At most one quick follow-up, so stars don't come in waves of 3+
          if (active >= min && quick < 1 && !R(2)) {
            cool = R(2);
            quick++;
          } else {
            cool = active < min ? 0 : R(3) + 2;
            quick = 0;
          }
          break;
        }
      for (i = 0; i < n; i++) {
        const d0 = dist[i];
        if (d0 < 0) continue;
        const cs = Math.cos(ang[i]),
          sn = Math.sin(ang[i]);
        // Erase it a little larger than it was drawn
        if (tick && d0 > 4) {
          G.setColor(0);
          star((CX + cs * d0) | 0, (CY + sn * d0) | 0, d0, 1);
        }
        const d1 = d0 + step * (1 + d0 / 90);
        if (d1 > OFF) {
          dist[i] = -1;
          continue;
        }
        dist[i] = d1;
        G.setColor(3);
        star((CX + cs * d1) | 0, (CY + sn * d1) | 0, d1, 0);
      }
      tick++;
    },
  };
})((Pip as MesmetronPip).MSM!);
