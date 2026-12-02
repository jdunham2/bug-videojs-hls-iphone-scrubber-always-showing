'use strict';
/* Phase 12 battle AI: enemy commanders draw up a formation before the fight, focus on the wounded
   and the isolated (see bestStrike), sound a horn to fall back and regroup when the fight turns,
   seek high ground and cover, bring siege engines of their own to an assault on your walls, and an
   advisor who suggests the best move for whichever of your soldiers is acting. */

const isHeavy = u => (u.armor || 0) + (u.helm || 0);
const isMounted = u => !!u.mounted;
/* Lay out the enemy line: heavy melee in front, archers behind it, riders on the wings. */
function enemyFormation(B, p) {
  const us = B.units.filter(u => u.team === 'E' && !u.noncombat && !u.hidden && !u.leader && !u.boat && u.kind !== 'dragon');
  if (us.length < 3) return null;
  const toward = B.defend ? 1 : -1; // which way the enemy faces
  const slots = us.map(u => ({ x: u.x, y: u.y })).sort((a, b) => (b.x - a.x) * toward || Math.abs(a.y - B.h / 2) - Math.abs(b.y - B.h / 2));
  const ranged = us.filter(isRanged), riders = us.filter(u => !isRanged(u) && isMounted(u)), foot = us.filter(u => !isRanged(u) && !isMounted(u)).sort((a, b) => isHeavy(b) - isHeavy(a));
  const order = foot.concat(ranged);
  const kind = riders.length >= 2 ? 'wedge' : ranged.length >= us.length / 2 ? 'screen' : 'line';
  // riders take the outermost front slots, so they can swing round a flank
  const front = slots.slice(0, Math.max(riders.length, Math.ceil(slots.length / 2)));
  const wings = front.slice().sort((a, b) => Math.abs(b.y - B.h / 2) - Math.abs(a.y - B.h / 2)).slice(0, riders.length);
  riders.forEach((u, i) => { u.x = u.px = wings[i].x; u.y = u.py = wings[i].y; });
  const rest = slots.filter(s => !wings.includes(s));
  order.forEach((u, i) => { u.x = u.px = rest[i].x; u.y = u.py = rest[i].y; });
  B.eForm = kind;
  const who = B.units.find(u => u.team === 'E' && u.leader);
  blog(`${who ? who.name : 'The enemy commander'} draws up ${kind === 'wedge' ? 'a line with riders on both wings' : kind === 'screen' ? 'a screen of shields with archers behind it' : 'a shield line with archers behind'}.`);
  return kind;
}

/* Fall back and regroup: once per battle, when the enemy has lost a third of its strength but is not
   beaten, the commander pulls the line back out of contact for a round to steady it. */
async function regroupAct(u, reach, tiles, foes) {
  const B = Battle.B;
  if (u.fleeing || u.noncombat || B.defend || B.naval) return false;
  if (!B.eRegroup) {
    const lostFrac = B.lost.E / Math.max(1, B.initial.E);
    const hasCommander = live('E').some(o => o.leader || o.bearer) || live('E').filter(o => !o.noncombat).length >= 4; // a leader, a standard, or a sergeant in a big enough band
    if (lostFrac >= 0.3 && lostFrac < 0.6 && B.round >= 3 && hasCommander && live('E').length >= 3) {
      B.eRegroup = B.round; B.eRegroups = (B.eRegroups || 0) + 1;
      blog('A horn sounds: the enemy falls back to regroup!'); floater(u, 'Regroup!', '#ffd27a');
    } else return false;
  }
  if (B.round !== B.eRegroup || adjFoes(u).length) return false;
  // step away from the nearest foe toward friends, and steady
  let best = null;
  for (const n of tiles) {
    const d = Math.min(...foes.map(f => cheb(f, n))), near = live('E').filter(o => o !== u && cheb(o, n) <= 2).length;
    const s = Math.min(d, 5) * 2 + near + terrainBonusFor(u, n) * 0.5 - n.cost * 0.1;
    if (!best || s > best.s) best = { s, n };
  }
  if (best && (best.n.x !== u.x || best.n.y !== u.y)) await moveUnit(u, pathTo(reach, best.n.x, best.n.y));
  if (!u.gone) changeMor(u, 10);
  return true;
}

