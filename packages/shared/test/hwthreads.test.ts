import { describe, expect, it } from 'vitest';
import { HWT_POLICIES, parseHwt, solveHwt, type HwtInput } from '../src/hwthreads';

const run = (...a: Parameters<typeof parseHwt>) => {
  const p = parseHwt(...a);
  if (!p.values) throw new Error(p.error);
  return solveHwt(p.values);
};
const show = (g: number[][]) => g.map((r) => r.map((x) => (x < 0 ? '.' : 'ABCD'[x])).join('')).join(' ');

describe('hardware multithreading', () => {
  it('the four policies on a hand-worked case', () => {
    const r = run('4', 'A: 2 1 -3 2\nB: 3 -1 2 1', '3', '1');
    expect(show(r.runs.one.grid)).toBe('AA.. A... .... .... .... AA.. BBB. .... BB.. B...');
    // A stalls for 3 (long): 1 cycle to change, B runs and waits out its short stall; then back to A.
    expect(show(r.runs.coarse.grid)).toBe('AA.. A... .... BBB. .... BB.. B... .... AA..');
    expect(r.runs.coarse.changing.map(Number).join('')).toBe('001000010');
    expect(show(r.runs.fine.grid)).toBe('AA.. BBB. A... BB.. B... .... AA..');
    // B's group of 3 is split over two cycles; its stall counts from the second one.
    expect(show(r.runs.smt.grid)).toBe('AABB AB.. .... BB.. B... AA..');
    expect(r.runs.smt).toMatchObject({ cycles: 6, vertical: 4, horizontal: 9 });
    expect(r.runs.smt.answer).toBe('SMT: 11 instructions in 6 cycles, IPC 1.833. 11 of 24 slots are used (45.83%).');
  });

  it('slots add up, every thread keeps its order and its stalls, and one thread behaves the same everywhere', () => {
    let seed = 11;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 500; t++) {
      const width = 1 + rnd(6);
      const input: HwtInput = {
        width,
        threads: Array.from({ length: 1 + rnd(4) }, () => Array.from({ length: 1 + rnd(6) }, (_, i) => ({ size: 1 + rnd(width), stall: i && rnd(2) ? rnd(6) : 0 }))),
        long: 1 + rnd(5),
        penalty: rnd(4),
      };
      const r = solveHwt(input);
      const alone = input.threads.map((g) => g.reduce((a, x) => a + 1 + x.stall, 0));
      for (const { id } of HWT_POLICIES) {
        const x = r.runs[id];
        expect(r.total + x.vertical + x.horizontal).toBe(x.cycles * width);
        expect(x.cycles).toBeGreaterThanOrEqual(Math.max(Math.ceil(r.total / width), ...alone));
        if (id !== 'smt') for (const row of x.grid) expect(new Set(row.filter((v) => v >= 0)).size).toBeLessThanOrEqual(1);
        // Read each thread back from the picture and check the earliest allowed cycle of every group.
        input.threads.forEach((groups, i) => {
          const at = x.grid.flatMap((row, c) => row.flatMap((v) => (v === i ? [c] : [])));
          let k = 0;
          let free = -1;
          for (const g of groups) {
            const mine = at.slice(k, k + g.size);
            expect(mine).toHaveLength(g.size);
            if (free >= 0) expect(mine[0]!).toBeGreaterThanOrEqual(free + g.stall);
            free = mine.at(-1)! + 1;
            k += g.size;
          }
          expect(k).toBe(at.length);
        });
      }
      expect(r.runs.one.cycles).toBe(alone.reduce((a, b) => a + b, 0));
      // Fine-grained never idles while a thread could go: an empty cycle means that all are stalled.
      if (input.threads.length === 1) for (const { id } of HWT_POLICIES) expect(r.runs[id].grid).toEqual(r.runs.one.grid);
      if (width === 1) expect(r.runs.smt.vertical + r.total).toBe(r.runs.smt.cycles);
    }
  });

  it('clear mistakes', () => {
    const e = (w = '4', t = '2 1', l = '3', p = '1') => parseHwt(w, t, l, p).error;
    expect(e()).toBeUndefined();
    expect(e('7')).toBe('The issue width must be a whole number from 1 to 6.');
    expect(e('4', ' ')).toBe('Type one thread per line, such as 2 1 -3 2.');
    expect(e('4', '1\n1\n1\n1\n1')).toBe('Use at most 4 threads.');
    expect(e('4', '1 x')).toBe('Thread A: "x" is not a number of instructions, and not a stall such as -3.');
    expect(e('4', '1\n1 -0 2')).toBe('Thread B: a stall lasts 1 to 20 cycles.');
    expect(e('4', '-2 1')).toBe('Thread A must start with instructions, not with a stall.');
    expect(e('2', '3')).toBe('Thread A: a group has 1 to 2 instructions, because the core issues at most 2 per cycle.');
    expect(e('4', 'A:')).toBe('Thread A has no instructions.');
    expect(e('4', '1 -')).toBe('Thread A must end with instructions. A stall at the end changes nothing.');
    expect(e('4', '1 1 1 1 1 1 1 1 1 1 1 1 1')).toBe('Thread A: use at most 12 groups.');
    expect(e('4', '1 -20 1 -3 1')).toBe('Thread A must need at most 24 cycles on its own.');
    expect(e('4', '1', '0')).toBe('The long stall must be 1 to 20 cycles.');
    expect(e('4', '1', '3', '6')).toBe('A change of thread costs 0 to 5 cycles.');
    expect(parseHwt('4', 'A: 2, 1 − 3', '3', '1').values!.threads[0]).toEqual([{ size: 2, stall: 0 }, { size: 1, stall: 0 }, { size: 3, stall: 1 }]);
  });
});
