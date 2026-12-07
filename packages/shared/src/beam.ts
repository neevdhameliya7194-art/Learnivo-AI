/**
 * Statically determinate beams: support reactions, shear force and bending moment.
 * Deterministic, no AI. Units are whatever the student uses consistently (the screen says kN and m).
 *
 * Conventions: x runs from the left end. Loads are positive downward. An applied couple is positive
 * clockwise. Shear is positive when the left part pushes up; bending moment is positive when sagging.
 */

export const BEAM_LIMITS = { loads: 12, maxLength: 1000 } as const;

export type BeamKind = 'simple' | 'fixed-left' | 'fixed-right';

export type BeamLoad =
  | { type: 'point'; p: number; x: number }
  /** Distributed load varying linearly from w1 at `from` to w2 at `to` (uniform when equal). */
  | { type: 'dist'; w1: number; w2: number; from: number; to: number }
  | { type: 'moment'; m: number; x: number };

export interface BeamInput {
  length: number;
  kind: BeamKind;
  /** Support positions for a simply supported beam (overhangs allowed). */
  a: number;
  b: number;
  loads: BeamLoad[];
}

const EPS = 1e-9;

/** A number for display: at most 3 decimals, no trailing zeros, no "-0". */
export function fmtBeam(v: number): string {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r).replace('-', '−');
}

export function describeLoad(l: BeamLoad): string {
  if (l.type === 'point') return `${l.p < 0 ? 'Upward point' : 'Point'} load ${fmtBeam(Math.abs(l.p))} kN at x = ${fmtBeam(l.x)} m`;
  if (l.type === 'moment') return `${l.m < 0 ? 'Anticlockwise' : 'Clockwise'} couple ${fmtBeam(Math.abs(l.m))} kN·m at x = ${fmtBeam(l.x)} m`;
  return l.w1 === l.w2
    ? `Uniform load ${fmtBeam(l.w1)} kN/m from x = ${fmtBeam(l.from)} to ${fmtBeam(l.to)} m`
    : `Varying load ${fmtBeam(l.w1)} to ${fmtBeam(l.w2)} kN/m from x = ${fmtBeam(l.from)} to ${fmtBeam(l.to)} m`;
}

/**
 * Loads, one per line (or separated by ";"):
 *   P 10 at 2          point load of 10 at x = 2 (negative = upward)
 *   UDL 5 from 0 to 4  uniform load; "UDL 5" alone covers the whole beam
 *   UVL 0 to 6 from 0 to 3   load varying from 0 to 6
 *   M 8 at 3           clockwise couple (add "anticlockwise" or use a negative value)
 */
