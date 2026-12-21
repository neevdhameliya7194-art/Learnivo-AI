/**
 * Voltage regulation of an alternator (synchronous generator) by the EMF, or synchronous
 * impedance, method. Per phase, with the terminal voltage V as the reference phasor and the
 * armature current I at angle −φ (lagging) or +φ (leading):
 *   E = V + I (Ra + j Xs),  regulation = (|E| − V) ÷ V × 100 %,  load angle δ = arg E.
 * Three-phase machines are taken as star connected (V = VL ÷ √3, I = S ÷ (√3 VL)). Xs is given
 * directly or found from open- and short-circuit tests at the same field current:
 *   Zs = Voc(phase) ÷ Isc,  Xs = √(Zs² − Ra²).
 * The method ignores saturation, so it overestimates the regulation (the "pessimistic" method).
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const SYNCGEN_LIMITS = { maxKva: 1000000, maxVolts: 1000000, maxOhms: 100000, maxLoad: 2 } as const;

export type SyncGenPf = 'lag' | 'lead';

export interface SyncGenInput {
  phases: 1 | 3;
  /** Rating, kVA. */
  kva: number;
  /** Rated (line) voltage, V. */
  vl: number;
  /** Armature resistance per phase, Ω. */
  ra: number;
  source: 'xs' | 'test';
  /** Synchronous reactance per phase, Ω (source 'xs'). */
  xs: number;
  /** Open-circuit line voltage and short-circuit current at the same field current (source 'test'). */
  voc: number;
  isc: number;
  pf: number;
  kind: SyncGenPf;
  /** Load as a fraction of full load. */
  load: number;
}

export interface SyncGenPoint {
  pf: number;
  kind: SyncGenPf | 'unity';
  e: number;
  reg: number;
}

export interface SyncGenResult {
  input: SyncGenInput;
  /** Phase voltage and current. */
  v: number;
  i: number;
  iFull: number;
  zs: number;
  xs: number;
  /** Generated EMF per phase: real and imaginary parts and magnitude. */
  er: number;
  ei: number;
  e: number;
  /** Line value of E (×√3 for three-phase). */
  eLine: number;
  /** Load angle, degrees. */
  delta: number;
  reg: number;
  /** Leading power factor that gives zero regulation at this load, if there is one. */
  zeroPf: number | null;
  /** Regulation at the same load for 0.6 to 1 lagging and leading. */
  curve: SyncGenPoint[];
  steps: string[];
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  return s ? Number(s) : NaN;
};

const deg = (rad: number) => (rad * 180) / Math.PI;

/** EMF per phase for phase voltage v, current i, power factor angle φ (lag positive). */
export function syncGenEmf(v: number, i: number, ra: number, xs: number, phi: number): { er: number; ei: number; e: number } {
  // I = i (cos φ − j sin φ); I (Ra + j Xs) = i[(Ra cos φ + Xs sin φ) + j (Xs cos φ − Ra sin φ)].
  const er = v + i * (ra * Math.cos(phi) + xs * Math.sin(phi));
  const ei = i * (xs * Math.cos(phi) - ra * Math.sin(phi));
  return { er, ei, e: Math.hypot(er, ei) };
}

export function parseSyncGen(
  phasesText: string,
  kvaText: string,
  vlText: string,
  raText: string,
  source: string,
  xsText: string,
  vocText: string,
  iscText: string,
  pfText: string,
  kind: string,
  loadText: string,
): { values?: SyncGenInput; error?: string } {
  const phases = Number(phasesText);
  if (phases !== 1 && phases !== 3) return { error: 'Choose a single-phase or a three-phase (star) alternator.' };
  const kva = toNum(kvaText);
  if (!Number.isFinite(kva) || kva <= 0 || kva > SYNCGEN_LIMITS.maxKva) return { error: `The rating must be above 0 and at most ${SYNCGEN_LIMITS.maxKva} kVA.` };
  const vl = toNum(vlText);
  if (!Number.isFinite(vl) || vl <= 0 || vl > SYNCGEN_LIMITS.maxVolts) return { error: `The rated voltage must be above 0 and at most ${SYNCGEN_LIMITS.maxVolts} V.` };
  const ra = toNum(raText);
  if (!Number.isFinite(ra) || ra < 0 || ra > SYNCGEN_LIMITS.maxOhms) return { error: `The armature resistance must be from 0 to ${SYNCGEN_LIMITS.maxOhms} Ω per phase.` };
  if (source !== 'xs' && source !== 'test') return { error: 'Choose whether Xs is given or found from the open- and short-circuit tests.' };
  let xs = NaN;
  let voc = NaN;
  let isc = NaN;
  if (source === 'xs') {
    xs = toNum(xsText);
    if (!Number.isFinite(xs) || xs <= 0 || xs > SYNCGEN_LIMITS.maxOhms) return { error: `The synchronous reactance must be above 0 and at most ${SYNCGEN_LIMITS.maxOhms} Ω per phase.` };
  } else {
    voc = toNum(vocText);
    if (!Number.isFinite(voc) || voc <= 0 || voc > SYNCGEN_LIMITS.maxVolts) return { error: `The open-circuit voltage must be above 0 and at most ${SYNCGEN_LIMITS.maxVolts} V.` };
    isc = toNum(iscText);
    if (!Number.isFinite(isc) || isc <= 0 || isc > 1e7) return { error: 'The short-circuit current must be above 0 A.' };
    const zs = (phases === 3 ? voc / Math.sqrt(3) : voc) / isc;
    if (zs <= ra) return { error: `The synchronous impedance from the tests (${sig4(zs)} Ω) must be larger than Ra, or no reactance is left.` };
  }
  const pf = toNum(pfText);
  if (!Number.isFinite(pf) || pf <= 0 || pf > 1) return { error: 'The power factor must be above 0 and at most 1, such as 0.8.' };
  if (kind !== 'lag' && kind !== 'lead') return { error: 'Choose a lagging or a leading power factor.' };
  const load = toNum(loadText);
  if (!Number.isFinite(load) || load <= 0 || load > SYNCGEN_LIMITS.maxLoad) return { error: `The load must be above 0 and at most ${SYNCGEN_LIMITS.maxLoad} times full load, such as 1 or 0.5.` };
  return { values: { phases, kva, vl, ra, source, xs, voc, isc, pf, kind, load } };
}

