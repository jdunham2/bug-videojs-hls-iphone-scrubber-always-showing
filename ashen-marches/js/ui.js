'use strict';
/* DOM side of the game: HUD, side panel tabs, modal screens (towns, events, encounters,
   mercenary sheets, aftermath), toasts. */

const e$ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');
const chip = (txt, col) => `<span class="chip" style="--c:${col}">${U.esc(txt)}</span>`;
const fchip = f => chip(FACTIONS[f].short, FACTIONS[f].color);
const bar = (v, max, cls) => `<span class="mbar ${cls || ''}"><i style="width:${U.clamp(100 * v / max, 0, 100)}%"></i></span>`;
const SCENES = { night: ['#1d2238', '#3b2f46'], dawn: ['#5a4632', '#b07a4a'], grey: ['#3a3a36', '#6a6458'], storm: ['#1f2a2e', '#4a5a5e'] };

const UI = {
  tab: 'company', townTab: 'board', stack: [], lastHud: 0,

  init() {
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.side(); });
    e$('btnRun').onclick = () => { if (!G || G.over) return; G.running = !G.running; this.hud(); };
    e$('btnSpeed').onclick = () => { Game.speed = Game.speed === 1 ? 2 : Game.speed === 2 ? 4 : 1; this.hud(); };
    e$('btnMenu').onclick = () => this.menu();
    e$('btnHelp').onclick = () => Help.open();
    e$('modal').addEventListener('click', ev => { if (ev.target.id === 'modal' && this.stack.length && this.top().closable) this.back(); });
    window.addEventListener('keydown', ev => {
      if (ev.key === 'Escape' && this.isOpen() && this.top().closable) this.back();
      if ((ev.key === 'F1' || ev.key === '?') && document.activeElement.tagName !== 'INPUT') { ev.preventDefault(); Help.open(); }
      if (Settings.is(ev, 'pause') && !this.isOpen() && e$('battle').hidden && G && document.activeElement.tagName !== 'INPUT') { ev.preventDefault(); G.running = !G.running; this.hud(); }
    });
  },

  /* ----- modal stack ----- */
  isOpen() { return !e$('modal').hidden; },
  top() { return this.stack[this.stack.length - 1]; },
  open(render, opts) { this.stack.push(Object.assign({ render, closable: true }, opts || {})); this.renderModal(); },
  replace(render, opts) { this.stack.pop(); this.open(render, opts); },
  back() { const s = this.stack.pop(); if (s && s.onClose) s.onClose(); if (this.stack.length) this.renderModal(); else this.hideModal(); },
  closeAll() { this.stack = []; this.hideModal(); },
  hideModal() { e$('modal').hidden = true; e$('modalCard').className = 'card'; this.side(); this.hud(); },
  renderModal() {
    const s = this.top(), card = e$('modalCard');
    card.className = 'card ' + (s.cls || '');
    s.render(card);
    e$('modal').hidden = false;
    this.hud();
  },
  rerender() { if (this.isOpen()) this.renderModal(); },

  confirm(title, text, ok, fn) {
    this.open(c => {
      c.innerHTML = `<h2>${U.esc(title)}</h2><p>${U.esc(text)}</p><div class="row end"><button class="btn" id="cfNo">Cancel</button><button class="btn danger" id="cfYes">${U.esc(ok)}</button></div>`;
      e$('cfNo').onclick = () => this.back();
      e$('cfYes').onclick = () => { this.back(); fn(); };
    }, { cls: 'small' });
  },

  toast(text, kind) {
    const box = e$('toasts');
    const el = document.createElement('div');
    el.className = 'toast k-' + (kind || 'world');
    el.textContent = text;
    box.prepend(el);
    while (box.children.length > 4) box.lastChild.remove();
    setTimeout(() => el.classList.add('out'), 6500);
    setTimeout(() => el.remove(), 7200);
  },

  /* ----- HUD ----- */
  hud() {
    if (!G) return;
    const ms = alive();
    const mood = ms.length ? U.sum(ms, m => m.mood) / ms.length : 0;
    const days = ms.length ? Math.floor(G.food / ms.length) : 0;
    e$('hDay').innerHTML = `Day ${G.day} <span class="dim">${String(G.hour).padStart(2, '0')}:00 · ${seasonOf().name} · ${weatherWord()}</span>${G.crisis && G.crisis.active ? ` <span class="neg">${G.crisis.type === 'horde' ? 'Horde!' : 'Plague!'}</span>` : ''}`;
    e$('hCrowns').textContent = fmt(G.crowns);
    e$('hFood').innerHTML = `${G.food} <span class="dim">${days}d</span>`;
    e$('hFood').classList.toggle('warn', days < 3);
    e$('hMood').textContent = moodWord(mood);
    e$('hMood').className = mood < 35 ? 'neg' : mood >= 65 ? 'pos' : '';
    e$('hSize').textContent = `${ms.length}/${rosterCap()}`;
    e$('hRenown').textContent = renownRank();
    e$('hPay').textContent = `in ${Math.max(0, G.nextPayday - G.day)}d`;
    const run = e$('btnRun');
    run.textContent = G.running ? 'Pause' : (G.player.tx != null ? 'Travel' : 'Wait');
    run.classList.toggle('on', G.running);
    e$('btnSpeed').textContent = Game.speed + '×';
    e$('mapHint').hidden = G.day > 2 || G.player.tx != null || this.isOpen();
  },

  /* ----- side panel ----- */
  side() {
    if (!G) return;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    const el = e$('panel');
    const active = G.contracts.filter(c => c.status === 'active' || c.status === 'done').length;
    e$('tabContractsN').textContent = active ? active : '';
    const perk = alive().some(m => m.perkPts > 0);
    e$('tabCompanyN').textContent = perk ? '!' : '';
    if (this.tab === 'company') el.innerHTML = this.companyPanel();
    else if (this.tab === 'contracts') el.innerHTML = this.contractsPanel();
    else if (this.tab === 'world') el.innerHTML = this.worldPanel();
    else if (this.tab === 'goals') el.innerHTML = this.goalsPanel();
    else el.innerHTML = this.chroniclePanel();
    el.querySelectorAll('[data-epi]').forEach(b => b.onclick = () => this.showEpilogue(b.dataset.epi, false));
    const gsum = el.querySelector('#glSum'); if (gsum) gsum.onclick = () => Summary.open();
    const gs = el.querySelector('#glSeal'); if (gs) gs.onclick = () => { if (buildSeal()) Sfx.play('win'); this.side(); };
    el.querySelectorAll('[data-pd]').forEach(b => b.onclick = () => {
      const [f, k] = b.dataset.pd.split(':');
      if (k === 'war') return this.confirm(`Declare war on ${FACTIONS[f].name}?`, 'Their patrols and warbands will come for you and your towns.', 'Declare war', () => { declareOn(f); this.side(); });
      if (k === 'pay') { const a = payTribute(f); this.toast(`You agree to pay ${a} crowns a week.`); }
      else if (k === 'marry') { const m = arrangeMarriage(f); if (m) this.toast(`${m.name} will wed into ${FACTIONS[f].name}. An alliance and a 400-crown dowry.`, 'company'); }
      else { const ok = propose(f, k); this.toast(ok ? `${leaderOf(f).name} accepts.` : `${leaderOf(f).name} refuses.`, 'war'); }
      this.side(); this.hud();
    });
    el.querySelectorAll('[data-merc]').forEach(b => b.onclick = () => this.open(c => this.mercSheet(c, mercById(+b.dataset.merc))));
    const mc = el.querySelector('#cMakeCamp'); if (mc) mc.onclick = () => Camp.open();
    el.querySelectorAll('[data-loan]').forEach(b => b.onclick = () => { const v = b.dataset.loan; if (v === 'repay') repayLoan(); else takeLoan(+v); Sfx.play('coin'); this.side(); this.hud(); });
    const cb = el.querySelector('#cBonds'); if (cb) cb.onclick = () => Relations.open();
    const cc = el.querySelector('#cCouncil'); if (cc) cc.onclick = () => Council.open();
    const dg = el.querySelector('#wDanegeld'); if (dg) dg.onclick = () => { const e = payDanegeld(); if (e) this.toast(e); this.side(); this.hud(); };
    const wd = el.querySelector('#wDiplo'); if (wd) wd.onclick = () => Diplomacy.open();
    const jn = el.querySelector('#cJournal'); if (jn) jn.onclick = () => Journal.open();
    const bk = el.querySelector('#cBook'); if (bk) bk.onclick = () => Book.open();
    if (typeof bindCompanyTools === 'function') bindCompanyTools(el, this);
    el.querySelectorAll('[data-gopt]').forEach(b => b.onclick = () => { const [x, y] = b.dataset.gopt.split(',').map(Number); G.player.goal = { type: 'point' }; G.player.tx = x; G.player.ty = y; G.running = true; OW3.cam.follow = true; this.hud(); });
    el.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => {
      const [type, id] = b.dataset.goto.split(':'); const P = G.player;
      if (type === 'town') { const t = townById(+id); P.goal = { type: 'town', id: t.id }; P.tx = t.x; P.ty = t.y; }
      else { const p = partyById(+id); if (!p) return; P.goal = { type: 'party', id: p.id }; P.tx = p.x; P.ty = p.y; Tutorial.on('ride'); }
      G.running = true; OW.cam.follow = true; this.hud();
    });
  },

  companyPanel() {
    const ms = alive();
    const fighting = ms.filter(m => !m.reserve).length;
    let h = `<div class="ph"><h3>${U.esc(G.company)}</h3><span class="dim">wages ${U.sum(ms, m => m.wage)}/wk</span></div>
      <div class="dim sm">${Math.min(8, fighting)} fight${fighting > 8 ? ` (8 deploy, ${fighting - 8} wait)` : ''} · ${ms.length - fighting} in reserve · renown ${G.renown || 0} (${renownRank()})</div><div class="mlist">`;
    for (const m of ms) {
      const mhp = mstat(m, 'mhp');
      h += `<button class="mrow" data-merc="${m.id}">${portraitImg(mercDoll(m), 44)}
        <span class="mmain"><b>${U.esc(m.name)}</b>${captainOf() === m ? '<em class="badge" style="background:#d9a83a;color:#1b140e">Captain</em>' : ''}${Object.keys(COUNCIL).filter(k => councilOf(k) === m).map(k => `<em class="badge" style="background:#5a6f8a">${COUNCIL[k].name}</em>`).join('')}${m.perkPts ? '<em class="badge">Perk</em>' : ''}${m.reserve ? '<em class="badge" style="background:#6a6458">Reserve</em>' : ''}<span class="dim">L${m.level} ${BACKGROUNDS[m.bg].name}${m.injuries.length ? ' · <span class="neg">' + U.esc(m.injuries[0].name) + '</span>' : ''}</span>
        <span class="mbars">${bar(m.hp, mhp, 'hp')}<span class="dim sm">${moodWord(m.mood)}</span></span></span></button>`;
    }
    h += '</div>';
    h += `<div class="row wrap" style="gap:6px;margin:8px 0"><button class="btn tiny" id="cMakeCamp" ${canCamp() ? '' : 'disabled'} title="${G.campDay === G.day ? 'Already camped today' : 'Halt for the night: watch, train, cook, tend wounds'}">Make camp</button><button class="btn tiny" id="cBonds">Relationships</button><button class="btn tiny" id="cCouncil">${G.indep ? 'Captain and council' : 'Captain'}</button>${watchActive() ? '<span class="sm pos">Sentries posted</span>' : ''}</div>`;
    h += companyToolsBox();
    h += socialBox();
    if (typeof patronBox === 'function') h += patronBox() + loanBox();
    const cargo = GOOD_KEYS.filter(g => G.cargo[g] > 0).map(g => `${G.cargo[g]} ${GOODS[g].name}`).join(', ');
    h += `<div class="pbox"><div class="kv"><span>Cargo</span><b>${cargoUsed()}/${cargoCap()}</b></div><div class="dim sm">${cargo || 'Empty wagon'}</div>
      <div class="kv"><span>Stash</span><b>${G.stash.length} items</b></div><div class="dim sm">${G.stash.map(i => itemName(i)).join(', ') || 'Nothing spare'}</div></div>`;
    if (G.fallen.length) {
      h += `<details class="pbox"><summary>The fallen (${G.fallen.length})</summary>${G.fallen.map(f => `<div class="fallen"><b>${U.esc(f.name)}</b><span class="dim sm">L${f.level} ${U.esc(f.bg)}, ${f.battles} battles, ${f.kills} kills. Fell day ${f.day} ${U.esc(f.where)}.</span></div>`).join('')}</details>`;
    }
    return h;
  },

  contractsPanel() {
    const cs = G.contracts.filter(c => ['active', 'done'].includes(c.status));
    let h = '<div class="ph"><h3>Contracts</h3><span class="dim">from town notice boards</span></div>';
    if (!cs.length) h += '<p class="dim">No contracts. Visit a town and read its notice board.</p>';
    for (const c of cs) {
      const t = townById(c.townId);
      const left = c.deadline - G.day;
      let where = '';
      if (c.status === 'done') where = `<button class="lnk" data-goto="town:${t.id}">Collect in ${U.esc(t.name)}</button>`;
      else if (c.targetId && partyById(c.targetId)) where = `<button class="lnk" data-goto="party:${c.targetId}">Ride to target</button>`;
      else if (c.type === 'escort' && c.caravanId && partyById(c.caravanId)) where = `<button class="lnk" data-goto="party:${c.caravanId}">Ride with the caravan</button>`;
      else if (c.type === 'delivery') where = `<button class="lnk" data-goto="town:${c.destId}">Ride to ${U.esc(townById(c.destId).name)}</button>`;
      else if (c.type === 'supply') where = `<span class="dim sm">Have ${G.cargo[c.good]}/${c.qty} ${GOODS[c.good].name}</span> <button class="lnk" data-goto="town:${t.id}">${U.esc(t.name)}</button>`;
      h += `<div class="contract ${c.status}"><div class="row sb"><b>${U.esc(c.title)}</b><span class="gold">${c.reward}</span></div>
        <div class="dim sm">${fchip(c.issuer)} ${c.status === 'done' ? '<span class="pos">Complete</span>' : `${left} day${left === 1 ? '' : 's'} left`}</div>${where}</div>`;
    }
    const qs = questTargets();
    if (qs.length) {
      h += '<div class="ph"><h3>Personal quests</h3></div>';
      for (const q of qs) {
        const where = q.partyId && partyById(q.partyId) ? `<button class="lnk" data-goto="party:${q.partyId}">Ride to target</button>` : q.townId != null ? `<button class="lnk" data-goto="town:${q.townId}">Ride to ${U.esc(townById(q.townId).name)}</button>` : q.target ? `<button class="lnk" data-gopt="${Math.round(q.target.x)},${Math.round(q.target.y)}">Ride there</button>` : '';
        h += `<div class="contract quest"><div class="row sb"><b>${U.esc(q.title)}</b><span class="dim sm">${q.deadline - G.day} days</span></div><div class="dim sm">${U.esc(q.mercName)}</div>${where}</div>`;
      }
    }
    const old = G.contracts.filter(c => ['failed', 'void', 'paid'].includes(c.status)).slice(-4);
    if (old.length) h += '<div class="dim sm hist">' + old.map(c => `${c.status === 'paid' ? 'Paid' : c.status === 'failed' ? 'Failed' : 'Void'}: ${U.esc(c.title)}`).join('<br>') + '</div>';
    return h;
  },

  worldPanel() {
    let h = '<div class="ph"><h3>The Ashen Marches</h3><span class="dim sm">west of the Ashwall · Saltfang Coast east</span></div>';
    if (G.crisis && G.crisis.active) {
      const C = G.crisis;
      h += C.type === 'horde' ? `<div class="warnbox"><b>The Ashen Horde</b> · ${G.parties.filter(p => p.faction === 'thehorde').length} hosts in the field, ${G.towns.filter(t => t.owner === 'thehorde').length} towns taken. The great factions have made peace to face it. Contracts against the Horde pay best.</div>`
        : `<div class="warnbox"><b>The Grey Plague</b> · ${G.towns.filter(t => t.plague).length} towns infected, ${G.parties.filter(p => p.kind === 'pit').length} plague pits remain. Burn the pits and the sickness fades.</div>`;
    } else if (G.crisis && !G.crisis.active) h += `<div class="okbox">The ${G.crisis.type === 'horde' ? 'Ashen Horde' : 'Grey Plague'} was overcome on day ${G.crisis.ended}.</div>`;
    else if (G.day >= CRISIS_DAY - 10) h += '<div class="warnbox">Something terrible is coming. The rumours grow every day.</div>';
    h += `<div class="row end"><button class="btn tiny" id="wDiplo">Diplomacy</button></div>`;
    h += crownWarBox();
    h += invasionBox();
    h += worldEventBox();
    h += coalitionBox();
    h += spyReports();
    h += aiCouncilBox();
    if (G.indep || keepTown()) {
      const mine = G.towns.filter(t => t.owner === 'player');
      h += `<div class="fac" style="--c:${PLAYER_COLOR}"><div class="row sb"><b>${G.indep ? U.esc(G.company) + ' (your banner)' : 'Your keep'}</b><span class="dim sm">${mine.length} holding${mine.length === 1 ? '' : 's'}</span></div><div class="dim sm">${mine.map(t => U.esc(t.name)).join(', ')}</div></div>`;
    }
    for (const f of MAJOR) {
      const F = FACTIONS[f], towns = G.towns.filter(t => t.owner === f);
      const troops = U.sum(towns, t => t.garrison) + U.sum(G.parties.filter(p => p.faction === f && p.kind !== 'caravan'), p => p.strength);
      const rels = MAJOR.filter(o => o !== f).map(o => { const d = diplo(f, o); return `<span class="rel ${d}">${d === 'war' ? 'War' : d === 'alliance' ? 'Allied' : 'Peace'}: ${FACTIONS[o].short}</span>`; }).join('');
      const rep = G.rep[f];
      h += `<div class="fac" style="--c:${F.color}"><div class="row sb"><b>${F.name}</b><span class="dim sm">${towns.length} towns · ~${Math.round(troops)} troops</span></div>
        <div class="leader">${U.esc(leaderOf(f).name)} <span class="dim">· ${LEADER_TRAITS[leaderOf(f).trait].name}: ${LEADER_TRAITS[leaderOf(f).trait].desc}</span></div>
        ${factionMechLine(f)}
        <div class="rels">${rels}</div>
        ${G.indep && !G.factions[f].dead ? this.pdiploRow(f) : ''}
        <div class="kv sm"><span>Your standing</span><b class="${rep <= -40 ? 'neg' : rep >= 30 ? 'pos' : ''}">${rep <= -40 ? 'Enemy' : rep < -10 ? 'Distrusted' : rep < 30 ? 'Neutral' : rep < 60 ? 'Trusted' : 'Honoured'} (${rep})</b></div>
        <div class="dim sm">${towns.map(t => U.esc(t.name)).join(', ') || 'No holdings'}</div></div>`;
    }
    const rv = G.rivals.filter(r => r.met || !r.alive);
    if (rv.length) {
      h += '<div class="ph"><h3>Rivals</h3></div>';
      for (const r of rv) h += `<div class="rival">${portraitImg(Object.assign({}, r.look, { weapon: 'sword', armor: r.level >= 4 ? 'scale' : r.level >= 2 ? 'mail' : 'gambeson', helmet: r.level >= 5 ? 'greathelm' : r.level >= 3 ? 'kettle' : 'cap', shield: null, tabard: '#3a2f28' }), 40)}
        <span><b>${U.esc(r.name)}</b><span class="dim sm">${r.alive ? `${rivalTitle(r)}, level ${r.level} · escaped you ${r.escapes}×${r.wins ? ', beat you ' + r.wins + '×' : ''}` : U.esc(r.fate)}</span>${r.arch && r.alive ? `<span class="sm" style="color:var(--gold)">${ARCHETYPES[r.arch].title}: ${ARCHETYPES[r.arch].desc}</span>` : ''}${r.scars.length ? `<span class="dim sm">${U.esc(r.scars.join(', '))}</span>` : ''}</span></div>`;
    }
    h += '<div class="ph"><h3>Towns</h3></div><div class="towns">';
    for (const t of G.towns) {
      const st = t.siege ? '<span class="neg">Besieged</span>' : t.raidedUntil > G.day ? '<span class="neg">Sacked</span>' : '';
      const unrest = t.founder !== t.owner && (t.loyalty ?? 70) < 35 ? '<span class="neg">Restless</span>' : '';
      h += `<button class="trow" data-goto="town:${t.id}"><span class="dot" style="--c:${FACTIONS[t.owner].color}"></span><b>${U.esc(t.name)}</b><span class="dim sm">${TOWN_KINDS[t.kind].label}${(G.stakes || []).includes(t.id) ? ' · your stake' : ''}</span>${st}${unrest}${bar(t.prosperity, 100, 'pros')}</button>`;
    }
    return h + '</div>';
  },

  goalsPanel() {
    let h = '<div class="ph"><h3>Ambitions</h3><span class="dim sm">any one ends the campaign in glory</span></div><button class="btn tiny" id="glSum" style="margin:4px 0 8px">Campaign summary</button>';
    for (const k in AMBITIONS) {
      const A = AMBITIONS[k], pr = A.progress(), done = (G.endings || []).includes(k);
      h += `<div class="fac goal ${done ? 'done' : ''}" style="--c:${done ? '#86c06a' : '#e6b34d'}"><div class="row sb"><b>${A.name}</b><span class="dim sm">${done ? 'Achieved' : `${pr.v}/${pr.max}`}</span></div>
        <div class="dim sm">${A.desc}</div>${bar(pr.v, pr.max, 'pros')}${pr.note ? `<div class="sm neg">${U.esc(pr.note)}</div>` : ''}
        ${k === 'seal' && A.canBuild() ? `<button class="btn tiny primary" id="glSeal" ${G.crowns >= SEAL_COST ? '' : 'disabled'}>Build the ${G.crisis.type === 'horde' ? 'Ashwall Gate' : 'Saint\'s Hospice'} (${SEAL_COST})</button>` : ''}
        ${done ? `<button class="lnk" data-epi="${k}">Read the epilogue</button>` : ''}</div>`;
    }
    h += `<div class="pbox sm"><b>Where you stand</b><div class="kv"><span>Towns under your banner</span><b>${G.indep ? myTowns().length : '—'}</b></div><div class="kv"><span>Renown</span><b>${G.renown || 0} (${renownRank()})</b></div><div class="kv"><span>Battles won</span><b>${G.stats.wins}/${G.stats.battles}</b></div></div>`;
    return h;
  },
  showEpilogue(key, fresh) {
    this.open(c => {
      const lines = epilogue(key);
      c.innerHTML = `<div class="epi"><span class="dim sm">${fresh ? 'An ending' : 'Epilogue'}</span><h1>${AMBITIONS[key].name}</h1>${lines.map(l => `<p>${U.esc(l)}</p>`).join('')}</div>
        <div class="row end"><button class="btn" id="epSum">Campaign summary</button><button class="btn" id="epNgp">Carry a legend forward</button>${fresh ? '<button class="btn" id="epNew">Raise a new company</button>' : ''}<button class="btn primary" id="epOk">${fresh ? 'Keep playing' : 'Close'}</button></div>`;
      e$('epOk').onclick = () => this.back();
      e$('epSum').onclick = () => Summary.open();
      e$('epNgp').onclick = () => this.open(cc => ngPlusPicker(cc, () => this.back()), { cls: 'small' });
      if (fresh) e$('epNew').onclick = () => this.confirm('Start a new company?', 'This campaign stays saved in its slot.', 'New company', () => { this.closeAll(); G = null; this.intro(); });
    }, { cls: 'wide', closable: !fresh });
  },
  pdiploRow(f) {
    const st = pstate(f), cp = canPropose(f), trib = G.tribute && G.tribute[f];
    const btn = (k, label, odds, dis) => `<button class="btn tiny" data-pd="${f}:${k}" ${dis ? 'disabled' : ''}>${label}${odds != null ? ` <span class="dim">${odds}%</span>` : ''}</button>`;
    let h = `<div class="pdip"><span class="rel ${st === 'war' ? 'war' : st === 'alliance' ? 'alliance' : ''}">${st === 'war' ? 'At war with you' : st === 'alliance' ? 'Your ally' : 'At peace with you'}</span>${trib ? `<span class="dim sm">${trib > 0 ? 'pays you ' + trib : 'you pay ' + -trib}/wk</span>` : ''}<div class="acts">`;
    if (st === 'war') h += btn('truce', 'Propose truce', proposalOdds(f, 'truce'), !cp) + btn('pay', 'Offer tribute');
    else {
      if (st !== 'alliance') h += btn('alliance', 'Propose alliance', proposalOdds(f, 'alliance'), !cp);
      if (!trib) h += btn('tribute', 'Demand tribute', proposalOdds(f, 'tribute'), !cp);
      if (canMarry(f)) h += btn('marry', `Marriage (${U.esc(marriageCandidate().name.split(' ')[0])})`);
      h += btn('war', 'Declare war');
    }
    return h + '</div></div>';
  },
  chroniclePanel() {
    const moments = (G.cineLog || []).slice(-4).reverse().map(c => `<div class="ln"><span class="dim sm">D${c.d}</span> <b>${U.esc(c.title)}</b> <i class="dim">${U.esc(c.line)}</i></div>`).join('');
    return '<div class="ph"><h3>Chronicle</h3><button class="btn tiny" id="cBook">The book</button><button class="btn tiny" id="cJournal">Journal</button></div>' + (moments ? `<details class="pbox sm"><summary>Great moments (${(G.cineLog || []).length})</summary>${moments}</details>` : '') + '<div class="chron">' + G.log.slice(0, 80).map(l => `<div class="ln k-${l.k}"><span class="dim sm">D${l.d}</span> ${U.esc(l.t)}</div>`).join('') + '</div>';
  },

  /* ----- mercenary sheet ----- */
  mercSheet(c, m, opts) {
    opts = opts || {};
    if (!m) { this.back(); return; }
    const hiring = opts.hire;
    const st = k => mstat(m, k);
    const next = XP_LEVELS[m.level] || null;
    const stats = [['Hitpoints', `${m.hp}/${st('mhp')}`], ['Melee', st('melee')], ['Ranged', st('ranged')], ['Defence', st('def')], ['Resolve', st('resolve')], ['Movement', st('move')], ['Armour', `${st('armor')} body / ${st('helm')} head`], ['Shield', st('shield') || '–'], ['Fatigue', st('mfat')]];
    let h = `<div class="sheet-head">${portraitImg(mercDoll(m), 96, 'pt big')}<div><h2>${U.esc(m.name)}</h2>
      <div class="dim">Level ${m.level} ${BACKGROUNDS[m.bg].name}${typeof mercAge === "function" ? ` · age ${mercAge(m)}` : ""} · ${m.wage} crowns/week${hiring ? '' : ` · ${moodWord(m.mood)} (${m.mood})`}</div>
      <p class="blurb">${U.esc(BACKGROUNDS[m.bg].blurb)}</p>
      ${next ? `<div class="xp">${bar(m.xp - XP_LEVELS[m.level - 1], next - XP_LEVELS[m.level - 1], 'xpb')}<span class="dim sm">${m.xp}/${next} xp</span></div>` : ''}
      ${hiring ? '' : `<div class="dim sm">${m.battles} battles · ${m.kills} kills · with the company ${G.day - m.joined} days</div>`}</div></div>`;
    h += `<div class="stats">${stats.map(s => `<div><span class="dim">${s[0]}</span><b>${s[1]}</b></div>`).join('')}</div>`;
    h += `<div class="sect"><h4>Traits</h4><div class="chips">${m.traits.map(t => `<span class="trait" title="${U.esc(TRAITS[t].desc)}"><b>${TRAITS[t].name}</b> ${U.esc(TRAITS[t].desc)}</span>`).join('') || '<span class="dim">Unremarkable</span>'}</div></div>`;
    if (m.injuries.length || m.scars.length) h += `<div class="sect"><h4>Wounds</h4><div class="chips">${m.injuries.map(i => `<span class="trait neg"><b>${U.esc(i.name)}</b> ${i.until - G.day} days</span>`).join('')}${m.scars.map(s => `<span class="trait neg"><b>${U.esc(s.name)}</b> permanent</span>`).join('')}</div></div>`;
    if (m.perks.length) h += `<div class="sect"><h4>Perks</h4><div class="chips">${m.perks.map(p => `<span class="trait pos"><b>${PERKS[p].name}</b> ${U.esc(PERKS[p].desc)}</span>`).join('')}</div></div>`;
    if (!hiring) {
      const inTown = G.player.goal && G.player.goal.type === 'town' && G.player.goal.arrived;
      h += `<div class="sect perkpick"><h4>Perk tree ${m.perkPts ? `<span class="badge">${m.perkPts} to spend</span>` : ''}</h4><div class="perkcols">${Object.keys(PERK_BRANCHES).map(br => {
        const ks = Object.keys(PERKS).filter(k => PERKS[k].br === br).sort((a, b) => PERKS[a].tier - PERKS[b].tier);
        return `<div class="perkcol"><h5>${PERK_BRANCHES[br]}</h5>${ks.map(k => {
          const has = m.perks.includes(k), why = perkReq(m, k), ok = !has && !why && m.perkPts > 0;
          return `<button class="perk${has ? ' has' : ''}" data-perk="${k}" ${ok ? '' : 'disabled'} title="${U.esc(why || '')}"><b>${'I'.repeat(PERKS[k].tier)} ${PERKS[k].name}</b><small>${U.esc(PERKS[k].desc)}${!has && why ? ' · ' + U.esc(why) : ''}</small></button>`;
        }).join('')}</div>`;
      }).join('')}</div>${m.perks.length ? `<div class="row end"><button class="btn tiny ghost" id="msRespec" ${inTown && G.crowns >= respecCost(m) ? '' : 'disabled'}>Retrain all perks (${respecCost(m)} crowns${inTown ? '' : ', in a town'})</button></div>` : ''}</div>`;
      const fr = friendsOf(m), rv = rivalsOf(m);
      if (fr.length || rv.length) h += `<div class="sect"><h4>Bonds</h4><div class="bondlist">${fr.map(o => `<span class="trait pos"><b>Friend</b> ${U.esc(o.name)} (+5% hit side by side)</span>`).join('')}${rv.map(o => `<span class="trait neg"><b>Rival</b> ${U.esc(o.name)}</span>`).join('')}</div></div>`;
    }
    if (m.history.length) h += `<div class="sect"><h4>History</h4><ul class="hist">${m.history.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul></div>`;
    h += `<div class="sect"><h4>Gear</h4><div class="gear">${['weapon', 'armor', 'helmet', 'shield'].map(slot => {
      const it = m[slot], d = idef(it);
      const alts = hiring ? [] : G.stash.filter(s => ITEMS[s.base].slot === slot);
      return `<div class="slot"><span class="dim sm">${SLOT_NAMES[slot]}</span><b class="q${qOf(it)}">${d ? U.esc(d.name) : '—'}</b><span class="dim sm">${d ? itemStats(it) : ''}</span>
        ${hiring ? '' : `<div class="slot-acts">${alts.map(a => `<button class="btn tiny q${qOf(a)}" data-equip="${a.id}">${U.esc(itemName(a))}</button>`).join('')}${it ? `<button class="btn tiny ghost" data-unequip="${slot}">Unequip</button>` : ''}</div>`}</div>`;
    }).join('')}</div></div>`;
    if (!hiring) h += specBox(m);
    if (!hiring && canRetire(m) && myTowns().length) h += `<div class="pbox sm"><b>Retire to a town</b> <span class="dim">They become one of its notables and steady it.</span><div class="acts">${myTowns().slice(0, 6).map(t => `<button class="btn tiny" data-rtown="${t.id}">${U.esc(t.name)}</button>`).join('')}</div></div>`;
    h += `<div class="row end">${hiring ? `<button class="btn" id="msBack">Back</button>` : `<button class="btn danger ghost" id="msDismiss">Dismiss</button>${canRetire(m) ? '<button class="btn" id="msRetire">Retire with honour</button>' : ''}<button class="btn" id="msReserve" ${m.castellan != null ? 'disabled title="Serving as castellan"' : ''}>${m.castellan != null ? 'Castellan of ' + U.esc(townById(m.castellan).name) : m.reserve ? 'Bring into the line' : 'Move to reserve'}</button><button class="btn primary" id="msBack">Done</button>`}</div>`;
    c.innerHTML = h;
    e$('msBack').onclick = () => this.back();
    if (!hiring) {
      e$('msDismiss').onclick = () => this.confirm(`Dismiss ${m.name}?`, 'They leave the company for good and take their equipped gear.', 'Dismiss', () => { removeMerc(m, 'was dismissed from the company'); this.back(); });
      e$('msReserve').onclick = () => { if (m.castellan != null) return; m.reserve = !m.reserve; this.rerender(); };
      c.querySelectorAll('[data-rtown]').forEach(b => b.onclick = () => { const t = townById(+b.dataset.rtown); this.confirm(`Retire ${m.name} to ${t.name}?`, 'They leave the company for good and become one of the town\'s notables.', 'Retire them', () => { retireToTown(m, t); this.closeAll(); this.side(); }); });
      c.querySelectorAll('[data-spec]').forEach(b => b.onclick = () => { chooseSpec(m, b.dataset.spec); this.rerender(); this.side(); });
      const rt = e$('msRetire'); if (rt) rt.onclick = () => this.confirm(`Retire ${m.name}?`, 'They leave the company for good and join the hall of legends. Everyone else learns from them (+60 experience) and your renown grows.', 'Retire them', () => { retireMerc(m); this.back(); });
      const rs = e$('msRespec'); if (rs) rs.onclick = () => this.confirm(`Retrain ${m.name}?`, `All perks are forgotten and the points returned, for ${respecCost(m)} crowns.`, 'Retrain', () => { G.crowns -= respecCost(m); respec(m); this.rerender(); });
      c.querySelectorAll('[data-perk]').forEach(b => b.onclick = () => {
        const k = b.dataset.perk; m.perks.push(k); m.perkPts--; if (k === 'brawny') m.hp += 12;
        addLog(`${m.name} learned ${PERKS[k].name}.`, 'company'); this.rerender();
      });
      c.querySelectorAll('[data-equip]').forEach(b => b.onclick = () => { const msg = equip(m, +b.dataset.equip); if (msg) this.toast(msg); this.rerender(); });
      c.querySelectorAll('[data-unequip]').forEach(b => b.onclick = () => { const s = b.dataset.unequip; G.stash.push(m[s]); m[s] = null; this.rerender(); });
    }
  },

  /* ----- events ----- */
  showEvent(e, c) {
    G.running = false;
    Sfx.play('event');
    this.open(card => {
      const sc = SCENES[e.scene] || SCENES.grey;
      const star = c.m ? portraitImg(mercDoll(c.m), 128, 'pt ev-pt') : '';
      const co = c.b ? portraitImg(mercDoll(c.b), 96, 'pt ev-pt2') : '';
      card.innerHTML = `<div class="ev-art" style="--a:${sc[0]};--b:${sc[1]}"><div class="ev-moon"></div><div class="ev-ground"></div>${co}${star}<h2>${U.esc(e.title)}</h2></div>
        <div class="ev-body"><p>${U.esc(e.text(c))}</p><div class="choices">${e.choices.map((ch, i) => {
          const k = ch.check && ch.check(c);
          const label = typeof ch.label === 'function' ? ch.label(c) : ch.label;
          return `<button class="choice" data-i="${i}">${U.esc(label)}${k ? `<span class="check">${U.esc(k.m.name.split(' ')[0])} · ${STAT_LABEL[k.stat]} ${k.p}%</span>` : ''}</button>`;
        }).join('')}</div></div>`;
      card.querySelectorAll('.choice').forEach(b => b.onclick = () => {
        const r = Events.resolveChoice(e, c, e.choices[+b.dataset.i]);
        card.querySelector('.ev-body').innerHTML = `${r.check ? `<div class="roll ${r.ok ? 'ok' : 'bad'}">${r.ok ? 'Success' : 'Failure'} · ${U.esc(r.check.m.name)} (${r.check.p}%)</div>` : ''}<p>${U.esc(r.text)}</p><div class="row end"><button class="btn primary" id="evOk">Continue</button></div>`;
        e$('evOk').onclick = () => { this.closeAll(); if (G.player.tx != null) G.running = true; };
        this.side();
      });
    }, { cls: 'event', closable: false });
  },

  /* ----- encounters ----- */
  openEncounter(enc) {
    const p = enc.party;
    G.running = false;
    const hostileP = hostileToPlayer(p);
    const r = p.rivalId && rivalById(p.rivalId);
    const sample = r ? unitFromRival(r) : enemyUnitsFor(Object.assign({}, p, { rivalId: null, strength: 1 }))[0];
    const est = U.clamp(Math.round(p.strength * (p.kind === 'camp' ? 0.7 : 0.85)), 2, 11);
    const terrain = onRoad(p.x, p.y) ? 'road' : terrainAt(p.x, p.y);
    const retreatP = Math.round(100 * U.clamp(0.6 + (9 - p.speed) * 0.06 - (p.kind === 'rival' ? 0.2 : 0), 0.15, 0.9));
    this.open(c => {
      let desc;
      if (r) desc = r.met ? `${r.name} again. ${r.escapes ? 'They wear the scars you gave them' + (r.scars.length ? ' (' + r.scars[r.scars.length - 1].toLowerCase() + ')' : '') + '.' : ''} ${rivalTitle(r)} now, with a bigger band and better steel.` : `The band is led by ${r.name}, a ${rivalTitle(r).toLowerCase()} with a reputation along these roads.`;
      if (r && r.arch) desc += ` They call ${r.name.split(' ')[0]} ${ARCHETYPES[r.arch].title}: ${ARCHETYPES[r.arch].desc.toLowerCase()}`;
      else if (p.kind === 'camp') desc = 'A palisade of sharpened stakes, smoke from cookfires, and lookouts already shouting.';
      else if (p.kind === 'den') desc = 'Bones litter the mouth of a cave. Yellow eyes in the dark.';
      else if (p.kind === 'wolves') desc = 'The pack spreads out through the grass, circling.';
      else if (p.kind === 'caravan') desc = `Wagons heavy with ${Object.keys(p.cargo || {}).map(g => GOODS[g].name.toLowerCase()).join(', ') || 'goods'}, and hired guards watching you.`;
      else if (p.kind === 'warband') desc = `A ${FACTIONS[p.faction].short} army on the march, banners high.${p.state === 'siege' ? ' They are besieging the town. Its garrison would sally out to help you.' : ''}`;
      else if (p.kind === 'rival') desc = 'They have been following your trail for days.';
      else if (p.kind === 'raiders') desc = 'A ragged band of brigands fanning out through the brush to cut you off. They look hungry.';
      else desc = `A ${PARTY_KINDS[p.kind].label.toLowerCase()} flying ${FACTIONS[p.faction].name} colours.`;
      const warn = MAJOR.includes(p.faction) && !hostileP ? `<div class="warnbox">${FACTIONS[p.faction].name} is not at war with you. Attacking will cost you standing with them (−30) and may make them hunt you.${p.kind === 'caravan' ? ' The town that sent it will suffer.' : ''}</div>` : '';
      c.innerHTML = `<div class="enc-head">${portraitImg(sample.doll, 104, 'pt big')}<div><h2>${U.esc(partyLabel(p))}</h2>
        <div class="row wrap">${chip(FACTIONS[p.faction].name, FACTIONS[p.faction].color)}${hostileP ? '<span class="neg">Hostile</span>' : '<span class="pos">Not hostile</span>'}</div>
        <p>${U.esc(desc)}</p></div></div>
        <div class="stats three"><div><span class="dim">Strength</span><b>${strengthWord(p)}</b></div><div><span class="dim">Fighters</span><b>about ${est}</b></div><div><span class="dim">Ground</span><b>${TERRAIN_NAMES[terrain]}</b></div></div>
        ${warn}
        <div class="row end">${hostileP && !enc.initiated ? `<button class="btn" id="enLeave">Try to slip away (${retreatP}%)</button>` : '<button class="btn" id="enLeave">Leave them be</button>'}
        <button class="btn primary" id="enFight">${hostileP ? 'Attack' : 'Attack anyway'}</button></div>`;
      e$('enFight').onclick = () => { this.closeAll(); Game.fight(p, !!enc.initiated); };
      e$('enLeave').onclick = () => {
        G.player.goal = null; G.player.tx = G.player.ty = null;
        if (hostileP && !enc.initiated && !U.chance(retreatP / 100)) { this.closeAll(); this.toast('They cut off your escape. To arms!', 'battle'); Game.fight(p, false); return; }
        p.ignoreUntil = hourAbs() + 8;
        this.closeAll();
      };
    }, { cls: 'enc', closable: false });
  },

  hall(c) {
    const serving = alive().map(m => ({ name: m.name, bg: BACKGROUNDS[m.bg].name, level: m.level, battles: m.battles, kills: m.kills, fate: m.castellan != null ? 'Serving as castellan' : 'Serving', gear: mercDoll(m), history: m.history.slice(-3) }));
    const all = serving.concat((G.legends || []).slice().reverse());
    c.innerHTML = `<h2>Hall of legends</h2><p class="dim sm">Everyone who has carried ${U.esc(G.company)}'s banner.</p><div class="hall">${all.map(l => `<div class="legend">${l.gear ? portraitImg(l.gear, 48) : ''}<span><b>${U.esc(l.name)}</b><span class="dim sm">L${l.level} ${U.esc(l.bg)} · ${l.battles} battles · ${l.kills} kills</span><span class="sm ${/Fell|Deserted/.test(l.fate) ? 'neg' : /Retired/.test(l.fate) ? 'gold' : 'pos'}">${U.esc(l.fate)}</span>${(l.history || []).length ? `<span class="dim sm">${U.esc(l.history.join(' · '))}</span>` : ''}</span></div>`).join('')}</div>
      <div class="row end"><button class="btn primary" id="hlBack">Back</button></div>`;
    e$('hlBack').onclick = () => this.back();
  },
  /* Alerts raised by the simulation: sieges, revolts, peace offers, quest scenes. */
  showAlert(a) {
    if (a.type === 'ending') { Sfx.play('win'); this.showEpilogue(a.key, true); return; }
    if (a.type === 'succession') { Council.succession(a); return; }
    if (a.type === 'wevent') { showWorldEvent(); return; }
    if (a.type === 'petition') { const card = typeof petitionCard === 'function' && petitionCard(); if (card) this.showEvent(card, {}); return; }
    if (a.type === 'crownwar') { if (G.crownWar && G.crownWar.active) this.showEvent(crownWarCard(), {}); return; }
    if (a.type === 'invasion') { const I = G.invasion; this.showEvent({ title: 'Sails in the north', scene: 'storm', text: () => `Dragon-prowed longships darken the northern sea: the Skarn Reavers, led by ${I.jarl}. They will land wave after wave on the coast and burn whatever they cannot carry. Every house in the Marches is their enemy, and so are you.`, choices: [
      { label: 'Muster the company', ok: () => { for (const m of alive()) changeMood(m, hasT(m, 'brave') ? 8 : 2); return 'The Reavers\' fleets are marked on your map. Catch them at sea with a ship, or meet them where they land. Their jarl carries a legendary hoard.'; } },
      { label: 'Profit from the chaos', ok: () => { G.crowns += 150; return 'Grain and swords will fetch a fortune now. +150 crowns from early sales.'; } }] }, {}); return; }
    if (a.type === 'coalition') {
      const C = G.coalition; if (!C) return;
      this.open(c => { c.innerHTML = `<h2>A coalition rises against you</h2><p>${C.members.map(f => U.esc(FACTIONS[f].name)).join(', ')} have sworn to break ${U.esc(G.company)}. You hold too much of the Marches for their liking.</p><p class="dim sm">Their hosts will march on your towns every two weeks or so for the next ${C.until - G.day} days. Hold out, or lose enough towns that they feel safe again (${COALITION_AT - 3} or fewer), and the coalition will dissolve.</p><div class="row end"><button class="btn primary" id="coOk">To arms</button></div>`; e$('coOk').onclick = () => this.closeAll(); });
      return;
    }
    if (a.type === 'quest') {
      const q = (G.quests || []).find(x => x.id === a.id), m = mercById(a.m);
      if (!q) return;
      const e = { title: a.card.title, scene: 'dawn', text: () => a.card.text, choices: a.card.choices };
      this.showEvent(e, { m });
      return;
    }
    this.open(c => {
      if (a.type === 'siege') {
        const t = townById(a.townId), p = partyById(a.partyId);
        const near = U.dist(G.player, t) < 140;
        c.innerHTML = `<h2>${U.esc(t.name)} is under siege!</h2><p>${p ? U.esc(partyLabel(p)) : 'An army'} has surrounded your town. The garrison of ${t.garrison} will hold for a while, but not forever. Break the siege and they will sally out to fight beside you.</p>
          <div class="row end"><button class="btn" id="alNo">Let them hold</button>${near && p ? '<button class="btn" id="alWalls">Man the walls</button>' : ''}<button class="btn primary" id="alGo" ${p ? '' : 'disabled'}>Ride to the rescue</button></div>`;
        const aw = c.querySelector('#alWalls'); if (aw) aw.onclick = () => { this.closeAll(); G.player.x = t.x; G.player.y = t.y; Game.fight(p, true, { defend: true }); };
        e$('alNo').onclick = () => this.closeAll();
        e$('alGo').onclick = () => { this.closeAll(); if (p) { G.player.goal = { type: 'party', id: p.id }; G.player.tx = p.x; G.player.ty = p.y; G.running = true; OW3.cam.follow = true; } };
      } else if (a.type === 'revolt') {
        const t = townById(a.townId);
        c.innerHTML = `<h2>Revolt in ${U.esc(t.name)}</h2><p>The people of ${U.esc(t.name)} have thrown your banner from the walls. It belongs to ${U.esc(FACTIONS[t.owner].name)} now. Lower taxes, a temple or a well-liked castellan keep this from happening.</p><div class="row end"><button class="btn primary" id="alOk">Damn them</button></div>`;
        e$('alOk').onclick = () => this.closeAll();
      } else if (a.type === 'offer') {
        const f = a.f;
        c.innerHTML = `<h2>An envoy from ${U.esc(FACTIONS[f].name)}</h2><p>${U.esc(leaderOf(f).name)} has lost enough men to your company. "Let us stop this. A truce, and no tribute either way."</p><div class="row end"><button class="btn" id="alNo">Refuse</button><button class="btn primary" id="alYes">Accept the truce</button></div>`;
        e$('alNo').onclick = () => { changeRep(f, -5); this.closeAll(); };
        e$('alYes').onclick = () => { setPState(f, 'peace'); this.closeAll(); this.side(); };
      }
    }, { cls: 'small', closable: false });
  },
  openSearch(p) {
    G.running = false;
    const bribe = 60 + G.contra * 10;
    this.open(c => {
      c.innerHTML = `<h2>Halt! Inspection.</h2><p>A ${U.esc(partyLabel(p))} blocks the road. "Open the wagons." Under the sacks are ${G.contra} loads of ${CONTRA.name.toLowerCase()}.</p>
        <div class="col"><button class="btn" id="sBribe" ${G.crowns >= bribe ? '' : 'disabled'}>Bribe the sergeant (${bribe} crowns)</button>
        <button class="btn" id="sBluff">Talk your way out (${U.esc(bestBy('resolve').name.split(' ')[0])}, ${U.clamp(mstat(bestBy('resolve'), 'resolve') - 15, 5, 95)}%)</button>
        <button class="btn" id="sGive">Hand it over and pay the fine (50 crowns)</button>
        <button class="btn danger" id="sFight">Draw steel</button></div>`;
      const done = msg => { if (msg) this.toast(msg, 'company'); this.closeAll(); };
      const confiscate = extra => { addDeed(G.player, 0, 6); const n = G.contra; G.contra = 0; G.crowns = Math.max(0, G.crowns - 50); changeRep(p.faction, -6 - (extra || 0)); addLog(`${FACTIONS[p.faction].short} soldiers seized ${n} loads of contraband.`, 'company'); };
      e$('sBribe').onclick = () => { G.crowns -= bribe; done('The sergeant pockets the coin and waves you on.'); };
      e$('sBluff').onclick = () => { if (U.ri(1, 100) <= mstat(bestBy('resolve'), 'resolve') - 15) done('"Just salt fish, sergeant." They believe you.'); else { confiscate(4); done('They find it. The contraband is seized and you are fined.'); } };
      e$('sGive').onclick = () => { confiscate(0); done('Contraband seized. A fine and a black mark.'); };
      e$('sFight').onclick = () => { this.closeAll(); Game.fight(p); };
    }, { cls: 'small', closable: false });
  },
  openKeepSite() {
    G.running = false;
    this.open(c => {
      c.innerHTML = `<h2>The ruined watchtower</h2><p>A broken tower on a hill, walls tumbled, a well that still runs sweet. A notary from Valcrest Keep holds the deed: ${KEEP_COST} crowns and it is yours to rebuild.</p>
        <p class="dim sm">A keep gives you a home: upgrades for walls, barracks, a training yard and a smithy, and in time a banner of your own.</p>
        <div class="row end"><button class="btn" id="kLeave">Not yet</button><button class="btn primary" id="kBuy" ${G.crowns >= KEEP_COST ? '' : 'disabled'}>Buy it (${KEEP_COST})</button></div>`;
      e$('kLeave').onclick = () => this.closeAll();
      e$('kBuy').onclick = () => { const t = buyKeep(); this.closeAll(); if (t) { Sfx.play('coin'); this.side(); this.townTab = 'keep'; this.openTown(t, ['Welcome to Greywatch.']); } };
    }, { cls: 'small' });
  },

  /* ----- towns ----- */
  openTown(t, msgs) {
    G.running = false;
    if (hostile(t.owner, 'player')) {
      this.open(c => {
        c.innerHTML = `<h2>${U.esc(t.name)}</h2><p>The gates are barred. Crossbows track you from the walls. ${FACTIONS[t.owner].name} considers your company an enemy.</p><div class="row end"><button class="btn primary" id="tLeave">Ride on</button></div>`;
        e$('tLeave').onclick = () => { G.player.goal = null; this.closeAll(); };
      }, { cls: 'small' });
      return;
    }
    if (!t.recruits.length && G.day >= t.recruitDay) { genRecruits(t); t.recruitDay = G.day + U.ri(6, 8); }
    this.townMsgs = msgs || [];
    this.open(c => this.townScreen(c, t), { cls: 'town', onClose: () => { G.player.goal = { type: 'town', id: t.id, arrived: true }; Game.save(); } });
  },

  townScreen(c, t) {
    const tabs = [['board', 'Notice board'], ['market', 'Market'], ['recruit', 'Recruits'], ['armory', 'Armoury'], ['tavern', 'Tavern']];
    if (notablesOf(t).length) tabs.splice(1, 0, ['people', 'People']);
    if (t.kind === 'keep') { tabs.splice(0, 1); tabs.unshift(['keep', 'Your keep']); if (this.townTab === 'board') this.townTab = 'keep'; }
    else if (t.owner === 'player') { tabs.splice(0, 1); tabs.unshift(['rule', 'Rule']); if (this.townTab === 'board') this.townTab = 'rule'; }
    if (!tabs.some(x => x[0] === this.townTab)) this.townTab = tabs[0][0];
    const st = [];
    if (t.siege) st.push('<span class="neg">Under siege</span>');
    if (t.raidedUntil > G.day) st.push(`<span class="neg">Sacked, recovering for ${t.raidedUntil - G.day} days</span>`);
    const due = G.contracts.filter(k => k.status === 'done' && k.townId === t.id);
    let h = `${TownView.init() ? '<div class="town3d-host" id="t3host"></div>' : ''}<div class="town-head" style="--c:${FACTIONS[t.owner].color}"><div><h2>${U.esc(t.name)}</h2><div class="row wrap">${fchip(t.owner)}<span class="dim">${TOWN_KINDS[t.kind].label}</span><span class="dim">Garrison ${t.garrison}</span><span class="dim">Prosperity ${Math.round(t.prosperity)}</span><span class="dim">${fameWord(t)}</span>${infamyWord(t) ? `<span class="neg">${infamyWord(t)}</span>` : ''}${st.join('')}${t.plague ? '<span class="neg">Plague</span>' : ''}</div></div><span class="row">${canAssault(t) ? '<button class="btn danger" id="tAssault">Assault the walls</button>' : ''}<button class="btn" id="tClose">Leave town</button></span></div>`;
    if (this.townMsgs.length) h += `<div class="okbox">${this.townMsgs.map(U.esc).join('<br>')}</div>`;
    if (due.length) h += `<div class="okbox">${due.map(k => `<div class="row sb"><span>${U.esc(k.title)}: complete</span><button class="btn primary tiny" data-collect="${k.id}">Collect ${k.reward} crowns</button></div>`).join('')}</div>`;
    h += fairBox(t) + storyBox(t) + electionBox(t);
    h += `<div class="ttabs">${tabs.map(([k, l]) => `<button data-ttab="${k}" class="${this.townTab === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="tbody">`;
    h += this['town_' + this.townTab](t);
    h += '</div>';
    c.innerHTML = h;
    if (e$('t3host')) TownView.attach(e$('t3host'), t);
    e$('tClose').onclick = () => this.back();
    const as = c.querySelector('#tAssault');
    if (as) as.onclick = () => this.confirm(`Assault ${t.name}?`, `${FACTIONS[t.owner].name} will treat it as war. The garrison (${t.garrison}) will fight from behind its walls. Win, and the town is yours.`, 'Storm the gates', () => { this.closeAll(); Game.fight(assaultParty(t), true); });
    c.querySelectorAll('[data-ttab]').forEach(b => b.onclick = () => { this.townTab = b.dataset.ttab; this.townMsgs = []; this.rerender(); });
    c.querySelectorAll('[data-collect]').forEach(b => b.onclick = () => { turnIn(G.contracts.find(k => k.id === +b.dataset.collect)); Sfx.play('coin'); Tutorial.on('paid'); this.rerender(); });
    const tf = c.querySelector('#tFair'); if (tf) tf.onclick = () => this.showEvent(fairCard(t), {});
    const ts = c.querySelector('#tStory'); if (ts) ts.onclick = () => { if (startLocalStory(t)) { this.closeAll(); this.showAlert(G.alert); G.alert = null; } };
    c.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { const e = backCandidate(t, +b.dataset.back); if (e) this.toast(e); this.rerender(); this.hud(); });
    this.bindTown(c, t);
  },

  town_board(t) {
    let h = '';
    const supply = G.contracts.filter(k => k.status === 'active' && k.type === 'supply' && k.townId === t.id);
    for (const k of supply) h += `<div class="offer"><div class="row sb"><b>${U.esc(k.title)}</b><span class="gold">${k.reward}</span></div><div class="dim sm">You carry ${G.cargo[k.good]}/${k.qty} ${GOODS[k.good].name}</div><button class="btn primary tiny" data-deliver="${k.id}" ${G.cargo[k.good] >= k.qty ? '' : 'disabled'}>Hand over</button></div>`;
    if (!t.board.length) h += `<p class="dim">The board is bare${t.siege ? ': nobody posts work in a town under siege' : ''}. New notices go up in ${Math.max(1, t.boardDay - G.day)} days.</p>`;
    const activeN = G.contracts.filter(k => k.status === 'active').length;
    for (const o of t.board) {
      const typ = { lair: 'Lair', bounty: 'Bounty', war: 'War', supply: 'Supply', delivery: 'Courier' }[o.type];
      const tp = o.targetId && partyById(o.targetId);
      const dist = tp ? Math.round(U.dist(tp, t)) : o.destId != null ? Math.round(U.dist(townById(o.destId), t)) : 0;
      h += `<div class="offer ${o.type}"><div class="row sb"><b>${U.esc(o.title)}</b><span class="gold">${o.reward} crowns</span></div>
        <div class="row wrap sm"><span class="tag t-${o.type}">${typ}</span>${fchip(o.issuer)}<span class="dim">${o.days} days</span>${dist ? `<span class="dim">${Math.round(dist / 9 / 24 * 10) / 10} days' ride</span>` : ''}${tp ? `<span class="dim">${strengthWord(tp)}</span>` : ''}</div>
        <p>${U.esc(o.desc)}</p><button class="btn primary tiny" data-accept="${o.id}" ${activeN >= 4 ? 'disabled title="At most 4 active contracts"' : ''}>Accept</button></div>`;
    }
    return h;
  },
  town_people(t) {
    const ns = notablesOf(t);
    return `<p class="dim sm">The people who matter in ${U.esc(t.name)}. They hear what you do, here and in nearby towns. At 50+ opinion each grants a lasting favour.</p>` + ns.map(n => `<div class="recruit notable">${portraitImg(Object.assign({}, n.look, { armor: n.role === 'priest' ? 'rags' : 'gambeson', helmet: n.role === 'priest' ? 'hood' : 'none', tabard: n.role === 'priest' ? '#e8e2d0' : FACTIONS[t.owner].color }), 64)}
      <div><b>${U.esc(n.name)}</b> <span class="dim sm">${NOTABLE_ROLES[n.role]} · ${NOTABLE_TRAITS[n.trait].name}: ${NOTABLE_TRAITS[n.trait].desc}</span>
      <div class="row sb sm"><span>Opinion of you: <b class="${n.opinion >= 30 ? 'pos' : n.opinion < -10 ? 'neg' : ''}">${opinionWord(n.opinion)} (${n.opinion})</b></span><span class="${n.opinion >= 50 ? 'pos' : 'dim'}">${NOTABLE_PERKS[n.role]}${n.opinion >= 50 ? '' : ' at 50'}</span></div>
      ${bar(n.opinion + 100, 200, 'pros')}
      <div class="acts" style="margin-top:6px"><button class="btn tiny" data-nb="${n.id}:befriend">Gift (40)</button><button class="btn tiny" data-nb="${n.id}:bribe">Bribe (120)</button><button class="btn tiny" data-nb="${n.id}:threaten">Threaten</button><button class="btn tiny primary" data-nb="${n.id}:favour" ${n.opinion >= 20 ? '' : 'disabled'}>Ask for work</button></div></div></div>`).join('');
  },
  town_rule(t) {
    ensureRealm(t);
    const c = castellanOf(t), cands = alive().filter(m => !m.castellan || m.castellan === t.id);
    let h = `<div class="stats three"><div><span class="dim">Loyalty</span><b class="${t.loyalty < 25 ? 'neg' : t.loyalty > 60 ? 'pos' : ''}">${Math.round(t.loyalty)} <span class="dim sm">${townLoyaltyDrift(t) >= 0 ? '+' : ''}${townLoyaltyDrift(t).toFixed(1)}/day</span></b></div><div><span class="dim">Taxes</span><b class="gold">${townTaxes(t)}/wk</b></div><div><span class="dim">Garrison</span><b>${t.garrison}</b></div></div>`;
    if (t.loyalty < 25) h += '<div class="warnbox">The people are restless. If loyalty stays under 20 with a thin garrison, they will rise.</div>';
    h += `<div class="pbox"><b>Taxes</b><div class="acts" style="margin-top:6px">${Object.keys(TAX_LEVELS).map(k => `<button class="btn tiny${t.tax === k ? ' on' : ''}" data-tax="${k}">${TAX_LEVELS[k].name} (×${TAX_LEVELS[k].mult})</button>`).join('')}</div></div>`;
    h += `<div class="pbox"><b>Castellan</b><p class="dim sm">A mercenary who stays behind to hold the town. Loyal and pious castellans calm the people, greedy ones skim more tax, brave ones keep a bigger garrison, bloodthirsty ones crush revolts and are hated for it. They leave the fighting line while they serve.</p>
      <div class="acts">${cands.map(m => `<button class="btn tiny${c === m ? ' on' : ''}" data-cast="${m.id}">${U.esc(m.name)} <span class="dim">L${m.level} ${m.traits.map(x => TRAITS[x].name).join('/')}</span></button>`).join('')}${c ? '<button class="btn tiny ghost" data-cast="0">Recall</button>' : ''}</div></div>`;
    h += '<div class="items">' + Object.keys(TOWN_BUILDS).map(k => { const b = TOWN_BUILDS[k]; return `<div class="item"><b>${b.name}${t.builds[k] ? ' <span class="pos">· built</span>' : ''}</b><span class="dim sm">${b.desc}</span>${t.builds[k] ? '<span></span>' : `<button class="btn tiny" data-tb="${k}" ${G.crowns >= b.cost ? '' : 'disabled'}>Build ${b.cost}</button>`}</div>`; }).join('') + '</div>';
    h += policyBox(t);
    h += houseBox(t);
    if (typeof minorBox === 'function') h += minorBox(t);
    h += this.industryBox(t, true);
    return h;
  },
  industryBox(t, own) {
    const have = industriesOf(t);
    let h = `<div class="pbox"><b>Industry</b> <span class="dim sm">${have.length ? have.map(k => INDUSTRIES[k].name).join(', ') : 'none yet'} · up to ${MAX_INDUSTRIES} per town</span>
      <p class="dim sm">Works change what the town makes. Cheaper goods here mean bigger caravan profits, and a busy town grows richer.</p>`;
    if (own) h += '<div class="items">' + Object.keys(INDUSTRIES).map(k => { const I = INDUSTRIES[k]; const ok = canBuildIndustry(t, k); return `<div class="item"><b>${I.name}${have.includes(k) ? ' <span class="pos">· working</span>' : ''}</b><span class="dim sm">${I.desc}</span>${have.includes(k) ? '<span></span>' : `<button class="btn tiny" data-ind="${k}" ${ok && G.crowns >= I.cost ? '' : 'disabled'}>Build ${I.cost}</button>`}</div>`; }).join('') + '</div>';
    return h + '</div>';
  },
  town_keep(t) {
    const K = t.keep || {};
    let h = `<p class="dim sm">Greywatch is yours. Upkeep is ${keepUpkeep()} crowns a week${typeof keepGrace === 'function' && keepGrace() ? ' (light while the keep is new)' : ''}; its tolls and rents bring in ${typeof keepIncome === 'function' ? keepIncome() : 0}. Your reserve rests here, and every upgrade makes the company stronger.</p><div class="items">`;
    for (const k in KEEP_UPGRADES) {
      const u = KEEP_UPGRADES[k];
      h += `<div class="item"><b>${u.name}${K[k] ? ' <span class="pos">· built</span>' : ''}</b><span class="dim sm">${u.desc}</span>${K[k] ? '<span></span>' : `<button class="btn tiny" data-up="${k}" ${G.crowns >= u.cost ? '' : 'disabled'}>Build ${u.cost}</button>`}</div>`;
    }
    h += '</div>';
    if (K.smithy) {
      h += `<div class="pbox"><b>The forge</b><p class="dim sm">Turn iron and timber from your wagon into gear. Results are usually fine and sometimes masterwork. You carry ${G.cargo.iron} iron and ${G.cargo.timber} timber. Reforge stash items from the Armoury tab.</p><div class="items">` + CRAFTABLE.map(b => { const r = recipe(b); return `<div class="item"><b>${ITEMS[b].name}</b><span class="dim sm">${itemStats(b)} · needs ${r.iron} iron${r.timber ? ', ' + r.timber + ' timber' : ''}, ${r.crowns} crowns</span><button class="btn tiny" data-craft="${b}" ${canCraft(b) ? '' : 'disabled'}>Forge</button></div>`; }).join('') + '</div></div>';
    }
    if (G.indep) h += `<div class="okbox"><b>${U.esc(G.company)} flies its own banner.</b> Ride to any town and choose "Assault the walls" to take it. Your towns pay taxes each payday, and the great houses will come for them.</div>`;
    else h += `<div class="pbox"><b>Raise your own banner</b><p class="dim sm">Needs 3 upgrades and Famed renown (320). You become a power in your own right: you can storm towns and rule them, and every faction will think less of you. ${keepLevel()}/3 upgrades · renown ${G.renown || 0}/320.</p><button class="btn primary tiny" id="kBanner" ${canRaiseBanner() ? '' : 'disabled'}>Raise the banner</button></div>`;
    return h;
  },
  town_market(t) {
    let h = `<div class="row sb"><span class="dim">Cargo ${cargoUsed()}/${cargoCap()} · Crowns <b class="gold">${fmt(G.crowns)}</b></span><span class="dim sm">Prices move with supply. Arrows compare to the region.</span></div>
      <div class="scroll"><table class="mkt"><thead><tr><th>Good</th><th>Stock</th><th>Buy</th><th class="hidephone">30 days</th><th>Sell</th><th>Have</th><th></th></tr></thead><tbody>`;
    for (const g of GOOD_KEYS) {
      const p = priceOf(t, g), s = sellPriceOf(t, g), avg = avgPrice(g);
      const tr = p > avg * 1.15 ? '<span class="neg">▲</span>' : p < avg * 0.85 ? '<span class="pos">▼</span>' : '';
      h += `<tr><td><b>${GOODS[g].name}</b></td><td>${Math.round(t.stock[g])}</td><td>${p} ${tr}</td><td class="hidephone">${sparkline(priceHistory(t, g))}</td><td>${s}</td><td>${G.cargo[g]}</td>
        <td class="acts"><button class="btn tiny" data-buy="${g}:1">+1</button><button class="btn tiny" data-buy="${g}:5">+5</button><button class="btn tiny" data-sell="${g}:1" ${G.cargo[g] ? '' : 'disabled'}>−1</button><button class="btn tiny" data-sell="${g}:99" ${G.cargo[g] ? '' : 'disabled'}>Sell all</button></td></tr>`;
    }
    const fp = foodPrice(t), ms = alive().length;
    h += `</tbody></table></div><div class="pbox row sb wrap"><span><b>Provisions</b> <span class="dim">${fp} crowns each · you have ${G.food} (${ms ? Math.floor(G.food / ms) : 0} days)</span></span>
      <span class="acts"><button class="btn tiny" data-food="5">+5</button><button class="btn tiny" data-food="10">+10</button><button class="btn tiny" data-food="25">+25</button></span></div>
      ${this.contraRow(t)}
      ${this.caravanBox(t)}
      ${harbourBox(t)}
      ${t.owner === 'player' ? '' : this.industryBox(t, false)}
      <div class="pbox row sb wrap"><span><b>Wagons</b> <span class="dim">${G.wagons || 1} owned · each adds 15 cargo space and costs 6 crowns a week</span></span>
      <button class="btn tiny" id="tWagon" ${G.crowns >= WAGON_COST && (G.wagons || 1) < 5 ? '' : 'disabled'}>Buy a wagon (${WAGON_COST})</button></div>`;
    return h;
  },
  caravanBox(t) {
    if (t.owner !== 'player' && hostile(t.owner, 'player')) return '';
    const mine = myCaravans();
    if (!this.carSel || this.carSel.town !== t.id) { // start on the most profitable good from this town
      let best = { g: GOOD_KEYS[0], p: -1e9 };
      for (const g of GOOD_KEYS) for (const o of G.towns) if (o !== t && o.kind !== 'keep' && !hostile(o.owner, 'player') && t.stock[g] >= 12) { const p = caravanQuote(t, o, g, 10).profit; if (p > best.p) best = { g, p }; }
      this.carSel = { g: best.g, qty: 10, to: null, town: t.id };
    }
    const sel = this.carSel;
    const dests = G.towns.filter(o => o !== t && o.kind !== 'keep' && !hostile(o.owner, 'player')).map(o => ({ o, q: caravanQuote(t, o, sel.g, sel.qty) })).sort((a, b) => b.q.profit - a.q.profit).slice(0, 5);
    if (!sel.to || !dests.some(d => d.o.id === sel.to)) sel.to = dests[0] && dests[0].o.id;
    const pick = dests.find(d => d.o.id === sel.to);
    const log = (G.caravanLog || []).slice(-3).reverse().map(l => `<span class="${l.net >= 0 ? 'pos' : 'neg'}">day ${l.day}: ${l.to === 'lost' ? 'plundered' : l.to} ${l.net >= 0 ? '+' : ''}${l.net}</span>`).join(' · ');
    return `<div class="pbox"><div class="row sb wrap"><b>Send a caravan</b><span class="dim sm">${mine.length}/${MAX_PCARAVANS} on the road${mine.length ? ': ' + mine.map(p => '→ ' + U.esc(townById(p.dest).name)).join(', ') : ''}</span></div>
      <p class="dim sm">Hire drivers and guards, buy goods here and sell them in another town. Caravans travel the roads on their own and brigands or your enemies can take them.</p>
      <div class="acts">${GOOD_KEYS.map(g => `<button class="btn tiny${sel.g === g ? ' on' : ''}" data-cg="${g}">${GOODS[g].name}</button>`).join('')}<span class="dim sm" style="margin:0 4px">loads</span>${[10, 20, 30].map(n => `<button class="btn tiny${sel.qty === n ? ' on' : ''}" data-cq="${n}">${n}</button>`).join('')}</div>
      <div class="acts" style="margin-top:6px">${dests.map(d => `<button class="btn tiny${sel.to === d.o.id ? ' on' : ''}" data-cto="${d.o.id}">${U.esc(d.o.name)} <span class="${d.q.profit >= 0 ? 'pos' : 'neg'}">${d.q.profit >= 0 ? '+' : ''}${d.q.profit}</span></button>`).join('')}</div>
      ${pick ? `<div class="row sb wrap" style="margin-top:6px"><span class="dim sm">Goods ${pick.q.cost} + hire ${pick.q.hire} · sells for about ${pick.q.sell} · ${pick.q.days} days on the road</span><button class="btn tiny primary" id="tCaravan" ${mine.length < MAX_PCARAVANS && G.crowns >= pick.q.cost + pick.q.hire && t.stock[sel.g] >= sel.qty + 2 ? '' : 'disabled'}>Send (${pick.q.cost + pick.q.hire})</button></div>` : ''}
      ${log ? `<div class="sm" style="margin-top:4px">${log}</div>` : ''}</div>`;
  },
  contraRow(t) {
    if (sellsContra(t)) return `<div class="pbox row sb wrap"><span><b>${CONTRA.name}</b> <span class="dim">contraband, ${contraBuyPrice(t)} a load · you carry ${G.contra || 0}. Sells for far more elsewhere, but patrols search wagons.</span></span><span class="acts"><button class="btn tiny" data-cbuy="1">+1</button><button class="btn tiny" data-cbuy="5">+5</button></span></div>`;
    if (!G.contra) return '';
    return `<div class="pbox row sb wrap"><span><b>${CONTRA.name}</b> <span class="dim">a fence will take it for ${contraSellPrice(t)} a load · you carry ${G.contra}</span></span><button class="btn tiny" data-csell="1">Sell all</button></div>`;
  },
  town_recruit(t) {
    if (!t.recruits.length) return '<p class="dim">Nobody here is looking for work. Check back in a few days.</p>';
    const full = alive().length >= rosterCap();
    return `<p class="dim sm">${full ? `Your company is full (${rosterCap()}). Only 8 can take the field; the rest wait in reserve.` : 'Hire cost is paid now; wages weekly.'}</p><div class="recruits">` + t.recruits.map((m, i) => {
      const cost = hireCost(m);
      return `<div class="recruit">${portraitImg(mercDoll(m), 64)}<div><b>${U.esc(m.name)}</b><div class="dim sm">L${m.level} ${BACKGROUNDS[m.bg].name} · ${m.traits.map(x => TRAITS[x].name).join(', ')}</div>
        <div class="dim sm">Mel ${mstat(m, 'melee')} · Rng ${mstat(m, 'ranged')} · HP ${mstat(m, 'mhp')} · Res ${mstat(m, 'resolve')} · ${U.esc(itemName(m.weapon))}</div>
        <div class="row wrap"><span class="gold">${cost} crowns</span><span class="dim sm">${m.wage}/week</span><button class="btn tiny" data-inspect="${i}">Inspect</button><button class="btn primary tiny" data-hire="${i}" ${full || G.crowns < cost ? 'disabled' : ''}>Hire</button></div></div></div>`;
    }).join('') + '</div>';
  },
  town_armory(t) {
    const g = gearFactor(t, 'sword');
    let h = `<p class="dim sm">${g > 1.25 ? `<span class="neg">Iron is scarce around here: metal gear costs ×${g.toFixed(1)}.</span>` : g < 0.9 ? `<span class="pos">Iron is cheap around here: metal gear costs ×${g.toFixed(1)}.</span>` : 'Prices are about normal.'} ${TOWN_KINDS[t.kind].smith ? '' : 'No proper smithy; only basic gear.'}</p><div class="items">`;
    if (!t.shop.length) h += '<p class="dim">Sold out.</p>';
    for (const it of t.shop) {
      const p = itemBuyPrice(t, it);
      h += `<div class="item"><b class="q${qOf(it)}">${U.esc(itemName(it))}</b><span class="dim sm">${SLOT_NAMES[ITEMS[it.base].slot]} · ${itemStats(it)}</span><button class="btn tiny" data-ibuy="${it.id}" ${G.crowns < p ? 'disabled' : ''}>Buy ${p}</button></div>`;
    }
    h += '</div><h4>Your stash</h4><div class="items">';
    if (!G.stash.length) h += '<p class="dim">Empty. Spare gear from battles ends up here; equip it from a mercenary\'s sheet.</p>';
    for (const it of G.stash) h += `<div class="item"><b class="q${qOf(it)}">${U.esc(itemName(it))}</b><span class="dim sm">${SLOT_NAMES[ITEMS[it.base].slot]} · ${itemStats(it)}</span><span class="acts">${keepHas('smithy') && t.kind === 'keep' && !it.unique && qOf(it) < 3 ? `<button class="btn tiny" data-reforge="${it.id}" title="${reforgeCost(it).iron} iron, ${reforgeCost(it).crowns} crowns">Reforge</button>` : ''}<button class="btn tiny" data-isell="${it.id}">Sell ${itemSellPrice(t, it)}</button></span></div>`;
    return h + '</div>';
  },
  town_tavern(t) {
    const ms = alive(), cost = freeRest(t) ? 0 : ms.length * 4;
    const hurt = ms.filter(m => m.hp < mstat(m, 'mhp') || m.injuries.length).length;
    const rumours = this.rumours(t);
    return `<div class="pbox"><b>Rest a day</b><p class="dim sm">Beds, hot food and a surgeon. Wounded heal twice as fast. ${hurt} of ${ms.length} need it. The world keeps turning while you rest.</p>
      <button class="btn primary tiny" id="tRest" ${G.crowns < cost ? 'disabled' : ''}>Rest for ${cost} crowns</button></div>
      ${t.kind === 'keep' || t.owner === 'player' ? '' : this.stakeBox(t)}
      ${canHireCompany(t) ? `<div class="pbox"><b>Hire a free company</b><p class="dim sm">${G.hired && G.hired.until > G.day ? `${U.esc(G.hired.name)} ride with you for ${G.hired.until - G.day} more days.` : 'Three veteran lances will join your battles for 10 days. They do not take a share of the loot, only the fee.'}</p><button class="btn tiny" id="tHireCo" ${G.crowns >= companyCost() && !(G.hired && G.hired.until > G.day) ? '' : 'disabled'}>Hire (${companyCost()})</button></div>` : ''}
      ${t.kind === 'keep' ? '' : spyBox(t)}
      <div class="pbox"><b>Talk at the bar</b>${rumours.map(r => `<p class="rumour">“${U.esc(r)}”</p>`).join('')}</div>`;
  },
  stakeBox(t) {
    const has = (G.stakes || []).includes(t.id), cost = stakeCost(t);
    const inc = Math.round(t.prosperity * 0.7);
    return `<div class="pbox"><b>Workshop stake</b><p class="dim sm">${has ? `You own a stake in ${U.esc(t.name)}'s workshops. It pays about ${inc} crowns each payday while the town prospers and its masters don't hate you.` : `Buy into ${U.esc(t.name)}'s workshops for a weekly cut: about ${inc} crowns at today's prosperity. A sacked or hostile town pays nothing.`}</p>
      ${has ? '' : `<button class="btn tiny" id="tStake" ${G.crowns >= cost ? '' : 'disabled'}>Buy a stake (${cost})</button>`}</div>`;
  },
  rumours(t) {
    const out = [];
    const seed = G.day * 31 + t.id;
    const wars = MAJOR.flatMap((a, i) => MAJOR.slice(i + 1).filter(b => diplo(a, b) === 'war').map(b => [a, b]));
    if (wars.length) { const [a, b] = wars[seed % wars.length]; out.push(`${FACTIONS[a].name} and ${FACTIONS[b].name} are still at each other's throats. Good time to be a sword for hire.`); }
    for (const f of MAJOR) { const wb = partyById(G.factions[f].warband); if (wb && wb.target) { out.push(`They say the ${FACTIONS[f].short} warband is heading for ${townById(wb.target.id).name}.`); break; } }
    const rv = G.rivals.find(r => r.alive && r.partyId);
    if (rv) { const p = partyById(rv.partyId); if (p) out.push(`${rv.name} was seen ${regionName(p)}. Nasty piece of work.`); }
    let best = null; for (const g of GOOD_KEYS) for (const o of G.towns) { const pr = priceOf(o, g) / GOODS[g].base; if (!best || pr > best.pr) best = { g, o, pr }; }
    if (best && best.pr > 1.4) out.push(`${best.o.name} would pay through the nose for ${GOODS[best.g].name.toLowerCase()} right now.`);
    const camp = G.parties.find(p => p.kind === 'camp' && !p.revealed && U.dist(p, t) < 400);
    if (camp && seed % 2 === 0) { camp.revealed = true; out.push(`There's a brigand camp ${regionName(camp)}. I've marked it on your map, free of charge.`); }
    if (!out.length) out.push('Quiet times. Too quiet, if you ask me.');
    return out.slice(0, 3);
  },

  bindTown(c, t) {
    const q = s => c.querySelectorAll(s);
    q('[data-nb]').forEach(b => b.onclick = () => { const [id, act] = b.dataset.nb.split(':'); const n = G.notables.find(x => x.id === +id); const msg = { befriend, bribe, threaten, favour: askFavour }[act](n); this.townMsgs = [msg]; this.rerender(); this.side(); });
    q('[data-tax]').forEach(b => b.onclick = () => { t.tax = b.dataset.tax; this.rerender(); });
    q('[data-cast]').forEach(b => b.onclick = () => { const id = +b.dataset.cast; setCastellan(t, id ? mercById(id) : null); this.rerender(); this.side(); });
    q('[data-tb]').forEach(b => b.onclick = () => { if (buildTownWork(t, b.dataset.tb)) Sfx.play('coin'); this.rerender(); });
    const sp = c.querySelector('#tSpy'); if (sp) sp.onclick = () => { const err = placeSpy(t); if (err) this.toast(err); else Sfx.play('coin'); this.rerender(); this.side(); };
    const shp = c.querySelector('#tShip'); if (shp) shp.onclick = () => { const e = buyShip(t); if (e) this.toast(e); else Sfx.play('coin'); this.rerender(); this.hud(); };
    const rep = c.querySelector('#tRepair'); if (rep) rep.onclick = () => { const cost = repairCost(); if (G.crowns >= cost) { G.crowns -= cost; G.ship.hull = 100; Sfx.play('coin'); } this.rerender(); this.hud(); };
    q('[data-sail]').forEach(b => b.onclick = () => { const to = townById(+b.dataset.sail); this.closeAll(); const e = setSail(t, to); if (e) this.toast(e); else this.toast(`Sailing for ${to.name}.`); this.hud(); });
    q('[data-pol]').forEach(b => b.onclick = () => { setPolicy(t, b.dataset.pol); this.rerender(); });
    q('[data-house]').forEach(b => b.onclick = () => { const m = mercById(+b.dataset.house); this.confirm(`Raise ${m.name} to a house of their own?`, `${m.name} leaves the company for good to found a vassal house at ${t.name}. Tribute, a stronger garrison and loyalty in return.`, 'Raise the house', () => { foundHouse(m, t); Tips.show('house'); this.rerender(); this.side(); }); });
    q('[data-feast]').forEach(b => b.onclick = () => { if (feastMinor(+b.dataset.feast)) Sfx.play('coin'); this.rerender(); this.hud(); });
    q('[data-ind]').forEach(b => b.onclick = () => { if (buildIndustry(t, b.dataset.ind)) Sfx.play('coin'); this.rerender(); this.side(); });
    q('[data-cg]').forEach(b => b.onclick = () => { this.carSel.g = b.dataset.cg; this.rerender(); });
    q('[data-cq]').forEach(b => b.onclick = () => { this.carSel.qty = +b.dataset.cq; this.rerender(); });
    q('[data-cto]').forEach(b => b.onclick = () => { this.carSel.to = +b.dataset.cto; this.rerender(); });
    const cv = c.querySelector('#tCaravan'); if (cv) cv.onclick = () => { const r = sendCaravan(t, townById(this.carSel.to), this.carSel.g, this.carSel.qty); if (typeof r === 'string') this.toast(r); else { Sfx.play('coin'); this.toast('The caravan sets out.', 'trade'); } this.rerender(); this.side(); };
    const hc = c.querySelector('#tHireCo'); if (hc) hc.onclick = () => { if (hireCompany()) Sfx.play('coin'); this.rerender(); };
    q('[data-craft]').forEach(b => b.onclick = () => { const it = craft(b.dataset.craft); if (it) { Sfx.play('coin'); this.toast(`Forged: ${itemName(it)}.`, 'company'); } this.rerender(); });
    q('[data-up]').forEach(b => b.onclick = () => { if (buildKeepUpgrade(b.dataset.up)) Sfx.play('coin'); this.rerender(); });
    const kb = c.querySelector('#kBanner'); if (kb) kb.onclick = () => this.confirm('Raise your own banner?', 'Every great faction will think less of you, and they may come to take what is yours.', 'Raise it', () => { raiseBanner(); this.rerender(); this.side(); });
    q('[data-cbuy]').forEach(b => b.onclick = () => { const n = +b.dataset.cbuy, p = contraBuyPrice(t); let k = 0; for (; k < n && G.crowns >= p && cargoUsed() < cargoCap(); k++) { G.crowns -= p; G.contra = (G.contra || 0) + 1; } if (!k) this.toast('No room or not enough crowns.'); this.rerender(); });
    q('[data-csell]').forEach(b => b.onclick = () => { const p = contraSellPrice(t), g = p * G.contra; G.crowns += g; G.stats.earned += g; addLog(`Fenced ${G.contra} loads of ${CONTRA.name.toLowerCase()} in ${t.name} for ${g} crowns.`, 'trade'); G.contra = 0; Sfx.play('coin'); this.rerender(); });
    q('[data-accept]').forEach(b => b.onclick = () => { const o = t.board.find(x => x.id === +b.dataset.accept); const err = acceptContract(t, o); if (err) this.toast(err); else Tutorial.on('accept'); this.rerender(); this.side(); });
    q('[data-deliver]').forEach(b => b.onclick = () => { const k = G.contracts.find(x => x.id === +b.dataset.deliver); G.cargo[k.good] -= k.qty; t.stock[k.good] += k.qty; k.status = 'done'; turnIn(k); this.rerender(); this.side(); });
    q('[data-buy]').forEach(b => b.onclick = () => {
      const [g, n] = b.dataset.buy.split(':'); let bought = 0;
      for (let i = 0; i < +n; i++) { const p = priceOf(t, g); if (G.crowns < p || cargoUsed() >= cargoCap() || t.stock[g] < 1) break; G.crowns -= p; t.stock[g]--; G.cargo[g]++; bought++; }
      if (!bought) this.toast(cargoUsed() >= cargoCap() ? 'The wagon is full.' : G.crowns < priceOf(t, g) ? 'Not enough crowns.' : 'Sold out.');
      this.rerender();
    });
    q('[data-sell]').forEach(b => b.onclick = () => {
      const [g, n] = b.dataset.sell.split(':'); let got = 0;
      for (let i = 0; i < +n && G.cargo[g] > 0; i++) { const p = sellPriceOf(t, g); G.crowns += p; got += p; t.stock[g]++; G.cargo[g]--; }
      if (got) { G.stats.earned += got; }
      this.rerender();
    });
    q('[data-food]').forEach(b => b.onclick = () => {
      const n = +b.dataset.food, p = foodPrice(t);
      const can = Math.min(n, Math.floor(G.crowns / p));
      if (!can) { this.toast('Not enough crowns.'); return; }
      G.crowns -= can * p; G.food += can; t.stock.grain = Math.max(0, t.stock.grain - can / 4); this.rerender();
    });
    q('[data-hire]').forEach(b => b.onclick = () => {
      const m = t.recruits[+b.dataset.hire], cost = hireCost(m);
      if (G.crowns < cost || alive().length >= rosterCap()) return;
      G.crowns -= cost; m.joined = G.day; addHistory(m, `Joined ${G.company} in ${t.name}`);
      G.roster.push(m); t.recruits = t.recruits.filter(x => x !== m);
      addLog(`${m.name} (${BACKGROUNDS[m.bg].name}) joined the company in ${t.name}.`, 'company');
      this.rerender();
    });
    q('[data-inspect]').forEach(b => b.onclick = () => { const m = t.recruits[+b.dataset.inspect]; this.open(cc => this.mercSheet(cc, m, { hire: true })); });
    q('[data-ibuy]').forEach(b => b.onclick = () => { const it = t.shop.find(x => x.id === +b.dataset.ibuy), p = itemBuyPrice(t, it); if (G.crowns < p) return; G.crowns -= p; G.stash.push(it); t.shop = t.shop.filter(x => x !== it); this.toast(`${itemName(it)} added to the stash. Equip it from a mercenary's sheet.`); this.rerender(); });
    q('[data-reforge]').forEach(b => b.onclick = () => { const it = G.stash.find(x => x.id === +b.dataset.reforge); if (reforge(it)) Sfx.play('coin'); else this.toast('Not enough iron or crowns.'); this.rerender(); });
    q('[data-isell]').forEach(b => b.onclick = () => { const it = G.stash.find(x => x.id === +b.dataset.isell); G.crowns += itemSellPrice(t, it); G.stash = G.stash.filter(x => x !== it); this.rerender(); });
    const wg = c.querySelector('#tWagon');
    if (wg) wg.onclick = () => { if (G.crowns < WAGON_COST) return; G.crowns -= WAGON_COST; G.wagons = (G.wagons || 1) + 1; Sfx.play('coin'); addLog(`Bought a wagon. Cargo space is now ${cargoCap()}.`, 'company'); this.rerender(); };
    const sk = c.querySelector('#tStake');
    if (sk) sk.onclick = () => { const cost = stakeCost(t); if (G.crowns < cost) return; G.crowns -= cost; (G.stakes = G.stakes || []).push(t.id); Sfx.play('coin'); addLog(`Bought a workshop stake in ${t.name}.`, 'trade'); this.rerender(); };
    const rest = c.querySelector('#tRest');
    if (rest) rest.onclick = () => {
      const cost = freeRest(t) ? 0 : alive().length * 4; if (G.crowns < cost) return;
      G.crowns -= cost;
      G.player.goal = { type: 'town', id: t.id, arrived: true };
      for (let i = 0; i < 24; i++) { const d = G.day; tickHour(); if (G.day !== d) for (const m of alive()) { m.hp = Math.min(mstat(m, 'mhp'), m.hp + 12); for (const inj of m.injuries) inj.until -= 1; } }
      this.townMsgs = ['The company rests. Wounds are dressed and bellies filled.'];
      this.rerender(); this.side();
    };
  },

  /* ----- aftermath ----- */
  showAftermath(rep) {
    this.open(c => {
      const rows = rep.mercs.map(r => {
        const m = r.m;
        const status = r.died ? `<span class="neg">Killed${r.killer ? '' : ''}</span>` : r.injury ? `<span class="neg">${U.esc(r.injury)}</span>` : `<span class="dim">${m.hp}/${mstat(m, 'mhp')} hp</span>`;
        return `<div class="am-row ${r.died ? 'dead' : ''}">${portraitImg(mercDoll(m), 44)}<span><b>${U.esc(m.name)}</b>${status}</span><span class="dim sm">${r.died ? '' : `+${r.xp} xp${r.kills ? ` · ${r.kills} kill${r.kills > 1 ? 's' : ''}` : ''}`}</span>${r.levels ? '<em class="badge">Level up</em>' : ''}${r.scar ? `<span class="neg sm">${U.esc(r.scar)}</span>` : ''}</div>`;
      }).join('');
      const loot = [];
      if (rep.crowns) loot.push(`<b class="gold">${rep.crowns} crowns</b>`);
      for (const it of rep.items) loot.push(`<span class="q${qOf(it)}">${U.esc(itemName(it))}</span>`);
      for (const cg of rep.cargo || []) loot.push(cg);
      c.innerHTML = `<div class="am-head ${rep.victory ? 'win' : 'loss'}"><h2>${rep.victory ? 'Victory' : rep.retreated ? 'Retreat' : 'Defeat'}</h2><span class="dim">${U.esc(rep.partyName)} · ${U.esc(rep.place)}</span></div>
        <div class="am-list">${rows}</div>
        ${loot.length ? `<div class="pbox"><h4>Spoils</h4><div>${loot.join(' · ')}</div>${rep.items.length ? '<div class="dim sm">Gear goes to the stash. Equip it from a mercenary\'s sheet or sell it in town.</div>' : ''}</div>` : ''}
        ${typeof reviewHtml === 'function' ? reviewHtml(rep.review) : ''}
        ${rep.lines.length ? `<div class="pbox"><h4>Consequences</h4>${rep.lines.map(l => `<p>${U.esc(l)}</p>`).join('')}</div>` : ''}
        ${rep.prisoners && !rep.prisoners.decided ? `<div class="warnbox"><b>${rep.prisoners.list.length} wounded ${rep.prisoners.list.length === 1 ? 'enemy lies' : 'enemies lie'} on the field</b> <span class="dim sm">(${U.esc(rep.prisoners.list.map(x => x.name).join(', '))})</span>
          <div class="row end"><button class="btn tiny" data-pr="spare">Spare them</button><button class="btn tiny" data-pr="ransom">Ransom them</button><button class="btn danger tiny" data-pr="execute">Execute them</button></div></div>` : rep.prisoners && rep.prisoners.msg ? `<div class="pbox">${U.esc(rep.prisoners.msg)}</div>` : ''}
        ${(rep.captured || []).filter(r => r.captured).map(r => `<div class="warnbox"><b>${U.esc(r.name)}</b>, ${rivalTitle(r).toLowerCase()} (level ${r.level}), is your prisoner.
          <div class="row end"><button class="btn danger tiny" data-hang="${r.id}">Hang them</button><button class="btn tiny" data-recruit="${r.id}" ${alive().length >= rosterCap() ? 'disabled' : ''}>Make them swear to the company</button></div></div>`).join('')}
        <div class="row end">${rep.replay && rep.replay.length > 1 ? '<button class="btn" id="amReplay">Watch replay</button>' : ''}<button class="btn primary" id="amOk" ${(rep.captured || []).some(r => r.captured) || (rep.prisoners && !rep.prisoners.decided) ? 'disabled title="Decide the prisoner\'s fate first"' : ''}>${G.over ? 'Read the last page' : 'Break camp'}</button></div>`;
      e$('amOk').onclick = () => { this.closeAll(); if (G.over) this.gameOver(); };
      if (e$('amReplay')) e$('amReplay').onclick = () => Replay.open(rep);
      c.querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { rep.prisoners.msg = decidePrisoners(rep.prisoners, b.dataset.pr); this.rerender(); this.side(); });
      c.querySelectorAll('[data-hang]').forEach(b => b.onclick = () => { decideCaptive(rivalById(+b.dataset.hang), false); this.rerender(); this.side(); });
      c.querySelectorAll('[data-recruit]').forEach(b => b.onclick = () => { const m = decideCaptive(rivalById(+b.dataset.recruit), true); if (m) this.toast(`${m.name} joins the company, sullen and dangerous.`, 'company'); this.rerender(); this.side(); });
    }, { cls: 'after', closable: false });
  },

  gameOver() {
    G.overShown = true; G.running = false;
    this.open(c => {
      c.innerHTML = `<div class="epi"><span class="dim sm">The end</span><h1>${U.esc(G.company)} is no more</h1>${ruinLines().map(l => `<p>${U.esc(l)}</p>`).join('')}</div>
        <div class="stats three"><div><span class="dim">Days</span><b>${G.day}</b></div><div><span class="dim">Battles won</span><b>${G.stats.wins}/${G.stats.battles}</b></div><div><span class="dim">Crowns earned</span><b>${fmt(G.stats.earned)}</b></div></div>
        <div class="pbox"><h4>The fallen</h4>${G.fallen.map(f => `<div class="fallen"><b>${U.esc(f.name)}</b> <span class="dim sm">L${f.level} ${U.esc(f.bg)} · ${f.kills} kills · day ${f.day}</span></div>`).join('')}</div>
        <div class="row end"><button class="btn" id="goSum">Campaign summary</button><button class="btn primary" id="goNew">Raise a new company</button></div>`;
      e$('goSum').onclick = () => Summary.open();
      e$('goNew').onclick = () => { Game.wipe(); this.closeAll(); this.intro(); };
    }, { closable: false });
  },

  intro() {
    const hasSave = Game.hasSave();
    this.open(c => {
      c.innerHTML = `<div class="intro-art"><canvas id="introCv" width="640" height="220"></canvas><h1>Ashen Marches</h1></div>
        <p>Three powers fight over a broken frontier: the old nobility of <b style="color:${FACTIONS.valcrest.color}">House Valcrest</b>, the coin-fat <b style="color:${FACTIONS.guild.color}">Gilded Compact</b>, and the orc-kin of the <b style="color:${FACTIONS.blackmaw.color}">Blackmaw Clan</b>. They wage their wars whether you watch or not. Brigands bleed the roads, prices swing with every sacked mine, and every soldier you hire can die for good.</p>
        <p class="dim sm">Click the map to travel. Towns have contracts, trade, recruits and gear. Fights play out on a tactical grid: use terrain, flank, and know when to run.</p>
        <label class="field">Name your company <input id="coName" maxlength="32" value="The Ashen Company" autocomplete="off"></label>
        <div class="diffs">${Object.keys(DIFFICULTY).map(k => `<label class="diff"><input type="radio" name="diff" value="${k}" ${k === 'standard' ? 'checked' : ''}><b>${DIFFICULTY[k].name}</b><span class="dim sm">${DIFFICULTY[k].desc}</span></label>`).join('')}</div>
        <label class="row" style="margin-top:8px"><input type="checkbox" id="coGuide" ${hasSave ? '' : 'checked'}> <span>Guided first battle (hints on every step)</span></label>
        <label class="field">Scenario code (optional) <input id="coScen" maxlength="16" placeholder="AM-XXXXXX-S" autocomplete="off" aria-describedby="coScenHelp"></label><span class="dim sm" id="coScenHelp">A friend's code rebuilds the same world (and difficulty). Leave empty for a new one; your code is shown in the menu.</span>
        <label class="field">Land <select id="coMap">${Object.entries(LAYOUTS).map(([k, L]) => `<option value="${k}">${U.esc(L.name)}</option>`).join('')}</select></label><span class="dim sm" id="coMapHelp">${U.esc(LAYOUTS.classic.desc)}</span>
        ${storedLegend() ? `<label class="row" style="margin-top:6px"><input type="checkbox" id="coNgp" checked> <span>New game plus: <b>${U.esc(storedLegend().name)}</b>, a level ${Math.min(6, storedLegend().level)} legend of ${U.esc(storedLegend().from)}, rides with you</span></label>` : ''}
        ${hasSave ? `<h4 style="margin-top:14px">Saved companies</h4>${this.slotList(true)}` : ''}
        <div class="row end"><button class="btn primary" id="inNew">Ride out${hasSave ? ` (slot ${Game.firstFreeSlot()})` : ''}</button></div>`;
      drawIntro(e$('introCv'));
      e$('inNew').onclick = () => { const n = e$('coName').value.trim() || 'The Ashen Company'; Sfx.ensure(); const d = (c.querySelector('input[name=diff]:checked') || {}).value || 'standard'; const code = e$('coScen').value.trim(); if (code && !parseScenario(code)) { this.toast('That scenario code is not valid. Codes look like AM-1A2B3C-S.'); return; } Game.begin(n, null, d, e$('coGuide').checked, { scenario: code, layout: e$('coMap').value, ngplus: !!(e$('coNgp') && e$('coNgp').checked) }); };
      e$('coMap').onchange = () => { e$('coMapHelp').textContent = LAYOUTS[e$('coMap').value].desc; };
      this.bindSlots(c);
    }, { cls: 'intro', closable: false });
  },

  slotList(fromIntro) {
    let h = '<div class="slots">';
    for (let n = 1; n <= SLOTS; n++) {
      const inf = Game.slotInfo(n), cur = G && Game.slot === n;
      h += `<div class="slotrow"><span><b>Slot ${n}</b> ${inf ? (inf.damaged && !inf.day ? `<span class="neg">Damaged save</span> <span class="dim sm">${U.esc(inf.why || '')} · no backup</span>` : `${U.esc(inf.company)} <span class="dim sm">day ${inf.day} · ${inf.size} swords · ${fmt(inf.crowns)} crowns</span>${inf.damaged ? ' <span class="neg sm">damaged, backup available</span>' : ''}`) : '<span class="dim">Empty</span>'}${cur ? ' <em class="badge">Playing</em>' : ''}</span>
        <span class="acts">${inf && !cur && inf.day ? `<button class="btn tiny" data-load="${n}">${inf.damaged ? 'Recover' : 'Load'}</button>` : ''}${!fromIntro && G && !cur ? `<button class="btn tiny" data-saveto="${n}">Save here</button>` : ''}${inf && !cur ? `<button class="btn tiny ghost" data-del="${n}">Delete</button>` : ''}</span></div>`;
    }
    return h + '</div>';
  },
  bindSlots(c) {
    c.querySelectorAll('[data-load]').forEach(b => b.onclick = () => { Sfx.ensure(); if (Game.load(null, +b.dataset.load)) this.closeAll(); else this.toast('That save could not be read.'); });
    c.querySelectorAll('[data-saveto]').forEach(b => b.onclick = () => { Game.slot = +b.dataset.saveto; Game.save(); this.toast(`Saved to slot ${Game.slot}.`); this.rerender(); });
    c.querySelectorAll('[data-del]').forEach(b => b.onclick = () => this.confirm(`Delete slot ${b.dataset.del}?`, 'This saved company will be gone for good.', 'Delete', () => { Game.wipe(+b.dataset.del); this.rerender(); }));
  },
  menu() {
    this.open(c => {
      c.innerHTML = `<h2>Camp</h2><p class="dim">The game saves on its own to slot ${Game.slot} whenever you leave a town or finish a battle.</p>
        ${G.scenario ? `<p class="sm">Scenario code <b class="mono">${U.esc(G.scenario)}</b> <span class="dim">· share it to let a friend start in this same world</span></p>` : ''}
        ${this.slotList(false)}
        <div class="row wrap" style="margin-top:10px">${DIFFICULTY[G.diff || 'standard'].ironman ? '<span class="dim sm">Iron-man: one save, written automatically.</span>' : '<button class="btn" id="mSave">Save now</button><button class="btn" id="mIO">Export / import</button>'}<button class="btn" id="mHelp">How to play</button><button class="btn" id="mHall">Hall of legends</button><button class="btn" id="mSet">Settings</button><button class="btn" id="mEnc">Encyclopedia</button><button class="btn" id="mWars">Chronicle of wars</button><button class="btn" id="mBanner">Banner</button><button class="btn" id="mPhoto">Photo mode</button></div>
        <div class="row wrap" style="margin-top:8px"><button class="btn" id="m3d">Graphics: ${Prefs.three ? '3D' : '2D'}</button><button class="btn" id="mSnd">Sound: ${Prefs.sound ? 'on' : 'off'}</button><button class="btn" id="mPerf">Performance mode: ${Prefs.perf ? 'on' : 'off'}</button><button class="btn" id="mMus">Music: ${Prefs.music ? 'on' : 'off'}</button><button class="btn danger ghost" id="mNew">Abandon this company</button></div>
        <div class="row end"><button class="btn primary" id="mBack">Back to the road</button></div>`;
      if (!DIFFICULTY[G.diff || 'standard'].ironman) this.bindSlots(c);
      e$('mHall').onclick = () => this.replace(cc => this.hall(cc));
      e$('mSet').onclick = () => { this.back(); Settings.open(); };
      e$('mEnc').onclick = () => { this.back(); Encyclopedia.open(); };
      e$('mWars').onclick = () => { this.back(); Timeline.open(); };
      e$('mBanner').onclick = () => { this.back(); Banner.open(); };
      e$('mPhoto').onclick = () => PhotoMode.enter();
      e$('mMus').onclick = () => { Prefs.music = !Prefs.music; Prefs.save(); if (Prefs.music) Music.start(); else Music.stop(); this.rerender(); };
      if (e$('mSave')) e$('mSave').onclick = () => { Game.save(); this.toast('Saved.'); this.back(); };
      e$('mHelp').onclick = () => this.replace(cc => { cc.innerHTML = HELP_HTML + '<div class="row end"><button class="btn primary" id="hOk">Got it</button></div>'; e$('hOk').onclick = () => this.back(); });
      if (e$('mIO')) e$('mIO').onclick = () => this.replace(cc => {
        cc.innerHTML = `<h2>Export / import</h2><p class="dim sm">Copy this text somewhere safe to keep your company, or paste a saved text to load it into the current slot.</p>
          <textarea class="io" id="ioTxt" spellcheck="false"></textarea><label class="field">Or load a .json file <input type="file" id="ioFile" accept=".json,.txt,application/json"></label>
          <div class="row end"><button class="btn" id="ioBack">Back</button><button class="btn" id="ioSel">Select all</button><button class="btn primary" id="ioLoad">Load pasted text</button></div>`;
        e$('ioTxt').value = Game.exportText();
        e$('ioBack').onclick = () => this.back();
        e$('ioSel').onclick = () => { e$('ioTxt').select(); try { navigator.clipboard.writeText(e$('ioTxt').value).then(() => this.toast('Copied.')).catch(() => {}); } catch (e) { /* clipboard blocked */ } };
        e$('ioLoad').onclick = () => { const err = Game.importText(e$('ioTxt').value); if (err) this.toast(err); else { this.closeAll(); this.toast('Company loaded.'); } };
        e$('ioFile').onchange = ev => { const f = ev.target.files[0]; if (!f) return; f.text().then(t => { e$('ioTxt').value = t; }); };
      });
      e$('m3d').onclick = () => { Prefs.three = !Prefs.three; Prefs.save(); this.toast(`Graphics set to ${Prefs.three ? '3D' : '2D'}. Reloading the view.`); Game.save(); setTimeout(() => location.reload(), 400); };
      e$('mPerf').onclick = () => { Prefs.perf = !Prefs.perf; Prefs.save(); this.toast(`Performance mode ${Prefs.perf ? 'on' : 'off'}. Reloading the view.`); Game.save(); setTimeout(() => location.reload(), 400); };
      e$('mSnd').onclick = () => { Prefs.sound = !Prefs.sound; Prefs.save(); this.rerender(); };
      e$('mNew').onclick = () => this.confirm('Abandon this company?', 'This slot will be deleted and a new campaign begins.', 'Abandon', () => { Game.wipe(); this.closeAll(); this.intro(); });
      e$('mBack').onclick = () => this.back();
    }, { cls: 'small' });
  },
};

