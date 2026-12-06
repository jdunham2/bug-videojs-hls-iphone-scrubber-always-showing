'use strict';
/* Phase 3 world systems: the Saltfang Coast (ridge, pass, sea and ships), weather and daylight,
   contraband, your own keep and banner, and the day-150 crisis. Loaded after world.js. */

/* ---------- geography ---------- */
function isSea(x, y) {
  if (!W.noiseM) return false;
  const n = fbm(W.noiseM, y / 90 + 7, 3.3, 2) - 0.5, n2 = fbm(W.noiseM, x / 80 + 11, 9.1, 2) - 0.5;
  return x > 1838 + n * 70 || (x > 960 && y > 774 + n2 * 26) || (W.layout && W.layout !== 'classic' && typeof layoutSea === 'function' && layoutSea(x, y));
}
const inRidge = (x, y) => Math.abs(x - RIDGE_X) < 46;
const inPass = (x, y) => Math.abs(y - PASS_Y) < 30;
/* Anything crossing the Ashwall goes through the pass: returns a waypoint or null. */
function routeVia(o, tx, ty) {
  const side = o.x < RIDGE_X ? -1 : 1, tside = tx < RIDGE_X ? -1 : 1;
  if (side === tside) return null;
  if (inPass(o.x, o.y) && Math.abs(o.x - RIDGE_X) < 75) return { x: RIDGE_X + tside * 75, y: PASS_Y };
  return { x: RIDGE_X + side * 72, y: PASS_Y };
}
const hostileToPlayer = p => p.kind === 'rival' || !!p.hunt || hostile(p.faction, 'player');

function initEast(g) {
  g = g || G;
  g.weather = { t: 'clear', until: 3 };
  g.contra = 0;
  g.keepSite = { x: 690, y: 320, bought: false };
  g.ruins = [{ x: 1500, y: 400 }, { x: 1640, y: 470 }, { x: 1380, y: 640 }, { x: 760, y: 640 }, { x: 980, y: 420 }];
  g.indep = false;
}

/* ---------- sea trade ---------- */
function coastPoint(t) {
  const east = { x: 1872, y: t.y }, south = { x: t.x, y: 792 };
  return U.dist(t, east) < U.dist(t, south) ? east : south;
}
function seaPath(a, b) {
  const pa = coastPoint(a), pb = coastPoint(b), path = [{ x: a.x, y: a.y }, pa];
  if ((pa.x === 1872) !== (pb.x === 1872)) path.push({ x: 1872, y: 792 });
  path.push(pb, { x: b.x, y: b.y });
  return path;
}
function spawnShip(t) {
  if (G.parties.filter(p => p.kind === 'ship').length >= 5) return false;
  let bestG = null, bestS = 55;
  for (const g of GOOD_KEYS) if (t.stock[g] > bestS) { bestS = t.stock[g]; bestG = g; }
  if (!bestG) return false;
  const ports = G.towns.filter(o => o !== t && o.kind === 'port' && !o.siege && !hostile(o.owner, t.owner) && o.x > 950);
  if (t.x < 950 && !ports.length) return false;
  let dest = null, bp = 0;
  for (const o of ports.concat(G.towns.filter(o => o.name === 'Saltmarsh' && o !== t && !hostile(o.owner, t.owner)))) { const pr = priceOf(o, bestG); if (pr > bp) { bp = pr; dest = o; } }
  if (!dest || priceOf(dest, bestG) <= priceOf(t, bestG) + 1) return false;
  const amt = Math.min(40, Math.floor(t.stock[bestG] - 25));
  if (amt < 10) return false;
  t.stock[bestG] -= amt;
  addParty({ kind: 'ship', faction: t.owner, x: t.x, y: t.y, strength: 5, dest: dest.id, home: t.id, cargo: { [bestG]: amt }, path: seaPath(t, dest), wi: 1, name: `${FACTIONS[t.owner].short} merchantman` });
  return true;
}
function shipAI(p) {
  const wp = p.path[p.wi];
  if (!wp) { removeParty(p); return; }
  if (stepRaw(p, wp.x, wp.y, p.speed)) p.wi++;
  const atSea = p.wi > 1 && p.wi < p.path.length - 1;
  // corsairs prey on anyone the Red Tide is at war with
  if (atSea && p.faction !== 'redtide' && G.towns.some(t => t.owner === 'redtide') && hostile(p.faction, 'redtide') && U.chance(0.012)) {
    G.factions.redtide.treasury += 70;
    addLog(`Red Tide corsairs took a ${FACTIONS[p.faction].short} merchantman off the coast.`, 'trade', U.dist(p, G.player) < 300);
    removeParty(p); return;
  }
  if (p.wi >= p.path.length) {
    const d = townById(p.dest);
    if (d && !hostile(d.owner, p.faction)) { for (const g in p.cargo) d.stock[g] = U.clamp(d.stock[g] + p.cargo[g], 0, 220); if (G.factions[p.faction]) G.factions[p.faction].treasury += 50; }
    removeParty(p);
  }
}

