import { describe, expect, it } from 'vitest';
import { FFWAVE_EXAMPLES, parseFfWave, solveFfWave, type FfWaveKind, type FfWaveTrigger } from '../src/ffwave';

const run = (...a: Parameters<typeof parseFfWave>) => {
  const p = parseFfWave(...a);
  if (!p.values) throw new Error(p.error);
  return solveFfWave(p.values);
};
const ex = (i: number) => {
  const e = FFWAVE_EXAMPLES[i]!;
  return run(e.kind, e.trigger, e.clk, e.a, e.b, e.q0);
};
const wave = (r: ReturnType<typeof run>) => r.slots.map((s) => (s.q === null ? '?' : String(s.q))).join('');

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('Flip-flop and latch waveforms', () => {
  it('samples D at rising edges, while the latch is transparent', () => {
    const ff = ex(0);
    expect(ff.answer).toBe('Rising-edge D flip-flop: Q = 0011110000111100 over 16 slots, changing at t = 2, 6, 10, 14; 4 rising edges.');
    expect(ff.slots[2]!.note).toBe('t = 2: rising edge. Just before it D = 1, so Q = 1.');
    expect(ff.slots[3]!.note).toBe('t = 3: no rising edge, so Q holds 1.');
    const latch = ex(1);
    expect(latch.answer).toBe('D latch: Q = 0010000111111100 over 16 slots, changing at t = 2, 3, 7, 14; 8 slots with CLK = 1.');
    expect(latch.slots[3]!.note).toBe('t = 3: CLK = 1, the latch is transparent. D = 0, so Q = 0.');
    expect(latch.slots[4]!.note).toBe('t = 4: CLK = 0, the latch holds Q = 0.');
  });

  it('sets, resets, toggles and holds a falling-edge JK flip-flop', () => {
    const r = ex(2);
    expect(wave(r)).toBe('00001111000011111111');
    expect(r.slots.filter((s) => s.active).map((s) => s.note)).toEqual([
      't = 4: falling edge. Just before it J = 1, K = 0: set, Q = 1.',
      't = 8: falling edge. Just before it J = 0, K = 1: reset, Q = 0.',
      't = 12: falling edge. Just before it J = 1, K = 1: toggle, Q 0 → 1.',
      't = 16: falling edge. Just before it J = 0, K = 0: hold, Q stays 1.',
    ]);
  });

  it('shows race-around in a JK latch and the forbidden SR input', () => {
    const r = ex(3);
    expect(r.answer).toBe('JK latch: Q = 00???????00000 over 14 slots, changing at t = 2, 9; 6 slots with CLK = 1. Q is unknown (?) from t = 2: a toggle while the latch is enabled races around.');
    expect(r.slots[2]!.note).toBe('t = 2: CLK = 1, the latch is transparent. J = 1, K = 1 while the latch is enabled: Q keeps toggling (race-around), so it is unknown.');
    const sr = ex(5);
    expect(sr.answer).toBe('Rising-edge SR flip-flop: Q = 0011110000????00 over 16 slots, changing at t = 2, 6, 10, 14; 4 rising edges. Q is unknown (?) from t = 10: S = R = 1 is not allowed.');
    expect(sr.slots[10]!.note).toBe('t = 10: rising edge. Just before it S = 1, R = 1: not allowed, so Q is unknown.');
    expect(wave(run('T', 'level', '0110', '0100', '', '1'))).toBe('1???');
  });

  it('toggles a T flip-flop and warns when an input changes at the edge', () => {
    expect(wave(ex(4))).toBe('0011110000000011');
    const r = run('D', 'rise', '0101', '0110', '', '0');
    expect(r.setupWarnings).toEqual([1, 3]);
    expect(r.slots[1]!.note).toBe('t = 1: rising edge. Just before it D = 0, so Q = 0. An input changes at this edge too; the value held before the edge is used (a real circuit needs it steady for the setup time).');
    expect(run('D', 'rise', '0000', '0110', '', '1').answer).toBe('Rising-edge D flip-flop: Q = 1111 over 4 slots, never changing; 0 rising edges.');
  });

  it('agrees with the characteristic equations on random waveforms', () => {
    const r = rng(7);
    const kinds: FfWaveKind[] = ['D', 'T', 'JK', 'SR'];
    const triggers: FfWaveTrigger[] = ['rise', 'fall'];
    const bit = () => (r() < 0.5 ? 0 : 1);
    for (let n = 0; n < 400; n++) {
      const kind = kinds[n % 4]!;
      const trigger = triggers[Math.floor(n / 4) % 2]!;
      const len = 2 + Math.floor(r() * 20);
      const clk = Array.from({ length: len }, bit);
      const a = Array.from({ length: len }, bit);
      const b = kind === 'JK' || kind === 'SR' ? Array.from({ length: len }, bit) : [];
      const q0 = bit();
      const out = run(kind, trigger, clk.join(''), a.join(''), b.join(''), String(q0));
      let q: number | null = q0;
      const want: string[] = [];
      for (let t = 0; t < len; t++) {
        const edge = t > 0 && (trigger === 'rise' ? clk[t - 1] === 0 && clk[t] === 1 : clk[t - 1] === 1 && clk[t] === 0);
        if (edge) {
          const x = a[t - 1]!;
          const y = b[t - 1] ?? 0;
          if (kind === 'D') q = x;
          else if (kind === 'T') q = q === null ? null : x ^ q;
          else if (kind === 'JK') q = q === null ? (x !== y ? x : null) : (x & (1 - q)) | ((1 - y) & q);
          else q = x && y ? null : x ? 1 : y ? 0 : q;
        }
        want.push(q === null ? '?' : String(q));
      }
      expect(wave(out)).toBe(want.join(''));
    }
  });

  it('explains every mistake', () => {
    expect(parseFfWave('D', 'rise', ' ', '01', '', '0').error).toBe('Type the CLK waveform as 0s and 1s, one per time slot.');
    expect(parseFfWave('D', 'rise', '0120', '0110', '', '0').error).toBe('The CLK waveform may only hold 0s and 1s.');
    expect(parseFfWave('D', 'rise', '0', '0', '', '0').error).toBe('Use 2 to 32 time slots; CLK has 1.');
    expect(parseFfWave('D', 'rise', '0'.repeat(33), '0', '', '0').error).toBe('Use 2 to 32 time slots; CLK has 33.');
    expect(parseFfWave('T', 'rise', '0101', '', '', '0').error).toBe('Type the T waveform as 0s and 1s, one per time slot.');
    expect(parseFfWave('D', 'rise', '0101', '011', '', '0').error).toBe('D has 3 slots but CLK has 4. Give every waveform the same length.');
    expect(parseFfWave('JK', 'fall', '0101', '0110', '01x0', '0').error).toBe('The K waveform may only hold 0s and 1s.');
    expect(parseFfWave('SR', 'fall', '0101', '0110', '01', '0').error).toBe('R has 2 slots but CLK has 4. Give every waveform the same length.');
    expect(parseFfWave('D', 'rise', '0101', '0110', '', '2').error).toBe('The starting output Q₀ is 0 or 1.');
    expect(parseFfWave('D', 'rise', '01 01', '0,1,1,0', '', ' 1 ').values?.clk).toEqual([0, 1, 0, 1]);
  });
});
