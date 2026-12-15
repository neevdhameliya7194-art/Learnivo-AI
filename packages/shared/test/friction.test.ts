import { describe, expect, it } from 'vitest';
import { FRICTION_EXAMPLES, parseFriction, solveFriction } from '../src/friction';

const run = (...a: Parameters<typeof parseFriction>) => {
  const p = parseFriction(...a);
  if (!p.values) throw new Error(p.error);
  return solveFriction(p.values);
};

describe('Friction on an inclined plane', () => {
  it('textbook block: 100 N on 30° with μ = 0.25, pulled along the slope', () => {
    const e = FRICTION_EXAMPLES[0];
    const r = run(e.W, e.theta, e.mu, e.alpha, e.P);
    expect(r.phi).toBeCloseTo(14.0362, 4);
    expect(r.up).toBeCloseTo(71.6506, 4);
    expect(r.down).toBeCloseTo(28.3494, 4);
    expect(r.best.P).toBeCloseTo(100 * Math.sin((44.0362 * Math.PI) / 180), 3);
    expect(r.state!.verdict).toBe('rest');
    expect(r.answer).toBe('φ = 14.04°. At α = 0°, 71.65 N starts it up the slope and 28.35 N stops it sliding down. Under P = 50 N it stays at rest.');
    expect(r.liftOff).toBeNull();
  });

  it('self-locking, lifting off and a pull that cannot hold', () => {
    const s = run('200', '15', '0.35', '0', '0');
    expect(s.selfLocking).toBe(true);
    expect(s.down).toBe(0);
    expect(s.state!.text).toBe('With P = 0 N: N = 193.2 N, balance needs 51.76 N of friction up the slope, and up to μN = 67.61 N is available, so the block stays at rest.');
    const l = run('100', '20', '0.5', '80', '200');
    expect(l.state!.verdict).toBe('lifts');
    expect(l.up).toBeNull();
    // cos α ≤ μ sin α: pulling harder at 70° with μ = 0.5 only loses friction.
    const n = run('100', '60', '0.5', '70');
    expect(n.down).toBeNull();
    expect(n.steps[3]).toBe('At α = 70° a bigger pull takes away more friction than it adds along the slope (cos α ≤ μ sin α), so no pull at this angle can hold the block.');
    expect(run('80', '50', '0.2', '10', '40').state!.verdict).toBe('down');
    expect(run('100', '30', '0.25', '0', '90').state!.verdict).toBe('up');
  });

  it('on 300 random cases the pulls are exactly at the point of slipping, and α = φ needs the least pull', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const W = 10 + Math.round(rnd() * 990);
      const theta = 1 + Math.round(rnd() * 80);
      const mu = Math.round((0.05 + rnd() * 0.9) * 100) / 100;
      const alpha = Math.round(rnd() * 60);
      const r = run(String(W), String(theta), String(mu), String(alpha));
      const at = (P: number) => solveFriction({ ...r.input, P }).state!.verdict;
      if (r.up !== null) {
        expect(at(r.up * 0.999)).toBe(r.down !== null && r.up * 0.999 < r.down ? 'down' : 'rest');
        expect(at(r.up * 1.001)).toMatch(/up|lifts/);
        // Equilibrium at the limit: along and across the slope.
        const th = (theta * Math.PI) / 180;
        const al = (alpha * Math.PI) / 180;
        const N = W * Math.cos(th) - r.up * Math.sin(al);
        expect(r.up * Math.cos(al) - W * Math.sin(th) - mu * N).toBeCloseTo(0, 6);
      }
      if (r.down !== null && r.down > 0) {
        expect(at(r.down * 0.999)).toBe('down');
        expect(at(r.down * 1.001)).toBe(r.liftOff !== null && r.down * 1.001 > r.liftOff ? 'lifts' : 'rest');
      }
      if (r.selfLocking) expect(at(0)).toBe('rest');
      else expect(at(0)).toBe('down');
      // Scan the pull angle: none needs less than W sin(θ + φ).
      for (let a = 0; a < 89; a += 0.5) {
        const p = run(String(W), String(theta), String(mu), String(a));
        if (p.up !== null) expect(p.up).toBeGreaterThanOrEqual(r.best.P - 1e-9);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseFriction('x', '30', '0.2', '0').error).toBe('The weight W must be a number.');
    expect(parseFriction('0', '30', '0.2', '0').error).toBe('The weight W is a positive number of newtons, up to 1,000,000.');
    expect(parseFriction('10', '90', '0.2', '0').error).toBe('The slope angle θ is between 0° and 90°.');
    expect(parseFriction('10', '30', '0', '0').error).toBe('μ is between 0 and 2 (dry friction); use a small number such as 0.01 for a nearly smooth slope.');
    expect(parseFriction('10', '30', '0.2', '90').error).toBe('The pull angle α above the slope is from 0° to less than 90°.');
    expect(parseFriction('10', '30', '0.2', '0', '-5').error).toBe('The pull P cannot be negative: it acts up the slope.');
    expect(parseFriction('10', '30', 'a', '0').error).toBe('μ must be a number.');
  });
});
