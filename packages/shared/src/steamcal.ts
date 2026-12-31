/**
 * Dryness of wet steam by a throttling calorimeter, with or without a separator in front.
 * Throttling keeps the enthalpy: hf1 + x·hfg1 = hg2 + cp(T2 − Tsat2), which needs superheated steam
 * after the valve. A separator that took out mw of water while ms of steam went on gives
 *   x = xt · ms ÷ (ms + mw). Steam-table values are typed in. Deterministic, no AI.
 */

export interface SteamCalInput {
  /** Before the valve, kJ/kg. */
  hf1: number;
  hfg1: number;
  /** After the valve: dry-steam enthalpy (kJ/kg), boiling point and thermometer reading (°C). */
  hg2: number;
  tsat2: number;
  t2: number;
  /** Specific heat of superheated steam, kJ/kg·K. */
  cp: number;
  /** Water caught by the separator and steam that went on, kg. */
  water: number;
  steam: number;
}

export interface SteamCalResult {
  input: SteamCalInput;
  /** Degrees of superheat after the valve. */
  superheat: number;
  /** Enthalpy after the valve, or null when the steam is still wet there. */
  h2: number | null;
  /** Dryness entering the valve. */
  xt: number | null;
  /** Dryness in the main pipe. */
  x: number | null;
  /** The wettest steam the valve can measure alone. */
  xMin: number;
  answer: string;
}

export const STEAMCAL_EXAMPLES: { label: string; hf1: string; hfg1: string; hg2: string; tsat2: string; t2: string; cp: string; water: string; steam: string }[] = [
  { label: '10 bar, throttling only', hf1: '762.6', hfg1: '2013.6', hg2: '2675.4', tsat2: '99.6', t2: '115', cp: '2.1', water: '0', steam: '2' },
  { label: 'With a separator', hf1: '762.6', hfg1: '2013.6', hg2: '2675.4', tsat2: '99.6', t2: '110', cp: '2.1', water: '0.2', steam: '2' },
  { label: 'Too wet to read', hf1: '762.6', hfg1: '2013.6', hg2: '2675.4', tsat2: '99.6', t2: '99.6', cp: '2.1', water: '0', steam: '2' },
];

/** Four significant figures, with a real minus sign. */
export function fmtSteamCal(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseSteamCal(t: { hf1: string; hfg1: string; hg2: string; tsat2: string; t2: string; cp: string; water: string; steam: string }): { values?: SteamCalInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: SteamCalInput = { hf1: num(t.hf1), hfg1: num(t.hfg1), hg2: num(t.hg2), tsat2: num(t.tsat2), t2: num(t.t2), cp: num(t.cp), water: num(t.water), steam: num(t.steam) };
  const inside = (x: number, lo: number, hi: number) => x >= lo && x <= hi;
  if (!inside(v.hf1, 100, 2000)) return { error: 'hf before the valve is a number from 100 to 2000 kJ/kg.' };
  if (!inside(v.hfg1, 100, 2500)) return { error: 'hfg before the valve is a number from 100 to 2500 kJ/kg.' };
  if (!inside(v.hg2, 2500, 2805)) return { error: 'hg after the valve is a number from 2500 to 2805 kJ/kg.' };
  if (!inside(v.tsat2, 5, 250)) return { error: 'The boiling point after the valve is a number from 5 to 250 °C.' };
  if (!inside(v.t2, 5, 400)) return { error: 'The thermometer reading is a number from 5 to 400 °C.' };
  if (v.t2 < v.tsat2) return { error: 'The thermometer cannot read less than the boiling point while there is steam.' };
  if (!inside(v.cp, 1.8, 3)) return { error: 'The specific heat of the steam is a number from 1.8 to 3 kJ/kg·K. Books often use 2.1.' };
  if (!inside(v.water, 0, 100)) return { error: 'The water caught is a number from 0 to 100 kg.' };
  if (!inside(v.steam, 0.1, 100)) return { error: 'The steam that went on is a number from 0.1 to 100 kg.' };
  if (v.t2 > v.tsat2 && v.hg2 + v.cp * (v.t2 - v.tsat2) > v.hf1 + v.hfg1 + 1e-9) return { error: 'These values give a dryness above 1: the steam was not wet before the valve. Check the readings.' };
  return { values: v };
}

export function solveSteamCal(input: SteamCalInput): SteamCalResult {
  const { hf1, hfg1, hg2, tsat2, t2, cp, water, steam } = input;
  const f = fmtSteamCal;
  const superheat = t2 - tsat2;
  const xMin = Math.min(1, (hg2 - hf1) / hfg1);
  if (superheat < 1e-9)
    return { input, superheat: 0, h2: null, xt: null, x: null, xMin, answer: `No answer from this reading: the steam is still at its boiling point after the valve, so it may be wet. Its dryness before the valve is at most ${f(xMin)}.` };
  const h2 = hg2 + cp * superheat;
  const xt = (h2 - hf1) / hfg1;
  const x = (xt * steam) / (steam + water);
  return { input, superheat, h2, xt, x, xMin, answer: `The steam in the pipe is ${f(x * 100)}% dry${water > 0 ? `: ${f(xt * 100)}% at the valve, less the water caught by the separator` : ''}. x = ${f(x)}.` };
}
