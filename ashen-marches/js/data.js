'use strict';
/* Static game data: factions, towns, goods, gear, troops, traits, perks, injuries.
   Everything here is plain data so new content is a matter of adding rows. */

const WORLD_W = 1900, WORLD_H = 800;
/* The Ashwall ridge splits the west (the old Marches) from the Saltfang Coast. One pass crosses it. */
const RIDGE_X = 1265, PASS_Y = 330;

const FACTIONS = {
  valcrest: { name: 'House Valcrest', short: 'Valcrest', color: '#5b8fe0', dark: '#2c4f8f', quality: 1.25, troops: [['valcrest_footman', 6], ['valcrest_xbow', 2], ['valcrest_knight', 1], ['valcrest_lancer', 1]],
    desc: 'Old nobility clinging to its keeps. Proud, well armoured, slow to forgive.' },
  guild: { name: 'The Gilded Compact', short: 'Compact', color: '#e0b041', dark: '#8a6a1c', quality: 1.0, troops: [['guild_guard', 5], ['guild_xbow', 3]],
    desc: 'A merchant league that buys loyalty by the ton. Rich, many caravans, thin garrisons.' },
  blackmaw: { name: 'Blackmaw Clan', short: 'Blackmaw', color: '#d0503f', dark: '#7a241b', quality: 1.5, troops: [['orc_warrior', 5], ['orc_skirm', 2], ['orc_brute', 1]],
    desc: 'Orc-kin warbands from the eastern crags. Few, brutal, always hungry for land.' },
  bandits: { name: 'Brigands', short: 'Brigands', color: '#9b8670', dark: '#4f4234', quality: 1.0, troops: [['bandit_thug', 5], ['bandit_archer', 2], ['bandit_raider', 2], ['outrider', 1]],
    desc: 'Deserters, debtors and worse. They raid caravans and burn villages.' },
  redtide: { name: 'Red Tide Confederacy', short: 'Red Tide', color: '#a06fe0', dark: '#4f2f7a', quality: 1.15, troops: [['corsair', 5], ['harpooner', 2], ['bosun', 1]],
    desc: 'Pirate captains of the Saltfang Coast, bound by a shared hatred of taxes. Rich in plunder, short on loyalty.' },
  paleflame: { name: 'Order of the Pale Flame', short: 'Pale Flame', color: '#ece6d4', dark: '#8f8a7c', quality: 1.3, troops: [['flagellant', 4], ['templar', 2], ['pyre_archer', 2], ['flame_knight', 1]],
    desc: 'Zealots who burn what they call corruption. They call a great many things corruption.' },
  thehorde: { name: 'The Ashen Horde', short: 'Horde', color: '#6b2a18', dark: '#2e110a', quality: 1.55, troops: [['orc_warrior', 5], ['orc_brute', 2], ['orc_skirm', 2]],
    desc: 'A tide of orcs and worse pouring out of the crags. Every banner must answer it.' },
  northmen: { name: 'The Skarn Reavers', short: 'Reavers', color: '#3f7d8c', dark: '#1d3d45', quality: 1.45, troops: [['reaver', 5], ['skarn_bow', 2], ['huscarl', 2]],
    desc: 'Longship raiders from the frozen isles across the northern sea. They come in year three, by water, for everything.' },
  blight: { name: 'The Hollow', short: 'Hollow', color: '#7d8a7a', dark: '#3a4238', quality: 0.95, troops: [['hollow', 5], ['hollow_brute', 1]],
    desc: 'Plague-dead that shamble out of the pits.' },
  player: { name: 'Your company', short: 'Your banner', color: '#5fc4a6', dark: '#2c6b58', quality: 1.2, troops: [['militia', 1]], desc: 'Your own banner.' },
  beasts: { name: 'Wild Beasts', short: 'Beasts', color: '#86a65a', dark: '#40562a', quality: 0.9, troops: [['wolf', 1]],
    desc: 'Direwolf packs from the deep woods.' },
};
const MAJOR = ['valcrest', 'guild', 'blackmaw', 'redtide', 'paleflame'];
const WEST = ['valcrest', 'guild', 'blackmaw'], EAST = ['redtide', 'paleflame'];

const GOODS = {
  grain: { name: 'Grain', base: 8 },
  iron: { name: 'Iron', base: 22 },
  timber: { name: 'Timber', base: 12 },
  salt: { name: 'Salt', base: 16 },
  ale: { name: 'Ale', base: 14 },
};
const GOOD_KEYS = Object.keys(GOODS);

const TOWN_KINDS = {
  city: { label: 'City', prod: { ale: 2 }, cons: { grain: 4, iron: 2.5, timber: 2.5, salt: 1.2, ale: 2.6 }, garrison: 16, smith: true },
  farm: { label: 'Farmstead', prod: { grain: 7, ale: 1.2, timber: 1 }, cons: { iron: 0.6, timber: 0.8, salt: 0.6, ale: 1 }, garrison: 8 },
  mine: { label: 'Mining town', prod: { iron: 4.4 }, cons: { grain: 2.2, timber: 1.4, salt: 0.6, ale: 1.2 }, garrison: 9, smith: true },
  lumber: { label: 'Lumber camp', prod: { timber: 6.5, ale: 0.5 }, cons: { grain: 2, iron: 0.8, salt: 0.5, ale: 1 }, garrison: 8 },
  port: { label: 'Salt port', prod: { salt: 6, grain: 2 }, cons: { iron: 1, timber: 1.5, ale: 1.5 }, garrison: 10, smith: true },
  keep: { label: 'Your keep', prod: { ale: 0.5, grain: 0.8 }, cons: { grain: 0.6 }, garrison: 6 },
  fort: { label: 'War camp', prod: { ale: 1, grain: 2.5 }, cons: { grain: 3, iron: 3, timber: 1.6, salt: 0.5, ale: 1 }, garrison: 18, smith: true },
};

