# Pip-Twist

### Info

**Author:** LlamaYeYe

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Twist for the Pip-Boy 3000 Mk V](https://github.com/LlamaYeYe/Pip-Twist-Mk.-V)
- [Pip-Twist for the Pip-Boy 3000](https://github.com/LlamaYeYe/Pip-Twist-3000a)

### Description

An idle clicker game for **The Wand Company Pip-Boy 3000 Mk V**. Twist the cap
off a bottle seen from above. When it pops, it flies off and you earn caps.
Spend them on better drinks, on twisters that open bottles for you, and on
upgrades. It is a long game on purpose, so save your stash and come back to it.

Pick **PLAY**, then **Nuka-Cola** or **Sunset Sarsaparilla**. Each mode has its
own bottle, its own eight caps in true colour, its own upgrades and its own
saved game.

### Controls

| Input                            | Action                                                |
| -------------------------------- | ----------------------------------------------------- |
| Left wheel (turn) on the bottle  | Twists the cap off. Either direction works.           |
| Left wheel (press) on the bottle | Opens the menu.                                       |
| Left wheel (turn) in menus       | Moves the highlight, or sets a volume being adjusted. |
| Left wheel (press) in menus      | Picks the highlighted row.                            |
| Left wheel (hold) in menus       | Goes back one step.                                   |
| EXIT GAME (menu row)             | Quits to INV > APPS.                                  |
| Right wheel                      | Not used.                                             |
| Top-right torch button           | Cycles screen brightness.                             |
| Power button                     | Sleep (the game closes itself).                       |

### Drinks

Buying the next drink puts a new cap on the bottle. Every cap then pays more,
and takes one more turn to open.

| #   | Nuka-Cola           | Sunset Sarsaparilla | Price in caps |
| --- | ------------------- | ------------------- | ------------- |
| 1   | Nuka-Cola Classic   | Sunset Sarsaparilla | Free          |
| 2   | Nuka-Cola Victory   | High Noon           | 1,000         |
| 3   | Nuka-Cola Quartz    | Moonlight           | 15,000        |
| 4   | Nuka-Orange         | Prickly Pear        | 200,000       |
| 5   | Nuka-Grape          | Honey Ginger        | 3,000,000     |
| 6   | Nuka-Cola Cranberry | Butterscotch        | 8,000,000     |
| 7   | Nuka-Cherry         | Peach Cobbler       | 20,000,000    |
| 8   | Nuka-Cola Quantum   | Blackberry          | 50,000,000    |

### Twisters and upgrades

- **Twisters** (under **FIZZ OPTIONS**) open caps for you, also while you are in
  the menus, as long as the game is open. A flavor's twisters stay locked until
  you have bought that drink's cap.
- **Bottle upgrades** are bought once each.

### Saving and sound

- Only **SAVE GAME** saves. Leaving the game, or going to the main menu, does
  not, and the game warns you first.
- **LOAD GAME** brings back your save. **NEW GAME** starts over and keeps the
  save until you save over it.
- **SOUND** has sound on or off, the fizz pop volume, the interface volume and a
  preview. The Mk V does not tell an app how loud it is set, so after a click
  below full interface volume the game puts the volume back to full.
- Saved games and the volume setting are `SAVE.JSON`, `SUNSET.JSON` and
  `VOLUME.CFG` in `USER/PIP_TWIST/`. If you remove the game and they are still
  on the card, delete that folder.

### Colour screen

The bottle caps are drawn in their own colours; everything else keeps the
Pip-Boy's colour. The normal screen has four shades of one colour, so the game
sends its picture to the LCD itself with a small piece of compiled C,
`USER/PIP_TWIST/COLOR.BIN`. Its source, with the commands that build it, is
[`storage/CAPCOLOR.c`](storage/CAPCOLOR.c). It never touches the LCD timing
register and never writes flash.

- If colour cannot start, the game plays in one colour and the main menu says
  **NO COLOR** and why.
- If the Pip-Boy froze while the game was opening, open it again: it will be in
  one colour and say **DELETE COLOR.TRY**. Delete `USER/PIP_TWIST/COLOR.TRY` to
  try colour again.
- To play in one colour, delete `USER/PIP_TWIST/COLOR.BIN`.

### Memory

If fewer than 2,500 memory blocks are free when the game starts, it says **NOT
ENOUGH MEMORY** and a number. Press the left wheel to go back.

### Tested

An earlier packaging of this game ran on the author's Pip-Boy 3000 Mk V,
including EXIT GAME. This repository's build has only been run in an emulator on
a computer. Firmware version: not recorded.

### Credits

- The way the native code is loaded and writes to the LCD follows
  [PipStream](https://github.com/AidansLab/PipStreamApp) by Aidan Lee-Calamera
  ([@AidansLab](https://github.com/AidansLab)).

### Disclaimer

Pip-Twist is an unofficial, non-commercial fan project. Fallout, Pip-Boy,
Nuka-Cola, Sunset Sarsaparilla and related names are trademarks of Bethesda
Softworks and ZeniMax Media. The Pip-Boy 3000 Mk V hardware is made by The Wand
Company. This project is not affiliated with, endorsed by or sponsored by
Bethesda, ZeniMax or The Wand Company.
