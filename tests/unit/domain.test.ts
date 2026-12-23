import { describe, it, expect } from 'vitest';
import { computeBalances, transfers, validatePeriodShares, type Period } from '../../src/domain/settlement';
import { numberToWords } from '../../src/domain/words';
import { adviseDay, DEFAULT_RULES, validateRules } from '../../src/domain/weather';
import { parseAmount, parsePercentBp } from '../../src/lib/format';

const one = (a: number, r: number): Period[] => [{ id: 'p1', effective_from: '0000-01-01', shares: { ali: a, reza: r } }];

describe('settlement', () => {
  it('AC3: مثال مرجع ۷۰/۳۰', () => {
    const b = computeBalances(['ali', 'reza'], one(7000, 3000), [
      { amount: 1_000_000, payer_id: 'ali', spent_on: '2026-12-01' },
      { amount: 2_000_000, payer_id: 'ali', spent_on: '2026-12-02' },
      { amount: 500_000, payer_id: 'reza', spent_on: '2026-12-03' },
    ], []);
    expect(b.map((x) => Math.round(x.fair))).toEqual([2_450_000, 1_050_000]);
    expect(transfers(b)).toEqual([{ from: 'reza', to: 'ali', amount: 550_000 }]);
  });
  it('AC3b: سهم تاریخ‌دار', () => {
    const periods: Period[] = [
      { id: 'p1', effective_from: '0000-01-01', shares: { ali: 8000, reza: 2000 } },
      { id: 'p2', effective_from: '2027-01-21', shares: { ali: 7000, reza: 3000 } },
    ];
    const paid = [
      { amount: 10_000_000, payer_id: 'ali', spent_on: '2027-01-10' },
      { amount: 10_000_000, payer_id: 'reza', spent_on: '2027-02-01' },
    ];
    expect(transfers(computeBalances(['ali', 'reza'], periods, paid, []))).toEqual([{ from: 'ali', to: 'reza', amount: 5_000_000 }]);
    expect(transfers(computeBalances(['ali', 'reza'], [periods[0]], paid, []))).toEqual([{ from: 'ali', to: 'reza', amount: 6_000_000 }]);
  });
  it('AC3c: ثبت تسویه کامل و جزئی', () => {
    const paid = [
      { amount: 3_000_000, payer_id: 'ali', spent_on: '2026-12-01' },
      { amount: 500_000, payer_id: 'reza', spent_on: '2026-12-03' },
    ];
    const full = computeBalances(['ali', 'reza'], one(7000, 3000), paid, [{ from_partner_id: 'reza', to_partner_id: 'ali', amount: 550_000 }]);
    expect(transfers(full)).toEqual([]);
    const part = computeBalances(['ali', 'reza'], one(7000, 3000), paid, [{ from_partner_id: 'reza', to_partner_id: 'ali', amount: 200_000 }]);
    expect(transfers(part)).toEqual([{ from: 'reza', to: 'ali', amount: 350_000 }]);
  });
  it('E32: اعتبار سهم دوره', () => {
    expect(validatePeriodShares({ a: 8000, b: 1000 })).toMatch(/۹۰/);
    expect(validatePeriodShares({ a: 10000, b: 0 })).toMatch(/دو شریک/);
    expect(validatePeriodShares({ a: 8000, b: 2000 })).toBeNull();
  });
});

describe('words', () => {
  it('AC15', () => {
    expect(numberToWords(9_500_000)).toBe('نه میلیون و پانصد هزار');
    expect(numberToWords(1_000)).toBe('هزار');
    expect(numberToWords(1_250_000_000)).toBe('یک میلیارد و دویست و پنجاه میلیون');
    expect(numberToWords(15)).toBe('پانزده');
  });
});

describe('parse', () => {
  it('E13 ارقام فارسی و عربی', () => {
    expect(parseAmount('۱٬۲۰۰٬۰۰۰')).toBe(1_200_000);
    expect(parseAmount('١٢٣')).toBe(123);
    expect(parseAmount('12a')).toBeNaN();
    expect(parsePercentBp('۳۳٫۵')).toBe(3350);
  });
});

describe('weather', () => {
  const day = { date: '2026-12-24', code: 0, tmax: 12, tmin: 3, rain: 0, prob: 10, wind: 10 };
  it('AC10: آستانه‌ی قابل تنظیم', () => {
    expect(adviseDay(day, DEFAULT_RULES).level).toBe('bad');
    expect(adviseDay(day, { ...DEFAULT_RULES, cold_c: 2 }).level).toBe('ok');
    expect(validateRules({ ...DEFAULT_RULES, prob_warn: 70 })).toMatch(/کمتر از/);
  });
});
