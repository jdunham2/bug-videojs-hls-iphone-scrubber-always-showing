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
  }
  if (!g.over && !g.roster.some(m => m.alive)) return { fatal: 'nobody is left in the company' };
  if (!finite(g.player.x) || !finite(g.player.y)) { g.player.x = g.towns[0].x; g.player.y = g.towns[0].y + 12; fixes.push('company position'); }
  g.stash = g.stash.filter(it => it && ITEMS[it.base]);
  if (g.banner && (typeof g.banner.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(g.banner.color) || !SIGILS[g.banner.sigil])) { g.banner = { color: '#5fc4a6', sigil: 'none' }; fixes.push('banner'); }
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
const SAVE_VERSION = 12;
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
