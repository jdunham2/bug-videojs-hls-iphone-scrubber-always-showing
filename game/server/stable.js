// Pets, mount customisation and the race track: collection rolls, the stable master's services, and
// server-timed races where checkpoints are validated against the hero's authoritative position.
import { PETS, PET_DROP, petsFrom, DYES, DYE_COST, BARDING, DASH_COST, CHECKPOINTS, TRACK_W, RACE_LAPS, RACE_MIN, RACE_START, fmtRace } from '../public/shared/pets.js';

export function createStable({ db, send, now = () => Date.now() }) {
  const board = () => (db.data.raceBoard ||= []);
  const mountOf = (prof) => (prof.mount ||= { dye: null, barding: 0, dash: false });

  /** maybe award a pet the hero doesn't own yet from a source (boss / elite / fish) */
  function roll(p, src, chance = PET_DROP[src], rnd = Math.random) {
    const owned = (p.prof.pets ||= []), pool = petsFrom(src).filter((k) => !owned.includes(k));
    if (!pool.length || rnd() >= chance) return null;
    const k = pool[Math.floor(rnd() * pool.length)];
    owned.push(k); p.dirty = true; db.touch();
    send(p.ws, { t: 'petFound', k });
    return k;
  }
  function setPet(p, k) {
    if (k && !(p.prof.pets || []).includes(k)) return 'You have not found that pet.';
    p.char.pet = k || null; p.capT = 0; p.dirty = true; return null;
  }
  function buy(p, m) {
    const M = mountOf(p.prof);
    if (m.kind === 'dye') { if (!DYES[m.dye]) return 'Unknown dye.'; if (M.dye === m.dye) return 'Your steed already wears that colour.'; if (p.prof.gold < DYE_COST) return 'Not enough gold.'; p.prof.gold -= DYE_COST; M.dye = m.dye; }
    else if (m.kind === 'barding') { const t = m.tier | 0, B = BARDING[t]; if (!B || t !== M.barding + 1) return 'Buy barding one tier at a time.'; if (p.prof.gold < B.cost) return 'Not enough gold.'; p.prof.gold -= B.cost; M.barding = t; }
    else if (m.kind === 'dash') { if (M.dash) return 'Your steed already knows the dash.'; if (p.prof.gold < DASH_COST) return 'Not enough gold.'; p.prof.gold -= DASH_COST; M.dash = true; }
    else return 'Unknown service.';
    p.dirty = true; db.touch(); return null;
  }

  // ---- races ----
  function startRace(zone, p) {
    p.race = { t0: now() + 3000, at: now(), next: 1, lap: 0, sx: RACE_START.x, sz: RACE_START.z };
    p.x = RACE_START.x; p.z = RACE_START.z; p.mvGrace = now() + 1500; // the server places the rider on the line
    send(p.ws, { t: 'raceGo', countdown: 3, x: RACE_START.x, z: RACE_START.z, yaw: RACE_START.yaw });
  }
  /** called every server tick for heroes in the race zone */
  function tickRace(zone, p) {
    const R = p.race; if (!R) return;
    const t = now();
    if (t < R.t0) { if (t - R.at > 500 && Math.hypot(p.x - R.sx, p.z - R.sz) > 6) { p.race = null; send(p.ws, { t: 'raceFail', why: 'False start!' }); } return; }
    if (t - R.t0 > 5 * 60 * 1000) { p.race = null; send(p.ws, { t: 'raceFail', why: 'Out of time.' }); return; }
    const cp = CHECKPOINTS[R.next];
    if (Math.hypot(p.x - cp.x, p.z - cp.z) > TRACK_W * 0.75) return;
    if (R.next === 0) {
      R.lap++;
      if (R.lap >= RACE_LAPS) return finish(zone, p, t - R.t0);
    }
    R.next = (R.next + 1) % CHECKPOINTS.length;
    send(p.ws, { t: 'raceCp', next: R.next, lap: R.lap, ms: t - R.t0 });
  }
  function finish(zone, p, ms) {
    p.race = null;
    if (ms < RACE_MIN * 1000) { send(p.ws, { t: 'raceFail', why: 'That time is not possible.' }); return; }
    const B = board(), name = p.prof.name, prev = B.find((r) => r.name === name);
    const best = !prev || ms < prev.ms;
    if (best) { if (prev) B.splice(B.indexOf(prev), 1); B.push({ name, cls: p.cls, ms, at: now() }); B.sort((a, b) => a.ms - b.ms); B.length = Math.min(B.length, 20); db.touch(); }
    const rank = B.findIndex((r) => r.name === name) + 1;
    zone.room.stat?.(p, 'races'); zone.room.ach?.best(p, 'raceBest', ms);
    zone.broadcast({ t: 'raceDone', id: p.id, name, ms, time: fmtRace(ms), best, rank });
    send(p.ws, { t: 'raceBoard', board: B.slice(0, 10) });
    return ms;
  }
  return { roll, setPet, buy, mountOf, startRace, tickRace, finish, board };
}
