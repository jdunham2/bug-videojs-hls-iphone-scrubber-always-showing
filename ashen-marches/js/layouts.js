'use strict';
/* Phase 12 world variety: besides the classic Marches, a scenario code can pick one of three other
   lands. Each keeps the same houses and kinds of town (so every system works), but has its own town
   names, its own shape of land and water, and its own trade routes:
   - the Shattered Isles: an archipelago, islands joined by ferry lanes;
   - the Long Valley: a great river across the land, crossed at bridges and fords, with a river road;
   - the High Kingdom: mountains everywhere, towns in the valleys, a few precious passes. */

const LAYOUTS = {
  classic: { name: 'The Ashen Marches', code: '', desc: 'The classic map: open country, the Ashwall ridge, the Saltfang coast.' },
  archipelago: { name: 'The Shattered Isles', code: 'A', desc: 'An archipelago. Islands joined by ferry lanes; coastal fights everywhere.',
    names: ['Valcrest Isle', 'Kelpmeadow', 'Ironreef', 'Goldmere Quay', 'Saltmarsh', 'Driftwood', 'Barnacle Hythe', 'Blackmaw Rock', 'Grimscar Skerry', 'Sanctum of Ash', 'Cinder Atoll', 'Saltfang', 'Gullrock', "Wrecker's Cove"] },
  river: { name: 'The Long Valley', code: 'R', desc: 'A great river splits the land. Cross at bridges and fords; the river road carries the trade.',
    names: ['Valcrest Keep', 'Ferrybank', 'Thornwick Weir', 'Goldmere', 'Saltmarsh', 'Millbrook', 'Reedholm', 'Blackmaw Hold', 'Grimscar Ford', 'Sanctum of Ash', 'Cinderford', 'Saltfang', 'Gullrock', 'Eelmouth'] },
  mountain: { name: 'The High Kingdom', code: 'M', desc: 'Mountains everywhere. Towns sit in the valleys and the few passes are worth fighting for.',
    names: ['Valcrest Eyrie', 'Highpasture', 'Deepdelve', 'Goldmere', 'Saltmarsh', 'Pinescar', "Shepherd's Rest", 'Blackmaw Hold', 'Grimscar', 'Sanctum of Ash', 'Cinder Tarn', 'Saltfang', 'Gullrock', 'Cragwood'] },
};
const LAYOUT_BY_CODE = { A: 'archipelago', R: 'river', M: 'mountain' };
const layoutOf = g => (g && g.layout && LAYOUTS[g.layout]) ? g.layout : 'classic';

/* The river's course across the land (deterministic: it is part of the map, not the seed). */
const riverY = x => 410 + Math.sin(x / 230) * 125 + Math.sin(x / 97 + 1) * 28;
const RIVER_HALF = 15;