/* ---------- weather and daylight ---------- */
function weatherDaily() {
  if (!G.weather) G.weather = { t: 'clear', until: 0 };
  if (G.day < G.weather.until) return;
  const r = Math.random();
  const t = r < 0.58 ? 'clear' : r < 0.84 ? 'rain' : 'fog';
  const changed = t !== G.weather.t;
  G.weather = { t, until: G.day + U.ri(1, 3) };
  if (changed && t !== 'clear') addLog(t === 'rain' ? 'Rain sweeps in. The roads turn to mud and travel slows.' : 'A thick fog rolls over the Marches. You can barely see the next hill.', 'world');
}
function weatherSpeed() { return !G || !G.weather ? 1 : G.weather.t === 'rain' ? 0.8 : G.weather.t === 'fog' ? 0.92 : 1; }
function daylight(h) {
  h = h ?? (G ? G.hour : 12);
  if (h >= 7 && h <= 18) return 1;
  if (h >= 21 || h <= 4) return 0;
  return h < 12 ? (h - 4) / 3 : (21 - h) / 3;
}
function visionRange() {
  if (!G) return VISION;
  let v = VISION;
  if (G.weather && G.weather.t === 'fog') v *= 0.6;
  v *= 0.75 + 0.25 * daylight();
  return Math.round(v);
}
const weatherWord = () => !G || !G.weather ? '' : { clear: G && daylight() < 0.3 ? 'Night' : 'Clear', rain: 'Rain', fog: 'Fog' }[G.weather.t];

/* ---------- contraband ---------- */
const sellsContra = t => t.owner === 'redtide';
function contraSellPrice(t) {
  if (sellsContra(t)) return 0;
  const base = t.owner === 'paleflame' ? 195 : t.kind === 'city' ? 160 : 125;
  return Math.round(base * (0.8 + t.prosperity / 250) * (typeof landedBySea === 'function' && landedBySea(t) ? 1.4 : 1));
}
const contraBuyPrice = t => Math.round(CONTRA.buy * (1.15 - t.prosperity / 400));

