import { describe, expect, it } from 'vitest';
import { fmtHopfield, hopfieldEnergy, hopfieldWeights, parseHopfield, solveHopfield } from '../src/hopfield';

const solve = (patterns: string[], probe: string) => solveHopfield({ patterns, probe });

describe('Hopfield network', () => {
  it('Hebb weights for 1010: w = x xᵀ with a zero diagonal', () => {
    expect(hopfieldWeights(['1010'])).toEqual([
      [0, -1, 1, -1],
      [-1, 0, -1, 1],
      [1, -1, 0, -1],
      [-1, 1, -1, 0],
    ]);
    expect(hopfieldEnergy(hopfieldWeights(['1010']), '1010')).toBe(-6);
    expect(hopfieldEnergy(hopfieldWeights(['1010']), '0010')).toBe(0);
  });

  it('recalls a stored pattern from a one-bit error', () => {
    const r = solve(['11110000', '10101010'], '11100000');
    expect(r.final).toBe('11110000');
    expect(r.flips.map((x) => x.neuron)).toEqual([4]);
    expect(r.sweeps).toBe(2);
    expect(r.answer).toBe(
      'Starting from 11100000 (1 bit from pattern 1), 1 neuron flipped in 2 sweeps and the network settled on stored pattern 1 (11110000). Energy fell from −12 to −24. All 2 stored patterns are stable here, although 2 is beyond the rough capacity for random patterns, 0.138n ≈ 1.104.',
    );
  });

  it('a spurious state, the complement and an overloaded network', () => {
    const s = solve(['101001010', '011100111', '010101001'], '111101101');
    expect(s.outcome.kind).toBe('spurious');
    expect(s.answer).toContain('settled on 010100101, a spurious state that is not a stored pattern or its complement. Energy fell from 4 to −36.');
    const c = solve(['11110000', '10101010'], '01010101');
    expect(c.outcome).toEqual({ kind: 'complement', index: 2 });
    expect(c.answer).toContain('0 neurons flipped in 1 sweep');
    expect(c.answer).toContain('The starting state was already stable, so the energy stayed at −24.');
    const o = solve(['00010001', '11000101', '11000111', '01000101'], '11000000');
    expect(o.stable).toEqual([true, true, false, false]);
    expect(o.answer).toContain('4 patterns in 8 neurons is beyond the rough capacity of 0.138n ≈ 1.104: patterns 3, 4 are not even stable.');
    expect(solve(['1010'], '0010').answer).toContain('The stored pattern is stable.');
  });

  it('random networks: symmetric weights, energy never rises, and the end is a fixed point and a local minimum', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const rb = (n: number) => Array.from({ length: n }, () => (rnd() < 0.5 ? '1' : '0')).join('');
    for (let k = 0; k < 300; k++) {
      const n = 3 + Math.floor(rnd() * 14);
      const pats = Array.from({ length: 1 + Math.floor(rnd() * 6) }, () => rb(n));
      const r = solve(pats, rb(n));
      for (let i = 0; i < n; i++) {
        expect(r.weights[i]![i]).toBe(0);
        for (let j = 0; j < n; j++) expect(r.weights[i]![j]).toBe(r.weights[j]![i]);
      }
      let e = r.startEnergy;
      for (const v of r.visits) {
        expect(v.energy).toBeLessThanOrEqual(e);
        e = v.energy;
      }
      // No single flip lowers the energy of the final state (brute force).
      for (let i = 0; i < n; i++) {
        const t = r.final.slice(0, i) + (r.final[i] === '1' ? '0' : '1') + r.final.slice(i + 1);
        expect(hopfieldEnergy(r.weights, t)).toBeGreaterThanOrEqual(r.finalEnergy);
      }
      expect(r.visits.slice(-n).every((v) => v.from === v.to)).toBe(true);
    }
  });

  it('one stored pattern is recalled from every probe less than half the bits away', () => {
    const p = '1100101101';
    for (let mask = 0; mask < 1 << 10; mask++) {
      const probe = [...p].map((ch, i) => ((mask >> i) & 1 ? (ch === '1' ? '0' : '1') : ch)).join('');
      const d = [...p].filter((ch, i) => ch !== probe[i]).length;
      const r = solve([p], probe);
      if (d < 5) expect(r.final).toBe(p);
      if (d > 5) expect(r.outcome.kind).toBe('complement');
    }
  });

  it('parses and rejects bad input with friendly messages', () => {
    expect(parseHopfield('1111 0000\n1010 1010', '1110 0000').values).toEqual({ patterns: ['11110000', '10101010'], probe: '11100000' });
    expect(parseHopfield(' ', '101').error).toBe('Type at least one pattern to store, as 0s and 1s, such as 10101010.');
    expect(parseHopfield(Array(7).fill('101').join(','), '101').error).toBe('Store at most 6 patterns.');
    expect(parseHopfield('10a1', '1011').error).toBe('"10a1" is not a pattern. Use only 0s and 1s.');
    expect(parseHopfield('10', '10').error).toBe('Each pattern has 3 to 16 bits (one per neuron).');
    expect(parseHopfield('1'.repeat(17), '1').error).toBe('Each pattern has 3 to 16 bits (one per neuron).');
    expect(parseHopfield('1010;101', '1010').error).toBe('Every pattern must have the same number of bits: "101" has 3, the first has 4.');
    expect(parseHopfield('1010', '10x0').error).toBe('The starting state is a string of 0s and 1s.');
    expect(parseHopfield('1010', '').error).toBe('The starting state is a string of 0s and 1s.');
    expect(parseHopfield('1010', '101').error).toBe('The starting state needs 4 bits, one per neuron; it has 3.');
  });

  it('formats with a proper minus sign', () => {
    expect(fmtHopfield(-24)).toBe('−24');
    expect(fmtHopfield(1.10400001)).toBe('1.104');
  });
});
