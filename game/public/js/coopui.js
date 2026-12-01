// Co-op UI: party panel (roles, loot rule, revive pool), aura strip, downed + revive channel, need/greed roll
// popups, and the Cinder Vault raid HUD + mechanic visuals (soak circles, plates, brands).
import * as THREE from 'three';
import { G } from './state.js';
import { ROLES, LOOT_RULES, REVIVE_TIME, REVIVE_R } from '../shared/raid.js';
import { RARITIES, affixLines } from '../shared/items.js';
import { CLASSES } from '../shared/classes.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderPartyPanel() {
  const body = $('partyBody'); if (!body) return;
  const me = { id: G.myId, name: G.prof?.name, cls: G.prof?.cls, level: G.prof?.char?.level }, all = [me, ...G.party.values()];
  const leader = G.partyLeader === G.myId, rule = G.lootRule || 'personal', myRole = G.roles?.[G.myId];
  body.innerHTML = `
    <div class="soc-sec">Members (${all.length}/8)</div>
    ${all.map((m) => { const R = ROLES[G.roles?.[m.id]]; return `<div class="soc-row"><span>${G.partyLeader === m.id ? '♛ ' : ''}<b>${esc(m.name)}</b> <span class="muted small">Lv${m.level} ${esc(CLASSES[m.cls]?.name || '')}</span></span><span class="sp"></span>${R ? `<span class="small" style="color:${R.color}">${R.icon} ${R.name}</span>` : ''}</div>`; }).join('')}
    <div class="soc-sec">Your role</div>
    <div class="roles">${Object.entries(ROLES).map(([k, R]) => `<button class="role-btn ${myRole === k ? 'on' : ''}" data-role="${k}" style="--rc:${R.color}" title="${esc(R.desc)}"><b>${R.icon} ${R.name}</b><span>${R.aura}: ${esc(R.desc)}</span></button>`).join('')}</div>
    <div class="muted small">Each different role in range strengthens every aura: two roles ×1.25, all three ×1.5.</div>
    <div class="soc-sec">Loot rule ${leader ? '' : '<span class="muted small">(the leader decides)</span>'}</div>
    ${Object.entries(LOOT_RULES).map(([k, L]) => `<label class="lr ${rule === k ? 'on' : ''}" title="${esc(L.desc)}"><input type="radio" name="lootRule" value="${k}" ${rule === k ? 'checked' : ''} ${leader ? '' : 'disabled'}> <b>${L.name}</b> <span class="muted small">${esc(L.desc)}</span></label>`).join('')}
    <div class="soc-sec">Revives</div>
    <div class="small">Party revive pool: <b>${G.revivePool?.left ?? '—'}/${G.revivePool?.max ?? '—'}</b>. Stand beside a downed ally and press E to channel a ${REVIVE_TIME} s revive. The pool refills when a boss falls.</div>`;
  body.querySelectorAll('[data-role]').forEach((b) => (b.onclick = () => G.net.send({ t: 'role', role: b.dataset.role })));
  body.querySelectorAll('input[name=lootRule]').forEach((r) => (r.onchange = () => G.net.send({ t: 'lootRule', rule: r.value })));
}
const panelOpen = () => !$('partyP').classList.contains('hidden');

function auraStrip() {
  const A = G.aura;
  $('auraBar').innerHTML = A && A.roles?.length && G.party.size ? `${A.roles.map((k) => `<span class="aura-ic" style="--rc:${ROLES[k].color}" title="${ROLES[k].aura}: ${ROLES[k].desc}">${ROLES[k].icon}</span>`).join('')}${A.syn > 1 ? `<span class="aura-syn" title="Synergy: ${A.syn} roles in range">×${(1 + 0.25 * (A.syn - 1)).toFixed(2)}</span>` : ''}` : '';
}

