/**
 * Second-order linear ODEs with constant coefficients, a y″ + b y′ + c y = f(x), the way B.Tech
 * maths teaches them: the auxiliary equation a m² + b m + c = 0 and the complementary function for
 * real, repeated or complex roots; the particular integral 1/f(D)·X by the operator rules for
 * e^(kx) (with the x and x² cases when k is a root), sin and cos (D² → −w², with the x case at
 * resonance) and polynomials up to x² (undetermined coefficients, raised by x when c = 0); and,
 * given y(0) and y′(0), the constants and the curve, checked against Runge–Kutta. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export interface Ode2Input {
  a: number;
  b: number;
  c: number;
  /** The right side as typed, and its parsed terms. */
  fText: string;
  poly: [number, number, number];
  exps: { k: number; m: number }[];
  trig: { s: number; c: number; w: number }[];
  /** y(0), y′(0), or null for the general solution only. */
  y0: number | null;
  v0: number | null;
  xEnd: number;
}

/** coef · x^n · g(x), with g = 1, e^(k x), sin(k x) or cos(k x). */
export interface OdeTerm {
  coef: number;
  n: number;
  g: 'one' | 'exp' | 'sin' | 'cos';
  k: number;
}

export interface Ode2Result {
  input: Ode2Input;
  roots: { kind: 'distinct' | 'repeated' | 'complex'; m1: number; m2: number; alpha: number; beta: number };
  auxText: string;
  rootsText: string;
  cfText: string;
  pi: OdeTerm[];
  piText: string;
  piSteps: string[];
  general: string;
  /** The constants and the full solution when y(0) and y′(0) are given. */
  c1: number | null;
  c2: number | null;
  solution: string | null;
  /** (x, y) from the formula and from RK4, when initial values are given. */
  curve: { x: number; y: number }[];
  rk4: { x: number; y: number }[];
  maxRkError: number | null;
  yEnd: number | null;
  answer: string;
}

export const ODE2_EXAMPLES = [
  { label: 'Distinct roots', a: '1', b: '3', c: '2', f: 'e^(2x)', y0: '1', v0: '0', xEnd: '4' },
  { label: 'Repeated root', a: '1', b: '-4', c: '4', f: 'e^(2x)', y0: '0', v0: '1', xEnd: '2' },
  { label: 'Forced spring', a: '1', b: '2', c: '5', f: '10cos(x)', y0: '0', v0: '0', xEnd: '8' },
  { label: 'Resonance', a: '1', b: '0', c: '4', f: 'sin(2x)', y0: '0', v0: '0', xEnd: '10' },
  { label: 'Polynomial', a: '1', b: '1', c: '0', f: 'x^2 + 2x', y0: '', v0: '', xEnd: '3' },
] as const;

const S = (v: number) => sig4(v);
const near = (x: number, y: number) => Math.abs(x - y) < 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));

function num(text: string, what: string): { v?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `${what} must be a number.` };
  return { v: Number(t) };
}

