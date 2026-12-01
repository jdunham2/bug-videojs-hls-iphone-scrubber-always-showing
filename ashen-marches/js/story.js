'use strict';
/* Phase 9 companions and story: conversations at camp between friends and rivals, a personal
   ending for every veteran in the epilogue, and three quest chains tied to the dragon, the peasant
   revolt and the sea. */

/* ---------- campfire conversations ---------- */
const first = m => m.name.split(' ')[0];
const TALKS = {
  friend: [
    { when: (a, b) => a.battles >= 5 && b.battles >= 5, text: (a, b) => `${first(a)} and ${first(b)} sit apart from the fire, counting the names of the dead on their fingers. "We'll run out of fingers soon," ${first(b)} says.`,
      choices: [
        { label: 'Join them and drink to the fallen', ok: (a, b) => { bond(a, b, 6); for (const m of alive()) changeMood(m, 3); return 'The whole company ends up there, one name at a time.'; } },
        { label: 'Leave them be', ok: (a, b) => { bond(a, b, 10); return 'Some grief is for two.'; } }] },
    { when: (a, b) => a.level !== b.level, text: (a, b) => { const [hi, lo] = a.level > b.level ? [a, b] : [b, a]; return `${first(lo)} keeps asking ${first(hi)} how they parry an overhead cut. ${first(hi)} pretends to be annoyed, then shows them twelve times.`; },
      choices: [
        { label: 'Let the lesson run late', ok: (a, b) => { const lo = a.level > b.level ? b : a; gainXp(lo, 35); bond(a, b, 5); return `${first(lo)} learns something (+35 experience).`; } },
        { label: 'Send them to sleep', ok: (a, b) => { changeMood(a, 2); changeMood(b, 2); return 'Tomorrow is another march.'; } }] },
    { when: (a, b) => a.bg === 'farmhand' || b.bg === 'farmhand', text: (a, b) => `${first(a.bg === 'farmhand' ? a : b)} talks about the farm they will buy when this is over: three cows, a pear tree, no swords. ${first(a.bg === 'farmhand' ? b : a)} asks to be the one who looks after the pear tree.`,
      choices: [
        { label: 'Promise both a pension from the company', ok: (a, b) => { changeMood(a, 8); changeMood(b, 8); bond(a, b, 4); return 'It costs nothing tonight. They will remember it.'; } },
        { label: 'Laugh with them', ok: (a, b) => { bond(a, b, 6); return 'The pear tree becomes a company joke, and a company dream.'; } }] },
    { when: (a, b) => hasT(a, 'pious') || hasT(b, 'pious'), text: (a, b) => `${first(hasT(a, 'pious') ? a : b)} prays over the fire. Without being asked, ${first(hasT(a, 'pious') ? b : a)} kneels too and mumbles along, wrong words and all.`,
      choices: [
        { label: 'Bow your head with them', ok: (a, b) => { bond(a, b, 6); changeMood(a, 4); changeMood(b, 4); return 'For a moment the camp is quiet.'; } },
        { label: 'Say nothing', ok: (a, b) => { bond(a, b, 3); return 'They finish, and share the last of the bread.'; } }] },
    { when: () => true, text: (a, b) => `${first(a)} has carved a little wooden figure of ${first(b)}, the nose comically large. ${first(b)} pretends to be insulted and keeps it in their pack for good luck.`,
      choices: [
        { label: 'Ask for one of your own', ok: (a, b) => { for (const m of alive()) changeMood(m, 2); bond(a, b, 5); return 'By morning half the company has a little wooden twin.'; } },
        { label: 'Smile and turn in', ok: (a, b) => { bond(a, b, 5); return 'Friendship, carved in pine.'; } }] },
    { when: (a, b) => hasT(a, 'drunkard') || hasT(b, 'drunkard'), text: (a, b) => `${first(hasT(a, 'drunkard') ? a : b)} has found a cask. ${first(hasT(a, 'drunkard') ? b : a)} tries to hide it before the sergeant sees.`,
      choices: [
        { label: 'Confiscate it', ok: (a, b) => { changeMood(hasT(a, 'drunkard') ? a : b, -5); bond(a, b, 3); return 'The cask goes in the wagon. The two of them sulk together, which is its own kind of friendship.'; } },
        { label: 'Pretend you saw nothing', ok: (a, b) => { bond(a, b, 8); changeMood(a, 4); changeMood(b, 4); return 'A long night of singing. Two sore heads at dawn.'; } }] },
  ],
  rival: [
    { when: () => true, text: (a, b) => `${first(a)} accuses ${first(b)} of taking the larger share of the stew. Spoons are raised. Someone is about to lose an eye.`,
      choices: [
        { label: 'Make them serve each other', check: (a) => chk(bestBy('resolve'), 'resolve', 0), ok: (a, b) => { bond(a, b, 12); return 'Grudgingly, they ladle stew into each other\'s bowls. It is a start.'; }, fail: (a, b) => { bond(a, b, -4); changeMood(a, -3); changeMood(b, -3); return 'The stew ends up on the ground and both go to bed hungry.'; } },
        { label: 'Let them fight it out', ok: (a, b) => { a.hp = Math.max(1, a.hp - 6); b.hp = Math.max(1, b.hp - 6); bond(a, b, U.chance(0.5) ? 10 : -6); return 'A short, ugly brawl. Afterwards they sit in silence, bleeding. Hard to say whether anything was settled.'; } }] },
    { when: (a, b) => a.kills !== b.kills, text: (a, b) => { const [hi, lo] = a.kills > b.kills ? [a, b] : [b, a]; return `${first(hi)} has been notching a tally of kills on their scabbard and reading it aloud. ${first(lo)} has had enough of hearing it.`; },
      choices: [
        { label: 'Order the scabbard sanded clean', ok: (a, b) => { const hi = a.kills > b.kills ? a : b; changeMood(hi, -6); bond(a, b, 6); return `${first(hi)} sands it, muttering. The other one looks almost grateful.`; } },
        { label: 'Turn it into a contest', ok: (a, b) => { bond(a, b, -3); changeMood(a, 4); changeMood(b, 4); return 'Now they are both counting. The company finds it hilarious; the enemy will not.'; } }] },
    { when: (a, b) => a.bg === 'noble' || b.bg === 'noble', text: (a, b) => { const n = a.bg === 'noble' ? a : b, o = n === a ? b : a; return `${first(n)} refuses to share a tent with ${first(o)}, "a ${BACKGROUNDS[o.bg].name.toLowerCase()} who eats with their hands".`; },
      choices: [
        { label: 'Put them in the same tent anyway', check: () => chk(bestBy('resolve'), 'resolve', -10), ok: (a, b) => { bond(a, b, 14); return 'By morning they have argued about everything and agreed about one thing: you are a tyrant. It bonds them.'; }, fail: (a, b) => { bond(a, b, -6); return 'Neither sleeps. Both blame you.'; } },
        { label: 'Give the noble their own tent', ok: (a, b) => { const n = a.bg === 'noble' ? a : b; changeMood(n, 6); changeMood(n === a ? b : a, -6); return 'Peace, of a sort. The rest of the company notices who got the tent.'; } }] },
    { when: () => true, text: (a, b) => `${first(b)}'s boots were found full of mud. ${first(a)} denies everything, grinning.`,
      choices: [
        { label: 'Make them clean each other\'s boots', ok: (a, b) => { bond(a, b, 8); return 'It is hard to keep hating someone whose feet you have smelled.'; } },
        { label: 'Dock both their wages', ok: (a, b) => { G.crowns += 10; changeMood(a, -4); changeMood(b, -4); bond(a, b, 4); return 'United in hating your decision. +10 crowns.'; } }] },
  ],
};
function talkPairs() {
  const ms = alive(), out = [];
  for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const a = ms[i], b = ms[j], v = bondOf(a, b);
    if (Math.abs(v) < 30) continue;
    const key = Math.min(a.id, b.id) + '-' + Math.max(a.id, b.id);
    if (G.talks && G.talks[key] && G.day - G.talks[key] < 8) continue;
    out.push({ a, b, type: v >= 30 ? 'friend' : 'rival', key, v });
  }
  return out.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
}
function talkScene(pair) {
  const pool = TALKS[pair.type].filter(s => s.when(pair.a, pair.b));
  const S = pool[(G.day + pair.a.id + pair.b.id) % pool.length];
  G.talks = G.talks || {}; G.talks[pair.key] = G.day;
  const a = pair.a, b = pair.b;
  return { title: pair.type === 'friend' ? 'By the fire' : 'Words at the fire', scene: 'night', text: () => S.text(a, b),
    choices: S.choices.map(ch => ({ label: ch.label, check: ch.check ? () => ch.check(a, b) : null, ok: () => ch.ok(a, b), fail: ch.fail ? () => ch.fail(a, b) : null })) };
}
function talkBox() {
  const pairs = talkPairs().slice(0, 4);
  return `<div class="pbox"><b>Talk by the fire</b><p class="dim sm">Friends and rivals in the company have something to say to each other. One conversation per pair every few days.</p>
    <div class="acts">${pairs.map((p, i) => `<button class="btn tiny" data-talk="${i}">${U.esc(first(p.a))} ${p.type === 'friend' ? '&amp;' : 'vs'} ${U.esc(first(p.b))}</button>`).join('') || '<span class="dim sm">Nobody is close enough, or angry enough, to talk tonight.</span>'}</div></div>`;
}
function openTalk(i) {
  const p = talkPairs()[i]; if (!p) return;
  UI.closeAll();
  UI.showEvent(talkScene(p), { m: p.a, b: p.b });
}

