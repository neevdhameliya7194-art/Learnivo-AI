/**
 * SQL isolation levels: one schedule of reads, writes, counts, commits and aborts, run at all four
 * levels side by side, with the dirty reads, non-repeatable reads and phantoms each level lets in.
 *   Read uncommitted: the newest write, committed or not.
 *   Read committed:   the newest committed value at each read.
 *   Repeatable read:  a row once read keeps its value; new rows can still appear in a count.
 *   Serializable:     shown as a snapshot taken at the transaction's first operation.
 * Deterministic, no AI.
 */

export const ISOLATION_LIMITS = { maxOps: 24, maxTx: 4, maxItems: 6, maxValue: 9999 } as const;

export const ISOLATION_LEVELS = ['Read uncommitted', 'Read committed', 'Repeatable read', 'Serializable'] as const;
export const ISOLATION_ANOMALIES = ['Dirty read', 'Non-repeatable read', 'Phantom'] as const;

export interface IsolationOp {
  kind: 'read' | 'write' | 'count' | 'commit' | 'abort';
  tx: number;
  item?: string;
  value?: number;
  text: string;
}

export interface IsolationInput {
  initial: { item: string; value: number }[];
  ops: IsolationOp[];
}

export interface IsolationRow {
  op: IsolationOp;
  /** What the read or count returns at each level; empty strings for other operations. */
  seen: string[];
  note: string;
}

export interface IsolationResult {
  input: IsolationInput;
  rows: IsolationRow[];
  /** problems[level][anomaly]: what happened, or null. */
  problems: (string | null)[][];
  /** Index of the weakest level with no anomaly in this schedule. */
  weakest: number;
  lines: string[];
  answer: string;
}

export function parseIsolation(initialText: string, scheduleText: string): { values?: IsolationInput; error?: string } {
  const initial: { item: string; value: number }[] = [];
  for (const part of initialText.split(/[,;\s]+/).filter(Boolean)) {
    const m = /^([A-Za-z])=(-?\d{1,4})$/.exec(part);
    if (!m) return { error: `"${part}" is not a starting value. Write rows like A=100, B=50 with no spaces around =.` };
    const item = m[1]!.toUpperCase();
    if (initial.some((x) => x.item === item)) return { error: `${item} is given twice in the starting values.` };
    initial.push({ item, value: Number(m[2]) });
  }
  if (!initial.length) return { error: 'Give at least one starting row, such as A=100.' };
  const compact = scheduleText.replace(/\s*([(),])\s*/g, '$1').replace(/\)(?=\S)/g, ') ');
  const tokens = compact.split(/[\s;]+/).filter(Boolean);
  if (!tokens.length) return { error: 'Type a schedule, such as r1(A) w2(A,50) c2 r1(A) c1.' };
  if (tokens.length > ISOLATION_LIMITS.maxOps) return { error: `Use at most ${ISOLATION_LIMITS.maxOps} operations.` };
  const ops: IsolationOp[] = [];
  const ended = new Map<number, string>();
  const holder = new Map<string, number>();
  const items = new Set(initial.map((x) => x.item));
  for (const token of tokens) {
    const m = /^([rwnca])([1-9])(?:\(([a-z])(?:,(-?\d{1,4}))?\))?$/i.exec(token);
    const letter = m?.[1]!.toLowerCase();
    const shape = m && (letter === 'r' ? m[3] && !m[4] : letter === 'w' ? m[3] && m[4] : !m[3]);
    if (!m || !shape) return { error: `"${token}" is not an operation. Use r1(A), w1(A,50), n1 (count the rows), c1 (commit) or a1 (abort).` };
    const tx = Number(m[2]);
    if (tx > ISOLATION_LIMITS.maxTx) return { error: `Use transactions 1 to ${ISOLATION_LIMITS.maxTx}.` };
    if (ended.has(tx)) return { error: `T${tx} has already ${ended.get(tx)}, so it cannot run ${token}.` };
    const item = m[3]?.toUpperCase();
    if (letter === 'w') {
      const other = holder.get(item!);
      if (other !== undefined && other !== tx) return { error: `T${tx} writes ${item} while T${other} still holds an uncommitted write of it. Every level makes T${tx} wait, so end T${other} first.` };
      holder.set(item!, tx);
      items.add(item!);
      if (items.size > ISOLATION_LIMITS.maxItems) return { error: `Use at most ${ISOLATION_LIMITS.maxItems} different rows.` };
    }
    if (letter === 'c' || letter === 'a') {
      ended.set(tx, letter === 'c' ? 'committed' : 'aborted');
      for (const [k, t] of [...holder]) if (t === tx) holder.delete(k);
    }
    const kind = ({ r: 'read', w: 'write', n: 'count', c: 'commit', a: 'abort' } as const)[letter as 'r' | 'w' | 'n' | 'c' | 'a'];
    ops.push({ kind, tx, item, value: m[4] === undefined ? undefined : Number(m[4]), text: item ? `${letter}${tx}(${item}${m[4] === undefined ? '' : `,${Number(m[4])}`})` : `${letter}${tx}` });
  }
  if (!ops.some((o) => o.kind === 'read' || o.kind === 'count')) return { error: 'Nothing is read. Add a read such as r1(A) or a count such as n1.' };
  return { values: { initial, ops } };
}

