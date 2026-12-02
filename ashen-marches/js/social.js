'use strict';
/* Phase 11 social layer: mercenaries who fall in love and marry within the company, children who
   grow up in the baggage train and join a year and a quarter later, veterans who retire to your
   towns and become notables there, and grudges that pass from parents to children. */

const MARRY_BOND = 70, CHILD_JOINS = 300, CHILD_GAP = 120;
const spouseOf = m => m && m.spouse ? mercById(m.spouse) : null;
function marry(a, b) {
  if (!a || !b || a === b || a.spouse || b.spouse || !a.alive || !b.alive) return false;
  a.spouse = b.id; b.spouse = a.id; a.wedDay = b.wedDay = G.day;
  addHistory(a, `Married ${b.name}`); addHistory(b, `Married ${a.name}`);
  for (const m of alive()) changeMood(m, m === a || m === b ? 20 : 4);
  G.weddings = (G.weddings || 0) + 1;
  addLog(`${a.name} and ${b.name} are married by the camp fire. The whole company gets drunk.`, 'company', true);
  return true;
}
function childName(a, b) {
  const sur = (U.chance(0.5) ? a : b).name.split(' ').slice(-1)[0];
  return U.pick(FIRST) + ' ' + sur;
}
function haveChild(a, b) {
  G.children = G.children || [];
  const c = { id: nid(), name: childName(a, b), parents: [a.id, b.id], pnames: [a.name, b.name], born: G.day, bg: U.pick([a.bg, b.bg]), traits: [U.pick(a.traits), U.pick(b.traits)].filter((t, i, arr) => t && TRAITS[t] && arr.indexOf(t) === i).slice(0, 2), joined: false };
  G.children.push(c); a.lastChild = b.lastChild = G.day;
  addLog(`${a.name} and ${b.name} have a child, ${c.name.split(' ')[0]}. The baggage train has a new recruit, in a year or so.`, 'company', true);
  return c;
}
/* A grown child joins the company, inheriting their parents' friends and grudges. */
function childJoins(c) {
  const m = makeMerc(BACKGROUNDS[c.bg] ? c.bg : 'farmhand', 1);
  m.name = c.name; m.traits = Array.from(new Set(c.traits.concat(m.traits))).slice(0, 3); m.joined = G.day; m.childOf = c.parents.slice();
  m.history = [`Child of ${c.pnames.join(' and ')}`, 'Grew up in the baggage train'];
  m.hp = mstat(m, 'mhp');
  G.roster.push(m); c.joined = G.day; c.mercId = m.id;
  for (const pid of c.parents) {
    const p = mercById(pid);
    if (p && p.alive) { bond(m, p, 60); changeMood(p, 15); }
    // grudges and friendships pass down a generation
    const pb = (p && p.bonds) || {};
    for (const oid in pb) {
      const o = mercById(+oid); if (!o || !o.alive || o === m || c.parents.includes(o.id)) continue;
      if (pb[oid] <= -30) { bond(m, o, -35); recordFeud(p || { name: c.pnames[0] }, o); }
      if (pb[oid] >= 50) bond(m, o, 25);
    }
    // the children of an old rival inherit the feud too
    for (const k of G.children) if (k !== c && k.joined && k.mercId) {
      const km = mercById(k.mercId); if (!km || !km.alive) continue;
      if (k.parents.some(kp => (pb[kp] || 0) <= -30)) { bond(m, km, -45); recordFeud({ name: c.pnames.join(' & ') }, { name: k.pnames.join(' & ') }, true); }
    }
  }
  addLog(`${m.name}, child of ${c.pnames.join(' and ')}, is old enough to carry a spear and joins the company.`, 'company', true);
  return m;
}
function recordFeud(a, b, generations) {
  G.feuds = G.feuds || [];
  const key = [a.name, b.name].sort().join(' / ');
  if (G.feuds.some(f => f.key === key)) return;
  G.feuds.push({ key, a: a.name, b: b.name, since: G.day, generations: !!generations });
  addLog(`The feud between ${a.name} and ${b.name} passes to the next generation.`, 'company');
}
function socialDaily() {
  const ms = alive();
  // love: close friends may marry
  if (G.day % 3 === 0) for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
    const a = ms[i], b = ms[j];
    if (!a.spouse && !b.spouse && bondOf(a, b) >= MARRY_BOND && U.chance(0.06)) { marry(a, b); break; }
  }
  // children
  for (const a of ms) {
    const b = spouseOf(a); if (!b || !b.alive || a.id > b.id) continue;
    const kids = (G.children || []).filter(c => c.parents.includes(a.id)).length;
    if (kids < 2 && G.day - Math.max(a.wedDay || 0, a.lastChild || 0) > CHILD_GAP && U.chance(0.012)) haveChild(a, b);
  }
  for (const c of G.children || []) if (!c.joined && G.day - c.born >= CHILD_JOINS && alive().length < rosterCap()) childJoins(c);
  // widowhood
  for (const a of ms) { const b = a.spouse && mercById(a.spouse); if (a.spouse && (!b || !b.alive)) { a.widowed = a.spouse; a.spouse = null; changeMood(a, -25); addHistory(a, 'Widowed'); } }
  // veterans who retired to your towns steady them
  for (const n of G.notables || []) if (n.role === 'veteran') { const t = townById(n.townId); if (t && t.owner === 'player') { t.loyalty = Math.min(100, (t.loyalty ?? 60) + 0.2); if (G.day % 10 === 0 && t.garrison < 10) t.garrison++; } }
}
/* In battle, a married pair fighting side by side holds firmer. */
function socialBattleBonus(B) {
  for (const u of B.units) { if (u.team !== 'P' || !u.ref) continue; const m = mercById(u.ref), s = spouseOf(m); if (s && B.units.some(o => o.ref === s.id)) { u.resolve += 6; u.married = true; } }
}

