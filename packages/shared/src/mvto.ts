/**
 * Multiversion timestamp ordering: every write makes a new version, a read takes the newest version
 * that is not younger than its transaction, and only a write that comes too late rolls back.
 * Deterministic, no AI.
 */
export interface MvtoOp {
  kind: 'R' | 'W';
  /** Transaction number, which is also its timestamp. */
  t: number;
  item: string;
}

export interface MvtoInput {
  ops: MvtoOp[];
}

export interface MvtoVersion {
  /** Timestamp of the writer; 0 is the version from before the schedule. */
  w: number;
  /** Largest timestamp that has read it. */
  r: number;
}

export interface MvtoFrame {
  /** Operations done so far. */
  done: number;
  versions: Record<string, MvtoVersion[]>;
  dead: number[];
  /** The version that this step read or wrote. */
  focus?: { item: string; w: number };
  event: 'start' | 'read' | 'write' | 'overwrite' | 'rollback' | 'skip';
  note: string;
}

export interface MvtoResult {
  input: MvtoInput;
  items: string[];
  transactions: number[];
  frames: MvtoFrame[];
  /** For every read that took place, the writer of the version it got. */
  reads: { at: number; t: number; item: string; w: number }[];
  rolledBack: number[];
  /** The first operation that ordinary timestamp ordering, with one version, would refuse. */
  plain?: number;
  lines: string[];
  answer: string;
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
export const mvtoOpText = (o: MvtoOp) => `${o.kind}${o.t}(${o.item})`;
const whose = (w: number) => (w ? `T${w}’s version` : 'the first version');

export function parseMvto(f: { schedule: string }): { values?: MvtoInput; error?: string } {
  const text = f.schedule.replace(/[;,→]/g, ' ').trim();
  const ops: MvtoOp[] = [];
  const rest = text.replace(/([RW])\s*(\d+)\s*\(\s*([A-Z])\s*\)/gi, (_, k: string, t: string, item: string) => {
    ops.push({ kind: k.toUpperCase() as 'R' | 'W', t: Number(t), item: item.toUpperCase() });
    return ' ';
  });
  if (rest.trim()) return { error: `“${rest.trim().split(/\s+/)[0]}” is not an operation. Write R1(A) for a read by T1 and W2(B) for a write by T2.` };
  if (!ops.length || ops.length > 20) return { error: 'Give 1 to 20 operations, such as R1(A) W2(A) R1(A).' };
  if (ops.some((o) => o.t < 1 || o.t > 9)) return { error: 'Transactions are numbered from 1 to 9.' };
  if (new Set(ops.map((o) => o.t)).size > 6) return { error: 'Use at most 6 transactions.' };
  if (new Set(ops.map((o) => o.item)).size > 4) return { error: 'Use at most 4 data items.' };
  return { values: { ops } };
}

export function solveMvto(input: MvtoInput): MvtoResult {
  const { ops } = input;
  const items = [...new Set(ops.map((o) => o.item))].sort();
  const transactions = [...new Set(ops.map((o) => o.t))].sort((a, b) => a - b);
  const versions: Record<string, MvtoVersion[]> = Object.fromEntries(items.map((x) => [x, [{ w: 0, r: 0 }]]));
  const dead: number[] = [];
  const reads: MvtoResult['reads'] = [];
  const copy = () => Object.fromEntries(items.map((x) => [x, versions[x]!.map((v) => ({ ...v }))]));
  const frames: MvtoFrame[] = [{ done: 0, versions: copy(), dead: [], event: 'start', note: 'Every item has one version, written before time 1 and read by nobody yet.' }];
  for (const [at, o] of ops.entries()) {
    const push = (event: MvtoFrame['event'], note: string, w?: number) => frames.push({ done: at + 1, versions: copy(), dead: [...dead], event, note: `${mvtoOpText(o)}: ${note}`, focus: w === undefined ? undefined : { item: o.item, w } });
    if (dead.includes(o.t)) {
      push('skip', `skipped, because T${o.t} was rolled back.`);
      continue;
    }
    // The newest version that is not younger than the transaction.
    const v = versions[o.item]!.filter((x) => x.w <= o.t).at(-1)!;
    if (o.kind === 'R') {
      const newer = versions[o.item]!.some((x) => x.w > o.t);
      const raised = o.t > v.r;
      v.r = Math.max(v.r, o.t);
      reads.push({ at, t: o.t, item: o.item, w: v.w });
      push('read', `T${o.t} reads ${v.w === o.t ? 'its own version' : whose(v.w)} of ${o.item}${newer ? ', because newer ones come from younger transactions' : ''}. ${raised ? `Its read time becomes ${v.r}.` : `Its read time stays ${v.r}.`}`, v.w);
    } else if (v.r > o.t) {
      // Roll back the writer, and everybody who has read something it wrote.
      const fall = [o.t];
      for (const t of fall) {
        dead.push(t);
        for (const x of items) versions[x] = versions[x]!.filter((y) => y.w !== t);
        for (const q of reads) if (q.w === t && !fall.includes(q.t)) fall.push(q.t);
      }
      push('rollback', `too late. T${v.r} has already read ${v.w === o.t ? `T${o.t}’s own earlier version` : whose(v.w)} of ${o.item} and should have seen this one. T${o.t} is rolled back.${fall.length > 1 ? ` ${list(fall.slice(1).map((t) => `T${t}`))} read what a rolled-back transaction wrote, so ${fall.length > 2 ? 'they fall' : 'it falls'} too.` : ''}`);
    } else if (v.w === o.t) push('overwrite', `T${o.t} already has a version of ${o.item} that nobody younger has read, so it is overwritten.`, o.t);
    else {
      versions[o.item]!.push({ w: o.t, r: o.t });
      versions[o.item]!.sort((a, b) => a.w - b.w);
      push('write', `T${o.t} makes a new version of ${o.item}. The older ones stay for older transactions.`, o.t);
    }
  }
  // Ordinary timestamp ordering keeps one version; only its first refusal is looked for.
  const one: Record<string, { r: number; w: number }> = Object.fromEntries(items.map((x) => [x, { r: 0, w: 0 }]));
  let plain: number | undefined;
  for (const [i, o] of ops.entries()) {
    const x = one[o.item]!;
    if (o.t < x.w || (o.kind === 'W' && o.t < x.r)) {
      plain = i;
      break;
    }
    x[o.kind === 'R' ? 'r' : 'w'] = o.t;
    if (o.kind === 'R') x.r = Math.max(...ops.slice(0, i + 1).filter((q) => q.kind === 'R' && q.item === o.item).map((q) => q.t));
  }
  const rolledBack = [...dead].sort((a, b) => a - b);
  const alive = transactions.filter((t) => !dead.includes(t));
  const names = (ts: number[]) => list(ts.map((t) => `T${t}`));
  const lines = [
    `The number of a transaction is its timestamp: a smaller number started earlier.${alive.length > 1 ? ` The result is the same as running ${alive.map((t) => `T${t}`).join(', then ')}.` : ''}`,
    reads.length ? `Reads: ${reads.map((q) => `${mvtoOpText(ops[q.at]!)} gets ${q.w === q.t ? 'its own version' : whose(q.w)}`).join('; ')}.` : 'There are no reads.',
    ...items.map((x) => `Versions of ${x} at the end: ${versions[x]!.map((v) => `written at ${v.w}, last read at ${v.r}`).join('; ')}.`),
    plain === undefined ? 'Ordinary timestamp ordering, with one version of each item, would accept this schedule too.' : `Ordinary timestamp ordering, with one version of each item, would refuse ${mvtoOpText(ops[plain]!)} and roll back T${ops[plain]!.t}.`,
  ];
  return {
    input,
    items,
    transactions,
    frames,
    reads,
    rolledBack,
    plain,
    lines,
    answer: rolledBack.length ? `${names(rolledBack)} ${rolledBack.length > 1 ? 'are' : 'is'} rolled back. ${alive.length ? `${names(alive)} can commit.` : 'Nobody can commit.'}` : `Nobody is rolled back. ${names(alive)} can commit.`,
  };
}
