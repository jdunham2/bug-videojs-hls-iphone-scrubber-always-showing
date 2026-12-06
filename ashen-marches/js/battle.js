'use strict';
/* Turn-based tactical battles on a square grid. Terrain, height, flanking, zones of control,
   stances, fatigue and morale all feed the fight. Maps are generated from the overworld terrain,
   with a walled variant for sieges. Rendering lives in battle-ui.js (2D) and three-battle.js (3D). */

const BT = {
  grass: { cost: 1, col: '#5d7a3a', h: 0.22 }, road: { cost: 1, col: '#9a8357', h: 0.2 }, forest: { cost: 2, col: '#3f5e2c', h: 0.24 },
  hill: { cost: 2, col: '#8a8a52', h: 0.62 }, mud: { cost: 2, col: '#5f4f36', h: 0.16 }, rock: { cost: 99, col: '#5d7a3a', h: 0.22 },
  water: { cost: 99, col: '#3b6077', h: 0.06 }, sand: { cost: 2, col: '#cdb47e', h: 0.16 }, rubble: { cost: 2, col: '#7f786b', h: 0.3 }, ruin: { cost: 99, col: '#8b8476', h: 0.24 }, wall: { cost: 99, col: '#7d766a', h: 1.5 }, gate: { cost: 1, col: '#6d5434', h: 0.24 }, gatec: { cost: 99, col: '#5a3d22', h: 0.24 }, rampart: { cost: 2, col: '#8a8275', h: 1.1 }, cover: { cost: 99, col: '#5f7d3b', h: 0.22 }, ash: { cost: 1, col: '#3d3833', h: 0.2 },
  deck: { cost: 1, col: '#8a6a42', h: 0.5 }, plank: { cost: 1, col: '#6d5434', h: 0.42 }, mast: { cost: 99, col: '#8a6a42', h: 0.5 },
  ladder: { cost: 3, col: '#8a6a3a', h: 1.2 }, ford: { cost: 3, col: '#4f7f93', h: 0.1 }, bridge: { cost: 1, col: '#7a5a36', h: 0.3 }, house: { cost: 99, col: '#6d5a44', h: 0.22 }, snow: { cost: 2, col: '#d4dadd', h: 0.22 },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const BattleHooks = {}; // optional listeners: onHit(att, def, dmg, head), onMiss, onDown(u), onShoot, onStance
const hook = (name, ...a) => { if (BattleHooks[name]) try { BattleHooks[name](...a); } catch (e) { console.error(e); } };

const Battle = { B: null };
/* Animation frames that keep going in a hidden tab (where requestAnimationFrame stops): a duel host
   who switches tabs must not freeze the battle. Tweens read the clock, so a late step just finishes. */
const animStep = f => (typeof document !== 'undefined' && document.hidden) ? setTimeout(f, 16) : requestAnimationFrame(f);
const bsleep = ms => U.sleep(ms * (typeof speedScale !== 'undefined' ? speedScale() : 1));

/* ---------- Map ---------- */
function genBattleMap(terrain, w, h) {
  const tiles = [];
  for (let y = 0; y < h; y++) { const row = []; for (let x = 0; x < w; x++) row.push({ t: 'grass', v: Math.random() }); tiles.push(row); }
  const blob = (type, n, size, x0, x1) => {
    for (let i = 0; i < n; i++) {
      let x = U.ri(x0 ?? 2, x1 ?? w - 3), y = U.ri(0, h - 1);
      for (let k = 0; k < size; k++) {
        if (x >= 0 && y >= 0 && x < w && y < h && tiles[y][x].t !== 'wall' && tiles[y][x].t !== 'gate') tiles[y][x].t = type;
        const d = U.pick(DIRS); x += d[0]; y += d[1];
      }
    }
  };
  const scatter = (type, n, x1) => { for (let i = 0; i < n; i++) tiles[U.ri(0, h - 1)][U.ri(2, x1 ?? w - 3)].t = type; };
  switch (terrain) {
    case 'forest': blob('forest', 7, 7); scatter('rock', 3); blob('hill', 1, 4); break;
    case 'hills': blob('hill', 4, 9); scatter('rock', 5); blob('forest', 2, 4); break;
    case 'swamp': blob('mud', 6, 8); blob('water', 2, 5); blob('forest', 2, 4); break;
    case 'mountain': blob('hill', 5, 8); scatter('rock', 10); break;
    case 'road': {
      const ry = U.ri(3, h - 4);
      blob('forest', 3, 5); scatter('rock', 2); blob('hill', 1, 5);
      for (let x = 0; x < w; x++) { tiles[ry][x].t = 'road'; if (U.chance(0.3)) tiles[ry + (U.chance(0.5) ? 1 : -1)][x].t = 'road'; }
      break;
    }
    case 'coast': {
      // the sea eats the bottom of the field; a sand strip runs above it
      for (let x = 0; x < w; x++) { const d = 1 + (Math.sin(x * 0.9 + w) > 0.3 ? 1 : 0); for (let y = h - d; y < h; y++) tiles[y][x].t = 'water'; tiles[h - d - 1][x].t = 'sand'; if (U.chance(0.5)) tiles[h - d - 2][x].t = 'sand'; }
      scatter('rock', 4); blob('sand', 2, 4); blob('hill', 1, 4);
      break;
    }
    case 'ruins': {
      for (let i = 0; i < 5; i++) { let x = U.ri(3, w - 4), y = U.ri(1, h - 2); const horiz = U.chance(0.5), len = U.ri(2, 4); for (let k = 0; k < len; k++) { if (tiles[y] && tiles[y][x] && U.chance(0.8)) tiles[y][x].t = 'ruin'; horiz ? x++ : y++; } }
      blob('rubble', 4, 4); scatter('ruin', 3); blob('forest', 1, 3);
      break;
    }
    case 'defend': {
      // your own walls: a rampart line you can stand on, two shut gates, the town behind
      const rx = 5, gates = [U.ri(1, 3), U.ri(h - 4, h - 2)];
      for (let y = 0; y < h; y++) { tiles[y][rx].t = gates.includes(y) ? 'gatec' : 'rampart'; tiles[y][rx].hp = 120; for (let x = rx + 1; x < w; x++) tiles[y][x].t = U.chance(0.35) ? 'road' : 'grass'; }
      blob('mud', 2, 4, 1, 3); scatter('rock', 2, 3);
      return tiles;
    }
    case 'siege': {
      // the town wall runs down the far side with two gates; the garrison waits behind it
      const wx = w - 3;
      const gates = [U.ri(1, 3), U.ri(h - 4, h - 2)];
      for (let y = 0; y < h; y++) { tiles[y][wx].t = gates.includes(y) ? 'gate' : 'wall'; tiles[y][wx + 1].t = 'road'; tiles[y][wx + 2].t = U.chance(0.3) ? 'road' : 'grass'; }
      blob('mud', 3, 5, 3, wx - 2); scatter('rock', 2, wx - 2); blob('hill', 1, 4, 3, wx - 3);
      break;
    }
    case 'deck': {
      // two ships side by side; boarding planks bridge the gap
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tiles[y][x].t = 'water';
      for (const [x0, x1] of [[0, 5], [8, 13]]) for (let y = 1; y < h - 1; y++) for (let x = x0; x <= x1; x++) if (!((y === 1 || y === h - 2) && (x === x0 || x === x1))) tiles[y][x].t = 'deck';
      const rows = U.shuffle([2, 3, 4, 5, 6, 7]).slice(0, 2);
      for (const y of rows) for (const x of [6, 7]) tiles[y][x].t = 'plank';
      for (const mx of [3, 10]) tiles[U.ri(4, 5)][mx].t = 'mast';
      for (let i = 0; i < 3; i++) { const x = U.pick([2, 4, 9, 11]), y = U.ri(2, h - 3); if (tiles[y][x].t === 'deck') { tiles[y][x].t = 'cover'; tiles[y][x].hp = 50; tiles[y][x].kind = 'crates'; } }
      for (const row of tiles) for (const t of row) t.lv = 0;
      return tiles;
    }
    case 'river': {
      // a river cuts the field; one bridge and two fords cross it
      blob('forest', 2, 4); blob('mud', 2, 3, 4, 9); scatter('rock', 2);
      let rx = U.ri(6, 7);
      const cols = [];
      for (let y = 0; y < h; y++) { const wide = U.chance(0.55); tiles[y][rx].t = 'water'; if (wide) tiles[y][rx + 1].t = 'water'; cols.push([rx, wide]); if (U.chance(0.3)) rx = U.clamp(rx + U.pick([-1, 1]), 5, 8); }
      const rows = U.shuffle([...Array(h).keys()]).slice(0, 3);
      rows.forEach((y, i) => { const [cx, wide] = cols[y]; for (const x of wide ? [cx, cx + 1] : [cx]) tiles[y][x].t = i === 0 ? 'bridge' : 'ford'; });
      break;
    }
    case 'village': {
      // a farming hamlet, some of it already burning
      const ry = U.ri(3, h - 4);
      for (let x = 0; x < w; x++) tiles[ry][x].t = 'road';
      const houses = [];
      for (let i = 0; i < 40 && houses.length < 7; i++) { const x = U.ri(4, w - 5), y = U.ri(0, h - 1); if (tiles[y][x].t === 'grass' && Math.abs(y - ry) >= 1 && !houses.some(o => Math.abs(o[0] - x) + Math.abs(o[1] - y) < 2)) { tiles[y][x].t = 'house'; houses.push([x, y]); } }
      U.shuffle(houses).slice(0, U.ri(2, 3)).forEach(([x, y]) => { tiles[y][x].fire = 4; });
      for (let i = 0; i < 4; i++) { const x = U.ri(3, w - 4), y = U.ri(0, h - 1); if (tiles[y][x].t === 'grass') { tiles[y][x].t = 'cover'; tiles[y][x].hp = 60; tiles[y][x].kind = 'fence'; } }
      blob('forest', 1, 3); scatter('rock', 1);
      break;
    }
    case 'pass': {
      // cliffs close in from both sides; the way narrows to a two-tile choke in the middle
      for (let x = 3; x < w - 3; x++) {
        for (const y of [0, h - 1]) tiles[y][x].t = 'rock';
        for (const y of [1, h - 2]) tiles[y][x].t = U.chance(0.55) ? 'rock' : 'hill';
      }
      const cx = U.ri(6, 7);
      for (let x = cx; x <= cx + 1; x++) for (let y = 1; y < h - 1; y++) if (y < Math.floor(h / 2) - 1 || y > Math.floor(h / 2)) tiles[y][x].t = y === 2 || y === h - 3 ? 'hill' : 'rock';
      blob('hill', 1, 3, 3, cx - 1); blob('hill', 1, 3, cx + 2, w - 4);
      for (const row of tiles) for (const t of row) if (t.t === 'rock') t.cliff = true;
      break;
    }
    default: blob('forest', 4, 5); blob('hill', 2, 6); scatter('rock', 3);
  }
  if (['plains', 'road', 'ruins', 'coast', 'forest'].includes(terrain)) for (let i = 0, n = U.ri(2, 4); i < n; i++) { const x = U.ri(3, w - 4), y = U.ri(0, h - 1); if (tiles[y][x].t === 'grass' || tiles[y][x].t === 'road' || tiles[y][x].t === 'sand') { tiles[y][x].t = 'cover'; tiles[y][x].hp = 60; tiles[y][x].kind = U.pick(['crates', 'fence', 'cart']); } }
  // keep deployment zones clear and the field connected
  for (let y = 0; y < h; y++) for (const x of [0, 1, 2, w - 2, w - 1]) if (BT[tiles[y][x].t].cost > 2 && tiles[y][x].t !== 'wall') tiles[y][x].t = 'grass';
  for (let guard = 0; guard < 80 && !connected(tiles, w, h); guard++) {
    const blocked = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (BT[tiles[y][x].t].cost > 50 && tiles[y][x].t !== 'wall') blocked.push([x, y]);
    if (!blocked.length) break;
    const [bx, by] = U.pick(blocked); tiles[by][bx].t = 'grass';
  }
  addElevation(tiles, terrain, w, h);
  return tiles;
}
/* Hills are one level up. Hill country and crags also get a plateau two levels up:
   its edge is a cliff except where stairs (a goat path) lead up. */
function addElevation(tiles, terrain, w, h) {
  for (const row of tiles) for (const t of row) t.lv = t.t === 'hill' ? 1 : 0;
  if (['river', 'village', 'pass'].includes(terrain) || (!['hills', 'mountain'].includes(terrain) && !U.chance(0.3))) return;
  const cx = U.ri(4, w - 5), cy = U.ri(2, h - 3), r = U.ri(1, 2);
  const edge = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    if (!tiles[y] || !tiles[y][x]) continue;
    const t = tiles[y][x]; if (BT[t.t].cost > 50) t.t = 'hill';
    t.t = t.t === 'forest' ? 'forest' : 'hill'; t.lv = 2;
    if (Math.abs(x - cx) === r || Math.abs(y - cy) === r) edge.push(t);
  }
  U.shuffle(edge).slice(0, 2).forEach(t => { t.stairs = true; });
  // a ring of slope around part of the plateau
  for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++) { const t = tiles[y] && tiles[y][x]; if (t && t.lv === 0 && BT[t.t].cost < 50 && U.chance(0.35)) { t.t = 'hill'; t.lv = 1; } }
}
function connected(tiles, w, h) {
  const seen = new Set(['0,' + (h >> 1)]), q = [[0, h >> 1]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === w - 1) return true;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen.has(k) || BT[tiles[ny][nx].t].cost > 50) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return false;
}

