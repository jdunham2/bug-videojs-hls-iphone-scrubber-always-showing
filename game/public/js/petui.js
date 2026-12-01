// The Stables panel (pet collection + mount customisation), the racing leaderboard and the race HUD.
import { G } from './state.js';
import { PETS, DYES, DYE_COST, BARDING, DASH_COST, mountSpeed, fmtRace, RACE_LAPS, CHECKPOINTS } from '../shared/pets.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SRC = { boss: 'Rare drop from bosses', elite: 'Very rare drop from elites', fish: 'Rare catch while fishing' };
const SHAPE_ICON = { fox: '🦊', wisp: '✨', golem: '🪨', toad: '🐸', moth: '🦋', crab: '🦀' };

export function renderStable(ui) {
  ui.stableTab ||= 'pets';
  const pr = G.prof; if (!pr) return;
  $('stableTabs').innerHTML = [['pets', 'Battle pets'], ['mount', 'Your steed']].map(([k, n]) => `<button class="stab ${ui.stableTab === k ? 'on' : ''}" data-k="${k}">${n}</button>`).join('');
  $('stableTabs').querySelectorAll('button').forEach((b) => (b.onclick = () => { ui.stableTab = b.dataset.k; renderStable(ui); }));
  const body = $('stableBody'), owned = new Set(pr.pets || []), active = pr.char.pet;
  if (ui.stableTab === 'pets') {
    body.innerHTML = `<div class="muted small" style="padding:2px 0 8px">Your pet follows you, fetches loot within 9 m and grants a small bonus. ${owned.size}/${Object.keys(PETS).length} collected.</div>
      <div class="pet-grid">${Object.entries(PETS).map(([k, P]) => owned.has(k)
        ? `<div class="pet ${active === k ? 'on' : ''}" style="--pc:${P.glow}"><div class="pet-ic">${SHAPE_ICON[P.shape]}</div><b>${esc(P.name)}</b><div class="small">${esc(P.desc)}</div><button class="btn small" data-pet="${active === k ? '' : k}">${active === k ? 'Dismiss' : 'Summon'}</button></div>`
        : `<div class="pet unknown"><div class="pet-ic">?</div><b>Unknown</b><div class="small muted">${SRC[P.src]}</div></div>`).join('')}</div>`;
    body.querySelectorAll('[data-pet]').forEach((b) => (b.onclick = () => G.net.send({ t: 'petSet', k: b.dataset.pet || null })));
  } else {
    const M = pr.mount || { dye: null, barding: 0, dash: false }, next = BARDING[M.barding + 1];
    body.innerHTML = `<div class="muted small" style="padding:2px 0 8px">Mounted speed: ×${mountSpeed(M).toFixed(2)} · ${pr.gold}g</div>
      <div class="soc-sec">Dye (${DYE_COST}g)</div><div class="dyes">${Object.entries(DYES).map(([k, c]) => `<button class="dye ${M.dye === k ? 'on' : ''}" data-dye="${k}" title="${k}" style="background:${c}"></button>`).join('')}</div>
      <div class="soc-sec">Barding</div>
      <div class="soc-row"><span>Current: <b>${BARDING[M.barding].name}</b></span><span class="sp"></span>${next ? `<span class="small">${next.name} · +${Math.round(next.speed * 100)}% speed · ${next.cost}g</span><button class="btn small" data-bard="${M.barding + 1}">Buy</button>` : '<span class="small muted">Fully armoured</span>'}</div>
      <div class="soc-sec">Training</div>
      <div class="soc-row"><span><b>Charge</b> <span class="small muted">Dodge while mounted to dash 10 m (5 s cooldown)</span></span><span class="sp"></span>${M.dash ? '<span class="small" style="color:#7affb0">Learned</span>' : `<span class="small">${DASH_COST}g</span><button class="btn small" id="buyDash">Train</button>`}</div>`;
    body.querySelectorAll('[data-dye]').forEach((b) => (b.onclick = () => G.net.send({ t: 'stableBuy', kind: 'dye', dye: b.dataset.dye })));
    body.querySelectorAll('[data-bard]').forEach((b) => (b.onclick = () => G.net.send({ t: 'stableBuy', kind: 'barding', tier: +b.dataset.bard })));
    const d = $('buyDash'); if (d) d.onclick = () => G.net.send({ t: 'stableBuy', kind: 'dash' });
  }
}

export function renderRaceBoard(board) {
  const me = G.prof?.name;
  $('raceBoardBody').innerHTML = board.length ? `<table class="lbt"><tr><th>#</th><th>Rider</th><th>Class</th><th>Time</th></tr>${board.map((r, i) => `<tr class="${r.name === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.cls)}</td><td>${fmtRace(r.ms)}</td></tr>`).join('')}</table>` : '<div class="muted">No times yet. Be the first to set one!</div>';
}

/** per-frame race HUD: countdown, clock, lap and next gate */
export function raceHud() {
  const el = $('raceHud'), R = G.race;
  if (!R || G.zone?.type !== 'race') { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const now = performance.now(), ms = Math.max(0, now - R.t0);
  el.innerHTML = now < R.t0 ? `<div class="race-count">${Math.ceil((R.t0 - now) / 1000)}</div>` : `<div class="race-time">${fmtRace(ms)}</div><div class="race-sub">Lap ${Math.min(RACE_LAPS, R.lap + 1)}/${RACE_LAPS} · Gate ${R.next === 0 ? 'FINISH' : R.next}/${CHECKPOINTS.length}</div>`;
}
