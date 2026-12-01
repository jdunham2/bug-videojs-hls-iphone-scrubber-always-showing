'use strict';
/* Phase 10 company management: deployment formations saved per kind of battle, gear loadouts
   for the whole company, a quartermaster who buys food and repairs the ship on arrival in town,
   and veteran specialisations at level 8. */

/* ---------- specialisations ---------- */
const SPECS = {
  champion: { name: 'Champion', desc: '+10 melee, +10 resolve and +10 hitpoints. Leads from the front.', mods: { melee: 10, resolve: 10, mhp: 10 } },
  tactician: { name: 'Tactician', desc: 'A deeper deployment zone for the whole company, and +8 initiative.', mods: {} },
  quartermaster: { name: 'Quartermaster', desc: 'The company eats 15% less, wages fall 5%, and quartermaster duties cost nothing.', mods: {} },
  surgeon: { name: 'Surgeon', desc: 'Soldiers who fall in battle are 40% less likely to die.', mods: {} },
};
const SPEC_LEVEL = 8;
const hasSpec = k => alive().some(m => m.spec === k);
const canSpecialise = m => m && m.alive && m.level >= SPEC_LEVEL && !m.spec;
function chooseSpec(m, k) {
  if (!canSpecialise(m) || !SPECS[k]) return false;
  m.spec = k; addHistory(m, `Became the company's ${SPECS[k].name.toLowerCase()}`);
  addLog(`${m.name} becomes a ${SPECS[k].name.toLowerCase()}.`, 'company', true);
  return true;
}
const specMods = m => m.spec && SPECS[m.spec] ? [SPECS[m.spec].mods] : [];
function specBox(m) {
  if (m.spec) return `<div class="pbox sm"><b>${SPECS[m.spec].name}</b> · ${SPECS[m.spec].desc}</div>`;
  if (!canSpecialise(m)) return m.level >= SPEC_LEVEL - 2 ? `<div class="pbox sm dim">At level ${SPEC_LEVEL} ${U.esc(m.name.split(' ')[0])} can specialise: champion, tactician, quartermaster or surgeon.</div>` : '';
  return `<div class="pbox"><b>Choose a specialisation</b><p class="dim sm">A level ${SPEC_LEVEL} veteran takes on a permanent role.</p><div class="acts">${Object.keys(SPECS).map(k => `<button class="btn tiny" data-spec="${k}" title="${SPECS[k].desc}">${SPECS[k].name}</button>`).join('')}</div></div>`;
}

/* ---------- formations ---------- */
const FORMATION_KINDS = { field: 'Open field', siege: 'Assaults', defend: 'Defending walls', deck: 'Boarding actions' };
function battleKind(B) { return B.terrain === 'deck' ? 'deck' : B.defend ? 'defend' : B.terrain === 'siege' ? 'siege' : 'field'; }
function saveFormation(B) {
  B = B || Battle.B; if (!B) return 0;
  G.formations = G.formations || {};
  const f = {}; let n = 0;
  for (const u of B.units) if (u.team === 'P' && u.ref && !u.noncombat) { f[u.ref] = [u.x, u.y]; n++; }
  G.formations[battleKind(B)] = f;
  return n;
}
/* At deployment, put everyone back where they stood last time in this kind of battle. */
function applyFormation(B) {
  const f = G.formations && G.formations[battleKind(B)]; if (!f) return 0;
  let n = 0;
  for (const u of B.units) {
    if (u.team !== 'P' || !u.ref || !f[u.ref]) continue;
    const [x, y] = f[u.ref];
    if (x < (B.deployMin || 0) || x > B.deployMax || !passable(x, y)) continue;
    const o = unitAt(x, y); if (o && o !== u) { if (o.team !== 'P') continue; o.x = o.px = u.x; o.y = o.py = u.y; }
    u.x = u.px = x; u.y = u.py = y; n++;
  }
  B.formationApplied = n;
  return n;
}

