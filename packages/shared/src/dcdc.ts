/**
 * Ideal DC–DC switching converters in steady state: buck, boost and buck–boost. Volt-second balance
 * on the inductor gives the output; the inductor current decides between continuous (CCM) and
 * discontinuous conduction (DCM). Switch, diode, inductor and capacitor are lossless, and the output
 * ripple is taken as small when the inductor current is worked out. Deterministic, no AI.
 */

export const DCDC_KINDS = ['buck', 'boost', 'buckboost'] as const;
export type DcdcKind = (typeof DCDC_KINDS)[number];
export const DCDC_NAMES: Record<DcdcKind, string> = { buck: 'buck', boost: 'boost', buckboost: 'buck–boost' };
export const DCDC_LIMITS = { maxV: 2000, minD: 1, maxD: 95, maxL: 1e6, maxC: 1e6, maxF: 10000, maxR: 1e6 } as const;

export interface DcdcInput {
  kind: DcdcKind;
  /** Input voltage, V. */
  vin: number;
  /** Duty cycle, percent. */
  duty: number;
  /** Inductance, µH. */
  l: number;
  /** Capacitance, µF. */
  c: number;
  /** Switching frequency, kHz. */
  f: number;
  /** Load resistance, Ω. */
  r: number;
}

export interface DcdcFields {
  vin: string;
  duty: string;
  l: string;
  c: string;
  f: string;
  r: string;
}

export interface DcdcResult {
  input: DcdcInput;
  mode: 'CCM' | 'DCM';
  /** Output voltage with its sign: a buck–boost output is negative. */
  vout: number;
  iout: number;
  iin: number;
  power: number;
  /** Average, smallest and largest inductor current, A. */
  iL: number;
  iMin: number;
  iMax: number;
  /** Fraction of the period in which the diode conducts. */
  d2: number;
  /** Inductor voltage with the switch on and with the diode on, V. */
  vOn: number;
  vOff: number;
  /** Peak-to-peak output ripple, V. */
  ripple: number;
  /** The smallest inductance that keeps the current continuous, µH. */
  lCrit: number;
  lines: string[];
  answer: string;
}

export const showDcdc = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return (Math.abs(v) < 1e-12 ? '0' : String(v)).replace('-', '−');
};

export function parseDcdc(kind: DcdcKind, t: DcdcFields): { values?: DcdcInput; error?: string } {
  const num = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const L = DCDC_LIMITS;
  const rows: [keyof DcdcFields, string, number, string][] = [
    ['vin', 'input voltage', L.maxV, 'V'],
    ['l', 'inductance', L.maxL, 'µH'],
    ['c', 'capacitance', L.maxC, 'µF'],
    ['f', 'switching frequency', L.maxF, 'kHz'],
    ['r', 'load resistance', L.maxR, 'Ω'],
  ];
  const duty = num(t.duty);
  if (!(duty >= L.minD && duty <= L.maxD)) return { error: `The duty cycle must be from ${L.minD}% to ${L.maxD}%.` };
  const v = { kind, duty } as DcdcInput;
  for (const [key, name, max, unit] of rows) {
    const x = num(t[key]);
    if (!(x >= 0.001 && x <= max)) return { error: `The ${name} must be a number from 0.001 to ${max} ${unit}.` };
    v[key] = x;
  }
  return { values: v };
}

