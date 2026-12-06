'use strict';
/* Boot, save/load, the real-time clock that drives the hourly sim, and battle aftermath. */

const SAVE_KEY = 'ashen-marches-save-v1'; // legacy single save
const SLOT_KEY = n => 'ashen-marches-slot-' + n;
const SLOTS = 3;
const HOUR_MS = 170;

/* Bring older saves up to the current shape. */
function migrate(g) {
  if (!g.v2) {
    g.v2 = true; g.renown = g.renown || g.stats.wins * 5; g.wagons = 1; g.stakes = []; g.tut = 9;
    const oldG = G; G = g; g.leaders = {}; for (const f of MAJOR) g.leaders[f] = newLeader(f); G = oldG;
    for (const t of g.towns) t.loyalty = t.owner === t.founder ? 70 : 35;
    for (const m of g.roster) {
      m.perks = m.perks.map(p => p === 'drill' ? 'bladedrill' : p).filter(p => PERKS[p]);
      m.base.mfat = m.base.mfat ?? 100; m.bonds = m.bonds || {};
    }
  }
  return g;
}

const Game = {
  speed: 1, slot: 1,

  begin(name, slot, diff, guided, opts) {
    opts = opts || {};
    const sc = opts.scenario ? parseScenario(opts.scenario) : null;
    if (sc) diff = sc.diff;
    this.slot = slot || this.firstFreeSlot();
    this.pendingDiff = diff || 'standard'; this.pendingGuided = !!guided;
    // the world is generated from a seed, so a scenario code rebuilds the same world for a friend
    const seed = sc ? sc.seed : (Math.random() * 2147483647) >>> 0;
    this.pendingLayout = sc ? sc.layout : (opts.layout || 'classic');
    Sim.seeded(seed, () => newGame(name));
    this.pendingLayout = null;
    G.scenario = scenarioCode(seed, this.pendingDiff, G.layout);
    if (opts.ngplus) { applyNewGamePlus(storedLegend()); clearStoredLegend(); }
    FACTIONS.player.name = G.company; Banner.apply();
    this.buildWorld();
    UI.closeAll();
    UI.side(); UI.hud();
    this.save();
    Tutorial.step();
    Music.start();
  },
  buildWorld() {
    OW.cam.x = G.player.x; OW.cam.y = G.player.y;
    if (OW3.on) OW3.build(); else OW.buildTerrain();
  },
  slotInfo(n) {
    let raw, bak;
    try { raw = localStorage.getItem(SLOT_KEY(n)) || (n === 1 ? localStorage.getItem(SAVE_KEY) : null); bak = localStorage.getItem(BAK(SLOT_KEY(n))); } catch (e) { return null; }
    if (!raw && !bak) return null;
    const r = readSaveText(raw);
    const g = r.g || (bak && readSaveText(bak).g);
    if (!g) return { damaged: true, company: 'Damaged save', day: 0, size: 0, crowns: 0, why: r.error };
    return { company: g.company, day: g.day, size: g.roster.filter(m => m.alive).length, crowns: g.crowns, damaged: !r.g, why: r.error };
  },
  firstFreeSlot() { for (let n = 1; n <= SLOTS; n++) if (!this.slotInfo(n)) return n; return 1; },
  hasSave() { for (let n = 1; n <= SLOTS; n++) if (this.slotInfo(n)) return true; return false; },
  save() { if (!G || (G.over && !(DIFFICULTY[G.diff || 'standard'].ironman))) return; if (G.over) { this.wipe(); return; } writeSlot(SLOT_KEY(this.slot), G); },
  load(data, slot) {
    this.loadError = null;
    try {
      let raw = data;
      let note = null;
      if (!raw) {
        const n = slot || this.slot;
        const key = SLOT_KEY(n);
        let r = readSaveText(localStorage.getItem(key) || (n === 1 ? localStorage.getItem(SAVE_KEY) : null));
        if (!r.g) {
          const b = readSaveText(localStorage.getItem(BAK(key)));
          if (!b.g) { this.loadError = r.error; return false; }
          note = `Slot ${n} was damaged (${r.error}). Your company was restored from the backup taken at the previous save, day ${b.g.day}.`;
          r = b;
        } else if (r.fixes.length) note = `Your save had ${r.fixes.length} damaged entr${r.fixes.length === 1 ? 'y' : 'ies'} that were repaired: ${r.fixes.slice(0, 4).join(', ')}${r.fixes.length > 4 ? '…' : ''}.`;
        raw = r.g;
        this.slot = n;
      } else {
        if (raw && saveVersionOf(raw) > SAVE_VERSION) { this.loadError = upgradeSave(raw).error; return false; }
        const v = validateSave(raw);
        if (v.fatal) return false;
      }
      if (!raw || !raw.towns) return false;
      const up = upgradeSave(raw);
      if (up.error) { this.loadError = up.error; return false; }
      G = up.g;
      { const v2 = validateSave(G); if (v2.fatal) { this.loadError = v2.fatal; return false; } } // an upgrade can uncover more damage
      if (up.steps.length && !note) note = `Your save (format ${up.from}) was upgraded to this version: ${up.steps.slice(-3).join('; ')}.`;
      if (note) setTimeout(() => { UI.toast(note); addLog(note, 'company', true); }, 300);
      FACTIONS.player.name = G.company; Banner.apply();
      G.running = false;
      initTerrain();
      buildRoadPaths(); // drawn from the roads: never trust the copy in the save
      this.buildWorld();
      UI.side(); UI.hud();
      return true;
    } catch (e) { console.error(e); return false; }
  },
  wipe(n) { try { localStorage.removeItem(SLOT_KEY(n || this.slot)); localStorage.removeItem(BAK(SLOT_KEY(n || this.slot))); if ((n || this.slot) === 1) localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } if (!n || n === this.slot) G = null; },
  exportText() { return JSON.stringify(G); },
  importText(txt) {
    let g; try { g = JSON.parse(txt); } catch (e) { return 'That text is not a saved game.'; }
    if (!g || !g.towns || !g.roster) return 'That text is not a saved game.';
    if (!this.load(g)) return this.loadError ? 'That save could not be loaded: ' + this.loadError + '.' : 'That save could not be loaded.';
    this.save(); return null;
  },

  async fight(p, initiated, extra) {
    G.running = false;
    G.player.goal = null; G.player.tx = G.player.ty = null;
    Music.setMode('battle');
    let res = await Battle.start(Object.assign({ party: p, initiated: initiated !== false }, extra || {}));
    let rep = processAftermath(res);
    // multi-stage assaults: the wall, then the streets (and for the jarl's beachhead, his longship)
    let cur = p; const stages = [];
    while (res.victory && cur.kind === 'garrison' && cur.stageMaps && cur.stage < cur.stageMaps.length && alive().some(m => !m.reserve)) {
      const t = townById(cur.townId);
      if (t && t.owner === 'player') break;
      const n = cur.stage + 1, last = n === cur.stageMaps.length, terr = cur.stageMaps[cur.stage];
      const what = terr === 'deck' ? 'longship' : terr === 'village' ? (cur.beachhead ? 'camp' : 'streets') : 'walls';
      const base = t ? t.garrison : cur.strength;
      const next = addParty({ kind: 'garrison', faction: cur.faction, x: cur.x, y: cur.y, strength: Math.max(3, Math.ceil(base * (terr === 'deck' ? 0.5 : 0.6)) + 1), townId: cur.townId, speed: 0,
        name: cur.beachhead ? (terr === 'deck' ? `${G.invasion ? G.invasion.jarl : 'The jarl'}'s longship` : 'The Reaver camp') : `${t ? t.name : 'The'} street defenders`, stage: n, stageMaps: cur.stageMaps, beachhead: cur.beachhead, jarl: cur.beachhead && last });
      const msg = cur.beachhead ? (terr === 'deck' ? 'The camp is burning! The jarl retreats to his longship on the shingle. Board it!' : 'The palisade is down! The Reavers fall back into their camp.') : `The wall of ${t.name} is broken! The defenders fall back into the burning streets.`;
      UI.toast(msg, 'war'); addLog(msg, 'war', true);
      stages.push(rep);
      res = await Battle.start({ party: next, initiated: true, terrain: terr, noAmbush: true, stage: n });
      rep = processAftermath(res);
      rep.stage1 = stages[0]; rep.twoStage = true; rep.stages = stages.length + 1; rep.lines = (rep.lines || []); rep.lines.unshift(`Stage ${stages.length + 1} of ${cur.stageMaps.length}: the ${what}.`);
      cur = next;
    }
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
      const qm = quartermasterVisit(t); if (qm.length && Array.isArray(msgs)) msgs.push('Quartermaster: ' + qm.join('; ') + '.');
      UI.townTab = t.board.length || G.contracts.some(c => c.townId === t.id && c.status === 'done') ? 'board' : 'market';
      if (t.owner === 'player') UI.townTab = t.kind === 'keep' ? 'keep' : 'rule';
      UI.openTown(t, msgs);
      Tutorial.on('town');
    } else if (enc.party) {
      UI.openEncounter(enc);
    } else if (enc.search) {
      UI.openSearch(enc.search);
    } else if (enc.site) {
      UI.openKeepSite();
    }
  },
};

