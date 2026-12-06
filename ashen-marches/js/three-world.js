'use strict';
/* 3D overworld: a heightmapped, vertex-coloured terrain with roads, instanced forests, towns built
   from low-poly parts, faction banners, marching parties and a fog of vision shader.
   World units match the simulation (1200 x 800); height is up (Y), map y is Z. */

const OW3 = {
  on: false, inited: false, built: false,
  cam: { x: 600, z: 400, yaw: 0, tyaw: 0, pitch: 0.92, zoom: 2.2, follow: true },
  parties: new Map(), towns: [], labels: new Map(),

  init() {
    if (this.inited) return this.on;
    this.inited = true;
    if (!M3.available() || !Prefs.three) return (this.on = false);
    try {
      this.cv = document.getElementById('map3');
      this.phone = window.matchMedia && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
      this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: !this.phone });
    } catch (e) { console.warn('WebGL unavailable', e); return (this.on = false); }
    this.r.setPixelRatio(Prefs.perf ? 1 : Math.min(this.phone ? 1.5 : 2, window.devicePixelRatio || 1));
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1a1510');
    this.camera = new THREE.PerspectiveCamera(42, 1, 1, 4000);
    this.hemi = new THREE.HemisphereLight(0xfff0d8, 0x3a3222, 0.7); this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffe2b8, 0.75); sun.position.set(-400, 700, 300); this.scene.add(sun); this.sun = sun;
    this.uni = { uDay: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) }, uPlayer: { value: new THREE.Vector2(250, 380) }, uVision: { value: VISION }, uLight: { value: new THREE.Vector3(-0.45, 0.8, 0.35).normalize() }, uFog: { value: new THREE.Color('#1a1510') }, uSnow: { value: 0 } };
    this.ray = new THREE.Raycaster();
    this.labelBox = document.getElementById('labels3');
    document.getElementById('map').hidden = true;
    this.cv.hidden = false;
    document.getElementById('rotL').hidden = false; document.getElementById('rotR').hidden = false;
    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(document.getElementById('stage'));
    this.on = true;
    return true;
  },

  /* ---------- input ---------- */
  bindInput() {
    const cv = this.cv, ptrs = new Map();
    let drag = null, pinch = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => { const p = pos(e); ptrs.set(e.pointerId, p); drag = { ...p, x: this.cam.x, z: this.cam.z, yaw: this.cam.tyaw, moved: false, btn: e.button }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (ptrs.has(e.pointerId)) {
        ptrs.set(e.pointerId, p);
        if (ptrs.size === 2) {
          const [a, b] = [...ptrs.values()], d = Math.hypot(a.sx - b.sx, a.sy - b.sy);
          if (pinch) this.cam.zoom = U.clamp(this.cam.zoom * d / pinch, 0.6, 6);
          pinch = d; if (drag) drag.moved = true; return;
        }
        if (drag) {
          const dx = p.sx - drag.sx, dy = p.sy - drag.sy;
          if (Math.hypot(dx, dy) > 6) drag.moved = true;
          if (drag.moved) {
            if (drag.btn === 2) { this.cam.tyaw = drag.yaw + dx * 0.006; }
            else {
              // pan along the ground, in camera-facing axes
              const k = this.worldPerPixel();
              const c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw);
              this.cam.x = drag.x - (dx * c + dy * s) * k;
              this.cam.z = drag.z - (-dx * s + dy * c) * k;
              this.cam.follow = false; this.clamp();
            }
          }
        }
      }
      if (e.pointerType === 'mouse' && G) { const hit = this.hitScreen(p.sx, p.sy); OW.hover = hit ? {} : null; OW.updateTip(p, hit); }
    });
    const up = e => {
      const p = pos(e); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
      const d = drag; drag = null;
      if (!d || d.moved || d.btn === 2 || !G) return;
      const hit = this.hitScreen(p.sx, p.sy);
      const w = this.pick(p.sx, p.sy);
      OW.click(w, hit);
    };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; });
    cv.addEventListener('pointerleave', () => { document.getElementById('mapTip').hidden = true; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoomBy(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (!this.on || UI.isOpen() || !document.getElementById('battle').hidden || document.activeElement.tagName === 'INPUT') return;
      if (Settings.is(e, 'rotL')) this.rotate(-1);
      if (Settings.is(e, 'rotR')) this.rotate(1);
    });
  },
  zoomBy(f) { this.cam.zoom = U.clamp(this.cam.zoom * f, 0.6, 6); },
  rotate(dir) { this.cam.tyaw += dir * Math.PI / 4; },
  home() { this.cam.follow = true; if (this.cam.zoom < 2) this.cam.zoom = 2.6; },
  dist() { return 1250 / this.cam.zoom; },
  worldPerPixel() { const d = this.dist(); return 2 * d * Math.tan(THREE.MathUtils.degToRad(21)) / Math.max(1, this.H) * 1.15; },
  clamp() { this.cam.x = U.clamp(this.cam.x, 0, WORLD_W); this.cam.z = U.clamp(this.cam.z, 0, WORLD_H); },
  resize() {
    if (!this.on) return;
    const st = document.getElementById('stage');
    this.W = st.clientWidth; this.H = st.clientHeight;
    this.r.setSize(this.W, this.H, false);
    this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    this.camera.aspect = this.W / Math.max(1, this.H); this.camera.updateProjectionMatrix();
  },
  pick(sx, sy) {
    if (!this.terrain) return null;
    const ndc = new THREE.Vector2(sx / this.W * 2 - 1, -(sy / this.H) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const h = this.ray.intersectObject(this.terrain, false)[0];
    return h ? { x: h.point.x, y: h.point.z } : null;
  },
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x + 1) / 2 * this.W, y: (1 - v.y) / 2 * this.H, vis: v.z < 1 && v.z > -1 };
  },
  hitScreen(sx, sy) {
    if (!G) return null;
    let bp = null, pd = 26, bt = null, td = 36;
    for (const p of G.parties) {
      if (!OW.visible(p)) continue;
      const s = this.project(p.x, this.heightAt(p.x, p.y) + 8, p.y);
      const d = Math.hypot(s.x - sx, s.y - sy);
      if (s.vis && d < pd) { pd = d; bp = p; }
    }
    for (const t of G.towns) {
      const s = this.project(t.x, this.heightAt(t.x, t.y) + 8, t.y);
      const d = Math.hypot(s.x - sx, s.y - sy);
      if (s.vis && d < td) { td = d; bt = t; }
    }
    if (!bp && !bt && G.keepSite && !G.keepSite.bought) { const s = this.project(G.keepSite.x, this.heightAt(G.keepSite.x, G.keepSite.y) + 8, G.keepSite.y); if (s.vis && Math.hypot(s.x - sx, s.y - sy) < 34) return { site: true }; }
    // a friendly party loitering in a town shouldn't steal the click; hostiles near you should
    if (bp && bt && !(hostile(bp.faction, 'player') && pd + 6 < td)) return { town: bt };
    if (bp) return { party: bp };
    return bt ? { town: bt } : null;
  },

  /* ---------- terrain ---------- */
  hRaw(x, y) {
    if (typeof frozenAt === 'function' && frozenAt(x, y)) return -1.5; // ice sits on the water
    if (isSea(x, y)) return -16;
    const e = elevAt(x, y);
    let h = (e - 0.45) * 40;
    if (e > 0.62) h += (e - 0.62) * 230;
    if (e > 0.72) h += (e - 0.72) * 520;
    const m = moistAt(x, y);
    if (m > 0.6 && e < 0.5) h -= 3;
    return Math.min(95, Math.max(-2, h)) * 0.85;
  },
  heightAt(x, y) {
    const g = this.grid; if (!g) return 0;
    const fx = U.clamp(x / g.step, 0, g.nx - 1.001), fy = U.clamp(y / g.step, 0, g.ny - 1.001);
    const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
    const a = g.h[iy * g.nx + ix], b = g.h[iy * g.nx + ix + 1], c = g.h[(iy + 1) * g.nx + ix], d = g.h[(iy + 1) * g.nx + ix + 1];
    return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  },

  build() {
    if (!this.on || !G) return;
    // clean previous campaign, and free its GPU memory (each new game or load used to leak the old world)
    if (this.root) {
      this.scene.remove(this.root);
      this.root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        for (const m of [].concat(o.material || [])) { for (const k of ['map', 'alphaMap', 'emissiveMap']) if (m[k]) m[k].dispose(); m.dispose(); }
      });
    }
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.parties.clear(); this.labels.forEach(l => l.remove()); this.labels.clear();
    for (const T of this.towns) if (T && T.el) T.el.remove(); // town labels from the last world
    if (this.siteLabel) { this.siteLabel.remove(); this.siteLabel = null; }
    this.towns = [];
    const step = 6, nx = Math.round(WORLD_W / step) + 1, ny = Math.round(WORLD_H / step) + 1;
    const h = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = this.hRaw(i * step, j * step);
    this.grid = { step, nx, ny, h };
    const geo = new THREE.PlaneGeometry(WORLD_W, WORLD_H, nx - 1, ny - 1);
    geo.rotateX(-Math.PI / 2); geo.translate(WORLD_W / 2, 0, WORLD_H / 2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
    const COL = { sea: [0.18, 0.28, 0.33], plains: [0.49, 0.55, 0.31], forest: [0.27, 0.38, 0.2], hills: [0.55, 0.5, 0.33], swamp: [0.3, 0.36, 0.28], mountain: [0.45, 0.42, 0.39] };
    const nz = makeNoise(G.seed + 99);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), z = pos.getZ(k);
      const i = Math.round(x / step), j = Math.round(z / step);
      const y = h[U.clamp(j, 0, ny - 1) * nx + U.clamp(i, 0, nx - 1)];
      pos.setY(k, y);
      const t = terrainAt(x, z);
      let c = typeof frozenAt === 'function' && frozenAt(x, z) ? [0.8, 0.86, 0.9] : COL[t].slice();
      const n = (fbm(nz, x / 40, z / 40, 2) - 0.5) * 0.12;
      c = c.map(v => v + n);
      if (y > 70) { const s = U.clamp((y - 70) / 25, 0, 1); c = c.map((v, q) => U.lerp(v, [0.92, 0.9, 0.86][q], s)); }
      if (t === 'swamp' && fbm(nz, x / 18, z / 18, 2) > 0.55) c = [0.24, 0.34, 0.38];
      cols[k * 3] = c[0]; cols[k * 3 + 1] = c[1]; cols[k * 3 + 2] = c[2];
    }
    geo.setAttribute('tcol', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uFogNear: { value: 900 }, uFogFar: { value: 2600 } }, this.uni),
      vertexShader: `attribute vec3 tcol; varying vec3 vCol; varying vec3 vN; varying vec3 vW;
        void main(){ vCol=tcol; vN=normal; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uSnow; uniform float uDay; uniform vec3 uTint; uniform vec3 uLight; uniform vec2 uPlayer; uniform float uVision; uniform vec3 uFog; uniform float uFogNear; uniform float uFogFar;
        varying vec3 vCol; varying vec3 vN; varying vec3 vW;
        void main(){
          float d=max(dot(normalize(vN),uLight),0.0);
          float up=normalize(vN).y;
          vec3 base=mix(vCol,vec3(0.9,0.92,0.95),uSnow*smoothstep(0.55,0.85,up)*0.9);
          vec3 c=base*(0.42+0.7*d);
          c*=mix(vec3(0.36,0.4,0.58),uTint,uDay);
          float pd=distance(vW.xz,uPlayer);
          c*=mix(0.5,1.0,smoothstep(uVision+10.0,uVision-10.0,pd));
          c=mix(c,vec3(1.0,0.92,0.72),(1.0-smoothstep(0.0,2.2,abs(pd-uVision)))*0.35);
          c=mix(c,uFog,smoothstep(uFogNear,uFogFar,length(vW-cameraPosition)));
          gl_FragColor=vec4(c,1.0);
        }`,
    });
    this.terrain = new THREE.Mesh(geo, mat);
    this.root.add(this.terrain);
    // map edge skirt so the board reads as a tabletop
    const edge = new THREE.Mesh(new THREE.BoxGeometry(WORLD_W + 30, 30, WORLD_H + 30), M3.mat('#2a2117'));
    edge.position.set(WORLD_W / 2, -22, WORLD_H / 2); this.root.add(edge);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_W, WORLD_H, 1, 1), this.visionify(new THREE.MeshLambertMaterial({ color: '#2d5f7a', transparent: true, opacity: 0.88 })));
    water.rotation.x = -Math.PI / 2; water.position.set(WORLD_W / 2, -3, WORLD_H / 2); this.root.add(water);
    this.buildRoads();
    this.buildForests();
    for (const r of G.ruins || []) this.root.add(this.ruinModel(r.x, r.y, 1));
    if (G.keepSite && !G.keepSite.bought) { this.siteModel = this.ruinModel(G.keepSite.x, G.keepSite.y, 1.4, true); this.root.add(this.siteModel); this.siteLabel = document.createElement('div'); this.siteLabel.className = 'tl3 site'; this.siteLabel.textContent = 'Ruined watchtower · for sale'; this.labelBox.appendChild(this.siteLabel); }
    this.rain = this.buildRain(); this.scene.add(this.rain);
    for (const t of G.towns) this.towns[t.id] = this.buildTown(t);
    this.dest = new THREE.Mesh(new THREE.TorusGeometry(4, 0.8, 6, 20), M3.mat('#f2d68a', { basic: true }));
    this.dest.rotation.x = -Math.PI / 2; this.root.add(this.dest);
    this.player = this.buildPlayer();
    this.cam.x = G.player.x; this.cam.z = G.player.y;
    this.built = true;
    this.resize();
  },
  visionify(mat) {
    const uni = this.uni;
    mat.onBeforeCompile = sh => {
      sh.uniforms.uPlayer = uni.uPlayer; sh.uniforms.uVision = uni.uVision; sh.uniforms.uDay = uni.uDay; sh.uniforms.uTint = uni.uTint;
      sh.vertexShader = 'varying vec3 vVisW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vVisW = (modelMatrix * instanceMatrix * vec4(transformed,1.0)).xyz;
        #else
          vVisW = (modelMatrix * vec4(transformed,1.0)).xyz;
        #endif`);
      sh.fragmentShader = 'uniform vec2 uPlayer; uniform float uVision; uniform float uDay; uniform vec3 uTint; varying vec3 vVisW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gl_FragColor.rgb *= mix(vec3(0.4,0.44,0.6), uTint, uDay);
        gl_FragColor.rgb *= mix(0.5, 1.0, smoothstep(uVision+10.0, uVision-10.0, distance(vVisW.xz, uPlayer)));`);
    };
    return mat;
  },
  buildRoads() {
    if (this.roadGroup) this.root.remove(this.roadGroup);
    this.roadGroup = new THREE.Group(); this.root.add(this.roadGroup);
    const mat = this._roadMat || (this._roadMat = this.visionify(new THREE.MeshLambertMaterial({ color: '#b59a66', side: THREE.DoubleSide })));
    const segs = [];
    for (const path of G.roadPaths || []) for (let i = 0; i < path.length - 1; i++) segs.push([path[i], path[i + 1]]);
    for (const [A, B] of segs) {
      const L = U.dist(A, B), n = Math.max(2, Math.ceil(L / 6));
      const dx = (B.x - A.x) / L, dy = (B.y - A.y) / L, px = -dy * 3.2, py = dx * 3.2;
      const verts = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const x = A.x + (B.x - A.x) * i / n, y = A.y + (B.y - A.y) * i / n;
        for (const s of [-1, 1]) { const vx = x + px * s, vy = y + py * s; verts.push(vx, this.heightAt(vx, vy) + 0.6, vy); }
        if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.roadGroup.add(new THREE.Mesh(g, mat));
    }
  },
  buildForests() {
    const rng = mulberry32(G.seed + 5), trees = [], rocks = [];
    for (let y = 6; y < WORLD_H; y += 11) for (let x = 6; x < WORLD_W; x += 11) {
      const jx = x + (rng() - 0.5) * 9, jy = y + (rng() - 0.5) * 9, t = terrainAt(jx, jy);
      if (G.towns.some(tt => Math.hypot(tt.x - jx, tt.y - jy) < 26) || onRoad(jx, jy)) continue;
      if (Prefs.perf && rng() < 0.45) continue;
      if (t === 'forest' && rng() < 0.9) trees.push([jx, jy, 0.8 + rng() * 0.6, rng()]);
      else if (t === 'plains' && rng() < 0.04) trees.push([jx, jy, 0.7 + rng() * 0.4, rng()]);
      else if (t === 'swamp' && rng() < 0.18) trees.push([jx, jy, 0.6 + rng() * 0.3, 2]);
      else if ((t === 'mountain' && rng() < 0.25) || (t === 'hills' && rng() < 0.08)) rocks.push([jx, jy, 2 + rng() * 4]);
    }
    const foliage = new THREE.InstancedMesh(new THREE.ConeGeometry(4.2, 12, 6), this.visionify(new THREE.MeshLambertMaterial({ color: '#ffffff' })), trees.length);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.7, 1, 4, 5), this.visionify(new THREE.MeshLambertMaterial({ color: '#4a3220' })), trees.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color();
    trees.forEach(([x, y, s, v], i) => {
      const gy = this.heightAt(x, y);
      sc.set(s, s, s); p.set(x, gy + 2 * s + 6 * s, y); m.compose(p, q, sc); foliage.setMatrixAt(i, m);
      p.set(x, gy + 2 * s, y); m.compose(p, q, sc); trunks.setMatrixAt(i, m);
      col.set(v === 2 ? '#4f5e3a' : v < 0.5 ? '#2e4f25' : '#3c652d'); foliage.setColorAt(i, col);
    });
    this.root.add(foliage, trunks);
    const rk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), this.visionify(new THREE.MeshLambertMaterial({ color: '#7a736a' })), rocks.length);
    rocks.forEach(([x, y, s], i) => { sc.set(s, s * 0.8, s); p.set(x, this.heightAt(x, y) + s * 0.4, y); q.setFromEuler(new THREE.Euler(x, y, 0)); m.compose(p, q, sc); rk.setMatrixAt(i, m); });
    q.identity();
    this.root.add(rk);
  },

  buildTown(t) {
    const g = new THREE.Group(), gy = this.heightAt(t.x, t.y);
    g.position.set(t.x, gy, t.y);
    const V = m => this.visionify(m);
    const stone = V(new THREE.MeshLambertMaterial({ color: t.kind === 'fort' ? '#5a4a3a' : '#cfc3a8' }));
    const roofC = { mine: '#4d4a48', port: '#3f5f6f', fort: '#3b2f25' }[t.kind] || '#7b3f2a';
    const roof = V(new THREE.MeshLambertMaterial({ color: roofC }));
    const add = (geo, mat, x, y, z, ry) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (ry) o.rotation.y = ry; g.add(o); return o; };
    const house = (x, z, s, ry) => { add(new THREE.BoxGeometry(6 * s, 5 * s, 5 * s), stone, x, 2.5 * s, z, ry); const r = add(new THREE.ConeGeometry(5 * s, 4 * s, 4), roof, x, 7 * s, z, (ry || 0) + Math.PI / 4); return r; };
    let top = 12;
    if (t.kind === 'keep') {
      const K = t.keep || {};
      add(new THREE.CylinderGeometry(5, 6, 20, 8), stone, 0, 10, 0); add(new THREE.ConeGeometry(6.5, 7, 8), roof, 0, 23.5, 0);
      if (K.walls) { for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(new THREE.BoxGeometry(10, 8, 2), stone, Math.cos(a) * 15, 4, Math.sin(a) * 15, -a + Math.PI / 2); add(new THREE.CylinderGeometry(2.4, 2.6, 11, 6), stone, Math.cos(a + 0.39) * 16, 5.5, Math.sin(a + 0.39) * 16); } }
      if (K.barracks) house(-9, 6, 1.2, 0.3);
      if (K.smithy) { house(8, 7, 0.9, -0.4); add(new THREE.CylinderGeometry(0.9, 1, 9, 6), stone, 10, 6, 9); }
      if (K.yard) { const fence = V(new THREE.MeshLambertMaterial({ color: '#6d4c2c' })); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.3, 0.3, 2.5, 4), fence, -6 + i * 2.4, 1.25, -11); }
      top = 30;
    } else if (t.kind === 'city') {
      for (const [x, z] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { add(new THREE.CylinderGeometry(3, 3.4, 12, 8), stone, x, 6, z); add(new THREE.ConeGeometry(3.8, 5, 8), roof, x, 14.5, z); }
      for (const [x, z, w, d] of [[0, -11, 22, 2], [0, 11, 22, 2], [-11, 0, 2, 22], [11, 0, 2, 22]]) add(new THREE.BoxGeometry(w, 7, d), stone, x, 3.5, z);
      add(new THREE.BoxGeometry(9, 16, 9), stone, 0, 8, 0); add(new THREE.ConeGeometry(7, 7, 4), roof, 0, 19.5, 0, Math.PI / 4);
      house(-5, 5, 0.6); house(5, -5, 0.6, 0.6); top = 25;
    } else if (t.kind === 'fort') {
      const wood = V(new THREE.MeshLambertMaterial({ color: '#4a3a2a' }));
      for (let i = 0; i < 22; i++) { const a = i / 22 * Math.PI * 2; add(new THREE.CylinderGeometry(0.9, 0.9, 8, 5), wood, Math.cos(a) * 15, 4, Math.sin(a) * 15); add(new THREE.ConeGeometry(0.9, 2, 5), wood, Math.cos(a) * 15, 9, Math.sin(a) * 15); }
      add(new THREE.BoxGeometry(14, 7, 7), wood, 0, 3.5, 0); add(new THREE.ConeGeometry(8.5, 6, 4), roof, 0, 10, 0, Math.PI / 4);
      add(new THREE.CylinderGeometry(2.5, 3, 16, 6), wood, 9, 8, -7); top = 20;
    } else {
      const n = 3 + (t.id % 3);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + t.id; house(Math.cos(a) * 9, Math.sin(a) * 9, 0.85 + (i % 2) * 0.2, a); }
      if (t.kind === 'mine') { add(new THREE.SphereGeometry(7, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), V(new THREE.MeshLambertMaterial({ color: '#6a625a' })), 0, 0, -14); add(new THREE.BoxGeometry(3, 4, 1), V(new THREE.MeshLambertMaterial({ color: '#111' })), 0, 2, -7.5); }
      if (t.kind === 'lumber') { const wood = V(new THREE.MeshLambertMaterial({ color: '#7a5530' })); for (let i = 0; i < 4; i++) { const l = add(new THREE.CylinderGeometry(0.9, 0.9, 9, 6), wood, -14, 1 + (i % 2) * 1.6, -2 + i * 1.8); l.rotation.x = Math.PI / 2; } }
      if (t.kind === 'port') { add(new THREE.CylinderGeometry(0.4, 0.4, 16, 5), V(new THREE.MeshLambertMaterial({ color: '#5b4632' })), 15, 8, 6); const sail = add(new THREE.PlaneGeometry(7, 9), V(new THREE.MeshLambertMaterial({ color: '#e8e2d6', side: THREE.DoubleSide })), 18, 10, 6); sail.rotation.y = Math.PI / 2; }
      add(new THREE.CylinderGeometry(1.5, 1.5, 3, 8), stone, 0, 1.5, 0);
    }
    // outskirts that grow with prosperity, or ruins when the town decays
    const stg = t.kind === 'keep' ? 0 : townStage(t);
    for (let i = 0; i < Math.max(0, stg) * 3; i++) { const a = i * 2.1 + t.id * 0.7, r = 24 + (i % 3) * 5; house(Math.cos(a) * r, Math.sin(a) * r, 0.65 + (i % 2) * 0.15, a); }
    if (stg < 0) { const rub = V(new THREE.MeshLambertMaterial({ color: '#5e574e' })); for (let i = 0; i < 6; i++) { const a = i * 1.1 + t.id; add(new THREE.BoxGeometry(4, 1.2 + (i % 3), 1.2), rub, Math.cos(a) * 12, 0.8, Math.sin(a) * 12, a); } }
    const lights = new THREE.Group(); g.add(lights);
    const lm = M3.mat('#ffcf6a', { basic: true });
    for (let i = 0; i < (t.kind === 'city' ? 9 : 5); i++) { const a = i * 2.3 + t.id, r = 4 + (i % 3) * 3.5; const lt = new THREE.Mesh(M3.box(1.1, 1.1, 1.1), lm); lt.position.set(Math.cos(a) * r, 2.5 + (i % 2) * 2, Math.sin(a) * r); lights.add(lt); }
    const ban = M3.banner(FACTIONS[t.owner].color, false, 10);
    ban.position.set(0, top - 6, 0); ban.scale.setScalar(1.6); g.add(ban);
    const fire = new THREE.Group(); g.add(fire);
    for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(M3.cone(2.2, 6, 5), M3.mat(i % 2 ? '#f2a03a' : '#e0553a', { basic: true })); f.position.set(Math.cos(i * 1.3) * 10, 3, Math.sin(i * 1.3) * 10); fire.add(f); }
    const smoke = new THREE.Group(); g.add(smoke);
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(M3.sph(3, 6), M3.mat('#4a4540', { basic: true, opacity: 0.5 })); smoke.add(sp); }
    this.root.add(g);
    const el = document.createElement('div'); el.className = 'tl3'; el.textContent = t.name; this.labelBox.appendChild(el);
    return { g, ban, owner: t.owner, fire, smoke, el, top: top + 8, lights, stage: stg };
  },

  onTownAdded(t) {
    const old = this.towns[t.id];
    if (old) { this.root.remove(old.g); old.el.remove(); }
    this.towns[t.id] = this.buildTown(t);
    this.buildRoads();
    if (this.siteModel && G.keepSite.bought) { this.root.remove(this.siteModel); this.siteModel = null; if (this.siteLabel) { this.siteLabel.remove(); this.siteLabel = null; } }
  },
  ruinModel(x, y, s, tower) {
    const g = new THREE.Group(); g.position.set(x, this.heightAt(x, y), y);
    const mat = this.visionify(new THREE.MeshLambertMaterial({ color: '#8f877a' }));
    const rng = mulberry32((x * 13 + y * 7) | 0);
    if (tower) { const tw = new THREE.Mesh(new THREE.CylinderGeometry(4, 5, 13, 8, 1, true), mat); tw.position.y = 6.5; g.add(tw); }
    for (let i = 0; i < 7; i++) { const a = rng() * 6.28, r = 4 + rng() * 9; const b = new THREE.Mesh(new THREE.BoxGeometry(2 + rng() * 3, 2 + rng() * 7, 2), mat); b.position.set(Math.cos(a) * r, 1.5, Math.sin(a) * r); b.rotation.y = rng() * 3; g.add(b); }
    g.scale.setScalar(s);
    return g;
  },
  siegeModel() {
    const g = new THREE.Group(), wood = M3.mat('#5b3e24'), dark = M3.mat('#3a2a1c');
    const tower = new THREE.Group(); g.add(tower);
    tower.add(M3.mesh(M3.box(5, 14, 5), wood, 0, 7, 0, false)); tower.add(M3.mesh(M3.box(5.6, 1, 5.6), dark, 0, 14.5, 0, false));
    for (const [x, z] of [[2.4, 2.4], [-2.4, 2.4], [2.4, -2.4], [-2.4, -2.4]]) { const w = M3.mesh(M3.cyl(1.2, 1.2, 0.6, 8), dark, x, 1.2, z, false); w.rotation.x = Math.PI / 2; tower.add(w); }
    tower.position.set(0, 0, 9);
    const cat = new THREE.Group(); cat.position.set(6, 0, -6); g.add(cat);
    cat.add(M3.mesh(M3.box(6, 2, 4), wood, 0, 1.5, 0, false));
    const arm = new THREE.Group(); arm.position.set(0, 3, 0); cat.add(arm);
    arm.add(M3.mesh(M3.box(0.8, 9, 0.8), dark, 0, 4, 0, false));
    g.userData.arm = arm;
    const rock = M3.mesh(M3.sph(1.2, 6), M3.mat('#6a625a'), 0, 0, 0, false); g.add(rock); g.userData.rock = rock;
    return g;
  },
  buildRain() {
    const N = Prefs.perf ? 500 : 1400, pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 900, y = Math.random() * 400, z = (Math.random() - 0.5) * 700; pos.set([x, y, z, x - 2, y - 14, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#9fb4c8', transparent: true, opacity: 0.45 }));
    l.visible = false; l.frustumCulled = false;
    return l;
  },
  buildPlayer() {
    const g = new THREE.Group();
    const ban = M3.banner(PLAYER_COLOR, false, 2.2); ban.position.set(-0.4, 0, 0); g.add(ban);
    g.userData.ban = ban; g.userData.figs = [];
    const boat = new THREE.Group(); boat.add(M3.mesh(M3.box(2.4, 0.5, 1), M3.mat('#6d4c2c'), 0, 0.05, 0)); boat.add(M3.mesh(M3.box(0.5, 0.45, 0.8), M3.mat('#5a3d22'), 1.3, 0.1, 0)); boat.add(M3.mesh(M3.cyl(0.05, 0.06, 2.6, 5), M3.mat('#4a3220'), 0.2, 1.3, 0)); const sl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.3), M3.mat('#e8e2d6', { double: true })); sl.position.set(0.2, 1.6, 0); sl.rotation.y = Math.PI / 2; boat.add(sl); boat.visible = false; g.add(boat); g.userData.boat = boat;
    this.root.add(g);
    this.refreshPlayerFigures(g);
    return g;
  },
  refreshPlayerFigures(g) {
    g = g || this.player;
    for (const f of g.userData.figs) g.remove(f);
    g.userData.figs = [];
    const ms = alive().slice(0, 3);
    ms.forEach((m, i) => { const f = M3.figure(mercDoll(m)); f.position.set(-i * 0.55, 0, (i % 2 ? 0.35 : -0.35) * (i ? 1 : 0)); g.add(f); g.userData.figs.push(f); });
    g.scale.setScalar(10);
    g.userData.key = ms.map(m => m.id + (m.weapon && m.weapon.base) + (m.armor && m.armor.base) + (m.helmet && m.helmet.base) + (m.shield && m.shield.base)).join('|');
  },

  partyModel(p) {
    const g = new THREE.Group();
    const col = FACTIONS[p.faction].color;
    if (p.beachhead) {
      const wood = M3.mat('#4a3420');
      for (let a = 0; a < 6.28; a += 0.45) { const st = M3.mesh(M3.cyl(0.12, 0.14, 1.4, 5), wood, Math.cos(a) * 2.2, 0.7, Math.sin(a) * 2.2, false); g.add(st); }
      g.add(M3.mesh(M3.cone(0.9, 1.3, 4), M3.mat('#8a7a5a'), -0.4, 0.65, 0.2, false));
      const hull = M3.mesh(M3.box(3, 0.6, 1), M3.mat('#5b3e24'), 0.8, 0.3, -1.6, false); hull.rotation.z = 0.12; g.add(hull);
      g.scale.setScalar(5);
    } else if (p.kind === 'ship' || p.fleet) {
      const hull = new THREE.Group(); g.add(hull);
      hull.add(M3.mesh(M3.box(2.6, 0.7, 1), M3.mat('#5b3e24'), 0, 0.35, 0, false));
      const bow = M3.mesh(M3.cone(0.5, 0.9, 4), M3.mat('#5b3e24'), 1.6, 0.35, 0, false); bow.rotation.z = -Math.PI / 2; hull.add(bow);
      hull.add(M3.mesh(M3.cyl(0.06, 0.06, 2.6, 5), M3.mat('#3a2a1c'), 0, 1.9, 0, false));
      const sail = M3.mesh(M3.box(0.06, 1.6, 1.6), M3.mat(col), 0.05, 2, 0, false); hull.add(sail);
      g.scale.setScalar(6);
    } else if (p.kind === 'pit') {
      g.add(M3.mesh(M3.cyl(1.6, 1.2, 0.3, 10), M3.mat('#2a2a20'), 0, 0.1, 0, false));
      const glow = M3.mesh(M3.cyl(1.1, 1.1, 0.32, 10), M3.mat('#8fd06a', { basic: true, opacity: 0.6 }), 0, 0.15, 0, false); g.add(glow); g.userData.fire = glow;
      for (let i = 0; i < 4; i++) g.add(M3.mesh(M3.box(0.15, 1.2, 0.15), M3.mat('#3a3a30'), Math.cos(i * 1.6) * 1.8, 0.6, Math.sin(i * 1.6) * 1.8, false));
      g.scale.setScalar(6);
    } else if (p.kind === 'garrison') {
      g.visible = false;
    } else if (p.kind === 'camp') {
      for (const [x, z, s] of [[0, 0, 1], [1.4, 0.8, 0.8], [-1.2, 1, 0.7]]) { const t = M3.mesh(M3.cone(0.8 * s, 1.2 * s, 4), M3.mat('#7a6448'), x, 0.6 * s, z, false); t.rotation.y = Math.PI / 4; g.add(t); }
      const f = M3.mesh(M3.cone(0.3, 0.6, 5), M3.mat('#f2a03a', { basic: true }), 0.4, 0.3, -1.2, false); g.add(f); g.userData.fire = f;
      if (p.rivalId) { const b = M3.banner('#1d1712', true, 2.2); b.position.set(-0.6, 0, -0.6); g.add(b); g.userData.ban = b; }
      g.scale.setScalar(5);
    } else if (p.kind === 'den') {
      g.add(M3.mesh(M3.sph(1.3, 8, Math.PI / 2), M3.mat('#5a5248'), 0, 0, 0, false));
      g.add(M3.mesh(M3.box(0.2, 0.7, 0.9), M3.mat('#120f0c'), 1.2, 0.35, 0, false));
      g.scale.setScalar(5);
    } else if (p.kind === 'caravan') {
      const w = new THREE.Group(); g.add(w);
      w.add(M3.mesh(M3.box(1.4, 0.5, 0.7), M3.mat('#6d4c2c'), 0, 0.55, 0, false));
      const cover = M3.mesh(M3.geo('cover', () => new THREE.CylinderGeometry(0.42, 0.42, 1.3, 8, 1, false, 0, Math.PI)), M3.mat('#e8dcc0'), 0, 0.8, 0, false); cover.rotation.z = Math.PI / 2; cover.rotation.y = Math.PI / 2; cover.rotation.x = -Math.PI / 2; w.add(cover);
      for (const [x, z] of [[0.45, 0.38], [-0.45, 0.38], [0.45, -0.38], [-0.45, -0.38]]) { const wh = M3.mesh(M3.cyl(0.25, 0.25, 0.08, 10), M3.mat('#2a211a'), x, 0.25, z, false); wh.rotation.x = Math.PI / 2; w.add(wh); }
      const b = M3.banner(col, false, 1.6); b.position.set(-0.6, 0.6, 0); g.add(b); g.userData.ban = b;
      g.scale.setScalar(6);
    } else if (p.kind === 'wolves') {
      for (const [x, z] of [[0, 0], [-0.7, 0.5], [-0.6, -0.5]]) { const f = M3.figure({ kind: 'wolf', skin: '#6d6a66' }); f.position.set(x, 0, z); g.add(f); }
      g.scale.setScalar(8);
    } else {
      const key = p.faction === 'bandits' ? 'bandit_raider' : FACTIONS[p.faction].troops[0][0];
      const T = TROOPS[key];
      const doll = Object.assign(newLook(T.kind, T.look), { weapon: T.weapon[0], armor: T.armor[0], helmet: T.helmet[0], shield: T.shield[0] });
      const n = Prefs.perf ? 1 : p.kind === 'warband' ? 3 : 2;
      for (let i = 0; i < n; i++) { const f = M3.figure(doll); f.position.set(-i * 0.55, 0, (i % 2 ? 0.35 : -0.35) * (i ? 1 : 0)); g.add(f); }
      const b = M3.banner(col, !!p.rivalId, p.kind === 'warband' ? 2.6 : 2); b.position.set(0.35, 0, 0); g.add(b); g.userData.ban = b;
      g.scale.setScalar(p.kind === 'warband' ? 8.5 : 7.5);
    }
    const mark = new THREE.Mesh(this._ringG || (this._ringG = new THREE.TorusGeometry(1.6, 0.12, 6, 24)), M3.mat('#f2c94c', { basic: true }));
    mark.rotation.x = -Math.PI / 2; mark.position.y = 0.1; g.add(mark); g.userData.mark = mark;
    const chase = new THREE.Mesh(this._ringG2 || (this._ringG2 = new THREE.TorusGeometry(1.3, 0.08, 6, 24)), M3.mat('#e0463a', { basic: true }));
    chase.rotation.x = -Math.PI / 2; chase.position.y = 0.12; g.add(chase); g.userData.chase = chase;
    this.root.add(g);
    return { g, lx: p.x, ly: p.y, yaw: 0 };
  },

  /* ---------- frame ---------- */
  render() {
    if (!this.on || !this.built) return;
    const now = performance.now(), t = now / 1000;
    const P = G.player;
    this.uni.uPlayer.value.set(P.x, P.y);
    this.uni.uVision.value = visionRange();
    // daylight: sun and sky follow the clock, dawn and dusk run warm
    const day = daylight(G.hour + (G.running ? 0 : 0)), dusk = day > 0 && day < 1 ? 1 - Math.abs(day - 0.5) * 2 : 0;
    this._day = this._day == null ? day : this._day + (day - this._day) * 0.05;
    const D = this._day;
    this.uni.uDay.value = D; this.uni.uSnow.value += (snowLevel() - this.uni.uSnow.value) * 0.05;
    this.uni.uTint.value.setRGB(1, 1 - dusk * 0.12, 1 - dusk * 0.28);
    this.hemi.intensity = 0.25 + 0.5 * D; this.sun.intensity = 0.12 + 0.65 * D;
    const wx = G.weather ? G.weather.t : 'clear';
    const sky = new THREE.Color('#0e1220').lerp(new THREE.Color(wx === 'fog' ? '#3a3c3a' : '#1a1510'), D);
    this.scene.background = sky; this.uni.uFog.value.copy(wx === 'fog' ? new THREE.Color('#5a5c58').multiplyScalar(0.4 + 0.6 * D) : sky);
    const cd = this.dist(); this.terrain.material.uniforms.uFogNear.value = wx === 'fog' ? 150 : cd * 1.1; this.terrain.material.uniforms.uFogFar.value = wx === 'fog' ? 620 : cd * 2.6;
    this.rain.visible = wx === 'rain' && Wx.kind() === 'rain';
    Wx3.update(this, t);
    if (this.rain.visible) { this.rain.position.set(this.cam.x, this.heightAt(this.cam.x, this.cam.z) - ((t * 260) % 140), this.cam.z); }
    if (this.cam.follow) { this.cam.x += (P.x - this.cam.x) * 0.1; this.cam.z += (P.y - this.cam.z) * 0.1; }
    this.cam.yaw += (this.cam.tyaw - this.cam.yaw) * 0.12;
    const d = this.dist(), gy = this.heightAt(this.cam.x, this.cam.z);
    const pitch = U.lerp(1.2, 0.78, U.clamp((this.cam.zoom - 0.6) / 5.4, 0, 1));
    this.camera.position.set(this.cam.x + Math.sin(this.cam.yaw) * Math.cos(pitch) * d, gy + Math.sin(pitch) * d, this.cam.z + Math.cos(this.cam.yaw) * Math.cos(pitch) * d);
    this.camera.lookAt(this.cam.x, gy, this.cam.z);
    // player
    const pg = this.player;
    if (pg.userData.boat) pg.userData.boat.visible = !!G.voyage;
    const key = alive().slice(0, 3).map(m => m.id + (m.weapon && m.weapon.base) + (m.armor && m.armor.base) + (m.helmet && m.helmet.base) + (m.shield && m.shield.base)).join('|');
    if (key !== pg.userData.key) this.refreshPlayerFigures(pg);
    const moving = G.running && P.tx != null;
    if (this._ppx != null && (Math.abs(P.x - this._ppx) > 0.01 || Math.abs(P.y - this._ppy) > 0.01)) this._pyaw = Math.atan2(P.y - this._ppy, P.x - this._ppx);
    this._ppx = P.x; this._ppy = P.y;
    pg.position.set(P.x, this.heightAt(P.x, P.y), P.y);
    pg.rotation.y = -(this._pyaw || 0);
    pg.userData.figs.forEach((f, i) => { const b = f.userData.body; if (b) b.position.y = moving ? Math.abs(Math.sin(t * 9 + i)) * 0.05 : 0; });
    M3.waveFlag(pg.userData.ban.userData.flag, t, 0);
    this.dest.visible = P.tx != null;
    if (P.tx != null) { this.dest.position.set(P.tx, this.heightAt(P.tx, P.ty) + 1.5, P.ty); this.dest.scale.setScalar(1 + Math.sin(t * 4) * 0.1); }
    // towns
    for (const tw of G.towns) {
      let o = this.towns[tw.id]; if (!o) continue;
      if (tw.kind !== 'keep' && o.stage !== townStage(tw)) { this.root.remove(o.g); o.el.remove(); o = this.towns[tw.id] = this.buildTown(tw); }
      if (o.owner !== tw.owner) { o.ban.userData.flag.material = Banner.flagMat(FACTIONS[tw.owner].color); o.owner = tw.owner; }
      M3.waveFlag(o.ban.userData.flag, t, tw.id);
      o.fire.visible = !!tw.siege;
      if (tw.siege) o.fire.children.forEach((f, i) => { f.scale.y = 0.7 + Math.abs(Math.sin(t * 8 + i)) * 0.6; });
      o.smoke.visible = tw.raidedUntil > G.day || !!tw.siege;
      if (o.smoke.visible) o.smoke.children.forEach((s, i) => { const ph = (t * 0.35 + i / 4) % 1; s.position.set(-4 + i * 3, 8 + ph * 30, 2); s.scale.setScalar(0.6 + ph * 1.6); s.material.opacity = 0.5 * (1 - ph); });
      const s = this.project(tw.x, this.heightAt(tw.x, tw.y) + o.top, tw.y);
      o.el.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`;
      o.el.style.display = s.vis ? '' : 'none';
      o.el.classList.toggle('besieged', !!tw.siege);
      o.el.style.setProperty('--c', FACTIONS[tw.owner].color);
      o.el.classList.toggle('plague', !!tw.plague);
      if (o.lights) o.lights.visible = D < 0.45 && o.stage >= 0;
      // siege engines batter besieged towns
      if (tw.siege) {
        if (!o.siegeG) { o.siegeG = this.siegeModel(); this.root.add(o.siegeG); }
        const b = partyById(tw.siege.by);
        const ang = b ? Math.atan2(b.y - tw.y, b.x - tw.x) : 0, sx = tw.x + Math.cos(ang) * 32, sz = tw.y + Math.sin(ang) * 32;
        o.siegeG.position.set(sx, this.heightAt(sx, sz), sz); o.siegeG.rotation.y = -ang + Math.PI / 2;
        o.siegeG.visible = OW.visible(tw) || U.dist(tw, P) < visionRange() + 40;
        const ph = (t * 0.5 + tw.id * 0.3) % 1;
        o.siegeG.userData.arm.rotation.x = ph < 0.15 ? -1.2 + ph / 0.15 * 2.4 : 1.2 - Math.min(1, (ph - 0.15) / 0.85) * 2.4;
        const rock = o.siegeG.userData.rock;
        if (ph >= 0.15 && ph < 0.55) { const k = (ph - 0.15) / 0.4; rock.visible = true; rock.position.set(6, 10 + Math.sin(k * Math.PI) * 22, -6 - k * 30); } else rock.visible = false;
      } else if (o.siegeG) { this.root.remove(o.siegeG); o.siegeG = null; }
    }
    // parties
    const targets = contractTargets(), seen = new Set();
    for (const p of G.parties) {
      seen.add(p.id);
      let e = this.parties.get(p.id);
      if (e && e.fleet !== !!p.fleet) { this.root.remove(e.g); e = null; }
      if (!e) { e = this.partyModel(p); e.fleet = !!p.fleet; this.parties.set(p.id, e); }
      const vis = OW.visible(p);
      e.g.visible = vis;
      if (!vis) continue;
      if (Math.abs(p.x - e.lx) + Math.abs(p.y - e.ly) > 0.05) { e.yaw = Math.atan2(p.y - e.ly, p.x - e.lx); e.moving = now; }
      e.lx = p.x; e.ly = p.y;
      e.g.position.set(p.x, p.kind === 'ship' || p.fleet ? Math.max(-3, this.heightAt(p.x, p.y)) + Math.sin(t * 2 + p.id) * 0.3 : this.heightAt(p.x, p.y), p.y);
      if (p.speed || p.fleet) e.g.rotation.y = -e.yaw;
      e.g.userData.mark.visible = targets.has(p.id); e.g.userData.mark.rotation.z = t;
      e.g.userData.chase.visible = !!p.chasing;
      if (e.g.userData.ban && (!Prefs.perf || U.dist(p, P) < 120)) M3.waveFlag(e.g.userData.ban.userData.flag, t, p.id);
      if (e.g.userData.fire) e.g.userData.fire.scale.y = 0.8 + Math.abs(Math.sin(t * 9)) * 0.5;
      const walking = now - (e.moving || 0) < 400;
      e.g.children.forEach((c, i) => { if (c.userData.body) c.userData.body.position.y = walking ? Math.abs(Math.sin(t * 9 + i)) * 0.05 : 0; });
    }
    for (const [id, e] of this.parties) if (!seen.has(id)) { this.root.remove(e.g); this.parties.delete(id); }
    if (this.siteLabel && G.keepSite) { const s = this.project(G.keepSite.x, this.heightAt(G.keepSite.x, G.keepSite.y) + 26, G.keepSite.y); this.siteLabel.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`; this.siteLabel.style.display = s.vis ? '' : 'none'; }
    this.r.render(this.scene, this.camera);
  },
};
