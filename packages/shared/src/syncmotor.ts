/**
 * Three-phase synchronous motor (round rotor, star connected), per phase:
 *   V = E + I (Ra + jXs), so E = V − I Zs
 * Given the line voltage, Xs, Ra and the power taken from the line, every excitation E gives one
 * steady current on the stable side, and the V-curve is the armature current against E.
 *   power per phase into the motor  P = V I cos φ
 * With I = Ip + jIq (V on the real axis, Iq > 0 leading): Ip = P / V, and Iq follows from |E|.
 * Deterministic, no AI.
 */

export interface SyncMotorFields {
  /** Line voltage (V), synchronous reactance and armature resistance per phase (Ω). */
  volts: string;
  xs: string;
  ra: string;
  /** Power taken from the line (kW), and the line value of the excitation voltage (V). */
  power: string;
  emf: string;
}

export interface SyncMotorInput {
  volts: number;
  xs: number;
  ra: number;
  power: number;
  emf: number;
}

export interface SyncMotorPoint {
  /** Line excitation voltage (V). */
  emf: number;
  current: number;
  /** Quadrature current per phase; positive when the current leads. */
  iq: number;
  pf: number;
  kind: 'leading' | 'lagging' | 'unity';
  /** Load angle in degrees by which E lags V. */
  delta: number;
}

export interface SyncMotorResult {
  input: SyncMotorInput;
  /** Phase values. */
  v: number;
  e: number;
  ip: number;
  now: SyncMotorPoint;
  /** Reactive power given to the line (kVAr); negative when the motor takes it. */
  kvar: number;
  /** Excitation for power factor 1, and the smallest one that still holds this load (line values). */
  unity: SyncMotorPoint;
  least: SyncMotorPoint;
  curve: SyncMotorPoint[];
  lines: string[];
  answer: string;
}

const DEG = 180 / Math.PI;

export function showSync(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** The steady point for a phase excitation e, or null when the load cannot be held. */
function pointFor(v: number, xs: number, ra: number, ip: number, e: number): SyncMotorPoint | null {
  // |V − (Ip + jIq)(Ra + jXs)|² = e² is a quadratic in Iq. Its larger root is the stable side.
  const [x, y] = [v - ip * ra, -ip * xs];
  const z2 = ra * ra + xs * xs;
  const b = x * xs - y * ra;
  const disc = b * b - z2 * (x * x + y * y - e * e);
  if (disc < -1e-9 * z2 * e * e) return null;
  const iq = (-b + Math.sqrt(Math.max(0, disc))) / z2;
  const [re, im] = [x + iq * xs, y - iq * ra];
  const current = Math.hypot(ip, iq);
  const pf = ip / current;
  return { emf: e * Math.sqrt(3), current, iq, pf, kind: pf > 0.99995 ? 'unity' : iq > 0 ? 'leading' : 'lagging', delta: -Math.atan2(im, re) * DEG };
}

export function parseSyncMotor(f: SyncMotorFields): { values?: SyncMotorInput; error?: string } {
  const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [volts, xs, ra, power, emf] = [f.volts, f.xs, f.ra, f.power, f.emf].map(num) as [number, number, number, number, number];
  if (!(volts >= 100 && volts <= 33000)) return { error: 'The line voltage must be 100 to 33000 V.' };
  if (!(xs >= 0.01 && xs <= 1000)) return { error: 'The synchronous reactance must be 0.01 to 1000 Ω.' };
  if (!(ra >= 0 && ra <= xs / 2)) return { error: 'The armature resistance must be 0 or more, and at most half of the reactance.' };
  if (!(power > 0 && power <= 100000)) return { error: 'The power must be above 0 and at most 100000 kW.' };
  if (!(emf > 0 && emf <= volts * 3)) return { error: 'The excitation voltage must be above 0 and at most 3 times the line voltage.' };
  const v = volts / Math.sqrt(3);
  const ip = (power * 1000) / (3 * v);
  if (ip * Math.hypot(ra, xs) > v * 2) return { error: 'This power is far too large for this voltage and reactance.' };
  const point = pointFor(v, xs, ra, ip, emf / Math.sqrt(3));
  if (!point) {
    const least = leastEmf(v, xs, ra, ip) * Math.sqrt(3);
    return { error: `With so little excitation the motor cannot hold this load and falls out of step. It needs at least ${showSync(least)} V.` };
  }
  return { values: { volts, xs, ra, power, emf } };
}

/** Smallest phase excitation for which the quadratic still has a solution. */
function leastEmf(v: number, xs: number, ra: number, ip: number): number {
  const [x, y] = [v - ip * ra, -ip * xs];
  // Distance from the origin to the line along which E moves when Iq changes.
  return Math.abs(x * ra + y * xs) / Math.hypot(ra, xs);
}

export function solveSyncMotor(input: SyncMotorInput): SyncMotorResult {
  const { volts, xs, ra, power, emf } = input;
  const s = showSync;
  const v = volts / Math.sqrt(3);
  const e = emf / Math.sqrt(3);
  const ip = (power * 1000) / (3 * v);
  const at = (k: number) => pointFor(v, xs, ra, ip, k)!;
  const now = at(e);
  const least = at(leastEmf(v, xs, ra, ip) * (1 + 1e-12));
  const unity = at(Math.hypot(v - ip * ra, ip * xs));
  const top = Math.max(emf, 2 * unity.emf - least.emf, volts * 1.3) / Math.sqrt(3);
  const lo = least.emf / Math.sqrt(3);
  // Closer together on the left, where the curve is steep.
  const curve = Array.from({ length: 81 }, (_, i) => at(lo + (top - lo) * (i / 80) ** 2 + 1e-9 * lo));
  const kvar = (3 * v * now.iq) / 1000;
  const lines = [
    `Per phase: V = ${s(volts)} ÷ √3 = ${s(v)} V and E = ${s(emf)} ÷ √3 = ${s(e)} V.`,
    `The working part of the current is fixed by the load: I cos φ = ${s(power * 1000)} ÷ (√3 × ${s(volts)}) = ${s(ip)} A.`,
    `|V − I·Zs| must equal E. That needs a reactive part of ${s(Math.abs(now.iq))} A, ${now.kind === 'unity' ? 'practically nothing' : now.kind}.`,
    `I = √(${s(ip)}² + ${s(Math.abs(now.iq))}²) = ${s(now.current)} A, and cos φ = ${s(ip)} ÷ ${s(now.current)} = ${s(now.pf)}.`,
    `E lags V by the load angle δ = ${s(now.delta)}°.`,
    `Power factor 1 needs E = √((V − IRa)² + (IXs)²) = ${s(unity.emf / Math.sqrt(3))} V per phase, ${s(unity.emf)} V between lines. There the current is smallest: ${s(unity.current)} A.`,
    `Below ${s(least.emf)} V between lines the motor falls out of step.`,
  ];
  const what = now.kind === 'unity' ? 'power factor 1: the smallest current for this load' : `power factor ${s(now.pf)} ${now.kind}`;
  const role = now.kind === 'unity' ? '' : now.kind === 'leading' ? ` Over-excited, it gives ${s(kvar)} kVAr to the line.` : ` Under-excited, it takes ${s(-kvar)} kVAr from the line.`;
  return { input, v, e, ip, now, kvar, unity, least, curve, lines, answer: `The motor draws ${s(now.current)} A at ${what}.${role}` };
}
