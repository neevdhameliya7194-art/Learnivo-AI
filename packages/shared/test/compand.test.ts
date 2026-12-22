import { describe, expect, it } from 'vitest';
import { compandCompress, compandExpand, parseCompand, solveCompand, type CompandLaw } from '../src/compand';

const run = (law: CompandLaw, k: string, bits: string, peak: string, sample: string) => {
  const p = parseCompand(law, { k, bits, peak, sample });
  if (!p.values) throw new Error(p.error);
  return solveCompand(p.values);
};

describe('Companding', () => {
  it('textbook points of the two curves', () => {
    expect(compandCompress('mu', 255, 0.1)).toBeCloseTo(Math.log(26.5) / Math.log(256), 12);
    expect(compandCompress('mu', 255, 0.01)).toBeCloseTo(0.2285, 4);
    expect(compandCompress('a', 87.6, 1 / 87.6)).toBeCloseTo(1 / (1 + Math.log(87.6)), 12);
    for (const law of ['mu', 'a'] as const) {
      const k = law === 'mu' ? 255 : 87.6;
      expect(compandCompress(law, k, 0)).toBe(0);
      expect(compandCompress(law, k, 1)).toBeCloseTo(1, 12);
      expect(compandCompress(law, k, -0.3)).toBe(-compandCompress(law, k, 0.3));
      for (let x = -1; x <= 1; x += 0.013) expect(compandExpand(law, k, compandCompress(law, k, x))).toBeCloseTo(x, 12);
    }
  });

  it('the known gains and the flat SNR of 8-bit telephone PCM', () => {
    const mu = run('mu', '255', '8', '1', '0.01');
    expect(mu.gain).toBeCloseTo(33.25, 2);
    expect(run('a', '87.6', '8', '1', '0.01').gain).toBeCloseTo(24.1, 1);
    // SNR ≈ 6.02n + 4.77 − 20 log ln(1 + μ) = 38 dB over a wide range of levels.
    const flat = 6.02 * 8 + 4.77 - 20 * Math.log10(Math.log(256));
    for (const q of mu.snr) if (q.level >= -30 && q.level <= -4) expect(Math.abs(q.companded - flat)).toBeLessThan(1.5);
    // Equal steps: 6.02n + 1.76 at full load, 1 dB lost for each dB of level.
    const at = (level: number) => mu.snr.find((q) => q.level === level)!;
    expect(at(0).uniform).toBeCloseTo(6.02 * 8 + 1.76, 0);
    expect(at(-20).uniform).toBeCloseTo(6.02 * 8 + 1.76 - 20, 0);
    expect(at(-40).companded).toBeGreaterThan(at(-40).uniform + 15);
    expect(at(0).companded).toBeLessThan(at(0).uniform);
  });

  it('the rebuilt sample is in the right step, on random samples', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let t = 0; t < 150; t++) {
      const law = rnd() < 0.5 ? 'mu' : 'a';
      const peak = 0.5 + 10 * rnd();
      const sample = (2 * rnd() - 1) * peak;
      const r = solveCompand({ law, k: 1 + 300 * rnd(), bits: 2 + Math.floor(rnd() * 11), peak, sample });
      expect(Math.abs(r.uniform.error)).toBeLessThanOrEqual(r.uniform.step / 2 + 1e-12);
      expect(Math.abs(r.companded.error)).toBeLessThanOrEqual(r.companded.step + 1e-12);
      expect(r.uniform.step).toBeCloseTo((2 * peak) / 2 ** r.input.bits, 10);
      // The sample lies in the step it was given.
      const lo = compandExpand(law, r.input.k, -1 + (2 * r.companded.level) / 2 ** r.input.bits) * peak;
      expect(sample).toBeGreaterThanOrEqual(lo - 1e-9);
      expect(sample).toBeLessThanOrEqual(lo + r.companded.step + 1e-9);
    }
  });

  it('A = 1 is no companding at all', () => {
    const r = run('a', '1', '4', '1', '0.3');
    expect(r.gain).toBe(0);
    expect(r.companded.out).toBeCloseTo(r.uniform.out, 12);
  });

  it('clear mistakes', () => {
    const e = (law: CompandLaw, k: string, bits: string, peak: string, sample: string) => parseCompand(law, { k, bits, peak, sample }).error;
    expect(e('mu', '0', '8', '1', '0')).toBe('μ must be a number from 1 to 1000.');
    expect(e('a', '', '8', '1', '0')).toBe('A must be a number from 1 to 1000.');
    expect(e('mu', '255', '20', '1', '0')).toBe('Use 2 to 14 bits per sample.');
    expect(e('mu', '255', '8', '0', '0')).toBe('The peak voltage must be a number from 0.001 to 1000 V.');
    expect(e('mu', '255', '8', '1', 'loud')).toBe('The sample must be a number of volts.');
    expect(e('mu', '255', '8', '1', '-2')).toBe('The sample must lie between −1 and 1 V, or it would be clipped.');
  });
});
