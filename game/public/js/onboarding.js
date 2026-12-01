// First-time player tutorial (a step card that advances as you actually do each thing) and the achievements panel.
import { G } from './state.js';
import { ACHIEVEMENTS, ACH_REWARD } from '../shared/achievements.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kbd = (k) => `<kbd>${k}</kbd>`;

const STEPS = [
  { text: `Move with ${kbd('W')}${kbd('A')}${kbd('S')}${kbd('D')}`, sub: 'Click the game first so it can capture your mouse.', done: (s) => s.moved > 6 },
  { text: `Swing your weapon with ${kbd('Left click')}`, sub: 'Hold it to keep attacking; every third hit is a heavy finisher.', done: (s, p) => p.atk.t >= 0 || s.attacked },
  { text: `Dodge roll with ${kbd('Shift')}`, sub: 'Rolling at the last moment avoids damage entirely: a perfect dodge.', done: (s, p) => !!p.roll || s.rolled },
  { text: `Use your first skill with ${kbd('1')}`, sub: 'Skills cost your class resource; it refills as you fight.', done: (s, p) => p.castT > 0 || s.cast || (p.kit?.cds?.[0] || 0) > 0 },
  { text: `Open your inventory with ${kbd('I')}`, sub: 'Equip better gear as it drops. Press I again to close.', done: () => !$('inventory').classList.contains('hidden') },
  { text: `Talk to Captain Bryn: walk up and press ${kbd('E')}`, sub: 'Follow the gold marker on your minimap. He has your first quest.', done: () => (G.prof?.char?.quest?.i || 0) > 0 },
];

export class Tutorial {
  constructor() { this.i = 0; this.active = false; this.s = { moved: 0 }; this.last = null; }
  maybeStart() {
    const pr = G.prof; if (!pr || this.started) return;
    this.started = true;
    let skipped = false; try { skipped = localStorage.getItem('emberfall_tutorial') === 'done'; } catch (e) { /* storage blocked */ }
    if (pr.tutorialDone || skipped || (pr.char?.level || 1) > 3 || (pr.char?.quest?.i || 0) > 0) return;
    this.active = true; this.i = 0; this.render();
  }
  render() {
    let el = $('tutorial'); if (!el) { el = document.createElement('div'); el.id = 'tutorial'; document.body.appendChild(el); }
    if (!this.active) { el.classList.add('hidden'); return; }
    const S = STEPS[this.i];
    el.classList.remove('hidden');
    el.innerHTML = `<div class="tut-step">Step ${this.i + 1} of ${STEPS.length}</div><div class="tut-text">${S.text}</div><div class="tut-sub">${esc(S.sub)}</div>
      <div class="tut-dots">${STEPS.map((_, k) => `<i class="${k < this.i ? 'done' : k === this.i ? 'on' : ''}"></i>`).join('')}</div><button class="tut-skip" id="tutSkip">Skip tutorial</button>`;
    $('tutSkip').onclick = () => this.finish(true);
  }
  update(dt, player) {
    if (!this.active || !player) return;
    if (this.last) this.s.moved += Math.hypot(player.pos.x - this.last.x, player.pos.z - this.last.z);
    this.last = { x: player.pos.x, z: player.pos.z };
    if (player.atk?.t >= 0) this.s.attacked = true; if (player.roll) this.s.rolled = true; if (player.castT > 0) this.s.cast = true;
    if (STEPS[this.i].done(this.s, player)) {
      this.i++; this.s = { moved: 0 }; this.last = null; G.audio?.pickup?.() || G.audio?.coin?.();
      if (this.i >= STEPS.length) return this.finish(false);
      this.render();
    }
  }
  finish(skipped) {
    this.active = false; this.render();
    try { localStorage.setItem('emberfall_tutorial', 'done'); } catch (e) { /* storage blocked */ }
    if (!skipped) { G.net.send({ t: 'tutorialDone' }); G.ui.bigBanner('READY FOR BATTLE', 'Tutorial complete. Emberhold is counting on you', 3500); }
  }
}

export function renderAchievements() {
  const body = $('achBody'); if (!body || !G.prof) return;
  const pr = G.prof, done = pr.achievements || {}, cats = {};
  for (const [id, a] of Object.entries(ACHIEVEMENTS)) (cats[a.cat] ||= []).push([id, a]);
  const total = Object.keys(ACHIEVEMENTS).length, got = Object.keys(done).length;
  body.innerHTML = `<div class="ach-head"><b>${got}</b> / ${total} unlocked <span class="muted small">· each pays ${ACH_REWARD.gold}g + ${ACH_REWARD.marks} Season Marks</span><div class="ach-total"><i style="width:${(got / total) * 100}%"></i></div></div>
    ${Object.entries(cats).map(([cat, list]) => `<div class="soc-sec">${cat}</div><div class="ach-grid">${list.map(([id, a]) => {
      const [cur, need] = a.prog(pr, pr.char), ok = !!done[id], f = Math.min(1, cur / need);
      return `<div class="ach ${ok ? 'ok' : ''}" title="${esc(a.desc)}"><div class="ach-ic">${a.icon}</div><div class="ach-tx"><b>${esc(a.name)}</b><span>${esc(a.desc)}</span>${ok ? `<span class="ach-date">${new Date(done[id]).toLocaleDateString()}</span>` : need > 1 ? `<div class="ach-bar"><i style="width:${f * 100}%"></i><em>${Math.min(cur, need).toLocaleString()} / ${need.toLocaleString()}</em></div>` : ''}</div></div>`;
    }).join('')}</div>`).join('')}`;
}
