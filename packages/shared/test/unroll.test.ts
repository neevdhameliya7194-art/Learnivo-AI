import { describe, expect, it } from 'vitest';
import { UNROLL_EXAMPLES, fmtUnroll, parseUnroll, solveUnroll, type UnrollVersion } from '../src/unroll';

const run = (...a: Parameters<typeof parseUnroll>) => {
  const p = parseUnroll(...a);
  if (!p.values) throw new Error(p.error);
  return solveUnroll(p.values);
};
const cyc = (r: ReturnType<typeof run>) => r.versions.map((v) => v.cycles);

/** Shortest possible pass, by trying every order (memoised on what has started and when). */
function shortest(k: number, s1: number, s2: number): number {
  // Copies are interchangeable, so a state is the sorted list of each copy's progress and waiting time.
  let states = new Map<string, { c: [number, number][]; addi: number }>();
  const key = (c: [number, number][], addi: number) => `${c.map((x) => x.join(':')).sort().join(',')}|${addi}`;
  const c0 = Array.from({ length: k }, () => [0, 0] as [number, number]);
  states.set(key(c0, -1), { c: c0, addi: -1 });
  for (let cycle = 1; ; cycle++) {
    const next = new Map<string, { c: [number, number][]; addi: number }>();
    for (const { c, addi } of states.values()) {
      const tick = () => c.map(([p, w]) => [p, Math.max(0, w - 1)] as [number, number]);
      const t = addi > 0 ? addi - 1 : addi;
      if (addi === 0 && c.every(([p]) => p === 3)) return cycle;
      next.set(key(tick(), t), { c: tick(), addi: t });
      if (addi === -1) next.set(key(tick(), 1), { c: tick(), addi: 1 });
      c.forEach(([p, w], i) => {
        if (p === 3 || w > 0) return;
        const m = tick();
        m[i] = [p + 1, p === 0 ? s1 : p === 1 ? s2 : 0];
        next.set(key(m, t), { c: m, addi: t });
      });
    }
    states = next;
  }
}

