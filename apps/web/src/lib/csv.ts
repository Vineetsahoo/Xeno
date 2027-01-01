import { shopperSchema } from '@wear-theory/shared';
import type { z } from 'zod';

/** Splits CSV text into cells, following quotes, commas and newlines inside them. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const NAMES: Record<string, string[]> = {
  name: ['name', 'full name', 'customer name', 'customer'], email: ['email', 'email address', 'e-mail'],
  phone: ['phone', 'mobile', 'phone number'], city: ['city', 'town', 'location'], tags: ['tags', 'labels'], opted_out: ['opted_out', 'opted out', 'unsubscribed'],
};

export function readShoppers(text: string): { rows: z.output<typeof shopperSchema>[]; bad: { line: number; why: string }[]; problem?: string } {
  const [head, ...body] = parseCsv(text);
  const find = (k: string) => (head ?? []).findIndex((h) => NAMES[k]!.includes(h.trim().toLowerCase()));
  const at = Object.fromEntries(Object.keys(NAMES).map((k) => [k, find(k)]));
  if (at.name! < 0 || at.email! < 0) return { rows: [], bad: [], problem: 'The first row needs a "name" column and an "email" column.' };
  const rows: z.output<typeof shopperSchema>[] = [], bad: { line: number; why: string }[] = [];
  body.forEach((r, i) => {
    const get = (k: string) => (at[k]! < 0 ? '' : (r[at[k]!] ?? '').trim());
    const parsed = shopperSchema.safeParse({
      name: get('name'), email: get('email'), phone: get('phone'), city: get('city'),
      tags: get('tags').split(/[|;,]/).map((t) => t.trim()).filter(Boolean), opted_out: /^(yes|true|1|y)$/i.test(get('opted_out')),
    });
    if (parsed.success) rows.push(parsed.data);
    else bad.push({ line: i + 2, why: parsed.error.issues[0]!.message });
  });
  return { rows, bad };
}
