import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

export function TopBar({ title, back, actions, sub }: { title: string; back?: string; actions?: ReactNode; sub?: ReactNode }) {
  const nav = useNavigate();
  return (
    <header className="sticky top-0 z-20 bg-surface/95 px-3 pb-2 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur">
      <div className="flex min-h-12 items-center gap-1">
        {back && <button aria-label="بازگشت" onClick={() => nav(back)} className="grid size-11 place-items-center rounded-full hover:bg-stone-200/60"><ArrowRight size={22} /></button>}
        <div className="min-w-0 flex-1 px-1">
          <h1 className="truncate text-xl font-bold">{title}</h1>
          {sub && <div className="truncate text-[13px] text-muted">{sub}</div>}
        </div>
        {actions}
      </div>
    </header>
  );
}
