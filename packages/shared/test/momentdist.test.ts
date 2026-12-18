import { describe, expect, it } from 'vitest';
import { mdMomentAt, parseMomentDist, slopeDeflection, solveMomentDist, type BeamEnd, type MdSpan } from '../src/momentdist';

const run = (...a: Parameters<typeof parseMomentDist>) => {
  const p = parseMomentDist(...a);
  if (!p.values) throw new Error(p.error);
  return solveMomentDist(p.values);
};

describe('Moment distribution', () => {
  it('fixed–fixed span with a UDL: wL²/12 at the ends, wL²/24 at midspan', () => {
    const r = run('fixed', 'fixed', '6 1 10 0');
    expect(r.final[0]).toBeCloseTo(-30, 9);
    expect(r.final[1]).toBeCloseTo(30, 9);
    expect(r.maxSag.m).toBeCloseTo(15, 9);
    expect(r.maxSag.x).toBeCloseTo(3, 9);
    expect(r.shears[0]![0]).toBeCloseTo(30, 9);
  });

  it('propped cantilever: wL²/8 at the fixed end, 9wL²/128 at 5L/8 from it, reactions 5wL/8 and 3wL/8', () => {
    const r = run('fixed', 'pinned', '8 1 12 0');
    expect(r.support[0]).toBeCloseTo((-12 * 64) / 8, 6);
    expect(r.support[1]).toBe(0);
    expect(r.maxSag.m).toBeCloseTo((9 * 12 * 64) / 128, 6);
    expect(r.maxSag.x).toBeCloseTo(5, 6);
    expect(r.reactions[0]).toBeCloseTo((5 * 12 * 8) / 8, 6);
    expect(r.reactions[1]).toBeCloseTo((3 * 12 * 8) / 8, 6);
  });

  it('two equal pinned spans with a UDL: −wL²/8 over the middle support, reactions 3wL/8, 10wL/8, 3wL/8', () => {
    const r = run('pinned', 'pinned', '5 1 8 0; 5 1 8 0');
    expect(r.support[1]).toBeCloseTo(-25, 6);
    expect(r.reactions.map((v) => Number(v.toFixed(6)))).toEqual([15, 50, 15]);
    expect(r.df).toEqual([1, 0.5, 0.5, 1]);
    expect(r.answer).toBe('Bending moment at the supports: A 0, B −25, C 0 kN·m (hogging is −). The largest sagging moment is 14.06 kN·m, 1.875 m from A.');
  });

  it('the first cycle of a textbook beam: FEMs, distribution factors, balance and carry-over', () => {
    // A fixed, B and C pinned; AB 6 m, I, 20 kN/m; BC 4 m, 2I, 40 kN at midspan.
    const r = run('fixed', 'pinned', '6 1 20 0; 4 2 0 40');
    expect(r.fem).toEqual([-60, 60, -20, 20]);
    expect(r.df.map((v) => Number(v.toFixed(6)))).toEqual([0, 0.25, 0.75, 1]);
    const c1 = r.cycles[0]!;
    expect(c1.bal.map((v) => Number(v.toFixed(6)))).toEqual([0, -10, -30, -20]);
    expect(c1.co.map((v) => Number(v.toFixed(6)))).toEqual([-5, 0, -10, -15]);
    expect(r.converged).toBe(true);
    const sd = slopeDeflection(r.input);
    r.final.forEach((m, e) => expect(m).toBeCloseTo(sd[e]!, 6));
  });

  it('random beams match slope–deflection, joints balance, and statics hold', () => {
    let seed = 23;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const ends: BeamEnd[] = ['fixed', 'pinned'];
    for (let t = 0; t < 200; t++) {
      const n = 1 + Math.floor(rnd() * 4);
      const spans: MdSpan[] = Array.from({ length: n }, () => ({ l: 2 + Math.floor(rnd() * 8), i: 1 + Math.floor(rnd() * 3), w: Math.floor(rnd() * 30), p: rnd() < 0.5 ? 0 : Math.floor(rnd() * 60) }));
      if (spans.every((s) => s.w === 0 && s.p === 0)) spans[0]!.w = 10;
      const input = { left: ends[Math.floor(rnd() * 2)]!, right: ends[Math.floor(rnd() * 2)]!, spans };
      const r = solveMomentDist(input);
      expect(r.converged).toBe(true);
      const sd = slopeDeflection(input);
      const scale = Math.max(...r.fem.map(Math.abs));
      r.final.forEach((m, e) => expect(Math.abs(m - sd[e]!)).toBeLessThan(1e-6 * scale));
      for (let j = 1; j < n; j++) expect(Math.abs(r.final[2 * j - 1]! + r.final[2 * j]!)).toBeLessThan(1e-6 * scale);
      const load = spans.reduce((s, x) => s + x.w * x.l + x.p, 0);
      expect(r.reactions.reduce((s, x) => s + x, 0)).toBeCloseTo(load, 6);
      // The moment curve is continuous over each support.
      for (let j = 1; j < n; j++) {
        const a = mdMomentAt(spans[j - 1]!, r.final[2 * j - 2]!, r.final[2 * j - 1]!, spans[j - 1]!.l);
        const b = mdMomentAt(spans[j]!, r.final[2 * j]!, r.final[2 * j + 1]!, 0);
        expect(Math.abs(a - b)).toBeLessThan(1e-6 * scale);
      }
      // The reported maximum is not beaten on a fine grid.
      spans.forEach((s, k) => {
        for (let q = 0; q <= 400; q++) expect(mdMomentAt(s, r.final[2 * k]!, r.final[2 * k + 1]!, (s.l * q) / 400)).toBeLessThanOrEqual(r.maxSag.m + 1e-9 * scale);
      });
    }
  });

  it('clear mistakes', () => {
    expect(parseMomentDist('fixed', 'fixed', ' ').error).toBe('Type one span per line or separated by ;, as L I w P, such as 6 1 10 0.');
    expect(parseMomentDist('fixed', 'fixed', '1 1 1 1;1 1 1 1;1 1 1 1;1 1 1 1;1 1 1 1').error).toBe('Use at most 4 spans.');
    expect(parseMomentDist('fixed', 'fixed', '6 1 10').error).toBe('Span 1 needs four numbers: length L, relative I, UDL w and midspan load P.');
    expect(parseMomentDist('fixed', 'fixed', '6 1 10 0; 0 1 1 1').error).toBe('Span 2: the length is above 0 and up to 50 m.');
    expect(parseMomentDist('fixed', 'fixed', '6 0 10 0').error).toBe('Span 1: the relative I is above 0 and up to 100.');
    expect(parseMomentDist('fixed', 'fixed', '6 1 −10 0').error).toBe('Span 1: loads are from 0 to 1000 (kN/m and kN), acting downwards.');
    expect(parseMomentDist('fixed', 'fixed', '6 1 0 0').error).toBe('Put a load on at least one span.');
  });
});
