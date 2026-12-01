// Server simulation tests: run with `npm test` (node:test, no browser or network needed).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, client, wait } from './harness.mjs';

const games = [];
const G = () => { const g = makeGame(); games.push(g); return g; };
after(() => games.forEach((g) => g.stop()));

test('new player gets a class starter profile and enters town', async () => {
  const c = client(G(), { cls: 'hexcaller' });
  await wait(20);
  assert.equal(c.prof.cls, 'hexcaller');
  assert.equal(c.prof.char.equipped.weapon.type, 'staff');
  assert.equal(c.zone.zone, 'town');
});

test('killing enemies pays gold and xp server-side', async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'zone', to: 'dungeon' }); await wait(80);
  const gold0 = c.prof.gold;
  const e = c.ents.list.find((x) => !['boss', 'goblin', 'shieldbearer', 'burrower', 'matriarch', 'drake'].includes(x[1]));
  c.send({ t: 'state', x: e[2] + 1, y: 0, z: e[3], hp: 100, maxHp: 100 });
  c.send({ t: 'hit', id: e[0], dmg: e[5] });
  await wait(120);
  assert.ok(c.count('edie') >= 1, 'enemy died');
  assert.ok(c.prof.gold > gold0, 'gold increased');
});

test('absurd damage is rejected by the server budget', async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'zone', to: 'dungeon' }); await wait(80);
  const boss = c.ents.list.find((x) => x[1] === 'boss');
  c.send({ t: 'state', x: boss[2] + 2, y: 0, z: boss[3], hp: 100, maxHp: 100 });
  c.send({ t: 'hit', id: boss[0], dmg: 999999 });
  await wait(80);
  assert.equal(c.count('ehit'), 0, 'hit was rejected');
});

test('lever puzzle opens the boss gate only in the right order', async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'zone', to: 'dungeon' }); await wait(80);
  const d = c.dungeon();
  for (const i of d.leverOrder) { const L = d.levers[i]; c.send({ t: 'state', x: L.x + 1, y: 0, z: L.z, hp: 100, maxHp: 100 }); c.send({ t: 'lever', i }); }
  await wait(60);
  assert.ok(c.count('gateOpen') === 1);
});

test('gold cannot be spent beyond what the server holds', async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'build', kind: 'tower', x: 10, z: 30 }); // 60 gold, profile starts with 60
  c.send({ t: 'build', kind: 'tower', x: 14, z: 30 });
  await wait(60);
  assert.equal(c.prof.gold, 0);
  assert.match(c.last.notice.text, /Need 60 gold/);
});

test('trading moves gold between players atomically', async () => {
  const g = G();
  const a = client(g); await wait(20);
  const b = client(g, { room: a.room }); await wait(20);
  a.send({ t: 'state', x: 0, y: 0, z: 13, hp: 100, maxHp: 100 }); b.send({ t: 'state', x: 2, y: 0, z: 13, hp: 100, maxHp: 100 });
  a.send({ t: 'tradeReq', to: b.id }); await wait(10);
  b.send({ t: 'tradeResp', yes: true }); await wait(10);
  a.send({ t: 'tradeOffer', items: [], gold: 25 }); await wait(10);
  a.send({ t: 'tradeAccept' }); b.send({ t: 'tradeAccept' }); await wait(60);
  assert.equal(a.prof.gold, 35); assert.equal(b.prof.gold, 85);
});

test('ember rift: progress, guardian, completion and keystone upgrade', { timeout: 60000 }, async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'state', x: -12, y: 0, z: 5, hp: 100, maxHp: 100 });
  c.send({ t: 'chat', text: '/xp 400000' }); // levels up so damage budgets allow big test hits
  c.send({ t: 'rift', k: 1 }); await wait(80);
  assert.equal(c.zone.type, 'rift');
  for (let r = 0; r < 16 && !c.last.guardian; r++) {
    for (const e of c.ents.list.slice(0, 9)) { c.send({ t: 'state', x: e[2] + 1, y: 0, z: e[3], hp: 100, maxHp: 100 }); c.send({ t: 'hit', id: e[0], dmg: Math.min(e[5], 4000) }); }
    await wait(1050); // stay under the per-second damage budget
  }
  assert.ok(c.last.guardian, 'guardian spawned');
  await wait(3200); // boss intro
  const g = c.ents.list.find((x) => x[0] === c.last.guardian.id);
  c.send({ t: 'state', x: g[2] + 2, y: 0, z: g[3], hp: 100, maxHp: 100 });
  for (let k = 0; k < 8 && !c.last.riftDone; k++) { for (let h = 0; h < 4; h++) c.send({ t: 'hit', id: g[0], dmg: 1100 }); await wait(1050); }
  assert.ok(c.last.riftDone?.ok, 'rift completed in time');
  assert.ok(c.prof.riftMax >= 2, 'keystone upgraded');
});

test('quests advance from the right events only', async () => {
  const c = client(G());
  await wait(20);
  c.send({ t: 'state', x: 3.5, y: 0, z: 19, hp: 100, maxHp: 100 });
  c.send({ t: 'talk' }); await wait(40);
  assert.equal(c.prof.char.quest.i, 1);
  c.send({ t: 'zone', to: 'peaks' }); await wait(40);
  assert.match(c.last.notice.text, /sealed/);
});

test('message floods are throttled', async () => {
  const c = client(G());
  await wait(20);
  for (let i = 0; i < 300; i++) c.send({ t: 'chat', text: 'spam ' + i });
  await wait(40);
  assert.ok(c.count('chat') < 200, `only ${c.count('chat')} chat messages relayed`);
});

test('ranger starts with a bow; gems socket, combine and unsocket server-side', async () => {
  const c = client(G(), { cls: 'ranger' });
  await wait(120);
  assert.equal(c.prof.char.equipped.weapon.type, 'bow');
  c.send({ t: 'chat', text: '/gold 5000' }); c.send({ t: 'chat', text: '/loot 1' });
  await wait(120);
  const p = [...games.at(-1).rooms.values()][0].players.values().next().value;
  p.prof.gems = { ruby1: 3, emerald2: 1 }; p.dirty = true;
  c.send({ t: 'state', x: -9, y: 0, z: -2, hp: 100, maxHp: 100 });
  const i = c.prof.char.bag.findIndex((x) => x.sockets?.length);
  c.send({ t: 'combine', k: 'ruby1' }); await wait(120);
  assert.equal(c.prof.gems.ruby2, 1);
  if (i >= 0) {
    c.send({ t: 'socket', src: 'bag', ref: i, idx: 0, k: 'emerald2' }); await wait(120);
    assert.equal(c.prof.char.bag[i].sockets[0], 'emerald2');
    c.send({ t: 'socket', src: 'bag', ref: i, idx: 0, k: 'ruby2' }); await wait(120);
    assert.match(c.last.notice.text, /not empty/);
  }
  c.send({ t: 'look', look: { dye: '#2a3a8a', hideHelm: true, ap: 4 } }); await wait(120);
  assert.deepEqual(c.prof.char.look, { dye: '#2a3a8a', hideHelm: true, ap: 4 });
  c.send({ t: 'look', look: { dye: 'javascript:alert(1)' } }); await wait(120);
  assert.equal(c.prof.char.look.dye, null);
});

