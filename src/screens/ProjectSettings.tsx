import { toPng } from 'html-to-image';
import { AlertTriangle, Archive, CheckCircle2, Copy, ImageDown, Lock, LockOpen, Pencil, Plus, Trash2, XCircle } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { COOP_TYPES, START } from '../domain/defaults';
import { DEFAULT_RULES, RULE_RANGES, validateRules, type WeatherRules } from '../domain/weather';
import { faNum, jalali, parseAmount, parseDecimal, pctBp, toman, todayISO } from '../lib/format';
import { shareOrDownload } from '../lib/image';
import { useMut, useQ } from '../lib/q';
import { categoryTotals, countPaidInRange, moneyState, previewBalances } from '../repo/money';
import {
  addPartner, archiveParty, closeProject, deletePartner, deletePeriod, deleteProject, getProject, getRules, listOptions, listParties,
  renamePartner, reopenProject, saveParty, savePeriod, saveRules, setArchived, updateProject,
} from '../repo/projects';
import type { Party, PeriodRow, Project } from '../repo/types';
import { CitySearch } from '../ui/CitySearch';
import { JalaliDate } from '../ui/JalaliDate';
import { ListEditor } from '../ui/ListEditor';
import { Alert, Avatar, Button, Card, Chips, ErrorText, Hint, Input, Label, SectionTitle, Tag, cx } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { SharesEditor, rowBp, type ShareRow } from '../ui/SharesEditor';
import { useToast } from '../ui/Toast';
import { TopBar } from '../ui/TopBar';
import { SettlementCard, settlementText } from './Reports';

export function ProjectSettings() {
  const { id = '' } = useParams();
  const p = useQ(['project', id], () => getProject(id));
  if (!p.data) return null;
  const closed = !!p.data.closed_at;
  return (
    <div className="pb-16">
      <TopBar title="تنظیمات پروژه" sub={p.data.name} back={`/p/${id}`} />
      <div className="px-4">
        {closed && <Alert tone="info" icon={<Lock size={18} />}>پروژه بسته است؛ تنظیمات فقط‌خواندنی‌اند. برای تغییر، پایین صفحه «بازگشایی» را بزنید.</Alert>}
        <General p={p.data} disabled={closed} />
        <SectionTitle>نوع همکاری</SectionTitle>
        <Coop />
        <People p={p.data} disabled={closed} />
        <SectionTitle>فهرست‌ها</SectionTitle>
        <p className="mb-2 px-1 text-[13px] text-muted">مقدارهای فیلدها و فهرست‌های کشویی همین پروژه. مقدار در حال استفاده حذف نمی‌شود، بایگانی می‌شود.</p>
        <Label>دسته‌های هزینه</Label><ListEditor projectId={id} listKey="category" title="دسته‌ها" disabled={closed} />
        <Label>نقش افراد</Label><ListEditor projectId={id} listKey="party_role" title="نقش‌ها" disabled={closed} />
        <Label>دلیل‌های توقف کار</Label><ListEditor projectId={id} listKey="delay_reason" title="دلیل‌ها" disabled={closed} />
        <Rules projectId={id} disabled={closed} />
        <Closing p={p.data} />
      </div>
    </div>
  );
}

