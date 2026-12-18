/**
 * Amplitude modulation (DSB-FC, "standard AM") with a single-tone message:
 *   s(t) = Ac[1 + μ cos(2π fm t)] cos(2π fc t),  μ = Am/Ac.
 * The spectrum has the carrier at fc and two side frequencies fc ± fm, each of amplitude μAc/2,
 * so the bandwidth is 2fm. Into a resistor R: Pc = Ac²/(2R), each sideband μ²Pc/4, total
 * Pt = Pc(1 + μ²/2), and the efficiency (power in the sidebands) is μ²/(2 + μ²).
 * From a scope trace, μ = (Vmax − Vmin)/(Vmax + Vmin). Deterministic, no AI.
 */

export const AMMOD_LIMITS = { maxV: 100_000, maxF: 1e12, maxR: 1e6 } as const;

export type AmModMode = 'amps' | 'envelope';

export interface AmModInput {
  mode: AmModMode;
  /** Carrier amplitude Ac (V). */
  ac: number;
  /** Message amplitude Am (V). */
  am: number;
  /** Carrier and message frequencies (Hz). */
  fc: number;
  fm: number;
  /** Load resistance (Ω). */
  r: number;
}

export interface AmModResult {
  input: AmModInput;
  mu: number;
  vmax: number;
  vmin: number;
  lsb: number;
  usb: number;
  /** Amplitude of each side frequency, μAc/2. */
  sideAmp: number;
  bandwidth: number;
  pc: number;
  /** Power in each sideband. */
  pSide: number;
  pt: number;
  /** Fraction of the total power in the sidebands, μ²/(2 + μ²). */
  efficiency: number;
  /** Total current over the unmodulated carrier current, √(1 + μ²/2). */
  currentRatio: number;
  over: boolean;
  answer: string;
}

export const amSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

/** A frequency in Hz, kHz, MHz or GHz with 4 significant figures. */
export function amHz(hz: number): string {
  const units: [number, string][] = [
    [1e9, 'GHz'],
    [1e6, 'MHz'],
    [1e3, 'kHz'],
  ];
  for (const [f, u] of units) if (Math.abs(hz) >= f) return `${amSig(hz / f)} ${u}`;
  return `${amSig(hz)} Hz`;
}

/** A power in W, kW or mW with 4 significant figures. */
export function amWatts(w: number): string {
  if (Math.abs(w) >= 1e3) return `${amSig(w / 1e3)} kW`;
  if (Math.abs(w) < 1 && w !== 0) return `${amSig(w * 1e3)} mW`;
  return `${amSig(w)} W`;
}

const num = (t: string) => Number(t.trim().replace(/[−–]/g, '-'));

export function parseAmMod(mode: AmModMode, aText: string, bText: string, fcText: string, fmText: string, rText: string): { values?: AmModInput; error?: string } {
  const a = num(aText);
  const b = num(bText);
  const fcK = num(fcText);
  const fmK = num(fmText);
  const r = num(rText);
  if (mode === 'amps') {
    if (!aText.trim() || !Number.isFinite(a) || a <= 0 || a > AMMOD_LIMITS.maxV) return { error: `The carrier amplitude Ac is a number of volts above 0 and up to ${AMMOD_LIMITS.maxV}.` };
    if (!bText.trim() || !Number.isFinite(b) || b < 0 || b > AMMOD_LIMITS.maxV) return { error: `The message amplitude Am is a number of volts from 0 to ${AMMOD_LIMITS.maxV}.` };
  } else {
    if (!aText.trim() || !Number.isFinite(a) || a <= 0 || a > AMMOD_LIMITS.maxV) return { error: `Vmax, the peak of the envelope, is a number of volts above 0 and up to ${AMMOD_LIMITS.maxV}.` };
    if (!bText.trim() || !Number.isFinite(b) || b < 0) return { error: 'Vmin, the trough of the envelope, is a number of volts, 0 or more.' };
    if (b > a) return { error: 'Vmin cannot be larger than Vmax.' };
  }
  if (!fcText.trim() || !Number.isFinite(fcK) || fcK <= 0 || fcK * 1e3 > AMMOD_LIMITS.maxF) return { error: 'The carrier frequency fc is a number of kHz above 0.' };
  if (!fmText.trim() || !Number.isFinite(fmK) || fmK <= 0) return { error: 'The message frequency fm is a number of kHz above 0.' };
  if (fmK >= fcK) return { error: 'The carrier frequency must be higher than the message frequency (usually far higher).' };
  if (!rText.trim() || !Number.isFinite(r) || r <= 0 || r > AMMOD_LIMITS.maxR) return { error: `The load resistance R is a number of ohms above 0 and up to ${AMMOD_LIMITS.maxR}.` };
  const ac = mode === 'amps' ? a : (a + b) / 2;
  const am = mode === 'amps' ? b : (a - b) / 2;
  return { values: { mode, ac, am, fc: fcK * 1e3, fm: fmK * 1e3, r } };
}

export function solveAmMod(input: AmModInput): AmModResult {
  const { ac, am, fc, fm, r } = input;
  const mu = am / ac;
  const vmax = ac * (1 + mu);
  const vmin = ac * (1 - mu);
  const sideAmp = (mu * ac) / 2;
  const pc = (ac * ac) / (2 * r);
  const pSide = (mu * mu * pc) / 4;
  const pt = pc * (1 + (mu * mu) / 2);
  const efficiency = (mu * mu) / (2 + mu * mu);
  const currentRatio = Math.sqrt(1 + (mu * mu) / 2);
  const over = mu > 1 + 1e-12;
  const pct = amSig(mu * 100);
  const answer = `μ = ${amSig(mu)} (${pct}% modulation${over ? ', overmodulated' : ''}): side frequencies at ${amHz(fc - fm)} and ${amHz(fc + fm)} of ${amSig(sideAmp)} V each, bandwidth ${amHz(2 * fm)}; total power ${amWatts(pt)}, of which ${amWatts(2 * pSide)} (${amSig(efficiency * 100)}%) is in the sidebands.`;
  return { input, mu, vmax, vmin, lsb: fc - fm, usb: fc + fm, sideAmp, bandwidth: 2 * fm, pc, pSide, pt, efficiency, currentRatio, over, answer };
}
