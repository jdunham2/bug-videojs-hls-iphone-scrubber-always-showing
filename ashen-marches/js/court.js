'use strict';
/* Phase 12 living factions: house leaders with personal ambitions and grudges against named
   mercenaries, court intrigue (assassinations, scandals, defections) driven by the trust between the
   houses, and minor houses, the AI's bannermen and your own vassals, who can rebel or change sides. */

/* ---------- personal ambitions ---------- */
const LEADER_AMBITIONS = {
  conquest: { name: 'Conquest', desc: 'covets a rival town and will make war to take it' },
  wealth: { name: 'Wealth', desc: 'wants a full treasury: trade pacts and peace' },
  glory: { name: 'Glory', desc: 'wants famous victories, and pays well for war contracts' },
  revenge: { name: 'Revenge', desc: 'wants the house that wronged them brought low' },
};
function leaderAmbition(f) {
  const L = G.leaders && G.leaders[f]; if (!L) return null;
  if (!L.ambition) {
    const foes = MAJOR.filter(e => e !== f && G.towns.some(t => t.owner === e));
    const keys = Object.keys(LEADER_AMBITIONS).filter(k => k !== 'revenge' || foes.some(e => (G.rel[pairKey(f, e)] || 0) < -30));
    L.ambition = U.pick(keys);
    if (L.ambition === 'conquest') {
      const mine = G.towns.filter(t => t.owner === f);
      const near = G.towns.filter(t => MAJOR.includes(t.owner) && t.owner !== f && t.kind !== 'keep').sort((a, b) => Math.min(...mine.map(m => U.dist(m, a)), 1e9) - Math.min(...mine.map(m => U.dist(m, b)), 1e9))[0];
      if (near) L.covets = near.id; else L.ambition = 'wealth';
    }
    if (L.ambition === 'revenge') L.foe = foes.sort((a, b) => (G.rel[pairKey(f, a)] || 0) - (G.rel[pairKey(f, b)] || 0))[0];
  }
  return L.ambition;
}
function ambitionText(f) {
  const a = leaderAmbition(f), L = G.leaders[f]; if (!a) return '';
  if (a === 'conquest') { const t = townById(L.covets); return `covets ${t ? t.name : 'land'}`; }
  if (a === 'revenge') return `wants revenge on ${L.foe ? FACTIONS[L.foe].short : 'their enemies'}`;
  return LEADER_AMBITIONS[a].desc;
}
/* Wrapped war-target choice: ambitious leaders go after what they want. */
if (typeof pickWarTarget === 'function') {
  const _pickWarTarget2 = pickWarTarget;
  pickWarTarget = function (f, from) {
    const L = G.leaders && G.leaders[f], F = G.factions && G.factions[f];
    // a campaign already under way keeps its course; otherwise ambition picks the first town of a new one
    if (L && F && !F.campaign && typeof planCampaign === 'function') {
      let want = null;
      if (leaderAmbition(f) === 'conquest') { const t = townById(L.covets); if (t && t.owner !== f && hostile(f, t.owner) && !t.siege && U.chance(0.6)) want = t; }
      if (!want && L.ambition === 'revenge' && L.foe && diplo(f, L.foe) === 'war' && U.chance(0.5)) want = G.towns.filter(x => x.owner === L.foe && !x.siege).sort((a, b) => a.garrison - b.garrison)[0] || null;
      if (want) { planCampaign(f, want); return want; }
    }
    return _pickWarTarget2.apply(this, arguments);
  };
}
function leaderAmbitionsDaily() {
  for (const f of MAJOR) {
    const L = G.leaders[f]; if (!L || !G.towns.some(t => t.owner === f)) continue;
    const a = leaderAmbition(f);
    if (a === 'conquest') {
      const t = townById(L.covets);
      if (t && t.owner === f) { addLog(`${L.name} of ${FACTIONS[f].short} has the town they coveted: ${t.name}. The court looks for a new prize.`, 'war', true); L.ambition = null; L.done = (L.done || 0) + 1; }
      else if (!t || t.owner === 'player' && !hostile(f, 'player')) L.ambition = null;
      else if (G.day % 15 === 0 && diplo(f, t.owner) !== 'war' && !aiNapSafe(f, t.owner)) G.rel[pairKey(f, t.owner)] = (G.rel[pairKey(f, t.owner)] || 0) - 4; // the covetous lord sours relations
    }
    if (a === 'wealth' && G.factions[f] && MAJOR.every(e => e === f || diplo(f, e) !== 'war')) G.factions[f].treasury = (G.factions[f].treasury || 0) + 3;
    if (a === 'revenge' && L.foe && !G.towns.some(t => t.owner === L.foe)) { addLog(`${L.name} has seen ${FACTIONS[L.foe].name} broken. Their revenge is complete.`, 'war'); L.ambition = null; }
  }
}
const aiNapSafe = (a, b) => typeof aiNap === 'function' && MAJOR.includes(b) && aiNap(a, b);
/* A glory-hungry lord pays more for war contracts. */
function ambitionPay(c) { const L = G.leaders && G.leaders[c.issuer]; return L && L.ambition === 'glory' && c.type === 'war' ? 1.2 : 1; }

