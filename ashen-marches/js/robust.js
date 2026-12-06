'use strict';
/* Phase 6 robustness: save-file validation and repair, a rolling backup of every slot, and
   recovery from corrupted saves. validateSave() never throws: it returns what it fixed, or a
   fatal reason when the data is beyond repair. */

const BAK = k => k + '-bak';
const finite = v => typeof v === 'number' && isFinite(v);
function validateSave(g) {
  const fixes = [];
  if (!g || typeof g !== 'object' || Array.isArray(g)) return { fatal: 'not a saved game' };
  if (!Array.isArray(g.towns) || g.towns.length < 5) return { fatal: 'the towns are missing' };
  if (!Array.isArray(g.roster)) return { fatal: 'the company roster is missing' };
  if (!g.player || typeof g.player !== 'object') return { fatal: 'the company\'s position is missing' };
  if (typeof g.company !== 'string' || !g.company) { g.company = 'The Company'; fixes.push('company name'); }
  const num = (o, k, d, what) => { if (!finite(o[k])) { o[k] = d; fixes.push(what || k); } };
  num(g, 'day', 1); num(g, 'hour', 8); num(g, 'crowns', 0); num(g, 'food', 20); num(g, 'renown', 0); if (!finite(g.nextId)) { g.nextId = 1 + Math.max(0, ...g.towns.map(t => t.id || 0), ...(Array.isArray(g.parties) ? g.parties : []).map(p => (p && p.id) || 0), ...g.roster.map(m => (m && m.id) || 0)) + 1000; fixes.push('id counter'); }
  g.day = Math.max(1, Math.floor(g.day)); g.hour = U.clamp(Math.floor(g.hour), 0, 23);
  for (const k of ['parties', 'rivals', 'contracts', 'stash', 'log']) if (!Array.isArray(g[k])) { g[k] = []; fixes.push(k); }
  if (!g.rep || typeof g.rep !== 'object') { g.rep = {}; fixes.push('reputation'); }
  if (!g.diplo || typeof g.diplo !== 'object') { g.diplo = {}; fixes.push('diplomacy'); }
  if (!g.rel || typeof g.rel !== 'object') { g.rel = {}; fixes.push('relations'); }
  if (!g.cargo || typeof g.cargo !== 'object') { g.cargo = {}; fixes.push('cargo'); }
  for (const k of GOOD_KEYS) if (!finite(g.cargo[k]) || g.cargo[k] < 0) { g.cargo[k] = 0; fixes.push('cargo ' + k); }
  if (!g.stats || typeof g.stats !== 'object') { g.stats = { battles: 0, wins: 0, kills: 0, earned: 0 }; fixes.push('stats'); }
  g.factions = g.factions && typeof g.factions === 'object' ? g.factions : (fixes.push('factions'), {});
  for (const f of Object.keys(FACTIONS)) if (!g.factions[f]) { g.factions[f] = { treasury: 0, warband: null, lostTowns: 0, wonTowns: 0 }; fixes.push('faction ' + f); }
  else if (!finite(g.factions[f].treasury)) { g.factions[f].treasury = 200; fixes.push(f + ' treasury'); }
  // towns
  for (const t of g.towns) {
    if (!t || typeof t !== 'object') return { fatal: 'a town record is broken' };
    if (!FACTIONS[t.owner]) { t.owner = FACTIONS[t.founder] ? t.founder : 'bandits'; fixes.push(`${t.name || 'town'} owner`); }
    if (!TOWN_KINDS[t.kind]) { t.kind = 'farm'; fixes.push(`${t.name || 'town'} kind`); }
    if (!finite(t.x) || !finite(t.y)) return { fatal: 'a town has no position' };
    t.stock = t.stock && typeof t.stock === 'object' ? t.stock : {};
    for (const k of GOOD_KEYS) if (!finite(t.stock[k])) { t.stock[k] = 30; fixes.push(`${t.name} stock`); }
    num(t, 'prosperity', 50, `${t.name} prosperity`); num(t, 'garrison', 5, `${t.name} garrison`);
    for (const k of ['board', 'shop', 'recruits']) if (!Array.isArray(t[k])) { t[k] = []; t[k + 'Day'] = 0; }
    if (t.industry && !Array.isArray(t.industry)) { t.industry = []; fixes.push(`${t.name} industry`); }
    if (Array.isArray(t.industry) && typeof INDUSTRIES !== 'undefined') { const n0 = t.industry.length; t.industry = t.industry.filter(k => INDUSTRIES[k]); if (t.industry.length !== n0) fixes.push(`${t.name} industry`); }
  }
  // parties: drop anything the sim can't run
  const before = g.parties.length;
  g.parties = g.parties.filter(p => p && typeof p === 'object' && finite(p.x) && finite(p.y) && PARTY_KINDS[p.kind] && FACTIONS[p.faction] && finite(p.strength));
  if (g.parties.length !== before) fixes.push(`${before - g.parties.length} broken parties removed`);
  const pids = new Set(g.parties.map(p => p.id));
  for (const t of g.towns) if (t.siege && !pids.has(t.siege.by)) { t.siege = null; fixes.push(`${t.name} siege`); }
  for (const r of g.rivals) if (r && r.partyId && !pids.has(r.partyId)) r.partyId = null;
  // roster
  const rb = g.roster.length;
  g.roster = g.roster.filter(m => m && typeof m === 'object' && typeof m.name === 'string' && BACKGROUNDS[m.bg]);
  if (g.roster.length !== rb) fixes.push(`${rb - g.roster.length} broken mercenaries removed`);
  for (const m of g.roster) {
    num(m, 'hp', 30, `${m.name} health`); num(m, 'xp', 0); num(m, 'level', 1); num(m, 'mood', 50);
    for (const s of ['weapon', 'armor', 'helmet', 'shield']) if (m[s] && !ITEMS[m[s].base]) { m[s] = s === 'weapon' ? { id: g.nextId++, base: 'club' } : null; fixes.push(`${m.name} ${s}`); }
    for (const k of ['traits', 'injuries', 'scars', 'history', 'perks']) if (!Array.isArray(m[k])) { m[k] = []; fixes.push(`${m.name} ${k}`); }
    { const t0 = m.traits.length, p0 = m.perks.length; m.traits = m.traits.filter(t => TRAITS[t]); m.perks = m.perks.filter(p => PERKS[p]); if (m.traits.length !== t0 || m.perks.length !== p0) fixes.push(`${m.name} traits`); }
    m.injuries = m.injuries.filter(i => i && typeof i === 'object');
    if (m.bonds != null && kindOf(m.bonds) !== 'object') { m.bonds = {}; fixes.push(`${m.name} bonds`); }
    if (m.looks == null || kindOf(m.looks) !== 'object') { m.looks = { skin: '#c99a76', hair: '#3a2a1e', beard: false, style: 0 }; fixes.push(`${m.name} looks`); }
  }
  if (!g.over && !g.roster.some(m => m.alive)) return { fatal: 'nobody is left in the company' };
  if (!finite(g.player.x) || !finite(g.player.y)) { g.player.x = g.towns[0].x; g.player.y = g.towns[0].y + 12; fixes.push('company position'); }
  g.stash = g.stash.filter(it => it && ITEMS[it.base]);
  if (g.banner && (typeof g.banner.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(g.banner.color) || !SIGILS[g.banner.sigil])) { g.banner = { color: '#5fc4a6', sigil: 'none' }; fixes.push('banner'); }
  // older formats are upgraded first (the upgrade reads which fields a save has), then checked again
  if (saveVersionOf(g) >= SAVE_VERSION) repairShapes(g, fixes);
  return { fixes };
}
/* Read a slot (or its backup) and validate it. Returns { g, fixes } or { error }. */
function readSaveText(txt) {
  if (!txt) return { error: 'empty' };
  let g; try { g = JSON.parse(txt); } catch (e) { return { error: 'the file is damaged (not valid JSON)' }; }
  if (g && typeof g === 'object' && saveVersionOf(g) > SAVE_VERSION) return { error: `made by a newer version of the game (save format ${saveVersionOf(g)})`, newer: true };
  const v = validateSave(g);
  if (v.fatal) return { error: v.fatal };
  return { g, fixes: v.fixes };
}
/* Write a slot, keeping the previous good save as its backup. */
function writeSlot(key, g) {
  const txt = JSON.stringify(g);
  try {
    const prev = localStorage.getItem(key);
    if (prev && prev !== txt && readSaveText(prev).g) localStorage.setItem(BAK(key), prev);
    localStorage.setItem(key, txt);
    return true;
  } catch (e) { return false; }
}

