'use strict';
/* Phase 7 company life: a camp between travel legs (night watch, training, cooking, tending
   the wounded) and a web of the friendships, rivalries and marriages inside the company. */

const CAMP_HOURS = 8;
const canCamp = () => G && !G.over && alive().length && G.campDay !== G.day && !(G.player.goal && G.player.goal.type === 'town' && G.player.goal.arrived);
const healerOf = () => alive().slice().sort((a, b) => healScore(b) - healScore(a))[0];
const healScore = m => (m.bg === 'monk' ? 30 : 0) + (m.traits.includes('pious') ? 15 : 0) + mstat(m, 'resolve') / 4;
const watchActive = () => G.watchUntil && hourAbs() < G.watchUntil;

const Camp = {
  plan: null,
  open() {
    if (!canCamp()) { UI.toast(G.campDay === G.day ? 'The company already made camp today.' : 'Make camp out on the road, not in town.'); return; }
    const ms = alive();
    this.plan = { watch: [], trainer: null, trainee: null, cook: 'plain', tend: true };
    const byLevel = ms.slice().sort((a, b) => b.level - a.level);
    if (byLevel.length > 1 && byLevel[0].level > byLevel[byLevel.length - 1].level) { this.plan.trainer = byLevel[0].id; this.plan.trainee = byLevel[byLevel.length - 1].id; }
    UI.open(c => this.render(c), { cls: 'wide' });
  },
  render(c) {
    const P = this.plan, ms = alive(), hurt = ms.filter(m => m.injuries.length || m.hp < mstat(m, 'mhp'));
    const h = healerOf();
    const opt = (k, v, label, on) => `<button class="btn tiny${on ? ' on' : ''}" data-cp="${k}:${v}">${label}</button>`;
    const wounded = hurt.length ? `${hurt.length} hurt · ${U.esc(h.name)} tends them${h.bg === 'monk' ? ' (a monk: twice as fast)' : ''}` : 'nobody needs tending';
    c.innerHTML = `<h2>Make camp</h2><p class="dim sm">The company halts for ${CAMP_HOURS} hours. Choose how the evening is spent. You can camp once a day, out on the road.</p>
      <div class="campgrid">
        <div class="pbox"><b>Night watch</b><p class="dim sm">Up to two sentries. Hostile bands nearby are spotted, and nobody catches the company by surprise for a day. Sentries lose a little sleep (and mood) but gain experience.</p>
          <div class="acts">${ms.map(m => opt('watch', m.id, U.esc(m.name.split(' ')[0]), P.watch.includes(m.id))).join('')}</div></div>
        <div class="pbox"><b>Training</b><p class="dim sm">A veteran drills a greenhorn: the pupil gains experience and the two grow closer.</p>
          <div class="sm dim" style="margin-top:4px">Teacher</div><div class="acts">${ms.map(m => opt('trainer', m.id, `${U.esc(m.name.split(' ')[0])} L${m.level}`, P.trainer === m.id)).join('')}</div>
          <div class="sm dim" style="margin-top:6px">Pupil</div><div class="acts">${ms.map(m => opt('trainee', m.id, `${U.esc(m.name.split(' ')[0])} L${m.level}`, P.trainee === m.id)).join('')}</div>
          ${this.trainXp() ? `<div class="sm pos">+${this.trainXp()} experience</div>` : '<div class="sm dim">Pick a teacher of higher level than the pupil.</div>'}</div>
        <div class="pbox"><b>The cook-pot</b><p class="dim sm">A proper meal lifts spirits. You have ${G.food} provisions and ${G.cargo.ale} ale.</p>
          <div class="acts">${opt('cook', 'plain', 'Plain rations', P.cook === 'plain')}${opt('cook', 'feast', `Hot stew (${ms.length} food, +6 mood)`, P.cook === 'feast')}${G.cargo.ale >= 2 ? opt('cook', 'ale', `Stew and ale (${ms.length} food, 2 ale, +12 mood)`, P.cook === 'ale') : ''}</div></div>
        <div class="pbox"><b>Tend the wounded</b><p class="dim sm">${wounded}. Wounds close and injuries heal ${h && h.bg === 'monk' ? '4' : '2'} days sooner.</p>
          <div class="acts">${opt('tend', 1, 'Tend them', P.tend)}${opt('tend', 0, 'Let them rest', !P.tend)}</div></div>
        ${talkBox()}
        ${engineBox()}
      </div>
      <div class="row end"><button class="btn" id="cpNo">Keep moving</button><button class="btn" id="cpWeb">Relationships</button><button class="btn primary" id="cpGo">Make camp</button></div>`;
    c.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
      const [k, v] = b.dataset.cp.split(':');
      if (k === 'watch') { const id = +v; P.watch = P.watch.includes(id) ? P.watch.filter(x => x !== id) : P.watch.concat(id).slice(-2); }
      else if (k === 'trainer' || k === 'trainee') P[k] = +v;
      else if (k === 'cook') P.cook = v;
      else if (k === 'tend') P.tend = v === '1';
      this.render(c);
    });
    e$('cpNo').onclick = () => UI.closeAll();
    c.querySelectorAll('[data-talk]').forEach(b => b.onclick = () => openTalk(+b.dataset.talk));
    c.querySelectorAll('[data-eng]').forEach(b => b.onclick = () => { const e = buildEngine(b.dataset.eng); if (e) UI.toast(e); this.render(c); });
    e$('cpWeb').onclick = () => UI.replace(cc => Relations.render(cc, true), { cls: 'wide' });
    e$('cpGo').onclick = () => { const out = this.run(); UI.replace(cc => { cc.innerHTML = `<h2>Morning</h2>${out.map(l => `<p>${U.esc(l)}</p>`).join('')}<div class="row end"><button class="btn primary" id="cpDone">Break camp</button></div>`; e$('cpDone').onclick = () => { UI.closeAll(); UI.side(); UI.hud(); }; }); };
  },
  trainXp() {
    const a = mercById(this.plan.trainer), b = mercById(this.plan.trainee);
    return a && b && a !== b && a.level > b.level ? 20 + (a.level - b.level) * 12 + (a.traits.includes('hardened') ? 10 : 0) : 0;
  },
  /* Apply the plan, pass the hours, and return lines describing the night. */
  run() {
    const P = this.plan, out = [], ms = alive();
    G.campDay = G.day;
    // the night passes (the world keeps moving)
    for (let i = 0; i < CAMP_HOURS && !G.over; i++) tickHour();
    if (P.watch.length) {
      G.watchUntil = hourAbs() + 24;
      const seen = G.parties.filter(p => hostileToPlayer(p) && p.speed && U.dist(p, G.player) < 260);
      for (const p of seen) p.revealed = true;
      for (const id of P.watch) { const m = mercById(id); if (!m) continue; gainXp(m, 15); changeMood(m, m.traits.includes('loyal') ? 0 : -3); }
      out.push(`${P.watch.map(id => mercById(id).name.split(' ')[0]).join(' and ')} kept watch. ${seen.length ? `They spotted ${seen.length} hostile band${seen.length > 1 ? 's' : ''} nearby, now marked on your map.` : 'The night was quiet.'} Nobody will catch the company napping for a day.`);
    } else out.push('No watch was set. The company sleeps soundly, and is easier prey for it.');
    const xp = this.trainXp();
    if (xp) { const a = mercById(P.trainer), b = mercById(P.trainee); gainXp(b, xp); bond(a, b, 6); addHistory(b, `Trained by ${a.name}`); out.push(`${a.name} drilled ${b.name} until dark (+${xp} experience).`); }
    if (P.cook === 'feast' || P.cook === 'ale') {
      if (G.food >= ms.length) {
        G.food -= ms.length; const ale = P.cook === 'ale' && G.cargo.ale >= 2; if (ale) G.cargo.ale -= 2;
        for (const m of ms) changeMood(m, ale ? (m.traits.includes('drunkard') ? 16 : 12) : 6);
        for (let i = 0; i < ms.length - 1; i++) bond(ms[i], ms[i + 1], 2);
        out.push(ale ? 'Stew, ale and songs round the fire. Spirits are high.' : 'A hot stew and a warm fire. Spirits rise.');
      } else out.push('There was not enough food for a proper meal.');
    }
    if (P.tend) {
      const h = healerOf(), days = h.bg === 'monk' ? 4 : 2; let n = 0;
      for (const m of ms) {
        const mh = mstat(m, 'mhp');
        if (m.hp < mh) { m.hp = Math.min(mh, m.hp + 12 + Math.round(healScore(h) / 3)); n++; }
        for (const inj of m.injuries) inj.until -= days;
        const before = m.injuries.length; m.injuries = m.injuries.filter(i => i.until > G.day); if (m.injuries.length < before) n++;
      }
      if (n) { gainXp(h, 10); out.push(`${h.name} spent the night with needle and poultice. ${n} wound${n > 1 ? 's' : ''} closed.`); }
    } else for (const m of ms) m.hp = Math.min(mstat(m, 'mhp'), m.hp + 6);
    addLog(`${G.company} made camp ${regionName(G.player)}.`, 'company');
    return out;
  },
};

