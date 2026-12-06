'use strict';
/* Phase 11 campaign arcs: a third act after year four (a succession war when a great house's
   ruler dies without an heir), endings coloured by your diplomacy record, a kingmaker ambition,
   and new game plus (one legendary veteran and their gear ride into a new world). */

/* ---------- the succession war ---------- */
const CROWN_WAR_DAY = 961; // the start of year five
const PRETENDER_NAMES = ['Ser Osric the Bastard', 'Lady Wenna of the Marsh', 'Cousin Halvard', 'Brother Tamsin', 'Old Lord Caddock', 'Mirelle the Fair'];
const HEIR_NAMES = ['young Edric', 'the child Ysolde', 'Lady Brannoc', 'Ser Aldwin the Younger', 'the infant Corin', 'Lady Hesper'];
function crownWarDaily() {
  if (!G.crownWar && G.day >= CROWN_WAR_DAY && !G.crownWarDone && U.chance(0.25)) startCrownWar();
  const C = G.crownWar; if (!C || !C.active) return;
  const F = G.factions[C.f];
  // the pretender's backer scores by taking the house's towns; the loyalists by holding out
  C.score.pretender = Math.max(C.score.pretender, (F.lostTowns || 0) - C.lost0 + C.playerP);
  C.score.loyal = Math.max(C.score.loyal, C.playerL);
  if (F.dead || G.factions[C.backer].dead) { endCrownWar(F.dead ? 'pretender' : 'loyal'); return; }
  if (C.score.pretender >= 3) endCrownWar('pretender');
  else if (G.day >= C.until) endCrownWar(C.score.pretender >= 1 + C.score.loyal ? 'pretender' : 'loyal');
}
function startCrownWar(force) {
  const live = MAJOR.filter(f => !G.factions[f].dead && G.towns.filter(t => t.owner === f).length >= 2);
  if (!live.length) { G.crownWarDone = G.day; return null; }
  const f = force && live.includes(force) ? force : U.pick(live);
  const others = MAJOR.filter(o => o !== f && !G.factions[o].dead);
  if (!others.length) { G.crownWarDone = G.day; return null; }
  const backer = others.slice().sort((a, b) => (G.rel[pairKey(a, f)] || 0) - (G.rel[pairKey(b, f)] || 0))[0];
  const old = leaderOf(f).name;
  G.crownWar = { active: true, f, backer, old, heir: U.pick(HEIR_NAMES), pretender: U.pick(PRETENDER_NAMES), since: G.day, until: G.day + 60, lost0: G.factions[f].lostTowns || 0, score: { loyal: 0, pretender: 0 }, playerP: 0, playerL: 0, side: null };
  setDiplo(f, backer, 'war', `to put ${G.crownWar.pretender} on the throne`);
  addLog(`${old} of ${FACTIONS[f].name} is dead, and the heir is ${G.crownWar.heir}. ${G.crownWar.pretender} claims the throne with the swords of ${FACTIONS[backer].name}. A WAR OF SUCCESSION has begun.`, 'war', true);
  if (!G.alert) G.alert = { type: 'crownwar' };
  return G.crownWar;
}
function crownWarCard() {
  const C = G.crownWar, f = C.f, b = C.backer;
  return { title: 'A war of succession', scene: 'storm', text: () => `${C.old} of ${FACTIONS[f].name} is dead. The loyalists hold for ${C.heir}; ${C.pretender} marches with ${FACTIONS[b].name} behind them. Both sides send riders to ${G.company}: whoever you back may remember it for the rest of the reign.`,
    choices: [
      { label: `Back the heir, ${C.heir}`, ok: () => { C.side = 'loyal'; changeRep(f, 15); changeRep(b, -15); return `You ride for the loyalists. Beat ${FACTIONS[b].short} troops in the field to help the heir hold on.`; } },
      { label: `Back the pretender, ${C.pretender}`, ok: () => { C.side = 'pretender'; changeRep(b, 15); changeRep(f, -15); return `You ride with ${FACTIONS[b].short}. Beat ${FACTIONS[f].short} troops in the field to bring the pretender to the throne.`; } },
      { label: 'Stay out of it', ok: () => { C.side = 'none'; return 'Thrones come and go. Contracts are forever.'; } }] };
}
/* Victories in the field count for the side you are fighting for. */
function crownWarOnBattle(p, victory) {
  const C = G.crownWar; if (!C || !C.active || !victory || !p) return;
  if (p.faction === C.f) C.playerP++;
  if (p.faction === C.backer) C.playerL++;
}
function endCrownWar(winner) {
  const C = G.crownWar; C.active = false; C.winner = winner; C.ended = G.day; G.crownWarDone = G.day;
  const f = C.f, b = C.backer;
  if (winner === 'pretender') {
    G.leaders[f] = { name: C.pretender, trait: 'ambitious', since: G.day };
    if (!G.factions[f].dead && !G.factions[b].dead) setDiplo(f, b, 'alliance');
    for (const t of G.towns) if (t.owner === f) t.loyalty = Math.max(10, (t.loyalty ?? 60) - 15);
    addLog(`${C.pretender} is crowned at the head of ${FACTIONS[f].name}, and binds the house to ${FACTIONS[b].name} in alliance. The loyalists hang their heads.`, 'war', true);
    if (typeof Cine !== 'undefined') Cine.queue('crown', G.towns.find(t => t.owner === f && t.kind === 'city') || G.towns.find(t => t.owner === f), `${C.pretender} is crowned`);
  } else {
    G.leaders[f] = { name: C.heir.replace(/^(young |the child |the infant )/, ''), trait: 'cautious', since: G.day };
    if (!G.factions[f].dead && !G.factions[b].dead) setDiplo(f, b, 'peace');
    addLog(`The loyalists of ${FACTIONS[f].name} hold. ${C.heir} is crowned and ${C.pretender} flees into exile. ${FACTIONS[b].name} sues for peace.`, 'war', true);
    if (typeof Cine !== 'undefined') Cine.queue('crown', G.towns.find(t => t.owner === f && t.kind === 'city') || G.towns.find(t => t.owner === f), `${C.heir} is crowned`);
    if (typeof makeRegency === 'function') makeRegency(f, 'the heir is still a child');
  }
  if (C.side === winner) {
    G.kingmaker = (G.kingmaker || 0) + 1;
    const ally = winner === 'pretender' ? b : f; changeRep(ally, 25); changeRep(f, 10);
    if (typeof changeTrust === 'function') { changeTrust(f, 15); remember(f, `Backed the winning side in the war of succession`, true); }
    gainRenown(40, 'backing the winner of a war of succession');
    addLog(`${G.company} backed the winner. In ${FACTIONS[f].name}'s halls they call you kingmaker.`, 'company', true);
  } else if (C.side && C.side !== 'none') {
    changeRep(f, -20);
    if (typeof remember === 'function') remember(f, 'Backed the losing side in the war of succession');
  }
}
function crownWarBox() {
  const C = G.crownWar; if (!C) return G.day >= CROWN_WAR_DAY - 30 && !G.crownWarDone ? '<div class="warnbox sm">Rumours say an old ruler of the Marches is gravely ill.</div>' : '';
  if (C.active) return `<div class="warnbox"><b>War of succession in ${FACTIONS[C.f].name}</b> · ${U.esc(C.heir)} (loyalists) against ${U.esc(C.pretender)} (backed by ${FACTIONS[C.backer].short}). Day ${G.day - C.since + 1} of 60. Pretender ${C.score.pretender} of 3 · loyalists ${C.score.loyal}. ${C.side && C.side !== 'none' ? `You back the ${C.side === 'loyal' ? 'heir' : 'pretender'}.` : 'You have not taken a side.'}</div>`;
  return `<div class="okbox sm">${FACTIONS[C.f].name}'s war of succession ended on day ${C.ended}: ${C.winner === 'pretender' ? C.pretender : C.heir} rules.${C.side === C.winner ? ' You backed the winner.' : ''}</div>`;
}

