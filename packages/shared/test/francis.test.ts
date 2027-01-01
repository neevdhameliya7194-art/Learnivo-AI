import { describe, expect, it } from 'vitest';
import { FRANCIS_G, FRANCIS_LIMITS, francisClass, francisShow, parseFrancis, solveFrancis, type FrancisInput } from '../src/francis';
import { practiceSet } from '../src/labPractice';

const text = (head: string, rpm: string, outer: string, inner: string, width: string, flow: string, guide: string) => ({ head, rpm, outer, inner, width, flow, guide });
const run = (...a: Parameters<typeof text>) => {
  const p = parseFrancis(text(...a));
  if (!p.values) throw new Error(p.error);
  return solveFrancis(p.values);
};
const GOOD = ['60', '400', '1.2', '0.6', '0.1', '3', '20'] as const;

describe('Francis turbine: velocity triangles', () => {
  it('a 1.2 m runner at 400 rpm under 60 m', () => {
    const r = run(...GOOD);
    expect(r.u1).toBeCloseTo(8 * Math.PI, 9);
    expect(r.u2).toBeCloseTo(4 * Math.PI, 9);
    expect(r.vf).toBeCloseTo(3 / (Math.PI * 0.12), 9);
    expect(r.vw1).toBeCloseTo(21.864, 3);
    expect(r.v1).toBeCloseTo(23.267, 3);
    expect(r.theta).toBeCloseTo(112.33, 2);
    expect(r.phi).toBeCloseTo(32.34, 2);
    expect(r.outletWidth).toBeCloseTo(0.2, 9);
    expect(r.hydraulic).toBeCloseTo(0.9336, 4);
    expect(r.power).toBeCloseTo(1648.5, 0);
    expect(r.answer).toBe('The rim runs at u₁ = 25.13 m/s and the water enters at V₁ = 23.27 m/s, with a whirl of 21.86 m/s and a velocity of flow of 7.958 m/s. The runner blades need θ = 112.3° at inlet and φ = 32.34° at outlet. The runner takes 56.01 m of the 60 m head: hydraulic efficiency 93.36%, runner power 1648 kW. The specific speed is 97.26, inside the usual Francis range of 60 to 300.');
    expect(r.steps).toEqual([
      'Rim speeds: u₁ = πD₁N/60 = π × 1.2 × 400/60 = 25.13 m/s at inlet and u₂ = πD₂N/60 = 12.57 m/s at outlet.',
      'Velocity of flow: Vf₁ = Q/(πD₁B₁) = 3/(π × 1.2 × 0.1) = 7.958 m/s, kept the same at outlet.',
      'Guide vanes at α = 20°: whirl Vw₁ = Vf₁/tan α = 21.86 m/s and absolute velocity V₁ = Vf₁/sin α = 23.27 m/s.',
      'Blade angle at inlet. The rim is faster than the whirl, so the blade leans forward: θ = 180° − tan⁻¹(Vf₁/(u₁ − Vw₁)) = 180° − tan⁻¹(7.958/3.269) = 112.3°. Relative velocity Vr₁ = 8.603 m/s.',
      'Outlet with radial discharge (Vw₂ = 0): tan φ = Vf₂/u₂ = 7.958/12.57, φ = 32.34°, Vr₂ = 14.87 m/s. Outlet width for the same Vf: B₂ = B₁D₁/D₂ = 0.2 m.',
      'Head taken by the runner = Vw₁u₁/g = 21.86 × 25.13/9.81 = 56.01 m; hydraulic efficiency = 56.01/60 = 93.36%.',
      'Runner power = ρQ·Vw₁u₁ = 1648 kW; specific speed Ns = N√P/H^(5/4) = 97.26.',
      'Where the rest of the head goes: 3.228 m leaves as velocity head V₂²/2g and 0.7586 m is lost in friction and shock.',
    ]);
  });

  it('a slower rim gives an acute blade angle', () => {
    const r = run('45', '250', '1.5', '0.75', '0.15', '4', '15');
    expect(r.theta).toBeCloseTo(75.3, 1);
    expect(r.steps[3]).toBe('Blade angle at inlet. The whirl is faster than the rim, so tan θ = Vf₁/(Vw₁ − u₁) = 5.659/1.484 and θ = 75.3°. Relative velocity Vr₁ = 5.85 m/s.');
    expect(r.answer).toContain('hydraulic efficiency 93.93%, runner power 1659 kW. The specific speed is 87.36, inside the usual Francis range of 60 to 300.');
  });

  it('whirl equal to the rim speed means radial blades at inlet', () => {
    // u₁ = π·(60/π)/60·N... choose D₁ and N so that u₁ = 10 m/s, and the flow so that Vf = 10 tan 45° = 10 m/s.
    const outer = 2;
    const rpm = 300 / Math.PI;
    const input: FrancisInput = { head: 20, rpm, outer, inner: 1, width: 0.1, flow: 10 * Math.PI * outer * 0.1, guide: 45 };
    const r = solveFrancis(input);
    expect(r.u1).toBeCloseTo(10, 9);
    expect(r.vw1).toBeCloseTo(10, 9);
    expect(r.theta).toBe(90);
    expect(r.vr1).toBeCloseTo(10, 9);
    expect(r.steps[3]).toBe('Blade angle at inlet. The whirl equals the rim speed, so the water meets the blade radially: θ = 90°. Relative velocity Vr₁ = 10 m/s.');
    expect(r.eulerHead).toBeCloseTo(100 / FRANCIS_G, 9);
  });

  it('obeys the triangle laws and the energy balance for random runners', () => {
    let seed = 2026;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    let done = 0;
    for (let k = 0; k < 400 && done < 80; k++) {
      const outer = 0.4 + rnd() * 3;
      const input: FrancisInput = { head: 5 + rnd() * 300, rpm: 60 + rnd() * 900, outer, inner: outer * (0.4 + rnd() * 0.5), width: 0.03 + rnd() * 0.5, flow: 0.1 + rnd() * 30, guide: 8 + rnd() * 50 };
      const p = parseFrancis({ head: String(input.head), rpm: String(input.rpm), outer: String(input.outer), inner: String(input.inner), width: String(input.width), flow: String(input.flow), guide: String(input.guide) });
      if (!p.values) {
        expect(p.error).toContain('more than the');
        continue;
      }
      done++;
      const r = solveFrancis(p.values);
      const a = (input.guide * Math.PI) / 180;
      const t = (r.theta * Math.PI) / 180;
      // Inlet triangle: the vector sum u₁ + Vr₁ = V₁, component by component.
      expect(r.v1 * Math.cos(a)).toBeCloseTo(r.vw1, 6);
      expect(r.v1 * Math.sin(a)).toBeCloseTo(r.vf, 6);
      expect(r.u1 + r.vr1 * Math.cos(t)).toBeCloseTo(r.vw1, 6);
      expect(r.vr1 * Math.sin(t)).toBeCloseTo(r.vf, 6);
      // Cosine rule on the same triangle.
      expect(r.vr1 * r.vr1).toBeCloseTo(r.v1 * r.v1 + r.u1 * r.u1 - 2 * r.v1 * r.u1 * Math.cos(a), 5);
      // Outlet triangle is right-angled.
      expect(r.vr2 * Math.sin((r.phi * Math.PI) / 180)).toBeCloseTo(r.vf, 6);
      expect(r.vr2 * Math.cos((r.phi * Math.PI) / 180)).toBeCloseTo(r.u2, 6);
      // Continuity at outlet and the head balance.
      expect(Math.PI * input.inner * r.outletWidth * r.vf).toBeCloseTo(input.flow, 6);
      expect(r.eulerHead + r.exitHead + r.lostHead).toBeCloseTo(input.head, 6);
      expect(r.lostHead).toBeGreaterThanOrEqual(0);
      // Euler's equation in its other form: work = (V₁² − V₂²)/2 + (u₁² − u₂²)/2 + (Vr₂² − Vr₁²)/2.
      expect(r.eulerHead * FRANCIS_G).toBeCloseTo((r.v1 ** 2 - r.vf ** 2) / 2 + (r.u1 ** 2 - r.u2 ** 2) / 2 + (r.vr2 ** 2 - r.vr1 ** 2) / 2, 5);
      expect(r.power).toBeCloseTo((1000 * FRANCIS_G * input.flow * input.head * r.hydraulic) / 1000, 5);
      expect(r.hydraulic).toBeLessThanOrEqual(1);
      expect(r.speedRatio).toBeCloseTo(r.u1 / Math.sqrt(2 * FRANCIS_G * input.head), 9);
    }
    expect(done).toBe(80);
  });

  it('places the specific speed', () => {
    expect(francisClass(40)).toBe('below the usual Francis range of 60 to 300, where a Pelton wheel suits better');
    expect(francisClass(60)).toBe('inside the usual Francis range of 60 to 300');
    expect(francisClass(300)).toBe('inside the usual Francis range of 60 to 300');
    expect(francisClass(450)).toBe('above the usual Francis range of 60 to 300, where a Kaplan or propeller turbine suits better');
    expect(run('200', '300', '1', '0.5', '0.02', '0.2', '30').answer).toContain('The specific speed is 1.66, below the usual Francis range');
    expect(run('6', '120', '2', '1', '1', '22', '45').answer).toContain('above the usual Francis range');
  });

  it('formats numbers', () => {
    expect(francisShow(0.1 + 0.2)).toBe('0.3');
    expect(francisShow(-1.23456)).toBe('−1.235');
    expect(francisShow(1648.49)).toBe('1648');
  });

  it('explains every mistake', () => {
    const e = (i: number, v: string) => {
      const a = [...GOOD] as string[];
      a[i] = v;
      return parseFrancis(text(...(a as Parameters<typeof text>))).error;
    };
    expect(e(0, '0.5')).toBe('Type a net head from 1 to 1000 m.');
    expect(e(0, 'x')).toBe('Type a net head from 1 to 1000 m.');
    expect(e(1, '5')).toBe('Type a speed from 10 to 3000 rpm.');
    expect(e(2, '20')).toBe('Type an outer (inlet) diameter from 0.1 to 10 m.');
    expect(e(3, '1.2')).toBe('Type an inner (outlet) diameter above 0 and smaller than the outer diameter of 1.2 m: the water flows inward.');
    expect(e(3, '0')).toBe('Type an inner (outlet) diameter above 0 and smaller than the outer diameter of 1.2 m: the water flows inward.');
    expect(e(4, '0.001')).toBe('Type a runner width at inlet from 0.01 to 5 m.');
    expect(e(5, '-3')).toBe('Type a flow from 0.001 to 1000 m³/s.');
    expect(e(5, '')).toBe('Type a flow from 0.001 to 1000 m³/s.');
    expect(e(6, '2')).toBe('Type a guide vane angle from 5° to 80°.');
    expect(e(6, '90')).toBe('Type a guide vane angle from 5° to 80°.');
    expect(parseFrancis(text('30', '300', '1', '0.5', '0.2', '8', '10')).error).toBe('With these values the runner would take 115.6 m and the water would leave with 8.263 m of velocity head: more than the 30 m available. Lower the speed or the flow, or open the guide vanes (a larger angle).');
    expect(FRANCIS_LIMITS.maxAngle).toBe(80);
  });

  it('practice questions match the solver and are always possible', () => {
    for (let seed = 1; seed <= 60; seed++) {
      for (const q of practiceSet(seed, 3, ['francis'])) {
        expect(q.kind).toBe('number');
        expect(Number.isFinite(q.value)).toBe(true);
        expect(Math.abs(Number(q.answer) - q.value!)).toBeLessThanOrEqual(q.tolerance!);
        expect(q.working.length).toBe(8);
        expect(q.working[7]).not.toContain('−');
      }
    }
  });
});
