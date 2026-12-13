/**
 * Inverse Laplace transform by partial fractions. F(s) = N(s) / D(s), where N is typed as
 * coefficients (highest power first) and D is typed as its poles: real poles may repeat, and a
 * complex pole a ± bj stands for its conjugate pair. The coefficients come from matching N(s)
 * term by term (a small linear system), then each fraction is inverted from the table:
 *   A / (s − p)^k            →  A t^(k−1)/(k−1)! · e^(pt)
 *   (Bs + C) / ((s − a)² + b²) →  e^(at) (B cos bt + (C + Ba)/b · sin bt)
 * Also the initial and final value theorems, with the conditions for the final value.
 * Deterministic, no AI.
 */
import { showPoly } from './signals';
import { sig4 } from './thermo';

export const LAPLACE_LIMITS = { maxDegree: 6, maxRepeat: 3, maxPole: 20, maxCoeff: 1000 } as const;

export type LaplacePole = { re: number; im: number };

export interface LaplaceInput {
  /** Numerator coefficients, highest power first. */
  num: number[];
  /** Real poles (repeats allowed) and complex pairs, each pair once with im > 0. */
  poles: LaplacePole[];
}

export interface LaplaceTerm {
  kind: 'real' | 'pair';
  /** For a real pole: the pole and the power k of (s − p)^k. */
  pole: LaplacePole;
  power: number;
  /** Real: A. Pair: B and C of (Bs + C). */
  a: number;
  b?: number;
  /** For a pair, the sine coefficient (C + Ba)/b. */
  sinCoef?: number;
  fraction: string;
  time: string;
}

export interface LaplaceResult {
  input: LaplaceInput;
  /** Denominator coefficients, highest power first (monic). */
  den: number[];
  fText: string;
  terms: LaplaceTerm[];
  ftText: string;
  initial: number;
  final: number | null;
  finalNote: string;
  stable: 'stable' | 'marginal' | 'unstable';
  /** A time span that shows the response well. */
  tMax: number;
  answer: string;
}

const NUM = /^[+-]?(\d+\.?\d*|\.\d+)$/;

function parsePole(raw: string): { pole?: LaplacePole; error?: string } {
  const t = raw.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/i/g, 'j').replace(/\+-|-\+/g, '±');
  if (NUM.test(t)) return { pole: { re: Number(t), im: 0 } };
  const pure = /^(±|\+|-)?((?:\d+\.?\d*|\.\d+))?j$/.exec(t);
  const m = pure ? null : /^([+-]?(?:\d+\.?\d*|\.\d+))(±|\+|-)((?:\d+\.?\d*|\.\d+))?j$/.exec(t);
  if (!pure && !m) return { error: `"${raw.trim()}" is not a pole. Write real poles such as −2, and complex poles such as −1±2j.` };
  const re = m ? Number(m[1]) : 0;
  const imText = pure ? pure[2] : m![3];
  const im = imText === undefined ? 1 : Number(imText);
  if (im === 0) return { pole: { re, im: 0 } };
  return { pole: { re, im: Math.abs(im) } };
}

export function parseLaplace(numText: string, polesText: string): { values?: LaplaceInput; error?: string } {
  const parts = numText.replace(/[−–]/g, '-').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the numerator coefficients from the highest power down, such as 1 3 for s + 3.' };
  const num: number[] = [];
  for (const p of parts) {
    if (!NUM.test(p)) return { error: `"${p}" is not a number. Type the numerator as coefficients, such as 1 3 for s + 3.` };
    const v = Number(p);
    if (Math.abs(v) > LAPLACE_LIMITS.maxCoeff) return { error: `Numerator coefficients must be between −${LAPLACE_LIMITS.maxCoeff} and ${LAPLACE_LIMITS.maxCoeff}.` };
    num.push(v);
  }
  while (num.length > 1 && num[0] === 0) num.shift();
  if (num.every((v) => v === 0)) return { error: 'The numerator cannot be 0.' };
  const raw = polesText.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);
  if (!raw.length) return { error: 'Type the poles, the roots of the denominator, such as 0, −1, −2 or −1±2j.' };
  const poles: LaplacePole[] = [];
  for (const r of raw) {
    const p = parsePole(r);
    if (!p.pole) return { error: p.error };
    if (Math.abs(p.pole.re) > LAPLACE_LIMITS.maxPole || p.pole.im > LAPLACE_LIMITS.maxPole) return { error: `Keep the real and imaginary parts of each pole between −${LAPLACE_LIMITS.maxPole} and ${LAPLACE_LIMITS.maxPole}.` };
    // A complex pole stands for its pair, so writing both conjugates counts once.
    if (p.pole.im > 0 && poles.some((q) => q.im > 0 && q.re === p.pole!.re && q.im === p.pole!.im)) continue;
    poles.push(p.pole);
  }
  const degree = poles.reduce((d, p) => d + (p.im > 0 ? 2 : 1), 0);
  if (degree > LAPLACE_LIMITS.maxDegree) return { error: `Use at most ${LAPLACE_LIMITS.maxDegree} poles (a complex pair counts as 2).` };
  for (const p of poles) if (p.im === 0 && poles.filter((q) => q.im === 0 && q.re === p.re).length > LAPLACE_LIMITS.maxRepeat) return { error: `A real pole can repeat at most ${LAPLACE_LIMITS.maxRepeat} times.` };
  if (num.length - 1 >= degree) return { error: `The numerator (degree ${num.length - 1}) must have a lower degree than the denominator (degree ${degree}). Divide first, or add a pole.` };
  return { values: { num, poles } };
}

