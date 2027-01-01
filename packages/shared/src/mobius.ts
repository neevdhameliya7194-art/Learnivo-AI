/**
 * Möbius (bilinear) transformation w = (az + b) / (cz + d): the image of a circle or a line, or the
 * one transformation that takes three given points to three given points. A circle or line is kept
 * as the form A z z̄ + B z + B̄ z̄ + D, whose sign tells the two sides apart and which goes over
 * into the form of the image exactly. Deterministic, no AI.
 */

export type MbCx = { re: number; im: number };
/** null stands for the point at infinity. */
export type CxPoint = MbCx | null;

export interface MobiusFields {
  mode: 'image' | 'points';
  a: string;
  b: string;
  c: string;
  d: string;
  shape: 'circle' | 'line';
  centre: string;
  radius: string;
  /** Line: lx · x + ly · y = l0 */
  lx: string;
  ly: string;
  l0: string;
  z: [string, string, string];
  w: [string, string, string];
}

/** The points where the form is negative are the coloured side. */
export interface CircleForm {
  A: number;
  B: MbCx;
  D: number;
}

export interface MobiusInput {
  mode: 'image' | 'points';
  m: [MbCx, MbCx, MbCx, MbCx];
  form: CircleForm;
  z: CxPoint[];
  w: CxPoint[];
}

export type CircleShape = { kind: 'circle'; centre: MbCx; radius: number; inside: boolean } | { kind: 'line'; x: number; y: number; k: number };

export interface MobiusResult {
  input: MobiusInput;
  from: CircleShape;
  to: CircleShape;
  /** The point that goes to infinity, and where infinity goes. */
  pole: CxPoint;
  infinity: CxPoint;
  fixed: CxPoint[] | 'all';
  formula: string;
  lines: string[];
  answer: string;
}

const C = (re: number, im = 0): MbCx => ({ re, im });
const add = (p: MbCx, q: MbCx) => C(p.re + q.re, p.im + q.im);
const sub = (p: MbCx, q: MbCx) => C(p.re - q.re, p.im - q.im);
const mul = (p: MbCx, q: MbCx) => C(p.re * q.re - p.im * q.im, p.re * q.im + p.im * q.re);
const conj = (p: MbCx) => C(p.re, -p.im);
const abs = (p: MbCx) => Math.hypot(p.re, p.im);
const div = (p: MbCx, q: MbCx) => {
  const k = q.re * q.re + q.im * q.im;
  const t = mul(p, conj(q));
  return C(t.re / k, t.im / k);
};
const sqrt = (p: MbCx) => {
  const m = abs(p);
  const re = Math.sqrt((m + p.re) / 2);
  const im = Math.sqrt(Math.max(0, (m - p.re) / 2));
  return C(re, p.im < 0 ? -im : im);
};

const n4 = (v: number) => (Math.abs(v) < 1e-9 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));

export function showCx(p: CxPoint): string {
  if (p === null) return '∞';
  const [re, im] = [Math.abs(p.re) < 1e-9 ? 0 : p.re, Math.abs(p.im) < 1e-9 ? 0 : p.im];
  if (im === 0) return n4(re);
  const size = n4(Math.abs(im));
  const i = `${size === '1' ? '' : size}i`;
  if (re === 0) return (im < 0 ? '−' : '') + i;
  return `${n4(re)} ${im < 0 ? '−' : '+'} ${i}`;
}

export function mobiusAt(m: [MbCx, MbCx, MbCx, MbCx], z: CxPoint): CxPoint {
  const [a, b, c, d] = m;
  const top = z === null ? a : add(mul(a, z), b);
  const bottom = z === null ? c : add(mul(c, z), d);
  const scale = Math.max(...m.map(abs)) * (z === null ? 1 : Math.max(1, abs(z)));
  return abs(bottom) < 1e-10 * scale ? null : div(top, bottom);
}

function readCx(text: string): MbCx | null {
  const t = text.replace(/\s+/g, '').replace(/−/g, '-').toLowerCase();
  const num = String.raw`\d*\.?\d+`;
  let m = t.match(new RegExp(`^([+-]?${num})$`));
  if (m) return C(Number(m[1]));
  m = t.match(new RegExp(`^([+-]?${num})?([+-]?)(${num})?i$`));
  if (!m || (m[1] && !m[2])) {
    // "2i" is read by the first group; everything else without a sign in the middle is a mistake.
    const only = t.match(new RegExp(`^([+-]?${num})i$`));
    return only ? C(0, Number(only[1])) : null;
  }
  return C(m[1] ? Number(m[1]) : 0, (m[2] === '-' ? -1 : 1) * (m[3] ? Number(m[3]) : 1));
}

