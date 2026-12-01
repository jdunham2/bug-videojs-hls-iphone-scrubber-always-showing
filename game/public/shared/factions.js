// Factions of the open world: reputation tiers, territory grids per region and faction vendor stock.
// Shared by server (authoritative) and client (minimap borders, vendor UI).
export const FACTIONS = {
  watch: { name: 'The Watch', color: '#e8a33d', sub: 'Captain Bryn\'s soldiers hold the roads', soldier: 'watchman' },
  witches: { name: 'Marsh Witches', color: '#5ac87a', sub: 'Keepers of the drowned fires', soldier: 'bogwitch' },
  clans: { name: 'Stormspire Clans', color: '#5aa0e8', sub: 'Mountain folk who bow to no crown', soldier: 'clansman' },
};
export const FKEYS = Object.keys(FACTIONS);
export const REP_TIERS = [{ at: 0, name: 'Neutral' }, { at: 300, name: 'Friendly' }, { at: 900, name: 'Honored' }, { at: 2000, name: 'Revered' }, { at: 4000, name: 'Exalted' }];
export const repTier = (v = 0) => { let t = 0; for (let i = 0; i < REP_TIERS.length; i++) if (v >= REP_TIERS[i].at) t = i; return t; };
export const REP = { event: 60, war: 150, bounty: 40, kill: 1, sector: 25 };

// ---- territory: a TERR_N × TERR_N grid over each open region (cells outside the region bound are ignored) ----
export const TERR_N = 6, TERR_SPAN = 180; // the grid spans -90..90 on both axes
export const TERR_REGIONS = ['marsh', 'peaks', 'citadel'];
export const cellOf = (x, z) => { const s = TERR_SPAN / TERR_N, i = Math.floor((x + TERR_SPAN / 2) / s), j = Math.floor((z + TERR_SPAN / 2) / s); return i < 0 || j < 0 || i >= TERR_N || j >= TERR_N ? -1 : j * TERR_N + i; };
export const cellCenter = (c) => { const s = TERR_SPAN / TERR_N; return { x: -TERR_SPAN / 2 + (c % TERR_N + 0.5) * s, z: -TERR_SPAN / 2 + (Math.floor(c / TERR_N) + 0.5) * s }; };
export const cellLive = (c) => { const p = cellCenter(c); return Math.hypot(p.x, p.z) < 86; };
export const neighbours = (c) => { const i = c % TERR_N, j = Math.floor(c / TERR_N), out = []; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < TERR_N && b < TERR_N) out.push(b * TERR_N + a); } return out; };
/** owner of a cell: the strongest faction with at least 20 influence (null = wild) */
export function ownerOf(cell) { let best = null, bv = 19; for (const k of FKEYS) if ((cell[k] || 0) > bv) { bv = cell[k]; best = k; } return best; }
/** contested: the top two factions are both established and within 12 influence of each other */
export function contested(cell) { const v = FKEYS.map((k) => cell[k] || 0).sort((a, b) => b - a); return v[1] >= 25 && v[0] - v[1] < 12; }
/** starting map: each region leans to its home faction, the Watch holds the south road, the Citadel is a three-way split */
export function initialTerritory(region) {
  const out = [];
  for (let c = 0; c < TERR_N * TERR_N; c++) {
    const p = cellCenter(c), cell = { watch: 0, witches: 0, clans: 0 };
    if (!cellLive(c)) { out.push(cell); continue; }
    if (p.z > 40) cell.watch = 60;
    if (region === 'marsh') { cell.witches = p.z > 40 ? 20 : 55; if (p.x > 40 && p.z < 0) cell.clans = 50; }
    else if (region === 'peaks') { cell.clans = p.z > 40 ? 25 : 60; if (p.x < -40) cell.witches = 50; }
    else { const a = Math.atan2(p.x, p.z); cell.witches = a < -0.9 ? 50 : 20; cell.clans = a > 0.9 ? 50 : 20; cell.watch = Math.max(cell.watch, Math.abs(a) <= 0.9 || p.z > 0 ? 45 : 15); }
    out.push(cell);
  }
  return out;
}

// ---- vendors: a quartermaster per faction in Emberhold, stock unlocks by reputation tier ----
export const VENDORS = {
  watch: { npc: 'Quartermaster Hale', x: -5, z: -10 },
  witches: { npc: 'Mother Sedge', x: 3.8, z: -10.8 },
  clans: { npc: 'Torvald Stonehand', x: 9.4, z: -4.9 },
};
export const STOCK = {
  watch: [
    { id: 'w_potions', tier: 1, cost: 120, kind: 'potions', name: 'Watch Field Kit', desc: 'Refill your potions' },
    { id: 'w_gear', tier: 2, cost: 900, kind: 'gear', name: 'Watch Bulwark', desc: 'Epic armour (+armour)', slot: 'chest', bonus: 'armor' },
    { id: 'w_title', tier: 3, cost: 1500, kind: 'cos', cos: 'title_warden_of_roads', name: 'Title: Warden of Roads' },
    { id: 'w_steed', tier: 4, cost: 4000, kind: 'cos', cos: 'steed_watch', name: 'Watch Charger', desc: 'Armoured warhorse' },
  ],
  witches: [
    { id: 'm_potions', tier: 1, cost: 120, kind: 'potions', name: 'Bog Brew Satchel', desc: 'Refill your potions' },
    { id: 'm_gear', tier: 2, cost: 900, kind: 'gear', name: 'Witchwoven Hood', desc: 'Epic helm (+damage)', slot: 'helm', bonus: 'dmgPct' },
    { id: 'm_aura', tier: 3, cost: 1500, kind: 'cos', cos: 'aura_bogfire', name: 'Bogfire Aura' },
    { id: 'm_title', tier: 4, cost: 4000, kind: 'cos', cos: 'title_coven', name: 'Title: Of the Coven' },
  ],
  clans: [
    { id: 'c_potions', tier: 1, cost: 120, kind: 'potions', name: 'Clan Rations', desc: 'Refill your potions' },
    { id: 'c_gear', tier: 2, cost: 900, kind: 'gear', name: 'Stormhide Treads', desc: 'Epic boots (+move speed)', slot: 'boots', bonus: 'speed' },
    { id: 'c_title', tier: 3, cost: 1500, kind: 'cos', cos: 'title_stormsworn', name: 'Title: Stormsworn' },
    { id: 'c_steed', tier: 4, cost: 4000, kind: 'cos', cos: 'steed_ram', name: 'Stormspire Ram', desc: 'Sure-footed mountain ram' },
  ],
};
export const FACTION_COSMETICS = {
  title_warden_of_roads: { type: 'title', name: 'Warden of Roads', color: '#e8a33d' },
  steed_watch: { type: 'steed', name: 'Watch Charger', color: '#8a6a3a' },
  aura_bogfire: { type: 'aura', name: 'Bogfire', color: '#5ac87a', color2: '#d0ff9a' },
  title_coven: { type: 'title', name: 'Of the Coven', color: '#5ac87a' },
  title_stormsworn: { type: 'title', name: 'Stormsworn', color: '#5aa0e8' },
  steed_ram: { type: 'steed', name: 'Stormspire Ram', color: '#c8c0b0' },
};
/** which faction a bounty kind pays reputation to */
export const BOUNTY_FACTION = { kill: 'watch', elite: 'clans', boss: 'clans', dungeon: 'watch', wave: 'watch', rift: 'witches', event: 'witches', fish: 'witches' };
export const WAR_TIME = 150;
