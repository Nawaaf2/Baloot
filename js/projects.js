// --- projects.js ---
// المشاريع: سرا، خمسين، مية، أربعمية، بلوت
const SEQ = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function findProjects(hand, trump) {
  const list = [];
  let rest = [...hand];
  const add = (name, level, top, cards) => {
    const table = trump ? { 'سرا': 2, 'خمسين': 5, 'مية': 10 } : { 'سرا': 4, 'خمسين': 10, 'مية': 20, 'أربعمية': 40 };
    list.push({ name, level, top, cards, value: table[name] });
  };
  for (const rank of ['A', 'K', 'Q', 'J', '10']) {
    const four = rest.filter(c => c.rank === rank);
    if (four.length < 4) continue;
    if (rank === 'A' && !trump) add('أربعمية', 4, 7, four);
    else add('مية', 3, ['10', 'J', 'Q', 'K', 'A'].indexOf(rank), four);
    rest = rest.filter(c => c.rank !== rank);
  }
  for (const suit of SUITS) {
    const cards = rest.filter(c => c.suit === suit).sort((a, b) => SEQ.indexOf(b.rank) - SEQ.indexOf(a.rank));
    let run = [];
    cards.forEach((c, i) => {
      run.push(c);
      const next = cards[i + 1];
      if (next && SEQ.indexOf(c.rank) - SEQ.indexOf(next.rank) === 1) return;
      while (run.length >= 3) {
        const part = run.splice(0, 5);
        const level = Math.min(part.length, 5) - 2;
        add(['سرا', 'خمسين', 'مية'][level - 1], level, level === 3 ? 20 : 0, part); // المية المتسلسلة أقوى، والمتساوي للي قال أول
      }
      run = [];
    });
  }
  return list;
}

function scoreProjects(projects, first) {
  let best = null;
  for (let i = 0; i < 4; i++) {
    const player = (first + i) % 4; // الأقرب ليمين الموزع
    for (const p of projects[player]) {
      if (!best || p.level > best.level || (p.level === best.level && p.top > best.top)) best = { ...p, player };
    }
  }
  const points = [0, 0];
  if (best) projects.forEach((list, p) => {
    if (teamOf(p) === teamOf(best.player)) list.forEach(x => { points[teamOf(p)] += x.value; });
  });
  return points;
}

function hasBaloot(hand, projects, trump) {
  const pair = c => c.suit === trump && (c.rank === 'K' || c.rank === 'Q');
  return hand.filter(pair).length === 2 && !projects.some(p => p.name === 'مية' && 'KQ'.includes(p.cards[0].rank) && p.cards.every(c => c.rank === p.cards[0].rank));
}


