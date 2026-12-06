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
  if (typeof renownPay === 'function') k *= renownPay();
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

/* ---------- phase 13: the mid-game economy ----------
   The campaign bot showed long campaigns going broke between day 200 and 1,000: a keep cost money
   every week but earned none, and contract pay stood still while costs grew. Now the keep earns its
   keep, early upkeep is light, pay rises with renown, and a company can borrow against hard times. */
const KEEP_GRACE = 60;
/* What the keep brings in each week: tolls and rents, more with every upgrade and with the company's fame. */
function keepIncome() {
  const t = keepTown(); if (!t) return 0;
  return Math.round(20 + keepLevel() * 28 + Math.min(60, (G.renown || 0) / 20));
}
function keepPayday() {
  const n = keepIncome(); if (!n) return 0;
  G.crowns += n; G.stats.earned += n;
  addLog(`Greywatch's tolls and rents bring in ${n} crowns.`, 'trade');
  return n;
}
/* Upkeep is light while the keep is new. */
const keepGrace = () => G.keepSite && G.keepSite.boughtDay != null && G.day - G.keepSite.boughtDay < KEEP_GRACE;
/* Contract pay grows with renown: a famous company commands a higher price. */
const renownPay = () => 1 + Math.min(5, renownTier()) * 0.08;

/* ---------- war loans ---------- */
const LOAN_RATE = 0.04, LOAN_DAYS = 90;
const loanLimit = () => Math.round(300 + Math.min(1200, (G.renown || 0) * 1.5));
function loanLender() {
  const t = nearestTown(G.player, o => o.owner === 'guild' && !hostile('guild', 'player'));
  return t ? 'guild' : MAJOR.find(f => !hostile(f, 'player') && G.towns.some(o => o.owner === f)) || null;
}
function takeLoan(amount) {
  amount = Math.round(amount);
  if (G.loan || amount <= 0 || amount > loanLimit()) return false;
  const f = loanLender(); if (!f) return false;
  G.loan = { f, principal: amount, owed: amount, since: G.day, due: G.day + LOAN_DAYS };
  G.crowns += amount;
  addLog(`${FACTIONS[f].short} bankers lend ${G.company} ${amount} crowns at ${Math.round(LOAN_RATE * 100)}% a week, due on day ${G.loan.due}.`, 'trade', true);
  return true;
}
function repayLoan(amount) {
  const L = G.loan; if (!L) return 0;
  const pay = Math.min(Math.round(amount ?? L.owed), L.owed, Math.floor(G.crowns));
  if (pay <= 0) return 0;
  G.crowns -= pay; L.owed -= pay;
  if (L.owed <= 0) { addLog(`${G.company} has repaid its loan to ${FACTIONS[L.f].short} in full.`, 'trade', true); changeRep(L.f, 5); G.loansRepaid = (G.loansRepaid || 0) + 1; G.loan = null; }
  return pay;
}
/* Weekly: interest grows the debt; a loan past due costs standing and fame until it is paid. */
function loanPayday() {
  const L = G.loan; if (!L) return;
  L.owed = Math.round(L.owed * (1 + LOAN_RATE));
  if (G.day > L.due) {
    changeRep(L.f, -6); gainRenown(-5);
    if (!L.warned) { L.warned = true; addLog(`The loan from ${FACTIONS[L.f].short} is overdue. Their bankers spread word that ${G.company} does not pay its debts.`, 'trade', true); }
    if (G.crowns > L.owed * 0.5) repayLoan(Math.min(L.owed, Math.floor(G.crowns * 0.5)));
  }
}
function loanBox() {
  const L = G.loan;
  if (L) return `<div class="pbox sm"><b>War loan</b> · you owe ${FACTIONS[L.f].short} bankers <b>${L.owed}</b> crowns${G.day > L.due ? ' <span class="neg">(overdue)</span>' : `, due day ${L.due}`}. Interest ${Math.round(LOAN_RATE * 100)}% a week. <button class="btn tiny" data-loan="repay" ${G.crowns < 1 ? 'disabled' : ''}>Repay ${Math.min(L.owed, Math.floor(G.crowns))}</button></div>`;
  const f = loanLender(); if (!f) return '';
  const lim = loanLimit(), half = Math.round(lim / 2 / 50) * 50;
  return `<div class="pbox sm"><b>War loan</b> · ${FACTIONS[f].short} bankers will lend up to ${lim} crowns at ${Math.round(LOAN_RATE * 100)}% a week for ${LOAN_DAYS} days. <button class="btn tiny" data-loan="${half}">Borrow ${half}</button> <button class="btn tiny" data-loan="${lim}">Borrow ${lim}</button></div>`;
}
