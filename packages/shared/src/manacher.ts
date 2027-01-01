/**
 * Manacher's algorithm: the longest palindrome in a text, and the number of all palindromes, in
 * linear time. A mark is put between all letters, so that even and odd palindromes look alike; what
 * is known about the left half of a palindrome is used again on its right half. Deterministic, no AI.
 */

export const MANACHER_LIMIT = 24;

export interface ManacherStep {
  /** Place in the marked text. */
  i: number;
  /** The palindrome that reaches farthest to the right before this step: centre and right edge. */
  center: number;
  right: number;
  /** The mirror place, or −1 when i lies outside. */
  mirror: number;
  /** Radius known without looking, and after comparing. */
  given: number;
  radius: number;
  /** Letters (and marks) compared in this step. */
  compared: number;
  /** p after this step; later places are still null. */
  p: (number | null)[];
  note: string;
}

export interface ManacherResult {
  text: string;
  marked: string[];
  p: number[];
  steps: ManacherStep[];
  longest: string;
  /** Where the longest one starts in the text, from 0. */
  start: number;
  /** All palindromic substrings, counted by place. */
  count: number;
  compared: number;
  /** Comparisons when every centre is widened from nothing. */
  simple: number;
  lines: string[];
  answer: string;
}

export function parseManacher(text: string): { values?: string; error?: string } {
  const t = text.trim();
  if (!t) return { error: 'Type a word, such as banana.' };
  if (!/^[A-Za-z0-9]+$/.test(t)) return { error: 'Use only letters and digits, without spaces.' };
  if (t.length > MANACHER_LIMIT) return { error: `Use at most ${MANACHER_LIMIT} letters.` };
  return { values: t.toLowerCase() };
}

export function solveManacher(text: string): ManacherResult {
  const marked = ['|', ...text.split('').flatMap((ch) => [ch, '|'])];
  const n = marked.length;
  const p: number[] = [];
  const steps: ManacherStep[] = [];
  let center = 0;
  let right = 0;
  const widen = (i: number, from: number) => {
    let r = from;
    let compared = 0;
    while (i - r - 1 >= 0 && i + r + 1 < n) {
      compared++;
      if (marked[i - r - 1] !== marked[i + r + 1]) break;
      r++;
    }
    return { r, compared };
  };
  const name = (i: number) => (marked[i] === '|' ? 'the mark' : `“${marked[i]}”`);
  for (let i = 0; i < n; i++) {
    const inside = i < right;
    const mirror = inside ? 2 * center - i : -1;
    const given = inside ? Math.min(right - i, p[mirror]!) : 0;
    // Strictly inside: the mirror already says everything. Otherwise go on comparing at the edge.
    const sure = inside && p[mirror]! < right - i;
    const { r, compared } = sure ? { r: given, compared: 0 } : widen(i, given);
    p.push(r);
    const old = { center, right };
    const moved = i + r > right;
    if (moved) [center, right] = [i, i + r];
    const lead = `Place ${i}, ${name(i)}: `;
    const how = sure
      ? `its mirror, place ${mirror}, has radius ${p[mirror]}, which ends inside the known palindrome. So the radius is ${r}, with nothing to compare.`
      : `${inside ? `its mirror, place ${mirror}, has radius ${p[mirror]}, which reaches the edge. At least ${given} is sure; ` : 'it is not inside a known palindrome; '}${compared ? `${compared} comparison${compared === 1 ? '' : 's'} give${compared === 1 ? 's' : ''} radius ${r}` : `the end of the text is reached, so the radius is ${r}`}.${moved ? ` The right edge moves to ${right}.` : ''}`;
    steps.push({ i, center: old.center, right: old.right, mirror, given, radius: r, compared, p: Array.from({ length: n }, (_, k) => (k <= i ? p[k]! : null)), note: lead + how });
  }
  const top = Math.max(...p);
  const at = p.indexOf(top);
  const start = (at - top) / 2;
  const longest = text.slice(start, start + top);
  const count = p.reduce((a, r) => a + Math.ceil(r / 2), 0);
  const compared = steps.reduce((a, s) => a + s.compared, 0);
  const simple = marked.reduce((a, _, i) => a + widen(i, 0).compared, 0);
  const lines = [
    `The largest radius is ${top}, at place ${at}. A radius in the marked text is the length in the real text, so the longest palindrome has ${top} letter${top === 1 ? '' : 's'}.`,
    `It begins at letter (${at} − ${top}) ÷ 2 = ${start}, counted from 0: “${longest}”.`,
    `A place with radius r is the middle of ⌈r ÷ 2⌉ palindromes. The sum over all places is ${count}.`,
    `Comparisons: ${compared}. Widening every place from nothing takes ${simple}.`,
  ];
  return { text, marked, p, steps, longest, start, count, compared, simple, lines, answer: `The longest palindrome in “${text}” is “${longest}” (${top} letter${top === 1 ? '' : 's'}). There ${count === 1 ? 'is 1 palindromic substring' : `are ${count} palindromic substrings`} in all.` };
}
