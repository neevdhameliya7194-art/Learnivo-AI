/**
 * Inverted index (the index behind text search). Each document is split into words; the index
 * maps every word to its posting list: the sorted numbers of the documents that contain it.
 * A Boolean query (AND, OR, AND NOT, evaluated left to right) is answered by merging posting
 * lists with two pointers, one comparison per step, never by reading the documents again.
 * Deterministic, no AI.
 */

export const INVINDEX_LIMITS = { maxDocs: 8, maxWords: 12, maxTerms: 4 } as const;

export type InvOp = 'AND' | 'OR' | 'AND NOT';

export interface InvIndexInput {
  /** The words of each document, lower-cased, in order. Document 1 first. */
  docs: string[][];
  terms: string[];
  /** ops[k] joins the result so far with terms[k + 1]. */
  ops: InvOp[];
}

export interface InvPosting {
  term: string;
  /** Document numbers (1-based), ascending. */
  docs: number[];
}

export interface InvMergeStep {
  /** Which operator of the query this step belongs to (0-based). */
  stage: number;
  op: InvOp;
  leftLabel: string;
  rightLabel: string;
  left: number[];
  right: number[];
  /** Pointer positions before this step; equal to the list length when that list is used up. */
  i: number;
  j: number;
  /** Result of this merge after the step. */
  out: number[];
  /** True when the step compared two document numbers. */
  compared: boolean;
  note: string;
}

export interface InvIndexResult {
  input: InvIndexInput;
  index: InvPosting[];
  /** Total postings in the index (the sum of all list lengths). */
  postings: number;
  queryText: string;
  steps: InvMergeStep[];
  comparisons: number;
  matches: number[];
  answer: string;
}

const tokens = (line: string) =>
  line
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

const listText = (a: number[]) => (a.length ? a.join(', ') : 'empty');

export function parseInvIndex(docsText: string, queryText: string): { values?: InvIndexInput; error?: string } {
  const lines = docsText
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'Type at least 2 documents, one per line (or separated by ;).' };
  if (lines.length > INVINDEX_LIMITS.maxDocs) return { error: `Use at most ${INVINDEX_LIMITS.maxDocs} documents.` };
  const docs: string[][] = [];
  for (const [k, line] of lines.entries()) {
    const words = tokens(line);
    if (!words.length) return { error: `Document ${k + 1} has no words. Use letters or digits.` };
    if (words.length > INVINDEX_LIMITS.maxWords) return { error: `Document ${k + 1} has ${words.length} words. Use at most ${INVINDEX_LIMITS.maxWords} in each.` };
    docs.push(words);
  }
  const parts = queryText.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { error: 'Type a query, such as cat AND dog.' };
  const terms: string[] = [];
  const ops: InvOp[] = [];
  let wantTerm = true;
  for (let k = 0; k < parts.length; k++) {
    const up = parts[k]!.toUpperCase();
    const isOp = up === 'AND' || up === 'OR' || up === 'NOT';
    if (wantTerm) {
      if (isOp) return { error: k === 0 ? 'A query starts with a word, not with AND, OR or NOT.' : `"${up}" cannot follow an operator here. Write a word after ${ops.at(-1)}.` };
      const w = tokens(parts[k]!);
      if (w.length !== 1) return { error: `"${parts[k]}" is not a single word. Use letters or digits.` };
      terms.push(w[0]!);
      wantTerm = false;
    } else {
      if (!isOp) return { error: `Put AND, OR or AND NOT between "${terms.at(-1)}" and "${parts[k]}".` };
      if (up === 'NOT') return { error: 'NOT needs AND before it: write cat AND NOT dog.' };
      if (up === 'AND' && parts[k + 1]?.toUpperCase() === 'NOT') {
        ops.push('AND NOT');
        k++;
      } else ops.push(up as InvOp);
      wantTerm = true;
    }
  }
  if (wantTerm) return { error: `The query ends with ${ops.at(-1)}. Write a word after it.` };
  if (terms.length > INVINDEX_LIMITS.maxTerms) return { error: `Use at most ${INVINDEX_LIMITS.maxTerms} words in the query.` };
  return { values: { docs, terms, ops } };
}

