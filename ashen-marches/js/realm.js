'use strict';
/* Phase 4: ruling your own towns, castellans, diplomacy once your banner flies,
   marriages, hired companies, siege alerts and rebellions. Loaded after world-east.js. */

const myTowns = () => G.towns.filter(t => t.owner === 'player' && t.kind !== 'keep');
function ensureRealm(t) { if (!t.tax) t.tax = 'normal'; if (!t.builds) t.builds = { walls: false, market: false, temple: false }; return t; }
const castellanOf = t => t.castellan ? mercById(t.castellan) : null;

/* Weekly taxes from one town, after tax level, market and castellan. */
function townTaxes(t) {
  ensureRealm(t);
  if (t.siege || t.plague) return 0;
  let v = t.prosperity * 1.4 * TAX_LEVELS[t.tax].mult * (t.builds.market ? 1.25 : 1) * policyTaxMult(t) * (hasCouncil('steward') ? 1.15 : 1);
  const c = castellanOf(t);
  if (c && c.traits.includes('greedy')) v *= 1.2;
  if (typeof tradeTaxBonus === 'function') v *= tradeTaxBonus(t);
  if (typeof reeveTaxMult === 'function') v *= reeveTaxMult(t);
  return Math.round(v);
}
function realmTaxes() { return U.sum(myTowns(), townTaxes); }

/* Daily loyalty drift; low loyalty and a thin garrison breed revolt. */
function townLoyaltyDrift(t) {
  ensureRealm(t);
  let d = TAX_LEVELS[t.tax].loyalty + (t.prosperity > 50 ? 0.3 : -0.2) + (t.builds.temple ? 0.5 : 0) + policyLoyalty(t);
  const c = castellanOf(t);
  if (c) {
    if (c.traits.includes('loyal') || c.traits.includes('pious')) d += 0.4;
    if (c.traits.includes('greedy')) d -= 0.3;
    if (c.traits.includes('bloodthirsty')) d -= 0.4;
    d += 0.05 * c.level;
  } else d -= 0.2;
  return d;
}
function realmDaily() {
  for (const t of myTowns()) {
    ensureRealm(t);
    t.loyalty = U.clamp((t.loyalty ?? 40) + townLoyaltyDrift(t), 0, 100);
    if (t.builds.market) t.prosperity = Math.min(100, t.prosperity + 0.2);
    const c = castellanOf(t);
    if (c && !c.alive) t.castellan = null;
    const cap = 8 + (t.builds.walls ? 8 : 0) + (c && c.traits.includes('brave') ? 2 : 0);
    if (!t.siege && t.garrison < cap && G.day % 2 === 0) t.garrison++;
    const iron = c && c.traits.includes('bloodthirsty');
    if (t.loyalty < 20 && t.garrison < 6 && !iron && U.chance(0.05)) {
      const to = MAJOR.includes(t.founder) && !G.factions[t.founder].dead ? t.founder : 'bandits';
      if (c) { c.reserve = false; c.castellan = null; addLog(`${c.name} barely escaped ${t.name} with their life.`, 'company'); }
      t.castellan = null;
      if (to === 'bandits') { t.owner = t.founder !== 'player' ? t.founder : 'guild'; }
      else t.owner = to;
      t.garrison = U.ri(4, 7); t.loyalty = 70;
      addLog(`${t.name} has risen against ${G.company}! The mob opened the gates to ${FACTIONS[t.owner].name}.`, 'war', true);
      G.alert = { type: 'revolt', townId: t.id };
    }
  }
  // tribute, both ways, each payday is handled in companyDaily via realmPayday
}
function realmPayday() {
  let net = realmTaxes(), lines = [];
  if (net) lines.push(`taxes ${net}`);
  for (const f in G.tribute || {}) {
    const v = G.tribute[f];
    if (!v || G.factions[f].dead) { delete G.tribute[f]; continue; }
    if (v > 0) { if (G.factions[f].treasury >= v) { G.factions[f].treasury -= v; net += v; lines.push(`${FACTIONS[f].short} tribute +${v}`); } else { delete G.tribute[f]; addLog(`${FACTIONS[f].name} can no longer pay its tribute.`, 'war', true); } }
    else { net += v; G.factions[f].treasury -= v; lines.push(`tribute to ${FACTIONS[f].short} ${v}`); }
  }
  if (net) { G.crowns = Math.max(0, G.crowns + net); if (net > 0) G.stats.earned += net; addLog(`Realm accounts: ${lines.join(', ')} (net ${net >= 0 ? '+' : ''}${net}).`, 'trade'); }
}

