import { describe, expect, it } from 'vitest';
import { parseTomasulo, solveTomasulo, tomasuloAt } from '../src/tomasulo';

const run = (code: string, lat = '2 2 10 40', st = '3 3 2') => {
  const p = parseTomasulo(code, lat, st);
  if (!p.values) throw new Error(p.error);
  return solveTomasulo(p.values);
};
const TEXTBOOK = 'L.D F6, 34(R2)\nL.D F2, 45(R3)\nMUL.D F0, F2, F4\nSUB.D F8, F6, F2\nDIV.D F10, F0, F6\nADD.D F6, F8, F2';

describe("Tomasulo's algorithm", () => {
  it('the textbook example: issue, execution complete and write result', () => {
    const r = run(TEXTBOOK);
    expect(r.rows.map((x) => [x.issue, x.done, x.write])).toEqual([
      [1, 3, 4],
      [2, 4, 5],
      [3, 15, 16],
      [4, 7, 8],
      [5, 56, 57],
      [6, 10, 11],
    ]);
    expect(r.answer).toBe('The 6 instructions finish in cycle 57, when 5 (DIV.D F10, F0, F6) writes its result.');
    // ADD.D may overwrite F6 although DIV.D still needs the old value: DIV.D already holds it.
    expect(r.renamed).toEqual([
      { kind: 'WAW', reg: 'F6', from: 0, to: 5 },
      { kind: 'WAR', reg: 'F6', from: 4, to: 5 },
      { kind: 'WAR', reg: 'F6', from: 3, to: 5 },
    ]);
  });

  it('reservation stations and register status, cycle by cycle', () => {
    const r = run(TEXTBOOK);
    const s = tomasuloAt(r, 5);
    const st = (n: string) => s.stations.find((x) => x.name === n)!;
    expect(st('Mult1')).toEqual({ name: 'Mult1', busy: true, op: 'MUL.D', vj: 'result 2', vk: 'F4', qj: '', qk: '', address: '' });
    expect(st('Mult2')).toMatchObject({ op: 'DIV.D', vj: '', vk: 'result 1', qj: 'Mult1' });
    expect(s.regs).toEqual([
      { reg: 'F0', station: 'Mult1' },
      { reg: 'F8', station: 'Add1' },
      { reg: 'F10', station: 'Mult2' },
    ]);
    expect(tomasuloAt(r, 1).stations[0]).toEqual({ name: 'Mem1', busy: true, op: 'L.D', vj: '', vk: '', qj: '', qk: '', address: '34(R2)' });
    expect(tomasuloAt(r, 57).regs).toEqual([]);
  });

  it('two results ready together: the older one takes the bus', () => {
    const r = run('MUL.D F0, F2, F4\nADD.D F6, F8, F10', '2 3 4 9');
    expect(r.rows.map((x) => x.write)).toEqual([6, 7]);
    expect(r.rows[1]!.waits.bus).toBe(1);
  });

  it('waits when every station of the kind is full', () => {
    const r = run('ADD.D F2, F4, F6\nADD.D F8, F4, F6\nADD.D F10, F4, F6', '2 2 10 40', '1 1 1');
    expect(r.rows.map((x) => x.issue)).toEqual([1, 5, 9]);
    expect(r.rows[1]!.waits.station).toBe(3);
  });

  it('a load waits for an earlier store to the same address, not to another', () => {
    const same = run('MUL.D F4, F0, F2\nS.D F4, 0(R1)\nL.D F6, 0(R1)');
    expect(same.rows[2]!.start).toBe(same.rows[1]!.write + 1);
    const other = run('MUL.D F4, F0, F2\nS.D F4, 0(R1)\nL.D F6, 8(R1)');
    expect(other.rows[2]!.start).toBe(4);
    // A store leaves the bus alone: 1 and 3 both write in cycle 5.
    const bus = run('S.D F0, 0(R1)\nL.D F6, 8(R1)\nADD.D F2, F4, F8', '3 1 1 1');
    expect(bus.rows.map((x) => x.write)).toEqual([5, 6, 5]);
  });

  it('keeps every rule on random programs, and gives each source the right value', () => {
    let seed = 11;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let t = 0; t < 300; t++) {
      const f = () => `F${2 * rnd(5)}`;
      const code = Array.from({ length: 2 + rnd(8) }, () => {
        const k = rnd(6);
        return k === 0 ? `L.D ${f()}, ${8 * rnd(2)}(R1)` : k === 1 ? `S.D ${f()}, ${8 * rnd(2)}(R1)` : `${['ADD.D', 'SUB.D', 'MUL.D', 'DIV.D'][k - 2]} ${f()}, ${f()}, ${f()}`;
      });
      const r = run(code.join('\n'), `${1 + rnd(4)} ${1 + rnd(4)} ${1 + rnd(9)} ${1 + rnd(20)}`, `${1 + rnd(3)} ${1 + rnd(3)} ${1 + rnd(3)}`);
      const ins = r.input.instrs;
      const bus = r.rows.filter((_, i) => ins[i]!.dest).map((x) => x.write);
      expect(new Set(bus).size).toBe(bus.length);
      r.rows.forEach((x, i) => {
        if (i) expect(x.issue).toBeGreaterThan(r.rows[i - 1]!.issue);
        expect(x.start).toBeGreaterThan(x.issue);
        expect(x.write).toBeGreaterThan(x.done);
        // One instruction at a time in a station.
        r.rows.slice(0, i).forEach((y) => {
          if (y.station === x.station) expect(x.issue).toBeGreaterThan(y.write);
        });
      });
      // Run the program in order with symbols, then replay with the producers the lab chose.
      const regs = new Map<string, string>();
      const seq = ins.map((x, i) => {
        const v = `${i}(${x.srcs.map((s) => regs.get(s) ?? s).join()})`;
        if (x.dest) regs.set(x.dest, v);
        return v;
      });
      const replay: string[] = [];
      [...ins.keys()].sort((a, b) => r.rows[a]!.start - r.rows[b]!.start).forEach((i) => {
        replay[i] = `${i}(${ins[i]!.srcs.map((s, k) => (r.rows[i]!.producers[k]! >= 0 ? replay[r.rows[i]!.producers[k]!] : s)).join()})`;
      });
      expect(replay).toEqual(seq);
    }
  });

  it('clear mistakes', () => {
    const e = (code: string, lat = '2 2 10 40', st = '3 3 2') => parseTomasulo(code, lat, st).error;
    expect(e('')).toBe('Type at least one instruction, like ADD.D F2, F4, F6.');
    expect(e('ADD.D F2, F4, F6\nDADD R1, R2, R3')).toBe('Line 2: this lab follows floating-point code. Use L.D, S.D, ADD.D, SUB.D, MUL.D or DIV.D with F registers.');
    expect(e('L.D R4, 0(R1)')).toContain('Line 1: this lab follows floating-point code.');
    expect(e('ADD.D F2, F4, F6', '2 2')).toBe('Type 4 latencies (load or store, add, multiply, divide), like 2 2 10 40.');
    expect(e('ADD.D F2, F4, F6', '2 0 10 40')).toBe('Latency "0" must be a whole number from 1 to 60.');
    expect(e('ADD.D F2, F4, F6', '2 2 10 40', '3')).toBe('Type 3 station counts (load/store, add, multiply/divide), like 3 3 2.');
    expect(e('ADD.D F2, F4, F6', '2 2 10 40', '3 9 2')).toBe('Station count "9" must be a whole number from 1 to 5.');
  });
});
