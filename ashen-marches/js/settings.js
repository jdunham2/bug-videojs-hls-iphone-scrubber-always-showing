'use strict';
/* Phase 5: settings (battle speed, text size, colour-blind palette, key bindings)
   and an in-game encyclopedia of troops, traits, perks, gear and factions. */

const KEY_ACTIONS = {
  pause: { name: 'Travel / pause (map)', def: ' ' },
  endTurn: { name: 'End turn / begin battle', def: 'Enter' },
  wait: { name: 'Wait (battle)', def: 'w' },
  rotL: { name: 'Rotate camera left', def: 'q' },
  rotR: { name: 'Rotate camera right', def: 'e' },
  auto: { name: 'Toggle Auto (battle)', def: 'a' },
  act: { name: 'Act on the cursor / travel to the selected town', def: 'c' },
  describe: { name: 'Describe the scene (screen readers)', def: 'h' },
  prevTown: { name: 'Select previous town (map)', def: '[' },
  nextTown: { name: 'Select next town (map)', def: ']' },
  torch: { name: 'Torch (battle)', def: 't' },
  undo: { name: 'Undo move (battle)', def: 'u' },
};
const CB_PALETTE = { valcrest: '#0072B2', guild: '#E69F00', blackmaw: '#D55E00', redtide: '#CC79A7', paleflame: '#F0E442', player: '#009E73', bandits: '#9a9a9a', thehorde: '#5a3a2a', northmen: '#117733', blight: '#56B4E9' };

