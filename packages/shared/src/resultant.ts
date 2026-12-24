/**
 * Resultant of coplanar concurrent forces by resolving into components:
 *   ΣFx = Σ F cos θ,  ΣFy = Σ F sin θ,  R = √(ΣFx² + ΣFy²),  tan α = ΣFy / ΣFx,
 * with the force polygon (tip to tail), the equilibrant, the parallelogram law for two forces
 * and Lami's theorem for three forces in equilibrium. Angles are measured anticlockwise from
 * the +x axis. Deterministic, no AI.
 */

export const RESULTANT_LIMITS = { minForces: 2, maxForces: 6, maxSize: 10000, maxAngle: 360 } as const;

export interface ResultantForce {
  size: number;
  /** Degrees anticlockwise from +x. */
  angle: number;
}

export interface ResultantInput {
  forces: ResultantForce[];
}

export interface ResultantRow {
  name: string;
  size: number;
  angle: number;
  fx: number;
  fy: number;
  /** Tail and tip of this force in the tip-to-tail polygon. */
  from: [number, number];
  to: [number, number];
}

export interface ResultantResult {
  input: ResultantInput;
  rows: ResultantRow[];
  sumX: number;
  sumY: number;
  /** Size of the resultant. */
  r: number;
  /** Direction of the resultant, 0 ≤ α < 360 (absent when the forces balance). */
  alpha?: number;
  /** Direction of the equilibrant (absent when the forces balance). */
  equilibrant?: number;
  balanced: boolean;
  steps: string[];
  answer: string;
}

const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));
const rad = (deg: number) => (deg * Math.PI) / 180;
const turn = (deg: number) => {
  const a = ((deg % 360) + 360) % 360;
  return a > 360 - 1e-9 ? 0 : a;
};
/** The angle between two directions, 0 to 180°. */
const between = (a: number, b: number) => {
  const d = Math.abs(turn(a) - turn(b));
  return d > 180 ? 360 - d : d;
};

export function parseResultant(text: string): { values?: ResultantInput; error?: string } {
  const pieces = text
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (pieces.length < RESULTANT_LIMITS.minForces) return { error: 'Type at least two forces, each as size and angle in degrees, with semicolons between them: 100 0; 150 60.' };
  if (pieces.length > RESULTANT_LIMITS.maxForces) return { error: `Use at most ${RESULTANT_LIMITS.maxForces} forces.` };
  const forces: ResultantForce[] = [];
  for (const piece of pieces) {
    const parts = piece
      .replace(/[−–]/g, '-')
      .replace(/°/g, '')
      .split(/[\s,@]+/)
      .filter(Boolean);
    if (parts.length !== 2 || parts.some((p) => !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(p))) return { error: `"${piece}" is not a force. Type its size and its angle in degrees, such as 100 30.` };
    const size = Number(parts[0]);
    const angle = Number(parts[1]);
    if (size <= 0) return { error: 'A force needs a size above 0. To turn a force round, add 180° to its angle.' };
    if (size > RESULTANT_LIMITS.maxSize) return { error: `Keep each force at ${RESULTANT_LIMITS.maxSize} N or less.` };
    if (Math.abs(angle) > RESULTANT_LIMITS.maxAngle) return { error: `Keep each angle between −${RESULTANT_LIMITS.maxAngle}° and ${RESULTANT_LIMITS.maxAngle}°.` };
    forces.push({ size, angle });
  }
  return { values: { forces } };
}

export function solveResultant(input: ResultantInput): ResultantResult {
  const rows: ResultantRow[] = [];
  let x = 0;
  let y = 0;
  for (const [i, f] of input.forces.entries()) {
    const fx = f.size * Math.cos(rad(f.angle));
    const fy = f.size * Math.sin(rad(f.angle));
    rows.push({ name: `F${i + 1}`, size: f.size, angle: f.angle, fx, fy, from: [x, y], to: [x + fx, y + fy] });
    x += fx;
    y += fy;
  }
  const total = input.forces.reduce((s, f) => s + f.size, 0);
  const r = Math.hypot(x, y);
  const balanced = r < 1e-9 * Math.max(1, total);
  const alpha = balanced ? undefined : turn((Math.atan2(y, x) * 180) / Math.PI);
  const equilibrant = alpha === undefined ? undefined : turn(alpha + 180);
  const steps = [`ΣFx = ${rows.map((q) => sig(q.fx)).join(' + ').replace(/\+ −/g, '− ')} = ${sig(x)} N`, `ΣFy = ${rows.map((q) => sig(q.fy)).join(' + ').replace(/\+ −/g, '− ')} = ${sig(y)} N`];
  if (balanced) {
    steps.push('R = √(ΣFx² + ΣFy²) = 0: the forces are in equilibrium.');
  } else {
    const side = (v: number, pos: string, neg: string) => (Math.abs(v) < 1e-9 * Math.max(1, total) ? 'zero' : v > 0 ? pos : neg);
    steps.push(`R = √(ΣFx² + ΣFy²) = √(${sig(x * x)} + ${sig(y * y)}) = ${sig(r)} N`);
    steps.push(`tan α = ΣFy / ΣFx with ΣFx ${side(x, 'positive', 'negative')} and ΣFy ${side(y, 'positive', 'negative')}, so α = ${sig(alpha!)}° anticlockwise from +x.`);
  }
  if (input.forces.length === 2) {
    const [p, q] = input.forces as [ResultantForce, ResultantForce];
    const phi = between(p.angle, q.angle);
    steps.push(`Parallelogram law: the angle between the two forces is φ = ${sig(phi)}°, and √(P² + Q² + 2PQ cos φ) = ${sig(Math.sqrt(Math.max(0, p.size * p.size + q.size * q.size + 2 * p.size * q.size * Math.cos(rad(phi)))))} N, the same R.`);
  }
  if (input.forces.length === 3 && balanced) {
    const [a, b, c] = input.forces as [ResultantForce, ResultantForce, ResultantForce];
    const opp = [between(b.angle, c.angle), between(c.angle, a.angle), between(a.angle, b.angle)];
    if (opp.every((o) => Math.sin(rad(o)) > 1e-9)) {
      steps.push(`Lami’s theorem: F1/sin ${sig(opp[0]!)}° = F2/sin ${sig(opp[1]!)}° = F3/sin ${sig(opp[2]!)}° = ${sig(a.size / Math.sin(rad(opp[0]!)))}, each force over the sine of the angle between the other two.`);
    }
  }
  const answer = balanced
    ? 'The forces balance: ΣFx = 0 and ΣFy = 0, so the resultant is zero and the force polygon closes.'
    : `Resultant R = ${sig(r)} N at ${sig(alpha!)}° anticlockwise from +x (ΣFx = ${sig(x)} N, ΣFy = ${sig(y)} N). The equilibrant is ${sig(r)} N at ${sig(equilibrant!)}°.`;
  return { input, rows, sumX: x, sumY: y, r, ...(alpha === undefined ? {} : { alpha, equilibrant: equilibrant! }), balanced, steps, answer };
}
