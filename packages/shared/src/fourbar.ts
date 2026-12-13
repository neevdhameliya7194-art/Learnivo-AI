/**
 * Four-bar linkage: Grashof's condition and which links can turn fully, the position of the
 * coupler and output link at one crank angle (open or crossed circuit), the transmission angle,
 * the angular velocities of the coupler and output, and for a crank-rocker the rocker's swing
 * and the time (quick-return) ratio. Links: a = input crank (pivot O2 at the origin),
 * b = coupler, c = output link (pivot O4 at (d, 0)), d = fixed frame. Deterministic, no AI.
 */

export type FourbarCircuit = 'open' | 'crossed';

export interface FourbarInput {
  a: number;
  b: number;
  c: number;
  d: number;
  /** Input crank angle, degrees anticlockwise from O2→O4. */
  theta2: number;
  /** Input angular velocity, rad/s (anticlockwise positive). */
  omega2: number;
  circuit: FourbarCircuit;
}

export type FourbarKind = 'crank-rocker' | 'rocker-crank' | 'double-crank' | 'double-rocker' | 'triple-rocker';

export interface FourbarPose {
  /** Pin positions. */
  A: [number, number];
  B: [number, number];
  /** Degrees, in (−180, 180]. */
  theta3: number;
  theta4: number;
  /** Transmission angle between coupler and output link, degrees 0–180. */
  mu: number;
}

