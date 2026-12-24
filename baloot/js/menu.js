// --- menu.js ---
// شاشة البداية، الحفظ المحلي، وأزرار الشريط العلوي
function getStats() {
  try { return JSON.parse(localStorage.getItem('baloot_stats')) || { wins: 0, losses: 0 }; }
  catch { return { wins: 0, losses: 0 }; }
}

function recordGame(won) {
  const s = getStats();
  if (won) s.wins++; else s.losses++;
  localStorage.setItem('baloot_stats', JSON.stringify(s));
}

function syncMuteUI() {
  const icon = SFX.muted ? '🔇' : '🔊';
  $('muteBtn').textContent = icon;
  if ($('startMute')) $('startMute').textContent = icon;
}

function initMenu() {
  const savedName = localStorage.getItem('baloot_name');
  if (savedName) $('name').value = savedName;

  const s = getStats();
  if (s.wins + s.losses > 0) {
    const el = $('stats');
    el.textContent = `سجلك: ${s.wins} فوز | ${s.losses} خسارة`;
    el.hidden = false;
  }

  const seatLabel = () => { document.querySelector('.st-s0').textContent = $('name').value.trim() || 'أنت'; };
  $('name').addEventListener('input', seatLabel);
  seatLabel();

  syncMuteUI();
  const toggleMute = () => { SFX.toggle(); syncMuteUI(); };
  $('muteBtn').onclick = toggleMute;
  if ($('startMute')) $('startMute').onclick = toggleMute;
  if ($('startRules')) $('startRules').onclick = () => $('rules').showModal();
}

function setup() {
  SFX.card();
  myName = clean($('name').value.trim() || 'أنت');
  try { localStorage.setItem('baloot_name', myName); } catch {}
  const picked = n => document.querySelector(`input[name="${n}"]:checked`)?.value;
  const t = picked('turn') === 'custom' ? +$('customTime').value || 30 : +picked('turn') || 30;
  TURN_TIME = Math.min(600, Math.max(5, Math.round(t)));
  WIN_SCORE = +picked('target') || 152;
}
$('play').onclick = () => { setup(); seats = ['host', 'bot', 'bot', 'bot']; $('start').hidden = true; main(); };
$('hostBtn').onclick = () => { setup(); host(); };
$('joinBtn').onclick = () => {
  const code = $('joinCode').value.trim().toUpperCase();
  if (code) { setup(); join(code); $('joinBtn').textContent = 'جاري الدخول…'; $('joinBtn').disabled = true; }
};
$('go').onclick = () => { seats = seats.map(x => x || 'bot'); main(); };
$('copy').onclick = async () => {
  const link = location.href.split('#')[0] + '#r=' + room;
  try { await navigator.clipboard.writeText(location.protocol === 'file:' ? room : link); $('copy').textContent = 'انتسخ'; } catch {}
};
$('leave').onclick = () => location.reload();
$('joinCode').value = (location.hash.match(/r=(\w+)/) || [])[1] || '';
$('exit').onclick = () => {
  const b = $('exit');
  if ($('start').hidden && !b.dataset.sure) {
    b.dataset.sure = 1; b.textContent = 'متأكد؟';
    setTimeout(() => { delete b.dataset.sure; b.textContent = '→ اطلع'; }, 2500);
  } else location.reload();
};
$('qaidBtn').onclick = () => {
  const b = $('qaidBtn');
  if (!b.dataset.sure) {
    b.dataset.sure = 1; b.textContent = 'أكد القيد';
    setTimeout(() => { delete b.dataset.sure; b.textContent = 'قيد'; }, 2500);
    return;
  }
  delete b.dataset.sure; b.textContent = 'قيد'; b.hidden = true;
  toHost({ t: 'qaid' });
};
$('rulesBtn').onclick = () => $('rules').showModal();

initMenu();

function setSkin(name) {
  document.documentElement.dataset.skin = name;
  document.querySelectorAll('.skins button').forEach(b => b.setAttribute('aria-pressed', b.dataset.skin === name));
  try { localStorage.setItem('baloot_skin', name); } catch {}
}
document.querySelectorAll('.skins button').forEach(b => { b.onclick = () => setSkin(b.dataset.skin); });
let skin = 'sadu';
try { skin = localStorage.getItem('baloot_skin') || skin; } catch {}
setSkin(skin);

