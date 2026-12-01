'use strict';
/* Phase 7 presentation: seasons (winter snow slows the roads and whitens the map and battle
   fields), map layers with a legend (trade, war, faith), animated caravan and ship trails, and
   the end-of-campaign summary with charts. */

/* ---------- seasons ---------- */
const YEAR_DAYS = 240, SEASON_DAYS = 60;
const SEASONS = [
  { k: 'spring', name: 'Spring', grain: 1, note: 'The roads dry and the fields are sown.' },
  { k: 'summer', name: 'Summer', grain: 1.1, note: 'Long days and full granaries ahead.' },
  { k: 'autumn', name: 'Autumn', grain: 1.35, note: 'Harvest time: grain is cheap and plentiful.' },
  { k: 'winter', name: 'Winter', grain: 0.6, note: 'Snow slows every road, the fields lie idle and grain grows dear.' },
];
const seasonIdx = d => Math.floor((((d ?? (G ? G.day : 1)) - 1) % YEAR_DAYS) / SEASON_DAYS);
const seasonOf = d => SEASONS[seasonIdx(d)];
const yearOf = d => Math.floor(((d ?? (G ? G.day : 1)) - 1) / YEAR_DAYS) + 1;
function snowLevel() {
  if (!G) return 0;
  const i = seasonIdx(), dayIn = (G.day - 1) % SEASON_DAYS + G.hour / 24;
  if (i === 3) return Math.min(1, dayIn / 6);
  if (i === 0 && G.day > YEAR_DAYS) return Math.max(0, 1 - dayIn / 5);
  return 0;
}
const seasonSpeed = () => 1 - 0.22 * snowLevel();
const seasonProd = g => g === 'grain' && G ? seasonOf().grain : 1;
function seasonsDaily() {
  const s = seasonOf();
  if (G.seasonK !== s.k) {
    if (G.seasonK) addLog(`${s.name} comes to the Marches${s.k === 'spring' ? `, year ${yearOf()}` : ''}. ${s.note}`, 'world', true);
    G.seasonK = s.k;
  }
}
function seasonBattle(B) {
  if (snowLevel() < 0.5 || ['siege', 'defend'].includes(B.terrain)) return;
  B.snow = true;
  for (const row of B.tiles) for (const t of row) if (t.t === 'grass' || (t.t === 'mud' && U.chance(0.5))) t.t = 'snow';
}

