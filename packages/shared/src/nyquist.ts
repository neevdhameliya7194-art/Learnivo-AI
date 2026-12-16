/**
 * Nyquist plot and the Nyquist stability criterion for an open-loop transfer function
 * G(s)H(s) = K ÷ [s^type (1 + sT1)(1 + sT2)…] with type 0, 1 or 2 and up to three real time constants.
 * The polar plot for ω > 0 and its mirror image, the phase and gain crossovers, the gain and phase
 * margins, the critical gain, and the closed-loop stability from the number of encirclements of −1
 * (counted from the full Nyquist contour, including the small detour round poles at the origin).
 * Deterministic, no AI.
 */

export interface NyquistInput {
  k: number;
  /** Poles at the origin: 0, 1 or 2. */
  type: number;
  /** Time constants T of the (1 + sT) factors, seconds. */
  ts: number[];
}

export interface NyquistPoint {
  w: number;
  re: number;
  im: number;
}

export interface NyquistResult {
  input: NyquistInput;
  /** The polar plot for ω > 0, from low to high frequency. */
  points: NyquistPoint[];
  /** Phase crossover (rad/s) where the phase is −180°, and |G| there; null when the phase never reaches −180°. */
  wpc: number | null;
  magPc: number | null;
  /** Gain margin as a ratio and in dB; null when there is no phase crossover. */
  gm: number | null;
  gmDb: number | null;
  /** The gain K at which the loop becomes marginally stable; null without a phase crossover. */
  kCrit: number | null;
  /** Gain crossover (rad/s) where |G| = 1, and the phase margin in degrees; null when |G| < 1 everywhere. */
  wgc: number | null;
  pm: number | null;
  /** Clockwise encirclements of −1 and closed-loop poles in the right half-plane (P = 0 here). */
  n: number;
  z: number;
  stable: boolean;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showNyquist = s4;

type C = [number, number];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: C, b: C): C => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};

/** G(s) at any complex s. */
export function nyquistG(input: NyquistInput, s: C): C {
  let den: C = [1, 0];
  for (let i = 0; i < input.type; i++) den = mul(den, s);
  for (const t of input.ts) den = mul(den, [1 + t * s[0], t * s[1]]);
  return div([input.k, 0], den);
}

const phaseDeg = (input: NyquistInput, w: number) => -90 * input.type - input.ts.reduce((a, t) => a + (Math.atan(w * t) * 180) / Math.PI, 0);
const mag = (input: NyquistInput, w: number) => input.k / (w ** input.type * input.ts.reduce((a, t) => a * Math.sqrt(1 + w * w * t * t), 1));

/** Root of a decreasing function between 1e−9 and 1e9 rad/s, by bisection on log ω. */
function bisect(f: (w: number) => number): number {
  let lo = -9;
  let hi = 9;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(10 ** mid) > 0) lo = mid;
    else hi = mid;
  }
  return 10 ** ((lo + hi) / 2);
}

/** Clockwise encirclements of −1 by G along the Nyquist contour (up the jω axis, detour right of the origin, large arc back). */
function encirclements(input: NyquistInput): number {
  const eps = 1e-6;
  const big = 1e6;
  const path: C[] = [];
  const per = 4000;
  // −j∞ … −jε
  for (let i = 0; i <= per; i++) path.push([0, -(10 ** (6 - (12 * i) / per))]);
  // small detour s = ε·e^{jθ}, θ from −90° to 90°
  for (let i = 1; i < 720; i++) {
    const th = -Math.PI / 2 + (Math.PI * i) / 720;
    path.push([eps * Math.cos(th), eps * Math.sin(th)]);
  }
  // +jε … +j∞
  for (let i = 0; i <= per; i++) path.push([0, 10 ** (-6 + (12 * i) / per)]);
  // large arc s = R·e^{jθ}, θ from 90° down to −90°
  for (let i = 1; i < 720; i++) {
    const th = Math.PI / 2 - (Math.PI * i) / 720;
    path.push([big * Math.cos(th), big * Math.sin(th)]);
  }
  let total = 0;
  let prev: number | null = null;
  let first: number | null = null;
  for (const s of path) {
    const g = nyquistG(input, s);
    const a = Math.atan2(g[1], g[0] + 1);
    if (prev !== null) {
      let d = a - prev;
      while (d > Math.PI) d -= 2 * Math.PI;
      while (d < -Math.PI) d += 2 * Math.PI;
      total += d;
    } else first = a;
    prev = a;
  }
  // Close the loop back to the first point.
  let d = first! - prev!;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  total += d;
  // Counter-clockwise turns are positive; the criterion counts clockwise ones.
  return 0 - Math.round(total / (2 * Math.PI));
}