/* ---------- Units ---------- */
function abilitiesFor(weapon, shield, perks) {
  const a = ITEMS[weapon].abil.slice();
  if (ITEMS[weapon].range) a.push('firearrow');
  if (shield) a.push('shieldwall');
  for (const p of perks || []) if (PERKS[p] && PERKS[p].abil && !(PERKS[p].abil === 'shieldbash' && !shield)) a.push(PERKS[p].abil);
  return a;
}
function gearWeight(weapon, armor, helmet, shield) {
  return (GEAR_WEIGHT[weapon] || 0) + (GEAR_WEIGHT[armor] || 0) + (GEAR_WEIGHT[helmet] || 0) + (shield ? GEAR_WEIGHT[shield] || 0 : 0);
}
function unitFromMerc(m) {
  const weapon = m.weapon ? m.weapon.base : 'club';
  const bonds = m.bonds || {};
  return {
    id: 'm' + m.id, team: 'P', ref: m.id, name: m.name.split(' ')[0], full: m.name, kind: 'human',
    hp: Math.max(1, m.hp), mhp: mstat(m, 'mhp'), melee: mstat(m, 'melee'), ranged: mstat(m, 'ranged'), def: mstat(m, 'def'),
    resolve: mstat(m, 'resolve'), move: mstat(m, 'move'), armor: mstat(m, 'armor'), helm: mstat(m, 'helm'), shieldDef: mstat(m, 'shield'),
    mfat: mstat(m, 'mfat'), fat: 0,
    init: 95 + (m.traits.includes('quick') ? 8 : 0) + (m.spec === 'tactician' ? 8 : 0) + m.level * 2 - Math.round(gearWeight(weapon, m.armor && m.armor.base, m.helmet && m.helmet.base, m.shield && m.shield.base) / 2),
    weapon, shield: m.shield ? m.shield.base : null, perks: m.perks.slice(), traits: m.traits.slice(),
    friends: Object.keys(bonds).filter(k => bonds[k] >= 30).map(k => 'm' + k),
    doll: mercDoll(m), abil: abilitiesFor(weapon, m.shield, m.perks), st: {}, xp: 0, kills: 0, hits: 0,
    wmult: m.weapon ? QUALITY[qOf(m.weapon)].dmg : 1, whit: m.weapon ? QUALITY[qOf(m.weapon)].hit : 0,
  };
}
function unitFromTroop(key, team, faction, extra) {
  const T = TROOPS[key];
  const weapon = U.pick(T.weapon), shield = ITEMS[weapon].twoHand ? null : U.pick(T.shield);
  const armor = U.pick(T.armor), helmet = U.pick(T.helmet);
  const look = T.look === 'militia' ? 'militia' : T.look;
  const doll = Object.assign(newLook(T.kind, look), { weapon, armor, helmet, shield, big: !!T.big, mounted: !!T.mounted });
  if (look === 'militia' && faction) doll.tabard = FACTIONS[faction].color;
  const u = {
    id: 'u' + (Battle._uid = (Battle._uid || 0) + 1), team, name: T.name, full: T.name, kind: T.kind, troop: key,
    hp: 0, mhp: rangeVal(T.hp), melee: rangeVal(T.melee), ranged: rangeVal(T.ranged), def: rangeVal(T.def), resolve: T.resolve,
    move: T.move || 4, armor: ITEMS[armor].armor, helm: ITEMS[helmet].armor, shieldDef: shield ? ITEMS[shield].def : 0,
    mfat: (T.kind === 'human' ? 100 : 120) - gearWeight(weapon, armor, helmet, shield), fat: 0,
    init: (T.kind === 'wolf' ? 120 : T.kind === 'orc' ? 86 : 96) - Math.round(gearWeight(weapon, armor, helmet, shield) / 2) + U.ri(-4, 4) + (T.mounted ? 18 : 0),
    mounted: !!T.mounted,
    weapon, shield, perks: [], traits: [], friends: [], doll, abil: abilitiesFor(weapon, shield, []), st: {}, xp: 0, kills: 0, hits: 0,
  };
  Object.assign(u, extra || {});
  u.hp = u.mhp;
  return u;
}
function unitFromRival(r) {
  const L = r.level;
  const weapon = L >= 5 ? 'greatsword' : L >= 4 ? 'lance' : L >= 2 ? U.pick(['sword', 'axe', 'mace']) : U.pick(['axe', 'sword']);
  const armor = L >= 4 ? 'scale' : L >= 2 ? 'mail' : 'gambeson';
  const helmet = L >= 5 ? 'greathelm' : L >= 3 ? 'kettle' : 'cap';
  const shield = ITEMS[weapon].twoHand ? null : L >= 3 ? 'kite' : 'buckler';
  const tmpl = r.faction ? FACTIONS[r.faction].troops[0][0] : 'bandit_raider';
  const u = unitFromTroop(tmpl, 'E', r.faction || 'bandits');
  Object.assign(u, {
    name: r.name.split(' ').slice(0, r.faction ? 2 : 1).join(' '), full: `${r.name}, ${rivalTitle(r)}`, rivalId: r.id, leader: true,
    mhp: 66 + L * 7, melee: 62 + L * 3, def: 6 + L, resolve: 60 + L * 4, weapon, shield, armor: ITEMS[armor].armor + Math.floor(L / 2), helm: ITEMS[helmet].armor, shieldDef: shield ? ITEMS[shield].def : 0,
    mfat: 110 - gearWeight(weapon, armor, helmet, shield), abil: abilitiesFor(weapon, shield, L >= 3 ? ['rally'] : []),
  });
  u.doll = Object.assign({}, r.look, { weapon, armor, helmet, shield, kind: r.look.kind || 'human', look: r.faction ? TROOPS[tmpl].look : 'bandit', tabard: r.faction ? FACTIONS[r.faction].color : '#3a2f28' });
  applyArchetype(u, r);
  u.hp = u.mhp;
  return u;
}
function enemyUnitsFor(p) {
  if (p.kind === 'dragon') return [dragonUnit()];
  const n = U.clamp(Math.round(p.strength * (p.kind === 'camp' ? 0.7 : 0.85) * (DIFFICULTY[G.diff || 'standard'].enemy)), 2, 11);
  let comp;
  if (p.kind === 'wolves' || p.kind === 'den') comp = [['wolf', 1]];
  else if (p.kind === 'caravan') comp = [['caravan_hand', 4], [p.faction === 'valcrest' ? 'valcrest_xbow' : 'guild_xbow', 1], [p.faction === 'valcrest' ? 'valcrest_footman' : 'guild_guard', 2]];
  else comp = p.comp || FACTIONS[p.faction].troops;
  const units = [];
  const r = p.rivalId && rivalById(p.rivalId);
  if (r && r.alive) {
    units.push(unitFromRival(r));
    // seasoned captains keep a lieutenant at their side
    if (r.level >= 3) { const lt = unitFromTroop('bandit_raider', 'E', 'bandits'); lt.name = 'Lieutenant'; lt.full = `${r.name.split(' ')[0]}'s lieutenant`; lt.mhp = lt.hp = 60 + r.level * 3; lt.melee += 4; units.push(lt); }
    if (r.arch === 'tamer') for (let i = 0; i < 2; i++) { const wf = unitFromTroop('wolf', 'E', 'beasts'); wf.full = `${r.name.split(' ')[0]}'s direwolf`; units.push(wf); }
  }
  let ranged = 0;
  while (units.length < n) {
    let key = U.wpick(comp, c => c[1])[0];
    if (ITEMS[TROOPS[key].weapon[0]].range && ranged >= Math.ceil(n / 3)) key = comp[0][0];
    if (ITEMS[TROOPS[key].weapon[0]].range) ranged++;
    if (p.kind === 'raiders' && key === 'bandit_thug' && U.chance(0.2)) key = 'bandit_raider';
    { const lt = typeof landTroop === 'function' && landTroop(p); if (lt && U.chance(0.2)) key = lt; } // a land's own brigands
    units.push(unitFromTroop(key, 'E', p.faction));
  }
  return units;
}

/* ---------- Setup ---------- */
Battle.start = function (opts) {
  return new Promise(resolve => {
    const p = opts.party;
    const w = 14, h = 10;
    const siegeTown = p.state === 'siege' && G.towns.find(t => t.siege && t.siege.by === p.id);
    let terrain = terrainAt(p.x, p.y);
    if (onRoad(p.x, p.y)) terrain = 'road';
    const defend = siegeTown && siegeTown.owner === 'player' && (opts.defend || U.dist(G.player, siegeTown) < 45);
    if (defend) terrain = 'defend';
    else if (siegeTown || p.kind === 'garrison') terrain = 'siege';
    else if (nearSea(p)) terrain = W.layout === 'river' && p.x < 1780 && Math.abs(p.y - riverY(p.x)) < 90 ? 'river' : 'coast';
    else if ((G.ruins || []).some(r => U.dist(r, p) < 55)) terrain = 'ruins';
    else if (p.kind !== 'garrison') {
      const nt = nearestTown(p, t => t.kind !== 'keep');
      if (nt && U.dist(nt, p) < 50 && (nt.raidedUntil > G.day || (p.kind === 'raiders' && U.chance(0.5)))) terrain = 'village';
      else if (terrain === 'mountain' && (inRidge(p.x, p.y) || U.chance(0.4))) terrain = 'pass';
      else if (['plains', 'forest', 'road'].includes(terrain) && U.chance(0.18)) terrain = 'river';
    }
    if (p.corsair || p.fleet) terrain = 'deck';
    if (opts.terrain) terrain = opts.terrain;
    const B = Battle.B = {
      w, h, tiles: genBattleMap(terrain, w, h), terrain, units: [], round: 1, phase: 'D', sel: null, abil: null, busy: false,
      floaters: [], fx: [], barks: [], log: [], party: p, resolve, over: false, hover: null, initial: { P: 0, E: 0 }, lost: { P: 0, E: 0 },
      rivals: [], downed: [], allyName: null, siege: null, opts, deployMax: 2, deployMin: 0, corpses: [],
    };
    if (WORLD_SHAPED.includes(terrain) && !opts.terrain && !p.corsair && !p.fleet) shapeFromWorld(B, p);
    if (defend) { B.defend = siegeTown.name; B.deployMin = 5; B.deployMax = w - 1; }
    B.night = daylight() < 0.35; B.weather = G.weather ? G.weather.t : 'clear';
    if (opts.night != null) B.night = opts.night;
    if (typeof seasonBattle === 'function') seasonBattle(B);
    // player
    const squad = alive().filter(m => !m.reserve).slice(0, 8);
    const tact = squad.some(m => m.perks.includes('tactician') || m.spec === 'tactician');
    if (tact) B.deployMax = 3;
    const ys = spread(squad.length, h);
    squad.forEach((m, i) => { const u = unitFromMerc(m); u.x = defend ? 5 + (i % 2 ? 2 : 1) : (squad.length > 5 && i % 2 ? 0 : 1) + (tact ? 1 : 0); u.y = ys[i]; u.ang = defend ? Math.PI : 0; place(u); });
    if (squad.some(m => m.perks.includes('inspiring'))) for (const u of B.units) u.resolve += 6;
    kingdomBattleBonus(B, squad);
    socialBattleBonus(B);
    if (G.relic) for (const u of B.units) u.resolve += 5;
    // enemies
    const foes = opts.foeUnits || enemyUnitsFor(p); // a duel brings the other captain's company
    const assault = p.kind === 'garrison' && (p.stage || 1) === 1;
    const fx = defend ? 1 : assault ? w - 2 : siegeTown ? w - 6 : w - 2;
    const fy = spread(foes.length, h);
    foes.forEach((u, i) => {
      u.x = fx + (foes.length > 6 && i % 2 ? 1 : 0);
      if ((!siegeTown || assault) && foes.length > 6 && i % 2) u.x = w - 1;
      if (defend) u.x = i % 2 ? 0 : 2;
      u.y = fy[i]; u.ang = defend ? 0 : Math.PI;
      if (u.leader) u.x = defend ? 0 : siegeTown ? fx + 1 : w - 1;
      place(u);
    });
    // a besieged garrison sallies out from behind its walls
    if (defend) {
      B.siege = siegeTown.name; B.allyName = `${siegeTown.name} garrison`;
      const n = U.clamp(Math.floor(siegeTown.garrison / 3), 1, 4), ay = spread(n, h);
      for (let i = 0; i < n; i++) { const u = unitFromTroop('militia', 'A', 'player'); u.x = w - 2; u.y = ay[i]; u.ang = Math.PI; place(u); }
      const ram = unitFromTroop('militia', 'E', p.faction, { name: 'Ram', full: 'Siege ram', kind: 'ram', noncombat: true, mhp: 140, armor: 14, helm: 14, move: 3, weapon: 'ram', abil: [], init: 70 });
      ram.hp = ram.mhp; ram.doll = { kind: 'ram' }; ram.x = 1; ram.y = Math.floor(h / 2); place(ram);
    } else if (siegeTown && !hostile(siegeTown.owner, 'player')) {
      B.siege = siegeTown.name; B.allyName = `${siegeTown.name} garrison`;
      const n = U.clamp(Math.floor(siegeTown.garrison / 3), 2, 4);
      const ay = spread(n, h);
      for (let i = 0; i < n; i++) { const key = FACTIONS[siegeTown.owner].troops[0][0]; const u = unitFromTroop(i === n - 1 && n > 2 ? FACTIONS[siegeTown.owner].troops[1][0] : key, 'A', siegeTown.owner); u.x = w - 2; u.y = ay[i]; u.ang = Math.PI; place(u); }
    }
    // assaults: the gates are shut, and the company brings a ram
    if (assault) {
      for (const row of B.tiles) for (const t of row) if (t.t === 'gate') { t.t = 'gatec'; t.hp = 110; }
      const ram = unitFromTroop('militia', 'P', 'player', { name: 'Ram', full: 'Battering ram', kind: 'ram', noncombat: true, mhp: 140, armor: 14, helm: 14, move: 3, weapon: 'ram', abil: [], init: 70 });
      if (G.engines && G.engines.ram) { ram.mhp = 220; ram.armor = ram.helm = 20; ram.full = 'Iron-shod ram'; }
      ram.hp = ram.mhp; ram.doll = { kind: 'ram' }; ram.x = 2; ram.y = Math.floor(h / 2); place(ram);
      useSiegeEngines(B);
    }
    if (!opts.duel) addHelpers(B, p, h);
    applyFormation(B);
    if (typeof enemyFormation === 'function' && !opts.duel) { enemyFormation(B, p); weatherOrders(B); }
    if (defend && typeof enemyEngines === 'function') enemyEngines(B, p);
    B.tiles0 = B.tiles.map(r => r.map(t => ({ t: t.t, v: t.v, lv: t.lv || 0, stairs: !!t.stairs }))); B.replay = [];
    if (!opts.duel) { setupAmbush(B, p, opts, !!(defend || siegeTown)); setupReinforcements(B, p, squad); roadReinforcements(B, p); }
    for (const u of B.units) { u.px = u.x; u.py = u.y; if (u.team !== 'A' && !u.noncombat) B.initial[u.team]++; u.mor = U.clamp(Math.round(50 + u.resolve / 2), 40, 100); u.mor0 = u.mor; }
    if (defend) B.obj = { type: 'walls', text: `Hold the walls of ${siegeTown.name}. Attackers must raise ladders or break a gate; you fight from above.` };
    else if (!opts.duel) setupObjective(B, p, assault);
    BattleUI.open();
    blog(`${G.company} engages ${partyLabel(p)} on ${TERRAIN_NAMES[terrain].toLowerCase()}.`);
    if (B.siege) blog(`The ${B.allyName} waits behind the walls to sally out.`);
    B.sel = live('P')[0] || null;
    BattleUI.banner('Deploy your company, then begin');
    if (B.obj) blog('Objective: ' + B.obj.text);
    if (B.night) blog('Night battle: you only see enemies near your soldiers, and arrows fly blind (-10).');
    if (B.weather === 'rain') blog('Rain: arrows -10 to hit, and fire will not spread.');
    if (B.weather === 'fog') blog('Fog: bows reach only 4 tiles, and you only see enemies close by.');
    if (terrain === 'deck') blog('Boarding action! Cross the planks or shoot across the water.');
    if (terrain === 'river') blog('River crossing: water blocks the way except at the bridge and the fords. Soldiers wading a ford are easier to hit (+10).');
    if (terrain === 'village') blog('The village is burning. Fire spreads from house to house; burnt houses collapse into rubble.');
    if (terrain === 'pass') blog('Mountain pass: cliffs funnel both sides through a narrow choke. Hold the ledges for height.');
    if (B.ambush) blog('Ambush! Part of the enemy lies hidden close by. They strike when you come near.');
    else if (B.spotted) blog('Your sentries spotted the ambush before it was sprung. Nobody is hidden.');
    if (B.reinfE) blog(`Scouts report more enemies on the way: reinforcements expected around round ${B.reinfE.round}.`);
    if (B.reinfP) blog(`${B.reinfP.ids.length} of your soldiers are still on the road and will arrive around round ${B.reinfP.round}.`);
    BattleUI.refresh();
  });
};
function spread(n, h) {
  const out = [], gap = Math.max(1, Math.floor(h / Math.max(n, 1)));
  const start = Math.max(0, Math.floor((h - (n - 1) * gap - 1) / 2));
  for (let i = 0; i < n; i++) out.push(U.clamp(start + i * gap, 0, h - 1));
  const used = new Set(); return out.map(y => { if (used.size >= h) used.clear(); while (used.has(y)) y = (y + 1) % h; used.add(y); return y; });
}
function place(u) {
  const B = Battle.B;
  for (let r = 0; r < 5; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = U.clamp(u.x + dx, 0, B.w - 1), y = U.clamp(u.y + dy, 0, B.h - 1);
    if (passable(x, y) && !unitAt(x, y)) { u.x = x; u.y = y; B.units.push(u); return; }
  }
}
function blog(t) { const B = Battle.B; B.log.unshift(t); if (B.log.length > 40) B.log.length = 40; BattleUI.renderLog(); }

