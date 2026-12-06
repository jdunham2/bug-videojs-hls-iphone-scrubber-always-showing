'use strict';
/* Phase 8 world events: rare, large happenings that ripple through the factions, each with a
   choice for the company. A comet, a royal wedding, a dragon, and a peasant revolt that spreads
   along the roads. One at a time, a few per campaign. */

const WORLD_EVENTS = {
  comet: {
    name: 'The red comet', days: 14,
    start(E) { addLog('A red comet hangs over the Marches. Priests shout of the end of days; the Pale Flame preaches harder than ever.', 'world', true); if (G.fmech) for (const t of G.towns) if (t.owner !== 'paleflame' && t.kind !== 'keep') G.fmech.paleflame.faith[t.id] = Math.min(100, (G.fmech.paleflame.faith[t.id] || 0) + 10); },
    card: E => ({ title: 'The red comet', scene: 'night', text: () => 'A comet with a blood-red tail crawls across the night sky. The company stares at it in silence. Someone has to say what it means.',
      choices: [
        { label: 'Proclaim it a sign of our victory', check: () => chk(bestBy('resolve'), 'resolve', 0), ok: () => { for (const m of alive()) changeMood(m, 10); gainRenown(10, 'a stirring speech under the comet'); return 'The company cheers. Word spreads that the comet marches with you.'; }, fail: () => { for (const m of alive()) changeMood(m, -4); return 'Nobody believes you. The cowards mutter about omens.'; } },
        { label: 'Sell "comet-stone" charms to the frightened (+200 crowns)', ok: () => { G.crowns += 200; addDeed(G.player, 0, 6); return 'Gravel in little bags sells like bread. Some will remember who sold it.'; } },
        { label: 'It is a rock in the sky', ok: () => 'The company goes back to sleep.' },
      ] }),
    tick() {},
  },
  wedding: {
    name: 'A royal wedding', days: 12,
    pick() { const live = MAJOR.filter(f => !G.factions[f].dead && G.towns.some(t => t.owner === f)); for (let i = 0; i < 20; i++) { const a = U.pick(live), b = U.pick(live); if (a !== b && diplo(a, b) !== 'war') return { a, b }; } return null; },
    start(E) { setDiplo(E.a, E.b, 'alliance'); addLog(`${leaderOf(E.a).name} of ${FACTIONS[E.a].name} weds into ${FACTIONS[E.b].name}. The two houses are bound in alliance, and every lord in the Marches is invited.`, 'war', true); },
    card: E => ({ title: 'A royal wedding', scene: 'dawn', text: () => `A herald finds the company: ${G.company} is invited to the wedding uniting ${FACTIONS[E.a].name} and ${FACTIONS[E.b].name}. There will be a tourney.`,
      choices: [
        { label: 'Send a fine gift (200 crowns)', ok: () => { if (G.crowns < 200) return 'You cannot afford a gift worth sending.'; G.crowns -= 200; changeRep(E.a, 12); changeRep(E.b, 12); return 'The gift is admired. Both houses think better of you.'; } },
        { label: 'Ride in the tourney', check: () => chk(bestBy('melee'), 'melee', -10), ok: () => { const m = bestBy('melee'); G.crowns += 300; gainRenown(20, 'winning a wedding tourney'); addHistory(m, 'Won the wedding tourney'); changeMood(m, 15); changeRep(E.a, 5); changeRep(E.b, 5); return `${m.name} unhorses three knights and takes the purse: +300 crowns.`; }, fail: () => { const m = bestBy('melee'); m.hp = Math.max(1, m.hp - 25); changeMood(m, -8); return `${m.name} is knocked flat in the first pass. The crowd laughs.`; } },
        { label: 'Ignore the invitation', ok: () => { changeRep(E.a, -5); changeRep(E.b, -5); return 'Both houses note the empty seat.'; } },
      ] }),
    tick() {},
  },
  dragon: {
    name: 'The Ashwyrm', days: 45,
    start(E) {
      let pt = null; for (let i = 0; i < 400 && !pt; i++) { const x = U.ri(80, 1780), y = U.ri(60, 740); if (terrainAt(x, y) === 'mountain' && !isSea(x, y)) pt = { x, y }; }
      pt = pt || randomLand(120);
      const p = addParty({ kind: 'dragon', faction: 'beasts', x: pt.x, y: pt.y, strength: 16, home: null, name: 'The Ashwyrm', revealed: true });
      E.partyId = p.id; E.lair = pt;
      addLog(`A dragon has been seen over the mountains ${regionName(pt)}: the Ashwyrm, black as soot, breathing fire. Every town offers a fortune for its head.`, 'world', true);
    },
    card: E => ({ title: 'The Ashwyrm', scene: 'storm', text: () => `Shepherds come running down from the hills ${regionName(E.lair)}. A dragon. A real one, wings like sails, burning the flocks. Every town in the Marches will pay a fortune for its head.`,
      choices: [
        { label: 'We hunt it', ok: () => { const p = partyById(E.partyId); if (p) { p.marked = true; G.player.goal = { type: 'party', id: p.id }; G.player.tx = p.x; G.player.ty = p.y; } for (const m of alive()) changeMood(m, m.traits.includes('brave') ? 10 : m.traits.includes('cowardly') ? -10 : 0); return 'The company rides for the mountains. The brave grin; the cowards pray.'; } },
        { label: 'Let the lords deal with it', ok: () => 'Somebody else can be eaten.' },
      ] }),
    tick(E) {
      const p = partyById(E.partyId);
      if (!p) { if (!E.slain) { E.slain = true; addLog('The Ashwyrm is dead. Its bones will be pilgrims\' relics for a hundred years.', 'world', true); } E.until = G.day; return; }
      if (U.chance(0.12)) {
        const t = G.towns.filter(o => o.kind !== 'keep' && U.dist(o, p) < 300 && o.raidedUntil <= G.day).sort((a, b) => U.dist(a, p) - U.dist(b, p))[0];
        if (t) { t.raidedUntil = G.day + 6; t.prosperity = Math.max(5, t.prosperity - 18); t.garrison = Math.max(1, t.garrison - 3); p.x = t.x + 30; p.y = t.y - 20; addLog(`The Ashwyrm fell on ${t.name} in the night. Half the town burned.`, 'world', true); }
      }
    },
    end(E) { const p = partyById(E.partyId); if (p) { removeParty(p); addLog('The Ashwyrm flies east over the sea and is not seen again.', 'world', true); } },
  },
  revolt: {
    name: 'The peasant revolt', days: 30,
    pick() { const t = G.towns.filter(o => o.kind !== 'keep' && o.kind !== 'fort' && (o.loyalty ?? 60) < 55).sort((a, b) => (a.loyalty ?? 60) - (b.loyalty ?? 60))[0] || U.pick(G.towns.filter(o => o.kind === 'farm')); return t ? { origin: t.id } : null; },
    start(E) { const t = townById(E.origin); t.revolt = 14; E.towns = [t.id]; addLog(`The peasants of ${t.name} have risen! Pitchforks and torches; the ${FACTIONS[t.owner].short} garrison is besieged in its own keep. The unrest may spread.`, 'war', true); },
    card: E => { const t = townById(E.origin); return { title: 'The peasant revolt', scene: 'grey', text: () => `In ${t.name}, the people have had enough. A rebel leader, a blacksmith with a burned face, sends word: will ${G.company} stand with the common folk, or with their lords?`,
      choices: [
        { label: 'Stand with the peasants', ok: () => { if (MAJOR.includes(t.owner)) changeRep(t.owner, -15); addDeed(t, 15, 0); for (const n of notablesOf(t)) if (n.trait === 'kind') changeOpinion(n, 20); for (const m of alive()) if (['farmhand', 'thief'].includes(m.bg)) changeMood(m, 10); return `The rebels cheer your name. ${t.owner === 'player' ? 'Your own lords grumble.' : FACTIONS[t.owner].short + ' will not forget.'}`; } },
        { label: 'Help the lords crush it (+150 crowns)', ok: () => { G.crowns += 150; if (MAJOR.includes(t.owner)) changeRep(t.owner, 10); addDeed(t, 0, 12); t.revolt = 0; E.towns = E.towns.filter(id => id !== t.id); return `The revolt in ${t.name} ends in a square full of gallows. The lords pay well. The people remember.`; } },
        { label: 'Stay out of it', ok: () => 'Not your fight.' },
      ] }; },
    tick(E) {
      for (const t of G.towns) {
        if (!t.revolt) continue;
        t.revolt--; t.garrison = Math.max(0, t.garrison - 1); t.prosperity = Math.max(5, t.prosperity - 0.8);
        if (t.garrison <= 0) {
          const old = t.owner, to = MAJOR.includes(t.founder) && t.founder !== old && !G.factions[t.founder].dead ? t.founder : MAJOR.filter(f => f !== old && !G.factions[f].dead).sort((a, b) => U.dist(G.towns.find(o => o.owner === a) || t, t) - U.dist(G.towns.find(o => o.owner === b) || t, t))[0];
          if (to) { t.owner = to; t.garrison = 4; t.loyalty = 65; t.revolt = 0; t.castellan = null; addLog(`The rebels of ${t.name} throw open the gates to ${FACTIONS[to].name}. ${FACTIONS[old] ? FACTIONS[old].short : 'Its lords'} lose the town.`, 'war', true); }
        }
        if (t.revolt <= 0 && t.owner !== undefined) { if (E.towns.includes(t.id)) addLog(`The revolt in ${t.name} burns itself out.`, 'war'); t.revolt = 0; }
      }
      // talk travels the roads
      for (const [a, b] of roadPairs()) for (const [s, d] of [[a, b], [b, a]]) { const S = G.towns[s], D = G.towns[d]; if (S.revolt > 3 && !D.revolt && D.kind !== 'keep' && D.kind !== 'fort' && (D.loyalty ?? 60) < 50 && U.chance(0.12)) { D.revolt = 10; E.towns.push(D.id); addLog(`The revolt spreads to ${D.name}!`, 'war', true); } }
      if (!G.towns.some(t => t.revolt)) E.until = G.day;
    },
  },
};
function worldEventsDaily() {
  const E = G.wevent;
  if (E && E.active) {
    const D = WORLD_EVENTS[E.key];
    D.tick(E);
    if (G.day >= E.until) { E.active = false; if (D.end) D.end(E); G.weventNext = G.day + U.ri(35, 55); G.weventsDone = (G.weventsDone || []).concat(E.key); }
    return;
  }
  if (G.day < 30 || G.day < (G.weventNext || 0) || (G.crisis && G.crisis.active) || !U.chance(0.03)) return;
  const done = G.weventsDone || [];
  const keys = Object.keys(WORLD_EVENTS).filter(k => !done.includes(k) || done.length >= Object.keys(WORLD_EVENTS).length);
  startWorldEvent(U.pick(keys));
}
function startWorldEvent(key) {
  const D = WORLD_EVENTS[key];
  const E = Object.assign({ key, active: true, since: G.day, until: G.day + D.days }, D.pick ? D.pick() : {});
  if (D.pick && E.a === undefined && E.origin === undefined) return null;
  G.wevent = E; D.start(E);
  if (!G.alert) G.alert = { type: 'wevent' };
  return E;
}
function showWorldEvent() {
  const E = G.wevent; if (!E || !E.active || E.answered) return;
  E.answered = true;
  const card = WORLD_EVENTS[E.key].card(E);
  UI.showEvent(card, {});
}
function worldEventBox() {
  const E = G.wevent; if (!E) return '';
  const D = WORLD_EVENTS[E.key];
  if (E.active) {
    let extra = '';
    if (E.key === 'revolt') extra = ' Towns in revolt: ' + G.towns.filter(t => t.revolt).map(t => U.esc(t.name)).join(', ') + '.';
    if (E.key === 'dragon') { const p = partyById(E.partyId); extra = p ? ` Last seen ${regionName(p)}. Its head is worth 900 crowns.` : ''; }
    if (E.key === 'wedding') extra = ` ${FACTIONS[E.a].short} and ${FACTIONS[E.b].short} are allied.`;
    return `<div class="warnbox"><b>${D.name}</b> · day ${G.day - E.since + 1} of ${D.days}.${extra}</div>`;
  }
  return `<div class="okbox sm">${D.name} ended on day ${E.until}.</div>`;
}

