import { db, type Stmt } from '../db/client';
import { DEFAULT_LISTS, DEFAULT_UNITS, PLAN_TEMPLATE, START } from '../domain/defaults';
import { DEFAULT_RULES, type WeatherRules } from '../domain/weather';
import { validatePeriodShares } from '../domain/settlement';
import { nowIso, todayISO, uid } from '../lib/format';
import type { ListKey, Option, Partner, Party, PeriodRow, Project, Stage } from './types';

const S = (sql: string, bind: Stmt['bind'] = []): Stmt => ({ sql, bind });
export class UserError extends Error {}

// ---------- پروژه‌ها ----------
export type ProjectCard = Project & { total: number; overdue_cheques: number; soon_cheques: number; late_items: number; items: number; done_items: number };
export async function listProjects(): Promise<ProjectCard[]> {
  const t = todayISO();
  return db.query<ProjectCard>(`
    SELECT p.*,
      (SELECT ifnull(sum(amount),0) FROM expenses e WHERE e.project_id=p.id AND e.deleted_at IS NULL) AS total,
      (SELECT count(*) FROM expenses e WHERE e.project_id=p.id AND e.deleted_at IS NULL AND e.status='open' AND e.method='cheque' AND e.due_date < ?) AS overdue_cheques,
      (SELECT count(*) FROM expenses e WHERE e.project_id=p.id AND e.deleted_at IS NULL AND e.status='open' AND e.method='cheque' AND e.due_date >= ? AND e.due_date <= date(?, '+7 day')) AS soon_cheques,
      (SELECT count(*) FROM plan_items i JOIN plan_stages s ON s.id=i.stage_id WHERE s.project_id=p.id AND i.done_at IS NULL AND i.target_date < ?) AS late_items,
      (SELECT count(*) FROM plan_items i JOIN plan_stages s ON s.id=i.stage_id WHERE s.project_id=p.id) AS items,
      (SELECT count(*) FROM plan_items i JOIN plan_stages s ON s.id=i.stage_id WHERE s.project_id=p.id AND i.done_at IS NOT NULL) AS done_items
    FROM projects p ORDER BY (p.archived_at IS NOT NULL), (p.closed_at IS NOT NULL), p.created_at DESC`, [t, t, t, t]);
}
export const getProject = (id: string) => db.one<Project>('SELECT * FROM projects WHERE id=?', [id]);

