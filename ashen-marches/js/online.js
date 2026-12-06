'use strict';
/* Online duels: two players who have the game open at the same time meet in a lobby, one challenges
   the other, and their companies fight a live tactical battle.

   How it works. The challenger's game is the HOST: it runs the real battle engine, with its own
   company as team P and the opponent's company (sent over as unit records) as team E. When an E
   soldier's turn comes, the host waits for the opponent's commands instead of running the AI. The
   opponent's game is the GUEST: it builds a mirror of the battle (its own company on the left as
   team P), never runs the engine, sends what its player clicks as commands, and redraws from the
   absolute state the host streams back after every change. Messages can drop, so every snapshot is
   complete, the host repeats them on a heartbeat, and commands carry a sequence number.

   Duels are friendly sparring: nobody dies, wounds heal afterwards, and the result goes on a
   shared board of recent duels. The page reaches other players through the claude.ai `room`
   capability (and the board through `db`); where neither is available, the Duel button stays
   hidden. `?mockroom` in the address swaps in a loopback room between tabs of one browser, for tests. */

const DUEL_TOPICS = ['duel.challenge', 'duel.answer', 'duel.roster', 'duel.init', 'duel.snap', 'duel.cmd', 'duel.end', 'duel.need'];

/* ---------- a loopback room for local tests (two tabs of one browser) ---------- */
function mockRoom(channel) {
  const me = Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel('ashen-room-' + channel);
  const listeners = {}, peerCbs = [], others = new Map(); let pres = {};
  const sender = (peer, isMe) => ({ peer, by: null, isMe, sameTab: isMe, kind: 'viewer', guest: false });
  const peers = () => [Object.assign(sender(me, true), { presence: pres, updatedAt: Date.now() }), ...others.values()];
  const tellPeers = () => { const ps = peers(); for (const f of peerCbs) f({ peers: ps, joined: [], left: [], updated: [] }); };
  const fire = (room, topic, data, peer, isMe) => { for (const f of listeners[room + '|' + topic] || []) f(Object.assign(sender(peer, isMe), { topic, data })); };
  ch.onmessage = e => {
    const m = e.data;
    if (m.type === 'emit') { if (Math.random() < (window.__dropRate || 0)) return; fire(m.room, m.topic, m.data, m.peer, false); }
    if (m.type === 'pres') { others.set(m.peer, Object.assign(sender(m.peer, false), { presence: m.pres, updatedAt: Date.now() })); tellPeers(); if (m.hello) ch.postMessage({ type: 'pres', peer: me, pres }); }
    if (m.type === 'bye') { others.delete(m.peer); tellPeers(); }
  };
  addEventListener('pagehide', () => ch.postMessage({ type: 'bye', peer: me }));
  const make = room => ({
    name: room,
    emit: async (topic, data) => { const d = JSON.parse(JSON.stringify(data ?? null)); ch.postMessage({ type: 'emit', room, topic, data: d, peer: me }); fire(room, topic, d, me, true); },
    on: (topic, f) => { const k = room + '|' + topic; (listeners[k] = listeners[k] || []).push(f); return () => { listeners[k] = listeners[k].filter(x => x !== f); }; },
    presence: async p => { pres = Object.assign({}, pres, p); ch.postMessage({ type: 'pres', peer: me, pres }); tellPeers(); },
    peers, onPeers: f => { peerCbs.push(f); setTimeout(tellPeers, 0); return () => {}; },
    connected: () => true, onConnection: f => { setTimeout(() => f(true), 0); return () => {}; }, leave: async () => {},
  });
  const lobby = make('');
  lobby.join = async name => make(name);
  ch.postMessage({ type: 'pres', peer: me, pres, hello: true });
  return lobby;
}

/* ---------- small helpers ---------- */
const DUEL_FLAGS = ['gone', 'downed', 'dead', 'fleeing', 'moved', 'acted', 'done', 'waited', 'hidden'];
const DUEL_ST = ['stunned', 'wavering', 'shieldwall', 'spearwall', 'riposte', 'pinned', 'indomitable'];
const UNIT_STATIC = ['id', 'team', 'name', 'full', 'kind', 'troop', 'doll', 'weapon', 'shield', 'abil', 'mhp', 'melee', 'ranged', 'def', 'resolve', 'move', 'armor', 'helm', 'shieldDef', 'mfat', 'init', 'mounted', 'perks', 'traits', 'noncombat', 'leader', 'wmult', 'whit', 'gref'];
const cleanText = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').slice(0, n || 40);
const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
/* Split a list into messages that stay well under the room's 4 KiB limit. */
function chunked(items, max) {
  const out = []; let cur = [];
  for (const it of items) { cur.push(it); if (JSON.stringify(cur).length > (max || 2800)) { cur.pop(); if (cur.length) out.push(cur); cur = [it]; } }
  if (cur.length) out.push(cur);
  return out;
}
const tileKey = t => JSON.stringify(t, (k, v) => k === 'v' ? undefined : v);
const packTile = t => JSON.parse(JSON.stringify(t, (k, v) => k === 'v' ? Math.round(v * 100) / 100 : typeof v === 'number' ? Math.round(v * 100) / 100 : v));