/* Town sites for a layout. Always deterministic, so the terrain can be rebuilt from the layout alone. */
function layoutTowns(layout) {
  const L = LAYOUTS[layout];
  if (!L || !L.names) return TOWNS;
  return TOWNS.map((d, i) => {
    let { x, y } = d;
    if (layout === 'river' && d.kind !== 'port' && x < 1800) {
      const ry = riverY(x), side = y < ry ? -1 : 1;
      y = U.clamp(Math.round(ry + side * Math.max(58, Math.abs(y - ry) * 0.45)), 60, 740);
    }
    if (layout === 'mountain') { x = Math.round(x + Math.sin(i * 2.1) * 18); y = Math.round(y + Math.cos(i * 1.7) * 18); }
    return Object.assign({}, d, { name: L.names[i] || d.name, x, y });
  });
}
/* Points that must stay dry land: towns, the company's starting camp, the keep site and the ruins. */
function layoutLandPts(layout) {
  return layoutTowns(layout).map(t => ({ x: t.x, y: t.y })).concat([{ x: 250, y: 380 }, { x: 690, y: 320 }, { x: 1500, y: 400 }, { x: 1640, y: 470 }, { x: 1380, y: 640 }, { x: 760, y: 640 }, { x: 980, y: 420 }]);
}
function prepLayout() {
  W.layout = layoutOf(G);
  W.townPts = layoutTowns(W.layout);
  W.landPts = W.layout === 'classic' ? null : layoutLandPts(W.layout);
}
/* Extra water for a layout (the classic coast is handled by isSea itself). */
function layoutSea(x, y) {
  const L = W.layout;
  if (!L || L === 'classic' || !W.landPts) return false;
  let dmin = 1e9; for (const p of W.landPts) { const d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < dmin) dmin = d; }
  if (L === 'archipelago') {
    const n = fbm(W.noiseE, x / 120 + 3, y / 120 + 5, 2) - 0.5;
    return dmin > 150 + n * 120;
  }
  if (L === 'river') {
    if (dmin < 48 || x > 1830) return false;
    const n = fbm(W.noiseM, x / 60 + 2, 1.7, 2) - 0.5;
    return Math.abs(y - riverY(x)) < RIVER_HALF + n * 8;
  }
  return false;
}
/* Extra height for a layout, applied before towns flatten their ground. */
function layoutElev(x, y, e) {
  if (W.layout === 'mountain') return e + 0.1 + (fbm(W.noiseM, x / 95 + 9, y / 95 + 3, 3) - 0.45) * 0.32;
  if (W.layout === 'river') { const d = Math.abs(y - riverY(x)); return e - Math.max(0, 1 - d / 140) * 0.12; } // a broad, low valley floor
  return e;
}
/* Crossing water: ferries in the isles, fords on the river. */
function layoutSeaSpeed() { return W.layout === 'archipelago' ? 0.4 : W.layout === 'river' ? 0.3 : W.layout === 'random' ? 0.25 : 0.08; }
/* Trade routes beyond the spanning tree. */
function layoutRoads(edges) {
  const L = layoutOf(G), has = (a, b) => edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
  if (L === 'archipelago') {
    // ferry lanes: every island town also runs boats to its nearest neighbour across the water
    for (const t of G.towns) { if (t.kind === 'keep') continue; const o = G.towns.filter(x => x !== t && x.kind !== 'keep' && (x.x < RIDGE_X) === (t.x < RIDGE_X)).sort((a, b) => U.dist(a, t) - U.dist(b, t))[1]; if (o && U.dist(o, t) < 380 && !has(t.id, o.id)) edges.push([t.id, o.id]); }
  }
  if (L === 'river') {
    // the river road: a chain along each bank, west to east
    for (const side of [-1, 1]) {
      const bank = G.towns.filter(t => t.kind !== 'keep' && t.x < RIDGE_X && Math.sign(t.y - riverY(t.x)) === side).sort((a, b) => a.x - b.x);
      for (let i = 0; i < bank.length - 1; i++) if (!has(bank[i].id, bank[i + 1].id)) edges.push([bank[i].id, bank[i + 1].id]);
    }
  }
  if (L === 'mountain') {
    // only the spanning tree and the pass: drop the classic extra roads
    return edges.filter(([a, b]) => !(a === 0 && b === 2) && !(a === 5 && b === 6));
  }
  return edges;
}
function layoutCode(layout) { return (LAYOUTS[layout] && LAYOUTS[layout].code) || ''; }
function layoutBox() {
  const L = LAYOUTS[layoutOf(G)];
  return `<div class="pbox sm"><b>${U.esc(L.name)}</b> · ${U.esc(L.desc)}</div>`;
}

