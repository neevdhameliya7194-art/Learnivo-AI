/**
 * I–V curve of a solar panel from its data sheet, with the ideal one-diode model:
 *   I = Isc − I₀·(e^(V/a) − 1), a = n·Ns·kT/q, I₀ = Isc/(e^(Voc/a) − 1)
 * Sun and temperature (test conditions: 1000 W/m², 25 °C):
 *   Isc = Isc₀·(G/1000)·(1 + α·ΔT), Voc = Voc₀·(1 + β·ΔT) + a·ln(G/1000)
 * Maximum power point: dP/dV = 0, that is e^(v)·(1 + v) = Isc/I₀ + 1 with v = V/a (bisection).
 * The load is a resistor: V/R = I(V). Series and shunt resistance are left out. Deterministic, no AI.
 */

/** Boltzmann constant over the charge of an electron, V/K. */
export const SOLAR_KQ = 8.617333e-5;

export interface SolarInput {
  isc: number;
  voc: number;
  cells: number;
  n: number;
  sun: number;
  temp: number;
  /** % per K. */
  alpha: number;
  beta: number;
  load: number;
}

export interface SolarResult {
  input: SolarInput;
  /** Values at this sun and temperature. */
  isc: number;
  voc: number;
  /** a = n·Ns·kT/q. */
  a: number;
  i0: number;
  vmp: number;
  imp: number;
  pmax: number;
  fill: number;
  vLoad: number;
  iLoad: number;
  pLoad: number;
  best: number;
  /** Duty cycle of an ideal buck–boost converter that makes the load look like the best one. */
  duty: number;
  working: string[];
  answer: string;
}

export const showSolar = (v: number): string => {
  if (v !== 0 && Math.abs(v) < 1e-6) return v.toExponential(3).replaceAll('-', '−');
  return String(Number(v.toPrecision(4)) + 0).replace('-', '−');
};

export function solarCurrent(v: number, r: Pick<SolarResult, 'isc' | 'i0' | 'a'>): number {
  return r.isc - r.i0 * Math.expm1(v / r.a);
}

function root(f: (x: number) => number, lo: number, hi: number): number {
  // f falls from plus to minus.
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export function solveSolar(input: SolarInput): SolarResult {
  const { cells, n, sun, temp, alpha, beta, load } = input;
  const s = showSolar;
  const g = sun / 1000;
  const dT = temp - 25;
  const a = n * cells * SOLAR_KQ * (temp + 273.15);
  const isc = input.isc * g * (1 + (alpha / 100) * dT);
  const voc = input.voc * (1 + (beta / 100) * dT) + a * Math.log(g);
  const i0 = isc / Math.expm1(voc / a);
  const curve = { isc, i0, a };
  // dP/dV = I + V·dI/dV
  const vmp = root((v) => solarCurrent(v, curve) - (v / a) * i0 * Math.exp(v / a), 0, voc);
  const imp = solarCurrent(vmp, curve);
  const pmax = vmp * imp;
  const vLoad = root((v) => solarCurrent(v, curve) - v / load, 0, voc);
  const iLoad = vLoad / load;
  const pLoad = vLoad * iLoad;
  const best = vmp / imp;
  const duty = 1 / (1 + Math.sqrt(best / load));
  const signed = (v: number) => (v < 0 ? `(${s(v)})` : s(v));
  const working = [
    `Isc = ${s(input.isc)} × ${s(g)} × (1 + ${signed(alpha / 100)} × ${signed(dT)}) = ${s(isc)} A`,
    `a = n·Ns·kT/q = ${s(n)} × ${cells} × ${s(SOLAR_KQ * (temp + 273.15))} = ${s(a)} V`,
    `Voc = ${s(input.voc)} × (1 + ${signed(beta / 100)} × ${signed(dT)}) + ${s(a)} × ln ${s(g)} = ${s(voc)} V`,
    `Best point: ${s(vmp)} V × ${s(imp)} A = ${s(pmax)} W, best load = ${s(best)} Ω`,
    `Fill factor = ${s(pmax)} / (${s(voc)} × ${s(isc)}) = ${s(pmax / (voc * isc))}`,
    `With ${s(load)} Ω: ${s(vLoad)} V × ${s(iLoad)} A = ${s(pLoad)} W`,
  ];
  const answer = `The panel can give ${s(pmax)} W at ${s(vmp)} V. The load of ${s(load)} Ω takes ${s(pLoad)} W, which is ${s(Number(((100 * pLoad) / pmax).toFixed(1)))} % of it.`;
  return { input, isc, voc, a, i0, vmp, imp, pmax, fill: pmax / (voc * isc), vLoad, iLoad, pLoad, best, duty, working, answer };
}

export function parseSolar(t: Record<keyof SolarInput, string>): { values?: SolarInput; error?: string } {
  const num = (s: string) => {
    const v = s.trim().replace('−', '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(v) ? Number(v) : NaN;
  };
  const rows: [keyof SolarInput, number, number, string][] = [
    ['isc', 0.001, 100, 'The short-circuit current must be 0.001 to 100 A.'],
    ['voc', 0.1, 1000, 'The open-circuit voltage must be 0.1 to 1000 V.'],
    ['cells', 1, 1000, 'The number of cells in series must be a whole number from 1 to 1000.'],
    ['n', 1, 2, 'The ideality factor n must be 1 to 2.'],
    ['sun', 10, 1500, 'The sunlight must be 10 to 1500 W/m².'],
    ['temp', -40, 100, 'The cell temperature must be −40 to 100 °C.'],
    ['alpha', -0.5, 0.5, 'The current coefficient must be −0.5 to 0.5 % per °C.'],
    ['beta', -1, 0, 'The voltage coefficient must be −1 to 0 % per °C.'],
    ['load', 0.001, 1e6, 'The load must be 0.001 to 1000000 Ω.'],
  ];
  const values = {} as SolarInput;
  for (const [key, lo, hi, error] of rows) {
    const v = num(t[key]);
    if (!(v >= lo && v <= hi) || (key === 'cells' && !Number.isInteger(v))) return { error };
    values[key] = v;
  }
  const each = values.voc / values.cells;
  if (each < 0.3 || each > 1.5) return { error: `That is ${showSolar(each)} V for each cell. A cell has 0.3 to 1.5 V; check the voltage and the number of cells.` };
  if (solveSolar(values).voc <= 0) return { error: 'With so little sun and so much heat this model gives no voltage.' };
  return { values };
}
