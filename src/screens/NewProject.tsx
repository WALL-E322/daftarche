import { Check, ClipboardList, Copy, FileStack } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { COOP_TYPES, PLAN_TEMPLATE } from '../domain/defaults';
import { faNum, parseAmount, parseDecimal } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { createProject, listProjects } from '../repo/projects';
import { CitySearch, type City } from '../ui/CitySearch';
import { JalaliDate } from '../ui/JalaliDate';
import { Alert, Button, Card, Chips, ErrorText, Hint, Input, Label, cx } from '../ui/kit';
import { SharesEditor, rowBp, type ShareRow } from '../ui/SharesEditor';
import { TopBar } from '../ui/TopBar';
import { useToast } from '../ui/Toast';

export function NewProject() {
  const nav = useNavigate();
  const toast = useToast();
  const projects = useQ(['projects'], listProjects);
  const { run, error, busy } = useMut();
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [area, setArea] = useState('');
  const [start, setStart] = useState<string | null>(null);
  const [address, setAddress] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [listsFrom, setListsFrom] = useState<string>('default');
  const [rows, setRows] = useState<ShareRow[]>([
    { key: 'a', name: '', pctText: '', color: 0 }, { key: 'b', name: '', pctText: '', color: 1 },
  ]);
  const [template, setTemplate] = useState(true);
  const [err1, setErr1] = useState<string | null>(null);
  const [err2, setErr2] = useState<string | null>(null);

  const sources = projects.data ?? [];
  const budgetN = budget.trim() ? parseAmount(budget) : 0;
  const areaN = area.trim() ? parseDecimal(area) : null;
  const sum = rows.reduce((s, r) => s + (rowBp(r) || 0), 0);

  const next1 = () => {
    if (!name.trim()) return setErr1('نام پروژه را بنویسید.');
    if (Number.isNaN(budgetN)) return setErr1('برآورد را به تومان وارد کنید یا خالی بگذارید.');
    if (areaN !== null && (Number.isNaN(areaN) || areaN < 1 || areaN > 100000)) return setErr1('متراژ باید بین ۱ و ۱۰۰٬۰۰۰ متر باشد.');
    setErr1(null); setStep(2);
  };
  const next2 = () => {
    const names = rows.map((r) => r.name.trim());
    if (rows.length < 2) return setErr2('پروژه‌ی شراکتی حداقل دو شریک لازم دارد.');
    if (names.some((n) => !n)) return setErr2('نام همه‌ی شریک‌ها را بنویسید.');
    if (new Set(names).size !== names.length) return setErr2('نام شریک‌ها نباید تکراری باشد.');
    if (rows.some((r) => !(rowBp(r) > 0))) return setErr2('سهم هر شریک باید بیشتر از صفر باشد.');
    if (sum !== 10000) return setErr2(`جمع سهم‌ها ${faNum(sum / 100)}٪ است؛ باید دقیقاً ۱۰۰٪ باشد.`);
    setErr2(null); setStep(3);
  };
  const create = () => run(async () => {
    const id = await createProject({ name, budget: budgetN || 0, area_m2: areaN, start_date: start, address, city, listsFrom, withTemplate: template,
      partners: rows.map((r) => ({ name: r.name.trim(), share_bp: rowBp(r) })) });
    toast('پروژه ساخته شد. حالا اولین خرج را ثبت کنید.');
    nav(`/p/${id}/expenses`, { replace: true });
  });

  return (
    <div className="pb-32">
      <TopBar title="پروژه‌ی جدید" back={step === 1 ? '/' : undefined} sub={`قدم ${faNum(step)} از ۳`} />
      <div className="px-4">
        <div className="mb-2 flex gap-1.5" aria-hidden>{[1, 2, 3].map((s) => <div key={s} className={cx('h-1.5 flex-1 rounded-full', s <= step ? 'bg-brand' : 'bg-stone-200')} />)}</div>

        {step === 1 && (
          <>
            <Label htmlFor="pname">نام پروژه</Label>
            <Input id="pname" autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="مثلاً ۴ طبقه‌ی خیابان امام" invalid={!!err1 && !name.trim()} />
            <Label>نوع همکاری</Label>
            <div className="grid grid-cols-2 gap-2">
              {COOP_TYPES.map((c) => (
                <button key={c.id} type="button" aria-disabled={!c.enabled}
                  onClick={() => !c.enabled && toast('این نوع در نسخه‌ی بعد می‌آید.')}
                  className={cx('relative rounded-xl border-[1.5px] p-3 text-start', c.enabled ? 'border-brand bg-brand-soft' : 'border-line bg-white opacity-60')}>
                  <b className="block pe-12">{c.label}</b><span className="text-[13px] text-muted">{c.desc}</span>
                  {c.enabled ? <Check size={18} className="absolute end-2 top-2 text-brand" /> : <span className="absolute end-2 top-2 rounded-full bg-stone-200 px-2 text-[11px] text-stone-600">به‌زودی</span>}
                </button>
              ))}
            </div>
            <Label htmlFor="pbudget">برآورد کل هزینه (اختیاری)</Label>
            <Input id="pbudget" inputMode="numeric" value={budgetN && !Number.isNaN(budgetN) ? faNum(budgetN) : budget} onChange={(e) => setBudget(e.target.value)} placeholder="مثلاً ۸۰۰٬۰۰۰٬۰۰۰ تومان" />
            <Hint>وقتی خرج‌ها به برآورد نزدیک شد، خبرتان می‌کنیم.</Hint>
            <Label>شهر (برای پیش‌بینی هوا)</Label>
            <CitySearch value={city} onChange={setCity} />
            <details className="mt-4 rounded-xl bg-white p-3 shadow-card">
              <summary className="cursor-pointer font-medium">جزئیات بیشتر (اختیاری)</summary>
              <Label htmlFor="parea">متراژ کل (مترمربع)</Label><Input id="parea" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
              <Label>تاریخ شروع</Label><JalaliDate value={start} onChange={setStart} />
              <Label htmlFor="paddr">آدرس یا توضیح</Label><Input id="paddr" maxLength={120} value={address} onChange={(e) => setAddress(e.target.value)} />
            </details>
            <Label>فهرست‌ها (دسته‌ها، نقش‌ها، طرف‌حساب‌ها) از:</Label>
            <Chips label="منبع فهرست‌ها" value={listsFrom} onChange={setListsFrom}
              options={[{ id: 'default', label: <><FileStack size={16} />پیش‌فرض</> }, ...sources.map((p) => ({ id: p.id, label: <><Copy size={16} />کپی از «{p.name}»</> }))]} />
            {listsFrom !== 'default' && <Hint>دسته‌ها، نقش‌ها، دلیل‌های توقف، طرف‌حساب‌ها و آستانه‌های هوا کپی می‌شوند؛ خرج‌ها، شریک‌ها و برنامه نه. بعد از کپی دو پروژه مستقل‌اند.</Hint>}
            <ErrorText>{err1}</ErrorText>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="mt-4 text-lg font-bold">شریک‌ها و سهم هزینه</h2>
            <p className="mb-4 text-[15px] text-muted">هزینه‌ها به همین نسبت بین شریک‌ها تقسیم می‌شود. اگر سهم‌ها بعداً عوض شد، از تنظیمات پروژه «تغییر سهم از تاریخ…» را بزنید.</p>
            <SharesEditor rows={rows} onChange={setRows} />
            <ErrorText>{err2}</ErrorText>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="mt-4 text-lg font-bold">برنامه‌ی کار</h2>
            <p className="mb-4 text-[15px] text-muted">یک چک‌لیست ساده از مرحله‌های کار، تا چیزی فراموش نشود. بعداً هر چیزی را می‌توانید عوض کنید.</p>
            <div className="space-y-2">
              {[{ v: true, t: 'الگوی «ساختمان مسکونی کوچک»', d: `${faNum(PLAN_TEMPLATE.length)} مرحله، از مجوز تا تحویل` }, { v: false, t: 'خالی', d: 'خودم مرحله‌ها را می‌چینم' }].map((o) => (
                <button key={String(o.v)} type="button" onClick={() => setTemplate(o.v)} className={cx('flex w-full items-center gap-3 rounded-xl border-[1.5px] p-3.5 text-start', template === o.v ? 'border-brand bg-brand-soft' : 'border-line bg-white')}>
                  <ClipboardList className="text-brand" /><span className="flex-1"><b className="block">{o.t}</b><span className="text-[13px] text-muted">{o.d}</span></span>{template === o.v && <Check className="text-brand" />}
                </button>
              ))}
            </div>
            {template && <Card className="mt-3 text-sm leading-7 text-stone-600">{PLAN_TEMPLATE.map((s) => s.title).join(' · ')}</Card>}
            {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
          </>
        )}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[480px] gap-2 border-t border-line bg-surface px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        {step > 1 && <Button variant="outline" onClick={() => setStep(step - 1)}>قبلی</Button>}
        {step === 1 && <Button block onClick={next1}>بعدی</Button>}
        {step === 2 && <Button block onClick={next2} disabled={sum !== 10000 || rows.length < 2}>بعدی</Button>}
        {step === 3 && <Button block onClick={create} disabled={busy}>ساختن پروژه</Button>}
      </div>
    </div>
  );
}
