/**
 * Intersymbol interference: a channel smears each ±1 symbol over its neighbours. Peak distortion,
 * the opening of the eye, the worst pattern of neighbours, and a zero-forcing equaliser that
 * undoes the smearing. One sample for each symbol. Deterministic, no AI.
 */
import { f4 } from './fluid';

export const EYE_LIMITS = { maxTaps: 6, maxBits: 16 } as const;

export interface EyeInput {
  /** The answer of the channel to one single +1, one value for each symbol time. */
  h: number[];
  bits: number[];
  /** Number of equaliser taps; 0 means no equaliser. */
  taps: 0 | 3 | 5 | 7;
}

export interface EyeStage {
  /** Answer of the whole path to one single +1. */
  h: number[];
  /** Index of the largest value: the symbol that is being decided. */
  main: number;
  /** Sum of the sizes of all other values. */
  isi: number;
  /** isi ÷ |main|. */
  distortion: number;
  /** What is left of the main value in the worst case; not positive means that the eye is shut. */
  margin: number;
  open: boolean;
  /** Received samples, one for each bit. Silence before the first and after the last bit. */
  samples: number[];
  decided: number[];
  errors: number;
  /** Three samples in a row (before, at and after the decision) for many patterns, drawn as the eye. */
  traces: { y: [number, number, number]; plus: boolean }[];
}

export interface EyeResult {
  input: EyeInput;
  before: EyeStage;
  /** The equaliser taps, or null without an equaliser. */
  c: number[] | null;
  after: EyeStage | null;
  /** Noise power is multiplied by this: the sum of the squared taps. */
  noise: number;
  /** For a main symbol of +1: the neighbours that hurt most, in the order of h (0 at the main one). */
  worst: number[];
  lines: string[];
  answer: string;
}

const LIST = /[\s,;]+/;

export function parseEye(f: { h: string; bits: string; taps: EyeInput['taps'] }): { values?: EyeInput; error?: string } {
  const h = f.h.trim().split(LIST).filter(Boolean).map((x) => Number(x.replace(/[−–]/g, '-')));
  if (h.length < 1) return { error: 'Type the channel values, such as 0.2 1 −0.3.' };
  if (h.some((v) => !Number.isFinite(v))) return { error: 'The channel must be numbers with spaces between them, such as 0.2 1 −0.3.' };
  if (h.length > EYE_LIMITS.maxTaps) return { error: `Use at most ${EYE_LIMITS.maxTaps} channel values.` };
  if (h.some((v) => Math.abs(v) > 10)) return { error: 'Keep every channel value between −10 and 10.' };
  const top = Math.max(...h.map(Math.abs));
  if (top < 0.01) return { error: 'At least one channel value must be 0.01 or larger, or nothing arrives.' };
  if (h.filter((v) => Math.abs(Math.abs(v) - top) < 1e-12).length > 1) return { error: 'Two channel values are equally large, so it is not clear which symbol to decide. Make one of them the largest.' };
  const bits = f.bits.replace(/[\s,;]+/g, '');
  if (!/^[01]+$/.test(bits)) return { error: 'The bits must be 0 and 1 only, such as 1011001.' };
  if (bits.length < 2 || bits.length > EYE_LIMITS.maxBits) return { error: `Type from 2 to ${EYE_LIMITS.maxBits} bits.` };
  const values: EyeInput = { h, bits: bits.split('').map(Number), taps: f.taps };
  if (f.taps && !zeroForcing(h, f.taps)) return { error: `A ${f.taps}-tap equaliser cannot be found for this channel. Try another number of taps.` };
  return { values };
}

const mainOf = (h: number[]) => h.reduce((best, v, i) => (Math.abs(v) > Math.abs(h[best]!) ? i : best), 0);

/** Taps c so that c * h is 1 at the middle and 0 at the nearest (taps − 1)/2 places on each side. */
export function zeroForcing(h: number[], taps: number): number[] | null {
  const m = mainOf(h);
  const k = (taps - 1) / 2;
  // Row i asks for the output i − k symbols after the main one; tap j delays by j − k symbols.
  const a = Array.from({ length: taps }, (_, i) => [...Array.from({ length: taps }, (_x, j) => h[m + i - j] ?? 0), i === k ? 1 : 0]);
  for (let p = 0; p < taps; p++) {
    let best = p;
    for (let i = p + 1; i < taps; i++) if (Math.abs(a[i]![p]!) > Math.abs(a[best]![p]!)) best = i;
    if (Math.abs(a[best]![p]!) < 1e-9) return null;
    [a[p], a[best]] = [a[best]!, a[p]!];
    for (let i = 0; i < taps; i++) {
      if (i === p) continue;
      const q = a[i]![p]! / a[p]![p]!;
      for (let j = p; j <= taps; j++) a[i]![j]! -= q * a[p]![j]!;
    }
  }
  return a.map((row, i) => row[taps]! / row[i]!);
}

