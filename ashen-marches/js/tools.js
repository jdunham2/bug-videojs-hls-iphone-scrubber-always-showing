'use strict';
/* Phase 11 player tools: a campaign journal that writes itself, in-game help for every screen,
   and a mod loader that reads new troops, events and quest chains from the content/ folder. */

/* ---------- the journal ---------- */
const JOURNAL_DAYS = 10, JOURNAL_MAX = 40;
const _addLogForJournal = addLog;
addLog = function (text, kind, important) {
  _addLogForJournal(text, kind, important);
  if (important && G) { const b = G.jbuf = G.jbuf || []; b.push({ d: G.day, t: text, k: kind || 'world' }); if (b.length > 40) b.shift(); }
};
function journalDaily() {
  G.journal = G.journal || [];
  const from = G.jfrom || 1;
  if (G.day - from < JOURNAL_DAYS) return;
  const snap = { crowns: G.crowns, wins: G.stats.wins, battles: G.stats.battles, deaths: G.stats.deaths || 0, towns: G.towns.filter(t => t.owner === 'player').length, roster: alive().length, renown: Math.round(G.renown || 0) };
  const prev = G.jsnap || { crowns: snap.crowns, wins: 0, battles: 0, deaths: 0, towns: 0, roster: snap.roster, renown: 0 };
  const evs = (G.jbuf || []).filter(e => e.d >= from);
  G.journal.push({ from, to: G.day - 1, text: writeChapter(from, G.day - 1, evs, prev, snap) });
  if (G.journal.length > JOURNAL_MAX) {
    // fold the oldest chapters into one short summary to keep saves small
    const old = G.journal.splice(0, 5);
    G.journal.unshift({ from: old[0].from, to: old[old.length - 1].to, text: `Of days ${old[0].from} to ${old[old.length - 1].to} little is remembered now but scraps: ` + old.map(c => c.text.split('. ')[1] || c.text.split('. ')[0]).filter(Boolean).slice(0, 3).join(' ') });
  }
  G.jfrom = G.day; G.jsnap = snap; G.jbuf = [];
}
function writeChapter(from, to, evs, a, b) {
  const won = b.wins - a.wins, fought = b.battles - a.battles, lost = b.deaths - a.deaths, dc = b.crowns - a.crowns;
  const open = U.pick([`Days ${from} to ${to}.`, `From day ${from} to day ${to}.`, `The ${seasonOf(Math.max(1, from)).name.toLowerCase()} days ${from}–${to}.`]);
  const fights = fought ? `${G.company} fought ${fought} time${fought > 1 ? 's' : ''} and won ${won}${lost ? `, and buried ${lost} of its own` : ''}.` : 'No blood was spilled by the company.';
  const coin = Math.abs(dc) >= 50 ? (dc > 0 ? `The coffers swelled by ${dc} crowns.` : `The coffers shrank by ${-dc} crowns.`) : 'The coffers held steady.';
  const world = evs.filter(e => e.k === 'war' || e.k === 'world').slice(0, 2).map(e => e.t.replace(/!$/, '.'));
  const company = evs.filter(e => e.k === 'company').slice(0, 2).map(e => e.t);
  const towns = b.towns !== a.towns ? (b.towns > a.towns ? `The banner now flies over ${b.towns} towns.` : `The company lost ground; it holds ${b.towns} towns now.`) : '';
  return [open, fights, coin, towns, ...company, world.length ? 'Abroad: ' + world.join(' ') : ''].filter(Boolean).join(' ');
}
const Journal = {
  open() { UI.open(c => this.render(c), { cls: 'wide' }); },
  render(c) {
    const J = (G.journal || []).slice().reverse();
    c.innerHTML = `<h2>The company journal</h2><p class="dim sm">Written every ${JOURNAL_DAYS} days by whoever in the company can hold a pen.</p>
      <div class="journal">${J.map(e => `<article><h4>Days ${e.from}–${e.to}</h4><p>${U.esc(e.text)}</p></article>`).join('') || '<p class="dim">Nothing written yet. The first entry comes after ten days on the road.</p>'}</div>
      <div class="row end"><button class="btn primary" id="jnOk">Close</button></div>`;
    e$('jnOk').onclick = () => UI.back();
  },
};

