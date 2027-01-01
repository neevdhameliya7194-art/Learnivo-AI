/**
 * RMS value, average value, form factor and crest factor of the usual waveforms.
 *   average (rectified) = mean of |v|,   RMS = √(mean of v²),
 *   form factor = RMS ÷ average,   crest (peak) factor = peak ÷ RMS.
 * A cheap average-reading meter measures the mean of |v| and multiplies it by π/(2√2) ≈ 1.111, which
 * is right for a pure sine only. Closed formulas, checked in the tests by adding up thin strips.
 * Deterministic, no AI.
 */

export const CREST_LIMITS = { peak: 1e5, load: 1e6 } as const;

export const CREST_SHAPES = {
  sine: { label: 'Sine' },
  half: { label: 'Half-wave rectified' },
  full: { label: 'Full-wave rectified' },
  square: { label: 'Square' },
  triangle: { label: 'Triangle' },
  saw: { label: 'Sawtooth from 0' },
  pulse: { label: 'Pulses from 0' },
  dimmer: { label: 'Lamp dimmer' },
} as const;

export type CrestShape = keyof typeof CREST_SHAPES;

export interface CrestInput {
  shape: CrestShape;
  /** Largest value of the sine or of the wave, V. */
  peak: number;
  /** Load, Ω. */
  load: number;
  /** Duty cycle in % for pulses, firing angle in degrees for the dimmer; 0 for the other shapes. */
  extra: number;
}

export interface CrestResult {
  input: CrestInput;
  /** Mean of v over a full cycle: what a DC meter shows. */
  dc: number;
  average: number;
  rms: number;
  /** Largest value really reached. */
  top: number;
  form: number;
  crest: number;
  /** Heat in the load, W. */
  power: number;
  /** Reading of an average-reading meter scaled for sines, V, and its error in %. */
  cheap: number;
  error: number;
  answer: string;
}

export interface CrestFields {
  shape: CrestShape;
  peak: string;
  load: string;
  duty: string;
  angle: string;
}

export const CREST_START: CrestFields = { shape: 'sine', peak: '325', load: '100', duty: '20', angle: '90' };

/** Four significant figures, with a real minus sign. */
export function fmtCrest(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCrest(f: CrestFields): { values?: CrestInput; error?: string } {
  const read = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const peak = read(f.peak);
  if (!(peak > 0 && peak <= CREST_LIMITS.peak)) return { error: 'The peak is above 0 and at most 100000 V.' };
  const load = read(f.load);
  if (!(load > 0 && load <= CREST_LIMITS.load)) return { error: 'The load is above 0 and at most 1000000 Ω.' };
  let extra = 0;
  if (f.shape === 'pulse') {
    extra = read(f.duty);
    if (!(extra >= 1 && extra <= 100)) return { error: 'The duty cycle is 1 to 100 %.' };
  }
  if (f.shape === 'dimmer') {
    extra = read(f.angle);
    if (!(extra >= 0 && extra <= 170)) return { error: 'The firing angle is 0 to 170°.' };
  }
  return { values: { shape: f.shape, peak, load, extra } };
}

/** The wave at a moment x of its cycle, 0 ≤ x < 1. */
export function crestWave({ shape, peak, extra }: CrestInput, x: number): number {
  const sine = Math.sin(2 * Math.PI * x);
  switch (shape) {
    case 'sine':
      return peak * sine;
    case 'half':
      return peak * Math.max(0, sine);
    case 'full':
      return peak * Math.abs(sine);
    case 'square':
      return x < 0.5 ? peak : -peak;
    case 'triangle':
      return peak * (x < 0.25 ? 4 * x : x < 0.75 ? 2 - 4 * x : 4 * x - 4);
    case 'saw':
      return peak * x;
    case 'pulse':
      return x * 100 < extra ? peak : 0;
    case 'dimmer':
      return ((x % 0.5) * 360 < extra ? 0 : peak) * sine;
  }
}

export function solveCrest(input: CrestInput): CrestResult {
  const { shape, peak, load, extra } = input;
  const a = (extra * Math.PI) / 180;
  const d = extra / 100;
  // Rectified average, RMS and true mean, each for a peak of 1.
  const [avg1, rms1, dc1] = {
    sine: [2 / Math.PI, Math.SQRT1_2, 0],
    half: [1 / Math.PI, 0.5, 1 / Math.PI],
    full: [2 / Math.PI, Math.SQRT1_2, 2 / Math.PI],
    square: [1, 1, 0],
    triangle: [0.5, 1 / Math.sqrt(3), 0],
    saw: [0.5, 1 / Math.sqrt(3), 0.5],
    pulse: [d, Math.sqrt(d), d],
    dimmer: [(1 + Math.cos(a)) / Math.PI, Math.sqrt((Math.PI - a + Math.sin(2 * a) / 2) / (2 * Math.PI)), 0],
  }[shape] as [number, number, number];
  const top = shape === 'dimmer' && extra > 90 ? peak * Math.sin(a) : peak;
  const [average, rms, dc] = [avg1 * peak, rms1 * peak, dc1 * peak];
  const cheap = (average * Math.PI) / (2 * Math.SQRT2);
  const [form, crest, power] = [rms / average, top / rms, (rms * rms) / load];
  const answer = `RMS = ${fmtCrest(rms)} V and average = ${fmtCrest(average)} V, so the form factor is ${fmtCrest(form)} and the crest factor is ${fmtCrest(crest)}. The load gets ${fmtCrest(power)} W.`;
  return { input, dc, average, rms, top, form, crest, power, cheap, error: 100 * (cheap / rms - 1), answer };
}