/* ---------- the keep ---------- */
const keepTown = () => G.towns.find(t => t.kind === 'keep' && t.owner === 'player');
const keepHas = up => { const k = G && G.towns && keepTown(); return !!(k && k.keep && k.keep[up]); };
const keepLevel = () => { const k = keepTown(); return k && k.keep ? Object.values(k.keep).filter(Boolean).length : 0; };
const rosterCap = () => 12 + (keepHas('barracks') ? 4 : 0);
const keepUpkeep = () => keepTown() ? Math.round((15 + keepLevel() * 10) * (typeof keepGrace === 'function' && keepGrace() ? 0.4 : 1)) : 0;
function buyKeep() {
  if (!G.keepSite || G.keepSite.bought || G.crowns < KEEP_COST) return null;
  G.crowns -= KEEP_COST;
  G.keepSite.bought = true; G.keepSite.boughtDay = G.day;
  const t = { id: G.towns.length, name: 'Greywatch', kind: 'keep', owner: 'player', founder: 'player', x: G.keepSite.x, y: G.keepSite.y, prosperity: 50, stock: {}, garrison: 4, siege: null, raidedUntil: 0,
    board: [], shop: [], recruits: [], boardDay: 1e9, shopDay: 0, recruitDay: 0, loyalty: 100, keep: { walls: false, barracks: false, yard: false, smithy: false } };
  for (const g of GOOD_KEYS) t.stock[g] = 20;
  G.towns.push(t);
  const near = nearestTown(t, o => o !== t);
  G.roads.push([t.id, near.id]); buildRoadPaths();
  addLog(`${G.company} bought the ruined watchtower of Greywatch. It is yours to rebuild.`, 'company', true);
  if (typeof OW3 !== 'undefined' && OW3.on) OW3.onTownAdded(t);
  return t;
}
function buildKeepUpgrade(k) {
  const t = keepTown(), up = KEEP_UPGRADES[k];
  if (!t || t.keep[k] || G.crowns < up.cost) return false;
  G.crowns -= up.cost; t.keep[k] = true;
  if (k === 'barracks') { t.recruitDay = 0; }
  if (k === 'smithy') { t.shopDay = 0; }
  addLog(`Greywatch: work on the ${up.name.toLowerCase()} is finished.`, 'company', true);
  gainRenown(10, 'building your keep');
  if (typeof OW3 !== 'undefined' && OW3.on) OW3.onTownAdded(t);
  return true;
}
function keepDaily() {
  const t = keepTown(); if (!t) return;
  if (t.keep.walls && t.garrison < 14) t.garrison++;
  if (t.keep.yard) for (const m of alive()) if (m.reserve) gainXp(m, 12);
  if (!t.keep.barracks) { t.recruits = []; t.recruitDay = G.day + 1; }
  if (!t.keep.smithy) { t.shop = []; t.shopDay = G.day + 1; }
  // an undefended keep tempts brigands
  if (!t.keep.walls && t.garrison < 6 && U.chance(0.03) && G.crowns > 200) {
    const lost = Math.min(G.crowns, U.ri(60, 160)); G.crowns -= lost;
    addLog(`Brigands slipped into Greywatch and stole ${lost} crowns from the strongroom. Walls would help.`, 'company', true);
  }
}

/* ---------- your own banner ---------- */
function canRaiseBanner() { return !!keepTown() && keepLevel() >= 3 && (G.renown || 0) >= 320 && !G.indep; }
function raiseBanner() {
  if (!canRaiseBanner()) return false;
  G.indep = true; FACTIONS.player.name = G.company;
  initPlayerDiplomacy();
  for (const f of MAJOR) changeRep(f, -10);
  addLog(`${G.company} raises its own banner over Greywatch. The great houses take note, and not kindly.`, 'war', true);
  gainRenown(40, 'a banner of your own');
  return true;
}
function canAssault(t) { return G.indep && t.owner !== 'player' && (MAJOR.includes(t.owner) || t.owner === 'thehorde' || t.owner === 'northmen') && !t.siege && U.dist(t, G.player) < 12; }
function assaultParty(t) {
  // a big garrison falls back into the streets once the wall is lost: a two-stage assault
  return addParty({ kind: 'garrison', faction: t.owner, x: t.x, y: t.y, strength: Math.max(3, t.garrison + 2), townId: t.id, speed: 0, name: `${t.name} garrison`, stage: 1, stageMaps: t.garrison >= 6 ? ['siege', 'village'] : null });
}
function captureTown(t) {
  if (!t) return;
  const old = t.owner;
  t.owner = 'player'; t.garrison = 4; t.loyalty = 25; t.board = []; t.siege = null;
  if (typeof addDeed !== 'undefined') { addDeed(t, 10, 12); for (const n of notablesOf(t)) if (n.trait !== 'fearful') changeOpinion(n, -25); }
  if (G.factions[old]) G.factions[old].lostTowns++;
  if (MAJOR.includes(old)) { G.rep[old] = Math.min(G.rep[old], -60); if (G.pdiplo) G.pdiplo[old] = 'war'; }
  ensureRealm(t);
  addLog(`${t.name} has fallen to ${G.company}! Your banner flies over its gate.`, 'war', true);
  if (typeof Cine !== 'undefined') Cine.queue('fall', t, `${t.name} is yours`);
  gainRenown(30, 'taking a town');
}

