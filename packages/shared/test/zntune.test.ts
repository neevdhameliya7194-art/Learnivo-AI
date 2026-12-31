import { describe, expect, it } from 'vitest';
import { parseZn, solveZn, znAnswer, znSimulate, znUltimate } from '../src/zntune';

const run = (...a: Parameters<typeof parseZn>) => {
  const p = parseZn(...a);
  if (!p.values) throw new Error(p.error);
  return solveZn(p.values);
};

describe('Ziegler–Nichols tuning', () => {
  it('step test table', () => {
    const r = run('step', ['2', '1', '5']);
    expect(r.settings.map(znAnswer)).toEqual(['P controller: Kp = 2.5.', 'PI controller: Kp = 2.25, Ti = 3.333 s.', 'PID controller: Kp = 3, Ti = 2 s, Td = 0.5 s.']);
    expect(r.settings[2]!.ki).toBeCloseTo(1.5, 12);
    expect(r.settings[2]!.kd).toBeCloseTo(1.5, 12);
  });

  it('oscillation table', () => {
    const r = run('swing', ['8', '3.6', '']);
    expect(r.settings.map(znAnswer)).toEqual(['P controller: Kp = 4.', 'PI controller: Kp = 3.6, Ti = 3 s.', 'PID controller: Kp = 4.8, Ti = 1.8 s, Td = 0.45 s.']);
    expect(r.responses).toEqual([]);
  });

  it('without a delay felt yet, the output is exactly zero; then the first rise is the plant’s own curve', () => {
    // P control: until t = 2L the plant feels the constant Kp, so y = K·Kp(1 − e^(−(t − L)/T)).
    const r = znSimulate(2, 1, 5, { kp: 2.5, ti: null, td: null }, 1000);
    for (const p of r.points) {
      if (p.t <= 1) expect(p.y).toBe(0);
      else if (p.t <= 2) expect(p.y).toBeCloseTo(5 * (1 - Math.exp(-(p.t - 1) / 5)), 2);
    }
  });

  it('at the ultimate gain the loop swings evenly, below it dies out, above it grows', () => {
    const { ku, tu } = znUltimate(2, 1, 5);
    expect(Math.atan((2 * Math.PI * 5) / tu) + (2 * Math.PI) / tu).toBeCloseTo(Math.PI, 9);
    const late = (gain: number) => {
      const r = znSimulate(2, 1, 5, { kp: gain, ti: null, td: null }, 1000);
      const size = (from: number, to: number) => {
        const ys = r.points.filter((p) => p.t >= from && p.t < to).map((p) => p.y);
        return Math.max(...ys) - Math.min(...ys);
      };
      return size(18, 24) / size(8, 14);
    };
    expect(late(ku)).toBeCloseTo(1, 1);
    expect(late(ku * 0.8)).toBeLessThan(0.7);
    expect(late(ku * 1.2)).toBeGreaterThan(1.3);
  });

  it('settled values: P leaves an offset, PI and PID do not, for every allowed ratio', () => {
    for (const ratio of [1, 2, 5, 10, 20]) {
      const r = run('step', ['1', '1', String(ratio)]);
        expect(r.responses[0]!.points.at(-1)!.t).toBeCloseTo(Math.max(25, 3 * ratio), 9);
      const last = r.responses.map((x) => x.points.at(-1)!.y);
      expect(r.responses[0]!.final).toBeCloseTo(ratio / (1 + ratio), 12);
      for (const [i, y] of last.entries()) expect(Math.abs(y - r.responses[i]!.final)).toBeLessThan(0.05);
    }
  });

  it('a finer time step gives the same overshoot', () => {
    const s = { kp: 3, ti: 2, td: 0.5 };
    expect(Math.abs(znSimulate(2, 1, 5, s).overshoot - znSimulate(2, 1, 5, s, 2000).overshoot)).toBeLessThan(1);
  });

  it('clear mistakes', () => {
    expect(parseZn('step', ['0', '1', '5']).error).toBe('The plant gain K is a number from 0.01 to 1000.');
    expect(parseZn('step', ['1', 'x', '5']).error).toBe('The dead time L is a number from 0.01 to 1000 s.');
    expect(parseZn('step', ['1', '1', '']).error).toBe('The time constant T is a number from 0.01 to 1000 s.');
    expect(parseZn('step', ['1', '10', '5']).error).toBe('T should be 1 to 20 times L. Outside that range these rules work badly.');
    expect(parseZn('swing', ['', '1', '']).error).toBe('The gain Ku is a number from 0.01 to 1000.');
    expect(parseZn('swing', ['1', '0', '']).error).toBe('The period Tu is a number from 0.01 to 1000 s.');
  });
});
