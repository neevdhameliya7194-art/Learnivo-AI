import { describe, expect, it } from 'vitest';
import { burstPredictions, fmtBurstPred, parseBurstPred, solveBurstPred } from '../src/burstpred';

const solve = (alpha: number, tau0: number, bursts: number[]) => solveBurstPred({ alpha, tau0, bursts });

describe('CPU burst prediction by exponential averaging', () => {
  it('textbook: α = 1/2, τ(1) = 10, bursts 6 4 6 4 13 13 13 give 10 8 6 6 5 9 11 12', () => {
    const r = solve(0.5, 10, [6, 4, 6, 4, 13, 13, 13]);
    expect(r.rows.map((x) => x.tau)).toEqual([10, 8, 6, 6, 5, 9, 11]);
    expect(r.nextPrediction).toBe(12);
    expect(r.rows.map((x) => x.error)).toEqual([-4, -4, 0, -2, 8, 4, 2]);
    expect(r.mae).toBeCloseTo(24 / 7, 12);
    expect(r.answer).toBe(
      'With α = 0.5 and a first guess τ(1) = 10 ms, the next CPU burst is predicted to be 12 ms. τ(8) = α·t(7) + (1 − α)·τ(7) = 0.5 × 13 + 0.5 × 11 = 12 ms. Over the 7 measured bursts the mean absolute error is 3.429 ms; of α = 0, 0.1, …, 1 the smallest error, 2.714 ms, comes with α = 1.',
    );
  });

  it('the unrolled weights reproduce the prediction and sum to 1 (random inputs)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 200; k++) {
      const alpha = Math.round(rnd() * 100) / 100;
      const tau0 = 1 + Math.floor(rnd() * 30);
      const bursts = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => 1 + Math.floor(rnd() * 40));
      const r = solve(alpha, tau0, bursts);
      const sum = r.weights.reduce((s, w) => s + w.weight, 0);
      const dot = r.weights.reduce((s, w) => s + w.weight * w.value, 0);
      expect(sum).toBeCloseTo(1, 10);
      expect(dot).toBeCloseTo(r.nextPrediction, 8);
      expect(r.weights).toHaveLength(bursts.length + 1);
    }
  });

  it('α = 0 never moves from τ(1) and α = 1 copies the last burst', () => {
    const a0 = solve(0, 10, [6, 4, 20]);
    expect(burstPredictions(0, 10, [6, 4, 20])).toEqual([10, 10, 10, 10]);
    expect(a0.answer).toContain('α = 0 ignores every burst, so every prediction stays at τ(1) = 10 ms.');
    const a1 = solve(1, 10, [6, 4, 20]);
    expect(a1.rows.map((x) => x.tau)).toEqual([10, 6, 4]);
    expect(a1.nextPrediction).toBe(20);
    expect(a1.answer).toContain('α = 1 trusts only the last burst, so the next prediction is simply t(3) = 20 ms.');
  });

  it('the α sweep has 11 entries and the best α has the smallest error', () => {
    const r = solve(0.5, 10, [6, 4, 6, 4, 13, 13, 13]);
    expect(r.sweep.map((s) => s.alpha)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
    for (const s of r.sweep) expect(r.bestMae).toBeLessThanOrEqual(s.mae + 1e-12);
    expect(r.sweep[5]!.mae).toBeCloseTo(r.mae, 12);
    expect(r.bestAlpha).toBe(1);
    expect(r.bestMae).toBeCloseTo(19 / 7, 12);
    // Constant bursts equal to the first guess: every α is perfect, the first (0) is reported.
    const c = solve(0.3, 5, [5, 5, 5]);
    expect(c.mae).toBe(0);
    expect(c.bestAlpha).toBe(0);
  });

  it('one burst', () => {
    const r = solve(0.25, 8, [12]);
    expect(r.nextPrediction).toBe(9);
    expect(r.answer).toContain('Over the 1 measured burst the mean absolute error is 4 ms;');
  });

  it('parses and rejects bad input with friendly messages', () => {
    expect(parseBurstPred('0.5', '10', '6, 4; 6  4').values).toEqual({ alpha: 0.5, tau0: 10, bursts: [6, 4, 6, 4] });
    expect(parseBurstPred('1.5', '10', '6').error).toBe('α is a number from 0 to 1, such as 0.5.');
    expect(parseBurstPred('', '10', '6').error).toBe('α is a number from 0 to 1, such as 0.5.');
    expect(parseBurstPred('0.5', '-1', '6').error).toBe('The first guess τ(1) is a number of milliseconds from 0 to 10000.');
    expect(parseBurstPred('0.5', '', '6').error).toBe('The first guess τ(1) is a number of milliseconds from 0 to 10000.');
    expect(parseBurstPred('0.5', '10', '  ').error).toBe('Type the measured burst lengths, such as 6 4 6 4 13 13 13.');
    expect(parseBurstPred('0.5', '10', Array(21).fill('3').join(' ')).error).toBe('Use at most 20 bursts.');
    expect(parseBurstPred('0.5', '10', '6 0').error).toBe('"0" is not a burst length. Each burst is a number of milliseconds above 0 and at most 10000.');
    expect(parseBurstPred('0.5', '10', '6 x').error).toBe('"x" is not a burst length. Each burst is a number of milliseconds above 0 and at most 10000.');
  });

  it('formats with 4 significant figures and a proper minus sign', () => {
    expect(fmtBurstPred(-4)).toBe('−4');
    expect(fmtBurstPred(3.428571)).toBe('3.429');
    expect(fmtBurstPred(1e-12)).toBe('0');
  });
});