const pfName = (pf: number, kind: SyncGenPf | 'unity') => (kind === 'unity' || pf === 1 ? 'unity power factor' : `${sig4(pf)} ${kind === 'lag' ? 'lagging' : 'leading'}`);

export function solveSyncGen(input: SyncGenInput): SyncGenResult {
  const { phases, kva, vl, ra, source, pf, kind, load } = input;
  const three = phases === 3;
  const v = three ? vl / Math.sqrt(3) : vl;
  const iFull = three ? (kva * 1000) / (Math.sqrt(3) * vl) : (kva * 1000) / vl;
  const i = load * iFull;
  const steps: string[] = [];
  steps.push(
    three
      ? `Star connected: V = ${sig4(vl)} ÷ √3 = ${sig4(v)} V per phase; full-load I = ${sig4(kva)} × 1000 ÷ (√3 × ${sig4(vl)}) = ${sig4(iFull)} A.`
      : `V = ${sig4(v)} V; full-load I = ${sig4(kva)} × 1000 ÷ ${sig4(vl)} = ${sig4(iFull)} A.`,
  );
  if (load !== 1) steps.push(`At ${sig4(load)} × full load, I = ${sig4(i)} A.`);
  let zs: number;
  let xs: number;
  if (source === 'test') {
    const vocPh = three ? input.voc / Math.sqrt(3) : input.voc;
    zs = vocPh / input.isc;
    xs = Math.sqrt(zs * zs - ra * ra);
    steps.push(`Zs = ${three ? `(${sig4(input.voc)} ÷ √3)` : sig4(input.voc)} ÷ ${sig4(input.isc)} = ${sig4(zs)} Ω; Xs = √(Zs² − Ra²) = √(${sig4(zs)}² − ${sig4(ra)}²) = ${sig4(xs)} Ω.`);
  } else {
    xs = input.xs;
    zs = Math.hypot(ra, xs);
  }
  const phi = Math.acos(pf) * (kind === 'lag' ? 1 : -1);
  const { er, ei, e } = syncGenEmf(v, i, ra, xs, phi);
  const sinPhi = Math.sin(Math.abs(phi));
  const cosPhi = pf;
  const sgn = kind === 'lag' ? '+' : '−';
  steps.push(`cos φ = ${sig4(cosPhi)}, sin φ = ${sig4(sinPhi)}. I·Ra = ${sig4(i * ra)} V and I·Xs = ${sig4(i * xs)} V.`);
  steps.push(
    `E = √((V cos φ + I·Ra)² + (V sin φ ${sgn} I·Xs)²) = √(${sig4(v * cosPhi + i * ra)}² + ${sig4(v * sinPhi + (kind === 'lag' ? 1 : -1) * i * xs)}²) = ${sig4(e)} V per phase${three ? ` (${sig4(e * Math.sqrt(3))} V line)` : ''}.`,
  );
  const reg = ((e - v) / v) * 100;
  const delta = deg(Math.atan2(ei, er));
  steps.push(`Regulation = (E − V) ÷ V × 100 = (${sig4(e)} − ${sig4(v)}) ÷ ${sig4(v)} × 100 = ${sig4(reg)} %. Load angle δ = ${sig4(delta)}° (E ahead of V).`);
  // Zero regulation: E(φ) − V for leading φ from 0 to 90°; E falls as the lead grows, so bisect.
  const f = (a: number) => syncGenEmf(v, i, ra, xs, -a).e - v;
  let zeroPf: number | null = null;
  if (f(0) > 0 && f(Math.PI / 2) < 0) {
    let lo = 0;
    let hi = Math.PI / 2;
    for (let k = 0; k < 80; k++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > 0) lo = mid;
      else hi = mid;
    }
    zeroPf = Math.cos((lo + hi) / 2);
  }
  const curve: SyncGenPoint[] = [];
  for (const p of [0.6, 0.7, 0.8, 0.9]) {
    const x = syncGenEmf(v, i, ra, xs, -Math.acos(p)).e;
    curve.push({ pf: p, kind: 'lead', e: x, reg: ((x - v) / v) * 100 });
  }
  const u = syncGenEmf(v, i, ra, xs, 0).e;
  curve.push({ pf: 1, kind: 'unity', e: u, reg: ((u - v) / v) * 100 });
  for (const p of [0.9, 0.8, 0.7, 0.6]) {
    const x = syncGenEmf(v, i, ra, xs, Math.acos(p)).e;
    curve.push({ pf: p, kind: 'lag', e: x, reg: ((x - v) / v) * 100 });
  }
  const at = load === 1 ? 'full load' : `${sig4(load)} × full load`;
  const answer = `E = ${sig4(e)} V per phase${three ? ` (${sig4(e * Math.sqrt(3))} V line)` : ''}, so the regulation at ${at}, ${pfName(pf, kind)} is ${sig4(reg)} % with load angle δ = ${sig4(delta)}°.`;
  return { input, v, i, iFull, zs, xs, er, ei, e, eLine: three ? e * Math.sqrt(3) : e, delta, reg, zeroPf, curve, steps, answer };
}
