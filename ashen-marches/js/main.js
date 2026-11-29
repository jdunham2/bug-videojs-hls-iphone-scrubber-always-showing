'use strict';
/* Boot, save/load, the real-time clock that drives the hourly sim, and battle aftermath. */

const SAVE_KEY = 'ashen-marches-save-v1';
const HOUR_MS = 170;

const Game = {
  speed: 1,

  begin(name) {
    newGame(name);
    OW.buildTerrain();
    OW.cam.x = G.player.x; OW.cam.y = G.player.y;
    UI.closeAll();
    UI.side(); UI.hud();
    this.save();
    UI.toast('Click Valcrest Keep or Oakhaven to find your first contract.', 'company');
  },
  hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } },
  save() { if (!G || G.over) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(G)); } catch (e) { /* storage unavailable */ } },
  load(data) {
    try {
      const raw = data || JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!raw || !raw.towns) return false;
      G = raw;
      G.running = false;
      initTerrain();
      OW.buildTerrain();
      OW.cam.x = G.player.x; OW.cam.y = G.player.y;
      UI.side(); UI.hud();
      return true;
    } catch (e) { console.error(e); return false; }
  },
  wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } G = null; },

  async fight(p) {
    G.running = false;
    G.player.goal = null; G.player.tx = G.player.ty = null;
    const res = await Battle.start({ party: p });
    const rep = processAftermath(res);
    UI.showAftermath(rep);
    UI.side(); UI.hud();
    this.save();
  },

  handle(enc) {
    if (enc.town) {
      G.running = false;
      const t = enc.town;
      G.player.goal = { type: 'town', id: t.id, arrived: true };
      G.player.tx = G.player.ty = null;
      const msgs = arriveTownContracts(t);
      UI.townTab = t.board.length || G.contracts.some(c => c.townId === t.id && c.status === 'done') ? 'board' : 'market';
      UI.openTown(t, msgs);
    } else if (enc.party) {
      UI.openEncounter(enc);
    }
  },
};

