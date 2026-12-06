'use strict';
/* 3D battle view: raised terrain tiles, low-poly paper-doll units with shadows, an orbit camera,
   hit sparks and camera shake. Game rules stay in battle.js; this only draws and picks tiles. */

const BT3 = {
  on: false, inited: false, units: new Map(), floats: new Map(), sparks: [], shake: 0,
  cam: { yaw: 0, pitch: 0.92, dist: 14, tyaw: 0, zoom: 1 }, off: { x: 0, z: 0 }, free: false,
  resetFree() { this.off.x = 0; this.off.z = 0; this.fitCamera(); },

  init() {
    if (this.inited) return this.on;
    this.inited = true;
    if (!M3.available() || !Prefs.three) return (this.on = false);
    try {
      this.cv = document.getElementById('bt3');
      // phones: high-density screens need no antialiasing, a capped pixel ratio and cheaper shadows
      this.phone = window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
      this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: !this.phone, powerPreference: 'high-performance' });
    } catch (e) { console.warn('WebGL unavailable', e); return (this.on = false); }
    this.r.setPixelRatio(Prefs.perf ? 1 : Math.min(this.phone ? 1.5 : 2, window.devicePixelRatio || 1));
    this.r.shadowMap.enabled = !Prefs.perf; this.r.shadowMap.type = this.phone ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1c1712');
    this.scene.fog = new THREE.Fog('#1c1712', 22, 46);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.hemi = new THREE.HemisphereLight(0xfff2dc, 0x3a3020, 0.75); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffe6c2, 0.85);
    sun.position.set(-6, 14, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(this.phone ? 1024 : 2048, this.phone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 });
    sun.shadow.bias = -0.0015;
    this.sun = sun; this.scene.add(sun); this.scene.add(sun.target);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.ray = new THREE.Raycaster();
    this.hud = document.getElementById('bt3hud');
    this.bindInput();
    this.on = true;
    return true;
  },

  bindInput() {
    const cv = this.cv;
    let drag = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { cx: e.clientX - r.left, cy: e.clientY - r.top }; };
    const pointers = new Map();
    cv.addEventListener('pointerdown', e => { pointers.set(e.pointerId, pos(e)); drag = { ...pos(e), yaw: this.cam.tyaw, pitch: this.cam.pitch, ox: this.off.x, oz: this.off.z, moved: false, btn: e.button }; });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (pointers.has(e.pointerId)) {
        const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, p);
        if (pointers.size === 2) { // pinch zoom
          const [a, b] = [...pointers.values()];
          const d = Math.hypot(a.cx - b.cx, a.cy - b.cy);
          if (this._pinch) this.cam.zoom = U.clamp(this.cam.zoom * d / this._pinch, 0.6, 1.8);
          this._pinch = d; drag && (drag.moved = true); return;
        }
        if (drag && Math.hypot(p.cx - drag.cx, p.cy - drag.cy) > 8) drag.moved = true;
        if (drag && drag.moved) {
          if (this.free && drag.btn === 2) this.cam.pitch = U.clamp((drag.pitch ?? this.cam.pitch) - (p.cy - drag.cy) * 0.004, 0.3, 1.45);
          else if (this.free) { const k = this.cam.dist / this.cam.zoom / 700, c = Math.cos(this.cam.yaw), s2 = Math.sin(this.cam.yaw); this.off.x = drag.ox - ((p.cx - drag.cx) * c + (p.cy - drag.cy) * s2) * k; this.off.z = drag.oz - (-(p.cx - drag.cx) * s2 + (p.cy - drag.cy) * c) * k; }
          else this.cam.tyaw = drag.yaw + (p.cx - drag.cx) * 0.008;
        }
        void prev;
      }
      if (e.pointerType === 'mouse' && Battle.B) { const t = this.pickTile(p.cx, p.cy); Battle.B.hover = t ? { x: t.x, y: t.y, cx: p.cx, cy: p.cy } : null; if (t) BattleUI.tooltip(Battle.B.hover); else document.getElementById('btTip').hidden = true; }
    });
    const up = e => {
      const p = pos(e); pointers.delete(e.pointerId); if (pointers.size < 2) this._pinch = null;
      const d = drag; drag = null;
      if (!d || d.moved || !Battle.B) return;
      const t = this.pickTile(p.cx, p.cy);
      if (t) playerClick(t.x, t.y);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); drag = null; });
    cv.addEventListener('pointerleave', () => { if (Battle.B) Battle.B.hover = null; document.getElementById('btTip').hidden = true; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.cam.zoom = U.clamp(this.cam.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.6, 1.8); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    document.getElementById('btRotL').onclick = () => { this.cam.tyaw -= Math.PI / 4; };
    document.getElementById('btRotR').onclick = () => { this.cam.tyaw += Math.PI / 4; };
    this.keys = new Set();
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('keydown', e => {
      if (document.getElementById('battle').hidden || !this.on) return;
      if (this.free && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) { this.keys.add(e.key.toLowerCase()); e.preventDefault(); return; }
      if (Settings.is(e, 'rotL')) this.cam.tyaw -= Math.PI / 4;
      if (Settings.is(e, 'rotR')) this.cam.tyaw += Math.PI / 4;
    });
  },

  tileH(t) { return (t.t === 'wall' ? 0.22 : t.t === 'hill' ? 0.32 : BT[t.t].h) + (t.lv || 0) * 0.5; },
  th(x, y) { const t = tileAt(Math.round(x), Math.round(y)); return t ? this.tileH(t) : 0.2; },

  build(B) {
    const W = this.world;
    // free the last battle's GPU memory before building the next
    W.traverse(o => { if (o === W) return; if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k of ['map', 'alphaMap', 'emissiveMap']) if (m[k]) m[k].dispose(); m.dispose(); } });
    while (W.children.length) W.remove(W.children[0]);
    this.units.clear(); this.hud.innerHTML = ''; this.floats.clear(); this.doors = {}; this.bubbles = new Map(); this.sparks = []; this.corpseIds = new Set();
    this.tileMeshes = []; this.deco = {}; this.tileByKey = {}; this.flames = []; this.torchLights = [];
    const cx = B.w / 2, cz = B.h / 2;
    this.center = new THREE.Vector3(cx, 0, cz);
    this.sun.target.position.copy(this.center); this.sun.position.set(cx - 6, 14, cz + 8);
    // surrounding ground
    const groundCol = { swamp: '#3f4a33', mountain: '#5a5648', hills: '#5e5e3c', siege: '#4f5a35', coast: '#b8a272', ruins: '#5a5a44' }[B.terrain] || '#4a6230';
    if (B.terrain === 'coast') { const sea = new THREE.Mesh(new THREE.PlaneGeometry(80, 30), M3.mat('#2f6a8a', { basic: true, opacity: 0.85 })); sea.rotation.x = -Math.PI / 2; sea.position.set(cx, 0.09, B.h + 14.5); W.add(sea); }
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M3.mat(groundCol));
    ground.rotation.x = -Math.PI / 2; ground.position.set(cx, 0.02, cz); ground.receiveShadow = true; W.add(ground);
    // your company's standard planted behind the deployment line
    const std = M3.banner(PLAYER_COLOR, false, 2.6); std.position.set(-0.9, 0, cz); std.scale.setScalar(1.3); W.add(std); this.standard = std.userData.flag;
    // backdrop trees and rocks outside the field
    const rng = mulberry32((B.w * 131 + B.h * 7 + (Battle._uid || 1)) | 0);
    for (let i = 0; i < 70; i++) {
      const a = rng() * Math.PI * 2, r = 9 + rng() * 14;
      const x = cx + Math.cos(a) * r * 1.2, z = cz + Math.sin(a) * r;
      if (x > -1.5 && x < B.w + 1.5 && z > -1.5 && z < B.h + 1.5) continue;
      if (B.terrain === 'mountain' || rng() < 0.25) W.add(this.rock(x, 0, z, 0.4 + rng() * 0.8));
      else W.add(this.tree(x, 0, z, 0.8 + rng() * 0.8, rng));
    }
    // dark base under the tiles shows as grid lines
    const base = new THREE.Mesh(M3.box(B.w + 0.3, 0.12, B.h + 0.3), M3.mat('#2a2219'));
    base.position.set(cx, 0.06, cz); base.receiveShadow = true; W.add(base);
    const TCOL = { deck: '#8a6a42', plank: '#6d5434', mast: '#8a6a42', ford: '#5a8a8c', bridge: '#8a6a42', house: '#7a6a50', snow: '#bcc5cb', ash: '#3d3833', cover: '#5f7d3b', rampart: '#9a9283', sand: '#cdb47e', rubble: '#7f786b', ruin: '#8b8476', grass: '#5f7d3b', road: '#9a8357', forest: '#4a6a32', hill: '#8f8d55', mud: '#5f4f36', rock: '#5f7d3b', water: '#3b6a87', wall: '#857d70', gate: '#6d5434' };
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
      const t = B.tiles[y][x], h = this.tileH(t);
      const TG = new THREE.Group(); W.add(TG); this.deco[x + ',' + y] = TG;
      const col = new THREE.Color(TCOL[t.t]).offsetHSL(0, 0, (t.v - 0.5) * 0.05);
      const m = new THREE.Mesh(M3.box(0.96, h, 0.96), M3.mat('#' + col.getHexString()));
      m.position.set(x + 0.5, h / 2 + 0.06, y + 0.5);
      m.receiveShadow = true; m.userData.tile = { x, y };
      W.add(m); this.tileMeshes.push(m); this.tileByKey[x + ',' + y] = m;
      this.decorate(TG, t, x, y, h + 0.06, rng);
      const X = x + 0.5, Z = y + 0.5, top = h + 0.06;
      if (t.t === 'forest') { TG.add(this.tree(X - 0.2 + (t.v - 0.5) * 0.2, top, Z - 0.15, 0.55 + t.v * 0.2, rng)); TG.add(this.tree(X + 0.22, top, Z + 0.2 - t.v * 0.2, 0.45 + t.v * 0.2, rng)); }
      if (t.t === 'rock' && t.cliff) { const ch = 0.9 + t.v * 0.7; const cm = M3.mesh(M3.box(0.98, ch, 0.98), M3.mat(t.v > 0.5 ? '#6f6a61' : '#7c766c'), X, top + ch / 2, Z); cm.castShadow = cm.receiveShadow = true; cm.userData.tile = { x, y }; TG.add(cm); this.tileMeshes.push(cm); TG.add(this.rock(X + (t.v - 0.5) * 0.4, top + ch, Z, 0.25)); }
      else if (t.t === 'rock') TG.add(this.rock(X, top, Z, 0.32 + t.v * 0.1));
      if (t.t === 'rampart') { TG.add(M3.mesh(M3.box(0.26, 0.28, 0.3), M3.mat('#a8a092'), X - 0.36, top + 0.14, Z - 0.25)); TG.add(M3.mesh(M3.box(0.26, 0.28, 0.3), M3.mat('#a8a092'), X - 0.36, top + 0.14, Z + 0.25)); }
      if (t.t === 'ruin') { const hh = 0.5 + t.v * 0.7; const rw = M3.mesh(M3.box(0.9, hh, 0.5 + t.v * 0.4), M3.mat('#9a9283'), X, top + hh / 2, Z); rw.rotation.y = t.v * 0.5; rw.userData.tile = { x, y }; rw.receiveShadow = true; TG.add(rw); this.tileMeshes.push(rw); if (t.v > 0.5) TG.add(M3.mesh(M3.box(0.3, 0.2, 0.3), M3.mat('#8a8275'), X + 0.3, top + 0.1, Z + 0.3)); }
      if (t.t === 'rubble') for (let k = 0; k < 3; k++) TG.add(this.rock(X + (k - 1) * 0.28, top, Z + (t.v - 0.5) * 0.4 * (k % 2 ? 1 : -1), 0.12 + t.v * 0.06));
      if (t.t === 'sand' && t.v > 0.75) TG.add(M3.mesh(M3.cone(0.04, 0.18, 4), M3.mat('#8a9a50'), X, top + 0.09, Z, false));
      if (t.t === 'deck' || t.t === 'mast') for (let k = 0; k < 3; k++) TG.add(M3.mesh(M3.box(0.96, 0.01, 0.02), M3.mat('#5a4228'), X, top + 0.005, Z - 0.32 + k * 0.32, false));
      if (t.t === 'mast') { const mm = M3.mesh(M3.cyl(0.08, 0.1, 3.2, 6), M3.mat('#5b4632'), X, top + 1.6, Z); mm.castShadow = true; mm.userData.tile = { x, y }; TG.add(mm); this.tileMeshes.push(mm); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.5), M3.mat('#e8e2d6', { double: true })); sail.position.set(X, top + 2, Z); sail.rotation.y = Math.PI / 2; TG.add(sail); TG.add(M3.mesh(M3.box(0.04, 0.04, 1.8), M3.mat('#5b4632'), X, top + 2.8, Z)); }
      if (t.t === 'plank') TG.add(M3.mesh(M3.box(0.98, 0.04, 0.5), M3.mat('#8a6a42'), X, top + 0.02, Z));
      if (t.t === 'ford') { for (let k = 0; k < 3; k++) TG.add(this.rock(X + (k - 1) * 0.3, top - 0.02, Z + (t.v - 0.5) * 0.5 * (k % 2 ? 1 : -1), 0.09)); const wm = new THREE.Mesh(M3.box(0.96, 0.02, 0.96), M3.mat('#6aa0c0', { basic: true, opacity: 0.45 })); wm.position.set(X, top + 0.03, Z); TG.add(wm); }
      if (t.t === 'bridge') { for (const dz of [-0.44, 0.44]) TG.add(M3.mesh(M3.box(0.98, 0.16, 0.06), M3.mat('#5a3d22'), X, top + 0.1, Z + dz)); for (let k = 0; k < 4; k++) TG.add(M3.mesh(M3.box(0.04, 0.02, 0.84), M3.mat('#4a3220'), X - 0.36 + k * 0.24, top + 0.01, Z, false)); }
      if (t.t === 'house') { const hh = 0.55 + t.v * 0.25; const hw = M3.mesh(M3.box(0.82, hh, 0.72), M3.mat('#c2ab84'), X, top + hh / 2, Z); hw.userData.tile = { x, y }; hw.castShadow = hw.receiveShadow = true; TG.add(hw); this.tileMeshes.push(hw); const roof = M3.mesh(M3.cone(0.68, 0.5, 4), M3.mat('#9a3b2a'), X, top + hh + 0.25, Z); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.9); TG.add(roof); TG.add(M3.mesh(M3.box(0.04, 0.3, 0.2), M3.mat('#3a2a1a'), X + 0.42, top + 0.15, Z, false)); }
      if (t.t === 'snow' && t.v > 0.8) TG.add(M3.mesh(M3.sph(0.08, 5), M3.mat('#ffffff'), X + (t.v - 0.9) * 3, top + 0.03, Z, false));
      if (t.t === 'water') { const wm = new THREE.Mesh(M3.box(0.96, 0.02, 0.96), M3.mat('#5b8fb0', { basic: true, opacity: 0.55 })); wm.position.set(X, top + 0.02, Z); TG.add(wm); }
      if (t.t === 'grass' && t.v > 0.7) { const tuft = M3.mesh(M3.cone(0.05, 0.12, 4), M3.mat('#7fa04a'), X + (t.v - 0.85) * 2, top + 0.06, Z - (t.v - 0.7), false); TG.add(tuft); }
      if (t.t === 'wall') {
        const wl = M3.mesh(M3.box(0.98, 1.4, 0.98), M3.mat('#8a8275'), X, top + 0.7, Z); wl.receiveShadow = true; wl.userData.tile = { x, y }; TG.add(wl); this.tileMeshes.push(wl);
        for (const dz of [-0.33, 0.33]) TG.add(M3.mesh(M3.box(0.98, 0.22, 0.26), M3.mat('#9b9385'), X, top + 1.5, Z + dz));
      }
      if (t.t === 'gate' || t.t === 'gatec') {
        for (const dz of [-0.44, 0.44]) TG.add(M3.mesh(M3.box(0.98, 1.4, 0.12), M3.mat('#8a8275'), X, top + 0.7, Z + dz));
        TG.add(M3.mesh(M3.box(0.98, 0.25, 1), M3.mat('#8a8275'), X, top + 1.4, Z));
        if (t.t === 'gatec') {
          const door = M3.mesh(M3.box(0.16, 1.2, 0.8), M3.mat('#5a3d22'), X, top + 0.6, Z); door.userData.tile = { x, y }; TG.add(door); this.tileMeshes.push(door);
          for (const dy of [0.3, 0.9]) TG.add(M3.mesh(M3.box(0.18, 0.06, 0.82), M3.mat('#3a3f45', { metal: true }), X, top + dy, Z));
          (this.doors = this.doors || {})[x + ',' + y] = door;
        } else TG.add(M3.mesh(M3.box(0.1, 0.9, 0.7), M3.mat('#5a3d22'), X + 0.42, top + 0.45, Z));
      }
    }
    // deploy / reach overlays (pooled planes)
    this.overlay = new THREE.Group(); W.add(this.overlay);
    this.ovPool = [];
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.45, 24), M3.mat('#f2c94c', { basic: true, opacity: 0.95 }));
    this.selRing.rotation.x = -Math.PI / 2; W.add(this.selRing);
    this.applyWeather(B);
    this.fitCamera();
    this.intro = { t0: performance.now(), dur: Prefs.battleSpeed === 'instant' ? 0 : 2600 };
  },
  applyWeather(B) {
    // night and weather
    this.hemi.intensity = B.night ? 0.22 : 0.75; this.sun.intensity = B.night ? 0.12 : 0.85;
    this.scene.background = new THREE.Color(B.night ? '#090c16' : B.weather === 'fog' ? '#4a4c48' : '#1c1712');
    this.scene.fog = new THREE.Fog(this.scene.background, B.weather === 'fog' ? 5 : B.night ? 12 : 22, B.weather === 'fog' ? 19 : B.night ? 30 : 46);
    if (this.rainL) { this.scene.remove(this.rainL); this.rainL = null; }
    if (B.weather === 'rain') {
      const N = Prefs.perf ? 300 : 900, pos = new Float32Array(N * 6);
      for (let i = 0; i < N; i++) { const x = Math.random() * 22 - 4, y = Math.random() * 12, z = Math.random() * 16 - 3; pos.set([x, y, z, x - 0.05, y - 0.5, z], i * 6); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.rainL = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fb4c8', transparent: true, opacity: 0.4 })); this.rainL.frustumCulled = false; this.scene.add(this.rainL);
    }
  },
  decorate(TG, t, x, y, top, rng) {
    const X = x + 0.5, Z = y + 0.5;
    if (t.t === 'ladder') { const wood = M3.mat('#6b4a26'); for (const dz of [-0.28, 0.28]) TG.add(M3.mesh(M3.box(0.07, 1.9, 0.07), wood, X - 0.42, top - 0.2, Z + dz)); for (let i = 0; i < 6; i++) TG.add(M3.mesh(M3.box(0.06, 0.05, 0.56), wood, X - 0.42, top - 1 + i * 0.3, Z)); }
    if (t.stairs) for (let i = 0; i < 3; i++) TG.add(M3.mesh(M3.box(0.5, 0.08, 0.16), M3.mat('#a89a7a'), X, top + 0.04, Z - 0.25 + i * 0.25));
    if (t.t === 'cover') {
      const wood = M3.mat('#7a5530'), dk = M3.mat('#4a3420');
      if (t.kind === 'crates') { TG.add(M3.mesh(M3.box(0.42, 0.42, 0.42), wood, X - 0.15, top + 0.21, Z)); TG.add(M3.mesh(M3.box(0.34, 0.34, 0.34), dk, X + 0.2, top + 0.17, Z + 0.12)); TG.add(M3.mesh(M3.box(0.3, 0.3, 0.3), wood, X - 0.1, top + 0.57, Z - 0.02)); }
      else if (t.kind === 'cart') { TG.add(M3.mesh(M3.box(0.7, 0.3, 0.45), wood, X, top + 0.3, Z)); for (const dz of [-0.25, 0.25]) { const w = M3.mesh(M3.cyl(0.16, 0.16, 0.05, 10), dk, X - 0.15, top + 0.16, Z + dz); w.rotation.x = Math.PI / 2; TG.add(w); } }
      else { for (const dz of [-0.35, 0, 0.35]) TG.add(M3.mesh(M3.box(0.08, 0.55, 0.08), dk, X, top + 0.27, Z + dz)); for (const dy of [0.2, 0.42]) TG.add(M3.mesh(M3.box(0.06, 0.06, 0.85), wood, X, top + dy, Z)); }
    }
    if (t.t === 'rubble') for (let k = 0; k < 3; k++) TG.add(this.rock(X + (k - 1) * 0.28, top, Z + ((t.v || 0.5) - 0.5) * 0.4 * (k % 2 ? 1 : -1), 0.12 + (t.v || 0.5) * 0.06));
  },
  tileChanged(x, y) {
    const B = Battle.B, t = tileAt(x, y), TG = this.deco && this.deco[x + ',' + y], m = this.tileByKey && this.tileByKey[x + ',' + y];
    if (!TG || !m) return;
    if (t.t === 'ash' || t.t === 'rubble') {
      while (TG.children.length) TG.remove(TG.children[0]);
      m.material = M3.mat(t.t === 'ash' ? '#3d3833' : '#7f786b');
      this.decorate(TG, t, x, y, this.tileH(t) + 0.06, Math.random);
    }
    void B;
  },
  tree(x, y, z, s, rng) {
    const g = new THREE.Group(); g.position.set(x, y, z);
    g.add(M3.mesh(M3.cyl(0.05, 0.07, 0.35, 5), M3.mat('#3b2a1a'), 0, 0.17, 0));
    const c = (rng ? rng() : Math.random()) < 0.5 ? '#2f5226' : '#3a6a2c';
    g.add(M3.mesh(M3.cone(0.32, 0.6, 7), M3.mat(c), 0, 0.55, 0));
    g.add(M3.mesh(M3.cone(0.24, 0.45, 7), M3.mat(shade(c, 18)), 0, 0.85, 0));
    g.scale.setScalar(s);
    return g;
  },
  rock(x, y, z, s) {
    const m = M3.mesh(M3.geo('rock', () => new THREE.DodecahedronGeometry(0.5, 0)), M3.mat('#77716a'), x, y + s * 0.3, z);
    m.scale.set(s, s * 0.8, s); m.rotation.set(x * 3.1, z * 1.7, 0); m.receiveShadow = true;
    return m;
  },

  fitCamera() {
    const B = Battle.B; if (!B) return;
    const aspect = this.cv.clientWidth / Math.max(1, this.cv.clientHeight);
    this.cam.pitch = aspect < 0.9 ? 1.24 : 0.92;
    if (!this.camera || !this.center) { const f = Math.tan(THREE.MathUtils.degToRad(40 / 2)); this.cam.dist = Math.max((B.w + 0.5) / (2 * f * aspect), (B.h + 2) / (2 * f) * 0.78) * 0.96; return; }
    // fit numerically: the closest camera that keeps every corner of the grid (and the tops of the
    // units standing on it) on screen. Perspective makes the near rows wider than the far ones,
    // which a formula on the centre distance misses on tall phone screens.
    this.camera.aspect = aspect; this.camera.updateProjectionMatrix();
    const pts = [];
    for (const [x, z] of [[0, 0], [B.w, 0], [0, B.h], [B.w, B.h], [B.w / 2, 0], [B.w / 2, B.h]]) { pts.push(new THREE.Vector3(x, 0, z)); pts.push(new THREE.Vector3(x, 1.5, z)); }
    const c = this.center, yaw = this.cam.tyaw, pitch = this.cam.pitch, v = new THREE.Vector3();
    const fits = d => {
      this.camera.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
      this.camera.lookAt(c.x, 0.2, c.z + 0.4); this.camera.updateMatrixWorld();
      return pts.every(p => { v.copy(p).project(this.camera); return Math.abs(v.x) <= 0.97 && Math.abs(v.y) <= 0.93 && v.z < 1; });
    };
    let lo = 2, hi = 120;
    for (let i = 0; i < 28; i++) { const m = (lo + hi) / 2; if (fits(m)) hi = m; else lo = m; }
    this.cam.dist = hi;
  },
  resize() {
    if (!this.on) return;
    const st = document.getElementById('btStage');
    const w = st.clientWidth, h = st.clientHeight;
    this.r.setSize(w, h, false);
    this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.camera.aspect = w / Math.max(1, h); this.camera.updateProjectionMatrix();
    this.fitCamera();
  },

  pickTile(cx, cy) {
    const B = Battle.B; if (!B) return null;
    const ndc = new THREE.Vector2(cx / this.cv.clientWidth * 2 - 1, -(cy / this.cv.clientHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const unitMeshes = [...this.units.values()].map(o => o.g);
    const hits = this.ray.intersectObjects([...unitMeshes, ...this.tileMeshes], true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.tile && !o.userData.uid) o = o.parent;
      if (!o) continue;
      if (o.userData.uid) { const u = B.units.find(q => q.id === o.userData.uid && !q.gone); if (u) return { x: u.x, y: u.y }; continue; }
      return o.userData.tile;
    }
    return null;
  },

  unitEntry(u) {
    let e = this.units.get(u.id);
    if (e) return e;
    const g = M3.figure(u.doll);
    g.userData.uid = u.id;
    const ringCol = u.team === 'P' ? PLAYER_COLOR : u.team === 'A' ? '#6fa8ff' : '#e0554a';
    const ring = new THREE.Mesh(this._ringGeo || (this._ringGeo = new THREE.RingGeometry(0.3, 0.37, 24)), M3.mat(ringCol, { basic: true, opacity: 0.9 }));
    ring.rotation.x = -Math.PI / 2;
    g.scale.multiplyScalar(1.3);
    const holder = new THREE.Group(); holder.add(g); holder.add(ring);
    if (u.leader) { const r2 = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.44, 24), M3.mat('#f2c94c', { basic: true, opacity: 0.9 })); r2.rotation.x = -Math.PI / 2; holder.add(r2); }
    ring.position.y = 0.01;
    this.world.add(holder);
    const el = document.createElement('div'); el.className = 'u3';
    el.innerHTML = `<div class="u3hp"><i></i></div>${u.noncombat ? '' : '<div class="u3mor"><i></i></div>'}${u.team === 'P' && !u.noncombat ? '<div class="u3fat"><i></i></div>' : ''}<div class="u3chips"></div><div class="u3hit" hidden></div>`;
    this.hud.appendChild(el);
    e = { g: holder, fig: g, ring, el, yaw: -(u.ang || 0), mor: el.querySelector('.u3mor i'), hp: el.querySelector('.u3hp i'), fat: el.querySelector('.u3fat i'), chips: el.querySelector('.u3chips'), hit: el.querySelector('.u3hit'), last: '' };
    this.units.set(u.id, e);
    return e;
  },

  project(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x + 1) / 2 * this.cv.clientWidth, y: (1 - p.y) / 2 * this.cv.clientHeight, vis: p.z < 1 };
  },

  overlayTiles(list) {
    let i = 0;
    for (const o of list) {
      let m = this.ovPool[i];
      if (!m) { m = new THREE.Mesh(this._ovGeo || (this._ovGeo = new THREE.PlaneGeometry(0.9, 0.9)), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.overlay.add(m); this.ovPool[i] = m; }
      m.visible = true; m.material.color.set(o.c); m.material.opacity = o.a;
      m.position.set(o.x + 0.5, this.th(o.x, o.y) + 0.075, o.y + 0.5);
      i++;
    }
    for (; i < this.ovPool.length; i++) this.ovPool[i].visible = false;
  },

  burst(u, color, n) {
    const geo = new THREE.BufferGeometry();
    const N = Math.round(n || 18), posA = new Float32Array(N * 3), vel = [];
    const x = u.px + 0.5, z = u.py + 0.5, y = this.th(u.px, u.py) + 0.55;
    for (let i = 0; i < N; i++) { posA[i * 3] = x; posA[i * 3 + 1] = y; posA[i * 3 + 2] = z; vel.push([(Math.random() - 0.5) * 3, Math.random() * 2.5 + 0.5, (Math.random() - 0.5) * 3]); }
    geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.07, transparent: true }));
    this.world.add(pts);
    this.sparks.push({ pts, vel, t0: performance.now() });
  },

  render() {
    const B = Battle.B; if (!B || !this.on) return;
    const now = performance.now();
    if (this.standard) M3.waveFlag(this.standard, now / 1000, 7);
    // camera
    this.cam.yaw += (this.cam.tyaw - this.cam.yaw) * 0.12;
    const d = this.cam.dist / this.cam.zoom;
    const c = this.center;
    const sx = this.shake > 0.001 ? (Math.random() - 0.5) * this.shake : 0, sy = this.shake > 0.001 ? (Math.random() - 0.5) * this.shake : 0;
    this.shake *= 0.86;
    if (this.free && this.keys && this.keys.size) {
      const sp = 0.12, f = { x: -Math.sin(this.cam.yaw), z: -Math.cos(this.cam.yaw) }, r = { x: Math.cos(this.cam.yaw), z: -Math.sin(this.cam.yaw) };
      const k = this.keys, fw = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0), rt = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
      this.off.x += (f.x * fw + r.x * rt) * sp; this.off.z += (f.z * fw + r.z * rt) * sp;
    }
    this.off.x = U.clamp(this.off.x, -8, 8); this.off.z = U.clamp(this.off.z, -6, 6);
    const cx = c.x + this.off.x, cz = c.z + this.off.z;
    this.camera.position.set(cx + Math.sin(this.cam.yaw) * Math.cos(this.cam.pitch) * d + sx, Math.sin(this.cam.pitch) * d + sy, cz + Math.cos(this.cam.yaw) * Math.cos(this.cam.pitch) * d);
    this.camera.lookAt(cx, 0.2, cz + 0.4);
    // battle intro: sweep low over the enemy line, then pull back to the player's view
    if (this.intro && now - this.intro.t0 < this.intro.dur) {
      const k = (now - this.intro.t0) / this.intro.dur, e = k * k * (3 - 2 * k);
      const ex = B.defend ? 1.5 : B.w - 1.5;
      const start = new THREE.Vector3(ex + 3, 2.2, c.z + 5.5), look0 = new THREE.Vector3(ex, 0.6, c.z);
      this.camera.position.lerpVectors(start, this.camera.position.clone(), e);
      const look = look0.clone().lerp(new THREE.Vector3(cx, 0.2, cz + 0.4), e);
      this.camera.lookAt(look);
    }
    if (this.rainL) { const a = this.rainL.geometry.attributes.position; for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - 0.35; if (y < 0) y += 12; a.setY(i, y); a.setY(i + 1, y - 0.5); } a.needsUpdate = true; }
    // fire on the field
    let fi = 0;
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
      const t = B.tiles[y][x]; if (!t.fire) continue;
      let f = this.flames[fi];
      if (!f) { f = new THREE.Group(); for (let k = 0; k < 3; k++) f.add(M3.mesh(M3.cone(0.16, 0.5, 5), M3.mat(k % 2 ? '#ffb347' : '#ff5a1f', { basic: true }), (k - 1) * 0.22, 0.25, (k % 2 ? 0.15 : -0.12), false)); this.world.add(f); this.flames[fi] = f; }
      f.visible = true; f.position.set(x + 0.5, this.th(x, y) + 0.06, y + 0.5);
      f.children.forEach((c, k) => { c.scale.y = 0.7 + Math.abs(Math.sin(now / 90 + k + x)) * 0.8; });
      fi++;
    }
    for (; fi < this.flames.length; fi++) this.flames[fi].visible = false;
    // units
    const seen = new Set();
    for (const u of B.units) {
      if (u.gone) continue;
      seen.add(u.id);
      const vis = !B.night && B.weather !== 'fog' || playerSees(u);
      const e = this.unitEntry(u);
      const y = this.th(u.px, u.py) + 0.06 + BattleFx.hop(u, now);
      e.g.position.set(u.px + 0.5, y, u.py + 0.5);
      if (u.lastStand && !e.ls) { e.ls = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 24), M3.mat('#ffd36a', { basic: true })); e.ls.rotation.x = -Math.PI / 2; e.ls.position.y = 0.06; e.g.add(e.ls); }
      if (e.ls) e.ls.scale.setScalar(1 + Math.sin(now / 220) * 0.08);
      const target = -(u.ang ?? (u.team === 'E' ? Math.PI : 0));
      let dy = target - e.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      e.yaw += dy * 0.25; e.fig.rotation.y = e.yaw;
      const body = e.fig.userData.body;
      if (body) body.position.y = u.walking ? Math.abs(Math.sin(now / 70)) * 0.05 : Math.sin(now / 600 + u.x) * 0.006;
      const wg = e.fig.userData.weapon;
      if (wg) { const st = u.swing ? (now - u.swing) / 220 : 2; wg.rotation.z = -0.35 - (st < 1 ? Math.sin(st * Math.PI) * 1.3 : 0); }
      e.g.scale.setScalar(u.flash && now - u.flash < 120 ? 1.06 : 1);
      e.ring.material = M3.mat(u.team === 'P' ? (u.done ? '#2f6b5a' : PLAYER_COLOR) : u.team === 'A' ? '#6fa8ff' : '#e0554a', { basic: true, opacity: 0.9 });
      // hud
      const p = this.project(new THREE.Vector3(u.px + 0.5, y + (u.doll.big ? 1.35 : 1.18), u.py + 0.5));
      e.el.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`;
      e.el.style.display = p.vis && vis ? '' : 'none';
      e.g.visible = vis;
      // torches at night: a flame on everyone, real light on a few of yours
      if (B.night && !e.torch && !u.noncombat) {
        e.torch = M3.mesh(M3.cone(0.05, 0.14, 5), M3.mat('#ffb347', { basic: true }), 0.05, 1.05, -0.22, false); e.fig.add(e.torch);
        if (u.team !== 'E' && this.torchLights.length < (Prefs.perf ? 2 : 6)) { const L = new THREE.PointLight(0xffa04a, 1.1, 4.5, 2); L.position.set(0, 1.1, 0); e.g.add(L); this.torchLights.push(L); }
      }
      const r = U.clamp(u.hp / u.mhp, 0, 1);
      e.hp.style.width = (r * 100) + '%'; e.hp.style.background = r > 0.5 ? '#7fc35a' : r > 0.25 ? '#e2b04a' : '#e0554a';
      if (e.fat) e.fat.style.width = (100 * u.fat / u.mfat) + '%';
      if (e.mor && u.mor != null) { e.mor.style.width = u.mor + '%'; e.mor.style.background = u.mor < 15 ? '#e0554a' : u.mor < 35 ? '#c9a7ff' : '#e2c46a'; }
      const chips = [];
      if (u.bearer) chips.push(['⚑', 'g']); if (u.mounted && (u.chargeDist || 0) >= 3) chips.push(['C', 'g']);
      if (u.st.riposte) chips.push(['R', 'g']); if (u.st.spearwall) chips.push(['S', 'g']); if (u.st.shieldwall) chips.push(['W', 'b']);
      if (u.st.indomitable) chips.push(['I', 'g']); if (u.st.wavering) chips.push(['!', 'p']); if (u.st.stunned) chips.push(['Z', 'b']); if (u.st.pinned) chips.push(['P', 'b']); if (u.fleeing) chips.push(['F', 'p']);
      const key = chips.map(c => c[0]).join('');
      if (key !== e.last) { e.chips.innerHTML = chips.map(c => `<b class="c-${c[1]}">${c[0]}</b>`).join(''); e.last = key; }
      e.hit.hidden = true;
    }
    // corpses: fallen units lie where they fell
    for (const [id, e] of this.units) {
      if (seen.has(id)) continue;
      const u = B.units.find(q => q.id === id);
      if (u && u.fled) { this.world.remove(e.g); e.el.remove(); this.units.delete(id); continue; }
      if (!e.dead) {
        e.dead = now; e.el.remove(); e.ring.visible = false;
        e.g.children.forEach(ch => { if (ch !== e.fig) ch.visible = false; });
        // knocked away from the killing blow, with a little random spin
        const kd = (u && u.killDir) || { dx: 1, dy: 0 }, L = Math.hypot(kd.dx, kd.dy) || 1;
        e.fall = { dx: kd.dx / L, dz: kd.dy / L, spin: (Math.random() - 0.5) * 2.4, side: Math.random() < 0.5 ? -1 : 1, x0: e.g.position.x, z0: e.g.position.z, y0: e.g.position.y };
        // fall over in the knock-back direction: rotate the figure so it topples that way
        e.fig.rotation.y = 0;
      }
      const f = e.fall, t = Math.min(1, (now - e.dead) / 620);
      const ease = 1 - Math.pow(1 - t, 3);
      const bounce = Math.sin(Math.min(1, t * 1.4) * Math.PI) * 0.28 * (1 - t);
      e.g.position.set(f.x0 + f.dx * 0.42 * ease, f.y0 + bounce, f.z0 + f.dz * 0.42 * ease);
      e.g.rotation.y = -Math.atan2(f.dz, f.dx) + f.spin * ease;
      const topple = Math.min(1, t * 1.25);
      e.fig.rotation.z = -(e.fig.userData.kind === 'wolf' ? -1 : 1) * topple * Math.PI / 2 * (t < 0.8 ? 1 : 1 - Math.sin((t - 0.8) * 15) * 0.04);
      e.fig.position.y = topple * 0.08;
    }
    // selection and overlays
    const sel = B.sel, ov = [];
    this.selRing.visible = !!sel && !B.over;
    if (sel) { this.selRing.position.set(sel.px + 0.5, this.th(sel.px, sel.py) + 0.085, sel.py + 0.5); this.selRing.scale.setScalar(1 + Math.sin(now / 200) * 0.06); }
    if (B.phase === 'D') {
      for (let y = 0; y < B.h; y++) for (let x = B.deployMin || 0; x <= B.deployMax; x++) if (passable(x, y)) ov.push({ x, y, c: '#3fe6c2', a: 0.4 });
    } else if (sel && B.phase === 'P' && !B.busy && !sel.moved && B.reach) {
      const rear = rearSet(sel);
      for (const [, n] of B.reach) if (!n.blocked && !(n.x === sel.x && n.y === sel.y)) ov.push({ x: n.x, y: n.y, c: rear.has(n.x + ',' + n.y) ? '#ff7a2a' : adjFoes(sel, n.x, n.y).length ? '#ffd24a' : '#3fe6c2', a: rear.has(n.x + ',' + n.y) ? 0.65 : 0.5 });
      const h = B.hover;
      if (h) { const n = B.reach.get(h.x + ',' + h.y); if (n && !n.blocked) for (const p of pathTo(B.reach, h.x, h.y)) ov.push({ x: p.x, y: p.y, c: '#ffffff', a: 0.6 }); }
      if (B.hint && B.hint.until === sel.id && B.hint.round === B.round) { ov.push({ x: B.hint.x, y: B.hint.y, c: '#ffd27a', a: 0.55 + Math.sin(now / 200) * 0.2 }); if (B.hint.tx != null) ov.push({ x: B.hint.tx, y: B.hint.ty, c: '#ff6a5a', a: 0.55 }); }
    }
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const ft = B.tiles[y][x].fort; if (ft) ov.push({ x, y, c: ft === 'stakes' ? '#a0662a' : '#2a1a0c', a: ft === 'stakes' ? 0.75 : 0.8 }); }
    for (const f of B.fx) if (f.type === 'blood') ov.push({ x: f.x, y: f.y, c: '#5a120c', a: 0.45 });
    if (B.obj && B.obj.type === 'hill') for (const z of B.obj.zone) ov.push({ x: z.x, y: z.y, c: '#ffcf6a', a: 0.28 + Math.sin(now / 300) * 0.08 });
    this.overlayTiles(ov);
    // hit chances over targets
    if (sel && B.phase === 'P' && !B.busy && !sel.acted) {
      const primary = sel.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill);
      const abil = B.abil && ABILITIES[B.abil].target === 'enemy' ? B.abil : primary;
      if (abil) for (const f of foesOf(sel).filter(playerSees)) {
        const e = this.units.get(f.id); if (!e) continue;
        let hc = null, dim = false;
        if (canTarget(sel, f, abil)) hc = hitChance(sel, f, abil).v;
        else if (!sel.moved && !isRanged(sel) && B.reach) {
          const rr = meleeReach(sel); let best = null;
          for (const [, n] of B.reach) if (!n.blocked && cheb(n, f) <= rr && cheb(n, f) >= 1 && (!best || n.cost < best.cost)) best = n;
          if (best) { hc = hitChance(sel, f, abil, best).v; dim = true; }
        }
        if (hc != null) { e.hit.hidden = false; e.hit.textContent = hc + '%'; e.hit.classList.toggle('dim', dim); }
      }
    }
    // arrows
    this._arrows = this._arrows || [];
    this._arrows.forEach(a => { a.visible = false; });
    let ai = 0;
    for (const f of B.fx) if (f.type === 'arrow') {
      let a = this._arrows[ai];
      if (!a) { a = M3.mesh(M3.cyl(0.012, 0.012, 0.4, 4), M3.mat('#efe6cf'), 0, 0, 0, false); this.world.add(a); this._arrows[ai] = a; }
      const t = Math.min(1, (now - f.t0) / f.dur);
      const x = U.lerp(f.x0, f.x1, t) + 0.5, z = U.lerp(f.y0, f.y1, t) + 0.5, y = U.lerp(this.th(f.x0, f.y0), this.th(f.x1, f.y1), t) + 0.6 + Math.sin(t * Math.PI) * 1.2;
      a.position.set(x, y, z); a.visible = true;
      const dir = new THREE.Vector3(f.x1 - f.x0, Math.cos(t * Math.PI) * Math.PI * 1.2, f.y1 - f.y0).normalize();
      a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      ai++;
    }
    // sparks
    this.sparks = this.sparks.filter(s => {
      const t = (now - s.t0) / 1000;
      if (t > 0.6) { this.world.remove(s.pts); s.pts.geometry.dispose(); return false; }
      const a = s.pts.geometry.attributes.position;
      for (let i = 0; i < s.vel.length; i++) { a.array[i * 3] += s.vel[i][0] * 0.016; a.array[i * 3 + 1] += (s.vel[i][1] - t * 9) * 0.016; a.array[i * 3 + 2] += s.vel[i][2] * 0.016; }
      a.needsUpdate = true; s.pts.material.opacity = 1 - t / 0.6;
      return true;
    });
    // speech bubbles
    for (const bk of B.barks) {
      let el = this.bubbles.get(bk);
      const age = now - bk.t0;
      if (age > 2600) { if (el) { el.remove(); this.bubbles.delete(bk); } continue; }
      if (!el) { el = document.createElement('div'); el.className = 'bub3 t-' + bk.u.team; el.textContent = bk.text; this.hud.appendChild(el); this.bubbles.set(bk, el); }
      const p = this.project(new THREE.Vector3(bk.u.px + 0.5, this.th(bk.u.px, bk.u.py) + 1.55, bk.u.py + 0.5));
      el.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; el.style.opacity = String(age > 2200 ? (2600 - age) / 400 : 1);
    }
    B.barks = B.barks.filter(bk => now - bk.t0 < 2700);
    // floaters as DOM text
    const alive = new Set(B.floaters);
    for (const [f, el] of this.floats) if (!alive.has(f)) { el.remove(); this.floats.delete(f); }
    for (const f of B.floaters) {
      let el = this.floats.get(f);
      if (!el) { el = document.createElement('div'); el.className = 'f3'; el.textContent = f.text; el.style.color = f.color; this.hud.appendChild(el); this.floats.set(f, el); }
      const t = (now - f.t0) / 1100;
      const p = this.project(new THREE.Vector3(f.x + 0.5, this.th(f.x, f.y) + 1.15 + t * 0.6, f.y + 0.5));
      el.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; el.style.opacity = String(1 - t * t);
    }
    this.r.render(this.scene, this.camera);
  },

  addLadder(x, y) {
    const g = new THREE.Group(), wood = M3.mat('#6d4c2c'), top = BT.rampart.h + 0.06;
    for (const dz of [-0.18, 0.18]) g.add(M3.mesh(M3.box(0.05, 1.5, 0.05), wood, 0, 0.75, dz));
    for (let i = 0; i < 5; i++) g.add(M3.mesh(M3.box(0.04, 0.04, 0.4), wood, 0, 0.2 + i * 0.28, 0));
    g.position.set(x + 0.5 - 0.62, 0.06, y + 0.5); g.rotation.z = -0.38;
    void top;
    this.world.add(g);
  },
  gateBroken(x, y) {
    const d = this.doors && this.doors[x + ',' + y];
    if (d) { this.world.remove(d); this.tileMeshes = this.tileMeshes.filter(m => m !== d); this.burst({ px: x, py: y }, '#8a6a4a', 36); this.shake = 0.35; }
  },
  clear() { if (!this.on) return; this.hud.innerHTML = ''; this.units.clear(); this.floats.clear(); },
};

/* Feedback from the rules engine: sparks, shake and sound. */
BattleHooks.onHit = (att, def, dmg, head) => { if (BT3.on) { BT3.burst(def, head ? '#ffb070' : '#ff5a3a', 14 + Math.min(20, dmg / 2)); BT3.shake = Math.max(BT3.shake, Math.min(0.25, dmg / 140)); } Sfx.play(head ? 'crit' : 'hit'); };
BattleHooks.onMiss = () => Sfx.play('miss');
BattleHooks.onShoot = () => Sfx.play('bow');
BattleHooks.onDown = u => { if (BT3.on) { BT3.burst(u, '#8a1a10', 30); BT3.shake = 0.3; } Sfx.play(u.team === 'P' ? 'fall' : 'kill'); };
BattleHooks.onStance = () => Sfx.play('stance');
BattleHooks.onEnd = v => Sfx.play(v ? 'win' : 'lose');
BattleHooks.onTile = (x, y) => { if (BT3.on) BT3.tileChanged(x, y); };
BattleHooks.onWeather = () => { if (BT3.on && Battle.B) BT3.applyWeather(Battle.B); };
BattleHooks.onTorch = (u, tg) => { if (BT3.on) { BT3.burst({ px: tg.x, py: tg.y }, '#ff8a3a', 26); BT3.burst(u, '#ffd36a', 10); } Sfx.play('hit'); };
