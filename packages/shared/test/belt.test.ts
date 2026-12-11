import { describe, expect, it } from 'vitest';
import { parseBelt, solveBelt, type BeltKind } from '../src/belt';

const run = (...a: Parameters<typeof parseBelt>) => {
  const p = parseBelt(...a);
  if (!p.values) throw new Error(p.error);
  return solveBelt(p.values);
};

/** Belt length from the tangent points found as coordinates, a different route to the same answer. */
function lengthByPoints(kind: BeltKind, r1: number, r2: number, x: number): number {
  // Normal of the upper straight span: unit n with n·(O2 − O1) = r1 ∓ r2.
  const k = kind === 'open' ? r1 - r2 : r1 + r2;
  const a = Math.acos(k / x);
  const n = [Math.cos(a), Math.sin(a)] as const;
  const p1 = [r1 * n[0], r1 * n[1]];
  const sgn = kind === 'open' ? 1 : -1;
  const p2 = [x + sgn * r2 * n[0], sgn * r2 * n[1]];
  const span = Math.hypot(p2[0]! - p1[0]!, p2[1]! - p1[1]!);
  // Arc on pulley 1 runs round the far side from the upper to the lower tangent point.
  const arc1 = 2 * Math.PI - 2 * a;
  const arc2 = kind === 'open' ? 2 * a : 2 * Math.PI - 2 * a;
  return 2 * span + r1 * arc1 + r2 * arc2;
}

describe('Belt drives', () => {
  it('textbook crossed belt: 450 mm and 200 mm pulleys 1.95 m apart', () => {
    const r = run('cross', '450', '200', '1950', '200', '0', '0.3', '2000', '0');
    expect(r.approx).toBeCloseTo(4.975, 3);
    expect((r.theta * 180) / Math.PI).toBeCloseTo(199.19, 2);
    expect(r.n2).toBeCloseTo(450, 10);
    expect(r.answer).toBe('Driven pulley 450 rpm; belt 4.975 m; 199.2° of contact; 6.103 kW.');
  });

  it('open belt with slip and centrifugal tension', () => {
    const r = run('open', '200', '600', '1200', '1440', '3', '0.35', '2500', '0.8');
    expect(r.n2).toBeCloseTo(465.6, 10);
    expect(r.lines[2]).toBe('Open belt: sin φ = |r1 − r2|/x = 0.1667, so θ = 180° − 2φ = 160.8° on the driver (smaller) and 199.2° on the larger one');
    expect(r.tc).toBeCloseTo(0.8 * r.v * r.v, 10);
    expect(r.t1 / r.t2).toBeCloseTo(Math.exp(0.35 * r.theta), 10);
    expect(r.vBest).toBeCloseTo(Math.sqrt(2500 / 2.4), 10);
  });

  it('equal pulleys: θ = 180° and L = πd + 2x exactly', () => {
    const r = run('open', '300', '300', '1000', '600', '0', '0.25', '1500', '0');
    expect(r.theta).toBeCloseTo(Math.PI, 12);
    expect(r.length).toBeCloseTo(Math.PI * 0.3 + 2, 12);
    expect(r.approx).toBeCloseTo(r.length, 12);
  });

  it('lengths agree with tangent-point geometry; crossed length depends only on r1 + r2; most power at Tc = Tmax/3', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const kind: BeltKind = t % 2 ? 'open' : 'cross';
      const d1 = 100 + Math.floor(rnd() * 800);
      const d2 = 100 + Math.floor(rnd() * 800);
      const c = Math.ceil((d1 + d2) / 2) + 50 + Math.floor(rnd() * 3000);
      const r = run(kind, String(d1), String(d2), String(c), '500', '0', '0.3', '3000', '0');
      expect(r.length).toBeCloseTo(lengthByPoints(kind, d1 / 2000, d2 / 2000, c / 1000), 9);
      // The textbook approximation is close when the centre distance is large.
      expect(Math.abs(r.approx - r.length) / r.length).toBeLessThan(0.02);
      if (kind === 'cross') {
        const swapped = run('cross', String(d1 + 40), String(d2 - 40 > 20 ? d2 - 40 : d2), String(c), '500', '0', '0.3', '3000', '0');
        if (d2 - 40 > 20) expect(swapped.length).toBeCloseTo(r.length, 12);
      }
    }
    // Power against speed with m > 0 peaks where v = √(Tmax/3m).
    const p = (n1: number) => run('open', '500', '500', '2000', String(n1), '0', '0.3', '3000', '1').power;
    const best = run('open', '500', '500', '2000', '100', '0', '0.3', '3000', '1').vBest!;
    const nBest = (best * 60) / (Math.PI * 0.5);
    expect(p(nBest)).toBeGreaterThan(p(nBest * 0.95));
    expect(p(nBest)).toBeGreaterThan(p(nBest * 1.05));
  });

  it('clear mistakes', () => {
    expect(parseBelt('open', '', '200', '1950', '200', '0', '0.3', '2000', '0').error).toBe('Enter the driver diameter (mm) as a number.');
    expect(parseBelt('open', '450', '10', '1950', '200', '0', '0.3', '2000', '0').error).toBe('Keep the driven diameter (mm) between 20 and 5000.');
    expect(parseBelt('open', '450', '200', '100', '200', '0', '0.3', '2000', '0').error).toBe('The centre distance is too small: the pulleys would overlap.');
    expect(parseBelt('cross', '450', '200', '300', '200', '0', '0.3', '2000', '0').error).toBe('A crossed belt needs a centre distance larger than the two radii added together.');
    expect(parseBelt('open', '450', '200', '1950', '200', '12', '0.3', '2000', '0').error).toBe('Keep the slip (%) between 0 and 10.');
    expect(parseBelt('open', '450', '200', '1950', '200', '0', '2', '2000', '0').error).toBe('Keep the coefficient of friction μ between 0.05 and 1.');
    expect(parseBelt('open', '450', '200', '1950', '200', '0', '0.3', 'a', '0').error).toBe('Enter the largest belt tension (N) as a number.');
    expect(parseBelt('open', '450', '200', '1950', '5000', '0', '0.3', '2000', '20').error).toBe('The belt runs so fast that centrifugal tension uses up all of the largest tension. Lower the speed or the mass.');
  });
});
