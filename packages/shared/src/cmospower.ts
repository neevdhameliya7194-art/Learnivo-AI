/**
 * Power of a CMOS chip at two operating points (voltage and frequency scaling):
 *   dynamic P = α·C·V²·f,  leakage P = V·I,  time for N cycles = N/f,  energy = P × time
 * C in nF with f in GHz gives watts directly. Deterministic, no AI.
 */

export const CMOSPOWER_LIMITS = { maxC: 1000, maxV: 5, maxF: 10, maxI: 100, maxN: 1000 } as const;

export interface CmosPowerInput {
  activity: number;
  /** Total switched capacitance, nF. */
  cap: number;
  /** Leakage current, A. */
  leak: number;
  /** Length of the job, billions of clock cycles. */
  cycles: number;
  a: { v: number; f: number };
  b: { v: number; f: number };
}

export interface PowerPoint {
  v: number;
  f: number;
  dynamic: number;
  leakage: number;
  total: number;
  /** Seconds for the job. */
  time: number;
  dynamicE: number;
  leakageE: number;
  energy: number;
  /** Energy × delay, J·s. */
  edp: number;
}

export interface CmosPowerResult {
  input: CmosPowerInput;
  a: PowerPoint;
  b: PowerPoint;
  /** Changes from A to B in per cent. */
  powerChange: number;
  energyChange: number;
  timeChange: number;
  answer: string;
}

export const CMOSPOWER_EXAMPLES = [
  { label: 'Lower V and f', activity: '0.2', cap: '50', leak: '2', cycles: '30', av: '1.2', af: '3', bv: '0.9', bf: '2' },
  { label: 'Lower f only', activity: '0.2', cap: '50', leak: '2', cycles: '30', av: '1.2', af: '3', bv: '1.2', bf: '1.5' },
  { label: 'Overclock', activity: '0.15', cap: '40', leak: '1.5', cycles: '20', av: '1.1', af: '4', bv: '1.35', bf: '5' },
] as const;

export type CmosPowerText = Record<'activity' | 'cap' | 'leak' | 'cycles' | 'av' | 'af' | 'bv' | 'bf', string>;

export function fmtPower(v: number): string {
  return Math.abs(v) < 1e-12 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCmosPower(t: CmosPowerText): { values?: CmosPowerInput; error?: string } {
  const L = CMOSPOWER_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const activity = num(t.activity);
  if (!(activity > 0 && activity <= 1)) return { error: 'The activity factor is above 0 and at most 1.' };
  const cap = num(t.cap);
  if (!(cap > 0 && cap <= L.maxC)) return { error: `The capacitance is a number of nF above 0, up to ${L.maxC}.` };
  const leak = num(t.leak);
  if (!(leak >= 0 && leak <= L.maxI)) return { error: `The leakage current is a number of amperes from 0 to ${L.maxI}.` };
  const cycles = num(t.cycles);
  if (!(cycles > 0 && cycles <= L.maxN)) return { error: `The job is a number of billions of cycles above 0, up to ${L.maxN}.` };
  const [av, bv] = [num(t.av), num(t.bv)];
  if (![av, bv].every((v) => v > 0 && v <= L.maxV)) return { error: `Each voltage is above 0 V and at most ${L.maxV} V.` };
  const [af, bf] = [num(t.af), num(t.bf)];
  if (![af, bf].every((v) => v > 0 && v <= L.maxF)) return { error: `Each frequency is above 0 GHz and at most ${L.maxF} GHz.` };
  return { values: { activity, cap, leak, cycles, a: { v: av, f: af }, b: { v: bv, f: bf } } };
}

export function powerAt(i: CmosPowerInput, p: { v: number; f: number }): PowerPoint {
  const dynamic = i.activity * i.cap * p.v ** 2 * p.f;
  const leakage = p.v * i.leak;
  const time = i.cycles / p.f;
  const total = dynamic + leakage;
  return { v: p.v, f: p.f, dynamic, leakage, total, time, dynamicE: dynamic * time, leakageE: leakage * time, energy: total * time, edp: total * time * time };
}

/** "falls by 5%", "rises by 5%" or "stays the same". */
export function powerChangeWords(change: number): string {
  return Math.abs(change) < 1e-9 ? 'stays the same' : `${change < 0 ? 'falls' : 'rises'} by ${fmtPower(Math.abs(change))}%`;
}

export function solveCmosPower(input: CmosPowerInput): CmosPowerResult {
  const a = powerAt(input, input.a);
  const b = powerAt(input, input.b);
  const pc = (x: number, y: number) => (y / x - 1) * 100;
  const f = fmtPower;
  const energyChange = pc(a.energy, b.energy);
  const answer = `Power goes from ${f(a.total)} W to ${f(b.total)} W, and the energy for the job from ${f(a.energy)} J to ${f(b.energy)} J.`;
  return { input, a, b, powerChange: pc(a.total, b.total), energyChange, timeChange: pc(a.time, b.time), answer };
}
