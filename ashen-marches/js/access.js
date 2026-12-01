'use strict';
/* Phase 9 accessibility and UX: full keyboard play of the map and of battles, screen-reader
   descriptions of the battle grid and the map, first-time tips for the newer systems (a tutorial
   mode you can switch off), and a "what changed" digest after a long stretch of travel. */

/* ---------- a live region for screen readers ---------- */
const SR = {
  el: null,
  say(text) {
    if (!this.el) this.el = document.getElementById('srLive');
    if (!this.el || !text) return;
    this.el.textContent = ''; setTimeout(() => { this.el.textContent = text; }, 30);
  },
};

/* ---------- describing the battle grid ---------- */
const COLS = 'ABCDEFGHIJKLMNOP';
const tileName = (x, y) => `${COLS[x]}${y + 1}`;
function describeTile(x, y) {
  const B = Battle.B; if (!B) return '';
  const t = tileAt(x, y); if (!t) return '';
  const bits = [tileName(x, y), t.t === 'cover' ? 'barricade' : t.t];
  if (t.lv) bits.push('high ground');
  if (t.fire) bits.push('burning');
  const o = unitAt(x, y);
  if (o && !o.gone && (o.team !== 'E' || playerSees(o))) {
    bits.push(`${o.team === 'P' ? 'your soldier' : o.team === 'A' ? 'ally' : 'enemy'} ${o.full}, ${Math.max(0, o.hp)} of ${o.mhp} health`);
    const u = B.active;
    if (u && u.team === 'P' && isFoe(u, o) && B.phase === 'P') {
      const abil = u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill);
      if (abil && canTarget(u, o, abil)) bits.push(`${hitChance(u, o, abil).v} percent to hit with ${ABILITIES[abil].name}`);
      else bits.push('out of reach');
      const arc = typeof facingArc === 'function' ? facingArc(o, u) : null;
      if (arc === 'rear') bits.push('you are behind them'); else if (arc === 'side') bits.push('you are on their flank');
    }
  } else if (B.reach && B.reach.has && B.reach.has(x + ',' + y)) bits.push('you can move here');
  return bits.join(', ');
}
function describeBattle() {
  const B = Battle.B; if (!B) return '';
  const u = B.active, P = live('P').filter(o => !o.noncombat).length, E = live('E').filter(o => !o.noncombat).length;
  const head = B.phase === 'D' ? 'Deployment.' : `Round ${B.round}.`;
  const turn = u ? (u.team === 'P' && B.phase === 'P' ? `Your turn: ${u.full} at ${tileName(u.x, u.y)}, ${u.hp} of ${u.mhp} health.` : `${u.full} is acting.`) : '';
  return `${head} ${turn} ${P} of yours and ${E} enemies standing. Weather: ${B.weather}${B.night ? ', night' : ''}. Arrow keys move the cursor, ${keyLabel('act')} acts on it, ${keyLabel('endTurn')} ends the turn.`;
}
const keyLabel = a => { const k = Settings.key(a); return k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k; };

/* ---------- keyboard battles: a grid cursor ---------- */
const BattleKeys = {
  init() {
    if (this.on) return; this.on = true;
    window.addEventListener('keydown', e => {
      const B = Battle.B;
      if (!B || B.over || document.getElementById('battle').hidden || !document.getElementById('modal').hidden) return;
      if (typeof BT3 !== 'undefined' && BT3.free) return;
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (dir) {
        e.preventDefault();
        const c = B.kc || (B.active ? { x: B.active.x, y: B.active.y } : { x: 0, y: 0 });
        B.kc = { x: U.clamp(c.x + dir[0], 0, B.w - 1), y: U.clamp(c.y + dir[1], 0, B.h - 1) };
        B.hover = { x: B.kc.x, y: B.kc.y };
        BattleUI.refresh();
        SR.say(describeTile(B.kc.x, B.kc.y));
        return;
      }
      if (Settings.is(e, 'act') && B.kc) { e.preventDefault(); playerClick(B.kc.x, B.kc.y); setTimeout(() => SR.say(describeBattle()), 250); return; }
      if (Settings.is(e, 'describe')) { e.preventDefault(); SR.say(describeBattle()); }
      if (Settings.is(e, 'torch')) { e.preventDefault(); playerTorch(); }
      if (Settings.is(e, 'undo')) { e.preventDefault(); undoMove(); }
    });
  },
  /* Called whenever the active unit changes: jump the cursor to them and describe the turn. */
  turn() {
    const B = Battle.B; if (!B) return;
    const u = B.active;
    if (u && u.team === 'P' && B.phase === 'P' && B.kcFor !== u) { B.kcFor = u; B.kc = { x: u.x, y: u.y }; SR.say(describeBattle()); }
    const cv = document.getElementById(BattleUI.three ? 'bt3' : 'btCanvas');
    if (cv) cv.setAttribute('aria-label', 'Battle grid. ' + describeBattle());
  },
};

