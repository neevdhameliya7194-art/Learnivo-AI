/**
 * Hardware prefetching for the loads of one loop. Every load instruction has its own list of
 * addresses; in each round of the loop the loads run in the order given. The cache keeps every
 * block it has seen, so the only misses are first visits, and a prefetched block arrives in time.
 *   next block: after a miss, and after the first use of a prefetched block, fetch the block after it.
 *   stride:     a table keeps, for each load, its last address and step. When the same nonzero step
 *               is seen twice in a row, fetch the block of (address + step).
 * Deterministic, no AI.
 */

export const PREFETCH_LIMITS = { loads: 3, minRounds: 3, maxRounds: 12, address: 65535, step: 4096 } as const;
export type PrefetchKind = 'none' | 'next' | 'stride';
export const PREFETCH_KINDS: { id: PrefetchKind; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'next', label: 'Next block' },
  { id: 'stride', label: 'Stride table' },
];

export interface PrefetchInput {
  loads: { name: string; addresses: number[] }[];
  rounds: number;
  block: number;
  kind: PrefetchKind;
}

export interface PrefetchFields {
  loads: string;
  rounds: string;
  block: 16 | 32 | 64;
  kind: PrefetchKind;
}

export interface PrefetchStep {
  load: number;
  round: number;
  address: number;
  block: number;
  /** early: the block is there because it was prefetched, and this is its first use. */
  outcome: 'miss' | 'hit' | 'early';
  fetched: number | null;
  note: string;
}

export interface PrefetchCount {
  kind: PrefetchKind;
  misses: number;
  issued: number;
  useful: number;
  /** Percent, or null when there is nothing to divide by. */
  coverage: number | null;
  accuracy: number | null;
}

export interface PrefetchResult {
  input: PrefetchInput;
  steps: PrefetchStep[];
  now: PrefetchCount;
  all: PrefetchCount[];
  accesses: number;
  answer: string;
}

export const PREFETCH_EXAMPLES: { label: string; fields: PrefetchFields }[] = [
  { label: 'Matrix column', fields: { loads: 'A: 0 +256', rounds: '8', block: 64, kind: 'stride' } },
  { label: 'Two arrays', fields: { loads: 'A: 0 +16\nB: 4096 +16', rounds: '12', block: 32, kind: 'next' } },
  { label: 'Linked list', fields: { loads: 'P: 640 64 1984 320 1472 2560 2816 896', rounds: '8', block: 64, kind: 'next' } },
];

export function parsePrefetch(f: PrefetchFields): { values?: PrefetchInput; error?: string } {
  const L = PREFETCH_LIMITS;
  const rounds = /^\d+$/.test(f.rounds.trim()) ? Number(f.rounds) : NaN;
  if (!(rounds >= L.minRounds && rounds <= L.maxRounds)) return { error: `The loop runs ${L.minRounds} to ${L.maxRounds} rounds (a whole number).` };
  const lines = f.loads.split(/[;\n]+/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 1 || lines.length > L.loads) return { error: `Type 1 to ${L.loads} loads, one on each line, such as A: 0 +256.` };
  const loads: PrefetchInput['loads'] = [];
  for (const l of lines) {
    const m = /^([A-Za-z]\w{0,3})\s*:\s*(.+)$/.exec(l);
    if (!m) return { error: `"${l}" is not a load. Write a short name, a colon and the addresses.` };
    const name = m[1]!;
    if (loads.some((q) => q.name === name)) return { error: `There are two loads called ${name}.` };
    const words = m[2]!.replace(/−/g, '-').replace(/([+-])\s+/g, '$1').split(/[\s,]+/).filter(Boolean);
    let addresses: number[];
    if (words.length === 2 && /^\d+$/.test(words[0]!) && /^[+-]\d+$/.test(words[1]!)) {
      const step = Number(words[1]);
      if (Math.abs(step) > L.step) return { error: `${name}: the step may be at most ${L.step} bytes.` };
      addresses = Array.from({ length: rounds }, (_, i) => Number(words[0]) + i * step);
    } else {
      if (!words.every((w) => /^\d+$/.test(w))) return { error: `${name}: write a start and a step, such as 0 +256, or a list of addresses.` };
      if (words.length < rounds) return { error: `${name} has ${words.length} address${words.length === 1 ? '' : 'es'}, but the loop runs ${rounds} rounds.` };
      addresses = words.slice(0, rounds).map(Number);
    }
    if (addresses.some((a) => a < 0 || a > L.address)) return { error: `${name}: addresses must stay between 0 and ${L.address}.` };
    loads.push({ name, addresses });
  }
  return { values: { loads, rounds, block: f.block, kind: f.kind } };
}