const HELP_HTML = `<h2>How to play</h2>
<h4>On the map</h4><p>Click anywhere to travel; click a town to enter it; click a party to approach it. Time only passes while you travel or wait (space bar). Drag and scroll to look around when zoomed in.</p>
<h4>Upkeep</h4><p>Each mercenary eats one ration a day and draws a weekly wage. Hungry or unpaid companies sulk, and unhappy mercenaries desert.</p>
<h4>The world</h4><p>Factions raise warbands, besiege and capture towns, and sign truces on their own. Brigands raid caravans and sack villages, which crashes that town's output and drives up prices nearby. Iron shortages make weapons and armour dearer.</p>
<h4>Battle</h4><p>Select a soldier, click a highlighted tile to move, click a red-marked enemy to attack. Each soldier can move then act once per turn. High ground and flanking help; trees hide targets; mud bogs them down. Stepping away from an adjacent enemy gives them a free strike. Losses shake morale, and broken enemies flee. Downed mercenaries may die, or survive with an injury.</p>
<h4>Fatigue and reach</h4><p>Every move and ability costs fatigue; heavy gear lowers the maximum. Soldiers recover 15 a turn. Halberds strike from two tiles away; greatswords split through to the enemy behind.</p>
<h4>Camera</h4><p>Q and E (or the ⟲ ⟳ buttons) rotate the 3D view; drag to pan the map or turn the battle camera; scroll or pinch to zoom. Switch to 2D in Camp if your device struggles.</p>
<h4>Morale</h4><p>The yellow bar under each health bar is morale. Losses nearby, heavy hits and being surrounded drain it; kills, rallies and their standard falling restore it. Wavering soldiers fight worse, broken enemies flee, and your own may panic and lose a turn.</p>
<h4>Cavalry, gates and objectives</h4><p>Mounted troops move far and charge for big damage after a long ride, but trees and mud slow them and spears punish them. When you storm a town, bring the ram (or axes and maces) to a closed gate. Some battles have an objective: hold the marked hill for 5 rounds, kill the standard-bearer, or get an ambushed wagon off the left edge.</p>
<h4>Ruling</h4><p>In towns you own, set taxes, build walls, a market or a temple, and appoint a mercenary as castellan. Watch loyalty. Once your banner flies, use the World tab to make truces, alliances, tribute deals and marriages.</p>
<h4>Initiative</h4><p>Every soldier on the field acts in initiative order, shown along the top. Quick, lightly armoured fighters go first; fatigue slows everyone. Wait sends a soldier to the back of the round; Auto lets the company fight on its own.</p>
<h4>The Saltfang Coast</h4><p>East of the Ashwall ridge lie the Red Tide pirates and the Order of the Pale Flame. The only road through the ridge is the pass. Ships carry trade along the coast; pirates prey on them. Pirate ports sell black lotus, which fetches a fortune elsewhere if patrols don't search your wagons.</p>
<h4>Your keep</h4><p>Buy the ruined watchtower west of Millbrook, build it up, and with enough renown raise your own banner. Then you can storm towns and rule them.</p>
<h4>The crisis</h4><p>Around day 150 something terrible comes for the Marches. Every banner will have to answer it.</p>
<h4>Rivals</h4><p>Named brigand captains who escape or beat you come back later, higher level and better equipped, hunting you.</p>`;

