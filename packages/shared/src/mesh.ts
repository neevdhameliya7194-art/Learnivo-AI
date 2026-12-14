/**
 * Mesh analysis of a ladder of 2 to 4 windows (meshes) side by side.
 * Mesh k has a voltage source Vk and its own resistance Rk in its top branch; neighbouring meshes
 * k and k+1 share one vertical resistor Sk. Every mesh current Ik is taken clockwise, and each source
 * pushes current clockwise round its own mesh when Vk > 0.
 * KVL round mesh k:  (Rk + S(k−1) + Sk)·Ik − S(k−1)·I(k−1) − Sk·I(k+1) = Vk.
 * The symmetric mesh-resistance matrix is solved by Cramer's rule: Ik = Δk / Δ.
 * The shared resistor Sk carries Ik − I(k+1) downwards. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const MESH_LIMITS = { minMeshes: 2, maxMeshes: 4, maxV: 1000, maxR: 1e6 } as const;

export interface MeshInput {
  /** Source voltage of each mesh (V), positive when it drives current clockwise. */
  v: number[];
  /** Resistance in each mesh's own top branch (Ω). */
  own: number[];
  /** Resistance shared by meshes k and k+1 (Ω), one fewer than the meshes. */
  shared: number[];
}

export interface MeshBranch {
  /** Label such as "S1 (meshes 1 and 2)". */
  label: string;
  resistance: number;
  /** Current in the branch (A): along the source direction for own branches, downwards for shared ones. */
  current: number;
  power: number;
}

export interface MeshResult {
  input: MeshInput;
  /** Mesh-resistance matrix (Ω). */
  matrix: number[][];
  /** KVL equation of each mesh as text. */
  equations: string[];
  det: number;
  /** Δk: the determinant with column k replaced by the source voltages. */
  dets: number[];
  /** Clockwise mesh currents (A). */
  currents: number[];
  branches: MeshBranch[];
  /** Power delivered by each source (W); negative when it absorbs power. */
  sourcePower: number[];
  totalSource: number;
  totalLoss: number;
  answer: string;
}

/** Determinant by cofactor expansion along the first row (n ≤ 4, so exact for whole numbers). */
export function meshDet(m: number[][]): number {
  const n = m.length;
  if (n === 1) return m[0]![0]!;
  if (n === 2) return m[0]![0]! * m[1]![1]! - m[0]![1]! * m[1]![0]!;
  let d = 0;
  for (let j = 0; j < n; j++) {
    const a = m[0]![j]!;
    if (a === 0) continue;
    const minor = m.slice(1).map((row) => row.filter((_, c) => c !== j));
    d += (j % 2 === 0 ? 1 : -1) * a * meshDet(minor);
  }
  return d;
}

/** Whole numbers exactly (determinants of whole-number matrices), anything else to 4 significant figures. */
export const meshNum = (x: number) => (Number.isInteger(x) && Math.abs(x) < 1e15 ? String(x).replace('-', '−') : sig4(x));

const num = (s: string) => Number(s.replace(/−/g, '-'));

function list(t: string): number[] | null {
  const parts = t
    .trim()
    .split(/[\s,;]+/)
    .filter((p) => p !== '');
  if (!parts.length) return null;
  const xs = parts.map(num);
  return xs.every((x) => Number.isFinite(x)) ? xs : null;
}

export function parseMesh(vT: string, ownT: string, sharedT: string): { values?: MeshInput; error?: string } {
  const L = MESH_LIMITS;
  const v = list(vT);
  if (!v) return { error: 'Enter the source voltages as numbers separated by commas, such as 10, 0, −5.' };
  if (v.length < L.minMeshes || v.length > L.maxMeshes) return { error: 'Use 2 to 4 meshes: give 2 to 4 source voltages, one for each mesh.' };
  const n = v.length;
  const own = list(ownT);
  if (!own) return { error: 'Enter the own resistances as numbers separated by commas, such as 4, 2.' };
  if (own.length !== n) return { error: `Give one own resistance for each of the ${n} meshes.` };
  const shared = list(sharedT);
  if (!shared) return { error: 'Enter the shared resistances as numbers separated by commas, such as 2.' };
  if (shared.length !== n - 1) return { error: `Give ${n - 1} shared resistance${n - 1 === 1 ? '' : 's'}, one between each pair of neighbouring meshes.` };
  if (v.some((x) => Math.abs(x) > L.maxV)) return { error: 'Source voltages must be between −1000 V and 1000 V.' };
  if (own.some((x) => x < 0 || x > L.maxR)) return { error: 'Own resistances must be between 0 and 1,000,000 Ω.' };
  if (shared.some((x) => x <= 0 || x > L.maxR)) return { error: 'Shared resistances must be above 0 and at most 1,000,000 Ω.' };
  if (own.every((x) => x === 0)) return { error: 'At least one own resistance must be above 0, or the outer loop is a short circuit.' };
  return { values: { v, own, shared } };
}

/** "8·I1 − 2·I2" style left-hand side of a mesh equation. */
function lhs(row: number[]): string {
  let s = '';
  row.forEach((a, j) => {
    if (a === 0) return;
    const term = `${meshNum(Math.abs(a))}·I${j + 1}`;
    s += s === '' ? (a < 0 ? `−${term}` : term) : a < 0 ? ` − ${term}` : ` + ${term}`;
  });
  return s;
}

export function solveMesh(input: MeshInput): MeshResult {
  const { v, own, shared } = input;
  const n = v.length;
  const S = (k: number) => (k >= 0 && k < n - 1 ? shared[k]! : 0);
  const matrix = v.map((_, i) =>
    v.map((__, j) => {
      if (i === j) return own[i]! + S(i - 1) + S(i);
      if (j === i + 1) return -S(i);
      if (j === i - 1) return -S(j);
      return 0;
    }),
  );
  const det = meshDet(matrix);
  const dets = v.map((_, k) => meshDet(matrix.map((row, i) => row.map((a, j) => (j === k ? v[i]! : a)))));
  const currents = dets.map((d) => d / det);
  const I = (k: number) => currents[k]!;
  const branches: MeshBranch[] = [];
  own.forEach((R, k) => branches.push({ label: `R${k + 1} (mesh ${k + 1})`, resistance: R, current: I(k), power: R * I(k) * I(k) }));
  shared.forEach((R, k) => {
    const c = I(k) - I(k + 1);
    branches.push({ label: `S${k + 1} (meshes ${k + 1} and ${k + 2})`, resistance: R, current: c, power: R * c * c });
  });
  const sourcePower = v.map((x, k) => x * I(k));
  const totalSource = sourcePower.reduce((a, b) => a + b, 0);
  const totalLoss = branches.reduce((a, b) => a + b.power, 0);
  const equations = matrix.map((row, i) => `Mesh ${i + 1}: ${lhs(row)} = ${meshNum(v[i]!)}`);
  const answer = `${currents.map((c, k) => `I${k + 1} = ${sig4(c)} A`).join(', ')} clockwise. Δ = ${meshNum(det)}; the sources deliver ${sig4(totalSource)} W.`;
  return { input, matrix, equations, det, dets, currents, branches, sourcePower, totalSource, totalLoss, answer };
}
