/**
 * Root locus of 1 + K·G(s)H(s) = 0 for K ≥ 0, with G(s)H(s) = Π(s − zᵢ) / Π(s − pⱼ):
 * the construction rules (branches, real-axis segments, asymptote angles and centroid, breakaway
 * points from dK/ds = 0, imaginary-axis crossings, angles of departure from complex poles) and the
 * locus itself, traced by finding the roots of D(s) + K·N(s) for many K. Also the closed-loop
 * poles at one chosen K. Poles and zeros are real or complex pairs written "a±bj".
 * Deterministic, no AI.
 */
import { polyRoots } from './signals';

export const RLOCUS_LIMITS = { maxPoles: 6, maxAbs: 50 } as const;

export interface Cx {
  re: number;
  im: number;
}

export interface RlocusInput {
  poles: Cx[];
  zeros: Cx[];
  /** Gain for the closed-loop poles shown. */
  k: number;
}

export interface RlocusResult {
  input: RlocusInput;
  n: number;
  m: number;
  /** Real-axis segments on the locus as [from, to] with from < to; −Infinity for "to the left of". */
  segments: [number, number][];
  centroid: number | null;
  /** Asymptote angles in degrees. */
  angles: number[];
  /** Real breakaway or break-in points with the gain there. */
  breakaway: { s: number; k: number }[];
  /** Imaginary-axis crossings ω > 0 with the gain there. */
  crossings: { w: number; k: number }[];
  /** Angle of departure (degrees) from each complex pole with positive imaginary part. */
  departures: { pole: Cx; angle: number }[];
  /** Branch points for K from 0 upward: branches[b][i] is branch b at sample i. */
  branches: Cx[][];
  /** Closed-loop poles at the chosen K and whether all are in the left half-plane. */
  closed: Cx[];
  stable: boolean;
  rules: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

export function rlocusCx(z: Cx): string {
  if (Math.abs(z.im) < 1e-9) return sig(z.re);
  if (Math.abs(z.re) < 1e-9) return `${z.im < 0 ? '−' : ''}${sig(Math.abs(z.im))}j`;
  return `${sig(z.re)} ${z.im < 0 ? '−' : '+'} ${sig(Math.abs(z.im))}j`;
}

const mul = (p: Cx, q: Cx): Cx => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re });

/** Real coefficients (highest power first) of Π(s − r). */
function fromRoots(rs: Cx[]): number[] {
  let poly: Cx[] = [{ re: 1, im: 0 }];
  for (const r of rs) {
    const next: Cx[] = Array.from({ length: poly.length + 1 }, () => ({ re: 0, im: 0 }));
    poly.forEach((c, i) => {
      next[i]!.re += c.re;
      next[i]!.im += c.im;
      const t = mul(c, r);
      next[i + 1]!.re -= t.re;
      next[i + 1]!.im -= t.im;
    });
    poly = next;
  }
  return poly.map((c) => (Math.abs(c.re) < 1e-12 ? 0 : c.re));
}

const evalPoly = (a: readonly number[], s: Cx): Cx => a.reduce<Cx>((acc, c) => ({ re: mul(acc, s).re + c, im: mul(acc, s).im }), { re: 0, im: 0 });
const deriv = (a: readonly number[]) => a.slice(0, -1).map((c, i) => c * (a.length - 1 - i));
const pad = (a: readonly number[], len: number) => [...new Array<number>(len - a.length).fill(0), ...a];
const sub = (a: readonly number[], b: readonly number[]) => {
  const len = Math.max(a.length, b.length);
  const x = pad(a, len);
  const y = pad(b, len);
  return x.map((v, i) => v - y[i]!);
};
const polyMul = (a: readonly number[], b: readonly number[]) => {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => (out[i + j]! += x * y)));
  return out;
};
const trim = (a: number[]) => {
  const scale = Math.max(...a.map(Math.abs), 1e-300);
  let i = 0;
  while (i < a.length - 1 && Math.abs(a[i]!) <= scale * 1e-12) i++;
  return a.slice(i);
};
const arg = (z: Cx) => Math.atan2(z.im, z.re);
const deg = (r: number) => (r * 180) / Math.PI;
/** Angle in degrees reduced to (−180, 180]. */
const wrap = (d: number) => {
  let x = d % 360;
  if (x <= -180) x += 360;
  if (x > 180) x -= 360;
  return x;
};

