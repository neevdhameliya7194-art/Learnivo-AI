/**
 * Snooping cache coherence for one memory block shared by 2 to 4 processors on a bus.
 *  - MSI: states Modified, Shared, Invalid. A read miss always loads the block in S.
 *  - MESI: adds Exclusive. A read miss with no other copy loads the block in E, and a later
 *    write to an E block becomes M silently, without a bus transaction.
 * Bus transactions: BusRd (read miss), BusRdX (write miss: read and invalidate others) and
 * BusUpgr (write to an S block: invalidate others, no data needed). A cache holding the block in
 * M that snoops BusRd or BusRdX flushes it to memory (a write-back); on BusRd it keeps an S copy,
 * on BusRdX it drops to I. Data otherwise comes from memory (no cache-to-cache transfer of clean
 * blocks), there are no evictions, and every access completes before the next. Each write makes a
 * new version of the data (v1, v2, …) so stale copies are visible. Deterministic, no AI.
 */

export const MESI_LIMITS = { minCores: 2, maxCores: 4, maxOps: 16 } as const;

export type MesiProtocol = 'mesi' | 'msi';
export type MesiState = 'M' | 'E' | 'S' | 'I';
export type MesiBus = 'BusRd' | 'BusRdX' | 'BusUpgr';

export interface MesiOp {
  kind: 'R' | 'W';
  /** Processor number, from 1. */
  p: number;
}

export interface MesiInput {
  protocol: MesiProtocol;
  cores: number;
  ops: MesiOp[];
}

export interface MesiRow {
  step: number;
  op: MesiOp;
  before: MesiState[];
  after: MesiState[];
  /** Data version held by each cache after the step (0 = the original value), null when invalid. */
  versions: (number | null)[];
  memVersion: number;
  bus: MesiBus | null;
  hit: boolean;
  /** Processor (from 1) that wrote its M copy back to memory, if any. */
  flushedBy: number | null;
  /** Processors (from 1) whose copies were invalidated. */
  invalidated: number[];
  note: string;
}

export interface MesiResult {
  input: MesiInput;
  rows: MesiRow[];
  final: MesiState[];
  hits: number;
  misses: number;
  busRd: number;
  busRdX: number;
  busUpgr: number;
  busTotal: number;
  writeBacks: number;
  invalidations: number;
  /** Bus transactions the other protocol would need for the same accesses. */
  otherBusTotal: number;
  steps: string[];
  answer: string;
}

export const MESI_EXAMPLES = [
  { label: 'Read, then write', protocol: 'mesi' as MesiProtocol, cores: '3', ops: 'R1 W1 R2 R3 W3 R1' },
  { label: 'Ping-pong writes', protocol: 'mesi' as MesiProtocol, cores: '2', ops: 'W1 W2 W1 W2 R1 R2' },
  { label: 'Same trace in MSI', protocol: 'msi' as MesiProtocol, cores: '3', ops: 'R1 W1 R2 R3 W3 R1' },
];

const NAMES: Record<MesiState, string> = { M: 'Modified', E: 'Exclusive', S: 'Shared', I: 'Invalid' };

export function mesiStateName(s: MesiState): string {
  return NAMES[s];
}

export function parseMesi(protocolText: string, coresText: string, opsText: string): { values?: MesiInput; error?: string } {
  const proto = protocolText.trim().toLowerCase();
  if (proto !== 'mesi' && proto !== 'msi') return { error: 'Choose MSI or MESI.' };
  const ct = coresText.trim();
  if (!/^\d+$/.test(ct) || Number(ct) < MESI_LIMITS.minCores || Number(ct) > MESI_LIMITS.maxCores)
    return { error: `The number of processors must be a whole number from ${MESI_LIMITS.minCores} to ${MESI_LIMITS.maxCores}.` };
  const cores = Number(ct);
  const tokens = opsText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type at least one access, such as R1 or W2.' };
  if (tokens.length > MESI_LIMITS.maxOps) return { error: `Use at most ${MESI_LIMITS.maxOps} accesses.` };
  const ops: MesiOp[] = [];
  for (const t of tokens) {
    const m = /^([RrWw])\s*(\d+)$/.exec(t);
    if (!m) return { error: `"${t}" is not an access: use R or W followed by a processor number, such as R1 or W2.` };
    const p = Number(m[2]);
    if (p < 1 || p > cores) return { error: `"${t}" names processor ${p}, but there are only processors 1 to ${cores}.` };
    ops.push({ kind: m[1]!.toUpperCase() as 'R' | 'W', p });
  }
  return { values: { protocol: proto, cores, ops } };
}

