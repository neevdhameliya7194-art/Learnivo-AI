/**
 * Steady one-dimensional flow of an ideal gas through a nozzle from a large reservoir (stagnation
 * pressure p0 and temperature T0, inlet velocity neglected).
 *   Critical (sonic) state at the throat: p* ÷ p0 = (2/(γ+1))^(γ/(γ−1)), T* ÷ T0 = 2/(γ+1), c* = √(γRT*).
 *   Isentropic exit: Te = T0 (pe/p0)^((γ−1)/γ); with a nozzle efficiency η the enthalpy drop to
 *   the exit is η times the isentropic one (friction is taken in the diverging part only, so the
 *   throat stays isentropic). Ve = √(2 cp (T0 − Te)), ρ = p/(RT), A = ṁ/(ρV), M = V/√(γRT).
 * A convergent nozzle cannot go past sonic: when the back pressure is below p* it is choked and the
 * exit stays at p*. A convergent–divergent nozzle is taken at its design condition (exit pressure
 * equal to the back pressure, no shocks). Deterministic, no AI.
 */

export type NozzleKind = 'convergent' | 'cd';

export interface NozzleInput {
  kind: NozzleKind;
  gamma: number;
  /** Gas constant in J/(kg·K). */
  R: number;
  /** Stagnation pressure in kPa. */
  p0: number;
  /** Stagnation temperature in K. */
  T0: number;
  /** Back pressure (design exit pressure) in kPa. */
  pb: number;
  /** Mass flow in kg/s. */
  mdot: number;
  /** Nozzle efficiency in percent (100 = isentropic). */
  eta: number;
}

export interface NozzleState {
  /** kPa */
  p: number;
  /** K */
  T: number;
  /** m/s */
  V: number;
  /** kg/m³ */
  rho: number;
  M: number;
  /** m² */
  A: number;
}

