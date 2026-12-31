/**
 * Cooling tower: range, approach, effectiveness, heat rejected, and the water it uses up
 * (evaporation, drift, blowdown, make-up) from a balance of the dissolved salts.
 * Evaporation uses the rule 0.00085 × 1.8 × flow × range. Deterministic, no AI.
 */

export interface CooltowerInput {
  /** Water temperatures in °C. */
  hot: number;
  cold: number;
  /** Wet-bulb temperature of the air in °C. */
  wet: number;
  /** Circulating water in m³/h. */
  flow: number;
  /** Cycles of concentration wanted. */
  cycles: number;
  /** Drift in % of the flow. */
  drift: number;
}

export interface CooltowerResult {
  input: CooltowerInput;
  range: number;
  approach: number;
  /** In %. */
  effectiveness: number;
  /** Heat rejected in kW and in tons of refrigeration. */
  heat: number;
  tons: number;
  /** Water in m³/h. */
  evaporation: number;
  driftLoss: number;
  blowdown: number;
  makeup: number;
  /** Cycles really reached: fewer than wanted when drift alone carries too much salt away. */
  reached: number;
  answer: string;
}

export type CooltowerFields = Record<keyof CooltowerInput, string>;

export const COOLTOWER_CP = 4.187;

export const COOLTOWER_EXAMPLES: { label: string; fields: CooltowerFields }[] = [
  { label: 'Power plant', fields: { hot: '42', cold: '32', wet: '27', flow: '1000', cycles: '4', drift: '0.02' } },
  { label: 'Humid day', fields: { hot: '42', cold: '34', wet: '32', flow: '1000', cycles: '4', drift: '0.02' } },
  { label: 'Too much drift', fields: { hot: '37', cold: '32', wet: '26', flow: '500', cycles: '6', drift: '0.2' } },
];

export function fmtCooltower(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCooltower(t: CooltowerFields): { values?: CooltowerInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: CooltowerInput = { hot: n(t.hot), cold: n(t.cold), wet: n(t.wet), flow: n(t.flow), cycles: n(t.cycles), drift: n(t.drift) };
  if (!(v.hot > 0 && v.hot <= 80)) return { error: 'The hot water is above 0 and at most 80 °C.' };
  if (!(v.cold < v.hot)) return { error: 'The cold water must be cooler than the hot water.' };
  if (!(v.wet >= 0)) return { error: 'The wet-bulb temperature is 0 °C or more.' };
  if (!(v.wet < v.cold)) return { error: 'The water cannot be cooled to the wet-bulb temperature or below it.' };
  if (!(v.flow >= 1 && v.flow <= 100000)) return { error: 'The water flow is from 1 to 100000 m³/h.' };
  if (!(v.cycles >= 1.1 && v.cycles <= 20)) return { error: 'The cycles of concentration are from 1.1 to 20.' };
  if (!(v.drift >= 0 && v.drift <= 1)) return { error: 'The drift is from 0 to 1% of the flow.' };
  return { values: v };
}

/** Make-up water in m³/h at a number of cycles (evaporation and drift known). */
export function cooltowerMakeup(evaporation: number, driftLoss: number, cycles: number): number {
  return evaporation + Math.max(driftLoss, evaporation / (cycles - 1));
}

export function solveCooltower(input: CooltowerInput): CooltowerResult {
  const { hot, cold, wet, flow, cycles, drift } = input;
  const range = hot - cold;
  const approach = cold - wet;
  const evaporation = 0.00085 * 1.8 * flow * range;
  const driftLoss = (flow * drift) / 100;
  // Salt only leaves with liquid water: drift and blowdown together must be E ÷ (C − 1).
  const blowdown = Math.max(0, evaporation / (cycles - 1) - driftLoss);
  const makeup = cooltowerMakeup(evaporation, driftLoss, cycles);
  const effectiveness = (100 * range) / (range + approach);
  const f = fmtCooltower;
  return {
    input,
    range,
    approach,
    effectiveness,
    heat: (flow * 1000 * COOLTOWER_CP * range) / 3600,
    tons: (flow * 1000 * range) / 3024,
    evaporation,
    driftLoss,
    blowdown,
    makeup,
    reached: makeup / (blowdown + driftLoss),
    answer: `Range ${f(range)} °C, approach ${f(approach)} °C, effectiveness ${f(effectiveness)}%. The tower needs ${f(makeup)} m³ of new water an hour.`,
  };
}