/* A light first-days tutorial: one nudge per milestone. */
const Tutorial = {
  steps: [
    'Welcome, captain. Click {first} (the castle north of you) to enter it and read the notice board.',
    'Accept a contract on the notice board. Brigand raiders near the Keep are an easy first fight.',
    'Ride out: open the Contracts tab and press "Ride to target", or click the target on the map. Gold rings mark contract targets.',
    'Before the fight starts you can rearrange your soldiers in the green zone. Use high ground and gang up on enemies to flank them.',
    'Return to the town that posted the contract to collect your pay. Spend it on food, recruits and gear. Q and E rotate the map.',
  ],
  step() { if (G.tut == null || G.tut >= this.steps.length) return; UI.toast(this.steps[G.tut].replace('{first}', (G.towns[0] && G.towns[0].name) || 'Valcrest Keep'), 'company'); },
  on(ev) {
    if (!G || G.tut == null || G.tut >= this.steps.length) return;
    const want = ['town', 'accept', 'ride', 'battle', 'paid'][G.tut];
    if (ev === want) { G.tut++; setTimeout(() => this.step(), 600); }
  },
};

function processAftermath(res) {
  const rep = { review: res.review, replay: res.replay, tiles0: res.tiles0, victory: res.victory, retreated: res.retreated, partyName: res.partyName, place: res.place, mercs: [], crowns: 0, items: [], lines: [], cargo: null };
  const deaths = [];
  ensureCaptain();
  navalAftermath(res); for (const p of G.parties.slice()) if (p.corsair) removeParty(p);
  for (const u of res.units) {
    const m = mercById(u.ref); if (!m) continue;
    const row = { m, xp: 0, kills: u.kills, levels: 0 };
    m.battles++; m.kills += u.kills;
    if (u.downed) {
      let dc = (res.victory ? 0.25 : res.retreated ? 0.55 : 0.45) * DIFFICULTY[G.diff || 'standard'].death;
      if (hasT(m, 'lucky')) dc -= 0.15;
      if (m.perks.includes('survivor')) dc *= 0.5;
      if (hasSpec('surgeon') && m.spec !== 'surgeon') dc *= 0.6;
      if (U.chance(Math.max(0.05, dc))) {
        row.died = true; deaths.push(m);
        m.alive = false;
        G.fallen.push({ name: m.name, bg: BACKGROUNDS[m.bg].name, level: m.level, day: G.day, where: res.place, battles: m.battles, kills: m.kills });
        G.stats.deaths++;
        recordLegend(m, `Fell ${res.place} on day ${G.day}`);
        for (const t of G.towns) if (t.castellan === m.id) t.castellan = null;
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
  // shared danger forges bonds; losing a friend cuts deep
  const fought = rep.mercs.filter(r => !r.died).map(r => r.m);
  for (const r of res.units) for (const o of res.units) {
    if (r.ref >= o.ref) continue;
    const a = mercById(r.ref), b = mercById(o.ref);
    if (a && b && a.alive && b.alive && Math.max(Math.abs(r.x - o.x), Math.abs(r.y - o.y)) <= 1) bond(a, b, res.victory ? 8 : 5);
  }
  for (const d of deaths) for (const m of fought) if (bondOf(m, d) >= 30) { changeMood(m, -20); addHistory(m, `Lost a friend, ${d.name}`); rep.lines.push(`${m.name} takes ${d.name}'s death hard.`); }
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
        if (base && ITEMS[base] && !ITEMS[base].natural && ITEMS[base].value > 0) rep.items.push(makeQItem(base, u.troop && u.troop.startsWith('bandit') ? -0.12 : u.leader ? 0.15 : 0.02));
      }
    }
    if (res.partyKind === 'camp') { const s = U.ri(70, 150); rep.crowns += s; rep.lines.push(`You find the camp's strongbox: ${s} crowns.`); }
    if (res.partyKind === 'den') rep.lines.push('Nearby farms breathe easier. Prosperity rises around the den.');
    G.crowns += rep.crowns; G.stats.earned += rep.crowns;
    G.stash.push(...rep.items);
  }
  // what people say about the fight, starting in the nearest town
  if (res.victory) { const p0 = partyById(res.partyId) || G.player; if (['bandits', 'beasts', 'blight', 'thehorde', 'northmen'].includes(res.faction)) addDeed(p0, res.partyKind === 'camp' || res.faction === 'thehorde' ? 18 : 10, 0); else if (res.partyKind === 'caravan') addDeed(p0, 0, 14); else addDeed(p0, 6, 4); }
  const before = JSON.stringify(G.rep);
  applyBattleOutcome(res);
  rep.cargo = res.cargo || null;
  if (res.siegeOf) rep.lines.push(`The siege of ${res.siegeOf} is broken. The garrison cheers your name.`);
  // slain or captured rivals leave a named weapon behind
  for (const rv of res.rivals) if ((rv.fate === 'slain' || rv.fate === 'captured') && res.victory) { const r = rivalById(rv.id); if (r) { const it = uniqueFor(r); G.stash.push(it); rep.items.push(it); rep.lines.push(`You take ${it.unique.name} from ${r.name} (${it.unique.desc}).`); } }
  rep.captured = res.rivals.filter(rv => rv.fate === 'captured' && rivalById(rv.id)).map(rv => rivalById(rv.id));
  for (const rv of res.rivals) {
    const r = rivalById(rv.id); if (!r) continue;
    if (rv.fate === 'captured') rep.lines.push(`${r.name} lies bleeding but alive at your feet. Their fate is yours to decide.`);
    if (rv.fate === 'slain') rep.lines.push(`${r.name} is dead. Their band scatters.`);
    if (rv.fate === 'fled') rep.lines.push(`${r.name} escaped. They will remember this, and come back stronger.`);
    if (rv.fate === 'won') rep.lines.push(`${r.name} watched you run. Their legend grows.`);
  }
  const after = G.rep;
  const bf = JSON.parse(before);
  for (const f of MAJOR) if (after[f] !== bf[f]) rep.lines.push(`${FACTIONS[f].name}: standing ${after[f] > bf[f] ? '+' : ''}${after[f] - bf[f]}.`);
  if (res.victory && (res.partyKind === 'camp')) rep.lines.push('The roads nearby are safer. Nearby towns will prosper.');
  if (res.victory) Tutorial.on('battle');
  if (G.guided) { G.guided = false; rep.lines.push('That was your guided first battle. From here on you are on your own, captain.'); }
  const qm = questOnBattle(res); if (qm) rep.lines.push(qm);
  if (res.wagonLost) { for (const g of GOOD_KEYS) G.cargo[g] = Math.floor(G.cargo[g] / 2); G.contra = Math.floor((G.contra || 0) / 2); rep.lines.push('The supply wagon was lost: half your cargo is gone.'); }
  if (res.objective && res.objective.done) rep.lines.push({ hill: 'You held the high ground and broke them.', standard: 'You cut down their standard-bearer.', gate: 'You broke the gate.', escort: 'The wagon got away safely.' }[res.objective.type]);
  if (res.prisoners && res.prisoners.length) rep.prisoners = { list: res.prisoners, faction: res.faction, decided: false };
  if (res.partyKind === 'garrison' && !res.victory) { const p = partyById(res.partyId); if (p) { const t = townById(p.townId); if (t) t.garrison = Math.max(1, t.garrison - res.kills); removeParty(p); } }
  return rep;
}

