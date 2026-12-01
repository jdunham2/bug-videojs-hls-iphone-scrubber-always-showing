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
