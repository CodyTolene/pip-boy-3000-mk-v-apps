// =============================================================================
//  Name: Mesmetron, "spiral" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// Thick wires spiraling out from the centre, one wave after another.
// Variants:
//   0 - two wires spiraling outward, opposite each other.
//   1 - three wires spiraling outward, 120 degrees apart.
//   2 - two spiraling outward plus two spiraling inward from the edge,
//       wound the other way.
(function (M: MesmetronApi): void {
  const G = M.G;
  const CX = 200,
    CY = 160,
    MAXR = 257, // centre to corner
    REV = 5, // turns per wire
    B = MAXR / (REV * 6.283),
    RSTEP = 1.25, // radius grown per tick
    N = Math.ceil(MAXR / RSTEP),
    MICRO = 2, // ticks grown per frame
    R0 = 25,
    EXTRA = 0.0628,
    CORE = 3, // half-width of the bright band
    EDGE = 3, // width of the black edge around it
    SPAWN_TICK = N - MICRO,
    FLIP = 69; // waves per direction before the winding flips
  // Wire angle offsets for each variant (variant 2's last two grow inward)
  const SLOTS: number[][] = [
    [0, 3.1416],
    [0, 2.0944, 4.1888],
    [0, 3.1416, 0, 3.1416],
  ];
  let mode = 0,
    pass = 0,
    latest: MesmetronWave | undefined,
    gens: MesmetronWave[] = [],
    X = 0,
    Y = 0;

  // Spreads successive waves evenly around the circle (bit-reversed index)
  function bisect(n: number): number {
    let r = 0;
    for (let i = 0; i < 7; i++) {
      r = (r << 1) | (n & 1);
      n >>= 1;
    }
    return (r / 128) * 6.283;
  }

  // Point t ticks along a wire, into X and Y
  function point(
    t: number,
    off: number,
    ch: number,
    phase: number,
    inward: boolean,
  ): void {
    'ram';
    let r = inward ? MAXR - t * RSTEP : t * RSTEP;
    if (r < 0) r = 0;
    const a = ch * (r / B + EXTRA * R0 * (1 - Math.exp(-r / R0))) + off + phase;
    X = CX + r * Math.cos(a);
    Y = CY + r * Math.sin(a);
  }

  // One segment: a solid band with a black edge on both sides
  function stroke(gen: MesmetronWave, s: number): void {
    'ram';
    if (gen.on[s]) {
      const ox = gen.px[s],
        oy = gen.py[s],
        dx = X - ox,
        dy = Y - oy,
        len = Math.sqrt(dx * dx + dy * dy) || 1,
        nx = -dy / len,
        ny = dx / len;
      let o: number;
      G.setColor(3);
      for (o = -CORE; o <= CORE; o++)
        G.drawLine(
          (ox + nx * o) | 0,
          (oy + ny * o) | 0,
          (X + nx * o) | 0,
          (Y + ny * o) | 0,
        );
      G.setColor(0);
      for (o = CORE + 1; o <= CORE + EDGE; o++)
        G.drawLine(
          (ox + nx * o) | 0,
          (oy + ny * o) | 0,
          (X + nx * o) | 0,
          (Y + ny * o) | 0,
        ).drawLine(
          (ox - nx * o) | 0,
          (oy - ny * o) | 0,
          (X - nx * o) | 0,
          (Y - ny * o) | 0,
        );
    }
    gen.px[s] = X;
    gen.py[s] = Y;
    gen.on[s] = 1;
  }

  // Grows one wave by MICRO ticks; false once it has reached full size
  function drawGen(gen: MesmetronWave): boolean {
    'ram';
    const sl = SLOTS[mode];
    for (let i = 0; i < MICRO; i++) {
      const t = gen.tick + i;
      if (t > N) continue;
      for (let s = 0; s < sl.length; s++) {
        const inward = s > 1 && mode === 2;
        point(t, sl[s], inward ? -gen.ch : gen.ch, gen.phase, inward);
        stroke(gen, s);
      }
    }
    gen.tick += MICRO;
    return gen.tick <= N;
  }

  function spawn(): void {
    const n = SLOTS[mode].length;
    latest = {
      tick: 0,
      phase: bisect(mode === 1 ? pass : pass * 2),
      ch: Math.floor(pass / FLIP) % 2 ? -1 : 1,
      on: new Uint8Array(n),
      px: new Float32Array(n),
      py: new Float32Array(n),
    };
    gens.push(latest);
    pass++;
  }

  M.mod = {
    init: function (v: number): void {
      mode = v;
      pass = 0;
      gens = [];
      spawn();
    },
    draw: function (): void {
      'ram';
      if (latest!.tick >= SPAWN_TICK) spawn();
      for (let i = gens.length - 1; i >= 0; i--)
        if (!drawGen(gens[i])) gens.splice(i, 1);
    },
  };
})((Pip as MesmetronPip).MSM!);
