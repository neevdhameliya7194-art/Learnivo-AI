/**
 * Counting: permutations and combinations with and without repetition, circular arrangements,
 * derangements, and the arrangements of a word with repeated letters. Exact whole numbers
 * (BigInt), each with its formula and the numbers put in. Deterministic, no AI.
 */

export const COUNT_LIMITS = { maxN: 30, maxWord: 20 } as const;

export function factorialBig(n: number): bigint {
  let f = 1n;
  for (let i = 2; i <= n; i++) f *= BigInt(i);
  return f;
}

/** 3628800n as "3,628,800". */
export function groupDigits(v: bigint): string {
  const s = v.toString();
  const neg = s.startsWith('-');
  const digits = neg ? s.slice(1) : s;
  return (neg ? '-' : '') + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function derangementsBig(n: number): bigint {
  // D(0) = 1, D(1) = 0, D(n) = (n − 1)(D(n − 1) + D(n − 2)).
  let prev = 1n;
  let cur = 0n;
  if (n === 0) return 1n;
  for (let i = 2; i <= n; i++) [prev, cur] = [cur, BigInt(i - 1) * (cur + prev)];
  return cur;
}

export interface CountRow {
  id: 'permutations' | 'combinations' | 'permRepeat' | 'combRepeat' | 'circular' | 'derangements';
  name: string;
  /** When to use it, in plain words. */
  use: string;
  formula: string;
  working: string;
  value: bigint;
}

export function parseCount(nText: string, rText: string): { n?: number; r?: number; error?: string } {
  const read = (t: string) => (/^\d{1,3}$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const n = read(nText);
  const r = read(rText);
  if (Number.isNaN(n)) return { error: 'n must be a whole number, like 5.' };
  if (Number.isNaN(r)) return { error: 'r must be a whole number, like 3.' };
  if (n < 1 || n > COUNT_LIMITS.maxN) return { error: `n must be between 1 and ${COUNT_LIMITS.maxN}.` };
  if (r > COUNT_LIMITS.maxN) return { error: `r must be at most ${COUNT_LIMITS.maxN}.` };
  return { n, r };
}

export function countWays(n: number, r: number): CountRow[] {
  const f = factorialBig;
  const g = groupDigits;
  const fits = r <= n;
  const nPr = fits ? f(n) / f(n - r) : 0n;
  const nCr = fits ? nPr / f(r) : 0n;
  const tooMany = `r is bigger than n, so it cannot be done without repeating: 0 ways.`;
  const combRep = f(n + r - 1) / (f(r) * f(n - 1));
  return [
    {
      id: 'permutations',
      name: 'Permutations, nPr',
      use: 'Order matters, no repetition (arrange r of n different things in a row).',
      formula: 'nPr = n! / (n − r)!',
      working: fits ? `${n}! / ${n - r}! = ${g(f(n))} / ${g(f(n - r))} = ${g(nPr)}` : tooMany,
      value: nPr,
    },
    {
      id: 'combinations',
      name: 'Combinations, nCr',
      use: 'Order does not matter, no repetition (choose r of n different things).',
      formula: 'nCr = n! / (r! (n − r)!)',
      working: fits ? `${n}! / (${r}! × ${n - r}!) = ${g(f(n))} / (${g(f(r))} × ${g(f(n - r))}) = ${g(nCr)}` : tooMany,
      value: nCr,
    },
    {
      id: 'permRepeat',
      name: 'Permutations with repetition',
      use: 'Order matters and a thing may be used again (an r-digit code from n symbols).',
      formula: 'n^r',
      working: `${n}^${r} = ${g(BigInt(n) ** BigInt(r))}`,
      value: BigInt(n) ** BigInt(r),
    },
    {
      id: 'combRepeat',
      name: 'Combinations with repetition',
      use: 'Order does not matter and a thing may be chosen again (r sweets of n kinds).',
      formula: 'C(n + r − 1, r) = (n + r − 1)! / (r! (n − 1)!)',
      working: `C(${n + r - 1}, ${r}) = ${g(f(n + r - 1))} / (${g(f(r))} × ${g(f(n - 1))}) = ${g(combRep)}`,
      value: combRep,
    },
    {
      id: 'circular',
      name: 'Circular arrangements of n',
      use: 'All n things round a table, where turning the whole table changes nothing.',
      formula: '(n − 1)!',
      working: `${n - 1}! = ${g(f(n - 1))}`,
      value: f(n - 1),
    },
    {
      id: 'derangements',
      name: 'Derangements of n',
      use: 'All n things rearranged so that none stays in its own place.',
      formula: 'D(n) = (n − 1)(D(n − 1) + D(n − 2)), D(1) = 0, D(2) = 1',
      working: n >= 3 ? `D(${n}) = ${n - 1} × (${g(derangementsBig(n - 1))} + ${g(derangementsBig(n - 2))}) = ${g(derangementsBig(n))}` : `D(${n}) = ${g(derangementsBig(n))}`,
      value: derangementsBig(n),
    },
  ];
}

export interface WordResult {
  word: string;
  length: number;
  /** Letters that appear more than once, with their counts, in order of first appearance. */
  repeats: { letter: string; count: number }[];
  formula: string;
  working: string;
  value: bigint;
}

/** Arrangements of all the letters of a word: n! divided by the factorial of each repeat count. */
export function wordArrangements(text: string): { result?: WordResult; error?: string } {
  const word = text.trim().toUpperCase();
  if (!word) return { error: 'Type a word, like LETTER.' };
  if (!/^[A-Z0-9]+$/.test(word)) return { error: 'Use letters and digits only, with no spaces.' };
  if (word.length > COUNT_LIMITS.maxWord) return { error: `Use at most ${COUNT_LIMITS.maxWord} letters.` };
  const counts = new Map<string, number>();
  for (const ch of word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  const repeats = [...counts].filter(([, c]) => c > 1).map(([letter, count]) => ({ letter, count }));
  const n = word.length;
  let value = factorialBig(n);
  for (const { count } of repeats) value /= factorialBig(count);
  const g = groupDigits;
  const below = repeats.map((x) => `${x.count}!`).join(' × ');
  const belowValues = repeats.map((x) => g(factorialBig(x.count))).join(' × ');
  return {
    result: {
      word,
      length: n,
      repeats,
      formula: repeats.length ? `${n}! / (${below})` : `${n}!`,
      working: repeats.length
        ? `${n}! / (${below}) = ${g(factorialBig(n))} / ${repeats.length > 1 ? `(${belowValues})` : belowValues} = ${g(value)}`
        : `All ${n} letters are different: ${n}! = ${g(value)}`,
      value,
    },
  };
}
