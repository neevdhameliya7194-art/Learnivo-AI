import { describe, expect, it } from 'vitest';
import { bodeAsymDb, bodeExactDb, bodePhase, parseBode, solveBode, type BodeInput } from '../src/bode';

const run = (...a: Parameters<typeof parseBode>) => {
  const p = parseBode(...a);
  if (!p.values) throw new Error(p.error);
  return solveBode(p.values);
};

/** G(jω) by complex arithmetic, as an independent check of the dB and phase sums. */
function complexG(g: BodeInput, w: number): { mag: number; arg: number } {
  let re = g.k;
  let im = 0;
  const mul = (a: number, b: number) => {
    const r2 = re * a - im * b;
    im = re * b + im * a;
    re = r2;
  };
  const div = (a: number, b: number) => {
    const d = a * a + b * b;
    mul(a / d, -b / d);
  };
  for (const z of g.zeros) mul(1, w / z);
  for (const p of g.poles) div(1, w / p);
  for (let i = 0; i < g.n; i++) div(0, w);
  return { mag: Math.hypot(re, im), arg: (Math.atan2(im, re) * 180) / Math.PI };
}

describe('Bode plot', () => {
  it('textbook K/(s(1 + s/2)(1 + s/10)) with K = 10', () => {
    const r = run('10', '1', '', '2, 10');
    expect(r.wpc).toBeCloseTo(Math.sqrt(20), 8);
    // |G| at the phase crossover is 10 ÷ 12, so GM = 20 log 1.2.
    expect(r.gm).toBeCloseTo(20 * Math.log10(1.2), 8);
    expect(r.wgcAsym).toBeCloseTo(Math.sqrt(20), 8);
    expect(r.answer).toBe('Gain crossover 4.078 rad/s, phase margin 3.943°, gain margin 1.584 dB: closed loop stable.');
    expect(r.lines[2]).toBe('Corner at ω = 2 rad/s (pole): the slope goes from −20 to −40 dB/decade; asymptote 13.98 dB, exact 10.8 dB');
    expect(r.endSlope).toBe(-60);
  });

  it('a raised gain makes the same loop unstable (Routh: K < 12)', () => {
    expect(run('11.9', '1', '', '2, 10').answer).toContain('stable.');
    expect(run('11.9', '1', '', '2, 10').answer).not.toContain('unstable');
    expect(run('12', '1', '', '2, 10').answer).toBe('Gain crossover 4.472 rad/s, phase margin 0°, gain margin 0 dB: closed loop on the edge of stability (marginally stable).');
    const r = run('12.1', '1', '', '2, 10');
    expect(r.gm!).toBeLessThan(0);
    expect(r.pm!).toBeLessThan(0);
    expect(r.answer).toContain('closed loop unstable.');
  });

  it('a zero lifts the phase so the gain margin is infinite', () => {
    const r = run('20', '2', '1', '20');
    expect(r.startSlope).toBe(-40);
    expect(r.wpc).toBeNull();
    expect(r.lines.at(-1)).toBe('The phase never reaches −180°, so the gain margin is infinite');
    expect(r.answer).toBe('Gain crossover 15.75 rad/s, phase margin 48.15°, gain margin infinite: closed loop stable.');
  });

  it('repeated poles are merged and a small gain never crosses 0 dB', () => {
    const r = run('5', '0', '', '1 1 1');
    expect(r.corners).toHaveLength(1);
    expect(r.lines[2]).toBe('Corner at ω = 1 rad/s (3 poles): the slope goes from 0 to −60 dB/decade; asymptote 13.98 dB, exact 4.949 dB');
    expect(r.wpc).toBeCloseTo(Math.sqrt(3), 8);
    expect(run('0.5', '0', '', '1, 5').answer).toBe('No gain crossover: |G| < 1 at every frequency, so the closed loop is stable.');
    expect(run('10', '0', '1', '').answer).toBe('No gain crossover: |G| > 1 at every frequency; gain margin infinite.');
  });

  it('matches complex arithmetic and the asymptote error stays within 3.01 dB per factor, on random loops', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const corner = () => Number((10 ** (-1 + rnd() * 3)).toPrecision(3));
    for (let t = 0; t < 200; t++) {
      const g: BodeInput = {
        k: Number((10 ** (-1 + rnd() * 3)).toPrecision(3)),
        n: Math.floor(rnd() * 3),
        zeros: Array.from({ length: Math.floor(rnd() * 2) }, corner),
        poles: Array.from({ length: 1 + Math.floor(rnd() * 3) }, corner),
      };
      const r = solveBode(g);
      for (const w of [0.03, 0.4, 1, 7, 60, 500]) {
        const c = complexG(g, w);
        expect(bodeExactDb(g, w)).toBeCloseTo(20 * Math.log10(c.mag), 8);
        const d = (((bodePhase(g, w) - c.arg) % 360) + 360) % 360;
        expect(Math.min(d, 360 - d)).toBeLessThan(1e-7);
        expect(Math.abs(bodeExactDb(g, w) - bodeAsymDb(g, w))).toBeLessThanOrEqual(3.0103 * (g.zeros.length + g.poles.length) + 1e-9);
      }
      if (r.wgc !== null) expect(complexG(g, r.wgc).mag).toBeCloseTo(1, 7);
      if (r.wpc !== null) expect(bodePhase(g, r.wpc)).toBeCloseTo(-180, 6);
      if (r.pm !== null) expect(r.pm).toBeCloseTo(180 + bodePhase(g, r.wgc!), 9);
      // Far beyond every corner the slope is the end slope.
      expect(bodeAsymDb(g, 1e5) - bodeAsymDb(g, 1e4)).toBeCloseTo(r.endSlope, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseBode('', '1', '', '2').error).toBe('Enter the gain K as a number.');
    expect(parseBode('0', '1', '', '2').error).toBe('Keep the gain K above 0 and at most 1000000.');
    expect(parseBode('1', '3', '', '2').error).toBe('Poles at the origin must be a whole number from 0 to 2.');
    expect(parseBode('1', '1.5', '', '2').error).toBe('Poles at the origin must be a whole number from 0 to 2.');
    expect(parseBode('1', '1', 'x', '2').error).toBe('"x" in the zero corners is not a number.');
    expect(parseBode('1', '1', '', '0').error).toBe('Keep each pole corner between 0.01 and 10000 rad/s.');
    expect(parseBode('1', '1', '1 2 3', '4 5 6 7').error).toBe('Use at most 6 corner frequencies in all.');
    expect(parseBode('1', '0', '', '').error).toBe('Add a pole at the origin or a corner frequency, so the plot has a shape.');
  });
});
