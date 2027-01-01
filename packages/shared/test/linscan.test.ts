import { describe, expect, it } from 'vitest';
import { parseLinScan, solveLinScan, type LinScanVar } from '../src/linscan';

const run = (v: string, r: string) => {
  const p = parseLinScan(v, r);
  if (!p.values) throw new Error(p.error);
  return solveLinScan(p.values);
};
const live = (vars: LinScanVar[], t: number) => vars.filter((v) => v.start <= t && v.end >= t);

describe('Linear-scan register allocation', () => {
  it('spills the interval that ends furthest away', () => {
    const r = run('a:1-14 b:2-5 c:3-10 d:4-12 e:6-8 f:9-16 g:11-13', '3');
    expect(r.answer).toBe('With 3 registers, 1 of 7 variables is spilled to memory: a. Holding all of them would need 4.');
    expect(r.place).toEqual([0, 2, 3, 1, 2, 2, 3]);
    expect(r.steps[3]!.note).toBe('No register is free for d (4 to 12). a ends furthest away, at 14: spill a to memory and give R1 to d.');
    expect(r.spillStep).toEqual({ a: 3 });
  });

  it('spills the new interval when nothing in a register ends later', () => {
    const r = run('a:1-5 b:2-9', '1');
    expect(r.spilled).toEqual(['b']);
    expect(r.steps[1]!.note).toBe('No register is free for b (2 to 9), and nothing in a register ends later than 9: spill b itself.');
  });

  it('a register is reused only after the end point', () => {
    expect(run('a:1-3 b:3-5', '1').spilled).toEqual(['b']);
    expect(run('a:1-3 b:4-5', '1').answer).toBe('With 1 register, every variable gets a register. At most 1 is live at once.');
  });

  it('no two live variables share a register, and the number kept is the most possible (300 random inputs)', () => {
    let seed = 11;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 300; k++) {
      const n = 2 + rnd(7);
      const vars = Array.from({ length: n }, (_, i) => {
        const start = rnd(15);
        return { name: `v${i}`, start, end: start + rnd(9) };
      });
      const regs = 1 + rnd(3);
      const r = solveLinScan({ vars, regs });
      for (let t = 0; t < 25; t++) {
        const used = live(vars, t).map((v) => r.place[vars.indexOf(v)]!).filter((x) => x > 0);
        expect(new Set(used).size).toBe(used.length);
      }
      expect(r.pressure).toBe(Math.max(...Array.from({ length: 25 }, (_, t) => live(vars, t).length)));
      // Brute force over every subset: the most intervals with at most `regs` live at once.
      let best = 0;
      for (let m = 0; m < 1 << n; m++) {
        const sub = vars.filter((_, i) => (m >> i) & 1);
        if (sub.length > best && sub.every((v) => live(sub, v.start).length <= regs)) best = sub.length;
      }
      expect(n - r.spilled.length).toBe(best);
    }
  });

  it('clear mistakes', () => {
    expect(parseLinScan('', '2').error).toBe('Type each variable with its live interval, such as a:1-5 b:2-9.');
    expect(parseLinScan('a:1', '2').error).toBe('"a:1" should look like a:1-5 (a short name, a colon, first-last instruction).');
    expect(parseLinScan('a:5-1', '2').error).toBe('a ends before it starts.');
    expect(parseLinScan('a:1-5 a:2-3', '2').error).toBe('The name a is used twice.');
    expect(parseLinScan('a:1-100', '2').error).toBe('Instructions are numbered from 0 to 99.');
    expect(parseLinScan('a:1-5', '0').error).toBe('Registers must be a whole number from 1 to 6.');
    expect(parseLinScan('a:1-5', '').error).toBe('Registers must be a whole number from 1 to 6.');
    expect(parseLinScan(Array.from({ length: 13 }, (_, i) => `v${i}:1-2`).join(' '), '2').error).toBe('Use at most 12 variables.');
  });
});
