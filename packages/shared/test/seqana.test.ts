import { describe, expect, it } from 'vitest';
import { parseSeqAnalysis, solveSeqAnalysis } from '../src/seqana';

const run = (...a: Parameters<typeof parseSeqAnalysis>) => {
  const p = parseSeqAnalysis(...a);
  if (!p.values) throw new Error(p.error);
  return solveSeqAnalysis(p.values);
};
const table = (r: ReturnType<typeof solveSeqAnalysis>) => r.rows.map((x) => `${x.state}${x.x === null ? '' : `/${x.x}`}>${x.next}${x.y === null ? '' : `:${x.y}`}`);

describe('Sequential circuit analysis', () => {
  it('D flip-flops: the textbook Mealy circuit DA = Ax + Bx, DB = A\'x, y = (A + B)x\'', () => {
    const r = run("DA = AX + BX; DB = A'X; Y = (A + B)X'", '00', '0 1 1 1 0');
    expect(table(r)).toEqual(['00/0>00:0', '00/1>01:0', '01/0>00:1', '01/1>11:0', '10/0>00:1', '10/1>10:0', '11/0>00:1', '11/1>10:0']);
    expect(r.machine).toBe('Mealy');
    expect(r.steps.map((s) => s.next)).toEqual(['00', '01', '11', '10', '00']);
    expect(r.outputs).toEqual([0, 0, 0, 0, 1]);
    expect(r.steps[1]!.note).toBe('Clock 2: state AB = 00, x = 1. DA = 0, DB = 1, so the next state is 01. Y = 0.');
    expect(r.answer).toBe('AB: 00 → 00 → 01 → 11 → 10 → 00. Y = 0 0 0 0 1. It is a Mealy machine: Y depends on x as well as the state.');
    expect(r.unreachable).toEqual([]);
  });

  it('JK flip-flops: JA = B, KA = Bx\', JB = x\', KB = A ⊕ x', () => {
    const r = run("JA = B; KA = BX'; JB = X'; KB = A ^ X", '00', '0');
    expect(table(r)).toEqual(['00/0>01', '00/1>00', '01/0>11', '01/1>10', '10/0>11', '10/1>10', '11/0>00', '11/1>11']);
    expect(r.rows[2]!.ffInputs).toEqual({ JA: 1, KA: 1, JB: 1, KB: 0 });
    expect(r.machine).toBe('No output');
    expect(r.answer).toBe('AB: 00 → 01. It has no output equation.');
  });

  it('T flip-flops: TA = Bx, TB = x, y = AB is a Moore machine (a counter that counts while x = 1)', () => {
    const r = run('TA = BX; TB = X; Y = AB', '00', '1111');
    expect(table(r)).toEqual(['00/0>00:0', '00/1>01:0', '01/0>01:0', '01/1>10:0', '10/0>10:0', '10/1>11:0', '11/0>11:1', '11/1>00:1']);
    expect(r.machine).toBe('Moore');
    expect(r.steps.map((s) => s.next)).toEqual(['01', '10', '11', '00']);
    expect(r.outputs).toEqual([0, 0, 0, 1]);
  });

  it('a circuit with no input runs on its own and finds unreachable states', () => {
    // A mod-3 counter with D flip-flops: 00 → 01 → 10 → 00, and 11 is never reached.
    const r = run("DA = B; DB = A'B'", '00', '0000');
    expect(r.hasX).toBe(false);
    expect(table(r)).toEqual(['00>01', '01>10', '10>00', '11>10']);
    expect(r.steps.map((s) => s.next)).toEqual(['01', '10', '00', '01']);
    expect(r.unreachable).toEqual(['11']);
    expect(r.steps[0]!.note).toBe('Clock 1: state AB = 00. DA = 0, DB = 1, so the next state is 01.');
  });

  it('constants, three flip-flops and a single flip-flop', () => {
    // A 3-bit binary up counter with T flip-flops.
    const r = run('TA = BC; TB = C; TC = 1', '000', '00000000');
    expect(r.steps.map((s) => s.next)).toEqual(['001', '010', '011', '100', '101', '110', '111', '000']);
    const t = run('TA = X; Z = A', '1', '1 0 1');
    expect(t.steps.map((s) => s.next)).toEqual(['0', '0', '1']);
    expect(t.outputs).toEqual([1, 0, 0]);
    expect(t.machine).toBe('Moore');
  });

  it('matches the characteristic equations on every state and input (independent check)', () => {
    // JK with J = K = x behaves as a T flip-flop with T = x, and D = A ⊕ x does too.
    const jk = run('JA = X; KA = X; JB = AX; KB = AX', '00', '1');
    const t = run('TA = X; TB = AX', '00', '1');
    const d = run("DA = A ^ X; DB = B ^ (A X)", '00', '1');
    expect(table(jk)).toEqual(table(t));
    expect(table(d)).toEqual(table(t));
    // Brute force: every row of a random JK circuit follows Q+ = JQ' + K'Q.
    const r = run("JA = B + X; KA = B'X; JB = A'; KB = AX'", '00', '1');
    for (const row of r.rows) {
      const [a, b] = [Number(row.state[0]), Number(row.state[1])];
      const next = (j: number, k: number, q: number) => (j && !q) || (!k && q) ? 1 : 0;
      expect(row.next).toBe(`${next(row.ffInputs.JA!, row.ffInputs.KA!, a)}${next(row.ffInputs.JB!, row.ffInputs.KB!, b)}`);
    }
  });

  it('a Y equation without x is Moore even when the flip-flops use x', () => {
    const r = run("DA = X; Y = A'", '0', '1 1 0');
    expect(r.machine).toBe('Moore');
    expect(r.outputs).toEqual([1, 0, 0]);
  });

  it('every error message', () => {
    const err = (e: string, s = '00', x = '1') => parseSeqAnalysis(e, s, x).error;
    expect(err('  ')).toBe("Write one equation per flip-flop input, such as DA = AX + BX; DB = A'X; Y = (A + B)X'.");
    expect(err('DA AX')).toBe('"DA AX" needs an equals sign, such as DA = AX + BX.');
    expect(err('QA = X')).toBe('"QA" is not a flip-flop input or an output. Use DA, TA, JA and KA (for flip-flops A, B and C) and Y or Z for the output.');
    expect(err('= X')).toBe('"(nothing)" is not a flip-flop input or an output. Use DA, TA, JA and KA (for flip-flops A, B and C) and Y or Z for the output.');
    expect(err('DA = X; DA = A')).toBe('DA is given twice.');
    expect(err('DA = ')).toBe('DA has nothing after the equals sign.');
    expect(err('DA = X; Y = A; Z = A')).toBe('Give at most one output, Y or Z.');
    expect(err('Y = X')).toBe('Give at least one flip-flop input, such as DA = AX + BX.');
    expect(err('DA = X; TA = X')).toBe('Flip-flop A has inputs of two kinds (D and T). Use one kind per flip-flop.');
    expect(err('JA = X')).toBe('Flip-flop A has J but no K. Give both JA and KA.');
    expect(err('KB = X; DA = B')).toBe('Flip-flop B has K but no J. Give both JB and KB.');
    expect(err('DA = X +')).toBe('In DA: The expression ends too early.');
    expect(err('DA = B X')).toBe('In DA, "B" is not a flip-flop or the input. Use A and X.');
    expect(err('DA = X', '00')).toBe('The start state needs 1 bit, one for each of A, such as 0.');
    expect(err('DA = X; DB = A', '2')).toBe('The start state needs 2 bits, one for each of A, B, such as 00.');
    expect(err('DA = X', '0', '')).toBe('Type the input bits x for each clock, such as 1 0 1 1 (1 to 16 bits).');
    expect(err('DA = X', '0', '0'.repeat(17))).toBe('Type the input bits x for each clock, such as 1 0 1 1 (1 to 16 bits).');
    expect(err('DA = X', '0', '1 2')).toBe('"2" is not a bit. Use 0 and 1 only.');
  });
});