export function solveIsolation(input: IsolationInput): IsolationResult {
  const { ops } = input;
  let committed = new Map(input.initial.map((x) => [x.item, x.value]));
  const own = new Map<number, Map<string, number>>();
  const snapshot = new Map<number, Map<string, number>>();
  // First value of each row a transaction read, for repeatable read.
  const kept = new Map<string, number | undefined>();
  // Last thing each transaction saw, per level, to spot a change. A write or insert of its own resets it.
  const before = new Map<string, number | undefined>();
  const problems: (string | null)[][] = ISOLATION_LEVELS.map(() => ISOLATION_ANOMALIES.map(() => null));
  const flag = (level: number, anomaly: number, text: string) => (problems[level]![anomaly] ??= text);
  const abortsLater = (tx: number, from: number) => ops.slice(from).some((o) => o.tx === tx && o.kind === 'abort');

  const rows = ops.map((op, at): IsolationRow => {
    const { tx, item } = op;
    if (!own.has(tx)) {
      own.set(tx, new Map());
      snapshot.set(tx, new Map(committed));
    }
    const mine = own.get(tx)!;
    const none = { op, seen: ISOLATION_LEVELS.map(() => '') };
    if (op.kind === 'write') {
      const fresh = !committed.has(item!) && !mine.has(item!);
      mine.set(item!, op.value!);
      for (let l = 0; l < 4; l++) {
        before.delete(`${l}|${tx}|${item}`);
        if (fresh) before.delete(`${l}|${tx}|#`);
      }
      return { ...none, note: `T${tx} ${fresh ? 'inserts' : 'sets'} ${item} = ${op.value}. It is not committed yet, so only read uncommitted shows it to others.` };
    }
    if (op.kind === 'commit') {
      committed = new Map([...committed, ...mine]);
      own.set(tx, new Map());
      return { ...none, note: mine.size ? `T${tx} commits: ${[...mine].map(([k, v]) => `${k} = ${v}`).join(', ')} is now permanent.` : `T${tx} commits. It wrote nothing.` };
    }
    if (op.kind === 'abort') {
      own.set(tx, new Map());
      return { ...none, note: mine.size ? `T${tx} aborts: its writes of ${[...mine.keys()].join(', ')} are undone.` : `T${tx} aborts. It wrote nothing.` };
    }
    const others = [...own].filter(([t]) => t !== tx);
    const dirty = new Map(others.flatMap(([, w]) => [...w]));
    const snap = snapshot.get(tx)!;
    let seen: (number | undefined)[];
    if (op.kind === 'read') {
      const key = `${tx}|${item}`;
      if (mine.has(item!)) seen = [0, 1, 2, 3].map(() => mine.get(item!));
      else {
        if (!kept.has(key)) kept.set(key, committed.get(item!));
        seen = [dirty.has(item!) ? dirty.get(item!) : committed.get(item!), committed.get(item!), kept.get(key), snap.get(item!)];
        if (dirty.has(item!)) {
          const writer = others.find(([, w]) => w.has(item!))![0];
          flag(0, 0, `${op.text} sees ${item} = ${dirty.get(item!)} from T${writer}, which has not committed${abortsLater(writer, at) ? ' and later aborts' : ''}`);
        }
      }
    } else {
      const count = (base: Iterable<string>, extra: Iterable<string> = []) => new Set([...base, ...extra, ...mine.keys()]).size;
      seen = [count(committed.keys(), dirty.keys()), count(committed.keys()), count(committed.keys()), count(snap.keys())];
      if (seen[0] !== seen[1]) flag(0, 0, `${op.text} counts a row that has not been committed`);
    }
    const slot = op.kind === 'read' ? item! : '#';
    seen.forEach((v, l) => {
      const k = `${l}|${tx}|${slot}`;
      if (before.has(k) && before.get(k) !== v) {
        const was = before.get(k) ?? 'no row';
        flag(l, op.kind === 'read' ? 1 : 2, op.kind === 'read' ? `T${tx} reads ${item} as ${was}, then as ${v ?? 'no row'}` : `T${tx} counts ${was} rows, then ${v}`);
      }
      before.set(k, v);
    });
    const text = seen.map((v) => (v === undefined ? 'none' : String(v)));
    const same = text.every((t) => t === text[0]);
    const what = op.kind === 'read' ? `T${tx} reads ${item}` : `T${tx} counts the rows`;
    return { op, seen: text, note: same ? `${what}: ${text[0]} at every level.` : `${what}: ${ISOLATION_LEVELS.map((l, i) => `${l.toLowerCase()} ${text[i]}`).join(', ')}.` };
  });

  const weakest = problems.findIndex((p) => p.every((x) => x === null));
  const lines = ISOLATION_LEVELS.map((level, l) => {
    const found = ISOLATION_ANOMALIES.flatMap((a, i) => (problems[l]![i] ? [`${a.toLowerCase()} (${problems[l]![i]})`] : []));
    return `${level}: ${found.length ? found.join('; ') : 'no problem in this schedule'}.`;
  });
  const level = ISOLATION_LEVELS[weakest]!;
  return {
    input,
    rows,
    problems,
    weakest,
    lines,
    answer: weakest === 0 ? 'This schedule has no read anomaly even at read uncommitted, the weakest level.' : `The weakest level that keeps this schedule free of read anomalies is ${level.toLowerCase()}.`,
  };
}
