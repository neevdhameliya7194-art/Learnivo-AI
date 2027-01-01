/**
 * Common-emitter amplifier with voltage-divider bias, by the re model (Boylestad).
 * DC: approximate (VB = VCC R2/(R1 + R2), IE = (VB − VBE)/RE) or exact (Thévenin: IB = (ETh − VBE)/(RTh + (β + 1)RE)).
 * AC: re = VT/IE with VT = 26 mV; RE bypassed or not.
 *   Zi = R1 ‖ R2 ‖ β(re [+ RE]),  Zo ≈ RC (ro ignored),  Av = −(RC ‖ RL)/(re [+ RE]),
 *   with a source resistance Avs = Av Zi/(Zi + Rs), and the current gain Ai = −Av Zi/RL.
 * Resistances in kΩ, currents in mA, voltages in V. Deterministic, no AI.
 */

export type CeMethod = 'approx' | 'exact';

export interface CeAmpInput {
  method: CeMethod;
  bypassed: boolean;
  vcc: number;
  r1: number;
  r2: number;
  rc: number;
  re: number;
  /** Load, kΩ; 0 = no load. */
  rl: number;
  /** Source resistance, kΩ; 0 = ideal source. */
  rs: number;
  beta: number;
}

export interface CeAmpResult {
  input: CeAmpInput;
  vb: number;
  ve: number;
  vc: number;
  ie: number;
  ic: number;
  vce: number;
  /** Ω. */
  re: number;
  /** kΩ. */
  zi: number;
  zo: number;
  av: number;
  avs: number;
  /** Current gain, null with no load. */
  ai: number | null;
  /** Gain had RE been bypassed / not bypassed (the other choice), for comparison. */
  avOther: number;
  lines: string[];
  answer: string;
}

export const CE_VBE = 0.7;
export const CE_VT = 0.026;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showCe = s4;
/** A resistance given in kΩ, shown in Ω below 1 kΩ. */
export const showCeOhms = (k: number) => (k >= 1 ? `${s4(k)} kΩ` : `${s4(k * 1000)} Ω`);
const par = (a: number, b: number) => (a * b) / (a + b);

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

interface Dc {
  vb: number;
  ve: number;
  ie: number;
  ic: number;
  ib: number;
  vc: number;
  vce: number;
  rth: number;
  eth: number;
}

function dc(i: CeAmpInput): Dc {
  const rth = par(i.r1, i.r2);
  const eth = (i.vcc * i.r2) / (i.r1 + i.r2);
  if (i.method === 'approx') {
    const ve = eth - CE_VBE;
    const ie = ve / i.re;
    const ic = ie;
    const vc = i.vcc - ic * i.rc;
    return { vb: eth, ve, ie, ic, ib: ie / (i.beta + 1), vc, vce: vc - ve, rth, eth };
  }
  const ib = (eth - CE_VBE) / (rth + (i.beta + 1) * i.re);
  const ie = (i.beta + 1) * ib;
  const ic = i.beta * ib;
  const ve = ie * i.re;
  const vc = i.vcc - ic * i.rc;
  return { vb: ve + CE_VBE, ve, ie, ic, ib, vc, vce: vc - ve, rth, eth };
}

export function parseCeAmp(method: CeMethod, bypassed: boolean, vcc: string, r1: string, r2: string, rc: string, re: string, rl: string, rs: string, beta: string): { values?: CeAmpInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [vcc, 'the supply VCC (V)', 1, 60],
    [r1, 'R1 (kΩ)', 0.1, 10000],
    [r2, 'R2 (kΩ)', 0.1, 10000],
    [rc, 'RC (kΩ)', 0.01, 1000],
    [re, 'RE (kΩ)', 0.01, 1000],
    [rl, 'the load RL (kΩ), 0 = no load', 0, 10000],
    [rs, 'the source resistance Rs (kΩ)', 0, 10000],
    [beta, 'β', 10, 1000],
  ];
  const v: number[] = [];
  for (const [t, what, lo, hi] of fields) {
    const p = num(t, what, lo, hi);
    if (p.error) return { error: p.error };
    v.push(p.value!);
  }
  const input: CeAmpInput = { method, bypassed, vcc: v[0]!, r1: v[1]!, r2: v[2]!, rc: v[3]!, re: v[4]!, rl: v[5]!, rs: v[6]!, beta: v[7]! };
  const d = dc(input);
  if (d.eth <= CE_VBE || d.ie <= 0) return { error: `The base sits at only ${s4(d.eth)} V, too low to turn on the 0.7 V base–emitter junction: the transistor is cut off. Raise R2 or lower R1.` };
  if (d.vce < 0.3) return { error: `With these values VCE would be ${s4(d.vce)} V, so the transistor saturates and cannot amplify. Lower RC or RE, or lower the base voltage.` };
  return { values: input };
}