/* ---------- legacy: endings coloured by your word ---------- */
function diplomacyRecord() {
  const T = G.treaties || [];
  const kept = Object.values(G.memory || {}).flat().filter(m => /kept your word/.test(m.text)).length;
  const broken = T.filter(t => t.broken).length;
  const trust = MAJOR.filter(f => !G.factions[f].dead).map(f => typeof trustOf === 'function' ? trustOf(f) : 50);
  const avg = trust.length ? Math.round(U.sum(trust) / trust.length) : 50;
  return { kept, broken, avg, trades: T.filter(t => t.type === 'trade').length, signed: T.length, kingmaker: G.kingmaker || 0 };
}
function legacyTitle(r) {
  r = r || diplomacyRecord();
  if (r.broken >= 2 && r.avg < 40) return { k: 'oathbreaker', name: 'Oathbreaker', line: `History remembers ${G.company} as the company whose word was worth nothing: ${r.broken} treaties torn up, and no court in the Marches would sign with them twice.` };
  if (r.kingmaker) return { k: 'kingmaker', name: 'Kingmaker', line: `They set a ruler on a throne, and for a generation every claimant in the Marches sent gifts to ${G.company} first.` };
  if (r.kept >= 3 && r.avg >= 65) return { k: 'peacemaker', name: 'Peacemaker', line: `${G.company} kept its word ${r.kept} times when breaking it would have paid. The houses still swear treaties "on the Ashen word".` };
  if (r.trades >= 2) return { k: 'merchant', name: 'Merchant princes', line: `Their trade pacts outlived every war: in the end ${G.company} was richer in ledgers than in swords.` };
  if (!r.signed) return { k: 'lonewolf', name: 'Lone wolves', line: `They signed nothing and trusted no one, and the houses learned to leave them alone.` };
  return { k: 'sellswords', name: 'Honest sellswords', line: `They made treaties and mostly kept them, which in the Marches is a kind of greatness.` };
}

