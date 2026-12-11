import { describe, expect, it } from 'vitest';
import { parseVenturi, solveVenturi } from '../src/venturi';

const run = (...a: Parameters<typeof parseVenturi>) => {
  const p = parseVenturi(...a);
  if (!p.values) throw new Error(p.error);
  return solveVenturi(p.values);
};

describe('Venturi and orifice meters', () => {
  it('textbook venturi 20 cm × 10 cm, water, 20 cm of mercury, Cd 0.98 gives 55.9 L/s', () => {
    const r = run('venturi', '200', '100', '0.98', '20', '13.6', '1');
    expect(r.h).toBeCloseTo(2.52, 12);
    expect(r.q * 1000).toBeCloseTo(55.9, 1);
    expect(r.answer).toBe('Discharge 0.0559 m³/s (55.9 L/s) from a head difference of 2.52 m.');
    expect(r.lines[1]).toBe('h = x (S_m/S − 1) = 0.2 × (13.6/1 − 1) = 2.52 m of the flowing liquid');
  });

  it('oil in the pipe and an inverted (lighter-liquid) manometer', () => {
    const oil = run('venturi', '300', '150', '0.98', '20', '13.6', '0.9');
    expect(oil.h).toBeCloseTo(0.2 * (13.6 / 0.9 - 1), 12);
    expect(oil.mass).toBeCloseTo(900 * oil.q, 9);
    const inv = run('venturi', '100', '50', '0.97', '25', '0.8', '1');
    expect(inv.h).toBeCloseTo(0.05, 12);
    expect(inv.lines[1]).toContain('inverted U-tube');
  });

  it('matches Bernoulli with continuity solved another way, on random meters', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const D = 50 + Math.floor(rnd() * 400);
      const d = Math.max(10, Math.floor(D * (0.3 + rnd() * 0.6)));
      const cd = 0.6 + rnd() * 0.39;
      const x = 1 + rnd() * 80;
      const r = run(t % 2 ? 'orifice' : 'venturi', String(D), String(d), String(cd), String(x), '13.6', '1');
      // p1/ρg + V1²/2g = p2/ρg + V2²/2g with A1V1 = A2V2 gives V2 = √(2gh ÷ (1 − β⁴)).
      const beta = d / D;
      const v2 = Math.sqrt((2 * 9.81 * r.h) / (1 - beta ** 4));
      expect(r.qTh).toBeCloseTo(((Math.PI / 4) * (d / 1000) ** 2 * v2), 10);
      expect(r.v1 * r.a1).toBeCloseTo(r.v2 * r.a2, 12);
      expect(r.dp * 1000).toBeCloseTo(1000 * 9.81 * r.h, 6);
      // Four times the reading gives twice the flow.
      const r4 = run('venturi', String(D), String(d), String(cd), String(x * 4), '13.6', '1');
      if (t % 2 === 0) expect(r4.q).toBeCloseTo(2 * r.q, 10);
    }
  });

  it('a zero reading means no flow', () => {
    const r = run('orifice', '150', '75', '0.62', '0', '13.6', '1');
    expect(r.q).toBe(0);
  });

  it('clear mistakes', () => {
    expect(parseVenturi('venturi', '', '100', '0.98', '20', '13.6', '1').error).toBe('Enter the pipe diameter (mm) as a number.');
    expect(parseVenturi('venturi', '200', '0', '0.98', '20', '13.6', '1').error).toBe('Keep the throat diameter (mm) between 1 and 3000.');
    expect(parseVenturi('orifice', '200', '200', '0.6', '20', '13.6', '1').error).toBe('The orifice must be smaller than the pipe.');
    expect(parseVenturi('venturi', '200', '100', '1.2', '20', '13.6', '1').error).toBe('Keep the coefficient of discharge between 0.3 and 1.');
    expect(parseVenturi('venturi', '200', '100', '0.98', '-1', '13.6', '1').error).toBe('Keep the manometer reading (cm) between 0 and 1000.');
    expect(parseVenturi('venturi', '200', '100', '0.98', '20', 'x', '1').error).toBe('Enter the specific gravity of the manometer liquid as a number.');
    expect(parseVenturi('venturi', '200', '100', '0.98', '20', '13.6', '0').error).toBe('Keep the specific gravity of the flowing liquid between 0.01 and 30.');
    expect(parseVenturi('venturi', '200', '100', '0.98', '20', '1', '1').error).toBe('The manometer liquid must differ from the flowing liquid, or the reading means nothing.');
  });
});
