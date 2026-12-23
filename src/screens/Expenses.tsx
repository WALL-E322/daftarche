import { motion, useMotionValue, useTransform } from 'framer-motion';
import { Image as ImageIcon, ReceiptText, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { METHODS } from '../domain/defaults';
import { dayLabel, daysUntil, faNum, jalaliShort, toman } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { listExpenses, softDeleteExpense } from '../repo/money';
import type { Expense, Option, Partner } from '../repo/types';
import { CatIcon } from '../ui/icons';
import { Avatar, Button, Chips, EmptyState, Input, Label, Tag } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useProject, useProjectData } from './ProjectLayout';

type Filters = { cat: string; partner: string; party: string; method: string; status: string };
const NONE: Filters = { cat: '', partner: '', party: '', method: '', status: '' };

export function ExpenseTag({ e }: { e: Expense }) {
  if (e.method === 'cheque') {
    if (e.status === 'paid') return <Tag tone="success">چک پاس شد</Tag>;
    return daysUntil(e.due_date!) < 0 ? <Tag tone="danger">چک · سررسید گذشته</Tag> : <Tag tone="cheque">چک · {jalaliShort(e.due_date)}</Tag>;
  }
  if (e.method === 'credit') return e.status === 'paid' ? <Tag tone="success">نسیه پرداخت شد</Tag> : <Tag tone="warning">نسیه</Tag>;
  return null;
}

export function ExpenseRow({ e, cats, partners, partyName, onOpen, onDelete }: { e: Expense; cats: Option[]; partners: Partner[]; partyName?: string; onOpen: () => void; onDelete?: () => void }) {
  const x = useMotionValue(0);
  const bg = useTransform(x, [-120, -40, 0], [1, 0.6, 0]);
  const cat = cats.find((c) => c.id === e.category_id);
  const payer = partners.find((p) => p.id === e.payer_id);
  return (
    <div className="relative overflow-hidden border-b border-line last:border-0">
      {onDelete && <motion.div style={{ opacity: bg }} className="absolute inset-0 flex items-center justify-end bg-danger px-5 text-white"><Trash2 size={20} /></motion.div>}
      <motion.button type="button" onClick={onOpen} style={{ x }} drag={onDelete ? 'x' : false} dragConstraints={{ left: -140, right: 0 }} dragElastic={0.1}
        onDragEnd={(_, i) => { if (i.offset.x < -110 && onDelete) onDelete(); }} data-testid="expense-row"
        className="relative flex w-full items-center gap-3 bg-white px-1 py-3 text-start">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand"><CatIcon name={cat?.icon} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5"><span className="truncate font-medium">{e.title}</span><ExpenseTag e={e} />{e.has_receipt ? <ImageIcon size={14} className="text-muted" aria-label="عکس فاکتور دارد" /> : null}</span>
          <span className="block truncate text-[13px] text-muted">{cat?.label}{cat?.archived_at ? ' (بایگانی)' : ''}{partyName ? ` · ${partyName}` : ''}{e.note ? ` · ${e.note}` : ''}</span>
        </span>
        {payer && <Avatar name={payer.name} color={payer.color_index} size={26} />}
        <span className="num font-bold">{faNum(e.amount)}</span>
      </motion.button>
    </div>
  );
}