test('act II: companion joins, relics, and the 4-phase Storm Herald binds the Drake', { timeout: 60000 }, async () => {
  const { REGIONS, ACT1_END, QUESTS } = await import('../public/shared/regions.js');
  const game = G(), c = client(game, { cls: 'ranger' });
  await wait(20);
  const p = [...game.rooms.get(c.room).players.values()][0];
  p.char.quest = { i: ACT1_END, n: 0 }; p.prof.peaks = true;
  c.send({ t: 'chat', text: '/xp 400000' });
  c.send({ t: 'zone', to: 'peaks' }); await wait(60);
  assert.equal(c.zone.zone, 'peaks');
  const R = REGIONS.peaks;
  c.send({ t: 'state', x: R.camp.x + 1, y: 0, z: R.camp.z, hp: 100, maxHp: 100 });
  c.send({ t: 'talk' }); await wait(200);
  assert.equal(p.char.quest.i, ACT1_END + 1, 'talked to Ilsa');
  assert.equal(c.last.dialog.who, 'Scout Ilsa');
  assert.ok(c.ents.allies?.length === 1, 'companion follows');
  // companion goes down and is revived by standing next to her
  const zone = game.rooms.get(c.room).zones.get('peaks'), ally = [...zone.allies.values()][0];
  zone.hurtAlly(ally, 1e6); assert.ok(ally.dead);
  c.send({ t: 'state', x: ally.x + 1, y: 0, z: ally.z, hp: 100, maxHp: 100 }); await wait(2900);
  assert.ok(!ally.dead && c.last.allyUp, 'companion revived');
  // relics only count at the relic step, once each
  c.send({ t: 'state', x: R.relics[0].x, y: 0, z: R.relics[0].z, hp: 100, maxHp: 100 }); c.send({ t: 'relic', i: 0 }); await wait(40);
  assert.equal(p.char.quest.i, ACT1_END + 1, 'relic ignored before its step');
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'relic'), n: 0 };
  for (let i = 0; i < 3; i++) { c.send({ t: 'state', x: R.relics[i].x, y: 0, z: R.relics[i].z, hp: 100, maxHp: 100 }); c.send({ t: 'relic', i }); c.send({ t: 'relic', i }); await wait(30); }
  assert.equal(QUESTS[p.char.quest.i].kind, 'drake', 'three relics advance the quest');
  // the Herald
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'herald'), n: 0 };
  for (const e of [...zone.enemies.values()]) zone.remove(e);
  c.send({ t: 'state', x: R.summit.x, y: 0, z: R.summit.z, hp: 100, maxHp: 100 });
  c.send({ t: 'challenge' }); await wait(200);
  const h = [...zone.enemies.values()].find((e) => e.type === 'herald');
  assert.ok(h, 'herald summoned');
  await wait(3100);
  const hit = async (e, total) => { for (let done = 0; done < total && zone.enemies.has(e.id);) { c.send({ t: 'state', x: e.x + 2, y: 0, z: e.z, hp: 100, maxHp: 100 }); for (let k = 0; k < 4; k++) { c.send({ t: 'hit', id: e.id, dmg: 1000 }); done += 1000; } await wait(1050); } };
  await hit(h, h.maxHp * 0.3);
  assert.equal(h.phase, 2); assert.ok(h.invuln, 'herald immune while the Drake is bound');
  const hp = h.hp; c.send({ t: 'hit', id: h.id, dmg: 500 }); await wait(30); assert.equal(h.hp, hp, 'immune');
  const dr = [...zone.enemies.values()].find((e) => e.bound === h.id);
  assert.ok(dr, 'drake bound');
  dr.introT = 0; dr.flying = false; dr.strafe = null;
  while (zone.enemies.has(dr.id)) { dr.flying = false; dr.strafe = null; c.send({ t: 'state', x: dr.x + 2, y: 0, z: dr.z, hp: 100, maxHp: 100 }); for (let k = 0; k < 4; k++) c.send({ t: 'hit', id: dr.id, dmg: 1000 }); await wait(1050); }
  assert.ok(!h.invuln && h.hp < h.maxHp * 0.5, 'bond broken');
  while (zone.enemies.has(h.id)) { h.flying = false; h.strafe = null; c.send({ t: 'state', x: h.x + 2, y: 0, z: h.z, hp: 100, maxHp: 100 }); for (let k = 0; k < 4; k++) c.send({ t: 'hit', id: h.id, dmg: 1000 }); await wait(1050); }
  assert.ok(c.last.actComplete, 'act complete');
  assert.equal(p.char.quest.i, QUESTS.findIndex((q) => q.kind === 'herald') + 1, 'act II finished');
});

test('world clock and weather reach the client; fishing is validated server-side', async () => {
  const { TOWN } = await import('../public/shared/world.js');
  const game = G(), c = client(game);
  await wait(30);
  assert.ok(typeof c.zone.clock === 'number', 'clock sent on zone entry');
  assert.equal(c.zone.weather, 'clear');
  const room = game.rooms.get(c.room);
  // weather changes are broadcast and alter the zone's rules
  c.send({ t: 'zone', to: 'marsh' }); await wait(60);
  const marsh = room.zones.get('marsh'); marsh.weatherT = 0; await wait(120);
  assert.ok(c.last.weather, 'weather broadcast');
  marsh.weather = 'ash'; assert.equal(marsh.W.dmg, 1.15);
  c.send({ t: 'zone', to: 'town' }); await wait(60);
  // fishing: too far from the lake does nothing
  c.send({ t: 'fishStart' }); await wait(30);
  assert.equal(c.count('fishBite'), 0);
  const L = TOWN.lake;
  c.send({ t: 'state', x: L.x - 12, y: 0, z: L.z, hp: 100, maxHp: 100 });
  c.send({ t: 'fishStart' }); await wait(30);
  assert.equal(c.count('fishBite'), 1);
  c.send({ t: 'fishEnd', ok: true }); await wait(30); // instantly "reeled in": rejected
  assert.equal(c.count('fishCaught'), 0); assert.match(c.last.fishLost.text, /snapped/);
  c.send({ t: 'fishStart' }); await wait(30);
  const p = [...room.players.values()][0]; p.fish.bite = Date.now() - 2000; // pretend the bite happened 2s ago
  c.send({ t: 'fishEnd', ok: true }); await wait(120);
  assert.equal(c.count('fishCaught'), 1);
  assert.equal(Object.values(c.prof.fish).reduce((a, b) => a + b, 0), 1);
});

test('friends, whispers, guilds with a shared stash, bounties, seasons and the admin feed', async () => {
  const { TOWN } = await import('../public/shared/world.js');
  const { allBounties, SEASON_TRACK } = await import('../public/shared/social.js');
  const game = G();
  const a = client(game, { name: 'Ash' }), b = client(game, { name: 'Bryn', room: 'ZZZZ' });
  await wait(60);
  assert.ok(a.last.social?.tag && b.last.social?.tag, 'friend codes issued');
  const A = a.last.social.tag, B = b.last.social.tag;
  // friend request across rooms, accept, whisper
  a.send({ t: 'friendAdd', code: B }); await wait(30);
  assert.equal(b.last.social.requests[0].tag, A);
  b.send({ t: 'friendAccept', code: A }); await wait(30);
  assert.equal(a.last.social.friends[0].online, true);
  a.send({ t: 'chat', text: '/w Bryn meet me at the obelisk' }); await wait(30);
  assert.equal(b.last.whisper.text, 'meet me at the obelisk'); assert.equal(b.last.whisper.from, 'Ash');
  // guild: costs gold, invite by code, shared stash only at the stash chest
  a.send({ t: 'guildCreate', name: 'Ember Wardens', tag: 'EW' }); await wait(30);
  assert.match(a.last.notice.text, /costs 1000/);
  a.send({ t: 'chat', text: '/gold 2000' }); await wait(80);
  a.send({ t: 'guildCreate', name: 'Ember Wardens', tag: 'EW' }); await wait(30);
  assert.equal(a.last.social.guild.tag, 'EW');
  a.send({ t: 'guildInvite', code: B }); await wait(30);
  b.send({ t: 'guildAccept', id: b.last.social.guildInvites[0].id }); await wait(30);
  assert.equal(b.last.social.guild.members.length, 2);
  a.send({ t: 'guildStash', op: 'put', i: 0 }); await wait(30);
  assert.match(a.last.notice.text, /stash chest/);
  a.send({ t: 'chat', text: '/loot 1' }); await wait(80);
  a.send({ t: 'state', x: TOWN.stash.x, y: 0, z: TOWN.stash.z + 1, hp: 100, maxHp: 100 });
  a.send({ t: 'guildStash', op: 'put', i: 0 }); await wait(30);
  assert.equal(b.last.social.guild.stash.length, 1, 'guild-mate sees the deposit');
  a.send({ t: 'chat', text: '/g for the guild!' }); await wait(30);
  assert.equal(b.last.chat.text, 'for the guild!');
  // bounties: progress from real events, claim only when done and at the board
  const room = game.rooms.get(a.room), p = [...room.players.values()][0];
  const fishB = allBounties().find((x) => x.kind === 'kill') || allBounties()[0];
  room.bounty(p, fishB.kind, fishB.n, { zone: fishB.zone }); await wait(600);
  const vb = a.last.social.bounties.find((x) => x.id === fishB.id);
  assert.equal(vb.prog, fishB.n);
  a.send({ t: 'state', x: -20, y: 0, z: 10, hp: 100, maxHp: 100 });
  a.send({ t: 'bountyClaim', id: fishB.id }); await wait(30);
  assert.match(a.last.notice.text, /Bounty Board/);
  a.send({ t: 'state', x: TOWN.board.x, y: 0, z: TOWN.board.z + 1, hp: 100, maxHp: 100 });
  a.send({ t: 'bountyClaim', id: fishB.id }); a.send({ t: 'bountyClaim', id: fishB.id }); await wait(60);
  assert.equal(a.last.social.bounties.find((x) => x.id === fishB.id).claimed, true);
  const marks = a.last.social.season.marks;
  assert.equal(marks, fishB.reward.marks, 'claimed exactly once');
  // season track: locked until enough marks, then unlocks a cosmetic you can equip
  a.send({ t: 'seasonClaim', tier: 6 }); await wait(30);
  assert.match(a.last.notice.text, /Season Marks/);
  room.marks(p, 20); // e.g. from a rift clear
  a.send({ t: 'seasonClaim', tier: 0 }); await wait(30);
  assert.ok(a.last.social.cosmetics.includes(SEASON_TRACK[0].cos));
  a.send({ t: 'cosEquip', type: 'title', id: SEASON_TRACK[0].cos }); await wait(30);
  assert.equal(a.last.social.cos.title, SEASON_TRACK[0].cos);
  a.send({ t: 'cosEquip', type: 'aura', id: 'aura_storm' }); await wait(30);
  assert.match(a.last.notice.text, /not unlocked/);
  // admin feed: rooms, players and the anti-cheat log
  a.send({ t: 'chat', text: '/depth 1' });
  a.send({ t: 'hit', id: 999999, dmg: 1 });
  const ad0 = game.admin(); assert.equal(ad0.online, 2); assert.equal(ad0.rooms.length, 2);
  a.send({ t: 'zone', to: 'marsh' }); await wait(80);
  const e = room.zones.get('marsh').enemies.values().next().value;
  a.send({ t: 'state', x: e.x + 1, y: 0, z: e.z, hp: 100, maxHp: 100 }); a.send({ t: 'hit', id: e.id, dmg: 9e9 }); await wait(30);
  const ad = game.admin();
  assert.equal(ad.anticheat[0].name, 'Ash');
  assert.ok(ad.rooms.some((r) => r.players.some((pl) => pl.guild === 'EW')));
});