const mul = (a: number[], b: number[]) => {
  const out = new Array(a.length + b.length - 1).fill(0) as number[];
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j]! += x * y)));
  return out;
};
const factorOf = (p: LaplacePole) => (p.im > 0 ? [1, -2 * p.re, p.re * p.re + p.im * p.im] : [1, -p.re]);
const product = (fs: number[][]) => fs.reduce((acc, f) => mul(acc, f), [1]);

function solveLinear(m: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const a = m.map((row, i) => [...row, rhs[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(a[r]![col]!) > Math.abs(a[piv]![col]!)) piv = r;
    [a[col], a[piv]] = [a[piv]!, a[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = a[r]![col]! / a[col]![col]!;
      for (let k = col; k <= n; k++) a[r]![k]! -= f * a[col]![k]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}

const clean = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Number(v.toPrecision(10)));
const SUP = ['', '', '²', '³'];
/** "s", "(s + 2)", "(s − 1)²". */
const linear = (p: number, k: number) => (p === 0 ? `s${SUP[k] ?? ''}` : `(s ${p < 0 ? '+' : '−'} ${sig4(Math.abs(p))})${SUP[k] ?? ''}`);
const expo = (p: number) => (p === 0 ? '' : `e^(${p < 0 ? '−' : ''}${Math.abs(p) === 1 ? '' : sig4(Math.abs(p))}t)`);
const tPow = (k: number) => (k === 0 ? '' : k === 1 ? 't' : `t${SUP[k] ?? `^${k}`}`);
const body = (k: number, p: number) => [tPow(k), expo(p)].filter(Boolean).join('·');
const wt = (b: number) => `${b === 1 ? '' : sig4(b)}t`;

/** Joins signed terms: [[2, 'e^(−t)'], [−0.5, '']] → "2e^(−t) − 0.5". */
function joinTerms(parts: [number, string][]): string {
  const out: string[] = [];
  for (const [c, what] of parts) {
    if (c === 0) continue;
    const mag = Math.abs(c);
    const gap = /^(cos|sin)/.test(what) ? ' ' : '';
    const text = what ? `${mag === 1 ? '' : `${sig4(mag)}${gap}`}${what}` : sig4(mag);
    out.push(out.length ? `${c < 0 ? '−' : '+'} ${text}` : `${c < 0 ? '−' : ''}${text}`);
  }
  return out.length ? out.join(' ') : '0';
}

function fact(n: number) {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

/** f(t) for t ≥ 0 from the partial-fraction terms. */
export function laplaceAt(terms: readonly LaplaceTerm[], t: number): number {
  let sum = 0;
  for (const term of terms) {
    const { re, im } = term.pole;
    if (term.kind === 'real') sum += (term.a * t ** (term.power - 1) * Math.exp(re * t)) / fact(term.power - 1);
    else sum += Math.exp(re * t) * (term.a * Math.cos(im * t) + term.sinCoef! * Math.sin(im * t));
  }
  return sum;
}

export function solveLaplace(input: LaplaceInput): LaplaceResult {
  const { num, poles } = input;
  const factors = poles.map(factorOf);
  const den = product(factors);
  const degree = den.length - 1;
  // Distinct real poles with their multiplicities, in the order first typed.
  const reals: { p: number; m: number }[] = [];
  for (const p of poles) if (p.im === 0) {
    const r = reals.find((x) => x.p === p.re);
    if (r) r.m++;
    else reals.push({ p: p.re, m: 1 });
  }
  const pairs = poles.filter((p) => p.im > 0);
  // Each unknown multiplies a polynomial of degree < degree; match coefficients with N(s).
  const columns: { poly: number[]; slot: string }[] = [];
  for (const r of reals)
    for (let k = 1; k <= r.m; k++) {
      const rest = [...pairs.map(factorOf), ...reals.flatMap((x) => Array.from({ length: x.p === r.p ? x.m - k : x.m }, () => [1, -x.p]))];
      columns.push({ poly: product(rest), slot: `r${r.p}:${k}` });
    }
  for (let i = 0; i < pairs.length; i++) {
    const rest = product([...pairs.filter((_, j) => j !== i).map(factorOf), ...reals.flatMap((x) => Array.from({ length: x.m }, () => [1, -x.p]))]);
    columns.push({ poly: mul(rest, [1, 0]), slot: `pB${i}` });
    columns.push({ poly: rest, slot: `pC${i}` });
  }
  const pad = (p: number[]) => [...new Array(degree - p.length).fill(0), ...p];
  const m = Array.from({ length: degree }, (_, row) => columns.map((col) => pad(col.poly)[row]!));
  const x = solveLinear(m, pad(num)).map(clean);
  const value = (slot: string) => x[columns.findIndex((c) => c.slot === slot)]!;

  const terms: LaplaceTerm[] = [];
  for (const r of reals)
    for (let k = 1; k <= r.m; k++) {
      const a = value(`r${r.p}:${k}`);
      const c = clean(a / fact(k - 1));
      terms.push({
        kind: 'real',
        pole: { re: r.p, im: 0 },
        power: k,
        a,
        fraction: `${sig4(a)} / ${linear(r.p, k)}`,
        time: joinTerms([[c, body(k - 1, r.p)]]),
      });
    }
  pairs.forEach((p, i) => {
    const b = value(`pB${i}`);
    const c = value(`pC${i}`);
    const sinCoef = clean((c + b * p.re) / p.im);
    const quad = showPoly([1, -2 * p.re, p.re * p.re + p.im * p.im]);
    const inner = joinTerms([
      [b, `cos ${wt(p.im)}`],
      [sinCoef, `sin ${wt(p.im)}`],
    ]);
    terms.push({
      kind: 'pair',
      pole: p,
      power: 1,
      a: b,
      b: c,
      sinCoef,
      fraction: `(${joinTerms([
        [b, 's'],
        [c, ''],
      ])}) / (${quad})`,
      time: p.re === 0 ? inner : `${expo(p.re)}(${inner})`,
    });
  });

  const ftParts: string[] = [];
  for (const term of terms) {
    if (term.kind === 'real') {
      const c = clean(term.a / fact(term.power - 1));
      if (c === 0) continue;
      ftParts.push(joinTerms([[c, body(term.power - 1, term.pole.re)]]));
    } else if (term.a !== 0 || term.sinCoef !== 0) ftParts.push(term.time);
  }
  const ftText = ftParts.length ? ftParts.reduce((acc, part) => (acc ? `${acc} ${part.startsWith('−') ? `− ${part.slice(1)}` : `+ ${part}`}` : part), '') : '0';

  const initial = clean(degree - (num.length - 1) === 1 ? num[0]! : 0);
  const maxRe = Math.max(...poles.map((p) => p.re));
  const atZero = reals.find((r) => r.p === 0);
  let final: number | null = null;
  let finalNote: string;
  const others = poles.filter((p) => !(p.re === 0 && p.im === 0));
  if (others.some((p) => p.re > 0)) finalNote = 'The final value theorem does not apply: a pole in the right half-plane makes f(t) grow without limit.';
  else if (others.some((p) => p.re === 0)) finalNote = 'The final value theorem does not apply: poles on the imaginary axis make f(t) oscillate for ever.';
  else if (atZero && atZero.m > 1) finalNote = 'The final value theorem does not apply: a repeated pole at s = 0 makes f(t) grow like t.';
  else {
    final = atZero ? value(`r0:1`) : 0;
    finalNote = `Final value: lim sF(s) as s → 0 = ${sig4(final)}${atZero ? ', from the pole at s = 0' : ', since every pole is in the left half-plane'}.`;
  }
  const stable: LaplaceResult['stable'] = maxRe < 0 ? 'stable' : maxRe === 0 && !(atZero && atZero.m > 1) ? 'marginal' : 'unstable';

  const decays = poles.map((p) => Math.abs(p.re)).filter((v) => v > 0);
  const waves = poles.map((p) => p.im).filter((v) => v > 0);
  let tMax = decays.length ? 5 / Math.min(...decays) : waves.length ? (4 * Math.PI) / Math.min(...waves) : 5;
  if (maxRe > 0) tMax = Math.min(tMax, 3 / maxRe);
  tMax = Math.min(20, Math.max(1, Number(tMax.toPrecision(2))));

  const denText = (() => {
    const fs: string[] = [];
    for (const r of reals) fs.push(r.p === 0 ? `s${SUP[r.m] ?? ''}` : linear(r.p, r.m));
    for (const p of pairs) fs.push(`(${showPoly(factorOf(p))})`);
    return fs.join('');
  })();
  const numText = num.length === 1 ? sig4(num[0]!) : `(${showPoly(num)})`;
  const fText = `F(s) = ${numText} / ${denText}`;
  const answer = `f(t) = ${ftText} for t ≥ 0.`;
  return { input, den, fText, terms, ftText, initial, final, finalNote, stable, tMax, answer };
}
