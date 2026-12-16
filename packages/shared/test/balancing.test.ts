import { describe, expect, it } from 'vitest';
import { parseBalancing, solveBalancing } from '../src/balancing';

const one = (m: string, r: string, rpm = '') => {
  const p = parseBalancing('one', m, r, '', rpm);
  if (!p.values) throw new Error(p.error);
  return solveBalancing(p.values);
};
const two = (m: string, r: string, planes: string, rpm = '') => {
  const p = parseBalancing('two', m, r, planes, rpm);
  if (!p.values) throw new Error(p.error);
  return solveBalancing(p.values);
};

describe('Balancing of rotating masses', () => {
  it('textbook single plane: 200, 300, 240, 260 kg at 45°, 75°, 135° apart needs about 116 kg at 201°', () => {
    const r = one('200 200 0\n300 150 45\n240 250 120\n260 300 255', '200', '300');
    expect(r.balance[0]!.mass).toBeCloseTo(116.1, 1);
    expect(r.balance[0]!.angle).toBeCloseTo(201.3, 1);
    expect(r.answer).toBe('Balancing mass: 116.1 kg at 200 mm and 201.3° (m·r = 23220 kg·mm).');
    // |Σ m·r| = 23.22 kg·m at 300 rpm: 23.22 × (10π)² ≈ 22 920 N.
    expect(r.force).toBeCloseTo(23.22 * (10 * Math.PI) ** 2, -2);
  });

  it('two planes: balancing masses leave no resultant force and no couple', () => {
    const r = two('10 100 0 200\n8 120 90 400', '100 100', '0 600', '600');
    const all = [...r.input.masses.map((m) => ({ ...m })), { m: r.balance[0]!.mass, r: 100, angle: r.balance[0]!.angle, l: 0 }, { m: r.balance[1]!.mass, r: 100, angle: r.balance[1]!.angle, l: 600 }];
    for (const ref of [0, 137]) {
      const fx = all.reduce((s, q) => s + q.m * q.r * Math.cos((q.angle * Math.PI) / 180), 0);
      const my = all.reduce((s, q) => s + q.m * q.r * Math.sin((q.angle * Math.PI) / 180) * (q.l - ref), 0);
      expect(Math.abs(fx)).toBeLessThan(1e-6);
      expect(Math.abs(my)).toBeLessThan(1e-6);
    }
    // (10 × 100 × 200, 8 × 120 × 400) = (200 000, 384 000) kg·mm².
    expect(r.lines[1]).toBe('Moments about plane A (l = 0 mm): Σ m·r·(l − l_A) = 433000 kg·mm² at 62.49°.');
  });

  it('random cases balance exactly, and already balanced shafts need nothing', () => {
    let seed = 4;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const masses = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => ({ m: 1 + rnd() * 20, r: 50 + rnd() * 200, angle: rnd() * 360, l: rnd() * 800 - 100 }));
      const planes = [rnd() * 200 - 100, 300 + rnd() * 500];
      const radii = [50 + rnd() * 100, 50 + rnd() * 100];
      const r = solveBalancing({ mode: 'two', masses, radii, planes, rpm: 0 });
      const all = [...masses, { m: r.balance[0]!.mass, r: radii[0]!, angle: r.balance[0]!.angle, l: planes[0]! }, { m: r.balance[1]!.mass, r: radii[1]!, angle: r.balance[1]!.angle, l: planes[1]! }];
      const v = (f: (q: (typeof all)[number]) => number) => all.reduce((s, q) => s + f(q), 0);
      const c = (q: (typeof all)[number]) => q.m * q.r * Math.cos((q.angle * Math.PI) / 180);
      const s = (q: (typeof all)[number]) => q.m * q.r * Math.sin((q.angle * Math.PI) / 180);
      expect(Math.abs(v(c)) + Math.abs(v(s))).toBeLessThan(1e-6);
      expect(Math.abs(v((q) => c(q) * q.l)) + Math.abs(v((q) => s(q) * q.l))).toBeLessThan(1e-4);
      const single = solveBalancing({ mode: 'one', masses, radii: [radii[0]!], planes: [], rpm: 0 });
      expect(single.balance[0]!.mr).toBeCloseTo(Math.hypot(v(c) - c(all.at(-2)!) - c(all.at(-1)!), v(s) - s(all.at(-2)!) - s(all.at(-1)!)), 6);
    }
    expect(one('5 100 0\n5 100 180', '100').answer).toBe('Already balanced: no balancing mass is needed.');
  });

  it('clear mistakes', () => {
    expect(parseBalancing('one', '', '100', '', '').error).toBe('Type one mass per line as m r θ, such as 12 100 30.');
    expect(parseBalancing('two', '1 2 3', '100 100', '0 500', '').error).toBe('Mass 1: write 4 numbers, m r θ l, such as 12 100 30 250.');
    expect(parseBalancing('one', '0 100 30', '100', '', '').error).toBe('Mass 1: the mass and the radius must be positive.');
    expect(parseBalancing('one', '1 100 30', '100 200', '', '').error).toBe('Give one positive radius for the balancing mass.');
    expect(parseBalancing('two', '1 100 30 50', '100', '0 500', '').error).toBe('Give two positive radii, for the balancing masses in planes A and B.');
    expect(parseBalancing('two', '1 100 30 50', '100 100', '200', '').error).toBe('Give the positions of planes A and B along the shaft, such as 0 600.');
    expect(parseBalancing('two', '1 100 30 50', '100 100', '200 200', '').error).toBe('Planes A and B must be at different positions.');
    expect(parseBalancing('one', '1 100 30', '100', '', '-5').error).toBe('The speed must be a number of rpm, 0 or more (or leave it empty).');
    expect(parseBalancing('one', Array.from({ length: 9 }, () => '1 1 1').join('\n'), '1', '', '').error).toBe('Use at most 8 masses.');
  });
});
