'use strict';
/* Overworld map: pre-rendered terrain, roads, towns, parties, fog of vision, camera and input. */

const VISION = 175;
const OW = {
  cv: null, ctx: null, terrain: null, cam: { zoom: 1, x: WORLD_W / 2, y: WORLD_H / 2, follow: true }, hover: null, drag: null,

  init() {
    this.cv = document.getElementById('map');
    this.ctx = this.cv.getContext('2d');
    const cv = this.cv;
    const pos = e => { const r = cv.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => { const p = pos(e); this.drag = { sx: p.sx, sy: p.sy, cx: this.cam.x, cy: this.cam.y, moved: false, id: e.pointerId }; });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (this.drag && this.drag.id === e.pointerId) {
        const dx = p.sx - this.drag.sx, dy = p.sy - this.drag.sy;
        if (Math.hypot(dx, dy) > 6) this.drag.moved = true;
        if (this.drag.moved && this.cam.zoom > 1.01) { const k = this.scale(); this.cam.x = this.drag.cx - dx / k; this.cam.y = this.drag.cy - dy / k; this.cam.follow = false; this.clampCam(); }
      }
      if (e.pointerType === 'mouse') { this.hover = this.toWorld(p.sx, p.sy); this.updateTip(p); }
    });
    cv.addEventListener('pointerup', e => {
      const p = pos(e), d = this.drag; this.drag = null;
      if (d && d.moved) return;
      this.click(this.toWorld(p.sx, p.sy));
    });
    cv.addEventListener('pointerleave', () => { this.hover = null; document.getElementById('mapTip').hidden = true; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoomBy(e.deltaY < 0 ? 1.18 : 1 / 1.18); }, { passive: false });
    document.getElementById('zoomIn').onclick = () => OW3.on ? OW3.zoomBy(1.35) : this.zoomBy(1.4);
    document.getElementById('zoomOut').onclick = () => OW3.on ? OW3.zoomBy(1 / 1.35) : this.zoomBy(1 / 1.4);
    document.getElementById('rotL').onclick = () => OW3.rotate(-1);
    document.getElementById('rotR').onclick = () => OW3.rotate(1);
    document.getElementById('zoomHome').onclick = () => { if (OW3.on) { OW3.home(); return; } this.cam.follow = true; this.cam.x = G.player.x; this.cam.y = G.player.y; if (this.cam.zoom < 1.6) this.cam.zoom = 1.8; this.clampCam(); };
    new ResizeObserver(() => this.resize()).observe(document.getElementById('stage'));
    this.resize();
  },
  zoomBy(f) { this.cam.zoom = U.clamp(this.cam.zoom * f, 1, 3.2); if (this.cam.follow) { this.cam.x = G.player.x; this.cam.y = G.player.y; } this.clampCam(); },
  resize() {
    const st = document.getElementById('stage'), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = st.clientWidth; this.H = st.clientHeight; this.dpr = dpr;
    this.cv.width = this.W * dpr; this.cv.height = this.H * dpr;
    this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    if (this.W > 0 && this.W < 640 && this.cam.zoom < 1.5 && !this._zoomedOnce) { this.cam.zoom = 1.9; this._zoomedOnce = true; }
    this.clampCam();
  },
  baseScale() { return Math.min(this.W / WORLD_W, this.H / WORLD_H); },
  scale() { return this.baseScale() * this.cam.zoom; },
  clampCam() {
    const k = this.scale(), hw = this.W / k / 2, hh = this.H / k / 2;
    this.cam.x = hw * 2 >= WORLD_W ? WORLD_W / 2 : U.clamp(this.cam.x, hw, WORLD_W - hw);
    this.cam.y = hh * 2 >= WORLD_H ? WORLD_H / 2 : U.clamp(this.cam.y, hh, WORLD_H - hh);
  },
  toWorld(sx, sy) { const k = this.scale(); return { x: (sx - this.W / 2) / k + this.cam.x, y: (sy - this.H / 2) / k + this.cam.y }; },
  toScreen(x, y) { const k = this.scale(); return { x: (x - this.cam.x) * k + this.W / 2, y: (y - this.cam.y) * k + this.H / 2 }; },

  /* ----- terrain prerender ----- */
  buildTerrain() {
    const c = document.createElement('canvas'), S = 2; // 2x detail
    c.width = WORLD_W * S; c.height = WORLD_H * S;
    const ctx = c.getContext('2d');
    const COL = { sea: [44, 86, 108], plains: [124, 140, 78], forest: [62, 92, 52], hills: [140, 128, 86], swamp: [86, 98, 74], mountain: [112, 104, 96] };
    const B = 4;
    const nz = makeNoise(G.seed + 99);
    for (let y = 0; y < WORLD_H; y += B) for (let x = 0; x < WORLD_W; x += B) {
      const t = terrainAt(x, y), col = typeof frozenAt === 'function' && frozenAt(x, y) ? [206, 220, 230] : COL[t];
      const n = (fbm(nz, x / 40, y / 40, 2) - 0.5) * 30;
      ctx.fillStyle = `rgb(${col[0] + n | 0},${col[1] + n | 0},${col[2] + n * 0.7 | 0})`;
      ctx.fillRect(x * S, y * S, B * S + 1, B * S + 1);
    }
    const rng = mulberry32(G.seed + 5);
    for (let y = 6; y < WORLD_H; y += 13) for (let x = 6; x < WORLD_W; x += 13) {
      const jx = x + (rng() - 0.5) * 10, jy = y + (rng() - 0.5) * 10, t = terrainAt(jx, jy);
      const X = jx * S, Y = jy * S;
      if (t === 'forest' && rng() < 0.85) {
        ctx.fillStyle = 'rgba(20,40,18,.55)'; ctx.beginPath(); ctx.ellipse(X + 2, Y + 7, 7, 3, 0, 0, 7); ctx.fill();
        ctx.fillStyle = rng() < 0.5 ? '#2f4f27' : '#355a2b'; ctx.beginPath(); ctx.moveTo(X, Y - 11); ctx.lineTo(X + 7, Y + 5); ctx.lineTo(X - 7, Y + 5); ctx.fill();
        ctx.fillStyle = 'rgba(160,200,110,.25)'; ctx.beginPath(); ctx.moveTo(X, Y - 11); ctx.lineTo(X - 3, Y - 2); ctx.lineTo(X - 6, Y + 4); ctx.lineTo(X - 1, Y + 4); ctx.fill();
      } else if (t === 'hills' && rng() < 0.5) {
        ctx.strokeStyle = 'rgba(70,58,30,.45)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X, Y + 8, 10, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,240,190,.25)'; ctx.beginPath(); ctx.arc(X - 1, Y + 9, 10, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      } else if (t === 'mountain' && rng() < 0.7) {
        ctx.fillStyle = '#5d5650'; ctx.beginPath(); ctx.moveTo(X, Y - 14); ctx.lineTo(X + 12, Y + 8); ctx.lineTo(X - 12, Y + 8); ctx.fill();
        ctx.fillStyle = '#8a827a'; ctx.beginPath(); ctx.moveTo(X, Y - 14); ctx.lineTo(X - 4, Y + 8); ctx.lineTo(X - 12, Y + 8); ctx.fill();
        ctx.fillStyle = '#e8e2d6'; ctx.beginPath(); ctx.moveTo(X, Y - 14); ctx.lineTo(X + 4, Y - 7); ctx.lineTo(X - 4, Y - 7); ctx.fill();
      } else if (t === 'swamp' && rng() < 0.5) {
        ctx.fillStyle = 'rgba(60,90,100,.55)'; ctx.beginPath(); ctx.ellipse(X, Y, 8, 3, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(40,60,30,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X + 6, Y); ctx.lineTo(X + 7, Y - 8); ctx.moveTo(X + 9, Y); ctx.lineTo(X + 11, Y - 6); ctx.stroke();
      } else if (t === 'plains' && rng() < 0.12) {
        ctx.fillStyle = 'rgba(220,210,140,.25)'; ctx.fillRect(X, Y, 6, 2);
      }
    }
    // roads baked into the terrain
    ctx.lineCap = 'round';
    for (const path of G.roadPaths || []) for (let i = 0; i < path.length - 1; i++) {
      const A = path[i], Bt = path[i + 1];
      ctx.strokeStyle = 'rgba(60,44,26,.55)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(A.x * S, A.y * S); ctx.lineTo(Bt.x * S, Bt.y * S); ctx.stroke();
      ctx.strokeStyle = '#b39a6a'; ctx.lineWidth = 5; ctx.setLineDash([14, 6]); ctx.beginPath(); ctx.moveTo(A.x * S, A.y * S); ctx.lineTo(Bt.x * S, Bt.y * S); ctx.stroke(); ctx.setLineDash([]);
    }
    // vignette edge
    const g = ctx.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.45, c.width / 2, c.height / 2, c.width * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(20,14,8,.45)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    this.terrain = c;
  },

  visible(p) {
    if (p.revealed || contractTargets().has(p.id)) return true;
    return U.dist(p, G.player) < visionRange();
  },

  draw() {
    if (OW3.on) { if (G) OW3.render(); return; }
    if (!G || !this.terrain) return;
    const ctx = this.ctx, k = this.scale();
    if (this.cam.follow && this.cam.zoom > 1.01) { this.cam.x += (G.player.x - this.cam.x) * 0.15; this.cam.y += (G.player.y - this.cam.y) * 0.15; }
    this.clampCam();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#15110d'; ctx.fillRect(0, 0, this.W, this.H);
    ctx.save();
    ctx.translate(this.W / 2, this.H / 2); ctx.scale(k, k); ctx.translate(-this.cam.x, -this.cam.y);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terrain, 0, 0, WORLD_W, WORLD_H);
    { const sn = snowLevel(); if (sn > 0.02) { ctx.fillStyle = `rgba(236,241,246,${(0.5 * sn).toFixed(3)})`; ctx.fillRect(0, 0, WORLD_W, WORLD_H); } }
    // fog of vision
    ctx.save();
    ctx.fillStyle = 'rgba(16,12,8,.38)';
    ctx.beginPath(); ctx.rect(0, 0, WORLD_W, WORLD_H); ctx.arc(G.player.x, G.player.y, visionRange(), 0, Math.PI * 2, true); ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(240,220,170,.18)'; ctx.lineWidth = 1.5 / k; ctx.setLineDash([6 / k, 6 / k]);
    ctx.beginPath(); ctx.arc(G.player.x, G.player.y, visionRange(), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
    const iz = 1 / Math.max(0.55, Math.min(1.4, k)); // icons keep a readable screen size
    const now = performance.now();
    // destination line
    const P = G.player;
    if (P.tx != null) {
      ctx.strokeStyle = 'rgba(255,240,200,.7)'; ctx.lineWidth = 2 / k; ctx.setLineDash([5 / k, 5 / k]);
      ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.tx, P.ty); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,240,200,.85)'; ctx.beginPath(); ctx.arc(P.tx, P.ty, 3 / k, 0, 7); ctx.fill();
    }
    for (const t of G.towns) this.drawTown(ctx, t, iz, now);
    const targets = contractTargets();
    for (const p of G.parties) {
      if (!this.visible(p)) continue;
      this.drawParty(ctx, p, iz, targets.has(p.id), now);
    }
    for (const r of G.ruins || []) { ctx.fillStyle = 'rgba(150,140,125,.9)'; for (let i = 0; i < 4; i++) ctx.fillRect(r.x - 8 + i * 5, r.y - 4 - (i % 2) * 5, 3, 6 + (i % 2) * 5); }
    if (G.keepSite && !G.keepSite.bought) {
      const k = G.keepSite; ctx.fillStyle = '#8f877a'; ctx.fillRect(k.x - 5, k.y - 14, 10, 16); ctx.fillStyle = '#5a5348'; ctx.fillRect(k.x - 7, k.y - 16, 3, 4); ctx.fillRect(k.x + 3, k.y - 17, 3, 5);
      ctx.font = '700 10px Alegreya Sans, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,8,.85)'; ctx.strokeText('Watchtower for sale', k.x, k.y + 14); ctx.fillStyle = '#d8ccb0'; ctx.fillText('Watchtower for sale', k.x, k.y + 14);
    }
    this.drawPlayer(ctx, iz, now);
    // night and weather tint
    const D = daylight(), wx = G.weather && G.weather.t;
    if (D < 1) { ctx.fillStyle = `rgba(10,16,40,${0.45 * (1 - D)})`; ctx.fillRect(0, 0, WORLD_W, WORLD_H); }
    if (wx === 'fog') { ctx.fillStyle = 'rgba(160,160,150,.22)'; ctx.fillRect(0, 0, WORLD_W, WORLD_H); }
    Wx.draw2d(ctx, now);
    if (wx === 'rain' && Wx.kind() === 'rain') { ctx.strokeStyle = 'rgba(170,190,210,.35)'; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 120; i++) { const x = (i * 97 + now / 3) % WORLD_W, y = (i * 53 + now / 1.5) % WORLD_H; ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 12); } ctx.stroke(); }
    ctx.restore();
  },

  drawTown(ctx, t, iz, now) {
    const col = FACTIONS[t.owner].color, dk = FACTIONS[t.owner].dark;
    ctx.save(); ctx.translate(t.x, t.y); ctx.scale(iz * 1.25, iz * 1.25);
    if (t.siege) { const r = 22 + Math.sin(now / 200) * 2; ctx.strokeStyle = 'rgba(230,70,50,.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 9, 18, 5, 0, 0, 7); ctx.fill();
    const stone = '#cfc3a8', roof = '#7b3f2a';
    if (t.kind === 'city' || t.kind === 'fort') {
      ctx.fillStyle = t.kind === 'fort' ? '#5a4a3a' : stone;
      ctx.fillRect(-14, -6, 28, 15);
      ctx.fillRect(-16, -14, 8, 23); ctx.fillRect(8, -14, 8, 23); ctx.fillRect(-4, -18, 8, 27);
      ctx.fillStyle = t.kind === 'fort' ? '#3b2f25' : '#a89a7e';
      for (const x of [-16, -12, 8, 12, -4, 0]) ctx.fillRect(x, x === -4 || x === 0 ? -21 : -17, 3, 3);
      ctx.fillStyle = '#2a211a'; ctx.beginPath(); ctx.arc(0, 9, 4, Math.PI, 0); ctx.fill();
      if (t.kind === 'fort') { ctx.fillStyle = '#4a3a2a'; for (let x = -18; x <= 18; x += 4) { ctx.beginPath(); ctx.moveTo(x - 2, 10); ctx.lineTo(x, 2); ctx.lineTo(x + 2, 10); ctx.fill(); } }
    } else {
      const houses = [[-11, 0], [0, -5], [10, 1]];
      for (const [hx, hy] of houses) {
        ctx.fillStyle = stone; ctx.fillRect(hx - 5, hy - 2, 10, 9);
        ctx.fillStyle = t.kind === 'mine' ? '#4d4a48' : t.kind === 'port' ? '#3f5f6f' : roof;
        ctx.beginPath(); ctx.moveTo(hx - 7, hy - 1); ctx.lineTo(hx, hy - 8); ctx.lineTo(hx + 7, hy - 1); ctx.fill();
      }
      if (t.kind === 'mine') { ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-1, 9, 3.5, Math.PI, 0); ctx.fill(); }
      if (t.kind === 'lumber') { ctx.fillStyle = '#7a5530'; ctx.fillRect(-14, 6, 10, 3); ctx.fillRect(-13, 3, 10, 3); }
      if (t.kind === 'port') { ctx.strokeStyle = '#e8e2d6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(14, -10); ctx.stroke(); ctx.fillStyle = '#e8e2d6'; ctx.beginPath(); ctx.moveTo(14, -10); ctx.lineTo(20, 0); ctx.lineTo(14, 0); ctx.fill(); }
    }
    // growth and decline: outskirts of new houses, or ruin
    const stg = t.kind === 'keep' ? 0 : townStage(t);
    if (stg > 0) for (let i = 0; i < stg * 2; i++) { const a = i * 2.4 + t.id, r = 21 + (i % 2) * 4, hx = Math.cos(a) * r, hy = Math.sin(a) * r * 0.45 + 3; ctx.fillStyle = stone; ctx.fillRect(hx - 3.5, hy - 1.5, 7, 6); ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(hx - 5, hy - 1); ctx.lineTo(hx, hy - 6); ctx.lineTo(hx + 5, hy - 1); ctx.fill(); }
    if (stg < 0) { ctx.fillStyle = 'rgba(30,26,22,.55)'; ctx.beginPath(); ctx.ellipse(0, 2, 19, 10, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#6b6258'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const x = -12 + i * 8; ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x + 2, 1 - (i % 2) * 4); ctx.stroke(); } }
    // banner
    ctx.strokeStyle = '#2a211a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, -32); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(11, -29); ctx.lineTo(0, -25); ctx.fill();
    ctx.strokeStyle = dk; ctx.lineWidth = 1; ctx.stroke();
    if (t.raidedUntil > G.day) {
      for (let i = 0; i < 3; i++) { const ph = ((now / 1400) + i / 3) % 1; ctx.fillStyle = `rgba(60,55,50,${0.5 * (1 - ph)})`; ctx.beginPath(); ctx.arc(-6 + i * 5, -10 - ph * 22, 3 + ph * 5, 0, 7); ctx.fill(); }
    }
    if (t.siege) { for (let i = 0; i < 3; i++) { const fl = Math.sin(now / 90 + i * 2) * 1.5; ctx.fillStyle = i % 2 ? '#f2a03a' : '#e0553a'; ctx.beginPath(); ctx.moveTo(-10 + i * 9, 0); ctx.quadraticCurveTo(-13 + i * 9, -7 + fl, -10 + i * 9, -12 + fl); ctx.quadraticCurveTo(-7 + i * 9, -7, -10 + i * 9, 0); ctx.fill(); } }
    // label
    ctx.font = '700 11px Alegreya Sans, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(20,14,8,.85)'; ctx.strokeText(t.name, 0, 13);
    ctx.fillStyle = '#f3e8d0'; ctx.fillText(t.name, 0, 13);
    ctx.restore();
  },

  drawParty(ctx, p, iz, marked, now) {
    const col = FACTIONS[p.faction].color, dk = FACTIONS[p.faction].dark;
    const s = (0.8 + Math.min(1, p.strength / 18) * 0.5) * iz;
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s, s);
    if (marked) { ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(0, 0, 15 + Math.sin(now / 300), 0, 7); ctx.stroke(); ctx.setLineDash([]); }
    if (p.chasing) { ctx.strokeStyle = 'rgba(230,70,50,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke(); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 5, 8, 2.5, 0, 0, 7); ctx.fill();
    if (p.fleet) {
      // a war fleet at sea: a hull with a sail in the faction's colour (a dragon prow for the Reavers)
      ctx.fillStyle = '#5b3e24'; ctx.beginPath(); ctx.moveTo(-14, 1); ctx.lineTo(14, 1); ctx.lineTo(9, 8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
      if (p.faction === 'northmen') { ctx.strokeStyle = '#5b3e24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 1); ctx.quadraticCurveTo(19, -4, 16, -8); ctx.stroke(); }
      ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(0, -16); ctx.stroke();
      ctx.fillStyle = col; ctx.fillRect(-7, -15, 13, 11); ctx.strokeStyle = dk; ctx.lineWidth = 1; ctx.strokeRect(-7, -15, 13, 11);
      ctx.restore(); return;
    }
    if (p.beachhead) {
      // the jarl's beachhead: a ring of stakes around tents, a beached longship behind
      ctx.fillStyle = '#5b3e24'; ctx.beginPath(); ctx.moveTo(-16, 8); ctx.lineTo(12, 8); ctx.quadraticCurveTo(18, 2, 15, -2); ctx.lineTo(-14, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a7a5a'; ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-2, -8); ctx.lineTo(4, 4); ctx.fill();
      ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 2; for (let a = 0; a < 6.28; a += 0.5) { const x = Math.cos(a) * 13, y = Math.sin(a) * 7 - 1; ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x, y - 5); ctx.stroke(); }
      ctx.fillStyle = col; ctx.fillRect(1, -18, 9, 6); ctx.strokeStyle = '#2a1e12'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(1, -18); ctx.lineTo(1, -6); ctx.stroke();
      ctx.restore(); return;
    }
    if (p.kind === 'camp') {
      ctx.fillStyle = '#7a6448'; ctx.beginPath(); ctx.moveTo(-10, 5); ctx.lineTo(0, -10); ctx.lineTo(10, 5); ctx.fill();
      ctx.fillStyle = '#3a2c1e'; ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(0, -3); ctx.lineTo(3, 5); ctx.fill();
      const fl = Math.sin(now / 120) * 1.2; ctx.fillStyle = '#f2a03a'; ctx.beginPath(); ctx.moveTo(12, 5); ctx.quadraticCurveTo(10, 0 + fl, 13, -3); ctx.quadraticCurveTo(16, 1, 14, 5); ctx.fill();
    } else if (p.kind === 'den') {
      ctx.fillStyle = '#5a5248'; ctx.beginPath(); ctx.arc(0, 5, 11, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.arc(0, 5, 5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#f2c84b'; ctx.fillRect(-2.5, 1, 1.5, 1.2); ctx.fillRect(1, 1, 1.5, 1.2);
    } else if (p.kind === 'caravan') {
      ctx.fillStyle = '#6d4c2c'; ctx.fillRect(-9, -4, 16, 7);
      ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.quadraticCurveTo(-1, -14, 7, -4); ctx.fill();
      ctx.fillStyle = '#2a211a'; ctx.beginPath(); ctx.arc(-6, 4, 2.5, 0, 7); ctx.arc(4, 4, 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.fillRect(7, -10, 6, 4); ctx.fillStyle = '#2a211a'; ctx.fillRect(7, -10, 1, 13);
    } else if (p.kind === 'ship') {
      ctx.fillStyle = '#5b3e24'; ctx.beginPath(); ctx.moveTo(-10, 0); ctx.lineTo(10, 0); ctx.lineTo(7, 5); ctx.lineTo(-8, 5); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(8, -2); ctx.lineTo(0, -2); ctx.fill();
    } else if (p.kind === 'pit') {
      ctx.fillStyle = '#2a2a20'; ctx.beginPath(); ctx.ellipse(0, 2, 11, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(143,208,106,.7)'; ctx.beginPath(); ctx.ellipse(0, 2, 7, 3, 0, 0, 7); ctx.fill();
    } else if (p.kind === 'garrison') {
      // a temporary stand-in for a town's defenders: never drawn
    } else if (p.kind === 'wolves') {
      drawFigure(ctx, 0, -2, 22, { kind: 'wolf', skin: '#6d6a66' }, { noShadow: true });
    } else {
      // banner on a pole
      ctx.strokeStyle = '#2a211a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-1, 5); ctx.lineTo(-1, -16); ctx.stroke();
      ctx.fillStyle = p.rivalId ? '#2a211a' : col;
      ctx.beginPath(); ctx.moveTo(-1, -16); ctx.lineTo(11, -16); ctx.lineTo(8, -11); ctx.lineTo(11, -6); ctx.lineTo(-1, -6); ctx.fill();
      ctx.strokeStyle = p.rivalId ? '#f2c94c' : dk; ctx.lineWidth = 1; ctx.stroke();
      if (p.rivalId) { ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(4, -11, 2.2, 0, 7); ctx.fill(); }
      if (p.kind === 'warband') { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-1, -6); ctx.lineTo(-12, -9); ctx.lineTo(-1, -12); ctx.fill(); }
      ctx.fillStyle = shade(col, -30); ctx.beginPath(); ctx.arc(-1, 3, 3.5, 0, 7); ctx.fill();
    }
    if (p.state === 'siege') { ctx.fillStyle = '#e0553a'; ctx.font = '800 10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('⚔', 0, -20); }
    ctx.restore();
  },

  drawPlayer(ctx, iz, now) {
    const P = G.player;
    ctx.save(); ctx.translate(P.x, P.y); ctx.scale(iz * 1.25, iz * 1.25);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 6, 9, 3, 0, 0, 7); ctx.fill();
    if (G.voyage) { ctx.fillStyle = '#6d4c2c'; ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(16, 2); ctx.lineTo(11, 9); ctx.lineTo(-10, 9); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(232,226,214,.9)'; ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(2, 0); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill(); }
    ctx.strokeStyle = '#1a140e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -20); ctx.stroke();
    const wave = Math.sin(now / 260) * 1.5;
    ctx.fillStyle = PLAYER_COLOR; ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(7, -21 + wave, 14, -19); ctx.lineTo(11, -14); ctx.lineTo(14, -9); ctx.quadraticCurveTo(7, -11 + wave, 0, -10); ctx.fill(); if (G.banner && G.banner.sigil !== 'none') drawSigil(ctx, G.banner.sigil, 7, -15 + wave * 0.5, 8, inkFor(PLAYER_COLOR));
    ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(5.5, -15, 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#2f2418'; ctx.beginPath(); ctx.arc(0, 2, 4.5, 0, 7); ctx.fill();
    ctx.restore();
  },

  hitTest(w) {
    const k = this.scale(), rad = 16 / Math.min(1.4, k);
    for (const p of G.parties) if (this.visible(p) && U.dist(p, w) < rad) return { party: p };
    for (const t of G.towns) if (U.dist(t, w) < rad * 1.4) return { town: t };
    if (G.keepSite && !G.keepSite.bought && U.dist(G.keepSite, w) < rad * 1.4) return { site: true };
    return null;
  },
  click(w, forced) {
    if (!G || G.over) return;
    const hit = forced !== undefined ? forced : this.hitTest(w), P = G.player;
    if (!hit && !w) return;
    Sfx.play('click');
    if (hit && hit.site) { P.goal = { type: 'site' }; P.tx = G.keepSite.x; P.ty = G.keepSite.y; }
    else if (hit && hit.town) { P.goal = { type: 'town', id: hit.town.id }; P.tx = hit.town.x; P.ty = hit.town.y; }
    else if (hit && hit.party) { P.goal = { type: 'party', id: hit.party.id }; P.tx = hit.party.x; P.ty = hit.party.y; hit.party.ignoreUntil = 0; }
    else { P.goal = { type: 'point' }; P.tx = U.clamp(w.x, 10, WORLD_W - 10); P.ty = U.clamp(w.y, 10, WORLD_H - 10); }
    G.running = true;
    if (this.cam.zoom > 1.01) this.cam.follow = true;
    OW3.cam.follow = true;
    UI.hud();
  },
  updateTip(p, forced) {
    const tip = document.getElementById('mapTip');
    const hit = forced !== undefined ? forced : this.hover && this.hitTest(this.hover);
    if (!hit) { tip.hidden = true; return; }
    if (hit.site) { tip.innerHTML = `<b>Ruined watchtower</b><br><span class="dim">For sale: ${KEEP_COST} crowns. Rebuild it as your own keep.</span>`; tip.hidden = false; tip.style.left = Math.min(p.sx + 14, this.W - 230) + 'px'; tip.style.top = Math.min(p.sy + 14, this.H - 90) + 'px'; return; }
    let html;
    if (hit.town) {
      const t = hit.town;
      html = `<b>${U.esc(t.name)}</b> <span class="chip" style="--c:${FACTIONS[t.owner].color}">${FACTIONS[t.owner].short}</span>${t.plague ? ' <span class="neg">Plague</span>' : ''}<br><span class="dim">${TOWN_KINDS[t.kind].label} · prosperity ${Math.round(t.prosperity)} · garrison ${t.garrison}</span>`;
      if (t.siege) html += '<br><span class="neg">Under siege</span>';
      if (t.raidedUntil > G.day) html += '<br><span class="neg">Recently sacked</span>';
    } else {
      const q = hit.party, r = q.rivalId && rivalById(q.rivalId);
      html = `<b>${U.esc(partyLabel(q))}</b><br><span class="dim">${FACTIONS[q.faction].name}${q.speed ? '' : ' · stationary'}</span><br>${hostile(q.faction, 'player') ? '<span class="neg">Hostile</span>' : '<span class="pos">Not hostile</span>'} · ${strengthWord(q)}`;
      if (r) html += `<br><span class="gold">${U.esc(r.name)}, ${rivalTitle(r)} (level ${r.level})</span>`;
    }
    tip.innerHTML = html; tip.hidden = false;
    tip.style.left = Math.min(p.sx + 14, this.W - 230) + 'px'; tip.style.top = Math.min(p.sy + 14, this.H - 90) + 'px';
  },
};
