// --- ui.js ---
// رسم الشاشة فقط، مع عداد الوقت الدائري حول صورة اللاعب
const NAMES = ['أنت', 'سعد', 'خويك فهد', 'ناصر'];
const $ = id => document.getElementById(id);
const RING_LEN = 150.8;

// أماكن النقوش على الورقة [x%, y%]
const PIPS = {
  A: [[50, 50]],
  '7': [[25, 18], [75, 18], [50, 34], [25, 50], [75, 50], [25, 82], [75, 82]],
  '8': [[25, 18], [75, 18], [50, 34], [25, 50], [75, 50], [50, 66], [25, 82], [75, 82]],
  '9': [[25, 16], [75, 16], [25, 39], [75, 39], [50, 50], [25, 61], [75, 61], [25, 84], [75, 84]],
  '10': [[25, 16], [75, 16], [50, 28], [25, 39], [75, 39], [25, 61], [75, 61], [50, 72], [25, 84], [75, 84]],
};

function cardEl(card, tag = 'div') {
  const el = document.createElement(tag);
  el.className = `card r${card.rank}` + ('♥♦'.includes(card.suit) ? ' red' : '');
  const suit = card.suit + '\uFE0E';
  const middle = PIPS[card.rank]
    ? PIPS[card.rank].map(([x, y]) => `<b style="left:${x}%;top:${y}%">${suit}</b>`).join('')
    : `<em>${card.rank}<br>${suit}</em>`;
  const corner = `<i>${card.rank}<br>${suit}</i>`;
  el.innerHTML = `${corner}<span>${middle}</span>${corner}`;
  if ('JQK'.includes(card.rank)) {
    const file = card.rank + { '♠': 'S', '♥': 'H', '♦': 'D', '♣': 'C' }[card.suit];
    el.innerHTML = `${corner}<img src="${CARD_IMGS[file]}" alt="">${corner}`;
  }
  el.setAttribute('aria-label', card.rank + card.suit);
  return el;
}

let lastPlayed = null, picked = null;

