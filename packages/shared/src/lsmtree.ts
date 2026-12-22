/**
 * Log-structured merge tree: writes go to a sorted table in memory, full tables are flushed to disk
 * as sorted runs, and runs are merged level by level (tiering or leveling). Deletes write a
 * tombstone. Counts entries written to disk and runs read by each lookup. Deterministic, no AI.
 */

export const LSM_LIMITS = { maxOps: 40, maxLevels: 6 } as const;

export type LsmPolicy = 'tiering' | 'leveling';
export const LSM_POLICIES: { id: LsmPolicy; name: string; about: string }[] = [
  { id: 'tiering', name: 'Tiering', about: 'A level collects runs, and is merged into the next level when it has T of them.' },
  { id: 'leveling', name: 'Leveling', about: 'A level keeps one run. New data is merged into it at once, and a run that outgrows its level moves down.' },
];

export type LsmOp = { kind: 'put'; key: string; value: string } | { kind: 'del'; key: string } | { kind: 'get'; key: string };

export interface LsmEntry {
  key: string;
  /** null is a tombstone: the key was deleted. */
  value: string | null;
}

/** Entries sorted by key; every key at most once. */
export type LsmRun = LsmEntry[];

export interface LsmInput {
  ops: LsmOp[];
  /** Different keys the table in memory holds before it is flushed. */
  memory: number;
  /** Size ratio between levels, T. */
  ratio: number;
  policy: LsmPolicy;
}

export interface LsmStep {
  op: LsmOp;
  note: string;
  memory: LsmRun;
  /** levels[0] is level 1. Runs are newest first. */
  levels: LsmRun[][];
  /** Entries this step wrote to disk, flushes and merges together. */
  wrote: number;
  /** For a lookup. */
  read?: { value: string | null; runs: number; from: string };
}

export interface LsmResult {
  input: LsmInput;
  steps: LsmStep[];
  /** Puts and deletes. */
  writes: number;
  flushes: number;
  merges: number;
  /** Entries written to disk by flushes and merges. */
  diskWrites: number;
  /** diskWrites ÷ entries flushed from memory, or null before the first flush. */
  amplification: number | null;
  /** Entries on disk now, and keys that are really alive, in memory or on disk. */
  stored: number;
  live: number;
  runs: number;
  lines: string[];
  answer: string;
}

const plural = (n: number, w: string) => `${n} ${n === 1 ? w : w === 'entry' ? 'entries' : `${w}s`}`;
const byKey = (a: LsmEntry, b: LsmEntry) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** Merges runs given newest first: for each key the newest entry wins. */
export function mergeLsmRuns(runs: LsmRun[], dropTombstones: boolean): LsmRun {
  const newest = new Map<string, LsmEntry>();
  for (const run of runs) for (const e of run) if (!newest.has(e.key)) newest.set(e.key, e);
  return [...newest.values()].filter((e) => !dropTombstones || e.value !== null).sort(byKey);
}

