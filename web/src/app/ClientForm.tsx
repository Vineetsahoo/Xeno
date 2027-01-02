import { shopperSchema, type Shopper } from '#shared';
import { useState, type FormEvent } from 'react';
import { api } from '../lib/api.ts';
import { Field } from '../ui/index.tsx';

export function ClientForm({ shopper, done, cancel }: { shopper?: Shopper; done: (s: Shopper) => void; cancel: () => void }) {
  const [v, setV] = useState({ name: shopper?.name ?? '', email: shopper?.email ?? '', phone: shopper?.phone ?? '', city: shopper?.city ?? '', size: shopper?.size ?? '', tags: shopper?.tags.join(', ') ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const bind = (k: keyof typeof v) => ({ name: k, value: v[k], error: errors[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r = shopperSchema.safeParse({ ...v, tags: v.tags.split(',').map((t) => t.trim()).filter(Boolean), opted_out: shopper?.opted_out });
    if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()));
    setBusy(true);
    try { done(await api<Shopper>(shopper ? `/shoppers/${shopper.customer_id}` : '/shoppers', shopper ? 'PATCH' : 'POST', r.data)); }
    catch (err) { setErrors({ form: (err as Error).message }); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} noValidate>
      <Field label="Name" autoFocus autoComplete="off" {...bind('name')} />
      <Field label="Email" type="email" autoComplete="off" {...bind('email')} />
      <div className="pair"><Field label="Phone" type="tel" autoComplete="off" {...bind('phone')} /><Field label="City" autoComplete="off" {...bind('city')} /></div>
      <Field label="Size" placeholder="M" maxLength={12} autoComplete="off" {...bind('size')} />
      <Field label="Tags" placeholder="wedding, tall" hint="Separate tags with commas." {...bind('tags')} />
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <div className="dialog__foot"><button type="button" className="btn btn--bare" onClick={cancel}>Cancel</button><button className="btn btn--lime" disabled={busy}>{shopper ? 'Save changes' : 'Add client'}</button></div>
    </form>
  );
}