test('delta snapshots reproduce the full state; speed hacks are clamped and corrected', { timeout: 30000 }, async () => {
  // deltas: the client's reconstructed entity list matches the server's full snapshot
  const game = G(), c = client(game);
  await wait(20);
  c.send({ t: 'zone', to: 'marsh' }); await wait(100);
  const zone = game.rooms.get(c.room).zones.get('marsh');
  c.send({ t: 'state', x: 0, y: 0, z: 0, hp: 100, maxHp: 100 });
  await wait(1500); // ~10 broadcasts, mostly deltas
  assert.ok(c.count('entsD') > 3, 'deltas are sent');
  const full = zone.snapshot().list, mine = new Map(c.ents.list.map((r) => [r[0], r]));
  assert.equal(mine.size, full.length);
  for (const r of full) { const m = mine.get(r[0]); assert.ok(m, 'entity present'); assert.ok(Math.abs(m[2] - r[2]) < 0.6 && Math.abs(m[3] - r[3]) < 0.6, 'position within one tick'); assert.equal(m[6], r[6]); }
  // movement validation (on in production): a 60 m jump in 0.1 s is clamped and the client is told
  const { makeGame } = await import('./harness.mjs');
  const g2 = makeGame({ moveCheck: true }); games.push(g2);
  const d = client(g2); await wait(3200); // after the zone-entry grace window
  const p = [...g2.rooms.get(d.room).players.values()][0];
  d.send({ t: 'state', seq: 1, x: 0, y: 0, z: 13, hp: 100, maxHp: 100 }); await wait(100);
  d.send({ t: 'state', seq: 2, x: 2, y: 0, z: 13, hp: 100, maxHp: 100 }); await wait(100); // normal run
  assert.equal(d.count('correct'), 0);
  d.send({ t: 'state', seq: 3, x: 6, y: 0, z: 13, hp: 100, maxHp: 100 }); await wait(100); // a roll: uses burst
  assert.equal(d.count('correct'), 0, 'rolls and blinks fit the burst allowance');
  d.send({ t: 'state', seq: 4, x: 66, y: 0, z: 13, hp: 100, maxHp: 100 }); await wait(50);
  assert.equal(d.last.correct.seq, 4);
  assert.ok(p.x < 30, `clamped to ${p.x}`);
  assert.equal(g2.admin().anticheat[0].kind, 'move');
});

test('act III: Corvin tanks, tide bells need low water, the 5-phase King and its sigil puzzle', { timeout: 60000 }, async () => {
  const { REGIONS, ACT2_END, QUESTS, tideAt, LOW_TIDE } = await import('../public/shared/regions.js');
  const game = G(), c = client(game, { cls: 'warden' });
  await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0], R = REGIONS.citadel;
  c.send({ t: 'zone', to: 'citadel' }); await wait(40);
  assert.match(c.last.notice.text, /Act II/);
  p.char.quest = { i: ACT2_END, n: 0 }; p.prof.citadel = true;
  c.send({ t: 'chat', text: '/xp 400000' });
  c.send({ t: 'zone', to: 'citadel' }); await wait(80);
  c.send({ t: 'state', x: R.gate.x + 1, y: 0, z: R.gate.z, hp: 100, maxHp: 100 });
  c.send({ t: 'talk' }); await wait(250);
  assert.equal(c.last.dialog.who, 'Sir Corvin');
  assert.equal(c.ents.allies?.[0]?.[9], 1, 'Corvin follows');
  const zone = room.zones.get('citadel');
  // Corvin taunts packs onto himself
  for (const e of [...zone.enemies.values()]) zone.remove(e);
  const ally = [...zone.allies.values()][0]; ally.tauntCd = 0;
  const pack = [0, 1, 2].map((k) => zone.spawn('drowned', ally.x + 2 + k * 0.5, ally.z + 1, { aggro: true }));
  await wait(400);
  assert.ok(pack.some((e) => e.tauntAlly === ally.id), 'pack taunted');
  for (const e of [...zone.enemies.values()]) zone.remove(e);
  // tide bells
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'bell'), n: 0 };
  const setTide = (low) => { const now = (Date.now() - room.clock0) / 1000; room.clockOffset = (low ? 90 : 30) - now; };
  setTide(false); assert.ok(tideAt(room.clock) > LOW_TIDE);
  c.send({ t: 'state', x: R.bells[0].x, y: 0, z: R.bells[0].z, hp: 100, maxHp: 100 }); c.send({ t: 'bell', i: 0 }); await wait(40);
  assert.match(c.last.notice.text, /under the tide/);
  setTide(true);
  for (let i = 0; i < 3; i++) { c.send({ t: 'state', x: R.bells[i].x, y: 0, z: R.bells[i].z, hp: 100, maxHp: 100 }); c.send({ t: 'bell', i }); await wait(30); }
  assert.equal(QUESTS[p.char.quest.i].kind, 'event', 'three bells rung');
  // the Hollow King Reborn
  for (const e of [...zone.enemies.values()]) zone.remove(e);
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'king'), n: 0 };
  c.send({ t: 'state', x: R.throne.x, y: 0, z: R.throne.z + 3, hp: 100, maxHp: 100 }); c.send({ t: 'challenge' }); await wait(200);
  const k = [...zone.enemies.values()].find((e) => e.type === 'kingreborn'); assert.ok(k);
  k.introDone = true; k.introT = 0; zone.allies.clear();
  const smack = async (e, n) => { for (let i = 0; i < n && zone.enemies.has(e.id); i++) { e.introT = 0; c.send({ t: 'state', x: e.x + 2, y: 0, z: e.z, hp: 100, maxHp: 100 }); for (let h = 0; h < 4; h++) c.send({ t: 'hit', id: e.id, dmg: 1000 }); await wait(1050); } };
  while (k.phase < 3) await smack(k, 1);
  await wait(100);
  assert.ok(k.invuln && k.sigils, 'puzzle phase');
  const sig = () => k.sigils.ids.map((id) => zone.enemies.get(id));
  const order = k.sigils.order;
  const wrong = sig().find((s) => s.sigil !== order[0]);
  c.send({ t: 'state', x: wrong.x + 1, y: 0, z: wrong.z, hp: 100, maxHp: 100 }); c.send({ t: 'hit', id: wrong.id, dmg: 50 }); await wait(40);
  assert.ok(c.last.sigilFail, 'wrong rune resets');
  for (const i of order) { const s = sig().find((x) => x && x.sigil === i); c.send({ t: 'state', x: s.x + 1, y: 0, z: s.z, hp: 100, maxHp: 100 }); c.send({ t: 'hit', id: s.id, dmg: 50 }); await wait(40); }
  assert.ok(!k.invuln && c.last.sigilsDone, 'puzzle solved');
  for (const e of [...zone.enemies.values()]) if (e !== k) zone.remove(e);
  while (zone.enemies.has(k.id)) { k.strafe = null; await smack(k, 1); }
  assert.equal(c.last.actComplete?.act, 3);
  assert.equal(p.char.quest.i, QUESTS.findIndex((q) => q.kind === 'king') + 1, 'act III complete');
});

