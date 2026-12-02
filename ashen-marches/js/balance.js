'use strict';
/* Phase 12 economy rebalance. The phase 11 bot survey showed small companies running out of money in
   their first two months: wages ran ahead of income, and the safe bounties paid little. Three fixes:
   contract pay that scales with distance and danger, cheaper wages while the company is unknown, and a
   patron who retains the company for its first month and hands it a first job. */

/* ---------- contract pay: far and dangerous work pays more ---------- */
const PAY_DIST = 900, PAY_DANGER = 0.45;
function contractScale(o, t) {
  let k = 1;
  const p = o.danger || (o.targetId != null && typeof partyById === 'function' && partyById(o.targetId));
  if (p && t) {
    k *= 1 + Math.min(650, U.dist(p, t)) / PAY_DIST;
    const ratio = partyPower(p) / Math.max(1, playerPower());
    k *= 0.85 + PAY_DANGER * U.clamp(ratio, 0, 2.5);
  }
  if (o.type === 'delivery') k *= 1.15;
  return Math.round(o.reward * k);
}

/* ---------- wages: an unknown company is paid what it is worth ---------- */
const WAGE_BY_TIER = [0.75, 0.88, 1, 1, 1, 1, 1];
function wageFactor() { return WAGE_BY_TIER[Math.min(WAGE_BY_TIER.length - 1, renownTier())] ?? 1; }

/* ---------- the first-month patron ---------- */
const PATRON_DAYS = 36, PATRON_STIPEND = 45, PATRON_JOB = 190;
function setupPatron() {
  const t = nearestTown(G.player, o => MAJOR.includes(o.owner) && o.kind !== 'keep' && !hostile(o.owner, 'player'));
  if (!t) return null;
  const f = t.owner;
  G.patron = { f, townId: t.id, until: G.day + PATRON_DAYS, paid: 0, lord: leaderOf(f).name };
  // a first job: a small brigand band preying on the patron's roads
  const ang = Math.random() * Math.PI * 2, pt = { x: t.x + Math.cos(ang) * 90, y: t.y + Math.sin(ang) * 90 };
  const tt = terrainAt(pt.x, pt.y), land = tt === 'mountain' || tt === 'sea' || inRidge(pt.x, pt.y) ? { x: t.x + 40, y: t.y + 30 } : pt;
  const p = addParty({ kind: 'raiders', faction: 'bandits', x: land.x, y: land.y, strength: 2, state: 'roam', home: null, patronJob: true });
  G.contracts.push({ id: nid(), type: 'bounty', targetId: p.id, title: `${FACTIONS[f].short} retainer: clear the road`, desc: `${G.patron.lord} has retained ${G.company} for its first month. A handful of brigands are robbing carts near ${t.name}; run them off.`, reward: PATRON_JOB, townId: t.id, issuer: f, days: 18, deadline: G.day + 18, status: 'active', patron: true });
  addLog(`${G.patron.lord} of ${FACTIONS[f].name} retains ${G.company} for its first month: ${PATRON_STIPEND} crowns a week and a first job near ${t.name}.`, 'company', true);
  return G.patron;
}
/* Paid with the wages each week while the retainer lasts. */
function patronPayday() {
  const P = G.patron; if (!P || G.day > P.until || P.ended) return 0;
  if (hostile(P.f, 'player')) { P.ended = true; addLog(`${P.lord} ends the retainer.`, 'company'); return 0; }
  G.crowns += PATRON_STIPEND; G.stats.earned += PATRON_STIPEND; P.paid += PATRON_STIPEND;
  addLog(`${P.lord}'s retainer pays ${PATRON_STIPEND} crowns.`, 'trade');
  if (G.day + 7 > P.until) { P.ended = true; addLog(`The retainer from ${FACTIONS[P.f].short} ends. From here ${G.company} lives by its own contracts.`, 'company'); }
  return PATRON_STIPEND;
}
function patronBox() {
  const P = G.patron; if (!P || P.ended || G.day > P.until) return '';
  return `<div class="pbox sm"><b>Retained by ${U.esc(P.lord)}</b><div>${PATRON_STIPEND} crowns a week until day ${P.until}. Wages are ${Math.round(wageFactor() * 100)}% while ${U.esc(G.company)} is unknown.</div></div>`;
}
