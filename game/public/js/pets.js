// Procedural battle pets (fox, wisp, golem, toad, moth, crab) and the follower that trots after a hero,
// fetches loot in range and hops when idle; plus steed dyes and barding visuals.
import * as THREE from 'three';
import { G } from './state.js';
import { PETS, PET_PICKUP, DYES, BARDING } from '../shared/pets.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.7, metalness: o.m ?? 0, emissive: o.e || '#000', emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1 });
const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };

export function buildPet(key) {
  const P = PETS[key], g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fur = M(P.color), glow = M(P.glow, { e: P.glow, ei: 1.6 }), dark = M('#1a1410');
  const parts = { body, legs: [], wings: [] };
  if (P.shape === 'fox') {
    add(body, new THREE.CapsuleGeometry(0.16, 0.34, 4, 8), fur, 0, 0.32, 0).rotation.x = Math.PI / 2;
    const head = add(body, new THREE.SphereGeometry(0.17, 12, 10), fur, 0, 0.46, 0.27); parts.head = head;
    add(head, new THREE.ConeGeometry(0.08, 0.16, 6), fur, 0, -0.02, 0.15).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { add(head, new THREE.ConeGeometry(0.06, 0.16, 4), glow, 0.09 * s, 0.15, -0.02); add(head, new THREE.SphereGeometry(0.03, 6, 5), dark, 0.07 * s, 0.04, 0.13); }
    const tail = add(body, new THREE.ConeGeometry(0.11, 0.42, 7), glow, 0, 0.42, -0.36); tail.rotation.x = -2.3; parts.tail = tail;
    for (const [x, z] of [[-0.09, 0.15], [0.09, 0.15], [-0.09, -0.15], [0.09, -0.15]]) parts.legs.push(add(body, new THREE.CapsuleGeometry(0.04, 0.16, 3, 6), fur, x, 0.12, z));
  } else if (P.shape === 'wisp') {
    parts.core = add(body, new THREE.IcosahedronGeometry(0.2, 1), glow, 0, 0.9, 0);
    add(body, new THREE.SphereGeometry(0.32, 14, 10), M(P.color, { t: true, op: 0.35, e: P.color, ei: 0.8 }), 0, 0.9, 0);
    for (let i = 0; i < 3; i++) { const r = add(body, new THREE.TorusGeometry(0.42, 0.015, 4, 24), glow, 0, 0.9, 0); r.rotation.set(i, i * 1.3, 0); parts.wings.push(r); }
  } else if (P.shape === 'golem') {
    add(body, new THREE.DodecahedronGeometry(0.24, 0), M(P.color, { r: 1 }), 0, 0.38, 0);
    parts.head = add(body, new THREE.DodecahedronGeometry(0.14, 0), M(P.color, { r: 1 }), 0, 0.68, 0.04);
    for (const s of [-1, 1]) { add(parts.head, new THREE.SphereGeometry(0.03, 6, 5), glow, 0.05 * s, 0.02, 0.11); parts.legs.push(add(body, new THREE.DodecahedronGeometry(0.09, 0), M(P.color, { r: 1 }), 0.28 * s, 0.34, 0)); }
    add(body, new THREE.OctahedronGeometry(0.07), glow, 0, 0.42, 0.22);
  } else if (P.shape === 'toad') {
    add(body, new THREE.SphereGeometry(0.24, 14, 10), fur, 0, 0.22, 0).scale.set(1.15, 0.75, 1);
    for (const s of [-1, 1]) { add(body, new THREE.SphereGeometry(0.07, 8, 6), glow, 0.11 * s, 0.38, 0.12); add(body, new THREE.SphereGeometry(0.035, 6, 5), dark, 0.11 * s, 0.4, 0.17); parts.legs.push(add(body, new THREE.CapsuleGeometry(0.05, 0.14, 3, 6), fur, 0.2 * s, 0.08, -0.08)); }
  } else if (P.shape === 'moth') {
    add(body, new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), M('#4a4030'), 0, 1.1, 0).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(0.04 * s, 1.12, 0); body.add(w); const m = add(w, new THREE.CircleGeometry(0.26, 12), M(P.color, { e: P.glow, ei: 0.6 }), 0.24 * s, 0, 0); m.rotation.x = -Math.PI / 2; m.material.side = THREE.DoubleSide; w.userData.s = s; parts.wings.push(w); }
  } else { // crab
    add(body, new THREE.SphereGeometry(0.22, 14, 10), fur, 0, 0.22, 0).scale.set(1.3, 0.6, 1);
    for (const s of [-1, 1]) { add(body, new THREE.SphereGeometry(0.1, 8, 6), glow, 0.3 * s, 0.24, 0.2).scale.set(1, 0.7, 1.3); add(body, new THREE.CylinderGeometry(0.015, 0.015, 0.14), dark, 0.07 * s, 0.38, 0.12); for (let k = 0; k < 3; k++) parts.legs.push(add(body, new THREE.CapsuleGeometry(0.025, 0.16, 3, 5), fur, 0.25 * s, 0.1, -0.1 + k * 0.1)); }
  }
  g.userData = parts;
  return g;
}

