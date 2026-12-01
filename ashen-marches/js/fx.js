'use strict';
/* Phase 10 presentation: animated weather on the overworld (rain, snow in winter, drifting fog
   banks) in 2D and 3D, battle animations for torching, boarding and the last stand, and a music
   layer that follows the momentum of a battle. */

const Wx = {
  /* What the sky is doing: rain turns to snow in deep winter. */
  kind() {
    if (!G || !G.weather) return 'clear';
    const w = G.weather.t, snowy = typeof snowLevel === 'function' && snowLevel() > 0.4;
    if (w === 'rain') return snowy ? 'snow' : 'rain';
    if (w === 'fog') return 'fog';
    return snowy && (G.day + G.hour) % 5 === 0 ? 'flurry' : 'clear';
  },
  /* 2D overlay, drawn in world coordinates on top of the map. */
  draw2d(ctx, now, view) {
    const k = this.kind();
    const x0 = view ? view.x0 : 0, y0 = view ? view.y0 : 0, w = view ? view.w : WORLD_W, h = view ? view.h : WORLD_H;
    if (k === 'snow' || k === 'flurry') {
      ctx.fillStyle = 'rgba(245,248,252,.85)';
      const n = k === 'snow' ? 260 : 90;
      for (let i = 0; i < n; i++) {
        const sx = (i * 131.7) % w, sy = (i * 71.3) % h, t = now / 1000;
        const x = x0 + ((sx + Math.sin(t * 0.8 + i) * 12 + t * 8) % w + w) % w, y = y0 + ((sy + t * (18 + (i % 5) * 4)) % h + h) % h;
        ctx.beginPath(); ctx.arc(x, y, 1 + (i % 3) * 0.5, 0, 7); ctx.fill();
      }
    }
    if (k === 'fog') {
      // slow banks of fog rolling across the view
      for (let i = 0; i < 7; i++) {
        const t = now / 1000, bx = x0 + ((i * 260 + t * (6 + i)) % (w + 400)) - 200, by = y0 + h * (0.15 + 0.12 * i) + Math.sin(t * 0.2 + i) * 20;
        const g = ctx.createRadialGradient(bx, by, 10, bx, by, 160);
        g.addColorStop(0, 'rgba(200,200,190,.35)'); g.addColorStop(1, 'rgba(200,200,190,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(bx, by, 220, 70, 0, 0, 7); ctx.fill();
      }
    }
  },
};

/* 3D overworld: snowfall and fog banks around the camera. */
const Wx3 = {
  build(ow) {
    const N = Prefs.perf ? 500 : 1400, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([Math.random() * 600 - 300, Math.random() * 220, Math.random() * 600 - 300], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#f4f7fb', size: 2.4, transparent: true, opacity: 0.9, depthWrite: false }));
    this.snow.visible = false; this.snow.frustumCulled = false; ow.scene.add(this.snow);
    this.fog = new THREE.Group(); ow.scene.add(this.fog);
    const fm = new THREE.MeshBasicMaterial({ color: '#c8c8be', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(260, 90), fm); m.rotation.x = -Math.PI / 2; m.userData.i = i; this.fog.add(m); }
    this.fog.visible = false;
  },
  update(ow, t) {
    if (!this.snow) this.build(ow);
    const k = Wx.kind(), cx = ow.cam.x, cz = ow.cam.z, gy = ow.heightAt(cx, cz);
    this.snow.visible = k === 'snow' || k === 'flurry';
    if (this.snow.visible) { this.snow.position.set(cx, gy - ((t * 30) % 220) + 40, cz); this.snow.rotation.y = Math.sin(t * 0.1) * 0.3; this.snow.material.opacity = k === 'snow' ? 0.9 : 0.5; }
    if (k === 'snow' && ow.rain) ow.rain.visible = false;
    this.fog.visible = k === 'fog';
    if (this.fog.visible) this.fog.children.forEach(m => { const i = m.userData.i; m.position.set(cx - 300 + ((i * 140 + t * (5 + i)) % 600), gy + 14 + i * 3, cz - 200 + i * 55 + Math.sin(t * 0.2 + i) * 15); });
  },
};

/* ---------- battle animations ---------- */
const BattleFx = {
  list: [],
  add(kind, x, y, dur) { this.list.push({ kind, x, y, t0: performance.now(), dur: dur || 900 }); },
  /* 2D: drawn by battle-ui after the units, in tile units. */
  draw2d(ctx, ts, now) {
    const B = Battle.B; if (!B) return;
    this.list = this.list.filter(f => now - f.t0 < f.dur);
    for (const f of this.list) {
      const k = (now - f.t0) / f.dur, cx = (f.x + 0.5) * ts, cy = (f.y + 0.5) * ts;
      if (f.kind === 'torch') { ctx.fillStyle = `rgba(255,150,60,${0.6 * (1 - k)})`; ctx.beginPath(); ctx.arc(cx, cy, ts * (0.3 + k * 0.6), 0, 7); ctx.fill(); }
      if (f.kind === 'board') { ctx.strokeStyle = `rgba(230,230,255,${1 - k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, ts * (0.2 + k * 0.5), 0, 7); ctx.stroke(); }
    }
    for (const u of B.units) if (u.lastStand && !u.gone) {
      const r = ts * (0.55 + Math.sin(now / 220) * 0.06);
      ctx.strokeStyle = 'rgba(255,211,106,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc((u.px + 0.5) * ts, (u.py + 0.5) * ts, r, 0, 7); ctx.stroke();
    }
  },
  /* 3D: a hop for soldiers crossing a boarding plank. */
  hop(u, now) {
    const t = tileAt(Math.round(u.px), Math.round(u.py));
    return t && t.t === 'plank' && (Math.abs(u.px - u.x) + Math.abs(u.py - u.y) > 0.05) ? Math.abs(Math.sin(now / 120)) * 0.35 : 0;
  },
};

/* ---------- music that follows the battle ---------- */
function battleMomentum() {
  const B = Battle.B; if (!B || B.over) return 0.5;
  const hp = team => U.sum(B.units.filter(u => u.team === team && !u.gone && !u.noncombat), u => Math.max(0, u.hp));
  const p = hp('P') + hp('A'), e = hp('E');
  return p + e > 0 ? p / (p + e) : 0.5;
}
function musicMomentum() {
  if (typeof Music === 'undefined' || !Music.on || Music.mode !== 'battle') return;
  const m = battleMomentum();
  Music.momentum = m;
  Music.MODES.battle.bpm = Math.round(104 + Math.abs(m - 0.5) * 60); // tension in either direction speeds it up
  Music.MODES.battle.root = m < 0.38 ? 43 : 45;                       // losing drops the key
}
setInterval(() => { try { musicMomentum(); } catch (e) { /* ignore */ } }, 1500);
