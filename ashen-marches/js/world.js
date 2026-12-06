'use strict';
/* The living world: state, generation, the hourly/daily simulation, economy, faction AI,
   bandits and beasts, contracts, rivals and the player's company upkeep. */

let G = null;                       // the whole saveable game state
const W = { noiseE: null, noiseM: null, terrainCache: null }; // runtime caches (not saved)

const nid = () => G.nextId++;
const hourAbs = () => (G.day - 1) * 24 + G.hour;
const townById = id => G.towns.find(t => t.id === id);
const partyById = id => G.parties.find(p => p.id === id);
const rivalById = id => G.rivals.find(r => r.id === id);
const mercById = id => G.roster.find(m => m.id === id);
const alive = () => G.roster.filter(m => m.alive);

function addLog(text, kind, important) {
  G.log.unshift({ d: G.day, h: G.hour, t: text, k: kind || 'world' });
  if (G.log.length > 160) G.log.length = 160;
  if (important && typeof UI !== 'undefined') UI.toast(text, kind);
  if (important && kind === 'war' && typeof timelineNote !== 'undefined') timelineNote(text);
}

/* ---------- Items & mercs ---------- */
function makeItem(base) { return { id: nid(), base }; }
const idef = it => it ? itemDef(it) : null;

function rangeVal(v) { return Array.isArray(v) ? U.ri(v[0], v[1]) : v; }

function makeMerc(bgKey, level) {
  const bg = BACKGROUNDS[bgKey];
  const m = {
    id: nid(), name: U.pick(FIRST) + ' ' + U.pick(LAST), bg: bgKey, level: 1, xp: 0,
    base: { mhp: rangeVal(bg.hp), melee: rangeVal(bg.melee), ranged: rangeVal(bg.ranged), def: rangeVal(bg.def), resolve: rangeVal(bg.resolve), move: 4 },
    traits: [], perks: [], perkPts: 0, injuries: [], scars: [], history: [], kills: 0, battles: 0, mood: U.ri(58, 72),
    wage: bg.wage + U.ri(-1, 3), looks: newLook('human', 'player'), alive: true, joined: G.day,
    weapon: makeItem(U.pick(bg.weapon)), armor: makeItem(bg.armor), helmet: bg.helmet !== 'none' ? makeItem(bg.helmet) : null, shield: null,
  };
  if (!ITEMS[m.weapon.base].twoHand && U.chance(bgKey === 'deserter' || bgKey === 'sellsword' ? 0.6 : 0.2)) m.shield = makeItem(U.chance(0.5) ? 'buckler' : 'kite');
  if (U.chance(0.6)) m.traits.push(U.pick(bg.traits));
  const extra = U.pick(STARTING_TRAITS.filter(t => !m.traits.includes(t)));
  if (!m.traits.length || U.chance(0.55)) m.traits.push(extra);
  if (m.traits.includes('brave') && m.traits.includes('cowardly')) m.traits = m.traits.filter(t => t !== 'cowardly');
  if (m.traits.includes('greedy')) m.wage = Math.round(m.wage * 1.25);
  for (let l = 1; l < (level || 1); l++) { m.xp = XP_LEVELS[l]; levelUp(m, true); }
  m.hp = mstat(m, 'mhp');
  return m;
}

function hireCost(m) {
  let gear = 0; for (const s of ['weapon', 'armor', 'helmet', 'shield']) if (m[s]) gear += itemValue(m[s]);
  return Math.round(m.wage * 7 + gear * 0.35 + (m.level - 1) * 60);
}

function modsOf(m) {
  const list = [];
  for (const t of m.traits) list.push(TRAITS[t].mods);
  for (const p of m.perks) list.push(PERKS[p].mods);
  for (const i of m.injuries) list.push(i.mods);
  for (const s of m.scars) list.push(s.mods);
  for (const g of gearMods(m)) list.push(g);
  if (typeof setBonuses === 'function') for (const b of setBonuses(m)) list.push(b);
  if (typeof specMods === 'function') for (const b of specMods(m)) list.push(b);
  return list;
}
function mstat(m, stat) {
  if (stat === 'armor') return (m.armor ? itemDef(m.armor).armor : 0) + (m.perks.includes('ironskin') ? 3 : 0);
  if (stat === 'helm') return (m.helmet ? itemDef(m.helmet).armor : 0) + (m.perks.includes('ironskin') ? 3 : 0);
  if (stat === 'shield') return m.shield ? Math.round(itemDef(m.shield).def * (m.perks.includes('shieldexp') ? 1.5 : 1)) : 0;
  if (stat === 'mfat') {
    const wt = (m.weapon ? GEAR_WEIGHT[m.weapon.base] || 0 : 0) + (m.armor ? GEAR_WEIGHT[m.armor.base] || 0 : 0) + (m.helmet ? GEAR_WEIGHT[m.helmet.base] || 0 : 0) + (m.shield ? GEAR_WEIGHT[m.shield.base] || 0 : 0);
    let v = (m.base.mfat ?? 100) - wt; for (const md of modsOf(m)) v += md.mfat || 0;
    return Math.max(40, v);
  }
  let v = m.base[stat] || 0;
  for (const md of modsOf(m)) v += md[stat] || 0;
  if (stat === 'move') v = U.clamp(v, 2, 7);
  if (stat === 'mhp') v = Math.max(10, v);
  return v;
}

function levelUp(m, silent) {
  m.level++;
  m.base.mhp += 4; m.base.melee += 2; m.base.ranged += 2; m.base.resolve += 2; m.base.mfat = (m.base.mfat ?? 100) + 2;
  if (m.level % 2 === 0) m.base.def += 1;
  m.perkPts++;
  if (!silent) addLog(`${m.name} reached level ${m.level}.`, 'company');
}
function gainXp(m, xp) {
  m.xp += xp;
  let ups = 0;
  while (m.level < XP_LEVELS.length && m.xp >= XP_LEVELS[m.level]) { levelUp(m); ups++; }
  return ups;
}
/* A perk needs the level for its tier and, above tier 1, a perk one tier lower in the same branch. */
function perkReq(m, k) {
  const P = PERKS[k];
  if (m.level < PERK_TIER_LEVEL[P.tier]) return `Needs level ${PERK_TIER_LEVEL[P.tier]}`;
  if (P.tier > 1 && !m.perks.some(o => PERKS[o] && PERKS[o].br === P.br && PERKS[o].tier === P.tier - 1)) return `Needs a tier ${P.tier - 1} ${PERK_BRANCHES[P.br]} perk`;
  return null;
}
function perkChoices(m) {
  return Object.keys(PERKS).filter(k => !m.perks.includes(k) && !perkReq(m, k));
}
const respecCost = m => 60 + m.level * 40;
function respec(m) {
  m.perkPts += m.perks.length; m.perks = [];
  m.hp = Math.min(m.hp, mstat(m, 'mhp'));
}

/* ---------- Bonds between mercs ---------- */
function bond(a, b, amt) {
  if (!a || !b || a === b) return;
  a.bonds = a.bonds || {}; b.bonds = b.bonds || {};
  const before = a.bonds[b.id] || 0;
  const v = U.clamp(before + amt, -100, 100);
  a.bonds[b.id] = v; b.bonds[a.id] = v;
  if (before < 30 && v >= 30) { addLog(`${a.name} and ${b.name} have become friends.`, 'company'); addHistory(a, `Friends with ${b.name}`); addHistory(b, `Friends with ${a.name}`); }
  if (before > -30 && v <= -30) { addLog(`${a.name} and ${b.name} can't stand each other.`, 'company'); }
}
const bondOf = (a, b) => (a.bonds && a.bonds[b.id]) || 0;
function friendsOf(m) { return alive().filter(o => bondOf(m, o) >= 30); }
function rivalsOf(m) { return alive().filter(o => bondOf(m, o) <= -30); }

/* ---------- Renown ---------- */
function renownRank(v) { let r = RENOWN_RANKS[0]; for (const x of RENOWN_RANKS) if ((v ?? G.renown) >= x[0]) r = x; return r[1]; }
function renownTier() { let i = 0; RENOWN_RANKS.forEach((x, j) => { if (G.renown >= x[0]) i = j; }); return i; }
function gainRenown(n, why) {
  const before = renownRank(G.renown);
  G.renown = Math.max(0, (G.renown || 0) + n);
  const after = renownRank(G.renown);
  if (after !== before && n > 0) addLog(`${G.company} is now ${after.toLowerCase()} across the Marches${why ? ' (' + why + ')' : ''}. Better work and better recruits will come.`, 'company', true);
}

function moodWord(v) { return v >= 80 ? 'Elated' : v >= 60 ? 'Content' : v >= 40 ? 'Uneasy' : v >= 20 ? 'Angry' : 'Mutinous'; }
function changeMood(m, amt) {
  if (amt < 0 && m.traits.includes('loyal')) amt = Math.round(amt / 2);
  m.mood = U.clamp(m.mood + amt, 0, 100);
}
function addHistory(m, tag) { if (!m.history.includes(tag)) m.history.push(tag); if (m.history.length > 12) m.history.shift(); }

