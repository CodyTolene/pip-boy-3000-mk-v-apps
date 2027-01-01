/*
 * CAPCOLOR: two jobs for Pip-Twist on the Pip-Boy 3000 Mk V. It sends the game's picture to the
 * LCD, green as Pip.blitImage does, with the bottle caps drawn over it in their own colours (the
 * game draws everything else into G as before and calls this once a frame). And it unpacks the
 * bottle picture straight into G, so the game only has to keep the packed copy (a quarter of the
 * size) in memory.
 *
 * G is 400 x 300 and goes 40 across and 11 down on the 480 x 320 screen.
 *
 * It is compiled to a raw position-independent Cortex-M4 binary (USER/PIP_TWIST/COLOR.BIN). The
 * game runs it with
 *   E.nativeCall(1, 'int(int,int,int)', E.toString(fs.readFileSync('USER/PIP_TWIST/COLOR.BIN')))
 * cap() is the entry point, at the start of the image; no globals, no libc, no tables.
 *
 *   int cap(int op, int table, int unused)     table: the address of an Int32Array P[102]
 *   op 0  returns 0x43415053 ("CAPS"): the call works
 *   op 1  sends what changed since the last call, returns how many bands of 16 rows had some
 *         (19 bands, the last one 12 rows). A band is checked in three parts (x 0, 160 and 368
 *         on) and only the stretch from the first changed part to the last is sent, so less goes
 *         to the LCD each frame
 *     P[0]      the address of G.buffer (400 x 300, 2 bits a pixel, 100 bytes a row)
 *     P[1]      1: the first pixel of a byte is in its low bits, 0: in its high bits
 *     P[2]      how many caps (0 to 4), a later one is over an earlier one
 *     P[3]      1: send every band, whole; 2 or more: also send band P[3] - 2 whole, in case
 *               something else drew there
 *     P[4..7]   the screen's colours, 8 x u16 RGB565: levels 0 to 3 for even rows of the LCD,
 *               then for odd rows
 *     P[8..27]  a number for each band's left part, of what was last sent there
 *     P[62..81] the same for the middle parts
 *     P[82..101] the same for the right parts
 *     P[28 + 8k ..]  cap k: x and y of its middle, in G; cos and sin of its turn, each divided by
 *                    its size, times 65536; half the width of the square it can touch; how solid
 *                    (0 to 32); the address of its picture (104 x 104, 4 bits a pixel, the left
 *                    pixel in the high bits, 0 is see-through); the address of its 16 colours
 *   op 2  unpacks the bottle (BOTTLE.BIN, 264 x 244, its top left at 132, 51) into G.buffer.
 *         Uses P[0] and P[1] and
 *     P[60]     the address of the packed bytes
 *     P[61]     how many there are
 *         Returns 0, or -1 if the bytes are not a whole bottle. The format, a byte c then:
 *           0x00-0x3F  c+1 bytes as they are
 *           0x40-0x5F  copy (c&31)+3 bytes from 264 back (four rows)
 *           0x60-0x7F  copy (c&31)+3 bytes from 66 back (one row)
 *           0x80-0x9F  copy (c&31)+3 bytes from 1 back
 *           0xA0-0xBF  b1 b2: copy (((c&31)<<4)|(b1>>4))+3 bytes from (((b1&15)<<8)|b2)+1 back
 *           0xC0-0xFF  b1:    copy ((c>>2)&15)+3 bytes from (((c&3)<<8)|b1)+1 back
 *
 * Credit: the way the native code is loaded and writes to the LCD follows PipStream
 * (https://github.com/AidansLab/PipStreamApp) by Aidan Lee-Calamera (@AidansLab).
 * It never touches the LCD timing register and never writes flash.
 *
 * COLOR.bin is committed because this repo has no native build step. To make it from this file,
 * with the linker script .scripts/build/native.ld of CodyTolene/pip-boy-3000-holotapes:
 *   clang --target=thumbv7em-none-eabi -mcpu=cortex-m4 -mthumb -mfloat-abi=soft -Os -Oz
 *     -ffreestanding -fno-builtin -nostdlib -nostdlibinc -fno-exceptions -fno-unwind-tables
 *     -fno-asynchronous-unwind-tables -c CAPCOLOR.c -o capcolor.o
 *   ld.lld -T native.ld --defsym=__image_base=0 -e 0 -nostdlib capcolor.o -o capcolor.elf
 *   llvm-objcopy -O binary --only-section=.text capcolor.elf COLOR.bin
 */
