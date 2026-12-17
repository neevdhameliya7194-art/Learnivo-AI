/**
 * Catalan numbers lab: C_n by the closed form, the reflection principle and Segner's recurrence,
 * the ballot (lattice-path) table, and any bracket string drawn as a mountain (Dyck) path with
 * its first dip below the axis, the reflection of the rest, its matching pairs and its rank.
 * Exact integers (BigInt). Deterministic, no AI.
 */

export type CatalanKind = 'count' | 'path';

export interface CatalanInput {
  kind: CatalanKind;
  /** Count mode: n, 0 to 30. */
  n: number;
  /** Path mode: a string of ( and ). */
  word: string;
}

export interface CatalanParse {
  values?: CatalanInput;
  error?: string;
}

export interface CatalanResult {
  input: CatalanInput;
  answer: string;
  lines: string[];
  /** Count mode: C_n. Path mode: C_pairs when balanced. */
  value: bigint;
  /** Count mode, n ≤ 8: ballot[i][j] = good paths with i opens and j closes (j ≤ i). */
  ballot: number[][];
  /** Count mode, n ≤ 4: every balanced string of n pairs, in order ( before ). */
  words: string[];
  /** Path mode: height after each step, starting with 0. */
  heights: number[];
  /** Path mode: step index (1-based) where the path first reaches −1, or 0. */
  firstDip: number;
  /** Path mode: heights of the path with the part after the first dip reflected in y = −1. */
  reflected: number[];
  balanced: boolean;
  /** Path mode, balanced: [open index, close index] pairs (0-based). */
  pairs: [number, number][];
  /** Path mode, balanced: 1-based position among all C_n strings in order ( before ). */
  rank: number;
}

const MAX_N = 30;
const MAX_WORD = 24;

export function catalanBig(n: number): bigint {
  let c = 1n;
  for (let i = 0; i < n; i++) c = (c * 2n * BigInt(2 * i + 1)) / BigInt(i + 2);
  return c;
}

export function binomBig(n: number, k: number): bigint {
  if (k < 0 || k > n) return 0n;
  let v = 1n;
  const kk = Math.min(k, n - k);
  for (let i = 1; i <= kk; i++) v = (v * BigInt(n - kk + i)) / BigInt(i);
  return v;
}

/** Thousands separators for long numbers. */
export function showCatalanBig(v: bigint): string {
  const s = (v < 0n ? -v : v).toString();
  const g = s.length > 4 ? s.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : s;
  return v < 0n ? `−${g}` : g;
}

export function parseCatalan(kind: CatalanKind, nText: string, wordText: string): CatalanParse {
  if (kind === 'count') {
    const t = nText.trim();
    if (!t) return { error: 'Enter n, the number of pairs (0 to 30).' };
    if (!/^\d+$/.test(t)) return { error: `"${t}" is not a whole number. Enter n from 0 to 30.` };
    const n = Number(t);
    if (n > MAX_N) return { error: `n = ${n} is too large here. Use 0 to ${MAX_N}.` };
    return { values: { kind, n, word: '' } };
  }
  const w = wordText.replace(/\s+/g, '');
  if (!w) return { error: 'Enter a string of brackets such as (()()).' };
  const bad = w.split('').find((ch) => ch !== '(' && ch !== ')');
  if (bad) return { error: `"${bad}" is not a bracket. Use only ( and ).` };
  if (w.length > MAX_WORD) return { error: `That string has ${w.length} brackets. Use at most ${MAX_WORD}.` };
  return { values: { kind, n: 0, word: w } };
}

/** Good (never below 0) paths with i opens and j closes, j ≤ i ≤ n. */
function ballotTable(n: number): number[][] {
  const t: number[][] = [];
  for (let i = 0; i <= n; i++) {
    t.push([]);
    for (let j = 0; j <= i; j++) {
      if (i === 0 && j === 0) t[i]!.push(1);
      else {
        const fromOpen = i > 0 && j <= i - 1 ? t[i - 1]![j]! : 0;
        const fromClose = j > 0 ? t[i]![j - 1]! : 0;
        t[i]!.push(fromOpen + fromClose);
      }
    }
  }
  return t;
}