export function parseLsm(f: { ops: string; memory: string; ratio: string; policy: LsmPolicy }): { values?: LsmInput; error?: string } {
  const lines = f.ops
    .split(/[\n;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type at least one operation, like put a 1.' };
  if (lines.length > LSM_LIMITS.maxOps) return { error: `Use at most ${LSM_LIMITS.maxOps} operations.` };
  const ops: LsmOp[] = [];
  for (const line of lines) {
    const [word, key, value, ...rest] = line.split(/\s+/);
    const kind = word!.toLowerCase();
    if (kind !== 'put' && kind !== 'del' && kind !== 'get') return { error: `“${line}” should start with put, del or get.` };
    if (!key || !/^[A-Za-z0-9]{1,3}$/.test(key)) return { error: `“${line}” needs a key of 1 to 3 letters or digits.` };
    if (kind === 'put') {
      if (!value || rest.length || !/^[A-Za-z0-9]{1,3}$/.test(value)) return { error: `“${line}” needs one value of 1 to 3 letters or digits after the key, like put a 1.` };
      ops.push({ kind, key, value });
    } else {
      if (value) return { error: `“${line}” should have only a key after ${kind}.` };
      ops.push({ kind, key });
    }
  }
  const memory = Number(f.memory.trim() || NaN);
  if (!(Number.isInteger(memory) && memory >= 1 && memory <= 6)) return { error: 'The table in memory must hold a whole number of keys from 1 to 6.' };
  const ratio = Number(f.ratio.trim() || NaN);
  if (!(Number.isInteger(ratio) && ratio >= 2 && ratio <= 5)) return { error: 'The size ratio T must be a whole number from 2 to 5.' };
  return { values: { ops, memory, ratio, policy: f.policy } };
}

export function solveLsm(input: LsmInput): LsmResult {
  const { ops, memory: M, ratio: T, policy } = input;
  let memory: LsmRun = [];
  const levels: LsmRun[][] = [];
  const steps: LsmStep[] = [];
  let [flushes, merges, diskWrites, flushed] = [0, 0, 0, 0];
  /** Nothing older than this level: a tombstone there has nothing left to hide. */
  const isLast = (level: number) => levels.slice(level + 1).every((l) => l.length === 0);

  const flush = (): { notes: string[]; wrote: number } => {
    const notes = [`Memory is full (${plural(M, 'key')}), so it is written to disk as a sorted run`];
    let incoming = memory;
    memory = [];
    flushes += 1;
    flushed += incoming.length;
    let wrote = 0;
    if (policy === 'tiering') {
      (levels[0] ??= []).unshift(incoming);
      wrote += incoming.length;
      for (let i = 0; levels[i] && levels[i]!.length >= T; i++) {
        const merged = mergeLsmRuns(levels[i]!, isLast(i));
        merges += 1;
        wrote += merged.length;
        notes.push(`level ${i + 1} has ${T} runs, so they are merged into one run of ${plural(merged.length, 'entry')} on level ${i + 2}`);
        levels[i] = [];
        levels[i + 1] ??= [];
        if (merged.length) levels[i + 1]!.unshift(merged);
      }
    } else {
      for (let i = 0; incoming.length; i++) {
        levels[i] ??= [];
        const old = levels[i]!;
        const merged = old.length ? mergeLsmRuns([incoming, ...old], isLast(i)) : incoming;
        if (old.length) {
          merges += 1;
          notes.push(`it is merged with the run on level ${i + 1}, giving ${plural(merged.length, 'entry')}`);
        }
        // A run that moves into an empty level is only renamed, not written again.
        if (old.length || i === 0) wrote += merged.length;
        const room = M * T ** (i + 1);
        if (merged.length <= room) {
          levels[i] = merged.length ? [merged] : [];
          break;
        }
        notes.push(`that is more than the ${room} that level ${i + 1} may hold, so the run moves down to level ${i + 2}`);
        levels[i] = [];
        incoming = merged;
      }
    }
    diskWrites += wrote;
    return { notes, wrote };
  };

  for (const op of ops) {
    let note: string;
    let wrote = 0;
    let read: LsmStep['read'];
    if (op.kind === 'get') {
      const inMemory = memory.find((e) => e.key === op.key);
      let runs = 0;
      let hit = inMemory;
      let from = 'memory';
      for (let i = 0; i < levels.length && !hit; i++) {
        for (const run of levels[i]!) {
          runs += 1;
          hit = run.find((e) => e.key === op.key);
          if (hit) {
            from = `level ${i + 1}`;
            break;
          }
        }
      }
      read = { value: hit?.value ?? null, runs, from: hit ? from : 'nowhere' };
      const cost = runs ? `after reading ${plural(runs, 'run')} on disk` : 'without reading the disk';
      note = !hit ? `get ${op.key}: not found anywhere, ${cost}.` : hit.value === null ? `get ${op.key}: a tombstone in ${from} says it was deleted, ${cost}.` : `get ${op.key} = ${hit.value}, found in ${from} ${cost}. Older copies further down are ignored.`;
    } else {
      const value = op.kind === 'put' ? op.value : null;
      const known = memory.some((e) => e.key === op.key);
      memory = [...memory.filter((e) => e.key !== op.key), { key: op.key, value }].sort(byKey);
      note = op.kind === 'put' ? `put ${op.key} = ${op.value} goes to the table in memory${known ? ', over the copy already there' : ''}.` : `del ${op.key} writes a tombstone (×) in memory. Copies on disk stay for now.`;
      if (memory.length >= M) {
        const f = flush();
        wrote = f.wrote;
        note += ` ${f.notes.join('; ')}.`;
      }
    }
    steps.push({ op, note, memory, levels: levels.map((l) => l.slice()), wrote, ...(read ? { read } : {}) });
  }

  const writes = ops.filter((o) => o.kind !== 'get').length;
  const onDisk = levels.flat();
  const stored = onDisk.reduce((s, r) => s + r.length, 0);
  const live = mergeLsmRuns([memory, ...onDisk], true).length;
  const amplification = flushed ? diskWrites / flushed : null;
  const amp = amplification === null ? '' : String(Number(amplification.toPrecision(4)));
  const gets = steps.filter((s) => s.read);
  const readRuns = gets.reduce((s, x) => s + x.read!.runs, 0);
  const lines = [
    amplification === null ? 'Nothing has reached the disk yet: memory never filled up.' : `Write amplification = entries written to disk ÷ entries flushed from memory = ${diskWrites} ÷ ${flushed} = ${amp}.`,
    ...(stored ? [`The disk holds ${plural(stored, 'entry')} in ${plural(onDisk.length, 'run')}. Of all the keys, ${live} ${live === 1 ? 'is' : 'are'} alive now.`] : []),
    ...(gets.length ? [`${plural(gets.length, 'lookup')} read ${plural(readRuns, 'run')} in all.`] : []),
    `Looking for a key that does not exist now reads ${plural(onDisk.length, 'run')}. Bloom filters avoid most of these reads.`,
  ];
  return {
    input,
    steps,
    writes,
    flushes,
    merges,
    diskWrites,
    amplification,
    stored,
    live,
    runs: onDisk.length,
    lines,
    answer: amplification === null ? `All ${plural(writes, 'write')} fit in memory, so nothing was written to disk.` : `${plural(writes, 'write')} caused ${plural(flushes, 'flush').replace('flushs', 'flushes')} and ${plural(merges, 'merge')}: ${plural(diskWrites, 'entry')} written to disk, a write amplification of ${amp}.`,
  };
}
