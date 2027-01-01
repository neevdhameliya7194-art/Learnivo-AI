/**
 * Quorum replication: N copies of one item, a write waits for W copies and a read asks R of them.
 * When R + W > N every read set meets the newest write. Runs a script of writes, reads, crashes and
 * recoveries on the least helpful choice of copies, and works out availability. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export const QUORUM_LIMITS = { maxN: 7, maxSteps: 24 } as const;

export type QuorumEvent = { kind: 'write'; value: string } | { kind: 'read' } | { kind: 'down' | 'up'; node: number };

export interface QuorumInput {
  n: number;
  w: number;
  r: number;
  /** Chance that one copy is up, 0 to 1. */
  p: number;
  repair: boolean;
  events: QuorumEvent[];
}

export interface QuorumCopy {
  value: string;
  version: number;
  up: boolean;
}

export interface QuorumRow {
  label: string;
  /** Copies after the event. */
  copies: QuorumCopy[];
  /** Copies used by this read or write, numbered from 1. */
  used: number[];
  outcome: 'ok' | 'stale' | 'failed' | 'none';
  note: string;
}

export interface QuorumResult {
  input: QuorumInput;
  strict: boolean;
  /** Fewest copies shared by any read set and any write set. */
  overlap: number;
  writeAvail: number;
  readAvail: number;
  /** Chance that R copies picked at random all miss the last write, with every copy up. */
  missChance: number;
  rows: QuorumRow[];
  reads: number;
  stale: number;
  failed: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const ways = (n: number, k: number): number => {
  if (k < 0 || k > n) return 0;
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
};

/** Chance that at least k of n copies are up. */
export function quorumAvailability(n: number, k: number, p: number): number {
  let sum = 0;
  for (let i = k; i <= n; i++) sum += ways(n, i) * p ** i * (1 - p) ** (n - i);
  return Math.min(1, sum);
}

export function parseQuorum(f: { n: string; w: string; r: string; p: string; script: string; repair: boolean }): { values?: QuorumInput; error?: string } {
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const [n, w, r] = [whole(f.n), whole(f.w), whole(f.r)];
  if (!(n >= 1 && n <= QUORUM_LIMITS.maxN)) return { error: `N must be a whole number from 1 to ${QUORUM_LIMITS.maxN}.` };
  if (!(w >= 1 && w <= n)) return { error: `W must be a whole number from 1 to N = ${n}.` };
  if (!(r >= 1 && r <= n)) return { error: `R must be a whole number from 1 to N = ${n}.` };
  const pct = Number(f.p.trim() || NaN);
  if (!(pct >= 0 && pct <= 100)) return { error: 'The chance that a copy is up must be 0 to 100 percent.' };
  const parts = f.script.split(/[,;\n]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return { error: 'Type some events, such as write 5, down 3, read, up 3.' };
  if (parts.length > QUORUM_LIMITS.maxSteps) return { error: `Use at most ${QUORUM_LIMITS.maxSteps} events.` };
  const events: QuorumEvent[] = [];
  for (const s of parts) {
    const write = /^write\s+([a-z0-9]{1,4})$/.exec(s);
    const node = /^(down|up)\s+(\d+)$/.exec(s);
    if (write) events.push({ kind: 'write', value: write[1]! });
    else if (s === 'read') events.push({ kind: 'read' });
    else if (node) {
      const i = Number(node[2]);
      if (i < 1 || i > n) return { error: `There is no copy ${i}. The copies are numbered 1 to ${n}.` };
      events.push({ kind: node[1] as 'down' | 'up', node: i });
    } else return { error: `"${s}" is not an event. Use write 5 (up to 4 letters or digits), read, down 2 or up 2.` };
  }
  return { values: { n, w, r, p: pct / 100, repair: f.repair, events } };
}

export function solveQuorum(input: QuorumInput): QuorumResult {
  const { n, w, r, p, repair, events } = input;
  let copies: QuorumCopy[] = Array.from({ length: n }, () => ({ value: '0', version: 0, up: true }));
  let newest = { value: '0', version: 0 };
  const rows: QuorumRow[] = [];
  let [reads, stale, failed] = [0, 0, 0];
  const names = (xs: number[]) => (xs.length === 1 ? `copy ${xs[0]}` : `copies ${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  for (const e of events) {
    copies = copies.map((c) => ({ ...c }));
    const live = copies.flatMap((c, i) => (c.up ? [i + 1] : []));
    let row: Omit<QuorumRow, 'copies'>;
    if (e.kind === 'down' || e.kind === 'up') {
      const c = copies[e.node - 1]!;
      const same = c.up === (e.kind === 'up');
      c.up = e.kind === 'up';
      const old = c.version < newest.version;
      const note = same
        ? `Copy ${e.node} is already ${e.kind}. Nothing changes.`
        : e.kind === 'down'
          ? `Copy ${e.node} crashes. It keeps its value on disk but cannot answer.`
          : `Copy ${e.node} is back with ${c.value} (version ${c.version})${old ? `, which is out of date: the newest is version ${newest.version}.` : ', which is up to date.'}`;
      row = { label: `${e.kind} ${e.node}`, used: [], outcome: 'none', note };
    } else if (e.kind === 'write') {
      if (live.length < w) {
        failed++;
        row = { label: `write ${e.value}`, used: [], outcome: 'failed', note: `The write needs W = ${w}, but only ${live.length} ${live.length === 1 ? 'copy is' : 'copies are'} up. It fails and nothing changes.` };
      } else {
        const used = live.slice(0, w);
        newest = { value: e.value, version: newest.version + 1 };
        for (const i of used) Object.assign(copies[i - 1]!, newest);
        const behind = copies.flatMap((c, i) => (c.version < newest.version ? [i + 1] : []));
        row = { label: `write ${e.value}`, used, outcome: 'ok', note: `${e.value} is stored as version ${newest.version} on ${names(used)}, so the write succeeds.${behind.length ? ` Still behind: ${names(behind)}.` : ' Every copy has it.'}` };
      }
    } else {
      reads++;
      if (live.length < r) {
        failed++;
        row = { label: 'read', used: [], outcome: 'failed', note: `The read needs R = ${r}, but only ${live.length} ${live.length === 1 ? 'copy is' : 'copies are'} up. It fails.` };
      } else {
        const used = live.slice(-r);
        const got = used.map((i) => copies[i - 1]!).reduce((a, b) => (b.version > a.version ? b : a));
        const good = got.version === newest.version;
        if (!good) stale++;
        const lag = used.filter((i) => copies[i - 1]!.version < got.version);
        const { value, version } = got;
        if (repair) for (const i of lag) Object.assign(copies[i - 1]!, { value, version });
        row = {
          label: 'read',
          used,
          outcome: good ? 'ok' : 'stale',
          note: `Asks ${names(used)} and takes the highest version, ${version}: ${value}. ${good ? 'That is the newest value.' : `That is stale: the newest is ${newest.value}, version ${newest.version}.`}${repair && lag.length ? ` Read repair brings ${names(lag)} up to version ${version}.` : ''}`,
        };
      }
    }
    rows.push({ ...row, copies });
  }
  const strict = r + w > n;
  const overlap = Math.max(0, r + w - n);
  const writeAvail = quorumAvailability(n, w, p);
  const readAvail = quorumAvailability(n, r, p);
  const missChance = ways(n - w, r) / ways(n, r);
  const pct = (x: number) => `${Number((x * 100).toPrecision(5))}%`;
  const lines = [
    strict ? `R + W = ${r + w} is more than N = ${n}, so any read set shares at least ${overlap} ${overlap === 1 ? 'copy' : 'copies'} with any write set. The newest version is always among the answers.` : `R + W = ${r + w} is not more than N = ${n}, so a read can miss every copy that has the newest value.`,
    strict ? 'Chance that a read misses the last write: 0.' : `With every copy up and R of them picked at random, a read misses the last write with chance C(${n - w}, ${r}) ÷ C(${n}, ${r}) = ${ways(n - w, r)}/${ways(n, r)} = ${s4(missChance)}.`,
    2 * w > n ? `2W = ${2 * w} is more than N, so two writes at the same moment cannot both succeed on separate copies.` : `2W = ${2 * w} is not more than N, so two writes at the same moment can succeed on separate copies and conflict.`,
    `${n === w ? 'One copy down is enough to block writes' : `Writes keep working with up to ${n - w} ${n - w === 1 ? 'copy' : 'copies'} down`}, and ${n === r ? 'one copy down blocks reads' : `reads keep working with up to ${n - r} down`}.`,
    `If each copy is up ${pct(p)} of the time, on its own, a write succeeds with chance ${pct(writeAvail)} (at least ${w} of ${n} up) and a read with chance ${pct(readAvail)} (at least ${r} of ${n} up).`,
  ];
  const done = reads - rows.filter((x) => x.label === 'read' && x.outcome === 'failed').length;
  const tail = !reads ? 'The script has no reads.' : stale ? `In this run, ${stale} of ${reads} ${reads === 1 ? 'read' : 'reads'} returned an old value.` : done ? `In this run, ${done === reads ? (reads === 1 ? 'the read' : reads === 2 ? 'both reads' : `all ${reads} reads`) : `${done} of ${reads} reads`} returned the newest value.` : 'In this run, no read could be answered.';
  return {
    input,
    strict,
    overlap,
    writeAvail,
    readAvail,
    missChance,
    rows,
    reads,
    stale,
    failed,
    lines,
    answer: `R + W = ${r + w} ${strict ? `> N = ${n}: reads always see the newest write` : `≤ N = ${n}: reads can be stale`}. ${tail}`,
  };
}
