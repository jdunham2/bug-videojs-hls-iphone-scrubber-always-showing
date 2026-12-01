// The Cinder Vault: three basalt arenas over a lava sea, linked by causeways sealed with ember gates that fall
// as each raid boss dies. Collision matches the server's raidCollide().
import * as THREE from 'three';
import { G } from '../state.js';
import { buildPortal, textures, mtx, Batcher } from './common.js';
import { ARENAS, ARENA_R, CORRIDOR_W, RAID_SPAWN, raidCollide } from '../../shared/raid.js';

export class RaidZone {
  constructor(renderer, stage = 0) {
    this.type = 'raid'; this.name = 'The Cinder Vault'; this.renderer = renderer; this.stage = stage;
    this.scene = new THREE.Scene();
    this.spawn = { x: RAID_SPAWN.x, z: RAID_SPAWN.z }; this.spawnYaw = Math.PI;
    this.bloom = { strength: 0.9, radius: 0.6, threshold: 0.7 }; this.exposure = 1.0;
    this.build();
    this.setStage(stage);
  }
  groundHeight() { return 0; }
  collide(pos, r) { return raidCollide(pos, r, this.stage); }
  build() {
    const s = this.scene;
    s.background = new THREE.Color('#120604'); s.fog = new THREE.FogExp2('#2a0a04', 0.012);
    s.add(new THREE.HemisphereLight('#ff9a6a', '#200804', 0.9));
    const key = new THREE.DirectionalLight('#ffb080', 1.4); key.position.set(30, 60, 20); s.add(key);
    // the lava sea
    this.lava = new THREE.MeshStandardMaterial({ color: '#ff4a10', emissive: '#ff3a00', emissiveIntensity: 1.8, roughness: 0.6 });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 320), this.lava); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.2, -60); s.add(sea);
    const stoneTex = textures.flagstone.clone(); stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping; stoneTex.repeat.set(8, 8); stoneTex.needsUpdate = true;
    const basalt = new THREE.MeshStandardMaterial({ color: '#4a3a34', map: stoneTex, roughness: 0.95 }), dark = new THREE.MeshStandardMaterial({ color: '#1e1412', roughness: 1 });
    const glow = new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff6a10', emissiveIntensity: 2.4 });
    const B = new Batcher();
    for (const [i, A] of ARENAS.entries()) {
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 1, ARENA_R + 3, 2.4, 64), basalt); floor.position.set(A.x, -1.2, A.z); floor.receiveShadow = true; s.add(floor);
      const rune = new THREE.Mesh(new THREE.RingGeometry(ARENA_R * 0.45, ARENA_R * 0.47, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a2a').multiplyScalar(1.6), transparent: true, opacity: 0.7 })); rune.rotation.x = -Math.PI / 2; rune.position.set(A.x, 0.03, A.z); s.add(rune);
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2, x = A.x + Math.cos(a) * (ARENA_R + 0.6), z = A.z + Math.sin(a) * (ARENA_R + 0.6);
        if (Math.abs(x - A.x) < CORRIDOR_W && (z < A.z - ARENA_R + 4 || z > A.z + ARENA_R - 4)) continue; // leave the causeway openings clear
        const h = 4 + (k % 3) * 1.4; B.add(new THREE.CylinderGeometry(0.7, 0.9, h, 7), dark, mtx(x, h / 2, z)); B.add(new THREE.SphereGeometry(0.35, 8, 6), glow, mtx(x, h + 0.3, z));
      }
      const brazier = new THREE.PointLight('#ff7a2a', 60, 40, 1.6); brazier.position.set(A.x, 6, A.z); s.add(brazier);
    }
    // causeways: the entry hall plus one between each pair of arenas
    const span = (z0, z1) => { const len = z0 - z1, mz = (z0 + z1) / 2; const c = new THREE.Mesh(new THREE.BoxGeometry(CORRIDOR_W + 1, 2.4, len), basalt); c.position.set(0, -1.2, mz); c.receiveShadow = true; s.add(c); for (let z = z1 + 2; z < z0; z += 5) for (const sd of [-1, 1]) B.add(new THREE.BoxGeometry(0.5, 1.2, 0.5), dark, mtx(sd * (CORRIDOR_W / 2 + 0.2), 0.6, z)); };
    span(RAID_SPAWN.z + 6, ARENAS[0].z + ARENA_R - 1);
    for (let i = 0; i < ARENAS.length - 1; i++) span(ARENAS[i].z - ARENA_R + 1, ARENAS[i + 1].z + ARENA_R - 1);
    B.build(s);
    // ember gates
    this.gates = [];
    for (let i = 0; i < ARENAS.length - 1; i++) {
      const z = ARENAS[i].z - ARENA_R - 0.5;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CORRIDOR_W, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff5a1a').multiplyScalar(1.8), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
      m.position.set(0, 2.5, z); s.add(m); this.gates.push(m);
    }
    // portals home: at the entrance, and one that appears in the last arena when the vault falls
    this.portal = buildPortal('#ffb347', '#ff5a1a'); this.portal.position.set(0, 0, RAID_SPAWN.z + 4); this.portal.rotation.y = Math.PI; this.portal.scale.setScalar(0.7); s.add(this.portal);
    const L = ARENAS[ARENAS.length - 1];
    this.exit = buildPortal('#ffd34d', '#ff8a1a'); this.exit.position.set(L.x, 0, L.z - 14); this.exit.scale.setScalar(0.8); this.exit.visible = false; s.add(this.exit);
    this.interactables = [
      { x: 0, z: RAID_SPAWN.z + 4, r: 3, mark: 'EMBERHOLD', label: () => 'Leave the vault (return to Emberhold)', action: () => G.actions.travel('town') },
      { x: L.x, z: L.z - 14, r: 3, mark: null, label: () => (this.stage >= 3 ? 'Return to Emberhold in triumph' : null), action: () => G.actions.travel('town') },
    ];
    // minimap
    const W = 260, cz = -70, c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), k = 256 / W;
    const toU = (wx) => (wx + W / 2) * k, toV = (wz) => (wz - cz + W / 2) * k;
    x.fillStyle = '#3a0a04'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#6a5a54';
    for (const A of ARENAS) { x.beginPath(); x.arc(toU(A.x), toV(A.z), ARENA_R * k, 0, 7); x.fill(); }
    x.fillRect(toU(-CORRIDOR_W / 2), toV(ARENAS[2].z), CORRIDOR_W * k, toV(RAID_SPAWN.z + 6) - toV(ARENAS[2].z));
    this.map = { canvas: c, worldSize: W, center: { x: 0, z: cz }, view: 60 };
    this.mapIcons = [{ x: 0, z: RAID_SPAWN.z + 4, color: '#ffb347', icon: 'portal' }];
  }
  setStage(stage) {
    this.stage = stage;
    this.gates.forEach((g, i) => { g.visible = i >= stage; });
    if (this.exit) this.exit.visible = stage >= 3;
  }
  update(dt, t) {
    this.lava.emissiveIntensity = 1.6 + Math.sin(t * 1.3) * 0.3;
    this.portal.userData.update?.(t); if (this.exit.visible) this.exit.userData.update?.(t);
    for (const g of this.gates) if (g.visible) g.material.opacity = 0.6 + Math.sin(t * 4) * 0.15;
    if (Math.random() < dt * 20) { const a = Math.random() * 6.28, A = ARENAS[Math.floor(Math.random() * 3)], r = ARENA_R + 4 + Math.random() * 20; G.fx?.emit({ pos: new THREE.Vector3(A.x + Math.cos(a) * r, -0.8, A.z + Math.sin(a) * r), count: 2, speed: 1.5, color: '#ffc060', color2: '#ff2000', size: 0.4, life: 1.2, up: 2 }); }
  }
  dispose() {}
}
