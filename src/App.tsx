import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { db } from './db/client';
import type { InitInfo } from './db/protocol';
import { queryClient } from './lib/q';
import { ensureGlobalUnits } from './repo/projects';
import { ToastProvider } from './ui/Toast';
import { Home } from './screens/Home';
import { NewProject } from './screens/NewProject';
import { ProjectLayout } from './screens/ProjectLayout';
import { ProjectSettings } from './screens/ProjectSettings';
import { Inventory } from './screens/Inventory';
import { AppSettings } from './screens/AppSettings';
import { AlertTriangle } from 'lucide-react';

export function App() {
  const [info, setInfo] = useState<InitInfo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    db.init().then(async (i) => { await ensureGlobalUnits(); setInfo(i); }).catch((e) => setErr(String(e?.message || e)));
  }, []);
  if (err) return <div className="p-6 text-danger">پایگاه داده باز نشد: {err}</div>;
  if (!info) return <div className="grid min-h-dvh place-items-center text-muted">در حال باز کردن دفترچه…</div>;
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <HashRouter>
          {info.mode === 'memory' && (
            <div role="alert" className="sticky top-0 z-30 flex items-center gap-2 bg-danger px-4 py-2.5 text-sm text-white">
              <AlertTriangle size={18} />
              {info.reason === 'locked'
                ? 'دفترچه در تب دیگری باز است. این تب داده‌ها را نگه نمی‌دارد؛ تب دیگر را ببندید و این صفحه را دوباره باز کنید.'
                : 'این مرورگر ذخیره‌ی دائمی ندارد (یا حالت ناشناس است). داده‌ها با بستن صفحه پاک می‌شوند؛ پشتیبان بگیرید.'}
            </div>
          )}
          <div className="mx-auto min-h-dvh max-w-[480px] bg-surface">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/new" element={<NewProject />} />
              <Route path="/inventory" element={<Inventory />} />
              <Route path="/settings" element={<AppSettings dbInfo={info} />} />
              <Route path="/p/:id/settings" element={<ProjectSettings />} />
              <Route path="/p/:id/*" element={<ProjectLayout />} />
            </Routes>
          </div>
        </HashRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