/* Wounded enemies left on the field: spare, ransom or execute. */
const OFFICER_TROOPS = ['valcrest_knight', 'templar', 'bosun', 'guild_guard', 'valcrest_footman', 'bandit_raider'];
function decidePrisoners(pr, choice) {
  if (!pr || pr.decided) return '';
  pr.decided = true;
  const n = pr.list.length, f = pr.faction, major = MAJOR.includes(f);
  let msg = '';
  if (choice === 'spare') {
    if (major) changeRep(f, 5);
    for (const m of alive()) changeMood(m, m.traits.includes('pious') ? 6 : m.traits.includes('bloodthirsty') ? -4 : 1);
    addDeed(G.player, 5, 0);
    msg = `You bind their wounds and let ${n === 1 ? 'the prisoner' : 'the ' + n + ' prisoners'} go.`;
  } else if (choice === 'ransom') {
    const each = major ? 45 : 15, gold = each * n;
    G.crowns += gold; G.stats.earned += gold;
    if (major) changeRep(f, 2);
    msg = major ? `${FACTIONS[f].name} pays ${gold} crowns to have ${n === 1 ? 'their soldier' : 'their soldiers'} back.` : `The magistrate pays a ${gold}-crown bounty for the brigands.`;
    // an officer remembers who held the knife to their throat
    const off = pr.list.find(x => OFFICER_TROOPS.includes(x.troop));
    if (off && U.chance(major ? 0.6 : 0.4)) {
      const r = makeRival(major ? f : null); r.met = true; r.level = 2; r.vengeanceDay = G.day + U.ri(10, 16);
      r.scars.push(`Ransomed by ${G.company}`);
      addLog(`${r.name} was among the ransomed, and swore to repay the humiliation.`, 'rumor', true);
      msg += ` One of them, ${r.name}, spat at your feet as they left.`;
    }
  } else {
    if (major) changeRep(f, -8, 'you executed prisoners');
    for (const m of alive()) changeMood(m, m.traits.includes('bloodthirsty') ? 6 : m.traits.includes('pious') ? -10 : -2);
    gainRenown(3, 'a grim reputation');
    msg = `The prisoners are put to the sword. Word of it will travel.`;
    addDeed(G.player, 0, 12);
  }
  addLog(msg, 'company');
  return msg;
}