function lootPopup(m) {
  const it = m.item, R = RARITIES[it.rarity], tip = [it.slot === 'weapon' ? `${it.dmg} damage` : `${it.armor} armour · +${it.hp} health`, ...affixLines(it)].join('\n');
  const el = document.createElement('div'); el.className = 'roll'; el.style.setProperty('--rc', R.color);
  el.innerHTML = `<div class="roll-name" title="${esc(tip)}">${esc(it.name)}</div><div class="muted small">${R.name} ${esc(it.slot)} · ${esc(tip.split('\n')[0])}</div>
    <div class="roll-btns"><button class="btn small" data-v="need" ${m.need ? '' : 'disabled'} title="${m.need ? 'You can use this — Need beats Greed' : 'Your class cannot use this item'}">Need</button><button class="btn small" data-v="greed" title="Want it anyway (salvage, trade, a different hero)">Greed</button><button class="btn small" data-v="pass" title="Let the party have it">Pass</button></div>
    <div class="roll-timer"><i style="animation-duration:${m.dur}s"></i></div>`;
  el.querySelectorAll('button').forEach((b) => (b.onclick = () => { G.net.send({ t: 'lootVote', id: m.id, v: b.dataset.v }); el.classList.add('voted'); el.querySelector('.roll-btns').innerHTML = `<span class="small">You chose <b>${b.dataset.v}</b></span>`; }));
  $('lootRolls').appendChild(el);
  el.dataset.id = m.id;
  setTimeout(() => el.remove(), m.dur * 1000 + 400);
}

// ---- raid visuals: soak circles, plates and brand rings live in the active zone scene ----
const raidFx = new Map();
function ring(x, z, r, color, fill = 0.18) {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(new THREE.RingGeometry(r - 0.18, r, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.18, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: fill, depthWrite: false, side: THREE.DoubleSide }));
  edge.rotation.x = disc.rotation.x = -Math.PI / 2; g.add(edge, disc);
  g.position.set(x, (G.zone?.groundHeight?.(x, z) || 0) + 0.08, z); g.userData = { edge, disc };
  G.zone?.scene.add(g);
  return g;
}
const dropFx = (k) => { const g = raidFx.get(k); if (g) { g.parent?.remove(g); raidFx.delete(k); } };

