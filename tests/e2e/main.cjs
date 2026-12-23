/* آزمون انتها‌به‌انتهای مسیر اصلی و چند حالت خاص اسپک.
 * اجرا: npm run build && npx vite preview --port 4173  سپس  node tests/e2e/main.cjs
 * نیاز: پکیج playwright (npm i -D playwright && npx playwright install chromium) */
const { chromium } = require('playwright');
const assert = (c, m) => { if (!c) throw new Error('FAIL: ' + m); console.log('✓ ' + m); };
const URL = process.env.APP_URL || 'http://localhost:4173/';
const SHOTS = process.argv[2];

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  let wxFail = false;
  await ctx.route('https://api.open-meteo.com/**', (r) => {
    if (wxFail) return r.abort();
    const t = new Date(); t.setDate(t.getDate() - 7);
    const days = [...Array(14)].map((_, i) => { const d = new Date(t); d.setDate(t.getDate() + i); return d.toISOString().slice(0, 10); });
    r.fulfill({ json: { daily: { time: days, weather_code: days.map((_, i) => (i === 7 ? 61 : 0)), temperature_2m_max: days.map(() => 14), temperature_2m_min: days.map((_, i) => (i === 8 ? 3 : 7)), precipitation_sum: days.map((_, i) => (i === 7 ? 5 : 0)), precipitation_probability_max: days.map((_, i) => (i === 7 ? 90 : 5)), wind_speed_10m_max: days.map(() => 10) } } });
  });
  await ctx.route('https://geocoding-api.open-meteo.com/**', (r) => r.fulfill({ json: { results: [{ name: 'فردوس', admin1: 'خراسان جنوبی', latitude: 34.0185, longitude: 58.17222, population: 28965 }] } }));
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const shot = (n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
  await p.goto(URL); await p.waitForTimeout(1200);

  // --- ساخت پروژه (S2) با حالت خاص E1 ---
  await p.getByText('ساختن اولین پروژه').click();
  await p.fill('#pname', 'ساختمان تست');
  await p.getByLabel('نام شهر').fill('فردوس'); await p.getByLabel('جستجوی شهر').click(); await p.getByText('خراسان جنوبی').first().click();
  await p.getByRole('button', { name: 'بعدی' }).click();
  await p.getByLabel('نام شریک 1').fill('علی'); await p.getByLabel('درصد سهم شریک 1').fill('۷۰');
  await p.getByLabel('نام شریک 2').fill('رضا'); await p.getByLabel('درصد سهم شریک 2').fill('۲۰');
  assert((await p.getByTestId('share-sum').textContent()).includes('۹۰'), 'E1: جمع ۹۰٪ نمایش داده می‌شود');
  assert(await p.getByRole('button', { name: 'بعدی' }).isDisabled(), 'E1/AC5: با جمع ۹۰٪ نمی‌شود جلو رفت');
  await shot('e2e-01-shares-90');
  await p.getByLabel('درصد سهم شریک 2').fill('30');
  await p.getByRole('button', { name: 'بعدی' }).click();
  await p.getByRole('button', { name: 'ساختن پروژه' }).click();
  await p.waitForTimeout(800);

  // --- ثبت خرج (S5): حالت‌های خاص E12، E14 ---
  await p.getByTestId('fab-expense').click(); await p.waitForTimeout(400);
  await p.getByTestId('save-expense').click();
  assert(await p.getByText('مبلغ را به تومان وارد کنید.').isVisible(), 'E12: مبلغ خالی ثبت نمی‌شود');
  await p.getByTestId('amount').fill('۹۵۰۰۰۰۰');
  assert((await p.getByTestId('amount-words').textContent()).includes('نه میلیون و پانصد هزار'), 'AC15: مبلغ به حروف');
  await p.getByTestId('amount').fill('1000000');
  await p.fill('#etitle', 'سیمان');
  await p.getByTestId('save-next').click(); await p.waitForTimeout(500);
  await p.getByTestId('amount').fill('500000'); await p.fill('#etitle', 'کارگر');
  await p.getByRole('button', { name: 'رضا' }).click(); await p.getByRole('button', { name: 'دستمزد' }).click();
  await p.getByTestId('save-next').click(); await p.waitForTimeout(500);
  await p.getByTestId('amount').fill('2000000'); await p.fill('#etitle', 'آهن');
  await p.getByRole('button', { name: 'علی' }).click();
  await p.getByRole('tab', { name: 'چک' }).click();
  await p.getByTestId('save-expense').click();
  assert(await p.getByText('برای چک، تاریخ سررسید لازم است.').isVisible(), 'E14: چک بدون سررسید ثبت نمی‌شود');
  await shot('e2e-02-cheque-no-date');
  await p.locator('.rmdp-input').first().click(); await p.waitForTimeout(300);
  await p.locator('.rmdp-day:not(.rmdp-deactive):not(.rmdp-disabled)').first().click(); await p.waitForTimeout(200);
  await p.getByRole('heading', { name: 'ثبت خرج' }).click(); await p.waitForTimeout(200);
  await p.getByTestId('save-expense').click(); await p.waitForTimeout(700);

  // --- تسویه: چک باز حساب نمی‌شود (AC4) ---
  await p.getByRole('navigation').getByText('تسویه').click(); await p.waitForTimeout(500);
  assert(await p.getByText('هنوز پرداخت نشده').isVisible(), 'AC4: هشدار چک باز در تسویه');
  // پاس کردن چک
  await p.getByRole('navigation').getByText('تعهدات').click(); await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'پاس شد' }).first().click(); await p.waitForTimeout(500);
  await p.getByRole('navigation').getByText('تسویه').click(); await p.waitForTimeout(500);
  const tr = await p.getByTestId('transfer').first().textContent();
  assert(tr.includes('۵۵۰٬۰۰۰') && tr.indexOf('رضا') < tr.indexOf('علی'), 'AC3: «رضا ← علی: ۵۵۰٬۰۰۰ تومان»');
  await shot('e2e-03-settle');
  // ثبت تسویه‌ی جزئی و کامل (AC3c)
  await p.getByRole('button', { name: 'پرداخت شد' }).click(); await p.fill('#samt', '200000');
  await p.getByTestId('save-settlement').click(); await p.waitForTimeout(600);
  assert((await p.getByTestId('transfer').first().textContent()).includes('۳۵۰٬۰۰۰'), 'AC3c: تسویه‌ی جزئی، ۳۵۰٬۰۰۰ مانده');
  await p.getByRole('button', { name: 'پرداخت شد' }).click(); await p.getByTestId('save-settlement').click(); await p.waitForTimeout(600);
  assert(await p.locator('#root').getByText('حساب همه صاف است ✓').isVisible(), 'AC3c: حساب صاف');
  await shot('e2e-04-settled');

  // --- فهرست‌ها: افزودن دسته (AC6) و بایگانی دسته‌ی در حال استفاده (AC7) ---
  await p.getByLabel('تنظیمات پروژه').click(); await p.waitForTimeout(500);
  await p.getByText('افزودن به «دسته‌ها»').click(); await p.fill('#olabel', 'کاشی'); await p.getByRole('button', { name: 'ذخیره' }).last().click(); await p.waitForTimeout(400);
  await p.getByLabel('بایگانی دستمزد').click(); await p.waitForTimeout(400);
  await p.getByLabel('بازگشت').click(); await p.waitForTimeout(300);
  await p.getByTestId('fab-expense').click(); await p.waitForTimeout(400);
  assert(await p.getByRole('button', { name: 'کاشی' }).isVisible(), 'AC6: دسته‌ی تازه در فرم خرج');
  assert(!(await p.getByRole('button', { name: 'دستمزد', exact: true }).isVisible().catch(() => false)), 'AC7: دسته‌ی بایگانی‌شده در فرم تازه نیست');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('navigation').getByText('خرج‌ها').click(); await p.waitForTimeout(400);
  assert(await p.getByText('دستمزد (بایگانی)').first().isVisible(), 'AC7: خرج قبلی دسته‌ی بایگانی‌شده را نگه داشته');

  // --- مانده‌ی مصالح (AC16) ---
  await p.goto(URL + '#/inventory'); await p.waitForTimeout(400);
  await p.getByRole('button', { name: 'افزودن مانده' }).click(); await p.fill('#iname', 'هالوژن سقفی'); await p.fill('#iqty', '۱۰'); await p.fill('#iplace', 'انبار زیرزمین');
  await p.getByRole('button', { name: 'ذخیره' }).click(); await p.waitForTimeout(400);
  await p.goto(URL + '#/'); await p.waitForTimeout(400); await p.getByText('ساختمان تست').click(); await p.waitForTimeout(500);
  await p.getByTestId('fab-expense').click(); await p.fill('#etitle', 'هالوژن'); await p.waitForTimeout(500);
  assert(await p.getByText('قبل از خرید').isVisible(), 'AC16: هشدار مانده‌ی مصالح');
  await shot('e2e-05-inventory-hint');
  await p.keyboard.press('Escape');

  // --- هوا (AC11، AC17) ---
  await p.getByRole('navigation').getByText('کارگاه').click(); await p.getByRole('tab', { name: 'هوا' }).click(); await p.waitForTimeout(800);
  assert((await p.getByTestId('wx-day').count()) >= 6, 'AC11: پیش‌بینی ۷ روزه');
  assert(await p.getByText('نزدیک‌ترین روز مناسب بتن‌ریزی').isVisible(), 'AC11: نزدیک‌ترین روز مناسب');
  wxFail = true; await p.getByRole('button', { name: 'به‌روزرسانی پیش‌بینی' }).click(); await p.waitForTimeout(800);
  assert(await p.getByText('آخرین پیش‌بینی ذخیره‌شده نمایش داده می‌شود').isVisible(), 'AC17: بدون اینترنت، پیش‌بینی ذخیره‌شده');
  await shot('e2e-06-weather-offline');

  // --- برنامه (AC11 اسپک: پیشرفت) ---
  await p.getByRole('tab', { name: 'برنامه' }).click(); await p.waitForTimeout(400);
  const items = p.getByTestId('plan-item');
  const n = await items.count();
  for (let i = 0; i < 3; i++) { await items.nth(i).click(); await p.waitForTimeout(200); }
  assert((await p.getByTestId('plan-progress').textContent()).includes(String(Math.round((3 / n) * 100)).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d])), 'پیشرفت برنامه بعد از ۳ تیک');

  // --- ماندگاری بعد از بارگذاری دوباره (AC12) ---
  await p.reload(); await p.waitForTimeout(1200);
  await p.goto(URL + '#/'); await p.waitForTimeout(600);
  assert(await p.getByText('ساختمان تست').isVisible(), 'AC12: داده بعد از بارگذاری دوباره می‌ماند');

  // --- پشتیبان و بازگردانی (AC18) ---
  await p.goto(URL + '#/settings'); await p.waitForTimeout(500);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'گرفتن فایل پشتیبان' }).click()]);
  const file = await dl.path();
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } }); const p2 = await ctx2.newPage();
  p2.on('dialog', (d) => d.accept()); p2.on('pageerror', (e) => console.log('P2 ERR', e.message));
  await p2.goto(URL); await p2.waitForTimeout(1200);
  await p2.getByText('ساختن اولین پروژه').click(); await p2.waitForURL(/#\/new/); await p2.goto(URL + '#/settings'); await p2.waitForTimeout(500);
  await p2.getByTestId('restore-input').setInputFiles(file); await p2.waitForTimeout(1500);
  await p2.goto(URL + '#/'); await p2.waitForTimeout(800);
  assert(await p2.getByText('ساختمان تست').isVisible(), 'AC18: بازگردانی پشتیبان روی مرورگر خالی');

  // --- بستن پروژه و بازگشایی (AC3d) ---
  await p.goto(URL + '#/'); await p.getByText('ساختمان تست').click(); await p.waitForTimeout(400);
  await p.getByLabel('تنظیمات پروژه').click(); await p.waitForTimeout(400);
  await p.getByTestId('close-project').click(); await p.waitForTimeout(300);
  await shot('e2e-07-closing');
  await p.getByTestId('confirm-close').click(); await p.waitForTimeout(500);
  await p.getByLabel('بازگشت').click(); await p.waitForTimeout(400);
  assert(!(await p.getByTestId('fab-expense').isVisible().catch(() => false)), 'AC3d: پروژه‌ی بسته دکمه‌ی ثبت خرج ندارد');
  await shot('e2e-08-closed');
  await p.getByLabel('تنظیمات پروژه').click(); await p.getByRole('button', { name: 'بازگشایی پروژه' }).click();
  await p.getByLabel('نام پروژه برای تایید').fill('ساختمان تست'); await p.getByRole('button', { name: 'بازگشایی', exact: true }).click(); await p.waitForTimeout(400);
  await p.getByLabel('بازگشت').click(); await p.waitForTimeout(400);
  assert(await p.getByTestId('fab-expense').isVisible(), 'AC3d: بعد از بازگشایی دوباره قابل ویرایش است');

  assert(errs.length === 0, 'بدون خطای صفحه ' + JSON.stringify(errs));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
