'use strict';
/* Phase 9 late game: a second crisis after year two (the Skarn Reavers cross the northern sea in
   longships and land on the coast), legendary items that come in sets, veterans who found minor
   houses as your vassals, and AI houses that use the newer systems: war fleets that sail and raid,
   councils with real effects, and counter-intelligence against your agents. */

/* ---------- the northern invasion ---------- */
const INVASION_DAY = 480; // the start of year three
const FLEET_SPEED = 13;   // per hour at sea
const JARL_NAMES = ['Skarde Ironbrow', 'Hrolf Saltbeard', 'Ingvild the Grey', 'Eirik Wavebreaker'];
function northSeaPoint() {
  for (let i = 0; i < 60; i++) { const p = { x: U.ri(1860, 1890), y: U.ri(30, 260) }; if (isSea(p.x, p.y)) return p; }
  return { x: 1885, y: 120 };
}
function landingTargets(f) {
  return coastalTowns().filter(t => t.kind !== 'keep' && hostile(t.owner, f) && !t.siege);
}
/* Launch a fleet: a party that sails a sea path and only becomes a land army once it lands. */
function launchFleet(o) {
  const p = addParty(Object.assign({ kind: 'warband', state: 'move', fleet: true, path: o.path, wi: 1 }, o));
  p.x = o.path[0].x; p.y = o.path[0].y;
  return p;
}
const INVASION_WAVES = 6;
function invasionDaily() {
  if (G.day === INVASION_DAY - 12) addLog('Fishermen on the eastern shore speak of sails on the northern horizon: dragon-prowed longships, dozens of them.', 'rumor', true);
  if (!G.invasion && G.day >= INVASION_DAY) startInvasion();
  const I = G.invasion;
  if (!I || !I.active) return;
  const parties = G.parties.filter(p => p.faction === 'northmen'), towns = G.towns.filter(t => t.owner === 'northmen');
  if (I.waves < INVASION_WAVES && G.day >= I.nextWave && !I.broken) invasionWave(false);
  // after the second wave the jarl lands and fortifies a beachhead
  if (I.waves >= 2 && !I.beachheadId && !I.beachheadDown) buildBeachhead();
  const bh = I.beachheadId && partyById(I.beachheadId);
  if (I.beachheadId && !bh && !I.beachheadDown) beachheadDestroyed(false);
  if (bh) {
    if (G.day % 10 === 0 && bh.strength < 24) bh.strength += 2;
    // the great houses may storm it themselves, once it has stood a while
    if (G.day - (I.bhSince || G.day) > 45 && U.chance(0.015)) {
      const f = MAJOR.filter(x => !G.factions[x].dead && G.factions[x].treasury > 600 && !northTruce(x)).sort((a, b) => powerOf(b) - powerOf(a))[0];
      if (f) { G.factions[f].treasury -= 400; if (powerOf(f) * U.rf(0.5, 1.2) > bh.strength * 2) { addLog(`${FACTIONS[f].name} storms the Reaver beachhead and burns the jarl's longship!`, 'war', true); removeParty(bh); beachheadDestroyed(false); return; } addLog(`${FACTIONS[f].name} threw its men at the Reaver beachhead and was beaten back.`, 'war', true); }
    }
    if (G.day >= (I.nextSortie || 0)) { const tg = pickWarTarget('northmen', bh); if (tg) addParty({ kind: 'warband', faction: 'northmen', x: bh.x, y: bh.y, strength: U.ri(12, 18), target: { type: 'town', id: tg.id }, home: null, name: 'Reaver war band' }); I.nextSortie = G.day + U.ri(10, 16); }
  }
  // held towns become raiding bases: they send war bands and burn their neighbours
  for (const t of towns) {
    if (U.chance(0.04) && !G.parties.some(p => p.faction === 'northmen' && !p.fleet && p.home === t.id)) { const tg = pickWarTarget('northmen', t); if (tg) addParty({ kind: 'warband', faction: 'northmen', x: t.x, y: t.y, strength: U.ri(14, 20), target: { type: 'town', id: tg.id }, home: t.id, name: 'Reaver war band' }); }
    if (U.chance(0.06)) reaverRaid(t);
  }
  // houses with coin may buy the Reavers off for a while
  for (const f of MAJOR) if (!G.factions[f].dead && G.factions[f].treasury > 1500 && !(I.paid && I.paid[f] > G.day) && G.towns.some(t => t.owner === f && coastalTowns().includes(t)) && U.chance(0.01)) {
    G.factions[f].treasury -= 700; I.paid = I.paid || {}; I.paid[f] = G.day + 60;
    addLog(`${FACTIONS[f].name} pays the Reavers 700 crowns in silver to leave its lands alone for a season.`, 'war', true);
  }
  if (!I.broken ? (I.waves >= INVASION_WAVES && I.beachheadDown && !parties.length && !towns.length) : (!parties.length && !towns.length)) endInvasion();
}
/* A Reaver-held town raids a neighbour along the roads. */
function reaverRaid(t) {
  const ns = G.roads.filter(([a, b]) => a === t.id || b === t.id).map(([a, b]) => townById(a === t.id ? b : a)).filter(o => o && o.owner !== 'northmen' && hostile(o.owner, 'northmen') && o.raidedUntil <= G.day && o.kind !== 'keep');
  if (!ns.length) return null;
  const o = U.pick(ns);
  o.raidedUntil = G.day + 5; o.prosperity = Math.max(5, o.prosperity - 6);
  for (const g of GOOD_KEYS) o.stock[g] = Math.max(0, o.stock[g] * 0.7);
  G.factions.northmen.treasury = (G.factions.northmen.treasury || 0) + 60;
  addLog(`Reavers out of ${t.name} raided ${o.name}, burning barns and carrying off what they could.`, 'war', o.owner === 'player' || U.dist(o, G.player) < 300);
  return o;
}
/* The jarl's fortified beachhead: a three-stage assault (palisade, camp, longship). */
function buildBeachhead() {
  const I = G.invasion;
  const tg = landingTargets('northmen').sort((a, b) => a.garrison - b.garrison)[0] || coastalTowns()[0];
  const pt = (tg && landingNear(tg)) || { x: tg.x + 25, y: tg.y + 10 };
  const p = addParty({ kind: 'garrison', faction: 'northmen', x: pt.x, y: pt.y, strength: 14, speed: 0, townId: null, name: `${I.jarl}'s beachhead`, beachhead: true, stage: 1, stageMaps: ['siege', 'village', 'deck'], revealed: true });
  I.beachheadId = p.id; I.nextSortie = G.day + 8; I.bhSince = G.day;
  addLog(`${I.jarl} has come ashore near ${tg.name} and thrown up a palisaded beachhead. While it stands, the Reavers will keep coming.`, 'war', true);
  return p;
}
function beachheadDestroyed(byPlayer) {
  const I = G.invasion; I.beachheadDown = G.day; I.broken = true; I.beachheadId = null;
  let fled = 0;
  for (const p of G.parties.slice()) if (p.faction === 'northmen' && (p.fleet || U.chance(0.5))) { removeParty(p); fled++; }
  if (typeof Cine !== 'undefined' && byPlayer) Cine.queue('jarl', G.player, `${I.jarl} is slain`, 'The Reaver beachhead burns');
  addLog(byPlayer ? `${G.company} has stormed the beachhead and ${I.jarl} is dead! ${fled} Reaver bands take to their ships and flee.` : `The Reaver beachhead has fallen. ${fled} Reaver bands flee for their ships.`, 'war', true);
  if (byPlayer) { gainRenown(60, 'storming the jarl\'s beachhead'); for (const m of alive()) addHistory(m, 'Stormed the Reaver beachhead'); }
}
/* Danegeld: pay the jarl to leave the company and its towns alone for 60 days. */
const danegeldCost = () => 600 + 200 * ((G.invasion && G.invasion.waves) || 0);
function northTruce(f) { const I = G.invasion; if (!I || !I.active) return false; if (f === 'player') return (I.truce || 0) > G.day; return !!(I.paid && I.paid[f] > G.day); }
function payDanegeld() {
  const I = G.invasion; if (!I || !I.active || northTruce('player')) return 'There is nobody to pay.';
  const c = danegeldCost(); if (G.crowns < c) return `The jarl wants ${c} crowns.`;
  G.crowns -= c; I.truce = G.day + 60; I.danegeld = (I.danegeld || 0) + c;
  for (const p of G.parties) if (p.faction === 'northmen' && p.chasing) p.chasing = false;
  addLog(`${G.company} pays ${I.jarl} ${c} crowns in silver. The Reavers will leave you and your towns alone until day ${I.truce}.`, 'war', true);
  return null;
}
function startInvasion() {
  G.invasion = { active: true, start: G.day, waves: 0, nextWave: G.day, playerWins: 0, jarl: U.pick(JARL_NAMES) };
  G.factions.northmen = G.factions.northmen || { treasury: 0, warband: null, lostTowns: 0, wonTowns: 0 };
  // the houses close ranks against the invader, though not always
  for (let i = 0; i < MAJOR.length; i++) for (let j = i + 1; j < MAJOR.length; j++) if (diplo(MAJOR[i], MAJOR[j]) === 'war' && U.chance(0.5) && !coalitionLocks(MAJOR[i], MAJOR[j])) setDiplo(MAJOR[i], MAJOR[j], 'peace');
  addLog(`THE SKARN REAVERS have crossed the northern sea! ${G.invasion.jarl} leads a fleet of longships against the Saltfang Coast.`, 'war', true);
  if (!G.alert) G.alert = { type: 'invasion' };
}
function invasionWave(jarl) {
  const I = G.invasion;
  const tg = landingTargets('northmen');
  if (!tg.length) { I.waves = INVASION_WAVES; return; }
  const t = U.pick(tg.sort((a, b) => a.garrison - b.garrison).slice(0, 3));
  const from = northSeaPoint();
  const path = [from, coastPoint(t), { x: t.x, y: t.y }];
  launchFleet({ faction: 'northmen', strength: jarl ? 34 : U.ri(20, 28), target: { type: 'town', id: t.id }, path, name: jarl ? `${I.jarl}'s fleet` : 'Reaver longships', jarl: !!jarl, revealed: true });
  I.waves++; I.nextWave = G.day + U.ri(14, 20);
  addLog(`${jarl ? I.jarl + ' himself' : 'A Reaver fleet'} sails for ${t.name}.`, 'war', true);
}
function endInvasion() {
  const I = G.invasion; I.active = false; I.ended = G.day;
  addLog('The last longship burns on the shingle. The Skarn Reavers are broken, and the Marches will tell of it for a generation.', 'war', true);
  gainRenown(50 + I.playerWins * 20, 'the Reaver invasion');
  if (I.playerWins >= 2) for (const m of alive()) addHistory(m, 'Threw the Reavers back into the sea');
}
/* Hourly: fleets follow their sea path, then land and march as a normal army. */
function fleetsHourly() {
  for (const p of G.parties.slice()) {
    if (!p.fleet) continue;
    const wp = p.path && p.path[p.wi];
    if (!wp) { landFleet(p); continue; }
    const dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy), sp = FLEET_SPEED * weatherSpeed();
    if (d <= sp) { p.x = wp.x; p.y = wp.y; p.wi++; } else { p.x += dx / d * sp; p.y += dy / d * sp; }
    if (p.wi >= p.path.length) landFleet(p);
  }
}
function landFleet(p) {
  p.fleet = false; p.path = null;
  const t = p.target && townById(p.target.id);
  if (p.raid) {
    // a raiding fleet sacks the harbour and sails away
    if (t && hostile(t.owner, p.faction)) {
      const loot = Math.round(40 + t.prosperity * 2);
      t.raidedUntil = G.day + 5; t.prosperity = Math.max(5, t.prosperity - 8); t.garrison = Math.max(1, t.garrison - 2);
      for (const g of GOOD_KEYS) t.stock[g] = Math.max(0, t.stock[g] * 0.7);
      if (G.factions[p.faction]) G.factions[p.faction].treasury += loot;
      addLog(`A ${FACTIONS[p.faction].short} war fleet fell on ${t.name}, burned the docks and carried off ${loot} crowns of plunder.`, 'war', U.dist(t, G.player) < 400 || t.owner === 'player');
    }
    removeParty(p); return;
  }
  if (t) addLog(`${p.name} ${p.faction === 'northmen' ? 'run their keels onto the beach' : 'make landfall'} by ${t.name}.`, 'war', U.dist(t, G.player) < 500 || t.owner === 'player');
}
const fleetLabel = p => p.fleet ? (p.raid ? 'war fleet at sea' : 'longships at sea') : null;

