import { describe, expect, it } from 'vitest';
import { cableHeight, parseCable, solveCable, type CableInput } from '../src/cable';

const solve = (kind: CableInput['kind'], span: number, dipA: number, dipB: number, w: number) => solveCable({ kind, span, dipA, dipB, w });

describe('hanging cable', () => {
  it('textbook bridge: span 100 m, dip 10 m, 10 kN/m', () => {
    const r = solve('parabola', 100, 10, 10, 10);
    expect(r.h).toBeCloseTo(1250, 9);
    expect(r.va).toBeCloseTo(500, 9);
    expect(r.ta).toBeCloseTo(1346.29, 2);
    // The usual series L + 8d²/3L − 32d⁴/5L³.
    expect(r.length).toBeCloseTo(100 + 800 / 300 - (32 * 1e4) / (5 * 1e6), 1);
  });

  it('supports at different heights: dips 4 m and 9 m', () => {
    const r = solve('parabola', 100, 4, 9, 20);
    expect(r.a).toBeCloseTo(40, 9);
    expect(r.b).toBeCloseTo(60, 9);
    expect(r.h).toBeCloseTo(4000, 6);
    expect(r.answer).toBe('The cable pulls hardest at the right support, with 4176 kN. The horizontal part is 4000 kN everywhere.');
  });

  it('a dip of 0 puts the lowest point at that support', () => {
    for (const kind of ['parabola', 'catenary'] as const) {
      const r = solve(kind, 50, 0, 5, 2);
      expect(r.a).toBeCloseTo(0, 9);
      expect(r.va).toBeCloseTo(0, 9);
      expect(r.ta).toBeCloseTo(r.h, 9);
    }
  });

  it('300 random cables: balance of a chain of small pieces, both supports reached, length added up', () => {
    let s = 3;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 300; k++) {
      const kind = k % 2 ? 'parabola' : 'catenary';
      const span = 10 + 500 * rand();
      const r = solve(kind, span, span * (0.01 + 0.6 * rand()), span * (0.01 + 0.6 * rand()), 0.1 + 20 * rand());
      const { w, dipA, dipB } = r.input;
      expect(cableHeight(r, r.a) / dipA).toBeCloseTo(1, 6);
      expect(cableHeight(r, r.b) / dipB).toBeCloseTo(1, 6);
      let total = 0;
      // March from the lowest point: slope = V/H, and V grows with the load passed (midpoint rule).
      for (const [reach, dip, v] of [[r.a, dipA, r.va], [r.b, dipB, r.vb]] as const) {
        const n = 4000;
        const dx = reach / n;
        let [y, V, len] = [0, 0, 0];
        const load = (slope: number) => (kind === 'parabola' ? w : w * Math.hypot(1, slope));
        for (let i = 0; i < n; i++) {
          const m = V + (load(V / r.h) * dx) / 2;
          y += (m / r.h) * dx;
          len += Math.hypot(1, m / r.h) * dx;
          V += load(m / r.h) * dx;
        }
        expect(y / dip).toBeCloseTo(1, 4);
        expect(V / v).toBeCloseTo(1, 4);
        total += len;
      }
      expect(total / r.length).toBeCloseTo(1, 4);
      if (kind === 'catenary') expect(r.ta).toBeCloseTo(r.h + w * dipA, 5);
    }
  });

  it('a shallow catenary is nearly a parabola', () => {
    expect(solve('catenary', 100, 1, 1, 5).h / solve('parabola', 100, 1, 1, 5).h).toBeCloseTo(1, 3);
  });

  it('mistakes', () => {
    const e = (span: string, dipA: string, dipB: string, w: string) => parseCable({ kind: 'parabola', span, dipA, dipB, w }).error;
    expect(e('0', '1', '1', '1')).toBe('The span must be 1 to 5000 m.');
    expect(e('100', '-1', '1', '1')).toBe('Each dip must be a number, 0 or more, measured down from the support.');
    expect(e('100', '0', '0', '1')).toBe('A loaded cable cannot be straight and level. Give at least one dip above 0.');
    expect(e('100', '0.1', '0.2', '1')).toBe('The larger dip must be between 1/200 of the span and the whole span.');
    expect(e('100', '10', '10', '')).toBe('The load must be above 0 and at most 1000 kN/m.');
  });
});
