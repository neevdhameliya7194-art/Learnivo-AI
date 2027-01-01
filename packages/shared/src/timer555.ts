/**
 * The 555 timer with an RC network, for an ideal chip (comparators at Vcc/3 and 2Vcc/3, no
 * leakage, a perfect discharge transistor):
 *  - astable: C charges through R1 + R2 from Vcc/3 to 2Vcc/3 (output high, t = (R1 + R2) C ln 2)
 *    and discharges through R2 from 2Vcc/3 to Vcc/3 (output low, t = R2 C ln 2). The very first
 *    high time starts from 0 V and lasts (R1 + R2) C ln 3;
 *  - astable with a diode across R2: charging goes through R1 only, so duty cycles below 50%
 *    are possible (the diode drop is ignored);
 *  - monostable: a trigger starts one high pulse while C charges through R from 0 to 2Vcc/3,
 *    T = R C ln 3 ≈ 1.1 RC.
 * Resistances in kΩ, capacitance in µF, so kΩ × µF = ms. Deterministic, no AI.
 */

export type Timer555Mode = 'astable' | 'diode' | 'mono';

export const TIMER555_MODES: { id: Timer555Mode; name: string }[] = [
  { id: 'astable', name: 'Astable' },
  { id: 'diode', name: 'Astable with diode' },
  { id: 'mono', name: 'Monostable' },
];

export interface Timer555Input {
  mode: Timer555Mode;
  /** kΩ; in monostable mode this is R. */
  r1: number;
  /** kΩ; unused in monostable mode. */
  r2: number;
  /** µF. */
  c: number;
  /** V. */
  vcc: number;
}

/** One exponential piece of the capacitor voltage: v(t) = target + (from − target)·e^(−(t − start)/tau). */
export interface Timer555Phase {
  start: number;
  end: number;
  from: number;
  target: number;
  tau: number;
  high: boolean;
}

export interface Timer555Result {
  input: Timer555Input;
  /** Seconds. In monostable mode tHigh is the pulse width and tLow, period and freq are 0. */
  tHigh: number;
  tLow: number;
  period: number;
  freq: number;
  /** Fraction of the period the output is high. */
  duty: number;
  /** Seconds: the first high time from a discharged capacitor (astable). */
  firstHigh: number;
  /** Capacitor voltage pieces for about three cycles (or one pulse and its recovery). */
  phases: Timer555Phase[];
  lines: string[];
  answer: string;
}

const show = (x: number) => String(Number(x.toPrecision(4))).replace('-', '−');

export function showTime555(s: number): string {
  if (s < 1e-3) return `${show(s * 1e6)} µs`;
  if (s < 1) return `${show(s * 1e3)} ms`;
  return `${show(s)} s`;
}

export function showFreq555(f: number): string {
  if (f >= 1e6) return `${show(f / 1e6)} MHz`;
  if (f >= 1e3) return `${show(f / 1e3)} kHz`;
  return `${show(f)} Hz`;
}

export function parseTimer555(mode: Timer555Mode, r1Text: string, r2Text: string, cText: string, vccText: string): { values?: Timer555Input; error?: string } {
  const num = (t: string) => (t.trim() === '' ? NaN : Number(t.trim()));
  const r1 = num(r1Text);
  const r2 = mode === 'mono' ? 0 : num(r2Text);
  const c = num(cText);
  const vcc = num(vccText);
  const rName = mode === 'mono' ? 'R' : 'R1';
  if (!Number.isFinite(r1) || r1 < 0.1 || r1 > 10000) return { error: `${rName} must be a number from 0.1 to 10,000 kΩ.` };
  if (mode !== 'mono' && (!Number.isFinite(r2) || r2 < 0.1 || r2 > 10000)) return { error: 'R2 must be a number from 0.1 to 10,000 kΩ.' };
  if (!Number.isFinite(c) || c < 0.0001 || c > 10000) return { error: 'C must be a number from 0.0001 to 10,000 µF.' };
  if (!Number.isFinite(vcc) || vcc < 4.5 || vcc > 16) return { error: 'The supply must be from 4.5 to 16 V, the range of a standard 555.' };
  return { values: { mode, r1, r2, c, vcc } };
}

