'use strict';
/* Phase 5: the people who run the towns, and the rumours that travel the roads.
   Notables have a role and a temperament, remember what you do, and grant favours.
   Fame and infamy start where a deed happens and spread to neighbouring towns over days. */

const NOTABLE_ROLES = { mayor: 'Mayor', guildmaster: 'Guildmaster', priest: 'High priest', veteran: 'Old soldier' };
const NOTABLE_TRAITS = {
  greedy: { name: 'Greedy', desc: 'Coin talks. Gifts and bribes go far.' },
  proud: { name: 'Proud', desc: 'Never bribe or threaten them. Respect is earned in deeds.' },
  kind: { name: 'Kind', desc: 'Warms to generosity and hates cruelty.' },
  fearful: { name: 'Fearful', desc: 'Bends quickly to a show of strength.' },
};
const NOTABLE_PERKS = { mayor: 'Provisions are 25% cheaper here', guildmaster: 'Gear in this town costs 15% less', priest: 'Resting here is free', veteran: 'Steadies your town: loyalty rises and the garrison grows' };
const NOTABLE_NAMES = ['Aldo Marr', 'Brenna Hask', 'Corwin Vale', 'Delia Thorne', 'Edmund Grist', 'Fiora Lane', 'Gideon Pell', 'Hanne Cobb', 'Ivor Strand', 'Jessa Wren', 'Konrad Fell', 'Liesl Ashby', 'Magnus Toll', 'Nell Brightwater', 'Osric Fane', 'Petra Quill', 'Rufus Hale', 'Sigrid Moss', 'Tomas Reeve', 'Ursula Crane'];

function genNotables() {
  G.notables = [];
  const used = new Set();
  for (const t of G.towns) {
    if (t.kind === 'keep') continue;
    const roles = t.kind === 'city' ? ['mayor', U.pick(['guildmaster', 'priest'])] : t.kind === 'port' ? ['mayor', 'guildmaster'] : [U.pick(['mayor', 'mayor', 'priest'])];
    for (const role of roles) {
      let name; do { name = U.pick(NOTABLE_NAMES); } while (used.has(name) && used.size < NOTABLE_NAMES.length);
      used.add(name);
      G.notables.push({ id: nid(), townId: t.id, name, role, trait: U.pick(Object.keys(NOTABLE_TRAITS)), opinion: U.ri(-5, 10), met: false, lastFavour: 0, look: newLook('human', 'militia') });
    }
  }
  G.rumor = { fame: {}, infamy: {} };
}
const notablesOf = t => (G.notables || []).filter(n => n.townId === t.id);
function changeOpinion(n, amt) { n.opinion = U.clamp(Math.round(n.opinion + amt), -100, 100); }
const opinionWord = v => v >= 60 ? 'Devoted' : v >= 30 ? 'Friendly' : v > -10 ? 'Wary' : v > -40 ? 'Cold' : 'Hostile';
function notableDiscount(town, role) { return notablesOf(town).some(n => n.role === role && n.opinion >= 50) ? (role === 'mayor' ? 0.75 : 0.85) : 1; }
const freeRest = town => notablesOf(town).some(n => n.role === 'priest' && n.opinion >= 50);

