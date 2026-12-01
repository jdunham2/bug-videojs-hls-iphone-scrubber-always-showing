'use strict';
/* Phase 10 living towns: towns that visibly grow and decline (new houses on the outskirts, or
   ruins), notables who stand for election as reeve, fairs and festivals you can attend, and a
   three-part local story in every town, told through its own troubles. */

/* ---------- growth and decline ---------- */
/* Stage -1 is ruin, 0 is the town as built, 1–3 add rings of new houses. Hysteresis keeps a town
   from flickering between stages as prosperity wobbles. */
function stageFor(p) { return p < 18 ? -1 : Math.min(3, Math.floor((p - 18) / 20)); }
function townStage(t) { return t.stage == null ? stageFor(t.prosperity) : t.stage; }
function growthDaily() {
  for (const t of G.towns) {
    if (t.kind === 'keep') continue;
    const cur = townStage(t), want = stageFor(t.prosperity);
    if (want === cur) { t.stage = cur; continue; }
    // move one stage at a time, and only when clearly past the threshold
    const edge = want > cur ? 18 + (cur + 1) * 20 + 3 : (cur === 0 ? 18 - 3 : 18 + cur * 20 - 3);
    if (want > cur ? t.prosperity < edge : t.prosperity > edge) continue;
    t.stage = cur + (want > cur ? 1 : -1);
    if (t.stage > cur) addLog(t.stage === 0 ? `${t.name} is rebuilt from its ruins.` : `${t.name} is growing: new houses rise on its outskirts.`, 'world', t.owner === 'player');
    else addLog(t.stage === -1 ? `${t.name} has fallen into ruin. Half its houses stand empty and roofless.` : `${t.name} is shrinking; houses on its edge stand empty.`, 'world', t.owner === 'player');
  }
}

/* ---------- elections ---------- */
const REEVE_EFFECTS = {
  kind: { desc: 'loyalty rises, +0.3 a day', loyalty: 0.3 },
  greedy: { desc: 'taxes +10%, prosperity -0.1 a day', tax: 1.1, prosperity: -0.1 },
  proud: { desc: 'the garrison grows by 2', garrison: 2 },
  fearful: { desc: 'prosperity +0.15 a day, but the garrison shrinks by 1', prosperity: 0.15, garrison: -1 },
};
const ELECTION_EVERY = 60;
function electionsDaily() {
  for (const t of G.towns) {
    if (t.kind === 'keep' || t.revolt) continue;
    const ns = notablesOf(t);
    if (!ns.length) continue;
    if (!t.election && G.day >= (t.nextElection || ((t.id * 7) % ELECTION_EVERY) + 20)) {
      // a challenger stands against the town's notables
      const challenger = { id: nid(), name: U.pick(NOTABLE_NAMES), trait: U.pick(Object.keys(NOTABLE_TRAITS)), challenger: true };
      const cands = ns.slice(0, 2).map(n => ({ id: n.id, name: n.name, trait: n.trait })).concat(challenger);
      t.election = { day: G.day + 7, cands, backed: null, votes: Object.fromEntries(cands.map(c => [c.id, U.ri(20, 40)])) };
      if (t.owner === 'player' || U.dist(t, G.player) < 300) addLog(`${t.name} will choose a reeve on day ${t.election.day}: ${cands.map(c => c.name).join(', ')} are standing.`, 'world');
    }
    const E = t.election;
    if (E && G.day >= E.day) {
      const win = E.cands.slice().sort((a, b) => (E.votes[b.id] + U.ri(0, 25)) - (E.votes[a.id] + U.ri(0, 25)))[0];
      setReeve(t, win, E.backed === win.id);
      t.election = null; t.nextElection = G.day + ELECTION_EVERY;
    }
  }
}
function setReeve(t, c, backedByYou) {
  const old = t.reeve;
  if (old && REEVE_EFFECTS[old.trait] && REEVE_EFFECTS[old.trait].garrison) t.garrison = Math.max(1, t.garrison - REEVE_EFFECTS[old.trait].garrison);
  t.reeve = { name: c.name, trait: c.trait, since: G.day, backed: !!backedByYou };
  const R = REEVE_EFFECTS[c.trait]; if (R.garrison) t.garrison = Math.max(1, t.garrison + R.garrison);
  const n = (G.notables || []).find(x => x.id === c.id); if (n && backedByYou) changeOpinion(n, 25);
  addLog(`${c.name} (${NOTABLE_TRAITS[c.trait].name.toLowerCase()}) is elected reeve of ${t.name}${backedByYou ? ', with your backing' : ''}: ${R.desc}.`, 'world', t.owner === 'player' || backedByYou);
}
/* Back a candidate: 120 crowns for the campaign, worth a good many votes. */
function backCandidate(t, id) {
  const E = t.election; if (!E || E.backed) return 'You have already backed someone.';
  if (G.crowns < 120) return 'A campaign costs 120 crowns.';
  G.crowns -= 120; E.backed = id; E.votes[id] += 30;
  return null;
}
function reeveDaily() {
  for (const t of G.towns) {
    const R = t.reeve && REEVE_EFFECTS[t.reeve.trait]; if (!R) continue;
    if (R.loyalty && t.owner === 'player') t.loyalty = Math.min(100, (t.loyalty || 50) + R.loyalty);
    if (R.prosperity) t.prosperity = U.clamp(t.prosperity + R.prosperity, 5, 100);
  }
}
const reeveTaxMult = t => t.reeve && REEVE_EFFECTS[t.reeve.trait] && REEVE_EFFECTS[t.reeve.trait].tax || 1;