export function solveTimer555(input: Timer555Input): Timer555Result {
  const { mode, r1, r2, c, vcc } = input;
  const ms = 1e-3;
  const lo = vcc / 3;
  const hi = (2 * vcc) / 3;
  const phases: Timer555Phase[] = [];
  const lines: string[] = [];
  if (mode === 'mono') {
    const tau = r1 * c * ms;
    const tHigh = tau * Math.log(3);
    // Idle, trigger, one pulse, then the capacitor is discharged at once and the output rests.
    phases.push({ start: 0, end: tHigh * 0.25, from: 0, target: 0, tau, high: false });
    phases.push({ start: tHigh * 0.25, end: tHigh * 1.25, from: 0, target: vcc, tau, high: true });
    phases.push({ start: tHigh * 1.25, end: tHigh * 1.8, from: 0, target: 0, tau, high: false });
    lines.push(`τ = RC = ${show(r1)} kΩ × ${show(c)} µF = ${showTime555(tau)}.`);
    lines.push(`C charges from 0 towards ${show(vcc)} V and the pulse ends when it reaches 2Vcc/3 = ${show(hi)} V.`);
    lines.push(`T = RC ln 3 = 1.0986 × ${showTime555(tau)} = ${showTime555(tHigh)} (≈ 1.1RC).`);
    return { input, tHigh, tLow: 0, period: 0, freq: 0, duty: 0, firstHigh: tHigh, phases, lines, answer: `Each trigger gives one high pulse of T = 1.1RC = ${showTime555(tHigh)}.` };
  }
  const rc = mode === 'diode' ? r1 : r1 + r2;
  const tauC = rc * c * ms;
  const tauD = r2 * c * ms;
  const tHigh = tauC * Math.log(2);
  const tLow = tauD * Math.log(2);
  const period = tHigh + tLow;
  const freq = 1 / period;
  const duty = tHigh / period;
  const firstHigh = tauC * Math.log(3);
  let t = 0;
  phases.push({ start: 0, end: firstHigh, from: 0, target: vcc, tau: tauC, high: true });
  t = firstHigh;
  for (let k = 0; k < 3; k++) {
    phases.push({ start: t, end: t + tLow, from: hi, target: 0, tau: tauD, high: false });
    t += tLow;
    if (k < 2) {
      phases.push({ start: t, end: t + tHigh, from: lo, target: vcc, tau: tauC, high: true });
      t += tHigh;
    }
  }
  const chargeR = mode === 'diode' ? 'R1' : 'R1 + R2';
  lines.push(`Charging through ${chargeR} = ${show(rc)} kΩ: t_high = ${show(rc)} kΩ × ${show(c)} µF × ln 2 = ${showTime555(tHigh)}.`);
  lines.push(`Discharging through R2 = ${show(r2)} kΩ: t_low = ${show(r2)} kΩ × ${show(c)} µF × ln 2 = ${showTime555(tLow)}.`);
  lines.push(`T = t_high + t_low = ${showTime555(period)}, so f = 1/T = ${showFreq555(freq)}${mode === 'astable' ? ` (= 1.44 / ((R1 + 2R2) C))` : ''}.`);
  lines.push(`Duty cycle = t_high / T = ${show(duty * 100)}%${mode === 'astable' ? ', always above 50% without the diode' : ''}.`);
  lines.push(`The first high time starts from 0 V, not Vcc/3: ${mode === 'diode' ? 'R1' : '(R1 + R2)'} C ln 3 = ${showTime555(firstHigh)}.`);
  const answer = `f = ${showFreq555(freq)}: high for ${showTime555(tHigh)}, low for ${showTime555(tLow)}, duty cycle ${show(duty * 100)}%.`;
  return { input, tHigh, tLow, period, freq, duty, firstHigh, phases, lines, answer };
}

/** Capacitor voltage at time t (seconds) on the drawn waveform. */
export function timer555Voltage(r: Timer555Result, t: number): number {
  const p = r.phases.find((x) => t >= x.start && t <= x.end) ?? r.phases.at(-1)!;
  return p.target + (p.from - p.target) * Math.exp(-(t - p.start) / p.tau);
}