/* ---------- relationships web ---------- */
const Relations = {
  open() { UI.open(c => this.render(c, false), { cls: 'wide' }); },
  render(c, fromCamp) {
    const ms = alive(), n = ms.length, W = 560, H = 420, cx = W / 2, cy = H / 2 - 4, R = Math.min(160, 50 + n * 14);
    const pos = new Map(ms.map((m, i) => { const a = -Math.PI / 2 + i / Math.max(1, n) * Math.PI * 2; return [m.id, { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, a }]; }));
    let lines = '', labels = '', count = { f: 0, r: 0, w: 0 };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = ms[i], b = ms[j], v = (bondOf(a, b) + bondOf(b, a)) / 2;
      if (Math.abs(v) < 15) continue;
      const A = pos.get(a.id), B = pos.get(b.id), friend = v > 0;
      friend ? count.f++ : count.r++;
      lines += `<line x1="${A.x.toFixed(1)}" y1="${A.y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}" stroke="${friend ? 'var(--good, #7fbf6a)' : 'var(--bad, #d26a5c)'}" stroke-width="${(1 + Math.min(5, Math.abs(v) / 15)).toFixed(1)}" stroke-opacity="${Math.abs(v) >= 30 ? 0.95 : 0.45}" ${friend ? '' : 'stroke-dasharray="6 4"'}><title>${U.esc(a.name)} and ${U.esc(b.name)}: ${friend ? 'friends' : 'rivals'} (${Math.round(v)})</title></line>`;
    }
    for (const m of ms) {
      const p = pos.get(m.id);
      if (m.married) { count.w++; const ox = cx + Math.cos(p.a) * (R + 70), oy = cy + Math.sin(p.a) * (R + 56); lines += `<line x1="${p.x}" y1="${p.y}" x2="${ox}" y2="${oy}" stroke="${FACTIONS[m.married].color}" stroke-width="2" stroke-dasharray="2 3"/><circle cx="${ox}" cy="${oy}" r="9" fill="${FACTIONS[m.married].color}"><title>Married into ${FACTIONS[m.married].name}</title></circle><text x="${ox}" y="${oy + 22}" text-anchor="middle" class="rwlab">${U.esc(FACTIONS[m.married].short)}</text>`; }
      labels += `<g class="rwnode" data-merc="${m.id}" tabindex="0" role="button" aria-label="${U.esc(m.name)}"><circle cx="${p.x}" cy="${p.y}" r="25" fill="var(--panel2, #2a211a)" stroke="${m.castellan ? 'var(--gold, #d9a83a)' : 'var(--line, #4a3d30)'}" stroke-width="2"/><image href="${portraitCanvas(mercDoll(m), 48, null)}" x="${p.x - 22}" y="${p.y - 24}" width="44" height="44"/><text x="${p.x}" y="${p.y + 40}" text-anchor="middle" class="rwlab">${U.esc(m.name.split(' ')[0])}</text></g>`;
    }
    const pairs = [];
    for (const m of ms) { for (const f of friendsOf(m)) if (m.id < f.id) pairs.push(`<span class="pos">${U.esc(m.name.split(' ')[0])} & ${U.esc(f.name.split(' ')[0])}</span>`); for (const r of rivalsOf(m)) if (m.id < r.id) pairs.push(`<span class="neg">${U.esc(m.name.split(' ')[0])} vs ${U.esc(r.name.split(' ')[0])}</span>`); }
    c.innerHTML = `<h2>The company's bonds</h2><p class="dim sm">Solid green lines are friendships, dashed red ones rivalries; thicker means stronger. Friends fight better side by side; rivals may come to blows. Gold rings are castellans; coloured dots are marriages into the great houses. Click someone to open their sheet.</p>
      <div class="rweb"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Relationships between ${n} mercenaries: ${count.f} friendships, ${count.r} rivalries, ${count.w} marriages">${lines}${labels}</svg></div>
      <div class="sm" style="margin:6px 0">${pairs.join(' · ') || '<span class="dim">No strong bonds yet. Battles, training and shared meals forge them.</span>'}</div>
      <div class="row end">${fromCamp ? '<button class="btn" id="rwBack">Back to camp</button>' : ''}<button class="btn primary" id="rwOk">Close</button></div>`;
    c.querySelectorAll('.rwnode').forEach(g => { const go = () => UI.open(cc => UI.mercSheet(cc, mercById(+g.dataset.merc))); g.onclick = go; g.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    e$('rwOk').onclick = () => UI.closeAll();
    if (fromCamp) e$('rwBack').onclick = () => UI.replace(cc => Camp.render(cc), { cls: 'wide' });
  },
};

/* ---------- Phase 11: siege engines built at camp, used up in the next assault ---------- */
const ENGINES = {
  ladders: { name: 'Scaling ladders', cost: { timber: 2 }, max: 3, desc: 'Each ladder turns a stretch of wall into a climbable tile.' },
  mangonel: { name: 'Mangonel', cost: { timber: 4, iron: 2 }, max: 1, desc: 'Hurls a stone at the strongest defender each round for six rounds.' },
  ram: { name: 'Iron-shod ram', cost: { timber: 2, iron: 1 }, max: 1, desc: 'A ram with 220 hitpoints and heavy armour.' },
};
function buildEngine(k) {
  const E = ENGINES[k]; if (!E) return 'Unknown engine.';
  G.engines = G.engines || {};
  const have = G.engines[k] === true ? 1 : (G.engines[k] || 0);
  if (have >= E.max) return `You already have ${E.max === 1 ? 'one' : E.max}.`;
  for (const g in E.cost) if ((G.cargo[g] || 0) < E.cost[g]) return `You need ${Object.entries(E.cost).map(([gg, n]) => `${n} ${GOODS[gg].name.toLowerCase()}`).join(' and ')} in your wagons.`;
  for (const g in E.cost) G.cargo[g] -= E.cost[g];
  G.engines[k] = E.max === 1 ? true : have + 1;
  addLog(`The company builds ${E.max === 1 ? 'a ' + E.name.toLowerCase() : 'another scaling ladder'} at camp.`, 'company');
  return null;
}
function engineBox() {
  const g = G.engines || {};
  return `<div class="pbox"><b>Siege engines</b><p class="dim sm">Built from timber and iron in your wagons, carried to the next assault and used up there.</p>
    <div class="acts">${Object.keys(ENGINES).map(k => { const E = ENGINES[k], n = g[k] === true ? 1 : (g[k] || 0); return `<button class="btn tiny" data-eng="${k}" title="${E.desc}" ${n >= E.max ? 'disabled' : ''}>${E.name} (${Object.entries(E.cost).map(([gg, c]) => `${c} ${GOODS[gg].name.toLowerCase()}`).join(', ')})${n ? ` · have ${n}` : ''}</button>`; }).join('')}</div></div>`;
}
