'use strict';
/* Camp events: illustrated cards that fire from traits, history and the company's situation.
   Each choice can carry a skill check against one merc's stat. */

const hasT = (m, t) => m.traits.includes(t);
const pickM = f => { const c = alive().filter(f); return c.length ? U.pick(c) : null; };
const bestBy = stat => alive().slice().sort((a, b) => mstat(b, stat) - mstat(a, stat))[0];
const others = m => alive().filter(x => x !== m);
const STAT_LABEL = { resolve: 'Resolve', melee: 'Melee', ranged: 'Ranged', def: 'Defence' };
function chk(m, stat, mod) { return { m, stat, p: U.clamp(Math.round(mstat(m, stat) + (mod || 0)), 5, 95) }; }
function removeMerc(m, why) { recordLegend(m, why.replace(/^(was |left )/, s => s === 'was ' ? '' : 'Left ') + ` (day ${G.day})`); for (const t of G.towns) if (t.castellan === m.id) t.castellan = null; m.alive = false; m.left = true; G.roster = G.roster.filter(x => x !== m); addLog(`${m.name} ${why}.`, 'company'); }
function injure(m, name, days, mods) { m.injuries.push({ name, until: G.day + days, mods }); m.hp = Math.min(m.hp, mstat(m, 'mhp')); }

