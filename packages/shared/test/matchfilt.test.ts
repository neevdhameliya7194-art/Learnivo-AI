import { describe, expect, it } from 'vitest';
import { parseMatchFilt, solveMatchFilt } from '../src/matchfilt';

const run = (...a: Parameters<typeof parseMatchFilt>) => {
  const p = parseMatchFilt(...a);
  if (!p.values) throw new Error(p.error);
  return solveMatchFilt(p.values);
};
let seed = 5;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());

describe('Matched filter', () => {
  it('worked by hand: a short pulse, its filter, peak and SNR', () => {
    const r = run('1 2 -1', '0 0 1 2 -1 0', '0.5', '1 1 1');
    expect(r.h).toEqual([-1, 2, 1]);
    expect(r.energy).toBe(6);
    // y = r * h: 0, 0, −1, 0, 6, 0
    expect(r.steps.map((x) => x.y)).toEqual([0, 0, -1, 0, 6, 0]);
    expect([r.peak, r.start, r.found]).toEqual([4, 2, true]);
    expect(r.snr).toBe(24);
    // Flat filter: (1 + 2 − 1)² / (0.25 × 3) = 5.333
    expect(r.other!.snr).toBeCloseTo(16 / 3, 9);
    expect(r.answer).toBe('The pulse starts at sample 2: the output peaks at n = 4 with 6. The best possible SNR is 24 (13.8 dB).');
  });

  it('Barker codes have side values of at most 1/N', () => {
    expect(run('1 1 1 -1 -1 1 -1', '0 0 0 0 0 0 0', '1', '').sidelobe).toBeCloseTo(1 / 7, 12);
    expect(run('1 1 1 1 1 -1 -1 1 1 -1 1 -1 1', Array(13).fill('0').join(' '), '1', '').sidelobe).toBeCloseTo(1 / 13, 12);
    expect(run('1 1 1 1', '0 0 0 0', '1', '').sidelobe).toBe(0.75);
  });

  it('no filter beats E/σ², and a clean pulse is found wherever it starts (500 random pulses)', () => {
    for (let t = 0; t < 500; t++) {
      const n = 2 + Math.floor(rnd() * 7);
      const f = (k: number) => Array.from({ length: k }, () => (rnd() * 6 - 3).toFixed(2));
      const pulse = f(n);
      const at = Math.floor(rnd() * 10);
      const rec = [...Array(at).fill('0'), ...pulse, ...Array(Math.floor(rnd() * 8)).fill('0')];
      const r = run(pulse.join(' '), rec.join(' '), '0.7', f(n).join(' '));
      expect(r.other!.snr).toBeLessThanOrEqual(r.snr * (1 + 1e-9));
      expect(r.start).toBe(at);
      expect(r.steps[r.peak]!.y).toBeCloseTo(r.energy, 9);
      // The same sum as an ordinary convolution with h.
      const c = r.input.received.map((_, i) => r.h.reduce((x, v, k) => x + (i - k >= 0 ? v * r.input.received[i - k]! : 0), 0));
      c.forEach((v, i) => expect(r.steps[i]!.y).toBeCloseTo(v, 9));
      // A multiple of the matched filter loses nothing.
      expect(run(pulse.join(' '), rec.join(' '), '0.7', r.h.map((v) => (v * 2).toFixed(2)).join(' ')).other!.lossDb).toBeCloseTo(0, 6);
    }
  });

  it('the measured signal-to-noise ratio of 40,000 noisy pulses agrees with the formula', () => {
    const r = run('1 2 -1', '0 0 0', '0.5', '1 1 1');
    for (const [h, snr] of [[r.h, r.snr], [[1, 1, 1], r.other!.snr]] as const) {
      let [sum, sq] = [0, 0];
      const n = 40000;
      for (let k = 0; k < n; k++) {
        const x = [1, 2, -1].map((v) => v + 0.5 * gauss());
        const y = h.reduce((q, v, i) => q + v * x[2 - i]!, 0);
        sum += y;
        sq += y * y;
      }
      const mean = sum / n;
      expect(mean ** 2 / (sq / n - mean ** 2) / snr).toBeGreaterThan(0.96);
      expect(mean ** 2 / (sq / n - mean ** 2) / snr).toBeLessThan(1.04);
    }
  });

  it('says when nothing is there', () => {
    expect(run('1 1', '0.1 -0.2 0.1 0', '1', '').answer).toBe('No pulse found: the largest output is 0.1, not above half of E = 2. The best possible SNR is 2 (3.01 dB).');
    expect(run('1 1', '0 0', '1', '1 -1').lines.at(-1)).toBe('The other filter gives 0 at that moment, so it does not see the pulse at all.');
  });

  it('clear mistakes', () => {
    expect(parseMatchFilt('1 x', '1 1', '1', '').error).toBe('Pulse: "x" is not a number.');
    expect(parseMatchFilt('1', '1 1', '1', '').error).toBe('Pulse: give 2 to 13 values.');
    expect(parseMatchFilt('0 0', '1 1', '1', '').error).toBe('Pulse: at least one value must differ from 0.');
    expect(parseMatchFilt('1 1 1', '1 1', '1', '').error).toBe('Received: give 3 to 30 values.');
    expect(parseMatchFilt('1 1', '1 200', '1', '').error).toBe('Received: values can go from −100 to 100.');
    expect(parseMatchFilt('1 1', '1 1', '0', '').error).toBe('The noise level σ must be 0.001 to 1000.');
    expect(parseMatchFilt('1 1', '1 1', '1', '1').error).toBe('Other filter: give 2 values, as many as the pulse has.');
    expect(parseMatchFilt('1 1', '1 1', '1', '0 0').error).toBe('Other filter: at least one value must differ from 0.');
  });
});