/* ---------- Phase 9: save-format versions ----------
   Every save carries `sv`. Older saves (no sv, or a lower one) run through each upgrade step in
   order; a save written by a newer build is refused with a clear message instead of crashing. */
const SAVE_VERSION = 13;
const SAVE_UPGRADES = [
  // [version reached, what it adds, step]
  [2, 'renown, wagons and leaders', g => migrate(g)],
  [3, 'the Saltfang Coast', g => migrateV3(g)],
  [4, 'legends, quests and the timeline', g => migrateV4(g)],
  [5, 'notables and endings', g => migrateV5(g)],
  [6, 'backups and banners', g => { g.banner = g.banner || null; g.endings = g.endings || []; }],
  [7, 'camp, spies, seasons and history', g => { g.spies = g.spies || []; g.hist = g.hist || []; }],
  [8, 'kingdom, ships and world events', g => { g.weventsDone = g.weventsDone || []; if (g.ship === undefined) g.ship = null; }],
  [9, 'the northern invasion, legendary sets, vassal houses and story chains', g => {
    g.factions.northmen = g.factions.northmen || { treasury: 0, warband: null, lostTowns: 0, wonTowns: 0 };
    g.talks = g.talks || {}; g.houses = g.houses || [];
  }],
  [10, 'treaties, trust, formations, loadouts and living towns', g => { g.treaties = g.treaties || []; g.trust = g.trust || {}; g.memory = g.memory || {}; g.formations = g.formations || {}; g.loadouts = g.loadouts || {}; }],
  [11, 'succession wars, families, house treaties and the journal', g => { g.children = g.children || []; g.feuds = g.feuds || []; g.journal = g.journal || []; g.atreaties = g.atreaties || []; g.htrust = g.htrust || {}; }],
  [12, 'map layouts, the courts, minor houses and the first-month patron', g => { g.layout = g.layout || 'classic'; g.minors = g.minors || []; g.court = g.court || []; g.lgrudges = g.lgrudges || {}; if (!g.patron) g.patron = { ended: true }; }],
  [13, 'war loans, house weddings, regencies, court agents and the seasons of each land', g => { g.hmarriages = g.hmarriages || []; g.courtSpies = g.courtSpies || {}; g.landState = g.landState || {}; g.cineLog = g.cineLog || []; if (g.keepSite && g.keepSite.bought && g.keepSite.boughtDay == null) g.keepSite.boughtDay = -999; }],
];
function saveVersionOf(g) {
  if (g.sv) return g.sv;
  return g.notables ? 5 : g.v4 ? 4 : g.v3 ? 3 : g.v2 ? 2 : 1;
}
/* Returns { g, from, steps } or { error }. Never throws. */
function upgradeSave(g) {
  const from = saveVersionOf(g);
  if (from > SAVE_VERSION) return { error: `this save was made by a newer version of the game (format ${from}; this build reads up to ${SAVE_VERSION})` };
  const steps = [];
  try {
    for (const [v, what, fn] of SAVE_UPGRADES) {
      if (from >= v) continue;
      const prev = G; G = g;
      try { const out = fn(g); if (out && out !== g && out.towns) g = out; } finally { G = prev; }
      steps.push(what);
    }
  } catch (e) { return { error: 'the save could not be upgraded (' + e.message + ')' }; }
  g.sv = SAVE_VERSION;
  return { g, from, steps };
}