/* ---------- Terrain ---------- */
function initTerrain() {
  if (typeof prepLayout === 'function') prepLayout();
  W.noiseE = makeNoise(G.seed);
  W.noiseM = makeNoise(G.seed * 7 + 13);
  W.terrainCache = null;
}
function elevAt(x, y) {
  let e = fbm(W.noiseE, x / 210, y / 210, 4) + (x / WORLD_W) * 0.16 - (y / WORLD_H) * 0.05;
  // flatten ground around towns so settlements sit on workable land
  // the Ashwall ridge, broken by a single pass
  const rk = Math.max(0, 1 - Math.abs(x - RIDGE_X) / 60);
  if (rk > 0) e += rk * 0.42 * (1 - Math.max(0, 1 - Math.abs(y - PASS_Y) / 48));
  if (W.layout && W.layout !== 'classic') e = layoutElev(x, y, e);
  for (const t of W.townPts || TOWNS) { const d = Math.hypot(t.x - x, t.y - y); if (d < 60) e = U.lerp(0.45, e, d / 60); }
  return e;
}
const moistAt = (x, y) => fbm(W.noiseM, x / 170 + 40, y / 170 + 40, 3);
function rawTerrain(x, y) {
  if (isSea(x, y)) return 'sea';
  const e = elevAt(x, y), m = moistAt(x, y);
  if (e > 0.72) return 'mountain';
  if (e > 0.62) return 'hills';
  if (m > 0.6 && e < 0.5) return 'swamp';
  if (m > 0.5) return 'forest';
  return 'plains';
}
function terrainAt(x, y) {
  if (!W.terrainCache) W.terrainCache = new Map();
  const k = ((x / 8) | 0) + ',' + ((y / 8) | 0);
  let t = W.terrainCache.get(k);
  if (!t) { t = rawTerrain(((x / 8) | 0) * 8 + 4, ((y / 8) | 0) * 8 + 4); W.terrainCache.set(k, t); }
  return t;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = U.clamp(t, 0, 1);
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function onRoad(x, y) {
  for (const path of G.roadPaths || []) if (Array.isArray(path)) for (let i = 0; i < path.length - 1; i++) { const A = path[i], B = path[i + 1]; if (segDist(x, y, A.x, A.y, B.x, B.y) < 9) return true; }
  return false;
}
const T_SPEED = { plains: 1, forest: 0.72, hills: 0.75, swamp: 0.55, mountain: 0.45, sea: 0.08 };
function speedAt(x, y) {
  if (onRoad(x, y)) return G && G.landState && W.layout && W.layout !== 'classic' ? layoutSeasonSpeed(x, y, 1.3, true) : 1.3;
  if (inRidge(x, y) && !inPass(x, y)) return 0.16;
  let sp = T_SPEED[terrainAt(x, y)];
  if (sp === T_SPEED.sea && W.layout && W.layout !== 'classic') sp = layoutSeaSpeed();
  return W.layout && W.layout !== 'classic' && G.landState ? layoutSeasonSpeed(x, y, sp, false) : sp;
}

/* Roads: a spanning tree on each side of the ridge, joined through the pass. */
function buildRoads() {
  const mst = ids => {
    const inTree = [ids[0]], edges = [];
    while (inTree.length < ids.length) {
      let best = null;
      for (const a of inTree) for (const b of ids) if (!inTree.includes(b)) { const d = U.dist(G.towns[a], G.towns[b]); if (!best || d < best[2]) best = [a, b, d]; }
      inTree.push(best[1]); edges.push([best[0], best[1]]);
    }
    return edges;
  };
  const west = G.towns.filter(t => t.x < RIDGE_X && t.kind !== 'keep').map(t => t.id), east = G.towns.filter(t => t.x >= RIDGE_X).map(t => t.id);
  const edges = mst(west).concat(east.length ? mst(east) : []);
  for (const [a, b] of [[0, 2], [3, 5], [5, 6], [3, 4]]) if (G.towns[a] && G.towns[b] && !edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a))) edges.push([a, b]);
  if (east.length) {
    const PW = { x: RIDGE_X - 70, y: PASS_Y }, PE = { x: RIDGE_X + 70, y: PASS_Y };
    const w = west.slice().sort((a, b) => U.dist(G.towns[a], PW) - U.dist(G.towns[b], PW))[0];
    const e = east.slice().sort((a, b) => U.dist(G.towns[a], PE) - U.dist(G.towns[b], PE))[0];
    edges.push([w, e]);
  }
  return typeof layoutRoads === 'function' ? layoutRoads(edges) : edges;
}
function buildRoadPaths() {
  const PW = { x: RIDGE_X - 70, y: PASS_Y }, PE = { x: RIDGE_X + 70, y: PASS_Y };
  G.roadPaths = G.roads.map(([a, b]) => {
    const A = G.towns[a], B = G.towns[b];
    if ((A.x < RIDGE_X) !== (B.x < RIDGE_X)) { const [wA, eB] = A.x < RIDGE_X ? [A, B] : [B, A]; return [{ x: wA.x, y: wA.y }, PW, PE, { x: eB.x, y: eB.y }]; }
    return [{ x: A.x, y: A.y }, { x: B.x, y: B.y }];
  });
}

/* ---------- Diplomacy ---------- */
const pairKey = (a, b) => a < b ? a + '|' + b : b + '|' + a;
function diplo(a, b) { return G.diplo[pairKey(a, b)] || 'peace'; }
function hostile(a, b) {
  if (a === b) return false;
  if (a === 'player' || b === 'player') {
    const o = a === 'player' ? b : a;
    if (o === 'northmen') return !(typeof northTruce === 'function' && northTruce('player'));
    if (o === 'bandits' || o === 'beasts' || o === 'thehorde' || o === 'blight') return true;
    if (G.indep && G.pdiplo && G.pdiplo[o]) return G.pdiplo[o] === 'war';
    return (G.rep[o] || 0) <= -40;
  }
  if (a === 'northmen' || b === 'northmen') return !(typeof northTruce === 'function' && northTruce(a === 'northmen' ? b : a));
  if (a === 'thehorde' || b === 'thehorde' || a === 'blight' || b === 'blight') return true;
  if ((a === 'bandits' && b === 'beasts') || (a === 'beasts' && b === 'bandits')) return false;
  if (a === 'bandits' || b === 'bandits' || a === 'beasts' || b === 'beasts') return true;
  return diplo(a, b) === 'war';
}
function setDiplo(a, b, state, why) {
  const k = pairKey(a, b), old = G.diplo[k] || 'peace';
  if (old === state) return;
  G.diplo[k] = state;
  if (typeof recordDiplo === 'function') recordDiplo(a, b, state);
  const A = FACTIONS[a].name, B = FACTIONS[b].name;
  if (state === 'war') { G.rel[k] = Math.min(G.rel[k], -50); G.warSince[k] = G.day; addLog(`${A} has declared war on ${B}${why ? ' ' + why : ''}.`, 'war', true); }
  else if (state === 'peace') { G.rel[k] = -10; addLog(`${A} and ${B} have signed a truce.`, 'war', true); }
  else if (state === 'alliance') { G.rel[k] = Math.max(G.rel[k], 40); addLog(`${A} and ${B} have sealed an alliance.`, 'war', true); }
}
function changeRep(f, amt, why) {
  if (!FACTIONS[f] || !MAJOR.includes(f)) return;
  const before = G.rep[f];
  G.rep[f] = U.clamp(before + amt, -100, 100);
  if (before > -40 && G.rep[f] <= -40) addLog(`${FACTIONS[f].name} now considers your company an enemy${why ? ' (' + why + ')' : ''}.`, 'company', true);
  if (before <= -40 && G.rep[f] > -40) addLog(`${FACTIONS[f].name} no longer hunts your company.`, 'company', true);
}

/* ---------- Economy ---------- */
function priceOf(town, g) {
  const s = Math.max(town.stock[g], 3);
  return Math.max(1, Math.round(GOODS[g].base * U.clamp(Math.pow(40 / s, 0.65), 0.45, 3.6)));
}
function sellPriceOf(town, g) { return Math.max(1, Math.floor(priceOf(town, g) * 0.82)); }
function avgPrice(g) { return U.sum(G.towns, t => priceOf(t, g)) / G.towns.length; }
function foodPrice(town) { return Math.max(1, Math.round(priceOf(town, 'grain') / 2.6 * (typeof notableDiscount !== 'undefined' && G.notables ? notableDiscount(town, 'mayor') : 1))); }
function gearFactor(town, base) {
  const it = ITEMS[base];
  const g = (base === 'bow' || base === 'crossbow') ? 'timber' : (it.slot === 'helmet' && base === 'hood') ? 'salt' : 'iron';
  // blend local price with the regional mean: shortages ripple outward
  const local = priceOf(town, g), region = avgPrice(g);
  return U.clamp((local * 0.6 + region * 0.4) / GOODS[g].base, 0.7, 2.8);
}
const _iv = x => typeof x === 'string' ? ITEMS[x].value : itemValue(x), _ib = x => typeof x === 'string' ? x : x.base;
function itemBuyPrice(town, x) { return Math.round(_iv(x) * gearFactor(town, _ib(x)) * (keepHas('smithy') ? 0.8 : 1) * (typeof notableDiscount !== 'undefined' ? notableDiscount(town, 'guildmaster') : 1)); }
function itemSellPrice(town, x) { return Math.max(1, Math.round(_iv(x) * 0.42 * Math.min(1.6, gearFactor(town, _ib(x))))); }
function cargoUsed() { return (G.contra || 0) + U.sum(GOOD_KEYS, g => G.cargo[g]) + U.sum(G.contracts.filter(c => c.type === 'delivery' && c.status === 'active'), c => c.qty); }
const cargoCap = () => 15 + 15 * (G.wagons || 1);
const WAGON_COST = 350;
const stakeCost = t => Math.round(380 + t.prosperity * 4);

function townDaily(t) {
  const k = TOWN_KINDS[t.kind];
  const pros = 0.45 + t.prosperity / 110;
  const raided = t.raidedUntil > G.day, sieged = !!t.siege;
  let short = 0;
  for (const g of GOOD_KEYS) {
    let prod = ((k.prod[g] || 0) + industryProd(t, g)) * seasonProd(g) * pros * (raided ? 0.25 : 1) * (sieged ? 0.15 : 1) * (t.revolt ? 0.3 : 1);
    const cons = (k.cons[g] || 0) * (0.6 + t.prosperity / 250) + 0.15 + industryCons(t, g);
    t.stock[g] = U.clamp(t.stock[g] + prod - cons + U.rf(-0.6, 0.6), 0, 220);
    if (t.stock[g] > 110) t.stock[g] -= (t.stock[g] - 110) * 0.12; // gluts rot, rust or get stolen
    if (t.stock[g] < 2 && (k.cons[g] || 0) > 0.7) short++;
  }
  // lords with coin ship in what their towns lack
  const F0 = G.factions[t.owner];
  if (MAJOR.includes(t.owner) && F0 && F0.treasury > 200 && !sieged) for (const g of GOOD_KEYS) if ((k.cons[g] || 0) > 0.7 && t.stock[g] < 6) { t.stock[g] += 8; F0.treasury -= Math.round(GOODS[g].base * 4); }
  if (short) t.prosperity -= short * 0.4;
  else if (!raided && !sieged) t.prosperity += t.prosperity < 50 ? 0.8 : 0.4;
  if (sieged) t.prosperity -= 1;
  t.prosperity = U.clamp(t.prosperity, 5, 100);
  // garrison
  const f = G.factions[t.owner];
  const maxG = Math.round(k.garrison * (0.6 + t.prosperity / 140));
  if (!sieged && t.garrison < maxG && (f.treasury >= 6 || t.owner === 'player')) { t.garrison++; if (t.owner !== 'player') f.treasury -= 6; }
  if (t.plague) plagueTown(t);
  // caravans
  const caravans = G.parties.filter(p => p.kind === 'caravan' && !p.own).length;
  if (!sieged && caravans < 12 && U.chance(t.owner === 'guild' ? 0.55 : 0.32)) spawnCaravan(t);
  // refresh services
  if (G.day >= t.boardDay) { genBoard(t); t.boardDay = G.day + U.ri(5, 7); }
  if (G.day >= t.shopDay) { genShop(t); t.shopDay = G.day + U.ri(6, 9); }
  if (G.day >= t.recruitDay && (t.owner === 'player' || U.dist(t, G.player) < 350)) { genRecruits(t); t.recruitDay = G.day + U.ri(6, 8); } // far towns draw recruits on your next visit
}

