# Zion Trail

### Info

**Author:** LlamaYeYe

**Version:** 1.0.0

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Zion Trail for the Pip-Boy 3000a](https://github.com/LlamaYeYe/Zion-Trail-3000a)
- [Zion Trail for the Pip-Boy 3000 Mk V](https://github.com/LlamaYeYe/Zion-Trail-Mk.-V)

### Description

An _Oregon Trail_-style survival game for the **Pip-Boy 3000 Mk V**, set in the
Fallout world. Unofficial fan project.

Inspired by the classic 1990 DOS game _The Oregon Trail_. Lead your party 2,000
miles from the Capital Wasteland to Zion, the canyon from the _Honest Hearts_
DLC, and try to get everyone there alive.

- Pick a leader (Trader, Mechanic or Scavenger) and travel with four companions:
  an Eyebot, a BoS Outcast, Dogmeat and Roxie.
- Keep the party fed, watered and healthy. Dirty water is cheap but irradiated,
  purified water costs more and is safe. Use Stimpaks and RadAway on your
  travellers, and fix the Eyebot with Scrap Metal + Electronics.
- Hunt for food, fight creatures such as giant mantises, yao guai, cazadores and
  Rad Scorpions, and survive White Legs raids.
- Trade with townsfolk, take quests from strangers who flag you down on the
  trail, and repair your weapons along the way.

The game draws its pictures in full colour. This is the Mk V version of the Zion
Trail game for the Pip-Boy 3000a; the 3000a version has its own repository,
linked above.

### Controls

| Input                | Action                                                                                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Left wheel (turn)    | Moves the cursor up and down. In the Narrows it steers the raft between the three lanes.                                                                    |
| Left wheel (press)   | Picks the highlighted item. On the trail it stops the cart and opens the trail menu. While the text of a page is still typing out, it shows the rest first. |
| Right wheel (turn)   | Scrolls lists, turns pages and changes values (shop amounts).                                                                                               |
| Left wheel (hold 2s) | Leave the game and return to INV > APPS                                                                                                                     |
| Power button         | Leave the game (the app closes itself)                                                                                                                      |

The main menu has **Game Mechanics and Control Functions**, 16 short pages that
explain the controls and how the game works.

### Tested

- Tested on the author's Pip-Boy 3000 Mk V, firmware 1.35.
- The `.min.js` files that this repository builds from the `.ts` sources have
  **not** been run on a device. The same game code, as shipped from the author's
  own repository, has.
- The 3000a version has run on a real Pip-Boy 3000a (the colour screen was on
  and the colours showed).

### Notes

- **Start and exit style:** the game uses the older way of starting and leaving
  an app, as 3000a-style apps do. When it starts it strips the Pip-Boy OS (it
  clears every interval, timeout, watch and listener and removes the OS's own
  globals), and it leaves with `E.reboot()`. It does not set `Pip.remove` to an
  `unhook()` like the newer apps in this repository. Start it first after a
  restart: the Pip-Boy has less free memory after every app it has run.
- **Game code in `ART.pak`:** the scenes of the game (92 small code parts, about
  85 KB) are stored inside `ART.pak` next to the pictures, minified, and loaded
  one at a time from the SD card. They are not separate `.ts` files. The small
  start-up and core files (`APP.ts`, `CORE.ts`, `CORE2.ts`, `CORE3.ts`,
  `SAY.ts`, `HYB.ts`, `HD.ts`) are the `.ts` sources in this repository.
- **Memory:** the game needs about 3,800 free blocks of memory to start. With
  less, it says so on the screen and you can leave or try anyway. If a file is
  missing or damaged, the screen says so. It writes no log files.
- **Storage files:** on the first start it also copies three small files (about
  9 KB in all: `zionnat`, `zionhyb` and `zionhd`) into the Pip-Boy's own
  Storage, so that code can run from flash instead of memory. It does this only
  when Storage has room, it never touches the Pip-Boy's own files and it never
  runs a Storage clean-up. If there is no room, the colour code runs from memory
  when there is enough of it; if not, the game keeps the Pip-Boy's own screen,
  says why in the note under the menu rows, and still plays. Those three files
  stay in Storage until Storage is cleared.
- **No save:** a trail cannot be saved: leaving ends the run. The top 10 scores
  are kept in the Hall of Zion, and after a run you can send your score to the
  online scoreboard with your phone (a QR code).
- The leader sets your caps and your score: Calloway the Trader (1,200 caps),
  Tilly Torque the Mechanic (800 caps, score x2) or Magpie the Scavenger (500
  caps, score x3). Less money is harder and scores more.
- The trail has 22 stops across 6 legs, 5 river crossings and a fork at
  Springdale Gate: the Narrows raft run or the safe Rim Road. Twice the road
  splits in two and one way is a death trap: scout ahead, listen to a roadside
  radio, or turn back in time.
- Along the road there are places to stop and search. A game has only a few of
  them (3 to 6, never the same kind twice), at random miles at least 100 miles
  apart, drawn again for every new game.
- Weapons wear out and break in fights, and repair kits mend them. Eyebot never
  falls ill; only a fight can hurt it, and it heals only by resting or with
  scrap metal and electronics.
- Music and sound effects play, and the Volume Adjustment entry on the main menu
  sets each one.
- The picture is 400 x 300, centred on the 480 x 320 screen. A screen that has
  to be read from the card says Loading... at the top for a moment the first
  time you reach it. There is no blank screen while a scene loads.

### Colour screen

The game draws its pictures in full colour, from the author's own colour art:
every scene has its own colours, and so do the characters, animals and supply
icons. The Pip-Boy's normal screen has four shades of one colour (your theme
colour), so the game sends its picture to the LCD itself with a small piece of
compiled C code, `ZNAT.bin` (installed as `ZNAT.BIN`). Its source, `ZNAT.c`, is
in this repository's `storage` folder, but it is not installed on the device.
`ZNAT.bin` is a native ARM binary that the game loads and runs: please read
`ZNAT.c` and check it against the binary before you trust it. It writes the LCD
directly and never touches the LCD timing register.

The text, frames and menus use your Pip-Boy's own colour: the game reads the
palette the Pip-Boy is using (`g.theme`), so a green, amber or blue Pip-Boy
looks right. If the game cannot read it, it uses the Pip-Boy's own green.

- **If the colour screen cannot start** (not enough memory, `ZNAT.BIN` missing
  and so on), the game uses the Pip-Boy's own screen and still plays. The note
  under the menu rows says why.
- **If the Pip-Boy froze or restarted** while the game was starting, `ZNAT.TRY`
  stays on the card and the game keeps the Pip-Boy's own screen until you delete
  `ZNAT.TRY`.
- **To turn the colour off for good,** delete `ZNAT.BIN`.
- **Memory:** the colour screen needs about 850 free blocks of memory at the
  start of the game. If it cannot start, the note under the menu rows says why
  (for example `memory 800 of 853`); a restart of the Pip-Boy, then this game
  first, usually fixes it.

### Sound Effects

The Stimpak, RadAway, weapon repair and caps sound effects were generated with
AI, created from scratch for this project to fit the Fallout / Pip-Boy feel.
They contain no audio taken from the Fallout games or the Pip-Boy firmware.
Files ending in `-AI-SFX` are AI-generated.

| File                      | Used for                                  |
| ------------------------- | ----------------------------------------- |
| `STIMPAK-AI-SFX.wav`      | Using a Stimpak                           |
| `RADAWAY-AI-SFX.wav`      | Using RadAway                             |
| `REPAIRWEAPON-AI-SFX.wav` | Repairing a weapon, and fixing the Eyebot |
| `BOTTLE_CAPS-AI-SFX.wav`  | Receiving caps                            |

#### Other audio

These are not AI-generated:

- **Music:** "Lazy Morning Coffee" (menus), "Prairie Dogs" (trail) and "Hot
  Pursuit" (fights) by Geoff Harvey, from
  [Pixabay](https://pixabay.com/users/geoffharvey-9096471/).
- **`MYSTERIOUS_STRANGER.wav`:** "Western stand-off", a sound effect by
  [ejah_music](https://pixabay.com/users/ejah_music-32986949/), from Pixabay.
- **`GAME_OVER.wav`:** a sound effect by
  [freesound_community](https://pixabay.com/users/freesound_community-46691455/),
  from Pixabay.
- **`WIN.wav`:** the Reached Zion fanfare, made for this game.

### License(s)

The `-AI-SFX` sound effects are dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Use them however
you like, no credit needed.

The music and the Pixabay sound effects listed under Other audio are not covered
by CC0. They stay with their authors.

The license for the game code is to be added by the author before merge.

### Credits

- All pictures are the author's own pixel art. Music and sounds are credited
  above.
- The way the native code is loaded and called follows
  [PipStream](https://github.com/AidansLab/PipStreamApp) by Aidan Lee-Calamera
  ([@AidansLab](https://github.com/AidansLab)). Writing the picture straight to
  the LCD is his method too (PipStream, PIPDEC.c; Atomic GB and GBC use it as
  well).

### Disclaimer

Zion Trail is an unofficial, non-commercial fan project. Fallout, Pip-Boy,
Stimpak, RadAway and related names are trademarks of Bethesda Softworks and
ZeniMax Media. The Pip-Boy 3000 Mk V hardware (the Fallout TV series Pip-Boy) is
made by The Wand Company. This project is not affiliated with, endorsed by or
sponsored by Bethesda, ZeniMax, The Wand Company or the owners of _The Oregon
Trail_.
