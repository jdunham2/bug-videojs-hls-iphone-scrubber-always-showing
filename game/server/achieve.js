// Server-validated achievements: counters live in prof.stats and are only ever bumped by server-side events.
import { ACHIEVEMENTS, ACH_REWARD } from '../public/shared/achievements.js';

export function createAchievements({ db, send, now = () => Date.now() }) {
  function check(p) {
    const A = (p.prof.achievements ||= {});
    for (const [id, a] of Object.entries(ACHIEVEMENTS)) {
      if (A[id]) continue;
      const [cur, need] = a.prog(p.prof, p.char);
      if (cur < need) continue;
      A[id] = now(); p.prof.gold += ACH_REWARD.gold; if (p.prof.season) p.prof.season.marks = (p.prof.season.marks || 0) + ACH_REWARD.marks;
      p.dirty = true; p.socialDirty = true; db.touch();
      send(p.ws, { t: 'achievement', id, name: a.name, desc: a.desc, icon: a.icon, total: Object.keys(A).length });
    }
  }
  function stat(p, key, n = 1) { if (!p?.prof) return; const S = (p.prof.stats ||= {}); S[key] = (S[key] || 0) + n; check(p); }
  function best(p, key, v) { const S = (p.prof.stats ||= {}); if (S[key] === undefined || v < S[key]) S[key] = v; check(p); }
  const view = (p) => ({ t: 'achievements', done: p.prof.achievements || {}, stats: p.prof.stats || {} });
  return { check, stat, best, view };
}