export function setupCoop({ net, ui, sfx, fx, getPlayer, travel }) {
  net.on('party', (m) => { G.partyLeader = m.leader; G.lootRule = m.lootRule; G.roles = m.roles; if (panelOpen()) renderPartyPanel(); });
  net.on('roles', (m) => { G.roles = m.roles; if (panelOpen()) renderPartyPanel(); });
  net.on('aura', (m) => { const had = G.aura?.syn || 0; G.aura = m; const p = getPlayer(); if (p && G.prof) p.setProfile(G.prof); auraStrip(); if (m.syn === 3 && had < 3) ui.toast('Full synergy! Tank, damage and support auras ×1.5', '#7affb0'); });
  net.on('lootRule', (m) => { G.lootRule = m.rule; ui.toast(`Loot rule: ${LOOT_RULES[m.rule].name}`, '#ffd34d', LOOT_RULES[m.rule].desc); if (panelOpen()) renderPartyPanel(); });
  net.on('revivePool', (m) => { G.revivePool = { left: m.left, max: m.max }; if (panelOpen()) renderPartyPanel(); });
  net.on('lootRoll', (m) => { lootPopup(m); sfx.coin?.(); });
  net.on('lootWon', (m) => { document.querySelector(`.roll[data-id="${m.id}"]`)?.remove(); ui.toast(m.to ? `${m.to} won ${m.item.name} (${m.how} ${m.roll})` : `Everyone passed on ${m.item.name}`, RARITIES[m.item.rarity].color, m.rolls.map((r) => `${r.name}: ${r.v} ${r.n}`).join(' · ')); });
  net.on('lootAssigned', (m) => ui.toast(`${m.item.name} → ${m.to}`, RARITIES[m.item.rarity].color, 'Round robin'));
  // revives
  net.on('reviveChannel', (m) => { if (m.by === G.myId) G.reviving = { id: m.id, t0: performance.now(), dur: m.dur }; const who = m.id === G.myId ? 'you' : (G.party.get(m.id)?.name || 'an ally'); if (m.by !== G.myId) ui.toast(`${G.party.get(m.by)?.name || 'An ally'} is reviving ${who}…`, '#7affb0'); });
  net.on('reviveStop', (m) => { if (m.by === G.myId) { G.reviving = null; if (m.why) ui.toast(m.why === 'pool' ? 'The party is out of revives.' : 'Revive interrupted.', '#ff9a7a'); } });
  net.on('reviveDone', (m) => { if (m.by === G.myId) G.reviving = null; ui.toast(`${m.byName} revived ${m.name}!`, '#7affb0'); const v = G.remotes.get(m.id); if (v) fx.emit({ pos: v.pos.clone().setY(v.pos.y + 1), count: 50, speed: 3, color: '#ffffff', color2: '#7affb0', size: 0.3, life: 1 }); });
  net.on('revived', (m) => { const p = getPlayer(); if (!p) return; p.dead = false; p.downed = false; p.deadAnim = 0; p.hp = p.stats.maxHp * m.hp; p.invuln = 2; ui.showDeath(false); ui.bigBanner('REVIVED', `${m.by} pulled you back up`, 2500); fx.emit({ pos: p.pos.clone().setY(p.pos.y + 1), count: 60, speed: 3, color: '#ffffff', color2: '#7affb0', size: 0.3, life: 1.2, up: 1 }); sfx.victory?.(); });
  $('deathRelease').onclick = () => G.actions.respawn();
  // raid
  net.on('raidStage', (m) => { G.raidStage = m.stage; G.zone?.setStage?.(m.stage); if (m.stage < 3) ui.bigBanner(['', 'THE GATE OPENS', 'THE FURNACE COOLS'][m.stage], ['', 'Onward to the Twin Furnace', 'The Cinder Matron awaits'][m.stage], 3500); sfx.victory?.(); });
  net.on('raidCleared', (m) => { ui.bigBanner('THE CINDER VAULT FALLS', 'Raid complete — the party is legend', 5000); sfx.victory?.(); G.zone?.setStage?.(3); });
  net.on('soak', (m) => { for (const s of m.list) { const g = ring(s.x, s.z, s.r, '#ffb030', 0.25); g.userData.need = s.need; g.userData.t = s.t; g.userData.t0 = performance.now(); raidFx.set('soak' + s.id, g); } ui.toast(`Soak the circles! ${m.list[0].need} hero${m.list[0].need > 1 ? 'es' : ''} in each`, '#ffb030', 'Unsoaked circles scorch the whole raid'); sfx.horn?.(); });
  net.on('soakDone', (m) => { const g = raidFx.get('soak' + m.id); if (g) fx.emit({ pos: g.position.clone().setY(g.position.y + 0.5), count: 60, speed: 6, color: m.ok ? '#ffe0a0' : '#ff3a10', color2: '#ff2000', size: 0.5, life: 0.7 }); dropFx('soak' + m.id); if (!m.ok) { ui.toast('A circle went unsoaked — the raid burns!', '#ff5a3a'); G.shake = Math.max(G.shake || 0, 0.6); } });
  net.on('plates', (m) => { m.list.forEach((p, i) => { dropFx('plate' + i); raidFx.set('plate' + i, ring(p.x, p.z, 2.6, '#5ab0ff', 0.3)); }); ui.toast(m.need > 1 ? 'Hold both plates at once to vent the furnace!' : 'Hold the plate to vent the furnace!', '#5ab0ff'); });
  net.on('plateState', (m) => m.on.forEach((on, i) => { const g = raidFx.get('plate' + i); if (g) { g.userData.disc.material.color.set(on ? '#7affb0' : '#5ab0ff'); g.userData.disc.material.opacity = on ? 0.55 : 0.3; } }));
  net.on('shieldDown', () => { dropFx('plate0'); dropFx('plate1'); ui.bigBanner('SHIELD DOWN', 'Burn the furnace — 10 seconds!', 2200); sfx.slam?.(); });
  net.on('shieldUp', () => ui.toast('The furnace shield reforms', '#ff9a7a'));
  net.on('brand', (m) => { for (const id of m.ids) { const g = ring(0, 0, m.r, '#ff3a6a', 0.12); g.userData.follow = id; raidFx.set('brand' + id, g); } if (m.ids.includes(G.myId)) ui.bigBanner('YOU ARE BRANDED', 'Spread out — the blast hits everyone near you', 2500); else ui.toast('Brands! Keep away from branded allies', '#ff3a6a'); });
  net.on('brandBoom', (m) => { dropFx('brand' + m.id); fx.emit({ pos: new THREE.Vector3(m.x, (G.zone?.groundHeight?.(m.x, m.z) || 0) + 1, m.z), count: 90, speed: 8, color: '#ffb0c0', color2: '#ff2a4a', size: 0.5, life: 0.8 }); });
  net.on('enterZone', () => { for (const k of [...raidFx.keys()]) dropFx(k); G.reviving = null; });
}

