/**
 * Rankine steam cycle from steam-table values that the student types:
 *   1 → 2 turbine, 2 → 3 condenser, 3 → 4 pump, 4 → 1 boiler
 *   x2 = (s1 − sf) / sfg,  h2 = hf + x2 hfg,  pump work = vf (p1 − p2)
 * Real turbine and pump by their isentropic efficiencies. The boiling temperature from a short
 * formula is used only to catch typing mistakes and for the drawing. Deterministic, no AI.
 */

export interface RankineFields {
  /** Boiler pressure in MPa, condenser pressure in kPa. */
  p1: string;
  p2: string;
  h1: string;
  s1: string;
  hf: string;
  hfg: string;
  sf: string;
  sfg: string;
  vf: string;
  /** Isentropic efficiencies in %. */
  turbine: string;
  pump: string;
}

export type RankineInput = Record<keyof RankineFields, number>;

export interface RankineResult {
  input: RankineInput;
  /** After an ideal turbine. */
  x2s: number;
  h2s: number;
  /** After the real turbine. The dryness is null when the steam is still dry there. */
  x2: number | null;
  h2: number;
  h4: number;
  turbineWork: number;
  pumpWork: number;
  net: number;
  heatIn: number;
  heatOut: number;
  /** Fractions. */
  efficiency: number;
  ideal: number;
  /** Steam rate in kg per kWh. */
  steamRate: number;
  /** Boiling temperatures in K. */
  hot: number;
  cold: number;
  lines: string[];
  notes: string[];
  answer: string;
}

export function showSteam(v: number, digits = 4): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(digits))).replace('-', '−');
}

/** Boiling temperature of water in K at p in MPa: a short fit, within about 1 K. */
export function boilingTemp(p: number): number {
  return p < 12.33 ? 42.6776 - 3892.7 / (Math.log(p) - 9.48654) : -387.592 - 12587.5 / (Math.log(p) - 15.2578);
}

/** Entropy of boiling water and of dry steam (kJ/kg·K) against temperature in °C, for the drawing. */
export const STEAM_DOME: [number, number, number][] = [
  [0, 0, 9.156], [50, 0.7038, 8.0748], [100, 1.3072, 7.3542], [150, 1.8418, 6.8371], [200, 2.3305, 6.4302], [250, 2.7933, 6.0721], [300, 3.2552, 5.7059], [350, 3.7788, 5.2114], [373.95, 4.407, 4.407],
];

const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);

export function parseRankine(f: RankineFields): { values?: RankineInput; error?: string } {
  const v = Object.fromEntries(Object.entries(f).map(([k, x]) => [k, num(x)])) as RankineInput;
  if (!(v.p1 >= 0.2 && v.p1 <= 22)) return { error: 'The boiler pressure must be 0.2 to 22 MPa.' };
  if (!(v.p2 >= 2 && v.p2 <= 150)) return { error: 'The condenser pressure must be 2 to 150 kPa.' };
  if (v.p2 / 1000 >= v.p1 / 2) return { error: 'The boiler pressure must be more than twice the condenser pressure.' };
  if (!(v.h1 >= 2400 && v.h1 <= 4200)) return { error: 'h1, the enthalpy of the steam from the boiler, must be 2400 to 4200 kJ/kg.' };
  if (!(v.s1 >= 4 && v.s1 <= 9)) return { error: 's1, the entropy of the steam from the boiler, must be 4 to 9 kJ/kg·K.' };
  if (!(v.hf >= 50 && v.hf <= 500)) return { error: 'hf must be 50 to 500 kJ/kg.' };
  if (!(v.hfg >= 2000 && v.hfg <= 2500)) return { error: 'hfg must be 2000 to 2500 kJ/kg. It is hg − hf.' };
  if (!(v.sf >= 0.1 && v.sf <= 1.6)) return { error: 'sf must be 0.1 to 1.6 kJ/kg·K.' };
  if (!(v.sfg >= 5 && v.sfg <= 9)) return { error: 'sfg must be 5 to 9 kJ/kg·K. It is sg − sf.' };
  if (!(v.vf >= 0.001 && v.vf <= 0.0011)) return { error: 'vf must be 0.001 to 0.0011 m³/kg.' };
  if (!(v.turbine >= 50 && v.turbine <= 100)) return { error: 'The turbine efficiency must be 50 to 100%.' };
  if (!(v.pump >= 40 && v.pump <= 100)) return { error: 'The pump efficiency must be 40 to 100%.' };
  // Water boils at the temperature hfg ÷ sfg, so these three numbers must fit together.
  const boil = boilingTemp(v.p2 / 1000);
  if (Math.abs(v.hfg / v.sfg - boil) > 5) return { error: `hfg ÷ sfg must be the boiling temperature at ${showSteam(v.p2)} kPa, about ${Math.round(boil)} K, but it is ${Math.round(v.hfg / v.sfg)} K. Check the condenser row of the table.` };
  if (v.s1 > v.sf + v.sfg) return { error: 'The steam would still be dry after the turbine (s1 is larger than sg). Then these table values are not enough; use a lower condenser pressure.' };
  if (v.h1 <= v.hf + v.hfg * ((v.s1 - v.sf) / v.sfg) + 2 * v.vf * v.p1 * 1000) return { error: 'With these values the turbine gives almost no work. Check h1 and s1.' };
  return { values: v };
}

