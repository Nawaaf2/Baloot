// --- rules.js ---
// قوانين اللعب والحساب. عدّل هنا إذا قوانين مجلسكم تختلف
// trump = نوع الحكم، أو null يعني صن
const PLAIN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const TRUMP_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const PLAIN_POINTS = { A: 11, '10': 10, K: 4, Q: 3, J: 2 };
const TRUMP_POINTS = { J: 20, '9': 14, A: 11, '10': 10, K: 4, Q: 3 };
let WIN_SCORE = 152;

const teamOf = player => player % 2; // 0 = أنت وخويك
const points = (c, trump) => (c.suit === trump ? TRUMP_POINTS : PLAIN_POINTS)[c.rank] || 0;
const strength = (c, trump) => (c.suit === trump ? TRUMP_ORDER : PLAIN_ORDER).indexOf(c.rank);

function beats(a, b, trump) {
  if (a.suit === b.suit) return strength(a, trump) > strength(b, trump);
  return a.suit === trump;
}

// trick = [{player, card}]
function winningPlay(trick, trump) {
  return trick.reduce((best, p) => (beats(p.card, best.card, trump) ? p : best));
}

let CLOSED = false; // لعب مغلق: ما تبدأ بحكم إذا عندك غيره
function legalCards(hand, trick, trump, player) {
  if (!trick.length) {
    const other = hand.filter(c => c.suit !== trump);
    return CLOSED && trump && other.length ? other : hand;
  }
  const lead = trick[0].card.suit;
  const follow = hand.filter(c => c.suit === lead);
  if (!follow.length) { // الدق إجباري إذا الأكلة للخصم
    const best = winningPlay(trick, trump);
    const trumps = hand.filter(c => c.suit === trump);
    if (!trumps.length || teamOf(best.player) === teamOf(player)) return hand;
    const over = trumps.filter(c => beats(c, best.card, trump));
    return over.length ? over : hand;
  }
  if (lead !== trump) return follow;
  const best = winningPlay(trick, trump);
  const over = follow.filter(c => beats(c, best.card, trump));
  return over.length ? over : follow;
}

// حساب الجولة: الورق + المشاريع + البلوت + الدبل/القهوة
function roundScore(abnat, tricks, trump, buyer, projects, baloot, mult = 1) {
  const team = teamOf(buyer), other = 1 - team;
  const all = trump ? 16 : 26;
  const total = [0, 0];
  const kaboot = tricks.indexOf(8);

  if (kaboot >= 0) {
    const base = ((trump ? 25 : 44) + projects[kaboot]) * (mult > 1 ? mult : 1);
    total[kaboot] = mult === 'qahwa' ? WIN_SCORE : base + baloot[kaboot];
    const counted = [0, 0];
    counted[kaboot] = projects[kaboot];
    baloot = [0, 1].map(t => t === kaboot ? baloot[t] : 0);
    return { total, projects: counted, baloot, kaboot: true, lost: kaboot !== team, mult };
  }

  const mine = trump ? Math.ceil(abnat[team] / 10 - 0.5) : (abnat[team] % 10 === 5 ? abnat[team] : Math.round(abnat[team] / 10) * 10) / 5;
  const cards = [0, 0];
  cards[team] = mine;
  cards[other] = all - mine;

  const sum = t => cards[t] + projects[t] + baloot[t];
  // التعادل ما يخسّر المشتري، وفي الدبل يخسر آخر من رفع
  const lost = sum(team) < sum(other) || (sum(team) === sum(other) && mult === 3);
  let counted = [...projects];

  if (lost) { // الخصم ياخذ الجولة كاملة مع المشاريع
    cards[other] = all;
    cards[team] = 0;
    counted = [0, 0];
    counted[other] = projects[0] + projects[1];
  }

  if (mult === 'qahwa') {
    const winner = lost ? other : team;
    total[winner] = WIN_SCORE;
  } else if (mult > 1) {
    const winner = lost ? other : team;
    total[winner] = all * mult + (projects[0] + projects[1]) * (mult === 2 ? 2 : 1) + baloot[winner];
    total[1 - winner] = baloot[1 - winner];
  } else {
    [0, 1].forEach(t => { total[t] = cards[t] + counted[t] + baloot[t]; });
  }

  return { total, projects: counted, baloot, kaboot: false, lost, mult };
}


