/**
 * Signals and control: the Routh–Hurwitz stability test (with both special cases), polynomial
 * roots as a cross-check, and discrete-time convolution. Deterministic, no AI.
 */

export const SIGNAL_LIMITS = { maxDegree: 10, maxSamples: 16, maxValue: 1e6 } as const;

const tidy = (v: number) => {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r).replace('-', '−');
};

/** Coefficients from the highest power down: "1 6 11 6" or "1, 6, 11, 6". */
export function parseCoefficients(text: string): { coeffs?: number[]; error?: string } {
  const parts = text.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Type the coefficients from the highest power down, such as 1 6 11 6 for s³ + 6s² + 11s + 6.' };
  if (parts.length > SIGNAL_LIMITS.maxDegree + 1) return { error: `Use a polynomial of degree ${SIGNAL_LIMITS.maxDegree} or less.` };
  const coeffs: number[] = [];
  for (const p of parts) {
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `"${p}" is not a number.` };
    const v = Number(p);
    if (Math.abs(v) > SIGNAL_LIMITS.maxValue) return { error: `Coefficients must be between −${SIGNAL_LIMITS.maxValue} and ${SIGNAL_LIMITS.maxValue}.` };
    coeffs.push(v);
  }
  if (coeffs[0] === 0) return { error: 'The first coefficient (the highest power) cannot be 0.' };
  return { coeffs };
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const power = (n: number) => (n === 0 ? '' : n === 1 ? 's' : `s${[...String(n)].map((d) => SUP[d]).join('')}`);

/** "s³ + 6s² + 11s + 6" from coefficients for the given powers. */
export function showPoly(coeffs: readonly number[], powers?: readonly number[]): string {
  const n = coeffs.length - 1;
  const terms: string[] = [];
  coeffs.forEach((c, i) => {
    if (Math.abs(c) < 1e-12) return;
    const p = powers ? powers[i]! : n - i;
    const mag = Math.abs(c);
    const body = `${p > 0 && Math.abs(mag - 1) < 1e-12 ? '' : tidy(mag)}${power(p)}`;
    terms.push(terms.length ? `${c < 0 ? '−' : '+'} ${body}` : `${c < 0 ? '−' : ''}${body}`);
  });
  return terms.length ? terms.join(' ') : '0';
}

export interface RouthRow {
  /** The power of s this row belongs to. */
  power: number;
  cells: string[];
  /** First-column value used for the sign count. */
  first: number;
  note?: string;
}

export interface RouthResult {
  polynomial: string;
  rows: RouthRow[];
  /** Sign changes in the first column = roots in the right half-plane. */
  signChanges: number;
  verdict: 'stable' | 'unstable' | 'marginal';
  message: string;
  auxiliary: string | null;
  notes: string[];
  /** Roots found numerically, as a cross-check. */
  roots: { re: number; im: number }[];
  rootsText: string[];
}

const EPS = 1e-7;

