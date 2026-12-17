/**
 * Jury stability test for a discrete-time characteristic polynomial
 *   P(z) = aₙzⁿ + aₙ₋₁zⁿ⁻¹ + … + a₁z + a₀   (aₙ > 0).
 * Every root lies strictly inside the unit circle (the sampled system is stable) exactly when
 *   1. P(1) > 0
 *   2. (−1)ⁿ·P(−1) > 0
 *   3. |a₀| < aₙ
 *   4. in the Jury table, |first| > |last| for every derived row, down to the row of three.
 * Each derived row comes from the one above: bₖ = a₀·aₖ − aₙ·aₙ₋ₖ (k = 0 … n − 1), and so on.
 * The roots are also found numerically (Durand–Kerner) as an independent check. Deterministic, no AI.
 */

export const JURY_LIMITS = { minCoeffs: 2, maxCoeffs: 7, maxAbs: 1000 } as const;

export interface JuryInput {
  /** Coefficients from the highest power of z down to the constant. */
  coeffs: number[];
}

export interface JuryCondition {
  label: string;
  detail: string;
  ok: boolean;
}

export interface JuryRoot {
  re: number;
  im: number;
  mag: number;
}

export interface JuryResult {
  input: JuryInput;
  degree: number;
  /** True when the leading coefficient was negative and every coefficient was multiplied by −1. */
  flipped: boolean;
  /** Coefficients in ascending powers, a₀ … aₙ, after making aₙ positive. */
  a: number[];
  poly: string;
  /** The Jury table rows: each row is followed by its reverse, except the last row of three. */
  table: { name: string; values: number[] }[];
  conditions: JuryCondition[];
  stable: boolean;
  /** 1-based number of the first failing condition, or null. */
  firstFail: number | null;
  roots: JuryRoot[];
  maxMag: number;
  answer: string;
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sub = (k: number) => String(k).split('').map((d) => SUB[Number(d)]).join('');
const sup = (k: number) => String(k).split('').map((d) => SUP[Number(d)]).join('');
const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** Four significant figures, "−" for negatives. */
export function showJury(x: number): string {
  if (Math.abs(x) < 5e-12) return '0';
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${Math.abs(v)}` : String(v);
}

/** P(z) written from the highest power, e.g. "z³ − 1.3z² − 0.08z + 0.24". */
export function juryPoly(ascending: number[]): string {
  const n = ascending.length - 1;
  const parts: string[] = [];
  for (let k = n; k >= 0; k--) {
    const c = ascending[k]!;
    if (Math.abs(c) < 5e-12) continue;
    const mag = Math.abs(c);
    const body = k === 0 ? showJury(mag) : `${Math.abs(mag - 1) < 5e-12 ? '' : showJury(mag)}z${k === 1 ? '' : sup(k)}`;
    if (!parts.length) parts.push(c < 0 ? `−${body}` : body);
    else parts.push(`${c < 0 ? '−' : '+'} ${body}`);
  }
  return parts.join(' ') || '0';
}

export function parseJury(text: string): { values?: JuryInput; error?: string } {
  const tokens = text
    .replace(/−/g, '-')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the coefficients of P(z) from the highest power down, such as 1 −1.3 −0.08 0.24.' };
  const coeffs: number[] = [];
  for (const t of tokens) {
    const v = Number(t);
    if (!Number.isFinite(v) || !/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return { error: `"${t}" is not a number.` };
    if (Math.abs(v) > JURY_LIMITS.maxAbs) return { error: `Keep each coefficient between −${JURY_LIMITS.maxAbs} and ${JURY_LIMITS.maxAbs}.` };
    coeffs.push(v === 0 ? 0 : v);
  }
  if (coeffs.length < JURY_LIMITS.minCoeffs || coeffs.length > JURY_LIMITS.maxCoeffs) return { error: `Give ${JURY_LIMITS.minCoeffs} to ${JURY_LIMITS.maxCoeffs} coefficients (a polynomial of degree 1 to ${JURY_LIMITS.maxCoeffs - 1}).` };
  if (coeffs[0] === 0) return { error: 'The first coefficient (of the highest power of z) cannot be 0.' };
  return { values: { coeffs } };
}

/** Roots of a polynomial (ascending coefficients) by the Durand–Kerner iteration. */
function polyRoots(ascending: number[]): JuryRoot[] {
  const n = ascending.length - 1;
  const lead = ascending[n]!;
  const m = ascending.map((c) => c / lead); // monic
  const evalP = (re: number, im: number): [number, number] => {
    let pr = 0;
    let pi = 0;
    for (let k = n; k >= 0; k--) {
      const nr = pr * re - pi * im + m[k]!;
      pi = pr * im + pi * re;
      pr = nr;
    }
    return [pr, pi];
  };
  const zs: [number, number][] = [];
  let wr = 1;
  let wi = 0;
  for (let k = 0; k < n; k++) {
    zs.push([wr, wi]);
    const nr = wr * 0.4 - wi * 0.9;
    wi = wr * 0.9 + wi * 0.4;
    wr = nr;
  }
  for (let it = 0; it < 2000; it++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      const [zr, zi] = zs[i]!;
      const [pr, pi] = evalP(zr, zi);
      let dr = 1;
      let di = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const ar = zr - zs[j]![0];
        const ai = zi - zs[j]![1];
        const nr = dr * ar - di * ai;
        di = dr * ai + di * ar;
        dr = nr;
      }
      const den = dr * dr + di * di || 1e-300;
      const qr = (pr * dr + pi * di) / den;
      const qi = (pi * dr - pr * di) / den;
      zs[i] = [zr - qr, zi - qi];
      moved = Math.max(moved, Math.hypot(qr, qi));
    }
    if (moved < 1e-14) break;
  }
  return zs
    .map(([re, im]) => {
      const cleanIm = Math.abs(im) < 1e-7 * Math.max(1, Math.abs(re)) ? 0 : im;
      return { re, im: cleanIm, mag: Math.hypot(re, cleanIm) };
    })
    .sort((x, y) => Number(y.mag.toPrecision(9)) - Number(x.mag.toPrecision(9)) || y.re - x.re || y.im - x.im);
}

export function showJuryRoot(z: JuryRoot): string {
  if (z.im === 0) return showJury(z.re);
  const re = Math.abs(z.re) < 5e-12 ? '' : showJury(z.re);
  const im = `${showJury(Math.abs(z.im))}j`;
  if (!re) return z.im < 0 ? `−${im}` : im;
  return `${re} ${z.im < 0 ? '−' : '+'} ${im}`;
}

export function solveJury(input: JuryInput): JuryResult {
  const flipped = input.coeffs[0]! < 0;
  const desc = input.coeffs.map((c) => (flipped ? -c : c) || 0);
  const a = [...desc].reverse();
  const n = a.length - 1;
  const at = (x: number) => a.reduce((s, c, k) => s + c * x ** k, 0);
  const p1 = at(1);
  const pm1 = at(-1) * (n % 2 === 0 ? 1 : -1);
  const conditions: JuryCondition[] = [
    { label: 'P(1) > 0', detail: `P(1) = ${showJury(p1)}`, ok: p1 > 1e-12 },
    { label: `(−1)${sup(n)}·P(−1) > 0`, detail: `(−1)${sup(n)}·P(−1) = ${showJury(pm1)}`, ok: pm1 > 1e-12 },
    { label: `|a${sub(0)}| < a${sub(n)}`, detail: `|${showJury(a[0]!)}| = ${showJury(Math.abs(a[0]!))} against ${showJury(a[n]!)}`, ok: Math.abs(a[0]!) < a[n]! - 1e-12 },
  ];
  const table: { name: string; values: number[] }[] = [];
  let row = a.slice();
  let level = 0;
  while (row.length >= 3) {
    const L = LETTERS[level]!;
    table.push({ name: `${L} (z⁰ … z${sup(row.length - 1)})`, values: row.slice() });
    if (row.length === 3 && level > 0) break;
    table.push({ name: `${L} reversed`, values: row.slice().reverse() });
    if (row.length === 3) break;
    const m = row.length - 1;
    const next: number[] = [];
    for (let k = 0; k < m; k++) next.push(row[0]! * row[k]! - row[m]! * row[m - k]!);
    level++;
    const NL = LETTERS[level]!;
    const first = next[0]!;
    const last = next[next.length - 1]!;
    if (next.length >= 3)
      conditions.push({
        label: `|${NL}${sub(0)}| > |${NL}${sub(next.length - 1)}|`,
        detail: `${showJury(Math.abs(first))} against ${showJury(Math.abs(last))}`,
        ok: Math.abs(first) > Math.abs(last) + 1e-12 * Math.max(1, Math.abs(first)),
      });
    row = next;
  }
  const fail = conditions.findIndex((c) => !c.ok);
  const stable = fail < 0;
  const roots = polyRoots(a);
  const maxMag = roots.reduce((m, z) => Math.max(m, z.mag), 0);
  const answer = stable
    ? `Stable: all ${conditions.length} Jury conditions hold, so every root of P(z) lies inside the unit circle.`
    : `Not stable: condition ${fail + 1}, ${conditions[fail]!.label}, fails, so at least one root lies on or outside the unit circle.`;
  return { input, degree: n, flipped, a, poly: juryPoly(a), table, conditions, stable, firstFail: stable ? null : fail + 1, roots, maxMag, answer };
}