/* ---------- Queries ---------- */
const tileAt = (x, y) => Battle.B.tiles[y] && Battle.B.tiles[y][x];
const passable = (x, y) => { const t = tileAt(x, y); return t && BT[t.t].cost < 50; };
const unitAt = (x, y) => Battle.B.units.find(u => u.x === x && u.y === y && !u.gone);
const live = team => Battle.B.units.filter(u => !u.gone && (team ? u.team === team : true));
const foesOf = u => Battle.B.units.filter(o => !o.gone && isFoe(u, o));
function isFoe(a, b) { return a.team === 'E' ? b.team !== 'E' : b.team === 'E'; }
const adjFoes = (u, x, y) => foesOf(u).filter(o => Math.max(Math.abs(o.x - (x ?? u.x)), Math.abs(o.y - (y ?? u.y))) === 1);
const isRanged = u => !!ITEMS[u.weapon].range;
const meleeReach = u => ITEMS[u.weapon].reach || ((u.weapon === 'spear') && u.perks.includes('longarm') ? 2 : 1);
const fam = u => WEAPON_FAM[u.weapon];
function tileCost(u, x, y) {
  const tile = tileAt(x, y), t = tile.t, c = BT[t].cost;
  if (c > 50) return 99;
  if (t === 'rampart' && u.team === 'E') return tile.ladder ? 2 : 99; // attackers need ladders
  if (u.mounted && (t === 'forest' || t === 'mud' || t === 'rubble')) return 3; // horses hate trees and mud
  if (tile.fort === 'stakes') { const f = fortCost(u, tile); if (f > 50) return 99; return (u.perks.includes('pathfinder') ? 1 : c) + f; }
  return (u.perks.includes('pathfinder') ? 1 : c) + (tile.fire ? 2 : 0);
}
function abilCost(u, a) {
  let c = ABILITIES[a].fat ?? 12;
  if ((a === 'shoot' || a === 'aimed') && u.perks.includes('quickdraw')) c = Math.round(c * 0.65);
  if (a === 'riposte' && u.perks.includes('whirlwind')) c = 0;
  return c;
}
const canAfford = (u, a) => u.fat + abilCost(u, a) <= u.mfat;
function spend(u, a) { u.fat = Math.min(u.mfat, u.fat + abilCost(u, a)); }

function reachable(u) {
  const B = Battle.B, out = new Map();
  const mp = u.moved || u.st.pinned ? 0 : u.move + (B.round === 1 && u.team === 'P' && B.tactician ? 1 : 0);
  const key = (x, y) => x + ',' + y;
  out.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null });
  const open = [{ x: u.x, y: u.y, cost: 0 }];
  // moving costs fatigue too: 2 per point of terrain cost
  const fatLeft = Math.floor((u.mfat - u.fat) / 2);
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    const curIsStart = cur.x === u.x && cur.y === u.y;
    if (!curIsStart && adjFoes(u, cur.x, cur.y).length) continue; // zone of control stops movement
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= B.w || ny >= B.h) continue;
      const c = tileCost(u, nx, ny) + stepExtra(cur.x, cur.y, nx, ny); if (c > 50) continue;
      const occ = unitAt(nx, ny);
      if (occ && isFoe(u, occ)) continue;
      const nc = cur.cost + c;
      if (nc > mp || nc > fatLeft) continue;
      const k = key(nx, ny), ex = out.get(k);
      if (ex && ex.cost <= nc) continue;
      out.set(k, { x: nx, y: ny, cost: nc, prev: key(cur.x, cur.y) });
      open.push({ x: nx, y: ny, cost: nc });
    }
  }
  for (const [, v] of out) { const o = unitAt(v.x, v.y); if (o && o !== u) v.blocked = true; }
  return out;
}
function pathTo(reach, x, y) {
  const path = []; let k = x + ',' + y;
  while (k) { const n = reach.get(k); if (!n) return null; path.unshift({ x: n.x, y: n.y, cost: n.cost }); k = n.prev; }
  return path;
}

function lineBlocked(a, b) {
  let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) break;
    const tl = tileAt(x0, y0), t = tl.t;
    if (t === 'rock' || t === 'wall' || t === 'ruin') return true;
    if ((tl.lv || 0) > Math.max(lvAt(a), lvAt(b))) return true; // a ridge in between
  }
  return false;
}

function canTarget(att, def, abil, from) {
  if (!def || def.gone || !isFoe(att, def)) return false;
  const pos = from || att, A = ABILITIES[abil];
  if (!A || A.target !== 'enemy') return false;
  if (!canAfford(att, abil)) return false;
  const d = cheb(pos, def);
  if (A.ranged) {
    if (!isRanged(att)) return false;
    if (A.needStill && !att.perks.includes('quickdraw') && (att.moved || (from && (from.x !== att.x || from.y !== att.y)))) return false;
    let maxR = ITEMS[att.weapon].range + Math.max(0, lvAt(pos) - lvAt(def));
    if (Battle.B.weather === 'fog') maxR = Math.min(maxR, 4);
    return d >= 1 && d <= maxR && !lineBlocked(pos, def) && seenBy(att, def);
  }
  if (isRanged(att)) return false;
  if (abil === 'shieldbash') return d === 1;
  return d >= 1 && d <= meleeReach(att) && (d === 1 || !lineBlocked(pos, def));
}

function hitChance(att, def, abil, from) {
  const pos = from || att;
  const A = ABILITIES[abil] || ABILITIES.strike;
  const W = ITEMS[att.weapon];
  const ranged = !!A.ranged;
  const parts = [];
  let v = (ranged ? att.ranged : att.melee) + W.hit + (att.whit || 0);
  if (!ranged && fam(att) === 'blade' && att.perks.includes('bladedrill')) { v += 8; parts.push(['Blade drill', 8]); }
  if (!ranged && fam(att) === 'pole' && att.perks.includes('poledrill')) { v += 8; parts.push(['Pole drill', 8]); }
  let shield = def.shieldDef * (def.st.shieldwall ? 2 : 1) + (def.shield && def.perks.includes('bulwark') ? 4 : 0);
  v -= def.def + shield;
  if (def.st.riposte && def.perks.includes('whirlwind')) { v -= 10; parts.push(['Whirlwind guard', -10]); }
  const at = tileAt(pos.x, pos.y).t, dt = tileAt(def.x, def.y).t;
  if (dt === 'forest') { const m = ranged ? -15 : -5; v += m; parts.push(['Target in trees', m]); }
  if (dt === 'mud') { v += 10; parts.push(['Target in mud', 10]); }
  if (tileAt(def.x, def.y).fort === 'trench') { const m = ranged ? -15 : -10; v += m; parts.push(['Target in a trench', m]); }
  const dl = lvAt(pos) - lvAt(def);
  if (dl > 0) { const m = 10 * Math.min(2, dl); v += m; parts.push(['High ground', m]); }
  if (dl < 0) { const m = -10 * Math.min(2, -dl); v += m; parts.push(['Target above you', m]); }
  if (ranged && Battle.B.night) { v -= 10; parts.push(['Darkness', -10]); }
  if (ranged && Battle.B.weather === 'rain') { v -= 10; parts.push(['Rain', -10]); }
  if (ranged && coverBetween(pos, def)) { v -= 20; parts.push(['Behind cover', -20]); }
  if (tileAt(def.x, def.y) && tileAt(def.x, def.y).t === 'ford') { v += 10; parts.push(['Wading a ford', 10]); }
  if (att.ambushBonus) { v += 15; parts.push(['Ambush', 15]); }
  if (att.st.hexed) { v -= 10; parts.push(['Hexed', -10]); }
  if (at === 'rampart' && dt !== 'rampart') { v += 12; parts.push(['From the walls', 12]); }
  if (dt === 'rampart' && at !== 'rampart') { v -= 12; parts.push(['Target on the walls', -12]); }
  if (dt === 'gate') { v -= 10; parts.push(['Holding the gate', -10]); }
  if (!ranged) {
    const flankers = Battle.B.units.filter(o => !o.gone && o !== att && !isFoe(att, o) && cheb(o, def) === 1 && !(o.x === pos.x && o.y === pos.y)).length;
    if (flankers) { const m = Math.min(3, flankers) * 8; v += m; parts.push([`Flanked by ${flankers}`, m]); }
    const arc = facingArc(def, pos);
    if (arc === 'rear') { v += 10; parts.push(['From behind', 10]); } else if (arc === 'side') { v += 5; parts.push(['From the side', 5]); }
    if (cheb(pos, def) === 2) { v -= 5; parts.push(['Reach', -5]); }
  } else {
    const d = cheb(pos, def);
    if (d > 2 && !att.perks.includes('deadeye')) { const m = -(d - 2) * 4; v += m; parts.push(['Range', m]); }
    if (adjFoes(att, pos.x, pos.y).length) { v -= 15; parts.push(['Enemy adjacent', -15]); }
  }
  if (att.friends && att.friends.length && Battle.B.units.some(o => !o.gone && att.friends.includes(o.id) && cheb(o, pos) === 1)) { v += 5; parts.push(['Friend at their side', 5]); }
  if (abil === 'aimed') { v += 15; parts.push(['Aimed', 15]); }
  if (abil === 'sweep') { v -= 10; parts.push(['Sweep', -10]); }
  if (abil === 'hook') { v -= 10; parts.push(['Hook', -10]); }
  if (att.st.wavering) { v -= 10; parts.push(['Wavering', -10]); }
  if (def.st.wavering) { v += 10; parts.push(['Target wavering', 10]); }
  if (att.st.rallied) { v += 10; parts.push(['Rallied', 10]); }
  if (att.mounted && !ranged && (att.chargeDist || 0) >= 3) { v += 10; parts.push(['Charge', 10]); }
  if (lanceCharge(att, def)) { v += 5; parts.push(['Lance charge', 5]); }
  if (att.fat > att.mfat * 0.85) { v -= 8; parts.push(['Exhausted', -8]); }
  if (shield) parts.push([def.st.shieldwall ? 'Shieldwall' : 'Shield', -shield]);
  return { v: U.clamp(Math.round(v), 5, 95), parts };
}

function dmgRange(att, def, abil) {
  const W = ITEMS[att.weapon];
  let mult = att.wmult || 1;
  if (att.traits.includes('bloodthirsty')) mult += 0.1;
  if (att.perks.includes('executioner') && def.hp < def.mhp / 2) mult += 0.25;
  if (att.perks.includes('deadeye') && W.range) mult += 0.15;
  if (att.perks.includes('duelist') && fam(att) === 'blade' && adjFoes(att).length <= 1) mult += 0.2;
  if (abil === 'bash') mult -= 0.15;
  if (abil === 'shieldbash') mult -= 0.5;
  if (abil === 'backstab' && flanked(att, def)) mult += 0.6;
  if (att.mounted && !W.range && (att.chargeDist || 0) >= 3) mult += 0.4;
  if (lanceCharge(att, def)) mult += 0.3;
  if (def.mounted && fam(att) === 'pole') mult += 0.25;
  let armor = def.armor;
  if (att.perks.includes('crusher') && fam(att) === 'heavy') armor = Math.max(0, armor - 3);
  const red = armor * 0.9;
  let lo = Math.max(1, Math.round(W.dmg[0] * mult - red)), hi = Math.max(1, Math.round(W.dmg[1] * mult - red));
  if (def.st.indomitable) { lo = Math.ceil(lo / 2); hi = Math.ceil(hi / 2); }
  return { lo, hi, mult };
}
function flanked(att, def) { return Battle.B.units.some(o => !o.gone && o !== att && !isFoe(att, o) && cheb(o, def) === 1); }

