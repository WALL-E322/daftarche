import { forwardRef } from 'react';
import { PARTNER_COLORS, START } from '../domain/defaults';
import { faNum, jalali, pctBp, todayISO, toman } from '../lib/format';
import type { MoneyState } from '../repo/money';
import type { Project } from '../repo/types';

/** متن خلاصه برای پیام‌رسان. */
export function settlementText(p: Project, m: MoneyState, cats: { label: string; total: number }[], final = false) {
  const name = (id: string) => m.partners.find((x) => x.id === id)?.name ?? '';
  const L: string[] = [final ? `📕 گزارش نهایی: ${p.name}` : `📒 ${p.name}`, `تا ${jalali(todayISO())}`, '', `کل هزینه‌ها: ${toman(m.total)}`, `پرداخت‌شده: ${toman(m.paid)}`];
  if (m.open) L.push(`چک و نسیه‌ی باز: ${toman(m.open)}`);
  if (p.budget) L.push(`برآورد: ${toman(p.budget)} (${m.total > p.budget ? 'بیشتر' : 'کمتر'} ${toman(Math.abs(p.budget - m.total))})`);
  if (cats.length) { L.push('', 'به تفکیک دسته:'); for (const c of cats) L.push(`• ${c.label}: ${toman(c.total)}`); }
  L.push('', 'سهم هر نفر:');
  for (const b of m.balances) {
    const w = b.balance >= 1 ? `طلبکار ${toman(b.balance)}` : b.balance <= -1 ? `بدهکار ${toman(-b.balance)}` : 'بی‌حساب';
    L.push(`• ${name(b.partnerId)}: سهم ${toman(b.fair)}، پرداخت ${toman(b.paid)}، ${w}`);
  }
  if (m.periods.length > 1) {
    L.push('', 'دوره‌های سهم:');
    for (const per of m.periods) L.push(`• ${per.effective_from === START ? 'از ابتدا' : 'از ' + jalali(per.effective_from)}: ${Object.entries(per.shares).filter(([, v]) => v > 0).map(([k, v]) => `${name(k)} ${pctBp(v)}`).join('، ')}`);
  }
  if (m.transfers.length) { L.push('', final ? 'باز ماند (تسویه نشده):' : 'برای صاف شدن حساب:'); for (const t of m.transfers) L.push(`• ${name(t.from)} ← به ${name(t.to)}: ${toman(t.amount)}`); }
  else L.push('', 'حساب همه صاف است ✓');
  if (m.settlements.length) { L.push('', 'تسویه‌های انجام‌شده:'); for (const s of m.settlements) L.push(`• ${jalali(s.paid_on)}: ${name(s.from_partner_id)} ← ${name(s.to_partner_id)}، ${toman(s.amount)}`); }
  if (final && p.closing_note) L.push('', `یادداشت پایانی: ${p.closing_note}`);
  return L.join('\n');
}

/** کارت تصویری (برای html-to-image). عرض ثابت ۴۰۰ پیکسل. */
export const SettlementCard = forwardRef<HTMLDivElement, { p: Project; m: MoneyState; final?: boolean; openItems?: number }>(function SettlementCard({ p, m, final, openItems }, ref) {
  const name = (id: string) => m.partners.find((x) => x.id === id);
  return (
    <div ref={ref} dir="rtl" style={{ width: 400, fontFamily: 'Vazirmatn' }} className="bg-surface p-5 text-ink">
      <div className="rounded-2xl bg-brand p-4 text-white">
        <div className="text-sm opacity-80">{final ? 'گزارش نهایی پروژه' : 'خلاصه‌ی تسویه'} · دفترچه‌ی ساخت</div>
        <div className="mt-1 text-xl font-bold">{p.name}</div>
        <div className="text-sm opacity-80">{jalali(final && p.closed_at ? p.closed_at.slice(0, 10) : todayISO())}</div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-white p-3"><div className="text-muted">کل هزینه</div><b>{toman(m.total)}</b></div>
        <div className="rounded-xl bg-white p-3"><div className="text-muted">پرداخت‌شده</div><b>{toman(m.paid)}</b></div>
      </div>
      <div className="mt-3 space-y-2 rounded-xl bg-white p-3 text-sm">
        {m.balances.map((b) => { const pt = name(b.partnerId)!; return (
          <div key={b.partnerId} className="flex items-center gap-2">
            <span className="inline-block size-3 rounded-full" style={{ background: PARTNER_COLORS[pt.color_index] }} /><b className="flex-1">{pt.name}</b>
            <span className="text-muted">سهم {faNum(Math.round(b.fair))}</span>
            <b style={{ color: b.balance >= 1 ? '#15803D' : b.balance <= -1 ? '#B91C1C' : '#78716C' }}>{b.balance >= 1 ? `+${faNum(Math.round(b.balance))}` : b.balance <= -1 ? `−${faNum(Math.round(-b.balance))}` : 'صاف'}</b>
          </div>); })}
      </div>
      <div className="mt-3 rounded-xl bg-white p-3 text-sm">
        {m.transfers.length ? m.transfers.map((t, i) => (
          <div key={i} className="flex items-center gap-2 py-1"><b>{name(t.from)?.name}</b><span className="text-muted">←</span><span className="flex-1">به <b>{name(t.to)?.name}</b></span><b>{toman(t.amount)}</b></div>
        )) : <div className="text-center font-bold text-success">حساب همه صاف است ✓</div>}
      </div>
      {final && (m.open > 0 || (openItems ?? 0) > 0) && <div className="mt-3 rounded-xl bg-danger-soft p-3 text-sm text-danger">باز ماند: {toman(m.open)} چک یا نسیه</div>}
      <div className="mt-3 text-center text-[11px] text-muted">مبلغ‌ها به تومان</div>
    </div>
  );
});
