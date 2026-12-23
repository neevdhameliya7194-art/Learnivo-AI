import { describe, expect, it } from 'vitest';
import { parseLstm, showLstm, solveLstm, type LstmGate } from '../src/lstm';

const run = (xs: string, w: Record<LstmGate, string>) => {
  const p = parseLstm(xs, w);
  if (!p.values) throw new Error(p.error);
  return solveLstm(p.values);
};
const ZERO = { f: '0 0 0', i: '0 0 0', g: '0 0 0', o: '0 0 0' };

describe('LSTM cell', () => {
  it('weights of zero: gates at one half, nothing stored', () => {
    const r = run('3 -2', ZERO);
    expect(r.steps[0]!.gates).toEqual({ f: 0.5, i: 0.5, g: 0, o: 0.5 });
    expect([r.steps[1]!.c, r.steps[1]!.h]).toEqual([0, 0]);
    expect(r.share).toEqual([0.5, 1]);
  });

  it('one step by hand', () => {
    // f irrelevant (c = 0); i = σ(1) = 0.7311, g = tanh(0.5) = 0.4621, o = σ(2) = 0.8808
    const r = run('1', { f: '1 1 1', i: '1 0 0', g: '0.5 0 0', o: '2 0 0' });
    expect(r.steps[0]!.c).toBeCloseTo(0.337836, 5);
    expect(r.steps[0]!.h).toBeCloseTo(0.8807971 * Math.tanh(0.337836), 5);
    expect(r.answer).toBe('After 1 input the cell holds c = 0.3378 and gives out h = 0.2867.');
  });

  it('an open forget gate remembers, a closed one drops everything', () => {
    const w = { i: '12 0 -6', g: '3 0 0', o: '0 0 6' };
    const keep = run('1 0 0 0 0 0', { ...w, f: '0 0 8' });
    expect(keep.steps.at(-1)!.c / keep.steps[0]!.c).toBeGreaterThan(0.99);
    const drop = run('1 0 0', { ...w, f: '0 0 -8' });
    expect(drop.steps[1]!.c).toBeLessThan(0.001);
  });

  it('agrees with a separate calculation, and the stored parts add up to c, on random cells', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const xs = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => Math.round(rnd() * 40 - 20) / 10);
      const m = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => Math.round(rnd() * 60 - 30) / 10));
      const r = run(xs.join(' '), { f: m[0]!.join(' '), i: m[1]!.join(' '), g: m[2]!.join(' '), o: m[3]!.join(' ') });
      let state = [0, 0];
      for (const [k, x] of xs.entries()) {
        const z = m.map((w) => [x, state[1]!, 1].reduce((a, v, j) => a + v * w[j]!, 0));
        const sg = (v: number) => Math.exp(v) / (Math.exp(v) + 1);
        const cc = sg(z[0]!) * state[0]! + sg(z[1]!) * Math.tanh(z[2]!);
        state = [cc, sg(z[3]!) * Math.tanh(cc)];
        expect(r.steps[k]!.c).toBeCloseTo(state[0]!, 10);
        expect(r.steps[k]!.h).toBeCloseTo(state[1]!, 10);
        expect(Math.abs(state[1]!)).toBeLessThan(1);
        expect(Math.abs(state[0]!)).toBeLessThanOrEqual(k + 1);
      }
      expect(r.steps.reduce((a, q, k) => a + q.gates.i * q.gates.g * r.share[k]!, 0)).toBeCloseTo(state[0]!, 10);
    }
  });

  it('clear mistakes and small numbers', () => {
    expect(parseLstm('', ZERO).error).toBe('Type at least one input, such as 1 0 0 0.');
    expect(parseLstm('1 '.repeat(13), ZERO).error).toBe('Use at most 12 inputs.');
    expect(parseLstm('1 x', ZERO).error).toBe('Every input must be a number from −10 to 10.');
    expect(parseLstm('1', { ...ZERO, i: '1 2' }).error).toBe('The input gate needs three numbers from −20 to 20: for x, for h and the bias.');
    expect([showLstm(0.0000123), showLstm(-0.25), showLstm(0)]).toEqual(['1.2e−5', '−0.25', '0']);
  });
});