/* ---------- fairs and festivals ---------- */
const FAIRS = {
  fair: { name: 'Market fair', desc: 'Traders from across the Marches: rare goods at good prices.' },
  festival: { name: 'Harvest festival', desc: 'Dancing, drink and a tourney on the green.' },
};
function fairsDaily() {
  for (const t of G.towns) {
    if (t.kind === 'keep' || t.siege || t.plague || t.revolt) continue;
    if (!t.fair && G.day >= (t.nextFair || ((t.id * 11) % 50) + 15) && U.chance(0.08)) {
      t.fair = { kind: t.prosperity > 55 || t.kind === 'city' || t.kind === 'port' ? U.pick(['fair', 'festival']) : 'festival', day: G.day + 4, until: G.day + 7 };
      if (U.dist(t, G.player) < 350 || t.owner === 'player') addLog(`${t.name} will hold a ${FAIRS[t.fair.kind].name.toLowerCase()} from day ${t.fair.day} to day ${t.fair.until - 1}.`, 'world');
    }
    if (t.fair && G.day >= t.fair.until) { t.fair = null; t.nextFair = G.day + U.ri(45, 80); }
  }
}
const fairOn = t => t.fair && G.day >= t.fair.day && G.day < t.fair.until;
function fairCard(t) {
  const F = t.fair; F.attended = true;
  if (F.kind === 'fair') return { title: `${t.name} market fair`, scene: 'dawn', text: () => `Stalls fill the square in ${t.name}: southern steel, salt fish, spices, a man selling a bear. Merchants who came a long way want to go home with lighter wagons.`,
    choices: [
      { label: 'Buy a fine weapon at the smiths\' row (40% off)', ok: () => { const it = makeItem(U.pick(['sword', 'axe', 'spear', 'crossbow', 'mace'])); it.q = 2; const price = Math.round(itemValue(it) * 0.6); if (G.crowns < price) return `It costs ${price} crowns. You cannot afford it.`; G.crowns -= price; G.stash.push(it); return `A ${itemName(it).toLowerCase()} for ${price} crowns. It is in the stash.`; } },
      { label: 'Fill the wagons with cheap goods', ok: () => { const g = U.pick(GOOD_KEYS); const n = Math.min(8, Math.max(0, cargoCap() - cargoUsed())); const price = Math.round(priceOf(t, g) * 0.5) * n; if (!n) return 'Your wagons are full.'; if (G.crowns < price) return 'You cannot afford it.'; G.crowns -= price; G.cargo[g] += n; return `${n} ${GOODS[g].name.toLowerCase()} at half price (${price} crowns).`; } },
      { label: 'Let the company spend its wages', ok: () => { for (const m of alive()) changeMood(m, 6); return 'Trinkets, sweets and fortune-tellers. Everyone comes back happy and poorer.'; } }] };
  return { title: `${t.name} harvest festival`, scene: 'dawn', text: () => `${t.name} is celebrating the harvest: garlands on every door, a barrel on every corner, and a tourney on the green with a purse of 200 crowns.`,
    choices: [
      { label: 'Enter the tourney', check: () => chk(bestBy('melee'), 'melee', -5), ok: () => { const m = bestBy('melee'); G.crowns += 200; gainRenown(12, 'winning a festival tourney'); addHistory(m, `Won the ${t.name} tourney`); changeMood(m, 15); addDeed(t, 6, 0); return `${m.name} unhorses everyone and takes the purse. +200 crowns.`; }, fail: () => { const m = bestBy('melee'); m.hp = Math.max(1, m.hp - 10); changeMood(m, -5); return `${m.name} is knocked flat in the second round. The crowd loves it anyway.`; } },
      { label: 'Drink with the townsfolk', ok: () => { for (const m of alive()) changeMood(m, 8); for (const n of notablesOf(t)) changeOpinion(n, 6); if (t.owner === 'player') t.loyalty = Math.min(100, (t.loyalty || 50) + 5); return 'The company dances badly and is loved for it.'; } },
      { label: 'Give alms to the poor (60 crowns)', ok: () => { if (G.crowns < 60) return 'Your purse is too thin for charity.'; G.crowns -= 60; addDeed(t, 10, 0); for (const n of notablesOf(t)) if (n.trait === 'kind') changeOpinion(n, 15); if (MAJOR.includes(t.owner)) changeRep(t.owner, 4); return 'The priests bless the company by name from the steps.'; } }] };
}
function fairBox(t) {
  if (!t.fair) return '';
  const F = t.fair, on = fairOn(t);
  return `<div class="pbox"><b>${FAIRS[F.kind].name}</b> <span class="dim sm">${on ? `on until day ${F.until - 1}` : `from day ${F.day}`}. ${FAIRS[F.kind].desc}</span>${on && !F.attended ? ' <button class="btn tiny" id="tFair">Attend</button>' : F.attended ? ' <span class="dim sm">(attended)</span>' : ''}</div>`;
}
function electionBox(t) {
  const E = t.election, R = t.reeve;
  let h = R ? `<div class="sm">Reeve: <b>${U.esc(R.name)}</b> (${NOTABLE_TRAITS[R.trait].name.toLowerCase()}, since day ${R.since}): ${REEVE_EFFECTS[R.trait].desc}.</div>` : '';
  if (E) h += `<div class="sm">Election on day ${E.day}: ${E.cands.map(c => `<span>${U.esc(c.name)} <span class="dim">(${NOTABLE_TRAITS[c.trait].name.toLowerCase()}${c.challenger ? ', challenger' : ''})</span>${E.backed ? (E.backed === c.id ? ' <b>✓ your candidate</b>' : '') : ` <button class="btn tiny" data-back="${c.id}">Back (120)</button>`}</span>`).join(' · ')}</div>`;
  return h ? `<div class="pbox"><b>Town government</b>${h}</div>` : '';
}

