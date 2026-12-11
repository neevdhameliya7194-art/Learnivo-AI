/**
 * Single-phase transformer efficiency and voltage regulation from the open-circuit (iron) loss
 * and the full-load copper loss: efficiency at any load and power factor, the load for maximum
 * efficiency (where copper loss equals iron loss) and the approximate regulation from the
 * per-unit resistance and reactance. Rating in kVA, losses in W, load as % of full load.
 * Deterministic, no AI.
 */

export type TxPf = 'lagging' | 'unity' | 'leading';

export interface TxInput {
  /** Rating, kVA. */
  rating: number;
  /** Iron (core) loss, W, from the open-circuit test. */
  iron: number;
  /** Full-load copper loss, W, from the short-circuit test. */
  copper: number;
  /** Load as a percentage of full load. */
  load: number;
  /** Power factor (0 to 1) and whether the current lags or leads. */
  pf: number;
  kind: TxPf;
  /** Percent leakage reactance. */
  reactance: number;
}

export interface TxResult {
  input: TxInput;
  /** Load fraction x, output kW, copper loss at this load W, efficiency %. */
  x: number;
  output: number;
  copperNow: number;
  efficiency: number;
  /** Load fraction and kVA for maximum efficiency, and that efficiency at this power factor. */
  xMax: number;
  kvaMax: number;
  effMax: number;
  /** Percent resistance (= full-load copper loss ÷ rating) and the regulation, %. */
  resistance: number;
  regulation: number;
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export function showTx(x: number): string {
  if (x === 0) return '0';
  const s = String(Number(x.toPrecision(4)));
  return s.replace('-', '−');
}

export function parseTransformer(kind: TxPf, t: { rating: string; iron: string; copper: string; load: string; pf: string; reactance: string }): { values?: TxInput; error?: string } {
  const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const need = (s: string, what: string, example: string, max: number, zero = false): number | string => {
    const v = num(s);
    if (Number.isNaN(v) || v < 0 || (!zero && v === 0)) return `Type ${what} as a ${zero ? 'number of 0 or more' : 'positive number'}, like ${example}.`;
    if (v > max) return `Use ${what} of at most ${max.toLocaleString('en-US')}.`;
    return v;
  };
  const rating = need(t.rating, 'the rating in kVA', '50', 1e6);
  if (typeof rating === 'string') return { error: rating };
  const iron = need(t.iron, 'the iron loss in W', '500', 1e8);
  if (typeof iron === 'string') return { error: iron };
  const copper = need(t.copper, 'the full-load copper loss in W', '800', 1e8);
  if (typeof copper === 'string') return { error: copper };
  if (iron + copper >= rating * 1000) return { error: `The losses (${showTx(iron + copper)} W) must be smaller than the rating (${showTx(rating * 1000)} VA).` };
  const load = need(t.load, 'the load as a % of full load', '75', 200);
  if (typeof load === 'string') return { error: load };
  let pf = 1;
  if (kind !== 'unity') {
    const v = need(t.pf, 'the power factor', '0.8', 1);
    if (typeof v === 'string') return { error: v };
    if (v === 1) return { error: 'A power factor of 1 is unity: choose "Unity" or type a value below 1, like 0.8.' };
    pf = v;
  }
  const reactance = need(t.reactance, 'the % reactance', '4', 50, true);
  if (typeof reactance === 'string') return { error: reactance };
  return { values: { rating, iron, copper, load, pf, kind, reactance } };
}

export function solveTransformer(input: TxInput): TxResult {
  const { rating, iron, copper, load, pf, kind, reactance } = input;
  const n = showTx;
  const steps: string[] = [];
  const x = load / 100;
  const output = x * rating * pf;
  steps.push(`Output = x × S × cos φ = ${n(x)} × ${n(rating)} kVA × ${n(pf)} = ${n(output)} kW.`);
  const copperNow = x * x * copper;
  steps.push(`Copper loss varies as the square of the load: x² × Pcu = ${n(x)}² × ${n(copper)} = ${n(copperNow)} W. Iron loss stays ${n(iron)} W at any load.`);
  const outW = output * 1000;
  const efficiency = (outW / (outW + iron + copperNow)) * 100;
  steps.push(`Efficiency η = output/(output + iron + copper) = ${n(outW)}/(${n(outW)} + ${n(iron)} + ${n(copperNow)}) = ${n(efficiency)}%.`);
  const xMax = Math.sqrt(iron / copper);
  const kvaMax = xMax * rating;
  const outMax = xMax * rating * pf * 1000;
  const effMax = (outMax / (outMax + 2 * iron)) * 100;
  steps.push(`Efficiency is greatest when copper loss = iron loss: x = √(Pi/Pcu) = √(${n(iron)}/${n(copper)}) = ${n(xMax)}, that is ${n(xMax * 100)}% load or ${n(kvaMax)} kVA${xMax > 1 ? ' (above full load)' : ''}.`);
  steps.push(`Maximum efficiency at this power factor = ${n(outMax)}/(${n(outMax)} + 2 × ${n(iron)}) = ${n(effMax)}%.`);
  const resistance = (copper / (rating * 1000)) * 100;
  steps.push(`Percent resistance = Pcu/S × 100 = ${n(copper)}/${n(rating * 1000)} × 100 = ${n(resistance)}%.`);
  const sin = Math.sqrt(Math.max(0, 1 - pf * pf));
  const sign = kind === 'leading' ? -1 : 1;
  const regulation = x * (resistance * pf + sign * reactance * sin);
  steps.push(
    kind === 'unity'
      ? `Regulation ≈ x(%R cos φ + %X sin φ) = ${n(x)} × (${n(resistance)} × 1 + ${n(reactance)} × 0) = ${n(regulation)}%.`
      : `Regulation ≈ x(%R cos φ ${kind === 'leading' ? '−' : '+'} %X sin φ) = ${n(x)} × (${n(resistance)} × ${n(pf)} ${kind === 'leading' ? '−' : '+'} ${n(reactance)} × ${n(sin)}) = ${n(regulation)}%${regulation < 0 ? ': negative, so the voltage rises on load' : ''}.`,
  );
  const answer = `Efficiency ${n(efficiency)}%, regulation ${n(regulation)}%; maximum efficiency ${n(effMax)}% at ${n(xMax * 100)}% load.`;
  return { input, x, output, copperNow, efficiency, xMax, kvaMax, effMax, resistance, regulation, steps, answer };
}

/** Efficiency (%) at load fraction x for the given transformer and power factor. */
export function txEfficiencyAt(input: TxInput, x: number): number {
  const out = x * input.rating * input.pf * 1000;
  return out === 0 ? 0 : (out / (out + input.iron + x * x * input.copper)) * 100;
}
