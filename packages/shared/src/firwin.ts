/**
 * Linear-phase FIR filter design by the window method: the ideal (sinc) impulse response
 * delayed by α = (N − 1)/2, multiplied by a rectangular, Hann, Hamming or Blackman window,
 * for a low-pass or high-pass filter. Gives every coefficient, the magnitude response, the gain
 * at the cut-off, and the passband ripple and stopband attenuation measured outside the
 * window's transition band. Deterministic, no AI.
 */

export type FirWindow = 'rect' | 'hann' | 'hamming' | 'blackman';
export type FirType = 'lowpass' | 'highpass';

export const FIR_WINDOWS: Record<FirWindow, { name: string; formula: string; width: number; textbook: number }> = {
  rect: { name: 'Rectangular', formula: 'w[n] = 1', width: 4, textbook: 21 },
  hann: { name: 'Hann', formula: 'w[n] = 0.5 − 0.5 cos(2πn/(N − 1))', width: 8, textbook: 44 },
  hamming: { name: 'Hamming', formula: 'w[n] = 0.54 − 0.46 cos(2πn/(N − 1))', width: 8, textbook: 53 },
  blackman: { name: 'Blackman', formula: 'w[n] = 0.42 − 0.5 cos(2πn/(N − 1)) + 0.08 cos(4πn/(N − 1))', width: 12, textbook: 74 },
};

export interface FirwinInput {
  /** Number of taps, odd. */
  n: number;
  /** Sampling and cut-off frequency, Hz. */
  fs: number;
  fc: number;
  type: FirType;
  window: FirWindow;
}

export interface FirTap {
  n: number;
  ideal: number;
  w: number;
  h: number;
}

export interface FirwinResult {
  input: FirwinInput;
  alpha: number;
  /** Cut-off as a fraction of π rad/sample. */
  wc: number;
  taps: FirTap[];
  /** Magnitude response on a grid of frequencies (Hz) from 0 to fs/2. */
  response: { f: number; mag: number; db: number }[];
  gainAtCutoff: number;
  /** Transition width (Hz) used to place the passband and stopband edges. */
  transition: number;
  passEdge: number;
  stopEdge: number;
  /** Largest passband deviation from 1 and smallest stopband attenuation (dB), or null when the band is empty. */
  ripple: number | null;
  attenuation: number | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showFir = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseFirwin(n: string, fs: string, fc: string, type: FirType, window: FirWindow): { values?: FirwinInput; error?: string } {
  const nn = num(n, 'the number of taps N', 3, 101);
  if (nn.error) return { error: nn.error };
  if (!Number.isInteger(nn.value!) || nn.value! % 2 === 0) return { error: 'Use an odd whole number of taps, such as 21, so the filter has a centre tap.' };
  const s = num(fs, 'the sampling frequency (Hz)', 1, 1e9);
  if (s.error) return { error: s.error };
  const c = num(fc, 'the cut-off frequency (Hz)', 0, 1e9);
  if (c.error) return { error: c.error };
  if (c.value! <= 0 || c.value! >= s.value! / 2) return { error: `The cut-off must be above 0 and below half the sampling frequency (${s4(s.value! / 2)} Hz).` };
  return { values: { n: nn.value!, fs: s.value!, fc: c.value!, type, window } };
}

export function firWindowValue(window: FirWindow, k: number, n: number): number {
  const m = n - 1;
  const x = (2 * Math.PI * k) / m;
  if (window === 'rect') return 1;
  if (window === 'hann') return 0.5 - 0.5 * Math.cos(x);
  if (window === 'hamming') return 0.54 - 0.46 * Math.cos(x);
  return 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x);
}

/** Zero-phase amplitude of a symmetric filter at ω (rad/sample): h[α] + 2 Σ h[α − k] cos(ωk). */
export function firAmplitude(h: number[], omega: number): number {
  const a = (h.length - 1) / 2;
  let s = h[a]!;
  for (let k = 1; k <= a; k++) s += 2 * h[a - k]! * Math.cos(omega * k);
  return s;
}

