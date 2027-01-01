/**
 * Technical flats, the way a pattern cutter draws them. Each garment is one half;
 * the other half is its mirror, as it would be when cutting on the fold.
 */
interface Garment { name: string; half: string; seams: string; fabric: string; weave: 'twill' | 'stripe' | 'check' | 'plain' | 'quilt'; wearer: string }

export const GARMENTS: Garment[] = [
  { name: 'Chore jacket', fabric: '#a8ff00', weave: 'twill', wearer: 'Priya, six orders',
    half: 'M100.5 36L82 27L60 37L40 53L21 150L23 160L46 164L59 98L58 208H100.5Z',
    seams: 'M82 27L86 54L100 64M60 37L59 98M22 148L47 153M58 201H100M66 142H92V176H66ZM66 149H92M69 88H90V110H69ZM100 64V208' },
  { name: 'Box-pleat trousers', fabric: '#e9efdb', weave: 'stripe', wearer: 'Dev, quiet 31 days',
    half: 'M100.5 24H70L65 46L55 215L89 217L100.5 88Z',
    seams: 'M69 36H100M84 36L80 96L72 216M76 36L74 60M68 40L80 68M100 36V80M56 207L90 209' },
  { name: 'Camp shirt', fabric: '#5a9100', weave: 'plain', wearer: 'Meera, first order',
    half: 'M100.5 46L84 29L58 39L24 84L46 101L60 85L58 192H100.5Z',
    seams: 'M84 29L77 52L92 54L100 76M58 39L60 85M29 79L50 95M68 96H90V120H68ZM58 185H100M100 76V192' },
  { name: 'Slip dress', fabric: '#cfe6a0', weave: 'plain', wearer: 'Tara, wedding in March',
    half: 'M100.5 76C90 76 82 68 77 57L75 24H72L72 60C72 88 74 98 66 128L48 214C64 222 84 223 100.5 223Z',
    seams: 'M72 60C76 74 86 84 100 86M69 116C80 121 90 122 100 122M72 126L60 218M86 123L82 222' },
  { name: 'Quilted vest', fabric: '#39442a', weave: 'quilt', wearer: 'Arjun, back after 4 months',
    half: 'M100.5 56L86 30L66 38C71 60 67 78 55 90L54 198H100.5Z',
    seams: 'M86 30L82 48L100 62M66 38C73 62 69 82 55 90M54 190H100M62 146H88M62 146V176H88V146M100 56V198' },
  { name: 'Pleated midi', fabric: '#a8ff00', weave: 'stripe', wearer: 'Kavya, orders every season',
    half: 'M100.5 36H71V50L42 206C62 212 82 213 100.5 213Z',
    seams: 'M71 50H100M77 50L56 209M84 50L71 211M92 50L86 213M100 50V213' },
  { name: 'Cotton trench', fabric: '#d8dccb', weave: 'twill', wearer: 'Rohan, never on sale',
    half: 'M100.5 42L84 24L60 34L42 51L25 156L46 163L59 104L47 224H100.5Z',
    seams: 'M84 24L72 60L87 61L100 98M60 34L59 104M27 146L48 152M55 118H100M54 130H100M84 118V130H94V118M62 160L82 154L83 162L63 168ZM100 130V224M60 40L62 78L82 82' },
  { name: 'Khadi kurta', fabric: '#7fbf1a', weave: 'check', wearer: 'Sanya, prefers WhatsApp',
    half: 'M100.5 58L90 28L62 37L29 141L47 149L62 92L55 216H100.5Z',
    seams: 'M90 28C90 40 94 50 100 58M62 37L62 92M32 132L50 140M93 46V104H100M57 178L55 216M56 208H100M100 58V104' },
];

const WEAVE: Record<Garment['weave'], [size: number, path: string]> = {
  twill: [7, 'M-1 8L8 -1'], stripe: [11, 'M5 0V11'], check: [14, 'M7 0V14M0 7H14'], plain: [4, 'M0 2H4'], quilt: [20, 'M0 10L10 0L20 10L10 20Z'],
};

const Halves = ({ d, ...p }: { d: string } & React.SVGProps<SVGPathElement>) => (
  <><path d={d} {...p} /><path d={d} {...p} transform="translate(200 0) scale(-1 1)" /></>
);

export function PatternPiece({ g }: { g: Garment }) {
  return (
    <svg viewBox="0 0 200 240" fill="none" stroke="currentColor" strokeLinejoin="round" aria-hidden="true">
      <Halves d={g.half} strokeWidth="1.1" />
      <Halves d={g.half} strokeWidth="0.7" strokeDasharray="3 3" opacity="0.5" />
      <Halves d={g.seams} strokeWidth="0.7" strokeDasharray="4 2.5" opacity="0.75" />
      {/* Grainline */}
      <path d="M112 132V188M109 137L112 131L115 137M109 183L112 189L115 183" strokeWidth="0.8" />
    </svg>
  );
}

export function Finished({ g, id }: { g: Garment; id: string }) {
  const [size, weave] = WEAVE[g.weave];
  return (
    <svg viewBox="0 0 200 240" fill="none" strokeLinejoin="round" aria-hidden="true">
      <defs>
        <pattern id={`${id}w`} width={size} height={size} patternUnits="userSpaceOnUse"><path d={weave} stroke="#0b0e05" strokeOpacity="0.2" /></pattern>
        <linearGradient id={`${id}l`} x1="0.1" y1="0" x2="0.9" y2="1"><stop stopColor="#fff" stopOpacity="0.5" /><stop offset="0.45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#0b0e05" stopOpacity="0.55" /></linearGradient>
      </defs>
      <Halves d={g.half} fill={g.fabric} />
      <Halves d={g.half} fill={`url(#${id}w)`} />
      <Halves d={g.half} fill={`url(#${id}l)`} />
      <Halves d={g.seams} stroke="#0b0e05" strokeOpacity="0.6" strokeWidth="1" />
    </svg>
  );
}
