/**
 * Associative (content-addressable) memory: every word compares itself with the argument at the
 * same time. Word i matches when, in every bit the key register selects, its bit equals the
 * argument's:  Mi = Π (Aj ⊙ Fij + K′j). The same hardware finds the largest or smallest word by
 * asking one question for each bit. Deterministic, no AI.
 */

export const ASSOC_LIMITS = { words: 12, bits: 12 } as const;

export interface AssocInput {
  words: string[];
  argument: string;
  key: string;
}

export interface AssocRow {
  word: string;
  match: boolean;
  /** Selected columns, from 0 at the left, in which the word differs. */
  wrong: number[];
}

/** One question of the search for the largest or smallest word. */
export interface AssocProbe {
  bit: number;
  want: '0' | '1';
  /** Words still in the running that have the wanted bit. */
  hits: number[];
  left: number[];
  note: string;
}

export interface AssocResult {
  input: AssocInput;
  rows: AssocRow[];
  matches: number[];
  /** Selected bits. */
  selected: number;
  /** One-bit comparators in the whole memory. */
  comparators: number;
  largest: AssocProbe[];
  smallest: AssocProbe[];
  answer: string;
}

export interface AssocFields {
  words: string;
  argument: string;
  key: string;
}

export const ASSOC_EXAMPLES: { label: string; fields: AssocFields }[] = [
  { label: 'First three bits', fields: { words: '100111100 101000001 101111000 001010101', argument: '101111100', key: '111000000' } },
  { label: 'A small TLB', fields: { words: '00010110 01101001 01100011 11110000', argument: '01100000', key: '11110000' } },
  { label: 'Whole word', fields: { words: '1010 0110 1110 0110 0001', argument: '0110', key: '1111' } },
  { label: 'Odd numbers', fields: { words: '010110 000111 101011 110010 011101', argument: '000001', key: '000001' } },
];

export function parseAssoc(f: AssocFields): { values?: AssocInput; error?: string } {
  const words = f.words.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 2 || words.length > ASSOC_LIMITS.words) return { error: `Store 2 to ${ASSOC_LIMITS.words} words of 0s and 1s.` };
  for (const w of words) if (!/^[01]+$/.test(w)) return { error: `"${w}" is not made of 0s and 1s.` };
  const n = words[0]!.length;
  if (n < 2 || n > ASSOC_LIMITS.bits) return { error: `A word has 2 to ${ASSOC_LIMITS.bits} bits.` };
  const odd = words.find((w) => w.length !== n);
  if (odd) return { error: `All words need the same length. ${odd} has ${odd.length} bits and the first word has ${n}.` };
  const argument = f.argument.replace(/\s/g, '');
  const key = f.key.replace(/\s/g, '');
  if (!/^[01]+$/.test(argument) || argument.length !== n) return { error: `The argument needs ${n} bits, like the words.` };
  if (!/^[01]+$/.test(key) || key.length !== n) return { error: `The key needs ${n} bits, like the words.` };
  return { values: { words, argument, key } };
}

function extreme(words: string[], want: '0' | '1'): AssocProbe[] {
  let left = words.map((_, i) => i);
  return Array.from({ length: words[0]!.length }, (_, bit) => {
    const hits = left.filter((i) => words[i]![bit] === want);
    const before = left.length;
    if (hits.length) left = hits;
    const count = (k: number) => `${k} ${k === 1 ? 'word' : 'words'}`;
    const note = !hits.length ? `Bit ${bit + 1}: no word left has a ${want}. Keep ${before === 1 ? 'the one word' : `all ${before}`}.` : hits.length === before ? `Bit ${bit + 1}: ${before === 1 ? 'the one word left has' : `all ${before} left have`} a ${want}. Nothing changes.` : `Bit ${bit + 1}: ${count(hits.length)} of ${before} ${hits.length === 1 ? 'has' : 'have'} a ${want}. Drop the other ${before - hits.length}.`;
    return { bit, want, hits, left, note };
  });
}

export function solveAssoc(input: AssocInput): AssocResult {
  const { words, argument, key } = input;
  const rows = words.map((word): AssocRow => {
    const wrong = [...word].flatMap((b, j) => (key[j] === '1' && b !== argument[j] ? [j] : []));
    return { word, wrong, match: !wrong.length };
  });
  const matches = rows.flatMap((r, i) => (r.match ? [i] : []));
  const selected = [...key].filter((k) => k === '1').length;
  const list = matches.map((i) => i + 1);
  const answer = !selected ? 'The key selects no bit, so every word matches.' : !matches.length ? 'No word matches the argument in the bits the key selects.' : list.length === 1 ? `Word ${list[0]} matches: ${words[matches[0]!]}.` : `${list.length} words match: ${list.slice(0, -1).join(', ')} and ${list.at(-1)}. They are read out one after another.`;
  return { input, rows, matches, selected, comparators: words.length * argument.length, largest: extreme(words, '1'), smallest: extreme(words, '0'), answer };
}
