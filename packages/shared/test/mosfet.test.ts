import { describe, expect, it } from 'vitest';
import { mosCurrent, parseMosfet, solveMosfet } from '../src/mosfet';

const run = (...a: Parameters<typeof parseMosfet>) => {
  const p = parseMosfet(...a);
  if (!p.values) throw new Error(p.error);
  return solveMosfet(p.values);
};

describe('MOSFET operating point', () => {
  it('textbook saturation: Vt 1 V, k 2 mA/V², VDD 10 V, RD 4 kΩ, VGS 2 V', () => {
    const r = run('1', '2', '0', '10', '4', '2');
    expect(r.region).toBe('saturation');
    expect(r.id).toBeCloseTo(1, 9);
    expect(r.vds).toBeCloseTo(6, 9);
    expect(r.gm).toBeCloseTo(2, 9);
    expect(r.ro).toBeNull();
    expect(r.gain).toBeCloseTo(-8, 9);
    expect(r.answer).toBe('Saturation: ID = 1 mA and VDS = 6 V, which is at least VGS − Vt = 1 V. gm = 2 mS and the gain is −8.');
  });

  it('triode when the drop across RD is too large, matching the closed-form root', () => {
    const r = run('1', '2', '0', '10', '4', '4');
    expect(r.region).toBe('triode');
    // (kRD/2)V² − (1 + kRD·Vov)V + VDD = 0, smaller root.
    const a = 2 * 4;
    const b = 1 + a * 3;
    const v = (b - Math.sqrt(b * b - 2 * a * 10)) / a;
    expect(r.vds).toBeCloseTo(v, 9);
    expect(r.id).toBeCloseTo(2 * (3 * v - (v * v) / 2), 9);
    expect(r.answer).toBe('Triode: ID = 2.393 mA and VDS = 0.4295 V, below VGS − Vt = 3 V, so the MOSFET acts as a 0.1795 kΩ resistor (a closed switch), not an amplifier.');
    expect(r.why).toBe('Assuming saturation would need VDS ≥ 3 V, but the drop across RD leaves only 0.4295 V.');
  });

  it('cutoff below the threshold', () => {
    const r = run('1', '2', '0', '10', '4', '0.8');
    expect(r).toMatchObject({ region: 'cutoff', id: 0, vds: 10, gm: null });
    expect(r.answer).toBe('Cutoff: VGS = 0.8 V is not above Vt = 1 V, so ID = 0 and VDS = VDD = 10 V.');
  });

  it('channel-length modulation: closed form ID = a(1 + λVDD)/(1 + aλRD) in saturation', () => {
    const r = run('1', '2', '0.02', '10', '2', '2.5');
    const a = 0.5 * 2 * 1.5 * 1.5;
    const id = (a * (1 + 0.02 * 10)) / (1 + a * 0.02 * 2);
    expect(r.region).toBe('saturation');
    expect(r.id).toBeCloseTo(id, 9);
    expect(r.ro).toBeCloseTo(1 / (0.02 * id), 6);
    expect(r.gm).toBeCloseTo((2 * id) / 1.5, 9);
    const par = (2 * r.ro!) / (2 + r.ro!);
    expect(r.gain).toBeCloseTo(-r.gm! * par, 9);
  });

  it('the current is continuous at the triode–saturation edge', () => {
    for (const lambda of [0, 0.05]) {
      const left = mosCurrent(1, 3, lambda, 3, 2 - 1e-9);
      const right = mosCurrent(1, 3, lambda, 3, 2);
      expect(left).toBeCloseTo(right, 6);
    }
  });

  it('random circuits satisfy KVL, the device equation and the region rule', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 300; t++) {
      const vt = 0.3 + rnd() * 2;
      const k = 0.1 + rnd() * 5;
      const lambda = rnd() < 0.5 ? 0 : rnd() * 0.1;
      const vdd = 1 + rnd() * 20;
      const rd = 0.1 + rnd() * 20;
      const vgs = rnd() * 6;
      const r = solveMosfet({ vt, k, lambda, vdd, rd, vgs });
      expect(r.vds + r.id * rd).toBeCloseTo(vdd, 6);
      expect(r.id).toBeCloseTo(mosCurrent(vt, k, lambda, vgs, r.vds), 6);
      expect(r.vds).toBeGreaterThanOrEqual(0);
      if (vgs <= vt) expect(r.region).toBe('cutoff');
      else expect(r.region).toBe(r.vds >= vgs - vt ? 'saturation' : 'triode');
      if (lambda === 0 && r.region === 'saturation') expect(r.id).toBeCloseTo(0.5 * k * (vgs - vt) ** 2, 6);
    }
  });

  it('clear mistakes', () => {
    expect(parseMosfet('0', '2', '0', '10', '4', '2').error).toBe('The threshold voltage Vt is a number above 0 and up to 10 V (an enhancement nMOS).');
    expect(parseMosfet('1', '', '0', '10', '4', '2').error).toBe('k = μnCox·W/L is a number above 0 and up to 100 mA/V².');
    expect(parseMosfet('1', '2', '0.5', '10', '4', '2').error).toBe('λ is 0 (ideal) up to 0.2 per volt.');
    expect(parseMosfet('1', '2', '0', '−5', '4', '2').error).toBe('The supply VDD is a number above 0 and up to 50 V.');
    expect(parseMosfet('1', '2', '0', '10', 'x', '2').error).toBe('The drain resistor RD is a number above 0 and up to 1000 kΩ.');
    expect(parseMosfet('1', '2', '0', '10', '4', '−1').error).toBe('VGS is a number from 0 to 50 V.');
    expect(parseMosfet('1', '2', '', '10', '4', '2').values?.lambda).toBe(0);
  });
});
