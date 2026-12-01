// Battle pets, mount customisation and the Emberhold race track. Shared by server (authoritative) and client.

// ---- pets: follow the hero, fetch nearby loot and grant one small stat bonus ----
export const PETS = {
  emberkit: { name: 'Ember Kit', shape: 'fox', color: '#ff8a3a', glow: '#ffd36a', stat: 'goldFind', v: 0.06, src: 'boss', desc: '+6% gold find' },
  stormling: { name: 'Stormling', shape: 'wisp', color: '#6ad0ff', glow: '#e8f6ff', stat: 'cdr', v: 0.03, src: 'boss', desc: '+3% cooldown reduction' },
  voidling: { name: 'Voidling', shape: 'wisp', color: '#8a5aff', glow: '#e0a0ff', stat: 'leech', v: 0.01, src: 'boss', desc: '+1% lifesteal' },
  ashpup: { name: 'Ash Pup', shape: 'fox', color: '#6a6a78', glow: '#ff6a2a', stat: 'moveSpeed', v: 0.04, src: 'elite', desc: '+4% move speed' },
  pebble: { name: 'Pebble Golem', shape: 'golem', color: '#8a8070', glow: '#ffb35a', stat: 'dmgPct', v: 0.03, src: 'elite', desc: '+3% damage' },
  bogtoad: { name: 'Bog Toad', shape: 'toad', color: '#5a8a3a', glow: '#d0ff9a', stat: 'hpPct', v: 0.04, src: 'fish', desc: '+4% health' },
  glowmoth: { name: 'Glowmoth', shape: 'moth', color: '#e8e0a0', glow: '#fff6c0', stat: 'crit', v: 0.015, src: 'fish', desc: '+1.5% crit chance' },
  tidecrab: { name: 'Tide Crab', shape: 'crab', color: '#d85a3a', glow: '#ffb090', stat: 'armorPct', v: 0.05, src: 'fish', desc: '+5% armour' },
};
export const PET_DROP = { boss: 0.06, elite: 0.006, fish: 0.06 };
export const PET_PICKUP = 9; // loot fetch range with a pet out (vs 4 m on foot)
export const petsFrom = (src) => Object.keys(PETS).filter((k) => PETS[k].src === src);

// ---- mounts: dyes, barding (speed + looks) and the dash ----
export const DYES = { ember: '#e8a33d', crimson: '#c8302a', frost: '#7ac8ff', verdant: '#4ac86a', violet: '#9a5aff', onyx: '#3a3440', gold: '#ffd34d', ivory: '#e8e0d0' };
export const DYE_COST = 200;
export const BARDING = [
  { name: 'None', cost: 0, speed: 0 },
  { name: 'Leather barding', cost: 500, speed: 0.05 },
  { name: 'Chain barding', cost: 1500, speed: 0.1 },
  { name: 'Emberplate barding', cost: 4000, speed: 0.15 },
];
export const DASH_COST = 2500, DASH_CD = 5, DASH_DIST = 10;
export const mountSpeed = (m) => 1.8 * (1 + (BARDING[m?.barding | 0]?.speed || 0));

// ---- the race track: a closed loop outside Emberhold's walls, raced for two laps through numbered gates ----
export const TRACK_N = 72, TRACK_W = 10, RACE_LAPS = 2, RACE_MIN = 18;
export const trackPoint = (i) => {
  const a = ((i % TRACK_N) / TRACK_N) * Math.PI * 2, r = 62 + 14 * Math.sin(3 * a) + 7 * Math.cos(2 * a + 0.6);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
};
export const TRACK = Array.from({ length: TRACK_N }, (_, i) => trackPoint(i));
export const CHECKPOINTS = Array.from({ length: 12 }, (_, i) => TRACK[i * (TRACK_N / 12)]);
export const RACE_START = (() => { const a = TRACK[0], b = TRACK[1], l = Math.hypot(b.x - a.x, b.z - a.z); return { x: a.x - ((b.x - a.x) / l) * 5, z: a.z - ((b.z - a.z) / l) * 5, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; })();
/** distance from a point to the track centreline (for the client's off-track slowdown) */
export function trackDist(x, z) {
  let best = 1e9;
  for (let i = 0; i < TRACK_N; i++) {
    const a = TRACK[i], b = TRACK[(i + 1) % TRACK_N], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return best;
}
export const fmtRace = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}.${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}`;
export const STABLE = { x: -9, z: 15 }; // the stable master + race gate in Emberhold
