import { describe, expect, it } from 'vitest';
import { bernoulli, checkBernoulli, checkPipe, f4, GRAVITY, pipeFlow, velocityFromDischarge } from '../src/fluid';

describe('pipe flow', () => {
  it('laminar oil flow: f = 64/Re and Hagen–Poiseuille agree', () => {
    const x = { rho: 900, mu: 0.1, d: 0.05, length: 100, v: 1 };
    const r = pipeFlow(x);
    expect(r.re).toBeCloseTo(450, 9);
    expect(r.regime).toBe('laminar');
    expect(r.f).toBeCloseTo(64 / 450, 12);
    // Hagen–Poiseuille: Δp = 32 μ L V / D².
    expect(r.dp).toBeCloseTo((32 * 0.1 * 100 * 1) / 0.05 ** 2, 6);
    expect(r.hf).toBeCloseTo(r.dp / (900 * GRAVITY), 9);
    expect(r.steps[1]).toBe('Reynolds number Re = ρVD ÷ μ = 900 × 1 × 0.05 ÷ 0.1 = 450: laminar.');
  });
  it('turbulent water flow uses Blasius', () => {
    const r = pipeFlow({ rho: 1000, mu: 0.001, d: 0.1, length: 50, v: 2 });
    expect(r.re).toBeCloseTo(200000, 6);
    expect(r.regime).toBe('turbulent');
    expect(r.f).toBeCloseTo(0.316 / 200000 ** 0.25, 12);
    expect(r.q).toBeCloseTo(0.015708, 5);
    expect(r.hf).toBeCloseTo((r.f * 50 * 4) / (2 * GRAVITY * 0.1), 9);
    expect(r.power).toBeCloseTo(r.dp * r.q, 9);
    expect(r.notes[0]).toMatch(/only accurate up to about Re = 100 000/);
  });
  it('regime boundaries and input checks', () => {
    expect(pipeFlow({ rho: 1000, mu: 0.001, d: 0.02, length: 1, v: 0.15 }).regime).toBe('transitional');
    expect(pipeFlow({ rho: 1000, mu: 0.001, d: 0.02, length: 1, v: 0.0999 }).regime).toBe('laminar');
    expect(pipeFlow({ rho: 1000, mu: 0.001, d: 0.02, length: 1, v: 0.21 }).regime).toBe('turbulent');
    expect(checkPipe({ rho: 1000, mu: 0.001, d: 0, length: 1, v: 1 })).toMatch(/diameter/);
    expect(checkPipe({ rho: 1000, mu: 0.001, d: 0.1, length: 1, v: 1 })).toBeNull();
    expect(velocityFromDischarge(0.015708, 0.1)).toBeCloseTo(2, 4);
  });
});

describe('Bernoulli with continuity', () => {
  it('a horizontal contraction from 200 mm to 100 mm at 40 L/s', () => {
    const r = bernoulli({ rho: 1000, d1: 0.2, d2: 0.1, q: 0.04, p1: 200000, z1: 0, z2: 0 });
    expect(r.v1).toBeCloseTo(1.2732, 4);
    expect(r.v2).toBeCloseTo(5.093, 3);
    expect(r.p2 / 1000).toBeCloseTo(200 + (1.2732 ** 2 - 5.093 ** 2) / 2, 1);
    expect(r.p2 / 1000).toBeCloseTo(187.84, 1);
  });
  it('still fluid: only the height matters', () => {
    const r = bernoulli({ rho: 1000, d1: 0.1, d2: 0.1, q: 0.001, p1: 100000, z1: 10, z2: 0 });
    expect(r.p2).toBeCloseTo(100000 + 1000 * GRAVITY * 10, 6);
    expect(r.head).toBeCloseTo(100000 / (1000 * GRAVITY) + r.v1 ** 2 / (2 * GRAVITY) + 10, 9);
  });
  it('total head is the same at both sections', () => {
    const x = { rho: 850, d1: 0.15, d2: 0.08, q: 0.02, p1: 150000, z1: 2, z2: 5 };
    const r = bernoulli(x);
    expect(r.p2 / (x.rho * GRAVITY) + r.v2 ** 2 / (2 * GRAVITY) + x.z2).toBeCloseTo(r.head, 9);
  });
  it('flags impossible and sub-atmospheric results, and bad input', () => {
    expect(bernoulli({ rho: 1000, d1: 0.2, d2: 0.02, q: 0.04, p1: 0, z1: 0, z2: 0 }).notes[0]).toMatch(/below a perfect vacuum/);
    expect(bernoulli({ rho: 1000, d1: 0.2, d2: 0.1, q: 0.04, p1: 0, z1: 0, z2: 0 }).notes[0]).toMatch(/below the reference/);
    expect(checkBernoulli({ rho: 1000, d1: 0, d2: 0.1, q: 0.04, p1: 0, z1: 0, z2: 0 })).toMatch(/diameters/);
    expect(f4(-0.00012346)).toBe('−0.0001235');
  });
});