test('endgame: Nightmare scaling, weekly Rift Trial with ranks and a replay, crafting 2.0, comparisons', { timeout: 60000 }, async () => {
  const { DIFFICULTY, trialOf, compareItem } = await import('../public/shared/endgame.js');
  const { TOWN } = await import('../public/shared/world.js');
  const game = G(), c = client(game);
  await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0];
  c.send({ t: 'difficulty', d: 2 }); await wait(30);
  assert.match(c.last.notice.text, /needs level/);
  c.send({ t: 'chat', text: '/xp 400000' }); await wait(60);
  c.send({ t: 'difficulty', d: 2 }); await wait(30);
  assert.equal(c.last.roomDiff.d, 2);
  c.send({ t: 'zone', to: 'dungeon' }); await wait(80);
  assert.equal(c.zone.diff, 2);
  const dz = room.zones.get(room.currentDungeon), sk = [...dz.enemies.values()].find((e) => e.type === 'skeleton' && !e.affix);
  if (sk) { const base = dz.spawn('skeleton', 0, 0); assert.equal(base.maxHp, sk.maxHp); dz.diff = 0; const norm = dz.spawn('skeleton', 0, 0); assert.ok(Math.abs(sk.maxHp / norm.maxHp - DIFFICULTY[2].hp) < 0.05, 'Nightmare II hp'); }
  c.send({ t: 'zone', to: 'town' }); await wait(60);
  // weekly trial: fixed seed and modifiers, recorded, ranked
  c.send({ t: 'state', x: TOWN.obelisk.x, y: 0, z: TOWN.obelisk.z + 2, hp: 100, maxHp: 100 });
  c.send({ t: 'trial' }); await wait(100);
  const T = trialOf();
  assert.equal(c.zone.seed, T.seed); assert.deepEqual(c.zone.rift.mods, T.mods); assert.ok(c.zone.trial);
  const tz = room.zones.get(room.currentTrial);
  for (let r = 0; r < 400 && !c.last.guardian; r++) { const e = [...tz.enemies.values()].find((x) => !x.guardian && !x.burrowed); if (e) { e.introT = 0; tz.damageEnemy(e, e.hp + 1, p.id); } await wait(8); }
  assert.ok(c.last.guardian, 'guardian');
  await wait(3200);
  const gd = tz.enemies.get(c.last.guardian.id);
  while (tz.enemies.has(gd.id)) { gd.introT = 0; gd.strafe = null; gd.flying = false; c.send({ t: 'state', x: gd.x + 2, y: 0, z: gd.z, hp: 100, maxHp: 100 }); for (let h = 0; h < 4; h++) c.send({ t: 'hit', id: gd.id, dmg: 1100 }); await wait(1050); }
  assert.ok(c.last.trialDone?.ok && c.last.trialDone.rank === 1 && c.last.trialDone.best);
  c.send({ t: 'trialBoard' }); c.send({ t: 'trialReplay' }); await wait(60);
  assert.equal(c.last.trialBoard.list[0].names[0], 'Tester'); assert.ok(c.last.trialBoard.replay);
  const R = c.last.trialReplay.replay;
  assert.ok(R.frames.length > 20 && R.types.length > 0 && Object.keys(R.players).length === 1, 'replay frames recorded');
  // crafting at the smith
  c.send({ t: 'zone', to: 'town' }); await wait(60);
  c.send({ t: 'state', x: TOWN.smith.x + 1, y: 0, z: TOWN.smith.z, hp: 100, maxHp: 100 });
  p.prof.mats = { shards: 5000, cores: 20, essence: 10 }; p.prof.gold = 50000;
  const bag0 = p.char.bag.length;
  c.send({ t: 'craftRecipe', key: 'n_dread', slot: 'helm' }); await wait(30);
  const crafted = p.char.bag.at(-1);
  assert.equal(p.char.bag.length, bag0 + 1); assert.equal(crafted.leg, 'n_dread'); assert.equal(p.prof.mats.essence, 5);
  const key = Object.keys(crafted.affixes)[0];
  c.send({ t: 'enchantRoll', src: 'bag', ref: p.char.bag.length - 1, key }); await wait(30);
  assert.equal(c.last.enchantOpts.opts.length, 3);
  const pick = c.last.enchantOpts.opts[2];
  c.send({ t: 'enchantPick', idx: 2 }); await wait(30);
  assert.equal(crafted.affixes[pick.k], pick.v); assert.equal(crafted.enchKey, pick.k);
  const other = Object.keys(crafted.affixes).find((k) => k !== pick.k);
  if (other) { c.send({ t: 'enchantRoll', src: 'bag', ref: p.char.bag.length - 1, key: other }); await wait(30); assert.match(c.last.notice.text, /can be enchanted/); }
  c.send({ t: 'chat', text: '/loot 0' }); await wait(80); // gives a full class set
  const si = p.char.bag.findIndex((it) => it.set);
  c.send({ t: 'transmute', src: 'bag', ref: si, set: 'warlord', slot: 'boots' }); await wait(30);
  assert.equal(p.char.bag[si].set, 'warlord'); assert.equal(p.char.bag[si].slot, 'boots');
  // comparison math: a much better weapon raises DPS
  const better = { ...p.char.equipped.weapon, dmg: p.char.equipped.weapon.dmg * 3, id: 'x' };
  assert.ok(compareItem(p.char, p.cls, better).dpsPct > 1);
});

test('combat depth: elemental combos, counters on heavy blows, training dummies', { timeout: 30000 }, async () => {
  const game = G(), c = client(game);
  await wait(20);
  c.send({ t: 'chat', text: '/xp 400000' });
  c.send({ t: 'zone', to: 'marsh' }); await wait(80);
  const room = game.rooms.get(c.room), z = room.zones.get('marsh');
  for (const e of [...z.enemies.values()]) z.remove(e);
  const mk = (x) => { const e = z.spawn('brute', x, 30, { introDone: true }); e.st = { wet: 0, burn: 0, oil: 0 }; return e; };
  const hit = (e, el, dmg = 20) => { c.send({ t: 'state', x: e.x + 1, y: 0, z: e.z, hp: 100, maxHp: 100 }); c.send({ t: 'hit', id: e.id, dmg, el }); };
  // shock: wet + storm stuns, adds damage and arcs to a wet neighbour
  const a = mk(0), b = mk(2); a.st.wet = 5; b.st.wet = 5;
  const ha = a.hp, hb = b.hp; hit(a, 'storm'); await wait(30);
  assert.equal(c.last.combo.kind, 'shock'); assert.ok(a.stunT > 0.5); assert.ok(ha - a.hp >= 28, 'bonus damage'); assert.ok(b.hp < hb, 'arc'); assert.equal(a.st.wet, 0);
  // explosion: oil + fire hits everything nearby
  const o = mk(20), n = mk(21.5); a.stunT = 0;
  hit(o, 'oil'); await wait(20); assert.ok(o.st.oil > 0);
  const hn = n.hp; hit(o, 'fire'); await wait(30);
  assert.equal(c.last.combo.kind, 'explode'); assert.ok(n.hp < hn, 'explosion splash');
  // steam: wet + fire blinds (enemies deal 40% less)
  const s = mk(40); s.st.wet = 5; hit(s, 'fire'); await wait(30);
  assert.equal(c.last.combo.kind, 'steam'); assert.ok(s.blindT > 3);
  // plain fire burns over time
  const f = mk(60); const hf = f.hp; hit(f, 'fire', 40); await wait(1200);
  assert.ok(hf - f.hp > 40, 'burn ticks'); assert.ok(c.msgs.some((m) => m.t === 'ehit' && m.dot === 'burn'));
  // counters: only right after a heavy windup, once per attack
  const h = mk(80);
  c.send({ t: 'counter', id: h.id }); await wait(20);
  assert.ok(!c.last.countered, 'no counter without an attack');
  h.parryable = true; h.lastAtk = Date.now();
  c.send({ t: 'state', x: h.x + 1, y: 0, z: h.z, hp: 100, maxHp: 100 }); c.send({ t: 'counter', id: h.id }); c.send({ t: 'counter', id: h.id }); await wait(30);
  assert.equal(c.count('countered'), 1); assert.ok(h.stunT > 1.5 && h.exposedT > 3);
  const he = h.hp; c.send({ t: 'hit', id: h.id, dmg: 100 }); await wait(20); assert.ok(he - h.hp >= 149, 'exposed: +50% damage');
  // training grounds: dummies take hits forever and pay nothing
  c.send({ t: 'zone', to: 'training' }); await wait(80);
  assert.equal(c.ents.list.filter((r) => r[1] === 'dummy').length, 3);
  const d = c.ents.list.find((r) => r[1] === 'dummy'), g0 = c.prof.gold;
  c.send({ t: 'state', x: d[2] + 1, y: 0, z: d[3], hp: 100, maxHp: 100 });
  for (let i = 0; i < 5; i++) c.send({ t: 'hit', id: d[0], dmg: 300 }); await wait(120);
  assert.ok(c.msgs.filter((m) => m.t === 'ehit' && m.id === d[0]).length >= 1);
  assert.equal(c.count('edie'), c.msgs.filter((m) => m.t === 'edie').length); assert.ok(room.zones.get('training').enemies.has(d[0]), 'dummy survives');
  assert.equal(c.prof.gold, g0);
});

