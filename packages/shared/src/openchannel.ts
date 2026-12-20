/**
 * Uniform flow in an open channel (Manning and Chézy), SI units, g = 9.81 m/s².
 *   A = (b + z·y)·y,  P = b + 2y·√(1 + z²),  R = A/P,  T = b + 2z·y
 *   V = (1/n)·R^(2/3)·S^(1/2),  Q = A·V,  Chézy C = R^(1/6)/n so V = C·√(R·S)
 *   Froude Fr = V/√(g·A/T); critical depth from Q²·T/(g·A³) = 1.
 * Rectangle: z = 0. Triangle: b = 0. Either Q from the depth, or the normal depth from Q (bisection,
 * Q grows with y). The most economical section of the same shape and area has R = y/2.
 * Deterministic, no AI.
 */

export const OPEN_CHANNEL_LIMITS = { maxWidth: 100, maxSlope: 10, maxDepth: 50, maxQ: 100000, minN: 0.008, maxN: 0.2, maxS: 0.5 } as const;
export const OPEN_CHANNEL_G = 9.81;

export type ChannelShape = 'rect' | 'trap' | 'tri';
export type ChannelMode = 'flow' | 'depth';

export interface OpenChannelInput {
  shape: ChannelShape;
  mode: ChannelMode;
  /** Bottom width, m (0 for a triangle). */
  b: number;
  /** Side slope, horizontal per 1 vertical (0 for a rectangle). */
  z: number;
  /** Depth, m (flow mode). */
  y: number;
  /** Discharge, m³/s (depth mode). */
  q: number;
  n: number;
  s: number;
}

export interface ChannelSection {
  y: number;
  area: number;
  perimeter: number;
  radius: number;
  top: number;
  velocity: number;
  discharge: number;
}

export interface OpenChannelResult {
  input: OpenChannelInput;
  section: ChannelSection;
  chezy: number;
  froude: number;
  regime: 'subcritical' | 'critical' | 'supercritical';
  critical: number;
  /** Most economical section of the same shape and area. */
  best: ChannelSection & { b: number; z: number };
  answer: string;
}

export const ocFmt = (v: number) => {
  const s = String(Number(v.toPrecision(4)));
  return s.startsWith('-') ? `−${s.slice(1)}` : s;
};

function readNumber(t: string): number | undefined {
  const s = t.trim();
  if (!s) return undefined;
  const v = Number(s);
  return Number.isFinite(v) ? v : undefined;
}

/** A slope such as 0.0005, 1/2000 or 1 in 2000. */
export function readSlope(t: string): number | undefined {
  const s = t.trim().toLowerCase();
  const m = s.match(/^1\s*(?:\/|in)\s*(\d+(?:\.\d+)?)$/);
  if (m) return Number(m[1]) > 0 ? 1 / Number(m[1]) : undefined;
  return readNumber(s);
}

export function parseOpenChannel(shape: ChannelShape, mode: ChannelMode, bText: string, zText: string, yqText: string, nText: string, sText: string): { values?: OpenChannelInput; error?: string } {
  const L = OPEN_CHANNEL_LIMITS;
  let b = 0;
  let z = 0;
  if (shape !== 'tri') {
    const v = readNumber(bText);
    if (v === undefined || v < 0 || v > L.maxWidth || (shape === 'rect' && v === 0)) return { error: `Bottom width b must be a number ${shape === 'rect' ? 'more than 0' : 'from 0'} up to ${L.maxWidth} m.` };
    b = v;
  }
  if (shape !== 'rect') {
    const v = readNumber(zText);
    if (v === undefined || v < 0 || v > L.maxSlope || (shape === 'tri' && v === 0)) return { error: `Side slope z (horizontal per 1 vertical) must be ${shape === 'tri' ? 'more than 0' : 'from 0'} up to ${L.maxSlope}.` };
    z = v;
  }
  if (shape === 'trap' && b === 0 && z === 0) return { error: 'A trapezoid needs a bottom width or a side slope (or both) above 0.' };
  let y = 0;
  let q = 0;
  if (mode === 'flow') {
    const v = readNumber(yqText);
    if (v === undefined || v <= 0 || v > L.maxDepth) return { error: `Depth y must be more than 0 and at most ${L.maxDepth} m.` };
    y = v;
  } else {
    const v = readNumber(yqText);
    if (v === undefined || v <= 0 || v > L.maxQ) return { error: `Discharge Q must be more than 0 and at most ${L.maxQ} m³/s.` };
    q = v;
  }
  const n = readNumber(nText);
  if (n === undefined || n < L.minN || n > L.maxN) return { error: `Manning's n must be from ${L.minN} to ${L.maxN} (finished concrete about 0.013, clean earth about 0.022).` };
  const s = readSlope(sText);
  if (s === undefined || s <= 0 || s >= L.maxS) return { error: `Bed slope S must be a number such as 0.0005, 1/2000 or 1 in 2000, more than 0 and below ${L.maxS}.` };
  if (mode === 'depth' && channelSection(b, z, L.maxDepth, n, s).discharge < q) return { error: `That discharge needs a depth over ${L.maxDepth} m in this channel; make it wider or steeper, or ask for less flow.` };
  return { values: { shape, mode, b, z, y, q, n, s } };
}