const Settings = {
  apply() {
    Prefs.keys = Object.assign({}, ...Object.keys(KEY_ACTIONS).map(k => ({ [k]: KEY_ACTIONS[k].def })), Prefs.keys || {});
    Prefs.battleSpeed = Prefs.battleSpeed || 'normal';
    Prefs.textSize = Prefs.textSize || 1;
    document.documentElement.style.setProperty('--ui-zoom', Prefs.textSize);
    document.body.classList.toggle('zoomed', Prefs.textSize !== 1);
    if (Prefs.colorblind) for (const f in CB_PALETTE) if (FACTIONS[f]) FACTIONS[f].color = CB_PALETTE[f];
    if (typeof Battle !== 'undefined') Battle.fast = Prefs.battleSpeed !== 'normal';
  },
  key(action) { return (Prefs.keys && Prefs.keys[action]) || KEY_ACTIONS[action].def; },
  is(e, action) { const k = this.key(action); return e.key === k || e.key.toLowerCase() === String(k).toLowerCase(); },
  save() { try { localStorage.setItem('ashen-prefs-ext', JSON.stringify({ keys: Prefs.keys, battleSpeed: Prefs.battleSpeed, textSize: Prefs.textSize, colorblind: Prefs.colorblind, tips: Prefs.tips, digest: Prefs.digest, fps: Prefs.fps, cine: Prefs.cine })); } catch (e) { /* ignore */ } },
  load() { try { Object.assign(Prefs, JSON.parse(localStorage.getItem('ashen-prefs-ext') || '{}')); } catch (e) { /* ignore */ } this.apply(); },

  open() {
    UI.open(c => this.render(c), { cls: 'small' });
  },
  render(c) {
    const keyName = k => k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k;
    c.innerHTML = `<h2>Settings</h2>
      <div class="pbox"><b>Battle speed</b><div class="acts" style="margin-top:6px">${['normal', 'fast', 'instant'].map(v => `<button class="btn tiny${Prefs.battleSpeed === v ? ' on' : ''}" data-bs="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>
      <div class="pbox"><b>Text size</b><div class="acts" style="margin-top:6px">${[[0.9, 'Small'], [1, 'Normal'], [1.15, 'Large'], [1.3, 'Largest']].map(([v, l]) => `<button class="btn tiny${Prefs.textSize === v ? ' on' : ''}" data-ts="${v}">${l}</button>`).join('')}</div></div>
      <div class="pbox"><b>Faction colours</b><p class="dim sm">A palette that stays distinct for most kinds of colour blindness. The view reloads to repaint banners.</p><button class="btn tiny${Prefs.colorblind ? ' on' : ''}" id="stCb">${Prefs.colorblind ? 'Colour-blind palette on' : 'Use colour-blind palette'}</button></div>
      <div class="pbox"><b>Help</b><p class="dim sm">Tips explain the newer systems (ships, council, camp, battle tools) the first time you meet them. The digest sums up what changed after three or more days of travel.</p><div class="acts"><button class="btn tiny${Prefs.tips !== false ? ' on' : ''}" id="stTips">Tips ${Prefs.tips !== false ? 'on' : 'off'}</button><button class="btn tiny ghost" id="stTipsReset">Show all tips again</button><button class="btn tiny${Prefs.digest !== false ? ' on' : ''}" id="stDigest">Digest ${Prefs.digest !== false ? 'on' : 'off'}</button><button class="btn tiny${Prefs.fps ? ' on' : ''}" id="stFps">Frame time ${Prefs.fps ? 'on' : 'off'}</button><button class="btn tiny${Prefs.cine !== false ? ' on' : ''}" id="stCine">Cinematic moments: ${Prefs.cine === false ? 'off' : Prefs.cine === 'text' ? 'captions only' : 'camera and captions'}</button></div></div>
      ${typeof modsBox === 'function' ? modsBox() : ''}
      <div class="pbox"><b>Keys</b><div class="keys">${Object.keys(KEY_ACTIONS).map(k => `<div class="row sb"><span>${KEY_ACTIONS[k].name}</span><button class="btn tiny" data-key="${k}">${keyName(this.key(k))}</button></div>`).join('')}</div><button class="btn tiny ghost" id="stKeysReset">Reset keys</button></div>
      <div class="row end"><button class="btn primary" id="stOk">Done</button></div>`;
    c.querySelectorAll('[data-bs]').forEach(b => b.onclick = () => { Prefs.battleSpeed = b.dataset.bs; this.save(); this.apply(); this.render(c); });
    c.querySelectorAll('[data-ts]').forEach(b => b.onclick = () => { Prefs.textSize = +b.dataset.ts; this.save(); this.apply(); this.render(c); });
    c.querySelector('#stCb').onclick = () => { Prefs.colorblind = !Prefs.colorblind; this.save(); if (G) Game.save(); setTimeout(() => location.reload(), 200); };
    c.querySelector('#stTips').onclick = () => { Prefs.tips = Prefs.tips === false; this.save(); this.render(c); };
    c.querySelector('#stTipsReset').onclick = () => { Tips.reset(); Prefs.tips = true; this.save(); this.render(c); };
    c.querySelector('#stFps').onclick = () => { FrameHud.set(!Prefs.fps); this.save(); this.render(c); };
    c.querySelector('#stDigest').onclick = () => { Prefs.digest = Prefs.digest === false; this.save(); this.render(c); };
    c.querySelector('#stCine').onclick = () => { Prefs.cine = Prefs.cine === false ? true : Prefs.cine === 'text' ? false : 'text'; this.save(); this.render(c); };
    c.querySelector('#stKeysReset').onclick = () => { Prefs.keys = {}; this.save(); this.apply(); this.render(c); };
    c.querySelectorAll('[data-key]').forEach(b => b.onclick = () => {
      b.textContent = 'Press a key…';
      const h = e => { e.preventDefault(); e.stopPropagation(); window.removeEventListener('keydown', h, true); if (e.key !== 'Escape') { Prefs.keys[b.dataset.key] = e.key.length === 1 ? e.key.toLowerCase() : e.key; this.save(); } this.render(c); };
      window.addEventListener('keydown', h, true);
    });
    c.querySelector('#stOk').onclick = () => UI.back();
  },
};
/* Battle speed hooks: 'instant' also shortens every pause between actions. */
const speedScale = () => Prefs.battleSpeed === 'instant' ? 0.15 : Prefs.battleSpeed === 'fast' ? 0.45 : 1;

const Encyclopedia = {
  tab: 'troops', q: '',
  open() { UI.open(c => this.render(c), { cls: 'wide' }); },
  render(c) {
    const tabs = [['troops', 'Troops'], ['traits', 'Traits'], ['perks', 'Perks'], ['gear', 'Gear'], ['factions', 'Factions'], ['terrain', 'Battlefield']];
    c.innerHTML = `<h2>Encyclopedia</h2><div class="row wrap"><div class="ttabs" style="margin:6px 0">${tabs.map(([k, l]) => `<button data-et="${k}" class="${this.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <input id="encQ" class="encq" placeholder="Search" value="${U.esc(this.q)}" autocomplete="off"></div><div class="enc">${this.body()}</div><div class="row end"><button class="btn primary" id="encOk">Close</button></div>`;
    c.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { this.tab = b.dataset.et; this.render(c); });
    const qi = c.querySelector('#encQ');
    qi.oninput = () => { this.q = qi.value; c.querySelector('.enc').innerHTML = this.body(); };
    c.querySelector('#encOk').onclick = () => UI.back();
  },
  match(...txt) { const q = this.q.trim().toLowerCase(); return !q || txt.join(' ').toLowerCase().includes(q); },
  body() {
    const rng = v => Array.isArray(v) ? `${v[0]}–${v[1]}` : v;
    const row = (title, sub, body) => `<div class="enc-row"><b>${U.esc(title)}</b>${sub ? ` <span class="dim sm">${U.esc(sub)}</span>` : ''}<div class="sm">${body}</div></div>`;
    if (this.tab === 'troops') {
      const owner = k => Object.keys(FACTIONS).filter(f => (FACTIONS[f].troops || []).some(t => t[0] === k)).map(f => FACTIONS[f].short).join(', ');
      return Object.keys(TROOPS).filter(k => this.match(TROOPS[k].name, owner(k))).map(k => { const T = TROOPS[k]; return row(T.name, owner(k) || 'special', `HP ${rng(T.hp)} · melee ${rng(T.melee)} · ranged ${rng(T.ranged)} · defence ${rng(T.def)} · resolve ${T.resolve}${T.mounted ? ' · mounted' : ''}${T.move ? ' · move ' + T.move : ''}<br><span class="dim">Weapons: ${[...new Set(T.weapon)].map(w => ITEMS[w].name).join(', ')} · armour: ${[...new Set(T.armor)].map(a => ITEMS[a].name).join(', ')}</span>`); }).join('');
    }
    if (this.tab === 'traits') return Object.keys(TRAITS).filter(k => this.match(TRAITS[k].name, TRAITS[k].desc)).map(k => row(TRAITS[k].name, '', U.esc(TRAITS[k].desc))).join('');
    if (this.tab === 'perks') return Object.keys(PERKS).filter(k => this.match(PERKS[k].name, PERKS[k].desc, PERK_BRANCHES[PERKS[k].br])).map(k => row(PERKS[k].name, `${PERK_BRANCHES[PERKS[k].br]} · tier ${PERKS[k].tier} · level ${PERK_TIER_LEVEL[PERKS[k].tier]}+`, U.esc(PERKS[k].desc))).join('');
    if (this.tab === 'gear') return Object.keys(ITEMS).filter(k => !ITEMS[k].natural && this.match(ITEMS[k].name, ITEMS[k].slot)).map(k => row(ITEMS[k].name, `${SLOT_NAMES[ITEMS[k].slot]} · ${ITEMS[k].value} crowns`, `${itemStats(k)}${ITEMS[k].abil ? '<br><span class="dim">Abilities: ' + ITEMS[k].abil.map(a => ABILITIES[a].name).join(', ') + '</span>' : ''}`)).join('')
      + row('Quality', '', QUALITY.map(q => `<span style="color:${q.col}">${q.name}</span>: damage ×${q.dmg}, armour ×${q.armor}, value ×${q.value}`).join('<br>'));
    if (this.tab === 'factions') return MAJOR.concat(['bandits', 'beasts', 'thehorde', 'blight']).filter(f => this.match(FACTIONS[f].name, FACTIONS[f].desc)).map(f => row(FACTIONS[f].name, G && G.leaders && G.leaders[f] ? `led by ${G.leaders[f].name} (${LEADER_TRAITS[G.leaders[f].trait].name})` : '', `${U.esc(FACTIONS[f].desc)}<br><span class="dim">Troops: ${(FACTIONS[f].troops || []).map(t => TROOPS[t[0]].name).join(', ')}</span>`)).join('');
    const tiles = { grass: 'Open ground.', forest: 'Costs 2 to enter. Defenders get -5 to be hit in melee, -15 against arrows. Horses pay 3.', hill: 'Costs 2. Attacking down from a hill +10; attacking up -10.', mud: 'Costs 2. Anyone standing in it is +10 easier to hit.', water: 'Impassable.', rock: 'Impassable; blocks arrows.', sand: 'Costs 2.', rubble: 'Costs 2; horses pay 3.', ruin: 'Impassable; blocks arrows.', wall: 'Impassable; blocks arrows.', gatec: 'A shut gate. Batter it with heavy weapons or a ram.', rampart: 'Your walls: +12 to hit attackers below, -12 for them to hit you. Attackers need ladders to climb.' };
    return Object.keys(tiles).filter(k => this.match(k, tiles[k])).map(k => row(k === 'gatec' ? 'Closed gate' : k[0].toUpperCase() + k.slice(1), '', tiles[k])).join('')
      + row('Morale', '', 'Losses nearby, hits and being surrounded lower morale; kills, rallies and the enemy standard falling raise it. Under 35: wavering (-10 to hit and defend). Enemies under 15 flee; your soldiers may panic.')
      + row('Initiative', '', 'Everyone acts in initiative order. Quick, lightly armoured and mounted soldiers go first; fatigue slows.');
  },
};
