# Caravan

### Info

**Author:** LlamaYeYe

**Version:** 1.0.1

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Caravan for the Pip-Boy 3000a](https://github.com/LlamaYeYe/Caravan-3000a)
- [Caravan for the Pip-Boy 3000 Mk V](https://github.com/LlamaYeYe/Caravan-Mk.-V)

### Description

Play **Caravan**, the card game from _Fallout: New Vegas_, on the **Pip-Boy 3000
Mk V**. Build three caravans worth 21 to 26, beat one of fourteen Mojave
opponents and take their bottle caps. Unofficial fan project.

Version 1.0.1 was rebuilt from scratch: a crisp two-colour **orange and green**
screen laid out for the Mk V's rounded screen, new card art, and a small memory
footprint so it runs match after match without running out of room. It plays and
looks like the Pip-Boy 3000a version, which has its own repository, linked
above.

The Mk V has no Fallout 3 / Fallout: New Vegas modes of its own, so the main
menu has a row, **Fallout Color Modes**, that switches the game between them. In
**Fallout: New Vegas mode** all text and all cards are orange and everything
else (frames, panels, bars, lines and the selection) is green. In **Fallout 3
mode** it is the other way round: text and cards are green and everything else
is orange. The choice is kept between sessions.

### Controls

| Input                  | Action                                                 |
| ---------------------- | ------------------------------------------------------ |
| Left wheel (turn)      | Scrolls menus, cards, caravans and targets.            |
| Left wheel (press)     | Opens or confirms an action.                           |
| Top wheel (turn)       | Scrolls as well, the same as the left wheel.           |
| Left wheel (hold 2 s)  | Leaves Caravan and goes back to INV > APPS.            |
| Top-right torch button | Cycles the screen brightness.                          |
| Power button           | Closes Caravan and puts the Pip-Boy to sleep as usual. |

The ante is changed with the **Raise** row of the Bet screen: each press adds
10, and it starts again at 10 at the limit.

In a match, scroll LEFT past your first card to move onto your caravans
(tracks). Press on a card for **Play Card / Discard Card / Cancel**, press on a
caravan for **Disband Caravan / Cancel**. Face cards ask for a board (yours or
the opponent's) and then for a target card. The in-game **Rules / Controls**
screen and the **Tutorial** show the same summary.

### Features

- Player-vs-CPU Caravan with randomized 54-card decks
- Number cards, Aces, Jacks, Queens, Kings and Jokers
- Three caravans per player, ascending and descending, with same-suit overrides
- 21-26 selling range, proper tie handling, two-of-three win detection
- Disband Caravan, and the opening discard / redraw
- 14 Fallout: New Vegas Caravan opponents, picked at random
- Rematch, or Challenge New Opponent
- Built-in Tutorial and a Rules / Controls screen
- Bottle caps: you and your opponent each start with 500, the ante can never be
  more than either side owns, and when a side runs out Caravan offers a reset
  that puts both sides back to 500
- Animated win / loss Results screen
- Sound effects, background music and a Game Over Win sound, with separate
  volumes and a preview for every sound, kept between sessions
- **Fallout Color Modes** switch in the main menu

### Opponents

Cliff Briscoe, Dale Barton, Ambassador Dennis Crocker, Isaac, Private Jake
Erwin, Johnson Nash, Jules, Keith, Lacey, Little Buster, Quartermaster Mayes,
No-bark Noonan, Ringo and Jed Masterson.

**Rematch** keeps the current opponent. **Challenge New Opponent** picks a
different one.

### Instructions

- **Jack** removes a targeted numbered card and its attached face cards.
- **Queen** reverses caravan direction and changes its effective suit.
- **King** doubles the value of the targeted numbered card.
- **Joker** removes matching ranks or suits depending on the targeted card.

A caravan must total **21-26** and beat the opposing caravan to count as
**SOLD**. Equal totals remain tied. The game ends when one side controls two of
the three caravans, when both players run out of cards, or when the turn limit
is reached. The **Tutorial** in the main menu walks through all of it.

### Colour Screen

The Pip-Boy's own screen shows one colour (the theme colour). Caravan shows
orange and green by sending its picture to the LCD with a very small piece of
compiled C code, `CNAT.BIN` (564 bytes, built from `storage/CNAT.c`). The first
start copies it into the Pip-Boy's flash Storage (about 570 bytes); if that does
not work, Caravan runs it from memory instead.

The game picture is 400x300 and sits in the Mk V's screen window. All text and
frames stay inside the visible part of the screen, away from the edges and from
the rounded corners, because the bezel hides the outer pixels. The screen has
four shades: the dark background, a dim shade that is only the soft edge of the
letters and the track of the score bars, the text and card colour, and the frame
colour. The selected row of a menu, the choice in a pop-up and a button are
drawn as a box of dim lines inside an outline, and the text keeps its normal
colour. The selected card in your hand is a solid fill with black text.

If the colour screen cannot start, the game plays exactly the same on the
Pip-Boy's own screen, and the main menu says why in a short line ("Color is off:
...").

| Message                               | Meaning                                                                                                                                                   |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no CNAT.BIN`                         | The file `USER/CARAVAN/CNAT.BIN` is missing.                                                                                                              |
| `CNAT.TRY found (delete it)`          | The first colour start did not finish (for example the Pip-Boy was switched off during it). Delete `USER/CARAVAN/CNAT.TRY` from the SD card to try again. |
| `the screen is not 400x300 at 2 bits` | The game picture is not the expected size.                                                                                                                |

To change the colours, put a text file named `CUI.TXT` into `USER/CARAVAN/` with
four lines of six hex digits: the background, the dim colour of the text, the
colour of the text and cards, and the colour of the frames and the selection
(for example `FF9410` for orange). It replaces the colours of both modes.

### Low-Memory Runtime

The Pip-Boy has very little memory, so Caravan keeps only what is on screen in
memory (the game picture itself lives outside the JavaScript memory):

- `caravan.js` is a small launcher. It owns the screen buffer, the wheels and
  the torch button, the 2 second hold that leaves the game and the idle setting,
  and runs `CORE.JS`.
- `CORE.JS` (screen, colours, wheel handlers, settings and the scene loader)
  stays loaded.
- The menu, match, results, tutorial, volume and music-volume screens are
  separate files that are read from the card when they open and thrown away when
  they close. A large screen is cut into pieces (`GAME.JS`, `GAME.J1`, `GAME.J2`
  ... are one screen; keep them together) that are read one after the other, so
  the whole text is never in memory twice.
- The card pictures are tiny built-in bitmaps, so no picture bank has to be
  loaded during a match.

Each screen is loaded one at a time and the old one is removed first, so memory
does not grow when you move between menu, match and results. Caravan needs about
3,300 free memory blocks at the start to run a match. If the Pip-Boy has fewer
than 3,100 free when Caravan starts, it shows how much is free: press the **left
wheel** to try anyway, or hold the **left wheel** to leave. When a match would
not fit into the memory that is left, Caravan does not start it: the screen says
how many blocks are free and how many are needed, and **Back** returns to the
main menu. Restarting the Pip-Boy and opening Caravan first frees the most
memory.

Files erased from the Pip-Boy's flash Storage keep taking room until the Storage
is compacted. Caravan compacts it when you leave the game (a short "Cleaning up
memory..." line) if anything erased is waiting. Nothing is compacted when the
game starts.

### Files

Caravan writes no log files. The only files it creates on the SD card are:

- `VOLUME_SOUND.CFG`: your sound settings;
- `COLOR.CFG`: your Fallout Color Modes choice (`1` Fallout: New Vegas, `0`
  Fallout 3);
- `CNAT.TRY`: a tiny marker that exists for a moment while the colour screen
  starts, and is removed right after;
- `CARAVAN_SFX_PLAY.WAV`: a short sound used by the preview in the Volume
  Adjustment screen.

When you leave Caravan the Pip-Boy's volume is set back to its normal level and
the idle setting is put back. When the music volume is changed, Caravan
re-writes the music file's volume once before the next match (about 5 seconds,
with a "RE-ADJUSTING VOLUME" screen).

### Audio

- **Background music:** _Lazy Day - Tired_ by Geoff Harvey from Pixabay
- **Playing Card and Discard sounds:** Alex from Pixabay
- **Bottle Cap result audio:** The Wand Company Pip-Boy 3000
- **Game Over Win audio:** Sound distributed from Wand Company MK V (TV Series)
  PIP-BOY

### Tested

- Tested on one Pip-Boy 3000 Mk V, firmware 1.35. It has not been tried on other
  Pip-Boys.
- The `.min.js` files that this repository builds from the `.ts` sources have
  **not** been run on a device yet. The same game code, minified with a separate
  script, has.

### Credits

- The way the native screen routine is loaded and writes to the screen follows
  **PipStream** by Aidan Lee-Calamera (@AidansLab):
  https://github.com/AidansLab/PipStreamApp

### Thank You

Holotape artwork by **Goji!**

He put work into the Caravan cover artwork and it turned out awesome.