function itemStats(x) {
  const d = typeof x === 'string' ? ITEMS[x] : itemDef(x);
  let out;
  if (d.slot === 'weapon') out = `${d.dmg[0]}–${d.dmg[1]} dmg${d.hit ? (d.hit > 0 ? ' +' : ' ') + d.hit + '% hit' : ''}${d.range ? ' · range ' + d.range : ''}${d.reach ? ' · reach 2' : ''}${d.twoHand ? ' · two-handed' : ''}`;
  else if (d.slot === 'shield') out = `+${d.def} defence`;
  else out = `armour ${d.armor}`;
  if (typeof x === 'object' && x.unique) out += ` · ${x.unique.desc}${x.unique.set ? ' · ' + setInfo(x) : ''}`;
  return out;
}

function equip(m, itemId) {
  const it = G.stash.find(x => x.id === itemId); if (!it) return;
  const d = ITEMS[it.base];
  if (d.slot === 'shield' && m.weapon && ITEMS[m.weapon.base].twoHand) return 'Cannot use a shield with a two-handed weapon.';
  G.stash = G.stash.filter(x => x !== it);
  const old = m[d.slot];
  if (old) G.stash.push(old);
  m[d.slot] = it;
  if (d.slot === 'weapon' && d.twoHand && m.shield) { G.stash.push(m.shield); m.shield = null; }
  return null;
}

