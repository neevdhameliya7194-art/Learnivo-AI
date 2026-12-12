/**
 * Psychrometry of moist air from the dry-bulb temperature and either the relative humidity or the
 * wet-bulb temperature, at a given total pressure (ASHRAE Fundamentals relations, SI units):
 *   saturation pressure of water pws(T) by the Hyland–Wexler equation (liquid water, 0–200 °C),
 *   humidity ratio ω = 0.621945·pv / (p − pv),
 *   wet bulb from ω = ((2501 − 2.326·Twb)·ωs(Twb) − 1.006·(T − Twb)) / (2501 + 1.86·T − 4.186·Twb),
 *   enthalpy h = 1.006·T + ω·(2501 + 1.86·T) kJ/kg dry air,
 *   specific volume v = 0.287042·(T + 273.15)·(1 + 1.607858·ω) / p m³/kg dry air,
 * dew point and wet bulb by bisection. Deterministic, no AI.
 */

export type PsychroMode = 'rh' | 'wb';

export const PSYCHRO_LIMITS = { minT: 0, maxT: 60, minP: 50, maxP: 110 } as const;

export interface PsychroInput {
  mode: PsychroMode;
  /** Dry-bulb temperature, °C. */
  t: number;
  /** Relative humidity in % (mode rh) or wet-bulb temperature in °C (mode wb). */
  second: number;
  /** Total pressure, kPa. */
  p: number;
}

export interface PsychroResult {
  input: PsychroInput;
  /** Saturation pressure at the dry bulb, kPa. */
  pws: number;
  /** Partial pressure of the water vapour, kPa. */
  pv: number;
  rh: number;
  /** Humidity ratio, kg water per kg dry air. */
  w: number;
  /** Humidity ratio of saturated air at the dry bulb. */
  ws: number;
  /** Degree of saturation ω/ωs. */
  mu: number;
  /** °C; null when below 0 °C (frost point, not computed). */
  dew: number | null;
  wb: number | null;
  h: number;
  v: number;
  /** Working, one step per property. */
  steps: string[];
  answer: string;
}

const sig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) ? 0 : v).toString().replace('-', '−');
};

/** Saturation pressure over liquid water in kPa (Hyland–Wexler, as in ASHRAE Fundamentals). */
export function psychroSatPressure(tC: number): number {
  const T = tC + 273.15;
  const ln = -5.8002206e3 / T + 1.3914993 - 4.8640239e-2 * T + 4.1764768e-5 * T * T - 1.4452093e-8 * T ** 3 + 6.5459673 * Math.log(T);
  return Math.exp(ln) / 1000;
}

const ratio = (pv: number, p: number) => (0.621945 * pv) / (p - pv);

/** Humidity ratio on the adiabatic-saturation (wet-bulb) line through Twb. */
function wFromWetBulb(t: number, twb: number, p: number): number {
  const wsWb = ratio(psychroSatPressure(twb), p);
  return ((2501 - 2.326 * twb) * wsWb - 1.006 * (t - twb)) / (2501 + 1.86 * t - 4.186 * twb);
}

