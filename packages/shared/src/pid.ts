/**
 * PID control of a second-order plant G(s) = K / ((τ1·s + 1)(τ2·s + 1)) in a unity-feedback
 * loop, for a unit step in the set point. The derivative acts on the measurement (no
 * derivative kick): u = Kp·e + Ki·∫e dt − Kd·dy/dt. The response is integrated with RK4,
 * then rise time, overshoot, peak time, 2% settling time and steady-state error are read
 * off it; stability comes from the closed-loop characteristic polynomial (Routh).
 * Deterministic, no AI.
 */

export interface PIDInput {
  K: number;
  tau1: number;
  tau2: number;
  kp: number;
  ki: number;
  kd: number;
  /** Simulated time in seconds. */
  tEnd: number;
}

export interface PIDResult {
  input: PIDInput;
  /** Characteristic polynomial, highest power first (s³ … s⁰ with Ki, s² … s⁰ without). */
  poly: number[];
  stable: boolean;
  /** Value y settles to (when stable). */
  final: number;
  ssError: number;
  /** Closed-loop ζ and ωn when Ki = 0 (a pure second-order loop). */
  zeta?: number;
  wn?: number;
  t: number[];
  y: number[];
  u: number[];
  riseTime?: number;
  peak: number;
  peakTime: number;
  overshoot: number;
  settlingTime?: number;
  answer: string;
  lines: string[];
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };

/** Four significant figures, "−" for negatives, × 10ⁿ for very large or small values. */
export const showPID = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const sign = x < 0 ? '−' : '';
  const a = Math.abs(x);
  if (a >= 1e6 || a < 1e-4) {
    const [m, e] = a.toExponential(3).split('e');
    return `${sign}${Number(m)} × 10${String(Number(e))
      .split('')
      .map((ch) => SUP[ch])
      .join('')}`;
  }
  return sign + String(Number(a.toPrecision(4)));
};

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

/** Points kept for the plot. */
export const PID_STEPS = 4000;
const MAX_STEPS = 400000;

const polyOf = ({ K, tau1, tau2, kp, ki, kd }: Omit<PIDInput, 'tEnd'>) =>
  ki > 0 ? [tau1 * tau2, tau1 + tau2 + K * kd, 1 + K * kp, K * ki] : [tau1 * tau2, tau1 + tau2 + K * kd, 1 + K * kp];

/** Largest pole size |s| of a quadratic or cubic with real coefficients. */
function fastestPole(p: number[]): number {
  const quad = (a: number, b: number, c: number) => {
    const d = b * b - 4 * a * c;
    return d >= 0 ? Math.max(Math.abs((-b + Math.sqrt(d)) / (2 * a)), Math.abs((-b - Math.sqrt(d)) / (2 * a))) : Math.sqrt(c / a);
  };
  if (p.length === 3) return quad(p[0]!, p[1]!, p[2]!);
  // A cubic has a real root: bisect for it, then deflate to a quadratic.
  const [a, b, c, d] = p as [number, number, number, number];
  const g = (x: number) => ((a * x + b) * x + c) * x + d;
  const R = 1 + Math.max(Math.abs(b / a), Math.abs(c / a), Math.abs(d / a));
  let lo = -R;
  let hi = R;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(g(mid)) === Math.sign(g(lo))) lo = mid;
    else hi = mid;
  }
  const r = (lo + hi) / 2;
  return Math.max(Math.abs(r), quad(a, b + a * r, c + (b + a * r) * r));
}

/** RK4 steps for the whole run: about 0.1 rad of the fastest pole per step, so peaks are read accurately. */
const stepsFor = (input: PIDInput) => PID_STEPS * Math.max(1, Math.ceil((input.tEnd * fastestPole(polyOf(input))) / 0.1 / PID_STEPS));