const Online = {
  room: null, db: null, ready: false, peers: [], recent: [], duel: null, pending: null, invite: null,

  async init() {
    let room = null;
    const mock = /[?&]mockroom=([a-z0-9-]{1,32})/.exec(location.search);
    try {
      if (mock && typeof BroadcastChannel !== 'undefined') room = mockRoom(mock[1]);
      else if (window.claude && window.claude.use) room = await window.claude.use('room');
    } catch (e) { room = null; }
    if (!room) return false;
    this.room = room; this.ready = true;
    room.onPeers(ch => { this.peers = ch.peers; this.rerender(); this.watchOpponent(); }, () => { this.ready = false; this.showButton(); });
    room.on('duel.challenge', m => this.onChallenge(m));
    room.on('duel.answer', m => this.onAnswer(m));
    this.showButton();
    this.setPresence();
    setInterval(() => this.setPresence(), 20000);
    if (!mock && window.claude && window.claude.use) {
      try {
        this.db = await window.claude.use('db');
        if (this.db) this.db.collection('duels').orderBy('at', 'desc').limit(12).onSnapshot(s => { this.recent = s.docs.map(d => d.data()).filter(Boolean); this.rerender(); }, () => { this.db = null; });
      } catch (e) { this.db = null; }
    }
    return true;
  },
  myPeer() { const p = this.room && this.room.peers().find(x => x.sameTab); return p ? p.peer : null; },
  showButton() { const b = document.getElementById('btnOnline'); if (b) b.hidden = !this.ready; },
  status() { return this.duel ? 'duel' : (G && !document.getElementById('battle').hidden) ? 'busy' : 'idle'; },
  setPresence() {
    if (!this.room || !G) return;
    this.room.presence({ company: cleanText(G.company, 40), mercs: alive().length, power: Math.round(playerPower()), status: this.status(), v: 12 }).catch(() => {});
  },
  canDuel() { return G && !G.over && document.getElementById('battle').hidden && !this.duel && alive().filter(m => !m.reserve).length >= 1; },

  /* ---------- the lobby panel ---------- */
  open() { this.setPresence(); UI.open(c => this.render(c), { cls: 'small' }); this.panel = true; },
  rerender() { if (this.panel && UI.isOpen() && document.getElementById('olList')) UI.rerender(); },
  render(c) {
    c.innerHTML = `<h2>Online duels</h2>
      <p class="dim sm">Challenge another captain who has the game open right now. Your company fights theirs in a live battle: you each command your own soldiers in turn. Duels are friendly: nobody dies and wounds heal afterwards.</p>
      <div class="pbox sm" id="olMe"></div>
      <h3>Captains here now</h3><div class="items" id="olList"></div>
      <h3>Recent duels</h3><div class="sm" id="olRecent"></div>
      <div class="row end"><button class="btn" id="olClose">Close</button></div>`;
    const me = c.querySelector('#olMe'); me.textContent = `You: ${G.company} · ${alive().length} mercenaries · strength ${Math.round(playerPower())}`;
    const list = c.querySelector('#olList');
    const others = this.peers.filter(p => !p.isMe && p.kind === 'viewer' && p.presence && p.presence.v === 12);
    if (!others.length) { const d = document.createElement('div'); d.className = 'dim sm'; d.textContent = this.pending ? 'Waiting for an answer…' : 'Nobody else has the game open at the moment. Share the page with a friend, and when they open it they appear here.'; list.append(d); }
    for (const p of others) {
      const row = document.createElement('div'); row.className = 'item';
      const who = document.createElement('span'); const b = document.createElement('b'); b.textContent = cleanText(p.presence.company, 40) || 'A company';
      const info = document.createElement('span'); info.className = 'dim sm'; info.textContent = ` · ${+p.presence.mercs || 0} mercenaries · strength ${+p.presence.power || 0}${p.guest ? ' · guest' : ''} · ${p.presence.status === 'idle' ? 'free' : p.presence.status === 'duel' ? 'in a duel' : 'busy'}`;
      who.append(b, info);
      const btn = document.createElement('button'); btn.className = 'btn tiny primary'; btn.textContent = this.pending && this.pending.to === p.peer ? 'Waiting…' : 'Challenge';
      btn.disabled = !!this.pending || p.presence.status !== 'idle' || !this.canDuel();
      btn.onclick = () => { this.challenge(p.peer); UI.rerender(); };
      row.append(who, btn); list.append(row);
    }
    const rec = c.querySelector('#olRecent');
    if (!this.recent.length) rec.textContent = this.db ? 'No duels yet.' : 'The board of recent duels is not available here.';
    for (const r of this.recent) {
      const d = document.createElement('div');
      const w = r.winner === 'host' ? r.host : r.guest, l = r.winner === 'host' ? r.guest : r.host;
      d.textContent = `${cleanText(w, 40)} beat ${cleanText(l, 40)} in ${+r.rounds || 0} rounds`;
      rec.append(d);
    }
    c.querySelector('#olClose').onclick = () => { this.panel = false; UI.closeAll(); };
  },

  /* ---------- challenges ---------- */
  challenge(peer) {
    if (!this.canDuel() || this.pending) return false;
    const code = 'duel-' + Math.random().toString(36).slice(2, 10);
    this.pending = { to: peer, code, at: Date.now() };
    this.room.emit('duel.challenge', { to: peer, code, company: cleanText(G.company, 40), mercs: alive().length }).catch(() => {});
    setTimeout(() => { if (this.pending && this.pending.code === code) { this.pending = null; UI.toast('No answer to your challenge.'); this.rerender(); } }, 45000);
    return code;
  },
  onChallenge(m) {
    const d = m.data || {};
    if (m.isMe || d.to !== this.myPeer() || typeof d.code !== 'string' || !/^duel-[a-z0-9]{4,12}$/.test(d.code)) return;
    if (!this.canDuel() || this.invite) { this.room.emit('duel.answer', { to: m.peer, code: d.code, accept: false, why: 'busy' }).catch(() => {}); return; }
    this.invite = { from: m.peer, code: d.code, company: cleanText(d.company, 40) || 'A company' };
    this.showInvite();
  },
  showInvite() {
    let el = document.getElementById('duelInvite');
    if (!el) { el = document.createElement('div'); el.id = 'duelInvite'; el.className = 'duel-invite'; el.setAttribute('role', 'alertdialog'); document.body.append(el); }
    el.innerHTML = '<b class="di-t"></b><div class="dim sm">A friendly duel: nobody dies, wounds heal afterwards.</div><div class="row end"><button class="btn tiny" id="diNo">Decline</button><button class="btn tiny primary" id="diYes">Fight</button></div>';
    el.querySelector('.di-t').textContent = `${this.invite.company} challenges you to a duel`;
    el.hidden = false;
    el.querySelector('#diYes').onclick = () => this.accept();
    el.querySelector('#diNo').onclick = () => this.decline();
    if (typeof Sfx !== 'undefined') Sfx.play('horn');
    clearTimeout(this.inviteT); this.inviteT = setTimeout(() => this.decline(), 40000);
  },
  hideInvite() { const el = document.getElementById('duelInvite'); if (el) el.hidden = true; clearTimeout(this.inviteT); },
  decline() { if (!this.invite) return; this.room.emit('duel.answer', { to: this.invite.from, code: this.invite.code, accept: false }).catch(() => {}); this.invite = null; this.hideInvite(); },
  async accept() {
    const inv = this.invite; if (!inv) return false;
    this.invite = null; this.hideInvite();
    if (!this.canDuel()) { this.room.emit('duel.answer', { to: inv.from, code: inv.code, accept: false, why: 'busy' }).catch(() => {}); return false; }
    UI.closeAll(); G.running = false;
    this.room.emit('duel.answer', { to: inv.from, code: inv.code, accept: true, company: cleanText(G.company, 40) }).catch(() => {});
    await this.startGuest(inv);
    return true;
  },
  onAnswer(m) {
    const d = m.data || {}, P = this.pending;
    if (m.isMe || d.to !== this.myPeer() || !P || d.code !== P.code || m.peer !== P.to) return;
    this.pending = null;
    if (!d.accept) { UI.toast(d.why === 'busy' ? 'That captain is busy right now.' : 'Your challenge was declined.'); this.rerender(); return; }
    this.startHost(P, cleanText(d.company, 40) || 'A company');
  },

  /* ---------- the host: runs the battle ---------- */
  async startHost(P, foeName) {
    const room = await this.room.join(P.code).catch(() => null);
    if (!room) { UI.toast('Could not open the duel.'); return; }
    this.panel = false; UI.closeAll(); G.running = false;
    const D = this.duel = { role: 'host', code: P.code, room, opp: P.to, foeName, n: 0, lastCmd: 0, seen: Date.now(), tiles0: null };
    UI.toast(`${foeName} accepts. Waiting for their company…`);
    room.on('duel.roster', m => this.onRoster(m));
    room.on('duel.cmd', m => this.onCmd(m));
    room.on('duel.need', m => { if (!m.isMe && m.peer === D.opp) { D.seen = Date.now(); this.sendInit(); } });
    this.setPresence();
    D.giveUp = setTimeout(() => { if (this.duel === D && !D.started) { UI.toast('The other captain never sent their company.'); this.leave(); } }, 30000);
  },
  onRoster(m) {
    const D = this.duel; if (!D || D.role !== 'host' || m.isMe || m.peer !== D.opp) return;
    D.seen = Date.now();
    const d = m.data || {}; if (d.code !== D.code || !Array.isArray(d.units)) return;
    D.roster = D.roster || {}; for (const [i, u] of d.units) if (intIn(i, 0, 11)) D.roster[i] = u;
    if (D.started || Object.keys(D.roster).length < d.of) return;
    const units = [];
    for (let i = 0; i < d.of; i++) { const u = this.foeUnit(D.roster[i], i); if (u) units.push(u); }
    if (!units.length) return;
    D.started = true; clearTimeout(D.giveUp);
    this.runHostBattle(units);
  },
  /* An opponent's soldier, rebuilt from what their game sent, with every number checked. */
  foeUnit(s, i) {
    if (!s || typeof s !== 'object') return null;
    const num = (v, lo, hi, def) => Number.isFinite(+v) ? U.clamp(+v, lo, hi) : def;
    const weapon = ITEMS[s.weapon] && ITEMS[s.weapon].slot === 'weapon' ? s.weapon : 'club';
    const shield = s.shield && ITEMS[s.shield] && ITEMS[s.shield].slot === 'shield' ? s.shield : null;
    const perks = (Array.isArray(s.perks) ? s.perks : []).filter(p => typeof PERKS !== 'undefined' && PERKS[p]).slice(0, 12);
    const traits = (Array.isArray(s.traits) ? s.traits : []).filter(t => TRAITS[t]).slice(0, 4);
    const doll = s.doll && typeof s.doll === 'object' ? JSON.parse(JSON.stringify(s.doll, (k, v) => typeof v === 'string' ? cleanText(v, 24) : v)) : newLook('human', 'bandit');
    const mhp = num(s.mhp, 20, 200, 60);
    return {
      id: 'g' + i, team: 'E', name: cleanText(s.name, 20) || 'Rival', full: cleanText(s.full, 40) || 'Rival', kind: 'human', gref: num(s.gref, 0, 1e9, 0),
      hp: num(s.hp, 1, mhp, mhp), mhp, melee: num(s.melee, 10, 130, 50), ranged: num(s.ranged, 10, 130, 40), def: num(s.def, 0, 60, 5), resolve: num(s.resolve, 10, 130, 45),
      move: num(s.move, 2, 7, 4), armor: num(s.armor, 0, 40, 5), helm: num(s.helm, 0, 30, 0), shieldDef: shield ? num(s.shieldDef, 0, 30, 0) : 0, mfat: num(s.mfat, 40, 160, 100), fat: 0,
      init: num(s.init, 40, 160, 95), weapon, shield, perks, traits, friends: [], doll, abil: abilitiesFor(weapon, shield, perks), st: {}, xp: 0, kills: 0, hits: 0,
      wmult: num(s.wmult, 0.5, 2, 1), whit: num(s.whit, -20, 30, 0),
    };
  },
  runHostBattle(foes) {
    const D = this.duel;
    D.hpBefore = alive().map(m => [m.id, m.hp, m.injuries.slice()]);
    const party = { id: -77, kind: 'raiders', faction: 'bandits', x: G.player.x, y: G.player.y, strength: foes.length, name: D.foeName, duel: true };
    const terrain = U.pick(['plains', 'forest', 'hills', 'road', 'ruins']);
    const done = Battle.start({ party, initiated: true, terrain, duel: true, foeUnits: foes, noAmbush: true, night: false });
    const B = Battle.B; B.duel = true; B.host = true;
    document.getElementById('btTitle').textContent = `Duel with ${D.foeName}`;
    blog(`A friendly duel with ${D.foeName}. Their soldiers move when their captain gives the order.`);
    D.tiles0 = B.tiles.map(r => r.map(tileKey));
    this.sendInit();
    D.beat = setInterval(() => this.heartbeat(), 1500);
    done.then(res => this.hostFinished(res));
  },
  sendInit() {
    const D = this.duel, B = Battle.B; if (!D || D.role !== 'host' || !B || !B.duel) return;
    const rows = B.tiles.map((r, y) => [y, r.map(packTile)]), units = B.units.map((u, i) => [i, this.unitStatic(u)]);
    const tparts = chunked(rows), uparts = chunked(units), of = 1 + tparts.length + uparts.length;
    const R = D.room;
    R.emit('duel.init', { code: D.code, part: 0, of, meta: { w: B.w, h: B.h, terrain: B.terrain, weather: B.weather, host: cleanText(G.company, 40), units: B.units.length } }).catch(() => {});
    tparts.forEach((p, i) => R.emit('duel.init', { code: D.code, part: 1 + i, of, rows: p }).catch(() => {}));
    uparts.forEach((p, i) => R.emit('duel.init', { code: D.code, part: 1 + tparts.length + i, of, units: p }).catch(() => {}));
    D.sentUnits = B.units.length;
    this.snapNow();
  },
  unitStatic(u) { const o = {}; for (const k of UNIT_STATIC) if (u[k] !== undefined) o[k] = u[k]; return o; },
  snapshot() {
    const D = this.duel, B = Battle.B;
    const idx = new Map(B.units.map((u, i) => [u, i]));
    const tc = [];
    B.tiles.forEach((r, y) => r.forEach((t, x) => { if (D.tiles0 && tileKey(t) !== D.tiles0[y][x]) tc.push([x, y, packTile(t)]); }));
    const s = {
      code: D.code, n: ++D.n, r: B.round, ph: B.over ? 'over' : B.phase, a: B.active ? idx.get(B.active) ?? -1 : -1, busy: !!B.busy,
      q: (B.queue || []).map(u => idx.get(u)), qi: B.qi || 0, lost: B.lost, nu: B.units.length,
      u: B.units.map(u => [u.x, u.y, Math.max(0, Math.round(u.hp)), Math.round(u.mor ?? 50), Math.round(u.fat || 0), DUEL_FLAGS.reduce((a, f, i) => a | (u[f] ? 1 << i : 0), 0), DUEL_ST.reduce((a, f, i) => a | (u.st && u.st[f] ? 1 << i : 0), 0)]),
      log: B.log.slice(0, 6), tc: tc.slice(0, 60),
    };
    while (JSON.stringify(s).length > 3800 && s.log.length) s.log.pop();
    return s;
  },
  snapSoon() { const D = this.duel; if (!D || D.role !== 'host' || D.snapT) return; D.snapT = setTimeout(() => { D.snapT = null; this.snapNow(); }, 110); },
  snapNow() {
    const D = this.duel, B = Battle.B; if (!D || D.role !== 'host' || !B || !B.duel) return;
    if (B.units.length !== D.sentUnits) { this.sendInit(); return; }
    D.room.emit('duel.snap', this.snapshot()).catch(() => {});
  },
  heartbeat() {
    const D = this.duel; if (!D) return;
    if (D.role === 'host') {
      this.snapNow();
      // a guest who has gone forfeits after a while, so the host is never stuck waiting
      const B = Battle.B;
      if (B && B.duel && !B.over && Date.now() - D.seen > 60000) { blog(`${D.foeName} has left the field. The duel is yours.`); this.forfeit = true; endBattle(true); }
    }
  },
  watchOpponent() { const D = this.duel; if (D && this.peers.some(p => p.peer === D.opp)) D.seen = Date.now(); },
  remoteTurn(u) { const D = this.duel; if (D) { D.turnAt = Date.now(); this.snapNow(); } },
  onCmd(m) {
    const D = this.duel, B = Battle.B;
    if (!D || D.role !== 'host' || m.isMe || m.peer !== D.opp || !B || !B.duel) return;
    D.seen = Date.now();
    const d = m.data || {};
    if (d.code !== D.code || !Number.isInteger(d.n) || d.n <= D.lastCmd) return;
    if (B.over) return;
    if (d.c === 'concede') { D.lastCmd = d.n; blog(`${D.foeName} yields the field.`); endBattle(true); return; }
    if (B.phase !== 'R' || B.busy || !B.active || B.active.team !== 'E') { this.snapNow(); return; }
    D.lastCmd = d.n;
    const u = B.active;
    let done = null;
    if (d.c === 'click' && intIn(d.x, 0, B.w - 1) && intIn(d.y, 0, B.h - 1)) {
      B.abil = typeof d.abil === 'string' && u.abil.includes(d.abil) && ABILITIES[d.abil].target === 'enemy' ? d.abil : null;
      done = playerClick(d.x, d.y, true);
    } else if (d.c === 'self' && typeof d.abil === 'string' && u.abil.includes(d.abil)) done = playerAbility(d.abil, true);
    else if (d.c === 'end') endPlayerTurn(true);
    else if (d.c === 'wait') waitUnit(true);
    // the order has played out: tell the other captain where everything stands now
    Promise.resolve(done).then(() => this.snapNow(), () => this.snapNow());
    this.snapSoon();
  },
  hostEnded(victory, rounds) {
    const D = this.duel; if (!D || D.role !== 'host' || D.endSent) return;
    D.endSent = true;
    for (let k = 0; k < 4; k++) setTimeout(() => D.room.emit('duel.end', { code: D.code, winner: victory ? 'host' : 'guest', rounds }).catch(() => {}), k * 700);
  },
  hostFinished(res) {
    const D = this.duel; if (!D) return;
    const won = !!res.victory;
    const rounds = res.round;
    this.hostEnded(won, rounds);
    this.heal(D);
    addLog(`${G.company} ${won ? 'won' : 'lost'} a friendly duel with ${D.foeName} in ${rounds} rounds.`, 'company', true);
    G.stats.duels = (G.stats.duels || 0) + 1; if (won) G.stats.duelWins = (G.stats.duelWins || 0) + 1;
    if (this.db && !this.forfeit) this.db.collection('duels').add({ host: cleanText(G.company, 40), guest: D.foeName, winner: won ? 'host' : 'guest', rounds, at: Date.now() }).catch(() => {});
    this.forfeit = false;
    this.lastResult = { role: 'host', won, rounds };
    setTimeout(() => this.leave(), 2500);
  },
  /* Sparring only: everyone gets back up with the wounds they had before. */
  heal(D) {
    for (const [id, hp, inj] of D.hpBefore || []) { const m = mercById(id); if (m) { m.hp = hp; m.injuries = inj; m.alive = true; } }
    if (G.over) { G.over = false; G.overShown = false; }
    UI.side(); UI.hud();
  },

  /* ---------- the guest: mirrors the battle and sends commands ---------- */
  async startGuest(inv) {
    const room = await this.room.join(inv.code).catch(() => null);
    if (!room) { UI.toast('Could not join the duel.'); return; }
    const D = this.duel = { role: 'guest', code: inv.code, room, opp: inv.from, foeName: inv.company, parts: {}, lastSnap: 0, n: 0, seen: Date.now() };
    D.squad = alive().filter(m => !m.reserve).slice(0, 8);
    D.hpBefore = alive().map(m => [m.id, m.hp, m.injuries.slice()]);
    const units = D.squad.map((m, i) => { const u = unitFromMerc(m); const s = this.unitStatic(u); s.gref = m.id; s.hp = u.hp; delete s.id; delete s.team; return [i, s]; });
    const sendRoster = () => { if (this.duel !== D || D.mirror) return; for (const part of chunked(units)) room.emit('duel.roster', { code: D.code, of: units.length, units: part }).catch(() => {}); };
    room.on('duel.init', m => this.onInit(m));
    room.on('duel.snap', m => this.onSnap(m));
    room.on('duel.end', m => this.onEnd(m));
    sendRoster(); D.rosterT = setInterval(sendRoster, 2000);
    D.beat = setInterval(() => {
      if (this.duel !== D) return;
      if (D.mirror && Date.now() - D.seen > 45000) { UI.toast('The other captain has gone. The duel is called off.'); this.closeMirror(); this.leave(); }
      else if (!D.mirror && Date.now() - D.seen > 30000) { UI.toast('The duel never started.'); this.leave(); }
      else if (D.mirror && D.cmdAt && Date.now() - D.cmdAt > 4000 && Battle.B) { Battle.B.busy = false; D.cmdAt = 0; BattleUI.refresh(); }
      else if (!D.mirror && Object.keys(D.parts).length) room.emit('duel.need', { code: D.code }).catch(() => {});
    }, 2500);
    UI.toast(`Duel accepted. Joining ${inv.company}'s field…`);
    this.setPresence();
  },
  onInit(m) {
    const D = this.duel; if (!D || D.role !== 'guest' || m.isMe || m.peer !== D.opp || D.ended) return; // a late message after the duel is over
    const d = m.data || {}; if (d.code !== D.code || !intIn(d.part, 0, 60) || !intIn(d.of, 1, 61)) return;
    D.seen = Date.now();
    if (D.parts.of !== d.of) D.parts = { of: d.of };
    D.parts[d.part] = d;
    for (let i = 0; i < d.of; i++) if (!D.parts[i]) return;
    const parts = []; for (let i = 0; i < d.of; i++) parts.push(D.parts[i]);
    D.parts = {};
    if (D.mirror) this.refreshMirror(parts); else this.buildMirror(parts);
  },
  /* Host coordinates are flipped left to right, so each captain's company stands on the left. */
  flipX(x) { return Battle.B.w - 1 - x; },
  buildMirror(parts) {
    const D = this.duel, meta = parts[0].meta; if (!meta || !intIn(meta.w, 6, 30) || !intIn(meta.h, 6, 30)) return;
    const w = meta.w, h = meta.h, tiles = [];
    for (const p of parts) for (const [y, row] of p.rows || []) if (intIn(y, 0, h - 1) && Array.isArray(row)) tiles[y] = row.slice(0, w).reverse().map(t => this.safeTile(t));
    for (let y = 0; y < h; y++) if (!tiles[y] || tiles[y].length !== w) return;
    const units = [];
    for (const p of parts) for (const [i, s] of p.units || []) if (intIn(i, 0, 63)) units[i] = s;
    clearInterval(D.rosterT);
    const B = Battle.B = {
      w, h, tiles, terrain: TERRAIN_NAMES[meta.terrain] ? meta.terrain : 'plains', units: [], round: 1, phase: 'W', sel: null, abil: null, busy: true,
      floaters: [], fx: [], barks: [], log: [], party: { id: -78, kind: 'raiders', faction: 'bandits', x: G.player.x, y: G.player.y, name: D.foeName }, resolve: () => {}, over: false, hover: null,
      initial: { P: 0, E: 0 }, lost: { P: 0, E: 0 }, rivals: [], downed: [], allyName: null, siege: null, opts: { duel: true }, deployMax: -1, deployMin: 0, corpses: [], queue: [], qi: 0,
      weather: ['clear', 'rain', 'fog'].includes(meta.weather) ? meta.weather : 'clear', night: false, remote: true, duel: true, replay: [],
    };
    D.mirror = true; D.hostName = cleanText(meta.host, 40) || D.foeName;
    this.addMirrorUnits(units);
    BattleUI.open();
    document.getElementById('btTitle').textContent = `Duel with ${D.hostName}`;
    blog(`A friendly duel with ${D.hostName}. Your soldiers stand on the left; act when the portrait row shows your soldier's turn.`);
    this.setPresence();
  },
  refreshMirror(parts) {
    const units = []; for (const p of parts) for (const [i, s] of p.units || []) if (intIn(i, 0, 63)) units[i] = s;
    this.addMirrorUnits(units);
  },
  addMirrorUnits(units) {
    const B = Battle.B; if (!B || !B.remote) return;
    for (let i = B.units.length; i < units.length; i++) {
      const s = units[i] || {};
      const mine = s.team === 'E';
      const doll = s.doll && typeof s.doll === 'object' ? JSON.parse(JSON.stringify(s.doll, (k, v) => typeof v === 'string' ? cleanText(v, 24) : v)) : newLook('human', 'bandit');
      const u = Object.assign({ st: {}, xp: 0, kills: 0, hits: 0, fat: 0, perks: [], traits: [], friends: [], abil: ['strike'] }, s, {
        id: 'r' + i, team: mine ? 'P' : 'E', ref: mine ? s.gref : null, name: cleanText(s.name, 20), full: cleanText(s.full, 40), doll,
        weapon: ITEMS[s.weapon] ? s.weapon : 'club', shield: s.shield && ITEMS[s.shield] ? s.shield : null, abil: Array.isArray(s.abil) ? s.abil.filter(a => ABILITIES[a]) : ['strike'],
        hp: s.mhp, x: 0, y: 0, px: 0, py: 0, ang: mine ? 0 : Math.PI, mor: 60,
      });
      B.units.push(u);
      if (!u.noncombat) B.initial[u.team]++;
    }
  },
  safeTile(t) {
    if (!t || typeof t !== 'object') return { t: 'grass', v: 0.5 };
    const o = {}; for (const [k, v] of Object.entries(t)) if (/^[a-z]{1,12}$/i.test(k) && (typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && v.length < 16))) o[k] = v;
    if (typeof o.t !== 'string') o.t = 'grass';
    if (typeof o.v !== 'number') o.v = 0.5;
    return o;
  },
  onSnap(m) {
    const D = this.duel, B = Battle.B;
    if (!D || D.role !== 'guest' || m.isMe || m.peer !== D.opp) return;
    D.seen = Date.now();
    if (!D.mirror || !B || !B.remote) { this.room && D.room.emit('duel.need', { code: D.code }).catch(() => {}); return; }
    const s = m.data || {}; if (s.code !== D.code || !Number.isInteger(s.n) || s.n <= D.lastSnap || !Array.isArray(s.u)) return;
    if (s.nu > B.units.length) { D.room.emit('duel.need', { code: D.code }).catch(() => {}); return; }
    D.lastSnap = s.n; D.lastRaw = s;
    s.u.forEach((row, i) => {
      const u = B.units[i]; if (!u || !Array.isArray(row)) return;
      const [x, y, hp, mor, fat, fl, st] = row;
      if (intIn(x, 0, B.w - 1) && intIn(y, 0, B.h - 1)) { const nx = this.flipX(x); if (nx !== u.x || y !== u.y) { if (D.lastSnap > 1) { u.ang = Math.atan2(y - u.y, nx - u.x); u.facing = nx > u.x ? 1 : nx < u.x ? -1 : u.facing; } u.x = nx; u.y = y; } u.px = u.x; u.py = u.y; }
      if (Number.isFinite(hp)) { const d = Math.round(u.hp - hp); if (d > 0 && D.lastSnap > 1) floater(u, '-' + d, '#ff8a7a'); u.hp = U.clamp(hp, 0, u.mhp); }
      if (Number.isFinite(mor)) u.mor = mor; if (Number.isFinite(fat)) u.fat = fat;
      const wasGone = u.gone;
      DUEL_FLAGS.forEach((f, k) => { u[f] = !!(fl & (1 << k)); });
      u.st = u.st || {}; DUEL_ST.forEach((f, k) => { u.st[f] = !!(st & (1 << k)); });
      if (u.gone && !wasGone && D.lastSnap > 1) floater(u, 'Down', '#ffd27a');
    });
    for (const [x, y, t] of Array.isArray(s.tc) ? s.tc : []) if (intIn(x, 0, B.w - 1) && intIn(y, 0, B.h - 1)) B.tiles[y][this.flipX(x)] = this.safeTile(t);
    B.round = intIn(s.r, 1, 999) ? s.r : B.round;
    if (s.lost && typeof s.lost === 'object') B.lost = { P: +s.lost.E || 0, E: +s.lost.P || 0 };
    B.queue = (Array.isArray(s.q) ? s.q : []).map(i => B.units[i]).filter(Boolean); B.qi = intIn(s.qi, 0, 99) ? s.qi : 0;
    const log = (Array.isArray(s.log) ? s.log : []).map(l => cleanText(l, 200));
    if (log.join('|') !== B.log.join('|')) { B.log = log; BattleUI.renderLog(); }
    const act = B.units[s.a] || null; B.active = act;
    const myTurn = s.ph === 'R' && act && act.team === 'P' && !s.busy;
    if (myTurn) {
      if (B.phase !== 'P' || B.sel !== act) { B.abil = null; if (typeof Sfx !== 'undefined') Sfx.play('stance'); }
      B.phase = 'P'; B.sel = act; B.busy = !!D.cmdAt && D.cmdN > (D.ackN || 0) && Date.now() - D.cmdAt < 4000;
      if (!B.busy) D.cmdAt = 0;
      B.reach = act.moved ? null : reachable(act);
    } else { B.phase = s.ph === 'D' ? 'W' : 'AI'; B.busy = true; B.sel = act; B.reach = null; D.cmdAt = 0; }
    D.ackN = D.cmdN;
    BattleUI.refresh();
  },
  sendCmd(c) {
    const D = this.duel, B = Battle.B; if (!D || D.role !== 'guest' || !B || !B.remote || B.over) return;
    if (c.c !== 'concede' && (B.phase !== 'P' || B.busy)) return;
    D.cmdN = (D.cmdN || 0) + 1; D.cmdAt = Date.now();
    D.room.emit('duel.cmd', Object.assign({ code: D.code, n: D.cmdN }, c)).catch(() => {});
    if (c.c !== 'concede') { B.busy = true; BattleUI.refresh(); }
  },
  onEnd(m) {
    const D = this.duel; if (!D || D.role !== 'guest' || m.isMe || m.peer !== D.opp) return;
    const d = m.data || {}; if (d.code !== D.code || D.ended) return;
    D.ended = true;
    const won = d.winner === 'guest', rounds = +d.rounds || 0, B = Battle.B;
    addLog(`${G.company} ${won ? 'won' : 'lost'} a friendly duel with ${D.hostName || D.foeName} in ${rounds} rounds.`, 'company', true);
    G.stats.duels = (G.stats.duels || 0) + 1; if (won) G.stats.duelWins = (G.stats.duelWins || 0) + 1;
    this.lastResult = { role: 'guest', won, rounds };
    if (B && B.remote) { B.over = true; B.busy = false; BattleUI.showEnd(won, false, () => { this.closeMirror(); }); }
    this.heal(D);
    setTimeout(() => this.leave(), 1500);
  },
  closeMirror() { const B = Battle.B; if (B && B.remote) { BattleUI.close(); Battle.B = null; } UI.side(); UI.hud(); },
  leave() {
    const D = this.duel; if (!D) return;
    clearInterval(D.beat); clearInterval(D.rosterT); clearTimeout(D.giveUp); clearTimeout(D.snapT);
    D.room.leave().catch(() => {});
    this.duel = null; this.setPresence();
  },
};