function spawnCaravan(t) {
  if (!MAJOR.includes(t.owner)) return;
  if (t.kind === 'port' && U.chance(0.45) && spawnShip(t)) return;
  let bestG = null, bestS = 55;
  for (const g of GOOD_KEYS) if (t.stock[g] > bestS) { bestS = t.stock[g]; bestG = g; }
  if (!bestG) return;
  let dest = null, bestP = 0;
  for (const o of G.towns) {
    if (o === t || o.siege || hostile(o.owner, t.owner)) continue;
    const p = priceOf(o, bestG) - U.dist(o, t) / 120;
    if (p > bestP) { bestP = p; dest = o; }
  }
  if (!dest || priceOf(dest, bestG) <= priceOf(t, bestG) + 2) return;
  const amt = Math.min(30, Math.floor(t.stock[bestG] - 30));
  if (amt < 8) return;
  t.stock[bestG] -= amt;
  addParty({ kind: 'caravan', faction: t.owner, x: t.x, y: t.y, strength: U.ri(4, 6), dest: dest.id, home: t.id, cargo: { [bestG]: amt },
    name: `${FACTIONS[t.owner].short} caravan` });
}

function genShop(t) {
  const k = TOWN_KINDS[t.kind];
  const smith = k.smith || (t.keep && t.keep.smithy);
  const n = smith ? U.ri(6, 8) : U.ri(3, 5);
  const pool = smith ? SHOP_POOL : SHOP_POOL.filter(b => ITEMS[b].value < 200);
  t.shop = []; for (let i = 0; i < n; i++) t.shop.push(makeQItem(U.pick(pool), (smith ? 0.05 : -0.08) + (t.prosperity - 60) / 400));
}
const RECRUIT_BIAS = { city: ['sellsword', 'noble', 'thief', 'brawler'], farm: ['farmhand', 'farmhand', 'monk', 'hunter'], mine: ['brawler', 'deserter', 'farmhand'], lumber: ['hunter', 'hunter', 'farmhand'], port: ['thief', 'brawler', 'deserter'], fort: ['deserter', 'brawler'], keep: ['sellsword', 'deserter', 'hunter', 'farmhand', 'noble'] };
function genRecruits(t) {
  const n = U.ri(2, 4); t.recruits = [];
  for (let i = 0; i < n; i++) {
    const bg = U.chance(0.7) ? U.pick(RECRUIT_BIAS[t.kind]) : U.pick(Object.keys(BACKGROUNDS));
    const tier = G.renown != null ? renownTier() : 0;
    t.recruits.push(makeMerc(bg, U.chance(0.2 + tier * 0.15) ? Math.min(4, 2 + (U.chance(tier * 0.2) ? 1 : 0)) : 1));
  }
}

/* ---------- Parties ---------- */
function addParty(o) {
  const p = Object.assign({ id: nid(), x: 0, y: 0, strength: 5, state: 'move', target: null, home: null, rivalId: null, ignoreUntil: 0, born: G.day }, o);
  p.speed = p.speed || PARTY_KINDS[p.kind].speed;
  if (!p.name) p.name = PARTY_KINDS[p.kind].label;
  G.parties.push(p);
  return p;
}
function removeParty(p) {
  G.parties = G.parties.filter(q => q !== p);
  for (const t of G.towns) if (t.siege && t.siege.by === p.id) t.siege = null;
  if (p.rivalId) { const r = rivalById(p.rivalId); if (r && r.partyId === p.id) r.partyId = null; }
  for (const f of MAJOR) if (G.factions[f].warband === p.id) G.factions[f].warband = null;
}
function partyPower(p) { return Math.max(0.5, p.strength) * PARTY_KINDS[p.kind].q * FACTIONS[p.faction].quality * furyMult(p.faction); }
function playerPower() {
  return U.sum(alive(), m => (1 + (m.level - 1) * 0.22) * (0.4 + 0.6 * m.hp / mstat(m, 'mhp')) * 1.35) + 0.5;
}
function partyLabel(p) {
  if (p.rivalId) { const r = rivalById(p.rivalId); if (r) return `${r.name}'s ${p.kind === 'camp' ? 'camp' : 'band'}`; }
  if ((p.kind === 'patrol' || p.kind === 'warband') && !p.vassal && !p.hired) return `${FACTIONS[p.faction].short} ${PARTY_KINDS[p.kind].label.toLowerCase()}`;
  return p.name;
}
function strengthWord(p) {
  const r = partyPower(p) / playerPower();
  return r < 0.5 ? 'Weak' : r < 0.85 ? 'Manageable' : r < 1.2 ? 'Even match' : r < 1.7 ? 'Dangerous' : 'Overwhelming';
}
function randomLand(minTownDist) {
  for (let i = 0; i < 200; i++) {
    const x = U.ri(60, WORLD_W - 60), y = U.ri(60, WORLD_H - 60);
    const tt = terrainAt(x, y);
    if (tt === 'mountain' || tt === 'sea' || inRidge(x, y)) continue;
    if (G.towns.every(t => U.dist(t, { x, y }) > minTownDist) && U.dist(G.player, { x, y }) > 140) return { x, y };
  }
  return { x: U.ri(100, WORLD_W - 100), y: U.ri(100, WORLD_H - 100) };
}
function nearestTown(pt, filter) {
  let best = null, bd = 1e9;
  for (const t of G.towns) { if (filter && !filter(t)) continue; const d = U.dist(t, pt); if (d < bd) { bd = d; best = t; } }
  return best;
}
function regionName(pt) { const t = pt && finite(pt.x) && nearestTown(pt); return t ? (U.dist(t, pt) < 40 ? 'at ' : 'near ') + t.name : 'somewhere in the Marches'; }
function shortLabel(p) {
  if (p.kind === 'raiders') return p.faction === 'bandits' ? 'brigand raiders' : FACTIONS[p.faction].short + ' raiders';
  if (p.kind === 'camp') return 'a brigand camp';
  if (p.kind === 'wolves') return 'a direwolf pack';
  if (p.kind === 'den') return 'a direwolf den';
  if (p.kind === 'rival') return 'a vengeful band';
  return `${FACTIONS[p.faction].short} ${PARTY_KINDS[p.kind].label.toLowerCase()}`;
}

function makeRival(faction) {
  const used = new Set(G.rivals.map(r => r.name));
  let name;
  for (let i = 0; i < 20; i++) { name = faction ? U.pick(OFFICER_FIRST) + ' ' + U.pick(LAST) : U.pick(RIVAL_FIRST) + ' ' + U.pick(RIVAL_EPITHET); if (!used.has(name)) break; }
  const look = faction ? TROOPS[FACTIONS[faction].troops[0][0]].look : 'bandit';
  const r = { id: nid(), name, level: 1, alive: true, escapes: 0, wins: 0, scars: [], partyId: null, vengeanceDay: null, look: newLook(faction === 'blackmaw' ? 'orc' : 'human', look), met: false, fate: '', faction: faction || null };
  if (!faction && U.chance(0.6)) r.arch = U.pick(['poisoner', 'duellist', 'tamer', 'engineer', 'witch']);
  G.rivals.push(r);
  return r;
}
function newLeader(f) {
  const used = Object.values(G.leaders || {}).map(l => l.name);
  const name = U.pick(LEADER_NAMES[f].filter(n => !used.includes(n))) || U.pick(LEADER_NAMES[f]);
  return { name, trait: U.pick(Object.keys(LEADER_TRAITS)), since: G.day };
}
const leaderOf = f => (G.leaders && G.leaders[f]) || { name: FACTIONS[f].name, trait: 'cautious' };
const rivalTitle = r => r.faction ? ['Officer', 'Captain', 'Captain', 'Commander', 'Commander', 'Marshal'][Math.min(5, r.level - 1)] + ' of ' + FACTIONS[r.faction].short : rivalTitleBandit(r);
const rivalTitleBandit = r => RIVAL_TITLES[Math.min(RIVAL_TITLES.length - 1, r.level - 1)];

function spawnCamp(withRival) {
  const pt = randomLand(130);
  const p = addParty({ kind: 'camp', faction: 'bandits', x: pt.x, y: pt.y, strength: U.ri(6, 9), spawnTimer: U.ri(2, 5) });
  if (withRival) {
    const free = G.rivals.filter(r => r.alive && !r.partyId && !r.vengeanceDay);
    const r = free.length && U.chance(0.5) ? U.pick(free) : makeRival();
    r.partyId = p.id; p.rivalId = r.id; p.strength += r.level;
  }
  return p;
}
function spawnDen() {
  const pt = randomLand(160);
  return addParty({ kind: 'den', faction: 'beasts', x: pt.x, y: pt.y, strength: U.ri(4, 6), spawnTimer: U.ri(3, 6) });
}

