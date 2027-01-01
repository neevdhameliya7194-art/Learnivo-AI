/**
 * Scanning a key matrix. The columns have pull-up resistors. One row at a time is pulled low, the
 * other rows are left floating. A column that reads 0 means "a key of this row is down".
 * Without diodes a pressed key connects its row and column both ways, so every column joined to the
 * row through any chain of pressed keys reads 0: the extra ones are ghost keys. With a diode at each
 * key the current can only go from column to row, so only real keys are read.
 * Deterministic, no AI.
 */

export type KeyMatrixPad = 'hex' | 'phone';

export const KEYMATRIX_PADS: Record<KeyMatrixPad, { label: string; rows: string[] }> = {
  hex: { label: '4 × 4 keypad', rows: ['123A', '456B', '789C', '*0#D'] },
  phone: { label: '4 × 3 phone', rows: ['123', '456', '789', '*0#'] },
};

export interface KeyMatrixInput {
  pad: KeyMatrixPad;
  diodes: boolean;
  /** Keys held down, as row × columns + column, in order. */
  down: number[];
}

export interface KeyMatrixStep {
  row: number;
  /** Columns that read 0. */
  low: number[];
  ghosts: number[];
  /** Keys that carry current in this step. */
  path: number[];
  note: string;
}

export interface KeyMatrixResult {
  input: KeyMatrixInput;
  rows: number;
  cols: number;
  steps: KeyMatrixStep[];
  /** Keys that the chip believes are down, and those of them that are not. */
  read: number[];
  ghosts: number[];
  answer: string;
}

export interface KeyMatrixFields {
  pad: KeyMatrixPad;
  diodes: boolean;
  keys: string;
}

export const KEYMATRIX_EXAMPLES: { label: string; fields: KeyMatrixFields }[] = [
  { label: 'Two keys', fields: { pad: 'hex', diodes: false, keys: '1 6' } },
  { label: 'Ghost', fields: { pad: 'hex', diodes: false, keys: '1 3 7' } },
  { label: 'With diodes', fields: { pad: 'hex', diodes: true, keys: '1 3 7' } },
  { label: 'Long way round', fields: { pad: 'hex', diodes: false, keys: '1 2 5 6 9' } },
];

export function keyMatrixName(pad: KeyMatrixPad, key: number): string {
  const { rows } = KEYMATRIX_PADS[pad];
  return rows[Math.floor(key / rows[0]!.length)]![key % rows[0]!.length]!;
}

/** The fewest pins (rows + columns) for this many keys. */
export function keyMatrixPins(keys: number): { rows: number; cols: number; pins: number } {
  let best = { rows: 1, cols: keys, pins: keys + 1 };
  for (let rows = 2; rows <= keys; rows++) {
    const cols = Math.ceil(keys / rows);
    if (rows + cols < best.pins) best = { rows, cols, pins: rows + cols };
  }
  return best;
}

export function parseKeyMatrix(f: KeyMatrixFields): { values?: KeyMatrixInput; error?: string } {
  const all = KEYMATRIX_PADS[f.pad].rows.join('');
  const typed = f.keys.toUpperCase().replace(/[\s,;]+/g, '');
  for (const k of typed) if (!all.includes(k)) return { error: `There is no key "${k}" on this keypad.` };
  return { values: { pad: f.pad, diodes: f.diodes, down: [...new Set([...typed].map((k) => all.indexOf(k)))].sort((a, b) => a - b) } };
}

export function solveKeyMatrix(input: KeyMatrixInput): KeyMatrixResult {
  const { pad, diodes, down } = input;
  const rows = KEYMATRIX_PADS[pad].rows.length;
  const cols = KEYMATRIX_PADS[pad].rows[0]!.length;
  const name = (k: number) => keyMatrixName(pad, k);
  const steps = Array.from({ length: rows }, (_, row): KeyMatrixStep => {
    // Shortest chain of pressed keys from the row to every line; lines are r0…, then c0….
    const chain = new Map<number, number[]>([[row, []]]);
    const queue = [row];
    for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
      if (diodes && at !== row) continue;
      for (const k of down) {
        const ends = [Math.floor(k / cols), rows + (k % cols)];
        const i = ends.indexOf(at);
        if (i < 0 || chain.has(ends[1 - i]!)) continue;
        chain.set(ends[1 - i]!, [...chain.get(at)!, k]);
        queue.push(ends[1 - i]!);
      }
    }
    const low = Array.from({ length: cols }, (_, c) => c).filter((c) => chain.has(rows + c));
    const ghosts = low.map((c) => row * cols + c).filter((k) => !down.includes(k));
    const path = [...new Set(low.flatMap((c) => chain.get(rows + c)!))].sort((a, b) => a - b);
    const words = (v: (string | number)[]) => (v.length > 1 ? `${v.slice(0, -1).join(', ')} and ${v.at(-1)}` : String(v[0]));
    const list = words(low.map((c) => name(row * cols + c)));
    const why = ghosts.map((g) => ` ${name(g)} is a ghost: the current goes through ${chain.get(rows + (g % cols))!.map(name).join(', ')}.`).join('');
    return { row, low, ghosts, path, note: `Row ${row + 1} is low. ${low.length ? `Column${low.length > 1 ? 's' : ''} ${words(low.map((c) => c + 1))} read${low.length > 1 ? '' : 's'} 0, so the chip sees ${list}.${why}` : 'Every column reads 1: no key in this row.'}` };
  });
  const read = steps.flatMap((s) => s.low.map((c) => s.row * cols + c));
  const ghosts = steps.flatMap((s) => s.ghosts);
  const say = (v: number[]) => (v.length ? v.map(name).join(', ') : 'nothing');
  const answer = `Pressed: ${say(down)}. The chip reads: ${say(read)}. ${ghosts.length ? `${ghosts.length} ghost ${ghosts.length === 1 ? 'key' : 'keys'}: ${say(ghosts)}.` : 'No ghost keys.'}`;
  return { input, rows, cols, steps, read, ghosts, answer };
}