/* A captured rival can hang, or swear their sword to the company. */
function decideCaptive(r, recruit) {
  r.captured = false;
  if (!recruit || alive().length >= rosterCap()) {
    r.alive = false; r.fate = `Hanged by ${G.company}`;
    addLog(`${r.name} was hanged from the nearest oak.`, 'battle', true);
    for (const m of alive()) changeMood(m, m.traits.includes('bloodthirsty') ? 8 : m.traits.includes('pious') ? -4 : 2);
    return null;
  }
  const m = makeMerc('sellsword', Math.min(5, 1 + r.level));
  m.name = r.name; m.looks = Object.assign({}, r.look); m.traits = ['bloodthirsty', U.pick(['greedy', 'brave', 'clumsy'])];
  m.mood = 30; m.wage = 30 + r.level * 6; m.joined = G.day;
  m.weapon = makeItem(r.level >= 4 ? 'lance' : 'sword'); m.armor = makeItem(r.level >= 2 ? 'mail' : 'gambeson');
  addHistory(m, `Once the ${rivalTitle(r).toLowerCase()} who hunted ${G.company}`);
  for (const s of r.scars) addHistory(m, s);
  m.hp = Math.round(mstat(m, 'mhp') * 0.4);
  G.roster.push(m);
  r.alive = false; r.fate = `Swore to ${G.company}`;
  addLog(`${r.name} swore their sword to ${G.company}. Keep an eye on them.`, 'company', true);
  for (const o of alive()) if (o !== m) bond(o, m, -10);
  return m;
}

