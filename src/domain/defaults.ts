export const PARTNER_COLORS = ['#2563EB', '#0D9488', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#57534E', '#92400E'];

export const DEFAULT_LISTS = {
  category: [
    { label: 'مصالح', icon: 'BrickWall', system_key: 'material' },
    { label: 'دستمزد', icon: 'HardHat', system_key: null },
    { label: 'جاری و تنخواه', icon: 'Receipt', system_key: null },
    { label: 'ماشین‌آلات و حمل', icon: 'Truck', system_key: null },
    { label: 'سایر', icon: 'Package', system_key: 'other' },
  ],
  party_role: ['فروشنده‌ی مصالح', 'اکیپ', 'کارگر روزمزد', 'کارگر قراردادی', 'مهندس ناظر', 'مالک زمین', 'سایر'].map((label) => ({ label, icon: null, system_key: null })),
  delay_reason: ['هوا', 'نیامدن اکیپ', 'نرسیدن مصالح', 'پول', 'ناظر یا مجوز', 'سایر'].map((label, i) => ({ label, icon: null, system_key: i === 0 ? 'weather' : null })),
};
export const DEFAULT_UNITS = ['عدد', 'کیسه', 'شاخه', 'متر', 'مترمکعب', 'کیلو', 'تن', 'سرویس'];
export const CATEGORY_ICONS = ['BrickWall', 'HardHat', 'Receipt', 'Truck', 'Package', 'Wrench', 'Zap', 'Droplets', 'PaintRoller', 'Hammer', 'Lamp', 'DoorOpen'];

/** الگوی برنامه‌ی «ساختمان مسکونی کوچک» (اسپک بخش ۱۱). */
export const PLAN_TEMPLATE: { title: string; items: string[] }[] = [
  { title: 'مجوز و نقشه', items: ['گرفتن پروانه', 'نقشه‌های معماری و سازه', 'معرفی ناظر از نظام مهندسی'] },
  { title: 'تخریب و گودبرداری', items: ['تخریب', 'گودبرداری', 'رگلاژ کف با نقشه'] },
  { title: 'فونداسیون', items: ['آرماتوربندی', 'بازدید ناظر', 'بتن‌ریزی', 'آزمایش نمونه‌ی بتن'] },
  { title: 'اسکلت و سقف‌ها', items: ['ستون‌ها', 'قالب‌بندی سقف', 'بازدید ناظر', 'بتن‌ریزی سقف (هوا را چک کن)', 'آزمایش نمونه‌ی بتن'] },
  { title: 'سفت‌کاری', items: ['دیوارچینی', 'لوله‌کشی و برق زیرکار', 'کانال‌ها'] },
  { title: 'نازک‌کاری', items: ['گچ و خاک', 'کاشی و سرامیک', 'کابینت', 'در و پنجره'] },
  { title: 'نما و محوطه', items: ['اجرای نما', 'محوطه‌سازی'] },
  { title: 'تحویل', items: ['پایان‌کار', 'تفکیک', 'تسویه‌ی نهایی با شریک یا مالک'] },
];

export const COOP_TYPES = [
  { id: 'partnership', label: 'شراکت', desc: 'چند شریک، هزینه به نسبت سهم', enabled: true },
  { id: 'solo', label: 'شخصی', desc: 'سازنده‌ی انفرادی', enabled: false },
  { id: 'land_partnership', label: 'مشارکت در ساخت', desc: 'با مالک زمین', enabled: false },
  { id: 'cost_plus', label: 'پیمانی درصدی', desc: 'هزینه + درصد حق‌الزحمه', enabled: false },
  { id: 'per_meter', label: 'پیمانی متری', desc: 'نرخ هر متر', enabled: false },
] as const;
export const METHODS = [
  { id: 'cash', label: 'نقد / کارت' },
  { id: 'cheque', label: 'چک' },
  { id: 'credit', label: 'نسیه' },
] as const;
export const START = '0000-01-01'; // «از ابتدای پروژه»