function drawIntro(cv) {
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#3b2a22'); g.addColorStop(0.6, '#a5653c'); g.addColorStop(1, '#2a1f18');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 220);
  ctx.fillStyle = '#f0c27a'; ctx.beginPath(); ctx.arc(470, 120, 42, 0, 7); ctx.fill();
  ctx.fillStyle = '#4a3428'; ctx.beginPath(); ctx.moveTo(0, 170); for (let x = 0; x <= 640; x += 40) ctx.lineTo(x, 150 - Math.sin(x / 70) * 22 - (x % 80 ? 6 : 0)); ctx.lineTo(640, 220); ctx.lineTo(0, 220); ctx.fill();
  ctx.fillStyle = '#241a14'; ctx.fillRect(0, 182, 640, 40);
  const crew = [['sellsword', 'sword', 'mail', 'cap', 'kite'], ['hunter', 'bow', 'gambeson', 'hood', null], ['deserter', 'spear', 'gambeson', 'kettle', 'buckler'], ['farmhand', 'pitchfork', 'rags', 'none', null], ['noble', 'mace', 'scale', 'greathelm', 'kite']];
  crew.forEach((c, i) => drawFigure(ctx, 120 + i * 62, 172, 72, Object.assign(newLook('human', 'player'), { weapon: c[1], armor: c[2], helmet: c[3], shield: c[4] }), { facing: 1 }));
  drawFigure(ctx, 560, 176, 84, Object.assign(newLook('orc', 'blackmaw'), { weapon: 'cleaver', armor: 'scraps', helmet: 'orchelm' }), { facing: -1 });
}
