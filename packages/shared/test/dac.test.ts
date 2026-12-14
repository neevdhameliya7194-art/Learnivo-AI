import { describe, expect, it } from 'vitest';
import { dacOutput, parseDac, solveDac, type DacType } from '../src/dac';

const run = (type: DacType, bits: string, vref: string, r: string, rf: string) => {
  const p = parseDac(type, bits, vref, r, rf);
  if (!p.values) throw new Error(p.error);
  return solveDac(p.values);
};

/** Nodal analysis of an actual R-2R ladder: Vref is tied to node 1, R joins neighbouring nodes, 2R runs from every node to 0 V (the switch) and a 2R termination sits at the last node. Returns the switch-branch currents. */
function ladderCurrents(n: number, vref: number, R: number): number[] {
  // Unknowns V1..Vn with V1 = Vref. KCL at node k > 1: (Vk − Vk−1)/R + (Vk − Vk+1)/R + Vk/(2R) [+ Vn/(2R) termination] = 0.
  const A = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const b = new Array<number>(n).fill(0);
  A[0]![0] = 1;
  b[0] = vref;
  for (let k = 1; k < n; k++) {
    A[k]![k] = 1 / R + 1 / (2 * R) + (k < n - 1 ? 1 / R : 1 / (2 * R));
    A[k]![k - 1] = -1 / R;
    if (k < n - 1) A[k]![k + 1] = -1 / R;
  }
  // Gaussian elimination (tridiagonal, with no zero pivots).
  for (let c = 0; c < n; c++)
    for (let r = c + 1; r < n; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      for (let k = c; k < n; k++) A[r]![k]! -= f * A[c]![k]!;
      b[r]! -= f * b[c]!;
    }
  const v = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let k = r + 1; k < n; k++) s -= A[r]![k]! * v[k]!;
    v[r] = s / A[r]![r]!;
  }
  return v.map((x) => x / (2 * R));
}

describe('Digital-to-analog converters', () => {
  it('4-bit R-2R, Vref = 10 V, R = Rf = 10 kΩ, input 1011', () => {
    const r = run('r2r', '1011', '10', '10', '10');
    expect(r.code).toBe(11);
    expect(r.vout).toBeCloseTo(-6.875, 12);
    expect(r.step).toBeCloseTo(0.625, 12);
    expect(r.fullScale).toBeCloseTo(-9.375, 12);
    expect(r.resolutionPct).toBeCloseTo(100 / 15, 12);
    expect(r.current).toBeCloseTo(0.6875, 12);
    expect(r.bitRows.map((b) => b.current)).toEqual([0.5, 0.25, 0.125, 0.0625]);
    expect(r.spread).toBe(2);
    expect(r.answer).toBe('1011 = 11 of 15: Vout = −6.875 V. Step 0.625 V, full scale −9.375 V, resolution 6.667 % of full scale.');
  });

  it('weighted resistors: MSB through R, LSB through 2^(n−1)·R; Rf = R/2 gives the ladder output', () => {
    const w = run('weighted', '1011', '10', '10', '5');
    expect(w.bitRows.map((b) => b.resistance)).toEqual([10, 20, 40, 80]);
    expect(w.vout).toBeCloseTo(-6.875, 12);
    expect(w.spread).toBe(8);
    const w2 = run('weighted', '1011', '10', '10', '10');
    expect(w2.vout).toBeCloseTo(-13.75, 12);
  });

  it('the ladder currents match nodal analysis of a real R-2R network', () => {
    for (let n = 2; n <= 12; n++) {
      const brute = ladderCurrents(n, 5, 3.3);
      const r = solveDac({ type: 'r2r', bits: '1'.repeat(n), vref: 5, r: 3.3, rf: 3.3 });
      brute.forEach((x, k) => expect(r.bitRows[k]!.current).toBeCloseTo(x, 12));
    }
  });

  it('every code: the output is the sum of the bit contributions and rises one step at a time', () => {
    for (const type of ['r2r', 'weighted'] as const)
      for (let n = 2; n <= 8; n++)
        for (let d = 0; d < 2 ** n; d++) {
          const bits = d.toString(2).padStart(n, '0');
          const r = solveDac({ type, bits, vref: 5, r: 10, rf: 20 });
          expect(r.vout).toBeCloseTo(r.bitRows.reduce((s, b) => s + b.vout, 0), 10);
          expect(Math.abs(r.vout)).toBeCloseTo(d * r.step, 10);
          expect(r.vout).toBeCloseTo(dacOutput(type, n, d, 5, 10, 20), 12);
        }
  });

  it('a negative reference gives a positive output; spaces in the bits are ignored', () => {
    const r = run('r2r', '10 00', '-8', '1', '1');
    expect(r.code).toBe(8);
    expect(r.vout).toBeCloseTo(4, 12);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseDac('r2r', '10a1', '10', '10', '10').error).toBe('Enter the digital input as 1s and 0s, such as 1011.');
    expect(parseDac('r2r', '', '10', '10', '10').error).toBe('Enter the digital input as 1s and 0s, such as 1011.');
    expect(parseDac('r2r', '1', '10', '10', '10').error).toBe('Use 2 to 12 bits.');
    expect(parseDac('r2r', '1010101010101', '10', '10', '10').error).toBe('Use 2 to 12 bits.');
    expect(parseDac('r2r', '1011', '0', '10', '10').error).toBe('The reference voltage must be between −100 V and 100 V, and not 0.');
    expect(parseDac('r2r', '1011', '101', '10', '10').error).toBe('The reference voltage must be between −100 V and 100 V, and not 0.');
    expect(parseDac('r2r', '1011', '10', '0', '10').error).toBe('R must be above 0 and at most 1,000,000 kΩ.');
    expect(parseDac('r2r', '1011', '10', '10', 'x').error).toBe('Rf must be above 0 and at most 1,000,000 kΩ.');
  });
});
