// The Dungeon Architect: a tile editor for player-made dungeons (paint floors, lava, ice and traps; place the start,
// the boss, monsters and shrines), live solvable/fair validation, save + share codes, play-testing, and a browser
// of featured / top-rated / new dungeons with star ratings.
import { G } from './state.js';
import { blankLayout, validateLayout, C_THREAT, C_BOSSES, C_BIOMES, C_SHRINES, C_LIMITS, C_MIN, C_MAX } from '../shared/custom.js';
import { ENEMIES } from '../shared/enemies.js';
import { BIOME_INFO } from '../shared/dungeon.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TILE_COL = { 0: '#1b1816', 1: '#6a6058', 3: '#e0501a', 4: '#9ad0f0', 5: '#8a7a60' };
const TOOLS = [
  ['room', '▭ Room', 'Drag to carve a rectangular room'], ['floor', '▦ Floor', 'Paint floor'], ['wall', '■ Wall', 'Paint wall'],
  ['lava', '♨ Lava', 'Burning tiles (impassable for the solvability check)'], ['ice', '❄ Ice', 'Slippery floor'], ['trap', '⨯ Spikes', 'Spike traps (keep one clear route to the boss)'],
  ['start', '⚑ Start', 'Where heroes arrive'], ['boss', '☠ Boss', 'The boss lair'], ['spawn', '👹 Monster', 'Place a monster'], ['shrine', '◆ Shrine', 'A buff shrine'], ['erase', '⌫ Erase', 'Remove a monster, shrine or boss'],
];
const BOSS_NAMES = Object.fromEntries(C_BOSSES.map((k) => [k, ENEMIES[k].name]));

