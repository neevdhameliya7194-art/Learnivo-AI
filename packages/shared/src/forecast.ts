/**
 * Time-series forecasting with the two first methods every course teaches:
 *   simple moving average      F(t+1) = (A(t) + A(t−1) + … + A(t−k+1)) / k
 *   exponential smoothing      F(t+1) = α·A(t) + (1 − α)·F(t), with F(1) = A(1)
 * and the usual error measures (bias, MAD, MSE, MAPE). Deterministic, no AI.
 */

export const FORECAST_LIMITS = { minPoints: 3, maxPoints: 24, maxValue: 1000000 } as const;

export type ForecastMethod = 'ma' | 'ses';

export interface ForecastInput {
  /** Actual values, period 1 first. */
  data: number[];
  method: ForecastMethod;
  /** Window k for a moving average, smoothing constant α for exponential smoothing. */
  param: number;
}

export interface ForecastRow {
  period: number;
  actual: number;
  /** Absent for the periods a moving average cannot forecast yet. */
  forecast?: number;
  /** actual − forecast, for the periods that are scored. */
  error?: number;
}

export interface ForecastOption {
  param: number;
  mad: number;
  mse: number;
}

export interface ForecastResult {
  input: ForecastInput;
  rows: ForecastRow[];
  /** Forecast for the period after the last actual value. */
  next: number;
  /** First period that is scored. */
  from: number;
  /** Number of scored periods. */
  count: number;
  /** Mean error (actual − forecast): above 0 means the forecasts run low. */
  bias: number;
  mad: number;
  mse: number;
  /** Mean absolute percentage error; absent when a scored actual value is 0. */
  mape?: number;
  /** The same method with other settings, for comparison. */
  options: ForecastOption[];
  /** Setting in `options` with the lowest MSE (the first one on a tie). */
  bestParam: number;
  steps: string[];
  answer: string;
}

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');

/** One step of exponential smoothing: the next forecast from this period's actual value and forecast. */
export function forecastSmooth(alpha: number, actual: number, forecast: number): number {
  return alpha * actual + (1 - alpha) * forecast;
}

/** Forecasts for periods 1 to n + 1 (index 0 is period 1); undefined where the method has none. */
export function forecastSeries(data: number[], method: ForecastMethod, param: number): (number | undefined)[] {
  const out: (number | undefined)[] = [];
  if (method === 'ses') {
    out.push(data[0]!);
    for (let t = 0; t < data.length; t++) out.push(forecastSmooth(param, data[t]!, out[t]!));
    return out;
  }
  for (let t = 0; t <= data.length; t++) {
    if (t < param) out.push(undefined);
    else {
      let sum = 0;
      for (let j = t - param; j < t; j++) sum += data[j]!;
      out.push(sum / param);
    }
  }
  return out;
}

function score(data: number[], method: ForecastMethod, param: number) {
  const f = forecastSeries(data, method, param);
  const from = method === 'ses' ? 2 : param + 1;
  let sum = 0;
  let abs = 0;
  let sq = 0;
  let pct = 0;
  let pctOk = true;
  for (let t = from - 1; t < data.length; t++) {
    const e = data[t]! - f[t]!;
    sum += e;
    abs += Math.abs(e);
    sq += e * e;
    if (data[t] === 0) pctOk = false;
    else pct += Math.abs(e) / data[t]!;
  }
  const count = data.length - from + 1;
  return { f, from, count, abs, bias: sum / count, mad: abs / count, mse: sq / count, mape: pctOk ? (100 * pct) / count : undefined };
}

