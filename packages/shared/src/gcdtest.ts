/**
 * The GCD test for a loop that writes X[a·i + b] and reads X[c·i + d]. Two rounds can touch the
 * same element only if a·x − c·y = d − b has whole solutions, so gcd(a, c) must divide d − b.
 * The rounds are then listed, because the test ignores the loop bounds. Deterministic, no AI.
 */

export const GCDT_MAX_ROUNDS = 16;

export interface GcdtInput {
  a: number;
  b: number;
  c: number;
  d: number;
  first: number;
  last: number;
}

export interface GcdtPair {
  /** Round that writes the element. */
  write: number;
  /** Round that reads it. */
  read: number;
  element: number;
  kind: 'flow' | 'anti' | 'same';
}

export interface GcdtResult {
  input: GcdtInput;
  gcd: number;
  gap: number;
  /** false: the test proves that no dependence exists. */
  possible: boolean;
  pairs: GcdtPair[];
  flow: number;
  anti: number;
  /** The rounds can run in any order. */
  parallel: boolean;
  /** read − write, when it is the same for every pair between different rounds. */
  distance: number | null;
  answer: string;
}

export const GCDT_EXAMPLES: { label: string; a: string; b: string; c: string; d: string; first: string; last: string }[] = [
  { label: 'Even and odd', a: '2', b: '0', c: '2', d: '1', first: '1', last: '8' },
  { label: 'Uses the last result', a: '1', b: '0', c: '1', d: '-1', first: '1', last: '8' },
  { label: 'Passes, but too far', a: '1', b: '0', c: '1', d: '20', first: '1', last: '8' },
  { label: 'Mixed', a: '2', b: '0', c: '3', d: '-5', first: '1', last: '10' },
];

export function gcdtGcd(a: number, b: number): number {
  let [x, y] = [Math.abs(a), Math.abs(b)];
  while (y) [x, y] = [y, x % y];
  return x;
}

/** The index as it is written in code: 2i + 1, i − 3, −i. */
export function gcdtIndex(m: number, k: number): string {
  const head = m === 1 ? 'i' : m === -1 ? '−i' : `${m < 0 ? '−' : ''}${Math.abs(m)}i`;
  return k === 0 ? head : `${head} ${k < 0 ? '−' : '+'} ${Math.abs(k)}`;
}

export function parseGcdt(t: { a: string; b: string; c: string; d: string; first: string; last: string }): { values?: GcdtInput; error?: string } {
  const whole = (s: string) => (/^[-−]?\d+$/.test(s.trim()) ? Number(s.trim().replace('−', '-')) : NaN);
  const [a, b, c, d, first, last] = [whole(t.a), whole(t.b), whole(t.c), whole(t.d), whole(t.first), whole(t.last)];
  for (const [name, v] of [['a', a], ['c', c]] as const) if (!(Math.abs(v) >= 1 && Math.abs(v) <= 20)) return { error: `${name} is a whole number from −20 to 20, but not 0.` };
  for (const [name, v] of [['b', b], ['d', d]] as const) if (!(Math.abs(v) <= 100)) return { error: `${name} is a whole number from −100 to 100.` };
  if (!(Math.abs(first) <= 100 && Math.abs(last) <= 100)) return { error: 'The first and last i are whole numbers from −100 to 100.' };
  if (last <= first) return { error: 'The last i must be above the first i.' };
  if (last - first + 1 > GCDT_MAX_ROUNDS) return { error: `Use at most ${GCDT_MAX_ROUNDS} rounds.` };
  return { values: { a, b, c, d, first, last } };
}

export function solveGcdt(input: GcdtInput): GcdtResult {
  const { a, b, c, d, first, last } = input;
  const gcd = gcdtGcd(a, c);
  const gap = d - b;
  const possible = gap % gcd === 0;
  const pairs: GcdtPair[] = [];
  for (let write = first; write <= last; write++) {
    const element = a * write + b;
    const read = (element - d) / c;
    if (Number.isInteger(read) && read >= first && read <= last) pairs.push({ write, read: read + 0, element, kind: write < read ? 'flow' : write > read ? 'anti' : 'same' });
  }
  const cross = pairs.filter((p) => p.kind !== 'same');
  const [flow, anti] = [pairs.filter((p) => p.kind === 'flow').length, pairs.filter((p) => p.kind === 'anti').length];
  const gaps = new Set(cross.map((p) => p.read - p.write));
  const g = String(gap).replace('-', '−');
  const parallel = cross.length === 0;
  const test = `gcd(${Math.abs(a)}, ${Math.abs(c)}) = ${gcd} ${possible ? 'divides' : 'does not divide'} ${g}`;
  const answer = !possible
    ? `${test}, so no two rounds touch the same element. The loop can run in parallel.`
    : parallel
      ? `${test}, so a clash is possible, but ${pairs.length ? 'only inside a single round' : 'none falls inside these rounds'}. The loop can run in parallel.`
      : `${test}, and ${cross.length} pair${cross.length === 1 ? '' : 's'} of rounds share${cross.length === 1 ? 's' : ''} an element. The rounds cannot simply run in parallel.`;
  return { input, gcd, gap, possible, pairs, flow, anti, parallel, distance: gaps.size === 1 ? [...gaps][0]! : null, answer };
}