/* ---------- keyboard map: step travel and town cycling ---------- */
const MapKeys = {
  idx: -1,
  init() {
    if (this.on) return; this.on = true;
    window.addEventListener('keydown', e => {
      if (!G || G.over || UI.isOpen() || !document.getElementById('battle').hidden || document.activeElement.tagName === 'INPUT') return;
      const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (dir) { e.preventDefault(); this.step(dir); return; }
      if (Settings.is(e, 'nextTown')) { e.preventDefault(); this.cycle(1); }
      else if (Settings.is(e, 'prevTown')) { e.preventDefault(); this.cycle(-1); }
      else if (Settings.is(e, 'act') && this.sel) { e.preventDefault(); OW.click(null, { town: this.sel }); SR.say(`Travelling to ${this.sel.name}.`); }
      else if (Settings.is(e, 'describe')) { e.preventDefault(); SR.say(describeMap()); }
    });
  },
  step(dir) {
    const P = G.player, d = 40;
    OW.click({ x: P.x + dir[0] * d, y: P.y + dir[1] * d }, null);
    SR.say(`Marching ${dir[0] > 0 ? 'east' : dir[0] < 0 ? 'west' : dir[1] > 0 ? 'south' : 'north'}. ${describeMap(true)}`);
  },
  cycle(k) {
    const towns = G.towns.slice().sort((a, b) => U.dist(a, G.player) - U.dist(b, G.player)).slice(0, 12);
    this.idx = (this.idx + k + towns.length) % towns.length;
    this.sel = towns[this.idx];
    const t = this.sel;
    OW.cam.x = t.x; OW.cam.y = t.y; OW.cam.follow = false;
    if (typeof OW3 !== 'undefined' && OW3.on) { OW3.cam.x = t.x; OW3.cam.z = t.y; OW3.cam.follow = false; }
    SR.say(`${t.name}, ${TOWN_KINDS[t.kind].label || t.kind}, held by ${FACTIONS[t.owner].name}, ${Math.round(U.dist(t, G.player))} paces away${t.siege ? ', under siege' : ''}${hostile(t.owner, 'player') ? ', hostile' : ''}. Press ${keyLabel('act')} to travel there.`);
    UI.toast(`Selected: ${t.name} (${keyLabel('act')} to travel)`, 'world');
  },
};
function describeMap(short) {
  if (!G) return '';
  const P = G.player, near = nearestTown(P);
  const threats = G.parties.filter(p => OW.visible(p) && hostileToPlayer(p) && U.dist(p, P) < 140);
  const where = near ? `Nearest town ${near.name}, ${Math.round(U.dist(near, P))} paces.` : '';
  const goal = P.goal && P.goal.type === 'town' ? ` Heading for ${townById(P.goal.id).name}.` : '';
  const danger = threats.length ? ` ${threats.length} hostile band${threats.length > 1 ? 's' : ''} nearby: ${threats.slice(0, 3).map(p => p.name).join(', ')}.` : ' No hostile bands in sight.';
  if (short) return where + danger;
  return `Day ${G.day}, hour ${G.hour}. ${G.running ? 'Travelling.' : 'Stopped.'} ${where}${goal}${danger} ${G.crowns} crowns, ${alive().length} mercenaries. Arrow keys march, ${keyLabel('prevTown')} and ${keyLabel('nextTown')} pick a town, ${keyLabel('act')} travels to it, ${keyLabel('pause')} pauses.`;
}

