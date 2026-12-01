// Creator tools: player-made dungeons saved server-side with share codes, a browser (featured / top / new) and
// ratings from heroes who actually played them. Layouts are validated here before anything is stored.
import { validateLayout, cleanLayout } from '../public/shared/custom.js';
import { filterText } from './saves.js';

const CODE_A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createCreator({ db, now = () => Date.now() }) {
  const store = () => (db.data.customDungeons ||= {});
  const avg = (d) => { const v = Object.values(d.ratings || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
  const summary = (d) => ({ code: d.code, name: d.layout.name, author: d.author, biome: d.layout.biome, boss: d.layout.boss.type, size: `${d.layout.w}×${d.layout.h}`, plays: d.plays || 0, clears: d.clears || 0, rating: Math.round(avg(d) * 10) / 10, votes: Object.keys(d.ratings || {}).length, at: d.at, threat: d.threat });
  /** featured: a rating-weighted score that rewards layouts many heroes have enjoyed */
  const score = (d) => avg(d) * Math.log2(2 + Object.keys(d.ratings || {}).length) + Math.log2(1 + (d.clears || 0)) * 0.5;

  function save(p, raw) {
    const L = cleanLayout(raw);
    L.name = filterText(L.name);
    const V = validateLayout(L);
    if (!V.ok) return { error: V.errors[0], errors: V.errors };
    const S = store(), mine = Object.values(S).filter((d) => d.token === p.token);
    if (raw?.code && S[raw.code]?.token === p.token) { const d = S[raw.code]; d.layout = L; d.threat = V.stats.threat; d.at = now(); db.touch(); return { code: d.code, updated: true }; }
    if (mine.length >= 20) return { error: 'You can publish up to 20 dungeons. Edit an old one instead.' };
    let code; do { code = Array.from({ length: 6 }, () => CODE_A[Math.floor(Math.random() * CODE_A.length)]).join(''); } while (S[code]);
    S[code] = { code, token: p.token, author: p.prof.name, layout: L, threat: V.stats.threat, at: now(), plays: 0, clears: 0, ratings: {} };
    db.touch();
    return { code };
  }
  const get = (code) => store()[String(code || '').toUpperCase()] || null;
  function list(sort = 'featured', p = null) {
    let all = Object.values(store());
    if (sort === 'mine' && p) all = all.filter((d) => d.token === p.token);
    const by = { featured: (a, b) => score(b) - score(a), top: (a, b) => avg(b) - avg(a) || Object.keys(b.ratings).length - Object.keys(a.ratings).length, new: (a, b) => b.at - a.at, mine: (a, b) => b.at - a.at }[sort] || ((a, b) => score(b) - score(a));
    return all.sort(by).slice(0, 30).map(summary);
  }
  function played(p, code) { const d = get(code); if (!d) return; d.plays = (d.plays || 0) + 1; (p.prof.dgPlayed ||= []).includes(d.code) || p.prof.dgPlayed.push(d.code); if (p.prof.dgPlayed.length > 200) p.prof.dgPlayed.shift(); p.dirty = true; db.touch(); }
  function cleared(p, code) { const d = get(code); if (!d) return; d.clears = (d.clears || 0) + 1; db.touch(); }
  function rate(p, code, stars) {
    const d = get(code); if (!d) return 'Unknown dungeon.';
    if (d.token === p.token) return 'You cannot rate your own dungeon.';
    if (!(p.prof.dgPlayed || []).includes(d.code)) return 'Play a dungeon before rating it.';
    const s = Math.max(1, Math.min(5, stars | 0)); d.ratings[p.token] = s; db.touch(); return null;
  }
  return { save, get, list, played, cleared, rate, summary, avg };
}
