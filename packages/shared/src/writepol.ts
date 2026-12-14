/**
 * Cache write policies on a direct-mapped cache: write-through or write-back on a hit, and
 * write-allocate or no-write-allocate on a miss. Each access names a memory block (block b goes
 * to line b mod lines). The run counts hits, misses, block fetches, writes to memory and the
 * words that cross the bus (a fetch or a write-back moves a whole block, a write-through or a
 * direct write moves one word). Deterministic, no AI.
 */

export const WRITEPOL_LIMITS = { maxLines: 16, maxBlockWords: 16, maxAccesses: 30, maxBlock: 99 } as const;

export type WriteHitPolicy = 'wt' | 'wb';
export type WriteMissPolicy = 'wa' | 'nwa';

export const WRITE_HIT_NAMES: Record<WriteHitPolicy, string> = { wt: 'write-through', wb: 'write-back' };
export const WRITE_MISS_NAMES: Record<WriteMissPolicy, string> = { wa: 'write-allocate', nwa: 'no-write-allocate' };

export interface WpAccess {
  op: 'R' | 'W';
  block: number;
}

export interface WpInput {
  lines: number;
  blockWords: number;
  accesses: WpAccess[];
  hit: WriteHitPolicy;
  miss: WriteMissPolicy;
}

export interface WpLine {
  block: number | null;
  dirty: boolean;
}

export interface WpRow {
  step: number;
  op: 'R' | 'W';
  block: number;
  line: number;
  hit: boolean;
  /** What crossed the bus at this step. */
  fetched: boolean;
  wroteBack: number | null;
  wordWrite: boolean;
  reads: number;
  writes: number;
  words: number;
  cache: WpLine[];
  note: string;
}

export interface WpSummary {
  hit: WriteHitPolicy;
  miss: WriteMissPolicy;
  name: string;
  hits: number;
  misses: number;
  reads: number;
  writes: number;
  words: number;
  dirtyLeft: number;
}

export interface WpResult {
  input: WpInput;
  rows: WpRow[];
  summary: WpSummary;
  /** All four policy pairs on the same accesses. */
  compare: WpSummary[];
  answer: string;
}

const sig = (v: number) => String(Number(v.toPrecision(4)));

export function writePolicyName(hit: WriteHitPolicy, miss: WriteMissPolicy): string {
  const h = WRITE_HIT_NAMES[hit];
  return `${h[0]!.toUpperCase()}${h.slice(1)}, ${WRITE_MISS_NAMES[miss]}`;
}

export function parseWritePolicy(linesText: string, blockWordsText: string, accessText: string, hit: WriteHitPolicy, miss: WriteMissPolicy): { values?: WpInput; error?: string } {
  const lines = Number(linesText.trim());
  if (!linesText.trim() || !Number.isInteger(lines) || lines < 1 || lines > WRITEPOL_LIMITS.maxLines) return { error: `The cache has 1 to ${WRITEPOL_LIMITS.maxLines} lines (a whole number).` };
  const blockWords = Number(blockWordsText.trim());
  if (!blockWordsText.trim() || !Number.isInteger(blockWords) || blockWords < 1 || blockWords > WRITEPOL_LIMITS.maxBlockWords) return { error: `A block holds 1 to ${WRITEPOL_LIMITS.maxBlockWords} words (a whole number).` };
  const tokens = accessText
    .split(/[\s,]+/)
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the accesses, such as R3 W3 R7: R reads a block, W writes to it.' };
  if (tokens.length > WRITEPOL_LIMITS.maxAccesses) return { error: `Use at most ${WRITEPOL_LIMITS.maxAccesses} accesses.` };
  const accesses: WpAccess[] = [];
  for (const t of tokens) {
    const m = /^([RW])(\d{1,2})$/.exec(t);
    if (!m) return { error: `"${t}" is not an access. Write R or W and a block number from 0 to ${WRITEPOL_LIMITS.maxBlock}, such as R3 or W12.` };
    accesses.push({ op: m[1] as 'R' | 'W', block: Number(m[2]) });
  }
  return { values: { lines, blockWords, accesses, hit, miss } };
}