function parseList(text: string, what: string): { values?: Cx[]; error?: string } {
  const cleaned = text
    .replace(/[−–]/g, '-')
    .replace(/\s*(±|\+-|-\+)\s*/g, '$1')
    .replace(/\s+([ij])/g, '$1')
    .trim();
  if (!cleaned) return { values: [] };
  const out: Cx[] = [];
  for (const tok of cleaned.split(/[,;\s]+/).filter(Boolean)) {
    const pair = tok.match(/^([+-]?\d*\.?\d+)(?:±|\+-|-\+)(\d*\.?\d+)?[ij]$/);
    if (pair) {
      const re = Number(pair[1]);
      const im = pair[2] === undefined ? 1 : Number(pair[2]);
      if (im === 0) return { error: `In the ${what}, "${tok}" has no imaginary part; write it as a real number.` };
      out.push({ re, im }, { re, im: -im });
      continue;
    }
    if (/[ij]/.test(tok)) return { error: `Write complex ${what} as a conjugate pair with ±, such as −1±2j.` };
    const v = Number(tok);
    if (!Number.isFinite(v)) return { error: `"${tok}" in the ${what} is not a number.` };
    out.push({ re: v, im: 0 });
  }
  if (out.some((z) => Math.abs(z.re) > RLOCUS_LIMITS.maxAbs || Math.abs(z.im) > RLOCUS_LIMITS.maxAbs)) return { error: `Keep the ${what} within ${RLOCUS_LIMITS.maxAbs} of the origin.` };
  return { values: out };
}

export function parseRlocus(polesText: string, zerosText: string, kText: string): { values?: RlocusInput; error?: string } {
  const p = parseList(polesText, 'poles');
  if (p.error) return { error: p.error };
  const z = parseList(zerosText, 'zeros');
  if (z.error) return { error: z.error };
  const poles = p.values!;
  const zeros = z.values!;
  if (!poles.length) return { error: 'Type at least one open-loop pole, such as 0, −2, −4.' };
  if (poles.length > RLOCUS_LIMITS.maxPoles) return { error: `Use at most ${RLOCUS_LIMITS.maxPoles} poles (a ± pair counts as two).` };
  if (zeros.length >= poles.length) return { error: 'Use fewer zeros than poles, so that G(s)H(s) is strictly proper.' };
  for (const q of zeros) if (poles.some((r) => Math.hypot(r.re - q.re, r.im - q.im) < 1e-9)) return { error: `A zero at ${rlocusCx(q)} cancels a pole there; remove both.` };
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isFinite(k) || k < 0) return { error: 'Type a gain K of 0 or more for the closed-loop poles.' };
  if (k > 1e6) return { error: 'Keep K at or below 1,000,000.' };
  return { values: { poles, zeros, k } };
}

/** Real roots of a polynomial (imaginary part negligible). */
function realRoots(a: number[]): number[] {
  const t = trim(a);
  if (t.length < 2) return [];
  return polyRoots(t)
    .filter((r) => Math.abs(r.im) < 1e-6 * Math.max(1, Math.abs(r.re)))
    .map((r) => r.re);
}

