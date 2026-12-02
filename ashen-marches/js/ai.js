'use strict';
/* Phase 11 smarter AI: houses plan campaigns against several towns in a row, trust each other
   (or not) and break alliances when trust runs out, sign treaties with each other through the
   same treaty kinds the player uses, and judge when to fight or run with the same rule as the
   play-through bot. */

/* ---------- fight or flee: one rule for the bot and the houses ---------- */
const FLEE_RATIO = 1.3;
/* True when `theirs` is strong enough that `mine` should not risk it. caution < 1 is braver. */
const outmatched = (mine, theirs, caution) => theirs > mine * FLEE_RATIO * (caution || 1);
function aiFlee(p) {
  if (!['warband', 'patrol', 'raiders'].includes(p.kind) || p.state === 'siege' || p.relief || p.marked) return false;
  const now = hourAbs();
  // keep running for a few hours once spooked, then look again only every third hour
  if (p.fleeUntil > now && p.fleeA != null) { stepToward(p, p.x + Math.cos(p.fleeA) * 40, p.y + Math.sin(p.fleeA) * 40, p.speed); return true; }
  if ((now + p.id) % 3) return false;
  const mine = partyPower(p);
  let threat = null;
  for (const o of G.parties) {
    if (o === p || o.fleet || o.speed === 0 || !hostile(o.faction, p.faction)) continue;
    if (Math.abs(o.x - p.x) > 45 || Math.abs(o.y - p.y) > 45 || U.dist(o, p) > 45 || o.kind === 'caravan') continue;
    if (outmatched(mine, partyPower(o), p.kind === 'warband' ? 1.8 : 1) && (!threat || partyPower(o) > partyPower(threat))) threat = o;
  }
  if (!threat) return false;
  const a = p.fleeA = Math.atan2(p.y - threat.y, p.x - threat.x); p.fleeUntil = now + 3;
  stepToward(p, p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, p.speed);
  G.aiStats = G.aiStats || {}; G.aiStats.fled = (G.aiStats.fled || 0) + 1;
  return true;
}

/* ---------- campaigns: several towns in a row ---------- */
function planCampaign(f, first) {
  const near = G.roads.filter(([a, b]) => a === first.id || b === first.id).map(([a, b]) => townById(a === first.id ? b : a))
    .filter(t => t && t.owner !== f && hostile(t.owner, f) && t.kind !== 'keep').sort((a, b) => a.garrison - b.garrison).slice(0, 2);
  const C = G.factions[f].campaign = { targets: [first.id].concat(near.map(t => t.id)), since: G.day, taken: [] };
  if (C.targets.length > 1) addLog(`${FACTIONS[f].name} plans a campaign: ${C.targets.map(id => townById(id).name).join(', then ')}.`, 'war', U.dist(first, G.player) < 400);
  return C;
}
/* The houses' war target follows their campaign while it lasts. */
const _pickWarTarget = pickWarTarget;
pickWarTarget = function (f, from) {
  if (!MAJOR.includes(f)) return _pickWarTarget(f, from);
  const F = G.factions[f];
  let C = F.campaign;
  if (C && (G.day - C.since > 70)) C = F.campaign = null;
  if (C) {
    for (const id of C.targets) { const t = townById(id); if (t && t.owner !== f && hostile(t.owner, f)) return t; }
    if (C.taken.length) addLog(`${FACTIONS[f].name}'s campaign is over: it took ${C.taken.map(id => townById(id).name).join(', ')}.`, 'war');
    F.campaign = null;
  }
  const t = _pickWarTarget(f, from);
  if (t && !F.campaign) planCampaign(f, t);
  return t;
};
function campaignProgressDaily() {
  for (const f of MAJOR) {
    const C = G.factions[f].campaign; if (!C) continue;
    for (const id of C.targets) { const t = townById(id); if (t && t.owner === f && !C.taken.includes(id)) { C.taken.push(id); if (C.taken.length < C.targets.length) addLog(`${FACTIONS[f].name}'s campaign takes ${t.name}; the army marches on.`, 'war'); } }
  }
}

/* ---------- trust between the houses ---------- */
const htrust = (a, b) => { G.htrust = G.htrust || {}; const v = G.htrust[pairKey(a, b)]; return v == null ? 50 : v; };
function changeHTrust(a, b, d) { G.htrust = G.htrust || {}; G.htrust[pairKey(a, b)] = U.clamp(Math.round(htrust(a, b) + d), 0, 100); }

