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
3000 Mk V** with optional Fallout-themed startup sequences, while preserving the
stock boot as the default fallback.

This is the Mk V version of the PIP-CO Startup Systems holotape for the Pip-Boy
3000 (Fallout 3 / Fallout: New Vegas). It opens from **INV > APPS**.

### Controls

| Input                  | Action                                              |
| ---------------------- | --------------------------------------------------- |
| Left wheel (rotate)    | Move the selection.                                 |
| Right wheel (rotate)   | Move the selection, like the left wheel.            |
| Left wheel (press)     | Open a category or activate the highlighted bootup. |
| Left wheel (hold 2 s)  | Leave the app.                                      |
| Top-right torch button | Cycles screen brightness.                           |

**Default Bootup** restores the original Pip-Boy startup immediately. **Back**
returns to the previous menu. The active startup is marked `ACTIVE`.

### Startup Categories

Each category only appears if at least one animation from that category is
installed.

#### Default Bootup

The stock Pip-Boy startup. Always available.

#### Special Bootups

- Mister Handy
- Vault Girl
- Deathclaw Vault Experiment
- Enclave PIP-BOY

#### Faction Bootups

- The Enclave
- The Brotherhood of Steel
- The Minutemen
- Mothman

#### NPC Bootups

- YES MAN
- Mr. House
- Classic Mr. House
- Classic Mr. House Animated
- Classic Mr. House Fully Animated
- Dogmeat

#### Custom Bootups

Users can add up to five custom AVI startup animations directly under:

`USER/STARTUP_ANIMATIONS/`

Supported filenames:

- `Custom_Bootup.AVI`
- `Custom_Bootup_2.AVI`
- `Custom_Bootup_3.AVI`
- `Custom_Bootup_4.AVI`
- `Custom_Bootup_5.AVI`

The **Custom Bootups** submenu only appears when at least one supported custom
AVI is present.

### Runtime and Memory Design

Choosing an animation loads a small runtime (`STARTUP_RUNTIME.min.js`) that
wraps the OS function `playBootAnimation`, so that the stock boot movie
(`BOOT/BOOT.avi`) is replaced by the chosen file. The change lives in memory, so
it lasts until the Pip-Boy restarts. Choosing **Default Bootup** puts the stock
function back.

Only animations whose `.avi` file is on the SD card are listed.

### Notes

- The startup AVIs are optional and large, so install only the animations you
  want. The app lists only the ones that are on the SD card.
- Custom Bootups are your own AVI files; they are not part of this app.

### Credits

@LlamaYeYe