/* An attacking host brings a mangonel against your walls. */
function enemyEngines(B, p) {
  if (!B.defend || !p || (p.strength || 0) < 10) return;
  B.eMangonel = 5; B.eMangonelHits = 0;
  blog(`The attackers have a mangonel. It will hurl stones at your walls for five rounds.`);
}
async function enemyMangonelTick() {
  const B = Battle.B; if (!B.eMangonel) return;
  B.eMangonel--;
  const tgts = live('P').concat(live('A')).filter(o => !o.noncombat);
  if (!tgts.length) return;
  // they aim at defenders standing on the walls
  const on = tgts.filter(o => { const t = tileAt(o.x, o.y).t; return t === 'rampart' || t === 'wall' || t === 'tower'; });
  const tg = U.pick(on.length ? on : tgts);
  if (U.chance(0.55)) {
    const dmg = U.ri(10, 18); tg.hp -= dmg; floater(tg, `Stone -${dmg}`, '#d8c8a8'); changeMor(tg, -10);
    blog(`An enemy mangonel stone smashes into ${tg.name}!`); hook('onHit', { x: B.w, y: 0 }, tg, dmg, false);
    B.eMangonelHits++;
    if (tg.hp <= 0) await down(tg, null);
  } else blog('An enemy stone sails over the wall.');
}

/* ---------- the advisor ---------- */
function adviseUnit(u) {
  const B = Battle.B; if (!u || u.gone || u.team !== 'P') return null;
  const foes = foesOf(u).filter(o => !o.hidden); if (!foes.length) return { text: 'No enemies in sight. Hold, or move up carefully.' };
  const reach = reachable(u), tiles = [...reach.values()].filter(n => !n.blocked);
  const lowHp = u.hp < u.mhp * 0.3;
  const best = bestStrike(u, tiles, foes);
  const name = u.name.split(' ')[0];
  if (best && !(lowHp && best.t.hp > u.hp)) {
    const hc = hitChance(u, best.t, best.abil, best.n).v, A = ABILITIES[best.abil];
    const moved = best.n.x !== u.x || best.n.y !== u.y;
    const why = [];
    if (best.t.hp < best.t.mhp * 0.5) why.push('it is wounded');
    if (!B.units.some(o => !o.gone && o !== best.t && o.team === best.t.team && cheb(o, best.t) <= 2)) why.push('it stands alone');
    const tt = tileAt(best.n.x, best.n.y).t; if (moved && (tt === 'hill' || tt === 'forest' || tt === 'rampart')) why.push(`the ${tt} gives you an edge`);
    return { x: best.n.x, y: best.n.y, target: best.t, abil: best.abil, chance: hc, text: `${name}: ${moved ? 'move to the marked tile and ' : ''}${A.name.toLowerCase()} ${best.t.name} (${hc}% to hit)${why.length ? ', because ' + why.join(' and ') : ''}.` };
  }
  if (lowHp) {
    let away = null; for (const n of tiles) { const d = Math.min(...foes.map(f => cheb(f, n))), s = d * 2 + live('P').filter(o => o !== u && cheb(o, n) <= 1).length; if (!away || s > away.s) away = { s, n }; }
    return away ? { x: away.n.x, y: away.n.y, text: `${name} is badly hurt: fall back to the marked tile, behind your line.` } : { text: `${name} is badly hurt and cornered. Hold with a shield wall if you can.` };
  }
  // nothing in reach: close on the nearest foe, taking good ground on the way
  const near = foes.reduce((a, f) => cheb(f, u) < cheb(a, u) ? f : a, foes[0]);
  let mv = null; for (const n of tiles) { const s = cheb(n, near) - terrainBonusFor(u, n) * 0.3 + (isRanged(u) ? Math.abs(cheb(n, near) - 4) : 0); if (!mv || s < mv.s) mv = { s, n }; }
  return mv ? { x: mv.n.x, y: mv.n.y, text: `${name} cannot reach anyone this turn. Advance to the marked tile${isRanged(u) ? ' and keep about four tiles of range' : ''}, toward ${near.name}.` } : { text: 'Hold your ground this turn.' };
}
function showAdvice() {
  const B = Battle.B; if (!B || B.phase !== 'P' || !B.active) return null;
  const a = adviseUnit(B.active); if (!a) return null;
  B.hint = a.x != null ? { x: a.x, y: a.y, tx: a.target && a.target.x, ty: a.target && a.target.y, until: B.active.id, round: B.round } : null;
  B.advised = (B.advised || 0) + 1;
  blog('Advisor: ' + a.text);
  if (typeof BattleUI !== 'undefined') BattleUI.refresh();
  return a;
}
