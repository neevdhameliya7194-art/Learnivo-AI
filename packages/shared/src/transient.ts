/**
 * First-order transients: an RC circuit charging or discharging a capacitor, and an RL circuit
 * building up or letting go of current through an inductor, after a switch at t = 0.
 * Deterministic, no AI.
 */

export type TransientCircuit = 'rc' | 'rl';
export type TransientMode = 'rise' | 'decay';

export interface TransientInput {
  circuit: TransientCircuit;
  /** rise: RC charging / RL current building up; decay: discharging / current dying away. */
  mode: TransientMode;
  /** Source voltage in volts (for decay: the voltage the capacitor starts at, or V/R the starting current). */
  volts: number;
  /** Resistance in ohms. */
  ohms: number;
  /** Capacitance in microfarads (RC) or inductance in millihenries (RL). */
  store: number;
  /** Time after the switch, in milliseconds. */
  ms: number;
}

export interface TransientRow {
  /** Multiple of τ. */
  k: number;
  ms: number;
  /** The rising or decaying quantity: capacitor voltage (RC) or inductor current (RL). */
  value: number;
  /** Percent of the final (rise) or starting (decay) value. */
  percent: number;
}

export interface TransientResult {
  input: TransientInput;
  /** Time constant in milliseconds. */
  tauMs: number;
  /** Capacitor voltage in V (RC) or inductor current in A (RL) at the chosen time. */
  value: number;
  /** Current in A (RC) or inductor voltage in V (RL) at the chosen time (sign shows direction). */
  other: number;
  /** Stored energy at the chosen time, in joules. */
  energy: number;
  /** Percent of the final (rise) or starting (decay) value reached at the chosen time. */
  percent: number;
  table: TransientRow[];
  /** Step-by-step working, one line each. */
  lines: string[];
  answer: string;
}

export const TRANSIENT_LIMITS = { maxVolts: 1000, maxOhms: 1e7, maxStore: 1e6, maxMs: 1e7 } as const;

/** Four significant figures, without trailing zeros; tiny values shown as 0. */
export function sig(x: number): string {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const s = Number(x.toPrecision(4));
  const text = Math.abs(s) >= 1e6 || Math.abs(s) < 1e-4 ? s.toExponential(3).replace(/\.?0+e/, 'e') : String(s);
  return text.replace('-', '−');
}

/** Amperes in a readable unit (A or mA or µA). */
export function showAmps(a: number): string {
  const m = Math.abs(a);
  if (m === 0 || m < 1e-12) return '0 A';
  if (m >= 1) return `${sig(a)} A`;
  if (m >= 1e-3) return `${sig(a * 1e3)} mA`;
  return `${sig(a * 1e6)} µA`;
}

/** Milliseconds in a readable unit (s, ms or µs). */
export function showMs(ms: number): string {
  const m = Math.abs(ms);
  if (m >= 1000) return `${sig(ms / 1000)} s`;
  if (m >= 1 || m === 0) return `${sig(ms)} ms`;
  return `${sig(ms * 1000)} µs`;
}

/** Joules in a readable unit. */
function showJoules(j: number): string {
  const m = Math.abs(j);
  if (m === 0 || m < 1e-15) return '0 J';
  if (m >= 1) return `${sig(j)} J`;
  if (m >= 1e-3) return `${sig(j * 1e3)} mJ`;
  return `${sig(j * 1e6)} µJ`;
}

