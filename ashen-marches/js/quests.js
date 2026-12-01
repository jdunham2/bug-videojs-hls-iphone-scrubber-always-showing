'use strict';
/* Phase 4: personal quests for mercenaries with strong histories, retirement,
   and the hall of legends that remembers everyone who served. */

/* ---------- hall of legends ---------- */
function recordLegend(m, fate) {
  G.legends = G.legends || [];
  if (G.legends.some(l => l.id === m.id)) return;
  G.legends.push({ id: m.id, name: m.name, bg: BACKGROUNDS[m.bg].name, level: m.level, battles: m.battles, kills: m.kills, fate, day: G.day, joined: m.joined, looks: m.looks, gear: mercDoll(m), history: m.history.slice(-5), traits: m.traits.slice() });
}
const canRetire = m => m.alive && (m.level >= 6 || m.battles >= 20) && !m.castellan;
function retireMerc(m) {
  if (!canRetire(m)) return false;
  recordLegend(m, `Retired with honour on day ${G.day}`);
  m.alive = false; m.left = true;
  G.roster = G.roster.filter(x => x !== m);
  for (const o of alive()) { gainXp(o, 60); changeMood(o, 5); addHistory(o, `Learned from ${m.name} before they retired`); }
  gainRenown(15, 'a veteran retiring in glory');
  addLog(`${m.name} hangs up their sword after ${m.battles} battles. The company drinks to them, and the young ones learned plenty.`, 'company', true);
  return true;
}

