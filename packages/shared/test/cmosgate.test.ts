import { describe, expect, it } from 'vitest';
import { cmosConducts, cmosDual, cmosText, parseCmos, solveCmos, type CmosNet } from '../src/cmosgate';

const run = (t: string) => {
  const p = parseCmos(t);
  if (!p.values) throw new Error(p.error);
  return solveCmos(p.values);
};

describe('CMOS complex gates', () => {
  it('names, counts and stacks of the usual gates', () => {
    const got = ['A', 'AB', 'ABC', 'A+B', 'AB+C', 'AB+CD', '(A+B)C', '(A+B)(C+D)', '(A+B)C+D'].map((t) => {
      const g = run(t);
      return [g.name, g.transistors, g.downDepth, g.upDepth];
    });
    expect(got).toEqual([['Inverter', 2, 1, 1], ['NAND2', 4, 2, 1], ['NAND3', 6, 3, 1], ['NOR2', 4, 1, 2], ['AOI21', 6, 2, 2], ['AOI22', 8, 2, 2], ['OAI21', 6, 2, 2], ['OAI22', 8, 2, 2], [null, 8, 2, 3]]);
    expect(run('ab + c').answer).toBe('F = (AB + C)′ needs 6 transistors: 3 nMOS and 3 pMOS. It is an AOI21 gate.');
    expect(run('AB').answer).toContain('It is a NAND2 gate.');
    expect(run('AB').table).toEqual([1, 1, 1, 0]);
    expect(run('A+B').table).toEqual([1, 0, 0, 0]);
    expect(run('AB+C').lines[1]).toBe('Pull-up (pMOS) is the dual, (A + B)C with series and parallel swapped.');
  });

  it('widths: NAND2 is 2 and 2, NOR2 is 1 and 4, NAND3 is 3 and 2', () => {
    const w = (t: string) => {
      const g = run(t);
      return [g.downPlan.devices.map((d) => d.width), g.upPlan.devices.map((d) => d.width)];
    };
    expect(w('A')).toEqual([[1], [2]]);
    expect(w('AB')).toEqual([[2, 2], [2, 2]]);
    expect(w('A+B')).toEqual([[1, 1], [4, 4]]);
    expect(w('ABC')).toEqual([[3, 3, 3], [2, 2, 2]]);
    expect(w('AB+C')).toEqual([[2, 2, 1], [4, 4, 4]]);
  });

  const random = (rnd: () => number, level: number): CmosNet => {
    if (level === 0 || rnd() < 0.3) return { t: 'in', v: 'ABCDE'[Math.floor(rnd() * 5)]! };
    const text = Array.from({ length: 2 }, () => cmosText(random(rnd, level - 1), true));
    return parseCmos(rnd() < 0.5 ? text.join('') : text.join('+')).values!;
  };

  it('exactly one network conducts for every input, and no worst path is slower than the inverter', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const net = random(rnd, 3);
      const g = solveCmos(net);
      expect(cmosDual(cmosDual(net))).toEqual(net);
      expect(parseCmos(g.expr).values).toEqual(net);
      g.table.forEach((f, row) => {
        const on = (v: string) => ((row >> (g.inputs.length - 1 - g.inputs.indexOf(v))) & 1) === 1;
        const [down, up] = [cmosConducts(g.down, on), cmosConducts(g.up, (v) => !on(v))];
        expect(down).toBe(!up);
        expect(f).toBe(up ? 1 : 0);
        // The same function written as a Boolean expression and evaluated by JavaScript.
        const js = g.expr.replace(/ /g, '').replace(/([A-E)])(?=[A-E(])/g, '$1&').replace(/\+/g, '|').replace(/[A-E]/g, (v) => (on(v) ? '1' : '0'));
        expect(f).toBe(Function(`return 1-(${js})`)());
      });
      for (const [plan, unit, n] of [[g.downPlan, 1, g.down], [g.upPlan, 2, g.up]] as const) {
        expect(plan.devices).toHaveLength(g.literals);
        // Worst series resistance, with a transistor's resistance equal to unit/width.
        let k = 0;
        const worst = (q: CmosNet): number => (q.t === 'in' ? unit / plan.devices[k++]!.width : q.kids.map(worst).reduce((a, b) => (q.t === 'series' ? a + b : Math.max(a, b))));
        expect(worst(n)).toBeCloseTo(1, 9);
        for (const d of plan.devices) expect(d.x > 0 && d.x < plan.w && d.y > 0 && d.y < plan.h).toBe(true);
        const spots = plan.devices.map((d) => `${d.x},${d.y}`);
        expect(new Set(spots).size).toBe(spots.length);
      }
    }
  });

  it('explains every mistake', () => {
    const err = (t: string) => parseCmos(t).error;
    expect(err('')).toBe('Type the pull-down expression, such as AB + C.');
    expect(err("A'B")).toBe('Leave out complements: the gate itself inverts the whole expression.');
    expect(err('A^B')).toBe('"^" is not allowed. Use letters, + for OR, letters side by side for AND, and brackets.');
    for (const t of ['A+', '(A+B', 'A)', '()', 'A++B']) expect(err(t), t).toBe('Check the brackets and the + signs: something is missing.');
    expect(err('ABC+ABD+ABE')).toBe('Use at most 8 letters in all, counting repeats (found 9).');
    expect(err('ABCDEF')).toBe('Use at most 5 different inputs.');
  });
});
