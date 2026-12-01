'use strict';
/* Phase 8 player kingdom: governor policies for your towns, a royal council of veterans with
   bonuses, and a captain who leads the company, with succession when the captain falls. */

/* ---------- policies ---------- */
const POLICIES = {
  none: { name: 'No decree', desc: 'Let the town run itself.' },
  militia: { name: 'Militia draft', desc: 'Garrison grows twice as fast and caps 6 higher. Prosperity slips (-0.3/day) and loyalty with it (-0.2/day).' },
  festival: { name: 'Festivals', desc: 'Feasts and fairs: +0.6 loyalty a day. Costs 25 crowns a week.' },
  tariffs: { name: 'Tariffs', desc: 'Tolls on every cart: +30% taxes. Prosperity -0.2/day and caravans avoid the town.' },
};
const policyOf = t => (t.policy && POLICIES[t.policy]) ? t.policy : 'none';
function setPolicy(t, k) { t.policy = k; addLog(`${t.name}: ${POLICIES[k].name.toLowerCase()} decreed.`, 'company'); }
const policyTaxMult = t => policyOf(t) === 'tariffs' ? 1.3 : 1;
function policyLoyalty(t) { return { militia: -0.2, festival: 0.6, tariffs: -0.1 }[policyOf(t)] || 0; }
function policiesDaily() {
  for (const t of myTowns()) {
    const p = policyOf(t);
    if (p === 'militia') { t.prosperity = Math.max(5, t.prosperity - 0.3); if (!t.siege && t.garrison < 14 + (t.builds && t.builds.walls ? 8 : 0)) t.garrison++; }
    if (p === 'tariffs') t.prosperity = Math.max(5, t.prosperity - 0.2);
    if (p === 'festival' && G.day % 7 === 0) { if (G.crowns >= 25) G.crowns -= 25; else { t.policy = 'none'; addLog(`The festivals in ${t.name} stop: the chest is empty.`, 'company', true); } }
  }
}

/* ---------- the royal council ---------- */
const COUNCIL = {
  marshal: { name: 'Marshal', stat: 'melee', desc: 'Every town\'s garrison grows faster; in battle the company gets +4 resolve.' },
  steward: { name: 'Steward', stat: 'resolve', desc: '+15% taxes from every town, and wages cost 10% less.' },
  spymaster: { name: 'Spymaster', stat: 'ranged', desc: 'Agents cost half and you can run six. Hostile bands near your towns are always marked.' },
  chaplain: { name: 'Chaplain', stat: 'resolve', desc: '+0.3 loyalty a day in every town, and the company\'s mood recovers faster.' },
};
const councilOf = k => { const id = G.council && G.council[k]; const m = id && mercById(id); return m && m.alive ? m : null; };
const hasCouncil = k => !!councilOf(k);
const councilEligible = m => m.alive && m.level >= 3 && !m.castellan;
function setCouncil(k, m) {
  G.council = G.council || {};
  for (const s in G.council) if (m && G.council[s] === m.id) G.council[s] = null;
  G.council[k] = m ? m.id : null;
  if (m) { addHistory(m, `Named ${COUNCIL[k].name} of ${G.company}`); changeMood(m, 10); addLog(`${m.name} is named ${COUNCIL[k].name.toLowerCase()} of the council.`, 'company'); }
}
function councilDaily() {
  if (!G.council) return;
  for (const k in G.council) if (G.council[k] && !councilOf(k)) { G.council[k] = null; addLog(`The council has lost its ${COUNCIL[k].name.toLowerCase()}.`, 'company', true); }
  if (hasCouncil('marshal') && G.day % 3 === 0) for (const t of myTowns()) if (!t.siege && t.garrison < 18) t.garrison++;
  if (hasCouncil('chaplain')) { for (const t of myTowns()) t.loyalty = Math.min(100, (t.loyalty ?? 40) + 0.3); for (const m of alive()) if (m.mood < 60) changeMood(m, 1); }
  if (hasCouncil('spymaster')) for (const p of G.parties) if (hostileToPlayer(p) && myTowns().some(t => U.dist(t, p) < 180)) p.revealed = true;
}