function parsePositive(text: string, what: string, max: number, allowZero = false): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Enter the ${what}.` };
  if (!/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(t)) return { error: `The ${what} "${t}" is not a number. Use digits, such as 4.7.` };
  const v = Number(t);
  if (!allowZero && v <= 0) return { error: `The ${what} must be more than 0.` };
  if (v > max) return { error: `The ${what} is above the limit of ${max}.` };
  return { value: v };
}

export function parseTransient(circuit: TransientCircuit, mode: TransientMode, volts: string, ohms: string, store: string, ms: string): { values?: TransientInput; error?: string } {
  const v = parsePositive(volts, 'voltage (V)', TRANSIENT_LIMITS.maxVolts);
  if (v.error) return { error: v.error };
  const r = parsePositive(ohms, 'resistance (Ω)', TRANSIENT_LIMITS.maxOhms);
  if (r.error) return { error: r.error };
  const s = parsePositive(store, circuit === 'rc' ? 'capacitance (µF)' : 'inductance (mH)', TRANSIENT_LIMITS.maxStore);
  if (s.error) return { error: s.error };
  const t = parsePositive(ms, 'time (ms)', TRANSIENT_LIMITS.maxMs, true);
  if (t.error) return { error: t.error };
  return { values: { circuit, mode, volts: v.value!, ohms: r.value!, store: s.value!, ms: t.value! } };
}

export function solveTransient(input: TransientInput): TransientResult {
  const { circuit, mode, volts: V, ohms: R, store, ms } = input;
  const rc = circuit === 'rc';
  // RC: τ = R·C = R × (µF × 10⁻⁶) s = R × µF × 10⁻³ ms. RL: τ = L/R = (mH × 10⁻³)/R s = mH/R ms.
  const tauMs = rc ? R * store * 1e-3 : store / R;
  const final = rc ? V : V / R; // the rising quantity's final value, or the decaying one's start
  const shape = (x: number) => (mode === 'rise' ? 1 - Math.exp(-x) : Math.exp(-x));
  const at = (t: number) => final * shape(t / tauMs);
  const value = at(ms);
  const e = Math.exp(-ms / tauMs);
  // RC: i = ±(V/R)e^(−t/τ) (negative while discharging). RL: v_L = ±V e^(−t/τ).
  const other = rc ? (mode === 'rise' ? 1 : -1) * (V / R) * e : (mode === 'rise' ? 1 : -1) * V * e;
  const energy = rc ? 0.5 * store * 1e-6 * value * value : 0.5 * store * 1e-3 * value * value;
  const percent = (shape(ms / tauMs)) * 100;
  const table: TransientRow[] = [0, 1, 2, 3, 4, 5].map((k) => ({ k, ms: k * tauMs, value: at(k * tauMs), percent: shape(k) * 100 }));

  const qty = rc ? 'v_C' : 'i_L';
  const unit = (x: number) => (rc ? `${sig(x)} V` : showAmps(x));
  const formula = rc
    ? mode === 'rise'
      ? 'v_C(t) = V(1 − e^(−t/τ))'
      : 'v_C(t) = V₀ e^(−t/τ)'
    : mode === 'rise'
      ? 'i_L(t) = (V/R)(1 − e^(−t/τ))'
      : 'i_L(t) = I₀ e^(−t/τ)';
  const lines = [
    rc ? `τ = R × C = ${sig(R)} Ω × ${sig(store)} µF = ${showMs(tauMs)}` : `τ = L ÷ R = ${sig(store)} mH ÷ ${sig(R)} Ω = ${showMs(tauMs)}`,
    rc
      ? mode === 'rise'
        ? `Final capacitor voltage = V = ${sig(V)} V`
        : `Starting capacitor voltage V₀ = ${sig(V)} V`
      : mode === 'rise'
        ? `Final current = V ÷ R = ${sig(V)} V ÷ ${sig(R)} Ω = ${showAmps(final)}`
        : `Starting current I₀ = V ÷ R = ${sig(V)} V ÷ ${sig(R)} Ω = ${showAmps(final)}`,
    `t ÷ τ = ${showMs(ms)} ÷ ${showMs(tauMs)} = ${sig(ms / tauMs)}, so e^(−t/τ) = ${sig(e)}`,
    `${formula} = ${unit(value)} (${sig(percent)}% of the ${mode === 'rise' ? 'final' : 'starting'} value)`,
    rc
      ? `Current i = ${mode === 'rise' ? '' : '−'}(V/R) e^(−t/τ) = ${showAmps(other)}${mode === 'decay' ? ' (flowing out of the capacitor)' : ''}`
      : `Inductor voltage v_L = ${mode === 'rise' ? '' : '−'}V e^(−t/τ) = ${sig(other)} V${mode === 'decay' ? ' (it reverses to keep the current going)' : ''}`,
    rc ? `Energy stored = ½CV² = ${showJoules(energy)}` : `Energy stored = ½LI² = ${showJoules(energy)}`,
  ];
  const answer = `${qty} at ${showMs(ms)} = ${unit(value)}`;
  return { input, tauMs, value, other, energy, percent, table, lines, answer };
}
