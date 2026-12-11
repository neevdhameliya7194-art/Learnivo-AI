/**
 * Two discrete random variables from their joint probability table: the marginal
 * distributions (row and column sums), the means, E[XY], covariance, variances, the
 * correlation coefficient, the independence check p(x, y) = p_X(x)·p_Y(y) for every cell,
 * and the conditional distribution of Y given one value of X. Deterministic, no AI.
 */

export const JOINT_LIMITS = { minValues: 2, maxValues: 5 } as const;

export interface JointInput {
  xs: number[];
  ys: number[];
  /** p[i][j] = P(X = xs[i], Y = ys[j]). */
  p: number[][];
  /** Index into xs for the conditional distribution of Y given X = xs[given]. */
  given: number;
}

export interface JointResult {
  input: JointInput;
  px: number[];
  py: number[];
  ex: number;
  ey: number;
  exy: number;
  cov: number;
  varX: number;
  varY: number;
  /** null when a variance is 0. */
  rho: number | null;
  independent: boolean;
  /** The first cell (row, column) where p(x, y) ≠ p_X(x)·p_Y(y), or null. */
  breaks: { i: number; j: number } | null;
  /** P(Y = y | X = xs[given]) for every y; null when p_X(given) = 0. */
  conditional: number[] | null;
  /** E[Y | X = xs[given]]; null when p_X(given) = 0. */
  condMean: number | null;
  answer: string;
  lines: string[];
}

/** Four significant figures, "−" for negatives. */
export const showJoint = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const text = String(Number(Math.abs(x).toPrecision(4)));
  return x < 0 ? `−${text}` : text;
};

const readNumber = (raw: string): number => {
  const t = raw.replace(/−/g, '-');
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return Number(t);
  const f = /^(-?\d+)\/(\d+)$/.exec(t);
  if (f && Number(f[2]) !== 0) return Number(f[1]) / Number(f[2]);
  return NaN;
};

const split = (text: string) => text.split(/[\s,]+/).filter(Boolean);

function readValues(text: string, name: 'X' | 'Y'): { values?: number[]; error?: string } {
  const parts = split(text);
  if (parts.length === 0) return { error: `Type the values ${name} can take, such as ${name === 'X' ? '0 1 2' : '0 1'}.` };
  if (parts.length < JOINT_LIMITS.minValues || parts.length > JOINT_LIMITS.maxValues) return { error: `Give ${name} ${JOINT_LIMITS.minValues} to ${JOINT_LIMITS.maxValues} values.` };
  const out: number[] = [];
  for (const v of parts) {
    const x = readNumber(v);
    if (Number.isNaN(x) || Math.abs(x) > 1e6) return { error: `"${v}" is not a value of ${name}: use numbers such as 2, −1 or 0.5.` };
    if (out.some((y) => Math.abs(y - x) < 1e-12)) return { error: `The value ${v} of ${name} is listed twice: give each value once.` };
    out.push(x);
  }
  return { values: out };
}

export function parseJoint(xText: string, yText: string, tableText: string, givenText: string): { values?: JointInput; error?: string } {
  const X = readValues(xText, 'X');
  if (!X.values) return { error: X.error };
  const Y = readValues(yText, 'Y');
  if (!Y.values) return { error: Y.error };
  const xs = X.values;
  const ys = Y.values;
  const rows = tableText
    .split(/[;\n]+/)
    .map((r) => r.trim())
    .filter(Boolean);
  if (rows.length !== xs.length) return { error: `The table needs ${xs.length} rows, one for each value of X, separated by semicolons; it has ${rows.length}.` };
  const p: number[][] = [];
  for (const [i, row] of rows.entries()) {
    const cells = split(row);
    if (cells.length !== ys.length) return { error: `Row ${i + 1} (X = ${showJoint(xs[i]!)}) needs ${ys.length} probabilities, one for each value of Y; it has ${cells.length}.` };
    const out: number[] = [];
    for (const q of cells) {
      const v = readNumber(q);
      if (Number.isNaN(v) || v < 0 || v > 1) return { error: `"${q}" is not a probability: use a number from 0 to 1, or a fraction such as 1/8.` };
      out.push(v);
    }
    p.push(out);
  }
  const total = p.flat().reduce((s, v) => s + v, 0);
  if (Math.abs(total - 1) > 1e-6) return { error: `The probabilities add up to ${showJoint(total)}, not 1.` };
  const g = readNumber(givenText.trim());
  const given = xs.findIndex((x) => Math.abs(x - g) < 1e-12);
  if (givenText.trim() === '' || Number.isNaN(g) || given === -1) return { error: `For the conditional distribution, pick one of the values of X: ${xs.map(showJoint).join(', ')}.` };
  return { values: { xs, ys, p, given } };
}