/* ---------- clock ---------- */
let _last = performance.now(), _acc = 0;
function frame(now) {
  const dt = Math.min(250, now - _last); _last = now;
  const inBattle = !e$('battle').hidden;
  if (G && G.over && !G.overShown && !UI.isOpen() && !inBattle) UI.gameOver();
  if (G && G.alert && !UI.isOpen() && !inBattle && !G.over) { const a = G.alert; G.alert = null; G.running = false; UI.showAlert(a); }
  if (G && typeof Cine !== 'undefined' && !inBattle) Cine.tick(now);
  if (G && Music.on && now - (frame.mf || 0) > 1000) { frame.mf = now; Music.faction = typeof musicFaction === 'function' ? musicFaction() : null; }
  if (G && Music.on) Music.setMode(inBattle ? 'battle' : UI.isOpen() && UI.top() && UI.top().cls === 'town' ? 'town' : 'travel');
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
  if (!inBattle && (!Prefs.perf || now - (frame.last || 0) > 32)) { OW.draw(); MapLayers.draw(now); frame.last = now; }
  if (now - UI.lastHud > 200) { UI.lastHud = now; UI.hud(); }
  requestAnimationFrame(frame);
}

function start(hotData) {
  Settings.load();
  UI.init();
  OW.init();
  OW3.init();
  MapLayers.init();
  if (hotData && hotData.towns) { Game.load(hotData); }
  else UI.intro();
  const ob = document.getElementById('btnOnline'); if (ob) ob.onclick = () => { if (G && document.getElementById('battle').hidden) Online.open(); };
  if (typeof Online !== 'undefined') Online.init();
  requestAnimationFrame(frame);
}

window.claude?.hot?.snapshot?.(() => G);
function boot() {
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? null);
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot); else boot();

/* Phase 4 save upgrade: legends, quests, timeline, difficulty. */
function migrateV4(g) {
  if (g.v4) return g;
  g.v4 = true; g.diff = g.diff || 'standard'; g.quests = g.quests || []; g.timeline = g.timeline || { snaps: [], events: [] };
  g.legends = (g.fallen || []).map((f, i) => ({ id: -1 - i, name: f.name, bg: f.bg, level: f.level, battles: f.battles, kills: f.kills, fate: `Fell ${f.where} on day ${f.day}`, day: f.day, history: [], traits: [] }));
  if (g.indep) { const prev = G; G = g; initPlayerDiplomacy(); G = prev; }
  return g;
}

/* Phase 5 save upgrade: notables, rumours, endings. */
function migrateV5(g) {
  if (g.notables) return g;
  const prev = G; G = g; genNotables(); g.endings = g.endings || []; G = prev;
  return g;
}