export interface NozzleResult {
  input: NozzleInput;
  cp: number;
  criticalRatio: number;
  /** Throat (sonic) state, or the exit itself when the flow never reaches sonic. */
  throat: NozzleState;
  exit: NozzleState;
  choked: boolean;
  /** Ae / A*, 1 for a convergent nozzle. */
  areaRatio: number;
  /** Highest mass flow per m² of throat at these stagnation conditions. */
  fluxMax: number;
  lines: string[];
  notes: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
/** m² as cm², 4 significant figures. */
export const showCm2 = (a: number) => `${s4(a * 1e4)} cm²`;
export const showNozzle = s4;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseNozzle(kind: NozzleKind, gammaText: string, rText: string, p0Text: string, t0Text: string, pbText: string, mdotText: string, etaText: string): { values?: NozzleInput; error?: string } {
  const gamma = num(gammaText);
  if (!Number.isFinite(gamma) || gamma <= 1 || gamma > 1.7) return { error: 'γ (ratio of specific heats) must be above 1 and at most 1.7, such as 1.4 for air.' };
  const R = num(rText);
  if (!Number.isFinite(R) || R < 50 || R > 5000) return { error: 'R must be from 50 to 5000 J/(kg·K), such as 287 for air.' };
  const p0 = num(p0Text);
  if (!Number.isFinite(p0) || p0 <= 0 || p0 > 100000) return { error: 'The inlet (stagnation) pressure must be above 0 and at most 100000 kPa.' };
  const T0 = num(t0Text);
  if (!Number.isFinite(T0) || T0 < 100 || T0 > 3000) return { error: 'The inlet (stagnation) temperature must be from 100 to 3000 K.' };
  const pb = num(pbText);
  if (!Number.isFinite(pb) || pb <= 0) return { error: 'The back pressure must be above 0 kPa.' };
  if (pb >= p0) return { error: 'The back pressure must be below the inlet pressure, or nothing flows.' };
  const mdot = num(mdotText);
  if (!Number.isFinite(mdot) || mdot <= 0 || mdot > 10000) return { error: 'The mass flow must be above 0 and at most 10000 kg/s.' };
  const eta = num(etaText);
  if (!Number.isFinite(eta) || eta < 50 || eta > 100) return { error: 'The nozzle efficiency must be from 50 to 100 %.' };
  return { values: { kind, gamma, R, p0, T0, pb, mdot, eta } };
}

export function solveNozzle(input: NozzleInput): NozzleResult {
  const { kind, gamma: g, R, p0, T0, pb, mdot, eta } = input;
  const cp = (g * R) / (g - 1);
  const criticalRatio = (2 / (g + 1)) ** (g / (g - 1));
  const pStar = criticalRatio * p0;
  const state = (p: number, T: number, V: number): NozzleState => {
    const rho = (p * 1000) / (R * T);
    return { p, T, V, rho, M: V / Math.sqrt(g * R * T), A: mdot / (rho * V) };
  };
  const isoT = (p: number) => T0 * (p / p0) ** ((g - 1) / g);
  const sonic = state(pStar, isoT(pStar), Math.sqrt(2 * cp * (T0 - isoT(pStar))));
  const choked = pb <= pStar * (1 + 1e-12);
  const notes: string[] = [];
  let pe = pb;
  if (kind === 'convergent' && choked) {
    pe = pStar;
    if (pb < pStar * (1 - 1e-12)) notes.push(`The back pressure ${s4(pb)} kPa is below p* = ${s4(pStar)} kPa, so the convergent nozzle is choked: the exit stays at p* and the gas expands further outside the nozzle.`);
  }
  if (kind === 'cd' && !choked) notes.push(`The back pressure is above p* = ${s4(pStar)} kPa, so the flow never reaches sonic speed: a convergent nozzle is enough, and the narrowest section is the exit.`);
  const TeS = isoT(pe);
  // Friction only after the throat: a convergent nozzle, or exit at p*, keeps η out of it.
  const useEta = kind === 'cd' && choked;
  const Te = useEta ? T0 - (eta / 100) * (T0 - TeS) : TeS;
  if (!useEta && eta < 100) notes.push('The efficiency is applied to the diverging part only, so it does not change a nozzle without one.');
  const exit = state(pe, Te, Math.sqrt(2 * cp * (T0 - Te)));
  const throat = choked ? sonic : exit;
  const areaRatio = exit.A / throat.A;
  const fluxMax = sonic.rho * sonic.V;
  const lines = [
    `cp = γR/(γ − 1) = ${s4(g)} × ${s4(R)} ÷ ${s4(g - 1)} = ${s4(cp)} J/(kg·K)`,
    `Critical pressure ratio p*/p0 = (2/(γ + 1))^(γ/(γ − 1)) = ${s4(criticalRatio)}, so p* = ${s4(pStar)} kPa and T* = ${s4(sonic.T)} K`,
    choked
      ? `Throat (sonic, M = 1): V* = √(γRT*) = ${s4(sonic.V)} m/s, ρ* = ${s4(sonic.rho)} kg/m³, A* = ṁ/(ρ*V*) = ${showCm2(sonic.A)}`
      : `Back pressure ${s4(pb)} kPa ≥ p*: not choked, the flow stays subsonic`,
    `Exit: pe = ${s4(pe)} kPa, isentropic Te = T0 (pe/p0)^((γ − 1)/γ) = ${s4(TeS)} K${useEta && eta < 100 ? `, actual Te = T0 − η(T0 − Te,s) = ${s4(Te)} K` : ''}`,
    `Ve = √(2 cp (T0 − Te)) = ${s4(exit.V)} m/s, ρe = ${s4(exit.rho)} kg/m³, Me = ${s4(exit.M)}, Ae = ${showCm2(exit.A)}`,
  ];
  if (choked && kind === 'cd') lines.push(`Area ratio Ae/A* = ${s4(areaRatio)}`);
  lines.push(`Most flow per m² of throat at these inlet conditions: ρ*V* = ${s4(fluxMax)} kg/(s·m²)`);
  const answer =
    kind === 'convergent'
      ? `${choked ? 'Choked' : 'Not choked'}: exit at ${s4(pe)} kPa, ${s4(exit.V)} m/s (M = ${s4(exit.M)}); exit area ${showCm2(exit.A)} for ${s4(mdot)} kg/s.`
      : choked
        ? `Throat ${showCm2(throat.A)}, exit ${showCm2(exit.A)} (Ae/A* = ${s4(areaRatio)}); exit velocity ${s4(exit.V)} m/s, M = ${s4(exit.M)}.`
        : `Subsonic throughout: exit ${showCm2(exit.A)}, exit velocity ${s4(exit.V)} m/s, M = ${s4(exit.M)}.`;
  return { input, cp, criticalRatio, throat, exit, choked, areaRatio, fluxMax, lines, notes, answer };
}