/* ---------- AI houses at sea ---------- */
function aiFleetsDaily() {
  for (const f of MAJOR) {
    const F = G.factions[f];
    if (F.dead || F.treasury < 900 || G.parties.some(p => p.fleet && p.faction === f) || G.day < 40 || !U.chance(0.02)) continue;
    const ports = harbours().filter(t => t.owner === f && !t.siege);
    if (!ports.length) continue;
    const from = U.pick(ports);
    const tg = harbours().filter(t => t !== from && MAJOR.concat(['player', 'northmen']).includes(t.owner) && hostile(t.owner, f) && !t.siege && t.raidedUntil <= G.day);
    if (!tg.length) continue;
    const t = tg.sort((a, b) => U.dist(a, from) - U.dist(b, from))[0];
    if (!F.ships) { F.ships = 1; F.treasury -= 600; addLog(`${FACTIONS[f].name} has bought warships in ${from.name}.`, 'war'); }
    F.treasury -= 120;
    launchFleet({ faction: f, strength: U.ri(9, 13), target: { type: 'town', id: t.id }, path: seaPath(from, t), raid: true, name: `${FACTIONS[f].short} war fleet`, home: from.id });
    addLog(`${FACTIONS[f].name} sends a war fleet out of ${from.name}. Sailors say it is bound for ${t.name}.`, 'war', U.dist(t, G.player) < 400 || t.owner === 'player');
  }
}

