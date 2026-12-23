const FA = '۰۱۲۳۴۵۶۷۸۹';
const AR = '٠١٢٣٤٥٦٧٨٩';

export const faNum = (n: number, opts?: Intl.NumberFormatOptions) => Number(n).toLocaleString('fa-IR', opts);
export const toman = (n: number) => `${faNum(Math.round(n))} تومان`;
export const pctBp = (bp: number) => `${faNum(bp / 100, { maximumFractionDigits: 2 })}٪`;
export const faDigits = (s: string | number) => String(s).replace(/\d/g, (d) => FA[Number(d)]);

/** ارقام فارسی و عربی را لاتین می‌کند. */
export function normalizeDigits(s: string): string {
  return String(s ?? '')
    .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
    .replace(/٫/g, '.');
}
/** «۱٬۲۰۰٬۰۰۰» یا «1,200,000» ← 1200000؛ نامعتبر ← NaN */
export function parseAmount(s: string): number {
  const clean = normalizeDigits(s).replace(/[,\s٬،]/g, '');
  if (!/^\d+$/.test(clean)) return NaN;
  return Number(clean);
}
/** «۸۰» یا «۳۳٫۵» ← واحد یک‌صدم درصد (۸۰۰۰، ۳۳۵۰)؛ نامعتبر ← NaN */
export function parsePercentBp(s: string): number {
  const clean = normalizeDigits(s).replace(/[٪%\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return NaN;
  return Math.round(Number(clean) * 100);
}
export function parseDecimal(s: string): number {
  const clean = normalizeDigits(s).replace(/[\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return NaN;
  return Number(clean);
}

export const pad2 = (n: number) => String(n).padStart(2, '0');
export const toISO = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export const isoToDate = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso: string, n: number) => { const d = isoToDate(iso); d.setDate(d.getDate() + n); return toISO(d); };
export const daysBetween = (fromIso: string, toIso: string) => Math.round((isoToDate(toIso).getTime() - isoToDate(fromIso).getTime()) / 86400000);
export const daysUntil = (iso: string) => daysBetween(todayISO(), iso);

const jLong = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' });
const jShort = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { month: 'long', day: 'numeric' });
const jWeek = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' });
export const jalali = (iso?: string | null) => (iso ? jLong.format(isoToDate(iso)) : '');
export const jalaliShort = (iso?: string | null) => (iso ? jShort.format(isoToDate(iso)) : '');
export const weekday = (iso: string) => jWeek.format(isoToDate(iso));
export function dayLabel(iso: string) {
  const d = daysUntil(iso);
  if (d === 0) return 'امروز';
  if (d === -1) return 'دیروز';
  if (d === 1) return 'فردا';
  return jalali(iso);
}
export const uid = () => crypto.randomUUID();
export const nowIso = () => new Date().toISOString();