/* ---------- retiring to a town: the veteran becomes one of its notables ---------- */
const VET_TRAIT = { brave: 'proud', hardened: 'proud', loyal: 'kind', pious: 'kind', greedy: 'greedy', cowardly: 'fearful', haunted: 'fearful' };
function retireToTown(m, t) {
  if (!canRetire(m) || !t || t.owner !== 'player' || t.kind === 'keep') return false;
  const trait = VET_TRAIT[m.traits.find(x => VET_TRAIT[x])] || 'kind';
  if (!retireMerc(m)) return false;
  G.notables = G.notables || [];
  G.notables.push({ id: nid(), townId: t.id, name: m.name, role: 'veteran', trait, opinion: 85, met: true, lastFavour: 0, look: m.looks, veteranOf: G.company });
  const L = (G.legends || []).find(l => l.id === m.id); if (L) L.fate = `Retired to ${t.name} as one of its notables (day ${G.day})`;
  addLog(`${m.name} settles in ${t.name}, buys a house by the gate and becomes one of the town's notables.`, 'company', true);
  return true;
}
function socialBox() {
  const pairs = alive().filter(m => m.spouse && m.id < m.spouse).map(m => `${U.esc(m.name.split(' ')[0])} & ${U.esc(mercById(m.spouse).name.split(' ')[0])}`);
  const kids = (G.children || []).filter(c => !c.joined).map(c => `${U.esc(c.name.split(' ')[0])} (${Math.max(0, CHILD_JOINS - (G.day - c.born))} days to come of age)`);
  const feuds = (G.feuds || []).slice(-3).map(f => `${U.esc(f.a)} vs ${U.esc(f.b)}`);
  if (!pairs.length && !kids.length && !feuds.length) return '';
  return `<div class="pbox sm"><b>Families</b>${pairs.length ? `<div>Married: ${pairs.join(' · ')}</div>` : ''}${kids.length ? `<div>In the baggage train: ${kids.join(' · ')}</div>` : ''}${feuds.length ? `<div class="neg">Feuds: ${feuds.join(' · ')}</div>` : ''}</div>`;
}