/* ---------- grudges against named mercenaries ---------- */
const lgrudges = () => (G.lgrudges = G.lgrudges || {});
function courtOnBattle(p, res) {
  if (!p || !MAJOR.includes(p.faction) || !res.victory || p.faction === 'player') return;
  const f = p.faction, L = G.leaders[f]; if (!L) return;
  if (p.hunt) { // the hunters failed
    const g = lgrudges()[f]; if (g) { g.failed = (g.failed || 0) + 1; if (g.failed >= 2) { addLog(`${L.name} calls off the hunt for ${g.name}. Two bands of hunters have not come back.`, 'war', true); delete lgrudges()[f]; } }
    return;
  }
  const top = (res.units || []).filter(u => u.ref && u.kills > 0).sort((a, b) => b.kills - a.kills)[0];
  const m = top && mercById(top.ref); if (!m || !m.alive) return;
  const g = lgrudges()[f];
  if (g && g.mercId !== m.id) { if (U.chance(0.3)) Object.assign(g, { mercId: m.id, name: m.name, n: 1, since: G.day }); return; }
  if (!g) lgrudges()[f] = { mercId: m.id, name: m.name, lord: L.name, n: 1, since: G.day, failed: 0 };
  else g.n++;
  const G2 = lgrudges()[f];
  if (G2.n === 2) { addHistory(m, `Earned the hatred of ${L.name}`); addLog(`${L.name} of ${FACTIONS[f].short} has learned the name of ${m.name}, who keeps cutting down their soldiers. A price is set on ${m.name.split(' ')[0]}'s head.`, 'war', true); }
}
function huntersDaily() {
  for (const f in lgrudges()) {
    const g = G.lgrudges[f], m = mercById(g.mercId);
    if (!m || !m.alive) { if (G.leaders[f]) addLog(`${G.leaders[f].name} hears that ${g.name} is gone, and drinks to it.`, 'war'); delete G.lgrudges[f]; continue; }
    if (g.n < 2 || G.parties.some(p => p.hunt && p.faction === f) || G.day - (g.lastHunt || 0) < 25 || !G.towns.some(t => t.owner === f)) continue;
    const home = nearestTown(G.player, t => t.owner === f); if (!home || U.dist(home, G.player) > 700) continue;
    const q = PARTY_KINDS.patrol.q * FACTIONS[f].quality, str = U.clamp(Math.round(playerPower() * 0.95 / q), 4, 18);
    addParty({ kind: 'patrol', faction: f, x: home.x, y: home.y, strength: str, home: home.id, hunt: m.id, name: `${G.leaders[f].name}'s hunters` });
    g.lastHunt = G.day;
    addLog(`Hunters ride out of ${home.name} with ${g.name}'s description and ${G.leaders[f].name}'s gold.`, 'war', true);
  }
}
/* Hunters ride straight for the company, and give up after three weeks. */
function hunterAI(p) {
  const m = mercById(p.hunt);
  if (!m || !m.alive || G.day - (p.born || (p.born = G.day)) > 21) { removeParty(p); return true; }
  if (hourAbs() < (p.ignoreUntil || 0)) return false;
  p.chasing = true; stepToward(p, G.player.x, G.player.y, p.speed * 1.05);
  return true;
}

