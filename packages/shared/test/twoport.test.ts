import { describe, expect, it } from 'vitest';
import { parseTwoPort, solveTwoPort, twoPortFmt, TWOPORT_KINDS, type TwoPortKind } from '../src/twoport';

const run = (kind: TwoPortKind, p: string, rl = '100') => {
  const x = parseTwoPort(kind, p, rl);
  if (!x.values) throw new Error(x.error);
  return solveTwoPort(x.values);
};
const get = (r: ReturnType<typeof run>, k: TwoPortKind) => r.sets.find((s) => s.kind === k)!.p;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const close = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, 6));

describe('Two-port parameters', () => {
  it('T network 10, 30, 20 Ω: textbook conversions from Z', () => {
    const r = run('z', '30 20 20 50');
    close(get(r, 'y')!, [50 / 1100, -20 / 1100, -20 / 1100, 30 / 1100]);
    close(get(r, 'h')!, [22, 0.4, -0.4, 0.02]);
    close(get(r, 'g')!, [1 / 30, -2 / 3, 2 / 3, 1100 / 30]);
    close(get(r, 'abcd')!, [1.5, 55, 0.05, 2.5]);
    expect(r.reciprocal).toBe(true);
    expect(r.symmetric).toBe(false);
    expect(r.tee).toEqual({ za: 10, zb: 30, zc: 20 });
    expect(r.zin).toBeCloseTo(30 - 400 / 150, 9);
    expect(r.answer).toBe('Reciprocal, not symmetric; with RL = 100 Ω the input resistance is 27.33 Ω and V2/V1 = 0.4878.');
  });

  it('matches series-parallel reduction of a T network with a load', () => {
    const r = rng(3);
    for (let n = 0; n < 50; n++) {
      const [a, b, c, rl] = [1 + 99 * r(), 1 + 99 * r(), 1 + 99 * r(), 1 + 999 * r()];
      const s = run('z', `${a + c} ${c} ${c} ${b + c}`, String(rl));
      const par = (c * (b + rl)) / (c + b + rl);
      expect(s.zin!).toBeCloseTo(a + par, 6);
      // Voltage divider: V2 = Vmid·RL/(b + RL), Vmid = V1·par/(a + par).
      expect(s.av!).toBeCloseTo((par / (a + par)) * (rl / (b + rl)), 9);
      const abcd = get(s, 'abcd')!;
      expect(abcd[0] * abcd[3] - abcd[1] * abcd[2]).toBeCloseTo(1, 9);
      expect(s.zin!).toBeCloseTo((abcd[0] * rl + abcd[1]) / (abcd[2] * rl + abcd[3]), 6);
    }
  });

  it('round-trips every set through every other on random networks', () => {
    const r = rng(11);
    for (let n = 0; n < 40; n++) {
      const z = [1 + 50 * r(), 30 * r() - 15, 30 * r() - 15, 1 + 50 * r()];
      const base = run('z', z.join(' '));
      for (const k of TWOPORT_KINDS) {
        const p = get(base, k);
        if (!p) continue;
        const back = run(k, p.join(' '));
        close(get(back, 'z')!, z);
        expect(back.zin!).toBeCloseTo(base.zin!, 6);
      }
      // Y is the inverse of Z.
      const y = get(base, 'y')!;
      expect(z[0]! * y[0] + z[1]! * y[2]).toBeCloseTo(1, 9);
      expect(z[0]! * y[1] + z[1]! * y[3]).toBeCloseTo(0, 9);
    }
  });

  it('series resistor: no Z parameters, ABCD = [1 R; 0 1]', () => {
    const r = run('abcd', '1 10 0 1', '40');
    expect(get(r, 'z')).toBeNull();
    expect(r.sets[0]!.text).toContain('Z parameters do not exist');
    close(get(r, 'y')!, [0.1, -0.1, -0.1, 0.1]);
    expect(r.reciprocal && r.symmetric).toBe(true);
    expect(r.zin).toBeCloseTo(50, 9);
    expect(r.av).toBeCloseTo(0.8, 9);
  });

  it('shunt resistor: no Y parameters', () => {
    const r = run('z', '5 5 5 5', '5');
    expect(get(r, 'y')).toBeNull();
    close(get(r, 'abcd')!, [1, 0, 0.2, 1]);
    expect(r.zin).toBeCloseTo(2.5, 9);
    expect(r.av).toBeCloseTo(1, 9);
  });

  it('transistor h parameters: common-emitter gains', () => {
    const r = run('h', '1100 0.00025 50 0.000024', '10000');
    const dh = 1100 * 0.000024 - 0.00025 * 50;
    expect(r.reciprocal).toBe(false);
    expect(r.av!).toBeCloseTo((-50 * 10000) / (1100 + dh * 10000), 6);
    expect(r.zin!).toBeCloseTo(1100 - (0.00025 * 50 * 10000) / (1 + 0.000024 * 10000), 6);
    expect(r.ai!).toBeCloseTo(-50 / (1 + 0.000024 * 10000), 9);
    expect(r.tee).toBeNull();
  });

  it('formats tiny and huge values', () => {
    expect(twoPortFmt(0.00025)).toBe('2.5 × 10⁻⁴');
    expect(twoPortFmt(-2000000)).toBe('−2 × 10⁶');
    expect(twoPortFmt(27.3333)).toBe('27.33');
    expect(twoPortFmt(0)).toBe('0');
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseTwoPort('z', '1 2 3', '10').error).toBe('Type the four parameters in the order 11 12 21 22, such as 30 20 20 50.');
    expect(parseTwoPort('abcd', '1 2', '10').error).toBe('Type the four parameters in the order A B C D, such as 1.6 62 0.02 1.4.');
    expect(parseTwoPort('z', '1 2 x 4', '10').error).toBe('All four parameters must be numbers.');
    expect(parseTwoPort('y', '1 2 3 2000000', '10').error).toBe('Keep each parameter between −1,000,000 and 1,000,000.');
    expect(parseTwoPort('abcd', '0 0 0 0', '10').error).toBe('A, B, C and D cannot all be 0: that is not a network.');
    expect(parseTwoPort('z', '1 2 3 4', ' ').error).toBe('Type the load resistance RL on port 2, in ohms.');
    expect(parseTwoPort('z', '1 2 3 4', '-5').error).toBe('The load resistance RL must be a number more than 0.');
    expect(parseTwoPort('z', '1 2 3 4', '2e6').error).toBe('Keep RL at or below 1,000,000 Ω.');
  });
});
