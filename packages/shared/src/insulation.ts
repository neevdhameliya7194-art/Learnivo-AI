/**
 * Insulation and the critical radius: a layer of insulation adds conduction resistance but also more outside
 * surface for convection, so on a thin pipe or wire it can increase the heat loss.
 *   Cylinder, per metre of length:  R' = ln(r2/r1)/(2πk) + 1/(2π r2 h),  critical radius r_c = k/h
 *   Sphere:                          R = (1/r1 − 1/r2)/(4πk) + 1/(4π r2² h),  critical radius r_c = 2k/h
 *   Heat loss Q = (Ti − T∞)/R, largest when the outer radius equals r_c.
 * The pipe wall is taken to be at Ti (its own resistance ignored); steady, one-dimensional, constant k and h,
 * radiation ignored. Deterministic, no AI.
 */

export type InsulationShape = 'cylinder' | 'sphere';

export interface InsulationInput {
  shape: InsulationShape;
  /** Outer radius of the bare pipe, wire or vessel, mm; insulation thickness, mm. */
  r1: number;
  t: number;
  /** Insulation conductivity, W/m·K; outside convection coefficient, W/m²·K. */
  k: number;
  h: number;
  /** Surface temperature of the pipe and the surrounding air, °C. */
  ti: number;
  tinf: number;
}

