/**
 * Force transmitted to the floor by a machine on springs and a viscous damper.
 *   ωn = √(k/m), r = ω/ωn
 *   TR = √[(1 + (2ζr)²) / ((1 − r²)² + (2ζr)²)]
 * TR = 1 at r = √2 for every damping ratio; the floor gets less than the full force only above it.
 * The stiffness for a target TR < 1 comes from a quadratic in r². Deterministic, no AI.
 */

export const TRANSMISS_LIMITS = { mass: [1, 50000], stiffness: [0.1, 1000000], zeta: [0, 1], speed: [30, 30000], force: [1, 1000000], target: [1, 90] } as const;

export interface TransmissInput {
  /** kg, kN/m in all, damping ratio, rev/min, N, percent of the force. */
  mass: number;
  stiffness: number;
  zeta: number;
  speed: number;
  force: number;
  target: number;
}

export type TransmissFields = Record<keyof TransmissInput, string>;

export interface TransmissResult {
  input: TransmissInput;
  /** rad/s. */
  omega: number;
  natural: number;
  /** Speed at resonance and the speed above which the springs help, rev/min. */
  resonance: number;
  helps: number;
  ratio: number;
  tr: number;
  /** N. */
  floor: number;
  /** Sinking of the springs under the weight, mm. */
  sink: number;
  /** Ratio and total stiffness (kN/m) for the target. */
  needRatio: number;
  needStiffness: number;
  zone: 'isolates' | 'edge' | 'worse' | 'resonance';
  answer: string;
}

export const TRANSMISS_EXAMPLES: { label: string; fields: TransmissFields }[] = [
  { label: 'Soft springs', fields: { mass: '200', stiffness: '320', zeta: '0.1', speed: '1500', force: '500', target: '10' } },
  { label: 'Too stiff', fields: { mass: '200', stiffness: '12000', zeta: '0.1', speed: '1500', force: '500', target: '10' } },
  { label: 'At resonance', fields: { mass: '200', stiffness: '4935', zeta: '0.1', speed: '1500', force: '500', target: '10' } },
];

export function fmtTransmiss(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Transmissibility at frequency ratio r. Infinite at resonance without damping. */
export function transmissRatio(r: number, zeta: number): number {
  const d = (2 * zeta * r) ** 2;
  return Math.sqrt((1 + d) / ((1 - r * r) ** 2 + d));
}

const NAMES: [keyof TransmissInput, string, string][] = [
  ['mass', 'mass', ' kg'],
  ['stiffness', 'stiffness', ' kN/m'],
  ['zeta', 'damping ratio', ''],
  ['speed', 'speed', ' rev/min'],
  ['force', 'shaking force', ' N'],
  ['target', 'target', ' %'],
];

export function parseTransmiss(f: TransmissFields): { values?: TransmissInput; error?: string } {
  const out = {} as TransmissInput;
  for (const [key, name, unit] of NAMES) {
    const s = f[key].trim();
    const v = /^\d*\.?\d+$/.test(s) ? Number(s) : NaN;
    const [lo, hi] = TRANSMISS_LIMITS[key];
    if (!(v >= lo && v <= hi)) return { error: `The ${name} must be a number from ${lo} to ${hi}${unit}.` };
    out[key] = v;
  }
  return { values: out };
}

export function solveTransmiss(input: TransmissInput): TransmissResult {
  const { mass, stiffness, zeta, speed, force, target } = input;
  const omega = (2 * Math.PI * speed) / 60;
  const natural = Math.sqrt((stiffness * 1000) / mass);
  const ratio = omega / natural;
  const tr = transmissRatio(ratio, zeta);
  const resonance = (natural * 60) / (2 * Math.PI);
  // T²R² − (2T² + 4ζ²(1 − T²))R + T² − 1 = 0 with R = r²; the last term is negative, so one root is positive.
  const T2 = (target / 100) ** 2;
  const b = 2 * T2 + 4 * zeta * zeta * (1 - T2);
  const needRatio = Math.sqrt((b + Math.sqrt(b * b + 4 * T2 * (1 - T2))) / (2 * T2));
  const needStiffness = (mass * (omega / needRatio) ** 2) / 1000;
  const zone = Math.abs(ratio - 1) < 0.05 ? 'resonance' : Math.abs(tr - 1) < 0.0005 ? 'edge' : tr < 1 ? 'isolates' : 'worse';
  const f = fmtTransmiss;
  const floor = tr * force;
  const says = !Number.isFinite(tr)
    ? 'This is resonance without damping: the force grows without limit.'
    : `${tr > 1 ? `The shaking force is ${f(force)} N, but ${f(floor)} N reaches the floor` : `${f(floor)} N of the ${f(force)} N reaches the floor`}, ${f(tr * 100)} %. ${{ isolates: `The springs hold back ${f((1 - tr) * 100)} %.`, edge: 'The springs change nothing here.', worse: 'The springs make it worse: the machine turns too slowly for them.', resonance: 'This is close to resonance, the worst place to run.' }[zone]}`;
  return { input, omega, natural, resonance, helps: resonance * Math.SQRT2, ratio, tr, floor, sink: (9.81 * mass) / stiffness, needRatio, needStiffness, zone, answer: `Frequency ratio ${f(ratio)}. ${says}` };
}