export function solveDcdc(input: DcdcInput): DcdcResult {
  const { kind, vin, r } = input;
  const D = input.duty / 100;
  const L = input.l * 1e-6;
  const C = input.c * 1e-6;
  const T = 1 / (input.f * 1e3);
  // The current is continuous when K = 2L/(RT) is at least the critical value.
  const K = (2 * L) / (r * T);
  const kCrit = kind === 'buck' ? 1 - D : kind === 'boost' ? D * (1 - D) ** 2 : (1 - D) ** 2;
  const ccm = K >= kCrit * (1 - 1e-12);
  const gain = ccm
    ? kind === 'buck'
      ? D
      : kind === 'boost'
        ? 1 / (1 - D)
        : D / (1 - D)
    : kind === 'buck'
      ? 2 / (1 + Math.sqrt(1 + (4 * K) / D ** 2))
      : kind === 'boost'
        ? (1 + Math.sqrt(1 + (4 * D ** 2) / K)) / 2
        : D / Math.sqrt(K);
  const size = gain * vin;
  const vOn = kind === 'buck' ? vin - size : vin;
  const vOff = kind === 'boost' ? vin - size : -size;
  // Volt-second balance: vOn·D + vOff·D2 = 0.
  const d2 = ccm ? 1 - D : (-vOn * D) / vOff;
  const swing = (vOn * D * T) / L;
  const iout = size / r;
  // The load current is the average of the current that reaches the output.
  const iL = kind === 'buck' ? iout : (iout * (D + d2)) / d2;
  const iMin = ccm ? Math.max(0, iL - swing / 2) : 0;
  const iMax = ccm ? iL + swing / 2 : swing;
  // Charge put into the capacitor while the current reaching the output is above the load current.
  let charge: number;
  if (kind === 'buck') charge = ccm ? (swing * T) / 8 : ((iMax - iout) ** 2 * (D + d2) * T) / (2 * iMax);
  else charge = iMin >= iout ? iout * D * T : ((iMax - iout) ** 2 * d2 * T) / (2 * (iMax - iMin));
  const ripple = charge / C;
  const lCrit = (kCrit * r * T * 1e6) / 2;
  const vout = kind === 'buckboost' ? -size : size;
  const power = size * iout;
  const f = showDcdc;
  const name = DCDC_NAMES[kind];
  const ccmFormula = kind === 'buck' ? 'D × Vin' : kind === 'boost' ? 'Vin/(1 − D)' : '−D × Vin/(1 − D)';
  const critFormula = kind === 'buck' ? '(1 − D)R/(2f)' : kind === 'boost' ? 'D(1 − D)²R/(2f)' : '(1 − D)²R/(2f)';
  return {
    input,
    mode: ccm ? 'CCM' : 'DCM',
    vout,
    iout: vout / r,
    iin: power / vin,
    power,
    iL,
    iMin,
    iMax,
    d2,
    vOn,
    vOff,
    ripple,
    lCrit,
    lines: [
      ccm
        ? `Continuous conduction: Vout = ${ccmFormula} = ${f(vout)} V.`
        : `Discontinuous conduction: the inductor current reaches 0 and stays there for ${f((1 - D - d2) * 100)}% of each period, so Vout is ${f(vout)} V, not the ${f((kind === 'buck' ? D : kind === 'boost' ? 1 / (1 - D) : -D / (1 - D)) * vin)} V that ${ccmFormula} would give.`,
      `Volt-seconds balance: ${f(vOn)} V for ${f(D * T * 1e6)} µs and ${f(vOff)} V for ${f(d2 * T * 1e6)} µs add up to 0.`,
      `Inductor current: average ${f(iL)} A, from ${f(iMin)} to ${f(iMax)} A, a ripple of ${f(iMax - iMin)} A.`,
      `Critical inductance = ${critFormula} = ${f(lCrit)} µH. Yours is ${f(input.l)} µH.`,
      `Output ripple = ${f(ripple * 1000)} mV peak to peak, ${f((ripple / size) * 100)}% of Vout.`,
      `Power = ${f(power)} W: ${f(vin)} V × ${f(power / vin)} A in, ${f(size)} V × ${f(iout)} A out. No losses are counted.`,
    ],
    answer: `This ${name} converter turns ${f(vin)} V into ${f(vout)} V in ${ccm ? 'continuous' : 'discontinuous'} conduction, with ${f(ripple * 1000)} mV of ripple.`,
  };
}
