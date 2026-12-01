// Party roles + synergy auras, loot rules, the shared revive pool and the 8-player raid "The Cinder Vault":
// three arenas in a line joined by corridors whose gates open as each boss falls. Shared by server and client.
export const MAX_PARTY = 8;

// ---- roles ----
export const ROLES = {
  tank: { name: 'Tank', aura: 'Bulwark', desc: 'Allies within 15 m take 10% less damage', color: '#5ab0ff', icon: '🛡️' },
  damage: { name: 'Damage', aura: 'Battle Fury', desc: 'Allies within 15 m deal 8% more damage', color: '#ff6a4a', icon: '⚔️' },
  support: { name: 'Support', aura: 'Mending Wind', desc: 'Allies within 15 m regenerate 1% health per second', color: '#7affb0', icon: '✚' },
};
export const DEFAULT_ROLE = { warden: 'tank', emberblade: 'damage', hexcaller: 'damage', ranger: 'support' };
export const AURA_R = 15;
/** each distinct role among the heroes in range strengthens every aura: 1 role ×1, 2 roles ×1.25, 3 roles ×1.5 */
export function auraFor(roles) {
  const set = new Set(roles), syn = 1 + 0.25 * Math.max(0, set.size - 1);
  return { dr: set.has('tank') ? 0.1 * syn : 0, dmg: set.has('damage') ? 0.08 * syn : 0, regen: set.has('support') ? 0.01 * syn : 0, syn: set.size, roles: [...set] };
}

// ---- loot rules ----
export const LOOT_RULES = {
  personal: { name: 'Personal loot', desc: 'Everyone rolls their own drops. Nobody can take yours.' },
  roundrobin: { name: 'Round robin', desc: 'Boss drops are shared out in turn, one item per hero, rotating through the party.' },
  needgreed: { name: 'Need / Greed', desc: 'Everyone votes on each boss drop. Need (usable by your class) beats Greed; ties go to the higher roll. 15 s to vote.' },
};
export const ROLL_TIME = 15;

// ---- revives ----
export const REVIVE_TIME = 3, REVIVE_R = 3, DOWNED_TIME = 25;
export const revivePoolMax = (n) => 2 + n;

// ---- the Cinder Vault ----
export const ARENA_R = 24, CORRIDOR_W = 8;
export const ARENAS = [{ x: 0, z: 0 }, { x: 0, z: -80 }, { x: 0, z: -160 }];
export const RAID_SPAWN = { x: 0, z: 36 };
export const RAID_BOSSES = ['gatekeeper', 'furnace', 'matron'];
/** keep a position inside the open part of the vault (stage = number of bosses defeated) */
export function raidCollide(pos, r, stage = 0) {
  const inArena = (i) => Math.hypot(pos.x - ARENAS[i].x, pos.z - ARENAS[i].z) < ARENA_R - r;
  const open = Math.min(ARENAS.length - 1, stage);
  for (let i = 0; i <= open; i++) if (inArena(i)) return pos;
  const halfW = CORRIDOR_W / 2 - r;
  // entry hall (south of arena 0) and corridors between opened arenas
  const zMax = RAID_SPAWN.z + 6, zMin = ARENAS[open].z;
  if (Math.abs(pos.x) < halfW && pos.z < zMax && pos.z > zMin) return pos;
  // push back to the nearest legal point: clamp into the corridor strip or the nearest open arena
  let best = null, bd = 1e9;
  for (let i = 0; i <= open; i++) { const A = ARENAS[i], dx = pos.x - A.x, dz = pos.z - A.z, l = Math.hypot(dx, dz) || 1, k = ARENA_R - r - 0.01; const c = { x: A.x + (dx / l) * Math.min(l, k), z: A.z + (dz / l) * Math.min(l, k) }; const d = Math.hypot(c.x - pos.x, c.z - pos.z); if (d < bd) { bd = d; best = c; } }
  const cz = Math.max(zMin, Math.min(zMax, pos.z)), cx = Math.max(-halfW, Math.min(halfW, pos.x)), dc = Math.hypot(cx - pos.x, cz - pos.z);
  if (dc < bd) best = { x: cx, z: cz };
  pos.x = best.x; pos.z = best.z;
  return pos;
}
export const raidHp = (n) => 0.6 + 0.4 * Math.max(1, n);
export const RAID_LEVEL = 20;
export const RAID_PORTAL = { x: 0, z: -21 }; // in Emberhold, north of the Ember Heart
