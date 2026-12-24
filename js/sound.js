

// --- sound.js ---
// أصوات خفيفة بالـ Web Audio API بدون ملفات خارجية
const SFX = (() => {
  let ctx = null;
  let muted = localStorage.getItem('baloot_muted') === '1';

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gainVal = 0.08, delay = 0) {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  return {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem('baloot_muted', muted ? '1' : '0');
      return muted;
    },
    card() { tone(240, 0.06, 'triangle', 0.09); tone(160, 0.05, 'sine', 0.05, 0.02); },
    bid() { tone(440, 0.09, 'sine', 0.06); },
    tick() { tone(680, 0.04, 'sine', 0.035); },
    sweep() { tone(320, 0.08, 'sine', 0.06); tone(460, 0.1, 'sine', 0.06, 0.06); },
    win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.08, i * 0.09)); },
    lose() { [360, 310, 260].forEach((f, i) => tone(f, 0.2, 'sawtooth', 0.05, i * 0.12)); }
  };
})();


