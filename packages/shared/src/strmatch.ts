/**
 * String matching: the KMP prefix (failure) table and the search, against the naive method.
 * Deterministic, no AI. Positions are counted from 0.
 */

export const MATCH_LIMITS = { maxPattern: 16, maxText: 60 } as const;

const show = (c: string) => (c === ' ' ? '␣' : c);

/** lps[i] = length of the longest proper prefix of pattern[0..i] that is also its suffix. */
export function prefixTable(pattern: string): { lps: number[]; steps: string[] } {
  const p = [...pattern];
  const lps = Array<number>(p.length).fill(0);
  const steps: string[] = p.length ? [`i = 0: a single character has no proper prefix, so lps[0] = 0.`] : [];
  let len = 0;
  for (let i = 1; i < p.length; i++) {
    const tried: string[] = [];
    while (len > 0 && p[i] !== p[len]) {
      tried.push(`${show(p[i]!)} ≠ ${show(p[len]!)}, fall back to length lps[${len - 1}] = ${lps[len - 1]}`);
      len = lps[len - 1]!;
    }
    if (p[i] === p[len]) {
      len++;
      steps.push(`i = ${i}: ${tried.length ? `${tried.join('; ')}; then ` : ''}${show(p[i]!)} matches pattern[${len - 1}], so lps[${i}] = ${len} ("${p.slice(0, len).map(show).join('')}").`);
    } else {
      steps.push(`i = ${i}: ${tried.length ? `${tried.join('; ')}; ` : ''}${show(p[i]!)} ≠ ${show(p[0]!)}, so lps[${i}] = 0.`);
    }
    lps[i] = len;
  }
  return { lps, steps };
}

export interface MatchResult {
  lps: number[];
  lpsSteps: string[];
  /** Start positions of every match, from 0. */
  matches: number[];
  comparisons: number;
  naiveComparisons: number;
  trace: string[];
}

export function naiveComparisons(text: string, pattern: string): number {
  const [t, p] = [[...text], [...pattern]];
  let count = 0;
  for (let s = 0; s + p.length <= t.length; s++) {
    for (let j = 0; j < p.length; j++) {
      count++;
      if (t[s + j] !== p[j]) break;
    }
  }
  return count;
}

export function kmpSearch(text: string, pattern: string): MatchResult | { error: string } {
  const [t, p] = [[...text], [...pattern]];
  if (p.length === 0) return { error: 'Type a pattern to search for.' };
  if (t.length === 0) return { error: 'Type the text to search in.' };
  if (p.length > MATCH_LIMITS.maxPattern) return { error: `The pattern can have at most ${MATCH_LIMITS.maxPattern} characters.` };
  if (t.length > MATCH_LIMITS.maxText) return { error: `The text can have at most ${MATCH_LIMITS.maxText} characters.` };
  if (p.length > t.length) return { error: 'The pattern is longer than the text, so it cannot occur in it.' };
  const { lps, steps } = prefixTable(pattern);
  const matches: number[] = [];
  const trace: string[] = [];
  let comparisons = 0;
  let j = 0;
  let i = 0;
  let run = 0;
  const flush = () => {
    if (run > 0) trace.push(`${run} character${run === 1 ? '' : 's'} matched, up to text[${i - 1}].`);
    run = 0;
  };
  while (i < t.length) {
    comparisons++;
    if (t[i] === p[j]) {
      i++;
      j++;
      run++;
      if (j === p.length) {
        run = 0;
        matches.push(i - j);
        trace.push(`Match found at position ${i - j}. Keep the last ${lps[j - 1]} matched character${lps[j - 1] === 1 ? '' : 's'} (lps[${j - 1}] = ${lps[j - 1]}) and carry on.`);
        j = lps[j - 1]!;
      }
    } else if (j > 0) {
      flush();
      trace.push(`text[${i}] = ${show(t[i]!)} ≠ pattern[${j}] = ${show(p[j]!)}: move the pattern so pattern[${lps[j - 1]}] meets text[${i}] (lps[${j - 1}] = ${lps[j - 1]}). The text pointer does not go back.`);
      j = lps[j - 1]!;
    } else {
      flush();
      trace.push(`text[${i}] = ${show(t[i]!)} ≠ pattern[0] = ${show(p[0]!)}: move on to text[${i + 1}].`);
      i++;
    }
  }
  flush();
  return { lps, lpsSteps: steps, matches, comparisons, naiveComparisons: naiveComparisons(text, pattern), trace };
}
