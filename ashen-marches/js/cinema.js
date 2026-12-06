'use strict';
/* Phase 12 presentation: a cinematic camera for the big moments (a town falling, a ruler crowned, a
   jarl slain), portraits that age with the mercenaries, and a faction layer in the soundtrack. */

/* ---------- the cinematic camera ---------- */
const CINE_KINDS = { fall: 'A town falls', crown: 'A ruler is crowned', jarl: 'The jarl is slain', death: 'A lord is dead' };
const Cine = {
  q: [], cur: null, seen: 0,
  /* Called from game logic; does nothing headless or when the player has turned it off. */
  queue(kind, pt, title, sub) {
    if (typeof document === 'undefined' || !pt || typeof Prefs === 'undefined') return;
    if (Prefs.cine === false) { if (typeof cineTranscript === 'function') cineTranscript({ kind, title, place: pt.name || null }); return; } // off: still kept as text in the Chronicle
    if (kind === 'fall' && pt.owner !== 'player' && U.dist(pt, G.player) > 650 && !(G.crownWar && !G.crownWar.over)) return; // only nearby falls, unless it matters
    if (this.q.length > 3) return;
    this.q.push({ kind, x: pt.x, y: pt.y, title, place: pt.name || null, sub: sub || CINE_KINDS[kind] || '' });
  },
  busy() { return !!this.cur; },
  /* Driven by the frame loop: pans the camera out to the moment, holds, then hands it back. */
  tick(now) {
    if (!this.cur) {
      if (!this.q.length || UI.isOpen() || !document.getElementById('battle').hidden) return false;
      this.cur = Object.assign(this.q.shift(), { t0: now });
      this.seen++;
      const OWc = OW3.on ? OW3.cam : OW.cam;
      this.cur.from = { x: OWc.x, y: OW3.on ? OWc.z : OWc.y, zoom: OWc.zoom, follow: OWc.follow };
      this.cur.wasRunning = G.running; G.running = false;
      this.cur.line = typeof narrate === 'function' ? narrate(this.cur) : '';
      this.cur.textOnly = typeof cineTextOnly === 'function' && cineTextOnly();
      if (typeof cineTranscript === 'function') cineTranscript(this.cur);
      this.bars(true, this.cur);
      if (typeof Sfx !== 'undefined') Sfx.play(this.cur.kind === 'crown' ? 'fanfare' : 'horn');
    }
    const c = this.cur, t = (now - c.t0) / 1000, OWc = OW3.on ? OW3.cam : OW.cam;
    const PAN = 1.2, HOLD = 2.6, BACK = 1;
    // the narration is typed out under the title, like a voice over the scene
    const nEl = document.querySelector('#cineBars .cine-n'); if (nEl && c.line) nEl.textContent = c.line.slice(0, Math.max(0, Math.round((t - 0.4) * 38)));
    if (c.textOnly) { if (t > 4.6) this.end(); return true; } // captions only: no camera flight
    OWc.follow = false;
    const k = t < PAN ? easeInOut(t / PAN) : t < PAN + HOLD ? 1 : Math.max(0, 1 - easeInOut((t - PAN - HOLD) / BACK));
    const tx = U.lerp(c.from.x, c.x, k), ty = U.lerp(c.from.y, c.y, k);
    if (OW3.on) { OWc.x = tx; OWc.z = ty; OWc.zoom = U.lerp(c.from.zoom, Math.max(c.from.zoom, 3), k); OWc.tyaw = (OWc.tyaw || 0) + 0.0015; }
    else { OWc.zoom = U.lerp(c.from.zoom, Math.max(2, c.from.zoom), k); OWc.x = tx; OWc.y = ty; OW.clampCam(); }
    if (t > PAN + HOLD + BACK) this.end();
    return true;
  },
  end() {
    const c = this.cur; if (!c) return;
    const OWc = OW3.on ? OW3.cam : OW.cam;
    OWc.follow = c.from.follow !== false; OWc.zoom = c.from.zoom;
    this.cur = null; this.bars(false);
    if (c.wasRunning && !this.q.length) G.running = true;
  },
  skip() { if (this.cur) { this.q.length = 0; this.cur.t0 = -1e9; this.end(); } },
  bars(on, c) {
    let el = document.getElementById('cineBars');
    if (!el) { el = document.createElement('div'); el.id = 'cineBars'; el.className = 'cine'; el.innerHTML = '<div class="cine-top"></div><div class="cine-bot"><div class="cine-cap"><b class="cine-t"></b><span class="cine-s"></span><i class="cine-n" aria-hidden="true"></i></div><button class="btn tiny" id="cineSkip">Skip</button></div>'; document.body.appendChild(el); el.querySelector('#cineSkip').onclick = () => this.skip(); }
    el.classList.toggle('on', !!on);
    el.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on && c) { el.querySelector('.cine-t').textContent = c.title; el.querySelector('.cine-s').textContent = c.sub; el.querySelector('.cine-n').textContent = ''; el.classList.toggle('text-only', !!c.textOnly); if (typeof UI !== 'undefined' && UI.announce) UI.announce(`${c.sub}: ${c.title}. ${c.line || ''}`); }
  },
};
const easeInOut = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;

