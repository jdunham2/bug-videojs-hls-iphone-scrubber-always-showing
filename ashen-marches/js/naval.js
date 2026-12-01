'use strict';
/* Phase 8 naval play: buy a ship in a coastal town, sail the coast between harbours (faster
   than the roads, and no patrol can search you), corsairs who board you at sea, and better
   prices for contraband landed by sea. */

const SHIP_COST = 900, SHIP_UPKEEP = 10, SHIP_SPEED = 15;
const SHIP_NAMES = ['Grey Heron', 'Saltwife', 'Lantern Maid', 'Old Gull', 'Second Chance', 'Merry Widow'];
const harbourTown = t => t && t.kind !== 'keep' && coastalTowns().includes(t);
const harbours = () => coastalTowns().filter(t => t.kind !== 'keep');
function buyShip(t) {
  if (G.ship) return 'You already own a ship.';
  if (!harbourTown(t)) return 'There is no shipwright here.';
  if (G.crowns < SHIP_COST) return `A seaworthy cog costs ${SHIP_COST} crowns.`;
  G.crowns -= SHIP_COST;
  G.ship = { name: U.pick(SHIP_NAMES), hull: 100, port: t.id };
  addLog(`${G.company} buys a cog, the ${G.ship.name}, in ${t.name}.`, 'company', true);
  return null;
}
function voyageDays(from, to) { const path = seaPath(from, to); let d = 0; for (let i = 1; i < path.length; i++) d += U.dist(path[i - 1], path[i]); return Math.max(1, Math.round(d / (SHIP_SPEED * 24 * 0.85))); }
function setSail(from, to) {
  if (!G.ship) return 'You have no ship.';
  if (G.ship.hull < 30) return 'The ship needs repairs before it can sail.';
  if (hostile(to.owner, 'player')) return `${to.name} will not let your ship dock.`;
  G.voyage = { path: seaPath(from, to), wi: 1, dest: to.id, from: from.id, hours: 0 };
  G.player.goal = null; G.player.tx = G.player.ty = null; G.running = true;
  addLog(`The ${G.ship.name} casts off from ${from.name}, bound for ${to.name}.`, 'company');
  return null;
}
/* Hourly: sail along the coast; corsairs may come alongside. Returns true while at sea. */
function voyageTick() {
  const V = G.voyage; if (!V) return false;
  const P = G.player, wp = V.path[V.wi];
  V.hours++;
  if (!wp) { endVoyage(); return false; }
  { const dx = wp.x - P.x, dy = wp.y - P.y, d = Math.hypot(dx, dy), sp = SHIP_SPEED * weatherSpeed(); if (d <= sp) { P.x = wp.x; P.y = wp.y; V.wi++; } else { P.x += dx / d * sp; P.y += dy / d * sp; } }
  if (V.wi >= V.path.length) { endVoyage(); return false; }
  for (const p of G.parties.slice()) if (p.corsair && !p.engaged && G.day * 24 + G.hour - p.bornH > 3) removeParty(p);
  const redHostile = G.towns.some(t => t.owner === 'redtide') && hostile('redtide', 'player');
  const atSea = V.wi > 1 && V.wi < V.path.length - 1;
  if (atSea && !V.attacked && !G.parties.some(p => p.corsair) && U.chance(redHostile ? 0.02 : 0.007)) {
    V.attacked = true;
    const f = redHostile && U.chance(0.7) ? 'redtide' : 'bandits';
    addParty({ kind: 'raiders', faction: f, corsair: true, x: P.x + 2, y: P.y, strength: U.ri(5, 8), bornH: G.day * 24 + G.hour, speed: 0, name: f === 'redtide' ? 'Red Tide corsairs' : 'Pirates' });
  }
  return true;
}
function endVoyage() {
  const d = townById(G.voyage.dest);
  G.voyage = null;
  if (!d) return;
  G.player.x = d.x; G.player.y = d.y + 3;
  G.seaArrival = { townId: d.id, day: G.day };
  G.player.goal = { type: 'town', id: d.id, arrived: false }; G.player.tx = d.x; G.player.ty = d.y;
  addLog(`The ${G.ship.name} drops anchor at ${d.name}.`, 'company');
}
/* A corsair alongside forces the fight (checked by checkPlayerEncounter). */
function corsairEncounter() {
  const p = G.parties.find(q => (q.corsair || (q.fleet && G.voyage && hostile(q.faction, 'player'))) && !q.engaged && U.dist(q, G.player) < 20);
  if (!p) return null;
  p.engaged = true; G.running = false;
  return { party: p, initiated: false };
}
const landedBySea = t => G.seaArrival && G.seaArrival.townId === t.id && G.day - G.seaArrival.day <= 1;
function navalAftermath(res) {
  if (!G.ship || !res.naval) return;
  if (!res.victory) { G.ship.hull = Math.max(0, G.ship.hull - 35); if (G.ship.hull <= 0) { addLog(`The ${G.ship.name} was taken by boarders and burned. You swim for it.`, 'company', true); G.ship = null; G.voyage = null; } else addLog(`The ${G.ship.name} limps away with ${G.ship.hull}% of her hull.`, 'company', true); }
  else { G.ship.hull = Math.max(10, G.ship.hull - 8); const loot = U.ri(60, 160); G.crowns += loot; G.stats.earned += loot; addLog(`The corsairs' hold yields ${loot} crowns.`, 'company'); }
}
function repairCost() { return G.ship ? Math.round((100 - G.ship.hull) * 4) : 0; }
function harbourBox(t) {
  if (!harbourTown(t)) return '';
  if (!G.ship) return `<div class="pbox row sb wrap"><span><b>Shipwright</b> <span class="dim sm">A cog to carry the company along the coast: faster than the roads, no patrols to search your wagons, ${SHIP_UPKEEP} crowns a week. Contraband landed by sea fetches 40% more.</span></span><button class="btn tiny" id="tShip" ${G.crowns >= SHIP_COST ? '' : 'disabled'}>Buy a ship (${SHIP_COST})</button></div>`;
  const dests = harbours().filter(o => o !== t);
  return `<div class="pbox"><div class="row sb wrap"><b>The ${U.esc(G.ship.name)}</b><span class="dim sm">hull ${G.ship.hull}%${G.ship.hull < 100 ? ` · <button class="btn tiny" id="tRepair" ${G.crowns >= repairCost() ? '' : 'disabled'}>Repair (${repairCost()})</button>` : ''}</span></div>
    <p class="dim sm">Sail to another harbour. Corsairs ${G.towns.some(o => o.owner === 'redtide') && hostile('redtide', 'player') ? 'of the Red Tide hunt you on these waters' : 'are rare while the Red Tide is not your enemy'}.${landedBySea(t) && G.contra ? ' You came by sea: fences here pay 40% more for your contraband.' : ''}</p>
    <div class="acts">${dests.map(o => `<button class="btn tiny" data-sail="${o.id}" ${hostile(o.owner, 'player') ? 'disabled title="Hostile port"' : ''}>${U.esc(o.name)} · ${voyageDays(t, o)}d</button>`).join('')}</div></div>`;
}