/* ---------- first-time tips: a tutorial mode for the newer systems ---------- */
const TIPS = {
  camp: ['Making camp', 'Pick sentries, a teacher and a pupil, a meal and whether to tend the wounded, then make camp. Friends and rivals may want to talk by the fire.'],
  council: ['Captain and council', 'Your captain gives the whole company resolve in battle; if they die, an heir takes over. Seat veterans (level 3+) on the council: marshal, steward, spymaster and chaplain each give a lasting bonus.'],
  ship: ['Your ship', 'Sail from the market of any harbour town. At sea no patrol can search your wagons, but corsairs and enemy war fleets may board you: those fights happen on two decks joined by planks.'],
  battle9: ['Battle tools', 'Tiles behind an enemy (orange) give +10 to hit. Undo takes back a plain move. Torch sets bridges, planks, masts and houses alight. The weather can change mid-battle, and a cornered captain makes a last stand.'],
  invasion: ['The Skarn Reavers', 'Fleets of longships sail in from the north and land on the coast. Intercept them at sea with your ship, or fight them ashore. Their jarl carries a legendary hoard.'],
  house: ['Vassal houses', 'A veteran raised to a house rules one of your towns for good: tribute every day, a garrison that grows to 12, and loyalty that never slips.'],
  keys: ['Keyboard play', 'On the map: arrow keys march, [ and ] pick a town, C travels there, H describes the surroundings. In battle: arrow keys move a cursor, C acts on it, H describes the battle.'],
};
const Tips = {
  seen() { try { return JSON.parse(localStorage.getItem('ashen-tips') || '{}'); } catch (e) { return {}; } },
  mark(k) { try { const s = this.seen(); s[k] = 1; localStorage.setItem('ashen-tips', JSON.stringify(s)); } catch (e) { /* ignore */ } },
  reset() { try { localStorage.removeItem('ashen-tips'); } catch (e) { /* ignore */ } },
  enabled() { return Prefs.tips !== false; },
  show(k, force) {
    const T = TIPS[k]; if (!T || (!force && (!this.enabled() || this.seen()[k]))) return false;
    const dg = document.getElementById('digest'); if (dg && !dg.hidden && !force) return false; // one card at a time; try again later
    this.mark(k);
    const box = document.getElementById('tipCard'); if (!box) return false;
    box.innerHTML = `<div class="row sb"><b>${U.esc(T[0])}</b><button class="btn tiny ghost" id="tipX" aria-label="Dismiss tip">×</button></div><p class="sm">${U.esc(T[1])}</p><button class="btn tiny ghost" id="tipOff">Turn tips off</button>`;
    box.hidden = false;
    document.getElementById('tipX').onclick = () => { box.hidden = true; };
    document.getElementById('tipOff').onclick = () => { Prefs.tips = false; Settings.save(); box.hidden = true; };
    clearTimeout(this.tm); this.tm = setTimeout(() => { box.hidden = true; }, 20000);
    SR.say(T[0] + '. ' + T[1]);
    return true;
  },
};

