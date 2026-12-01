'use strict';
/* Phase 7 trade and intrigue: contracts built on the newer systems (escort a caravan with your
   own wagons, stop a Pale Flame preacher, break a vassal host or a hired company) and spies
   placed in towns that report garrisons, prices, boards and faith from afar. */

/* ---------- preachers ---------- */
function spawnPreacher(near) {
  if (G.parties.filter(p => p.kind === 'preacher').length >= 2) return null;
  const from = G.towns.filter(t => t.owner === 'paleflame').sort((a, b) => U.dist(a, near) - U.dist(b, near))[0];
  if (!from) return null;
  return addParty({ kind: 'preacher', faction: 'paleflame', x: from.x + 8, y: from.y + 6, strength: 4, comp: [['flagellant', 3], ['templar', 1], ['pyre_archer', 1]], born: G.day, name: `Preacher ${U.pick(['Odran', 'Mathilde', 'Severin', 'Ysolde', 'Corvus'])} and the faithful` });
}
function preacherAI(p) {
  let t = p.target && townById(p.target.id);
  if (!t || t.owner === 'paleflame' || U.chance(0.002)) {
    const opts = G.towns.filter(o => o.owner !== 'paleflame' && o.kind !== 'keep' && U.dist(o, p) < 500);
    t = opts.sort((a, b) => (faithOf(b) - U.dist(b, p) / 20) - (faithOf(a) - U.dist(a, p) / 20))[0];
    if (!t) { removeParty(p); return; }
    p.target = { type: 'town', id: t.id };
  }
  if (U.dist(p, t) > 18) stepToward(p, t.x, t.y, p.speed);
  else if (G.fmech) { const F = G.fmech.paleflame.faith; F[t.id] = Math.min(100, (F[t.id] || 0) + 0.12); } // preaching, hour by hour
  if (G.day - p.born > 50) removeParty(p);
}
function preacherBeaten(p) {
  if (!G.fmech) return;
  const F = G.fmech.paleflame.faith;
  for (const t of G.towns) if (U.dist(t, p) < 260 && F[t.id]) F[t.id] = Math.max(0, F[t.id] - 40);
  addLog(`With ${p.name.split(' and')[0]} silenced, faith in the Pale Flame wanes in the nearby towns.`, 'world', true);
}