/* The guest's battle screen sends what its player does instead of running the engine. */
{
  const wrap = (name, fn) => { const orig = window[name]; window[name] = function () { const B = Battle.B; if (B && B.remote) return fn.apply(this, arguments); return orig.apply(this, arguments); }; };
  if (typeof playerClick === 'function') {
    wrap('playerClick', (tx, ty) => {
      const B = Battle.B, u = B.active; if (B.phase !== 'P' || B.busy || !u) return;
      // check the order here first, as the host will, so the player hears why at once
      const foe = unitAt(tx, ty), abil = B.abil || u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill) || u.abil[0];
      const ct = tileAt(tx, ty);
      if (foe && foe.team === 'P' && foe !== u) { BattleUI.flashTip(`${foe.name} acts later (initiative)`); return; }
      if (foe && isFoe(u, foe)) {
        if (!canAfford(u, abil)) { BattleUI.flashTip('Too exhausted'); return; }
        const near = !u.moved && !isRanged(u) && B.reach && [...B.reach.values()].some(n => !n.blocked && cheb(n, foe) >= 1 && cheb(n, foe) <= meleeReach(u));
        if (!canTarget(u, foe, abil) && !near) { BattleUI.flashTip('Out of reach'); return; }
      } else if (!(ct && (ct.t === 'cover' || ct.t === 'gatec'))) {
        const node = B.reach && B.reach.get(tx + ',' + ty);
        if (!node || node.blocked || u.moved || (tx === u.x && ty === u.y)) return;
      }
      Online.sendCmd({ c: 'click', x: B.w - 1 - tx, y: ty, abil: B.abil || null });
    });
    wrap('playerAbility', abil => {
      const B = Battle.B, u = B.active; if (B.phase !== 'P' || B.busy || !u || !u.abil.includes(abil)) return;
      if (ABILITIES[abil].target === 'self') { Online.sendCmd({ c: 'self', abil }); return; }
      B.abil = B.abil === abil ? null : abil; BattleUI.refresh();
    });
    wrap('endPlayerTurn', () => Online.sendCmd({ c: 'end' }));
    wrap('waitUnit', () => Online.sendCmd({ c: 'wait' }));
    wrap('retreat', () => Online.sendCmd({ c: 'concede' }));
    wrap('toggleAuto', () => BattleUI.flashTip('Auto is off in a duel: give your own orders'));
  }
  // the host streams the battle after every change it draws
  if (typeof BattleUI !== 'undefined') {
    const refresh = BattleUI.refresh;
    BattleUI.refresh = function () { const r = refresh.apply(this, arguments); const B = Battle.B; if (B && B.duel && B.host) Online.snapSoon(); return r; };
  }
}
