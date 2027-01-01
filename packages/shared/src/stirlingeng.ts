/**
 * Ideal Stirling engine with a regenerator, for 1 kg of gas.
 *   1→2 compression at the cold temperature, 2→3 heating at constant volume,
 *   3→4 expansion at the hot temperature, 4→1 cooling at constant volume.
 *   work per cycle        w = R (Th − Tc) ln r
 *   heat from the burner  q = R Th ln r + (1 − ε) cv (Th − Tc)
 * The regenerator (a pack of fine wire) stores the heat of 4→1 and gives the share ε of it back in
 * 2→3. With ε = 1 the efficiency is Carnot's, 1 − Tc/Th. Deterministic, no AI.
 */

export const STIRLING_GASES = {
  air: { label: 'Air', R: 0.287, cv: 0.718 },
  helium: { label: 'Helium', R: 2.077, cv: 3.116 },
  hydrogen: { label: 'Hydrogen', R: 4.124, cv: 10.18 },
} as const;

export type StirlingGas = keyof typeof STIRLING_GASES;

export interface StirlingEngInput {
  gas: StirlingGas;
  /** Temperatures in °C. */
  hot: number;
  cold: number;
  /** Largest volume ÷ smallest volume. */
  ratio: number;
  /** Regenerator effectiveness, %. */
  regen: number;
  /** Pressure at the start of the compression, kPa. */
  pressure: number;
}

export interface StirlingEngState {
  /** kPa, m³/kg, K. */
  p: number;
  v: number;
  T: number;
}

export interface StirlingEngResult {
  input: StirlingEngInput;
  states: [StirlingEngState, StirlingEngState, StirlingEngState, StirlingEngState];
  /** kJ/kg: heat let out in 1→2, heat to warm the gas in 2→3, heat taken in 3→4. */
  rejected: number;
  warming: number;
  expansion: number;
  returned: number;
  burner: number;
  work: number;
  /** Efficiencies in %. */
  efficiency: number;
  carnot: number;
  without: number;
  /** Mean effective pressure, kPa. */
  mep: number;
  answer: string;
}

export interface StirlingEngFields {
  gas: StirlingGas;
  hot: string;
  cold: string;
  ratio: string;
  regen: string;
  pressure: string;
}

export const STIRLING_EXAMPLES: { label: string; fields: StirlingEngFields }[] = [
  { label: 'Air engine', fields: { gas: 'air', hot: '627', cold: '27', ratio: '4', regen: '80', pressure: '100' } },
  { label: 'No regenerator', fields: { gas: 'air', hot: '627', cold: '27', ratio: '4', regen: '0', pressure: '100' } },
  { label: 'Solar dish, helium', fields: { gas: 'helium', hot: '720', cold: '50', ratio: '1.8', regen: '95', pressure: '5000' } },
];

/** Four significant figures. */
export function fmtStirling(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseStirlingEng(f: StirlingEngFields): { values?: StirlingEngInput; error?: string } {
  const read = (s: string) => (/^[-−]?\d+(\.\d+)?$/.test(s.trim()) ? Number(s.trim().replace('−', '-')) : NaN);
  const [hot, cold, ratio, regen, pressure] = [f.hot, f.cold, f.ratio, f.regen, f.pressure].map(read) as [number, number, number, number, number];
  if (!(cold >= -200 && cold <= 1000)) return { error: 'The cold side is −200 to 1000 °C.' };
  if (!(hot <= 2000)) return { error: 'The hot side is at most 2000 °C.' };
  if (!(hot >= cold + 1)) return { error: 'The hot side must be warmer than the cold side.' };
  if (!(ratio >= 1.05 && ratio <= 30)) return { error: 'The volume ratio is 1.05 to 30.' };
  if (!(regen >= 0 && regen <= 100)) return { error: 'The regenerator gives back 0 to 100 %.' };
  if (!(pressure >= 1 && pressure <= 50000)) return { error: 'The pressure at the start is 1 to 50000 kPa.' };
  return { values: { gas: f.gas, hot, cold, ratio, regen, pressure } };
}

export function solveStirlingEng(input: StirlingEngInput): StirlingEngResult {
  const { R, cv } = STIRLING_GASES[input.gas];
  const [Th, Tc] = [input.hot + 273, input.cold + 273];
  const { ratio, pressure } = input;
  const big = (R * Tc) / pressure;
  const small = big / ratio;
  const at = (T: number, v: number): StirlingEngState => ({ p: (R * T) / v, v, T });
  const ln = Math.log(ratio);
  const warming = cv * (Th - Tc);
  const [rejected, expansion] = [R * Tc * ln, R * Th * ln];
  const returned = (warming * input.regen) / 100;
  const burner = expansion + warming - returned;
  const work = expansion - rejected;
  const [efficiency, carnot, without] = [(100 * work) / burner, 100 * (1 - Tc / Th), (100 * work) / (expansion + warming)];
  const f = fmtStirling;
  return {
    input,
    states: [at(Tc, big), at(Tc, small), at(Th, small), at(Th, big)],
    rejected,
    warming,
    expansion,
    returned,
    burner,
    work,
    efficiency,
    carnot,
    without,
    mep: work / (big - small),
    answer: `Each kg of gas gives ${f(work)} kJ of work per cycle from ${f(burner)} kJ of heat: ${f(efficiency)}% efficient. The Carnot limit is ${f(carnot)}%.`,
  };
}
