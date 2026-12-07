/**
 * Single-phase AC circuits: series and parallel RLC at one frequency.
 * Deterministic, no AI. Voltages and currents are RMS values.
 */

export type AcKind = 'series' | 'parallel';

export interface AcInput {
  kind: AcKind;
  /** Supply voltage, V (RMS). */
  v: number;
  /** Frequency, Hz. */
  f: number;
  /** Ohms, henries and farads; null when the element is not in the circuit. */
  r: number | null;
  l: number | null;
  c: number | null;
}

const PREFIX: Record<string, number> = { p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, μ: 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9 };

/**
 * A value with an optional prefix and unit: "50 mH", "100uF", "4.7k", "230 V", "1e-3".
 * `unit` is the letters of the unit that may follow (case-insensitive), e.g. "H", "F", "ohm|Ω", "V", "Hz".
 * Returns null when the text is not such a value. An empty string is also null.
 */
export function parseEng(text: string, unit: string): number | null {
  const t = text.trim().replace(/[−–]/g, '-').replace(/\s+/g, '');
  const m = new RegExp(`^(-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e-?\\d+)?)([pnuµμmkKMG]?)(?:${unit})?$`, 'i').exec(t);
  if (!m) return null;
  // "m" and "M" differ, so the prefix is matched case-sensitively even though the unit is not.
  const raw = t.slice(m[1]!.length, m[1]!.length + (m[2] ? 1 : 0));
  const scale = PREFIX[raw];
  if (scale === undefined) return null;
  const v = Number(m[1]) * scale;
  return Number.isFinite(v) ? v : null;
}

/** 3 significant figures with an SI prefix: 0.0452 A → "45.2 mA". */
export function eng(v: number, unit: string): string {
  if (!Number.isFinite(v)) return `∞ ${unit}`;
  const a = Math.abs(v);
  if (a < 1e-15) return `0 ${unit}`;
  const steps: [number, string][] = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  const [scale, prefix] = steps.find(([s]) => a >= s * 0.9995) ?? steps[steps.length - 1]!;
  const n = Number((v / scale).toPrecision(3));
  return `${String(n).replace('-', '−')} ${prefix}${unit}`;
}

const sig = (v: number, digits = 4) => String(Number(v.toPrecision(digits))).replace('-', '−');

export function checkAc(i: AcInput): string | null {
  if (!Number.isFinite(i.v) || i.v <= 0) return 'The supply voltage must be more than 0.';
  if (!Number.isFinite(i.f) || i.f <= 0) return 'The frequency must be more than 0 Hz.';
  if (i.r === null && i.l === null && i.c === null) return 'Add at least one of R, L and C.';
  for (const [name, v] of [['R', i.r], ['L', i.l], ['C', i.c]] as const) if (v !== null && (!Number.isFinite(v) || v <= 0)) return `${name} must be more than 0. Leave the box empty if the circuit has no ${name}.`;
  const xl = i.l === null ? 0 : 2 * Math.PI * i.f * i.l;
  const xc = i.c === null ? 0 : 1 / (2 * Math.PI * i.f * i.c);
  if (i.r === null && i.l !== null && i.c !== null && Math.abs(xl - xc) < 1e-9 * Math.max(xl, xc)) {
    return i.kind === 'series'
      ? 'With no resistance, X_L = X_C makes the impedance zero, so the ideal circuit would draw unlimited current. Add a resistance or change the frequency.'
      : 'With no resistor, X_L = X_C makes the two branch currents cancel exactly, so the ideal circuit draws no current. Add a resistor or change the frequency.';
  }
  return null;
}

export interface Phasor {
  label: string;
  /** Magnitude in the phasor's own unit and angle in degrees, measured anticlockwise from the reference. */
  magnitude: number;
  angle: number;
  unit: 'V' | 'A';
}

