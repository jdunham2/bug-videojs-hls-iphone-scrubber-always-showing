#!/usr/bin/env node
/* Regenerate tests-baseline.json after an intended change to the simulation.
   Usage: serve the ashen-marches folder (for example `python3 -m http.server 8765`), then
     node tools/update-baseline.js [http://localhost:8765/tests.html]
   It opens the test bench in headless Chromium (needs the `playwright` package), records the
   fingerprints of the seeded worlds and the play-through bot, and writes the new baseline. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:8765/tests.html';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(url);
  const json = await p.evaluate(() => window.makeBaseline());
  const out = path.join(__dirname, '..', 'tests-baseline.json');
  const old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : null;
  fs.writeFileSync(out, json + '\n');
  const now = JSON.parse(json);
  for (const sd of Object.keys(now.runs)) console.log(`seed ${sd}: ${old && old.runs[sd] ? old.runs[sd].hash : 'none'} -> ${now.runs[sd].hash}`);
  console.log(`bot seed ${now.bot.seed}: ${old && old.bot ? old.bot.botHash : 'none'} -> ${now.bot.botHash} (day ${now.bot.day}, ${now.bot.roster} mercenaries)`);
  console.log('wrote ' + out);
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
