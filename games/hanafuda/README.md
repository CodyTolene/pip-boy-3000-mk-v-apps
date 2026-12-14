# Hanafuda

### Info

**Author:** Theeohn

**Website(s):**

- [Theeohn's YouTube Channel](https://www.youtube.com/@TheeohnM)
- [Theeohn's GitHub](https://github.com/Theeohn)
- [Pip-Boy](https://www.Pip-Boy.com)
- [Pip-Boy 3000 Mk V Apps](https://github.com/CodyTolene/pip-boy-3000-mk-v-apps)
- [Hanafuda for the Pip-Boy 3000A](https://github.com/Theeohn/Hanafuda-3000a)

### Description

Koi-Koi, the classic two-player Hanafuda game, against a CPU opponent. Built in
the spirit of the small-screen Hanafuda games of the Game Boy Color era, for the
Pip-Boy 3000 Mk V: two wheels, a full deck of real card art, and nothing wasted.

Match cards by month to capture them, build yaku from your captures, then
decide: call **KOI-KOI** and push your luck for more, or call **SHOBU** and take
the points now. Play a 3, 6 or 12 month match. Both players start with 1000 mon
and the month's winner takes their points from the loser.

- All 48 cards drawn from real Hanafuda art, read from the SD card one card at a
  time so the game stays light on memory.
- Every classic yaku: Gokou, Shikou, Ame-Shikou, Sankou, Hanami-zake,
  Tsukimi-zake, Ino-Shika-Cho, Akatan, Aotan, Tane, Tanzaku and Kasu.
- 7+ point wins and beating a Koi-Koi each double the payout.
- A CPU that plays for its own yaku, blocks yours, and calls Koi-Koi when it
  thinks it is safe.
- A built-in HOW TO PLAY guide that shows the cards for every yaku.

### Controls

Title screen:

| Input                   | Action                                                    |
| ----------------------- | --------------------------------------------------------- |
| Top-left knob (rotate)  | Moves between PLAY, the match length and HOW TO PLAY.     |
| Top-left knob (press)   | Selects; on the match length, steps it to the next value. |
| Top-right knob (rotate) | Changes the match length (3, 6 or 12 months).             |

At the table, the wheels work like a D-pad with one cursor:

| Input                    | Action                                                                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Top-left knob (rotate)   | Moves up / down between the field's two rows and your hand. The card's name and type show under your score.                   |
| Top-right knob (rotate)  | Moves left / right, along your hand or along a row of field cards.                                                            |
| Top-left knob (press)    | On a hand card, plays it. On a field card, plays your card of that month onto it (if you hold two, the cursor jumps to them). |
| Top-left knob (hold)     | About half a second: views both players' captured cards, on your turn or at the Koi-Koi prompt. Press to return.              |
| Two matching field cards | Turn to choose which one to take and press to confirm.                                                                        |
| Yaku made                | Turn to choose **KOI-KOI** or **SHOBU (stop)** and press. When the CPU makes one, a box shows its yaku and its call.          |

Everywhere:

| Input                  | Action                    |
| ---------------------- | ------------------------- |
| Top-right knob (press) | Nothing.                  |
| Top-right torch button | Cycles screen brightness. |
| Power button           | Restarts the Pip-Boy.     |
| Mode dial              | Leaves the game.          |

### Rules

| Yaku          | Cards                          | Points     |
| ------------- | ------------------------------ | ---------- |
| Gokou         | All 5 Hikari                   | 10         |
| Shikou        | 4 Hikari, without the Rain Man | 8          |
| Ame-Shikou    | 4 Hikari, with the Rain Man    | 7          |
| Sankou        | 3 Hikari, without the Rain Man | 5          |
| Hanami-zake   | Cherry Curtain + Sake Cup      | 5          |
| Tsukimi-zake  | Pampas Moon + Sake Cup         | 5          |
| Ino-Shika-Cho | Boar + Deer + Butterflies      | 5          |
| Akatan        | The 3 poem ribbons             | 5          |
| Aotan         | The 3 blue ribbons             | 5          |
| Tane          | Any 5 animal cards             | 1, +1 each |
| Tanzaku       | Any 5 ribbons                  | 1, +1 each |
| Kasu          | Any 10 plain cards             | 1, +1 each |

If both hands run out and nobody has stopped with a yaku, the month is a draw.
The winner of a month leads the next one. The match ends after the last month,
or as soon as either player reaches 0 mon.

### License

This game is licensed under the MIT License. See
[MIT](https://opensource.org/license/mit/) for more information.

`SPDX-License-Identifier: MIT`