/* ---------- Phase 9: seeded, deterministic simulations ----------
   Sim.run swaps Math.random for a seeded generator, builds a fresh world and runs it for a number
   of days in one synchronous pass (nothing renders in between), then hands back a fingerprint.
   The same seed always gives the same world, so tests can compare runs against stored baselines. */
function fnv(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
const Sim = {
  seeded(seed, fn) {
    const orig = Math.random; Math.random = mulberry32(seed >>> 0);
    try { return fn(); } finally { Math.random = orig; }
  },
  fingerprint(g) {
    const owners = {}; for (const t of g.towns) owners[t.owner] = (owners[t.owner] || 0) + 1;
    const towns = g.towns.map(t => [t.owner, Math.round(t.garrison), Math.round(t.prosperity), ...GOOD_KEYS.map(k => Math.round(t.stock[k]))].join(',')).join(';');
    const facs = MAJOR.map(f => Math.round(g.factions[f].treasury / 10)).join(',');
    const parties = g.parties.map(p => `${p.kind}:${p.faction}:${Math.round(p.x)}:${Math.round(p.y)}`).join(';');
    return { day: g.day, owners, parties: g.parties.length, treasuries: facs, hash: fnv(towns + '|' + facs + '|' + parties + '|' + JSON.stringify(g.diplo)) };
  },
  run(seed, days, opts) {
    opts = opts || {};
    const prevG = G;
    try {
      return this.seeded(seed, () => {
        newGame('Seeded Company');
        G.crisisType = opts.crisis || 'none'; G.food = 1e6; G.crowns = 1e6; G.running = false;
        for (let d = 0; d < days; d++) for (let h = 0; h < 24; h++) { tickHour(); if (G.alert && G.alert.type !== 'ending') G.alert = null; }
        return this.fingerprint(G);
      });
    } finally { G = prevG; if (G) { initTerrain(); buildRoadPaths(); } }
  },
};

/* ---------- phase 13: shape repair ----------
   The fuzz tests fed the loader saves with random fields deleted or replaced, and found the daily
   tick crashing on fields of the wrong type (roads, price history, faction records, grudges...).
   Every field whose type no longer matches a freshly made world is put back to that world's value. */
const kindOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
let SAVE_SHAPE = null;
function saveShape() {
  if (SAVE_SHAPE) return SAVE_SHAPE;
  const prevG = G;
  try {
    Sim.seeded(424242, () => {
      newGame('Shape'); G.crisisType = 'none'; G.food = 1e6;
      // a world that has run for a while, so the fields made along the way are in the template too
      const al = G.alert; for (let h = 0; h < 24 * 40; h++) { tickHour(); G.alert = null; } G.alert = al;
      const pick = o => { const r = {}; for (const [k, v] of Object.entries(o || {})) r[k] = { kind: kindOf(v), value: JSON.parse(JSON.stringify(v ?? null)) }; return r; };
      SAVE_SHAPE = { top: pick(G), town: pick(G.towns[1]), faction: pick(G.factions.valcrest), player: pick(G.player), leader: pick(G.leaders.valcrest) };
    });
  } finally { G = prevG; if (G) { initTerrain(); buildRoadPaths(); } }
  return SAVE_SHAPE;
}
function repairShapes(g, fixes) {
  const S = saveShape();
  const fix = (o, shape, what, skip) => {
    for (const [k, sh] of Object.entries(shape)) {
      if (skip && skip.includes(k)) continue;
      const v = o[k], kv = kindOf(v);
      if (v === undefined || sh.kind === 'null') continue;
      if (v === null && sh.kind !== 'array') continue; // null is a fair "none" for anything but a list
      if (kv === sh.kind) {
        // one level down: records the world keeps per house or per kind (each must still be a record)
        if (sh.kind === 'object' && what === '') for (const [ik, iv] of Object.entries(sh.value)) {
          if (!iv || typeof iv !== 'object' || Array.isArray(iv)) continue;
          if (kindOf(v[ik]) !== 'object') { v[ik] = JSON.parse(JSON.stringify(iv)); fixes.push(`${k} ${ik}`); continue; }
          // and two levels down, each field of such a record keeps its kind (a house's faith map, its timers)
          for (const [fk, fv] of Object.entries(iv)) { const have = v[ik][fk]; if (have === undefined && fv && typeof fv === 'object') { v[ik][fk] = Array.isArray(fv) ? [] : {}; continue; } if (have !== undefined && have !== null && fv !== null && kindOf(have) !== kindOf(fv)) { v[ik][fk] = JSON.parse(JSON.stringify(fv)); fixes.push(`${k} ${ik} ${fk}`); } }
        }
        continue;
      }
      if (sh.kind === 'object' || sh.kind === 'array' || kv === 'object' || kv === 'array' || (sh.kind === 'number' && !finite(v))) { o[k] = JSON.parse(JSON.stringify(sh.value)); fixes.push(`${what}${k}`); }
    }
  };
  fix(g, S.top, '', ['towns', 'roster', 'parties', 'player', 'factions', 'leaders', 'seed', 'company']);
  // the core tables are always there: put back any that went missing, empty
  for (const k of ['rel', 'diplo', 'warSince', 'rumor', 'prices', 'leaders']) if (g[k] == null) { g[k] = {}; fixes.push(k); }
  for (const k of ['fallen', 'legends', 'quests', 'endings', 'stakes', 'notables', 'children', 'feuds', 'journal', 'minors', 'court', 'hmarriages', 'atreaties', 'treaties']) if (g[k] == null) g[k] = []; // lists made as they are needed: absent is normal
  if (g.rumor && (kindOf(g.rumor.fame) !== 'object' || kindOf(g.rumor.infamy) !== 'object')) { g.rumor = { fame: {}, infamy: {} }; fixes.push('rumor'); }
  if (kindOf(g.weather) !== 'object') { g.weather = { t: 'clear', until: (g.day || 1) + 2 }; fixes.push('weather'); }
  g.towns.forEach((t, i) => { if (t.id !== i) { t.id = i; fixes.push(`town ${i} id`); } if (typeof t.name !== 'string' || !t.name) { t.name = 'Town ' + (i + 1); fixes.push(`town ${i} name`); } });
  for (const t of g.towns) fix(t, S.town, `${t.name || 'town'} `, ['name', 'x', 'y', 'owner', 'kind', 'id', 'founder']);
  fix(g.player, S.player, 'company ');
  for (const f of Object.keys(g.factions)) { if (kindOf(g.factions[f]) !== 'object') { g.factions[f] = { treasury: 200, warband: null, lostTowns: 0, wonTowns: 0 }; fixes.push('faction ' + f); } else fix(g.factions[f], S.faction, f + ' '); }
  g.leaders = kindOf(g.leaders) === 'object' ? g.leaders : {};
  for (const f of MAJOR) { const L = g.leaders[f]; if (kindOf(L) !== 'object' || typeof L.name !== 'string') { const prevG = G; G = g; try { g.leaders[f] = newLeader(f); } finally { G = prevG; } fixes.push(f + ' leader'); } }
  // records of records: every entry must be an object, every number a number
  for (const k of ['lgrudges', 'courtSpies', 'prices', 'tribute', 'trust', 'htrust', 'memory', 'pdiplo', 'formations', 'loadouts']) {
    const o = g[k]; if (o == null) continue;
    if (kindOf(o) !== 'object') { delete g[k]; fixes.push(k); continue; }
    for (const [id, v] of Object.entries(o)) {
      const want = ['trust', 'htrust', 'tribute'].includes(k) ? 'number' : k === 'pdiplo' ? 'string' : k === 'memory' ? 'array' : 'object';
      if (want === 'number' ? !finite(v) : kindOf(v) !== want) { delete o[id]; fixes.push(`${k} ${id}`); }
      else if (k === 'prices') for (const [gk, a] of Object.entries(v)) if (!Array.isArray(a) || !a.every(finite)) delete v[gk];
    }
  }
  // roads: pairs of real towns, or drawn again from the towns
  const n = g.towns.length;
  if (!Array.isArray(g.roads) || !g.roads.every(r => Array.isArray(r) && r.length === 2 && r.every(i => Number.isInteger(i) && i >= 0 && i < n))) {
    const prevG = G; G = g; try { g.roads = buildRoads(); } finally { G = prevG; } fixes.push('roads');
  }
  if (kindOf(g.timeline) !== 'object' || !Array.isArray(g.timeline.snaps) || !Array.isArray(g.timeline.events)) { g.timeline = { snaps: [], events: [] }; fixes.push('timeline'); }
  // lists of records drop entries that are not records
  for (const k of ['contracts', 'rivals', 'legends', 'quests', 'fallen', 'children', 'feuds', 'minors', 'court', 'hmarriages', 'journal', 'atreaties', 'treaties', 'spies', 'notables', 'houses', 'cineLog']) {
    if (!Array.isArray(g[k])) continue;
    const b = g[k].length; g[k] = g[k].filter(x => x && typeof x === 'object' && !Array.isArray(x)); if (g[k].length !== b) fixes.push(k);
  }
  g.contracts = g.contracts.filter(c => !c.townId && c.townId !== 0 || g.towns[c.townId]);
  for (const f of Object.keys(g.factions)) { const C = g.factions[f].campaign; if (C != null && (kindOf(C) !== 'object' || !Array.isArray(C.targets) || !Array.isArray(C.taken))) { delete g.factions[f].campaign; fixes.push(f + ' campaign'); } }
  for (const k of ['endings', 'weventsDone', 'stakes', 'quests', 'legends']) if (g[k] != null && !Array.isArray(g[k])) { g[k] = []; fixes.push(k); }
  g.rivals = g.rivals.filter(r => r && typeof r === 'object' && typeof r.name === 'string' && finite(r.level));
  for (const r of g.rivals) { if (r.faction && !FACTIONS[r.faction]) r.faction = null; r.level = U.clamp(Math.round(r.level), 1, 9); }
  g.parties = g.parties.filter(p => p.kind !== 'ship' || (Array.isArray(p.path) && p.path.every(w => w && finite(w.x) && finite(w.y))));
  for (const f of MAJOR) { const L = g.leaders[f]; if (L.foe && !FACTIONS[L.foe]) L.foe = null; if (L.covets != null && !g.towns[L.covets]) L.covets = null; if (L.ambition && typeof L.ambition !== 'string') L.ambition = null; }
  for (const m of g.roster) if (m.looks) for (const k of ['skin', 'hair']) if (typeof m.looks[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(m.looks[k])) { m.looks[k] = k === 'skin' ? '#c99a76' : '#3a2a1e'; fixes.push(`${m.name} looks`); }
  for (const p of g.parties) { if (p.name != null && typeof p.name !== 'string') delete p.name; if ((p.vassal || p.hired) && typeof p.name !== 'string') p.name = p.vassal ? "A lord's vassals" : 'A hired company (Compact coin)'; if (p.target != null && kindOf(p.target) !== 'object') p.target = null; }
  if (g.ruins != null) { if (!Array.isArray(g.ruins)) g.ruins = []; g.ruins = g.ruins.filter(r => r && finite(r.x) && finite(r.y)); }
  if (g.keepSite != null && (kindOf(g.keepSite) !== 'object' || !finite(g.keepSite.x) || !finite(g.keepSite.y))) { g.keepSite = { x: 690, y: 320, bought: !!(g.keepSite && g.keepSite.bought) }; fixes.push('keep site'); }
  { const n0 = g.log.length; g.log = g.log.filter(l => l && typeof l === 'object' && typeof l.t === 'string'); for (const l of g.log) { if (typeof l.k !== 'string') l.k = 'company'; if (!finite(l.d)) l.d = g.day; } if (g.log.length !== n0) fixes.push('log'); }
  if (Array.isArray(g.cineLog)) g.cineLog = g.cineLog.filter(c => typeof c.title === 'string');
  if (Array.isArray(g.journal)) g.journal = g.journal.filter(e => typeof e.text === 'string' && finite(e.from) && finite(e.to));
  if (Array.isArray(g.atreaties)) g.atreaties = g.atreaties.filter(t => g.factions[t.a] && g.factions[t.b]);
  if (Array.isArray(g.minors)) g.minors = g.minors.filter(m => Number.isInteger(m.townId) && g.towns[m.townId] && typeof m.loyalty === 'number' && isFinite(m.loyalty));
}