/* ---------- help for every screen ---------- */
const HELP = {
  map: ['The map', 'Click (or tap) anywhere to march; click a town to visit it, a band to hunt it. Space pauses. The panel on the right has your company, contracts, the world and your goals. Arrow keys march, [ and ] pick a town, C travels, H describes the scene.'],
  company: ['Company', 'Your mercenaries: click one for their sheet (gear, perks, specialisations at level 8, retirement). Make camp, open the relationships web or the council here. Company management stores loadouts and runs the quartermaster. Families lists marriages, children and feuds.'],
  contracts: ['Contracts', 'Jobs you have taken. Bounties and lairs are marked on the map; return to the issuing town to be paid. Failing a contract costs standing with the house that offered it.'],
  world: ['The world', 'Every house, its leader, its wars and its view of you. Diplomacy opens treaties (under your own banner). Crises, invasions, wars of succession and world events show here, along with spy reports.'],
  goals: ['Goals', 'Ambitions end the campaign with an epilogue: unite the Marches, ally with every house, end the crisis, or become a kingmaker. You can keep playing after an ending.'],
  chronicle: ['Chronicle', 'The log of everything that happened, the war timeline, the campaign summary and the company journal.'],
  town: ['Towns', 'Notice board: contracts. Market: trade goods and buy food. Recruits: hire. Armoury: gear. Tavern: rumours and rest. People: the notables. Your own towns have a Rule tab with taxes, buildings, governors, vassal houses and elections. Fairs and local troubles appear above the tabs.'],
  battle: ['Battle', 'Deploy in the highlighted columns, then begin. On your turn click a tile to move, an enemy to attack, or an ability (1–5). Tiles behind an enemy (orange) give +10 to hit. Undo takes back a move, Torch sets bridges and houses alight, Auto plays for you. Morale breaks: when one soldier runs, those beside them may run too. Mounted lances charging over open ground hit hardest.'],
  camp: ['Camp', 'Set sentries, a teacher and pupil, the meal and whether to tend the wounded, then make camp. Friends and rivals can talk by the fire. Build siege engines (ladders, a mangonel, an iron-shod ram) from timber and iron for your next assault.'],
  council: ['Captain and council', 'Your captain gives the company resolve; if they die an heir takes over. Seat veterans on the council for lasting bonuses.'],
  diplomacy: ['Diplomacy', 'Propose treaties with terms, with the odds shown. Trust grows when you keep your word and collapses when you break it, and every house remembers. The bottom box shows the houses\' own wars, pacts and trade.'],
  settings: ['Settings', 'Battle speed, text size, colour-blind palette, tips, the travel digest, the frame-time display and key bindings.'],
  event: ['Events', 'Pick a choice. A check shows who rolls and their chance; success and failure each have their own outcome.'],
};
const Help = {
  context() {
    if (!document.getElementById('battle').hidden) return 'battle';
    if (UI.isOpen()) {
      const card = document.getElementById('modalCard'), cls = card.className, txt = card.textContent.slice(0, 200);
      if (/\btown\b/.test(cls)) return 'town';
      if (/\bevent\b/.test(cls)) return 'event';
      if (/^\s*Make camp/.test(txt)) return 'camp';
      if (/^\s*Diplomacy/.test(txt)) return 'diplomacy';
      if (/^\s*Settings/.test(txt)) return 'settings';
      if (/Captain and council|council/i.test(txt.slice(0, 40))) return 'council';
    }
    return HELP[UI.tab] ? UI.tab : 'map';
  },
  open(k) {
    k = k && HELP[k] ? k : this.context();
    const [title, text] = HELP[k];
    UI.open(c => {
      c.innerHTML = `<h2>${U.esc(title)}</h2><p>${U.esc(text)}</p><details><summary class="sm">Help for other screens</summary>${Object.keys(HELP).filter(x => x !== k).map(x => `<p class="sm"><b>${U.esc(HELP[x][0])}.</b> ${U.esc(HELP[x][1])}</p>`).join('')}</details><div class="row end"><button class="btn primary" id="hpOk">Got it</button></div>`;
      e$('hpOk').onclick = () => UI.back();
    }, { cls: 'small' });
    return k;
  },
};