/* ---------- contract offers ---------- */
function intrigueOffers(t, f, offers) {
  const taken = id => G.contracts.some(c => c.targetId === id && c.status === 'active');
  // escort a caravan with your own wagons
  const dests = G.towns.filter(o => o !== t && o.kind !== 'keep' && !hostile(o.owner, 'player') && !hostile(o.owner, f) && U.dist(o, t) > 250 && U.dist(o, t) < 900);
  let rich = null; for (const g of GOOD_KEYS) if (t.stock[g] > 50 && (!rich || t.stock[g] > t.stock[rich])) rich = g;
  if (dests.length && rich && myCaravans().length < MAX_PCARAVANS) {
    const d = U.pick(dests), qty = 20, danger = G.parties.filter(p => hostileToPlayer(p) && p.speed && segDist(p.x, p.y, t.x, t.y, d.x, d.y) < 90).length;
    offers.push({ type: 'escort', destId: d.id, good: rich, qty, title: `Escort ${GOODS[rich].name.toLowerCase()} to ${d.name}`, desc: `${t.name}'s merchants will load ${qty} ${GOODS[rich].name.toLowerCase()} onto wagons flying your banner. Ride with them to ${d.name}: if you stay close, anyone who attacks the caravan has to fight you. ${danger ? `${danger} hostile band${danger > 1 ? 's are' : ' is'} known on the road.` : 'The road is quiet, for now.'} Paid on arrival.`, reward: Math.round(120 + U.dist(t, d) * 0.25 + danger * 40), days: Math.ceil(U.dist(t, d) / 80) + 8, weight: 2 });
  }
  // stop a preacher
  if (f !== 'paleflame' && G.fmech && G.towns.some(o => o.owner === 'paleflame')) {
    const wavering = G.towns.filter(o => o.owner === f && faithOf(o) >= 20);
    let pr = G.parties.find(p => p.kind === 'preacher' && !taken(p.id) && U.dist(p, t) < 650);
    if (!pr && wavering.length && U.chance(0.6)) pr = spawnPreacher(t);
    if (pr) offers.push({ type: 'bounty', targetId: pr.id, preacher: true, title: `Silence ${pr.name.split(' and')[0]}`, desc: `A Pale Flame preacher is turning ${wavering.length ? wavering.map(o => o.name).join(' and ') : 'the villages'} against ${FACTIONS[f].short}. Scatter the faithful ${regionName(pr)} and faith in the Order will wane. The Pale Flame will not thank you.`, reward: Math.round(180 + U.sum(wavering, o => faithOf(o)) * 2), weight: 3 });
  }
  // the dragon
  const dr = G.parties.find(p => p.kind === 'dragon' && !taken(p.id));
  if (dr) offers.push({ type: 'bounty', targetId: dr.id, title: 'Slay the Ashwyrm', desc: `Every town in the Marches has emptied its coffers for this: kill the dragon last seen ${regionName(dr)}. It breathes fire and shrugs off arrows. Bring everyone.`, reward: 900, days: 30, weight: 5 });
  // vassal hosts and hired companies of your issuer's enemies
  for (const p of G.parties) {
    if (!(p.vassal || p.hired) || taken(p.id) || p.faction === f || diplo(f, p.faction) !== 'war' || U.dist(p, t) > 700) continue;
    offers.push({ type: 'war', targetId: p.id, enemy: p.faction, title: p.vassal ? `Break ${p.name.replace("'s vassals", '')}'s vassal host` : `Rout ${p.name.replace(' (Compact coin)', '')}`, desc: p.vassal ? `${p.name} ride for House Valcrest ${regionName(p)}: lancers and knights, fast and proud. Unhorse them and Valcrest's sworn lords will think twice before answering the next call.` : `The Compact bought ${p.name.replace(' (Compact coin)', '')} to do its fighting ${regionName(p)}. Rout them and the Compact's gold is wasted.`, reward: Math.round(260 + p.strength * 24), weight: 3 });
  }
}
function acceptEscort(t, c) {
  if (myCaravans().length >= MAX_PCARAVANS) return 'You already have three caravans on the road.';
  const d = townById(c.destId);
  t.stock[c.good] = Math.max(0, t.stock[c.good] - c.qty);
  const p = addParty({ kind: 'caravan', own: true, escort: c.id, faction: 'player', x: t.x, y: t.y, strength: 4, dest: d.id, home: t.id, cargo: { [c.good]: c.qty }, paid: 0, name: `Escorted caravan to ${d.name}` });
  c.caravanId = p.id;
  G.player.goal = { type: 'party', id: p.id };
  return null;
}
/* Called by caravanArrive / caravanLost for escorted wagons. */
function escortArrived(p, d) {
  const c = G.contracts.find(x => x.id === p.escort && x.status === 'active');
  for (const g in p.cargo) d.stock[g] = Math.min(220, d.stock[g] + p.cargo[g]);
  removeParty(p);
  if (!c) return;
  const near = U.dist(G.player, d) < 140;
  if (!near) c.reward = Math.round(c.reward * 0.6);
  c.status = 'done'; turnIn(c);
  addLog(`The escorted caravan reached ${d.name}${near ? ' with you at its side' : ' on its own (the merchants pay less)'}.`, 'trade', true);
}
function escortLost(p) {
  const c = G.contracts.find(x => x.id === p.escort && x.status === 'active');
  if (c) { c.status = 'failed'; changeRep(c.issuer, -10); addLog(`Contract failed: the caravan you were escorting was taken ${regionName(p)}.`, 'company', true); }
}
/* With the company close by, raiders must go through you: no off-screen auto-battle. */
const escortedNearPlayer = p => p.escort && U.dist(p, G.player) < 70;

