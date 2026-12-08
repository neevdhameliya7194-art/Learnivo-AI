/**
 * DC bias (Q-point) of an npn transistor in three standard circuits: fixed bias, emitter-stabilised
 * bias and voltage-divider bias (exact Thevenin analysis). Voltages in volts, resistances in kΩ,
 * currents in mA. Saturation uses the usual textbook approximation VCE(sat) ≈ 0.
 * Deterministic, no AI.
 */

export type BjtBias = 'fixed' | 'emitter' | 'divider';
export const BJT_BIASES: { id: BjtBias; name: string; about: string }[] = [
  { id: 'fixed', name: 'Fixed bias', about: 'RB from VCC to the base, RC in the collector, emitter grounded.' },
  { id: 'emitter', name: 'Emitter bias', about: 'RB from VCC to the base, RC in the collector and RE in the emitter.' },
  { id: 'divider', name: 'Voltage divider', about: 'R1 from VCC to the base and R2 from the base to ground, RC in the collector and RE in the emitter.' },
];

export interface BjtInput {
  bias: BjtBias;
  vcc: number;
  beta: number;
  vbe: number;
  /** Base resistor for fixed and emitter bias; unused for the divider. */
  rb: number;
  r1: number;
  r2: number;
  rc: number;
  /** Zero for fixed bias. */
  re: number;
}

export type BjtRegion = 'active' | 'saturation' | 'cutoff';

export interface BjtResult {
  input: BjtInput;
  region: BjtRegion;
  /** mA. */
  ib: number;
  ic: number;
  ie: number;
  vce: number;
  vb: number;
  vc: number;
  ve: number;
  icSat: number;
  /** Thevenin voltage and resistance (kΩ) seen by the base; the divider only. */
  vth?: number;
  rth?: number;
  answer: string;
  lines: { id: string; text: string }[];
  regionLine: string;
  loadLine: string;
  /** Divider only: whether the quick approximate method (ignore the base current) would be fair. */
  stiffLine?: string;
}

/** Four significant figures, without trailing zeros. */
export const showBjt = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
/** A current given in mA, shown in µA when it is below 1 mA. */
export const showCurrent = (mA: number): string => (Math.abs(mA) < 1 && mA !== 0 ? `${showBjt(mA * 1000)} µA` : `${showBjt(mA)} mA`);

const mA = (x: number) => `${showBjt(x)} mA`;

