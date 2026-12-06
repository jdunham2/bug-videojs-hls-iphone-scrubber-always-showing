'use strict';
/* Phase 10 quality: a seeded play-through bot that runs a whole campaign by itself (buying food,
   hiring, taking and turning in bounty contracts, hunting targets, fighting with a quick
   battle resolver and fleeing what it cannot beat), and a frame-time HUD for profiling. */

const Bot = {
  /* Resolve a fight without the tactical battle: odds from the two powers, casualties from luck. */
  quickBattle(p) {
    const squad = alive().filter(m => !m.reserve).slice(0, 8);
    const ratio = playerPower() / Math.max(0.5, partyPower(p));
    const win = Math.random() < U.clamp(0.25 + ratio * 0.35, 0.05, 0.95);
    const units = squad.map(m => { const hurt = Math.random() < (win ? 0.25 : 0.6); const downed = hurt && Math.random() < 0.3; return { ref: m.id, hp: downed ? 0 : Math.max(1, Math.round(m.hp * (hurt ? 0.5 : 0.9))), downed, xp: win ? 30 : 12, kills: win ? U.ri(0, 2) : 0, leftBehind: !win && downed, x: 1, y: 1 }; });
    const res = { partyId: p.id, partyName: partyLabel(p), partyKind: p.kind, faction: p.faction, victory: win, retreated: !win, initiated: true, kills: win ? Math.max(1, Math.round(p.strength * 0.8)) : U.ri(0, 2), terrain: 'plains', naval: false, replay: [], tiles0: null, siegeOf: null, rivals: [], round: 6, units, slain: [], objective: null, wagonLost: false, place: regionName(p) };
    if (typeof processAftermath === 'function') processAftermath(res); else applyBattleOutcome(res); // the Node harness has no main.js
    if (G.over) return 'wiped';
    return win ? 'won' : 'lost';
  },
  townVisit(t) {
    const S = this.stats;
    S.towns++;
    for (const c of G.contracts.filter(k => k.status === 'done' && k.townId === t.id)) { turnIn(c); S.paid++; }
    const reserve = U.sum(alive(), x => x.wage) * 4; // always keep a month of wages
    // too poor to pay: let the most expensive mercenary go rather than lose them all
    if (G.crowns < reserve / 2 && alive().length > 3) { const m = alive().slice().sort((a, b) => b.wage - a.wage)[0]; removeMerc(m, `left ${G.company} when the money ran short`); S.dismissed = (S.dismissed || 0) + 1; }
    // a war loan tides the company over a lean spell, and is paid back when money comes in
    if (!G.loan && G.crowns < reserve / 2 && G.day > 40) { if (takeLoan(Math.min(loanLimit(), Math.max(200, reserve)))) S.loans = (S.loans || 0) + 1; }
    if (G.loan && G.crowns > G.loan.owed + reserve * 1.5) repayLoan();
    const need = 14 * alive().length - G.food, fp = foodPrice(t);
    if (need > 0) { const n = Math.min(need, Math.floor(G.crowns * 0.8 / fp)); if (n > 0) { G.food += n; G.crowns -= n * fp; } }
    // trade: sell what fetches a good price here, then buy what is cheap
    if (!hostile(t.owner, 'player')) {
      for (const g of GOOD_KEYS) { const r = priceOf(t, g) / GOODS[g].base; if (G.cargo[g] > 0 && (sellPriceOf(t, g) > (S.cost[g] || 0) * 1.05 || G.day - (S.since[g] || 0) > 25 || G.crowns < reserve)) { const n = G.cargo[g], v = sellPriceOf(t, g) * n; G.cargo[g] = 0; t.stock[g] += n; G.crowns += v; G.stats.earned += v; S.sold += v; } }
      const g = GOOD_KEYS.slice().sort((a, b) => priceOf(t, a) / GOODS[a].base - priceOf(t, b) / GOODS[b].base)[0], pr = priceOf(t, g);
      if (pr / GOODS[g].base <= 0.92) { const n = Math.min(cargoCap() - cargoUsed(), Math.floor(t.stock[g] * 0.5), Math.floor(Math.max(0, G.crowns - reserve) * 0.6 / pr)); if (n > 0) { S.cost[g] = ((S.cost[g] || pr) * G.cargo[g] + pr * n) / (G.cargo[g] + n); if (!G.cargo[g]) S.since[g] = G.day; G.cargo[g] += n; t.stock[g] -= n; G.crowns -= n * pr; S.bought += n; } }
    }
    if (!t.recruits.length && G.day >= t.recruitDay) { genRecruits(t); t.recruitDay = G.day + U.ri(6, 8); }
    // the campaign bot builds the monument that ends the crisis for good
    if (this.campaignMode && AMBITIONS.seal.canBuild() && G.crowns >= SEAL_COST + 100) { buildSeal(); S.sealed = G.day; }
    if (this.campaignMode) this.statecraft();
    const want = this.campaignMode && (G.renown || 0) >= 160 ? Math.min(rosterCap(), G.indep ? 9 : 6) : 5;
    if (alive().length < want && t.recruits.length) {
      const m = t.recruits.slice().sort((a, b) => hireCost(a) - hireCost(b))[0], cost = hireCost(m);
      const wages = U.sum(alive(), x => x.wage);
      if (G.crowns > cost + (wages + m.wage) * (this.campaignMode && alive().length >= 5 ? 9 : 6) && alive().length < rosterCap()) { G.crowns -= cost; m.joined = G.day; G.roster.push(m); t.recruits = t.recruits.filter(x => x !== m); S.hired++; }
    }
    if (!G.contracts.some(k => k.status === 'active') && !hostile(t.owner, 'player')) {
      const o = t.board.filter(x => (x.targetId && partyById(x.targetId) && U.dist(partyById(x.targetId), t) < 250 && (x.days || 10) >= 8 && partyPower(partyById(x.targetId)) < playerPower() * 0.85)
        || (x.type === 'escort' && townById(x.destId) && U.dist(townById(x.destId), t) < 480 && typeof myCaravans === 'function' && myCaravans().length < 3)).sort((a, b) => b.reward - a.reward)[0];
      if (o && !acceptContract(t, o)) S.taken++;
    }
    // sealed deliveries ride along with whatever else the company is doing
    if (!G.contracts.some(k => k.status === 'active' && k.type === 'delivery') && !hostile(t.owner, 'player')) {
      const d = t.board.find(x => x.type === 'delivery' && townById(x.destId) && !hostile(townById(x.destId).owner, 'player') && U.dist(townById(x.destId), t) < 420 && x.days * 70 > U.dist(townById(x.destId), t) && cargoUsed() + x.qty <= cargoCap());
      if (d && !acceptContract(t, d)) S.deliveries = (S.deliveries || 0) + 1;
    }
  },
  /* The campaign bot's road to an ending: buy and build the keep, raise its own banner, then court
     every house until they are all allies (the "Power behind the thrones" ending). */
  statecraft() {
    const S = this.stats, wages = U.sum(alive(), x => x.wage), spare = G.crowns - wages * 12;
    if (G.keepSite && !G.keepSite.bought && spare > KEEP_COST + 300 && (G.renown || 0) >= 160) { if (buyKeep()) S.keep = G.day; }
    if (keepTown()) for (const k of ['walls', 'barracks', 'yard', 'smithy']) if (!keepTown().keep[k] && spare > KEEP_UPGRADES[k].cost + 200) { buildKeepUpgrade(k); break; }
    if (canRaiseBanner()) { raiseBanner(); S.banner = G.day; }
    if (!G.indep) return;
    for (const f of MAJOR) {
      if (G.factions[f].dead || !canPropose(f) || pstate(f) === 'alliance') continue;
      if (pstate(f) === 'war') { if (proposalOdds(f, 'truce') >= 40) propose(f, 'truce'); else if (G.crowns > 1200 && !hasTreaty(f, 'nap')) proposeTreaty(f, 'nap', { days: 60 }); continue; }
      if (proposalOdds(f, 'alliance') >= 30 || (G.crowns > 2500 && canMarry(f))) { if (canMarry(f) && G.crowns > 800) proposeTreaty(f, 'marriage'); else propose(f, 'alliance'); }
      else if (!hasTreaty(f, 'trade')) proposeTreaty(f, 'trade');
    }
  },
  /* One decision per morning: hunt a contract target, or head for the nearest friendly town. */
  decide() {
    const P = G.player;
    // run from anything too strong that is hunting us
    const threat = G.parties.find(p => p.chasing && hostileToPlayer(p) && partyPower(p) > playerPower() * 0.9 && U.dist(p, P) < 150);
    if (threat) { const safe = nearestTown(P, o => !hostile(o.owner, 'player') && o.kind !== 'keep'); if (safe) { P.goal = { type: 'town', id: safe.id }; P.tx = safe.x; P.ty = safe.y; G.running = true; return; } }
    // hungry: make for the nearest friendly town first
    if (G.food < alive().length * 2) { const t = nearestTown(P, o => !hostile(o.owner, 'player') && o.kind !== 'keep'); if (t) { P.goal = { type: 'town', id: t.id }; P.tx = t.x; P.ty = t.y; G.running = true; return; } }
    // campaign: go after the crisis whenever there is something we can beat
    if (this.campaignMode && G.crisis && G.crisis.active && G.food > alive().length * 4) {
      const foe = G.parties.filter(p => (p.faction === 'thehorde' || p.kind === 'pit') && !p.fleet && U.dist(p, P) < 450 && partyPower(p) < playerPower() * 0.6).sort((a, b) => U.dist(a, P) - U.dist(b, P))[0];
      if (foe) { P.goal = { type: 'party', id: foe.id }; P.tx = foe.x; P.ty = foe.y; G.running = true; return; }
    }
    const c = G.contracts.find(k => k.status === 'active' && k.targetId && partyById(k.targetId) && G.day - (k.botFrom || (k.botFrom = G.day)) < (k.patron ? 14 : 6));
    if (c) { const p = partyById(c.targetId); P.goal = { type: 'party', id: p.id }; P.tx = p.x; P.ty = p.y; G.running = true; return; }
    // escorts: ride beside the wagons
    const esc = G.contracts.find(k => k.status === 'active' && k.type === 'escort' && partyById(k.caravanId));
    if (esc) { const p = partyById(esc.caravanId); P.goal = { type: 'party', id: p.id }; P.tx = p.x; P.ty = p.y; G.running = true; return; }
    const del0 = G.contracts.find(k => k.status === 'active' && k.type === 'delivery'), d0 = del0 && townById(del0.destId);
    if (d0 && !hostile(d0.owner, 'player')) { P.goal = { type: 'town', id: d0.id }; P.tx = d0.x; P.ty = d0.y; G.running = true; return; }
    // no contract: hunt a weak brigand or beast band nearby for loot
    const prey = G.parties.filter(p => hostileToPlayer(p) && ['raiders', 'wolves'].includes(p.kind) && !p.fleet && U.dist(p, P) < 140 && partyPower(p) < playerPower() * 0.6).sort((a, b) => U.dist(a, P) - U.dist(b, P))[0];
    if (prey && G.food > alive().length * 5) { P.goal = { type: 'party', id: prey.id }; P.tx = prey.x; P.ty = prey.y; G.running = true; return; }
    const del = G.contracts.find(k => k.status === 'active' && k.type === 'delivery');
    const done = G.contracts.find(k => k.status === 'done');
    if (del && !done) { const d = townById(del.destId); if (d && !hostile(d.owner, 'player')) { P.goal = { type: 'town', id: d.id }; P.tx = d.x; P.ty = d.y; G.running = true; return; } }
    const t = done ? townById(done.townId) : U.pick(G.towns.filter(o => !hostile(o.owner, 'player') && o.kind !== 'keep' && U.dist(o, P) < 500).sort((a, b) => U.dist(a, P) - U.dist(b, P)).slice(0, 3));
    if (t) { P.goal = { type: 'town', id: t.id }; P.tx = t.x; P.ty = t.y; G.running = true; }
  },
  /* Play a whole campaign until an ending, a wipe-out, or the day limit. */
  campaign(seed, maxDays, opts) {
    opts = opts || {};
    const prevG = G;
    try {
      return Sim.seeded(seed, () => {
        const pd = typeof Game !== 'undefined' ? Game.pendingDiff : null; if (typeof Game !== 'undefined') Game.pendingDiff = opts.diff || 'forgiving';
        W.nextLayout = opts.layout || null; newGame('Campaign Bot'); W.nextLayout = null;
        if (typeof Game !== 'undefined') Game.pendingDiff = pd;
        if (opts.crisis) G.crisisType = opts.crisis;
        G.running = false; this.campaignMode = true;
        const S = this.stats = { towns: 0, hired: 0, taken: 0, paid: 0, sold: 0, bought: 0, cost: {}, since: {}, fights: 0, won: 0, fled: 0, wiped: false };
        let ending = null, peakRoster = 0, peakCrowns = 0;
        for (let h = 0; h < maxDays * 24 && !G.over; h++) {
          if (G.hour === 8) this.decide();
          const enc = tickHour();
          if (G.alert && G.alert.type === 'ending') { ending = G.alert.key; break; }
          if (G.alert) G.alert = null;
          peakRoster = Math.max(peakRoster, alive().length); peakCrowns = Math.max(peakCrowns, G.crowns);
          if (!enc) continue;
          if (enc.town) { G.running = false; G.player.goal = { type: 'town', id: enc.town.id, arrived: true }; G.player.tx = G.player.ty = null; this.townVisit(enc.town); continue; }
          if (enc.party) {
            const p = enc.party;
            if (!hostileToPlayer(p)) { p.ignoreUntil = hourAbs() + 24; continue; }
            if (outmatched(playerPower(), partyPower(p), 0.62) && enc.initiated) { p.ignoreUntil = hourAbs() + 12; S.fled++; continue; }
            S.fights++; const r = this.quickBattle(p); if (r === 'won') S.won++; if (r === 'wiped') { S.wiped = true; break; }
            G.running = false;
          }
        }
        const C = G.crisis || {};
        return { seed, layout: G.layout, ending, day: G.day, alive: alive().length > 0 && !G.over, roster: alive().length, peakRoster, crowns: Math.round(G.crowns), peakCrowns: Math.round(peakCrowns), renown: Math.round(G.renown || 0), crisis: C.type || G.crisisType, crisisWins: (C.playerWins || 0) + (C.pitsBurned || 0), crisisEnded: C.ended || null, wins: G.stats.wins, battles: G.stats.battles, deaths: G.stats.deaths, towns: MAJOR.map(f => G.towns.filter(t => t.owner === f).length), extinct: MAJOR.filter(f => !G.towns.some(t => t.owner === f)), bot: Object.assign({}, S, { cost: undefined, since: undefined }) };
      });
    } finally { this.campaignMode = false; G = prevG; if (G) { initTerrain(); buildRoadPaths(); } }
  },
  run(seed, days, opts) {
    opts = opts || {};
    const prevG = G;
    try {
      return Sim.seeded(seed, () => {
        const pd = typeof Game !== 'undefined' ? Game.pendingDiff : null; if (typeof Game !== 'undefined') Game.pendingDiff = 'forgiving';
        W.nextLayout = opts.layout || null; newGame('Bot Company'); W.nextLayout = null;
        if (typeof Game !== 'undefined') Game.pendingDiff = pd;
        G.crisisType = opts.crisis || 'none'; G.running = false;
        const S = this.stats = { towns: 0, hired: 0, taken: 0, paid: 0, sold: 0, bought: 0, cost: {}, since: {}, fights: 0, won: 0, fled: 0, wiped: false };
        for (let h = 0; h < days * 24 && !G.over; h++) {
          if (G.hour === 8) this.decide();
          const enc = tickHour();
          if (G.alert && G.alert.type !== 'ending') G.alert = null;
          if (!enc) continue;
          if (enc.town) { G.running = false; G.player.goal = { type: 'town', id: enc.town.id, arrived: true }; G.player.tx = G.player.ty = null; this.townVisit(enc.town); continue; }
          if (enc.party) {
            const p = enc.party;
            if (!hostileToPlayer(p)) { p.ignoreUntil = hourAbs() + 24; continue; }
            if (outmatched(playerPower(), partyPower(p), 0.62) && enc.initiated) { p.ignoreUntil = hourAbs() + 12; S.fled++; continue; }
            S.fights++; const r = this.quickBattle(p); if (r === 'won') S.won++; if (r === 'wiped') { S.wiped = true; break; }
            G.running = false;
          }
        }
        const fp = Sim.fingerprint(G);
        return Object.assign(fp, { crowns: Math.round(G.crowns), roster: alive().length, renown: Math.round(G.renown || 0), wins: G.stats.wins, battles: G.stats.battles, bot: Object.assign({}, S, { cost: undefined, since: undefined }), botHash: fnv(fp.hash + '|' + Math.round(G.crowns) + '|' + alive().map(m => m.id + ':' + m.level).join(',') + '|' + G.stats.wins) });
      });
    } finally { G = prevG; if (G) { initTerrain(); buildRoadPaths(); } }
  },
};