/* ---------- phase 13: a random land from the scenario code ---------- */
LAYOUTS.random = { name: 'A land unknown', code: 'X', desc: 'A new land drawn from the scenario code: towns, lakes and hills in new places, with new names. The same code always draws the same land.' };
LAYOUT_BY_CODE.X = 'random';
const RL_A = ['Ash', 'Bram', 'Cold', 'Dun', 'Elm', 'Fen', 'Gor', 'Hay', 'Iron', 'Kil', 'Lark', 'Mire', 'Nor', 'Oak', 'Pike', 'Rook', 'Stone', 'Thorn', 'Wold', 'Yew'];
const RL_B = ['ford', 'by', 'mere', 'wick', 'stead', 'holm', 'ham', 'burn', 'gate', 'cross', 'fell', 'moor', 'ley', 'wall', 'mouth', 'hurst'];
function rlRng(seed) { let s = (seed ^ 0x5eed1e) >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* Town sites drawn from the seed: each town keeps its house and kind and its side of the Ashwall, but
   moves up to 170 paces, stays apart from the others and gets a new name. Ports keep their coast. */
function randomTowns(seed) {
  const r = rlRng(seed), placed = [], used = new Set();
  return TOWNS.map((d, i) => {
    let best = { x: d.x, y: d.y };
    if (d.kind !== 'port') for (let k = 0; k < 40; k++) {
      const x = Math.round(U.clamp(d.x + (r() - 0.5) * 340, 70, 1780)), y = Math.round(U.clamp(d.y + (r() - 0.5) * 340, 70, 730));
      if ((x < RIDGE_X) !== (d.x < RIDGE_X) || Math.abs(x - RIDGE_X) < 90) continue;
      if (placed.every(p => Math.hypot(p.x - x, p.y - y) > 125)) { best = { x, y }; break; }
    }
    placed.push(best);
    let name; do { name = RL_A[Math.floor(r() * RL_A.length)] + RL_B[Math.floor(r() * RL_B.length)]; } while (used.has(name)); used.add(name);
    const keep = d.kind === 'city' && /Keep|Hold|Sanctum/.test(d.name) ? d.name.split(' ')[0] + ' ' + name : name; // the great seats keep their house's name
    return Object.assign({}, d, { name: keep, x: best.x, y: best.y });
  });
}
const _layoutTowns = layoutTowns;
layoutTowns = function (layout, seed) { return layout === 'random' ? randomTowns(seed ?? (G ? G.seed : 1)) : _layoutTowns(layout); };
const _layoutSea = layoutSea;
layoutSea = function (x, y) {
  if (W.layout !== 'random') return _layoutSea(x, y);
  let dmin = 1e9; for (const p of W.landPts) { const d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < dmin) dmin = d; }
  return dmin > 95 && fbm(W.noiseE, x / 140 + 17, y / 140 + 3, 3) < 0.36; // lakes and inlets
};
const _layoutElev = layoutElev;
layoutElev = function (x, y, e) { return W.layout === 'random' ? e + (fbm(W.noiseM, x / 120 + 5, y / 120 + 9, 3) - 0.5) * 0.3 : _layoutElev(x, y, e); };
const _prepLayout = prepLayout;
prepLayout = function () {
  _prepLayout();
  if (W.layout === 'random') { W.townPts = layoutTowns('random', G.seed); W.landPts = W.townPts.map(t => ({ x: t.x, y: t.y })).concat([{ x: 250, y: 380 }, { x: 690, y: 320 }, { x: 1500, y: 400 }, { x: 1640, y: 470 }, { x: 1380, y: 640 }, { x: 760, y: 640 }, { x: 980, y: 420 }]); }
};

/* ---------- phase 13: the seasons change each land ---------- */
/* Winter freezes the Long Valley's river (cross anywhere), autumn and winter storms close the isles'
   ferry lanes for days at a time, and winter snow closes the High Kingdom's passes. */
function landSeason() { return typeof seasonOf === 'function' ? seasonOf().k : 'summer'; }
function layoutSeasonDaily() {
  const L = layoutOf(G), k = landSeason();
  const was = G.landState || {}; const now = {};
  if (L === 'river') now.frozen = k === 'winter';
  if (L === 'archipelago') { now.storm = (was.storm && G.day < (was.stormUntil || 0)) || ((k === 'autumn' || k === 'winter') && U.chance(0.06)); now.stormUntil = now.storm ? (was.storm ? was.stormUntil : G.day + U.ri(3, 6)) : 0; }
  if (L === 'mountain') now.snowbound = k === 'winter';
  if (now.frozen && !was.frozen) addLog('The river freezes hard. Armies and caravans cross the Long Valley wherever they like.', 'world', true);
  if (was.frozen && !now.frozen) addLog('The ice on the river breaks up. The fords and bridges matter again.', 'world', true);
  if (now.storm && !was.storm) addLog(`Storms close the ferry lanes between the isles until about day ${now.stormUntil}.`, 'world', true);
  if (was.storm && !now.storm) addLog('The storms blow out. The ferries sail again.', 'world');
  if (now.snowbound && !was.snowbound) addLog('Snow closes the high passes. Travel across the mountains is slow and bitter until spring.', 'world', true);
  if (was.snowbound && !now.snowbound) addLog('The passes open with the thaw.', 'world');
  G.landState = now;
  if (!!now.frozen !== !!was.frozen) redrawLand();
}
/* Frozen river water, drawn as ice on both maps. */
const frozenAt = (x, y) => !!(G && G.landState && G.landState.frozen && W.layout === 'river' && x < 1830 && isSea(x, y));
/* The map is redrawn when the river freezes or thaws. */
function redrawLand() { if (typeof document !== 'undefined' && typeof Game !== 'undefined' && Game.buildWorld && typeof OW !== 'undefined') try { Game.buildWorld(); } catch (e) { /* the map redraws on the next load */ } }
/* Speed changes for the season, applied on top of the land's own. */
function layoutSeasonSpeed(x, y, sp, onRoadNow) {
  const S = G && G.landState; if (!S) return sp;
  if (S.frozen && W.layout === 'river' && isSea(x, y) && x < 1830) return 0.85;
  if (S.storm && W.layout === 'archipelago' && isSea(x, y)) return 0.1;
  if (S.snowbound && W.layout === 'mountain') { const t = terrainAt(x, y); if (t === 'mountain' || t === 'hills') return Math.min(sp, onRoadNow ? 0.6 : 0.3); }
  return sp;
}