/* ---------- AI councils ---------- */
const AI_COUNCIL = {
  marshal: { name: 'Marshal', desc: 'stronger war bands (+3 strength)' },
  steward: { name: 'Steward', desc: '+10% income' },
  spymaster: { name: 'Spymaster', desc: 'hunts your agents (caught three times as often)' },
};
function aiCouncilDaily() {
  for (const f of MAJOR) {
    const F = G.factions[f];
    if (F.dead) continue;
    F.council = F.council || {};
    for (const k in AI_COUNCIL) {
      if (!F.council[k] && F.treasury > 250 && U.chance(0.05)) { F.council[k] = U.pick(FIRST) + ' ' + U.pick(LAST); F.treasury -= 80; }
      else if (F.council[k] && U.chance(0.0015)) { addLog(`${F.council[k]}, ${AI_COUNCIL[k].name.toLowerCase()} of ${FACTIONS[f].name}, has died. The post stands empty for now.`, 'world'); F.council[k] = null; }
    }
  }
}
const aiCouncil = (f, k) => !!(G.factions[f] && G.factions[f].council && G.factions[f].council[k]);
function aiCouncilBox() {
  const rows = MAJOR.filter(f => !G.factions[f].dead).map(f => {
    const c = G.factions[f].council || {};
    const seats = Object.keys(AI_COUNCIL).filter(k => c[k]).map(k => `<span title="${AI_COUNCIL[k].desc}">${AI_COUNCIL[k].name} ${U.esc(c[k])}</span>`);
    return `<div class="sm"><b style="color:${FACTIONS[f].color}">${FACTIONS[f].short}</b>: ${seats.join(' · ') || '<span class="dim">no council</span>'}</div>`;
  }).join('');
  return `<div class="pbox"><b>Councils of the great houses</b><p class="dim sm">A marshal fields stronger war bands, a steward fills the treasury, a spymaster hunts your agents.</p>${rows}</div>`;
}

