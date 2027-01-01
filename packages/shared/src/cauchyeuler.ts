/**
 * The Cauchy–Euler (equidimensional) equation x²y″ + a·x·y′ + b·y = 0 for x > 0 with y(1) and y′(1).
 * Trying y = x^m gives m² + (a − 1)m + b = 0. Two real roots, one double root (a ln x factor) or a
 * complex pair α ± βi (cosine and sine of β ln x). Deterministic, no AI.
 */

export interface CauchyInput {
  a: number;
  b: number;
  y0: number;
  d0: number;
  /** Where to evaluate the solution. */
  x: number;
}

export type CauchyCase = 'real' | 'double' | 'complex';

export interface CauchyResult {
  input: CauchyInput;
  disc: number;
  kind: CauchyCase;
  /** real: m1 ≥ m2. double: both the same. complex: α and β. */
  p: number;
  q: number;
  c1: number;
  c2: number;
  general: string;
  particular: string;
  value: number;
  answer: string;
}

export const CAUCHY_EXAMPLES: { label: string; a: string; b: string; y0: string; d0: string; x: string }[] = [
  { label: 'Two real roots', a: '-2', b: '-4', y0: '1', d0: '1.5', x: '2' },
  { label: 'Double root', a: '-3', b: '4', y0: '1', d0: '0', x: '2' },
  { label: 'Complex roots', a: '1', b: '4', y0: '1', d0: '0', x: '20' },
  { label: 'Damped waves', a: '2', b: '9.25', y0: '1', d0: '1', x: '20' },
];

/** Four significant figures, with a real minus sign. */
export function fmtCauchy(v: number): string {
  if (Math.abs(v) < 1e-10) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCauchy(aText: string, bText: string, y0Text: string, d0Text: string, xText: string): { values?: CauchyInput; error?: string } {
  const num = (s: string) => {
    const t = s.trim().replace('−', '-');
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  };
  const [a, b, y0, d0, x] = [num(aText), num(bText), num(y0Text), num(d0Text), num(xText)];
  if (!(Math.abs(a) <= 20 && Math.abs(b) <= 100)) return { error: 'a is a number from −20 to 20 and b from −100 to 100.' };
  if (!(Math.abs(y0) <= 100 && Math.abs(d0) <= 100)) return { error: 'y(1) and y′(1) are numbers from −100 to 100.' };
  if (!(x >= 0.1 && x <= 50)) return { error: 'x is a number from 0.1 to 50. The equation has no ordinary solution through x = 0.' };
  return { values: { a, b, y0, d0, x } };
}

const power = (m: number) => (Math.abs(m) < 1e-10 ? '1' : Math.abs(m - 1) < 1e-10 ? 'x' : `x^${m < 0 ? `(${fmtCauchy(m)})` : fmtCauchy(m)}`);

export function cauchyAt(r: Pick<CauchyResult, 'kind' | 'p' | 'q' | 'c1' | 'c2'>, x: number): number {
  const L = Math.log(x);
  if (r.kind === 'real') return r.c1 * x ** r.p + r.c2 * x ** r.q;
  if (r.kind === 'double') return (r.c1 + r.c2 * L) * x ** r.p;
  return x ** r.p * (r.c1 * Math.cos(r.q * L) + r.c2 * Math.sin(r.q * L));
}

export function solveCauchy(input: CauchyInput): CauchyResult {
  const { a, b, y0, d0, x } = input;
  const half = (1 - a) / 2;
  const raw = (a - 1) ** 2 - 4 * b;
  const disc = Math.abs(raw) < 1e-9 ? 0 : raw;
  const kind: CauchyCase = disc > 0 ? 'real' : disc === 0 ? 'double' : 'complex';
  const root = Math.sqrt(Math.abs(disc)) / 2;
  let [p, q, c1, c2] = [half, half, y0, d0 - half * y0];
  const f = fmtCauchy;
  if (kind === 'real') {
    [p, q] = [half + root, half - root];
    c1 = (d0 - q * y0) / (p - q);
    c2 = y0 - c1;
  } else if (kind === 'complex') {
    q = root;
    c2 = (d0 - half * y0) / root;
  }
  // "3x^2 − 0.5x" style sums, leaving out zero terms and factors of 1.
  const sum = (terms: [number, string][]) => {
    const kept = terms.filter(([k]) => Math.abs(k) >= 1e-10);
    if (!kept.length) return '0';
    return kept
      .map(([k, t], i) => {
        const size = Math.abs(k);
        const body = t === '1' ? f(size) : Math.abs(size - 1) < 1e-10 ? t : `${f(size)}${/^[a-z]/.test(t) ? '·' : ' '}${t}`;
        return i === 0 ? (k < 0 ? `−${body}` : body) : `${k < 0 ? ' − ' : ' + '}${body}`;
      })
      .join('');
  };
  const lead = power(p) === '1' ? '' : `${power(p)}·`;
  const wrap = (inner: string) => (inner === '0' ? '0' : lead ? `${lead}(${inner})` : inner);
  const times = (m: number) => (power(m) === '1' ? '' : `·${power(m)}`);
  const angle = `${Math.abs(q - 1) < 1e-10 ? '' : `${f(q)} `}ln x`;
  const general = `y = ${kind === 'real' ? `C₁${times(p)} + C₂${times(q)}` : wrap(kind === 'double' ? 'C₁ + C₂·ln x' : `C₁·cos(${angle}) + C₂·sin(${angle})`)}`;
  const particular = `y = ${
    kind === 'real'
      ? sum([[c1, power(p)], [c2, power(q)]])
      : kind === 'double'
        ? wrap(sum([[c1, '1'], [c2, 'ln x']]))
        : wrap(sum([[c1, `cos(${angle})`], [c2, `sin(${angle})`]]))
  }`;
  const value = cauchyAt({ kind, p, q, c1, c2 }, x);
  return { input, disc, kind, p, q, c1, c2, general, particular, value, answer: `${particular}, so y(${f(x)}) = ${f(value)}.` };
}
