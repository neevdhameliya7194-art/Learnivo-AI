/**
 * Linear congruential generator: x' = (a·x + c) mod m, u = x / m.
 *   Hull–Dobell (c ≠ 0): the period is m for every seed exactly when
 *     1. gcd(c, m) = 1    2. every prime factor of m divides a − 1    3. if 4 divides m, 4 divides a − 1
 *   c = 0: 0 is stuck, so the period is at most m − 1 (reached for prime m and a primitive root a)
 * The period is also counted by running the generator. Deterministic, no AI.
 */

export const LCG_LIMITS = { m: 4096, shown: 24 } as const;

export interface LcgInput {
  a: number;
  c: number;
  m: number;
  seed: number;
}

export interface LcgCheck {
  ok: boolean;
  text: string;
}

export interface LcgResult {
  input: LcgInput;
  /** x0, x1, … up to the last value before one comes back. */
  xs: number[];
  /** Values at the start that never come back. */
  tail: number;
  period: number;
  checks: LcgCheck[];
  /** One note for each of the first numbers made. */
  notes: string[];
  answer: string;
}

const gcdLcg = (a: number, b: number): number => (b === 0 ? a : gcdLcg(b, a % b));

function primesOf(m: number): number[] {
  const out: number[] = [];
  let k = m;
  for (let p = 2; p * p <= k; p++) {
    if (k % p) continue;
    out.push(p);
    while (k % p === 0) k /= p;
  }
  if (k > 1) out.push(k);
  return out;
}

export function parseLcg(aText: string, cText: string, mText: string, seedText: string): { values?: LcgInput; error?: string } {
  const [a, c, m, seed] = [aText, cText, mText, seedText].map((t) => (/^\d{1,6}$/.test(t.trim()) ? Number(t) : NaN)) as [number, number, number, number];
  if (!(m >= 2 && m <= LCG_LIMITS.m)) return { error: `The modulus m must be a whole number from 2 to ${LCG_LIMITS.m}.` };
  if (!(a >= 1 && a < m)) return { error: `The multiplier a must be a whole number from 1 to m − 1 = ${m - 1}.` };
  if (!(c >= 0 && c < m)) return { error: `The increment c must be a whole number from 0 to m − 1 = ${m - 1}.` };
  if (!(seed >= 0 && seed < m)) return { error: `The seed must be a whole number from 0 to m − 1 = ${m - 1}.` };
  return { values: { a, c, m, seed } };
}

export function showU(x: number, m: number): string {
  return (x / m).toFixed(3);
}

export function solveLcg(input: LcgInput): LcgResult {
  const { a, c, m, seed } = input;
  const seen = new Map<number, number>();
  const xs: number[] = [];
  let x = seed;
  while (!seen.has(x)) {
    seen.set(x, xs.length);
    xs.push(x);
    x = (a * x + c) % m;
  }
  const tail = seen.get(x)!;
  const period = xs.length - tail;
  const primes = primesOf(m);
  const checks: LcgCheck[] = [];
  if (c > 0) {
    const g = gcdLcg(c, m);
    checks.push({ ok: g === 1, text: `c = ${c} and m = ${m} must have no common factor: gcd = ${g}.` });
    const bad = primes.filter((p) => (a - 1) % p !== 0);
    checks.push({ ok: !bad.length, text: `Every prime factor of m (${primes.join(', ')}) must divide a − 1 = ${a - 1}: ${bad.length ? `${bad.join(', ')} ${bad.length === 1 ? 'does' : 'do'} not` : 'yes'}.` });
    if (m % 4 === 0) checks.push({ ok: (a - 1) % 4 === 0, text: `4 divides m, so 4 must divide a − 1 = ${a - 1}: ${(a - 1) % 4 === 0 ? 'yes' : 'no'}.` });
  } else {
    const prime = primes.length === 1 && primes[0] === m;
    checks.push({ ok: false, text: 'c = 0: the number 0 would only ever give 0 again, so the period cannot be m.' });
    checks.push({ ok: prime, text: prime ? `m = ${m} is prime, so some multipliers reach the best possible period, m − 1 = ${m - 1}.` : `m = ${m} is not prime, so not even m − 1 can be reached.` });
  }
  const notes: string[] = [];
  for (let n = 0; n < LCG_LIMITS.shown; n++) {
    const now = n < xs.length ? xs[n]! : xs[tail + ((n - tail) % period)]!;
    const next = (a * now + c) % m;
    notes.push(`x${n + 1} = (${a} × ${now} + ${c}) mod ${m} = ${a * now + c} mod ${m} = ${next}, so u = ${next}/${m} = ${showU(next, m)}.`);
    if (n + 1 >= xs.length) {
      notes[n] += tail === 0 ? ` This is the seed again: from here everything repeats.` : ` ${next} was there before: from here everything repeats.`;
      break;
    }
  }
  const values = `${period} number${period === 1 ? '' : 's'}`;
  let answer: string;
  if (period === m) answer = `The generator repeats after ${values}, which is all of m: the full period.`;
  else if (c === 0 && period === m - 1) answer = `The generator repeats after ${values}, m − 1: the best possible with c = 0.`;
  else answer = `The generator repeats after only ${values}, although m = ${m}.`;
  if (tail) answer += ` The first ${tail === 1 ? 'number is' : `${tail} numbers are`} never seen again.`;
  return { input, xs, tail, period, checks, notes, answer };
}
