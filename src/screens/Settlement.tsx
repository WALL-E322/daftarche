import { toPng } from 'html-to-image';
import { ArrowLeft, CheckCircle2, Copy, ImageDown, Undo2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { faNum, jalali, parseAmount, pctBp, todayISO, toman } from '../lib/format';
import { shareOrDownload } from '../lib/image';
import { useMut, useQ } from '../lib/q';
import { addSettlement, categoryTotals, softDeleteSettlement } from '../repo/money';
import type { Transfer } from '../domain/settlement';
import { JalaliDate } from '../ui/JalaliDate';
import { Alert, Avatar, Button, Card, ErrorText, Hint, Input, Label, SectionTitle } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useProject, useProjectData } from './ProjectLayout';
import { SettlementCard, settlementText } from './Reports';

export function Settlement() {
  const { project, closed } = useProject();
  const { money: m } = useProjectData(project.id);
  const cats = useQ(['cat-totals', project.id], () => categoryTotals(project.id));
  const { run, error } = useMut();
  const toast = useToast();
  const cardRef = useRef<HTMLDivElement>(null);
  const [pay, setPay] = useState<Transfer | null>(null);
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState<string>(todayISO());
  const [note, setNote] = useState('');
  if (!m) return null;
  const name = (id: string) => m.partners.find((p) => p.id === id)!;
  const current = [...m.periods].reverse().find((p) => p.effective_from <= todayISO()) ?? m.periods[0];

  const openPay = (t: Transfer) => { setPay(t); setAmountText(faNum(t.amount)); setDate(todayISO()); setNote(''); };
  const amount = parseAmount(amountText);
  const over = pay && amount > pay.amount ? amount - pay.amount : 0;
  const savePay = () => run(async () => {
    const id = await addSettlement(project.id, { from: pay!.from, to: pay!.to, amount, paid_on: date, note });
    setPay(null);
    toast(`ثبت شد: ${name(pay!.from).name} ← ${name(pay!.to).name}، ${toman(amount)}`, () => run(() => softDeleteSettlement(id, true)));
  });
  const shareImage = async () => {
    if (!cardRef.current) return;
    const url = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
    const blob = await (await fetch(url)).blob();
    await shareOrDownload(blob, `tasvieh-${todayISO()}.png`);
  };
  const copyText = async () => {
    const t = settlementText(project, m, cats.data ?? []);
    try { await navigator.clipboard.writeText(t); toast('متن کپی شد؛ در پیام‌رسان بچسبانید'); } catch { toast('کپی نشد'); }
  };

  return (
    <div>
      {m.open > 0 && <Alert tone="warning">{toman(m.open)} چک پاس‌نشده یا نسیه هنوز پرداخت نشده و در تسویه حساب نمی‌شود.</Alert>}
      <SectionTitle>سهم هر نفر</SectionTitle>
      <Card className="divide-y divide-line py-1">
        {m.balances.map((b) => {
          const p = name(b.partnerId);
          return (
            <div key={b.partnerId} className="flex items-center gap-3 py-3" data-testid="partner-balance">
              <Avatar name={p.name} color={p.color_index} size={40} />
              <div className="min-w-0 flex-1">
                <div><b>{p.name}</b> <span className="text-sm text-muted">{pctBp(current.shares[p.id] ?? 0)}</span></div>
                <div className="text-[13px] leading-6 text-muted">
                  <div>سهم: <span className="num">{toman(b.fair)}</span></div>
                  <div>داده: <span className="num">{toman(b.paid)}</span></div>
                  {(b.given || b.received) ? <div>تسویه: {b.given ? <span className="num">داده {faNum(b.given)}</span> : null}{b.given && b.received ? ' · ' : ''}{b.received ? <span className="num">گرفته {faNum(b.received)}</span> : null}</div> : null}
                </div>
              </div>
              <div className="text-end">
                <b className={`num ${b.balance >= 1 ? 'text-success' : b.balance <= -1 ? 'text-danger' : 'text-muted'}`}>{toman(Math.abs(Math.round(b.balance)))}</b>
                <div className="text-xs text-muted">{b.balance >= 1 ? 'طلبکار' : b.balance <= -1 ? 'بدهکار' : 'بی‌حساب'}</div>
              </div>
            </div>
          );
        })}
      </Card>
      {m.periods.length > 1 && <Hint>سهم‌ها در {faNum(m.periods.length)} دوره عوض شده؛ هر خرج با سهم دوره‌ی تاریخ خریدش حساب شده.</Hint>}

      <SectionTitle>برای صاف شدن حساب</SectionTitle>
      {m.transfers.length ? (
        <div className="space-y-2">
          {m.transfers.map((t, i) => (
            <Card key={i} className="flex items-center gap-2" data-testid="transfer">
              <Avatar name={name(t.from).name} color={name(t.from).color_index} size={30} />
              <b>{name(t.from).name}</b><ArrowLeft size={18} className="text-muted" />
              <Avatar name={name(t.to).name} color={name(t.to).color_index} size={30} />
              <b className="flex-1">{name(t.to).name}</b>
              <div className="text-end"><b className="num block">{toman(t.amount)}</b>{!closed && <Button size="sm" variant="soft" onClick={() => openPay(t)}>پرداخت شد</Button>}</div>
            </Card>
          ))}
        </div>
      ) : (
        <Alert tone="success" icon={<CheckCircle2 size={20} />}><b>حساب همه صاف است ✓</b></Alert>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="soft" onClick={shareImage}><ImageDown size={18} />کارت تصویری</Button>
        <Button variant="outline" onClick={copyText}><Copy size={18} />کپی متن</Button>
      </div>

      {m.settlements.length > 0 && (
        <>
          <SectionTitle>تسویه‌های انجام‌شده</SectionTitle>
          <Card className="divide-y divide-line py-1">
            {m.settlements.map((s) => (
              <div key={s.id} className="flex items-center gap-2 py-2.5 text-sm">
                <span className="flex-1"><b>{name(s.from_partner_id).name}</b> ← {name(s.to_partner_id).name}<span className="block text-xs text-muted">{jalali(s.paid_on)}{s.note ? ` · ${s.note}` : ''}</span></span>
                <b className="num">{toman(s.amount)}</b>
                {!closed && <button aria-label="برگرداندن تسویه" className="grid size-9 place-items-center rounded-full text-muted hover:bg-stone-100"
                  onClick={() => run(async () => { await softDeleteSettlement(s.id, true); toast('تسویه برداشته شد', () => run(() => softDeleteSettlement(s.id, false))); })}><Undo2 size={16} /></button>}
              </div>
            ))}
          </Card>
        </>
      )}

      <Sheet open={!!pay} onClose={() => setPay(null)} title="ثبت پرداخت تسویه" footer={<Button block onClick={savePay} disabled={!(amount > 0)} data-testid="save-settlement">ثبت پرداخت</Button>}>
        {pay && <>
          <p className="text-[15px]"><b>{name(pay.from).name}</b> به <b>{name(pay.to).name}</b> پرداخت کرد.</p>
          <Label htmlFor="samt">مبلغ (تومان)</Label>
          <Input id="samt" inputMode="numeric" value={amountText} onChange={(e) => { const n = parseAmount(e.target.value); setAmountText(Number.isNaN(n) ? e.target.value : faNum(n)); }} />
          <Hint>اگر بخشی از مبلغ پرداخت شده، همان را بنویسید؛ باقی‌مانده روی کارت می‌ماند.</Hint>
          {over > 0 && <div className="mt-2"><Alert tone="warning">{toman(over)} بیشتر از بدهی است؛ جهت بدهی برعکس می‌شود.</Alert></div>}
          <ErrorText>{!(amount > 0) ? 'مبلغ را وارد کنید.' : null}</ErrorText>
          <Label>تاریخ پرداخت</Label><JalaliDate value={date} onChange={(d) => setDate(d ?? todayISO())} maxToday shortcuts />
          <Label htmlFor="snote">یادداشت (اختیاری)</Label><Input id="snote" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً کارت‌به‌کارت" />
          {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
        </>}
      </Sheet>
      {createPortal(<div style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden><SettlementCard ref={cardRef} p={project} m={m} /></div>, document.body)}
    </div>
  );
}
