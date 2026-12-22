import { describe, expect, it } from 'vitest';
import { VECTOR_UNITS, parseVector, solveVector } from '../src/vectorproc';

const DAXPY = 'LV V1, Rx\nMULVS V2, V1, F0\nLV V3, Ry\nADDVV V4, V2, V3\nSV Ry, V4';
const base = { code: DAXPY, n: '200', mvl: '64', overhead: '15', memPorts: 1, chaining: true };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseVector({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveVector(p.values);
};

describe('Vector convoys and chimes', () => {
  it('the textbook DAXPY: 3 convoys, start-up 49 and T(200) = 856 cycles', () => {
    const r = run();
    expect(r.convoys.map((c) => c.items)).toEqual([[0, 1], [2, 3], [4]]);
    expect(r.convoys.map((c) => c.startup)).toEqual([19, 18, 12]);
    expect(r.startup).toBe(49);
    expect(r.cycles).toBe(856);
    expect(r.answer).toBe('3 convoys. 200 elements take 856 cycles, 4.28 for each element.');
  });

  it('without chaining there are 4 convoys; three memory units and chaining give one', () => {
    const r = run({ chaining: false });
    expect(r.convoys.map((c) => c.items)).toEqual([[0], [1, 2], [3], [4]]);
    expect(r.convoys[1]!.why).toBe('it needs V1, and there is no chaining');
    const three = run({ memPorts: 3 });
    expect(three.convoys).toHaveLength(1);
    // The longest chain is LV, MULVS, ADDVV, SV.
    expect(three.startup).toBe(12 + 7 + 6 + 12);
  });

  it('a register that is written again starts a new convoy', () => {
    const r = run({ code: 'ADDVV V1, V2, V3\nMULVV V2, V4, V5' });
    expect(r.convoys).toHaveLength(2);
    expect(r.convoys[1]!.why).toBe('V2 is still in use');
    expect(run({ code: 'ADDVV V1, V2, V3\nMULVV V6, V4, V5' }).convoys).toHaveLength(1);
  });

  it('no convoy ever overloads a unit, order is kept and chained starts wait for their data', () => {
    let seed = 17;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    const v = () => `V${rnd(8)}`;
    const make = () => [`LV ${v()}, R1`, `SV R2, ${v()}`, `ADDVV ${v()}, ${v()}, ${v()}`, `MULVS ${v()}, ${v()}, F0`, `DIVVV ${v()}, ${v()}, ${v()}`][rnd(5)]!;
    for (let t = 0; t < 500; t++) {
      const code = Array.from({ length: 1 + rnd(12) }, make).join('\n');
      const [memPorts, chaining] = [1 + rnd(3), rnd(2) === 1];
      const r = run({ code, memPorts, chaining, n: String(1 + rnd(500)), mvl: String(1 + rnd(128)) });
      expect(r.convoys.flatMap((c) => c.items)).toEqual(r.timing.map((_, i) => i));
      for (const c of r.convoys) {
        const items = c.items.map((k) => r.timing[k]!);
        for (const u of ['mem', 'add', 'mul', 'div'] as const) expect(items.filter((x) => x.instr.unit === u).length).toBeLessThanOrEqual(u === 'mem' ? memPorts : 1);
        items.forEach((x, i) =>
          items.slice(0, i).forEach((y) => {
            if (y.instr.dest) expect(x.instr.dest).not.toBe(y.instr.dest);
            if (!y.instr.dest || !x.instr.reads.includes(y.instr.dest)) return;
            expect(chaining).toBe(true);
            expect(x.offset).toBeGreaterThanOrEqual(y.offset + VECTOR_UNITS[y.instr.unit].startup);
          }),
        );
      }
      // Adding up strip by strip gives the same time as the formula.
      const { n, mvl, overhead } = r.input;
      let time = 0;
      for (let left = n; left > 0; left -= mvl) time += overhead + r.convoys.reduce((s, c) => s + c.startup + Math.min(left, mvl), 0);
      expect(r.cycles).toBe(time);
    }
  });

  it('reads both ways of writing SV, and explains mistakes', () => {
    expect(run({ code: 'SV V4, Ry' }).timing[0]!.instr).toMatchObject({ dest: null, reads: ['V4'] });
    expect(run({ code: 'addvv.d v1 v2 v3' }).timing[0]!.instr.text).toBe('ADDVV V1, V2, V3');
    const e = (f: Partial<typeof base>) => parseVector({ ...base, ...f }).error;
    expect(e({ code: '' })).toBe('Type 1 to 12 vector instructions, one on each line, such as LV V1, Rx.');
    expect(e({ code: 'FOO V1, V2' })).toBe('Line 1: "FOO" is not known. Use LV, SV, ADDVV, ADDVS, SUBVV, SUBVS, MULVV, MULVS, DIVVV or DIVVS.');
    expect(e({ code: 'toString V1, V2' })).toContain('is not known');
    expect(e({ code: 'ADDVV V1, V2' })).toBe('Line 1: ADDVV needs 3 operands, like ADDVV V3, V1, V2.');
    expect(e({ code: 'ADDVV V1, V2, F0' })).toBe('Line 1: ADDVV needs three vector registers. Vector registers are V0 to V7.');
    expect(e({ code: 'MULVS V1, V2, V9\nLV Rx, V1' })).toBe('Line 2: LV needs a vector register and then an address. Vector registers are V0 to V7.');
    expect(e({ n: '0' })).toBe('The vector length must be a whole number from 1 to 100000.');
    expect(e({ mvl: '0' })).toBe('The longest vector a register holds must be a whole number from 1 to 4096.');
    expect(e({ overhead: 'x' })).toBe('The loop overhead must be a whole number from 0 to 1000 cycles.');
  });
});
