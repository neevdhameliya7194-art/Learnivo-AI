import { describe, expect, it } from 'vitest';
import { interleaveMap, parseInterleave, solveInterleave, type InterleaveKind } from '../src/interleave';

const run = (m: string, bits: string, kind: InterleaveKind, t: string, addr: string) => {
  const p = parseInterleave(m, bits, kind, t, addr);
  if (!p.values) throw new Error(p.error);
  return solveInterleave(p.values);
};

describe('Memory interleaving', () => {
  it('low-order interleaving overlaps consecutive reads', () => {
    const r = run('4', '6', 'low', '4', '0, 1, 2, 3, 4, 5, 6, 7');
    expect(r.layout).toBe('Address = word in module (4 bits) | module (2 bits, the lowest)');
    expect(r.total).toBe(11);
    expect(r.answer).toBe('8 accesses take 11 cycles with low-order interleaving over 4 modules, against 32 with one module: a speedup of 2.909. No request waited for a busy module.');
    expect(r.accesses[5]).toMatchObject({ module: 1, word: 1, start: 5, end: 9, waited: 0 });
  });

  it('high-order interleaving sends consecutive reads to one module', () => {
    const r = run('4', '6', 'high', '4', '0, 1, 2, 3');
    expect(r.layout).toBe('Address = module (2 bits, the highest) | word in module (4 bits)');
    expect(r.accesses[1]!.note).toBe('Address 1: module 1 div 16 = 0, word 1 mod 16 = 1. Module 0 is busy until cycle 4, so the request waits 3 cycles; it starts at cycle 4 and ends at 8.');
    expect(r.total).toBe(16);
    expect(r.speedup).toBe(1);
    expect(run('4', '6', 'high', '4', '0, 16, 32, 48').total).toBe(7);
  });

  it('a stride equal to the module count defeats low-order interleaving', () => {
    const r = run('4', '6', 'low', '4', '0, 4, 8, 12');
    expect(r.conflicts).toBe(3);
    expect(r.answer).toBe('4 accesses take 16 cycles with low-order interleaving over 4 modules, against 16 with one module: a speedup of 1. 3 requests waited for a busy module.');
  });

  it('matches the formula T + (n − 1) for n consecutive words when M ≥ T', () => {
    for (const m of [2, 4, 8, 16])
      for (let t = 1; t <= m; t++)
        for (const n of [1, 3, 10]) {
          const r = run(String(m), '10', 'low', String(t), Array.from({ length: n }, (_, i) => 100 + i).join(','));
          expect(r.total).toBe(t + n - 1);
        }
  });

  it('agrees with a cycle-by-cycle simulation on random addresses', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 150; k++) {
      const m = [2, 4, 8][Math.floor(rnd() * 3)]!;
      const t = 1 + Math.floor(rnd() * 6);
      const kind: InterleaveKind = rnd() < 0.5 ? 'low' : 'high';
      const addr = Array.from({ length: 3 + Math.floor(rnd() * 12) }, () => Math.floor(rnd() * 64));
      const r = run(String(m), '6', kind, String(t), addr.join(' '));
      // Simulate clock ticks: the head request issues when the tick is after the last issue and its module is idle.
      const busyUntil = Array.from({ length: m }, () => 0);
      let i = 0;
      let lastIssue = -1;
      const starts: number[] = [];
      for (let clock = 0; i < addr.length; clock++) {
        const mod = kind === 'low' ? addr[i]! % m : Math.floor(addr[i]! / (64 / m));
        if (clock > lastIssue && busyUntil[mod]! <= clock) {
          starts.push(clock);
          busyUntil[mod] = clock + t;
          lastIssue = clock;
          i++;
        }
      }
      expect(r.accesses.map((a) => a.start)).toEqual(starts);
      expect(r.total).toBe(Math.max(...starts) + t);
      for (const a of r.accesses) {
        const back = kind === 'low' ? a.word * m + a.module : a.module * (64 / m) + a.word;
        expect(back).toBe(a.address);
        expect(interleaveMap(a.address, m, 6, kind)).toEqual({ module: a.module, word: a.word });
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseInterleave('3', '6', 'low', '4', '0').error).toBe('The number of modules must be 2, 4, 8 or 16.');
    expect(parseInterleave('4', '20', 'low', '4', '0').error).toBe('The address width must be a whole number of bits from 3 to 16.');
    expect(parseInterleave('16', '4', 'low', '4', '0').error).toBe('16 words cannot fill 16 modules with at least 2 words each: use more address bits.');
    expect(parseInterleave('4', '6', 'low', '0', '0').error).toBe('The module access time must be a whole number of cycles from 1 to 20.');
    expect(parseInterleave('4', '6', 'low', '4', ' ').error).toBe('Type the addresses the processor reads, in order, like 0, 1, 2, 3.');
    expect(parseInterleave('4', '6', 'low', '4', Array.from({ length: 25 }, () => '1').join(',')).error).toBe('Use at most 24 addresses.');
    expect(parseInterleave('4', '6', 'low', '4', '1, 64').error).toBe('"64" is not an address from 0 to 63 (6 bits).');
  });
});
