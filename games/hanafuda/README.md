# Hanafuda

### Info

**Author:** Theeohn

**Website(s):**

- [YouTube Channel](https://www.youtube.com/@TheeohnM)
- [GitHub](https://github.com/Theeohn)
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
- A match summary after the last month totals the mon won by each side.
- The Pip-Boy will not go to sleep on its own while the game runs; your sleep
  setting is put back when you leave.
- 7+ point wins and beating a Koi-Koi each double the payout.
- A CPU that plays for its own yaku, blocks yours, and calls Koi-Koi when it
  thinks it is safe.
- A built-in HOW TO PLAY guide that shows the cards for every yaku.

### Controls

| Input                  | Action                                                                                  |
| ---------------------- | --------------------------------------------------------------------------------------- |
| Left wheel (rotate)    | Title: choose PLAY, match length, HOW TO PLAY or EXIT. Table: move up / down.           |
| Left wheel (press)     | Title: select. Table: play a hand card, or play onto a field card. Confirm a choice.    |
| Left wheel (hold 0.5s) | Table: view both players' captured cards; press to return. Works at the Koi-Koi prompt. |
| Right wheel (rotate)   | Title: change the match length (3, 6 or 12). Table: move left / right, choose a card.   |
| Top-right torch button | Cycles screen brightness.                                                               |
| Title screen, EXIT     | Back to INV > APPS.                                                                     |
| Power button           | Sleeps the Pip-Boy (the game closes itself).                                            |

At the table the wheels work like a D-pad with one cursor. When a card matches
two field cards, turn to choose which one to take and press to confirm. When you
make a yaku, turn to choose **KOI-KOI** or **SHOBU (stop)** and press. When the
CPU makes one, a box shows its yaku and its call. The right wheel has no press.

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

### License(s)

This game is licensed under the MIT License. See
[MIT](https://opensource.org/license/mit/) for more information.

`SPDX-License-Identifier: MIT`
