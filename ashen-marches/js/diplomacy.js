'use strict';
/* Phase 10 diplomacy: negotiated treaties with terms (non-aggression with an expiry, tribute
   either way, town swaps, trade pacts, marriage alliances), houses that remember broken and kept
   promises (trust), and a diplomacy screen with every relationship and its history. */

const TREATIES = {
  nap: { name: 'Non-aggression pact', desc: 'Neither side attacks the other until it expires.' },
  tribute: { name: 'Tribute', desc: 'Weekly payments, either way, for a fixed term.' },
  swap: { name: 'Town swap', desc: 'Trade one of your towns for one of theirs.' },
  trade: { name: 'Trade pact', desc: '+10% taxes in your towns and better standing while it lasts.' },
  marriage: { name: 'Marriage alliance', desc: 'A noble of the company weds into the house: alliance and dowry.' },
};
const trustOf = f => { G.trust = G.trust || {}; return G.trust[f] == null ? 50 : G.trust[f]; };
function changeTrust(f, d) { G.trust = G.trust || {}; G.trust[f] = U.clamp(Math.round(trustOf(f) + d), 0, 100); }
function remember(f, text, good) { G.memory = G.memory || {}; const m = G.memory[f] = G.memory[f] || []; m.push({ day: G.day, text, good: !!good }); if (m.length > 12) m.shift(); }
const activeTreaties = f => (G.treaties || []).filter(t => t.f === f && !t.ended && (!t.until || t.until > G.day));
const hasTreaty = (f, type) => activeTreaties(f).some(t => t.type === type);
const trustWord = v => v >= 75 ? 'Trusted' : v >= 55 ? 'Reliable' : v >= 35 ? 'Doubtful' : v >= 15 ? 'Faithless' : 'Oathbreaker';

/* The worth of a town to a house, for swaps. */
function townWorth(t) { return Math.round(t.prosperity + t.garrison * 2 + ({ city: 40, port: 30, fort: 25, mine: 15, lumber: 10, farm: 5 }[t.kind] || 10)); }

/* How willing a house is to sign, given its trust in you. Returns a percentage. */
function treatyOdds(f, type, terms) {
  terms = terms || {};
  if (!G.indep || G.factions[f].dead) return 0;
  const base = proposalOdds(f, 'truce') - 50, trust = (trustOf(f) - 50) * 0.6;
  let s = trust;
  if (type === 'nap') s += base * 0.6 + 15 - (terms.days || 60) / 6;
  if (type === 'tribute') s += terms.dir === 'us' ? 30 + (terms.amount || 60) / 6 : base * 0.4 - 25 + (myPower() / Math.max(5, powerOf(f)) - 1) * 35 - (terms.amount || 60) / 4;
  if (type === 'trade') s += pstate(f) === 'war' ? -60 : 10 + base * 0.3;
  if (type === 'swap') { const a = townById(terms.give), b = townById(terms.take); if (!a || !b) return 0; s += (townWorth(a) - townWorth(b)) * 1.2 + (pstate(f) === 'war' ? -40 : 0); }
  if (type === 'marriage') { if (!canMarry(f)) return 0; s += 25; }
  return U.clamp(Math.round(50 + s), 2, 96);
}
function proposeTreaty(f, type, terms) {
  terms = terms || {};
  if (!G.indep) return { ok: false, text: 'Only a company under its own banner can sign treaties.' };
  if (hasTreaty(f, type) && type !== 'swap') return { ok: false, text: 'A treaty like that is already in force.' };
  const p = treatyOdds(f, type, terms);
  G.lastProposal = G.lastProposal || {}; G.lastProposal[f] = G.day;
  if (U.ri(1, 100) > p) { changeRep(f, -2); remember(f, `Refused your ${TREATIES[type].name.toLowerCase()}`); return { ok: false, p, text: `${leaderOf(f).name} refuses the ${TREATIES[type].name.toLowerCase()}.` }; }
  const T = { id: nid(), f, type, since: G.day, terms };
  if (type === 'nap') { T.until = G.day + (terms.days || 60); if (pstate(f) === 'war') setPState(f, 'peace', 'under a non-aggression pact'); }
  if (type === 'tribute') { T.until = G.day + (terms.days || 60); G.tribute = G.tribute || {}; G.tribute[f] = terms.dir === 'us' ? -(terms.amount || 60) : (terms.amount || 60); if (terms.dir === 'us' && pstate(f) === 'war') setPState(f, 'peace', 'bought with tribute'); }
  if (type === 'trade') T.until = G.day + 90;
  if (type === 'swap') {
    const a = townById(terms.give), b = townById(terms.take);
    a.owner = f; a.castellan = null; a.house = null; a.loyalty = 60; b.owner = 'player'; b.loyalty = 40; ensureRealm(b); T.ended = G.day;
    addLog(`${G.company} hands ${a.name} to ${FACTIONS[f].name} in exchange for ${b.name}.`, 'war', true);
  }
  if (type === 'marriage') { const m = arrangeMarriage(f); if (!m) return { ok: false, text: 'Nobody in the company can marry.' }; T.who = m.name; }
  G.treaties = G.treaties || []; G.treaties.push(T);
  remember(f, `Signed a ${TREATIES[type].name.toLowerCase()}`, true);
  addLog(`${G.company} and ${FACTIONS[f].name} sign a ${TREATIES[type].name.toLowerCase()}${T.until ? ` until day ${T.until}` : ''}.`, 'war', true);
  return { ok: true, p, text: `${leaderOf(f).name} signs.`, treaty: T };
}
/* You broke your word: every binding treaty with the house ends, and everyone hears of it. */
function breakTreaties(f, why) {
  const broken = activeTreaties(f).filter(t => ['nap', 'trade', 'marriage'].includes(t.type));
  if (!broken.length && pstate(f) !== 'alliance') return 0;
  for (const t of broken) { t.ended = G.day; t.broken = true; }
  changeTrust(f, -35); remember(f, `You broke your word: ${why}`);
  for (const o of MAJOR) if (o !== f && !G.factions[o].dead) { changeTrust(o, -8); remember(o, `Heard how you betrayed ${FACTIONS[f].short}`); }
  addLog(`${G.company} has broken its word to ${FACTIONS[f].name} (${why}). Every court in the Marches hears of it.`, 'war', true);
  return broken.length || 1;
}
/* A house breaks its word to you. */
function houseBreaks(f, why) {
  for (const t of activeTreaties(f)) if (['nap', 'trade'].includes(t.type)) { t.ended = G.day; t.brokenBy = f; }
  remember(f, `Broke its word to you: ${why}`);
  G.grudges = G.grudges || {}; G.grudges[f] = (G.grudges[f] || 0) + 1;
}
function diplomacyDaily() {
  if (!G.treaties) return;
  for (const t of G.treaties) {
    if (t.ended || !t.until || t.until > G.day) continue;
    t.ended = G.day;
    if (t.type === 'tribute' && G.tribute) delete G.tribute[t.f];
    changeTrust(t.f, 10); remember(t.f, `Your ${TREATIES[t.type].name.toLowerCase()} ran its course; you kept your word`, true);
    addLog(`The ${TREATIES[t.type].name.toLowerCase()} with ${FACTIONS[t.f].name} has expired.`, 'war');
  }
  for (const f of MAJOR) {
    if (G.factions[f].dead) continue;
    if (hasTreaty(f, 'trade') && G.day % 7 === 0) changeRep(f, 1);
    // a treacherous lord may tear up a pact when strong
    if (hasTreaty(f, 'nap') && leaderOf(f).trait === 'treacherous' && powerOf(f) > myPower() * 1.4 && U.chance(0.01)) { houseBreaks(f, 'a surprise attack'); setPState(f, 'war', `tearing up its pact with ${G.company}`); }
  }
}
const tradeTaxBonus = t => t.owner === 'player' && MAJOR.some(f => hasTreaty(f, 'trade')) ? 1.1 : 1;
function recordDiplo(a, b, state) { G.diploHist = G.diploHist || []; G.diploHist.push({ day: G.day, a, b, state }); if (G.diploHist.length > 60) G.diploHist.shift(); }

