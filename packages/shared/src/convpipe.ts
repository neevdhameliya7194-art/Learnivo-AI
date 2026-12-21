/**
 * Forced convection inside a circular tube with a constant wall temperature.
 *   Re = ρVD/μ,  Pr = μ cp / k.
 *   Laminar (Re < 2300), fully developed: Nu = 3.66.
 *   Turbulent, Dittus–Boelter: Nu = 0.023 Re^0.8 Pr^n, n = 0.4 when the fluid is heated, 0.3 when cooled
 *   (valid for Re ≥ 10 000, 0.6 ≤ Pr ≤ 160, L/D ≥ 10; used with a warning between 2300 and 10 000).
 *   h = Nu·k/D,  ṁ = ρV·πD²/4,  NTU = h·πDL/(ṁ cp),
 *   outlet T = Ts − (Ts − Ti)·e^(−NTU),  Q = ṁ cp (To − Ti) = h·A·ΔT_lm.
 * Properties are taken as constant (at the mean bulk temperature in a real problem).
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const CONVPIPE_LIMITS = { maxD: 5, maxV: 100, maxL: 10000 } as const;

export interface ConvPipeInput {
  /** Density kg/m³, viscosity Pa·s, conductivity W/m·K, specific heat J/kg·K. */
  rho: number;
  mu: number;
  k: number;
  cp: number;
  /** Diameter m, mean velocity m/s, length m. */
  d: number;
  v: number;
  len: number;
  /** Inlet and wall temperatures, °C. */
  ti: number;
  ts: number;
}

export interface ConvPipeResult {
  input: ConvPipeInput;
  re: number;
  pr: number;
  regime: 'laminar' | 'transition' | 'turbulent';
  /** Dittus–Boelter exponent (null when laminar). */
  n: number | null;
  nu: number;
  h: number;
  mdot: number;
  area: number;
  ntu: number;
  to: number;
  q: number;
  lmtd: number;
  /** Temperature at 21 points along the tube. */
  profile: { x: number; t: number }[];
  warnings: string[];
  steps: string[];
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  return s ? Number(s) : NaN;
};

/** Nusselt number for flow in a tube: 3.66 when laminar, Dittus–Boelter otherwise. */
export function convPipeNu(re: number, pr: number, heating: boolean): number {
  return re < 2300 ? 3.66 : 0.023 * re ** 0.8 * pr ** (heating ? 0.4 : 0.3);
}

export function parseConvPipe(rho: string, mu: string, k: string, cp: string, d: string, v: string, len: string, ti: string, ts: string): { values?: ConvPipeInput; error?: string } {
  const p = { rho: toNum(rho), mu: toNum(mu), k: toNum(k), cp: toNum(cp), d: toNum(d), v: toNum(v), len: toNum(len), ti: toNum(ti), ts: toNum(ts) };
  if (!Number.isFinite(p.rho) || p.rho <= 0 || p.rho > 25000) return { error: 'The density must be above 0 and at most 25000 kg/m³.' };
  if (!Number.isFinite(p.mu) || p.mu <= 0 || p.mu > 100) return { error: 'The viscosity must be above 0 and at most 100 Pa·s (water is about 0.001).' };
  if (!Number.isFinite(p.k) || p.k <= 0 || p.k > 500) return { error: 'The thermal conductivity must be above 0 and at most 500 W/m·K.' };
  if (!Number.isFinite(p.cp) || p.cp <= 0 || p.cp > 50000) return { error: 'The specific heat must be above 0 and at most 50000 J/kg·K.' };
  if (!Number.isFinite(p.d) || p.d <= 0 || p.d > CONVPIPE_LIMITS.maxD) return { error: `The diameter must be above 0 and at most ${CONVPIPE_LIMITS.maxD} m (2.5 cm is 0.025).` };
  if (!Number.isFinite(p.v) || p.v <= 0 || p.v > CONVPIPE_LIMITS.maxV) return { error: `The velocity must be above 0 and at most ${CONVPIPE_LIMITS.maxV} m/s.` };
  if (!Number.isFinite(p.len) || p.len <= 0 || p.len > CONVPIPE_LIMITS.maxL) return { error: `The length must be above 0 and at most ${CONVPIPE_LIMITS.maxL} m.` };
  if (!Number.isFinite(p.ti) || p.ti < -273.15 || p.ti > 3000) return { error: 'The inlet temperature must be a number from −273.15 to 3000 °C.' };
  if (!Number.isFinite(p.ts) || p.ts < -273.15 || p.ts > 3000) return { error: 'The wall temperature must be a number from −273.15 to 3000 °C.' };
  if (p.ts === p.ti) return { error: 'The wall and inlet temperatures are equal, so no heat flows. Make them differ.' };
  return { values: p };
}