/* ---------- mods from the content/ folder ---------- */
const Mods = { loaded: [], errors: [], events: 0, troops: 0, quests: 0 };
function validateMod(m) {
  const err = [];
  if (!m || typeof m !== 'object' || Array.isArray(m)) return ['not a JSON object'];
  if (typeof m.name !== 'string' || !m.name) err.push('missing "name"');
  // each section must be the right kind of thing before anything reads inside it
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  for (const k of ['troops', 'factionTroops']) if (m[k] != null && !isObj(m[k])) return err.concat(`"${k}" must be an object`);
  for (const k of ['events', 'quests']) if (m[k] != null && !Array.isArray(m[k])) return err.concat(`"${k}" must be a list`);
  for (const k of ['events', 'quests']) if ((m[k] || []).some(x => !isObj(x))) return err.concat(`every entry in "${k}" must be an object`);
  if (Object.values(m.troops || {}).some(t => !isObj(t))) return err.concat('every troop must be an object');
  for (const [k, t] of Object.entries(m.troops || {})) {
    if (TROOPS[k]) err.push(`troop "${k}" already exists`);
    if (!t || !t.name || !t.hp || !t.melee || !Array.isArray(t.weapon) || !t.weapon.every(w => ITEMS[w])) err.push(`troop "${k}" needs name, hp, melee and known weapons`);
  }
  for (const [f, list] of Object.entries(m.factionTroops || {})) {
    if (!FACTIONS[f] || !Array.isArray(list)) { err.push(`factionTroops: unknown faction "${f}"`); continue; }
    if (!list.every(e => Array.isArray(e) && typeof e[0] === 'string')) err.push(`factionTroops.${f}: entries look like ["troop_id", weight]`);
  }
  for (const e of m.events || []) if (!e.id || !e.title || !e.text || !Array.isArray(e.choices) || !e.choices.length || !e.choices.every(ch => ch && typeof ch === 'object')) err.push(`event "${e.id || '?'}" needs id, title, text and choices`);
  for (const q of m.quests || []) if (!q.id || !q.title || !Array.isArray(q.stages) || !q.stages.every(s => s && (s.type === 'arrive' || s.type === 'battle'))) err.push(`quest "${q.id || '?'}" needs id, title and arrive/battle stages`);
  return err;
}
/* Effects a mod choice may carry: crowns, food, mood, renown, xp, rep {faction: n}. */
function applyModEffects(fx) {
  fx = fx || {};
  if (fx.crowns) G.crowns = Math.max(0, G.crowns + fx.crowns);
  if (fx.food) G.food = Math.max(0, G.food + fx.food);
  if (fx.mood) for (const m of alive()) changeMood(m, fx.mood);
  if (fx.renown) gainRenown(fx.renown, 'a story');
  if (fx.xp) for (const m of alive()) gainXp(m, fx.xp);
  for (const [f, n] of Object.entries(fx.rep || {})) changeRep(f, n);
}
function installMod(m) {
  const err = validateMod(m);
  if (err.length) { Mods.errors.push(`${m && m.name || 'a mod'}: ${err.join('; ')}`); return false; }
  for (const [k, t] of Object.entries(m.troops || {})) { TROOPS[k] = Object.assign({ kind: 'human', look: 'bandit', ranged: 30, def: [0, 4], resolve: 40, armor: ['gambeson'], helmet: ['none'], shield: [null] }, t); Mods.troops++; }
  for (const [f, list] of Object.entries(m.factionTroops || {})) for (const [k, w] of list) if (TROOPS[k]) FACTIONS[f].troops.push([k, w || 1]);
  for (const e of m.events || []) {
    EVENTS.push({ id: 'mod_' + e.id, title: e.title, scene: e.scene || 'grey', w: e.weight || 1,
      cond: () => (G.day >= (e.minDay || 1) && (!e.season || seasonOf().k === e.season) ? { m: U.pick(alive()) } : null),
      text: c => e.text.replace(/\{name\}/g, c.m ? c.m.name : 'someone').replace(/\{company\}/g, G.company),
      choices: e.choices.map(ch => ({ label: ch.label, ok: () => { applyModEffects(ch.effects); return ch.text || 'So be it.'; } })) });
    Mods.events++;
  }
  for (const q of m.quests || []) { QUESTS['mod_' + q.id] = modQuest(q); Mods.quests++; }
  Mods.loaded.push(m.name);
  return true;
}
/* A declarative quest chain: arrive at a town, defeat a band, in any order the author lists. */
function modQuest(def) {
  const stageGo = (q, m) => {
    const s = def.stages[q.stage]; q.target = null; q.partyId = null; q.arrived = false;
    if (!s) { applyModEffects(def.reward); if (def.reward && def.reward.item && ITEMS[def.reward.item]) { const it = makeItem(def.reward.item); it.q = 2; G.stash.push(it); } finishQuest(q, def.done || 'The tale is told.'); return def.done || 'The tale is told.'; }
    if (s.type === 'arrive') { const t = s.town === 'random' ? U.pick(G.towns.filter(o => o.kind !== 'keep' && !hostile(o.owner, 'player'))) : nearestTown(G.player, o => o.kind !== 'keep' && !hostile(o.owner, 'player') && U.dist(o, G.player) > 40) || G.towns[0]; q.townId = t.id; q.target = { x: t.x, y: t.y }; return (s.text || 'Go to {town}.').replace(/\{town\}/g, t.name); }
    const b = s.band || {}; const pt = randomLand(90);
    const p = addParty({ kind: 'raiders', faction: FACTIONS[b.faction] ? b.faction : 'bandits', x: pt.x, y: pt.y, strength: b.strength || 6, marked: true, name: b.name || 'A band of cutthroats' });
    p.questId = q.id; q.partyId = p.id; return s.text || `${p.name} is marked on your map.`;
  };
  return {
    title: () => def.title,
    eligible: m => m.level >= (def.minLevel || 2) && G.day >= (def.minDay || 10),
    start(q, m) { q.stage = 0; q.deadline = G.day + (def.days || 40); const msg = stageGo(q, m); return { text: def.text.replace(/\{name\}/g, m.name), choices: [{ label: def.accept || 'Take it on', ok: () => msg }] }; },
    arrive(q, m) { q.stage++; const msg = stageGo(q, m); return { title: def.title, text: msg, choices: [{ label: 'Go on', ok: () => '' }] }; },
    complete(q, m) { q.stage++; const msg = stageGo(q, m); return { cont: true, msg }; }, // stageGo finishes the quest itself on the last stage
  };
}
async function loadMods(base) {
  base = base || 'content/';
  try {
    const r = await fetch(base + 'mods.json', { cache: 'no-cache' }); if (!r.ok) return Mods;
    const list = await r.json();
    for (const f of list.mods || []) {
      try { const mr = await fetch(base + f, { cache: 'no-cache' }); if (!mr.ok) { Mods.errors.push(`${f}: not found`); continue; } installMod(await mr.json()); }
      catch (e) { Mods.errors.push(`${f}: ${e.message}`); }
    }
  } catch (e) { /* no content folder: nothing to load */ }
  return Mods;
}
function modsBox() {
  return `<div class="pbox"><b>Mods</b><p class="dim sm">Add JSON files to the content/ folder and list them in content/mods.json. See content/README.md for the format.</p>
    <div class="sm">${Mods.loaded.length ? `Loaded: ${Mods.loaded.map(U.esc).join(', ')} (${Mods.troops} troops, ${Mods.events} events, ${Mods.quests} quest chains)` : 'No mods loaded.'}</div>${Mods.errors.length ? `<div class="sm neg">${Mods.errors.map(U.esc).join('<br>')}</div>` : ''}</div>`;
}
if (typeof window !== 'undefined' && typeof fetch === 'function' && location.protocol !== 'file:') Mods.ready = loadMods();

/* ---------- save diet for very long campaigns ---------- */
/* Every ten days: far-off towns forget their stale recruit lists (they are drawn afresh on your
   next visit), and old war-timeline entries and history samples are thinned out. */
function dietDaily() {
  if (G.day % 10) return;
  for (const t of G.towns) if (t.recruits && t.recruits.length && U.dist(t, G.player) > 350 && G.day >= t.recruitDay) { t.recruits = []; t.recruitDay = 0; }
  const ev = G.timeline && G.timeline.events;
  if (ev && ev.length > 220) ev.splice(0, ev.length - 220);
  if (G.hist && G.hist.length > 120) { const old = G.hist.slice(0, G.hist.length - 80).filter((_, i) => i % 3 === 0); G.hist = old.concat(G.hist.slice(-80)); }
  if (G.diploHist && G.diploHist.length > 40) G.diploHist.splice(0, G.diploHist.length - 40);
}
