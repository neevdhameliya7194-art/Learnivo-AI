/**
 * Bode plot of an open-loop transfer function in time-constant form
 * G(s) = K (1 + s/z1)(1 + s/z2)… ÷ [s^n (1 + s/p1)(1 + s/p2)…] with real, positive corner
 * frequencies. Gives the straight-line (asymptotic) magnitude, the exact magnitude and phase,
 * the gain and phase crossover frequencies and the gain and phase margins. Deterministic, no AI.
 */

export interface BodeInput {
  /** Bode-form gain K (> 0). */
  k: number;
  /** Poles at the origin (integrators), 0–2. */
  n: number;
  /** Zero corner frequencies, rad/s. */
  zeros: number[];
  /** Pole corner frequencies, rad/s. */
  poles: number[];
}

export interface BodeCorner {
  w: number;
  kind: 'zero' | 'pole';
  /** Repeated factors at this frequency (a double pole has 2). */
  count: number;
  /** Slope after this corner, dB/decade. */
  slopeAfter: number;
  asym: number;
  exact: number;
}

export interface BodeResult {
  input: BodeInput;
  kDb: number;
  /** Slope below every corner, dB/decade. */
  startSlope: number;
  /** Slope above every corner, dB/decade. */
  endSlope: number;
  corners: BodeCorner[];
  /** Asymptotic 0 dB crossing (first), or null. */
  wgcAsym: number | null;
  /** Exact gain crossover (first |G| = 1), or null. */
  wgc: number | null;
  /** Phase margin in degrees, or null when there is no gain crossover. */
  pm: number | null;
  /** Phase crossover (phase falls through −180°), or null. */
  wpc: number | null;
  /** Gain margin in dB, or null (infinite). */
  gm: number | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showBode = s4;

const lg = Math.log10;

/** Straight-line magnitude in dB. */
export function bodeAsymDb(input: BodeInput, w: number): number {
  let db = 20 * lg(input.k) - 20 * input.n * lg(w);
  for (const z of input.zeros) if (w > z) db += 20 * lg(w / z);
  for (const p of input.poles) if (w > p) db -= 20 * lg(w / p);
  return db;
}

/** Exact magnitude in dB. */
export function bodeExactDb(input: BodeInput, w: number): number {
  let db = 20 * lg(input.k) - 20 * input.n * lg(w);
  for (const z of input.zeros) db += 10 * lg(1 + (w / z) ** 2);
  for (const p of input.poles) db -= 10 * lg(1 + (w / p) ** 2);
  return db;
}

/** Exact phase in degrees (continuous, not wrapped). */
export function bodePhase(input: BodeInput, w: number): number {
  let ph = -90 * input.n;
  for (const z of input.zeros) ph += (Math.atan(w / z) * 180) / Math.PI;
  for (const p of input.poles) ph -= (Math.atan(w / p) * 180) / Math.PI;
  return ph;
}

/** First crossing of f(w) = 0 on a log grid from 1e-4 to 1e6, refined by bisection. */
function firstRoot(f: (w: number) => number, downOnly = false): number | null {
  const steps = 2000;
  let a = 1e-4;
  let fa = f(a);
  for (let i = 1; i <= steps; i++) {
    const b = 10 ** (-4 + (10 * i) / steps);
    const fb = f(b);
    if (fa === 0 && !downOnly) return a;
    if (downOnly ? fa > 0 && fb <= 0 : fa * fb < 0) {
      let lo = a;
      let hi = b;
      for (let j = 0; j < 100; j++) {
        const mid = Math.sqrt(lo * hi);
        if (f(lo) * f(mid) <= 0) hi = mid;
        else lo = mid;
      }
      return Math.sqrt(lo * hi);
    }
    a = b;
    fa = fb;
  }
  return null;
}

function list(text: string, what: string): { values?: number[]; error?: string } {
  const items = text
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const out: number[] = [];
  for (const item of items) {
    const v = Number(item);
    if (!Number.isFinite(v)) return { error: `"${item}" in the ${what} is not a number.` };
    if (v < 0.01 || v > 10000) return { error: `Keep each ${what.replace(/s$/, '')} between 0.01 and 10000 rad/s.` };
    out.push(v);
  }
  return { values: out };
}

export function parseBode(k: string, n: string, zeros: string, poles: string): { values?: BodeInput; error?: string } {
  const kt = k.trim();
  const kv = Number(kt);
  if (!kt || !Number.isFinite(kv)) return { error: 'Enter the gain K as a number.' };
  if (kv <= 0 || kv > 1e6) return { error: 'Keep the gain K above 0 and at most 1000000.' };
  const nt = n.trim();
  const nv = Number(nt);
  if (!nt || !Number.isInteger(nv) || nv < 0 || nv > 2) return { error: 'Poles at the origin must be a whole number from 0 to 2.' };
  const z = list(zeros, 'zero corners');
  if (z.error) return { error: z.error };
  const p = list(poles, 'pole corners');
  if (p.error) return { error: p.error };
  if (z.values!.length + p.values!.length > 6) return { error: 'Use at most 6 corner frequencies in all.' };
  if (nv === 0 && z.values!.length === 0 && p.values!.length === 0) return { error: 'Add a pole at the origin or a corner frequency, so the plot has a shape.' };
  return { values: { k: kv, n: nv, zeros: z.values!, poles: p.values! } };
}

export function solveBode(input: BodeInput): BodeResult {
  const { k, n, zeros, poles } = input;
  const kDb = 20 * lg(k);
  const startSlope = -20 * n;
  const raw = [...zeros.map((w) => ({ w, kind: 'zero' as const })), ...poles.map((w) => ({ w, kind: 'pole' as const }))].sort((a, b) => a.w - b.w || (a.kind === 'zero' ? -1 : 1));
  let slope = startSlope;
  const corners: BodeCorner[] = [];
  for (const c of raw) {
    slope += c.kind === 'zero' ? 20 : -20;
    const prev = corners.at(-1);
    if (prev && prev.w === c.w && prev.kind === c.kind) {
      prev.count += 1;
      prev.slopeAfter = slope;
    } else corners.push({ ...c, count: 1, slopeAfter: slope, asym: bodeAsymDb(input, c.w), exact: bodeExactDb(input, c.w) });
  }
  const endSlope = slope;
  const wgcAsym = firstRoot((w) => bodeAsymDb(input, w));
  const wgc = firstRoot((w) => bodeExactDb(input, w));
  const pm = wgc === null ? null : 180 + bodePhase(input, wgc);
  const wpc = firstRoot((w) => bodePhase(input, w) + 180, true);
  const gm = wpc === null ? null : -bodeExactDb(input, wpc);

  const form = `G(s) = ${s4(k)}${zeros.map((z) => `(1 + s/${s4(z)})`).join('')} ÷ [${n ? (n === 1 ? 's' : `s^${n}`) : ''}${poles.map((p) => `(1 + s/${s4(p)})`).join('') || (n ? '' : '1')}]`;
  const lines = [
    `${form}; 20 log K = ${s4(kDb)} dB`,
    n === 0 ? `No poles at the origin: the plot starts flat at ${s4(kDb)} dB` : `${n} pole${n === 1 ? '' : 's'} at the origin: the plot starts with a slope of ${s4(startSlope)} dB/decade and passes ${s4(kDb)} dB at ω = 1 rad/s`,
    ...corners.map(
      (c) =>
        `Corner at ω = ${s4(c.w)} rad/s (${c.count === 1 ? c.kind : `${c.count} ${c.kind}s`}): the slope goes from ${s4(c.slopeAfter - (c.kind === 'zero' ? 20 : -20) * c.count)} to ${s4(c.slopeAfter)} dB/decade; asymptote ${s4(c.asym)} dB, exact ${s4(c.exact)} dB`,
    ),
    wgc === null ? 'The exact magnitude never crosses 0 dB, so there is no gain crossover and no phase margin' : `Gain crossover: exact |G| = 1 (0 dB) at ω = ${s4(wgc)} rad/s${wgcAsym !== null ? `; the asymptotes cross 0 dB at ω ≈ ${s4(wgcAsym)} rad/s` : ''}`,
    wgc === null || pm === null ? 'Phase margin: not defined' : `Phase at ω_gc = ${s4(bodePhase(input, wgc))}°, so the phase margin = 180° + phase = ${s4(pm)}°`,
    wpc === null || gm === null ? 'The phase never reaches −180°, so the gain margin is infinite' : `Phase crossover (phase = −180°) at ω = ${s4(wpc)} rad/s, where |G| = ${s4(-gm)} dB, so the gain margin = ${s4(gm)} dB`,
  ];
  const edge = (pm !== null && Math.abs(pm) < 1e-6) || (gm !== null && Math.abs(gm) < 1e-6);
  const stable = (pm === null || pm > 0) && (gm === null || gm > 0);
  const answer =
    wgc === null
      ? bodeExactDb(input, 1e-4) < 0
        ? `No gain crossover: |G| < 1 at every frequency, so the closed loop is stable.`
        : `No gain crossover: |G| > 1 at every frequency; gain margin ${gm === null ? 'infinite' : `${s4(gm)} dB`}.`
      : `Gain crossover ${s4(wgc)} rad/s, phase margin ${s4(pm!)}°, gain margin ${gm === null ? 'infinite' : `${s4(gm)} dB`}: closed loop ${edge ? 'on the edge of stability (marginally stable)' : stable ? 'stable' : 'unstable'}.`;
  return { input, kDb, startSlope, endSlope, corners, wgcAsym, wgc, pm, wpc, gm, lines, answer };
}