const inverse = ([a, b, c, d]: [MbCx, MbCx, MbCx, MbCx]): [MbCx, MbCx, MbCx, MbCx] => [d, sub(C(0), b), sub(C(0), c), a];
const product = (p: [MbCx, MbCx, MbCx, MbCx], q: [MbCx, MbCx, MbCx, MbCx]): [MbCx, MbCx, MbCx, MbCx] => [
  add(mul(p[0], q[0]), mul(p[1], q[2])), add(mul(p[0], q[1]), mul(p[1], q[3])), add(mul(p[2], q[0]), mul(p[3], q[2])), add(mul(p[2], q[1]), mul(p[3], q[3])),
];

/** The transformation that takes z1, z2, z3 to 0, 1, ∞. */
function toStandard([p, q, r]: CxPoint[]): [MbCx, MbCx, MbCx, MbCx] {
  if (!p) return [C(0), sub(q!, r!), C(1), sub(C(0), r!)];
  if (!q) return [C(1), sub(C(0), p), C(1), sub(C(0), r!)];
  if (!r) return [C(1), sub(C(0), p), C(0), sub(q, p)];
  const [u, v] = [sub(q, r), sub(q, p)];
  return [u, sub(C(0), mul(p, u)), v, sub(C(0), mul(r, v))];
}

function mapForm(f: CircleForm, m: [MbCx, MbCx, MbCx, MbCx]): CircleForm {
  // Put z = (p w + q) / (r w + s) into the form and multiply by |r w + s|².
  const [p, q, r, s] = inverse(m);
  const re2 = (x: MbCx) => 2 * x.re;
  const size = (x: MbCx) => x.re * x.re + x.im * x.im;
  return {
    A: f.A * size(p) + re2(mul(f.B, mul(p, conj(r)))) + f.D * size(r),
    B: add(add(mul(C(f.A), mul(p, conj(q))), mul(f.B, mul(p, conj(s)))), add(mul(conj(f.B), mul(conj(q), r)), mul(C(f.D), mul(r, conj(s))))),
    D: f.A * size(q) + re2(mul(f.B, mul(q, conj(s)))) + f.D * size(s),
  };
}

function shapeOf(f: CircleForm): CircleShape {
  const scale = Math.max(Math.abs(f.A), abs(f.B), Math.abs(f.D));
  if (Math.abs(f.A) < 1e-9 * scale) {
    // 2 Re(B z) + D < 0, written as x · X + y · Y > k with the first number made ±1.
    const [x, y, k] = [-2 * f.B.re, 2 * f.B.im, f.D];
    const lead = Math.abs(x) > 1e-9 * scale ? Math.abs(x) : Math.abs(y);
    const clean = (v: number) => (Math.abs(v / lead) < 1e-9 ? 0 : v / lead);
    return { kind: 'line', x: clean(x), y: clean(y), k: clean(k) };
  }
  const centre = C(-f.B.re / f.A, f.B.im / f.A);
  return { kind: 'circle', centre, radius: Math.sqrt(Math.max(0, (f.B.re ** 2 + f.B.im ** 2) / f.A ** 2 - f.D / f.A)), inside: f.A > 0 };
}

function lineText(s: { x: number; y: number; k: number }, names: [string, string], relation: '=' | '>'): string {
  // Start with a plus sign; turning the signs also turns > into <.
  const flip = s.x < 0 || (s.x === 0 && s.y < 0);
  const [x, y, k] = flip ? [-s.x, -s.y, s.k === 0 ? 0 : -s.k] : [s.x, s.y, s.k];
  const term = (v: number, name: string) => `${n4(Math.abs(v)) === '1' ? '' : n4(Math.abs(v))}${name}`;
  const left = [x ? term(x, names[0]) : '', y ? `${x ? (y < 0 ? ' − ' : ' + ') : ''}${term(y, names[1])}` : ''].join('');
  return `${left} ${relation === '=' ? '=' : flip ? '<' : '>'} ${n4(k)}`;
}

