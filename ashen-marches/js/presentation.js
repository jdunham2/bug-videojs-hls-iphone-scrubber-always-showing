'use strict';
/* Phase 6 presentation: company banner (colour and sigil shown on the map, in battle and on your
   towns), portraits rendered from the 3D models, and a photo mode for the map and battles. */

const BANNER_COLORS = ['#5fc4a6', '#c9483b', '#3f6fd1', '#d9a83a', '#7a4fc2', '#e8e1cf', '#3a8a3e', '#d06a9a', '#2b2b2b', '#e07a2e'];
const SIGILS = { none: 'Plain', tower: 'Tower', star: 'Star', chevron: 'Chevron', cross: 'Cross', sun: 'Sun', moon: 'Crescent', wolf: 'Wolf\'s head', axes: 'Crossed axes' };
const bannerOf = () => (G && G.banner) || { color: '#5fc4a6', sigil: 'none' };
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const f = c => Math.max(0, Math.min(255, Math.round(c * k))); return '#' + ((f(n >> 16) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, '0'); }
const inkFor = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 150 ? '#2a211a' : '#f3ead6'; };

/* Draw a sigil centred at (x, y) with size s. Used for flags, the picker and textures. */
function drawSigil(ctx, sigil, x, y, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = ctx.strokeStyle = col; ctx.lineWidth = s * 0.12; ctx.lineJoin = 'round';
  const P = pts => { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a * s, b * s) : ctx.moveTo(a * s, b * s)); ctx.closePath(); ctx.fill(); };
  switch (sigil) {
    case 'tower': P([[-0.3, 0.45], [-0.3, -0.25], [-0.42, -0.25], [-0.42, -0.45], [-0.26, -0.45], [-0.26, -0.35], [-0.08, -0.35], [-0.08, -0.45], [0.08, -0.45], [0.08, -0.35], [0.26, -0.35], [0.26, -0.45], [0.42, -0.45], [0.42, -0.25], [0.3, -0.25], [0.3, 0.45]]); break;
    case 'star': { const a = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.48, t = -Math.PI / 2 + i * Math.PI / 5; a.push([Math.cos(t) * r, Math.sin(t) * r]); } P(a); break; }
    case 'chevron': P([[-0.48, 0.3], [0, -0.3], [0.48, 0.3], [0.48, 0.05], [0, -0.55], [-0.48, 0.05]]); break;
    case 'cross': P([[-0.1, -0.48], [0.1, -0.48], [0.1, -0.1], [0.45, -0.1], [0.45, 0.1], [0.1, 0.1], [0.1, 0.48], [-0.1, 0.48], [-0.1, 0.1], [-0.45, 0.1], [-0.45, -0.1], [-0.1, -0.1]]); break;
    case 'sun': ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(t) * s * 0.28, Math.sin(t) * s * 0.28); ctx.lineTo(Math.cos(t) * s * 0.46, Math.sin(t) * s * 0.46); ctx.stroke(); } break;
    case 'moon': ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(s * 0.18, -s * 0.08, s * 0.36, 0, 7); ctx.fill(); break;
    case 'wolf': P([[-0.38, -0.45], [-0.18, -0.15], [0.18, -0.15], [0.38, -0.45], [0.36, 0.0], [0.2, 0.3], [0, 0.48], [-0.2, 0.3], [-0.36, 0.0]]); break;
    case 'axes': for (const k of [1, -1]) { ctx.save(); ctx.rotate(k * 0.75); ctx.fillRect(-s * 0.04, -s * 0.48, s * 0.08, s * 0.96); ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.quadraticCurveTo(k * s * 0.3, -s * 0.42, k * s * 0.26, -s * 0.18); ctx.lineTo(0, -s * 0.24); ctx.fill(); ctx.restore(); } break;
  }
  ctx.restore();
}
function bannerCanvas(w, h, b) {
  b = b || bannerOf();
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = b.color; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = shade(b.color, 0.7); ctx.fillRect(0, h * 0.88, w, h * 0.12);
  if (b.sigil && b.sigil !== 'none') drawSigil(ctx, b.sigil, w * 0.5, h * 0.46, Math.min(w, h) * 0.78, inkFor(b.color));
  return c;
}
const Banner = {
  key: () => { const b = bannerOf(); return b.color + b.sigil; },
  _mats: {},
  /* the flag material for a faction colour: your banner gets the sigil texture */
  flagMat(color) {
    if (color !== PLAYER_COLOR || typeof THREE === 'undefined') return M3.mat(color, { double: true });
    const k = this.key();
    if (!this._mats[k]) { const tex = new THREE.CanvasTexture(bannerCanvas(128, 80)); this._mats[k] = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }); }
    return this._mats[k];
  },
  apply() {
    const b = bannerOf();
    PLAYER_COLOR = b.color; LOOK_TABARD.player = b.color;
    FACTIONS.player.color = b.color; FACTIONS.player.dark = shade(b.color, 0.5);
    if (typeof _portraitCache !== 'undefined') _portraitCache.clear();
    Portrait3D.cache.clear();
    if (typeof OW3 !== 'undefined' && OW3.on && OW3.player) {
      OW3.player.userData.ban.userData.flag.material = this.flagMat(PLAYER_COLOR);
      OW3.refreshPlayerFigures && OW3.refreshPlayerFigures();
      for (const id in OW3.towns) OW3.towns[id].owner = null; // repaint town flags next frame
    }
  },
  open() {
    const b = Object.assign({}, bannerOf());
    UI.open(c => {
      const draw = () => {
        c.innerHTML = `<h2>Your banner</h2><p class="dim sm">Shown on the map, on your towns and keep, over your soldiers in battle and on their tabards.</p>
          <div class="row" style="gap:16px;align-items:flex-start;flex-wrap:wrap"><div id="bnPrev" style="flex:none"></div><div style="flex:1;min-width:220px">
          <b class="sm">Colour</b><div class="acts" style="margin:4px 0 10px">${BANNER_COLORS.map(col => `<button class="btn tiny${b.color === col ? ' on' : ''}" data-bc="${col}" aria-label="Colour ${col}" style="width:30px;height:26px;background:${col};border-color:${b.color === col ? '#fff' : 'transparent'}"></button>`).join('')}</div>
          <b class="sm">Sigil</b><div class="acts" style="margin-top:4px">${Object.keys(SIGILS).map(k => `<button class="btn tiny${b.sigil === k ? ' on' : ''}" data-bs="${k}">${SIGILS[k]}</button>`).join('')}</div></div></div>
          <div class="row end"><button class="btn" id="bnNo">Cancel</button><button class="btn primary" id="bnOk">Raise it</button></div>`;
        const pv = bannerCanvas(150, 96, b); pv.style.cssText = 'border-radius:4px;box-shadow:0 4px 14px #0008;display:block'; e$('bnPrev').appendChild(pv);
        c.querySelectorAll('[data-bc]').forEach(x => x.onclick = () => { b.color = x.dataset.bc; draw(); });
        c.querySelectorAll('[data-bs]').forEach(x => x.onclick = () => { b.sigil = x.dataset.bs; draw(); });
        e$('bnNo').onclick = () => UI.back();
        e$('bnOk').onclick = () => { G.banner = b; Banner.apply(); addLog(`${G.company} raises a new banner: ${SIGILS[b.sigil].toLowerCase()} on ${b.color}.`, 'company'); Game.save(); UI.closeAll(); UI.side(); UI.hud(); };
      };
      draw();
    });
  },
};