export function routh(coeffsIn: readonly number[]): RouthResult {
  // A leading negative sign does not change the roots.
  const coeffs = coeffsIn[0]! < 0 ? coeffsIn.map((c) => -c) : [...coeffsIn];
  const n = coeffs.length - 1;
  const width = Math.floor(n / 2) + 1;
  const pad = (r: number[]) => Array.from({ length: width }, (_, i) => r[i] ?? 0);
  const table: number[][] = [pad(coeffs.filter((_, i) => i % 2 === 0)), pad(coeffs.filter((_, i) => i % 2 === 1))];
  const rowNotes: Record<number, string> = {};
  const epsCells = new Set<string>();
  const notes: string[] = [];
  let auxiliary: string | null = null;
  let zeroRow = false;
  const isZero = (v: number) => Math.abs(v) < 1e-9;

  const fixRow = (i: number) => {
    const row = table[i]!;
    const p = n - i;
    if (row.every(isZero)) {
      if (i === 0) return;
      // Auxiliary polynomial from the row above, which belongs to power p + 1.
      const above = table[i - 1]!;
      const powers = above.map((_, k) => p + 1 - 2 * k);
      const kept = above.map((c, k) => (powers[k]! >= 0 ? c : 0));
      auxiliary = `${showPoly(kept.filter((_, k) => powers[k]! >= 0), powers.filter((q) => q >= 0))} = 0`;
      table[i] = pad(kept.map((c, k) => (powers[k]! > 0 ? c * powers[k]! : 0)));
      zeroRow = true;
      rowNotes[i] = `This row was all zeros. It is replaced by the derivative of the auxiliary polynomial ${auxiliary.replace(' = 0', '')} from the row above.`;
      // A derivative that is itself zero in the first column falls through to the ε case.
      if (isZero(table[i]![0]!) && !table[i]!.every(isZero)) fixRow(i);
      else if (table[i]!.every(isZero)) {
        table[i]![0] = EPS;
        epsCells.add(`${i},0`);
      }
    } else if (isZero(row[0]!)) {
      row[0] = EPS;
      epsCells.add(`${i},0`);
      rowNotes[i] = 'The first element was 0 while the rest of the row was not, so it is replaced by a small positive number ε.';
    }
  };
  fixRow(1);
  for (let i = 2; i <= n; i++) {
    const a = table[i - 2]!;
    const b = table[i - 1]!;
    table.push(pad(Array.from({ length: width - 1 }, (_, k) => (b[0]! * a[k + 1]! - a[0]! * b[k + 1]!) / b[0]!)));
    fixRow(i);
  }

  const usedEps = epsCells.size > 0;
  const show = (v: number, i: number, k: number) => {
    if (epsCells.has(`${i},${k}`)) return 'ε';
    if (usedEps && Math.abs(v) > 1e4) return v > 0 ? '+∞' : '−∞';
    return tidy(Math.abs(v) < 1e-5 ? 0 : v);
  };
  const rows: RouthRow[] = table.slice(0, n + 1).map((r, i) => ({ power: n - i, cells: r.map((v, k) => show(v, i, k)), first: r[0]!, note: rowNotes[i] }));
  let signChanges = 0;
  for (let i = 1; i < rows.length; i++) if (rows[i - 1]!.first * rows[i]!.first < 0) signChanges++;
  if (usedEps) notes.push('ε is a very small positive number. +∞ and −∞ mark elements that grow without limit as ε → 0; only their signs matter.');
  if (coeffs.some((c) => c <= 0)) notes.push('A coefficient is zero or negative, so the necessary condition (all coefficients present and of the same sign) already fails: the system cannot be stable.');

  const roots = polyRoots(coeffs);
  const verdict: RouthResult['verdict'] = signChanges > 0 ? 'unstable' : zeroRow ? 'marginal' : 'stable';
  const plural = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const message =
    verdict === 'stable'
      ? 'Stable: the first column has no sign change, so every root is in the left half-plane.'
      : verdict === 'unstable'
        ? `Unstable: the first column changes sign ${signChanges === 1 ? 'once' : `${signChanges} times`}, so ${plural(signChanges, 'root')} ${signChanges === 1 ? 'is' : 'are'} in the right half-plane.`
        : 'Marginally stable at best: there is no sign change, but a row of zeros means roots on the imaginary axis (the roots of the auxiliary polynomial). If any of them is repeated the system is unstable.';
  const rootsText = roots.map((z) => (Math.abs(z.im) < 1e-6 ? tidy(z.re) : `${tidy(z.re)} ${z.im < 0 ? '−' : '+'} ${tidy(Math.abs(z.im))}j`));
  return { polynomial: `${showPoly(coeffs)} = 0`, rows, signChanges, verdict, message, auxiliary, notes, roots, rootsText };
}

