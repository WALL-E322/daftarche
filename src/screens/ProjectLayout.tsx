import { ClipboardCheck, HardHat, LayoutDashboard, Lock, Plus, ReceiptText, Scale, Settings } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import { Link, NavLink, Route, Routes, useParams } from 'react-router-dom';
import { useQ } from '../lib/q';
import { getProject, listOptions, listParties } from '../repo/projects';
import { moneyState } from '../repo/money';
import type { Project } from '../repo/types';
import { jalali } from '../lib/format';
import { Button, cx } from '../ui/kit';
import { TopBar } from '../ui/TopBar';
import { ExpenseSheet } from './ExpenseSheet';
import { Summary } from './Summary';
import { Expenses } from './Expenses';
import { Settlement } from './Settlement';
import { Commitments } from './Commitments';
import { Site } from './Site';
import type { Expense } from '../repo/types';

type Ctx = { project: Project; closed: boolean; openExpense: (e?: Expense) => void };
const ProjectCtx = createContext<Ctx>(null as never);
export const useProject = () => useContext(ProjectCtx);

/** داده‌های مشترک پروژه که چند صفحه لازم دارند. */
export function useProjectData(id: string) {
  const money = useQ(['money', id], () => moneyState(id));
  const cats = useQ(['options', id, 'category', 'all'], () => listOptions(id, 'category', true));
  const parties = useQ(['parties', id, 'all'], () => listParties(id, true));
  return { money: money.data, cats: cats.data ?? [], parties: parties.data ?? [] };
}

export function ProjectLayout() {
  const { id = '' } = useParams();
  const project = useQ(['project', id], () => getProject(id));
  const [sheet, setSheet] = useState<{ open: boolean; expense?: Expense }>({ open: false });
  if (project.isLoading) return null;
  const p = project.data;
  if (!p) return <div className="p-6">پروژه پیدا نشد. <Link className="text-brand" to="/">بازگشت</Link></div>;
  const closed = !!p.closed_at;
  const tabs = [
    { to: '', label: 'خلاصه', icon: LayoutDashboard, end: true },
    { to: 'expenses', label: 'خرج‌ها', icon: ReceiptText },
    { to: 'settle', label: 'تسویه', icon: Scale },
    { to: 'commitments', label: 'تعهدات', icon: ClipboardCheck },
    { to: 'site', label: 'کارگاه', icon: HardHat },
  ];
  return (
    <ProjectCtx.Provider value={{ project: p, closed, openExpense: (e) => setSheet({ open: true, expense: e }) }}>
      <div className="pb-40">
        <TopBar title={p.name} back="/" sub={p.city_name ? `${p.city_name} · شراکت` : 'شراکت'}
          actions={<Link to={`/p/${id}/settings`} aria-label="تنظیمات پروژه" className="grid size-11 place-items-center rounded-full hover:bg-stone-200/60"><Settings size={22} /></Link>} />
        {closed && (
          <div className="mx-4 mb-3 flex items-center gap-2 rounded-xl bg-stone-200/80 px-3.5 py-2.5 text-sm text-stone-700" role="status">
            <Lock size={16} /> این پروژه در {jalali(p.closed_at!.slice(0, 10))} بسته شده و فقط‌خواندنی است.
          </div>
        )}
        <div className="px-4">
          <Routes>
            <Route index element={<Summary />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="settle" element={<Settlement />} />
            <Route path="commitments" element={<Commitments />} />
            <Route path="site/*" element={<Site />} />
          </Routes>
        </div>
        {!closed && (
          <div className="pointer-events-none fixed inset-x-0 bottom-[84px] z-10 mx-auto flex max-w-[480px] justify-center">
            <Button size="lg" className="pointer-events-auto rounded-full px-7 shadow-float" onClick={() => setSheet({ open: true })} data-testid="fab-expense"><Plus size={20} /> ثبت خرج</Button>
          </div>
        )}
        <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[480px] border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur" aria-label="بخش‌های پروژه">
          {tabs.map((t) => (
            <NavLink key={t.label} to={t.to ? `/p/${id}/${t.to}` : `/p/${id}`} end={t.end}
              className={({ isActive }) => cx('flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-xs', isActive ? 'font-bold text-brand' : 'text-muted')}>
              {({ isActive }) => (<><span className={cx('grid h-7 w-12 place-items-center rounded-full transition', isActive && 'bg-brand-soft')}><t.icon size={21} strokeWidth={isActive ? 2.2 : 1.75} /></span>{t.label}</>)}
            </NavLink>
          ))}
        </nav>
        <ExpenseSheet open={sheet.open} expense={sheet.expense} onClose={() => setSheet({ open: false })} />
      </div>
    </ProjectCtx.Provider>
  );
}