/** Split at + and − outside brackets. */
function splitTerms(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if ((ch === '+' || ch === '-') && depth === 0 && cur !== '' && !/[eE*^]$/.test(cur)) {
      out.push(cur);
      cur = ch === '-' ? '-' : '';
      continue;
    }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

/** "2x", "-x", "x", "", "-" inside brackets → the multiplier of x. */
function inner(s: string): number | null {
  const m = /^([+-]?\d*\.?\d*)\*?x$/.exec(s);
  if (!m) return null;
  const k = m[1] === '' || m[1] === '+' ? 1 : m[1] === '-' ? -1 : Number(m[1]);
  return Number.isFinite(k) ? k : null;
}

export function parseOdeRhs(text: string): { poly?: [number, number, number]; exps?: { k: number; m: number }[]; trig?: { s: number; c: number; w: number }[]; error?: string } {
  const t = text.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/·/g, '*').toLowerCase();
  const poly: [number, number, number] = [0, 0, 0];
  const exps: { k: number; m: number }[] = [];
  const trig: { s: number; c: number; w: number }[] = [];
  if (!t || t === '0') return { poly, exps, trig };
  const terms = splitTerms(t);
  if (terms.length > 6) return { error: 'Use at most 6 terms on the right side.' };
  for (const term of terms) {
    const m = /^([+-]?)(\d*\.?\d*)\*?(.*)$/.exec(term)!;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[2] === '.' || (m[2] !== '' && !Number.isFinite(Number(m[2])))) return { error: `"${term}" has a number I cannot read.` };
    const coef = sign * (m[2] === '' ? 1 : Number(m[2]));
    const body = m[3]!;
    if (body === '') {
      if (m[2] === '') return { error: `"${term}" is not a term.` };
      poly[0] += coef;
    } else if (body === 'x') poly[1] += coef;
    else if (body === 'x^2' || body === 'x²') poly[2] += coef;
    else if (/^(e\^|exp)/.test(body)) {
      const arg = /^e\^\((.*)\)$/.exec(body)?.[1] ?? /^exp\((.*)\)$/.exec(body)?.[1] ?? /^e\^(-?\d*\.?\d*x)$/.exec(body)?.[1];
      const k = arg === undefined ? null : inner(arg);
      if (k === null) return { error: `"${term}" should look like 3e^(2x) or e^(-x).` };
      if (Math.abs(k) > 10) return { error: 'Keep the k in e^(kx) between −10 and 10.' };
      const same = exps.find((e) => near(e.k, k));
      if (same) same.m += coef;
      else exps.push({ k, m: coef });
    } else if (/^(sin|cos)/.test(body)) {
      const mm = /^(sin|cos)\((.*)\)$/.exec(body);
      const w = mm ? inner(mm[2]!) : null;
      if (!mm || w === null) return { error: `"${term}" should look like 5sin(2x) or cos(x).` };
      if (!(w > 0) || w > 20) return { error: 'Write sin(wx) and cos(wx) with w between 0 and 20, such as sin(3x).' };
      let tr = trig.find((e) => near(e.w, w));
      if (!tr) trig.push((tr = { s: 0, c: 0, w }));
      if (mm[1] === 'sin') tr.s += coef;
      else tr.c += coef;
    } else if (/^x\^\d+$/.test(body)) return { error: 'Polynomials up to x² only.' };
    else return { error: `"${term}" is not a term I know: use numbers, x, x^2, e^(kx), sin(wx) and cos(wx).` };
  }
  return { poly, exps, trig };
}

export function parseOde2(aT: string, bT: string, cT: string, fT: string, y0T = '', v0T = '', xEndT = '4'): { values?: Ode2Input; error?: string } {
  const a = num(aT, 'a');
  if (a.error) return { error: a.error };
  if (a.v === 0) return { error: 'a cannot be 0, or the equation is not second order.' };
  const b = num(bT, 'b');
  if (b.error) return { error: b.error };
  const c = num(cT, 'c');
  if (c.error) return { error: c.error };
  if ([a.v!, b.v!, c.v!].some((v) => Math.abs(v) > 1000)) return { error: 'Keep a, b and c between −1000 and 1000.' };
  const f = parseOdeRhs(fT);
  if (f.error) return { error: f.error };
  let y0: number | null = null;
  let v0: number | null = null;
  if (y0T.trim() || v0T.trim()) {
    const p = num(y0T, 'y(0)');
    if (p.error) return { error: `${p.error} Give both y(0) and y′(0), or leave both empty for the general solution.` };
    const q = num(v0T, 'y′(0)');
    if (q.error) return { error: `${q.error} Give both y(0) and y′(0), or leave both empty for the general solution.` };
    y0 = p.v!;
    v0 = q.v!;
  }
  const xe = num(xEndT, 'The end of the plot');
  if (xe.error) return { error: xe.error };
  if (!(xe.v! > 0) || xe.v! > 50) return { error: 'Plot up to an x between 0 and 50.' };
  return { values: { a: a.v!, b: b.v!, c: c.v!, fText: fT.trim(), poly: f.poly!, exps: f.exps!, trig: f.trig!, y0, v0, xEnd: xe.v! } };
}