/** All roots of a polynomial (highest power first) by the Durand–Kerner iteration. */
export function polyRoots(coeffs: readonly number[]): { re: number; im: number }[] {
  const a = coeffs.map((c) => c / coeffs[0]!);
  const n = a.length - 1;
  if (n < 1) return [];
  const bound = 1 + Math.max(...a.slice(1).map(Math.abs));
  let z = Array.from({ length: n }, (_, k) => {
    const ang = (2 * Math.PI * k) / n + 0.4;
    return { re: bound * 0.6 * Math.cos(ang), im: bound * 0.6 * Math.sin(ang) };
  });
  const mul = (p: { re: number; im: number }, q: { re: number; im: number }) => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re });
  for (let iter = 0; iter < 600; iter++) {
    let moved = 0;
    z = z.map((zi, i) => {
      let num = { re: 1, im: 0 };
      for (let k = 1; k <= n; k++) {
        num = mul(num, zi);
        num.re += a[k]!;
      }
      let den = { re: 1, im: 0 };
      z.forEach((zj, j) => {
        if (j !== i) den = mul(den, { re: zi.re - zj.re, im: zi.im - zj.im });
      });
      const d = den.re * den.re + den.im * den.im || 1e-300;
      const step = { re: (num.re * den.re + num.im * den.im) / d, im: (num.im * den.re - num.re * den.im) / d };
      moved = Math.max(moved, Math.hypot(step.re, step.im));
      return { re: zi.re - step.re, im: zi.im - step.im };
    });
    if (moved < 1e-13) break;
  }
  return z
    .map((r) => ({ re: Math.abs(r.re) < 1e-9 ? 0 : r.re, im: Math.abs(r.im) < 1e-9 ? 0 : r.im }))
    .sort((p, q) => q.re - p.re || q.im - p.im);
}

// ---------- Discrete-time convolution ----------

/** Samples separated by spaces or commas. */
export function parseSequence(text: string, name: string): { values?: number[]; error?: string } {
  const parts = text.replace(/[−–]/g, '-').replace(/[[\]{}()]/g, ' ').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: `Type the samples of ${name}, separated by spaces or commas.` };
  if (parts.length > SIGNAL_LIMITS.maxSamples) return { error: `Use at most ${SIGNAL_LIMITS.maxSamples} samples in ${name}.` };
  const values: number[] = [];
  for (const p of parts) {
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `"${p}" in ${name} is not a number.` };
    values.push(Number(p));
  }
  return { values };
}

export interface ConvolutionResult {
  y: number[];
  /** Index n of the first sample of y. */
  start: number;
  end: number;
  /** One line per output sample: the products that are added. */
  steps: string[];
  /** The multiplication table: rows are samples of h, columns samples of x. */
  table: string[][];
  sequence: string;
  checks: string[];
}

/** y[n] = Σ x[k] h[n − k]. `xStart` and `hStart` are the indices of the first samples. */
export function convolve(x: readonly number[], xStart: number, h: readonly number[], hStart: number): ConvolutionResult {
  const y = Array.from({ length: x.length + h.length - 1 }, () => 0);
  const terms: string[][] = y.map(() => []);
  x.forEach((xv, i) =>
    h.forEach((hv, j) => {
      y[i + j] = y[i + j]! + xv * hv;
      terms[i + j]!.push(`${tidy(xv)}×${tidy(hv)}`);
    }),
  );
  const start = xStart + hStart;
  const end = start + y.length - 1;
  const clean = y.map((v) => Math.round(v * 1e9) / 1e9);
  const sum = (a: readonly number[]) => a.reduce((p, q) => p + q, 0);
  return {
    y: clean,
    start,
    end,
    steps: clean.map((v, i) => `y[${tidy(start + i)}] = ${terms[i]!.join(' + ')} = ${tidy(v)}`),
    table: [['', ...x.map((v) => tidy(v))], ...h.map((hv) => [tidy(hv), ...x.map((xv) => tidy(xv * hv))])],
    sequence: `{${clean.map((v, i) => (start + i === 0 ? `${tidy(v)}↑` : tidy(v))).join(', ')}}`,
    checks: [
      `Length = ${x.length} + ${h.length} − 1 = ${clean.length} samples, from n = ${tidy(start)} to n = ${tidy(end)}.`,
      `Check: sum of y = ${tidy(sum(clean))}, which equals (sum of x) × (sum of h) = ${tidy(sum(x))} × ${tidy(sum(h))}.`,
    ],
  };
}
