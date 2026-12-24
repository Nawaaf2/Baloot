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

// الإكه: أكبر ورقة باقية من نوع غير الحكم. played = الأوراق اللي نزلت قبل
function isEkka(card, trump, played) {
  if (!trump || card.suit === trump) return false;
  return PLAIN_ORDER.slice(strength(card, trump) + 1).every(r => played.has(card.suit + r));
}

// حساب الجولة حسب اللائحة (البنود 4 و5 و7)
function roundScore(abnat, tricks, trump, buyer, projects, baloot, mult = 1, reverseKaboot = false) {
  const team = teamOf(buyer), other = 1 - team;
  const all = trump ? 16 : 26;
  const total = [0, 0];
  const winAll = w => { // مضاعفة: المشاريع تتضاعف في الدبل بس، والبلوت ما يتضاعف
    total[w] = mult === 'qahwa' ? WIN_SCORE : all * mult + (projects[0] + projects[1]) * (mult === 2 ? 2 : 1) + baloot[w];
    total[1 - w] = baloot[1 - w];
  };

  const kaboot = tricks.indexOf(8);
  if (kaboot >= 0) { // الكبوت ما يتضاعف (7-7)
    const base = reverseKaboot && kaboot !== team ? 88 : (trump ? 25 : 44);
    const counted = [0, 0], bal = [0, 0];
    counted[kaboot] = projects[kaboot];
    bal[kaboot] = baloot[kaboot];
    total[kaboot] = mult === 'qahwa' ? WIN_SCORE : base + counted[kaboot] + bal[kaboot];
    return { total, projects: counted, baloot: bal, kaboot: true, lost: kaboot !== team, mult };
  }

  // العد لغير المشتري (4-10): في الصن الخمسة بواحد، وفي الحكم بصفر
  const x = abnat[other];
  const cards = [0, 0];
  cards[other] = trump ? Math.ceil(x / 10 - 0.5) : (x % 10 === 5 ? x / 5 : Math.round(x / 10) * 2);
  cards[team] = all - cards[other];

  // الخسارة تتحدد بالأبناط: كل نقطة مشروع = 10 في الحكم و5 في الصن
  const weight = t => abnat[t] + projects[t] * (trump ? 10 : 5) + baloot[t] * 10;
  // التعادل: بدون دبل كل فريق ياخذ نقاطه، ومع دبل أو أعلى يخسر اللي قال دبل (خصم المشتري)
  let lost = weight(other) > weight(team);
  // 4-7: خمسين في الحكم تخسّر من 56
  if (trump && projects[other] === 5 && !baloot[0] && !baloot[1] && abnat[other] >= 56) lost = true;

  let counted = [...projects];
  if (lost) {
    cards[other] = all;
    cards[team] = 0;
    counted = [0, 0];
    counted[other] = projects[0] + projects[1];
  }
  if (mult === 1) [0, 1].forEach(t => { total[t] = cards[t] + counted[t] + baloot[t]; });
  else winAll(lost ? other : team);
  return { total, projects: counted, baloot, kaboot: false, lost, mult };
}