/* ---------- Actions ---------- */
async function moveUnit(u, path) {
  if (!path || path.length < 2) return;
  const startAdj = adjFoes(u).filter(o => !isRanged(o) && !o.st.stunned);
  u.moved = true;
  u.chargeDist = path.length - 1;
  u.fat = Math.min(u.mfat, u.fat + 2 * (path[path.length - 1].cost || path.length - 1));
  for (let i = 1; i < path.length; i++) {
    const step = path[i];
    if (i === 1 && startAdj.length) {
      for (const o of startAdj) {
        if (u.gone || o.gone) continue;
        floater(o, 'Free strike', '#f2c94c');
        await attack(o, u, 'strike', { free: true });
        if (u.gone) return;
      }
    }
    await tweenTo(u, step.x, step.y);
    u.x = step.x; u.y = step.y;
    flushAmbush();
    const walls = foesOf(u).filter(o => o.st.spearwall && cheb(o, u) <= meleeReach(o) && !o.gone);
    let stopped = false;
    for (const o of walls) {
      if (o.st.wallUsed && o.st.wallUsed.includes(u.id)) continue;
      (o.st.wallUsed = o.st.wallUsed || []).push(u.id);
      floater(o, 'Spearwall!', '#f2c94c');
      const r = await attack(o, u, 'strike', { free: true, wall: true });
      if (u.gone) return;
      if (r.hit) { stopped = true; floater(u, 'Halted', '#f2c94c'); }
    }
    if (stopped) break;
  }
  if (unitAt(u.x, u.y) !== u) {
    for (let i = path.length - 1; i >= 0; i--) if (!unitAt(path[i].x, path[i].y) || unitAt(path[i].x, path[i].y) === u) { u.x = path[i].x; u.y = path[i].y; u.px = u.x; u.py = u.y; break; }
  }
  if (typeof fortHit === 'function' && path.length > 1) { fortHit(u); if (u.hp <= 0 && !u.gone) await down(u, null); }
}
function tweenTo(u, x, y) {
  return new Promise(res => {
    const sx = u.px, sy = u.py, t0 = performance.now(), dur = (Battle.fast ? 45 : 130) * speedScale();
    if (x !== u.x || y !== u.y) { u.facing = x > u.x ? 1 : x < u.x ? -1 : u.facing; u.ang = Math.atan2(y - u.y, x - u.x); }
    u.walking = true;
    const f = () => {
      const t = Math.min(1, (performance.now() - t0) / dur);
      u.px = sx + (x - sx) * t; u.py = sy + (y - sy) * t;
      if (t < 1) animStep(f); else { u.walking = false; res(); }
    };
    animStep(f);
  });
}

async function attack(att, def, abil, opt) {
  opt = opt || {};
  Battle.B.undo = null;
  const A = ABILITIES[abil] || ABILITIES.strike;
  att.facing = def.x >= att.x ? 1 : -1;
  att.ang = Math.atan2(def.y - att.y, def.x - att.x);
  if (!opt.free && !opt.counter && !opt.follow) spend(att, abil);
  if (att.mounted && (att.chargeDist || 0) >= 3 && !A.ranged && !opt.free) { floater(att, lanceCharge(att, def) ? 'Lance charge!' : 'Charge!', '#ffcf6a'); bark(att, 'charge'); if (lanceCharge(att, def)) { opt.lance = true; Battle.B.lances = (Battle.B.lances || 0) + 1; } }
  let hc = hitChance(att, def, abil).v;
  if (abil === 'firearrow') hc = Math.max(5, hc - 10);
  if (att.st.hexed) att.st.hexed = 0;
  if (opt.wall && att.perks.includes('bracer')) hc = Math.min(95, hc + 20);
  const roll = U.ri(1, 100);
  if (typeof reviewAttack === 'function') reviewAttack(att, def, roll <= hc);
  if (A.ranged) { hook('onShoot', att, def); await projectile(att, def); } else await lunge(att, def);
  if (abil === 'firearrow') ignite(def.x, def.y, att);
  if (roll > hc) {
    floater(def, 'Miss', '#cfd6dd');
    hook('onMiss', att, def);
    blog(`${att.name} ${A.ranged ? 'shoots at' : 'swings at'} ${def.name} and misses (${hc}%).`);
    return { hit: false };
  }
  const dr = dmgRange(att, def, abil);
  let dmg = U.ri(dr.lo, dr.hi);
  const head = U.chance(0.25 + (att.perks.includes('headsman') ? 0.2 : 0));
  if (head) {
    const W = ITEMS[att.weapon];
    let raw = U.ri(W.dmg[0], W.dmg[1]) * dr.mult * 1.25 - def.helm * 0.9;
    if (def.st.indomitable) raw /= 2;
    dmg = Math.max(1, Math.round(raw));
  }
  def.hp -= dmg;
  att.hits++; att.xp += 4;
  if (att.poisoner && def.hp > 0 && def.kind !== 'ram') { def.st.poison = 3; floater(def, 'Poisoned', '#9be06a'); }
  changeMor(def, -Math.round(dmg / 3));
  if (def.hp > 0 && def.hp < def.mhp * 0.3 && dmg > 5) bark(def, 'hurt');
  def.flash = performance.now();
  floater(def, (head ? 'Head! ' : '') + '-' + dmg, head ? '#ff9b6b' : '#ff6b5b');
  hook('onHit', att, def, dmg, head);
  blog(`${att.name} hits ${def.name}${head ? ' in the head' : ''} for ${dmg} (${hc}%).`);
  const stunP = abil === 'bash' ? 0.45 : abil === 'shieldbash' ? 0.5 : 0;
  if (stunP && def.hp > 0 && U.chance(def.kind === 'wolf' ? stunP * 0.6 : stunP)) { def.st.stunned = true; floater(def, 'Stunned', '#9ad0ff'); }
  if (abil === 'hook' && def.hp > 0) { def.st.pinned = true; floater(def, 'Pinned', '#9ad0ff'); }
  let killed = false;
  if (def.hp <= 0) { killed = true; await down(def, att); }
  else if (def.st.riposte && !A.ranged && !opt.free && !opt.counter && cheb(att, def) === 1 && !att.gone) {
    floater(def, 'Riposte', '#f2c94c');
    await attack(def, att, 'strike', { counter: true });
  }
  // a greatsword's split carries through to whoever stands behind
  if (abil === 'split' && !att.gone) {
    const dx = Math.sign(def.x - att.x), dy = Math.sign(def.y - att.y);
    const behind = unitAt(def.x + dx, def.y + dy);
    if (behind && isFoe(att, behind)) { floater(behind, 'Split!', '#f2c94c'); await attack(att, behind, 'strike', { follow: true }); }
  }
  if (killed && att.perks.includes('bloodrush') && !att.st.rushed && att.team === 'P' && !opt.free) { att.st.rushed = true; floater(att, 'Bloodrush!', '#ff6b5b'); }
  if (killed) { changeMor(att, 10); bark(att, 'kill'); }
  if (head && !killed) bark(att, 'crit');
  if (killed && att.ref) { const m = mercById(att.ref); if (m && m.traits.includes('bloodthirsty')) changeMood(m, 3); }
  return { hit: true, killed, dmg };
}

async function down(u, by) {
  const B = Battle.B;
  u.hp = 0;
  u.killDir = by ? { dx: u.x - by.x, dy: u.y - by.y } : { dx: u.team === 'E' ? 1 : -1, dy: 0 };
  if (u.team === 'E' && !u.leader && u.kind === 'human' && u.troop && !u.troop.startsWith('hollow') && U.chance(0.35)) u.wounded = true;
  if (by) { by.kills++; by.xp += 25; }
  if (u.leader && U.chance(0.4)) {
    u.gone = true; u.fled = true;
    floater(u, 'Escapes!', '#f2c94c');
    blog(`${u.full} is struck down but crawls away into the chaos!`);
    B.rivals.push({ id: u.rivalId, fate: 'fled', by: by && by.full });
  } else if (u.team === 'P') {
    u.gone = true; u.downed = true;
    floater(u, 'Down!', '#ff6b5b');
    blog(`${u.full} falls!`);
    B.lost.P++;
  } else {
    u.gone = true; u.dead = true;
    floater(u, u.kind === 'wolf' ? 'Slain' : 'Killed', '#ff6b5b');
    blog(`${u.name} is ${u.leader ? 'beaten to the ground' : 'killed'}${by ? ' by ' + by.name : ''}.`);
    if (u.team === 'E') B.lost.E++;
    for (const o of live(u.team)) if (o !== u && cheb(o, u) <= 2) changeMor(o, u.leader ? -15 : -5);
    // a downed rival is sometimes still breathing: the company can decide their fate afterwards
    if (u.leader) B.rivals.push({ id: u.rivalId, fate: U.chance(0.5) ? 'captured' : 'slain', by: by && by.full, byRef: by && by.ref });
  }
  B.corpses.push({ x: u.x, y: u.y, doll: u.doll, team: u.team, ang: u.ang || 0, t: performance.now(), id: u.id });
  B.fx.push({ type: 'blood', x: u.x, y: u.y, t: performance.now() });
  hook('onDown', u, by);
  // morale shock: allies falter, enemies take heart
  let griever = null;
  for (const o of B.units) {
    if (o.gone || o === u || cheb(o, u) > 4 || o.noncombat) continue;
    if (isFoe(u, o)) { changeMor(o, u.leader || u.bearer ? 15 : 5); continue; }
    const friend = o.friends && o.friends.includes(u.id);
    const shock = (12 + (u.leader ? 20 : 0) + (friend ? 25 : 0)) * U.clamp((110 - o.resolve) / 70, 0.3, 1.4);
    changeMor(o, -Math.round(shock));
    if (friend) griever = o;
  }
  if (u.bearer) { blog('The enemy standard falls!'); for (const o of live('E')) changeMor(o, -30); }
  if (griever) bark(griever, 'grief');
  await bsleep(Battle.fast ? 60 : 180);
}

function lunge(att, def) {
  return new Promise(res => {
    const t0 = performance.now(), dur = (Battle.fast ? 90 : 200) * speedScale();
    const d = Math.max(1, cheb(att, def));
    const dx = (def.x - att.x) / d * 0.35, dy = (def.y - att.y) / d * 0.35, bx = att.x, by = att.y;
    att.swing = t0;
    const f = () => {
      const t = Math.min(1, (performance.now() - t0) / dur), k = Math.sin(t * Math.PI);
      att.px = bx + dx * k; att.py = by + dy * k;
      if (t < 1) animStep(f); else { att.px = att.x; att.py = att.y; res(); }
    };
    animStep(f);
  });
}
function projectile(att, def) {
  return new Promise(res => {
    const fx = { type: 'arrow', x0: att.x, y0: att.y, x1: def.x, y1: def.y, t0: performance.now(), dur: (Battle.fast ? 120 : 260) * speedScale() };
    Battle.B.fx.push(fx);
    setTimeout(() => { Battle.B.fx = Battle.B.fx.filter(f => f !== fx); res(); }, fx.dur);
  });
}
function floater(u, text, color) {
  Battle.B.floaters.push({ x: u.px ?? u.x, y: u.py ?? u.y, text, color, t0: performance.now() });
}

async function useSelf(u, abil) {
  const B = Battle.B;
  const name = ABILITIES[abil].name;
  spend(u, abil);
  if (abil === 'sweep') {
    const targets = adjFoes(u);
    if (!targets.length) return false;
    blog(`${u.name} sweeps at ${targets.length} foes.`);
    for (const t of targets) { if (!t.gone && !u.gone) await attack(u, t, 'sweep', { follow: true }); }
  } else if (abil === 'rally') {
    for (const o of B.units) if (!o.gone && !isFoe(u, o) && cheb(o, u) <= 3) { changeMor(o, 30); o.st.rallied = true; }
    floater(u, 'Rally!', '#f2c94c'); blog(`${u.name} rallies the line.`);
  } else {
    u.st[abil] = true; if (abil === 'spearwall') u.st.wallUsed = [];
    floater(u, name, '#f2c94c'); blog(`${u.name} takes a ${name.toLowerCase()} stance.`);
  }
  hook('onStance', u, abil);
  return true;
}

