/**
 * Ziegler–Nichols tuning of P, PI and PID controllers, u = Kp(e + ∫e/Ti + Td·de/dt).
 *   Step test (K, dead time L, time constant T):  P  T/(KL);  PI 0.9T/(KL), L/0.3;  PID 1.2T/(KL), 2L, L/2.
 *   Steady oscillation (Ku, Tu):                  P  0.5Ku;   PI 0.45Ku, Tu/1.2;    PID 0.6Ku, Tu/2, Tu/8.
 * After a step test the loop is also simulated with the plant K·e^(−Ls)/(Ts + 1); D acts on the
 * output only, so a step in the set point gives no kick. Deterministic, no AI.
 */

export type ZnMode = 'step' | 'swing';
export type ZnKind = 'P' | 'PI' | 'PID';

export interface ZnInput {
  mode: ZnMode;
  /** Step test: K, L, T. Oscillation: Ku, Tu (third number unused, 0). */
  p: [number, number, number];
}

export interface ZnSetting {
  kind: ZnKind;
  kp: number;
  ti: number | null;
  td: number | null;
  /** Gains of the parallel form. */
  ki: number;
  kd: number;
}

export interface ZnResponse {
  /** Output against time for a unit step in the set point. */
  points: { t: number; y: number }[];
  peak: number;
  /** Overshoot above the final value, %. */
  overshoot: number;
  /** Where the output ends up: 1 with integral action, KKp/(1 + KKp) without. */
  final: number;
}

export interface ZnResult {
  input: ZnInput;
  settings: ZnSetting[];
  /** Simulated loops, in the order of the settings; empty in oscillation mode. */
  responses: ZnResponse[];
}

export const ZN_EXAMPLES: { label: string; mode: ZnMode; p: [string, string, string] }[] = [
  { label: 'Step test', mode: 'step', p: ['2', '1', '5'] },
  { label: 'Slow furnace', mode: 'step', p: ['0.8', '3', '30'] },
  { label: 'Steady swing', mode: 'swing', p: ['8', '3.6', ''] },
];

/** Four significant figures, with a real minus sign. */
export function fmtZn(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseZn(mode: ZnMode, p: [string, string, string]): { values?: ZnInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [x, y, z] = p.map(num) as [number, number, number];
  const ok = (v: number) => v >= 0.01 && v <= 1000;
  if (mode === 'swing') {
    if (!ok(x)) return { error: 'The gain Ku is a number from 0.01 to 1000.' };
    if (!ok(y)) return { error: 'The period Tu is a number from 0.01 to 1000 s.' };
    return { values: { mode, p: [x, y, 0] } };
  }
  if (!ok(x)) return { error: 'The plant gain K is a number from 0.01 to 1000.' };
  if (!ok(y)) return { error: 'The dead time L is a number from 0.01 to 1000 s.' };
  if (!ok(z)) return { error: 'The time constant T is a number from 0.01 to 1000 s.' };
  if (z / y < 1 || z / y > 20) return { error: 'T should be 1 to 20 times L. Outside that range these rules work badly.' };
  return { values: { mode, p: [x, y, z] } };
}

/** The gain and period at which plain P control of the step-test plant would swing for ever. */
export function znUltimate(k: number, l: number, t: number): { ku: number; tu: number } {
  let lo = 0;
  let hi = Math.PI / l;
  for (let i = 0; i < 200; i++) {
    const w = (lo + hi) / 2;
    if (Math.atan(w * t) + w * l < Math.PI) lo = w;
    else hi = w;
  }
  return { ku: Math.sqrt(1 + (lo * t) ** 2) / k, tu: (2 * Math.PI) / lo };
}

export function znSimulate(k: number, l: number, t: number, s: Pick<ZnSetting, 'kp' | 'ti' | 'td'>, perL = 200): ZnResponse {
  const dt = l / perL;
  const horizon = Math.max(25 * l, 3 * t);
  const steps = Math.round(horizon / dt);
  // u[i] is the controller output at step i; the plant feels it perL steps later.
  const u: number[] = [];
  let y = 0;
  let integral = 0;
  let peak = 0;
  const every = Math.max(1, Math.round(steps / 240));
  const points = [{ t: 0, y: 0 }];
  for (let i = 0; i < steps; i++) {
    const felt = i >= perL ? u[i - perL]! : 0;
    const slope = (k * felt - y) / t;
    const e = 1 - y;
    u.push(s.kp * (e + (s.ti ? integral / s.ti : 0) - (s.td ?? 0) * slope));
    integral += e * dt;
    y += slope * dt;
    peak = Math.max(peak, y);
    if ((i + 1) % every === 0 || i === steps - 1) points.push({ t: (i + 1) * dt, y });
  }
  const final = s.ti ? 1 : (k * s.kp) / (1 + k * s.kp);
  return { points, peak, overshoot: Math.max(0, (peak / final - 1) * 100), final };
}

export function solveZn(input: ZnInput): ZnResult {
  const { mode, p } = input;
  const make = (kind: ZnKind, kp: number, ti: number | null, td: number | null): ZnSetting => ({ kind, kp, ti, td, ki: ti ? kp / ti : 0, kd: td ? kp * td : 0 });
  if (mode === 'swing') {
    const [ku, tu] = p;
    return { input, settings: [make('P', 0.5 * ku, null, null), make('PI', 0.45 * ku, tu / 1.2, null), make('PID', 0.6 * ku, tu / 2, tu / 8)], responses: [] };
  }
  const [k, l, t] = p;
  const base = t / (k * l);
  const settings = [make('P', base, null, null), make('PI', 0.9 * base, l / 0.3, null), make('PID', 1.2 * base, 2 * l, l / 2)];
  return { input, settings, responses: settings.map((s) => znSimulate(k, l, t, s)) };
}

export function znAnswer(s: ZnSetting): string {
  const f = fmtZn;
  return `${s.kind} controller: Kp = ${f(s.kp)}${s.ti ? `, Ti = ${f(s.ti)} s` : ''}${s.td ? `, Td = ${f(s.td)} s` : ''}.`;
}
