'use strict';
/* Phase 6 content: 20 camp events tied to notables, fame and your towns, and two three-stage
   personal quest chains. Loaded after events.js and quests.js. */

const hereTown = () => G.player.goal && G.player.goal.type === 'town' && G.player.goal.arrived ? townById(G.player.goal.id) : null;
const nearTownOf = () => nearestTown(G.player, t => t.kind !== 'keep');
const fameAt = t => (G.rumor && t && G.rumor.fame[t.id]) || 0;
const infamyAt = t => (G.rumor && t && G.rumor.infamy[t.id]) || 0;

EVENTS.push(
  { id: 'notable_dinner', title: 'An invitation', scene: 'dawn', w: 4,
    cond: () => { const t = hereTown(); const n = t && notablesOf(t).find(n => n.opinion >= 20); return n ? { n, t, m: bestBy('resolve') } : null; },
    text: c => `A servant in ${U.esc(c.t.name)} livery brings a card: ${c.n.name}, ${NOTABLE_ROLES[c.n.role].toLowerCase()} of ${c.t.name}, would be honoured if the captain dined with them tonight.`,
    choices: [
      { label: 'Go, in your least-stained shirt', ok: c => { changeOpinion(c.n, 12); G.hour = Math.min(23, G.hour + 4); for (const m of alive()) changeMood(m, 2); return `A long evening of good wine and careful talk. ${c.n.name} warms to you (+12).`; } },
      { label: 'Send your regrets', ok: c => { changeOpinion(c.n, -3); return 'A polite note. A slightly cooler reply.'; } },
    ] },
  { id: 'notable_scandal', title: 'A whisper of scandal', scene: 'night', w: 3,
    cond: () => { const t = nearTownOf(); const n = t && notablesOf(t)[0]; return n ? { n, t } : null; },
    text: c => `A drunk clerk swears ${c.n.name} of ${c.t.name} has been skimming the town's coffers. A rival merchant would pay well to have it spread around.`,
    choices: [
      { label: 'Warn them quietly (and ask a favour later)', ok: c => { changeOpinion(c.n, 18); return `${c.n.name} goes pale, then grateful. (+18)`; } },
      { label: 'Sell the story (+80 crowns)', ok: c => { G.crowns += 80; changeOpinion(c.n, -30); addDeed(c.t, 0, 5); return `The story spreads through ${c.t.name}. ${c.n.name} will not forget who started it. (-30)`; } },
      { label: 'Forget you heard it', ok: () => 'Some secrets are not worth the trouble.' },
    ] },
  { id: 'fame_admirers', title: 'Admirers', scene: 'dawn', w: 4,
    cond: () => { const t = nearTownOf(); return fameAt(t) >= 15 && alive().length < rosterCap() ? { t } : null; },
    text: c => `Three farm lads from near ${c.t.name} have followed the company for a day. "We heard the songs. Take us on, captain. We'll work for food."`,
    choices: [
      { label: 'Take the strongest of them', ok: c => { const m = makeMerc('farmhand'); m.wage = 4; m.joined = G.day; m.mood = 80; addHistory(m, `Joined after hearing songs of ${G.company}`); G.roster.push(m); return `${m.name} joins for 4 crowns a week, glowing.`; } },
      { label: 'Send them home', ok: () => { for (const m of alive()) changeMood(m, 2); return 'They trudge home, still singing your songs.'; } },
    ] },
  { id: 'fame_champion', title: 'A local champion', scene: 'grey', w: 4,
    cond: () => { const t = nearTownOf(); return fameAt(t) >= 25 ? { t, m: bestBy('melee') } : null; },
    text: c => `${c.t.name}'s favourite son, a hulking smith, wants to test himself against the famous ${G.company}. A crowd gathers to watch ${c.m.name} and him square off.`,
    choices: [
      { label: `${'Accept'} the challenge`, check: c => chk(c.m, 'melee', -5),
        ok: c => { G.crowns += 60; addDeed(c.t, 10, 0); changeMood(c.m, 10); addHistory(c.m, `Beat ${c.t.name}'s champion`); return `${c.m.name} puts him down in the mud. The crowd roars and passes the hat: +60 crowns.`; },
        fail: c => { c.m.hp = Math.max(1, c.m.hp - 20); addDeed(c.t, 2, 0); changeMood(c.m, -6); return `${c.m.name} takes a beating. The crowd is gracious about it; ${c.m.name} is not.`; } },
      { label: 'Decline', ok: c => { addDeed(c.t, -3, 0); return 'Some in the crowd jeer.'; } },
    ] },
  { id: 'infamy_mob', title: 'An angry crowd', scene: 'grey', w: 5,
    cond: () => { const t = nearTownOf(); return infamyAt(t) >= 12 ? { t } : null; },
    text: c => `Word of what you did has reached ${c.t.name}. A crowd with pitchforks and a great deal of opinion blocks the road.`,
    choices: [
      { label: 'Pay them off (60 crowns)', ok: c => { G.crowns = Math.max(0, G.crowns - 60); addDeed(c.t, 0, -4); return 'Coin buys a grudging silence.'; } },
      { label: 'Ride straight through', ok: c => { addDeed(c.t, 0, 6); for (const m of alive()) changeMood(m, m.traits.includes('bloodthirsty') ? 4 : -4); return 'Nobody is hurt, much. Nobody will forget it either.'; } },
      { label: 'Speak to them', check: () => chk(bestBy('resolve'), 'resolve', -10), ok: c => { addDeed(c.t, 3, -8); return 'You talk until the pitchforks lower. Some even nod.'; }, fail: c => { addDeed(c.t, 0, 3); return 'Someone throws a cabbage. Then everyone does.'; } },
    ] },
  { id: 'town_petition', title: 'Petitioners', scene: 'dawn', w: 4,
    cond: () => { const t = U.pick(myTowns()); return t ? { t } : null; },
    text: c => `A delegation from ${c.t.name} has walked a day to find you. Their spokeswoman holds out a petition with two hundred marks on it: lower the taxes, or the winter will break them.`,
    choices: [
      { label: 'Lower the taxes', ok: c => { ensureRealm(c.t); c.t.tax = 'low'; c.t.loyalty = Math.min(100, c.t.loyalty + 10); addDeed(c.t, 6, 0); return `${c.t.name} cheers you. Taxes there are now low (+10 loyalty).`; } },
      { label: 'Refuse, kindly', ok: c => { c.t.loyalty = Math.max(0, c.t.loyalty - 8); return 'They leave in silence. Loyalty in the town drops.'; } },
    ] },
  { id: 'town_festival', title: 'Harvest festival', scene: 'dawn', w: 3,
    cond: () => { const t = myTowns().find(t => (t.loyalty ?? 0) >= 45); return t ? { t } : null; },
    text: c => `${c.t.name} wants to hold a harvest festival in honour of its new lords. They hope you'll pay for the ale.`,
    choices: [
      { label: 'Pay for it (100 crowns)', ok: c => { G.crowns = Math.max(0, G.crowns - 100); c.t.loyalty = Math.min(100, c.t.loyalty + 12); for (const m of alive()) changeMood(m, 6); addDeed(c.t, 8, 0); return 'Three days of music and bad dancing. Loyalty +12.'; } },
      { label: 'Let them pay for it themselves', ok: c => { c.t.loyalty = Math.max(0, c.t.loyalty - 3); return 'The festival is smaller, and so are the smiles.'; } },
    ] },
  { id: 'castellan_report', title: 'A worrying report', scene: 'grey', w: 4,
    cond: () => { const t = myTowns().find(t => t.castellan); const m = t && castellanOf(t); return m ? { t, m } : null; },
    text: c => `An anonymous letter claims ${c.m.name}, your castellan in ${c.t.name}, has been ${c.m.traits.includes('greedy') ? 'filling their own purse from the tax chest' : 'too harsh with the townsfolk'}.`,
    choices: [
      { label: 'Investigate', check: () => chk(bestBy('resolve'), 'resolve', 0),
        ok: c => { if (c.m.traits.includes('greedy')) { G.crowns += 90; changeMood(c.m, -10); return `It was true. You claw back 90 crowns and ${c.m.name} sulks.`; } c.t.loyalty = Math.min(100, c.t.loyalty + 8); return `Lies spread by a rival. Clearing ${c.m.name}'s name pleases the town (+8 loyalty).`; },
        fail: c => { changeMood(c.m, -12); return `${c.m.name} takes the investigation as an insult.`; } },
      { label: 'Trust your castellan', ok: c => { changeMood(c.m, 8); return `${c.m.name} hears you stood by them.`; } },
    ] },
  { id: 'keep_smith', title: 'A wandering master smith', scene: 'dawn', w: 3,
    cond: () => keepTown() && G.crowns >= 150 ? {} : null,
    text: () => 'A grey-bearded smith with forearms like hams arrives at Greywatch. "Fine forge. Wasted on those who use it. For 150 crowns I\'ll make you something worth carrying."',
    choices: [
      { label: 'Pay him (150 crowns)', ok: () => { G.crowns -= 150; const it = makeItem(U.pick(['sword', 'axe', 'mace', 'spear', 'mail'])); it.q = U.chance(0.4) ? 3 : 2; G.stash.push(it); return `He leaves after three days. In the stash: a ${itemName(it).toLowerCase()}.`; } },
      { label: 'Send him on', ok: () => 'He spits on your anvil on his way out.' },
    ] },
  { id: 'keep_noises', title: 'Noises in the old tower', scene: 'night', w: 3,
    cond: () => keepTown() ? { m: bestBy('resolve') } : null,
    text: c => `The guards at Greywatch refuse to climb the old tower at night. Something scratches behind the walls. ${c.m.name} volunteers.`,
    choices: [
      { label: `Send ${'them'} up with a lantern`, check: c => chk(c.m, 'resolve', -5),
        ok: c => { G.crowns += 120; addHistory(c.m, 'Found the old tower\'s hidden cache'); return `Rats, a loose shutter, and behind a rotten panel a lord's forgotten strongbox: +120 crowns.`; },
        fail: c => { if (!c.m.traits.includes('haunted')) c.m.traits.push('haunted'); return `${c.m.name} comes down white as milk and will not talk about it. They are Haunted now.`; } },
      { label: 'Brick up the door', ok: () => 'The scratching continues, but now it is somebody else\'s problem.' },
    ] },
  { id: 'merc_letter', title: 'A letter from home', scene: 'dawn', w: 3,
    cond: () => alive().length > 1 ? { m: U.pick(alive()) } : null,
    text: c => `${c.m.name} gets a letter. Their mother is sick and the roof leaks. They ask, carefully, for an advance on their pay.`,
    choices: [
      { label: 'Give them 50 crowns', ok: c => { G.crowns = Math.max(0, G.crowns - 50); changeMood(c.m, 18); bond(c.m, alive()[0] === c.m ? alive()[1] : alive()[0], 5); return `${c.m.name} sends the money home and works twice as hard.`; } },
      { label: 'Wages are wages', ok: c => { changeMood(c.m, -6); return `${c.m.name} nods stiffly.`; } },
    ] },
  { id: 'merc_winnings', title: 'A lucky night', scene: 'night', w: 3,
    cond: () => { const m = pickM(m => m.traits.includes('greedy') || m.traits.includes('lucky')); return m ? { m } : null; },
    text: c => `${c.m.name} comes back from a tavern with a purse bulging with winnings and a black eye.`,
    choices: [
      { label: 'Ask for a share for the company', ok: c => { G.crowns += 40; changeMood(c.m, -4); return '+40 crowns, handed over with a sigh.'; } },
      { label: 'Let them keep it', ok: c => { changeMood(c.m, 10); return `${c.m.name} buys everyone a round.`; } },
    ] },
  { id: 'merc_duel', title: 'A matter of honour', scene: 'grey', w: 4,
    cond: () => { const a = pickM(m => rivalsOf(m).length); return a ? { m: a, b: U.pick(rivalsOf(a)) } : null; },
    text: c => `${c.m.name} has formally challenged ${c.b.name} to a duel at dawn. First blood. Half the company is placing bets.`,
    choices: [
      { label: 'Allow it', ok: c => { const w = mstat(c.m, 'melee') + U.ri(-15, 15) > mstat(c.b, 'melee') ? c.m : c.b, l = w === c.m ? c.b : c.m; l.hp = Math.max(1, l.hp - 15); bond(c.m, c.b, 35); addHistory(w, `Won a duel against ${l.name}`); return `${w.name} draws first blood. They shake hands after. The feud is over.`; } },
      { label: 'Forbid it', ok: c => { changeMood(c.m, -5); changeMood(c.b, -5); return 'The grudge festers, unsatisfied.'; } },
    ] },
  { id: 'veteran_scars', title: 'Old scars', scene: 'night', w: 3,
    cond: () => { const v = pickM(m => m.scars.length || m.battles >= 10); return v && alive().length > 1 ? { m: v } : null; },
    text: c => `Around the fire, ${c.m.name} shows the young ones where every scar came from, and what mistake earned it.`,
    choices: [{ label: 'Listen', ok: c => { for (const o of alive()) if (o !== c.m && o.level < c.m.level) gainXp(o, 30); changeMood(c.m, 6); return 'Everyone younger than them gains 30 experience.'; } }] },
  { id: 'barn_shelter', title: 'A dry barn', scene: 'storm', w: 4,
    cond: () => G.weather && G.weather.t === 'rain' ? {} : null,
    text: () => 'A farmer waves from a barn door as the rain hammers down. "Twenty crowns and you can sleep dry, and I\'ll throw in supper."',
    choices: [
      { label: 'Pay (20 crowns)', ok: () => { G.crowns = Math.max(0, G.crowns - 20); G.food += 5; for (const m of alive()) changeMood(m, 4); return 'Dry straw, hot soup, and five days of food bought cheap.'; } },
      { label: 'Push on in the rain', ok: () => { for (const m of alive()) changeMood(m, -3); return 'Wet, cold, and grumbling.'; } },
    ] },
  { id: 'scout_warning', title: 'Torches in the dark', scene: 'night', w: 5,
    cond: () => { if (daylight() > 0.3) return null; const h = G.parties.find(p => hostileToPlayer(p) && p.speed && U.dist(p, G.player) < 260 && U.dist(p, G.player) > visionRange()); return h ? { p: h, m: bestBy('ranged') } : null; },
    text: c => `${c.m.name} slips back into camp. "Torches on the ridge. A lot of them, and they're not travelling, they're hunting."`,
    choices: [{ label: 'Mark them and keep watch', ok: c => { c.p.revealed = true; return `${partyLabel(c.p)} is marked on your map.`; } }] },
  { id: 'trader_bargain', title: 'A trader in a hurry', scene: 'dawn', w: 3,
    cond: () => cargoUsed() + 8 <= cargoCap() ? { g: U.pick(GOOD_KEYS) } : null,
    text: c => `A trader with a lame mule needs to lighten his load: eight loads of ${GOODS[c.g].name.toLowerCase()} at well below market.`,
    choices: [
      { label: () => 'Buy them', ok: c => { const t = nearTownOf(), price = Math.round(priceOf(t, c.g) * 0.55) * 8; if (G.crowns < price) return 'You cannot afford even a bargain.'; G.crowns -= price; G.cargo[c.g] += 8; return `Eight loads of ${GOODS[c.g].name.toLowerCase()} for ${price} crowns.`; } },
      { label: 'No room for charity', ok: () => 'He curses his mule and limps on.' },
    ] },
  { id: 'faction_envoy', title: 'An envoy with gifts', scene: 'dawn', w: 3,
    cond: () => { if (!G.indep) return null; const f = MAJOR.find(f => !G.factions[f].dead && pstate(f) === 'peace' && (G.rep[f] || 0) >= 0); return f ? { f } : null; },
    text: c => `An envoy of ${FACTIONS[c.f].name} arrives with a chest and a smile. "${leaderOf(c.f).name} admires your company. A small token of friendship."`,
    choices: [
      { label: 'Accept graciously', ok: c => { G.crowns += 100; changeRep(c.f, 8); return '+100 crowns and warmer relations.'; } },
      { label: 'Ask what they really want', check: () => chk(bestBy('resolve'), 'resolve', -5), ok: c => { G.crowns += 180; return `The envoy laughs and doubles the gift: +180 crowns. ${FACTIONS[c.f].short} wants you out of its wars.`; }, fail: c => { changeRep(c.f, -10); return 'The envoy leaves offended, with the chest.'; } },
    ] },
  { id: 'relic_pilgrims', title: 'Pilgrims', scene: 'dawn', w: 4,
    cond: () => G.relic ? { t: nearTownOf() } : null,
    text: c => `Pilgrims from ${c.t.name} have heard the company carries a saint's relic. They kneel in the road and beg to see it.`,
    choices: [
      { label: 'Show them', ok: c => { G.crowns += 30; addDeed(c.t, 10, 0); return 'They weep, pray, and leave 30 crowns in offerings. Your fame grows.'; } },
      { label: 'Keep it hidden', ok: () => 'Relics are not for gawking at.' },
    ] },
  { id: 'crisis_rumour', title: 'News from the front', scene: 'storm', w: 4,
    cond: () => G.crisis && G.crisis.active ? { m: U.pick(alive()) } : null,
    text: c => G.crisis.type === 'horde' ? 'A wounded orc deserter crawls into camp and offers to trade what he knows for his life.' : 'A herbalist claims she can cure the Grey Plague with a tea of bitterroot and salt, for a price.',
    choices: [
      { label: () => G.crisis && G.crisis.type === 'horde' ? 'Spare him and listen' : 'Buy her cure (100 crowns)', ok: () => {
        if (G.crisis.type === 'horde') { for (const p of G.parties) if (p.faction === 'thehorde') p.revealed = true; return 'Every Horde host is now marked on your map.'; }
        G.crowns = Math.max(0, G.crowns - 100); let n = 0; for (const m of alive()) { const b = m.injuries.length; m.injuries = m.injuries.filter(i => !/Plague|Fever/.test(i.name)); n += b - m.injuries.length; } return n ? `It works. ${n} of your people recover.` : 'Nobody is sick, but it\'s good to have.'; } },
      { label: 'Send them away', ok: () => 'You have enough troubles.' },
    ] },
);

