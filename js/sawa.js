// --- sawa.js --- السوا: ادعاء إنك تاخذ كل الأكلات الباقية بورقك
// هل ياخذ اللاعب me كل الأكلات مهما لعب الخصم؟ (الشريك ما يخرب عليه)
function canSawa(hands, trick, trump, me) {
  const memo = new Map();
  const play = (hands, trick, turn) => {
    // إذا ورقته نزلت وغيرها أقوى، خلاص خسر الأكلة
    if (trick.some(x => x.player === me) && winningPlay(trick, trump).player !== me) return false;
    if (trick.length === 4) return !hands[me].length || play(hands, [], me);
    const key = trick.length ? '' : hands.map(h => h.map(c => c.suit + c.rank).join()).join('|');
    if (key && memo.has(key)) return memo.get(key);
    const next = card => play(hands.map((h, p) => p === turn ? h.filter(c => c !== card) : h),
      [...trick, { player: turn, card }], (turn + 1) % 4);
    const cards = legalCards(hands[turn], trick, trump, turn);
    const result = teamOf(turn) === teamOf(me) ? cards.some(next) : cards.every(next);
    if (key) memo.set(key, result);
    return result;
  };
  return play(hands, trick, me);
}

// المضيف: يعلن السوا ويكشف الورق للكل، ويرجع هل هو صحيح
async function showSawa(p) {
  const ok = canSawa(G.hands, G.trick, G.trump, p);
  G.active = -1;
  announce(p, 'سوا');
  all(me => ({ t: 'sawa', by: (p - me + 4) % 4, hands: rot(G.hands, me) }));
  await wait(5200);
  return ok;
}

// جهاز اللاعب: الزر والحركة
(() => {
  const style = document.createElement('style');
  style.textContent = `
    .sawa-row { position: absolute; z-index: 8; display: flex; direction: ltr; translate: -50% -50%; pointer-events: none; }
    .sawa-row .card { --w: 11cqw; font-size: calc(var(--w) * .27); animation: sawaDrop .5s cubic-bezier(.2,.8,.3,1.15) backwards; }
    .sawa-row .card + .card { margin-left: -4.5cqw; }
    .sw0 { left: 50cqw; top: calc(47.5% + 27cqw); } .sw2 { left: 50cqw; top: calc(47.5% - 27cqw); }
    .sw1 { left: 74cqw; top: 47.5%; rotate: -90deg; } .sw3 { left: 26cqw; top: 47.5%; rotate: 90deg; }
    body.sawa-on #hand, body.sawa-on #center { visibility: hidden; }
    @keyframes sawaDrop { from { translate: 0 25cqw; scale: 1.5; opacity: 0; } }
    .sw2 .card { animation-name: sawaDropTop; }
    @keyframes sawaDropTop { from { translate: 0 -25cqw; scale: 1.5; opacity: 0; } }`;
  document.head.append(style);

  function lay(p, hand) {
    const row = document.createElement('div');
    row.className = 'sawa-row sw' + p;
    row.append(...hand.map((c, i) => {
      const el = cardEl(c);
      el.style.animationDelay = i * .09 + 's';
      return el;
    }));
    $('center').parentNode.append(row);
    SFX.card();
  }

  const base = handle;
  handle = m => {
    if (m.t === 'sawa') {
      document.body.classList.add('sawa-on');
      lay(m.by, m.hands[m.by]);                                   // ورق صاحب السوا أول
      setTimeout(() => [0, 1, 2, 3].filter(p => p !== m.by).forEach(p => lay(p, m.hands[p])), 1500);
      setTimeout(() => {
        document.querySelectorAll('.sawa-row').forEach(r => r.remove());
        document.body.classList.remove('sawa-on');
      }, 5100);
      return;
    }
    base(m);
    if (m.t === 'card' && m.sawa) {
      const b = document.createElement('button');
      b.textContent = 'سوا';
      b.onclick = () => answer('sawa');
      $('projBar').append(b);
    }
  };
})();
