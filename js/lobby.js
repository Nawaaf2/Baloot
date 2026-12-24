// --- lobby --- الجلسة الأونلاين (PeerJS)
function lobbyState() {
  const taken = [0, 1, 2, 3].map(p => seats[p] ? { name: seatName(p), bot: seats[p] === 'bot' } : null);
  drawLobby({ taken, me: seats.indexOf('host'), room });
  conns.forEach((_, c) => c.send({ t: 'lobby', taken, me: seats.indexOf(c), room }));
}
function drawLobby({ taken, me, room }) {
  $('start').hidden = true; $('lobby').hidden = false;
  $('code').textContent = room;
  $('go').hidden = !isHost;
  $('seats').replaceChildren(...taken.map((s, p) => {
    const box = document.createElement('div');
    box.className = `lseat l${p}` + (p === me ? ' mine' : '');
    box.innerHTML = `<b>${s ? s.name : 'فاضي'}</b><small>فريق ${p % 2 ? 'ب' : 'أ'}</small>`;
    const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; box.append(b); };
    if (!s) btn('اجلس', () => isHost ? sit('host', p) : hostConn.send({ t: 'sit', p }));
    if (isHost && p !== me) {
      if (!s) btn('+ بوت', () => { seats[p] = 'bot'; lobbyState(); });
      else btn('شيل', () => { seats[p] = null; lobbyState(); });
    }
    return box;
  }));
}
function sit(who, p) {
  if (G || ![0, 1, 2, 3].includes(p) || seats[p]) return;
  const old = seats.indexOf(who);
  if (old >= 0) seats[old] = null;
  seats[p] = who; lobbyState();
}
function host() {
  if (!window.Peer) return alert('الأونلاين يحتاج إنترنت');
  room = Math.random().toString(36).slice(2, 7).toUpperCase();
  seats = ['host', null, null, null];
  peer = new Peer('blt-' + room);
  peer.on('open', lobbyState);
  peer.on('error', () => alert('تعذر الاتصال، جرب مرة ثانية'));
  peer.on('connection', c => {
    c.on('data', m => {
      if (m.t === 'join') { c.pname = clean(m.name); conns.set(c, 1); lobbyState(); }
      else if (m.t === 'sit') sit(c, m.p);
      else if (seats.includes(c)) fromPlayer(seats.indexOf(c), m);
    });
    c.on('close', () => {
      conns.delete(c);
      const p = seats.indexOf(c);
      if (p < 0) return;
      seats[p] = G ? 'bot' : null;
      if (G) { pending[p]?.(null); render(); } else lobbyState();
    });
  });
}
function join(code) {
  if (!window.Peer) return alert('الأونلاين يحتاج إنترنت');
  isHost = false;
  peer = new Peer();
  peer.on('open', () => {
    hostConn = peer.connect('blt-' + code, { reliable: true });
    hostConn.on('open', () => hostConn.send({ t: 'join', name: myName }));
    hostConn.on('data', handle);
    hostConn.on('close', () => { alert('انقطعت الجلسة'); location.reload(); });
  });
  peer.on('error', () => { alert('ما لقيت الجلسة'); location.reload(); });
}


