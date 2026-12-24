/**
 * The emitter-coupled (long-tailed) differential amplifier with two matched npn transistors, a
 * collector resistor RC on each side and a tail resistor RE to −VEE, both bases near 0 V:
 *   tail current I = (VEE − 0.7) / RE, half in each transistor, re = 26 mV / (I/2),
 *   VC = VCC − (I/2)·RC, differential gain (one output) Ad = RC / (2·re), between the collectors RC / re,
 *   common-mode gain (one output) Ac = RC / (2·RE + re), CMRR = Ad / Ac = (2·RE + re) / (2·re),
 *   differential input resistance 2·β·re.
 * Since re follows the tail current, CMRR = (VEE − 0.7)/52 mV + ½: changing RE alone does not alter it.
 * Large-signal share of the tail current: i1 = I / (1 + e^(−vd/26 mV)). IC ≈ IE. Deterministic, no AI.
 */

export const DIFF_AMP_VT = 26;

export interface DiffAmpInput {
  vcc: number;
  vee: number;
  /** kΩ */
  rc: number;
  /** kΩ */
  re: number;
  beta: number;
  /** Input signals at the two bases, mV. */
  v1: number;
  v2: number;
}

export interface DiffAmpResult {
  input: DiffAmpInput;
  /** Tail current, mA. */
  tail: number;
  /** Emitter current of each transistor, mA. */
  ie: number;
  /** Dynamic emitter resistance, Ω. */
  reDyn: number;
  vc: number;
  active: boolean;
  ad: number;
  adBoth: number;
  ac: number;
  cmrr: number;
  cmrrDb: number;
  /** Differential input resistance, kΩ. */
  rin: number;
  vd: number;
  vcm: number;
  /** Output at the second collector, mV: Ad·vd − Ac·vcm. */
  vo: number;
  /** Part of vo from each input, mV. */
  voD: number;
  voC: number;
  /** |vd| small enough for the straight-line gain (under 26 mV). */
  small: boolean;
  steps: string[];
  answer: string;
}

export function diffAmpShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Share of the tail current in transistor 1 for a differential input vd (mV). */
export function diffAmpShare(vd: number): number {
  return 1 / (1 + Math.exp(-vd / DIFF_AMP_VT));
}

export function parseDiffAmp(t: Record<keyof DiffAmpInput, string>): { values?: DiffAmpInput; error?: string } {
  const spec: [keyof DiffAmpInput, string, number, number][] = [
    ['vcc', 'VCC', 1, 100],
    ['vee', 'VEE (type it as a positive number)', 1, 100],
    ['rc', 'RC in kΩ', 0.01, 1000],
    ['re', 'RE in kΩ', 0.01, 10000],
    ['beta', 'β', 10, 1000],
    ['v1', 'v1 in mV', -1000, 1000],
    ['v2', 'v2 in mV', -1000, 1000],
  ];
  const values = {} as DiffAmpInput;
  for (const [key, name, lo, hi] of spec) {
    const s = t[key].trim().replace(/−/g, '-');
    const v = s === '' ? NaN : Number(s);
    if (!(v >= lo && v <= hi)) return { error: `${name} must be a number from ${diffAmpShow(lo)} to ${hi}.` };
    values[key] = v;
  }
  return { values };
}

export function solveDiffAmp(input: DiffAmpInput): DiffAmpResult {
  const { vcc, vee, rc, re, beta, v1, v2 } = input;
  const s = diffAmpShow;
  const tail = (vee - 0.7) / re;
  const ie = tail / 2;
  const reDyn = DIFF_AMP_VT / ie;
  const vc = vcc - ie * rc;
  // The bases sit at 0 V, so the collectors must stay above 0 V.
  const active = vc > 0;
  const RC = rc * 1000;
  const RE = re * 1000;
  const adBoth = RC / reDyn;
  const ad = adBoth / 2;
  const ac = RC / (2 * RE + reDyn);
  const cmrr = ad / ac;
  const cmrrDb = 20 * Math.log10(cmrr);
  const rin = (2 * beta * reDyn) / 1000;
  const vd = v1 - v2;
  const vcm = (v1 + v2) / 2;
  const voD = ad * vd;
  const voC = -ac * vcm;
  const vo = voD + voC;
  const small = Math.abs(vd) < DIFF_AMP_VT;
  const steps = [
    `Tail current I = (VEE − 0.7)/RE = (${s(vee)} − 0.7)/${s(re)} = ${s(tail)} mA, so each transistor carries ${s(ie)} mA.`,
    `Collector voltage VC = VCC − IC·RC = ${s(vcc)} − ${s(ie)} × ${s(rc)} = ${s(vc)} V${active ? ', above the bases at 0 V, so both transistors are active.' : ': not possible above the bases at 0 V, so the transistors saturate.'}`,
    `re = 26 mV / IE = 26/${s(ie)} = ${s(reDyn)} Ω.`,
    `Differential gain at one collector Ad = RC/(2re) = ${s(RC)}/(2 × ${s(reDyn)}) = ${s(ad)}; between the two collectors it is RC/re = ${s(adBoth)}.`,
    `Common-mode gain Ac = RC/(2RE + re) = ${s(RC)}/(2 × ${s(RE)} + ${s(reDyn)}) = ${s(ac)}.`,
    `CMRR = Ad/Ac = ${s(cmrr)} = 20 log₁₀(${s(cmrr)}) = ${s(cmrrDb)} dB.`,
    `Inputs: vd = v1 − v2 = ${s(vd)} mV and vcm = (v1 + v2)/2 = ${s(vcm)} mV. Output at the second collector vo = Ad·vd − Ac·vcm = ${s(voD)} − ${s(ac * vcm)} = ${s(vo)} mV.`.replace('− −', '+ '),
  ];
  const answer = !active
    ? `Not a working amplifier: VC would be ${s(vc)} V, below the bases at 0 V, so both transistors saturate. Use a smaller RC or a larger RE.`
    : `Differential gain ${s(ad)}, common-mode gain ${s(ac)}, CMRR ${s(cmrr)} (${s(cmrrDb)} dB), each transistor at ${s(ie)} mA.`;
  return { input, tail, ie, reDyn, vc, active, ad, adBoth, ac, cmrr, cmrrDb, rin, vd, vcm, vo, voD, voC, small, steps, answer };
}
