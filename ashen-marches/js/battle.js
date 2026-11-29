'use strict';
/* Turn-based tactical battles on a square grid. Terrain, height, flanking, zones of control,
   stances and morale all feed the hit chance. Maps are generated from the overworld terrain type. */

const BT = {
  grass: { cost: 1, col: '#5d7a3a' }, road: { cost: 1, col: '#9a8357' }, forest: { cost: 2, col: '#3f5e2c' },
  hill: { cost: 2, col: '#8a8a52' }, mud: { cost: 2, col: '#5f4f36' }, rock: { cost: 99, col: '#5d7a3a' }, water: { cost: 99, col: '#3b6077' },
};
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const Battle = { B: null };

/* ---------- Map ---------- */
function genBattleMap(terrain, w, h) {
  const tiles = [];
  for (let y = 0; y < h; y++) { const row = []; for (let x = 0; x < w; x++) row.push({ t: 'grass', v: Math.random() }); tiles.push(row); }
  const blob = (type, n, size) => {
    for (let i = 0; i < n; i++) {
      let x = U.ri(2, w - 3), y = U.ri(0, h - 1);
      for (let k = 0; k < size; k++) {
        if (x >= 0 && y >= 0 && x < w && y < h) tiles[y][x].t = type;
        const d = U.pick(DIRS); x += d[0]; y += d[1];
      }
    }
  };
  const scatter = (type, n) => { for (let i = 0; i < n; i++) tiles[U.ri(0, h - 1)][U.ri(2, w - 3)].t = type; };
  switch (terrain) {
    case 'forest': blob('forest', 7, 7); scatter('rock', 3); blob('hill', 1, 4); break;
    case 'hills': blob('hill', 4, 9); scatter('rock', 5); blob('forest', 2, 4); break;
    case 'swamp': blob('mud', 6, 8); blob('water', 2, 5); blob('forest', 2, 4); break;
    case 'mountain': blob('hill', 5, 8); scatter('rock', 10); break;
    case 'road': {
      const ry = U.ri(3, h - 4);
      for (let x = 0; x < w; x++) { tiles[ry][x].t = 'road'; if (U.chance(0.3)) tiles[ry + (U.chance(0.5) ? 1 : -1)][x].t = 'road'; }
      blob('forest', 3, 5); scatter('rock', 2); blob('hill', 1, 5);
      for (let x = 0; x < w; x++) if (tiles[ry][x].t !== 'road') tiles[ry][x].t = 'road';
      break;
    }
    default: blob('forest', 4, 5); blob('hill', 2, 6); scatter('rock', 3);
  }
  // keep deployment zones clear and the field connected
  for (let y = 0; y < h; y++) for (const x of [0, 1, w - 2, w - 1]) if (BT[tiles[y][x].t].cost > 2) tiles[y][x].t = 'grass';
  for (let guard = 0; guard < 60 && !connected(tiles, w, h); guard++) {
    const blocked = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (BT[tiles[y][x].t].cost > 50) blocked.push([x, y]);
    if (!blocked.length) break;
    const [bx, by] = U.pick(blocked); tiles[by][bx].t = 'grass';
  }
  return tiles;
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
  if (shield) a.push('shieldwall');
  for (const p of perks || []) if (PERKS[p].abil) a.push(PERKS[p].abil);
  return a;
}
function unitFromMerc(m) {
  return {
    id: 'm' + m.id, team: 'P', ref: m.id, name: m.name.split(' ')[0], full: m.name, kind: 'human',
    hp: Math.max(1, m.hp), mhp: mstat(m, 'mhp'), melee: mstat(m, 'melee'), ranged: mstat(m, 'ranged'), def: mstat(m, 'def'),
    resolve: mstat(m, 'resolve'), move: mstat(m, 'move'), armor: mstat(m, 'armor'), helm: mstat(m, 'helm'), shieldDef: mstat(m, 'shield'),
    weapon: m.weapon ? m.weapon.base : 'club', shield: m.shield ? m.shield.base : null, perks: m.perks.slice(), traits: m.traits.slice(),
    doll: mercDoll(m), abil: abilitiesFor(m.weapon ? m.weapon.base : 'club', m.shield, m.perks), st: {}, xp: 0, kills: 0, hits: 0,
  };
}
function unitFromTroop(key, team, faction, extra) {
  const T = TROOPS[key];
  const weapon = U.pick(T.weapon), shield = ITEMS[weapon].twoHand ? null : U.pick(T.shield);
  const armor = U.pick(T.armor), helmet = U.pick(T.helmet);
  const look = T.look === 'militia' ? 'militia' : T.look;
  const doll = Object.assign(newLook(T.kind, look), { weapon, armor, helmet, shield, big: !!T.big });
  if (look === 'militia' && faction) doll.tabard = FACTIONS[faction].color;
  const u = {
    id: 'u' + (Battle._uid = (Battle._uid || 0) + 1), team, name: T.name, full: T.name, kind: T.kind, troop: key,
    hp: 0, mhp: rangeVal(T.hp), melee: rangeVal(T.melee), ranged: rangeVal(T.ranged), def: rangeVal(T.def), resolve: T.resolve,
    move: T.move || 4, armor: ITEMS[armor].armor, helm: ITEMS[helmet].armor, shieldDef: shield ? ITEMS[shield].def : 0,
    weapon, shield, perks: [], traits: [], doll, abil: abilitiesFor(weapon, shield, []), st: {}, xp: 0, kills: 0, hits: 0,
  };
  Object.assign(u, extra || {});
  u.hp = u.mhp;
  return u;
}
function unitFromRival(r) {
  const L = r.level;
  const weapon = L >= 4 ? 'lance' : L >= 2 ? U.pick(['sword', 'axe', 'mace']) : U.pick(['axe', 'sword']);
  const armor = L >= 4 ? 'scale' : L >= 2 ? 'mail' : 'gambeson';
  const helmet = L >= 5 ? 'greathelm' : L >= 3 ? 'kettle' : 'cap';
  const shield = L >= 3 ? 'kite' : 'buckler';
  const u = unitFromTroop('bandit_raider', 'E', 'bandits');
  Object.assign(u, {
    name: r.name.split(' ')[0], full: `${r.name}, ${rivalTitle(r)}`, rivalId: r.id, leader: true,
    mhp: 66 + L * 7, melee: 62 + L * 3, def: 6 + L, resolve: 60 + L * 4, weapon, shield, armor: ITEMS[armor].armor + Math.floor(L / 2), helm: ITEMS[helmet].armor, shieldDef: ITEMS[shield].def,
    abil: abilitiesFor(weapon, shield, L >= 3 ? ['rally'] : []),
  });
  u.doll = Object.assign({}, r.look, { weapon, armor, helmet, shield, kind: 'human', look: 'bandit', tabard: '#3a2f28' });
  u.hp = u.mhp;
  return u;
}
function enemyUnitsFor(p) {
  const n = U.clamp(Math.round(p.strength * (p.kind === 'camp' ? 0.7 : 0.85)), 2, 11);
  let comp;
  if (p.kind === 'wolves' || p.kind === 'den') comp = [['wolf', 1]];
  else if (p.kind === 'caravan') comp = [['caravan_hand', 4], [p.faction === 'valcrest' ? 'valcrest_xbow' : 'guild_xbow', 1], [p.faction === 'valcrest' ? 'valcrest_footman' : 'guild_guard', 2]];
  else comp = FACTIONS[p.faction].troops;
  const units = [];
  const r = p.rivalId && rivalById(p.rivalId);
  if (r && r.alive) units.push(unitFromRival(r));
  let ranged = 0;
  while (units.length < n) {
    let key = U.wpick(comp, c => c[1])[0];
    if (ITEMS[TROOPS[key].weapon[0]].range && ranged >= Math.ceil(n / 3)) key = comp[0][0];
    if (ITEMS[TROOPS[key].weapon[0]].range) ranged++;
    if (p.kind === 'raiders' && key === 'bandit_thug' && U.chance(0.2)) key = 'bandit_raider';
    units.push(unitFromTroop(key, 'E', p.faction));
  }
  return units;
}

