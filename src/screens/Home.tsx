import { Archive, Boxes, Building2, ChevronLeft, Lock, Plus, Settings, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useQ, useMut } from '../lib/q';
import { listProjects } from '../repo/projects';
import { listInventory, getSetting, setSetting } from '../repo/site';
import { faNum, toman } from '../lib/format';
import { Button, Card, EmptyState, Ring, Tag } from '../ui/kit';
import { TopBar } from '../ui/TopBar';
import { addSampleProject } from '../repo/sample';
import { useState } from 'react';
import { useWeatherAlert } from './Site';

export function Home() {
  const nav = useNavigate();
  const projects = useQ(['projects'], listProjects);
  const inv = useQ(['inventory'], listInventory);
  const onboarded = useQ(['setting', 'onboarded'], () => getSetting('onboarded'));
  const { run, busy } = useMut();
  const [showArchived, setShowArchived] = useState(false);
  if (projects.isLoading || onboarded.isLoading) return null;
  const list = projects.data ?? [];
  const active = list.filter((p) => !p.archived_at);
  const archived = list.filter((p) => p.archived_at);

  if (!list.length && !onboarded.data) {
    return (
      <div className="flex min-h-dvh flex-col px-6 pb-10 pt-16">
        <div className="mb-6 grid size-20 place-items-center rounded-3xl bg-brand text-white shadow-float"><Building2 size={40} strokeWidth={1.6} /></div>
        <h1 className="text-3xl font-bold leading-tight">دفترچه‌ی ساخت</h1>
        <p className="mt-3 text-lg leading-8 text-stone-600">خرج‌های ساختمان را سر کارگاه ثبت کنید و همیشه بدانید سهم هر شریک چقدر است و کی به کی بدهکار است.</p>
        <ul className="mt-6 space-y-3 text-[15px] text-stone-700">
          <li>✓ سریع‌تر از نوشتن در دفتر</li><li>✓ چک‌ها و نسیه‌ها با سررسید</li><li>✓ بدون اینترنت؛ همه‌چیز روی همین گوشی</li>
        </ul>
        <div className="mt-auto space-y-3 pt-10">
          <Button size="lg" block onClick={async () => { await run(() => setSetting('onboarded', '1')); nav('/new'); }}><Plus size={20} /> ساختن اولین پروژه</Button>
          <Button size="lg" block variant="soft" disabled={busy} onClick={() => run(async () => { await setSetting('onboarded', '1'); const id = await addSampleProject(); nav(`/p/${id}`); })}>
            <Sparkles size={20} /> دیدن پروژه‌ی نمونه
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <TopBar title="دفترچه‌ی ساخت" actions={<Link to="/settings" aria-label="تنظیمات برنامه" className="grid size-11 place-items-center rounded-full hover:bg-stone-200/60"><Settings size={22} /></Link>} />
      <div className="px-4">
        {!active.length && <EmptyState icon={<Building2 size={30} />} title="پروژه‌ی فعالی ندارید" action={<Button onClick={() => nav('/new')}><Plus size={18} />پروژه‌ی جدید</Button>}>برای هر ساختمانی که می‌سازید یک پروژه بسازید.</EmptyState>}
        <div className="space-y-3">{active.map((p) => <ProjectCardView key={p.id} p={p} />)}</div>
        <Link to="/inventory" className="mt-4 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card">
          <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand"><Boxes size={22} /></span>
          <span className="flex-1"><b>مانده‌ی مصالح</b><span className="block text-[13px] text-muted">{inv.data?.length ? `${faNum(inv.data.length)} قلم در انبار و کارگاه‌ها` : 'قبل از خرید، ببینید چه چیزی از قبل مانده'}</span></span>
          <ChevronLeft size={20} className="text-muted" />
        </Link>
        {archived.length > 0 && (
          <div className="mt-4">
            <Button variant="ghost" size="sm" onClick={() => setShowArchived((s) => !s)}><Archive size={16} />{showArchived ? 'پنهان کردن بایگانی‌شده‌ها' : `پروژه‌های بایگانی‌شده (${faNum(archived.length)})`}</Button>
            {showArchived && <div className="mt-2 space-y-3 opacity-80">{archived.map((p) => <ProjectCardView key={p.id} p={p} />)}</div>}
          </div>
        )}
      </div>
      <div className="fixed inset-x-0 bottom-5 z-10 mx-auto flex max-w-[480px] justify-center">
        <Button size="lg" className="rounded-full px-7 shadow-float" onClick={() => nav('/new')}><Plus size={20} /> پروژه‌ی جدید</Button>
      </div>
    </div>
  );
}

function ProjectCardView({ p }: { p: Awaited<ReturnType<typeof listProjects>>[number] }) {
  const wx = useWeatherAlert(p);
  const ratio = p.budget ? p.total / p.budget : 0;
  return (
    <Link to={`/p/${p.id}`} className="block">
      <Card className="flex items-center gap-3 transition active:scale-[.99]">
        <div className="relative grid place-items-center">
          {p.budget ? <><Ring value={ratio} size={52} /><span className="absolute text-[11px] font-bold">{faNum(Math.round(ratio * 100))}٪</span></>
            : <span className="grid size-[52px] place-items-center rounded-full bg-brand-soft text-brand"><Building2 size={24} /></span>}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5"><b className="truncate">{p.name}</b>{p.closed_at && <Tag><Lock size={11} />بسته</Tag>}</div>
          <div className="num text-[15px] font-medium">{toman(p.total)}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {p.overdue_cheques > 0 && !p.closed_at && <Tag tone="danger">{faNum(p.overdue_cheques)} چک سررسید گذشته</Tag>}
            {p.soon_cheques > 0 && !p.closed_at && <Tag tone="warning">{faNum(p.soon_cheques)} چک این هفته</Tag>}
            {p.late_items > 0 && !p.closed_at && <Tag tone="danger">{faNum(p.late_items)} کار عقب‌افتاده</Tag>}
            {wx && !p.closed_at && <Tag tone="danger">{wx}</Tag>}
          </div>
        </div>
        <ChevronLeft size={20} className="text-muted" />
      </Card>
    </Link>
  );
}