const num = (text: string) => {
  const t = text.trim().replace('−', '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export interface BjtFields {
  vcc: string;
  beta: string;
  vbe: string;
  rb: string;
  r1: string;
  r2: string;
  rc: string;
  re: string;
}

export function parseBjt(bias: BjtBias, f: BjtFields): { values?: BjtInput; error?: string } {
  const need: [keyof BjtFields, string, number, number, string][] = [
    ['vcc', 'VCC', 0, 100, 'V'],
    ['beta', 'β', 1, 1000, ''],
    ['vbe', 'VBE', 0, 2, 'V'],
    ...(bias === 'divider' ? ([['r1', 'R1', 0, 100000, 'kΩ'], ['r2', 'R2', 0, 100000, 'kΩ']] as [keyof BjtFields, string, number, number, string][]) : ([['rb', 'RB', 0, 100000, 'kΩ']] as [keyof BjtFields, string, number, number, string][])),
    ['rc', 'RC', 0, 100000, 'kΩ'],
    ...(bias === 'fixed' ? [] : ([['re', 'RE', 0, 100000, 'kΩ']] as [keyof BjtFields, string, number, number, string][])),
  ];
  const v: Record<string, number> = { rb: 0, r1: 0, r2: 0, re: 0 };
  for (const [key, name, lo, hi, unit] of need) {
    const text = f[key];
    if (text.trim() === '') return { error: `Type ${name}${unit ? ` in ${unit}` : ''}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `${name}: "${text.trim()}" is not a number.` };
    if (key === 'beta' && x < lo) return { error: 'β must be at least 1.' };
    if (key === 'vbe' && x < 0) return { error: 'VBE cannot be negative. Use about 0.7 V for silicon.' };
    if (key !== 'beta' && key !== 'vbe' && x <= lo) return { error: `${name} must be more than 0.` };
    if (x > hi) return { error: `${name} is too large: use ${hi.toLocaleString('en-US')}${unit ? ` ${unit}` : ''} or less.` };
    v[key] = x;
  }
  return { values: { bias, vcc: v.vcc!, beta: v.beta!, vbe: v.vbe!, rb: v.rb!, r1: v.r1!, r2: v.r2!, rc: v.rc!, re: v.re! } };
}

export function solveBjt(input: BjtInput): BjtResult {
  const { bias, vcc, beta, vbe, rb, r1, r2, rc } = input;
  const re = bias === 'fixed' ? 0 : input.re;
  const n = showBjt;
  const lines: BjtResult['lines'] = [];
  let drive = vcc;
  let rBase = rb;
  let vth: number | undefined;
  let rth: number | undefined;
  if (bias === 'divider') {
    vth = (vcc * r2) / (r1 + r2);
    rth = (r1 * r2) / (r1 + r2);
    drive = vth;
    rBase = rth;
    lines.push({ id: 'vth', text: `Thevenin voltage at the base: VTH = VCC × R2/(R1 + R2) = ${n(vcc)} × ${n(r2)}/(${n(r1)} + ${n(r2)}) = ${n(vth)} V` });
    lines.push({ id: 'rth', text: `Thevenin resistance: RTH = R1 ∥ R2 = (${n(r1)} × ${n(r2)})/(${n(r1)} + ${n(r2)}) = ${n(rth)} kΩ` });
  }
  const dName = bias === 'divider' ? 'VTH' : 'VCC';
  const rName = bias === 'divider' ? 'RTH' : 'RB';
  const icSat = vcc / (rc + re);
  const satText = re > 0 ? `IC(sat) ≈ VCC/(RC + RE) = ${n(vcc)}/(${n(rc)} + ${n(re)}) = ${mA(icSat)}` : `IC(sat) ≈ VCC/RC = ${n(vcc)}/${n(rc)} = ${mA(icSat)}`;
  const base = { input: { ...input, re }, icSat, vth, rth };
  const loadLine = `DC load line: from VCE = ${n(vcc)} V at IC = 0 (cut-off) to ${re > 0 ? 'IC = VCC/(RC + RE)' : 'IC = VCC/RC'} = ${mA(icSat)} at VCE = 0 (saturation).`;
  const stiffLine =
    bias === 'divider'
      ? beta * re >= 10 * r2
        ? `βRE = ${n(beta * re)} kΩ is at least 10 × R2 = ${n(10 * r2)} kΩ, so the quick method (VB ≈ VCC × R2/(R1 + R2), ignoring the base current) would give nearly the same answer.`
        : `βRE = ${n(beta * re)} kΩ is less than 10 × R2 = ${n(10 * r2)} kΩ, so the quick method that ignores the base current would be noticeably off. The exact Thevenin method is used here.`
      : undefined;

  if (drive <= vbe) {
    lines.push({ id: 'ib', text: `${dName} = ${n(drive)} V is not more than VBE = ${n(vbe)} V, so the base-emitter junction is not forward biased: IB = 0` });
    lines.push({ id: 'ic', text: 'IC = βIB = 0, so there is no drop across RC and VCE = VCC' });
    return {
      ...base,
      region: 'cutoff',
      ib: 0,
      ic: 0,
      ie: 0,
      vce: vcc,
      vb: drive,
      vc: vcc,
      ve: 0,
      answer: `Cut-off: IC = 0, VCE = ${n(vcc)} V`,
      lines,
      regionLine: 'Cut-off: the transistor is off and acts like an open switch.',
      loadLine,
      stiffLine,
    };
  }

  const ib = (drive - vbe) / (rBase + (beta + 1) * re);
  lines.push({
    id: 'ib',
    text:
      re > 0
        ? `Base loop: IB = (${dName} − VBE)/(${rName} + (β + 1)RE) = (${n(drive)} − ${n(vbe)})/(${n(rBase)} + ${n(beta + 1)} × ${n(re)}) = ${showCurrent(ib)}`
        : `Base loop: IB = (${dName} − VBE)/${rName} = (${n(drive)} − ${n(vbe)})/${n(rBase)} = ${showCurrent(ib)}`,
  });
  const icActive = beta * ib;
  const ieActive = (beta + 1) * ib;
  const vceActive = vcc - icActive * rc - ieActive * re;
  if (vceActive <= 0) {
    lines.push({ id: 'ic', text: `If the transistor were active, IC = βIB = ${n(beta)} × ${showCurrent(ib)} = ${mA(icActive)}` });
    lines.push({ id: 'sat', text: `But the circuit cannot supply more than ${satText}` });
    lines.push({ id: 'vce', text: 'So the transistor is saturated: IC ≈ IC(sat), VCE ≈ 0 V, and IC = βIB no longer holds' });
    return {
      ...base,
      region: 'saturation',
      ib,
      ic: icSat,
      ie: icSat,
      vce: 0,
      vb: icSat * re + vbe,
      vc: icSat * re,
      ve: icSat * re,
      answer: `Saturated: IC ≈ ${mA(icSat)}, VCE ≈ 0 V`,
      lines,
      regionLine: `Saturation: βIB = ${mA(icActive)} is more than IC(sat) = ${mA(icSat)}, so the transistor is fully on and acts like a closed switch.`,
      loadLine,
      stiffLine,
    };
  }
  const ve = ieActive * re;
  const vc = vcc - icActive * rc;
  const vb = ve + vbe;
  lines.push({ id: 'ic', text: `IC = βIB = ${n(beta)} × ${showCurrent(ib)} = ${mA(icActive)}` });
  if (re > 0) {
    lines.push({ id: 'ie', text: `IE = (β + 1)IB = ${n(beta + 1)} × ${showCurrent(ib)} = ${mA(ieActive)}` });
    lines.push({ id: 've', text: `VE = IE × RE = ${n(ieActive)} × ${n(re)} = ${n(ve)} V, and VB = VE + VBE = ${n(vb)} V` });
  }
  lines.push({ id: 'vc', text: `VC = VCC − IC × RC = ${n(vcc)} − ${n(icActive)} × ${n(rc)} = ${n(vc)} V` });
  lines.push({ id: 'vce', text: re > 0 ? `VCE = VC − VE = ${n(vc)} − ${n(ve)} = ${n(vceActive)} V` : `VCE = VC = ${n(vceActive)} V, because the emitter is grounded` });
  const share = (icActive / icSat) * 100;
  return {
    ...base,
    region: 'active',
    ib,
    ic: icActive,
    ie: ieActive,
    vce: vceActive,
    vb,
    vc,
    ve,
    answer: `Q-point: IC = ${mA(icActive)}, VCE = ${n(vceActive)} V`,
    lines,
    regionLine: `Active region: VCE is above 0 and IC = ${mA(icActive)} is ${n(share)}% of ${satText}. ${
      share < 25 ? 'The Q-point is near cut-off, so the output would clip first on the low-current side.' : share > 75 ? 'The Q-point is near saturation, so the output would clip first on the high-current side.' : 'The Q-point is near the middle of the load line, which leaves room for the signal to swing both ways.'
    }`,
    loadLine,
    stiffLine,
  };
}