/* ---------- the dragon in battle ---------- */
function dragonUnit() {
  const u = unitFromTroop('wolf', 'E', 'beasts');
  Object.assign(u, { name: 'Ashwyrm', full: 'The Ashwyrm', kind: 'dragon', troop: 'dragon', mhp: 420, hp: 420, melee: 74, def: 12, armor: 22, helm: 22, resolve: 90, move: 4, init: 104, dragon: true, leader: true, doll: { kind: 'dragon' } });
  u.abil = ['strike'];
  return u;
}
/* Before its normal attack the dragon breathes fire along a line of three tiles. */
async function dragonBreath(u) {
  const B = Battle.B;
  if (!u.dragon || (u.breathCd || 0) > B.round) return false;
  const targets = foesOf(u).filter(f => cheb(f, u) <= 3 && !lineBlocked(u, f));
  if (!targets.length) return false;
  const t = targets.sort((a, b) => b.hp - a.hp)[0];
  u.breathCd = B.round + 2;
  u.ang = Math.atan2(t.y - u.y, t.x - u.x);
  blog(`${u.full} breathes fire!`); floater(u, 'Fire breath!', '#ff8a3a');
  const dx = Math.sign(t.x - u.x), dy = Math.sign(t.y - u.y);
  for (let k = 1; k <= 3; k++) {
    const x = u.x + dx * k, y = u.y + dy * k; if (!tileAt(x, y)) break;
    ignite(x, y);
    for (const v of foesOf(u)) if (cheb(v, { x, y }) <= (k === 3 ? 1 : 0)) { const dmg = U.ri(16, 26); v.hp -= dmg; floater(v, `-${dmg}`, '#ff8a3a'); changeMor(v, -12); hook('onHit', u, v, dmg, false); if (v.hp <= 0) await down(v, u); }
  }
  await bsleep(Battle.fast ? 80 : 500);
  return true;
}
function drawDragon(ctx) {
  ctx.fillStyle = '#2b2522';
  ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(-26, -30); ctx.lineTo(-14, -8); ctx.lineTo(-30, -12); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill(); // wing
  ctx.strokeStyle = '#3a312c'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-14, 2); ctx.quadraticCurveTo(-28, 4, -30, 14); ctx.stroke(); // tail
  ctx.fillStyle = '#3a312c'; ctx.beginPath(); ctx.ellipse(-2, 2, 16, 9, 0, 0, 7); ctx.fill();
  for (const x of [-10, -4, 6, 11]) { ctx.fillRect(x, 6, 4, 11); }
  ctx.beginPath(); ctx.moveTo(10, -2); ctx.lineTo(16, -14); ctx.lineTo(26, -14); ctx.lineTo(28, -9); ctx.lineTo(18, -6); ctx.closePath(); ctx.fill(); // neck and head
  ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.arc(22, -12, 1.4, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3f38'; ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(10, -30); ctx.lineTo(4, -6); ctx.closePath(); ctx.fill(); // far wing
}
