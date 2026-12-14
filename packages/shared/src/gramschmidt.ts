/**
 * Gram–Schmidt orthogonalisation of up to four vectors in 2 or 3 dimensions:
 *   u1 = v1,  uk = vk − Σ (vk·uj ÷ uj·uj) uj  over the earlier non-zero uj,  ek = uk ÷ ‖uk‖.
 * A vector whose uk comes out zero depends on the earlier ones and is dropped. When every vector
 * is independent, A = QR with Q = [e1 … en] and R = Qᵀ A (upper triangular). Deterministic, no AI.
 */

export const GRAM_SCHMIDT_LIMITS = { maxVectors: 4, maxAbs: 1000 } as const;

export interface GsInput {
  /** The vectors v1, v2, … each with 2 or 3 components. */
  vectors: number[][];
}

export interface GsStep {
  /** 1-based index of the vector. */
  k: number;
  v: number[];
  /** Projection coefficients vk·uj ÷ uj·uj on each earlier kept uj (j is 1-based). */
  coeffs: { j: number; c: number }[];
  /** The part of vk along the earlier vectors: vk − uk. */
  proj: number[];
  u: number[];
  norm: number;
  /** Unit vector, or null when vk depends on the earlier vectors. */
  e: number[] | null;
  note: string;
}

export interface GsResult {
  input: GsInput;
  dim: number;
  steps: GsStep[];
  /** The orthonormal vectors e, in order. */
  basis: number[][];
  /** 1-based indices of the vectors that were kept. */
  kept: number[];
  rank: number;
  /** Q (columns are the e's) and R, only when every vector is independent. */
  q: number[][] | null;
  r: number[][] | null;
  answer: string;
}

/** Four significant figures with a real minus sign. */
export function showGs(v: number): string {
  const n = Number(v.toPrecision(4));
  if (Object.is(n, -0) || n === 0 || Math.abs(n) < 1e-10) return '0';
  return String(n).replace('-', '−');
}

export function showGsVector(v: readonly number[]): string {
  return `(${v.map(showGs).join(', ')})`;
}

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);
const clean = (v: readonly number[]) => v.map((x) => (Math.abs(x) < 1e-10 ? 0 : x));

export function parseGramSchmidt(text: string): { values?: GsInput; error?: string } {
  const parts = text
    .split(/[;\n]+/)
    .map((p) => p.replace(/[()[\]]/g, ' ').trim())
    .filter(Boolean);
  if (!parts.length) return { error: 'Type at least one vector, such as 3 1; 2 2.' };
  if (parts.length > GRAM_SCHMIDT_LIMITS.maxVectors) return { error: `Use at most ${GRAM_SCHMIDT_LIMITS.maxVectors} vectors.` };
  const vectors: number[][] = [];
  for (const p of parts) {
    const v: number[] = [];
    for (const tok of p.split(/[\s,]+/).filter(Boolean)) {
      const x = Number(tok.replace('−', '-'));
      if (!Number.isFinite(x)) return { error: `"${tok}" is not a number.` };
      if (Math.abs(x) > GRAM_SCHMIDT_LIMITS.maxAbs) return { error: `Keep each component between −${GRAM_SCHMIDT_LIMITS.maxAbs} and ${GRAM_SCHMIDT_LIMITS.maxAbs}.` };
      v.push(x);
    }
    vectors.push(v);
  }
  const dim = vectors[0]!.length;
  if (dim < 2 || dim > 3) return { error: 'Use vectors with 2 or 3 components, separated by spaces or commas.' };
  for (const [i, v] of vectors.entries()) {
    if (v.length !== dim) return { error: `Every vector needs the same number of components: v1 has ${dim}, v${i + 1} has ${v.length}.` };
  }
  return { values: { vectors } };
}

export function solveGramSchmidt(input: GsInput): GsResult {
  const { vectors } = input;
  const dim = vectors[0]!.length;
  const us: { j: number; u: number[]; uu: number }[] = [];
  const steps: GsStep[] = [];
  const basis: number[][] = [];
  const kept: number[] = [];
  for (const [i, v] of vectors.entries()) {
    const k = i + 1;
    const coeffs = us.map((x) => ({ j: x.j, c: dot(v, x.u) / x.uu }));
    const proj = clean(Array.from({ length: dim }, (_, d) => coeffs.reduce((s, c, m) => s + c.c * us[m]!.u[d]!, 0)));
    const u = clean(v.map((x, d) => x - proj[d]!));
    const norm = Math.sqrt(dot(u, u));
    const independent = norm > 1e-9 * Math.max(1, Math.sqrt(dot(v, v)));
    const e = independent ? clean(u.map((x) => x / norm)) : null;
    const pos = basis.length + 1;
    const minus = coeffs.map((c) => (showGs(c.c).startsWith('−') ? ` + ${showGs(-c.c)} u${c.j}` : ` − ${showGs(c.c)} u${c.j}`)).join('');
    let note: string;
    if (!coeffs.length) {
      note = independent
        ? `v${k} = ${showGsVector(v)} starts the basis: u${k} = v${k}, ‖u${k}‖ = ${showGs(norm)}, so e${pos} = u${k} ÷ ‖u${k}‖ = ${showGsVector(e!)}.`
        : `v${k} is the zero vector, so it gives no direction and is dropped.`;
    } else {
      const formula = `u${k} = v${k}${minus} = ${showGsVector(u)}`;
      const why = coeffs.map((c) => `v${k}·u${c.j} ÷ u${c.j}·u${c.j} = ${showGs(c.c)}`).join(', ');
      note = independent
        ? `${formula} (${why}); ‖u${k}‖ = ${showGs(norm)}, so e${pos} = ${showGsVector(e!)}.`
        : `${formula} (${why}): the zero vector, so v${k} is a combination of the earlier vectors, adds no new direction and is dropped.`;
    }
    steps.push({ k, v: [...v], coeffs, proj, u, norm: independent ? norm : 0, e, note });
    if (independent) {
      us.push({ j: k, u, uu: dot(u, u) });
      basis.push(e!);
      kept.push(k);
    }
  }
  const rank = basis.length;
  const n = vectors.length;
  const all = rank === n;
  const q = all ? Array.from({ length: dim }, (_, row) => basis.map((e) => e[row]!)) : null;
  const r = all ? basis.map((e, a) => vectors.map((v, b) => (b < a ? 0 : dot(e, v)))).map(clean) : null;
  const list = basis.map((e, i) => `e${i + 1} = ${showGsVector(e)}`).join(', ');
  const dropped = steps.filter((s) => !s.e).map((s) => `v${s.k}`);
  let answer: string;
  if (rank === 0) answer = n === 1 ? 'The vector is zero, so it spans only the zero vector and there is no basis.' : 'Every vector is zero, so they span only the zero vector and there is no basis.';
  else if (all)
    answer =
      n === 1
        ? `One non-zero vector: normalising it gives ${list}.`
        : `The ${n} vectors are independent, so they give ${n} orthonormal vectors: ${list}.`;
  else
    answer = `Only ${rank} of the ${n} vectors ${rank === 1 ? 'is' : 'are'} independent (${dropped.join(' and ')} ${dropped.length === 1 ? 'adds' : 'add'} no new direction), so the orthonormal basis has ${rank} vector${rank === 1 ? '' : 's'}: ${list}.`;
  return { input, dim, steps, basis, kept, rank, q, r, answer };
}