const signed = (v: number) => (v < 0 ? `−${-v}` : `+${v}`);

function simulate(input: PrefetchInput, kind: PrefetchKind): { steps: PrefetchStep[]; count: PrefetchCount } {
  const { loads, rounds, block } = input;
  /** Blocks in the cache; true while a prefetched block has not been used yet. */
  const cache = new Map<number, boolean>();
  const table = loads.map(() => ({ last: null as number | null, step: null as number | null }));
  const steps: PrefetchStep[] = [];
  let [misses, issued, useful] = [0, 0, 0];
  for (let round = 0; round < rounds; round++)
    for (const [k, load] of loads.entries()) {
      const address = load.addresses[round]!;
      const b = Math.floor(address / block);
      const outcome = !cache.has(b) ? 'miss' : cache.get(b) ? 'early' : 'hit';
      if (outcome === 'miss') misses++;
      if (outcome === 'early') useful++;
      cache.set(b, false);
      let want: number | null = null;
      let why = '';
      if (kind === 'next' && outcome !== 'hit') {
        want = b + 1;
        why = 'next block';
      }
      if (kind === 'stride') {
        const t = table[k]!;
        const step = t.last === null ? null : address - t.last;
        if (step === null) why = ' The table notes the address.';
        else if (step === 0) why = ' The step is 0, so there is nothing to fetch.';
        else if (step === t.step) {
          if (address + step >= 0) want = Math.floor((address + step) / block);
          why = `step ${signed(step)} seen again`;
        } else why = ` The step is ${signed(step)}${t.step === null ? '' : `, not ${signed(t.step)}`}. Wait to see it again.`;
        table[k] = { last: address, step };
      }
      const fetched = want !== null && !cache.has(want) ? want : null;
      if (fetched !== null) {
        cache.set(fetched, true);
        issued++;
      }
      const what = { miss: 'miss, the program waits', early: 'already here, thanks to the prefetch', hit: 'hit' }[outcome];
      const after = want === null ? (kind === 'stride' ? why || '' : '') : fetched === null ? ` Block ${want} would be next (${why}), but it is here already.` : ` Fetch block ${want} early (${why}).`;
      steps.push({ load: k, round, address, block: b, outcome, fetched, note: `${load.name} reads address ${address} in block ${b}: ${what}.${after}` });
    }
  const first = misses + useful;
  return { steps, count: { kind, misses, issued, useful, coverage: first ? (100 * useful) / first : null, accuracy: issued ? (100 * useful) / issued : null } };
}

export function solvePrefetch(input: PrefetchInput): PrefetchResult {
  const all = PREFETCH_KINDS.map((k) => simulate(input, k.id).count);
  const { steps, count } = simulate(input, input.kind);
  const accesses = steps.length;
  const wasted = count.issued - count.useful;
  const answer =
    input.kind === 'none'
      ? `${count.misses} of ${accesses} loads miss without prefetching.`
      : `${count.misses} of ${accesses} loads miss instead of ${all[0]!.misses}. ${count.issued ? `${count.issued} block${count.issued === 1 ? ' was' : 's were'} fetched early: ${count.useful} used, ${wasted} not used.` : 'Nothing was fetched early.'}`;
  return { input, steps, now: count, all, accesses, answer };
}