export function parsePID(kText: string, t1Text: string, t2Text: string, kpText: string, kiText: string, kdText: string, tEndText: string): { values?: PIDInput; error?: string } {
  const read = (text: string, name: string, lo: number, hi: number, positive: boolean): number | string => {
    if (text.trim() === '') return `Type ${name}.`;
    const v = num(text);
    if (Number.isNaN(v)) return `${name}: "${text.trim()}" is not a number.`;
    if (positive ? v <= 0 || v > hi : v < lo || v > hi) return positive ? `${name} must be above 0 and at most ${hi}.` : `${name} must be between ${lo} and ${hi}.`;
    return v;
  };
  const K = read(kText, 'Plant gain K', 0, 100, true);
  if (typeof K === 'string') return { error: K };
  const tau1 = read(t1Text, 'τ1', 0, 100, true);
  if (typeof tau1 === 'string') return { error: tau1 };
  const tau2 = read(t2Text, 'τ2', 0, 100, true);
  if (typeof tau2 === 'string') return { error: tau2 };
  const kp = read(kpText, 'Kp', 0, 1000, false);
  if (typeof kp === 'string') return { error: kp };
  const ki = read(kiText, 'Ki', 0, 1000, false);
  if (typeof ki === 'string') return { error: ki };
  const kd = read(kdText, 'Kd', 0, 1000, false);
  if (typeof kd === 'string') return { error: kd };
  if (kp === 0 && ki === 0) return { error: 'Give Kp or Ki a value above 0: with neither, the controller never pushes the output towards the set point.' };
  const tEnd = read(tEndText, 'Simulated time', 0, 1000, true);
  if (typeof tEnd === 'string') return { error: tEnd };
  const values = { K, tau1, tau2, kp, ki, kd, tEnd };
  if (stepsFor(values) > MAX_STEPS) return { error: 'These values make one pole far too fast to simulate over this time. Lower Kd, Kp or K, raise τ1 or τ2, or shorten the simulated time.' };
  return { values };
}

/** Routh test for a polynomial of degree 2 or 3 with a positive leading coefficient. */
const routhStable = (p: number[]) => (p.length === 3 ? p.every((c) => c > 0) : p.every((c) => c > 0) && p[1]! * p[2]! > p[0]! * p[3]!);