export type NewProject = {
  name: string; address?: string; area_m2?: number | null; start_date?: string | null; budget: number;
  city?: { name: string; region: string; lat: number; lon: number } | null;
  partners: { name: string; share_bp: number }[];
  listsFrom: 'default' | string; withTemplate: boolean;
};
export async function createProject(p: NewProject): Promise<string> {
  if (p.partners.length < 2) throw new UserError('پروژه‌ی شراکتی حداقل دو شریک لازم دارد.');
  const shares: Record<string, number> = {};
  const partnerIds = p.partners.map(() => uid());
  p.partners.forEach((pt, i) => (shares[partnerIds[i]] = pt.share_bp));
  const err = validatePeriodShares(shares);
  if (err) throw new UserError(err);
  const id = uid(), now = nowIso();
  const st: Stmt[] = [S(`INSERT INTO projects (id,name,address,area_m2,start_date,budget,city_name,city_region,lat,lon,coop_type,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?, 'partnership', ?, ?)`, [id, p.name.trim(), p.address || null, p.area_m2 ?? null, p.start_date || null, p.budget,
    p.city?.name ?? null, p.city?.region ?? null, p.city?.lat ?? null, p.city?.lon ?? null, now, now])];
  // فهرست‌ها: کپی یا پیش‌فرض (T15)
  const roleMap: Record<string, string> = {};
  for (const key of ['category', 'party_role', 'delay_reason'] as const) {
    let src: { id?: string; label: string; icon: string | null; system_key: string | null }[] = [];
    if (p.listsFrom !== 'default') {
      src = await db.query(`SELECT id,label,icon,system_key FROM options WHERE project_id=? AND list_key=? AND archived_at IS NULL ORDER BY sort`, [p.listsFrom, key]);
    }
    if (!src.length) src = DEFAULT_LISTS[key]; // E37
    src.forEach((o, i) => {
      const oid = uid();
      if (o.id) roleMap[o.id] = oid;
      st.push(S('INSERT INTO options (id,project_id,list_key,label,icon,system_key,sort) VALUES (?,?,?,?,?,?,?)', [oid, id, key, o.label, o.icon, o.system_key, i]));
    });
  }
  // آستانه‌های هوا و طرف‌حساب‌ها
  let rules: WeatherRules = DEFAULT_RULES;
  if (p.listsFrom !== 'default') {
    const r = await db.one<WeatherRules>('SELECT cold_c,freeze_c,rain_mm,prob_bad,prob_warn,heat_c,wind_kmh FROM weather_rules WHERE project_id=?', [p.listsFrom]);
    if (r) rules = r;
    const parties = await db.query<Party>('SELECT * FROM parties WHERE project_id=? AND archived_at IS NULL', [p.listsFrom]);
    for (const pa of parties) if (roleMap[pa.role_id]) st.push(S('INSERT INTO parties (id,project_id,name,role_id,phone,note) VALUES (?,?,?,?,?,?)', [uid(), id, pa.name, roleMap[pa.role_id], pa.phone, pa.note]));
  }
  st.push(S('INSERT INTO weather_rules (project_id,cold_c,freeze_c,rain_mm,prob_bad,prob_warn,heat_c,wind_kmh) VALUES (?,?,?,?,?,?,?,?)',
    [id, rules.cold_c, rules.freeze_c, rules.rain_mm, rules.prob_bad, rules.prob_warn, rules.heat_c, rules.wind_kmh]));
  // شریک‌ها و دوره‌ی اول سهم
  const periodId = uid();
  st.push(S('INSERT INTO share_periods (id,project_id,effective_from) VALUES (?,?,?)', [periodId, id, START]));
  p.partners.forEach((pt, i) => {
    st.push(S('INSERT INTO partners (id,project_id,name,color_index,sort) VALUES (?,?,?,?,?)', [partnerIds[i], id, pt.name.trim(), i % 8, i]));
    st.push(S('INSERT INTO share_allocations (period_id,partner_id,share_bp) VALUES (?,?,?)', [periodId, partnerIds[i], pt.share_bp]));
  });
  if (p.withTemplate) st.push(...templateStmts(id, []));
  await db.tx(st);
  return id;
}
function templateStmts(projectId: string, existingTitles: string[], startSort = 0): Stmt[] {
  const st: Stmt[] = [];
  let sort = startSort;
  for (const s of PLAN_TEMPLATE) {
    if (existingTitles.includes(s.title)) continue;
    const sid = uid();
    st.push(S('INSERT INTO plan_stages (id,project_id,title,sort) VALUES (?,?,?,?)', [sid, projectId, s.title, sort++]));
    s.items.forEach((t, i) => st.push(S('INSERT INTO plan_items (id,stage_id,title,sort) VALUES (?,?,?,?)', [uid(), sid, t, i])));
  }
  return st;
}
export async function updateProject(id: string, f: Partial<Pick<Project, 'name' | 'address' | 'area_m2' | 'start_date' | 'budget' | 'city_name' | 'city_region' | 'lat' | 'lon'>>) {
  const keys = Object.keys(f) as (keyof typeof f)[];
  if (!keys.length) return;
  await db.tx([S(`UPDATE projects SET ${keys.map((k) => `${k}=?`).join(',')}, updated_at=? WHERE id=?`, [...keys.map((k) => (f[k] ?? null) as never), nowIso(), id])]);
}
export async function closeProject(id: string, note: string) { await db.tx([S('UPDATE projects SET closed_at=?, closing_note=?, updated_at=? WHERE id=?', [nowIso(), note || null, nowIso(), id])]); }
export async function reopenProject(id: string) { await db.tx([S('UPDATE projects SET closed_at=NULL, updated_at=? WHERE id=?', [nowIso(), id])]); }
export async function setArchived(id: string, on: boolean) { await db.tx([S('UPDATE projects SET archived_at=?, updated_at=? WHERE id=?', [on ? nowIso() : null, nowIso(), id])]); }
export async function deleteProject(id: string) {
  await db.tx([
    S('DELETE FROM receipts WHERE expense_id IN (SELECT id FROM expenses WHERE project_id=?)', [id]),
    S('DELETE FROM settlements WHERE project_id=?', [id]),
    S('DELETE FROM expenses WHERE project_id=?', [id]),
    S('DELETE FROM site_logs WHERE project_id=?', [id]),
    S('DELETE FROM parties WHERE project_id=?', [id]),
    S('DELETE FROM projects WHERE id=?', [id]),
  ]);
}

