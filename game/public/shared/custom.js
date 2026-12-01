// Player-made dungeons: the layout format the editor writes, validation (solvable + fair) run on both client and
// server, and conversion into the same structure generateDungeon() returns so zones/rendering reuse everything.
import { TILE, BIOME_INFO } from './dungeon.js';
import { AFFIX_KEYS } from './enemies.js';

// tile chars: 0 wall, 1 floor, 3 lava, 4 ice, 5 floor with a spike trap
export const C_TILES = { 0: 'Wall', 1: 'Floor', 3: 'Lava', 4: 'Ice', 5: 'Spike trap' };
export const C_MIN = 16, C_MAX = 40, C_DEFAULT = 28;
export const C_BIOMES = ['crypt', 'forge', 'frozen', 'heart'];
export const C_BOSSES = ['boss', 'matriarch', 'drake', 'colossus', 'warden'];
/** threat weight per spawn type: the total is capped so layouts stay fair */
export const C_THREAT = { skeleton: 1, imp: 1, cultist: 1.2, spiderling: 0.6, wraith: 1.5, healer: 1.5, bomber: 1.5, shieldbearer: 2, burrower: 2, brute: 2.5 };
export const C_LIMITS = { spawns: 48, threat: 64, elites: 6, traps: 40, safeRadius: 5, minPath: 8, minFloor: 60, lavaShare: 0.25, shrines: 3 };
export const C_SHRINES = ['fury', 'swift', 'fortune', 'warding'];

export function blankLayout(w = C_DEFAULT, h = C_DEFAULT) {
  const t = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) t.push(x > 0 && y > 0 && x < w - 1 && y < h - 1 && x >= 3 && x <= 9 && y >= h - 10 && y <= h - 4 ? '1' : '0');
  return { v: 1, name: 'Untitled dungeon', biome: 'crypt', w, h, tiles: t.join(''), start: [6, h - 7], boss: null, spawns: [], shrines: [] };
}
const walkable = (c) => c === '1' || c === '4' || c === '5';

/** returns { ok, errors: [], warnings: [], stats } — the same rules run in the editor and on the server */
export function validateLayout(L) {
  const errors = [], warnings = [], stats = {};
  if (!L || typeof L !== 'object') return { ok: false, errors: ['No layout.'], warnings, stats };
  const w = L.w | 0, h = L.h | 0;
  if (w < C_MIN || h < C_MIN || w > C_MAX || h > C_MAX) errors.push(`Size must be ${C_MIN}–${C_MAX} tiles per side.`);
  if (typeof L.tiles !== 'string' || L.tiles.length !== w * h || /[^01345]/.test(L.tiles)) { errors.push('The tile grid is corrupt.'); return { ok: false, errors, warnings, stats }; }
  if (!C_BIOMES.includes(L.biome)) errors.push('Unknown biome.');
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '0' : L.tiles[y * w + x]);
  for (let x = 0; x < w; x++) if (at(x, 0) !== '0' || at(x, h - 1) !== '0') { errors.push('The outer edge must be wall.'); break; }
  for (let y = 0; y < h && !errors.includes('The outer edge must be wall.'); y++) if (at(0, y) !== '0' || at(w - 1, y) !== '0') { errors.push('The outer edge must be wall.'); break; }
  let floor = 0, lava = 0, traps = 0;
  for (const c of L.tiles) { if (c !== '0') floor++; if (c === '3') lava++; if (c === '5') traps++; }
  stats.floor = floor; stats.traps = traps;
  if (floor < C_LIMITS.minFloor) errors.push(`Paint at least ${C_LIMITS.minFloor} floor tiles.`);
  if (lava > floor * C_LIMITS.lavaShare) errors.push('Too much lava: keep it under a quarter of the floor.');
  if (traps > C_LIMITS.traps) errors.push(`At most ${C_LIMITS.traps} spike traps.`);
  const pt = (p) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]);
  if (!pt(L.start) || !walkable(at(L.start[0], L.start[1])) || at(L.start[0], L.start[1]) === '5') errors.push('Place the start on a plain floor tile.');
  const B = L.boss;
  if (!B || !Number.isInteger(B.x) || !Number.isInteger(B.y) || !walkable(at(B.x, B.y))) errors.push('Place the boss on a floor tile.');
  else if (!C_BOSSES.includes(B.type)) errors.push('Pick a boss from the list.');
  const spawns = Array.isArray(L.spawns) ? L.spawns : [];
  if (spawns.length > C_LIMITS.spawns) errors.push(`At most ${C_LIMITS.spawns} monsters.`);
  let threat = 0, elites = 0;
  for (const s of spawns) {
    if (!Array.isArray(s) || !C_THREAT[s[2]] || !walkable(at(s[0], s[1]))) { errors.push('A monster is placed off the floor or is not allowed.'); break; }
    threat += C_THREAT[s[2]] * (s[3] ? 2.5 : 1); if (s[3]) elites++;
  }
  stats.threat = Math.round(threat * 10) / 10; stats.spawns = spawns.length;
  if (threat > C_LIMITS.threat) errors.push(`Too dangerous: threat ${stats.threat} / ${C_LIMITS.threat}. Remove some monsters or elites.`);
  if (elites > C_LIMITS.elites) errors.push(`At most ${C_LIMITS.elites} elites.`);
  const shrines = Array.isArray(L.shrines) ? L.shrines : [];
  if (shrines.length > C_LIMITS.shrines || shrines.some((s) => !Array.isArray(s) || !C_SHRINES.includes(s[2]) || !walkable(at(s[0], s[1])))) errors.push(`Up to ${C_LIMITS.shrines} shrines, on floor tiles.`);
  if (errors.length) return { ok: false, errors, warnings, stats };
  // solvable: the boss and every monster can be reached from the start without crossing lava
  const bfs = (avoidTraps) => {
    const D = new Int16Array(w * h).fill(-1), q = [L.start[1] * w + L.start[0]]; D[q[0]] = 0;
    for (let qi = 0; qi < q.length; qi++) { const k = q[qi], x = k % w, y = (k / w) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = at(nx, ny), nk = ny * w + nx; if (D[nk] >= 0 || !walkable(c) || (avoidTraps && c === '5')) continue; D[nk] = D[k] + 1; q.push(nk); } }
    return D;
  };
  const D = bfs(false), bossD = D[B.y * w + B.x];
  if (bossD < 0) errors.push('The boss cannot be reached from the start (lava and walls block the way).');
  else if (bossD < C_LIMITS.minPath) errors.push(`The boss is too close: the path must be at least ${C_LIMITS.minPath} tiles.`);
  stats.path = bossD;
  const lost = spawns.filter((s) => D[s[1] * w + s[0]] < 0).length;
  if (lost) errors.push(`${lost} monster${lost > 1 ? 's are' : ' is'} walled off and could never be fought.`);
  // fair: a trap-free route to the boss, and no monsters camping the start
  if (bossD >= 0 && bfs(true)[B.y * w + B.x] < 0) errors.push('Every route to the boss crosses spike traps: leave at least one clear path.');
  const camp = spawns.filter((s) => Math.hypot(s[0] - L.start[0], s[1] - L.start[1]) < C_LIMITS.safeRadius).length;
  if (camp) errors.push(`${camp} monster${camp > 1 ? 's are' : ' is'} too close to the start (keep a ${C_LIMITS.safeRadius}-tile safe zone).`);
  if (Math.hypot(B.x - L.start[0], B.y - L.start[1]) < C_LIMITS.safeRadius + 2) errors.push('The boss is too close to the start.');
  if (!spawns.length) warnings.push('No monsters yet: it will be a quiet walk to the boss.');
  if (threat < 10 && spawns.length) warnings.push('Very easy: consider adding more monsters.');
  return { ok: !errors.length, errors, warnings, stats };
}