/* ---------- personal quests ---------- */
const QUESTS = {
  captain: {
    title: m => `${m.name.split(' ')[0]}'s old captain`,
    eligible: m => m.bg === 'deserter' && m.battles >= 3,
    start(q, m) {
      const r = makeRival('valcrest'); r.level = 2; r.met = true; r.name = 'Ser ' + U.pick(['Halvard', 'Aldwin', 'Roderic', 'Edric']) + ' ' + U.pick(LAST);
      const pt = randomLand(80);
      const p = addParty({ kind: 'rival', faction: 'valcrest', x: pt.x, y: pt.y, strength: 6, rivalId: r.id, name: `${r.name}'s men` });
      r.partyId = p.id; q.partyId = p.id; q.rivalId = r.id;
      return { text: `A rider brings ${m.name} a sealed letter. They read it twice, then burn it. "${r.name}. My old captain. He hanged my friends at Harrow Ford and he's coming for me now." The captain's men are hunting the company.`,
        choices: [{ label: 'Then we meet him on our terms', ok: () => { changeMood(m, 10); return `${m.name} nods, jaw set. The captain's band is marked on your map.`; } }] };
    },
    complete(q, m) {
      m.traits = m.traits.filter(t => t !== 'cowardly'); if (!m.traits.includes('hardened')) m.traits.push('hardened');
      changeMood(m, 25); addHistory(m, 'Faced down the captain who hunted them');
      return `${m.name} stands over the captain for a long moment, then walks away lighter. They are Hardened now, and fear the past no more.`;
    },
  },
  inheritance: {
    title: m => `${m.name.split(' ')[0]}'s inheritance`,
    eligible: m => m.bg === 'noble' && m.level >= 3,
    start(q, m) {
      const t = U.pick(G.towns.filter(o => o.kind === 'city' && o.owner !== 'player' && !hostile(o.owner, 'player'))) || U.pick(G.towns);
      q.townId = t.id; q.target = { x: t.x, y: t.y };
      return { text: `News from home: ${m.name}'s father is dead, and a cousin has seized the estate in ${t.name}. "Half of it is mine by law. The other half by blood."`,
        choices: [{ label: `Ride to ${t.name}`, ok: () => `${t.name} is marked on your map.` }] };
    },
    arrive(q, m) {
      const t = townById(q.townId);
      return { title: 'The cousin\'s house', text: `In ${t.name}, the cousin receives you behind six hired swords. "There is a lawyer who could settle this. Or there is the other way."`,
        choices: [
          { label: 'Pay the lawyer (200 crowns)', ok: () => { if (G.crowns < 200) return 'You cannot afford the lawyer. Come back with coin, or with steel.'; G.crowns -= 200; G.crowns += 700; finishQuest(q, 'The court rules for ' + m.name + '. 700 crowns from the estate go into the company chest.'); m.traits.includes('brave') || m.traits.push('brave'); return `The court rules in ${m.name}'s favour. +700 crowns. ${m.name} is Brave now.`; } },
          { label: 'Take it by force', ok: () => { const p = addParty({ kind: 'raiders', faction: 'bandits', x: t.x + 14, y: t.y + 10, strength: 6, marked: true, name: 'The cousin\'s hired blades' }); p.questId = q.id; q.partyId = p.id; q.forced = true; return 'The hired blades step out of the house. They are marked on your map, right outside town.'; } },
        ] };
    },
    complete(q, m) { G.crowns += 900; m.traits.includes('brave') || m.traits.push('brave'); changeMood(m, 20); addHistory(m, 'Took back the family estate'); return `The cousin flees with nothing. +900 crowns from the estate, and ${m.name} is Brave now.`; },
  },
  relic: {
    title: m => `${m.name.split(' ')[0]}'s relic`,
    eligible: m => m.bg === 'monk' || m.traits.includes('pious'),
    start(q, m) {
      const r = U.pick(G.ruins);
      q.target = { x: r.x, y: r.y };
      const p = addParty({ kind: 'camp', faction: 'blight', x: r.x + 6, y: r.y, strength: 5, spawnTimer: 999, name: 'Relic guardians' });
      p.questId = q.id; q.partyId = p.id;
      return { text: `${m.name} has been dreaming of a reliquary buried in the old ruins ${regionName(r)}: the finger-bone of a saint who stopped a plague. "The dead guard it. But it would bless every one of us."`,
        choices: [{ label: 'We go to the ruins', ok: () => 'The ruins are marked on your map. Something waits there.' }] };
    },
    complete(q, m) { G.relic = true; changeMood(m, 30); addHistory(m, 'Recovered the saint\'s relic'); for (const o of alive()) changeMood(o, 5); return `The reliquary is warm to the touch. While the company carries it, every soldier fights with +5 resolve.`; },
  },
  stag: {
    title: m => 'The white stag',
    eligible: m => mstat(m, 'ranged') >= 58 && (m.bg === 'hunter' || m.traits.includes('sharp')),
    start(q, m) {
      let pt = null;
      for (let i = 0; i < 60 && !pt; i++) { const a = Math.random() * 6.28, d = U.ri(120, 260), x = G.player.x + Math.cos(a) * d, y = G.player.y + Math.sin(a) * d; if (x > 40 && y > 40 && x < WORLD_W - 60 && y < WORLD_H - 40 && terrainAt(x, y) === 'forest') pt = { x, y }; }
      q.target = pt || randomLand(60);
      return { text: `${m.name} comes back from scouting pale and grinning. "A white stag. I've heard of them all my life. Tracks lead into the woods ${regionName(q.target)}."`,
        choices: [{ label: 'Go after it', ok: () => 'The woods are marked on your map.' }] };
    },
    arrive(q, m) {
      return { title: 'The white stag', text: `Deep in the trees, in a shaft of light: the stag. It lifts its head and looks straight at ${m.name}.`,
        choices: [
          { label: 'Take the shot', check: () => chk(m, 'ranged', -2), ok: () => { G.crowns += 300; if (!m.traits.includes('sharp')) m.traits.push('sharp'); addHistory(m, 'Brought down the white stag'); finishQuest(q, ''); return `A perfect shot. The pelt fetches 300 crowns, and ${m.name} is Sharp-eyed now.`; }, fail: () => { changeMood(m, -5); finishQuest(q, '', true); return 'The arrow whispers past. The stag is gone, and so is the chance.'; } },
          { label: 'Let it go', ok: () => { changeMood(m, 10); addHistory(m, 'Spared the white stag'); for (const o of alive()) if (o.traits.includes('pious')) changeMood(o, 8); finishQuest(q, ''); return `${m.name} lowers the bow. Some things are worth more alive. The pious nod in approval.`; } },
        ] };
    },
  },
  debt: {
    title: m => `${m.name.split(' ')[0]}'s old debt`,
    eligible: m => m.traits.includes('greedy') || m.bg === 'thief',
    start(q, m) {
      return { text: `A thin man in a good coat finds the camp. "${m.name} owes my employer 150 crowns, plus interest. We can settle it here, or we can settle it later, less pleasantly."`,
        choices: [
          { label: 'Pay it (150 crowns)', ok: () => { if (G.crowns < 150) return 'You cannot cover it. He leaves, promising to return.'; G.crowns -= 150; if (!m.traits.includes('loyal')) m.traits.push('loyal'); changeMood(m, 20); finishQuest(q, ''); return `${m.name} can't quite meet your eye, but they mutter thanks. They are Loyal now.`; } },
          { label: 'Tell him to get lost', ok: () => { changeMood(m, -10); finishQuest(q, ''); if (U.chance(0.4)) { const pt = randomLand(60); const p = addParty({ kind: 'raiders', faction: 'bandits', x: pt.x, y: pt.y, strength: 4, name: 'Debt collectors', marked: true }); return 'He smiles thinly. A few days later, debt collectors are seen on the road. Hostile ones.'; } return 'He leaves. Maybe that is the end of it.'; } },
        ] };
    },
  },
};

