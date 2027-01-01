import { describe, expect, it } from 'vitest';
import { SPECLEAK_EXAMPLES, SPECLEAK_WINDOWS, parseSpecLeak, solveSpecLeak, specLeakWeights, type SpecLeakFields } from '../src/specleak';

const base = SPECLEAK_EXAMPLES[0]!.fields;
const run = (f: Partial<SpecLeakFields> = {}) => {
  const p = parseSpecLeak({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSpecLeak(p.values);
};
const err = (f: Partial<SpecLeakFields>) => parseSpecLeak({ ...base, ...f }).error;
let seed = 91;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

describe('Spectral leakage', () => {
  it('tones exactly on bins do not leak', () => {
    const r = run({ f1: '1000' });
    expect(r.spacing).toBe(100);
    expect(r.reading).toBeCloseTo(0, 9);
    expect(r.own).toBeCloseTo(-40, 9);
    expect(r.answer).toBe('In bin 18 the weak tone gives −40 dB and the strong one leaks below −120 dB: nothing hides the weak tone.');
    r.levels.forEach((v, k) => { if (k !== 10 && k !== 18) expect(v).toBe(-120); });
  });

  it('a Hann window spreads a tone on a bin over exactly three bins, the outer two at half height', () => {
    const r = run({ f1: '1000', level: '-80', window: 'hann' });
    expect(r.levels[9]).toBeCloseTo(-6.02, 2);
    expect(r.levels[10]).toBeCloseTo(0, 3);
    expect(r.levels[11]).toBeCloseTo(-6.02, 2);
    expect(r.levels[13]).toBe(-120);
  });

  it('halfway between bins the reading is low by the known 3.9, 1.4, 1.8 and 1.1 dB', () => {
    const r = run({ n: 128, rate: '12800', f1: '3050', f2: '5000' });
    [-3.92, -1.42, -1.75, -1.1].forEach((v, i) => expect(Math.abs(r.rows[i]!.reading - v)).toBeLessThan(0.06));
  });

  it('agrees with the closed formula for the sum of a rotating number', () => {
    // A cosine is two rotating numbers; each gives a geometric series. A window adds shifted copies.
    for (let t = 0; t < 200; t++) {
      const n = ([32, 64, 128] as const)[t % 3]!;
      const q = SPECLEAK_WINDOWS[t % 4]!;
      const [a, b] = [2 + rnd() * (n / 2 - 4), 2 + rnd() * (n / 2 - 4)];
      if (Math.round(a) === Math.round(b)) continue;
      const r = solveSpecLeak({ rate: n, n, f1: a, f2: b, level: -20, window: q.id });
      const series = (d: number): [number, number] => {
        const s = Math.sin((Math.PI * d) / n);
        const m = Math.abs(s) < 1e-12 ? n : Math.sin(Math.PI * d) / s;
        const p = (Math.PI * d * (n - 1)) / n;
        return [m * Math.cos(p), m * Math.sin(p)];
      };
      let [re, im] = [0, 0];
      q.terms.forEach((w, k) => {
        for (const shift of k ? [k, -k] : [0]) for (const f of [a, -a]) {
          const [u, v] = series(f - r.bin2 + shift);
          const g = ((k % 2 ? -w : w) * (k ? 0.5 : 1)) / 2;
          re += g * u;
          im += g * v;
        }
      });
      const db = 20 * Math.log10((2 * Math.hypot(re, im)) / (n * q.terms[0]!));
      expect(r.leak).toBeCloseTo(Math.max(-120, db), 5);
    }
  });

  it('the windows add up to N times their first term and touch 0 where they should', () => {
    for (const q of SPECLEAK_WINDOWS) {
      const w = specLeakWeights(q.id, 64);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(64 * q.terms[0]!, 9);
      expect(w[32]).toBeCloseTo(1, 12);
    }
    expect(specLeakWeights('hann', 64)[0]).toBeCloseTo(0, 12);
    expect(specLeakWeights('hamming', 64)[0]).toBeCloseTo(0.08, 12);
  });

  it('a window uncovers the weak tone', () => {
    expect(run().verdict).toBe('hidden');
    expect(run({ window: 'hann' }).verdict).toBe('clear');
    // Close together, a wide main lobe does harm.
    const near = { f1: '1000', f2: '1200', level: '-20' };
    expect(run(near).verdict).toBe('clear');
    const wide = run({ ...near, window: 'blackman' });
    // Two bins away the Blackman window still lets through 0.04 / 0.42 of the strong tone.
    expect(wide.leak).toBeCloseTo(20 * Math.log10(0.04 / 0.42), 6);
    expect(wide.verdict).toBe('doubtful');
  });

  it('clear mistakes', () => {
    expect(err({ rate: '0' })).toBe('The sampling rate must be a number from 1 to 1000000 Hz.');
    expect(err({ f2: '4000' })).toBe('The weak tone must lie between 100 and 3100 Hz here (one bin away from 0 and from half the sampling rate).');
    expect(err({ level: '5' })).toBe('The level of the weak tone must be from −80 to 0 dB.');
    expect(err({ f2: '1060' })).toBe('Both tones fall into the same bin, so they cannot be told apart. Use more samples or move one.');
  });
});