function processAftermath(res) {
  const rep = { victory: res.victory, retreated: res.retreated, partyName: res.partyName, place: res.place, mercs: [], crowns: 0, items: [], lines: [], cargo: null };
  const deaths = [];
  for (const u of res.units) {
    const m = mercById(u.ref); if (!m) continue;
    const row = { m, xp: 0, kills: u.kills, levels: 0 };
    m.battles++; m.kills += u.kills;
    if (u.downed) {
      let dc = res.victory ? 0.25 : res.retreated ? 0.55 : 0.45;
      if (hasT(m, 'lucky')) dc -= 0.15;
      if (m.perks.includes('survivor')) dc *= 0.5;
      if (U.chance(Math.max(0.05, dc))) {
        row.died = true; deaths.push(m);
        m.alive = false;
        G.fallen.push({ name: m.name, bg: BACKGROUNDS[m.bg].name, level: m.level, day: G.day, where: res.place, battles: m.battles, kills: m.kills });
        G.stats.deaths++;
      } else {
        const inj = U.pick(INJURIES);
        m.injuries.push({ name: inj.name, until: G.day + U.ri(inj.days[0], inj.days[1]), mods: inj.mods });
        row.injury = inj.name;
        if (U.chance(0.2)) { const sc = U.pick(SCARS.filter(s => !m.scars.some(x => x.name === s.name))); if (sc) { m.scars.push(sc); row.scar = sc.name; } }
        if (U.chance(0.25) && !hasT(m, 'hardened') && !hasT(m, 'haunted')) { m.traits.push('haunted'); addHistory(m, `Nearly died ${res.place}`); }
        m.hp = U.ri(1, 6);
      }
    } else {
      m.hp = Math.max(1, Math.min(u.hp, mstat(m, 'mhp')));
    }
    if (!row.died) {
      row.xp = u.xp + 15 + (res.victory ? 30 : 5);
      row.levels = gainXp(m, row.xp);
      if ([5, 10, 25, 50].includes(m.battles)) addHistory(m, `Veteran of ${m.battles} battles`);
      if (res.siege) addHistory(m, `${res.victory ? 'Broke' : 'Fought at'} the siege of ${res.siege}`);
      if (res.partyKind === 'den' && res.victory) addHistory(m, `Cleared a direwolf den ${res.place}`);
    }
    rep.mercs.push(row);
  }
  // rivals slain by your people
  for (const rv of res.rivals) {
    const r = rivalById(rv.id);
    if (rv.fate === 'slain' && rv.byRef) { const m = mercById(rv.byRef); if (m && m.alive) addHistory(m, `Slew ${r ? r.name : 'a rival'}`); }
    if (rv.fate === 'fled' && rv.by) { const m = G.roster.find(x => rv.by === x.name); if (m) addHistory(m, `Scarred ${r ? r.name : 'a rival'}, who escaped`); }
  }
  // grief and glory
  G.roster = G.roster.filter(m => m.alive);
  for (const m of alive()) {
    if (res.victory) changeMood(m, hasT(m, 'bloodthirsty') ? 14 : 8); else changeMood(m, hasT(m, 'cowardly') ? -18 : -10);
    for (const d of deaths) changeMood(m, hasT(m, 'cowardly') ? -14 : -9);
  }
  for (const d of deaths) {
    const mourners = U.shuffle(alive().slice()).slice(0, 2);
    for (const m of mourners) addHistory(m, `Buried ${d.name} ${res.place}`);
    rep.lines.push(`${d.name} is dead. ${mourners.length ? mourners.map(m => m.name.split(' ')[0]).join(' and ') + ' dug the grave.' : ''}`);
  }
  // spoils
  if (res.victory) {
    G.lastWin = G.day;
    for (const u of res.slain) {
      if (u.kind === 'wolf') { rep.crowns += U.ri(8, 14); continue; }
      rep.crowns += u.troop && u.troop.startsWith('bandit') ? U.ri(10, 22) : U.ri(14, 28);
      if (U.chance(u.leader ? 1 : 0.2)) {
        const slot = U.pick(['weapon', 'armor', 'helmet', 'shield']);
        const base = slot === 'weapon' ? u.weapon : slot === 'shield' ? u.shield : slot === 'armor' ? Object.keys(ITEMS).find(k => ITEMS[k].slot === 'armor' && ITEMS[k].armor === u.armor && !ITEMS[k].natural) : Object.keys(ITEMS).find(k => ITEMS[k].slot === 'helmet' && ITEMS[k].armor === u.helm && k !== 'none');
        if (base && ITEMS[base] && !ITEMS[base].natural && ITEMS[base].value > 0) rep.items.push(makeItem(base));
      }
    }
    if (res.partyKind === 'camp') { const s = U.ri(70, 150); rep.crowns += s; rep.lines.push(`You find the camp's strongbox: ${s} crowns.`); }
    if (res.partyKind === 'den') rep.lines.push('Nearby farms breathe easier. Prosperity rises around the den.');
    G.crowns += rep.crowns; G.stats.earned += rep.crowns;
    G.stash.push(...rep.items);
  }
  const before = JSON.stringify(G.rep);
  applyBattleOutcome(res);
  rep.cargo = res.cargo || null;
  if (res.siegeOf) rep.lines.push(`The siege of ${res.siegeOf} is broken. The garrison cheers your name.`);
  for (const rv of res.rivals) {
    const r = rivalById(rv.id); if (!r) continue;
    if (rv.fate === 'slain') rep.lines.push(`${r.name} is dead. Their band scatters.`);
    if (rv.fate === 'fled') rep.lines.push(`${r.name} escaped. They will remember this, and come back stronger.`);
    if (rv.fate === 'won') rep.lines.push(`${r.name} watched you run. Their legend grows.`);
  }
  const after = G.rep;
  const bf = JSON.parse(before);
  for (const f of MAJOR) if (after[f] !== bf[f]) rep.lines.push(`${FACTIONS[f].name}: standing ${after[f] > bf[f] ? '+' : ''}${after[f] - bf[f]}.`);
  if (res.victory && (res.partyKind === 'camp')) rep.lines.push('The roads nearby are safer. Nearby towns will prosper.');
  return rep;
}

/* ---------- clock ---------- */
let _last = performance.now(), _acc = 0;
function frame(now) {
  const dt = Math.min(250, now - _last); _last = now;
  const inBattle = !e$('battle').hidden;
  if (G && G.running && !G.over && !UI.isOpen() && !inBattle) {
    _acc += dt * Game.speed;
    while (_acc >= HOUR_MS) {
      _acc -= HOUR_MS;
      const day = G.day;
      const enc = tickHour();
      if (G.day !== day) { UI.side(); if (G.day % 2 === 0) Game.save(); if (Events.maybeFire()) { _acc = 0; break; } }
      if (enc) { _acc = 0; Game.handle(enc); break; }
      if (!G.running || UI.isOpen()) { _acc = 0; break; }
    }
  } else _acc = 0;
  if (!inBattle) OW.draw();
  if (now - UI.lastHud > 200) { UI.lastHud = now; UI.hud(); }
  requestAnimationFrame(frame);
}

function start(hotData) {
  UI.init();
  OW.init();
  if (hotData && hotData.towns) { Game.load(hotData); }
  else UI.intro();
  requestAnimationFrame(frame);
}

window.claude?.hot?.snapshot?.(() => G);
function boot() {
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? null);
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();