export function showCircle(s: CircleShape, plane: 'z' | 'w'): string {
  if (s.kind === 'line') return `line ${lineText(s, plane === 'z' ? ['x', 'y'] : ['u', 'v'], '=')}`;
  const zero = abs(s.centre) < 1e-9;
  const both = Math.abs(s.centre.re) > 1e-9 && Math.abs(s.centre.im) > 1e-9;
  const minus = C(-s.centre.re, -s.centre.im);
  const inner = zero ? plane : both ? `${plane} − (${showCx(s.centre)})` : `${plane} ${showCx(minus).startsWith('−') ? `− ${showCx(minus).slice(1)}` : `+ ${showCx(minus)}`}`;
  return `circle |${inner}| = ${n4(s.radius)}`;
}

function sideText(s: CircleShape, plane: 'z' | 'w'): string {
  if (s.kind === 'line') return `side ${lineText(s, plane === 'z' ? ['x', 'y'] : ['u', 'v'], '>')}`;
  return s.inside ? 'inside' : 'outside';
}

export function parseMobius(f: MobiusFields): { values?: MobiusInput; error?: string } {
  const far = (p: MbCx) => Math.abs(p.re) > 1000 || Math.abs(p.im) > 1000;
  const bad = (name: string) => ({ error: `${name} is not a readable number. Write it like 2, −1.5, i or 1 − 2i.` });
  if (f.mode === 'points') {
    const sets: CxPoint[][] = [];
    for (const [letter, texts] of [['z', f.z], ['w', f.w]] as const) {
      const got: CxPoint[] = [];
      for (const [i, t] of texts.entries()) {
        if (/^\s*(∞|inf|infinity)\s*$/i.test(t)) {
          got.push(null);
          continue;
        }
        const p = readCx(t);
        if (!p) return { error: `${letter}${i + 1} is not a readable number. Write it like 2, i or 1 − 2i, or inf for infinity.` };
        if (far(p)) return { error: `${letter}${i + 1} is too large. Use numbers up to 1000.` };
        got.push(p);
      }
      if (new Set(got.map(showCx)).size < 3) return { error: `The three ${letter} points must be different.` };
      sets.push(got);
    }
    const [z, w] = sets as [CxPoint[], CxPoint[]];
    const std = toStandard(z);
    let m = product(inverse(toStandard(w)), std);
    const size = Math.max(...m.map(abs));
    m = m.map((x) => (abs(x) < 1e-11 * size ? C(0) : x)) as typeof m;
    const lead = abs(m[2]) > 0 ? m[2] : m[3];
    m = m.map((x) => div(x, lead)) as typeof m;
    // The circle through z1, z2, z3 is where the standard map is real.
    let form = mapForm({ A: 0, B: C(0, 0.5), D: 0 }, inverse(std));
    const s = shapeOf(form);
    // Colour the inside of a circle, and the side above (or right of) a line.
    if ((s.kind === 'circle' && !s.inside) || (s.kind === 'line' && (s.y < 0 || (s.y === 0 && s.x < 0)))) form = { A: -form.A, B: C(-form.B.re, -form.B.im), D: -form.D };
    return { values: { mode: 'points', m, form, z, w } };
  }
  const m: MbCx[] = [];
  for (const k of ['a', 'b', 'c', 'd'] as const) {
    const p = readCx(f[k]);
    if (!p) return bad(k);
    if (far(p)) return { error: `${k} is too large. Use numbers up to 1000.` };
    m.push(p);
  }
  if (abs(m[2]!) === 0 && abs(m[3]!) === 0) return { error: 'c and d are both 0, so this divides by zero.' };
  if (abs(sub(mul(m[0]!, m[3]!), mul(m[1]!, m[2]!))) < 1e-9) return { error: 'a · d − b · c is 0, so every point goes to the same place. Change one of the numbers.' };
  let form: CircleForm;
  if (f.shape === 'circle') {
    const p = readCx(f.centre);
    if (!p) return bad('The centre');
    if (far(p)) return { error: 'The centre is too far away. Use numbers up to 1000.' };
    const r = readCx(f.radius);
    if (!r || r.im !== 0 || !(r.re >= 0.01 && r.re <= 1000)) return { error: 'The radius must be 0.01 to 1000.' };
    form = { A: 1, B: C(-p.re, p.im), D: p.re ** 2 + p.im ** 2 - r.re ** 2 };
  } else {
    const [x, y, k] = [f.lx, f.ly, f.l0].map(readCx);
    if (!x || !y || !k || x.im || y.im || k.im || far(x) || far(y) || far(k)) return { error: 'The three numbers of the line must be real numbers up to 1000, such as 1, 0 and 2.' };
    if (!x.re && !y.re) return { error: 'The line needs a number in front of x or y.' };
    form = { A: 0, B: C(-x.re / 2, y.re / 2), D: k.re };
  }
  return { values: { mode: 'image', m: m as [MbCx, MbCx, MbCx, MbCx], form, z: [], w: [] } };
}