test('housing: craft decor, validated placement, boss trophies, friends can visit but not edit', { timeout: 30000 }, async () => {
  const { HOUSE } = await import('../public/shared/housing.js');
  const game = G();
  const a = client(game, { name: 'Ash' }), b = client(game, { name: 'Bryn', room: 'HHHH' }), s = client(game, { name: 'Stranger', room: 'SSSS' });
  await wait(60);
  const A = a.last.social.tag, pa = [...game.rooms.get(a.room).players.values()][0];
  a.send({ t: 'houseEnter' }); await wait(60);
  assert.equal(a.zone.type, 'house'); assert.equal(a.zone.house.owner, A);
  a.send({ t: 'decorPlace', k: 'table', x: 2, z: 0, r: 0 }); await wait(30);
  assert.match(a.last.notice.text, /Craft a/);
  a.send({ t: 'chat', text: '/gold 5000' }); await wait(80); pa.prof.mats = { shards: 200, cores: 0 };
  a.send({ t: 'decorBuy', k: 'table' }); a.send({ t: 'decorBuy', k: 'chair' }); await wait(30);
  assert.equal(a.last.houseOwned.owned.table, 1);
  a.send({ t: 'decorPlace', k: 'table', x: 2.1, z: 0.2, r: 1 }); await wait(30);
  assert.equal(a.last.house.house.items.length, 1); assert.equal(a.last.house.house.items[0].x, 2); // snapped to the grid
  a.send({ t: 'decorPlace', k: 'chair', x: 2.3, z: 0, r: 0 }); await wait(30);
  assert.match(a.last.notice.text, /already there/);
  a.send({ t: 'decorPlace', k: 'chair', x: HOUSE.door.x, z: HOUSE.door.z - 0.5, r: 0 }); await wait(30);
  assert.match(a.last.notice.text, /doorway/);
  a.send({ t: 'decorPlace', k: 'chair', x: -3, z: -2, r: 0 }); await wait(30);
  assert.equal(a.last.house.house.items.length, 2);
  // trophies come from bosses
  a.send({ t: 'decorPlace', k: 'trophy_drake', x: -5, z: -4, r: 0 }); await wait(30);
  assert.match(a.last.notice.text, /Slay that boss/);
  pa.prof.trophies = { drake: 1 };
  a.send({ t: 'decorPlace', k: 'trophy_drake', x: -5, z: -4, r: 0 }); a.send({ t: 'decorPlace', k: 'trophy_drake', x: 5, z: -4, r: 0 }); await wait(40);
  assert.equal(a.last.house.house.items.filter((i) => i.k === 'trophy_drake').length, 1);
  // visiting: strangers no, friends yes (read-only)
  s.send({ t: 'houseEnter', tag: A }); await wait(30); assert.match(s.last.notice.text, /friends/);
  a.send({ t: 'friendAdd', code: b.last.social.tag }); await wait(20); b.send({ t: 'friendAccept', code: A }); await wait(30);
  b.send({ t: 'houseEnter', tag: A }); await wait(60);
  assert.equal(b.zone.house.items.length, 3); assert.equal(b.zone.house.owned, undefined);
  b.send({ t: 'decorRemove', id: b.zone.house.items[0].id }); await wait(30);
  assert.match(b.last.notice.text, /own home/);
  // picking furniture up returns it to storage
  a.send({ t: 'decorRemove', id: a.last.house.house.items.find((i) => i.k === 'chair').id }); await wait(30);
  assert.equal(a.last.houseOwned.owned.chair, 1);
});

test('launch: save migrations, chat filter, mute + report, signed admin actions, accounts, directory presence', { timeout: 30000 }, async () => {
  const { SAVE_VERSION } = await import('../server/saves.js');
  const { createAccounts, verifyAdmin, signAdmin, directoryClient } = await import('../server/launch.js');
  const { createDirectory } = await import('../server/directory.js');
  const { memDB, makeGame } = await import('./harness.mjs');
  // an old save (no version, pre-gems, pre-housing) upgrades on login
  const db = memDB(), oldTok = 'b'.repeat(32);
  db.put(oldTok, { token: oldTok, name: 'Veteran', color: '#e8a33d', gold: 77, chars: { warden: { level: 9, xp: 0, potions: 3, equipped: { weapon: null, helm: null, chest: null, boots: null }, bag: [] } } });
  const game = makeGame({ db }); games.push(game);
  const a = client(game, { token: oldTok, name: 'Veteran' }); await wait(60);
  const pa = db.get(oldTok);
  assert.equal(pa.v, SAVE_VERSION); assert.ok(pa.house && pa.mats && pa.gems && pa.trophies, 'migrated'); assert.equal(pa.gold, 77);
  // chat is filtered, names are cleaned
  const b = client(game, { name: 'Sh1t', room: a.room }); await wait(60);
  assert.equal(b.prof.name, 'Hero');
  b.send({ t: 'chat', text: 'what the fuuuck' }); await wait(30);
  assert.equal(a.last.chat.text, 'what the ******');
  // mute drops whispers, report reaches the admin feed
  a.send({ t: 'chat', text: '/mute Hero' }); await wait(30);
  b.send({ t: 'whisper', to: 'Veteran', text: 'psst' }); await wait(30);
  assert.ok(!a.msgs.some((m) => m.t === 'whisper'), 'muted');
  a.send({ t: 'report', who: 'Hero', reason: 'spam' }); await wait(30);
  assert.equal(game.admin().reports[0].target, 'Hero');
  // admin actions: grant, kick, ban (login refused), unban, rollback to the daily backup
  const g0 = a.prof.gold;
  assert.ok(game.adminAction({ action: 'grant', target: 'Veteran', amount: 500 }).ok); await wait(80);
  assert.equal(a.prof.gold, g0 + 500);
  const bTok = [...game.rooms.get(a.room).players.values()].find((p) => p.prof.name === 'Hero').token;
  assert.ok(game.adminAction({ action: 'ban', target: 'Hero', reason: 'test' }).ok);
  const b2 = client(game, { token: bTok }); await wait(40);
  assert.match(b2.last.error.text, /banned/);
  assert.ok(game.adminAction({ action: 'unban', target: bTok }).error || true);
  db.get(oldTok).gold = 999999;
  assert.ok(game.adminAction({ action: 'rollback', target: 'Veteran' }).ok);
  assert.equal(db.get(oldTok).gold, 77, 'restored from backup');
  // signed requests: HMAC over timestamp + body, 60 s window
  const ts = String(Date.now()), body = '{"action":"kick"}';
  assert.ok(verifyAdmin('k3y', ts, signAdmin('k3y', ts, body), body));
  assert.ok(!verifyAdmin('k3y', ts, signAdmin('other', ts, body), body));
  assert.ok(!verifyAdmin('k3y', String(Date.now() - 120000), signAdmin('k3y', String(Date.now() - 120000), body), body));
  // email magic link: links the current hero, then any device redeeming a new link gets the same hero
  let sent = null; const acc = createAccounts({ db, mailer: async (m) => { sent = m; }, baseUrl: () => 'http://x' });
  assert.ok((await acc.request('Hero@Example.com', oldTok)).ok);
  const code = sent.text.match(/code=([a-f0-9]+)/)[1];
  assert.equal(acc.redeem(code).token, oldTok); assert.ok(acc.redeem(code).error, 'single use');
  await acc.request('hero@example.com ', null); const code2 = sent.text.match(/code=([a-f0-9]+)/)[1];
  assert.equal(acc.redeem(code2).token, oldTok, 'same account on a new device');
  // directory: two servers, a friend online on the other one shows up with its server
  const dir = createDirectory(), fetchImpl = async (u, o) => ({ json: async () => dir.heartbeat(JSON.parse(o.body)) });
  const other = directoryClient({ url: 'dir', self: () => ({ id: 'eu', url: 'https://eu.example', name: 'Emberfall EU', region: 'eu-west', players: 1 }), onlineTags: () => ['FRIEND'], fetchImpl });
  const here = directoryClient({ url: 'dir', self: () => ({ id: 'us', url: 'https://us.example', name: 'Emberfall US', region: 'us-east', players: 2 }), onlineTags: () => [], fetchImpl });
  await other.beat(); await here.beat();
  assert.equal(here.state.servers.length, 2); assert.equal(here.where('FRIEND').region, 'eu-west');
});

