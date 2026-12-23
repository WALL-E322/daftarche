import { AnimatePresence, motion } from 'framer-motion';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type T = { id: number; text: string; undo?: () => void | Promise<void> };
const Ctx = createContext<(text: string, undo?: T['undo']) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<T | null>(null);
  const timer = useRef<number>(0);
  const show = useCallback((text: string, undo?: T['undo']) => {
    window.clearTimeout(timer.current);
    setT({ id: Date.now(), text, undo });
    timer.current = window.setTimeout(() => setT(null), undo ? 5000 : 2600);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4" aria-live="polite">
        <AnimatePresence>
          {t && (
            <motion.div key={t.id} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }}
              className="pointer-events-auto flex max-w-[440px] items-center gap-3 rounded-2xl bg-stone-900 px-4 py-3 text-[15px] text-white shadow-float">
              <span className="flex-1">{t.text}</span>
              {t.undo && (
                <button className="min-h-9 rounded-lg px-2 font-bold text-amber-300" onClick={async () => { const u = t.undo; setT(null); await u?.(); }}>
                  برگرداندن
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