export function solveRlocus(input: RlocusInput): RlocusResult {
  const { poles, zeros } = input;
  const n = poles.length;
  const m = zeros.length;
  const D = fromRoots(poles);
  const N = fromRoots(zeros);
  const realPts = [...poles, ...zeros].filter((z) => Math.abs(z.im) < 1e-9).map((z) => z.re);
  const onRealLocus = (x: number) => realPts.filter((v) => v > x + 1e-9).length % 2 === 1;

  // Real-axis segments: between consecutive critical points, the part with an odd count to its right.
  const crit = [...new Set(realPts)].sort((a, b) => b - a);
  const segments: [number, number][] = [];
  for (let i = 0; i < crit.length; i++) {
    const right = crit[i]!;
    const left = i + 1 < crit.length ? crit[i + 1]! : -Infinity;
    const probe = left === -Infinity ? right - 1 : (left + right) / 2;
    if (onRealLocus(probe)) {
      const last = segments[segments.length - 1];
      if (last && Math.abs(last[0] - right) < 1e-12) last[0] = left;
      else segments.push([left, right]);
    }
  }
  segments.reverse();

  const q = n - m;
  const centroid = q > 0 ? (poles.reduce((s, z) => s + z.re, 0) - zeros.reduce((s, z) => s + z.re, 0)) / q : null;
  const angles = Array.from({ length: q }, (_, i) => ((2 * i + 1) * 180) / q);

  // Breakaway / break-in: N'D − N·D' = 0 on the real-axis locus with K = −D/N > 0.
  const kAt = (s: Cx): Cx => {
    const d = evalPoly(D, s);
    const nn = evalPoly(N, s);
    const den = nn.re * nn.re + nn.im * nn.im;
    return { re: -(d.re * nn.re + d.im * nn.im) / den, im: -(d.im * nn.re - d.re * nn.im) / den };
  };
  const bp = sub(polyMul(deriv(N), D), polyMul(N, deriv(D)));
  const breakaway: { s: number; k: number }[] = [];
  for (const s of realRoots(bp)) {
    if (!onRealLocus(s) || realPts.some((v) => Math.abs(v - s) < 1e-7)) continue;
    const k = kAt({ re: s, im: 0 }).re;
    if (k > 1e-9 && !breakaway.some((b) => Math.abs(b.s - s) < 1e-6)) breakaway.push({ s, k });
  }
  breakaway.sort((a, b) => b.s - a.s);

  // Imaginary-axis crossings: D(jω) + K·N(jω) = 0 with ω > 0, K > 0.
  // Re and Im parts of P(jω) as polynomials in ω.
  const parts = (a: readonly number[]) => {
    const deg = a.length - 1;
    const re = new Array<number>(deg + 1).fill(0);
    const im = new Array<number>(deg + 1).fill(0);
    a.forEach((c, i) => {
      const pow = deg - i; // c·(jω)^pow
      const unit = [1, 0, -1, 0][pow % 4]!;
      const unitIm = [0, 1, 0, -1][pow % 4]!;
      re[i] = c * unit;
      im[i] = c * unitIm;
    });
    return { re, im };
  };
  const pd = parts(D);
  const pn = parts(N);
  const cross = sub(polyMul(pd.im, pn.re), polyMul(pd.re, pn.im));
  const crossings: { w: number; k: number }[] = [];
  // Through the origin: a real branch reaches s = 0 at K = −D(0)/N(0) when that is positive.
  const k0 = -D[D.length - 1]! / N[N.length - 1]!;
  if (Number.isFinite(k0) && k0 > 1e-9) crossings.push({ w: 0, k: k0 });
  for (const w of realRoots(cross)) {
    if (w <= 1e-9) continue;
    const k = kAt({ re: 0, im: w });
    if (k.re > 1e-9 && Math.abs(k.im) < 1e-6 * Math.max(1, Math.abs(k.re)) && !crossings.some((c) => Math.abs(c.w - w) < 1e-6)) crossings.push({ w, k: k.re });
  }
  crossings.sort((a, b) => a.k - b.k);

  // Angles of departure: 180° + Σ∠(p − z) − Σ∠(p − other poles).
  const departures: { pole: Cx; angle: number }[] = [];
  poles.forEach((p, i) => {
    if (p.im <= 1e-9) return;
    let a = 180;
    for (const z of zeros) a += deg(arg({ re: p.re - z.re, im: p.im - z.im }));
    poles.forEach((o, j) => {
      if (j !== i) a -= deg(arg({ re: p.re - o.re, im: p.im - o.im }));
    });
    departures.push({ pole: p, angle: wrap(a) });
  });

  // Trace the locus: roots of D + K·N for K from 0 upward, branches matched to the nearest point.
  const scale = Math.max(1, ...crossings.map((c) => c.k), ...breakaway.map((b) => b.k));
  // Extra gains close to each breakaway (where roots move like √ΔK) keep the turns sharp.
  const near = breakaway.flatMap((b) => Array.from({ length: 30 }, (_, i) => 10 ** (-6 + (5.5 * i) / 29)).flatMap((t) => [b.k * (1 - t), b.k * (1 + t)]));
  const ks = [0, ...Array.from({ length: 240 }, (_, i) => scale * 10 ** (-4 + (7 * i) / 239)), ...near.filter((k) => k > 0)].sort((a, b) => a - b);
  const branches: Cx[][] = Array.from({ length: n }, () => []);
  let prev: Cx[] | null = null;
  for (const k of ks) {
    const poly = sub(D, N.map((c) => -k * c));
    let roots = polyRoots(poly);
    if (prev) {
      const left = [...roots];
      roots = prev.map((p) => {
        let best = 0;
        left.forEach((r, i) => {
          if (Math.hypot(r.re - p.re, r.im - p.im) < Math.hypot(left[best]!.re - p.re, left[best]!.im - p.im)) best = i;
        });
        return left.splice(best, 1)[0]!;
      });
    }
    roots.forEach((r, b) => branches[b]!.push(r));
    prev = roots;
  }

  const closed = polyRoots(sub(D, N.map((c) => -input.k * c)));
  const stable = closed.every((r) => r.re < -1e-9);

  const segText = segments.map(([a, b]) => (a === -Infinity ? `left of ${sig(b)}` : `${sig(a)} to ${sig(b)}`)).join('; ');
  const rules = [
    `Rule 1: ${n} open-loop pole${n === 1 ? '' : 's'} (${poles.map(rlocusCx).join(', ')}) and ${m} zero${m === 1 ? '' : 's'}${m ? ` (${zeros.map(rlocusCx).join(', ')})` : ''}, so ${n} branches start at the poles (K = 0); ${m} ${m === 1 ? 'ends' : 'end'} at the zeros and ${q} ${q === 1 ? 'goes' : 'go'} to infinity.`,
    `Rule 2: on the real axis the locus lies where the number of real poles and zeros to the right is odd: ${segText || 'nowhere'}.`,
    q > 0
      ? `Rule 3: ${q} asymptote${q === 1 ? '' : 's'} at ${angles.map((a) => `${sig(a)}°`).join(', ')}, meeting at the centroid σ = (Σ poles − Σ zeros)/(n − m) = ${sig(centroid!)}.`
      : 'Rule 3: no asymptotes.',
    breakaway.length
      ? `Rule 4: breakaway / break-in points from dK/ds = 0 on the real-axis locus: ${breakaway.map((b) => `s = ${sig(b.s)} (K = ${sig(b.k)})`).join('; ')}.`
      : 'Rule 4: dK/ds = 0 has no root on the real-axis locus, so no branches leave or join the real axis.',
    crossings.length
      ? `Rule 5: crosses the imaginary axis at ${crossings.map((c) => `${c.w === 0 ? 's = 0' : `s = ±${sig(c.w)}j`} when K = ${sig(c.k)}`).join('; ')} (where D(jω) + K·N(jω) = 0).`
      : 'Rule 5: never crosses the imaginary axis for K > 0.',
    departures.length
      ? `Rule 6: angle of departure 180° + Σ∠(p − zeros) − Σ∠(p − other poles): ${departures.map((d) => `${sig(d.angle)}° from ${rlocusCx(d.pole)}`).join('; ')}.`
      : 'Rule 6: no complex poles, so no angles of departure.',
    `At K = ${sig(input.k)} the closed-loop poles are ${closed.map(rlocusCx).join(', ')}: ${stable ? 'all in the left half-plane, stable' : 'not all in the left half-plane, not stable'}.`,
  ];
  const firstCross = crossings[0];
  const answer = `${n} branch${n === 1 ? '' : 'es'}${q > 0 ? `; asymptotes at ${angles.map((a) => `${sig(a)}°`).join(', ')} from ${sig(centroid!)}` : ''}${breakaway.length ? `; breakaway at ${sig(breakaway[0]!.s)}` : ''}; ${firstCross ? `crosses the imaginary axis at ${firstCross.w === 0 ? 's = 0' : `±${sig(firstCross.w)}j`} when K = ${sig(firstCross.k)}` : 'never crosses the imaginary axis'}.`;
  return { input, n, m, segments, centroid, angles, breakaway, crossings, departures, branches, closed, stable, rules, answer };
}