/* ---------- treaties between the houses ---------- */
const aiTreaties = () => (G.atreaties = G.atreaties || []);
const aiTreaty = (a, b, type) => aiTreaties().find(t => !t.ended && t.type === type && pairKey(t.a, t.b) === pairKey(a, b));
const aiNap = (a, b) => !!aiTreaty(a, b, 'nap');
function aiSign(a, b, type, days, extra) {
  const T = Object.assign({ a, b, type, since: G.day, until: G.day + days }, extra || {});
  aiTreaties().push(T);
  if (aiTreaties().length > 40) G.atreaties = aiTreaties().filter(t => !t.ended).concat(aiTreaties().filter(t => t.ended).slice(-10));
  return T;
}
function aiTreatiesDaily() {
  const live = MAJOR.filter(f => !G.factions[f].dead);
  for (const T of aiTreaties()) {
    if (T.ended) continue;
    if (G.factions[T.a].dead || G.factions[T.b].dead) { T.ended = G.day; continue; }
    if (T.type === 'trade') { G.factions[T.a].treasury += 4; G.factions[T.b].treasury += 4; }
    if (G.day >= T.until) { T.ended = G.day; T.kept = true; changeHTrust(T.a, T.b, 10); }
    // a treacherous lord tears up a pact when much stronger
    else if (T.type === 'nap') for (const [x, y] of [[T.a, T.b], [T.b, T.a]]) {
      if (leaderOf(x).trait === 'treacherous' && powerOf(x) > powerOf(y) * 1.5 && U.chance(0.01)) {
        T.ended = G.day; T.brokenBy = x;
        changeHTrust(x, y, -40); for (const o of live) if (o !== x && o !== y) changeHTrust(x, o, -10);
        setDiplo(x, y, 'war', 'tearing up their pact');
        G.aiStats = G.aiStats || {}; G.aiStats.broken = (G.aiStats.broken || 0) + 1;
        break;
      }
    }
  }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j], k = pairKey(a, b), st = diplo(a, b);
    if (coalitionLocks(a, b)) continue;
    // war-weary houses sign a pact, the weaker paying for it
    if (st === 'war' && G.day - (G.warSince[k] || 0) > 30 && !aiNap(a, b) && U.chance(0.02 + (htrust(a, b) - 50) / 2500)) {
      const [weak, strong] = powerOf(a) < powerOf(b) ? [a, b] : [b, a];
      const pay = Math.round(Math.min(300, G.factions[weak].treasury * 0.25));
      G.factions[weak].treasury -= pay; G.factions[strong].treasury += pay;
      setDiplo(a, b, 'peace'); aiSign(a, b, 'nap', 60, { tribute: pay, payer: weak });
      addLog(`${FACTIONS[a].name} and ${FACTIONS[b].name} sign a non-aggression pact for 60 days; ${FACTIONS[weak].short} pays ${pay} crowns for it.`, 'war', true);
    }
    // friends who trust each other sign trade pacts
    else if (st !== 'war' && (G.rel[k] || 0) >= 20 && htrust(a, b) >= 55 && !aiTreaty(a, b, 'trade') && U.chance(0.01)) {
      aiSign(a, b, 'trade', 90);
      addLog(`${FACTIONS[a].name} and ${FACTIONS[b].name} sign a trade pact.`, 'trade');
    }
    // alliances do not survive a collapse of trust
    if (st === 'alliance' && htrust(a, b) < 25 && U.chance(0.1)) { setDiplo(a, b, 'peace'); addLog(`${FACTIONS[a].name} and ${FACTIONS[b].name} no longer trust each other; their alliance is over.`, 'war', true); }
    if (st === 'alliance' && G.day % 30 === 0) changeHTrust(a, b, 4);
  }
}
/* Trust-based coalitions: houses that trust each other gang up on whoever grows too strong. */
function aiCoalitionsDaily() {
  if (G.day % 5) return;
  const live = MAJOR.filter(f => !G.factions[f].dead);
  const counts = {}; for (const t of G.towns) counts[t.owner] = (counts[t.owner] || 0) + 1;
  const big = live.filter(f => (counts[f] || 0) >= 5).sort((a, b) => counts[b] - counts[a])[0];
  if (!big) return;
  const rest = live.filter(f => f !== big && !aiNap(f, big));
  for (let i = 0; i < rest.length; i++) for (let j = i + 1; j < rest.length; j++) {
    const a = rest[i], b = rest[j];
    if (diplo(a, b) === 'peace' && htrust(a, b) >= 60 && U.chance(0.15)) {
      setDiplo(a, b, 'alliance');
      if (diplo(a, big) !== 'war') setDiplo(a, big, 'war', `with ${FACTIONS[b].short}, to check its power`);
      if (diplo(b, big) !== 'war') setDiplo(b, big, 'war', `with ${FACTIONS[a].short}, to check its power`);
      addLog(`${FACTIONS[a].name} and ${FACTIONS[b].name}, who trust each other, ally against ${FACTIONS[big].name}.`, 'war', true);
      return;
    }
  }
}
function aiTreatyBox() {
  const act = aiTreaties().filter(t => !t.ended);
  if (!act.length) return '';
  return `<div class="sm dim" style="margin-top:6px"><b>Treaties between the houses:</b> ${act.map(t => `${FACTIONS[t.a].short}–${FACTIONS[t.b].short} ${t.type === 'nap' ? 'pact' : 'trade'} (${t.until - G.day} days)`).join(' · ')}</div>`;
}

function aiDaily() {
  campaignProgressDaily();
  aiTreatiesDaily();
  aiCoalitionsDaily();
}
