import { describe, expect, it } from 'vitest';
import { KEYMATRIX_EXAMPLES, KEYMATRIX_PADS, keyMatrixName, keyMatrixPins, parseKeyMatrix, solveKeyMatrix, type KeyMatrixPad } from '../src/keymatrix';

const run = (keys: string, diodes = false, pad: KeyMatrixPad = 'hex') => {
  const p = parseKeyMatrix({ keys, diodes, pad });
  if (!p.values) throw new Error(p.error);
  return solveKeyMatrix(p.values);
};
const names = (v: number[]) => v.map((k) => keyMatrixName('hex', k)).join('');

describe('Keypad scanning', () => {
  it('three corners of a rectangle make the fourth', () => {
    const r = run('1 3 7');
    expect(names(r.read)).toBe('1379');
    expect(names(r.ghosts)).toBe('9');
    expect(r.steps[2]!.note).toBe('Row 3 is low. Columns 1 and 3 read 0, so the chip sees 7 and 9. 9 is a ghost: the current goes through 7, 1, 3.');
    expect(run('137', true).ghosts).toEqual([]);
  });

  it('every set of keys on both pads: the read keys are the pressed ones with all rectangles completed', () => {
    for (const pad of ['phone', 'hex'] as const) {
      const cols = KEYMATRIX_PADS[pad].rows[0]!.length;
      const total = 4 * cols;
      for (let set = 0; set < 1 << total; set += pad === 'hex' ? 7 : 1) {
        const down = Array.from({ length: total }, (_, k) => k).filter((k) => set & (1 << k));
        // Fill in fourth corners until nothing changes, on bit masks of the rows.
        const row = Array.from({ length: 4 }, (_, i) => (set >> (i * cols)) & ((1 << cols) - 1));
        for (let again = true; again; ) {
          again = false;
          for (let a = 0; a < 4; a++)
            for (let b = 0; b < 4; b++)
              if (row[a]! & row[b]! && row[a] !== (row[a]! | row[b]!)) {
                row[a]! |= row[b]!;
                again = true;
              }
        }
        const want = row.reduce((s, v, i) => s | (v << (i * cols)), 0);
        const r = solveKeyMatrix({ pad, diodes: false, down });
        if (r.read.reduce((s, k) => s | (1 << k), 0) !== want || r.ghosts.length !== r.read.length - down.length) throw new Error(`set ${set}`);
      }
    }
  });

  it('two keys never make a ghost, and diodes always read exactly the pressed keys', () => {
    for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) expect(solveKeyMatrix({ pad: 'hex', diodes: false, down: [a, b] }).read).toEqual([a, b]);
    for (let set = 0; set < 65536; set += 97) {
      const down = Array.from({ length: 16 }, (_, k) => k).filter((k) => set & (1 << k));
      expect(solveKeyMatrix({ pad: 'hex', diodes: true, down }).read).toEqual(down);
    }
  });

  it('fewest pins, against every shape', () => {
    expect([12, 16, 20, 104].map((k) => keyMatrixPins(k).pins)).toEqual([7, 8, 9, 21]);
    for (let k = 1; k <= 120; k++) {
      const p = keyMatrixPins(k);
      expect(p.rows * p.cols).toBeGreaterThanOrEqual(k);
      for (let r = 1; r <= k; r++) for (let c = 1; c <= k; c++) if (r * c >= k) expect(r + c).toBeGreaterThanOrEqual(p.pins);
    }
  });

  it('examples work, nothing pressed is fine, and mistakes are explained', () => {
    for (const e of KEYMATRIX_EXAMPLES) expect(parseKeyMatrix(e.fields).error).toBeUndefined();
    expect(run('').answer).toBe('Pressed: nothing. The chip reads: nothing. No ghost keys.');
    expect(run('a, A 1').input.down).toEqual([0, 3]);
    expect(parseKeyMatrix({ pad: 'phone', diodes: false, keys: '1 A' }).error).toBe('There is no key "A" on this keypad.');
  });
});