const list = (ps: number[]) => {
  const names = ps.map((p) => `P${p}`);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

function run(input: MesiInput): MesiResult {
  const { protocol, cores, ops } = input;
  const states: MesiState[] = Array.from({ length: cores }, () => 'I');
  const versions: (number | null)[] = Array.from({ length: cores }, () => null);
  let mem = 0;
  let writes = 0;
  const rows: MesiRow[] = [];
  for (const [k, op] of ops.entries()) {
    const i = op.p - 1;
    const before = [...states];
    const me = `P${op.p}`;
    const others = states.map((s, j) => (j !== i && s !== 'I' ? j : -1)).filter((j) => j >= 0);
    let bus: MesiBus | null = null;
    let flushedBy: number | null = null;
    const invalidated: number[] = [];
    let note: string;
    const hit = states[i] !== 'I';
    const owner = others.find((j) => states[j] === 'M');
    if (op.kind === 'R') {
      if (hit) {
        note = `${me} reads: hit in ${states[i]}, so there is no bus traffic.`;
      } else {
        bus = 'BusRd';
        const parts: string[] = [];
        if (owner !== undefined) {
          flushedBy = owner + 1;
          mem = versions[owner]!;
          parts.push(`P${owner + 1} has it in M, so it flushes v${mem} to memory and moves to S`);
        }
        const exclusive = others.filter((j) => states[j] === 'E');
        if (exclusive.length) parts.push(`${list(exclusive.map((j) => j + 1))} moves from E to S`);
        for (const j of others) states[j] = 'S';
        const lone = others.length === 0;
        states[i] = lone && protocol === 'mesi' ? 'E' : 'S';
        versions[i] = mem;
        const src = owner !== undefined ? '' : lone ? '; no other cache has the block, so memory supplies it' : '; memory supplies it';
        note = `${me} reads: miss (I). BusRd${parts.length ? `; ${parts.join(', ')}` : ''}${src}; ${me} loads it in ${states[i]}${lone && protocol === 'msi' ? ' (MSI has no E state)' : ''}.`;
      }
    } else {
      writes += 1;
      if (states[i] === 'M') {
        note = `${me} writes: hit in M, so there is no bus traffic (now v${writes}).`;
      } else if (states[i] === 'E') {
        note = `${me} writes: hit in E, so it moves to M without using the bus (now v${writes}).`;
      } else if (states[i] === 'S') {
        bus = 'BusUpgr';
        for (const j of others) {
          states[j] = 'I';
          versions[j] = null;
          invalidated.push(j + 1);
        }
        note = `${me} writes: hit in S, but other caches may share it, so it sends BusUpgr; ${invalidated.length ? `${list(invalidated)} ${invalidated.length === 1 ? 'drops' : 'drop'} to I` : 'there is no other copy to invalidate'} and ${me} moves to M (now v${writes}).`;
      } else {
        bus = 'BusRdX';
        let flush = '';
        if (owner !== undefined) {
          flushedBy = owner + 1;
          mem = versions[owner]!;
          flush = `P${owner + 1} flushes v${mem} to memory first; `;
        }
        for (const j of others) {
          states[j] = 'I';
          versions[j] = null;
          invalidated.push(j + 1);
        }
        note = `${me} writes: miss (I). BusRdX; ${flush}${invalidated.length ? `${list(invalidated)} ${invalidated.length === 1 ? 'drops' : 'drop'} to I` : 'no other cache has the block'}; ${me} loads it in M (now v${writes}).`;
      }
      states[i] = 'M';
      versions[i] = writes;
    }
    rows.push({ step: k + 1, op, before, after: [...states], versions: [...versions], memVersion: mem, bus, hit, flushedBy, invalidated, note });
  }
  const count = (b: MesiBus) => rows.filter((r) => r.bus === b).length;
  const busRd = count('BusRd');
  const busRdX = count('BusRdX');
  const busUpgr = count('BusUpgr');
  const hits = rows.filter((r) => r.hit).length;
  const writeBacks = rows.filter((r) => r.flushedBy !== null).length;
  const invalidations = rows.reduce((s, r) => s + r.invalidated.length, 0);
  return {
    input,
    rows,
    final: [...states],
    hits,
    misses: rows.length - hits,
    busRd,
    busRdX,
    busUpgr,
    busTotal: busRd + busRdX + busUpgr,
    writeBacks,
    invalidations,
    otherBusTotal: 0,
    steps: [],
    answer: '',
  };
}

export function solveMesi(input: MesiInput): MesiResult {
  const r = run(input);
  const other = run({ ...input, protocol: input.protocol === 'mesi' ? 'msi' : 'mesi' });
  r.otherBusTotal = other.busTotal;
  const name = input.protocol.toUpperCase();
  const n = r.rows.length;
  const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const final = r.final.map((s, j) => `P${j + 1} ${s}`).join(', ');
  r.steps = [
    ...r.rows.map((x) => `${x.step}. ${x.note}`),
    `Bus transactions: ${r.busRd} BusRd + ${r.busRdX} BusRdX + ${r.busUpgr} BusUpgr = ${r.busTotal}.`,
    `Final states: ${final}.`,
  ];
  r.answer = `${plural(n, 'access', 'accesses')} with ${name}: ${plural(r.hits, 'hit', 'hits')}, ${plural(r.misses, 'miss', 'misses')}, ${plural(r.busTotal, 'bus transaction', 'bus transactions')}, ${plural(r.writeBacks, 'write-back', 'write-backs')} and ${plural(r.invalidations, 'copy', 'copies')} invalidated. Final: ${final}.`;
  return r;
}
