/**
 * Victim cache: a direct-mapped cache with a tiny fully associative buffer that keeps the blocks
 * it has just thrown out. A hit in the buffer swaps the two blocks. Deterministic, no AI.
 */

export const VICTIM_LIMITS = { maxRefs: 24, maxBlock: 999 } as const;

export interface VictimInput {
  /** Lines in the direct-mapped cache (a power of two). */
  lines: number;
  /** Blocks the victim cache holds, 0 to 4. */
  entries: number;
  /** Extra cycles for a trip to memory. */
  penalty: number;
  refs: number[];
}

export type VictimKind = 'hit' | 'victim' | 'miss';

export interface VictimRow {
  step: number;
  block: number;
  line: number;
  kind: VictimKind;
  main: (number | null)[];
  /** Oldest first: the first one leaves next. */
  buffer: number[];
  note: string;
}

export interface VictimResult {
  input: VictimInput;
  rows: VictimRow[];
  hits: number;
  victimHits: number;
  misses: number;
  /** Misses of the same cache with no victim cache. */
  plainMisses: number;
  /** Mean cycles for one access, with and without the victim cache. */
  time: number;
  plainTime: number;
  answer: string;
}

export interface VictimFields {
  lines: string;
  entries: string;
  penalty: string;
  refs: string;
}

export const VICTIM_EXAMPLES: { label: string; fields: VictimFields }[] = [
  { label: 'Two blocks fight', fields: { lines: '4', entries: '1', penalty: '20', refs: '0 4 0 4 1 0 4 0' } },
  { label: 'Three on one line', fields: { lines: '4', entries: '1', penalty: '20', refs: '0 4 8 0 4 8 0 4 8' } },
  { label: 'Nothing to save', fields: { lines: '4', entries: '2', penalty: '20', refs: '0 1 2 3 0 1 2 3' } },
];

export function fmtVictim(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseVictim(t: VictimFields): { values?: VictimInput; error?: string } {
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const lines = whole(t.lines);
  if (![2, 4, 8].includes(lines)) return { error: 'The main cache has 2, 4 or 8 lines.' };
  const entries = whole(t.entries);
  if (!(entries >= 0 && entries <= 4)) return { error: 'The victim cache holds 0 to 4 blocks.' };
  const penalty = whole(t.penalty);
  if (!(penalty >= 2 && penalty <= 500)) return { error: 'The miss penalty is a whole number from 2 to 500 cycles.' };
  const parts = t.refs.split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the block numbers the program uses, such as 0 4 0 4.' };
  if (parts.length > VICTIM_LIMITS.maxRefs) return { error: `Use at most ${VICTIM_LIMITS.maxRefs} accesses.` };
  for (const p of parts) if (!(whole(p) <= VICTIM_LIMITS.maxBlock)) return { error: `"${p}" is not a block number from 0 to ${VICTIM_LIMITS.maxBlock}.` };
  return { values: { lines, entries, penalty, refs: parts.map(Number) } };
}

export function solveVictim(input: VictimInput): VictimResult {
  const { lines, entries, penalty, refs } = input;
  const main: (number | null)[] = Array.from({ length: lines }, () => null);
  const buffer: number[] = [];
  const count = { hit: 0, victim: 0, miss: 0 };
  const rows = refs.map((block, i): VictimRow => {
    const line = block % lines;
    const old = main[line]!;
    let kind: VictimKind;
    let note = `Block ${block} belongs in line ${block} mod ${lines} = ${line}. `;
    if (old === block) {
      kind = 'hit';
      note += 'It is there: a hit.';
    } else {
      main[line] = block;
      const at = buffer.indexOf(block);
      if (at >= 0) {
        kind = 'victim';
        buffer.splice(at, 1);
        // The line cannot be empty: this block was pushed out by the one that is there now.
        buffer.push(old!);
        note += `Block ${old} is there, but the victim cache still has ${block}. The two swap places, with no trip to memory.`;
      } else {
        kind = 'miss';
        note += old === null ? 'The line is empty, so the block comes from memory.' : `Block ${old} is there, so ${block} comes from memory.`;
        if (old !== null && entries > 0) {
          const out = buffer.length === entries ? buffer.shift()! : null;
          buffer.push(old);
          note += ` Block ${old} moves to the victim cache${out === null ? '' : `, and ${out}, the oldest there, is lost`}.`;
        }
      }
    }
    count[kind]++;
    return { step: i + 1, block, line, kind, main: main.slice(), buffer: buffer.slice(), note };
  });
  const n = refs.length;
  const plainMisses = count.victim + count.miss;
  const memory = (k: number) => `${k} ${k === 1 ? 'trip' : 'trips'} to memory`;
  const head = `${memory(count.miss)} in ${n} ${n === 1 ? 'access' : 'accesses'}`;
  return {
    input,
    rows,
    hits: count.hit,
    victimHits: count.victim,
    misses: count.miss,
    plainMisses,
    time: 1 + (count.victim + count.miss * penalty) / n,
    plainTime: 1 + (plainMisses * penalty) / n,
    answer: count.victim ? `${head}. Without the victim cache there would be ${plainMisses}.` : `${head}. The victim cache saves none here.`,
  };
}