export function parseNyquist(k: string, type: string, ts: string): { values?: NyquistInput; error?: string } {
  const kv = Number(k.trim());
  if (!k.trim() || !Number.isFinite(kv)) return { error: 'Enter the gain K as a number.' };
  if (kv <= 0 || kv > 1e6) return { error: 'Keep the gain K above 0 and at most 1000000.' };
  const tv = Number(type.trim());
  if (!type.trim() || !Number.isInteger(tv) || tv < 0 || tv > 2) return { error: 'The type (poles at the origin) must be 0, 1 or 2.' };
  const parts = ts
    .split(/[,\s]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (parts.length > 3) return { error: 'Give at most three time constants.' };
  const list: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v)) return { error: `“${p}” is not a number. Separate the time constants with commas.` };
    if (v <= 0 || v > 1000) return { error: 'Keep each time constant above 0 and at most 1000 s.' };
    list.push(v);
  }
  if (tv + list.length === 0) return { error: 'With type 0 and no time constants G is just a constant K. Add a time constant.' };
  if (tv === 2 && list.length === 0) return { error: 'K/s² alone keeps the closed loop on the edge of stability (poles on the jω axis). Add a time constant.' };
  return { values: { k: kv, type: tv, ts: list } };
}

export function solveNyquist(input: NyquistInput): NyquistResult {
  const { k, type, ts } = input;
  const order = type + ts.length;
  // Phase crossover: the phase falls from −90°·type to −90°·order, so it crosses −180° only when type < 2 and order ≥ 3.
  const wpc = type < 2 && order >= 3 ? bisect((w) => phaseDeg(input, w) + 180) : null;
  const magPc = wpc === null ? null : mag(input, wpc);
  const gm = magPc === null ? null : 1 / magPc;
  const gmDb = gm === null ? null : 20 * Math.log10(gm);
  const kCrit = gm === null ? null : k * gm;
  // Gain crossover: |G| falls from K (type 0) or ∞ to 0.
  const wgc = type === 0 && k <= 1 ? null : bisect((w) => mag(input, w) - 1);
  const pm = wgc === null ? null : 180 + phaseDeg(input, wgc);
  const n = encirclements(input);
  const z = n;
  const stable = z === 0;

  // Polar plot points from very low to very high frequency.
  const points: NyquistPoint[] = [];
  for (let i = 0; i <= 600; i++) {
    const w = 10 ** (-3 + (7 * i) / 600);
    const g = nyquistG(input, [0, w]);
    points.push({ w, re: g[0], im: g[1] });
  }

  const sT = (t: number) => (t === 1 ? 's' : `${s4(t)}s`);
  const wT = (t: number) => (t === 1 ? 'ω' : `${s4(t)}ω`);
  const gText = `G(s)H(s) = ${s4(k)}/(${type ? (type === 1 ? 's' : 's²') : ''}${ts.map((t) => `(1 + ${sT(t)})`).join('')})`;
  const poles = [...(type ? [`${type === 1 ? 'one pole' : 'two poles'} at the origin`] : []), ...ts.map((t) => `s = −${s4(1 / t)}`)];
  const lines = [
    `${gText}: open-loop poles: ${poles.join(', ')}; none in the right half-plane, so P = 0`,
    `Phase φ(ω) = ${type ? `−${90 * type}° ` : ''}${ts.map((t) => `− tan⁻¹(${wT(t)})`).join(' ')}; magnitude |G(jω)| = ${s4(k)}/(${type ? (type === 1 ? 'ω' : 'ω²') : ''}${ts.map((t) => `√(1 + (${wT(t)})²)`).join('·')})`,
    wpc !== null
      ? `Phase crossover: φ = −180° at ω = ${s4(wpc)} rad/s, where |G| = ${s4(magPc!)}, so the plot cuts the negative real axis at −${s4(magPc!)}`
      : type === 2
        ? 'The phase is below −180° at every frequency, so the plot never cuts the negative real axis: there is no phase crossover and no gain margin'
        : `The phase only approaches −${90 * order}°, never −180°, so the plot never cuts the negative real axis: the gain margin is unlimited`,
    wpc !== null
      ? `Gain margin = 1/${s4(magPc!)} = ${s4(gm!)} (${s4(gmDb!)} dB); the loop is on the edge of stability at K = ${s4(k)} × ${s4(gm!)} = ${s4(kCrit!)}`
      : 'No critical gain: raising K cannot move the crossing of the negative real axis past −1',
    wgc !== null
      ? `Gain crossover: |G| = 1 at ω = ${s4(wgc)} rad/s, where φ = ${s4(phaseDeg(input, wgc))}°, so the phase margin = 180° + φ = ${s4(pm!)}°`
      : `|G| ≤ K = ${s4(k)} ≤ 1 at every frequency, so there is no gain crossover and the phase margin is unlimited`,
    `Nyquist criterion: N = ${n} clockwise encirclement${n === 1 ? '' : 's'} of −1 + j0 and P = 0, so Z = N + P = ${z} closed-loop pole${z === 1 ? '' : 's'} in the right half-plane: ${stable ? 'stable' : 'unstable'}`,
  ];
  const margins = [gm !== null ? `GM = ${s4(gm)} (${s4(gmDb!)} dB)` : 'GM unlimited', pm !== null ? `PM = ${s4(pm)}°` : 'PM unlimited'];
  const answer = stable
    ? `Stable: ${margins.join(', ')}; −1 is not encircled.`
    : `Unstable: ${z} closed-loop pole${z === 1 ? '' : 's'} in the right half-plane (N = ${n}); ${type === 2 ? 'PM' : 'GM'} ${type === 2 ? `= ${s4(pm!)}°` : `= ${s4(gm!)}`}.`;
  return { input, points, wpc, magPc, gm, gmDb, kCrit, wgc, pm, n, z, stable, lines, answer };
}
