'use strict';
/* Phase 7 endgame: rich factions spend on their walls, the usurper coalition that forms against
   whoever grows too strong (the player included), game over when the company is wiped out,
   and the campaign history used by the end-of-campaign summary charts. */

/* ---------- treasury spending: no more hoarding ---------- */
function spendTreasuries() {
  // zealots flock to the Flame's walls for free
  if (G.day % 2 === 0) for (const t of G.towns) if (t.owner === 'paleflame' && !t.siege && t.garrison < TOWN_KINDS[t.kind].garrison * 1.2) t.garrison++;
  for (const f of MAJOR) {
    const F = G.factions[f];
    if (F.dead || F.treasury < 1200) continue;
    const towns = G.towns.filter(t => t.owner === f && !t.siege);
    for (const t of towns) {
      const cap = Math.round(TOWN_KINDS[t.kind].garrison * 1.4);
      if (t.garrison < cap && F.treasury >= 1200) { t.garrison++; F.treasury -= 14; }
      if (t.loyalty != null && t.loyalty < 70 && F.treasury >= 1200) { t.loyalty += 0.4; F.treasury -= 3; }
    }
  }
}

/* ---------- the usurper coalition ---------- */
const COALITION_AT = 6;
const coalitionOn = () => G.coalition && G.coalition.active;
function coalitionLocks(a, b) {
  if (!coalitionOn()) return false;
  const C = G.coalition, inA = C.members.includes(a), inB = C.members.includes(b);
  return (inA && inB) || (inA && b === C.target) || (inB && a === C.target);
}
function townCounts() { const c = {}; for (const t of G.towns) if (t.kind !== 'keep') c[t.owner] = (c[t.owner] || 0) + 1; return c; }
function coalitionDaily() {
  const ready = G.day >= 200 || (G.crisis && !G.crisis.active && G.crisis.ended);
  const C = G.coalition;
  if (coalitionOn()) {
    const n = townCounts()[C.target] || 0;
    C.members = C.members.filter(f => !G.factions[f].dead);
    if (n <= COALITION_AT - 3 || G.day >= C.until || !C.members.length) {
      C.active = false; C.ended = G.day; G.coalitionNext = G.day + 45;
      addLog(n <= COALITION_AT - 3 ? `The coalition against ${coalitionName(C.target)} disbands, its work done.` : `The coalition against ${coalitionName(C.target)} falls apart in squabbles over spoils.`, 'war', true);
      if (C.target === 'player') for (const f of C.members) if (pstate(f) === 'war' && U.chance(0.5)) setPState(f, 'peace', 'now the coalition is over');
      return;
    }
    for (const f of C.members) {
      if (C.target === 'player') { if (G.pdiplo && G.pdiplo[f] !== 'war') { G.pdiplo[f] = 'war'; G.rep[f] = Math.min(G.rep[f] || 0, -45); } }
      else if (diplo(f, C.target) !== 'war') G.diplo[pairKey(f, C.target)] = 'war';
      for (const o of C.members) if (o < f && diplo(o, f) === 'war') G.diplo[pairKey(o, f)] = 'peace';
    }
    if (G.day >= C.nextHost) {
      const f = U.pick(C.members), from = U.pick(G.towns.filter(t => t.owner === f));
      const tgt = from && G.towns.filter(t => t.owner === C.target && t.kind !== 'keep').sort((a, b) => U.dist(a, from) - U.dist(b, from))[0];
      if (tgt) {
        addParty({ kind: 'warband', faction: f, x: from.x, y: from.y, strength: U.ri(15, 20), target: { type: 'town', id: tgt.id }, coalition: true, name: `Coalition host (${FACTIONS[f].short})` });
        C.hosts++;
        addLog(`A coalition host marches from ${from.name} under ${FACTIONS[f].short} banners, bound for ${tgt.name}.`, 'war', true);
      }
      C.nextHost = G.day + U.ri(12, 17);
    }
    return;
  }
  if (!ready || G.day < (G.coalitionNext || 0)) return;
  if (G.crisis && G.crisis.active) return;
  const c = townCounts();
  const lead = Object.keys(c).filter(f => f === 'player' || MAJOR.includes(f)).sort((a, b) => c[b] - c[a])[0];
  if (!lead || c[lead] < COALITION_AT) return;
  const members = MAJOR.filter(f => f !== lead && !G.factions[f].dead && G.towns.some(t => t.owner === f));
  if (members.length < 2) return;
  G.coalition = { active: true, target: lead, members, since: G.day, until: G.day + 70, nextHost: G.day + 4, hosts: 0 };
  if (lead === 'player') { initPlayerDiplomacy(); for (const f of members) { setPState(f, 'war', 'to break your hold on the Marches'); } }
  else for (const f of members) { if (diplo(f, lead) !== 'war') setDiplo(f, lead, 'war', 'as part of the great coalition'); }
  addLog(`${members.map(f => FACTIONS[f].short).join(', ')} swear a coalition against ${coalitionName(lead)}, who holds ${c[lead]} towns. Their hosts will march within days.`, 'war', true);
  if (lead === 'player') G.alert = G.alert || { type: 'coalition' };
}
const coalitionName = f => f === 'player' ? G.company : FACTIONS[f].name;
function coalitionBox() {
  const C = G.coalition;
  if (coalitionOn()) return `<div class="warnbox"><b>The usurper coalition</b> · ${C.members.map(f => FACTIONS[f].short).join(', ')} stand against ${U.esc(coalitionName(C.target))}. ${C.hosts} hosts sent, ${Math.max(0, C.until - G.day)} days until the oaths expire, or until ${U.esc(coalitionName(C.target))} falls to ${COALITION_AT - 3} towns.</div>`;
  if (C && C.ended) return `<div class="okbox sm">A coalition against ${U.esc(coalitionName(C.target))} held from day ${C.since} to day ${C.ended}.</div>`;
  if (G.day >= 170) return `<div class="pbox sm dim">After the crisis, any power holding ${COALITION_AT} or more towns will find the others united against it.</div>`;
  return '';
}