typedef unsigned int u32;
typedef unsigned short u16;
typedef unsigned char u8;

#ifdef HOST
void host_cmd(u16 v);
void host_dat(u16 v);
#define CMDW(v) host_cmd(v)
#define DATW(v) host_dat(v)
#else
#define CMDW(v) (*(volatile u16 *)0x60000000 = (v))
#define DATW(v) (*(volatile u16 *)0x60020000 = (v))
#endif

#define PTR(t, a) ((t *)(unsigned long)(u32)(a))
#define INL static inline __attribute__((always_inline))

#define PIC 104
#define BOT_W 66                    /* bytes in a row of the bottle */
#define BOT_H 244
#define W 400                       /* G */
#define H 300
#define STRIDE (W / 4)
#define BANDS 19
#define OX 40                       /* where G goes on the screen */
#define OY 11
#define BOT_AT (51 * STRIDE + 33)   /* where the bottle's top left goes in G.buffer */

/* a and b mixed, t 32nds of b (RGB565, the three colours at once) */
INL u32 mix(u32 a, u32 b, u32 t) {
  u32 x = (a | (a << 16)) & 0x07E0F81Fu, y = (b | (b << 16)) & 0x07E0F81Fu;
  x = ((x * (32u - t) + y * t) >> 5) & 0x07E0F81Fu;
  return (x | (x >> 16)) & 0xFFFFu;
}

/* Four 2 bit pixels in the other order */
INL u32 swap4(u32 v) {
  v = ((v & 0x33u) << 2) | ((v >> 2) & 0x33u);
  return ((v << 4) | (v >> 4)) & 0xFFu;
}

/* The parts a band is checked in start at x 0, L1 and L2 (16s of pixels): the words on the
 * left, the bottle, and the strip past it */
#define L1 160
#define L2 368
#define FROM(part) ((part) == 0 ? 0 : (part) == 1 ? L1 : (part) == 2 ? L2 : W)

INL u32 stir(u32 c, u32 v) {
  c = (c ^ v) * 16777619u;
  return c ^ (c >> 15);
}

/* The bottle's bytes are numbered 0 to BOT_W * BOT_H - 1, row by row; each row is in its own
 * screen row. Copies read back what is already on the screen, so only new bytes need their pixels
 * swapped for a screen that keeps the first pixel in the low bits. */
INL int unpack(const int *P) {
  const u8 *in = PTR(const u8, P[60]), *end = in + P[61];
  u8 *top = PTR(u8, P[0]) + BOT_AT;
  int lsb = P[1], at = 0, col = 0;
  u8 *row = top;
  if (!P[0] || !P[60] || P[61] <= 0) return -1;
  while (at < BOT_W * BOT_H) {
    u32 c, len, back = 0;
    if (in >= end) return -1;
    c = *in++;
    if (c < 0x40) {
      len = c + 1;
    } else if (c < 0xA0) {
      len = (c & 31) + 3;
      back = c < 0x60 ? BOT_W * 4 : c < 0x80 ? BOT_W : 1;
    } else if (c < 0xC0) {
      if (end - in < 2) return -1;
      len = (((c & 31) << 4) | (in[0] >> 4)) + 3;
      back = ((((u32)in[0] & 15) << 8) | in[1]) + 1;
      in += 2;
    } else {
      if (end - in < 1) return -1;
      len = ((c >> 2) & 15) + 3;
      back = (((c & 3) << 8) | in[0]) + 1;
      in += 1;
    }
    if (len > (u32)(BOT_W * BOT_H - at) || back > (u32)at || (!back && len > (u32)(end - in))) return -1;
    if (!back) {
      for (; len; len--, at++) {
        u32 v = *in++;
        row[col] = (u8)(lsb ? swap4(v) : v);
        if (++col == BOT_W) { col = 0; row += STRIDE; }
      }
    } else {
      int from = at - (int)back, fcol = from % BOT_W;
      const u8 *frow = top + (from / BOT_W) * STRIDE;
      for (; len; len--, at++) {
        row[col] = frow[fcol];
        if (++col == BOT_W) { col = 0; row += STRIDE; }
        if (++fcol == BOT_W) { fcol = 0; frow += STRIDE; }
      }
    }
  }
  return 0;
}

