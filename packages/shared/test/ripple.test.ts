import { describe, expect, it } from 'vitest';
import { parseRipple, rippleBinary, showRipple, solveRipple } from '../src/ripple';

const base = { modulus: '10', clock: '100', tpd: '10' };
const run = (over: Partial<typeof base> = {}) => solveRipple(parseRipple({ ...base, ...over }).values!);

/** Simulate a ripple up counter bit by bit: toggle Q0 each clock, and Qi when Qi−1 falls; clear on reaching N. */
function simulate(N: number, n: number, pulses: number): number[] {
  const q = Array.from({ length: n }, () => 0);
  const seen: number[] = [];
  for (let p = 0; p < pulses; p++) {
    let i = 0;
    for (;;) {
      const was = q[i]!;
      q[i] = 1 - was;
      if (!(was === 1 && i + 1 < n)) break; // only a falling edge clocks the next stage
      i++;
    }
    let v = q.reduce((sum, b, k) => sum + b * 2 ** k, 0);
    if (v === N) {
      q.fill(0);
      v = 0;
    }
    seen.push(v);
  }
  return seen;
}

describe('ripple counters', () => {
  it('a decade (mod-10) counter (textbook)', () => {
    const r = run();
    expect(r.flipflops).toBe(4);
    expect(r.clearInputs).toEqual([3, 1]);
    expect(r.fmaxMHz).toBeCloseTo(25, 12);
    expect(r.msbFreq).toBeCloseTo(10, 12);
    expect(r.msbDuty).toBeCloseTo(20, 12);
    expect(r.answer).toBe('Mod-10: 4 flip-flops, clear when Q3, Q1 = 1; fmax 25 MHz; Q3 at 10 kHz');
    expect(r.steps[1]).toBe('10 in binary is 1010. When the count first reaches 10, Q3, Q1 are all 1 for the first time, so a NAND of Q3, Q1 drives the active-low CLR of every flip-flop and the count drops to 0. State 1010 lasts only a few nanoseconds (a glitch).');
    expect(r.steps[2]).toBe('Each flip-flop toggles on the falling edge of the one before, so the change from 0111 to 1000 ripples through 4 flip-flops: settling time n·tpd = 4 × 10 = 40 ns.');
  });
  it('powers of two need no reset; mod-6 and mod-2', () => {
    const r = run({ modulus: '16' });
    expect(r.clearInputs).toEqual([]);
    expect(r.answer).toBe('Mod-16: 4 flip-flops, no reset gate; fmax 25 MHz; Q3 at 6.25 kHz');
    expect(r.msbDuty).toBe(50);
    expect(run({ modulus: '6' }).clearInputs).toEqual([2, 1]);
    const two = run({ modulus: '2' });
    expect(two.flipflops).toBe(1);
    expect(two.steps[0]).toBe('Flip-flops: n = ⌈log₂ 2⌉ = 1, since 2^0 = 1 < 2 ≤ 2^1 = 2.');
    expect(run({ modulus: '256' }).flipflops).toBe(8);
    expect(run({ modulus: '129' }).clearInputs).toEqual([7, 0]);
  });
  it('the clear gate gives exactly the count 0 … N − 1 (independent simulation)', () => {
    for (let N = 2; N <= 64; N++) {
      const r = run({ modulus: String(N) });
      const seq = simulate(N, r.flipflops, 3 * N);
      expect(seq.slice(0, N)).toEqual([...r.states.slice(1), 0]);
      // The NAND inputs are the only 1-bits needed: no earlier state has all of them set.
      for (let v = 0; v < N; v++) expect(r.clearInputs.length === 0 || !r.clearInputs.every((i) => (v >> i) & 1)).toBe(true);
      // Frequency of the last stage: one high pulse per N clocks.
      const msb = seq.map((v) => (v >> (r.flipflops - 1)) & 1);
      const rises = msb.filter((b, i) => b === 1 && (i === 0 ? 0 : msb[i - 1]) === 0).length;
      expect(rises).toBe(3);
      expect(msb.slice(0, N).filter((b) => b === 1).length / N).toBeCloseTo(r.msbDuty / 100, 12);
    }
  });
  it('flags a clock that is too fast', () => {
    const r = run({ clock: '30000' });
    expect(r.tooFast).toBe(true);
    expect(r.steps[3]).toBe('Largest clock: fmax = 1/(n·tpd) = 1/40 ns = 25 MHz. The chosen 30 MHz clock is faster than this, so the counter would show wrong states.');
    expect(run({ clock: '25000' }).tooFast).toBe(false);
  });
  it('formatting', () => {
    expect(rippleBinary(5, 4)).toBe('0101');
    expect(showRipple(-3.14159)).toBe('−3.142');
  });
  it('every error message', () => {
    const err = (over: Partial<typeof base>) => parseRipple({ ...base, ...over }).error;
    expect(err({ modulus: '7.5' })).toBe('Type the modulus N as a whole number, like 10 for a decade counter.');
    expect(err({ modulus: '1' })).toBe('A counter needs a modulus of at least 2.');
    expect(err({ modulus: '300' })).toBe('Use a modulus of at most 256 (8 flip-flops).');
    expect(err({ clock: '0' })).toBe('Type the clock frequency in kHz as a positive number, like 100.');
    expect(err({ clock: '20000000' })).toBe('Use a clock of at most 10,000,000 kHz (10 GHz).');
    expect(err({ tpd: 'x' })).toBe('Type the flip-flop delay in ns as a positive number, like 10.');
    expect(err({ tpd: '2000000' })).toBe('Use a delay of at most 1,000,000 ns.');
    expect(err({})).toBeUndefined();
  });
});
