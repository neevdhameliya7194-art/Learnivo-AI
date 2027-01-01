import { describe, expect, it } from 'vitest';
import { MACROPROC_EXAMPLES, parseMacroProc, solveMacroProc } from '../src/macroproc';

const run = (text: string) => {
  const p = parseMacroProc({ text });
  if (!p.values) throw new Error(p.error);
  return solveMacroProc(p.values);
};
const err = (text: string) => parseMacroProc({ text }).error;
const ex = (i: number) => MACROPROC_EXAMPLES[i]!.fields.text;
let seed = 37;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);

describe('Macro processor', () => {
  it('swap: both tables and the expanded program', () => {
    const r = run(ex(0));
    expect(r.mdt).toEqual(['MOV AX, #1', 'MOV BX, #2', 'MOV #1, BX', 'MOV #2, AX', 'MEND']);
    expect(r.output.map((o) => o.text)).toEqual(['MOV AX, P', 'MOV BX, Q', 'MOV P, BX', 'MOV Q, AX', 'ADD P, 1', 'MOV AX, Q', 'MOV BX, R', 'MOV Q, BX', 'MOV R, AX', 'HLT']);
    expect(r.calls.map((c) => [c.from, c.to])).toEqual([[0, 4], [5, 9]]);
  });

  it('a default, a value by place and a value by name', () => {
    expect(run(ex(1)).calls.map((c) => c.args)).toEqual([['N', '1'], ['M', '5'], ['K', '2']]);
    expect(run('MACRO\nT &A=x, &B=y\nOP &A &B\nMEND\nT , q\nT B=z\nT').output.map((o) => o.text)).toEqual(['OP x q', 'OP x z', 'OP x y']);
  });

  it('a macro inside a macro: depth, and the second macro starts behind the MEND of the first', () => {
    const r = run(ex(2));
    expect(r.input.macros.map((m) => m.start)).toEqual([1, 3]);
    expect(r.calls.map((c) => [c.line, c.depth])).toEqual([['ENTER AX, BX', 1], ['SAVE AX', 2], ['SAVE BX', 2], ['SAVE CX', 1]]);
    expect(r.output.map((o) => o.text)).toEqual(['PUSH AX', 'PUSH BX', 'MOV BP, SP', 'CALL SORT', 'PUSH CX', 'HLT']);
  });

  it('a parameter whose name starts like another one is not confused with it', () => {
    expect(run('MACRO\nM &A, &AB\nOP &AB, &A\nMEND\nM 1, 2').output[0]!.text).toBe('OP 2, 1');
  });

  it('agrees with rewriting the text by hand, always the first call that is left', () => {
    for (let t = 0; t < 300; t++) {
      // Macro i may only call macros before it, so nothing leads back to itself.
      const count = 1 + rnd(3);
      const body = Array.from({ length: count }, (_, i) => Array.from({ length: 1 + rnd(3) }, () => (i && rnd(2) ? `M${rnd(i)} ${['&X', '&Y', 'R'][rnd(3)]}, ${['&X', '&Y', '7'][rnd(3)]}` : `OP${rnd(9)} ${['&X', '&Y', 'k'][rnd(3)]}, &Y`)));
      const program = Array.from({ length: 1 + rnd(4) }, () => (rnd(3) ? `M${rnd(count)} a${rnd(9)}, b${rnd(9)}` : `LD ${rnd(9)}`));
      const text = `${body.map((b, i) => `MACRO\nM${i} &X, &Y\n${b.join('\n')}\nMEND`).join('\n')}\n${program.join('\n')}`;
      const p = parseMacroProc({ text });
      if (!p.values) { expect(p.error).toContain('longer than'); continue; }
      let lines = program.slice();
      for (;;) {
        const i = lines.findIndex((l) => l.startsWith('M'));
        if (i < 0) break;
        const [, k, x, y] = /^M(\d) (.*), (.*)$/.exec(lines[i]!)!;
        lines = [...lines.slice(0, i), ...body[Number(k)]!.map((l) => l.split('&X').join(x).split('&Y').join(y)), ...lines.slice(i + 1)];
      }
      expect(solveMacroProc(p.values).output.map((o) => o.text)).toEqual(lines);
    }
  });

  it('clear mistakes', () => {
    const M = 'MACRO\nT &A\nOP &A\nMEND\n';
    expect(err('')).toBe('Type a program.');
    expect(err('HLT')).toBe('Define a macro: MACRO, a line with its name, the body, MEND.');
    expect(err(M)).toBe('After the macros, type a program that uses them.');
    expect(err('MACRO\nT &A\nOP &A')).toBe('A MACRO has no MEND to close it.');
    expect(err('HLT\nMEND')).toBe('There is a MEND without a MACRO before it.');
    expect(err(`${M}T`)).toBe('"T" gives no value for &A, and it has no default.');
    expect(err(`${M}T 1, 2`)).toBe('"T 1, 2" gives more arguments than T has parameters (1).');
    expect(err(`${M}T Z=1`)).toBe('"T Z=1": T has no parameter &Z.');
    expect(err('MACRO\nT &A\nOP &B\nMEND\nT 1')).toBe('T: &B is used in the body, but it is not a parameter.');
    expect(err('MACRO\nT &A\nT &A\nMEND\nT 1')).toBe('T leads back to itself, so the expansion would never end.');
    expect(err(`${M}MACRO\nU &Q\nT &Q, 2\nMEND\nU 1`)).toBe('"T &Q, 2" gives more arguments than T has parameters (1).');
    expect(err(`${M}${M}T 1`)).toBe('T is defined twice.');
    expect(err(`${M}OP &A`)).toBe('"OP &A": a parameter with & can only be used inside a macro.');
    expect(err('MACRO\nT A\nOP\nMEND\nT 1')).toBe('T: write each parameter like &X or &X=1, with commas between them.');
  });
});