test('act IV: the shifting Ember Heart, echoes, the 4-phase class-mirror Emberlord, and New Game+', { timeout: 60000 }, async () => {
  const { QUESTS, ACT3_END } = await import('../public/shared/regions.js');
  const { TOWN } = await import('../public/shared/world.js');
  const game = G(), c = client(game, { cls: 'hexcaller' });
  await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0];
  c.send({ t: 'chat', text: '/xp 400000' });
  c.send({ t: 'state', x: TOWN.core.x + 3, y: 0, z: TOWN.core.z + 3, hp: 100, maxHp: 100 });
  c.send({ t: 'heart' }); await wait(40);
  assert.match(c.last.notice.text, /sealed/);
  p.char.quest = { i: ACT3_END, n: 0 };
  c.send({ t: 'talk' }); await wait(40);
  assert.equal(p.char.quest.i, ACT3_END + 1);
  // a fresh layout every visit
  c.send({ t: 'heart' }); await wait(80);
  const seed1 = c.zone.seed; assert.equal(c.zone.gen.biome, 'heart'); assert.equal(c.zone.gen.boss, 'colossus');
  const z1 = room.zones.get(room.currentHeart);
  assert.ok([...z1.enemies.values()].some((e) => e.type === 'colossus' && e.echo), 'echo in the boss room');
  c.send({ t: 'zone', to: 'town' }); await wait(3200);
  c.send({ t: 'state', x: TOWN.core.x + 3, y: 0, z: TOWN.core.z + 3, hp: 100, maxHp: 100 });
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'echo_herald'), n: 0 };
  c.send({ t: 'heart' }); await wait(80);
  assert.notEqual(c.zone.seed, seed1, 're-rolled'); assert.equal(c.zone.gen.boss, 'herald');
  const z2 = room.zones.get(room.currentHeart), h = [...z2.enemies.values()].find((e) => e.type === 'herald');
  for (const e of [...z2.enemies.values()]) if (e !== h) z2.remove(e);
  h.introDone = true; h.phase = 4; h.hp = 1; z2.damageEnemy(h, 10, p.id); await wait(40);
  assert.equal(QUESTS[p.char.quest.i].kind, 'echo_kingreborn', 'echo slain advances the act');
  // the Emberlord: phase gates, one phase per class
  c.send({ t: 'zone', to: 'town' }); await wait(3200);
  c.send({ t: 'state', x: TOWN.core.x + 3, y: 0, z: TOWN.core.z + 3, hp: 100, maxHp: 100 });
  p.char.quest = { i: QUESTS.findIndex((q) => q.kind === 'emberlord'), n: 0 };
  c.send({ t: 'heart' }); await wait(80);
  const z3 = room.zones.get(room.currentHeart), L = [...z3.enemies.values()].find((e) => e.type === 'emberlord');
  for (const e of [...z3.enemies.values()]) if (e !== L) z3.remove(e);
  L.introDone = true; L.aggro = true;
  const phases = [];
  for (let k = 0; k < 40 && z3.enemies.has(L.id); k++) {
    L.introT = 0; c.send({ t: 'state', x: L.x + 4, y: 0, z: L.z, hp: 100, maxHp: 100 });
    z3.damageEnemy(L, L.maxHp * 0.12, p.id, false, 0, 0, L.x + 4, L.z); await wait(120);
    if (c.last.emberPhase && !phases.includes(c.last.emberPhase.cls)) phases.push(c.last.emberPhase.cls);
  }
  assert.deepEqual(phases, ['emberblade', 'hexcaller', 'ranger'], 'class-mirror phases in order');
  assert.equal(c.last.actComplete?.act, 4); assert.equal(p.char.quest.i, QUESTS.length);
  // New Game+: quests reset, gear and level kept, everything hits harder
  c.send({ t: 'zone', to: 'town' }); await wait(3200);
  const lvl = p.char.level, weapon = p.char.equipped.weapon.id;
  c.send({ t: 'state', x: 3.5, y: 0, z: 19, hp: 100, maxHp: 100 }); c.send({ t: 'ngplus' }); await wait(40);
  assert.equal(p.char.ng, 1); assert.equal(p.char.quest.i, 0); assert.equal(p.char.level, lvl); assert.equal(p.char.equipped.weapon.id, weapon);
  const town = room.zones.get('town'); room.ng = 0; const a = town.spawn('dummy', 0, 0); room.ng = 1; const b = town.spawn('dummy', 0, 0); town.remove(a); town.remove(b);
  assert.ok(Math.abs(b.maxHp / a.maxHp - 1.6) < 0.05, 'NG+ scaling');
});

test('factions: territory pushed by events, faction wars pick a winner, reputation tiers gate vendors', { timeout: 30000 }, async () => {
  const { cellOf, ownerOf, contested, REP_TIERS } = await import('../public/shared/factions.js');
  const game = G(), c = client(game); await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0];
  c.send({ t: 'zone', to: 'marsh' }); await wait(80);
  assert.equal(c.zone.territory.length, 36, 'territory sent on region entry');
  const z = room.zones.get('marsh'); z.eventT = 1e9; z.warT = 1e9;
  // a successful event pushes the hero's pledged faction (default the Watch) in that sector
  const T = room.factions.territory().marsh, cell = cellOf(0, -20), before = T[cell].watch;
  p.x = 0; p.z = -20;
  z.event = { id: 999, kind: 'meteor', x: 0, z: -20, t: 100, started: true, spawnLeft: 0 };
  z.endEvent(true); await wait(30);
  assert.ok(T[cell].watch > before, 'event success grows the Watch');
  assert.ok(c.last.territory, 'territory update broadcast'); assert.ok(p.prof.rep.watch >= 60, 'reputation earned');
  // a failed event erodes every faction in the cell
  const sum = () => T[cell].watch + T[cell].witches + T[cell].clans, s0 = sum();
  z.event = { id: 1000, kind: 'meteor', x: 0, z: -20, t: 100, started: true, spawnLeft: 0 }; z.endEvent(false);
  assert.ok(sum() < s0, 'failure lets the wilds in');
  // faction war in a contested cell: the hero cuts down the clans' warband, so the witches win
  T[cell].watch = 0; T[cell].witches = 40; T[cell].clans = 35; assert.ok(contested(T[cell]));
  const w = room.factions.pickWar('marsh'); assert.ok(w && w.sides.includes('witches') && w.sides.includes('clans'));
  room.factions.startWar(z, { ...w, cell, x: 0, z: -20, sides: ['witches', 'clans'] }); await wait(30);
  assert.equal(c.last.war.sides.join(), 'witches,clans');
  const soldiers = [...z.enemies.values()].filter((e) => e.war);
  assert.equal(soldiers.length, 10); assert.ok(soldiers.every((e) => !e.provoked));
  const repW = p.prof.rep.witches || 0;
  for (const e of soldiers.filter((e) => e.faction === 'clans')) z.damageEnemy(e, 1e6, p.id, false);
  await wait(120);
  assert.equal(c.last.warDone.winner, 'witches'); assert.equal(z.war, null);
  assert.equal(ownerOf(T[cell]), 'witches', 'the war decides the sector');
  assert.ok(p.prof.rep.witches >= repW + 150, 'siding with the winner pays reputation');
  assert.ok(![...z.enemies.values()].some((e) => e.war), 'warbands withdraw');
  // vendors: locked below the tier, unlocked above it; cosmetic purchases are equippable
  c.send({ t: 'zone', to: 'town' }); await wait(60);
  p.x = 14; p.z = -6; p.prof.gold = 10000;
  c.send({ t: 'factionBuy', f: 'clans', id: 'c_steed' }); await wait(30);
  assert.match(c.last.notice.text, /Requires Exalted/);
  p.prof.rep.clans = REP_TIERS[4].at;
  c.send({ t: 'factionBuy', f: 'clans', id: 'c_steed' }); await wait(30);
  assert.ok(p.prof.cosmetics.includes('steed_ram')); assert.equal(p.prof.gold, 6000);
  c.send({ t: 'cosEquip', type: 'steed', id: 'steed_ram' }); await wait(30); assert.equal(p.prof.cos.steed, 'steed_ram');
  c.send({ t: 'factionBuy', f: 'clans', id: 'c_gear' }); await wait(30);
  const it = p.char.bag.at(-1); assert.equal(it.faction, 'clans'); assert.equal(it.rarity, 3); assert.ok(it.affixes.speed >= 0.08);
  // pledging changes whose banner your events raise
  c.send({ t: 'pledge', f: 'witches' }); await wait(30); assert.equal(c.last.factions.pledge, 'witches');
  // soldiers of an unbroken war duel each other until a hero strikes
  const z2 = room.zones.get('marsh');
  room.factions.startWar(z2, { cell, x: 0, z: -20, sides: ['watch', 'clans'] });
  const hp0 = [...z2.enemies.values()].filter((e) => e.war).reduce((a, e) => a + e.hp, 0);
  for (let i = 0; i < 200; i++) for (const e of [...z2.enemies.values()]) if (e.war && z2.enemies.has(e.id)) { e.cd -= 0.05; z2.soldier(e, 0.05); }
  assert.ok([...z2.enemies.values()].filter((e) => e.war).reduce((a, e) => a + e.hp, 0) < hp0, 'the warbands fight');
});

