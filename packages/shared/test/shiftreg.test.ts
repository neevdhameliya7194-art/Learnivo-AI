import { describe, expect, it } from 'vitest';
import { parseShift, solveShift, type ShiftKind } from '../src/shiftreg';

const run = (...a: Parameters<typeof parseShift>) => {
  const p = parseShift(...a);
  if (!p.values) throw new Error(p.error);
  return solveShift(p.values);
};

/** Independent model: integer register, bit i (1-based from the left) is (x >> (n − i)) & 1. */
function brutePeriod(kind: ShiftKind, seed: string, taps: number[]): number {
  const n = seed.length;
  const bit = (x: number, i: number) => (x >> (n - i)) & 1;
  const next = (x: number) => {
    const fb = kind === 'ring' ? bit(x, n) : kind === 'johnson' ? 1 - bit(x, n) : taps.reduce((a, t) => a ^ bit(x, t), 0);
    return (x >> 1) | (fb << (n - 1));
  };
  const start = parseInt(seed, 2);
  let x = next(start);
  let k = 1;
  while (x !== start) {
    x = next(x);
    k++;
    if (k > 1 << n) return -1;
  }
  return k;
}

describe('Shift-register counters', () => {
  it('textbook 4-bit LFSR x^4 + x^3 + 1 is maximal length', () => {
    const r = run('lfsr', '1000', '3, 4');
    expect(r.period).toBe(15);
    expect(r.ones).toBe(8);
    expect(new Set(r.rows.map((x) => x.state)).size).toBe(15);
    expect(r.answer).toBe('LFSR: period 15, the most possible; output 000100110101111.');
    expect(r.lines[1]).toBe('Feedback polynomial x^4 + x^3 + 1 (a tap at bit t gives the term x^t)');
    expect(r.rows.slice(0, 4).map((x) => x.state)).toEqual(['1000', '0100', '0010', '1001']);
  });

  it('known primitive tap sets give 2^n − 1 and x^4 + x^2 + 1 does not', () => {
    const cases: [string, string, number][] = [
      ['100', '2 3', 7],
      ['10000', '3 5', 31],
      ['100000', '5 6', 63],
      ['10000000', '4 5 6 8', 255],
      ['1000000000', '7 10', 1023],
    ];
    for (const [seed, taps, p] of cases) expect(run('lfsr', seed, taps).period).toBe(p);
    const r = run('lfsr', '1000', '2 4');
    expect(r.period).toBe(6);
    expect(r.lines[3]).toBe('Period 6 is less than 2^4 − 1 = 15, so this is not a maximal-length sequence');
    expect(run('lfsr', '101', '1 3').lines[1]).toBe('Feedback polynomial x^3 + x + 1 (a tap at bit t gives the term x^t)');
  });

  it('ring and Johnson counters', () => {
    expect(run('ring', '1000', '').answer).toBe('Ring counter: period 4, the most possible; output 0001.');
    expect(run('ring', '1010', '').period).toBe(2);
    expect(run('ring', '1010', '').lines.at(-1)).toBe('This seed does not hold exactly one 1, so it is not the normal ring sequence');
    const j = run('johnson', '0000', '');
    expect(j.rows.map((x) => x.state)).toEqual(['0000', '1000', '1100', '1110', '1111', '0111', '0011', '0001']);
    expect(j.answer).toBe('Johnson counter: period 8, the most possible; output 00001111.');
    expect(run('johnson', '0011', '').lines).toHaveLength(3);
    expect(run('johnson', '0100', '').lines.at(-1)).toContain('runs in an unused cycle');
  });

  it('all-zero LFSR seed locks up', () => {
    const r = run('lfsr', '0000', '3 4');
    expect(r.period).toBe(1);
    expect(r.answer).toBe('All-zero seed: the LFSR locks up at 0…0.');
  });

  it('periods match an integer model and the cycle visits distinct states, on random registers', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const kinds: ShiftKind[] = ['ring', 'johnson', 'lfsr'];
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 9);
      const kind = kinds[t % 3]!;
      let s = Array.from({ length: n }, () => (rnd() < 0.5 ? '1' : '0')).join('');
      if (kind === 'lfsr' && /^0+$/.test(s)) s = `1${s.slice(1)}`;
      const taps = [n, ...Array.from({ length: n - 1 }, (_, i) => i + 1).filter(() => rnd() < 0.3)];
      const r = run(kind, s, taps.join(' '));
      expect(r.lead).toBe(0); // every one of these maps is one-to-one, so the seed is on its cycle
      expect(r.period).toBe(brutePeriod(kind, s, taps));
      expect(r.period).toBeLessThanOrEqual(r.best);
      expect(new Set(r.rows.map((x) => x.state)).size).toBe(r.rows.length);
      expect(r.outputs).toHaveLength(r.period);
    }
  });

  it('clear mistakes', () => {
    expect(parseShift('ring', ' ', '').error).toBe('Type the starting state as bits Q1 to Qn, such as 1000.');
    expect(parseShift('ring', '1020', '').error).toBe('The starting state may use only 0 and 1.');
    expect(parseShift('ring', '1', '').error).toBe('Use a register of 2 to 12 bits.');
    expect(parseShift('lfsr', '1000', '').error).toBe('List the tapped bits for the feedback XOR, such as 3, 4.');
    expect(parseShift('lfsr', '1000', '3 5').error).toBe('Taps are bit numbers from 1 to 4 ("5" is not).');
    expect(parseShift('lfsr', '1000', '4 4').error).toBe('Tap 4 is listed twice.');
    expect(parseShift('lfsr', '1000', '2 3').error).toBe('Tap 4, the output bit, must be in the list (otherwise the last bit is just a delay).');
  });
});
