// SQLite backups for a running Emberfall server: a consistent online snapshot (VACUUM INTO) every interval,
// keeping the newest N. Usage: node tools/backup.mjs <db> <dir> [--every=hours] [--keep=n] [--once]
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const [dbPath = '/data/emberfall.db', dir = '/backups'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const every = (+opt.every || 6) * 3600 * 1000, keep = +opt.keep || 28;

export function backupOnce(src = dbPath, out = dir, max = keep) {
  if (!fs.existsSync(src)) { console.log(`[backup] ${src} does not exist yet, skipping`); return null; }
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, `emberfall-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.db`);
  const db = new DatabaseSync(src);
  try { db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`); } finally { db.close(); }
  const all = fs.readdirSync(out).filter((f) => /^emberfall-.*\.db$/.test(f)).sort();
  for (const f of all.slice(0, Math.max(0, all.length - max))) fs.unlinkSync(path.join(out, f));
  console.log(`[backup] wrote ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB), keeping ${Math.min(all.length, max)}`);
  return file;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  backupOnce();
  if (!opt.once) setInterval(() => { try { backupOnce(); } catch (e) { console.error('[backup] failed', e.message); } }, every);
}