export interface InsulationResult {
  input: InsulationInput;
  /** Critical radius, mm. */
  rc: number;
  /** Outer radius with insulation, mm. */
  r2: number;
  /** Heat loss, W (per metre for a cylinder): bare, insulated, and at the critical radius. */
  qBare: number;
  q: number;
  qMax: number;
  /** Resistances of the insulation and the outside film, K/W (per metre for a cylinder). */
  rCond: number;
  rConv: number;
  /** Outer radius, mm, at which the loss falls back to the bare value; null if r1 ≥ r_c or it never does. */
  breakEven: number | null;
  /** Temperature of the outside surface of the insulation, °C. */
  tSurface: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-9 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showInsulation = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function parseInsulation(shape: InsulationShape, r1: string, t: string, k: string, h: string, ti: string, tinf: string): { values?: InsulationInput; error?: string } {
  const a = num(r1, 'the bare radius r1 (mm)', 0.1, 2000);
  if (a.error) return { error: a.error };
  const b = num(t, 'the insulation thickness (mm)', 0, 2000);
  if (b.error) return { error: b.error };
  const c = num(k, 'the insulation conductivity k (W/m·K)', 0.005, 400);
  if (c.error) return { error: c.error };
  const d = num(h, 'the outside coefficient h (W/m²·K)', 1, 10000);
  if (d.error) return { error: d.error };
  const e = num(ti, 'the pipe surface temperature Ti (°C)', -200, 1500);
  if (e.error) return { error: e.error };
  const f = num(tinf, 'the air temperature T∞ (°C)', -200, 1500);
  if (f.error) return { error: f.error };
  if (e.value === f.value) return { error: 'Make Ti and T∞ different, or no heat flows.' };
  return { values: { shape, r1: a.value!, t: b.value!, k: c.value!, h: d.value!, ti: e.value!, tinf: f.value! } };
}

/** Conduction and convection resistances (K/W, per metre for a cylinder) for radii in metres. */
function resistances(shape: InsulationShape, r1: number, r2: number, k: number, h: number): { cond: number; conv: number } {
  if (shape === 'cylinder') return { cond: Math.log(r2 / r1) / (2 * Math.PI * k), conv: 1 / (2 * Math.PI * r2 * h) };
  return { cond: (1 / r1 - 1 / r2) / (4 * Math.PI * k), conv: 1 / (4 * Math.PI * r2 * r2 * h) };
}

/** Heat loss (W, or W/m for a cylinder) with the outer radius r2 (mm). */
export function insulationLoss(input: InsulationInput, r2mm: number): number {
  const { cond, conv } = resistances(input.shape, input.r1 / 1000, r2mm / 1000, input.k, input.h);
  return (input.ti - input.tinf) / (cond + conv);
}

export function solveInsulation(input: InsulationInput): InsulationResult {
  const { shape, r1, t, k, h, ti, tinf } = input;
  const dT = ti - tinf;
  const rc = ((shape === 'cylinder' ? 1 : 2) * k * 1000) / h;
  const r2 = r1 + t;
  const { cond: rCond, conv: rConv } = resistances(shape, r1 / 1000, r2 / 1000, k, h);
  const q = dT / (rCond + rConv);
  const qBare = insulationLoss(input, r1);
  const qMax = rc > r1 ? insulationLoss(input, rc) : qBare;
  const tSurface = tinf + q * rConv;
  // Past r_c the loss falls steadily, so bisect between r_c and a radius where it is below the bare loss.
  let breakEven: number | null = null;
  if (rc > r1) {
    let hi = rc * 2;
    while (Math.abs(insulationLoss(input, hi)) >= Math.abs(qBare) && hi < 1e12) hi *= 2;
    if (Math.abs(insulationLoss(input, hi)) < Math.abs(qBare)) {
      let lo = rc;
      for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        if (Math.abs(insulationLoss(input, mid)) >= Math.abs(qBare)) lo = mid;
        else hi = mid;
      }
      breakEven = (lo + hi) / 2;
    }
  }
  const per = shape === 'cylinder' ? ' W/m' : ' W';
  const lines: string[] = [];
  lines.push(
    shape === 'cylinder'
      ? `Cylinder: r_c = k/h = ${s4(k)} / ${s4(h)} m = ${s4(rc)} mm`
      : `Sphere: r_c = 2k/h = 2 × ${s4(k)} / ${s4(h)} m = ${s4(rc)} mm`,
  );
  lines.push(`Outer radius r2 = r1 + thickness = ${s4(r1)} + ${s4(t)} = ${s4(r2)} mm`);
  lines.push(
    shape === 'cylinder'
      ? `Per metre: insulation ln(r2/r1)/(2πk) = ${s4(rCond)} K·m/W, outside film 1/(2π r2 h) = ${s4(rConv)} K·m/W, total ${s4(rCond + rConv)} K·m/W`
      : `Insulation (1/r1 − 1/r2)/(4πk) = ${s4(rCond)} K/W, outside film 1/(4π r2² h) = ${s4(rConv)} K/W, total ${s4(rCond + rConv)} K/W`,
  );
  lines.push(`Heat loss Q = (Ti − T∞)/R = ${s4(dT)} / ${s4(rCond + rConv)} = ${s4(q)}${per}; bare, with only the film at r1: ${s4(qBare)}${per}`);
  if (dT < 0) lines.push('Ti is below T∞, so Q is negative: heat flows in from the air, and the same critical radius applies to the heat gained');
  lines.push(`Outside surface of the insulation: T = T∞ + Q × film resistance = ${s4(tSurface)} °C`);
  if (rc > r1) {
    lines.push(`r1 = ${s4(r1)} mm is below r_c, so adding insulation first raises the loss, up to ${s4(qMax)}${per} at r = r_c`);
    lines.push(
      breakEven === null
        ? `Even very thick insulation never brings the loss below the bare ${s4(qBare)}${per} (for a sphere this happens when r1 ≤ k/h)`
        : `The loss is back to the bare value at r2 = ${s4(breakEven)} mm, a thickness of ${s4(breakEven - r1)} mm; only thicker insulation saves heat`,
    );
  } else {
    lines.push(`r1 = ${s4(r1)} mm is at or above r_c, so every millimetre of insulation lowers the loss`);
  }
  const aq = Math.abs(q);
  const ab = Math.abs(qBare);
  const change =
    t === 0
      ? 'with no insulation'
      : aq > ab * (1 + 1e-12)
        ? `${s4(t)} mm of insulation raises the heat flow by ${s4(((aq - ab) / ab) * 100)}%`
        : aq < ab * (1 - 1e-12)
          ? `${s4(t)} mm of insulation cuts the heat flow by ${s4(((ab - aq) / ab) * 100)}%`
          : `${s4(t)} mm of insulation leaves the heat flow unchanged`;
  const answer = `r_c = ${s4(rc)} mm; ${change}: Q = ${s4(q)}${per} against ${s4(qBare)}${per} bare.`;
  return { input, rc, r2, qBare, q, qMax, rCond, rConv, breakEven, tSurface, lines, answer };
}
