import { describe, expect, it } from 'vitest';
import { parseCeAmp, solveCeAmp } from '../src/ceamp';

const run = (...a: Parameters<typeof parseCeAmp>) => {
  const p = parseCeAmp(...a);
  if (!p.values) throw new Error(p.error);
  return solveCeAmp(p.values);
};
const par = (a: number, b: number) => (a * b) / (a + b);

describe('Common-emitter amplifier', () => {
  it('textbook (Boylestad): 22 V, 56k/8.2k divider, RC 6.8k, RE 1.5k bypassed, β 90 gives Av ≈ −368', () => {
    const r = run('approx', true, '22', '56', '8.2', '6.8', '1.5', '0', '0', '90');
    expect(r.vb).toBeCloseTo((22 * 8.2) / 64.2, 12);
    expect(r.ie).toBeCloseTo(((22 * 8.2) / 64.2 - 0.7) / 1.5, 12);
    expect(r.re).toBeCloseTo(18.48, 2);
    expect(r.zi).toBeCloseTo(par(par(56, 8.2), (90 * 26) / 1000 / r.ie), 9);
    expect(r.zi).toBeCloseTo(1.35, 1);
    expect(r.av).toBeCloseTo(-6800 / r.re, 9);
    expect(r.av / -368.76).toBeCloseTo(1, 2);
    expect(r.answer).toBe('Av = −367.9 with RE bypassed: Zi = 1.35 kΩ, Zo = 6.8 kΩ, IE = 1.407 mA.');
  });

  it('unbypassed RE: the gain is close to −RC/RE and Zi grows', () => {
    const a = run('approx', true, '20', '82', '22', '3.3', '1.2', '10', '0', '100');
    const b = run('approx', false, '20', '82', '22', '3.3', '1.2', '10', '0', '100');
    expect(b.av).toBeCloseTo(-par(3.3, 10) / (b.re / 1000 + 1.2), 9);
    expect(b.av / (-par(3.3, 10) / 1.2)).toBeGreaterThan(0.95);
    expect(b.zi).toBeGreaterThan(a.zi);
    expect(a.avOther).toBeCloseTo(b.av, 12);
    expect(b.avOther).toBeCloseTo(a.av, 12);
    expect(a.ai).toBeCloseTo((-a.av * a.zi) / 10, 9);
  });

  it('a source resistance divides the input: Avs = Av Zi/(Zi + Rs)', () => {
    const r = run('exact', true, '12', '47', '10', '3.3', '1', '4.7', '0.6', '120');
    expect(r.avs).toBeCloseTo((r.av * r.zi) / (r.zi + 0.6), 12);
    expect(Math.abs(r.avs)).toBeLessThan(Math.abs(r.av));
  });

  it('exact DC matches KCL at the base node, and the re-model gain is within 1/β of a hybrid-π solve, on random circuits', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let tried = 0;
    for (let t = 0; t < 400 && tried < 120; t++) {
      const vcc = 5 + rnd() * 25;
      const r1 = 5 + rnd() * 100;
      const r2 = 1 + rnd() * 30;
      const rc = 0.5 + rnd() * 10;
      const re = 0.1 + rnd() * 3;
      const rl = rnd() < 0.3 ? 0 : 1 + rnd() * 20;
      const beta = 50 + rnd() * 250;
      const bypassed = rnd() < 0.5;
      const p = parseCeAmp('exact', bypassed, String(vcc), String(r1), String(r2), String(rc), String(re), String(rl), '0', String(beta));
      if (!p.values) continue;
      tried++;
      const r = solveCeAmp(p.values);
      const ib = r.ie / (beta + 1);
      // KCL at the base: current down R1 = current down R2 + IB.
      expect((vcc - r.vb) / r1).toBeCloseTo(r.vb / r2 + ib, 9);
      expect(r.ve).toBeCloseTo(r.vb - 0.7, 12);
      expect(r.vce).toBeGreaterThanOrEqual(0.3);
      // Hybrid-π: rπ = β·re, emitter carries (β + 1) ib.
      const rpi = (beta * r.re) / 1000;
      const load = rl > 0 ? par(rc, rl) : rc;
      const hybrid = (-beta * load) / (rpi + (bypassed ? 0 : (beta + 1) * re));
      expect(Math.abs(r.av / hybrid - 1)).toBeLessThan(1 / beta + 1e-9);
    }
    expect(tried).toBeGreaterThan(50);
  });

  it('the approximate and exact methods agree when βRE ≫ R2', () => {
    const a = run('approx', true, '15', '100', '10', '2.2', '1', '0', '0', '400');
    const b = run('exact', true, '15', '100', '10', '2.2', '1', '0', '0', '400');
    expect(Math.abs(a.ie / b.ie - 1)).toBeLessThan(0.03);
    expect(a.lines[0]).toContain('so it is fair');
  });

  it('clear mistakes', () => {
    const ok = ['22', '56', '8.2', '6.8', '1.5', '0', '0', '90'];
    const with_ = (i: number, s: string) => {
      const a = [...ok];
      a[i] = s;
      return parseCeAmp('approx', true, a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!, a[7]!).error;
    };
    expect(with_(0, '')).toBe('Enter the supply VCC (V) as a number.');
    expect(with_(0, '100')).toBe('Keep the supply VCC (V) between 1 and 60.');
    expect(with_(1, 'x')).toBe('Enter R1 (kΩ) as a number.');
    expect(with_(2, '0')).toBe('Keep R2 (kΩ) between 0.1 and 10000.');
    expect(with_(3, '0')).toBe('Keep RC (kΩ) between 0.01 and 1000.');
    expect(with_(4, '-1')).toBe('Keep RE (kΩ) between 0.01 and 1000.');
    expect(with_(5, '-2')).toBe('Keep the load RL (kΩ), 0 = no load between 0 and 10000.');
    expect(with_(6, 'a')).toBe('Enter the source resistance Rs (kΩ) as a number.');
    expect(with_(7, '5')).toBe('Keep β between 10 and 1000.');
    expect(with_(2, '1')).toBe('The base sits at only 0.3860 V, too low to turn on the 0.7 V base–emitter junction: the transistor is cut off. Raise R2 or lower R1.'.replace('0.3860', '0.386'));
    expect(with_(3, '20')).toBe('With these values VCE would be −8.243 V, so the transistor saturates and cannot amplify. Lower RC or RE, or lower the base voltage.');
  });
});
