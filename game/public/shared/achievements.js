// Achievements: 44 goals checked on the server against server-side counters and profile state (never client claims).
// Each entry's `prog(prof, char)` returns [current, needed]; the server awards it once current >= needed.
import { QUESTS, ACT1_END, ACT2_END, ACT3_END } from './regions.js';
import { repTier } from './factions.js';

const S = (k) => (prof) => prof.stats?.[k] || 0;
const count = (k, n, name, desc, icon, cat) => ({ name, desc, icon, cat, prog: (p) => [S(k)(p), n] });
const has = (f, name, desc, icon, cat) => ({ name, desc, icon, cat, prog: (p, c) => [f(p, c) ? 1 : 0, 1] });

export const ACHIEVEMENTS = {
  // combat
  first_blood: count('kills', 1, 'First Blood', 'Defeat your first monster', '⚔️', 'Combat'),
  slayer: count('kills', 500, 'Slayer', 'Defeat 500 monsters', '⚔️', 'Combat'),
  legion: count('kills', 5000, 'Legion\'s Bane', 'Defeat 5,000 monsters', '⚔️', 'Combat'),
  elite_hunter: count('elites', 50, 'Elite Hunter', 'Defeat 50 elite monsters', '💀', 'Combat'),
  boss_breaker: count('bosses', 10, 'Boss Breaker', 'Defeat 10 bosses', '👑', 'Combat'),
  tyrant_slayer: count('bosses', 50, 'Tyrant Slayer', 'Defeat 50 bosses', '👑', 'Combat'),
  goblin_gold: count('goblins', 5, 'Treasure Hunter', 'Catch 5 treasure goblins', '💰', 'Combat'),
  nightmare: count('nightmareBosses', 1, 'Into the Nightmare', 'Defeat a boss on a Nightmare tier', '🌑', 'Combat'),
  // story
  act1: has((p, c) => (c.quest?.i || 0) >= ACT1_END, 'The Ashen Marsh', 'Complete Act I', '📜', 'Story'),
  act2: has((p, c) => (c.quest?.i || 0) >= ACT2_END, 'Storm Breaker', 'Complete Act II', '📜', 'Story'),
  act3: has((p, c) => (c.quest?.i || 0) >= ACT3_END, 'Tidecaller', 'Complete Act III', '📜', 'Story'),
  act4: has((p, c) => (c.quest?.i || 0) >= QUESTS.length, 'The Ember Throne', 'Defeat the Emberlord and finish the story', '🔥', 'Story'),
  new_game_plus: has((p, c) => (c.ng || 0) >= 1, 'Once More, With Fire', 'Begin New Game+', '♻️', 'Story'),
  // progression
  level10: has((p, c) => (c.level || 1) >= 10, 'Seasoned', 'Reach level 10', '⭐', 'Progression'),
  level30: has((p, c) => (c.level || 1) >= 30, 'Champion of Emberhold', 'Reach the level cap', '⭐', 'Progression'),
  paragon10: has((p, c) => (c.paragon?.pts || 0) >= 10, 'Paragon', 'Earn 10 Paragon points', '✴️', 'Progression'),
  rich: count('goldEarned', 25000, 'Hoarder', 'Earn 25,000 gold', '🪙', 'Progression'),
  legendary: count('legendaries', 1, 'Legend in Hand', 'Find a legendary item', '🗡️', 'Progression'),
  legendaries: count('legendaries', 10, 'Armoury of Legends', 'Find 10 legendary items', '🗡️', 'Progression'),
  // dungeons + endgame
  delver: count('dungeons', 1, 'Delver', 'Clear a dungeon', '🏚️', 'Endgame'),
  deep_delver: count('dungeons', 25, 'Deep Delver', 'Clear 25 dungeons', '🏚️', 'Endgame'),
  rifter: count('rifts', 1, 'Rift Walker', 'Complete an Ember Rift', '🌀', 'Endgame'),
  rift_master: count('rifts', 20, 'Rift Master', 'Complete 20 Ember Rifts', '🌀', 'Endgame'),
  rift10: has((p) => (p.riftMax || 1) >= 10, 'Deep Rifts', 'Unlock rift level 10', '🌀', 'Endgame'),
  labyrinth: count('hearts', 3, 'Labyrinth Runner', 'Clear the shifting Ember Heart 3 times', '🔥', 'Endgame'),
  raider: count('raids', 1, 'Vault Breaker', 'Clear the Cinder Vault raid', '🏛️', 'Endgame'),
  raid_veteran: count('raids', 5, 'Raid Veteran', 'Clear the Cinder Vault 5 times', '🏛️', 'Endgame'),
  // world
  eventful: count('events', 10, 'Eventful', 'Complete 10 world events', '☄️', 'World'),
  defender: count('waves', 10, 'Defender of the Gate', 'Repel 10 night waves', '🛡️', 'World'),
  warmonger: count('wars', 3, 'Warmonger', 'Win 3 faction wars', '⚑', 'World'),
  friendly: has((p) => Object.values(p.rep || {}).some((v) => repTier(v) >= 1), 'Well Met', 'Reach Friendly with a faction', '🤝', 'World'),
  exalted: has((p) => Object.values(p.rep || {}).some((v) => repTier(v) >= 4), 'Exalted', 'Reach Exalted with a faction', '🏅', 'World'),
  angler: count('fish', 25, 'Angler', 'Catch 25 fish', '🎣', 'World'),
  // pets + mounts
  pet_owner: has((p) => (p.pets || []).length >= 1, 'A Faithful Friend', 'Find a battle pet', '🦊', 'Pets & Mounts'),
  menagerie: has((p) => (p.pets || []).length >= 8, 'Menagerie', 'Collect all eight battle pets', '🦊', 'Pets & Mounts'),
  armoured_steed: has((p) => (p.mount?.barding || 0) >= 3, 'Emberplate', 'Clad your steed in Emberplate barding', '🐎', 'Pets & Mounts'),
  racer: count('races', 1, 'Off to the Races', 'Finish a race on the Emberhold track', '🏁', 'Pets & Mounts'),
  speed_demon: has((p) => (p.stats?.raceBest || 1e9) < 60000, 'Speed Demon', 'Finish a race in under a minute', '🏁', 'Pets & Mounts'),
  // co-op + social
  lifesaver: count('revives', 5, 'Lifesaver', 'Revive allies 5 times', '✚', 'Co-op'),
  guildmate: has((p) => !!p.guild, 'Brothers in Arms', 'Join or found a guild', '🏰', 'Co-op'),
  friends: has((p) => (p.friends || []).length >= 3, 'Fellowship', 'Make 3 friends', '💬', 'Co-op'),
  // creator
  architect: count('dgPublished', 1, 'Architect', 'Publish a dungeon in the Dungeon Architect', '📐', 'Creator'),
  explorer: count('customClears', 5, 'Explorer of Worlds', 'Clear 5 player-made dungeons', '🗺️', 'Creator'),
  critic: count('dgRated', 3, 'Critic', 'Rate 3 player-made dungeons', '⭐', 'Creator'),
  // onboarding
  first_steps: has((p) => !!p.tutorialDone, 'First Steps', 'Finish the tutorial', '👣', 'Progression'),
};
export const ACH_KEYS = Object.keys(ACHIEVEMENTS);
export const ACH_REWARD = { gold: 250, marks: 10 };
