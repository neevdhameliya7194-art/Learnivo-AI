import { describe, expect, it } from 'vitest';
import { parseScoreboard, scoreboardAt, solveScoreboard, SB_CLASSES, type SbInput } from '../src/scoreboard';

const HP = 'L.D F6, 34(R2)\nL.D F2, 45(R3)\nMUL.D F0, F2, F4\nSUB.D F8, F6, F2\nDIV.D F10, F0, F6\nADD.D F6, F8, F2';
const run = (code: string, lat = '1 2 10 40', units = '1 1 2 1') => solveScoreboard(parseScoreboard(code, lat, units).values!);
const table = (code: string, lat?: string, units?: string) => run(code, lat, units).rows.map((r) => [r.unit, r.issue, r.read, r.complete, r.write]);

/** A literal cycle-by-cycle scoreboard: every check uses only what happened in earlier cycles. */
function simulate(input: SbInput) {
  const ins = input.instrs;
  const units: { name: string; cls: string }[] = [];
  for (const cls of SB_CLASSES) for (let j = 1; j <= input.units[cls]; j++) units.push({ name: input.units[cls] === 1 ? { int: 'Integer', add: 'Add', mult: 'Mult', div: 'Divide' }[cls] : `${{ int: 'Integer', add: 'Add', mult: 'Mult', div: 'Divide' }[cls]}${j}`, cls });
  const st = ins.map(() => ({ unit: -1, issue: 0, read: 0, complete: 0, write: 0 }));
  let next = 0;
  for (let t = 1; st.some((s) => !s.write); t++) {
    const done = (c: number) => c > 0 && c < t;
    for (let i = 0; i < ins.length; i++) {
      const s = st[i]!;
      const I = ins[i]!;
      if (done(s.complete) && !s.write) {
        const blocked = I.dest !== null && ins.some((K, k) => k < i && K.srcs.includes(I.dest!) && !done(st[k]!.read));
        if (!blocked) s.write = t;
      }
      if (done(s.issue) && !s.read) {
        const ready = I.srcs.every((src) => {
          let p = -1;
          for (let j = 0; j < i; j++) if (ins[j]!.dest === src) p = j;
          return p < 0 || done(st[p]!.write);
        });
        if (ready) {
          s.read = t;
          s.complete = t + input.latency[I.cls];
        }
      }
    }
    if (next < ins.length && (next === 0 || done(st[next - 1]!.issue))) {
      const I = ins[next]!;
      const busy = (u: number) => st.some((s, k) => k < next && s.unit === u && !done(s.write));
      const u = units.findIndex((x, k) => x.cls === I.cls && !busy(k));
      const waw = I.dest !== null && ins.some((J, j) => j < next && J.dest === I.dest && !done(st[j]!.write));
      if (u >= 0 && !waw) {
        st[next]!.issue = t;
        st[next]!.unit = u;
        next++;
      }
    }
  }
  return st.map((s) => [units[s.unit]!.name, s.issue, s.read, s.complete, s.write]);
}

