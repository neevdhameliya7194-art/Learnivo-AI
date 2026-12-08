/**
 * Steady one-dimensional heat conduction through a plane wall of several layers, with optional
 * convection on each face: thermal resistances in series, the heat flow rate, the heat flux,
 * the overall heat transfer coefficient and the temperature at every interface.
 * Thickness in mm, conductivity in W/m·K, area in m², temperatures in °C. Deterministic, no AI.
 */
import { showEng } from './torsion';

export const HEAT_LIMITS = { maxLayers: 6 } as const;

export interface WallLayer {
  name: string;
  /** Thickness, mm. */
  thickness: number;
  /** Thermal conductivity, W/m·K. */
  k: number;
}
export interface HeatInput {
  area: number;
  hot: number;
  cold: number;
  layers: WallLayer[];
  /** Convection coefficients on side 1 and side 2, W/m²·K; 0 means the surface temperature is given. */
  h1: number;
  h2: number;
}
export interface HeatRow {
  name: string;
  formula: string;
  /** Thermal resistance, K/W. */
  r: number;
  /** Temperature drop across it, and the temperature on its far side. */
  drop: number;
  after: number;
  afterLabel: string;
}
export interface HeatResult {
  input: HeatInput;
  rows: HeatRow[];
  total: number;
  totalLine: string;
  /** Heat flow rate from side 1 to side 2, W (negative when side 2 is hotter). */
  q: number;
  qLine: string;
  flux: number;
  fluxLine: string;
  u: number;
  uLine: string;
  answerText: string;
  /** The element with the largest resistance, which controls the heat flow. */
  controlLine: string;
}

const NUM = /^[+-]?(\d+(\.\d+)?|\.\d+)$/;

export function parseWallLayers(text: string): { layers?: WallLayer[]; error?: string } {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one layer per line: a name, the thickness in mm and the conductivity, like brick 230 0.7.' };
  if (lines.length > HEAT_LIMITS.maxLayers) return { error: `Use at most ${HEAT_LIMITS.maxLayers} layers.` };
  const layers: WallLayer[] = [];
  for (const [i, line] of lines.entries()) {
    const parts = line.split(/[\s,:]+/).filter(Boolean);
    const nums = parts.filter((p) => NUM.test(p));
    const words = parts.filter((p) => !NUM.test(p) && !/^(mm|w\/m·?k|w\/mk)$/i.test(p));
    if (nums.length !== 2) return { error: `Layer ${i + 1} ("${line}") needs two numbers: the thickness in mm and the conductivity in W/m·K.` };
    const [thickness, k] = nums.map(Number) as [number, number];
    if (thickness <= 0 || thickness > 100000) return { error: `Layer ${i + 1}: the thickness must be more than 0 mm (and at most 100,000).` };
    if (k <= 0 || k > 5000) return { error: `Layer ${i + 1}: the conductivity must be more than 0 W/m·K (and at most 5,000).` };
    layers.push({ name: words.join(' ') || `Layer ${i + 1}`, thickness, k });
  }
  return { layers };
}

export function parseHeatInput(t: { area: string; hot: string; cold: string; layers: string; h1: string; h2: string }): { input?: HeatInput; error?: string } {
  const clean = (s: string) => s.trim().replace('−', '-');
  if (!NUM.test(clean(t.area)) || Number(clean(t.area)) <= 0 || Number(clean(t.area)) > 1e6) return { error: 'Type the area in m² as a positive number, like 10.' };
  if (!NUM.test(clean(t.hot)) || Math.abs(Number(clean(t.hot))) > 5000) return { error: 'Type the temperature on side 1 in °C, like 25.' };
  if (!NUM.test(clean(t.cold)) || Math.abs(Number(clean(t.cold))) > 5000) return { error: 'Type the temperature on side 2 in °C, like 5.' };
  const h = (s: string, side: number): number | string => {
    if (clean(s) === '') return 0;
    if (!NUM.test(clean(s)) || Number(clean(s)) <= 0 || Number(clean(s)) > 1e6) return `The convection coefficient on side ${side} must be a positive number in W/m²·K, like 10, or left empty.`;
    return Number(clean(s));
  };
  const h1 = h(t.h1, 1);
  if (typeof h1 === 'string') return { error: h1 };
  const h2 = h(t.h2, 2);
  if (typeof h2 === 'string') return { error: h2 };
  const p = parseWallLayers(t.layers);
  if (!p.layers) return { error: p.error };
  return { input: { area: Number(clean(t.area)), hot: Number(clean(t.hot)), cold: Number(clean(t.cold)), layers: p.layers, h1, h2 } };
}

