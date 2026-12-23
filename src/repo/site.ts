import { db, type Stmt } from '../db/client';
import type { Day } from '../domain/weather';
import { nowIso, uid } from '../lib/format';
import { UserError } from './projects';
import type { InventoryItem, SiteLog } from './types';

const S = (sql: string, bind: Stmt['bind'] = []): Stmt => ({ sql, bind });

// ---------- گزارش روزانه ----------
export const listLogs = (projectId: string) =>
  db.query<SiteLog & { reason_label: string | null }>(`SELECT l.*, o.label reason_label FROM site_logs l LEFT JOIN options o ON o.id=l.delay_reason_id WHERE l.project_id=? ORDER BY l.log_date DESC`, [projectId]);
export async function saveLog(projectId: string, l: Omit<SiteLog, 'id' | 'project_id'> & { id?: string }) {
  if (!l.done?.trim() && !l.issues?.trim() && !l.delayed) throw new UserError('حداقل بنویسید چه کاری انجام شد یا چه مشکلی پیش آمد.');
  const dup = await db.one<{ id: string }>('SELECT id FROM site_logs WHERE project_id=? AND log_date=? AND id<>?', [projectId, l.log_date, l.id ?? '']);
  if (dup) throw new UserError('DUP:' + dup.id); // E27
  if (l.id) await db.tx([S('UPDATE site_logs SET log_date=?, workers=?, done=?, issues=?, delayed=?, delay_reason_id=?, weather_json=? WHERE id=?',
    [l.log_date, l.workers, l.done || null, l.issues || null, l.delayed, l.delayed ? l.delay_reason_id : null, l.weather_json, l.id])]);
  else await db.tx([S('INSERT INTO site_logs (id,project_id,log_date,workers,done,issues,delayed,delay_reason_id,weather_json) VALUES (?,?,?,?,?,?,?,?,?)',
    [uid(), projectId, l.log_date, l.workers, l.done || null, l.issues || null, l.delayed, l.delayed ? l.delay_reason_id : null, l.weather_json])]);
}
export async function deleteLog(id: string) { await db.tx([S('DELETE FROM site_logs WHERE id=?', [id])]); }

// ---------- کش هوا ----------
export type Forecast = { fetchedAt: string; days: Day[] };
export const wxKey = (lat: number, lon: number) => `${lat.toFixed(2)},${lon.toFixed(2)}`;
export async function getForecast(key: string): Promise<Forecast | null> {
  const r = await db.one<{ fetched_at: string; payload_json: string }>('SELECT * FROM weather_cache WHERE key=?', [key]);
  return r ? { fetchedAt: r.fetched_at, days: JSON.parse(r.payload_json) } : null;
}
export async function putForecast(key: string, days: Day[]) {
  await db.tx([S('INSERT INTO weather_cache (key,fetched_at,payload_json) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET fetched_at=excluded.fetched_at, payload_json=excluded.payload_json', [key, nowIso(), JSON.stringify(days)])]);
}

// ---------- مانده‌ی مصالح (سراسری، T14) ----------
export const listInventory = () =>
  db.query<InventoryItem>('SELECT i.*, o.label unit_label FROM inventory i JOIN options o ON o.id=i.unit_id ORDER BY i.updated_at DESC');
export async function saveInventory(i: { id?: string; name: string; qty: number; unit_id: string; place?: string; note?: string }) {
  if (!i.name.trim()) throw new UserError('بنویسید چه چیزی مانده.');
  if (!(i.qty > 0)) throw new UserError('مقدار باید عددی بیشتر از صفر باشد.');
  if (i.id) await db.tx([S('UPDATE inventory SET name=?, qty=?, unit_id=?, place=?, note=?, updated_at=? WHERE id=?', [i.name.trim(), i.qty, i.unit_id, i.place || null, i.note || null, nowIso(), i.id])]);
  else await db.tx([S('INSERT INTO inventory (id,name,qty,unit_id,place,note,updated_at) VALUES (?,?,?,?,?,?,?)', [uid(), i.name.trim(), i.qty, i.unit_id, i.place || null, i.note || null, nowIso()])]);
}
export async function deleteInventory(id: string) { await db.tx([S('DELETE FROM inventory WHERE id=?', [id])]); }
/** قلم‌های انبار که با شرح خرج جورند (D7). */
export async function inventoryMatches(title: string) {
  const words = title.split(/[\s،,]+/).filter((w) => w.length >= 2 && !/^[\d۰-۹]+$/.test(w));
  if (!words.length) return [];
  const all = await listInventory();
  return all.filter((it) => words.some((w) => it.name.includes(w) || w.includes(it.name.split(' ')[0])));
}

// ---------- تنظیمات ----------
export const getSetting = async (k: string) => (await db.one<{ value: string }>('SELECT value FROM settings WHERE key=?', [k]))?.value ?? null;
export async function setSetting(k: string, v: string) { await db.tx([S('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [k, v])]); }
