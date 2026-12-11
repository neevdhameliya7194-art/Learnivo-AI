import { describe, expect, it } from 'vitest';
import { FF_INPUTS, FF_KINDS, ffExcitation, ffNext, parseFfconv, solveFfconv, type FfKind } from '../src/ffconv';

const run = (s: string, t: string) => {
  const p = parseFfconv(s, t);
  if (!p.values) throw new Error(p.error);
  return solveFfconv(p.values);
};

describe('Flip-flop conversion', () => {
  it('textbook conversions', () => {
    expect(run('JK', 'D').answer).toBe("To build a D flip-flop from a JK flip-flop: J = D, K = D'.");
    expect(run('JK', 'T').answer).toBe('To build a T flip-flop from a JK flip-flop: J = T, K = T.');
    expect(run('SR', 'JK').answer).toBe("To build a JK flip-flop from an SR flip-flop: S = JQ', R = KQ.");
    expect(run('D', 'JK').answer).toBe("To build a JK flip-flop from a D flip-flop: D = JQ' + K'Q.");
    expect(run('D', 'T').answer).toBe("To build a T flip-flop from a D flip-flop: D = T'Q + TQ'.");
    expect(run('T', 'SR').answer).toBe("To build an SR flip-flop from a T flip-flop: T = RQ + SQ'.");
    expect(run('SR', 'D').answer).toBe("To build a D flip-flop from an SR flip-flop: S = D, R = D'.");
  });

  it('the conversion table for D from JK', () => {
    const r = run('JK', 'D');
    expect(r.vars).toEqual(['D', 'Q']);
    expect(r.rows.map((x) => [x.inputs[0], x.q, x.next, x.source.join('')])).toEqual([
      [0, 0, 0, '0X'],
      [0, 1, 0, 'X1'],
      [1, 0, 1, '1X'],
      [1, 1, 1, 'X0'],
    ]);
  });

  it('S = R = 1 rows of an SR target are don\'t-cares', () => {
    const r = run('D', 'SR');
    const bad = r.rows.filter((x) => x.next === null);
    expect(bad.map((x) => x.index)).toEqual([6, 7]);
    expect(bad.every((x) => x.source.join('') === 'X' && x.built === null)).toBe(true);
    expect(r.equations[0]!.dontCares).toEqual([6, 7]);
  });

  it('excitation tables invert the characteristic tables (brute force over every input)', () => {
    for (const k of FF_KINDS) {
      const width = FF_INPUTS[k].length;
      for (let q = 0; q < 2; q++) {
        for (let next = 0; next < 2; next++) {
          const ex = ffExcitation(k, q, next);
          // Every way of filling the X's must give the wanted next state.
          const xs = ex.map((v, i) => (v === 'X' ? i : -1)).filter((i) => i >= 0);
          for (let fill = 0; fill < 1 << xs.length; fill++) {
            const ins = ex.map((v, i) => (v === 'X' ? (fill >> xs.indexOf(i)) & 1 : Number(v)));
            expect(ffNext(k, ins, q)).toBe(next);
          }
          expect(ex).toHaveLength(width);
        }
      }
    }
  });

  it('all twelve conversions work when simulated', () => {
    for (const s of FF_KINDS) {
      for (const t of FF_KINDS) {
        if (s === t) continue;
        const r = solveFfconv({ source: s as FfKind, target: t as FfKind });
        expect(r.works).toBe(true);
        expect(r.rows).toHaveLength(1 << r.vars.length);
        for (const row of r.rows) if (row.next !== null) expect(row.built).toBe(row.next);
      }
    }
  });

  it('characteristic tables', () => {
    expect([0, 1].map((q) => ffNext('JK', [1, 1], q))).toEqual([1, 0]);
    expect(ffNext('SR', [1, 1], 0)).toBeNull();
    expect([0, 1].map((q) => ffNext('T', [1], q))).toEqual([1, 0]);
    expect([0, 1].map((q) => ffNext('D', [0], q))).toEqual([0, 0]);
  });

  it('clear mistakes', () => {
    expect(parseFfconv('XY', 'D').error).toBe('Choose the flip-flop you have: SR, JK, D or T.');
    expect(parseFfconv('JK', '').error).toBe('Choose the flip-flop to build: SR, JK, D or T.');
    expect(parseFfconv('JK', 'JK').error).toBe('Pick two different flip-flops: turning a flip-flop into itself needs no extra logic.');
    expect(parseFfconv(' s-r ', 'jk').values).toEqual({ source: 'SR', target: 'JK' });
  });
});
