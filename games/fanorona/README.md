# Fanorona

### Info

**Author:** Theeohn

**Website(s):**

- [Theeohn's YouTube Channel](https://www.youtube.com/@TheeohnM)
- [Theeohn's GitHub](https://github.com/Theeohn)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Fanorona for the Pip-Boy 3000A](https://github.com/Theeohn/Fanorona)

### Description

An abstract strategy board game for 2 players, similar to checkers. Originates
from Madagascar. Play against the CPU, or pass the Pip-Boy between two players.

### Controls

| Input                   | Action                                                                     |
| ----------------------- | -------------------------------------------------------------------------- |
| Top-left knob (rotate)  | Moves the selector up and down on the board, or through the title menu.    |
| Top-left knob (press)   | Confirms the title menu, selects a piece or a move, or restarts when over. |
| Top-right knob (rotate) | Moves the selector left and right on the board, or through the title menu. |
| Top-right torch button  | Cycles screen brightness.                                                  |
| Power button            | Restarts the Pip-Boy.                                                      |
| Mode dial               | Leaves the game.                                                           |

When a move can capture in both directions (approach and withdrawal), turn
either wheel to choose which line is captured, then press to confirm.

The Pip-Boy won't go to sleep on its own during a game. Your sleep setting is
put back when you leave.

### How to Play

- Move a piece one step along a line to the empty point next to it.
- **Approach:** moving towards an enemy piece captures it and every enemy piece
  in an unbroken line behind it.
- **Withdrawal:** moving away from an enemy piece captures it and the line
  behind it.
- If any capture is possible, you must capture.
- After a capture, the same piece must keep capturing if it can, but never in
  the same direction twice in a row or back to a point it has already visited.
- Capture all of the other side's pieces, or leave them with no moves, to win.

### Credits

- Claude threw most of this together, I'm no programmer but I edited a lot by
  hand.

### License

Copyright (C) 2026 Theeohn Megistus

This game is free software, licensed under the GNU Affero General Public
License, version 3 or (at your option) any later version. It comes with no
warranty. See the [LICENSE](LICENSE) file or
[GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html) for the full terms.

`SPDX-License-Identifier: AGPL-3.0-or-later`
