/**
 * Channel capacity and sampling: Shannon capacity of a noisy channel, Nyquist bit rate of a
 * noiseless channel, and PCM sampling and bit rate. Deterministic, no AI.
 */
import { fmtRate } from './netflow';

const UNIT: Record<string, number> = { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 };
const s4 = (v: number) => String(Number(v.toPrecision(4)));

/** "3000", "3 kHz", "4MHz". A bare number is in hertz. */
export function parseHz(text: string): { value?: number; error?: string } {
  const m = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(text.trim().replace(/,/g, ''));
  const bad = { error: 'Type a frequency such as 3000 Hz, 4 kHz or 1 MHz.' };
  if (!m) return bad;
  const unit = (m[2] || 'hz').toLowerCase();
  if (!(unit in UNIT)) return { error: `"${m[2]}" is not a frequency unit. ${bad.error}` };
  const value = Number(m[1]) * UNIT[unit]!;
  if (!(value > 0) || value > 1e12) return { error: 'The frequency must be more than 0 (and at most 1000 GHz).' };
  return { value };
}

export function fmtHz(hz: number): string {
  if (hz >= 1e9) return `${s4(hz / 1e9)} GHz`;
  if (hz >= 1e6) return `${s4(hz / 1e6)} MHz`;
  if (hz >= 1e3) return `${s4(hz / 1e3)} kHz`;
  return `${s4(hz)} Hz`;
}

export interface CommResult {
  /** The headline value: bits per second. */
  rate: number;
  steps: string[];
  notes: string[];
}

/** Shannon: C = B log₂(1 + S/N). The ratio is a power ratio, or in decibels. */
export function shannon(bandwidth: number, snr: number, inDb: boolean): CommResult | { error: string } {
  if (!Number.isFinite(snr)) return { error: 'Type the signal-to-noise ratio as a number.' };
  if (!inDb && snr < 0) return { error: 'A power ratio cannot be negative. If your value is in decibels, choose dB.' };
  if (inDb && Math.abs(snr) > 200) return { error: 'Keep the ratio between −200 and 200 dB.' };
  const ratio = inDb ? 10 ** (snr / 10) : snr;
  const rate = bandwidth * Math.log2(1 + ratio);
  const steps = [
    ...(inDb ? [`S/N as a ratio = 10^(dB ÷ 10) = 10^(${s4(snr).replace('-', '−')} ÷ 10) = ${s4(ratio)}.`] : []),
    `C = B × log₂(1 + S/N) = ${fmtHz(bandwidth)} × log₂(${s4(1 + ratio)}) = ${fmtHz(bandwidth)} × ${s4(Math.log2(1 + ratio))} = ${fmtRate(rate)}.`,
  ];
  // The number of levels that would reach this capacity on a noiseless channel of the same bandwidth.
  const levels = Math.sqrt(1 + ratio);
  return { rate, steps, notes: [`This is an upper limit that no coding scheme can beat. To approach it, a signal would need about √(1 + S/N) = ${s4(levels)} levels.`, ...(ratio === 0 ? ['With no signal power the capacity is 0.'] : [])] };
}

/** Nyquist: bit rate = 2 B log₂ L for a noiseless channel with L signal levels. */
export function nyquist(bandwidth: number, levels: number): CommResult | { error: string } {
  if (!Number.isInteger(levels) || levels < 2 || levels > 65536) return { error: 'The number of signal levels must be a whole number from 2 to 65536.' };
  const bits = Math.log2(levels);
  const rate = 2 * bandwidth * bits;
  return {
    rate,
    steps: [`Bit rate = 2 × B × log₂ L = 2 × ${fmtHz(bandwidth)} × log₂ ${levels} = 2 × ${fmtHz(bandwidth)} × ${s4(bits)} = ${fmtRate(rate)}.`, `The signal changes at most 2B = ${s4(2 * bandwidth)} times a second (the baud rate), and each change carries ${s4(bits)} bit${bits === 1 ? '' : 's'}.`],
    notes: Number.isInteger(bits) ? [] : [`${levels} is not a power of 2, so each level carries a fractional number of bits; real systems use 2, 4, 8, 16, … levels.`],
  };
}

export interface PcmResult extends CommResult {
  sampleRate: number;
  bits: number;
  sqnr: number;
}

/** PCM: sample at twice the highest frequency, with n bits (or L levels) per sample. */
export function pcm(fmax: number, levels: number): PcmResult | { error: string } {
  if (!Number.isInteger(levels) || levels < 2 || levels > 2 ** 24) return { error: 'The number of quantisation levels must be a whole number from 2 to 16 777 216.' };
  const bits = Math.ceil(Math.log2(levels) - 1e-9);
  const sampleRate = 2 * fmax;
  const rate = sampleRate * bits;
  const sqnr = 6.02 * bits + 1.76;
  return {
    rate,
    sampleRate,
    bits,
    sqnr,
    steps: [
      `Sampling rate f_s = 2 × f_max = 2 × ${fmtHz(fmax)} = ${fmtHz(sampleRate)} (the Nyquist rate: sampling any slower causes aliasing).`,
      `Bits per sample n = ⌈log₂ ${levels}⌉ = ${bits}.`,
      `Bit rate = f_s × n = ${s4(sampleRate)} × ${bits} = ${fmtRate(rate)}.`,
      `Signal-to-quantisation-noise ratio ≈ 6.02n + 1.76 = ${s4(sqnr)} dB, for a full-scale sine wave.`,
    ],
    notes: [`A PCM signal at this rate needs a transmission bandwidth of at least bit rate ÷ 2 = ${fmtHz(rate / 2)}.`],
  };
}
