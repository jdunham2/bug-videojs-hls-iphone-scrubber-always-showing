#!/usr/bin/env node
/* Mod validator for Ashen Marches content packs.
   Usage:
     node tools/validate-mod.js                 checks every mod listed in content/mods.json
     node tools/validate-mod.js my-mod.json ... checks the given files
   It runs the game's own validateMod() (the same check the game uses when it loads a mod), then
   stricter checks the game does not make: references between parts, effect keys, stage fields and
   numbers in range. Exit code 0 when every mod passes, 1 when any has an error. Warnings never fail. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), js = f => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8');

// Load the game's data tables and validateMod in a sandbox (no browser needed).
const ctx = { console, Math, JSON, Date, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
vm.createContext(ctx);
vm.runInContext(['util', 'data', 'events'].map(js).join('\n') + '\nfunction addLog() {}\n' + js('tools') + '\n;this.API = { TROOPS, FACTIONS, ITEMS, EVENTS, validateMod };', ctx);
const { TROOPS, FACTIONS, ITEMS, validateMod } = ctx.API;

const EFFECTS = ['crowns', 'food', 'mood', 'renown', 'xp', 'rep'];
const SCENES = ['dawn', 'night', 'grey', 'storm']; // the backdrops in js/ui.js
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const range = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const pair = v => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number') && v[0] <= v[1];

function check(mod, file) {
  const errors = validateMod(mod).slice(), warnings = [];
  if (!mod || typeof mod !== 'object') return { errors, warnings };
  const own = Object.keys(mod.troops || {});
  const known = new Set(Object.keys(TROOPS).concat(own));
  for (const k of Object.keys(mod)) if (!['name', 'author', 'version', 'description', 'troops', 'factionTroops', 'events', 'quests'].includes(k)) warnings.push(`unknown top-level key "${k}" is ignored`);
  // troops: stat ranges and gear that exists
  for (const [k, t] of Object.entries(mod.troops || {})) {
    if (!/^[a-z][a-z0-9_]*$/.test(k)) errors.push(`troop id "${k}" must be lower case letters, digits and underscores`);
    if (!t) continue;
    for (const s of ['hp', 'melee']) if (t[s] && !pair(t[s])) errors.push(`troop "${k}": ${s} must be [low, high]`);
    if (t.hp && pair(t.hp) && (t.hp[0] < 10 || t.hp[1] > 200)) warnings.push(`troop "${k}": hp ${t.hp.join('-')} is far outside the game's range (about 40-120)`);
    if (t.melee && pair(t.melee) && t.melee[1] > 95) warnings.push(`troop "${k}": melee above 95 almost never misses`);
    for (const slot of ['armor', 'helmet']) for (const a of t[slot] || []) if (a !== 'none' && a != null && !ITEMS[a]) errors.push(`troop "${k}": unknown ${slot} "${a}"`);
    for (const s of t.shield || []) if (s != null && !ITEMS[s]) errors.push(`troop "${k}": unknown shield "${s}"`);
    if (!own.some(o => Object.values(mod.factionTroops || {}).some(l => (l || []).some(e => e[0] === o)))) warnings.push(`troop "${k}" is never added to a faction, so it will not appear`);
  }
  // faction musters must name troops that exist
  for (const [f, list] of Object.entries(mod.factionTroops || {})) for (const e of list || []) {
    if (!Array.isArray(e) || typeof e[0] !== 'string') { errors.push(`factionTroops.${f}: entries look like ["troop_id", weight]`); continue; }
    if (!known.has(e[0])) errors.push(`factionTroops.${f}: unknown troop "${e[0]}"`);
    if (e[1] != null && !range(e[1], 1, 10)) errors.push(`factionTroops.${f}: weight for "${e[0]}" should be 1-10`);
  }
  // events: unique ids, choices with labels, effects the game understands
  const ids = new Set();
  for (const e of mod.events || []) {
    if (ids.has(e.id)) errors.push(`event id "${e.id}" is used twice`); ids.add(e.id);
    if (e.scene && !SCENES.includes(e.scene)) warnings.push(`event "${e.id}": scene "${e.scene}" is not one of ${SCENES.join(', ')}`);
    if (e.season && !SEASONS.includes(e.season)) errors.push(`event "${e.id}": season must be one of ${SEASONS.join(', ')}`);
    if (e.weight != null && !range(e.weight, 0.1, 10)) errors.push(`event "${e.id}": weight should be 0.1-10`);
    for (const [i, c] of (e.choices || []).entries()) {
      if (!c || !c.label) errors.push(`event "${e.id}": choice ${i + 1} needs a label`);
      for (const k of Object.keys((c && c.effects) || {})) if (!EFFECTS.includes(k)) errors.push(`event "${e.id}": choice ${i + 1} has unknown effect "${k}" (known: ${EFFECTS.join(', ')})`);
      for (const f of Object.keys((c && c.effects && c.effects.rep) || {})) if (!FACTIONS[f]) errors.push(`event "${e.id}": choice ${i + 1} changes standing with unknown faction "${f}"`);
    }
  }
  // quests: stage fields, reward items
  for (const q of mod.quests || []) {
    if (ids.has(q.id)) errors.push(`quest id "${q.id}" clashes with another id`); ids.add(q.id);
    for (const [i, s] of (q.stages || []).entries()) {
      if (!s.text) warnings.push(`quest "${q.id}": stage ${i + 1} has no text`);
      if (s.type === 'battle') {
        if (!s.band || !FACTIONS[s.band.faction]) errors.push(`quest "${q.id}": battle stage ${i + 1} needs band.faction (a known faction)`);
        else if (!range(s.band.strength, 1, 30)) errors.push(`quest "${q.id}": battle stage ${i + 1} band.strength should be 1-30`);
      }
    }
    const r = q.reward || {};
    if (r.item && !ITEMS[r.item]) errors.push(`quest "${q.id}": reward item "${r.item}" does not exist`);
    for (const k of Object.keys(r)) if (!['crowns', 'renown', 'item', 'xp'].includes(k)) warnings.push(`quest "${q.id}": reward "${k}" is ignored`);
  }
  return { errors, warnings };
}

function main(argv) {
  let files = argv.slice(2);
  if (!files.length) {
    const list = JSON.parse(fs.readFileSync(path.join(root, 'content', 'mods.json'), 'utf8')).mods || [];
    files = list.map(f => path.join(root, 'content', f));
  }
  let failed = 0;
  for (const f of files) {
    let mod;
    try { mod = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(`✗ ${f}: ${e.code === 'ENOENT' ? 'file not found' : 'not valid JSON (' + e.message + ')'}`); failed++; continue; }
    const { errors, warnings } = check(mod, f);
    console.log(`${errors.length ? '✗' : '✓'} ${path.relative(process.cwd(), f) || f}: ${mod && mod.name || '(no name)'} · ${Object.keys(mod.troops || {}).length} troops, ${(mod.events || []).length} events, ${(mod.quests || []).length} quests`);
    for (const e of errors) console.log(`    error: ${e}`);
    for (const w of warnings) console.log(`    warning: ${w}`);
    if (errors.length) failed++;
  }
  console.log(failed ? `${failed} of ${files.length} mod(s) failed.` : `All ${files.length} mod(s) passed.`);
  return failed ? 1 : 0;
}
if (require.main === module) process.exit(main(process.argv));
module.exports = { check };
