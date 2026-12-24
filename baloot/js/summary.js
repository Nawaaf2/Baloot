// --- summary.js ---
// قائمة النشرة بعد كل جولة
function showSummary(r, tricks, abnat, history, score) {
  const box = $('summary');
  const row = (label, v) => `<tr><th>${label}</th><td>${v[0]}</td><td>${v[1]}</td></tr>`;
  const multLabel = r.mult === 'qahwa' ? ' (قهوة)' : r.mult > 1 ? ` (×${r.mult})` : '';
  const verdict = (r.title ? r.title : r.kaboot ? 'كبوت!' : r.lost ? 'المشتري خسران' : 'المشتري ناجح') + multLabel;
  const team = (t, name) => `<div class="team ${r.total[t] > r.total[1 - t] ? 'won' : ''}"><span>${name}</span><b>+${r.total[t]}</b><small>المجموع ${score[t]}</small><i style="--p:${Math.min(100, score[t] / WIN_SCORE * 100)}%"></i></div>`;
  box.innerHTML = `<h2>${verdict}</h2>
    <div class="teams">${team(0, 'لنا')}${team(1, 'لهم')}</div>
    <table><tr><th></th><th>لنا</th><th>لهم</th></tr>
    ${row('الأكلات', tricks)}${row('الأبناط', abnat)}${row('المشاريع', r.projects)}${row('البلوت', r.baloot)}</table>
    <details><summary>النشرة كاملة</summary><table><tr><th></th><th>لنا</th><th>لهم</th></tr>
    ${history.map((h, i) => row('جولة ' + (i + 1), h)).join('')}</table></details>
    <button class="primary-btn">كمّل</button>`;
  box.showModal();
  box.oncancel = e => e.preventDefault();
  return new Promise(done => { box.querySelector('button').onclick = () => { box.close(); done(); }; });
}


