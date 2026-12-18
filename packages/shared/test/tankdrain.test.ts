import { describe, expect, it } from 'vitest';
import { parseTankDrain, solveTankDrain, tankDrainTimeTo } from '../src/tankdrain';

const run = (...a: Parameters<typeof parseTankDrain>) => {
  const p = parseTankDrain(...a);
  if (!p.values) throw new Error(p.error);
  return solveTankDrain(p.values);
};

describe('Draining a tank through an orifice', () => {
  it('textbook: 4 m cylinder, 5 m of water, 0.4 m orifice, Cd 0.6 empties in about 168.3 s', () => {
    const r = run('cylinder', '4', '40', '0.6', '5', '0');
    expect(r.time).toBeCloseTo(168.3, 1);
    expect(r.emptyTime).toBe(r.time);
    expect(r.answer).toBe('The level falls from 5 m to 0 m in 168.3 s (2.805 min) through the 40 cm orifice.');
    // Half the head goes in (1 − 1/√2) of the emptying time.
    expect(r.halfTime / r.emptyTime).toBeCloseTo(1 - Math.SQRT1_2, 12);
  });

  it('textbook: hemispherical tank 4 m across, full, 50 mm orifice, Cd 0.6 empties in about 3179 s', () => {
    const r = run('hemisphere', '2', '5', '0.6', '2', '0');
    expect(r.time).toBeCloseTo(3178.6, 0);
    // Full bowl: T = π (14/15) R^2.5 / (Cd a √2g).
    expect(r.time).toBeCloseTo((Math.PI * (14 / 15) * 2 ** 2.5) / r.k, 9);
    expect(r.volume).toBeCloseTo((2 / 3) * Math.PI * 8, 9);
  });

  it('matches a step-by-step simulation of A(h) dh/dt = −Cd a √(2gh) on random tanks', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 40; t++) {
      const shape = t % 2 === 0 ? 'cylinder' : 'hemisphere';
      const size = 0.5 + rnd() * 3;
      const d = 1 + rnd() * 4;
      const cd = 0.55 + rnd() * 0.4;
      const h1 = shape === 'cylinder' ? 0.2 + rnd() * 4 : (0.2 + rnd() * 0.8) * size;
      const h2 = h1 * rnd() * 0.8 + 0.05 * h1;
      const r = run(shape, String(size), String(d), String(cd), String(h1), String(h2));
      // Integrate dt = A(h) / (k √h) dh by the midpoint rule.
      const area = (h: number) => (shape === 'cylinder' ? (Math.PI / 4) * size * size : Math.PI * (2 * size * h - h * h));
      const N = 20000;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const h = h2 + ((i + 0.5) / N) * (h1 - h2);
        sum += (area(h) / (r.k * Math.sqrt(h))) * ((h1 - h2) / N);
      }
      expect(r.time / sum).toBeCloseTo(1, 6);
      expect(tankDrainTimeTo(r, h2)).toBeCloseTo(r.time, 9);
      expect(r.time).toBeLessThan(r.emptyTime);
      // Volume drained matches the integral of A(h).
      let vol = 0;
      for (let i = 0; i < N; i++) vol += area(h2 + ((i + 0.5) / N) * (h1 - h2)) * ((h1 - h2) / N);
      expect(r.volume / vol).toBeCloseTo(1, 6);
    }
  });

  it('a cylinder takes twice as long to drain as the same volume flowing out at the starting rate', () => {
    const r = run('cylinder', '2', '5', '0.62', '3', '0');
    expect(r.time / (r.volume / r.q1)).toBeCloseTo(2, 12);
    expect(r.v1).toBeCloseTo(Math.sqrt(2 * 9.81 * 3), 12);
  });

  it('clear mistakes', () => {
    expect(parseTankDrain('cylinder', '', '5', '0.6', '2', '0').error).toBe('Enter the tank diameter D (m) as a number.');
    expect(parseTankDrain('hemisphere', '60', '5', '0.6', '2', '0').error).toBe('Keep the bowl radius R (m) between 0.1 and 50.');
    expect(parseTankDrain('cylinder', '2', 'x', '0.6', '2', '0').error).toBe('Enter the orifice diameter d (cm) as a number.');
    expect(parseTankDrain('cylinder', '2', '0', '0.6', '2', '0').error).toBe('Keep the orifice diameter d (cm) between 0.1 and 100.');
    expect(parseTankDrain('cylinder', '2', '5', '1.2', '2', '0').error).toBe('Keep the coefficient of discharge between 0.3 and 1.');
    expect(parseTankDrain('cylinder', '2', '5', '0.6', '0', '0').error).toBe('Keep the starting head H1 (m) between 0.01 and 100.');
    expect(parseTankDrain('cylinder', '2', '5', '0.6', '2', '-1').error).toBe('Keep the final head H2 (m) between 0 and 100.');
    expect(parseTankDrain('cylinder', '2', '5', '0.6', '2', '2').error).toBe('The final head H2 must be below the starting head H1.');
    expect(parseTankDrain('hemisphere', '1', '5', '0.6', '1.5', '0').error).toBe('A hemispherical bowl holds water only up to its radius: keep H1 at most R.');
    expect(parseTankDrain('cylinder', '1', '20', '0.6', '2', '0').error).toBe('The orifice is too big for this tank: keep d at most a tenth of the tank diameter, so the water surface barely moves.');
  });
});