export class Architect {
  constructor(ui) {
    this.ui = ui; this.tab = 'edit'; this.tool = 'room'; this.brush = 1; this.spawnType = 'skeleton'; this.elite = false; this.bossType = 'boss'; this.shrineKind = 'fury';
    this.L = blankLayout(); this.code = null; this.sort = 'featured'; this.list = []; this.drag = null; this.hover = null;
  }
  open(tab) { if (tab) this.tab = tab; this.ui.openPanel('architect'); this.render(); if (this.tab === 'browse') G.net.send({ t: 'dgList', sort: this.sort }); }
  render() {
    const body = $('archBody');
    $('archTabs').innerHTML = [['edit', 'Editor'], ['browse', 'Browse dungeons']].map(([k, n]) => `<button class="stab ${this.tab === k ? 'on' : ''}" data-k="${k}">${n}</button>`).join('');
    $('archTabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { this.tab = b.dataset.k; this.render(); if (this.tab === 'browse') G.net.send({ t: 'dgList', sort: this.sort }); }));
    if (this.tab === 'browse') return this.renderBrowse(body);
    const L = this.L;
    body.innerHTML = `<div class="arch">
      <div class="arch-tools">
        <input id="archName" maxlength="32" value="${esc(L.name)}" placeholder="Dungeon name" />
        <select id="archBiome">${C_BIOMES.map((b) => `<option value="${b}" ${L.biome === b ? 'selected' : ''}>${BIOME_INFO[b].name}</option>`).join('')}</select>
        <div class="arch-grid">${TOOLS.map(([k, n, tip]) => `<button class="tool ${this.tool === k ? 'on' : ''}" data-tool="${k}" title="${esc(tip)}">${n}</button>`).join('')}</div>
        <div class="arch-opt">${['floor', 'wall', 'lava', 'ice', 'trap'].includes(this.tool) ? `Brush <button class="btn small ${this.brush === 1 ? 'on' : ''}" data-brush="1">1</button><button class="btn small ${this.brush === 3 ? 'on' : ''}" data-brush="3">3×3</button>` : ''}
          ${this.tool === 'spawn' ? `<select id="archSpawn">${Object.keys(C_THREAT).map((k) => `<option value="${k}" ${this.spawnType === k ? 'selected' : ''}>${ENEMIES[k].name} (${C_THREAT[k]})</option>`).join('')}</select><label><input type="checkbox" id="archElite" ${this.elite ? 'checked' : ''}> Elite ×2.5</label>` : ''}
          ${this.tool === 'boss' ? `<select id="archBoss">${C_BOSSES.map((k) => `<option value="${k}" ${this.bossType === k ? 'selected' : ''}>${BOSS_NAMES[k]}</option>`).join('')}</select>` : ''}
          ${this.tool === 'shrine' ? `<select id="archShrine">${C_SHRINES.map((k) => `<option value="${k}" ${this.shrineKind === k ? 'selected' : ''}>${k}</option>`).join('')}</select>` : ''}</div>
        <div class="arch-val" id="archVal"></div>
        <div class="arch-btns"><button class="btn small" id="archNew">New</button><button class="btn small" id="archSave">${this.code ? 'Update' : 'Save & share'}</button><button class="btn small primary" id="archPlay">Save & play</button></div>
        <div class="arch-load"><input id="archCode" maxlength="6" placeholder="Code" value="${esc(this.code || '')}" /><button class="btn small" id="archLoad">Load</button>${this.code ? `<span class="small">Share code <b class="code">${this.code}</b></span>` : ''}</div>
      </div>
      <canvas id="archCanvas" width="560" height="560"></canvas>
    </div>`;
    body.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => { this.tool = b.dataset.tool; this.render(); }));
    body.querySelectorAll('[data-brush]').forEach((b) => (b.onclick = () => { this.brush = +b.dataset.brush; this.render(); }));
    $('archName').oninput = (e) => { L.name = e.target.value; };
    $('archBiome').onchange = (e) => { L.biome = e.target.value; this.validate(); };
    if ($('archSpawn')) $('archSpawn').onchange = (e) => { this.spawnType = e.target.value; };
    if ($('archElite')) $('archElite').onchange = (e) => { this.elite = e.target.checked; };
    if ($('archBoss')) $('archBoss').onchange = (e) => { this.bossType = e.target.value; if (L.boss) { L.boss.type = this.bossType; this.draw(); this.validate(); } };
    if ($('archShrine')) $('archShrine').onchange = (e) => { this.shrineKind = e.target.value; };
    $('archNew').onclick = () => { this.L = blankLayout(); this.code = null; this.render(); };
    $('archSave').onclick = () => this.save(false);
    $('archPlay').onclick = () => this.save(true);
    $('archLoad').onclick = () => { const c = $('archCode').value.trim().toUpperCase(); if (c) G.net.send({ t: 'dgGet', code: c }); };
    const cv = $('archCanvas');
    cv.onmousedown = (e) => { const c = this.cell(e); if (!c) return; this.drag = { x0: c.x, y0: c.y, x1: c.x, y1: c.y }; if (this.tool !== 'room') this.apply(c.x, c.y); };
    cv.onmousemove = (e) => { const c = this.cell(e); this.hover = c; if (this.drag && c) { this.drag.x1 = c.x; this.drag.y1 = c.y; if (['floor', 'wall', 'lava', 'ice', 'trap'].includes(this.tool)) this.apply(c.x, c.y); } this.draw(); };
    cv.onmouseup = () => { if (this.drag && this.tool === 'room') { const d = this.drag; for (let y = Math.min(d.y0, d.y1); y <= Math.max(d.y0, d.y1); y++) for (let x = Math.min(d.x0, d.x1); x <= Math.max(d.x0, d.x1); x++) this.setTile(x, y, '1'); } this.drag = null; this.draw(); this.validate(); };
    cv.onmouseleave = () => { this.hover = null; this.draw(); };
    this.draw(); this.validate();
  }
  cell(e) { const cv = $('archCanvas'), r = cv.getBoundingClientRect(), s = this.cs(), x = Math.floor(((e.clientX - r.left) * (cv.width / r.width)) / s), y = Math.floor(((e.clientY - r.top) * (cv.height / r.height)) / s); return x >= 0 && y >= 0 && x < this.L.w && y < this.L.h ? { x, y } : null; }
  cs() { return Math.floor(560 / Math.max(this.L.w, this.L.h)); }
  setTile(x, y, c) { const L = this.L; if (x <= 0 || y <= 0 || x >= L.w - 1 || y >= L.h - 1) return; const t = L.tiles.split(''); t[y * L.w + x] = c; L.tiles = t.join(''); }
  apply(x, y) {
    const L = this.L, map = { floor: '1', wall: '0', lava: '3', ice: '4', trap: '5' };
    if (map[this.tool]) { const r = this.brush === 3 ? 1 : 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) this.setTile(x + dx, y + dy, map[this.tool]); }
    else if (this.tool === 'start') L.start = [x, y];
    else if (this.tool === 'boss') L.boss = { x, y, type: this.bossType };
    else if (this.tool === 'spawn') { L.spawns = L.spawns.filter((s) => s[0] !== x || s[1] !== y); L.spawns.push([x, y, this.spawnType, this.elite ? 1 : 0]); }
    else if (this.tool === 'shrine') { L.shrines = L.shrines.filter((s) => s[0] !== x || s[1] !== y); L.shrines.push([x, y, this.shrineKind]); }
    else if (this.tool === 'erase') { L.spawns = L.spawns.filter((s) => s[0] !== x || s[1] !== y); L.shrines = L.shrines.filter((s) => s[0] !== x || s[1] !== y); if (L.boss && L.boss.x === x && L.boss.y === y) L.boss = null; }
    this.draw(); this.validate();
  }
  draw() {
    const cv = $('archCanvas'); if (!cv) return;
    const x = cv.getContext('2d'), L = this.L, s = this.cs();
    x.fillStyle = '#0c0a09'; x.fillRect(0, 0, cv.width, cv.height);
    for (let j = 0; j < L.h; j++) for (let i = 0; i < L.w; i++) { const c = L.tiles[j * L.w + i]; x.fillStyle = TILE_COL[c]; x.fillRect(i * s, j * s, s - 1, s - 1); if (c === '5') { x.strokeStyle = '#2a2018'; x.beginPath(); x.moveTo(i * s + 3, j * s + 3); x.lineTo(i * s + s - 4, j * s + s - 4); x.moveTo(i * s + s - 4, j * s + 3); x.lineTo(i * s + 3, j * s + s - 4); x.stroke(); } }
    const glyph = (i, j, ch, col, size = 0.8) => { x.fillStyle = col; x.font = `800 ${Math.floor(s * size)}px Inter, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, i * s + s / 2, j * s + s / 2 + 1); };
    if (L.start) { x.strokeStyle = 'rgba(122,255,176,.35)'; x.beginPath(); x.arc((L.start[0] + 0.5) * s, (L.start[1] + 0.5) * s, C_LIMITS.safeRadius * s, 0, 7); x.stroke(); glyph(L.start[0], L.start[1], '⚑', '#7affb0'); }
    for (const sp of L.spawns) { x.fillStyle = sp[3] ? '#ffb030' : '#ff5a4a'; x.beginPath(); x.arc((sp[0] + 0.5) * s, (sp[1] + 0.5) * s, s * 0.32, 0, 7); x.fill(); glyph(sp[0], sp[1], ENEMIES[sp[2]]?.name[0] || '?', '#1a0a06', 0.5); }
    for (const sh of L.shrines) glyph(sh[0], sh[1], '◆', '#5ab0ff');
    if (L.boss) glyph(L.boss.x, L.boss.y, '☠', '#ff3a2a', 1);
    if (this.drag && this.tool === 'room') { const d = this.drag; x.strokeStyle = '#ffd34d'; x.lineWidth = 2; x.strokeRect(Math.min(d.x0, d.x1) * s, Math.min(d.y0, d.y1) * s, (Math.abs(d.x1 - d.x0) + 1) * s, (Math.abs(d.y1 - d.y0) + 1) * s); x.lineWidth = 1; }
    if (this.hover) { x.strokeStyle = 'rgba(255,255,255,.6)'; x.strokeRect(this.hover.x * s, this.hover.y * s, s - 1, s - 1); }
  }
  validate() {
    const V = validateLayout(this.L), el = $('archVal'); if (!el) return V;
    const st = V.stats, th = st.threat || 0;
    el.innerHTML = `<div class="small">${V.ok ? '<b style="color:#7affb0">✓ Solvable and fair</b>' : '<b style="color:#ff7a5a">✗ Not publishable yet</b>'}</div>
      <div class="threat"><i style="width:${Math.min(100, (th / C_LIMITS.threat) * 100)}%;background:${th > C_LIMITS.threat ? '#ff5a3a' : '#ffb030'}"></i><span>Threat ${th} / ${C_LIMITS.threat} · ${st.spawns || 0} monsters${st.path > 0 ? ` · path ${st.path}` : ''}</span></div>
      ${V.errors.map((e) => `<div class="err">• ${esc(e)}</div>`).join('')}${V.warnings.map((w) => `<div class="warn">• ${esc(w)}</div>`).join('')}`;
    return V;
  }
  save(play) {
    const V = this.validate(); if (!V.ok) { G.ui.toast(V.errors[0], '#ff7a5a'); return; }
    this.playAfter = play; G.net.send({ t: 'dgSave', layout: { ...this.L, code: this.code || undefined } });
  }
  renderBrowse(body) {
    const stars = (r) => '★★★★★'.slice(0, Math.round(r)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(r));
    body.innerHTML = `<div class="stabs">${[['featured', 'Featured'], ['top', 'Top rated'], ['new', 'Newest'], ['mine', 'Mine']].map(([k, n]) => `<button class="stab ${this.sort === k ? 'on' : ''}" data-sort="${k}">${n}</button>`).join('')}</div>
      <div class="dg-list">${this.list.length ? this.list.map((d, i) => `<div class="dg-row ${this.sort === 'featured' && i < 3 ? 'feat' : ''}"><div><b>${esc(d.name)}</b> <span class="muted small">by ${esc(d.author)} · ${esc(BIOME_INFO[d.biome]?.name || d.biome)} · ${d.size} · ${esc(BOSS_NAMES[d.boss] || d.boss)}</span>
          <div class="small"><span class="stars">${stars(d.rating)}</span> ${d.votes ? `${d.rating} (${d.votes})` : 'no ratings yet'} · ${d.plays} plays · ${d.clears} clears · threat ${d.threat} · <span class="code">${d.code}</span></div></div>
          <div class="dg-btns"><button class="btn small primary" data-play="${d.code}">Play</button><button class="btn small" data-open="${d.code}">${this.sort === 'mine' ? 'Edit' : 'Remix'}</button></div></div>`).join('') : '<div class="muted">No dungeons here yet. Build one in the editor!</div>'}</div>`;
    body.querySelectorAll('[data-sort]').forEach((b) => (b.onclick = () => { this.sort = b.dataset.sort; G.net.send({ t: 'dgList', sort: this.sort }); this.renderBrowse(body); }));
    body.querySelectorAll('[data-play]').forEach((b) => (b.onclick = () => { this.ui.closePanel('architect'); G.net.send({ t: 'dgPlay', code: b.dataset.play }); }));
    body.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => { this.openRemix = this.sort !== 'mine'; G.net.send({ t: 'dgGet', code: b.dataset.open }); }));
  }
  // ---- server replies ----
  onSaved(m) { this.code = m.code; G.ui.toast(m.updated ? `Dungeon ${m.code} updated` : `Published! Share code ${m.code}`, '#ffd34d', 'Friends can load it in the Dungeon Architect'); try { navigator.clipboard?.writeText(m.code)?.catch?.(() => {}); } catch (e) { /* no clipboard */ } if (this.playAfter) { this.ui.closePanel('architect'); G.net.send({ t: 'dgPlay', code: m.code }); } else this.render(); }
  onError(m) { G.ui.toast(m.text, '#ff7a5a'); }
  onList(m) { if (m.sort !== this.sort) return; this.list = m.list; if (this.tab === 'browse' && !$('architect').classList.contains('hidden')) this.renderBrowse($('archBody')); }
  onLayout(m) { this.L = JSON.parse(JSON.stringify(m.layout)); this.code = m.mine && !this.openRemix ? m.code : null; if (this.openRemix) this.L.name = `${m.layout.name} (remix)`.slice(0, 32); this.openRemix = false; this.tab = 'edit'; this.render(); }
}

/** after clearing a custom dungeon: a five-star rating prompt */
export function ratePrompt(code) {
  let el = $('ratePrompt'); if (!el) { el = document.createElement('div'); el.id = 'ratePrompt'; document.body.appendChild(el); }
  el.innerHTML = `<div class="rp-t">Rate this dungeon</div><div class="rp-stars">${[1, 2, 3, 4, 5].map((n) => `<button data-s="${n}">★</button>`).join('')}</div><button class="btn small" id="rpSkip">Skip</button>`;
  el.classList.remove('hidden');
  el.querySelectorAll('[data-s]').forEach((b) => { b.onmouseenter = () => el.querySelectorAll('[data-s]').forEach((o) => o.classList.toggle('on', +o.dataset.s <= +b.dataset.s)); b.onclick = () => { G.net.send({ t: 'dgRate', code, stars: +b.dataset.s }); el.classList.add('hidden'); }; });
  $('rpSkip').onclick = () => el.classList.add('hidden');
}
export { C_MIN, C_MAX };
