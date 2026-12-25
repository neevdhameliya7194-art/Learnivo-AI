/**
 * The two-transistor (npn) current mirror. The reference branch sets
 *   IREF = (VCC − VBE) / R,
 * and the output transistor, N times the emitter area, copies it:
 *   IOUT = N · IREF / (1 + (N + 1)/β) · (1 + (VOUT − VBE)/VA).
 * The first factor is the base-current error, the second the Early effect; the output resistance
 * is ro = VA / IOUT (current at VOUT = VBE) and the mirror needs VOUT ≥ VCE(sat). Deterministic, no AI.
 */

export const CURMIRROR_LIMITS = { maxVolts: 100, maxOhms: 1e7, maxBeta: 2000, maxRatio: 10, vceSat: 0.2 } as const;

export interface CurMirrorInput {
  vcc: number;
  /** Reference resistor in ohms. */
  r: number;
  vbe: number;
  beta: number;
  /** Early voltage in volts; Infinity leaves the Early effect out. */
  va: number;
  ratio: number;
  vout: number;
}

export interface CurMirrorResult {
  input: CurMirrorInput;
  iref: number;
  /** N·IREF, what a perfect mirror gives. */
  ideal: number;
  /** After the base-current error, at VOUT = VBE. */
  afterBase: number;
  iout: number;
  /** Percentage difference of iout from ideal. */
  errorPct: number;
  basePct: number;
  earlyPct: number;
  ro: number;
  saturated: boolean;
  /** Largest load resistor to VCC that keeps the output transistor active. */
  maxLoad: number;
  answer: string;
}

export const CURMIRROR_EXAMPLES = [
  { label: '1 mA mirror', vcc: '10', r: '9.3k', vbe: '0.7', beta: '100', va: '100', ratio: '1', vout: '5' },
  { label: 'Doubling, low β', vcc: '12', r: '11.3k', vbe: '0.7', beta: '50', va: '80', ratio: '2', vout: '0.7' },
  { label: 'Ideal transistors', vcc: '5', r: '43k', vbe: '0.7', beta: '2000', va: '', ratio: '1', vout: '3' },
  { label: 'Out of range', vcc: '10', r: '9.3k', vbe: '0.7', beta: '100', va: '100', ratio: '1', vout: '0.1' },
] as const;

export function fmtMirror(v: number): string {
  if (Math.abs(v) < 1e-15) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Amperes as A, mA, µA or nA. */
export function mirrorAmps(a: number): string {
  const x = Math.abs(a);
  const [s, u] = x >= 0.99995 ? [1, 'A'] : x >= 0.99995e-3 ? [1e3, 'mA'] : x >= 0.99995e-6 ? [1e6, 'µA'] : [1e9, 'nA'];
  return `${fmtMirror(a * s)} ${u}`;
}

/** Ohms as Ω, kΩ or MΩ. */
export function mirrorOhms(o: number): string {
  if (!Number.isFinite(o)) return 'infinite';
  return o >= 999950 ? `${fmtMirror(o / 1e6)} MΩ` : o >= 999.95 ? `${fmtMirror(o / 1e3)} kΩ` : `${fmtMirror(o)} Ω`;
}

export function parseCurMirror(t: { vcc: string; r: string; vbe: string; beta: string; va: string; ratio: string; vout: string }): { values?: CurMirrorInput; error?: string } {
  const L = CURMIRROR_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const m = /^([\d.]+)\s*([kKmM]?)(?:Ω|ohms?)?$/.exec(t.r.trim());
  const r = m ? num(m[1]!) * (m[2] === '' ? 1 : m[2]!.toLowerCase() === 'k' ? 1e3 : 1e6) : NaN;
  const vcc = num(t.vcc);
  if (!(vcc > 0) || vcc > L.maxVolts) return { error: `The supply is a number of volts above 0 and at most ${L.maxVolts}.` };
  if (!(r >= 1) || r > L.maxOhms) return { error: 'The resistor is 1 Ω to 10 MΩ, such as 9300 or 9.3k.' };
  const vbe = num(t.vbe);
  if (!(vbe > L.vceSat) || vbe > 1) return { error: 'VBE is a number of volts above 0.2 and at most 1, usually 0.7.' };
  if (vbe >= vcc) return { error: `The supply must be above VBE (${fmtMirror(vbe)} V), or no reference current flows.` };
  const beta = num(t.beta);
  if (!(beta >= 1) || beta > L.maxBeta) return { error: `β is a number from 1 to ${L.maxBeta}, such as 100.` };
  const va = t.va.trim() === '' ? Infinity : num(t.va);
  if (!(va >= 10)) return { error: 'The Early voltage is at least 10 V, such as 100. Leave it empty to ignore the Early effect.' };
  const ratio = num(t.ratio);
  if (!Number.isInteger(ratio) || ratio < 1 || ratio > L.maxRatio) return { error: `The area ratio N is a whole number from 1 to ${L.maxRatio}.` };
  const vout = num(t.vout);
  if (!(vout >= 0) || vout > vcc) return { error: `The output voltage is a number from 0 to the supply (${fmtMirror(vcc)} V).` };
  return { values: { vcc, r, vbe, beta, va, ratio, vout } };
}

/** Output current at any output voltage while the transistor is active. */
export function mirrorCurrent(i: CurMirrorInput, vout: number): number {
  const iref = (i.vcc - i.vbe) / i.r;
  return ((i.ratio * iref) / (1 + (i.ratio + 1) / i.beta)) * (1 + (vout - i.vbe) / i.va);
}

export function solveCurMirror(input: CurMirrorInput): CurMirrorResult {
  const { vcc, r, vbe, beta, va, ratio, vout } = input;
  const iref = (vcc - vbe) / r;
  const ideal = ratio * iref;
  const afterBase = mirrorCurrent(input, vbe);
  const iout = mirrorCurrent(input, vout);
  const pct = (a: number, b: number) => 100 * (a / b - 1);
  const errorPct = pct(iout, ideal);
  const basePct = pct(afterBase, ideal);
  const earlyPct = pct(iout, afterBase);
  const ro = va / afterBase;
  const saturated = vout < CURMIRROR_LIMITS.vceSat;
  // Iout falls slightly as VOUT falls, so the limit is reached exactly at VCE(sat).
  const maxLoad = (vcc - CURMIRROR_LIMITS.vceSat) / mirrorCurrent(input, CURMIRROR_LIMITS.vceSat);
  const f = fmtMirror;
  const off = Math.abs(errorPct) < 0.005 ? 'almost exactly' : `${f(Math.abs(errorPct))}% ${errorPct < 0 ? 'below' : 'above'}`;
  const answer = saturated
    ? `The reference current is ${mirrorAmps(iref)}, but at ${f(vout)} V the output transistor is saturated (it needs at least 0.2 V), so it no longer copies the current. In range it would give about ${mirrorAmps(afterBase)}.`
    : `The reference current is ${mirrorAmps(iref)} and the output is ${mirrorAmps(iout)} at ${f(vout)} V, ${off} the ideal ${mirrorAmps(ideal)}.`;
  return { input, iref, ideal, afterBase, iout, errorPct, basePct, earlyPct, ro, saturated, maxLoad, answer };
}
