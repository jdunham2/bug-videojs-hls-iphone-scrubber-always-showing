'use strict';
/* Phase 12 world variety: besides the classic Marches, a scenario code can pick one of three other
   lands. Each keeps the same houses and kinds of town (so every system works), but has its own town
   names, its own shape of land and water, and its own trade routes:
   - the Shattered Isles: an archipelago, islands joined by ferry lanes;
   - the Long Valley: a great river across the land, crossed at bridges and fords, with a river road;
   - the High Kingdom: mountains everywhere, towns in the valleys, a few precious passes. */

const LAYOUTS = {
  classic: { name: 'The Ashen Marches', code: '', desc: 'The classic map: open country, the Ashwall ridge, the Saltfang coast.' },
  archipelago: { name: 'The Shattered Isles', code: 'A', desc: 'An archipelago. Islands joined by ferry lanes; coastal fights everywhere.',
    names: ['Valcrest Isle', 'Kelpmeadow', 'Ironreef', 'Goldmere Quay', 'Saltmarsh', 'Driftwood', 'Barnacle Hythe', 'Blackmaw Rock', 'Grimscar Skerry', 'Sanctum of Ash', 'Cinder Atoll', 'Saltfang', 'Gullrock', "Wrecker's Cove"] },
  river: { name: 'The Long Valley', code: 'R', desc: 'A great river splits the land. Cross at bridges and fords; the river road carries the trade.',
    names: ['Valcrest Keep', 'Ferrybank', 'Thornwick Weir', 'Goldmere', 'Saltmarsh', 'Millbrook', 'Reedholm', 'Blackmaw Hold', 'Grimscar Ford', 'Sanctum of Ash', 'Cinderford', 'Saltfang', 'Gullrock', 'Eelmouth'] },
  mountain: { name: 'The High Kingdom', code: 'M', desc: 'Mountains everywhere. Towns sit in the valleys and the few passes are worth fighting for.',
    names: ['Valcrest Eyrie', 'Highpasture', 'Deepdelve', 'Goldmere', 'Saltmarsh', 'Pinescar', "Shepherd's Rest", 'Blackmaw Hold', 'Grimscar', 'Sanctum of Ash', 'Cinder Tarn', 'Saltfang', 'Gullrock', 'Cragwood'] },
};
const LAYOUT_BY_CODE = { A: 'archipelago', R: 'river', M: 'mountain' };
const layoutOf = g => (g && g.layout && LAYOUTS[g.layout]) ? g.layout : 'classic';

/* The river's course across the land (deterministic: it is part of the map, not the seed). */
const riverY = x => 410 + Math.sin(x / 230) * 125 + Math.sin(x / 97 + 1) * 28;
const RIVER_HALF = 15;

/* Town sites for a layout. Always deterministic, so the terrain can be rebuilt from the layout alone. */
function layoutTowns(layout) {
  const L = LAYOUTS[layout];
  if (!L || !L.names) return TOWNS;
  return TOWNS.map((d, i) => {
    let { x, y } = d;
    if (layout === 'river' && d.kind !== 'port' && x < 1800) {
      const ry = riverY(x), side = y < ry ? -1 : 1;
      y = U.clamp(Math.round(ry + side * Math.max(58, Math.abs(y - ry) * 0.45)), 60, 740);
    }
    if (layout === 'mountain') { x = Math.round(x + Math.sin(i * 2.1) * 18); y = Math.round(y + Math.cos(i * 1.7) * 18); }
    return Object.assign({}, d, { name: L.names[i] || d.name, x, y });
  });
}
/* Points that must stay dry land: towns, the company's starting camp, the keep site and the ruins. */
function layoutLandPts(layout) {
  return layoutTowns(layout).map(t => ({ x: t.x, y: t.y })).concat([{ x: 250, y: 380 }, { x: 690, y: 320 }, { x: 1500, y: 400 }, { x: 1640, y: 470 }, { x: 1380, y: 640 }, { x: 760, y: 640 }, { x: 980, y: 420 }]);
}
function prepLayout() {
  W.layout = layoutOf(G);
  W.townPts = layoutTowns(W.layout);
  W.landPts = W.layout === 'classic' ? null : layoutLandPts(W.layout);
}
/* Extra water for a layout (the classic coast is handled by isSea itself). */
function layoutSea(x, y) {
  const L = W.layout;
  if (!L || L === 'classic' || !W.landPts) return false;
  let dmin = 1e9; for (const p of W.landPts) { const d = Math.abs(p.x - x) + Math.abs(p.y - y); if (d < dmin) dmin = d; }
  if (L === 'archipelago') {
    const n = fbm(W.noiseE, x / 120 + 3, y / 120 + 5, 2) - 0.5;
    return dmin > 150 + n * 120;
  }
  if (L === 'river') {
    if (dmin < 48 || x > 1830) return false;
    const n = fbm(W.noiseM, x / 60 + 2, 1.7, 2) - 0.5;
    return Math.abs(y - riverY(x)) < RIVER_HALF + n * 8;
  }
  return false;
}
/* Extra height for a layout, applied before towns flatten their ground. */
function layoutElev(x, y, e) {
  if (W.layout === 'mountain') return e + 0.1 + (fbm(W.noiseM, x / 95 + 9, y / 95 + 3, 3) - 0.45) * 0.32;
  if (W.layout === 'river') { const d = Math.abs(y - riverY(x)); return e - Math.max(0, 1 - d / 140) * 0.12; } // a broad, low valley floor
  return e;
}
/* Crossing water: ferries in the isles, fords on the river. */
function layoutSeaSpeed() { return W.layout === 'archipelago' ? 0.4 : W.layout === 'river' ? 0.3 : 0.08; }
/* Trade routes beyond the spanning tree. */
function layoutRoads(edges) {
  const L = layoutOf(G), has = (a, b) => edges.some(e => (e[0] === a && e[1] === b) || (e[0] === b && e[1] === a));
  if (L === 'archipelago') {
    // ferry lanes: every island town also runs boats to its nearest neighbour across the water
    for (const t of G.towns) { if (t.kind === 'keep') continue; const o = G.towns.filter(x => x !== t && x.kind !== 'keep' && (x.x < RIDGE_X) === (t.x < RIDGE_X)).sort((a, b) => U.dist(a, t) - U.dist(b, t))[1]; if (o && U.dist(o, t) < 380 && !has(t.id, o.id)) edges.push([t.id, o.id]); }
  }
  if (L === 'river') {
    // the river road: a chain along each bank, west to east
    for (const side of [-1, 1]) {
      const bank = G.towns.filter(t => t.kind !== 'keep' && t.x < RIDGE_X && Math.sign(t.y - riverY(t.x)) === side).sort((a, b) => a.x - b.x);
      for (let i = 0; i < bank.length - 1; i++) if (!has(bank[i].id, bank[i + 1].id)) edges.push([bank[i].id, bank[i + 1].id]);
    }
  }
  if (L === 'mountain') {
    // only the spanning tree and the pass: drop the classic extra roads
    return edges.filter(([a, b]) => !(a === 0 && b === 2) && !(a === 5 && b === 6));
  }
  return edges;
}
function layoutCode(layout) { return (LAYOUTS[layout] && LAYOUTS[layout].code) || ''; }
function layoutBox() {
  const L = LAYOUTS[layoutOf(G)];
  return `<div class="pbox sm"><b>${U.esc(L.name)}</b> · ${U.esc(L.desc)}</div>`;
}