/* ---------- counter-intelligence ---------- */
function counterIntelDaily() {
  for (const s of G.spies || []) {
    if (s.until <= G.day) continue;
    const t = townById(s.townId); if (!t) continue;
    let p = hostile(t.owner, 'player') ? 0.012 : 0.004;
    if (aiCouncil(t.owner, 'spymaster')) p *= 3;
    if (typeof hasCouncil === 'function' && hasCouncil('spymaster')) p *= 0.5;
    if (!s.turned && U.chance(p)) {
      if (U.chance(0.5)) { s.until = G.day; changeRep(t.owner, -4); addLog(`Your agent in ${t.name}, ${s.name}, was unmasked by ${aiCouncil(t.owner, 'spymaster') ? 'the ' + FACTIONS[t.owner].short + ' spymaster' : 'the watch'} and hanged.`, 'company', true); }
      else { s.turned = G.day; s.fakeG = Math.max(1, Math.round(t.garrison * U.rf(0.3, 0.6))); }
    }
    // a turned agent feeds you lies; your own spymaster may notice
    if (s.turned && typeof hasCouncil === 'function' && hasCouncil('spymaster') && U.chance(0.08)) {
      s.until = G.day; addLog(`Your spymaster has found out that ${s.name} in ${t.name} was turned by ${FACTIONS[t.owner].short} and has been sending false reports. The agent is dismissed.`, 'company', true);
    }
  }
}
/* What a spy report shows for a town's garrison: lies, if the agent was turned. */
const spyGarrison = (s, t) => s.turned ? s.fakeG : t.garrison;