const gText = (g: OdeTerm['g'], k: number) => {
  const kx = near(k, 1) ? 'x' : near(k, -1) ? '−x' : `${S(k)}x`;
  return g === 'one' ? '' : g === 'exp' ? `e^(${kx})` : `${g}(${kx})`;
};

export function odeTermsText(terms: readonly OdeTerm[]): string {
  const live = terms.filter((t) => Math.abs(t.coef) > 1e-12);
  if (!live.length) return '0';
  return live
    .map((t, i) => {
      const xp = t.n === 1 ? 'x' : t.n === 2 ? 'x²' : t.n === 3 ? 'x³' : t.n === 4 ? 'x⁴' : '';
      const g = gText(t.g, t.k);
      const body = xp && g ? `${xp}·${g}` : `${xp}${g}`;
      const mag = Math.abs(t.coef);
      const coefPart = body && near(mag, 1) ? '' : S(mag);
      const sign = t.coef < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '';
      return `${sign}${coefPart}${body}`;
    })
    .join('');
}

const gVal = (g: OdeTerm['g'], k: number, x: number) => (g === 'one' ? 1 : g === 'exp' ? Math.exp(k * x) : g === 'sin' ? Math.sin(k * x) : Math.cos(k * x));
const gDer = (g: OdeTerm['g'], k: number, x: number) => (g === 'one' ? 0 : g === 'exp' ? k * Math.exp(k * x) : g === 'sin' ? k * Math.cos(k * x) : -k * Math.sin(k * x));

export function odeTermValue(terms: readonly OdeTerm[], x: number): number {
  return terms.reduce((s, t) => s + t.coef * x ** t.n * gVal(t.g, t.k, x), 0);
}
export function odeTermSlope(terms: readonly OdeTerm[], x: number): number {
  return terms.reduce((s, t) => s + t.coef * ((t.n ? t.n * x ** (t.n - 1) : 0) * gVal(t.g, t.k, x) + x ** t.n * gDer(t.g, t.k, x)), 0);
}

