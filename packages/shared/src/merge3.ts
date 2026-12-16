/**
 * Three-way merge of text, line by line, the way version control systems such as Git merge two
 * branches: each side is compared with the common ancestor (base) by a longest-common-subsequence
 * line diff, base lines kept by both sides split the files into stable and changed chunks, and each
 * changed chunk is taken from the side that changed it, or marked as a conflict when both sides
 * changed it differently. Deterministic, no AI.
 */

export const MERGE3_LIMITS = { maxLines: 40, maxLength: 200 } as const;

export interface Merge3Input {
  base: string[];
  ours: string[];
  theirs: string[];
}

export type Merge3Kind = 'same' | 'ours' | 'theirs' | 'both' | 'conflict';

export interface Merge3Chunk {
  kind: Merge3Kind;
  /** Index of the chunk's first line in base, ours and theirs (0-based). */
  baseStart: number;
  base: string[];
  ours: string[];
  theirs: string[];
  /** The lines this chunk puts in the merged file (with conflict markers for a conflict). */
  merged: string[];
}

export interface Merge3Result {
  input: Merge3Input;
  chunks: Merge3Chunk[];
  merged: string[];
  conflicts: number;
  fromOurs: number;
  fromTheirs: number;
  fromBoth: number;
  /** Lines added and removed by each side compared with base. */
  oursDiff: { added: number; removed: number };
  theirsDiff: { added: number; removed: number };
  lines: string[];
  answer: string;
}

const split = (text: string) => {
  const rows = text.replace(/\r/g, '').split('\n');
  while (rows.length && rows[rows.length - 1] === '') rows.pop();
  return rows;
};

export function parseMerge3(base: string, ours: string, theirs: string): { values?: Merge3Input; error?: string } {
  const v = { base: split(base), ours: split(ours), theirs: split(theirs) };
  if (!v.base.length && !v.ours.length && !v.theirs.length) return { error: 'Type some lines in at least one version.' };
  for (const [name, rows] of [
    ['base', v.base],
    ['ours', v.ours],
    ['theirs', v.theirs],
  ] as const) {
    if (rows.length > MERGE3_LIMITS.maxLines) return { error: `Keep ${name} to ${MERGE3_LIMITS.maxLines} lines or fewer.` };
    if (rows.some((r) => r.length > MERGE3_LIMITS.maxLength)) return { error: `Keep each line of ${name} to ${MERGE3_LIMITS.maxLength} characters or fewer.` };
  }
  return { values: v };
}

/** For each line of a, the index of its partner in b in one longest common subsequence, or −1. */
export function lcsMatch(a: string[], b: string[]): number[] {
  const n = a.length;
  const m = b.length;
  const t = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i]![j] = a[i] === b[j] ? t[i + 1]![j + 1]! + 1 : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
  const match = new Array<number>(n).fill(-1);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      match[i] = j;
      i++;
      j++;
    } else if (t[i + 1]![j]! >= t[i]![j + 1]!) i++;
    else j++;
  }
  return match;
}

const same = (x: string[], y: string[]) => x.length === y.length && x.every((l, i) => l === y[i]);

