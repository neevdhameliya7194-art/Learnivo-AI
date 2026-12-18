/**
 * Rabin–Karp string matching with a rolling hash:
 *  - each character has a value (its digit, its place in a–z, or its ASCII code);
 *  - the hash of an m-character window is its value as a base-d number, mod q;
 *  - h = d^(m − 1) mod q, and the next window's hash is t' = (d·(t − T[s]·h) + T[s + m]) mod q;
 *  - only when t equals the pattern's hash p are the characters compared: a real match or a
 *    spurious hit (same hash, different characters).
 * Deterministic, no AI.
 */

import { isPrime } from './crypto';

export const RABINKARP_LIMITS = { maxText: 40, maxPattern: 10, minBase: 2, maxBase: 256, minMod: 2, maxMod: 997 } as const;

export type RabinKarpCoding = 'digits' | 'letters' | 'ascii';

export const RABINKARP_CODINGS: { id: RabinKarpCoding; label: string }[] = [
  { id: 'digits', label: 'Digits 0–9' },
  { id: 'letters', label: 'Letters a = 1 … z = 26' },
  { id: 'ascii', label: 'ASCII codes' },
];

export const RABINKARP_EXAMPLES = [
  { label: 'Digits, q = 13', text: '2359023141526739921', pattern: '31415', base: '10', mod: '13', coding: 'digits' as RabinKarpCoding },
  { label: 'ASCII, q = 101', text: 'AABAACAADAABAABA', pattern: 'AABA', base: '256', mod: '101', coding: 'ascii' as RabinKarpCoding },
  { label: 'Letters, q = 7', text: 'abracadabra', pattern: 'abra', base: '26', mod: '7', coding: 'letters' as RabinKarpCoding },
  { label: 'Tiny modulus, q = 3', text: '31415926535897932384', pattern: '26', base: '10', mod: '3', coding: 'digits' as RabinKarpCoding },
] as const;

export interface RabinKarpInput {
  text: string;
  pattern: string;
  base: number;
  mod: number;
  coding: RabinKarpCoding;
}

export interface RabinKarpWindow {
  shift: number;
  window: string;
  hash: number;
  /** How the hash was found: directly for shift 0, by rolling after that. */
  formula: string;
  hit: boolean;
  match: boolean;
  /** Characters compared at this shift (0 unless the hash matched). */
  comparisons: number;
  note: string;
}

export interface RabinKarpResult {
  input: RabinKarpInput;
  n: number;
  m: number;
  h: number;
  patternHash: number;
  patternFormula: string;
  windows: RabinKarpWindow[];
  matches: number[];
  spurious: number[];
  comparisons: number;
  naiveComparisons: number;
  /** About (n − m + 1)/q spurious hits are expected when hashes look random. */
  expectedSpurious: number;
  modIsPrime: boolean;
  answer: string;
}