/* ---------- portraits rendered from the 3D models ---------- */
const Portrait3D = {
  cache: new Map(), queue: [], r: null, busy: false,
  ok() { return typeof THREE !== 'undefined' && Prefs.three && !Prefs.perf && this.init(); },
  init() {
    if (this.r) return true;
    if (this.failed) return false;
    try {
      this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 128;
      this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.r.setClearColor(0x000000, 0);
      this.scene = new THREE.Scene();
      this.scene.add(new THREE.HemisphereLight('#fff4e0', '#3a2f26', 0.85));
      const d = new THREE.DirectionalLight('#ffe6c0', 0.9); d.position.set(3, 4, 2); this.scene.add(d);
      const rim = new THREE.DirectionalLight('#9fc0ff', 0.5); rim.position.set(-3, 2, -2); this.scene.add(rim);
      this.cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
      return true;
    } catch (e) { this.failed = true; return false; }
  },
  key: (doll, size) => JSON.stringify(doll) + '|' + size + '|' + PLAYER_COLOR,
  get(doll, size) { return this.cache.get(this.key(doll, size)); },
  request(doll, size) {
    const k = this.key(doll, size);
    if (this.cache.has(k) || this.queue.some(q => q.k === k)) return;
    this.queue.push({ k, doll, size });
    if (!this.busy) { this.busy = true; requestAnimationFrame(() => this.pump()); }
  },
  pump() {
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < 12) {
      const q = this.queue.shift();
      try { this.cache.set(q.k, this.render(q.doll)); } catch (e) { this.failed = true; this.queue = []; break; }
      document.querySelectorAll(`img[data-p3="${CSS.escape(q.k)}"]`).forEach(img => { img.src = this.cache.get(q.k); img.classList.add('p3d'); });
    }
    if (this.cache.size > 250) this.cache.delete(this.cache.keys().next().value);
    if (this.queue.length) requestAnimationFrame(() => this.pump()); else this.busy = false;
  },
  render(doll) {
    const fig = M3.figure(doll);
    this.scene.add(fig);
    const wolf = doll.kind === 'wolf', big = (doll.big ? 1.2 : 1) * (doll.kind === 'orc' ? 1.08 : 1) * (doll.mounted ? 1.5 : 1);
    if (wolf) { this.cam.position.set(1.5, 0.6, 0.9); this.cam.lookAt(0.1, 0.32, 0); }
    else { const hy = 0.64 * big; this.cam.position.set(1.35 * big, hy + 0.08, 0.5 * big); this.cam.lookAt(0, hy, 0); }
    this.r.render(this.scene, this.cam);
    const src = this.cv.toDataURL();
    this.scene.remove(fig);
    return src;
  },
};

