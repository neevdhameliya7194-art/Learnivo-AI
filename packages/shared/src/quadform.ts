/**
 * Quadratic forms in two or three variables, the standard engineering-maths unit:
 * Q = Xᵀ A X with A symmetric (a_ii = coefficient of xᵢ², a_ij = half the coefficient of xᵢxⱼ).
 * The eigenvalues of A (cyclic Jacobi rotations, exact for symmetric matrices up to rounding)
 * give the canonical form λ₁y₁² + λ₂y₂² + λ₃y₃² under X = PY with P orthogonal, and with it the
 * rank, index, signature and nature (positive or negative definite or semidefinite, or indefinite).
 * The leading principal minors are shown too (Sylvester's test), with the cases where they
 * cannot decide. Deterministic, no AI.
 */

export const QUADFORM_LIMITS = { maxAbs: 1000 } as const;

export interface QfInput {
  n: 2 | 3;
  /** Symmetric matrix, row by row. */
  a: number[][];
}

export type QfNature = 'positive definite' | 'negative definite' | 'positive semidefinite' | 'negative semidefinite' | 'indefinite' | 'zero';

export interface QfResult {
  input: QfInput;
  vars: string[];
  /** Eigenvalues, largest first. */
  eigen: number[];
  /** Unit eigenvectors, one per eigenvalue (the columns of P). */
  vectors: number[][];
  minors: number[];
  rank: number;
  index: number;
  signature: number;
  nature: QfNature;
  sylvester: string;
  canonical: string;
  steps: string[];
  answer: string;
}

export const QUADFORM_EXAMPLES = [
  { label: 'Semidefinite (textbook 3×3)', text: '8x² + 7y² + 3z² − 12xy + 4xz − 8yz' },
  { label: 'Positive definite', text: '3x² + 5y² + 3z² − 2xy + 2xz − 2yz' },
  { label: 'Indefinite (saddle)', text: 'x² + 4xy + y²' },
  { label: 'Ellipse', text: '5x² − 4xy + 8y²' },
];

const VARS = ['x', 'y', 'z'];
const SUB = ['₁', '₂', '₃'];

/** Four significant figures with a real minus sign. */
export function showQf(v: number): string {
  const n = Number(v.toPrecision(4));
  if (Object.is(n, -0) || n === 0) return '0';
  return String(n).replace('-', '−');
}

/**
 * Parse "8x² + 7y² − 12xy + 4xz" (also x^2, x*y, yx, 2.5, fractions such as 1/2).
 * Variables are x, y and z; z makes it a 3-variable form.
 */
export function parseQuadForm(text: string): { values?: QfInput; error?: string } {
  const s = text
    .replace(/[−–]/g, '-')
    .replace(/²/g, '^2')
    .replace(/[\s*·]/g, '')
    .toLowerCase();
  if (!s) return { error: 'Type a quadratic form, such as 3x² + 2xy + 4y².' };
  const terms = s.match(/[+-]?[^+-]+/g) ?? [];
  const a = [0, 1, 2].map(() => [0, 0, 0]);
  let usesZ = false;
  let any = false;
  for (const raw of terms) {
    const m = /^([+-]?)(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?)?)?([xyz])(?:\^2|([xyz]))$/.exec(raw);
    if (!m) {
      if (/^[+-]?\d+(\.\d+)?$/.test(raw)) return { error: `"${raw}" is a constant; a quadratic form has only squared and product terms.` };
      if (/^[+-]?(\d+(\.\d+)?)?[xyz]$/.test(raw)) return { error: `"${raw}" is a linear term; a quadratic form has only squared and product terms.` };
      return { error: `"${raw}" is not a term such as 3x², −2xy or 4yz (variables x, y and z only).` };
    }
    let c = 1;
    if (m[2]) {
      const [p, q] = m[2].split('/').map(Number);
      if (q === 0) return { error: `"${raw}" divides by zero.` };
      c = q === undefined ? p! : p! / q;
    }
    if (m[1] === '-') c = -c;
    const i = VARS.indexOf(m[3]!);
    const j = m[4] ? VARS.indexOf(m[4]) : i;
    if (i === 2 || j === 2) usesZ = true;
    if (Math.abs(c) > QUADFORM_LIMITS.maxAbs) return { error: `Keep every coefficient between −${QUADFORM_LIMITS.maxAbs} and ${QUADFORM_LIMITS.maxAbs}.` };
    if (i === j) a[i]![i]! += c;
    else {
      a[i]![j]! += c / 2;
      a[j]![i]! += c / 2;
    }
    any = true;
  }
  if (!any) return { error: 'Type a quadratic form, such as 3x² + 2xy + 4y².' };
  const n = usesZ ? 3 : 2;
  const mat = a.slice(0, n).map((row) => row.slice(0, n));
  if (mat.every((row) => row.every((v) => Math.abs(v) < 1e-12))) return { error: 'All the coefficients cancel: the form is 0 everywhere. Type a form with at least one nonzero term.' };
  return { values: { n, a: mat } };
}