/* ---------- Setup ---------- */
Battle.start = function (opts) {
  return new Promise(resolve => {
    const p = opts.party;
    const w = 14, h = 10;
    let terrain = terrainAt(p.x, p.y);
    if (onRoad(p.x, p.y)) terrain = 'road';
    const B = Battle.B = {
      w, h, tiles: genBattleMap(terrain, w, h), terrain, units: [], round: 1, phase: 'P', sel: null, abil: null, busy: false,
      floaters: [], fx: [], log: [], party: p, resolve, over: false, hover: null, initial: { P: 0, E: 0 }, lost: { P: 0, E: 0 },
      rivals: [], downed: [], allyName: null, siege: null, opts,
    };
    // player
    const squad = alive().filter(m => !m.reserve).slice(0, 8);
    const ys = spread(squad.length, h);
    squad.forEach((m, i) => { const u = unitFromMerc(m); u.x = squad.length > 5 && i % 2 ? 0 : 1; u.y = ys[i]; place(u); });
    // enemies
    const foes = enemyUnitsFor(p);
    const siegeTown = p.state === 'siege' && G.towns.find(t => t.siege && t.siege.by === p.id);
    const fx = siegeTown ? w - 4 : w - 2;
    const fy = spread(foes.length, h);
    foes.forEach((u, i) => { u.x = fx + (foes.length > 6 && i % 2 ? 1 : 0); if (!siegeTown && foes.length > 6 && i % 2) u.x = w - 1; u.y = fy[i]; if (u.leader) u.x = siegeTown ? fx + 1 : w - 1; place(u); });
    // a besieged garrison sallies out behind the enemy
    if (siegeTown && !hostile(siegeTown.owner, 'player')) {
      B.siege = siegeTown.name; B.allyName = `${siegeTown.name} garrison`;
      const n = U.clamp(Math.floor(siegeTown.garrison / 3), 2, 4);
      const ay = spread(n, h);
      for (let i = 0; i < n; i++) { const key = FACTIONS[siegeTown.owner].troops[0][0]; const u = unitFromTroop(i === n - 1 && n > 2 ? FACTIONS[siegeTown.owner].troops[1][0] : key, 'A', siegeTown.owner); u.x = w - 1; u.y = ay[i]; place(u); }
    }
    for (const u of B.units) { u.px = u.x; u.py = u.y; B.initial[u.team === 'A' ? 'P' : u.team] += u.team === 'A' ? 0 : 1; }
    BattleUI.open();
    blog(`${G.company} engages ${partyLabel(p)} on ${TERRAIN_NAMES[terrain].toLowerCase()}.`);
    if (B.siege) blog(`The ${B.allyName} sallies out to join you!`);
    startPlayerPhase();
  });
};
function spread(n, h) {
  const out = [], gap = Math.max(1, Math.floor(h / Math.max(n, 1)));
  const start = Math.max(0, Math.floor((h - (n - 1) * gap - 1) / 2));
  for (let i = 0; i < n; i++) out.push(U.clamp(start + i * gap, 0, h - 1));
  // de-duplicate
  const used = new Set(); return out.map(y => { while (used.has(y)) y = (y + 1) % h; used.add(y); return y; });
}
function place(u) {
  const B = Battle.B;
  // nudge onto a free, passable tile
  for (let r = 0; r < 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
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
function tileCost(u, x, y) {
  const c = BT[tileAt(x, y).t].cost;
  if (c > 50) return 99;
  return u.perks.includes('pathfinder') ? 1 : c;
}

function reachable(u) {
  const B = Battle.B, out = new Map();
  const mp = u.moved ? 0 : u.move;
  const key = (x, y) => x + ',' + y;
  out.set(key(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null });
  const open = [{ x: u.x, y: u.y, cost: 0 }];
  while (open.length) {
    open.sort((a, b) => a.cost - b.cost);
    const cur = open.shift();
    const curIsStart = cur.x === u.x && cur.y === u.y;
    if (!curIsStart && adjFoes(u, cur.x, cur.y).length) continue; // zone of control stops movement
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= B.w || ny >= B.h) continue;
      const c = tileCost(u, nx, ny); if (c > 50) continue;
      const occ = unitAt(nx, ny);
      if (occ && isFoe(u, occ)) continue;
      const nc = cur.cost + c;
      if (nc > mp) continue;
      const k = key(nx, ny), ex = out.get(k);
      if (ex && ex.cost <= nc) continue;
      out.set(k, { x: nx, y: ny, cost: nc, prev: key(cur.x, cur.y) });
      open.push({ x: nx, y: ny, cost: nc });
    }
  }
  for (const [k, v] of out) { const o = unitAt(v.x, v.y); if (o && o !== u) v.blocked = true; }
  return out;
}
function pathTo(reach, x, y) {
  const path = []; let k = x + ',' + y;
  while (k) { const n = reach.get(k); if (!n) return null; path.unshift({ x: n.x, y: n.y }); k = n.prev; }
  return path;
}

