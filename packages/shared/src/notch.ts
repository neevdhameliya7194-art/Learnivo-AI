/**
 * Flow over a sharp-crested notch (weir) from the head H above its crest:
 *   rectangular  Q = (2/3) C_d b √(2g) H^(3/2)
 *   triangular   Q = (8/15) C_d tan(θ/2) √(2g) H^(5/2)
 *   trapezoidal  the rectangular middle plus the two side triangles (one V-notch of angle θ).
 * For a rectangular notch the Francis formula Q = 1.84 (b − 0.1 n H) H^(3/2) with n end contractions
 * is shown as a check. Velocity of approach is ignored. Deterministic, no AI.
 */

export type NotchKind = 'rectangular' | 'triangular' | 'trapezoidal';

export interface NotchInput {
  kind: NotchKind;
  /** Crest width b, m (rectangular and trapezoidal). */
  b: number;
  /** Included angle between the sloping sides θ, degrees (triangular and trapezoidal). */
  theta: number;
  cd: number;
  /** Head over the crest H, cm. */
  h: number;
  /** End contractions for the Francis formula (rectangular only). */
  n: number;
}

export interface NotchResult {
  input: NotchInput;
  /** Head in metres. */
  head: number;
  /** Discharge of the rectangular part and of the triangular part, m³/s. */
  qRect: number;
  qTri: number;
  q: number;
  /** Francis formula discharge, m³/s (rectangular only). */
  francis?: number;
  /** Width of the water surface at the notch, m. */
  surface: number;
  /** Percentage error in Q caused by a 1% error in H. */
  sensitivity: number;
  lines: string[];
  answer: string;
}

export const G_NOTCH = 9.81;
const ROOT2G = Math.sqrt(2 * G_NOTCH);
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showNotch = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseNotch(kind: NotchKind, b: string, theta: string, cd: string, h: string, n: string): { values?: NotchInput; error?: string } {
  let width = 0;
  if (kind !== 'triangular') {
    const w = num(b, 'the crest width b (m)', 0.01, 50);
    if (w.error) return { error: w.error };
    width = w.value!;
  }
  let angle = 0;
  if (kind !== 'rectangular') {
    const a = num(theta, 'the notch angle θ (degrees)', 1, 170);
    if (a.error) return { error: a.error };
    angle = a.value!;
  }
  const c = num(cd, 'the coefficient of discharge', 0.3, 1);
  if (c.error) return { error: c.error };
  const head = num(h, 'the head H (cm)', 0.1, 500);
  if (head.error) return { error: head.error };
  let ends = 0;
  if (kind === 'rectangular') {
    const t = n.trim();
    if (!['0', '1', '2'].includes(t)) return { error: 'The number of end contractions is 0, 1 or 2.' };
    ends = Number(t);
    if (width - 0.1 * ends * (head.value! / 100) <= 0) return { error: 'The head is too large for this narrow notch: b − 0.1 n H must stay above zero.' };
  }
  return { values: { kind, b: width, theta: angle, cd: c.value!, h: head.value!, n: ends } };
}

export function solveNotch(input: NotchInput): NotchResult {
  const { kind, b, theta, cd, h, n } = input;
  const H = h / 100;
  const tanHalf = Math.tan((theta * Math.PI) / 360);
  const qRect = kind === 'triangular' ? 0 : (2 / 3) * cd * b * ROOT2G * H ** 1.5;
  const qTri = kind === 'rectangular' ? 0 : (8 / 15) * cd * tanHalf * ROOT2G * H ** 2.5;
  const q = qRect + qTri;
  const surface = (kind === 'triangular' ? 0 : b) + (kind === 'rectangular' ? 0 : 2 * H * tanHalf);
  const sensitivity = kind === 'rectangular' ? 1.5 : kind === 'triangular' ? 2.5 : (1.5 * qRect + 2.5 * qTri) / q;
  const lines: string[] = [`H = ${s4(h)} cm = ${s4(H)} m; √(2g) = √(2 × 9.81) = ${s4(ROOT2G)}`];
  if (kind !== 'triangular') {
    lines.push(`${kind === 'trapezoidal' ? 'Rectangular middle: ' : ''}Q = (2/3) C_d b √(2g) H^1.5 = (2/3) × ${s4(cd)} × ${s4(b)} × ${s4(ROOT2G)} × ${s4(H)}^1.5 = ${s4(qRect)} m³/s`);
  }
  if (kind !== 'rectangular') {
    lines.push(
      `${kind === 'trapezoidal' ? 'Two side triangles: ' : ''}Q = (8/15) C_d tan(θ/2) √(2g) H^2.5 = (8/15) × ${s4(cd)} × tan ${s4(theta / 2)}° × ${s4(ROOT2G)} × ${s4(H)}^2.5 = ${s4(qTri)} m³/s`,
    );
  }
  if (kind === 'trapezoidal') lines.push(`Total Q = ${s4(qRect)} + ${s4(qTri)} = ${s4(q)} m³/s`);
  lines.push(`Q = ${s4(q)} m³/s = ${s4(q * 1000)} L/s; the water surface is ${s4(surface)} m wide at the notch`);
  let francis: number | undefined;
  if (kind === 'rectangular') {
    francis = 1.84 * (b - 0.1 * n * H) * H ** 1.5;
    lines.push(`Francis check with n = ${n} end contraction${n === 1 ? '' : 's'}: Q = 1.84 (b − 0.1 n H) H^1.5 = 1.84 × ${s4(b - 0.1 * n * H)} × ${s4(H)}^1.5 = ${s4(francis)} m³/s`);
  }
  lines.push(`A 1% error in measuring H gives about a ${s4(sensitivity)}% error in Q`);
  const name = kind === 'rectangular' ? 'rectangular notch' : kind === 'triangular' ? 'V-notch' : 'trapezoidal notch';
  const answer = `Discharge ${s4(q)} m³/s (${s4(q * 1000)} L/s) over the ${name} with ${s4(h)} cm of head.`;
  return { input, head: H, qRect, qTri, q, francis, surface, sensitivity, lines, answer };
}

/** Discharge for any head (m) with the same notch, for the Q–H curve. */
export function notchDischarge(input: NotchInput, headM: number): number {
  return solveNotch({ ...input, h: headM * 100 }).q;
}
