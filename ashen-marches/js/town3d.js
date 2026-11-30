'use strict';
/* Phase 4: a small 3D view of the settlement you are visiting: houses laid out by town type,
   walls, banners, market stalls and townsfolk walking about. Drag to turn, scroll to zoom. */

const TownView = {
  ok: null, townId: null, yaw: 0.6, zoom: 1, raf: 0, walkers: [],
  init() {
    if (this.ok !== null) return this.ok;
    if (!M3.available() || !Prefs.three) return (this.ok = false);
    try {
      this.cv = document.createElement('canvas'); this.cv.className = 'town3d';
      this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: !Prefs.perf });
    } catch (e) { return (this.ok = false); }
    this.r.setPixelRatio(Prefs.perf ? 1 : Math.min(2, window.devicePixelRatio || 1));
    this.r.shadowMap.enabled = !Prefs.perf;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 3, 0.1, 200);
    this.hemi = new THREE.HemisphereLight(0xfff0d8, 0x3a3222, 0.75); this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe2b8, 0.8); this.sun.position.set(-8, 14, 6); this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); this.sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(this.sun);
    let drag = null;
    this.cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw: this.yaw }; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', e => { if (drag) this.yaw = drag.yaw + (e.clientX - drag.x) * 0.01; });
    this.cv.addEventListener('pointerup', () => { drag = null; });
    this.cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom = U.clamp(this.zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.6, 2.2); }, { passive: false });
    return (this.ok = true);
  },
  attach(host, t) {
    if (!this.init() || !host) return;
    host.appendChild(this.cv);
    if (this.townId !== t.id || this.built !== t.owner + (t.keep ? JSON.stringify(t.keep) : '') + (t.builds ? JSON.stringify(t.builds) : '')) this.build(t);
    this.host = host; this.size = '';
    cancelAnimationFrame(this.raf);
    const loop = () => { if (!this.cv.isConnected) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    loop();
  },
  build(t) {
    this.townId = t.id; this.built = t.owner + (t.keep ? JSON.stringify(t.keep) : '') + (t.builds ? JSON.stringify(t.builds) : '');
    if (this.root) this.scene.remove(this.root);
    const R = this.root = new THREE.Group(); this.scene.add(R);
    this.walkers = [];
    const rng = mulberry32(t.id * 977 + 13);
    const grassC = { port: '#7f8a5a', fort: '#5a5340', mine: '#6d6a58', keep: '#5f7a3c' }[t.kind] || '#5f7d3b';
    const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 40), M3.mat(grassC)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; R.add(ground);
    const square = new THREE.Mesh(new THREE.CircleGeometry(3.4, 24), M3.mat('#a8936a')); square.rotation.x = -Math.PI / 2; square.position.y = 0.02; square.receiveShadow = true; R.add(square);
    const stone = M3.mat(t.kind === 'fort' ? '#5a4a3a' : '#cfc3a8'), roofC = { mine: '#4d4a48', port: '#3f5f6f', fort: '#3b2f25', keep: '#6a3a26' }[t.kind] || '#7b3f2a';
    const roof = M3.mat(roofC), wood = M3.mat('#6d4c2c');
    const house = (x, z, s, ry) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
      g.add(M3.mesh(M3.box(1.6 * s, 1.2 * s, 1.3 * s), stone, 0, 0.6 * s, 0));
      const r = M3.mesh(M3.cone(1.25 * s, 0.9 * s, 4), roof, 0, 1.65 * s, 0); r.rotation.y = Math.PI / 4; r.scale.z = 0.85; g.add(r);
      g.add(M3.mesh(M3.box(0.05, 0.5 * s, 0.35 * s), M3.mat('#3a2a1c'), 0.81 * s, 0.25 * s, 0, false));
      g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
      R.add(g);
    };
    const rings = { city: [[6, 9], [10, 14]], fort: [[6, 7]], keep: [[7, 4]], port: [[6, 8], [10, 6]], mine: [[6, 7]], farm: [[7, 6]], lumber: [[6, 6]] }[t.kind] || [[6, 7]];
    for (const [rad, n] of rings) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rng() * 0.3; house(Math.cos(a) * (rad + rng() * 1.5), Math.sin(a) * (rad + rng() * 1.5), 0.85 + rng() * 0.4, -a + Math.PI / 2); }
    // the town's character
    const walls = t.kind === 'city' || t.kind === 'fort' || (t.builds && t.builds.walls) || (t.keep && t.keep.walls);
    if (walls) for (let i = 0; i < 18; i++) {
      const a = i / 18 * Math.PI * 2, r = t.kind === 'city' ? 16.5 : 11;
      if (i === 4) continue; // the gate gap faces the camera's start
      const seg = M3.mesh(M3.box(t.kind === 'fort' ? 0.5 : 0.9, t.kind === 'fort' ? 2.4 : 2, 2 * Math.PI * r / 18), t.kind === 'fort' ? wood : stone, Math.cos(a) * r, 1.1, Math.sin(a) * r); seg.rotation.y = -a; R.add(seg);
      if (i % 3 === 0 && t.kind !== 'fort') R.add(M3.mesh(M3.cyl(0.9, 1, 3.4, 8), stone, Math.cos(a) * r, 1.7, Math.sin(a) * r));
    }
    if (t.kind === 'city' || t.kind === 'keep') { R.add(M3.mesh(M3.cyl(1.6, 1.9, 6, 10), stone, -2, 3, -2)); const cr = M3.mesh(M3.cone(2.1, 2.2, 10), roof, -2, 7.1, -2); R.add(cr); }
    if (t.kind === 'port') { for (let i = 0; i < 3; i++) R.add(M3.mesh(M3.box(4, 0.2, 1), wood, 14 + i * 0.2, 0.3, -4 + i * 4)); const sea = new THREE.Mesh(new THREE.PlaneGeometry(30, 60), M3.mat('#2f6a8a', { basic: true, opacity: 0.85 })); sea.rotation.x = -Math.PI / 2; sea.position.set(26, 0.05, 0); R.add(sea); }
    if (t.kind === 'mine') { const hill = M3.mesh(M3.sph(7, 10, Math.PI / 2), M3.mat('#6a625a'), -14, 0, -6); R.add(hill); R.add(M3.mesh(M3.box(0.4, 1.6, 1.6), M3.mat('#111'), -7.2, 0.8, -4)); }
    if (t.kind === 'lumber') for (let i = 0; i < 5; i++) { const l = M3.mesh(M3.cyl(0.3, 0.3, 3, 6), wood, 4 + (i % 3) * 0.6, 0.3 + Math.floor(i / 3) * 0.55, 4); l.rotation.x = Math.PI / 2; R.add(l); }
    if (t.kind === 'farm') for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), M3.mat(i % 2 ? '#b9a24e' : '#8a9a48')); f.rotation.x = -Math.PI / 2; f.position.set(-15 + i * 1, 0.03, 10 + (i % 2) * 3.5); R.add(f); }
    // market stalls
    for (let i = 0; i < 3; i++) { const a = i * 2.1, g = new THREE.Group(); g.position.set(Math.cos(a) * 2.3, 0, Math.sin(a) * 2.3); g.rotation.y = -a; g.add(M3.mesh(M3.box(0.9, 0.5, 0.5), wood, 0, 0.25, 0)); g.add(M3.mesh(M3.box(1.1, 0.06, 0.8), M3.mat(['#c4453a', '#e0b041', '#5b8fe0'][i]), 0, 1, 0)); for (const dx of [-0.5, 0.5]) g.add(M3.mesh(M3.cyl(0.03, 0.03, 1, 4), wood, dx, 0.5, 0.35)); R.add(g); }
    R.add(M3.mesh(M3.cyl(0.5, 0.55, 0.5, 10), stone, 0, 0.25, 0));
    const ban = M3.banner(FACTIONS[t.owner].color, false, 3.2); ban.position.set(0.8, 0, 0.8); R.add(ban); this.flag = ban.userData.flag;
    // trees around the edge
    for (let i = 0; i < 26; i++) { const a = rng() * 6.28, r = 19 + rng() * 9, x = Math.cos(a) * r, z = Math.sin(a) * r; if (t.kind === 'port' && x > 12) continue; const tr = BT3.tree ? BT3.tree.call(BT3, x, 0, z, 1.6 + rng(), rng) : null; if (tr) R.add(tr); }
    // townsfolk: local troops and villagers drift between the square and the houses
    const T = TROOPS[(FACTIONS[t.owner].troops || [['militia']])[0][0]] || TROOPS.militia;
    for (let i = 0; i < (Prefs.perf ? 5 : 9); i++) {
      const soldier = i < 2;
      const doll = soldier ? Object.assign(newLook(T.kind, T.look), { weapon: T.weapon[0], armor: T.armor[0], helmet: T.helmet[0], shield: T.shield[0] }) : Object.assign(newLook('human', 'militia'), { armor: U.pick(['rags', 'gambeson']), helmet: U.pick(['none', 'hood']), tabard: null });
      const f = M3.figure(doll); f.scale.multiplyScalar(1.3);
      const w = { f, a: rng() * 6.28, r: 2 + rng() * 4, tr: 2 + rng() * 4, speed: 0.3 + rng() * 0.4, t: rng() * 10 };
      R.add(f); this.walkers.push(w);
    }
    if (t.raidedUntil > G.day || t.siege) { this.smoke = []; for (let i = 0; i < 4; i++) { const sp = M3.mesh(M3.sph(1, 6), M3.mat('#4a4540', { basic: true, opacity: 0.5 }), 0, 0, 0, false); R.add(sp); this.smoke.push(sp); } } else this.smoke = null;
  },
  fit() {
    // the modal may not be laid out when we attach, so size on the first frames it is visible
    const w = this.host.clientWidth, h = this.host.clientHeight, key = w + 'x' + h;
    if (!w || key === this.size) return;
    this.size = key;
    this.r.setSize(w, h, false); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },
  frame() {
    this.fit();
    const now = performance.now() / 1000;
    const d = 19 / this.zoom;
    this.yaw += 0.0015;
    this.camera.position.set(Math.sin(this.yaw) * d, d * 0.48, Math.cos(this.yaw) * d);
    this.camera.lookAt(0, 2.2, 0);
    const day = daylight();
    this.hemi.intensity = 0.3 + 0.45 * day; this.sun.intensity = 0.15 + 0.7 * day;
    this.scene.background = new THREE.Color('#0e1220').lerp(new THREE.Color('#2a2119'), day);
    if (this.flag) M3.waveFlag(this.flag, now, 3);
    for (const w of this.walkers) {
      w.t += 0.016 * w.speed;
      const r = w.r + Math.sin(w.t * 0.7) * w.tr * 0.5, a = w.a + w.t * 0.25;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const dx = x - w.f.position.x, dz = z - w.f.position.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.0001) w.f.rotation.y = -Math.atan2(dz, dx);
      w.f.position.set(x, 0, z);
      const b = w.f.userData.body; if (b) b.position.y = Math.abs(Math.sin(now * 7 + w.a * 5)) * 0.04;
    }
    if (this.smoke) this.smoke.forEach((s, i) => { const ph = (now * 0.3 + i / 4) % 1; s.position.set(-3 + i * 2, 3 + ph * 10, 2); s.scale.setScalar(0.5 + ph * 2); s.material.opacity = 0.5 * (1 - ph); });
    this.r.render(this.scene, this.camera);
  },
};
