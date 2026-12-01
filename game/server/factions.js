// Systemic world: faction reputation, server-wide territory that world events and faction wars push around,
// and the reputation-gated quartermasters in Emberhold.
import { FACTIONS, FKEYS, REP, repTier, REP_TIERS, TERR_REGIONS, cellOf, cellCenter, cellLive, neighbours, ownerOf, contested, initialTerritory, STOCK, BOUNTY_FACTION, WAR_TIME } from '../public/shared/factions.js';
import { generateItem } from '../public/shared/items.js';

const clamp = (v) => Math.max(0, Math.min(100, Math.round(v)));

export function createFactions({ db, send, online, P }) {
  function territory() {
    const T = (db.data.territory ||= {});
    for (const r of TERR_REGIONS) if (!Array.isArray(T[r])) T[r] = initialTerritory(r);
    return T;
  }
  const pack = (region) => territory()[region].map((c) => FKEYS.map((k) => c[k] || 0));
  function pushRegion(region) {
    const msg = { t: 'territory', region, cells: pack(region) };
    for (const p of online.values()) if (p.zone === region) send(p.ws, msg);
  }
  const pledgeOf = (p) => (FACTIONS[p.prof.pledge] ? p.prof.pledge : 'watch');

  function rep(p, fk, n) {
    if (!FACTIONS[fk] || !n) return;
    const R = (p.prof.rep ||= {}), before = repTier(R[fk] || 0);
    R[fk] = Math.max(0, (R[fk] || 0) + Math.round(n));
    const after = repTier(R[fk]);
    if (after > before) send(p.ws, { t: 'repTier', f: fk, tier: after, name: REP_TIERS[after].name });
    send(p.ws, { t: 'rep', f: fk, v: R[fk], d: Math.round(n) });
    p.dirty = true;
  }
  /** push faction fk's influence at (x, z): strongest in the cell, a ripple into neighbours, rivals give ground */
  function influence(region, x, z, fk, amt) {
    const T = territory()[region]; if (!T) return null;
    const c = cellOf(x, z); if (c < 0 || !cellLive(c)) return null;
    const before = ownerOf(T[c]);
    const hit = (i, a) => { const cell = T[i]; if (!cellLive(i)) return; cell[fk] = clamp((cell[fk] || 0) + a); for (const k of FKEYS) if (k !== fk) cell[k] = clamp((cell[k] || 0) - a * 0.5); };
    hit(c, amt); for (const n of neighbours(c)) hit(n, amt / 3);
    db.touch(); pushRegion(region);
    const after = ownerOf(T[c]);
    return after !== before ? { cell: c, from: before, to: after } : null;
  }
  /** a failed event lets the wilds creep in: every faction loses ground in that cell */
  function erode(region, x, z, amt = 12) {
    const T = territory()[region]; if (!T) return;
    const c = cellOf(x, z); if (c < 0) return;
    for (const k of FKEYS) T[c][k] = clamp((T[c][k] || 0) - amt);
    db.touch(); pushRegion(region);
  }
  function eventOutcome(zone, ev, ok, heroes) {
    if (!TERR_REGIONS.includes(zone.key)) return;
    if (!ok) { erode(zone.key, ev.x, ev.z); return; }
    const owner = ownerOf(territory()[zone.key][cellOf(ev.x, ev.z)] || {});
    for (const p of heroes) {
      const fk = pledgeOf(p);
      rep(p, fk, REP.event); if (owner && owner !== fk) rep(p, owner, REP.event / 3);
      const flip = influence(zone.key, ev.x, ev.z, fk, 18);
      if (flip) zone.broadcast({ t: 'sector', region: zone.key, ...flip, by: p.prof.name });
    }
  }
  function bountyRep(p, kind) { const fk = BOUNTY_FACTION[kind] || 'watch'; rep(p, fk, REP.bounty); }
  function killRep(p, zone) { if (!TERR_REGIONS.includes(zone.key)) return; const c = cellOf(p.x, p.z), o = c >= 0 && ownerOf(territory()[zone.key][c]); if (o) rep(p, o, REP.kill); }

  // ---- faction wars: contested cells periodically erupt; heroes pick a side by which warband they cut down ----
  function pickWar(region) {
    const T = territory()[region], opts = [];
    for (let c = 0; c < T.length; c++) if (cellLive(c) && contested(T[c])) opts.push(c);
    if (!opts.length) return null;
    const c = opts[Math.floor(Math.random() * opts.length)], cell = T[c];
    const sides = [...FKEYS].sort((a, b) => (cell[b] || 0) - (cell[a] || 0)).slice(0, 2);
    return { cell: c, ...cellCenter(c), sides };
  }
  function startWar(zone, w) {
    const war = { id: zone.room.nextId++, ...w, t: WAR_TIME, kills: { [w.sides[0]]: 0, [w.sides[1]]: 0 } };
    w.sides.forEach((fk, s) => {
      for (let i = 0; i < 5; i++) {
        const e = zone.spawn(FACTIONS[fk].soldier, w.x - 3 * 2 + i * 3, w.z + (s ? 7 : -7), { war: war.id, faction: fk, aggro: false });
        e.ry = s ? Math.PI : 0;
      }
    });
    zone.war = war;
    zone.broadcast({ t: 'war', id: war.id, x: Math.round(w.x), z: Math.round(w.z), sides: w.sides, dur: WAR_TIME });
    return war;
  }
  function tickWar(zone, dt) {
    const war = zone.war; if (!war) return; war.t -= dt;
    const left = Object.fromEntries(war.sides.map((k) => [k, 0]));
    for (const e of zone.enemies.values()) if (e.war === war.id) left[e.faction]++;
    const [a, b] = war.sides, dead = war.sides.filter((k) => !left[k]);
    if (dead.length || war.t <= 0) {
      const winner = dead.length === 1 ? war.sides.find((k) => k !== dead[0]) : left[a] >= left[b] ? a : b, loser = winner === a ? b : a;
      endWar(zone, winner, loser);
    } else if (Math.floor(war.t) % 3 === 0 && war.lastL !== `${left[a]}:${left[b]}`) { war.lastL = `${left[a]}:${left[b]}`; zone.broadcast({ t: 'warLeft', left }); }
  }
  function endWar(zone, winner, loser) {
    const war = zone.war; zone.war = null; zone.warT = 100 + Math.random() * 60;
    for (const e of [...zone.enemies.values()]) if (e.war === war.id) zone.remove(e);
    const flip = influence(zone.key, war.x, war.z, winner, 30);
    zone.broadcast({ t: 'warDone', winner, loser, flip });
    for (const p of zone.players()) {
      if (Math.hypot(p.x - war.x, p.z - war.z) > 60) continue;
      const helped = (war.helped?.[p.id]) || null; // the side whose enemies this hero cut down
      if (helped === winner) { zone.room.stat?.(p, 'wars'); rep(p, winner, REP.war); rep(p, loser, -REP.war / 3); zone.room.reward(p, 120 * zone.lvl, 220 * zone.lvl, war.x, war.z, true); zone.room.giveLoot(p, zone.lvl, { minRarity: 2, luck: 2 }, war.x, war.z); }
      else if (helped) rep(p, helped, REP.war / 4);
    }
  }
  /** a hero killed a war soldier: they fought for the other side */
  function soldierKilled(zone, e, p) {
    const war = zone.war; if (!war || e.war !== war.id || !p) return;
    const other = war.sides.find((k) => k !== e.faction);
    (war.helped ||= {})[p.id] = other;
    war.kills[other] = (war.kills[other] || 0) + 1;
  }

  // ---- vendors ----
  function buy(p, fk, id) {
    const S = STOCK[fk]?.find((s) => s.id === id); if (!S) return 'Unknown item.';
    const tier = repTier(p.prof.rep?.[fk] || 0);
    if (tier < S.tier) return `Requires ${REP_TIERS[S.tier].name} with ${FACTIONS[fk].name}.`;
    if (p.prof.gold < S.cost) return 'Not enough gold.';
    if (S.kind === 'cos') { p.prof.cosmetics ||= []; if (p.prof.cosmetics.includes(S.cos)) return 'You already own that.'; p.prof.cosmetics.push(S.cos); }
    else if (S.kind === 'potions') { if (p.char.potions >= P.MAX_POTIONS) return 'Your potions are already full.'; p.char.potions = P.MAX_POTIONS; }
    else if (S.kind === 'gear') {
      if (p.char.bag.length >= P.BAG_SIZE) return 'Your bag is full.';
      const it = generateItem(null, Math.max(1, p.char.level), { slot: S.slot, rarity: 3 });
      if (S.bonus === 'armor') it.armor = Math.round(it.armor * 1.6); else it.affixes[S.bonus] = (it.affixes[S.bonus] || 0) + (S.bonus === 'speed' ? 0.08 : 0.1);
      it.name = S.name; it.faction = fk; p.char.bag.push(it);
    }
    p.prof.gold -= S.cost; p.dirty = true; db.touch();
    return null;
  }
  function view(p) { return { t: 'factions', rep: p.prof.rep || {}, pledge: pledgeOf(p) }; }
  function pledge(p, fk) { if (!FACTIONS[fk]) return; p.prof.pledge = fk; p.dirty = true; send(p.ws, view(p)); }

  return { territory, pack, rep, influence, erode, eventOutcome, bountyRep, killRep, pickWar, startWar, tickWar, endWar, soldierKilled, buy, view, pledge, pledgeOf };
}
