import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

// One of OWASP's equivalent scrypt settings: 64 MB per hash, two passes.
const COST: ScryptOptions = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) => scrypt(password.normalize('NFKC'), salt, 32, COST, (e, k) => (e ? no(e) : ok(k))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64url')}$${(await derive(password, salt)).toString('base64url')}`;
}

// Compared against when the account doesn't exist, so both cases take the same time.
const decoy = hashPassword(randomBytes(16).toString('hex'));

export async function checkPassword(password: string, stored: string | undefined) {
  const [, salt, key] = (stored ?? (await decoy)).split('$');
  const same = timingSafeEqual(await derive(password, Buffer.from(salt!, 'base64url')), Buffer.from(key!, 'base64url'));
  return same && stored !== undefined;
}

export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

export const sign = (body: string, secret: string) => createHmac('sha256', secret).update(body).digest('hex');
export function verify(body: string, signature: unknown, secret: string) {
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(typeof signature === 'string' ? signature : '');
  return expected.length === given.length && timingSafeEqual(expected, given);
}
