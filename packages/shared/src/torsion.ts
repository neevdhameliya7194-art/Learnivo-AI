/**
 * Torsion of a circular shaft: T/J = τ/r = Gθ/L. Polar moment of area of a solid or hollow
 * shaft, the torque (given, or from power and speed), the largest shear stress and the angle
 * of twist, each with the numbers in. Diameters in mm, length in m, G in GPa, torque in N·m.
 * Deterministic, no AI.
 */

export type ShaftShape = 'solid' | 'hollow';
export type ShaftDrive = 'torque' | 'power';
export interface TorsionInput {
  shape: ShaftShape;
  /** Outer diameter, mm. */
  outer: number;
  /** Inner diameter, mm (0 for a solid shaft). */
  inner: number;
  /** Length, m. */
  length: number;
  /** Shear modulus, GPa. */
  modulus: number;
  drive: ShaftDrive;
  /** Torque, N·m (when drive is 'torque'). */
  torque: number;
  /** Power, kW, and speed, rev/min (when drive is 'power'). */
  power: number;
  speed: number;
}
export interface TorsionLine {
  id: 'j' | 't' | 'tau' | 'inner' | 'theta' | 'stiffness' | 'compare';
  text: string;
}
export interface TorsionResult {
  input: TorsionInput;
  /** Polar moment of area, mm⁴. */
  j: number;
  /** Torque, N·m. */
  torque: number;
  /** Largest shear stress, MPa. */
  tauMax: number;
  /** Twist over the length, radians and degrees. */
  theta: number;
  thetaDeg: number;
  lines: TorsionLine[];
  answerText: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Five significant figures; very large or small values as a power of ten. */
export function showEng(x: number): string {
  if (x === 0) return '0';
  // Round first, so that 99999.6 is shown as 1 × 10⁵ and not as 100000.
  const abs = Number(Math.abs(x).toPrecision(5));
  if (abs >= 1e5 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    let mant = Number((abs / 10 ** exp).toPrecision(5));
    let e = exp;
    if (mant >= 10) {
      mant /= 10;
      e += 1;
    }
    const power = `${e < 0 ? '⁻' : ''}${String(Math.abs(e))
      .split('')
      .map((d) => SUP[Number(d)])
      .join('')}`;
    return `${x < 0 ? '−' : ''}${mant} × 10${power}`;
  }
  return String(Number(x.toPrecision(5))).replace('-', '−');
}

export function parseTorsion(shape: ShaftShape, drive: ShaftDrive, t: { outer: string; inner: string; length: string; modulus: string; torque: string; power: string; speed: string }): { input?: TorsionInput; error?: string } {
  const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const need = (s: string, what: string, example: string, max: number): number | string => {
    const v = num(s);
    if (Number.isNaN(v) || v <= 0) return `Type ${what} as a positive number, like ${example}.`;
    if (v > max) return `Use ${what} of at most ${max.toLocaleString('en-US')}.`;
    return v;
  };
  const outer = need(t.outer, 'the outer diameter in mm', '50', 5000);
  if (typeof outer === 'string') return { error: outer };
  let inner = 0;
  if (shape === 'hollow') {
    const v = need(t.inner, 'the inner diameter in mm', '30', 5000);
    if (typeof v === 'string') return { error: v };
    if (v >= outer) return { error: `The inner diameter (${showEng(v)} mm) must be smaller than the outer diameter (${showEng(outer)} mm).` };
    inner = v;
  }
  const length = need(t.length, 'the length in m', '2', 1000);
  if (typeof length === 'string') return { error: length };
  const modulus = need(t.modulus, 'the shear modulus G in GPa', '80 for steel', 2000);
  if (typeof modulus === 'string') return { error: modulus };
  let torque = 0;
  let power = 0;
  let speed = 0;
  if (drive === 'torque') {
    const v = need(t.torque, 'the torque in N·m', '1000', 1e9);
    if (typeof v === 'string') return { error: v };
    torque = v;
  } else {
    const p = need(t.power, 'the power in kW', '75', 1e7);
    if (typeof p === 'string') return { error: p };
    const n = need(t.speed, 'the speed in rev/min', '300', 1e6);
    if (typeof n === 'string') return { error: n };
    power = p;
    speed = n;
  }
  return { input: { shape, outer, inner, length, modulus, drive, torque, power, speed } };
}

export function solveTorsion(input: TorsionInput): TorsionResult {
  const { shape, outer: D, inner: d, length: L, modulus: G, drive, power, speed } = input;
  const n = showEng;
  const lines: TorsionLine[] = [];
  const j = (Math.PI * (D ** 4 - d ** 4)) / 32;
  lines.push({ id: 'j', text: shape === 'solid' ? `Polar moment of area J = πD⁴/32 = π × ${n(D)}⁴/32 = ${n(j)} mm⁴` : `Polar moment of area J = π(D⁴ − d⁴)/32 = π × (${n(D)}⁴ − ${n(d)}⁴)/32 = ${n(j)} mm⁴` });
  let torque = input.torque;
  if (drive === 'power') {
    torque = (60 * power * 1000) / (2 * Math.PI * speed);
    lines.push({ id: 't', text: `Power P = 2πNT/60, so T = 60P/(2πN) = 60 × ${n(power * 1000)}/(2π × ${n(speed)}) = ${n(torque)} N·m` });
  }
  const tauMax = (torque * 1000 * (D / 2)) / j;
  lines.push({ id: 'tau', text: `Largest shear stress τmax = T(D/2)/J = (${n(torque)} × 10³ N·mm × ${n(D / 2)} mm)/(${n(j)} mm⁴) = ${n(tauMax)} MPa, at the outer surface` });
  if (shape === 'hollow') lines.push({ id: 'inner', text: `At the inner surface τ = τmax × d/D = ${n(tauMax)} × ${n(d)}/${n(D)} = ${n((tauMax * d) / D)} MPa` });
  const theta = (torque * 1000 * L * 1000) / (G * 1000 * j);
  const thetaDeg = (theta * 180) / Math.PI;
  lines.push({ id: 'theta', text: `Angle of twist θ = TL/(GJ) = (${n(torque)} × 10³ × ${n(L)} × 10³)/(${n(G)} × 10³ × ${n(j)}) = ${n(theta)} rad = ${n(thetaDeg)}°` });
  lines.push({ id: 'stiffness', text: `Torsional stiffness T/θ = GJ/L = ${n(torque / theta)} N·m per radian` });
  if (shape === 'hollow') {
    const k = d / D;
    lines.push({
      id: 'compare',
      text: `Against a solid shaft of the same outer diameter: it keeps 1 − (d/D)⁴ = ${n((1 - k ** 4) * 100)}% of the strength and stiffness with 1 − (d/D)² = ${n((1 - k * k) * 100)}% of the material.`,
    });
  }
  return { input, j, torque, tauMax, theta, thetaDeg, lines, answerText: `τmax = ${n(tauMax)} MPa, twist = ${n(thetaDeg)}°` };
}