function setCastellan(t, m) {
  const old = castellanOf(t);
  if (old) { old.castellan = null; old.reserve = false; }
  t.castellan = m ? m.id : null;
  if (m) {
    for (const o of G.towns) if (o !== t && o.castellan === m.id) o.castellan = null;
    m.castellan = t.id; m.reserve = true;
    addHistory(m, `Castellan of ${t.name}`);
    addLog(`${m.name} now holds ${t.name} as castellan.`, 'company');
  }
}
function buildTownWork(t, k) {
  ensureRealm(t);
  const b = TOWN_BUILDS[k];
  if (t.builds[k] || G.crowns < b.cost) return false;
  G.crowns -= b.cost; t.builds[k] = true;
  addLog(`${t.name}: the ${b.name.toLowerCase()} is finished.`, 'company');
  gainRenown(6, 'improving your towns');
  return true;
}

/* ---------- diplomacy for an independent company ---------- */
function initPlayerDiplomacy() {
  G.pdiplo = G.pdiplo || {};
  for (const f of MAJOR) if (!G.pdiplo[f]) G.pdiplo[f] = (G.rep[f] || 0) <= -40 ? 'war' : 'peace';
  G.tribute = G.tribute || {};
}
const pstate = f => (G.pdiplo && G.pdiplo[f]) || ((G.rep[f] || 0) <= -40 ? 'war' : 'peace');
function setPState(f, st, why) {
  G.pdiplo[f] = st;
  if (st === 'war') { G.rep[f] = Math.min(G.rep[f], -45); delete G.tribute[f]; }
  if (st !== 'war' && G.rep[f] <= -40) G.rep[f] = -35;
  if (st === 'alliance') G.rep[f] = Math.max(G.rep[f], 25);
  const words = { war: `${FACTIONS[f].name} is now at war with ${G.company}`, peace: `${G.company} and ${FACTIONS[f].name} have agreed a truce`, alliance: `${G.company} and ${FACTIONS[f].name} are now allies` };
  addLog(words[st] + (why ? ` ${why}` : '') + '.', 'war', true);
}
function powerOf(f) {
  return U.sum(G.towns.filter(t => t.owner === f), t => t.garrison + 4) + U.sum(G.parties.filter(p => p.faction === f && (p.kind === 'warband' || p.kind === 'patrol')), p => p.strength) + G.factions[f].treasury / 60;
}
function myPower() { return U.sum(myTowns(), t => t.garrison + 4) + alive().length * 3 + (G.renown || 0) / 25; }
/* How willing a faction is to accept a proposal, with the reasons shown to the player. */
function proposalOdds(f, kind) {
  const L = leaderOf(f).trait, ratio = myPower() / Math.max(5, powerOf(f));
  const busy = MAJOR.some(o => o !== f && diplo(f, o) === 'war') || (G.crisis && G.crisis.active);
  let s = (G.rep[f] || 0) / 2 + (ratio - 1) * 30 + (busy ? 15 : 0);
  if (kind === 'truce') s += 25 + (L === 'honourable' ? 10 : 0) + (L === 'ambitious' ? -15 : 0);
  if (kind === 'alliance') s += -20 + (L === 'cautious' ? 5 : 0) + (MAJOR.some(o => o !== f && diplo(f, o) === 'war' && pstate(o) === 'war') ? 25 : 0);
  if (kind === 'tribute') s += -30 + (ratio - 1) * 40;
  if (L === 'treacherous') s += U.ri(-10, 10);
  return U.clamp(Math.round(50 + s), 3, 95);
}
function propose(f, kind) {
  const p = proposalOdds(f, kind), ok = U.ri(1, 100) <= p;
  G.lastProposal = G.lastProposal || {};
  G.lastProposal[f] = G.day;
  if (!ok) { changeRep(f, -3); addLog(`${leaderOf(f).name} rejected your ${kind === 'tribute' ? 'demand for tribute' : 'offer of ' + kind}.`, 'war', true); return false; }
  if (kind === 'truce') setPState(f, 'peace');
  if (kind === 'alliance') setPState(f, 'alliance');
  if (kind === 'tribute') { const amt = Math.round(40 + myPower() * 2); G.tribute[f] = amt; addLog(`${FACTIONS[f].name} agrees to pay ${amt} crowns a week to be left alone.`, 'war', true); }
  return true;
}
function payTribute(f) {
  const amt = Math.round(30 + powerOf(f));
  G.tribute[f] = -amt; changeRep(f, 25);
  if (pstate(f) === 'war') setPState(f, 'peace', `for ${amt} crowns a week`);
  return amt;
}
function declareOn(f) { if (typeof breakTreaties === 'function') breakTreaties(f, 'you declared war'); setPState(f, 'war'); changeRep(f, -20); }
const canPropose = f => !G.lastProposal || !G.lastProposal[f] || G.day - G.lastProposal[f] >= 5;

