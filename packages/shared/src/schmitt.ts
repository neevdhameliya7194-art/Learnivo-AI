/**
 * Op-amp Schmitt trigger (a comparator with positive feedback, so it has hysteresis). The output
 * sits at +Vsat or −Vsat. A divider of Rf (output to the + input) and R1 (+ input to the reference
 * or the signal) sets two switching thresholds:
 * - inverting: signal on the − input; V+ = (R1·Vout + Rf·Vref)/(R1 + Rf), so
 *   UTP = (R1·Vsat + Rf·Vref)/(R1 + Rf) and LTP = (−R1·Vsat + Rf·Vref)/(R1 + Rf);
 * - non-inverting: signal through R1 to the + input, − input at Vref; it switches when V+ = Vref,
 *   so UTP = (Vref(R1 + Rf) + R1·Vsat)/Rf and LTP = (Vref(R1 + Rf) − R1·Vsat)/Rf.
 * For a sine input A·sin θ it finds the switching angles and the output's duty cycle in steady
 * state. Ideal op-amp (instant switching, exact ±Vsat). Deterministic, no AI.
 */

export const SCHMITT_LIMITS = { maxVsat: 50, maxR: 10_000, maxA: 100 } as const;

export type SchmittKind = 'inverting' | 'noninverting';

export interface SchmittInput {
  kind: SchmittKind;
  /** Output swings between +vsat and −vsat (volts). */
  vsat: number;
  /** kΩ: + input to the reference (inverting) or to the signal (non-inverting). */
  r1: number;
  /** kΩ: feedback, output to the + input. */
  rf: number;
  /** Reference voltage (volts). */
  vref: number;
  /** Peak of the sine input (volts). */
  amp: number;
}

export interface SchmittResult {
  input: SchmittInput;
  utp: number;
  ltp: number;
  width: number;
  /** Centre of the loop, (UTP + LTP)/2. */
  centre: number;
  /** Feedback fraction R1/(R1 + Rf) (inverting) or R1/Rf (non-inverting). */
  beta: number;
  /** True when the sine crosses both thresholds, so the output is a square wave. */
  switches: boolean;
  /** Angles (degrees, 0…360) where the input rises past UTP and falls past LTP. */
  riseDeg: number | null;
  fallDeg: number | null;
  /** Fraction of each cycle with the output at +Vsat (steady state), or null if it never switches. */
  dutyHigh: number | null;
  answer: string;
  /** Why it does not switch, when it does not. */
  note: string;
}

/** 4 significant figures, "−" for negatives. */
export const schSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseSchmitt(kind: SchmittKind, vsatText: string, r1Text: string, rfText: string, vrefText: string, ampText: string): { values?: SchmittInput; error?: string } {
  const vsat = num(vsatText);
  if (!vsatText.trim() || !Number.isFinite(vsat) || vsat <= 0 || vsat > SCHMITT_LIMITS.maxVsat) return { error: `The saturation voltage Vsat is a number of volts above 0 and up to ${SCHMITT_LIMITS.maxVsat}.` };
  const r1 = num(r1Text);
  if (!r1Text.trim() || !Number.isFinite(r1) || r1 <= 0 || r1 > SCHMITT_LIMITS.maxR) return { error: `R1 is a resistance in kΩ above 0 and up to ${SCHMITT_LIMITS.maxR.toLocaleString('en-US')}.` };
  const rf = num(rfText);
  if (!rfText.trim() || !Number.isFinite(rf) || rf <= 0 || rf > SCHMITT_LIMITS.maxR) return { error: `Rf is a resistance in kΩ above 0 and up to ${SCHMITT_LIMITS.maxR.toLocaleString('en-US')}.` };
  const vref = num(vrefText);
  if (!vrefText.trim() || !Number.isFinite(vref) || Math.abs(vref) >= vsat) return { error: 'The reference voltage must lie strictly between −Vsat and +Vsat (use 0 for none).' };
  const amp = num(ampText);
  if (!ampText.trim() || !Number.isFinite(amp) || amp <= 0 || amp > SCHMITT_LIMITS.maxA) return { error: `The sine peak A is a number of volts above 0 and up to ${SCHMITT_LIMITS.maxA}.` };
  return { values: { kind, vsat, r1, rf, vref, amp } };
}

/** Degrees in [0, 360). */
const wrap = (d: number) => ((d % 360) + 360) % 360;

export function solveSchmitt(input: SchmittInput): SchmittResult {
  const { kind, vsat, r1, rf, vref, amp } = input;
  let utp: number;
  let ltp: number;
  let beta: number;
  if (kind === 'inverting') {
    beta = r1 / (r1 + rf);
    utp = (r1 * vsat + rf * vref) / (r1 + rf);
    ltp = (-r1 * vsat + rf * vref) / (r1 + rf);
  } else {
    beta = r1 / rf;
    utp = (vref * (r1 + rf) + r1 * vsat) / rf;
    ltp = (vref * (r1 + rf) - r1 * vsat) / rf;
  }
  const width = utp - ltp;
  const centre = (utp + ltp) / 2;
  const switches = amp > utp && -amp < ltp;
  let riseDeg: number | null = null;
  let fallDeg: number | null = null;
  let dutyHigh: number | null = null;
  let note = '';
  if (switches) {
    // Rising through UTP on the way up (first quarter-ish), falling through LTP on the way down.
    riseDeg = wrap((Math.asin(utp / amp) * 180) / Math.PI);
    fallDeg = wrap(180 - (Math.asin(ltp / amp) * 180) / Math.PI);
    const span = wrap(fallDeg - riseDeg) / 360;
    // Between the rise past UTP and the fall past LTP the output is high (non-inverting) or low (inverting).
    dutyHigh = kind === 'noninverting' ? span : 1 - span;
  } else {
    note =
      amp <= utp && -amp >= ltp
        ? `The input never reaches UTP (${schSig(utp)} V) or LTP (${schSig(ltp)} V), so the output stays at whichever level it started at.`
        : amp <= utp
          ? `The input never rises past UTP (${schSig(utp)} V), so after the first fall below LTP the output stays at ${kind === 'inverting' ? '+' : '−'}Vsat.`
          : `The input never falls below LTP (${schSig(ltp)} V), so after the first rise past UTP the output stays at ${kind === 'inverting' ? '−' : '+'}Vsat.`;
  }
  const name = kind === 'inverting' ? 'Inverting' : 'Non-inverting';
  const upTo = kind === 'inverting' ? '−' : '+';
  const downTo = kind === 'inverting' ? '+' : '−';
  const answer = `${name} Schmitt trigger: the output goes to ${upTo}${schSig(vsat)} V when the input rises past UTP = ${schSig(utp)} V and back to ${downTo}${schSig(vsat)} V when it falls below LTP = ${schSig(ltp)} V. Hysteresis ${schSig(width)} V.`;
  return { input, utp, ltp, width, centre, beta, switches, riseDeg, fallDeg, dutyHigh, answer, note };
}