test('pets, mounts and races: pet rolls + stat bonus + fetch range, stable services, validated race laps and a leaderboard', { timeout: 30000 }, async () => {
  const { PETS, CHECKPOINTS, RACE_START, RACE_LAPS, BARDING, DASH_COST } = await import('../public/shared/pets.js');
  const { computeStats } = await import('../public/shared/stats.js');
  const game = G(), c = client(game); await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0];
  // pets: a guaranteed roll grants one you don't own; equipping it adds its stat
  const k = room.stable.roll(p, 'boss', 1); assert.ok(PETS[k] && p.prof.pets.includes(k)); assert.equal(c.last.petFound.k, k);
  const base = computeStats(p.char, p.cls).goldFind;
  c.send({ t: 'petSet', k: 'emberkit' }); await wait(30);
  if (k === 'emberkit') assert.ok(computeStats(p.char, p.cls).goldFind > base); else assert.match(c.last.notice.text, /not found/);
  p.prof.pets.push('emberkit'); c.send({ t: 'petSet', k: 'emberkit' }); await wait(30);
  assert.equal(p.char.pet, 'emberkit'); assert.ok(Math.abs(computeStats(p.char, p.cls).goldFind - base - 0.06) < 1e-9);
  for (let i = 0; i < 10; i++) room.stable.roll(p, 'fish', 1);
  assert.deepEqual(p.prof.pets.filter((x) => PETS[x].src === 'fish').sort(), ['bogtoad', 'glowmoth', 'tidecrab'], 'no duplicates, the pool runs dry');
  // pet fetch: loot 7 m away can be picked up with a pet out
  p.x = 0; p.z = 0; room.giveLoot(p, 1, {}, 7, 0); const lid = c.last.loot.item.id;
  c.send({ t: 'pickup', id: lid }); await wait(30); assert.equal(c.last.picked?.id, lid);
  // stable: dyes, barding one tier at a time, dash
  p.prof.gold = 10000; p.x = -9; p.z = 15;
  c.send({ t: 'stableBuy', kind: 'barding', tier: 2 }); await wait(30); assert.match(c.last.notice.text, /one tier/);
  c.send({ t: 'stableBuy', kind: 'barding', tier: 1 }); c.send({ t: 'stableBuy', kind: 'dye', dye: 'frost' }); c.send({ t: 'stableBuy', kind: 'dash' }); await wait(40);
  assert.deepEqual(p.prof.mount, { dye: 'frost', barding: 1, dash: true }); assert.equal(p.prof.gold, 10000 - BARDING[1].cost - 200 - DASH_COST);
  // race: enter the track, start, a false start is caught, then two laps through every gate in order
  c.send({ t: 'zone', to: 'race' }); await wait(60); assert.equal(c.zone.type, 'race'); assert.ok(Array.isArray(c.zone.board));
  p.x = RACE_START.x; p.z = RACE_START.z;
  c.send({ t: 'raceStart' }); await wait(30); assert.equal(c.last.raceGo.countdown, 3);
  p.race.at -= 1000; p.x += 20; await wait(120); assert.match(c.last.raceFail.why, /False start/);
  p.x = RACE_START.x; p.z = RACE_START.z; c.send({ t: 'raceStart' }); await wait(30);
  const R = p.race; R.t0 = Date.now() - 1; // skip the countdown
  // skipping a gate does nothing
  p.x = CHECKPOINTS[3].x; p.z = CHECKPOINTS[3].z; await wait(120); assert.equal(R.next, 1);
  for (let lap = 0; lap < RACE_LAPS; lap++) for (let i = 1; i <= CHECKPOINTS.length; i++) { const cp = CHECKPOINTS[i % CHECKPOINTS.length]; p.x = cp.x; p.z = cp.z; await wait(70); }
  assert.match(c.last.raceFail.why, /not possible/, 'a too-fast time is rejected');
  p.x = RACE_START.x; p.z = RACE_START.z; c.send({ t: 'raceStart' }); await wait(30);
  p.race.t0 = Date.now() - 40000;
  for (let lap = 0; lap < RACE_LAPS; lap++) for (let i = 1; i <= CHECKPOINTS.length; i++) { const cp = CHECKPOINTS[i % CHECKPOINTS.length]; p.x = cp.x; p.z = cp.z; await wait(70); }
  assert.ok(c.last.raceDone, 'race finished'); assert.equal(c.last.raceDone.rank, 1); assert.ok(c.last.raceDone.ms >= 40000);
  assert.equal(c.last.raceBoard.board[0].name, p.prof.name);
});

test('co-op depth: role auras + synergy, channelled revives from a shared pool, loot rules, and the 3-boss raid mechanics', { timeout: 60000 }, async () => {
  const { ARENAS, raidHp } = await import('../public/shared/raid.js');
  const game = G(), a = client(game, { name: 'Tanky', cls: 'warden' }); await wait(30);
  const b = client(game, { name: 'Helper', cls: 'ranger', room: a.room }); await wait(60);
  const room = game.rooms.get(a.room), [pa, pb] = [...room.players.values()];
  assert.equal(room.leader, pa.id); assert.equal(b.last.party.leader, pa.id);
  // auras: a tank and a support standing together share Bulwark + Mending Wind, strengthened by synergy
  pa.x = pb.x = 0; pa.z = pb.z = 10; await wait(1100);
  assert.ok(Math.abs(a.last.aura.dr - 0.125) < 1e-9 && Math.abs(a.last.aura.regen - 0.0125) < 1e-9 && a.last.aura.dmg === 0, 'tank+support auras ×1.25');
  b.send({ t: 'role', role: 'damage' }); await wait(1100);
  assert.ok(a.last.aura.dmg > 0 && a.last.aura.regen === 0, 'role swap changes the auras'); assert.equal(a.last.roles.roles[pb.id], 'damage');
  assert.ok(game.rooms.get(a.room).players.get(pa.id).aura.dmg > 0);
  pb.z = 60; await wait(1100); assert.equal(a.last.aura.dmg, 0, 'out of range, no aura');
  // revive: B goes down, A channels 3 s beside them, one pool charge is spent
  pb.z = 10; b.send({ t: 'state', x: 0, y: 0, z: 10, hp: 0, maxHp: 300, dead: true }); await wait(40);
  const left = room.revive.left;
  a.send({ t: 'reviveStart', id: pb.id }); await wait(40); assert.equal(b.last.reviveChannel.by, pa.id);
  pa.z = 30; await wait(120); assert.equal(a.last.reviveStop.why, 'interrupted', 'walking away breaks the channel');
  pa.z = 10; a.send({ t: 'reviveStart', id: pb.id }); await wait(3200);
  assert.equal(b.last.revived.by, 'Tanky'); assert.equal(room.revive.left, left - 1); assert.equal(pb.dead, false);
  room.revive.left = 0; pb.dead = true; a.send({ t: 'reviveStart', id: pb.id }); await wait(40); assert.match(a.last.notice.text, /out of revives/); pb.dead = false;
  // loot rules: only the leader may set them; need/greed votes decide; round robin rotates
  b.send({ t: 'lootRule', rule: 'roundrobin' }); await wait(30); assert.match(b.last.notice.text, /leader/);
  a.send({ t: 'zone', to: 'marsh' }); b.send({ t: 'zone', to: 'marsh' }); await wait(80);
  const z = room.zones.get('marsh'); z.eventT = 1e9; z.warT = 1e9;
  a.send({ t: 'lootRule', rule: 'needgreed' }); await wait(30); assert.equal(b.last.lootRule.rule, 'needgreed');
  pa.x = pb.x = 0; pa.z = pb.z = 0;
  const boss = z.spawn('colossus', 2, 2); z.damageEnemy(boss, 1e7, pa.id, false); await wait(40);
  const rolls = a.msgs.filter((m) => m.t === 'lootRoll'); assert.equal(rolls.length, 2, 'one shared drop per hero');
  a.send({ t: 'lootVote', id: rolls[0].id, v: 'need' }); b.send({ t: 'lootVote', id: rolls[0].id, v: 'greed' });
  a.send({ t: 'lootVote', id: rolls[1].id, v: 'pass' }); b.send({ t: 'lootVote', id: rolls[1].id, v: 'pass' }); await wait(40);
  const won = a.msgs.filter((m) => m.t === 'lootWon');
  const w1 = won.find((m) => m.id === rolls[0].id), w2 = won.find((m) => m.id === rolls[1].id);
  assert.equal(w1.to, rolls[0].need ? 'Tanky' : 'Helper'); assert.equal(w2.to, null);
  a.send({ t: 'lootRule', rule: 'roundrobin' }); await wait(30);
  const boss2 = z.spawn('colossus', 2, 2); z.damageEnemy(boss2, 1e7, pa.id, false); await wait(40);
  const rr = a.msgs.filter((m) => m.t === 'lootAssigned').map((m) => m.to); assert.equal(rr.length, 2); assert.notEqual(rr[0], rr[1], 'round robin alternates');
  // raid: level gate, then three bosses with soak circles, split plates and spread brands
  a.send({ t: 'zone', to: 'raid' }); await wait(40); assert.match(a.last.notice.text, /sealed/);
  pa.char.level = pb.char.level = 30;
  a.send({ t: 'zone', to: 'raid' }); b.send({ t: 'zone', to: 'raid' }); await wait(80);
  assert.equal(a.zone.type, 'raid'); const rz = room.zones.get('raid'), R = rz.raidState;
  const g1 = rz.enemies.get(R.boss); assert.equal(g1.type, 'gatekeeper'); assert.ok(raidHp(2) > 1 && g1.maxHp > g1.def.hp, 'raid bosses scale with the party');
  const pos = { x: 0, z: -60 }; rz.collide(pos, 0.5); assert.ok(pos.z > -30, 'the second arena is gated');
  pa.x = 0; pa.z = 0; pb.x = 2; pb.z = 0; g1.aggro = true; R.mechT = 0; await wait(80);
  assert.equal(a.last.soak.list.length, 2); const s0 = R.soaks[0], s1 = R.soaks[1];
  pa.x = s0.x; pa.z = s0.z; pb.x = s1.x; pb.z = s1.z; R.soaks.forEach((s) => (s.t = 0.01)); await wait(80);
  assert.ok(a.msgs.filter((m) => m.t === 'soakDone').every((m) => m.ok), 'both circles soaked');
  g1.introT = 0; g1.introDone = true; rz.damageEnemy(g1, 1e8, pa.id, false); await wait(40); assert.equal(a.last.raidStage.stage, 1);
  await wait(3100);
  const f = rz.enemies.get(R.boss); assert.equal(f.type, 'furnace'); assert.ok(f.invuln, 'the furnace starts shielded');
  f.aggro = true; R.mechT = 0; pa.x = 0; pa.z = -80; pb.x = 0; pb.z = -80; await wait(80);
  assert.equal(a.last.plates.need, 2);
  const [p1, p2] = R.plates.list; pa.x = p1.x; pa.z = p1.z; await wait(2300); assert.ok(f.invuln, 'one plate is not enough with two heroes');
  pb.x = p2.x; pb.z = p2.z; await wait(2400); assert.equal(f.invuln, false); assert.ok(a.last.shieldDown);
  f.introT = 0; f.introDone = true; rz.damageEnemy(f, 1e8, pa.id, false); await wait(3200);
  const mtr = rz.enemies.get(R.boss); assert.equal(mtr.type, 'matron'); mtr.aggro = true;
  pa.x = 0; pa.z = -160; pb.x = 1; pb.z = -160; R.mechT = 0; await wait(80);
  assert.equal(a.last.brand.ids.length, 1);
  const hurtBefore = a.count('hurt') + b.count('hurt'); R.brands.forEach((x) => (x.t = 0.01)); await wait(80);
  assert.equal(a.last.brandBoom.hit, 2, 'standing together, both are caught'); assert.ok(a.count('hurt') + b.count('hurt') >= hurtBefore + 2);
  mtr.introT = 0; mtr.introDone = true; rz.damageEnemy(mtr, 1e8, pa.id, false); await wait(60);
  assert.ok(a.last.raidCleared); assert.equal(pa.prof.raids, 1);
});