/* ---------- New game ---------- */
function newGame(companyName) {
  G = {
    v: 1, sv: typeof SAVE_VERSION !== 'undefined' ? SAVE_VERSION : 9, seed: (Math.random() * 1e9) | 0, day: 1, hour: 8, crowns: DIFFICULTY[(typeof Game !== 'undefined' && Game.pendingDiff) || 'standard'].crowns, food: DIFFICULTY[(typeof Game !== 'undefined' && Game.pendingDiff) || 'standard'].food, nextId: 1,
    company: companyName || 'The Ashen Company',
    player: { x: 250, y: 380, tx: null, ty: null, goal: null }, running: false,
    roster: [], stash: [], cargo: {}, towns: [], parties: [], rivals: [], contracts: [], log: [],
    factions: {}, diplo: {}, rel: {}, warSince: {}, rep: { valcrest: 5, guild: 5, blackmaw: -25, redtide: -5, paleflame: 0 },
    nextPayday: 8, nextEventDay: 3, lastWarDay: 1, diff: (typeof Game !== 'undefined' && Game.pendingDiff) || 'standard', guided: typeof Game !== 'undefined' && !!Game.pendingGuided, legends: [], quests: [], timeline: { snaps: [], events: [] }, v4: true,
    stats: { battles: 0, wins: 0, deaths: 0, kills: 0, earned: 0 }, fallen: [],
    v2: true, renown: 0, wagons: 1, stakes: [], leaders: {}, tut: 0,
    layout: (typeof Game !== 'undefined' && Game.pendingLayout) || W.nextLayout || 'classic',
  };
  for (const g of GOOD_KEYS) G.cargo[g] = 0;
  initTerrain();
  G.towns = (typeof layoutTowns === 'function' ? layoutTowns(G.layout) : TOWNS).map((d, i) => {
    const t = { id: i, name: d.name, kind: d.kind, owner: d.owner, x: d.x, y: d.y, prosperity: U.ri(55, 70), stock: {},
      garrison: TOWN_KINDS[d.kind].garrison, siege: null, raidedUntil: 0, board: [], shop: [], recruits: [], boardDay: 0, shopDay: 0, recruitDay: 0, founder: d.owner };
    for (const g of GOOD_KEYS) t.stock[g] = 30 + ((TOWN_KINDS[d.kind].prod[g] || 0) * 9) + U.ri(-6, 6);
    return t;
  });
  G.roads = buildRoads(); buildRoadPaths();
  for (const f of MAJOR) G.factions[f] = { treasury: 300, warband: null, lostTowns: 0, wonTowns: 0 };
  for (const f of MAJOR) G.leaders[f] = newLeader(f);
  G.factions.bandits = { treasury: 0 }; G.factions.beasts = { treasury: 0 };
  for (const f of ['thehorde', 'blight', 'player', 'northmen']) G.factions[f] = { treasury: 0, warband: null, lostTowns: 0, wonTowns: 0 };
  for (const a of MAJOR) for (const b of MAJOR) if (a < b) { G.rel[pairKey(a, b)] = 0; G.diplo[pairKey(a, b)] = 'peace'; }
  G.rel[pairKey('valcrest', 'blackmaw')] = -60; G.diplo[pairKey('valcrest', 'blackmaw')] = 'war'; G.warSince[pairKey('valcrest', 'blackmaw')] = 1;
  G.rel[pairKey('valcrest', 'guild')] = 15; G.rel[pairKey('guild', 'blackmaw')] = -20;
  G.rel[pairKey('redtide', 'paleflame')] = -60; G.diplo[pairKey('redtide', 'paleflame')] = 'war'; G.warSince[pairKey('redtide', 'paleflame')] = 1;
  G.rel[pairKey('blackmaw', 'paleflame')] = -25; G.rel[pairKey('guild', 'redtide')] = -10;
  initEast();
  G.rumor = { fame: {}, infamy: {} };

  for (const bg of ['sellsword', 'hunter', 'farmhand', 'deserter']) G.roster.push(makeMerc(bg));
  G.roster[0].name = U.pick(['Garrick', 'Sigrun', 'Odo', 'Maren']) + ' ' + U.pick(['Ashford', 'Crowe', 'Harrow']);
  addHistory(G.roster[0], 'Founded ' + G.company);
  G.stash.push(makeItem('gambeson'), makeItem('spear'), makeItem('buckler'));

  for (const withRival of [true, false, U.chance(0.5)]) { const c = spawnCamp(withRival); c.strength = Math.min(c.strength, 7); if (U.dist(c, G.player) < 260) { const pt = randomLand(130); if (U.dist(pt, G.player) > 260) { c.x = pt.x; c.y = pt.y; } } }
  spawnDen();
  addParty({ kind: 'raiders', faction: 'bandits', x: 330, y: 330, strength: 3, state: 'roam', home: null });
  addParty({ kind: 'raiders', faction: 'bandits', x: 215, y: 520, strength: 3, state: 'roam', home: null });
  for (const f of MAJOR) { const t = U.pick(G.towns.filter(t => t.owner === f)); addParty({ kind: 'patrol', faction: f, x: t.x, y: t.y, strength: U.ri(6, 8), home: t.id }); }
  genNotables();
  for (const t of G.towns) t.loyalty = 70;
  for (const t of G.towns) { genBoard(t); genShop(t); genRecruits(t); t.boardDay = U.ri(5, 7); t.shopDay = U.ri(6, 9); t.recruitDay = U.ri(5, 8); }
  for (let i = 0; i < 3; i++) spawnCaravan(U.pick(G.towns));
  if (typeof setupPatron === 'function') setupPatron();
  addLog(`${G.company} rides into the Ashen Marches with 4 swords and 750 crowns.`, 'company');
  addLog('House Valcrest and the Blackmaw Clan are at war.', 'war');
  return G;
}

/* ---------- Contracts ---------- */
function genBoard(t) {
  t.board = [];
  const f = t.owner;
  if (t.siege || !MAJOR.includes(f)) return;
  const offers = [];
  // lairs
  for (const p of G.parties) {
    if ((p.kind === 'camp' || p.kind === 'den' || p.kind === 'pit') && U.dist(p, t) < 480 && !G.contracts.some(c => c.targetId === p.id && c.status === 'active')) {
      const r = p.rivalId && rivalById(p.rivalId);
      if (p.kind === 'pit') { offers.push({ type: 'lair', targetId: p.id, title: 'Burn the plague pit', desc: `The Hollow crawl out of a pit ${regionName(p)}. Burn it and the sickness will weaken.`, reward: Math.round(220 + p.strength * 25), danger: p, weight: 3 }); continue; }
      offers.push({ type: 'lair', targetId: p.id, title: p.kind === 'den' ? 'Clear the direwolf den' : r ? `Destroy ${r.name}'s camp` : 'Burn out the brigand camp',
        desc: p.kind === 'den' ? `Wolves have been taking livestock ${regionName(p)}. Kill the pack at its den.` : `A brigand camp ${regionName(p)} has been bleeding the roads.${r ? ` It is led by ${r.name}, a ${rivalTitle(r).toLowerCase()}.` : ''}`,
        reward: Math.round(110 + p.strength * 20 + (r ? r.level * 40 : 0)), danger: p });
    }
  }
  // roaming raiders and packs
  for (const p of G.parties) {
    if ((p.kind === 'raiders' || p.kind === 'wolves') && U.dist(p, t) < 350 && !G.contracts.some(c => c.targetId === p.id && c.status === 'active')) {
      offers.push({ type: 'bounty', targetId: p.id, title: p.kind === 'wolves' ? 'Hunt the direwolf pack' : 'Bounty on brigand raiders',
        desc: `A ${p.kind === 'wolves' ? 'pack of direwolves' : 'band of raiders'} was seen ${regionName(p)}. Run them down.`,
        reward: Math.round(80 + p.strength * 18), danger: p });
    }
  }
  // war contracts
  for (const e of MAJOR) {
    if (e === f || diplo(f, e) !== 'war') continue;
    for (const p of G.parties) {
      if (p.faction !== e || (p.kind !== 'warband' && p.kind !== 'patrol' && p.kind !== 'caravan')) continue;
      if (p.kind === 'caravan') {
        if (U.dist(p, t) > 420 || G.contracts.some(c => c.targetId === p.id && c.status === 'active')) continue;
        offers.push({ type: 'war', targetId: p.id, enemy: e, title: `Raid the ${FACTIONS[e].short} supply caravan`, desc: `A ${FACTIONS[e].short} caravan is moving ${regionName(p)}. Starve their war: take it, keep the cargo. ${FACTIONS[e].short} will hate you for it.`, reward: Math.round(120 + p.strength * 15), danger: p, weight: 1 });
        continue;
      }
      if (U.dist(p, t) > 650 || G.contracts.some(c => c.targetId === p.id && c.status === 'active')) continue;
      const besieging = G.towns.find(tt => tt.siege && tt.siege.by === p.id);
      offers.push({ type: 'war', targetId: p.id, enemy: e,
        title: besieging ? `Break the siege of ${besieging.name}` : `Intercept the ${FACTIONS[e].short} ${p.kind}`,
        desc: besieging ? `${FACTIONS[e].name} has ${besieging.name} surrounded. Smash the besiegers and the garrison will sally out to help.` : `${FACTIONS[f].name} pays well for ${FACTIONS[e].short} heads. Find the ${p.kind} ${regionName(p)} and destroy it. ${FACTIONS[e].short} will not forget.`,
        reward: Math.round(160 + p.strength * 22), danger: p, weight: 2 });
    }
  }
  intrigueOffers(t, f, offers);
  for (const p of G.parties) if (p.faction === 'thehorde' && U.dist(p, t) < 750 && !G.contracts.some(c => c.targetId === p.id && c.status === 'active'))
    offers.push({ type: 'war', targetId: p.id, enemy: 'thehorde', title: 'Stop the Horde', desc: `A host of the Ashen Horde is moving ${regionName(p)}. Every crown in ${t.name} is offered to whoever breaks it.`, reward: Math.round(320 + p.strength * 25), danger: p, weight: 4 });
  // supply runs (buy elsewhere, bring here)
  let low = null; for (const g of GOOD_KEYS) if (t.stock[g] < 22 && (!low || t.stock[g] < t.stock[low])) low = g;
  if (low) {
    const qty = U.ri(6, 10);
    offers.push({ type: 'supply', good: low, qty, title: `${GOODS[low].name} for ${t.name}`, desc: `${t.name} is running short of ${GOODS[low].name.toLowerCase()}. Bring ${qty} loads here. Pay is well above market.`,
      reward: Math.round(qty * avgPrice(low) * 1.7 + 40) });
  }
  // sealed deliveries
  const dests = G.towns.filter(o => o !== t && !hostile(o.owner, f) && U.dist(o, t) > 220);
  if (dests.length) {
    const d = U.pick(dests), qty = U.ri(3, 6), dist = U.dist(d, t);
    offers.push({ type: 'delivery', destId: d.id, qty, title: `Sealed crates to ${d.name}`, desc: `${qty} crates, no questions asked. Deliver them to ${d.name} before the seals are missed. They take up cargo space.`,
      reward: Math.round(50 + dist * 0.22 + qty * 6) });
  }
  U.shuffle(offers);
  offers.sort((a, b) => (b.weight || 1) - (a.weight || 1));
  for (const o of offers.slice(0, 4)) {
    if (typeof contractScale === 'function') o.reward = contractScale(o, t);
    delete o.danger; delete o.weight;
    o.id = nid(); o.townId = t.id; o.issuer = f; o.days = o.days || U.ri(9, 14);
    t.board.push(o);
  }
}

