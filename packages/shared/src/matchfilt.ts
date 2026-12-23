/**
 * Matched filter for a known pulse in white noise.
 *   pulse s[0..N−1], energy E = Σ s²,  filter h[n] = s[N−1−n] (the pulse turned round)
 *   output y[n] = Σ h[k] r[n−k];  it peaks N−1 samples after the pulse began
 *   SNR at the peak = (Σ h[k] s[N−1−k])² / (σ² Σ h²) ≤ E / σ², with equality for the matched filter
 * The pulse is looked for only where it lies completely inside the received samples.
 * Deterministic, no AI.
 */

export const MATCHFILT_LIMITS = { minPulse: 2, maxPulse: 13, maxReceived: 30, maxValue: 100 } as const;

export interface MatchFiltInput {
  pulse: number[];
  received: number[];
  sigma: number;
  /** Another filter of the same length to compare with, or null. */
  other: number[] | null;
}

export interface MatchFiltStep {
  n: number;
  y: number;
  note: string;
}

export interface MatchFiltResult {
  input: MatchFiltInput;
  h: number[];
  energy: number;
  steps: MatchFiltStep[];
  /** Output index of the largest value with the pulse completely inside. */
  peak: number;
  start: number;
  found: boolean;
  snr: number;
  snrDb: number;
  other: { gain: number; noise: number; snr: number; lossDb: number | null } | null;
  /** Largest output beside the peak when the pulse comes without noise, as a share of E. */
  sidelobe: number;
  lines: string[];
  answer: string;
}

export function showMatch(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

function numbers(text: string, name: string, lo: number, hi: number): { values?: number[]; error?: string } {
  const parts = text.replace(/−/g, '-').split(/[\s,;]+/).filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(p)) return { error: `${name}: "${p}" is not a number.` };
    const v = Number(p);
    if (Math.abs(v) > MATCHFILT_LIMITS.maxValue) return { error: `${name}: values can go from −${MATCHFILT_LIMITS.maxValue} to ${MATCHFILT_LIMITS.maxValue}.` };
    values.push(v);
  }
  if (values.length < lo || values.length > hi) return { error: lo === hi ? `${name}: give ${lo} values, as many as the pulse has.` : `${name}: give ${lo} to ${hi} values.` };
  return { values };
}

export function parseMatchFilt(pulseText: string, receivedText: string, sigmaText: string, otherText: string): { values?: MatchFiltInput; error?: string } {
  const L = MATCHFILT_LIMITS;
  const p = numbers(pulseText, 'Pulse', L.minPulse, L.maxPulse);
  if (!p.values) return { error: p.error };
  if (p.values.every((v) => v === 0)) return { error: 'Pulse: at least one value must differ from 0.' };
  const r = numbers(receivedText, 'Received', p.values.length, L.maxReceived);
  if (!r.values) return { error: r.error };
  const sigma = /^\d*\.?\d+$/.test(sigmaText.trim()) ? Number(sigmaText) : NaN;
  if (!(sigma >= 0.001 && sigma <= 1000)) return { error: 'The noise level σ must be 0.001 to 1000.' };
  if (!otherText.trim()) return { values: { pulse: p.values, received: r.values, sigma, other: null } };
  const o = numbers(otherText, 'Other filter', p.values.length, p.values.length);
  if (!o.values) return { error: o.error };
  if (o.values.every((v) => v === 0)) return { error: 'Other filter: at least one value must differ from 0.' };
  return { values: { pulse: p.values, received: r.values, sigma, other: o.values } };
}

export function solveMatchFilt(input: MatchFiltInput): MatchFiltResult {
  const { pulse, received: r, sigma, other } = input;
  const s = showMatch;
  const N = pulse.length;
  const h = pulse.slice().reverse();
  const energy = pulse.reduce((x, v) => x + v * v, 0);
  const br = (v: number) => (v < 0 ? `(${s(v)})` : s(v));
  const steps = r.map((_, n): MatchFiltStep => {
    // Written with the pulse laid under the received samples, which is the same sum.
    const from = n - N + 1;
    const used = pulse.flatMap((v, k) => (from + k >= 0 && v !== 0 ? [[r[from + k]!, v] as const] : []));
    const y = used.reduce((x, [a, b]) => x + a * b, 0);
    const sum = used.length ? used.map(([a, b]) => `${br(a)}·${br(b)}`).join(' + ') : '0';
    return { n, y, note: `${from < 0 ? 'The pulse is not completely inside yet. ' : `Pulse laid at samples ${from} to ${n}. `}y[${n}] = ${sum} = ${s(y)}.` };
  });
  let peak = N - 1;
  for (let n = N; n < r.length; n++) if (steps[n]!.y > steps[peak]!.y + 1e-12) peak = n;
  const top = steps[peak]!.y;
  const found = top > energy / 2;
  const snr = energy / sigma ** 2;
  const snrDb = 10 * Math.log10(snr);
  let sidelobe = 0;
  for (let d = 1; d < N; d++) sidelobe = Math.max(sidelobe, Math.abs(pulse.slice(d).reduce((x, v, k) => x + v * pulse[k]!, 0)) / energy);
  let cmp: MatchFiltResult['other'] = null;
  const lines = [
    `Pulse energy E = ${pulse.map((v) => `${br(v)}²`).join(' + ')} = ${s(energy)}.`,
    `Matched filter h = ${h.map(s).join(', ')}: the pulse turned round.`,
    `Without noise the peak would be E = ${s(energy)}. The noise at the output has the variance σ²·E = ${s(sigma ** 2 * energy)}.`,
    `SNR at the peak = E² ÷ (σ²·E) = E/σ² = ${s(energy)} ÷ ${s(sigma ** 2)} = ${s(snr)}, which is ${s(snrDb)} dB.`,
  ];
  if (other) {
    const gain = other.reduce((x, v, k) => x + v * pulse[N - 1 - k]!, 0);
    const noise = sigma ** 2 * other.reduce((x, v) => x + v * v, 0);
    const q = Math.abs(gain) < 1e-9 ? 0 : gain ** 2 / noise;
    const loss = q > 0 ? 10 * Math.log10(snr / q) : null;
    cmp = { gain, noise, snr: q, lossDb: loss === null ? null : Math.max(0, loss) };
    lines.push(loss === null ? 'The other filter gives 0 at that moment, so it does not see the pulse at all.' : `The other filter: ${br(gain)}² ÷ ${s(noise)} = ${s(q)}. ${loss < 1e-6 ? 'It is the same filter up to a factor, so nothing is lost.' : `That is ${s(loss)} dB worse.`}`);
  }
  const start = peak - N + 1;
  const place = found ? `The pulse starts at sample ${start}: the output peaks at n = ${peak} with ${s(top)}.` : `No pulse found: the largest output is ${s(top)}, not above half of E = ${s(energy)}.`;
  return { input, h, energy, steps, peak, start, found, snr, snrDb, other: cmp, sidelobe, lines, answer: `${place} The best possible SNR is ${s(snr)} (${s(snrDb)} dB).` };
}
