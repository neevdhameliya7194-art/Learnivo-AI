/**
 * Suffix array by prefix doubling, the LCP array by Kasai's method, the longest repeated substring,
 * the number of different substrings, and pattern search by binary search. Deterministic, no AI.
 */

export const SUFFIX_LIMITS = { maxText: 16 } as const;

export interface SuffixInput {
  text: string;
  /** '' for no search. */
  pattern: string;
}

export interface SuffixRound {
  /** Letters that decide the order in this round: 1, 2, 4, … */
  letters: number;
  /** Suffix starts, sorted by their first `letters` letters (ties by position). */
  order: number[];
  /** rank[i] of the suffix starting at i; equal ranks are still tied. */
  rank: number[];
  /** The pair sorted for each start: rank of the first half and of the second, −1 past the end. */
  pairs: [number, number][];
  note: string;
}

export interface SuffixProbe {
  row: number;
  start: number;
  /** −1: the suffix comes before the pattern; 0: it starts with it; 1: it comes after. */
  side: -1 | 0 | 1;
}

export interface SuffixResult {
  input: SuffixInput;
  rounds: SuffixRound[];
  sa: number[];
  /** lcp[k]: letters shared by rows k − 1 and k; lcp[0] is 0. */
  lcp: number[];
  repeated: { text: string; starts: number[] } | null;
  distinct: number;
  search: { probes: SuffixProbe[]; rows: number[]; starts: number[]; line: string } | null;
  lines: string[];
  answer: string;
}

export function parseSuffix(f: { text: string; pattern: string }): { values?: SuffixInput; error?: string } {
  const text = f.text.trim().toLowerCase();
  const pattern = f.pattern.trim().toLowerCase();
  if (!text) return { error: 'Type a word, like banana.' };
  if (!/^[a-z0-9]+$/.test(text)) return { error: 'The text may have only letters and digits, without spaces.' };
  if (text.length > SUFFIX_LIMITS.maxText) return { error: `The text may have at most ${SUFFIX_LIMITS.maxText} letters.` };
  if (pattern && !/^[a-z0-9]+$/.test(pattern)) return { error: 'The pattern may have only letters and digits, without spaces.' };
  if (pattern.length > text.length) return { error: 'The pattern is longer than the text.' };
  return { values: { text, pattern } };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Ranks from keys: equal keys share a rank, counted from 0. */
function ranked(order: number[], same: (a: number, b: number) => boolean): number[] {
  const rank = new Array<number>(order.length).fill(0);
  order.forEach((s, k) => {
    rank[s] = k === 0 ? 0 : rank[order[k - 1]!]! + (same(order[k - 1]!, s) ? 0 : 1);
  });
  return rank;
}

export function solveSuffix(input: SuffixInput): SuffixResult {
  const { text, pattern } = input;
  const n = text.length;
  const starts = Array.from({ length: n }, (_, i) => i);
  const rounds: SuffixRound[] = [];
  const say = (rank: number[], letters: number) => {
    const groups = Math.max(...rank) + 1;
    return groups === n ? `All ${n} ranks are different, so the suffix array is ready.` : `${plural(groups, 'different rank')} for ${n} suffixes, so some are tied. Next, compare ${letters * 2} letters.`;
  };
  let order = starts.slice().sort((a, b) => text.charCodeAt(a) - text.charCodeAt(b) || a - b);
  let rank = ranked(order, (a, b) => text[a] === text[b]);
  rounds.push({ letters: 1, order, rank, pairs: starts.map((i) => [rank[i]!, -1]), note: `Sort by the first letter. ${say(rank, 1)}` });
  for (let half = 1; Math.max(...rank) < n - 1; half *= 2) {
    const old = rank;
    const second = (i: number) => (i + half < n ? old[i + half]! : -1);
    order = starts.slice().sort((a, b) => old[a]! - old[b]! || second(a) - second(b) || a - b);
    rank = ranked(order, (a, b) => old[a] === old[b] && second(a) === second(b));
    rounds.push({
      letters: half * 2,
      order,
      rank,
      pairs: starts.map((i) => [old[i]!, second(i)]),
      note: `Sort by the first ${half * 2} letters, using the pair (rank at i, rank at i + ${half}) from the last round. ${say(rank, half * 2)}`,
    });
  }
  const sa = order;

  // Kasai: going through the text, the shared length falls by at most 1 each time.
  const lcp = new Array<number>(n).fill(0);
  let h = 0;
  for (let i = 0; i < n; i++) {
    const k = rank[i]!;
    if (k === 0) {
      h = 0;
      continue;
    }
    const j = sa[k - 1]!;
    while (i + h < n && j + h < n && text[i + h] === text[j + h]) h++;
    lcp[k] = h;
    if (h) h--;
  }
  const best = Math.max(...lcp);
  const sum = lcp.reduce((a, b) => a + b, 0);
  const all = (n * (n + 1)) / 2;
  const longest = best ? text.slice(sa[lcp.indexOf(best)]!, sa[lcp.indexOf(best)]! + best) : '';
  const repeated = best ? { text: longest, starts: starts.filter((i) => text.startsWith(longest, i)) } : null;

  let search: SuffixResult['search'] = null;
  if (pattern) {
    const side = (row: number): -1 | 0 | 1 => {
      const part = text.slice(sa[row]!, sa[row]! + pattern.length);
      return part === pattern ? 0 : part < pattern ? -1 : 1;
    };
    const probes: SuffixProbe[] = [];
    // The first row that is not before the pattern.
    let [lo, hi] = [0, n];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const s = side(mid);
      probes.push({ row: mid, start: sa[mid]!, side: s });
      if (s < 0) lo = mid + 1;
      else hi = mid;
    }
    const rows: number[] = [];
    for (let k = lo; k < n && side(k) === 0; k++) rows.push(k);
    const found = rows.map((k) => sa[k]!).sort((a, b) => a - b);
    search = {
      probes,
      rows,
      starts: found,
      line: found.length ? `“${pattern}” starts at ${found.length === 1 ? 'position' : 'positions'} ${found.join(', ')}: ${rows.length === 1 ? `row ${rows[0]}` : `rows ${rows[0]} to ${rows[rows.length - 1]}, side by side`}.` : `“${pattern}” is not in the text.`,
    };
  }
  return {
    input,
    rounds,
    sa,
    lcp,
    repeated,
    distinct: all - sum,
    search,
    lines: [
      `Ready after ${plural(rounds.length, 'round')}: each round doubles the number of letters compared.`,
      repeated ? `Largest LCP = ${best}, so the longest repeated substring is “${repeated.text}”, at positions ${repeated.starts.join(', ')}.` : 'Every LCP is 0, so nothing is repeated.',
      `Different substrings = n(n + 1)/2 − sum of LCP = ${all} − ${sum} = ${all - sum}.`,
    ],
    answer: `Suffix array of ${text}: ${sa.join(' ')}`,
  };
}