function acceptContract(t, offer) {
  if (offer.type === 'delivery' && cargoUsed() + offer.qty > cargoCap()) return 'Not enough cargo space for the crates.';
  const c = Object.assign({}, offer, { status: 'active', deadline: G.day + offer.days });
  if (c.type === 'escort') { const err = acceptEscort(t, c); if (err) return err; }
  G.contracts.push(c);
  t.board = t.board.filter(o => o.id !== offer.id);
  const p = c.targetId && partyById(c.targetId);
  if (p && (p.kind === 'raiders' || p.kind === 'wolves')) p.marked = true;
  addLog(`Contract taken in ${t.name}: ${c.title}.`, 'company');
  return null;
}
function contractTargets() {
  const out = new Set();
  for (const q of G.quests || []) if (q.status === 'active' && q.partyId) out.add(q.partyId);
  for (const c of G.contracts) if (c.status === 'active' && c.targetId) out.add(c.targetId);
  return out;
}
function checkContractsDaily() {
  for (const c of G.contracts) {
    if (c.status === 'active' && G.day > c.deadline) {
      c.status = 'failed';
      changeRep(c.issuer, -8);
      addLog(`Contract failed: ${c.title}. ${FACTIONS[c.issuer].short} is displeased.`, 'company', true);
    }
    if (c.status === 'active' && c.targetId && !partyById(c.targetId)) {
      c.status = 'void';
      addLog(`Contract void: someone else dealt with the target of "${c.title}".`, 'company', true);
    }
  }
  G.contracts = G.contracts.filter(c => !(['failed', 'void', 'paid'].includes(c.status) && G.day - c.deadline > 6));
}
function completeTarget(partyId) {
  for (const c of G.contracts) if (c.status === 'active' && c.targetId === partyId) { c.status = 'done'; addLog(`Contract complete: ${c.title}. Collect payment in ${townById(c.townId).name}.`, 'company', true); }
}
function turnIn(c) {
  const t = townById(c.townId);
  if (t.owner !== c.issuer) {
    // the town changed hands: the old masters still pay, but less
    c.reward = Math.round(c.reward * 0.6);
  }
  if (leaderOf(c.issuer).trait === 'honourable') c.reward = Math.round(c.reward * 1.15);
  if (typeof ambitionPay === 'function') c.reward = Math.round(c.reward * ambitionPay(c));
  c.reward = Math.round(c.reward * (1 + renownTier() * 0.06));
  G.crowns += c.reward; G.stats.earned += c.reward; c.status = 'paid';
  gainRenown(c.type === 'war' ? 18 : 10, 'contract');
  addDeed(t, 6, 0);
  if (c.notable) { const n = (G.notables || []).find(x => x.id === c.notable); if (n) { changeOpinion(n, 15); addLog(`${n.name} is grateful. (+15)`, 'company'); } }
  changeRep(c.issuer, c.type === 'war' ? 12 : 7);
  for (const m of alive()) changeMood(m, m.traits.includes('greedy') ? 6 : 3);
  addLog(`Paid ${c.reward} crowns for "${c.title}".`, 'company');
}
function arriveTownContracts(t) {
  const msgs = [];
  for (const c of G.contracts) {
    if (c.status === 'active' && c.type === 'delivery' && c.destId === t.id) {
      c.status = 'paid'; G.crowns += c.reward; G.stats.earned += c.reward; changeRep(c.issuer, 6);
      msgs.push(`Delivered the sealed crates: +${c.reward} crowns.`);
      addLog(`Delivered sealed crates to ${t.name} for ${c.reward} crowns.`, 'company');
    }
  }
  return msgs;
}

/* ---------- Sim: hourly ---------- */
function tickHour() {
  movePlayer();
  questTick();
  for (const p of G.parties.slice()) if (G.parties.includes(p)) partyAI(p);
  fleetsHourly();
  resolveAIEncounters();
  G.hour++;
  if (G.hour >= 24) { G.hour = 0; G.day++; dailyTick(); }
  return checkPlayerEncounter();
}

function stepToward(o, tx, ty, speed) {
  const r = o.kind === 'ship' ? null : routeVia(o, tx, ty);
  if (r) { stepRaw(o, r.x, r.y, speed); return false; }
  return stepRaw(o, tx, ty, speed);
}
function stepRaw(o, tx, ty, speed) {
  const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
  const s = speed * (o.kind === 'ship' ? 1 : speedAt(o.x, o.y) * seasonSpeed()) * weatherSpeed();
  if (d <= s) { o.x = tx; o.y = ty; return true; }
  o.x += dx / d * s; o.y += dy / d * s;
  // nothing walks off the edge of the world (fleeing bands used to run into the void)
  if (o.x < 8 || o.y < 8 || o.x > WORLD_W - 8 || o.y > WORLD_H - 8) { o.x = U.clamp(o.x, 8, WORLD_W - 8); o.y = U.clamp(o.y, 8, WORLD_H - 8); return true; }
  return false;
}

function movePlayer() {
  const P = G.player;
  if (voyageTick()) return;
  if (P.tx == null) return;
  let tx = P.tx, ty = P.ty;
  if (P.goal && P.goal.type === 'party') {
    const p = partyById(P.goal.id);
    if (!p) { P.tx = P.ty = null; P.goal = null; G.running = false; return; }
    tx = P.tx = p.x; ty = P.ty = p.y;
  }
  const slow = alive().some(m => m.hp < mstat(m, 'mhp') * 0.3) ? 0.9 : 1;
  if (stepToward(P, tx, ty, 9 * slow)) {
    P.tx = P.ty = null;
    if (!P.goal || P.goal.type === 'point') { G.running = false; P.goal = null; }
  }
}

function moveRandomNear(p, cx, cy, rad) {
  if (!p.wp || U.dist(p, p.wp) < 4) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * rad;
    p.wp = { x: U.clamp(cx + Math.cos(a) * r, 20, WORLD_W - 20), y: U.clamp(cy + Math.sin(a) * r, 20, WORLD_H - 20) };
  }
  stepToward(p, p.wp.x, p.wp.y, p.speed * 0.7);
}

function seesPlayer(p, rad) {
  return hostileToPlayer(p) && hourAbs() >= p.ignoreUntil && U.dist(p, G.player) < rad;
}

function partyAI(p) {
  if (p.speed === 0 || p.fleet) return; // camps, dens, ships at sea
  if (p.hunt && typeof hunterAI === 'function' && hunterAI(p)) return;
  const P = G.player;
  // hostile hunters react to the player first
  if (p.kind !== 'caravan' && seesPlayer(p, p.kind === 'rival' ? 2000 : 130)) {
    const ratio = partyPower(p) / playerPower();
    if (ratio >= 0.75 || p.kind === 'rival' || p.kind === 'wolves') { p.chasing = true; stepToward(p, P.x, P.y, p.speed); return; }
    // weak bands run, but a band chased for half a day is run to ground and turns at bay
    if (ratio < 0.5 && U.dist(p, P) < 90 && (p.runH = (p.runH || 0) + 1) < 12) { const a = Math.atan2(p.y - P.y, p.x - P.x); stepToward(p, p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, p.speed); p.chasing = false; return; }
    if (p.runH >= 12) { p.chasing = true; if (p.runH++ > 30) p.runH = 0; stepToward(p, P.x, P.y, p.speed); return; }
  }
  p.chasing = false;
  if (typeof aiFlee === 'function' && aiFlee(p)) return;
  switch (p.kind) {
    case 'caravan': {
      const d = townById(p.dest);
      if (!d) { removeParty(p); return; }
      if (stepToward(p, d.x, d.y, p.speed)) {
        if (p.escort) { escortArrived(p, d); return; }
        if (p.own) { caravanArrive(p, d); return; }
        if (hostile(d.owner, p.faction)) { removeParty(p); return; }
        for (const g in p.cargo) d.stock[g] = U.clamp(d.stock[g] + p.cargo[g], 0, 220);
        if (G.factions[p.faction].treasury != null) G.factions[p.faction].treasury += 35;
        removeParty(p);
      }
      return;
    }
    case 'raiders': {
      const home = partyById(p.home);
      if (p.state === 'return') {
        if (!home) { p.state = 'roam'; return; }
        if (stepToward(p, home.x, home.y, p.speed)) {
          if (p.marked) { p.state = 'roam'; return; }
          home.strength = Math.min(16, home.strength + Math.ceil(p.strength / 2)); removeParty(p);
        }
        return;
      }
      let tgt = p.target && (p.target.type === 'party' ? partyById(p.target.id) : townById(p.target.id));
      if (tgt && p.target.type === 'town' && (tgt.raidedUntil > G.day || tgt.siege)) tgt = null;
      if (!tgt) {
        const cx = home ? home.x : p.x, cy = home ? home.y : p.y;
        const car = G.parties.filter(q => q.kind === 'caravan' && U.dist(q, { x: cx, y: cy }) < 340);
        if (car.length) { const c = U.pick(car); p.target = { type: 'party', id: c.id }; }
        else if (U.chance(0.04)) {
          const towns = G.towns.filter(t => U.dist(t, { x: cx, y: cy }) < 380 && t.raidedUntil <= G.day && !t.siege && t.kind !== 'fort' && t.kind !== 'city');
          if (towns.length) p.target = { type: 'town', id: U.pick(towns).id };
        }
        if (!p.target) { moveRandomNear(p, cx, cy, 160); return; }
        tgt = p.target.type === 'party' ? partyById(p.target.id) : townById(p.target.id);
        if (!tgt) { p.target = null; return; }
      }
      if (stepToward(p, tgt.x, tgt.y, p.speed) && p.target.type === 'town') raidTown(p, tgt);
      return;
    }
    case 'wolves': {
      const home = partyById(p.home);
      const near = G.parties.find(q => q.kind === 'caravan' && U.dist(q, p) < 110);
      if (near) { stepToward(p, near.x, near.y, p.speed); return; }
      moveRandomNear(p, home ? home.x : p.x, home ? home.y : p.y, 200);
      if (!home && G.day - p.born > 12) removeParty(p);
      return;
    }
    case 'patrol': {
      // hunt nearby hostiles
      let prey = null, pd = 210;
      for (const q of G.parties) {
        if (q === p || !hostile(p.faction, q.faction) || q.kind === 'den') continue;
        const d = U.dist(p, q);
        if (d < pd && partyPower(p) > partyPower(q) * 0.8) { pd = d; prey = q; }
      }
      if (prey) { stepToward(p, prey.x, prey.y, p.speed); return; }
      if (hostile(p.faction, 'player') && hourAbs() >= p.ignoreUntil && U.dist(p, P) < 160 && partyPower(p) > playerPower() * 0.8) { stepToward(p, P.x, P.y, p.speed); return; }
      if (!p.target || !townById(p.target.id) || townById(p.target.id).owner !== p.faction) {
        const own = G.towns.filter(t => t.owner === p.faction);
        if (!own.length) { removeParty(p); return; }
        p.target = { type: 'town', id: U.pick(own).id };
      }
      const t = townById(p.target.id);
      if (stepToward(p, t.x + (p.id % 7) * 3, t.y + 12, p.speed * 0.8)) p.target = null;
      if (G.day - p.born > 30 && U.chance(0.01)) removeParty(p);
      return;
    }
    case 'warband': {
      if (p.state === 'siege') return;
      if (p.relief) { reliefAI(p); return; }
      let t = p.target && townById(p.target.id);
      if (!t || !hostile(t.owner, p.faction)) {
        t = pickWarTarget(p.faction, p);
        if (!t) { // nothing to fight: go home and disband
          const home = nearestTown(p, x => x.owner === p.faction);
          if (!home || stepToward(p, home.x, home.y, p.speed)) { if (home) home.garrison += Math.floor(p.strength / 2); removeParty(p); }
          return;
        }
        p.target = { type: 'town', id: t.id };
      }
      if (stepToward(p, t.x, t.y, p.speed)) {
        if (t.siege && t.siege.by !== p.id) { t.siege = null; }
        p.state = 'siege'; t.siege = { by: p.id, since: G.day };
        noteSiege(t, p);
        addLog(`${FACTIONS[p.faction].name} has laid siege to ${t.name}!`, 'war', true);
      }
      return;
    }
    case 'rival': {
      stepToward(p, P.x, P.y, p.speed);
      return;
    }
    case 'ship': { shipAI(p); return; }
    case 'preacher': { preacherAI(p); return; }
    case 'dragon': { if (U.chance(0.3)) moveRandomNear(p, p.x, p.y, 60); return; }
  }
}

