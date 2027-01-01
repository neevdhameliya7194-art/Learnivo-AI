/**
 * Discrete logarithm by baby steps and giant steps (Shanks): find x with g^x ≡ h (mod p).
 * Write x = i · m + j with m = ⌈√n⌉, where n is the order of g. Baby steps list g^j; giant steps
 * multiply h by g^(−m) until the value is in the list. Deterministic, no AI.
 */

export interface BsgsInput {
  p: number;
  g: number;
  h: number;
}

export interface BsgsGiant {
  i: number;
  value: number;
  /** Baby step with the same value, or null. */
  match: number | null;
}

export interface BsgsResult {
  input: BsgsInput;
  order: number;
  m: number;
  baby: number[];
  /** g^(−m) mod p. */
  factor: number;
  giants: BsgsGiant[];
  x: number | null;
  /** Multiplications used by this method, and by trying x = 0, 1, 2, … */
  work: number;
  naive: number;
  frames: string[];
  lines: string[];
  answer: string;
}

export function bsgsPower(base: number, e: number, p: number): number {
  let [out, b, k] = [1 % p, ((base % p) + p) % p, e];
  while (k > 0) {
    if (k % 2) out = (out * b) % p;
    b = (b * b) % p;
    k = Math.floor(k / 2);
  }
  return out;
}

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

export function parseBsgs(f: { p: string; g: string; h: string }): { values?: BsgsInput; error?: string } {
  const whole = (s: string) => (/^\d{1,6}$/.test(s.trim()) ? Number(s) : NaN);
  const [p, g, h] = [whole(f.p), whole(f.g), whole(f.h)];
  if (!(p >= 5 && p <= 2003)) return { error: 'p must be a prime number from 5 to 2003.' };
  if (!isPrime(p)) return { error: `${p} is not a prime number.` };
  if (!(g >= 2 && g < p)) return { error: `g must be a whole number from 2 to ${p - 1}.` };
  if (!(h >= 1 && h < p)) return { error: `h must be a whole number from 1 to ${p - 1}.` };
  return { values: { p, g, h } };
}

export function solveBsgs(input: BsgsInput): BsgsResult {
  const { p, g, h } = input;
  let order = 1;
  for (let v = g; v !== 1; v = (v * g) % p) order++;
  const m = Math.ceil(Math.sqrt(order));
  const baby = [1];
  for (let j = 1; j < m; j++) baby.push((baby[j - 1]! * g) % p);
  // The order is n, so g^(−m) = g^(n − m).
  const factor = bsgsPower(g, (((order - m) % order) + order) % order, p);
  const giants: BsgsGiant[] = [];
  let x: number | null = null;
  let value = h;
  for (let i = 0; i < m; i++) {
    const j = baby.indexOf(value);
    giants.push({ i, value, match: j < 0 ? null : j });
    if (j >= 0) {
      x = (i * m + j) % order;
      break;
    }
    value = (value * factor) % p;
  }
  const work = m - 1 + giants.length - 1;
  const naive = x === null ? order - 1 : x;
  const frames = [
    `Baby steps: the powers ${g}^0 to ${g}^${m - 1} modulo ${p} are written into a table. This is the first row.`,
    ...giants.map((s) => {
      const what = s.i === 0 ? `Giant step 0: take h = ${h} itself.` : `Giant step ${s.i}: ${giants[s.i - 1]!.value} × ${factor} mod ${p} = ${s.value}.`;
      return s.match === null ? `${what} ${s.value} is not in the table, so x is not in row ${s.i}.` : `${what} The table has ${s.value} at j = ${s.match}, so x = ${s.i} × ${m} + ${s.match} = ${s.i * m + s.match}.`;
    }),
  ];
  const lines = [
    `The powers of ${g} repeat after n = ${order} steps${order === p - 1 ? `, the most possible, so ${g} is a primitive root of ${p}` : `, and give only ${order} of the ${p - 1} numbers`}.`,
    `m = ⌈√${order}⌉ = ${m}. Giant step factor: ${g}^(−${m}) mod ${p} = ${factor}. Check: ${bsgsPower(g, m, p)} × ${factor} mod ${p} = ${(bsgsPower(g, m, p) * factor) % p}.`,
    x === null ? `After ${giants.length} giant steps all ${order} powers have been covered and ${h} was never met.` : `Check: ${g}^${x} mod ${p} = ${bsgsPower(g, x, p)}.`,
    `Multiplications: ${m - 1} for the table and ${giants.length - 1} giant step${giants.length === 2 ? '' : 's'}, ${work} in all. Trying x = 0, 1, 2, … takes ${naive}.`,
  ];
  return {
    input, order, m, baby, factor, giants, x, work, naive, frames, lines,
    answer: x === null ? `No x gives ${g}^x ≡ ${h} (mod ${p}): ${h} is not a power of ${g}.` : `x = ${x}: ${g}^${x} ≡ ${h} (mod ${p}). Found after ${m} table entries and ${giants.length - 1} giant step${giants.length === 2 ? '' : 's'}.`,
  };
}