/* ---------- personal endings for the epilogue ---------- */
function personalEnding(m) {
  const n = m.name, k = m.kills || 0;
  if (m.house) return `${n} founded ${m.house}. Their grandchildren still argue about whether the family began with a sellsword.`;
  { const t = G.towns.find(o => o.castellan === m.id); if (t || m.castellan) return `${n} stayed on as castellan of ${t ? t.name : 'a town'}, and governed it more fairly than any lord before.`; }
  if (typeof captainOf === 'function' && captainOf() === m) return `${n} led ${G.company} to the end, and never once let anyone call them "my lord".`;
  if (typeof councilOf === 'function') for (const r of Object.keys(COUNCIL)) if (councilOf(r) === m) return `${n} served on the royal council as ${COUNCIL[r].name.toLowerCase()}, and wrote a memoir that nobody believed.`;
  const friends = friendsOf(m);
  if (hasT(m, 'drunkard')) return `${n} opened a tavern called The Broken Shield and drank most of its stock.`;
  if (hasT(m, 'pious')) return `${n} took holy orders and spent the rest of their days tending the graves of the company's dead.`;
  if (hasT(m, 'greedy')) return `${n} took their share and bought a counting-house; they died rich, and very few people came to the funeral.`;
  if (hasT(m, 'haunted')) return `${n} never slept well again. They left one night without a word, and the company kept their bedroll for a year.`;
  if (friends.length) return `${n} retired with ${first(friends[0])}, to a farm with a pear tree, exactly as they had joked by so many fires.`;
  const byBg = {
    farmhand: [`${n} went home to the fields and planted barley over an old battlefield.`, `${n} married a miller's child and never picked up a sword again, except to kill rats.`],
    hunter: [`${n} vanished into the deep woods, and hunters still leave a cup of ale out for them.`, `${n} became a royal forester and hanged poachers with a heavy heart.`],
    deserter: [`${n} was pardoned at last, and pinned the pardon over the hearth beside the sword.`, `${n} went back to the army they once ran from, and rose to captain.`],
    sellsword: [`${n} kept selling the sword. ${k > 20 ? 'The songs about them got longer.' : 'One day the songs stopped.'}`, `${n} drilled recruits for a city watch and told the same war stories for thirty years.`, `${n} sailed south with another company, and sent one letter home, unsigned.`, `${n} bought an inn on the old road and kept a sword behind the bar, just in case.`],
    thief: [`${n} became the most respectable fence in the Marches, which is not saying much.`, `${n} picked one last lock, a duke's treasury, and was never caught or seen again.`],
    noble: [`${n} bought back the family estate and hung the company banner in the great hall.`, `${n} sat in a lords' council and voted against every war, having seen enough of them.`],
    brawler: [`${n} ran a fighting pit and never lost a bout in it.`, `${n} became a blacksmith, and the best at bending horseshoes for a bet.`],
    monk: [`${n} returned to the monastery and wrote the company's history in red ink.`, `${n} founded a hospice for old soldiers on the road to Greywatch.`],
  };
  const opts = byBg[m.bg];
  if (opts) return opts[m.id % opts.length];
  return `${n} walked away from the company with ${k} kills behind them and never spoke of it again.`;
}
function personalEndings() {
  const vets = alive().filter(m => m.level >= 3 || m.battles >= 5).sort((a, b) => b.level - a.level).slice(0, 8);
  const houses = (G.legends || []).filter(l => /^Founded House/.test(l.fate));
  const lines = [], used = new Set();
  for (const m of vets) { let l = personalEnding(m); const tail = l.slice(m.name.length); if (used.has(tail)) l = `${m.name} walked away from the company with ${m.kills || 0} kills behind them and never spoke of it again.`; used.add(tail); lines.push(l); }
  for (const h of houses.slice(0, 3)) lines.push(`${h.name} ${h.fate.charAt(0).toLowerCase() + h.fate.slice(1).replace(/ on day \d+/, '')}; the house endures.`);
  return lines;
}