const TOWNS = [
  { name: 'Valcrest Keep', kind: 'city', owner: 'valcrest', x: 300, y: 250 },
  { name: 'Oakhaven', kind: 'farm', owner: 'valcrest', x: 170, y: 480 },
  { name: 'Thornwick', kind: 'mine', owner: 'valcrest', x: 545, y: 150 },
  { name: 'Goldmere', kind: 'city', owner: 'guild', x: 820, y: 535 },
  { name: 'Saltmarsh', kind: 'port', owner: 'guild', x: 1060, y: 680 },
  { name: 'Millbrook', kind: 'lumber', owner: 'guild', x: 615, y: 420 },
  { name: 'Redhollow', kind: 'farm', owner: 'guild', x: 420, y: 640 },
  { name: 'Blackmaw Hold', kind: 'fort', owner: 'blackmaw', x: 1050, y: 170 },
  { name: 'Grimscar', kind: 'mine', owner: 'blackmaw', x: 830, y: 255 },
  { name: 'Sanctum of Ash', kind: 'city', owner: 'paleflame', x: 1470, y: 180 },
  { name: 'Cinderford', kind: 'farm', owner: 'paleflame', x: 1400, y: 470 },
  { name: 'Saltfang', kind: 'port', owner: 'redtide', x: 1700, y: 600 },
  { name: 'Gullrock', kind: 'mine', owner: 'redtide', x: 1755, y: 300 },
  { name: "Wrecker's Cove", kind: 'lumber', owner: 'redtide', x: 1560, y: 715 },
];

/* ---------- Gear ---------- */
const ITEMS = {
  // weapons
  club: { slot: 'weapon', name: 'Cudgel', dmg: [12, 22], hit: 0, value: 20, abil: ['strike'] },
  pitchfork: { slot: 'weapon', name: 'Pitchfork', dmg: [14, 22], hit: 5, value: 30, abil: ['strike', 'spearwall'] },
  dagger: { slot: 'weapon', name: 'Dagger', dmg: [12, 22], hit: 5, value: 60, abil: ['strike', 'backstab'] },
  sword: { slot: 'weapon', name: 'Arming Sword', dmg: [22, 32], hit: 10, value: 240, abil: ['strike', 'riposte'] },
  axe: { slot: 'weapon', name: 'Hand Axe', dmg: [25, 38], hit: -5, value: 190, abil: ['strike', 'sweep'] },
  spear: { slot: 'weapon', name: 'Boar Spear', dmg: [20, 30], hit: 12, value: 170, abil: ['strike', 'spearwall'] },
  mace: { slot: 'weapon', name: 'Flanged Mace', dmg: [22, 33], hit: 0, value: 210, abil: ['strike', 'bash'] },
  bow: { slot: 'weapon', name: 'Hunting Bow', dmg: [16, 28], hit: 0, range: 6, twoHand: true, value: 150, abil: ['shoot', 'aimed'] },
  crossbow: { slot: 'weapon', name: 'Crossbow', dmg: [24, 36], hit: 8, range: 5, twoHand: true, value: 260, abil: ['shoot', 'aimed'] },
  cleaver: { slot: 'weapon', name: 'Orc Cleaver', dmg: [30, 44], hit: -5, value: 230, abil: ['strike', 'sweep'] },
  maul: { slot: 'weapon', name: 'Orc Maul', dmg: [36, 52], hit: -10, twoHand: true, value: 280, abil: ['strike', 'bash'] },
  lance: { slot: 'weapon', name: 'Knightly Sword', dmg: [26, 36], hit: 12, value: 420, abil: ['strike', 'riposte'] },
  greatsword: { slot: 'weapon', name: 'Greatsword', dmg: [32, 46], hit: 5, twoHand: true, value: 540, abil: ['strike', 'split'] },
  halberd: { slot: 'weapon', name: 'Halberd', dmg: [28, 40], hit: 5, twoHand: true, reach: 2, value: 440, abil: ['strike', 'hook'] },
  ram: { slot: 'weapon', name: 'Ram head', dmg: [10, 16], hit: -40, value: 0, abil: [], natural: true },
  fangs: { slot: 'weapon', name: 'Fangs', dmg: [14, 24], hit: 5, value: 0, abil: ['strike'], natural: true },
  // body armour
  rags: { slot: 'armor', name: 'Rags', armor: 1, value: 5 },
  gambeson: { slot: 'armor', name: 'Gambeson', armor: 5, value: 90 },
  mail: { slot: 'armor', name: 'Mail Shirt', armor: 9, value: 320 },
  scale: { slot: 'armor', name: 'Scale Coat', armor: 12, value: 560 },
  scraps: { slot: 'armor', name: 'Orc Scrap Plate', armor: 7, value: 150 },
  hide: { slot: 'armor', name: 'Hide', armor: 3, value: 0, natural: true },
  // helmets
  none: { slot: 'helmet', name: 'Bare head', armor: 0, value: 0 },
  hood: { slot: 'helmet', name: 'Hood', armor: 2, value: 20 },
  cap: { slot: 'helmet', name: 'Nasal Cap', armor: 4, value: 80 },
  kettle: { slot: 'helmet', name: 'Kettle Hat', armor: 6, value: 170 },
  greathelm: { slot: 'helmet', name: 'Great Helm', armor: 9, value: 380 },
  orchelm: { slot: 'helmet', name: 'Horned Helm', armor: 5, value: 120 },
  // shields
  buckler: { slot: 'shield', name: 'Buckler', def: 8, value: 60 },
  kite: { slot: 'shield', name: 'Kite Shield', def: 14, value: 160 },
};
const SHOP_POOL = ['club', 'dagger', 'pitchfork', 'sword', 'axe', 'spear', 'mace', 'bow', 'crossbow', 'greatsword', 'halberd', 'gambeson', 'mail', 'scale', 'hood', 'cap', 'kettle', 'greathelm', 'buckler', 'kite'];
const WEAPON_FAM = { sword: 'blade', dagger: 'blade', lance: 'blade', greatsword: 'blade', axe: 'heavy', mace: 'heavy', club: 'heavy', cleaver: 'heavy', maul: 'heavy', spear: 'pole', pitchfork: 'pole', halberd: 'pole', bow: 'bow', crossbow: 'bow', fangs: 'beast' };
const GEAR_WEIGHT = { rags: 0, gambeson: 4, mail: 10, scale: 16, scraps: 10, hide: 0, none: 0, hood: 0, cap: 2, kettle: 3, greathelm: 6, orchelm: 3, buckler: 2, kite: 6, greatsword: 6, halberd: 5, maul: 6, crossbow: 3 };
const SLOT_NAMES = { weapon: 'Weapon', armor: 'Body', helmet: 'Head', shield: 'Off-hand' };

