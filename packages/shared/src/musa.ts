/**
 * Software reliability growth: Musa's execution-time models.
 *   Basic (exponential) model: failure intensity falls by the same amount with each failure fixed.
 *     λ(μ) = λ0 (1 − μ/ν0),  μ(τ) = ν0 (1 − e^(−λ0τ/ν0)),  λ(τ) = λ0 e^(−λ0τ/ν0)
 *     Δμ = (ν0/λ0)(λP − λF),  Δτ = (ν0/λ0) ln(λP/λF)
 *   Logarithmic Poisson model: early fixes remove more of the intensity than later ones.
 *     λ(μ) = λ0 e^(−θμ),  μ(τ) = (1/θ) ln(λ0θτ + 1),  λ(τ) = λ0 / (λ0θτ + 1)
 *     Δμ = (1/θ) ln(λP/λF),  Δτ = (1/θ)(1/λF − 1/λP)
 * λ in failures per CPU hour, τ in CPU hours. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const MUSA_LIMITS = { maxValue: 1e6 } as const;

export type MusaModel = 'basic' | 'log';

export interface MusaInput {
  model: MusaModel;
  /** Initial failure intensity λ0 (failures per CPU hour). */
  lambda0: number;
  /** Basic: total failures expected in infinite time ν0. Logarithmic: decay parameter θ per failure. */
  param: number;
  /** Failures experienced so far μP. */
  failures: number;
  /** Target failure intensity λF. */
  target: number;
  /** An execution time τ (CPU hours from the start) to look at. */
  time: number;
}

export interface MusaResult {
  input: MusaInput;
  /** Present failure intensity after `failures` failures. */
  present: number;
  /** Execution time from the start at which `failures` failures are expected. */
  presentTime: number;
  /** Additional failures and execution time to reach the target (0 when already met). */
  moreFailures: number;
  moreTime: number;
  /** Execution time from the start when the target is reached. */
  targetTime: number;
  met: boolean;
  /** Expected failures and intensity at the chosen time τ. */
  failuresAt: number;
  intensityAt: number;
  /** Change in intensity per failure at the present point (negative). */
  slope: number;
  steps: string[];
  answer: string;
}

/** Failure intensity after mu failures. */
export function musaIntensityAtFailures(model: MusaModel, lambda0: number, param: number, mu: number): number {
  return model === 'basic' ? lambda0 * (1 - mu / param) : lambda0 * Math.exp(-param * mu);
}

/** Expected failures after tau CPU hours. */
export function musaFailuresAtTime(model: MusaModel, lambda0: number, param: number, tau: number): number {
  return model === 'basic' ? param * (1 - Math.exp((-lambda0 * tau) / param)) : Math.log(lambda0 * param * tau + 1) / param;
}

/** Failure intensity after tau CPU hours. */
export function musaIntensityAtTime(model: MusaModel, lambda0: number, param: number, tau: number): number {
  return model === 'basic' ? lambda0 * Math.exp((-lambda0 * tau) / param) : lambda0 / (lambda0 * param * tau + 1);
}

/** Execution time from the start at which the intensity has fallen to lambda. */
function timeForIntensity(model: MusaModel, lambda0: number, param: number, lambda: number): number {
  return model === 'basic' ? (param / lambda0) * Math.log(lambda0 / lambda) : (1 / param) * (1 / lambda - 1 / lambda0);
}

export function parseMusa(model: MusaModel, lambda0Text: string, paramText: string, failuresText: string, targetText: string, timeText: string): { values?: MusaInput; error?: string } {
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim()));
  const lambda0 = n(lambda0Text);
  const param = n(paramText);
  const failures = n(failuresText);
  const target = n(targetText);
  const time = n(timeText);
  const max = MUSA_LIMITS.maxValue;
  if (!Number.isFinite(lambda0) || lambda0 <= 0 || lambda0 > max) return { error: 'The initial failure intensity λ0 must be a positive number of failures per CPU hour.' };
  if (model === 'basic' && (!Number.isFinite(param) || param <= 0 || param > max)) return { error: 'The total expected failures ν0 must be a positive number.' };
  if (model === 'log' && (!Number.isFinite(param) || param <= 0 || param > 10)) return { error: 'The decay parameter θ must be a positive number per failure, at most 10.' };
  if (!Number.isFinite(failures) || failures < 0 || failures > max) return { error: 'The failures experienced so far must be zero or more.' };
  if (model === 'basic' && failures >= param) return { error: 'The failures experienced so far must be fewer than the total expected failures ν0.' };
  if (!Number.isFinite(target) || target <= 0 || target > max) return { error: 'The target failure intensity λF must be a positive number.' };
  if (!Number.isFinite(time) || time < 0 || time > max) return { error: 'The execution time τ must be zero or more CPU hours.' };
  return { values: { model, lambda0, param, failures, target, time } };
}

