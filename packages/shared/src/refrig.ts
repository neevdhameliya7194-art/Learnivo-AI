/**
 * A refrigerator (or the same machine used as a heat pump) working between a cold space at T_L and
 * surroundings at T_H. From the cooling load and the machine's actual COP: the power needed, the
 * heat rejected, the Carnot (reversed-Carnot) limits, the second-law efficiency and the load in
 * tonnes of refrigeration. Energy balance: Q_H = Q_L + W. Deterministic, no AI.
 */

export interface RefrigInput {
  /** Cold space, °C. */
  tl: number;
  /** Surroundings (where heat is rejected), °C. */
  th: number;
  /** Heat removed from the cold space, kW. */
  ql: number;
  /** Actual refrigerator COP = Q_L ÷ W. */
  cop: number;
}

export interface RefrigResult {
  input: RefrigInput;
  tlK: number;
  thK: number;
  copCarnot: number;
  copHpCarnot: number;
  w: number;
  qh: number;
  copHp: number;
  /** Actual COP ÷ Carnot COP. */
  secondLaw: number;
  /** Least power any machine would need for this load. */
  wMin: number;
  tonnes: number;
  lines: string[];
  answer: string;
}

/** One tonne of refrigeration in kW (12,000 Btu/h). */
export const TONNE_KW = 3.517;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showRefrig = s4;
/** Kelvin to 0.01 K, so 255.15 is not shown as 255.1. */
const k2 = (x: number) => String(Math.round(x * 100) / 100).replace('-', '−');

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function refrigCarnot(tlC: number, thC: number): number {
  const tl = tlC + 273.15;
  const th = thC + 273.15;
  return tl / (th - tl);
}

export function parseRefrig(tl: string, th: string, ql: string, cop: string): { values?: RefrigInput; error?: string } {
  const a = num(tl, 'the cold space temperature (°C)', -80, 30);
  if (a.error) return { error: a.error };
  const b = num(th, 'the surroundings temperature (°C)', -30, 80);
  if (b.error) return { error: b.error };
  const c = num(ql, 'the cooling load (kW)', 0.01, 10000);
  if (c.error) return { error: c.error };
  const d = num(cop, 'the actual COP', 0.1, 50);
  if (d.error) return { error: d.error };
  if (b.value! <= a.value!) return { error: 'The surroundings must be warmer than the cold space.' };
  const limit = refrigCarnot(a.value!, b.value!);
  if (d.value! > limit) return { error: `A COP of ${s4(d.value!)} beats the Carnot limit of ${s4(limit)} between these temperatures, which no machine can do.` };
  return { values: { tl: a.value!, th: b.value!, ql: c.value!, cop: d.value! } };
}

export function solveRefrig(input: RefrigInput): RefrigResult {
  const { tl, th, ql, cop } = input;
  const tlK = tl + 273.15;
  const thK = th + 273.15;
  const copCarnot = tlK / (thK - tlK);
  const copHpCarnot = thK / (thK - tlK);
  const w = ql / cop;
  const qh = ql + w;
  const copHp = qh / w;
  const secondLaw = cop / copCarnot;
  const wMin = ql / copCarnot;
  const tonnes = ql / TONNE_KW;
  const lines = [
    `Absolute temperatures: T_L = ${s4(tl)} + 273.15 = ${k2(tlK)} K, T_H = ${s4(th)} + 273.15 = ${k2(thK)} K`,
    `Carnot limit as a refrigerator: COP = T_L ÷ (T_H − T_L) = ${k2(tlK)} ÷ ${k2(thK - tlK)} = ${s4(copCarnot)}`,
    `Power needed: W = Q_L ÷ COP = ${s4(ql)} ÷ ${s4(cop)} = ${s4(w)} kW (a Carnot machine would need ${s4(wMin)} kW)`,
    `Heat rejected: Q_H = Q_L + W = ${s4(ql)} + ${s4(w)} = ${s4(qh)} kW`,
    `Used as a heat pump, the same machine has COP = Q_H ÷ W = ${s4(copHp)}, always 1 more than as a refrigerator (Carnot limit ${s4(copHpCarnot)})`,
    `Second-law efficiency = actual COP ÷ Carnot COP = ${s4(cop)} ÷ ${s4(copCarnot)} = ${s4(secondLaw * 100)}%`,
    `Cooling load in tonnes of refrigeration = ${s4(ql)} ÷ ${TONNE_KW} = ${s4(tonnes)} TR`,
  ];
  const answer = `Needs ${s4(w)} kW of power and rejects ${s4(qh)} kW; COP ${s4(cop)} is ${s4(secondLaw * 100)}% of the Carnot limit ${s4(copCarnot)}.`;
  return { input, tlK, thK, copCarnot, copHpCarnot, w, qh, copHp, secondLaw, wMin, tonnes, lines, answer };
}