/* ---------- campaign history for the summary ---------- */
function historyDaily() {
  if (G.day % 5) return;
  G.hist = G.hist || [];
  const c = townCounts();
  G.hist.push({ d: G.day, cr: Math.round(G.crowns), rn: G.renown || 0, ms: alive().length, t: Object.assign({}, c) });
  if (G.hist.length > 400) G.hist.splice(0, G.hist.length - 400);
}

/* ---------- wiped out ---------- */
function checkWipeout(cause) {
  if (G.over || alive().length) return;
  G.over = true; G.overCause = cause || G.overCause || 'battle'; G.running = false;
}
function ruinLines() {
  const why = { battle: `The last of ${G.company} fell ${G.fallen.length ? G.fallen[G.fallen.length - 1].where : 'in the mud'}.`, desertion: `Hunger and empty purses did what no enemy could: the last sword of ${G.company} walked away in the night.`, battleWiped: `${G.company} was cut down to the last soldier.` }[G.overCause] || `${G.company} is no more.`;
  const lines = [why];
  if (G.legends && G.legends.length) { const best = G.legends.slice().sort((a, b) => b.kills - a.kills)[0]; lines.push(`They are remembered, if at all, for ${best.name} the ${best.bg.toLowerCase()}, who took ${best.kills} foes with them.`); }
  const c = townCounts(), top = Object.keys(c).sort((a, b) => c[b] - c[a])[0];
  lines.push(`The Marches went on without them. ${top && FACTIONS[top] ? FACTIONS[top].name + ' held the most towns' : 'No one power held the land'}, and the roads stayed dangerous.`);
  return lines;
}

/* ---------- comebacks ---------- */
/* A house down to one town fights like a cornered wolf: its last bastion gets walls and a
   strong garrison, coin flows in from loyalists, and it raises a host to retake its old seats. */
function comebackDaily() {
  for (const f of MAJOR) {
    const F = G.factions[f], towns = G.towns.filter(t => t.owner === f);
    // the Pale Flame is fed by tithes from wavering towns
    if (f === 'paleflame' && G.fmech) F.treasury += U.sum(G.towns, t => faithOf(t) >= 20 ? 3 : 0);
    if (towns.length !== 1) { F.lastStand = false; continue; }
    const t = towns[0];
    if (!F.lastStand) { F.lastStand = true; F.nextRally = G.day + 6; addLog(`${FACTIONS[f].name} is down to its last bastion at ${t.name}. Loyalists flock to its banner.`, 'war', true); }
    ensureRealm(t); t.builds.walls = true;
    if (!t.siege && t.garrison < 16) t.garrison++;
    F.treasury += 30;
    if (G.day >= (F.nextRally || 0) && !t.siege && !partyById(F.rally)) {
      const lost = G.towns.filter(o => o.founder === f && o.owner !== f && hostileOk(f, o.owner)).sort((a, b) => U.dist(a, t) - U.dist(b, t));
      const tgt = lost[0] || pickWarTarget(f, t);
      if (tgt) {
        if (MAJOR.includes(tgt.owner) && diplo(f, tgt.owner) !== 'war') setDiplo(f, tgt.owner, 'war', `to take back ${tgt.name}`);
        const p = addParty({ kind: 'warband', faction: f, x: t.x, y: t.y, strength: U.ri(16, 21), target: { type: 'town', id: tgt.id }, rally: true, name: `${FACTIONS[f].short} loyalist host` });
        F.rally = p.id;
        addLog(`From ${t.name}, ${FACTIONS[f].name} sends a loyalist host to retake ${tgt.name}.`, 'war', true);
      }
      F.nextRally = G.day + U.ri(16, 22);
    }
  }
}
const hostileOk = (f, o) => o !== 'player' || hostile('player', f) || (G.rep[f] || 0) < 0;

function endgameDaily() {
  comebackDaily();
  spendTreasuries();
  coalitionDaily();
  historyDaily();
}