/* ---------- portraits that age ---------- */
/* Age when they joined comes from their background; they get a year older every 240 days. */
const BG_AGE = { farmhand: 19, hunter: 24, deserter: 26, sellsword: 31, thief: 22, noble: 27, brawler: 25, monk: 34 };
function mercAge(m) {
  if (!m) return 25;
  if (m.age0 == null) m.age0 = (BG_AGE[m.bg] || 24) + (m.id * 7919 % 11) - 3;
  const years = Math.floor(Math.max(0, (G ? G.day : 1) - (m.joined || 1)) / (typeof YEAR_DAYS !== 'undefined' ? YEAR_DAYS : 240));
  return m.age0 + years + (m.childOf ? -Math.max(0, m.age0 - 16) : 0);
}
/* Hair goes grey from about forty, white past sixty. */
function agedHair(hex, age) {
  if (!hex || age < 38) return hex;
  const g = U.clamp((age - 38) / 24, 0, 0.85);
  const n = parseInt(hex.slice(1), 16), r = n >> 16, gg = (n >> 8) & 255, b = n & 255, grey = 200;
  const mix = (c) => Math.round(c + (grey - c) * g);
  return '#' + ((1 << 24) + (mix(r) << 16) + (mix(gg) << 8) + mix(b)).toString(16).slice(1);
}
/* The doll used for portraits carries the age bucket, so the cache redraws as they grow older. */
function ageDoll(d, m) {
  const age = mercAge(m), band = Math.floor(age / 5) * 5;
  d.age = band; d.hair = agedHair(d.hair, band);
  return d;
}
/* Drawn by drawFigure after the face: lines at the eye and a hollow cheek. */
function drawAgeLines(ctx, d) {
  if (!d.age || d.age < 42) return;
  ctx.strokeStyle = 'rgba(40,24,16,' + U.clamp((d.age - 40) / 40, 0.2, 0.55) + ')'; ctx.lineWidth = 0.45;
  ctx.beginPath(); ctx.moveTo(5.2, -15.6); ctx.lineTo(6.6, -16.3); ctx.moveTo(5.3, -14.8); ctx.lineTo(6.7, -14.6); ctx.stroke();
  if (d.age >= 52) { ctx.beginPath(); ctx.moveTo(3.2, -12.8); ctx.quadraticCurveTo(4.6, -12.2, 5.4, -12.9); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0.5, -18.2); ctx.lineTo(4.5, -18.4); ctx.stroke(); }
}

/* ---------- a faction layer in the soundtrack ---------- */
/* Each house adds its own motif over the travel music when the company is in its lands. */
const FACTION_MOTIFS = {
  valcrest: { wave: 'square', notes: [0, 4, 7, 12], every: 8, vol: 0.012, name: 'a brass call' },
  guild: { wave: 'triangle', notes: [0, 2, 4, 7, 9], every: 4, vol: 0.016, name: 'a lute run' },
  blackmaw: { wave: 'sawtooth', notes: [0, 0, 3, 0], every: 4, vol: 0.012, drum: true, name: 'war drums' },
  redtide: { wave: 'triangle', notes: [0, 5, 7, 5, 3], every: 6, vol: 0.016, name: 'a sea shanty' },
  paleflame: { wave: 'sine', notes: [0, 7, 12, 7], every: 16, vol: 0.03, long: true, name: 'a chant' },
  northmen: { wave: 'sawtooth', notes: [0, 3, 5], every: 8, vol: 0.012, drum: true, name: 'a Reaver horn' },
  player: { wave: 'triangle', notes: [0, 4, 7, 4, 9, 7], every: 4, vol: 0.016, name: 'your own banner song' },
};
function musicFaction() {
  if (!G || !G.player) return null;
  const t = nearestTown(G.player, x => x.kind !== 'keep');
  return t && U.dist(t, G.player) < 260 ? t.owner : null;
}
function factionLayer(M, s, t, sec) {
  if (!Music.ctx || Music.mode === 'battle') return;
  const f = Music.faction, F = f && FACTION_MOTIFS[f]; if (!F) return;
  if (s % F.every === 0) {
    const n = F.notes[(s / F.every | 0) % F.notes.length];
    Music.note(M.root + 12 + n, t, F.long ? sec * F.every : sec * 1.4, F.wave, F.vol);
  }
  if (F.drum && s % 8 === 4) Music.drum(t, false);
}