/** 63 symbols in which every pattern of six occurs once, apart from six equal ones of one kind. */
function longSequence(): number[] {
  const s = [1, 0, 0, 0, 0, 0];
  while (s.length < 63) s.push(s[s.length - 6]! ^ s[s.length - 5]!);
  return s.map((b) => (b ? 1 : -1));
}

function stage(h: number[], main: number, bits: number[]): EyeStage {
  const isi = h.reduce((a, v, i) => (i === main ? a : a + Math.abs(v)), 0);
  const size = Math.abs(h[main]!);
  const at = (a: number[], n: number) => h.reduce((sum, v, i) => sum + v * (a[n + main - i] ?? 0), 0);
  const sent = bits.map((b) => (b ? 1 : -1));
  const samples = sent.map((_, n) => at(sent, n));
  const sign = Math.sign(h[main]!);
  const decided = samples.map((y) => (y * sign > 0 ? 1 : 0));
  const long = longSequence();
  const ring = [...long, ...long, ...long];
  const traces: EyeStage['traces'] = long.map((_, n) => ({ y: [at(ring, 62 + n), at(ring, 63 + n), at(ring, 64 + n)], plus: ring[63 + n]! > 0 }));
  // The worst neighbours for +1 and for −1, so that the drawing always shows the true opening.
  for (const s of [1, -1]) {
    const a = Array.from({ length: h.length + 2 }, (_, j) => {
      const i = h.length - j; // the symbol that h[i] multiplies at the decision
      if (i === main) return s;
      return -s * sign * (Math.sign(h[i] ?? 0) || 1);
    });
    const n = h.length - main;
    traces.push({ y: [at(a, n - 1), at(a, n), at(a, n + 1)], plus: s > 0 });
  }
  const margin = size - isi;
  return { h, main, isi, distortion: isi / size, margin, open: margin > 1e-9, samples, decided, errors: decided.filter((b, i) => b !== bits[i]).length, traces };
}

const list = (v: number[]) => v.map(f4).join(', ');

export function solveEye(input: EyeInput): EyeResult {
  const { h, bits, taps } = input;
  const m = mainOf(h);
  const before = stage(h, m, bits);
  const c = taps ? zeroForcing(h, taps)! : null;
  let after: EyeStage | null = null;
  if (c) {
    const out = Array.from({ length: h.length + c.length - 1 }, (_, n) => c.reduce((a, v, j) => a + v * (h[n - j] ?? 0), 0)).map((v) => (Math.abs(v) < 1e-12 ? 0 : v));
    after = stage(out, m + (taps - 1) / 2, bits);
  }
  const worst = h.map((v, i) => (i === m || v === 0 ? 0 : -Math.sign(v) * Math.sign(h[m]!)));
  const noise = c ? c.reduce((a, v) => a + v * v, 0) : 1;
  const others = h.filter((_, i) => i !== m);
  const lines = [
    `The largest channel value is ${f4(h[m]!)}. It carries the symbol that is being decided.`,
    others.length ? `The others add up to ${others.map((v) => f4(Math.abs(v))).join(' + ')} = ${f4(before.isi)}, whatever their signs.` : 'There are no other values, so no symbol disturbs another.',
    `Peak distortion = ${f4(before.isi)} ÷ ${f4(Math.abs(h[m]!))} = ${f4(before.distortion)}. ${before.open ? 'It is below 1, so the eye is open.' : 'It is 1 or more, so the eye is shut.'}`,
    `Worst case for a 1: ${f4(Math.abs(h[m]!))} − ${f4(before.isi)} = ${f4(before.margin)}.`,
  ];
  if (c && after)
    lines.push(
      `Equaliser taps: ${list(c)}.`,
      `Channel and equaliser together: ${list(after.h)}.`,
      `Peak distortion after it = ${f4(after.distortion)}, so the worst case for a 1 is ${f4(after.margin)}.`,
      `Noise power is multiplied by the sum of the squared taps: ${f4(noise)}.`,
    );
  const say = (s: EyeStage) => (s.open ? `open (peak distortion ${f4(s.distortion)})` : `shut (peak distortion ${f4(s.distortion)})`);
  const answer = after ? `Before the equaliser the eye is ${say(before)}. After ${taps} taps it is ${say(after)}.` : `The eye is ${say(before)}. ${before.open ? 'Without noise, every bit is read correctly.' : 'Some patterns of bits are read wrongly, even without noise.'}`;
  return { input, before, c, after, noise, worst, lines, answer };
}
