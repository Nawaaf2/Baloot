// --- volume.js --- أيقونة الصوت وسحاب التحكم بمستواه
(() => {
  let level = 1;
  try {
    const saved = localStorage.getItem('baloot_volume');
    if (saved !== null) level = Math.min(1, Math.max(0, +saved || 0));
  } catch {}
  // لو كان الصوت مقفول من الزر القديم: نفتحه ونخلي السحاب على صفر
  if (SFX.muted) { SFX.toggle(); level = 0; try { localStorage.setItem('baloot_volume', '0'); } catch {} }

  // كل أصوات اللعبة تمر على متحكم واحد
  const masters = new Map();
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (target === this.context.destination) {
      let gain = masters.get(this.context);
      if (!gain) {
        gain = this.context.createGain();
        gain.gain.value = level;
        connect.call(gain, target);
        masters.set(this.context, gain);
      }
      target = gain;
    }
    return connect.call(this, target, ...rest);
  };

  const style = document.createElement('style');
  style.textContent = `
    #rulesBtn { display: none; }
    #muteBtn svg, #startMute svg { width: 22px; height: 22px; display: block; fill: currentColor; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
    .vol-pill { position: fixed; z-index: 100; width: 170px; height: 40px; box-sizing: border-box; padding: 0 16px; display: flex; align-items: center;
      direction: ltr; border-radius: 99px; background: rgba(20,14,12,.82); box-shadow: 0 6px 18px rgba(0,0,0,.4); }
    .vol-pill[hidden] { display: none; }
    .vol-pill input { -webkit-appearance: none; appearance: none; width: 100%; height: 24px; margin: 0; background: transparent; cursor: pointer; }
    .vol-pill input::-webkit-slider-runnable-track { height: 4px; border-radius: 4px; background: linear-gradient(90deg, #fff var(--v), rgba(255,255,255,.3) var(--v)); }
    .vol-pill input::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; margin-top: -9px; border: 0; border-radius: 50%; background: #fff; box-shadow: 0 1px 5px rgba(0,0,0,.45); }
    .vol-pill input::-moz-range-track { height: 4px; border-radius: 4px; background: rgba(255,255,255,.3); }
    .vol-pill input::-moz-range-progress { height: 4px; border-radius: 4px; background: #fff; }
    .vol-pill input::-moz-range-thumb { width: 22px; height: 22px; border: 0; border-radius: 50%; background: #fff; }`;
  document.head.append(style);

  const pill = document.createElement('div');
  pill.className = 'vol-pill';
  pill.hidden = true;
  pill.innerHTML = '<input type="range" min="0" max="100" aria-label="مستوى الصوت">';
  document.body.append(pill);
  const slider = pill.firstChild;
  const buttons = [$('muteBtn'), $('startMute')].filter(Boolean);

  const icon = () => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>${
    level === 0 ? '<path fill="none" d="M16 9l5 6M21 9l-5 6"/>'
      : '<path fill="none" d="M16 9a4 4 0 0 1 0 6"/>' + (level > .5 ? '<path fill="none" d="M18.5 6.5a8 8 0 0 1 0 11"/>' : '')}</svg>`;

  function update() {
    slider.value = Math.round(level * 100);
    slider.style.setProperty('--v', slider.value + '%');
    masters.forEach(g => { g.gain.value = level; });
    buttons.forEach(b => { b.innerHTML = icon(); b.setAttribute('aria-label', 'مستوى الصوت'); });
  }
  slider.oninput = () => {
    level = slider.value / 100;
    try { localStorage.setItem('baloot_volume', level); } catch {}
    update();
  };
  slider.onchange = () => SFX.card(); // تسمع المستوى الي اخترته

  buttons.forEach(b => {
    b.onclick = e => {
      e.stopPropagation();
      pill.hidden = !pill.hidden;
      if (pill.hidden) return;
      const r = b.getBoundingClientRect();
      const top = r.bottom + 8 + 40 < innerHeight ? r.bottom + 8 : r.top - 48;
      pill.style.top = top + 'px';
      pill.style.left = Math.min(innerWidth - 178, Math.max(8, r.left + r.width / 2 - 85)) + 'px';
    };
  });
  document.addEventListener('pointerdown', e => {
    if (!pill.hidden && !pill.contains(e.target) && !buttons.some(b => b.contains(e.target))) pill.hidden = true;
  });
  update();
})();