/* ---------- Troops for battles ---------- */
const TROOPS = {
  bandit_thug: { name: 'Thug', kind: 'human', look: 'bandit', hp: [40, 50], melee: [45, 55], ranged: 30, def: [0, 4], resolve: 35, weapon: ['club', 'dagger', 'axe', 'pitchfork'], armor: ['rags', 'rags', 'gambeson'], helmet: ['none', 'hood'], shield: [null, null, 'buckler'] },
  bandit_archer: { name: 'Poacher', kind: 'human', look: 'bandit', hp: [38, 46], melee: [40, 46], ranged: [50, 58], def: [0, 4], resolve: 30, weapon: ['bow'], armor: ['rags', 'gambeson'], helmet: ['hood', 'none'], shield: [null] },
  bandit_raider: { name: 'Raider', kind: 'human', look: 'bandit', hp: [50, 60], melee: [55, 63], ranged: 35, def: [3, 8], resolve: 45, weapon: ['sword', 'axe', 'spear', 'mace'], armor: ['gambeson', 'mail'], helmet: ['cap', 'hood'], shield: [null, 'buckler', 'kite'] },
  valcrest_footman: { name: 'Footman', kind: 'human', look: 'valcrest', hp: [54, 62], melee: [56, 63], ranged: 35, def: [4, 8], resolve: 50, weapon: ['spear', 'spear', 'sword', 'halberd'], armor: ['mail'], helmet: ['kettle', 'cap'], shield: ['kite'] },
  valcrest_xbow: { name: 'Arbalist', kind: 'human', look: 'valcrest', hp: [48, 54], melee: [45, 50], ranged: [56, 62], def: [2, 5], resolve: 45, weapon: ['crossbow'], armor: ['gambeson'], helmet: ['cap'], shield: [null] },
  valcrest_knight: { name: 'Knight', kind: 'human', look: 'valcrest', hp: [66, 74], melee: [64, 70], ranged: 30, def: [8, 12], resolve: 65, weapon: ['lance', 'mace', 'greatsword'], armor: ['scale'], helmet: ['greathelm'], shield: ['kite'] },
  guild_guard: { name: 'Compact Guard', kind: 'human', look: 'guild', hp: [50, 58], melee: [52, 60], ranged: 35, def: [3, 7], resolve: 40, weapon: ['sword', 'mace', 'spear'], armor: ['gambeson', 'mail'], helmet: ['cap'], shield: ['buckler', 'kite'] },
  guild_xbow: { name: 'Compact Crossbow', kind: 'human', look: 'guild', hp: [44, 52], melee: [42, 48], ranged: [54, 60], def: [2, 5], resolve: 38, weapon: ['crossbow'], armor: ['gambeson'], helmet: ['cap', 'hood'], shield: [null] },
  caravan_hand: { name: 'Caravan Hand', kind: 'human', look: 'guild', hp: [42, 50], melee: [42, 50], ranged: 35, def: [0, 4], resolve: 30, weapon: ['club', 'spear', 'dagger'], armor: ['gambeson', 'rags'], helmet: ['hood', 'none'], shield: [null, 'buckler'] },
  reaver: { name: 'Skarn Reaver', kind: 'human', look: 'northmen', hp: [58, 66], melee: [56, 62], ranged: 32, def: [4, 8], resolve: 50, weapon: ['axe', 'axe', 'spear'], armor: ['gambeson', 'mail'], helmet: ['cap', 'kettle'], shield: ['kite', 'buckler'] },
  skarn_bow: { name: 'Skarn Bowman', kind: 'human', look: 'northmen', hp: [48, 54], melee: [44, 50], ranged: [56, 62], def: [2, 6], resolve: 44, weapon: ['bow'], armor: ['gambeson'], helmet: ['cap'], shield: [null] },
  huscarl: { name: 'Huscarl', kind: 'human', look: 'northmen', hp: [72, 82], melee: [62, 70], ranged: 30, def: [5, 9], resolve: 62, weapon: ['halberd', 'greatsword', 'axe'], armor: ['mail', 'scale'], helmet: ['kettle', 'greathelm'], shield: [null, 'kite'] },
  orc_warrior: { name: 'Blackmaw Warrior', kind: 'orc', look: 'blackmaw', hp: [72, 84], melee: [54, 60], ranged: 30, def: [0, 4], resolve: 55, weapon: ['cleaver', 'cleaver', 'mace'], armor: ['scraps'], helmet: ['orchelm', 'none'], shield: [null, null, 'buckler'] },
  orc_skirm: { name: 'Blackmaw Skirmisher', kind: 'orc', look: 'blackmaw', hp: [60, 68], melee: [48, 54], ranged: [48, 54], def: [2, 5], resolve: 45, weapon: ['bow'], armor: ['hide'], helmet: ['none'], shield: [null] },
  orc_brute: { name: 'Blackmaw Brute', kind: 'orc', look: 'blackmaw', hp: [100, 115], melee: [56, 62], ranged: 20, def: [-4, 0], resolve: 70, weapon: ['maul'], armor: ['scraps'], helmet: ['orchelm'], shield: [null], big: true },
  wolf: { name: 'Direwolf', kind: 'wolf', look: 'wolf', hp: [36, 44], melee: [56, 62], ranged: 0, def: [10, 14], resolve: 40, weapon: ['fangs'], armor: ['hide'], helmet: ['none'], shield: [null], move: 6 },
  corsair: { name: 'Corsair', kind: 'human', look: 'redtide', hp: [48, 56], melee: [54, 60], ranged: 40, def: [4, 8], resolve: 42, weapon: ['sword', 'dagger', 'axe'], armor: ['rags', 'gambeson'], helmet: ['none', 'hood'], shield: [null, 'buckler'] },
  harpooner: { name: 'Harpooner', kind: 'human', look: 'redtide', hp: [46, 52], melee: [46, 52], ranged: [54, 60], def: [2, 5], resolve: 40, weapon: ['crossbow'], armor: ['gambeson'], helmet: ['hood'], shield: [null] },
  bosun: { name: 'Bosun', kind: 'human', look: 'redtide', hp: [64, 72], melee: [60, 66], ranged: 35, def: [4, 8], resolve: 55, weapon: ['greatsword', 'axe'], armor: ['mail'], helmet: ['cap'], shield: [null] },
  flagellant: { name: 'Flagellant', kind: 'human', look: 'paleflame', hp: [52, 60], melee: [52, 58], ranged: 30, def: [0, 3], resolve: 80, weapon: ['club', 'maul'], armor: ['rags'], helmet: ['hood'], shield: [null] },
  templar: { name: 'Templar', kind: 'human', look: 'paleflame', hp: [60, 68], melee: [60, 66], ranged: 30, def: [6, 10], resolve: 72, weapon: ['mace', 'sword'], armor: ['scale'], helmet: ['greathelm'], shield: ['kite'] },
  pyre_archer: { name: 'Pyre Archer', kind: 'human', look: 'paleflame', hp: [46, 52], melee: [44, 48], ranged: [56, 62], def: [2, 5], resolve: 60, weapon: ['bow'], armor: ['gambeson'], helmet: ['hood'], shield: [null] },
  hollow: { name: 'Hollow', kind: 'human', look: 'hollow', hp: [38, 46], melee: [46, 52], ranged: 0, def: [0, 2], resolve: 200, weapon: ['club', 'dagger', 'pitchfork'], armor: ['rags'], helmet: ['none'], shield: [null] },
  hollow_brute: { name: 'Bloated Hollow', kind: 'human', look: 'hollow', hp: [80, 95], melee: [50, 56], ranged: 0, def: [-4, 0], resolve: 200, weapon: ['maul'], armor: ['rags'], helmet: ['none'], shield: [null], big: true },
  valcrest_lancer: { name: 'Lancer', kind: 'human', look: 'valcrest', mounted: true, move: 7, hp: [70, 78], melee: [62, 68], ranged: 30, def: [6, 9], resolve: 60, weapon: ['lance'], armor: ['scale'], helmet: ['greathelm'], shield: ['kite'] },
  outrider: { name: 'Outrider', kind: 'human', look: 'bandit', mounted: true, move: 7, hp: [52, 58], melee: [54, 60], ranged: 40, def: [3, 6], resolve: 40, weapon: ['sword', 'axe'], armor: ['gambeson'], helmet: ['cap', 'hood'], shield: ['buckler'] },
  flame_knight: { name: 'Flame Knight', kind: 'human', look: 'paleflame', mounted: true, move: 7, hp: [70, 78], melee: [60, 66], ranged: 30, def: [5, 8], resolve: 75, weapon: ['mace', 'lance'], armor: ['scale'], helmet: ['greathelm'], shield: ['kite'] },
  lance_merc: { name: 'Grey Lance', kind: 'human', look: 'merc', hp: [56, 64], melee: [58, 64], ranged: 45, def: [4, 8], resolve: 55, weapon: ['sword', 'spear', 'axe'], armor: ['mail'], helmet: ['kettle'], shield: ['kite', 'buckler'] },
  militia: { name: 'Militia', kind: 'human', look: 'militia', hp: [44, 52], melee: [48, 54], ranged: 35, def: [2, 6], resolve: 45, weapon: ['spear', 'pitchfork', 'club'], armor: ['gambeson'], helmet: ['cap', 'hood'], shield: [null, 'buckler'] },
};