/* ---------- three-stage quest chains ---------- */
function questScene(q, m, card) { G.running = false; G.alert = { type: 'quest', id: q.id, card: { title: card.title || q.title, text: card.text, choices: card.choices }, m: m.id }; }
function coastSpot() { for (let i = 0; i < 80; i++) { const y = U.ri(120, 700), x = 1790; if (!isSea(x, y) && isSea(x + 60, y)) return { x, y }; } return { x: 1760, y: 500 }; }

QUESTS.oath = {
  title: m => `${m.name.split(' ')[0]}'s broken oath`,
  eligible: m => (m.traits.includes('loyal') || m.traits.includes('brave')) && m.level >= 3,
  start(q, m) {
    const t = U.pick(G.towns.filter(o => o.kind !== 'keep' && !hostile(o.owner, 'player') && U.dist(o, G.player) > 150)) || U.pick(G.towns);
    q.stage = 0; q.townId = t.id; q.target = { x: t.x, y: t.y }; q.deadline = G.day + 35;
    return { text: `${m.name} receives a letter in a hand they haven't seen in ten years: an old shield-brother, begging them to come to ${t.name}. "I know who sold us out at Harrow Ford."`, choices: [{ label: `Ride for ${t.name}`, ok: () => 'The town is marked on your map.' }] };
  },
  arrive(q, m) {
    if (q.stage === 0) {
      q.stage = 1; q.arrived = false; q.target = null; q.townId = null;
      const pt = randomLand(90), p = addParty({ kind: 'raiders', faction: 'bandits', x: pt.x, y: pt.y, strength: 6, marked: true, name: 'The turncoat\'s band' });
      p.questId = q.id; q.partyId = p.id;
      return { title: 'Too late', text: `The shield-brother is two days buried. The innkeeper hands over his last letter: the man who betrayed them at Harrow Ford now leads a brigand band, ${regionName(pt)}.`, choices: [{ label: 'Hunt him down', ok: () => 'The turncoat\'s band is marked on your map.' }] };
    }
    if (q.stage === 2) {
      G.crowns += 400; changeRep(townById(q.townId).owner, 8); m.traits.includes('hardened') || m.traits.push('hardened'); addHistory(m, 'Brought the Harrow Ford traitor to justice');
      finishQuest(q, 'Justice done, by the book.');
      return { title: 'Justice', text: `The magistrate of ${townById(q.townId).name} hears the whole story and pays the 400-crown bounty. The traitor hangs at noon, publicly and lawfully. ${m.name} watches, and then finally sleeps.`, choices: [{ label: 'Close the book', ok: () => `+400 crowns. ${m.name} is Hardened.` }] };
    }
    return { text: '...', choices: [{ label: 'Go on', ok: () => '' }] };
  },
  complete(q, m) {
    // stage 1 done: the turncoat is beaten. What now?
    q.stage = 2; q.partyId = null;
    const t = nearestTown(G.player, o => o.kind !== 'keep' && !hostile(o.owner, 'player')) || nearestTown(G.player);
    questScene(q, m, { title: 'The turncoat', text: `The turncoat kneels in the mud, bleeding, and begs ${m.name} for his life.`,
      choices: [
        { label: 'Hang him here', ok: () => { changeMood(m, 15); addHistory(m, 'Hanged the Harrow Ford traitor'); for (const o of alive()) if (o.traits.includes('pious')) changeMood(o, -5); finishQuest(q, 'Old debts paid in rope.'); return `${m.name} ties the knot themselves. The quest is over.`; } },
        { label: `Take him to ${t.name} for the bounty`, ok: () => { q.townId = t.id; q.target = { x: t.x, y: t.y }; q.arrived = false; return `${t.name} is marked on your map.`; } },
      ] });
    return { cont: true, msg: 'The turncoat is taken alive.' };
  },
};