/* ---------- map layers and trails ---------- */
const LAYER_DEFS = {
  trade: { name: 'Trade', col: '#e0b041', desc: 'Caravans and ships, with their destinations. Yours are drawn bright.' },
  war: { name: 'War', col: '#e0554a', desc: 'Armies and their targets, sieges, the coalition.' },
  faith: { name: 'Faith', col: '#ece6d4', desc: 'How close each town is to converting to the Pale Flame.' },
};
const MapLayers = {
  on: { trade: false, war: false, faith: false }, trails: new Map(), lastHour: -1, open: false,
  init() {
    try { const s = JSON.parse(localStorage.getItem('ashen-layers') || 'null'); if (s) Object.assign(this.on, s.on || {}), this.open = !!s.open; } catch (e) { /* storage unavailable */ }
    const stage = e$('stage');
    this.cv = document.createElement('canvas'); this.cv.id = 'mapOv'; this.cv.setAttribute('aria-hidden', 'true');
    stage.insertBefore(this.cv, e$('labels3'));
    this.ctx = this.cv.getContext('2d');
    const box = document.createElement('div'); box.id = 'legend'; stage.appendChild(box); this.box = box;
    this.renderBox();
  },
  save() { try { localStorage.setItem('ashen-layers', JSON.stringify({ on: this.on, open: this.open })); } catch (e) { /* ignore */ } },
  renderBox() {
    const b = this.box;
    b.innerHTML = `<button class="lgHead" id="lgToggle" aria-expanded="${this.open}">Map layers</button>${this.open ? `<div class="lgBody">${Object.keys(LAYER_DEFS).map(k => `<label class="lgRow" title="${LAYER_DEFS[k].desc}"><input type="checkbox" data-layer="${k}" ${this.on[k] ? 'checked' : ''}><i style="background:${LAYER_DEFS[k].col}"></i>${LAYER_DEFS[k].name}</label>`).join('')}
      <div class="lgKey"><span><i class="ln" style="border-color:#e0b041"></i>Trade route</span><span><i class="ln" style="border-color:#e0554a"></i>March on a town</span><span><i class="dot" style="background:#e0554a"></i>Siege</span><span><i class="dot" style="background:#ece6d4"></i>Faith</span><span><i class="ln" style="border-color:${PLAYER_COLOR};border-style:solid"></i>Your caravan</span></div>
      <div class="lgSeason">${seasonOf().name}, year ${yearOf()}${snowLevel() > 0.3 ? ' · snow on the roads' : ''}</div></div>` : ''}`;
    b.querySelector('#lgToggle').onclick = () => { this.open = !this.open; this.save(); this.renderBox(); };
    b.querySelectorAll('[data-layer]').forEach(x => x.onchange = () => { this.on[x.dataset.layer] = x.checked; this.save(); });
  },
  proj(x, y) {
    let s;
    if (typeof OW3 !== 'undefined' && OW3.on) { s = OW3.project(x, OW3.heightAt(x, y) + 3, y); if (!s.vis) return null; }
    else s = OW.toScreen(x, y);
    this.stat.proj++;
    return s;
  },
  /* cheap cull before projecting: skip anything far outside the view */
  near(p) { const c = (typeof OW3 !== 'undefined' && OW3.on) ? { x: OW3.cam.x, y: OW3.cam.z } : OW.cam; const r = this.viewR || 2000; return Math.abs(p.x - c.x) < r && Math.abs(p.y - c.y) < r; },
  stat: { proj: 0, skipped: 0 },
  sample() {
    const h = hourAbs();
    if (h === this.lastHour) return;
    this.lastHour = h;
    const ids = new Set();
    for (const p of G.parties) {
      if (p.kind !== 'caravan' && p.kind !== 'ship') continue;
      ids.add(p.id);
      const tr = this.trails.get(p.id) || [];
      const last = tr[tr.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 2) tr.push({ x: p.x, y: p.y });
      if (tr.length > 26) tr.shift();
      this.trails.set(p.id, tr);
    }
    for (const id of this.trails.keys()) if (!ids.has(id)) this.trails.delete(id);
  },
  draw(now) {
    if (!this.cv || !G) return;
    const stage = e$('stage'), W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (this.cv.width !== Math.round(W * dpr) || this.cv.height !== Math.round(H * dpr)) { this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px'; }
    const ctx = this.ctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (document.body.classList.contains('photo')) return;
    this.sample();
    const t = now / 1000;
    this.stat = { proj: 0, skipped: 0 };
    this.viewR = (typeof OW3 !== 'undefined' && OW3.on) ? 260 + 1400 / Math.max(0.4, OW3.cam.zoom) : (Math.max(W, H) / OW.scale()) * 0.75 + 60;
    const anyLayer = this.on.trade || this.on.war || this.on.faith;
    // trails: always on, animated dashes along the path behind each caravan and ship
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const p of G.parties) {
      if ((p.kind !== 'caravan' && p.kind !== 'ship') || !OW.visible(p)) continue;
      if (!this.near(p)) { this.stat.skipped++; continue; }
      const tr = (this.trails.get(p.id) || []).concat({ x: p.x, y: p.y }).map(q => this.proj(q.x, q.y)).filter(Boolean);
      if (tr.length < 2) continue;
      ctx.strokeStyle = p.own ? PLAYER_COLOR : p.kind === 'ship' ? 'rgba(200,225,255,.7)' : 'rgba(230,200,140,.6)';
      ctx.lineWidth = p.own ? 2.5 : 1.6; ctx.setLineDash([4, 6]); ctx.lineDashOffset = -t * 18;
      ctx.globalAlpha = 0.85; ctx.beginPath(); tr.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (!anyLayer) { if (G.day !== this.boxDay) { this.boxDay = G.day; if (this.open) this.renderBox(); } return; }
    const line = (a, b, col, w, dash) => { if (!this.near(a) && !this.near(b)) { this.stat.skipped++; return; } const A = this.proj(a.x, a.y), Bp = this.proj(b.x, b.y); if (!A || !Bp) return; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(Bp.x, Bp.y); ctx.stroke(); ctx.setLineDash([]); };
    if (this.on.trade) {
      for (const p of G.parties) if ((p.kind === 'caravan' || p.kind === 'ship') && (OW.visible(p) || p.own)) { const d = townById(p.dest); if (d) line(p, d, p.own ? PLAYER_COLOR : FACTIONS[p.faction].color, p.own ? 2.2 : 1.2, [6, 5]); }
    }
    if (this.on.war) {
      for (const p of G.parties) if (p.kind === 'warband' && p.target && p.state !== 'siege') { const d = townById(p.target.id); if (d) line(p, d, FACTIONS[p.faction].color, p.coalition ? 3 : 1.8, [10, 6]); }
      for (const tw of G.towns) if (tw.siege) { const s = this.proj(tw.x, tw.y); if (!s) continue; const r = 22 + Math.sin(t * 4) * 4; ctx.strokeStyle = '#e0554a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.stroke(); }
      if (coalitionOn()) for (const tw of G.towns) if (tw.owner === G.coalition.target) { const s = this.proj(tw.x, tw.y); if (!s) continue; ctx.fillStyle = 'rgba(224,85,74,.18)'; ctx.beginPath(); ctx.arc(s.x, s.y, 30, 0, 7); ctx.fill(); }
    }
    if (this.on.faith && G.fmech) {
      ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      for (const tw of G.towns) {
        const s = this.proj(tw.x, tw.y); if (!s) continue;
        if (tw.owner === 'paleflame') { ctx.strokeStyle = 'rgba(236,230,212,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 16, 0, 7); ctx.stroke(); continue; }
        const f = faithOf(tw); if (f < 3) continue;
        ctx.fillStyle = `rgba(236,230,212,${0.12 + f / 300})`; ctx.beginPath(); ctx.arc(s.x, s.y, 10 + f / 3, 0, 7); ctx.fill();
        ctx.fillStyle = '#1b140e'; ctx.fillRect(s.x - 16, s.y + 14, 32, 15); ctx.fillStyle = '#ece6d4'; ctx.fillText(Math.round(f) + '%', s.x, s.y + 25);
      }
    }
    if (G.day !== this.boxDay) { this.boxDay = G.day; if (this.open) this.renderBox(); }
  },
};

/* ---------- end-of-campaign summary ---------- */
const Summary = {
  open() { UI.open(c => this.render(c), { cls: 'wide' }); },
  lineChart(title, pts, col, fmtv) {
    const W = 300, H = 120, P = 26;
    if (pts.length < 2) return `<div class="chart"><b class="sm">${title}</b><p class="dim sm">Not enough days yet.</p></div>`;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(1, ...ys);
    const X = x => P + (x - x0) / Math.max(1, x1 - x0) * (W - P - 6), Y = y => H - 18 - y / y1 * (H - 30);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
    const last = pts[pts.length - 1];
    return `<div class="chart"><b class="sm">${title}</b><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}: from ${fmtv(ys[0])} to ${fmtv(last[1])}, peak ${fmtv(y1)}"><line x1="${P}" y1="${H - 18}" x2="${W - 6}" y2="${H - 18}" class="axis"/><text x="${P - 4}" y="${Y(y1) + 4}" text-anchor="end" class="tick">${fmtv(y1)}</text><text x="${P - 4}" y="${H - 15}" text-anchor="end" class="tick">0</text><text x="${P}" y="${H - 4}" class="tick">day ${x0}</text><text x="${W - 6}" y="${H - 4}" text-anchor="end" class="tick">day ${x1}</text><path d="${path}" fill="none" stroke="${col}" stroke-width="2"/><path d="${path}L${X(last[0])},${H - 18}L${X(x0)},${H - 18}Z" fill="${col}" opacity=".12"/><circle cx="${X(last[0])}" cy="${Y(last[1])}" r="3" fill="${col}"/></svg></div>`;
  },
  stackChart(hist) {
    const W = 620, H = 170, P = 26, keys = [...new Set(hist.flatMap(h => Object.keys(h.t)))].filter(k => FACTIONS[k]);
    if (hist.length < 2) return '';
    const tot = Math.max(...hist.map(h => U.sum(Object.values(h.t), v => v)));
    const x0 = hist[0].d, x1 = hist[hist.length - 1].d, X = d => P + (d - x0) / Math.max(1, x1 - x0) * (W - P - 6), Y = v => H - 18 - v / tot * (H - 28);
    const base = hist.map(() => 0);
    let areas = '';
    for (const k of keys) {
      const top = hist.map((h, i) => base[i] + (h.t[k] || 0));
      const pts = hist.map((h, i) => `${X(h.d).toFixed(1)},${Y(top[i]).toFixed(1)}`).concat(hist.map((h, i) => `${X(h.d).toFixed(1)},${Y(base[i]).toFixed(1)}`).reverse());
      areas += `<polygon points="${pts.join(' ')}" fill="${FACTIONS[k].color}" stroke="var(--panel,#221a14)" stroke-width="1"><title>${FACTIONS[k].name}: ${hist[hist.length - 1].t[k] || 0} towns at the end</title></polygon>`;
      top.forEach((v, i) => { base[i] = v; });
    }
    return `<div class="chart wide"><b class="sm">Who held the Marches</b><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Towns held by each power over time">${areas}<text x="${P}" y="${H - 4}" class="tick">day ${x0}</text><text x="${W - 6}" y="${H - 4}" text-anchor="end" class="tick">day ${x1}</text></svg>
      <div class="legend-row">${keys.map(k => `<span><i style="background:${FACTIONS[k].color}"></i>${U.esc(k === 'player' ? G.company : FACTIONS[k].short)}</span>`).join('')}</div></div>`;
  },
  render(c) {
    const hist = (G.hist || []).slice();
    if (!hist.length || hist[hist.length - 1].d !== G.day) hist.push({ d: G.day, cr: Math.round(G.crowns), rn: G.renown || 0, ms: alive().length, t: townCounts() });
    const S = G.stats, best = (G.legends || []).concat(alive()).slice().sort((a, b) => b.kills - a.kills)[0];
    const fmtK = v => v >= 10000 ? Math.round(v / 1000) + 'k' : String(Math.round(v));
    c.innerHTML = `<h2>The campaign so far</h2><p class="dim sm">${U.esc(G.company)} · day ${G.day} · ${seasonOf().name}, year ${yearOf()}${G.over ? ' · the company is no more' : ''}</p>
      <div class="stats"><div><span class="dim">Battles won</span><b>${S.wins}/${S.battles}</b></div><div><span class="dim">Crowns earned</span><b class="gold">${fmt(S.earned)}</b></div><div><span class="dim">Foes slain</span><b>${S.kills}</b></div><div><span class="dim">Fallen</span><b>${G.fallen.length}</b></div></div>
      <div class="charts">${this.lineChart('Crowns in the chest', hist.map(h => [h.d, h.cr]), '#d9a83a', fmtK)}${this.lineChart('Renown', hist.map(h => [h.d, h.rn]), '#7fbf6a', fmtK)}${this.lineChart('Swords in the company', hist.map(h => [h.d, h.ms]), PLAYER_COLOR, v => String(Math.round(v)))}</div>
      ${this.stackChart(hist)}
      <div class="pbox sm">${best ? `Deadliest blade: <b>${U.esc(best.name)}</b> with ${best.kills} kills. ` : ''}Rivals defeated: ${G.rivals.filter(r => !r.alive).length}. Towns you hold: ${myTowns().length}. Quests completed: ${(G.quests || []).filter(q => q.status === 'done').length}.${G.coalition ? ` A coalition rose against ${U.esc(coalitionName(G.coalition.target))} on day ${G.coalition.since}.` : ''}</div>
      <div class="row end"><button class="btn primary" id="smOk">Close</button></div>`;
    e$('smOk').onclick = () => UI.back();
  },
};

/* ---------- post-battle replay (phase 8) ---------- */
const Replay = {
  open(rep) {
    if (!rep || !rep.replay || rep.replay.length < 2 || !rep.tiles0) { UI.toast('No replay for this battle.'); return; }
    this.rep = rep; this.i = 0; this.playing = false;
    UI.open(c => this.render(c), { cls: 'wide' });
  },
  render(c) {
    const R = this.rep.replay;
    c.innerHTML = `<h2>Battle replay</h2><p class="dim sm">Step through the fight turn by turn. The ring marks whoever is acting; bars show health.</p>
      <div class="replay"><canvas id="rpCv" aria-label="Battle replay map"></canvas><div class="sm" id="rpCap" aria-live="polite"></div>
      <div class="rpbar"><button class="btn tiny" id="rpPrev" aria-label="Previous turn">◀</button><button class="btn tiny" id="rpPlay">Play</button><button class="btn tiny" id="rpNext" aria-label="Next turn">▶</button><input type="range" id="rpSlider" min="0" max="${R.length - 1}" value="0" aria-label="Turn"><span class="dim sm" id="rpPos"></span></div></div>
      <div class="row end"><button class="btn primary" id="rpOk">Close</button></div>`;
    const go = i => { this.i = U.clamp(i, 0, R.length - 1); e$('rpSlider').value = this.i; this.draw(); };
    e$('rpPrev').onclick = () => go(this.i - 1); e$('rpNext').onclick = () => go(this.i + 1);
    e$('rpSlider').oninput = e => go(+e.target.value);
    e$('rpPlay').onclick = () => { this.playing = !this.playing; e$('rpPlay').textContent = this.playing ? 'Pause' : 'Play'; if (this.playing) this.tick(); };
    e$('rpOk').onclick = () => { this.playing = false; UI.back(); };
    requestAnimationFrame(() => this.draw());
  },
  tick() {
    if (!this.playing || !e$('rpCv')) return;
    if (this.i >= this.rep.replay.length - 1) { this.playing = false; const b = e$('rpPlay'); if (b) b.textContent = 'Play'; return; }
    this.i++; e$('rpSlider').value = this.i; this.draw();
    setTimeout(() => this.tick(), 420);
  },
  draw() {
    const cv = e$('rpCv'); if (!cv) return;
    const tiles = this.rep.tiles0, h = tiles.length, w = tiles[0].length;
    const box = cv.parentElement.clientWidth || 560, T = Math.max(14, Math.floor(Math.min(box / w, 420 / h)));
    const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = w * T * dpr; cv.height = h * T * dpr; cv.style.width = w * T + 'px'; cv.style.height = h * T + 'px';
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const f = this.rep.replay[this.i];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { try { drawTile(ctx, tiles[y][x], x, y, T); } catch (e) { ctx.fillStyle = '#5d7a3a'; ctx.fillRect(x * T, y * T, T, T); } if (tiles[y][x].lv) { ctx.fillStyle = `rgba(255,240,200,${0.08 * tiles[y][x].lv})`; ctx.fillRect(x * T, y * T, T, T); } }
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; for (let x = 0; x <= w; x++) { ctx.beginPath(); ctx.moveTo(x * T, 0); ctx.lineTo(x * T, h * T); ctx.stroke(); } for (let y = 0; y <= h; y++) { ctx.beginPath(); ctx.moveTo(0, y * T); ctx.lineTo(w * T, y * T); ctx.stroke(); }
    for (const i of f.fire || []) { const x = i % w, y = Math.floor(i / w); ctx.fillStyle = 'rgba(255,120,40,.45)'; ctx.fillRect(x * T, y * T, T, T); }
    ctx.font = `600 ${Math.max(9, T * 0.28)}px system-ui, sans-serif`; ctx.textAlign = 'center';
    for (const [x, y, team, hp, act, name] of f.units) {
      const X = (x + .5) * T, Y = (y + .5) * T, col = team === 'P' ? PLAYER_COLOR : team === 'A' ? '#6fa8ff' : '#e0554a';
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(X, Y, T * .3, 0, 7); ctx.fill();
      ctx.fillStyle = '#1b140e'; ctx.fillRect(X - T * .35, Y + T * .34, T * .7, 4); ctx.fillStyle = hp > 50 ? '#7fbf6a' : hp > 25 ? '#d9a83a' : '#e0554a'; ctx.fillRect(X - T * .35, Y + T * .34, T * .7 * hp / 100, 4);
      if (act) { ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, T * .42, 0, 7); ctx.stroke(); }
      if (T >= 30) { ctx.fillStyle = '#1b140e'; ctx.fillText(String(name || '').slice(0, 1), X, Y + T * .1); }
    }
    e$('rpCap').innerHTML = `<b>Round ${f.r}</b> · ${U.esc(f.who || '')}${f.log && f.log[0] ? ` · <span class="dim">${U.esc(f.log[0])}</span>` : ''}`;
    e$('rpPos').textContent = `${this.i + 1}/${this.rep.replay.length}`;
  },
};
