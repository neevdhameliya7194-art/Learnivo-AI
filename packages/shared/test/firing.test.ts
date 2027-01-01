import { describe, expect, it } from 'vitest';
import { firingWave, parseFiring, solveFiring, type FiringCircuit, type FiringLoad } from '../src/firing';

const base = { circuit: 'full' as FiringCircuit, load: 'l' as FiringLoad, vrms: '230', alpha: '60', r: '10' };
const run = (f: Partial<typeof base>) => {
  const p = parseFiring({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveFiring(p.values);
};
const error = (f: Partial<typeof base>) => parseFiring({ ...base, ...f }).error;

describe('Phase-controlled rectifiers', () => {
  it('textbook values at 230 V and 60°', () => {
    expect(run({}).vdc).toBeCloseTo(103.54, 2);
    expect(run({ circuit: 'semi' }).vdc).toBeCloseTo(155.3, 1);
    expect(run({ circuit: 'half', load: 'r' }).vdc).toBeCloseTo(77.65, 2);
    expect(run({}).answer).toBe('The average output is 103.5 V at α = 60°. That is 50% of the 207.1 V at α = 0, and drives 10.35 A.');
    expect(run({}).pf).toBeCloseTo(0.45, 3);
  });

  it('average, RMS value and power factor against sampling the waveforms', () => {
    for (const circuit of ['half', 'semi', 'full'] as const)
      for (const load of ['r', 'l'] as const) {
        if (circuit === 'half' && load === 'l') continue;
        for (let alpha = 0; alpha < 180; alpha += 7.5) {
          const r = run({ circuit, load, alpha: String(alpha) });
          const n = 36000;
          let [sum, sq, power, isq] = [0, 0, 0, 0];
          for (let i = 0; i < n; i++) {
            const deg = ((i + 0.5) * 360) / n;
            const v = firingWave(r, deg);
            const on = r.pieces.find(([a, b]) => deg >= a && deg < b);
            // Supply current: v/R, or a constant 1 A with the sign of the pair that conducts.
            const i0 = load === 'r' ? ((on?.[2] ?? 0) * v) / 10 : (on?.[2] ?? 0);
            sum += v;
            sq += v * v;
            power += r.vm * Math.sin((deg * Math.PI) / 180) * i0;
            isq += i0 * i0;
          }
          expect(sum / n).toBeCloseTo(r.vdc, 1);
          expect(Math.sqrt(sq / n)).toBeCloseTo(r.vo, 0);
          if (r.pf !== null && alpha < 170) expect(power / n / (230 * Math.sqrt(isq / n))).toBeCloseTo(r.pf, 2);
        }
      }
  });

  it('beyond 90° the full bridge inverts, the semi-converter never does', () => {
    const r = run({ alpha: '120' });
    expect(r.inverting).toBe(true);
    expect(r.idc).toBeNull();
    expect(r.pf).toBeNull();
    expect(r.answer).toBe('The average output is −103.5 V at α = 120°. It is negative, so the bridge works as an inverter.');
    expect(run({ circuit: 'semi', alpha: '179' }).vdc).toBeGreaterThan(0);
    expect(run({ alpha: '90' }).inverting).toBe(false);
    expect(run({ alpha: '90' }).answer).toContain('The average output is 0 V');
  });

  it('with a resistor the full and the semi bridge behave alike', () => {
    const [a, b] = [run({ load: 'r' }), run({ load: 'r', circuit: 'semi' })];
    expect(a.vdc).toBe(b.vdc);
    expect(a.vo).toBe(b.vo);
    // At α = 0 this is the diode bridge: Vdc = 0.9 Vs and Vo = Vs.
    expect(run({ load: 'r', alpha: '0' }).vdc / 230).toBeCloseTo(0.9003, 4);
    expect(run({ load: 'r', alpha: '0' }).pf).toBeCloseTo(1, 10);
  });

  it('explains every mistake', () => {
    expect(error({ vrms: '0' })).toBe('The supply must be 1 to 100000 V RMS.');
    expect(error({ alpha: '180' })).toBe('The firing angle must be 0° or more and below 180°.');
    expect(error({ r: '' })).toBe('The resistance must be 0.01 to 1000000 Ω.');
    expect(error({ circuit: 'half' })).toContain('The half-wave circuit is worked out for a resistor only.');
  });
});
