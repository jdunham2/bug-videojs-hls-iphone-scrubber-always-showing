// Co-op depth: party roles with synergy auras, channelled revives drawing on a shared pool, and party loot
// rules (personal, round robin, need/greed) for boss drops.
import { ROLES, DEFAULT_ROLE, AURA_R, auraFor, LOOT_RULES, ROLL_TIME, REVIVE_TIME, REVIVE_R, revivePoolMax } from '../public/shared/raid.js';
import { CLASSES } from '../public/shared/classes.js';

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createParty({ send, P, now = () => Date.now() }) {
  const roleOf = (p) => (ROLES[p.role] ? p.role : DEFAULT_ROLE[p.cls] || 'damage');

  // ---- auras: recomputed once a second from who is alive and in range ----
  function tickAuras(room) {
    for (const p of room.players.values()) {
      const near = [...room.players.values()].filter((o) => o.zone === p.zone && !o.dead && dist(o, p) < AURA_R);
      const A = auraFor(room.players.size > 1 ? near.map(roleOf) : []); // auras are a party feature
      const key = `${A.dr.toFixed(3)}|${A.dmg.toFixed(3)}|${A.regen.toFixed(3)}`;
      p.aura = A;
      if (key !== p.auraKey) { p.auraKey = key; p.capT = 0; send(p.ws, { t: 'aura', ...A }); }
    }
  }
  function setRole(room, p, role) {
    if (!ROLES[role]) return 'Unknown role.';
    p.role = role; room.broadcast({ t: 'roles', roles: roles(room) }); tickAuras(room); return null;
  }
  const roles = (room) => Object.fromEntries([...room.players.values()].map((p) => [p.id, roleOf(p)]));

  // ---- revives: an ally channels for 3 s beside a downed hero; each revive costs one charge from the party pool ----
  const pool = (room) => (room.revive ||= { left: revivePoolMax(room.players.size), max: revivePoolMax(room.players.size) });
  function refillPool(room) { const R = pool(room); R.max = revivePoolMax(room.players.size); R.left = R.max; room.broadcast({ t: 'revivePool', ...R }); }
  function reviveStart(room, p, id) {
    const tgt = room.players.get(id);
    if (!tgt || tgt === p || !tgt.dead || tgt.zone !== p.zone || p.dead) return 'Nobody to revive here.';
    if (dist(p, tgt) > REVIVE_R) return 'Get closer to revive them.';
    if (pool(room).left <= 0) return 'The party is out of revives.';
    p.reviving = { id, t0: now() };
    room.broadcast({ t: 'reviveChannel', by: p.id, id, dur: REVIVE_TIME });
    return null;
  }
  function reviveCancel(room, p, why) { if (!p.reviving) return; const id = p.reviving.id; p.reviving = null; room.broadcast({ t: 'reviveStop', by: p.id, id, why: why || null }); }
  function tickRevives(room) {
    for (const p of room.players.values()) {
      const R = p.reviving; if (!R) continue;
      const tgt = room.players.get(R.id);
      if (!tgt || !tgt.dead || tgt.zone !== p.zone) { reviveCancel(room, p); continue; }
      if (p.dead || dist(p, tgt) > REVIVE_R + 0.6) { reviveCancel(room, p, 'interrupted'); continue; }
      if (now() - R.t0 < REVIVE_TIME * 1000) continue;
      const pl = pool(room); if (pl.left <= 0) { reviveCancel(room, p, 'pool'); continue; }
      pl.left--; p.reviving = null;
      tgt.dead = false; tgt.mvGrace = now() + 1500;
      send(tgt.ws, { t: 'revived', by: p.prof.name, hp: 0.4 }); room.stat?.(p, 'revives');
      room.broadcast({ t: 'reviveDone', by: p.id, id: tgt.id, name: tgt.prof.name, byName: p.prof.name });
      room.broadcast({ t: 'revivePool', ...pl });
    }
  }

  // ---- loot rules ----
  function setLootRule(room, p, rule) {
    if (!LOOT_RULES[rule]) return 'Unknown loot rule.';
    if (room.leader !== p.id) return 'Only the party leader can change the loot rule.';
    room.lootRule = rule; room.broadcast({ t: 'lootRule', rule }); return null;
  }
  const canNeed = (p, item) => item.slot !== 'weapon' || CLASSES[p.cls].weapons.includes(item.type);
  /** a boss fell with a shared rule active: returns true if the boss's item drops were handled here */
  function bossLoot(room, zone, e, opts) {
    const rule = room.lootRule || 'personal', heroes = zone.players();
    if (rule === 'personal' || heroes.length < 2) return false;
    for (let i = 0; i < heroes.length; i++) {
      const item = P.generateLoot(heroes[i], e.level, { ...opts, minRarity: Math.max(opts.minRarity || 0, i === 0 ? 3 : 2) });
      if (rule === 'roundrobin') {
        room.rr = ((room.rr ?? -1) + 1) % heroes.length;
        const to = heroes[room.rr];
        room.dropFor(to, item, e.x + (i - heroes.length / 2) * 1.2, e.z);
        room.broadcast({ t: 'lootAssigned', item: { name: item.name, rarity: item.rarity }, to: to.prof.name, rule });
      } else {
        const id = room.nextId++;
        const roll = { id, item, x: e.x + (i - heroes.length / 2) * 1.2, z: e.z, zone: zone.key, until: now() + ROLL_TIME * 1000, votes: {}, eligible: heroes.map((h) => h.id) };
        (room.rolls ||= new Map()).set(id, roll);
        for (const h of heroes) send(h.ws, { t: 'lootRoll', id, item, need: canNeed(h, item), dur: ROLL_TIME });
      }
    }
    return true;
  }
  function vote(room, p, id, v) {
    const r = room.rolls?.get(id); if (!r || !r.eligible.includes(p.id) || r.votes[p.id]) return;
    if (!['need', 'greed', 'pass'].includes(v)) return;
    if (v === 'need' && !canNeed(p, r.item)) v = 'greed';
    r.votes[p.id] = { v, n: v === 'pass' ? 0 : 1 + Math.floor(Math.random() * 100) };
    if (Object.keys(r.votes).length >= r.eligible.length) resolve(room, r);
  }
  function resolve(room, r) {
    room.rolls.delete(r.id);
    const entries = Object.entries(r.votes).map(([pid, x]) => ({ p: room.players.get(+pid), ...x })).filter((x) => x.p && x.v !== 'pass');
    const pick = (k) => entries.filter((x) => x.v === k).sort((a, b) => b.n - a.n)[0];
    const win = pick('need') || pick('greed');
    room.broadcast({ t: 'lootWon', id: r.id, item: { name: r.item.name, rarity: r.item.rarity }, to: win ? win.p.prof.name : null, how: win ? win.v : 'pass', roll: win ? win.n : 0, rolls: entries.map((x) => ({ name: x.p.prof.name, v: x.v, n: x.n })) });
    if (win) room.dropFor(win.p, r.item, r.x, r.z, r.zone);
  }
  function tickRolls(room) { if (room.rolls) for (const r of [...room.rolls.values()]) if (now() >= r.until) resolve(room, r); }

  return { roleOf, roles, setRole, tickAuras, pool, refillPool, reviveStart, reviveCancel, tickRevives, setLootRule, bossLoot, vote, resolve, tickRolls, canNeed };
}
