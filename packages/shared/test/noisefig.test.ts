import { describe, expect, it } from 'vitest';
import { friisFactor, parseNoise, showNoise, solveNoise, type NoiseStage } from '../src/noisefig';

const run = (stages: string, bandwidth = '200', snr = '10') => {
  const p = parseNoise({ stages, bandwidth, snr });
  if (!p.values) throw new Error(p.error);
  return solveNoise(p.values);
};

describe('Noise figure of a receiver chain', () => {
  it('round ratios: F = 2 + 9/10 + 9/100 = 2.99', () => {
    const r = run('A 10 3.0103\nB 10 10\nC 20 10');
    expect(r.factor).toBeCloseTo(2 + 0.9 + 0.09, 5);
    expect(r.temperature).toBeCloseTo(290 * 1.99, 2);
    expect(r.parts.map((p) => p.adds).reduce((a, b) => a + b, 0)).toBeCloseTo(r.factor, 12);
  });

  it('a cable of 3 dB loss in front adds exactly its loss', () => {
    // A lossy part at 290 K has a noise figure equal to its loss.
    const alone = run('LNA 20 2');
    expect(run('Cable -3 3\nLNA 20 2').nf).toBeCloseTo(alone.nf + 3, 9);
  });

  it('noise floor is −174 dBm in 1 Hz, and the sensitivity adds NF and SNR', () => {
    const r = run('LNA 20 2', '0.001', '0');
    expect(r.floor).toBeCloseTo(-173.98, 2);
    expect(r.sensitivity).toBeCloseTo(r.floor + 2, 9);
    expect(run('LNA 20 2', '200', '10').floor).toBeCloseTo(-173.98 + 10 * Math.log10(200e3), 2);
  });

  it('agrees with noise power carried stage by stage, and the best order is sorted by noise measure', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const stages: NoiseStage[] = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => ({ name: `S${i}`, gain: 1 + rnd() * 25, nf: rnd() * 12 }));
      // Unit input noise; each stage amplifies what arrives and adds (F − 1)·G of its own.
      let [noise, gain] = [1, 1];
      for (const x of stages) {
        const [g, f] = [10 ** (x.gain / 10), 10 ** (x.nf / 10)];
        noise = noise * g + (f - 1) * g;
        gain *= g;
      }
      const r = solveNoise({ stages, bandwidth: 1, snr: 0 });
      expect(r.factor).toBeCloseTo(noise / gain, 8);
      // Haus and Adler: with gains above 1, the smallest (F − 1)/(1 − 1/G) goes first.
      const measure = (x: NoiseStage) => (10 ** (x.nf / 10) - 1) / (1 - 10 ** (-x.gain / 10));
      const sorted = [...stages].sort((a, b) => measure(a) - measure(b));
      expect(r.best.nf).toBeCloseTo(10 * Math.log10(friisFactor(sorted)), 8);
      expect(r.best.nf).toBeLessThanOrEqual(r.nf + 1e-9);
    }
  });

  it('shows numbers and explains mistakes', () => {
    expect(showNoise(-120.4567)).toBe('−120.5');
    expect(showNoise(0.0000123)).toBe('1.23 × 10⁻⁵');
    expect(showNoise(31622776)).toBe('3.162 × 10⁷');
    expect(run('Ideal 10 0').lines[3]).toBe('No stage adds any noise.');
    const e = (stages: string, b = '200', q = '10') => parseNoise({ stages, bandwidth: b, snr: q }).error;
    expect(e('')).toBe('Type 1 to 6 stages, one on each line: name, gain in dB, noise figure in dB.');
    expect(e('LNA 15')).toBe('Stage 1 needs a name of one word, a gain and a noise figure, like LNA 15 1.5.');
    expect(e('Verylongname 1 1')).toBe('Keep the name of stage 1 to 10 letters.');
    expect(e('A 1 1\nA 2 2')).toBe('The name A is used twice. Give each stage its own name.');
    expect(e('A 61 1')).toBe('The gain of A must be from −60 to 60 dB.');
    expect(e('A 1 -1')).toBe('The noise figure of A must be from 0 to 40 dB. No real stage removes noise.');
    expect(e('A 1 1', '0')).toBe('The bandwidth must be above 0 and at most 10000000 kHz.');
    expect(e('A 1 1', '1', '99')).toBe('The signal-to-noise ratio must be from −60 to 60 dB.');
  });
});