const sig = (x: number) => String(Number(x.toPrecision(4)));
const mod = (a: number, q: number) => ((a % q) + q) % q;
const minus = (x: number) => (x < 0 ? `−${-x}` : String(x));
const list = (xs: number[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The value of one character under a coding, or null when the coding does not allow it. */
export function rabinKarpValue(ch: string, coding: RabinKarpCoding): number | null {
  const code = ch.charCodeAt(0);
  if (coding === 'digits') return /^[0-9]$/.test(ch) ? code - 48 : null;
  if (coding === 'letters') return /^[a-z]$/.test(ch) ? code - 96 : null;
  return code >= 32 && code <= 126 ? code : null;
}

export function parseRabinKarp(text: string, pattern: string, base: string, modulus: string, coding: RabinKarpCoding): { values?: RabinKarpInput; error?: string } {
  const prep = (s: string) => (coding === 'letters' ? s.trim().toLowerCase() : coding === 'digits' ? s.trim() : s);
  const t = prep(text);
  const p = prep(pattern);
  const L = RABINKARP_LIMITS;
  if (!t) return { error: 'Type the text to search.' };
  if (!p) return { error: 'Type the pattern to find.' };
  if (t.length > L.maxText) return { error: `Keep the text to ${L.maxText} characters or fewer.` };
  if (p.length > L.maxPattern) return { error: `Keep the pattern to ${L.maxPattern} characters or fewer.` };
  if (p.length > t.length) return { error: 'The pattern is longer than the text, so it cannot occur.' };
  const what = coding === 'digits' ? 'only the digits 0 to 9' : coding === 'letters' ? 'only the letters a to z' : 'only printable ASCII characters';
  for (const [name, s] of [['text', t], ['pattern', p]] as const) {
    const bad = [...s].find((ch) => rabinKarpValue(ch, coding) === null);
    if (bad !== undefined) return { error: `"${bad}" in the ${name} is not allowed: use ${what}.` };
  }
  if (!/^\s*\d+\s*$/.test(base)) return { error: 'The base d must be a whole number.' };
  if (!/^\s*\d+\s*$/.test(modulus)) return { error: 'The modulus q must be a whole number.' };
  const d = Number(base);
  const q = Number(modulus);
  if (d < L.minBase || d > L.maxBase) return { error: `Use a base d from ${L.minBase} to ${L.maxBase}.` };
  if (q < L.minMod || q > L.maxMod) return { error: `Use a modulus q from ${L.minMod} to ${L.maxMod}.` };
  return { values: { text: t, pattern: p, base: d, mod: q, coding } };
}

export function solveRabinKarp(input: RabinKarpInput): RabinKarpResult {
  const { text, pattern, base: d, mod: q, coding } = input;
  const n = text.length;
  const m = pattern.length;
  const v = (ch: string) => rabinKarpValue(ch, coding)!;
  let h = 1;
  for (let i = 0; i < m - 1; i++) h = (h * d) % q;
  // Horner's rule, reducing mod q after every step.
  const direct = (s: string) => [...s].reduce((acc, ch) => (acc * d + v(ch)) % q, 0);
  const valueText = (s: string) => [...s].map(v).join(', ');
  const patternHash = direct(pattern);
  const patternFormula = `Horner's rule on ${valueText(pattern)} in base ${d}, mod ${q} = ${patternHash}`;

  const windows: RabinKarpWindow[] = [];
  let t = direct(text.slice(0, m));
  let comparisons = 0;
  for (let s = 0; s + m <= n; s++) {
    let formula: string;
    if (s === 0) formula = `Horner's rule on ${valueText(text.slice(0, m))}, mod ${q} = ${t}`;
    else {
      const out = v(text[s - 1]!);
      const inn = v(text[s + m - 1]!);
      const raw = d * (t - out * h) + inn;
      const next = mod(raw, q);
      formula = `(${d} × (${t} − ${out} × ${h}) + ${inn}) mod ${q} = ${minus(raw)} mod ${q} = ${next}`;
      t = next;
    }
    const window = text.slice(s, s + m);
    const hit = t === patternHash;
    let cmp = 0;
    let match = false;
    if (hit) {
      match = true;
      for (let j = 0; j < m; j++) {
        cmp++;
        if (text[s + j] !== pattern[j]) {
          match = false;
          break;
        }
      }
    }
    comparisons += cmp;
    const note = !hit
      ? `Shift ${s}: window ${window}, hash ${t} ≠ ${patternHash}, so no characters are compared.`
      : match
        ? `Shift ${s}: window ${window}, hash ${t} = ${patternHash}; all ${m} characters agree: a real match.`
        : `Shift ${s}: window ${window}, hash ${t} = ${patternHash}, but character ${cmp} differs: a spurious hit (${cmp} comparison${cmp === 1 ? '' : 's'} wasted).`;
    windows.push({ shift: s, window, hash: t, formula, hit, match, comparisons: cmp, note });
  }

  let naiveComparisons = 0;
  for (let s = 0; s + m <= n; s++)
    for (let j = 0; j < m; j++) {
      naiveComparisons++;
      if (text[s + j] !== pattern[j]) break;
    }

  const matches = windows.filter((w) => w.match).map((w) => w.shift);
  const spurious = windows.filter((w) => w.hit && !w.match).map((w) => w.shift);
  const hits = matches.length + spurious.length;
  const where = matches.length ? `${pattern} occurs at shift${matches.length === 1 ? '' : 's'} ${list(matches)}` : `${pattern} does not occur in the text`;
  const tail = !hits
    ? 'No window hashed to the pattern hash, so no characters were compared at all.'
    : `The hash matched at ${hits} shift${hits === 1 ? '' : 's'}: ${matches.length} real match${matches.length === 1 ? '' : 'es'} and ${spurious.length} spurious hit${spurious.length === 1 ? '' : 's'}${spurious.length ? ` (shift${spurious.length === 1 ? '' : 's'} ${list(spurious)})` : ''}.`;
  const answer = `${where}. ${tail}`;
  return {
    input,
    n,
    m,
    h,
    patternHash,
    patternFormula,
    windows,
    matches,
    spurious,
    comparisons,
    naiveComparisons,
    expectedSpurious: Number(sig((n - m + 1) / q)),
    modIsPrime: isPrime(q),
    answer,
  };
}