/* ---------- loadouts ---------- */
const GEAR_SLOTS = ['weapon', 'armor', 'helmet', 'shield'];
function saveLoadout(name) {
  G.loadouts = G.loadouts || {};
  const L = {};
  for (const m of alive()) { L[m.id] = {}; for (const s of GEAR_SLOTS) L[m.id][s] = m[s] ? m[s].id : null; }
  G.loadouts[name] = L;
  return Object.keys(L).length;
}
/* Re-equip everyone from a loadout: items come out of the stash or off other soldiers. */
function applyLoadout(name) {
  const L = G.loadouts && G.loadouts[name]; if (!L) return 0;
  let moved = 0;
  // everything not wanted where it is goes back to the stash first
  const want = new Map(); for (const id in L) for (const s of GEAR_SLOTS) if (L[id][s]) want.set(L[id][s], [+id, s]);
  for (const m of alive()) for (const s of GEAR_SLOTS) { const it = m[s]; if (it && (!want.has(it.id) || want.get(it.id)[0] !== m.id) && L[m.id]) { G.stash.push(it); m[s] = null; moved++; } }
  for (const m of alive()) {
    const l = L[m.id]; if (!l) continue;
    for (const s of GEAR_SLOTS) {
      if (!l[s] || (m[s] && m[s].id === l[s])) continue;
      const it = G.stash.find(x => x.id === l[s]); if (!it) continue;
      if (s === 'shield' && m.weapon && ITEMS[m.weapon.base].twoHand) continue;
      if (m[s]) G.stash.push(m[s]);
      G.stash = G.stash.filter(x => x !== it); m[s] = it; moved++;
    }
    if (!m.weapon) { const any = G.stash.find(x => ITEMS[x.base].slot === 'weapon'); if (any) { G.stash = G.stash.filter(x => x !== any); m.weapon = any; } }
  }
  return moved;
}

/* ---------- the quartermaster ---------- */
const QM_FEE = 3; // crowns a day, unless a quartermaster specialist serves
function quartermasterVisit(t) {
  if (!G.qm || !G.qm.on || !t || hostile(t.owner, 'player')) return [];
  const out = [], ms = alive().length;
  const want = (G.qm.days || 10) * ms - G.food;
  if (want > 0) {
    const p = foodPrice(t), n = Math.min(want, Math.floor(G.crowns / p));
    if (n > 0) { G.food += n; G.crowns -= n * p; out.push(`bought ${n} provisions (${n * p} crowns)`); }
  }
  if (G.ship && G.ship.hull < 100 && typeof harbourTown === 'function' && harbourTown(t)) {
    const c = repairCost(); if (G.crowns >= c) { G.crowns -= c; G.ship.hull = 100; out.push(`repaired the ${G.ship.name} (${c} crowns)`); }
  }
  if (out.length) addLog(`The quartermaster ${out.join(' and ')} in ${t.name}.`, 'trade');
  return out;
}
const qmFee = () => G.qm && G.qm.on && !hasSpec('quartermaster') ? QM_FEE * 7 : 0;

/* ---------- the Company tab ---------- */
function companyToolsBox() {
  const L = G.loadouts || {}, F = G.formations || {};
  return `<div class="pbox"><b>Company management</b>
    <div class="sm dim">Loadouts store everyone's gear; equip one to swap the whole company at once.</div>
    <div class="row wrap" style="gap:6px;margin:4px 0">${['A', 'B'].map(k => `<button class="btn tiny" data-lsave="${k}">Save loadout ${k}</button><button class="btn tiny" data-lapply="${k}" ${L[k] ? '' : 'disabled'}>Equip ${k}</button>`).join('')}</div>
    <div class="sm"><label><input type="checkbox" id="cQm" ${G.qm && G.qm.on ? 'checked' : ''}> Quartermaster: buy food up to <select id="cQmDays" aria-label="Days of food">${[5, 10, 20].map(d => `<option value="${d}" ${(G.qm && G.qm.days || 10) === d ? 'selected' : ''}>${d}</option>`).join('')}</select> days and repair the ship in every friendly town${hasSpec('quartermaster') ? ' (free: you have a quartermaster)' : ` (${QM_FEE} crowns a day)`}</label></div>
    <div class="sm dim">Saved formations: ${Object.keys(FORMATION_KINDS).map(k => `${FORMATION_KINDS[k]} ${F[k] ? '✓' : '–'}`).join(' · ')}. Save one from the deployment screen.</div></div>`;
}
function bindCompanyTools(el, ui) {
  el.querySelectorAll('[data-lsave]').forEach(b => b.onclick = () => { const n = saveLoadout(b.dataset.lsave); ui.toast(`Loadout ${b.dataset.lsave} saved for ${n} soldiers.`, 'company'); ui.side(); });
  el.querySelectorAll('[data-lapply]').forEach(b => b.onclick = () => { const n = applyLoadout(b.dataset.lapply); ui.toast(`Loadout ${b.dataset.lapply}: ${n} items moved.`, 'company'); ui.side(); });
  const q = el.querySelector('#cQm'); if (q) q.onchange = () => { G.qm = G.qm || { days: 10 }; G.qm.on = q.checked; ui.side(); };
  const qd = el.querySelector('#cQmDays'); if (qd) qd.onchange = () => { G.qm = G.qm || { on: false }; G.qm.days = +qd.value; };
}