/* ---------- captain and succession ---------- */
function captainOf() { const m = G.captain && mercById(G.captain); return m && m.alive ? m : null; }
function ensureCaptain() {
  if (captainOf() || !alive().length) return;
  const pick = heirs()[0];
  if (pick) G.captain = pick.id;
}
const heirScore = m => m.level * 10 + m.battles + (m.traits.includes('brave') ? 8 : 0) + (m.traits.includes('loyal') ? 6 : 0) + (m.bg === 'noble' ? 5 : 0) - (m.traits.includes('cowardly') ? 15 : 0);
const heirs = () => alive().filter(m => !m.castellan).sort((a, b) => heirScore(b) - heirScore(a));
/* Called after battles and each day: if the captain is gone, the company chooses an heir. */
function checkSuccession() {
  if (!G.captain || captainOf() || !alive().length || G.over) return;
  const old = G.captainName || 'the captain';
  const cands = heirs().slice(0, 3);
  if (!cands.length) return;
  G.captain = cands[0].id;
  for (const m of alive()) changeMood(m, -8);
  addLog(`${old} is dead. ${G.company} looks to a new captain.`, 'company', true);
  if (cands.length > 1) G.alert = { type: 'succession', ids: cands.map(m => m.id), old };
  else crown(cands[0], old);
}
function crown(m, old) {
  G.captain = m.id; G.captainName = m.name;
  addHistory(m, `Took command after ${old} fell`); changeMood(m, 20);
  for (const o of alive()) if (o !== m) { if (bondOf(o, m) <= -30) changeMood(o, -10); else if (bondOf(o, m) >= 30) changeMood(o, 6); }
  addLog(`${m.name} takes command of ${G.company}.`, 'company', true);
}
function kingdomDaily() {
  ensureCaptain();
  const c = captainOf(); if (c) G.captainName = c.name;
  checkSuccession();
  policiesDaily();
  councilDaily();
}
/* Battle bonuses: the captain on the field steadies everyone; the marshal drills them. */
function kingdomBattleBonus(B, squad) {
  const c = captainOf();
  if (c && squad.includes(c)) { for (const u of B.units) if (u.team === 'P') u.resolve += 5; const cu = B.units.find(u => u.ref === c.id); if (cu) cu.captain = true; }
  if (hasCouncil('marshal')) for (const u of B.units) if (u.team === 'P') u.resolve += 4;
}

/* ---------- UI ---------- */
const Council = {
  open() { UI.open(c => this.render(c), { cls: 'wide' }); },
  render(c) {
    const cap = captainOf(), ms = alive();
    let h = `<h2>Captain and council</h2><p class="dim sm">The captain leads ${U.esc(G.company)}: +5 resolve to everyone when they fight. If the captain falls, the company chooses an heir. ${G.indep ? 'Council seats go to veterans of level 3 or more; they keep fighting, but their counsel shapes your realm.' : 'Raise your own banner to seat a council.'}</p>
      <div class="pbox"><b>Captain</b><div class="acts" style="margin-top:6px">${ms.map(m => `<button class="btn tiny${cap === m ? ' on' : ''}" data-cap="${m.id}">${U.esc(m.name)} <span class="dim">L${m.level}</span></button>`).join('')}</div><p class="dim sm">Heir if the captain falls: ${heirs().filter(m => m !== cap)[0] ? U.esc(heirs().filter(m => m !== cap)[0].name) : 'nobody'}.</p></div>`;
    if (G.indep) h += '<div class="campgrid">' + Object.keys(COUNCIL).map(k => { const C = COUNCIL[k], cur = councilOf(k); return `<div class="pbox"><b>${C.name}</b>${cur ? ` · <span class="pos">${U.esc(cur.name)}</span>` : ' · <span class="dim">empty</span>'}<p class="dim sm">${C.desc}</p><div class="acts">${ms.filter(councilEligible).map(m => `<button class="btn tiny${cur === m ? ' on' : ''}" data-cn="${k}:${m.id}">${U.esc(m.name.split(' ')[0])} L${m.level}</button>`).join('') || '<span class="dim sm">No veteran of level 3 yet.</span>'}${cur ? `<button class="btn tiny ghost" data-cn="${k}:0">Dismiss</button>` : ''}</div></div>`; }).join('') + '</div>';
    h += '<div class="row end"><button class="btn primary" id="cnOk">Close</button></div>';
    c.innerHTML = h;
    c.querySelectorAll('[data-cap]').forEach(b => b.onclick = () => { const m = mercById(+b.dataset.cap); G.captain = m.id; G.captainName = m.name; addLog(`${m.name} is now captain of ${G.company}.`, 'company'); this.render(c); UI.side(); });
    c.querySelectorAll('[data-cn]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.cn.split(':'); setCouncil(k, +id ? mercById(+id) : null); this.render(c); UI.side(); });
    e$('cnOk').onclick = () => UI.closeAll();
  },
  succession(a) {
    UI.open(c => {
      const cands = a.ids.map(mercById).filter(m => m && m.alive);
      c.innerHTML = `<h2>The captain is dead</h2><p>${U.esc(a.old)} has fallen. The company gathers around the fire and waits for someone to speak. Who will lead ${U.esc(G.company)}?</p>
        <div class="items">${cands.map(m => `<div class="item"><span>${portraitImg(mercDoll(m), 40)} <b>${U.esc(m.name)}</b> <span class="dim sm">L${m.level} ${BACKGROUNDS[m.bg].name} · ${m.battles} battles · ${m.traits.map(x => TRAITS[x].name).join(', ')}</span></span><button class="btn tiny primary" data-heir="${m.id}">Follow ${U.esc(m.name.split(' ')[0])}</button></div>`).join('')}</div>`;
      c.querySelectorAll('[data-heir]').forEach(b => b.onclick = () => { crown(mercById(+b.dataset.heir), a.old); UI.closeAll(); UI.side(); });
    }, { closable: false });
  },
};
function policyBox(t) {
  const p = policyOf(t);
  return `<div class="pbox"><b>Governor's decree</b><div class="acts" style="margin-top:6px">${Object.keys(POLICIES).map(k => `<button class="btn tiny${p === k ? ' on' : ''}" data-pol="${k}" title="${POLICIES[k].desc}">${POLICIES[k].name}</button>`).join('')}</div><p class="dim sm">${POLICIES[p].desc}</p></div>`;
}
