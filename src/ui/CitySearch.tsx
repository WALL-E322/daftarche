import { MapPin, Search } from 'lucide-react';
import { useState } from 'react';
import { faNum } from '../lib/format';
import { Button, ErrorText, Input } from './kit';

export type City = { name: string; region: string; lat: number; lon: number };
export function CitySearch({ value, onChange }: { value: City | null; onChange: (c: City | null) => void }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<City[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const search = async () => {
    if (q.trim().length < 2) { setErr('حداقل دو حرف از نام شهر را بنویسید.'); return; }
    setErr(null); setLoading(true);
    try {
      const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: q.trim(), count: '6', language: 'fa', countryCode: 'IR' }));
      const data = await r.json();
      const list: City[] = (data.results || []).map((x: { name: string; admin1?: string; latitude: number; longitude: number; population?: number }) => ({ name: x.name, region: x.admin1 || '', lat: x.latitude, lon: x.longitude, pop: x.population }));
      setRes(list);
      if (!list.length) setErr(`شهری با «${q}» پیدا نشد. املای دیگری امتحان کنید.`);
    } catch { setErr('جستجو انجام نشد. اینترنت را بررسی کنید.'); } finally { setLoading(false); }
  };
  if (value) return (
    <div className="flex items-center gap-2 rounded-xl border-[1.5px] border-line bg-white px-3.5 py-2.5">
      <MapPin size={18} className="text-brand" /><span className="flex-1"><b>{value.name}</b> <span className="text-sm text-muted">{value.region}</span></span>
      <Button variant="ghost" size="sm" onClick={() => onChange(null)}>تغییر</Button>
    </div>
  );
  return (
    <div>
      <div className="flex gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), search())} placeholder="نام شهر، مثلاً فردوس" aria-label="نام شهر" />
        <Button type="button" variant="soft" onClick={search} disabled={loading} aria-label="جستجوی شهر"><Search size={18} /></Button>
      </div>
      <ErrorText>{err}</ErrorText>
      {res && res.length > 0 && (
        <div className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
          {res.map((c, i) => (
            <button key={i} type="button" onClick={() => { onChange(c); setRes(null); }} className="flex w-full items-center gap-2 border-b border-line px-3.5 py-3 text-start last:border-0 hover:bg-brand-soft/40">
              <MapPin size={16} className="text-muted" /><b>{c.name}</b><span className="text-sm text-muted">{c.region}</span>
              {'pop' in c && (c as City & { pop?: number }).pop ? <span className="ms-auto text-xs text-muted">{faNum((c as City & { pop: number }).pop)} نفر</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
