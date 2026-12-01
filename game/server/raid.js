// The Cinder Vault: an 8-player raid of three bosses whose mechanics need the whole group.
//  1. Ignis the Gatekeeper — soak circles: enough heroes must stand in each circle when it bursts, or the raid is scorched.
//  2. The Twin Furnace — split plates: two far-apart plates must be held at once to vent the boss's shield.
//  3. The Cinder Matron — spread brands: branded heroes explode; anyone standing near them takes the blast too.
import { ARENAS, ARENA_R, RAID_BOSSES, raidHp } from '../public/shared/raid.js';
import { levelMul } from '../public/shared/enemies.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const r2 = (v) => Math.round(v * 100) / 100;
const rnd = (a, b) => a + Math.random() * (b - a);

export function raidInit(zone) {
  zone.raidState = { stage: 0, boss: null, mechT: 8, soaks: [], plates: null, brands: [], shieldT: 0, done: false };
  spawnBoss(zone, 0);
}
function spawnBoss(zone, stage) {
  const A = ARENAS[stage], type = RAID_BOSSES[stage], n = Math.max(1, zone.room.players.size);
  const e = zone.spawn(type, A.x, A.z - 6, { raidBoss: stage });
  e.hp = e.maxHp = Math.round(e.maxHp * raidHp(n));
  if (type === 'furnace') { e.invuln = true; }
  const R = zone.raidState; R.boss = e.id; R.mechT = 8; R.soaks = []; R.plates = null; R.brands = []; R.shieldT = 0;
  return e;
}
const heroesIn = (zone, A) => zone.alive().filter((p) => dist(p, A) < ARENA_R + 1);
const hurtAll = (zone, list, dmg, from) => { for (const p of list) if (p.ws?.readyState === 1) p.ws.send(JSON.stringify({ t: 'hurt', dmg: Math.round(dmg), from: from ?? -1 })); };

export function tickRaid(zone, dt) {
  const R = zone.raidState; if (!R || R.done) return;
  const boss = zone.enemies.get(R.boss); if (!boss || !boss.aggro) return;
  const A = ARENAS[R.stage], heroes = heroesIn(zone, A), n = Math.max(1, heroes.length), dmg = boss.dmg;
  R.mechT -= dt;
  if (R.stage === 0) { // ---- soak circles ----
    if (R.mechT <= 0 && !R.soaks.length) {
      R.mechT = 15;
      const count = n >= 4 ? 3 : 2, need = Math.max(1, Math.ceil(n / 4));
      for (let i = 0; i < count; i++) { const a = (i / count) * Math.PI * 2 + rnd(0, 1), r = rnd(8, 15); R.soaks.push({ id: zone.room.nextId++, x: A.x + Math.cos(a) * r, z: A.z + Math.sin(a) * r, r: 3, need, t: 5 }); }
      zone.broadcast({ t: 'soak', list: R.soaks.map((s) => ({ id: s.id, x: r2(s.x), z: r2(s.z), r: s.r, need: s.need, t: s.t })) });
    }
    for (const s of [...R.soaks]) {
      s.t -= dt; if (s.t > 0) continue;
      const inside = heroes.filter((p) => dist(p, s) < s.r).length, ok = inside >= s.need || n < s.need;
      R.soaks.splice(R.soaks.indexOf(s), 1);
      zone.broadcast({ t: 'soakDone', id: s.id, ok, inside });
      if (ok) hurtAll(zone, heroes.filter((p) => dist(p, s) < s.r), dmg * 0.6 / Math.max(1, inside), boss.id); // soakers share the blast
      else { hurtAll(zone, heroes, dmg * 2.2, boss.id); boss.enrageStacks = (boss.enrageStacks || 0) + 1; boss.dmg = Math.round(boss.dmg * 1.1); }
    }
  } else if (R.stage === 1) { // ---- split plates ----
    if (boss.invuln && !R.plates && R.mechT <= 0) {
      const a = rnd(0, Math.PI);
      R.plates = { list: [{ x: A.x + Math.cos(a) * 16, z: A.z + Math.sin(a) * 16 }, { x: A.x - Math.cos(a) * 16, z: A.z - Math.sin(a) * 16 }], need: n >= 2 ? 2 : 1, held: 0, on: [false, false] };
      zone.broadcast({ t: 'plates', list: R.plates.list.map((p) => ({ x: r2(p.x), z: r2(p.z) })), need: R.plates.need });
    }
    if (R.plates) {
      const on = R.plates.list.map((pl) => heroes.some((p) => dist(p, pl) < 2.6));
      if (on.join() !== R.plates.on.join()) { R.plates.on = on; zone.broadcast({ t: 'plateState', on }); }
      const lit = on.filter(Boolean).length;
      R.plates.held = lit >= R.plates.need ? R.plates.held + dt : Math.max(0, R.plates.held - dt * 2);
      if (R.plates.held >= 2) { R.plates = null; boss.invuln = false; R.shieldT = 10; zone.broadcast({ t: 'shieldDown', id: boss.id, dur: 10 }); }
    }
    if (!boss.invuln) { R.shieldT -= dt; if (R.shieldT <= 0) { boss.invuln = true; R.mechT = 3; zone.broadcast({ t: 'shieldUp', id: boss.id }); } }
    else if (Math.random() < dt * 0.4) for (const p of heroes) zone.addHazard('fire', p.x + rnd(-2, 2), p.z + rnd(-2, 2), 2.2, 14 * levelMul(zone.lvl).dmg, 3, 1); // the shielded furnace vents fire
  } else { // ---- spread brands ----
    if (R.mechT <= 0 && !R.brands.length) {
      R.mechT = 13;
      const k = Math.max(1, Math.ceil(n / 2)), pick = heroes.slice().sort(() => Math.random() - 0.5).slice(0, k);
      R.brands = pick.map((p) => ({ id: p.id, t: 5 }));
      zone.broadcast({ t: 'brand', ids: R.brands.map((b) => b.id), t5: 5, r: 6 });
    }
    for (const b of [...R.brands]) {
      b.t -= dt; if (b.t > 0) continue;
      R.brands.splice(R.brands.indexOf(b), 1);
      const src = zone.room.players.get(b.id); if (!src || src.zone !== zone.key) continue;
      const hit = heroes.filter((p) => dist(p, src) < 6);
      zone.broadcast({ t: 'brandBoom', id: b.id, x: r2(src.x), z: r2(src.z), r: 6, hit: hit.length });
      hurtAll(zone, hit, dmg * (hit.length > 1 ? 1.6 : 0.9), boss.id); // standing together doubles the pain
    }
  }
}

/** a raid boss fell: open the next gate (or finish the vault) */
export function raidKill(zone, e) {
  const R = zone.raidState; if (!R || e.raidBoss === undefined) return;
  R.stage = e.raidBoss + 1; R.soaks = []; R.plates = null; R.brands = [];
  zone.broadcast({ t: 'raidStage', stage: R.stage });
  if (R.stage >= RAID_BOSSES.length) {
    R.done = true;
    zone.broadcast({ t: 'raidCleared', x: r2(e.x), z: r2(e.z) });
    for (const p of zone.players()) { zone.room.reward(p, 1500 * zone.lvl / 10, 4000, e.x, e.z, true); zone.room.marks(p, 25); p.prof.raids = (p.prof.raids || 0) + 1; p.dirty = true; zone.room.stat(p, 'raids'); }
    return;
  }
  setTimeout(() => { if (zone.raidState === R && zone.room.zones.get(zone.key) === zone) spawnBoss(zone, R.stage); }, 3000);
}