export function parseLoads(text: string, length: number): { loads?: BeamLoad[]; error?: string } {
  const lines = text.split(/[\n;]+/).map((s) => s.trim()).filter(Boolean);
  if (lines.length > BEAM_LIMITS.loads) return { error: `Use at most ${BEAM_LIMITS.loads} loads.` };
  const loads: BeamLoad[] = [];
  for (const line of lines) {
    const t = line.toLowerCase().replace(/[−–]/g, '-');
    const nums = (t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const word = /^[a-z]+/.exec(t)?.[0] ?? '';
    const inside = (x: number) => x >= -EPS && x <= length + EPS;
    const where = `on a beam ${fmtBeam(length)} m long`;
    if (/^(udl|w|uniform)$/.test(word)) {
      if (nums.length !== 1 && nums.length !== 3) return { error: `"${line}": write a uniform load as "UDL 5 from 0 to 4", or "UDL 5" for the whole beam.` };
      const [w, from = 0, to = length] = nums as [number, number?, number?];
      if (w === 0) return { error: `"${line}": the load is 0.` };
      if (!inside(from) || !inside(to) || to - from < EPS) return { error: `"${line}": the load must run from a smaller x to a larger x ${where}.` };
      loads.push({ type: 'dist', w1: w, w2: w, from, to });
    } else if (/^(uvl|tri|triangular|vary|varying)$/.test(word)) {
      if (nums.length !== 4) return { error: `"${line}": write a varying load as "UVL 0 to 6 from 0 to 3" (intensity at the start and the end, then where it starts and ends).` };
      const [w1, w2, from, to] = nums as [number, number, number, number];
      if (w1 === 0 && w2 === 0) return { error: `"${line}": the load is 0.` };
      if (!inside(from) || !inside(to) || to - from < EPS) return { error: `"${line}": the load must run from a smaller x to a larger x ${where}.` };
      loads.push({ type: 'dist', w1, w2, from, to });
    } else if (/^(m|moment|couple)$/.test(word)) {
      if (nums.length !== 2) return { error: `"${line}": write a couple as "M 8 at 3".` };
      const [m, x] = nums as [number, number];
      if (m === 0) return { error: `"${line}": the couple is 0.` };
      if (!inside(x)) return { error: `"${line}": x = ${fmtBeam(x)} is not ${where}.` };
      loads.push({ type: 'moment', m: /anti|acw|ccw/.test(t) ? -m : m, x });
    } else if (/^(p|point|load|f)$/.test(word) || (word === '' && nums.length === 2)) {
      if (nums.length !== 2) return { error: `"${line}": write a point load as "P 10 at 2".` };
      const [p, x] = nums as [number, number];
      if (p === 0) return { error: `"${line}": the load is 0.` };
      if (!inside(x)) return { error: `"${line}": x = ${fmtBeam(x)} is not ${where}.` };
      loads.push({ type: 'point', p: /\bup/.test(t) ? -p : p, x });
    } else {
      return { error: `"${line}" is not a load. Start each line with P (point load), UDL, UVL (varying load) or M (couple).` };
    }
  }
  return { loads };
}

export function checkBeam(input: BeamInput): string | null {
  const { length, kind, a, b } = input;
  if (!Number.isFinite(length) || length <= 0 || length > BEAM_LIMITS.maxLength) return `The length must be more than 0 and at most ${BEAM_LIMITS.maxLength} m.`;
  if (kind === 'simple') {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Type where the two supports are.';
    if (a < -EPS || b > length + EPS) return `The supports must be on the beam, between 0 and ${fmtBeam(length)} m.`;
    if (b - a < EPS) return 'Support B must be to the right of support A.';
  }
  return null;
}

/** Resultant of a distributed load and where it acts. */
function resultant(l: Extract<BeamLoad, { type: 'dist' }>): { force: number; at: number } {
  const len = l.to - l.from;
  const force = ((l.w1 + l.w2) / 2) * len;
  const at = Math.abs(l.w1 + l.w2) < EPS ? l.from + len / 2 : l.from + (len * (l.w1 + 2 * l.w2)) / (3 * (l.w1 + l.w2));
  return { force, at };
}

export interface BeamSection {
  x: number;
  vLeft: number;
  vRight: number;
  mLeft: number;
  mRight: number;
}

export interface BeamResult {
  reactions: { label: string; value: number; text: string }[];
  steps: string[];
  /** Shear and moment just left and just right of every point where something changes. */
  sections: BeamSection[];
  maxSagging: { x: number; value: number } | null;
  maxHogging: { x: number; value: number } | null;
  maxShear: { x: number; value: number };
  zeroShear: number[];
  contraflexure: number[];
  /** Points for drawing; a jump appears as two samples at the same x. */
  samples: { x: number; v: number; m: number }[];
}

/** Input must pass checkBeam. */
export function analyseBeam(input: BeamInput): BeamResult {
  const { length: L, kind, loads } = input;
  const steps: string[] = [];
  const reactions: BeamResult['reactions'] = [];
  // Everything that acts on the beam: upward forces, clockwise couples, distributed loads.
  const forces: { x: number; up: number }[] = [];
  const couples: { x: number; cw: number }[] = [];
  const dists = loads.filter((l): l is Extract<BeamLoad, { type: 'dist' }> => l.type === 'dist');
  let total = 0;
  for (const l of loads) {
    if (l.type === 'point') {
      forces.push({ x: l.x, up: -l.p });
      total += l.p;
    } else if (l.type === 'moment') couples.push({ x: l.x, cw: l.m });
    else total += resultant(l).force;
  }
  const direction = (v: number) => (v < -EPS ? ' It acts downward: the support has to hold the beam down.' : '');
  /** Clockwise moment of all the loads about the point x = o, with the working. */
  const momentAbout = (o: number) => {
    const terms: string[] = [];
    let sum = 0;
    for (const l of loads) {
      if (l.type === 'point') {
        sum += l.p * (l.x - o);
        terms.push(`${fmtBeam(l.p)} × ${fmtBeam(l.x - o)}`);
      } else if (l.type === 'dist') {
        const r = resultant(l);
        sum += r.force * (r.at - o);
        terms.push(`${fmtBeam(r.force)} × ${fmtBeam(r.at - o)}`);
      } else {
        sum += l.m;
        terms.push(`${fmtBeam(l.m)} (couple)`);
      }
    }
    return { sum, text: terms.length ? terms.join(' + ') : '0' };
  };
  for (const l of dists) {
    const r = resultant(l);
    steps.push(`${describeLoad(l)}: resultant ${fmtBeam(r.force)} kN acting at x = ${fmtBeam(r.at)} m.`);
  }
  steps.push(`Total downward load W = ${fmtBeam(total)} kN.`);

  if (kind === 'simple') {
    const { a, b } = input;
    const mo = momentAbout(a);
    const rb = mo.sum / (b - a);
    const ra = total - rb;
    steps.push(`Moments about A (x = ${fmtBeam(a)} m), clockwise positive: R_B × ${fmtBeam(b - a)} = ${mo.text} = ${fmtBeam(mo.sum)} kN·m.`);
    steps.push(`R_B = ${fmtBeam(mo.sum)} / ${fmtBeam(b - a)} = ${fmtBeam(rb)} kN.${direction(rb)}`);
    steps.push(`Vertical forces: R_A = W − R_B = ${fmtBeam(total)} − ${fmtBeam(rb)} = ${fmtBeam(ra)} kN.${direction(ra)}`);
    forces.push({ x: a, up: ra }, { x: b, up: rb });
    reactions.push({ label: 'R_A', value: ra, text: `${fmtBeam(ra)} kN at x = ${fmtBeam(a)} m` }, { label: 'R_B', value: rb, text: `${fmtBeam(rb)} kN at x = ${fmtBeam(b)} m` });
  } else {
    const wall = kind === 'fixed-left' ? 0 : L;
    const mo = momentAbout(wall);
    // Sagging-positive bending moment at the wall.
    const mWall = kind === 'fixed-left' ? -mo.sum : mo.sum;
    steps.push(`Vertical forces: the fixed end carries R = W = ${fmtBeam(total)} kN.${direction(total)}`);
    steps.push(`Moments about the fixed end (x = ${fmtBeam(wall)} m), clockwise positive: ${mo.text} = ${fmtBeam(mo.sum)} kN·m.`);
    steps.push(`Fixing moment = ${fmtBeam(Math.abs(mWall))} kN·m${Math.abs(mWall) < EPS ? '' : mWall < 0 ? ' (hogging: the top of the beam is in tension at the wall)' : ' (sagging at the wall)'}.`);
    forces.push({ x: wall, up: total });
    if (kind === 'fixed-left') couples.push({ x: 0, cw: mWall });
    reactions.push({ label: 'R', value: total, text: `${fmtBeam(total)} kN at the fixed end` }, { label: 'M', value: mWall, text: `${fmtBeam(Math.abs(mWall))} kN·m fixing moment${Math.abs(mWall) < EPS ? '' : mWall < 0 ? ' (hogging)' : ' (sagging)'}` });
  }

  /** Shear and moment just left (side −1) or just right (side +1) of x. */
  const at = (x: number, side: -1 | 1) => {
    const before = (p: number) => p < x - EPS || (Math.abs(p - x) <= EPS && side > 0);
    let v = 0;
    let m = 0;
    for (const f of forces) {
      if (before(f.x)) {
        v += f.up;
        m += f.up * (x - f.x);
      }
    }
    for (const c of couples) if (before(c.x)) m += c.cw;
    for (const d of dists) {
      const t = Math.min(x, d.to) - d.from;
      if (t <= 0) continue;
      const k = (d.w2 - d.w1) / (d.to - d.from);
      const f = d.w1 * t + (k * t * t) / 2;
      const q = (d.w1 * t * t) / 2 + (k * t * t * t) / 3;
      v -= f;
      m -= f * (x - d.from) - q;
    }
    return { v, m };
  };

  const marks = [0, L, ...forces.map((f) => f.x), ...couples.map((c) => c.x), ...dists.flatMap((d) => [d.from, d.to])];
  const xs = [...new Set(marks.map((x) => Math.round(Math.min(L, Math.max(0, x)) * 1e9) / 1e9))].sort((p, q) => p - q);
  const bisect = (lo: number, hi: number, f: (x: number) => number) => {
    let flo = f(lo);
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      const fm = f(mid);
      if (flo * fm <= 0) hi = mid;
      else {
        lo = mid;
        flo = fm;
      }
    }
    return (lo + hi) / 2;
  };
  /** Sign changes of f strictly inside (lo, hi), looking at 8 slices so that a curve with two crossings is not missed. */
  const crossings = (lo: number, hi: number, f: (x: number) => number): number[] => {
    const out: number[] = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const p = lo + ((hi - lo) * i) / n + (i === 0 ? (hi - lo) * 1e-7 : 0);
      const q = lo + ((hi - lo) * (i + 1)) / n - (i === n - 1 ? (hi - lo) * 1e-7 : 0);
      const fp = f(p);
      const fq = f(q);
      if (Math.abs(fq) <= 1e-9 && i < n - 1) {
        // Exactly zero on a slice boundary (the middle of a symmetric span): a crossing only if the sign differs on the two sides.
        if (fp * f(q + (hi - lo) / (2 * n)) < -1e-18) out.push(q);
      }
      else if (fp * fq < 0 && Math.abs(fp) > 1e-9 && Math.abs(fq) > 1e-9) out.push(bisect(p, q, f));
    }
    return out;
  };
  const tidy = (list: number[]) => [...new Set(list.map((x) => Math.round(x * 1e6) / 1e6))].sort((p, q) => p - q);

  const zeroShear: number[] = [];
  const contraflexure: number[] = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const lo = xs[i]!;
    const hi = xs[i + 1]!;
    const zs = crossings(lo, hi, (x) => at(x, 1).v);
    zeroShear.push(...zs);
    const cuts = [lo, ...zs, hi];
    for (let j = 0; j + 1 < cuts.length; j++) contraflexure.push(...crossings(cuts[j]!, cuts[j + 1]!, (x) => at(x, 1).m));
  }
  // A point load or reaction where the shear changes sign is also where the moment peaks.
  const sections: BeamSection[] = xs.map((x) => {
    const l = x <= EPS ? { v: 0, m: 0 } : at(x, -1);
    const r = x >= L - EPS ? { v: 0, m: 0 } : at(x, 1);
    return { x, vLeft: l.v, vRight: r.v, mLeft: l.m, mRight: r.m };
  });
  for (const s of sections) if (s.vLeft * s.vRight < -EPS && s.x > EPS && s.x < L - EPS) zeroShear.push(s.x);

  const candidates: { x: number; m: number; v: number }[] = [];
  for (const s of sections) candidates.push({ x: s.x, m: s.mLeft, v: s.vLeft }, { x: s.x, m: s.mRight, v: s.vRight });
  for (const x of zeroShear) candidates.push({ x, ...at(x, 1) });
  let maxSagging: BeamResult['maxSagging'] = null;
  let maxHogging: BeamResult['maxHogging'] = null;
  let maxShear = { x: 0, value: 0 };
  for (const c of candidates) {
    if (c.m > 1e-7 && (!maxSagging || c.m > maxSagging.value + 1e-9)) maxSagging = { x: c.x, value: c.m };
    if (c.m < -1e-7 && (!maxHogging || c.m < maxHogging.value - 1e-9)) maxHogging = { x: c.x, value: c.m };
    if (Math.abs(c.v) > Math.abs(maxShear.value) + 1e-9) maxShear = { x: c.x, value: c.v };
  }

  const samples: BeamResult['samples'] = [{ x: 0, v: 0, m: 0 }];
  const per = 16;
  for (let i = 0; i + 1 < xs.length; i++) {
    const lo = xs[i]!;
    const hi = xs[i + 1]!;
    for (let j = 0; j <= per; j++) {
      const x = lo + ((hi - lo) * j) / per;
      samples.push({ x, ...at(x, j === 0 ? 1 : -1) });
    }
  }
  samples.push({ x: L, v: 0, m: 0 });

  return { reactions, steps, sections, maxSagging, maxHogging, maxShear, zeroShear: tidy(zeroShear), contraflexure: tidy(contraflexure).filter((x) => x > 1e-6 && x < L - 1e-6), samples };
}
