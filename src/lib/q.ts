import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false } } });

/** خواندن از SQLite؛ بعد از هر تغییر، همه‌ی پرس‌وجوها دوباره اجرا می‌شوند. */
export function useQ<T>(key: unknown[], fn: () => Promise<T>) {
  return useQuery({ queryKey: key, queryFn: fn });
}
/** اجرای تغییر، نمایش خطای کاربر، و تازه کردن داده‌ها. */
export function useMut() {
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setError(null); setBusy(true);
    try {
      const r = await fn();
      await qc.invalidateQueries();
      return r;
    } catch (e) {
      const msg = (e as Error).message || 'خطا';
      setError(/UNIQUE|CHECK|FOREIGN|constraint/i.test(msg) ? 'این تغییر با داده‌های فعلی نمی‌خواند.' : msg);
      return undefined;
    } finally { setBusy(false); }
  }, [qc]);
  return { run, error, setError, busy };
}
