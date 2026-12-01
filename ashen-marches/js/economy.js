'use strict';
/* Phase 6 economy depth: town industries that change what a town produces, player-owned
   trade caravans that travel the roads (and can be raided), and price history for charts. */

const INDUSTRIES = {
  mill: { name: 'Watermill', cost: 450, prod: { grain: 3 }, desc: '+3 grain a day.' },
  sawmill: { name: 'Sawmill', cost: 450, prod: { timber: 2.5 }, desc: '+2.5 timber a day.' },
  smelter: { name: 'Smelter', cost: 650, prod: { iron: 2 }, cons: { timber: 1 }, desc: '+2 iron a day, burns 1 timber.' },
  brewery: { name: 'Brewery', cost: 400, prod: { ale: 2 }, cons: { grain: 1 }, desc: '+2 ale a day, uses 1 grain.' },
  saltpans: { name: 'Salt pans', cost: 500, prod: { salt: 3 }, coast: true, desc: '+3 salt a day. Coastal towns only.' },
};
const MAX_INDUSTRIES = 2;
const coastalTown = t => t.kind === 'port' || (typeof nearSea === 'function' && nearSea(t));
const industriesOf = t => t.industry || [];
function industryProd(t, g) { let v = 0; for (const k of industriesOf(t)) v += (INDUSTRIES[k].prod[g] || 0); return v; }
function industryCons(t, g) { let v = 0; for (const k of industriesOf(t)) v += ((INDUSTRIES[k].cons || {})[g] || 0); return v; }
function canBuildIndustry(t, k) {
  const I = INDUSTRIES[k];
  if (!I || industriesOf(t).includes(k) || industriesOf(t).length >= MAX_INDUSTRIES || t.kind === 'keep') return false;
  if (I.coast && !coastalTown(t)) return false;
  return true;
}
function buildIndustry(t, k, ai) {
  if (!canBuildIndustry(t, k)) return false;
  const I = INDUSTRIES[k];
  if (!ai) { if (G.crowns < I.cost) return false; G.crowns -= I.cost; gainRenown(5, 'building up your towns'); }
  t.industry = industriesOf(t).concat(k);
  addLog(`${t.name} builds a ${I.name.toLowerCase()}.`, 'trade', !ai);
  return true;
}
/* AI lords build where it pays: the good with the best regional price they can make. */
function aiIndustry(f) {
  const F = G.factions[f];
  if (F.treasury < 800 || !U.chance(0.018)) return;
  const towns = G.towns.filter(t => t.owner === f && !t.siege && industriesOf(t).length < MAX_INDUSTRIES);
  if (!towns.length) return;
  const t = U.pick(towns);
  const opts = Object.keys(INDUSTRIES).filter(k => canBuildIndustry(t, k)).filter(k => { const g = Object.keys(INDUSTRIES[k].prod)[0]; return avgPrice(g) >= GOODS[g].base * 1.15 && G.towns.filter(o => industriesOf(o).includes(k)).length < 4; }).sort((a, b) => avgPrice(Object.keys(INDUSTRIES[b].prod)[0]) - avgPrice(Object.keys(INDUSTRIES[a].prod)[0]));
  if (!opts.length) return;
  F.treasury -= Math.round(INDUSTRIES[opts[0]].cost * 0.8);
  buildIndustry(t, opts[0], true);
}

