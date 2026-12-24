// --- bots.js ---
// عقل اللاعبين الآليين (مطور)
function botBid(hand, faceCard, round) {
  const cards = [...hand, faceCard];

  const aces = cards.filter(c => c.rank === 'A').length;
  const tens = cards.filter(c => c.rank === '10').length;
  const sunScore = aces * 3 + tens * 1.5;
  if (aces >= 3 || (aces >= 2 && sunScore >= 9)) {
    if (round === 1 && !['A', '10'].includes(faceCard.rank) && aces >= 2) {
      return { type: 'ashkal' };
    }
    return { type: 'sun' };
  }

  const suits = round === 1 ? [faceCard.suit] : SUITS.filter(s => s !== faceCard.suit);
  let bestSuit = null, bestPower = 0;
  for (const suit of suits) {
    const mine = cards.filter(c => c.suit === suit);
    const sideAces = cards.filter(c => c.suit !== suit && c.rank === 'A').length;
    const power = mine.reduce((s, c) => s + ({ J: 4, '9': 3, A: 2, '10': 1 }[c.rank] || 0), mine.length + sideAces);
    if (power > bestPower) { bestPower = power; bestSuit = suit; }
  }
  if (bestPower >= 8) return { type: 'hokm', suit: bestSuit };
  return { type: 'pass' };
}

function botDouble(hand, trump, levelMult) {
  const trumps = hand.filter(c => c.suit === trump);
  const hasJ = trumps.some(c => c.rank === 'J');
  const has9 = trumps.some(c => c.rank === '9');
  const sideAces = hand.filter(c => c.suit !== trump && c.rank === 'A').length;
  if (levelMult === 2) return trumps.length >= 4 && (hasJ || has9) && sideAces >= 1;
  if (levelMult === 3) return trumps.length >= 5 && hasJ && has9;
  return false;
}

function botCard(hand, trick, trump, player, buyer) {
  const legal = [...legalCards(hand, trick, trump, player)]
    .sort((a, b) => points(a, trump) - points(b, trump) || strength(a, trump) - strength(b, trump));

  if (legal.length === 1) return legal[0];

  if (!trick.length) {
    if (trump && teamOf(player) === teamOf(buyer)) {
      const trumpJ = legal.find(c => c.suit === trump && c.rank === 'J');
      if (trumpJ) return trumpJ;
    }
    const sideAce = legal.find(c => c.rank === 'A' && c.suit !== trump);
    if (sideAce) return sideAce;
    const nonTrump = legal.find(c => c.suit !== trump);
    return nonTrump || legal[0];
  }

  const best = winningPlay(trick, trump);
  const partnerWinning = teamOf(best.player) === teamOf(player);
  const isLast = trick.length === 3;

  if (partnerWinning) {
    const safe = isLast || (trump ? (best.card.suit === trump && best.card.rank === 'J') : best.card.rank === 'A');
    if (safe) {
      const highNonTrump = [...legal].reverse().find(c => c.suit !== trump && points(c, trump) >= 10);
      if (highNonTrump) return highNonTrump;
    }
    return legal[0];
  }

  const winners = legal.filter(c => beats(c, best.card, trump));
  if (winners.length) {
    if (isLast) return winners[0];
    return winners[winners.length - 1];
  }

  const dump = legal.find(c => c.suit !== trump);
  return dump || legal[0];
}