// ---------- شریک‌ها و دوره‌های سهم ----------
export const listPartners = (projectId: string) => db.query<Partner>('SELECT * FROM partners WHERE project_id=? ORDER BY sort', [projectId]);
export async function listPeriods(projectId: string): Promise<PeriodRow[]> {
  const ps = await db.query<Omit<PeriodRow, 'shares'>>('SELECT * FROM share_periods WHERE project_id=? ORDER BY effective_from', [projectId]);
  const al = await db.query<{ period_id: string; partner_id: string; share_bp: number }>(
    'SELECT a.* FROM share_allocations a JOIN share_periods p ON p.id=a.period_id WHERE p.project_id=?', [projectId]);
  return ps.map((p) => ({ ...p, shares: Object.fromEntries(al.filter((a) => a.period_id === p.id).map((a) => [a.partner_id, a.share_bp])) }));
}
export async function addPartner(projectId: string, name: string) {
  const n = name.trim();
  if (!n) throw new UserError('نام شریک را بنویسید.');
  const ex = await db.one('SELECT 1 FROM partners WHERE project_id=? AND name=?', [projectId, n]);
  if (ex) throw new UserError('این نام تکراری است.');
  const cnt = (await db.one<{ c: number }>('SELECT count(*) c FROM partners WHERE project_id=?', [projectId]))!.c;
  const id = uid();
  const periods = await db.query<{ id: string }>('SELECT id FROM share_periods WHERE project_id=?', [projectId]);
  await db.tx([
    S('INSERT INTO partners (id,project_id,name,color_index,sort) VALUES (?,?,?,?,?)', [id, projectId, n, cnt % 8, cnt]),
    ...periods.map((p) => S('INSERT INTO share_allocations (period_id,partner_id,share_bp) VALUES (?,?,0)', [p.id, id])),
  ]);
  return id;
}
export async function renamePartner(id: string, name: string) {
  const n = name.trim();
  if (!n) throw new UserError('نام شریک را بنویسید.');
  try { await db.tx([S('UPDATE partners SET name=? WHERE id=?', [n, id])]); } catch { throw new UserError('این نام تکراری است.'); }
}
export async function deletePartner(projectId: string, id: string) {
  const c = (await db.one<{ c: number }>('SELECT count(*) c FROM partners WHERE project_id=?', [projectId]))!.c;
  if (c <= 2) throw new UserError('پروژه‌ی شراکتی حداقل دو شریک لازم دارد.');
  const used = await db.one<{ c: number }>(`SELECT (SELECT count(*) FROM expenses WHERE payer_id=?) + (SELECT count(*) FROM settlements WHERE from_partner_id=? OR to_partner_id=?) c`, [id, id, id]);
  if (used!.c > 0) throw new UserError('این شریک خرج یا تسویه‌ی ثبت‌شده دارد؛ اول آن‌ها را به شریک دیگری منتقل کنید.');
  const has = await db.one<{ c: number }>('SELECT count(*) c FROM share_allocations WHERE partner_id=? AND share_bp>0', [id]);
  if (has!.c > 0) throw new UserError('اول سهم این شریک را در همه‌ی دوره‌ها صفر کنید.');
  await db.tx([S('DELETE FROM partners WHERE id=?', [id])]);
}
export async function savePeriod(projectId: string, p: { id?: string; effective_from: string; shares: Record<string, number>; note?: string }) {
  const err = validatePeriodShares(p.shares);
  if (err) throw new UserError(err);
  const dup = await db.one('SELECT 1 FROM share_periods WHERE project_id=? AND effective_from=? AND id<>?', [projectId, p.effective_from, p.id ?? '']);
  if (dup) throw new UserError('برای این تاریخ دوره دارید؛ همان را ویرایش کنید.');
  const id = p.id ?? uid();
  const st: Stmt[] = p.id
    ? [S('UPDATE share_periods SET effective_from=?, note=? WHERE id=?', [p.effective_from, p.note ?? null, id]), S('DELETE FROM share_allocations WHERE period_id=?', [id])]
    : [S('INSERT INTO share_periods (id,project_id,effective_from,note) VALUES (?,?,?,?)', [id, projectId, p.effective_from, p.note ?? null])];
  for (const [pid, bp] of Object.entries(p.shares)) st.push(S('INSERT INTO share_allocations (period_id,partner_id,share_bp) VALUES (?,?,?)', [id, pid, bp]));
  await db.tx(st);
}
export async function deletePeriod(id: string) {
  const p = await db.one<{ effective_from: string }>('SELECT effective_from FROM share_periods WHERE id=?', [id]);
  if (p?.effective_from === START) throw new UserError('دوره‌ی اول حذف نمی‌شود.');
  await db.tx([S('DELETE FROM share_periods WHERE id=?', [id])]);
}