function questsDaily() {
  G.quests = G.quests || [];
  const active = G.quests.filter(q => q.status === 'active');
  for (const q of active) {
    const m = mercById(q.mercId);
    if (!m || !m.alive) { q.status = 'failed'; addLog(`The quest "${q.title}" ends with ${q.mercName}.`, 'company'); continue; }
    if (G.day > q.deadline) { q.status = 'failed'; changeMood(m, -15); addLog(`${m.name}'s quest "${q.title}" came to nothing. They are bitter about it.`, 'company', true); }
    if (q.partyId && !partyById(q.partyId) && !q.finishedByBattle) { q.status = 'failed'; addLog(`Someone else settled "${q.title}" before you could.`, 'company'); }
  }
  if (active.length >= 2 || G.day < 8 || !U.chance(0.05) || G.alert) return;
  const taken = new Set(G.quests.map(q => q.mercId + q.type));
  const opts = [];
  for (const m of alive()) for (const k in QUESTS) if (QUESTS[k].eligible(m) && !taken.has(m.id + k) && !active.some(q => q.mercId === m.id)) opts.push([m, k]);
  if (!opts.length) return;
  const [m, k] = U.pick(opts);
  startQuest(m, k);
}
function startQuest(m, k) {
  const Q = QUESTS[k];
  const q = { id: nid(), type: k, mercId: m.id, mercName: m.name, title: Q.title(m), status: 'active', deadline: G.day + 25, started: G.day };
  G.quests.push(q);
  const card = Q.start(q, m);
  q.desc = card.text;
  G.alert = { type: 'quest', id: q.id, card: { title: q.title, text: card.text, choices: card.choices }, m: m.id };
  return q;
}
function finishQuest(q, msg, failed) {
  q.status = failed ? 'failed' : 'done';
  if (!failed) { gainRenown(10, 'a personal quest'); addLog(`Quest complete: ${q.title}. ${msg}`, 'company', true); }
}
/* Hourly: arriving at a quest location opens its next scene. */
function questTick() {
  if (!G.quests || G.alert) return;
  for (const q of G.quests) {
    if (q.status !== 'active' || !q.target || q.arrived) continue;
    if (U.dist(G.player, q.target) < 14) {
      const Q = QUESTS[q.type], m = mercById(q.mercId);
      if (!Q.arrive || !m) continue;
      q.arrived = true;
      const card = Q.arrive(q, m);
      G.running = false;
      G.alert = { type: 'quest', id: q.id, card: { title: card.title || q.title, text: card.text, choices: card.choices }, m: m.id };
      return;
    }
  }
}
/* After a battle: did it settle a quest? */
function questOnBattle(res) {
  if (!res.victory || !G.quests) return null;
  const q = G.quests.find(x => x.status === 'active' && x.partyId === res.partyId);
  if (!q) return null;
  const m = mercById(q.mercId), Q = QUESTS[q.type];
  if (!m || !Q.complete) return null;
  q.finishedByBattle = true;
  const out = Q.complete(q, m);
  if (out && out.cont) { q.finishedByBattle = false; return out.msg; }
  finishQuest(q, out);
  return out;
}
const questTargets = () => (G.quests || []).filter(q => q.status === 'active');