/** sanitise an incoming layout (names, numbers) before validation */
export function cleanLayout(L) {
  return {
    v: 1, name: String(L?.name || 'Untitled dungeon').replace(/[<>]/g, '').slice(0, 32), biome: C_BIOMES.includes(L?.biome) ? L.biome : 'crypt', w: L?.w | 0, h: L?.h | 0, tiles: String(L?.tiles || ''),
    start: Array.isArray(L?.start) ? [L.start[0] | 0, L.start[1] | 0] : null, boss: L?.boss ? { x: L.boss.x | 0, y: L.boss.y | 0, type: String(L.boss.type) } : null,
    spawns: (Array.isArray(L?.spawns) ? L.spawns : []).slice(0, 200).map((s) => [s[0] | 0, s[1] | 0, String(s[2]), s[3] ? 1 : 0]),
    shrines: (Array.isArray(L?.shrines) ? L.shrines : []).slice(0, 10).map((s) => [s[0] | 0, s[1] | 0, String(s[2])]),
  };
}

/** turn a validated layout into a dungeon object shaped like generateDungeon()'s */
export function customDungeon(L, level = 1) {
  const W = L.w, H = L.h, grid = new Uint8Array(W * H), traps = [], lava = [], ice = [];
  for (let i = 0; i < W * H; i++) {
    const c = L.tiles[i], x = i % W, y = (i / W) | 0;
    grid[i] = c === '0' ? 0 : c === '3' ? 3 : c === '4' ? 4 : 1;
    if (c === '5') traps.push({ x, y, phase: (x * 7 + y * 3) % 3 });
    if (c === '3') lava.push({ x, y }); if (c === '4') ice.push({ x, y });
  }
  const tw = (x, y) => ({ x: (x + 0.5) * TILE, z: (y + 0.5) * TILE });
  const [sx, sy] = L.start, B = L.boss;
  const rect = (cx, cy, r) => ({ x: Math.max(1, cx - r), y: Math.max(1, cy - r), w: r * 2 + 1, h: r * 2 + 1, cx, cy });
  const startRoom = rect(sx, sy, 2), bossRoom = rect(B.x, B.y, 3);
  const spawns = [{ type: B.type, ...tw(B.x, B.y) }, ...L.spawns.map((s) => ({ type: s[2], ...tw(s[0], s[1]), ...(s[3] ? { elite: AFFIX_KEYS[(s[0] + s[1]) % AFFIX_KEYS.length] } : {}) }))];
  const shrines = (L.shrines || []).map((s, i) => ({ i, kind: s[2], ...tw(s[0], s[1]) }));
  // a portal spot: the nearest plain floor tile next to the start
  let portal = tw(sx, sy);
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [0, -2], [-2, 0], [2, 0]]) if (L.tiles[(sy + dy) * W + sx + dx] === '1') { portal = tw(sx + dx, sy + dy); break; }
  const torches = [];
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || grid[y * W + x] === 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (!solid(x, y)) continue; const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !solid(x + dx, y + dy)); if (dirs.length === 1 && (x * 31 + y * 17) % 13 === 0) torches.push({ x, y, dx: dirs[0][0], dy: dirs[0][1] }); }
  return { w: W, h: H, grid, rooms: [startRoom, bossRoom], start: tw(sx, sy), boss: tw(B.x, B.y), bossRoom, spawns, torches, pillars: [], props: [], level, seed: 0, biome: L.biome, gateTiles: [], gateOpen: true, levers: [], leverOrder: [], shrines, traps, lava, ice, bossType: B.type, custom: true, portalSpot: portal, name: L.name };
}
export { BIOME_INFO };