function run(input: WpInput): { rows: WpRow[]; summary: WpSummary } {
  const { lines, blockWords: bw, accesses, hit: hp, miss: mp } = input;
  const cache: WpLine[] = Array.from({ length: lines }, () => ({ block: null, dirty: false }));
  const rows: WpRow[] = [];
  let hits = 0;
  let reads = 0;
  let writes = 0;
  let words = 0;
  const wordsName = (n: number) => `${n} word${n === 1 ? '' : 's'}`;
  for (const [i, a] of accesses.entries()) {
    const line = a.block % lines;
    const slot = cache[line]!;
    const isHit = slot.block === a.block;
    let fetched = false;
    let wroteBack: number | null = null;
    let wordWrite = false;
    const parts: string[] = [];
    const where = `block ${a.block} → line ${line}`;
    const fill = () => {
      if (slot.block !== null && slot.dirty) {
        wroteBack = slot.block;
        writes++;
        words += bw;
        parts.push(`block ${slot.block} in that line is dirty, so it is written back first (${wordsName(bw)})`);
      }
      fetched = true;
      reads++;
      words += bw;
      slot.block = a.block;
      slot.dirty = false;
      parts.push(`block ${a.block} is fetched (${wordsName(bw)})`);
    };
    const missWhy = slot.block === null ? 'the line is empty' : `the line holds block ${slot.block}`;
    if (isHit) hits++;
    if (a.op === 'R') {
      if (isHit) parts.push(`${a.op}${a.block}: ${where}, there already: read hit, no memory traffic`);
      else {
        parts.push(`${a.op}${a.block}: ${where}, but ${missWhy}: read miss`);
        fill();
      }
    } else {
      if (!isHit) parts.push(`${a.op}${a.block}: ${where}, but ${missWhy}: write miss${mp === 'wa' ? ', so write-allocate brings the block in' : ''}`);
      else parts.push(`${a.op}${a.block}: ${where}, there already: write hit`);
      if (!isHit && mp === 'nwa') {
        wordWrite = true;
        writes++;
        words += 1;
        parts.push('no-write-allocate writes the word straight to memory (1 word) and leaves the cache alone');
      } else {
        if (!isHit) fill();
        if (hp === 'wt') {
          wordWrite = true;
          writes++;
          words += 1;
          parts.push('write-through updates the cache and memory together (1 word)');
        } else {
          slot.dirty = true;
          parts.push(`write-back updates only the cache and marks block ${a.block} dirty`);
        }
      }
    }
    const note = `${parts[0]}${parts.length > 1 ? `; ${parts.slice(1).join(', then ')}` : ''}.`;
    rows.push({ step: i + 1, op: a.op, block: a.block, line, hit: isHit, fetched, wroteBack, wordWrite, reads, writes, words, cache: cache.map((c) => ({ ...c })), note });
  }
  const dirtyLeft = cache.filter((c) => c.dirty).length;
  return { rows, summary: { hit: hp, miss: mp, name: writePolicyName(hp, mp), hits, misses: accesses.length - hits, reads, writes, words, dirtyLeft } };
}

export function solveWritePolicy(input: WpInput): WpResult {
  const { rows, summary } = run(input);
  const pairs: [WriteHitPolicy, WriteMissPolicy][] = [
    ['wt', 'nwa'],
    ['wt', 'wa'],
    ['wb', 'wa'],
    ['wb', 'nwa'],
  ];
  const compare = pairs.map(([h, m]) => run({ ...input, hit: h, miss: m }).summary);
  const n = input.accesses.length;
  const s = summary;
  const plural = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const dirty = s.hit !== 'wb' ? '' : s.dirtyLeft ? `; ${plural(s.dirtyLeft, 'dirty block is', 'dirty blocks are')} still waiting to be written back` : '; no dirty block is left in the cache';
  const answer = `${s.name}: ${plural(s.hits, 'hit', 'hits')} and ${plural(s.misses, 'miss', 'misses')} in ${plural(n, 'access', 'accesses')} (hit ratio ${sig((s.hits / n) * 100)}%). Memory: ${plural(s.reads, 'block fetch', 'block fetches')} and ${plural(s.writes, 'write', 'writes')}, ${plural(s.words, 'word', 'words')} over the bus${dirty}.`;
  return { input, rows, summary, compare, answer };
}