describe('scoreboard', () => {
  it('reproduces the Hennessy & Patterson table', () => {
    const r = run(HP);
    expect(r.rows.map((x) => [x.unit, x.issue, x.read, x.complete, x.write])).toEqual([
      ['Integer', 1, 2, 3, 4],
      ['Integer', 5, 6, 7, 8],
      ['Mult1', 6, 9, 19, 20],
      ['Add', 7, 9, 11, 12],
      ['Divide', 8, 21, 61, 62],
      ['Add', 13, 14, 16, 22],
    ]);
    expect(r.total).toBe(62);
    expect(r.answer).toBe('The 6 instructions finish in cycle 62, when 5 (DIV.D F10, F0, F6) writes its result.');
    expect(r.lines[6]).toBe('6. ADD.D F6, F8, F2 on Add: issue 13, read operands 14, execution done 16, write result 22; issue waits for a free Add unit (Add is busy with 4 until it writes in cycle 12); write waits for WAR on F6: 5 reads it in cycle 21.');
    expect(r.stallTotals).toEqual({ structural: 7, WAW: 0, RAW: 15, WAR: 5 });
  });

  it('shows the scoreboard tables at a cycle', () => {
    const s = scoreboardAt(run(HP), 9);
    expect(s.stages).toEqual(['finished', 'finished', 'read operands', 'read operands', 'waiting for operands', 'not issued']);
    const div = s.units.find((u) => u.name === 'Divide')!;
    expect([div.op, div.fi, div.fj, div.fk, div.qj, div.qk, div.rj, div.rk]).toEqual(['DIV.D', 'F10', 'F0', 'F6', 'Mult1', '', 'No', 'Yes']);
    expect(s.units.find((u) => u.name === 'Integer')!.busy).toBe(false);
    expect(s.regs).toEqual([
      { reg: 'F0', unit: 'Mult1' },
      { reg: 'F8', unit: 'Add' },
      { reg: 'F10', unit: 'Divide' },
    ]);
    const s7 = scoreboardAt(run(HP), 7);
    const mul = s7.units.find((u) => u.name === 'Mult1')!;
    expect([mul.qj, mul.rj, mul.rk]).toEqual(['Integer', 'No', 'Yes']);
    expect(scoreboardAt(run(HP), 62).units.every((u) => !u.busy)).toBe(true);
  });

  it('separates WAW, WAR and structural stalls', () => {
    const r = run('DIV.D F0, F2, F4\nADD.D F6, F0, F8\nSUB.D F8, F10, F14\nMUL.D F6, F10, F8', '1 2 10 40', '1 2 2 1');
    expect(r.rows.map((x) => [x.unit, x.issue, x.read, x.complete, x.write])).toEqual([
      ['Divide', 1, 2, 42, 43],
      ['Add1', 2, 44, 46, 47],
      ['Add2', 3, 4, 6, 45],
      ['Mult1', 48, 49, 59, 60],
    ]);
    expect(r.rows[2]!.why).toEqual(['write waits for WAR on F8: 2 reads it in cycle 44']);
    expect(r.rows[3]!.why).toEqual(['issue waits for WAW on F6: 2 writes it in cycle 47']);
    expect(r.stallTotals).toEqual({ structural: 0, WAW: 44, RAW: 41, WAR: 38 });
    // With one adder the same code is held up by the adder instead.
    expect(table('ADD.D F2, F4, F6\nADD.D F8, F10, F12', '1 4 10 40', '1 1 2 1')).toEqual([
      ['Add', 1, 2, 6, 7],
      ['Add', 8, 9, 13, 14],
    ]);
    expect(run('ADD.D F2, F4, F6').lines[2]).toBe('No instruction waited: there are no hazards here.');
    expect(run('ADD.D F2, F4, F6').answer).toBe('The instruction finishes in cycle 5, when 1 (ADD.D F2, F4, F6) writes its result.');
  });

  it('matches a literal cycle-by-cycle scoreboard on random programs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const R = (n: number) => Math.floor(rnd() * n);
    for (let trial = 0; trial < 300; trial++) {
      const n = 1 + R(8);
      const f = () => `F${2 * R(5)}`;
      const code = Array.from({ length: n }, () => {
        const k = R(7);
        if (k === 0) return `L.D ${f()}, ${8 * R(4)}(R${1 + R(3)})`;
        if (k === 1) return `S.D ${f()}, ${8 * R(4)}(R${1 + R(3)})`;
        return `${['ADD.D', 'SUB.D', 'MUL.D', 'DIV.D', 'ADD.D'][k - 2]} ${f()}, ${f()}, ${f()}`;
      }).join('\n');
      const lat = `${1 + R(3)} ${1 + R(5)} ${2 + R(10)} ${3 + R(20)}`;
      const units = `${1 + R(2)} ${1 + R(3)} ${1 + R(3)} ${1 + R(2)}`;
      const p = parseScoreboard(code, lat, units);
      expect(p.error).toBeUndefined();
      expect(table(code, lat, units), `${code} | ${lat} | ${units}`).toEqual(simulate(p.values!));
    }
  });

  it('reads loose input', () => {
    const p = parseScoreboard(' l.d f6, 34( r2 ) ; multd f0, f6, f4 ; s.d f0, 0(R1); dadd r1, r2, r3', '1,2,10,40', '1 1 2 1');
    expect(p.values!.instrs.map((i) => [i.text, i.cls, i.dest, i.srcs])).toEqual([
      ['L.D F6, 34(R2)', 'int', 'F6', ['R2']],
      ['MULTD F0, F6, F4', 'mult', 'F0', ['F6', 'F4']],
      ['S.D F0, 0(R1)', 'int', null, ['F0', 'R1']],
      ['DADD R1, R2, R3', 'int', 'R1', ['R2', 'R3']],
    ]);
  });

  it('explains every mistake', () => {
    const e = (code: string, lat = '1 2 10 40', units = '1 1 2 1') => parseScoreboard(code, lat, units).error;
    expect(e('  ')).toBe('Type at least one instruction, like ADD.D F2, F4, F6.');
    expect(e(Array(11).fill('ADD.D F2, F4, F6').join('\n'))).toBe('Use 10 instructions or fewer.');
    expect(e('JMP F2')).toBe('Line 1: "JMP" is not an instruction this lab knows. Use L.D, S.D, ADD.D, SUB.D, MUL.D, DIV.D, or DADD, DSUB, AND, OR for integers.');
    expect(e('ADD.D F2, F4, F6\nL.D F2')).toBe('Line 2: L.D needs a register and an address, like L.D F6, 34(R2).');
    expect(e('L.D X2, 34(R2)')).toBe('Line 1: "X2" is not a register. Use F0 to F31 or R0 to R31.');
    expect(e('L.D F2, 34')).toBe('Line 1: "34" is not an address like 34(R2).');
    expect(e('L.D F2, 34(F1)')).toBe('Line 1: "34(F1)" is not an address like 34(R2).');
    expect(e('MUL.D F2, F4')).toBe('Line 1: MUL.D needs three registers, like MUL.D F2, F4, F6.');
    expect(e('DADD R1, R2')).toBe('Line 1: DADD needs three registers, like DADD R1, R2, R3.');
    expect(e('ADD.D F2, F40, F6')).toBe('Line 1: "F40" is not a register. Use F0 to F31 or R0 to R31.');
    expect(e('ADD.D F2, R4, F6')).toBe('Line 1: ADD.D works on F registers, not R4.');
    expect(e('DADD R1, F2, R3')).toBe('Line 1: DADD works on R registers, not F2.');
    expect(e('ADD.D F2, F4, F6', '1 2 10')).toBe('Type 4 latencies (integer, add, multiply, divide), like 1 2 10 40.');
    expect(e('ADD.D F2, F4, F6', '1 2 10 40', '1 1 2')).toBe('Type 4 unit counts (integer, add, multiply, divide), like 1 1 2 1.');
    expect(e('ADD.D F2, F4, F6', '1 0 10 40')).toBe('Latency "0" must be a whole number from 1 to 60.');
    expect(e('ADD.D F2, F4, F6', '1 2 10 61')).toBe('Latency "61" must be a whole number from 1 to 60.');
    expect(e('ADD.D F2, F4, F6', '1 2.5 10 40')).toBe('Latency "2.5" must be a whole number from 1 to 60.');
    expect(e('ADD.D F2, F4, F6', '1 2 10 40', '1 4 2 1')).toBe('Unit count "4" must be 1, 2 or 3.');
    expect(e('ADD.D F2, F4, F6', '1 2 10 40', '1 0 2 1')).toBe('Unit count "0" must be 1, 2 or 3.');
  });
});