export function channelSection(b: number, z: number, y: number, n: number, s: number): ChannelSection {
  const area = (b + z * y) * y;
  const perimeter = b + 2 * y * Math.sqrt(1 + z * z);
  const radius = area / perimeter;
  const top = b + 2 * z * y;
  const velocity = (Math.pow(radius, 2 / 3) * Math.sqrt(s)) / n;
  return { y, area, perimeter, radius, top, velocity, discharge: area * velocity };
}

/** Smallest y in (0, hi] with f(y) ≥ target, for an increasing f, by bisection. */
function bisect(f: (y: number) => number, target: number, hi = 1000): number {
  let lo = 0;
  let up = hi;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + up) / 2;
    if (f(mid) < target) lo = mid;
    else up = mid;
  }
  return (lo + up) / 2;
}

export function solveOpenChannel(input: OpenChannelInput): OpenChannelResult {
  const { b, z, n, s } = input;
  const y = input.mode === 'flow' ? input.y : bisect((d) => channelSection(b, z, d, n, s).discharge, input.q, OPEN_CHANNEL_LIMITS.maxDepth);
  const section = channelSection(b, z, y, n, s);
  const Q = section.discharge;
  const chezy = Math.pow(section.radius, 1 / 6) / n;
  const froude = section.velocity / Math.sqrt((OPEN_CHANNEL_G * section.area) / section.top);
  // Q²T/(gA³) falls as the depth rises, so search on its inverse.
  const critical = bisect((d) => {
    const A = (b + z * d) * d;
    const T = b + 2 * z * d;
    return (OPEN_CHANNEL_G * A * A * A) / T;
  }, Q * Q);
  const regime = Math.abs(froude - 1) < 0.005 ? 'critical' : froude < 1 ? 'subcritical' : 'supercritical';
  // Most economical section with the same area: R = y/2.
  const A = section.area;
  let best: OpenChannelResult['best'];
  if (input.shape === 'rect') {
    const yb = Math.sqrt(A / 2);
    best = { ...channelSection(2 * yb, 0, yb, n, s), b: 2 * yb, z: 0 };
  } else if (input.shape === 'tri') {
    const yb = Math.sqrt(A);
    best = { ...channelSection(0, 1, yb, n, s), b: 0, z: 1 };
  } else {
    const k = Math.sqrt(1 + z * z);
    const yb = Math.sqrt(A / (2 * k - z));
    best = { ...channelSection(2 * yb * (k - z), z, yb, n, s), b: 2 * yb * (k - z), z };
  }
  const f = ocFmt;
  const head = input.mode === 'flow' ? `Q = ${f(Q)} m³/s at depth ${f(y)} m` : `Normal depth y = ${f(y)} m carries Q = ${f(Q)} m³/s`;
  const answer = `${head} (V = ${f(section.velocity)} m/s, R = ${f(section.radius)} m). The flow is ${regime}: Fr = ${f(froude)}, critical depth ${f(critical)} m.`;
  return { input, section, chezy, froude, regime, critical, best, answer };
}
