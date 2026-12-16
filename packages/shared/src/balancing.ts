/**
 * Balancing of rotating masses on a shaft. Each mass m (kg) at radius r (mm) and angle θ (degrees)
 * gives a centrifugal force proportional to the vector m·r at θ.
 *  - One plane: the balancing mass must cancel Σ m·r, so m_b·r_b = |Σ m·r| at 180° from it.
 *  - Two planes A and B (positions along the shaft, mm): taking moments about A removes A's
 *    unknown, so m_B·r_B·(l_B − l_A) = −Σ m·r·(l − l_A) as vectors; then forces give
 *    m_A·r_A = −Σ m·r − m_B·r_B.
 * The unbalanced force (and couple) at a given speed is |Σ m·r|·ω² with r in metres.
 * Deterministic, no AI.
 */

export const BALANCING_LIMITS = { maxMasses: 8 } as const;

export interface BalMass {
  m: number;
  r: number;
  angle: number;
  /** Position along the shaft (two-plane mode). */
  l: number;
}

export interface BalancingInput {
  mode: 'one' | 'two';
  masses: BalMass[];
  /** Radius of the balancing mass in each plane (mm): [r_b] or [r_A, r_B]. */
  radii: number[];
  /** Positions of the balancing planes A and B (mm), two-plane mode. */
  planes: number[];
  rpm: number;
}

export interface BalVector {
  x: number;
  y: number;
}

export interface BalancingPlane {
  name: string;
  /** m·r of the balancing mass (kg·mm) and its angle (degrees, 0 to 360). */
  mr: number;
  angle: number;
  mass: number;
  radius: number;
}

export interface BalancingResult {
  input: BalancingInput;
  /** m·r vectors of the given masses (kg·mm). */
  forces: BalVector[];
  /** m·r·(l − l_A) vectors (kg·mm²), two-plane mode. */
  couples: BalVector[];
  balance: BalancingPlane[];
  /** Unbalanced force (N) and couple (N·m) before balancing, at the given speed. */
  force: number;
  couple: number;
  lines: string[];
  answer: string;
}

const deg = (a: number) => (a * Math.PI) / 180;
const sig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  const s = Number(v.toPrecision(4)).toString();
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};
export const showBalancing = sig;
const angleOf = (v: BalVector) => {
  if (Math.hypot(v.x, v.y) < 1e-9) return 0;
  const a = (Math.atan2(v.y, v.x) * 180) / Math.PI;
  return a < 0 ? a + 360 : a;
};

export function parseBalancing(mode: 'one' | 'two', massText: string, radiiText: string, planesText: string, rpmText: string): { values?: BalancingInput; error?: string } {
  const lines = massText.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  const per = mode === 'one' ? 3 : 4;
  const shape = mode === 'one' ? 'm r θ, such as 12 100 30' : 'm r θ l, such as 12 100 30 250';
  if (!lines.length) return { error: `Type one mass per line as ${shape}.` };
  if (lines.length > BALANCING_LIMITS.maxMasses) return { error: `Use at most ${BALANCING_LIMITS.maxMasses} masses.` };
  const nums = (t: string) => t.replace(/[−–]/g, '-').split(/[\s,]+/).filter(Boolean).map(Number);
  const masses: BalMass[] = [];
  for (const [i, line] of lines.entries()) {
    const v = nums(line);
    if (v.length !== per || v.some((x) => !Number.isFinite(x))) return { error: `Mass ${i + 1}: write ${per} numbers, ${shape}.` };
    const [m, r, angle, l] = v as [number, number, number, number?];
    if (m <= 0 || r <= 0) return { error: `Mass ${i + 1}: the mass and the radius must be positive.` };
    masses.push({ m, r, angle, l: l ?? 0 });
  }
  const radii = nums(radiiText);
  const wantR = mode === 'one' ? 1 : 2;
  if (radii.length !== wantR || radii.some((x) => !Number.isFinite(x) || x <= 0)) return { error: mode === 'one' ? 'Give one positive radius for the balancing mass.' : 'Give two positive radii, for the balancing masses in planes A and B.' };
  let planes: number[] = [];
  if (mode === 'two') {
    planes = nums(planesText);
    if (planes.length !== 2 || planes.some((x) => !Number.isFinite(x))) return { error: 'Give the positions of planes A and B along the shaft, such as 0 600.' };
    if (planes[0] === planes[1]) return { error: 'Planes A and B must be at different positions.' };
  }
  const rpmClean = rpmText.trim();
  const rpm = rpmClean ? Number(rpmClean) : 0;
  if (!Number.isFinite(rpm) || rpm < 0) return { error: 'The speed must be a number of rpm, 0 or more (or leave it empty).' };
  return { values: { mode, masses, radii, planes, rpm } };
}

