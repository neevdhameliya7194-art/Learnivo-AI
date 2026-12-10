/**
 * The ideal Brayton (gas-turbine) cycle with air as a perfect gas, optionally with compressor and
 * turbine isentropic efficiencies. States: 1 compressor inlet, 2 compressor exit, 3 turbine
 * inlet, 4 turbine exit. Per kg of air: works, heat in, net work, thermal efficiency and the
 * back-work ratio, plus the pressure ratio for the most net work. Deterministic, no AI.
 */

export interface BraytonInput {
  /** Compressor inlet temperature, K. */
  t1: number;
  /** Turbine inlet temperature, K. */
  t3: number;
  /** Pressure ratio p2/p1. */
  rp: number;
  /** Isentropic efficiencies, 0–1 (1 = ideal). */
  etaC: number;
  etaT: number;
  /** Specific heat at constant pressure, kJ/(kg·K). */
  cp: number;
  gamma: number;
}

export interface BraytonResult {
  input: BraytonInput;
  t2s: number;
  t2: number;
  t4s: number;
  t4: number;
  wc: number;
  wt: number;
  qin: number;
  wnet: number;
  eta: number;
  /** 1 − rp^(−(γ−1)/γ): the ideal-cycle efficiency. */
  etaIdeal: number;
  backWork: number;
  /** Pressure ratio with the most net work, by search. */
  bestRp: number;
  bestWnet: number;
  /** Net work against pressure ratio, for a curve. */
  curve: { rp: number; wnet: number }[];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showBrayton = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseBrayton(t1: string, t3: string, rp: string, etaC: string, etaT: string): { values?: BraytonInput; error?: string } {
  const a = num(t1, 'the inlet temperature T1 (K)', 200, 400);
  if (a.error) return { error: a.error };
  const b = num(t3, 'the turbine inlet temperature T3 (K)', 600, 2000);
  if (b.error) return { error: b.error };
  const c = num(rp, 'the pressure ratio', 1.5, 40);
  if (c.error) return { error: c.error };
  const d = num(etaC, 'the compressor efficiency (%)', 50, 100);
  if (d.error) return { error: d.error };
  const e = num(etaT, 'the turbine efficiency (%)', 50, 100);
  if (e.error) return { error: e.error };
  if (b.value! <= a.value!) return { error: 'T3 must be hotter than T1.' };
  return { values: { t1: a.value!, t3: b.value!, rp: c.value!, etaC: d.value! / 100, etaT: e.value! / 100, cp: 1.005, gamma: 1.4 } };
}

function core(t1: number, t3: number, rp: number, etaC: number, etaT: number, cp: number, gamma: number) {
  const k = Math.pow(rp, (gamma - 1) / gamma);
  const t2s = t1 * k;
  const t2 = t1 + (t2s - t1) / etaC;
  const t4s = t3 / k;
  const t4 = t3 - etaT * (t3 - t4s);
  const wc = cp * (t2 - t1);
  const wt = cp * (t3 - t4);
  const qin = cp * (t3 - t2);
  return { k, t2s, t2, t4s, t4, wc, wt, qin, wnet: wt - wc };
}

export function solveBrayton(input: BraytonInput): BraytonResult {
  const { t1, t3, rp, etaC, etaT, cp, gamma } = input;
  const r = core(t1, t3, rp, etaC, etaT, cp, gamma);
  const eta = r.qin > 0 ? r.wnet / r.qin : 0;
  const etaIdeal = 1 - 1 / r.k;
  const curve: { rp: number; wnet: number }[] = [];
  let bestRp = 1;
  let bestWnet = -Infinity;
  for (let i = 0; i <= 390; i++) {
    const p = 1 + i * 0.1;
    const w = core(t1, t3, p, etaC, etaT, cp, gamma).wnet;
    if (i % 5 === 0) curve.push({ rp: p, wnet: w });
    if (w > bestWnet) {
      bestWnet = w;
      bestRp = p;
    }
  }
  const ideal = etaC === 1 && etaT === 1;
  const lines = [
    `Isentropic factor rp^((γ−1)/γ) = ${s4(rp)}^(${s4((gamma - 1) / gamma)}) = ${s4(r.k)}`,
    `Compressor: T2s = T1 × ${s4(r.k)} = ${s4(r.t2s)} K${ideal ? '' : `; with ${s4(etaC * 100)}% efficiency T2 = T1 + (T2s − T1) ÷ ηc = ${s4(r.t2)} K`}`,
    `Turbine: T4s = T3 ÷ ${s4(r.k)} = ${s4(r.t4s)} K${ideal ? '' : `; with ${s4(etaT * 100)}% efficiency T4 = T3 − ηt (T3 − T4s) = ${s4(r.t4)} K`}`,
    `Compressor work = cp (T2 − T1) = ${s4(r.wc)} kJ/kg; turbine work = cp (T3 − T4) = ${s4(r.wt)} kJ/kg`,
    `Heat in = cp (T3 − T2) = ${s4(r.qin)} kJ/kg; net work = ${s4(r.wnet)} kJ/kg`,
    r.wnet <= 0 || r.qin <= 0
      ? `No useful efficiency: the net work is not positive (an ideal cycle would give ${s4(etaIdeal * 100)}%)`
      : `Thermal efficiency = net work ÷ heat in = ${s4(eta * 100)}%${ideal ? ` (the same as 1 − 1/${s4(r.k)})` : ` (an ideal cycle would give ${s4(etaIdeal * 100)}%)`}`,
  ];
  const answer = r.wnet <= 0 ? `The compressor needs more work than the turbine gives (${s4(r.wnet)} kJ/kg): this cycle cannot run.` : `Net work ${s4(r.wnet)} kJ/kg, thermal efficiency ${s4(eta * 100)}%, back-work ratio ${s4((r.wc / r.wt) * 100)}%.`;
  return { input, ...r, eta, etaIdeal, backWork: r.wc / r.wt, bestRp, bestWnet, curve, lines, answer };
}
