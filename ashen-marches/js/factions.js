'use strict';
/* Phase 6 faction personality. Each great house has its own way of making war:
   Valcrest calls knightly vassals, the Compact buys mercenaries, Blackmaw grows fiercer with
   every victory, the Red Tide raids from the sea, and the Pale Flame converts towns by faith. */

const FACTION_MECH = {
  valcrest: { name: 'Knightly vassals', desc: 'In wartime the house calls its sworn knights to the field: small, fast hosts heavy with lancers.' },
  guild: { name: 'Hired swords', desc: 'The Compact pays other men to bleed. A full treasury buys whole mercenary companies.' },
  blackmaw: { name: 'Blood fury', desc: 'Every victory makes the clans stronger. Beat them in the field to break the fury.' },
  redtide: { name: 'Sea raids', desc: 'Raiding parties land from the sea and sack coastal towns of anyone the Confederacy is at war with.' },
  paleflame: { name: 'Conversion', desc: 'Preachers walk the roads out of Pale Flame towns. When a town\'s faith runs high enough, it opens its gates to the Order.' },
};
function fm() {
  G.fmech = G.fmech || { valcrest: { next: 20 }, guild: { next: 25, hired: 0 }, blackmaw: { fury: 0 }, redtide: { next: 30, raids: 0 }, paleflame: { faith: {}, next: 40, converted: 0 } };
  return G.fmech;
}
const furyMult = f => f === 'blackmaw' && G.fmech ? 1 + G.fmech.blackmaw.fury * 0.025 : 1;
function onFactionWin(f, big) {
  if (f === 'blackmaw' && G.factions.blackmaw) G.factions.blackmaw.treasury += big ? 160 : 45; // plunder
  if (f !== 'blackmaw') return;
  const M = fm().blackmaw, before = Math.floor(M.fury);
  M.fury = Math.min(10, M.fury + (big ? 2 : 0.3));
  if (Math.floor(M.fury) >= 6 && before < 6) addLog('Blackmaw war-drums thunder across the Marches. Their victories have whipped the clans into a blood fury.', 'war', true);
}
function onFactionLoss(f, toPlayer) {
  if (f !== 'blackmaw' || !G.fmech) return;
  const M = G.fmech.blackmaw; M.fury = Math.max(0, M.fury - (toPlayer ? 2 : 0.8));
}
const coastalTowns = () => G.towns.filter(t => { for (let a = 0; a < 6.28; a += 0.5) if (isSea(t.x + Math.cos(a) * 130, t.y + Math.sin(a) * 130)) return true; return false; });
function landingNear(t) {
  for (let i = 0; i < 80; i++) { const a = Math.random() * 6.28, d = U.ri(30, 125), x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d; if (!isSea(x, y) && isSea(x + Math.cos(a) * 25, y + Math.sin(a) * 25)) return { x, y }; }
  return null;
}
const faithOf = t => (G.fmech && G.fmech.paleflame.faith[t.id]) || 0;