function lineBlocked(a, b) {
  let x0 = a.x, y0 = a.y; const x1 = b.x, y1 = b.y;
  const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err; if (e2 > -dy) { err -= dy; x0 += sx; } if (e2 < dx) { err += dx; y0 += sy; }
    if (x0 === x1 && y0 === y1) break;
    if (tileAt(x0, y0).t === 'rock') return true;
  }
  return false;
}

function canTarget(att, def, abil, from) {
  if (!def || def.gone || !isFoe(att, def)) return false;
  const pos = from || att, A = ABILITIES[abil];
  if (!A || A.target !== 'enemy') return false;
  const d = cheb(pos, def);
  if (A.ranged) {
    if (!isRanged(att)) return false;
    if (A.needStill && (att.moved || (from && (from.x !== att.x || from.y !== att.y)))) return false;
    return d >= 1 && d <= ITEMS[att.weapon].range && !lineBlocked(pos, def);
  }
  if (isRanged(att)) return false;
  return d === 1;
}

function hitChance(att, def, abil, from) {
  const pos = from || att;
  const A = ABILITIES[abil] || ABILITIES.strike;
  const W = ITEMS[att.weapon];
  const ranged = !!A.ranged;
  const parts = [];
  let v = (ranged ? att.ranged : att.melee) + W.hit;
  let shield = def.shieldDef * (def.st.shieldwall ? 2 : 1);
  v -= def.def + shield;
  const at = tileAt(pos.x, pos.y).t, dt = tileAt(def.x, def.y).t;
  if (dt === 'forest') { const m = ranged ? -15 : -5; v += m; parts.push(['Target in trees', m]); }
  if (dt === 'mud') { v += 10; parts.push(['Target in mud', 10]); }
  if (at === 'hill' && dt !== 'hill') { v += 10; parts.push(['High ground', 10]); }
  if (dt === 'hill' && at !== 'hill') { v -= 10; parts.push(['Target uphill', -10]); }
  if (!ranged) {
    const flankers = Battle.B.units.filter(o => !o.gone && o !== att && !isFoe(att, o) && cheb(o, def) === 1 && !(o.x === pos.x && o.y === pos.y)).length;
    if (flankers) { const m = Math.min(3, flankers) * 8; v += m; parts.push([`Flanked by ${flankers}`, m]); }
  } else {
    const d = cheb(pos, def);
    if (d > 2 && !att.perks.includes('deadeye')) { const m = -(d - 2) * 4; v += m; parts.push(['Range', m]); }
    if (adjFoes(att, pos.x, pos.y).length) { v -= 15; parts.push(['Enemy adjacent', -15]); }
  }
  if (abil === 'aimed') { v += 15; parts.push(['Aimed', 15]); }
  if (abil === 'sweep') { v -= 10; parts.push(['Sweep', -10]); }
  if (att.st.wavering) { v -= 10; parts.push(['Wavering', -10]); }
  if (def.st.wavering) { v += 10; parts.push(['Target wavering', 10]); }
  if (att.st.rallied) { v += 10; parts.push(['Rallied', 10]); }
  if (shield) parts.push([def.st.shieldwall ? 'Shieldwall' : 'Shield', -shield]);
  return { v: U.clamp(Math.round(v), 5, 95), parts };
}