export function solveJoint(input: JointInput): JointResult {
  const { xs, ys, p, given } = input;
  const s = showJoint;
  const paren = (v: number) => (v < 0 ? `(${s(v)})` : s(v));
  const px = p.map((row) => row.reduce((t, v) => t + v, 0));
  const py = ys.map((_, j) => p.reduce((t, row) => t + row[j]!, 0));
  const ex = xs.reduce((t, x, i) => t + x * px[i]!, 0);
  const ey = ys.reduce((t, y, j) => t + y * py[j]!, 0);
  const ex2 = xs.reduce((t, x, i) => t + x * x * px[i]!, 0);
  const ey2 = ys.reduce((t, y, j) => t + y * y * py[j]!, 0);
  const terms: { x: number; y: number; v: number }[] = [];
  let exy = 0;
  for (const [i, x] of xs.entries())
    for (const [j, y] of ys.entries()) {
      const v = p[i]![j]!;
      exy += x * y * v;
      if (Math.abs(x * y * v) > 1e-15) terms.push({ x, y, v });
    }
  const cov = exy - ex * ey;
  const varX = Math.max(ex2 - ex * ex, 0);
  const varY = Math.max(ey2 - ey * ey, 0);
  const rho = varX > 1e-12 && varY > 1e-12 ? Math.max(-1, Math.min(1, cov / Math.sqrt(varX * varY))) : null;
  let breaks: { i: number; j: number } | null = null;
  outer: for (let i = 0; i < xs.length; i++)
    for (let j = 0; j < ys.length; j++)
      if (Math.abs(p[i]![j]! - px[i]! * py[j]!) > 1e-9) {
        breaks = { i, j };
        break outer;
      }
  const independent = breaks === null;
  const pg = px[given]!;
  const conditional = pg > 1e-12 ? p[given]!.map((v) => v / pg) : null;
  const condMean = conditional ? ys.reduce((t, y, j) => t + y * conditional[j]!, 0) : null;
  const xg = xs[given]!;

  const lines = [
    `Check: the ${xs.length * ys.length} probabilities add up to 1 and none is negative, so this is a valid joint distribution.`,
    `Marginal of X (add each row): ${xs.map((x, i) => `p_X(${s(x)}) = ${s(px[i]!)}`).join(', ')}`,
    `Marginal of Y (add each column): ${ys.map((y, j) => `p_Y(${s(y)}) = ${s(py[j]!)}`).join(', ')}`,
    `E[X] = Σ x·p_X(x) = ${s(ex)}; E[Y] = Σ y·p_Y(y) = ${s(ey)}`,
    terms.length
      ? `E[XY] = Σ x·y·p(x, y) = ${terms.map((t) => `${paren(t.x)}·${paren(t.y)}·${s(t.v)}`).join(' + ')} = ${s(exy)}`
      : 'E[XY] = Σ x·y·p(x, y) = 0: every term has x = 0, y = 0 or p(x, y) = 0.',
    `Cov(X, Y) = E[XY] − E[X]·E[Y] = ${s(exy)} − ${paren(ex)} × ${paren(ey)} = ${s(cov)}`,
    `Var(X) = E[X²] − (E[X])² = ${s(ex2)} − ${paren(ex)}² = ${s(varX)}; Var(Y) = ${s(ey2)} − ${paren(ey)}² = ${s(varY)}`,
    rho === null
      ? 'ρ is not defined: one of the variables never changes (its variance is 0).'
      : `ρ = Cov(X, Y) / (σX·σY) = ${s(cov)} / (${s(Math.sqrt(varX))} × ${s(Math.sqrt(varY))}) = ${s(rho)}`,
    breaks
      ? `Not independent: p(${s(xs[breaks.i]!)}, ${s(ys[breaks.j]!)}) = ${s(p[breaks.i]![breaks.j]!)} but p_X(${s(xs[breaks.i]!)})·p_Y(${s(ys[breaks.j]!)}) = ${s(px[breaks.i]!)} × ${s(py[breaks.j]!)} = ${s(px[breaks.i]! * py[breaks.j]!)}.`
      : 'Independent: every cell equals p_X(x)·p_Y(y), so knowing X tells you nothing about Y (and the covariance is 0).',
    conditional
      ? `Given X = ${s(xg)}: divide that row by p_X(${s(xg)}) = ${s(pg)}: ${ys.map((y, j) => `P(Y = ${s(y)} | X = ${s(xg)}) = ${s(conditional[j]!)}`).join(', ')}; E[Y | X = ${s(xg)}] = ${s(condMean!)}`
      : `Given X = ${s(xg)}: not defined, because p_X(${s(xg)}) = 0.`,
  ];
  const answer = `Cov(X, Y) = ${s(cov)}, ρ = ${rho === null ? 'not defined' : s(rho)}; X and Y are ${independent ? 'independent' : 'not independent'}.`;
  return { input, px, py, ex, ey, exy, cov, varX, varY, rho, independent, breaks, conditional, condMean, answer, lines };
}