/** per-frame: channel bar, revive cancel on movement, raid HUD + following brand rings */
export function coopFrame(dt, player) {
  const cb = $('channelBar'), R = G.reviving;
  if (R && player) {
    const k = Math.min(1, (performance.now() - R.t0) / (R.dur * 1000));
    cb.classList.remove('hidden'); cb.querySelector('.cb-label').textContent = `Reviving ${G.party.get(R.id)?.name || ''}…`; cb.querySelector('i').style.width = `${k * 100}%`;
    if (Math.hypot(player.vel.x, player.vel.z) > 1.5) { G.net.send({ t: 'reviveCancel' }); G.reviving = null; }
  } else cb.classList.add('hidden');
  for (const g of raidFx.values()) {
    if (g.userData.follow !== undefined) { const v = g.userData.follow === G.myId ? player : G.remotes.get(g.userData.follow); if (v) g.position.set(v.pos.x, (G.zone?.groundHeight?.(v.pos.x, v.pos.z) || 0) + 0.1, v.pos.z); g.userData.edge.material.opacity = 0.6 + Math.sin(performance.now() / 90) * 0.35; }
    if (g.userData.need) { const left = Math.max(0, g.userData.t - (performance.now() - g.userData.t0) / 1000); g.userData.disc.material.opacity = 0.2 + (1 - left / g.userData.t) * 0.45; }
  }
  const pb = $('party')?.firstElementChild?.getBoundingClientRect(); if (pb) { $('auraBar').style.top = `${Math.round(pb.top + 6)}px`; $('auraBar').style.left = `${Math.round(pb.right + 8)}px`; }
  const hud = $('raidHud');
  if (G.zone?.type === 'raid') { hud.classList.remove('hidden'); hud.innerHTML = `<b>The Cinder Vault</b> · ${['Ignis, the Gatekeeper', 'The Twin Furnace', 'The Cinder Matron', 'Cleared!'][G.raidStage || 0]} · <span class="muted">revives ${G.revivePool?.left ?? 0}/${G.revivePool?.max ?? 0}</span>`; }
  else hud.classList.add('hidden');
}
/** extra interactables: revive downed allies */
export function reviveTargets() {
  const out = [];
  for (const r of G.remotes.values()) if (r.p.dead) out.push({ x: r.pos.x, z: r.pos.z, r: REVIVE_R, label: () => (G.reviving ? null : `Revive ${r.p.name} (${REVIVE_TIME} s channel · ${G.revivePool?.left ?? 0} left)`), action: () => G.net.send({ t: 'reviveStart', id: r.id }) });
  return out;
}
