'use strict';
/* Phase 5: gear quality (crude, standard, fine, masterwork), unique items carried by rivals,
   and crafting at a smithy from iron and timber. Items stay { id, base, q?, unique? }. */

const QUALITY = [
  { name: 'Crude', dmg: 0.85, hit: -5, armor: 0.8, def: -2, value: 0.5, col: '#8a7a64' },
  { name: 'Standard', dmg: 1, hit: 0, armor: 1, def: 0, value: 1, col: '#cfc6b4' },
  { name: 'Fine', dmg: 1.12, hit: 3, armor: 1.15, def: 2, value: 1.8, col: '#9fc4e8' },
  { name: 'Masterwork', dmg: 1.25, hit: 6, armor: 1.3, def: 4, value: 3, col: '#e6b34d' },
];
const qOf = it => (it && it.q != null ? it.q : 1);

/* Effective stats of one item after quality. */
function itemDef(it) {
  if (!it) return null;
  const B = ITEMS[it.base], Q = QUALITY[qOf(it)], d = Object.assign({}, B);
  if (B.dmg) { d.dmg = [Math.round(B.dmg[0] * Q.dmg), Math.round(B.dmg[1] * Q.dmg)]; d.hit = (B.hit || 0) + Q.hit; }
  if (B.armor != null) d.armor = B.armor ? Math.round(B.armor * Q.armor) : 0;
  if (B.def != null) d.def = Math.max(1, B.def + Q.def);
  d.value = Math.round(B.value * Q.value * (it.unique ? 2.5 : 1));
  d.name = itemName(it);
  return d;
}
function itemName(it) {
  if (!it) return '—';
  if (it.unique) return it.unique.name;
  const q = qOf(it);
  return (q === 1 ? '' : QUALITY[q].name + ' ') + ITEMS[it.base].name;
}
const itemValue = it => itemDef(it).value;

/* Shops and loot roll a quality; better towns and smithies sell better gear. */
function rollQuality(bias) {
  const r = Math.random() + (bias || 0);
  return r < 0.18 ? 0 : r < 0.8 ? 1 : r < 0.97 ? 2 : 3;
}
function makeQItem(base, bias) { const it = makeItem(base); const q = rollQuality(bias); if (q !== 1) it.q = q; return it; }

/* Rivals carry something worth taking. */
const UNIQUE_ADJ = ['Widowmaker', 'Grudge', 'Last Word', 'Oathbreaker', 'Mercy', 'Gallows-Friend', 'Thirst', 'Red Harvest'];
function uniqueFor(r) {
  const L = r.level || 1;
  const base = L >= 5 ? 'greatsword' : L >= 4 ? 'lance' : U.pick(['sword', 'axe', 'mace']);
  const who = r.name.split(' ')[0];
  const mods = U.pick([{ melee: 4 + L }, { resolve: 8 + L * 2 }, { mhp: 6 + L * 2 }, { def: 2 + Math.ceil(L / 2) }]);
  const desc = Object.entries(mods).map(([k, v]) => `+${v} ${{ melee: 'melee', resolve: 'resolve', mhp: 'hitpoints', def: 'defence' }[k]}`).join(', ');
  return Object.assign(makeItem(base), { q: 3, unique: { name: `${who}'s ${U.pick(UNIQUE_ADJ)}`, mods, desc, from: r.name } });
}
/* Mods from equipped uniques feed straight into mstat via modsOf. */
function gearMods(m) { const out = []; for (const s of ['weapon', 'armor', 'helmet', 'shield']) if (m[s] && m[s].unique) out.push(m[s].unique.mods); return out; }

/* ---------- crafting ---------- */
const CRAFTABLE = ['sword', 'axe', 'mace', 'spear', 'halberd', 'greatsword', 'crossbow', 'bow', 'mail', 'scale', 'kettle', 'greathelm', 'kite'];
function recipe(base) {
  const B = ITEMS[base];
  const wood = base === 'bow' || base === 'crossbow' || base === 'spear' || base === 'halberd' || base === 'kite';
  return { iron: Math.max(1, Math.round(B.value / 120)) - (base === 'bow' ? 1 : 0), timber: wood ? 2 : B.slot === 'weapon' ? 1 : 0, crowns: Math.round(B.value * 0.3) };
}
const canCraft = base => { const r = recipe(base); return G.cargo.iron >= r.iron && G.cargo.timber >= r.timber && G.crowns >= r.crowns; };
function craft(base) {
  if (!keepHas('smithy') || !canCraft(base)) return null;
  const r = recipe(base);
  G.cargo.iron -= r.iron; G.cargo.timber -= r.timber; G.crowns -= r.crowns;
  const roll = Math.random() + (G.renown || 0) / 2000;
  const it = makeItem(base); it.q = roll < 0.45 ? 1 : roll < 0.88 ? 2 : 3;
  G.stash.push(it);
  addLog(`The Greywatch smithy forged a ${itemName(it).toLowerCase()}.`, 'company');
  return it;
}
const reforgeCost = it => ({ iron: 2 + qOf(it), crowns: Math.round(ITEMS[it.base].value * 0.25 * (qOf(it) + 1)) });
function reforge(it) {
  if (!keepHas('smithy') || it.unique || qOf(it) >= 3) return false;
  const c = reforgeCost(it);
  if (G.cargo.iron < c.iron || G.crowns < c.crowns) return false;
  G.cargo.iron -= c.iron; G.crowns -= c.crowns;
  it.q = qOf(it) + 1;
  addLog(`Reforged into a ${itemName(it).toLowerCase()}.`, 'company');
  return true;
}
