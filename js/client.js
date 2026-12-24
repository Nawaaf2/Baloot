// --- client --- ما يعرضه جهاز اللاعب
const toHost = m => isHost ? fromPlayer(seats.indexOf('host'), m) : hostConn.send(m);
const answer = v => { curPlay = undefined; stopTimer(); showButtons([]); $('projBar').replaceChildren(); toHost({ t: 'reply', v }); };
let V = null, curPlay;
function handle(m) {
  if (m.t === 's') { V = m.v; CLOSED = V.closed; WIN_SCORE = V.win; V.names.forEach((n, i) => NAMES[i] = n); $('lobby').hidden = true; $('start').hidden = true; $('qaidBtn').hidden = V.buyer === null; draw(V, curPlay); }
  if (m.t === 'say') $('msg').textContent = m.text;
  if (m.t === 'sfx') m.card ? SFX.card() : SFX.bid();
  if (m.t === 'sweep') sweep(m.to);
  if (m.t === 'ask') {
    $('msg').textContent = 'دورك';
    showButtons(m.options.map(([label, type], i) => [label, () => answer(i), type]));
    if (m.sec) startTimer(0, m.sec, () => answer(null));
  }
  if (m.t === 'card') {
    $('msg').textContent = 'دورك';
    curPlay = c => answer(cid(c));
    draw(V, curPlay);
    const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; return b; };
    const names = { 'مية': '100', 'أربعمية': '400' };
    $('projBar').replaceChildren(...(m.proj ? [btn('المشاريع', () => $('projBar').replaceChildren(
      ...m.proj.map(name => btn(names[name] || name, () => toHost({ t: 'proj', name })))))] : []));
    if (m.sec) startTimer(0, m.sec, () => answer(null));
  }
  if (m.t === 'sum') { stopTimer(); showButtons([]); $('projBar').replaceChildren(); $('qaidBtn').hidden = true; showSummary(...m.args).then(() => answer(1)); }
  if (m.t === 'end') { m.won ? SFX.win() : SFX.lose(); recordGame(m.won); $('msg').textContent = m.won ? 'فزتوا 🎉' : 'فازوا عليكم'; }
  if (m.t === 'lobby') drawLobby(m);
}