QUESTS.drowned = {
  title: () => 'The drowned map',
  eligible: m => (m.bg === 'thief' || m.bg === 'monk' || m.traits.includes('sharp')) && m.level >= 2 && G.day > 20,
  start(q, m) {
    const r = U.pick(G.ruins); q.stage = 0; q.target = { x: r.x, y: r.y }; q.deadline = G.day + 40;
    return { text: `${m.name} has been studying an old sea-chart bought from a fence. "Half of it, anyway. The other half was buried with its owner. In the ruins ${regionName(r)}."`, choices: [{ label: 'Dig it up', ok: () => 'The ruins are marked on your map.' }] };
  },
  arrive(q, m) {
    if (q.stage === 0) {
      return { title: 'The tomb', text: 'A collapsed tomb under the ruins. Something glints under the rubble, and the ceiling groans.',
        choices: [{ label: `Let ${m.name.split(' ')[0]} squeeze in`, check: () => chk(m, 'def', 45),
          ok: () => { this.toCoast(q, m); return 'The other half of the map! It points to a cove on the east coast, where wreckers lurk.'; },
          fail: () => { m.hp = Math.max(1, m.hp - 15); this.toCoast(q, m); return `${m.name} gets the map, and a falling stone to the shoulder. The map points to a cove on the east coast.`; } }] };
    }
    if (q.stage === 2) {
      const it = makeItem(U.pick(['greatsword', 'scale', 'crossbow', 'halberd'])); it.q = 3; G.stash.push(it); G.crowns += 500;
      addHistory(m, 'Found the drowned captain\'s hoard');
      finishQuest(q, 'The drowned hoard is yours.');
      return { title: 'X marks the spot', text: `Under a cairn on the headland: an iron-bound chest. 500 crowns in old coin, and a ${itemName(it).toLowerCase()} wrapped in oilcloth.`, choices: [{ label: 'Take it all', ok: () => `+500 crowns and a ${itemName(it).toLowerCase()}.` }] };
    }
    return { text: '...', choices: [{ label: 'Go on', ok: () => '' }] };
  },
  toCoast(q, m) {
    q.stage = 1; q.target = null; q.arrived = false;
    const pt = coastSpot(), p = addParty({ kind: 'raiders', faction: 'redtide', x: pt.x - 20, y: pt.y, strength: 6, marked: true, name: 'Wreckers of the cove' });
    p.questId = q.id; q.partyId = p.id;
  },
  complete(q, m) {
    q.stage = 2; q.partyId = null;
    const r = G.ruins.slice().sort((a, b) => U.dist(b, G.player) - U.dist(a, G.player))[0];
    q.target = { x: r.x, y: r.y }; q.arrived = false;
    return { cont: true, msg: `Among the wreckers' loot: the map's last clue. The hoard lies by the ruins ${regionName(r)}.` };
  },
};
if (typeof landEventsInstall === 'function') landEventsInstall();
