'use strict';
/* Rendering and input for the tactical battle screen. */

const BattleUI = {
  raf: 0, T: 48, inited: false,

  init() {
    if (this.inited) return; this.inited = true;
    const cv = document.getElementById('btCanvas');
    const tileFromEvent = e => {
      const r = cv.getBoundingClientRect();
      return { x: Math.floor((e.clientX - r.left) / this.T), y: Math.floor((e.clientY - r.top) / this.T), cx: e.clientX - r.left, cy: e.clientY - r.top };
    };
    cv.addEventListener('click', e => { const t = tileFromEvent(e); if (Battle.B && t.x >= 0 && t.y >= 0 && t.x < Battle.B.w && t.y < Battle.B.h) playerClick(t.x, t.y); });
    cv.addEventListener('mousemove', e => { const t = tileFromEvent(e); if (Battle.B) { Battle.B.hover = t; this.tooltip(t); } });
    cv.addEventListener('mouseleave', () => { if (Battle.B) Battle.B.hover = null; document.getElementById('btTip').hidden = true; });
    document.getElementById('btEnd').onclick = () => endPlayerTurn();
    document.getElementById('btNext').onclick = () => waitUnit();
    document.getElementById('btSkip').onclick = () => endPlayerTurn();
    document.getElementById('btUndo').onclick = () => undoMove();
    document.getElementById('btTorch').onclick = () => playerTorch();
    document.getElementById('btHelp').onclick = () => Help.open('battle');
    document.getElementById('btDig').onclick = () => { const B = Battle.B; if (!B || B.phase !== 'D') return; B.forts = B.forts || { left: fortAllowance(B), placed: [] }; B.digMode = !B.digMode; this.refresh(); };
    document.getElementById('btAdvise').onclick = () => { if (typeof showAdvice === 'function') showAdvice(); };
    document.getElementById('btForm').onclick = () => { const n = saveFormation(); this.flashTip(`Formation saved for ${FORMATION_KINDS[battleKind(Battle.B)].toLowerCase()} (${n} soldiers)`); };
    document.getElementById('btAuto').onclick = () => toggleAuto();
    document.getElementById('btFree').onclick = e => { BT3.free = !BT3.free; e.currentTarget.setAttribute('aria-pressed', BT3.free); if (!BT3.free) BT3.resetFree(); };
    document.getElementById('btRetreat').onclick = () => UI.confirm('Retreat from the field?', 'Every soldier next to an enemy takes a parting blow, and anyone already down is left behind.', 'Retreat', () => retreat());
    document.getElementById('btFast').onclick = e => { Battle.fast = !Battle.fast; e.currentTarget.setAttribute('aria-pressed', Battle.fast); };
    window.addEventListener('keydown', e => {
      if (!Battle.B || Battle.B.over || document.getElementById('battle').hidden || !document.getElementById('modal').hidden) return;
      if (Settings.is(e, 'endTurn') || Settings.is(e, 'pause')) { e.preventDefault(); endPlayerTurn(); }
      else if (e.key === 'Tab' || Settings.is(e, 'wait') && !BT3.free) { e.preventDefault(); waitUnit(); }
      else if (Settings.is(e, 'auto') && !BT3.free) { e.preventDefault(); toggleAuto(); }
      else if ((e.key === 'v' || e.key === 'V') && !BT3.free && !e.ctrlKey && !e.metaKey) { e.preventDefault(); if (typeof showAdvice === 'function') showAdvice(); }
      else if (e.key === 'Escape') { Battle.B.abil = null; this.refresh(); }
      else if (/^[1-5]$/.test(e.key) && Battle.B.sel) { const a = Battle.B.sel.abil[+e.key - 1]; if (a) playerAbility(a); }
    });
    new ResizeObserver(() => this.resize()).observe(document.getElementById('btStage'));
  },

  open() {
    this.init();
    document.getElementById('battle').hidden = false;
    document.getElementById('app').classList.add('in-battle');
    const B = Battle.B;
    this.three = BT3.init();
    document.getElementById('btCanvas').hidden = this.three;
    document.getElementById('bt3').hidden = !this.three;
    document.getElementById('bt3hud').hidden = !this.three;
    document.getElementById('btRotL').hidden = !this.three; document.getElementById('btRotR').hidden = !this.three;
    document.getElementById('btFree').hidden = !this.three;
    if (this.three) { BT3.resize(); BT3.build(B); }
    document.getElementById('btTitle').textContent = partyLabel(B.party);
    document.getElementById('btTerrain').textContent = TERRAIN_NAMES[B.terrain];
    document.getElementById('btResult').hidden = true;
    this.resize();
    cancelAnimationFrame(this.raf);
    let last = 0;
    const loop = now => { if (!Prefs.perf || now - last > 32) { this.draw(); last = now; } this.raf = requestAnimationFrame(loop); };
    loop(performance.now());
  },
  close() {
    cancelAnimationFrame(this.raf);
    if (this.three) BT3.clear();
    document.getElementById('battle').hidden = true;
    document.getElementById('app').classList.remove('in-battle');
  },
  resize() {
    const B = Battle.B; if (!B) return;
    if (this.three) { BT3.resize(); return; }
    const st = document.getElementById('btStage');
    const T = Math.max(22, Math.floor(Math.min(st.clientWidth / B.w, st.clientHeight / B.h)));
    this.T = T;
    const cv = document.getElementById('btCanvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = B.w * T * dpr; cv.height = B.h * T * dpr;
    cv.style.width = B.w * T + 'px'; cv.style.height = B.h * T + 'px';
    this.dpr = dpr;
  },

  draw() {
    const B = Battle.B; if (!B) return;
    if (this.three) { BT3.render(); return; }
    const cv = document.getElementById('btCanvas'), ctx = cv.getContext('2d'), T = this.T;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, B.w * T, B.h * T);
    // the ground, its height and the grid change rarely: draw them once into a layer and reuse it
    const sig = T + '|' + this.dpr + '|' + B.tiles.map(r => r.map(t => t.t + (t.fort || '') + (t.lv || 0) + (t.stairs ? 's' : '') + (t.ladder ? 'l' : '') + (t.hp || '') + (t.burnt ? 'b' : '')).join(',')).join(';');
    if (!this.ground || this.groundSig !== sig || this.groundB !== B) {
      const gc = this.ground || (this.ground = document.createElement('canvas'));
      gc.width = Math.ceil(B.w * T * this.dpr); gc.height = Math.ceil(B.h * T * this.dpr);
      const sc = gc.getContext('2d'); sc.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); sc.clearRect(0, 0, B.w * T, B.h * T);
      for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) drawTile(sc, B.tiles[y][x], x, y, T);
      // elevation: lighter by level, dark edges where a cliff drops two levels
      for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
        const t = B.tiles[y][x], lv = t.lv || 0;
        if (lv) { sc.fillStyle = `rgba(255,240,190,${0.08 * lv})`; sc.fillRect(x * T, y * T, T, T); }
        if (lv >= 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = B.tiles[y + dy] && B.tiles[y + dy][x + dx]; if (n && (n.lv || 0) === 0 && !t.stairs && !n.stairs) { sc.fillStyle = 'rgba(20,14,8,.7)'; sc.fillRect(x * T + (dx === 1 ? T - 3 : 0), y * T + (dy === 1 ? T - 3 : 0), dx ? 3 : T, dy ? 3 : T); } }
        if (t.stairs) { sc.strokeStyle = 'rgba(60,40,20,.7)'; sc.lineWidth = 1.5; for (let k = 1; k < 4; k++) { sc.beginPath(); sc.moveTo(x * T + T * .25, y * T + k * T / 4); sc.lineTo(x * T + T * .75, y * T + k * T / 4); sc.stroke(); } }
      }
      // grid
      sc.strokeStyle = 'rgba(0,0,0,.14)'; sc.lineWidth = 1;
      for (let x = 0; x <= B.w; x++) { sc.beginPath(); sc.moveTo(x * T + .5, 0); sc.lineTo(x * T + .5, B.h * T); sc.stroke(); }
      for (let y = 0; y <= B.h; y++) { sc.beginPath(); sc.moveTo(0, y * T + .5); sc.lineTo(B.w * T, y * T + .5); sc.stroke(); }
      this.groundSig = sig; this.groundB = B;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(this.ground, 0, 0); ctx.restore();
    for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) { const t = B.tiles[y][x];
          if (t.fire) { const f = 0.35 + Math.sin(performance.now() / 120 + x) * 0.1; ctx.fillStyle = `rgba(255,110,30,${f})`; ctx.fillRect(x * T, y * T, T, T); ctx.fillStyle = '#ffcf6a'; ctx.beginPath(); ctx.moveTo(x * T + T * .5, y * T + T * .2); ctx.lineTo(x * T + T * .65, y * T + T * .7); ctx.lineTo(x * T + T * .35, y * T + T * .7); ctx.fill(); }
    }
    // blood
    const now = performance.now();
    for (const f of B.fx) if (f.type === 'blood') { ctx.fillStyle = 'rgba(110,20,15,.45)'; ctx.beginPath(); ctx.ellipse((f.x + .5) * T, (f.y + .7) * T, T * .3, T * .12, 0, 0, Math.PI * 2); ctx.fill(); }
    const u = B.sel;
    if (B.phase === 'D') { ctx.fillStyle = 'rgba(95,196,166,.2)'; for (let y = 0; y < B.h; y++) for (let x = B.deployMin || 0; x <= B.deployMax; x++) if (passable(x, y)) ctx.fillRect(x * T + 1, y * T + 1, T - 2, T - 2); }
    if (u && B.phase === 'D') { ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 2.5; ctx.strokeRect(u.x * T + 2, u.y * T + 2, T - 4, T - 4); }
    if (u && B.phase === 'P' && !B.busy) {
      if (!u.moved && B.reach) for (const [, n] of B.reach) {
        if (n.blocked || (n.x === u.x && n.y === u.y)) continue;
        ctx.fillStyle = adjFoes(u, n.x, n.y).length ? 'rgba(242,201,76,.22)' : 'rgba(95,196,166,.24)';
        ctx.fillRect(n.x * T + 1, n.y * T + 1, T - 2, T - 2);
      }
      if (!u.moved && B.reach) { const rear = rearSet(u); for (const k of rear) { const n = B.reach.get(k); if (!n || n.blocked) continue; ctx.strokeStyle = 'rgba(255,122,42,.9)'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.strokeRect(n.x * T + 3, n.y * T + 3, T - 6, T - 6); ctx.setLineDash([]); } }
      // the advisor's suggestion
      if (B.hint && B.hint.until === u.id && B.hint.round === B.round && !u.acted) { ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3; ctx.setLineDash([6, 3]); ctx.strokeRect(B.hint.x * T + 2, B.hint.y * T + 2, T - 4, T - 4); if (B.hint.tx != null) { ctx.strokeStyle = '#ff6a5a'; ctx.strokeRect(B.hint.tx * T + 2, B.hint.ty * T + 2, T - 4, T - 4); } ctx.setLineDash([]); }
      // path preview
      const h = B.hover;
      if (h && B.reach && !u.moved) {
        const n = B.reach.get(h.x + ',' + h.y);
        if (n && !n.blocked) {
          const path = pathTo(B.reach, h.x, h.y);
          ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 5]); ctx.beginPath();
          path.forEach((p, i) => { const X = (p.x + .5) * T, Y = (p.y + .5) * T; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
          ctx.stroke(); ctx.setLineDash([]);
        }
      }
      ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 2.5; ctx.strokeRect(u.x * T + 2, u.y * T + 2, T - 4, T - 4);
    }
    // units
    const us = B.units.filter(x => !x.gone && (!B.night && B.weather !== 'fog' || playerSees(x))).sort((a, b) => a.py - b.py);
    for (const o of us) this.drawUnit(ctx, o, T, now);
    // arrows
    for (const f of B.fx) if (f.type === 'arrow') {
      const t = Math.min(1, (now - f.t0) / f.dur);
      const x = U.lerp(f.x0, f.x1, t), y = U.lerp(f.y0, f.y1, t) - Math.sin(t * Math.PI) * 0.6;
      const ang = Math.atan2(f.y1 - f.y0, f.x1 - f.x0);
      ctx.save(); ctx.translate((x + .5) * T, (y + .4) * T); ctx.rotate(ang);
      ctx.strokeStyle = '#efe6cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-T * .25, 0); ctx.lineTo(T * .2, 0); ctx.stroke();
      ctx.restore();
    }
    // hit chances over targets
    if (u && B.phase === 'P' && !B.busy && !u.acted) {
      const primary = u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill);
      const abil = B.abil && ABILITIES[B.abil].target === 'enemy' ? B.abil : primary;
      if (abil) for (const f of foesOf(u).filter(playerSees)) {
        let hc = null, dim = false;
        if (canTarget(u, f, abil)) hc = hitChance(u, f, abil).v;
        else if (!u.moved && !isRanged(u) && B.reach) {
          let best = null; for (const [, n] of B.reach) if (!n.blocked && cheb(n, f) === 1 && (!best || n.cost < best.cost)) best = n;
          if (best) { hc = hitChance(u, f, abil, best).v; dim = true; }
        }
        if (hc == null) continue;
        const X = (f.px + .5) * T, Y = f.py * T + 2;
        ctx.font = `800 ${Math.max(11, T * .26)}px Alegreya Sans, sans-serif`;
        const txt = hc + '%', w = ctx.measureText(txt).width + 10;
        ctx.fillStyle = dim ? 'rgba(30,24,18,.75)' : 'rgba(196,69,58,.95)';
        ctx.beginPath(); ctx.roundRect(X - w / 2, Y - 1, w, T * .3 + 4, 6); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(txt, X, Y + 1);
      }
    }
    // night: darkness except around your soldiers and burning tiles
    if (B.night || B.weather === 'fog') {
      const dark = document.createElement('canvas'); dark.width = B.w * T; dark.height = B.h * T;
      const dc = dark.getContext('2d'); dc.fillStyle = B.night ? 'rgba(6,8,20,.62)' : 'rgba(150,150,140,.45)'; dc.fillRect(0, 0, dark.width, dark.height);
      dc.globalCompositeOperation = 'destination-out';
      const lights = live().filter(o => o.team !== 'E').map(o => [o.px, o.py, B.weather === 'fog' ? 5 : 4]);
      B.tiles.forEach((row, y) => row.forEach((t, x) => { if (t.fire) lights.push([x, y, 2]); }));
      for (const [lx, ly, r] of lights) { const g = dc.createRadialGradient((lx + .5) * T, (ly + .5) * T, T * .5, (lx + .5) * T, (ly + .5) * T, T * (r + .5)); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); dc.fillStyle = g; dc.fillRect(0, 0, dark.width, dark.height); }
      ctx.drawImage(dark, 0, 0, B.w * T, B.h * T);
    }
    BattleFx.draw2d(ctx, T, now);
    // objective zone and speech bubbles
    if (B.obj && B.obj.type === 'hill') { ctx.strokeStyle = '#ffcf6a'; ctx.lineWidth = 3; for (const z of B.obj.zone) ctx.strokeRect(z.x * T + 3, z.y * T + 3, T - 6, T - 6); }
    B.barks = B.barks.filter(bk => now - bk.t0 < 2600);
    for (const bk of B.barks) {
      ctx.font = `700 ${Math.max(11, T * .24)}px Alegreya Sans, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(bk.text).width + 12, X = (bk.u.px + .5) * T, Y = bk.u.py * T - T * .35;
      ctx.fillStyle = 'rgba(245,238,220,.95)'; ctx.beginPath(); ctx.roundRect(X - w / 2, Y - 10, w, 20, 8); ctx.fill();
      ctx.fillStyle = '#1a140e'; ctx.fillText(bk.text, X, Y + 1);
    }
    // floaters
    B.floaters = B.floaters.filter(f => now - f.t0 < 1100);
    for (const f of B.floaters) {
      const t = (now - f.t0) / 1100;
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `800 ${Math.max(12, T * .3)}px Alegreya Sans, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      const X = (f.x + .5) * T, Y = (f.y + .1) * T - t * T * .7;
      ctx.strokeText(f.text, X, Y); ctx.fillStyle = f.color; ctx.fillText(f.text, X, Y);
      ctx.globalAlpha = 1;
    }
  },

  drawUnit(ctx, o, T, now) {
    const B = Battle.B;
    const X = (o.px + .5) * T, Y = (o.py + .5) * T;
    const ring = o.team === 'P' ? PLAYER_COLOR : o.team === 'A' ? '#6fa8ff' : '#e0554a';
    ctx.globalAlpha = o.done ? 0.6 : 1;
    ctx.strokeStyle = ring; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(X, Y + T * .34, T * .34, T * .12, 0, 0, Math.PI * 2); ctx.stroke();
    if (o.leader) { ctx.strokeStyle = '#f2c94c'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(X, Y + T * .34, T * .42, T * .16, 0, 0, Math.PI * 2); ctx.stroke(); }
    if (!o.noncombat) { const a = o.ang != null ? o.ang : (o.team === 'E' ? Math.PI : 0), cx = X + Math.cos(a) * T * .4, cy = Y + T * .34 + Math.sin(a) * T * .15; ctx.fillStyle = ring; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 3); ctx.lineTo(cx + Math.cos(a + 2.4) * 5, cy + Math.sin(a + 2.4) * 3); ctx.lineTo(cx + Math.cos(a - 2.4) * 5, cy + Math.sin(a - 2.4) * 3); ctx.fill(); }
    const facing = o.facing || (o.team === 'E' ? -1 : 1);
    drawFigure(ctx, X, Y - T * .04, T * .92, o.doll, { facing });
    if (o.flash && now - o.flash < 180) { ctx.fillStyle = 'rgba(255,80,60,.35)'; ctx.beginPath(); ctx.arc(X, Y - T * .1, T * .35, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
    // hp bar
    const bw = T * .7, bx = X - bw / 2, by = Y - T * .5;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    const r = U.clamp(o.hp / o.mhp, 0, 1);
    ctx.fillStyle = r > .5 ? '#7fc35a' : r > .25 ? '#e2b04a' : '#e0554a';
    ctx.fillRect(bx, by, bw * r, 4);
    if (o.mor != null && !o.noncombat) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx - 1, by + 5, bw + 2, 4); ctx.fillStyle = o.mor < 15 ? '#e0554a' : o.mor < 35 ? '#c9a7ff' : '#e2c46a'; ctx.fillRect(bx, by + 6, bw * o.mor / 100, 2); }
    // status chips
    const chips = [];
    if (o.st.riposte) chips.push(['R', '#f2c94c']); if (o.st.spearwall) chips.push(['S', '#f2c94c']); if (o.st.shieldwall) chips.push(['W', '#8fb3d9']);
    if (o.st.indomitable) chips.push(['I', '#f2c94c']); if (o.st.wavering) chips.push(['!', '#c9a7ff']); if (o.st.stunned) chips.push(['Z', '#9ad0ff']); if (o.fleeing) chips.push(['F', '#c9a7ff']);
    ctx.font = `800 ${Math.max(9, T * .2)}px Alegreya Sans, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    chips.forEach((c, i) => {
      const cx = bx + bw + 2 - i * (T * .24), cy = by - T * .12;
      ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.beginPath(); ctx.arc(cx, cy, T * .11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c[1]; ctx.fillText(c[0], cx, cy + 1);
    });
  },

  tooltip(t) {
    const B = Battle.B, tip = document.getElementById('btTip');
    const o = unitAt(t.x, t.y);
    if (!o || !playerSees(o)) { const tl = tileAt(t.x, t.y); if (tl && (tl.lv || tl.fire || tl.t === 'cover')) { tip.innerHTML = `<b>${tl.t === 'cover' ? 'Barricade' : tl.fire ? 'Burning' : 'High ground'}</b><br><span class="dim">${tl.t === 'cover' ? `Blocks movement; arrows through it -20. Smash it (${tl.hp} left).` : tl.fire ? 'Burns anyone standing here each round.' : `Level ${tl.lv}${tl.stairs ? ', with a path up' : ''}: +10 per level attacking down.`}</span>`; tip.hidden = false; tip.style.left = (t.cx + 14) + 'px'; tip.style.top = (t.cy + 14) + 'px'; } else tip.hidden = true; return; }
    let html = `<b>${U.esc(o.full)}</b> <span class="dim">${o.hp}/${o.mhp} hp · fatigue ${o.fat}/${o.mfat}</span><br><span class="dim">${ITEMS[o.weapon].name} · armour ${o.armor}/${o.helm}${o.shieldDef ? ' · shield ' + o.shieldDef : ''}</span>`;
    const u = B.sel;
    if (u && isFoe(u, o) && B.phase === 'P') {
      const primary = u.abil.find(a => ABILITIES[a].target === 'enemy' && !ABILITIES[a].needStill);
      const abil = B.abil && ABILITIES[B.abil].target === 'enemy' ? B.abil : primary;
      if (abil) {
        let from = null;
        if (!canTarget(u, o, abil) && !u.moved && !isRanged(u) && B.reach) { for (const [, n] of B.reach) if (!n.blocked && cheb(n, o) === 1 && (!from || n.cost < from.cost)) from = n; }
        if (canTarget(u, o, abil) || from) {
          const hc = hitChance(u, o, abil, from), dr = dmgRange(u, o, abil);
          html += `<div class="tip-hit">${ABILITIES[abil].name}: <b>${hc.v}%</b> to hit, ${dr.lo}–${dr.hi} dmg</div>`;
          if (hc.parts.length) html += '<div class="tip-parts">' + hc.parts.map(p => `<span>${U.esc(p[0])} <b class="${p[1] >= 0 ? 'pos' : 'neg'}">${p[1] >= 0 ? '+' : ''}${p[1]}</b></span>`).join('') + '</div>';
        }
      }
    }
    tip.innerHTML = html; tip.hidden = false;
    const st = document.getElementById('btStage').getBoundingClientRect(), cv = document.getElementById(this.three ? 'bt3' : 'btCanvas').getBoundingClientRect();
    let left = cv.left - st.left + t.cx + 14, top = cv.top - st.top + t.cy + 14;
    if (left + 240 > st.width) left -= 260;
    if (top + 120 > st.height) top -= 130;
    tip.style.left = Math.max(4, left) + 'px'; tip.style.top = Math.max(4, top) + 'px';
  },

  refresh() {
    const B = Battle.B; if (!B) return;
    document.getElementById('btRound').textContent = `Round ${B.round}`;
    document.getElementById('btCount').textContent = `${live('P').length + live('A').length} vs ${live('E').length}`;
    const u = B.sel, card = document.getElementById('btUnit'), ab = document.getElementById('btAbils');
    this.renderQueue();
    document.getElementById('btObj').textContent = B.obj ? B.obj.text + (B.obj.type === 'hill' ? ` (${B.obj.held}/5)` : '') + (B.obj.done ? ' · done' : '') : '';
    this.guide();
    document.getElementById('btAuto').setAttribute('aria-pressed', !!B.auto);
    const deploy = B.phase === 'D';
    const myTurn = (B.phase === 'P' || deploy) && !B.busy && !B.over;
    { const dig = document.getElementById('btDig'), allow = deploy && typeof fortAllowance === 'function' && (B.forts ? B.forts.placed.length + B.forts.left : fortAllowance(B)) > 0; dig.hidden = !allow; if (allow) { const left = B.forts ? B.forts.left : fortAllowance(B); dig.textContent = B.digMode ? `Digging (${left} left): click your ground` : `Dig in (${left})`; dig.setAttribute('aria-pressed', !!B.digMode); } if (!deploy) B.digMode = false; }
    document.getElementById('btEnd').disabled = !myTurn;
    document.getElementById('btEnd').textContent = deploy ? 'Begin battle' : 'End turn';
    document.getElementById('btRetreat').disabled = !myTurn;
    document.getElementById('btRound').textContent = deploy ? 'Deployment' : `Round ${B.round}`;
    if (deploy) {
      document.getElementById('btNext').disabled = true; document.getElementById('btSkip').disabled = true; document.getElementById('btUndo').disabled = true; document.getElementById('btTorch').disabled = true; document.getElementById('btForm').hidden = false;
      card.innerHTML = `<div class="bt-idle">Deployment: click a soldier, then a highlighted tile (or another soldier to swap). ${u ? '<b>' + U.esc(u.full) + '</b> selected.' : ''}</div>`;
      ab.innerHTML = '';
      return;
    }
    document.getElementById('btForm').hidden = true;
    document.getElementById('btNext').disabled = !myTurn || !u || u.waited || u.moved || u.acted;
    document.getElementById('btSkip').disabled = !myTurn || !u;
    document.getElementById('btUndo').disabled = !(B.undo && myTurn && B.active === B.undo.u);
    { const tt = myTurn && u && !u.acted && torchTarget(u), bt = document.getElementById('btTorch'); bt.disabled = !tt; bt.title = tt ? `Set the ${tt.t.t === 'cover' ? 'barricade' : tt.t.t} alight (ends this soldier's turn)` : 'Stand next to a bridge, plank, mast, house or barricade to set it alight (not in rain)'; }
    if (!u) { card.innerHTML = '<div class="bt-idle">…</div>'; ab.innerHTML = ''; return; }
    if (B.phase !== 'P') {
      card.innerHTML = `${portraitImg(u.doll, 52, 'pt bt-pt')}<div class="bt-info"><b>${U.esc(u.full)}</b><span class="dim sm">${u.team === 'E' ? 'Enemy' : u.team === 'A' ? 'Ally' : 'Your soldier (auto)'} is acting…</span></div>`;
      ab.innerHTML = '';
      return;
    }
    const W = ITEMS[u.weapon];
    card.innerHTML = `${portraitImg(u.doll, 52, 'pt bt-pt')}<div class="bt-info"><b>${U.esc(u.full)}</b>
      <div class="hpbar"><i style="width:${Math.round(100 * u.hp / u.mhp)}%"></i><span>${u.hp}/${u.mhp}</span></div>
      <div class="hpbar fat"><i style="width:${Math.round(100 * u.fat / u.mfat)}%"></i><span>Fatigue ${u.fat}/${u.mfat}</span></div>
      ${u.mor != null && !u.noncombat ? `<div class="hpbar mor"><i style="width:${u.mor}%"></i><span>Morale ${u.mor}${u.mor < 35 ? ' · wavering' : ''}</span></div>` : ''}
      <div class="bt-stats"><span>${W.range ? 'Rng ' + u.ranged : 'Mel ' + u.melee}</span><span>Def ${u.def + u.shieldDef}</span><span>Arm ${u.armor}/${u.helm}</span><span>Mv ${u.moved ? 0 : u.move}</span></div></div>`;
    ab.innerHTML = u.abil.map((a, i) => {
      const A = ABILITIES[a];
      const dis = !myTurn || u.acted || (A.needStill && u.moved && !u.perks.includes('quickdraw')) || (a === 'sweep' && !adjFoes(u).length) || !canAfford(u, a);
      return `<button class="abil${B.abil === a ? ' on' : ''}" data-a="${a}" ${dis ? 'disabled' : ''} title="${U.esc(A.desc)}"><kbd>${i + 1} · ${abilCost(u, a)} fat</kbd>${A.name}<small>${U.esc(A.desc)}</small></button>`;
    }).join('');
    ab.querySelectorAll('button').forEach(b => b.onclick = () => playerAbility(b.dataset.a));
  },

  /* Guided first battle: one plain hint at a time. */
  guide() {
    const B = Battle.B, el = document.getElementById('btGuide');
    if (!G.guided || B.over) { el.hidden = true; return; }
    const u = B.active;
    let t = '';
    if (B.phase === 'D') t = 'Deployment. Click one of your soldiers, then a green tile to move them. Put shields in front and the archer behind, then press "Begin battle".';
    else if (B.phase === 'P' && u && !u.moved && !u.acted) t = `It's ${u.name}'s turn: the portrait row at the top is the initiative order. Click a highlighted tile to move, or click an enemy with a % badge to walk up and strike.`;
    else if (B.phase === 'P' && u && u.moved) t = 'Now attack an enemy with a red % badge, or press Hold to end this soldier\'s turn. Ganging up on one enemy (flanking) raises your hit chance.';
    else if (B.phase === 'AI') t = 'Enemies act in the same initiative order. Watch the yellow bars under each health bar: that is morale. Low morale makes soldiers waver; broken enemies flee.';
    el.textContent = t; el.hidden = !t;
  },
  renderQueue() {
    const B = Battle.B, el = document.getElementById('btQueue');
    if (!B.queue || B.phase === 'D') { el.innerHTML = '<span class="dim sm">Initiative is rolled when the battle begins.</span>'; return; }
    const q = B.queue.slice(B.qi).filter(u => !u.gone && playerSees(u)).slice(0, 6);
    const nxt = q.length < 6 ? live().filter(u => playerSees(u)).sort((a, b) => ((b.init || 95) - b.fat * 0.25) - ((a.init || 95) - a.fat * 0.25)).slice(0, 6 - q.length) : [];
    const chip = (u, i, later) => `<span class="q q-${u.team}${i === 0 && !later ? ' now' : ''}${later ? ' later' : ''}" title="${U.esc(u.full)} (initiative ${u.init})${later ? ', next round (predicted)' : ''}">${portraitImg(u.doll, 32, 'pt')}</span>`;
    el.innerHTML = q.map((u, i) => chip(u, i)).join('') + (nxt.length ? '<span class="q-next dim sm">next round</span>' + nxt.map((u, i) => chip(u, i, true)).join('') : '');
  },
  renderLog() {
    const B = Battle.B;
    document.getElementById('btLog').innerHTML = B.log.slice(0, 6).map((l, i) => `<div style="opacity:${1 - i * 0.14}">${U.esc(l)}</div>`).join('');
  },
  banner(text) {
    const el = document.getElementById('btBanner');
    el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  },
  flashTip(text) { this.banner(text); },
  showEnd(victory, retreated, cb) {
    const el = document.getElementById('btResult');
    el.hidden = false;
    el.innerHTML = `<div class="res-card ${victory ? 'win' : 'loss'}"><h2>${victory ? 'Victory' : retreated ? 'Retreat' : 'Defeat'}</h2>
      <p>${victory ? 'The field is yours.' : retreated ? 'You fall back and count who made it out.' : 'The company is broken on the field.'}</p>
      <button class="btn primary" id="btContinue">Count the cost</button></div>`;
    document.getElementById('btContinue').onclick = cb;
  },
};

