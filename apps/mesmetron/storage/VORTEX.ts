// =============================================================================
//  Name: Mesmetron, "vortex" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Rotating rings of polygons, like flying down a tunnel.
// Variants: triangles, squares, pentagons.
//
// NOTE: the erase pass works out last frame's rings from tick - 1, which
// doesn't exactly cancel what was drawn. The trails that leaves behind are
// the look we want. Don't "fix" it.
(function (M: MesmetronApi): void {
  const G = M.G;
  const CX = 200,
    CY = 160,
    K = 0.85; // ring size for the 400x320 screen
  let sides = 3,
    tick = 0;

  function rings(t: number, rot: number): void {
    'ram';
    for (let r = 30; r < 340; r += 55) {
      const rr = (r + 22 * Math.sin(t / 18 + r)) * K,
        pr = rot + r * 0.01;
      for (let i = 0; i < sides; i++) {
        const a0 = pr + (i * 6.283) / sides,
          a1 = pr + ((i + 1) * 6.283) / sides;
        G.drawLine(
          (CX + rr * Math.cos(a0)) | 0,
          (CY + rr * 0.75 * Math.sin(a0)) | 0,
          (CX + rr * Math.cos(a1)) | 0,
          (CY + rr * 0.75 * Math.sin(a1)) | 0,
        );
      }
    }
  }

  M.mod = {
    init: function (v: number): void {
      sides = 3 + v;
      tick = 0;
    },
    draw: function (): void {
      'ram';
      if (tick) {
        G.setColor(0);
        rings(tick - 1, (tick - 1) / 30);
      }
      G.setColor(3);
      rings(tick, tick / 45);
      tick++;
    },
  };
})((Pip as MesmetronPip).MSM!);
