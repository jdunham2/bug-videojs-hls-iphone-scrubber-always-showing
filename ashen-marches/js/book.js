'use strict';
/* Phase 13 presentation: the chronicle as a book you page through, each chapter with an
   illustration drawn from what happened in it, and narration for the cinematic moments (typed out
   as captions, and kept as a transcript for anyone who turns the camera off or uses a screen reader). */

/* ---------- the chronicle book ---------- */
const SEASON_SKY = { spring: ['#a8c9a0', '#e7efd2'], summer: ['#7fb2d8', '#f3e6b8'], autumn: ['#c98a4b', '#f0d2a0'], winter: ['#9fb1c2', '#e9eef2'] };
/* What a chapter is about, read from its words, picks the picture's elements. */
function chapterMotifs(text) {
  const t = String(text || '').toLowerCase(), m = [];
  if (/won|victor|beat|routed|broke/.test(t)) m.push('victory');
  if (/fell|fallen|lost|died|buried|slain/.test(t)) m.push('loss');
  if (/married|wedding|weds/.test(t)) m.push('wedding');
  if (/siege|walls|storm/.test(t)) m.push('siege');
  if (/coin|crowns|trade|market|paid/.test(t)) m.push('coin');
  if (/plague|horde|reaver|dragon/.test(t)) m.push('dread');
  return m;
}
function chapterArt(e, idx) {
  const W = 360, H = 200, season = typeof seasonOf === 'function' ? seasonOf(Math.max(1, e.from)).k : 'summer';
  const [sky, glow] = SEASON_SKY[season] || SEASON_SKY.summer, mot = chapterMotifs(e.text);
  let s = idx * 7919 + 13; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  const hills = [0, 1, 2].map(k => { const y0 = 120 + k * 22, pts = []; for (let x = 0; x <= W; x += 30) pts.push(`${x},${y0 - r() * 26}`); return `<polygon points="0,${H} ${pts.join(' ')} ${W},${H}" fill="${['#5f7a4a', '#4c6a3c', '#3a5530'][k]}" opacity="${0.75 + k * 0.1}"/>`; }).join('');
  const snow = season === 'winter' ? `<rect y="150" width="${W}" height="50" fill="#eef2f4" opacity=".55"/>` : '';
  const banner = (x, col) => `<line x1="${x}" y1="70" x2="${x}" y2="130" stroke="#3a2a1a" stroke-width="3"/><path d="M${x} 72 h30 l-8 10 l8 10 h-30z" fill="${col}"/>`;
  const fac = MAJOR.filter(f => String(e.text).includes(FACTIONS[f].short)).slice(0, 2).map(f => FACTIONS[f].color);
  let fg = banner(70, FACTIONS.player.color || '#5fc4a6') + fac.map((c, i) => banner(250 + i * 50, c)).join('');
  if (mot.includes('victory')) fg += `<g transform="translate(170 95)" stroke="#e8d9b0" stroke-width="5" stroke-linecap="round"><line x1="-18" y1="-18" x2="18" y2="18"/><line x1="18" y1="-18" x2="-18" y2="18"/></g>`;
  if (mot.includes('siege')) fg += `<g fill="#7d766a"><rect x="145" y="85" width="50" height="45"/><rect x="140" y="78" width="10" height="12"/><rect x="165" y="78" width="10" height="12"/><rect x="190" y="78" width="10" height="12"/></g>`;
  if (mot.includes('wedding')) fg += `<g fill="none" stroke="#f2c94c" stroke-width="4"><circle cx="160" cy="60" r="12"/><circle cx="178" cy="60" r="12"/></g>`;
  if (mot.includes('loss')) fg += `<g fill="#5a4a3a"><rect x="120" y="140" width="10" height="26" rx="4"/><rect x="113" y="148" width="24" height="6"/></g>`;
  if (mot.includes('coin')) fg += `<g fill="#e6b34d" stroke="#8a6a1a"><circle cx="300" cy="160" r="8"/><circle cx="312" cy="166" r="8"/><circle cx="296" cy="172" r="8"/></g>`;
  if (mot.includes('dread')) fg += `<path d="M0 0 h${W} v40 q-${W / 2} 30 -${W} 0z" fill="#2a1a1a" opacity=".45"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="bk-art" role="img" aria-label="Illustration: ${season}${mot.length ? ', ' + mot.join(', ') : ''}">
    <defs><linearGradient id="bks${idx}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${glow}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#bks${idx})"/><circle cx="${290 - r() * 200}" cy="40" r="16" fill="#fff6d8" opacity=".8"/>${hills}${snow}${fg}</svg>`;
}
const Book = {
  page: 0,
  open(page) {
    const J = G.journal || [];
    this.page = page != null ? page : Math.max(0, J.length - 1);
    UI.open(c => this.render(c), { cls: 'wide' });
  },
  render(c) {
    const J = G.journal || [], n = J.length;
    if (!n) { c.innerHTML = '<h2>The chronicle</h2><p class="dim">The first chapter is written after ten days on the road.</p><div class="row end"><button class="btn primary" id="bkClose">Close</button></div>'; e$('bkClose').onclick = () => UI.back(); return; }
    this.page = U.clamp(this.page, 0, n - 1);
    const e = J[this.page];
    c.innerHTML = `<div class="bk" role="document" aria-roledescription="book">
      <div class="bk-head"><h2>The chronicle of ${U.esc(G.company)}</h2><span class="dim sm">Chapter ${this.page + 1} of ${n}</span></div>
      <div class="bk-page"><div class="bk-pic">${chapterArt(e, this.page)}</div><div class="bk-text"><h3>Days ${e.from} to ${e.to}</h3><p>${U.esc(e.text)}</p></div></div>
      <div class="row" style="justify-content:space-between"><button class="btn" id="bkPrev" ${this.page ? '' : 'disabled'}>← Earlier</button><input type="range" id="bkSeek" min="1" max="${n}" value="${this.page + 1}" aria-label="Chapter" style="flex:1;margin:0 10px"><button class="btn" id="bkNext" ${this.page < n - 1 ? '' : 'disabled'}>Later →</button></div>
      <div class="row end"><button class="btn primary" id="bkClose">Close</button></div></div>`;
    const go = p => { this.page = p; this.render(c); };
    e$('bkPrev').onclick = () => go(this.page - 1); e$('bkNext').onclick = () => go(this.page + 1);
    e$('bkSeek').oninput = ev => go(+ev.target.value - 1);
    e$('bkClose').onclick = () => UI.back();
    c.onkeydown = ev => { if (ev.key === 'ArrowLeft' && this.page) go(this.page - 1); if (ev.key === 'ArrowRight' && this.page < n - 1) go(this.page + 1); };
  },
};

/* ---------- narration for the cinematic moments ---------- */
const NARRATION = {
  fall: (t, place) => place ? `And so ${place} changed hands, and new banners were raised over its gate.` : `${t}. New banners were raised over its gate.`,
  crown: t => `${t}. The bells rang from one end of the Marches to the other.`,
  jarl: t => `${t}, and the Reavers' courage drowned with him in the surf.`,
  death: t => `${t}. Somewhere a candle was lit, and a council began to scheme.`,
};
function narrate(c) { const f = NARRATION[c.kind]; return f ? f(c.title, c.place) : c.title; }
/* Every moment is kept as text: read in the Chronicle tab, and shown instead of the camera for
   players who turned motion off or chose captions only. */
function cineTranscript(c) {
  G.cineLog = G.cineLog || []; G.cineLog.push({ d: G.day, kind: c.kind, title: c.title, line: narrate(c) });
  if (G.cineLog.length > 40) G.cineLog.shift();
}
function cineTextOnly() { return (typeof Prefs !== 'undefined' && Prefs.cine === 'text') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); }
