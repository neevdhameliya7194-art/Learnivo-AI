/**
 * Large-signal power amplifiers with a sine output of peak Vp across a load RL (ideal transistors):
 *   Class A, series-fed (resistive collector load, Q-point at Vcc/2): ICQ = Vcc/(2RL), Pdc = Vcc²/(2RL),
 *     largest Vp = Vcc/2, transistor dissipation = Vcc²/(4RL) − Pout (largest with no signal), η ≤ 25 %.
 *   Class A, transformer-coupled (RL is the load seen at the primary): ICQ = Vcc/RL, Pdc = Vcc²/RL,
 *     largest Vp = Vcc, transistor dissipation = Pdc − Pout, η ≤ 50 %.
 *   Class B push-pull: each transistor conducts half a cycle; Pdc = 2·Vcc·Vp/(π·RL), largest Vp = Vcc,
 *     η = π·Vp/(4·Vcc) ≤ 78.54 %, both transistors together dissipate Pdc − Pout, most at Vp = 2Vcc/π.
 *   Pout = Vp²/(2RL) in every class.
 * Saturation voltages, crossover distortion and class AB bias are not modelled. Deterministic, no AI.
 */

export type AmpClassKind = 'series' | 'transformer' | 'pushpull';

export const AMPCLASS_LIMITS = { minV: 1, maxV: 1000, minR: 0.1, maxR: 100000 } as const;

export const AMPCLASS_KINDS: readonly { id: AmpClassKind; label: string; max: number }[] = [
  { id: 'series', label: 'Class A, series-fed', max: 0.25 },
  { id: 'transformer', label: 'Class A, transformer-coupled', max: 0.5 },
  { id: 'pushpull', label: 'Class B push-pull', max: Math.PI / 4 },
];

export interface AmpClassInput {
  kind: AmpClassKind;
  vcc: number;
  rl: number;
  vp: number;
}

export interface AmpClassPoint {
  vp: number;
  pout: number;
  pdc: number;
  pd: number;
  eff: number;
}

export interface AmpClassResult {
  input: AmpClassInput;
  label: string;
  /** Largest peak output before clipping. */
  vpMax: number;
  /** Quiescent collector current (class A) or 0 (class B). */
  icq: number;
  /** Peak load current. */
  ip: number;
  pout: number;
  pdc: number;
  /** Power turned into heat in the transistor(s). */
  pd: number;
  eff: number;
  /** Efficiency at full swing. */
  effMax: number;
  /** Worst transistor dissipation over every Vp from 0 to vpMax, and where it happens. */
  pdWorst: number;
  vpWorst: number;
  /** Curves from Vp = 0 to vpMax for the chart. */
  curve: AmpClassPoint[];
  answer: string;
}

export function ampClassShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const pct = (v: number) => `${ampClassShow(v * 100)}%`;

export function ampClassMaxSwing(kind: AmpClassKind, vcc: number): number {
  return kind === 'series' ? vcc / 2 : vcc;
}

export function parseAmpClass(kind: string, vccText: string, rlText: string, vpText: string): { values?: AmpClassInput; error?: string } {
  if (kind !== 'series' && kind !== 'transformer' && kind !== 'pushpull') return { error: 'Choose class A series-fed, class A transformer-coupled or class B push-pull.' };
  const { minV, maxV, minR, maxR } = AMPCLASS_LIMITS;
  const vcc = Number(vccText.trim());
  if (!vccText.trim() || !Number.isFinite(vcc) || vcc < minV || vcc > maxV) return { error: `The supply Vcc is from ${minV} to ${maxV} V.` };
  const rl = Number(rlText.trim());
  if (!rlText.trim() || !Number.isFinite(rl) || rl < minR || rl > maxR) return { error: `The load RL is from ${minR} to ${maxR} Ω.` };
  const vp = Number(vpText.trim());
  if (!vpText.trim() || !Number.isFinite(vp) || vp < 0) return { error: 'The peak output voltage Vp must be a number, 0 or more.' };
  const top = ampClassMaxSwing(kind, vcc);
  if (vp > top + 1e-9) return { error: `The peak output can be at most ${ampClassShow(top)} V here (${kind === 'series' ? 'Vcc/2' : 'Vcc'}); more would clip.` };
  return { values: { kind, vcc, rl, vp } };
}

function point(kind: AmpClassKind, vcc: number, rl: number, vp: number): AmpClassPoint {
  const pout = (vp * vp) / (2 * rl);
  let pdc: number;
  let pd: number;
  if (kind === 'series') {
    pdc = (vcc * vcc) / (2 * rl);
    pd = (vcc * vcc) / (4 * rl) - pout;
  } else if (kind === 'transformer') {
    pdc = (vcc * vcc) / rl;
    pd = pdc - pout;
  } else {
    pdc = (2 * vcc * vp) / (Math.PI * rl);
    pd = pdc - pout;
  }
  return { vp, pout, pdc, pd: Math.max(0, pd), eff: pdc > 0 ? pout / pdc : 0 };
}

export function solveAmpClass(input: AmpClassInput): AmpClassResult {
  const { kind, vcc, rl, vp } = input;
  const info = AMPCLASS_KINDS.find((k) => k.id === kind)!;
  const vpMax = ampClassMaxSwing(kind, vcc);
  const now = point(kind, vcc, rl, vp);
  const icq = kind === 'series' ? vcc / (2 * rl) : kind === 'transformer' ? vcc / rl : 0;
  const vpWorst = kind === 'pushpull' ? (2 * vcc) / Math.PI : 0;
  const pdWorst = point(kind, vcc, rl, vpWorst).pd;
  const effMax = point(kind, vcc, rl, vpMax).eff;
  const curve = Array.from({ length: 41 }, (_, i) => point(kind, vcc, rl, (vpMax * i) / 40));
  const heat = kind === 'pushpull' ? 'the two transistors dissipate' : 'the transistor dissipates';
  const worst = kind === 'pushpull' ? `most, ${ampClassShow(pdWorst)} W, at Vp = 2Vcc/π = ${ampClassShow(vpWorst)} V` : `most, ${ampClassShow(pdWorst)} W, with no signal`;
  const answer = `${info.label}: Pout = ${ampClassShow(now.pout)} W from Pdc = ${ampClassShow(now.pdc)} W, so η = ${pct(now.eff)} (at most ${pct(effMax)} at full swing). Now ${heat} ${ampClassShow(now.pd)} W; ${worst}.`;
  return { input, label: info.label, vpMax, icq, ip: vp / rl, pout: now.pout, pdc: now.pdc, pd: now.pd, eff: now.eff, effMax, pdWorst, vpWorst, curve, answer };
}