function General({ p, disabled }: { p: Project; disabled: boolean }) {
  const { run, error } = useMut();
  const toast = useToast();
  const [f, setF] = useState({ name: p.name, budget: p.budget ? faNum(p.budget) : '', area: p.area_m2 ? faNum(p.area_m2, { useGrouping: false }) : '', start: p.start_date, address: p.address ?? '' });
  const city = p.lat != null ? { name: p.city_name!, region: p.city_region ?? '', lat: p.lat, lon: p.lon! } : null;
  const save = () => run(async () => {
    if (!f.name.trim()) throw new Error('نام پروژه را بنویسید.');
    const budget = f.budget.trim() ? parseAmount(f.budget) : 0;
    if (Number.isNaN(budget)) throw new Error('برآورد را به تومان وارد کنید.');
    const area = f.area.trim() ? parseDecimal(f.area) : null;
    if (area !== null && (Number.isNaN(area) || area < 1 || area > 100000)) throw new Error('متراژ باید بین ۱ و ۱۰۰٬۰۰۰ باشد.');
    await updateProject(p.id, { name: f.name.trim(), budget, area_m2: area, start_date: f.start, address: f.address || null });
    toast('ذخیره شد');
  });
  return (
    <>
      <SectionTitle>اطلاعات اصلی</SectionTitle>
      <Card>
        <fieldset disabled={disabled}>
          <Label htmlFor="sname">نام پروژه</Label><Input id="sname" value={f.name} maxLength={60} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Label htmlFor="sbudget">برآورد کل هزینه (تومان)</Label>
          <Input id="sbudget" inputMode="numeric" value={f.budget} onChange={(e) => { const n = parseAmount(e.target.value); setF({ ...f, budget: Number.isNaN(n) ? e.target.value : faNum(n) }); }} />
          <Label>شهر</Label>
          <CitySearch value={city} onChange={(c) => run(() => updateProject(p.id, { city_name: c?.name ?? null, city_region: c?.region ?? null, lat: c?.lat ?? null, lon: c?.lon ?? null }))} />
          <Label htmlFor="sarea">متراژ کل (مترمربع)</Label><Input id="sarea" inputMode="decimal" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
          <Label>تاریخ شروع</Label><JalaliDate value={f.start} onChange={(start) => setF({ ...f, start })} />
          <Label htmlFor="saddr">آدرس یا توضیح</Label><Input id="saddr" value={f.address} maxLength={120} onChange={(e) => setF({ ...f, address: e.target.value })} />
          <ErrorText>{error}</ErrorText>
          {!disabled && <Button className="mt-4" block onClick={save}>ذخیره‌ی اطلاعات</Button>}
        </fieldset>
      </Card>
    </>
  );
}

function Coop() {
  const toast = useToast();
  return (
    <div className="grid grid-cols-2 gap-2">
      {COOP_TYPES.map((c) => (
        <button key={c.id} type="button" aria-disabled={!c.enabled} onClick={() => !c.enabled && toast('این نوع در نسخه‌ی بعد می‌آید.')}
          className={cx('relative rounded-xl border-[1.5px] p-3 text-start', c.enabled ? 'border-brand bg-brand-soft' : 'border-line bg-white opacity-60')}>
          <b className="block pe-12">{c.label}</b><span className="text-[13px] text-muted">{c.desc}</span>
          {!c.enabled && <span className="absolute end-2 top-2 rounded-full bg-stone-200 px-2 text-[11px] text-stone-600">به‌زودی</span>}
        </button>
      ))}
    </div>
  );
}