function gainOf(i: CeAmpInput, reOhm: number, bypassed: boolean): number {
  const load = i.rl > 0 ? par(i.rc, i.rl) : i.rc;
  return -load / (reOhm / 1000 + (bypassed ? 0 : i.re));
}

export function solveCeAmp(input: CeAmpInput): CeAmpResult {
  const { method, bypassed, vcc, r1, r2, rc, re, rl, rs, beta } = input;
  const d = dc(input);
  // re = VT/IE: with IE in mA, 26 mV / IE gives ohms.
  const reOhm = (CE_VT * 1000) / d.ie;
  const reK = reOhm / 1000;
  const zb = beta * (reK + (bypassed ? 0 : re));
  const zi = par(par(r1, r2), zb);
  const zo = rc;
  const av = gainOf(input, reOhm, bypassed);
  const avOther = gainOf(input, reOhm, !bypassed);
  const avs = (av * zi) / (zi + rs);
  const ai = rl > 0 ? (-av * zi) / rl : null;
  const lines: string[] = [];
  if (method === 'approx') {
    lines.push(`DC (approximate, βRE = ${showCeOhms(beta * re)} against 10 R2 = ${showCeOhms(10 * r2)}${beta * re >= 10 * r2 ? ', so it is fair' : ', so the exact method is safer here'}): VB = VCC R2/(R1 + R2) = ${s4(d.vb)} V, VE = VB − 0.7 = ${s4(d.ve)} V, IE = VE/RE = ${s4(d.ie)} mA`);
  } else {
    lines.push(`DC (exact): RTh = R1 ‖ R2 = ${showCeOhms(d.rth)}, ETh = ${s4(d.eth)} V, IB = (ETh − 0.7)/(RTh + (β + 1)RE) = ${s4(d.ib * 1000)} µA, IE = (β + 1)IB = ${s4(d.ie)} mA`);
  }
  lines.push(`VC = VCC − IC RC = ${s4(d.vc)} V, VCE = ${s4(d.vce)} V: the transistor is in the active region`);
  lines.push(`re = 26 mV / IE = 26 / ${s4(d.ie)} = ${s4(reOhm)} Ω, so βre = ${showCeOhms(beta * reK)}`);
  lines.push(
    bypassed
      ? `Zi = R1 ‖ R2 ‖ βre = ${showCeOhms(r1)} ‖ ${showCeOhms(r2)} ‖ ${showCeOhms(zb)} = ${showCeOhms(zi)}`
      : `Zi = R1 ‖ R2 ‖ β(re + RE) = ${showCeOhms(r1)} ‖ ${showCeOhms(r2)} ‖ ${showCeOhms(zb)} = ${showCeOhms(zi)}`,
  );
  lines.push(`Zo ≈ RC = ${showCeOhms(zo)} (the transistor's output resistance ro is ignored)`);
  const loadName = rl > 0 ? 'RC ‖ RL' : 'RC';
  const loadVal = showCeOhms(rl > 0 ? par(rc, rl) : rc);
  const denom = bypassed ? 're' : '(re + RE)';
  const denomVal = showCeOhms(reK + (bypassed ? 0 : re));
  lines.push(`Av = −${loadName} / ${denom} = −${loadVal} / ${denomVal} = ${s4(av)}${rl > 0 ? '' : ' (no load)'}${bypassed ? '' : `, close to −${loadName}/RE because RE swamps re`}`);
  if (rs > 0) lines.push(`From the source: Avs = Av × Zi/(Zi + Rs) = ${s4(av)} × ${s4(zi)}/${s4(zi + rs)} = ${s4(avs)}`);
  if (ai !== null) lines.push(`Current gain Ai = −Av Zi/RL = ${s4(ai)}`);
  lines.push(bypassed ? `Without the bypass capacitor the gain would drop to ${s4(avOther)}, but would no longer depend on re (and so on temperature)` : `With RE bypassed the gain would rise to ${s4(avOther)}, but would then depend on re and so on temperature`);
  const answer = `Av = ${s4(av)} with RE ${bypassed ? 'bypassed' : 'not bypassed'}: Zi = ${showCeOhms(zi)}, Zo = ${showCeOhms(zo)}, IE = ${s4(d.ie)} mA.`;
  return { input, vb: d.vb, ve: d.ve, vc: d.vc, ie: d.ie, ic: d.ic, vce: d.vce, re: reOhm, zi, zo, av, avs, ai, avOther, lines, answer };
}