function det(a: number[][]): number {
  if (a.length === 1) return a[0]![0]!;
  if (a.length === 2) return a[0]![0]! * a[1]![1]! - a[0]![1]! * a[1]![0]!;
  return a[0]![0]! * (a[1]![1]! * a[2]![2]! - a[1]![2]! * a[2]![1]!) - a[0]![1]! * (a[1]![0]! * a[2]![2]! - a[1]![2]! * a[2]![0]!) + a[0]![2]! * (a[1]![0]! * a[2]![1]! - a[1]![1]! * a[2]![0]!);
}

/** Eigenvalues and unit eigenvectors of a small symmetric matrix by cyclic Jacobi rotations. */
export function jacobiEigenQf(input: number[][]): { values: number[]; vectors: number[][] } {
  const n = input.length;
  const a = input.map((r) => [...r]);
  const v: number[][] = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p]![q]! ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++)
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p]![q]!) < 1e-300) continue;
        const theta = (a[q]![q]! - a[p]![p]!) / (2 * a[p]![q]!);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k]![p]!;
          const akq = a[k]![q]!;
          a[k]![p] = c * akp - s * akq;
          a[k]![q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p]![k]!;
          const aqk = a[q]![k]!;
          a[p]![k] = c * apk - s * aqk;
          a[q]![k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k]![p]!;
          const vkq = v[k]![q]!;
          v[k]![p] = c * vkp - s * vkq;
          v[k]![q] = s * vkp + c * vkq;
        }
      }
  }
  const order = a.map((_, i) => i).sort((i, j) => a[j]![j]! - a[i]![i]!);
  return {
    values: order.map((i) => a[i]![i]!),
    vectors: order.map((i) => {
      const col = v.map((row) => row[i]!);
      // Sign convention: the largest component positive, so answers are reproducible.
      const big = col.reduce((b, x) => (Math.abs(x) > Math.abs(b) + 1e-12 ? x : b), 0);
      return col.map((x) => (big < 0 ? -x : x) + 0);
    }),
  };
}

const term = (c: number, name: string, first: boolean) => {
  const mag = showQf(Math.abs(c));
  const body = `${mag === '1' ? '' : mag}${name}`;
  if (first) return c < 0 ? `−${body}` : body;
  return c < 0 ? ` − ${body}` : ` + ${body}`;
};

