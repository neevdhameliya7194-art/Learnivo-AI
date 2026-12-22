/**
 * Elliptic curves over a small prime field: y² = x³ + ax + b (mod p).
 * Points are added with the chord-and-tangent rule, multiplied by double-and-add (left to right),
 * and used for a Diffie–Hellman exchange (ECDH). Deterministic, no AI.
 */

export const ECC_LIMITS = { minP: 5, maxP: 251, maxKey: 9999 } as const;

/** A point on the curve; null is the point at infinity O, the identity. */
export type EccPoint = { x: number; y: number } | null;

export interface EccInput {
  p: number;
  a: number;
  b: number;
  gx: number;
  gy: number;
  /** Alice's and Bob's private keys. */
  ka: number;
  kb: number;
}

export interface EccStep {
  bit: string;
  /** The multiple of G held after this step. */
  multiple: number;
  point: EccPoint;
  note: string;
}

export interface EccResult {
  input: EccInput;
  points: { x: number; y: number }[];
  /** Number of points including O. */
  count: number;
  /** Smallest n > 0 with nG = O. */
  order: number;
  pubA: EccPoint;
  pubB: EccPoint;
  shared: EccPoint;
  sharedB: EccPoint;
  steps: EccStep[];
  lines: string[];
  answer: string;
}

const eccMod = (n: number, p: number) => ((n % p) + p) % p;

/** The inverse of n modulo the prime p, by the extended Euclidean algorithm. */
export function eccInverse(n: number, p: number): number {
  let [r0, r1] = [p, eccMod(n, p)];
  let [t0, t1] = [0, 1];
  while (r1 !== 0) {
    const q = Math.floor(r0 / r1);
    [r0, r1] = [r1, r0 - q * r1];
    [t0, t1] = [t1, t0 - q * t1];
  }
  return eccMod(t0, p);
}

export const showEccPoint = (pt: EccPoint) => (pt ? `(${pt.x}, ${pt.y})` : 'O');

/** P + Q with the slope used (null when the sum needs no slope). */
export function addEccPoints(P: EccPoint, Q: EccPoint, a: number, p: number): { point: EccPoint; slope: number | null } {
  if (!P) return { point: Q, slope: null };
  if (!Q) return { point: P, slope: null };
  if (P.x === Q.x && eccMod(P.y + Q.y, p) === 0) return { point: null, slope: null };
  const same = P.x === Q.x;
  const top = same ? 3 * P.x * P.x + a : Q.y - P.y;
  const bottom = same ? 2 * P.y : Q.x - P.x;
  const slope = eccMod(eccMod(top, p) * eccInverse(bottom, p), p);
  const x = eccMod(slope * slope - P.x - Q.x, p);
  return { point: { x, y: eccMod(slope * (P.x - x) - P.y, p) }, slope };
}

export function multiplyEccPoint(k: number, P: EccPoint, a: number, p: number): EccPoint {
  let out: EccPoint = null;
  for (const bit of k.toString(2)) {
    out = addEccPoints(out, out, a, p).point;
    if (bit === '1') out = addEccPoints(out, P, a, p).point;
  }
  return out;
}

const eccPrime = (n: number) => {
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return n > 1;
};

const eccWhole = (text: string) => {
  const t = text.trim().replace(/−/g, '-');
  return /^-?\d{1,6}$/.test(t) ? Number(t) : null;
};

export function parseEcc(pText: string, aText: string, bText: string, gText: string, kaText: string, kbText: string): { values?: EccInput; error?: string } {
  const p = eccWhole(pText);
  if (p === null || p < ECC_LIMITS.minP || p > ECC_LIMITS.maxP || !eccPrime(p)) return { error: `p must be a prime from ${ECC_LIMITS.minP} to ${ECC_LIMITS.maxP}.` };
  const a0 = eccWhole(aText);
  const b0 = eccWhole(bText);
  if (a0 === null || b0 === null) return { error: 'a and b must be whole numbers, such as 2 or −4.' };
  const a = eccMod(a0, p);
  const b = eccMod(b0, p);
  if (eccMod(4 * a * a * a + 27 * b * b, p) === 0) return { error: `4a³ + 27b² is 0 mod ${p}, so this curve is singular and cannot be used. Change a or b.` };
  const m = /^\(?\s*(\d{1,3})\s*[,\s]\s*(\d{1,3})\s*\)?$/.exec(gText.trim());
  if (!m) return { error: 'Type the base point G as two numbers, such as 5, 1.' };
  const gx = Number(m[1]);
  const gy = Number(m[2]);
  if (gx >= p || gy >= p) return { error: `The coordinates of G must be from 0 to ${p - 1}.` };
  const left = eccMod(gy * gy, p);
  const right = eccMod(gx * gx * gx + a * gx + b, p);
  if (left !== right) return { error: `(${gx}, ${gy}) is not on the curve: y² = ${left} but x³ + ax + b = ${right} (mod ${p}).` };
  const ka = eccWhole(kaText);
  const kb = eccWhole(kbText);
  for (const [who, k] of [['Alice', ka], ['Bob', kb]] as const) if (k === null || k < 1 || k > ECC_LIMITS.maxKey) return { error: `${who}’s private key must be a whole number from 1 to ${ECC_LIMITS.maxKey}.` };
  return { values: { p, a, b, gx, gy, ka: ka!, kb: kb! } };
}