/* ---------- legendary items in sets ---------- */
const LEGEND_SETS = {
  ashwyrm: { name: 'Ashwyrm Regalia', from: 'the Ashwyrm', pieces: [
    { base: 'greatsword', name: 'Wyrmfang', mods: { melee: 8 } },
    { base: 'scale', name: 'Soot-Scale Hauberk', mods: { mhp: 12 } },
    { base: 'greathelm', name: 'Ember-Crown Helm', mods: { resolve: 12 } }],
    bonus: { 2: { def: 4 }, 3: { melee: 6, resolve: 10 } } },
  tidewarden: { name: 'Tidewarden Gear', from: 'the drowned captain', pieces: [
    { base: 'crossbow', name: 'Gull\'s Cry', mods: { ranged: 8 } },
    { base: 'kite', name: 'Breakwater', mods: { def: 4 } },
    { base: 'kettle', name: 'Salt-Crusted Helm', mods: { mhp: 8 } }],
    bonus: { 2: { resolve: 8 }, 3: { ranged: 6, def: 3 } } },
  skarn: { name: 'Jarl\'s Hoard', from: 'the Reaver jarl', pieces: [
    { base: 'axe', name: 'Skarn Bite', mods: { melee: 7 } },
    { base: 'mail', name: 'Fjord-Ring Byrnie', mods: { mhp: 10 } },
    { base: 'kite', name: 'Longship Board', mods: { def: 5 } }],
    bonus: { 2: { mhp: 8 }, 3: { melee: 5, resolve: 12 } } },
};
const MOD_NAMES = { melee: 'melee', ranged: 'ranged', resolve: 'resolve', mhp: 'hitpoints', def: 'defence' };
const modText = mods => Object.entries(mods).map(([k, v]) => `+${v} ${MOD_NAMES[k] || k}`).join(', ');
function legendItem(set, i) {
  const S = LEGEND_SETS[set], P = S.pieces[i];
  return Object.assign(makeItem(P.base), { q: 3, unique: { name: P.name, mods: P.mods, desc: modText(P.mods), from: S.from, set } });
}
/* Grant the next missing piece of a set (or a random one when all are owned). */
function grantLegend(set, why) {
  const owned = new Set(allItems().filter(it => it.unique && it.unique.set === set).map(it => it.unique.name));
  const S = LEGEND_SETS[set];
  let i = S.pieces.findIndex(p => !owned.has(p.name)); if (i < 0) i = U.ri(0, S.pieces.length - 1);
  const it = legendItem(set, i);
  G.stash.push(it);
  addLog(`Legendary: ${it.unique.name}, part of the ${S.name}${why ? ', ' + why : ''}.`, 'company', true);
  return it;
}
function allItems() {
  const out = G.stash.slice();
  for (const m of G.roster) for (const s of ['weapon', 'armor', 'helmet', 'shield']) if (m[s]) out.push(m[s]);
  return out;
}
/* Set bonuses for one mercenary, as extra mod lists for modsOf. */
function setBonuses(m) {
  const n = {};
  for (const s of ['weapon', 'armor', 'helmet', 'shield']) { const it = m[s]; if (it && it.unique && it.unique.set) n[it.unique.set] = (n[it.unique.set] || 0) + 1; }
  const out = [];
  for (const set in n) for (const k in LEGEND_SETS[set].bonus) if (n[set] >= +k) out.push(LEGEND_SETS[set].bonus[k]);
  return out;
}
function setInfo(it) {
  if (!it || !it.unique || !it.unique.set) return '';
  const S = LEGEND_SETS[it.unique.set];
  return `${S.name}: ${Object.entries(S.bonus).map(([k, b]) => `${k} pieces ${modText(b)}`).join('; ')}`;
}

