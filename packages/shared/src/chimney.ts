/**
 * Natural draught of a chimney, as in boiler textbooks. Air at 1 atm has density 353/T; the flue
 * gases from m kg of air and 1 kg of fuel have 353(m + 1)/(m·T).
 *   draught h = 353 H [1/Ta − (m + 1)/(m Tg)]           kg/m², the same as mm of water
 *   as a column of hot gas H1 = H [m Tg / ((m + 1) Ta) − 1]
 *   speed V = √(2 g H1 (1 − loss)),  flow per area = V · density of the gas
 * The flow per area is greatest when Tg = 2 Ta (m + 1)/m. Deterministic, no AI.
 */

export const CHIMNEY_LIMITS = { height: [5, 300], air: [-20, 50], gas: [40, 800], ratio: [10, 40], fuel: [10, 100000], loss: [0, 90] } as const;
const G = 9.81;
const K = 273.15;

export interface ChimneyInput {
  /** m, °C, °C, kg of air per kg of fuel, kg of fuel per hour, percent of the draught. */
  height: number;
  air: number;
  gas: number;
  ratio: number;
  fuel: number;
  loss: number;
}

export type ChimneyFields = Record<keyof ChimneyInput, string>;

export interface ChimneyResult {
  input: ChimneyInput;
  airDensity: number;
  gasDensity: number;
  /** mm of water, and Pa. */
  draught: number;
  pascals: number;
  /** m of hot gas, m/s, kg/s, m. */
  column: number;
  speed: number;
  flow: number;
  diameter: number;
  /** Gas temperature for the greatest flow, °C, and this flow as a percentage of the greatest. */
  best: number;
  share: number;
  /** Heat of the gases above air temperature that becomes draught, percent. */
  efficiency: number;
  /** Other gas temperatures for the table. */
  rows: { gas: number; draught: number; share: number }[];
  answer: string;
}

export const CHIMNEY_EXAMPLES: { label: string; fields: ChimneyFields }[] = [
  { label: 'Boiler chimney', fields: { height: '40', air: '27', gas: '300', ratio: '18', fuel: '1000', loss: '20' } },
  { label: 'Greatest flow', fields: { height: '40', air: '27', gas: '360.5', ratio: '18', fuel: '1000', loss: '20' } },
  { label: 'Heat recovered', fields: { height: '40', air: '27', gas: '130', ratio: '18', fuel: '1000', loss: '20' } },
];

export function fmtChimney(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Flow per area at a gas temperature (°C) as a fraction of the greatest possible. */
export function chimneyFlow(gas: number, air: number, ratio: number): number {
  const x = (ratio * (gas + K)) / ((ratio + 1) * (air + K));
  return x > 1 ? (2 * Math.sqrt(x - 1)) / x : 0;
}

const NAMES: [keyof ChimneyInput, string, string][] = [
  ['height', 'height', ' m'],
  ['air', 'air temperature', ' °C'],
  ['gas', 'gas temperature', ' °C'],
  ['ratio', 'air per kg of fuel', ' kg'],
  ['fuel', 'fuel burnt', ' kg per hour'],
  ['loss', 'loss', ' %'],
];

export function parseChimney(f: ChimneyFields): { values?: ChimneyInput; error?: string } {
  const out = {} as ChimneyInput;
  for (const [key, name, unit] of NAMES) {
    const s = f[key].trim().replace('−', '-');
    const v = /^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN;
    const [lo, hi] = CHIMNEY_LIMITS[key];
    if (!(v >= lo && v <= hi)) return { error: `The ${name} must be a number from ${fmtChimney(lo)} to ${hi}${unit}.` };
    out[key] = v;
  }
  const least = ((out.ratio + 1) / out.ratio) * (out.air + K) - K;
  if (out.gas < least + 5) return { error: `There is no useful draught: the gases must be at least ${Math.ceil(least + 5)} °C here to be clearly lighter than the air.` };
  return { values: out };
}

export function solveChimney(input: ChimneyInput): ChimneyResult {
  const { height, air, gas, ratio, fuel, loss } = input;
  const [ta, tg] = [air + K, gas + K];
  const airDensity = 353 / ta;
  const gasDensity = (353 * (ratio + 1)) / (ratio * tg);
  const draught = height * (airDensity - gasDensity);
  const column = draught / gasDensity;
  const speed = Math.sqrt(2 * G * column * (1 - loss / 100));
  const flow = (fuel * (ratio + 1)) / 3600;
  const diameter = Math.sqrt((4 * flow) / (Math.PI * gasDensity * speed));
  const best = (2 * ta * (ratio + 1)) / ratio - K;
  const share = 100 * chimneyFlow(gas, air, ratio);
  const efficiency = (100 * G * column) / (1005 * (tg - ta));
  const at = (t: number) => ({ gas: t, draught: height * (airDensity - (353 * (ratio + 1)) / (ratio * (t + K))), share: 100 * chimneyFlow(t, air, ratio) });
  const f = fmtChimney;
  const answer = `The draught is ${f(draught)} mm of water (${f(draught * G)} Pa). The gases rise at ${f(speed)} m/s, and the chimney must be ${f(diameter)} m wide inside.`;
  return { input, airDensity, gasDensity, draught, pascals: draught * G, column, speed, flow, diameter, best, share, efficiency, rows: [100, 150, 200, 300, 400, 600, 800].map(at), answer };
}