/* ---------- photo mode ---------- */
const PhotoMode = {
  on: false,
  canvas() {
    if (!e$('battle').hidden) return BT3.on ? e$('bt3') : e$('btCanvas');
    return Prefs.three && typeof OW3 !== 'undefined' && OW3.on ? e$('map3') : e$('map');
  },
  enter() {
    if (this.on) return;
    UI.closeAll();
    this.on = true; this.wasRunning = G.running; G.running = false;
    document.body.classList.add('photo');
    const bar = document.createElement('div'); bar.id = 'photoBar';
    bar.innerHTML = `<span class="sm dim">Photo mode · drag and scroll to frame the shot${typeof BT3 !== 'undefined' && BT3.on && !e$('battle').hidden ? ' · F toggles free camera' : ''}</span><button class="btn tiny" id="phTime">Time of day</button><button class="btn tiny primary" id="phSnap">Take photo</button><button class="btn tiny" id="phExit">Exit</button>`;
    document.body.appendChild(bar);
    e$('phSnap').onclick = () => this.snap();
    e$('phExit').onclick = () => this.exit();
    e$('phTime').onclick = () => { if (e$('battle').hidden) { G.hour = (G.hour + 3) % 24; } };
    this.key = e => { if (e.key === 'Escape') this.exit(); };
    addEventListener('keydown', this.key);
  },
  exit() {
    if (!this.on) return;
    this.on = false; document.body.classList.remove('photo');
    const bar = e$('photoBar'); if (bar) bar.remove();
    removeEventListener('keydown', this.key);
    if (this.wasRunning && e$('battle').hidden) G.running = true;
  },
  snap() {
    const cv = this.canvas();
    let src;
    try {
      if (cv === e$('bt3')) BT3.r.render(BT3.scene, BT3.camera);
      else if (cv === e$('map3')) OW3.r.render(OW3.scene, OW3.camera);
      src = cv.toDataURL('image/png');
    } catch (e) { UI.toast('Could not capture the picture.'); return; }
    const name = `${(G.company || 'company').replace(/[^\w]+/g, '-').toLowerCase()}-day-${G.day}.png`;
    Sfx.play && Sfx.play('coin');
    this.exit();
    UI.open(c => {
      c.innerHTML = `<h2>Photo</h2><img src="${src}" alt="Your photo" style="width:100%;border-radius:6px;display:block;margin:6px 0 10px">
        <div class="row end"><button class="btn" id="phBack">Close</button><a class="btn primary" id="phSave" download="${name}" href="${src}">Save image</a></div>`;
      e$('phBack').onclick = () => UI.closeAll();
    });
  },
};

{ const b = e$('btPhoto'); if (b) b.onclick = () => PhotoMode.enter(); }
