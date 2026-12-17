import { describe, expect, it } from 'vitest';
import { parseMetacentre, solveMetacentre, type MetaFields, type MetaKind } from '../src/metacentre';

const F = (o: Partial<MetaFields>): MetaFields => ({ a: '', b: '', c: '', sb: '', sl: '1', kg: '', angle: '5', ...o });
const run = (kind: MetaKind, o: Partial<MetaFields>) => {
  const p = parseMetacentre(kind, F(o));
  if (!p.values) throw new Error(p.error);
  return solveMetacentre(p.values);
};

/** GZ of a wall-sided block tilted by a small angle, from a numerical sum over the immersed section. */
function gzByStrips(B: number, d: number, kg: number, theta: number): number {
  const n = 20000;
  const t = Math.tan(theta);
  let area = 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i++) {
    const x = -B / 2 + ((i + 0.5) * B) / n;
    const h = d + x * t; // depth of the strip below the tilted waterline
    const dA = (h * B) / n;
    area += dA;
    mx += x * dA;
    my += (h / 2) * dA;
  }
  const xb = mx / area;
  const yb = my / area;
  // Horizontal distance from G to the new centre of buoyancy, measured along the tilted waterline.
  return xb * Math.cos(theta) + (yb - kg) * Math.sin(theta);
}

describe('Metacentric height', () => {
  it('textbook wooden block 2 m × 1 m × 0.8 m, S = 0.7, in water: GM = 0.0288 m, stable', () => {
    const r = run('block', { a: '1', b: '2', c: '0.8', sb: '0.7' });
    expect(r.draft).toBeCloseTo(0.56, 12);
    expect(r.bm).toBeCloseTo(1 / (12 * 0.56), 12);
    expect(r.gm).toBeCloseTo(0.02881, 5);
    expect(r.stability).toBe('stable');
    expect(r.answer).toBe('GM = 0.02881 m: stable (the metacentre is above the centre of gravity).');
    expect(r.lines[2]).toBe('Tilting about the long side (the smaller I): I = L B³/12 = 2 × 1³ ÷ 12 = 0.1667 m⁴');
    // Width and length swapped give the same answer: the smaller I is always used.
    expect(run('block', { a: '2', b: '1', c: '0.8', sb: '0.7' }).gm).toBeCloseTo(r.gm, 12);
  });

  it('textbook cylinder 4 m across and 4 m high, S = 0.6: GM = −0.3833 m, unstable', () => {
    const r = run('cylinder', { a: '4', c: '4', sb: '0.6' });
    expect(r.draft).toBeCloseTo(2.4, 12);
    expect(r.bm).toBeCloseTo(16 / (16 * 2.4), 12);
    expect(r.gm).toBeCloseTo(-0.38333, 5);
    expect(r.stability).toBe('unstable');
    expect(r.answer).toBe('GM = −0.3833 m: unstable (the metacentre is below the centre of gravity, so it capsizes).');
    expect(r.moment).toBeLessThan(0);
    expect(r.lines[6]).toContain('(it overturns)');
  });

  it('textbook inclining test: 343.35 kN moved 6 m tilts a 19 620 kN ship 6°, GM = 0.999 m', () => {
    const r = run('test', { a: '19620', b: '343.35', c: '6', angle: '6' });
    expect(r.gm).toBeCloseTo(0.999, 3);
    expect(r.answer).toBe('GM = 0.999 m from the tilting test: stable (the metacentre is above the centre of gravity).');
    expect(r.gm * 19620 * Math.tan((6 * Math.PI) / 180)).toBeCloseTo(343.35 * 6, 9);
  });

  it('a given KG (sea water pontoon, 1025 kg/m³, G 0.6 m up) and a draft that matches', () => {
    // Pontoon 5 m × 3 m × 1.2 m floating 0.8 m deep in sea water: S_body = 0.8/1.2 × 1.025.
    const r = run('block', { a: '3', b: '5', c: '1.2', sb: String((0.8 / 1.2) * 1.025), sl: '1.025', kg: '0.6' });
    expect(r.draft).toBeCloseTo(0.8, 12);
    expect(r.gm).toBeCloseTo(0.7375, 9);
    expect(r.lines[4]).toBe('KB = d/2 = 0.4 m; KG = 0.6 m (given)');
  });

  it('matches the righting arm summed strip by strip for small tilts, on random blocks', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const B = 0.5 + rnd() * 5;
      const L = B + rnd() * 10;
      const H = 0.3 + rnd() * 4;
      const sb = 0.2 + rnd() * 0.7;
      const r = run('block', { a: String(B), b: String(L), c: String(H), sb: String(sb) });
      const theta = 1e-4;
      expect(gzByStrips(B, r.draft, r.kgValue, theta) / Math.sin(theta)).toBeCloseTo(r.gm, 5);
      expect(r.weight).toBeCloseTo(sb * 9.81 * B * L * H, 6);
      // Cylinder BM is D²/(16 d).
      const cy = run('cylinder', { a: String(B), c: String(H), sb: String(sb) });
      expect(cy.bm).toBeCloseTo((B * B) / (16 * cy.draft), 10);
    }
  });

  it('neutral equilibrium and zero heel', () => {
    // Block: GM = d/2 + B²/(12d) − H/2 = 0 with H = 1, S = 0.5, d = 0.5 → B² = 12 × 0.5 × 0.25 = 1.5.
    const r = run('block', { a: String(Math.sqrt(1.5)), b: '5', c: '1', sb: '0.5', angle: '0' });
    expect(r.stability).toBe('neutral');
    expect(r.answer).toBe('GM = 0 m: neutral equilibrium (the metacentre is at the centre of gravity).');
    expect(Math.abs(r.moment)).toBe(0);
  });

  it('clear mistakes', () => {
    const e = (kind: MetaKind, o: Partial<MetaFields>) => parseMetacentre(kind, F(o)).error;
    const ok = { a: '1', b: '2', c: '0.8', sb: '0.7' };
    expect(e('block', { ...ok, a: '' })).toBe('Enter the width (m) as a number.');
    expect(e('cylinder', { ...ok, a: '0' })).toBe('Keep the diameter (m) between 0.001 and 1000.');
    expect(e('block', { ...ok, b: 'x' })).toBe('Enter the length (m) as a number.');
    expect(e('block', { ...ok, c: '-1' })).toBe('Keep the height (m) between 0.001 and 1000.');
    expect(e('block', { ...ok, sb: '' })).toBe('Enter the specific gravity of the body as a number.');
    expect(e('block', { ...ok, sl: '0' })).toBe('Keep the specific gravity of the liquid between 0.01 and 30.');
    expect(e('block', { ...ok, sb: '1' })).toBe('A body as dense as the liquid or denser does not float: make it lighter than the liquid.');
    expect(e('block', { ...ok, kg: '0.9' })).toBe('Keep KG, the height of G above the base (m) between 0 and 0.8.');
    expect(e('block', { ...ok, angle: '40' })).toBe('Keep the heel angle (degrees) between 0 and 30.');
    const t = { a: '19620', b: '343.35', c: '6', angle: '6' };
    expect(e('test', { ...t, a: 'W' })).toBe('Enter the total weight W (kN) as a number.');
    expect(e('test', { ...t, b: '' })).toBe('Enter the moved weight w (kN) as a number.');
    expect(e('test', { ...t, b: '20000' })).toBe('The moved weight must be less than the total weight.');
    expect(e('test', { ...t, c: '0' })).toBe('Keep the distance moved x (m) between 0.001 and 1000.');
    expect(e('test', { ...t, angle: '0' })).toBe('Keep the tilt (degrees) between 0.1 and 30.');
  });
});