function raidTown(p, t) {
  if (t.garrison * 1.3 > p.strength * 1.1 + U.ri(0, 4)) {
    const loss = U.ri(1, 3); p.strength -= loss; t.garrison = Math.max(1, t.garrison - U.ri(0, 2));
    if (U.dist(t, G.player) < 260 || p.seaRaid) addLog(`The militia of ${t.name} drove off a ${p.faction === 'bandits' ? 'brigand' : FACTIONS[p.faction].short} raid.`, 'battle');
    p.state = 'return'; p.target = null;
    if (p.strength <= 1) removeParty(p);
    return;
  }
  t.raidedUntil = G.day + U.ri(6, 9);
  t.prosperity = Math.max(5, t.prosperity - 14);
  for (const g in TOWN_KINDS[t.kind].prod) t.stock[g] = Math.floor(t.stock[g] * 0.45);
  t.garrison = Math.max(1, t.garrison - U.ri(1, 3));
  const prodNames = Object.keys(TOWN_KINDS[t.kind].prod).map(g => GOODS[g].name.toLowerCase()).join(' and ');
  addLog(`${p.faction === 'bandits' ? 'Brigands' : FACTIONS[p.faction].short + ' raiders'} sacked ${t.name}! Its ${prodNames} output has collapsed; expect prices to climb.`, 'trade', true);
  p.state = 'return'; p.target = null;
}

function pickWarTarget(f, from) {
  let best = null, bs = 1e9;
  for (const t of G.towns) {
    if (!hostile(t.owner, f) || !(MAJOR.includes(t.owner) || t.owner === 'player' || t.owner === 'thehorde' || t.owner === 'northmen')) continue;
    const s = t.garrison * 2 + U.dist(t, from) / 30 + (t.siege ? 30 : 0);
    if (s < bs) { bs = s; best = t; }
  }
  return best;
}

function resolveAIEncounters() {
  const ps = G.parties;
  const claimed = contractTargets(); // a band someone has a contract on is left for them to collect
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j];
    if (!a || !b || !G.parties.includes(a) || !G.parties.includes(b)) continue;
    if (!hostile(a.faction, b.faction)) continue;
    if (a.fleet || b.fleet) continue;
    if (claimed.has(a.id) || claimed.has(b.id)) continue;
    if (a.kind === 'caravan' && b.kind === 'caravan') continue;
    if ((a.kind === 'den' || b.kind === 'den') && !(a.kind === 'patrol' || b.kind === 'patrol')) continue;
    if (a.state === 'siege' && b.kind === 'caravan' || b.state === 'siege' && a.kind === 'caravan') continue;
    if (U.dist(a, b) > 11) continue;
    if (escortedNearPlayer(a) || escortedNearPlayer(b)) continue;
    autoBattle(a, b);
  }
}

function autoBattle(a, b) {
  const pa = partyPower(a) * U.rf(0.7, 1.3), pb = partyPower(b) * U.rf(0.7, 1.3);
  const w = pa >= pb ? a : b, l = w === a ? b : a;
  const pw = Math.max(pa, pb), pl = Math.min(pa, pb);
  w.strength -= Math.max(1, Math.round(l.strength * (pl / pw) * 0.55));
  const near = U.dist(w, G.player) < 260;
  if (MAJOR.includes(l.faction) || l.faction === 'thehorde') { onFactionWin(w.faction, l.kind === 'warband'); onFactionLoss(l.faction, false); }
  if (l.escort) escortLost(l);
  if (l.own) caravanLost(l, w.faction);
  if (l.kind === 'preacher' && w.faction !== 'paleflame') preacherBeaten(l);
  else if (l.kind === 'caravan' && w.faction === 'bandits') {
    const home = townById(l.home); if (home) home.prosperity = Math.max(5, home.prosperity - 3);
    addLog(`Brigands plundered a ${FACTIONS[l.faction].short} caravan ${regionName(l)}.`, 'trade', near);
    if (w.kind === 'raiders') { w.state = 'return'; w.target = null; w.strength += 1; }
  } else if (l.rivalId) {
    const r = rivalById(l.rivalId);
    if (r && U.chance(0.5)) { r.alive = false; r.fate = `Killed by ${FACTIONS[w.faction].name}`; addLog(`${r.name} was cut down by ${FACTIONS[w.faction].name} ${regionName(l)}.`, 'battle', true); }
    else if (r) { addLog(`${FACTIONS[w.faction].name} scattered ${r.name}'s band ${regionName(l)}.`, 'battle', near); }
  } else if (l.kind === 'warband' || w.kind === 'warband' || near) {
    const wl = shortLabel(w);
    addLog(`${wl[0].toUpperCase() + wl.slice(1)} defeated ${shortLabel(l)} ${regionName(l)}.`, l.kind === 'warband' ? 'war' : 'battle', l.kind === 'warband');
  }
  if (l.kind === 'camp' || l.kind === 'den') onLairCleared(l, w.faction);
  removeParty(l);
  if (w.strength <= 0) removeParty(w);
}

function onLairCleared(p, by) {
  if (p.kind === 'pit' && by === 'player' && G.crisis) G.crisis.pitsBurned = (G.crisis.pitsBurned || 0) + 1;
  if (p.kind === 'pit') addLog(`A plague pit ${regionName(p)} has been burned.`, 'world', true);
  for (const t of G.towns) if (U.dist(t, p) < 300) t.prosperity = Math.min(100, t.prosperity + 6);
  for (const q of G.parties.slice()) if (q.home === p.id && !q.marked) { q.home = null; if (q.kind === 'wolves') q.born = G.day - 8; }
  if (by !== 'player') addLog(`${FACTIONS[by] ? FACTIONS[by].name : 'Someone'} destroyed the ${p.kind === 'den' ? 'direwolf den' : 'brigand camp'} ${regionName(p)}.`, 'battle');
}

function checkPlayerEncounter() {
  const P = G.player;
  if (P.goal && P.goal.type === 'site' && G.keepSite && !G.keepSite.bought && U.dist(G.keepSite, P) < 8) { P.goal = null; P.tx = P.ty = null; G.running = false; return { site: true }; }
  const cs = G.voyage || G.parties.some(q => q.corsair) ? corsairEncounter() : null; if (cs) return cs;
  if (G.voyage) return null;
  for (const p of G.parties) {
    if (p.kind === 'ship' || p.own || p.corsair || p.fleet) continue;
    const d = U.dist(p, P);
    const goal = P.goal && P.goal.type === 'party' && P.goal.id === p.id;
    if (goal && d < 13) return { party: p, initiated: true };
    if (hourAbs() < p.ignoreUntil) continue;
    if (hostileToPlayer(p) && p.speed > 0 && d < 12) return { party: p, initiated: false };
    // patrols search wagons carrying contraband
    if (G.contra > 0 && p.kind === 'patrol' && !hostileToPlayer(p) && d < 14 && hourAbs() >= (p.searchedUntil || 0)) {
      p.searchedUntil = hourAbs() + 48;
      if (U.chance(p.faction === 'paleflame' ? 0.8 : p.faction === 'redtide' ? 0.1 : 0.5)) return { search: p };
    }
  }
  if (P.goal && P.goal.type === 'town' && !P.goal.arrived) {
    const t = townById(P.goal.id);
    if (U.dist(t, P) < 6) return { town: t };
  }
  return null;
}

/* ---------- Sim: daily ---------- */
/* Small traders move goods along roads between towns that are not at war.
   Caravans are the big, visible (and raidable) part of trade; this is the trickle. */
/* The roads as pairs of real towns (a damaged save can never put a missing town in a loop). */
const roadPairs = () => Array.isArray(G.roads) ? G.roads.filter(r => Array.isArray(r) && G.towns[r[0]] && G.towns[r[1]]) : [];
function roadTrade() {
  if (!Array.isArray(G.roads)) { G.roads = buildRoads(); buildRoadPaths(); }
  for (const r of G.roads) {
    if (!Array.isArray(r)) continue;
    const [a, b] = r, A = G.towns[a], B = G.towns[b];
    if (!A || !B) continue;
    if (hostile(A.owner, B.owner) || A.siege || B.siege) continue;
    const k = (A.raidedUntil > G.day || B.raidedUntil > G.day) ? 0.02 : 0.06;
    for (const g of GOOD_KEYS) {
      const d = (A.stock[g] - B.stock[g]) * k;
      A.stock[g] -= d; B.stock[g] += d;
    }
  }
}

function dailyTick() {
  weatherDaily();
  seasonsDaily();
  roadTrade();
  for (const t of G.towns) townDaily(t);
  sieges();
  for (const f of MAJOR) factionDaily(f);
  factionMechsDaily();
  if (G.day % 4 === 0) diplomacy();
  banditsDaily();
  rivalsDaily();
  companyDaily();
  keepDaily();
  realmDaily();
  ambitionsDaily();
  rumorsDaily();
  campaignsDaily();
  realmDiplomacy();
  diplomacyDaily();
  questsDaily();
  timelineDaily();
  economyDaily();
  spiesDaily();
  endgameDaily();
  kingdomDaily();
  lateGameDaily();
  townsDaily();
  arcsDaily();
  if (typeof aiDaily === 'function') aiDaily();
  if (typeof courtDaily === 'function') courtDaily();
  if (typeof layoutSeasonDaily === 'function') layoutSeasonDaily();
  if (typeof socialDaily === 'function') socialDaily();
  if (typeof journalDaily === 'function') journalDaily();
  if (typeof dietDaily === 'function') dietDaily();
  worldEventsDaily();
  crisisDaily();
  checkContractsDaily();
}

function sieges() {
  for (const t of G.towns) {
    if (!t.siege) continue;
    const p = partyById(t.siege.by);
    if (!p || !hostile(p.faction, t.owner)) { t.siege = null; continue; }
    // walls favour the defender: garrisons wear down slowly
    t.garrison -= Math.round((U.ri(0, 1) + Math.floor(p.strength * 0.045)) * (t.builds && t.builds.walls ? 0.5 : 1));
    p.strength -= U.ri(0, 2) + Math.floor(Math.max(0, t.garrison) * 0.08);
    if (t.garrison <= 0) {
      const old = t.owner;
      const pressOn = p.strength >= 14 && p.faction !== 'player';
      t.owner = p.faction; t.garrison = Math.max(3, Math.floor(p.strength * (pressOn ? 0.4 : 0.6))); t.siege = null;
      t.loyalty = t.founder === p.faction ? 80 : 25;
      if ((t.kind === 'city' || t.kind === 'fort') && G.leaders[old] && U.chance(0.5)) {
        const dead = G.leaders[old].name; G.leaders[old] = newLeader(old);
        addLog(`${dead} died in the fall of ${t.name}. ${G.leaders[old].name} (${LEADER_TRAITS[G.leaders[old].trait].name}) now leads ${FACTIONS[old].name}.`, 'war', true);
      }
      t.prosperity = Math.max(10, t.prosperity - 12); t.board = []; t.boardDay = G.day + 1;
      G.factions[old].lostTowns++; G.factions[p.faction].wonTowns++; onFactionWin(p.faction, true);
      addLog(`${t.name} has fallen to ${FACTIONS[p.faction].name}! ${FACTIONS[old].short} banners burn in the square.`, 'war', true);
      if (typeof Cine !== 'undefined') Cine.queue('fall', t, `${t.name} falls to ${FACTIONS[p.faction].short}`);
      G.rel[pairKey(old, p.faction)] -= 15;
      // a strong army carries the campaign on to the next town instead of going home
      const next = pressOn && pickWarTarget(p.faction, t);
      if (next && U.dist(next, t) < 420) {
        p.strength = Math.floor(p.strength * 0.6); p.state = 'move'; p.target = { type: 'town', id: next.id };
        addLog(`The ${FACTIONS[p.faction].short} host does not stop at ${t.name}: it presses on toward ${next.name}.`, 'war', true);
      } else removeParty(p);
    } else if (p.strength <= 3) {
      addLog(`The siege of ${t.name} has collapsed. ${FACTIONS[t.owner].short} holds.`, 'war', true);
      removeParty(p);
    }
  }
}

