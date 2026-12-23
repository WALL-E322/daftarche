import * as RMDP from 'react-multi-date-picker';
import * as PersianCal from 'react-date-object/calendars/persian';
import * as PersianFa from 'react-date-object/locales/persian_fa';
import type { ComponentType } from 'react';

// این بسته‌ها CommonJS هستند؛ در ساخت نهایی، default یک لایه پیچیده می‌شود.
const unwrap = <T,>(m: unknown): T => { let x = m as { default?: unknown }; while (x && typeof x === 'object' && 'default' in x && x.default) x = x.default as { default?: unknown }; return x as T; };
const DatePicker = unwrap<ComponentType<Record<string, unknown>>>(RMDP);
const DateObject = ((RMDP as unknown as { DateObject?: unknown }).DateObject ?? unwrap<{ DateObject: unknown }>(RMDP).DateObject) as typeof RMDP.DateObject;
const persian = unwrap<never>(PersianCal);
const persian_fa = unwrap<never>(PersianFa);
import { toISO, isoToDate, todayISO, addDays } from '../lib/format';
import { cx } from './kit';

/** ورودی تاریخ شمسی. مقدار بیرونی همیشه ISO میلادی (YYYY-MM-DD) است. */
export function JalaliDate({ value, onChange, maxToday, shortcuts, placeholder, id }: { value: string | null; onChange: (iso: string | null) => void; maxToday?: boolean; shortcuts?: boolean; placeholder?: string; id?: string }) {
  return (
    <div>
      {shortcuts && (
        <div className="mb-2 flex gap-2">
          {[['امروز', todayISO()], ['دیروز', addDays(todayISO(), -1)]].map(([l, v]) => (
            <button key={l} type="button" onClick={() => onChange(v)}
              className={cx('min-h-9 rounded-full border-[1.5px] px-3 text-sm', value === v ? 'border-brand bg-brand-soft font-bold text-brand-dark' : 'border-line bg-white')}>{l}</button>
          ))}
        </div>
      )}
      <DatePicker
        id={id}
        value={value ? new DateObject({ date: isoToDate(value), calendar: persian, locale: persian_fa }) : null}
        onChange={(d: unknown) => onChange(d ? toISO((d as { toDate: () => Date }).toDate()) : null)}
        calendar={persian} locale={persian_fa} calendarPosition="bottom-right"
        maxDate={maxToday ? new DateObject({ calendar: persian, locale: persian_fa }) : undefined}
        placeholder={placeholder ?? 'انتخاب تاریخ'}
        editable={false}
        portal
      />
    </div>
  );
}
