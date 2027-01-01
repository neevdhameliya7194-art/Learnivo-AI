/**
 * AC bridges. Four arms between the corners A, B, C and D: Z1 = A–B, Z2 = B–C, Z3 = A–D and
 * Z4 = D–C, a sinusoidal source across A–C and a detector across B–D. The detector reads zero
 * when Z1·Z4 = Z2·Z3; the real and imaginary parts give two balance equations.
 *   Maxwell (inductance–capacitance): Z1 = Rx + jωLx, Z2 = R2, Z3 = R3, Z4 = R4 ∥ C4.
 *   Hay: as Maxwell, but Z4 = R4 in series with C4.
 *   Schering: Z1 = r1 + 1/(jωC1), Z2 = R3, Z3 = 1/(jωC2), Z4 = R4 ∥ C4.
 *   Wien: Z1 = R1 + 1/(jωC1), Z2 = R2 ∥ C2, Z3 = R3, Z4 = R4 (finds the frequency).
 * The detector is taken as ideal (draws no current). Deterministic, no AI.
 */

export type AcBridgeType = 'maxwell' | 'hay' | 'schering' | 'wien';

export const AC_BRIDGE_FIELDS: Record<AcBridgeType, { key: string; label: string; unit: 'Ω' | 'nF' | 'Hz' }[]> = {
  maxwell: [
    { key: 'R2', label: 'R2, arm B–C', unit: 'Ω' },
    { key: 'R3', label: 'R3, arm A–D', unit: 'Ω' },
    { key: 'R4', label: 'R4, arm D–C (parallel with C4)', unit: 'Ω' },
    { key: 'C4', label: 'C4, arm D–C', unit: 'nF' },
    { key: 'f', label: 'Supply frequency f', unit: 'Hz' },
  ],
  hay: [
    { key: 'R2', label: 'R2, arm B–C', unit: 'Ω' },
    { key: 'R3', label: 'R3, arm A–D', unit: 'Ω' },
    { key: 'R4', label: 'R4, arm D–C (in series with C4)', unit: 'Ω' },
    { key: 'C4', label: 'C4, arm D–C', unit: 'nF' },
    { key: 'f', label: 'Supply frequency f', unit: 'Hz' },
  ],
  schering: [
    { key: 'R3', label: 'R3, arm B–C', unit: 'Ω' },
    { key: 'C2', label: 'Standard capacitor C2, arm A–D', unit: 'nF' },
    { key: 'R4', label: 'R4, arm D–C (parallel with C4)', unit: 'Ω' },
    { key: 'C4', label: 'C4, arm D–C', unit: 'nF' },
    { key: 'f', label: 'Supply frequency f', unit: 'Hz' },
  ],
  wien: [
    { key: 'R1', label: 'R1, arm A–B (in series with C1)', unit: 'Ω' },
    { key: 'C1', label: 'C1, arm A–B', unit: 'nF' },
    { key: 'R2', label: 'R2, arm B–C (parallel with C2)', unit: 'Ω' },
    { key: 'C2', label: 'C2, arm B–C', unit: 'nF' },
    { key: 'R4', label: 'R4, arm D–C', unit: 'Ω' },
  ],
};

export const AC_BRIDGE_NAMES: Record<AcBridgeType, string> = {
  maxwell: 'Maxwell inductance–capacitance bridge',
  hay: 'Hay’s bridge',
  schering: 'Schering bridge',
  wien: 'Wien bridge',
};

const LIMITS = { 'Ω': 1e7, nF: 1e6, Hz: 1e6 } as const;

export interface AcBridgeInput {
  type: AcBridgeType;
  /** Values in Ω, nF or Hz, keyed as in AC_BRIDGE_FIELDS. */
  v: Record<string, number>;
}