/* Actions in the People tab. Each returns a line describing what happened. */
function befriend(n) {
  if (G.crowns < 40) return 'You cannot afford a proper gift.';
  G.crowns -= 40; n.met = true;
  const d = { kind: 12, greedy: 6, proud: 5, fearful: 8 }[n.trait];
  changeOpinion(n, d);
  return `${n.name} accepts the gift${d >= 10 ? ' warmly' : ''}. (+${d})`;
}
function bribe(n) {
  if (G.crowns < 120) return 'You need 120 crowns for a bribe worth offering.';
  G.crowns -= 120; n.met = true;
  const d = { greedy: 28, fearful: 12, kind: 4, proud: -18 }[n.trait];
  changeOpinion(n, d);
  return d < 0 ? `${n.name} flings the purse back at you. "I am not for sale." (${d})` : `The purse disappears into ${n.name}'s sleeve. (+${d})`;
}
function threaten(n) {
  n.met = true;
  const t = townById(n.townId), k = chk(bestBy('resolve'), 'resolve', n.trait === 'fearful' ? 10 : -15);
  addDeed(t, 0, 8);
  if (n.trait === 'proud') { changeOpinion(n, -25); return `${n.name} does not flinch. "Get out." (-25)`; }
  if (U.ri(1, 100) <= k.p) { const d = n.trait === 'fearful' ? 22 : n.trait === 'kind' ? -6 : 6; changeOpinion(n, d); return `${k.m.name} leans in close. ${n.name} swallows and agrees to cooperate. (${d >= 0 ? '+' : ''}${d})`; }
  changeOpinion(n, -15); changeRep(t.owner, -5);
  return `${n.name} calls the guard. You leave before it gets ugly. (-15)`;
}
/* A personal request: a better-paid contract from the town's board, offered by the notable. */
function askFavour(n) {
  const t = townById(n.townId);
  if (n.opinion < 20) return `${n.name} has nothing for strangers.`;
  if (G.day - n.lastFavour < 8) return `${n.name} has no new work yet. Come back in ${8 - (G.day - n.lastFavour)} days.`;
  if (G.contracts.filter(c => c.status === 'active').length >= 4) return 'You already carry four contracts.';
  const keep = t.board; genBoard(t); const offer = t.board[0]; t.board = keep;
  if (!offer) return `${n.name} shrugs: "Quiet times."`;
  offer.reward = Math.round(offer.reward * 1.6); offer.title = `${n.name}: ${offer.title}`; offer.notable = n.id;
  t.board.unshift(offer);
  const err = acceptContract(t, offer);
  if (err) return err;
  n.lastFavour = G.day;
  return `${n.name} has a personal request: "${offer.title}" for ${offer.reward} crowns. It is in your Contracts tab.`;
}

/* ---------- deeds and rumours ---------- */
function addDeed(at, fame, infamy) {
  if (!G.rumor || !at) return;
  const t = at.id != null && G.towns.includes(at) ? at : nearestTown(at, o => o.kind !== 'keep');
  if (!t) return;
  G.rumor.fame[t.id] = (G.rumor.fame[t.id] || 0) + fame;
  G.rumor.infamy[t.id] = (G.rumor.infamy[t.id] || 0) + infamy;
  for (const n of notablesOf(t)) changeOpinion(n, fame / 4 - infamy / (n.trait === 'kind' ? 2 : 3));
}
function rumorsDaily() {
  if (!G.rumor) return;
  for (const key of ['fame', 'infamy']) {
    const m = G.rumor[key], next = Object.assign({}, m);
    // talk travels one road a day, losing a little in the telling
    for (const [a, b] of roadPairs()) {
      const va = m[a] || 0, vb = m[b] || 0, d = (va - vb) * 0.18;
      next[a] = (next[a] || 0) - d; next[b] = (next[b] || 0) + d;
    }
    for (const k in next) { next[k] *= 0.995; if (Math.abs(next[k]) < 0.05) delete next[k]; }
    G.rumor[key] = next;
  }
  for (const n of G.notables || []) {
    const f = G.rumor.fame[n.townId] || 0, i = G.rumor.infamy[n.townId] || 0;
    changeOpinion(n, (f - i * (n.trait === 'kind' ? 1.5 : 1)) / 220);
  }
}
const fameWord = t => { const f = (G.rumor && G.rumor.fame[t.id]) || 0; return f >= 60 ? 'Famous here' : f >= 20 ? 'Known here' : 'Unheard of here'; };
const infamyWord = t => { const i = (G.rumor && G.rumor.infamy[t.id]) || 0; return i >= 50 ? 'Hated' : i >= 15 ? 'Feared' : ''; };