/* Party kind -> who shows up in the battle. Faction troops come from FACTIONS[f].troops. */
const PARTY_KINDS = {
  raiders: { label: 'Brigand raiders', speed: 8.5, q: 1.0 },
  camp: { label: 'Brigand camp', speed: 0, q: 1.1 },
  den: { label: 'Direwolf den', speed: 0, q: 0.95 },
  wolves: { label: 'Direwolf pack', speed: 10, q: 0.9 },
  rival: { label: 'Vengeful band', speed: 9.5, q: 1.15 },
  patrol: { label: 'Patrol', speed: 8, q: 1.2 },
  warband: { label: 'Warband', speed: 6.5, q: 1.25 },
  caravan: { label: 'Caravan', speed: 6, q: 0.75 },
  preacher: { label: 'Preacher', speed: 4, q: 0.7 },
  dragon: { label: 'Dragon', speed: 3, q: 1.6 },
  ship: { label: 'Merchant ship', speed: 10, q: 0.8 },
  garrison: { label: 'Town garrison', speed: 0, q: 1.35 },
  pit: { label: 'Plague pit', speed: 0, q: 1.0 },
};

/* ---------- People ---------- */
const FIRST = ['Aldric', 'Bram', 'Cedric', 'Dunstan', 'Edda', 'Fenna', 'Garrick', 'Hilde', 'Ivo', 'Jorund', 'Kestrel', 'Lio', 'Maren', 'Niall', 'Osric', 'Perrin', 'Quill', 'Rowan', 'Sigrun', 'Tamsin', 'Ulric', 'Vesna', 'Wend', 'Yorick', 'Agna', 'Berit', 'Corvin', 'Dagny', 'Ewan', 'Fulk', 'Gisla', 'Hob', 'Ingrid', 'Jory', 'Leof', 'Mabyn', 'Odo', 'Rhys', 'Sabine', 'Tobin', 'Wulf', 'Ysolde'];
const LAST = ['Ashford', 'Blackwood', 'Crowe', 'Dunmere', 'Fletcher', 'Grey', 'Hollis', 'Marsh', 'Redd', 'Stone', 'Thatcher', 'Vane', 'Wick', 'Harrow', 'Pike', 'Coldwater', 'Bell', 'Thorne', 'Mott', 'Sallow'];
const RIVAL_FIRST = ['Gorm', 'Vask', 'Hesk', 'Brann', 'Morra', 'Skarl', 'Tolle', 'Ruke', 'Dreg', 'Isolt', 'Kael', 'Yrsa'];
const RIVAL_EPITHET = ['Halfhand', 'the Grin', 'Crowfeeder', 'Ninefingers', 'the Butcher', 'Saltbeard', 'the Widow', 'Ironjaw', 'Lark', 'the Hollow', 'Redcap', 'Twice-Hanged'];
const RIVAL_TITLES = ['Cutthroat', 'Brigand Captain', 'Brigand Captain', 'Warlord', 'Warlord', 'Bandit King'];

