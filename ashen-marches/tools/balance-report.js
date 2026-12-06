#!/usr/bin/env node
/* Balance report: runs the seeded play-through bot on many seeds in Node (no browser) and writes
   reports/balance-report.json with survival, money, renown, fights and failure days, split by map
   layout and crisis, plus a few full-campaign runs.
   Usage: node tools/balance-report.js [runs=50] [days=300] [campaigns=6]
   The same seeds always give the same report, so two reports can be compared after a change. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const RUNS = +(process.argv[2] || 50), DAYS = +(process.argv[3] || 300), CAMPAIGNS = +(process.argv[4] || 6);
const files = fs.readFileSync(path.join(__dirname, 'node-files.txt'), 'utf8').trim().split(/\s+/);
const ctx = { console, Math, JSON, Date, localStorage: { getItem() { return null; }, setItem() {}, removeItem() {} } };
vm.createContext(ctx);
vm.runInContext(files.map(f => fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8')).join('\n') + '\n;this.API = { Bot, LAYOUTS, AMBITIONS };', ctx);
const { Bot } = ctx.API;

const LAYS = ['classic', 'archipelago', 'river', 'mountain'], CRISES = ['none', 'plague', 'horde'];
const runs = [], t0 = Date.now();
for (let i = 0; i < RUNS; i++) {
  const seed = 1000 + i, layout = LAYS[i % LAYS.length], crisis = CRISES[Math.floor(i / LAYS.length) % CRISES.length];
  const s = Date.now(), r = Bot.run(seed, DAYS, { layout, crisis });
  const ok = r.day >= DAYS && r.roster > 0;
  runs.push({ seed, layout, crisis, survived: ok, day: Math.min(r.day, DAYS), crowns: r.crowns, roster: r.roster, renown: r.renown, wins: r.wins, battles: r.battles, paid: r.bot.paid, taken: r.bot.taken, hired: r.bot.hired, dismissed: r.bot.dismissed || 0, fled: r.bot.fled, deliveries: r.bot.deliveries || 0, ms: Date.now() - s });
  process.stderr.write(`\rrun ${i + 1}/${RUNS}`);
}
const campaigns = [];
for (let i = 0; i < CAMPAIGNS; i++) {
  const r = Bot.campaign(2000 + i, 1500);
  campaigns.push({ seed: r.seed, ending: r.ending, day: r.day, alive: r.alive, peakRoster: r.peakRoster, peakCrowns: r.peakCrowns, renown: r.renown, crisis: r.crisis, crisisWins: r.crisisWins, keep: r.bot.keep || null, banner: r.bot.banner || null });
  process.stderr.write(`\rcampaign ${i + 1}/${CAMPAIGNS}   `);
}
process.stderr.write('\n');
const pct = (a, b) => b ? Math.round(a / b * 100) : 0, med = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const group = key => Object.fromEntries([...new Set(runs.map(r => r[key]))].map(k => { const g = runs.filter(r => r[key] === k); return [k, { runs: g.length, survived: g.filter(r => r.survived).length, medianCrowns: med(g.filter(r => r.survived).map(r => r.crowns)) }]; }));
const ok = runs.filter(r => r.survived);
const report = {
  generated: new Date().toISOString().slice(0, 10), runs: RUNS, days: DAYS, seconds: Math.round((Date.now() - t0) / 1000),
  summary: {
    survived: ok.length, survivalPct: pct(ok.length, RUNS),
    medianCrowns: med(ok.map(r => r.crowns)), medianRenown: med(ok.map(r => r.renown)),
    winRate: pct(runs.reduce((a, r) => a + r.wins, 0), runs.reduce((a, r) => a + r.battles, 0)),
    bountiesPaidPct: pct(runs.reduce((a, r) => a + r.paid, 0), runs.reduce((a, r) => a + r.taken, 0)),
    failureDays: runs.filter(r => !r.survived).map(r => r.day).sort((a, b) => a - b),
    campaignEndings: campaigns.filter(c => c.ending).length, campaigns: CAMPAIGNS,
  },
  byLayout: group('layout'), byCrisis: group('crisis'), runsList: runs, campaigns,
};
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
fs.writeFileSync(path.join(root, 'reports', 'balance-report.json'), JSON.stringify(report, null, 1));
// the trend: one line per phase (or per labelled run), so a change can be compared with the last
const histFile = path.join(root, 'reports', 'balance-history.json'), label = process.env.PHASE || 'latest';
let hist = []; try { hist = JSON.parse(fs.readFileSync(histFile, 'utf8')); } catch (e) { hist = []; }
hist = hist.filter(h => h.label !== label).concat({ label, date: report.generated, runs: RUNS, days: DAYS, survivalPct: report.summary.survivalPct, medianCrowns: report.summary.medianCrowns, winRate: report.summary.winRate, campaignEndings: report.summary.campaignEndings, campaigns: CAMPAIGNS });
fs.writeFileSync(histFile, JSON.stringify(hist, null, 1));
for (const h of hist) console.log(`  trend ${h.label}: ${h.survivalPct}% survived, median ${h.medianCrowns} crowns, endings ${h.campaignEndings}/${h.campaigns}`);
console.log(`${ok.length}/${RUNS} survived ${DAYS} days (${report.summary.survivalPct}%) · median crowns ${report.summary.medianCrowns} · battles won ${report.summary.winRate}% · campaign endings ${report.summary.campaignEndings}/${CAMPAIGNS} · ${report.seconds}s`);
for (const [k, v] of Object.entries(report.byLayout)) console.log(`  ${k}: ${v.survived}/${v.runs}, median crowns ${v.medianCrowns}`);
for (const [k, v] of Object.entries(report.byCrisis)) console.log(`  crisis ${k}: ${v.survived}/${v.runs}`);