// ---------- فهرست‌ها ----------
export async function listOptions(projectId: string | null, key: ListKey, includeArchived = false): Promise<Option[]> {
  const usedSql = key === 'category' ? '(SELECT count(*) FROM expenses e WHERE e.category_id=o.id AND e.deleted_at IS NULL)'
    : key === 'party_role' ? '(SELECT count(*) FROM parties x WHERE x.role_id=o.id)'
    : key === 'delay_reason' ? '(SELECT count(*) FROM site_logs l WHERE l.delay_reason_id=o.id)'
    : '(SELECT count(*) FROM inventory i WHERE i.unit_id=o.id)';
  return db.query<Option>(`SELECT o.*, ${usedSql} AS used FROM options o WHERE ifnull(o.project_id,'')=? AND o.list_key=? ${includeArchived ? '' : 'AND o.archived_at IS NULL'} ORDER BY (o.archived_at IS NOT NULL), o.sort`, [projectId ?? '', key]);
}
export async function addOption(projectId: string | null, key: ListKey, label: string, icon?: string) {
  const l = label.trim();
  if (!l) throw new UserError('مقدار را بنویسید.');
  if (l.length > 30) throw new UserError('حداکثر ۳۰ نویسه.');
  const dup = await db.one(`SELECT 1 FROM options WHERE ifnull(project_id,'')=? AND list_key=? AND label=? AND archived_at IS NULL`, [projectId ?? '', key, l]);
  if (dup) throw new UserError('این مقدار در فهرست هست.');
  const m = await db.one<{ m: number }>(`SELECT ifnull(max(sort),-1) m FROM options WHERE ifnull(project_id,'')=? AND list_key=?`, [projectId ?? '', key]);
  await db.tx([S('INSERT INTO options (id,project_id,list_key,label,icon,sort) VALUES (?,?,?,?,?,?)', [uid(), projectId, key, l, icon ?? (key === 'category' ? 'Package' : null), m!.m + 1])]);
}
export async function renameOption(o: Option, label: string) {
  const l = label.trim();
  if (!l) throw new UserError('مقدار را بنویسید.');
  const dup = await db.one(`SELECT 1 FROM options WHERE ifnull(project_id,'')=? AND list_key=? AND label=? AND archived_at IS NULL AND id<>?`, [o.project_id ?? '', o.list_key, l, o.id]);
  if (dup) throw new UserError('این مقدار در فهرست هست.');
  await db.tx([S('UPDATE options SET label=? WHERE id=?', [l, o.id])]);
}
export async function setOptionIcon(id: string, icon: string) { await db.tx([S('UPDATE options SET icon=? WHERE id=?', [icon, id])]); }
export async function archiveOption(o: Option, on: boolean) {
  if (on) {
    const c = await db.one<{ c: number }>(`SELECT count(*) c FROM options WHERE ifnull(project_id,'')=? AND list_key=? AND archived_at IS NULL`, [o.project_id ?? '', o.list_key]);
    if (c!.c <= 1) throw new UserError('هر فهرست حداقل یک مقدار فعال لازم دارد.');
    if (o.system_key === 'material' || o.system_key === 'other') throw new UserError('این دسته‌ی سیستمی است و بایگانی نمی‌شود؛ می‌توانید نامش را عوض کنید.');
  } else {
    const dup = await db.one(`SELECT 1 FROM options WHERE ifnull(project_id,'')=? AND list_key=? AND label=? AND archived_at IS NULL`, [o.project_id ?? '', o.list_key, o.label]);
    if (dup) throw new UserError('مقداری با همین نام فعال است.');
  }
  // مقدار استفاده‌نشده واقعاً حذف می‌شود؛ مقدار در حال استفاده بایگانی (E8).
  if (on && !o.used) await db.tx([S('DELETE FROM options WHERE id=?', [o.id])]);
  else await db.tx([S('UPDATE options SET archived_at=? WHERE id=?', [on ? nowIso() : null, o.id])]);
}
export async function moveOption(list: Option[], index: number, dir: -1 | 1) {
  const j = index + dir;
  if (j < 0 || j >= list.length) return;
  await db.tx([S('UPDATE options SET sort=? WHERE id=?', [list[j].sort, list[index].id]), S('UPDATE options SET sort=? WHERE id=?', [list[index].sort, list[j].id])]);
}
export async function ensureGlobalUnits() {
  const c = await db.one<{ c: number }>(`SELECT count(*) c FROM options WHERE project_id IS NULL AND list_key='unit'`);
  if (c!.c > 0) return;
  await db.tx(DEFAULT_UNITS.map((l, i) => S('INSERT OR IGNORE INTO options (id,project_id,list_key,label,sort) VALUES (?,NULL,?,?,?)', [uid(), 'unit', l, i])));
}

