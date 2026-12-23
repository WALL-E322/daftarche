import { Camera, ChevronDown, PackageSearch, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { METHODS } from '../domain/defaults';
import { addDays, daysUntil, faNum, jalali, todayISO } from '../lib/format';
import { bytesUrl, compressImage } from '../lib/image';
import { useMut, useQ } from '../lib/q';
import { MAX_AMOUNT, getReceipt, lastPayer, saveExpense, softDeleteExpense, titleSuggestions } from '../repo/money';
import { listOptions, listParties, saveParty } from '../repo/projects';
import { inventoryMatches } from '../repo/site';
import type { Expense, Method } from '../repo/types';
import { AmountPad } from '../ui/AmountPad';
import { CatIcon } from '../ui/icons';
import { JalaliDate } from '../ui/JalaliDate';
import { Alert, Avatar, Button, Chips, ErrorText, Hint, Input, Label, Segmented, cx } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useProject, useProjectData } from './ProjectLayout';

type Form = { amount: number; title: string; category_id: string; payer_id: string; party_id: string | null; method: Method; due_date: string | null; spent_on: string; note: string };

export function ExpenseSheet({ open, expense, onClose }: { open: boolean; expense?: Expense; onClose: () => void }) {
  const { project, closed } = useProject();
  const { money } = useProjectData(project.id);
  const cats = useQ(['options', project.id, 'category'], () => listOptions(project.id, 'category'));
  const roles = useQ(['options', project.id, 'party_role'], () => listOptions(project.id, 'party_role'));
  const parties = useQ(['parties', project.id], () => listParties(project.id));
  const toast = useToast();
  const { run, error, setError, busy } = useMut();
  const [f, setF] = useState<Form | null>(null);
  const [more, setMore] = useState(false);
  const [receipt, setReceipt] = useState<{ bytes: Uint8Array; mime: string } | 'remove' | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [sugg, setSugg] = useState<{ title: string; category_id: string; party_id: string | null }[]>([]);
  const [inv, setInv] = useState<Awaited<ReturnType<typeof inventoryMatches>>>([]);
  const [newParty, setNewParty] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const partners = money?.partners ?? [];

  // مقداردهی اولیه هر بار که برگه باز می‌شود
  useEffect(() => {
    if (!open || !cats.data || !partners.length) return;
    setMore(false); setReceipt(null); setReceiptUrl(null); setTouched(false); setError(null); setNewParty(null);
    if (expense) {
      setF({ amount: expense.amount, title: expense.title, category_id: expense.category_id, payer_id: expense.payer_id, party_id: expense.party_id, method: expense.method, due_date: expense.due_date, spent_on: expense.spent_on, note: expense.note ?? '' });
      if (expense.has_receipt) getReceipt(expense.id).then((r) => r && setReceiptUrl(bytesUrl(r.bytes, r.mime)));
      if (expense.party_id || expense.note || expense.has_receipt || expense.spent_on !== todayISO()) setMore(true);
    } else {
      lastPayer(project.id).then((lp) => setF({ amount: 0, title: '', category_id: cats.data![0].id, payer_id: lp && partners.some((p) => p.id === lp) ? lp : partners[0].id, party_id: null, method: 'cash', due_date: null, spent_on: todayISO(), note: '' }));
    }
  }, [open, expense?.id, cats.data?.length, partners.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!f || !open) return;
    const t = setTimeout(async () => {
      setSugg(await titleSuggestions(project.id, f.title));
      setInv(expense ? [] : await inventoryMatches(f.title));
    }, 150);
    return () => clearTimeout(t);
  }, [f?.title, open]); // eslint-disable-line react-hooks/exhaustive-deps

  // دسته‌ی بایگانی‌شده‌ی خرج قدیمی هم در فهرست بماند (E8)
  const catOptions = useMemo(() => {
    const active = cats.data ?? [];
    if (f && !active.some((c) => c.id === f.category_id) && expense) return active; // نام در فهرست خرج‌ها نشان داده می‌شود
    return active;
  }, [cats.data, f, expense]);

  if (!f) return <Sheet open={open} onClose={onClose} title="ثبت خرج"><div className="py-10 text-center text-muted">…</div></Sheet>;
  const set = (p: Partial<Form>) => setF({ ...f, ...p });
  const amountErr = touched && !(f.amount > 0) ? 'مبلغ را به تومان وارد کنید.' : null;
  const titleErr = touched && !f.title.trim() ? 'چند کلمه شرح بنویسید تا بعداً پیدایش کنید.' : null;
  const dueErr = touched && f.method === 'cheque' && !f.due_date ? 'برای چک، تاریخ سررسید لازم است.' : null;
  const canSave = f.amount > 0 && !!f.title.trim() && (f.method !== 'cheque' || !!f.due_date) && !closed;

  const submit = (keepOpen: boolean) => {
    setTouched(true);
    if (!canSave) return;
    return run(async () => {
      await saveExpense(project.id, { id: expense?.id, ...f, note: f.note || null }, receipt ?? undefined);
      if (keepOpen) {
        toast(`ثبت شد: ${f.title}، ${faNum(f.amount)} تومان. خرج بعدی؟`);
        setF({ ...f, amount: 0, title: '', note: '', party_id: null, method: 'cash', due_date: null });
        setReceipt(null); setReceiptUrl(null); setTouched(false);
      } else { toast(expense ? 'ذخیره شد' : 'ثبت شد ✓'); onClose(); }
    });
  };
  const del = () => run(async () => {
    await softDeleteExpense(expense!.id, true);
    onClose();
    toast(`«${expense!.title}» حذف شد`, () => run(() => softDeleteExpense(expense!.id, false)));
  });
  const pickFile = async (file?: File) => {
    if (!file) return;
    try { const r = await compressImage(file); setReceipt(r); setReceiptUrl(bytesUrl(r.bytes, r.mime)); }
    catch (e) { setError((e as Error).message); }
  };

  return (
    <Sheet open={open} onClose={onClose} title={expense ? 'ویرایش خرج' : 'ثبت خرج'}
      footer={closed ? <Alert tone="info">پروژه بسته است؛ برای تغییر، بازگشایی کنید.</Alert> : (
        <div className="flex gap-2">
          <Button block onClick={() => submit(false)} disabled={busy} data-testid="save-expense">{expense ? 'ذخیره' : 'ثبت'}</Button>
          {!expense && <Button block variant="soft" onClick={() => submit(true)} disabled={busy} data-testid="save-next">ثبت و بعدی</Button>}
          {expense && <Button variant="danger" onClick={del} aria-label="حذف خرج"><Trash2 size={18} /></Button>}
        </div>
      )}>
      <fieldset disabled={closed} className="contents">
        <AmountPad value={f.amount} onChange={(amount) => set({ amount })} invalid={!!amountErr} max={MAX_AMOUNT} />
        <ErrorText>{amountErr}</ErrorText>

        <Label htmlFor="etitle">شرح</Label>
        <Input id="etitle" value={f.title} maxLength={80} placeholder="مثلاً سیمان ۴۰ کیسه" invalid={!!titleErr} onChange={(e) => set({ title: e.target.value })} autoComplete="off" />
        {sugg.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2" aria-label="پیشنهاد از خرج‌های قبلی">
            {sugg.map((s) => (
              <button key={s.title} type="button" onClick={() => set({ title: s.title, category_id: (cats.data ?? []).some((c) => c.id === s.category_id) ? s.category_id : f.category_id, party_id: s.party_id ?? f.party_id })}
                className="rounded-full bg-stone-200/70 px-3 py-1.5 text-sm">↺ {s.title}</button>
            ))}
          </div>
        )}
        <ErrorText>{titleErr}</ErrorText>
        {inv.length > 0 && (
          <div className="mt-2"><Alert tone="warning" icon={<PackageSearch size={18} />}>
            قبل از خرید: {inv.map((it, i) => <span key={it.id}>{i ? '، ' : ''}<b>{it.name}</b> {faNum(it.qty)} {it.unit_label}{it.place ? ` در ${it.place}` : ''}</span>)} مانده است.
          </Alert></div>
        )}

        <Label>دسته</Label>
        <div className="grid grid-cols-3 gap-2">
          {catOptions.map((c) => (
            <button key={c.id} type="button" onClick={() => set({ category_id: c.id })} aria-pressed={f.category_id === c.id}
              className={cx('flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-[1.5px] p-2 text-[13px]', f.category_id === c.id ? 'border-brand bg-brand-soft font-bold text-brand-dark' : 'border-line bg-white')}>
              <CatIcon name={c.icon} size={22} />{c.label}
            </button>
          ))}
        </div>

        <Label>کی پرداخت کرد؟</Label>
        <div className="flex flex-wrap gap-2">
          {partners.map((p) => (
            <button key={p.id} type="button" onClick={() => set({ payer_id: p.id })} aria-pressed={f.payer_id === p.id}
              className={cx('flex min-h-11 items-center gap-2 rounded-full border-[1.5px] py-1 pe-4 ps-1', f.payer_id === p.id ? 'border-brand bg-brand-soft font-bold' : 'border-line bg-white')}>
              <Avatar name={p.name} color={p.color_index} size={32} />{p.name}
            </button>
          ))}
        </div>

        <Label>نحوه‌ی پرداخت</Label>
        <Segmented label="نحوه‌ی پرداخت" value={f.method} onChange={(method) => set({ method })} options={METHODS.map((m) => ({ id: m.id, label: m.label }))} />
        {f.method === 'cheque' && (
          <div className="mt-3">
            <Label>تاریخ سررسید چک</Label>
            <JalaliDate value={f.due_date} onChange={(due_date) => set({ due_date })} />
            {f.due_date && daysUntil(f.due_date) < 0 && <Hint>این تاریخ گذشته است؛ چک با برچسب «سررسید گذشته» ثبت می‌شود.</Hint>}
            <ErrorText>{dueErr}</ErrorText>
          </div>
        )}
        <Hint>{f.method === 'cheque' ? 'تا وقتی چک «پاس شد» نخورده، در «تعهدات» می‌ماند و در تسویه حساب نمی‌شود.' : f.method === 'credit' ? 'خرید نسیه یا با قول؛ تا پرداخت نشده در «تعهدات» می‌ماند.' : ''}</Hint>

        <button type="button" onClick={() => setMore(!more)} className="mt-5 flex w-full items-center gap-2 py-2 font-medium text-brand" aria-expanded={more}>
          <ChevronDown size={18} className={cx('transition', more && 'rotate-180')} /> بیشتر: تاریخ، طرف‌حساب، یادداشت، عکس فاکتور
        </button>
        {more && (
          <div>
            <Label>تاریخ خرید</Label>
            <JalaliDate value={f.spent_on} onChange={(d) => set({ spent_on: d ?? todayISO() })} maxToday shortcuts />
            <Label>طرف‌حساب (به چه کسی؟)</Label>
            <Chips label="طرف‌حساب" value={f.party_id ?? '__none'} onChange={(v) => (v === '__new' ? setNewParty('') : set({ party_id: v === '__none' ? null : v }))}
              options={[{ id: '__none', label: 'هیچ‌کدام' }, ...(parties.data ?? []).map((p) => ({ id: p.id, label: p.name })), { id: '__new', label: '+ طرف‌حساب تازه' }]} />
            {newParty !== null && (
              <div className="mt-2 flex gap-2">
                <Input autoFocus value={newParty} onChange={(e) => setNewParty(e.target.value)} placeholder="نام، مثلاً مصالح‌فروشی رضایی" aria-label="نام طرف‌حساب تازه" />
                <Button variant="soft" onClick={() => run(async () => { const id = await saveParty(project.id, { name: newParty, role_id: roles.data![0].id }); setNewParty(null); if (id) set({ party_id: id }); })}>افزودن</Button>
              </div>
            )}
            <Label htmlFor="enote">یادداشت</Label>
            <Input id="enote" value={f.note} maxLength={120} onChange={(e) => set({ note: e.target.value })} placeholder="مثلاً از مصالح‌فروشی سر کوچه" />
            <Label>عکس فاکتور (اختیاری)</Label>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => pickFile(e.target.files?.[0])} data-testid="receipt-input" />
            {receiptUrl && receipt !== 'remove' ? (
              <div className="relative inline-block">
                <img src={receiptUrl} alt="عکس فاکتور" className="max-h-48 rounded-xl shadow-card" />
                <button type="button" onClick={() => { setReceipt('remove'); setReceiptUrl(null); }} aria-label="حذف عکس" className="absolute end-2 top-2 grid size-8 place-items-center rounded-full bg-black/60 text-white"><X size={16} /></button>
              </div>
            ) : (
              <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}><Camera size={18} />گرفتن یا انتخاب عکس</Button>
            )}
            <div className="h-2" />
            <Hint>{jalali(f.spent_on)}{f.spent_on === addDays(todayISO(), 0) ? ' (امروز)' : ''}</Hint>
          </div>
        )}
        {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
      </fieldset>
    </Sheet>
  );
}