function drawTile(ctx, tile, x, y, T) {
  const X = x * T, Y = y * T, v = tile.v;
  const base = BT[tile.t].col;
  ctx.fillStyle = base; ctx.fillRect(X, Y, T, T);
  if (tile.t === 'ladder') { ctx.fillStyle = '#7d766a'; ctx.fillRect(X, Y, T, T); ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = Math.max(2, T * 0.06); ctx.beginPath(); ctx.moveTo(X + T * 0.3, Y + 2); ctx.lineTo(X + T * 0.3, Y + T - 2); ctx.moveTo(X + T * 0.7, Y + 2); ctx.lineTo(X + T * 0.7, Y + T - 2); for (let i = 1; i < 5; i++) { ctx.moveTo(X + T * 0.3, Y + i * T / 5); ctx.lineTo(X + T * 0.7, Y + i * T / 5); } ctx.stroke(); return; }
  ctx.fillStyle = `rgba(255,255,255,${0.03 + v * 0.04})`; ctx.fillRect(X, Y, T, T);
  if (tile.fort === 'trench') { ctx.fillStyle = 'rgba(40,26,14,.75)'; ctx.fillRect(X + T * 0.12, Y + T * 0.35, T * 0.76, T * 0.3); ctx.fillStyle = '#7a5a36'; ctx.fillRect(X + T * 0.1, Y + T * 0.28, T * 0.8, T * 0.07); }
  if (tile.fort === 'stakes') { ctx.strokeStyle = '#6b4a24'; ctx.lineWidth = Math.max(2, T * 0.06); ctx.beginPath(); for (let i = 0; i < 4; i++) { const sx = X + T * (0.18 + i * 0.21); ctx.moveTo(sx, Y + T * 0.8); ctx.lineTo(sx + T * 0.12, Y + T * 0.25); } ctx.stroke(); }
  const r = (k) => ((Math.sin((x * 12.9898 + y * 78.233 + k * 3.7)) * 43758.5453) % 1 + 1) % 1;
  switch (tile.t) {
    case 'grass':
      ctx.strokeStyle = 'rgba(160,200,100,.35)'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) { const gx = X + r(i) * T, gy = Y + r(i + 9) * T; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 2, gy - 4); ctx.stroke(); }
      break;
    case 'road':
      ctx.fillStyle = 'rgba(60,45,25,.25)'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(X + r(i) * T, Y + r(i + 4) * T, 1.5, 0, 7); ctx.fill(); }
      break;
    case 'forest':
      for (let i = 0; i < 2; i++) {
        const tx = X + T * (0.3 + i * 0.4 + (r(i) - .5) * .15), ty = Y + T * (0.55 + (r(i + 3) - .5) * .3), s = T * (0.22 + r(i + 5) * .06);
        ctx.fillStyle = '#3b2a1a'; ctx.fillRect(tx - 2, ty, 4, s * .9);
        ctx.fillStyle = '#25401c'; ctx.beginPath(); ctx.arc(tx, ty - s * .2, s, 0, 7); ctx.fill();
        ctx.fillStyle = '#3d6a2c'; ctx.beginPath(); ctx.arc(tx - s * .3, ty - s * .5, s * .55, 0, 7); ctx.fill();
      }
      break;
    case 'hill': {
      const g = ctx.createLinearGradient(X, Y, X, Y + T); g.addColorStop(0, 'rgba(255,240,180,.22)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
      ctx.fillStyle = g; ctx.fillRect(X, Y, T, T);
      ctx.strokeStyle = 'rgba(60,60,20,.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(X + T / 2, Y + T * .95, T * .45, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(X + T / 2, Y + T * .95, T * .25, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      break;
    }
    case 'mud':
      ctx.fillStyle = 'rgba(70,90,90,.5)'; ctx.beginPath(); ctx.ellipse(X + T * (.3 + r(1) * .4), Y + T * (.4 + r(2) * .3), T * .18, T * .08, 0, 0, 7); ctx.fill();
      break;
    case 'water':
      ctx.strokeStyle = 'rgba(200,230,255,.35)'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 2; i++) { const wy = Y + T * (.35 + i * .3); ctx.beginPath(); ctx.moveTo(X + T * .2, wy); ctx.quadraticCurveTo(X + T * .35, wy - 3, X + T * .5, wy); ctx.quadraticCurveTo(X + T * .65, wy + 3, X + T * .8, wy); ctx.stroke(); }
      break;
    case 'wall':
      ctx.fillStyle = '#9b9385'; ctx.fillRect(X + 2, Y + 2, T - 4, T - 4);
      ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X, Y + i * T / 4); ctx.lineTo(X + T, Y + i * T / 4); ctx.stroke(); }
      break;
    case 'rampart':
      ctx.fillStyle = '#9b9385'; ctx.fillRect(X + 1, Y + 1, T - 2, T - 2); ctx.fillStyle = '#7d766a'; ctx.fillRect(X + 1, Y + 1, T * .25, T * .3); ctx.fillRect(X + 1, Y + T * .6, T * .25, T * .3);
      if (tile.ladder) { ctx.strokeStyle = '#6d4c2c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X - T * .2, Y + T * .3); ctx.lineTo(X + T * .3, Y + T * .3); ctx.moveTo(X - T * .2, Y + T * .7); ctx.lineTo(X + T * .3, Y + T * .7); ctx.stroke(); }
      break;
    case 'cover':
      ctx.fillStyle = '#7a5530'; ctx.fillRect(X + T * .15, Y + T * .3, T * .7, T * .45); ctx.fillStyle = '#4a3420'; ctx.fillRect(X + T * .15, Y + T * .48, T * .7, 3);
      break;
    case 'deck': case 'mast':
      ctx.strokeStyle = 'rgba(40,25,10,.45)'; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(X, Y + i * T / 4); ctx.lineTo(X + T, Y + i * T / 4); ctx.stroke(); }
      if (tile.t === 'mast') { ctx.fillStyle = '#4a3220'; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * .16, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(232,226,214,.85)'; ctx.fillRect(X + T * .44, Y + T * .05, T * .12, T * .9); }
      break;
    case 'plank':
      ctx.fillStyle = '#3b6077'; ctx.fillRect(X, Y, T, T); ctx.fillStyle = '#8a6a42'; ctx.fillRect(X, Y + T * .25, T, T * .5); ctx.strokeStyle = 'rgba(40,25,10,.5)'; ctx.strokeRect(X + .5, Y + T * .25, T - 1, T * .5);
      break;
    case 'ford':
      ctx.fillStyle = 'rgba(140,120,90,.55)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(X + T * (.2 + r(i) * .6), Y + T * (.2 + r(i + 7) * .6), T * .09, T * .06, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = 'rgba(200,230,255,.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X + T * .1, Y + T * .5); ctx.quadraticCurveTo(X + T * .5, Y + T * .4, X + T * .9, Y + T * .5); ctx.stroke();
      break;
    case 'bridge':
      ctx.fillStyle = '#3b6077'; ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = '#8a6a42'; ctx.fillRect(X, Y + T * .12, T, T * .76);
      ctx.strokeStyle = 'rgba(40,25,10,.5)'; ctx.lineWidth = 1; for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(X + i * T / 5, Y + T * .12); ctx.lineTo(X + i * T / 5, Y + T * .88); ctx.stroke(); }
      ctx.fillStyle = '#5a3d22'; ctx.fillRect(X, Y + T * .1, T, 3); ctx.fillRect(X, Y + T * .86, T, 3);
      break;
    case 'house':
      ctx.fillStyle = '#b8a07a'; ctx.fillRect(X + T * .12, Y + T * .18, T * .76, T * .66);
      ctx.fillStyle = '#9a3b2a'; ctx.beginPath(); ctx.moveTo(X + T * .06, Y + T * .5); ctx.lineTo(X + T * .5, Y + T * .1); ctx.lineTo(X + T * .94, Y + T * .5); ctx.lineTo(X + T * .5, Y + T * .9); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(X + T * .06, Y + T * .5); ctx.lineTo(X + T * .94, Y + T * .5); ctx.stroke();
      break;
    case 'snow':
      ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(X + r(i) * T, Y + r(i + 5) * T, 2, 0, 7); ctx.fill(); }
      break;
    case 'gatec':
      ctx.fillStyle = '#5a3d22'; ctx.fillRect(X + T * .1, Y + 2, T * .8, T - 4); ctx.fillStyle = '#3a3f45'; ctx.fillRect(X + T * .1, Y + T * .3, T * .8, 3); ctx.fillRect(X + T * .1, Y + T * .65, T * .8, 3);
      break;
    case 'gate':
      ctx.fillStyle = '#4a3420'; ctx.fillRect(X + T * .15, Y, T * .7, T);
      break;
    case 'rock':
      ctx.fillStyle = '#6e6a63'; ctx.beginPath(); ctx.moveTo(X + T * .18, Y + T * .78); ctx.lineTo(X + T * .3, Y + T * .35); ctx.lineTo(X + T * .58, Y + T * .22); ctx.lineTo(X + T * .82, Y + T * .48); ctx.lineTo(X + T * .8, Y + T * .8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8d877d'; ctx.beginPath(); ctx.moveTo(X + T * .3, Y + T * .35); ctx.lineTo(X + T * .58, Y + T * .22); ctx.lineTo(X + T * .55, Y + T * .5); ctx.closePath(); ctx.fill();
      break;
  }
}