function factionDaily(f) {
  const F = G.factions[f];
  const towns = G.towns.filter(t => t.owner === f);
  if (!towns.length) {
    if (!F.dead) { F.dead = true; F.exileDay = G.day + U.ri(10, 18); addLog(`${FACTIONS[f].name} has lost its last holding. Its survivors scatter into the hills, swearing to return.`, 'war', true); }
    // a broken faction rallies an exiled host to retake its old seat
    if (G.day >= (F.exileDay || 0) && !partyById(F.warband)) {
      const seat = G.towns.filter(t => t.founder === f && t.owner !== 'player').sort((a, b) => a.garrison - b.garrison)[0] || G.towns.find(t => t.founder === f) || U.pick(G.towns);
      const pt = randomLand(140);
      const p = addParty({ kind: 'warband', faction: f, x: pt.x, y: pt.y, strength: U.ri(18, 24), target: { type: 'town', id: seat.id }, exile: true, name: `${FACTIONS[f].short} exiles` });
      F.warband = p.id; F.exileDay = G.day + U.ri(22, 30);
      if (diplo(f, seat.owner) !== 'war' && MAJOR.includes(seat.owner)) setDiplo(f, seat.owner, 'war', 'to reclaim ' + seat.name);
      addLog(`An exiled ${FACTIONS[f].short} host has emerged ${regionName(pt)}, marching to retake ${seat.name}!`, 'war', true);
    }
    return;
  }
  F.dead = false;
  // conquered towns grow loyal slowly, or rise up
  for (const t of towns) {
    if (t.loyalty == null) t.loyalty = 70;
    t.loyalty = U.clamp(t.loyalty + (t.prosperity > 50 ? 0.6 : -0.3) + (t.founder === f ? 0.5 : 0), 0, 100);
    if (t.founder !== f && t.loyalty < 25 && t.garrison < 7 && !t.siege && U.chance(0.04)) {
      const to = G.factions[t.founder] && MAJOR.includes(t.founder) ? t.founder : f;
      if (to !== f) {
        t.owner = to; t.garrison = U.ri(4, 7); t.loyalty = 75; t.board = []; t.boardDay = G.day + 1;
        addLog(`The people of ${t.name} have risen against ${FACTIONS[f].name} and thrown open the gates to ${FACTIONS[to].name}!`, 'war', true);
      }
    }
  }
  F.treasury += U.sum(towns, t => t.prosperity * 0.22 + 4) * (f === 'guild' ? 1.35 : 1) * (aiCouncil(f, 'steward') ? 1.1 : 1);
  // patrols
  const patrols = G.parties.filter(p => p.faction === f && p.kind === 'patrol').length;
  if (patrols < (f === 'valcrest' ? 2 : 1) && F.treasury > 80 && U.chance(0.4)) {
    const t = U.pick(towns); F.treasury -= 60;
    addParty({ kind: 'patrol', faction: f, x: t.x, y: t.y, strength: U.ri(6, 9), home: t.id });
  }
  // warbands
  const atWar = MAJOR.filter(e => e !== f && diplo(f, e) === 'war' && G.towns.some(t => t.owner === e));
  if (G.towns.some(t => t.owner === 'thehorde' || t.owner === 'northmen' || (t.owner === 'player' && hostile('player', f)))) atWar.push('x');
  if (atWar.length && !partyById(F.warband) && F.treasury >= 300 && G.day >= (F.nextMuster || 0)) {
    const from = U.pick(towns);
    const target = pickWarTarget(f, from);
    if (target) {
      const str = Math.min(28, 11 + Math.floor(F.treasury / 45)) + (aiCouncil(f, 'marshal') ? 3 : 0);
      F.treasury = Math.max(40, F.treasury - str * 14);
      const p = addParty({ kind: 'warband', faction: f, x: from.x, y: from.y, strength: str, target: { type: 'town', id: target.id }, home: from.id });
      F.warband = p.id; F.nextMuster = G.day + U.ri(8, 14);
      addLog(`${FACTIONS[f].name} musters a warband at ${from.name}. Rumour says it marches on ${target.name}.`, 'war', true);
    }
  }
}

function diplomacy() {
  for (let i = 0; i < MAJOR.length; i++) for (let j = i + 1; j < MAJOR.length; j++) {
    const a = MAJOR[i], b = MAJOR[j], k = pairKey(a, b);
    if (G.factions[a].dead || G.factions[b].dead) continue;
    if (coalitionLocks(a, b) || (typeof aiNap === 'function' && aiNap(a, b))) continue;
    const st = diplo(a, b);
    let drift = 0;
    if (a === 'blackmaw' || b === 'blackmaw') drift -= 4;
    else drift += U.ri(-3, 2);
    const la = leaderOf(a).trait, lb = leaderOf(b).trait;
    if (la === 'ambitious' || lb === 'ambitious') drift -= 2;
    if (la === 'cautious' && lb === 'cautious') drift += 2;
    // a common enemy draws factions together
    if (MAJOR.some(x => x !== a && x !== b && !G.factions[x].dead && diplo(a, x) === 'war' && diplo(b, x) === 'war')) drift += 5;
    if (a === 'paleflame' || b === 'paleflame') drift -= 2;
    // factions on opposite sides of the ridge rarely care about each other
    if (WEST.includes(a) !== WEST.includes(b)) drift = Math.round(drift * 0.4) + (G.rel[k] < 0 ? 1 : 0);
    if (G.crisis && G.crisis.active && G.crisis.type === 'horde') { if (st === 'war') setDiplo(a, b, 'peace'); continue; }
    // the strong eye the weak
    const ta = G.towns.filter(t => t.owner === a).length, tb = G.towns.filter(t => t.owner === b).length;
    if (Math.abs(ta - tb) >= 3) drift -= 2;
    G.rel[k] = U.clamp((G.rel[k] || 0) + drift, -100, 100);
    if (st === 'war') {
      const len = G.day - (G.warSince[k] || 0);
      const exhausted = G.factions[a].treasury < 120 && G.factions[b].treasury < 120;
      const cautious = la === 'cautious' || lb === 'cautious';
      if (len > 14 && U.chance((exhausted ? 0.35 : 0.12) * (cautious ? 1.8 : 1) * (la === 'ambitious' && lb === 'ambitious' ? 0.5 : 1))) setDiplo(a, b, 'peace');
    } else if (st === 'peace') {
      const thr = (la === 'ambitious' || lb === 'ambitious') ? -35 : (la === 'cautious' && lb === 'cautious') ? -60 : -45;
      if (G.rel[k] < thr && U.chance(0.35)) setDiplo(a, b, 'war', G.rel[k] < -70 ? 'after years of grievances' : 'over a border dispute');
      else if (G.rel[k] > 35 && U.chance(0.25)) setDiplo(a, b, 'alliance');
    } else if (st === 'alliance') {
      const traitor = la === 'treacherous' ? a : lb === 'treacherous' ? b : null;
      if (traitor && U.chance(0.06)) { const other = traitor === a ? b : a; setDiplo(traitor, other, 'war', `in a sudden betrayal ordered by ${leaderOf(traitor).name}`); }
      else if (G.rel[k] < 0) setDiplo(a, b, 'peace');
    }
  }
  // the world should never stay quiet for long
  const anyWar = MAJOR.some((a, i) => MAJOR.slice(i + 1).some(b => diplo(a, b) === 'war'));
  if (anyWar) G.lastWarDay = G.day;
  else if (G.day - G.lastWarDay > 16 && !(G.crisis && G.crisis.active && G.crisis.type === 'horde')) {
    const victim = U.pick(MAJOR.filter(f => f !== 'blackmaw' && !G.factions[f].dead));
    if (victim && !G.factions.blackmaw.dead) setDiplo('blackmaw', victim, 'war', 'with fire and drums');
  }
}

function banditsDaily() {
  const camps = G.parties.filter(p => p.kind === 'camp'), dens = G.parties.filter(p => p.kind === 'den');
  for (const c of camps) {
    c.strength = Math.min(16, c.strength + 0.15);
    c.spawnTimer--;
    const out = G.parties.filter(p => p.home === c.id && p.kind === 'raiders').length;
    if (c.spawnTimer <= 0 && out < 2 && c.strength >= 5) {
      const s = U.ri(4, 6) + Math.floor(c.strength / 6);
      addParty({ kind: 'raiders', faction: 'bandits', x: c.x + U.ri(-8, 8), y: c.y + U.ri(-8, 8), strength: s, home: c.id, state: 'roam' });
      c.strength -= 1;
      c.spawnTimer = U.ri(5, 9);
    }
  }
  for (const d of dens) {
    d.spawnTimer--;
    if (d.spawnTimer <= 0 && !G.parties.some(p => p.home === d.id)) {
      addParty({ kind: 'wolves', faction: 'beasts', x: d.x, y: d.y, strength: U.ri(3, 5), home: d.id });
      d.spawnTimer = U.ri(7, 10);
    }
  }
  if (camps.length < 3 && G.day % 5 === 0) {
    const c = spawnCamp(U.chance(0.45));
    addLog(`Travellers speak of a new brigand camp ${regionName(c)}${c.rivalId ? ', led by one ' + rivalById(c.rivalId).name : ''}.`, 'rumor', true);
  }
  if (dens.length < 1 && G.day % 8 === 0) { const d = spawnDen(); addLog(`Howling has been heard ${regionName(d)}. A direwolf den?`, 'rumor'); }
}