const BACKGROUNDS = {
  farmhand: { name: 'Farmhand', hp: [50, 58], melee: [48, 56], ranged: [40, 50], def: [0, 4], resolve: [38, 48], wage: 8, weapon: ['pitchfork', 'club'], armor: 'rags', helmet: 'none', traits: ['loyal', 'tough'], blurb: 'Traded a plough for a blade after the last bad harvest.' },
  hunter: { name: 'Hunter', hp: [46, 54], melee: [44, 50], ranged: [58, 68], def: [2, 6], resolve: [40, 50], wage: 12, weapon: ['bow'], armor: 'gambeson', helmet: 'hood', traits: ['sharp', 'quick'], blurb: 'Can put an arrow through a hare at sixty paces.' },
  deserter: { name: 'Deserter', hp: [50, 58], melee: [56, 64], ranged: [42, 50], def: [3, 7], resolve: [30, 42], wage: 14, weapon: ['spear'], armor: 'gambeson', helmet: 'cap', traits: ['cowardly', 'brave'], blurb: 'Ran from a lord\'s army. Knows the drill, hates the officers.' },
  sellsword: { name: 'Sellsword', hp: [54, 62], melee: [60, 68], ranged: [40, 50], def: [4, 8], resolve: [48, 58], wage: 22, weapon: ['sword', 'axe'], armor: 'mail', helmet: 'cap', traits: ['greedy', 'bloodthirsty'], blurb: 'Has fought for every banner on the map, sometimes in the same year.' },
  thief: { name: 'Thief', hp: [44, 52], melee: [50, 58], ranged: [46, 54], def: [6, 10], resolve: [36, 46], wage: 10, weapon: ['dagger'], armor: 'gambeson', helmet: 'hood', traits: ['greedy', 'lucky'], blurb: 'Quick hands, quicker feet, and a price on their head in Goldmere.' },
  noble: { name: 'Disowned Noble', hp: [50, 56], melee: [58, 66], ranged: [42, 50], def: [4, 8], resolve: [52, 62], wage: 26, weapon: ['sword'], armor: 'gambeson', helmet: 'cap', traits: ['brave', 'greedy'], blurb: 'Cut out of an inheritance. Still sits at the head of the fire.' },
  brawler: { name: 'Brawler', hp: [58, 66], melee: [54, 62], ranged: [36, 44], def: [0, 4], resolve: [44, 54], wage: 13, weapon: ['mace', 'club'], armor: 'rags', helmet: 'none', traits: ['drunkard', 'tough'], blurb: 'Won more tavern fights than anyone can count, including them.' },
  monk: { name: 'Wandering Monk', hp: [46, 52], melee: [44, 50], ranged: [40, 48], def: [2, 6], resolve: [60, 72], wage: 7, weapon: ['club'], armor: 'rags', helmet: 'hood', traits: ['pious', 'loyal'], blurb: 'Says the gods sent them. The gods have odd taste in company.' },
};

