# Caravan

### Info

**Author:** LlamaYeYe

**Website(s):**

- [GitHub](https://github.com/LlamaYeYe)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Caravan for the Pip-Boy 3000](https://github.com/LlamaYeYe/CARAVAN)

### Description

A playable recreation of **Caravan from Fallout: New Vegas** for **The Wand
Company Pip-Boy 3000 Mk V**, designed around the device's limited Espruino
memory.

This is the Mk V version of the Caravan holotape for the Pip-Boy 3000 (Fallout 3
/ Fallout: New Vegas). The rules, opponents, bottle caps, tutorial and audio are
the same. The screens are laid out for the Mk V's 400x300 display, and both
wheels scroll.

### Controls

| Input                  | Action                                                |
| ---------------------- | ----------------------------------------------------- |
| Left wheel (rotate)    | Scroll menus, cards and targets.                      |
| Right wheel (rotate)   | Scroll menus, cards and targets, like the left wheel. |
| Left wheel (press)     | Open or confirm an action.                            |
| Left wheel (hold 2 s)  | Quit to INV > APPS.                                   |
| Top-right torch button | Cycles screen brightness.                             |
| Power button           | Puts the Pip-Boy to sleep as usual.                   |

In Volume Adjustment, either wheel changes the level while you are adjusting it.
The in-game **Rules / Controls** screen shows the same summary.

### Features

- Player-vs-CPU Caravan gameplay
- Randomized 54-card decks
- Number cards, Aces, Jacks, Queens, Kings, and Jokers
- Three caravans per player
- Ascending and descending caravan rules
- Same-suit override behavior
- 21–26 selling range
- Proper tie handling
- Two-of-three caravan win detection
- Disband Caravan support
- Opening discard/redraw support
- 14 randomized Fallout: New Vegas Caravan opponents
- Built-in Tutorial
- Caravan Rules / Controls screen
- Rematch support
- Challenge New Opponent
- Player and opponent bottle-cap bankrolls
- Betting limited by available bottle caps
- Bottle-cap reset flow when funds run out
- Animated win/loss Results screen
- Dedicated Game Over Win audio
- Configurable sound effects and background music
- Individual audio preview controls
- Persistent volume settings
- Low-memory menu and gameplay architecture designed for repeated matches

### Opponents

Caravan randomly selects from 14 Fallout: New Vegas Caravan players:

- Cliff Briscoe
- Dale Barton
- Ambassador Dennis Crocker
- Isaac
- Private Jake Erwin
- Johnson Nash
- Jules
- Keith
- Lacey
- Little Buster
- Quartermaster Mayes
- No-bark Noonan
- Ringo
- Jed Masterson

**Rematch** keeps the current opponent.

**Challenge New Opponent** selects a different opponent without requiring the
entire game to be reloaded.

### Instructions

Caravan includes the major card mechanics from Fallout: New Vegas:

- **Jack** removes a targeted numbered card and its attached face cards.
- **Queen** reverses caravan direction and changes its effective suit.
- **King** doubles the value of the targeted numbered card.
- **Joker** removes matching ranks or suits depending on the targeted card.

A caravan must total **21–26** and beat the opposing caravan to count as
**SOLD**. Equal totals remain tied.

The game determines the winner once one side controls at least two of the three
caravan lanes with no unresolved ties preventing the result.

The built-in **Tutorial** covers the major controls and gameplay rules: card
placement, caravan direction, same-suit overrides, selling caravans, Jacks,
Queens, Kings, Jokers, disbanding caravans, winning and losing, and bottle-cap
behavior. It uses a compact standalone renderer and can be left open without
running any background animation.

### Bottle Caps

The player and opponent both maintain their own bottle-cap totals, starting at
500 each.

Winning and losing updates each bankroll based on the current wager, and bets
cannot exceed the available funds of either side.

If the player runs out of caps, Caravan provides a reset flow that restores both
bankrolls so another game can be started. If the opponent runs out of caps,
Caravan prevents another match from starting until the bankrolls are reset.

### Results

The Results screen includes animated bottle-cap artwork for wins and losses.
Depending on the current bankroll and match state, it provides:

- **Rematch**
- **Challenge New Opponent**
- **Back**
- Bottle-cap reset / out-of-caps flows

The result artwork uses its own compact graphics bank,
`CARAVAN_RESULT_CAPS.bin`, so the result animation can run without loading the
larger gameplay graphics bank during an already memory-heavy transition.

### Low-Memory Runtime

Caravan is split into several modules for the Pip-Boy's constrained Espruino
environment. `app.js` is a small launcher that owns the screen buffer, the wheel
and torch input, the bottle-cap bankroll and the sound volume, and loads one
piece of the game at a time from `USER/CARAVAN/`.

The game uses cleanup, garbage collection, and memory defragmentation around the
heavier menu, gameplay, audio, and Results transitions. The Caravan Engine stays
loaded between matches instead of being rebuilt. When extra memory is needed for
the heavier menus such as **Volume Adjustment** or **Tutorial**, Caravan
releases the gameplay renderer and game audio, then loads them again when
gameplay resumes.

This allows repeated **Game → Results → Main Menu → Volume / Tutorial → Game**
cycles. Caravan does not write diagnostic log files during normal use.

### Audio

Caravan includes the Playing Card sound, Discard sound, Bottle Cap result audio,
Game Over Win sound and background music, each with a preview. Sound effects and
music have separate volume settings, and the settings are saved.

- **Background music:** _Lazy Day - Tired_ by Geoff Harvey from Pixabay
- **Playing Card and Discard sounds:** Alex from Pixabay
- **Bottle Cap result audio:** The Wand Company Pip-Boy 3000
- **Game Over Win audio:** Sound distributed from Wand Company MK V (TV Series)
  PIP-BOY

### Thank You

Holotape artwork by **Goji!**

He put work into the Caravan cover artwork and it turned out awesome.