/* ---------- the diplomacy screen ---------- */
const Diplomacy = {
  sel: {},
  open() { UI.open(c => this.render(c), { cls: 'wide' }); },
  render(c) {
    const live = MAJOR.filter(f => !G.factions[f].dead);
    const stateOf = f => G.indep ? pstate(f) : hostile(f, 'player') ? 'war' : 'peace';
    const chip = st => `<span class="chip ${st === 'war' ? 'neg' : st === 'alliance' ? 'pos' : ''}">${st}</span>`;
    const rows = live.map(f => {
      const tr = trustOf(f), mem = (G.memory && G.memory[f] || []).slice(-4).reverse(), act = activeTreaties(f);
      const s = this.sel[f] || { type: 'nap', days: 60, amount: 60, dir: 'them' };
      const mine = myTowns(), theirs = G.towns.filter(t => t.owner === f && t.kind !== 'keep');
      const terms = s.type === 'nap' ? `<select data-dt="${f}:days" aria-label="Length">${[30, 60, 90].map(d => `<option value="${d}" ${s.days === d ? 'selected' : ''}>${d} days</option>`).join('')}</select>`
        : s.type === 'tribute' ? `<select data-dt="${f}:dir" aria-label="Who pays"><option value="them" ${s.dir === 'them' ? 'selected' : ''}>they pay you</option><option value="us" ${s.dir === 'us' ? 'selected' : ''}>you pay them</option></select><select data-dt="${f}:amount" aria-label="Amount">${[40, 60, 100, 150].map(a => `<option value="${a}" ${s.amount === a ? 'selected' : ''}>${a} a week</option>`).join('')}</select>`
        : s.type === 'swap' ? `<select data-dt="${f}:give" aria-label="Your town">${mine.map(t => `<option value="${t.id}" ${s.give === t.id ? 'selected' : ''}>give ${U.esc(t.name)} (${townWorth(t)})</option>`).join('')}</select><select data-dt="${f}:take" aria-label="Their town">${theirs.map(t => `<option value="${t.id}" ${s.take === t.id ? 'selected' : ''}>for ${U.esc(t.name)} (${townWorth(t)})</option>`).join('')}</select>` : '';
      if (s.type === 'swap') { if (s.give == null && mine[0]) s.give = mine[0].id; if (s.take == null && theirs[0]) s.take = theirs[0].id; }
      const odds = treatyOdds(f, s.type, s);
      return `<div class="pbox dip"><div class="row sb wrap"><b style="color:${FACTIONS[f].color}">${FACTIONS[f].name}</b><span class="sm dim">${U.esc(leaderOf(f).name)} (${LEADER_TRAITS[leaderOf(f).trait].name}) · ${chip(stateOf(f))} · standing ${G.rep[f] || 0}</span></div>
        <div class="row sb sm"><span>Trust in you: <b>${trustWord(tr)}</b> (${tr})</span><span class="trust" role="meter" aria-valuenow="${tr}" aria-valuemin="0" aria-valuemax="100" aria-label="Trust"><i style="width:${tr}%"></i></span></div>
        ${act.length ? `<div class="sm">${act.map(t => `${TREATIES[t.type].name}${t.until ? ` (${t.until - G.day} days left)` : ''}${t.type === 'tribute' ? ` · ${t.terms.dir === 'us' ? 'you pay' : 'they pay'} ${t.terms.amount}/week` : ''}`).join(' · ')}</div>` : ''}
        ${mem.length ? `<ul class="sm dim mem">${mem.map(m => `<li class="${m.good ? 'pos' : 'neg'}">Day ${m.day}: ${U.esc(m.text)}</li>`).join('')}</ul>` : '<div class="sm dim">No dealings yet.</div>'}
        ${G.indep ? `<div class="row wrap dterms"><select data-dt="${f}:type" aria-label="Treaty">${Object.keys(TREATIES).map(k => `<option value="${k}" ${s.type === k ? 'selected' : ''}>${TREATIES[k].name}</option>`).join('')}</select>${terms}<span class="sm">${odds}% to accept</span><button class="btn tiny" data-dprop="${f}" ${odds > 0 && canPropose(f) ? '' : 'disabled'}>${canPropose(f) ? 'Propose' : 'Wait a few days'}</button></div>` : ''}</div>`;
    }).join('');
    const pairs = []; for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) pairs.push([live[i], live[j]]);
    const hist = (G.diploHist || []).slice(-10).reverse();
    c.innerHTML = `<h2>Diplomacy</h2><p class="dim sm">${G.indep ? 'Propose treaties with terms. Houses remember: keep your word and their trust grows; break it (attack their troops or declare war during a pact) and every court hears.' : 'Only a company under its own banner can sign treaties. Until then you can watch how the houses stand.'}</p>
      ${rows}
      <div class="pbox"><b>Between the houses</b><div class="dgrid">${pairs.map(([a, b]) => { const k = pairKey(a, b); return `<div class="sm"><span style="color:${FACTIONS[a].color}">${FACTIONS[a].short}</span> – <span style="color:${FACTIONS[b].color}">${FACTIONS[b].short}</span>: ${chip(diplo(a, b))} <span class="dim">${Math.round(G.rel[k] || 0)}</span></div>`; }).join('')}</div>
        ${typeof aiTreatyBox === 'function' ? aiTreatyBox() : ''}
        ${typeof courtBox === 'function' ? courtBox() + courtSpyBox() : ''}
        ${hist.length ? `<div class="sm dim" style="margin-top:6px">${hist.map(h => `Day ${h.day}: ${FACTIONS[h.a].short} and ${FACTIONS[h.b].short} → ${h.state}`).join(' · ')}</div>` : ''}</div>
      <div class="row end"><button class="btn primary" id="dpOk">Close</button></div>`;
    c.querySelectorAll('[data-dt]').forEach(el => el.onchange = () => { const [f, k] = el.dataset.dt.split(':'); const s = this.sel[f] = this.sel[f] || { type: 'nap', days: 60, amount: 60, dir: 'them' }; s[k] = k === 'type' || k === 'dir' ? el.value : +el.value; this.render(c); });
    c.querySelectorAll('[data-cspy]').forEach(b => b.onclick = () => { if (plantCourtSpy(b.dataset.cspy)) Sfx.play('coin'); this.render(c); UI.hud(); });
    c.querySelectorAll('[data-cstir]').forEach(b => b.onclick = () => { const r = stirIntrigue(b.dataset.cstir); if (r) UI.toast(r === 'caught' ? 'The scandal breaks, but your agent is caught.' : 'The scandal breaks.', 'war'); this.render(c); UI.hud(); });
    c.querySelectorAll('[data-cfoil]').forEach(b => b.onclick = () => { if (foilPlots(b.dataset.cfoil)) Sfx.play('coin'); this.render(c); UI.hud(); });
    c.querySelectorAll('[data-dprop]').forEach(b => b.onclick = () => { const f = b.dataset.dprop, s = this.sel[f] || { type: 'nap', days: 60 }; const r = proposeTreaty(f, s.type, s); UI.toast(r.text, 'war'); this.render(c); UI.side(); });
    e$('dpOk').onclick = () => UI.back();
  },
};