/* ---------- the crisis ---------- */
function crisisDaily() {
  if (!G.crisisType) G.crisisType = U.pick(['horde', 'plague']);
  if (G.crisisType === 'none') return;
  if (!G.crisis && G.day === CRISIS_DAY - 10) addLog(G.crisisType === 'horde' ? 'Shepherds flee the northern crags, babbling of drums under the mountain and a tide of orcs.' : 'Travellers speak of a coughing sickness in the south, and of the dead that do not stay down.', 'rumor', true);
  if (!G.crisis && G.day >= CRISIS_DAY) { if (G.crisisType === 'horde') startHorde(); else startPlague(); }
  const C = G.crisis;
  if (!C || !C.active) return;
  if (C.type === 'horde') {
    const parties = G.parties.filter(p => p.faction === 'thehorde'), towns = G.towns.filter(t => t.owner === 'thehorde');
    if (C.spawned < 6 && G.day - C.lastSpawn >= 8) { spawnHordeHost(); }
    if (!parties.length && !towns.length && C.spawned >= 3) endCrisis('The Ashen Horde is broken. The Marches breathe again.');
  } else {
    const pits = G.parties.filter(p => p.kind === 'pit'), sick = G.towns.filter(t => t.plague);
    const here = G.player.goal && G.player.goal.type === 'town' && G.player.goal.arrived && townById(G.player.goal.id);
    if (here && here.plague && U.chance(0.12) && alive().length) { const m = U.pick(alive()); injure(m, 'Grey Plague', U.ri(4, 7), { melee: -10, ranged: -10, mhp: -12 }); addLog(`${m.name} caught the Grey Plague in ${here.name}.`, 'company', true); }
    // factions burn pits near their own towns, slowly
    for (const pit of pits) { const t = nearestTown(pit, o => MAJOR.includes(o.owner)); if (t && U.dist(t, pit) < 260 && U.chance(0.025)) { addLog(`${FACTIONS[t.owner].name} put a plague pit ${regionName(pit)} to the torch.`, 'world', true); removeParty(pit); } }
    if (!pits.length) for (const t of sick) if (U.chance(0.15)) { t.plague = false; addLog(`The plague has burned out in ${t.name}.`, 'world'); }
    if (!pits.length && !G.towns.some(t => t.plague)) endCrisis('The last plague pit is ash and the sickness has passed.');
  }
}
function startHorde() {
  G.crisis = { type: 'horde', active: true, start: G.day, spawned: 0, lastSpawn: 0, playerWins: 0 };
  for (let i = 0; i < MAJOR.length; i++) for (let j = i + 1; j < MAJOR.length; j++) if (diplo(MAJOR[i], MAJOR[j]) === 'war') setDiplo(MAJOR[i], MAJOR[j], 'peace');
  addLog('THE ASHEN HORDE has come down from the crags! Every banner in the Marches sets aside its quarrels.', 'war', true);
  for (let i = 0; i < 3; i++) spawnHordeHost();
}
function spawnHordeHost() {
  const C = G.crisis;
  const src = G.towns.find(t => t.owner === 'thehorde');
  const pt = src ? { x: src.x, y: src.y } : U.pick([{ x: RIDGE_X, y: 40 }, { x: 1120, y: 40 }, { x: 1420, y: 50 }, { x: 900, y: 40 }]);
  const target = pickWarTarget('thehorde', pt);
  if (!target) return;
  addParty({ kind: 'warband', faction: 'thehorde', x: pt.x + U.ri(-20, 20), y: pt.y + U.ri(0, 20), strength: U.ri(20, 28), target: { type: 'town', id: target.id }, name: 'Horde host' });
  C.spawned++; C.lastSpawn = G.day;
  addLog(`A host of the Ashen Horde marches on ${target.name}.`, 'war', true);
}
function startPlague() {
  G.crisis = { type: 'plague', active: true, start: G.day };
  const first = U.shuffle(G.towns.filter(t => t.kind !== 'keep')).slice(0, 2);
  for (const t of first) t.plague = true;
  for (let i = 0; i < 3; i++) {
    const near = U.pick(first);
    let pt = null;
    for (let k = 0; k < 40 && !pt; k++) { const a = Math.random() * 6.28, r = U.ri(70, 160), x = near.x + Math.cos(a) * r, y = near.y + Math.sin(a) * r; if (x > 30 && y > 30 && x < WORLD_W - 60 && y < WORLD_H - 40 && terrainAt(x, y) !== 'sea' && !inRidge(x, y)) pt = { x, y }; }
    addParty({ kind: 'pit', faction: 'blight', x: (pt || near).x, y: (pt || near).y, strength: U.ri(7, 10) });
  }
  addLog(`THE GREY PLAGUE has broken out in ${first.map(t => t.name).join(' and ')}. Plague pits fester nearby, and the Hollow walk.`, 'war', true);
}
function plagueTown(t) {
  t.prosperity = Math.max(5, t.prosperity - 0.9);
  if (U.chance(0.2)) t.garrison = Math.max(1, t.garrison - 1);
  for (const [a, b] of roadPairs()) {
    const o = a === t.id ? townById(b) : b === t.id ? townById(a) : null;
    if (o && !o.plague && o.kind !== 'keep' && U.chance(G.parties.some(p => p.kind === 'pit') ? 0.035 : 0.01)) { o.plague = true; addLog(`The plague has reached ${o.name}.`, 'world', true); }
  }
}
function endCrisis(msg) {
  const C = G.crisis; C.active = false; C.ended = G.day;
  addLog(msg, 'war', true);
  const bonus = 40 + (C.playerWins || 0) * 20 + (C.pitsBurned || 0) * 20;
  gainRenown(bonus, 'the crisis');
  if ((C.playerWins || 0) + (C.pitsBurned || 0) >= 2) for (const m of alive()) addHistory(m, C.type === 'horde' ? 'Stood against the Ashen Horde' : 'Burned the plague pits');
}

