// =============================================================================
//  Name: Mesmetron, "bouncer" screensaver
//  Author: @Theeohn
//  License: AGPL-3.0-or-later
// =============================================================================

// One thing bouncing off all four screen edges.
// Variants: 0 = clock, 1 = RobCo logo, 2 = a roach that faces where it goes.
(function (M: MesmetronApi): void {
  const G = M.G,
    R = M.rnd;
  const FILES = ['', 'rc.json', 'roach.json'];
  const ROT = { rotate: 0 };
  let variant = 0,
    tick = 0,
    cx = 0,
    cy = 0,
    vx = 0,
    vy = 0,
    sprite: GraphicsImageObject | undefined,
    sw = 0,
    sh = 0,
    hw = 0,
    hh = 0,
    clock = '',
    clockTick = 0;

  function loadSprite(name: string): GraphicsImageObject {
    const d = JSON.parse(
      require('fs').readFileSync(M.path + name),
    ) as MesmetronSpriteFile;
    sw = d.width;
    sh = d.height;
    const im: GraphicsImageObject = {
      width: d.width,
      height: d.height,
      bpp: d.bpp,
      buffer: E.toArrayBuffer(atob(d.buffer)),
    };
    if (d.transparent >= 0) im.transparent = d.transparent;
    return im;
  }

  // HH:MM, 12 or 24 hour to match the Pip-Boy's clock setting
  function time(): string {
    const d = new Date();
    let h = d.getHours();
    if (settings.clock12hr) h = h % 12 || 12;
    const m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function setClock(): void {
    clock = time();
    sw = G.setFontMonofonto36().stringWidth(clock);
    sh = 36;
    hw = sw / 2;
    hh = sh / 2;
  }

  function setup(v: number): void {
    variant = v;
    tick = clockTick = 0;
    sprite = undefined;
    // A random heading that isn't within 5 degrees of straight or diagonal
    let deg: number, m: number;
    do {
      deg = R(360);
      m = deg % 90;
    } while (m <= 5 || m >= 85 || (m >= 40 && m <= 50));
    const a = deg * 0.017453292519943295;
    vx = 2.76 * Math.cos(a);
    vy = 2.76 * Math.sin(a);
    if (!v) setClock();
    else {
      sprite = loadSprite(FILES[v]);
      // A turning sprite needs its half-diagonal cleared
      if (v === 2) hw = hh = Math.ceil(Math.sqrt(sw * sw + sh * sh) / 2);
      else {
        hw = sw / 2;
        hh = sh / 2;
      }
    }
    // Start somewhere random, 40px or more from the edges
    const minX = Math.max(40, sw / 2) | 0,
      maxX = Math.min(360, 400 - sw / 2) | 0,
      minY = Math.max(40, sh / 2) | 0,
      maxY = Math.min(280, 320 - sh / 2) | 0;
    cx = minX + R(maxX - minX + 1);
    cy = minY + R(maxY - minY + 1);
  }

  M.mod = {
    init: setup,
    draw: function (): void {
      'ram';
      if (tick)
        G.clearRect((cx - hw) | 0, (cy - hh) | 0, (cx + hw) | 0, (cy + hh) | 0);
      cx += vx;
      cy += vy;
      let b = 0;
      if (cx < sw / 2 || cx > 400 - sw / 2) {
        vx = -vx;
        b = 1;
      }
      if (cy < sh / 2 || cy > 320 - sh / 2) {
        vy = -vy;
        b = 1;
      }
      if (b) {
        // Turn up to 10 degrees either way on each bounce
        const r = (R(21) - 10) * 0.017453292519943295,
          c = Math.cos(r),
          s = Math.sin(r),
          ox = vx;
        vx = ox * c - vy * s;
        vy = ox * s + vy * c;
      }
      cx = E.clip(cx, sw / 2, 400 - sw / 2);
      cy = E.clip(cy, sh / 2, 320 - sh / 2);
      G.setColor(3);
      if (!variant) {
        if (++clockTick >= 25) {
          clockTick = 0;
          setClock();
        }
        G.setFontMonofonto36()
          .setFontAlign(0, 0)
          .drawString(clock, cx | 0, cy | 0);
      } else if (variant === 2) {
        // Head (top of the image) points the way it's going
        ROT.rotate = Math.atan2(vy, vx) + 1.5707963267948966;
        G.drawImage(sprite!, cx | 0, cy | 0, ROT);
      } else G.drawImage(sprite!, (cx - sw / 2) | 0, (cy - sh / 2) | 0);
      tick++;
    },
  };
})((Pip as MesmetronPip).MSM!);
