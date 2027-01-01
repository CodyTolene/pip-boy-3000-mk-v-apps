# PIP-CO Startup Systems

### Info

**Author:** LlamaYeYe

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [PIP-CO Startup Systems for the Pip-Boy 3000](https://github.com/LlamaYeYe/PIP-CO-Startup-Systems)

### Description

Lets you replace the stock Pip-Boy boot animation on **The Wand Company Pip-Boy
3000 Mk V** with a Fallout-themed startup of your choice, while preserving the
stock boot as the default fallback.

This is the Mk V version of the PIP-CO Startup Systems holotape for the Pip-Boy
3000 (Fallout 3 / Fallout: New Vegas). It opens from **INV > APPS**.

Every startup is a short video that the Pip-Boy plays itself, with its own
sound, so it needs almost no memory and shows in your Pip-Boy's display colour.
Every video is 385x320, the same size as the Mk V's own boot movie, so it fills
the whole screen.

### Controls

| Input                  | Action                                                    |
| ---------------------- | --------------------------------------------------------- |
| Left wheel (rotate)    | Move the selection.                                       |
| Right wheel (rotate)   | Move the selection, like the left wheel.                  |
| Left wheel (press)     | Open a category or the screen of the highlighted startup. |
| Left wheel (hold 2 s)  | Leave the app (from any screen).                          |
| Top-right torch button | Cycles screen brightness.                                 |
| Power button           | Sleep (the app closes itself).                            |

A startup's own screen has **Preview**, **Select** and **< Back**. Preview plays
the startup now, with its sound; turn or press either wheel to stop it. Select
makes it the startup and goes back to the list. The left side of the menu shows
which bootup is enabled, the length of the one you are on and where you are in
the list.

**Default Bootup** restores the original Pip-Boy startup immediately. **< Back**
returns to the previous menu. The active startup is shown on the left side as
**Bootup Enabled**.

### Startup Categories

Each category only appears if at least one animation from that category is
installed, and a startup whose video is not installed is not offered.

#### Default Bootup

The stock Pip-Boy startup. Always available.

#### Special Bootups

- Vault Girl
- Deathclaw Girl
- Mister Handy
- Mister uhhh Handy?
- Sexy Vault Girl

#### Faction Bootups

- Enclave Phase 2
- Brotherhood of Steel
- The Minutemen
- The Institute
- NCR
- Caesar's Legion
- The Railroad
- Great Khans
- Gunners
- The Kings
- Tunnel Snakes
- Mothman
- Vault-Tec

#### NPC Bootups

- Classic Mr. House
- Classic Mr. House Animated
- Classic Mr. House Fully Animated
- Dogmeat
- Mr. House (TV Show)
- Yes Man

#### Fallout OS

- RobCo Industries
- Vault-Tec Industries
- West Tek
- General Atomics International
- Hallucigen
- Poseidon Energy
- Mass Fusion
- Red Rocket
- Chryslus Motors
- Nuka-Cola
- Abraxodyne
- Super-Duper Mart
- Pulowski Preservation Services

These look like the boot screen of a Fallout company, all in the same layout:
the company's logo (each logo has its own animation), a loading bar with three
sliding blocks, a short caption and a small copyright line, then the chime.
Every one begins with the PIP-CO BIOS screen, a typed list of the Pip-Boy's own
parts, before the company's boot screen starts. Each one runs about 24 seconds.

#### Custom Bootups

Convert your own video at <https://www.pip-boy.com/tools/video-converter>, then
put the `.avi` in:

`USER/STARTUP_ANIMATIONS/`

The menu finds every `.avi` that is not one of the built-in startups each time
it opens, sorted by name, named after its file (underscores become spaces), up
to 30. The best custom resolution is 405x245; a smaller video is shown in the
middle of the screen. A video that was not converted there may be listed but
will not play: the original bootup plays instead.

The **Custom Bootups** category only appears when at least one custom `.avi` is
present.

### Runtime and Memory Design

Choosing a startup loads a small runtime (`STARTUP_RUNTIME.min.js`) that wraps
the OS function `playBootAnimation`, so that the stock boot movie
(`BOOT/BOOT.avi`) is replaced by the chosen file. When your startup ends, the
Pip-Boy waits 2 seconds on its last picture and opens the main menu: the Vault
Boy "Success!" screen that the stock boot shows after its movie, and the done
sound that goes with it, are left out, because your startup takes the place of
the whole stock boot. With **Default Bootup** the stock boot is untouched, Vault
Boy included.

The change lives in memory, so it lasts until the Pip-Boy restarts. Choosing
**Default Bootup** puts the stock function back. When you leave the app its
screen and code are given back; only the small wrapper stays in memory.

### Notes

- The startup AVIs are optional and large (about 64 MB together), so install
  only the animations you want. The app lists only the ones that are on the SD
  card.
- Custom Bootups are your own AVI files; they are not part of this app.
- Version 1.1.0 has so far only been run on a PC copy of the Espruino
  interpreter; a test on a real Pip-Boy 3000 Mk V is still to be done.

### Credits

- Original PIP-CO Startup Systems menu and boot runtime: @LlamaYeYe
- Vault Girl art: @Peargor
- Mister uhhh Handy?: an idea from @Aidan's Lab
- Sexy Vault Girl: an idea from Pip-man