/* ---------- Turn flow: one initiative queue for every unit on the field ---------- */
function beginBattle() {
  const B = Battle.B;
  if (B.phase !== 'D') return;
  B.tactician = live('P').some(u => u.perks.includes('tactician'));
  blog('The lines close.');
  const sp = U.pick(live('P').filter(u => !u.noncombat)); if (sp) { sp.lastBark = 0; bark(sp, 'start'); }
  startRound();
}
function refreshUnit(u) {
  u.st.riposte = u.st.spearwall = u.st.shieldwall = u.st.indomitable = u.st.rushed = u.st.rushUsed = false;
  if (u.permRiposte) u.st.riposte = true;
  u.ambushBonus = false;
  u.fat = Math.max(0, u.fat - 15);
}
const initScore = u => (u.init || 95) - u.fat * 0.25 + Math.random() * 8;
async function startRound() {
  const B = Battle.B;
  for (const u of live()) {
    u.st.rallied = false; u.waited = false; u.done = false; u.chargeDist = 0;
    // morale recovers a little each round; being swarmed or near a standard shifts it
    const swarm = Math.max(0, adjFoes(u).length - 1);
    changeMor(u, 6 - swarm * 5 + (u.team === 'E' && live('E').some(o => o.bearer && cheb(o, u) <= 3) ? 5 : 0));
  }
  // a stalemate (usually a wall nobody can break) ends with the exhausted company falling back
  if (B.round > 60) { blog('Both sides are spent. Your company falls back, carrying its wounded.'); endBattle(false, true); return; }
  weatherShift();
  await mangonelTick();
  if (typeof enemyMangonelTick === 'function') await enemyMangonelTick();
  if (await hazardsTick()) return;
  reinforcementsTick();
  if (objectiveTick()) return;
  B.queue = live().map(u => ({ u, s: initScore(u) })).sort((a, b) => b.s - a.s).map(o => o.u);
  B.qi = 0;
  BattleUI.banner(`Round ${B.round}`);
  nextTurn();
}
async function nextTurn() {
  const B = Battle.B;
  if (B.over) return;
  while (B.qi < B.queue.length && B.queue[B.qi].gone) B.qi++;
  if (B.qi >= B.queue.length) { B.round++; startRound(); return; }
  const u = B.queue[B.qi];
  B.active = u; B.undo = null;
  recordReplay(u);
  if (u.turnRound !== B.round) { refreshUnit(u); u.turnRound = B.round; u.moved = false; u.acted = false; }
  if (u.team === 'P' && !u.noncombat && u.mor < 12 && U.chance(0.5)) {
    u.done = true; floater(u, 'Panics!', '#c9a7ff'); bark(u, 'fear'); blog(`${u.name} panics and cowers.`); panicSpread(u, 1);
    changeMor(u, 8); BattleUI.refresh(); await bsleep(Battle.fast ? 60 : 420);
    B.qi++; nextTurn(); return;
  }
  if (u.st.stunned) {
    u.st.stunned = false; u.done = true; floater(u, 'Stunned', '#9ad0ff');
    BattleUI.refresh(); await bsleep(Battle.fast ? 60 : 380);
    B.qi++; nextTurn(); return;
  }
  lastStandCheck(u);
  // a duel: the other captain gives this soldier's orders over the network
  if (B.duel && B.host && u.team === 'E' && !u.noncombat && !u.fleeing) {
    B.phase = 'R'; B.busy = false; B.sel = u; B.abil = null; B.reach = reachable(u);
    BattleUI.refresh(); if (typeof Online !== 'undefined') Online.remoteTurn(u);
    return;
  }
  if (u.team === 'P' && !B.auto) {
    B.phase = 'P'; B.busy = false; B.sel = u; B.abil = null; B.reach = reachable(u);
    if (typeof reviewTurnStart === 'function' && !B.duel) reviewTurnStart(u);
    BattleUI.refresh(); hook('onTurn', u);
    return;
  }
  B.phase = 'AI'; B.sel = u; B.reach = null; B.busy = true;
  BattleUI.refresh();
  await aiAct(u);
  u.st.pinned = false; u.done = true; u.acted = true;
  B.busy = false;
  if (checkEnd()) return;
  await bsleep(Battle.fast ? 40 : 170);
  B.qi++;
  nextTurn();
}
/* Wait: step to the back of this round's queue (once per round, before moving). */
function waitUnit(remote) {
  const B = Battle.B, u = B.active;
  if (!u || B.busy || B.phase !== (remote ? 'R' : 'P') || B.over) return;
  if (u.waited || u.moved || u.acted) { BattleUI.flashTip(u.waited ? 'Already waited this round' : 'Only before moving or acting'); return; }
  u.waited = true;
  B.queue.splice(B.qi, 1); B.queue.push(u);
  floater(u, 'Waits', '#cfd6dd');
  nextTurn();
}
const selectNext = (...a) => waitUnit(...a);
function selectUnit(u) { const B = Battle.B; if (B.phase === 'D' && u && u.team === 'P') { B.sel = u; BattleUI.refresh(); } }
function finishUnit(u) {
  Battle.B.undo = null;
  if (typeof reviewTurnEnd === 'function' && u.team === 'P') reviewTurnEnd(u);
  u.acted = true; u.moved = true; u.done = true;
  if (u.st.pinned) u.st.pinned = false;
  if (checkEnd()) return;
  const B = Battle.B;
  if (B.active === u) { B.qi++; nextTurn(); } else BattleUI.refresh();
}
function advanceAfterLoss() { const B = Battle.B; if (!checkEnd()) { B.qi++; nextTurn(); } }

function deployClick(tx, ty) {
  const B = Battle.B;
  if (B.digMode && typeof digIn === 'function') { if (digIn(tx, ty) == null) BattleUI.flashTip(B.forts && B.forts.left <= 0 ? 'No more to dig' : 'Dig only on open ground on your side'); BattleUI.refresh(); return; }
  const clicked = unitAt(tx, ty);
  if (clicked && clicked.team === 'P') {
    if (B.sel && B.sel !== clicked) { // swap places
      const a = B.sel; [a.x, clicked.x] = [clicked.x, a.x]; [a.y, clicked.y] = [clicked.y, a.y];
      a.px = a.x; a.py = a.y; clicked.px = clicked.x; clicked.py = clicked.y; B.sel = null;
    } else B.sel = clicked;
    BattleUI.refresh(); return;
  }
  if (B.sel && !clicked && tx >= (B.deployMin || 0) && tx <= B.deployMax && passable(tx, ty)) {
    B.sel.x = tx; B.sel.y = ty; B.sel.px = tx; B.sel.py = ty;
    BattleUI.refresh();
  }
}

/* `remote` is a duel opponent's order, carried out for the soldier whose turn it is (team E). */
async function playerClick(tx, ty, remote) {
  const B = Battle.B;
  if (B.over || B.busy) return;
  if (B.phase === 'D') { if (!remote) deployClick(tx, ty); return; }
  if (B.phase !== (remote ? 'R' : 'P')) return;
  const clicked = unitAt(tx, ty);
  const u = B.active;
  if (!u || u.team !== (remote ? 'E' : 'P')) return;
  if (clicked && clicked.team === u.team && clicked !== u) { BattleUI.flashTip(`${clicked.name} acts later (initiative)`); return; }
  const primary = u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill) || u.abil[0];
  const abil = B.abil && ABILITIES[B.abil].target === 'enemy' ? B.abil : primary;
  const ct = tileAt(tx, ty);
  if (ct && ct.t === 'cover' && !clicked) {
    if (cheb(u, { x: tx, y: ty }) !== 1 || isRanged(u)) { BattleUI.flashTip('Move next to it to smash it'); return; }
    B.busy = true; BattleUI.refresh(); await batterGate(u, tx, ty); B.busy = false; finishUnit(u); return;
  }
  if (ct && ct.t === 'gatec' && !clicked) {
    if (cheb(u, { x: tx, y: ty }) !== 1 || isRanged(u)) { BattleUI.flashTip(isRanged(u) ? 'Arrows will not open a gate' : 'Move next to the gate first'); return; }
    if (!canAfford(u, 'batter')) { BattleUI.flashTip('Too exhausted'); return; }
    B.busy = true; BattleUI.refresh();
    await batterGate(u, tx, ty);
    B.busy = false; finishUnit(u); return;
  }
  if (clicked && isFoe(u, clicked)) {
    if (!canAfford(u, abil)) { BattleUI.flashTip('Too exhausted'); return; }
    if (canTarget(u, clicked, abil)) {
      B.busy = true; BattleUI.refresh();
      await attack(u, clicked, abil);
      B.busy = false;
      if (u.gone) { advanceAfterLoss(); return; }
      if (u.st.rushed && !u.st.rushUsed) { u.st.rushUsed = true; u.moved = true; B.reach = reachable(u); if (!checkEnd()) BattleUI.refresh(); return; }
      finishUnit(u);
      return;
    }
    if (!u.moved && !isRanged(u)) {
      const r = meleeReach(u);
      let best = null;
      for (const [, n] of B.reach) if (!n.blocked && cheb(n, clicked) <= r && cheb(n, clicked) >= 1 && (!best || n.cost < best.cost)) best = n;
      if (best) {
        B.busy = true; BattleUI.refresh();
        await moveUnit(u, pathTo(B.reach, best.x, best.y));
        if (!u.gone && canTarget(u, clicked, abil)) await attack(u, clicked, abil);
        B.busy = false;
        if (!u.gone) finishUnit(u); else advanceAfterLoss();
        return;
      }
    }
    BattleUI.flashTip('Out of reach');
    return;
  }
  const node = B.reach && B.reach.get(tx + ',' + ty);
  if (node && !node.blocked && !u.moved && !(tx === u.x && ty === u.y)) {
    B.busy = true; BattleUI.refresh();
    const snap = { u, x: u.x, y: u.y, ang: u.ang, facing: u.facing, fat: u.fat, hp: u.hp, chargeDist: u.chargeDist, hidden: live('E').filter(o => o.hidden).length };
    await moveUnit(u, pathTo(B.reach, tx, ty));
    B.busy = false;
    if (u.gone) { advanceAfterLoss(); return; }
    B.undo = u.hp === snap.hp && live('E').filter(o => o.hidden).length === snap.hidden ? snap : null;
    B.reach = reachable(u);
    const canAct = u.abil.some(a => ABILITIES[a].target === 'self' && a !== 'sweep' && canAfford(u, a)) || foesOf(u).some(f => u.abil.some(a => canTarget(u, f, a)));
    if (!canAct) finishUnit(u); else BattleUI.refresh();
    checkEnd();
  }
}

async function playerAbility(abil, remote) {
  const B = Battle.B, u = B.active;
  if (!u || u.team !== (remote ? 'E' : 'P') || B.busy || B.phase !== (remote ? 'R' : 'P') || B.over) return;
  if (!canAfford(u, abil)) { BattleUI.flashTip('Too exhausted'); return; }
  if (ABILITIES[abil].target === 'self') {
    if (abil === 'sweep' && !adjFoes(u).length) { BattleUI.flashTip('No enemies adjacent'); return; }
    B.busy = true; BattleUI.refresh();
    await useSelf(u, abil);
    B.busy = false;
    if (!u.gone) finishUnit(u); else advanceAfterLoss();
  } else {
    if (ABILITIES[abil].needStill && u.moved && !u.perks.includes('quickdraw')) { BattleUI.flashTip('Only before moving'); return; }
    B.abil = B.abil === abil ? null : abil; BattleUI.refresh();
  }
}

/* End turn ends the active soldier's turn (Hold). */
function endPlayerTurn(remote) {
  const B = Battle.B;
  if (B.phase === 'D') { if (!remote) beginBattle(); return; }
  if (B.busy || B.over || B.phase !== (remote ? 'R' : 'P') || !B.active) return;
  finishUnit(B.active);
}
function toggleAuto() {
  const B = Battle.B; B.auto = !B.auto;
  if (B.auto && B.phase === 'P' && !B.busy && B.active && B.active.team === 'P') { const u = B.active; u.turnRound = B.round; nextTurnAI(u); }
  BattleUI.refresh();
}
async function nextTurnAI(u) {
  const B = Battle.B;
  B.phase = 'AI'; B.busy = true; BattleUI.refresh();
  await aiAct(u); u.done = true; u.acted = true; B.busy = false;
  if (checkEnd()) return;
  B.qi++; nextTurn();
}

function checkEnd() {
  const B = Battle.B;
  if (B.over) return true;
  if (!live('E').length) { endBattle(true); return true; }
  if (!live('P').filter(u => !u.noncombat).length) { endBattle(false); return true; }
  return false;
}