/* A noble-born mercenary can marry into a faction: a lasting alliance and a dowry. */
function marriageCandidate() { return alive().find(m => m.bg === 'noble' && !m.married && !m.castellan); }
function canMarry(f) { return G.indep && marriageCandidate() && (G.rep[f] || 0) >= 25 && pstate(f) !== 'war' && !G.towns.every(t => t.owner !== f); }
function arrangeMarriage(f) {
  const m = marriageCandidate(); if (!m) return null;
  m.married = f; addHistory(m, `Wed into ${FACTIONS[f].name}`);
  changeMood(m, 20); G.crowns += 400; G.rep[f] = Math.max(G.rep[f], 60);
  setPState(f, 'alliance', `sealed by the marriage of ${m.name}`);
  for (const o of alive()) if (o !== m) changeMood(o, 5);
  gainRenown(25, 'a noble marriage');
  return m;
}

/* AI factions react to an independent company. */
function realmDiplomacy() {
  if (!G.indep) return;
  initPlayerDiplomacy();
  for (const f of MAJOR) {
    if (G.factions[f].dead) continue;
    const st = pstate(f), L = leaderOf(f).trait;
    const napOn = typeof hasTreaty === 'function' && hasTreaty(f, 'nap'), distrust = typeof trustOf === 'function' && trustOf(f) < 25 ? 1.5 : 1;
    if (st === 'peace' && !napOn && G.rep[f] < -45 && U.chance((L === 'ambitious' ? 0.3 : 0.12) * distrust)) setPState(f, 'war', `on the orders of ${leaderOf(f).name}`);
    if (st === 'alliance') {
      if (G.rep[f] < 0 || (L === 'treacherous' && U.chance(0.04) && !alive().some(m => m.married === f))) setPState(f, 'war', L === 'treacherous' ? 'in a sudden betrayal' : '');
      // allies who share an enemy with you join your wars
      for (const o of MAJOR) if (o !== f && pstate(o) === 'war' && diplo(f, o) === 'peace' && U.chance(0.08)) setDiplo(f, o, 'war', 'to honour its alliance with ' + G.company);
    }
    if (st === 'war' && G.factions[f].lostTowns > 0 && powerOf(f) < myPower() && U.chance(0.06) && !G.alert) G.alert = { type: 'offer', f };
  }
}

/* ---------- hired companies ---------- */
const canHireCompany = t => (t.kind === 'city' || t.kind === 'fort' || t.kind === 'port') && t.owner !== 'player';
const companyCost = () => 260 + renownTier() * 60;
function hireCompany() {
  const cost = companyCost();
  if (G.crowns < cost) return null;
  G.crowns -= cost;
  G.hired = { name: U.pick(MERC_COMPANIES), until: G.day + 10, n: 3 };
  addLog(`${G.hired.name} will ride with you for 10 days. Three of their lances join your battles.`, 'company', true);
  return G.hired;
}

/* ---------- siege alerts ---------- */
function noteSiege(t, p) { if (t.owner === 'player') G.alert = { type: 'siege', townId: t.id, partyId: p.id }; }
