#!/usr/bin/env node
/* Long soak: one world simulated for many days in Node (no browser), checking every 500 days that
   the save still validates, how big it has grown, how fast days run and how much memory is held.
   Usage: node tools/soak.js [days=3000] [seed=1] [layout=classic]
   Exits with code 1 if a save fails validation, the simulation throws, or the save passes 400 KB. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const DAYS = +(process.argv[2] || 3000), SEED = +(process.argv[3] || 1), LAYOUT = process.argv[4] || 'classic';
const files = fs.readFileSync(path.join(__dirname, 'node-files.txt'), 'utf8').trim().split(/\s+/);
const ctx = { console, Math, JSON, Date, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
vm.createContext(ctx);
vm.runInContext(files.map(f => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8')).join('\n') + '\n;this.API = { get G() { return G; }, newGame, tickHour, validateSave, MAJOR, Sim, W };', ctx);
const A = ctx.API;
let failed = 0;
A.Sim.seeded(SEED, () => {
  A.W.nextLayout = LAYOUT; A.newGame('Soak Company'); A.W.nextLayout = null;
  const G = A.G; G.food = 1e7; G.crowns = 1e7;
  let t0 = Date.now();
  for (let d = 1; d <= DAYS; d++) {
    try { for (let h = 0; h < 24; h++) { A.tickHour(); if (A.G.alert && A.G.alert.type !== 'ending') A.G.alert = null; } }
    catch (e) { console.log(`day ${A.G.day}: the simulation threw: ${e.stack.split('\n').slice(0, 3).join(' | ')}`); failed++; break; }
    A.G.food = 1e7;
    if (d % 500 === 0 || d === DAYS) {
      const json = JSON.stringify(A.G), kb = Math.round(json.length / 1024), v = A.validateSave(JSON.parse(json));
      const towns = A.MAJOR.map(f => f.slice(0, 2) + A.G.towns.filter(t => t.owner === f).length).join(' ');
      const ms = ((Date.now() - t0) / 500).toFixed(1); t0 = Date.now();
      const heap = Math.round(process.memoryUsage().heapUsed / 1048576);
      console.log(`day ${String(A.G.day).padStart(4)}: ${towns} · save ${kb} KB · ${ms} ms/day · heap ${heap} MB · timeline ${A.G.timeline.events.length} · validate ${v.fatal || (v.fixes.length ? v.fixes.join(',') : 'clean')}`);
      if (v.fatal) failed++;
      if (kb > 400) { console.log('  the save is over 400 KB'); failed++; }
    }
  }
});
console.log(failed ? `SOAK FAILED (${failed})` : `soak passed: ${DAYS} days, seed ${SEED}, ${LAYOUT}`);
process.exit(failed ? 1 : 0);