export function solveConvPipe(input: ConvPipeInput): ConvPipeResult {
  const { rho, mu, k, cp, d, v, len, ti, ts } = input;
  const re = (rho * v * d) / mu;
  const pr = (mu * cp) / k;
  const heating = ts > ti;
  const regime = re < 2300 ? 'laminar' : re < 10000 ? 'transition' : 'turbulent';
  const nu = convPipeNu(re, pr, heating);
  const n = regime === 'laminar' ? null : heating ? 0.4 : 0.3;
  const h = (nu * k) / d;
  const mdot = rho * v * Math.PI * d * d / 4;
  const area = Math.PI * d * len;
  const ntu = (h * area) / (mdot * cp);
  const to = ts - (ts - ti) * Math.exp(-ntu);
  const q = mdot * cp * (to - ti);
  const d1 = ts - ti;
  const d2 = ts - to;
  // When the outlet reaches the wall temperature to rounding (huge NTU), use ΔT_lm = ΔT1(1 − e^−NTU)/NTU, the same value without 0 in the log.
  const lmtd = Math.abs(d1 - d2) < 1e-12 * Math.abs(d1) ? d1 : Math.abs(d2) < 1e-9 * Math.abs(d1) ? (d1 * (1 - Math.exp(-ntu))) / ntu : (d1 - d2) / Math.log(d1 / d2);
  const profile = Array.from({ length: 21 }, (_, j) => {
    const x = (len * j) / 20;
    return { x, t: ts - (ts - ti) * Math.exp(-(h * Math.PI * d * x) / (mdot * cp)) };
  });
  const warnings: string[] = [];
  if (regime === 'transition') warnings.push(`Re = ${sig4(re)} is in the transition range (2300 to 10 000): Dittus–Boelter is used, but it is only reliable above 10 000 (Gnielinski's correlation is better here).`);
  if (regime !== 'laminar' && (pr < 0.6 || pr > 160)) warnings.push(`Pr = ${sig4(pr)} is outside 0.6 to 160, where Dittus–Boelter was fitted.`);
  if (len / d < 10) warnings.push(`L/D = ${sig4(len / d)} is under 10: entrance effects matter and the fully developed value underestimates h.`);
  if (regime === 'laminar' && len / d < 0.05 * re * pr) warnings.push(`The thermal entry length (about 0.05 Re Pr D = ${sig4(0.05 * re * pr * d)} m) is longer than the tube, so the true average h is higher than 3.66 k/D.`);
  const steps = [
    `Re = ρVD/μ = ${sig4(rho)} × ${sig4(v)} × ${sig4(d)} ÷ ${sig4(mu)} = ${sig4(re)} (${regime}). Pr = μ cp/k = ${sig4(mu)} × ${sig4(cp)} ÷ ${sig4(k)} = ${sig4(pr)}.`,
    regime === 'laminar'
      ? 'Laminar, fully developed, constant wall temperature: Nu = 3.66.'
      : `Dittus–Boelter, fluid ${heating ? 'heated' : 'cooled'} so n = ${n}: Nu = 0.023 × ${sig4(re)}^0.8 × ${sig4(pr)}^${n} = ${sig4(nu)}.`,
    `h = Nu·k/D = ${sig4(nu)} × ${sig4(k)} ÷ ${sig4(d)} = ${sig4(h)} W/m²·K.`,
    `ṁ = ρV·πD²/4 = ${sig4(mdot)} kg/s; A = πDL = ${sig4(area)} m²; NTU = hA/(ṁ cp) = ${sig4(ntu)}.`,
    `To = Ts − (Ts − Ti)·e^(−NTU) = ${sig4(ts)} − (${sig4(d1)}) × ${sig4(Math.exp(-ntu))} = ${sig4(to)} °C.`,
    `Q = ṁ cp (To − Ti) = ${sig4(q)} W, the same as h·A·ΔT_lm with ΔT_lm = ${sig4(lmtd)} K.`,
  ];
  const answer = `Re = ${sig4(re)} (${regime}), Nu = ${sig4(nu)} and h = ${sig4(h)} W/m²·K; the fluid leaves at ${sig4(to)} °C, ${heating ? 'gaining' : 'losing'} ${sig4(Math.abs(q))} W.`;
  return { input, re, pr, regime, n, nu, h, mdot, area, ntu, to, q, lmtd, profile, warnings, steps, answer };
}
