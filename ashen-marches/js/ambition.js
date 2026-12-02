'use strict';
/* Phase 5: the campaign arc. Three ambitions can end a campaign: unite the Marches,
   become the power behind every throne, or break the crisis and seal it away.
   Each ending writes an epilogue from the company's own history. */

const AMBITIONS = {
  unite: {
    name: 'Unite the Marches', desc: 'Hold 8 towns under your own banner at once.',
    progress: () => ({ v: myTowns().length, max: 8, note: G.indep ? '' : 'Raise your own banner first.' }),
    done: () => G.indep && myTowns().length >= 8,
  },
  throne: {
    name: 'Power behind the thrones', desc: 'Be allied with every faction still standing.',
    progress: () => { const live = MAJOR.filter(f => !G.factions[f].dead); return { v: G.indep ? live.filter(f => pstate(f) === 'alliance').length : 0, max: live.length, note: G.indep ? '' : 'Raise your own banner first.' }; },
    done: () => G.indep && MAJOR.filter(f => !G.factions[f].dead).every(f => pstate(f) === 'alliance'),
  },
  kingmaker: {
    name: 'Kingmaker', desc: 'Back the winner of a war of succession, then hold alliances with three houses at once.',
    progress: () => { const al = G.indep ? MAJOR.filter(f => !G.factions[f].dead && pstate(f) === 'alliance').length : 0; return { v: (G.kingmaker ? 1 : 0) + Math.min(3, al), max: 4, note: !G.crownWar ? `A great ruler dies after year four (day ${CROWN_WAR_DAY}).` : G.kingmaker ? '' : G.crownWar.active ? 'The war of succession is under way.' : 'You did not back the winner.' }; },
    done: () => !!G.kingmaker && G.indep && MAJOR.filter(f => !G.factions[f].dead && pstate(f) === 'alliance').length >= 3,
  },
  seal: {
    name: 'End the crisis', desc: 'Lead the fight against the day-150 crisis (3 victories against it), then pay for the Ashwall Gate or the Saint\'s Hospice to keep it from ever returning.',
    progress: () => {
      const C = G.crisis, w = C ? (C.playerWins || 0) + (C.pitsBurned || 0) : 0;
      return { v: Math.min(3, w) + (G.sealed ? 1 : 0), max: 4, note: !C ? `The crisis comes around day ${CRISIS_DAY}.` : C.active ? 'The crisis is still raging.' : w < 3 ? 'Others did most of the fighting.' : G.sealed ? '' : 'Build the monument from this panel.' };
    },
    canBuild: () => G.crisis && !G.crisis.active && ((G.crisis.playerWins || 0) + (G.crisis.pitsBurned || 0)) >= 3 && !G.sealed,
    done: () => !!G.sealed,
  },
};
const SEAL_COST = 2500;
function buildSeal() {
  if (!AMBITIONS.seal.canBuild() || G.crowns < SEAL_COST) return false;
  G.crowns -= SEAL_COST; G.sealed = true;
  addLog(G.crisis.type === 'horde' ? 'The Ashwall Gate rises across the pass. No horde will come down the crags again.' : 'The Saint\'s Hospice opens its doors. The Grey Plague will find no foothold here again.', 'war', true);
  return true;
}
function ambitionsDaily() {
  G.endings = G.endings || [];
  for (const k in AMBITIONS) if (!G.endings.includes(k) && AMBITIONS[k].done()) { G.endings.push(k); G.alert = { type: 'ending', key: k }; break; }
}

/* An epilogue built from what actually happened this campaign. */
function epilogue(key) {
  const legends = (G.legends || []).concat(alive().map(m => ({ name: m.name, bg: BACKGROUNDS[m.bg].name, kills: m.kills, battles: m.battles, fate: 'still serving' })));
  const heroes = legends.slice().sort((a, b) => b.kills - a.kills).slice(0, 3);
  const fallen = (G.legends || []).filter(l => /Fell/.test(l.fate)).length;
  const rivals = G.rivals.filter(r => !r.alive && /Slain|Hanged|Swore/.test(r.fate));
  const survivors = MAJOR.filter(f => !G.factions[f].dead);
  const crisis = G.crisis ? (G.crisis.active ? `The ${G.crisis.type === 'horde' ? 'Horde' : 'plague'} still rages, but that is another story.` : `When the ${G.crisis.type === 'horde' ? 'Ashen Horde came down from the crags' : 'Grey Plague crept along the roads'}, it was beaten${(G.crisis.playerWins || 0) + (G.crisis.pitsBurned || 0) >= 2 ? `, and ${G.company} was at the front` : ''}.`) : '';
  const open = {
    unite: `On day ${G.day}, ${G.company} held ${myTowns().length} towns under one banner. For the first time in living memory, the Ashen Marches answered to a single hand, and it belonged to a band of sellswords.`,
    throne: `On day ${G.day}, every great house in the Marches called ${G.company} its ally. No war could be declared without them, and none was. The thrones stayed where they were; the hand behind them was new.`,
    kingmaker: `On day ${G.day}, three great houses called ${G.company} ally, and one of them owed its very ruler to the company's swords.`,
    seal: `On day ${G.day}, the ${G.crisis && G.crisis.type === 'horde' ? 'Ashwall Gate shut the pass for good' : 'Saint\'s Hospice opened its doors'}. Children in the Marches would grow up knowing the crisis only as a story, and the story always began with ${G.company}.`,
  }[key];
  const lines = [open, crisis,
    `They fought ${G.stats.battles} battles and won ${G.stats.wins}, earned ${G.stats.earned.toLocaleString('en-US')} crowns, and buried ${fallen} of their own.`,
    heroes.length ? `The songs remember ${heroes.map(h => `${h.name} the ${h.bg.toLowerCase()} (${h.kills} kills, ${h.fate})`).join('; ')}.` : '',
    rivals.length ? `Their enemies did not fare so well: ${rivals.slice(0, 3).map(r => `${r.name} (${r.fate.toLowerCase()})`).join(', ')}.` : '',
    survivors.length ? `Of the great powers, ${survivors.map(f => FACTIONS[f].name).join(', ')} endured.` : 'None of the great powers endured.',
    G.invasion && !G.invasion.active ? `When the Skarn Reavers came over the northern sea, ${G.invasion.playerWins >= 2 ? G.company + ' was in the shield-wall that threw them back' : 'the Marches threw them back'}.` : '',
    G.crownWar && !G.crownWar.active ? `In the war of succession in ${FACTIONS[G.crownWar.f].name}, ${G.crownWar.winner === 'pretender' ? G.crownWar.pretender : G.crownWar.heir} won the throne${G.crownWar.side === G.crownWar.winner ? ', with ' + G.company + ' at their side' : G.crownWar.side && G.crownWar.side !== 'none' ? ', despite ' + G.company : ''}.` : '',
    typeof legacyTitle === 'function' ? `Their legacy: ${legacyTitle().name}. ${legacyTitle().line}` : '',
    ...(typeof personalEndings === 'function' ? personalEndings() : []),
  ].filter(Boolean);
  return lines;
}