export function solvePID(input: PIDInput): PIDResult {
  const { K, tau1, tau2, kp, ki, kd, tEnd } = input;
  const s = showPID;
  const a2 = tau1 * tau2;
  const a1 = tau1 + tau2;
  // States: y, v = dy/dt, I = ∫e dt. Set point r = 1.
  const control = (y: number, v: number, I: number) => kp * (1 - y) + ki * I - kd * v;
  const f = (y: number, v: number, I: number): [number, number, number] => [v, (K * control(y, v, I) - a1 * v - y) / a2, 1 - y];
  const N = stepsFor(input);
  const keep = N / PID_STEPS;
  const dt = tEnd / N;
  // Full-resolution samples for the measurements; every keep-th one is kept for the plot.
  const fy = new Float64Array(N + 1);
  const t = [0];
  const y = [0];
  const u = [control(0, 0, 0)];
  let st: [number, number, number] = [0, 0, 0];
  for (let i = 1; i <= N; i++) {
    const [y0, v0, I0] = st;
    const k1 = f(y0, v0, I0);
    const k2 = f(y0 + (dt / 2) * k1[0], v0 + (dt / 2) * k1[1], I0 + (dt / 2) * k1[2]);
    const k3 = f(y0 + (dt / 2) * k2[0], v0 + (dt / 2) * k2[1], I0 + (dt / 2) * k2[2]);
    const k4 = f(y0 + dt * k3[0], v0 + dt * k3[1], I0 + dt * k3[2]);
    st = [y0 + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]), v0 + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]), I0 + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])];
    fy[i] = st[0];
    if (i % keep === 0) {
      t.push(i * dt);
      y.push(st[0]);
      u.push(control(...st));
    }
  }
  const poly = polyOf(input);
  const stable = routhStable(poly);
  const final = ki > 0 ? 1 : (K * kp) / (1 + K * kp);
  const ssError = 1 - final;
  let zeta: number | undefined;
  let wn: number | undefined;
  if (ki === 0) {
    wn = Math.sqrt(poly[2]! / poly[0]!);
    zeta = poly[1]! / (2 * Math.sqrt(poly[0]! * poly[2]!));
  }
  let pk = 0;
  for (let i = 1; i <= N; i++) if (fy[i]! > fy[pk]!) pk = i;
  const peak = fy[pk]!;
  const peakTime = pk * dt;
  const overshoot = stable && peak > final ? ((peak - final) / final) * 100 : 0;
  const cross = (level: number) => {
    const i = fy.findIndex((v) => v >= level);
    if (i <= 0) return undefined;
    return (i - 1) * dt + ((level - fy[i - 1]!) / (fy[i]! - fy[i - 1]!)) * dt;
  };
  let riseTime: number | undefined;
  let settlingTime: number | undefined;
  const lines: string[] = [];
  const polyText = poly
    .map((c, i) => {
      const pow = poly.length - 1 - i;
      return `${c === 1 && pow > 0 ? '' : s(c)}${pow === 0 ? '' : pow === 1 ? 's' : `s${SUP[String(pow)]}`}`;
    })
    .join(' + ');
  lines.push(
    `Closed loop: ${ki > 0 ? 's·(τ1s + 1)(τ2s + 1) + K(Kd·s² + Kp·s + Ki)' : '(τ1s + 1)(τ2s + 1) + K(Kd·s + Kp)'} = ${polyText} = 0.`,
  );
  let answer: string;
  if (!stable) {
    lines.push(
      poly.some((c) => c <= 0)
        ? 'A coefficient is not positive, so the loop is unstable.'
        : `Routh: a2·a1 = ${s(poly[1]! * poly[2]!)} is not above a3·a0 = ${s(poly[0]! * poly[3]!)}, so the first column changes sign and the loop is unstable.`,
      'The output does not settle: lower Ki or Kp, or add Kd.',
    );
    answer = 'Unstable: the output grows or oscillates without settling';
  } else {
    if (ki > 0) lines.push(`Routh: all coefficients positive and a2·a1 = ${s(poly[1]! * poly[2]!)} > a3·a0 = ${s(poly[0]! * poly[3]!)}, so the loop is stable.`);
    else lines.push(`All coefficients positive, so the loop is stable: ωn = ${s(wn!)} rad/s and ζ = ${s(zeta!)} (${zeta! < 1 ? 'underdamped' : Math.abs(zeta! - 1) < 1e-9 ? 'critically damped' : 'overdamped'}).`);
    lines.push(
      ki > 0
        ? 'Integral action removes the steady-state error for a step: y → 1.'
        : `Without integral action y → K·Kp/(1 + K·Kp) = ${s(final)}, so the steady-state error is 1/(1 + K·Kp) = ${s(ssError)}.`,
    );
    const r10 = cross(0.1 * final);
    const r90 = cross(0.9 * final);
    if (r10 !== undefined && r90 !== undefined) riseTime = r90 - r10;
    const band = 0.02 * final;
    let last = -1;
    for (let i = N; i >= 0; i--)
      if (Math.abs(fy[i]! - final) > band) {
        last = i;
        break;
      }
    // Settled only if it stays in the band for at least the last tenth of the run.
    if (last < N * 0.9) settlingTime = last < 0 ? 0 : (last + 1) * dt;
    lines.push(
      `From the simulated response: rise time (10% to 90%) ${riseTime === undefined ? 'not reached' : `${s(riseTime)} s`}, peak ${s(peak)} at ${s(peakTime)} s, overshoot ${s(overshoot)}%, settling time (2%) ${settlingTime === undefined ? `not reached in ${s(tEnd)} s` : `${s(settlingTime)} s`}.`,
    );
    if (ki === 0 && zeta! < 1) lines.push(`Check: a second-order loop with ζ = ${s(zeta!)} overshoots by e^(−ζπ/√(1 − ζ²)) = ${s(100 * Math.exp((-zeta! * Math.PI) / Math.sqrt(1 - zeta! * zeta!)))}%.`);
    answer = `Overshoot ${s(overshoot)}%, settling time ${settlingTime === undefined ? `over ${s(tEnd)} s` : `${s(settlingTime)} s`}, steady-state error ${s(ssError)}`;
  }
  return { input, poly, stable, final, ssError, zeta, wn, t, y, u, riseTime, peak, peakTime, overshoot, settlingTime, answer, lines };
}