/* ---------- AI ---------- */
async function aiAct(u) {
  const B = Battle.B;
  if (u.noncombat) return aiNoncombat(u);
  if (u.hidden) {
    // ambushers lie still until prey comes close, or until they lose patience
    if (B.round < 3 && !foesOf(u).some(o => cheb(o, u) <= 3)) return;
    revealUnit(u, true);
  }
  if (u.st.stunned) { u.st.stunned = false; floater(u, 'Stunned', '#9ad0ff'); return; }
  if (u.team === 'E' && !u.fleeing) {
    const lostFrac = B.lost.E / Math.max(1, B.initial.E);
    const hurt = u.hp < u.mhp * (u.leader ? 0.35 : 0.5) || u.st.wavering;
    const outmatched = lostFrac >= 0.6 && U.sum(live('E'), o => o.hp) < 0.4 * U.sum(live('P').concat(live('A')).filter(o => !o.noncombat), o => o.hp);
    if ((u.mor < 15 && u.kind !== 'human' || u.mor < 12) && !u.troop?.startsWith('hollow') || lostFrac >= (u.kind === 'wolf' ? 0.4 : 0.5) && hurt && U.ri(1, 100) > u.resolve || outmatched && !u.leader && U.chance(0.4)) {
      u.fleeing = true; floater(u, 'Flees!', '#c9a7ff'); blog(`${u.name} breaks and runs!`);
      panicSpread(u, 0);
    }
  }
  if (u.fleeing) {
    const reach = reachable(u);
    let best = null;
    const edge = B.defend ? 0 : B.w - 1, better = (a, b) => B.defend ? a.x < b.x : a.x > b.x;
    for (const [, n] of reach) if (!n.blocked && (!best || better(n, best) || (n.x === best.x && n.cost < best.cost))) best = n;
    if (best && (best.x !== u.x || best.y !== u.y)) await moveUnit(u, pathTo(reach, best.x, best.y));
    if (!u.gone && u.x === edge) {
      u.gone = true; u.fled = true; blog(`${u.name} escapes the field.`);
      if (u.leader) B.rivals.push({ id: u.rivalId, fate: 'fled' });
    }
    return;
  }
  const foes = foesOf(u);
  if (!foes.length) return;
  if (u.fat + 12 > u.mfat) { floater(u, 'Catches breath', '#cfd6dd'); u.fat = Math.max(0, u.fat - 10); return; }
  if (u.arch && await archetypeAct(u)) return;
  if (u.dragon) await dragonBreath(u);
  if (u.gone || Battle.B.over) return;
  const reach = reachable(u);
  const tiles = [...reach.values()].filter(n => !n.blocked);
  const ranged = isRanged(u);
  const friends = live(u.team);
  // badly hurt soldiers fall back behind their line instead of trading blows
  if (u.team === 'E' && !u.leader && u.hp < u.mhp * 0.3 && !adjFoes(u).length && U.chance(0.6)) {
    let away = null; for (const n of tiles) { const d = Math.min(...foes.map(f => cheb(f, n))), s = d * 2 + friends.filter(o => o !== u && cheb(o, n) <= 2).length; if (!away || s > away.s) away = { s, n }; }
    if (away && (away.n.x !== u.x || away.n.y !== u.y)) { await moveUnit(u, pathTo(reach, away.n.x, away.n.y)); if (!u.gone && u.shield && canAfford(u, 'shieldwall')) await useSelf(u, 'shieldwall'); return; }
  }
  // attackers at the walls raise ladders
  if (B.defend && u.team === 'E' && await tryLadder(u, reach, tiles)) return;
  const terrainBonus = n => terrainBonusFor(u, n);
  if (u.team === 'E' && await regroupAct(u, reach, tiles, foes)) return;
  if (u.team === 'E' && B.eNightRiders && u.mounted && B.round <= 2 && !adjFoes(u).length) return; // riders wait for light
  const best = bestStrike(u, tiles, foes);
  if (!ranged && u.abil.includes('sweep') && canAfford(u, 'sweep') && adjFoes(u).length >= 2 && (!best || best.n.x === u.x && best.n.y === u.y)) { await useSelf(u, 'sweep'); return; }
  if (best) {
    if (best.n.x !== u.x || best.n.y !== u.y) await moveUnit(u, pathTo(reach, best.n.x, best.n.y));
    if (!u.gone && !best.t.gone && canTarget(u, best.t, best.abil)) await attack(u, best.t, best.abil);
    return;
  }
  const near = foes.reduce((a, f) => cheb(f, u) < cheb(a, u) ? f : a, foes[0]);
  if (u.abil.includes('rally') && canAfford(u, 'rally') && live(u.team).some(o => o.st.wavering)) { await useSelf(u, 'rally'); return; }
  if (u.abil.includes('spearwall') && canAfford(u, 'spearwall') && cheb(near, u) <= 3 && U.chance(0.6)) { await useSelf(u, 'spearwall'); return; }
  const dist = distanceField(u, foes);
  let move = null;
  for (const n of tiles) {
    const d = dist.get(n.x + ',' + n.y) ?? 999;
    let s = d + n.cost * 0.05 - terrainBonus(n) * 0.25;
    if (ranged) s = Math.abs(d - (typeof preferredRange === 'function' && u.team === 'E' ? preferredRange(u) : 4)) + (adjFoes(u, n.x, n.y).length ? 6 : 0) - terrainBonus(n) * 0.4;
    if (!move || s < move.s) move = { s, n };
  }
  if (move && (move.n.x !== u.x || move.n.y !== u.y)) await moveUnit(u, pathTo(reach, move.n.x, move.n.y));
  if (!u.gone && u.shield && !u.moved && canAfford(u, 'shieldwall')) await useSelf(u, 'shieldwall');
}
/* The best blow a soldier can strike this turn (shared by the AI, Auto and the advisor). */
function terrainBonusFor(u, n) { const t = tileAt(n.x, n.y).t, ranged = isRanged(u); return t === 'hill' ? (ranged ? 5 : 3) : t === 'forest' ? 2 : t === 'rampart' ? 5 : 0; }
function bestStrike(u, tiles, foes) {
  const B = Battle.B, ranged = isRanged(u), friends = live(u.team);
  const terrainBonus = n => terrainBonusFor(u, n);
  const score = (from, t, abil) => {
    const hc = hitChance(u, t, abil, from).v / 100;
    const dr = dmgRange(u, t, abil);
    const exp = hc * (dr.lo + dr.hi) / 2;
    // focus fire on the wounded and the already-engaged; protect our own archers
    const engaged = friends.filter(o => o !== u && cheb(o, t) === 1).length;
    const guarding = friends.some(o => o !== u && isRanged(o) && cheb(o, t) === 1) ? 8 : 0;
    // and pick off the isolated: a soldier with no friend within two tiles has no one to cover them
    const isolated = !Battle.B.units.some(o => !o.gone && o !== t && o.team === t.team && !o.noncombat && cheb(o, t) <= 2) ? 5 : 0;
    return exp + (exp >= t.hp ? 25 : 0) + (t.team === 'P' ? 2 : 0) - t.hp * 0.05 + (1 - t.hp / t.mhp) * 10 + engaged * 3 + guarding + (t.st.wavering ? 3 : 0) + isolated;
  };
  let best = null;
  for (const n of tiles) {
    const from = { x: n.x, y: n.y };
    for (const t of foes) {
      for (const abil of u.abil) {
        const A = ABILITIES[abil];
        if (A.target !== 'enemy') continue;
        if (A.needStill && (n.x !== u.x || n.y !== u.y)) continue;
        if (!canTarget(u, t, abil, from)) continue;
        let s = score(from, t, abil);
        if ((abil === 'bash' || abil === 'shieldbash') && t.st.stunned) s -= 4;
        if ((abil === 'bash' || abil === 'shieldbash') && !t.st.stunned) s += 3;
        if (abil === 'split' && unitAt(t.x + Math.sign(t.x - n.x), t.y + Math.sign(t.y - n.y))) s += 6;
        if (abil === 'firearrow') { const tt = tileAt(t.x, t.y); const ownNear = live(u.team).some(o => cheb(o, t) <= 1); s += !ownNear && (tt.t === 'forest' || tt.t === 'cover') && B.weather !== 'rain' ? 6 : -8; }
        if (ranged && adjFoes(u, n.x, n.y).length) s -= 8;
        s -= n.cost * 0.4;
        s += terrainBonus(n);
        if (!best || s > best.s) best = { s, n, t, abil };
      }
    }
  }
  return best;
}
function distanceField(u, foes) {
  const B = Battle.B, d = new Map(), q = [];
  for (const f of foes) for (const [dx, dy] of DIRS) { const x = f.x + dx, y = f.y + dy; if (passable(x, y)) { d.set(x + ',' + y, 0); q.push([x, y, 0]); } }
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= B.w || ny >= B.h) continue;
      const tc = tileCost(u, nx, ny) + stepExtra(x, y, nx, ny); if (tc > 50) continue;
      const k = nx + ',' + ny, nc = c + tc;
      if (d.has(k) && d.get(k) <= nc) continue;
      d.set(k, nc); q.push([nx, ny, nc]);
    }
  }
  return d;
}

/* ---------- Retreat & end ---------- */
async function retreat() {
  const B = Battle.B;
  if (B.busy || B.over || (B.phase !== 'P' && B.phase !== 'D')) return;
  B.busy = true;
  blog('Sound the retreat!');
  if (B.phase === 'P') for (const u of live('P')) {
    for (const o of adjFoes(u)) { if (!u.gone && !o.gone && !isRanged(o)) await attack(o, u, 'strike', { free: true }); }
  }
  B.busy = false;
  endBattle(false, true);
}

function endBattle(victory, retreated) {
  const B = Battle.B;
  if (B.over) return;
  B.over = true; B.busy = false;
  if (B.duel && B.host && typeof Online !== 'undefined') Online.hostEnded(victory, B.round); // the other captain hears at once
  const p = B.party;
  for (const u of B.units) if (u.leader && !u.gone && !victory) B.rivals.push({ id: u.rivalId, fate: 'won' });
  const res = {
    partyId: p.id, partyName: partyLabel(p), partyKind: p.kind, faction: p.faction, victory, retreated: !!retreated, initiated: B.opts.initiated !== false,
    kills: B.lost.E, terrain: B.terrain, naval: B.terrain === 'deck', replay: (recordReplay(null, victory), B.replay), tiles0: B.tiles0, siegeOf: null, rivals: B.rivals, round: B.round,
    units: B.units.filter(u => u.team === 'P').map(u => ({ ref: u.ref, hp: Math.max(0, u.hp), downed: !!u.downed, xp: u.xp, kills: u.kills, leftBehind: !victory && !!u.downed, x: u.x, y: u.y })),
    slain: B.units.filter(u => u.team === 'E' && u.dead),
    review: typeof afterActionReview === 'function' ? afterActionReview(B) : null,
    objective: B.obj ? { type: B.obj.type, done: !!B.obj.done } : null, wagonLost: !!(B.obj && B.obj.type === 'escort' && B.obj.lost),
    prisoners: victory ? B.units.filter(u => u.team === 'E' && u.dead && u.wounded).map(u => ({ troop: u.troop, name: u.name })) : [], allyName: B.allyName, place: regionName(p), siege: B.siege,
  };
  hook('onEnd', victory);
  BattleUI.showEnd(victory, retreated, () => { BattleUI.close(); B.resolve(res); });
}

function nearSea(p) {
  for (let a = 0; a < 8; a++) if (isSea(p.x + Math.cos(a * 0.785) * 55, p.y + Math.sin(a * 0.785) * 55)) return true;
  return false;
}


/* ---------- Morale, barks, objectives, gates, helpers ---------- */
function changeMor(u, amt) {
  if (!u || u.mor == null || u.noncombat || (u.troop && u.troop.startsWith('hollow'))) return;
  const before = u.mor;
  u.mor = U.clamp(u.mor + amt, 0, 100);
  const was = !!u.st.wavering;
  u.st.wavering = u.mor < 35 ? 1 : 0;
  if (!was && u.st.wavering && before >= 35) { floater(u, 'Wavering', '#c9a7ff'); if (U.chance(0.4)) bark(u, 'fear'); }
}
function bark(u, kind) {
  const B = Battle.B; if (!B || !u || u.gone && kind !== 'grief' || u.noncombat || u.kind === 'wolf') return;
  const now = performance.now();
  if (now - (u.lastBark || 0) < 5000 || B.barks.filter(b => now - b.t0 < 2500).length >= 2) return;
  if (!U.chance(kind === 'start' || kind === 'grief' || kind === 'charge' ? 1 : 0.55)) return;
  let pool = BARKS[kind] || [];
  const tr = (u.traits || []).find(t => BARKS[t]);
  if (tr && U.chance(0.4)) pool = BARKS[tr];
  if (!pool.length) return;
  u.lastBark = now;
  B.barks.push({ u, text: U.pick(pool), t0: now });
}
async function batterGate(u, x, y) {
  const B = Battle.B, t = tileAt(x, y);
  spend(u, 'batter');
  u.ang = Math.atan2(y - u.y, x - u.x);
  await lunge(u, { x, y });
  const W = ITEMS[u.weapon];
  let dmg = u.kind === 'ram' ? U.ri(40, 55) : Math.round((W.dmg[0] + W.dmg[1]) / 2 * (fam(u) === 'heavy' ? 1.5 : 0.8));
  t.hp -= dmg;
  if (t.t === 'cover') { if (t.hp <= 0) { setTile(x, y, 'rubble'); blog('The barricade is smashed apart.'); } else floater({ x, y, px: x, py: y }, `-${dmg}`, '#f2c94c'); return; }
  floater({ x, y, px: x, py: y }, `Gate -${dmg}`, '#f2c94c');
  hook('onHit', u, { px: x, py: y, x, y }, dmg, false);
  if (t.hp <= 0) {
    t.t = 'gate'; blog('The gate splinters and gives way!'); floater({ x, y, px: x, py: y }, 'Gate broken!', '#ff9b6b');
    for (const o of live('E')) changeMor(o, -15);
    if (B.obj && B.obj.type === 'gate') B.obj.done = true;
    if (typeof BT3 !== 'undefined' && BT3.on) BT3.gateBroken(x, y);
  } else blog(`${u.name} batters the gate (${t.hp} left).`);
}
function addHelpers(B, p, h) {
  // hired companies and nearby allied troops join the fight
  const helpers = [];
  if (G.hired && G.hired.until > G.day) for (let i = 0; i < G.hired.n; i++) helpers.push(['lance_merc', 'player', G.hired.name]);
  if (G.indep) for (const f of MAJOR) if (G.pdiplo && G.pdiplo[f] === 'alliance' && G.parties.some(q => q.faction === f && (q.kind === 'patrol' || q.kind === 'warband') && U.dist(q, p) < 80)) { helpers.push([FACTIONS[f].troops[0][0], f, FACTIONS[f].short], [FACTIONS[f].troops[0][0], f, FACTIONS[f].short]); }
  if (!helpers.length) return;
  const ys = spread(helpers.length, h);
  helpers.forEach(([key, f, label], i) => { const u = unitFromTroop(key, 'A', f); u.full = `${u.name} (${label})`; u.x = 0; u.y = ys[i]; u.ang = 0; place(u); });
  B.allyName = B.allyName || helpers[0][2];
  blog(`${helpers[0][2]} fight at your side.`);
}
function setupObjective(B, p, assault) {
  const w = B.w, h = B.h;
  if (assault) { B.obj = { type: 'gate', text: 'Break a gate with the ram or heavy weapons, then take the town.' }; return; }
  if (B.opts.initiated === false && cargoUsed() >= 10) {
    const wag = unitFromTroop('militia', 'P', 'player', { name: 'Wagon', full: 'Supply wagon', kind: 'wagon', noncombat: true, mhp: 90, armor: 8, helm: 8, move: 3, weapon: 'ram', abil: [], init: 60 });
    wag.hp = wag.mhp; wag.doll = { kind: 'wagon' }; wag.x = 2; wag.y = Math.floor(h / 2); place(wag); wag.px = wag.x; wag.py = wag.y; wag.mor = 100;
    B.obj = { type: 'escort', text: 'Ambush! Get the wagon to the left edge to escape with your cargo, or win the fight.', wagon: wag.id };
    return;
  }
  if (G.guided || !['raiders', 'patrol', 'warband', 'rival'].includes(p.kind) || !U.chance(0.4)) return;
  if (U.chance(0.5)) {
    const cx = Math.floor(w / 2) - 1, cy = Math.floor(h / 2) - 1, zone = [];
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const t = B.tiles[cy + dy][cx + dx]; if (BT[t.t].cost > 50) t.t = 'hill'; zone.push({ x: cx + dx, y: cy + dy }); }
    B.obj = { type: 'hill', text: 'Hold the marked ground for 5 rounds with no enemy on it, and they will break.', zone, held: 0 };
  } else {
    const cand = B.units.filter(u => u.team === 'E' && !u.leader && u.kind === 'human' && !isRanged(u));
    if (!cand.length) return;
    const sb = U.pick(cand); sb.bearer = true; sb.name = 'Standard-bearer'; sb.full = `${FACTIONS[p.faction].short} standard-bearer`; sb.doll.standard = FACTIONS[p.faction].color;
    B.obj = { type: 'standard', text: 'Cut down the standard-bearer: the whole enemy line will waver.', bearer: sb.id };
  }
}
/* Runs at the start of each round. Returns true if the battle ended. */
function objectiveTick() {
  const B = Battle.B, o = B.obj;
  if (!o) return false;
  if (o.type === 'hill') {
    const inZone = u => o.zone.some(z => z.x === u.x && z.y === u.y);
    const mine = live('P').some(u => !u.noncombat && inZone(u)), theirs = live('E').some(inZone);
    o.held = mine && !theirs ? o.held + 1 : 0;
    if (o.held > 0) blog(`You hold the high ground (${o.held}/5).`);
    if (o.held >= 5) { o.done = true; blog('The enemy sees the hill lost and breaks!'); for (const u of live('E')) { u.gone = true; u.fled = true; if (u.leader) B.rivals.push({ id: u.rivalId, fate: 'fled' }); } endBattle(true); return true; }
  }
  if (o.type === 'standard' && !o.done && !B.units.some(u => u.id === o.bearer && !u.gone)) { o.done = true; gainRenown(5, 'taking the standard'); }
  if (o.type === 'escort') {
    const wag = B.units.find(u => u.id === o.wagon);
    if (!wag || wag.gone) { if (!o.lost) { o.lost = true; blog('The wagon is lost! Half the cargo is gone.'); } }
    else if (wag.x === 0) { o.done = true; blog('The wagon slips away down the road. Your company follows.'); endBattle(false, true); return true; }
  }
  return false;
}