export function solveRankine(input: RankineInput): RankineResult {
  const { p1, p2, h1, s1, hf, hfg, sf, sfg, vf, turbine, pump } = input;
  const s = showSteam;
  const h = (v: number) => s(v, 5);
  const x2s = (s1 - sf) / sfg;
  const h2s = hf + x2s * hfg;
  const wtIdeal = h1 - h2s;
  const wpIdeal = vf * (p1 * 1000 - p2);
  const turbineWork = (wtIdeal * turbine) / 100;
  const pumpWork = wpIdeal / (pump / 100);
  const h2 = h1 - turbineWork;
  const h4 = hf + pumpWork;
  const xReal = (h2 - hf) / hfg;
  const x2 = xReal > 1 ? null : xReal;
  const net = turbineWork - pumpWork;
  const heatIn = h1 - h4;
  const heatOut = h2 - hf;
  const efficiency = net / heatIn;
  const ideal = (wtIdeal - wpIdeal) / (h1 - hf - wpIdeal);
  const steamRate = 3600 / net;
  const perfect = turbine === 100 && pump === 100;
  const lines = [
    `Turbine, no losses: the entropy stays the same. x2 = (s1 − sf) ÷ sfg = (${s(s1, 5)} − ${s(sf, 5)}) ÷ ${s(sfg, 5)} = ${s(x2s)}.`,
    `h2 = hf + x2 · hfg = ${h(hf)} + ${s(x2s)} × ${h(hfg)} = ${h(h2s)} kJ/kg.`,
    turbine === 100
      ? `Turbine work = h1 − h2 = ${h(h1)} − ${h(h2s)} = ${s(turbineWork)} kJ/kg.`
      : `Turbine work = ${s(turbine)}% of (${h(h1)} − ${h(h2s)}) = ${s(turbineWork)} kJ/kg. The steam really leaves with h2 = ${h(h2)} kJ/kg, ${x2 === null ? 'dry' : `x2 = ${s(x2)}`}.`,
    `Pump work = vf (p1 − p2) = ${s(vf)} × (${s(p1 * 1000, 5)} − ${s(p2)}) = ${s(wpIdeal)} kJ/kg${pump === 100 ? '' : `; ÷ ${s(pump / 100)} = ${s(pumpWork)} kJ/kg`}. So h4 = ${h(h4)} kJ/kg.`,
    `Heat in = h1 − h4 = ${s(heatIn)} kJ/kg. Heat out = h2 − hf = ${s(heatOut)} kJ/kg.`,
    `Net work = ${s(turbineWork)} − ${s(pumpWork)} = ${s(net)} kJ/kg. Efficiency = ${s(net)} ÷ ${s(heatIn)} = ${s(efficiency * 100)}%.`,
    `Steam rate = 3600 ÷ ${s(net)} = ${s(steamRate)} kg for each kWh.`,
  ];
  const notes = [
    x2 === null
      ? 'The steam leaves the real turbine dry.'
      : x2 < 0.88
        ? `The steam leaves the turbine with ${s((1 - x2) * 100, 3)}% water. More than about 12% wears the last blades; hotter steam or reheating helps.`
        : `The steam leaves the turbine with ${s((1 - x2) * 100, 3)}% water, which blades can usually stand.`,
    `The pump takes only ${s((pumpWork / turbineWork) * 100, 3)}% of the turbine work, because water takes up far less room than steam.`,
  ];
  if (!perfect) notes.push(`Without losses the efficiency would be ${s(ideal * 100)}%.`);
  return {
    input, x2s, h2s, x2, h2, h4, turbineWork, pumpWork, net, heatIn, heatOut, efficiency, ideal, steamRate, hot: boilingTemp(p1), cold: hfg / sfg, lines, notes,
    answer: `The cycle turns ${s(efficiency * 100)}% of the heat into work: ${s(net)} kJ for each kg of steam. The steam leaves the turbine ${x2 === null ? 'dry' : `with dryness x2 = ${s(x2)}`}.`,
  };
}