export function solveMerge3(input: Merge3Input): Merge3Result {
  const { base, ours, theirs } = input;
  const toA = lcsMatch(base, ours);
  const toB = lcsMatch(base, theirs);
  const chunks: Merge3Chunk[] = [];
  let i = 0;
  let a = 0;
  let b = 0;
  const push = (c: Merge3Chunk) => {
    const prev = chunks[chunks.length - 1];
    if (c.kind === 'same' && prev?.kind === 'same') {
      prev.base.push(...c.base);
      prev.ours.push(...c.ours);
      prev.theirs.push(...c.theirs);
      prev.merged.push(...c.merged);
    } else chunks.push(c);
  };
  for (;;) {
    // A stable line: kept by both sides, right where each side has got to.
    if (i < base.length && toA[i] === a && toB[i] === b) {
      push({ kind: 'same', baseStart: i, base: [base[i]!], ours: [ours[a]!], theirs: [theirs[b]!], merged: [base[i]!] });
      i++;
      a++;
      b++;
      continue;
    }
    // The next base line that both sides kept ends this changed chunk.
    let s = i;
    while (s < base.length && (toA[s] === -1 || toB[s] === -1)) s++;
    const aEnd = s < base.length ? toA[s]! : ours.length;
    const bEnd = s < base.length ? toB[s]! : theirs.length;
    const cb = base.slice(i, s);
    const ca = ours.slice(a, aEnd);
    const ct = theirs.slice(b, bEnd);
    if (cb.length || ca.length || ct.length) {
      const oursChanged = !same(ca, cb);
      const theirsChanged = !same(ct, cb);
      const kind: Merge3Kind = !oursChanged ? 'theirs' : !theirsChanged ? 'ours' : same(ca, ct) ? 'both' : 'conflict';
      const merged = kind === 'theirs' ? ct : kind === 'conflict' ? ['<<<<<<< ours', ...ca, '=======', ...ct, '>>>>>>> theirs'] : ca;
      push({ kind, baseStart: i, base: cb, ours: ca, theirs: ct, merged: [...merged] });
    }
    if (s >= base.length) break;
    i = s;
    a = aEnd;
    b = bEnd;
  }
  const merged = chunks.flatMap((c) => c.merged);
  const count = (k: Merge3Kind) => chunks.filter((c) => c.kind === k).length;
  const conflicts = count('conflict');
  const fromOurs = count('ours');
  const fromTheirs = count('theirs');
  const fromBoth = count('both');
  const kept = (m: number[]) => m.filter((x) => x >= 0).length;
  const oursDiff = { added: ours.length - kept(toA), removed: base.length - kept(toA) };
  const theirsDiff = { added: theirs.length - kept(toB), removed: base.length - kept(toB) };
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const where = (c: Merge3Chunk) => (c.base.length ? `At base line${c.base.length === 1 ? ` ${c.baseStart + 1}` : `s ${c.baseStart + 1}–${c.baseStart + c.base.length}`}` : c.baseStart === 0 ? 'At the start of the file' : `After base line ${c.baseStart}`);
  const what = (side: string[], baseRows: string[]) => (!baseRows.length ? `added ${plural(side.length, 'line')}` : !side.length ? 'deleted it' : `changed it to ${plural(side.length, 'line')}`);
  const lines = [
    `Ours against base: ${plural(oursDiff.added, 'line')} added, ${plural(oursDiff.removed, 'line')} removed. Theirs against base: ${plural(theirsDiff.added, 'line')} added, ${plural(theirsDiff.removed, 'line')} removed.`,
    `Base lines kept by both sides split the files into ${plural(chunks.length, 'chunk')}: ${plural(count('same'), 'unchanged chunk')} and ${plural(chunks.length - count('same'), 'changed chunk')}.`,
    ...chunks
      .filter((c) => c.kind !== 'same')
      .map((c) =>
        c.kind === 'ours'
          ? `${where(c)} only ours ${what(c.ours, c.base)}: take ours.`
          : c.kind === 'theirs'
            ? `${where(c)} only theirs ${what(c.theirs, c.base)}: take theirs.`
            : c.kind === 'both'
              ? `${where(c)} both sides made the same change: take it once.`
              : `${where(c)} ours ${what(c.ours, c.base)} and theirs ${what(c.theirs, c.base)}, differently: conflict, marked for you to resolve.`,
      ),
    `Merged file: ${plural(merged.length, 'line')}${conflicts ? `, with conflict markers <<<<<<< ======= >>>>>>> round ${plural(conflicts, 'conflict')}` : ''}.`,
  ];
  const parts = [fromOurs ? `${plural(fromOurs, 'change')} from ours` : '', fromTheirs ? `${plural(fromTheirs, 'change')} from theirs` : '', fromBoth ? `${plural(fromBoth, 'change')} made the same way on both sides` : ''].filter(Boolean);
  const answer = conflicts
    ? `${plural(conflicts, 'conflict')} to resolve by hand${parts.length ? `; ${parts.join(', ')} merged automatically` : ''}.`
    : parts.length
      ? `Clean merge: ${parts.join(', ')}.`
      : 'Clean merge: neither side changed anything.';
  return { input, chunks, merged, conflicts, fromOurs, fromTheirs, fromBoth, oursDiff, theirsDiff, lines, answer };
}