/* The ram heads for the nearest shut gate; the wagon heads for the road out. */
async function aiNoncombat(u) {
  const B = Battle.B, reach = reachable(u), tiles = [...reach.values()].filter(n => !n.blocked);
  if (u.kind === 'ram') {
    const gates = []; B.tiles.forEach((row, y) => row.forEach((t, x) => { if (t.t === 'gatec') gates.push({ x, y }); }));
    if (!gates.length) return;
    const g = gates.reduce((a, b) => cheb(a, u) <= cheb(b, u) ? a : b);
    if (cheb(g, u) === 1) { await batterGate(u, g.x, g.y); return; }
    let best = null; for (const n of tiles) { const d = cheb(n, g); if (!best || d < best.d) best = { n, d }; }
    if (best && (best.n.x !== u.x || best.n.y !== u.y)) await moveUnit(u, pathTo(reach, best.n.x, best.n.y));
    if (!u.gone && cheb(g, u) === 1 && canAfford(u, 'batter')) await batterGate(u, g.x, g.y);
  } else if (u.kind === 'wagon') {
    let best = null; for (const n of tiles) if (!best || n.x < best.x) best = n;
    if (best && best.x < u.x) await moveUnit(u, pathTo(reach, best.x, best.y));
  }
}

/* Walls: an attacker next to an un-laddered rampart spends its turn raising a ladder. */
async function tryLadder(u, reach, tiles) {
  const B = Battle.B;
  const hasPath = foesOf(u).some(f => { const d = distanceField(u, [f]); return tiles.some(n => d.has(n.x + ',' + n.y)); });
  if (hasPath) return false;
  const spots = [];
  B.tiles.forEach((row, y) => row.forEach((t, x) => { if (t.t === 'rampart' && !t.ladder) spots.push({ x, y }); }));
  if (!spots.length) return false;
  const adjSpot = spots.find(sp => cheb(sp, u) === 1 && sp.x > u.x);
  if (adjSpot) {
    tileAt(adjSpot.x, adjSpot.y).ladder = true;
    floater(u, 'Ladder up!', '#ffcf6a'); blog(`${u.name} raises a ladder against the wall!`);
    if (typeof BT3 !== 'undefined' && BT3.on) BT3.addLadder(adjSpot.x, adjSpot.y);
    return true;
  }
  let best = null;
  for (const n of tiles) for (const sp of spots) { const d = cheb(n, sp); if (d === 1 && n.x < sp.x && (!best || n.cost < best.n.cost)) best = { n, sp }; }
  if (!best) { let near = null; for (const n of tiles) { const d = Math.min(...spots.map(sp => cheb(sp, n))); if (!near || d < near.d) near = { n, d }; } if (near) best = { n: near.n }; }
  if (best && (best.n.x !== u.x || best.n.y !== u.y)) await moveUnit(u, pathTo(reach, best.n.x, best.n.y));
  return true;
}


/* ---------- Phase 6: elevation, sight, cover, fire, poison, rival archetypes ---------- */
const lvAt = p => { const t = tileAt(Math.round(p.x), Math.round(p.y)); return (t && t.lv) || 0; };
/* Climbing costs one extra per level up; two levels is a cliff unless stairs lead up. */
function stepExtra(x0, y0, x1, y1) {
  const a = tileAt(x0, y0), b = tileAt(x1, y1), da = (a.lv || 0), db = (b.lv || 0);
  if (Math.abs(db - da) >= 2 && !a.stairs && !b.stairs) return 99;
  return db > da ? 1 : 0;
}
/* At night or in fog you only see foes near your own people (or standing in firelight). */
function seenBy(viewer, target) {
  const B = Battle.B;
  if (!B.night && B.weather !== 'fog') return true;
  if (cheb(viewer, target) <= 1) return true;
  const t = tileAt(target.x, target.y); if (t && t.fire) return true;
  const sight = B.weather === 'fog' ? 5 : 4;
  return B.units.some(o => !o.gone && !isFoe(viewer, o) && cheb(o, target) <= sight);
}
const playerSees = u => u.team !== 'E' || (!u.hidden && seenBy({ team: 'P', x: -99, y: -99 }, u));
function coverBetween(a, b) {
  let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) break;
    if (tileAt(x0, y0).t === 'cover') return true;
  }
  return false;
}
function setTile(x, y, type) {
  const t = tileAt(x, y); if (!t) return;
  t.t = type; if (type !== 'cover') delete t.hp;
  hook('onTile', x, y);
  const B = Battle.B; if (B.active && B.active.team === 'P' && B.phase === 'P') B.reach = reachable(B.active);
}
const FLAMMABLE = { forest: 4, grass: 2, cover: 3, hill: 2, house: 5, bridge: 3, plank: 2, mast: 3, deck: 3 };
function ignite(x, y, by) {
  const B = Battle.B, t = tileAt(x, y);
  if (!t || t.fire || !FLAMMABLE[t.t] || B.weather === 'rain') return false;
  if (t.t === 'cover') { t.hp = (t.hp || 60) - 40; }
  t.fire = FLAMMABLE[t.t];
  floater({ x, y, px: x, py: y }, 'Fire!', '#ff8a3a');
  if (by) blog(`${by.name}'s fire catches ${{ forest: 'the trees', cover: 'the barricade', bridge: 'the bridge', plank: 'the boarding plank', mast: 'the mast', deck: 'the deck', house: 'the house' }[t.t] || 'the grass'}!`);
  hook('onTile', x, y);
  return true;
}
/* Each round: fire spreads, burns whoever stands in it, and dies down to ash. Poison ticks. */
async function hazardsTick() {
  const B = Battle.B;
  const burning = [];
  B.tiles.forEach((row, y) => row.forEach((t, x) => { if (t.fire) burning.push({ x, y, t }); }));
  for (const { x, y, t } of burning) {
    if (B.weather === 'rain' && U.chance(0.3)) { t.fire = 0; hook('onTile', x, y); continue; }
    for (const [dx, dy] of DIRS) {
      const n = tileAt(x + dx, y + dy); if (!n || n.fire) continue;
      const p = { forest: 0.35, cover: 0.5, grass: 0.12, hill: 0.1, house: 0.4, deck: 0.22, plank: 0.3, mast: 0.35, bridge: 0.2 }[n.t] || 0;
      if (B.weather !== 'rain' && U.chance(p)) ignite(x + dx, y + dy);
    }
  }
  for (const { x, y, t } of burning) {
    if (!t.fire) continue;
    const u = unitAt(x, y);
    if (u && !u.gone) {
      const dmg = U.ri(8, 14); u.hp -= dmg; floater(u, `Burning -${dmg}`, '#ff8a3a'); changeMor(u, -10);
      if (u.hp <= 0) await down(u, null);
    }
    t.fire--;
    if (t.fire <= 0) { t.fire = 0; await burnOut(x, y, t); }
  }
  for (const u of live()) if (u.st.poison > 0) {
    u.st.poison--; u.hp -= 6; floater(u, 'Poison -6', '#9be06a');
    if (u.hp <= 0) await down(u, null);
  }
  return checkEnd();
}

const ARCHETYPES = {
  poisoner: { title: 'the Poisoner', desc: 'Every hit leaves poison that burns for three rounds.' },
  duellist: { title: 'the Duellist', desc: 'Always counter-attacks, hard to hit.' },
  tamer: { title: 'the Beast-Tamer', desc: 'Brings direwolves to every fight.' },
  engineer: { title: 'the Engineer', desc: 'Throws fire pots that set the field ablaze.' },
  witch: { title: 'the Hedge-Witch', desc: 'Hexes your soldiers and mends their own.' },
};
function applyArchetype(u, r) {
  if (!r.arch) return;
  u.arch = r.arch; u.full += ` (${ARCHETYPES[r.arch].title.replace('the ', '')})`;
  if (r.arch === 'poisoner') u.poisoner = true;
  if (r.arch === 'duellist') { u.def += 15; u.melee += 10; u.permRiposte = true; u.st.riposte = true; }
  if (r.arch === 'engineer') u.bombs = 1 + Math.floor((r.level || 1) / 3);
  if (r.arch === 'witch') { u.doll.helmet = 'hood'; u.doll.armor = 'rags'; }
}
/* A rival's signature move. Returns true if it used the turn. */
async function archetypeAct(u) {
  const B = Battle.B, foes = foesOf(u).filter(f => !f.noncombat);
  if (!foes.length) return false;
  if (u.arch === 'witch') {
    const t = foes.filter(f => cheb(f, u) <= 6).sort(() => Math.random() - 0.5)[0];
    if (t) { t.st.hexed = 1; changeMor(t, -15); floater(t, 'Hexed!', '#c9a7ff'); blog(`${u.name} spits a curse at ${t.name}.`); }
    const hurt = live(u.team).filter(o => o.hp < o.mhp).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp)[0];
    if (hurt) { hurt.hp = Math.min(hurt.mhp, hurt.hp + 12); floater(hurt, '+12', '#7fc35a'); }
    return false; // the hex is free; she still acts
  }
  if (u.arch === 'engineer' && u.bombs > 0) {
    let best = null;
    for (const f of foes) { if (cheb(f, u) > 5 || !seenBy(u, f)) continue; const n = foes.filter(o => cheb(o, f) <= 1).length; if (!best || n > best.n) best = { f, n }; }
    if (best && (best.n >= 2 || U.chance(0.4))) {
      u.bombs--; await projectile(u, best.f);
      blog(`${u.name} hurls a fire pot!`); hook('onShoot', u, best.f);
      for (const [dx, dy] of [[0, 0]].concat(DIRS)) ignite(best.f.x + dx, best.f.y + dy);
      for (const o of foes) if (cheb(o, best.f) <= 1) { const d = U.ri(8, 14); o.hp -= d; floater(o, `-${d}`, '#ff8a3a'); if (o.hp <= 0) await down(o, u); }
      return true;
    }
  }
  return false;
}

/* ---------- phase 7: ambushes and reinforcements ---------- */
function setupAmbush(B, p, opts, siege) {
  if (opts.initiated !== false || siege || opts.noAmbush || p.corsair || B.terrain === 'deck' || !['raiders', 'rival', 'wolves', 'camp'].includes(p.kind)) return;
  if (typeof watchActive === 'function' && watchActive()) { B.spotted = true; return; }
  B.ambush = true; B.deployMax = 1;
  const spots = [];
  for (let y = 0; y < B.h; y++) for (let x = 3; x <= 7; x++) { const t = B.tiles[y][x]; if (passable(x, y) && !unitAt(x, y) && (y <= 1 || y >= B.h - 2 || t.t === 'forest' || t.t === 'hill')) spots.push({ x, y, s: (t.t === 'forest' ? 3 : 0) + (y <= 1 || y >= B.h - 2 ? 2 : 0) + Math.random() }); }
  spots.sort((a, b) => b.s - a.s);
  const foes = live('E').filter(u => !u.leader && !u.noncombat);
  foes.slice(0, Math.ceil(foes.length / 2)).forEach((u, i) => { const s = spots[i]; if (!s) return; u.x = u.px = s.x; u.y = u.py = s.y; u.hidden = true; u.ang = s.y < B.h / 2 ? Math.PI / 2 : -Math.PI / 2; });
}
function revealUnit(u, strike) {
  if (!u.hidden) return;
  u.hidden = false; if (strike) u.ambushBonus = true;
  floater(u, 'Ambush!', '#ffb070'); blog(`${u.name} bursts from hiding!`);
}
/* Someone from either side walking close to a hidden ambusher flushes them out. */
function flushAmbush() {
  const B = Battle.B; if (!B || !B.ambush) return;
  for (const u of live('E')) if (u.hidden && live().some(o => o.team !== 'E' && cheb(o, u) <= 1)) revealUnit(u, false);
}
function setupReinforcements(B, p, squad) {
  const big = (p.strength >= 12 || p.kind === 'warband' || p.coalition) && p.kind !== 'dragon';
  if (big && !B.defend) {
    const extra = enemyUnitsFor(Object.assign({}, p, { rivalId: null, strength: Math.min(7, Math.ceil(p.strength / 3)) })).slice(0, 4);
    B.reinfE = { round: U.ri(3, 4), units: extra };
  }
  const rest = alive().filter(m => !m.reserve && !squad.includes(m) && !m.castellan).slice(0, 4);
  if (rest.length) B.reinfP = { round: 3, ids: rest.map(m => m.id) };
}
function reinforcementsTick() {
  const B = Battle.B;
  const arrive = (units, team, x) => {
    const ys = spread(units.length, B.h);
    units.forEach((u, i) => { u.x = x; u.y = ys[i]; u.ang = team === 'E' ? Math.PI : 0; place(u); u.px = u.x; u.py = u.y; u.mor = U.clamp(Math.round(55 + u.resolve / 2), 40, 100); u.mor0 = u.mor; B.initial[team]++; });
  };
  if (B.reinfE && B.round >= B.reinfE.round) {
    const R = B.reinfE; arrive(R.units, 'E', B.w - 1); B.reinfE = null;
    const rq = R.roadParty && partyById(R.roadParty);
    if (rq) { blog(`${partyLabel(rq)} marches onto the field${R.from ? ' from the ' + R.from + ' road' : ''}!`); removeParty(rq); B.roadJoined = (B.roadJoined || 0) + 1; }
    BattleUI.banner('Enemy reinforcements!'); blog('Enemy reinforcements pour onto the field from the far side!');
    for (const u of live('E')) changeMor(u, 8);
  }
  if (B.reinfP && B.round >= B.reinfP.round) {
    const ms = B.reinfP.ids.map(mercById).filter(m => m && m.alive);
    arrive(ms.map(m => unitFromMerc(m)), 'P', 0); B.reinfP = null;
    if (ms.length) { BattleUI.banner('Your stragglers arrive!'); blog(`${ms.map(m => m.name.split(' ')[0]).join(', ')} catch up and join the fight!`); for (const u of live('P')) changeMor(u, 6); }
  }
}