function eccSlopeNote(P: EccPoint, Q: EccPoint, a: number, p: number, slope: number): string {
  const same = P!.x === Q!.x;
  return same
    ? `λ = (3·${P!.x}² + ${a})/(2·${P!.y}) = ${slope} mod ${p}`
    : `λ = (${Q!.y} − ${P!.y})/(${Q!.x} − ${P!.x}) = ${slope} mod ${p}`;
}

export function solveEcc(input: EccInput): EccResult {
  const { p, a, b, ka, kb } = input;
  const G = { x: input.gx, y: input.gy };
  const points: { x: number; y: number }[] = [];
  for (let x = 0; x < p; x++) {
    const rhs = eccMod(x * x * x + a * x + b, p);
    for (let y = 0; y < p; y++) if ((y * y) % p === rhs) points.push({ x, y });
  }
  let order = 1;
  for (let at: EccPoint = G; at; at = addEccPoints(at, G, a, p).point) order++;

  const steps: EccStep[] = [];
  let at: EccPoint = null;
  let multiple = 0;
  for (const [i, bit] of [...ka.toString(2)].entries()) {
    if (i === 0) {
      at = G;
      multiple = 1;
      steps.push({ bit, multiple, point: at, note: `The leading bit is 1: start with G = ${showEccPoint(G)}.` });
      continue;
    }
    const twice = addEccPoints(at, at, a, p);
    let note = `Double: 2·${showEccPoint(at)} = ${showEccPoint(twice.point)}${twice.slope === null ? '' : `, ${eccSlopeNote(at, at, a, p, twice.slope)}`}.`;
    at = twice.point;
    multiple *= 2;
    if (bit === '1') {
      const plus = addEccPoints(at, G, a, p);
      note += ` The bit is 1, so add G: ${showEccPoint(at)} + ${showEccPoint(G)} = ${showEccPoint(plus.point)}${plus.slope === null ? '' : `, ${eccSlopeNote(at, G, a, p, plus.slope)}`}.`;
      at = plus.point;
      multiple++;
    } else note += ' The bit is 0, so nothing is added.';
    steps.push({ bit, multiple, point: at, note });
  }

  const pubA = at;
  const pubB = multiplyEccPoint(kb, G, a, p);
  const shared = multiplyEccPoint(ka, pubB, a, p);
  const sharedB = multiplyEccPoint(kb, pubA, a, p);
  const count = points.length + 1;
  const lines = [
    `The curve has ${points.length} points plus O, so ${count} in all. Hasse’s bound allows ${Math.ceil(p + 1 - 2 * Math.sqrt(p))} to ${Math.floor(p + 1 + 2 * Math.sqrt(p))}.`,
    `G has order ${order}: ${order}G = O. ${order === count ? 'G generates every point.' : `G reaches ${order} of the ${count} points.`}`,
    `Alice publishes A = ${ka}G = ${showEccPoint(pubA)}; Bob publishes B = ${kb}G = ${showEccPoint(pubB)}.`,
    `Alice computes ${ka}B = ${showEccPoint(shared)}; Bob computes ${kb}A = ${showEccPoint(sharedB)}.`,
  ];
  const weak = shared === null;
  const answer = weak
    ? `The shared point is O, so these keys give no usable secret: ${ka} × ${kb} is a multiple of the order ${order}.`
    : `Alice and Bob share the secret point ${showEccPoint(shared)} = ${ka} × ${kb} × G.`;
  return { input, points, count, order, pubA, pubB, shared, sharedB, steps, lines, answer };
}