export function solveBalancing(input: BalancingInput): BalancingResult {
  const { mode, masses, radii, planes, rpm } = input;
  const forces = masses.map((q) => ({ x: q.m * q.r * Math.cos(deg(q.angle)), y: q.m * q.r * Math.sin(deg(q.angle)) }));
  const sum = (vs: BalVector[]) => vs.reduce((a, v) => ({ x: a.x + v.x, y: a.y + v.y }), { x: 0, y: 0 });
  const F = sum(forces);
  const w = (2 * Math.PI * rpm) / 60;
  const lines: string[] = [];
  const balance: BalancingPlane[] = [];
  let couples: BalVector[] = [];
  let C = { x: 0, y: 0 };
  lines.push(`Σ m·r: horizontal ${sig(F.x)}, vertical ${sig(F.y)} kg·mm, so |Σ m·r| = ${sig(Math.hypot(F.x, F.y))} kg·mm at ${sig(angleOf(F))}°.`);
  if (mode === 'one') {
    const b = { x: -F.x, y: -F.y };
    const mr = Math.hypot(b.x, b.y);
    balance.push({ name: 'B', mr, angle: angleOf(b), mass: mr / radii[0]!, radius: radii[0]! });
    lines.push(`The balancing mass must give −Σ m·r: m·r = ${sig(mr)} kg·mm at ${sig(angleOf(b))}°, so at ${sig(radii[0]!)} mm the mass is ${sig(mr)} / ${sig(radii[0]!)} = ${sig(mr / radii[0]!)} kg.`);
  } else {
    const [lA, lB] = planes as [number, number];
    couples = masses.map((q, i) => ({ x: forces[i]!.x * (q.l - lA), y: forces[i]!.y * (q.l - lA) }));
    C = sum(couples);
    lines.push(`Moments about plane A (l = ${sig(lA)} mm): Σ m·r·(l − l_A) = ${sig(Math.hypot(C.x, C.y))} kg·mm² at ${sig(angleOf(C))}°.`);
    const bB = { x: -C.x / (lB - lA), y: -C.y / (lB - lA) };
    const mrB = Math.hypot(bB.x, bB.y);
    lines.push(`Plane B is ${sig(lB - lA)} mm from A, so m_B·r_B = ${sig(Math.hypot(C.x, C.y))} / ${sig(Math.abs(lB - lA))} = ${sig(mrB)} kg·mm at ${sig(angleOf(bB))}°: m_B = ${sig(mrB / radii[1]!)} kg at ${sig(radii[1]!)} mm.`);
    const bA = { x: -F.x - bB.x, y: -F.y - bB.y };
    const mrA = Math.hypot(bA.x, bA.y);
    lines.push(`Forces: m_A·r_A = −(Σ m·r + m_B·r_B) = ${sig(mrA)} kg·mm at ${sig(angleOf(bA))}°: m_A = ${sig(mrA / radii[0]!)} kg at ${sig(radii[0]!)} mm.`);
    balance.push({ name: 'A', mr: mrA, angle: angleOf(bA), mass: mrA / radii[0]!, radius: radii[0]! });
    balance.push({ name: 'B', mr: mrB, angle: angleOf(bB), mass: mrB / radii[1]!, radius: radii[1]! });
  }
  // kg·mm → kg·m and kg·mm² → kg·m² for the forces at speed.
  const force = (Math.hypot(F.x, F.y) / 1000) * w * w;
  const couple = mode === 'two' ? (Math.hypot(C.x, C.y) / 1e6) * w * w : 0;
  if (rpm > 0) lines.push(`At ${sig(rpm)} rpm, ω = ${sig(w)} rad/s: unbalanced force ${sig(force)} N${mode === 'two' ? ` and couple about A ${sig(couple)} N·m` : ''} before balancing.`);
  const say = (b: BalancingPlane) => `${sig(b.mass)} kg at ${sig(b.radius)} mm and ${sig(b.angle)}°`;
  const answer =
    Math.hypot(F.x, F.y) < 1e-9 && (mode === 'one' || Math.hypot(C.x, C.y) < 1e-9)
      ? 'Already balanced: no balancing mass is needed.'
      : mode === 'one'
        ? `Balancing mass: ${say(balance[0]!)} (m·r = ${sig(balance[0]!.mr)} kg·mm).`
        : `Plane A: ${say(balance[0]!)}. Plane B: ${say(balance[1]!)}.`;
  return { input, forces, couples, balance, force, couple, lines, answer };
}