/* ---------- "what changed" digest after a long wait ---------- */
const Digest = {
  snap: null, wasRunning: false,
  take() {
    if (!G) return null;
    const owners = {}; for (const t of G.towns) owners[t.id] = t.owner;
    const prices = {}; for (const g of GOOD_KEYS) prices[g] = avgPrice(g);
    return { day: G.day, crowns: G.crowns, owners, diplo: Object.assign({}, G.diplo), roster: alive().map(m => m.id), wevent: G.wevent ? G.wevent.key + (G.wevent.active ? 1 : 0) : '', inv: G.invasion ? (G.invasion.active ? 1 : 2) : 0, crisis: G.crisis ? (G.crisis.active ? 1 : 2) : 0, prices, logN: (G.log || []).length, renown: G.renown || 0 };
  },
  /* Differences between the snapshot and now, as short lines. */
  lines(a) {
    const out = [], b = this.take();
    if (!a || !b) return out;
    for (const t of G.towns) if (a.owners[t.id] && a.owners[t.id] !== t.owner) out.push(`${t.name} changed hands: ${FACTIONS[a.owners[t.id]].short} → ${FACTIONS[t.owner].short}.`);
    for (const k in G.diplo) if (a.diplo[k] && a.diplo[k] !== G.diplo[k]) { const [x, y] = k.split('|'); out.push(`${FACTIONS[x].short} and ${FACTIONS[y].short}: ${a.diplo[k]} → ${G.diplo[k]}.`); }
    const gone = a.roster.filter(id => !alive().some(m => m.id === id));
    if (gone.length) out.push(`${gone.length} of the company ${gone.length > 1 ? 'are' : 'is'} gone.`);
    const joined = alive().filter(m => !a.roster.includes(m.id)).length;
    if (joined) out.push(`${joined} new recruit${joined > 1 ? 's' : ''} joined.`);
    if (b.wevent !== a.wevent && G.wevent) out.push(G.wevent.active ? `New world event: ${WORLD_EVENTS[G.wevent.key].name}.` : `${WORLD_EVENTS[G.wevent.key].name} has ended.`);
    if (b.inv !== a.inv) out.push(b.inv === 1 ? 'The Skarn Reavers have invaded!' : 'The Reaver invasion is over.');
    if (b.crisis !== a.crisis) out.push(b.crisis === 1 ? 'A great crisis has begun.' : 'The crisis is over.');
    const dc = G.crowns - a.crowns; if (Math.abs(dc) >= 20) out.push(`Treasury ${dc > 0 ? '+' : ''}${dc} crowns (now ${G.crowns}).`);
    for (const g of GOOD_KEYS) { const r = b.prices[g] / Math.max(1, a.prices[g]); if (r > 1.2 || r < 0.83) out.push(`${GOODS[g].name} ${r > 1 ? 'up' : 'down'} ${Math.round(Math.abs(r - 1) * 100)}% across the Marches.`); }
    if ((G.renown || 0) - a.renown >= 5) out.push(`Renown +${Math.round(G.renown - a.renown)}.`);
    return out;
  },
  poll() {
    if (!G) { this.snap = null; return; }
    if (!this.snap || this.snap.day > G.day) this.snap = this.take();
    if (this.wasRunning && !G.running) {
      const days = G.day - this.snap.day;
      if (days >= 3 && Prefs.digest !== false) this.show(days);
      this.snap = this.take();
    }
    if (!G.running && !this.wasRunning && G.day !== this.snap.day && !Battle.B) this.snap = this.take();
    this.wasRunning = !!G.running;
  },
  show(days) {
    const ls = this.lines(this.snap); if (!ls.length) return;
    const box = document.getElementById('digest'); if (!box) return;
    box.innerHTML = `<div class="row sb"><b>While you travelled (${days} days)</b><button class="btn tiny ghost" id="dgX" aria-label="Dismiss">×</button></div><ul class="sm">${ls.slice(0, 8).map(l => `<li>${U.esc(l)}</li>`).join('')}</ul>${ls.length > 8 ? `<div class="dim sm">…and ${ls.length - 8} more in the log.</div>` : ''}`;
    const tc = document.getElementById('tipCard'); if (tc) tc.hidden = true;
    box.hidden = false; this.last = ls;
    document.getElementById('dgX').onclick = () => { box.hidden = true; };
    clearTimeout(this.tm); this.tm = setTimeout(() => { box.hidden = true; }, 25000);
    SR.say(`While you travelled ${days} days: ` + ls.slice(0, 5).join(' '));
  },
};

/* ---------- wiring ---------- */
function accessInit() {
  BattleKeys.init(); MapKeys.init();
  setInterval(() => {
    try {
      Digest.poll();
      const mc = document.getElementById(typeof OW3 !== 'undefined' && OW3.on ? 'map3' : 'map');
      if (mc && G && G.hour !== Digest.lastLabelHour) { Digest.lastLabelHour = G.hour; mc.setAttribute('aria-label', 'Overworld map. ' + describeMap()); }
      if (G && G.invasion && G.invasion.active) Tips.show('invasion');
    } catch (e) { /* never let the helpers break the game */ }
  }, 400);
  // first-time tips hang off the screens they explain
  const wrap = (obj, fn, key) => { const o = obj[fn]; obj[fn] = function (...a) { const r = o.apply(this, a); setTimeout(() => Tips.show(key), 50); return r; }; };
  wrap(Camp, 'open', 'camp'); wrap(Council, 'open', 'council');
  const hb = harbourBox; window.harbourBox = function (t) { const h = hb(t); if (h) setTimeout(() => Tips.show('ship'), 50); return h; };
  BattleHooks.onTurn = () => BattleKeys.turn();
  const ob = BattleUI.open; BattleUI.open = function (...a) { const r = ob.apply(this, a); setTimeout(() => { Tips.show('battle9'); BattleKeys.turn(); }, 300); return r; };
  // the battle log is read out to screen readers as it fills
  const rl = BattleUI.renderLog; BattleUI.renderLog = function (...a) { const r = rl.apply(this, a); const B = Battle.B; if (B && B.log[0] && B.log[0] !== this.lastSaid) { this.lastSaid = B.log[0]; SR.say(B.log[0]); } return r; };
  setTimeout(() => Tips.show('keys'), 4000);
  setTimeout(() => { FrameHud.start(); if (Prefs.fps) FrameHud.set(true); }, 600);
}
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', accessInit); else accessInit();