export interface FourbarResult {
  input: FourbarInput;
  /** Shortest + longest and the sum of the other two. */
  sl: number;
  pq: number;
  grashof: boolean;
  /** s + l = p + q: the links can all line up (change point). */
  changePoint: boolean;
  kind: FourbarKind;
  inputTurnsFully: boolean;
  outputTurnsFully: boolean;
  /** The pose at θ2, or null when the links cannot be joined at that angle. */
  pose: FourbarPose | null;
  omega3: number | null;
  omega4: number | null;
  /** Smallest and largest transmission angle over the crank's reachable range. */
  muRange: [number, number];
  /** Crank-rocker only: rocker extremes (degrees), swing, crank angles at the extremes and the time ratio. */
  rocker: { theta4Min: number; theta4Max: number; swing: number; crankAtMin: number; crankAtMax: number; timeRatio: number } | null;
  /** Input crank limits (degrees) when it cannot turn fully: the range it can reach on either side of O2→O4. */
  inputLimits: [number, number] | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showFourbar = s4;

const RAD = Math.PI / 180;
const EPS = 1e-9;

/** Angle in degrees normalised to (−180, 180]. */
function norm(deg: number): number {
  let x = deg % 360;
  if (x <= -180) x += 360;
  if (x > 180) x -= 360;
  return Math.abs(x) < 1e-12 ? 0 : x;
}

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace('−', '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function parseFourbar(a: string, b: string, c: string, d: string, theta2: string, omega2: string, circuit: FourbarCircuit): { values?: FourbarInput; error?: string } {
  const names = ['the crank a', 'the coupler b', 'the output link c', 'the frame d'];
  const lens: number[] = [];
  for (const [i, t] of [a, b, c, d].entries()) {
    const n = num(t, `${names[i]} (mm)`, 1, 10000);
    if (n.error) return { error: n.error };
    lens.push(n.value!);
  }
  const longest = Math.max(...lens);
  const rest = lens.reduce((s, x) => s + x, 0) - longest;
  if (longest >= rest) return { error: 'The longest link must be shorter than the other three together, or the linkage cannot close.' };
  const t = num(theta2, 'the crank angle θ2 (degrees)', -360, 360);
  if (t.error) return { error: t.error };
  const w = num(omega2, 'the crank speed ω2 (rad/s)', -1000, 1000);
  if (w.error) return { error: w.error };
  return { values: { a: lens[0]!, b: lens[1]!, c: lens[2]!, d: lens[3]!, theta2: t.value!, omega2: w.value!, circuit } };
}

/** Pose at a crank angle on a circuit, or null when the coupler and output cannot meet. */
export function fourbarPose(a: number, b: number, c: number, d: number, theta2: number, circuit: FourbarCircuit): FourbarPose | null {
  const A: [number, number] = [a * Math.cos(theta2 * RAD), a * Math.sin(theta2 * RAD)];
  const ex = d - A[0];
  const ey = -A[1];
  const e = Math.hypot(ex, ey);
  if (e > b + c + EPS || e < Math.abs(b - c) - EPS || e < EPS) return null;
  // B is on circle (A, b) and circle (O4, c). Distance along A→O4 to the chord, then the half chord.
  const along = (b * b - c * c + e * e) / (2 * e);
  const h = Math.sqrt(Math.max(0, b * b - along * along));
  const ux = ex / e;
  const uy = ey / e;
  // Open: B to the left of the directed line A→O4; crossed: to the right.
  const side = circuit === 'open' ? 1 : -1;
  const B: [number, number] = [A[0] + along * ux - side * h * uy, A[1] + along * uy + side * h * ux];
  const theta3 = norm(Math.atan2(B[1] - A[1], B[0] - A[0]) / RAD);
  const theta4 = norm(Math.atan2(B[1], B[0] - d) / RAD);
  const cosMu = Math.min(1, Math.max(-1, (b * b + c * c - e * e) / (2 * b * c)));
  return { A, B, theta3, theta4, mu: Math.acos(cosMu) / RAD };
}

export function solveFourbar(input: FourbarInput): FourbarResult {
  const { a, b, c, d, theta2, omega2, circuit } = input;
  const sorted = [a, b, c, d].sort((x, y) => x - y);
  const sl = sorted[0]! + sorted[3]!;
  const pq = sorted[1]! + sorted[2]!;
  const grashof = sl <= pq + EPS;
  const changePoint = Math.abs(sl - pq) <= 1e-9 * Math.max(1, pq);
  // A grounded link turns fully when the diagonal to the far pivot stays within the reach of the other two.
  const inputTurnsFully = d + a <= b + c + EPS && Math.abs(d - a) >= Math.abs(b - c) - EPS;
  const outputTurnsFully = d + c <= a + b + EPS && Math.abs(d - c) >= Math.abs(a - b) - EPS;
  const kind: FourbarKind = inputTurnsFully && outputTurnsFully ? 'double-crank' : inputTurnsFully ? 'crank-rocker' : outputTurnsFully ? 'rocker-crank' : grashof ? 'double-rocker' : 'triple-rocker';

  const pose = fourbarPose(a, b, c, d, theta2, circuit);
  let omega3: number | null = null;
  let omega4: number | null = null;
  if (pose) {
    const t2 = theta2 * RAD;
    const t3 = pose.theta3 * RAD;
    const t4 = pose.theta4 * RAD;
    const den = Math.sin(t3 - t4);
    if (Math.abs(den) > 1e-9) {
      omega3 = (a * omega2 * Math.sin(t4 - t2)) / (b * den);
      omega4 = (a * omega2 * Math.sin(t2 - t3)) / (c * -den);
    }
  }

  // Crank limits: the diagonal e = |A O4| must stay in [|b − c|, b + c]; e² = a² + d² − 2ad cos θ2.
  const cosAt = (e: number) => (a * a + d * d - e * e) / (2 * a * d);
  let inputLimits: [number, number] | null = null;
  if (!inputTurnsFully) {
    const lo = Math.abs(b - c);
    const hi = b + c;
    // e grows with |θ2|; the reachable |θ2| band is where e is between lo and hi.
    const fromLo = Math.abs(d - a) >= lo ? 0 : Math.acos(Math.min(1, Math.max(-1, cosAt(lo)))) / RAD;
    const toHi = d + a <= hi ? 180 : Math.acos(Math.min(1, Math.max(-1, cosAt(hi)))) / RAD;
    inputLimits = [fromLo, toHi];
  }
  const eMin = inputTurnsFully ? Math.abs(d - a) : Math.max(Math.abs(d - a), Math.abs(b - c));
  const eMax = inputTurnsFully ? d + a : Math.min(d + a, b + c);
  const muOf = (e: number) => Math.acos(Math.min(1, Math.max(-1, (b * b + c * c - e * e) / (2 * b * c)))) / RAD;
  const muRange: [number, number] = [muOf(eMin), muOf(eMax)];

  // Crank-rocker: the rocker's extremes come where the crank and coupler line up (O2B = b + a or b − a).
  let rocker: FourbarResult['rocker'] = null;
  if (kind === 'crank-rocker') {
    const toggle = (extended: boolean) => {
      const r = extended ? b + a : b - a;
      // B on circle (O2, r) and circle (O4, c); pick the point on the chosen circuit.
      const x = (r * r - c * c + d * d) / (2 * d);
      const y = Math.sqrt(Math.max(0, r * r - x * x));
      // Of the two mirror-image points, keep the one this circuit actually reaches at that crank angle.
      const options = [1, -1].map((sy) => {
        const crank = norm(Math.atan2(sy * y, x) / RAD + (extended ? 0 : 180));
        const p = fourbarPose(a, b, c, d, crank, circuit)!;
        return { crank, theta4: p.theta4, miss: Math.hypot(p.B[0] - x, p.B[1] - sy * y) };
      });
      const best = options[0]!.miss <= options[1]!.miss ? options[0]! : options[1]!;
      return { crank: best.crank, theta4: best.theta4 };
    };
    const ext = toggle(true);
    const fold = toggle(false);
    // The swing is under 180°, so compare across the ±180° seam with a normalised difference.
    const [mn, mx] = norm(fold.theta4 - ext.theta4) >= 0 ? [ext, fold] : [fold, ext];
    // Crank turning anticlockwise: angle from the min to the max position, and back.
    let fwd = (mx.crank - mn.crank) % 360;
    if (fwd < 0) fwd += 360;
    const back = 360 - fwd;
    rocker = { theta4Min: mn.theta4, theta4Max: mx.theta4, swing: Math.abs(norm(mx.theta4 - mn.theta4)), crankAtMin: mn.crank, crankAtMax: mx.crank, timeRatio: Math.max(fwd, back) / Math.min(fwd, back) };
  }

  const names: Record<FourbarKind, string> = {
    'crank-rocker': 'a crank-rocker: the input crank turns fully and the output link rocks',
    'rocker-crank': 'a rocker-crank: the output link turns fully but the input can only rock',
    'double-crank': 'a double-crank (drag link): both grounded links turn fully',
    'double-rocker': 'a Grashof double-rocker: only the coupler turns fully; both grounded links rock',
    'triple-rocker': 'a triple-rocker (non-Grashof): no link can make a full turn',
  };
  const lines = [
    `Shortest + longest = ${s4(sorted[0]!)} + ${s4(sorted[3]!)} = ${s4(sl)}; other two = ${s4(sorted[1]!)} + ${s4(sorted[2]!)} = ${s4(pq)}. ${changePoint ? 's + l = p + q: a change-point linkage (all links can line up, and it may flip circuits there)' : grashof ? 's + l < p + q: Grashof, so at least one link turns fully' : 's + l > p + q: non-Grashof, so no link turns fully'}`,
    `This is ${names[kind]}`,
  ];
  if (inputLimits) lines.push(`The crank can only reach ${s4(inputLimits[0])}° ≤ |θ2| ≤ ${s4(inputLimits[1])}°, where the coupler and output can still meet`);
  if (pose) {
    lines.push(`At θ2 = ${s4(theta2)}°: A = (${s4(pose.A[0])}, ${s4(pose.A[1])}), B = (${s4(pose.B[0])}, ${s4(pose.B[1])}) on the ${circuit} circuit, so θ3 = ${s4(pose.theta3)}° and θ4 = ${s4(pose.theta4)}°`);
    lines.push(`Transmission angle μ = ${s4(pose.mu)}° (cos μ = (b² + c² − AO4²) ÷ 2bc)${pose.mu < 40 || pose.mu > 140 ? ', outside the usual 40°–140°, so the output is hard to drive here' : ', inside the usual 40°–140°'}`);
    if (omega3 !== null && omega4 !== null) lines.push(`With ω2 = ${s4(omega2)} rad/s: ω3 = aω2 sin(θ4 − θ2) ÷ (b sin(θ3 − θ4)) = ${s4(omega3)} rad/s, ω4 = aω2 sin(θ2 − θ3) ÷ (c sin(θ4 − θ3)) = ${s4(omega4)} rad/s`);
    else lines.push('The coupler and output are in line (a toggle position): the output momentarily cannot be driven, so ω3 and ω4 are undefined here');
  } else {
    lines.push(`At θ2 = ${s4(theta2)}° the coupler and output link cannot be joined: the diagonal AO4 is out of their reach`);
  }
  lines.push(`Over the crank's range the transmission angle goes from ${s4(Math.min(...muRange))}° to ${s4(Math.max(...muRange))}°`);
  if (rocker) lines.push(`The rocker swings from θ4 = ${s4(rocker.theta4Min)}° to ${s4(rocker.theta4Max)}° (${s4(rocker.swing)}°), at crank angles ${s4(rocker.crankAtMin)}° and ${s4(rocker.crankAtMax)}°; time ratio = ${s4(rocker.timeRatio)}`);
  const kindShort: Record<FourbarKind, string> = {
    'crank-rocker': 'Crank-rocker',
    'rocker-crank': 'Rocker-crank',
    'double-crank': 'Double-crank',
    'double-rocker': 'Grashof double-rocker',
    'triple-rocker': 'Triple-rocker',
  };
  const answer = pose
    ? `${kindShort[kind]}; at θ2 = ${s4(theta2)}°: θ3 = ${s4(pose.theta3)}°, θ4 = ${s4(pose.theta4)}°, μ = ${s4(pose.mu)}°.`
    : `${kindShort[kind]}; the links cannot be joined at θ2 = ${s4(theta2)}°.`;
  return { input, sl, pq, grashof, changePoint, kind, inputTurnsFully, outputTurnsFully, pose, omega3, omega4, muRange, rocker, inputLimits, lines, answer };
}