// تشغيل عبر Web Audio مباشرة، عشان ما يمنعه المتصفح أو المعاينة
let AC = null;
const buffers = {};
const VOLUME = { select: .3, card: .4, sweep: .3 };
function audio() {
  if (!AC) {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    for (const [key, url] of Object.entries(SOUND_DATA)) {
      const bytes = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
      AC.decodeAudioData(bytes.buffer, b => { buffers[key] = b; });
    }
  }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
for (const key of Object.keys(VOLUME)) SFX[key] = () => {
  if (SFX.muted) return;
  try {
    const c = audio();
    if (!buffers[key]) return;
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buffers[key];
    g.gain.value = VOLUME[key];
    src.connect(g).connect(c.destination);
    src.start();
  } catch {}
};
SFX.bid = () => {}; // بدون صفارة مع الكلام
SFX.hover = () => {}; // بدون صوت مع الماوس
document.addEventListener?.('pointerdown', () => { try { audio(); } catch {} });

// إدارة العداد الدائري حول صورة اللاعب
let timerState = { raf: 0, player: -1, end: 0, dur: 0, lastSec: -1, onTimeout: null };

function stopTimer() {
  if (timerState.raf) cancelAnimationFrame(timerState.raf);
  if (timerState.player >= 0) {
    const el = $('p' + timerState.player);
    if (el) el.classList.remove('timing', 'urgent');
  }
  timerState = { raf: 0, player: -1, end: 0, dur: 0, lastSec: -1, onTimeout: null };
}

function startTimer(player, seconds, onTimeout) {
  stopTimer();
  const dur = seconds * 1000;
  timerState = { raf: 0, player, end: performance.now() + dur, dur, lastSec: seconds, onTimeout };

  function tick(now) {
    const left = Math.max(0, timerState.end - now);
    const ratio = left / timerState.dur;
    const sec = Math.ceil(left / 1000);
    const seat = $('p' + player);
    if (seat) {
      seat.classList.add('timing');
      seat.classList.toggle('urgent', left <= 3500);
      const prog = seat.querySelector('.prog');
      const num = seat.querySelector('.timer-num');
      if (prog) prog.style.strokeDashoffset = (RING_LEN * (1 - ratio)).toFixed(2);
      if (num) num.textContent = sec;
    }
    if (sec !== timerState.lastSec && sec <= 3 && sec > 0) {
      timerState.lastSec = sec;
      SFX.tick();
    }
    if (left <= 0) {
      const cb = timerState.onTimeout;
      stopTimer();
      if (cb) cb();
      return;
    }
    timerState.raf = requestAnimationFrame(tick);
  }
  timerState.raf = requestAnimationFrame(tick);
}

// تنسحب الأكلة لجهة الفائز
function sweep(winner) {
  SFX.sweep();
  const to = ['0 60cqw', '55cqw 0', '0 -60cqw', '-55cqw 0'][winner];
  const moves = [...$('center').children].map(el =>
    el.animate({ translate: to, scale: 0.5, opacity: 0 }, { duration: 400, easing: 'ease-in', fill: 'forwards' }).finished);
  return Promise.all(moves);
}

// لاعب: أوراقه المقلوبة (للخصوم فقط) وصورته مع حلقة العداد
// علامة الشراء عند المشتري: شكل الحكم ملون، أو صن / أشكل
function buyBadge(state, p) {
  if (state.buyer !== p) return '';
  const kind = state.trump ? 'حكم' : state.ashkal ? 'أشكل' : 'صن';
  const icon = state.trump ? `<b>${state.trump}\uFE0E</b>` : ''; // الصن والأشكل نص بس
  const color = !state.trump ? 'sun' : '♥♦'.includes(state.trump) ? 'red' : 'black';
  const mult = state.mult === 'qahwa' ? '☕' : state.mult > 1 ? '×' + state.mult : '';
  return `<div class="buy ${color}" aria-label="${kind} ${state.trump || ''}">${icon}<small>${kind}${mult}</small></div>`;
}

function seatHTML(state, p) {
  const backs = p === 0 ? '' : `<div class="fan">${
    state.hands[p].map((_, i, all) => `<u style="--r:${(i - (all.length - 1) / 2) * 9}deg"></u>`).join('')
  }</div>`;
  const dealer = state.dealer === p ? '<small>الموزع</small>' : '';
  const ring = `<svg class="timer-ring" viewBox="0 0 54 54" aria-hidden="true">
    <circle class="track" cx="27" cy="27" r="24"/>
    <circle class="prog" cx="27" cy="27" r="24"/>
  </svg><span class="timer-num"></span>`;
  return `${backs}<div class="avatar-wrap">${ring}<div class="who">${NAMES[p][0]}</div>${buyBadge(state, p)}</div>`
    + `<div class="name">${NAMES[p]}</div>${dealer}`
    + (state.said[p] ? `<div class="bubble">${state.said[p]}</div>` : '');
}


function showButtons(buttons) {
  $('actions').replaceChildren(...buttons.map(([label, onClick, type]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.dataset.type = type || '';
    if (/[♥♦]/.test(label)) b.dataset.red = '';
    if (SUITS.includes(label[0])) { b.className = 'suit'; b.setAttribute('aria-label', 'حكم ' + label); }
    b.onclick = onClick;
    return b;
  }));
}

// المشروع ينزل كبير في نص الطاولة
function showReveal(r) {
  const floor = $('floor'), key = r ? r.player + r.name : '';
  if (floor.dataset.key === key) return; // لا نعيد الحركة مع كل رسم
  floor.dataset.key = key;
  if (!r) return floor.replaceChildren();
  const box = document.createElement('div'), title = document.createElement('b'), row = document.createElement('div');
  box.className = 'reveal';
  title.textContent = `${NAMES[r.player]}: ${r.name}`;
  row.append(...r.cards.map((c, i) => { const el = cardEl(c); el.style.setProperty('--i', i); return el; }));
  box.append(title, row);
  floor.replaceChildren(box);
  SFX.card();
}

function draw(state, onPlay) {
  $('us').textContent = state.score[0];
  $('them').textContent = state.score[1];
  ['us', 'them'].forEach((id, t) => $(id).parentNode.style.setProperty('--p', Math.min(100, state.score[t] / WIN_SCORE * 100) + '%'));
  [0, 1, 2, 3].forEach(p => {
    const seat = $('p' + p);
    seat.innerHTML = seatHTML(state, p);
    seat.classList.toggle('active', state.active === p);
  });

  const center = state.trick.map(({ player, card }) => {
    const el = cardEl(card);
    el.classList.add('at' + player);
    if (card !== lastPlayed && card === state.trick.at(-1).card) {
      el.classList.add('fly', 'from' + player);
      lastPlayed = card;
    }
    return el;
  });
  if (state.buyer === null && state.faceCard) {
    const el = cardEl(state.faceCard);
    el.classList.add('face');
    center.push(el);
  }
  $('center').replaceChildren(...center);
  showReveal(state.reveal);

  const legal = onPlay ? legalCards(state.hands[0], state.trick, state.trump, 0) : [];
  $('hand').replaceChildren(...state.hands[0].map((card, i, all) => {
    const el = cardEl(card, 'button');
    el.disabled = !onPlay;
    if (onPlay && !legal.includes(card)) el.classList.add('foul');
    el.style.setProperty('--r', `${(i - (all.length - 1) / 2) * 3}deg`);
    const id = card.suit + card.rank;
    if (onPlay && picked === id) el.classList.add('sel');
    el.onclick = () => {
      if (picked !== id) {
        picked = id;
        $('hand').querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
        el.classList.add('sel');
        SFX.select();
        if (!legal.includes(card)) $('msg').textContent = 'مخالفة! اضغط مرة ثانية لو متعمد';
        return;
      }
      picked = null;
      onPlay(card);
    };
    return el;
  }));
}


