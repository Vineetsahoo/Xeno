import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import LatticeLoader from './react-bits/LatticeLoader/LatticeLoader.tsx';

export { Logo } from './Logo.tsx';

/** Dissolving type. The second copy is decoration, so screen readers get one. */
export const Melt = ({ children }: { children: string }) => (
  <span className="melt"><span>{children}</span><span aria-hidden="true">{children}</span></span>
);

export function Field({ label, error, hint, children, ...input }: { label: ReactNode; error?: string; hint?: ReactNode; children?: (id: string) => ReactNode } & Omit<ComponentProps<'input'>, 'children'>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children ? children(id) : <input id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={error || hint ? `${id}-note` : undefined} {...input} />}
      {(error || hint) && <p id={`${id}-note`} className={error ? 'error' : 'hint'}>{error ?? hint}</p>}
    </div>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={id} onClose={onClose} onMouseDown={(e) => e.target === ref.current && ref.current.close()}>
      <div className="dialog__head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={() => ref.current?.close()}><X size={20} /></button>
      </div>
      {open && children}
    </dialog>
  );
}

type Say = (text: string, kind?: 'ok' | 'bad') => void;
const ToastContext = createContext<Say>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<{ id: number; text: string; kind: string }[]>([]);
  const next = useRef(0);
  const drop = (id: number) => setList((l) => l.filter((t) => t.id !== id));
  const say = useCallback<Say>((text, kind = 'ok') => {
    const id = next.current++;
    setList((l) => [...l.slice(-2), { id, text, kind }]);
    setTimeout(() => drop(id), kind === 'bad' ? 8000 : 4000);
  }, []);
  return (
    <ToastContext value={say}>
      {children}
      <div className="toasts" role="status">
        {list.map((t) => (
          <div key={t.id} className={`toast toast--${t.kind}`}>
            <span>{t.text}</span>
            <button className="icon-btn" aria-label="Dismiss" onClick={() => drop(t.id)}><X size={16} /></button>
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export const Loading = ({ label = 'Loading' }: { label?: string }) => (
  <div className="loading"><LatticeLoader label={label} pattern="ripple" color="var(--accent)" showTimer={false} /></div>
);
export const Problem = ({ text, retry }: { text: string; retry?: () => void }) => (
  <div className="empty" role="alert"><p>{text}</p>{retry && <button className="btn" onClick={retry}>Try again</button>}</div>
);
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty"><h3>{title}</h3>{children}</div>
);

/** Runs an action, tracks that it is busy, and says so if it fails. */
export function useAction() {
  const say = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async <T,>(key: string, fn: () => Promise<T>, done?: string): Promise<T | undefined> => {
    setBusy(key);
    try {
      const out = await fn();
      if (done) say(done);
      return out;
    } catch (err) {
      say((err as Error).message, 'bad');
    } finally {
      setBusy(null);
    }
  }, [say]);
  return { busy, run };
}