// ---------- طرف‌حساب‌ها ----------
export const listParties = (projectId: string, includeArchived = false) =>
  db.query<Party & { role_label: string }>(`SELECT p.*, o.label role_label, (SELECT count(*) FROM expenses e WHERE e.party_id=p.id AND e.deleted_at IS NULL) used
    FROM parties p JOIN options o ON o.id=p.role_id WHERE p.project_id=? ${includeArchived ? '' : 'AND p.archived_at IS NULL'} ORDER BY (p.archived_at IS NOT NULL), p.name`, [projectId]);
export async function saveParty(projectId: string, p: { id?: string; name: string; role_id: string; phone?: string; note?: string }) {
  const n = p.name.trim();
  if (!n) throw new UserError('نام را بنویسید.');
  const dup = await db.one('SELECT 1 FROM parties WHERE project_id=? AND name=? AND archived_at IS NULL AND id<>?', [projectId, n, p.id ?? '']);
  if (dup) throw new UserError('این نام تکراری است.');
  if (p.id) await db.tx([S('UPDATE parties SET name=?, role_id=?, phone=?, note=? WHERE id=?', [n, p.role_id, p.phone || null, p.note || null, p.id])]);
  else { const id = uid(); await db.tx([S('INSERT INTO parties (id,project_id,name,role_id,phone,note) VALUES (?,?,?,?,?,?)', [id, projectId, n, p.role_id, p.phone || null, p.note || null])]); return id; }
  return p.id;
}
export async function archiveParty(p: Party, on: boolean) {
  if (on && !p.used) await db.tx([S('DELETE FROM parties WHERE id=?', [p.id])]);
  else await db.tx([S('UPDATE parties SET archived_at=? WHERE id=?', [on ? nowIso() : null, p.id])]); // E4
}

// ---------- آستانه‌های هوا ----------
export const getRules = async (projectId: string) =>
  (await db.one<WeatherRules>('SELECT cold_c,freeze_c,rain_mm,prob_bad,prob_warn,heat_c,wind_kmh FROM weather_rules WHERE project_id=?', [projectId])) ?? DEFAULT_RULES;