export function solveInvIndex(input: InvIndexInput): InvIndexResult {
  const { docs, terms, ops } = input;
  const map = new Map<string, number[]>();
  docs.forEach((words, d) => {
    for (const w of new Set(words)) {
      const list = map.get(w);
      if (list) list.push(d + 1);
      else map.set(w, [d + 1]);
    }
  });
  const index: InvPosting[] = [...map.keys()].sort().map((term) => ({ term, docs: map.get(term)! }));
  const postings = index.reduce((s, p) => s + p.docs.length, 0);
  const queryText = terms.map((t, k) => (k ? `${ops[k - 1]} ${t}` : t)).join(' ');
  const steps: InvMergeStep[] = [];
  let comparisons = 0;
  let cur = map.get(terms[0]!) ?? [];
  let curLabel = terms[0]!;
  ops.forEach((op, stage) => {
    const term = terms[stage + 1]!;
    const left = cur;
    const right = map.get(term) ?? [];
    const out: number[] = [];
    let i = 0;
    let j = 0;
    const push = (compared: boolean, note: string, bi: number, bj: number) => steps.push({ stage, op, leftLabel: curLabel, rightLabel: term, left, right, i: bi, j: bj, out: out.slice(), compared, note });
    while (i < left.length && j < right.length) {
      const a = left[i]!;
      const b = right[j]!;
      const bi = i;
      const bj = j;
      comparisons++;
      let note: string;
      if (a === b) {
        if (op === 'AND NOT') note = `${a} = ${b}: document ${a} has "${term}", so it is left out. Both pointers move.`;
        else {
          out.push(a);
          note = `${a} = ${b}: document ${a} is in both lists, so it goes to the result. Both pointers move.`;
        }
        i++;
        j++;
      } else if (a < b) {
        if (op === 'AND') note = `${a} < ${b}: document ${a} is missing from the second list. The first pointer moves.`;
        else {
          out.push(a);
          note = op === 'OR' ? `${a} < ${b}: ${a} goes to the result. The first pointer moves.` : `${a} < ${b}: document ${a} does not have "${term}", so it goes to the result. The first pointer moves.`;
        }
        i++;
      } else {
        if (op === 'OR') {
          out.push(b);
          note = `${a} > ${b}: ${b} goes to the result. The second pointer moves.`;
        } else note = op === 'AND' ? `${a} > ${b}: document ${b} is missing from the first list. The second pointer moves.` : `${a} > ${b}: document ${b} is not a candidate. The second pointer moves.`;
        j++;
      }
      push(true, note, bi, bj);
    }
    const restLeft = left.slice(i);
    const restRight = right.slice(j);
    let endNote: string;
    if (op === 'AND') endNote = !left.length || !right.length ? `One list is empty, so ${op} gives nothing. No comparison is needed.` : `One list is used up, so the merge stops. Result: ${listText(out)}.`;
    else {
      const copy = op === 'OR' ? [...restLeft, ...restRight] : restLeft;
      out.push(...copy);
      endNote = copy.length ? `One list is used up. The rest of the ${restLeft.length ? 'first' : 'second'} list (${copy.join(', ')}) is copied without comparing. Result: ${listText(out)}.` : `One list is used up and nothing is left to copy. Result: ${listText(out)}.`;
    }
    push(false, endNote, i, j);
    cur = out;
    curLabel = stage === 0 ? `${terms[0]} ${op} ${term}` : 'result so far';
  });
  if (!ops.length) {
    steps.push({ stage: 0, op: 'AND', leftLabel: curLabel, rightLabel: '', left: cur, right: [], i: cur.length, j: 0, out: cur.slice(), compared: false, note: cur.length ? `A one-word query is just the posting list of "${curLabel}": ${listText(cur)}. No merging is needed.` : `"${curLabel}" is in no document, so its posting list is empty.` });
  }
  const matches = cur;
  const n = matches.length;
  const which = n === 0 ? 'no document' : n === 1 ? `document ${matches[0]}` : `documents ${matches.slice(0, -1).join(', ')} and ${matches.at(-1)}`;
  const answer = `"${queryText}" matches ${which} (${n} of ${docs.length}), found with ${comparisons} comparison${comparisons === 1 ? '' : 's'} on the posting lists.`;
  return { input, index, postings, queryText, steps, comparisons, matches, answer };
}