type Cx = { re: number; im: number };
const cx = (re: number, im = 0): Cx => ({ re, im });
const add = (a: Cx, b: Cx): Cx => cx(a.re + b.re, a.im + b.im);
const sub = (a: Cx, b: Cx): Cx => cx(a.re - b.re, a.im - b.im);
const mul = (a: Cx, b: Cx): Cx => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a: Cx, b: Cx): Cx => {
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const abs = (a: Cx) => Math.hypot(a.re, a.im);
const par = (a: Cx, b: Cx) => div(mul(a, b), add(a, b));
const cap = (w: number, c: number) => cx(0, -1 / (w * c));

export interface AcBridgeResult {
  input: AcBridgeInput;
  /** Frequency used (Hz): given, or found for the Wien bridge. */
  f: number;
  omega: number;
  /** Unknowns in SI units: L (H), R (Ω), C (F), r (Ω), or f (Hz) and R3 (Ω) for Wien. */
  unknown: Record<string, number>;
  /** Q for a coil, D for a capacitor. */
  factor: { name: 'Q' | 'D'; value: number } | null;
  arms: [Cx, Cx, Cx, Cx];
  /** |Z1·Z4 − Z2·Z3| ÷ |Z1·Z4| at the computed balance (0 up to rounding). */
  residual: number;
  /** Detector voltage per volt of supply as the adjustable arm (R4, or R3 for Wien) is scaled by m. */
  curve: { m: number; v: number }[];
  armLabels: [string, string, string, string];
  lines: string[];
  warnings: string[];
  answer: string;
}

export function showAcBridge(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  const s = String(Number(v.toPrecision(4)));
  return s.replace(/^-/, '−');
}

/** A value with an SI prefix, 4 significant figures: 0.0025 F → "2.5 mF". */
export function acBridgeUnit(v: number, unit: string): string {
  if (v === 0) return `0 ${unit}`;
  const prefixes: [number, string][] = [
    [1e6, 'M'],
    [1e3, 'k'],
    [1, ''],
    [1e-3, 'm'],
    [1e-6, 'µ'],
    [1e-9, 'n'],
    [1e-12, 'p'],
  ];
  const a = Math.abs(Number(v.toPrecision(4)));
  const [scale, p] = prefixes.find(([s]) => a >= s) ?? prefixes[prefixes.length - 1]!;
  return `${showAcBridge(v / scale)} ${p}${unit}`;
}

export function parseAcBridge(type: AcBridgeType, texts: Record<string, string>): { values?: AcBridgeInput; error?: string } {
  const v: Record<string, number> = {};
  for (const fld of AC_BRIDGE_FIELDS[type]) {
    const t = (texts[fld.key] ?? '').trim().replace(/,/g, '');
    const x = Number(t.replace(/[−–]/g, '-'));
    if (!t || !Number.isFinite(x)) return { error: `${fld.key} must be a number in ${fld.unit}.` };
    if (x <= 0) return { error: `${fld.key} must be greater than 0.` };
    const max = LIMITS[fld.unit];
    if (x > max) return { error: `${fld.key} must be at most ${max.toLocaleString('en-US')} ${fld.unit}.` };
    v[fld.key] = x;
  }
  return { values: { type, v } };
}

function arms(type: AcBridgeType, v: Record<string, number>, w: number, unknown: Record<string, number>): [Cx, Cx, Cx, Cx] {
  const nF = 1e-9;
  switch (type) {
    case 'maxwell':
      return [cx(unknown.R!, w * unknown.L!), cx(v.R2!), cx(v.R3!), par(cx(v.R4!), cap(w, v.C4! * nF))];
    case 'hay':
      return [cx(unknown.R!, w * unknown.L!), cx(v.R2!), cx(v.R3!), add(cx(v.R4!), cap(w, v.C4! * nF))];
    case 'schering':
      return [add(cx(unknown.r!), cap(w, unknown.C!)), cx(v.R3!), cap(w, v.C2! * nF), par(cx(v.R4!), cap(w, v.C4! * nF))];
    case 'wien':
      return [add(cx(v.R1!), cap(w, v.C1! * nF)), par(cx(v.R2!), cap(w, v.C2! * nF)), cx(unknown.R3!), cx(v.R4!)];
  }
}

/** Detector voltage per volt of supply, ideal detector: V_B − V_D measured from C. */
function detector(z: [Cx, Cx, Cx, Cx]): number {
  const [z1, z2, z3, z4] = z;
  return abs(sub(div(z2, add(z1, z2)), div(z4, add(z3, z4))));
}

export function solveAcBridge(input: AcBridgeInput): AcBridgeResult {
  const { type, v } = input;
  const nF = 1e-9;
  const U = acBridgeUnit;
  const lines: string[] = [];
  const warnings: string[] = [];
  let f: number;
  const unknown: Record<string, number> = {};
  let factor: AcBridgeResult['factor'] = null;
  let answer: string;
  let armLabels: AcBridgeResult['armLabels'];

  if (type === 'wien') {
    const { R1, C1, R2, C2, R4 } = v as Record<'R1' | 'C1' | 'R2' | 'C2' | 'R4', number>;
    f = 1 / (2 * Math.PI * Math.sqrt(R1 * R2 * C1 * nF * C2 * nF));
    unknown.f = f;
    unknown.R3 = R4 * (R1 / R2 + C2 / C1);
    armLabels = ['R1 + C1 (series)', 'R2 ∥ C2', 'R3 (find)', 'R4'];
    lines.push('Balance Z1·Z4 = Z2·Z3 with Z1 = R1 + 1/(jωC1), Z2 = R2 ∥ C2, Z3 = R3, Z4 = R4.');
    lines.push(`Imaginary parts: ω²·R1·R2·C1·C2 = 1, so f = 1/(2π√(R1·R2·C1·C2)) = 1/(2π√(${showAcBridge(R1)} × ${showAcBridge(R2)} × ${U(C1 * nF, 'F')} × ${U(C2 * nF, 'F')})) = ${U(f, 'Hz')}.`);
    lines.push(`Real parts: R3/R4 = R1/R2 + C2/C1 = ${showAcBridge(R1 / R2)} + ${showAcBridge(C2 / C1)} = ${showAcBridge(R1 / R2 + C2 / C1)}, so R3 = ${U(unknown.R3, 'Ω')}.`);
    if (R1 === R2 && C1 === C2) lines.push('With R1 = R2 = R and C1 = C2 = C this is the familiar f = 1/(2πRC) and R3 = 2R4.');
    answer = `The bridge balances at f = ${U(f, 'Hz')} with R3 = ${U(unknown.R3, 'Ω')}.`;
  } else {
    f = v.f!;
    const w = 2 * Math.PI * f;
    lines.push(`ω = 2πf = 2π × ${showAcBridge(f)} = ${showAcBridge(w)} rad/s.`);
    if (type === 'maxwell') {
      const { R2, R3, R4 } = v as Record<'R2' | 'R3' | 'R4', number>;
      const C4 = v.C4! * nF;
      unknown.L = R2 * R3 * C4;
      unknown.R = (R2 * R3) / R4;
      const q = w * C4 * R4;
      factor = { name: 'Q', value: q };
      armLabels = ['Lx + Rx (coil)', 'R2', 'R3', 'R4 ∥ C4'];
      lines.push('Balance (Rx + jωLx)·(R4 ∥ C4) = R2·R3, that is Rx + jωLx = R2·R3·(1/R4 + jωC4).');
      lines.push(`Imaginary parts: Lx = R2·R3·C4 = ${showAcBridge(R2)} × ${showAcBridge(R3)} × ${U(C4, 'F')} = ${U(unknown.L, 'H')}.`);
      lines.push(`Real parts: Rx = R2·R3/R4 = ${showAcBridge(R2)} × ${showAcBridge(R3)} / ${showAcBridge(R4)} = ${U(unknown.R, 'Ω')}.`);
      lines.push(`Q = ωLx/Rx = ωC4R4 = ${showAcBridge(q)}. The two balance conditions do not share a variable, so R4 and C4 can be adjusted one after the other.`);
      if (q > 10) warnings.push(`Q = ${showAcBridge(q)} is above 10: a Maxwell bridge would need a very large R4 for such a coil; Hay’s bridge suits high-Q coils.`);
      if (q < 1) warnings.push(`Q = ${showAcBridge(q)} is below 1: low-Q coils make the balance slow to converge (sliding balance).`);
      answer = `At balance the coil has Lx = ${U(unknown.L, 'H')} and Rx = ${U(unknown.R, 'Ω')}, so Q = ${showAcBridge(q)} at ${U(f, 'Hz')}.`;
    } else if (type === 'hay') {
      const { R2, R3, R4 } = v as Record<'R2' | 'R3' | 'R4', number>;
      const C4 = v.C4! * nF;
      const k = w * w * C4 * C4 * R4 * R4;
      unknown.L = (R2 * R3 * C4) / (1 + k);
      unknown.R = (k * R2 * R3) / (R4 * (1 + k));
      const q = 1 / (w * C4 * R4);
      factor = { name: 'Q', value: q };
      armLabels = ['Lx + Rx (coil)', 'R2', 'R3', 'R4 + C4 (series)'];
      lines.push('Balance (Rx + jωLx)·(R4 + 1/(jωC4)) = R2·R3; the real and imaginary parts give two equations in Lx and Rx.');
      lines.push(`ω²C4²R4² = ${showAcBridge(k)}.`);
      lines.push(`Lx = R2·R3·C4/(1 + ω²C4²R4²) = ${showAcBridge(R2 * R3)} × ${U(C4, 'F')} / ${showAcBridge(1 + k)} = ${U(unknown.L, 'H')}.`);
      lines.push(`Rx = ω²C4²R4·R2·R3/(1 + ω²C4²R4²) = ${U(unknown.R, 'Ω')}.`);
      lines.push(`Q = ωLx/Rx = 1/(ωC4R4) = ${showAcBridge(q)}. For Q above 10, 1/Q² is under 1%, so Lx ≈ R2·R3·C4 = ${U(R2 * R3 * C4, 'H')}.`);
      if (q < 10) warnings.push(`Q = ${showAcBridge(q)} is below 10: the 1/Q² term matters and Lx depends on the frequency; Maxwell’s bridge suits medium-Q coils.`);
      answer = `At balance the coil has Lx = ${U(unknown.L, 'H')} and Rx = ${U(unknown.R, 'Ω')}, so Q = ${showAcBridge(q)} at ${U(f, 'Hz')}.`;
    } else {
      const { R3, R4 } = v as Record<'R3' | 'R4', number>;
      const C2 = v.C2! * nF;
      const C4 = v.C4! * nF;
      unknown.C = (C2 * R4) / R3;
      unknown.r = (R3 * C4) / C2;
      const d = w * C4 * R4;
      factor = { name: 'D', value: d };
      armLabels = ['C1 + r1 (sample)', 'R3', 'C2 (standard)', 'R4 ∥ C4'];
      lines.push('Balance (r1 + 1/(jωC1))·(R4 ∥ C4) = R3/(jωC2), that is r1 + 1/(jωC1) = R3·C4/C2 + R3/(jωC2·R4).');
      lines.push(`C1 = C2·R4/R3 = ${U(C2, 'F')} × ${showAcBridge(R4)} / ${showAcBridge(R3)} = ${U(unknown.C, 'F')}.`);
      lines.push(`r1 = R3·C4/C2 = ${showAcBridge(R3)} × ${U(C4, 'F')} / ${U(C2, 'F')} = ${U(unknown.r, 'Ω')}.`);
      lines.push(`Dissipation factor D = tan δ = ωC1r1 = ωC4R4 = ${showAcBridge(d)} (loss angle δ = ${showAcBridge((Math.atan(d) * 180) / Math.PI)}°).`);
      answer = `At balance the sample is C1 = ${U(unknown.C, 'F')} with series loss resistance r1 = ${U(unknown.r, 'Ω')}; D = ${showAcBridge(d)} at ${U(f, 'Hz')}.`;
    }
  }

  const w = 2 * Math.PI * f;
  const z = arms(type, v, w, unknown);
  const lhs = mul(z[0], z[3]);
  const rhs = mul(z[1], z[2]);
  const residual = abs(sub(lhs, rhs)) / abs(lhs);
  const polar = (z0: Cx) => {
    const m = abs(z0);
    const e = Math.floor(Math.log10(m));
    const mag = e >= 6 || e <= -4 ? `${showAcBridge(m / 10 ** e)} × 10${String(e).replace('-', '⁻').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]!)}` : showAcBridge(m);
    const deg = Math.round(((Math.atan2(z0.im, z0.re) * 180) / Math.PI) * 100) / 100 || 0;
    return `${mag} ∠ ${showAcBridge(deg)}°`;
  };
  lines.push(`Check: Z1·Z4 = ${polar(lhs)} and Z2·Z3 = ${polar(rhs)}, so the detector reads zero.`);

  // Detector voltage as the adjustable arm is scaled, every other value at balance.
  const curve: { m: number; v: number }[] = [];
  for (let i = 0; i <= 80; i++) {
    const m = Math.pow(4, (i - 40) / 40);
    const vv = { ...v };
    const un = { ...unknown };
    if (type === 'wien') un.R3 = unknown.R3! * m;
    else vv.R4 = v.R4! * m;
    curve.push({ m, v: detector(arms(type, vv, w, un)) });
  }

  return { input, f, omega: w, unknown, factor, arms: z, residual, curve, armLabels, lines, warnings, answer };
}