function factionMechsDaily() {
  const M = fm();
  const atWar = f => MAJOR.some(e => e !== f && !G.factions[e].dead && diplo(f, e) === 'war') || G.towns.some(t => t.owner === 'player' && hostile('player', f));
  const live = f => !G.factions[f].dead && G.towns.some(t => t.owner === f);
  // Valcrest: vassal hosts
  if (live('valcrest') && atWar('valcrest') && G.day >= M.valcrest.next && G.factions.valcrest.treasury >= 120) {
    const from = U.pick(G.towns.filter(t => t.owner === 'valcrest')), tgt = pickWarTarget('valcrest', from);
    if (tgt) {
      G.factions.valcrest.treasury -= 120;
      const lord = 'Ser ' + U.pick(OFFICER_FIRST).split(' ').slice(-1)[0] + ' ' + U.pick(LAST); // the officer's own title is dropped: these are all knights
      addParty({ kind: 'warband', faction: 'valcrest', x: from.x, y: from.y, strength: U.ri(8, 11), target: { type: 'town', id: tgt.id }, vassal: true, comp: [['valcrest_lancer', 3], ['valcrest_knight', 2], ['valcrest_footman', 2], ['valcrest_xbow', 1]], name: `${lord}'s vassals` });
      M.valcrest.next = G.day + U.ri(18, 26);
      addLog(`${lord} answers House Valcrest's call and rides from ${from.name} with their sworn knights, bound for ${tgt.name}.`, 'war', true);
    } else M.valcrest.next = G.day + 5;
  }
  // Compact: mercenaries for gold
  if (live('guild') && atWar('guild') && G.day >= M.guild.next && G.factions.guild.treasury >= 480) {
    const from = U.pick(G.towns.filter(t => t.owner === 'guild')), tgt = pickWarTarget('guild', from);
    if (tgt) {
      G.factions.guild.treasury -= 320; M.guild.hired++;
      const co = U.pick(MERC_COMPANIES);
      addParty({ kind: 'warband', faction: 'guild', x: from.x, y: from.y, strength: U.ri(12, 16), target: { type: 'town', id: tgt.id }, hired: true, comp: [['lance_merc', 3], ['guild_guard', 2], ['guild_xbow', 2]], name: `${co} (Compact coin)` });
      M.guild.next = G.day + U.ri(20, 28);
      addLog(`The Gilded Compact has bought ${co} for 320 crowns and sent them against ${tgt.name}.`, 'war', true);
    } else M.guild.next = G.day + 5;
  }
  // Blackmaw: fury cools slowly
  M.blackmaw.fury = Math.max(0, M.blackmaw.fury - 0.12 - M.blackmaw.fury * 0.015);
  // Red Tide: sea raids
  for (const p of G.parties.slice()) if (p.seaRaid && G.day - p.born > 12) { removeParty(p); }
  if (live('redtide') && G.day >= M.redtide.next && G.factions.redtide.treasury >= 100) {
    const tg = coastalTowns().filter(t => t.owner !== 'redtide' && (hostile('redtide', t.owner) || (t.owner !== 'player' && diplo('redtide', t.owner) !== 'alliance' && U.chance(0.35))) && !t.siege && t.raidedUntil <= G.day && t.kind !== 'keep');
    const t = tg.length && U.pick(tg), pt = t && landingNear(t);
    if (pt) {
      G.factions.redtide.treasury -= 60; M.redtide.raids++;
      addParty({ kind: 'raiders', faction: 'redtide', x: pt.x, y: pt.y, strength: U.ri(9, 13), target: { type: 'town', id: t.id }, seaRaid: true, born: G.day, name: 'Red Tide raiding party' });
      addLog(`Red Tide longships have been sighted off ${t.name}. Raiders are coming ashore!`, 'war', U.dist(t, G.player) < 400 || t.owner === 'player');
    }
    M.redtide.next = G.day + U.ri(12, 18);
  }
  // Pale Flame: faith spreads along the roads
  if (live('paleflame')) {
    const F = M.paleflame.faith, next = {};
    for (const [a, b] of roadPairs()) for (const [s, d] of [[a, b], [b, a]]) {
      const S = G.towns[s], D = G.towns[d];
      if (!S || !D) continue;
      if (S.owner !== 'paleflame' || D.owner === 'paleflame' || D.kind === 'keep') continue;
      next[D.id] = (next[D.id] || 0) + 0.55 + S.prosperity / 140;
    }
    for (const t of G.towns) {
      if (t.owner === 'paleflame') { delete F[t.id]; continue; }
      let v = (F[t.id] || 0) + (next[t.id] || -0.4) * (t.owner === 'redtide' && next[t.id] ? 0.4 : 1); // sea-folk keep their own gods
      if (t.builds && t.builds.temple) v -= 0.5; // your own temple keeps the old gods
      if (t.plague) v += 0.6;                    // fear drives people to the Flame
      if (v <= 0) { delete F[t.id]; continue; }
      F[t.id] = Math.min(100, v);
    }
    if (G.day >= M.paleflame.next) {
      const ripe = G.towns.filter(t => F[t.id] >= 100 && !t.siege && t.kind !== 'keep' && t.kind !== 'fort' && (t.loyalty ?? 50) < (t.owner === 'player' ? 45 : 75) && t.garrison < 20);
      if (ripe.length) {
        const t = U.pick(ripe), old = t.owner;
        t.owner = 'paleflame'; t.loyalty = 70; t.board = []; t.boardDay = G.day + 1; t.castellan = null; delete F[t.id];
        G.factions[old] && G.factions[old].lostTowns++; G.factions.paleflame.wonTowns++; M.paleflame.converted++;
        M.paleflame.next = G.day + U.ri(25, 35);
        addLog(`${t.name} has converted! Its people opened the gates to the Order of the Pale Flame without a blow struck. ${FACTIONS[old].short} is furious.`, 'war', true);
        if (MAJOR.includes(old)) G.rel[pairKey(old, 'paleflame')] -= 25;
      }
    }
  }
}

/* World tab: one line per house describing its mechanic and where it stands now. */
function factionMechLine(f) {
  const D = FACTION_MECH[f]; if (!D) return '';
  const M = fm();
  let st = '';
  if (f === 'valcrest') { const n = G.parties.filter(p => p.vassal).length; st = n ? `${n} vassal host${n > 1 ? 's' : ''} in the field` : 'no vassals called'; }
  if (f === 'guild') { const n = G.parties.filter(p => p.hired && p.faction === 'guild').length; st = `${n} hired compan${n === 1 ? 'y' : 'ies'} in the field · ${M.guild.hired} bought so far`; }
  if (f === 'blackmaw') st = `Fury ${M.blackmaw.fury.toFixed(1)}/10 · +${Math.round((furyMult('blackmaw') - 1) * 100)}% strength`;
  if (f === 'redtide') { const n = G.parties.filter(p => p.seaRaid).length; st = `${n} raiding part${n === 1 ? 'y' : 'ies'} ashore · ${M.redtide.raids} landings so far`; }
  if (f === 'paleflame') { const ts = G.towns.filter(t => faithOf(t) >= 10).sort((a, b) => faithOf(b) - faithOf(a)).slice(0, 4); st = ts.length ? 'Faith: ' + ts.map(t => `${U.esc(t.name)} ${Math.round(faithOf(t))}%`).join(', ') : 'no town wavering yet'; if (M.paleflame.converted) st += ` · ${M.paleflame.converted} converted`; }
  return `<div class="facmech"><span class="sw" style="background:${FACTIONS[f].color}"></span><span class="sm"><b>${D.name}.</b> <span class="dim">${D.desc}</span><br>${st}</span></div>`;
}