describe('Loop unrolling', () => {
  it('the textbook figures: 9, 7, 27 and 14 cycles', () => {
    const r = run('1000', '4', '1', '2');
    expect(cyc(r)).toEqual([9, 7, 27, 14]);
    expect(r.versions.map((v) => v.stalls)).toEqual([4, 2, 13, 0]);
    expect(r.versions[3]!.perElement).toBe(3.5);
    expect(r.answer).toBe('Unrolled 4 times and scheduled, one pass takes 14 cycles for 4 elements: 3.5 per element, against 9 as written and 7 with scheduling only. For 1000 elements: 3500 cycles instead of 9000, 2.571 times faster.');
  });

  it('the listings: as written, and offsets that follow a moved addi', () => {
    const [plain, sched] = run('1000', '1', '1', '2').versions;
    expect(plain!.slots.map((s) => s.text)).toEqual(['fld f0,0(x1)', 'stall', 'fadd.d f4,f0,f2', 'stall', 'stall', 'fsd f4,0(x1)', 'addi x1,x1,-8', 'stall', 'bne x1,x2,Loop']);
    expect(sched!.slots.map((s) => s.text)).toEqual(['fld f0,0(x1)', 'addi x1,x1,-8', 'fadd.d f4,f0,f2', 'stall', 'stall', 'fsd f4,8(x1)', 'bne x1,x2,Loop']);
  });

  it('left-over elements run one at a time', () => {
    const r = run('101', '2', '1', '2');
    expect(r).toMatchObject({ passes: 50, leftover: 1, registers: 5 });
    expect(r.versions[3]!.total).toBe(50 * r.versions[3]!.cycles + 7);
    expect(r.versions[2]!.total).toBe(50 * r.versions[2]!.cycles + 9);
  });

  it('every listing is a correct program: memory ends as x[i] + s, and every wait is respected', () => {
    for (let k = 1; k <= 8; k++)
      for (const [s1, s2] of [[1, 2], [0, 0], [3, 1], [2, 6]] as const) {
        const check = (v: UnrollVersion, copies: number) => {
          const mem = new Map<number, number>();
          for (let i = 0; i < copies; i++) mem.set(1000 - 8 * i, i + 1);
          const reg: Record<string, number> = { x1: 1000, f2: 100 };
          const made: Record<string, { cycle: number; stalls: number }> = {};
          const uses = (name: string, cycle: number) => {
            if (made[name]) expect(cycle - made[name]!.cycle).toBeGreaterThan(made[name]!.stalls);
          };
          for (const s of v.slots) {
            const t = s.text.split(/[ ,()]/);
            if (t[0] === 'fld') {
              reg[t[1]!] = mem.get(reg.x1! + Number(t[2]))!;
              made[t[1]!] = { cycle: s.cycle, stalls: s1 };
            } else if (t[0] === 'fadd.d') {
              uses(t[2]!, s.cycle);
              reg[t[1]!] = reg[t[2]!]! + reg[t[3]!]!;
              made[t[1]!] = { cycle: s.cycle, stalls: s2 };
            } else if (t[0] === 'fsd') {
              uses(t[1]!, s.cycle);
              mem.set(reg.x1! + Number(t[2]), reg[t[1]!]!);
            } else if (t[0] === 'addi') {
              reg.x1! += Number(t[3]);
              made.x1branch = { cycle: s.cycle, stalls: 1 };
            } else if (t[0] === 'bne') {
              uses('x1branch', s.cycle);
              expect(s).toBe(v.slots.at(-1));
            }
          }
          expect(reg.x1).toBe(1000 - 8 * copies);
          for (let i = 0; i < copies; i++) expect(mem.get(1000 - 8 * i)).toBe(i + 101);
          expect(v.instructions).toBe(3 * copies + 2);
        };
        const r = solveUnroll({ elements: 80, factor: k, loadStall: s1, addStall: s2 });
        r.versions.forEach((v, i) => check(v, i < 2 ? 1 : k));
      }
  });

  it('the schedule is as short as any order can be', () => {
    // Every order is tried, so the sizes stay small enough to finish quickly on a busy machine.
    for (let k = 1; k <= 4; k++)
      for (const s1 of [0, 1, 3])
        for (const s2 of [0, 2, 4, 6]) {
          const r = solveUnroll({ elements: 100, factor: k, loadStall: s1, addStall: s2 });
          expect([k, s1, s2, r.versions.at(-1)!.cycles]).toEqual([k, s1, s2, shortest(k, s1, s2)]);
        }
  });

  it('bars add up, and cycles per element never rise with more unrolling', () => {
    for (let s2 = 0; s2 <= 6; s2++) {
      const { bars } = solveUnroll({ elements: 8, factor: 8, loadStall: 1, addStall: s2 });
      bars.forEach((b, i) => {
        expect(3 + b.overhead + b.stalls).toBeCloseTo(b.perElement, 12);
        if (i) expect(b.perElement).toBeLessThanOrEqual(bars[i - 1]!.perElement + 1e-12);
      });
    }
  });

  it('examples parse and mistakes are clear', () => {
    for (const e of UNROLL_EXAMPLES) expect(parseUnroll(e.elements, e.factor, e.loadStall, e.addStall).error).toBeUndefined();
    expect(fmtUnroll(2.57142)).toBe('2.571');
    expect(parseUnroll('0', '1', '1', '2').error).toBe('The number of elements is a whole number from 1 to 1000000.');
    expect(parseUnroll('10', '9', '1', '2').error).toBe('Unroll 1 to 8 times (1 means the loop is left as it is).');
    expect(parseUnroll('3', '4', '1', '2').error).toBe('The loop has only 3 elements, so it cannot be unrolled 4 times.');
    expect(parseUnroll('10', '2', '7', '2').error).toBe('Each stall count is a whole number from 0 to 6.');
    expect(parseUnroll('10', '2', '1', '').error).toBe('Each stall count is a whole number from 0 to 6.');
  });
});
