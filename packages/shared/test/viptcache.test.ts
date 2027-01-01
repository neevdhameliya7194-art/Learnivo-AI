import { describe, expect, it } from 'vitest';
import { parseVipt, solveVipt } from '../src/viptcache';

const run = (c: number, w: number, l: number, p: number, a = '12340', b = a) => {
  const v = parseVipt(String(c), String(w), String(l), String(p), a, b);
  if (!v.values) throw new Error(v.error);
  return solveVipt(v.values);
};

describe('VIPT caches', () => {
  it('32 KB with 4 KB pages needs 8 ways', () => {
    const r = run(32, 4, 64, 4, '12340', '57340');
    expect(r).toMatchObject({ sets: 128, lineBits: 6, indexBits: 7, pageBits: 12, riskBits: 1, colours: 2, safeWays: 8, safeKB: 16 });
    expect(r.answer).toBe('Not safe: 1 index bit (bit 12) can change in translation, so one line of memory can sit in 2 different sets.');
    expect([r.set1, r.set2]).toEqual([13, 77]);
    expect(run(32, 8, 64, 4)).toMatchObject({ riskBits: 0, colours: 1 });
    expect(run(64, 2, 64, 4).answer).toContain('3 index bits (bits 12 to 14)');
  });

  it('matches counting the sets reached by every virtual page, for many shapes', () => {
    for (const c of [1, 8, 32, 128]) for (const w of [1, 2, 8]) for (const l of [16, 64]) for (const p of [1, 4, 16]) {
      const r = run(c, w, l, p, '0', '0');
      const reached = new Set<number>();
      for (let vpn = 0; vpn < 512; vpn++) reached.add(Math.floor((vpn * p * 1024 + 80) / l) % r.sets);
      expect(reached.size, `${c} ${w} ${l} ${p}`).toBe(r.colours);
      expect(r.riskBits === 0).toBe(w >= r.safeWays);
      expect(r.riskBits === 0).toBe(c <= r.safeKB);
      expect(r.riskBits === 0).toBe(r.waySizeKB <= p);
    }
  });

  it('two names in the same set or not', () => {
    const r = run(64, 2, 64, 4, '0x12340', '1a340');
    expect(r.set1).toBe(r.set2);
  });

  it('clear mistakes', () => {
    const bad = (c: string, w: string, l: string, p: string, a = '0', b = '0') => parseVipt(c, w, l, p, a, b).error;
    expect(bad('30', '4', '64', '4')).toBe('The cache size is a power of two from 1 to 1024 KB.');
    expect(bad('32', '3', '64', '4')).toBe('The number of ways is a power of two from 1 to 64.');
    expect(bad('32', '4', '8', '4')).toBe('A line is 16, 32, 64, 128 or 256 bytes.');
    expect(bad('32', '4', '64', '5')).toBe('The page size is a power of two from 1 to 64 KB.');
    expect(bad('1', '64', '64', '4')).toBe('64 ways of 64 bytes need more than 1 KB.');
    expect(bad('32', '4', '64', '4', 'xyz')).toBe('An address is 1 to 8 hexadecimal digits, such as 12340.');
    expect(bad('32', '4', '64', '4', '12340', '12350')).toBe('Two names of one byte must have the same page offset, the last 12 bits. Here they are 0x340 and 0x350.');
  });
});
