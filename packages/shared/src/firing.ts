/**
 * Phase-controlled rectifiers with thyristors: the firing angle α delays the moment each half
 * cycle reaches the load, which sets the average output voltage. Single phase, ideal devices.
 * Deterministic, no AI.
 */

export type FiringCircuit = 'half' | 'semi' | 'full';
export type FiringLoad = 'r' | 'l';
export const FIRING_CIRCUITS: { id: FiringCircuit; name: string }[] = [
  { id: 'half', name: 'Half-wave, 1 SCR' },
  { id: 'semi', name: 'Semi: 2 SCRs, 2 diodes' },
  { id: 'full', name: 'Full: 4 SCRs' },
];

export interface FiringInput {
  circuit: FiringCircuit;
  /** r: resistor alone. l: so much inductance that the load current is constant (bridges only). */
  load: FiringLoad;
  /** RMS supply voltage, V. */
  vrms: number;
  /** Firing angle, degrees. */
  alpha: number;
  /** Load resistance, Ω. */
  r: number;
}

export interface FiringResult {
  input: FiringInput;
  vm: number;
  /** Average output voltage, V. */
  vdc: number;
  /** RMS output voltage, V. */
  vo: number;
  /** Average load current, A; null when the average voltage is negative. */
  idc: number | null;
  /** Average output voltage at α = 0. */
  most: number;
  /** Supply power factor; null when it is not defined. */
  pf: number | null;
  /** Where the output follows the supply, in degrees over one cycle: [from, to, sign of the supply]. */
  pieces: [number, number, 1 | -1][];
  inverting: boolean;
  lines: string[];
  answer: string;
}

export const showFiring = (x: number): string => (Math.abs(x) < 1e-9 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
const s4 = showFiring;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function parseFiring(f: { circuit: FiringCircuit; load: FiringLoad; vrms: string; alpha: string; r: string }): { values?: FiringInput; error?: string } {
  const num = (t: string) => Number(t.trim() || NaN);
  const [vrms, alpha, r] = [num(f.vrms), num(f.alpha), num(f.r)];
  if (!(vrms >= 1 && vrms <= 100000)) return { error: 'The supply must be 1 to 100000 V RMS.' };
  if (!(alpha >= 0 && alpha < 180)) return { error: 'The firing angle must be 0° or more and below 180°.' };
  if (!(r >= 0.01 && r <= 1e6)) return { error: 'The resistance must be 0.01 to 1000000 Ω.' };
  if (f.circuit === 'half' && f.load === 'l') return { error: 'The half-wave circuit is worked out for a resistor only. With one thyristor the current cannot stay constant.' };
  return { values: { circuit: f.circuit, load: f.load, vrms, alpha, r } };
}

/** Output voltage at an angle of the supply, 0° to 360°. */
export function firingWave(res: Pick<FiringResult, 'pieces' | 'vm'>, degrees: number): number {
  const p = res.pieces.find(([a, b]) => degrees >= a && degrees < b);
  return p ? p[2] * res.vm * Math.sin(rad(degrees)) : 0;
}

export function solveFiring(input: FiringInput): FiringResult {
  const { circuit, load, vrms, alpha, r } = input;
  const vm = vrms * Math.SQRT2;
  const a = rad(alpha);
  const full = circuit === 'full' && load === 'l';
  const pieces: FiringResult['pieces'] =
    circuit === 'half' ? [[alpha, 180, 1]] : full ? [[0, alpha, -1], [alpha, 180 + alpha, 1], [180 + alpha, 360, -1]] : [[alpha, 180, 1], [180 + alpha, 360, -1]];
  const vdc = circuit === 'half' ? (vm / (2 * Math.PI)) * (1 + Math.cos(a)) : full ? ((2 * vm) / Math.PI) * Math.cos(a) : (vm / Math.PI) * (1 + Math.cos(a));
  // Share of the mean square that is left once the first α of every half cycle is cut away.
  const share = 1 - alpha / 180 + Math.sin(2 * a) / (2 * Math.PI);
  const vo = full ? vrms : circuit === 'half' ? vrms * Math.sqrt(share / 2) : vrms * Math.sqrt(share);
  const most = circuit === 'half' ? vm / Math.PI : (2 * vm) / Math.PI;
  const inverting = vdc < -1e-9;
  const idc = inverting ? null : vdc / r;
  // Resistor: P = Vo²/R and I = Vo/R, so the power factor is Vo/Vs.
  // Constant current I: P = Vdc·I. The supply carries I for the whole cycle (full) or for 180° − α of each half cycle (semi).
  const pf = load === 'r' ? vo / vrms : inverting ? null : vdc / (vrms * (full ? 1 : Math.sqrt(1 - alpha / 180)));
  const cos = Math.cos(a) < -1e-9 ? `(${s4(Math.cos(a))})` : s4(Math.cos(a));
  const formula =
    circuit === 'half'
      ? `Vdc = Vm(1 + cos α) ÷ 2π = ${s4(vm)} × (1 + ${cos}) ÷ 2π = ${s4(vdc)} V.`
      : full
        ? `Vdc = 2Vm·cos α ÷ π = 2 × ${s4(vm)} × ${cos} ÷ π = ${s4(vdc)} V.`
        : `Vdc = Vm(1 + cos α) ÷ π = ${s4(vm)} × (1 + ${cos}) ÷ π = ${s4(vdc)} V.`;
  return {
    input,
    vm,
    vdc,
    vo,
    idc,
    most,
    pf,
    pieces,
    inverting,
    lines: [
      `Vm = √2 × ${s4(vrms)} = ${s4(vm)} V.`,
      formula,
      full
        ? `RMS output: the output follows ±Vm·sin θ all the time, so Vo = Vs = ${s4(vo)} V.`
        : `RMS output: Vo = Vs·√(${circuit === 'half' ? '½(' : ''}1 − α/π + sin 2α ÷ 2π${circuit === 'half' ? ')' : ''}) = ${s4(vo)} V.`,
      inverting
        ? 'The average is negative. The bridge can work like this only if the load has a source of its own, such as a machine being braked, that keeps the current flowing. Power then goes back to the supply.'
        : `Idc = Vdc ÷ R = ${s4(vdc)} ÷ ${s4(r)} = ${s4(idc!)} A.`,
      ...(pf === null ? [] : [load === 'r' ? `Supply power factor = Vo ÷ Vs = ${s4(pf)}.` : `Supply power factor = Vdc·I ÷ (Vs × RMS supply current) = ${s4(pf)}${full ? ', which is 0.9 cos α' : ''}.`]),
    ],
    answer: `The average output is ${s4(vdc)} V at α = ${s4(alpha)}°. ${inverting ? 'It is negative, so the bridge works as an inverter.' : `That is ${s4((100 * vdc) / most)}% of the ${s4(most)} V at α = 0, and drives ${s4(idc!)} A.`}`,
  };
}