/** A temperature to two decimal places, with a real minus sign. */
export function showTemp(x: number): string {
  const r = Number(x.toFixed(2));
  return String(r === 0 ? 0 : r).replace('-', '−');
}

export function solveWall(input: HeatInput): HeatResult {
  const { area: A, hot, cold, layers, h1, h2 } = input;
  const n = showEng;
  const parts: { name: string; formula: string; r: number; afterLabel: string }[] = [];
  if (h1 > 0) parts.push({ name: 'Convection, side 1', formula: `1/(h₁A) = 1/(${n(h1)} × ${n(A)})`, r: 1 / (h1 * A), afterLabel: 'Surface on side 1' });
  layers.forEach((l, i) => {
    parts.push({
      name: l.name,
      formula: `L/(kA) = ${n(l.thickness / 1000)}/(${n(l.k)} × ${n(A)})`,
      r: l.thickness / 1000 / (l.k * A),
      afterLabel: i === layers.length - 1 ? 'Surface on side 2' : `Between ${l.name} and ${layers[i + 1]!.name}`,
    });
  });
  if (h2 > 0) parts.push({ name: 'Convection, side 2', formula: `1/(h₂A) = 1/(${n(h2)} × ${n(A)})`, r: 1 / (h2 * A), afterLabel: 'Fluid on side 2' });
  const total = parts.reduce((acc, p) => acc + p.r, 0);
  const q = (hot - cold) / total;
  let temp = hot;
  const rows: HeatRow[] = parts.map((p) => {
    const drop = q * p.r;
    temp -= drop;
    return { ...p, drop, after: temp };
  });
  // The last temperature is the given one on side 2; show it exactly, not with rounding error.
  rows[rows.length - 1]!.after = cold;
  const flux = q / A;
  const u = 1 / (total * A);
  const biggest = rows.reduce((best, r) => (r.r > best.r ? r : best), rows[0]!);
  const dir = q === 0 ? 'no heat flows' : q > 0 ? 'from side 1 to side 2' : 'from side 2 to side 1';
  return {
    input,
    rows,
    total,
    totalLine: parts.length === 1 ? `There is one resistance: R = ${n(total)} K/W` : `Resistances in series add: R = ${parts.map((p) => n(p.r)).join(' + ')} = ${n(total)} K/W`,
    q,
    qLine: `Q = (T₁ − T₂)/R = (${showTemp(hot)} − ${cold < 0 ? `(${showTemp(cold)})` : showTemp(cold)})/${n(total)} = ${n(q)} W`,
    flux,
    fluxLine: `Heat flux q = Q/A = ${n(q)}/${n(A)} = ${n(flux)} W/m²`,
    u,
    uLine: `Overall coefficient U = 1/(RA) = 1/(${n(total)} × ${n(A)}) = ${n(u)} W/m²·K, so Q = UA(T₁ − T₂)`,
    answerText: q === 0 ? 'Q = 0 W: both sides are at the same temperature' : `Q = ${n(Math.abs(q))} W, ${dir}`,
    controlLine: rows.length > 1 ? `${biggest.name} has the largest resistance, ${n((biggest.r / total) * 100)}% of the total, so it takes the same share of the temperature drop.` : 'With a single layer the whole temperature drop is across it.',
  };
}
