/**
 * Memory segmentation, as in operating systems courses. A logical address is (segment s, offset d).
 * The segment table gives each segment a base and a limit (its length):
 *   d < limit  → physical address = base + d
 *   d ≥ limit, or no segment s → trap to the operating system (addressing error).
 * The free gaps between segments (holes) show external fragmentation. Deterministic, no AI.
 */

export const SEGMEM_LIMITS = { maxSegments: 10, maxAddresses: 12, maxMemory: 1_000_000 } as const;

export interface SegmemInput {
  table: { base: number; limit: number }[];
  memory: number;
  addresses: { s: number; d: number }[];
}

export interface SegmemRow {
  s: number;
  d: number;
  ok: boolean;
  physical: number | null;
  note: string;
}

export interface SegmemResult {
  input: SegmemInput;
  rows: SegmemRow[];
  holes: { start: number; size: number }[];
  free: number;
  largestHole: number;
  steps: string[];
  answer: string;
}

export const SEGMEM_EXAMPLES = [
  { label: 'Textbook table', table: '1400 1000, 6300 400, 4300 400, 3200 1100, 4700 1000', memory: '8000', addresses: '2 53, 3 852, 0 1222, 1 399, 4 1000' },
  { label: 'Code, data, stack', table: '0 2000, 2500 1500, 7000 1000', memory: '8192', addresses: '0 1999, 1 0, 1 1500, 2 512, 3 4' },
  { label: 'Many holes', table: '100 300, 900 200, 1500 600, 2600 100', memory: '3000', addresses: '0 299, 2 600, 3 99, 1 150' },
] as const;

const INT = /^\d+$/;

function pairs(text: string): string[][] {
  return text
    .replace(/\(\s*([^(),]*?)\s*,\s*([^(),]*?)\s*\)/g, '$1 $2')
    .split(/[,;\n]+/)
    .map((s) => s.trim().replace(/[()]/g, '').trim())
    .filter(Boolean)
    .map((s) => s.split(/[\s:]+/));
}

export function parseSegmentation(table: string, memory: string, addresses: string): { values?: SegmemInput; error?: string } {
  const rows = pairs(table);
  if (!rows.length) return { error: 'Type the segment table as base and limit pairs, such as 1400 1000, 6300 400.' };
  if (rows.length > SEGMEM_LIMITS.maxSegments) return { error: `Use at most ${SEGMEM_LIMITS.maxSegments} segments.` };
  const t: SegmemInput['table'] = [];
  for (const [i, r] of rows.entries()) {
    if (r.length !== 2 || !INT.test(r[0]!) || !INT.test(r[1]!)) return { error: `Segment ${i} must be a base and a limit, two whole numbers such as 1400 1000.` };
    const base = Number(r[0]);
    const limit = Number(r[1]);
    if (limit < 1) return { error: `Segment ${i} needs a limit (length) of at least 1.` };
    t.push({ base, limit });
  }
  for (let i = 0; i < t.length; i++)
    for (let j = i + 1; j < t.length; j++) {
      const a = t[i]!;
      const b = t[j]!;
      if (a.base < b.base + b.limit && b.base < a.base + a.limit)
        return { error: `Segments ${i} and ${j} overlap in memory (${a.base}–${a.base + a.limit - 1} and ${b.base}–${b.base + b.limit - 1}). Give each segment its own range.` };
    }
  const m = memory.trim();
  if (!INT.test(m)) return { error: 'The memory size must be a whole number of bytes.' };
  const mem = Number(m);
  const end = Math.max(...t.map((x) => x.base + x.limit));
  if (mem < end || mem > SEGMEM_LIMITS.maxMemory) {
    const k = t.findIndex((x) => x.base + x.limit === end);
    return { error: `The memory size must be from ${end} (segment ${k} ends at ${end - 1}) to ${SEGMEM_LIMITS.maxMemory.toLocaleString('en-US')} bytes.` };
  }
  const as = pairs(addresses);
  if (!as.length) return { error: 'Type logical addresses as segment and offset pairs, such as 2 53, 0 1222.' };
  if (as.length > SEGMEM_LIMITS.maxAddresses) return { error: `Use at most ${SEGMEM_LIMITS.maxAddresses} addresses.` };
  const list: SegmemInput['addresses'] = [];
  for (const a of as) {
    if (a.length !== 2 || !INT.test(a[0]!) || !INT.test(a[1]!)) return { error: `"${a.join(' ')}" is not a logical address. Write the segment number, a space, then the offset.` };
    list.push({ s: Number(a[0]), d: Number(a[1]) });
  }
  return { values: { table: t, memory: mem, addresses: list } };
}

export function solveSegmentation(input: SegmemInput): SegmemResult {
  const { table, memory, addresses } = input;
  const rows: SegmemRow[] = addresses.map(({ s, d }) => {
    const seg = table[s];
    if (!seg) return { s, d, ok: false, physical: null, note: `(${s}, ${d}): there is no segment ${s} (the table has 0 to ${table.length - 1}), so the hardware traps to the operating system.` };
    if (d >= seg.limit) return { s, d, ok: false, physical: null, note: `(${s}, ${d}): segment ${s} has limit ${seg.limit}, and ${d} ≥ ${seg.limit}, so the offset is outside the segment: trap (addressing error).` };
    const physical = seg.base + d;
    return { s, d, ok: true, physical, note: `(${s}, ${d}): segment ${s} has base ${seg.base} and limit ${seg.limit}; ${d} < ${seg.limit}, so the physical address is ${seg.base} + ${d} = ${physical}.` };
  });
  const sorted = [...table].sort((a, b) => a.base - b.base);
  const holes: SegmemResult['holes'] = [];
  let at = 0;
  for (const seg of sorted) {
    if (seg.base > at) holes.push({ start: at, size: seg.base - at });
    at = seg.base + seg.limit;
  }
  if (memory > at) holes.push({ start: at, size: memory - at });
  const free = holes.reduce((a, h) => a + h.size, 0);
  const largestHole = holes.reduce((a, h) => Math.max(a, h.size), 0);
  const valid = rows.filter((r) => r.ok).length;
  const steps = [
    'Each logical address is (s, d). The segment number s picks a row of the segment table; the offset d must be less than that segment’s limit.',
    ...rows.map((r) => r.note),
    holes.length
      ? `Free memory: ${holes.map((h) => `${h.start}–${h.start + h.size - 1} (${h.size})`).join(', ')}, ${free} bytes in ${holes.length} hole${holes.length === 1 ? '' : 's'}. The largest hole is ${largestHole}, so a new segment longer than ${largestHole} cannot be placed even though ${free} bytes are free: external fragmentation.`
      : 'The segments fill memory exactly: there are no holes.',
  ];
  const answer = `${valid} of ${rows.length} address${rows.length === 1 ? ' maps' : 'es map'} to memory: ${rows.map((r) => `(${r.s}, ${r.d}) → ${r.ok ? r.physical : 'trap'}`).join(', ')}.`;
  return { input, rows, holes, free, largestHole, steps, answer };
}