function allWords(n: number): string[] {
  const out: string[] = [];
  const go = (s: string, open: number, close: number) => {
    if (open === n && close === n) {
      out.push(s);
      return;
    }
    if (open < n) go(`${s}(`, open + 1, close);
    if (close < open) go(`${s})`, open, close + 1);
  };
  go('', 0, 0);
  return out;
}

/** Ways to finish a balanced string from height h with r steps left. */
function completions(h: number, r: number): bigint {
  // Paths of r steps from height h to 0 never below 0: C(r, (r−h)/2) − C(r, (r−h)/2 − 1).
  if (h < 0 || h > r || (r - h) % 2) return 0n;
  const up = (r - h) / 2;
  return binomBig(r, up) - binomBig(r, up - 1);
}

function rankOf(word: string): number {
  let rank = 1n;
  let h = 0;
  const len = word.length;
  for (let i = 0; i < len; i++) {
    if (word[i] === ')') rank += completions(h + 1, len - i - 1);
    h += word[i] === '(' ? 1 : -1;
  }
  return Number(rank);
}

function countLines(n: number): string[] {
  const c = catalanBig(n);
  const lines: string[] = [];
  const b2 = binomBig(2 * n, n);
  lines.push(`Closed form: Cₙ = C(2n, n) ÷ (n + 1) = C(${2 * n}, ${n}) ÷ ${n + 1} = ${showCatalanBig(b2)} ÷ ${n + 1} = ${showCatalanBig(c)}.`);
  const bad = binomBig(2 * n, n + 1);
  lines.push(
    `Reflection principle: of the ${showCatalanBig(b2)} strings with ${n} ( and ${n} ), the ${showCatalanBig(bad)} that dip below the axis reflect onto strings with ${n + 1} ) and ${Math.max(n - 1, 0)} (, so Cₙ = ${showCatalanBig(b2)} − ${showCatalanBig(bad)} = ${showCatalanBig(c)}.`,
  );
  if (n >= 1) {
    const terms: string[] = [];
    const vals: string[] = [];
    for (let i = 0; i < n; i++) {
      terms.push(`C${sub(i)}C${sub(n - 1 - i)}`);
      vals.push(showCatalanBig(catalanBig(i) * catalanBig(n - 1 - i)));
    }
    if (n <= 8) lines.push(`Recurrence: C${sub(n)} = ${terms.join(' + ')} = ${vals.join(' + ')} = ${showCatalanBig(c)} (the first pair encloses i pairs and n − 1 − i follow it).`);
    else lines.push(`Recurrence: C${sub(n)} = Σ CᵢC₍ₙ₋₁₋ᵢ₎ over i = 0 to ${n - 1}, ${n} terms that add to ${showCatalanBig(c)}.`);
    lines.push(`Ratio: C${sub(n)} ÷ C${sub(n - 1)} = 2(2n − 1) ÷ (n + 1) = ${2 * (2 * n - 1)}/${n + 1}.`);
  }
  const seq = Array.from({ length: Math.min(n, 15) + 1 }, (_, i) => showCatalanBig(catalanBig(i)));
  lines.push(`C₀ to C${sub(Math.min(n, 15))}: ${seq.join(', ')}${n > 15 ? ', …' : ''}.`);
  lines.push(
    `The same ${showCatalanBig(c)} counts: binary trees with ${n} node${n === 1 ? '' : 's'} (BST shapes for ${n} keys), full binary trees with ${n + 1} leaves, ways to bracket a product of ${n + 1} factors, triangulations of a polygon with ${n + 2} sides, mountain paths of ${2 * n} steps, and stack push–pop orders of ${n} items.`,
  );
  return lines;
}

const SUBS = '₀₁₂₃₄₅₆₇₈₉';
function sub(n: number): string {
  return String(n)
    .split('')
    .map((d) => SUBS[Number(d)])
    .join('');
}