export interface AcResult {
  xl: number | null;
  xc: number | null;
  /** Magnitude of the total impedance, Ω. */
  z: number;
  /** Angle of the impedance: positive when the current lags the voltage. */
  phaseDeg: number;
  nature: 'inductive' | 'capacitive' | 'resistive';
  /** Supply current, A. */
  i: number;
  pf: number;
  pfText: string;
  /** Watts, VAR (positive = inductive) and VA. */
  p: number;
  q: number;
  s: number;
  /** Element voltages (series) or branch currents (parallel). */
  parts: { label: string; value: number; unit: 'V' | 'A'; text: string }[];
  /** The reference phasor first, then the parts, then the resultant. */
  phasors: Phasor[];
  resonance: { f0: number; qFactor: number | null; bandwidth: number | null; note: string } | null;
  steps: string[];
}

/** Input must pass checkAc. */
export function analyseAc(input: AcInput): AcResult {
  const { kind, v, f, r, l, c } = input;
  const w = 2 * Math.PI * f;
  const xl = l === null ? null : w * l;
  const xc = c === null ? null : 1 / (w * c);
  const steps: string[] = [];
  if (xl !== null) steps.push(`X_L = 2πfL = 2π × ${sig(f)} × ${sig(l!)} = ${eng(xl, 'Ω')}.`);
  if (xc !== null) steps.push(`X_C = 1 ÷ (2πfC) = 1 ÷ (2π × ${sig(f)} × ${sig(c!)}) = ${eng(xc, 'Ω')}.`);
  const parts: AcResult['parts'] = [];
  const phasors: Phasor[] = [];
  let z: number;
  let i: number;
  let phase: number;
  let p: number;
  let q: number;

  if (kind === 'series') {
    const rr = r ?? 0;
    const x = (xl ?? 0) - (xc ?? 0);
    z = Math.hypot(rr, x);
    phase = (Math.atan2(x, rr) * 180) / Math.PI;
    i = v / z;
    steps.push(`Net reactance X = X_L − X_C = ${eng(x, 'Ω')}.`);
    steps.push(`Z = √(R² + X²) = √(${sig(rr)}² + ${sig(x)}²) = ${eng(z, 'Ω')}.`);
    steps.push(`I = V ÷ Z = ${sig(v)} ÷ ${sig(z)} = ${eng(i, 'A')}.`);
    steps.push(`Phase angle φ = tan⁻¹(X ÷ R) = ${sig(phase, 3)}°.`);
    phasors.push({ label: 'I', magnitude: i, angle: 0, unit: 'A' });
    if (r !== null) {
      parts.push({ label: 'V_R', value: i * r, unit: 'V', text: `V_R = I × R = ${eng(i * r, 'V')}, in phase with the current` });
      phasors.push({ label: 'V_R', magnitude: i * r, angle: 0, unit: 'V' });
    }
    if (xl !== null) {
      parts.push({ label: 'V_L', value: i * xl, unit: 'V', text: `V_L = I × X_L = ${eng(i * xl, 'V')}, leading the current by 90°` });
      phasors.push({ label: 'V_L', magnitude: i * xl, angle: 90, unit: 'V' });
    }
    if (xc !== null) {
      parts.push({ label: 'V_C', value: i * xc, unit: 'V', text: `V_C = I × X_C = ${eng(i * xc, 'V')}, lagging the current by 90°` });
      phasors.push({ label: 'V_C', magnitude: i * xc, angle: -90, unit: 'V' });
    }
    phasors.push({ label: 'V', magnitude: v, angle: phase, unit: 'V' });
    p = i * i * rr;
    q = i * i * x;
  } else {
    const ir = r === null ? 0 : v / r;
    const il = xl === null ? 0 : v / xl;
    const ic = xc === null ? 0 : v / xc;
    i = Math.hypot(ir, il - ic);
    z = v / i;
    // Impedance angle: positive when the supply current lags (inductive branch dominates).
    phase = (Math.atan2(il - ic, ir) * 180) / Math.PI;
    phasors.push({ label: 'V', magnitude: v, angle: 0, unit: 'V' });
    if (r !== null) {
      parts.push({ label: 'I_R', value: ir, unit: 'A', text: `I_R = V ÷ R = ${eng(ir, 'A')}, in phase with the voltage` });
      phasors.push({ label: 'I_R', magnitude: ir, angle: 0, unit: 'A' });
    }
    if (xl !== null) {
      parts.push({ label: 'I_L', value: il, unit: 'A', text: `I_L = V ÷ X_L = ${eng(il, 'A')}, lagging the voltage by 90°` });
      phasors.push({ label: 'I_L', magnitude: il, angle: -90, unit: 'A' });
    }
    if (xc !== null) {
      parts.push({ label: 'I_C', value: ic, unit: 'A', text: `I_C = V ÷ X_C = ${eng(ic, 'A')}, leading the voltage by 90°` });
      phasors.push({ label: 'I_C', magnitude: ic, angle: 90, unit: 'A' });
    }
    phasors.push({ label: 'I', magnitude: i, angle: -phase, unit: 'A' });
    steps.push(`Branch currents: ${parts.map((x) => `${x.label} = ${eng(x.value, 'A')}`).join(', ')}.`);
    steps.push(`I = √(I_R² + (I_L − I_C)²) = √(${sig(ir)}² + ${sig(il - ic)}²) = ${eng(i, 'A')}.`);
    steps.push(`Z = V ÷ I = ${sig(v)} ÷ ${sig(i)} = ${eng(z, 'Ω')}.`);
    steps.push(`Phase angle φ = tan⁻¹((I_L − I_C) ÷ I_R) = ${sig(phase, 3)}°.`);
    p = v * ir;
    q = v * (il - ic);
  }
  const s = v * i;
  const pf = s === 0 ? 1 : Math.abs(p / s);
  const nature: AcResult['nature'] = Math.abs(phase) < 0.05 ? 'resistive' : phase > 0 ? 'inductive' : 'capacitive';
  const pfText = nature === 'resistive' ? 'unity' : `${sig(pf, 3)} ${nature === 'inductive' ? 'lagging' : 'leading'}`;
  steps.push(`Power factor = cos φ = ${sig(pf, 3)}${nature === 'resistive' ? ' (unity)' : nature === 'inductive' ? ' lagging (the current lags the voltage)' : ' leading (the current leads the voltage)'}.`);
  steps.push(`P = V I cos φ = ${eng(p, 'W')}; Q = V I sin φ = ${eng(Math.abs(q), 'VAR')}${Math.abs(q) < 1e-12 ? '' : q > 0 ? ' (inductive)' : ' (capacitive)'}; S = V I = ${eng(s, 'VA')}.`);

  let resonance: AcResult['resonance'] = null;
  if (l !== null && c !== null) {
    const f0 = 1 / (2 * Math.PI * Math.sqrt(l * c));
    const qFactor = r === null ? null : kind === 'series' ? Math.sqrt(l / c) / r : r * Math.sqrt(c / l);
    const bandwidth = qFactor === null ? null : f0 / qFactor;
    const side = Math.abs(f - f0) < 1e-6 * f0 ? 'The circuit is at resonance' : f < f0 ? (kind === 'series' ? 'Below resonance X_C is larger, so the circuit is capacitive' : 'Below resonance the inductor takes more current, so the circuit is inductive') : kind === 'series' ? 'Above resonance X_L is larger, so the circuit is inductive' : 'Above resonance the capacitor takes more current, so the circuit is capacitive';
    resonance = { f0, qFactor, bandwidth, note: `${side}. At resonance the impedance is ${kind === 'series' ? 'lowest (equal to R) and the current is largest' : 'highest (equal to R) and the supply current is smallest'}.` };
    steps.push(`Resonant frequency f₀ = 1 ÷ (2π√(LC)) = ${eng(f0, 'Hz')}.`);
    if (qFactor !== null) steps.push(`Q factor = ${kind === 'series' ? '(1 ÷ R)√(L ÷ C)' : 'R√(C ÷ L)'} = ${sig(qFactor, 3)}; bandwidth = f₀ ÷ Q = ${eng(bandwidth!, 'Hz')}.`);
  }
  return { xl, xc, z, phaseDeg: phase, nature, i, pf, pfText, p, q, s, parts, phasors, resonance, steps };
}