/* ---------- price history ---------- */
const PRICE_DAYS = 30;
function recordPrices() {
  G.prices = G.prices || {};
  for (const t of G.towns) {
    const h = G.prices[t.id] = G.prices[t.id] || {};
    for (const g of GOOD_KEYS) { const a = h[g] = h[g] || []; a.push(priceOf(t, g)); if (a.length > PRICE_DAYS) a.shift(); }
  }
}
function sparkline(arr, w = 90, h = 22) {
  if (!arr || arr.length < 2) return '<span class="dim sm">—</span>';
  const lo = Math.min(...arr), hi = Math.max(...arr), r = Math.max(1, hi - lo);
  const pts = arr.map((v, i) => `${(i / (arr.length - 1) * (w - 4) + 2).toFixed(1)},${(h - 3 - (v - lo) / r * (h - 6)).toFixed(1)}`).join(' ');
  const up = arr[arr.length - 1] >= arr[0];
  const last = pts.split(' ').pop().split(',');
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Price over ${arr.length} days, ${lo} to ${hi}"><title>${arr.length} days: low ${lo}, high ${hi}</title><polyline points="${pts}" fill="none" stroke="${up ? 'var(--bad, #d26a5c)' : 'var(--good, #7fbf6a)'}" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="2" fill="currentColor"/></svg>`;
}
const priceHistory = (t, g) => (G.prices && G.prices[t.id] && G.prices[t.id][g]) || [];

/* ---------- player caravans ---------- */
const CARAVAN_HIRE = 25, MAX_PCARAVANS = 3;
const myCaravans = () => G.parties.filter(p => p.kind === 'caravan' && p.own);
function caravanQuote(from, to, g, qty) {
  // buy here now, sell there at today's price (it will drift on the way)
  let cost = 0, s = from.stock[g];
  for (let i = 0; i < qty; i++) { cost += Math.max(1, Math.round(GOODS[g].base * U.clamp(Math.pow(40 / Math.max(s, 3), 0.65), 0.45, 3.6))); s--; }
  const sell = sellPriceOf(to, g) * qty;
  const days = Math.ceil(U.dist(from, to) / (PARTY_KINDS.caravan.speed * 24 * 0.7));
  return { cost, sell, hire: CARAVAN_HIRE + qty, profit: sell - cost - CARAVAN_HIRE - qty, days };
}
function sendCaravan(from, to, g, qty) {
  if (myCaravans().length >= MAX_PCARAVANS) return 'You already have three caravans on the road.';
  if (from.stock[g] < qty + 2) return `${from.name} doesn't have that much ${GOODS[g].name.toLowerCase()}.`;
  const q = caravanQuote(from, to, g, qty);
  if (G.crowns < q.cost + q.hire) return 'Not enough crowns.';
  G.crowns -= q.cost + q.hire; from.stock[g] -= qty;
  const p = addParty({ kind: 'caravan', own: true, faction: 'player', x: from.x, y: from.y, strength: 5 + Math.floor(qty / 8), dest: to.id, home: from.id, cargo: { [g]: qty }, paid: q.cost + q.hire, name: `${G.company} caravan` });
  addLog(`Your caravan leaves ${from.name} with ${qty} ${GOODS[g].name.toLowerCase()} for ${to.name}.`, 'trade');
  return p;
}
function caravanArrive(p, d) {
  if (hostile(d.owner, 'player')) { addLog(`Your caravan was turned away at the gates of ${d.name} and the cargo was lost.`, 'trade', true); removeParty(p); return; }
  let got = 0;
  for (const g in p.cargo) for (let i = 0; i < p.cargo[g]; i++) { got += sellPriceOf(d, g); d.stock[g] = Math.min(220, d.stock[g] + 1); }
  G.crowns += got; G.stats.earned += got;
  const net = got - (p.paid || 0);
  G.caravanLog = (G.caravanLog || []).concat({ day: G.day, to: d.name, net }).slice(-8);
  addLog(`Your caravan sold its cargo in ${d.name} for ${got} crowns (${net >= 0 ? '+' : ''}${net} profit).`, 'trade', true);
  removeParty(p);
}
function caravanLost(p, by) {
  addLog(`Your caravan was plundered by ${FACTIONS[by] ? FACTIONS[by].name.toLowerCase() : 'raiders'} ${regionName(p)}. ${p.paid || 0} crowns lost.`, 'trade', true);
  G.caravanLog = (G.caravanLog || []).concat({ day: G.day, to: 'lost', net: -(p.paid || 0) }).slice(-8);
}

function economyDaily() {
  recordPrices();
  for (const f of MAJOR) if (!G.factions[f].dead) aiIndustry(f);
}
