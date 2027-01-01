import { describe, expect, it } from 'vitest';
import { dct, parseDct, solveDct } from '../src/dct';

const base = { samples: '52, 55, 61, 66, 70, 61, 64, 73', step: '10' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseDct({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveDct(p.values);
};
const error = (f: Partial<typeof base>) => parseDct({ ...base, ...f }).error;

describe('Discrete cosine transform', () => {
  it('known transforms', () => {
    // Four samples by hand: cos(π/8) = 0.92388, cos(3π/8) = 0.38268.
    const c = dct([1, 2, 3, 4]);
    expect(c[0]).toBeCloseTo(5, 12);
    expect(c[1]).toBeCloseTo(Math.SQRT1_2 * (-3 * 0.9238795325 - 0.3826834324), 9);
    expect(c[2]).toBeCloseTo(0, 12);
    // A flat signal has only its average; X[0] = √n × average.
    const flat = run({ samples: '7 7 7 7', step: '1' });
    expect(flat.coefficients).toEqual([14, 0, 0, 0]);
    expect(flat.answer).toBe('1 of the 4 coefficients is left. The rebuilt signal is exact.');
  });

  it('a cosine of the set gives a single coefficient', () => {
    for (let k = 1; k < 8; k++) {
      const wave = Array.from({ length: 8 }, (_, t) => 10 * Math.cos(((2 * t + 1) * k * Math.PI) / 16));
      const c = dct(wave);
      c.forEach((v, i) => expect(v).toBeCloseTo(i === k ? 20 : 0, 10));
    }
  });

  it('against the Fourier transform of the mirrored signal, energy kept, and rebuilt: 500 random signals', () => {
    let s = 21;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 500; k++) {
      const n = 2 + Math.floor(rand() * 7);
      const samples = Array.from({ length: n }, () => Math.round(rand() * 400 - 200) || 1);
      const step = [0.01, 1, 7.5, 40][k % 4]!;
      const r = run({ samples: samples.join(' '), step: String(step) });
      // The signal followed by its mirror image has a Fourier transform that gives the DCT.
      const twice = [...samples, ...[...samples].reverse()];
      r.coefficients.forEach((v, m) => {
        let [re, im] = [0, 0];
        twice.forEach((x, t) => {
          re += x * Math.cos((-2 * Math.PI * m * t) / (2 * n));
          im += x * Math.sin((-2 * Math.PI * m * t) / (2 * n));
        });
        const turned = re * Math.cos((Math.PI * m) / (2 * n)) + im * Math.sin((Math.PI * m) / (2 * n));
        expect(v).toBeCloseTo((turned / 2) * Math.sqrt((m ? 2 : 1) / n), 6);
      });
      expect(r.coefficients.reduce((a, x) => a + x * x, 0)).toBeCloseTo(samples.reduce((a, x) => a + x * x, 0), 5);
      // The error in the samples equals the error in the coefficients, at most half a step each.
      expect(r.rms).toBeCloseTo(Math.sqrt(r.used.reduce((a, x, i) => a + (x - r.coefficients[i]!) ** 2, 0) / n), 6);
      expect(r.rms).toBeLessThanOrEqual(step / 2 + 1e-9);
      r.used.forEach((x, i) => expect(Math.abs(x - r.coefficients[i]!)).toBeLessThanOrEqual(step / 2 + 1e-9));
      expect(r.frames).toHaveLength(r.kept + 1);
    }
  });

  it('rounds halves the same way on both sides, and may keep nothing', () => {
    expect(run({ samples: '5 5 5 5', step: '4' }).levels[0]).toBe(3);
    expect(run({ samples: '-5 -5 -5 -5', step: '4' }).levels[0]).toBe(-3);
    const none = run({ samples: '1 2 1 2', step: '1000' });
    expect(none.answer).toBe('0 of the 4 coefficients are left. The rebuilt signal is off by 1.581 (root mean square).');
    expect(none.levels.every((x) => Object.is(x, 0))).toBe(true);
  });

  it('mistakes', () => {
    expect(error({ samples: '5' })).toBe('Give 2 to 8 samples from −1000 to 1000, such as 52, 55, 61, 66.');
    expect(error({ samples: '1 2 x' })).toBe('Give 2 to 8 samples from −1000 to 1000, such as 52, 55, 61, 66.');
    expect(error({ samples: '0 0 0' })).toBe('Every sample is 0, so there is nothing to transform.');
    expect(error({ step: '0' })).toBe('The step size must be from 0.01 to 1000.');
    expect(error({ step: '' })).toBe('The step size must be from 0.01 to 1000.');
  });
});