const TRAITS = {
  brave: { name: 'Brave', desc: '+15 resolve', mods: { resolve: 15 } },
  cowardly: { name: 'Cowardly', desc: '-15 resolve, sulks after losses', mods: { resolve: -15 } },
  greedy: { name: 'Greedy', desc: 'Wants more pay, gets ideas about the coin box', mods: {} },
  loyal: { name: 'Loyal', desc: 'Mood falls half as fast', mods: {} },
  drunkard: { name: 'Drunkard', desc: '-4 melee, gets into the ale', mods: { melee: -4 } },
  pious: { name: 'Pious', desc: '+5 resolve, wants to pray at shrines', mods: { resolve: 5 } },
  bloodthirsty: { name: 'Bloodthirsty', desc: '+10% damage, cheered by kills', mods: {} },
  lucky: { name: 'Lucky', desc: 'Much less likely to die when struck down', mods: {} },
  tough: { name: 'Tough', desc: '+10 hitpoints', mods: { mhp: 10 } },
  quick: { name: 'Quick', desc: '+1 movement', mods: { move: 1 } },
  sharp: { name: 'Sharp-eyed', desc: '+8 ranged skill', mods: { ranged: 8 } },
  clumsy: { name: 'Clumsy', desc: '-5 melee skill', mods: { melee: -5 } },
  haunted: { name: 'Haunted', desc: '-10 resolve. Something follows them.', mods: { resolve: -10 } },
  hardened: { name: 'Hardened', desc: '+10 resolve, +3 melee. Seen the worst.', mods: { resolve: 10, melee: 3 } },
};
const STARTING_TRAITS = ['brave', 'cowardly', 'greedy', 'loyal', 'drunkard', 'pious', 'bloodthirsty', 'lucky', 'tough', 'quick', 'sharp', 'clumsy'];

const PERK_BRANCHES = { gen: 'Soldier', blade: 'Blades', heavy: 'Axes & maces', pole: 'Spears & polearms', bow: 'Bows', shield: 'Shields', lead: 'Leadership' };
const PERKS = {
  brawny: { br: 'gen', tier: 1, name: 'Brawny', desc: '+12 max hitpoints', mods: { mhp: 12 } },
  steady: { br: 'gen', tier: 1, name: 'Steady', desc: '+15 resolve', mods: { resolve: 15 } },
  quickfeet: { br: 'gen', tier: 1, name: 'Quick Feet', desc: '+1 movement', mods: { move: 1 } },
  survivor: { br: 'gen', tier: 2, name: 'Survivor', desc: 'Death chance when struck down halved', mods: {} },
  ironskin: { br: 'gen', tier: 2, name: 'Iron Skin', desc: '+3 armour on body and head', mods: {} },
  pathfinder: { br: 'gen', tier: 2, name: 'Pathfinder', desc: 'Forest, hills and mud cost 1 to cross', mods: {} },
  indomitable: { br: 'gen', tier: 3, name: 'Indomitable', desc: 'Ability: halve all damage taken until next turn', mods: {}, abil: 'indomitable' },
  bloodrush: { br: 'gen', tier: 3, name: 'Bloodrush', desc: 'Once per turn, a kill grants another action', mods: {} },
  bladedrill: { br: 'blade', tier: 1, name: 'Blade Drill', desc: '+8 melee with swords and daggers', mods: {} },
  duelist: { br: 'blade', tier: 2, name: 'Duelist', desc: '+20% damage with blades when only one enemy is next to you', mods: {} },
  whirlwind: { br: 'blade', tier: 3, name: 'Whirlwind', desc: 'Riposte costs no fatigue and gives +10 defence while it is up', mods: {} },
  crusher: { br: 'heavy', tier: 1, name: 'Crusher', desc: 'Axes and maces ignore 3 armour', mods: {} },
  executioner: { br: 'heavy', tier: 2, name: 'Executioner', desc: '+25% damage to enemies under half health', mods: {} },
  headsman: { br: 'heavy', tier: 3, name: 'Headsman', desc: '+20% chance to hit the head with any weapon', mods: {} },
  poledrill: { br: 'pole', tier: 1, name: 'Pole Drill', desc: '+8 melee with spears and polearms', mods: {} },
  bracer: { br: 'pole', tier: 2, name: 'Braced', desc: 'Spearwall hits +20% more often', mods: {} },
  longarm: { br: 'pole', tier: 3, name: 'Long Arm', desc: 'Spears reach 2 tiles', mods: {} },
  eagle: { br: 'bow', tier: 1, name: 'Eagle Eye', desc: '+10 ranged skill', mods: { ranged: 10 } },
  quickdraw: { br: 'bow', tier: 2, name: 'Quick Draw', desc: 'Aimed Shot allowed after moving; shooting costs less fatigue', mods: {} },
  deadeye: { br: 'bow', tier: 3, name: 'Deadeye', desc: 'No range penalty, +15% damage with bows and crossbows', mods: {} },
  bulwark: { br: 'shield', tier: 1, name: 'Bulwark', desc: '+4 defence while holding a shield', mods: {} },
  shieldexp: { br: 'shield', tier: 2, name: 'Shield Expert', desc: 'Shield defence +50%', mods: {} },
  shieldbash: { br: 'shield', tier: 3, name: 'Shield Bash', desc: 'Ability: bash with the shield, 50% stun', mods: {}, abil: 'shieldbash' },
  inspiring: { br: 'lead', tier: 1, name: 'Inspiring', desc: 'The whole company gets +6 resolve in battle', mods: {} },
  tactician: { br: 'lead', tier: 2, name: 'Tactician', desc: 'The company deploys one column further forward and gets +1 move on round 1', mods: {} },
  rally: { br: 'lead', tier: 3, name: 'Rally', desc: 'Ability: steady wavering allies nearby, +10 hit for them this round', mods: {}, abil: 'rally' },
};
const XP_LEVELS = [0, 100, 240, 420, 650, 950, 1320, 1780, 2350];
const PERK_TIER_LEVEL = { 1: 2, 2: 4, 3: 6 };