export function parseForecast(data: string, method: ForecastMethod, param: string): { values?: ForecastInput; error?: string } {
  const parts = data.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return { error: 'Type the actual values in order, such as 120, 132, 128, 140.' };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `“${p.slice(0, 12)}” is not a number of 0 or more. Use values such as 120 or 13.5.` };
    const v = Number(p);
    if (v > FORECAST_LIMITS.maxValue) return { error: `Keep every value at ${FORECAST_LIMITS.maxValue} or less.` };
    values.push(v);
  }
  if (values.length < FORECAST_LIMITS.minPoints || values.length > FORECAST_LIMITS.maxPoints) return { error: `Use ${FORECAST_LIMITS.minPoints} to ${FORECAST_LIMITS.maxPoints} values; you typed ${values.length}.` };
  const t = param.trim();
  if (method === 'ma') {
    if (!/^\d+$/.test(t)) return { error: 'Type the window k as a whole number of periods, such as 3.' };
    const k = Number(t);
    if (k < 2 || k > values.length - 1) return { error: `With ${values.length} values the window can be 2 to ${values.length - 1} periods.` };
    return { values: { data: values, method, param: k } };
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { error: 'Type the smoothing constant α as a number, such as 0.3.' };
  const a = Number(t);
  if (a <= 0 || a > 1) return { error: 'The smoothing constant α must be above 0 and at most 1.' };
  return { values: { data: values, method, param: a } };
}

export function solveForecast(input: ForecastInput): ForecastResult {
  const { data, method, param } = input;
  const n = data.length;
  const s = score(data, method, param);
  const rows: ForecastRow[] = data.map((actual, i) => {
    const forecast = s.f[i];
    const scored = i + 1 >= s.from;
    return { period: i + 1, actual, ...(forecast === undefined ? {} : { forecast }), ...(scored ? { error: actual - forecast! } : {}) };
  });
  const next = s.f[n]!;

  const candidates = method === 'ses' ? [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9] : Array.from({ length: Math.min(n - 1, 6) - 1 }, (_, i) => i + 2);
  const options: ForecastOption[] = candidates.map((p) => {
    const o = score(data, method, p);
    return { param: p, mad: o.mad, mse: o.mse };
  });
  let bestParam = options[0]!.param;
  let bestMse = options[0]!.mse;
  for (const o of options) {
    if (o.mse < bestMse - 1e-12) {
      bestMse = o.mse;
      bestParam = o.param;
    }
  }

  const steps: string[] = [];
  if (method === 'ses') {
    steps.push(`F1 = A1 = ${show(data[0]!)} (the first forecast is set to the first actual value)`);
    const line = (t: number) => `F${t + 1} = ${show(param)} × ${show(data[t - 1]!)} + ${show(1 - param)} × ${show(s.f[t - 1]!)} = ${show(s.f[t]!)}`;
    for (let t = 1; t <= Math.min(3, n); t++) steps.push(line(t));
    if (n > 3) steps.push(`… and so on to ${line(n)}`);
  } else {
    const line = (t: number) => {
      const used = data.slice(t - param, t);
      return `F${t + 1} = (${used.map(show).join(' + ')}) / ${param} = ${show(s.f[t]!)}`;
    };
    for (let t = param; t <= Math.min(param + 1, n); t++) steps.push(line(t));
    if (n > param + 1) steps.push(`… and so on to ${line(n)}`);
  }
  steps.push(`MAD = sum of |actual − forecast| / periods scored = ${show(s.abs)} / ${s.count} = ${show(s.mad)}`);
  steps.push(Math.abs(s.bias) < 1e-9 ? 'Bias (mean error) = 0: the forecasts are neither high nor low on average.' : `Bias (mean error) = ${show(s.bias)}: on average the forecasts run ${s.bias > 0 ? 'below' : 'above'} the actual values.`);

  const name = method === 'ses' ? `Exponential smoothing with α = ${show(param)}` : `A ${param}-period moving average`;
  const scored = s.count === 1 ? `period ${n}` : `periods ${s.from} to ${n}`;
  const answer = `${name} forecasts ${show(next)} for period ${n + 1}. Scored on ${scored}: MAD ${show(s.mad)}, MSE ${show(s.mse)}${s.mape === undefined ? '' : `, MAPE ${show(s.mape)}%`}.`;
  return { input, rows, next, from: s.from, count: s.count, bias: s.bias, mad: s.mad, mse: s.mse, ...(s.mape === undefined ? {} : { mape: s.mape }), options, bestParam, steps, answer };
}
