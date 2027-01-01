import { describe, expect, it } from 'vitest';
import { PARITY_LIMITS, parityBitFor, parityXor, parseParity, solveParity, type ParityKind } from '../src/parity';

const run = (data: string, kind: ParityKind, received = '') => {
  const p = parseParity(data, kind, received);
  if (!p.values) throw new Error(p.error);
  return solveParity(p.values);
};

describe('Parity generator and checker', () => {
  it('textbook: 1011001 has four ones, so even parity adds 0 and odd parity adds 1', () => {
    const even = run('1011001', 'even');
    expect(even.ones).toBe(4);
    expect(even.parityBit).toBe(0);
    expect(even.sent.join('')).toBe('10110010');
    expect(even.verdict).toBe('clean');
    expect(even.errorFlag).toBe(0);
    expect(even.answer).toBe('The data 1011001 has 4 ones, so the even parity bit is 0 and the word sent is 10110010. The word received, 10110010, is the same and the checker gives E = 0: no error is flagged.');
    const odd = run('1011001', 'odd');
    expect(odd.parityBit).toBe(1);
    expect(odd.sent.join('')).toBe('10110011');
    expect(odd.errorFlag).toBe(0);
    expect(odd.steps[1]).toBe('Odd parity: P = NOT 0 = 1');
  });

  it('three-bit truth table: P = x ⊕ y ⊕ z for even parity', () => {
    const table: Record<string, number> = { '000': 0, '001': 1, '010': 1, '011': 0, '100': 1, '101': 0, '110': 0, '111': 1 };
    for (const [bits, p] of Object.entries(table)) {
      expect(run(bits, 'even').parityBit).toBe(p);
      expect(run(bits, 'odd').parityBit).toBe(1 - p);
    }
  });

  it('one flipped bit is detected, two are missed, three are detected', () => {
    const one = run('1011001', 'even', '10100010');
    expect(one.flipped).toEqual([4]);
    expect(one.errorFlag).toBe(1);
    expect(one.verdict).toBe('detected');
    expect(one.answer).toBe('The data 1011001 has 4 ones, so the even parity bit is 0 and the word sent is 10110010. The word received, 10100010, differs in 1 bit; it has 3 ones and the checker gives E = 1: the error is detected.');
    const two = run('1011001', 'even', '10100011');
    expect(two.flipped).toEqual([4, 8]);
    expect(two.errorFlag).toBe(0);
    expect(two.verdict).toBe('missed');
    expect(two.answer).toContain('differs in 2 bits; it has 4 ones and the checker gives E = 0: the error is missed.');
    expect(run('1011001', 'even', '01010010').flipped).toEqual([1, 2, 3]);
    expect(run('1011001', 'even', '01010010').verdict).toBe('detected');
  });

  it('the XOR tree pairs neighbours and its last value is the XOR of the data', () => {
    const r = run('1101011', 'even');
    expect(r.levels).toEqual([[1, 1, 0, 1, 0, 1, 1], [0, 1, 1, 1], [1, 0], [1]]);
    expect(r.generatorGates).toBe(6);
    expect(r.checkerGates).toBe(7);
    expect(r.steps[3]).toBe('Generator: 6 two-input XOR gates; checker: 7 XOR gates');
    expect(run('10', 'odd').steps[3]).toBe('Generator: 1 two-input XOR gate and an inverter; checker: 2 XOR gates and an inverter');
  });

  it('every data word of 2 to 8 bits: the sent word has the right parity and the tree agrees with a plain count', () => {
    for (let n = PARITY_LIMITS.minBits; n <= PARITY_LIMITS.maxBits; n++) {
      for (let v = 0; v < 1 << n; v++) {
        const bits = v.toString(2).padStart(n, '0');
        for (const kind of ['even', 'odd'] as const) {
          const r = run(bits, kind);
          const count = [...bits].filter((b) => b === '1').length;
          expect(r.sent.filter((b) => b === 1).length % 2).toBe(kind === 'even' ? 0 : 1);
          expect(r.levels[r.levels.length - 1]).toEqual([count % 2]);
          expect(r.xor).toBe(count % 2);
          expect(r.errorFlag).toBe(0);
        }
      }
    }
  });

  it('random errors: flagged exactly when an odd number of bits flip', () => {
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 500; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const data = Array.from({ length: n }, () => (rnd() < 0.5 ? 0 : 1));
      const kind: ParityKind = rnd() < 0.5 ? 'even' : 'odd';
      const sent = [...data, parityBitFor(data, kind)];
      const received = sent.map((b) => (rnd() < 0.25 ? 1 - b : b));
      const flips = received.filter((b, i) => b !== sent[i]).length;
      const r = solveParity({ data, kind, received });
      expect(r.flipped.length).toBe(flips);
      expect(r.errorFlag).toBe(flips % 2);
      expect(r.verdict).toBe(flips === 0 ? 'clean' : flips % 2 === 1 ? 'detected' : 'missed');
    }
  });

  it('helpers', () => {
    expect(parityXor([1, 1, 1])).toBe(1);
    expect(parityXor([])).toBe(0);
    expect(parityBitFor([1, 1], 'odd')).toBe(1);
  });

  it('accepts spaces and commas, and an empty received word means no errors', () => {
    expect(parseParity('1011 001', 'even', '').values!.received.join('')).toBe('10110010');
    expect(parseParity('1,0,1', 'odd', ' 1 0 1 1 ').values!.received).toEqual([1, 0, 1, 1]);
  });

  it('explains every mistake', () => {
    expect(parseParity('', 'even', '').error).toBe('Type the data bits using only 0 and 1, such as 1011001.');
    expect(parseParity('10a1', 'even', '').error).toBe('Type the data bits using only 0 and 1, such as 1011001.');
    expect(parseParity('1', 'even', '').error).toBe('Use 2 to 8 data bits; you typed 1.');
    expect(parseParity('101100101', 'even', '').error).toBe('Use 2 to 8 data bits; you typed 9.');
    expect(parseParity('1011', 'even', '10x10').error).toBe('Type the received word using only 0 and 1, or leave it empty for no errors.');
    expect(parseParity('1011', 'even', '1011').error).toBe('The received word must have 5 bits (the 4 data bits and then the parity bit); you typed 4.');
  });
});