/* ---------- quest chains: the dragon, the revolt, the sea ---------- */
QUESTS.wyrm = {
  title: () => 'The Wyrmbane',
  eligible: m => m.level >= 3 && G.wevent && G.wevent.key === 'dragon' && G.wevent.active,
  start(q, m) {
    const t = U.pick(G.towns.filter(o => (o.kind === 'mine' || o.kind === 'city') && !hostile(o.owner, 'player'))) || U.pick(G.towns);
    q.stage = 0; q.townId = t.id; q.target = { x: t.x, y: t.y }; q.deadline = G.day + 45;
    return { text: `${m.name} has been asking every tinker and drunk about the Ashwyrm. One name keeps coming up: an old dragon-scholar in ${t.name} who claims to know how the last one died, two hundred years ago.`, choices: [{ label: `Ride to ${t.name}`, ok: () => 'The scholar\'s town is marked on your map.' }] };
  },
  arrive(q, m) {
    if (q.stage === 0) {
      return { title: 'The dragon-scholar', text: 'The scholar is blind and very old. "Black iron, quenched in salt. Only that bites through its belly-scales. Bring me iron, or coin for it, and I will have the smith make you a Wyrmbane."',
        choices: [
          { label: G.cargo.iron >= 4 ? 'Hand over 4 iron' : 'Pay 250 crowns for iron', ok: () => { if (G.cargo.iron >= 4) G.cargo.iron -= 4; else G.crowns = Math.max(0, G.crowns - 250); return this.forge(q, m); } },
          { label: 'Ask the scholar to trust you for it', check: () => chk(m, 'resolve', -5), ok: () => this.forge(q, m), fail: () => { G.crowns = Math.max(0, G.crowns - 350); return 'The scholar laughs and names a higher price. 350 crowns later: ' + this.forge(q, m); } }] };
    }
    return { text: '...', choices: [{ label: 'Go on', ok: () => '' }] };
  },
  forge(q, m) {
    const it = Object.assign(makeItem('spear'), { q: 3, unique: { name: 'Wyrmbane', mods: { melee: 6 }, desc: '+6 melee; forged to kill a dragon', from: 'the dragon-scholar' } });
    G.stash.push(it);
    q.stage = 1; q.target = null; q.arrived = false; q.townId = null;
    let p = G.wevent && G.wevent.key === 'dragon' && partyById(G.wevent.partyId);
    if (!p) { const pt = randomLand(120); p = addParty({ kind: 'dragon', faction: 'beasts', x: pt.x, y: pt.y, strength: 14, name: 'The Ashwyrm\'s mate', revealed: true }); }
    p.marked = true; q.partyId = p.id; p.questId = q.id;
    return `The Wyrmbane is yours: a black spear that smells of salt. The dragon is marked on your map.`;
  },
  complete(q, m) {
    G.crowns += 300; gainRenown(30, 'slaying a dragon with the Wyrmbane');
    m.traits.includes('brave') || m.traits.push('brave'); addHistory(m, 'Slew a dragon with the Wyrmbane');
    return `The dragon is dead. ${m.name} pulls the Wyrmbane from its belly, and is Brave now. The towns pay a 300-crown bounty on top of the hoard.`;
  },
};
QUESTS.rebel = {
  title: () => 'The blacksmith\'s rising',
  eligible: m => m.level >= 2 && (m.bg === 'farmhand' || m.bg === 'thief' || m.bg === 'brawler') && G.wevent && G.wevent.key === 'revolt' && G.wevent.active,
  start(q, m) {
    const t = G.towns.find(o => o.revolt) || G.towns.filter(o => o.kind !== 'keep').sort((a, b) => (a.loyalty ?? 60) - (b.loyalty ?? 60))[0];
    q.stage = 0; q.townId = t.id; q.target = { x: t.x, y: t.y }; q.deadline = G.day + 35;
    return { text: `${m.name} grew up poor and has heard about the rising in ${t.name}. "That blacksmith, Hesk. He's the real thing. Let's at least hear him out."`, choices: [{ label: `Go to ${t.name}`, ok: () => `${t.name} is marked on your map.` }] };
  },
  arrive(q, m) {
    const t = townById(q.townId);
    if (q.stage === 0) {
      return { title: 'Hesk Burnface', text: `Hesk the blacksmith receives you in a barn full of pitchforks. "The lord's punitive column is two days out. Help us break it, and ${t.name} will remember ${G.company}. Or sell us out; I hear they pay well."`,
        choices: [
          { label: 'Break the punitive column', ok: () => { const pt = randomLand(60); const f = MAJOR.includes(t.owner) ? t.owner : 'bandits'; const p = addParty({ kind: 'patrol', faction: f, x: (t.x + pt.x) / 2, y: (t.y + pt.y) / 2, strength: 8, marked: true, name: 'The punitive column' }); p.questId = q.id; q.partyId = p.id; q.side = 'rebels'; q.stage = 1; q.target = null; return 'The punitive column is marked on your map.'; } },
          { label: 'Sell them out to the lord', ok: () => { const p = addParty({ kind: 'raiders', faction: 'bandits', x: t.x + 16, y: t.y + 12, strength: 7, marked: true, name: 'Hesk\'s rebels' }); p.questId = q.id; q.partyId = p.id; q.side = 'lord'; q.stage = 1; q.target = null; changeMood(m, -15); return `${m.name} will not look at you. The rebels are marked on your map.`; } }] };
    }
    return { text: '...', choices: [{ label: 'Go on', ok: () => '' }] };
  },
  complete(q, m) {
    const t = townById(q.townId);
    q.stage = 2; q.partyId = null;
    if (q.side === 'rebels') {
      questScene(q, m, { title: 'The rising wins', text: `The column is broken. In ${t.name}, Hesk offers ${G.company} the town's thanks, and its future.`,
        choices: [
          { label: G.indep ? `Take ${t.name} under your banner` : 'Ask for a share of the lord\'s strongbox', ok: () => { if (G.indep && t.owner !== 'player') { captureTown(t); t.loyalty = 80; finishQuest(q, `${t.name} chose your banner.`); return `${t.name} raises your banner of its own free will.`; } G.crowns += 450; finishQuest(q, '450 crowns from the strongbox.'); return '+450 crowns. The town will remember.'; } },
          { label: 'Leave the town to its people', ok: () => { t.loyalty = 90; t.revolt = 0; addDeed(t, 20, 0); changeMood(m, 20); gainRenown(15, 'freeing a town'); finishQuest(q, 'The town is free.'); return `${t.name} governs itself for a while. ${m.name} has never been prouder of the company.`; } }] });
      return { cont: true, msg: 'The punitive column is broken.' };
    }
    G.crowns += 500; if (MAJOR.includes(t.owner)) changeRep(t.owner, 15); t.revolt = 0;
    finishQuest(q, 'The rising is crushed.');
    return `The rebels are scattered and Hesk hangs. ${FACTIONS[t.owner].short} pays 500 crowns. Some of the company will not forget what you did.`;
  },
};
QUESTS.tide = {
  title: () => 'The Gull-Queen\'s charts',
  eligible: m => m.level >= 2 && !!G.ship && G.day > 20,
  start(q, m) {
    const hs = harbours().filter(o => !hostile(o.owner, 'player'));
    const t = hs.sort((a, b) => U.dist(b, G.player) - U.dist(a, G.player))[0] || U.pick(G.towns);
    q.stage = 0; q.townId = t.id; q.target = { x: t.x, y: t.y }; q.deadline = G.day + 40;
    return { text: `A sailor on the ${G.ship ? G.ship.name : 'docks'} tells ${m.name} about the Gull-Queen, a corsair who sank with a hold full of silver. A chart-seller in ${t.name} claims to have her route.`, choices: [{ label: `Make for ${t.name}`, ok: () => `${t.name} is marked on your map.` }] };
  },
  arrive(q, m) {
    if (q.stage === 0) {
      return { title: 'The chart-seller', text: 'The chart-seller unrolls a stained map. "The Gull-Queen\'s old crew still sail her route, and they will kill for this. 150 crowns."',
        choices: [{ label: 'Pay for the charts (150 crowns)', ok: () => { G.crowns = Math.max(0, G.crowns - 150); return this.toCrew(q, m); } },
          { label: `Let ${first(m)} haggle`, check: () => chk(m, 'resolve', 0), ok: () => this.toCrew(q, m), fail: () => { G.crowns = Math.max(0, G.crowns - 250); return 'The price went up. 250 crowns later: ' + this.toCrew(q, m); } }] };
    }
    if (q.stage === 2) {
      grantLegend('tidewarden', 'from the Gull-Queen\'s wreck'); G.crowns += 400;
      addHistory(m, 'Raised the Gull-Queen\'s silver');
      finishQuest(q, 'The Gull-Queen\'s silver is yours.');
      return { title: 'The wreck', text: 'At low tide the wreck shows its ribs. Divers bring up 400 crowns in tarnished silver, and a sea-chest with gear no corsair could have afforded honestly.', choices: [{ label: 'Haul it aboard', ok: () => '+400 crowns and a legendary piece of the Tidewarden Gear.' }] };
    }
    return { text: '...', choices: [{ label: 'Go on', ok: () => '' }] };
  },
  toCrew(q, m) {
    q.stage = 1; q.target = null; q.arrived = false;
    const pt = coastSpot(), p = addParty({ kind: 'raiders', faction: 'redtide', x: pt.x - 20, y: pt.y, strength: 7, marked: true, name: 'The Gull-Queen\'s old crew' });
    p.questId = q.id; q.partyId = p.id;
    return 'The charts are yours, and the old crew has noticed. They are marked on your map.';
  },
  complete(q, m) {
    q.stage = 2; q.partyId = null;
    const t = G.towns.filter(o => coastalTowns().includes(o)).sort((a, b) => U.dist(b, G.player) - U.dist(a, G.player))[0] || G.towns[0];
    q.target = { x: t.x, y: t.y }; q.arrived = false;
    return { cont: true, msg: `The crew is beaten. Their captain's log marks the wreck off ${t.name}.` };
  },
};
