import { Delete } from 'lucide-react';
import { faNum, normalizeDigits } from '../lib/format';
import { numberToWords } from '../domain/words';
import { cx } from './kit';

/** مبلغ با صفحه‌کلید اختصاصی و نمایش به حروف (U4، AC15). روی دسکتاپ تایپ هم کار می‌کند. */
export function AmountPad({ value, onChange, invalid, max }: { value: number; onChange: (n: number) => void; invalid?: boolean; max: number }) {
  const push = (s: string) => {
    const next = Number(String(value || '') + s);
    if (next <= max) onChange(next);
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'del'];
  return (
    <div>
      <div className={cx('rounded-2xl border-[1.5px] bg-white px-4 pb-2 pt-3 text-center', invalid ? 'border-danger' : 'border-line focus-within:border-brand')}>
        <input
          aria-label="مبلغ به تومان" inputMode="none" autoComplete="off" data-testid="amount"
          value={value ? faNum(value) : ''} placeholder="۰"
          onChange={(e) => { const raw = normalizeDigits(e.target.value).replace(/\D/g, ''); const n = raw ? Number(raw.slice(0, 14)) : 0; if (n <= max) onChange(n); }}
          className="w-full bg-transparent text-center text-[34px] font-bold tracking-wide outline-none placeholder:text-stone-300" />
        <div className="min-h-6 text-sm text-muted" data-testid="amount-words">{value ? `${numberToWords(value)} تومان` : 'تومان'}</div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2" aria-hidden="false">
        {keys.map((k) => (
          <button key={k} type="button" aria-label={k === 'del' ? 'پاک کردن رقم' : k}
            onClick={() => (k === 'del' ? onChange(Math.floor((value || 0) / 10)) : push(k))}
            className="grid h-12 place-items-center rounded-xl bg-white text-xl font-bold shadow-card active:bg-brand-soft">
            {k === 'del' ? <Delete size={22} /> : k === '000' ? '۰۰۰' : faNum(Number(k))}
          </button>
        ))}
      </div>
    </div>
  );
}