/* ---------- court intrigue ---------- */
function courtEvent(f, kind, text) {
  G.court = G.court || [];
  G.court.push({ day: G.day, f, kind, text }); if (G.court.length > 30) G.court.shift();
  addLog(text, 'war', kind !== 'scandal');
}
function intrigueDaily() {
  for (const f of MAJOR) {
    const L = G.leaders[f], F = G.factions[f]; if (!L || !G.towns.some(t => t.owner === f) || F.dead) continue;
    const enemies = MAJOR.filter(e => e !== f && diplo(f, e) === 'war' && G.towns.some(t => t.owner === e));
    // assassination: a house at war with someone who has no trust left for it
    const killer = enemies.find(e => htrust(e, f) < 20 && (G.leaders[e] || {}).trait === 'treacherous') || enemies.find(e => htrust(e, f) < 10);
    if (killer && G.day - (L.since || 0) > 120 && U.chance(0.004)) {
      const dead = L.name; G.leaders[f] = newLeader(f);
      changeHTrust(f, killer, -30); G.rel[pairKey(f, killer)] = (G.rel[pairKey(f, killer)] || 0) - 25;
      courtEvent(f, 'assassination', `${dead} of ${FACTIONS[f].name} is found dead in their chamber: poison, whispered to be ${FACTIONS[killer].short} work. ${G.leaders[f].name} (${LEADER_TRAITS[G.leaders[f].trait].name}) takes the seat.`);
      for (const k in lgrudges()) if (k === f) delete G.lgrudges[k];
      continue;
    }
    // scandal: treacherous or greedy courts leak
    if (U.chance(L.trait === 'treacherous' ? 0.004 : 0.0015)) {
      const what = U.pick(['a secret letter to an enemy court comes', 'the cooked treasury books come', 'a hidden marriage comes', 'a bribed judge comes']);
      F.treasury = Math.max(0, (F.treasury || 0) - 80);
      for (const t of G.towns) if (t.owner === f) t.loyalty = Math.max(0, (t.loyalty ?? 60) - 8);
      for (const e of MAJOR) if (e !== f) changeHTrust(f, e, -6);
      for (const mh of minors()) if (mh.liege === f) mh.loyalty -= 10;
      courtEvent(f, 'scandal', `Scandal at the ${FACTIONS[f].short} court: ${what} to light. Towns grumble and ${L.name}'s bannermen whisper.`);
    }
    // defection: an unhappy town opens its gates to the enemy it trusts more than its own lord
    if (enemies.length && U.chance(0.006)) {
      const t = G.towns.filter(x => x.owner === f && !x.siege && x.kind !== 'keep' && (x.loyalty ?? 60) < 30 && !x.house)[0];
      const to = t && enemies.slice().sort((a, b) => htrust(b, f) - htrust(a, f) || U.dist(nearestTown(t, x => x.owner === a) || t, t) - U.dist(nearestTown(t, x => x.owner === b) || t, t))[0];
      if (t && to && nearestTown(t, x => x.owner === to && x !== t) && U.dist(nearestTown(t, x => x.owner === to && x !== t), t) < 450) defect(t, to, `${t.name}'s burghers, sick of ${L.name}, open the gates to ${FACTIONS[to].name}.`);
    }
  }
}
function defect(t, to, text) {
  const old = t.owner;
  t.owner = to; t.siege = null; t.loyalty = 45; t.board = []; t.boardDay = G.day + 1; t.garrison = Math.max(3, t.garrison);
  if (G.factions[old]) G.factions[old].lostTowns++; if (G.factions[to]) G.factions[to].wonTowns++;
  courtEvent(old, 'defection', text);
  if (typeof Cine !== 'undefined') Cine.queue('fall', t, `${t.name} changes sides`);
}