function rivalsDaily() {
  for (const r of G.rivals) {
    if (!r.alive || r.partyId || !r.vengeanceDay || G.day < r.vengeanceDay) continue;
    r.vengeanceDay = null;
    let pt = null;
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, d = U.ri(230, 300);
      const x = G.player.x + Math.cos(a) * d, y = G.player.y + Math.sin(a) * d;
      if (x > 30 && y > 30 && x < WORLD_W - 30 && y < WORLD_H - 30) { pt = { x, y }; break; }
    }
    if (!pt) pt = randomLand(80);
    const p = addParty({ kind: 'rival', faction: r.faction || 'bandits', x: pt.x, y: pt.y, strength: Math.round(5 + r.level * 1.6), rivalId: r.id });
    r.partyId = p.id;
    addLog(`Word reaches the camp: ${r.name}, ${rivalTitle(r).toLowerCase()}, has gathered a band and is hunting ${G.company}.`, 'rumor', true);
  }
}

function companyDaily() {
  const ms = alive();
  if (!ms.length) { checkWipeout('desertion'); return; }
  const inTown = G.player.goal && G.player.goal.type === 'town' && U.dist(townById(G.player.goal.id), G.player) < 8;
  // food
  G.food -= Math.ceil(ms.length * (typeof hasSpec === 'function' && hasSpec('quartermaster') ? 0.85 : 1));
  if (G.food < 0) {
    G.food = 0;
    for (const m of ms) { changeMood(m, -12); m.hp = Math.max(1, m.hp - 6); }
    addLog('The company has no food. Bellies growl and tempers fray.', 'company', true);
  }
  // wages
  if (G.day >= G.nextPayday) {
    G.nextPayday = G.day + 7;
    let income = 0;
    for (const id of G.stakes || []) { const t = townById(id); if (t && !hostile(t.owner, 'player') && !t.siege) income += Math.round(t.prosperity * 0.7); }
    if (income) { G.crowns += income; G.stats.earned += income; addLog(`Your workshop stakes paid ${income} crowns.`, 'trade'); }
    realmPayday();
    if (typeof patronPayday === 'function') { patronPayday(); keepPayday(); loanPayday(); }
    const total = Math.round(U.sum(ms, m => m.wage) * (typeof wageFactor === 'function' ? wageFactor() : 1) * (hasCouncil('steward') ? 0.9 : 1) * (hasSpec('quartermaster') ? 0.95 : 1)) + (G.ship ? SHIP_UPKEEP : 0) + ((G.wagons || 1) - 1) * 6 + keepUpkeep() + qmFee();
    if (G.crowns >= total) { G.crowns -= total; G.unpaid = false; addLog(`Paid ${total} crowns in wages.`, 'company'); }
    else {
      const paid = G.crowns; G.crowns = 0; G.unpaid = true;
      for (const m of ms) changeMood(m, m.traits.includes('greedy') ? -28 : -18);
      addLog(`Could only pay ${paid} of ${total} crowns in wages. The company is furious.`, 'company', true);
    }
  }
  for (const m of ms) {
    // healing
    const before = m.injuries.length;
    m.injuries = m.injuries.filter(i => { if (G.day >= i.until) { addLog(`${m.name}'s ${i.name.toLowerCase()} has healed.`, 'company'); return false; } return true; });
    m.hp = Math.min(mstat(m, 'mhp'), m.hp + (inTown ? 18 : 9));
    if (before !== m.injuries.length) m.hp = Math.min(m.hp, mstat(m, 'mhp'));
    // mood drifts toward its natural level
    const target = 58 + (m.traits.includes('loyal') ? 8 : 0) - (m.traits.includes('greedy') ? 4 : 0);
    if (m.mood < target) m.mood += 2; else if (m.mood > target) m.mood -= 1;
    if (U.chance(0.12) && ms.length > 1) { const o = U.pick(ms.filter(x => x !== m)); bond(m, o, (m.traits.includes('greedy') && o.traits.includes('greedy')) || (m.traits.includes('pious') && o.traits.includes('drunkard')) ? -6 : 3); }
    if (m.mood < 14 && (!m.traits.includes('loyal') || m.mood < 5) && U.chance(0.3)) {
      m.alive = false; m.left = true;
      recordLegend(m, `Deserted on day ${G.day}`);
      for (const t of G.towns) if (t.castellan === m.id) t.castellan = null;
      G.roster = G.roster.filter(x => x !== m);
      addLog(`${m.name} deserted in the night, taking their gear.`, 'company', true);
    }
  }
}

/* ---------- Battle consequences ---------- */
function applyBattleOutcome(res) {
  const p = partyById(res.partyId);
  G.stats.battles++;
  if (res.victory) { G.stats.wins++; gainRenown(p && (p.kind === 'warband' || p.kind === 'camp') ? 12 : 5, 'victory'); }
  G.stats.kills += res.kills;
  if (p && MAJOR.includes(p.faction) && G.indep && res.initiated) breakTreaties(p.faction, 'you attacked their troops');
  if (p) crownWarOnBattle(p, res.victory);
  if (p && typeof courtOnBattle === 'function') courtOnBattle(p, res);
  if (p) {
    if (res.victory) {
      onFactionLoss(p.faction, true);
      if (p.kind === 'preacher') preacherBeaten(p);
      if (p.kind === 'camp' || p.kind === 'den' || p.kind === 'pit') onLairCleared(p, 'player');
      if (p.kind === 'garrison' && (!p.stageMaps || p.stage >= p.stageMaps.length)) { captureTown(townById(p.townId)); if (p.beachhead && G.invasion) beachheadDestroyed(true); }
      if (p.faction === 'thehorde' && G.crisis) G.crisis.playerWins = (G.crisis.playerWins || 0) + 1;
      if (p.faction === 'northmen' && G.invasion) { G.invasion.playerWins++; if (p.jarl) { grantLegend('skarn', 'taken from the jarl\'s sea-chest'); addLog(`${G.invasion.jarl} is dead. The Reavers lose heart.`, 'war', true); if (typeof Cine !== 'undefined') Cine.queue('jarl', G.player, `${G.invasion.jarl} is slain`); } }
      if (p.kind === 'dragon') { grantLegend('ashwyrm', 'cut from the Ashwyrm\'s hoard'); if (G.chainDragon) G.chainDragon = 'slain'; }
      // reputation consequences
      if (MAJOR.includes(p.faction)) {
        changeRep(p.faction, -30, 'you attacked their troops');
        for (const e of MAJOR) if (e !== p.faction && diplo(e, p.faction) === 'war') changeRep(e, 8);
      } else {
        const t = nearestTown(p); if (t) changeRep(t.owner, p.kind === 'camp' ? 6 : 3);
      }
      if (p.kind === 'caravan') {
        for (const g in p.cargo) { const take = Math.min(p.cargo[g], cargoCap() - cargoUsed()); G.cargo[g] += Math.max(0, take); res.cargo = (res.cargo || []).concat(`${take} ${GOODS[g].name}`); }
        const home = townById(p.home); if (home) home.prosperity = Math.max(5, home.prosperity - 5);
      }
      if (p.state === 'siege') {
        const t = G.towns.find(tt => tt.siege && tt.siege.by === p.id);
        if (t) { res.siegeOf = t.name; t.siege = null; changeRep(t.owner, 15); addLog(`${G.company} broke the siege of ${t.name}!`, 'war', true); }
      }
      completeTarget(p.id);
      removeParty(p);
    } else {
      p.strength = Math.max(1, p.strength - Math.ceil(res.kills * 0.8));
      p.ignoreUntil = hourAbs() + 10;
      if (MAJOR.includes(p.faction)) changeRep(p.faction, -20, 'you attacked their troops');
    }
  }
  // rival outcomes
  for (const rv of res.rivals || []) {
    const r = rivalById(rv.id);
    if (!r) continue;
    r.met = true;
    if (rv.fate === 'slain' || rv.fate === 'captured') gainRenown(20 + r.level * 5, 'rival defeated');
    if (rv.fate === 'captured') { r.partyId = null; r.captured = true; continue; }
    if (rv.fate === 'slain') {
      r.alive = false; r.fate = `Slain by ${rv.by || G.company}`;
      addLog(`${r.name} the ${rivalTitle(r).toLowerCase()} is dead, slain by ${rv.by || 'your company'}.`, 'battle', true);
    } else if (rv.fate === 'fled') {
      r.escapes++; r.level++;
      if (rv.by) r.scars.push(`Scarred by ${rv.by}`);
      r.partyId = null; r.vengeanceDay = G.day + U.ri(6, 11);
      addLog(`${r.name} escaped and swore revenge. They will be back, stronger: now a ${rivalTitle(r).toLowerCase()}.`, 'battle', true);
    } else if (rv.fate === 'won') {
      r.wins++; r.level++;
      r.partyId = p ? p.id : null;
      if (!p) r.vengeanceDay = G.day + U.ri(8, 14);
      addLog(`${r.name} bested ${G.company}. Their legend grows: now a ${rivalTitle(r).toLowerCase()}.`, 'battle', true);
    }
  }
  if (!alive().length) { G.over = true; G.overCause = 'battle'; }
}

/* ---------- Phase 5: faction campaigns ---------- */
/* Factions send relief forces when an enemy army besieges or nears one of their towns. */
function campaignsDaily() {
  for (const f of MAJOR) {
    const F = G.factions[f];
    if (F.dead || F.treasury < 240 || G.day < (F.nextRelief || 0)) continue;
    if (G.parties.some(p => p.faction === f && p.relief)) continue;
    const mine = G.towns.filter(t => t.owner === f);
    let threat = null, town = null;
    for (const t of mine) {
      const besieger = t.siege && partyById(t.siege.by);
      const near = besieger || G.parties.find(p => p.kind === 'warband' && hostile(p.faction, f) && U.dist(p, t) < 220 && p.target && p.target.id === t.id);
      if (near) { threat = near; town = t; break; }
    }
    if (!threat) continue;
    const from = mine.filter(t => t !== town && !t.siege).sort((a, b) => U.dist(a, town) - U.dist(b, town))[0];
    if (!from) continue;
    const str = Math.min(16, 7 + Math.floor(F.treasury / 70));
    F.treasury -= str * 11; F.nextRelief = G.day + U.ri(9, 14);
    addParty({ kind: 'warband', faction: f, x: from.x, y: from.y, strength: str, relief: true, target: { type: 'party', id: threat.id }, home: from.id, name: `${FACTIONS[f].short} relief force` });
    addLog(`${FACTIONS[f].name} sends a relief force from ${from.name} to save ${town.name}.`, 'war', U.dist(town, G.player) < 320);
  }
}
function reliefAI(p) {
  const tgt = p.target && partyById(p.target.id);
  if (tgt) { stepToward(p, tgt.x, tgt.y, p.speed * 1.1); return; }
  const home = townById(p.home) && townById(p.home).owner === p.faction ? townById(p.home) : nearestTown(p, t => t.owner === p.faction);
  if (!home) { removeParty(p); return; }
  if (stepToward(p, home.x, home.y, p.speed)) { home.garrison += Math.floor(p.strength / 2); removeParty(p); }
}
