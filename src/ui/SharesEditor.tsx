import { Plus, X } from 'lucide-react';
import { PARTNER_COLORS } from '../domain/defaults';
import { faNum, normalizeDigits } from '../lib/format';
import { Avatar, Button, Input, cx } from './kit';

export type ShareRow = { key: string; name: string; pctText: string; color: number; fixedName?: boolean };
export const rowBp = (r: ShareRow) => { const t = normalizeDigits(r.pctText).replace(/[٪%\s]/g, ''); return /^\d+(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : NaN; };

/** ردیف‌های شریک با درصد، نوار رنگی سهم و جمع زنده (E1). */
export function SharesEditor({ rows, onChange, allowAdd = true, allowRemove = true }: { rows: ShareRow[]; onChange: (r: ShareRow[]) => void; allowAdd?: boolean; allowRemove?: boolean }) {
  const sum = rows.reduce((s, r) => s + (rowBp(r) || 0), 0);
  const ok = sum === 10000;
  const set = (i: number, patch: Partial<ShareRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={r.key} className="flex items-center gap-2">
            <Avatar name={r.name || '؟'} color={r.color} size={34} />
            <Input aria-label={`نام شریک ${i + 1}`} value={r.name} disabled={r.fixedName} maxLength={30} placeholder={i === 0 ? 'نام خودتان' : 'نام شریک'} onChange={(e) => set(i, { name: e.target.value })} className={cx(r.fixedName && 'bg-stone-50')} />
            <div className="relative w-24 shrink-0">
              <Input aria-label={`درصد سهم شریک ${i + 1}`} inputMode="decimal" value={r.pctText} onChange={(e) => set(i, { pctText: e.target.value })} className="pe-7 text-center" />
              <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted">٪</span>
            </div>
            {allowRemove && rows.length > 2 && <button type="button" aria-label="حذف شریک" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="grid size-10 place-items-center rounded-full text-danger hover:bg-danger-soft"><X size={18} /></button>}
          </div>
        ))}
      </div>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-stone-200" aria-hidden>
        {rows.map((r) => <div key={r.key} style={{ width: `${Math.min(100, (rowBp(r) || 0) / 100)}%`, background: PARTNER_COLORS[r.color % 8] }} />)}
      </div>
      <p className={cx('mt-2 text-sm font-medium', ok ? 'text-success' : 'text-danger')} data-testid="share-sum">
        جمع سهم‌ها: {faNum(sum / 100, { maximumFractionDigits: 2 })}٪ {ok ? '✓' : '(باید دقیقاً ۱۰۰٪ باشد)'}
      </p>
      {allowAdd && rows.length < 8 && (
        <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => onChange([...rows, { key: crypto.randomUUID(), name: '', pctText: '', color: rows.length % 8 }])}><Plus size={16} />شریک دیگر</Button>
      )}
    </div>
  );
}