export function solveOde2(input: Ode2Input): Ode2Result {
  const { a, b, c } = input;
  const P = (m: number) => a * m * m + b * m + c;
  const disc = b * b - 4 * a * c;
  let roots: Ode2Result['roots'];
  if (Math.abs(disc) < 1e-12 * Math.max(1, b * b)) {
    const m = -b / (2 * a);
    roots = { kind: 'repeated', m1: m, m2: m, alpha: m, beta: 0 };
  } else if (disc > 0) {
    const m1 = (-b + Math.sqrt(disc)) / (2 * a);
    const m2 = (-b - Math.sqrt(disc)) / (2 * a);
    roots = { kind: 'distinct', m1: Math.max(m1, m2), m2: Math.min(m1, m2), alpha: 0, beta: 0 };
  } else {
    roots = { kind: 'complex', m1: NaN, m2: NaN, alpha: -b / (2 * a), beta: Math.sqrt(-disc) / (2 * Math.abs(a)) };
  }
  const co = (v: number, sym: string, first = false) => (near(v, 1) && sym ? (first ? sym : ` + ${sym}`) : near(v, -1) && sym ? (first ? `−${sym}` : ` − ${sym}`) : `${v < 0 ? (first ? '−' : ' − ') : first ? '' : ' + '}${S(Math.abs(v))}${sym}`);
  const auxText = `${co(a, 'm²', true)}${Math.abs(b) > 0 ? co(b, 'm') : ''}${Math.abs(c) > 0 ? co(c, '') : ''} = 0`;
  const ex = (m: number) => (Math.abs(m) < 1e-12 ? '' : `e^(${near(m, 1) ? '' : near(m, -1) ? '−' : S(m)}x)`);
  const basis: [OdeTerm, OdeTerm] =
    roots.kind === 'distinct'
      ? [
          { coef: 1, n: 0, g: Math.abs(roots.m1) < 1e-12 ? 'one' : 'exp', k: roots.m1 },
          { coef: 1, n: 0, g: Math.abs(roots.m2) < 1e-12 ? 'one' : 'exp', k: roots.m2 },
        ]
      : roots.kind === 'repeated'
        ? [
            { coef: 1, n: 0, g: Math.abs(roots.m1) < 1e-12 ? 'one' : 'exp', k: roots.m1 },
            { coef: 1, n: 1, g: Math.abs(roots.m1) < 1e-12 ? 'one' : 'exp', k: roots.m1 },
          ]
        : [
            { coef: 1, n: 0, g: 'cos', k: roots.beta },
            { coef: 1, n: 0, g: 'sin', k: roots.beta },
          ];
  const alpha = roots.kind === 'complex' ? roots.alpha : 0;
  const rootsText =
    roots.kind === 'distinct'
      ? `Real and different: m = ${S(roots.m1)} and ${S(roots.m2)}.`
      : roots.kind === 'repeated'
        ? `Real and equal: m = ${S(roots.m1)} twice.`
        : `Complex: m = ${S(roots.alpha)} ± ${S(roots.beta)}i.`;
  const cfText =
    roots.kind === 'distinct'
      ? `C₁${ex(roots.m1) || ''} + C₂${ex(roots.m2) || ''}`
      : roots.kind === 'repeated'
        ? `(C₁ + C₂x)${ex(roots.m1)}`
        : ((osc: string) => (ex(roots.alpha) ? `${ex(roots.alpha)}(${osc})` : osc))(`C₁cos(${near(roots.beta, 1) ? '' : S(roots.beta)}x) + C₂sin(${near(roots.beta, 1) ? '' : S(roots.beta)}x)`);

  // Particular integral, term group by term group.
  const pi: OdeTerm[] = [];
  const piSteps: string[] = [];
  for (const e of input.exps) {
    const fk = P(e.k);
    const dk = 2 * a * e.k + b;
    const lhs = `1/f(D) · ${odeTermsText([{ coef: e.m, n: 0, g: 'exp', k: e.k }])}`;
    if (Math.abs(fk) > 1e-9) {
      pi.push({ coef: e.m / fk, n: 0, g: 'exp', k: e.k });
      piSteps.push(`${lhs}: put D = ${S(e.k)}, f(${S(e.k)}) = ${S(fk)}, so ${odeTermsText([pi.at(-1)!])}.`);
    } else if (Math.abs(dk) > 1e-9) {
      pi.push({ coef: e.m / dk, n: 1, g: 'exp', k: e.k });
      piSteps.push(`${lhs}: f(${S(e.k)}) = 0 (a root), so multiply by x and use f′(D) = ${S(2 * a)}D${b < 0 ? ' − ' : ' + '}${S(Math.abs(b))}: f′(${S(e.k)}) = ${S(dk)}, so ${odeTermsText([pi.at(-1)!])}.`);
    } else {
      pi.push({ coef: e.m / (2 * a), n: 2, g: 'exp', k: e.k });
      piSteps.push(`${lhs}: ${S(e.k)} is a double root, so multiply by x² and divide by f″ = ${S(2 * a)}: ${odeTermsText([pi.at(-1)!])}.`);
    }
  }
  for (const tr of input.trig) {
    const w = tr.w;
    const p = c - a * w * w;
    const X = odeTermsText([
      { coef: tr.s, n: 0, g: 'sin', k: w },
      { coef: tr.c, n: 0, g: 'cos', k: w },
    ]);
    if (Math.abs(p) < 1e-9 && Math.abs(b) < 1e-9) {
      // Resonance: 1/(a(D² + w²)) sin wx = −x cos wx/(2aw), cos wx → x sin wx/(2aw).
      pi.push({ coef: -tr.s / (2 * a * w), n: 1, g: 'cos', k: w }, { coef: tr.c / (2 * a * w), n: 1, g: 'sin', k: w });
      piSteps.push(`1/f(D) · (${X}): D² → −${S(w * w)} makes f(D) zero (resonance), so multiply by x and use f′(D) = ${S(2 * a)}D: ${odeTermsText(pi.slice(-2))}.`);
    } else {
      // 1/(p + bD) = (p − bD)/(p² + b²w²) after D² → −w².
      const den = p * p + b * b * w * w;
      const sinC = (p * tr.s + b * w * tr.c) / den;
      const cosC = (p * tr.c - b * w * tr.s) / den;
      pi.push({ coef: sinC, n: 0, g: 'sin', k: w }, { coef: cosC, n: 0, g: 'cos', k: w });
      const lin = (dCoef: number, k: number) => (Math.abs(dCoef) < 1e-12 ? S(k) : Math.abs(k) < 1e-12 ? co(dCoef, 'D', true) : `${co(dCoef, 'D', true)}${co(k, '')}`);
      piSteps.push(
        `1/f(D) · (${X}): D² → −${S(w * w)} gives f(D) = ${lin(b, p)}${Math.abs(b) > 1e-12 ? `; multiply top and bottom by ${lin(-b, p)}, and D² → −${S(w * w)} again makes the bottom ${S(den)}` : ''}, so ${odeTermsText(pi.slice(-2))}.`,
      );
    }
  }
  const [p0, p1, p2] = input.poly;
  if (p0 || p1 || p2) {
    const X = odeTermsText([
      { coef: p2, n: 2, g: 'one', k: 0 },
      { coef: p1, n: 1, g: 'one', k: 0 },
      { coef: p0, n: 0, g: 'one', k: 0 },
    ]);
    let A: number, B: number, C: number, raise: number;
    if (Math.abs(c) > 1e-12) {
      raise = 0;
      A = p2 / c;
      B = (p1 - 2 * b * A) / c;
      C = (p0 - b * B - 2 * a * A) / c;
    } else if (Math.abs(b) > 1e-12) {
      raise = 1;
      A = p2 / (3 * b);
      B = (p1 - 6 * a * A) / (2 * b);
      C = (p0 - 2 * a * B) / b;
    } else {
      raise = 2;
      A = p2 / (12 * a);
      B = p1 / (6 * a);
      C = p0 / (2 * a);
    }
    pi.push({ coef: A, n: 2 + raise, g: 'one', k: 0 }, { coef: B, n: 1 + raise, g: 'one', k: 0 }, { coef: C, n: raise, g: 'one', k: 0 });
    piSteps.push(
      `For ${X}: try ${raise === 0 ? 'Ax² + Bx + C' : raise === 1 ? 'x(Ax² + Bx + C), because c = 0 (m = 0 is a root)' : 'x²(Ax² + Bx + C), because b = c = 0 (m = 0 is a double root)'}, put it into the equation and match powers of x: ${odeTermsText(pi.slice(-3))}.`,
    );
  }
  const piText = odeTermsText(pi);
  const general = `y = ${cfText}${pi.some((t) => Math.abs(t.coef) > 1e-12) ? ` + ${piText}`.replace('+ −', '− ') : ''}`;

  let c1: number | null = null;
  let c2: number | null = null;
  let solution: string | null = null;
  const curve: { x: number; y: number }[] = [];
  const rk4: { x: number; y: number }[] = [];
  let maxRkError: number | null = null;
  let yEnd: number | null = null;
  if (input.y0 !== null && input.v0 !== null) {
    // u1(0), u1′(0), u2(0), u2′(0) with the e^(αx) factor of the complex case.
    const u = (t: OdeTerm, x: number) => Math.exp(alpha * x) * odeTermValue([t], x);
    const du = (t: OdeTerm, x: number) => Math.exp(alpha * x) * (alpha * odeTermValue([t], x) + odeTermSlope([t], x));
    const [b1, b2] = basis;
    const r0 = input.y0 - odeTermValue(pi, 0);
    const r1 = input.v0 - odeTermSlope(pi, 0);
    const det = u(b1, 0) * du(b2, 0) - u(b2, 0) * du(b1, 0);
    c1 = (r0 * du(b2, 0) - u(b2, 0) * r1) / det;
    c2 = (u(b1, 0) * r1 - r0 * du(b1, 0)) / det;
    const cfTerms: OdeTerm[] = roots.kind === 'complex' ? [] : [{ ...b1, coef: c1 }, { ...b2, coef: c2 }];
    const all = [...cfTerms, ...pi].filter((t) => Math.abs(t.coef) > 1e-10);
    const merged: OdeTerm[] = [];
    for (const t of all) {
      const same = merged.find((m) => m.n === t.n && m.g === t.g && near(m.k, t.k));
      if (same) same.coef += t.coef;
      else merged.push({ ...t });
    }
    if (roots.kind === 'complex') {
      const osc = odeTermsText([
        { ...b1, coef: c1 },
        { ...b2, coef: c2 },
      ]);
      const rest = odeTermsText(pi);
      const live = Math.abs(c1) > 1e-10 || Math.abs(c2) > 1e-10;
      solution = `y = ${live ? `${ex(alpha)}${ex(alpha) ? `(${osc})` : osc}` : ''}${rest !== '0' ? `${live ? ' + ' : ''}${rest}`.replace('+ −', '− ') : live ? '' : '0'}`;
    } else solution = `y = ${odeTermsText(merged)}`;
    const yAt = (x: number) => c1! * u(b1, x) + c2! * u(b2, x) + odeTermValue(pi, x);
    const N = 200;
    for (let i = 0; i <= N; i++) {
      const x = (input.xEnd * i) / N;
      curve.push({ x, y: yAt(x) });
    }
    // RK4 on y″ = (f(x) − b y′ − c y)/a as an independent check.
    const fx = (x: number) =>
      p0 + p1 * x + p2 * x * x + input.exps.reduce((s, e) => s + e.m * Math.exp(e.k * x), 0) + input.trig.reduce((s, tr) => s + tr.s * Math.sin(tr.w * x) + tr.c * Math.cos(tr.w * x), 0);
    const acc = (x: number, y: number, v: number) => (fx(x) - b * v - c * y) / a;
    let y = input.y0;
    let v = input.v0;
    const steps = 2000;
    const h = input.xEnd / steps;
    let worst = 0;
    rk4.push({ x: 0, y });
    for (let i = 0; i < steps; i++) {
      const x = i * h;
      const k1y = v;
      const k1v = acc(x, y, v);
      const k2y = v + (h / 2) * k1v;
      const k2v = acc(x + h / 2, y + (h / 2) * k1y, v + (h / 2) * k1v);
      const k3y = v + (h / 2) * k2v;
      const k3v = acc(x + h / 2, y + (h / 2) * k2y, v + (h / 2) * k2v);
      const k4y = v + h * k3v;
      const k4v = acc(x + h, y + h * k3y, v + h * k3v);
      y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
      v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      const xe = (i + 1) * h;
      worst = Math.max(worst, Math.abs(y - yAt(xe)) / Math.max(1, Math.abs(yAt(xe))));
      if ((i + 1) % 100 === 0) rk4.push({ x: xe, y });
    }
    maxRkError = worst;
    yEnd = yAt(input.xEnd);
  }
  const answer = solution
    ? `${solution}. At x = ${S(input.xEnd)}, y = ${S(yEnd!)}.`
    : `${general}, with the auxiliary roots ${rootsText.replace(/^[^:]*: /, '').replace(/\.$/, '')}.`;
  return { input, roots, auxText, rootsText, cfText, pi, piText, piSteps, general, c1, c2, solution, curve, rk4, maxRkError, yEnd, answer };
}