/* ---------- minor houses ---------- */
const MINOR_NAMES = ['Ashby', 'Brandt', 'Corwen', 'Dalloway', 'Esk', 'Fennick', 'Garrow', 'Holt', 'Ilsley', 'Jory', 'Kell', 'Lorne', 'Marsh', 'Norrey', 'Orme', 'Pell', 'Rook', 'Stane', 'Tarrant', 'Vey', 'Wyle'];
const minors = () => (G.minors = G.minors || []);
function seedMinors() {
  if (G.minorsSeeded) return; G.minorsSeeded = true;
  const used = new Set();
  for (const f of MAJOR) {
    const towns = G.towns.filter(t => t.owner === f && t.kind !== 'city' && t.kind !== 'keep').slice(0, 2);
    for (const t of towns) {
      const n = U.pick(MINOR_NAMES.filter(x => !used.has(x))) || 'Grey'; used.add(n);
      minors().push({ id: nid(), name: 'House ' + n, townId: t.id, liege: f, loyalty: U.ri(55, 80), since: G.day });
    }
  }
}
function minorsDaily() {
  seedMinors();
  for (const mh of minors().slice()) {
    const t = townById(mh.townId); if (!t) continue;
    if (t.owner !== mh.liege) { // the seat fell: the house bends the knee to the new lord
      mh.liege = t.owner; mh.loyalty = 35;
      if (t.owner === 'player') addLog(`${mh.name} of ${t.name} bends the knee to ${G.company}. They will need watching.`, 'company', true);
      continue;
    }
    const L = G.leaders[mh.liege];
    let drift = 0.05;
    if (MAJOR.includes(mh.liege)) {
      const F = G.factions[mh.liege];
      if (L && L.trait === 'treacherous') drift -= 0.08;
      if (L && L.trait === 'honourable') drift += 0.06;
      if ((F.lostTowns || 0) > (F.wonTowns || 0) + 1) drift -= 0.1;
      if ((t.loyalty ?? 60) < 35) drift -= 0.1;
    } else if (mh.liege === 'player') {
      if ((t.loyalty ?? 60) < 35) drift -= 0.15;
      if (G.unpaid) drift -= 0.2;
      if (G.day - (mh.feasted || -99) < 30) drift += 0.15;
    }
    mh.loyalty = U.clamp(mh.loyalty + drift, 0, 100);
    if (mh.loyalty < 35 && !mh.warned && mh.liege === 'player') { mh.warned = true; addLog(`${mh.name} at ${t.name} is restless. Feast them, or they may go over to an enemy.`, 'company', true); }
    if (mh.loyalty < 18 && !t.siege) minorRebels(mh, t);
  }
}
/* A disloyal minor house goes over to its liege's strongest enemy. */
function minorRebels(mh, t) {
  const old = t.owner;
  const foes = MAJOR.filter(e => e !== old && hostile(e, old) && G.towns.some(x => x.owner === e)).sort((a, b) => G.towns.filter(x => x.owner === b).length - G.towns.filter(x => x.owner === a).length);
  const to = foes[0];
  if (!to) { mh.loyalty = 30; return; }
  defect(t, to, `${mh.name} rebels against ${old === 'player' ? G.company : FACTIONS[old].name} and declares ${t.name} for ${FACTIONS[to].name}!`);
  mh.liege = to; mh.loyalty = 60; mh.warned = false; mh.turned = (mh.turned || 0) + 1;
  if (old === 'player' && t.house) { addLog(`${t.house.name} is broken with the rebellion.`, 'company'); t.house = null; }
}
/* Vassals founded from your veterans are minor houses too. */
function syncVassals() {
  for (const t of G.towns) if (t.house && t.owner === 'player' && !minors().some(mh => mh.townId === t.id)) minors().push({ id: nid(), name: t.house.name, townId: t.id, liege: 'player', loyalty: 85, since: G.day, vassal: true });
}
const FEAST_COST = 150;
function feastMinor(id) {
  const mh = minors().find(x => x.id === id); if (!mh || mh.liege !== 'player' || G.crowns < FEAST_COST) return false;
  G.crowns -= FEAST_COST; mh.loyalty = Math.min(100, mh.loyalty + 25); mh.feasted = G.day; mh.warned = false;
  addLog(`${G.company} feasts ${mh.name}. Toasts are drunk to the company's banner.`, 'company');
  return true;
}
function minorBox(t) {
  const mh = minors().find(x => x.townId === t.id); if (!mh) return '';
  const cls = mh.loyalty < 35 ? 'neg' : mh.loyalty > 65 ? 'pos' : '';
  return `<div class="pbox sm"><b>${U.esc(mh.name)}</b> · minor house, loyalty <span class="${cls}">${Math.round(mh.loyalty)}</span>${mh.liege === 'player' ? ` <button class="btn sm" data-feast="${mh.id}" ${G.crowns < FEAST_COST ? 'disabled' : ''}>Feast them (${FEAST_COST} cr)</button>` : ''}</div>`;
}

function courtDaily() {
  syncVassals();
  leaderAmbitionsDaily();
  huntersDaily();
  intrigueDaily();
  minorsDaily();
}
function courtBox() {
  const rows = MAJOR.filter(f => G.leaders[f] && G.towns.some(t => t.owner === f)).map(f => {
    const g = lgrudges()[f];
    return `<div>${U.esc(G.leaders[f].name)} (${FACTIONS[f].short}) ${U.esc(ambitionText(f))}${g && g.n >= 2 ? ` · <span class="neg">wants ${U.esc(g.name)} dead</span>` : ''}</div>`;
  });
  const ev = (G.court || []).slice(-3).reverse().map(e => `<div class="dim">Day ${e.day}: ${U.esc(e.text)}</div>`);
  const restless = minors().filter(mh => mh.loyalty < 35).map(mh => `${U.esc(mh.name)} (${townById(mh.townId).name})`);
  return `<div class="pbox sm"><b>The courts</b>${rows.join('')}${restless.length ? `<div class="neg">Restless bannermen: ${restless.join(', ')}</div>` : ''}${ev.join('')}</div>`;
}