function dmgRange(att, def, abil) {
  const W = ITEMS[att.weapon];
  let mult = 1;
  if (att.traits.includes('bloodthirsty')) mult += 0.1;
  if (att.perks.includes('executioner') && def.hp < def.mhp / 2) mult += 0.25;
  if (att.perks.includes('deadeye') && W.range) mult += 0.15;
  if (abil === 'bash') mult -= 0.15;
  if (abil === 'backstab' && flanked(att, def)) mult += 0.6;
  const red = def.armor * 0.9;
  let lo = Math.max(1, Math.round(W.dmg[0] * mult - red)), hi = Math.max(1, Math.round(W.dmg[1] * mult - red));
  if (def.st.indomitable) { lo = Math.ceil(lo / 2); hi = Math.ceil(hi / 2); }
  return { lo, hi, mult };
}
function flanked(att, def) { return Battle.B.units.some(o => !o.gone && o !== att && !isFoe(att, o) && cheb(o, def) === 1); }

/* ---------- Actions ---------- */
async function moveUnit(u, path) {
  const B = Battle.B;
  if (!path || path.length < 2) return;
  const startAdj = adjFoes(u).filter(o => !isRanged(o) && !o.st.stunned);
  u.moved = true;
  for (let i = 1; i < path.length; i++) {
    const step = path[i];
    // leaving a zone of control invites free strikes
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
    // spearwalls bite whoever steps in
    const walls = foesOf(u).filter(o => o.st.spearwall && cheb(o, u) === 1 && !o.gone);
    let stopped = false;
    for (const o of walls) {
      floater(o, 'Spearwall!', '#f2c94c');
      const r = await attack(o, u, 'strike', { free: true });
      if (u.gone) return;
      if (r.hit) { stopped = true; floater(u, 'Halted', '#f2c94c'); }
    }
    if (stopped) break;
    // other occupant? (passing through allies) never end on one
  }
  if (unitAt(u.x, u.y) !== u) {
    // ended on an ally because of a halt; step back to the previous free tile
    for (let i = path.length - 1; i >= 0; i--) if (!unitAt(path[i].x, path[i].y) || unitAt(path[i].x, path[i].y) === u) { u.x = path[i].x; u.y = path[i].y; u.px = u.x; u.py = u.y; break; }
  }
}
function tweenTo(u, x, y) {
  return new Promise(res => {
    const sx = u.px, sy = u.py, t0 = performance.now(), dur = Battle.fast ? 45 : 110;
    if (x !== u.x) u.facing = x > u.x ? 1 : -1;
    const f = () => {
      const t = Math.min(1, (performance.now() - t0) / dur);
      u.px = sx + (x - sx) * t; u.py = sy + (y - sy) * t;
      if (t < 1) requestAnimationFrame(f); else res();
    };
    requestAnimationFrame(f);
  });
}

