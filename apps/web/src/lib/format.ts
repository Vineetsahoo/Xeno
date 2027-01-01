export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
export const inrShort = (n: number) =>
  n >= 1e7 ? `₹${+(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `₹${+(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `₹${+(n / 1e3).toFixed(1)}k` : inr(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '0%');

const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dayTime = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const date = (iso: string) => day.format(new Date(iso));
export const dateTime = (iso: string) => dayTime.format(new Date(iso));

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 30) return plural(Math.round(s / 86400), 'day') + ' ago';
  return date(iso);
}

/** Today as YYYY-MM-DD where the person is, not in UTC. */
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function due(on: string | null): { text: string; late: boolean } {
  if (!on) return { text: 'No date', late: false };
  const days = Math.round((Date.parse(on) - Date.parse(today())) / 86_400_000);
  const text = days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days === -1 ? 'Yesterday' : days < 0 ? `${-days} days late` : days < 7 ? `In ${days} days` : date(`${on}T00:00`);
  return { text, late: days < 0 };
}
export const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
