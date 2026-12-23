import { ArrowDown, ArrowUp, CalendarDays, Check, CloudSun, FileText, ListPlus, MapPin, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adviseDay, wmo, type Day } from '../domain/weather';
import { daysUntil, faNum, jalali, jalaliShort, todayISO, weekday } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { deleteItem, deleteStage, getRules, listOptions, listPlan, loadTemplate, moveRow, saveItem, saveStage, toggleItem } from '../repo/projects';
import { deleteLog, getForecast, listLogs, putForecast, saveLog, wxKey } from '../repo/site';
import type { PlanItem, Project, SiteLog, Stage } from '../repo/types';
import { JalaliDate } from '../ui/JalaliDate';
import { Alert, Bar, Button, Card, Chips, EmptyState, ErrorText, Input, Label, Segmented, Tag, cx } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useProject } from './ProjectLayout';
import { useQueryClient } from '@tanstack/react-query';

const TTL = 3 * 3600 * 1000;

// ---------- هوا: گرفتن و کش ----------
async function fetchForecast(p: Project): Promise<void> {
  const url = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: String(p.lat), longitude: String(p.lon), timezone: 'Asia/Tehran', forecast_days: '7', past_days: '7',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
  });
  const res = await fetch(url);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.daily) throw new Error(data?.reason || 'خطای سرویس هوا');
  const d = data.daily;
  const days: Day[] = d.time.map((t: string, i: number) => ({ date: t, code: d.weather_code[i], tmax: d.temperature_2m_max[i], tmin: d.temperature_2m_min[i], rain: d.precipitation_sum[i] ?? 0, prob: d.precipitation_probability_max[i] ?? null, wind: d.wind_speed_10m_max[i] ?? 0 }));
  await putForecast(wxKey(p.lat!, p.lon!), days);
}
function useForecast(p: Project) {
  const key = p.lat != null && p.lon != null ? wxKey(p.lat, p.lon) : null;
  const fc = useQ(['forecast', key], () => (key ? getForecast(key) : Promise.resolve(null)));
  const rules = useQ(['rules', p.id], () => getRules(p.id));
  const qc = useQueryClient();
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');
  const refresh = async (force = false) => {
    if (!key) return;
    const c = await getForecast(key);
    if (!force && c && Date.now() - new Date(c.fetchedAt).getTime() < TTL) return;
    setStatus('loading');
    try { await fetchForecast(p); setStatus('idle'); await qc.invalidateQueries({ queryKey: ['forecast', key] }); }
    catch { setStatus('error'); }
  };
  return { key, forecast: fc.data, rules: rules.data, status, refresh };
}
/** برچسب هشدار برای کارت خانه (فقط از کش، بدون اینترنت). */
export function useWeatherAlert(p: Project) {
  const key = p.lat != null && p.lon != null ? wxKey(p.lat, p.lon) : null;
  const fc = useQ(['forecast', key], () => (key ? getForecast(key) : Promise.resolve(null)));
  const rules = useQ(['rules', p.id], () => getRules(p.id));
  if (!fc.data || !rules.data) return '';
  const t = todayISO();
  const bad = fc.data.days.filter((d) => d.date >= t).slice(0, 2).find((d) => adviseDay(d, rules.data!).level === 'bad');
  return bad ? `${bad.date === t ? 'امروز' : 'فردا'}: ${wmo(bad.code)[1]}` : '';
}

