import { PRODUCTS } from '#shared';

const NAMES = new Map<string, string>(PRODUCTS.map((p) => [p.sku, p.name]));
export const productName = (sku: string | null) => (sku ? (NAMES.get(sku) ?? null) : null);

/** How far someone has faded: in full colour for three weeks, all text by day 120. */
export const fade = (days: number | null) => (days === null ? 0 : Math.max(0, Math.min(1, (days - 21) / 99)));

/**
 * A client, shown as the last thing they bought, or undressed if they haven't yet. The longer they have been quiet,
 * the more of the picture turns into characters, from the ground up. `live` keeps both
 * layers in place, for pictures that change while you watch.
 */
export function Look({ sku, quiet = 0, face, live, className = '' }: { sku: string | null; quiet?: number; face?: boolean; live?: boolean; className?: string }) {
  const pic = sku && NAMES.has(sku) ? sku : 'bare';
  return (
    <span className={`look ${face ? 'look--face' : ''} ${className}`} style={{ '--q': quiet } as React.CSSProperties} aria-hidden="true">
      <img className="look__cloth" src={`/looks/${pic}.webp`} alt="" draggable={false} />
      {(quiet > 0 || live) && <img className="look__text" src={`/looks/${pic}-text.webp`} alt="" draggable={false} />}
    </span>
  );
}
