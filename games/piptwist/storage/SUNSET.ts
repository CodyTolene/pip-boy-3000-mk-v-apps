// Shared with the game's other files: each is read into APP.ts's own scope.
declare let MODE: PipTwistMode;

// The Sunset Sarsaparilla drinks: the same game as NUKA.ts, in other words and
// with other caps.
MODE = {
  // The cap pictures: SUNSET.IMG and SUNSET.COL, each holding all eight one after
  // another in the drinks' order.
  ART: 'USER/PIP_TWIST/SUNSET',
  // The bottle picture: packed for the compiled code to unpack onto the screen,
  // and unpacked for a Pip-Boy that cannot run it.
  PACK: 'USER/PIP_TWIST/BOTTLE2.BIN',
  // How long that file is.
  PACK_BYTES: 3241,
  BOTTLE: 'USER/PIP_TWIST/BOTTLE2.RAW',
  // The middle of its cap, down the screen. This bottle is round all the way, so
  // it sits lower than Nuka-Cola's to be in the middle.
  CY: 173,
  // The sound of a cap coming off.
  // POP.WAV, and POP1.WAV to POP14.WAV for the lower volumes.
  POP: 'USER/PIP_TWIST/POP',
  // What this mode calls its list of twisters.
  TWIST: 'SUNSET-TWIST UPGRADES',
  // Twisters: price, a line of flavor text, and how many caps each one adds
  // to every pop. The prices make it a long game, but not a crawl.
  HELP: [
    'SUNSET SARSAPARILLA',
    'HIGH NOON',
    'MOONLIGHT',
    'PRICKLY PEAR',
    'HONEY GINGER',
    'BUTTERSCOTCH',
    'PEACH COBBLER',
    'BLACKBERRY',
  ],
  BASE: new Float32Array([
    15, 200, 3000, 40000, 600000, 1500000, 3600000, 9000000,
  ]),
  ADDS: new Float32Array([1, 3, 8, 20, 50, 70, 95, 125]),
  GROW: 1.22,
  // The drinks are also the stages: the price of each one in caps.
  PRICE: new Float32Array([
    0, 1000, 15000, 200000, 3000000, 8000000, 20000000, 50000000,
  ]),
  UPCOST: new Float32Array([1000, 5000, 30000, 300000, 1000000, 25000000]),
} as PipTwistMode;
