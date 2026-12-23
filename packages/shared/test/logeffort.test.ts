import { describe, expect, it } from 'vitest';
import { effortDelays, effortGate, parseEffort, solveEffort } from '../src/logeffort';

const base = { path: 'nand2 nand2 nand2', first: '1', load: '1' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseEffort({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveEffort(p.values);
};
const error = (f: Partial<typeof base>) => parseEffort({ ...base, ...f }).error;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('Logical effort', () => {
  it('the gates', () => {
    expect(effortGate('inv')).toEqual({ g: 1, p: 1 });
    expect(effortGate('nand2')!.g).toBeCloseTo(4 / 3, 12);
    expect(effortGate('nor2')!.g).toBeCloseTo(5 / 3, 12);
    expect(effortGate('nand4')).toEqual({ g: 2, p: 4 });
    expect(effortGate('nor3')!.g).toBeCloseTo(7 / 3, 12);
    expect(effortGate('nand5')).toBeNull();
  });

  it('by hand: three NAND2 gates with equal input and load, then a load 8 times larger', () => {
    const r = run();
    expect(r.F).toBeCloseTo(64 / 27, 12);
    expect(r.stage).toBeCloseTo(4 / 3, 12);
    expect(r.delay).toBeCloseTo(10, 12);
    const big = run({ load: '8' });
    expect(big.stage).toBeCloseTo(8 / 3, 12);
    expect(big.delay).toBeCloseTo(14, 12);
    expect(big.caps[0]).toBeCloseTo(1, 12);
    expect(big.caps[1]).toBeCloseTo(2, 12);
    expect(big.caps[2]).toBeCloseTo(4, 12);
    expect(big.answer).toBe('Least delay 14 τ, with an effort of 2.667 in every stage.');
  });

  it('the sizes start at the given input, share the effort, and no other sizes are faster', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const names = ['inv', 'nand2', 'nand3', 'nand4', 'nor2', 'nor3', 'nor4'];
    for (let k = 0; k < 100; k++) {
      const n = 1 + Math.floor(rnd() * 6);
      const path = Array.from({ length: n }, () => `${names[Math.floor(rnd() * 7)]}*${1 + Math.floor(rnd() * 4)}`).join(' ');
      const r = run({ path, first: String(1 + Math.floor(rnd() * 9)), load: String(1 + Math.floor(rnd() * 500)) });
      expect(r.caps[0]! / r.input.first).toBeCloseTo(1, 9);
      expect(sum(r.best)).toBeCloseTo(r.delay, 8);
      r.best.forEach((d, i) => expect(d - r.input.gates[i]!.p).toBeCloseTo(r.stage, 8));
      expect(r.plainDelay).toBeGreaterThanOrEqual(r.delay - 1e-9);
      for (let t = 0; t < 40; t++) {
        const other = r.caps.map((x, i) => (i ? x * Math.exp((rnd() - 0.5) * 2) : x));
        expect(sum(effortDelays(r.input, other))).toBeGreaterThanOrEqual(r.delay - 1e-9);
      }
    }
  });

  it('extra inverters: the same as solving the longer path', () => {
    for (const [path, load] of [['inv', '64'], ['nand2', '1000'], ['nor4*3 inv', '20'], ['inv inv inv inv', '4']] as const) {
      const r = run({ path, load });
      const all = Array.from({ length: 12 }, (_, k) => solveEffort({ ...r.input, gates: [...r.input.gates, ...Array.from({ length: k }, () => ({ name: 'inv', g: 1, p: 1, branch: 1 }))] }).delay);
      expect(r.extraDelay).toBeCloseTo(Math.min(...all), 9);
      expect(all[r.extra]).toBeCloseTo(r.extraDelay, 9);
    }
    // One inverter driving 64 times its own input: three stages of effort 4.
    const r = run({ path: 'inv', load: '64' });
    expect(r.extra).toBe(2);
    expect(r.extraDelay).toBeCloseTo(15, 10);
    expect(r.lines[7]).toBe('2 more inverters at the end would cut the delay to 15 τ.');
    expect(run({ path: 'inv', load: '10' }).lines[7]).toContain('1 more inverter at the end would cut the delay to 8.325 τ, but would invert the output.');
    expect(run().lines[7]).toBe('More inverters at the end would not make it faster.');
  });

  it('mistakes', () => {
    expect(error({ path: '' })).toBe('Write the gates from input to output, such as inv nand2 nor2.');
    expect(error({ path: 'xor2' })).toBe('"xor2" is not a gate here. Use inv, nand2 to nand4 or nor2 to nor4, with *3 for a branching of 3.');
    expect(error({ path: 'inv*30' })).toBe('A branching must be 1 to 20.');
    expect(error({ path: 'inv '.repeat(9) })).toBe('Use at most 8 gates.');
    expect(error({ first: '0' })).toBe('The input capacitance must be above 0 and at most 1000.');
    expect(error({ load: 'x' })).toBe('The load must be above 0 and at most 100000.');
  });
});
