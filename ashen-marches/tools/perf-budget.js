#!/usr/bin/env node
/* Frame-time budgets on an emulated low-end phone (6x slower CPU, software WebGL in headless
   Chromium, so the numbers are pessimistic). Serve the ashen-marches folder, then run:
     node tools/perf-budget.js [http://localhost:8765/index.html]
   Each row measures the map for a few seconds, then a burning-village battle, using the in-game
   frame-time HUD. Exits with code 1 if a budgeted mode is over its median-frame budget. */
const { chromium, devices } = require('playwright');
const url = process.argv[2] || 'http://localhost:8765/index.html';
const RUNS = [
  { label: '2D', three: false, perf: true, budget: { map: 34, battle: 40 } },
  { label: '3D performance mode (phone default)', three: true, perf: true, budget: { map: 50, battle: 50 } },
  { label: '3D full quality', three: true, perf: false, budget: null },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let over = 0;
  for (const R of RUNS) {
    const ctx = await b.newContext(devices['iPhone 13']); const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await p.goto(url); await p.evaluate(([t, pf]) => { localStorage.clear(); localStorage.setItem('ashen-prefs', JSON.stringify({ three: t, perf: pf, music: false, sound: false })); localStorage.setItem('ashen-tips', '{"keys":1,"camp":1,"battle9":1}'); }, [R.three, R.perf]);
    await p.reload(); await p.waitForTimeout(1500);
    await p.click('#inNew'); await p.waitForTimeout(2500);
    await p.evaluate(() => { UI.closeAll(); G.guided = false; FrameHud.start(); FrameHud.samples = []; G.running = true; });
    await p.waitForTimeout(12000);
    const map = await p.evaluate(() => FrameHud.stats());
    await p.evaluate(() => { G.running = false; const q = addParty({ kind: 'raiders', faction: 'bandits', x: G.player.x + 4, y: G.player.y, strength: 6 }); Game.fight(q, true, { terrain: 'village', noAmbush: true }); });
    await p.waitForTimeout(3000); await p.evaluate(() => { FrameHud.samples = []; });
    await p.waitForTimeout(10000);
    // a very slow scene can finish no frame in the window: wait longer rather than report 0 ms
    for (let k = 0; k < 4 && !(await p.evaluate(() => FrameHud.samples.length)); k++) await p.waitForTimeout(5000);
    const bt = await p.evaluate(() => FrameHud.samples.length ? FrameHud.stats() : { med: NaN, p95: NaN });
    const verdict = k => !R.budget ? '' : (k === 'map' ? map : bt).med <= R.budget[k] + 0.5 ? ` ✓ (budget ${R.budget[k]} ms)` : (over++, ` ✗ OVER budget ${R.budget[k]} ms`);
    console.log(`${R.label}: map median ${map.med.toFixed(1)} ms, 95% ${map.p95.toFixed(1)} ms${verdict('map')} · battle median ${bt.med.toFixed(1)} ms, 95% ${bt.p95.toFixed(1)} ms${verdict('battle')}`);
    await ctx.close();
  }
  await b.close();
  console.log(over ? `${over} budget(s) exceeded` : 'all frame budgets met');
  process.exit(over ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(2); });
