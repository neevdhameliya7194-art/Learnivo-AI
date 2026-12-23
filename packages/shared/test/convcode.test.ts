import { describe, expect, it } from 'vitest';
import { convFreeDistance, convStep, parseConvCode, solveConvCode } from '../src/convcode';

const run = (m: string, g = '7 5', e = '') => {
  const p = parseConvCode(m, g, e);
  if (!p.values) throw new Error(p.error);
  return solveConvCode(p.values);
};
const error = (m: string, g = '7 5', e = '') => parseConvCode(m, g, e).error;

describe('Convolutional code', () => {
  it('textbook (7, 5) code: 1011 is sent as 11 10 00 01 01 11', () => {
    const r = run('1011');
    expect(r.sent.join(' ')).toBe('11 10 00 01 01 11');
    expect(r.answer).toBe('Decoded 1011, which is the message. Nothing was damaged on the way.');
    expect(r.metric).toBe(0);
    expect(r.path).toEqual([0, 2, 1, 2, 3, 1, 0]);
  });

  it('sent bits are the products of the message and generator polynomials', () => {
    for (const g of ['7 5', '3 2', '15 17', '7 7 5', '13 15 17'])
      for (const m of ['1', '10110', '11111111', '01000101']) {
        const r = run(m, g);
        r.input.gens.forEach((gen, k) => {
          for (let t = 0; t < r.bits.length; t++) {
            let x = 0;
            for (let d = 0; d < r.K; d++) if ((gen >> (r.K - 1 - d)) & 1) x ^= r.bits[t - d] ?? 0;
            expect(r.sent[t]![k]).toBe(String(x));
          }
        });
      }
  });

  it('known free distances', () => {
    expect(convFreeDistance([7, 5], 3)).toBe(5);
    expect(convFreeDistance([0o15, 0o17], 4)).toBe(6);
    expect(convFreeDistance([7, 7, 5], 3)).toBe(8);
    expect(convFreeDistance([0o13, 0o15, 0o17], 4)).toBe(10);
    expect(convFreeDistance([3, 1], 2)).toBe(3);
  });

  it('the decoder finds the closest of all messages, for random errors', () => {
    let seed = 11;
    const int = (lo: number, hi: number) => lo + Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * (hi - lo + 1));
    const encode = (m: number[], gens: number[], K: number) => {
      let s = 0;
      return [...m, ...Array<number>(K - 1).fill(0)].map((b) => { const x = convStep(s, b, gens, K); s = x.next; return x.out; }).join('');
    };
    const diff = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;
    let repaired = 0;
    let failed = 0;
    for (let k = 0; k < 300; k++) {
      const gens = [[7, 5], [3, 1], [0o15, 0o17], [7, 7, 5]][int(0, 3)]!;
      const K = 32 - Math.clz32(Math.max(...gens));
      const message = Array.from({ length: int(1, 6) }, () => int(0, 1));
      const total = (message.length + K - 1) * gens.length;
      const flips = [...new Set(Array.from({ length: int(0, 5) }, () => int(1, total)))];
      const r = solveConvCode({ message, gens, flips });
      const got = r.received.join('');
      let best = Infinity;
      for (let v = 0; v < 1 << message.length; v++) best = Math.min(best, diff(got, encode([...v.toString(2).padStart(message.length, '0')].map(Number), gens, K)));
      expect(r.metric).toBe(best);
      expect(diff(got, encode(r.decoded, gens, K))).toBe(best);
      expect(diff(got, r.sent.join(''))).toBe(flips.length);
      if (flips.length <= r.corrects) expect(r.wrong).toBe(0);
      if (r.wrong) failed++;
      else if (flips.length) repaired++;
    }
    expect(repaired).toBeGreaterThan(50);
    expect(failed).toBeGreaterThan(20);
  });

  it('answers and notes', () => {
    expect(run('1011', '7 5', '3 8').answer).toBe('Decoded 1011, which is the message. The decoder repaired 2 wrong bits.');
    expect(run('1011', '7 5', '3').lines[4]).toBe('Received 11 00 00 01 01 11, with 1 wrong bit.');
    const bad = run('1011', '7 5', '1 2 3');
    expect(bad.wrong).toBeGreaterThan(0);
    expect(bad.answer).toContain('3 wrong bits were too many here');
    expect(run('1').notes).toHaveLength(5);
    expect(run('1').notes[1]).toBe('Step 1: 11 arrives. Fewest wrong bits so far: 00 has 2, 10 has 0.');
  });

  it('mistakes', () => {
    expect(error('102')).toBe('The message must be 1 to 8 bits, each 0 or 1.');
    expect(error('101', '7')).toBe('Write two or three generators in octal, such as 7 5.');
    expect(error('101', '9 5')).toBe('Write two or three generators in octal, such as 7 5.');
    expect(error('101', '7 0')).toBe('A generator of 0 would always send 0.');
    expect(error('101', '27 5')).toBe('The largest generator must be between 2 and 17 in octal (2 to 4 bits).');
    expect(error('101', '1 1')).toBe('The largest generator must be between 2 and 17 in octal (2 to 4 bits).');
    expect(error('101', '6 5')).toContain('share a common factor'); // both are divisible by x + 1
    expect(error('101', '6 4')).toContain('share a common factor');
    expect(error('101', '7 5', '11')).toBe('The wrong positions must be whole numbers from 1 to 10, the number of bits sent.');
  });
});