/* ---------- phase 8: facing, undo, replay ---------- */
/* Which arc of the defender the attacker stands in: front, side or rear. */
function facingArc(def, pos) {
  if (def.noncombat) return 'front';
  const fa = def.ang != null ? def.ang : (def.team === 'E' ? Math.PI : 0);
  const dx = pos.x - def.x, dy = pos.y - def.y, d = Math.hypot(dx, dy) || 1;
  const dot = (Math.cos(fa) * dx + Math.sin(fa) * dy) / d;
  return dot < -0.6 ? 'rear' : dot < 0.3 ? 'side' : 'front';
}
/* Tiles behind a unit (its rear arc), for the grid hint. */
function rearTiles(u) {
  const out = [];
  for (const [dx, dy] of DIRS) { const x = u.x + dx, y = u.y + dy; if (passable(x, y) && facingArc(u, { x, y }) === 'rear') out.push({ x, y }); }
  return out;
}
function undoMove() {
  const B = Battle.B, s = B && B.undo;
  if (!s || B.busy || B.phase !== 'P' || B.active !== s.u || s.u.acted) return false;
  const u = s.u;
  Object.assign(u, { x: s.x, y: s.y, px: s.x, py: s.y, ang: s.ang, facing: s.facing, fat: s.fat, chargeDist: s.chargeDist, moved: false });
  B.undo = null; B.reach = reachable(u);
  blog(`${u.name} steps back.`);
  BattleUI.refresh();
  return true;
}
function recordReplay(u, end) {
  const B = Battle.B; if (!B || !B.replay) return;
  if (B.replay.length > 400) return;
  B.replay.push({ r: B.round, who: u ? u.full : (end == null ? '' : end ? 'Victory' : 'Defeat'), team: u ? u.team : '', log: B.log.slice(0, 2), units: B.units.filter(o => !o.gone).map(o => [o.x, o.y, o.team, Math.round(100 * Math.max(0, o.hp) / o.mhp), o === u ? 1 : 0, o.name]), fire: B.tiles.flatMap((r, y) => r.map((t, x) => t.fire ? x + y * B.w : -1)).filter(i => i >= 0) });
}
function rearSet(u) {
  const out = new Set();
  if (!u || u.team !== 'P' || isRanged(u)) return out;
  for (const e of live('E')) if (playerSees(e) && !e.noncombat) for (const t of rearTiles(e)) out.add(t.x + ',' + t.y);
  return out;
}

/* ---------- Phase 9: changing weather, burning bridges and ships, the last stand ---------- */
/* Once a battle, the weather may turn: rain sets in (and starts dousing fires), fog rolls in, or
   the sky clears. opts.wx forces a shift for tests: { round, to }. */
function weatherShift() {
  const B = Battle.B;
  if (B.wxShifted || B.round < 2) return;
  const forced = B.opts && B.opts.wx;
  if (forced) { if (B.round < (forced.round || 2)) return; }
  else if (!U.chance(0.1)) return;
  const was = B.weather;
  const to = forced ? forced.to : was === 'clear' ? U.pick(['rain', 'fog', 'rain']) : 'clear';
  if (to === was) return;
  B.wxShifted = true; B.weather = to; B.wxLog = (B.wxLog || []).concat({ round: B.round, from: was, to });
  const msg = to === 'rain' ? 'The heavens open: rain sweeps the field. Arrows -10, and the fires begin to die.'
    : to === 'fog' ? 'Fog rolls in off the low ground. Bows reach only 4 tiles, and you see only what is close.'
    : was === 'fog' ? 'The fog lifts; the whole field is visible again.' : 'The rain stops and the clouds break.';
  blog(msg); BattleUI.banner(to === 'rain' ? 'Rain sets in' : to === 'fog' ? 'Fog rolls in' : 'The sky clears');
  if (to === 'rain') { let n = 0; for (const row of B.tiles) for (const t of row) if (t.fire && U.chance(0.4)) { t.fire = Math.max(0, t.fire - 2); n++; } if (n) blog('The downpour hisses on the flames.'); }
  hook('onWeather', to);
}
/* A burnt-out tile: houses fall to rubble, bridges and planks drop into the water, masts come down. */
async function burnOut(x, y, t) {
  const B = Battle.B, kind = t.t;
  if (kind === 'bridge' || kind === 'plank') {
    setTile(x, y, 'water'); blog(kind === 'bridge' ? 'The burning bridge collapses into the river!' : 'A burning plank breaks and falls between the ships!');
    B.bridgesLost = (B.bridgesLost || 0) + 1;
    const u = unitAt(x, y);
    if (u && !u.gone) {
      const spot = nearestFree(x, y); const dmg = U.ri(6, 12); u.hp -= dmg; floater(u, `Falls -${dmg}`, '#9ad0ff');
      if (spot) { u.x = u.px = spot.x; u.y = u.py = spot.y; }
      if (u.hp <= 0) await down(u, null);
    }
    return;
  }
  if (kind === 'mast') {
    setTile(x, y, 'deck'); blog('The burning mast cracks and crashes down across the deck!');
    for (const [dx, dy] of DIRS) { const o = unitAt(x + dx, y + dy); if (o && !o.gone) { const dmg = U.ri(10, 18); o.hp -= dmg; floater(o, `Mast -${dmg}`, '#ff8a3a'); if (o.hp <= 0) await down(o, null); } }
    return;
  }
  setTile(x, y, kind === 'cover' || kind === 'house' ? 'rubble' : kind === 'deck' ? 'deck' : 'ash');
}
function nearestFree(x, y) {
  const B = Battle.B; let best = null, bd = 99;
  for (let yy = 0; yy < B.h; yy++) for (let xx = 0; xx < B.w; xx++) { const t = B.tiles[yy][xx]; if (BT[t.t].cost >= 99 || unitAt(xx, yy) || t.fire) continue; const d = Math.abs(xx - x) + Math.abs(yy - y); if (d < bd) { bd = d; best = { x: xx, y: yy }; } }
  return best;
}
/* Torch: a soldier next to a bridge, plank, mast, house or barricade sets it alight. */
const TORCHABLE = { bridge: 1, plank: 1, mast: 1, house: 1, cover: 1 };
function torchTarget(u) {
  if (!u || Battle.B.weather === 'rain') return null;
  let best = null;
  for (const [dx, dy] of [[0, 0]].concat(DIRS)) { const t = tileAt(u.x + dx, u.y + dy); if (t && TORCHABLE[t.t] && !t.fire && !(dx === 0 && dy === 0 && t.t !== 'bridge' && t.t !== 'plank')) { if (!best || t.t === 'bridge' || t.t === 'mast') best = { x: u.x + dx, y: u.y + dy, t }; } }
  return best;
}
function playerTorch() {
  const B = Battle.B, u = B && B.active;
  if (!u || B.busy || B.phase !== 'P' || u.acted || u.team !== 'P') return false;
  const tg = torchTarget(u); if (!tg) return false;
  if (!ignite(tg.x, tg.y, u)) return false;
  B.torched = (B.torched || 0) + 1;
  BattleFx.add('torch', tg.x, tg.y); hook('onTorch', u, tg);
  finishUnit(u);
  return true;
}
/* The captain cornered (badly hurt with two or more foes adjacent, or the last of the company
   standing) makes a last stand: harder to hit, hits harder, and the company rallies. */
function lastStandCheck(u) {
  const B = Battle.B;
  if (!u || !u.captain || u.team !== 'P' || B.lastStand) return;
  const cornered = (u.hp < u.mhp * 0.5 && adjFoes(u).length >= 2) || live('P').filter(o => !o.noncombat).length === 1;
  if (!cornered) return;
  B.lastStand = { round: B.round, who: u.name };
  u.melee += 15; u.ranged += 10; u.def += 10; u.armor += 6; u.helm += 6; u.resolve += 30; u.lastStand = true;
  changeMor(u, 40);
  for (const o of live('P')) if (o !== u) changeMor(o, 20);
  floater(u, 'Last stand!', '#ffd36a'); bark(u, 'start');
  blog(`${u.name}, captain of ${G.company}, is cornered and makes a last stand! (+15 melee, +10 defence, the company rallies)`);
  BattleUI.banner('The captain\'s last stand');
}

/* ---------- Phase 11: morale cascades, lance charges, siege engines, maps from the world ---------- */
/* A soldier breaking spreads fear: nearby friends lose heart, and the shakiest run with them. */
function panicSpread(u, depth) {
  const B = Battle.B; if (!B || depth > 2) return;
  for (const o of live(u.team)) {
    if (o === u || o.noncombat || cheb(o, u) > 2) continue;
    changeMor(o, depth ? -6 : -10);
    if (o.team === 'E' && !o.fleeing && !o.leader && o.mor < 20 && !(o.troop && o.troop.startsWith('hollow')) && U.chance(0.5)) {
      o.fleeing = true; floater(o, 'Panic!', '#c9a7ff'); blog(`${o.name} sees ${u.name} run and breaks too!`);
      B.cascade = (B.cascade || 0) + 1;
      panicSpread(o, depth + 1);
    }
  }
}
/* A mounted lance (or spear) charge over open ground hits harder and more surely. */
const OPEN_GROUND = { grass: 1, road: 1, snow: 1, sand: 1, ash: 1 };
function lanceCharge(att, def) {
  if (!att.mounted || (att.chargeDist || 0) < 3 || ITEMS[att.weapon].range) return false;
  if (!['lance', 'spear'].includes(att.weapon)) return false;
  const a = tileAt(att.x, att.y), d = tileAt(def.x, def.y);
  return !!(a && d && OPEN_GROUND[a.t] && OPEN_GROUND[d.t]);
}
/* Siege engines built at camp are used up in the next assault. */
function useSiegeEngines(B) {
  const E = G.engines; if (!E) return;
  B.engines = { ladders: 0, mangonel: 0, ram: !!E.ram };
  if (E.ladders) {
    const walls = []; B.tiles.forEach((row, y) => row.forEach((t, x) => { if (t.t === 'wall' || t.t === 'rampart') walls.push({ x, y }); }));
    const pick = U.shuffle(walls).sort((a, b) => a.y - b.y).filter((_, i, arr) => i % Math.max(1, Math.floor(arr.length / E.ladders)) === 0).slice(0, E.ladders);
    for (const wpt of pick) { setTile(wpt.x, wpt.y, 'ladder'); B.engines.ladders++; }
    if (B.engines.ladders) blog(`${B.engines.ladders} scaling ladders go up against the wall.`);
  }
  if (E.mangonel) { B.engines.mangonel = 6; blog('Your mangonel is wheeled into range. It will hurl stones for six rounds.'); }
  if (E.ram) blog('The iron-shod ram will take a beating.');
  G.engines = null;
}
async function mangonelTick() {
  const B = Battle.B; if (!B.engines || !B.engines.mangonel) return;
  B.engines.mangonel--;
  const foes = live('E').filter(o => !o.noncombat);
  if (!foes.length) return;
  const tg = foes.sort((a, b) => b.hp - a.hp)[0];
  if (U.chance(0.7)) {
    const dmg = U.ri(14, 24); tg.hp -= dmg; floater(tg, `Stone -${dmg}`, '#d8c8a8'); changeMor(tg, -12);
    blog(`The mangonel's stone crashes into ${tg.name}!`); hook('onHit', { x: 0, y: 0 }, tg, dmg, false);
    B.mangonelHits = (B.mangonelHits || 0) + 1;
    if (tg.hp <= 0) await down(tg, null);
  } else blog('A mangonel stone thuds into the earth.');
}
/* Open-field battles take their shape from the real map around the fight. */
const WORLD_SHAPED = ['plains', 'forest', 'hills', 'mountain', 'swamp', 'road'];
function shapeFromWorld(B, p) {
  const S = 6, cx = p.x, cy = p.y; let n = 0;
  for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    if (x <= 2 || x >= B.w - 3) continue; // keep both deployment zones clear
    const t = B.tiles[y][x]; if (t.t !== 'grass') continue;
    const wx = cx + (x - B.w / 2) * S, wy = cy + (y - B.h / 2) * S;
    if (wx < 0 || wy < 0 || wx > WORLD_W || wy > WORLD_H) continue;
    const ter = terrainAt(wx, wy);
    const to = isSea(wx, wy) ? 'water' : onRoad(wx, wy) ? 'road' : ter === 'forest' ? (t.v < 0.55 ? 'forest' : null) : ter === 'swamp' ? (t.v < 0.5 ? 'mud' : null) : ter === 'mountain' ? (t.v < 0.25 ? 'rock' : t.v < 0.55 ? 'hill' : null) : ter === 'hills' ? (t.v < 0.35 ? 'hill' : null) : null;
    if (to) { t.t = to; n++; }
  }
  // never wall the two sides off from each other: if no path crosses the field, undo the shaping
  const seen = new Set(), q = []; for (let y = 0; y < B.h; y++) if (passable(0, y)) { q.push([0, y]); seen.add('0,' + y); }
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (!seen.has(k) && passable(nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  if (![...Array(B.h).keys()].some(y => seen.has((B.w - 1) + ',' + y))) { for (const row of B.tiles) for (const t of row) if (t.t === 'water' || t.t === 'rock') t.t = 'grass'; }
  B.fromWorld = n;
}