async function attack(att, def, abil, opt) {
  opt = opt || {};
  const B = Battle.B;
  const A = ABILITIES[abil] || ABILITIES.strike;
  att.facing = def.x >= att.x ? 1 : -1;
  const hc = hitChance(att, def, abil).v;
  const roll = U.ri(1, 100);
  if (A.ranged) await projectile(att, def); else await lunge(att, def);
  if (roll > hc) {
    floater(def, 'Miss', '#cfd6dd');
    blog(`${att.name} ${A.ranged ? 'shoots at' : 'swings at'} ${def.name} and misses (${hc}%).`);
    return { hit: false };
  }
  const dr = dmgRange(att, def, abil);
  let dmg = U.ri(dr.lo, dr.hi);
  const head = U.chance(0.25);
  if (head) { // headshots trade body armour for helmet
    const W = ITEMS[att.weapon];
    let raw = U.ri(W.dmg[0], W.dmg[1]) * dr.mult * 1.25 - def.helm * 0.9;
    if (def.st.indomitable) raw /= 2;
    dmg = Math.max(1, Math.round(raw));
  }
  def.hp -= dmg;
  att.hits++; att.xp += 4;
  def.flash = performance.now();
  floater(def, (head ? 'Head! ' : '') + '-' + dmg, head ? '#ff9b6b' : '#ff6b5b');
  blog(`${att.name} hits ${def.name}${head ? ' in the head' : ''} for ${dmg} (${hc}%).`);
  if (abil === 'bash' && def.hp > 0 && U.chance(0.45) && def.kind !== 'wolf' || abil === 'bash' && def.hp > 0 && def.kind === 'wolf' && U.chance(0.3)) {
    def.st.stunned = true; floater(def, 'Stunned', '#9ad0ff');
  }
  let killed = false;
  if (def.hp <= 0) { killed = true; await down(def, att); }
  else if (def.st.riposte && !A.ranged && !opt.free && !opt.counter && cheb(att, def) === 1 && !att.gone) {
    floater(def, 'Riposte', '#f2c94c');
    await attack(def, att, 'strike', { counter: true });
  }
  if (killed && att.perks.includes('bloodrush') && !att.st.rushed && att.team === 'P' && !opt.free) { att.st.rushed = true; floater(att, 'Bloodrush!', '#ff6b5b'); }
  if (killed && att.ref) { const m = mercById(att.ref); if (m && m.traits.includes('bloodthirsty')) changeMood(m, 3); }
  return { hit: true, killed, dmg };
}

async function down(u, by) {
  const B = Battle.B;
  u.hp = 0;
  if (by) { by.kills++; by.xp += 25; }
  // a rival may slip away instead of dying
  if (u.leader && U.chance(0.45)) {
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
    blog(`${u.name} is killed${by ? ' by ' + by.name : ''}.`);
    if (u.team === 'E') B.lost.E++;
    if (u.leader) B.rivals.push({ id: u.rivalId, fate: 'slain', by: by && by.full, byRef: by && by.ref });
  }
  B.fx.push({ type: 'blood', x: u.x, y: u.y, t: performance.now() });
  // morale shock to nearby allies
  for (const o of B.units) {
    if (o.gone || o === u || isFoe(u, o) || cheb(o, u) > 4) continue;
    const bonus = u.leader ? -20 : 0;
    if (U.ri(1, 100) > o.resolve + 20 + bonus && !o.st.wavering) { o.st.wavering = 2; floater(o, 'Wavering', '#c9a7ff'); }
  }
  await U.sleep(Battle.fast ? 60 : 160);
}

