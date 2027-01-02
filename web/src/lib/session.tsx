import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Me } from './api.ts';

interface Session { me: Me | null | undefined; failed: boolean; refresh: () => Promise<Me | null>; setMe: (me: Me | null) => void }
const Context = createContext<Session>(null!);
export const useSession = () => useContext(Context);

/** `me` is undefined while we find out, and null when nobody is signed in. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>();
  const [failed, setFailed] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const next = await api<Me | null>('/auth/me');
      setMe(next);
      setFailed(false);
      return next;
    } catch (err) {
      setFailed(true);
      throw err;
    }
  }, []);
  useEffect(() => {
    refresh().catch(() => {});
    const out = () => setMe(null);
    window.addEventListener('wt:signed-out', out);
    return () => window.removeEventListener('wt:signed-out', out);
  }, [refresh]);
  return <Context value={useMemo(() => ({ me, failed, refresh, setMe }), [me, failed, refresh])}>{children}</Context>;
}
