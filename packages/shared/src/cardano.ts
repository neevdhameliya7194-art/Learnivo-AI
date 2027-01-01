/**
 * Cubic equations by Cardano's method: ax³ + bx² + cx + d = 0, x = t − b/3a gives t³ + pt + q = 0.
 * R = (q/2)² + (p/3)³ decides: R > 0 one real root, R = 0 a repeated root, R < 0 three real roots,
 * found with a cosine. The sign of R comes from whole numbers, so it is exact. Deterministic, no AI.
 */

export interface CardanoInput {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface CardanoResult {
  input: CardanoInput;
  p: number;
  q: number;
  shift: number;
  /** (q/2)² + (p/3)³ */
  R: number;
  kind: 'one' | 'repeated' | 'three';
  /** Real roots, smallest first. A repeated root is listed as often as it counts. */
  real: number[];
  /** The complex pair re ± im·i. */
  pair: { re: number; im: number } | null;
  steps: string[];
  answer: string;
}

export const CARDANO_EXAMPLES: { label: string; a: string; b: string; c: string; d: string }[] = [
  { label: 'One real root', a: '1', b: '0', c: '6', d: '-20' },
  { label: 'Three real roots', a: '1', b: '-6', c: '11', d: '-6' },
  { label: 'Repeated root', a: '1', b: '0', c: '-3', d: '2' },
];

export function fmtCardano(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** x³ − 6x² + 11x − 6 */
export function cardanoText(f: CardanoInput): string {
  const parts = ([[f.a, 'x³'], [f.b, 'x²'], [f.c, 'x'], [f.d, '']] as const).filter(([k]) => k !== 0);
  return parts.map(([k, x], i) => `${i ? (k < 0 ? ' − ' : ' + ') : k < 0 ? '−' : ''}${Math.abs(k) === 1 && x ? '' : Math.abs(k)}${x}`).join('');
}

export function parseCardano(t: { a: string; b: string; c: string; d: string }): { values?: CardanoInput; error?: string } {
  const v = [t.a, t.b, t.c, t.d].map((s) => (/^[-−]?\d+$/.test(s.trim()) ? Number(s.trim().replace('−', '-')) + 0 : NaN));
  const bad = v.findIndex((n) => !(Math.abs(n) <= 100));
  if (bad >= 0) return { error: `${'abcd'[bad]} is a whole number from −100 to 100.` };
  if (v[0] === 0) return { error: 'a cannot be 0: without x³ the equation is not a cubic.' };
  return { values: { a: v[0]!, b: v[1]!, c: v[2]!, d: v[3]! } };
}

export function solveCardano(input: CardanoInput): CardanoResult {
  const { a, b, c, d } = input;
  const f = fmtCardano;
  const shift = -b / (3 * a);
  const p = (3 * a * c - b * b) / (3 * a * a);
  const q = (2 * b ** 3 - 9 * a * b * c + 27 * a * a * d) / (27 * a ** 3);
  // Whole numbers below 2^53, so this sign is exact. R = −disc ÷ (108a⁴).
  const disc = 18 * a * b * c * d - 4 * b ** 3 * d + b * b * c * c - 4 * a * c ** 3 - 27 * a * a * d * d;
  const R = disc === 0 ? 0 : -disc / (108 * a ** 4);
  const steps = [b === 0 ? `${a === 1 ? '' : `Divide by ${f(a)}. `}There is no x² term, so t = x.` : `Put x = t ${shift < 0 ? '−' : '+'} ${f(Math.abs(shift))} to remove the x² term.`, `t³ + pt + q = 0 with p = ${f(p)} and q = ${f(q)}.`, `R = (q/2)² + (p/3)³ = ${f(R)}.`];
  let kind: CardanoResult['kind'];
  let real: number[];
  let pair: CardanoResult['pair'] = null;
  if (disc < 0) {
    kind = 'one';
    const s = Math.sqrt(R);
    // Take the cube root that does not cancel; the other one follows from u·v = −p/3.
    const big = q > 0 ? -q / 2 - s : -q / 2 + s;
    const u = Math.cbrt(big);
    const w = -p / (3 * u);
    real = [u + w + shift];
    pair = { re: -(u + w) / 2 + shift, im: (Math.abs(u - w) * Math.sqrt(3)) / 2 };
    steps.push(`R > 0: one real root. u = ∛(${f(big)}) = ${f(u)} and v = −p/(3u) = ${f(w)}.`, `t = u + v = ${f(u + w)}, so x = ${f(real[0]!)}.`);
  } else if (disc === 0) {
    kind = 'repeated';
    const m = Math.cbrt(-q / 2);
    real = [2 * m + shift, -m + shift, -m + shift].sort((x, y) => x - y);
    steps.push(`R = 0: a repeated root. m = ∛(−q/2) = ${f(m)}.`, `t = 2m = ${f(2 * m)} once and t = −m = ${f(-m)} twice.`);
  } else {
    kind = 'three';
    const m = 2 * Math.sqrt(-p / 3);
    const angle = Math.acos(Math.max(-1, Math.min(1, (3 * q) / (p * m)))) / 3;
    const ts = [0, 1, 2].map((k) => m * Math.cos(angle - (2 * Math.PI * k) / 3));
    real = ts.map((t) => t + shift).sort((x, y) => x - y);
    steps.push(`R < 0: three real roots. m = 2√(−p/3) = ${f(m)} and θ = ⅓ cos⁻¹(3q/(pm)) = ${f((angle * 180) / Math.PI)}°.`, `t = m cos(θ − 120°k) for k = 0, 1, 2: ${ts.map(f).join(', ')}.`);
  }
  const answer =
    kind === 'one'
      ? `One real root: x = ${f(real[0]!)}. The other two are ${pair!.re === 0 || Math.abs(pair!.re) < 1e-9 ? '' : `${f(pair!.re)} `}± ${f(pair!.im)}i.`
      : kind === 'three'
        ? `Three real roots: x = ${f(real[0]!)}, ${f(real[1]!)} and ${f(real[2]!)}.`
        : Math.abs(p) < 1e-12
          ? `x = ${f(real[0]!)}, three times over.`
          : `x = ${f(real[1]!)} counts twice, and x = ${f(Math.abs(real[0]! - real[1]!) < 1e-9 ? real[2]! : real[0]!)} once.`;
  return { input, p, q, shift, R, kind, real, pair, steps, answer };
}
