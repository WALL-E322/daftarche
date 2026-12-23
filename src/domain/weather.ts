export type WeatherRules = { cold_c: number; freeze_c: number; rain_mm: number; prob_bad: number; prob_warn: number; heat_c: number; wind_kmh: number };
export const DEFAULT_RULES: WeatherRules = { cold_c: 4, freeze_c: 0, rain_mm: 1, prob_bad: 60, prob_warn: 30, heat_c: 35, wind_kmh: 40 };
export const RULE_RANGES: Record<keyof WeatherRules, [number, number, string]> = {
  cold_c: [-10, 15, 'کمینه‌ی دما برای «سرد» (°C)'],
  freeze_c: [-20, 5, 'کمینه‌ی دما برای «یخبندان» (°C)'],
  rain_mm: [0.1, 20, 'بارش روزانه (میلی‌متر)'],
  prob_bad: [10, 100, 'احتمال بارش برای «نامناسب» (٪)'],
  prob_warn: [5, 95, 'احتمال بارش برای «با احتیاط» (٪)'],
  heat_c: [25, 50, 'بیشینه‌ی دما برای «گرما» (°C)'],
  wind_kmh: [10, 120, 'سرعت باد (کیلومتر بر ساعت)'],
};
export type Day = { date: string; code: number; tmax: number; tmin: number; rain: number; prob: number | null; wind: number };
export type Advice = { level: 'ok' | 'warn' | 'bad'; reasons: string[] };

export function validateRules(r: WeatherRules): string | null {
  for (const k of Object.keys(RULE_RANGES) as (keyof WeatherRules)[]) {
    const [lo, hi, label] = RULE_RANGES[k];
    if (!Number.isFinite(r[k]) || r[k] < lo || r[k] > hi) return `${label} باید بین ${lo.toLocaleString('fa-IR')} و ${hi.toLocaleString('fa-IR')} باشد.`;
  }
  if (r.freeze_c > r.cold_c) return 'دمای «یخبندان» باید کمتر یا مساوی دمای «سرد» باشد.';
  if (r.prob_warn >= r.prob_bad) return 'احتمال بارش «با احتیاط» باید کمتر از «نامناسب» باشد.';
  return null;
}

export function adviseDay(d: Day, r: WeatherRules): Advice {
  const bad: string[] = [], warn: string[] = [];
  const f = (n: number) => n.toLocaleString('fa-IR');
  if (d.tmin <= r.freeze_c) bad.push('یخبندان؛ بتن تازه یخ می‌زند');
  else if (d.tmin <= r.cold_c) bad.push(`سرد (زیر ${f(r.cold_c)} درجه)؛ بتن نیاز به محافظت دارد`);
  const p = d.prob ?? 0;
  if (d.rain >= r.rain_mm || p >= r.prob_bad) bad.push('احتمال بارش؛ بتن‌ریزی و کار بیرونی را عقب بیندازید');
  else if (p >= r.prob_warn) warn.push('احتمال بارش کم؛ پوشش آماده باشد');
  if (d.tmax >= r.heat_c) warn.push('گرمای زیاد؛ آب‌دهی و عمل‌آوری بتن');
  if (d.wind >= r.wind_kmh) warn.push('باد شدید؛ کار در ارتفاع و قالب‌بندی با احتیاط');
  return { level: bad.length ? 'bad' : warn.length ? 'warn' : 'ok', reasons: [...bad, ...warn] };
}

export function wmo(code: number): [string, string] {
  if (code === 0) return ['☀️', 'صاف'];
  if (code <= 3) return ['⛅', 'نیمه‌ابری'];
  if (code === 45 || code === 48) return ['🌫️', 'مه'];
  if (code >= 51 && code <= 57) return ['🌦️', 'نم‌نم باران'];
  if (code >= 61 && code <= 67) return ['🌧️', 'باران'];
  if (code >= 71 && code <= 77) return ['❄️', 'برف'];
  if (code >= 80 && code <= 82) return ['🌧️', 'رگبار'];
  if (code === 85 || code === 86) return ['🌨️', 'بارش برف'];
  if (code >= 95) return ['⛈️', 'رعد و برق'];
  return ['🌡️', 'نامشخص'];
}