/* ---------- frame-time HUD ---------- */
const FrameHud = {
  samples: [], last: 0, on: false,
  start() {
    if (this.raf) return;
    const loop = now => { if (this.last) { this.samples.push(now - this.last); if (this.samples.length > 120) this.samples.shift(); } this.last = now; this.raf = requestAnimationFrame(loop); if (this.on && now - (this.drawn || 0) > 500) this.draw(); if (now - (this.checked || 0) > 4000) { this.checked = now; this.adapt(); } };
    this.raf = requestAnimationFrame(loop);
  },
  stats() {
    const s = this.samples.slice().sort((a, b) => a - b); if (!s.length) return { med: 0, p95: 0, fps: 0 };
    const med = s[Math.floor(s.length / 2)], p95 = s[Math.floor(s.length * 0.95)];
    return { med, p95, fps: Math.round(1000 / Math.max(1, med)) };
  },
  draw() {
    this.drawn = performance.now();
    const el = document.getElementById('fpsHud'); if (!el) return;
    const s = this.stats(), where = document.getElementById('battle').hidden ? (typeof OW3 !== 'undefined' && OW3.on ? 'map 3D' : 'map 2D') : (BattleUI.three ? 'battle 3D' : 'battle 2D');
    el.textContent = `${s.fps} fps · ${s.med.toFixed(1)} ms (95%: ${s.p95.toFixed(1)}) · ${where}${Prefs.perf ? ' · perf' : ''}`;
    el.className = 'fpshud ' + (s.med > 34 ? 'bad' : s.med > 20 ? 'meh' : 'ok');
  },
  /* Adaptive resolution: when the 3D view stays slow, render it at a lower resolution, in steps. */
  adapt() {
    if (this.samples.length < 60 || document.hidden) return;
    const { med } = this.stats();
    const inBattle = !document.getElementById('battle').hidden, R = inBattle ? (typeof BT3 !== 'undefined' && BT3.on && BT3) : (typeof OW3 !== 'undefined' && OW3.on && OW3);
    if (!R || !R.r) return;
    const k = inBattle ? 'bt' : 'ow'; this.scale = this.scale || { ow: 1, bt: 1 };
    if (med > 40 && this.scale[k] > 0.55) {
      this.scale[k] = Math.max(0.5, this.scale[k] * 0.75);
      R.r.setPixelRatio((Prefs.perf ? 1 : Math.min(R.phone ? 1.5 : 2, window.devicePixelRatio || 1)) * this.scale[k]); R.resize();
      this.samples = [];
      if (typeof UI !== 'undefined' && !this.told) { this.told = true; UI.toast('The 3D view is running slowly, so it now renders at a lower resolution. Performance mode and the 2D map in Settings are faster still.', 'world'); }
    }
  },
  set(on) { this.on = on; Prefs.fps = on; const el = document.getElementById('fpsHud'); if (el) el.hidden = !on; if (on) this.start(); },
};
