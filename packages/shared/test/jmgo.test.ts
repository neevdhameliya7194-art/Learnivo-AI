import { describe, expect, it } from 'vitest';
import { NTDS_GAPS, goLogLik, jmLogLik, parseJmgo, showJmgo, solveJmgo, type JmgoModel } from '../src/jmgo';

const solve = (model: JmgoModel, gaps: string, mission = '10') => solveJmgo(parseJmgo(model, gaps, mission).values!);

describe('Jelinski–Moranda and Goel–Okumoto', () => {
  it('reproduces the published NTDS estimates', () => {
    const jm = solve('jm', NTDS_GAPS);
    expect(jm.N!).toBeCloseTo(31.216, 2);
    expect(jm.phi!).toBeCloseTo(0.006849, 5);
    expect(jm.answer).toBe('About 31.22 faults at the start (N), so about 5.216 are left; the next failure is expected after 27.99 time units.');
    expect(jm.lines[1]).toBe('Growth test: Σ(i − 1)xᵢ / Σxᵢ = 4008/250 = 16.03, which must exceed (n − 1)/2 = 12.5.');
    expect(jm.reliability!).toBeCloseTo(Math.exp(-10 * jm.rate!), 12);
    const go = solve('go', NTDS_GAPS);
    expect(go.a!).toBeCloseTo(33.99, 2);
    expect(go.b!).toBeCloseTo(0.00579, 5);
    expect(go.answer).toBe('About 33.99 failures expected in all (a), so about 7.994 are still to come; the failure intensity is now 0.04628 per time unit.');
    // m(T) equals the number of failures seen at the MLE.
    expect(go.fitted[go.n - 1]!).toBeCloseTo(26, 9);
  });

  it('finds the maximum of the likelihood on random growing data', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let tested = 0;
    for (let trial = 0; trial < 300 && tested < 120; trial++) {
      // Simulate J–M with a random N and φ, keep the data sets that show growth.
      const N0 = 8 + Math.floor(rnd() * 20);
      const phi0 = 0.002 + rnd() * 0.05;
      const n = 3 + Math.floor(rnd() * Math.min(20, N0 - 3));
      const gaps = Array.from({ length: n }, (_, i) => Math.max(0.01, Number((-Math.log(1 - rnd()) / (phi0 * (N0 - i))).toFixed(2))));
      const text = gaps.join(' ');
      for (const model of ['jm', 'go'] as const) {
        const r = solve(model, text);
        if (!r.growth) {
          expect(r.N ?? r.a).toBeNull();
          continue;
        }
        tested++;
        if (model === 'jm') {
          const L = jmLogLik(gaps, r.N!, r.phi!);
          for (const [dN, dp] of [[0.01, 0], [-0.01, 0], [0, 1e-4], [0, -1e-4], [0.05, 0.0002], [-0.05, -0.0002]] as const) {
            const N = r.N! + dN * r.N!;
            const p = r.phi! * (1 + dp * 50);
            if (N > n - 1) expect(jmLogLik(gaps, N, p)).toBeLessThanOrEqual(L + 1e-9);
          }
          // Profile likelihood on a grid: nothing beats the estimate.
          const W = gaps.reduce((s, x, i) => s + i * x, 0);
          for (let k = 1; k <= 60; k++) {
            const N = n - 1 + 0.001 + (k * k) / 10;
            expect(jmLogLik(gaps, N, n / (N * r.total - W))).toBeLessThanOrEqual(L + 1e-9);
          }
        } else {
          const L = goLogLik(r.times, r.a!, r.b!);
          for (let k = -20; k <= 20; k++) {
            const b = r.b! * Math.exp(k / 10);
            const a = r.n / (1 - Math.exp(-b * r.total));
            expect(goLogLik(r.times, a, b)).toBeLessThanOrEqual(L + 1e-9);
            expect(goLogLik(r.times, r.a! * (1 + k / 100), r.b!)).toBeLessThanOrEqual(L + 1e-9);
          }
        }
      }
    }
    expect(tested).toBeGreaterThan(60);
  });

  it('says when there is no reliability growth', () => {
    const jm = solve('jm', '30 25 20 22 18 15');
    expect(jm.growth).toBe(false);
    expect(jm.answer).toBe('No reliability growth: the times between failures do not lengthen enough (2.138 ≤ 2.5), so the Jelinski–Moranda estimate of N is infinite.');
    const go = solve('go', '30 25 20 22 18 15');
    expect(go.answer).toBe('No reliability growth: failures are not slowing down (mean failure time 83.67 ≥ 65), so the Goel–Okumoto estimate of a is infinite.');
    // Equal gaps sit exactly on the J–M boundary: no finite N.
    expect(solve('jm', '5 5 5 5').growth).toBe(false);
  });

  it('shows numbers', () => {
    expect(showJmgo(31.21587)).toBe('31.22');
    expect(showJmgo(-0.5)).toBe('−0.5');
    expect(showJmgo(0.00001234)).toBe('1.234 × 10^−5');
    expect(showJmgo(0)).toBe('0');
  });

  it('explains every mistake', () => {
    const e = (g: string, m = '10') => parseJmgo('jm', g, m).error;
    expect(e('5 6')).toBe('Type at least 3 times between failures, separated by spaces.');
    expect(e(Array(41).fill('3').join(' '))).toBe('Use 40 times between failures or fewer.');
    expect(e('5 x 6')).toBe('"x" is not a time. Use positive numbers such as 7 or 12.5.');
    expect(e('5 -2 6')).toBe('"-2" is not a time. Use positive numbers such as 7 or 12.5.');
    expect(e('5 0 6')).toBe('Every time between failures must be more than 0.');
    expect(e('5 2000000 6')).toBe('2000000 is too large. Use times up to 1,000,000.');
    expect(e('5 6 7', '0')).toBe('The mission time must be a number more than 0.');
    expect(e('5 6 7', 'abc')).toBe('The mission time must be a number more than 0.');
    expect(e('5 6 7', '2000000')).toBe('The mission time is too large. Use up to 1,000,000.');
  });
});
