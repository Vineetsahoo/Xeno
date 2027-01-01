import '../styles/auth.css';
import { forgotSchema, resetSchema, signInSchema, signUpSchema } from '@wear-theory/shared';
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { api } from '../lib/api.ts';
import { curtain } from '../lib/curtain.ts';
import { useSession } from '../lib/session.tsx';
import { Field, Logo } from '../ui/index.tsx';
import SquishSwitch from '../ui/react-bits/SquishSwitch/SquishSwitch.tsx';
import { CareLabel } from './CareLabel.tsx';

type Mode = 'signin' | 'signup' | 'forgot' | 'reset';
type Fields = 'name' | 'workspace' | 'email' | 'password';
const COPY: Record<Mode, { title: string; text: string; button: string; busy: string }> = {
  signup: { title: 'Sew your name in', text: 'Your workspace is private to you. You can load a sample brand to look around first.', button: 'Create workspace', busy: 'Creating workspace' },
  signin: { title: 'Back to the studio', text: 'Sign in to pick up where you left off.', button: 'Sign in', busy: 'Signing in' },
  forgot: { title: 'Lost your thread?', text: "Enter your email and we'll send a link to choose a new password.", button: 'Send reset link', busy: 'Sending' },
  reset: { title: 'Choose a new password', text: 'This signs you out everywhere else.', button: 'Save password', busy: 'Saving' },
};
const TITLE: Record<Mode, string> = { signup: 'Create a workspace', signin: 'Sign in', forgot: 'Reset your password', reset: 'Choose a new password' };

/** Rough strength: length matters most, variety helps, repeats don't. */
function strength(p: string) {
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((r) => r.test(p)).length;
  return Math.min(1, (Math.min(p.length, new Set(p).size * 2) / 16) * 0.8 + (p ? kinds * 0.05 : 0));
}

export default function AuthPage({ mode }: { mode: Mode }) {
  const { me, refresh } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', workspace: '', email: '', password: '' });
  const [sampleData, setSampleData] = useState(true);
  const [errors, setErrors] = useState<Partial<Record<Fields | 'form', string>>>({});
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [sent, setSent] = useState(false);
  const [nudge, setNudge] = useState(0);
  const leaving = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const copy = COPY[mode];
  const token = mode === 'reset' ? location.hash.slice(1) : '';
  const asked = (location.state as { from?: string } | null)?.from;
  const next = asked?.startsWith('/app') ? asked : '/app';

  useEffect(() => { document.title = `${TITLE[mode]} | Wear Theory`; setErrors({}); setSent(false); setShow(false); }, [mode]);
  if (me && !leaving.current && mode !== 'reset') return <Navigate to={next} replace />;

  const bind = (key: Fields) => ({
    name: key, value: values[key], required: true, error: errors[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => { setValues((v) => ({ ...v, [key]: e.target.value })); if (errors[key] || errors.form) setErrors({}); },
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const body = { ...values, sampleData, token };
    const schema = { signup: signUpSchema, signin: signInSchema, forgot: forgotSchema, reset: resetSchema }[mode];
    const check = schema.safeParse(body);
    if (!check.success) {
      const found: typeof errors = {};
      for (const i of check.error.issues) found[(i.path[0] === 'token' ? 'form' : (i.path[0] as Fields)) ?? 'form'] ??= i.path[0] === 'token' ? 'This link is incomplete. Open it again from your email.' : i.message;
      setErrors(found);
      setNudge((n) => n + 1);
      form.current?.querySelector<HTMLInputElement>(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      await api(`/auth/${mode}`, 'POST', check.data);
      if (mode === 'forgot') return setSent(true);
      leaving.current = true;
      await curtain(async () => { await refresh(); navigate(mode === 'signin' ? next : '/app', { replace: true }); });
    } catch (err) {
      leaving.current = false;
      setErrors({ form: (err as Error).message });
      setNudge((n) => n + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth" data-theme="dark">
      <main className="auth__form">
        <Link to="/" className="auth__brand"><Logo size={30} />Wear Theory</Link>
        <div className="auth__body">
          {sent ? (
            <div className="stack" role="status">
              <h1>Check your email</h1>
              <p className="hint">If {values.email} has an account, a reset link is on its way. It works once and expires in 30 minutes.</p>
              <Link className="btn" to="/signin">Back to sign in</Link>
            </div>
          ) : (
            <form ref={form} className="stack" onSubmit={submit} noValidate>
              <div><h1>{copy.title}</h1><p className="hint">{copy.text}</p></div>
              {mode === 'signup' && (
                <div className="auth__pair">
                  <Field label="Your name" autoComplete="name" autoFocus maxLength={80} {...bind('name')} />
                  <Field label="Brand name" autoComplete="organization" maxLength={60} {...bind('workspace')} />
                </div>
              )}
              {mode !== 'reset' && <Field label="Email" type="email" autoComplete="email" inputMode="email" autoFocus={mode !== 'signup'} {...bind('email')} />}
              {mode !== 'forgot' && (
                <div className="auth__password">
                  <Field label="Password" type={show ? 'text' : 'password'} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} hint={mode === 'signin' ? undefined : 'At least 10 characters. A short sentence works well.'} {...bind('password')} />
                  <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-pressed={show} aria-label="Show password">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                  {mode === 'signin' && <Link to="/forgot">Forgot password?</Link>}
                </div>
              )}
              {mode === 'signup' && (
                <div className="auth__sample">
                  <div><p>Load the sample brand</p><p className="hint">60 shoppers with orders and campaign history. Clear it any time in settings.</p></div>
                  <SquishSwitch checked={sampleData} onChange={setSampleData} ariaLabel="Load the sample brand" trackColor="#2c3125" trackOnColor="#a8ff00" thumbColor="#f3f7ea" thumbOnColor="#0b0e05" />
                </div>
              )}
              {errors.form && <p className="error" role="alert">{errors.form}</p>}
              <button className="btn btn--lime btn--lg" disabled={busy}>{busy ? copy.busy : copy.button}</button>
              <p className="auth__other">
                {mode === 'signup' ? <>Already have a workspace? <Link to="/signin">Sign in</Link></> : mode === 'signin' ? <>New here? <Link to="/signup">Create a workspace</Link></> : <Link to="/signin">Back to sign in</Link>}
              </p>
            </form>
          )}
        </div>
      </main>
      <aside className="auth__stage">
        <CareLabel brand={values.workspace || (mode === 'signup' ? '' : 'Wear Theory')} name={values.name} email={values.email} stitched={mode === 'signin' || mode === 'forgot' ? 1 : strength(values.password)} nudge={nudge} />
      </aside>
    </div>
  );
}