function bisect(f: (x: number) => number, lo: number, hi: number): number {
  let a = lo;
  let b = hi;
  let fa = f(a);
  for (let i = 0; i < 100; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fa * fm <= 0) b = m;
    else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

export function parsePsychro(mode: PsychroMode, tText: string, secondText: string, pText: string): { values?: PsychroInput; error?: string } {
  const t = Number(tText.trim());
  if (!tText.trim() || !Number.isFinite(t)) return { error: 'Type the dry-bulb temperature in °C.' };
  if (t < PSYCHRO_LIMITS.minT || t > PSYCHRO_LIMITS.maxT) return { error: `Keep the dry-bulb temperature between ${PSYCHRO_LIMITS.minT} and ${PSYCHRO_LIMITS.maxT} °C.` };
  const p = Number(pText.trim());
  if (!pText.trim() || !Number.isFinite(p)) return { error: 'Type the total pressure in kPa (101.325 at sea level).' };
  if (p < PSYCHRO_LIMITS.minP || p > PSYCHRO_LIMITS.maxP) return { error: `Keep the pressure between ${PSYCHRO_LIMITS.minP} and ${PSYCHRO_LIMITS.maxP} kPa.` };
  const second = Number(secondText.trim());
  if (mode === 'rh') {
    if (!secondText.trim() || !Number.isFinite(second)) return { error: 'Type the relative humidity in %.' };
    if (second <= 0 || second > 100) return { error: 'The relative humidity must be more than 0 and at most 100 %.' };
  } else {
    if (!secondText.trim() || !Number.isFinite(second)) return { error: 'Type the wet-bulb temperature in °C.' };
    if (second > t) return { error: 'The wet bulb cannot be warmer than the dry bulb.' };
    if (second < 0) return { error: 'Keep the wet bulb at 0 °C or above (below that the wick freezes).' };
    if (wFromWetBulb(t, second, p) < 0) return { error: 'That wet bulb is too low for this dry bulb: the air would need negative moisture.' };
  }
  return { values: { mode, t, second, p } };
}

export function solvePsychro(input: PsychroInput): PsychroResult {
  const { t, p } = input;
  const pws = psychroSatPressure(t);
  const ws = ratio(pws, p);
  let pv: number;
  let w: number;
  let rh: number;
  const steps: string[] = [];
  steps.push(`Saturation pressure at the dry bulb ${sig(t)} °C (Hyland–Wexler): pws = ${sig(pws)} kPa.`);
  if (input.mode === 'rh') {
    rh = input.second;
    pv = (rh / 100) * pws;
    w = ratio(pv, p);
    steps.push(`Vapour pressure pv = φ·pws = ${sig(rh / 100)} × ${sig(pws)} = ${sig(pv)} kPa.`);
    steps.push(`Humidity ratio ω = 0.622·pv / (p − pv) = 0.622 × ${sig(pv)} / (${Number(p.toPrecision(6))} − ${sig(pv)}) = ${sig(w)} kg/kg (${sig(w * 1000)} g per kg of dry air).`);
  } else {
    const twb = input.second;
    const pwsWb = psychroSatPressure(twb);
    const wsWb = ratio(pwsWb, p);
    w = wFromWetBulb(t, twb, p);
    pv = (w * p) / (0.621945 + w);
    rh = (pv / pws) * 100;
    steps.push(`At the wet bulb ${sig(twb)} °C: pws = ${sig(pwsWb)} kPa and ωs = ${sig(wsWb)} kg/kg. Adiabatic saturation: ω = ((2501 − 2.326·Twb)·ωs − 1.006·(T − Twb)) / (2501 + 1.86·T − 4.186·Twb) = ${sig(w)} kg/kg.`);
    steps.push(`Vapour pressure pv = ω·p / (0.622 + ω) = ${sig(pv)} kPa, so the relative humidity φ = pv / pws = ${sig(rh)} %.`);
  }
  const mu = w / ws;
  const pws0 = psychroSatPressure(0);
  const dew = pv >= pws0 ? (rh >= 100 - 1e-9 ? t : bisect((x) => psychroSatPressure(x) - pv, 0, t)) : null;
  steps.push(
    dew === null
      ? `Dew point: the vapour pressure ${sig(pv)} kPa is below pws at 0 °C (${sig(pws0)} kPa), so the dew point is below 0 °C (a frost point, not computed here).`
      : `Dew point: the temperature where pws equals pv = ${sig(pv)} kPa, found by bisection: ${sig(dew)} °C. Cooling the air below this at constant ω condenses water.`,
  );
  let wb: number | null;
  if (input.mode === 'wb') wb = input.second;
  else {
    const f = (x: number) => wFromWetBulb(t, x, p) - w;
    wb = f(0) > 0 ? null : bisect(f, 0, t);
  }
  steps.push(wb === null ? 'Wet bulb: below 0 °C for this air (not computed here).' : `Wet bulb (adiabatic saturation temperature): ${sig(wb)} °C; wet-bulb depression ${sig(t - wb)} °C.`);
  const h = 1.006 * t + w * (2501 + 1.86 * t);
  steps.push(`Enthalpy h = 1.006·T + ω·(2501 + 1.86·T) = ${sig(1.006 * t)} + ${sig(w)} × ${sig(2501 + 1.86 * t)} = ${sig(h)} kJ per kg of dry air.`);
  const v = (0.287042 * (t + 273.15) * (1 + 1.607858 * w)) / p;
  steps.push(`Specific volume v = 0.287·(T + 273.15)·(1 + 1.608·ω) / p = ${sig(v)} m³ per kg of dry air; degree of saturation ω/ωs = ${sig(w)} / ${sig(ws)} = ${sig(mu)}.`);
  const answer = `At ${sig(t)} °C and ${sig(rh)} % relative humidity: ω = ${sig(w * 1000)} g/kg, dew point ${dew === null ? 'below 0' : sig(dew)} °C, wet bulb ${wb === null ? 'below 0' : sig(wb)} °C, h = ${sig(h)} kJ/kg.`;
  return { input, pws, pv, rh, w, ws, mu, dew, wb, h, v, steps, answer };
}
