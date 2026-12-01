// Factions panel: reputation bars and tiers, your pledge, and the quartermaster's reputation-gated stock.
import { G } from './state.js';
import { FACTIONS, FKEYS, REP_TIERS, repTier, STOCK, VENDORS, FACTION_COSMETICS } from '../shared/factions.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function renderFactions(ui) {
  const st = (G.factions ||= { rep: G.prof?.rep || {}, pledge: G.prof?.pledge || 'watch' }), vendor = ui.factionVendor;
  const owned = new Set(G.social?.cosmetics || G.prof?.cosmetics || []);
  const bar = (k) => {
    const v = st.rep[k] || 0, t = repTier(v), next = REP_TIERS[t + 1], lo = REP_TIERS[t].at, f = next ? (v - lo) / (next.at - lo) : 1;
    return `<div class="fac-bar"><div class="fac-fill" style="width:${Math.round(f * 100)}%;background:${FACTIONS[k].color}"></div><span>${REP_TIERS[t].name} · ${v}${next ? ` / ${next.at}` : ''}</span></div>`;
  };
  const body = $('factionBody');
  body.innerHTML = `<div class="muted small" style="padding:2px 0 8px">World events you win and wars you fight raise your pledged faction's banner across the region map. Bounties pay reputation too.</div>
    ${FKEYS.filter((k) => !vendor || k === vendor).map((k) => {
      const F = FACTIONS[k], tier = repTier(st.rep[k] || 0);
      return `<div class="fac" style="--fc:${F.color}">
        <div class="fac-head"><b style="color:${F.color}">${esc(F.name)}</b><span class="muted small">${esc(F.sub)}</span><span class="sp"></span>
        ${st.pledge === k ? '<span class="fac-pledged">⚑ Pledged</span>' : `<button class="btn small" data-pledge="${k}">Pledge</button>`}</div>
        ${bar(k)}
        ${vendor === k ? `<div class="soc-sec">${esc(VENDORS[k].npc)} — quartermaster</div>${STOCK[k].map((S) => {
          const lock = tier < S.tier, have = S.kind === 'cos' && owned.has(S.cos), C = FACTION_COSMETICS[S.cos];
          return `<div class="soc-row fac-item ${lock ? 'locked' : ''}"><span><b>${esc(S.name)}</b> <span class="muted small">${esc(S.desc || (C ? C.type : ''))}</span></span><span class="sp"></span>
            <span class="small" style="color:${F.color}">${REP_TIERS[S.tier].name}</span><span class="small">${S.cost}g</span>
            <button class="btn small" data-buy="${S.id}" ${lock || have ? 'disabled' : ''}>${have ? 'Owned' : lock ? '🔒' : 'Buy'}</button></div>`;
        }).join('')}` : ''}
      </div>`;
    }).join('')}
    ${vendor ? '<button class="btn small" id="facAll">Show all factions</button>' : ''}`;
  body.querySelectorAll('[data-pledge]').forEach((b) => (b.onclick = () => G.net.send({ t: 'pledge', f: b.dataset.pledge })));
  body.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => G.net.send({ t: 'factionBuy', f: vendor, id: b.dataset.buy })));
  const all = $('facAll'); if (all) all.onclick = () => { ui.factionVendor = null; renderFactions(ui); };
}