export function Expenses() {
  const { project, closed, openExpense } = useProject();
  const { money, cats, parties } = useProjectData(project.id);
  const exps = useQ(['expenses', project.id], () => listExpenses(project.id));
  const { run } = useMut();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filters>(NONE);
  const [fOpen, setFOpen] = useState(false);
  const partners = money?.partners ?? [];
  const active = Object.values(f).filter(Boolean).length;

  const groups = useMemo(() => {
    const list = (exps.data ?? []).filter((e) =>
      (!q || e.title.includes(q) || (e.note ?? '').includes(q)) &&
      (!f.cat || e.category_id === f.cat) && (!f.partner || e.payer_id === f.partner) && (!f.party || e.party_id === f.party) &&
      (!f.method || e.method === f.method) && (!f.status || e.status === f.status));
    const m = new Map<string, Expense[]>();
    for (const e of list) m.set(e.spent_on, [...(m.get(e.spent_on) ?? []), e]);
    return [...m.entries()];
  }, [exps.data, q, f]);

  if (exps.isLoading) return null;
  if (!exps.data?.length) return (
    <EmptyState icon={<ReceiptText size={30} />} title="هنوز خرجی ثبت نشده" action={!closed && <Button onClick={() => openExpense()}>ثبت اولین خرج</Button>}>
      هر خرجی که می‌کنید همان لحظه ثبت کنید: مبلغ، چند کلمه شرح، و اینکه کی پرداخت کرد.
    </EmptyState>
  );
  const del = (e: Expense) => run(async () => {
    await softDeleteExpense(e.id, true);
    toast(`«${e.title}» حذف شد`, () => run(() => softDeleteExpense(e.id, false)));
  });

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1"><Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو در شرح خرج‌ها…" className="ps-10" aria-label="جستجو" /></div>
        <Button variant={active ? 'soft' : 'outline'} onClick={() => setFOpen(true)} aria-label="فیلتر"><SlidersHorizontal size={18} />{active ? faNum(active) : ''}</Button>
      </div>
      {!groups.length && <p className="py-10 text-center text-muted">چیزی با این جستجو و فیلتر پیدا نشد.</p>}
      {groups.map(([day, list]) => (
        <section key={day}>
          <div className="mb-1.5 mt-5 flex items-baseline justify-between px-1">
            <h2 className="font-bold text-stone-700">{dayLabel(day)}</h2>
            <span className="num text-[13px] text-muted">{toman(list.reduce((s, e) => s + e.amount, 0))}</span>
          </div>
          <div className="rounded-2xl bg-white px-3 shadow-card">
            {list.map((e) => <ExpenseRow key={e.id} e={e} cats={cats} partners={partners} partyName={parties.find((p) => p.id === e.party_id)?.name} onOpen={() => openExpense(e)} onDelete={closed ? undefined : () => del(e)} />)}
          </div>
        </section>
      ))}
      {!closed && <p className="mt-3 text-center text-xs text-muted">برای حذف، ردیف را به چپ بکشید.</p>}
      <Sheet open={fOpen} onClose={() => setFOpen(false)} title="فیلتر خرج‌ها" footer={<div className="flex gap-2"><Button block onClick={() => setFOpen(false)}>نمایش</Button><Button variant="outline" onClick={() => setF(NONE)}>پاک کردن</Button></div>}>
        <Label>دسته</Label><Chips value={f.cat} onChange={(cat) => setF({ ...f, cat })} options={[{ id: '', label: 'همه' }, ...cats.map((c) => ({ id: c.id, label: c.label }))]} />
        <Label>پرداخت‌کننده</Label><Chips value={f.partner} onChange={(partner) => setF({ ...f, partner })} options={[{ id: '', label: 'همه' }, ...partners.map((p) => ({ id: p.id, label: p.name }))]} />
        {parties.length > 0 && <><Label>طرف‌حساب</Label><Chips value={f.party} onChange={(party) => setF({ ...f, party })} options={[{ id: '', label: 'همه' }, ...parties.map((p) => ({ id: p.id, label: p.name }))]} /></>}
        <Label>نحوه‌ی پرداخت</Label><Chips value={f.method} onChange={(method) => setF({ ...f, method })} options={[{ id: '', label: 'همه' }, ...METHODS.map((m) => ({ id: m.id, label: m.label }))]} />
        <Label>وضعیت</Label><Chips value={f.status} onChange={(status) => setF({ ...f, status })} options={[{ id: '', label: 'همه' }, { id: 'paid', label: 'پرداخت‌شده' }, { id: 'open', label: 'باز' }]} />
      </Sheet>
    </div>
  );
}