/* ---------- new game plus ---------- */
const NGP_KEY = 'ashen-ngplus';
function storeLegendForNewGame(m) {
  if (!m) return false;
  const gear = {}; for (const s of ['weapon', 'armor', 'helmet', 'shield']) if (m[s]) gear[s] = { base: m[s].base, q: m[s].q, unique: m[s].unique };
  const rec = { name: m.name, bg: m.bg, level: m.level, traits: m.traits.slice(), perks: m.perks.slice(), looks: m.looks, base: m.base, gear, from: G.company, history: m.history.slice(-4), day: G.day };
  try { localStorage.setItem(NGP_KEY, JSON.stringify(rec)); return true; } catch (e) { return false; }
}
function storedLegend() { try { const r = JSON.parse(localStorage.getItem(NGP_KEY) || 'null'); return r && r.name && BACKGROUNDS[r.bg] ? r : null; } catch (e) { return null; } }
function clearStoredLegend() { try { localStorage.removeItem(NGP_KEY); } catch (e) { /* ignore */ } }
/* Called right after a new world is made: the legend joins, capped at level 6, with their gear. */
function applyNewGamePlus(rec) {
  if (!rec) return null;
  const m = makeMerc(rec.bg, Math.min(6, rec.level));
  m.name = rec.name; m.looks = rec.looks || m.looks; m.traits = rec.traits.filter(t => TRAITS[t]); m.perks = rec.perks.filter(p => PERKS[p]);
  if (rec.base) m.base = Object.assign({}, rec.base);
  for (const s in rec.gear) { const g = rec.gear[s]; if (!ITEMS[g.base]) continue; const it = makeItem(g.base); if (g.q != null) it.q = g.q; if (g.unique) it.unique = g.unique; m[s] = it; }
  m.history = [`Served ${rec.from} until day ${rec.day}`].concat(rec.history || []);
  m.legend = true; m.joined = G.day; m.hp = mstat(m, 'mhp');
  G.roster.push(m); G.ngplus = rec.name;
  addLog(`${m.name}, a legend of ${rec.from}, rides with ${G.company} into a new age.`, 'company', true);
  return m;
}
function ngPlusPicker(c, back) {
  const vets = alive().filter(m => m.level >= 3).sort((a, b) => b.level - a.level);
  c.innerHTML = `<h2>Carry a legend forward</h2><p class="dim sm">Choose one veteran to ride into your next campaign with their traits, perks and gear (capped at level 6). Start a new company from the main menu to bring them.</p>
    <div class="acts">${vets.map(m => `<button class="btn tiny" data-ngp="${m.id}">${U.esc(m.name)} · L${m.level} ${BACKGROUNDS[m.bg].name}</button>`).join('') || '<span class="dim">Nobody of level 3 or higher.</span>'}</div>
    <div class="row end"><button class="btn" id="ngBack">Back</button></div>`;
  c.querySelectorAll('[data-ngp]').forEach(b => b.onclick = () => { const m = mercById(+b.dataset.ngp); if (storeLegendForNewGame(m)) UI.toast(`${m.name} will join your next company.`, 'company'); back(); });
  e$('ngBack').onclick = back;
}

/* ---------- shareable seeded scenarios ---------- */
const DIFF_CODES = { forgiving: 'F', standard: 'S', ironman: 'I' };
function scenarioCode(seed, diff, layout) { const lc = typeof layoutCode === 'function' ? layoutCode(layout) : ''; return `AM-${(seed >>> 0).toString(36).toUpperCase()}-${DIFF_CODES[diff] || 'S'}${lc ? '-' + lc : ''}`; }
function parseScenario(code) {
  const m = String(code || '').trim().toUpperCase().match(/^AM-([0-9A-Z]{1,8})-([FSI])(?:-([ARMX]))?$/);
  if (!m) return null;
  const diff = Object.keys(DIFF_CODES).find(k => DIFF_CODES[k] === m[2]);
  return { seed: parseInt(m[1], 36) >>> 0, diff, layout: m[3] ? LAYOUT_BY_CODE[m[3]] : 'classic' };
}

function arcsDaily() { crownWarDaily(); }
