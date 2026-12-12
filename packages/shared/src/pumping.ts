/**
 * The pumping lemma for regular languages, played as a game against one pumping length p.
 *
 * Lemma: if L is regular there is a p such that every w in L with |w| ≥ p splits as w = xyz with
 * |xy| ≤ p and |y| ≥ 1, and xyⁱz is in L for every i ≥ 0.
 *
 * Given a language from a fixed list, a p and a string w in L, this tries EVERY split allowed by the
 * lemma and looks for an i (0, 2, 3, … up to |w| + 1) that pumps the string out of L. If every split
 * breaks, this w shows p is not a pumping length. Deterministic, no AI.
 */

export const PUMPING_LIMITS = { maxP: 8, maxW: 24 } as const;

export type PumpLangId = 'anbn' | 'equal' | 'palin' | 'ww' | 'square' | 'prime' | 'astarbstar' | 'even';

export interface PumpLanguage {
  id: PumpLangId;
  /** Short name as shown, e.g. "aⁿbⁿ". */
  name: string;
  /** One line describing the language. */
  desc: string;
  alphabet: 'a' | 'ab';
  regular: boolean;
  /** A good string to pick, written in terms of p. */
  hint: string;
}

export const PUMPING_LANGUAGES: readonly PumpLanguage[] = [
  { id: 'anbn', name: 'aⁿbⁿ', desc: 'n a’s followed by the same number of b’s (n ≥ 0)', alphabet: 'ab', regular: false, hint: 'aᵖbᵖ: y lies inside the a’s.' },
  { id: 'equal', name: 'equal a’s and b’s', desc: 'strings with as many a’s as b’s, in any order', alphabet: 'ab', regular: false, hint: 'aᵖbᵖ: y is made only of a’s.' },
  { id: 'palin', name: 'palindromes', desc: 'strings over {a, b} that read the same backwards', alphabet: 'ab', regular: false, hint: 'aᵖbaᵖ: pumping changes only the left block of a’s.' },
  { id: 'ww', name: 'ww', desc: 'a string written twice, such as abab', alphabet: 'ab', regular: false, hint: 'aᵖbaᵖb: pumping changes only the first half.' },
  { id: 'square', name: 'a^(n²)', desc: 'a’s whose count is a perfect square (0, 1, 4, 9, …)', alphabet: 'a', regular: false, hint: 'a^(p²): one more pump lands between p² and (p + 1)².' },
  { id: 'prime', name: 'a^prime', desc: 'a’s whose count is a prime number', alphabet: 'a', regular: false, hint: 'a^q for a prime q ≥ p + 2: i = q + 1 makes the length a multiple of q.' },
  { id: 'astarbstar', name: 'a*b*', desc: 'any a’s followed by any b’s (regular)', alphabet: 'ab', regular: true, hint: 'No choice works: a regular language always has a split that pumps.' },
  { id: 'even', name: 'even length', desc: 'strings over {a, b} of even length (regular)', alphabet: 'ab', regular: true, hint: 'No choice works once p ≥ 2: take y as two letters.' },
];

export interface PumpInput {
  lang: PumpLangId;
  p: number;
  w: string;
}

export interface PumpSplit {
  x: string;
  y: string;
  z: string;
  /** The first i that pumps w out of L, or null if none up to maxI does. */
  breakI: number | null;
  /** xyⁱz for that i (or for i = 2 when nothing breaks). */
  pumped: string;
  note: string;
}

export interface PumpResult {
  input: PumpInput;
  language: PumpLanguage;
  splits: PumpSplit[];
  broken: number;
  maxI: number;
  refuted: boolean;
  /** The first split that survives every i tried, if any. */
  survivor: PumpSplit | null;
  answer: string;
  lines: string[];
}

const count = (s: string, ch: string) => s.split(ch).length - 1;
const isSquare = (n: number) => Math.round(Math.sqrt(n)) ** 2 === n;
const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};

/** Is s in the language? */
export function inPumpLanguage(id: PumpLangId, s: string): boolean {
  switch (id) {
    case 'anbn':
      return /^a*b*$/.test(s) && count(s, 'a') === count(s, 'b');
    case 'equal':
      return count(s, 'a') === count(s, 'b');
    case 'palin':
      return s === [...s].reverse().join('');
    case 'ww':
      return s.length % 2 === 0 && s.slice(0, s.length / 2) === s.slice(s.length / 2);
    case 'square':
      return /^a*$/.test(s) && isSquare(s.length);
    case 'prime':
      return /^a*$/.test(s) && isPrime(s.length);
    case 'astarbstar':
      return /^a*b*$/.test(s);
    case 'even':
      return s.length % 2 === 0;
  }
}