export async function saveRules(projectId: string, r: WeatherRules) {
  await db.tx([S(`INSERT INTO weather_rules (project_id,cold_c,freeze_c,rain_mm,prob_bad,prob_warn,heat_c,wind_kmh) VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(project_id) DO UPDATE SET cold_c=excluded.cold_c,freeze_c=excluded.freeze_c,rain_mm=excluded.rain_mm,prob_bad=excluded.prob_bad,prob_warn=excluded.prob_warn,heat_c=excluded.heat_c,wind_kmh=excluded.wind_kmh`,
    [projectId, r.cold_c, r.freeze_c, r.rain_mm, r.prob_bad, r.prob_warn, r.heat_c, r.wind_kmh])]);
}

// ---------- برنامه‌ی کار ----------
export async function listPlan(projectId: string): Promise<Stage[]> {
  const stages = await db.query<Omit<Stage, 'items'>>('SELECT * FROM plan_stages WHERE project_id=? ORDER BY sort', [projectId]);
  const items = await db.query<Stage['items'][number]>('SELECT i.* FROM plan_items i JOIN plan_stages s ON s.id=i.stage_id WHERE s.project_id=? ORDER BY i.sort', [projectId]);
  return stages.map((s) => ({ ...s, items: items.filter((i) => i.stage_id === s.id) }));
}
export async function loadTemplate(projectId: string) {
  const stages = await db.query<{ title: string; sort: number }>('SELECT title, sort FROM plan_stages WHERE project_id=?', [projectId]);
  const st = templateStmts(projectId, stages.map((s) => s.title), stages.length ? Math.max(...stages.map((s) => s.sort)) + 1 : 0);
  if (st.length) await db.tx(st);
  return st.length;
}
export async function saveStage(projectId: string, s: { id?: string; title: string }) {
  const t = s.title.trim();
  if (!t) throw new UserError('عنوان مرحله را بنویسید.');
  if (s.id) await db.tx([S('UPDATE plan_stages SET title=? WHERE id=?', [t, s.id])]);
  else {
    const m = await db.one<{ m: number }>('SELECT ifnull(max(sort),-1) m FROM plan_stages WHERE project_id=?', [projectId]);
    await db.tx([S('INSERT INTO plan_stages (id,project_id,title,sort) VALUES (?,?,?,?)', [uid(), projectId, t, m!.m + 1])]);
  }
}
export async function deleteStage(id: string) { await db.tx([S('DELETE FROM plan_stages WHERE id=?', [id])]); }
export async function saveItem(stageId: string, i: { id?: string; title: string; target_date?: string | null; note?: string | null }) {
  const t = i.title.trim();
  if (!t) throw new UserError('عنوان کار را بنویسید.'); // E19
  if (i.id) await db.tx([S('UPDATE plan_items SET title=?, target_date=?, note=?, stage_id=? WHERE id=?', [t, i.target_date || null, i.note || null, stageId, i.id])]);
  else {
    const m = await db.one<{ m: number }>('SELECT ifnull(max(sort),-1) m FROM plan_items WHERE stage_id=?', [stageId]);
    await db.tx([S('INSERT INTO plan_items (id,stage_id,title,target_date,note,sort) VALUES (?,?,?,?,?,?)', [uid(), stageId, t, i.target_date || null, i.note || null, m!.m + 1])]);
  }
}
export async function toggleItem(id: string, done: boolean) { await db.tx([S('UPDATE plan_items SET done_at=? WHERE id=?', [done ? nowIso() : null, id])]); }
export async function deleteItem(id: string) { await db.tx([S('DELETE FROM plan_items WHERE id=?', [id])]); }
export async function moveRow(table: 'plan_stages' | 'plan_items', a: { id: string; sort: number }, b: { id: string; sort: number }) {
  await db.tx([S(`UPDATE ${table} SET sort=? WHERE id=?`, [b.sort, a.id]), S(`UPDATE ${table} SET sort=? WHERE id=?`, [a.sort, b.id])]);
}