function People({ p, disabled }: { p: Project; disabled: boolean }) {
  const money = useQ(['money', p.id], () => moneyState(p.id));
  const parties = useQ(['parties', p.id, 'all'], () => listParties(p.id, true));
  const { run, error } = useMut();
  const toast = useToast();
  const [period, setPeriod] = useState<PeriodRow | 'new' | null>(null);
  const [partner, setPartner] = useState<{ id?: string; name: string } | null>(null);
  const [party, setParty] = useState<Party | 'new' | null>(null);
  if (!money.data) return null;
  const { partners, periods } = money.data;
  const pname = (id: string) => partners.find((x) => x.id === id)?.name ?? '';
  return (
    <>
      <SectionTitle>شریک‌ها</SectionTitle>
      <Card className="divide-y divide-line px-3 py-0">
        {partners.map((pt) => (
          <div key={pt.id} className="flex items-center gap-2 py-2.5">
            <Avatar name={pt.name} color={pt.color_index} size={34} /><span className="flex-1 font-medium">{pt.name}</span>
            {!disabled && <>
              <button aria-label={`تغییر نام ${pt.name}`} onClick={() => setPartner({ id: pt.id, name: pt.name })} className="grid size-9 place-items-center rounded-full text-muted"><Pencil size={16} /></button>
              <button aria-label={`حذف ${pt.name}`} onClick={() => run(() => deletePartner(p.id, pt.id))} className="grid size-9 place-items-center rounded-full text-muted"><Trash2 size={16} /></button>
            </>}
          </div>
        ))}
        {!disabled && <button onClick={() => setPartner({ name: '' })} className="flex w-full items-center gap-2 py-3 text-sm text-brand"><Plus size={16} />شریک تازه</button>}
      </Card>
      {error && <div className="mt-2"><Alert tone="danger">{error}</Alert></div>}

      <SectionTitle action={!disabled && <Button size="sm" variant="ghost" onClick={() => setPeriod('new')}><Plus size={16} />تغییر سهم از تاریخ…</Button>}>دوره‌های سهم</SectionTitle>
      <div className="space-y-2">
        {periods.map((per) => (
          <Card key={per.id} className="flex items-center gap-2" data-testid="period">
            <div className="flex-1">
              <b>{per.effective_from === START ? 'از ابتدای پروژه' : `از ${jalali(per.effective_from)}`}</b>
              <div className="text-sm text-muted">{Object.entries(per.shares).filter(([, v]) => v > 0).map(([k, v]) => `${pname(k)} ${pctBp(v)}`).join(' · ')}</div>
            </div>
            {!disabled && <Button size="sm" variant="outline" onClick={() => setPeriod(per)}>ویرایش</Button>}
          </Card>
        ))}
      </div>
      <Hint>هر خرج با سهم دوره‌ای حساب می‌شود که تاریخ خریدش در آن است.</Hint>

      <SectionTitle>طرف‌حساب‌ها</SectionTitle>
      <Card className="divide-y divide-line px-3 py-0">
        {(parties.data ?? []).filter((x) => !x.archived_at).map((x) => (
          <button key={x.id} disabled={disabled} onClick={() => setParty(x)} className="flex w-full items-center gap-2 py-2.5 text-start">
            <span className="flex-1"><b>{x.name}</b><span className="block text-[13px] text-muted">{x.role_label}{x.phone ? ` · ${x.phone}` : ''}</span></span>
            {x.used ? <span className="text-xs text-muted">{faNum(x.used)} خرج</span> : null}
          </button>
        ))}
        {!disabled && <button onClick={() => setParty('new')} className="flex w-full items-center gap-2 py-3 text-sm text-brand"><Plus size={16} />طرف‌حساب تازه (فروشنده، اکیپ، کارگر…)</button>}
      </Card>
      {(parties.data ?? []).some((x) => x.archived_at) && (
        <div className="mt-2 flex flex-wrap gap-1.5 text-sm text-muted">بایگانی‌شده: {(parties.data ?? []).filter((x) => x.archived_at).map((x) =>
          <button key={x.id} disabled={disabled} onClick={() => run(() => archiveParty(x, false))}><Tag>{x.name}</Tag></button>)}</div>
      )}

      <PartnerSheet value={partner} projectId={p.id} onClose={() => setPartner(null)} />
      <PartySheet value={party} projectId={p.id} onClose={() => setParty(null)} onArchived={(n) => toast(n)} />
      <PeriodSheet value={period} p={p} periods={periods} partners={partners} onClose={() => setPeriod(null)} />
    </>
  );
}