function linear(p: MbCx, q: MbCx): string {
  // p z + q in plain writing.
  const one = (x: MbCx) => (showCx(x) === '1' ? 'z' : showCx(x) === '−1' ? '−z' : /[+−]/.test(showCx(x).slice(1)) ? `(${showCx(x)})z` : `${showCx(x)}z`);
  if (abs(p) < 1e-9) return showCx(q);
  if (abs(q) < 1e-9) return one(p);
  const t = showCx(q);
  return `${one(p)} ${t.startsWith('−') ? `− ${/ /.test(t) ? `(${showCx(C(-q.re, -q.im))})` : t.slice(1)}` : `+ ${t}`}`;
}

export function solveMobius(input: MobiusInput): MobiusResult {
  const { m, form } = input;
  const [a, b, c, d] = m;
  const from = shapeOf(form);
  const to = shapeOf(mapForm(form, m));
  const pole = mobiusAt(inverse(m), null);
  const infinity = mobiusAt(m, null);
  let fixed: CxPoint[] | 'all';
  if (abs(c) < 1e-12) {
    if (abs(sub(a, d)) < 1e-12) fixed = abs(b) < 1e-12 ? 'all' : [null];
    else fixed = [div(b, sub(d, a)), null];
  } else {
    const h = sub(a, d);
    const root = sqrt(add(mul(h, h), mul(C(4), mul(b, c))));
    const two = mul(C(2), c);
    const p = div(add(h, root), two);
    const q = div(sub(h, root), two);
    fixed = abs(sub(p, q)) < 1e-7 * Math.max(1, abs(p)) ? [p] : [p, q];
  }
  const bottom = linear(c, d);
  const wrap = (t: string) => (/ /.test(t) ? `(${t})` : t);
  const formula = abs(c) < 1e-12 && showCx(d) === '1' ? `w = ${linear(a, b)}` : `w = ${wrap(linear(a, b))} / ${wrap(bottom)}`;
  const name = from.kind === 'circle' ? 'circle' : 'line';
  const passes = to.kind === 'line';
  const lines: string[] = [];
  if (input.mode === 'points') {
    lines.push(`The cross-ratio stays the same: (w, w1; w2, w3) = (z, z1; z2, z3). Solved for w it gives ${formula}.`);
    lines.push(`Check: ${input.z.map((z) => `${showCx(z)} → ${showCx(mobiusAt(m, z))}`).join(', ')}.`);
  } else lines.push(`a · d − b · c = ${showCx(sub(mul(a, d), mul(b, c)))}, which is not 0, so every w comes from exactly one z.`);
  lines.push(pole === null ? 'c = 0: no point of the plane goes to infinity, so circles stay circles and lines stay lines.' : `The bottom is 0 at z = ${showCx(pole)}. This point goes to infinity. Infinity itself goes to w = ${showCx(infinity)}.`);
  if (pole !== null) lines.push(passes ? `The ${name} runs through z = ${showCx(pole)}, so its image reaches infinity: it is a line.` : `The ${name} does not run through z = ${showCx(pole)}, so its image never reaches infinity: it is a circle.`);
  lines.push(
    fixed === 'all' ? 'Every point stays where it is.' : `Points that stay where they are (w = z): ${fixed.map(showCx).join(' and ')}.`,
  );
  const moved = `The ${showCircle(from, 'z')} becomes the ${showCircle(to, 'w')}. The ${sideText(from, 'z')} goes to the ${sideText(to, 'w')}.`;
  return { input, from, to, pole, infinity, fixed, formula, lines, answer: input.mode === 'points' ? `${formula}. ${moved}` : moved };
}
