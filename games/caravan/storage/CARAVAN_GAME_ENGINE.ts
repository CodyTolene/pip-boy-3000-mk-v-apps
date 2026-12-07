/*
 * CARAVAN - rules and computer player
 *
 * A card is one byte: rank in the low four bits (1 ace, 2-10, 11 jack,
 * 12 queen, 13 king, 14 joker) and suit in the next two. A caravan is an
 * array of cards in which every number card is followed by the face cards
 * attached to it. The module keeps no match state: it returns an array of
 * functions (see CaravanEngine) that work on the caravans they are given.
 */
(Pip as CaravanPip).caravanModule = function (): CaravanEngine {
  // State of the xorshift random number generator.
  let seed = ((Date.now() & 2147483647) ^ 1511508451) >>> 0;
  function rank(card: number): number {
    return card & 15;
  }
  function suit(card: number): number {
    return (card >> 4) & 3;
  }
  function isNumber(card: number): boolean {
    return rank(card) <= 10;
  }
  function lastNumberIndex(cards: CaravanCards): number {
    for (let k = cards.length - 1; k >= 0; k--)
      if (isNumber(cards[k])) return k;
    return -1;
  }
  // Index just past the number card at `index` and its face cards.
  function groupEnd(cards: CaravanCards, index: number): number {
    let end = index + 1;
    while (end < cards.length && !isNumber(cards[end])) end++;
    return end;
  }
  // Removes the number card at `index` and its face cards.
  function removeGroup(cards: CaravanCards, index: number): void {
    const end = groupEnd(cards, index);
    const count = end - index;
    let k: number;
    let length: number;
    if (count <= 0) return;
    length = cards.length - count;
    for (k = end; k < cards.length; k++) cards[k - count] = cards[k];
    while (cards.length > length) cards.pop();
  }
  // Value of the number card at `index`, doubled by each king on it.
  function cardValue(cards: CaravanCards, index: number): number {
    if (index < 0 || index >= cards.length || !isNumber(cards[index])) return 0;
    let value = rank(cards[index]);
    for (let k = index + 1; k < cards.length && !isNumber(cards[k]); k++)
      if (rank(cards[k]) === 13) value <<= 1;
    return value;
  }
  // 1 if the caravan's numbers are going up, -1 down, 0 not decided yet.
  // Each queen on the last number card reverses it.
  function direction(cards: CaravanCards): number {
    let previous = -1;
    let last = -1;
    let dir = 0;
    for (let k = 0; k < cards.length; k++)
      if (isNumber(cards[k])) {
        previous = last;
        last = k;
      }
    if (previous >= 0 && last >= 0) {
      const lastRank = rank(cards[last]);
      const previousRank = rank(cards[previous]);
      if (lastRank > previousRank) dir = 1;
      else if (lastRank < previousRank) dir = -1;
    }
    if (last >= 0 && dir) {
      const end = groupEnd(cards, last);
      for (let k = last + 1; k < end; k++)
        if (rank(cards[k]) === 12) dir = -dir;
    }
    return dir;
  }
  function updateDirections(
    playerCaravans: CaravanCaravans,
    cpuCaravans: CaravanCaravans,
    playerDirections: CaravanDirections,
    cpuDirections: CaravanDirections,
  ): void {
    for (let lane = 0; lane < 3; lane++) {
      playerDirections[lane] = direction(playerCaravans[lane]);
      cpuDirections[lane] = direction(cpuCaravans[lane]);
    }
  }
  // Puts a face card after the number card at `index` and its face cards.
  function attachFace(cards: CaravanCards, index: number, card: number): void {
    const end = groupEnd(cards, index);
    let k: number;
    cards.push(card);
    for (k = cards.length - 1; k > end; k--) cards[k] = cards[k - 1];
    cards[end] = card;
  }
  // Joker: removes every number card of the given rank (or suit), except
  // the one the joker was played on.
  function jokerSweep(
    cards: CaravanCards,
    jokerCards: CaravanCards,
    jokerIndex: number,
    targetRank: number,
    targetSuit: number,
    bySuit: boolean,
  ): void {
    for (let k = cards.length - 1; k >= 0; k--) {
      if (!isNumber(cards[k])) continue;
      if (cards === jokerCards && k === jokerIndex) continue;
      if (
        bySuit ? suit(cards[k]) === targetSuit : rank(cards[k]) === targetRank
      )
        removeGroup(cards, k);
    }
  }
  function random(): number {
    if (!seed) seed = 1831565813;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  }
  // Value of a caravan.
  function total(cards: CaravanCards): number {
    let k = 0;
    let sum = 0;
    while (k < cards.length) {
      const cardRank = rank(cards[k]);
      if (cardRank <= 10) {
        let value = cardRank;
        k++;
        while (k < cards.length && rank(cards[k]) > 10) {
          if (rank(cards[k]) === 13) value <<= 1;
          k++;
        }
        sum += value;
      } else k++;
    }
    return sum;
  }
  // True until each of the three caravans has had its opening card.
  function isOpening(caravans: CaravanCaravans): boolean {
    return !(
      caravans.openingComplete ||
      (caravans[0].length && caravans[1].length && caravans[2].length)
    );
  }
  function lastRank(cards: CaravanCards): number {
    const index = lastNumberIndex(cards);
    return index >= 0 ? rank(cards[index]) : 0;
  }
  function countNumbers(cards: CaravanCards): number {
    let count = 0;
    for (let k = 0; k < cards.length; k++) if (isNumber(cards[k])) count++;
    return count;
  }
  // Suit of the last number card, or of the last queen played on it.
  function currentSuit(cards: CaravanCards): number {
    const index = lastNumberIndex(cards);
    if (index < 0) return 0;
    let cardSuit = suit(cards[index]);
    const end = groupEnd(cards, index);
    for (let k = index + 1; k < end; k++)
      if (rank(cards[k]) === 12) cardSuit = suit(cards[k]);
    return cardSuit;
  }
  // May the number card be played on the caravan?
  function canPlayNumber(
    caravans: CaravanCaravans,
    directions: CaravanDirections,
    lane: number,
    card: number,
  ): number | boolean {
    const cards = caravans[lane];
    const cardRank = rank(card);
    if (isOpening(caravans)) return cardRank <= 10 && !cards.length;
    if (cardRank > 10) return 0;
    if (!cards.length) return 1;
    const last = lastRank(cards);
    if (cardRank === last) return 0;
    if (countNumbers(cards) === 1) return 1;
    if (suit(card) === currentSuit(cards)) return 1;
    const dir = directions[lane];
    return dir > 0 ? cardRank > last : dir < 0 ? cardRank < last : 1;
  }
  // Compares two caravans: 1 if the first one wins the lane, -1 if the
  // second one does, 0 if neither is sold or they are tied.
  function compareTotals(first: number, second: number): number {
    const firstSold = first >= 21 && first <= 26;
    const secondSold = second >= 21 && second <= 26;
    if (!firstSold && !secondSold) return 0;
    if (firstSold && !secondSold) return 1;
    if (!firstSold && secondSold) return -1;
    if (first === second) return 0;
    return first > second ? 1 : -1;
  }
  function playJoker(
    cards: CaravanCards,
    index: number,
    card: number,
    playerCaravans: CaravanCaravans,
    cpuCaravans: CaravanCaravans,
    playerDirections: CaravanDirections,
    cpuDirections: CaravanDirections,
  ): void {
    process.memory(true);
    const targetRank = rank(cards[index]);
    const targetSuit = suit(cards[index]);
    const bySuit = targetRank === 1;
    attachFace(cards, index, card);
    for (let lane = 0; lane < 3; lane++) {
      jokerSweep(
        playerCaravans[lane],
        cards,
        index,
        targetRank,
        targetSuit,
        bySuit,
      );
      jokerSweep(
        cpuCaravans[lane],
        cards,
        index,
        targetRank,
        targetSuit,
        bySuit,
      );
    }
    updateDirections(
      playerCaravans,
      cpuCaravans,
      playerDirections,
      cpuDirections,
    );
  }
  return [
    isNumber,
    isOpening,
    function (cards: CaravanCards): number {
      let count = 0;
      for (let k = 0; k < cards.length; k++) if (isNumber(cards[k])) count++;
      return count;
    },
    function (cards: CaravanCards, position: number): number {
      let count = 0;
      for (let k = 0; k < cards.length; k++)
        if (isNumber(cards[k])) {
          if (count === position) return k;
          count++;
        }
      return -1;
    },
    canPlayNumber,
    function (
      caravans: CaravanCaravans,
      directions: CaravanDirections,
      lane: number,
      card: number,
    ): void {
      caravans[lane].push(card);
      directions[lane] = direction(caravans[lane]);
      if (
        !caravans.openingComplete &&
        caravans[0].length &&
        caravans[1].length &&
        caravans[2].length
      )
        caravans.openingComplete = 1;
    },
    function (
      caravans: CaravanCaravans,
      directions: CaravanDirections,
      lane: number,
      baseIndex: number,
      card: number,
      playerCaravans: CaravanCaravans,
      cpuCaravans: CaravanCaravans,
      playerDirections: CaravanDirections,
      cpuDirections: CaravanDirections,
    ): number {
      const cards = caravans[lane];
      if (
        baseIndex < 0 ||
        baseIndex >= cards.length ||
        !isNumber(cards[baseIndex])
      )
        return 0;
      if (rank(card) === 14)
        playJoker(
          cards,
          baseIndex,
          card,
          playerCaravans,
          cpuCaravans,
          playerDirections,
          cpuDirections,
        );
      else if (rank(card) === 11) {
        removeGroup(cards, baseIndex);
        updateDirections(
          playerCaravans,
          cpuCaravans,
          playerDirections,
          cpuDirections,
        );
      } else {
        attachFace(cards, baseIndex, card);
        directions[lane] = direction(cards);
      }
      return 1;
    },
    function (
      playerCaravans: CaravanCaravans,
      cpuCaravans: CaravanCaravans,
      turnCount: number,
      playerHand: CaravanCards,
      cpuHand: CaravanCards,
    ): CaravanOutcome {
      let decided = 0;
      let playerLanes = 0;
      let cpuLanes = 0;
      for (let lane = 0; lane < 3; lane++) {
        const result = compareTotals(
          total(playerCaravans[lane]),
          total(cpuCaravans[lane]),
        );
        if (result) decided++;
        if (result > 0) playerLanes++;
        if (result < 0) cpuLanes++;
      }
      if (decided === 3) {
        if (playerLanes >= 2) return 'PLAYER';
        if (cpuLanes >= 2) return 'CPU';
      }
      if (turnCount > 120 || (!playerHand.length && !cpuHand.length))
        return playerLanes > cpuLanes
          ? 'PLAYER'
          : cpuLanes > playerLanes
            ? 'CPU'
            : 'DRAW';
      return '';
    },
    function (cpuDeck: number): Uint8Array {
      const deck = new Uint8Array(54);
      const suitShift = cpuDeck ? 1 : 0;
      let k = 0;
      for (let cardSuit = 0; cardSuit < 4; cardSuit++)
        for (let cardRank = 1; cardRank <= 13; cardRank++)
          deck[k++] = (((cardSuit + suitShift) & 3) << 4) | cardRank;
      deck[k++] = ((cpuDeck ? 2 : 0) << 4) | 14;
      deck[k] = ((cpuDeck ? 3 : 1) << 4) | 14;
      return deck;
    },
    function (deck: Uint8Array): Uint8Array {
      for (let k = deck.length - 1; k > 0; k--) {
        const other = random() % (k + 1);
        const card = deck[k];
        deck[k] = deck[other];
        deck[other] = card;
      }
      return deck;
    },
    function (deck: Uint8Array): void {
      let numbers = 0;
      let source = 8;
      for (let k = 0; k < 8; k++) if (isNumber(deck[k])) numbers++;
      let target = 0;
      while (numbers < 3 && source < deck.length) {
        while (target < 8 && isNumber(deck[target])) target++;
        while (source < deck.length && !isNumber(deck[source])) source++;
        if (target >= 8 || source >= deck.length) break;
        const card = deck[target];
        deck[target] = deck[source];
        deck[source] = card;
        numbers++;
        target++;
        source++;
      }
    },
    function (): number {
      return 1500 + (random() % 1501);
    },
    function (
      hand: CaravanCards,
      cpuCaravans: CaravanCaravans,
      cpuDirections: CaravanDirections,
      playerCaravans: CaravanCaravans,
      playerDirections: CaravanDirections,
    ): number {
      let score: number;
      let best = -10000;
      let move = -1;
      if (isOpening(cpuCaravans)) {
        for (let handIndex = 0; handIndex < hand.length; handIndex++) {
          const card = hand[handIndex];
          if (isNumber(card))
            for (let lane = 0; lane < 3; lane++)
              if (!cpuCaravans[lane].length) {
                score = 3 * rank(card) + (random() & 7);
                if (score > best) {
                  best = score;
                  move = (handIndex << 13) | (lane << 10);
                }
              }
        }
        return move;
      }
      for (let lane = 0; lane < 3; lane++)
        if (total(cpuCaravans[lane]) > 26) {
          best = 70 + (random() & 7);
          move = -(lane + 2);
          break;
        }
      for (let handIndex = 0; handIndex < hand.length; handIndex++) {
        const card = hand[handIndex];
        const cardRank = rank(card);
        if (cardRank <= 10)
          for (let lane = 0; lane < 3; lane++) {
            if (!canPlayNumber(cpuCaravans, cpuDirections, lane, card))
              continue;
            const sum = total(cpuCaravans[lane]) + cardRank;
            score = sum > 26 ? -700 - sum : sum >= 21 ? 250 + sum : 3 * sum;
            score += random() & 7;
            if (score > best) {
              best = score;
              move = (handIndex << 13) | (lane << 10);
            }
          }
        else
          for (let board = 0; board < 2; board++)
            for (let lane = 0; lane < 3; lane++) {
              const cards = board ? playerCaravans[lane] : cpuCaravans[lane];
              const sum = total(cards);
              for (let k = 0; k < cards.length; k++) {
                if (!isNumber(cards[k])) continue;
                const value = cardValue(cards, k);
                let after: number;
                if (cardRank === 13) {
                  after = sum + value;
                  score = board
                    ? sum >= 21 && sum <= 26 && after > 26
                      ? 480 + sum
                      : 20
                    : after > 26
                      ? -520
                      : after >= 21
                        ? 320 + after
                        : 3 * after;
                } else if (cardRank === 11) {
                  after = sum - value;
                  score = board
                    ? sum >= 21 && sum <= 26
                      ? 430 + sum
                      : 35
                    : sum > 26 && after <= 26
                      ? 360
                      : sum >= 21 && sum <= 26
                        ? -220
                        : 25;
                } else if (cardRank === 12)
                  score =
                    board ||
                    k !== lastNumberIndex(cards) ||
                    rank(cards[cards.length - 1]) === 12
                      ? -300
                      : 55;
                else score = board ? 25 + 2 * value : -300;
                score += random() & 7;
                if (score > best) {
                  best = score;
                  move =
                    (handIndex << 13) | (board << 12) | (lane << 10) | (k + 1);
                }
              }
            }
      }
      return best < -200 ? -1 : move;
    },
  ];
};
