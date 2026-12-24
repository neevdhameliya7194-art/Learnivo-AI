/**
 * Directory-based cache coherence (MSI). The home node keeps, for every memory block, a state and
 * one presence bit for each processor, so it messages only the caches that hold the block, where
 * a snooping bus asks everybody. Caches never evict here. Deterministic, no AI.
 */

export const DIRCOH_LIMITS = { minProcs: 2, maxProcs: 8, maxOps: 16, maxBlocks: 3 } as const;

export type DirState = 'Uncached' | 'Shared' | 'Exclusive';

export interface DirOp {
  /** Processor, from 1. */
  p: number;
  write: boolean;
  block: string;
}

export interface DirInput {
  procs: number;
  ops: DirOp[];
}

export interface DirMessage {
  /** 0 is the home node (the directory). */
  from: number;
  to: number;
  text: string;
}

export interface DirStep {
  op: DirOp;
  kind: 'read hit' | 'write hit' | 'read miss' | 'write miss' | 'upgrade';
  messages: DirMessage[];
  /** Directory entry of this block afterwards. */
  state: DirState;
  sharers: number[];
  note: string;
}

export interface DirResult {
  input: DirInput;
  blocks: string[];
  steps: DirStep[];
  /** Directory after every step: block to state and sharers. */
  tables: Record<string, { state: DirState; sharers: number[] }>[];
  messages: number;
  invalidations: number;
  hits: number;
  /** Other caches disturbed: by the directory, and by a snooping bus for the same misses. */
  probes: number;
  snoops: number;
  answer: string;
}

export function parseDirCoh(procs: string, ops: string): { values?: DirInput; error?: string } {
  const L = DIRCOH_LIMITS;
  const n = Number(procs.trim());
  if (!procs.trim() || !Number.isInteger(n) || n < L.minProcs || n > L.maxProcs) return { error: `The number of processors is a whole number from ${L.minProcs} to ${L.maxProcs}.` };
  const parts = ops.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type each access as processor, R or W, block, such as 1RA 2WA.' };
  if (parts.length > L.maxOps) return { error: `Use at most ${L.maxOps} accesses.` };
  const out: DirOp[] = [];
  for (const x of parts) {
    const m = /^P?(\d+)([RW])([A-Z])$/i.exec(x);
    if (!m) return { error: `"${x.slice(0, 12)}" should look like 2WA: processor 2 writes block A.` };
    const p = Number(m[1]);
    if (p < 1 || p > n) return { error: `There is no processor ${p}; they are numbered 1 to ${n}.` };
    out.push({ p, write: m[2]!.toUpperCase() === 'W', block: m[3]!.toUpperCase() });
  }
  if (new Set(out.map((o) => o.block)).size > L.maxBlocks) return { error: `Use at most ${L.maxBlocks} different blocks.` };
  return { values: { procs: n, ops: out } };
}

const list = (ps: readonly number[]) => ps.map((p) => `P${p}`).join(', ');

export function solveDirCoh(input: DirInput): DirResult {
  const blocks = [...new Set(input.ops.map((o) => o.block))].sort();
  const dir: Record<string, { state: DirState; sharers: number[] }> = Object.fromEntries(blocks.map((b) => [b, { state: 'Uncached' as DirState, sharers: [] }]));
  const steps: DirStep[] = [];
  const tables: DirResult['tables'] = [];
  let probes = 0;
  let snoops = 0;
  let invalidations = 0;
  for (const op of input.ops) {
    const e = dir[op.block]!;
    const { p, write, block } = op;
    const has = e.sharers.includes(p);
    const others = e.sharers.filter((q) => q !== p);
    const before = e.state;
    const messages: DirMessage[] = [];
    const msg = (from: number, to: number, text: string) => messages.push({ from, to, text });
    let kind: DirStep['kind'];
    let why: string;
    if (has && (!write || before === 'Exclusive')) {
      kind = write ? 'write hit' : 'read hit';
      why = write ? 'it already owns the block, so it writes with no messages' : 'it has a copy, so it reads with no messages';
    } else {
      kind = write ? (has ? 'upgrade' : 'write miss') : 'read miss';
      snoops += input.procs - 1;
      msg(p, 0, kind);
      if (before === 'Exclusive') {
        const q = others[0]!;
        probes++;
        if (write) invalidations++;
        msg(0, q, write ? 'fetch and invalidate' : 'fetch');
        msg(q, 0, 'data');
        why = write ? `P${q} sends its changed copy home and drops it, and P${p} becomes the owner` : `P${q} sends its changed copy home and keeps it as a shared copy`;
      } else if (write && others.length) {
        probes += others.length;
        invalidations += others.length;
        for (const q of others) msg(0, q, 'invalidate');
        for (const q of others) msg(q, 0, 'acknowledge');
        why = `the directory invalidates ${list(others)} only, and P${p} becomes the owner`;
      } else if (has) {
        why = 'nobody else has a copy, so permission comes at once';
      } else {
        why = before === 'Uncached' ? `no cache holds the block, so memory supplies it${write ? ` and P${p} becomes the owner` : ''}` : 'memory is up to date and supplies it';
      }
      msg(0, p, has ? 'permission' : 'data');
      e.sharers = write ? [p] : [...e.sharers, p].sort((a, b) => a - b);
      e.state = write ? 'Exclusive' : 'Shared';
    }
    const count = messages.length;
    steps.push({ op, kind, messages, state: e.state, sharers: [...e.sharers], note: `P${p} ${write ? 'writes' : 'reads'} ${block}, ${kind}: ${why}. ${count === 0 ? 'No messages' : `${count} messages`}; ${block} is ${e.state} {${list(e.sharers)}}.` });
    tables.push(Object.fromEntries(blocks.map((b) => [b, { state: dir[b]!.state, sharers: [...dir[b]!.sharers] }])));
  }
  const messages = steps.reduce((a, s) => a + s.messages.length, 0);
  const hits = steps.filter((s) => s.kind.endsWith('hit')).length;
  return {
    input,
    blocks,
    steps,
    tables,
    messages,
    invalidations,
    hits,
    probes,
    snoops,
    answer: `${messages} messages and ${invalidations} invalidation${invalidations === 1 ? '' : 's'}. The directory disturbs other caches ${probes} time${probes === 1 ? '' : 's'}; a snooping bus would do so ${snoops} time${snoops === 1 ? '' : 's'}.`,
  };
}