/** a pet that follows a rig root; for the local hero it also fetches loot */
export class PetFollower {
  constructor(key, scene, local = false) { this.key = key; this.root = buildPet(key); this.local = local; this.t = Math.random() * 6; this.target = null; this.pos = new THREE.Vector3(); this.placed = false; scene.add(this.root); }
  dispose() { this.root.parent?.remove(this.root); }
  update(dt, owner, ownerRy, zone) {
    this.t += dt;
    const P = PETS[this.key], U = this.root.userData, flyer = P.shape === 'wisp' || P.shape === 'moth';
    // loot fetch: the local hero's pet runs to drops in range and grabs them
    if (this.local && !this.target) for (const l of G.loots.values()) { if (l.picking) continue; const lp = l.g.position; if (Math.hypot(lp.x - owner.x, lp.z - owner.z) < PET_PICKUP - 0.5) { this.target = l; break; } }
    if (this.target && !G.loots.has(this.target.item.id)) this.target = null;
    let tx, tz;
    if (this.target) { tx = this.target.g.position.x; tz = this.target.g.position.z; }
    else { tx = owner.x + Math.sin(ownerRy + 2.4) * 1.6; tz = owner.z + Math.cos(ownerRy + 2.4) * 1.6; }
    if (!this.placed) { this.pos.set(tx, 0, tz); this.placed = true; }
    const dx = tx - this.pos.x, dz = tz - this.pos.z, d = Math.hypot(dx, dz), far = d > 25;
    if (far) { this.pos.x = tx; this.pos.z = tz; }
    const moving = d > 0.4, sp = Math.min(d, (this.target ? 11 : d > 4 ? 10 : 5.5) * dt);
    if (moving) { this.pos.x += (dx / d) * sp; this.pos.z += (dz / d) * sp; this.root.rotation.y = Math.atan2(dx, dz); }
    if (this.target && d < 0.7) { this.target.picking = true; G.net.send({ t: 'pickup', id: this.target.item.id }); G.fx.emit({ pos: this.pos.clone().setY(this.pos.y + 0.5), count: 14, speed: 2, color: P.glow, color2: P.color, size: 0.2, life: 0.5 }); this.target = null; }
    const gy = zone?.groundHeight ? zone.groundHeight(this.pos.x, this.pos.z) : 0;
    this.root.position.set(this.pos.x, gy + (flyer ? Math.sin(this.t * 2.2) * 0.15 : moving ? Math.abs(Math.sin(this.t * 14)) * 0.08 : 0), this.pos.z);
    U.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(this.t * 16 + (i % 2) * Math.PI) * 0.7 : 0; });
    if (U.tail) U.tail.rotation.z = Math.sin(this.t * (moving ? 10 : 3)) * 0.4;
    if (U.core) U.core.rotation.set(this.t, this.t * 1.3, 0);
    U.wings.forEach((w, i) => { if (w.userData.s) w.rotation.z = Math.sin(this.t * 18) * 0.7 * w.userData.s; else w.rotation.set(this.t * (0.6 + i * 0.3), i * 1.3 + this.t * 0.4, 0); });
    if (!moving && !flyer && P.shape !== 'golem' && Math.sin(this.t * 1.3) > 0.97) this.root.position.y += 0.15; // idle hop
  }
}

/** steed looks: dye (or an equipped cosmetic steed colour) plus barding plates for the bought tier */
export function applySteed(g, mount, cosColor) {
  if (!g?.userData.ember) return;
  const U = g.userData, col = cosColor || (mount?.dye && DYES[mount.dye]) || null;
  U.ember.emissive.set(col || U.base); U.hide.color.set(col ? new THREE.Color(col).multiplyScalar(0.55) : '#6a3a24');
  const tier = mount?.barding | 0;
  if (U.bardTier === tier) return;
  U.bardTier = tier; if (U.bard) { g.remove(U.bard); U.bard = null; }
  if (!tier) return;
  const B = new THREE.Group(), mat = [null, M('#6a4a2a', { r: 0.9 }), M('#9aa3ad', { m: 0.8, r: 0.35 }), M('#d8a040', { m: 0.9, r: 0.25, e: '#ff6a1a', ei: 0.35 })][tier];
  add(B, new THREE.BoxGeometry(0.82, 0.12, 1.1), mat, 0, 1.55, -0.05); // saddle blanket / plate
  for (const s of [-1, 1]) add(B, new THREE.BoxGeometry(0.06, 0.5, 1.0), mat, 0.4 * s, 1.3, -0.05);
  if (tier >= 2) { add(B, new THREE.BoxGeometry(0.5, 0.42, 0.18), mat, 0, 1.3, 0.92); add(B, new THREE.BoxGeometry(0.4, 0.2, 0.5), mat, 0, 2.1, 1.0).rotation.x = 0.5; }
  if (tier >= 3) for (let i = 0; i < 4; i++) add(B, new THREE.ConeGeometry(0.06, 0.25, 5), M('#ffd36a', { e: '#ff8a20', ei: 1.5 }), -0.3 + i * 0.2, 1.68, -0.05);
  g.add(B); U.bard = B;
}
export { BARDING };
