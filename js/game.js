// --- game.js --- المضيف يشغّل اللعبة، وكل لاعب يشوفها من مقعده
let TURN_TIME = 15;
const BOTS = ['سعد', 'فهد', 'ناصر', 'تركي'];
const wait = ms => new Promise(r => setTimeout(r, ms));
const clean = n => String(n || '').replace(/[<>&"']/g, '').slice(0, 12) || 'لاعب';
const cid = c => c.suit + c.rank;
let G = null, seats = [null, null, null, null], pending = [], conns = new Map();
let peer = null, hostConn = null, isHost = true, room = '', myName = 'أنت';
// مقعد: null فاضي، 'bot'، 'host'، أو اتصال لاعب
const human = p => seats[p] && seats[p] !== 'bot';
const seatName = p => seats[p] === 'host' ? myName : human(p) ? seats[p].pname : BOTS[p];
function send(p, m) { if (seats[p] === 'host') handle(m); else if (human(p)) seats[p].send(m); }
const all = f => [0, 1, 2, 3].filter(human).forEach(p => send(p, f(p)));
const say = text => all(() => ({ t: 'say', text }));
const rot = (a, me) => [0, 1, 2, 3].map(i => a[(i + me) % 4]);
const flip = (a, me) => me % 2 ? [a[1], a[0]] : a;

function view(me) {
  const rel = p => p === null || p < 0 ? p : (p - me + 4) % 4;
  return {
    names: rot([0, 1, 2, 3].map(seatName), me), win: WIN_SCORE,
    hands: rot(G.hands.map((h, p) => p === me ? h : h.map(() => 0)), me),
    said: rot(G.said, me), dealer: rel(G.dealer), active: rel(G.active), buyer: rel(G.buyer),
    trick: G.trick.map(x => ({ player: rel(x.player), card: x.card })),
    faceCard: G.faceCard, reveal: G.reveal ? { ...G.reveal, player: rel(G.reveal.player) } : null, trump: G.trump, ashkal: G.ashkal, mult: G.mult, closed: G.closed, score: flip(G.score, me)
  };
}
const render = () => all(p => ({ t: 's', v: view(p) }));
function announce(p, text) { G.said[p] = text; say(`${seatName(p)}: ${text}`); all(() => ({ t: 'sfx' })); render(); }

// ينتظر رد لاعب، مع مهلة احتياطية لو انقطع
function ask(p, m, sec) {
  return new Promise(done => {
    let t = 0;
    pending[p] = v => { clearTimeout(t); pending[p] = null; done(v); };
    if (sec) t = setTimeout(() => pending[p]?.(null), sec * 1000 + 2500);
    send(p, { ...m, sec });
  });
}
async function choose(p, options, def) {
  const i = await ask(p, { t: 'ask', options: options.map(([l, v]) => [l, v.type]) }, TURN_TIME);
  return options[i]?.[1] ?? def;
}

async function askBid(p, round, canHokm, late = false) {
  const canAshkal = late;
  G.active = p; render();
  const pass = { type: 'pass' }, face = G.faceCard.suit;
  if (!human(p)) {
    await wait(600);
    const bid = botBid(G.hands[p], G.faceCard, round);
    if (!canHokm && bid.type === 'hokm') return pass;
    if ((!canHokm || !canAshkal) && bid.type === 'ashkal') return { type: 'sun' };
    return bid;
  }
  while (true) {
    const options = [['صن', { type: 'sun' }]];
    if (round === 1 && canHokm && canAshkal) options.push(['أشكل', { type: 'ashkal' }]);
    if (canHokm) options.push(round === 1 ? ['حكم ' + face, { type: 'hokm', suit: face }] : ['حكم ثاني', { type: 'menu' }]);
    options.push([round === 1 ? 'بس' : 'ولا', pass]);
    const bid = await choose(p, options, pass);
    if (bid.type !== 'menu') return bid;
    const picked = await choose(p, [...SUITS.filter(s => s !== face).map(suit => [suit + '\uFE0E', { type: 'hokm', suit }]), ['رجوع', { type: 'pass', back: true }]], pass);
    if (!picked.back) return picked;
  }
}

async function bidding() {
  for (const round of [1, 2]) {
    const pass = round === 1 ? 'بس' : 'ولا';
    G.said = []; render();
    for (let i = 1; i <= 4; i++) {
      const p = (G.dealer + i) % 4;
      const bid = await askBid(p, round, true, i >= 3);
      announce(p, { sun: 'صن', ashkal: 'أشكل', pass, hokm: (round === 1 ? 'حكم ' : 'حكم ثاني ') + bid.suit }[bid.type]);
      if (bid.type === 'sun' || bid.type === 'ashkal') return { buyer: p, trump: null, ashkal: bid.type === 'ashkal' };
      if (bid.type !== 'hokm') continue;
      for (let j = 1; j <= 3; j++) {
        const q = (p + j) % 4;
        if (G.faceCard.rank === 'A' && q !== (G.dealer + 1) % 4) continue;
        const next = await askBid(q, round, false);
        announce(q, next.type === 'sun' ? 'صن' : pass);
        if (next.type === 'sun') return { buyer: q, trump: null, ashkal: false };
      }
      if (round === 1 && (G.faceCard.rank !== 'A' || p === (G.dealer + 1) % 4)) {
        let sun;
        if (human(p)) { G.active = p; render(); sun = await choose(p, [['أكد حكم ' + bid.suit, { type: 'hokm' }], ['اقلبها صن', { type: 'sun' }]], {}); sun = sun.type === 'sun'; }
        else { await wait(600); sun = G.hands[p].filter(c => c.rank === 'A').length >= 2; }
        announce(p, sun ? 'صن' : 'أكدت حكم');
        if (sun) return { buyer: p, trump: null, ashkal: false };
      }
      return { buyer: p, trump: bid.suit, ashkal: false };
    }
  }
  return null;
}

async function doubling() {
  const b = teamOf(G.buyer);
  if (!G.trump && !(G.score[b] > 100 && G.score[1 - b] <= 100)) return 1;
  const levels = G.trump ? [[2, 'دبل'], [3, 'تربل'], [4, 'فور'], ['qahwa', 'قهوة']] : [[2, 'دبل']];
  let mult = 1, team = 1 - b;
  for (const [m, label] of levels) {
    let raised = false;
    for (const p of [team, team + 2]) {
      G.active = p; render();
      let ok;
      if (human(p)) ok = (await choose(p, [[label, { type: 'sun', ok: true }], ['لا', { type: 'pass' }]], {})).ok;
      else { await wait(450); ok = G.trump ? botDouble(G.hands[p], G.trump, m) : G.hands[p].filter(c => c.rank === 'A').length >= 3; }
      if (ok) {
        G.mult = mult = m; announce(p, label);
        if (G.trump && (m === 2 || m === 4)) {
          G.closed = human(p) ? (await choose(p, [['مفتوح', { type: 'sun' }], ['مغلق', { type: 'pass', c: true }]], {})).c === true
            : G.hands[p].filter(c => c.suit === G.trump).length < 2;
          CLOSED = G.closed;
          announce(p, label + (G.closed ? ' مغلق' : ' مفتوح'));
        }
        raised = true; team = 1 - team; break;
      }
    }
    if (!raised) break;
  }
  return mult;
}

async function playRound() {
  const deck = newDeck();
  const hands = [0, 1, 2, 3].map(() => deck.splice(0, 5));
  Object.assign(G, { hands, faceCard: deck.pop(), trick: [], said: [], buyer: null, trump: null, ashkal: false, mult: 1, closed: false, active: -1, qaid: null, fouls: [false, false], found: null, decl: [[], [], [], []], reveal: null, n: 0 });
  CLOSED = false;
  G.sawa = null;
  hands.forEach(h => sortHand(h, null));
  render();
  const contract = await bidding();
  if (!contract) { say('الكل قال ولا، نعيد التوزيع'); await wait(1200); return; }
  Object.assign(G, contract);
  G.mult = await doubling(); // قبل ما أحد يشوف ورقه الكامل
  const receiver = G.ashkal ? (G.buyer + 2) % 4 : G.buyer;
  hands.forEach((hand, p) => {
    if (p === receiver) hand.push(G.faceCard, ...deck.splice(0, 2));
    else hand.push(...deck.splice(0, 3));
    sortHand(hand, G.trump);
  });
  render();
  const buyerAce = hands[G.buyer].some(c => c.rank === 'A');
  const played = new Set();
  let projectTeam = -1;

  const first = (G.dealer + 1) % 4; // يمين الموزع يبدأ
  G.found = hands.map(h => findProjects(h, G.trump));
  G.found.forEach((l, p) => { if (!human(p)) G.decl[p] = [...l].sort((a, b) => b.level - a.level).slice(0, 2); });
  const balootBy = G.trump ? hands.findIndex((h, p) => hasBaloot(h, G.found[p], G.trump)) : -1;
  let balootCards = 0, caught = null;
  const abnat = [0, 0], tricks = [0, 0];
  let turn = first;
  play: for (let n = 1; n <= 8; n++) {
    G.trick = []; G.said = []; G.n = n;
    for (let i = 0; i < 4; i++) {
      if (n === 2 && teamOf(turn) === projectTeam && G.decl[turn].length) { // ينزل المشروع في اللفة الثانية
        const name = G.decl[turn].map(x => x.name).join(' و');
        G.active = -1;
        G.reveal = { player: turn, name, cards: G.decl[turn].flatMap(x => x.cards) };
        announce(turn, name);
        await wait(2800);
        G.reveal = null; render();
      }
      G.active = turn;
      const hand = G.hands[turn], legal = legalCards(hand, G.trick, G.trump, turn);
      let card;
      render();
      if (human(turn)) {
        const proj = n === 1 ? (G.trump ? ['سرا', 'خمسين', 'مية'] : ['سرا', 'خمسين', 'مية', 'أربعمية']) : null;
        const id = await ask(turn, { t: 'card', proj, sawa: hand.length <= 5 }, TURN_TIME);
        if (id === 'sawa' && hand.length <= 5 && G.qaid === null) { G.sawa = turn; break play; }
        card = hand.find(c => cid(c) === id) || botCard(hand, G.trick, G.trump, turn, G.buyer);
      } else {
        await wait(550);
        card = botCard(hand, G.trick, G.trump, turn, G.buyer);
        const bad = hand.filter(c => !legal.includes(c));
        if (bad.length && Math.random() < .04) card = bad[Math.floor(Math.random() * bad.length)];
      }
      if (G.qaid !== null) break play;
      if (!legal.includes(card)) {
        const t = teamOf(turn);
        G.fouls[t] = true;
        if (human(turn) && !human((turn + 1) % 4) && Math.random() < .7) caught = 1 - t;
      }
      all(() => ({ t: 'sfx', card: true }));
      hand.splice(hand.indexOf(card), 1);
      G.trick.push({ player: turn, card });
      if (i === 0 && isEkka(card, G.trump, played)) announce(turn, 'إكه');
      played.add(cid(card));
      if (n === 1 && G.decl[turn].length) announce(turn, G.decl[turn].map(x => x.name).join(' و'));
      if (turn === balootBy && card.suit === G.trump && 'KQ'.includes(card.rank) && ++balootCards === 2) announce(turn, 'بلوت');
      turn = (turn + 1) % 4;
    }
    if (n === 1) { // الفريق صاحب أقوى مشروع بس
      const best = scoreProjects(G.decl, (G.dealer + 1) % 4);
      projectTeam = best.findIndex(v => v > 0);
    }
    G.active = -1; render();
    turn = winningPlay(G.trick, G.trump).player;
    tricks[teamOf(turn)]++;
    abnat[teamOf(turn)] += G.trick.reduce((s, x) => s + points(x.card, G.trump), 0) + (n === 8 ? 10 : 0);
    await wait(900);
    if (caught !== null) G.qaid = caught;
    if (G.qaid !== null) break;
    all(me => ({ t: 'sweep', to: (turn - me + 4) % 4 }));
    await wait(350);
  }
  if (G.sawa !== null) {
    const p = G.sawa, t = teamOf(p), left = G.hands[p].length;
    if (await showSawa(p)) { // الأكلات الباقية كلها له
      tricks[t] += left;
      abnat[t] += [...G.hands.flat(), ...G.trick.map(x => x.card)].reduce((s, c) => s + points(c, G.trump), 0) + 10;
      if (balootBy >= 0) balootCards = 2;
    } else { G.qaid = t; G.fouls = [false, false]; } // سوا غلط: النقاط للخصم
  }
  const projectPoints = scoreProjects(G.decl, (G.dealer + 1) % 4);
  const baloot = [0, 0];
  if (balootCards === 2) baloot[teamOf(balootBy)] = 2;
  let result;
  if (G.qaid !== null) {
    const by = G.qaid, right = G.fouls[1 - by], win = right ? by : 1 - by;
    const projects = [0, 0], total = [...baloot];
    projects[win] = projectPoints[0] + projectPoints[1];
    total[win] = G.mult === 'qahwa' ? WIN_SCORE : (G.trump ? 16 : 26) * G.mult + projects[win] * (G.mult === 2 ? 2 : 1) + baloot[win];
    result = { total, projects, baloot, mult: G.mult, by, right };
  } else result = roundScore(abnat, tricks, G.trump, G.buyer, projectPoints, baloot, G.mult,
    !G.trump && G.buyer === (G.dealer + 1) % 4 && buyerAce);
  G.score = G.score.map((s, t) => s + result.total[t]);
  G.history.push(result.total);
  G.trick = []; G.active = -1; render(); say('');
  await Promise.all([0, 1, 2, 3].filter(human).map(me => {
    const r = { ...result, total: flip(result.total, me), projects: flip(result.projects, me), baloot: flip(result.baloot, me) };
    if (r.by !== undefined) r.title = `${r.by === teamOf(me) ? 'قيدتوا عليهم' : 'قيدوا عليكم'}: القيد ${r.right ? 'صحيح' : 'غلط'}`;
    if (G.sawa !== null && r.by !== undefined) r.title = 'سوا غلط';
    return ask(me, { t: 'sum', args: [r, flip(tricks, me), flip(abnat, me), G.history.map(h => flip(h, me)), flip(G.score, me)] }, 25);
  }));
}

async function main() {
  while (true) {
    G = { score: [0, 0], history: [], dealer: 3, hands: [[], [], [], []], trick: [], said: [] };
    while (Math.max(...G.score) < WIN_SCORE || G.score[0] === G.score[1]) {
      await playRound();
      G.dealer = (G.dealer + 1) % 4;
    }
    const w = G.score[0] > G.score[1] ? 0 : 1;
    all(me => ({ t: 'end', won: teamOf(me) === w }));
    const host = seats.indexOf('host');
    await choose(host, [['صكة جديدة', { type: 'sun' }]], {});
  }
}

function sortHand(hand, trump) {
  hand.sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || strength(b, trump) - strength(a, trump));
}

// رسائل اللاعبين للمضيف
function fromPlayer(p, m) {
  if (!G) return;
  if (m.t === 'reply') pending[p]?.(m.v);
  if (m.t === 'proj' && G.found && G.n === 1 && G.active === p) {
    const have = G.found[p].filter(x => x.name === m.name);
    if (!have.length) return send(p, { t: 'say', text: 'ما عندك ' + m.name });
    const rest = G.decl[p].filter(x => x.name !== m.name);
    if (rest.length >= 2) return send(p, { t: 'say', text: 'لك مشروعين بس' });
    G.decl[p] = [...rest, ...have].slice(0, 2);
    send(p, { t: 'say', text: `قلت ${m.name}، ينزل في اللفة الثانية` });
  }
  if (m.t === 'qaid' && G.found && G.qaid === null) { G.qaid = teamOf(p); pending.forEach(f => f?.(null)); }
}

