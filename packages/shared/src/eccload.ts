/**
 * Compression that does not act in the middle of a rectangular section b × d.
 * σ = P/A · (1 ± 6·ex/b ± 6·ey/d), compression positive. All corners stay compressed while
 * 6|ex|/b + 6|ey|/d ≤ 1: the load is inside the kern (a rhombus; on one axis the middle third).
 * On soil nothing can pull. With the load off one axis only and outside the middle third, the pressure
 * is a triangle of length 3(b/2 − e) with its centre under the load: σmax = 2P/(3(b/2 − e)·d).
 * Units: P in kN, b and d in m, e in mm, stresses in kPa. Deterministic, no AI.
 */

export interface EccLoadInput {
  p: number;
  b: number;
  d: number;
  ex: number;
  ey: number;
}

export interface EccLoadResult {
  input: EccLoadInput;
  area: number;
  mean: number;
  /** 6·ex/b and 6·ey/d with their signs. */
  kx: number;
  ky: number;
  /** Corner stresses: left bottom, right bottom, right top, left top (x to the right, y up). */
  corners: [number, number, number, number];
  max: number;
  min: number;
  /** Inside the kern (or on its edge). */
  inside: boolean;
  /** Pressure on a base that cannot pull, for a load off one axis only. */
  soil: { along: 'b' | 'd'; length: number; max: number; side: number } | null;
  working: string[];
  answer: string;
}

export const showEccLoad = (v: number): string => {
  const n = Number((Math.abs(v) < 1e-9 ? 0 : v).toPrecision(4)) + 0;
  return String(n).replace('-', '−');
};

export function solveEccLoad(input: EccLoadInput): EccLoadResult {
  const { p, b, d } = input;
  const ex = input.ex / 1000;
  const ey = input.ey / 1000;
  const area = b * d;
  const mean = p / area;
  const kx = (6 * ex) / b;
  const ky = (6 * ey) / d;
  const at = (sx: number, sy: number) => {
    const v = mean * (1 + sx * kx + sy * ky);
    return Math.abs(v) < mean * 1e-9 ? 0 : v;
  };
  const corners: EccLoadResult['corners'] = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)];
  const max = Math.max(...corners);
  const min = Math.min(...corners);
  const inside = Math.abs(kx) + Math.abs(ky) <= 1 + 1e-9;
  let soil: EccLoadResult['soil'] = null;
  if (!inside && (ex === 0 || ey === 0)) {
    const along = ex !== 0 ? 'b' : 'd';
    const [side, e, other] = along === 'b' ? [b, Math.abs(ex), d] : [d, Math.abs(ey), b];
    const length = 3 * (side / 2 - e);
    soil = { along, length, max: (2 * p) / (length * other), side };
  }
  const f = showEccLoad;
  const working = [
    `A = b·d = ${f(b)} × ${f(d)} = ${f(area)} m²`,
    `P/A = ${f(p)} / ${f(area)} = ${f(mean)} kPa`,
    `6·ex/b = 6 × ${f(ex)} / ${f(b)} = ${f(kx)}`,
    `6·ey/d = 6 × ${f(ey)} / ${f(d)} = ${f(ky)}`,
    `σmax = ${f(mean)} × (1 + ${f(Math.abs(kx))} + ${f(Math.abs(ky))}) = ${f(max)} kPa`,
    `σmin = ${f(mean)} × (1 − ${f(Math.abs(kx))} − ${f(Math.abs(ky))}) = ${f(min)} kPa`,
  ];
  if (soil) {
    const e = along(soil.along, ex, ey);
    working.push(`On soil: length in contact = 3 × (${f(soil.side)}/2 − ${f(e)}) = ${f(soil.length)} m`, `On soil: σmax = 2P/(length × ${f(soil.along === 'b' ? d : b)}) = ${f(soil.max)} kPa`);
  }
  const answer = inside
    ? `The whole section is compressed: from ${f(min)} to ${f(max)} kPa.`
    : `One side is pulled: the stress goes from ${f(min)} (tension) to ${f(max)} kPa.`;
  return { input, area, mean, kx, ky, corners, max, min, inside, soil, working, answer };
}

const along = (side: 'b' | 'd', ex: number, ey: number) => Math.abs(side === 'b' ? ex : ey);

export function parseEccLoad(t: { p: string; b: string; d: string; ex: string; ey: string }): { values?: EccLoadInput; error?: string } {
  const num = (s: string) => {
    const u = s.trim().replaceAll('−', '-');
    return /^-?\d*\.?\d+$/.test(u) ? Number(u) + 0 : NaN;
  };
  const p = num(t.p);
  if (!(p >= 1 && p <= 1e6)) return { error: 'The load P must be 1 to 1000000 kN.' };
  const b = num(t.b);
  if (!(b >= 0.05 && b <= 50)) return { error: 'The width b must be 0.05 to 50 m.' };
  const d = num(t.d);
  if (!(d >= 0.05 && d <= 50)) return { error: 'The depth d must be 0.05 to 50 m.' };
  const ex = num(t.ex);
  if (!(Math.abs(ex) < b * 500)) return { error: `ex must be a number in mm, less than b/2 = ${showEccLoad(b * 500)} mm to either side.` };
  const ey = num(t.ey);
  if (!(Math.abs(ey) < d * 500)) return { error: `ey must be a number in mm, less than d/2 = ${showEccLoad(d * 500)} mm to either side.` };
  return { values: { p, b, d, ex, ey } };
}