export function solveFirwin(input: FirwinInput): FirwinResult {
  const { n, fs, fc, type, window } = input;
  const alpha = (n - 1) / 2;
  const wc = (2 * fc) / fs; // fraction of π
  const omegaC = Math.PI * wc;
  const taps: FirTap[] = [];
  for (let k = 0; k < n; k++) {
    const d = k - alpha;
    const lp = d === 0 ? omegaC / Math.PI : Math.sin(omegaC * d) / (Math.PI * d);
    const ideal = type === 'lowpass' ? lp : (d === 0 ? 1 : 0) - lp;
    const w = firWindowValue(window, k, n);
    taps.push({ n: k, ideal, w, h: ideal * w });
  }
  const h = taps.map((t) => t.h);
  const grid = 400;
  const response = Array.from({ length: grid + 1 }, (_, i) => {
    const f = (fs / 2) * (i / grid);
    const mag = Math.abs(firAmplitude(h, (2 * Math.PI * f) / fs));
    return { f, mag, db: 20 * Math.log10(Math.max(mag, 1e-12)) };
  });
  const gainAtCutoff = Math.abs(firAmplitude(h, omegaC));
  const info = FIR_WINDOWS[window];
  // Main-lobe width of the window, in Hz: width × π / N rad/sample.
  const transition = ((info.width / n) * fs) / 2;
  const low = type === 'lowpass';
  const passEdge = low ? fc - transition / 2 : fc + transition / 2;
  const stopEdge = low ? fc + transition / 2 : fc - transition / 2;
  const inPass = (f: number) => (low ? f <= passEdge : f >= passEdge);
  const inStop = (f: number) => (low ? f >= stopEdge : f <= stopEdge);
  // Measure on a finer grid than the plot so the peaks are not missed.
  const fine = 4000;
  let ripple: number | null = null;
  let worstStop: number | null = null;
  for (let i = 0; i <= fine; i++) {
    const f = (fs / 2) * (i / fine);
    if (!inPass(f) && !inStop(f)) continue;
    const mag = Math.abs(firAmplitude(h, (2 * Math.PI * f) / fs));
    if (inPass(f)) ripple = Math.max(ripple ?? 0, Math.abs(mag - 1));
    else if (inStop(f)) worstStop = Math.max(worstStop ?? 0, mag);
  }
  const attenuation = worstStop === null ? null : -20 * Math.log10(Math.max(worstStop, 1e-12));
  const lines = [
    `N = ${n} taps, so the delay is α = (N − 1)/2 = ${alpha} samples and the filter has linear phase (h[n] = h[N − 1 − n])`,
    `Cut-off ωc = 2π fc/fs = 2π × ${s4(fc)}/${s4(fs)} = ${s4(wc)}π rad/sample`,
    `Ideal ${low ? 'low-pass' : 'high-pass'} response: h_d[n] = ${low ? 'sin(ωc(n − α))/(π(n − α)), with ωc/π at n = α' : 'δ[n − α] − sin(ωc(n − α))/(π(n − α)), with 1 − ωc/π at n = α'}; centre tap h_d[${alpha}] = ${s4(taps[alpha]!.ideal)}`,
    `${info.name} window: ${info.formula}; h[n] = h_d[n] × w[n]`,
    `Gain at the cut-off: |H| = ${s4(gainAtCutoff)} (${s4(20 * Math.log10(Math.max(gainAtCutoff, 1e-12)))} dB); window filters cross about half-amplitude (−6 dB) there`,
    `Transition band ≈ ${info.width}π/N rad/sample = ${s4(transition)} Hz wide, so ${low ? `${passEdge <= 0 ? 'no passband is left (more taps needed), ' : `the passband ends near ${s4(passEdge)} Hz `}and the stopband starts near ${s4(Math.min(fs / 2, stopEdge))} Hz` : `the stopband ends near ${s4(Math.max(0, stopEdge))} Hz and ${passEdge >= fs / 2 ? 'no passband is left (more taps needed)' : `the passband starts near ${s4(passEdge)} Hz`}`}`,
    attenuation === null
      ? `The transition band covers the whole ${low ? 'upper' : 'lower'} band: use more taps to get a stopband`
      : `Measured: passband ripple ${ripple === null ? 'not measured (no passband left)' : `±${s4(ripple)} (${s4(20 * Math.log10(1 + ripple))} dB)`}; stopband attenuation ${s4(attenuation)} dB (the usual figure for ${info.name} is about ${info.textbook} dB)`,
  ];
  const answer = `${n}-tap ${low ? 'low-pass' : 'high-pass'} with a ${info.name} window: ${s4(20 * Math.log10(Math.max(gainAtCutoff, 1e-12)))} dB at ${s4(fc)} Hz${attenuation === null ? '' : `, stopband attenuation ${s4(attenuation)} dB`}.`;
  return { input, alpha, wc, taps, response, gainAtCutoff, transition, passEdge, stopEdge, ripple, attenuation, lines, answer };
}
