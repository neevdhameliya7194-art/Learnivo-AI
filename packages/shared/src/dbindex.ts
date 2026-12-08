/**
 * File organisation and indexing: blocking factor and number of blocks of a data file, the cost of
 * a linear and a binary search, and a single-level and multilevel index (primary/sparse or
 * secondary/dense) with the block accesses each needs. Unspanned, fixed-length records.
 * Deterministic, no AI.
 */

export type IndexKind = 'primary' | 'secondary';
export interface IndexInput {
  /** Number of records in the file. */
  records: number;
  /** Record size in bytes. */
  recordSize: number;
  /** Block size in bytes. */
  blockSize: number;
  /** Size of the indexing field in bytes. */
  keySize: number;
  /** Size of a block pointer in bytes. */
  pointerSize: number;
  kind: IndexKind;
}
export interface IndexResult extends IndexInput {
  /** Records per data block. */
  bfr: number;
  /** Data blocks. */
  blocks: number;
  linear: number;
  binary: number;
  /** Index entries per block (the fan-out). */
  fanout: number;
  entries: number;
  /** Blocks at each index level, first level first; the last is 1. */
  levels: number[];
  /** Block accesses to fetch a record using a binary search of the first level. */
  singleAccesses: number;
  /** Block accesses using the multilevel index. */
  multiAccesses: number;
  fileLines: { id: 'bfr' | 'blocks' | 'linear' | 'binary'; text: string }[];
  indexLines: { id: 'entry' | 'fanout' | 'entries' | 'first' | 'single' | 'levels' | 'multi'; text: string }[];
}

const log2ceil = (x: number) => (x <= 1 ? 0 : Math.ceil(Math.log2(x) - 1e-12));
const big = (x: number) => x.toLocaleString('en-US');

export function parseIndexInput(recordsText: string, recordSizeText: string, blockSizeText: string, keySizeText: string, pointerSizeText: string): { values?: Omit<IndexInput, 'kind'>; error?: string } {
  const whole = (text: string, what: string, example: string, max: number): { v?: number; error?: string } => {
    const t = text.trim().replace(/,/g, '');
    if (!/^\d+$/.test(t) || Number(t) < 1) return { error: `Type the ${what} as a whole number of at least 1, like ${example}.` };
    if (Number(t) > max) return { error: `Use a ${what} of at most ${big(max)}.` };
    return { v: Number(t) };
  };
  const records = whole(recordsText, 'number of records', '30000', 1e12);
  if (records.v === undefined) return { error: records.error };
  const recordSize = whole(recordSizeText, 'record size in bytes', '100', 1e6);
  if (recordSize.v === undefined) return { error: recordSize.error };
  const blockSize = whole(blockSizeText, 'block size in bytes', '1024', 1e7);
  if (blockSize.v === undefined) return { error: blockSize.error };
  const keySize = whole(keySizeText, 'key size in bytes', '9', 1e6);
  if (keySize.v === undefined) return { error: keySize.error };
  const pointerSize = whole(pointerSizeText, 'pointer size in bytes', '6', 1e6);
  if (pointerSize.v === undefined) return { error: pointerSize.error };
  if (recordSize.v > blockSize.v) return { error: `A record of ${recordSize.v} bytes does not fit in a block of ${blockSize.v} bytes. This lab keeps each record inside one block (unspanned).` };
  if (2 * (keySize.v + pointerSize.v) > blockSize.v) return { error: `An index block must hold at least two entries of ${keySize.v + pointerSize.v} bytes, so the block must be at least ${2 * (keySize.v + pointerSize.v)} bytes.` };
  return { values: { records: records.v, recordSize: recordSize.v, blockSize: blockSize.v, keySize: keySize.v, pointerSize: pointerSize.v } };
}

export function solveIndex(input: IndexInput): IndexResult {
  const { records, recordSize, blockSize, keySize, pointerSize, kind } = input;
  const bfr = Math.floor(blockSize / recordSize);
  const blocks = Math.ceil(records / bfr);
  const linear = blocks / 2;
  const binary = log2ceil(blocks);
  const entrySize = keySize + pointerSize;
  const fanout = Math.floor(blockSize / entrySize);
  const entries = kind === 'primary' ? blocks : records;
  const levels: number[] = [Math.ceil(entries / fanout)];
  while (levels[levels.length - 1]! > 1) levels.push(Math.ceil(levels[levels.length - 1]! / fanout));
  const first = levels[0]!;
  const singleAccesses = log2ceil(first) + 1;
  const multiAccesses = levels.length + 1;
  const plural = (n: number, w: string) => `${big(n)} ${w}${n === 1 ? '' : 's'}`;
  const acc = (n: number) => `${big(n)} block access${n === 1 ? '' : 'es'}`;
  const ent = (n: number) => `${big(n)} ${n === 1 ? 'entry' : 'entries'}`;
  return {
    ...input,
    bfr,
    blocks,
    linear,
    binary,
    fanout,
    entries,
    levels,
    singleAccesses,
    multiAccesses,
    fileLines: [
      { id: 'bfr', text: `Blocking factor = ⌊block size/record size⌋ = ⌊${big(blockSize)}/${big(recordSize)}⌋ = ${plural(bfr, 'record')} per block` },
      { id: 'blocks', text: `Data blocks = ⌈records/blocking factor⌉ = ⌈${big(records)}/${big(bfr)}⌉ = ${big(blocks)}` },
      { id: 'linear', text: `Linear search, on average: b/2 = ${big(blocks)}/2 = ${big(linear)} block accesses` },
      { id: 'binary', text: `Binary search on the ordered file: ⌈log₂ b⌉ = ⌈log₂ ${big(blocks)}⌉ = ${acc(binary)}` },
    ],
    indexLines: [
      { id: 'entry', text: `Index entry = key + block pointer = ${big(keySize)} + ${big(pointerSize)} = ${big(entrySize)} bytes` },
      { id: 'fanout', text: `Entries per index block (fan-out) = ⌊${big(blockSize)}/${big(entrySize)}⌋ = ${big(fanout)}` },
      {
        id: 'entries',
        text: kind === 'primary' ? `A primary index is sparse: one entry per data block, so ${ent(entries)}` : `A secondary index on a key field is dense: one entry per record, so ${ent(entries)}`,
      },
      { id: 'first', text: `First-level index blocks = ⌈${big(entries)}/${big(fanout)}⌉ = ${big(first)}` },
      { id: 'single', text: `Single-level index: binary search of the index, then one data block = ⌈log₂ ${big(first)}⌉ + 1 = ${log2ceil(first)} + 1 = ${acc(singleAccesses)}` },
      { id: 'levels', text: levels.length === 1 ? 'The first level already fits in one block, so no further level is needed.' : `Multilevel index: ${levels.map((b, i) => `level ${i + 1} has ${plural(b, 'block')}`).join(', ')}, so there are ${levels.length} levels.` },
      { id: 'multi', text: `Multilevel index: one block per level, then one data block = ${levels.length} + 1 = ${acc(multiAccesses)}` },
    ],
  };
}
