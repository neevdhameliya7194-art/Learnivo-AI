import { describe, expect, it } from 'vitest';
import { parseSchmitt, schSig, solveSchmitt, type SchmittKind } from '../src/schmitt';

const run = (kind: SchmittKind, vsat: string, r1: string, rf: string, vref: string, amp: string) => {
  const p = parseSchmitt(kind, vsat, r1, rf, vref, amp);
  if (!p.values) throw new Error(p.error);
  return solveSchmitt(p.values);
};

/** Step the circuit through a sine input: the output flips when the + input crosses the − input. */
function simulate(kind: SchmittKind, vsat: number, r1: number, rf: number, vref: number, amp: number) {
  let out = vsat;
  const steps = 72000;
  let high = 0;
  const flips: number[] = [];
  for (let s = 0; s < steps * 4; s++) {
    const deg = (s / steps) * 360;
    const vin = amp * Math.sin((deg * Math.PI) / 180);
    const vplus = kind === 'inverting' ? (r1 * out + rf * vref) / (r1 + rf) : (vin * rf + out * r1) / (r1 + rf);
    const vminus = kind === 'inverting' ? vin : vref;
    const next = vplus > vminus ? vsat : vplus < vminus ? -vsat : out;
    if (next !== out && s >= steps * 3) flips.push(deg - 3 * 360);
    out = next;
    if (s >= steps * 3 && out > 0) high++;
  }
  return { duty: high / steps, flips };
}

describe('Schmitt trigger', () => {
  it('textbook inverting trigger: ±12 V, R1 = 10 kΩ, Rf = 40 kΩ gives ±2.4 V', () => {
    const r = run('inverting', '12', '10', '40', '0', '5');
    expect(r.utp).toBeCloseTo(2.4, 12);
    expect(r.ltp).toBeCloseTo(-2.4, 12);
    expect(r.width).toBeCloseTo(4.8, 12);
    expect(r.beta).toBeCloseTo(0.2, 12);
    expect(r.switches).toBe(true);
    expect(r.riseDeg).toBeCloseTo(28.69, 2);
    expect(r.fallDeg).toBeCloseTo(208.69, 2);
    expect(r.dutyHigh).toBeCloseTo(0.5, 12);
    expect(r.answer).toBe('Inverting Schmitt trigger: the output goes to −12 V when the input rises past UTP = 2.4 V and back to +12 V when it falls below LTP = −2.4 V. Hysteresis 4.8 V.');
  });

  it('non-inverting trigger and a shifted loop with a reference', () => {
    const n = run('noninverting', '15', '10', '100', '0', '3');
    expect(n.utp).toBeCloseTo(1.5, 12);
    expect(n.ltp).toBeCloseTo(-1.5, 12);
    expect(n.beta).toBeCloseTo(0.1, 12);
    expect(n.answer).toBe('Non-inverting Schmitt trigger: the output goes to +15 V when the input rises past UTP = 1.5 V and back to −15 V when it falls below LTP = −1.5 V. Hysteresis 3 V.');
    const i = run('inverting', '12', '10', '40', '2', '6');
    expect(i.utp).toBeCloseTo(4, 12);
    expect(i.ltp).toBeCloseTo(-0.8, 12);
    expect(i.centre).toBeCloseTo(1.6, 12);
    const v = run('noninverting', '10', '10', '20', '1', '5');
    expect(v.utp).toBeCloseTo(6.5, 12);
    expect(v.ltp).toBeCloseTo(-3.5, 12);
    expect(v.switches).toBe(false);
  });

  it('matches a step-by-step simulation of the circuit', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    let checked = 0;
    for (let t = 0; t < 80; t++) {
      const kind: SchmittKind = rnd() < 0.5 ? 'inverting' : 'noninverting';
      const vsat = 5 + Math.round(rnd() * 10);
      const r1 = 1 + Math.round(rnd() * 20);
      const rf = r1 + 1 + Math.round(rnd() * 80);
      const vref = Math.round((rnd() - 0.5) * vsat * 0.4 * 10) / 10;
      const amp = 1 + Math.round(rnd() * 12);
      const r = solveSchmitt({ kind, vsat, r1, rf, vref, amp });
      const sim = simulate(kind, vsat, r1, rf, vref, amp);
      if (r.switches) {
        checked++;
        expect(Math.abs(sim.duty - r.dutyHigh!)).toBeLessThan(1e-3);
        expect(sim.flips).toHaveLength(2);
        const angles = [r.riseDeg!, r.fallDeg!].sort((a, b) => a - b);
        expect(Math.abs(sim.flips[0]! - angles[0]!)).toBeLessThan(0.02);
        expect(Math.abs(sim.flips[1]! - angles[1]!)).toBeLessThan(0.02);
      } else {
        expect(sim.flips).toHaveLength(0);
        expect(r.dutyHigh).toBeNull();
        expect(r.note).not.toBe('');
      }
      // The loop width is 2·β·Vsat for both kinds.
      expect(r.width).toBeCloseTo(2 * r.beta * vsat, 9);
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('explains when the input is too small to switch', () => {
    expect(run('inverting', '12', '10', '40', '0', '2').note).toBe('The input never reaches UTP (2.4 V) or LTP (−2.4 V), so the output stays at whichever level it started at.');
    expect(run('inverting', '12', '10', '40', '2', '3').note).toBe('The input never rises past UTP (4 V), so after the first fall below LTP the output stays at +Vsat.');
    expect(run('noninverting', '10', '10', '20', '1', '5').note).toBe('The input never rises past UTP (6.5 V), so after the first fall below LTP the output stays at −Vsat.');
    expect(run('noninverting', '10', '10', '20', '−1', '5').note).toBe('The input never falls below LTP (−6.5 V), so after the first rise past UTP the output stays at +Vsat.');
    expect(schSig(-0.000000000001)).toBe('0');
  });

  it('clear mistakes', () => {
    expect(parseSchmitt('inverting', '0', '10', '40', '0', '5').error).toBe('The saturation voltage Vsat is a number of volts above 0 and up to 50.');
    expect(parseSchmitt('inverting', '', '10', '40', '0', '5').error).toBe('The saturation voltage Vsat is a number of volts above 0 and up to 50.');
    expect(parseSchmitt('inverting', '12', '-1', '40', '0', '5').error).toBe('R1 is a resistance in kΩ above 0 and up to 10,000.');
    expect(parseSchmitt('inverting', '12', '10', 'x', '0', '5').error).toBe('Rf is a resistance in kΩ above 0 and up to 10,000.');
    expect(parseSchmitt('inverting', '12', '10', '40', '12', '5').error).toBe('The reference voltage must lie strictly between −Vsat and +Vsat (use 0 for none).');
    expect(parseSchmitt('inverting', '12', '10', '40', '', '5').error).toBe('The reference voltage must lie strictly between −Vsat and +Vsat (use 0 for none).');
    expect(parseSchmitt('inverting', '12', '10', '40', '0', '0').error).toBe('The sine peak A is a number of volts above 0 and up to 100.');
    expect(parseSchmitt('inverting', '12', '10', '40', '−2', '5').values).toEqual({ kind: 'inverting', vsat: 12, r1: 10, rf: 40, vref: -2, amp: 5 });
  });
});