function PartnerSheet({ value, projectId, onClose }: { value: { id?: string; name: string } | null; projectId: string; onClose: () => void }) {
  const { run, error, setError } = useMut();
  const [n, setN] = useState('');
  useEffect(() => { setN(value?.name ?? ''); setError(null); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={!!value} onClose={onClose} title={value?.id ? 'تغییر نام شریک' : 'شریک تازه'} footer={<Button block onClick={() => run(async () => { if (value?.id) await renamePartner(value.id, n); else await addPartner(projectId, n); onClose(); })}>ذخیره</Button>}>
      <Label htmlFor="ptname">نام</Label><Input id="ptname" autoFocus value={n} maxLength={30} onChange={(e) => setN(e.target.value)} />
      {!value?.id && <Hint>شریک تازه در همه‌ی دوره‌ها سهم صفر دارد. برای دادن سهم، «تغییر سهم از تاریخ…» را بزنید.</Hint>}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

function PartySheet({ value, projectId, onClose, onArchived }: { value: Party | 'new' | null; projectId: string; onClose: () => void; onArchived: (s: string) => void }) {
  const roles = useQ(['options', projectId, 'party_role'], () => listOptions(projectId, 'party_role'));
  const { run, error, setError } = useMut();
  const [f, setF] = useState({ name: '', role_id: '', phone: '', note: '' });
  useEffect(() => {
    setError(null);
    if (value && value !== 'new') setF({ name: value.name, role_id: value.role_id, phone: value.phone ?? '', note: value.note ?? '' });
    else setF({ name: '', role_id: roles.data?.[0]?.id ?? '', phone: '', note: '' });
  }, [value, roles.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const editing = value && value !== 'new' ? value : null;
  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? 'ویرایش طرف‌حساب' : 'طرف‌حساب تازه'} footer={
      <div className="flex gap-2"><Button block onClick={() => run(async () => { await saveParty(projectId, { id: editing?.id, ...f }); onClose(); })}>ذخیره</Button>
        {editing && <Button variant="danger" onClick={() => run(async () => { await archiveParty(editing, true); onClose(); onArchived(editing.used ? `«${editing.name}» بایگانی شد؛ روی خرج‌های قبلی می‌ماند` : `«${editing.name}» حذف شد`); })} aria-label="بایگانی"><Archive size={18} /></Button>}</div>}>
      <Label htmlFor="pyname">نام</Label><Input id="pyname" autoFocus value={f.name} maxLength={40} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلاً مصالح‌فروشی رضایی" />
      <Label>نقش</Label><Chips value={f.role_id} onChange={(role_id) => setF({ ...f, role_id })} options={(roles.data ?? []).map((r) => ({ id: r.id, label: r.label }))} />
      <Label htmlFor="pyphone">تلفن (اختیاری)</Label><Input id="pyphone" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      <Label htmlFor="pynote">یادداشت (اختیاری)</Label><Input id="pynote" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

function PeriodSheet({ value, p, periods, partners, onClose }: { value: PeriodRow | 'new' | null; p: Project; periods: PeriodRow[]; partners: { id: string; name: string; color_index: number }[]; onClose: () => void }) {
  const { run, error, setError } = useMut();
  const toast = useToast();
  const [date, setDate] = useState<string | null>(todayISO());
  const [rows, setRows] = useState<ShareRow[]>([]);
  const [preview, setPreview] = useState<{ name: string; before: number; after: number }[] | null>(null);
  const [affected, setAffected] = useState(0);
  const editing = value && value !== 'new' ? value : null;
  const isFirst = editing?.effective_from === START;
  useEffect(() => {
    if (!value) return;
    setError(null); setPreview(null);
    const base = editing ?? periods[periods.length - 1];
    setDate(editing ? editing.effective_from : todayISO());
    setRows(partners.map((pt) => ({ key: pt.id, name: pt.name, color: pt.color_index, fixedName: true, pctText: faNum((base.shares[pt.id] ?? 0) / 100, { useGrouping: false, maximumFractionDigits: 2 }) })));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const shares = Object.fromEntries(rows.map((r) => [r.key, rowBp(r) || 0]));
  const nextPeriods = () => {
    const eff = isFirst ? START : date!;
    const others = periods.filter((x) => x.id !== editing?.id).map((x) => ({ effective_from: x.effective_from, shares: x.shares }));
    return [...others, { effective_from: eff, shares }];
  };
  const check = () => run(async () => {
    if (!isFirst && !date) throw new Error('تاریخ شروع این دوره را انتخاب کنید.');
    const before = await previewBalances(p.id, periods);
    const after = await previewBalances(p.id, nextPeriods());
    const eff = isFirst ? START : date!;
    const later = [...periods.map((x) => x.effective_from), eff].filter((x) => x > eff).sort()[0] ?? null;
    setAffected(await countPaidInRange(p.id, eff, later));
    setPreview(partners.map((pt) => ({ name: pt.name, before: before.find((b) => b.partnerId === pt.id)!.balance, after: after.find((b) => b.partnerId === pt.id)!.balance })));
  });
  const save = () => run(async () => {
    await savePeriod(p.id, { id: editing?.id, effective_from: isFirst ? START : date!, shares });
    toast('سهم‌ها ذخیره شد؛ تسویه از نو حساب شد'); onClose();
  });
  const fmt = (b: number) => (b >= 1 ? `طلبکار ${toman(b)}` : b <= -1 ? `بدهکار ${toman(-b)}` : 'بی‌حساب');
  return (
    <Sheet open={!!value} onClose={onClose} title={editing ? 'ویرایش دوره‌ی سهم' : 'تغییر سهم از تاریخ…'} footer={
      <div className="flex gap-2">
        {preview ? <Button block onClick={save} data-testid="period-save">تایید و ذخیره</Button> : <Button block onClick={check} disabled={Object.values(shares).reduce((a, b) => a + b, 0) !== 10000}>بعدی: دیدن اثر</Button>}
        {editing && !isFirst && <Button variant="danger" aria-label="حذف دوره" onClick={() => run(async () => { await deletePeriod(editing.id); toast('دوره حذف شد'); onClose(); })}><Trash2 size={18} /></Button>}
      </div>}>
      {isFirst ? <p className="text-[15px]">دوره‌ی اول: <b>از ابتدای پروژه</b></p> : <><Label>از تاریخ</Label><JalaliDate value={date} onChange={(d) => { setDate(d); setPreview(null); }} /></>}
      <Label>سهم هر شریک در این دوره</Label>
      <SharesEditor rows={rows} onChange={(r) => { setRows(r); setPreview(null); }} allowAdd={false} allowRemove={false} />
      {preview && (
        <div className="mt-4">
          <Alert tone="warning" icon={<AlertTriangle size={18} />}>تسویه‌ی {faNum(affected)} خرج پرداخت‌شده با سهم تازه حساب می‌شود.</Alert>
          <Card className="mt-2 space-y-1.5 text-sm">
            {preview.map((x) => <div key={x.name} className="flex gap-2"><b className="w-20 truncate">{x.name}</b><span className="flex-1 text-muted">{fmt(x.before)}</span><span>←</span><span className="flex-1 font-medium">{fmt(x.after)}</span></div>)}
          </Card>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

function Rules({ projectId, disabled }: { projectId: string; disabled: boolean }) {
  const rules = useQ(['rules', projectId], () => getRules(projectId));
  const { run } = useMut();
  const toast = useToast();
  const [f, setF] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { if (rules.data) setF(Object.fromEntries(Object.entries(rules.data).map(([k, v]) => [k, faNum(v, { useGrouping: false, maximumFractionDigits: 1 })]))); }, [rules.data]);
  const save = (r?: WeatherRules) => {
    const v = r ?? (Object.fromEntries(Object.keys(RULE_RANGES).map((k) => [k, parseDecimal(f[k] ?? '')])) as WeatherRules);
    const e = validateRules(v);
    setErr(e);
    if (e) return;
    run(async () => { await saveRules(projectId, v); toast('آستانه‌ها ذخیره شد'); });
  };
  return (
    <>
      <SectionTitle>آستانه‌های هوا</SectionTitle>
      <Card>
        <fieldset disabled={disabled} className="space-y-2">
          {(Object.keys(RULE_RANGES) as (keyof WeatherRules)[]).map((k) => (
            <div key={k} className="flex items-center gap-2">
              <label htmlFor={`r-${k}`} className="flex-1 text-sm">{RULE_RANGES[k][2]}<span className="block text-xs text-muted">{faNum(RULE_RANGES[k][0])} تا {faNum(RULE_RANGES[k][1])} · پیش‌فرض {faNum(DEFAULT_RULES[k])}</span></label>
              <div className="w-24 shrink-0"><Input id={`r-${k}`} inputMode="decimal" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} className="text-center" /></div>
            </div>
          ))}
          <ErrorText>{err}</ErrorText>
          {!disabled && <div className="flex gap-2 pt-2"><Button block onClick={() => save()}>ذخیره</Button><Button variant="outline" onClick={() => save(DEFAULT_RULES)}>بازگشت به پیش‌فرض</Button></div>}
        </fieldset>
      </Card>
    </>
  );
}

function Closing({ p }: { p: Project }) {
  const nav = useNavigate();
  const money = useQ(['money', p.id], () => moneyState(p.id));
  const cats = useQ(['cat-totals', p.id], () => categoryTotals(p.id));
  const { run, error } = useMut();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [confirmName, setConfirmName] = useState<null | 'reopen' | 'delete'>(null);
  const [typed, setTyped] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  const m = money.data;
  if (!m) return null;
  const closed = !!p.closed_at;
  const okCommit = m.openCount === 0, okBalance = m.transfers.length === 0;
  const shareFinal = async () => {
    const url = await toPng(ref.current!, { pixelRatio: 2, cacheBust: true });
    await shareOrDownload(await (await fetch(url)).blob(), `gozaresh-nahayi-${todayISO()}.png`);
  };
  const copyFinal = async () => { try { await navigator.clipboard.writeText(settlementText(p, m, cats.data ?? [], true)); toast('متن گزارش نهایی کپی شد'); } catch { toast('کپی نشد'); } };
  const Check = ({ ok, children }: { ok: boolean; children: ReactNode }) => <div className="flex items-start gap-2 py-1.5">{ok ? <CheckCircle2 size={20} className="text-success" /> : <XCircle size={20} className="text-danger" />}<div className="flex-1">{children}</div></div>;
  return (
    <>
      <SectionTitle>پایان پروژه</SectionTitle>
      <Card className="space-y-2">
        {closed ? (
          <>
            <p className="text-[15px]"><Lock size={16} className="inline" /> بسته شده در {jalali(p.closed_at!.slice(0, 10))}{p.closing_note ? ` · ${p.closing_note}` : ''}</p>
            <div className="grid grid-cols-2 gap-2"><Button variant="soft" onClick={shareFinal}><ImageDown size={18} />گزارش نهایی</Button><Button variant="outline" onClick={copyFinal}><Copy size={18} />متن گزارش</Button></div>
            <Button variant="outline" block onClick={() => { setTyped(''); setConfirmName('reopen'); }}><LockOpen size={18} />بازگشایی پروژه</Button>
          </>
        ) : (
          <>
            <Button block onClick={() => setOpen(true)} data-testid="close-project"><Lock size={18} />بستن پروژه</Button>
            <Button variant="outline" block onClick={() => run(async () => { await setArchived(p.id, !p.archived_at); toast(p.archived_at ? 'از بایگانی درآمد' : 'بایگانی شد'); })}><Archive size={18} />{p.archived_at ? 'خارج کردن از بایگانی' : 'بایگانی پروژه'}</Button>
          </>
        )}
        <Button variant="danger" block onClick={() => { setTyped(''); setConfirmName('delete'); }}><Trash2 size={18} />حذف پروژه</Button>
      </Card>

      <Sheet open={open} onClose={() => setOpen(false)} title="بستن پروژه" footer={
        <Button block variant={okCommit && okBalance ? 'primary' : 'danger'} onClick={() => run(async () => { await closeProject(p.id, note); setOpen(false); toast('پروژه بسته شد؛ گزارش نهایی آماده است'); })} data-testid="confirm-close">
          {okCommit && okBalance ? 'بستن پروژه' : 'با همین وضعیت ببند'}
        </Button>}>
        <p className="mb-2 text-[15px] text-muted">بعد از بستن، پروژه فقط‌خواندنی می‌شود و گزارش نهایی ساخته می‌شود.</p>
        <Card>
          <Check ok={okCommit}>{okCommit ? 'تعهد باز نمانده' : <>{faNum(m.openCount)} چک یا نسیه‌ی باز ({toman(m.open)}) <button className="text-brand" onClick={() => nav(`/p/${p.id}/commitments`)}>دیدن</button></>}</Check>
          <Check ok={okBalance}>{okBalance ? 'حساب همه‌ی شریک‌ها صاف است' : <>{faNum(m.transfers.length)} انتقال تسویه مانده <button className="text-brand" onClick={() => nav(`/p/${p.id}/settle`)}>دیدن</button></>}</Check>
        </Card>
        {!(okCommit && okBalance) && <div className="mt-3"><Alert tone="danger">موارد باز در گزارش نهایی با عنوان «باز ماند» می‌آیند.</Alert></div>}
        <Label htmlFor="cnote">یادداشت پایانی (اختیاری)</Label><Input id="cnote" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} />
        <ErrorText>{error}</ErrorText>
      </Sheet>

      <Sheet open={!!confirmName} onClose={() => setConfirmName(null)} title={confirmName === 'delete' ? 'حذف پروژه' : 'بازگشایی پروژه'} footer={
        <Button block variant={confirmName === 'delete' ? 'danger' : 'primary'} disabled={typed.trim() !== p.name}
          onClick={() => run(async () => { if (confirmName === 'delete') { await deleteProject(p.id); nav('/', { replace: true }); toast('پروژه حذف شد'); } else { await reopenProject(p.id); setConfirmName(null); toast('پروژه بازگشایی شد'); } })}>
          {confirmName === 'delete' ? 'برای همیشه حذف کن' : 'بازگشایی'}
        </Button>}>
        <p className="text-[15px]">{confirmName === 'delete' ? 'همه‌ی خرج‌ها، تسویه‌ها، برنامه و گزارش‌های این پروژه برای همیشه پاک می‌شود.' : 'بعد از بازگشایی همه‌چیز دوباره قابل ویرایش است.'} برای تایید، نام پروژه را بنویسید:</p>
        <p className="mt-2 font-bold">{p.name}</p>
        <Input className="mt-2" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label="نام پروژه برای تایید" />
      </Sheet>
      {createPortal(<div style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden><SettlementCard ref={ref} p={p} m={m} final /></div>, document.body)}
    </>
  );
}
