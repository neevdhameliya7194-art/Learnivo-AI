/**
 * Flat belt drives, open or crossed: speed of the driven pulley with slip, belt length (exact and
 * the usual textbook approximation), angle of contact, tension ratio T1/T2 = e^(μθ) on the pulley
 * that governs slipping, centrifugal tension and the power transmitted. Deterministic, no AI.
 */

export type BeltKind = 'open' | 'cross';

export interface BeltInput {
  kind: BeltKind;
  /** Driver and driven pulley diameters, mm. */
  d1: number;
  d2: number;
  /** Centre distance, mm. */
  c: number;
  /** Driver speed, rpm. */
  n1: number;
  /** Total slip, %. */
  slip: number;
  mu: number;
  /** Largest safe belt tension, N. */
  tmax: number;
  /** Belt mass per metre, kg/m (0 ignores centrifugal tension). */
  m: number;
}

export interface BeltResult {
  input: BeltInput;
  n2: number;
  /** Belt speed, m/s. */
  v: number;
  /** Exact and approximate length, m. */
  length: number;
  approx: number;
  /** Angle of contact on the smaller pulley (open) or either pulley (cross), radians. */
  theta: number;
  /** Angle of contact on the larger pulley, radians. */
  thetaBig: number;
  ratio: number;
  tc: number;
  t1: number;
  t2: number;
  /** Power, kW. */
  power: number;
  /** Speed for the most power (m > 0), m/s, or null. */
  vBest: number | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showBelt = s4;
const deg = (r: number) => (r * 180) / Math.PI;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseBelt(kind: BeltKind, d1: string, d2: string, c: string, n1: string, slip: string, mu: string, tmax: string, m: string): { values?: BeltInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [d1, 'the driver diameter (mm)', 20, 5000],
    [d2, 'the driven diameter (mm)', 20, 5000],
    [c, 'the centre distance (mm)', 50, 50000],
    [n1, 'the driver speed (rpm)', 1, 20000],
    [slip, 'the slip (%)', 0, 10],
    [mu, 'the coefficient of friction μ', 0.05, 1],
    [tmax, 'the largest belt tension (N)', 1, 1000000],
    [m, 'the belt mass per metre (kg/m)', 0, 100],
  ];
  const vals: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    vals.push(r.value!);
  }
  const [a, b, cc] = vals as [number, number, number];
  if (kind === 'open' && cc <= Math.abs(a - b) / 2) return { error: 'The centre distance is too small: the pulleys would overlap.' };
  if (kind === 'cross' && cc <= (a + b) / 2) return { error: 'A crossed belt needs a centre distance larger than the two radii added together.' };
  const v = (Math.PI * (a / 1000) * vals[3]!) / 60;
  if (vals[7]! * v * v >= vals[6]!) return { error: 'The belt runs so fast that centrifugal tension uses up all of the largest tension. Lower the speed or the mass.' };
  return { values: { kind, d1: a, d2: b, c: cc, n1: vals[3]!, slip: vals[4]!, mu: vals[5]!, tmax: vals[6]!, m: vals[7]! } };
}

export function solveBelt(input: BeltInput): BeltResult {
  const { kind, d1, d2, c, n1, slip, mu, tmax, m } = input;
  const r1 = d1 / 2000;
  const r2 = d2 / 2000;
  const x = c / 1000;
  const n2 = ((n1 * d1) / d2) * (1 - slip / 100);
  const v = (Math.PI * (d1 / 1000) * n1) / 60;
  let theta: number;
  let thetaBig: number;
  let length: number;
  let approx: number;
  if (kind === 'open') {
    const phi = Math.asin(Math.abs(r1 - r2) / x);
    theta = Math.PI - 2 * phi;
    thetaBig = Math.PI + 2 * phi;
    length = 2 * Math.sqrt(x * x - (r1 - r2) ** 2) + Math.max(r1, r2) * thetaBig + Math.min(r1, r2) * theta;
    approx = Math.PI * (r1 + r2) + 2 * x + (r1 - r2) ** 2 / x;
  } else {
    const phi = Math.asin((r1 + r2) / x);
    theta = Math.PI + 2 * phi;
    thetaBig = theta;
    length = 2 * Math.sqrt(x * x - (r1 + r2) ** 2) + (r1 + r2) * theta;
    approx = Math.PI * (r1 + r2) + 2 * x + (r1 + r2) ** 2 / x;
  }
  const ratio = Math.exp(mu * theta);
  const tc = m * v * v;
  const t1 = tmax - tc;
  const t2 = t1 / ratio;
  const power = ((t1 - t2) * v) / 1000;
  const vBest = m > 0 ? Math.sqrt(tmax / (3 * m)) : null;
  const small = d1 === d2 ? 'either pulley' : d1 < d2 ? 'the driver (smaller)' : 'the driven (smaller)';
  const lines = [
    `N2 = N1 × d1/d2 × (1 − s/100) = ${s4(n1)} × ${s4(d1)}/${s4(d2)} × ${s4(1 - slip / 100)} = ${s4(n2)} rpm`,
    `Belt speed v = πd1N1/60 = ${s4(v)} m/s`,
    kind === 'open'
      ? `Open belt: sin φ = |r1 − r2|/x = ${s4(Math.abs(r1 - r2) / x)}, so θ = 180° − 2φ = ${s4(deg(theta))}° on ${small}${d1 === d2 ? '' : ` and ${s4(deg(thetaBig))}° on the larger one`}`
      : `Crossed belt: sin φ = (r1 + r2)/x = ${s4((r1 + r2) / x)}, so θ = 180° + 2φ = ${s4(deg(theta))}° on both pulleys`,
    `Length: exact ${s4(length)} m; the textbook formula π(r1 + r2) + 2x + (r1 ${kind === 'open' ? '−' : '+'} r2)²/x gives ${s4(approx)} m`,
    `T1/T2 = e^(μθ) = e^(${s4(mu)} × ${s4(theta)}) = ${s4(ratio)} (θ in radians, on the pulley where slipping starts)`,
    m > 0 ? `Centrifugal tension Tc = mv² = ${s4(m)} × ${s4(v)}² = ${s4(tc)} N, so T1 = ${s4(tmax)} − ${s4(tc)} = ${s4(t1)} N` : `No belt mass given, so centrifugal tension is ignored: T1 = ${s4(t1)} N`,
    `T2 = T1 ÷ ${s4(ratio)} = ${s4(t2)} N; power = (T1 − T2)v = ${s4(power)} kW`,
  ];
  if (vBest !== null) lines.push(`Most power when Tc = Tmax/3, at v = √(Tmax/3m) = ${s4(vBest)} m/s (this drive runs at ${s4(v)} m/s)`);
  const answer = `Driven pulley ${s4(n2)} rpm; belt ${s4(length)} m; ${s4(deg(theta))}° of contact; ${s4(power)} kW.`;
  return { input, n2, v, length, approx, theta, thetaBig, ratio, tc, t1, t2, power, vBest, lines, answer };
}