export function solveCatalan(input: CatalanInput): CatalanResult {
  const empty = { ballot: [] as number[][], words: [] as string[], heights: [] as number[], firstDip: 0, reflected: [] as number[], balanced: false, pairs: [] as [number, number][], rank: 0 };
  if (input.kind === 'count') {
    const n = input.n;
    const c = catalanBig(n);
    return {
      ...empty,
      input,
      value: c,
      ballot: n <= 8 ? ballotTable(n) : [],
      words: n <= 4 ? allWords(n) : [],
      answer: `C${sub(n)} = ${showCatalanBig(c)}: there ${c === 1n ? 'is 1 balanced string' : `are ${showCatalanBig(c)} balanced strings`} of ${n} bracket pair${n === 1 ? '' : 's'}.`,
      lines: countLines(n),
    };
  }
  const w = input.word;
  const heights = [0];
  let firstDip = 0;
  for (let i = 0; i < w.length; i++) {
    const h = heights[i]! + (w[i] === '(' ? 1 : -1);
    heights.push(h);
    if (h < 0 && !firstDip) firstDip = i + 1;
  }
  const opens = w.split('').filter((ch) => ch === '(').length;
  const closes = w.length - opens;
  const end = heights[heights.length - 1]!;
  const balanced = !firstDip && end === 0;
  const lines: string[] = [];
  lines.push(`${w.length} brackets: ${opens} ( and ${closes} ). Each ( is a step up and each ) a step down.`);
  lines.push(`Heights: ${heights.map((h) => String(h).replace('-', '−')).join(', ')}.`);
  const reflected = firstDip ? heights.map((h, i) => (i <= firstDip ? h : -2 - h)) : [];
  let pairs: [number, number][] = [];
  let rank = 0;
  let value = 0n;
  let answer: string;
  if (balanced) {
    const n = w.length / 2;
    value = catalanBig(n);
    const stack: number[] = [];
    for (let i = 0; i < w.length; i++) {
      if (w[i] === '(') stack.push(i);
      else pairs.push([stack.pop()!, i]);
    }
    pairs = pairs.sort((a, b) => a[0] - b[0]);
    rank = rankOf(w);
    const returns = heights.slice(1).filter((h) => h === 0).length;
    const depth = Math.max(...heights);
    lines.push(`Never below 0 and ends at 0, so it is balanced (a Dyck word). Deepest nesting: ${depth}. It touches the axis ${returns} time${returns === 1 ? '' : 's'}, so it splits into ${returns} balanced block${returns === 1 ? '' : 's'}.`);
    lines.push(`Matching pairs (positions from 1): ${pairs.map(([a, b]) => `${a + 1}–${b + 1}`).join(', ')}.`);
    lines.push(`In order with ( before ), it is string ${rank} of the C${sub(n)} = ${showCatalanBig(value)} balanced strings of ${n} pairs.`);
    answer = `Balanced: ${n} pair${n === 1 ? '' : 's'}, string ${rank} of ${showCatalanBig(value)}, deepest nesting ${depth}.`;
  } else if (firstDip) {
    lines.push(`After step ${firstDip} the height is −1: a ) with no ( left to match, so the string is not balanced.`);
    if (opens === closes) {
      lines.push(
        `Reflection principle: flip every step after step ${firstDip} (( ↔ )). The path then ends at −2 with ${opens - 1} ( and ${closes + 1} ). Every bad path maps to exactly one such string and back, so bad paths number C(2n, n + 1).`,
      );
    } else lines.push(`It also ends at height ${String(end).replace('-', '−')}, not 0.`);
    answer = `Not balanced: the path first dips below the axis at step ${firstDip}.`;
  } else {
    lines.push(`Never below 0 but ends at height ${end}: ${end} ( left unmatched, so the string is not balanced.`);
    answer = `Not balanced: ${end} ( ${end === 1 ? 'is' : 'are'} never closed.`;
  }
  return { ...empty, input, value, heights, firstDip, reflected, balanced, pairs, rank, answer, lines };
}