export function solveMusa(input: MusaInput): MusaResult {
  const { model, lambda0, param, failures, target, time } = input;
  const basic = model === 'basic';
  const present = musaIntensityAtFailures(model, lambda0, param, failures);
  const presentTime = timeForIntensity(model, lambda0, param, present);
  const met = target >= present;
  const moreFailures = met ? 0 : basic ? (param / lambda0) * (present - target) : Math.log(present / target) / param;
  const moreTime = met ? 0 : basic ? (param / lambda0) * Math.log(present / target) : (1 / param) * (1 / target - 1 / present);
  const targetTime = presentTime + moreTime;
  const failuresAt = musaFailuresAtTime(model, lambda0, param, time);
  const intensityAt = musaIntensityAtTime(model, lambda0, param, time);
  const slope = basic ? -lambda0 / param : -param * present;
  const s = sig4;
  const steps = basic
    ? [
        `Present intensity: λP = λ0 (1 − μ/ν0) = ${s(lambda0)} × (1 − ${s(failures)}/${s(param)}) = ${s(present)} failures per CPU hour.`,
        `Each failure fixed lowers λ by λ0/ν0 = ${s(lambda0)}/${s(param)} = ${s(-slope)}.`,
        met
          ? `The target λF = ${s(target)} is already met.`
          : `More failures to reach λF = ${s(target)}: Δμ = (ν0/λ0)(λP − λF) = (${s(param)}/${s(lambda0)}) × (${s(present)} − ${s(target)}) = ${s(moreFailures)}.`,
        ...(met ? [] : [`More execution time: Δτ = (ν0/λ0) ln(λP/λF) = ${s(param / lambda0)} × ln(${s(present / target)}) = ${s(moreTime)} CPU hours.`]),
        `At τ = ${s(time)} CPU hours: μ = ν0 (1 − e^(−λ0τ/ν0)) = ${s(failuresAt)} failures and λ = λ0 e^(−λ0τ/ν0) = ${s(intensityAt)}.`,
      ]
    : [
        `Present intensity: λP = λ0 e^(−θμ) = ${s(lambda0)} × e^(−${s(param)} × ${s(failures)}) = ${s(present)} failures per CPU hour.`,
        `Each failure fixed now lowers λ by about θλP = ${s(-slope)}, and by less as λ falls.`,
        met
          ? `The target λF = ${s(target)} is already met.`
          : `More failures to reach λF = ${s(target)}: Δμ = (1/θ) ln(λP/λF) = (1/${s(param)}) × ln(${s(present / target)}) = ${s(moreFailures)}.`,
        ...(met ? [] : [`More execution time: Δτ = (1/θ)(1/λF − 1/λP) = (1/${s(param)}) × (${s(1 / target)} − ${s(1 / present)}) = ${s(moreTime)} CPU hours.`]),
        `At τ = ${s(time)} CPU hours: μ = (1/θ) ln(λ0θτ + 1) = ${s(failuresAt)} failures and λ = λ0/(λ0θτ + 1) = ${s(intensityAt)}.`,
      ];
  const name = basic ? 'Basic model' : 'Logarithmic Poisson model';
  const reach = met
    ? `the target ${s(target)} is already met`
    : `reaching ${s(target)} needs ${s(moreFailures)} more failures and ${s(moreTime)} more CPU hours`;
  const answer = `${name}: after ${s(failures)} failures the intensity is ${s(present)} per CPU hour; ${reach}. After ${s(time)} CPU hours: ${s(failuresAt)} failures, intensity ${s(intensityAt)}.`;
  return { input, present, presentTime, moreFailures, moreTime, targetTime, met, failuresAt, intensityAt, slope, steps, answer };
}