export function WeatherToday() {
  const { project } = useProject();
  const { forecast, rules, refresh } = useForecast(project);
  useEffect(() => { refresh(false); }, [project.lat, project.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  if (project.lat == null) return (
    <Link to={`/p/${project.id}/settings`} className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-4 text-sm shadow-card">
      <CloudSun className="text-brand" /><span className="flex-1">برای دیدن هوای کارگاه و روز مناسب بتن‌ریزی، شهر پروژه را تعیین کنید.</span>
    </Link>
  );
  const d = forecast?.days.find((x) => x.date === todayISO());
  if (!d || !rules) return null;
  const a = adviseDay(d, rules);
  const [ic, label] = wmo(d.code);
  return (
    <Link to={`/p/${project.id}/site/weather`} className={cx('mt-3 flex items-center gap-3 rounded-2xl border-s-4 bg-white p-4 shadow-card', a.level === 'ok' ? 'border-success' : a.level === 'warn' ? 'border-warning' : 'border-danger')}>
      <span className="text-3xl" aria-hidden>{ic}</span>
      <span className="min-w-0 flex-1"><b>هوای امروز {project.city_name}</b><span className="block text-[13px] text-muted">{label} · {faNum(Math.round(d.tmin))}° تا {faNum(Math.round(d.tmax))}°{a.reasons[0] ? ` · ${a.reasons[0]}` : ''}</span></span>
      <Tag tone={a.level === 'ok' ? 'success' : a.level === 'warn' ? 'warning' : 'danger'}>{a.level === 'ok' ? 'مناسب' : a.level === 'warn' ? 'با احتیاط' : 'نامناسب'}</Tag>
    </Link>
  );
}

export function Site() {
  const [tab, setTab] = useState<'plan' | 'weather' | 'logs'>(location.hash.endsWith('/weather') ? 'weather' : 'plan');
  return (
    <div>
      <Segmented label="بخش کارگاه" value={tab} onChange={setTab} options={[{ id: 'plan', label: 'برنامه' }, { id: 'weather', label: 'هوا' }, { id: 'logs', label: 'گزارش روزانه' }]} />
      <div className="mt-4">{tab === 'plan' ? <Plan /> : tab === 'weather' ? <Weather /> : <Logs />}</div>
    </div>
  );
}

// ---------- برنامه‌ی کار ----------
function Plan() {
  const { project, closed } = useProject();
  const plan = useQ(['plan', project.id], () => listPlan(project.id));
  const { run, error, setError } = useMut();
  const toast = useToast();
  const [item, setItem] = useState<{ stage: Stage; item?: PlanItem } | null>(null);
  const [stage, setStage] = useState<{ id?: string; title: string } | null>(null);
  const [arrange, setArrange] = useState(false);
  if (!plan.data) return null;
  const all = plan.data.flatMap((s) => s.items);
  const done = all.filter((i) => i.done_at).length;
  const next = all.find((i) => !i.done_at);
  if (!plan.data.length) return (
    <EmptyState icon={<ListPlus size={30} />} title="برنامه‌ی کار خالی است" action={!closed && <div className="flex gap-2"><Button onClick={() => run(() => loadTemplate(project.id))}>بارگذاری الگو</Button><Button variant="soft" onClick={() => setStage({ title: '' })}>مرحله‌ی تازه</Button></div>}>
      یک چک‌لیست ساده از مرحله‌های ساخت، تا کاری فراموش نشود.
      <StageSheet value={stage} onClose={() => setStage(null)} />
    </EmptyState>
  );
  return (
    <div>
      <Card>
        <div className="flex items-baseline justify-between"><b>پیشرفت کل</b><span className="num font-bold text-brand" data-testid="plan-progress">{faNum(all.length ? Math.round((done / all.length) * 100) : 0)}٪</span></div>
        <div className="mt-2"><Bar value={all.length ? done / all.length : 0} /></div>
        <div className="mt-2 text-[13px] text-muted">{faNum(done)} از {faNum(all.length)} کار{next ? ` · کار بعدی: ${next.title}` : ' · همه انجام شد ✓'}</div>
      </Card>
      {!closed && <div className="mt-2 flex justify-end"><Button size="sm" variant={arrange ? 'soft' : 'ghost'} onClick={() => setArrange(!arrange)}>{arrange ? 'تمام شد' : 'ویرایش و مرتب‌سازی'}</Button></div>}
      {plan.data.map((s, si) => {
        const d = s.items.filter((i) => i.done_at).length;
        return (
          <section key={s.id} className="mt-4">
            <div className="mb-1.5 flex items-center gap-1 px-1">
              <h3 className="flex-1 font-bold">{s.title} <span className="text-[13px] font-normal text-muted">{faNum(d)}/{faNum(s.items.length)}</span></h3>
              {!closed && arrange && <>
                <IconBtn label="بالا" disabled={si === 0} onClick={() => run(() => moveRow('plan_stages', s, plan.data![si - 1]))}><ArrowUp size={16} /></IconBtn>
                <IconBtn label="پایین" disabled={si === plan.data!.length - 1} onClick={() => run(() => moveRow('plan_stages', s, plan.data![si + 1]))}><ArrowDown size={16} /></IconBtn>
                <IconBtn label="ویرایش مرحله" onClick={() => setStage({ id: s.id, title: s.title })}><Pencil size={16} /></IconBtn>
                <IconBtn label="حذف مرحله" onClick={() => { if (s.items.length && !confirm(`مرحله‌ی «${s.title}» با ${faNum(s.items.length)} کار حذف شود؟`)) return; run(() => deleteStage(s.id)); }}><Trash2 size={16} /></IconBtn>
              </>}
            </div>
            <Card className="divide-y divide-line px-2 py-0">
              {s.items.map((i, ii) => {
                const late = !i.done_at && i.target_date && daysUntil(i.target_date) < 0;
                return (
                  <div key={i.id} className="flex items-center gap-2 py-2">
                    <button type="button" role="checkbox" aria-checked={!!i.done_at} aria-label={i.title} disabled={closed} data-testid="plan-item"
                      onClick={() => run(async () => { await toggleItem(i.id, !i.done_at); if (!i.done_at) toast(`✓ ${i.title}`); })}
                      className={cx('grid size-7 shrink-0 place-items-center rounded-lg border-2 transition', i.done_at ? 'border-success bg-success text-white' : 'border-stone-300 bg-white')}>
                      {i.done_at && <Check size={16} strokeWidth={3} />}
                    </button>
                    <button type="button" disabled={closed} onClick={() => setItem({ stage: s, item: i })} className="min-w-0 flex-1 py-1 text-start">
                      <span className={cx('block truncate', i.done_at && 'text-muted line-through')}>{i.title}</span>
                      {(i.target_date || i.note) && <span className={cx('block truncate text-xs', late ? 'text-danger' : 'text-muted')}>{i.target_date ? `${late ? 'عقب‌افتاده · ' : ''}${jalaliShort(i.target_date)}` : ''}{i.note ? ` · ${i.note}` : ''}</span>}
                    </button>
                    {!closed && arrange && <div className="flex">
                      <IconBtn label="بالا" disabled={ii === 0} onClick={() => run(() => moveRow('plan_items', i, s.items[ii - 1]))}><ArrowUp size={14} /></IconBtn>
                      <IconBtn label="پایین" disabled={ii === s.items.length - 1} onClick={() => run(() => moveRow('plan_items', i, s.items[ii + 1]))}><ArrowDown size={14} /></IconBtn>
                    </div>}
                  </div>
                );
              })}
              {!closed && <button type="button" onClick={() => setItem({ stage: s })} className="flex w-full items-center gap-2 py-3 text-sm text-brand"><Plus size={16} />کار تازه</button>}
            </Card>
          </section>
        );
      })}
      {!closed && <div className="mt-4 flex gap-2">
        <Button variant="soft" onClick={() => setStage({ title: '' })}><Plus size={18} />مرحله‌ی تازه</Button>
        <Button variant="ghost" onClick={() => run(async () => { if (!confirm('مرحله‌های الگو که در برنامه نیستند اضافه شوند؟ هیچ کاری پاک نمی‌شود.')) return; const n = await loadTemplate(project.id); toast(n ? 'مرحله‌های تازه‌ی الگو اضافه شد' : 'همه‌ی مرحله‌های الگو از قبل هست'); })}>افزودن از الگو</Button>
      </div>}
      {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
      <StageSheet value={stage} onClose={() => setStage(null)} />
      <ItemSheet value={item} stages={plan.data} onClose={() => { setItem(null); setError(null); }} />
    </div>
  );
}
function IconBtn({ label, children, onClick, disabled }: { label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className="grid size-9 place-items-center rounded-full text-muted hover:bg-stone-100 disabled:opacity-25">{children}</button>;
}
function StageSheet({ value, onClose }: { value: { id?: string; title: string } | null; onClose: () => void }) {
  const { project } = useProject();
  const { run, error } = useMut();
  const [t, setT] = useState('');
  useEffect(() => setT(value?.title ?? ''), [value]);
  return (
    <Sheet open={!!value} onClose={onClose} title={value?.id ? 'ویرایش مرحله' : 'مرحله‌ی تازه'} footer={<Button block onClick={() => run(async () => { await saveStage(project.id, { id: value?.id, title: t }); onClose(); })}>ذخیره</Button>}>
      <Label htmlFor="stitle">عنوان مرحله</Label><Input id="stitle" autoFocus value={t} maxLength={40} onChange={(e) => setT(e.target.value)} placeholder="مثلاً سفت‌کاری" />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}
function ItemSheet({ value, stages, onClose }: { value: { stage: Stage; item?: PlanItem } | null; stages: Stage[]; onClose: () => void }) {
  const { run, error } = useMut();
  const [f, setF] = useState({ title: '', target_date: null as string | null, note: '', stage_id: '' });
  useEffect(() => { if (value) setF({ title: value.item?.title ?? '', target_date: value.item?.target_date ?? null, note: value.item?.note ?? '', stage_id: value.stage.id }); }, [value]);
  if (!value) return <Sheet open={false} onClose={onClose} title=""><div /></Sheet>;
  return (
    <Sheet open onClose={onClose} title={value.item ? 'ویرایش کار' : 'کار تازه'} footer={
      <div className="flex gap-2"><Button block onClick={() => run(async () => { await saveItem(f.stage_id, { id: value.item?.id, ...f }); onClose(); })}>ذخیره</Button>
        {value.item && <Button variant="danger" aria-label="حذف کار" onClick={() => run(async () => { await deleteItem(value.item!.id); onClose(); })}><Trash2 size={18} /></Button>}</div>}>
      <Label htmlFor="ititle">کار</Label><Input id="ititle" autoFocus value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثلاً بازدید ناظر" />
      <Label>مرحله</Label><Chips value={f.stage_id} onChange={(stage_id) => setF({ ...f, stage_id })} options={stages.map((s) => ({ id: s.id, label: s.title }))} />
      <Label>تاریخ هدف (اختیاری)</Label><JalaliDate value={f.target_date} onChange={(target_date) => setF({ ...f, target_date })} />
      {f.target_date && <Button variant="ghost" size="sm" onClick={() => setF({ ...f, target_date: null })}>برداشتن تاریخ</Button>}
      <Label htmlFor="inote">یادداشت</Label><Input id="inote" value={f.note} maxLength={120} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

// ---------- هوا ----------
function Weather() {
  const { project } = useProject();
  const { forecast, rules, status, refresh } = useForecast(project);
  useEffect(() => { refresh(false); }, [project.lat, project.lon]); // eslint-disable-line react-hooks/exhaustive-deps
  if (project.lat == null) return (
    <EmptyState icon={<MapPin size={30} />} title="شهر پروژه تعیین نشده" action={<Link to={`/p/${project.id}/settings`}><Button>تعیین شهر در تنظیمات</Button></Link>}>
      تا پیش‌بینی هوای ۷ روز آینده و روزهای مناسب بتن‌ریزی را ببینید.
    </EmptyState>
  );
  const t = todayISO();
  const days = (forecast?.days ?? []).filter((d) => d.date >= t);
  const offline = status === 'error';
  return (
    <div>
      <div className="mb-3 flex items-center gap-2"><MapPin size={18} className="text-brand" /><b>{project.city_name}</b><span className="text-sm text-muted">{project.city_region}</span>
        <Link to={`/p/${project.id}/settings`} className="ms-auto text-sm text-brand">آستانه‌ها</Link></div>
      {offline && <div className="mb-3"><Alert tone="warning">{navigator.onLine === false ? 'اینترنت وصل نیست.' : 'سرویس هوا جواب نداد.'} {forecast ? 'آخرین پیش‌بینی ذخیره‌شده نمایش داده می‌شود.' : 'وقتی وصل شدید دوباره امتحان کنید.'}</Alert></div>}
      {!forecast && status === 'loading' && <p className="py-8 text-center text-muted">در حال گرفتن پیش‌بینی…</p>}
      {forecast && rules && (() => {
        const best = days.find((d) => adviseDay(d, rules).level === 'ok');
        return (<>
          {best ? <Alert tone="success">نزدیک‌ترین روز مناسب بتن‌ریزی: <b>{best.date === t ? 'امروز' : `${weekday(best.date)} ${jalaliShort(best.date)}`}</b></Alert>
            : <Alert tone="danger">در ۷ روز آینده روز کاملاً مناسبی برای بتن‌ریزی پیدا نشد.</Alert>}
          <div className="mt-3 space-y-2">
            {days.map((d) => {
              const a = adviseDay(d, rules), [ic, label] = wmo(d.code);
              return (
                <Card key={d.date} className={cx('border-s-4', a.level === 'ok' ? 'border-success' : a.level === 'warn' ? 'border-warning' : 'border-danger')} data-testid="wx-day">
                  <div className="flex items-center gap-3">
                    <span className="w-10 text-center text-3xl" aria-hidden>{ic}</span>
                    <div className="min-w-0 flex-1">
                      <div><b>{d.date === t ? 'امروز' : weekday(d.date)}</b> <span className="text-sm text-muted">{jalaliShort(d.date)}</span></div>
                      <div className="text-[13px] text-stone-600">{label} · {faNum(Math.round(d.tmin))}° تا {faNum(Math.round(d.tmax))}°{d.prob != null ? ` · بارش ${faNum(d.prob)}٪` : ''} · باد {faNum(Math.round(d.wind))}</div>
                    </div>
                    <Tag tone={a.level === 'ok' ? 'success' : a.level === 'warn' ? 'warning' : 'danger'}>{a.level === 'ok' ? 'مناسب' : a.level === 'warn' ? 'با احتیاط' : 'نامناسب'}</Tag>
                  </div>
                  {a.reasons.length > 0 && <p className="mt-2 text-[13px] leading-6">{a.reasons.join(' · ')}</p>}
                </Card>
              );
            })}
          </div>
          <p className="mt-3 text-xs leading-6 text-muted">به‌روزرسانی: {jalali(forecast.fetchedAt.slice(0, 10))} {new Date(forecast.fetchedAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })} · منبع: Open-Meteo<br />قاعده‌ها سرانگشتی‌اند و در تنظیمات پروژه قابل تغییرند. تصمیم نهایی بتن‌ریزی با مهندس ناظر است.</p>
        </>);
      })()}
      <Button variant="soft" block className="mt-3" onClick={() => refresh(true)} disabled={status === 'loading'}><RefreshCw size={18} className={status === 'loading' ? 'animate-spin' : ''} />به‌روزرسانی پیش‌بینی</Button>
    </div>
  );
}

// ---------- گزارش روزانه ----------
const SKY: [string, string][] = [['☀️', 'صاف'], ['⛅', 'ابری'], ['🌧️', 'بارانی'], ['❄️', 'برفی'], ['💨', 'باد شدید']];
type Wx = { icon: string; label: string; tmin: number | null; tmax: number | null; source: 'auto' | 'manual' };
function Logs() {
  const { project, closed } = useProject();
  const logs = useQ(['logs', project.id], () => listLogs(project.id));
  const [edit, setEdit] = useState<{ log?: SiteLog } | null>(null);
  if (!logs.data) return null;
  const delays = logs.data.filter((l) => l.delayed);
  return (
    <div>
      {!closed && <Button block onClick={() => setEdit({})} data-testid="add-log"><Plus size={18} />گزارش امروز</Button>}
      {!logs.data.length ? <EmptyState icon={<FileText size={30} />} title="گزارشی ثبت نشده">هر روز در یک دقیقه بنویسید چند نفر سر کار بودند، چه کاری انجام شد و چه چیزی کار را عقب انداخت. هوای آن روز خودکار ضمیمه می‌شود.</EmptyState> : (
        <>
          {delays.length > 0 && <div className="mt-3"><Alert tone="warning">{faNum(delays.length)} روز کار متوقف یا کند شد{(() => { const w = delays.filter((l) => l.reason_label === 'هوا').length; return w ? ` (${faNum(w)} روز به‌خاطر هوا)` : ''; })()}.</Alert></div>}
          <Card className="mt-3 divide-y divide-line py-0">
            {logs.data.map((l) => {
              const w: Wx | null = l.weather_json ? JSON.parse(l.weather_json) : null;
              return (
                <button key={l.id} type="button" onClick={() => setEdit({ log: l })} disabled={closed} className="flex w-full items-start gap-3 py-3 text-start">
                  <span className="w-8 text-center text-2xl" aria-hidden>{w?.icon ?? '📝'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5"><b>{jalali(l.log_date)}</b>{l.delayed ? <Tag tone="danger">توقف: {l.reason_label ?? 'سایر'}</Tag> : null}</span>
                    <span className="block text-sm">{l.done || '—'}</span>
                    <span className="block text-xs text-muted">{faNum(l.workers)} نفر سر کار{w ? ` · ${w.label}${w.tmin != null ? ` ${faNum(w.tmin)}° تا ${faNum(w.tmax!)}°` : ''}` : ''}{l.issues ? ` · ${l.issues}` : ''}</span>
                  </span>
                </button>
              );
            })}
          </Card>
        </>
      )}
      <LogSheet value={edit} onClose={() => setEdit(null)} onDup={(id) => setEdit({ log: logs.data!.find((x) => x.id === id) })} />
    </div>
  );
}
function LogSheet({ value, onClose, onDup }: { value: { log?: SiteLog } | null; onClose: () => void; onDup: (id: string) => void }) {
  const { project } = useProject();
  const reasons = useQ(['options', project.id, 'delay_reason'], () => listOptions(project.id, 'delay_reason'));
  const { forecast } = useForecast(project);
  const { run, error, setError } = useMut();
  const toast = useToast();
  const [f, setF] = useState({ log_date: todayISO(), workers: '', done: '', issues: '', delayed: false, reason: '' });
  const [wx, setWx] = useState<Wx | null>(null);
  useEffect(() => {
    if (!value) return;
    const l = value.log;
    setError(null);
    setF({ log_date: l?.log_date ?? todayISO(), workers: l ? String(l.workers) : '', done: l?.done ?? '', issues: l?.issues ?? '', delayed: !!l?.delayed, reason: l?.delay_reason_id ?? reasons.data?.[0]?.id ?? '' });
    setWx(l?.weather_json ? JSON.parse(l.weather_json) : null);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const auto = (() => { const d = forecast?.days.find((x) => x.date === f.log_date); if (!d) return null; const [icon, label] = wmo(d.code); return { icon, label, tmin: Math.round(d.tmin), tmax: Math.round(d.tmax), source: 'auto' as const }; })();
  const shown = wx?.source === 'manual' ? wx : auto ?? wx;
  if (!value) return <Sheet open={false} onClose={onClose} title=""><div /></Sheet>;
  const save = () => run(async () => {
    try {
      await saveLog(project.id, { id: value.log?.id, log_date: f.log_date, workers: Number(f.workers.replace(/[^\d۰-۹]/g, '').replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)))) || 0,
        done: f.done, issues: f.issues, delayed: f.delayed ? 1 : 0, delay_reason_id: f.delayed ? f.reason : null, weather_json: shown ? JSON.stringify(shown) : null });
      toast('گزارش ذخیره شد'); onClose();
    } catch (e) {
      const m = (e as Error).message;
      if (m.startsWith('DUP:')) { toast('برای این روز گزارش دارید؛ همان باز شد.'); onDup(m.slice(4)); return; }
      throw e;
    }
  });
  return (
    <Sheet open onClose={onClose} title={value.log ? 'ویرایش گزارش' : 'گزارش روزانه‌ی کارگاه'} footer={
      <div className="flex gap-2"><Button block onClick={save}>ذخیره</Button>{value.log && <Button variant="danger" aria-label="حذف گزارش" onClick={() => run(async () => { await deleteLog(value.log!.id); onClose(); })}><Trash2 size={18} /></Button>}</div>}>
      <Label>تاریخ</Label><JalaliDate value={f.log_date} onChange={(d) => setF({ ...f, log_date: d ?? todayISO() })} maxToday shortcuts />
      <Label>هوای کارگاه</Label>
      <p className="mb-2 text-[13px] text-muted">{auto ? `از پیش‌بینی: ${auto.icon} ${auto.label} ${faNum(auto.tmin)}° تا ${faNum(auto.tmax)}°. اگر کارگاه فرق داشت، عوضش کنید.` : project.lat == null ? 'شهر پروژه تعیین نشده؛ خودتان انتخاب کنید.' : 'پیش‌بینی این روز ذخیره نشده؛ خودتان انتخاب کنید.'}</p>
      <Chips label="هوای کارگاه" value={shown?.label ?? null} onChange={(l) => { const s = SKY.find((x) => x[1] === l)!; setWx({ icon: s[0], label: s[1], tmin: auto?.tmin ?? null, tmax: auto?.tmax ?? null, source: 'manual' }); }}
        options={[...(auto && !SKY.some((s) => s[1] === auto.label) ? [{ id: auto.label, label: <>{auto.icon} {auto.label}</> }] : []), ...SKY.map(([i, l]) => ({ id: l, label: <>{i} {l}</> }))]} />
      <Label htmlFor="lw">چند نفر سر کار بودند؟</Label><Input id="lw" inputMode="numeric" value={f.workers} onChange={(e) => setF({ ...f, workers: e.target.value })} placeholder="۰" />
      <Label htmlFor="ld">چه کاری انجام شد؟</Label><Input id="ld" value={f.done} maxLength={140} onChange={(e) => setF({ ...f, done: e.target.value })} placeholder="مثلاً قالب‌بندی سقف دوم" />
      <Label htmlFor="li">مشکل یا چیزی که جا ماند</Label><Input id="li" value={f.issues} maxLength={140} onChange={(e) => setF({ ...f, issues: e.target.value })} placeholder="مثلاً میلگرد ۱۲ کم آمد" />
      <label className="mt-4 flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" className="size-5 accent-[#B45309]" checked={f.delayed} onChange={(e) => setF({ ...f, delayed: e.target.checked })} />امروز کار متوقف یا کند شد</label>
      {f.delayed && <Chips label="دلیل توقف" value={f.reason} onChange={(reason) => setF({ ...f, reason })} options={(reasons.data ?? []).map((r) => ({ id: r.id, label: r.label }))} />}
      <ErrorText>{error}</ErrorText>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted"><CalendarDays size={14} />{jalali(f.log_date)}</div>
    </Sheet>
  );
}