function lunge(att, def) {
  return new Promise(res => {
    const t0 = performance.now(), dur = Battle.fast ? 90 : 180;
    const dx = (def.x - att.x) * 0.35, dy = (def.y - att.y) * 0.35, bx = att.x, by = att.y;
    const f = () => {
      const t = Math.min(1, (performance.now() - t0) / dur), k = Math.sin(t * Math.PI);
      att.px = bx + dx * k; att.py = by + dy * k;
      if (t < 1) requestAnimationFrame(f); else { att.px = att.x; att.py = att.y; res(); }
    };
    requestAnimationFrame(f);
  });
}
function projectile(att, def) {
  return new Promise(res => {
    const fx = { type: 'arrow', x0: att.x, y0: att.y, x1: def.x, y1: def.y, t0: performance.now(), dur: Battle.fast ? 120 : 240 };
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
  if (abil === 'sweep') {
    const targets = adjFoes(u);
    if (!targets.length) return false;
    blog(`${u.name} sweeps at ${targets.length} foes.`);
    for (const t of targets) { if (!t.gone && !u.gone) await attack(u, t, 'sweep'); }
  } else if (abil === 'rally') {
    for (const o of B.units) if (!o.gone && !isFoe(u, o) && cheb(o, u) <= 3) { o.st.wavering = 0; o.st.rallied = true; }
    floater(u, 'Rally!', '#f2c94c'); blog(`${u.name} rallies the line.`);
  } else {
    u.st[abil] = true;
    floater(u, name, '#f2c94c'); blog(`${u.name} takes a ${name.toLowerCase()} stance.`);
  }
  return true;
}

/* ---------- Turn flow ---------- */
function startPlayerPhase() {
  const B = Battle.B;
  B.phase = 'P';
  for (const u of live()) if (u.team === 'P') {
    u.moved = false; u.acted = false;
    u.st.riposte = u.st.spearwall = u.st.shieldwall = u.st.indomitable = u.st.rushed = u.st.rushUsed = false;
    if (u.st.stunned) { u.st.stunned = false; u.acted = true; u.moved = true; floater(u, 'Stunned', '#9ad0ff'); }
  }
  for (const u of live()) { if (u.st.wavering) u.st.wavering--; u.st.rallied = false; }
  BattleUI.banner(`Round ${B.round}: your move`);
  B.sel = null; B.abil = null;
  selectNext();
  BattleUI.refresh();
}
function selectNext() {
  const B = Battle.B;
  const ready = live('P').filter(u => !u.acted);
  if (!ready.length) { B.sel = null; BattleUI.refresh(); return; }
  const cur = ready.indexOf(B.sel);
  B.sel = ready[(cur + 1) % ready.length];
  B.abil = null;
  B.reach = reachable(B.sel);
  BattleUI.refresh();
}
function selectUnit(u) {
  const B = Battle.B;
  if (!u || u.team !== 'P' || u.acted) return;
  B.sel = u; B.abil = null; B.reach = reachable(u);
  BattleUI.refresh();
}
function finishUnit(u) {
  u.acted = true; u.moved = true;
  if (checkEnd()) return;
  const B = Battle.B;
  if (B.sel === u) selectNext();
  else BattleUI.refresh();
}

async function playerClick(tx, ty) {
  const B = Battle.B;
  if (B.busy || B.over || B.phase !== 'P') return;
  const clicked = unitAt(tx, ty);
  const u = B.sel;
  if (clicked && clicked.team === 'P' && clicked !== u && !clicked.acted && !(u && B.abil && ABILITIES[B.abil].target === 'ally')) { selectUnit(clicked); return; }
  if (!u) { if (clicked && clicked.team === 'P') selectUnit(clicked); return; }
  const primary = u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill) || u.abil[0];
  const abil = B.abil && ABILITIES[B.abil].target === 'enemy' ? B.abil : primary;
  if (clicked && isFoe(u, clicked)) {
    if (canTarget(u, clicked, abil)) {
      B.busy = true; BattleUI.refresh();
      await attack(u, clicked, abil);
      B.busy = false;
      if (u.gone) { if (!checkEnd()) selectNext(); return; }
      if (u.st.rushed && !u.st.rushUsed) { u.st.rushUsed = true; u.moved = true; B.reach = reachable(u); if (!checkEnd()) BattleUI.refresh(); return; }
      finishUnit(u);
      return;
    }
    // move next to the target, then strike
    if (!u.moved && !isRanged(u)) {
      let best = null;
      for (const [, n] of B.reach) if (!n.blocked && cheb(n, clicked) === 1 && (!best || n.cost < best.cost)) best = n;
      if (best) {
        B.busy = true; BattleUI.refresh();
        await moveUnit(u, pathTo(B.reach, best.x, best.y));
        if (!u.gone && canTarget(u, clicked, abil)) await attack(u, clicked, abil);
        B.busy = false;
        if (!u.gone) finishUnit(u); else { checkEnd() || selectNext(); }
        return;
      }
    }
    BattleUI.flashTip('Out of reach');
    return;
  }
  // move
  const node = B.reach && B.reach.get(tx + ',' + ty);
  if (node && !node.blocked && !u.moved && !(tx === u.x && ty === u.y)) {
    B.busy = true; BattleUI.refresh();
    await moveUnit(u, pathTo(B.reach, tx, ty));
    B.busy = false;
    if (u.gone) { if (!checkEnd()) selectNext(); return; }
    B.reach = reachable(u);
    // nothing left to do? finish automatically
    const canAct = u.abil.some(a => ABILITIES[a].target === 'self' && a !== 'sweep') || foesOf(u).some(f => u.abil.some(a => canTarget(u, f, a)));
    if (!canAct) finishUnit(u); else BattleUI.refresh();
    if (checkEnd()) return;
  }
}

async function playerAbility(abil) {
  const B = Battle.B, u = B.sel;
  if (!u || B.busy || B.phase !== 'P' || B.over) return;
  if (ABILITIES[abil].target === 'self') {
    if (abil === 'sweep' && !adjFoes(u).length) { BattleUI.flashTip('No enemies adjacent'); return; }
    B.busy = true; BattleUI.refresh();
    await useSelf(u, abil);
    B.busy = false;
    if (!u.gone) finishUnit(u); else if (!checkEnd()) selectNext();
  } else {
    if (ABILITIES[abil].needStill && u.moved) { BattleUI.flashTip('Only before moving'); return; }
    B.abil = B.abil === abil ? null : abil; BattleUI.refresh();
  }
}

async function endPlayerTurn() {
  const B = Battle.B;
  if (B.busy || B.over || B.phase !== 'P') return;
  B.phase = 'AI'; B.sel = null; B.abil = null; B.busy = true;
  BattleUI.refresh();
  for (const team of ['A', 'E']) {
    const us = live(team);
    if (us.length) BattleUI.banner(team === 'A' ? 'Allies advance' : 'Enemy turn');
    for (const u of us) {
      if (u.gone || B.over) continue;
      u.st.riposte = u.st.spearwall = u.st.shieldwall = u.st.indomitable = false;
      u.moved = false; u.acted = false;
      await aiAct(u);
      if (checkEnd()) { B.busy = false; return; }
      await U.sleep(Battle.fast ? 40 : 140);
    }
  }
  B.busy = false;
  B.round++;
  startPlayerPhase();
}

function checkEnd() {
  const B = Battle.B;
  if (B.over) return true;
  if (!live('E').length) { endBattle(true); return true; }
  if (!live('P').length) { endBattle(false); return true; }
  return false;
}

/* ---------- AI ---------- */
async function aiAct(u) {
  const B = Battle.B;
  if (u.st.stunned) { u.st.stunned = false; floater(u, 'Stunned', '#9ad0ff'); return; }
  // morale break
  if (u.team === 'E' && !u.fleeing) {
    const lostFrac = B.lost.E / Math.max(1, B.initial.E);
    const hurt = u.hp < u.mhp * (u.leader ? 0.35 : 0.5) || u.st.wavering;
    if (lostFrac >= (u.kind === 'wolf' ? 0.4 : 0.5) && hurt && U.ri(1, 100) > u.resolve) {
      u.fleeing = true; floater(u, 'Flees!', '#c9a7ff'); blog(`${u.name} breaks and runs!`);
    }
  }
  if (u.fleeing) {
    const reach = reachable(u);
    let best = null;
    for (const [, n] of reach) if (!n.blocked && (!best || n.x > best.x || (n.x === best.x && n.cost < best.cost))) best = n;
    if (best && (best.x !== u.x || best.y !== u.y)) await moveUnit(u, pathTo(reach, best.x, best.y));
    if (!u.gone && u.x >= B.w - 1) {
      u.gone = true; u.fled = true; blog(`${u.name} escapes the field.`);
      if (u.leader) B.rivals.push({ id: u.rivalId, fate: 'fled' });
    }
    return;
  }
  const foes = foesOf(u);
  if (!foes.length) return;
  const reach = reachable(u);
  const tiles = [...reach.values()].filter(n => !n.blocked);
  const ranged = isRanged(u);
  const score = (from, t, abil) => {
    const hc = hitChance(u, t, abil, from).v / 100;
    const dr = dmgRange(u, t, abil);
    const exp = hc * (dr.lo + dr.hi) / 2;
    return exp + (exp >= t.hp ? 25 : 0) + (t.team === 'P' ? 2 : 0) + (t.leader ? 0 : 0) - t.hp * 0.05;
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
        if (abil === 'bash' && t.st.stunned) s -= 4;
        if (abil === 'bash' && !t.st.stunned) s += 3;
        if (ranged && adjFoes(u, n.x, n.y).length) s -= 8;
        s -= n.cost * 0.4;
        if (!best || s > best.s) best = { s, n, t, abil };
      }
    }
  }
  // sweep when crowded
  if (!ranged && u.abil.includes('sweep') && adjFoes(u).length >= 2 && (!best || best.n.x === u.x && best.n.y === u.y)) { await useSelf(u, 'sweep'); return; }
  if (best) {
    if (best.n.x !== u.x || best.n.y !== u.y) await moveUnit(u, pathTo(reach, best.n.x, best.n.y));
    if (!u.gone && !best.t.gone && canTarget(u, best.t, best.abil)) await attack(u, best.t, best.abil);
    return;
  }
  // nobody in reach: advance (or hold with a stance)
  const near = foes.reduce((a, f) => cheb(f, u) < cheb(a, u) ? f : a, foes[0]);
  if (u.abil.includes('rally') && live(u.team).some(o => o.st.wavering)) { await useSelf(u, 'rally'); return; }
  if (u.abil.includes('spearwall') && cheb(near, u) <= 3 && U.chance(0.6)) { await useSelf(u, 'spearwall'); return; }
  const dist = distanceField(u, foes);
  let move = null;
  for (const n of tiles) {
    const d = dist.get(n.x + ',' + n.y) ?? 999;
    let s = d + n.cost * 0.05;
    if (ranged) s = Math.abs(d - 4) + (adjFoes(u, n.x, n.y).length ? 6 : 0);
    if (!move || s < move.s) move = { s, n };
  }
  if (move && (move.n.x !== u.x || move.n.y !== u.y)) await moveUnit(u, pathTo(reach, move.n.x, move.n.y));
  if (!u.gone && u.shield && !u.moved) await useSelf(u, 'shieldwall');
}
function distanceField(u, foes) {
  const B = Battle.B, d = new Map(), q = [];
  for (const f of foes) for (const [dx, dy] of DIRS) { const x = f.x + dx, y = f.y + dy; if (passable(x, y)) { d.set(x + ',' + y, 0); q.push([x, y, 0]); } }
  while (q.length) {
    q.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = q.shift();
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= B.w || ny >= B.h) continue;
      const tc = tileCost(u, nx, ny); if (tc > 50) continue;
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
  if (B.busy || B.over || B.phase !== 'P') return;
  B.busy = true;
  blog('Sound the retreat!');
  for (const u of live('P')) {
    for (const o of adjFoes(u)) { if (!u.gone && !o.gone && !isRanged(o)) await attack(o, u, 'strike', { free: true }); }
  }
  B.busy = false;
  endBattle(false, true);
}

function endBattle(victory, retreated) {
  const B = Battle.B;
  if (B.over) return;
  B.over = true; B.busy = false;
  const p = B.party;
  // any still-standing leader on a losing player side "won"
  for (const u of B.units) if (u.leader && !u.gone && !victory) B.rivals.push({ id: u.rivalId, fate: 'won' });
  const res = {
    partyId: p.id, partyName: partyLabel(p), partyKind: p.kind, faction: p.faction, victory, retreated: !!retreated,
    kills: B.lost.E, terrain: B.terrain, siegeOf: null, rivals: B.rivals, round: B.round,
    units: B.units.filter(u => u.team === 'P').map(u => ({ ref: u.ref, hp: Math.max(0, u.hp), downed: !!u.downed, xp: u.xp, kills: u.kills, leftBehind: !victory && !!u.downed })),
    slain: B.units.filter(u => u.team === 'E' && u.dead), allyName: B.allyName, place: regionName(p), siege: B.siege,
  };
  BattleUI.showEnd(victory, retreated, () => { BattleUI.close(); B.resolve(res); });
}