export function solveQuadForm(input: QfInput): QfResult {
  const { n, a } = input;
  const vars = VARS.slice(0, n);
  const scale = Math.max(...a.flat().map(Math.abs));
  const eig = jacobiEigenQf(a);
  const tol = 1e-9 * Math.max(1, scale);
  const eigen = eig.values.map((x) => (Math.abs(x) < tol ? 0 : x));
  const minors = [1, 2, 3].slice(0, n).map((k) => {
    const d = det(a.slice(0, k).map((r) => r.slice(0, k)));
    return Math.abs(d) < tol * Math.max(1, scale ** (k - 1)) ? 0 : d;
  });
  const pos = eigen.filter((x) => x > 0).length;
  const neg = eigen.filter((x) => x < 0).length;
  const rank = pos + neg;
  const nature: QfNature =
    rank === 0 ? 'zero' : pos === n ? 'positive definite' : neg === n ? 'negative definite' : neg === 0 ? 'positive semidefinite' : pos === 0 ? 'negative semidefinite' : 'indefinite';
  const D = minors.map((d, k) => `D${SUB[k]} = ${showQf(d)}`).join(', ');
  let sylvester: string;
  if (minors.every((d) => d > 0)) sylvester = `${D}: all positive, so the form is positive definite (Sylvester's test).`;
  else if (minors.every((d, k) => (k % 2 === 0 ? d < 0 : d > 0))) sylvester = `${D}: the signs alternate −, +${n === 3 ? ', −' : ''}, so the form is negative definite (Sylvester's test).`;
  else if (minors.every((d) => d !== 0)) sylvester = `${D}: no zero and neither pattern (all +, or −, + alternating), so the form is indefinite.`;
  else sylvester = `${D}: a leading minor is 0, so these minors alone cannot decide; the eigenvalues do.`;
  const ys = vars.map((_, k) => `y${SUB[k]}`);
  const nz = eigen.map((l, k) => ({ l, k })).filter((e) => e.l !== 0);
  const canonical = nz.length ? nz.map((e, i) => term(e.l, `${ys[e.k]}²`, i === 0)).join('') : '0';
  // The form as typed back, from the matrix.
  const parts: string[] = [];
  for (let i = 0; i < n; i++) if (a[i]![i]! !== 0) parts.push(term(a[i]![i]!, `${vars[i]}²`, !parts.length));
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (a[i]![j]! !== 0) parts.push(term(2 * a[i]![j]!, `${vars[i]}${vars[j]}`, !parts.length));
  const tr = a.reduce((s, r, i) => s + r[i]!, 0);
  const steps = [
    `Q = ${parts.join('')} = XᵀAX, where A holds the square coefficients on its diagonal and half of each product coefficient off it.`,
    `Characteristic equation |A − λI| = 0. Its roots, the eigenvalues, are ${eigen.map(showQf).join(', ')} (their sum ${showQf(eigen.reduce((s, x) => s + x, 0))} = trace ${showQf(tr)}; their product = |A| = ${showQf(det(a))}).`,
    `With X = PY (the columns of P are unit eigenvectors, so P is orthogonal) the form becomes the canonical form ${canonical}.`,
    `Rank r = ${rank} (nonzero eigenvalues), index p = ${pos} (positive ones), signature s = 2p − r = ${showQf(pos - neg)}.`,
    `Leading principal minors: ${sylvester}`,
    nature === 'zero'
      ? 'Every eigenvalue is 0.'
      : `Nature: ${nature}, because ${
          nature === 'positive definite'
            ? 'every eigenvalue is positive: Q > 0 for every X ≠ 0'
            : nature === 'negative definite'
              ? 'every eigenvalue is negative: Q < 0 for every X ≠ 0'
              : nature === 'positive semidefinite'
                ? 'the eigenvalues are ≥ 0 and at least one is 0: Q ≥ 0, and Q = 0 for some X ≠ 0'
                : nature === 'negative semidefinite'
                  ? 'the eigenvalues are ≤ 0 and at least one is 0: Q ≤ 0, and Q = 0 for some X ≠ 0'
                  : 'there are positive and negative eigenvalues: Q takes both signs'
        }.`,
  ];
  const answer = `The form is ${nature}: eigenvalues ${eigen.map(showQf).join(', ')}, canonical form ${canonical}, rank ${rank}, index ${pos}, signature ${showQf(pos - neg)}.`;
  return { input, vars, eigen, vectors: eig.vectors, minors, rank, index: pos, signature: pos - neg, nature, sylvester, canonical, steps, answer };
}

/** Q at a point, from the matrix. */
export function evalQuadForm(a: number[][], x: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) for (let j = 0; j < a.length; j++) s += a[i]![j]! * x[i]! * x[j]!;
  return s;
}