/* ---------- vassal houses founded by veterans ---------- */
const canFoundHouse = m => m && m.alive && (m.level >= 6 || m.battles >= 20) && !m.castellan && myTowns().some(t => !t.house);
function foundHouse(m, t) {
  if (!canFoundHouse(m) || !t || t.owner !== 'player' || t.house) return false;
  const surname = m.name.split(' ').slice(-1)[0];
  t.house = { name: 'House ' + surname, founder: m.name, since: G.day, bg: m.bg };
  G.houses = G.houses || [];
  G.houses.push({ name: t.house.name, founder: m.name, townId: t.id, since: G.day });
  if (typeof recordLegend === 'function') recordLegend(m, `Founded ${t.house.name} at ${t.name} on day ${G.day}`);
  m.alive = false; m.left = true; m.house = t.house.name;
  G.roster = G.roster.filter(x => x !== m);
  t.loyalty = Math.min(100, (t.loyalty || 50) + 15); t.garrison += 3;
  for (const o of alive()) { changeMood(o, 6); addHistory(o, `Saw ${m.name} raised to a lord`); }
  gainRenown(25, 'raising a veteran to a house of their own');
  addLog(`${m.name} kneels and rises as the founder of ${t.house.name}, sworn to ${G.company}, with ${t.name} as their seat.`, 'company', true);
  return true;
}
function housesDaily() {
  let tribute = 0;
  for (const t of G.towns) {
    if (!t.house) continue;
    if (t.owner !== 'player') { addLog(`${t.house.name} lost its seat at ${t.name}, and its people scatter.`, 'company', true); t.house = null; continue; }
    tribute += 12;
    t.loyalty = Math.min(100, (t.loyalty || 50) + 0.3);
    if (G.day % 5 === 0 && t.garrison < 12) t.garrison++;
  }
  if (tribute) { G.crowns += tribute; G.stats.earned += tribute; }
}
function houseBox(t) {
  if (t.owner !== 'player') return '';
  if (t.house) return `<div class="pbox"><b>${U.esc(t.house.name)}</b> <span class="dim sm">founded by ${U.esc(t.house.founder)} on day ${t.house.since}. A sworn vassal: +12 crowns a day in tribute, a growing garrison (up to 12) and steady loyalty.</span></div>`;
  const vets = alive().filter(canFoundHouse);
  if (!vets.length) return `<div class="pbox dim sm"><b>Vassal house</b> · A veteran (level 6 or 20 battles) can be raised to found a minor house here, sworn to you.</div>`;
  return `<div class="pbox"><b>Raise a vassal house</b><p class="dim sm">A veteran leaves the company for good to found a minor house with ${U.esc(t.name)} as its seat: tribute, a stronger garrison, and loyalty.</p>
    <div class="row wrap">${vets.map(m => `<button class="btn tiny" data-house="${m.id}">${U.esc(m.name)} (level ${m.level})</button>`).join('')}</div></div>`;
}

/* ---------- daily ---------- */
function lateGameDaily() {
  invasionDaily();
  aiFleetsDaily();
  aiCouncilDaily();
  counterIntelDaily();
  housesDaily();
}

function invasionBox() {
  const I = G.invasion;
  if (!I) return G.day >= INVASION_DAY - 12 ? '<div class="warnbox">Sails have been seen on the northern sea. Fishermen are frightened.</div>' : '';
  if (I.active) {
    const bh = I.beachheadId && partyById(I.beachheadId);
    const truce = northTruce('player') ? `<div class="sm pos">Your danegeld holds until day ${I.truce}.</div>` : `<button class="btn tiny" id="wDanegeld" ${G.crowns >= danegeldCost() ? '' : 'disabled'}>Pay danegeld (${danegeldCost()} crowns): 60 days of peace with the Reavers</button>`;
    return `<div class="warnbox"><b>The Skarn Reavers</b> · led by ${U.esc(I.jarl)}. ${I.waves} of ${INVASION_WAVES} fleets launched; ${G.parties.filter(p => p.faction === 'northmen').length} bands in the field (${G.parties.filter(p => p.faction === 'northmen' && p.fleet).length} still at sea), ${G.towns.filter(t => t.owner === 'northmen').length} towns taken.
      ${bh ? `<div class="sm">The jarl's beachhead stands ${regionName(bh)} (strength ${bh.strength}). Storm it in three stages, palisade, camp and longship, to break the invasion. <button class="lnk" data-goto="party:${bh.id}">March on it</button></div>` : I.beachheadDown ? '<div class="sm pos">The beachhead has fallen; the Reavers are broken.</div>' : ''}
      <div class="sm">Catch fleets at sea with your ship, or fight them where they land.</div>${truce}</div>`;
  }
  return `<div class="okbox sm">The Reavers were thrown back into the sea on day ${I.ended}${I.danegeld ? `, after taking ${I.danegeld} crowns of your silver` : ''}.</div>`;
}
