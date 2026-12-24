import { describe, expect, it } from 'vitest';
import { parseShearSec, shearSecShow, shearSecStrips, solveShearSec, type ShearSecInput, type ShearSecKind } from '../src/shearsec';

const run = (kind: ShearSecKind, v: string, d: string, y: string, b = '', tf = '', tw = '') => {
  const p = parseShearSec(kind, { v, d, y, b, tf, tw });
  if (!p.values) throw new Error(p.error);
  return solveShearSec(p.values);
};
const width = (p: ShearSecInput, y: number) => (p.kind === 'circle' ? 2 * Math.sqrt(Math.max(0, (p.d / 2) ** 2 - (y - p.d / 2) ** 2)) : shearSecStrips(p).find((k) => y >= k.top && y <= k.bottom)!.width);

describe('Shear stress across a beam section', () => {
  it('rectangle: 1.5 times the mean, falling as a parabola', () => {
    const r = run('rect', '60', '300', '75', '200');
    expect(r.max.tau).toBeCloseTo(1.5, 12);
    expect(r.max.y).toBe(150);
    expect(r.at.tau).toBeCloseTo(1.5 * (1 - (75 / 150) ** 2), 12);
    expect(r.answer).toBe('Largest shear stress 1.5 N/mm², at 150 mm from the top: 1.5 times the mean of 1.');
  });

  it('circle: 4/3 of the mean, and 4V(R² − y²)/(3πR⁴) at any level', () => {
    const r = run('circle', '50', '200', '50');
    expect(r.max.tau / r.mean).toBeCloseTo(4 / 3, 12);
    expect(r.at.tau).toBeCloseTo((4 * 50000 * (100 ** 2 - 50 ** 2)) / (3 * Math.PI * 100 ** 4), 12);
  });

  it('I-section: textbook formulas for I, the web stress and the jump at the flange', () => {
    const r = run('i', '200', '400', '16', '180', '16', '10');
    const I = (180 * 400 ** 3 - 170 * 368 ** 3) / 12;
    expect(r.inertia / I).toBeCloseTo(1, 12);
    const tau = (200000 / (8 * I)) * ((180 / 10) * (400 ** 2 - 368 ** 2) + 368 ** 2);
    expect(r.max.tau).toBeCloseTo(tau, 9);
    expect(r.junctions[0]!.web / r.junctions[0]!.flange).toBeCloseTo(18, 9);
    expect(r.at.tau).toBeCloseTo(r.junctions[0]!.web, 12);
    expect(r.webShare).toBeGreaterThan(0.9);
  });

  it('on random sections the stresses add up to V, the maximum is found, and brute-force sums agree', () => {
    let seed = 3;
    const rnd = (a: number, b: number) => a + ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (b - a);
    const kinds: ShearSecKind[] = ['rect', 'circle', 'i', 't'];
    for (let k = 0; k < 80; k++) {
      const d = rnd(100, 500);
      const b = rnd(80, 300);
      const p: ShearSecInput = { kind: kinds[k % 4]!, v: rnd(5, 300), d, b, tf: rnd(5, d / 3), tw: rnd(4, b / 2), y: rnd(1, d - 1) };
      const r = solveShearSec(p);
      const N = 20000;
      const h = d / N;
      let area = 0;
      let first = 0;
      let second = 0;
      let q = 0;
      let force = 0;
      let top = 0;
      const mid = Array.from({ length: N }, (_, i) => (i + 0.5) * h);
      for (const y of mid) {
        area += width(p, y) * h;
        first += width(p, y) * h * y;
      }
      const na = first / area;
      for (const y of mid) second += width(p, y) * h * (y - na) ** 2;
      let qAt = 0;
      for (const y of mid) {
        const w = width(p, y);
        q += w * h * (na - y);
        if (y <= p.y) qAt = q;
        const tau = (p.v * 1000 * q) / (second * w);
        force += tau * w * h;
        top = Math.max(top, tau);
      }
      expect(r.na / na).toBeCloseTo(1, 2);
      expect(r.inertia / second).toBeCloseTo(1, 2);
      expect(force / (p.v * 1000)).toBeCloseTo(1, 2);
      expect(r.max.tau / top).toBeCloseTo(1, 2);
      expect(Math.abs(r.at.q - qAt) / r.max.q).toBeLessThan(0.01);
    }
  });

  it('is zero at the free surfaces and shows large numbers as powers of ten', () => {
    expect(run('t', '50', '200', '0', '150', '30', '25').at.tau).toBe(0);
    expect(run('t', '50', '200', '200', '150', '30', '25').steps[4]).toBe('At your level, 200 mm: this is a free surface, so τ = 0.');
    expect(shearSecShow(450000000)).toBe('4.5 × 10⁸');
    expect(shearSecShow(666666.7)).toBe('666700');
  });

  it('clear mistakes', () => {
    const t = { v: '50', d: '200', b: '150', tf: '30', tw: '25', y: '30' };
    expect(parseShearSec('t', { ...t, v: '0' }).error).toBe('The shear force must be a number from 0.01 to 10000 kN.');
    expect(parseShearSec('circle', { ...t, d: 'x' }).error).toBe('The diameter must be from 1 to 5000 mm.');
    expect(parseShearSec('rect', { ...t, d: '0' }).error).toBe('The depth must be from 1 to 5000 mm.');
    expect(parseShearSec('rect', { ...t, b: '' }).error).toBe('The width must be from 1 to 5000 mm.');
    expect(parseShearSec('i', { ...t, tw: '' }).error).toBe('Flange and web thickness must be from 1 to 5000 mm.');
    expect(parseShearSec('i', { ...t, tw: '150' }).error).toBe('The web must be thinner than the flange is wide.');
    expect(parseShearSec('i', { ...t, tf: '100' }).error).toBe('The flanges leave no room for a web: make the section deeper or the flange thinner.');
    expect(parseShearSec('t', { ...t, y: '201' }).error).toBe('The level must be from 0 (top) to 200 mm (bottom).');
  });
});
