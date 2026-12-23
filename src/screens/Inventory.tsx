import { Boxes, Plus, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { faNum, parseDecimal } from '../lib/format';
import { useMut, useQ } from '../lib/q';
import { listOptions } from '../repo/projects';
import { deleteInventory, listInventory, saveInventory } from '../repo/site';
import type { InventoryItem } from '../repo/types';
import { Button, Card, Chips, EmptyState, ErrorText, Input, Label } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { TopBar } from '../ui/TopBar';

export function Inventory() {
  const items = useQ(['inventory'], listInventory);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<InventoryItem | 'new' | null>(null);
  const list = (items.data ?? []).filter((i) => !q || i.name.includes(q) || (i.place ?? '').includes(q));
  return (
    <div className="pb-28">
      <TopBar title="مانده‌ی مصالح" back="/" sub="بین همه‌ی پروژه‌ها" />
      <div className="px-4">
        <p className="mb-3 text-[15px] text-muted">چیزهایی که از خرید قبلی یا پروژه‌ی قبلی مانده. وقتی خرجی با اسم مشابه ثبت کنید، یادآوری می‌کنیم که از قبل دارید.</p>
        {!items.data?.length ? <EmptyState icon={<Boxes size={30} />} title="انبار خالی است">مثلاً «هالوژن سقفی ۱۰ عدد، انبار زیرزمین».</EmptyState> : (
          <>
            <div className="relative mb-3"><Search size={18} className="absolute start-3 top-1/2 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="جستجو…" className="ps-10" aria-label="جستجو" /></div>
            <Card className="divide-y divide-line px-3 py-0">
              {list.map((i) => (
                <button key={i.id} onClick={() => setEdit(i)} className="flex w-full items-center gap-3 py-3 text-start">
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand"><Boxes size={20} /></span>
                  <span className="min-w-0 flex-1"><b>{i.name}</b><span className="block truncate text-[13px] text-muted">{i.place || 'محل نامشخص'}{i.note ? ` · ${i.note}` : ''}</span></span>
                  <b className="num">{faNum(i.qty)} {i.unit_label}</b>
                </button>
              ))}
              {!list.length && <p className="py-6 text-center text-muted">چیزی پیدا نشد.</p>}
            </Card>
          </>
        )}
      </div>
      <div className="fixed inset-x-0 bottom-5 z-10 mx-auto flex max-w-[480px] justify-center">
        <Button size="lg" className="rounded-full px-7 shadow-float" onClick={() => setEdit('new')}><Plus size={20} />افزودن مانده</Button>
      </div>
      <InvSheet value={edit} onClose={() => setEdit(null)} />
    </div>
  );
}

function InvSheet({ value, onClose }: { value: InventoryItem | 'new' | null; onClose: () => void }) {
  const units = useQ(['options', null, 'unit'], () => listOptions(null, 'unit'));
  const { run, error, setError } = useMut();
  const toast = useToast();
  const [f, setF] = useState({ name: '', qty: '', unit_id: '', place: '', note: '' });
  const item = value && value !== 'new' ? value : null;
  useEffect(() => {
    setError(null);
    setF(item ? { name: item.name, qty: faNum(item.qty, { useGrouping: false }), unit_id: item.unit_id, place: item.place ?? '', note: item.note ?? '' } : { name: '', qty: '', unit_id: units.data?.[0]?.id ?? '', place: '', note: '' });
  }, [value, units.data]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={!!value} onClose={onClose} title={item ? 'ویرایش مانده' : 'افزودن مانده'} footer={
      <div className="flex gap-2">
        <Button block onClick={() => run(async () => { await saveInventory({ id: item?.id, name: f.name, qty: parseDecimal(f.qty), unit_id: f.unit_id, place: f.place, note: f.note }); toast('ذخیره شد'); onClose(); })}>ذخیره</Button>
        {item && <Button variant="danger" onClick={() => run(async () => { await deleteInventory(item.id); toast('از فهرست مانده‌ها برداشته شد'); onClose(); })}><Trash2 size={18} />تمام شد</Button>}
      </div>}>
      <Label htmlFor="iname">چه چیزی؟</Label><Input id="iname" autoFocus value={f.name} maxLength={50} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="مثلاً شیرآلات حمام" />
      <Label htmlFor="iqty">مقدار</Label><Input id="iqty" inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} />
      <div className="mt-2"><Chips label="واحد" value={f.unit_id} onChange={(unit_id) => setF({ ...f, unit_id })} options={(units.data ?? []).map((u) => ({ id: u.id, label: u.label }))} /></div>
      <Label htmlFor="iplace">کجاست؟</Label><Input id="iplace" value={f.place} maxLength={60} onChange={(e) => setF({ ...f, place: e.target.value })} placeholder="مثلاً گوشه‌ی انبار زیرزمین" />
      <Label htmlFor="inote2">یادداشت (اختیاری)</Label><Input id="inote2" value={f.note} maxLength={80} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="مثلاً از پروژه‌ی قبلی" />
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}
