import { describe, expect, it } from 'vitest';
import { parseEye, solveEye, zeroForcing } from '../src/eyeisi';

const run = (h: string, taps: 0 | 3 | 5 | 7 = 0, bits = '10110') => {
  const p = parseEye({ h, bits, taps });
  if (!p.values) throw new Error(p.error);
  return solveEye(p.values);
};

/** Smallest value of (sample × wanted symbol) over every pattern of neighbours. */
function brute(h: number[], main: number) {
  let low = Infinity;
  for (let k = 0; k < 2 ** h.length; k++) {
    const a = h.map((_, i) => ((k >> i) & 1 ? 1 : -1));
    const y = h.reduce((s, v, i) => s + v * a[i]!, 0);
    low = Math.min(low, y * a[main]! * Math.sign(h[main]!));
  }
  return low;
}

describe('eye diagram and intersymbol interference', () => {
  it('peak distortion and the worst case by hand', () => {
    const r = run('0.2 1 -0.3');
    expect(r.before.distortion).toBeCloseTo(0.5, 12);
    expect(r.before.margin).toBeCloseTo(0.5, 12);
    expect(r.worst).toEqual([-1, 0, 1]);
    expect(r.answer).toBe('The eye is open (peak distortion 0.5). Without noise, every bit is read correctly.');
    // 1 0 1 1 0 = + − + + −: the first sample is 1·1 + 0.2·(−1).
    expect(r.before.samples[0]).toBeCloseTo(0.8, 12);
    expect(r.before.samples[1]).toBeCloseTo(-1 + 0.2 - 0.3, 12);
  });

  it('three-tap zero-forcing equaliser against the textbook equations', () => {
    const c = zeroForcing([0.1, 1, -0.2], 3)!;
    // c₋₁ + 0.1c₀ = 0, −0.2c₋₁ + c₀ + 0.1c₁ = 1, −0.2c₀ + c₁ = 0.
    expect(c[1]).toBeCloseTo(1 / 1.04, 12);
    expect(c[0]).toBeCloseTo(-0.1 / 1.04, 12);
    expect(c[2]).toBeCloseTo(0.2 / 1.04, 12);
  });

  it('agrees with every pattern of neighbours on random channels', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let open = 0;
    let better = 0;
    for (let k = 0; k < 200; k++) {
      const h = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => Math.round((rnd() * 2 - 1) * 60) / 100);
      h[Math.floor(rnd() * h.length)] = rnd() < 0.5 ? 1 : -1;
      const taps = ([3, 5, 7] as const)[Math.floor(rnd() * 3)]!;
      const bits = Array.from({ length: 12 }, () => (rnd() < 0.5 ? '0' : '1')).join('');
      const p = parseEye({ h: h.join(' '), bits, taps });
      if (!p.values) continue;
      const r = solveEye(p.values);
      for (const s of [r.before, r.after!]) {
        expect(s.margin).toBeCloseTo(brute(s.h, s.main), 9);
        // The drawn traces reach the worst case and never go below it.
        const near = Math.min(...s.traces.map((t) => t.y[1] * (t.plus ? 1 : -1) * Math.sign(s.h[s.main]!)));
        expect(near).toBeCloseTo(s.margin, 9);
        if (s.open) expect(s.errors).toBe(0);
      }
      const { h: g, main } = r.after!;
      for (let i = 0; i < g.length; i++) if (Math.abs(i - main) <= (taps - 1) / 2) expect(g[i]).toBeCloseTo(i === main ? 1 : 0, 8);
      // Lucky: from an open eye the zero-forcing taps give the smallest peak distortion.
      if (r.before.open) {
        open++;
        expect(r.after!.distortion).toBeLessThanOrEqual(r.before.distortion + 1e-9);
        if (r.after!.distortion < r.before.distortion - 1e-9) better++;
      }
    }
    expect(open).toBeGreaterThan(40);
    expect(better).toBeGreaterThan(30);
  });

  it('a shut eye gives wrong bits', () => {
    const r = run('1 0.7 0.5', 0, '1101001100');
    expect(r.before.open).toBe(false);
    expect(r.before.errors).toBeGreaterThan(0);
    expect(r.answer).toContain('shut');
  });

  it('a clean channel', () => {
    const r = run('1', 3);
    expect(r.c!.map((v) => v + 0)).toEqual([0, 1, 0]);
    expect(r.noise).toBe(1);
    expect(r.lines[1]).toBe('There are no other values, so no symbol disturbs another.');
  });

  it('clear mistakes', () => {
    const e = (h: string, bits = '101', taps: 0 | 3 | 5 | 7 = 0) => parseEye({ h, bits, taps }).error;
    expect(e('')).toBe('Type the channel values, such as 0.2 1 −0.3.');
    expect(e('1 x')).toBe('The channel must be numbers with spaces between them, such as 0.2 1 −0.3.');
    expect(e('1 .1 .1 .1 .1 .1 .1')).toBe('Use at most 6 channel values.');
    expect(e('1 20')).toBe('Keep every channel value between −10 and 10.');
    expect(e('0 0')).toBe('At least one channel value must be 0.01 or larger, or nothing arrives.');
    expect(e('1 -1')).toBe('Two channel values are equally large, so it is not clear which symbol to decide. Make one of them the largest.');
    expect(e('1', '102')).toBe('The bits must be 0 and 1 only, such as 1011001.');
    expect(e('1', '1')).toBe('Type from 2 to 16 bits.');
    // 1 − 2ab = 0 for a = b = √½ makes the three equations have no answer.
    expect(e(`${Math.SQRT1_2} 1 ${Math.SQRT1_2}`, '101', 3)).toBe('A 3-tap equaliser cannot be found for this channel. Try another number of taps.');
  });
});
