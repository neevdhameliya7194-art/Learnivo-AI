/**
 * Asynchronous (ripple) counters: n = ⌈log₂ N⌉ toggle flip-flops, each clocked by the one before.
 * A mod-N up counter that is not a power of two is cut short by a NAND gate on the Q outputs that
 * are 1 in N, driving the active-low clear. Worst-case settling is n flip-flop delays, so the
 * clock must be slower than 1/(n·tpd); the last flip-flop divides the clock by N.
 * Frequencies in kHz, delays in ns. Deterministic, no AI.
 */

export interface RippleInput {
  modulus: number;
  /** Clock frequency, kHz. */
  clock: number;
  /** Flip-flop propagation delay, ns. */
  tpd: number;
}

export interface RippleResult {
  input: RippleInput;
  flipflops: number;
  /** Q outputs (indices, most significant first) feeding the clear NAND; empty when N is a power of two. */
  clearInputs: number[];
  /** Count sequence 0 … N − 1. */
  states: number[];
  /** Longest settling time n·tpd (ns) and the largest clock frequency 1/(n·tpd) in MHz. */
  settle: number;
  fmaxMHz: number;
  /** Frequency of the last flip-flop's output (kHz) and its duty cycle (%). */
  msbFreq: number;
  msbDuty: number;
  /** Whether the chosen clock is fast enough to break the counter. */
  tooFast: boolean;
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export const showRipple = (x: number): string => {
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${String(-v)}` : String(v);
};

export const rippleBinary = (v: number, n: number): string => v.toString(2).padStart(n, '0');

export function parseRipple(t: { modulus: string; clock: string; tpd: string }): { values?: RippleInput; error?: string } {
  const m = t.modulus.trim();
  if (!/^\d+$/.test(m)) return { error: 'Type the modulus N as a whole number, like 10 for a decade counter.' };
  const modulus = Number(m);
  if (modulus < 2) return { error: 'A counter needs a modulus of at least 2.' };
  if (modulus > 256) return { error: 'Use a modulus of at most 256 (8 flip-flops).' };
  const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const clock = num(t.clock);
  if (Number.isNaN(clock) || clock <= 0) return { error: 'Type the clock frequency in kHz as a positive number, like 100.' };
  if (clock > 1e7) return { error: 'Use a clock of at most 10,000,000 kHz (10 GHz).' };
  const tpd = num(t.tpd);
  if (Number.isNaN(tpd) || tpd <= 0) return { error: 'Type the flip-flop delay in ns as a positive number, like 10.' };
  if (tpd > 1e6) return { error: 'Use a delay of at most 1,000,000 ns.' };
  return { values: { modulus, clock, tpd } };
}

export function solveRipple(input: RippleInput): RippleResult {
  const { modulus: N, clock, tpd } = input;
  const s = showRipple;
  const n = Math.max(1, Math.ceil(Math.log2(N) - 1e-12));
  const power = 2 ** n === N;
  const clearInputs = power ? [] : Array.from({ length: n }, (_, i) => n - 1 - i).filter((i) => (N >> i) & 1);
  const states = Array.from({ length: N }, (_, i) => i);
  const settle = n * tpd;
  const fmaxMHz = 1000 / settle;
  const msbFreq = clock / N;
  const msbDuty = ((N - 2 ** (n - 1)) / N) * 100;
  const tooFast = clock / 1000 > fmaxMHz;
  const qs = (xs: number[]) => xs.map((i) => `Q${i}`).join(', ');
  const steps = [
    `Flip-flops: n = ⌈log₂ ${N}⌉ = ${n}, since 2^${n - 1} = ${2 ** (n - 1)} < ${N} ≤ 2^${n} = ${2 ** n}.`,
    power
      ? `${N} is a power of two, so the ${n} flip-flops count 0 to ${N - 1} and wrap round on their own: no reset gate.`
      : `${N} in binary is ${rippleBinary(N, n)}. When the count first reaches ${N}, ${qs(clearInputs)} are all 1 for the first time, so a NAND of ${qs(clearInputs)} drives the active-low CLR of every flip-flop and the count drops to 0. State ${rippleBinary(N, n)} lasts only a few nanoseconds (a glitch).`,
    `Each flip-flop toggles on the falling edge of the one before, so the change from ${rippleBinary(2 ** (n - 1) - 1, n)} to ${rippleBinary(2 ** (n - 1), n)} ripples through ${n} flip-flops: settling time n·tpd = ${n} × ${s(tpd)} = ${s(settle)} ns.`,
    `Largest clock: fmax = 1/(n·tpd) = 1/${s(settle)} ns = ${s(fmaxMHz)} MHz.${tooFast ? ` The chosen ${s(clock / 1000)} MHz clock is faster than this, so the counter would show wrong states.` : ''}`,
    `The last flip-flop Q${n - 1} goes through one cycle per ${N} clock pulses: f = ${s(clock)}/${N} = ${s(msbFreq)} kHz, high for ${N - 2 ** (n - 1)} of ${N} counts (duty cycle ${s(msbDuty)}%).`,
  ];
  const answer = `Mod-${N}: ${n} flip-flops${power ? ', no reset gate' : `, clear when ${qs(clearInputs)} = 1`}; fmax ${s(fmaxMHz)} MHz; Q${n - 1} at ${s(msbFreq)} kHz`;
  return { input, flipflops: n, clearInputs, states, settle, fmaxMHz, msbFreq, msbDuty, tooFast, steps, answer };
}
