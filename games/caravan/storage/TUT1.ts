/*
 * TUT, piece 2 of 2 (see TUT.ts). CORE.ts's run() evals it after the piece before it.
 */
declare const ps: CaravanCore['ps'];
declare const fb: CaravanCore['fb'];
declare const rl: CaravanCore['rl'];
declare const hd: CaravanCore['hd'];
declare const tx: CaravanCore['tx'];
declare const fl: CaravanCore['fl'];
declare const ld: CaravanCore['ld'];
declare const P: "STARTING HAND^Start with 8 cards.|All 3 caravans begin empty.|Opening: play A-10 once|into EACH empty caravan.~CHOOSE A CARAVAN^After choosing Play Card,|turn EITHER wheel.|Choose one of 3 caravans.|LEFT press places the card.~CURRENT SCROLLING^Turn EITHER wheel through your hand.|From card 1, turn LEFT -> tracks.|Scroll all 3 caravan tracks.|Past track 3 -> cards again.~OPENING RULE^Only A-10 may open a caravan.|Play one number into each first.|Occupied opening lane = INVALID.|Discard/redraw is allowed.~ACE^Ace is worth 1 point.|It counts as a number card.|It can open an empty caravan.~KING^Attach King to any number card.|It doubles that card's value.|Kings can target either board.~QUEEN^Attach Queen to a number card.|On the lead card it changes suit|and reverses caravan direction.~JACK^Attach Jack to any number card.|It removes that number card|and all face cards attached to it.|Jacks can target either board.~JOKER^Joker on Ace removes its suit.|Joker on 2-10 removes that rank.|Jokers can target either board.~CARD ACTION^Select a card in your hand.|LEFT press opens its action menu.|Choose Play Card, Discard,|or Cancel with either wheel.~DISCARD CARD^Choose Discard Card to throw away|the selected card and redraw.|LEFT press confirms the action.~TRACK ACTION^From card 1, scroll LEFT to tracks.|Scroll among all 3 caravan tracks.|LEFT press: Disband / Cancel.|Past track 3 returns to hand.~FACE CARD TARGETING^Play a face card, then choose|YOUR board or the opponent board.|Either wheel scrolls targets.|LEFT press places the face card.~SOLD AND WINNING^A caravan total of 21-26 is SOLD.|Higher SOLD total wins that lane.|Win at least 2 of the 3 lanes.|Equal totals remain tied.~DECK EXHAUSTION^If your deck AND hand are empty,|you lose unless that last move|already won the match.~CURRENT END FLOW^Bet: Auto-Match / Raise / Accept.|Win: music fades, then Game Over Win.|Results follows the win sound.|Cap animation follows cap audio.~ZERO-CAP STATES^You at 0: Not enough caps...CLICK HERE!|Opponent at 0: GET OUT! then menu.|Next Play says opponent has no caps.|CLICK HERE resets both bankrolls.~TUTORIAL COMPLETE^Current scrolling, face cards,|Results flow, and zero-cap states|are covered. Deals are randomized.|LEFT press returns to Caravan.";
declare let n: number;
declare let $r: CaravanScene | 0;

function draw(): void {
  let s = 0,
    e: number,
    p: string,
    i: number,
    l: number,
    y = 116;
  for (i = 0; i < n; i++) s = P.indexOf('~', s) + 1;
  e = P.indexOf('~', s);
  p = P.substring(s, e < 0 ? P.length : e);
  i = p.indexOf('^');
  hd('CARAVAN', 'TUTORIAL');
  // 18 marks: the page that is open is bright
  for (l = 0; l < 18; l++)
    fb(24 + l * 20, 54, 24 + l * 20 + 14, 58, l === n ? 3 : l < n ? 2 : 1);
  tx(p.substring(0, i), 200, 80, 23, 2, 0);
  rl(28, 372, 98, 3);
  p.substring(i + 1)
    .split('|')
    .forEach(function (t) {
      tx(t, 36, y, 16, 2, -1);
      y += 28;
    });
  rl(28, 372, 232, 3);
  tx(
    n === 17
      ? 'LEFT PRESS: RETURN     TURN: REVIEW'
      : 'LEFT PRESS: CONTINUE     TURN: REVIEW',
    200,
    256,
    16,
    2,
    0,
  );
  fl();
}
function move(d: number): void {
  n += d > 0 ? 1 : -1;
  if (n < 0) n = 17;
  if (n > 17) n = 0;
  ps(0);
  draw();
}
function k(d: number): void {
  if (d) {
    move(d);
    return;
  }
  ps(1);
  if (n === 17) {
    ld('MENU.JS', { e: 1 });
    return;
  }
  n++;
  draw();
}
draw();
$r = {
  k: k,
  rm: function (): void {
    // nothing to take down
  },
};
