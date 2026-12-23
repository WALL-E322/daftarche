import { CalendarClock, ChevronLeft, ListTodo } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar as RBar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis } from 'recharts';
import { PARTNER_COLORS } from '../domain/defaults';
import { addDays, daysUntil, faNum, jalaliShort, todayISO, toman } from '../lib/format';
import { useQ } from '../lib/q';
import { categoryTotals, listExpenses, weeklyTotals } from '../repo/money';
import { listPlan } from '../repo/projects';
import { Card, Ring, SectionTitle, Tag } from '../ui/kit';
import { useProject, useProjectData } from './ProjectLayout';
import { ExpenseTag } from './Expenses';
import { WeatherToday } from './Site';

const CHART = ['#B45309', '#0D9488', '#7C3AED', '#DB2777', '#2563EB', '#16A34A', '#57534E', '#EA580C'];

export function Summary() {
  const { project } = useProject();
  const { money } = useProjectData(project.id);
  const cats = useQ(['cat-totals', project.id], () => categoryTotals(project.id));
  const weekly = useQ(['weekly', project.id], () => weeklyTotals(project.id));
  const plan = useQ(['plan', project.id], () => listPlan(project.id));
  const exps = useQ(['expenses', project.id], () => listExpenses(project.id));
  if (!money) return null;
  const ratio = project.budget ? money.total / project.budget : 0;

  // ۸ هفته‌ی اخیر
  const weeks = Array.from({ length: 8 }, (_, i) => ({ start: addDays(todayISO(), -7 * (7 - i) - 6), end: addDays(todayISO(), -7 * (7 - i)), total: 0 }));
  for (const r of weekly.data ?? []) { const w = weeks.find((w) => r.spent_on >= w.start && r.spent_on <= w.end); if (w) w.total += r.amount; }
  const items = (plan.data ?? []).flatMap((s) => s.items.map((i) => ({ ...i, stage: s.title })));
  const next = items.find((i) => !i.done_at);
  const done = items.filter((i) => i.done_at).length;
  const cheques = (exps.data ?? []).filter((e) => e.method === 'cheque' && e.status === 'open').sort((a, b) => a.due_date!.localeCompare(b.due_date!)).slice(0, 3);

  return (
    <div>
      <Card className="relative overflow-hidden">
        <div className="text-sm text-muted">کل هزینه‌ها</div>
        <div className="num mt-0.5 text-[32px] font-bold leading-tight" data-testid="total">{toman(money.total)}</div>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-success-soft/60 p-2.5"><div className="text-muted">پرداخت‌شده</div><b className="num text-success">{toman(money.paid)}</b></div>
          <div className="rounded-xl bg-warning-soft/70 p-2.5"><div className="text-muted">چک و نسیه‌ی باز</div><b className="num text-warning">{toman(money.open)}</b></div>
        </div>
        {project.budget > 0 && (
          <div className="mt-4 flex items-center gap-3">
            <div className="relative grid place-items-center"><Ring value={ratio} size={58} /><span className="absolute text-xs font-bold">{faNum(Math.round(ratio * 100))}٪</span></div>
            <div className="text-sm">
              <div>از برآورد <b className="num">{toman(project.budget)}</b></div>
              {ratio > 1 ? <div className="font-medium text-danger">{toman(money.total - project.budget)} بیشتر از برآورد خرج شده</div>
                : ratio >= 0.9 ? <div className="font-medium text-warning">به سقف برآورد نزدیک شده‌اید</div>
                : <div className="text-muted">{toman(project.budget - money.total)} تا سقف برآورد</div>}
            </div>
          </div>
        )}
      </Card>

      <WeatherToday />

      {next && (
        <Link to={`/p/${project.id}/site`} className="mt-3 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><ListTodo size={22} /></span>
          <span className="min-w-0 flex-1">
            <span className="text-[13px] text-muted">کار بعدی · {next.stage}</span>
            <b className="block truncate" data-testid="next-item">{next.title}</b>
            <span className="text-[13px] text-muted">{faNum(done)} از {faNum(items.length)} کار انجام شده ({faNum(Math.round((done / items.length) * 100))}٪)</span>
          </span>
          {next.target_date && daysUntil(next.target_date) < 0 && <Tag tone="danger">عقب‌افتاده</Tag>}
          <ChevronLeft size={20} className="text-muted" />
        </Link>
      )}

      {cheques.length > 0 && (
        <>
          <SectionTitle action={<Link to={`/p/${project.id}/commitments`} className="text-sm text-brand">همه</Link>}>چک‌های پیش رو</SectionTitle>
          <Card className="space-y-2.5 py-3">
            {cheques.map((e) => (
              <div key={e.id} className="flex items-center gap-2"><CalendarClock size={18} className="text-cheque" /><span className="flex-1 truncate">{e.title}</span><ExpenseTag e={e} /><b className="num">{faNum(e.amount)}</b></div>
            ))}
          </Card>
        </>
      )}

      {(cats.data?.length ?? 0) > 0 && (
        <>
          <SectionTitle>هزینه به تفکیک دسته</SectionTitle>
          <Card className="flex items-center gap-3">
            <div className="h-36 w-36 shrink-0">
              <ResponsiveContainer><PieChart><Pie data={cats.data} dataKey="total" nameKey="label" innerRadius={42} outerRadius={66} paddingAngle={2} stroke="none" isAnimationActive={false}>
                {cats.data!.map((_, i) => <Cell key={i} fill={CHART[i % CHART.length]} />)}</Pie></PieChart></ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
              {cats.data!.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: CHART[i % CHART.length] }} /><span className="flex-1 truncate">{c.label}</span><span className="num text-muted">{faNum(Math.round((c.total / money.total) * 100))}٪</span></li>
              ))}
            </ul>
          </Card>
          <SectionTitle>خرج هفتگی (۸ هفته‌ی اخیر)</SectionTitle>
          <Card className="h-44 pb-1">
            <ResponsiveContainer>
              <BarChart data={weeks.map((w) => ({ name: jalaliShort(w.end), total: w.total }))} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#78716C', fontFamily: 'Vazirmatn' }} reversed />
                <RBar dataKey="total" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                  {weeks.map((_, i) => <Cell key={i} fill={i === 7 ? '#B45309' : '#E7C9A2'} />)}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </>
      )}

      {money.partners.length > 0 && (
        <>
          <SectionTitle action={<Link to={`/p/${project.id}/settle`} className="text-sm text-brand">تسویه</Link>}>شریک‌ها</SectionTitle>
          <Card className="space-y-2">
            {money.balances.map((b) => {
              const p = money.partners.find((x) => x.id === b.partnerId)!;
              return <div key={b.partnerId} className="flex items-center gap-2 text-sm"><span className="size-2.5 rounded-full" style={{ background: PARTNER_COLORS[p.color_index] }} /><span className="flex-1">{p.name}</span>
                <span className={b.balance >= 1 ? 'text-success' : b.balance <= -1 ? 'text-danger' : 'text-muted'}>{b.balance >= 1 ? `طلبکار ${toman(b.balance)}` : b.balance <= -1 ? `بدهکار ${toman(-b.balance)}` : 'بی‌حساب'}</span></div>;
            })}
          </Card>
        </>
      )}
      <p className="mt-4 text-center text-xs text-muted">به‌روز تا {jalaliShort(todayISO())}</p>
    </div>
  );
}
