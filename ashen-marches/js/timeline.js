'use strict';
/* Phase 4: a replayable record of the campaign. Town ownership is snapshotted whenever it changes,
   and war news is kept, so the chronicle can be animated day by day on a map. */

function timelineDaily() {
  G.timeline = G.timeline || { snaps: [], events: [] };
  const own = G.towns.map(t => t.owner).join(',');
  const last = G.timeline.snaps[G.timeline.snaps.length - 1];
  if (!last || last.own !== own) G.timeline.snaps.push({ d: G.day, own });
}
function timelineNote(text) {
  if (!G || !G.timeline) return;
  G.timeline.events.push({ d: G.day, t: text });
  if (G.timeline.events.length > 400) G.timeline.events.shift();
}
function snapAt(day) {
  const s = G.timeline.snaps; let r = s[0];
  for (const x of s) if (x.d <= day) r = x; else break;
  return r ? r.own.split(',') : G.towns.map(t => t.owner);
}

const Timeline = {
  day: 1, playing: false, raf: 0,
  open() {
    timelineDaily();
    this.day = 1; this.playing = false;
    UI.open(c => {
      c.innerHTML = `<h2>Chronicle of wars</h2><p class="dim sm">Every banner change since day 1. Press play to watch the Marches shift.</p>
        <div class="tl-wrap"><canvas id="tlCv"></canvas></div>
        <div class="row" style="margin-top:8px"><button class="btn tiny" id="tlPlay">Play</button><input type="range" id="tlDay" min="1" max="${G.day}" value="1" style="flex:1"><b id="tlLbl">Day 1</b></div>
        <div id="tlEv" class="tl-ev"></div>
        <div class="row end"><button class="btn primary" id="tlClose">Close</button></div>`;
      const cv = e$('tlCv');
      this.cv = cv;
      e$('tlDay').oninput = ev => { this.day = +ev.target.value; this.playing = false; e$('tlPlay').textContent = 'Play'; this.draw(); };
      e$('tlPlay').onclick = () => { this.playing = !this.playing; if (this.day >= G.day) this.day = 1; e$('tlPlay').textContent = this.playing ? 'Pause' : 'Play'; this.loop(); };
      e$('tlClose').onclick = () => { this.playing = false; UI.back(); };
      requestAnimationFrame(() => this.draw());
    }, { cls: 'wide', onClose: () => { this.playing = false; } });
  },
  loop() {
    cancelAnimationFrame(this.raf);
    let last = performance.now();
    const f = now => {
      if (!this.playing || !e$('tlCv')) return;
      if (now - last > 120) { last = now; this.day = Math.min(G.day, this.day + 1); e$('tlDay').value = this.day; this.draw(); if (this.day >= G.day) { this.playing = false; e$('tlPlay').textContent = 'Play'; return; } }
      this.raf = requestAnimationFrame(f);
    };
    this.raf = requestAnimationFrame(f);
  },
  draw() {
    const cv = this.cv; if (!cv) return;
    const W = cv.clientWidth, H = Math.round(W * WORLD_H / WORLD_W), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr * W / WORLD_W, 0, 0, dpr * H / WORLD_H, 0, 0);
    ctx.fillStyle = '#2a3020'; ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.fillStyle = '#2b5268';
    for (let y = 0; y < WORLD_H; y += 10) for (let x = 900; x < WORLD_W; x += 10) if (isSea(x, y)) ctx.fillRect(x, y, 10, 10);
    ctx.fillStyle = 'rgba(140,130,115,.6)'; ctx.fillRect(RIDGE_X - 18, 0, 36, PASS_Y - 28); ctx.fillRect(RIDGE_X - 18, PASS_Y + 28, 36, WORLD_H - PASS_Y - 28);
    ctx.strokeStyle = 'rgba(180,154,106,.6)'; ctx.lineWidth = 4;
    for (const path of G.roadPaths || []) { ctx.beginPath(); path.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke(); }
    const own = snapAt(this.day);
    G.towns.forEach((t, i) => {
      const o = own[i] || t.owner;
      if (!own[i] && t.kind === 'keep') return;
      ctx.fillStyle = FACTIONS[o] ? FACTIONS[o].color : '#888';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.kind === 'city' || t.kind === 'fort' ? 24 : 17, 0, 7); ctx.fill();
      ctx.strokeStyle = '#120e0a'; ctx.lineWidth = 4; ctx.stroke();
      ctx.font = '700 30px Alegreya Sans, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(18,14,10,.9)'; ctx.strokeText(t.name, t.x, t.y + 52); ctx.fillStyle = '#f0e5cf'; ctx.fillText(t.name, t.x, t.y + 52);
    });
    e$('tlLbl').textContent = `Day ${this.day}`;
    const evs = G.timeline.events.filter(e => e.d <= this.day && e.d > this.day - 12).slice(-6).reverse();
    e$('tlEv').innerHTML = evs.map(e => `<div><span class="dim sm">D${e.d}</span> ${U.esc(e.t)}</div>`).join('') || '<div class="dim">Quiet days.</div>';
  },
};
