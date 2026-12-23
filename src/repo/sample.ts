import { db } from '../db/client';
import { addDays, todayISO } from '../lib/format';
import { saveExpense, setExpenseStatus } from './money';
import { createProject, listOptions, listPartners, listPlan, saveParty, savePeriod, toggleItem, listPeriods } from './projects';
import { saveInventory, saveLog } from './site';

/** پروژه‌ی نمونه بر پایه‌ی مصاحبه‌ی عباس (سازنده ۸۰٪، سرکارگر ۲۰٪) در فردوس. */
export async function addSampleProject(): Promise<string> {
  const d = (n: number) => addDays(todayISO(), n);
  const id = await createProject({
    name: 'نمونه: ۴ طبقه دوواحدی', budget: 900_000_000, area_m2: 520, start_date: d(-60), address: 'فردوس',
    city: { name: 'فردوس', region: 'خراسان جنوبی', lat: 34.0185, lon: 58.17222 },
    partners: [{ name: 'سازنده', share_bp: 8000 }, { name: 'سرکارگر', share_bp: 2000 }], listsFrom: 'default', withTemplate: true,
  });
  const [a, b] = await listPartners(id);
  const cats = await listOptions(id, 'category');
  const roles = await listOptions(id, 'party_role');
  const c = (i: number) => cats[i].id;
  const supplier = await saveParty(id, { name: 'مصالح‌فروشی رضایی', role_id: roles[0].id, phone: '۰۹۱۵۰۰۰۰۰۰۰' });
  const crew = await saveParty(id, { name: 'اکیپ قالب‌بندی', role_id: roles[1].id });
  const E = (amount: number, title: string, cat: number, payer: string, spent: number, extra: Partial<Parameters<typeof saveExpense>[1]> = {}) =>
    saveExpense(id, { amount, title, category_id: c(cat), payer_id: payer, party_id: null, method: 'cash', due_date: null, spent_on: d(spent), note: null, ...extra });
  await E(148_000_000, 'میلگرد ۱۴ — دو شاخه‌بار', 0, a.id, -40, { party_id: supplier! });
  await E(36_000_000, 'سیمان ۱۵۰ کیسه', 0, b.id, -33, { party_id: supplier! });
  await E(60_000_000, 'دستمزد اکیپ قالب‌بند — اسکلت', 1, a.id, -26, { party_id: crew! });
  await E(9_200_000, 'تنخواه هفتگی کارگاه', 2, b.id, -19, { note: 'طبق دفترچه‌ی پنج‌شنبه' });
  await E(22_000_000, 'بتن سقف دوم', 0, a.id, -14);
  const pipe = await E(35_000_000, 'لوله و اتصالات تاسیسات', 0, a.id, -6, { method: 'cheque', due_date: d(4), party_id: supplier! });
  await E(18_000_000, 'آهن‌آلات پله', 0, a.id, -20, { method: 'cheque', due_date: d(-2) });
  await E(4_800_000, 'حمل نخاله — سه سرویس', 3, b.id, -3, { method: 'credit' });
  await E(12_500_000, 'دستمزد بنا — دیوارچینی', 1, b.id, -1);
  void pipe;
  await setExpenseStatus((await db.one<{ id: string }>(`SELECT id FROM expenses WHERE project_id=? AND title='بتن سقف دوم'`, [id]))!.id, true);
  // تغییر سهم از ۱۰ روز پیش: سرکارگر پول بیشتری آورد (T12)
  const per = await listPeriods(id);
  await savePeriod(id, { effective_from: d(-10), shares: { [a.id]: 7000, [b.id]: 3000 } });
  void per;
  const plan = await listPlan(id);
  for (const s of plan.slice(0, 3)) for (const it of s.items) await toggleItem(it.id, true);
  for (const it of plan[3].items.slice(0, 2)) await toggleItem(it.id, true);
  const reasons = await listOptions(id, 'delay_reason');
  await saveLog(id, { log_date: d(-2), workers: 6, done: 'قالب‌بندی سقف سوم', issues: null, delayed: 0, delay_reason_id: null, weather_json: JSON.stringify({ icon: '☀️', label: 'صاف', tmin: 2, tmax: 13, source: 'manual' }) });
  await saveLog(id, { log_date: d(-1), workers: 2, done: null, issues: 'بارش؛ بتن‌ریزی عقب افتاد', delayed: 1, delay_reason_id: reasons[0].id, weather_json: JSON.stringify({ icon: '🌧️', label: 'بارانی', tmin: 4, tmax: 9, source: 'manual' }) });
  const units = await listOptions(null, 'unit');
  const inv = await db.one<{ c: number }>(`SELECT count(*) c FROM inventory WHERE name='هالوژن سقفی'`);
  if (!inv!.c) {
    await saveInventory({ name: 'هالوژن سقفی', qty: 10, unit_id: units[0].id, place: 'انبار زیرزمین', note: 'از پروژه‌ی قبلی' });
    await saveInventory({ name: 'شیرآلات حمام', qty: 2, unit_id: units[0].id, place: 'گوشه‌ی انبار کارگاه' });
  }
  return id;
}