const EVENTS = [
  {
    id: 'skim', title: 'Light fingers', scene: 'night', w: 3,
    cond: () => { const m = pickM(m => hasT(m, 'greedy')); return m && G.crowns > 80 ? { m } : null; },
    text: c => `Long after the fire has burned low you catch ${c.m.name} with a hand in the company coin box. A fistful of crowns glints between their fingers. The rest of the camp is pretending to sleep.`,
    choices: [
      { label: 'Dock a month of their pay', ok: c => { changeMood(c.m, -15); G.crowns += 30; return `${c.m.name} hands back the coins with a scowl and works the month for nothing.`; } },
      { label: 'Say nothing. Everyone needs a little extra.', ok: c => { changeMood(c.m, 8); G.crowns -= 30; for (const o of others(c.m)) if (!hasT(o, 'greedy')) changeMood(o, -4); return `${c.m.name} pockets 30 crowns. The others noticed you noticed.`; } },
      { label: 'Shame them in front of the company', check: c => chk(bestBy('resolve'), 'resolve', 5),
        ok: c => { c.m.traits = c.m.traits.filter(t => t !== 'greedy'); if (!hasT(c.m, 'loyal')) c.m.traits.push('loyal'); addHistory(c.m, 'Caught with a hand in the coin box'); changeMood(c.m, -5); return `The words land. ${c.m.name} swears it will never happen again, and somehow you believe it. They are no longer Greedy, and have become Loyal.`; },
        fail: c => { changeMood(c.m, -30); return `It turns into a shouting match. ${c.m.name} storms off into the dark. You'd better keep them happy, or they will walk.`; } },
    ],
  },
  {
    id: 'ale', title: 'The cask runs dry', scene: 'night', w: 3,
    cond: () => { const m = pickM(m => hasT(m, 'drunkard')); return m ? { m } : null; },
    text: c => G.cargo.ale > 0 ? `${c.m.name} has found the ale you were hauling and is singing to it. Loudly. A good part of the load is already gone.` : `${c.m.name} has traded a spare cloak for a jug of something foul and is trying to share it with the whole camp.`,
    choices: [
      { label: 'Put them on latrine duty for a week', ok: c => { if (G.cargo.ale) G.cargo.ale = Math.floor(G.cargo.ale / 2); changeMood(c.m, -10); return `${c.m.name} sobers up digging trenches. Half the ale is gone anyway.`; } },
      { label: 'Oh, why not. Everyone drinks tonight.', ok: c => { if (G.cargo.ale) G.cargo.ale = Math.max(0, G.cargo.ale - 4); for (const m of alive()) changeMood(m, 8); G.hour = Math.min(23, G.hour + 3); return 'A loud, warm night. Spirits are high, heads will be sore.'; } },
      { label: 'Wrestle the jug away', check: c => chk(bestBy('melee'), 'melee', -10),
        ok: c => { changeMood(c.m, -3); return 'A short scuffle and the jug is yours. The camp cheers.'; },
        fail: c => { const w = bestBy('melee'); w.hp = Math.max(1, w.hp - 8); changeMood(c.m, 4); if (G.cargo.ale) G.cargo.ale = Math.floor(G.cargo.ale / 2); return `${w.name} takes an elbow to the face and the jug shatters. ${c.m.name} thinks it is the funniest thing they have ever seen.`; } },
    ],
  },
  {
    id: 'coward', title: 'Cold feet', scene: 'grey', w: 4,
    cond: () => { const recent = G.fallen.some(f => G.day - f.day <= 6); const m = pickM(m => hasT(m, 'cowardly') || (recent && m.mood < 45)); return m && (recent || m.mood < 40) ? { m } : null; },
    text: c => `${c.m.name} comes to you before dawn with their pack already on their back. "I've seen enough graves for one life," they say, not meeting your eyes. "I want out."`,
    choices: [
      { label: 'Let them go with their gear', ok: c => { removeMerc(c.m, 'left the company with your blessing'); for (const o of alive()) changeMood(o, -2); return `${c.m.name} nods once and walks away down the road.`; } },
      { label: 'Talk them round', check: c => chk(bestBy('resolve'), 'resolve', -5),
        ok: c => { changeMood(c.m, 25); if (U.chance(0.35)) { c.m.traits = c.m.traits.filter(t => t !== 'cowardly'); c.m.traits.push('hardened'); addHistory(c.m, 'Nearly quit, chose to stay'); return `You talk until the sun is up. Something in ${c.m.name} sets hard. They are Hardened now.`; } return `${c.m.name} drops the pack. "One more contract," they say.`; },
        fail: c => { removeMerc(c.m, 'deserted after a long argument'); return 'Nothing you say lands. They are gone before breakfast.'; } },
      { label: 'Offer them a raise (+50% wage)', ok: c => { c.m.wage = Math.round(c.m.wage * 1.5); changeMood(c.m, 30); return `${c.m.name} weighs the purse and stays. Their wage is now ${c.m.wage} a week.`; } },
    ],
  },
  {
    id: 'shrine', title: 'A wayside shrine', scene: 'dawn', w: 2,
    cond: () => { const m = pickM(m => hasT(m, 'pious')); return m ? { m } : null; },
    text: c => `The road passes a moss-grown shrine hung with ribbons and old teeth. ${c.m.name} has stopped walking and is staring at it.`,
    choices: [
      { label: 'Stop for the morning and pray', ok: c => { G.hour = Math.min(23, G.hour + 6); for (const m of alive()) changeMood(m, hasT(m, 'pious') ? 15 : 4); return 'Even the sceptics seem lighter afterwards.'; } },
      { label: 'Leave an offering (20 crowns) and march on', ok: c => { G.crowns = Math.max(0, G.crowns - 20); changeMood(c.m, 8); return `${c.m.name} touches the stone as they pass and smiles.`; } },
      { label: 'No time. Keep moving.', ok: c => { changeMood(c.m, -12); return `${c.m.name} mutters a prayer for your soul.`; } },
    ],
  },
  {
    id: 'traveller', title: 'Blood on the road', scene: 'grey', w: 3,
    cond: () => ({ m: U.pick(alive()) }),
    text: c => `A merchant lies by the roadside, beaten and robbed, a fat purse still hidden in his boot. He begs for water and something to eat. ${c.m.name} is looking at the boot.`,
    choices: [
      { label: 'Share food and take him to safety (-4 food)', ok: c => { G.food = Math.max(0, G.food - 4); const t = nearestTown(G.player); changeRep(t.owner, 4); for (const m of alive()) changeMood(m, hasT(m, 'pious') || hasT(m, 'loyal') ? 6 : 1); return `He swears to tell everyone in ${t.name} about the company that saved him.`; } },
      { label: 'Take the purse', ok: c => { const g = U.ri(30, 70); G.crowns += g; for (const m of alive()) changeMood(m, hasT(m, 'pious') ? -12 : (hasT(m, 'greedy') || hasT(m, 'bloodthirsty')) ? 6 : -2); return `${g} crowns richer. You don't look back.`; } },
      { label: 'Ask who did this', check: c => chk(bestBy('resolve'), 'resolve', -10),
        ok: c => { const camp = G.parties.find(p => p.kind === 'camp'); if (camp) { camp.revealed = true; return `He describes a camp ${regionName(camp)}. It is now marked on your map.`; } return 'He describes men who are long gone.'; },
        fail: c => 'He faints before he can say more. You leave him with water.' },
    ],
  },
  {
    id: 'dice', title: 'Loaded dice', scene: 'night', w: 3,
    cond: () => { if (alive().length < 3) return null; const a = U.pick(alive()); const b = U.pick(others(a)); return { m: a, b }; },
    text: c => `A dice game ends with ${c.m.name} flipping the blanket and accusing ${c.b.name} of cheating. Knives are not drawn yet.`,
    choices: [
      { label: 'Let them settle it with fists', ok: c => { const loser = U.chance(0.5) ? c.m : c.b, winner = loser === c.m ? c.b : c.m; loser.hp = Math.max(1, loser.hp - 12); changeMood(winner, 6); changeMood(loser, -8); return `${winner.name} wins. ${loser.name} nurses a split lip and a grudge.`; } },
      { label: 'Confiscate the dice', ok: c => { changeMood(c.m, -4); changeMood(c.b, -4); return 'Nobody is happy, which is how you know it was fair.'; } },
      { label: 'Make them share a drink and shake on it', check: c => chk(bestBy('resolve'), 'resolve', 0),
        ok: c => { addHistory(c.m, `Swore brotherhood with ${c.b.name}`); addHistory(c.b, `Swore brotherhood with ${c.m.name}`); changeMood(c.m, 10); changeMood(c.b, 10); return 'By midnight they are singing together. Bonds like that hold in a shield line.'; },
        fail: c => { c.m.hp = Math.max(1, c.m.hp - 8); c.b.hp = Math.max(1, c.b.hp - 8); return 'The drink makes it worse. Both are bruised by morning.'; } },
    ],
  },
  {
    id: 'game', title: 'Fresh tracks', scene: 'dawn', w: 3,
    cond: () => { const m = alive().filter(m => mstat(m, 'ranged') >= 52).sort((a, b) => mstat(b, 'ranged') - mstat(a, 'ranged'))[0]; return m && ['forest', 'plains', 'hills'].includes(terrainAt(G.player.x, G.player.y)) ? { m } : null; },
    text: c => `${c.m.name} kneels by the trail. "Stag. Big one. Passed not an hour ago." They are already stringing a bow.`,
    choices: [
      { label: 'Take the shot', check: c => chk(c.m, 'ranged', -5),
        ok: c => { const f = U.ri(7, 11); G.food += f; changeMood(c.m, 6); return `One arrow, clean through. +${f} days of food, and venison tonight.`; },
        fail: c => { G.hour = Math.min(23, G.hour + 2); return 'The stag bolts. Two hours lost crashing through the brush.'; } },
      { label: 'No time for hunting', ok: c => 'You march on.' },
    ],
  },
  {
    id: 'storm', title: 'The sky breaks', scene: 'storm', w: 2,
    cond: () => ({}),
    text: () => 'Black clouds roll in from the crags and the rain comes down like thrown gravel. The road turns to soup.',
    choices: [
      { label: 'Push on through it', ok: () => { for (const m of alive()) { changeMood(m, -6); m.hp = Math.max(1, m.hp - 4); } return 'Soaked, cold and miserable, but you keep your pace.'; } },
      { label: 'Make camp and wait it out', ok: () => { G.hour = Math.min(23, G.hour + 8); G.food = Math.max(0, G.food - Math.ceil(alive().length / 2)); return 'A wasted day of rain dripping off tent edges. At least everyone is dry.'; } },
    ],
  },
  {
    id: 'nightmare', title: 'Screams at night', scene: 'night', w: 3,
    cond: () => { const m = pickM(m => hasT(m, 'haunted') || (m.battles >= 3 && U.chance(0.3))); return m ? { m } : null; },
    text: c => `${c.m.name} wakes the camp screaming, drenched in sweat, swinging at shapes nobody else can see. ${c.m.history.length ? 'They mutter about ' + c.m.history[c.m.history.length - 1].toLowerCase() + '.' : ''}`,
    choices: [
      { label: 'Sit with them until dawn', check: c => chk(bestBy('resolve'), 'resolve', -5),
        ok: c => { c.m.traits = c.m.traits.filter(t => t !== 'haunted'); if (!hasT(c.m, 'hardened')) c.m.traits.push('hardened'); changeMood(c.m, 12); return `You talk about nothing until the sky goes grey. Something passes. ${c.m.name} is Hardened now.`; },
        fail: c => { changeMood(c.m, -8); return 'Nothing helps. Neither of you sleeps.'; } },
      { label: 'Give them something strong to drink', ok: c => { if (G.cargo.ale) G.cargo.ale--; else G.crowns = Math.max(0, G.crowns - 10); changeMood(c.m, 8); return 'They drink until they sleep. It is not a cure.'; } },
    ],
  },
  {
    id: 'deserter', title: 'An old uniform', scene: 'grey', w: 3,
    cond: () => { const m = pickM(m => m.bg === 'deserter'); const t = nearestTown(G.player); return m && t.owner === 'valcrest' && U.dist(t, G.player) < 220 ? { m, t } : null; },
    text: c => `A Valcrest sergeant on the road stops dead and stares at ${c.m.name}. "I know that face. Deserted at Harrow Ford. There's a bounty, sellsword."`,
    choices: [
      { label: 'Hand them over (+80 crowns)', ok: c => { G.crowns += 80; changeRep('valcrest', 10); removeMerc(c.m, 'was handed to House Valcrest for hanging'); for (const o of alive()) changeMood(o, -10); return 'The company watches them led away in chains. Nobody speaks to you for a day.'; } },
      { label: 'Bluff: wrong person', check: c => chk(bestBy('resolve'), 'resolve', -15),
        ok: c => { changeMood(c.m, 15); addHistory(c.m, 'Saved from the noose by the captain'); return `The sergeant squints, shrugs, and walks on. ${c.m.name} owes you their neck.`; },
        fail: c => { changeRep('valcrest', -12); return '"Liars, the lot of you." Valcrest will hear about this.'; } },
      { label: 'Pay him to forget (60 crowns)', ok: c => { G.crowns = Math.max(0, G.crowns - 60); changeMood(c.m, 10); return 'Coin changes hands. Memory is a cheap thing.'; } },
    ],
  },
  {
    id: 'peddler', title: 'A peddler of rumours', scene: 'dawn', w: 3,
    cond: () => ({}),
    text: () => 'A bent old peddler falls in beside the column. "Prices, sellsword. Where things are dear and where they are cheap. Fifteen crowns, and I\'ll tell you true."',
    choices: [
      { label: 'Pay 15 crowns', ok: () => { G.crowns = Math.max(0, G.crowns - 15); let best = null; for (const g of GOOD_KEYS) { const ts = G.towns.slice().sort((a, b) => priceOf(a, g) - priceOf(b, g)); const lo = ts[0], hi = ts[ts.length - 1]; const spread = priceOf(hi, g) - priceOf(lo, g); if (!best || spread > best.s) best = { g, lo, hi, s: spread }; } const msg = `${GOODS[best.g].name} is ${priceOf(best.lo, best.g)} a load in ${best.lo.name}, and fetches ${sellPriceOf(best.hi, best.g)} in ${best.hi.name}.`; addLog('Peddler\'s tip: ' + msg, 'trade'); return `"${msg}" He taps his nose and wanders off.`; } },
      { label: 'Send him on his way', ok: () => 'He curses your ancestors, colourfully.' },
    ],
  },
  {
    id: 'hungry', title: 'Thin rations', scene: 'grey', w: 6,
    cond: () => G.food < alive().length * 2 ? {} : null,
    text: () => `The food sacks are nearly empty: ${G.food} rations for ${alive().length} mouths. The company has noticed.`,
    choices: [
      { label: 'Half rations until the next town', ok: () => { for (const m of alive()) changeMood(m, -8); G.food += Math.ceil(alive().length); return 'Belts tighten. So do tempers.'; } },
      { label: 'Send the best shot foraging', check: () => chk(bestBy('ranged'), 'ranged', -5),
        ok: () => { G.food += U.ri(6, 9); return 'Rabbits, roots and a confused goose. It will do.'; },
        fail: () => { G.hour = Math.min(23, G.hour + 3); return 'Hours wasted, nothing caught.'; } },
    ],
  },
  {
    id: 'grumble', title: 'Grumbling at the fire', scene: 'night', w: 5,
    cond: () => U.sum(alive(), m => m.mood) / alive().length < 40 ? {} : null,
    text: () => 'Conversation stops whenever you walk past. Someone has carved a very unflattering likeness of you into the wagon.',
    choices: [
      { label: () => `Pay a bonus (${alive().length * 12} crowns)`, ok: () => { G.crowns = Math.max(0, G.crowns - alive().length * 12); for (const m of alive()) changeMood(m, 12); return 'Coin talks. The carving is quietly sanded off.'; } },
      { label: 'Give a speech about glory and loot', check: () => chk(bestBy('resolve'), 'resolve', -10),
        ok: () => { for (const m of alive()) changeMood(m, 10); return 'By the end even the cynics are banging their cups.'; },
        fail: () => { for (const m of alive()) changeMood(m, -5); return 'Somebody laughs. Then everybody does.'; } },
    ],
  },
  {
    id: 'rivalnote', title: 'A knife in the wagon', scene: 'night', w: 4,
    cond: () => { const r = G.rivals.find(r => r.alive && r.met); return r ? { r } : null; },
    text: c => `In the morning there is a dagger driven into the side of the wagon, pinning a note: "I remember every one of your faces. — ${c.r.name}"`,
    choices: [
      { label: 'Pin it up: let them come', ok: c => { for (const m of alive()) changeMood(m, hasT(m, 'brave') || hasT(m, 'bloodthirsty') ? 8 : hasT(m, 'cowardly') ? -10 : 0); return 'The brave grin. The cowards double the watch.'; } },
      { label: 'Burn it and say nothing', ok: c => 'Ash on the wind. But you remember the name.' },
    ],
  },
  {
    id: 'story', title: 'Tales by the fire', scene: 'night', w: 3,
    cond: () => { const v = pickM(m => m.battles >= 3); const g = v && pickM(m => m !== v && m.level <= 2); return v && g ? { m: v, b: g } : null; },
    text: c => `${c.m.name} is telling ${c.b.name} how a shield line really holds, using sticks and a turnip. It is actually quite good advice.`,
    choices: [
      { label: 'Let them talk late', ok: c => { const ups = gainXp(c.b, 45); changeMood(c.m, 4); changeMood(c.b, 4); return `${c.b.name} gains 45 experience${ups ? ' and levels up' : ''}.`; } },
      { label: 'Lights out: early march', ok: c => 'The turnip is eaten. The lesson is not finished.' },
    ],
  },
  {
    id: 'prisoner', title: 'A captured brigand', scene: 'grey', w: 4,
    cond: () => { const recent = G.lastWin && G.day - G.lastWin <= 2; const m = pickM(m => hasT(m, 'bloodthirsty')) || U.pick(alive()); return recent ? { m } : null; },
    text: c => `One of the brigands from the last fight survived, tied to the wagon wheel. ${c.m.name} is sharpening a blade and looking hopeful.`,
    choices: [
      { label: 'Let them do it', ok: c => { for (const m of alive()) changeMood(m, hasT(m, 'bloodthirsty') ? 10 : hasT(m, 'pious') ? -12 : -2); return 'It is quick. Nobody talks much afterwards.'; } },
      { label: 'Question him', check: c => chk(bestBy('resolve'), 'resolve', 0),
        ok: c => { const camp = G.parties.find(p => p.kind === 'camp'); if (camp) camp.revealed = true; G.crowns += 25; return camp ? `He gives up a stash of 25 crowns and the location of a camp ${regionName(camp)}. It is marked on your map.` : 'He gives up a stash of 25 crowns.'; },
        fail: c => 'He spits and says nothing useful.' },
      { label: 'Cut him loose', ok: c => { for (const m of alive()) changeMood(m, hasT(m, 'pious') ? 8 : hasT(m, 'bloodthirsty') ? -8 : 0); return 'He runs without looking back. Maybe he will remember the mercy.'; } },
    ],
  },
  {
    id: 'purse', title: 'Fortune smiles', scene: 'dawn', w: 2,
    cond: () => { const m = pickM(m => hasT(m, 'lucky')); return m ? { m } : null; },
    text: c => `${c.m.name} trips on a root, swears, and comes up holding a mud-caked purse. Of course they do.`,
    choices: [{ label: 'Into the coin box', ok: c => { const g = U.ri(25, 60); G.crowns += g; changeMood(c.m, 5); return `+${g} crowns.`; } }],
  },
  {
    id: 'fever', title: 'Marsh fever', scene: 'storm', w: 2,
    cond: () => terrainAt(G.player.x, G.player.y) === 'swamp' || U.chance(0.25) ? { m: U.pick(alive()) } : null,
    text: c => `${c.m.name} is shivering and grey-faced by morning. Bad water, or bad luck.`,
    choices: [
      { label: 'Buy herbs from a passing herbalist (25 crowns)', ok: c => { G.crowns = Math.max(0, G.crowns - 25); return 'The tea tastes like a boot, but the fever breaks by evening.'; } },
      { label: 'They will sweat it out', ok: c => { injure(c.m, 'Fever', 4, { melee: -8, ranged: -8, resolve: -5 }); return `${c.m.name} has a fever for 4 days.`; } },
    ],
  },
  /* ----- bonds between mercs ----- */
  {
    id: 'friends_share', title: 'Shared rations', scene: 'night', w: 3,
    cond: () => { const a = pickM(m => friendsOf(m).length); return a ? { m: a, b: U.pick(friendsOf(a)) } : null; },
    text: c => `${c.m.name} and ${c.b.name} sit apart from the fire, splitting a stolen honeycake and laughing about something only they find funny.`,
    choices: [
      { label: 'Leave them be', ok: c => { changeMood(c.m, 6); changeMood(c.b, 6); return 'Some things hold a company together better than coin.'; } },
      { label: 'Pair them on watch from now on', ok: c => { bond(c.m, c.b, 15); return 'They grumble, but they are glad of it. Their bond deepens.'; } },
    ],
  },
  {
    id: 'rivals_clash', title: 'Bad blood', scene: 'grey', w: 4,
    cond: () => { const a = pickM(m => rivalsOf(m).length); return a ? { m: a, b: U.pick(rivalsOf(a)) } : null; },
    text: c => `${c.m.name} and ${c.b.name} have been sniping at each other for days. This morning ${c.m.name.split(' ')[0]} "accidentally" kicked ${c.b.name.split(' ')[0]}'s bowl into the fire.`,
    choices: [
      { label: 'Make them fight it out in a circle', ok: c => { const l = U.chance(0.5) ? c.m : c.b; l.hp = Math.max(1, l.hp - 14); bond(c.m, c.b, 25); return `${l.name} loses, badly. Strangely, the air clears afterwards.`; } },
      { label: 'Split them into different watches', ok: c => { bond(c.m, c.b, 5); changeMood(c.m, -3); changeMood(c.b, -3); return 'It doesn\'t fix anything, but nobody bleeds.'; } },
      { label: 'Talk sense into them', check: c => chk(bestBy('resolve'), 'resolve', -10),
        ok: c => { bond(c.m, c.b, 40); return 'Hours of shouting, then a handshake. Not friends, but no longer enemies.'; },
        fail: c => { bond(c.m, c.b, -15); changeMood(c.m, -6); changeMood(c.b, -6); return 'Both now hate you a little too.'; } },
    ],
  },
  {
    id: 'saved_life', title: 'A debt of blood', scene: 'dawn', w: 3,
    cond: () => { if (!G.lastWin || G.day - G.lastWin > 2 || alive().length < 2) return null; const a = U.pick(alive()); return { m: a, b: U.pick(others(a)) }; },
    text: c => `${c.b.name} won't stop telling everyone how ${c.m.name} pulled them out from under a brigand's axe in the last fight.`,
    choices: [{ label: 'Raise a cup to them', ok: c => { bond(c.m, c.b, 30); addHistory(c.b, `Saved by ${c.m.name}`); changeMood(c.m, 8); return `${c.m.name} goes red. The two are inseparable now.`; } }],
  },
  /* ----- chains that pay off later ----- */
  {
    id: 'map_seller', title: 'A map of buried coin', scene: 'night', w: 2,
    cond: () => !G.treasureDay && G.crowns >= 40 ? {} : null,
    text: () => 'A one-eyed drifter offers a stained map: "Brigand loot, buried before the hangman got them. Forty crowns, and it\'s yours."',
    choices: [
      { label: 'Pay 40 crowns', ok: () => { G.crowns -= 40; G.treasureDay = G.day + U.ri(3, 6); return 'The map is mostly squiggles. You\'ll need a few days to make sense of it.'; } },
      { label: 'Laugh him off', ok: () => 'He shrugs and limps away.' },
    ],
  },
  {
    id: 'map_payoff', title: 'X marks the spot', scene: 'dawn', w: 50,
    cond: () => G.treasureDay && G.day >= G.treasureDay ? { m: bestBy('resolve') } : null,
    text: c => `${c.m.name} has finally worked out the drifter's map. The spot is close: an old oak with an iron nail driven into it.`,
    choices: [{ label: 'Dig', ok: () => { G.treasureDay = null; if (U.chance(0.6)) { const g = U.ri(120, 260); G.crowns += g; return `A rotten chest full of coin: ${g} crowns!`; } G.food = Math.max(0, G.food - 2); return 'Nothing but roots and a very old boot. The drifter is long gone.'; } }],
  },
  {
    id: 'sick_villager', title: 'Plague cart', scene: 'grey', w: 2,
    cond: () => !G.plagueDay ? { m: U.pick(alive()) } : null,
    text: c => `A cart of feverish villagers blocks the road. ${c.m.name} wants to help carry them to the next town.`,
    choices: [
      { label: 'Help them (a day lost)', ok: c => { G.hour = Math.min(23, G.hour + 8); const t = nearestTown(G.player); changeRep(t.owner, 6); G.plagueDay = G.day + U.ri(3, 5); G.plagueM = c.m.id; return `${t.name} will remember this. You hope nobody caught anything.`; } },
      { label: 'Go around', ok: () => 'You give them a wide berth.' },
    ],
  },
  {
    id: 'plague_payoff', title: 'The fever spreads', scene: 'storm', w: 50,
    cond: () => { if (!G.plagueDay || G.day < G.plagueDay) return null; const m = mercById(G.plagueM) || U.pick(alive()); return m ? { m } : null; },
    text: c => `${c.m.name} wakes up burning with the same fever as the villagers.`,
    choices: [{ label: 'Nurse them', check: c => chk(c.m, 'resolve', 0), ok: c => { G.plagueDay = null; return `${c.m.name} sweats it out in a day. Tough as old boots.`; }, fail: c => { G.plagueDay = null; injure(c.m, 'Fever', 6, { melee: -10, ranged: -10, mhp: -10 }); return `${c.m.name} is laid low for 6 days.`; } }],
  },
  /* ----- rivals and the world ----- */
  {
    id: 'rival_lieutenant', title: 'A turncoat', scene: 'night', w: 3,
    cond: () => { const r = G.rivals.find(r => r.alive && r.met && r.level >= 2 && r.partyId); return r ? { r } : null; },
    text: c => `A scarred brigand creeps up to your fire with empty hands. "I rode with ${c.r.name}. I've had enough of them. I can tell you where they sleep."`,
    choices: [
      { label: 'Pay him 30 crowns', ok: c => { G.crowns = Math.max(0, G.crowns - 30); const p = partyById(c.r.partyId); if (p) { p.revealed = true; return `He points to a spot ${regionName(p)}. ${c.r.name}'s band is marked on your map.`; } return 'His information is stale.'; } },
      { label: 'Hang him as a brigand', ok: () => { for (const m of alive()) changeMood(m, m.traits.includes('bloodthirsty') ? 6 : 0); return 'Justice, of a sort.'; } },
    ],
  },
  {
    id: 'bard', title: 'A song about you', scene: 'night', w: 3,
    cond: () => (G.renown || 0) >= 60 ? {} : null,
    text: () => `In a roadside tavern a bard is singing about ${G.company}. The lyrics are wildly inaccurate and very flattering.`,
    choices: [
      { label: 'Tip the bard (20 crowns)', ok: () => { G.crowns = Math.max(0, G.crowns - 20); gainRenown(15, 'a song'); for (const m of alive()) changeMood(m, 6); return 'The song spreads. Your fame grows.'; } },
      { label: 'Correct the lyrics', ok: () => { for (const m of alive()) changeMood(m, 2); return 'The bard ignores you completely.'; } },
    ],
  },
  {
    id: 'refugees', title: 'Refugees on the road', scene: 'grey', w: 3,
    cond: () => { const t = G.towns.find(t => t.siege || t.raidedUntil > G.day); return t ? { t } : null; },
    text: c => `A column of families trudges past with everything they own on their backs. They fled ${c.t.name}. A boy asks if you are going to fight the people who did it.`,
    choices: [
      { label: 'Share some food (-5)', ok: c => { G.food = Math.max(0, G.food - 5); changeRep(c.t.owner, 5); for (const m of alive()) changeMood(m, m.traits.includes('pious') ? 8 : 2); return 'Small kindnesses, remembered.'; } },
      { label: 'Hire any who can fight', ok: () => { if (alive().length >= rosterCap()) return 'You have no room for more mouths.'; const m = makeMerc('farmhand'); m.wage = 6; m.joined = G.day; addHistory(m, 'A refugee who took up a spear'); G.roster.push(m); return `${m.name} steps forward, gripping a pitchfork. They join for 6 crowns a week.`; } },
    ],
  },
];

const Events = {
  maybeFire() {
    if (G.day < G.nextEventDay || !alive().length) return false;
    G.nextEventDay = G.day + U.ri(2, 4);
    G.recentEvents = G.recentEvents || [];
    const cands = [];
    for (const e of EVENTS) {
      if (G.recentEvents.includes(e.id)) continue;
      const c = e.cond(); if (c) cands.push({ e, c });
    }
    const pick = U.wpick(cands, x => x.e.w);
    if (!pick) return false;
    G.recentEvents.push(pick.e.id); if (G.recentEvents.length > 5) G.recentEvents.shift();
    UI.showEvent(pick.e, pick.c);
    return true;
  },
  resolveChoice(e, c, ch) {
    if (ch.check) {
      const k = ch.check(c);
      const roll = U.ri(1, 100);
      const ok = roll <= k.p;
      return { ok, text: (ok ? ch.ok(c) : ch.fail(c)), check: k };
    }
    return { ok: true, text: ch.ok(c) };
  },
};
