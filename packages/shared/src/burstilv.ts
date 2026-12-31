/**
 * Block interleaving: a burst of errors is spread over many codewords.
 * The codewords are written into a grid row by row and sent column by column. A burst then hits
 * neighbours in a column, which belong to different codewords, so each codeword has few errors.
 * With D rows and a code that repairs t errors per codeword, every burst of up to D·t symbols is
 * repaired. The price is a delay of a whole block at each end. Deterministic, no AI.
 */

export const BURSTILV_LIMITS = { rows: 8, length: 12 } as const;

export interface BurstIlvInput {
  /** Codewords in a block (the interleaving depth). */
  rows: number;
  /** Symbols in a codeword, and how many wrong ones the code repairs. */
  length: number;
  repairs: number;
  /** First symbol hit (1 = first sent) and how many in a row. */
  start: number;
  burst: number;
}

export interface BurstIlvSide {
  /** order[i][j] = when symbol j of codeword i is sent, from 1. */
  order: number[][];
  /** Symbols hit in each codeword. */
  errors: number[];
  lost: number;
  /** Longest burst that is repaired wherever it falls. */
  safe: number;
}

export interface BurstIlvResult {
  input: BurstIlvInput;
  total: number;
  plain: BurstIlvSide;
  mixed: BurstIlvSide;
  answer: string;
}

export type BurstIlvFields = Record<keyof BurstIlvInput, string>;

export const BURSTILV_EXAMPLES: { label: string; fields: BurstIlvFields }[] = [
  { label: 'Hamming (7,4), 4 rows', fields: { rows: '4', length: '7', repairs: '1', start: '10', burst: '4' } },
  { label: 'Burst too long', fields: { rows: '4', length: '7', repairs: '1', start: '10', burst: '6' } },
  { label: 'Stronger code', fields: { rows: '6', length: '12', repairs: '2', start: '20', burst: '12' } },
  { label: 'One row: no mixing', fields: { rows: '1', length: '7', repairs: '1', start: '3', burst: '2' } },
];

export function parseBurstIlv(f: BurstIlvFields): { values?: BurstIlvInput; error?: string } {
  const read = (s: string) => (/^\d{1,3}$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const [rows, length, repairs, start, burst] = [f.rows, f.length, f.repairs, f.start, f.burst].map(read) as [number, number, number, number, number];
  if (!(rows >= 1 && rows <= BURSTILV_LIMITS.rows)) return { error: `Use 1 to ${BURSTILV_LIMITS.rows} codewords in a block.` };
  if (!(length >= 3 && length <= BURSTILV_LIMITS.length)) return { error: `A codeword has 3 to ${BURSTILV_LIMITS.length} symbols here.` };
  if (!(repairs >= 1 && 2 * repairs < length)) return { error: `The code repairs 1 to ${Math.floor((length - 1) / 2)} errors: fewer than half of its ${length} symbols.` };
  const total = rows * length;
  if (!(start >= 1 && start <= total)) return { error: `The burst starts at symbol 1 to ${total}.` };
  if (!(burst >= 1 && start + burst - 1 <= total)) return { error: `The burst has 1 to ${total - start + 1} symbols, so that it ends inside the block.` };
  return { values: { rows, length, repairs, start, burst } };
}

export function solveBurstIlv(input: BurstIlvInput): BurstIlvResult {
  const { rows, length, repairs, start, burst } = input;
  const side = (when: (i: number, j: number) => number, safe: number): BurstIlvSide => {
    const order = Array.from({ length: rows }, (_, i) => Array.from({ length }, (__, j) => when(i, j)));
    const errors = order.map((row) => row.filter((k) => k >= start && k < start + burst).length);
    return { order, errors, lost: errors.filter((e) => e > repairs).length, safe };
  };
  const plain = side((i, j) => i * length + j + 1, repairs);
  const mixed = side((i, j) => j * rows + i + 1, rows * repairs);
  const say = (s: BurstIlvSide) => (s.lost === 0 ? 'every codeword is repaired' : `${s.lost} of ${rows} ${rows === 1 ? 'codeword is' : s.lost === 1 ? 'codewords is' : 'codewords are'} lost`);
  const answer = `Sent row by row, a burst of ${burst} puts up to ${Math.max(...plain.errors)} ${Math.max(...plain.errors) === 1 ? 'error' : 'errors'} in one codeword: ${say(plain)}. Interleaved, it is at most ${Math.max(...mixed.errors)}: ${say(mixed)}.`;
  return { input, total: rows * length, plain, mixed, answer };
}