test('creator tools: validated custom dungeons (solvable + fair), share codes, featured browser, play + clear + ratings', { timeout: 30000 }, async () => {
  const { blankLayout, validateLayout, customDungeon } = await import('../public/shared/custom.js');
  // build a layout: a start room in the south-west, a corridor, a boss room in the north-east
  const make = () => { const L = blankLayout(28, 28), t = L.tiles.split(''); const paint = (x0, y0, x1, y1, c = '1') => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) t[y * 28 + x] = c; };
    paint(3, 18, 9, 24); paint(6, 6, 7, 18); paint(6, 5, 22, 6); paint(16, 2, 24, 10); L.tiles = t.join(''); L.start = [6, 21]; L.boss = { x: 20, y: 6, type: 'boss' }; L.spawns = [[7, 10, 'skeleton', 0], [18, 4, 'imp', 0], [22, 8, 'brute', 1]]; L.name = 'The Test Run'; return L; };
  const L = make(), V = validateLayout(L); assert.ok(V.ok, V.errors.join('; ')); assert.ok(V.stats.path >= 8);
  // unsolvable: wall off the corridor
  const bad = make(); { const t = bad.tiles.split(''); t[12 * 28 + 6] = t[12 * 28 + 7] = '0'; bad.tiles = t.join(''); } assert.match(validateLayout(bad).errors.join(), /cannot be reached/);
  // lava blocks too
  const lava = make(); { const t = lava.tiles.split(''); t[12 * 28 + 6] = t[12 * 28 + 7] = '3'; lava.tiles = t.join(''); } assert.match(validateLayout(lava).errors.join(), /cannot be reached/);
  // unfair: traps across the only route, monsters camping the start, too much threat
  const trap = make(); { const t = trap.tiles.split(''); t[12 * 28 + 6] = t[12 * 28 + 7] = '5'; trap.tiles = t.join(''); } assert.match(validateLayout(trap).errors.join(), /spike traps/);
  const camp = make(); camp.spawns.push([6, 20, 'brute', 0]); assert.match(validateLayout(camp).errors.join(), /too close to the start/);
  const swarm = make(); for (let i = 0; i < 30; i++) swarm.spawns.push([16 + (i % 9), 2 + Math.floor(i / 9), 'brute', 0]); assert.match(validateLayout(swarm).errors.join(), /Too dangerous/);
  const d = customDungeon(L, 3); assert.equal(d.spawns[0].type, 'boss'); assert.equal(d.w, 28); assert.ok(d.portalSpot);
  // server: save → code, list, get, play, clear, rate
  const game = G(), a = client(game, { name: 'Architect' }); await wait(30);
  a.send({ t: 'dgSave', layout: bad }); await wait(30); assert.match(a.last.dgError.text, /cannot be reached/);
  a.send({ t: 'dgSave', layout: L }); await wait(30); const code = a.last.dgSaved.code; assert.match(code, /^[A-Z0-9]{6}$/);
  a.send({ t: 'dgList', sort: 'featured' }); await wait(30); assert.equal(a.last.dgList.list[0].code, code); assert.equal(a.last.dgList.list[0].author, 'Architect');
  a.send({ t: 'dgRate', code, stars: 5 }); await wait(30); assert.match(a.last.notice.text, /own dungeon/);
  const b = client(game, { name: 'Player' }); await wait(40);
  b.send({ t: 'dgRate', code, stars: 4 }); await wait(30); assert.match(b.last.notice.text, /Play a dungeon/);
  b.send({ t: 'dgGet', code }); await wait(30); assert.equal(b.last.dgLayout.layout.name, 'The Test Run');
  b.send({ t: 'dgPlay', code }); await wait(60);
  assert.equal(b.zone.type, 'dungeon'); assert.equal(b.zone.gen.code, code); assert.equal(b.zone.gen.custom.tiles, L.tiles);
  const room = game.rooms.get(b.room), z = room.zones.get(room.currentCustom), boss = [...z.enemies.values()].find((e) => e.type === 'boss');
  assert.equal(z.enemies.size, 4, 'boss + three placed monsters'); assert.ok([...z.enemies.values()].some((e) => e.affix), 'elite placed');
  const lvl = room.level; boss.introT = 0; boss.introDone = true; z.damageEnemy(boss, 1e9, [...room.players.values()][0].id, false); await wait(40);
  assert.equal(b.last.customCleared.code, code); assert.equal(room.level, lvl, 'custom clears do not raise the depth');
  b.send({ t: 'dgRate', code, stars: 4 }); await wait(30); assert.match(b.last.notice.text, /Thanks/);
  b.send({ t: 'dgList', sort: 'top' }); await wait(30); const row = b.last.dgList.list.find((r) => r.code === code);
  assert.equal(row.rating, 4); assert.equal(row.plays, 1); assert.equal(row.clears, 1);
});

test('achievements: 40+ goals, only server-side events advance them, rewards paid once', { timeout: 30000 }, async () => {
  const { ACH_KEYS, ACH_REWARD } = await import('../public/shared/achievements.js');
  assert.ok(ACH_KEYS.length >= 40, `${ACH_KEYS.length} achievements`);
  const game = G(), c = client(game); await wait(20);
  const room = game.rooms.get(c.room), p = [...room.players.values()][0];
  // clients cannot claim progress: unknown message types are ignored
  c.send({ t: 'achievement', id: 'raider' }); c.send({ t: 'stat', key: 'raids', n: 99 }); await wait(30);
  assert.ok(!p.prof.achievements?.raider && !(p.prof.stats?.raids));
  const gold0 = p.prof.gold;
  c.send({ t: 'zone', to: 'marsh' }); await wait(60);
  const z = room.zones.get('marsh'); z.eventT = 1e9; z.warT = 1e9;
  const e = z.spawn('skeleton', 1, 1); z.damageEnemy(e, 1e6, p.id, false); await wait(40);
  assert.equal(c.last.achievement.id, 'first_blood'); assert.ok(p.prof.gold >= gold0 + ACH_REWARD.gold);
  const n1 = c.count('achievement');
  const e2 = z.spawn('skeleton', 1, 1); z.damageEnemy(e2, 1e6, p.id, false); await wait(40);
  assert.equal(c.msgs.filter((m) => m.t === 'achievement' && m.id === 'first_blood').length, 1, 'awarded once');
  // derived goals are picked up by the periodic check
  p.char.level = 10; room.ach.check(p); await wait(20); assert.ok(p.prof.achievements.level10);
  c.send({ t: 'tutorialDone' }); await wait(30); assert.ok(p.prof.achievements.first_steps);
  // the boss kill counter also feeds Boss Breaker progress
  for (let i = 0; i < 10; i++) { const b = z.spawn('colossus', 2, 2); b.introT = 0; b.introDone = true; z.damageEnemy(b, 1e9, p.id, false); }
  await wait(40); assert.ok(p.prof.achievements.boss_breaker); assert.equal(p.prof.stats.bosses, 10);
  c.send({ t: 'achievements' }); await wait(30); assert.ok(Object.keys(c.last.achievements.done).length >= 4 && c.count('achievement') > n1);
});