/** Why s is not in the language, in a few words. */
function whyNot(id: PumpLangId, s: string): string {
  const a = count(s, 'a');
  const b = count(s, 'b');
  const n = (k: number, ch: string) => `${k} ${ch}${k === 1 ? '' : '’s'}`;
  switch (id) {
    case 'anbn':
      return /^a*b*$/.test(s) ? `${n(a, 'a')} but ${n(b, 'b')}` : 'a b comes before an a';
    case 'equal':
      return `${n(a, 'a')} but ${n(b, 'b')}`;
    case 'palin':
      return 'it does not read the same backwards';
    case 'ww':
      return s.length % 2 ? `its length ${s.length} is odd` : 'its two halves differ';
    case 'square':
      return `${s.length} is not a perfect square`;
    case 'prime':
      return `${s.length} is not prime`;
    case 'astarbstar':
      return 'an a comes after a b';
    case 'even':
      return `its length ${s.length} is odd`;
  }
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (k: number) => String(k).replace(/\d/g, (d) => SUP[Number(d)]!);

/** A string as runs, e.g. aaabb → a³b², the empty string as ε. */
export function pumpRuns(s: string): string {
  if (!s) return 'ε';
  return (s.match(/(.)\1*/g) ?? []).map((run) => (run.length === 1 ? run[0] : `${run[0]}${sup(run.length)}`)).join('');
}

/** Short strings are written out; long ones as runs. */
export function showPumpString(s: string): string {
  return s.length === 0 ? 'ε' : s.length <= 16 ? s : pumpRuns(s);
}

export function parsePumping(lang: PumpLangId, pText: string, wText: string): { values?: PumpInput; error?: string } {
  const language = PUMPING_LANGUAGES.find((l) => l.id === lang);
  if (!language) return { error: 'Choose a language.' };
  const p = Number(pText.trim());
  if (!pText.trim() || !Number.isInteger(p) || p < 1 || p > PUMPING_LIMITS.maxP) return { error: `The pumping length p is a whole number from 1 to ${PUMPING_LIMITS.maxP}.` };
  const w = wText.replace(/\s+/g, '').toLowerCase();
  if (!w) return { error: 'Type a string w from the language.' };
  const bad = [...w].find((ch) => !language.alphabet.includes(ch));
  if (bad) return { error: language.alphabet === 'a' ? `This language uses only the letter a, not "${bad}".` : `Use only the letters a and b, not "${bad}".` };
  if (w.length > PUMPING_LIMITS.maxW) return { error: `Keep w to at most ${PUMPING_LIMITS.maxW} letters.` };
  if (w.length < p) return { error: `w must be at least p = ${p} letters long; it has ${w.length}.` };
  if (!inPumpLanguage(lang, w)) return { error: `${w} is not in the language: ${whyNot(lang, w)}.` };
  return { values: { lang, p, w } };
}

export function solvePumping(input: PumpInput): PumpResult {
  const { lang, p, w } = input;
  const language = PUMPING_LANGUAGES.find((l) => l.id === lang)!;
  const maxI = w.length + 1;
  const tries = [0, ...Array.from({ length: maxI - 1 }, (_, k) => k + 2)];
  const splits: PumpSplit[] = [];
  for (let xl = 0; xl < p; xl++) {
    for (let yl = 1; xl + yl <= p; yl++) {
      const x = w.slice(0, xl);
      const y = w.slice(xl, xl + yl);
      const z = w.slice(xl + yl);
      const breakI = tries.find((i) => !inPumpLanguage(lang, x + y.repeat(i) + z)) ?? null;
      const pumped = x + y.repeat(breakI ?? 2) + z;
      const head = `x = ${showPumpString(x)}, y = ${showPumpString(y)}, z = ${showPumpString(z)}`;
      const note =
        breakI === null
          ? `${head}: xyⁱz stays in the language for every i from 0 to ${maxI}. This split survives.`
          : `${head}: i = ${breakI} gives ${showPumpString(pumped)}, not in the language because ${whyNot(lang, pumped)}.`;
      splits.push({ x, y, z, breakI, pumped, note });
    }
  }
  const broken = splits.filter((s) => s.breakI !== null).length;
  const refuted = broken === splits.length;
  const survivor = splits.find((s) => s.breakI === null) ?? null;
  const splitWord = splits.length === 1 ? 'split' : 'splits';
  const answer = refuted
    ? `${splits.length === 1 ? 'The only split' : `All ${splits.length} splits`} of w = ${showPumpString(w)} ${splits.length === 1 ? 'breaks' : 'break'}, so p = ${p} is not a pumping length for ${language.name}.`
    : `${broken === 0 ? 'No split breaks:' : `${broken} of ${splits.length} ${splitWord} ${broken === 1 ? 'breaks' : 'break'}, but`} x = ${showPumpString(survivor!.x)}, y = ${showPumpString(survivor!.y)}, z = ${showPumpString(survivor!.z)} pumps for i = 0 to ${maxI}, so this w does not refute p = ${p}.`;
  const lines = [
    `The lemma lets the opponent choose any split with |xy| ≤ ${p} and |y| ≥ 1: ${splits.length} ${splitWord} for a string of ${w.length} letter${w.length === 1 ? '' : 's'}.`,
    language.regular
      ? refuted
        ? `The language ${language.name} is regular, so a larger p would always leave a split that pumps: p = ${p} is just too small.`
        : `The language ${language.name} is regular, so for a large enough p some split always pumps. The lemma can never prove it non-regular.`
      : refuted
        ? `A full proof must work for every p, so it picks w in terms of p: ${language.hint}`
        : `Try a better w. ${language.hint}`,
  ];
  return { input, language, splits, broken, maxI, refuted, survivor, answer, lines };
}
