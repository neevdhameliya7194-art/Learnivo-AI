import { describe, expect, it } from 'vitest';
import { FORECAST_LIMITS, forecastSeries, forecastSmooth, parseForecast, solveForecast, type ForecastMethod } from '../src/forecast';

const run = (data: string, method: ForecastMethod, param: string) => {
  const p = parseForecast(data, method, param);
  if (!p.values) throw new Error(p.error);
  return solveForecast(p.values);
};
const DEMAND = '120, 132, 128, 140, 136, 150, 145, 158';

describe('Forecasting: moving average and exponential smoothing', () => {
  it('hand-worked exponential smoothing: 10, 12, 14 with α = 0.5', () => {
    const r = run('10, 12, 14', 'ses', '0.5');
    expect(r.rows).toEqual([
      { period: 1, actual: 10, forecast: 10 },
      { period: 2, actual: 12, forecast: 10, error: 2 },
      { period: 3, actual: 14, forecast: 11, error: 3 },
    ]);
    expect(r.next).toBe(12.5);
    expect(r.from).toBe(2);
    expect(r.count).toBe(2);
    expect(r.mad).toBe(2.5);
    expect(r.mse).toBe(6.5);
    expect(r.bias).toBe(2.5);
    expect(r.mape).toBeCloseTo((100 * (2 / 12 + 3 / 14)) / 2, 10);
    expect(r.steps).toEqual([
      'F1 = A1 = 10 (the first forecast is set to the first actual value)',
      'F2 = 0.5 × 10 + 0.5 × 10 = 10',
      'F3 = 0.5 × 12 + 0.5 × 10 = 11',
      'F4 = 0.5 × 14 + 0.5 × 11 = 12.5',
      'MAD = sum of |actual − forecast| / periods scored = 5 / 2 = 2.5',
      'Bias (mean error) = 2.5: on average the forecasts run below the actual values.',
    ]);
    expect(r.answer).toBe('Exponential smoothing with α = 0.5 forecasts 12.5 for period 4. Scored on periods 2 to 3: MAD 2.5, MSE 6.5, MAPE 19.05%.');
  });

  it('hand-worked moving average: 10, 12, 14 with a window of 2', () => {
    const r = run('10 12 14', 'ma', '2');
    expect(r.rows).toEqual([
      { period: 1, actual: 10 },
      { period: 2, actual: 12 },
      { period: 3, actual: 14, forecast: 11, error: 3 },
    ]);
    expect(r.next).toBe(13);
    expect(r.options).toEqual([{ param: 2, mad: 3, mse: 9 }]);
    expect(r.steps).toEqual(['F3 = (10 + 12) / 2 = 11', 'F4 = (12 + 14) / 2 = 13', 'MAD = sum of |actual − forecast| / periods scored = 3 / 1 = 3', 'Bias (mean error) = 3: on average the forecasts run below the actual values.']);
    expect(r.answer).toBe('A 2-period moving average forecasts 13 for period 4. Scored on period 3: MAD 3, MSE 9, MAPE 21.43%.');
  });

  it('eight months of rising demand', () => {
    const s = run(DEMAND, 'ses', '0.3');
    expect(s.answer).toBe('Exponential smoothing with α = 0.3 forecasts 145 for period 9. Scored on periods 2 to 8: MAD 11.89, MSE 170, MAPE 8.26%.');
    expect(s.steps[4]).toBe('… and so on to F9 = 0.3 × 158 + 0.7 × 139.4 = 145');
    expect(s.bestParam).toBe(0.8);
    expect(s.options).toHaveLength(9);
    const m = run(DEMAND, 'ma', '3');
    expect(m.answer).toBe('A 3-period moving average forecasts 151 for period 9. Scored on periods 4 to 8: MAD 9.733, MSE 126.9, MAPE 6.57%.');
    expect(m.steps.slice(0, 3)).toEqual(['F4 = (120 + 132 + 128) / 3 = 126.7', 'F5 = (132 + 128 + 140) / 3 = 133.3', '… and so on to F9 = (150 + 145 + 158) / 3 = 151']);
    expect(m.options.map((o) => o.param)).toEqual([2, 3, 4, 5, 6]);
    expect(m.bestParam).toBe(2);
    expect(run(DEMAND, 'ses', '0.8').answer).toBe('Exponential smoothing with α = 0.8 forecasts 155.5 for period 9. Scored on periods 2 to 8: MAD 7.918, MSE 90.73, MAPE 5.503%.');
  });

  it('a steady series gives a zero error, and forecasts that run high are called so', () => {
    for (const [method, param] of [['ses', '0.4'], ['ma', '3']] as const) {
      const r = run('7 7 7 7 7', method, param);
      expect(r.next).toBeCloseTo(7, 12);
      expect(r.mad).toBeCloseTo(0, 12);
      expect(r.steps.at(-1)).toBe('Bias (mean error) = 0: the forecasts are neither high nor low on average.');
    }
    expect(run('30 20 10 5', 'ses', '0.5').steps.at(-1)).toBe('Bias (mean error) = −12.5: on average the forecasts run above the actual values.');
  });

  it('α = 1 is the naive forecast: next period equals this period', () => {
    const r = run('5 9 4 11 6', 'ses', '1');
    expect(r.rows.map((x) => x.forecast)).toEqual([5, 5, 9, 4, 11]);
    expect(r.next).toBe(6);
  });

  it('MAPE is left out when a scored actual value is 0, and kept when the zero is not scored', () => {
    const r = run('12, 9, 0, 15, 9, 11', 'ma', '2');
    expect(r.mape).toBeUndefined();
    expect(r.answer).toBe('A 2-period moving average forecasts 10 for period 7. Scored on periods 3 to 6: MAD 5.875, MSE 55.94.');
    expect(run('12, 0, 8, 15, 9, 11', 'ma', '2').mape).toBeCloseTo(33.8005, 3);
    expect(run('0, 4, 6', 'ses', '0.5').mape).toBeDefined();
  });

  it('random series agree with the closed form for smoothing and a plain mean for the moving average', () => {
    let seed = 20261224;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      const n = 3 + Math.floor(rnd() * 22);
      const data = Array.from({ length: n }, () => Math.floor(rnd() * 1000) / 4);
      const alpha = (1 + Math.floor(rnd() * 100)) / 100;
      const s = solveForecast({ data, method: 'ses', param: alpha });
      // F(n+1) = α Σ (1 − α)^j A(n − j) + (1 − α)^n A(1): weights that fall geometrically with age.
      let closed = Math.pow(1 - alpha, n) * data[0]!;
      for (let j = 0; j < n; j++) closed += alpha * Math.pow(1 - alpha, j) * data[n - 1 - j]!;
      expect(s.next).toBeCloseTo(closed, 6);
      const k = 2 + Math.floor(rnd() * (n - 2));
      const m = solveForecast({ data, method: 'ma', param: k });
      expect(m.next).toBeCloseTo(data.slice(n - k).reduce((a, b) => a + b, 0) / k, 9);
      for (const r of [s, m]) {
        expect(r.rows).toHaveLength(n);
        const scored = r.rows.filter((x) => x.error !== undefined);
        expect(scored).toHaveLength(r.count);
        expect(scored[0]!.period).toBe(r.from);
        for (const x of scored) expect(x.error).toBeCloseTo(x.actual - x.forecast!, 12);
        expect(r.mad).toBeCloseTo(scored.reduce((a, x) => a + Math.abs(x.error!), 0) / r.count, 9);
        expect(r.mse).toBeCloseTo(scored.reduce((a, x) => a + x.error! ** 2, 0) / r.count, 6);
        expect(r.bias).toBeCloseTo(scored.reduce((a, x) => a + x.error!, 0) / r.count, 9);
        expect(Math.abs(r.bias)).toBeLessThanOrEqual(r.mad + 1e-9);
        expect(r.mad * r.mad).toBeLessThanOrEqual(r.mse + 1e-6);
        const lowest = Math.min(...r.options.map((o) => o.mse));
        expect(r.options.find((o) => o.param === r.bestParam)!.mse).toBeCloseTo(lowest, 9);
      }
      // Every forecast lies between the smallest and largest actual value so far.
      const f = forecastSeries(data, 'ses', alpha);
      for (let t = 1; t <= n; t++) {
        expect(f[t]!).toBeGreaterThanOrEqual(Math.min(...data.slice(0, t)) - 1e-9);
        expect(f[t]!).toBeLessThanOrEqual(Math.max(...data.slice(0, t)) + 1e-9);
      }
    }
    expect(forecastSmooth(0.3, 132, 120)).toBeCloseTo(123.6, 12);
    expect(forecastSeries([1, 2, 3], 'ma', 2)).toEqual([undefined, undefined, 1.5, 2.5]);
  });

  it('every error message', () => {
    const e = (d: string, m: ForecastMethod, p: string) => parseForecast(d, m, p).error;
    expect(e('  ', 'ses', '0.3')).toBe('Type the actual values in order, such as 120, 132, 128, 140.');
    expect(e('120, abc, 128', 'ses', '0.3')).toBe('“abc” is not a number of 0 or more. Use values such as 120 or 13.5.');
    expect(e('120, -5, 128', 'ses', '0.3')).toBe('“-5” is not a number of 0 or more. Use values such as 120 or 13.5.');
    expect(e('120, 1000001, 128', 'ses', '0.3')).toBe(`Keep every value at ${FORECAST_LIMITS.maxValue} or less.`);
    expect(e('120, 132', 'ses', '0.3')).toBe('Use 3 to 24 values; you typed 2.');
    expect(e(Array.from({ length: 25 }, (_, i) => i).join(' '), 'ma', '3')).toBe('Use 3 to 24 values; you typed 25.');
    expect(e(DEMAND, 'ma', '0.3')).toBe('Type the window k as a whole number of periods, such as 3.');
    expect(e(DEMAND, 'ma', '')).toBe('Type the window k as a whole number of periods, such as 3.');
    expect(e(DEMAND, 'ma', '1')).toBe('With 8 values the window can be 2 to 7 periods.');
    expect(e(DEMAND, 'ma', '8')).toBe('With 8 values the window can be 2 to 7 periods.');
    expect(e(DEMAND, 'ses', 'a')).toBe('Type the smoothing constant α as a number, such as 0.3.');
    expect(e(DEMAND, 'ses', '0')).toBe('The smoothing constant α must be above 0 and at most 1.');
    expect(e(DEMAND, 'ses', '1.2')).toBe('The smoothing constant α must be above 0 and at most 1.');
    expect(parseForecast(' 1;2.5 ,.5\n4 ', 'ma', ' 3 ').values).toEqual({ data: [1, 2.5, 0.5, 4], method: 'ma', param: 3 });
  });
});