__attribute__((section(".text.entry"), used))
int cap(int op, int table, int unused) {
  int *P = PTR(int, table);
  (void)unused;
  if (op == 0) return 0x43415053;
  if (op == 2) return unpack(P);
  if (op != 1) return 0;
  const u8 *buf = PTR(const u8, P[0]);
  const u16 *scr = (const u16 *)(P + 4);
  int lsb = P[1], n = P[2], force = P[3], b, i, k, py, sent = 0;
  if (!P[0] || n < 0 || n > 4) return -1;
  for (b = 0; b < BANDS; b++) {
    int top = b * 16, bot = top + 16 < H ? top + 16 : H, first = 3, last = -1, x0, x1, part;
    u32 sum[3] = {2166136261u, 2166136261u, 2166136261u};
    for (py = top; py < bot; py++) {
      const u32 *w = (const u32 *)(buf + py * STRIDE);
      for (i = 0; i < L1 / 16; i++) sum[0] = stir(sum[0], w[i]);
      for (; i < L2 / 16; i++) sum[1] = stir(sum[1], w[i]);
      for (; i < STRIDE / 4; i++) sum[2] = stir(sum[2], w[i]);
    }
    for (k = 0; k < n; k++) {
      const int *q = P + 28 + k * 8;
      int left = q[0] - q[4], right = q[0] + q[4];
      if (q[1] + q[4] < top || q[1] - q[4] >= bot) continue;
      for (part = 0; part < 3; part++) {
        if (right < FROM(part) || left >= FROM(part + 1)) continue;
        for (i = 0; i < 8; i++) sum[part] = stir(sum[part], (u32)q[i]);
      }
    }
    for (part = 0; part < 3; part++) {
      int *kept = P + (part == 0 ? 8 : part == 1 ? 62 : 82) + b;
      if (sum[part] == (u32)*kept) continue;
      *kept = (int)sum[part];
      if (first > part) first = part;
      last = part;
    }
    if (force == 1 || force == b + 2) {
      x0 = 0;
      x1 = W;
    } else if (last >= 0) {
      x0 = FROM(first);
      x1 = FROM(last + 1);
    } else
      continue;
    sent++;
    CMDW(0x2A);
    DATW((u16)((x0 + OX) >> 8)); DATW((u16)((x0 + OX) & 255));
    DATW((u16)((x1 + OX - 1) >> 8)); DATW((u16)((x1 + OX - 1) & 255));
    CMDW(0x2B);
    DATW((u16)((top + OY) >> 8)); DATW((u16)((top + OY) & 255));
    DATW((u16)((bot + OY - 1) >> 8)); DATW((u16)((bot + OY - 1) & 255));
    CMDW(0x2C);
    for (py = top; py < bot; py++) {
      u16 line[W];
      const u8 *s = buf + py * STRIDE;
      int odd = (py + OY) & 1;       /* by the row of the LCD */
      const u16 *g = scr + odd * 4;
      for (i = x0 / 4; i < x1 / 4; i++) {
        u32 v = s[i];
        for (k = 0; k < 4; k++) line[i * 4 + k] = g[(v >> (lsb ? k * 2 : 6 - k * 2)) & 3u];
      }
      for (k = 0; k < n; k++) {
        const int *q = P + 28 + k * 8;
        const u8 *pic = PTR(const u8, q[6]);
        const u16 *col = PTR(const u16, q[7]);
        int dy = py - q[1], r = q[4], cs = q[2], sn = q[3], solid = q[5], x, from, to, u, v;
        if (dy < -r || dy > r || solid <= 0 || !q[6] || !q[7]) continue;
        from = q[0] - r;
        to = q[0] + r + 1;
        if (from < x0) from = x0;
        if (to > x1) to = x1;
        /* where in the picture the middle of screen pixel (from, py) is, and the step to the next */
        u = (from - q[0]) * cs + dy * sn + (PIC / 2 << 16) + ((cs + sn) >> 1);
        v = dy * cs - (from - q[0]) * sn + (PIC / 2 << 16) + ((cs - sn) >> 1);
        for (x = from; x < to; x++, u += cs, v -= sn) {
          if ((u32)u < (u32)PIC << 16 && (u32)v < (u32)PIC << 16) {
            int px = u >> 16;
            u32 two = pic[(v >> 16) * (PIC / 2) + (px >> 1)];
            u32 id = (px & 1) ? two & 15u : two >> 4;
            if (id) {
              u32 o = col[id];
              if (odd) o = mix(0, o, 24);      /* the screen's darker rows */
              line[x] = (u16)(solid >= 32 ? o : mix(line[x], o, (u32)solid));
            }
          }
        }
      }
      for (i = x0; i < x1; i++) DATW(line[i]);
    }
  }
  return sent;
}