const INJURIES = [
  { name: 'Broken Arm', days: [8, 12], mods: { melee: -12, ranged: -12 } },
  { name: 'Cracked Ribs', days: [6, 10], mods: { mhp: -15 } },
  { name: 'Concussion', days: [4, 7], mods: { def: -8, resolve: -10 } },
  { name: 'Deep Gash', days: [4, 8], mods: { mhp: -10 } },
  { name: 'Twisted Ankle', days: [3, 6], mods: { move: -1 } },
];
const SCARS = [
  { name: 'Lost an Eye', mods: { ranged: -10 } },
  { name: 'Smashed Knee', mods: { move: -1 } },
  { name: 'Ugly Scar', mods: { resolve: 4 } },
  { name: 'Missing Fingers', mods: { melee: -4 } },
];

/* ---------- Abilities ---------- */
const ABILITIES = {
  strike: { name: 'Strike', fat: 12, key: '1', desc: 'A plain melee attack.', target: 'enemy', range: 1 },
  shoot: { name: 'Shoot', fat: 14, key: '1', desc: 'Loose at a target in range. -4% per tile past 2.', target: 'enemy', ranged: true },
  aimed: { name: 'Aimed Shot', fat: 20, key: '2', desc: '+15% to hit, but only if you have not moved.', target: 'enemy', ranged: true, needStill: true },
  riposte: { name: 'Riposte', fat: 18, key: '2', desc: 'Stance: counter-attack every melee attacker until your next turn.', target: 'self' },
  sweep: { name: 'Sweep', fat: 28, key: '2', desc: 'Hit every adjacent enemy at -10% to hit.', target: 'self' },
  spearwall: { name: 'Spearwall', fat: 16, key: '2', desc: 'Stance: strike the first enemy that steps next to you. A hit stops them.', target: 'self' },
  bash: { name: 'Bash', fat: 18, key: '2', desc: '-15% damage, 45% chance to stun the target for a turn.', target: 'enemy', range: 1 },
  backstab: { name: 'Backstab', fat: 15, key: '2', desc: '+60% damage if another ally is next to the target.', target: 'enemy', range: 1 },
  shieldwall: { name: 'Shieldwall', fat: 14, key: '3', desc: 'Stance: double shield defence until your next turn.', target: 'self' },
  split: { name: 'Split', key: '2', desc: 'Cleave the target and whoever stands behind it.', target: 'enemy', range: 1, fat: 25 },
  hook: { name: 'Hook', key: '2', desc: '-10% to hit. A hit pins the target: it cannot move next turn.', target: 'enemy', range: 1, fat: 20 },
  shieldbash: { name: 'Shield Bash', key: '4', desc: 'Low damage, 50% chance to stun.', target: 'enemy', range: 1, fat: 20 },
  firearrow: { name: 'Fire arrow', fat: 22, key: '3', desc: '-10% to hit. Sets the target\'s tile alight if it can burn (trees, grass, barricades). Fire spreads through woods.', target: 'enemy', ranged: true },
  batter: { name: 'Batter gate', fat: 15, key: 'B', desc: 'Smash an adjacent closed gate. Axes, maces and rams hit hardest.', target: 'gate' },
  rally: { name: 'Rally', fat: 20, key: '4', desc: 'Steady wavering allies within 3 tiles, +10 hit for them this round.', target: 'self' },
  indomitable: { name: 'Indomitable', fat: 22, key: '4', desc: 'Halve damage taken until your next turn.', target: 'self' },
};