/* ---------- local stories: three troubles, one after another ---------- */
QUESTS.local = {
  title: () => 'Local troubles',
  eligible: () => false, // only ever started from a town
  start(q, m) {
    const t = townById(q.townId); q.stage = 0; q.deadline = G.day + 45; q.title = `The troubles of ${t.name}`;
    const pt = nearLand(t, 60, 120), p = addParty({ kind: 'raiders', faction: 'beasts', x: pt.x, y: pt.y, strength: 5, marked: true, name: `The ${t.name} wolf pack` });
    p.questId = q.id; q.partyId = p.id;
    return { text: `The reeve of ${t.name} wrings their cap. "First the wolves took the sheep. Then the shepherd's boy. Rid us of them and there is more you should hear."`, choices: [{ label: 'Hunt the pack', ok: () => 'The wolf pack is marked on your map.' }] };
  },
  complete(q, m) {
    const t = townById(q.townId);
    if (q.stage === 0) {
      q.stage = 1;
      const pt = nearLand(t, 80, 160), p = addParty({ kind: 'raiders', faction: 'bandits', x: pt.x, y: pt.y, strength: 7, marked: true, name: 'Red Osk\'s band' });
      p.questId = q.id; q.partyId = p.id;
      return { cont: true, msg: `The pack is dead, but the wolves were driven down from the hills by Red Osk's brigands, who have been squeezing ${t.name} for a year. Their camp is marked on your map.` };
    }
    if (q.stage === 1) {
      q.stage = 2;
      const pt = nearLand(t, 140, 220), p = addParty({ kind: 'raiders', faction: 'bandits', x: pt.x, y: pt.y, strength: 8, marked: true, target: { type: 'town', id: t.id }, name: 'Osk\'s brothers, out for revenge' });
      p.questId = q.id; q.partyId = p.id;
      return { cont: true, msg: `Red Osk is dead. His brothers have sworn to burn ${t.name} for it, and they are already on the road. Catch them before they reach the town.` };
    }
    q.partyId = null;
    questScene(q, m, { title: `${t.name} is grateful`, text: `${t.name} turns out to cheer the company. The reeve presses a heavy purse into your hands, and the smith offers to forge something special.`,
      choices: [
        { label: 'Take the purse (500 crowns)', ok: () => { G.crowns += 500; this.reward(q, t); return '+500 crowns, and the town will remember you.'; } },
        { label: 'Take the smith\'s masterwork', ok: () => { const it = makeItem(U.pick(['greatsword', 'halberd', 'scale', 'kite'])); it.q = 3; G.stash.push(it); this.reward(q, t); return `A masterwork ${ITEMS[it.base].name.toLowerCase()}, with the town's mark on it.`; } }] });
    return { cont: true, msg: `Osk's brothers are scattered. ${t.name} is safe.` };
  },
  reward(q, t) {
    t.prosperity = Math.min(100, t.prosperity + 8); addDeed(t, 20, 0);
    for (const n of notablesOf(t)) changeOpinion(n, 20);
    if (MAJOR.includes(t.owner)) changeRep(t.owner, 8);
    if (t.owner === 'player') t.loyalty = Math.min(100, (t.loyalty || 50) + 15);
    t.storyDone = G.day;
    finishQuest(q, `${t.name}'s troubles are over.`);
  },
};
function nearLand(t, r0, r1) {
  for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = U.ri(r0, r1), x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r; if (x > 30 && y > 30 && x < WORLD_W - 40 && y < WORLD_H - 30 && !isSea(x, y) && !inRidge(x, y)) return { x, y }; }
  return { x: t.x + 30, y: t.y + 20 };
}
const canHearTroubles = t => t.kind !== 'keep' && !hostile(t.owner, 'player') && !t.storyDone && !(G.quests || []).some(q => q.type === 'local' && q.townId === t.id && q.status === 'active') && G.day >= (t.storyFrom || 10);
function startLocalStory(t) {
  const m = (typeof captainOf === 'function' && captainOf()) || alive()[0]; if (!m || !canHearTroubles(t)) return null;
  const Q = QUESTS.local;
  const q = { id: nid(), type: 'local', mercId: m.id, mercName: m.name, townId: t.id, title: `The troubles of ${t.name}`, status: 'active', deadline: G.day + 45, started: G.day };
  G.quests = G.quests || []; G.quests.push(q);
  const card = Q.start(q, m); q.desc = card.text;
  G.alert = { type: 'quest', id: q.id, card: { title: q.title, text: card.text, choices: card.choices }, m: m.id };
  return q;
}
function storyBox(t) {
  if (t.kind === 'keep' || hostile(t.owner, 'player')) return '';
  const q = (G.quests || []).find(x => x.type === 'local' && x.townId === t.id && x.status === 'active');
  if (q) return `<div class="pbox sm"><b>${U.esc(q.title)}</b> · part ${q.stage + 1} of 3 under way.</div>`;
  if (t.storyDone) return `<div class="pbox sm dim">You settled ${U.esc(t.name)}'s troubles on day ${t.storyDone}.</div>`;
  return `<div class="pbox row sb wrap"><span><b>Local troubles</b> <span class="dim sm">The reeve looks like they want to ask for help.</span></span><button class="btn tiny" id="tStory" ${canHearTroubles(t) ? '' : 'disabled'}>Hear them out</button></div>`;
}

function townsDaily() {
  growthDaily();
  electionsDaily();
  reeveDaily();
  fairsDaily();
}