/* ---------- spies ---------- */
const SPY_COST = 150, SPY_DAYS = 40;
const spyCost = () => hasCouncil('spymaster') ? SPY_COST / 2 : SPY_COST;
const spyIn = t => (G.spies || []).find(s => s.townId === t.id && s.until > G.day);
function placeSpy(t) {
  if (spyIn(t)) return 'You already have someone in ' + t.name + '.';
  const cost = spyCost(), cap = hasCouncil('spymaster') ? 6 : 4;
  if (G.crowns < cost) return 'A spy costs ' + cost + ' crowns.';
  if ((G.spies || []).filter(s => s.until > G.day).length >= cap) return `You can run ${cap} agents at most.`;
  G.crowns -= cost;
  G.spies = (G.spies || []).filter(s => s.until > G.day).concat({ townId: t.id, until: G.day + SPY_DAYS, name: U.pick(['the tanner\'s widow', 'a one-eyed ostler', 'the bishop\'s clerk', 'a laundress', 'a drunk scribe', 'the gatekeeper\'s nephew']) });
  addLog(`You leave an agent in ${t.name}. Reports will reach you for ${SPY_DAYS} days.`, 'company');
  return null;
}
function spiesDaily() {
  for (const s of G.spies || []) {
    if (s.until <= G.day) continue;
    const t = townById(s.townId);
    for (const p of G.parties) if (hostileToPlayer(p) && U.dist(p, t) < 160) p.revealed = true;
    if (hostile(t.owner, 'player') && U.chance(0.015)) { s.until = G.day; changeRep(t.owner, -5); addLog(`Your agent in ${t.name}, ${s.name}, was caught and hanged.`, 'company', true); }
    if (s.until === G.day + 1) addLog(`Your agent in ${t.name} sends a last report and slips away.`, 'company');
  }
}
function spyReports() {
  const live = (G.spies || []).filter(s => s.until > G.day);
  if (!live.length) return '';
  return `<div class="pbox"><b>Spy reports</b>${live.map(s => {
    const t = townById(s.townId), cheap = GOOD_KEYS.slice().sort((a, b) => priceOf(t, a) / GOODS[a].base - priceOf(t, b) / GOODS[b].base);
    return `<div class="spy"><div class="row sb"><b>${U.esc(t.name)}</b><span class="dim sm">${U.esc(s.name)} · ${s.until - G.day} days</span></div>
      <div class="sm">${FACTIONS[t.owner].short} · garrison ${t.garrison}${t.builds && t.builds.walls ? ' behind stone walls' : ''} · prosperity ${Math.round(t.prosperity)}${t.siege ? ' · <span class="neg">under siege</span>' : ''}${faithOf(t) >= 10 ? ` · faith in the Flame ${Math.round(faithOf(t))}%` : ''}</div>
      <div class="sm dim">Cheap: ${cheap.slice(0, 2).map(g => `${GOODS[g].name} ${priceOf(t, g)}`).join(', ')} · Dear: ${cheap.slice(-2).map(g => `${GOODS[g].name} ${priceOf(t, g)}`).join(', ')}</div>
      ${t.board.length ? `<div class="sm dim">Board: ${t.board.map(o => U.esc(o.title)).join(' · ')}</div>` : ''}</div>`;
  }).join('')}</div>`;
}
function spyBox(t) {
  const s = spyIn(t);
  return `<div class="pbox"><b>Leave an agent</b><p class="dim sm">${s ? `${U.esc(s.name)} reports from here for ${s.until - G.day} more days. Their reports are in the World tab.` : `For ${SPY_COST} crowns someone here will send word for ${SPY_DAYS} days: the garrison, prices, the notice board, and any hostile bands nearby (marked on your map). Agents in enemy towns may be caught.`}</p>${s ? '' : `<button class="btn tiny" id="tSpy" ${G.crowns >= spyCost() ? '' : 'disabled'}>Place an agent (${spyCost()})</button>`}</div>`;
}