const LEADER_NAMES = { valcrest: ['Lord Aldous Valcrest', 'Lady Imogen Valcrest', 'Lord Cassius Valcrest', 'Lady Rowena Valcrest'], guild: ['Mistress Odile Marr', 'Master Fennick Gold', 'Speaker Hesper Vane', 'Master Quill Darrow'], blackmaw: ['Warchief Grukka', 'Warchief Ozzra Bonejaw', 'Warchief Thrag the Old', 'Warchief Mukk Ironhide'],
  redtide: ['Admiral Sable Harrow', 'Captain Wren Blackwake', 'Commodore Ash Mott', 'Queen Ysolde of Gulls'], paleflame: ['High Flamekeeper Aurel', 'Mother Superior Cassia', 'Inquisitor Varn', 'the Ember Saint'] };
const OFFICER_FIRST = ['Ser Aldwin', 'Captain Roderic', 'Sister Maud', 'Bosun Grell', 'Factor Lyle', 'Ser Halvard', 'Brother Osk', 'Mate Tamsin'];
const CONTRA = { name: 'Black lotus', buy: 55, sell: [120, 170] };
const KEEP_COST = 1600;
const KEEP_UPGRADES = {
  walls: { name: 'Stone walls', cost: 900, desc: 'Raises the garrison to 14 and keeps raiders out.' },
  barracks: { name: 'Barracks', cost: 700, desc: 'Room for 4 more mercenaries (16 in all). Recruits gather here.' },
  yard: { name: 'Training yard', cost: 600, desc: 'Mercenaries in reserve gain 12 experience a day.' },
  smithy: { name: 'Smithy', cost: 650, desc: 'Gear costs 20% less everywhere, and a forge sells arms here.' },
};
const CRISIS_DAY = 150;
const TOWN_BUILDS = {
  walls: { name: 'Stone walls', cost: 800, desc: '+8 garrison, and sieges wear the defenders down half as fast.' },
  market: { name: 'Market hall', cost: 600, desc: '+25% taxes and the town grows faster.' },
  temple: { name: 'Temple', cost: 500, desc: 'Loyalty rises steadily. People forgive a lot.' },
};
const TAX_LEVELS = { low: { name: 'Low', mult: 0.6, loyalty: 0.8 }, normal: { name: 'Fair', mult: 1, loyalty: 0 }, high: { name: 'Heavy', mult: 1.6, loyalty: -0.9 } };
const MERC_COMPANIES = ['The Grey Lances', 'Ashford Free Company', 'The Gilt Ravens', 'Harrow\'s Hundred'];
const DIFFICULTY = {
  forgiving: { name: 'Forgiving', desc: 'More crowns and food, weaker enemies, fewer deaths. For learning the ropes.', crowns: 1100, food: 60, enemy: 0.85, death: 0.5, ironman: false },
  standard: { name: 'Standard', desc: 'The Marches as intended.', crowns: 750, food: 45, enemy: 1, death: 1, ironman: false },
  ironman: { name: 'Iron-man', desc: 'One save, written automatically. Death is final and enemies hit harder.', crowns: 650, food: 40, enemy: 1.1, death: 1.3, ironman: true },
};
const BARKS = {
  start: ['Shields up, lads!', 'For coin and glory!', 'Stay in line!', 'Here they come!', 'Make it quick.'],
  kill: ['One less!', 'Stay down.', 'Next!', 'That\'s for Oakhaven!', 'Too slow.'],
  hurt: ['I\'m bleeding!', 'Not like this...', 'Someone help!', 'Just a scratch!'],
  grief: ['No! NO!', 'They got them!', 'Avenge them!', 'Gods, not them...'],
  fear: ['We\'re finished!', 'Run!', 'I didn\'t sign up for this!'],
  crit: ['Right in the skull!', 'Ha! Did you see that?', 'Clean hit!'],
  charge: ['CHARGE!', 'Ride them down!', 'For the banner!'],
  brave: ['Is that all you have?', 'Come on then!'], pious: ['The gods are with us!', 'Light keep me.'], greedy: ['Their purses are mine!'], drunkard: ['Who stole my flask?!'], cowardly: ['I\'m staying at the back...'], bloodthirsty: ['MORE!', 'I can taste it!'],
};
const LEADER_TRAITS = {
  ambitious: { name: 'Ambitious', desc: 'Hungry for land. Quick to declare war.' },
  cautious: { name: 'Cautious', desc: 'Prefers truces and strong garrisons.' },
  treacherous: { name: 'Treacherous', desc: 'Alliances mean little. May turn on friends.' },
  honourable: { name: 'Honourable', desc: 'Keeps treaties and pays contracts generously.' },
};
const RENOWN_RANKS = [[0, 'Unknown'], [60, 'Known'], [160, 'Respected'], [320, 'Famed'], [600, 'Legendary']];
const TERRAIN_NAMES = { plains: 'Open plains', forest: 'Woodland', hills: 'Hill country', swamp: 'Marsh', mountain: 'Crags', road: 'Road', siege: 'Town walls', coast: 'Coastline', ruins: 'Old ruins', sea: 'Sea', defend: 'Your walls', river: 'River crossing', deck: 'Ship decks', village: 'Burning village', pass: 'Mountain pass' };