/* ---------- saves from before the coast existed ---------- */
function migrateV3(g) {
  if (g.v3) return g;
  const prev = G; G = g;
  g.v3 = true;
  for (const d of TOWNS) if (!g.towns.some(t => t.name === d.name)) {
    const t = { id: g.towns.length, name: d.name, kind: d.kind, owner: d.owner, x: d.x, y: d.y, prosperity: U.ri(55, 70), stock: {}, garrison: TOWN_KINDS[d.kind].garrison, siege: null, raidedUntil: 0, board: [], shop: [], recruits: [], boardDay: 0, shopDay: 0, recruitDay: 0, founder: d.owner, loyalty: 70 };
    for (const k of GOOD_KEYS) t.stock[k] = 30 + ((TOWN_KINDS[d.kind].prod[k] || 0) * 9);
    g.towns.push(t);
  }
  for (const f of MAJOR.concat(['thehorde', 'blight', 'player'])) if (!g.factions[f]) g.factions[f] = { treasury: 300, warband: null, lostTowns: 0, wonTowns: 0 };
  for (const f of EAST) { if (!g.leaders[f]) g.leaders[f] = newLeader(f); if (g.rep[f] == null) g.rep[f] = 0; }
  for (const a of MAJOR) for (const b of MAJOR) if (a < b && g.rel[pairKey(a, b)] == null) { g.rel[pairKey(a, b)] = 0; g.diplo[pairKey(a, b)] = 'peace'; }
  g.diplo[pairKey('redtide', 'paleflame')] = 'war'; g.rel[pairKey('redtide', 'paleflame')] = -60; g.warSince[pairKey('redtide', 'paleflame')] = g.day;
  initEast(g);
  initTerrain();
  g.roads = buildRoads(); buildRoadPaths();
  G = prev;
  return g;
}