/* ---------- phase 13: troops and camp events of each land ---------- */
const LAND_TROOPS = {
  archipelago: { key: 'isle_wrecker', t: { name: 'Wrecker', kind: 'human', look: 'redtide', hp: [44, 54], melee: [50, 58], ranged: [44, 52], def: [2, 6], resolve: 40, weapon: ['spear', 'dagger'], armor: ['rags', 'gambeson'], helmet: ['none', 'hood'], shield: [null, 'buckler'] } },
  river: { key: 'fen_archer', t: { name: 'Fen archer', kind: 'human', look: 'bandit', hp: [40, 48], melee: [40, 48], ranged: [56, 64], def: [2, 6], resolve: 36, weapon: ['bow'], armor: ['gambeson'], helmet: ['hood'], shield: [null] } },
  mountain: { key: 'crag_clansman', t: { name: 'Crag clansman', kind: 'human', look: 'bandit', hp: [54, 64], melee: [56, 64], ranged: 30, def: [3, 7], resolve: 50, weapon: ['axe', 'mace'], armor: ['gambeson', 'mail'], helmet: ['cap'], shield: [null, 'buckler'] } },
};
for (const k in LAND_TROOPS) TROOPS[LAND_TROOPS[k].key] = LAND_TROOPS[k].t;
/* A brigand band of a land musters one or two of its own kind. */
function landTroop(p) { const T = LAND_TROOPS[layoutOf(G)]; return T && p && p.faction === 'bandits' && p.kind !== 'wolves' ? T.key : null; }
/* Installed once the event list exists (content.js calls this). */
function landEventsInstall() { if (typeof EVENTS === 'undefined' || EVENTS.some(e => e.id === 'isle_wreck')) return; EVENTS.push(
  { id: 'isle_wreck', title: 'Lights on the rocks', scene: 'storm', w: 3, cond: () => layoutOf(G) === 'archipelago' && alive().length ? { m: U.pick(alive()) } : null,
    text: c => `At night, lanterns swing on the headland: wreckers luring a merchant cog onto the rocks. ${c.m.name} wants to do something about it.`,
    choices: [
      { label: 'Douse the false lights', ok: c => { changeMood(c.m, 8); gainRenown(6, 'a ship saved'); changeRep('redtide', -5); changeRep('guild', 8); return 'The cog finds the channel. The wreckers curse you from the cliff, and Compact merchants hear of it.'; } },
      { label: 'Wait, and pick over the wreck', ok: c => { G.crowns += 90; changeMood(c.m, -6); return 'By dawn the beach is strewn with barrels. You fill your purse and try not to look at the drowned.'; } }] },
  { id: 'river_ferry', title: 'The ferryman\'s toll', scene: 'dawn', w: 3, cond: () => layoutOf(G) === 'river' && !(G.landState && G.landState.frozen) ? { m: U.pick(alive()) } : null,
    text: c => `The ferryman at the crossing doubles his toll for armed men. ${c.m.name} fingers a sword hilt.`,
    choices: [
      { label: 'Pay it (30 crowns)', ok: () => { G.crowns = Math.max(0, G.crowns - 30); return 'He grins and poles you across. Nobody likes him, but everyone needs him.'; } },
      { label: 'Take the ferry by force', ok: c => { changeMood(c.m, 4); const t = nearestTown(G.player); if (t) changeRep(t.owner, -8); return 'You pole yourselves across. The ferryman runs to complain to whoever rules here.'; } }] },
  { id: 'mtn_avalanche', title: 'Snow on the high road', scene: 'grey', w: 3, cond: () => layoutOf(G) === 'mountain' ? { m: U.pick(alive()) } : null,
    text: c => `A crack like thunder above the road. ${c.m.name} shouts, and the company scrambles as a slide of snow and rock comes down.`,
    choices: [
      { label: 'Dig out the road and push on', ok: () => { for (const m of alive()) changeMood(m, -3); G.food = Math.max(0, G.food - alive().length * 2); return 'A day lost to shovels and cold hands, but the road is clear.'; } },
      { label: 'Turn back for the valley', ok: () => 'You take the long way round. Slower, and nobody is buried.' }] },
); }
