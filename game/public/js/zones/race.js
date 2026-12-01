// The Emberhold race track: a procedural loop through meadows beyond the walls, with a dirt ribbon, fences,
// twelve numbered gates (the next one glows), grandstands at the start line and a leaderboard post.
import * as THREE from 'three';
import { G } from '../state.js';
import { makeSky, buildPortal, textures, mtx, makeSun, followSun, envFromSky, Batcher } from './common.js';
import { TRACK, TRACK_N, TRACK_W, CHECKPOINTS, RACE_START } from '../../shared/pets.js';
import { fbm } from '../../shared/rng.js';

export class RaceZone {
  constructor(renderer) {
    this.type = 'race'; this.name = 'Emberhold Race Track'; this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.spawn = { x: RACE_START.x - 6, z: RACE_START.z + 4 }; this.spawnYaw = RACE_START.yaw + Math.PI;
    this.bloom = { strength: 0.45, radius: 0.5, threshold: 0.85 }; this.exposure = 1.1;
    this.build();
  }
  groundHeight(x, z) { return (fbm(x * 0.02 + 5, z * 0.02, 2) - 0.5) * 0.6; }
  collide(pos) { const d = Math.hypot(pos.x, pos.z); if (d > 98) { pos.x *= 98 / d; pos.z *= 98 / d; } return pos; }
  build() {
    const s = this.scene, gh = (x, z) => this.groundHeight(x, z);
    s.fog = new THREE.FogExp2('#c8d8e0', 0.006);
    this.sky = makeSky({ top: '#3a7ad6', horizon: '#d8e8f4', bottom: '#8aa0b0', sunDir: [0.4, 0.6, -0.4], sunColor: '#fff0c8', sunSize: 0.9993 }); s.add(this.sky);
    const env = envFromSky(this.renderer, this.sky); if (env) { s.environment = env; s.environmentIntensity = 0.5; }
    s.add(new THREE.HemisphereLight('#dde8ff', '#4a5a30', 1.1));
    this.sun = makeSun('#fff4e0', 2.6, 40); s.add(this.sun, this.sun.target);
    // meadow
    const geo = new THREE.PlaneGeometry(240, 240, 80, 80); geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, gh(P.getX(i), P.getZ(i)) - 0.05);
    geo.computeVertexNormals();
    const meadow = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#5d8a3a', roughness: 1 })); meadow.receiveShadow = true; s.add(meadow);
    // dirt ribbon along the loop
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= TRACK_N; i++) {
      const a = TRACK[i % TRACK_N], b = TRACK[(i + 1) % TRACK_N], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      for (const sd of [-1, 1]) { const x = a.x + nx * sd * TRACK_W / 2, z = a.z + nz * sd * TRACK_W / 2; pos.push(x, gh(x, z) + 0.04, z); uv.push(sd < 0 ? 0 : 1, i * 0.6); }
      if (i < TRACK_N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); rg.setIndex(idx); rg.computeVertexNormals();
    const dirtTex = textures.flagstone.clone(); dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping; dirtTex.repeat.set(1, 0.5); dirtTex.needsUpdate = true;
    const road = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#a8835a', map: dirtTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 })); road.receiveShadow = true; s.add(road);
    // fences along both edges
    const wood = new THREE.MeshStandardMaterial({ color: '#e8e0d0', roughness: 0.8 }), B = new Batcher();
    for (let i = 0; i < TRACK_N; i++) {
      const a = TRACK[i], b = TRACK[(i + 1) % TRACK_N], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, ang = Math.atan2(dx, dz);
      for (const sd of [-1, 1]) {
        const x = a.x + nx * sd * (TRACK_W / 2 + 0.8), z = a.z + nz * sd * (TRACK_W / 2 + 0.8), y = gh(x, z);
        B.add(new THREE.BoxGeometry(0.16, 1.1, 0.16), wood, mtx(x, y + 0.55, z));
        B.add(new THREE.BoxGeometry(0.08, 0.12, l), wood, mtx(x + dx / 2, y + 0.9, z + dz / 2, ang));
      }
    }
    // grandstands by the start line
    const st = RACE_START, sideX = Math.cos(st.yaw), sideZ = -Math.sin(st.yaw), stone = new THREE.MeshStandardMaterial({ color: '#8a8070', roughness: 0.95 }), cloth = ['#c8302a', '#e8a33d', '#3a6ab8'];
    for (let k = 0; k < 4; k++) { const d = TRACK_W / 2 + 4 + k * 1.2, x = st.x + sideX * d, z = st.z + sideZ * d; B.add(new THREE.BoxGeometry(14, 0.6 + k * 0.7, 1.2), stone, mtx(x, gh(x, z) + (0.3 + k * 0.35), z, st.yaw + Math.PI / 2)); }
    for (let k = 0; k < 5; k++) { const d = TRACK_W / 2 + 8.5, off = -6 + k * 3, x = st.x + sideX * d + Math.sin(st.yaw) * off, z = st.z + sideZ * d + Math.cos(st.yaw) * off; B.add(new THREE.ConeGeometry(1.6, 1.6, 4), new THREE.MeshStandardMaterial({ color: cloth[k % 3] }), mtx(x, gh(x, z) + 4.6, z, Math.PI / 4)); B.add(new THREE.CylinderGeometry(0.08, 0.08, 4), wood, mtx(x, gh(x, z) + 2, z)); }
    B.build(s);
    // gates: twin posts + a banner, numbered; gate 0 is the start/finish line
    this.gates = CHECKPOINTS.map((cp, i) => {
      const j = i * (TRACK_N / 12), b = TRACK[(j + 1) % TRACK_N], ang = Math.atan2(b.x - cp.x, b.z - cp.z), g = new THREE.Group();
      g.position.set(cp.x, gh(cp.x, cp.z), cp.z); g.rotation.y = ang;
      const postM = new THREE.MeshStandardMaterial({ color: i ? '#4a3a2a' : '#e8e0d0' });
      for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 5, 8), postM); p.position.set(sd * (TRACK_W / 2 + 0.3), 2.5, 0); p.castShadow = true; g.add(p); }
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
      if (i === 0) { for (let k = 0; k < 16; k++) for (let r = 0; r < 4; r++) { x.fillStyle = (k + r) % 2 ? '#111' : '#fff'; x.fillRect(k * 16, r * 16, 16, 16); } }
      else { x.fillStyle = '#7a1c1c'; x.fillRect(0, 0, 256, 64); x.fillStyle = '#ffd98a'; x.font = '800 44px Cinzel, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i), 128, 34); }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, emissive: '#ffb347', emissiveIntensity: 0 });
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W + 0.6, 1.4), mat); ban.position.y = 4.4; g.add(ban);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(TRACK_W / 2, 0.12, 6, 40, Math.PI), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd34d').multiplyScalar(2.5), transparent: true, opacity: 0 })); ring.position.y = 0.2; g.add(ring);
      s.add(g);
      return { g, mat, ring };
    });
    // scenery: hills of trees beyond the fences
    const trunk = new THREE.MeshStandardMaterial({ color: '#5a3a24' }), leaf = new THREE.MeshStandardMaterial({ color: '#3a6a2a', roughness: 0.9 }), TB = new Batcher();
    for (let i = 0; i < 160; i++) {
      const a = Math.random() * 6.28, r = 20 + Math.random() * 95, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (TRACK.some((p) => Math.hypot(p.x - x, p.z - z) < TRACK_W + 4)) continue;
      const y = gh(x, z), h = 2 + Math.random() * 3; TB.add(new THREE.CylinderGeometry(0.15, 0.25, h, 6), trunk, mtx(x, y + h / 2, z)); TB.add(new THREE.ConeGeometry(1.4 + Math.random(), 3.5, 7), leaf, mtx(x, y + h + 1.2, z));
    }
    TB.build(s);
    // return portal + leaderboard post + start marker
    const px = this.spawn.x - 4, pz = this.spawn.z + 4;
    this.portal = buildPortal('#ffb347', '#ff5a1a'); this.portal.position.set(px, gh(px, pz), pz); this.portal.scale.setScalar(0.7); s.add(this.portal);
    const bx = this.spawn.x + 3, bz = this.spawn.z + 3, post = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 0.2), new THREE.MeshStandardMaterial({ color: '#6a4a2a' })); post.position.set(bx, gh(bx, bz) + 1.6, bz); post.rotation.y = this.spawnYaw; s.add(post);
    this.interactables = [
      { x: px, z: pz, r: 3, mark: 'EMBERHOLD', label: () => 'Return to Emberhold', action: () => G.actions.travel('town') },
      { x: bx, z: bz, r: 2.6, mark: 'LEADERBOARD', label: () => 'Read the racing leaderboard', action: () => G.ui.openPanel('raceBoardP') },
      { x: RACE_START.x, z: RACE_START.z, r: 5, mark: 'START', label: () => (G.race ? null : 'Start a race (2 laps, mounted)'), action: () => G.net.send({ t: 'raceStart' }) },
    ];
    // minimap
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#4d7a32'; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = '#c8a070'; x.lineWidth = TRACK_W * 256 / 200; x.lineJoin = 'round'; x.beginPath(); TRACK.forEach((p, i) => { const u = (p.x + 100) * 256 / 200, v = (p.z + 100) * 256 / 200; if (i) x.lineTo(u, v); else x.moveTo(u, v); }); x.closePath(); x.stroke();
    this.map = { canvas: c, worldSize: 200, center: { x: 0, z: 0 }, view: 60 };
    this.mapIcons = [{ x: px, z: pz, color: '#ffb347', icon: 'portal' }, ...CHECKPOINTS.map((cp, i) => ({ x: cp.x, z: cp.z, color: '#ffd34d', icon: 'lever', show: () => G.race && G.race.next === i }))];
  }
  update(dt, t, playerPos) {
    this.sky.position.copy(G.camera.position); this.sky.material.uniforms.time.value = t;
    followSun(this.sun, playerPos, { x: 20, y: 30, z: -20 });
    this.portal.userData.update?.(t);
    const next = G.race ? G.race.next : -1;
    this.gates.forEach((g, i) => { const on = i === next; g.mat.emissiveIntensity = on ? 0.6 + Math.sin(t * 6) * 0.3 : 0; g.ring.material.opacity = on ? 0.9 : 0; });
  }
  dispose() {}
}
