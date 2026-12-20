import { describe, expect, it } from 'vitest';
import { parseFastAdd, rippleTimes, selectTimes, skipTimes, solveFastAdd } from '../src/fastadder';

const run = (...a: Parameters<typeof parseFastAdd>) => {
  const p = parseFastAdd(...a);
  if (!p.values) throw new Error(p.error);
  return solveFastAdd(p.values);
};

/** Arrival times from an explicit gate netlist (AND, OR, XOR 1Δ; 2-to-1 mux 2Δ). */
function netlistSelect(n: number, k: number) {
  const and = (x: number, y: number) => Math.max(x, y) + 1;
  const or = (x: number, y: number) => Math.max(x, y) + 1;
  const xor = (x: number, y: number) => Math.max(x, y) + 1;
  const mux = (d0: number, d1: number, sel: number) => Math.max(d0, d1, sel) + 2;
  const p = 1;
  const g = 1;
  let cin = 0;
  let worst = 0;
  for (let lo = 0; lo < n; lo += k) {
    const hi = Math.min(n, lo + k) - 1;
    if (lo === 0) {
      let c = cin;
      for (let i = lo; i <= hi; i++) {
        worst = Math.max(worst, xor(p, c));
        c = or(g, and(p, c));
      }
      cin = c;
    } else {
      const chain = () => {
        let c = 0;
        const sums: number[] = [];
        for (let i = lo; i <= hi; i++) {
          sums.push(xor(p, c));
          c = or(g, and(p, c));
        }
        return { c, sums };
      };
      const v0 = chain();
      const v1 = chain();
      for (const [j, s] of v0.sums.entries()) worst = Math.max(worst, mux(s, v1.sums[j]!, cin));
      cin = mux(v0.c, v1.c, cin);
    }
  }
  return Math.max(worst, cin);
}

describe('Carry-skip and carry-select adders', () => {
  it('ripple carry takes 2n + 1 gate delays to the carry-out', () => {
    for (let n = 2; n <= 32; n++) expect(rippleTimes(n).total).toBe(2 * n + 1);
    expect(rippleTimes(4).carry).toEqual([0, 3, 5, 7, 9]);
    expect(rippleTimes(4).sum).toEqual([2, 4, 6, 8]);
  });

  it('equal blocks follow the textbook closed forms', () => {
    for (let n = 2; n <= 32; n++) {
      for (let k = 1; k <= n; k++) {
        if (n % k !== 0) continue;
        const b = n / k;
        if (b >= 2) expect(selectTimes(n, k).total, `select ${n} ${k}`).toBe(2 * k + 2 * b - 1);
        if (b >= 2 && k >= 2) expect(skipTimes(n, k).total, `skip ${n} ${k}`).toBe(4 * k + 2 * b - 4);
        if (b === 1) {
          expect(selectTimes(n, k).total).toBe(2 * n + 1);
          expect(skipTimes(n, k).total).toBe(2 * n + 1);
        }
      }
    }
  });

  it('carry-select agrees with an explicit gate netlist for every n and block size', () => {
    for (let n = 2; n <= 24; n++) for (let k = 1; k <= n; k++) expect(selectTimes(n, k).total, `${n} ${k}`).toBe(netlistSelect(n, k));
  });

  it('16 bits in 4-bit blocks', () => {
    const r = run('16', '4', '0b1010110011110000', '0b0101001100001111');
    expect(r.answer).toBe('16-bit addition with 4-bit blocks, worst case: ripple carry 33Δ, carry-skip 20Δ and carry-select 15Δ. The fastest block size is 3 for carry-skip (18Δ) and 4 for carry-select (15Δ).');
    expect(r.sum).toBe(65535);
    expect(r.blocks.every((b) => b.propagate)).toBe(true);
    expect(r.blocks.map((b) => [b.skipOutTime, b.selectOutTime])).toEqual([
      [9, 9],
      [11, 11],
      [13, 13],
      [15, 15],
    ]);
    expect(r.skip.last).toBe('s15');
  });

  it('a shorter top block, and the best size near √n for select and √(n/2) for skip', () => {
    const r = run('16', '3', '1', '65535');
    expect(r.blocks.map((b) => [b.lo, b.hi])).toEqual([
      [0, 2],
      [3, 5],
      [6, 8],
      [9, 11],
      [12, 14],
      [15, 15],
    ]);
    expect(r.sum).toBe(0);
    expect(r.carryOut).toBe(1);
    expect(r.carries.every((c, i) => i === 0 || c === 1)).toBe(true);
    const big = run('32', '4', '123456789', '987654321');
    expect(big.bestSelect).toEqual({ k: 4, t: 23 });
    expect(big.bestSkip).toEqual({ k: 3, t: 28 });
  });

  it('adds correctly: carries and sum bits match ordinary addition', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const n = 2 + Math.floor(rnd() * 31);
      const a = Math.floor(rnd() * 2 ** n);
      const b = Math.floor(rnd() * 2 ** n);
      const r = solveFastAdd({ n, k: 1 + Math.floor(rnd() * n), a, b });
      expect(r.sum + r.carryOut * 2 ** n).toBe(a + b);
      expect(r.carries[n]).toBe(r.carryOut);
      let s = 0;
      for (let i = 0; i < n; i++) s += ((Math.floor(a / 2 ** i) + Math.floor(b / 2 ** i) + r.carries[i]!) % 2) * 2 ** i;
      expect(s).toBe(r.sum);
    }
  });

  it('explains every mistake', () => {
    expect(parseFastAdd('1', '1', '0', '0').error).toBe('The width n must be a whole number of bits from 2 to 32.');
    expect(parseFastAdd('8.5', '1', '0', '0').error).toBe('The width n must be a whole number of bits from 2 to 32.');
    expect(parseFastAdd('', '1', '0', '0').error).toBe('The width n must be a whole number of bits from 2 to 32.');
    expect(parseFastAdd('8', '9', '0', '0').error).toBe('The block size must be a whole number from 1 to 8.');
    expect(parseFastAdd('8', '0', '0', '0').error).toBe('The block size must be a whole number from 1 to 8.');
    expect(parseFastAdd('8', '2', '256', '0').error).toBe('A must be a whole number from 0 to 255 (decimal, or binary starting 0b).');
    expect(parseFastAdd('8', '2', '12', '0b102').error).toBe('B must be a whole number from 0 to 255 (decimal, or binary starting 0b).');
    expect(parseFastAdd('8', '2', '-1', '0').error).toBe('A must be a whole number from 0 to 255 (decimal, or binary starting 0b).');
    expect(parseFastAdd('8', '2', '0b1111_0000', '7').values).toEqual({ n: 8, k: 2, a: 240, b: 7 });
  });
});
